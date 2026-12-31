pub mod v001_initial;
<<<<<<< HEAD
pub mod v002_workspace;
pub mod v003_fts_and_integrity;
pub mod v004_library_scan_state;
pub mod v005_asset_preview_thumb;
pub mod v006_search_indexes;

use rusqlite::{params, Connection, Result};

pub struct Migration {
    pub version: i64,
    pub name: &'static str,
    pub sql: &'static str,
}

pub const ALL: &[Migration] = &[
    Migration {
        version: 1,
        name: "v001_initial",
        sql: v001_initial::SQL,
    },
    Migration {
        version: 2,
        name: "v002_workspace",
        sql: v002_workspace::SQL,
    },
    Migration {
        version: 3,
        name: "v003_fts_and_integrity",
        sql: v003_fts_and_integrity::SQL,
    },
    Migration {
        version: 4,
        name: "v004_library_scan_state",
        sql: v004_library_scan_state::SQL,
    },
    Migration {
        version: 5,
        name: "v005_asset_preview_thumb",
        sql: v005_asset_preview_thumb::SQL,
    },
    Migration {
        version: 6,
        name: "v006_search_indexes",
        sql: v006_search_indexes::SQL,
    },
];

pub fn run_all(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL
        );",
    )?;

    for migration in ALL {
        let already: i64 = conn.query_row(
            "SELECT COUNT(*) FROM schema_migrations WHERE version = ?1",
            params![migration.version],
            |row| row.get(0),
        )?;
        if already == 0 {
            conn.execute_batch(migration.sql)?;
            conn.execute(
                "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?1, ?2, datetime('now'))",
                params![migration.version, migration.name],
            )?;
        }
    }
    Ok(())
=======
pub mod v002_library_index;

pub const ALL_MIGRATIONS: &[Migration] = &[v001_initial::MIGRATION, v002_library_index::MIGRATION];

pub struct Migration {
    pub version: u32,
    pub name: &'static str,
    pub sql: &'static str,
    pub rollback: Option<&'static str>,
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
}
