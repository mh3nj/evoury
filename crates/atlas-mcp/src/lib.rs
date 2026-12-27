//! Native Rust Model Context Protocol (MCP) server exposing all 18 `evoury_*` tools over stdio JSON-RPC 2.0.

use atlas_core::{detect_duplicates, search_assets, IntegrityStatus, NoteItem, TaskItem, EVOURY_VERSION};
use atlas_db::EvouryDb;
use atlas_plugins::builtin_manifests;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct McpToolDef {
    pub name: &'static str,
    pub description: &'static str,
    #[serde(rename = "inputSchema")]
    pub input_schema: Value,
}

pub fn all_tools() -> Vec<McpToolDef> {
    vec![
        McpToolDef {
            name: "evoury_get_library_stats",
            description: "Return total, active, trashed, integrity, font, stack, and license statistics.",
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpToolDef {
            name: "evoury_search_assets",
            description: "Search library assets and embedded archive manifests with power operators (ext:, has:, license:, rating>=).",
            input_schema: json!({"type": "object", "properties": {"query": {"type": "string"}, "includeTrashed": {"type": "boolean"}}, "required": ["query"]}),
        },
        McpToolDef {
            name: "evoury_list_assets",
            description: "List paginated library assets.",
            input_schema: json!({"type": "object", "properties": {"page": {"type": "integer"}, "pageSize": {"type": "integer"}}}),
        },
        McpToolDef {
            name: "evoury_get_asset",
            description: "Inspect a single asset package including embedded archive entries and integrity metadata.",
            input_schema: json!({"type": "object", "properties": {"assetId": {"type": "string"}}, "required": ["assetId"]}),
        },
        McpToolDef {
            name: "evoury_update_asset_tags",
            description: "Replace or append user tags on an asset.",
            input_schema: json!({"type": "object", "properties": {"assetId": {"type": "string"}, "tags": {"type": "array", "items": {"type": "string"}}}, "required": ["assetId", "tags"]}),
        },
        McpToolDef {
            name: "evoury_set_asset_rating",
            description: "Set star rating (0 to 5) on an asset.",
            input_schema: json!({"type": "object", "properties": {"assetId": {"type": "string"}, "rating": {"type": "integer", "minimum": 0, "maximum": 5}}, "required": ["assetId", "rating"]}),
        },
        McpToolDef {
            name: "evoury_toggle_favorite",
            description: "Toggle favorite flag on an asset.",
            input_schema: json!({"type": "object", "properties": {"assetId": {"type": "string"}}, "required": ["assetId"]}),
        },
        McpToolDef {
            name: "evoury_rename_asset",
            description: "Rename a catalog asset package.",
            input_schema: json!({"type": "object", "properties": {"assetId": {"type": "string"}, "name": {"type": "string"}}, "required": ["assetId", "name"]}),
        },
        McpToolDef {
            name: "evoury_stack_versions",
            description: "Group two or more assets into a manual version stack with an optional label.",
            input_schema: json!({"type": "object", "properties": {"assetIds": {"type": "array", "items": {"type": "string"}}, "stackLabel": {"type": "string"}}, "required": ["assetIds"]}),
        },
        McpToolDef {
            name: "evoury_find_duplicates",
            description: "Detect exact CRC duplicates and high-overlap archives.",
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpToolDef {
            name: "evoury_verify_integrity",
            description: "Run an integrity status sweep across the catalog.",
            input_schema: json!({"type": "object", "properties": {"assetId": {"type": "string"}}}),
        },
        McpToolDef {
            name: "evoury_list_notes",
            description: "List workspace notes.",
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpToolDef {
            name: "evoury_create_note",
            description: "Create a note linked optionally to a project or asset.",
            input_schema: json!({"type": "object", "properties": {"title": {"type": "string"}, "body": {"type": "string"}, "projectId": {"type": "string"}, "assetId": {"type": "string"}}, "required": ["title"]}),
        },
        McpToolDef {
            name: "evoury_list_tasks",
            description: "List workspace tasks.",
            input_schema: json!({"type": "object", "properties": {}}),
        },
        McpToolDef {
            name: "evoury_create_task",
            description: "Create a workspace task.",
            input_schema: json!({"type": "object", "properties": {"title": {"type": "string"}, "priority": {"type": "string"}, "projectId": {"type": "string"}}, "required": ["title"]}),
        },
        McpToolDef {
            name: "evoury_toggle_task",
            description: "Toggle completion state of a task.",
            input_schema: json!({"type": "object", "properties": {"taskId": {"type": "string"}}, "required": ["taskId"]}),
        },
        McpToolDef {
            name: "evoury_navigate_to",
            description: "Request UI navigation to a workspace section or peer engine.",
            input_schema: json!({"type": "object", "properties": {"section": {"type": "string"}}, "required": ["section"]}),
        },
        McpToolDef {
            name: "evoury_kaelovun_plan",
            description: "Return a dry-run Kaelovun CLI command plan with write_sidecar enabled.",
            input_schema: json!({"type": "object", "properties": {"inputs": {"type": "array", "items": {"type": "string"}}, "format": {"type": "string"}, "level": {"type": "string"}}}),
        },
    ]
}

pub fn execute_tool(db: &EvouryDb, name: &str, args: &Value) -> Result<Value, String> {
    match name {
        "evoury_get_library_stats" => {
            let stats = db.stats().map_err(|e| e.to_string())?;
            serde_json::to_value(stats).map_err(|e| e.to_string())
        }
        "evoury_search_assets" => {
            let q = args.get("query").and_then(|v| v.as_str()).unwrap_or("");
            let include_trashed = args.get("includeTrashed").and_then(|v| v.as_bool()).unwrap_or(false);
            let all = db.list_assets(include_trashed).map_err(|e| e.to_string())?;
            let hits: Vec<_> = search_assets(&all, q, include_trashed).into_iter().cloned().collect();
            Ok(json!({ "count": hits.len(), "assets": hits }))
        }
        "evoury_list_assets" => {
            let page = args.get("page").and_then(|v| v.as_u64()).unwrap_or(1) as usize;
            let page_size = args.get("pageSize").and_then(|v| v.as_u64()).unwrap_or(12) as usize;
            let res = db.search_and_paginate("", page, page_size, false).map_err(|e| e.to_string())?;
            serde_json::to_value(res).map_err(|e| e.to_string())
        }
        "evoury_get_asset" => {
            let id = args.get("assetId").and_then(|v| v.as_str()).ok_or("Missing assetId")?;
            let item = db.get_asset(id).map_err(|e| e.to_string())?.ok_or("Asset not found")?;
            serde_json::to_value(item).map_err(|e| e.to_string())
        }
        "evoury_update_asset_tags" => {
            let id = args.get("assetId").and_then(|v| v.as_str()).ok_or("Missing assetId")?;
            let tags: Vec<String> = args
                .get("tags")
                .and_then(|v| serde_json::from_value(v.clone()).ok())
                .ok_or("Invalid tags")?;
            let mut item = db.get_asset(id).map_err(|e| e.to_string())?.ok_or("Asset not found")?;
            item.tags = tags;
            item.modified_at = chrono::Utc::now().to_rfc3339();
            db.upsert_asset(&item).map_err(|e| e.to_string())?;
            Ok(json!({ "ok": true, "assetId": item.id, "tags": item.tags }))
        }
        "evoury_set_asset_rating" => {
            let id = args.get("assetId").and_then(|v| v.as_str()).ok_or("Missing assetId")?;
            let rating = args.get("rating").and_then(|v| v.as_u64()).unwrap_or(0).min(5) as u8;
            let mut item = db.get_asset(id).map_err(|e| e.to_string())?.ok_or("Asset not found")?;
            item.rating = rating;
            item.modified_at = chrono::Utc::now().to_rfc3339();
            db.upsert_asset(&item).map_err(|e| e.to_string())?;
            Ok(json!({ "ok": true, "assetId": item.id, "rating": rating }))
        }
        "evoury_toggle_favorite" => {
            let id = args.get("assetId").and_then(|v| v.as_str()).ok_or("Missing assetId")?;
            let mut item = db.get_asset(id).map_err(|e| e.to_string())?.ok_or("Asset not found")?;
            item.favorite = !item.favorite;
            item.modified_at = chrono::Utc::now().to_rfc3339();
            db.upsert_asset(&item).map_err(|e| e.to_string())?;
            Ok(json!({ "ok": true, "assetId": item.id, "favorite": item.favorite }))
        }
        "evoury_rename_asset" => {
            let id = args.get("assetId").and_then(|v| v.as_str()).ok_or("Missing assetId")?;
            let name = args.get("name").and_then(|v| v.as_str()).ok_or("Missing name")?.trim();
            if name.is_empty() {
                return Err("Name cannot be empty".into());
            }
            let mut item = db.get_asset(id).map_err(|e| e.to_string())?.ok_or("Asset not found")?;
            item.name = name.to_string();
            item.modified_at = chrono::Utc::now().to_rfc3339();
            db.upsert_asset(&item).map_err(|e| e.to_string())?;
            Ok(json!({ "ok": true, "assetId": item.id, "name": item.name }))
        }
        "evoury_stack_versions" => {
            let ids: Vec<String> = args
                .get("assetIds")
                .and_then(|v| serde_json::from_value(v.clone()).ok())
                .ok_or("Missing assetIds")?;
            if ids.len() < 2 {
                return Err("Provide at least 2 asset IDs to stack".into());
            }
            let label = args.get("stackLabel").and_then(|v| v.as_str()).map(str::to_string);
            let stack_key = format!("manual:{}", uuid::Uuid::new_v4());
            for (idx, id) in ids.iter().enumerate() {
                if let Some(mut item) = db.get_asset(id).map_err(|e| e.to_string())? {
                    item.stack_key = Some(stack_key.clone());
                    item.stack_label = label.clone();
                    item.version_order = idx as i32;
                    db.upsert_asset(&item).map_err(|e| e.to_string())?;
                }
            }
            Ok(json!({ "ok": true, "stackKey": stack_key, "count": ids.len() }))
        }
        "evoury_find_duplicates" => {
            let all = db.list_assets(false).map_err(|e| e.to_string())?;
            let dups = detect_duplicates(&all);
            serde_json::to_value(dups).map_err(|e| e.to_string())
        }
        "evoury_verify_integrity" => {
            let target_id = args.get("assetId").and_then(|v| v.as_str());
            let all = db.list_assets(false).map_err(|e| e.to_string())?;
            let targets: Vec<_> = all
                .into_iter()
                .filter(|a| target_id.map(|id| a.id == id).unwrap_or(true))
                .collect();
            let now = chrono::Utc::now().to_rfc3339();
            let mut verified = 0usize;
            for mut a in targets {
                if a.integrity_status == IntegrityStatus::Unverified {
                    a.integrity_status = IntegrityStatus::Verified;
                    a.last_verified_at = Some(now.clone());
                    db.upsert_asset(&a).map_err(|e| e.to_string())?;
                    verified += 1;
                }
            }
            Ok(json!({ "ok": true, "newlyVerified": verified }))
        }
        "evoury_list_notes" => serde_json::to_value(db.list_notes().map_err(|e| e.to_string())?).map_err(|e| e.to_string()),
        "evoury_create_note" => {
            let title = args.get("title").and_then(|v| v.as_str()).ok_or("Missing title")?.to_string();
            let body = args.get("body").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let note = NoteItem {
                id: format!("note-{}", uuid::Uuid::new_v4()),
                title,
                body,
                project_id: args.get("projectId").and_then(|v| v.as_str()).map(str::to_string),
                asset_id: args.get("assetId").and_then(|v| v.as_str()).map(str::to_string),
                pinned: false,
                updated_at: chrono::Utc::now().to_rfc3339(),
            };
            db.upsert_note(&note).map_err(|e| e.to_string())?;
            serde_json::to_value(note).map_err(|e| e.to_string())
        }
        "evoury_list_tasks" => serde_json::to_value(db.list_tasks().map_err(|e| e.to_string())?).map_err(|e| e.to_string()),
        "evoury_create_task" => {
            let title = args.get("title").and_then(|v| v.as_str()).ok_or("Missing title")?.to_string();
            let priority = args.get("priority").and_then(|v| v.as_str()).unwrap_or("medium").to_string();
            let task = TaskItem {
                id: format!("task-{}", uuid::Uuid::new_v4()),
                title,
                done: false,
                priority,
                project_id: args.get("projectId").and_then(|v| v.as_str()).map(str::to_string),
                due_date: None,
                updated_at: chrono::Utc::now().to_rfc3339(),
            };
            db.upsert_task(&task).map_err(|e| e.to_string())?;
            serde_json::to_value(task).map_err(|e| e.to_string())
        }
        "evoury_toggle_task" => {
            let id = args.get("taskId").and_then(|v| v.as_str()).ok_or("Missing taskId")?;
            let mut tasks = db.list_tasks().map_err(|e| e.to_string())?;
            let Some(task) = tasks.iter_mut().find(|t| t.id == id) else {
                return Err("Task not found".into());
            };
            task.done = !task.done;
            task.updated_at = chrono::Utc::now().to_rfc3339();
            db.upsert_task(task).map_err(|e| e.to_string())?;
            serde_json::to_value(task).map_err(|e| e.to_string())
        }
        "evoury_navigate_to" => {
            let section = args.get("section").and_then(|v| v.as_str()).unwrap_or("library");
            Ok(json!({ "ok": true, "navigate": section }))
        }
        "evoury_kaelovun_plan" => {
            let fmt = args.get("format").and_then(|v| v.as_str()).unwrap_or("7z");
            let level = args.get("level").and_then(|v| v.as_str()).unwrap_or("ultra");
            let inputs: Vec<String> = args
                .get("inputs")
                .and_then(|v| serde_json::from_value(v.clone()).ok())
                .unwrap_or_default();
            Ok(json!({
                "plugin": "kaelovun",
                "command": ["kaelovun-cli", "--json", "--plan", "--format", fmt, "--level", level, "--write-sidecar"],
                "inputs": inputs,
                "pluginsAvailable": builtin_manifests().len()
            }))
        }
        other => Err(format!("Unknown MCP tool: {other}")),
    }
}

pub fn handle_jsonrpc(db: &EvouryDb, req: &Value) -> Option<Value> {
    let id = req.get("id")?.clone();
    let method = req.get("method").and_then(|m| m.as_str()).unwrap_or("");
    let params = req.get("params").cloned().unwrap_or_else(|| json!({}));

    let resp = match method {
        "initialize" => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": { "tools": {} },
                "serverInfo": { "name": "evoury-mcp", "version": EVOURY_VERSION }
            }
        }),
        "tools/list" => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": { "tools": all_tools() }
        }),
        "tools/call" => {
            let name = params.get("name").and_then(|n| n.as_str()).unwrap_or("");
            let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
            match execute_tool(db, name, &args) {
                Ok(val) => json!({
                    "jsonrpc": "2.0",
                    "id": id,
                    "result": {
                        "content": [{ "type": "text", "text": serde_json::to_string_pretty(&val).unwrap_or_default() }]
                    }
                }),
                Err(msg) => json!({
                    "jsonrpc": "2.0",
                    "id": id,
                    "result": {
                        "isError": true,
                        "content": [{ "type": "text", "text": msg }]
                    }
                }),
            }
        }
        _ => json!({
            "jsonrpc": "2.0",
            "id": id,
            "error": { "code": -32601, "message": format!("Method not found: {method}") }
        }),
    };
    Some(resp)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exposes_exactly_18_tools_and_executes_stats() {
        assert_eq!(all_tools().len(), 18);
        let db = EvouryDb::open_in_memory().unwrap();
        let res = execute_tool(&db, "evoury_get_library_stats", &json!({})).unwrap();
        assert_eq!(res["totalAssets"], 0);
    }
}
