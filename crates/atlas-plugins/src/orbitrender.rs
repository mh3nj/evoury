//! OrbitRender: Native Rust 3D geometry & material inspector (.obj/.mtl/.gltf/.glb) plus Blender sidecar command builder.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::EVOURY_VERSION;
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::process::Command;

pub fn manifest() -> PluginManifest {
    PluginManifest {
        id: "orbitrender".into(),
        name: "OrbitRender".into(),
        version: EVOURY_VERSION.into(),
        description: "3D mesh inspector (.obj/.gltf/.glb metrics, missing MTL/texture detection) and headless Blender turntable render bridge.".into(),
        kind: PluginKind::Hybrid,
        protocol_version: "native-v1".into(),
        default_executable: Some("orbitrender-cli".into()),
        capabilities: vec!["obj_parse".into(), "gltf_parse".into(), "glb_header".into(), "missing_textures".into(), "blender_turntable".into()],
        supported_modes: vec!["inspect_model".into(), "turntable_plan".into(), "health".into()],
        enabled_by_default: true,
        writes_sidecar_default: false,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MeshMetrics {
    pub format: String,
    pub vertices: usize,
    pub normals: usize,
    pub uvs: usize,
    pub faces: usize,
    pub material_libs: Vec<String>,
    pub missing_assets: Vec<String>,
    pub bbox_min: [f32; 3],
    pub bbox_max: [f32; 3],
}

pub fn inspect_obj(text: &str) -> MeshMetrics {
    let mut vertices = 0usize;
    let mut normals = 0usize;
    let mut uvs = 0usize;
    let mut faces = 0usize;
    let mut mtllibs = BTreeSet::new();
    let mut min_b = [f32::MAX; 3];
    let mut max_b = [f32::MIN; 3];

    for line in text.lines() {
        let t = line.trim();
        if let Some(rest) = t.strip_prefix("v ") {
            let p: Vec<f32> = rest.split_whitespace().filter_map(|s| s.parse().ok()).collect();
            if p.len() >= 3 {
                vertices += 1;
                for i in 0..3 {
                    min_b[i] = min_b[i].min(p[i]);
                    max_b[i] = max_b[i].max(p[i]);
                }
            }
        } else if t.starts_with("vn ") {
            normals += 1;
        } else if t.starts_with("vt ") {
            uvs += 1;
        } else if t.starts_with("f ") {
            faces += 1;
        } else if let Some(rest) = t.strip_prefix("mtllib ") {
            let lib = rest.trim();
            if !lib.is_empty() {
                mtllibs.insert(lib.to_string());
            }
        }
    }

    if vertices == 0 {
        min_b = [0.0; 3];
        max_b = [0.0; 3];
    }

    MeshMetrics {
        format: "OBJ".into(),
        vertices,
        normals,
        uvs,
        faces,
        material_libs: mtllibs.into_iter().collect(),
        missing_assets: Vec::new(),
        bbox_min: min_b,
        bbox_max: max_b,
    }
}

fn inspect_gltf_doc(doc: &serde_json::Value, format: &str, total_bytes: Option<u32>) -> serde_json::Value {
    let array_len = |key: &str| {
        doc.get(key)
            .and_then(|m| m.as_array())
            .map(|a| a.len())
            .unwrap_or(0)
    };
    let external_uris: Vec<String> = doc
        .get("images")
        .and_then(|m| m.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|img| img.get("uri").and_then(|u| u.as_str()).map(str::to_string))
                .filter(|u| !u.starts_with("data:"))
                .collect()
        })
        .unwrap_or_default();
    let external_buffers: Vec<String> = doc
        .get("buffers")
        .and_then(|m| m.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|b| b.get("uri").and_then(|u| u.as_str()).map(str::to_string))
                .filter(|u| !u.starts_with("data:"))
                .collect()
        })
        .unwrap_or_default();
    let asset_version = doc
        .get("asset")
        .and_then(|a| a.get("version"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let mut metrics = serde_json::json!({
        "format": format,
        "gltfVersion": asset_version,
        "meshes": array_len("meshes"),
        "materials": array_len("materials"),
        "nodes": array_len("nodes"),
        "accessors": array_len("accessors"),
        "externalTextureUris": external_uris,
        "externalBufferUris": external_buffers,
    });
    if let Some(bytes) = total_bytes {
        metrics["totalBytes"] = serde_json::json!(bytes);
    }
    metrics
}

/// Parse a `.gltf` JSON document and report scene structure, external URIs, and layout counts.
pub fn inspect_gltf_json(text: &str) -> Option<serde_json::Value> {
    let clean = text.trim_start_matches('\u{feff}').trim_start();
    if !clean.starts_with('{') {
        return None;
    }
    let doc: serde_json::Value = serde_json::from_str(clean).ok()?;
    Some(inspect_gltf_doc(&doc, "glTF", None))
}

pub fn inspect_glb_header(bytes: &[u8]) -> Option<serde_json::Value> {
    if bytes.len() < 20 || &bytes[0..4] != b"glTF" {
        return None;
    }
    let version = u32::from_le_bytes([bytes[4], bytes[5], bytes[6], bytes[7]]);
    let length = u32::from_le_bytes([bytes[8], bytes[9], bytes[10], bytes[11]]);
    let json_len = u32::from_le_bytes([bytes[12], bytes[13], bytes[14], bytes[15]]) as usize;
    let chunk_type = u32::from_le_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
    if chunk_type != 0x4E4F534A {
        return None;
    }
    let json_slice = bytes.get(20..20 + json_len)?;
    let doc: serde_json::Value = serde_json::from_slice(json_slice).ok()?;

    let mut metrics = inspect_gltf_doc(&doc, "GLB", Some(length));
    metrics["gltfVersion"] = serde_json::json!(version);
    Some(metrics)
}

pub struct OrbitRenderPlugin;

#[async_trait]
impl EvouryPlugin for OrbitRenderPlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        let blender_ok = Command::new("blender").arg("--version").output().is_ok();
        Ok(vec![
            HealthCheck {
                name: "OrbitRender OBJ/GLB Inspector".into(),
                ok: true,
                detail: "Built-in pure Rust geometry and header parser".into(),
            },
            HealthCheck {
                name: "Blender Headless Renderer".into(),
                ok: blender_ok,
                detail: if blender_ok {
                    "Available on PATH for .blend/.fbx 360 turntables".into()
                } else {
                    "Optional: install Blender for headless .blend/.fbx rendering".into()
                },
            },
        ])
    }

    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError> {
        match req.mode.as_str() {
            "health" => Ok(serde_json::to_value(self.health().await?)?),
            "inspect_model" => {
                let path = req
                    .inputs
                    .first()
                    .ok_or_else(|| PluginError::InvalidPath("Missing 3D model path".into()))?;
                let lower = path.to_ascii_lowercase();
                if lower.ends_with(".obj") {
                    let text = std::fs::read_to_string(path)?;
                    let mut metrics = inspect_obj(&text);
                    if let Some(parent) = std::path::Path::new(path).parent() {
                        for lib in &metrics.material_libs {
                            if !parent.join(lib).exists() {
                                metrics.missing_assets.push(lib.clone());
                            }
                        }
                    }
                    Ok(serde_json::to_value(metrics)?)
                } else if lower.ends_with(".glb") {
                    let bytes = std::fs::read(path)?;
                    inspect_glb_header(&bytes)
                        .ok_or_else(|| PluginError::InvalidPath("Invalid GLB container".into()))
                } else if lower.ends_with(".gltf") {
                    let text = std::fs::read_to_string(path)?;
                    inspect_gltf_json(&text)
                        .ok_or_else(|| PluginError::InvalidPath("Invalid glTF JSON".into()))
                } else {
                    Err(PluginError::UnsupportedMode(format!("Unsupported 3D file: {path}")))
                }
            }
            "turntable_plan" => {
                let model = req.inputs.first().cloned().unwrap_or_default();
                let frames = req.options.get("frames").and_then(|v| v.as_u64()).unwrap_or(24);
                Ok(serde_json::json!({
                    "command": ["blender", "--background", "--python", "turntable.py", "--", model, "--frames", frames.to_string()],
                    "frames": frames,
                }))
            }
            other => Err(PluginError::UnsupportedMode(other.to_string())),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_obj_metrics_and_mtllib() {
        let obj = "mtllib lamp.mtl\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n";
        let m = inspect_obj(obj);
        assert_eq!(m.vertices, 3);
        assert_eq!(m.faces, 1);
        assert_eq!(m.material_libs, vec!["lamp.mtl"]);
    }

    #[test]
    fn parses_gltf_json_metrics() {
        let gltf = r#"{
            "asset": {"version": "2.0"},
            "meshes": [{"primitives": []}],
            "materials": [{"name": "Brass"}, {"name": "Walnut"}],
            "nodes": [{"mesh": 0}],
            "images": [{"uri": "brass.png"}, {"uri": "data:image/png;base64,AAAA"}],
            "buffers": [{"uri": "scene.bin"}]
        }"#;
        let m = inspect_gltf_json(gltf).expect("valid glTF");
        assert_eq!(m["format"], "glTF");
        assert_eq!(m["gltfVersion"], "2.0");
        assert_eq!(m["meshes"], 1);
        assert_eq!(m["materials"], 2);
        assert_eq!(m["nodes"], 1);
        assert_eq!(m["externalTextureUris"], serde_json::json!(["brass.png"]));
        assert_eq!(m["externalBufferUris"], serde_json::json!(["scene.bin"]));
        assert!(inspect_gltf_json("not json").is_none());
    }
}
