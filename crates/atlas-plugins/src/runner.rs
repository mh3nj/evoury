use crate::manifest::NamingReply;
use crate::PluginError;
use atlas_events::{AtlasEvent, EventBus};
use std::collections::{HashMap, VecDeque};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::oneshot;
use uuid::Uuid;

/// Validate that every input path is absolute and exists, blocking path traversal tokens.
pub fn validate_absolute_existing_paths(paths: &[String]) -> Result<(), PluginError> {
    for raw in paths {
        if raw.trim().is_empty() {
            return Err(PluginError::InvalidPath("Empty path supplied".into()));
        }
        let p = Path::new(raw);
        if !p.is_absolute() {
            return Err(PluginError::InvalidPath(format!("Expected absolute path: {raw}")));
        }
        if p.components().any(|c| c == std::path::Component::ParentDir) {
            return Err(PluginError::InvalidPath(format!("Parent traversal rejected: {raw}")));
        }
        if !p.exists() {
            return Err(PluginError::InvalidPath(format!("Path does not exist: {raw}")));
        }
    }
    Ok(())
}

/// Sanitize user-entered package names across Windows/macOS/Linux filesystems.
pub fn sanitize_package_name(name: &str, fallback: &str) -> String {
    let cleaned: String = name
        .trim()
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim_matches(|c: char| c == '.' || c.is_whitespace());
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

/// Final result of one sidecar job, returned once the child process has exited.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JobOutcome {
    pub job_id: String,
    /// `completed`, `failed`, or `cancelled`.
    pub status: String,
    pub success: bool,
    pub cancelled: bool,
    pub exit_code: Option<i32>,
    pub error: Option<String>,
    pub summary: Option<serde_json::Value>,
    pub warning_count: usize,
}

struct ActiveJob {
    job_id: String,
    cancelled: Arc<AtomicBool>,
    child: Arc<Mutex<Child>>,
    stdin: Arc<Mutex<Option<ChildStdin>>>,
}

struct SessionJob {
    job_id: String,
    tx: oneshot::Sender<JobOutcome>,
    cancelled: Arc<AtomicBool>,
    summary: Option<serde_json::Value>,
    error: Option<String>,
    warning_count: usize,
}

struct SessionState {
    plugin_id: String,
    child: Arc<Mutex<Child>>,
    stdin: Arc<Mutex<Option<ChildStdin>>>,
    active: Option<SessionJob>,
    closed: bool,
}

struct SessionInner {
    id: String,
    state: Arc<Mutex<SessionState>>,
    done_rx: mpsc::Receiver<()>,
}

fn naming_reply_line(reply: &NamingReply) -> Result<String, PluginError> {
    let action = reply.action.as_str();
    if !matches!(action, "name" | "skip" | "cancel") {
        return Err(PluginError::Process(format!(
            "Unsupported naming action: {}",
            reply.action
        )));
    }
    let sanitized = reply
        .value
        .as_deref()
        .map(|v| sanitize_package_name(v, "Untitled_Asset"));
    let line = serde_json::json!({
        "action": action,
        "jobId": reply.job_id,
        "value": if action == "name" { sanitized } else { None },
    });
    Ok(line.to_string())
}

/// Generic managed sidecar subprocess runner supporting NDJSON stdout streaming,
/// interactive stdin JSON handoff (`awaiting_name`), per-job completion, and clean cancellation.
/// It also supports a long-lived session mode so one sidecar process (and the
/// design apps it controls) can process a whole queue before closing once.
#[derive(Clone, Default)]
pub struct SidecarRunner {
    active: Arc<Mutex<Option<ActiveJob>>>,
    session: Arc<Mutex<Option<SessionInner>>>,
    executable_overrides: Arc<Mutex<HashMap<String, PathBuf>>>,
}

impl SidecarRunner {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn set_executable(&self, plugin_id: &str, path: PathBuf) -> Result<(), PluginError> {
        if !path.is_file() {
            return Err(PluginError::InvalidPath(format!(
                "Executable not found: {}",
                path.display()
            )));
        }
        let mut map = self
            .executable_overrides
            .lock()
            .map_err(|_| PluginError::Process("Mutex poisoned".into()))?;
        map.insert(plugin_id.to_string(), path);
        Ok(())
    }

    pub fn get_executable(&self, plugin_id: &str, default_bin: &str) -> PathBuf {
        if let Ok(map) = self.executable_overrides.lock() {
            if let Some(p) = map.get(plugin_id) {
                return p.clone();
            }
        }
        if let Some(found) = resolve_bundled_executable(default_bin) {
            return found;
        }
        PathBuf::from(default_bin)
    }

    fn terminate_active(&self) -> Result<(), PluginError> {
        let mut guard = self
            .active
            .lock()
            .map_err(|_| PluginError::Process("Active job lock poisoned".into()))?;
        if let Some(job) = guard.take() {
            job.cancelled.store(true, Ordering::SeqCst);
            if let Ok(mut stdin) = job.stdin.lock() {
                stdin.take();
            }
            if let Ok(mut child) = job.child.lock() {
                let _ = child.kill();
            }
        }
        Ok(())
    }

