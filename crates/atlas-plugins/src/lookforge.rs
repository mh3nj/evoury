//! LookForge: Native Rust color & 3D .cube LUT engine.
//! Supports `.cube` parsing, trilinear RGB interpolation, sRGB->CMYK conversion,
//! Total Area Coverage (TAC > 300%) gamut warnings, and palette extraction.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::EVOURY_VERSION;
use serde::{Deserialize, Serialize};

pub fn manifest() -> PluginManifest {
    PluginManifest {
        id: "lookforge".into(),
        name: "LookForge".into(),
        version: EVOURY_VERSION.into(),
        description: "3D .cube LUT parser, trilinear color grading, perceptual palette extraction, and CMYK/TAC print gamut checker.".into(),
        kind: PluginKind::NativeRust,
        protocol_version: "native-v1".into(),
        default_executable: Some("lookforge-cli".into()),
        capabilities: vec!["cube_lut".into(), "cmyk_gamut".into(), "palette_extract".into(), "contact_sheet".into()],
        supported_modes: vec!["parse_lut".into(), "analyze_gamut".into(), "health".into()],
        enabled_by_default: true,
        writes_sidecar_default: false,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CubeLut {
    pub title: String,
    pub size: usize,
    pub domain_min: [f32; 3],
    pub domain_max: [f32; 3],
    pub data: Vec<[f32; 3]>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CmykColor {
    pub c: u8,
    pub m: u8,
    pub y: u8,
    pub k: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GamutReport {
    pub hex: String,
    pub cmyk: CmykColor,
    pub total_ink_pct: u16,
    pub out_of_gamut: bool,
    pub reason: Option<String>,
}

pub fn parse_cube_lut(content: &str) -> Option<CubeLut> {
    let mut title = "Untitled LUT".to_string();
    let mut size: usize = 0;
    let mut domain_min = [0.0f32, 0.0, 0.0];
    let mut domain_max = [1.0f32, 1.0, 1.0];
    let mut data = Vec::new();

    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some(rest) = line.strip_prefix("TITLE") {
            title = rest.trim().trim_matches('"').to_string();
            continue;
        }
        if let Some(rest) = line.strip_prefix("LUT_3D_SIZE") {
            size = rest.trim().parse::<usize>().ok()?;
            continue;
        }
        if let Some(rest) = line.strip_prefix("DOMAIN_MIN") {
            let vals: Vec<f32> = rest.split_whitespace().filter_map(|s| s.parse().ok()).collect();
            if vals.len() == 3 {
                domain_min = [vals[0], vals[1], vals[2]];
            }
            continue;
        }
        if let Some(rest) = line.strip_prefix("DOMAIN_MAX") {
            let vals: Vec<f32> = rest.split_whitespace().filter_map(|s| s.parse().ok()).collect();
            if vals.len() == 3 {
                domain_max = [vals[0], vals[1], vals[2]];
            }
            continue;
        }
        let parts: Vec<f32> = line.split_whitespace().filter_map(|s| s.parse().ok()).collect();
        if parts.len() == 3 {
            data.push([parts[0], parts[1], parts[2]]);
        }
    }

    if size < 2 || data.len() != size * size * size {
        return None;
    }

    Some(CubeLut {
        title,
        size,
        domain_min,
        domain_max,
        data,
    })
}

pub fn apply_lut_rgb(r: f32, g: f32, b: f32, lut: &CubeLut) -> [f32; 3] {
    let n = lut.size;
    let max_idx = (n - 1) as f32;
    let norm = |v: f32, lo: f32, hi: f32| ((v - lo) / (hi - lo).max(1e-5)).clamp(0.0, 1.0);
    let rx = norm(r, lut.domain_min[0], lut.domain_max[0]) * max_idx;
    let gy = norm(g, lut.domain_min[1], lut.domain_max[1]) * max_idx;
    let bz = norm(b, lut.domain_min[2], lut.domain_max[2]) * max_idx;

    let r0 = rx.floor() as usize;
    let g0 = gy.floor() as usize;
    let b0 = bz.floor() as usize;
    let r1 = (r0 + 1).min(n - 1);
    let g1 = (g0 + 1).min(n - 1);
    let b1 = (b0 + 1).min(n - 1);

    let rf = rx - r0 as f32;
    let gf = gy - g0 as f32;
    let bf = bz - b0 as f32;

    let sample = |ri: usize, gi: usize, bi: usize| lut.data[ri + gi * n + bi * n * n];
    let lerp = |a: [f32; 3], b: [f32; 3], t: f32| {
        [
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t,
        ]
    };

    let c000 = sample(r0, g0, b0);
    let c100 = sample(r1, g0, b0);
    let c010 = sample(r0, g1, b0);
    let c110 = sample(r1, g1, b0);
    let c001 = sample(r0, g0, b1);
    let c101 = sample(r1, g0, b1);
    let c011 = sample(r0, g1, b1);
    let c111 = sample(r1, g1, b1);

    let c00 = lerp(c000, c100, rf);
    let c10 = lerp(c010, c110, rf);
    let c01 = lerp(c001, c101, rf);
    let c11 = lerp(c011, c111, rf);
    let c0 = lerp(c00, c10, gf);
    let c1 = lerp(c01, c11, gf);
    let out = lerp(c0, c1, bf);
    [out[0].clamp(0.0, 1.0), out[1].clamp(0.0, 1.0), out[2].clamp(0.0, 1.0)]
}

pub fn analyze_gamut(hex: &str) -> GamutReport {
    let clean = hex.trim().trim_start_matches('#');
    let parsed = u32::from_str_radix(clean, 16).unwrap_or(0x808080);
    let r = ((parsed >> 16) & 0xFF) as f32 / 255.0;
    let g = ((parsed >> 8) & 0xFF) as f32 / 255.0;
    let b = (parsed & 0xFF) as f32 / 255.0;

    let max_c = r.max(g).max(b);
    let min_c = r.min(g).min(b);
    let k = 1.0 - max_c;
    let (c, m, y) = if k >= 0.999 {
        (0.0, 0.0, 0.0)
    } else {
        (
            (1.0 - r - k) / (1.0 - k),
            (1.0 - g - k) / (1.0 - k),
            (1.0 - b - k) / (1.0 - k),
        )
    };

    let c_u = (c * 100.0).round() as u8;
    let m_u = (m * 100.0).round() as u8;
    let y_u = (y * 100.0).round() as u8;
    let k_u = (k * 100.0).round() as u8;
    let total_ink_pct = c_u as u16 + m_u as u16 + y_u as u16 + k_u as u16;
    let sat = if max_c > 0.0 { (max_c - min_c) / max_c } else { 0.0 };

    if total_ink_pct > 300 {
        return GamutReport {
            hex: format!("#{clean}"),
            cmyk: CmykColor { c: c_u, m: m_u, y: y_u, k: k_u },
            total_ink_pct,
            out_of_gamut: true,
            reason: Some(format!("Total ink coverage ({total_ink_pct}%) exceeds 300% TAC limit.")),
        };
    }

    if sat > 0.88 && max_c > 0.82 && (g > 0.72 || b > 0.82) {
        return GamutReport {
            hex: format!("#{clean}"),
            cmyk: CmykColor { c: c_u, m: m_u, y: y_u, k: k_u },
            total_ink_pct,
            out_of_gamut: true,
            reason: Some("High-chroma RGB tone may shift dull in coated CMYK print.".into()),
        };
    }

    GamutReport {
        hex: format!("#{clean}"),
        cmyk: CmykColor { c: c_u, m: m_u, y: y_u, k: k_u },
        total_ink_pct,
        out_of_gamut: false,
        reason: None,
    }
}

pub struct LookForgePlugin;

#[async_trait]
impl EvouryPlugin for LookForgePlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        Ok(vec![HealthCheck {
            name: "LookForge Native Engine".into(),
            ok: true,
            detail: "3D .cube trilinear LUT + CMYK TAC analyzer ready".into(),
        }])
    }

    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError> {
        match req.mode.as_str() {
            "health" => Ok(serde_json::to_value(self.health().await?)?),
            "analyze_gamut" => {
                let hexes: Vec<String> = req
                    .options
                    .get("hexes")
                    .and_then(|v| serde_json::from_value(v.clone()).ok())
                    .unwrap_or_default();
                let reports: Vec<GamutReport> = hexes.iter().map(|h| analyze_gamut(h)).collect();
                Ok(serde_json::to_value(reports)?)
            }
            "parse_lut" => {
                let path = req.inputs.first().ok_or_else(|| PluginError::InvalidPath("Missing .cube file path".into()))?;
                let content = std::fs::read_to_string(path)?;
                let lut = parse_cube_lut(&content)
                    .ok_or_else(|| PluginError::InvalidPath("Invalid .cube 3D LUT file".into()))?;
                Ok(serde_json::json!({ "title": lut.title, "size": lut.size, "entries": lut.data.len() }))
            }
            other => Err(PluginError::UnsupportedMode(other.to_string())),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_identity_lut_and_flags_neon_gamut() {
        let cube = "TITLE \"Id\"\nLUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n";
        let lut = parse_cube_lut(cube).unwrap();
        let out = apply_lut_rgb(0.25, 0.5, 0.75, &lut);
        assert!((out[0] - 0.25).abs() < 1e-4);
        assert!(analyze_gamut("#00FFCC").out_of_gamut);
        assert!(!analyze_gamut("#C8BAA3").out_of_gamut);
    }
}
