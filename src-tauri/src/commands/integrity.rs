use crate::state::AppState;
use atlas_core::{
    crc32_file, detect_duplicates, resolve_duplicate_group, sha256_file, DuplicateGroup,
    DuplicateRule, IntegrityStatus,
};
use atlas_events::AtlasEvent;
use std::path::Path;
use tauri::State;

#[tauri::command]
pub fn find_duplicates(state: State<'_, AppState>) -> Result<Vec<DuplicateGroup>, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    Ok(detect_duplicates(&all))
}

#[tauri::command]
pub fn resolve_duplicates(
    state: State<'_, AppState>,
    asset_ids: Vec<String>,
    rule: DuplicateRule,
    merge_metadata: bool,
) -> Result<Option<String>, String> {
    let mut all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    let keeper = resolve_duplicate_group(&mut all, &asset_ids, rule, merge_metadata);
    if keeper.is_some() {
        for a in &all {
            if asset_ids.contains(&a.id) {
                state.db.upsert_asset(a).map_err(|e| e.to_string())?;
            }
        }
        state.bus.emit(AtlasEvent::CatalogUpdated {
            reason: "duplicates_resolved".into(),
            affected_ids: asset_ids,
        });
    }
    Ok(keeper)
}

#[tauri::command]
pub fn run_integrity_sweep(
    state: State<'_, AppState>,
    asset_ids: Option<Vec<String>>,
) -> Result<usize, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    let targets: Vec<_> = all
        .into_iter()
        .filter(|a| match &asset_ids {
            Some(list) => list.contains(&a.id),
            None => true,
        })
        .collect();
    let total = targets.len();
    let job_id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let mut verified = 0usize;

    for (idx, mut asset) in targets.into_iter().enumerate() {
        let p = Path::new(&asset.archive_path);
        if p.exists() && p.is_file() {
            let computed_crc = crc32_file(p).ok();
            let computed_sha = sha256_file(p).ok();
            let status = match (&asset.crc32_root, &computed_crc) {
                (Some(expected), Some(actual)) if !expected.eq_ignore_ascii_case(actual) => {
                    IntegrityStatus::Mismatch
                }
                _ => {
                    verified += 1;
                    IntegrityStatus::Verified
                }
            };
            asset.integrity_status = status;
            if asset.crc32_root.is_none() {
                asset.crc32_root = computed_crc;
            }
            if asset.sha256.is_none() {
                asset.sha256 = computed_sha;
            }
        } else {
            asset.integrity_status = IntegrityStatus::Missing;
        }
        asset.last_verified_at = Some(now.clone());
        let status_str = asset.integrity_status.as_str().to_string();
        let aid = asset.id.clone();
        state.db.upsert_asset(&asset).map_err(|e| e.to_string())?;
        state.bus.emit(AtlasEvent::IntegrityProgress {
            job_id: job_id.clone(),
            asset_id: aid,
            status: status_str,
            checked: idx + 1,
            total,
        });
    }
    Ok(verified)
}