    /// Spawn a sidecar that emits NDJSON events on stdout. Returns a receiver that
    /// resolves once the process has exited (or been cancelled).
    pub fn spawn_ndjson(
        &self,
        plugin_id: &str,
        job_id: &str,
        executable: PathBuf,
        args: Vec<String>,
        bus: EventBus,
    ) -> Result<oneshot::Receiver<JobOutcome>, PluginError> {
        // Only one interactive job runs at a time; stop any previous child first.
        self.terminate_active()?;

        let mut cmd = Command::new(&executable);
        cmd.args(&args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = cmd.spawn().map_err(|e| {
            PluginError::Process(format!("Failed to spawn {}: {e}", executable.display()))
        })?;

        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| PluginError::Process("Missing stdout pipe".into()))?;
        let stderr = child.stderr.take();
        let stdin = child.stdin.take();

        let cancelled = Arc::new(AtomicBool::new(false));
        let child_arc = Arc::new(Mutex::new(child));
        let stdin_arc = Arc::new(Mutex::new(stdin));

        {
            let mut guard = self
                .active
                .lock()
                .map_err(|_| PluginError::Process("Active job lock poisoned".into()))?;
            *guard = Some(ActiveJob {
                job_id: job_id.to_string(),
                cancelled: cancelled.clone(),
                child: child_arc.clone(),
                stdin: stdin_arc.clone(),
            });
        }

        let warning_count = Arc::new(AtomicUsize::new(0));
        let stderr_tail = Arc::new(Mutex::new(VecDeque::<String>::new()));

        let stderr_handle = stderr.map(|err_pipe| {
            let bus_err = bus.clone();
            let pid_err = plugin_id.to_string();
            let jid_err = job_id.to_string();
            let tail_err = stderr_tail.clone();
            std::thread::spawn(move || {
                let reader = BufReader::new(err_pipe);
                for line in reader.lines().map_while(Result::ok) {
                    let trimmed = line.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    if let Ok(mut tail) = tail_err.lock() {
                        if tail.len() >= 40 {
                            tail.pop_front();
                        }
                        tail.push_back(trimmed.to_string());
                    }
                    // Surface stderr chatter in the event log, but do not count it as a
                    // package warning: the CLI summary is authoritative for warnings.
                    bus_err.emit(AtlasEvent::PluginStream {
                        plugin_id: pid_err.clone(),
                        job_id: jid_err.clone(),
                        payload: serde_json::json!({
                            "event": "warning",
                            "jobId": jid_err,
                            "timestamp": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
                            "message": trimmed,
                            "stream": "stderr",
                        }),
                    });
                }
            })
        });

        let (tx, rx) = oneshot::channel();
        let active_arc = self.active.clone();
        let pid_owned = plugin_id.to_string();
        let jid_owned = job_id.to_string();
        let bus_out = bus;

        std::thread::spawn(move || {
            let mut summary: Option<serde_json::Value> = None;
            let mut error_msg: Option<String> = None;

            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                match serde_json::from_str::<serde_json::Value>(trimmed) {
                    Ok(mut value) => {
                        if let Some(obj) = value.as_object_mut() {
                            // The Rust-issued job id is authoritative so the UI can
                            // correlate streamed events with the execute() result.
                            obj.insert(
                                "jobId".into(),
                                serde_json::Value::String(jid_owned.clone()),
                            );
                            match obj.get("event").and_then(|v| v.as_str()) {
                                Some("summary") => {
                                    if let Some(s) = obj.get("summary") {
                                        summary = Some(s.clone());
                                    }
                                }
                                Some("error") => {
                                    let msg = obj
                                        .get("message")
                                        .and_then(|v| v.as_str())
                                        .map(|s| s.to_string());
                                    match (error_msg.is_none(), msg) {
                                        (true, Some(m)) => error_msg = Some(m),
                                        (true, None) => {
                                            error_msg = Some("Kaelovun reported an error.".into())
                                        }
                                        _ => {}
                                    }
                                }
                                Some("warning") => {
                                    warning_count.fetch_add(1, Ordering::Relaxed);
                                }
                                _ => {}
                            }
                        }
                        bus_out.emit(AtlasEvent::PluginStream {
                            plugin_id: pid_owned.clone(),
                            job_id: jid_owned.clone(),
                            payload: value,
                        });
                    }
                    Err(_) => {
                        // Keep unexpected stdout chatter visible instead of silently dropping it.
                        warning_count.fetch_add(1, Ordering::Relaxed);
                        bus_out.emit(AtlasEvent::PluginStream {
                            plugin_id: pid_owned.clone(),
                            job_id: jid_owned.clone(),
                            payload: serde_json::json!({
                                "event": "warning",
                                "jobId": jid_owned,
                                "timestamp": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
                                "message": trimmed,
                                "stream": "stdout",
                            }),
                        });
                    }
                }
            }

            // Reap the child now that stdout has closed.
            let exit_status = {
                let mut guard = child_arc
                    .lock()
                    .unwrap_or_else(|poison| poison.into_inner());
                guard.wait().ok()
            };

            if let Some(handle) = stderr_handle {
                let _ = handle.join();
            }
            if let Ok(mut guard) = stdin_arc.lock() {
                guard.take();
            }

            // Release the active slot only if a newer job has not replaced it.
            if let Ok(mut guard) = active_arc.lock() {
                let is_same = guard
                    .as_ref()
                    .map(|job| job.job_id == jid_owned)
                    .unwrap_or(false);
                if is_same {
                    *guard = None;
                }
            }

            let was_cancelled = cancelled.load(Ordering::SeqCst);
            let exit_code = exit_status.and_then(|s| s.code());
            let process_ok = exit_status.map(|s| s.success()).unwrap_or(false);
            let success = !was_cancelled && process_ok && error_msg.is_none();

            if !success && !was_cancelled && error_msg.is_none() {
                let tail = stderr_tail
                    .lock()
                    .ok()
                    .map(|lines| {
                        lines
                            .iter()
                            .rev()
                            .take(6)
                            .cloned()
                            .collect::<Vec<_>>()
                            .into_iter()
                            .rev()
                            .collect::<Vec<_>>()
                            .join(" | ")
                    })
                    .unwrap_or_default();
                let failed_count = summary
                    .as_ref()
                    .and_then(|s| s.get("failed"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);
                let base = match exit_code {
                    Some(code) => format!("kaelovun-cli exited with code {code}"),
                    None => "kaelovun-cli terminated without an exit code".to_string(),
                };
                let with_count = if failed_count > 0 {
                    format!("{base} ({failed_count} package(s) failed)")
                } else {
                    base
                };
                error_msg = Some(if tail.is_empty() {
                    with_count
                } else {
                    format!("{with_count}: {tail}")
                });
                bus_out.emit(AtlasEvent::PluginStream {
                    plugin_id: pid_owned.clone(),
                    job_id: jid_owned.clone(),
                    payload: serde_json::json!({
                        "event": "error",
                        "jobId": jid_owned,
                        "timestamp": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
                        "message": error_msg,
                    }),
                });
            }

            let (status, final_error) = if was_cancelled {
                ("cancelled", Some("Job cancelled by user.".to_string()))
            } else if success {
                ("completed", None)
            } else {
                (
                    "failed",
                    Some(
                        error_msg
                            .clone()
                            .unwrap_or_else(|| "kaelovun-cli failed without an error message.".into()),
                    ),
                )
            };

            let outcome = JobOutcome {
                job_id: jid_owned,
                status: status.to_string(),
                success,
                cancelled: was_cancelled,
                exit_code,
                error: final_error,
                summary,
                warning_count: warning_count.load(Ordering::Relaxed),
            };
            let _ = tx.send(outcome);
        });

        Ok(rx)
    }

