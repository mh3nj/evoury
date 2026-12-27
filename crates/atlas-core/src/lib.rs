<<<<<<< HEAD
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
=======
pub mod activity;
pub mod archive;
pub mod asset;
pub mod auto_classify;
pub mod capability;
pub mod category;
pub mod collection;
pub mod custom_field;
pub mod preview;
pub mod profile;
pub mod project;
pub mod relationship;
pub mod saved_search;
pub mod scan;
pub mod tag;
pub mod template;
pub mod theme;
pub mod version;
pub mod workspace;
pub mod workstation;

pub use activity::{ActivityEvent, ActivityEventType};
pub use archive::ArchiveType;
pub use archive::PackageFile;
pub use asset::{Asset, AssetState};
pub use auto_classify::AutoClassifyRule;
pub use capability::Capability;
pub use category::Category;
pub use collection::Collection;
pub use custom_field::{CustomFieldDefinition, CustomFieldValue, FieldType};
pub use preview::Preview;
pub use profile::{PreviewProfile, SearchProfile, ViewProfile};
pub use project::{Deliverable, DeliverableStatus, Project, ProjectNote};
pub use relationship::{Relationship, RelationshipKind};
pub use saved_search::{SavedSearch, SearchFolder};
pub use scan::{FolderState, ScanFingerprint, ScanMode, ScanProgress, ScanStats};
pub use tag::HierarchicalTag;
pub use template::{MetadataTemplate, TemplateField};
pub use theme::{Theme, ThemeMode};
pub use version::VersionRecord;
pub use workspace::Workspace;
pub use workstation::Workstation;
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
