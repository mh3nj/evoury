pub const SQL: &str = r#"
CREATE TABLE IF NOT EXISTS library_roots (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    path TEXT NOT NULL UNIQUE,
    allowed INTEGER NOT NULL DEFAULT 1,
    auto_watch_inbox INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS library_assets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    folder TEXT NOT NULL DEFAULT '',
    archive_path TEXT NOT NULL,
    archive_format TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    preview_url TEXT,
    tags_json TEXT NOT NULL DEFAULT '[]',
    smart_tags_json TEXT NOT NULL DEFAULT '[]',
    rating INTEGER NOT NULL DEFAULT 0,
    favorite INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    library_id TEXT NOT NULL,
    collection_ids_json TEXT NOT NULL DEFAULT '[]',
    project_ids_json TEXT NOT NULL DEFAULT '[]',
    contents_json TEXT NOT NULL DEFAULT '[]',
    sidecar_path TEXT,
    has_sidecar INTEGER NOT NULL DEFAULT 0,
    is_split_volume INTEGER NOT NULL DEFAULT 0,
    crc32_root TEXT,
    sha256 TEXT,
    license_text TEXT,
    license_file TEXT,
    trashed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    modified_at TEXT NOT NULL,
    history_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS package_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id TEXT NOT NULL,
    inner_path TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    compressed_bytes INTEGER,
    is_dir INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'other',
    crc32 TEXT,
    FOREIGN KEY(asset_id) REFERENCES library_assets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_package_files_asset_id ON package_files(asset_id);
CREATE INDEX IF NOT EXISTS idx_library_assets_library_id ON library_assets(library_id);
CREATE INDEX IF NOT EXISTS idx_library_assets_trashed ON library_assets(trashed);
"#;