    fn write_session_line(state: &Arc<Mutex<SessionState>>, line: &str) -> Result<(), PluginError> {
        let stdin_arc = {
            let guard = state
                .lock()
                .map_err(|_| PluginError::Process("Session lock poisoned".into()))?;
            if guard.closed {
                return Err(PluginError::Process("Kaelovun session is closed".into()));
            }
            guard.stdin.clone()
        };
        let mut guard = stdin_arc
            .lock()
            .map_err(|_| PluginError::Process("Session stdin lock poisoned".into()))?;
        let stdin = guard
            .as_mut()
            .ok_or_else(|| PluginError::Process("Kaelovun session stdin is closed".into()))?;
        writeln!(stdin, "{line}")?;
        stdin.flush()?;
        Ok(())
    }

    /// Start a long-lived sidecar session. The process stays alive across jobs
    /// so design apps launch once and remain open until `close_session`.
    pub fn start_session(
        &self,
        plugin_id: &str,
        executable: PathBuf,
        args: Vec<String>,
        bus: EventBus,
    ) -> Result<(), PluginError> {
        self.close_session()?;
        self.terminate_active()?;

        let mut cmd = Command::new(&executable);
        cmd.args(&args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = cmd.spawn().map_err(|e| {
            PluginError::Process(format!("Failed to spawn {}: {e}", executable.display()))
        })?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| PluginError::Process("Missing session stdout pipe".into()))?;
        let stderr = child.stderr.take();
        let stdin = child.stdin.take();

        let child_arc = Arc::new(Mutex::new(child));
        let stdin_arc = Arc::new(Mutex::new(stdin));
        let state = Arc::new(Mutex::new(SessionState {
            plugin_id: plugin_id.to_string(),
            child: child_arc.clone(),
            stdin: stdin_arc.clone(),
            active: None,
            closed: false,
        }));
        let session_id = Uuid::new_v4().to_string();
        let (done_tx, done_rx) = mpsc::channel::<()>();
        {
            let mut slot = self
                .session
                .lock()
                .map_err(|_| PluginError::Process("Session slot lock poisoned".into()))?;
            *slot = Some(SessionInner {
                id: session_id.clone(),
                state: state.clone(),
                done_rx,
            });
        }

        if let Some(err_pipe) = stderr {
            let bus_err = bus.clone();
            let state_err = state.clone();
            std::thread::spawn(move || {
                let reader = BufReader::new(err_pipe);
                for line in reader.lines().map_while(Result::ok) {
                    let trimmed = line.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    let (pid, jid) = {
                        let Ok(guard) = state_err.lock() else { continue };
                        let jid = guard
                            .active
                            .as_ref()
                            .map(|job| job.job_id.clone())
                            .unwrap_or_else(|| guard.plugin_id.clone());
                        (guard.plugin_id.clone(), jid)
                    };
                    bus_err.emit(AtlasEvent::PluginStream {
                        plugin_id: pid,
                        job_id: jid.clone(),
                        payload: serde_json::json!({
                            "event": "warning",
                            "jobId": jid,
                            "timestamp": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
                            "message": trimmed,
                            "stream": "stderr",
                        }),
                    });
                }
            });
        }

        let bus_out = bus;
        let state_reader = state.clone();
        let slot_reader = self.session.clone();
        let session_id_reader = session_id;
        std::thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                match serde_json::from_str::<serde_json::Value>(trimmed) {
                    Ok(mut value) => {
                        let event = value
                            .get("event")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string();
                        if event == "session_job_finished" {
                            let finished_id = value
                                .get("jobId")
                                .and_then(|v| v.as_str())
                                .unwrap_or("")
                                .to_string();
                            let ok = value.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
                            let cancelled = value
                                .get("cancelled")
                                .and_then(|v| v.as_bool())
                                .unwrap_or(false);
                            let error = value
                                .get("error")
                                .and_then(|v| v.as_str())
                                .map(|s| s.to_string());
                            let job = {
                                let mut guard = match state_reader.lock() {
                                    Ok(g) => g,
                                    Err(poison) => poison.into_inner(),
                                };
                                match guard.active.as_ref() {
                                    Some(active)
                                        if active.job_id == finished_id || finished_id.is_empty() =>
                                    {
                                        guard.active.take()
                                    }
                                    _ => None,
                                }
                            };
                            if let Some(job) = job {
                                let was_cancelled =
                                    cancelled || job.cancelled.load(Ordering::SeqCst);
                                let success = ok && !was_cancelled && error.is_none();
                                let status = if was_cancelled {
                                    "cancelled"
                                } else if success {
                                    "completed"
                                } else {
                                    "failed"
                                };
                                let final_error = if was_cancelled {
                                    Some(
                                        error
                                            .unwrap_or_else(|| "Job cancelled by user.".into()),
                                    )
                                } else if success {
                                    None
                                } else {
                                    Some(error.unwrap_or_else(|| {
                                        "Kaelovun job failed without an error message.".into()
                                    }))
                                };
                                let outcome = JobOutcome {
                                    job_id: job.job_id,
                                    status: status.to_string(),
                                    success,
                                    cancelled: was_cancelled,
                                    exit_code: if was_cancelled {
                                        None
                                    } else {
                                        Some(if success { 0 } else { 1 })
                                    },
                                    error: final_error,
                                    summary: job.summary,
                                    warning_count: job.warning_count,
                                };
                                let _ = job.tx.send(outcome);
                            }
                            continue;
                        }

                        let active_id = {
                            let guard = match state_reader.lock() {
                                Ok(g) => g,
                                Err(poison) => poison.into_inner(),
                            };
                            guard.active.as_ref().map(|job| job.job_id.clone())
                        };
                        let job_id = active_id.unwrap_or_else(|| {
                            value
                                .get("jobId")
                                .and_then(|v| v.as_str())
                                .map(|s| s.to_string())
                                .unwrap_or_else(|| "session".to_string())
                        });
                        if let Some(obj) = value.as_object_mut() {
                            obj.insert(
                                "jobId".into(),
                                serde_json::Value::String(job_id.clone()),
                            );
                        }
                        {
                            let mut guard = match state_reader.lock() {
                                Ok(g) => g,
                                Err(poison) => poison.into_inner(),
                            };
                            if let Some(active) = guard.active.as_mut() {
                                if active.job_id == job_id {
                                    match event.as_str() {
                                        "summary" => {
                                            active.summary = value.get("summary").cloned();
                                        }
                                        "warning" => {
                                            active.warning_count = active.warning_count
                                                .saturating_add(1);
                                        }
                                        "error" => {
                                            if active.error.is_none() {
                                                active.error = value
                                                    .get("message")
                                                    .and_then(|v| v.as_str())
                                                    .map(|s| s.to_string())
                                                    .or_else(|| {
                                                        Some(
                                                            "Kaelovun reported an error.".into(),
                                                        )
                                                    });
                                            }
                                        }
                                        _ => {}
                                    }
                                }
                            }
                        }
                        let plugin_id = {
                            let guard = match state_reader.lock() {
                                Ok(g) => g,
                                Err(poison) => poison.into_inner(),
                            };
                            guard.plugin_id.clone()
                        };
                        bus_out.emit(AtlasEvent::PluginStream {
                            plugin_id,
                            job_id,
                            payload: value,
                        });
                    }
                    Err(_) => {
                        let (plugin_id, job_id) = {
                            let mut guard = match state_reader.lock() {
                                Ok(g) => g,
                                Err(poison) => poison.into_inner(),
                            };
                            let jid = guard
                                .active
                                .as_ref()
                                .map(|job| job.job_id.clone())
                                .unwrap_or_else(|| guard.plugin_id.clone());
                            if let Some(active) = guard.active.as_mut() {
                                active.warning_count = active.warning_count.saturating_add(1);
                            }
                            (guard.plugin_id.clone(), jid)
                        };
                        bus_out.emit(AtlasEvent::PluginStream {
                            plugin_id,
                            job_id: job_id.clone(),
                            payload: serde_json::json!({
                                "event": "warning",
                                "jobId": job_id,
                                "timestamp": chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
                                "message": trimmed,
                                "stream": "stdout",
                            }),
                        });
                    }
                }
            }

