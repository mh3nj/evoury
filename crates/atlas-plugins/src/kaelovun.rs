//! Kaelovun v2.0.0 plugin adapter (Python sidecar `kaelovun-cli` with NDJSON protocol v1).
//!
//! Keeps Kaelovun as a first-class Evoury plugin with `write_sidecar` defaulting to `true`,
//! interactive naming handoff via stdin JSON, standalone GUI launching, and full engine health checks.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::runner::{validate_absolute_existing_paths, JobOutcome, SidecarRunner};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::KAELOVUN_VERSION;
use atlas_events::EventBus;
use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};
use tokio::sync::oneshot;
use uuid::Uuid;

pub fn manifest() -> PluginManifest {
    PluginManifest {
        id: "kaelovun".into(),
        name: "Kaelovun".into(),
        version: KAELOVUN_VERSION.into(),
        description: "Asset ingest, organizer, preview renderer, archive converter (7z/zip/rar/smallest), CRC integrity verifier, and sidecar manifest writer.".into(),
        kind: PluginKind::SidecarPython,
        protocol_version: "ndjson-v1".into(),
        default_executable: Some("kaelovun-cli".into()),
        capabilities: vec![
            "ingest".into(),
            "organize".into(),
            "convert".into(),
            "verify".into(),
            "plan".into(),
            "health".into(),
            "interactive_naming".into(),
            "write_sidecar".into(),
        ],
        supported_modes: vec![
            "process".into(),
            "convert".into(),
            "verify".into(),
            "plan".into(),
            "health".into(),
        ],
        enabled_by_default: true,
        writes_sidecar_default: true,
    }
}

pub struct KaelovunPlugin {
    runner: SidecarRunner,
    bus: EventBus,
}

impl KaelovunPlugin {
    pub fn new(runner: SidecarRunner, bus: EventBus) -> Self {
        Self { runner, bus }
    }

