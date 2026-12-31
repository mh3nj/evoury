mod commands;
<<<<<<< HEAD
mod state;

use commands::startup::{setup_startup, StartupSettingsState};
use state::AppState;
use tauri::{Emitter, Manager, WindowEvent};

/// Preview files referenced by an interactive naming event need explicit
/// asset-protocol access because Kaelovun stages them in its temp workspace,
/// outside the registered library roots.
fn naming_preview_paths(evt: &atlas_events::AtlasEvent) -> Vec<String> {
    let mut paths = Vec::new();
    if let atlas_events::AtlasEvent::PluginStream { payload, .. } = evt {
        if payload.get("event").and_then(|value| value.as_str()) == Some("awaiting_name") {
            for key in ["previewUrl", "previewThumbUrl"] {
                if let Some(path) = payload.get(key).and_then(|value| value.as_str()) {
                    let trimmed = path.trim();
                    if !trimmed.is_empty() {
                        paths.push(trimmed.to_string());
                    }
                }
            }
        }
    }
    paths
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt::init();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let close_to_tray = window
                    .app_handle()
                    .state::<StartupSettingsState>()
                    .0
                    .read()
                    .unwrap_or_else(|poison| poison.into_inner())
                    .close_to_tray;
                if close_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::current_dir().unwrap_or_default());
            std::fs::create_dir_all(&data_dir)?;
            let db_path = data_dir.join("evoury.db");
            let state = AppState::new(db_path).map_err(|e| {
                std::io::Error::new(std::io::ErrorKind::Other, format!("DB init failed: {e}"))
            })?;

            // Forward internal EventBus messages to the Tauri webview event channel.
            let mut rx = state.bus.subscribe();
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                while let Ok(evt) = rx.recv().await {
                    for path in naming_preview_paths(&evt) {
                        // The asset protocol checks the canonical request path, so
                        // allow the canonical form when the staged file exists.
                        let allowed_path = std::fs::canonicalize(&path)
                            .unwrap_or_else(|_| std::path::PathBuf::from(&path));
                        if let Err(err) = handle.asset_protocol_scope().allow_file(&allowed_path)
                        {
                            eprintln!("could not allow naming preview {path}: {err}");
                        }
                    }
                    let _ = handle.emit("evoury-event", evt);
                }
            });

            // Asset protocol scope changes are not persisted across restarts,
            // so grant every stored library root again at startup.
            let roots = state.db.list_library_roots().unwrap_or_default();
            for root in roots {
                if let Err(err) = app.asset_protocol_scope().allow_directory(&root.path, true) {
                    eprintln!("could not allow previews from {}: {err}", root.path);
                }
            }

            app.manage(state);
            setup_startup(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Library & workspace
            commands::library::get_library_stats,
            commands::library::list_assets_paginated,
            commands::library::upsert_asset,
            commands::library::fts_search_ids,
            commands::library::stack_assets,
            commands::library::unstack_asset,
            commands::library::auto_stack_suggestions,
            commands::library::auto_group_versions,
            commands::library::list_embedded_fonts,
            commands::library::list_library_roots,
            commands::library::add_library_root,
            commands::library::update_library_root,
            commands::library::remove_library_root,
            commands::library::scan_library_root,
            commands::library::pick_library_folder,
            commands::library::list_collections,
            commands::library::upsert_collection,
            commands::library::list_projects,
            commands::library::upsert_project,
            commands::library::list_notes,
            commands::library::upsert_note,
            commands::library::list_tasks,
            commands::library::upsert_task,
            commands::library::list_saved_searches,
            commands::library::upsert_saved_search,
            // Plugins (Kaelovun + 6 peer engines)
            commands::plugins::list_plugins,
            commands::plugins::set_plugin_executable,
            commands::plugins::plugin_health,
            commands::plugins::run_plugin_job,
            commands::plugins::start_kaelovun_session,
            commands::plugins::run_kaelovun_session_job,
            commands::plugins::close_kaelovun_session,
            commands::plugins::pause_kaelovun_session,
            commands::plugins::resume_kaelovun_session,
            commands::plugins::kaelovun_get_settings,
            commands::plugins::kaelovun_apply_settings,
            commands::plugins::kaelovun_get_name_history,
            commands::plugins::kaelovun_add_name_history,
            commands::plugins::send_plugin_naming_reply,
            commands::plugins::cancel_plugin_job,
            commands::plugins::launch_kaelovun_gui,
            commands::plugins::typevault_audit_conflicts,
            commands::plugins::rightsguard_export_manifest,
            commands::plugins::shippack_export_zip,
            commands::plugins::mindindex_search,
            // Kaelovun native file/folder picker and dropped-path resolution
            commands::file_picker::pick_plugin_files,
            commands::file_picker::pick_plugin_folder,
            commands::file_picker::describe_dropped_paths,
            // Archive opening in the user's default desktop app
            commands::archive_open::open_archive_in_default_app,
            commands::archive_open::reveal_path_in_file_manager,
            // Inbox watcher & safe single-file drag-out extraction
            commands::inbox_watcher::extract_single_entry_to_temp,
            commands::inbox_watcher::start_inbox_watcher,
            // Integrity & duplicates
            commands::integrity::find_duplicates,
            commands::integrity::resolve_duplicates,
            commands::integrity::run_integrity_sweep,
            // MCP server & embedded tools
            commands::mcp::mcp_start,
            commands::mcp::mcp_stop,
            commands::mcp::mcp_status,
            commands::mcp::mcp_call_embedded,
            // SSRF-safe AI proxy
            commands::ai::ai_chat_proxy,
            // Startup/tray/demo cleanup/workspace reset
            commands::startup::get_startup_settings,
            commands::startup::set_startup_settings,
            commands::startup::set_tray_color,
            commands::startup::cleanup_demo_data,
            commands::startup::reset_workspace,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Evoury v2.0.0 desktop application");
=======
mod event_bridge;
mod persistence;
mod presentation;
mod state;

use commands::tray::CLOSE_TO_TRAY;
use state::AppState;
use std::sync::atomic::Ordering;
use tauri::{
    CustomMenuItem, Manager, SystemTray, SystemTrayEvent, SystemTrayMenu, SystemTrayMenuItem,
};

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Quitting from the tray has to be final. `exit` asks the event loop to stop,
/// but a window that was hidden to the tray can keep the process alive on
/// Windows, so force the process to end if the loop has not torn down yet.
fn quit_app(app: &tauri::AppHandle) {
    app.exit(0);
    std::thread::spawn(|| {
        std::thread::sleep(std::time::Duration::from_millis(1500));
        std::process::exit(0);
    });
}

pub fn run() {
    let show = CustomMenuItem::new("show".to_string(), "Show Evoury");
    let quit = CustomMenuItem::new("quit".to_string(), "Quit");
    let tray_menu = SystemTrayMenu::new()
        .add_item(show)
        .add_native_item(SystemTrayMenuItem::Separator)
        .add_item(quit);
    let tray = SystemTray::new().with_menu(tray_menu);

    tauri::Builder::default()
        .system_tray(tray)
        .setup(|app| {
            let app_state = AppState::new(&app.handle());
            app.manage(app_state);

            let state = app.state::<AppState>();
            event_bridge::spawn_event_forwarder(app.handle(), &state.event_bus);
            Ok(())
        })
        .on_window_event(|event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event.event() {
                if CLOSE_TO_TRAY.load(Ordering::SeqCst) {
                    let _ = event.window().hide();
                    api.prevent_close();
                }
            }
        })
        .on_system_tray_event(|app, event| match event {
            // Closing to the tray must always be reversible: one left click on
            // the tray icon brings the window back.
            SystemTrayEvent::LeftClick { .. } => show_main_window(app),
            SystemTrayEvent::MenuItemClick { id, .. } => match id.as_str() {
                "show" => show_main_window(app),
                "quit" => quit_app(app),
                _ => {}
            },
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            commands::library::scan_library,
            commands::catalog::list_library_roots,
            commands::catalog::add_library_root,
            commands::catalog::remove_library_root,
            commands::catalog::rename_library_root,
            commands::catalog::scan_roots,
            commands::catalog::watch_libraries,
            commands::catalog::analyze_package_contents,
            commands::catalog::find_duplicates,
            commands::catalog::cancel_catalog_task,
            commands::library::asset_count,
            commands::library::get_assets,
            commands::library::get_archive_contents,
            commands::library::start_watching,
            commands::library::stop_watching,
            commands::library::is_watching,
            commands::search::search_assets,
            commands::search::suggest_assets,
            commands::search::get_asset_batch,
            commands::metadata::get_metadata,
            commands::metadata::update_metadata,
            commands::metadata::set_tags,
            commands::metadata::set_rating,
            commands::metadata::set_favorite,
            commands::metadata::set_notes,
            commands::preferences::get_preferences,
            commands::preferences::set_preferences,
            commands::preferences::set_preview_memory_budget,
            commands::themes::get_themes,
            commands::themes::save_theme,
            commands::themes::delete_theme,
            commands::themes::import_theme,
            commands::themes::export_theme,
            commands::basket::create_basket,
            commands::basket::get_baskets,
            commands::basket::add_to_basket,
            commands::basket::remove_from_basket,
            commands::basket::clear_basket,
            commands::basket::delete_basket,
            commands::basket::is_in_basket,
            commands::system::greet,
            commands::system::get_version,
            commands::system::get_diagnostics,
            commands::system::get_power_mode,
            commands::system::touch_activity,
            commands::system::save_session,
            commands::system::recover_session,
            commands::system::open_external_file,
            commands::system::open_file_location,
            commands::tags::add_tag,
            commands::tags::remove_tag,
            commands::tags::get_tag,
            commands::tags::get_all_tags,
            commands::tags::update_tag,
            commands::tags::move_tag,
            commands::collections::get_collections,
            commands::collections::add_collection,
            commands::collections::remove_collection,
            commands::collections::get_collection_children,
            commands::collections::move_collection,
            commands::collections::evaluate_smart_collections,
            commands::projects::create_project,
            commands::projects::get_project,
            commands::projects::get_all_projects,
            commands::projects::remove_project,
            commands::projects::add_asset_to_project,
            commands::projects::remove_asset_from_project,
            commands::projects::get_project_assets,
            commands::relationships::add_relationship,
            commands::relationships::remove_relationship,
            commands::relationships::get_relationships_for_asset,
            commands::relationships::get_related_assets,
            commands::relationships::get_dependency_chain,
            commands::relationships::get_dependent_chain,
            commands::activity::record_activity,
            commands::activity::get_asset_activity,
            commands::activity::get_recent_activity,
            commands::activity::get_most_viewed,
            commands::versions::commit_version,
            commands::versions::get_version_history,
            commands::versions::restore_version,
            commands::versions::delete_version,
            commands::versions::get_latest_version,
            commands::saved_searches::save_search,
            commands::saved_searches::get_saved_searches,
            commands::saved_searches::remove_saved_search,
            commands::saved_searches::create_search_folder,
            commands::saved_searches::get_search_folders,
            commands::saved_searches::move_search_to_folder,
            commands::templates::add_template,
            commands::templates::get_templates,
            commands::templates::remove_template,
            commands::auto_classify::add_classify_rule,
            commands::auto_classify::get_classify_rules,
            commands::auto_classify::remove_classify_rule,
            commands::auto_classify::classify_asset,
            commands::workflow::push_undo,
            commands::workflow::undo,
            commands::workflow::redo,
            commands::workflow::can_undo,
            commands::workflow::can_redo,
            commands::workflow::batch_rename_preview,
            commands::workflow::batch_rename_apply,
            commands::workflow::batch_set_tags,
            commands::workflow::batch_set_rating,
            commands::workflow::batch_set_favorite,
            commands::workflow::create_pipeline,
            commands::workflow::get_pipelines,
            commands::workflow::remove_pipeline,
            commands::workflow::add_pipeline_stage,
            commands::workflow::start_macro_recording,
            commands::workflow::stop_macro_recording,
            commands::workflow::record_macro_step,
            commands::workflow::is_recording,
            commands::workflow::get_macros,
            commands::workflow::remove_macro,
            commands::workflow::get_notifications,
            commands::workflow::get_unread_notifications,
            commands::workflow::get_unread_count,
            commands::workflow::mark_notification_read,
            commands::workflow::mark_all_notifications_read,
            commands::workflow::dismiss_notification,
            commands::workflow::clear_notifications,
            commands::workflow::run_maintenance,
            commands::workflow::run_all_maintenance,
            commands::workflow::get_maintenance_reports,
            commands::workflow::get_maintenance_schedule,
            commands::workflow::set_maintenance_schedule,
            commands::platform::get_db_migrations,
            commands::platform::get_db_pending_migrations,
            commands::platform::get_plugins,
            commands::platform::unregister_plugin,
            commands::platform::get_crash_reports,
            commands::platform::get_system_info,
            commands::platform::export_diagnostic_bundle,
            commands::platform::report_crash,
            commands::platform::list_backups,
            commands::platform::create_backup,
            commands::platform::restore_backup,
            commands::tray::set_close_to_tray,
            commands::tray::set_tray_on_start,
            commands::tray::set_autostart,
            commands::tray::hide_main_window,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Evoury");
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn awaiting_name_exposes_preview_paths_for_asset_scope() {
        let evt = atlas_events::AtlasEvent::PluginStream {
            plugin_id: "kaelovun".into(),
            job_id: "job-1".into(),
            payload: serde_json::json!({
                "event": "awaiting_name",
                "previewUrl": r"C:\Temp\kaelovun_workspace\job_1\Poster.avif",
                "previewThumbUrl": r"C:\Temp\kaelovun_workspace\job_1\Poster.thumb.avif"
            }),
        };
        assert_eq!(
            naming_preview_paths(&evt),
            vec![
                r"C:\Temp\kaelovun_workspace\job_1\Poster.avif".to_string(),
                r"C:\Temp\kaelovun_workspace\job_1\Poster.thumb.avif".to_string(),
            ]
        );
    }

    #[test]
    fn other_plugin_events_do_not_grant_preview_scope() {
        let evt = atlas_events::AtlasEvent::PluginStream {
            plugin_id: "kaelovun".into(),
            job_id: "job-1".into(),
            payload: serde_json::json!({
                "event": "stage",
                "previewUrl": r"C:\Temp\Poster.avif"
            }),
        };
        assert!(naming_preview_paths(&evt).is_empty());

        let evt = atlas_events::AtlasEvent::PluginStream {
            plugin_id: "kaelovun".into(),
            job_id: "job-1".into(),
            payload: serde_json::json!({
                "event": "awaiting_name",
                "previewUrl": "   "
            }),
        };
        assert!(naming_preview_paths(&evt).is_empty());
    }
}