            let exit_status = {
                let mut guard = match state_reader.lock() {
                    Ok(g) => g,
                    Err(poison) => poison.into_inner(),
                };
                guard.closed = true;
                let child = guard.child.clone();
                let stdin = guard.stdin.clone();
                let pending = guard.active.take();
                drop(guard);
                if let Ok(mut stdin_guard) = stdin.lock() {
                    stdin_guard.take();
                }
                let status = {
                    let mut child_guard = match child.lock() {
                        Ok(g) => g,
                        Err(poison) => poison.into_inner(),
                    };
                    child_guard.wait().ok()
                };
                if let Some(job) = pending {
                    let was_cancelled = job.cancelled.load(Ordering::SeqCst);
                    let outcome = JobOutcome {
                        job_id: job.job_id,
                        status: if was_cancelled { "cancelled" } else { "failed" }.to_string(),
                        success: false,
                        cancelled: was_cancelled,
                        exit_code: status.and_then(|s| s.code()),
                        error: Some(if was_cancelled {
                            "Job cancelled by user.".into()
                        } else {
                            "Kaelovun session ended before the job completed.".into()
                        }),
                        summary: job.summary,
                        warning_count: job.warning_count,
                    };
                    let _ = job.tx.send(outcome);
                }
                status
            };
            let _ = exit_status;

