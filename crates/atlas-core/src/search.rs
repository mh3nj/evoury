use crate::catalog::{get_asset_license_summary, parse_version_info};
use crate::models::{ArchiveFormat, Asset, IntegrityStatus, LicenseTier};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ParsedQuery {
    pub terms: Vec<String>,
    pub extensions: Vec<String>,
    pub has_flags: Vec<String>,
    pub license_filter: Option<LicenseTier>,
    pub integrity_filter: Option<IntegrityStatus>,
    pub min_rating: Option<u8>,
    pub tag_filters: Vec<String>,
}

/// Parse power-user search operators: `ext:psd`, `has:fonts`, `license:commercial`, `rating>=4`, `tag:poster`.
pub fn parse_query(raw: &str) -> ParsedQuery {
    let mut parsed = ParsedQuery::default();
    for token in raw.split_whitespace() {
        let lower = token.to_ascii_lowercase();
        if let Some(ext) = lower.strip_prefix("ext:") {
            if !ext.is_empty() {
                parsed.extensions.push(ext.trim_start_matches('.').to_string());
            }
        } else if let Some(flag) = lower.strip_prefix("has:") {
            if !flag.is_empty() {
                parsed.has_flags.push(flag.to_string());
            }
        } else if let Some(lic) = lower.strip_prefix("license:") {
            parsed.license_filter = match lic {
                "commercial" => Some(LicenseTier::Commercial),
                "attribution" => Some(LicenseTier::Attribution),
                "personal" => Some(LicenseTier::Personal),
                "missing" => Some(LicenseTier::Missing),
                "unknown" => Some(LicenseTier::Unknown),
                _ => None,
            };
        } else if let Some(int_str) = lower.strip_prefix("integrity:") {
            parsed.integrity_filter = Some(IntegrityStatus::from_str_lossy(int_str));
        } else if let Some(r) = lower.strip_prefix("rating>=") {
            parsed.min_rating = r.parse::<u8>().ok();
        } else if let Some(t) = lower.strip_prefix("tag:") {
            if !t.is_empty() {
                parsed.tag_filters.push(t.to_string());
            }
        } else {
            parsed.terms.push(lower);
        }
    }
    parsed
}

pub fn matches_query(asset: &Asset, query: &ParsedQuery) -> bool {
    if let Some(min_r) = query.min_rating {
        if asset.rating < min_r {
            return false;
        }
    }
    if let Some(int_f) = query.integrity_filter {
        if asset.integrity_status != int_f {
            return false;
        }
    }
    if let Some(lic_f) = query.license_filter {
        if get_asset_license_summary(asset).tier != lic_f {
            return false;
        }
    }
    for ext in &query.extensions {
        let fmt_match = asset.archive_format.as_str() == ext.as_str()
            || (ext == "7z" && asset.archive_format == ArchiveFormat::SevenZip);
        let entry_match = asset
            .contents
            .iter()
            .any(|e| !e.is_dir && e.path.to_ascii_lowercase().ends_with(&format!(".{ext}")));
        if !fmt_match && !entry_match {
            return false;
        }
    }
    for flag in &query.has_flags {
        let ok = match flag.as_str() {
            "fonts" | "font" => asset.contents.iter().any(|e| {
                let l = e.path.to_ascii_lowercase();
                l.ends_with(".ttf") || l.ends_with(".otf") || l.ends_with(".woff") || l.ends_with(".woff2")
            }),
            "psd" => asset
                .contents
                .iter()
                .any(|e| e.path.to_ascii_lowercase().ends_with(".psd") || e.path.to_ascii_lowercase().ends_with(".psb")),
            "3d" => asset.contents.iter().any(|e| {
                let l = e.path.to_ascii_lowercase();
                l.ends_with(".glb") || l.ends_with(".obj") || l.ends_with(".fbx") || l.ends_with(".blend")
            }),
            "sidecar" => asset.has_sidecar,
            "stack" => asset.stack_key.is_some() || parse_version_info(&asset.name).is_some(),
            _ => true,
        };
        if !ok {
            return false;
        }
    }
    for tag in &query.tag_filters {
        let matched = asset
            .tags
            .iter()
            .chain(asset.smart_tags.iter())
            .any(|t| t.to_ascii_lowercase().contains(tag));
        if !matched {
            return false;
        }
    }
    if !query.terms.is_empty() {
        let mut hay = String::with_capacity(512);
        hay.push_str(&asset.name.to_ascii_lowercase());
        hay.push(' ');
        hay.push_str(&asset.folder.to_ascii_lowercase());
        hay.push(' ');
        hay.push_str(&asset.notes.to_ascii_lowercase());
        hay.push(' ');
        for t in asset.tags.iter().chain(asset.smart_tags.iter()) {
            hay.push_str(&t.to_ascii_lowercase());
            hay.push(' ');
        }
        for e in &asset.contents {
            hay.push_str(&e.path.to_ascii_lowercase());
            hay.push(' ');
        }
        for term in &query.terms {
            if !hay.contains(term) {
                return false;
            }
        }
    }
    true
}

pub fn search_assets<'a>(assets: &'a [Asset], raw_query: &str, include_trashed: bool) -> Vec<&'a Asset> {
    let parsed = parse_query(raw_query);
    assets
        .iter()
        .filter(|a| include_trashed || !a.trashed)
        .filter(|a| matches_query(a, &parsed))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_compound_operators() {
        let q = parse_query("editorial ext:psd has:fonts license:commercial rating>=4");
        assert_eq!(q.terms, vec!["editorial"]);
        assert_eq!(q.extensions, vec!["psd"]);
        assert_eq!(q.has_flags, vec!["fonts"]);
        assert_eq!(q.license_filter, Some(LicenseTier::Commercial));
        assert_eq!(q.min_rating, Some(4));
    }
}
