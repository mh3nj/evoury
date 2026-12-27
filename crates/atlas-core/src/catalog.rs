use crate::models::{ArchiveFormat, Asset, LicenseTier};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap};
use std::sync::OnceLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VersionInfo {
    pub base_name: String,
    pub stack_key: String,
    pub version_label: String,
    pub order: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LicenseSummary {
    pub tier: LicenseTier,
    pub file_name: Option<String>,
    pub allows_commercial: bool,
    pub requires_attribution: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DuplicateKind {
    Exact,
    Overlap,
    SharedFile,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DuplicateRule {
    Prefer7z,
    KeepSmallest,
    KeepNewest,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateGroup {
    pub id: String,
    pub kind: DuplicateKind,
    pub label: String,
    pub asset_ids: Vec<String>,
    pub similarity_pct: u8,
    pub wasted_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutoStackSuggestion {
    pub id: String,
    pub asset_ids: Vec<String>,
    pub reason: String,
    pub confidence_pct: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedFontSummary {
    pub file_name: String,
    pub family_hint: String,
    pub format: String,
    pub asset_ids: Vec<String>,
    pub asset_names: Vec<String>,
    pub has_personal_only: bool,
    pub has_missing_license: bool,
}

/// Stable logical key ignoring archive container extension so RAR -> 7z conversions retain metadata.
pub fn stable_key(folder: &str, name: &str) -> String {
    let clean_name = name
        .trim()
        .trim_end_matches(".7z")
        .trim_end_matches(".zip")
        .trim_end_matches(".rar")
        .trim_end_matches(".tar")
        .to_ascii_lowercase();
    let clean_folder = folder.trim().replace('\\', "/").to_ascii_lowercase();
    format!("{clean_folder}::{clean_name}")
}

/// Extract version stack identity from names like `Forma_Poster_v1`, `Forma_Poster_v2`, `Forma_Poster_final`.
pub fn parse_version_info(name: &str) -> Option<VersionInfo> {
    static RE_FINAL: OnceLock<Regex> = OnceLock::new();
    static RE_NUM: OnceLock<Regex> = OnceLock::new();
    let re_final = RE_FINAL.get_or_init(|| {
        Regex::new(r"(?i)^(.+?)[_\-\s]+(final|master|client[_\-\s]?pick|approved|print)$").unwrap()
    });
    let re_num = RE_NUM.get_or_init(|| {
        Regex::new(r"(?i)^(.+?)[_\-\s]+v(?:er)?(\d+)$").unwrap()
    });

    if let Some(caps) = re_final.captures(name) {
        let base = caps[1].trim().to_string();
        let label = caps[2].to_string();
        return Some(VersionInfo {
            stack_key: format!("auto:{}", base.to_ascii_lowercase()),
            base_name: base,
            version_label: label,
            order: 999,
        });
    }
    if let Some(caps) = re_num.captures(name) {
        let base = caps[1].trim().to_string();
        let num: i32 = caps[2].parse().unwrap_or(0);
        return Some(VersionInfo {
            stack_key: format!("auto:{}", base.to_ascii_lowercase()),
            base_name: base,
            version_label: format!("v{num}"),
            order: num,
        });
    }
    None
}

/// Detect license tier from embedded license filenames and body text.
pub fn get_asset_license_summary(asset: &Asset) -> LicenseSummary {
    let lic_entry = asset.contents.iter().find(|e| {
        if e.is_dir {
            return false;
        }
        let lower = e.path.to_ascii_lowercase();
        lower.contains("license")
            || lower.contains("eula")
            || lower.contains("ofl")
            || lower.contains("copying")
            || lower.contains("rights")
    });

    let file_name = asset
        .license_file
        .clone()
        .or_else(|| lic_entry.map(|e| e.path.clone()));

    let corpus = format!(
        "{} {}",
        file_name.as_deref().unwrap_or(""),
        asset.license_text.as_deref().unwrap_or("")
    )
    .to_ascii_lowercase();

    if file_name.is_none() && asset.license_text.as_deref().unwrap_or("").trim().is_empty() {
        return LicenseSummary {
            tier: LicenseTier::Missing,
            file_name: None,
            allows_commercial: false,
            requires_attribution: false,
        };
    }

    if corpus.contains("personal use only")
        || corpus.contains("personaluse")
        || corpus.contains("non-commercial")
        || corpus.contains("noncommercial")
        || corpus.contains("demo only")
    {
        return LicenseSummary {
            tier: LicenseTier::Personal,
            file_name,
            allows_commercial: false,
            requires_attribution: false,
        };
    }

    if corpus.contains("attribution") || corpus.contains("cc-by") || corpus.contains("credit required") {
        return LicenseSummary {
            tier: LicenseTier::Attribution,
            file_name,
            allows_commercial: true,
            requires_attribution: true,
        };
    }

    if corpus.contains("mit license")
        || corpus.contains("commercial")
        || corpus.contains("ofl")
        || corpus.contains("apache")
        || corpus.contains("sil open font")
        || corpus.contains("cc0")
    {
        return LicenseSummary {
            tier: LicenseTier::Commercial,
            file_name,
            allows_commercial: true,
            requires_attribution: false,
        };
    }

    LicenseSummary {
        tier: LicenseTier::Unknown,
        file_name,
        allows_commercial: false,
        requires_attribution: false,
    }
}

/// Compute automatic smart tags based on archive contents, integrity, and license tier.
pub fn compute_smart_tags(asset: &Asset) -> Vec<String> {
    let mut tags = BTreeSet::new();
    let mut psd_count = 0usize;
    let mut has_fonts = false;
    let mut has_3d = false;
    let mut has_vector = false;

    for entry in &asset.contents {
        if entry.is_dir {
            continue;
        }
        let lower = entry.path.to_ascii_lowercase();
        if lower.ends_with(".psd") || lower.ends_with(".psb") {
            psd_count += 1;
        }
        if lower.ends_with(".ttf")
            || lower.ends_with(".otf")
            || lower.ends_with(".woff")
            || lower.ends_with(".woff2")
        {
            has_fonts = true;
        }
        if lower.ends_with(".glb")
            || lower.ends_with(".gltf")
            || lower.ends_with(".obj")
            || lower.ends_with(".fbx")
            || lower.ends_with(".blend")
        {
            has_3d = true;
        }
        if lower.ends_with(".ai")
            || lower.ends_with(".eps")
            || lower.ends_with(".svg")
            || lower.ends_with(".afdesign")
        {
            has_vector = true;
        }
    }

    if psd_count > 0 {
        tags.insert("Contains PSD".to_string());
    }
    if psd_count >= 2 {
        tags.insert("Multi-PSD".to_string());
    }
    if has_fonts {
        tags.insert("Has Fonts".to_string());
    }
    if has_3d {
        tags.insert("3D Model".to_string());
    }
    if has_vector {
        tags.insert("Vector".to_string());
    }
    if asset.is_split_volume {
        tags.insert("Split Archive".to_string());
    }
    if !asset.has_sidecar {
        tags.insert("Missing Sidecar".to_string());
    }
    match asset.integrity_status {
        crate::models::IntegrityStatus::Verified => {}
        _ => {
            tags.insert("Needs Verification".to_string());
        }
    }
    match get_asset_license_summary(asset).tier {
        LicenseTier::Commercial => {
            tags.insert("Commercial OK".to_string());
        }
        LicenseTier::Attribution => {
            tags.insert("Attribution".to_string());
        }
        LicenseTier::Personal => {
            tags.insert("Personal Only".to_string());
        }
        LicenseTier::Missing => {
            tags.insert("Missing License".to_string());
        }
        LicenseTier::Unknown => {
            tags.insert("License Review".to_string());
        }
    }

    tags.into_iter().collect()
}

/// Bitwise Hamming distance between two hex-encoded perceptual hashes (pHash).
pub fn hamming_distance_hex(a: &str, b: &str) -> u32 {
    let a_clean = a.trim().to_ascii_lowercase();
    let b_clean = b.trim().to_ascii_lowercase();
    let len = a_clean.len().min(b_clean.len());
    if len == 0 {
        return 64;
    }
    let mut dist = 0u32;
    for (ca, cb) in a_clean.bytes().zip(b_clean.bytes()).take(len) {
        let va = hex_nibble(ca);
        let vb = hex_nibble(cb);
        dist += (va ^ vb).count_ones();
    }
    dist + ((a_clean.len().max(b_clean.len()) - len) as u32) * 4
}

fn hex_nibble(b: u8) -> u8 {
    match b {
        b'0'..=b'9' => b - b'0',
        b'a'..=b'f' => b - b'a' + 10,
        _ => 0,
    }
}

/// Format byte sizes in binary/decimal friendly units.
pub fn format_bytes(bytes: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = KB * 1024.0;
    const GB: f64 = MB * 1024.0;
    let b = bytes as f64;
    if b >= GB {
        format!("{:.2} GB", b / GB)
    } else if b >= MB {
        format!("{:.0} MB", b / MB)
    } else if b >= KB {
        format!("{:.0} KB", b / KB)
    } else {
        format!("{bytes} B")
    }
}

/// Detect exact CRC duplicates, high-overlap archives, and shared files.
pub fn detect_duplicates(assets: &[Asset]) -> Vec<DuplicateGroup> {
    let live: Vec<&Asset> = assets.iter().filter(|a| !a.trashed).collect();
    let mut groups = Vec::new();

    // 1. Exact duplicates by root CRC32 fingerprint
    let mut by_crc: HashMap<String, Vec<&Asset>> = HashMap::new();
    for asset in &live {
        if let Some(crc) = &asset.crc32_root {
            if !crc.is_empty() {
                by_crc.entry(crc.to_ascii_lowercase()).or_default().push(asset);
            }
        }
    }
    for (crc, list) in by_crc {
        if list.len() > 1 {
            let min_size = list.iter().map(|a| a.size_bytes).min().unwrap_or(0);
            let total: u64 = list.iter().map(|a| a.size_bytes).sum();
            groups.push(DuplicateGroup {
                id: format!("exact-{crc}"),
                kind: DuplicateKind::Exact,
                label: list[0].name.clone(),
                asset_ids: list.iter().map(|a| a.id.clone()).collect(),
                similarity_pct: 100,
                wasted_bytes: total.saturating_sub(min_size),
            });
        }
    }

    // 2. Content overlap across pairs using embedded entry CRC/name sets
    let mut seen_pairs: BTreeSet<(String, String)> = BTreeSet::new();
    for i in 0..live.len() {
        for j in (i + 1)..live.len() {
            let a = live[i];
            let b = live[j];
            if a.crc32_root.is_some() && a.crc32_root == b.crc32_root {
                continue;
            }
            let set_a: BTreeSet<String> = a
                .contents
                .iter()
                .filter(|e| !e.is_dir)
                .map(|e| e.crc32.clone().unwrap_or_else(|| e.path.to_ascii_lowercase()))
                .collect();
            let set_b: BTreeSet<String> = b
                .contents
                .iter()
                .filter(|e| !e.is_dir)
                .map(|e| e.crc32.clone().unwrap_or_else(|| e.path.to_ascii_lowercase()))
                .collect();
            if set_a.is_empty() || set_b.is_empty() {
                continue;
            }
            let inter = set_a.intersection(&set_b).count();
            let union = set_a.union(&set_b).count();
            let pct = ((inter as f64 / union as f64) * 100.0).round() as u8;
            if pct >= 60 {
                let pair = if a.id < b.id {
                    (a.id.clone(), b.id.clone())
                } else {
                    (b.id.clone(), a.id.clone())
                };
                if seen_pairs.insert(pair) {
                    groups.push(DuplicateGroup {
                        id: format!("overlap-{}-{}", a.id, b.id),
                        kind: DuplicateKind::Overlap,
                        label: format!("{} & {}", a.name, b.name),
                        asset_ids: vec![a.id.clone(), b.id.clone()],
                        similarity_pct: pct,
                        wasted_bytes: a.size_bytes.min(b.size_bytes),
                    });
                }
            }
        }
    }

    groups
}

/// Resolve a duplicate group by choosing a keeper, merging metadata, and marking others trashed.
pub fn resolve_duplicate_group(
    assets: &mut [Asset],
    group_asset_ids: &[String],
    rule: DuplicateRule,
    merge_metadata: bool,
) -> Option<String> {
    let indices: Vec<usize> = assets
        .iter()
        .enumerate()
        .filter(|(_, a)| group_asset_ids.contains(&a.id))
        .map(|(idx, _)| idx)
        .collect();
    if indices.len() < 2 {
        return None;
    }

    let keeper_idx = match rule {
        DuplicateRule::Prefer7z => *indices
            .iter()
            .min_by_key(|&&i| {
                let fmt_rank = match assets[i].archive_format {
                    ArchiveFormat::SevenZip => 0,
                    ArchiveFormat::Zip => 1,
                    ArchiveFormat::Tar => 2,
                    ArchiveFormat::Rar => 3,
                    ArchiveFormat::Dir => 4,
                    _ => 5,
                };
                (fmt_rank, assets[i].size_bytes)
            })
            .unwrap(),
        DuplicateRule::KeepSmallest => *indices
            .iter()
            .min_by_key(|&&i| assets[i].size_bytes)
            .unwrap(),
        DuplicateRule::KeepNewest => *indices
            .iter()
            .max_by(|&&i, &&j| assets[i].modified_at.cmp(&assets[j].modified_at))
            .unwrap(),
    };

    if merge_metadata {
        let mut merged_tags: BTreeSet<String> = assets[keeper_idx].tags.iter().cloned().collect();
        let mut merged_cols: BTreeSet<String> = assets[keeper_idx].collection_ids.iter().cloned().collect();
        let mut merged_projs: BTreeSet<String> = assets[keeper_idx].project_ids.iter().cloned().collect();
        let mut max_rating = assets[keeper_idx].rating;
        let mut any_fav = assets[keeper_idx].favorite;
        let mut merged_notes = assets[keeper_idx].notes.clone();

        for &idx in &indices {
            if idx == keeper_idx {
                continue;
            }
            for t in &assets[idx].tags {
                merged_tags.insert(t.clone());
            }
            for c in &assets[idx].collection_ids {
                merged_cols.insert(c.clone());
            }
            for p in &assets[idx].project_ids {
                merged_projs.insert(p.clone());
            }
            max_rating = max_rating.max(assets[idx].rating);
            any_fav |= assets[idx].favorite;
            if !assets[idx].notes.trim().is_empty() && !merged_notes.contains(assets[idx].notes.trim()) {
                if !merged_notes.is_empty() {
                    merged_notes.push('\n');
                }
                merged_notes.push_str(assets[idx].notes.trim());
            }
        }

        let keeper = &mut assets[keeper_idx];
        keeper.tags = merged_tags.into_iter().collect();
        keeper.collection_ids = merged_cols.into_iter().collect();
        keeper.project_ids = merged_projs.into_iter().collect();
        keeper.rating = max_rating;
        keeper.favorite = any_fav;
        keeper.notes = merged_notes;
    }

    let keeper_id = assets[keeper_idx].id.clone();
    let now = chrono::Utc::now().to_rfc3339();
    for &idx in &indices {
        if idx != keeper_idx {
            assets[idx].trashed = true;
            assets[idx].trashed_at = Some(now.clone());
        }
    }
    Some(keeper_id)
}

/// Suggest unstacked cards that share exact CRC32 or close perceptual hash (pHash).
pub fn find_auto_stack_suggestions(
    assets: &[Asset],
    dismissed_ids: &BTreeSet<String>,
) -> Vec<AutoStackSuggestion> {
    let live: Vec<&Asset> = assets.iter().filter(|a| !a.trashed).collect();
    let mut out = Vec::new();
    for i in 0..live.len() {
        for j in (i + 1)..live.len() {
            let a = live[i];
            let b = live[j];
            if a.stack_key.is_some() && a.stack_key == b.stack_key {
                continue;
            }
            let pair_id = if a.id < b.id {
                format!("{}__{}", a.id, b.id)
            } else {
                format!("{}__{}", b.id, a.id)
            };
            if dismissed_ids.contains(&pair_id) {
                continue;
            }
            if a.crc32_root.is_some() && a.crc32_root == b.crc32_root {
                out.push(AutoStackSuggestion {
                    id: pair_id,
                    asset_ids: vec![a.id.clone(), b.id.clone()],
                    reason: "same_crc".to_string(),
                    confidence_pct: 100,
                });
                continue;
            }
            if let (Some(pa), Some(pb)) = (&a.phash, &b.phash) {
                let dist = hamming_distance_hex(pa, pb);
                if dist <= 10 {
                    let conf = ((64.0 - dist as f64) / 64.0 * 100.0).round() as u8;
                    out.push(AutoStackSuggestion {
                        id: pair_id,
                        asset_ids: vec![a.id.clone(), b.id.clone()],
                        reason: "phash_match".to_string(),
                        confidence_pct: conf,
                    });
                }
            }
        }
    }
    out
}

/// Aggregate embedded font files across all live packages.
pub fn extract_embedded_fonts(assets: &[Asset]) -> Vec<EmbeddedFontSummary> {
    let mut map: HashMap<String, EmbeddedFontSummary> = HashMap::new();
    for asset in assets.iter().filter(|a| !a.trashed) {
        let lic = get_asset_license_summary(asset);
        for entry in &asset.contents {
            if entry.is_dir {
                continue;
            }
            let lower = entry.path.to_ascii_lowercase();
            let ext = if lower.ends_with(".woff2") {
                "woff2"
            } else if lower.ends_with(".woff") {
                "woff"
            } else if lower.ends_with(".otf") {
                "otf"
            } else if lower.ends_with(".ttf") {
                "ttf"
            } else {
                continue;
            };
            let file_name = entry
                .path
                .rsplit(['/', '\\'])
                .next()
                .unwrap_or(&entry.path)
                .to_string();
            let family_hint = file_name
                .trim_end_matches(&format!(".{ext}"))
                .split(['-', '_'])
                .next()
                .unwrap_or(&file_name)
                .to_string();
            let key = file_name.to_ascii_lowercase();
            let item = map.entry(key).or_insert_with(|| EmbeddedFontSummary {
                file_name: file_name.clone(),
                family_hint,
                format: ext.to_ascii_uppercase(),
                asset_ids: Vec::new(),
                asset_names: Vec::new(),
                has_personal_only: false,
                has_missing_license: false,
            });
            if !item.asset_ids.contains(&asset.id) {
                item.asset_ids.push(asset.id.clone());
                item.asset_names.push(asset.name.clone());
            }
            if lic.tier == LicenseTier::Personal {
                item.has_personal_only = true;
            }
            if lic.tier == LicenseTier::Missing {
                item.has_missing_license = true;
            }
        }
    }
    let mut out: Vec<EmbeddedFontSummary> = map.into_values().collect();
    out.sort_by(|a, b| a.file_name.to_ascii_lowercase().cmp(&b.file_name.to_ascii_lowercase()));
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{ArchiveEntry, IntegrityStatus};

    fn sample_asset(id: &str, name: &str, fmt: ArchiveFormat, size: u64, crc: Option<&str>) -> Asset {
        Asset {
            id: id.into(),
            name: name.into(),
            folder: "Mockups".into(),
            archive_path: format!("D:/Vault/{name}.{}", fmt.as_str()),
            archive_format: fmt,
            size_bytes: size,
            preview_url: None,
            preview_thumb_url: None,
            tags: vec!["editorial".into()],
            smart_tags: vec![],
            rating: 4,
            favorite: false,
            notes: String::new(),
            library_id: "lib-1".into(),
            collection_ids: vec![],
            project_ids: vec![],
            contents: vec![ArchiveEntry {
                path: "Fonts/Inter-Regular.ttf".into(),
                size_bytes: 120_000,
                compressed_bytes: Some(72_000),
                is_dir: false,
                category: "font".into(),
                crc32: Some("AABBCCDD".into()),
            }],
            integrity_status: IntegrityStatus::Verified,
            last_verified_at: None,
            sidecar_path: None,
            has_sidecar: true,
            is_split_volume: false,
            dominant_colors: vec!["#C8BAA3".into()],
            phash: Some("f0f0f0f0f0f0f0f0".into()),
            crc32_root: crc.map(str::to_string),
            sha256: None,
            stack_key: None,
            stack_label: None,
            slide_label: None,
            version_order: 0,
            license_text: Some("Royalty-free commercial use permitted".into()),
            license_file: Some("LICENSE.txt".into()),
            trashed: false,
            trashed_at: None,
            created_at: "2026-12-01T00:00:00Z".into(),
            modified_at: "2026-12-01T00:00:00Z".into(),
            history: vec![],
        }
    }

    #[test]
    fn stable_key_ignores_container_extension() {
        assert_eq!(
            stable_key("Mockups\\Packaging", "Box.rar"),
            stable_key("mockups/packaging", "Box.7z")
        );
    }

    #[test]
    fn version_parser_groups_numbered_and_final() {
        let v1 = parse_version_info("Forma_Poster_v1").unwrap();
        let v2 = parse_version_info("Forma_Poster_v2").unwrap();
        let fin = parse_version_info("Forma_Poster_final").unwrap();
        assert_eq!(v1.stack_key, v2.stack_key);
        assert_eq!(v2.stack_key, fin.stack_key);
        assert!(v1.order < v2.order && v2.order < fin.order);
    }

    #[test]
    fn duplicate_resolver_prefers_7z_and_merges_tags() {
        let mut a = sample_asset("1", "Pack", ArchiveFormat::Rar, 200, Some("DEAD1234"));
        a.tags.push("unique-rar".into());
        let b = sample_asset("2", "Pack_7z", ArchiveFormat::SevenZip, 150, Some("DEAD1234"));
        let mut list = vec![a, b];
        let groups = detect_duplicates(&list);
        assert_eq!(groups.len(), 1);
        assert_eq!(groups[0].kind, DuplicateKind::Exact);
        let keeper = resolve_duplicate_group(&mut list, &groups[0].asset_ids, DuplicateRule::Prefer7z, true);
        assert_eq!(keeper.as_deref(), Some("2"));
        assert!(list[0].trashed);
        assert!(!list[1].trashed);
        assert!(list[1].tags.contains(&"unique-rar".to_string()));
    }

    #[test]
    fn hamming_distance_matches_expected_bits() {
        assert_eq!(hamming_distance_hex("0000", "0000"), 0);
        assert_eq!(hamming_distance_hex("0000", "000f"), 4);
    }
}
