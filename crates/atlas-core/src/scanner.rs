//! Recursive filesystem scanner for registered library roots.
//!
//! Walks a library folder, catalogs supported creative files, reads optional
//! Kaelovun `.kaelovun.json` sidecars, and pairs Kaelovun preview images
//! (`Name.avif`, `Name.thumb.avif`, ...) with their archives or design files.
//! Preview and thumbnail columns store real disk paths; the UI converts them to
//! Tauri asset-protocol URLs at render time.

use crate::archive::{archive_format_rank, is_partial, parse_archive_name, parse_preview_name};
use crate::catalog::{parse_version_info, stable_key};
use crate::integrity::sha256_hex;
use crate::models::{ArchiveEntry, ArchiveFormat, Asset, IntegrityStatus};
use chrono::{DateTime, SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

const MAX_SCAN_DEPTH: usize = 24;
const MAX_SIDECAR_BYTES: u64 = 16 * 1024 * 1024;

const IGNORED_DIRS: &[&str] = &[
    "_inbox",
    ".git",
    ".svn",
    ".hg",
    "node_modules",
    "__pycache__",
    "$recycle.bin",
    "system volume information",
    ".trash",
    ".trashes",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    pub root_id: String,
    pub path: String,
    pub discovered: usize,
    pub added: usize,
    pub updated: usize,
    pub unchanged: usize,
    pub removed: usize,
    pub scanned_at: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum FileKind {
    Archive,
    Image,
    Font,
    Model3d,
    Code,
    Document,
}

impl FileKind {
    fn archive_format(self) -> ArchiveFormat {
        match self {
            Self::Archive => ArchiveFormat::Dir,
            Self::Image => ArchiveFormat::Image,
            Self::Font => ArchiveFormat::Font,
            Self::Model3d => ArchiveFormat::Model3d,
            Self::Code => ArchiveFormat::Code,
            Self::Document => ArchiveFormat::Document,
        }
    }
}

/// Classify a file extension as a scannable creative asset.
fn classify_extension(ext: &str) -> Option<FileKind> {
    match ext {
        "7z" | "zip" | "rar" | "tar" | "tgz" => Some(FileKind::Archive),
        "png" | "jpg" | "jpeg" | "webp" | "gif" | "bmp" | "tif" | "tiff" | "svg" | "psd"
        | "psb" | "ai" | "eps" | "pdf" | "heic" | "avif" | "indd" | "sketch" | "fig" | "xd"
        | "afdesign" | "afphoto" | "afpub" => Some(FileKind::Image),
        "ttf" | "otf" | "ttc" | "woff" | "woff2" | "eot" => Some(FileKind::Font),
        "obj" | "fbx" | "glb" | "gltf" | "stl" | "blend" | "c4d" | "max" | "ma" | "mb" => {
            Some(FileKind::Model3d)
        }
        "js" | "jsx" | "ts" | "tsx" | "css" | "scss" | "html" | "json" | "xml" | "py"
        | "rs" | "toml" | "yaml" | "yml" | "sh" | "ps1" => Some(FileKind::Code),
        "txt" | "md" | "csv" | "rtf" | "doc" | "docx" => Some(FileKind::Document),
        _ => None,
    }
}

/// Raster/vector formats the webview can display directly as an asset preview.
fn is_direct_preview_ext(ext: &str) -> bool {
    matches!(
        ext,
        "png" | "jpg" | "jpeg" | "webp" | "gif" | "bmp" | "avif" | "svg"
    )
}

fn normalized_key(path: &Path) -> String {
    path.to_string_lossy()
        .replace('\\', "/")
        .trim_end_matches('/')
        .to_ascii_lowercase()
}

/// Stable asset id derived from the library root id and normalized relative path.
fn scanned_asset_id(root_id: &str, rel_path: &str) -> String {
    let hash = sha256_hex(&format!("{root_id}::{}", rel_path.to_ascii_lowercase()));
    format!("scan-{}", &hash[..20])
}

fn sidecar_path_for(path: &Path) -> PathBuf {
    let mut raw = path.as_os_str().to_os_string();
    raw.push(".kaelovun.json");
    PathBuf::from(raw)
}

fn file_stem_for(path: &Path) -> String {
    let file_name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let stem = Path::new(&file_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(&file_name)
        .to_string();
    let trimmed = file_name.trim_end_matches('.');
    if stem.is_empty() {
        trimmed.to_string()
    } else {
        stem
    }
}

fn infer_entry_category(path: &str) -> String {
    let lower = path.to_ascii_lowercase();
    if lower.contains("license")
        || lower.contains("licence")
        || lower.contains("eula")
        || lower.contains("copying")
        || lower.contains("ofl")
        || lower.contains("rights")
    {
        return "document".to_string();
    }
    let ext = Path::new(path)
        .extension()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "ttf" | "otf" | "ttc" | "woff" | "woff2" | "eot" => "font".to_string(),
        "obj" | "fbx" | "glb" | "gltf" | "stl" | "blend" | "c4d" | "max" | "ma" | "mb" => {
            "model3d".to_string()
        }
        "psd" | "psb" | "ai" | "eps" | "svg" | "png" | "jpg" | "jpeg" | "webp" | "tif"
        | "tiff" | "indd" | "afdesign" | "afphoto" | "sketch" | "fig" | "xd" => {
            "design".to_string()
        }
        "md" | "txt" | "pdf" | "rtf" | "doc" | "docx" => "document".to_string(),
        "js" | "jsx" | "ts" | "tsx" | "css" | "html" | "json" | "xml" | "py" | "rs" => {
            "code".to_string()
        }
        _ => "other".to_string(),
    }
}

struct SidecarData {
    contents: Vec<ArchiveEntry>,
    crc32_root: Option<String>,
    sha256: Option<String>,
    license_file: Option<String>,
}

fn parse_sidecar(path: &Path) -> Option<SidecarData> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() || meta.len() > MAX_SIDECAR_BYTES {
        return None;
    }
    let raw = fs::read_to_string(path).ok()?;
    let value: serde_json::Value = serde_json::from_str(&raw).ok()?;

    let rows = value
        .get("contents")
        .and_then(|v| v.as_array())
        .or_else(|| value.get("files").and_then(|v| v.as_array()));

    let mut contents = Vec::new();
    if let Some(rows) = rows {
        for row in rows {
            let Some(entry_path) = row.get("path").and_then(|v| v.as_str()) else {
                continue;
            };
            if entry_path.is_empty() {
                continue;
            }
            let size = row
                .get("sizeBytes")
                .or_else(|| row.get("size"))
                .and_then(|v| v.as_u64())
                .unwrap_or(0);
            let is_dir = row.get("isDir").and_then(|v| v.as_bool()).unwrap_or(false);
            let category = row
                .get("category")
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .unwrap_or_else(|| infer_entry_category(entry_path));
            let crc32 = row
                .get("crc32")
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .map(|s| s.to_ascii_uppercase());
            contents.push(ArchiveEntry {
                path: entry_path.to_string(),
                size_bytes: size,
                compressed_bytes: None,
                is_dir,
                category,
                crc32,
            });
        }
    }

    let license_file = value
        .get("licenseFile")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| {
            contents
                .iter()
                .find(|e| {
                    !e.is_dir
                        && (e.category == "license_doc"
                            || e.category == "document"
                            || e.path.to_ascii_lowercase().contains("license"))
                })
                .map(|e| e.path.clone())
        });

    Some(SidecarData {
        contents,
        crc32_root: value
            .get("crc32Root")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
        sha256: value
            .get("sha256")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
        license_file,
    })
}

