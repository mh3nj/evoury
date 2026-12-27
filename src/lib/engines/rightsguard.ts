import type { Asset, LicenseTier } from "../../types/evoury";
import { getAssetLicenseSummary } from "../catalog-logic";

export interface ClearanceRow {
  assetId: string;
  name: string;
  archiveFormat: string;
  tier: LicenseTier;
  licenseFile: string | null;
  allowsCommercial: boolean;
  requiresAttribution: boolean;
  fontCount: number;
  riskNote: string;
}

export interface ClearanceMatrix {
  scopeLabel: string;
  generatedAt: string;
  status: "cleared" | "review" | "blocked";
  rows: ClearanceRow[];
  counts: {
    total: number;
    commercial: number;
    attribution: number;
    personal: number;
    missingOrUnknown: number;
  };
}

export function buildClearanceMatrix(
  assets: Asset[],
  scopeLabel: string,
): ClearanceMatrix {
  const live = assets.filter((a) => !a.trashed);
  const counts = {
    total: live.length,
    commercial: 0,
    attribution: 0,
    personal: 0,
    missingOrUnknown: 0,
  };

  const rows: ClearanceRow[] = live.map((a) => {
    const lic = getAssetLicenseSummary(a);
    const fontCount = a.contents.filter((e) => !e.isDir && /\.(ttf|otf|woff2?)$/i.test(e.path)).length;
    if (lic.tier === "commercial") counts.commercial++;
    else if (lic.tier === "attribution") counts.attribution++;
    else if (lic.tier === "personal") counts.personal++;
    else counts.missingOrUnknown++;

    const riskNote =
      lic.tier === "personal"
        ? "Blocked for client delivery; upgrade license"
        : lic.tier === "missing"
          ? "Attach LICENSE/EULA document before handoff"
          : lic.tier === "attribution"
            ? "Include author credit in client deliverables"
            : lic.tier === "unknown"
              ? "Manual legal review recommended"
              : "Cleared for commercial use";

    return {
      assetId: a.id,
      name: a.name,
      archiveFormat: a.archiveFormat,
      tier: lic.tier,
      licenseFile: lic.fileName,
      allowsCommercial: lic.allowsCommercial,
      requiresAttribution: lic.requiresAttribution,
      fontCount,
      riskNote,
    };
  });

  const status: ClearanceMatrix["status"] =
    counts.personal > 0 ? "blocked" : counts.missingOrUnknown > 0 ? "review" : "cleared";

  return {
    scopeLabel,
    generatedAt: new Date().toISOString(),
    status,
    rows,
    counts,
  };
}

/** Real SHA-256 hex digest using Web Crypto API (browser & Node 22). */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Render a printable signed Client Rights & Font Manifest HTML document (Print -> Save as PDF). */
export function generateRightsManifestHtml(
  matrix: ClearanceMatrix,
  signerName: string,
  signatureHash: string,
): string {
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);

  const trs = matrix.rows
    .map(
      (r) =>
        `<tr><td>${esc(r.name)} (.${esc(r.archiveFormat)})</td><td>${esc(r.tier)}</td><td>${esc(r.licenseFile ?? "None")}</td><td>${r.fontCount}</td><td>${esc(r.riskNote)}</td></tr>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>RightsGuard Manifest: ${esc(matrix.scopeLabel)}</title>
<style>
  body { font-family: system-ui, sans-serif; color: #111827; padding: 36px; max-width: 960px; margin: 0 auto; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .meta { color: #4b5563; font-size: 13px; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border-bottom: 1px solid #e5e7eb; padding: 10px 8px; text-align: left; }
  th { background: #f3f4f6; font-weight: 600; }
  .sig { margin-top: 28px; padding: 16px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 12px; }
  code { font-family: ui-monospace, monospace; word-break: break-all; }
</style>
</head>
<body>
  <h1>Client Rights &amp; Font Clearance Manifest</h1>
  <div class="meta">Scope: ${esc(matrix.scopeLabel)} · Status: <strong>${esc(matrix.status.toUpperCase())}</strong> · Generated: ${esc(matrix.generatedAt)}</div>
  <table>
    <thead><tr><th>Package</th><th>License Tier</th><th>License Doc</th><th>Fonts</th><th>Notes</th></tr></thead>
    <tbody>${trs}</tbody>
  </table>
  <div class="sig">
    <div><strong>Signed by:</strong> ${esc(signerName || "Studio Lead")}</div>
    <div style="margin-top:6px"><strong>SHA-256 Digest:</strong> <code>${esc(signatureHash)}</code></div>
  </div>
</body>
</html>`;
}
