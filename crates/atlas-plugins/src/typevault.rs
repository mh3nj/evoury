//! TypeVault: Native Rust OpenType / TrueType SFNT binary font parser & conflict auditor.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::{extract_embedded_fonts, Asset, EVOURY_VERSION};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub fn manifest() -> PluginManifest {
    PluginManifest {
        id: "typevault".into(),
        name: "TypeVault".into(),
        version: EVOURY_VERSION.into(),
        description: "OpenType/Variable font binary SFNT parser (tables, axes, glyphs, weights) and cross-project licensing conflict auditor.".into(),
        kind: PluginKind::NativeRust,
        protocol_version: "native-v1".into(),
        default_executable: Some("typevault-cli".into()),
        capabilities: vec!["sfnt_parse".into(), "variable_axes".into(), "conflict_audit".into(), "temp_activate_plan".into()],
        supported_modes: vec!["inspect_font".into(), "health".into()],
        enabled_by_default: true,
        writes_sidecar_default: false,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VariableAxis {
    pub tag: String,
    pub min: f32,
    pub default_val: f32,
    pub max: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FontMetadata {
    pub sfnt_flavor: String,
    pub num_tables: u16,
    pub tables: Vec<String>,
    pub family: Option<String>,
    pub subfamily: Option<String>,
    pub is_variable: bool,
    pub axes: Vec<VariableAxis>,
    pub glyph_count: Option<u16>,
    pub weight_class: Option<u16>,
}

fn read_u16_be(bytes: &[u8], off: usize) -> Option<u16> {
    bytes.get(off..off + 2).map(|s| u16::from_be_bytes([s[0], s[1]]))
}

fn read_u32_be(bytes: &[u8], off: usize) -> Option<u32> {
    bytes.get(off..off + 4).map(|s| u32::from_be_bytes([s[0], s[1], s[2], s[3]]))
}

fn read_fixed_16_16(bytes: &[u8], off: usize) -> Option<f32> {
    bytes.get(off..off + 4).map(|s| {
        let raw = i32::from_be_bytes([s[0], s[1], s[2], s[3]]);
        raw as f32 / 65536.0
    })
}

pub fn parse_sfnt_font(bytes: &[u8]) -> Option<FontMetadata> {
    if bytes.len() < 12 {
        return None;
    }
    let flavor_raw = read_u32_be(bytes, 0)?;
    let sfnt_flavor = match flavor_raw {
        0x00010000 => "TrueType (TTF)",
        0x4F54544F => "OpenType CFF (OTF)",
        0x74727565 => "Apple TrueType",
        _ => return None,
    }
    .to_string();

    let num_tables = read_u16_be(bytes, 4)?;
    let mut table_map: BTreeMap<String, (usize, usize)> = BTreeMap::new();
    for i in 0..(num_tables as usize) {
        let rec = 12 + i * 16;
        let tag_bytes = bytes.get(rec..rec + 4)?;
        let tag = String::from_utf8_lossy(tag_bytes).to_string();
        let offset = read_u32_be(bytes, rec + 8)? as usize;
        let length = read_u32_be(bytes, rec + 12)? as usize;
        table_map.insert(tag, (offset, length));
    }

    let glyph_count = table_map
        .get("maxp")
        .and_then(|(off, _)| read_u16_be(bytes, *off + 4));

    let weight_class = table_map
        .get("OS/2")
        .and_then(|(off, _)| read_u16_be(bytes, *off + 4));

    let mut axes = Vec::new();
    if let Some((fvar_off, _)) = table_map.get("fvar") {
        if let (Some(axes_off), Some(axis_count), Some(axis_size)) = (
            read_u16_be(bytes, *fvar_off + 4),
            read_u16_be(bytes, *fvar_off + 8),
            read_u16_be(bytes, *fvar_off + 10),
        ) {
            for a in 0..(axis_count as usize) {
                let ptr = *fvar_off + axes_off as usize + a * axis_size as usize;
                if let (Some(tag_b), Some(min), Some(def), Some(max)) = (
                    bytes.get(ptr..ptr + 4),
                    read_fixed_16_16(bytes, ptr + 4),
                    read_fixed_16_16(bytes, ptr + 8),
                    read_fixed_16_16(bytes, ptr + 12),
                ) {
                    axes.push(VariableAxis {
                        tag: String::from_utf8_lossy(tag_b).to_string(),
                        min,
                        default_val: def,
                        max,
                    });
                }
            }
        }
    }

    let mut family = None;
    let mut subfamily = None;
    if let Some((name_off, _)) = table_map.get("name") {
        if let (Some(count), Some(str_off)) = (
            read_u16_be(bytes, *name_off + 2),
            read_u16_be(bytes, *name_off + 4),
        ) {
            for r in 0..(count as usize) {
                let rec = *name_off + 6 + r * 12;
                let Some(platform_id) = read_u16_be(bytes, rec) else { break };
                let Some(name_id) = read_u16_be(bytes, rec + 6) else { break };
                let Some(len) = read_u16_be(bytes, rec + 8) else { break };
                let Some(off) = read_u16_be(bytes, rec + 10) else { break };
                let start = *name_off + str_off as usize + off as usize;
                let Some(slice) = bytes.get(start..start + len as usize) else { continue };
                let decoded = if platform_id == 3 {
                    let units: Vec<u16> = slice
                        .chunks_exact(2)
                        .map(|c| u16::from_be_bytes([c[0], c[1]]))
                        .collect();
                    String::from_utf16_lossy(&units)
                } else {
                    String::from_utf8_lossy(slice).to_string()
                };
                if name_id == 1 && family.is_none() {
                    family = Some(decoded);
                } else if name_id == 2 && subfamily.is_none() {
                    subfamily = Some(decoded);
                }
            }
        }
    }

    let is_variable = table_map.contains_key("fvar");
    let tables: Vec<String> = table_map.keys().cloned().collect();

    Some(FontMetadata {
        sfnt_flavor,
        num_tables,
        tables,
        family,
        subfamily,
        is_variable,
        axes,
        glyph_count,
        weight_class,
    })
}

pub fn audit_font_conflicts(assets: &[Asset]) -> Vec<serde_json::Value> {
    extract_embedded_fonts(assets)
        .into_iter()
        .map(|f| {
            let (status, reason) = if f.has_personal_only {
                ("blocked", "Bundled inside a Personal-Only package, requires commercial upgrade.")
            } else if f.has_missing_license {
                ("review", "At least one package embedding this font has no verified license document.")
            } else {
                ("cleared", "Commercial / OFL clearance confirmed across all referencing packages.")
            };
            serde_json::json!({
                "fileName": f.file_name,
                "familyHint": f.family_hint,
                "format": f.format,
                "packageCount": f.asset_ids.len(),
                "status": status,
                "reason": reason,
            })
        })
        .collect()
}

pub struct TypeVaultPlugin;

#[async_trait]
impl EvouryPlugin for TypeVaultPlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        Ok(vec![HealthCheck {
            name: "TypeVault SFNT Engine".into(),
            ok: true,
            detail: "OpenType/TrueType binary table & variable axis parser ready".into(),
        }])
    }

    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError> {
        match req.mode.as_str() {
            "health" => Ok(serde_json::to_value(self.health().await?)?),
            "inspect_font" => {
                let path = req
                    .inputs
                    .first()
                    .ok_or_else(|| PluginError::InvalidPath("Missing font path".into()))?;
                let bytes = std::fs::read(path)?;
                let meta = parse_sfnt_font(&bytes)
                    .ok_or_else(|| PluginError::InvalidPath("Not a valid TTF/OTF SFNT binary".into()))?;
                Ok(serde_json::to_value(meta)?)
            }
            other => Err(PluginError::UnsupportedMode(other.to_string())),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_synthetic_otf_header() {
        let mut buf = Vec::new();
        buf.extend_from_slice(&0x4F54544Fu32.to_be_bytes()); // OTTO
        buf.extend_from_slice(&1u16.to_be_bytes()); // 1 table
        buf.extend_from_slice(&[0u8; 6]);
        buf.extend_from_slice(b"maxp");
        buf.extend_from_slice(&0u32.to_be_bytes()); // checksum
        buf.extend_from_slice(&28u32.to_be_bytes()); // offset
        buf.extend_from_slice(&6u32.to_be_bytes()); // length
        buf.extend_from_slice(&0x00010000u32.to_be_bytes()); // maxp version
        buf.extend_from_slice(&420u16.to_be_bytes()); // numGlyphs
        let meta = parse_sfnt_font(&buf).unwrap();
        assert_eq!(meta.sfnt_flavor, "OpenType CFF (OTF)");
        assert_eq!(meta.glyph_count, Some(420));
    }
}