    pub fn build_args(req: &PluginJobRequest) -> Result<Vec<String>, PluginError> {
        let mut args = vec!["--json".to_string()];
        let is_process = matches!(req.mode.as_str(), "process" | "ingest");
        let accepts_format = matches!(req.mode.as_str(), "process" | "ingest" | "plan");

        match req.mode.as_str() {
            "health" => args.push("--health".into()),
            "plan" => args.push("--plan".into()),
            "verify" => args.push("--verify-only".into()),
            "convert" => {
                // `target` is accepted as a legacy alias for `format`.
                let fmt = req
                    .options
                    .get("format")
                    .or_else(|| req.options.get("target"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("7z");
                if !matches!(fmt, "7z" | "rar" | "zip" | "smallest") {
                    return Err(PluginError::Process(format!(
                        "Unsupported convert format: {fmt} (expected 7z, rar, zip or smallest)"
                    )));
                }
                args.push("--convert-to".into());
                args.push(fmt.to_string());
            }
            "process" | "ingest" => {}
            other => return Err(PluginError::UnsupportedMode(other.to_string())),
        }

        if accepts_format {
            if let Some(fmt) = req.options.get("format").and_then(|v| v.as_str()) {
                if !matches!(fmt, "rar" | "7z" | "zip" | "smallest") {
                    return Err(PluginError::Process(format!(
                        "Unsupported archive format: {fmt} (expected rar, 7z, zip or smallest)"
                    )));
                }
                args.push("--format".into());
                args.push(fmt.to_string());
            }
        }
        if is_process {
            if let Some(name) = req.options.get("name").and_then(|v| v.as_str()) {
                if !name.trim().is_empty() {
                    args.push("--name".into());
                    args.push(name.trim().to_string());
                }
            }
        }
        if req.mode == "convert" {
            if let Some(original) = req.options.get("original").and_then(|v| v.as_str()) {
                if !matches!(original, "keep" | "recycle") {
                    return Err(PluginError::Process(format!(
                        "Unsupported original handling: {original} (expected keep or recycle)"
                    )));
                }
                args.push("--original".into());
                args.push(original.to_string());
            }
            for (key, flag) in [
                ("allowLarger", "--allow-larger"),
                ("noRecursive", "--no-recursive"),
                ("plan", "--plan"),
            ] {
                if req.options.get(key).and_then(|v| v.as_bool()).unwrap_or(false) {
                    args.push(flag.into());
                }
            }
            if let Some(password) = req.options.get("password").and_then(|v| v.as_str()) {
                if !password.is_empty() {
                    args.push("--password".into());
                    args.push(password.to_string());
                }
            }
        }
        if req
            .options
            .get("noCleanup")
            .and_then(|v| v.as_bool())
            .unwrap_or(false)
            && (is_process || req.mode == "convert")
        {
            args.push("--no-cleanup".into());
        }
        if is_process
            && req
                .options
                .get("resumeFailed")
                .and_then(|v| v.as_bool())
                .unwrap_or(false)
        {
            args.push("--resume-failed".into());
        }
        if let Some(level) = req.options.get("level").and_then(|v| v.as_str()) {
            if !matches!(level, "fast" | "normal" | "best") {
                return Err(PluginError::Process(format!("Unsupported level: {level}")));
            }
            args.push("--level".into());
            args.push(level.to_string());
        }
        if let Some(verify) = req.options.get("verify").and_then(|v| v.as_str()) {
            if !matches!(verify, "standard" | "paranoid") {
                return Err(PluginError::Process(format!("Unsupported verify level: {verify}")));
            }
            args.push("--verify".into());
            args.push(verify.to_string());
        }
        if let Some(engine) = req.options.get("engine").and_then(|v| v.as_str()) {
            if !matches!(engine, "adobe" | "affinity" | "auto") {
                return Err(PluginError::Process(format!("Unsupported engine: {engine}")));
            }
            args.push("--engine".into());
            args.push(engine.to_string());
        }
        if let Some(workspace) = req.options.get("workspace").and_then(|v| v.as_str()) {
            if !workspace.trim().is_empty() {
                args.push("--workspace".into());
                args.push(workspace.to_string());
            }
        }
        if let Some(output_dir) = req
            .options
            .get("outputDir")
            .or_else(|| req.options.get("output_dir"))
            .or_else(|| req.options.get("output"))
            .and_then(|v| v.as_str())
        {
            let trimmed = output_dir.trim();
            if !trimmed.is_empty() {
                if !Path::new(trimmed).is_absolute() {
                    return Err(PluginError::Process(format!(
                        "Output directory must be absolute: {trimmed}"
                    )));
                }
                args.push("--output".into());
                args.push(trimmed.to_string());
            }
        }
        let interactive = req
            .options
            .get("interactiveName")
            .or_else(|| req.options.get("interactive_naming"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        if interactive && is_process {
            args.push("--interactive-name".into());
        }
        // write_sidecar defaults to ON (true) so Evoury immediately receives `.kaelovun.json` manifests.
        let write_sidecar = req
            .options
            .get("writeSidecar")
            .or_else(|| req.options.get("write_sidecar"))
            .and_then(|v| v.as_bool())
            .unwrap_or(true);
        args.push(if write_sidecar {
            "--write-sidecar".into()
        } else {
            "--no-sidecar".into()
        });

        args.extend(req.inputs.iter().cloned());
        Ok(args)
    }

    pub fn spawn_job_with_outcome(
        &self,
        req: &PluginJobRequest,
    ) -> Result<(String, oneshot::Receiver<JobOutcome>), PluginError> {
        if req.mode != "health" {
            validate_absolute_existing_paths(&req.inputs)?;
        }
        let job_id = Uuid::new_v4().to_string();
        let args = Self::build_args(req)?;
        let exe = self.runner.get_executable("kaelovun", "kaelovun-cli");
        let done = self
            .runner
            .spawn_ndjson("kaelovun", &job_id, exe, args, self.bus.clone())?;
        Ok((job_id, done))
    }

    pub fn spawn_job(&self, req: &PluginJobRequest) -> Result<String, PluginError> {
        Ok(self.spawn_job_with_outcome(req)?.0)
    }

    /// Start the persistent batch session used by Evoury's auto-draining queue.
    /// One sidecar process (and one set of design apps) serves every row until
    /// the queue empties or the user cancels.
    pub fn start_session(&self) -> Result<(), PluginError> {
        let exe = self.runner.get_executable("kaelovun", "kaelovun-cli");
        self.runner.start_session(
            "kaelovun",
            exe,
            vec!["--json".into(), "--session".into()],
            self.bus.clone(),
        )
    }

    pub fn spawn_session_job(
        &self,
        req: &PluginJobRequest,
    ) -> Result<(String, oneshot::Receiver<JobOutcome>), PluginError> {
        if req.mode != "health" {
            validate_absolute_existing_paths(&req.inputs)?;
        }
        let job_id = Uuid::new_v4().to_string();
        let args = Self::build_args(req)?;
        let done = self
            .runner
            .run_session_job(&job_id, args, self.bus.clone())?;
        Ok((job_id, done))
    }

    pub fn launch_standalone_gui(&self) -> Result<(), PluginError> {
        let exe = self.runner.get_executable("kaelovun-gui", "Kaelovun");
        Command::new(&exe)
            .spawn()
            .map_err(|e| PluginError::Process(format!("Failed to launch {}: {e}", exe.display())))?;
        Ok(())
    }

    /// Run a one-shot metadata command (settings / name history) and return the
    /// JSON event it emitted on stdout.
    pub fn run_meta(
        &self,
        args: &[&str],
        stdin_payload: Option<&str>,
    ) -> Result<serde_json::Value, PluginError> {
        let exe = self.runner.get_executable("kaelovun", "kaelovun-cli");
        let mut cmd = Command::new(&exe);
        cmd.args(args)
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
            PluginError::Process(format!("Failed to spawn {}: {e}", exe.display()))
        })?;
        if let Some(mut stdin) = child.stdin.take() {
            if let Some(payload) = stdin_payload {
                let _ = stdin.write_all(payload.as_bytes());
                let _ = stdin.flush();
            }
        }
        let output = child
            .wait_with_output()
            .map_err(|e| PluginError::Process(format!("kaelovun-cli meta command failed: {e}")))?;
        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut last: Option<serde_json::Value> = None;
        for line in stdout.lines() {
            let trimmed = line.trim();
            if !trimmed.starts_with('{') {
                continue;
            }
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) {
                if val.get("event").and_then(|v| v.as_str()).is_some() {
                    last = Some(val);
                }
            }
        }
        if let Some(val) = last {
            if val.get("event").and_then(|v| v.as_str()) == Some("error") {
                let message = val
                    .get("message")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Kaelovun command failed.");
                return Err(PluginError::Process(message.to_string()));
            }
            return Ok(val);
        }
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(PluginError::Process(if stderr.trim().is_empty() {
            format!("kaelovun-cli exited with status {}", output.status)
        } else {
            stderr.trim().to_string()
        }))
    }
}

#[async_trait]
impl EvouryPlugin for KaelovunPlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        let exe = self.runner.get_executable("kaelovun", "kaelovun-cli");
        let output = tokio::task::spawn_blocking(move || {
            Command::new(&exe).args(["--json", "--health"]).output()
        })
        .await
        .map_err(|e| PluginError::Process(format!("Health probe task failed: {e}")))?;
        match output {
            Ok(out) if out.status.success() => {
                let stdout = String::from_utf8_lossy(&out.stdout);
                for line in stdout.lines() {
                    if let Ok(val) = serde_json::from_str::<serde_json::Value>(line) {
                        if val.get("event").and_then(|e| e.as_str()) == Some("health") {
                            if let Some(checks) = val.get("checks") {
                                let parsed: Vec<HealthCheck> =
                                    serde_json::from_value(checks.clone())?;
                                return Ok(parsed);
                            }
                        }
                    }
                }
                Ok(vec![HealthCheck {
                    name: "kaelovun-cli".into(),
                    ok: true,
                    detail: "Responded without health payload".into(),
                }])
            }
            Ok(out) => Ok(vec![HealthCheck {
                name: "kaelovun-cli".into(),
                ok: false,
                detail: format!("Exited with status {}", out.status),
            }]),
            Err(e) => Ok(vec![HealthCheck {
                name: "kaelovun-cli".into(),
                ok: false,
                detail: format!("Not on PATH ({e}). Build via PyInstaller or set path in Settings."),
            }]),
        }
    }

    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError> {
        let mode = req.mode.clone();
        let (_job_id, done) = self.spawn_job_with_outcome(&req)?;
        let outcome = done.await.map_err(|_| {
            PluginError::Process("Kaelovun job ended without reporting a result".into())
        })?;
        Ok(outcome_json(&mode, outcome))
    }
}

