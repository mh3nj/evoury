//! Native file picker and dropped-path description commands for Kaelovun.
//!
//! Browser `<input type="file">` and HTML5 drops do not expose absolute paths in
//! Tauri, so the desktop UI resolves real filesystem paths through these commands.

use serde::Serialize;
use std::path::Path;
use tauri_plugin_dialog::DialogExt;

#[derive(Debug, Clone, Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedFile {
    pub path: String,
    pub name: String,
    pub size: u64,
    pub is_dir: bool,
}

fn describe_existing_path(path: &Path) -> Option<PickedFile> {
    let meta = std::fs::metadata(path).ok()?;
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string());
    Some(PickedFile {
        path: path.to_string_lossy().to_string(),
        name,
        size: if meta.is_dir() { 0 } else { meta.len() },
        is_dir: meta.is_dir(),
    })
}

/// Resolve dropped OS paths into metadata entries. Missing paths are skipped;
/// relative paths are rejected because Kaelovun requires absolute inputs.
#[tauri::command]
pub fn describe_dropped_paths(paths: Vec<String>) -> Result<Vec<PickedFile>, String> {
    let mut out = Vec::new();
    for raw in paths {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let path = Path::new(trimmed);
        if !path.is_absolute() {
            return Err(format!("Expected absolute path: {trimmed}"));
        }
        if let Some(entry) = describe_existing_path(path) {
            out.push(entry);
        }
    }
    Ok(out)
}

/// Open the native multi-file picker and return absolute paths with metadata.
#[tauri::command(async)]
pub fn pick_plugin_files(
    app: tauri::AppHandle,
    title: Option<String>,
) -> Result<Vec<PickedFile>, String> {
    let title = title
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Select files to process".to_string());
    let picked = app.dialog().file().set_title(title).blocking_pick_files();
    let mut out = Vec::new();
    if let Some(files) = picked {
        for file in files {
            if let Ok(path) = file.into_path() {
                if let Some(entry) = describe_existing_path(&path) {
                    out.push(entry);
                }
            }
        }
    }
    Ok(out)
}

/// Open the native folder picker. The selected folder is processed recursively
/// (all supported files in every subfolder) by the Kaelovun sidecar.
#[tauri::command(async)]
pub fn pick_plugin_folder(
    app: tauri::AppHandle,
    title: Option<String>,
) -> Result<Vec<PickedFile>, String> {
    let title = title
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Select folder to scan".to_string());
    let picked = app.dialog().file().set_title(title).blocking_pick_folder();
    let mut out = Vec::new();
    if let Some(folder) = picked {
        if let Ok(path) = folder.into_path() {
            if let Some(entry) = describe_existing_path(&path) {
                out.push(entry);
            }
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn describe_dropped_paths_returns_metadata_and_skips_missing() {
        let dir = std::env::temp_dir().join(format!(
            "evoury_picker_test_{}",
            uuid::Uuid::new_v4()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("sample.psd");
        std::fs::write(&file, b"12345").unwrap();

        let entries = describe_dropped_paths(vec![
            file.to_string_lossy().to_string(),
            dir.join("missing.psd").to_string_lossy().to_string(),
            dir.to_string_lossy().to_string(),
        ])
        .unwrap();
        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0].name, "sample.psd");
        assert_eq!(entries[0].size, 5);
        assert!(!entries[0].is_dir);
        assert!(entries[1].is_dir);
        assert_eq!(entries[1].name, dir.file_name().unwrap().to_string_lossy());

        assert!(describe_dropped_paths(vec!["relative.psd".into()]).is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