fn modified_rfc3339(meta: &fs::Metadata) -> String {
    let st = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
    let dt: DateTime<Utc> = st.into();
    dt.to_rfc3339_opts(SecondsFormat::Secs, true)
}

fn should_skip_file_name(name: &str) -> bool {
    if name.is_empty() || name.starts_with('.') || name.starts_with("~$") {
        return true;
    }
    let lower = name.to_ascii_lowercase();
    lower.ends_with(".kaelovun.json")
        || lower.ends_with(".tmp")
        || lower.ends_with(".part")
        || lower.ends_with(".crdownload")
        || lower == "thumbs.db"
        || lower == "desktop.ini"
}

fn should_skip_dir_name(name: &str) -> bool {
    if name.starts_with('.') {
        return true;
    }
    let lower = name.to_ascii_lowercase();
    IGNORED_DIRS.iter().any(|ignored| *ignored == lower)
}

/// One archive found during a folder scan.
struct ArchiveCandidate {
    stem: String,
    format: ArchiveFormat,
    path: PathBuf,
    rel_path: String,
    modified: SystemTime,
}

impl ArchiveCandidate {
    /// When the same package exists in several formats (`Pack.rar` and `Pack.7z`),
    /// pick the newest file, then the better format, then the path.
    fn beats(&self, other: &Self) -> bool {
        (
            self.modified,
            archive_format_rank(self.format),
            std::cmp::Reverse(&self.path),
        ) > (
            other.modified,
            archive_format_rank(other.format),
            std::cmp::Reverse(&other.path),
        )
    }
}

