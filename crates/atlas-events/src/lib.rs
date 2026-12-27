<<<<<<< HEAD
//! Typed broadcast event bus bridging Rust workers, plugin sidecars, `_Inbox` watchers, and Tauri IPC.

use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum AtlasEvent {
    PluginStream {
        plugin_id: String,
        job_id: String,
        payload: serde_json::Value,
    },
    InboxFileAdded {
        library_id: String,
        path: String,
        detected_at: String,
    },
    IntegrityProgress {
        job_id: String,
        asset_id: String,
        status: String,
        checked: usize,
        total: usize,
    },
    CatalogUpdated {
        reason: String,
        affected_ids: Vec<String>,
    },
    McpStatusChanged {
        running: bool,
        pid: Option<u32>,
    },
    Toast {
        level: String,
        message: String,
    },
}

#[derive(Clone)]
pub struct EventBus {
    tx: broadcast::Sender<AtlasEvent>,
}

impl Default for EventBus {
    fn default() -> Self {
        Self::new(512)
    }
}

impl EventBus {
    pub fn new(capacity: usize) -> Self {
        let (tx, _) = broadcast::channel(capacity.max(32));
        Self { tx }
    }

    pub fn emit(&self, event: AtlasEvent) {
        let _ = self.tx.send(event);
    }

    pub fn subscribe(&self) -> broadcast::Receiver<AtlasEvent> {
        self.tx.subscribe()
    }
}
=======
pub mod bus;
pub mod event;
pub use bus::EventBus;
pub use event::AtlasEvent;
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
