//! Core domain models, archive catalog logic, search parser, and integrity helpers for Evoury v2.0.0.

pub mod archive;
pub mod catalog;
pub mod integrity;
pub mod models;
pub mod scanner;
pub mod search;

pub const EVOURY_VERSION: &str = "2.0.0";
pub const KAELOVUN_VERSION: &str = "2.0.0";
pub const APP_NAME: &str = "Evoury";
pub const APP_CREDIT: &str = "Developed by Mohsen Jafari (mh3n.com) from Dahgan (dahgan.com) and brand identity design of Parsegan (parsegan.com).";

pub use catalog::{
    compute_smart_tags, detect_duplicates, extract_embedded_fonts, find_auto_stack_suggestions,
    format_bytes, get_asset_license_summary, hamming_distance_hex, parse_version_info,
    resolve_duplicate_group, stable_key, AutoStackSuggestion, DuplicateGroup, DuplicateKind,
    DuplicateRule, EmbeddedFontSummary, LicenseSummary, VersionInfo,
};
pub use integrity::{crc32_bytes, crc32_file, crc32_hex, sha256_bytes, sha256_file, sha256_hex};
pub use models::*;
pub use scanner::{
    merge_scanned_asset, scan_changed, scan_library_path, ScanResult as LibraryScanResult,
};
pub use search::{matches_query, parse_query, search_assets, ParsedQuery};
