use crate::state::AppState;
use atlas_core::EVOURY_VERSION;
use atlas_events::AtlasEvent;
use serde::Serialize;
use std::process::{Command, Stdio};
use tauri::State;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpStatus {
    pub running: bool,
    pub version: &'static str,
    pub protocol: &'static str,
    pub pid: Option<u32>,
    pub tool_count: usize,
}

#[tauri::command]
pub fn mcp_start(
    state: State<'_, AppState>,
    bin_path: Option<String>,
) -> Result<McpStatus, String> {
    let mut guard = state.mcp_child.lock().map_err(|_| "MCP lock poisoned")?;
    if let Some(existing) = guard.as_mut() {
        if existing.try_wait().map_err(|e| e.to_string())?.is_none() {
            return Ok(McpStatus {
                running: true,
                version: EVOURY_VERSION,
                protocol: "stdio-jsonrpc-2.0",
                pid: Some(existing.id()),
                tool_count: atlas_mcp::all_tools().len(),
            });
        }
    }

    let exe = bin_path.unwrap_or_else(|| "evoury-mcp".to_string());
    let child = Command::new(&exe)
        .args(["--db", &state.db_path.to_string_lossy()])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Failed to start {exe}: {e}"))?;

    let pid = child.id();
    *guard = Some(child);
    state.bus.emit(AtlasEvent::McpStatusChanged {
        running: true,
        pid: Some(pid),
    });

    Ok(McpStatus {
        running: true,
        version: EVOURY_VERSION,
        protocol: "stdio-jsonrpc-2.0",
        pid: Some(pid),
        tool_count: atlas_mcp::all_tools().len(),
    })
}

#[tauri::command]
pub fn mcp_stop(state: State<'_, AppState>) -> Result<McpStatus, String> {
    let mut guard = state.mcp_child.lock().map_err(|_| "MCP lock poisoned")?;
    if let Some(mut child) = guard.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
    state.bus.emit(AtlasEvent::McpStatusChanged {
        running: false,
        pid: None,
    });
    Ok(McpStatus {
        running: false,
        version: EVOURY_VERSION,
        protocol: "stdio-jsonrpc-2.0",
        pid: None,
        tool_count: atlas_mcp::all_tools().len(),
    })
}

#[tauri::command]
pub fn mcp_status(state: State<'_, AppState>) -> Result<McpStatus, String> {
    let mut guard = state.mcp_child.lock().map_err(|_| "MCP lock poisoned")?;
    let pid = match guard.as_mut() {
        Some(child) => match child.try_wait().map_err(|e| e.to_string())? {
            None => Some(child.id()),
            Some(_) => {
                *guard = None;
                None
            }
        },
        None => None,
    };
    Ok(McpStatus {
        running: pid.is_some(),
        version: EVOURY_VERSION,
        protocol: "stdio-jsonrpc-2.0",
        pid,
        tool_count: atlas_mcp::all_tools().len(),
    })
}

#[tauri::command]
pub fn mcp_call_embedded(
    state: State<'_, AppState>,
    tool_name: String,
    arguments: serde_json::Value,
) -> Result<serde_json::Value, String> {
    atlas_mcp::execute_tool(&state.db, &tool_name, &arguments)
}