            if let Ok(mut slot) = slot_reader.lock() {
                let same = slot
                    .as_ref()
                    .map(|inner| inner.id == session_id_reader)
                    .unwrap_or(false);
                if same {
                    *slot = None;
                }
            }
            let _ = done_tx.send(());
        });

        Ok(())
    }

    /// Queue one job inside the persistent session and return a receiver that
    /// resolves when that job emits `session_job_finished`.
    pub fn run_session_job(
        &self,
        job_id: &str,
        args: Vec<String>,
        _bus: EventBus,
    ) -> Result<oneshot::Receiver<JobOutcome>, PluginError> {
        let state = {
            let slot = self
                .session
                .lock()
                .map_err(|_| PluginError::Process("Session slot lock poisoned".into()))?;
            slot.as_ref()
                .map(|inner| inner.state.clone())
                .ok_or_else(|| PluginError::Process("No active Kaelovun session".into()))?
        };
        let (tx, rx) = oneshot::channel();
        let cancelled = Arc::new(AtomicBool::new(false));
        {
            let mut guard = state
                .lock()
                .map_err(|_| PluginError::Process("Session lock poisoned".into()))?;
            if guard.closed {
                return Err(PluginError::Process("Kaelovun session is closed".into()));
            }
            if guard.active.is_some() {
                return Err(PluginError::Process(
                    "Another Kaelovun session job is still running".into(),
                ));
            }
            guard.active = Some(SessionJob {
                job_id: job_id.to_string(),
                tx,
                cancelled: cancelled.clone(),
                summary: None,
                error: None,
                warning_count: 0,
            });
        }
        let command = serde_json::json!({
            "type": "job",
            "jobId": job_id,
            "args": args,
        });
        if let Err(err) = Self::write_session_line(&state, &command.to_string()) {
            if let Ok(mut guard) = state.lock() {
                guard.active = None;
            }
            return Err(err);
        }
        Ok(rx)
    }

    fn write_session_control(&self, command: serde_json::Value) -> Result<(), PluginError> {
        let state = {
            let slot = self
                .session
                .lock()
                .map_err(|_| PluginError::Process("Session slot lock poisoned".into()))?;
            slot.as_ref()
                .map(|inner| inner.state.clone())
                .ok_or_else(|| PluginError::Process("No active Kaelovun session".into()))?
        };
        Self::write_session_line(&state, &command.to_string())
    }

    /// Pause the persistent session queue (between queue jobs).
    pub fn pause_session(&self) -> Result<(), PluginError> {
        self.write_session_control(serde_json::json!({"type": "pause"}))
    }

    /// Resume a previously paused persistent session queue.
    pub fn resume_session(&self) -> Result<(), PluginError> {
        self.write_session_control(serde_json::json!({"type": "resume"}))
    }

    /// Gracefully ask the session to close its apps and exit. Falls back to
    /// killing the child if it does not exit promptly.
    pub fn close_session(&self) -> Result<(), PluginError> {
        let inner = {
            let mut slot = self
                .session
                .lock()
                .map_err(|_| PluginError::Process("Session slot lock poisoned".into()))?;
            slot.take()
        };
        let Some(inner) = inner else {
            return Ok(());
        };
        let _ = Self::write_session_line(
            &inner.state,
            &serde_json::json!({"type": "shutdown"}).to_string(),
        );
        let child = {
            let guard = inner
                .state
                .lock()
                .map_err(|_| PluginError::Process("Session lock poisoned".into()))?;
            if let Ok(mut stdin_guard) = guard.stdin.lock() {
                stdin_guard.take();
            }
            guard.child.clone()
        };
        match inner.done_rx.recv_timeout(Duration::from_secs(20)) {
            Ok(()) => {
                if let Ok(mut guard) = self.session.lock() {
                    let same = guard
                        .as_ref()
                        .map(|s| s.id == inner.id)
                        .unwrap_or(false);
                    if same {
                        *guard = None;
                    }
                }
            }
            Err(_) => {
                if let Ok(mut child_guard) = child.lock() {
                    let _ = child_guard.kill();
                }
            }
        }
        Ok(())
    }

    fn send_session_naming_reply(
        &self,
        state: &Arc<Mutex<SessionState>>,
        reply: &NamingReply,
    ) -> Result<(), PluginError> {
        {
            let guard = state
                .lock()
                .map_err(|_| PluginError::Process("Session lock poisoned".into()))?;
            let job = guard.active.as_ref().ok_or_else(|| {
                PluginError::Process("No active session job awaiting stdin".into())
            })?;
            if !reply.job_id.is_empty() && job.job_id != reply.job_id {
                return Err(PluginError::Process(format!(
                    "Naming reply job {} does not match active job {}",
                    reply.job_id, job.job_id
                )));
            }
        }
        let line = naming_reply_line(reply)?;
        Self::write_session_line(state, &line)
    }

    pub fn send_naming_reply(&self, reply: &NamingReply) -> Result<(), PluginError> {
        // Prefer an active session job (queue mode), otherwise fall back to the
        // one-shot active child used by health/plan/convert/verify and direct jobs.
        let session_state = {
            let slot = self
                .session
                .lock()
                .map_err(|_| PluginError::Process("Session slot lock poisoned".into()))?;
            match slot.as_ref() {
                Some(inner) => {
                    let guard = inner
                        .state
                        .lock()
                        .map_err(|_| PluginError::Process("Session lock poisoned".into()))?;
                    match guard.active.as_ref() {
                        Some(job) => {
                            if reply.job_id.is_empty() || reply.job_id == job.job_id {
                                Some(inner.state.clone())
                            } else {
                                return Err(PluginError::Process(format!(
                                    "Naming reply job {} does not match active job {}",
                                    reply.job_id, job.job_id
                                )));
                            }
                        }
                        None => None,
                    }
                }
                None => None,
            }
        };
        if let Some(state) = session_state {
            return self.send_session_naming_reply(&state, reply);
        }

        let stdin_arc = {
            let guard = self
                .active
                .lock()
                .map_err(|_| PluginError::Process("Active job lock poisoned".into()))?;
            let job = guard.as_ref().ok_or_else(|| {
                PluginError::Process("No active plugin job awaiting stdin".into())
            })?;
            if !reply.job_id.is_empty() && job.job_id != reply.job_id {
                return Err(PluginError::Process(format!(
                    "Naming reply job {} does not match active job {}",
                    reply.job_id, job.job_id
                )));
            }
            job.stdin.clone()
        };

        let line = naming_reply_line(reply)?;
        let mut guard = stdin_arc
            .lock()
            .map_err(|_| PluginError::Process("Stdin lock poisoned".into()))?;
        let stdin = guard
            .as_mut()
            .ok_or_else(|| PluginError::Process("No active plugin job awaiting stdin".into()))?;
        writeln!(stdin, "{line}")?;
        stdin.flush()?;
        Ok(())
    }

    /// Cancel the currently active job (chosen by the UI). The reader thread reaps
    /// the process and resolves the waiting job with a `cancelled` outcome.
    pub fn cancel(&self) -> Result<(), PluginError> {
        self.cancel_job(None)
    }

    /// Cancel the active job only when it matches `job_id` (when supplied).
    /// In queue session mode a graceful cancel line is sent first so the
    /// sidecar can unwind, close its apps, and emit a normal cancelled
    /// result. A watchdog kills the process if it does not stop in time.
    pub fn cancel_job(&self, job_id: Option<&str>) -> Result<(), PluginError> {
        let session_state = {
            let slot = self
                .session
                .lock()
                .map_err(|_| PluginError::Process("Session slot lock poisoned".into()))?;
            slot.as_ref().map(|inner| inner.state.clone())
        };
        if let Some(state) = session_state {
            let (matches, active_id, child) = {
                let guard = state
                    .lock()
                    .map_err(|_| PluginError::Process("Session lock poisoned".into()))?;
                let matches = match guard.active.as_ref() {
                    Some(job) => match job_id {
                        Some(jid) => job.job_id == jid,
                        None => true,
                    },
                    None => false,
                };
                let active_id = guard
                    .active
                    .as_ref()
                    .map(|job| {
                        job.cancelled.store(true, Ordering::SeqCst);
                        job.job_id.clone()
                    })
                    .unwrap_or_default();
                (matches, active_id, guard.child.clone())
            };
            if matches {
                let line = serde_json::json!({
                    "type": "cancel",
                    "jobId": active_id,
                })
                .to_string();
                if Self::write_session_line(&state, &line).is_err() {
                    if let Ok(mut child_guard) = child.lock() {
                        let _ = child_guard.kill();
                    }
                } else {
                    let kill_state = state.clone();
                    let kill_child = child.clone();
                    let kill_job = active_id.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_secs(15));
                        let still_active = {
                            let guard = match kill_state.lock() {
                                Ok(g) => g,
                                Err(poison) => poison.into_inner(),
                            };
                            !guard.closed
                                && guard
                                    .active
                                    .as_ref()
                                    .map(|j| j.job_id == kill_job)
                                    .unwrap_or(false)
                        };
                        if still_active {
                            if let Ok(mut child_guard) = kill_child.lock() {
                                let _ = child_guard.kill();
                            }
                        }
                    });
                }
                return Ok(());
            }
            // No active session job: if a caller is cancelling while idle,
            // nothing to kill; fall through for a rare one-shot active job.
        }

        let guard = self
            .active
            .lock()
            .map_err(|_| PluginError::Process("Active job lock poisoned".into()))?;
        let Some(job) = guard.as_ref() else {
            return Ok(());
        };
        if let Some(jid) = job_id {
            if job.job_id != jid {
                return Ok(());
            }
        }
        job.cancelled.store(true, Ordering::SeqCst);
        if let Ok(mut stdin) = job.stdin.lock() {
            stdin.take();
        }
        if let Ok(mut child) = job.child.lock() {
            let _ = child.kill();
        }
        Ok(())
    }
}

