use crate::manifest::NamingReply;
use crate::PluginError;
use atlas_events::{AtlasEvent, EventBus};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::{Arc, Mutex};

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

/// Generic managed sidecar subprocess runner supporting NDJSON stdout streaming,
/// interactive stdin JSON handoff (`awaiting_name`), and clean cancellation.
#[derive(Clone, Default)]
pub struct SidecarRunner {
    active_child: Arc<Mutex<Option<Child>>>,
    active_stdin: Arc<Mutex<Option<ChildStdin>>>,
    executable_overrides: Arc<Mutex<std::collections::HashMap<String, PathBuf>>>,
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
        PathBuf::from(default_bin)
    }

    pub fn spawn_ndjson(
        &self,
        plugin_id: &str,
        job_id: &str,
        executable: PathBuf,
        args: Vec<String>,
        bus: EventBus,
    ) -> Result<(), PluginError> {
        self.cancel()?;

        let mut cmd = Command::new(&executable);
        cmd.args(&args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        let mut child = cmd.spawn().map_err(|e| {
            PluginError::Process(format!("Failed to spawn {}: {e}", executable.display()))
        })?;

        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| PluginError::Process("Missing stdout pipe".into()))?;
        let stderr = child.stderr.take();
        let stdin = child.stdin.take();

        *self
            .active_stdin
            .lock()
            .map_err(|_| PluginError::Process("Stdin lock poisoned".into()))? = stdin;
        *self
            .active_child
            .lock()
            .map_err(|_| PluginError::Process("Child lock poisoned".into()))? = Some(child);

        let child_arc = self.active_child.clone();
        let stdin_arc = self.active_stdin.clone();
        let pid_owned = plugin_id.to_string();
        let jid_owned = job_id.to_string();
        let bus_err = bus.clone();
        let pid_err = plugin_id.to_string();
        let jid_err = job_id.to_string();

        if let Some(err_pipe) = stderr {
            std::thread::spawn(move || {
                let reader = BufReader::new(err_pipe);
                for line in reader.lines().map_while(Result::ok) {
                    let trimmed = line.trim();
                    if !trimmed.is_empty() {
                        bus_err.emit(AtlasEvent::PluginStream {
                            plugin_id: pid_err.clone(),
                            job_id: jid_err.clone(),
                            payload: serde_json::json!({
                                "event": "warning",
                                "jobId": jid_err,
                                "message": trimmed,
                            }),
                        });
                    }
                }
            });
        }

        std::thread::spawn(move || {
            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                let trimmed = line.trim();
                if let Ok(json_val) = serde_json::from_str::<serde_json::Value>(trimmed) {
                    bus.emit(AtlasEvent::PluginStream {
                        plugin_id: pid_owned.clone(),
                        job_id: jid_owned.clone(),
                        payload: json_val,
                    });
                }
            }
            if let Ok(mut guard) = child_arc.lock() {
                if let Some(mut c) = guard.take() {
                    let _ = c.wait();
                }
            }
            if let Ok(mut sguard) = stdin_arc.lock() {
                *sguard = None;
            }
        });

        Ok(())
    }

    pub fn send_naming_reply(&self, reply: &NamingReply) -> Result<(), PluginError> {
        let mut guard = self
            .active_stdin
            .lock()
            .map_err(|_| PluginError::Process("Stdin lock poisoned".into()))?;
        let stdin = guard
            .as_mut()
            .ok_or_else(|| PluginError::Process("No active plugin job awaiting stdin".into()))?;
        let sanitized = reply
            .value
            .as_deref()
            .map(|v| sanitize_package_name(v, "Untitled_Asset"));
        let line = serde_json::json!({
            "action": reply.action,
            "jobId": reply.job_id,
            "value": sanitized,
        });
        writeln!(stdin, "{line}")?;
        stdin.flush()?;
        Ok(())
    }

    pub fn cancel(&self) -> Result<(), PluginError> {
        if let Ok(mut guard) = self.active_child.lock() {
            if let Some(mut c) = guard.take() {
                let _ = c.kill();
                let _ = c.wait();
            }
        }
        if let Ok(mut sguard) = self.active_stdin.lock() {
            *sguard = None;
        }
        Ok(())
    }
}
