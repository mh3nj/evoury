//! Migration 5: Store the paired grid thumbnail path next to the full preview path.

pub const SQL: &str = r#"
ALTER TABLE library_assets ADD COLUMN preview_thumb_url TEXT;
"#;
