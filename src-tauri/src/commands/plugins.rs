use crate::state::AppState;
use atlas_plugins::kaelovun::{outcome_json, KaelovunPlugin};
use atlas_plugins::lookforge::LookForgePlugin;
use atlas_plugins::mindindex::{semantic_search, MindIndexPlugin, SemanticHit};
use atlas_plugins::orbitrender::OrbitRenderPlugin;
use atlas_plugins::rightsguard::{build_clearance_matrix, render_manifest_html, RightsGuardPlugin};
use atlas_plugins::shippack::{build_delivery_plan, write_delivery_manifest_zip, ShipPackPlugin};
use atlas_plugins::typevault::{audit_font_conflicts, TypeVaultPlugin};
use atlas_plugins::{
    builtin_manifests, EvouryPlugin, HealthCheck, NamingReply, PluginJobRequest, PluginManifest,
};
use std::path::PathBuf;
use tauri::State;

#[tauri::command]
pub fn list_plugins() -> Vec<PluginManifest> {
    builtin_manifests()
}

#[tauri::command]
pub fn set_plugin_executable(
    state: State<'_, AppState>,
    plugin_id: String,
    path: String,
) -> Result<(), String> {
    state
        .runner
        .set_executable(&plugin_id, PathBuf::from(path))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn plugin_health(
    state: State<'_, AppState>,
    plugin_id: String,
) -> Result<Vec<HealthCheck>, String> {
    let runner = state.runner.clone();
    let bus = state.bus.clone();
    let res = match plugin_id.as_str() {
        "kaelovun" => KaelovunPlugin::new(runner, bus).health().await,
        "lookforge" => LookForgePlugin.health().await,
        "typevault" => TypeVaultPlugin.health().await,
        "orbitrender" => OrbitRenderPlugin.health().await,
        "rightsguard" => RightsGuardPlugin.health().await,
        "shippack" => ShipPackPlugin.health().await,
        "mindindex" => MindIndexPlugin.health().await,
        other => return Err(format!("Unknown plugin: {other}")),
    };
    res.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn run_plugin_job(
    state: State<'_, AppState>,
    req: PluginJobRequest,
) -> Result<serde_json::Value, String> {
    let runner = state.runner.clone();
    let bus = state.bus.clone();
    let res = match req.plugin_id.as_str() {
        "kaelovun" => KaelovunPlugin::new(runner, bus).execute(req).await,
        "lookforge" => LookForgePlugin.execute(req).await,
        "typevault" => TypeVaultPlugin.execute(req).await,
        "orbitrender" => OrbitRenderPlugin.execute(req).await,
        "rightsguard" => RightsGuardPlugin.execute(req).await,
        "shippack" => ShipPackPlugin.execute(req).await,
        "mindindex" => MindIndexPlugin.execute(req).await,
        other => return Err(format!("Unknown plugin: {other}")),
    };
    res.map_err(|e| e.to_string())
}

#[tauri::command]
pub fn start_kaelovun_session(state: State<'_, AppState>) -> Result<(), String> {
    KaelovunPlugin::new(state.runner.clone(), state.bus.clone())
        .start_session()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn run_kaelovun_session_job(
    state: State<'_, AppState>,
    req: PluginJobRequest,
) -> Result<serde_json::Value, String> {
    if req.plugin_id != "kaelovun" {
        return Err(format!(
            "Session jobs are only available for Kaelovun (got {})",
            req.plugin_id
        ));
    }
    let mode = req.mode.clone();
    let plugin = KaelovunPlugin::new(state.runner.clone(), state.bus.clone());
    let (_job_id, done) = plugin
        .spawn_session_job(&req)
        .map_err(|e| e.to_string())?;
    let outcome = done
        .await
        .map_err(|_| "Kaelovun session job ended without reporting a result".to_string())?;
    Ok(outcome_json(&mode, outcome))
}

#[tauri::command]
pub fn close_kaelovun_session(state: State<'_, AppState>) -> Result<(), String> {
    state.runner.close_session().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn pause_kaelovun_session(state: State<'_, AppState>) -> Result<(), String> {
    state.runner.pause_session().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn resume_kaelovun_session(state: State<'_, AppState>) -> Result<(), String> {
    state.runner.resume_session().map_err(|e| e.to_string())
}

fn kaelovun_plugin(state: &State<'_, AppState>) -> KaelovunPlugin {
    KaelovunPlugin::new(state.runner.clone(), state.bus.clone())
}

#[tauri::command]
pub fn kaelovun_get_settings(state: State<'_, AppState>) -> Result<serde_json::Value, String> {
    kaelovun_plugin(&state)
        .run_meta(&["--json", "--get-settings"], None)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn kaelovun_apply_settings(
    state: State<'_, AppState>,
    values: serde_json::Value,
    reset: bool,
) -> Result<serde_json::Value, String> {
    let payload = serde_json::json!({ "values": values, "reset": reset }).to_string();
    kaelovun_plugin(&state)
        .run_meta(&["--json", "--apply-settings"], Some(&payload))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn kaelovun_get_name_history(
    state: State<'_, AppState>,
) -> Result<serde_json::Value, String> {
    kaelovun_plugin(&state)
        .run_meta(&["--json", "--get-name-history"], None)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn kaelovun_add_name_history(
    state: State<'_, AppState>,
    name: String,
) -> Result<serde_json::Value, String> {
    let arg = format!("--add-name-history={name}");
    kaelovun_plugin(&state)
        .run_meta(&["--json", &arg], None)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn send_plugin_naming_reply(
    state: State<'_, AppState>,
    reply: NamingReply,
) -> Result<(), String> {
    state.runner.send_naming_reply(&reply).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cancel_plugin_job(state: State<'_, AppState>) -> Result<(), String> {
    state.runner.cancel().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn launch_kaelovun_gui(state: State<'_, AppState>) -> Result<(), String> {
    KaelovunPlugin::new(state.runner.clone(), state.bus.clone())
        .launch_standalone_gui()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn typevault_audit_conflicts(
    state: State<'_, AppState>,
) -> Result<Vec<serde_json::Value>, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    Ok(audit_font_conflicts(&all))
}

#[tauri::command]
pub fn rightsguard_export_manifest(
    state: State<'_, AppState>,
    scope_label: String,
    signer: String,
) -> Result<serde_json::Value, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    let matrix = build_clearance_matrix(&all, &scope_label, &signer);
    let html = render_manifest_html(&matrix, &signer);
    Ok(serde_json::json!({ "matrix": matrix, "html": html }))
}

#[tauri::command]
pub fn shippack_export_zip(
    state: State<'_, AppState>,
    bundle_name: String,
    output_zip_path: String,
) -> Result<serde_json::Value, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    let plan = build_delivery_plan(&all, &bundle_name);
    write_delivery_manifest_zip(&PathBuf::from(&output_zip_path), &plan)
        .map_err(|e| e.to_string())?;
    Ok(serde_json::to_value(plan).map_err(|e| e.to_string())?)
}

#[tauri::command]
pub fn mindindex_search(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<SemanticHit>, String> {
    let all = state.db.list_assets(false).map_err(|e| e.to_string())?;
    Ok(semantic_search(&all, &query))
}
