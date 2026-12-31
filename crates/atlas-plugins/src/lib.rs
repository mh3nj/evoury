//! Unified plugin architecture for Evoury v2.0.0.
//!
//! Kaelovun (Python sidecar `kaelovun-cli` with NDJSON protocol v1) is registered as a
//! first-class peer plugin right alongside six native Rust engines:
//! LookForge, TypeVault, OrbitRender, RightsGuard, ShipPack, and MindIndex.

pub mod kaelovun;
pub mod lookforge;
pub mod manifest;
pub mod mindindex;
pub mod orbitrender;
pub mod rightsguard;
pub mod runner;
pub mod shippack;
pub mod typevault;

pub use kaelovun::KaelovunPlugin;
pub use manifest::{
    HealthCheck, NamingReply, PluginEvent, PluginJobRequest, PluginKind, PluginManifest,
};
pub use runner::{validate_absolute_existing_paths, JobOutcome, SidecarRunner};

use async_trait::async_trait;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum PluginError {
    #[error("Invalid path: {0}")]
    InvalidPath(String),
    #[error("Plugin not found: {0}")]
    NotFound(String),
    #[error("Process error: {0}")]
    Process(String),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Unsupported mode: {0}")]
    UnsupportedMode(String),
}

#[async_trait]
pub trait EvouryPlugin: Send + Sync {
    fn manifest(&self) -> PluginManifest;
    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError>;
    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError>;
}

/// Build the default manifest list for all 7 Evoury v2.0.0 plugins.
pub fn builtin_manifests() -> Vec<PluginManifest> {
    vec![
        kaelovun::manifest(),
        lookforge::manifest(),
        typevault::manifest(),
        orbitrender::manifest(),
        rightsguard::manifest(),
        shippack::manifest(),
        mindindex::manifest(),
    ]
}
