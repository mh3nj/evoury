import type { Asset, FontUsage } from "../../types/evoury";
import { getAssetLicenseSummary } from "../catalog-logic";

export interface ParsedFontTables {
  sfntVersion: string;
  tableCount: number;
  tables: string[];
  isVariable: boolean;
  hasKerning: boolean;
  weightClass: number | null;
  axisCount: number;
  axisTags: string[];
  unitsPerEm: number | null;
  scripts: string[];
}

export interface FontConflictReport {
  fontFile: string;
  family: string;
  assetIds: string[];
  severity: "blocked" | "warning" | "ok";
  reason: string;
}

/** Parse real binary OpenType/TrueType SFNT directory headers & key tables (head, OS/2, fvar, kern/GPOS). */
export function parseFontTables(buffer: ArrayBuffer): ParsedFontTables | null {
  if (buffer.byteLength < 12) return null;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, false);
  const sfntVersion =
    magic === 0x00010000
      ? "TrueType"
      : magic === 0x4f54544f
        ? "CFF / OpenType"
        : magic === 0x774f4632
          ? "WOFF2"
          : magic === 0x774f4646
            ? "WOFF"
            : "Unknown";

  if (sfntVersion === "WOFF2" || sfntVersion === "WOFF" || sfntVersion === "Unknown") {
    return {
      sfntVersion,
      tableCount: 0,
      tables: [],
      isVariable: false,
      hasKerning: false,
      weightClass: null,
      axisCount: 0,
      axisTags: [],
      unitsPerEm: null,
      scripts: ["Latin (unpack WOFF to inspect SFNT tables)"],
    };
  }

  const tableCount = view.getUint16(4, false);
  const tables: string[] = [];
  const offsets = new Map<string, { offset: number; length: number }>();

  for (let i = 0; i < tableCount; i++) {
    const base = 12 + i * 16;
    if (base + 16 > buffer.byteLength) break;
    const tag = String.fromCharCode(
      view.getUint8(base),
      view.getUint8(base + 1),
      view.getUint8(base + 2),
      view.getUint8(base + 3),
    );
    const offset = view.getUint32(base + 8, false);
    const length = view.getUint32(base + 12, false);
    tables.push(tag);
    offsets.set(tag, { offset, length });
  }

  let unitsPerEm: number | null = null;
  const head = offsets.get("head");
  if (head && head.offset + 20 <= buffer.byteLength) {
    unitsPerEm = view.getUint16(head.offset + 18, false);
  }

  let weightClass: number | null = null;
  const scripts: string[] = [];
  const os2 = offsets.get("OS/2");
  if (os2 && os2.offset + 6 <= buffer.byteLength) {
    weightClass = view.getUint16(os2.offset + 4, false);
    if (os2.offset + 50 <= buffer.byteLength) {
      const ur1 = view.getUint32(os2.offset + 42, false);
      const ur2 = view.getUint32(os2.offset + 46, false);
      if (ur1 & (1 << 0)) scripts.push("Basic Latin");
      if (ur1 & (1 << 1)) scripts.push("Latin-1");
      if (ur1 & (1 << 2)) scripts.push("Latin Extended");
      if (ur1 & (1 << 7)) scripts.push("Greek");
      if (ur1 & (1 << 9)) scripts.push("Cyrillic");
      if (ur1 & (1 << 11)) scripts.push("Hebrew");
      if (ur1 & (1 << 13)) scripts.push("Arabic");
      if (ur2 & (1 << 1)) scripts.push("Currency Symbols");
    }
  }

  let axisCount = 0;
  const axisTags: string[] = [];
  const fvar = offsets.get("fvar");
  if (fvar && fvar.offset + 16 <= buffer.byteLength) {
    const axesOffset = view.getUint16(fvar.offset + 4, false);
    axisCount = view.getUint16(fvar.offset + 8, false);
    const axisSize = view.getUint16(fvar.offset + 10, false);
    for (let i = 0; i < Math.min(axisCount, 12); i++) {
      const pos = fvar.offset + axesOffset + i * axisSize;
      if (pos + 4 <= buffer.byteLength) {
        axisTags.push(
          String.fromCharCode(
            view.getUint8(pos),
            view.getUint8(pos + 1),
            view.getUint8(pos + 2),
            view.getUint8(pos + 3),
          ),
        );
      }
    }
  }

  return {
    sfntVersion,
    tableCount,
    tables: tables.sort(),
    isVariable: offsets.has("fvar"),
    hasKerning: offsets.has("kern") || offsets.has("GPOS"),
    weightClass,
    axisCount,
    axisTags,
    unitsPerEm,
    scripts: scripts.length > 0 ? scripts : ["Latin"],
  };
}

/** Detect licensing conflicts for embedded fonts across assets. */
export function detectFontConflicts(fonts: FontUsage[], assets: Asset[]): FontConflictReport[] {
  const byId = new Map(assets.map((a) => [a.id, a]));
  return fonts.map((f) => {
    const linked = f.assetIds.map((id) => byId.get(id)).filter((a): a is Asset => Boolean(a));
    const tiers = linked.map((a) => getAssetLicenseSummary(a).tier);
    if (tiers.includes("personal")) {
      return {
        fontFile: f.fileName,
        family: f.family,
        assetIds: f.assetIds,
        severity: "blocked",
        reason: "Bundled inside a Personal-Only package, requires commercial upgrade.",
      };
    }
    if (tiers.includes("missing") || tiers.includes("unknown")) {
      return {
        fontFile: f.fileName,
        family: f.family,
        assetIds: f.assetIds,
        severity: "warning",
        reason: "At least one package embedding this font has no verified license document.",
      };
    }
    return {
      fontFile: f.fileName,
      family: f.family,
      assetIds: f.assetIds,
      severity: "ok",
      reason: "Commercial / OFL clearance confirmed across all referencing packages.",
    };
  });
}