/// A supported non-archive file (design source, font, 3D model, code, document).
struct PrimaryFile {
    path: PathBuf,
    rel_path: String,
    name: String,
    stem_key: String,
    format: ArchiveFormat,
    direct_preview: bool,
}

/// A standalone raster image file (`Name.png`, `Name.jpg`, ...).
struct RasterFile {
    path: PathBuf,
    rel_path: String,
    name: String,
    stem_key: String,
    rank: usize,
}

fn resolve_preview_paths(
    preview: Option<&(usize, PathBuf)>,
    thumb: Option<&(usize, PathBuf)>,
) -> (Option<String>, Option<String>) {
    let preview_path = preview.map(|(_, path)| path.to_string_lossy().to_string());
    let thumb_path = thumb.map(|(_, path)| path.to_string_lossy().to_string());
    match (preview_path, thumb_path) {
        (Some(preview), Some(thumb)) => (Some(preview), Some(thumb)),
        (Some(preview), None) => (Some(preview), None),
        // Thumbnail only: still better than an empty card.
        (None, Some(thumb)) => (Some(thumb.clone()), Some(thumb)),
        (None, None) => (None, None),
    }
}

#[allow(clippy::too_many_arguments)]
fn build_asset(
    root_id: &str,
    path: &Path,
    rel_path: &str,
    display_name: String,
    archive_format: ArchiveFormat,
    preview_url: Option<String>,
    preview_thumb_url: Option<String>,
) -> Option<Asset> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() {
        return None;
    }
    let rel_norm = rel_path.replace('\\', "/");
    let folder = Path::new(rel_path)
        .parent()
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_default();
    let folder = if folder == "." { String::new() } else { folder };

    let archive_path = path.to_string_lossy().to_string();
    let edited = modified_rfc3339(&meta);
    let now = Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true);

    let sidecar_path = sidecar_path_for(path);
    let sidecar = parse_sidecar(&sidecar_path);
    let has_sidecar = sidecar.is_some();

    let version = parse_version_info(&display_name);
    let id = scanned_asset_id(root_id, &rel_norm);

    Some(Asset {
        id,
        name: display_name,
        folder: folder.clone(),
        archive_path,
        archive_format,
        size_bytes: meta.len(),
        preview_url,
        preview_thumb_url,
        tags: Vec::new(),
        smart_tags: Vec::new(),
        rating: 0,
        favorite: false,
        notes: String::new(),
        library_id: root_id.to_string(),
        collection_ids: Vec::new(),
        project_ids: Vec::new(),
        contents: sidecar.as_ref().map(|s| s.contents.clone()).unwrap_or_default(),
        integrity_status: IntegrityStatus::Unverified,
        last_verified_at: None,
        sidecar_path: has_sidecar.then(|| sidecar_path.to_string_lossy().to_string()),
        has_sidecar,
        is_split_volume: false,
        dominant_colors: Vec::new(),
        phash: None,
        crc32_root: sidecar.as_ref().and_then(|s| s.crc32_root.clone()),
        sha256: sidecar.as_ref().and_then(|s| s.sha256.clone()),
        stack_key: version.as_ref().map(|v| v.stack_key.clone()),
        stack_label: None,
        slide_label: version.as_ref().map(|v| v.version_label.clone()),
        version_order: version.as_ref().map(|v| v.order).unwrap_or(0),
        license_text: None,
        license_file: sidecar.as_ref().and_then(|s| s.license_file.clone()),
        trashed: false,
        trashed_at: None,
        created_at: edited.clone(),
        modified_at: if edited.is_empty() { now } else { edited },
        history: Vec::new(),
    })
    .map(|mut asset| {
        asset.smart_tags = crate::catalog::compute_smart_tags(&asset);
        let _ = stable_key(&folder, &asset.name);
        asset
    })
}

