use atlas_db::EvouryDb;
use atlas_events::EventBus;
use atlas_plugins::runner::SidecarRunner;
use std::path::PathBuf;
use std::process::Child;
use std::sync::{Arc, Mutex};

pub struct AppState {
    pub db: EvouryDb,
    pub bus: EventBus,
    pub runner: SidecarRunner,
    pub mcp_child: Arc<Mutex<Option<Child>>>,
    pub db_path: PathBuf,
}

impl AppState {
    pub fn new(db_path: PathBuf) -> Result<Self, String> {
        let db = EvouryDb::open(&db_path).map_err(|e| e.to_string())?;
        let bus = EventBus::default();
        let runner = SidecarRunner::new();

        // Seed plugin registry records with all 7 built-in engines (including Kaelovun)
        for m in atlas_plugins::builtin_manifests() {
            let kind_str = match m.kind {
                atlas_plugins::PluginKind::SidecarPython => "sidecar_python",
                atlas_plugins::PluginKind::NativeRust => "native_rust",
                atlas_plugins::PluginKind::Hybrid => "hybrid",
            };
            let rec = atlas_db::repository::PluginRegistryRecord {
                id: m.id,
                name: m.name,
                version: m.version,
                kind: kind_str.to_string(),
                executable: m.default_executable,
                enabled: m.enabled_by_default,
                config_json: serde_json::json!({
                    "writeSidecar": m.writes_sidecar_default,
                    "protocolVersion": m.protocol_version,
                })
                .to_string(),
                updated_at: chrono::Utc::now().to_rfc3339(),
            };
            let _ = db.upsert_plugin_record(&rec);
        }

        Ok(Self {
            db,
            bus,
            runner,
            mcp_child: Arc::new(Mutex::new(None)),
            db_path,
        })
    }
}
