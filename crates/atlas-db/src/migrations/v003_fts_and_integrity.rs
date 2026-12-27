//! Migration 3: SQLite FTS5 over assets and embedded archive manifests (`package_files`),
//! plus bit-rot integrity tracking, dominant colors, perceptual hash (pHash), and version stacks.

pub const SQL: &str = r#"
CREATE VIRTUAL TABLE IF NOT EXISTS assets_fts USING fts5(
    asset_id UNINDEXED,
    name,
    folder,
    tags,
    notes
);

CREATE VIRTUAL TABLE IF NOT EXISTS package_files_fts USING fts5(
    asset_id UNINDEXED,
    inner_path,
    category,
    crc32
);

ALTER TABLE library_assets ADD COLUMN integrity_status TEXT NOT NULL DEFAULT 'unverified';
ALTER TABLE library_assets ADD COLUMN last_verified_at TEXT;
ALTER TABLE library_assets ADD COLUMN dominant_colors_json TEXT;
ALTER TABLE library_assets ADD COLUMN phash TEXT;
ALTER TABLE library_assets ADD COLUMN stack_key TEXT;
ALTER TABLE library_assets ADD COLUMN stack_label TEXT;
ALTER TABLE library_assets ADD COLUMN slide_label TEXT;
ALTER TABLE library_assets ADD COLUMN version_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE library_assets ADD COLUMN trashed_at TEXT;

CREATE TABLE IF NOT EXISTS sync_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_library_assets_stack_key ON library_assets(stack_key);
CREATE INDEX IF NOT EXISTS idx_library_assets_integrity ON library_assets(integrity_status);
"#;