pub fn outcome_json(mode: &str, outcome: JobOutcome) -> serde_json::Value {
    serde_json::json!({
        "pluginId": "kaelovun",
        "jobId": outcome.job_id,
        "mode": mode,
        "status": outcome.status,
        "success": outcome.success,
        "cancelled": outcome.cancelled,
        "exitCode": outcome.exit_code,
        "error": outcome.error,
        "summary": outcome.summary,
        "warningCount": outcome.warning_count,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn request(mode: &str, options: serde_json::Value, inputs: &[&str]) -> PluginJobRequest {
        PluginJobRequest {
            plugin_id: "kaelovun".into(),
            mode: mode.into(),
            inputs: inputs.iter().map(|s| s.to_string()).collect(),
            options: serde_json::from_value::<HashMap<String, serde_json::Value>>(options)
                .expect("options object"),
        }
    }

    #[test]
    fn process_and_ingest_alias_build_expected_args() {
        let expected = vec![
            "--json",
            "--format",
            "7z",
            "--level",
            "best",
            "--verify",
            "standard",
            "--engine",
            "affinity",
            "--interactive-name",
            "--write-sidecar",
            "C:\\inbox\\pack.zip",
        ];
        for mode in ["process", "ingest"] {
            let req = request(
                mode,
                serde_json::json!({
                    "format": "7z",
                    "level": "best",
                    "verify": "standard",
                    "engine": "affinity",
                    "interactiveName": true,
                    "writeSidecar": true
                }),
                &["C:\\inbox\\pack.zip"],
            );
            assert_eq!(KaelovunPlugin::build_args(&req).unwrap(), expected, "mode {mode}");
        }
    }

    #[test]
    fn legacy_snake_case_option_aliases_are_accepted() {
        let req = request(
            "ingest",
            serde_json::json!({
                "write_sidecar": false,
                "interactive_naming": true
            }),
            &["C:\\inbox\\a.psd"],
        );
        let args = KaelovunPlugin::build_args(&req).unwrap();
        assert!(args.contains(&"--interactive-name".to_string()));
        assert!(args.contains(&"--no-sidecar".to_string()));
    }

    #[test]
    fn default_sidecar_is_on() {
        let req = request("process", serde_json::json!({}), &["C:\\inbox\\a.psd"]);
        let args = KaelovunPlugin::build_args(&req).unwrap();
        assert!(args.contains(&"--write-sidecar".to_string()));
        assert!(!args.contains(&"--no-sidecar".to_string()));
    }

    #[test]
    fn convert_accepts_format_and_legacy_target() {
        for key in ["format", "target"] {
            let req = request(
                "convert",
                serde_json::json!({ key: "7z", "writeSidecar": false }),
                &["C:\\assets\\old.zip"],
            );
            let args = KaelovunPlugin::build_args(&req).unwrap();
            assert_eq!(
                args,
                vec![
                    "--json",
                    "--convert-to",
                    "7z",
                    "--no-sidecar",
                    "C:\\assets\\old.zip"
                ]
            );
        }
    }

    #[test]
    fn output_directory_option_maps_to_output_flag() {
        let req = request(
            "process",
            serde_json::json!({"outputDir": "C:\\Library\\Out", "format": "zip"}),
            &["C:\\inbox\\a.psd"],
        );
        assert_eq!(
            KaelovunPlugin::build_args(&req).unwrap(),
            vec![
                "--json",
                "--format",
                "zip",
                "--output",
                "C:\\Library\\Out",
                "--write-sidecar",
                "C:\\inbox\\a.psd"
            ]
        );
        let relative = request(
            "process",
            serde_json::json!({"outputDir": "relative/out"}),
            &["C:\\inbox\\a.psd"],
        );
        assert!(KaelovunPlugin::build_args(&relative).is_err());
    }

    #[test]
    fn plan_verify_and_health_modes_build_flags() {
        let plan = request("plan", serde_json::json!({"format": "zip"}), &["C:\\assets"]);
        assert_eq!(
            KaelovunPlugin::build_args(&plan).unwrap(),
            vec!["--json", "--plan", "--format", "zip", "--write-sidecar", "C:\\assets"]
        );
        let verify = request("verify", serde_json::json!({"verify": "paranoid"}), &["C:\\a.7z"]);
        assert_eq!(
            KaelovunPlugin::build_args(&verify).unwrap(),
            vec!["--json", "--verify-only", "--verify", "paranoid", "--write-sidecar", "C:\\a.7z"]
        );
        let health = request("health", serde_json::json!({}), &[]);
        assert_eq!(
            KaelovunPlugin::build_args(&health).unwrap(),
            vec!["--json", "--health", "--write-sidecar"]
        );
    }

    #[test]
    fn rejects_unknown_modes_and_invalid_options() {
        let unknown = request("explode", serde_json::json!({}), &[]);
        assert!(matches!(
            KaelovunPlugin::build_args(&unknown),
            Err(PluginError::UnsupportedMode(_))
        ));
        for (key, value) in [
            ("format", "tar"),
            ("level", "ultra"),
            ("verify", "crc"),
            ("engine", "gimp"),
        ] {
            let req = request("process", serde_json::json!({ key: value }), &["C:\\a.psd"]);
            assert!(KaelovunPlugin::build_args(&req).is_err(), "{key}={value}");
        }
        let invalid_convert =
            request("convert", serde_json::json!({"format": "tar"}), &["C:\\a.zip"]);
        assert!(KaelovunPlugin::build_args(&invalid_convert).is_err());

        // `smallest` is a valid convert target (builds 7z/ZIP/RAR and keeps the smallest).
        let convert = request("convert", serde_json::json!({"format": "smallest"}), &["C:\\a.zip"]);
        let args = KaelovunPlugin::build_args(&convert).unwrap();
        assert!(args.contains(&"--convert-to".to_string()));
        assert!(args.contains(&"smallest".to_string()));
    }

    #[test]
    fn process_supports_resume_failed_and_no_cleanup() {
        let req = request(
            "process",
            serde_json::json!({"resumeFailed": true, "noCleanup": true}),
            &[],
        );
        let args = KaelovunPlugin::build_args(&req).unwrap();
        assert!(args.contains(&"--resume-failed".to_string()));
        assert!(args.contains(&"--no-cleanup".to_string()));
        // Flags only apply to the modes that understand them.
        let convert = request("convert", serde_json::json!({"noCleanup": true}), &["C:\\a.zip"]);
        let convert_args = KaelovunPlugin::build_args(&convert).unwrap();
        assert!(convert_args.contains(&"--no-cleanup".to_string()));
        assert!(!convert_args.contains(&"--resume-failed".to_string()));
    }

    #[test]
    fn convert_maps_archive_conversion_options() {
        let req = request(
            "convert",
            serde_json::json!({
                "format": "7z",
                "original": "recycle",
                "allowLarger": true,
                "noRecursive": true,
                "password": "secret",
                "plan": true,
                "level": "fast",
                "verify": "paranoid"
            }),
            &["C:\\assets\\old.zip"],
        );
        let args = KaelovunPlugin::build_args(&req).unwrap();
        for expected in [
            "--convert-to", "7z", "--original", "recycle", "--allow-larger",
            "--no-recursive", "--password", "secret", "--plan", "--level", "fast",
            "--verify", "paranoid",
        ] {
            assert!(args.contains(&expected.to_string()), "missing {expected}: {args:?}");
        }
        assert_eq!(args.last().map(String::as_str), Some("C:\\assets\\old.zip"));

        let bad = request("convert", serde_json::json!({"original": "delete"}), &["C:\\a.zip"]);
        assert!(KaelovunPlugin::build_args(&bad).is_err());
    }
}
