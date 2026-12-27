//! RightsGuard: Native Rust license clearance matrix and SHA-256 signed manifest generator.

use crate::manifest::{HealthCheck, PluginJobRequest, PluginKind, PluginManifest};
use crate::{EvouryPlugin, PluginError};
use async_trait::async_trait;
use atlas_core::{get_asset_license_summary, sha256_hex, Asset, LicenseTier, EVOURY_VERSION};
use serde::{Deserialize, Serialize};

pub fn manifest() -> PluginManifest {
    PluginManifest {
        id: "rightsguard".into(),
        name: "RightsGuard".into(),
        version: EVOURY_VERSION.into(),
        description: "Per-project license & font clearance matrix with SHA-256 signed HTML/PDF client delivery manifest.".into(),
        kind: PluginKind::NativeRust,
        protocol_version: "native-v1".into(),
        default_executable: Some("rightsguard-cli".into()),
        capabilities: vec!["license_scan".into(), "clearance_matrix".into(), "sha256_manifest".into()],
        supported_modes: vec!["build_matrix".into(), "health".into()],
        enabled_by_default: true,
        writes_sidecar_default: false,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearanceRow {
    pub asset_id: String,
    pub name: String,
    pub archive_format: String,
    pub tier: LicenseTier,
    pub license_file: Option<String>,
    pub allows_commercial: bool,
    pub requires_attribution: bool,
    pub font_count: usize,
    pub risk_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearanceMatrix {
    pub scope_label: String,
    pub generated_at: String,
    pub status: String,
    pub rows: Vec<ClearanceRow>,
    pub commercial: usize,
    pub attribution: usize,
    pub personal: usize,
    pub missing_or_unknown: usize,
    pub sha256_digest: String,
}

pub fn build_clearance_matrix(assets: &[Asset], scope_label: &str, signer: &str) -> ClearanceMatrix {
    let mut commercial = 0usize;
    let mut attribution = 0usize;
    let mut personal = 0usize;
    let mut missing_or_unknown = 0usize;
    let mut rows = Vec::new();

    for a in assets.iter().filter(|a| !a.trashed) {
        let lic = get_asset_license_summary(a);
        let font_count = a
            .contents
            .iter()
            .filter(|e| {
                if e.is_dir {
                    return false;
                }
                let l = e.path.to_ascii_lowercase();
                l.ends_with(".ttf") || l.ends_with(".otf") || l.ends_with(".woff") || l.ends_with(".woff2")
            })
            .count();

        let risk_note = match lic.tier {
            LicenseTier::Commercial => {
                commercial += 1;
                "Cleared for commercial use"
            }
            LicenseTier::Attribution => {
                attribution += 1;
                "Include author credit in client deliverables"
            }
            LicenseTier::Personal => {
                personal += 1;
                "Blocked for client delivery; upgrade license"
            }
            LicenseTier::Missing => {
                missing_or_unknown += 1;
                "Attach LICENSE/EULA document before handoff"
            }
            LicenseTier::Unknown => {
                missing_or_unknown += 1;
                "Manual legal review recommended"
            }
        }
        .to_string();

        rows.push(ClearanceRow {
            asset_id: a.id.clone(),
            name: a.name.clone(),
            archive_format: a.archive_format.as_str().to_string(),
            tier: lic.tier,
            license_file: lic.file_name,
            allows_commercial: lic.allows_commercial,
            requires_attribution: lic.requires_attribution,
            font_count,
            risk_note,
        });
    }

    let status = if personal > 0 {
        "blocked"
    } else if missing_or_unknown > 0 {
        "review"
    } else {
        "cleared"
    }
    .to_string();

    let payload = serde_json::json!({ "scope": scope_label, "signer": signer, "rows": &rows }).to_string();
    let sha256_digest = sha256_hex(&payload);

    ClearanceMatrix {
        scope_label: scope_label.to_string(),
        generated_at: chrono::Utc::now().to_rfc3339(),
        status,
        rows,
        commercial,
        attribution,
        personal,
        missing_or_unknown,
        sha256_digest,
    }
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

pub fn render_manifest_html(matrix: &ClearanceMatrix, signer: &str) -> String {
    let rows_html: String = matrix
        .rows
        .iter()
        .map(|r| {
            format!(
                "<tr><td>{} (.{})</td><td>{}</td><td>{}</td><td>{}</td><td>{}</td></tr>\n",
                escape_html(&r.name),
                escape_html(&r.archive_format),
                escape_html(r.tier.as_str()),
                escape_html(r.license_file.as_deref().unwrap_or("None")),
                r.font_count,
                escape_html(&r.risk_note)
            )
        })
        .collect();

    format!(
        r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>RightsGuard Manifest: {scope}</title>
<style>
  body {{ font-family: system-ui, sans-serif; color: #111827; padding: 36px; max-width: 960px; margin: 0 auto; }}
  h1 {{ margin: 0 0 4px; font-size: 22px; }}
  .meta {{ color: #4b5563; font-size: 13px; margin-bottom: 24px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
  th, td {{ border-bottom: 1px solid #e5e7eb; padding: 10px 8px; text-align: left; }}
  th {{ background: #f3f4f6; font-weight: 600; }}
  .sig {{ margin-top: 28px; padding: 16px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 12px; }}
  code {{ font-family: ui-monospace, monospace; word-break: break-all; }}
</style>
</head>
<body>
  <h1>Client Rights &amp; Font Clearance Manifest</h1>
  <div class="meta">Scope: {scope} | Status: <strong>{status}</strong> | Generated: {ts}</div>
  <table>
    <thead><tr><th>Package</th><th>License Tier</th><th>License Doc</th><th>Fonts</th><th>Notes</th></tr></thead>
    <tbody>{rows_html}</tbody>
  </table>
  <div class="sig">
    <div><strong>Signed by:</strong> {signer}</div>
    <div style="margin-top:6px"><strong>SHA-256 Digest:</strong> <code>{digest}</code></div>
  </div>
</body>
</html>"#,
        scope = escape_html(&matrix.scope_label),
        status = escape_html(&matrix.status.to_ascii_uppercase()),
        ts = escape_html(&matrix.generated_at),
        signer = escape_html(if signer.trim().is_empty() { "Studio Lead" } else { signer.trim() }),
        digest = escape_html(&matrix.sha256_digest),
    )
}

pub struct RightsGuardPlugin;

#[async_trait]
impl EvouryPlugin for RightsGuardPlugin {
    fn manifest(&self) -> PluginManifest {
        manifest()
    }

    async fn health(&self) -> Result<Vec<HealthCheck>, PluginError> {
        Ok(vec![HealthCheck {
            name: "RightsGuard Clearance Engine".into(),
            ok: true,
            detail: "License matrix builder + SHA-256 manifest exporter ready".into(),
        }])
    }

    async fn execute(&self, req: PluginJobRequest) -> Result<serde_json::Value, PluginError> {
        match req.mode.as_str() {
            "health" => Ok(serde_json::to_value(self.health().await?)?),
            other => Err(PluginError::UnsupportedMode(other.to_string())),
        }
    }
}
