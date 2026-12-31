use crate::migrations;
use atlas_core::{
    compute_smart_tags, extract_embedded_fonts, get_asset_license_summary, matches_query,
    parse_query, ArchiveEntry, ArchiveFormat, Asset, Collection, IntegrityStatus,
    LibraryRoot, LibraryStats, LicenseTier, NoteItem, PageResult, ParsedQuery, Project,
    SavedSearch, TaskItem, VersionHistoryEntry,
};
use rusqlite::types::Value as SqlValue;
use rusqlite::{params, params_from_iter, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::path::Path;
use std::sync::{Arc, Mutex};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum DbError {
    #[error("SQLite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("JSON serialization error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Database lock poisoned")]
    LockPoisoned,
    #[error("Record not found: {0}")]
    NotFound(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginRegistryRecord {
    pub id: String,
    pub name: String,
    pub version: String,
    pub kind: String,
    pub executable: Option<String>,
    pub enabled: bool,
    pub config_json: String,
    pub updated_at: String,
}

#[derive(Clone)]
pub struct EvouryDb {
    conn: Arc<Mutex<Connection>>,
}

impl EvouryDb {
    pub fn open(path: &Path) -> Result<Self, DbError> {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let conn = Connection::open(path)?;
        Self::init(conn)
    }

    pub fn open_in_memory() -> Result<Self, DbError> {
        let conn = Connection::open_in_memory()?;
        Self::init(conn)
    }

    fn init(conn: Connection) -> Result<Self, DbError> {
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA foreign_keys = ON;
             PRAGMA synchronous = NORMAL;",
        )?;
        migrations::run_all(&conn)?;
        Ok(Self {
            conn: Arc::new(Mutex::new(conn)),
        })
    }

    pub fn upsert_library_root(&self, root: &LibraryRoot) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO library_roots (id, name, path, allowed, auto_watch_inbox, last_scan_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               path = excluded.path,
               allowed = excluded.allowed,
               auto_watch_inbox = excluded.auto_watch_inbox,
               last_scan_at = CASE
                 WHEN library_roots.path <> excluded.path THEN excluded.last_scan_at
                 ELSE COALESCE(excluded.last_scan_at, library_roots.last_scan_at)
               END",
            params![
                root.id,
                root.name,
                root.path,
                root.allowed as i32,
                root.auto_watch_inbox as i32,
                root.last_scan_at
            ],
        )?;
        Ok(())
    }

    pub fn list_library_roots(&self) -> Result<Vec<LibraryRoot>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare(
            "SELECT r.id, r.name, r.path, r.allowed, r.auto_watch_inbox,
                    (SELECT COUNT(*) FROM library_assets a WHERE a.library_id = r.id AND a.trashed = 0),
                    r.last_scan_at
             FROM library_roots r
             ORDER BY r.name ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(LibraryRoot {
                id: row.get(0)?,
                name: row.get(1)?,
                path: row.get(2)?,
                allowed: row.get::<_, i32>(3)? != 0,
                auto_watch_inbox: row.get::<_, i32>(4)? != 0,
                asset_count: row.get::<_, i64>(5)? as usize,
                last_scan_at: row.get(6)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn get_library_root(&self, id: &str) -> Result<Option<LibraryRoot>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare(
            "SELECT r.id, r.name, r.path, r.allowed, r.auto_watch_inbox,
                    (SELECT COUNT(*) FROM library_assets a WHERE a.library_id = r.id AND a.trashed = 0),
                    r.last_scan_at
             FROM library_roots r
             WHERE r.id = ?1",
        )?;
        let item = stmt
            .query_row(params![id], |row| {
                Ok(LibraryRoot {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    path: row.get(2)?,
                    allowed: row.get::<_, i32>(3)? != 0,
                    auto_watch_inbox: row.get::<_, i32>(4)? != 0,
                    asset_count: row.get::<_, i64>(5)? as usize,
                    last_scan_at: row.get(6)?,
                })
            })
            .optional()?;
        Ok(item)
    }

    pub fn mark_library_root_scanned(
        &self,
        id: &str,
        scanned_at: &str,
    ) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let affected = conn.execute(
            "UPDATE library_roots SET last_scan_at = ?1 WHERE id = ?2",
            params![scanned_at, id],
        )?;
        if affected == 0 {
            return Err(DbError::NotFound(format!("library root {id}")));
        }
        Ok(())
    }

    /// Remove a library root and every catalog asset that belonged to it.
    /// Returns the number of deleted assets.
    pub fn delete_library_root(&self, id: &str) -> Result<usize, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let tx = conn.unchecked_transaction()?;
        let exists: i64 = tx.query_row(
            "SELECT COUNT(*) FROM library_roots WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )?;
        if exists == 0 {
            return Err(DbError::NotFound(format!("library root {id}")));
        }
        tx.execute(
            "DELETE FROM assets_fts WHERE asset_id IN (SELECT id FROM library_assets WHERE library_id = ?1)",
            params![id],
        )?;
        tx.execute(
            "DELETE FROM package_files_fts WHERE asset_id IN (SELECT id FROM library_assets WHERE library_id = ?1)",
            params![id],
        )?;
        tx.execute(
            "DELETE FROM package_files WHERE asset_id IN (SELECT id FROM library_assets WHERE library_id = ?1)",
            params![id],
        )?;
        let deleted = tx.execute(
            "DELETE FROM library_assets WHERE library_id = ?1",
            params![id],
        )?;
        tx.execute("DELETE FROM library_roots WHERE id = ?1", params![id])?;
        tx.commit()?;
        Ok(deleted)
    }

    /// Delete catalog assets by id along with their FTS / package rows.
    pub fn delete_assets_permanently(&self, ids: &[String]) -> Result<usize, DbError> {
        if ids.is_empty() {
            return Ok(0);
        }
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let tx = conn.unchecked_transaction()?;
        let mut deleted = 0usize;
        for id in ids {
            tx.execute("DELETE FROM assets_fts WHERE asset_id = ?1", params![id])?;
            tx.execute("DELETE FROM package_files_fts WHERE asset_id = ?1", params![id])?;
            tx.execute("DELETE FROM package_files WHERE asset_id = ?1", params![id])?;
            deleted += tx.execute("DELETE FROM library_assets WHERE id = ?1", params![id])?;
        }
        tx.commit()?;
        Ok(deleted)
    }

    pub fn upsert_asset(&self, asset: &Asset) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let smart_tags = if asset.smart_tags.is_empty() {
            compute_smart_tags(asset)
        } else {
            asset.smart_tags.clone()
        };

        let tx = conn.unchecked_transaction()?;
        tx.execute(
            "INSERT INTO library_assets (
                id, name, folder, archive_path, archive_format, size_bytes, preview_url,
                tags_json, smart_tags_json, rating, favorite, notes, library_id,
                collection_ids_json, project_ids_json, contents_json, sidecar_path,
                has_sidecar, is_split_volume, crc32_root, sha256, license_text, license_file,
                trashed, created_at, modified_at, history_json, integrity_status,
                last_verified_at, dominant_colors_json, phash, stack_key, stack_label,
                slide_label, version_order, trashed_at, preview_thumb_url
            ) VALUES (
                ?1, ?2, ?3, ?4, ?5, ?6, ?7,
                ?8, ?9, ?10, ?11, ?12, ?13,
                ?14, ?15, ?16, ?17,
                ?18, ?19, ?20, ?21, ?22, ?23,
                ?24, ?25, ?26, ?27, ?28,
                ?29, ?30, ?31, ?32, ?33,
                ?34, ?35, ?36, ?37
            )
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                folder = excluded.folder,
                archive_path = excluded.archive_path,
                archive_format = excluded.archive_format,
                size_bytes = excluded.size_bytes,
                preview_url = excluded.preview_url,
                tags_json = excluded.tags_json,
                smart_tags_json = excluded.smart_tags_json,
                rating = excluded.rating,
                favorite = excluded.favorite,
                notes = excluded.notes,
                library_id = excluded.library_id,
                collection_ids_json = excluded.collection_ids_json,
                project_ids_json = excluded.project_ids_json,
                contents_json = excluded.contents_json,
                sidecar_path = excluded.sidecar_path,
                has_sidecar = excluded.has_sidecar,
                is_split_volume = excluded.is_split_volume,
                crc32_root = excluded.crc32_root,
                sha256 = excluded.sha256,
                license_text = excluded.license_text,
                license_file = excluded.license_file,
                trashed = excluded.trashed,
                modified_at = excluded.modified_at,
                history_json = excluded.history_json,
                integrity_status = excluded.integrity_status,
                last_verified_at = excluded.last_verified_at,
                dominant_colors_json = excluded.dominant_colors_json,
                phash = excluded.phash,
                stack_key = excluded.stack_key,
                stack_label = excluded.stack_label,
                slide_label = excluded.slide_label,
                version_order = excluded.version_order,
                trashed_at = excluded.trashed_at,
                preview_thumb_url = excluded.preview_thumb_url",
            params![
                asset.id,
                asset.name,
                asset.folder,
                asset.archive_path,
                asset.archive_format.as_str(),
                asset.size_bytes as i64,
                asset.preview_url,
                serde_json::to_string(&asset.tags)?,
                serde_json::to_string(&smart_tags)?,
                asset.rating as i32,
                asset.favorite as i32,
                asset.notes,
                asset.library_id,
                serde_json::to_string(&asset.collection_ids)?,
                serde_json::to_string(&asset.project_ids)?,
                serde_json::to_string(&asset.contents)?,
                asset.sidecar_path,
                asset.has_sidecar as i32,
                asset.is_split_volume as i32,
                asset.crc32_root,
                asset.sha256,
                asset.license_text,
                asset.license_file,
                asset.trashed as i32,
                asset.created_at,
                asset.modified_at,
                serde_json::to_string(&asset.history)?,
                asset.integrity_status.as_str(),
                asset.last_verified_at,
                serde_json::to_string(&asset.dominant_colors)?,
                asset.phash,
                asset.stack_key,
                asset.stack_label,
                asset.slide_label,
                asset.version_order,
                asset.trashed_at,
                asset.preview_thumb_url,
            ],
        )?;

        tx.execute("DELETE FROM package_files WHERE asset_id = ?1", params![asset.id])?;
        tx.execute("DELETE FROM assets_fts WHERE asset_id = ?1", params![asset.id])?;
        tx.execute("DELETE FROM package_files_fts WHERE asset_id = ?1", params![asset.id])?;

        let joined_tags = asset
            .tags
            .iter()
            .chain(smart_tags.iter())
            .cloned()
            .collect::<Vec<_>>()
            .join(" ");
        tx.execute(
            "INSERT INTO assets_fts (asset_id, name, folder, tags, notes) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![asset.id, asset.name, asset.folder, joined_tags, asset.notes],
        )?;

        for entry in &asset.contents {
            tx.execute(
                "INSERT INTO package_files (asset_id, inner_path, size_bytes, compressed_bytes, is_dir, category, crc32)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    asset.id,
                    entry.path,
                    entry.size_bytes as i64,
                    entry.compressed_bytes.map(|v| v as i64),
                    entry.is_dir as i32,
                    entry.category,
                    entry.crc32,
                ],
            )?;
            if !entry.is_dir {
                tx.execute(
                    "INSERT INTO package_files_fts (asset_id, inner_path, category, crc32) VALUES (?1, ?2, ?3, ?4)",
                    params![
                        asset.id,
                        entry.path,
                        entry.category,
                        entry.crc32.as_deref().unwrap_or("")
                    ],
                )?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn get_asset(&self, id: &str) -> Result<Option<Asset>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare(SELECT_ASSET_SQL_WHERE_ID)?;
        let item = stmt.query_row(params![id], row_to_asset).optional()?;
        Ok(item)
    }

    pub fn list_assets(&self, include_trashed: bool) -> Result<Vec<Asset>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let sql = if include_trashed {
            format!("{SELECT_ASSET_SQL} ORDER BY modified_at DESC")
        } else {
            format!("{SELECT_ASSET_SQL} WHERE trashed = 0 ORDER BY modified_at DESC")
        };
        let mut stmt = conn.prepare(&sql)?;
        let rows = stmt.query_map([], row_to_asset)?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    /// Search and paginate catalog assets entirely in SQLite.
    ///
    /// Most query operators (`ext:`, `has:`, `tag:`, `rating>=`, `integrity:` and
    /// free-text terms) compile into indexed WHERE clauses so only the requested
    /// page of rows is ever decoded. The license-tier and version-stack operators
    /// depend on Rust-side helpers, so those rarer queries filter the SQL-matched
    /// candidates in Rust to keep exact parity with `atlas_core::search_assets`.
    pub fn search_and_paginate(
        &self,
        query: &str,
        page: usize,
        page_size: usize,
        include_trashed: bool,
    ) -> Result<PageResult<Asset>, DbError> {
        let size = page_size.max(1);
        let parsed = parse_query(query);
        let needs_rust_filter = parsed.license_filter.is_some()
            || parsed.has_flags.iter().any(|flag| flag == "stack");
        let (where_sql, params) = build_search_where(&parsed, include_trashed);
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;

        if needs_rust_filter {
            let sql = format!("{SELECT_ASSET_SQL} {where_sql} ORDER BY modified_at DESC");
            let mut stmt = conn.prepare(&sql)?;
            let rows = stmt.query_map(params_from_iter(params.iter()), row_to_asset)?;
            let candidates = rows
                .collect::<rusqlite::Result<Vec<Asset>>>()?
                .into_iter()
                .filter(|asset| matches_query(asset, &parsed))
                .collect();
            return Ok(PageResult::paginate(candidates, page, size));
        }

        let count_sql = format!("SELECT COUNT(*) FROM library_assets {where_sql}");
        let total_items = conn.query_row(
            &count_sql,
            params_from_iter(params.iter()),
            |row| row.get::<_, i64>(0),
        )? as usize;
        let total_pages = total_items.div_ceil(size).max(1);
        let page = page.clamp(1, total_pages);
        let start = (page - 1) * size;
        let end = (start + size).min(total_items);

        let mut page_params = params;
        page_params.push(SqlValue::Integer(size as i64));
        page_params.push(SqlValue::Integer(start as i64));
        let page_sql = format!(
            "{SELECT_ASSET_SQL} {where_sql} ORDER BY modified_at DESC LIMIT ? OFFSET ?"
        );
        let mut stmt = conn.prepare(&page_sql)?;
        let rows = stmt.query_map(params_from_iter(page_params.iter()), row_to_asset)?;
        let items = rows.collect::<rusqlite::Result<Vec<_>>>()?;

        Ok(PageResult {
            items,
            page,
            page_size: size,
            total_items,
            total_pages,
            start_index: if total_items == 0 { 0 } else { start + 1 },
            end_index: end,
        })
    }

    pub fn fts_match_ids(&self, term: &str) -> Result<Vec<String>, DbError> {
        let sanitized = term
            .chars()
            .filter(|c| c.is_alphanumeric() || *c == '_' || *c == '-' || *c == ' ')
            .collect::<String>()
            .trim()
            .to_string();
        if sanitized.is_empty() {
            return Ok(Vec::new());
        }
        let match_expr = sanitized
            .split_whitespace()
            .map(|tok| format!("{tok}*"))
            .collect::<Vec<_>>()
            .join(" ");

        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut ids = BTreeSet::new();
        {
            let mut stmt = conn.prepare("SELECT asset_id FROM assets_fts WHERE assets_fts MATCH ?1")?;
            let rows = stmt.query_map(params![match_expr], |r| r.get::<_, String>(0))?;
            for r in rows {
                ids.insert(r?);
            }
        }
        {
            let mut stmt = conn.prepare("SELECT asset_id FROM package_files_fts WHERE package_files_fts MATCH ?1")?;
            let rows = stmt.query_map(params![match_expr], |r| r.get::<_, String>(0))?;
            for r in rows {
                ids.insert(r?);
            }
        }
        Ok(ids.into_iter().collect())
    }

    pub fn delete_asset_permanently(&self, id: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute("DELETE FROM assets_fts WHERE asset_id = ?1", params![id])?;
        conn.execute("DELETE FROM package_files_fts WHERE asset_id = ?1", params![id])?;
        conn.execute("DELETE FROM library_assets WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn cleanup_demo_data(&self) -> Result<usize, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let tx = conn.unchecked_transaction()?;
        let mut deleted = 0;
        let asset_ids = [
            "asset-packaging-master",
            "asset-packaging-copy",
            "asset-forma-v1",
            "asset-forma-v2",
            "asset-forma-final",
            "asset-materials-board",
            "asset-lamp-3d",
            "asset-stationery-suite",
            "asset-jsx-automation",
        ];
        for id in asset_ids {
            tx.execute("DELETE FROM assets_fts WHERE asset_id = ?1", params![id])?;
            tx.execute("DELETE FROM package_files_fts WHERE asset_id = ?1", params![id])?;
            deleted += tx.execute("DELETE FROM library_assets WHERE id = ?1", params![id])?;
        }
        let collection_ids = [
            "col-featured",
            "col-review",
            "smart-fonts",
            "smart-missing-lic",
            "smart-psd",
            "smart-unverified",
            "smart-split",
            "smart-commercial",
        ];
        for id in collection_ids {
            deleted += tx.execute("DELETE FROM collections WHERE id = ?1", params![id])?;
        }
        let project_ids = ["proj-aura", "proj-forma"];
        for id in project_ids {
            deleted += tx.execute("DELETE FROM projects WHERE id = ?1", params![id])?;
        }
        let search_ids = ["ss-roboto", "ss-7z-fav", "ss-missing-lic"];
        for id in search_ids {
            deleted += tx.execute("DELETE FROM saved_searches WHERE id = ?1", params![id])?;
        }
        let macro_ids = ["mac-1", "mac-2"];
        for id in macro_ids {
            deleted += tx.execute("DELETE FROM automation_macros WHERE id = ?1", params![id])?;
        }
        let activity_ids = ["act-1", "act-2", "act-3"];
        for id in activity_ids {
            deleted += tx.execute("DELETE FROM activity_log WHERE id = ?1", params![id])?;
        }
        let note_ids = ["note-1", "note-2", "note-3"];
        for id in note_ids {
            deleted += tx.execute("DELETE FROM notes WHERE id = ?1", params![id])?;
        }
        let task_ids = ["task-1", "task-2", "task-3", "task-4"];
        for id in task_ids {
            deleted += tx.execute("DELETE FROM tasks WHERE id = ?1", params![id])?;
        }
        let root_ids = ["root-studio", "root-client"];
        for id in root_ids {
            deleted += tx.execute("DELETE FROM library_roots WHERE id = ?1", params![id])?;
        }
        tx.commit()?;
        Ok(deleted)
    }

    /// Clears every user library/workspace record while keeping schema and plugin settings.
    pub fn clear_workspace(&self) -> Result<usize, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let tx = conn.unchecked_transaction()?;
        let mut deleted = 0;
        for table in [
            "package_files_fts",
            "assets_fts",
            "package_files",
            "semantic_embeddings",
            "library_assets",
            "library_roots",
            "collections",
            "projects",
            "saved_searches",
            "automation_macros",
            "activity_log",
            "notes",
            "tasks",
        ] {
            deleted += tx.execute(&format!("DELETE FROM {table}"), [])?;
        }
        tx.commit()?;
        Ok(deleted)
    }

    pub fn upsert_collection(&self, col: &Collection) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO collections (id, name, is_smart, smart_query, color)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name, is_smart = excluded.is_smart,
               smart_query = excluded.smart_query, color = excluded.color",
            params![col.id, col.name, col.is_smart as i32, col.smart_query, col.color],
        )?;
        Ok(())
    }

    pub fn list_collections(&self) -> Result<Vec<Collection>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare("SELECT id, name, is_smart, smart_query, color FROM collections ORDER BY name ASC")?;
        let rows = stmt.query_map([], |r| {
            Ok(Collection {
                id: r.get(0)?,
                name: r.get(1)?,
                is_smart: r.get::<_, i32>(2)? != 0,
                smart_query: r.get(3)?,
                color: r.get(4)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn upsert_project(&self, p: &Project) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO projects (id, name, client, status, due_date, notes)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name, client = excluded.client, status = excluded.status,
               due_date = excluded.due_date, notes = excluded.notes",
            params![p.id, p.name, p.client, p.status, p.due_date, p.notes],
        )?;
        Ok(())
    }

    pub fn list_projects(&self) -> Result<Vec<Project>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare("SELECT id, name, client, status, due_date, notes FROM projects ORDER BY name ASC")?;
        let rows = stmt.query_map([], |r| {
            Ok(Project {
                id: r.get(0)?,
                name: r.get(1)?,
                client: r.get(2)?,
                status: r.get(3)?,
                due_date: r.get(4)?,
                notes: r.get(5)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn upsert_note(&self, note: &NoteItem) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO notes (id, title, body, project_id, asset_id, pinned, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET
               title = excluded.title, body = excluded.body, project_id = excluded.project_id,
               asset_id = excluded.asset_id, pinned = excluded.pinned, updated_at = excluded.updated_at",
            params![
                note.id,
                note.title,
                note.body,
                note.project_id,
                note.asset_id,
                note.pinned as i32,
                note.updated_at
            ],
        )?;
        Ok(())
    }

    pub fn list_notes(&self) -> Result<Vec<NoteItem>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare(
            "SELECT id, title, body, project_id, asset_id, pinned, updated_at
             FROM notes ORDER BY pinned DESC, updated_at DESC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(NoteItem {
                id: r.get(0)?,
                title: r.get(1)?,
                body: r.get(2)?,
                project_id: r.get(3)?,
                asset_id: r.get(4)?,
                pinned: r.get::<_, i32>(5)? != 0,
                updated_at: r.get(6)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn upsert_task(&self, task: &TaskItem) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO tasks (id, title, done, priority, project_id, due_date, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET
               title = excluded.title, done = excluded.done, priority = excluded.priority,
               project_id = excluded.project_id, due_date = excluded.due_date, updated_at = excluded.updated_at",
            params![
                task.id,
                task.title,
                task.done as i32,
                task.priority,
                task.project_id,
                task.due_date,
                task.updated_at
            ],
        )?;
        Ok(())
    }

    pub fn list_tasks(&self) -> Result<Vec<TaskItem>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare(
            "SELECT id, title, done, priority, project_id, due_date, updated_at
             FROM tasks ORDER BY done ASC, updated_at DESC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(TaskItem {
                id: r.get(0)?,
                title: r.get(1)?,
                done: r.get::<_, i32>(2)? != 0,
                priority: r.get(3)?,
                project_id: r.get(4)?,
                due_date: r.get(5)?,
                updated_at: r.get(6)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn upsert_saved_search(&self, ss: &SavedSearch) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO saved_searches (id, name, query, created_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(id) DO UPDATE SET name = excluded.name, query = excluded.query",
            params![ss.id, ss.name, ss.query, ss.created_at],
        )?;
        Ok(())
    }

    pub fn list_saved_searches(&self) -> Result<Vec<SavedSearch>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare("SELECT id, name, query, created_at FROM saved_searches ORDER BY created_at DESC")?;
        let rows = stmt.query_map([], |r| {
            Ok(SavedSearch {
                id: r.get(0)?,
                name: r.get(1)?,
                query: r.get(2)?,
                created_at: r.get(3)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn upsert_plugin_record(&self, rec: &PluginRegistryRecord) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO plugin_registry (id, name, version, kind, executable, enabled, config_json, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name, version = excluded.version, kind = excluded.kind,
               executable = excluded.executable, enabled = excluded.enabled,
               config_json = excluded.config_json, updated_at = excluded.updated_at",
            params![
                rec.id,
                rec.name,
                rec.version,
                rec.kind,
                rec.executable,
                rec.enabled as i32,
                rec.config_json,
                rec.updated_at
            ],
        )?;
        Ok(())
    }

    pub fn list_plugin_records(&self) -> Result<Vec<PluginRegistryRecord>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        let mut stmt = conn.prepare(
            "SELECT id, name, version, kind, executable, enabled, config_json, updated_at
             FROM plugin_registry ORDER BY id ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(PluginRegistryRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                version: r.get(2)?,
                kind: r.get(3)?,
                executable: r.get(4)?,
                enabled: r.get::<_, i32>(5)? != 0,
                config_json: r.get(6)?,
                updated_at: r.get(7)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn set_sync_state(&self, key: &str, value: &str) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO sync_state (key, value, updated_at) VALUES (?1, ?2, datetime('now'))
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            params![key, value],
        )?;
        Ok(())
    }

    pub fn get_sync_state(&self, key: &str) -> Result<Option<String>, DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        Ok(conn
            .query_row("SELECT value FROM sync_state WHERE key = ?1", params![key], |r| r.get(0))
            .optional()?)
    }

    pub fn upsert_embedding(&self, asset_id: &str, model_name: &str, vector: &[f32]) -> Result<(), DbError> {
        let conn = self.conn.lock().map_err(|_| DbError::LockPoisoned)?;
        conn.execute(
            "INSERT INTO semantic_embeddings (asset_id, model_name, vector_json, updated_at)
             VALUES (?1, ?2, ?3, datetime('now'))
             ON CONFLICT(asset_id) DO UPDATE SET
               model_name = excluded.model_name, vector_json = excluded.vector_json, updated_at = excluded.updated_at",
            params![asset_id, model_name, serde_json::to_string(vector)?],
        )?;
        Ok(())
    }

    pub fn stats(&self) -> Result<LibraryStats, DbError> {
        let all = self.list_assets(true)?;
        let active: Vec<&Asset> = all.iter().filter(|a| !a.trashed).collect();
        let fonts = extract_embedded_fonts(&all);
        let mut stack_keys = BTreeSet::new();
        let mut s = LibraryStats {
            total_assets: all.len(),
            active_assets: active.len(),
            trashed_assets: all.len() - active.len(),
            total_size_bytes: 0,
            verified_count: 0,
            unverified_count: 0,
            mismatch_count: 0,
            missing_sidecar_count: 0,
            split_volume_count: 0,
            embedded_font_count: fonts.len(),
            stack_count: 0,
            license_commercial: 0,
            license_attribution: 0,
            license_personal: 0,
            license_missing: 0,
        };
        for a in active {
            s.total_size_bytes += a.size_bytes;
            match a.integrity_status {
                IntegrityStatus::Verified => s.verified_count += 1,
                IntegrityStatus::Unverified => s.unverified_count += 1,
                IntegrityStatus::Mismatch | IntegrityStatus::Missing => s.mismatch_count += 1,
            }
            if !a.has_sidecar {
                s.missing_sidecar_count += 1;
            }
            if a.is_split_volume {
                s.split_volume_count += 1;
            }
            if let Some(sk) = &a.stack_key {
                stack_keys.insert(sk.clone());
            }
            match get_asset_license_summary(a).tier {
                LicenseTier::Commercial => s.license_commercial += 1,
                LicenseTier::Attribution => s.license_attribution += 1,
                LicenseTier::Personal => s.license_personal += 1,
                LicenseTier::Missing | LicenseTier::Unknown => s.license_missing += 1,
            }
        }
        s.stack_count = stack_keys.len();
        Ok(s)
    }
}

/// Translate a parsed search query into a parameterized SQL WHERE clause over
/// `library_assets` (with correlated `package_files` lookups for archive entries).
/// License-tier and `has:stack` filters are intentionally omitted here and handled
/// by the Rust fallback in `search_and_paginate`.
fn build_search_where(parsed: &ParsedQuery, include_trashed: bool) -> (String, Vec<SqlValue>) {
    let mut clauses: Vec<String> = Vec::new();
    let mut params: Vec<SqlValue> = Vec::new();

    if !include_trashed {
        clauses.push("trashed = 0".to_string());
    }
    if let Some(min_rating) = parsed.min_rating {
        clauses.push("rating >= ?".to_string());
        params.push(SqlValue::Integer(min_rating as i64));
    }
    if let Some(integrity) = parsed.integrity_filter {
        clauses.push("integrity_status = ?".to_string());
        params.push(SqlValue::Text(integrity.as_str().to_string()));
    }

    for ext in &parsed.extensions {
        let ext = ext.trim_start_matches('.').to_ascii_lowercase();
        clauses.push(
            "(LOWER(archive_format) = ? OR EXISTS (SELECT 1 FROM package_files pf \
             WHERE pf.asset_id = library_assets.id AND pf.is_dir = 0 \
             AND LOWER(pf.inner_path) LIKE ? ESCAPE '\\'))"
                .to_string(),
        );
        params.push(SqlValue::Text(ext.clone()));
        params.push(SqlValue::Text(format!("%.{}", escape_like(&ext))));
    }

    for flag in &parsed.has_flags {
        match flag.as_str() {
            "sidecar" => clauses.push("has_sidecar = 1".to_string()),
            "fonts" | "font" => clauses.push(entry_suffix_clause(&[".ttf", ".otf", ".woff", ".woff2"], &mut params)),
            "psd" => clauses.push(entry_suffix_clause(&[".psd", ".psb"], &mut params)),
            "3d" => clauses.push(entry_suffix_clause(&[".glb", ".obj", ".fbx", ".blend"], &mut params)),
            // `stack` is handled by the Rust fallback; unknown flags match anything.
            _ => {}
        }
    }

    for tag in &parsed.tag_filters {
        let lowered = tag.to_ascii_lowercase();
        clauses.push(
            "(instr(LOWER(tags_json), ?) > 0 OR instr(LOWER(smart_tags_json), ?) > 0)".to_string(),
        );
        params.push(SqlValue::Text(lowered.clone()));
        params.push(SqlValue::Text(lowered));
    }

    for term in &parsed.terms {
        clauses.push(
            "(instr(LOWER(name), ?) > 0 OR instr(LOWER(folder), ?) > 0 \
             OR instr(LOWER(notes), ?) > 0 OR instr(LOWER(tags_json), ?) > 0 \
             OR instr(LOWER(smart_tags_json), ?) > 0 \
             OR EXISTS (SELECT 1 FROM package_files pf \
             WHERE pf.asset_id = library_assets.id AND instr(LOWER(pf.inner_path), ?) > 0))"
                .to_string(),
        );
        for _ in 0..6 {
            params.push(SqlValue::Text(term.clone()));
        }
    }

    let where_sql = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };
    (where_sql, params)
}

fn escape_like(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

fn entry_suffix_clause(suffixes: &[&str], params: &mut Vec<SqlValue>) -> String {
    let mut checks = Vec::with_capacity(suffixes.len());
    for suffix in suffixes {
        checks.push("LOWER(pf.inner_path) LIKE ? ESCAPE '\\'".to_string());
        params.push(SqlValue::Text(format!("%{suffix}")));
    }
    format!(
        "EXISTS (SELECT 1 FROM package_files pf WHERE pf.asset_id = library_assets.id \
         AND pf.is_dir = 0 AND ({}))",
        checks.join(" OR ")
    )
}

const SELECT_ASSET_SQL: &str = r#"
SELECT
    id, name, folder, archive_path, archive_format, size_bytes, preview_url,
    tags_json, smart_tags_json, rating, favorite, notes, library_id,
    collection_ids_json, project_ids_json, contents_json, sidecar_path,
    has_sidecar, is_split_volume, crc32_root, sha256, license_text, license_file,
    trashed, created_at, modified_at, history_json, integrity_status,
    last_verified_at, dominant_colors_json, phash, stack_key, stack_label,
    slide_label, version_order, trashed_at, preview_thumb_url
FROM library_assets
"#;

const SELECT_ASSET_SQL_WHERE_ID: &str = r#"
SELECT
    id, name, folder, archive_path, archive_format, size_bytes, preview_url,
    tags_json, smart_tags_json, rating, favorite, notes, library_id,
    collection_ids_json, project_ids_json, contents_json, sidecar_path,
    has_sidecar, is_split_volume, crc32_root, sha256, license_text, license_file,
    trashed, created_at, modified_at, history_json, integrity_status,
    last_verified_at, dominant_colors_json, phash, stack_key, stack_label,
    slide_label, version_order, trashed_at, preview_thumb_url
FROM library_assets
WHERE id = ?1
"#;

fn row_to_asset(row: &rusqlite::Row<'_>) -> rusqlite::Result<Asset> {
    let parse_vec = |raw: String| -> Vec<String> { serde_json::from_str(&raw).unwrap_or_default() };
    let parse_entries = |raw: String| -> Vec<ArchiveEntry> { serde_json::from_str(&raw).unwrap_or_default() };
    let parse_history = |raw: String| -> Vec<VersionHistoryEntry> { serde_json::from_str(&raw).unwrap_or_default() };
    let fmt: String = row.get(4)?;
    let integrity: String = row.get(27)?;
    let dominant_raw: Option<String> = row.get(29)?;

    Ok(Asset {
        id: row.get(0)?,
        name: row.get(1)?,
        folder: row.get(2)?,
        archive_path: row.get(3)?,
        archive_format: ArchiveFormat::from_ext(&fmt),
        size_bytes: row.get::<_, i64>(5)? as u64,
        preview_url: row.get(6)?,
        tags: parse_vec(row.get(7)?),
        smart_tags: parse_vec(row.get(8)?),
        rating: row.get::<_, i32>(9)? as u8,
        favorite: row.get::<_, i32>(10)? != 0,
        notes: row.get(11)?,
        library_id: row.get(12)?,
        collection_ids: parse_vec(row.get(13)?),
        project_ids: parse_vec(row.get(14)?),
        contents: parse_entries(row.get(15)?),
        sidecar_path: row.get(16)?,
        has_sidecar: row.get::<_, i32>(17)? != 0,
        is_split_volume: row.get::<_, i32>(18)? != 0,
        crc32_root: row.get(19)?,
        sha256: row.get(20)?,
        license_text: row.get(21)?,
        license_file: row.get(22)?,
        trashed: row.get::<_, i32>(23)? != 0,
        created_at: row.get(24)?,
        modified_at: row.get(25)?,
        history: parse_history(row.get(26)?),
        integrity_status: IntegrityStatus::from_str_lossy(&integrity),
        last_verified_at: row.get(28)?,
        dominant_colors: dominant_raw.map(parse_vec).unwrap_or_default(),
        phash: row.get(30)?,
        stack_key: row.get(31)?,
        stack_label: row.get(32)?,
        slide_label: row.get(33)?,
        version_order: row.get(34)?,
        trashed_at: row.get(35)?,
        preview_thumb_url: row.get(36)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use atlas_core::search_assets;

    #[test]
    fn fts5_indexes_embedded_archive_filenames() {
        let db = EvouryDb::open_in_memory().unwrap();
        let asset = Asset {
            id: "a1".into(),
            name: "Editorial Box".into(),
            folder: "Mockups".into(),
            archive_path: "D:/Vault/Editorial.7z".into(),
            archive_format: ArchiveFormat::SevenZip,
            size_bytes: 1024,
            preview_url: Some("D:/Vault/Editorial.avif".into()),
            preview_thumb_url: Some("D:/Vault/Editorial.thumb.avif".into()),
            tags: vec!["luxury".into()],
            smart_tags: vec![],
            rating: 5,
            favorite: true,
            notes: "Embossed box".into(),
            library_id: "lib-1".into(),
            collection_ids: vec![],
            project_ids: vec![],
            contents: vec![ArchiveEntry {
                path: "Fonts/PlayfairDisplay-Bold.otf".into(),
                size_bytes: 80000,
                compressed_bytes: Some(40000),
                is_dir: false,
                category: "font".into(),
                crc32: Some("12AB34CD".into()),
            }],
            integrity_status: IntegrityStatus::Verified,
            last_verified_at: None,
            sidecar_path: Some("D:/Vault/Editorial.kaelovun.json".into()),
            has_sidecar: true,
            is_split_volume: false,
            dominant_colors: vec!["#C8BAA3".into()],
            phash: Some("aaaa".into()),
            crc32_root: Some("11223344".into()),
            sha256: None,
            stack_key: None,
            stack_label: None,
            slide_label: None,
            version_order: 0,
            license_text: Some("Royalty-free commercial use license".into()),
            license_file: Some("LICENSE.txt".into()),
            trashed: false,
            trashed_at: None,
            created_at: "2026-12-01T00:00:00Z".into(),
            modified_at: "2026-12-01T00:00:00Z".into(),
            history: vec![],
        };
        db.upsert_asset(&asset).unwrap();
        let hits = db.fts_match_ids("PlayfairDisplay").unwrap();
        assert_eq!(hits, vec!["a1".to_string()]);
        assert_eq!(db.stats().unwrap().verified_count, 1);
        let stored = db.get_asset("a1").unwrap().unwrap();
        assert_eq!(stored.preview_url.as_deref(), Some("D:/Vault/Editorial.avif"));
        assert_eq!(
            stored.preview_thumb_url.as_deref(),
            Some("D:/Vault/Editorial.thumb.avif")
        );
    }

    fn minimal_asset(id: &str, name: &str) -> Asset {
        Asset {
            id: id.into(),
            name: name.into(),
            folder: "Archive".into(),
            archive_path: format!("D:/Vault/{name}.7z"),
            archive_format: ArchiveFormat::SevenZip,
            size_bytes: 2048,
            preview_url: None,
            preview_thumb_url: None,
            tags: vec![],
            smart_tags: vec![],
            rating: 0,
            favorite: false,
            notes: String::new(),
            library_id: "lib-user".into(),
            collection_ids: vec![],
            project_ids: vec![],
            contents: vec![],
            integrity_status: IntegrityStatus::Unverified,
            last_verified_at: None,
            sidecar_path: None,
            has_sidecar: false,
            is_split_volume: false,
            dominant_colors: vec![],
            phash: None,
            crc32_root: None,
            sha256: None,
            stack_key: None,
            stack_label: None,
            slide_label: None,
            version_order: 0,
            license_text: None,
            license_file: None,
            trashed: false,
            trashed_at: None,
            created_at: "2026-12-01T00:00:00Z".into(),
            modified_at: "2026-12-01T00:00:00Z".into(),
            history: vec![],
        }
    }

    #[test]
    fn search_and_paginate_matches_in_memory_search_and_pages_in_sql() {
        let db = EvouryDb::open_in_memory().unwrap();
        let mut a1 = minimal_asset("a1", "Editorial Box Mockup");
        a1.modified_at = "2026-12-05T00:00:00Z".into();
        a1.rating = 5;
        a1.tags = vec!["luxury".into()];
        a1.has_sidecar = true;
        a1.stack_key = Some("manual:1".into());
        a1.contents = vec![ArchiveEntry {
            path: "Fonts/PlayfairDisplay-Bold.otf".into(),
            size_bytes: 80000,
            compressed_bytes: None,
            is_dir: false,
            category: "font".into(),
            crc32: None,
        }];
        let mut a2 = minimal_asset("a2", "Poster Pack v2");
        a2.modified_at = "2026-12-04T00:00:00Z".into();
        a2.rating = 2;
        a2.notes = "embossed letterpress".into();
        a2.contents = vec![ArchiveEntry {
            path: "src/poster.psd".into(),
            size_bytes: 5000,
            compressed_bytes: None,
            is_dir: false,
            category: "transformable".into(),
            crc32: None,
        }];
        a2.license_text = Some("Royalty-free commercial use license".into());
        let mut a3 = minimal_asset("a3", "Trashed Draft");
        a3.modified_at = "2026-12-06T00:00:00Z".into();
        a3.trashed = true;
        a3.library_id = "lib-other".into();
        let mut a4 = minimal_asset("a4", "Editorial Lamp v1");
        a4.modified_at = "2026-12-03T00:00:00Z".into();
        a4.rating = 4;
        a4.license_text = Some("Personal use only".into());
        for asset in [&a1, &a2, &a3, &a4] {
            db.upsert_asset(asset).unwrap();
        }

        let queries = [
            "",
            "editorial",
            "poster",
            "ext:psd",
            "ext:otf",
            "ext:%",
            "has:font",
            "has:psd",
            "has:sidecar",
            "has:stack",
            "tag:luxury",
            "rating>=4",
            "integrity:unverified",
            "license:commercial",
            "license:personal",
            "license:missing",
            "editorial rating>=4",
        ];
        for include_trashed in [false, true] {
            let all = db.list_assets(include_trashed).unwrap();
            for query in queries {
                let expected: Vec<String> =
                    search_assets(&all, query, include_trashed).into_iter().map(|a| a.id.clone()).collect();
                let got = db.search_and_paginate(query, 1, 100, include_trashed).unwrap();
                let got_ids: Vec<String> = got.items.iter().map(|a| a.id.clone()).collect();
                assert_eq!(got_ids, expected, "query={query:?} include_trashed={include_trashed}");
                assert_eq!(got.total_items, expected.len(), "total for {query:?}");
            }
        }

        // Pagination uses SQL LIMIT/OFFSET and reports the clamped page metadata.
        let page1 = db.search_and_paginate("", 1, 2, false).unwrap();
        assert_eq!(page1.total_items, 3);
        assert_eq!(page1.total_pages, 2);
        assert_eq!(page1.items.iter().map(|a| a.id.as_str()).collect::<Vec<_>>(), vec!["a1", "a2"]);
        assert_eq!((page1.start_index, page1.end_index), (1, 2));
        let page2 = db.search_and_paginate("", 2, 2, false).unwrap();
        assert_eq!(page2.items.iter().map(|a| a.id.as_str()).collect::<Vec<_>>(), vec!["a4"]);
        assert_eq!((page2.start_index, page2.end_index), (3, 3));
        let clamped = db.search_and_paginate("", 99, 2, false).unwrap();
        assert_eq!(clamped.page, 2);
        let empty = db.search_and_paginate("no-such-asset-xyz", 1, 10, false).unwrap();
        assert_eq!(empty.total_items, 0);
        assert_eq!(empty.total_pages, 1);
        assert_eq!(empty.items.len(), 0);
    }

    #[test]
    fn cleanup_demo_data_removes_only_legacy_demo_rows() {
        let db = EvouryDb::open_in_memory().unwrap();
        db.upsert_asset(&minimal_asset("asset-forma-v1", "Demo Pack")).unwrap();
        db.upsert_asset(&minimal_asset("user-asset-1", "Real Client Work")).unwrap();
        assert!(db.cleanup_demo_data().unwrap() >= 1);

        let ids: Vec<String> = db.list_assets(true).unwrap().into_iter().map(|a| a.id).collect();
        assert_eq!(ids, vec!["user-asset-1".to_string()]);
        assert!(db.fts_match_ids("Demo").unwrap().is_empty());
        assert_eq!(db.fts_match_ids("Client").unwrap(), vec!["user-asset-1".to_string()]);
    }

    #[test]
    fn clear_workspace_removes_all_user_library_records() {
        let db = EvouryDb::open_in_memory().unwrap();
        db.upsert_asset(&minimal_asset("user-asset-1", "Real Client Work")).unwrap();
        db.upsert_collection(&Collection {
            id: "col-user".into(),
            name: "Client Picks".into(),
            is_smart: false,
            smart_query: None,
            color: None,
        })
        .unwrap();
        assert!(db.clear_workspace().unwrap() >= 2);
        assert!(db.list_assets(true).unwrap().is_empty());
        assert!(db.list_collections().unwrap().is_empty());
        assert!(db.fts_match_ids("Client").unwrap().is_empty());
    }
}
