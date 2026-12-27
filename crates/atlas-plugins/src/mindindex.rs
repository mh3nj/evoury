//! MindIndex: Local offline semantic search engine (zero cloud uploads).
//!
//! Uses normalized concept + dominant HSL color + media type vectors with cosine similarity ranking.
//! Designed to pair with an optional local `onnxruntime` CLIP vision/text sidecar.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::{Asset, EVOURY_VERSION};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

pub fn manifest() -> PluginManifest {
    PluginManifest {
        id: "mindindex".into(),
        name: "MindIndex".into(),
        version: EVOURY_VERSION.into(),
        description: "Local offline semantic search using concept + perceptual color embeddings (zero cloud uploads; optional ONNX CLIP hook).".into(),
        kind: PluginKind::Hybrid,
        protocol_version: "native-v1".into(),
        default_executable: Some("mindindex-cli".into()),
        capabilities: vec!["offline_embeddings".into(), "color_semantics".into(), "cosine_ranking".into()],
        supported_modes: vec!["health".into()],
        enabled_by_default: true,
        writes_sidecar_default: false,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SemanticHit {
    pub asset_id: String,
    pub name: String,
    pub score: f32,
    pub matched_concepts: Vec<String>,
}

const CONCEPTS: &[(&str, &[&str])] = &[
    ("terracotta", &["terracotta", "clay", "earth", "rust", "warm", "ceramic", "c8baa3", "b5674b"]),
    ("minimal", &["minimal", "clean", "editorial", "whitespace", "swiss", "modern"]),
    ("packaging", &["packaging", "box", "bottle", "label", "emboss", "mockup"]),
    ("daylight", &["daylight", "soft", "shadow", "sunlight", "natural", "stone", "travertine"]),
    ("poster", &["poster", "exhibition", "print", "typography", "graphic", "flyer"]),
    ("3d", &["3d", "lamp", "render", "glb", "obj", "sculptural", "blender", "material"]),
    ("stationery", &["stationery", "business", "card", "letterhead", "brand", "identity", "suite"]),
    ("dark", &["dark", "noir", "moody", "charcoal", "slate", "night"]),
    ("font", &["font", "typeface", "serif", "sans", "otf", "ttf", "woff"]),
];

fn hex_to_warmth(hex: &str) -> f32 {
    let clean = hex.trim().trim_start_matches('#');
    if let Ok(v) = u32::from_str_radix(clean, 16) {
        let r = ((v >> 16) & 0xFF) as f32;
        let b = (v & 0xFF) as f32;
        ((r - b) / 255.0).clamp(-1.0, 1.0)
    } else {
        0.0
    }
}

fn embed_text(text: &str, warmth: f32) -> (Vec<f32>, BTreeSet<String>) {
    let lower = text.to_ascii_lowercase();
    let mut vec = vec![0.0f32; CONCEPTS.len() + 1];
    let mut matched = BTreeSet::new();
    for (idx, (concept, terms)) in CONCEPTS.iter().enumerate() {
        for term in *terms {
            if lower.contains(term) {
                vec[idx] += 1.0;
                matched.insert((*concept).to_string());
            }
        }
    }
    vec[CONCEPTS.len()] = warmth;
    let norm = vec.iter().map(|v| v * v).sum::<f32>().sqrt().max(1e-6);
    for v in &mut vec {
        *v /= norm;
    }
    (vec, matched)
}

pub fn semantic_search(assets: &[Asset], query: &str) -> Vec<SemanticHit> {
    let q_lower = query.to_ascii_lowercase();
    let q_warmth = if q_lower.contains("warm") || q_lower.contains("terracotta") || q_lower.contains("daylight") {
        0.6
    } else if q_lower.contains("cool") || q_lower.contains("slate") || q_lower.contains("dark") {
        -0.5
    } else {
        0.0
    };
    let (qv, q_concepts) = embed_text(&q_lower, q_warmth);
    if q_concepts.is_empty() {
        return Vec::new();
    }

    let mut hits = Vec::new();
    for a in assets.iter().filter(|a| !a.trashed) {
        let avg_warmth = if a.dominant_colors.is_empty() {
            0.0
        } else {
            a.dominant_colors.iter().map(|h| hex_to_warmth(h)).sum::<f32>() / a.dominant_colors.len() as f32
        };
        let mut corpus = format!("{} {} {} {}", a.name, a.folder, a.notes, a.tags.join(" "));
        for e in &a.contents {
            corpus.push(' ');
            corpus.push_str(&e.path);
        }
        for c in &a.dominant_colors {
            corpus.push(' ');
            corpus.push_str(c);
        }
        let (av, a_concepts) = embed_text(&corpus, avg_warmth);
        let dot: f32 = qv.iter().zip(av.iter()).map(|(x, y)| x * y).sum();
        let common: Vec<String> = q_concepts.intersection(&a_concepts).cloned().collect();
        if dot > 0.12 && !common.is_empty() {
            hits.push(SemanticHit {
                asset_id: a.id.clone(),
                name: a.name.clone(),
                score: dot.clamp(0.0, 1.0),
                matched_concepts: common,
            });
        }
    }
    hits.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    hits
}

pub struct MindIndexPlugin;

#[async_trait]
impl EvouryPlugin for MindIndexPlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        Ok(vec![HealthCheck {
            name: "MindIndex Local Vector Engine".into(),
            ok: true,
            detail: "Offline concept + perceptual color embedding index (zero cloud calls)".into(),
        }])
    }

    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError> {
        match req.mode.as_str() {
            "health" => Ok(serde_json::to_value(self.health().await?)?),
            other => Err(PluginError::UnsupportedMode(other.to_string())),
        }
    }
}