/// Recursively scan a library root and build fresh catalog assets.
///
/// Hidden files, `_Inbox`, temporary artifacts, partial Kaelovun outputs,
/// non-primary split archive volumes, and `.kaelovun.json` sidecars are skipped.
/// Symlinked directories are not followed to avoid cycles. Previews pair within
/// the same folder only, so two folders with same-named packages never collide.
pub fn scan_library_path(root_id: &str, root_path: &Path) -> Result<Vec<Asset>, String> {
    if !root_path.exists() {
        return Err(format!("Library path not found: {}", root_path.display()));
    }
    if !root_path.is_dir() {
        return Err(format!("Library path is not a folder: {}", root_path.display()));
    }

    let mut assets = Vec::new();
    let mut stack: Vec<(PathBuf, String, usize)> =
        vec![(root_path.to_path_buf(), String::new(), 0)];

    while let Some((dir, rel_dir, depth)) = stack.pop() {
        if depth > MAX_SCAN_DEPTH {
            continue;
        }
        let entries = match fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(_) => continue,
        };

        let mut archives: HashMap<String, ArchiveCandidate> = HashMap::new();
        let mut previews: HashMap<String, (usize, PathBuf)> = HashMap::new();
        let mut thumbs: HashMap<String, (usize, PathBuf)> = HashMap::new();
        let mut primaries: Vec<PrimaryFile> = Vec::new();
        let mut rasters: Vec<RasterFile> = Vec::new();

        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            let file_type = match entry.file_type() {
                Ok(ft) => ft,
                Err(_) => continue,
            };
            if file_type.is_dir() {
                if file_type.is_symlink() || should_skip_dir_name(&name) {
                    continue;
                }
                let next_rel = if rel_dir.is_empty() {
                    name
                } else {
                    format!("{rel_dir}/{name}")
                };
                stack.push((path, next_rel, depth + 1));
                continue;
            }
            if !file_type.is_file() || file_type.is_symlink() {
                continue;
            }
            if should_skip_file_name(&name) || is_partial(&path) {
                continue;
            }
            let rel_path = if rel_dir.is_empty() {
                name
            } else {
                format!("{rel_dir}/{name}")
            };

            if let Some(parsed) = parse_archive_name(&path) {
                let modified = entry
                    .metadata()
                    .ok()
                    .and_then(|meta| meta.modified().ok())
                    .unwrap_or(SystemTime::UNIX_EPOCH);
                let candidate = ArchiveCandidate {
                    stem: parsed.stem,
                    format: parsed.format,
                    path,
                    rel_path,
                    modified,
                };
                let key = candidate.stem.to_ascii_lowercase();
                let replace = match archives.get(&key) {
                    Some(existing) => candidate.beats(existing),
                    None => true,
                };
                if replace {
                    archives.insert(key, candidate);
                }
                continue;
            }

            if let Some((stem, is_thumb, rank)) = parse_preview_name(&path) {
                let key = stem.to_ascii_lowercase();
                let map = if is_thumb { &mut thumbs } else { &mut previews };
                let replace = match map.get(&key) {
                    Some((best, _)) => rank < *best,
                    None => true,
                };
                if replace {
                    map.insert(key.clone(), (rank, path.clone()));
                }
                if !is_thumb {
                    rasters.push(RasterFile {
                        path,
                        rel_path,
                        name: stem,
                        stem_key: key,
                        rank,
                    });
                }
                continue;
            }

            let ext = path
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            let Some(kind) = classify_extension(&ext) else {
                continue;
            };
            if kind == FileKind::Archive {
                // Secondary split volumes, partial archives, or unsupported archive spellings.
                continue;
            }
            let name = file_stem_for(&path);
            let stem_key = name.to_ascii_lowercase();
            primaries.push(PrimaryFile {
                path,
                rel_path,
                name,
                stem_key,
                format: kind.archive_format(),
                direct_preview: kind == FileKind::Image && is_direct_preview_ext(&ext),
            });
        }

        let mut primary_stems: HashSet<String> = archives.keys().cloned().collect();
        for primary in &primaries {
            primary_stems.insert(primary.stem_key.clone());
        }

        let mut archive_keys: Vec<String> = archives.keys().cloned().collect();
        archive_keys.sort();
        for key in archive_keys {
            let Some(candidate) = archives.get(&key) else {
                continue;
            };
            let (preview_url, preview_thumb_url) =
                resolve_preview_paths(previews.get(&key), thumbs.get(&key));
            if let Some(asset) = build_asset(
                root_id,
                &candidate.path,
                &candidate.rel_path,
                candidate.stem.clone(),
                candidate.format,
                preview_url,
                preview_thumb_url,
            ) {
                assets.push(asset);
            }
        }

        for primary in primaries {
            let (preview_url, thumb_from_disk) =
                resolve_preview_paths(previews.get(&primary.stem_key), thumbs.get(&primary.stem_key));
            let preview_url = preview_url.or_else(|| {
                primary
                    .direct_preview
                    .then(|| primary.path.to_string_lossy().to_string())
            });
            if let Some(asset) = build_asset(
                root_id,
                &primary.path,
                &primary.rel_path,
                primary.name,
                primary.format,
                preview_url,
                thumb_from_disk,
            ) {
                assets.push(asset);
            }
        }

        // Pick which full raster wins a shared `Name.thumb.*` when several
        // same-named rasters exist in the folder.
        let mut best_raster: HashMap<String, (usize, PathBuf)> = HashMap::new();
        for raster in &rasters {
            let replace = match best_raster.get(&raster.stem_key) {
                None => true,
                Some((best_rank, best_path)) => {
                    raster.rank < *best_rank
                        || (raster.rank == *best_rank && raster.path < *best_path)
                }
            };
            if replace {
                best_raster.insert(raster.stem_key.clone(), (raster.rank, raster.path.clone()));
            }
        }

        for raster in rasters {
            if primary_stems.contains(&raster.stem_key) {
                // Companion preview/thumbnail consumed by an archive or primary file.
                continue;
            }
            let thumb_path = best_raster
                .get(&raster.stem_key)
                .filter(|(_, best_path)| *best_path == raster.path)
                .and_then(|_| thumbs.get(&raster.stem_key))
                .map(|(_, path)| path.to_string_lossy().to_string());
            let preview_path = Some(raster.path.to_string_lossy().to_string());
            if let Some(asset) = build_asset(
                root_id,
                &raster.path,
                &raster.rel_path,
                raster.name,
                ArchiveFormat::Image,
                preview_path,
                thumb_path,
            ) {
                assets.push(asset);
            }
        }
    }

    assets.sort_by(|a, b| {
        normalized_key(Path::new(&a.archive_path)).cmp(&normalized_key(Path::new(&b.archive_path)))
    });
    Ok(assets)
}

