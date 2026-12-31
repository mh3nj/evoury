//! Open a catalogued archive in the user's default desktop application.

use std::path::Path;
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

fn validate_archive_path(raw: &str) -> Result<&Path, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Archive path is empty".into());
    }
    let archive = Path::new(trimmed);
    if !archive.is_absolute() {
        return Err(format!("Archive path must be absolute: {trimmed}"));
    }
    if !archive.exists() {
        return Err(format!("Archive file not found: {trimmed}"));
    }
    if !archive.is_file() {
        return Err(format!("Archive path is not a file: {trimmed}"));
    }
    Ok(archive)
}

#[tauri::command]
pub fn open_archive_in_default_app(app: AppHandle, archive_path: String) -> Result<(), String> {
    let archive = validate_archive_path(&archive_path)?;
    let path = archive.to_string_lossy().to_string();
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|err| format!("Failed to open archive in default app: {err}"))
}

/// Show a finished archive (or workspace) in the system file manager, selecting
/// it on Windows and macOS. Mirrors the original Kaelovun summary dialog.
#[tauri::command]
pub fn reveal_path_in_file_manager(file_path: String) -> Result<(), String> {
    let trimmed = file_path.trim();
    if trimmed.is_empty() {
        return Err("Path is empty".into());
    }
    let target = Path::new(trimmed);
    if !target.is_absolute() {
        return Err(format!("Path must be absolute: {trimmed}"));
    }
    if !target.exists() {
        return Err(format!("Path not found: {trimmed}"));
    }
    let display = target.to_string_lossy().to_string();
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg("/select,")
            .arg(&display)
            .spawn()
            .map_err(|err| format!("Failed to reveal path: {err}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(&display)
            .spawn()
            .map_err(|err| format!("Failed to reveal path: {err}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let parent = target
            .parent()
            .ok_or_else(|| "Path has no parent folder".to_string())?;
        std::process::Command::new("xdg-open")
            .arg(parent)
            .spawn()
            .map_err(|err| format!("Failed to reveal path: {err}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::validate_archive_path;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn rejects_empty_relative_missing_and_non_file_paths() {
        assert!(validate_archive_path("").is_err());
        assert!(validate_archive_path("   ").is_err());
        assert!(validate_archive_path("relative/archive.7z").is_err());

        let missing = std::env::temp_dir().join("evoury-open-archive-missing-file.7z");
        let _ = std::fs::remove_file(&missing);
        assert!(validate_archive_path(&missing.to_string_lossy()).is_err());
        assert!(validate_archive_path(&std::env::temp_dir().to_string_lossy()).is_err());
    }

    #[test]
    fn accepts_existing_absolute_file() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let file = std::env::temp_dir().join(format!(
            "evoury-open-archive-test-{}-{nanos}.7z",
            std::process::id()
        ));
        std::fs::write(&file, b"test").expect("create temporary archive");
        let raw = file.to_string_lossy().to_string();
        let validated = validate_archive_path(&raw);
        let accepted = validated.expect("valid archive path");
        assert_eq!(accepted, file.as_path());
        let _ = std::fs::remove_file(&file);
    }
}
