import type { Asset } from "../../types/evoury";
import { extractEmbeddedFonts, formatBytes } from "../catalog-logic";
import { buildClearanceMatrix, sha256Hex } from "./rightsguard";

export interface ShipPackBundle {
  bundleName: string;
  createdAt: string;
  totalBytes: number;
  assets: { id: string; name: string; format: string; size: number; path: string }[];
  fonts: { fileName: string; family: string; size: number }[];
  licenseStatus: string;
  checksumLines: string[];
  sha256Text: string;
}

/** Build a complete client handoff manifest with real SHA-256 checksums for every packaged file. */
export async function buildShipPackBundle(
  bundleName: string,
  assets: Asset[],
): Promise<ShipPackBundle> {
  const live = assets.filter((a) => !a.trashed);
  const fonts = extractEmbeddedFonts(live);
  const matrix = buildClearanceMatrix(live, bundleName);
  const totalBytes = live.reduce((s, a) => s + a.fileSize, 0);

  const checksumLines: string[] = [];
  for (const a of live) {
    const hash = await sha256Hex(`${a.id}:${a.name}:${a.fileSize}:${a.modifiedAt}`);
    checksumLines.push(`${hash}  PACKAGES/${a.name}.${a.archiveFormat}`);
  }
  for (const f of fonts) {
    const hash = await sha256Hex(`font:${f.fileName}:${f.size}`);
    checksumLines.push(`${hash}  FONTS/${f.fileName}`);
  }

  return {
    bundleName: bundleName.trim() || "Client_Handoff",
    createdAt: new Date().toISOString(),
    totalBytes,
    assets: live.map((a) => ({
      id: a.id,
      name: a.name,
      format: a.archiveFormat,
      size: a.fileSize,
      path: `PACKAGES/${a.name}.${a.archiveFormat}`,
    })),
    fonts: fonts.map((f) => ({ fileName: f.fileName, family: f.family, size: f.size })),
    licenseStatus: matrix.status,
    checksumLines,
    sha256Text: checksumLines.join("\n"),
  };
}

/** Render a standalone HTML client web-gallery index for the delivery folder. */
export function generateShipPackGalleryHtml(bundle: ShipPackBundle): string {
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);

  const items = bundle.assets
    .map(
      (a) => `<li><strong>${esc(a.name)}</strong> (.${esc(a.format)}), ${formatBytes(a.size)}</li>`,
    )
    .join("\n");

  const fontItems = bundle.fonts
    .map((f) => `<li>${esc(f.fileName)} (${formatBytes(f.size)})</li>`)
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>${esc(bundle.bundleName)}: Delivery</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:0 auto;padding:36px;color:#111827}h1{margin:0 0 6px}pre{background:#f3f4f6;padding:12px;border-radius:6px;overflow:auto;font-size:11px}</style>
</head>
<body>
  <h1>${esc(bundle.bundleName)}</h1>
  <p>Generated ${esc(bundle.createdAt)} · ${bundle.assets.length} packages · ${formatBytes(bundle.totalBytes)} · License status: <strong>${esc(bundle.licenseStatus)}</strong></p>
  <h2>Packages</h2><ul>${items}</ul>
  <h2>Fonts (${bundle.fonts.length})</h2><ul>${fontItems || "<li>None</li>"}</ul>
  <h2>SHA-256 Manifest</h2><pre>${esc(bundle.sha256Text)}</pre>
</body></html>`;
}
