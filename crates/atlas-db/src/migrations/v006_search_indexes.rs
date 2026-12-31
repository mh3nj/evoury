pub const SQL: &str = r#"
CREATE INDEX IF NOT EXISTS idx_library_assets_trashed_modified
    ON library_assets(trashed, modified_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_assets_modified
    ON library_assets(modified_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_assets_rating
    ON library_assets(rating);
CREATE INDEX IF NOT EXISTS idx_library_assets_favorite
    ON library_assets(favorite);
CREATE INDEX IF NOT EXISTS idx_library_assets_library_trashed
    ON library_assets(library_id, trashed);
CREATE INDEX IF NOT EXISTS idx_library_assets_has_sidecar
    ON library_assets(has_sidecar);
"#;