/// Locate a sidecar bundled beside the running executable (or in a nearby dev
/// `binaries` folder) before falling back to `PATH`.
fn resolve_bundled_executable(default_bin: &str) -> Option<PathBuf> {
    let mut names: Vec<String> = Vec::new();
    if cfg!(windows) {
        names.push(format!("{default_bin}.exe"));
        names.push(format!("{default_bin}-x86_64-pc-windows-msvc.exe"));
    }
    names.push(default_bin.to_string());

    let mut dirs: Vec<PathBuf> = Vec::new();
    if let Ok(current) = std::env::current_exe() {
        if let Some(parent) = current.parent() {
            dirs.push(parent.to_path_buf());
            dirs.push(parent.join("binaries"));
            if let Some(grandparent) = parent.parent() {
                dirs.push(grandparent.to_path_buf());
                dirs.push(grandparent.join("binaries"));
            }
        }
    }
    // Development fallback: workspace `src-tauri/binaries` next to the crate.
    if let Some(manifest_dir) = option_env!("CARGO_MANIFEST_DIR") {
        if let Some(workspace_root) = Path::new(manifest_dir).ancestors().nth(2) {
            dirs.push(workspace_root.join("src-tauri").join("binaries"));
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        dirs.push(cwd.join("binaries"));
        dirs.push(cwd);
    }

    find_executable_in(&dirs, &names)
}

fn find_executable_in(dirs: &[PathBuf], names: &[String]) -> Option<PathBuf> {
    for dir in dirs {
        for name in names {
            let candidate = dir.join(name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    #[test]
    fn validates_absolute_existing_paths() {
        let dir = std::env::temp_dir();
        let existing = dir.join("evoury_runner_validation_test.tmp");
        std::fs::write(&existing, b"x").unwrap();
        assert!(validate_absolute_existing_paths(&[existing.to_string_lossy().to_string()]).is_ok());
        assert!(validate_absolute_existing_paths(&["relative/file.psd".into()]).is_err());
        assert!(validate_absolute_existing_paths(&[format!(
            "{}\\..\\escape.psd",
            dir.display()
        )])
        .is_err());
        assert!(validate_absolute_existing_paths(&[dir
            .join("definitely_missing_evoury_file.tmp")
            .to_string_lossy()
            .to_string()])
        .is_err());
        let _ = std::fs::remove_file(&existing);
    }

    #[test]
    fn sanitizes_package_names() {
        assert_eq!(sanitize_package_name(" a/b:c*? ", "Fallback"), "a_b_c__");
        assert_eq!(sanitize_package_name("...   ", "Fallback"), "Fallback");
    }

    #[cfg(windows)]
    fn write_script(dir: &Path, name: &str, body: &str) -> PathBuf {
        let path = dir.join(name);
        std::fs::write(&path, body).unwrap();
        path
    }

    #[test]
    fn bundled_executable_lookup_prefers_install_layout_and_falls_back_to_binaries() {
        let root = std::env::temp_dir().join(format!(
            "evoury_runner_lookup_{}",
            uuid::Uuid::new_v4()
        ));
        let install_dir = root.join("install");
        let binaries_dir = install_dir.join("binaries");
        std::fs::create_dir_all(&install_dir).unwrap();
        std::fs::create_dir_all(&binaries_dir).unwrap();
        let names = vec![
            "kaelovun-cli.exe".to_string(),
            "kaelovun-cli-x86_64-pc-windows-msvc.exe".to_string(),
        ];
        let dirs = vec![install_dir.clone(), binaries_dir.clone()];

        assert!(find_executable_in(&dirs, &names).is_none());

        let binary = binaries_dir.join("kaelovun-cli-x86_64-pc-windows-msvc.exe");
        std::fs::write(&binary, b"").unwrap();
        assert_eq!(find_executable_in(&dirs, &names), Some(binary.clone()));

        let bundled = install_dir.join("kaelovun-cli.exe");
        std::fs::write(&bundled, b"").unwrap();
        assert_eq!(find_executable_in(&dirs, &names), Some(bundled));

        let _ = std::fs::remove_dir_all(&root);
    }

    #[cfg(windows)]
    #[test]
    fn ndjson_job_reports_completion_summary_and_rewrites_job_id() {
        let dir = std::env::temp_dir().join(format!(
            "evoury_runner_test_{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let script = write_script(
            &dir,
            "ok.cmd",
            "@echo off\r\necho {\"event\":\"start\",\"jobId\":\"python-internal\",\"timestamp\":\"t\"}\r\necho {\"event\":\"summary\",\"jobId\":\"python-internal\",\"timestamp\":\"t\",\"summary\":{\"processed\":1,\"failed\":0,\"warnings\":0,\"savedBytes\":10,\"durationSec\":0.1}}\r\nexit /b 0\r\n",
        );
        let runner = SidecarRunner::new();
        let bus = EventBus::default();
        let mut rx = bus.subscribe();
        let job_id = "rust-job-123";
        let done = runner
            .spawn_ndjson(
                "kaelovun",
                job_id,
                script,
                vec![],
                bus.clone(),
            )
            .unwrap();
        let outcome = futures_block_on(done).unwrap();
        assert_eq!(outcome.status, "completed");
        assert!(outcome.success);
        assert_eq!(outcome.job_id, job_id);
        assert_eq!(outcome.exit_code, Some(0));
        assert_eq!(
            outcome.summary.as_ref().unwrap().get("processed").and_then(|v| v.as_u64()),
            Some(1)
        );
        // Payload jobId must be rewritten to the Rust job id.
        let event = rx.try_recv().unwrap();
        match event {
            AtlasEvent::PluginStream { job_id: jid, payload, .. } => {
                assert_eq!(jid, job_id);
                assert_eq!(payload.get("jobId").and_then(|v| v.as_str()), Some(job_id));
            }
            other => panic!("unexpected event: {other:?}"),
        }
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    #[test]
    fn ndjson_job_reports_failure_and_error_event() {
        let dir = std::env::temp_dir().join(format!(
            "evoury_runner_fail_{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let script = write_script(
            &dir,
            "fail.cmd",
            "@echo off\r\necho {\"event\":\"error\",\"jobId\":\"x\",\"timestamp\":\"t\",\"message\":\"boom\"}\r\nexit /b 3\r\n",
        );
        let runner = SidecarRunner::new();
        let done = runner
            .spawn_ndjson("kaelovun", "jid-fail", script, vec![], EventBus::default())
            .unwrap();
        let outcome = futures_block_on(done).unwrap();
        assert_eq!(outcome.status, "failed");
        assert!(!outcome.success);
        assert_eq!(outcome.exit_code, Some(3));
        assert_eq!(outcome.error.as_deref(), Some("boom"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    #[test]
    fn ndjson_job_supports_naming_reply_and_cancel() {
        let dir = std::env::temp_dir().join(format!(
            "evoury_runner_cancel_{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        // A script that stays alive until killed. `ping` delays then loops via goto.
        let script = write_script(
            &dir,
            "hang.cmd",
            "@echo off\r\n:loop\r\nping -n 2 127.0.0.1 >nul\r\ngoto loop\r\n",
        );
        let runner = SidecarRunner::new();
        let done = runner
            .spawn_ndjson("kaelovun", "jid-cancel", script, vec![], EventBus::default())
            .unwrap();
        std::thread::sleep(Duration::from_millis(150));
        // Wrong job id must be rejected.
        let wrong = NamingReply {
            action: "name".into(),
            job_id: "other".into(),
            value: Some("X".into()),
        };
        assert!(runner.send_naming_reply(&wrong).is_err());
        runner.cancel().unwrap();
        let outcome = futures_block_on(done).unwrap();
        assert_eq!(outcome.status, "cancelled");
        assert!(outcome.cancelled);
        assert!(!outcome.success);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    #[test]
    fn session_reuses_one_process_across_jobs_naming_and_graceful_cancel() {
        let dir = std::env::temp_dir().join(format!(
            "evoury_runner_session_{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let script = write_script(
            &dir,
            "session.py",
            r#"
import json
import sys
from pathlib import Path

log = Path(__file__).with_name("session.log")

def note(text):
    with log.open("a", encoding="utf-8") as handle:
        handle.write(text + "\n")

def emit(payload):
    print(json.dumps(payload), flush=True)

note("started")
naming = False
holding = False
for raw in sys.stdin:
    line = raw.strip()
    if not line:
        continue
    try:
        data = json.loads(line)
    except Exception:
        data = {}
    job_id = data.get("jobId", "")
    if naming:
        naming = False
        note("named:" + line)
        emit({"event": "session_job_finished", "jobId": job_id, "ok": True})
        continue
    if data.get("type") == "pause":
        note("paused")
        continue
    if data.get("type") == "resume":
        note("resumed")
        continue
    if holding:
        if data.get("type") == "cancel":
            holding = False
            note("cancelled")
            emit({"event": "session_job_finished", "jobId": job_id, "ok": False, "cancelled": True})
        continue
    if data.get("type") in ("shutdown", "close", "quit"):
        break
    args = data.get("args") or []
    if "--hold" in args:
        holding = True
        note("holding")
        continue
    if "--interactive-name" in args:
        naming = True
        note("awaiting")
        emit({
            "event": "awaiting_name",
            "jobId": job_id,
            "timestamp": "t",
            "defaultName": "D",
        })
        continue
    note("job")
    emit({"event": "start", "jobId": job_id, "timestamp": "t"})
    emit({
        "event": "summary",
        "jobId": job_id,
        "timestamp": "t",
        "summary": {
            "processed": 1,
            "failed": 0,
            "warnings": 0,
            "savedBytes": 5,
            "durationSec": 0.01,
        },
    })
    emit({"event": "session_job_finished", "jobId": job_id, "ok": True})
"#,
        );
        let runner = SidecarRunner::new();
        let bus = EventBus::default();
        runner
            .start_session(
                "kaelovun",
                PathBuf::from("python"),
                vec![script.to_string_lossy().to_string()],
                bus.clone(),
            )
            .unwrap();

        let rx1 = runner
            .run_session_job("job-1", vec![], bus.clone())
            .unwrap();
        let first = futures_block_on(rx1).unwrap();
        assert!(first.success);
        assert_eq!(first.status, "completed");
        assert_eq!(
            first.summary.as_ref().unwrap().get("processed").and_then(|v| v.as_u64()),
            Some(1)
        );

        let rx2 = runner
            .run_session_job("job-2", vec!["--interactive-name".into()], bus.clone())
            .unwrap();
        runner
            .send_naming_reply(&NamingReply {
                action: "name".into(),
                job_id: "job-2".into(),
                value: Some("My Archive".into()),
            })
            .unwrap();
        let second = futures_block_on(rx2).unwrap();
        assert!(second.success);
        assert_eq!(second.status, "completed");

        runner.pause_session().unwrap();
        runner.resume_session().unwrap();

        let rx3 = runner
            .run_session_job("job-3", vec!["--hold".into()], bus.clone())
            .unwrap();
        runner.cancel_job(Some("job-3")).unwrap();
        let third = futures_block_on(rx3).unwrap();
        assert_eq!(third.status, "cancelled");
        assert!(third.cancelled);
        assert!(!third.success);

        runner.close_session().unwrap();
        let log = std::fs::read_to_string(dir.join("session.log")).unwrap();
        assert_eq!(
            log.lines().filter(|line| *line == "started").count(),
            1,
            "session must start one sidecar process: {log}"
        );
        assert!(log.contains("named:"));
        assert!(log.contains("My Archive"));
        assert!(log.contains("paused"));
        assert!(log.contains("resumed"));
        assert!(log.contains("cancelled"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(windows)]
    fn futures_block_on<F: std::future::Future>(future: F) -> F::Output {
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap()
            .block_on(future)
    }
}
