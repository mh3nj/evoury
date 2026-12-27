//! SQLite + FTS5 persistence crate for Evoury v2.0.0.

pub mod migrations;
pub mod repository;

pub use repository::{DbError, EvouryDb};