/// Merge freshly scanned fields into an existing catalog record while keeping
/// user-authored metadata (tags, rating, notes, collections, projects, trash).
pub fn merge_scanned_asset(existing: &Asset, mut fresh: Asset) -> Asset {
    fresh.id = existing.id.clone();
    fresh.tags = existing.tags.clone();
    fresh.smart_tags = if fresh.contents == existing.contents {
        existing.smart_tags.clone()
    } else {
        crate::catalog::compute_smart_tags(&fresh)
    };
    fresh.rating = existing.rating;
    fresh.favorite = existing.favorite;
    fresh.notes = existing.notes.clone();
    fresh.collection_ids = existing.collection_ids.clone();
    fresh.project_ids = existing.project_ids.clone();
    fresh.integrity_status = existing.integrity_status;
    fresh.last_verified_at = existing.last_verified_at.clone();
    fresh.dominant_colors = existing.dominant_colors.clone();
    fresh.phash = existing.phash.clone();
    fresh.stack_key = existing.stack_key.clone().or(fresh.stack_key);
    fresh.stack_label = existing.stack_label.clone();
    fresh.slide_label = existing.slide_label.clone().or(fresh.slide_label);
    fresh.version_order = existing.version_order;
    fresh.trashed = existing.trashed;
    fresh.trashed_at = existing.trashed_at.clone();
    fresh.created_at = existing.created_at.clone();
    fresh.history = existing.history.clone();
    if fresh.license_text.is_none() {
        fresh.license_text = existing.license_text.clone();
    }
    fresh
}

