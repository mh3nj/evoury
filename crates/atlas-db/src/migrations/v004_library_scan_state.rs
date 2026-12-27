//! Migration 4: Persist the last successful filesystem scan timestamp per library root.

pub const SQL: &str = r#"
ALTER TABLE library_roots ADD COLUMN last_scan_at TEXT;
"#;
