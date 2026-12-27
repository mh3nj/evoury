use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PluginKind {
    SidecarPython,
    NativeRust,
    Hybrid,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginManifest {
    pub id: String,
    pub name: String,
    pub version: String,
    pub description: String,
    pub kind: PluginKind,
    pub protocol_version: String,
    pub default_executable: Option<String>,
    pub capabilities: Vec<String>,
    pub supported_modes: Vec<String>,
    pub enabled_by_default: bool,
    pub writes_sidecar_default: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthCheck {
    pub name: String,
    pub ok: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginJobRequest {
    pub plugin_id: String,
    pub mode: String,
    pub inputs: Vec<String>,
    #[serde(default)]
    pub options: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NamingReply {
    pub action: String, // "name" | "skip" | "cancel"
    pub job_id: String,
    pub value: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "event", rename_all = "snake_case")]
pub enum PluginEvent {
    Start {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        mode: String,
    },
    Stage {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        stage: String,
        pct: u8,
    },
    Progress {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        current: usize,
        total: usize,
        #[serde(default)]
        message: String,
    },
    AwaitingName {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        #[serde(rename = "sourceFile")]
        source_file: String,
        #[serde(rename = "defaultName")]
        default_name: String,
        #[serde(rename = "previewUrl")]
        preview_url: Option<String>,
        #[serde(rename = "detectedFiles", default)]
        detected_files: Vec<serde_json::Value>,
    },
    SidecarWritten {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        path: String,
    },
    Warning {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        message: String,
    },
    Error {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        message: String,
    },
    Health {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        ok: bool,
        checks: Vec<HealthCheck>,
    },
    Summary {
        #[serde(rename = "jobId")]
        job_id: String,
        timestamp: String,
        summary: serde_json::Value,
    },
}
