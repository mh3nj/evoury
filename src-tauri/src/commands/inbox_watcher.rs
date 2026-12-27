//! Live `_Inbox` filesystem watcher and zip-slip-safe single-file extraction for OS drag-out.

use crate::state::AppState;
use atlas_events::AtlasEvent;
use notify::{Config, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use std::sync::mpsc::channel;
use tauri::State;

#[tauri::command]
pub fn extract_single_entry_to_temp(
    archive_path: String,
    entry_path: String,
) -> Result<String, String> {
    let archive = Path::new(&archive_path);
    if !archive.is_absolute() || !archive.exists() {
        return Err(format!("Archive not found or relative path: {archive_path}"));
    }
    let rel = Path::new(&entry_path);
    if rel.is_absolute()
        || rel.components().any(|c| matches!(c, Component::ParentDir | Component::RootDir))
    {
        return Err("Refused unsafe archive entry path".into());
    }

    let out_dir = std::env::temp_dir().join("evoury_peek_extract");
    std::fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;

    let status = Command::new("7z")
        .arg("e")
        .arg("-y")
        .arg(format!("-o{}", out_dir.display()))
        .arg(archive)
        .arg(&entry_path)
        .status()
        .map_err(|e| format!("Failed to invoke 7z: {e}"))?;

    if !status.success() {
        return Err(format!("7z exited with status {status}"));
    }

    let file_name = rel
        .file_name()
        .ok_or_else(|| "Invalid entry filename".to_string())?;
    let extracted: PathBuf = out_dir.join(file_name);
    if !extracted.exists() {
        return Err("Entry was not extracted".into());
    }
    Ok(extracted.to_string_lossy().to_string())
}

#[tauri::command]
pub fn start_inbox_watcher(
    state: State<'_, AppState>,
    library_id: String,
    inbox_dir: String,
) -> Result<(), String> {
    let root = PathBuf::from(&inbox_dir);
    if !root.is_absolute() {
        return Err("Inbox path must be absolute".into());
    }
    if !root.exists() {
        std::fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    }

    let bus = state.bus.clone();
    std::thread::spawn(move || {
        let (tx, rx) = channel();
        let Ok(mut watcher) = RecommendedWatcher::new(tx, Config::default()) else {
            return;
        };
        if watcher.watch(&root, RecursiveMode::NonRecursive).is_err() {
            return;
        }
        for event in rx.into_iter().flatten() {
            if matches!(event.kind, EventKind::Create(_)) {
                for path in event.paths {
                    if path.is_file() {
                        bus.emit(AtlasEvent::InboxFileAdded {
                            library_id: library_id.clone(),
                            path: path.to_string_lossy().to_string(),
                            detected_at: chrono::Utc::now().to_rfc3339(),
                        });
                    }
                }
            }
        }
    });
    Ok(())
}
