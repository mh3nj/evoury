//! Kaelovun v2.0.0 plugin adapter (Python sidecar `kaelovun-cli` with NDJSON protocol v1).
//!
//! Keeps Kaelovun as a first-class Evoury plugin with `write_sidecar` defaulting to `true`,
//! interactive naming handoff via stdin JSON, standalone GUI launching, and full engine health checks.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::runner::{validate_absolute_existing_paths, SidecarRunner};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::KAELOVUN_VERSION;
use atlas_events::EventBus;
use std::process::Command;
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
                if !matches!(fmt, "7z" | "rar" | "zip") {
                    return Err(PluginError::Process(format!(
                        "Unsupported convert format: {fmt} (expected 7z, rar or zip)"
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

    pub fn spawn_job(&self, req: &PluginJobRequest) -> Result<String, PluginError> {
        if req.mode != "health" {
            validate_absolute_existing_paths(&req.inputs)?;
        }
        let job_id = Uuid::new_v4().to_string();
        let args = Self::build_args(req)?;
        let exe = self.runner.get_executable("kaelovun", "kaelovun-cli");
        self.runner
            .spawn_ndjson("kaelovun", &job_id, exe, args, self.bus.clone())?;
        Ok(job_id)
    }

    pub fn launch_standalone_gui(&self) -> Result<(), PluginError> {
        let exe = self.runner.get_executable("kaelovun-gui", "Kaelovun");
        Command::new(&exe)
            .spawn()
            .map_err(|e| PluginError::Process(format!("Failed to launch {}: {e}", exe.display())))?;
        Ok(())
    }
}

#[async_trait]
impl EvouryPlugin for KaelovunPlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        let exe = self.runner.get_executable("kaelovun", "kaelovun-cli");
        let output = Command::new(&exe).args(["--json", "--health"]).output();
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
        let job_id = self.spawn_job(&req)?;
        Ok(serde_json::json!({
            "pluginId": "kaelovun",
            "jobId": job_id,
            "mode": req.mode,
            "status": "spawned"
        }))
    }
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
        let convert = request("convert", serde_json::json!({"format": "smallest"}), &["C:\\a.zip"]);
        assert!(KaelovunPlugin::build_args(&convert).is_err());
    }
}
