use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    En,
    Fa,
    De,
}

impl Default for Language {
    fn default() -> Self {
        Self::En
    }
}

impl Language {
    pub fn is_rtl(self) -> bool {
        matches!(self, Self::Fa)
    }

    pub fn code(self) -> &'static str {
        match self {
            Self::En => "en",
            Self::Fa => "fa",
            Self::De => "de",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ArchiveFormat {
    #[serde(rename = "7z")]
    SevenZip,
    Zip,
    Rar,
    Tar,
    Dir,
    Image,
    Font,
    Model3d,
    Code,
    Document,
}

impl ArchiveFormat {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::SevenZip => "7z",
            Self::Zip => "zip",
            Self::Rar => "rar",
            Self::Tar => "tar",
            Self::Dir => "dir",
            Self::Image => "image",
            Self::Font => "font",
            Self::Model3d => "model3d",
            Self::Code => "code",
            Self::Document => "document",
        }
    }

    pub fn from_ext(ext: &str) -> Self {
        match ext.trim_start_matches('.').to_ascii_lowercase().as_str() {
            "7z" => Self::SevenZip,
            "zip" => Self::Zip,
            "rar" => Self::Rar,
            "tar" | "tgz" => Self::Tar,
            "dir" => Self::Dir,
            "image" | "png" | "jpg" | "jpeg" | "webp" | "gif" | "bmp" | "tif" | "tiff"
            | "svg" | "psd" | "psb" | "ai" | "eps" | "pdf" | "heic" | "avif" | "indd"
            | "sketch" | "fig" | "xd" | "afdesign" | "afphoto" | "afpub" => Self::Image,
            "font" | "ttf" | "otf" | "ttc" | "woff" | "woff2" | "eot" => Self::Font,
            "model3d" | "obj" | "fbx" | "glb" | "gltf" | "stl" | "blend" | "c4d" | "max"
            | "ma" | "mb" => Self::Model3d,
            "code" | "js" | "jsx" | "ts" | "tsx" | "css" | "scss" | "html" | "json"
            | "xml" | "py" | "rs" | "toml" | "yaml" | "yml" | "sh" | "ps1" => Self::Code,
            "document" | "txt" | "md" | "csv" | "rtf" | "doc" | "docx" => Self::Document,
            _ => Self::Dir,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum IntegrityStatus {
    Verified,
    Unverified,
    Mismatch,
    Missing,
}

impl IntegrityStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Verified => "verified",
            Self::Unverified => "unverified",
            Self::Mismatch => "mismatch",
            Self::Missing => "missing",
        }
    }

    pub fn from_str_lossy(s: &str) -> Self {
        match s.to_ascii_lowercase().as_str() {
            "verified" => Self::Verified,
            "mismatch" | "corrupt" => Self::Mismatch,
            "missing" => Self::Missing,
            _ => Self::Unverified,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LicenseTier {
    Commercial,
    Attribution,
    Personal,
    Missing,
    Unknown,
}

impl LicenseTier {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Commercial => "commercial",
            Self::Attribution => "attribution",
            Self::Personal => "personal",
            Self::Missing => "missing",
            Self::Unknown => "unknown",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveEntry {
    pub path: String,
    pub size_bytes: u64,
    pub compressed_bytes: Option<u64>,
    pub is_dir: bool,
    pub category: String,
    pub crc32: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VersionHistoryEntry {
    pub timestamp: String,
    pub label: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Asset {
    pub id: String,
    pub name: String,
    pub folder: String,
    pub archive_path: String,
    pub archive_format: ArchiveFormat,
    pub size_bytes: u64,
    pub preview_url: Option<String>,
    pub preview_thumb_url: Option<String>,
    pub tags: Vec<String>,
    pub smart_tags: Vec<String>,
    pub rating: u8,
    pub favorite: bool,
    pub notes: String,
    pub library_id: String,
    pub collection_ids: Vec<String>,
    pub project_ids: Vec<String>,
    pub contents: Vec<ArchiveEntry>,
    pub integrity_status: IntegrityStatus,
    pub last_verified_at: Option<String>,
    pub sidecar_path: Option<String>,
    pub has_sidecar: bool,
    pub is_split_volume: bool,
    pub dominant_colors: Vec<String>,
    pub phash: Option<String>,
    pub crc32_root: Option<String>,
    pub sha256: Option<String>,
    pub stack_key: Option<String>,
    pub stack_label: Option<String>,
    pub slide_label: Option<String>,
    pub version_order: i32,
    pub license_text: Option<String>,
    pub license_file: Option<String>,
    pub trashed: bool,
    pub trashed_at: Option<String>,
    pub created_at: String,
    pub modified_at: String,
    pub history: Vec<VersionHistoryEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryRoot {
    pub id: String,
    pub name: String,
    pub path: String,
    pub allowed: bool,
    pub auto_watch_inbox: bool,
    pub asset_count: usize,
    #[serde(default)]
    pub last_scan_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub name: String,
    pub is_smart: bool,
    pub smart_query: Option<String>,
    pub color: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub client: Option<String>,
    pub status: String,
    pub due_date: Option<String>,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedSearch {
    pub id: String,
    pub name: String,
    pub query: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteItem {
    pub id: String,
    pub title: String,
    pub body: String,
    pub project_id: Option<String>,
    pub asset_id: Option<String>,
    pub pinned: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskItem {
    pub id: String,
    pub title: String,
    pub done: bool,
    pub priority: String,
    pub project_id: Option<String>,
    pub due_date: Option<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationMacro {
    pub id: String,
    pub name: String,
    pub description: String,
    pub trigger: String,
    pub steps: Vec<String>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEntry {
    pub id: String,
    pub title: String,
    pub detail: String,
    pub category: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageResult<T> {
    pub items: Vec<T>,
    pub page: usize,
    pub page_size: usize,
    pub total_items: usize,
    pub total_pages: usize,
    pub start_index: usize,
    pub end_index: usize,
}

impl<T> PageResult<T> {
    pub fn paginate(all: Vec<T>, requested_page: usize, page_size: usize) -> Self {
        let size = page_size.max(1);
        let total_items = all.len();
        let total_pages = total_items.div_ceil(size).max(1);
        let page = requested_page.clamp(1, total_pages);
        let start = (page - 1) * size;
        let end = (start + size).min(total_items);
        let items = if start < total_items {
            all.into_iter().skip(start).take(size).collect()
        } else {
            Vec::new()
        };
        Self {
            items,
            page,
            page_size: size,
            total_items,
            total_pages,
            start_index: if total_items == 0 { 0 } else { start + 1 },
            end_index: end,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryStats {
    pub total_assets: usize,
    pub active_assets: usize,
    pub trashed_assets: usize,
    pub total_size_bytes: u64,
    pub verified_count: usize,
    pub unverified_count: usize,
    pub mismatch_count: usize,
    pub missing_sidecar_count: usize,
    pub split_volume_count: usize,
    pub embedded_font_count: usize,
    pub stack_count: usize,
    pub license_commercial: usize,
    pub license_attribution: usize,
    pub license_personal: usize,
    pub license_missing: usize,
}
