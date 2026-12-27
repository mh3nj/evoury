use crate::state::AppState;
<<<<<<< HEAD
use atlas_core::{
    extract_embedded_fonts, find_auto_stack_suggestions, merge_scanned_asset, parse_version_info,
    scan_changed, scan_library_path, Asset, AutoStackSuggestion, Collection, EmbeddedFontSummary,
    LibraryRoot, LibraryScanResult, LibraryStats, NoteItem, PageResult, Project, SavedSearch,
    TaskItem,
};
use atlas_db::EvouryDb;
use atlas_events::AtlasEvent;
use chrono::{SecondsFormat, Utc};
use std::collections::{BTreeSet, HashMap};
use std::path::Path;
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub fn get_library_stats(state: State<'_, AppState>) -> Result<LibraryStats, String> {
    state.db.stats().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_assets_paginated(
    state: State<'_, AppState>,
    query: String,
    page: usize,
    page_size: usize,
    include_trashed: bool,
) -> Result<PageResult<Asset>, String> {
    state
        .db
        .search_and_paginate(&query, page, page_size, include_trashed)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_asset(state: State<'_, AppState>, asset: Asset) -> Result<(), String> {
    let id = asset.id.clone();
    state.db.upsert_asset(&asset).map_err(|e| e.to_string())?;
    state.bus.emit(AtlasEvent::CatalogUpdated {
        reason: "asset_upserted".into(),
        affected_ids: vec![id],
    });
    Ok(())
}

#[tauri::command]
pub fn fts_search_ids(state: State<'_, AppState>, term: String) -> Result<Vec<String>, String> {
    state.db.fts_match_ids(&term).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn stack_assets(
    state: State<'_, AppState>,
    asset_ids: Vec<String>,
    stack_label: Option<String>,
) -> Result<String, String> {
    if asset_ids.len() < 2 {
        return Err("Provide at least 2 assets to stack".into());
    }
    let key = format!("manual:{}", uuid::Uuid::new_v4());
    for (idx, id) in asset_ids.iter().enumerate() {
        if let Some(mut item) = state.db.get_asset(id).map_err(|e| e.to_string())? {
            item.stack_key = Some(key.clone());
            item.stack_label = stack_label.clone();
            item.version_order = idx as i32;
            item.modified_at = chrono::Utc::now().to_rfc3339();
            state.db.upsert_asset(&item).map_err(|e| e.to_string())?;
        }
    }
    state.bus.emit(AtlasEvent::CatalogUpdated {
        reason: "stacked".into(),
        affected_ids: asset_ids,
    });
    Ok(key)
}

#[tauri::command]
pub fn unstack_asset(state: State<'_, AppState>, asset_id: String) -> Result<(), String> {
    let Some(mut item) = state.db.get_asset(&asset_id).map_err(|e| e.to_string())? else {
        return Err("Asset not found".into());
    };
    item.stack_key = None;
    item.stack_label = None;
    item.version_order = 0;
    state.db.upsert_asset(&item).map_err(|e| e.to_string())?;
    state.bus.emit(AtlasEvent::CatalogUpdated {
        reason: "unstacked".into(),
        affected_ids: vec![asset_id],
    });
=======
use atlas_core::scan::ScanMode;
use std::path::Path;
use std::time::Duration;
use tauri::{Manager, State};
use uuid::Uuid;

/// Scan `path`, adding it as a library folder first if it is not one yet.
///
/// Kept for older callers; new code uses `add_library_root` / `scan_roots`
/// (see `commands::catalog`).
#[tauri::command]
pub async fn scan_library(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    path: String,
    mode: Option<String>,
) -> Result<usize, String> {
    let scan_mode = match mode.as_deref() {
        Some("incremental") => ScanMode::IncrementalScan,
        Some("startup") => ScanMode::StartupScan,
        Some("background") => ScanMode::BackgroundScan,
        Some("verify") => ScanMode::VerificationScan,
        _ => ScanMode::FullScan,
    };
    let root = Path::new(&path);
    if let Err(e) = app.asset_protocol_scope().allow_directory(root, true) {
        eprintln!("could not allow previews from {}: {e}", root.display());
    }
    state.catalog.add_and_scan(root, scan_mode)?;
    Ok(state.library.len())
}

/// What is inside an asset's archive (read from Kaelovun's sidecar, else listed with
/// 7-Zip). Nothing is extracted. Takes an asset id, never a path, so the webview can't
/// point the lister at arbitrary files.
#[tauri::command]
pub async fn get_archive_contents(
    state: State<'_, AppState>,
    asset_id: String,
) -> Result<atlas_scanner::ArchiveContents, String> {
    let id = Uuid::parse_str(&asset_id).map_err(|e| format!("Invalid asset id: {e}"))?;
    let asset = state
        .library
        .get(&id)
        .ok_or_else(|| "That asset is no longer in the library.".to_string())?;
    atlas_scanner::read_contents(
        &asset.archive_path,
        atlas_scanner::contents::DEFAULT_MAX_ENTRIES,
    )
}

#[tauri::command]
pub fn start_watching(state: State<'_, AppState>, path: String) -> Result<(), String> {
    let sender = state.event_bus.sender();
    let mut watcher = state.watcher.lock().map_err(|e| e.to_string())?;
    watcher.start(path, sender, Duration::from_secs(2));
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
    Ok(())
}

#[tauri::command]
<<<<<<< HEAD
pub fn auto_stack_suggestions(
    state: State<'_, AppState>,
    dismissed: Vec<String>,
) -> Result<Vec<AutoStackSuggestion>, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    let set: BTreeSet<String> = dismissed.into_iter().collect();
    Ok(find_auto_stack_suggestions(&all, &set))
}

#[tauri::command]
pub fn auto_group_versions(state: State<'_, AppState>) -> Result<usize, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    let mut updated = 0usize;
    for mut a in all {
        if a.stack_key.is_none() {
            if let Some(v) = parse_version_info(&a.name) {
                a.stack_key = Some(v.stack_key);
                a.slide_label = Some(v.version_label);
                a.version_order = v.order;
                state.db.upsert_asset(&a).map_err(|e| e.to_string())?;
                updated += 1;
            }
        }
    }
    Ok(updated)
}

#[tauri::command]
pub fn list_embedded_fonts(state: State<'_, AppState>) -> Result<Vec<EmbeddedFontSummary>, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    Ok(extract_embedded_fonts(&all))
}

#[tauri::command]
pub fn list_library_roots(state: State<'_, AppState>) -> Result<Vec<LibraryRoot>, String> {
    state.db.list_library_roots().map_err(|e| e.to_string())
}

fn normalize_scan_path(raw: &str) -> String {
    raw.replace('\\', "/")
        .trim_end_matches('/')
        .to_ascii_lowercase()
}

fn validate_library_root(db: &EvouryDb, root: &LibraryRoot) -> Result<LibraryRoot, String> {
    let name = root.name.trim().to_string();
    if name.is_empty() {
        return Err("Library name cannot be empty".into());
    }
    let path = root.path.trim().to_string();
    if path.is_empty() {
        return Err("Library folder path cannot be empty".into());
    }
    let wanted = normalize_scan_path(&path);
    let roots = db.list_library_roots().map_err(|e| e.to_string())?;
    if roots
        .iter()
        .any(|other| other.id != root.id && normalize_scan_path(&other.path) == wanted)
    {
        return Err("A library with this folder is already registered".into());
    }
    Ok(LibraryRoot {
        id: root.id.trim().to_string(),
        name,
        path,
        allowed: root.allowed,
        auto_watch_inbox: root.auto_watch_inbox,
        asset_count: 0,
        last_scan_at: None,
    })
}

/// Grant the webview asset protocol read access to a library folder so paired
/// Kaelovun previews and direct raster images can render in the UI.
pub fn allow_preview_directory(app: &tauri::AppHandle, path: &str) {
    if path.trim().is_empty() {
        return;
    }
    if let Err(err) = app.asset_protocol_scope().allow_directory(path, true) {
        eprintln!("could not allow previews from {path}: {err}");
    }
}

#[tauri::command]
pub fn add_library_root(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    root: LibraryRoot,
) -> Result<(), String> {
    if root.id.trim().is_empty() {
        return Err("Library id cannot be empty".into());
    }
    let clean = validate_library_root(&state.db, &root)?;
    state
        .db
        .upsert_library_root(&clean)
        .map_err(|e| e.to_string())?;
    allow_preview_directory(&app, &clean.path);
=======
pub fn stop_watching(state: State<'_, AppState>) -> Result<(), String> {
    let mut watcher = state.watcher.lock().map_err(|e| e.to_string())?;
    watcher.stop();
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
    Ok(())
}

#[tauri::command]
<<<<<<< HEAD
pub fn update_library_root(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    root: LibraryRoot,
) -> Result<(), String> {
    if root.id.trim().is_empty() {
        return Err("Library id cannot be empty".into());
    }
    let existing = state
        .db
        .get_library_root(root.id.trim())
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Library root not found".to_string())?;
    let mut clean = validate_library_root(&state.db, &root)?;
    // Renaming or moving a library must not alter its scope flags.
    clean.allowed = existing.allowed;
    clean.auto_watch_inbox = existing.auto_watch_inbox;
    state
        .db
        .upsert_library_root(&clean)
        .map_err(|e| e.to_string())?;
    allow_preview_directory(&app, &clean.path);
    Ok(())
}

#[tauri::command]
pub fn remove_library_root(state: State<'_, AppState>, root_id: String) -> Result<usize, String> {
    let affected_ids: Vec<String> = state
        .db
        .list_assets(true)
        .map_err(|e| e.to_string())?
        .into_iter()
        .filter(|asset| asset.library_id == root_id)
        .map(|asset| asset.id)
        .collect();
    let deleted = state
        .db
        .delete_library_root(&root_id)
        .map_err(|e| e.to_string())?;
    state.bus.emit(AtlasEvent::CatalogUpdated {
        reason: "library_removed".into(),
        affected_ids,
    });
    Ok(deleted)
}

/// Scan a registered library root, upserting fresh assets and pruning ones whose
/// files disappeared. Returns the scan result plus the affected asset ids.
pub fn run_library_scan(
    db: &EvouryDb,
    root_id: &str,
) -> Result<(LibraryScanResult, Vec<String>), String> {
    let root = db
        .get_library_root(root_id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Library root not found".to_string())?;
    if !root.allowed {
        return Err("Library scope is disabled for this folder".into());
    }

    let fresh_assets = scan_library_path(root_id, Path::new(&root.path))?;
    let discovered = fresh_assets.len();

    let existing: Vec<Asset> = db
        .list_assets(true)
        .map_err(|e| e.to_string())?
        .into_iter()
        .filter(|asset| asset.library_id == root_id)
        .collect();

    let mut existing_by_path: HashMap<String, Asset> = HashMap::new();
    let mut duplicate_ids: Vec<String> = Vec::new();
    for asset in existing {
        let key = normalize_scan_path(&asset.archive_path);
        if let Some(previous) = existing_by_path.insert(key, asset) {
            duplicate_ids.push(previous.id);
        }
    }

    let mut seen: BTreeSet<String> = BTreeSet::new();
    let mut affected: Vec<String> = Vec::new();
    let mut added = 0usize;
    let mut updated = 0usize;
    let mut unchanged = 0usize;

    for fresh in fresh_assets {
        let key = normalize_scan_path(&fresh.archive_path);
        seen.insert(key.clone());
        match existing_by_path.get(&key) {
            Some(old) => {
                let merged = merge_scanned_asset(old, fresh);
                if scan_changed(old, &merged) {
                    let id = merged.id.clone();
                    db.upsert_asset(&merged).map_err(|e| e.to_string())?;
                    updated += 1;
                    affected.push(id);
                } else {
                    unchanged += 1;
                }
            }
            None => {
                let id = fresh.id.clone();
                db.upsert_asset(&fresh).map_err(|e| e.to_string())?;
                added += 1;
                affected.push(id);
            }
        }
    }

    let mut stale: Vec<String> = duplicate_ids;
    for (key, asset) in &existing_by_path {
        if !seen.contains(key) {
            stale.push(asset.id.clone());
        }
    }
    let removed = db
        .delete_assets_permanently(&stale)
        .map_err(|e| e.to_string())?;
    affected.extend(stale);

    let scanned_at = Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true);
    db.mark_library_root_scanned(root_id, &scanned_at)
        .map_err(|e| e.to_string())?;

    affected.sort();
    affected.dedup();

    Ok((
        LibraryScanResult {
            root_id: root_id.to_string(),
            path: root.path,
            discovered,
            added,
            updated,
            unchanged,
            removed,
            scanned_at,
        },
        affected,
    ))
}

#[tauri::command(async)]
pub fn scan_library_root(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    root_id: String,
) -> Result<LibraryScanResult, String> {
    let (result, affected_ids) = run_library_scan(&state.db, &root_id)?;
    allow_preview_directory(&app, &result.path);
    state.bus.emit(AtlasEvent::CatalogUpdated {
        reason: "library_scanned".into(),
        affected_ids,
    });
    Ok(result)
}

#[tauri::command(async)]
pub fn pick_library_folder(
    app: tauri::AppHandle,
    title: Option<String>,
) -> Result<Option<String>, String> {
    let title = title
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Select library folder".to_string());
    let picked = app
        .dialog()
        .file()
        .set_title(title)
        .blocking_pick_folder();
    Ok(picked
        .and_then(|fp| fp.into_path().ok())
        .map(|path| path.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn list_collections(state: State<'_, AppState>) -> Result<Vec<Collection>, String> {
    state.db.list_collections().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_collection(state: State<'_, AppState>, collection: Collection) -> Result<(), String> {
    state.db.upsert_collection(&collection).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_projects(state: State<'_, AppState>) -> Result<Vec<Project>, String> {
    state.db.list_projects().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_project(state: State<'_, AppState>, project: Project) -> Result<(), String> {
    state.db.upsert_project(&project).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_notes(state: State<'_, AppState>) -> Result<Vec<NoteItem>, String> {
    state.db.list_notes().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_note(state: State<'_, AppState>, note: NoteItem) -> Result<(), String> {
    state.db.upsert_note(&note).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_tasks(state: State<'_, AppState>) -> Result<Vec<TaskItem>, String> {
    state.db.list_tasks().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_task(state: State<'_, AppState>, task: TaskItem) -> Result<(), String> {
    state.db.upsert_task(&task).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_saved_searches(state: State<'_, AppState>) -> Result<Vec<SavedSearch>, String> {
    state.db.list_saved_searches().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn upsert_saved_search(state: State<'_, AppState>, search: SavedSearch) -> Result<(), String> {
    state.db.upsert_saved_search(&search).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use atlas_core::{ArchiveFormat, LibraryRoot};
    use std::fs;
    use std::path::PathBuf;

    fn temp_library(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "evoury-library-{label}-{}",
            uuid::Uuid::new_v4()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn seed_root(db: &EvouryDb, id: &str, path: &Path) {
        db.upsert_library_root(&LibraryRoot {
            id: id.into(),
            name: "Test Library".into(),
            path: path.to_string_lossy().to_string(),
            allowed: true,
            auto_watch_inbox: true,
            asset_count: 0,
            last_scan_at: None,
        })
        .unwrap();
    }

    #[test]
    fn run_library_scan_adds_updates_prunes_and_preserves_metadata() {
        let db = EvouryDb::open_in_memory().unwrap();
        let dir = temp_library("scan");
        fs::create_dir_all(dir.join("Mockups")).unwrap();
        fs::write(dir.join("hero.png"), b"png-one").unwrap();
        fs::write(dir.join("Mockups").join("pack.7z"), b"archive").unwrap();
        seed_root(&db, "lib-1", &dir);

        let (first, affected) = run_library_scan(&db, "lib-1").unwrap();
        assert_eq!(first.discovered, 2);
        assert_eq!(first.added, 2);
        assert_eq!(first.updated, 0);
        assert_eq!(first.unchanged, 0);
        assert_eq!(first.removed, 0);
        assert_eq!(affected.len(), 2);
        assert!(first.scanned_at.ends_with('Z'));

        let roots = db.list_library_roots().unwrap();
        assert_eq!(roots[0].asset_count, 2);
        assert_eq!(roots[0].last_scan_at.as_deref(), Some(first.scanned_at.as_str()));

        let assets = db.list_assets(false).unwrap();
        let hero = assets.iter().find(|a| a.name == "hero").unwrap();
        assert_eq!(hero.archive_format, ArchiveFormat::Image);
        let mut edited = hero.clone();
        edited.tags = vec!["client".into()];
        edited.rating = 5;
        edited.notes = "keep this note".into();
        db.upsert_asset(&edited).unwrap();

        // Touch one file so its size/modified metadata changes.
        fs::write(dir.join("hero.png"), b"png-one-changed").unwrap();

        let (second, _) = run_library_scan(&db, "lib-1").unwrap();
        assert_eq!(second.discovered, 2);
        assert_eq!(second.added, 0);
        assert_eq!(second.updated, 1);
        assert_eq!(second.unchanged, 1);
        assert_eq!(second.removed, 0);
        let hero_after = db.get_asset(&hero.id).unwrap().unwrap();
        assert_eq!(hero_after.tags, vec!["client".to_string()]);
        assert_eq!(hero_after.rating, 5);
        assert_eq!(hero_after.notes, "keep this note");

        // Remove one file and add another; stale catalog rows must be pruned.
        fs::remove_file(dir.join("Mockups").join("pack.7z")).unwrap();
        fs::write(dir.join("fresh.zip"), b"zip-bytes").unwrap();
        let (third, _) = run_library_scan(&db, "lib-1").unwrap();
        assert_eq!(third.discovered, 2);
        assert_eq!(third.added, 1);
        assert_eq!(third.removed, 1);
        assert_eq!(third.unchanged, 1);
        let ids: Vec<String> = db.list_assets(true).unwrap().into_iter().map(|a| a.name).collect();
        assert!(ids.contains(&"fresh".to_string()));
        assert!(ids.contains(&"hero".to_string()));
        assert!(!ids.contains(&"pack".to_string()));

        // Deleting the root removes its catalog assets too.
        let deleted = db.delete_library_root("lib-1").unwrap();
        assert_eq!(deleted, 2);
        assert!(db.list_assets(true).unwrap().is_empty());
        assert!(db.list_library_roots().unwrap().is_empty());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn run_library_scan_reports_missing_folder() {
        let db = EvouryDb::open_in_memory().unwrap();
        let missing = std::env::temp_dir().join(format!("evoury-missing-{}", uuid::Uuid::new_v4()));
        seed_root(&db, "lib-missing", &missing);
        let err = run_library_scan(&db, "lib-missing").unwrap_err();
        assert!(err.contains("not found"));
        assert!(run_library_scan(&db, "does-not-exist").is_err());
    }

    #[test]
    fn upsert_library_root_preserves_scan_time_when_path_is_unchanged() {
        let db = EvouryDb::open_in_memory().unwrap();
        let dir = temp_library("root-upsert");
        seed_root(&db, "lib-2", &dir);
        db.mark_library_root_scanned("lib-2", "2026-12-27T00:00:00Z").unwrap();
        db.upsert_library_root(&LibraryRoot {
            id: "lib-2".into(),
            name: "Renamed Library".into(),
            path: dir.to_string_lossy().to_string(),
            allowed: true,
            auto_watch_inbox: true,
            asset_count: 0,
            last_scan_at: None,
        })
        .unwrap();
        let roots = db.list_library_roots().unwrap();
        assert_eq!(roots[0].name, "Renamed Library");
        assert_eq!(roots[0].last_scan_at.as_deref(), Some("2026-12-27T00:00:00Z"));

        let moved = dir.join("moved");
        db.upsert_library_root(&LibraryRoot {
            id: "lib-2".into(),
            name: "Renamed Library".into(),
            path: moved.to_string_lossy().to_string(),
            allowed: true,
            auto_watch_inbox: true,
            asset_count: 0,
            last_scan_at: None,
        })
        .unwrap();
        let roots = db.list_library_roots().unwrap();
        assert!(roots[0].last_scan_at.is_none());
        let _ = fs::remove_dir_all(&dir);
    }
}
=======
pub fn is_watching(state: State<'_, AppState>) -> bool {
    match state.watcher.lock() {
        Ok(w) => w.is_running(),
        Err(_) => false,
    }
}

#[tauri::command]
pub fn asset_count(state: State<'_, AppState>) -> usize {
    state.library.len()
}

#[tauri::command]
pub fn get_assets(state: State<'_, AppState>) -> Vec<atlas_core::Asset> {
    state.library.all()
}
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
