<<<<<<< HEAD
//! SQLite + FTS5 persistence crate for Evoury v2.0.0.

pub mod migrations;
pub mod repository;

pub use repository::{DbError, EvouryDb};
=======
pub mod connection;
pub mod library_index;
pub mod migrations;
pub mod runner;

pub use connection::open;
pub use runner::MigrationRunner;
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
