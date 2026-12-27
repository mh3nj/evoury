mod commands;
mod state;

use commands::startup::{setup_startup, StartupSettingsState};
use state::AppState;
use tauri::{Emitter, Manager, WindowEvent};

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
            commands::plugins::send_plugin_naming_reply,
            commands::plugins::cancel_plugin_job,
            commands::plugins::launch_kaelovun_gui,
            commands::plugins::typevault_audit_conflicts,
            commands::plugins::rightsguard_export_manifest,
            commands::plugins::shippack_export_zip,
            commands::plugins::mindindex_search,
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
}