/// True when two catalog records differ in fields refreshed by a scan.
pub fn scan_changed(before: &Asset, after: &Asset) -> bool {
    before.name != after.name
        || before.folder != after.folder
        || before.archive_path != after.archive_path
        || before.archive_format != after.archive_format
        || before.size_bytes != after.size_bytes
        || before.modified_at != after.modified_at
        || before.preview_url != after.preview_url
        || before.preview_thumb_url != after.preview_thumb_url
        || before.contents != after.contents
        || before.has_sidecar != after.has_sidecar
        || before.sidecar_path != after.sidecar_path
        || before.crc32_root != after.crc32_root
        || before.sha256 != after.sha256
        || before.license_file != after.license_file
        || before.stack_key != after.stack_key
        || before.slide_label != after.slide_label
        || before.version_order != after.version_order
        || before.smart_tags != after.smart_tags
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;
    use std::time::Duration;

    fn temp_root(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "evoury-scan-{label}-{}",
            uuid::Uuid::new_v4()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn asset_by_name<'a>(assets: &'a [Asset], name: &str) -> &'a Asset {
        assets
            .iter()
            .find(|asset| asset.name == name)
            .unwrap_or_else(|| panic!("missing asset {name}"))
    }

    #[test]
    fn scans_supported_files_reads_sidecars_and_skips_internal_entries() {
        let root = temp_root("basic");
        let mockups = root.join("Mockups");
        let inbox = root.join("_Inbox");
        fs::create_dir_all(&mockups).unwrap();
        fs::create_dir_all(&inbox).unwrap();
        fs::write(mockups.join("Brand Pack.7z"), b"archive-bytes").unwrap();
        fs::write(mockups.join("Brand Pack.7z.kaelovun.json"), r#"{
            "contents": [
                {"path":"SOURCE/logo.ai","sizeBytes":120,"isDir":false,"category":"design"},
                {"path":"LICENSE.txt","sizeBytes":40,"isDir":false,"category":"document"}
            ],
            "crc32Root":"ABCD1234",
            "sha256":"deadbeef",
            "licenseFile":"LICENSE.txt"
        }"#).unwrap();
        fs::write(root.join("hero.png"), b"png-bytes").unwrap();
        fs::write(root.join("readme.md"), b"docs").unwrap();
        fs::write(root.join("Brand_Pack.7z.kaelovun.json"), b"{}").unwrap();
        fs::write(root.join(".hidden.png"), b"x").unwrap();
        fs::write(root.join("~$lock.7z"), b"x").unwrap();
        fs::write(root.join("notes.unknown"), b"x").unwrap();
        fs::write(inbox.join("incoming.7z"), b"inbox").unwrap();

        let assets = scan_library_path("root-1", &root).unwrap();
        let names: Vec<&str> = assets.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(names, vec!["hero", "Brand Pack", "readme"]);

        let archive = asset_by_name(&assets, "Brand Pack");
        assert_eq!(archive.archive_format, ArchiveFormat::SevenZip);
        assert_eq!(archive.folder, "Mockups");
        assert!(archive.has_sidecar);
        assert_eq!(archive.contents.len(), 2);
        assert_eq!(archive.crc32_root.as_deref(), Some("ABCD1234"));
        assert_eq!(archive.license_file.as_deref(), Some("LICENSE.txt"));
        assert!(archive.preview_url.is_none());
        assert!(archive.preview_thumb_url.is_none());

        let image = asset_by_name(&assets, "hero");
        assert_eq!(image.archive_format, ArchiveFormat::Image);
        assert_eq!(
            image.preview_url.as_deref(),
            Some(image.archive_path.as_str())
        );
        assert!(image.preview_thumb_url.is_none());
        let doc = asset_by_name(&assets, "readme");
        assert_eq!(doc.archive_format, ArchiveFormat::Document);
        assert!(doc.preview_url.is_none());

        let remerged = merge_scanned_asset(
            &Asset {
                tags: vec!["client".into()],
                rating: 5,
                favorite: true,
                notes: "keep me".into(),
                preview_url: Some("data:image/svg+xml;charset=utf-8,legacy".into()),
                ..archive.clone()
            },
            archive.clone(),
        );
        assert_eq!(remerged.id, archive.id);
        assert_eq!(remerged.tags, vec!["client".to_string()]);
        assert_eq!(remerged.rating, 5);
        assert!(remerged.favorite);
        assert_eq!(remerged.notes, "keep me");
        assert!(remerged.preview_url.is_none());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn pairs_kaelovun_previews_and_thumbnails_without_indexing_companions() {
        let root = temp_root("pairing");
        for name in [
            "Pack.7z",
            "Pack.avif",
            "Pack.thumb.avif",
            "Pack.avif.kaelovun.json",
            "Pack.png",
            "Only.rar",
            "Only.thumb.avif",
            "Plain.zip",
        ] {
            fs::write(root.join(name), b"x").unwrap();
        }

        let assets = scan_library_path("root-pair", &root).unwrap();
        let names: Vec<&str> = assets.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(names, vec!["Only", "Pack", "Plain"]);

        let pack = asset_by_name(&assets, "Pack");
        assert_eq!(pack.archive_format, ArchiveFormat::SevenZip);
        assert!(pack.preview_url.as_deref().unwrap().ends_with("Pack.avif"));
        assert!(pack
            .preview_thumb_url
            .as_deref()
            .unwrap()
            .ends_with("Pack.thumb.avif"));

        let only = asset_by_name(&assets, "Only");
        assert_eq!(only.archive_format, ArchiveFormat::Rar);
        assert!(only
            .preview_url
            .as_deref()
            .unwrap()
            .ends_with("Only.thumb.avif"));
        assert_eq!(only.preview_url, only.preview_thumb_url);

        let plain = asset_by_name(&assets, "Plain");
        assert!(plain.preview_url.is_none());
        assert!(plain.preview_thumb_url.is_none());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn pairs_design_primaries_and_indexes_standalone_rasters() {
        let root = temp_root("design");
        let mockups = root.join("Mockups");
        fs::create_dir_all(&mockups).unwrap();
        for name in [
            "Logo.psd",
            "Logo.avif",
            "Logo.thumb.avif",
            "Logo.png",
            "hero.png",
            "hero.thumb.avif",
            "wide.webp",
            "lonely.thumb.avif",
            "vector.svg",
        ] {
            fs::write(root.join(name), b"x").unwrap();
        }
        fs::write(mockups.join("Poster.ai"), b"x").unwrap();
        fs::write(mockups.join("Poster.jpg"), b"x").unwrap();

        let assets = scan_library_path("root-design", &root).unwrap();
        let names: Vec<&str> = assets.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(names, vec!["hero", "Logo", "Poster", "vector", "wide"]);

        let logo = asset_by_name(&assets, "Logo");
        assert_eq!(logo.archive_format, ArchiveFormat::Image);
        assert!(logo.preview_url.as_deref().unwrap().ends_with("Logo.avif"));
        assert!(logo
            .preview_thumb_url
            .as_deref()
            .unwrap()
            .ends_with("Logo.thumb.avif"));

        let hero = asset_by_name(&assets, "hero");
        assert_eq!(hero.preview_url.as_deref(), Some(hero.archive_path.as_str()));
        assert!(hero
            .preview_thumb_url
            .as_deref()
            .unwrap()
            .ends_with("hero.thumb.avif"));

        let wide = asset_by_name(&assets, "wide");
        assert_eq!(wide.preview_url.as_deref(), Some(wide.archive_path.as_str()));
        assert!(wide.preview_thumb_url.is_none());

        let vector = asset_by_name(&assets, "vector");
        assert_eq!(vector.preview_url.as_deref(), Some(vector.archive_path.as_str()));

        let poster = asset_by_name(&assets, "Poster");
        assert_eq!(poster.folder, "Mockups");
        assert!(poster.preview_url.as_deref().unwrap().ends_with("Poster.jpg"));
        assert!(poster.preview_thumb_url.is_none());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn dedupes_formats_split_volumes_and_ignores_unfinished_outputs() {
        let root = temp_root("dedupe");
        for name in [
            "p.rar",
            "p.7z",
            "s.part1.rar",
            "s.part2.rar",
            "n.7z.001",
            "n.7z.002",
            "partial.kaelovun-part.7z",
            "partial.kaelovun-part.avif",
        ] {
            fs::write(root.join(name), b"x").unwrap();
        }
        let now = SystemTime::now();
        File::options()
            .write(true)
            .open(root.join("p.rar"))
            .unwrap()
            .set_modified(now - Duration::from_secs(3600))
            .unwrap();
        File::options()
            .write(true)
            .open(root.join("p.7z"))
            .unwrap()
            .set_modified(now)
            .unwrap();

        let assets = scan_library_path("root-dedupe", &root).unwrap();
        let names: Vec<&str> = assets.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(names, vec!["n", "p", "s"]);
        assert_eq!(asset_by_name(&assets, "p").archive_format, ArchiveFormat::SevenZip);
        assert_eq!(asset_by_name(&assets, "s").archive_format, ArchiveFormat::Rar);
        assert_eq!(asset_by_name(&assets, "n").archive_format, ArchiveFormat::SevenZip);
        assert!(asset_by_name(&assets, "s")
            .archive_path
            .ends_with("s.part1.rar"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn same_name_in_different_folders_pairs_independently() {
        let root = temp_root("folders");
        let fonts = root.join("fonts");
        let mockups = root.join("mockups");
        fs::create_dir_all(&fonts).unwrap();
        fs::create_dir_all(&mockups).unwrap();
        for name in ["Logo.rar", "Logo.avif", "Logo.thumb.avif"] {
            fs::write(fonts.join(name), b"x").unwrap();
        }
        for name in ["Logo.7z", "Logo.png"] {
            fs::write(mockups.join(name), b"x").unwrap();
        }

        let assets = scan_library_path("root-folders", &root).unwrap();
        let logos: Vec<&Asset> = assets.iter().filter(|a| a.name == "Logo").collect();
        assert_eq!(logos.len(), 2);
        let font_logo = logos
            .iter()
            .find(|a| a.archive_format == ArchiveFormat::Rar)
            .unwrap();
        let mockup_logo = logos
            .iter()
            .find(|a| a.archive_format == ArchiveFormat::SevenZip)
            .unwrap();
        assert!(font_logo
            .preview_url
            .as_deref()
            .unwrap()
            .replace('\\', "/")
            .ends_with("fonts/Logo.avif"));
        assert!(font_logo
            .preview_thumb_url
            .as_deref()
            .unwrap()
            .replace('\\', "/")
            .ends_with("fonts/Logo.thumb.avif"));
        assert!(mockup_logo
            .preview_url
            .as_deref()
            .unwrap()
            .replace('\\', "/")
            .ends_with("mockups/Logo.png"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn scan_rejects_missing_or_non_directory_paths() {
        let root = temp_root("invalid");
        let missing = root.join("nope");
        assert!(scan_library_path("r", &missing).is_err());
        let file = root.join("file.png");
        fs::write(&file, b"x").unwrap();
        assert!(scan_library_path("r", &file).is_err());
        let _ = fs::remove_dir_all(&root);
    }
}
