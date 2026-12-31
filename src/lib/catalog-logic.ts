import type {
  ArchiveEntry,
  ArchiveFormat,
  Asset,
  AutoStackSuggestion,
  DuplicateGroup,
  FontUsage,
  LicenseSummary,
  LicenseTier,
  ViewerKind,
} from "../types/evoury";

/** Default viewer tab for a catalog format. */
export function viewerKindFromFormat(format: ArchiveFormat): ViewerKind {
  switch (format) {
    case "image":
      return "image";
    case "font":
      return "font";
    case "model3d":
      return "model3d";
    case "code":
    case "document":
      return "code";
    default:
      return "archive";
  }
}

/** Format bytes cleanly with consistent tabular-friendly units */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

/** Deterministic format-independent ID key matching Evoury's stable_asset_id concept */
export function makeStableKey(folder: string, name: string): string {
  const cleanFolder = folder.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").toLowerCase();
  const cleanStem = name.replace(/\.(7z|rar|zip|tar\.gz|tgz)$/i, "").trim().toLowerCase();
  return cleanFolder ? `${cleanFolder}/${cleanStem}` : cleanStem;
}

/** Parse version suffix like Pack_v1, Pack_v2, Pack_final, Pack-rev3 */
export function parseVersionInfo(name: string): {
  stackKey: string | null;
  versionLabel: string | null;
  versionOrder: number;
} {
  const trimmed = name.trim();
  const numeric = trimmed.match(/^(.+?)[_\-\s](?:v|ver|rev)(\d+)$/i);
  if (numeric) {
    const num = parseInt(numeric[2], 10);
    return {
      stackKey: numeric[1].trim().toLowerCase().replace(/\s+/g, "-"),
      versionLabel: `v${num}`,
      versionOrder: num,
    };
  }
  const named = trimmed.match(/^(.+?)[_\-\s](draft|wip|beta|rc\d*|final|master)$/i);
  if (named) {
    const tag = named[2].toLowerCase();
    const order =
      tag === "draft" || tag === "wip"
        ? 10
        : tag === "beta"
          ? 20
          : tag.startsWith("rc")
            ? 30 + (parseInt(tag.slice(2), 10) || 1)
            : tag === "final"
              ? 100
              : 110;
    return {
      stackKey: named[1].trim().toLowerCase().replace(/\s+/g, "-"),
      versionLabel: tag.charAt(0).toUpperCase() + tag.slice(1),
      versionOrder: order,
    };
  }
  return { stackKey: null, versionLabel: null, versionOrder: 0 };
}

export interface AssetStack {
  key: string;
  primary: Asset;
  members: Asset[];
  isStacked: boolean;
}

export function sortStackMembers(members: Asset[]): Asset[] {
  return [...members].sort((x, y) => {
    const coverDiff = (y.stackCover ? 1 : 0) - (x.stackCover ? 1 : 0);
    if (coverDiff !== 0) return coverDiff;
    if (y.versionOrder !== x.versionOrder) return y.versionOrder - x.versionOrder;
    return new Date(y.modifiedAt).getTime() - new Date(x.modifiedAt).getTime();
  });
}

/** Group assets sharing a stackKey into stacked cards ordered cover first, then highest version */
export function groupVersionStacks(assets: Asset[], enabled: boolean): AssetStack[] {
  if (!enabled) {
    return assets.map((a) => ({ key: a.id, primary: a, members: [a], isStacked: false }));
  }
  const buckets = new Map<string, Asset[]>();
  for (const a of assets) {
    if (!a.stackKey) continue;
    const list = buckets.get(a.stackKey) ?? [];
    list.push(a);
    buckets.set(a.stackKey, list);
  }
  const result: AssetStack[] = [];
  const emitted = new Set<string>();
  for (const a of assets) {
    if (!a.stackKey) {
      result.push({ key: a.id, primary: a, members: [a], isStacked: false });
    } else if (!emitted.has(a.stackKey)) {
      emitted.add(a.stackKey);
      const members = sortStackMembers(buckets.get(a.stackKey) ?? [a]);
      result.push({
        key: a.stackKey,
        primary: members[0],
        members,
        isStacked: members.length > 1,
      });
    }
  }
  return result;
}

/** Merge sourceId into targetId's stack (creating a user-defined stack if neither has one). */
export function computeStackMerge(
  assets: Asset[],
  sourceId: string,
  targetId: string,
): { assets: Asset[]; stackKey: string | null } {
  if (sourceId === targetId) return { assets, stackKey: null };
  const source = assets.find((a) => a.id === sourceId);
  const target = assets.find((a) => a.id === targetId);
  if (!source || !target) return { assets, stackKey: null };

  const targetKey = target.stackKey ?? source.stackKey ?? `manual-${target.id}`;
  if (source.stackKey === targetKey && target.stackKey === targetKey) {
    return { assets, stackKey: targetKey };
  }

  const existingMembers = assets.filter((a) => a.stackKey === targetKey);
  const nextBaseOrder = existingMembers.reduce((max, a) => Math.max(max, a.versionOrder), 0);
  const hadCover = existingMembers.some((a) => a.stackCover);
  const sourceWasOnlyOther =
    !target.stackKey && source.stackKey === targetKey ? false : true;

  let addedIdx = 1;
  const oldSourceKey = source.stackKey;
  const nextAssets = assets.map((a) => {
    if (a.id === target.id && a.stackKey !== targetKey) {
      const order = nextBaseOrder + addedIdx++;
      return {
        ...a,
        stackKey: targetKey,
        stackPinned: true,
        stackCover: !hadCover,
        versionOrder: a.versionOrder > 0 ? a.versionOrder : order,
        versionLabel: a.versionLabel ?? "Cover",
      };
    }
    if (a.id === source.id) {
      const order = nextBaseOrder + addedIdx++;
      return {
        ...a,
        stackKey: targetKey,
        stackPinned: true,
        stackCover: false,
        versionOrder: a.versionOrder > 0 ? a.versionOrder : order,
        versionLabel: a.versionLabel ?? `Alt ${Math.max(1, existingMembers.length + (sourceWasOnlyOther ? 1 : 0))}`,
      };
    }
    return a;
  });

  // If the old source stack now has only 1 member left, cleanly unwrap that lone card
  if (oldSourceKey && oldSourceKey !== targetKey) {
    const remainingOld = nextAssets.filter((a) => a.stackKey === oldSourceKey);
    if (remainingOld.length === 1) {
      const loneId = remainingOld[0].id;
      return {
        stackKey: targetKey,
        assets: nextAssets.map((a) =>
          a.id === loneId ? { ...a, stackKey: null, stackCover: false, stackPinned: false } : a,
        ),
      };
    }
  }

  return { assets: nextAssets, stackKey: targetKey };
}

/** Remove an asset from its stack; unwraps the last remaining sibling automatically. */
export function computeUnstackAsset(assets: Asset[], assetId: string): Asset[] {
  const target = assets.find((a) => a.id === assetId);
  if (!target || !target.stackKey) return assets;
  const oldKey = target.stackKey;
  const remaining = assets.filter((a) => a.stackKey === oldKey && a.id !== assetId);
  const unwrapLone = remaining.length === 1 ? remaining[0].id : null;
  const needsNewCover = target.stackCover && remaining.length > 1;
  const newCoverId = needsNewCover ? sortStackMembers(remaining)[0]?.id : null;

  return assets.map((a) => {
    if (a.id === assetId) {
      return { ...a, stackKey: null, stackCover: false, stackPinned: false };
    }
    if (unwrapLone && a.id === unwrapLone) {
      return { ...a, stackKey: null, stackCover: false, stackPinned: false };
    }
    if (newCoverId && a.id === newCoverId) {
      return { ...a, stackCover: true };
    }
    return a;
  });
}

/** Pin one member of a stack as the cover (slide 1). */
export function computeSetStackCover(assets: Asset[], assetId: string): Asset[] {
  const target = assets.find((a) => a.id === assetId);
  if (!target || !target.stackKey) return assets;
  const key = target.stackKey;
  return assets.map((a) => {
    if (a.stackKey !== key) return a;
    return { ...a, stackCover: a.id === assetId };
  });
}

/** Move a stack member one step earlier (-1) or later (+1) in the slide order. */
export function computeReorderStackMember(
  assets: Asset[],
  assetId: string,
  direction: -1 | 1,
): Asset[] {
  const target = assets.find((a) => a.id === assetId);
  if (!target || !target.stackKey) return assets;
  const key = target.stackKey;
  const members = sortStackMembers(assets.filter((a) => a.stackKey === key));
  const idx = members.findIndex((m) => m.id === assetId);
  const nextIdx = idx + direction;
  if (idx < 0 || nextIdx < 0 || nextIdx >= members.length) return assets;

  const swapped = [...members];
  const [item] = swapped.splice(idx, 1);
  swapped.splice(nextIdx, 0, item);

  const orderById = new Map<string, number>();
  swapped.forEach((m, i) => {
    orderById.set(m.id, (swapped.length - i) * 10);
  });
  const coverId = swapped[0].id;

  return assets.map((a) => {
    if (a.stackKey !== key) return a;
    return {
      ...a,
      versionOrder: orderById.get(a.id) ?? a.versionOrder,
      stackCover: a.id === coverId,
    };
  });
}

const FONT_EXT_RE = /\.(ttf|otf|woff|woff2)$/i;
const PSD_EXT_RE = /\.(psd|psb|ai|eps|indd|afphoto|afdesign|afpub)$/i;
const LICENSE_NAME_RE = /(license|licence|eula|copyright|readme_license|terms)/i;

/** Derive smart auto-tags strictly from archive manifest / metadata */
export function computeSmartTags(asset: Pick<
  Asset,
  "contents" | "hasSidecar" | "integrity" | "isSplitVolume" | "archiveFormat" | "dimensions"
>): string[] {
  const tags = new Set<string>();
  const entries = asset.contents.filter((e) => !e.isDir);
  if (entries.some((e) => FONT_EXT_RE.test(e.path))) tags.add("Has Fonts");
  const psdCount = entries.filter((e) => /\.psd$/i.test(e.path)).length;
  if (psdCount > 0) tags.add("Contains PSD");
  if (psdCount > 1) tags.add("Multi-PSD");
  const exts = new Set(
    entries
      .filter((e) => PSD_EXT_RE.test(e.path))
      .map((e) => e.path.split(".").pop()?.toLowerCase() ?? ""),
  );
  if (exts.size > 1) tags.add("Multi-Format");
  const licenseEntries = entries.filter(
    (e) => e.category === "license_doc" || LICENSE_NAME_RE.test(e.path),
  );
  if (licenseEntries.length === 0) {
    tags.add("Missing License");
  } else {
    const combined = licenseEntries.map((e) => e.sampleContent ?? "").join("\n");
    const tier = classifyLicenseText(combined).tier;
    if (tier === "commercial") tags.add("Commercial OK");
    if (tier === "personal") tags.add("Personal Only");
  }
  if (asset.integrity !== "verified") tags.add("Unverified");
  if (asset.isSplitVolume) tags.add("Split Archive");
  if (!asset.hasSidecar) tags.add("No Sidecar");
  if (asset.dimensions) {
    const m = asset.dimensions.match(/(\d+)\s*[x×]\s*(\d+)/);
    if (m && (parseInt(m[1], 10) >= 3000 || parseInt(m[2], 10) >= 3000)) {
      tags.add("High-Res");
    }
  }
  return Array.from(tags).sort();
}

export function classifyLicenseText(text: string): {
  tier: LicenseTier;
  allowsCommercial: boolean;
  requiresAttribution: boolean;
} {
  const lower = text.toLowerCase();
  if (!lower.trim()) {
    return { tier: "unknown", allowsCommercial: false, requiresAttribution: false };
  }
  const requiresAttribution =
    /attribution|credit (the )?author|cc[- ]by/.test(lower);
  const personalOnly =
    /personal use only|non[- ]commercial|no commercial|not for commercial/.test(lower);
  if (personalOnly) {
    return { tier: "personal", allowsCommercial: false, requiresAttribution };
  }
  const commercial =
    /commercial use|mit license|apache license|sil open font|ofl|cc0|royalty[- ]free|unlimited commercial/.test(
      lower,
    );
  if (commercial && requiresAttribution) {
    return { tier: "attribution", allowsCommercial: true, requiresAttribution: true };
  }
  if (commercial) {
    return { tier: "commercial", allowsCommercial: true, requiresAttribution: false };
  }
  return { tier: "unknown", allowsCommercial: false, requiresAttribution };
}

export function getAssetLicenseSummary(asset: Asset): LicenseSummary {
  const licenseEntry = asset.contents.find(
    (e) => !e.isDir && (e.category === "license_doc" || LICENSE_NAME_RE.test(e.path)),
  );
  if (!licenseEntry) {
    return {
      tier: "missing",
      fileName: null,
      excerpt: "No license or EULA document was detected inside this package.",
      allowsCommercial: false,
      requiresAttribution: false,
    };
  }
  const content = licenseEntry.sampleContent ?? "";
  const parsed = classifyLicenseText(content);
  return {
    tier: parsed.tier,
    fileName: licenseEntry.path,
    excerpt: content.trim().slice(0, 260) || `${licenseEntry.path} (${formatBytes(licenseEntry.size)})`,
    allowsCommercial: parsed.allowsCommercial,
    requiresAttribution: parsed.requiresAttribution,
  };
}

/** Aggregate embedded fonts across the entire library */
export function extractEmbeddedFonts(assets: Asset[]): FontUsage[] {
  const map = new Map<string, FontUsage>();
  for (const a of assets) {
    if (a.trashed) continue;
    for (const e of a.contents) {
      if (e.isDir || !FONT_EXT_RE.test(e.path)) continue;
      const base = e.path.split("/").pop() ?? e.path;
      const key = base.toLowerCase();
      const format = (base.split(".").pop() ?? "").toUpperCase();
      const family = base
        .replace(FONT_EXT_RE, "")
        .replace(/[-_](Regular|Bold|Italic|Medium|Light|SemiBold|Black|\d+)$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const existing = map.get(key);
      if (existing) {
        if (!existing.assetIds.includes(a.id)) existing.assetIds.push(a.id);
      } else {
        map.set(key, {
          fileName: base,
          family: family || base,
          format,
          size: e.size,
          assetIds: [a.id],
        });
      }
    }
  }
  return Array.from(map.values()).sort(
    (x, y) => y.assetIds.length - x.assetIds.length || x.fileName.localeCompare(y.fileName),
  );
}

/** Detect exact duplicates, overlapping packages, and shared embedded files */
export function detectDuplicates(assets: Asset[]): DuplicateGroup[] {
  const live = assets.filter((a) => !a.trashed);
  const groups: DuplicateGroup[] = [];

  // 1. Exact duplicates (identical file signature: sorted CRC32 list + file size)
  const sigMap = new Map<string, Asset[]>();
  for (const a of live) {
    const fileCrcs = a.contents
      .filter((e) => !e.isDir && e.crc32)
      .map((e) => `${e.crc32}:${e.size}`)
      .sort()
      .join("|");
    if (!fileCrcs) continue;
    const key = `${a.sourceSize}#${fileCrcs}`;
    const list = sigMap.get(key) ?? [];
    list.push(a);
    sigMap.set(key, list);
  }
  const exactPairs = new Set<string>();
  for (const [key, list] of sigMap.entries()) {
    if (list.length < 2) continue;
    const sortedIds = list.map((a) => a.id).sort();
    exactPairs.add(sortedIds.join(","));
    const wasted = list.slice(1).reduce((s, a) => s + a.fileSize, 0);
    groups.push({
      id: `exact-${key.slice(0, 12)}-${sortedIds[0]}`,
      kind: "exact",
      label: list[0].name,
      similarityPct: 100,
      wastedBytes: wasted,
      assetIds: sortedIds,
    });
  }

  // 2. Overlapping packages (Jaccard over normalized embedded file names)
  const fileSets = new Map<string, Set<string>>();
  for (const a of live) {
    const set = new Set(
      a.contents
        .filter((e) => !e.isDir)
        .map((e) => (e.path.split("/").pop() ?? e.path).toLowerCase()),
    );
    fileSets.set(a.id, set);
  }
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      const pairKey = [a.id, b.id].sort().join(",");
      if (exactPairs.has(pairKey)) continue;
      const setA = fileSets.get(a.id)!;
      const setB = fileSets.get(b.id)!;
      if (setA.size < 2 || setB.size < 2) continue;
      let shared = 0;
      for (const f of setA) {
        if (setB.has(f)) shared++;
      }
      const union = setA.size + setB.size - shared;
      const ratio = union > 0 ? shared / union : 0;
      if (ratio >= 0.5) {
        groups.push({
          id: `overlap-${pairKey}`,
          kind: "overlap",
          label: `${a.name} & ${b.name}`,
          similarityPct: Math.round(ratio * 100),
          wastedBytes: Math.min(a.fileSize, b.fileSize),
          assetIds: [a.id, b.id],
        });
      }
    }
  }

  // 3. Shared embedded files (same CRC32 or filename+size across 2+ packages)
  const sharedMap = new Map<string, { entry: ArchiveEntry; assetIds: string[] }>();
  for (const a of live) {
    const seenInAsset = new Set<string>();
    for (const e of a.contents) {
      if (e.isDir || e.size < 10_000) continue;
      const base = e.path.split("/").pop() ?? e.path;
      const key = e.crc32 ? `crc:${e.crc32}` : `name:${base.toLowerCase()}:${e.size}`;
      if (seenInAsset.has(key)) continue;
      seenInAsset.add(key);
      const cur = sharedMap.get(key) ?? { entry: e, assetIds: [] };
      cur.assetIds.push(a.id);
      sharedMap.set(key, cur);
    }
  }
  for (const [key, val] of sharedMap.entries()) {
    if (val.assetIds.length < 3) continue;
    const base = val.entry.path.split("/").pop() ?? val.entry.path;
    groups.push({
      id: `shared-${key}`,
      kind: "shared_file",
      label: base,
      similarityPct: 100,
      sharedPath: base,
      wastedBytes: val.entry.size * (val.assetIds.length - 1),
      assetIds: val.assetIds,
    });
  }

  return groups;
}

export type KeepRule = "7z" | "smallest" | "newest";

export function pickKeepCandidate(assets: Asset[], rule: KeepRule): Asset {
  if (assets.length === 0) {
    throw new Error("Cannot pick keep candidate from empty list");
  }
  const sorted = [...assets].sort((a, b) => {
    if (rule === "7z") {
      const a7 = a.archiveFormat === "7z" ? 0 : 1;
      const b7 = b.archiveFormat === "7z" ? 0 : 1;
      if (a7 !== b7) return a7 - b7;
      return a.fileSize - b.fileSize;
    }
    if (rule === "smallest") {
      return a.fileSize - b.fileSize;
    }
    return new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime();
  });
  return sorted[0];
}

/** Merge tags, collections, projects, rating, favorite, and notes onto the kept copy */
export function mergeAssetMetadata(keep: Asset, others: Asset[]): Asset {
  const tags = new Set(keep.tags);
  const collections = new Set(keep.collectionIds);
  const projects = new Set(keep.projectIds);
  let rating = keep.rating;
  let favorite = keep.favorite;
  const noteParts = keep.notes.trim() ? [keep.notes.trim()] : [];
  for (const o of others) {
    o.tags.forEach((t) => tags.add(t));
    o.collectionIds.forEach((c) => collections.add(c));
    o.projectIds.forEach((p) => projects.add(p));
    rating = Math.max(rating, o.rating);
    favorite = favorite || o.favorite;
    const trimmed = o.notes.trim();
    if (trimmed && !noteParts.includes(trimmed)) {
      noteParts.push(`[merged from ${o.name}.${o.archiveFormat}] ${trimmed}`);
    }
  }
  return {
    ...keep,
    tags: Array.from(tags),
    collectionIds: Array.from(collections),
    projectIds: Array.from(projects),
    rating,
    favorite,
    notes: noteParts.join("\n"),
  };
}

/** Hamming distance between two hex perceptual hashes */
export function hammingDistanceHex(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  let dist = 0;
  for (let i = 0; i < len; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    if (Number.isNaN(x)) continue;
    while (x > 0) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
}

/** Normalize #rgb / #rrggbb / rrggbb into uppercase #RRGGBB. */
export function normalizeHexColor(input: string | null | undefined): string | null {
  if (!input) return null;
  let clean = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    clean = clean
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  return `#${clean.toUpperCase()}`;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const clean = normalized.slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/** Convert sRGB to CIE L*a*b* (D65) so color matching follows human perception. */
function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const linear = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lr = linear(r);
  const lg = linear(g);
  const lb = linear(b);
  const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
  const y = lr * 0.2126729 + lg * 0.7151522 + lb * 0.072175;
  const z = (lr * 0.0193339 + lg * 0.119192 + lb * 0.9503041) / 1.08883;
  const f = (t: number): number =>
    t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Perceptual CIE76 Delta-E distance (roughly 0..100). */
export function colorDistance(a: string, b: string): number {
  const rgbA = hexToRgb(a);
  const rgbB = hexToRgb(b);
  if (!rgbA || !rgbB) return 100;
  const labA = rgbToLab(rgbA[0], rgbA[1], rgbA[2]);
  const labB = rgbToLab(rgbB[0], rgbB[1], rgbB[2]);
  return Math.hypot(labA[0] - labB[0], labA[1] - labB[1], labA[2] - labB[2]);
}

export function matchesDominantColor(asset: Asset, filterHex: string, threshold = 30): boolean {
  const normalized = normalizeHexColor(filterHex);
  if (!normalized) return false;
  return asset.dominantColors.some(
    (c) => normalizeHexColor(c) !== null && colorDistance(c, normalized) <= threshold,
  );
}

function normalizePaletteColors(colors: string[]): string[] {
  return colors.map(normalizeHexColor).filter((c): c is string => c !== null).slice(0, 8);
}

function paletteSimilarityPrepared(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const directional = (from: string[], to: string[]): number => {
    let weighted = 0;
    let total = 0;
    from.forEach((color, idx) => {
      const weight = 1 / (1 + idx * 0.3);
      let best = 100;
      for (const other of to) {
        const dist = colorDistance(color, other);
        if (dist < best) best = dist;
      }
      weighted += weight * Math.max(0, Math.min(1, 1 - best / 80));
      total += weight;
    });
    return total > 0 ? weighted / total : 0;
  };
  return (directional(a, b) + directional(b, a)) / 2;
}

/** Symmetric weighted similarity (0..1) between two dominant-color palettes. */
export function paletteSimilarity(colorsA: string[], colorsB: string[]): number {
  return paletteSimilarityPrepared(normalizePaletteColors(colorsA), normalizePaletteColors(colorsB));
}

function normalizedNameStem(name: string): string {
  let stem = name.trim().toLowerCase().replace(/\.[a-z0-9]{2,5}$/i, "");
  // Strip stacked version/copy suffixes so "Hero v2 copy" aligns with "Hero v1".
  let previous = "";
  while (previous !== stem) {
    previous = stem;
    stem = stem
      .replace(/[_\-\s]+(?:v|ver|rev)\d+$/i, "")
      .replace(/[_\-\s]+(?:draft|wip|beta|rc\d*|final|master|copy|backup|old|new|alt\d*|\d+)$/i, "")
      .trim();
  }
  return stem.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

interface PreparedName {
  stem: string;
  tokens: Set<string>;
  bigrams: Map<string, number>;
  versionKey: string | null;
}

function prepareName(name: string): PreparedName {
  const stem = normalizedNameStem(name);
  const version = parseVersionInfo(name);
  const tokens = new Set(stem.split(" ").filter(Boolean));
  const bigrams = new Map<string, number>();
  const compact = stem.replace(/\s+/g, " ");
  for (let i = 0; i < compact.length - 1; i++) {
    const bg = compact.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) ?? 0) + 1);
  }
  return { stem, tokens, bigrams, versionKey: version.stackKey || null };
}

function nameSimilarityPrepared(a: PreparedName, b: PreparedName): number {
  const sa = a.stem;
  const sb = b.stem;
  if (!sa || !sb) return 0;
  if (sa === sb) return 1;
  if (a.versionKey && b.versionKey && a.versionKey === b.versionKey) return 0.97;

  let shared = 0;
  a.tokens.forEach((tok) => {
    if (b.tokens.has(tok)) shared++;
  });
  const dice = (2 * shared) / Math.max(1, a.tokens.size + b.tokens.size);

  let overlap = 0;
  let totalBg = 0;
  a.bigrams.forEach((count, bg) => {
    overlap += Math.min(count, b.bigrams.get(bg) ?? 0);
  });
  a.bigrams.forEach((count) => { totalBg += count; });
  b.bigrams.forEach((count) => { totalBg += count; });
  const bigramDice = totalBg > 0 ? (2 * overlap) / totalBg : 0;

  const minLen = Math.min(sa.length, sb.length);
  const maxLen = Math.max(sa.length, sb.length);
  const prefixBoost =
    sa.startsWith(sb) || sb.startsWith(sa) ? Math.min(1, minLen / Math.max(1, maxLen)) : 0;

  return Math.max(0, Math.min(1, 0.55 * dice + 0.35 * bigramDice + 0.1 * prefixBoost));
}

/** Name similarity (0..1) aware of version suffixes and word/bigram overlap. */
export function nameSimilarity(a: string, b: string): number {
  return nameSimilarityPrepared(prepareName(a), prepareName(b));
}

function crcSignatureFor(asset: Asset): string {
  const fileCrcs = asset.contents
    .filter((e) => !e.isDir && e.crc32)
    .map((e) => `${e.crc32}:${e.size}`)
    .sort()
    .join("|");
  return fileCrcs ? `${asset.sourceSize}#${fileCrcs}` : "";
}

/**
 * Rank visually/metadata-similar assets using pHash, palette distance, and name
 * affinity. Assets without extracted visual features only match strong name
 * relatives in the same folder instead of flooding results with fake 100% hits.
 */
export function findSimilarAssets(target: Asset, all: Asset[], maxResults = 6): {
  asset: Asset;
  distance: number;
  similarityPct: number;
}[] {
  const targetSig = crcSignatureFor(target);
  const targetHasPhash = target.phash.length >= 8;
  const targetHasPalette = target.dominantColors.length > 0;
  const targetFolder = target.folder.trim().toLowerCase();

  const scored = all
    .filter((a) => !a.trashed && a.id !== target.id)
    .map((asset) => {
      const assetHasPhash = asset.phash.length >= 8;
      const assetHasPalette = asset.dominantColors.length > 0;
      const phashUsable = targetHasPhash && assetHasPhash;
      const paletteUsable = targetHasPalette && assetHasPalette;
      const visualUsable = phashUsable || paletteUsable;
      const nameSim = nameSimilarity(target.name, asset.name);
      const sameFolder = targetFolder.length > 0 && asset.folder.trim().toLowerCase() === targetFolder;
      const sameSig = targetSig.length > 0 && targetSig === crcSignatureFor(asset);

      if (!visualUsable && !sameSig) {
        if (!sameFolder || nameSim < 0.72) return null;
        return {
          asset,
          similar: nameSim,
        };
      }
      if (visualUsable && !phashUsable && !paletteUsable) {
        // Target has features but this candidate does not yet: require a strong
        // same-folder name match rather than reporting an inflated visual score.
        if (!sameFolder || nameSim < 0.8) return null;
      }

      let weighted = 0;
      let weights = 0;
      if (phashUsable) {
        const bits = Math.min(target.phash.length, asset.phash.length) * 4;
        const phashSim = Math.max(0, 1 - hammingDistanceHex(target.phash, asset.phash) / bits);
        weighted += phashSim * 0.55;
        weights += 0.55;
      }
      if (paletteUsable) {
        weighted += paletteSimilarity(target.dominantColors, asset.dominantColors) * 0.3;
        weights += 0.3;
      }
      if (nameSim > 0) {
        weighted += nameSim * 0.15;
        weights += 0.15;
      }
      let similar = weights > 0 ? weighted / weights : 0;
      if (sameFolder) similar += nameSim * 0.04;
      if (sameSig) similar = Math.max(similar, 0.95);
      similar = Math.min(1, similar);
      if (similar < 0.58) return null;
      return { asset, similar };
    })
    .filter((item): item is { asset: Asset; similar: number } => item !== null);

  return scored
    .sort((x, y) => y.similar - x.similar || x.asset.name.localeCompare(y.asset.name))
    .slice(0, maxResults)
    .map(({ asset, similar }) => {
      const pct = Math.round(similar * 100);
      return { asset, distance: 100 - pct, similarityPct: pct };
    });
}

export function inferArchiveFormat(ext: string): ArchiveFormat {
  const lower = ext.toLowerCase().replace(/^\./, "");
  if (lower === "7z") return "7z";
  if (lower === "rar") return "rar";
  if (lower === "zip") return "zip";
  if (lower === "tar" || lower === "tgz" || lower === "tar.gz") return "tar";
  return "unknown";
}

/**
 * Suggest unstacked pairs that look like versions of each other.
 *
 * Signals are combined instead of relying on a single metric:
 *  - identical embedded-file CRC signatures (exact duplicate payloads)
 *  - perceptual hash similarity (both hashes must be present; an empty hash is
 *    never treated as a 100% match)
 *  - dominant palette similarity
 *  - version-aware name similarity (same folder carries extra weight)
 */
interface PreparedStackAsset {
  asset: Asset;
  sig: string;
  phash: string;
  phashLower: string;
  hasPhash: boolean;
  hasPalette: boolean;
  palette: string[];
  folderLower: string;
  name: PreparedName;
}

interface StackPairScore {
  similarity: number;
  sameCrc: boolean;
}

/** Libraries above this size switch from exhaustive pairing to bucketed candidates. */
const AUTO_STACK_EXACT_LIMIT = 1500;
const AUTO_STACK_MAX_CANDIDATE_PAIRS = 250_000;

/**
 * Rank visually/metadata-similar pairs of live assets for auto-stacking.
 * Shared descriptors (CRC signatures, normalized pHash, palette colors, and
 * name stems/bigrams) are precomputed once per asset. Libraries larger than
 * `AUTO_STACK_EXACT_LIMIT` use banded pHash/name/folder buckets instead of
 * comparing every pair, keeping the scan near-linear as the catalog grows.
 */
export function findAutoStackSuggestions(
  assets: Asset[],
  dismissedIds: string[] = [],
  visualThreshold = 88,
): AutoStackSuggestion[] {
  const live = assets.filter((a) => !a.trashed);
  if (live.length === 0) return [];
  const dismissed = new Set(dismissedIds);
  const phashThreshold = Math.max(1, Math.min(100, visualThreshold)) / 100;

  const prepared: PreparedStackAsset[] = live.map((asset) => {
    const phash = asset.phash.trim();
    return {
      asset,
      sig: crcSignatureFor(asset),
      phash,
      phashLower: phash.toLowerCase(),
      hasPhash: phash.length >= 8,
      hasPalette: asset.dominantColors.length > 0,
      palette: normalizePaletteColors(asset.dominantColors),
      folderLower: asset.folder.trim().toLowerCase(),
      name: prepareName(asset.name),
    };
  });

  const scorePair = (a: PreparedStackAsset, b: PreparedStackAsset): StackPairScore | null => {
    const sameCrc = a.sig.length > 0 && a.sig === b.sig;
    if (sameCrc) return { similarity: 1, sameCrc: true };

    const sameFolder = a.folderLower.length > 0 && a.folderLower === b.folderLower;
    const hasPalette = a.hasPalette && b.hasPalette;
    let similarity = 0;

    if (a.hasPhash && b.hasPhash) {
      const bits = Math.min(a.phash.length, b.phash.length) * 4;
      const phashSim = Math.max(0, 1 - hammingDistanceHex(a.phash, b.phash) / bits);
      if (phashSim >= phashThreshold) {
        // Very close visual fingerprints: palette/name only fine-tune the score.
        similarity = hasPalette
          ? phashSim * 0.8 + paletteSimilarityPrepared(a.palette, b.palette) * 0.2
          : phashSim;
      } else if (hasPalette && phashSim >= 0.72) {
        const nameSim = nameSimilarityPrepared(a.name, b.name);
        if (nameSim >= 0.55 || sameFolder) {
          similarity =
            phashSim * 0.55 +
            paletteSimilarityPrepared(a.palette, b.palette) * 0.25 +
            nameSim * 0.2;
        }
      } else if (sameFolder) {
        const nameSim = nameSimilarityPrepared(a.name, b.name);
        if (nameSim >= 0.86) {
          const palSim = hasPalette ? paletteSimilarityPrepared(a.palette, b.palette) : 0;
          similarity = 0.45 * nameSim + 0.35 * phashSim + 0.2 * palSim;
        }
      }
    } else if (sameFolder || hasPalette) {
      // Assets still waiting for visual indexing: lean on name + palette.
      const palSim = hasPalette ? paletteSimilarityPrepared(a.palette, b.palette) : 0;
      if (sameFolder || palSim >= 0.62) {
        const nameSim = a.name.stem && b.name.stem ? nameSimilarityPrepared(a.name, b.name) : 0;
        if (hasPalette && nameSim >= 0.78 && palSim >= 0.62) {
          similarity = nameSim * 0.55 + palSim * 0.45;
        } else if (sameFolder && nameSim >= 0.87) {
          similarity = nameSim * 0.8 + palSim * 0.2;
        } else if (hasPalette && nameSim >= 0.45 && palSim >= 0.9) {
          similarity = palSim * 0.75 + nameSim * 0.25;
        }
      }
    }

    if (sameFolder && similarity > 0) {
      similarity = Math.min(1, similarity + 0.02);
    }
    if (similarity < 0.72) return null;
    return { similarity, sameCrc: false };
  };

  const suggestions: AutoStackSuggestion[] = [];
  const seenPairs = new Set<string>();

  const consider = (a: PreparedStackAsset, b: PreparedStackAsset, dedupe: boolean) => {
    const assetA = a.asset;
    const assetB = b.asset;
    if (assetA.stackKey && assetB.stackKey && assetA.stackKey === assetB.stackKey) return;
    let pairKey: string | null = null;
    const getPairKey = () => {
      if (pairKey === null) {
        pairKey = assetA.id < assetB.id
          ? `${assetA.id}__${assetB.id}`
          : `${assetB.id}__${assetA.id}`;
      }
      return pairKey;
    };
    if (dedupe) {
      const key = getPairKey();
      if (seenPairs.has(key)) return;
      seenPairs.add(key);
    }
    if (dismissed.size > 0 && dismissed.has(getPairKey())) return;
    const scored = scorePair(a, b);
    if (!scored) return;
    // Prefer .7z or smaller file as target cover
    const aWins =
      (assetA.archiveFormat === "7z" && assetB.archiveFormat !== "7z") ||
      (assetA.archiveFormat === assetB.archiveFormat && assetA.fileSize <= assetB.fileSize);
    suggestions.push({
      id: getPairKey(),
      targetId: aWins ? assetA.id : assetB.id,
      sourceId: aWins ? assetB.id : assetA.id,
      reason: scored.sameCrc ? "identical_crc" : "visual_match",
      similarityPct: scored.sameCrc ? 100 : Math.round(scored.similarity * 100),
    });
  };

  if (prepared.length <= AUTO_STACK_EXACT_LIMIT) {
    for (let i = 0; i < prepared.length; i++) {
      for (let j = i + 1; j < prepared.length; j++) {
        consider(prepared[i], prepared[j], false);
      }
    }
  } else {
    const sigBuckets = new Map<string, number[]>();
    const versionBuckets = new Map<string, number[]>();
    const phashBuckets = new Map<string, number[]>();
    const stemBuckets = new Map<string, number[]>();
    const folderBuckets = new Map<string, number[]>();
    const prefixBuckets = new Map<string, number[]>();
    const tokenBuckets = new Map<string, number[]>();
    const addToBucket = (map: Map<string, number[]>, key: string, index: number) => {
      const list = map.get(key);
      if (list) list.push(index);
      else map.set(key, [index]);
    };
    prepared.forEach((entry, index) => {
      if (entry.sig) addToBucket(sigBuckets, entry.sig, index);
      if (entry.name.versionKey) addToBucket(versionBuckets, entry.name.versionKey, index);
      if (entry.hasPhash) {
        // Eight non-overlapping byte bands: two 64-bit hashes within the default
        // 88% similarity threshold (<= 7 differing bits) must share one band.
        for (let offset = 0; offset + 2 <= entry.phashLower.length; offset += 2) {
          addToBucket(
            phashBuckets,
            `${offset}:${entry.phashLower.slice(offset, offset + 2)}`,
            index,
          );
        }
      }
      if (entry.name.stem) {
        addToBucket(stemBuckets, entry.name.stem, index);
        const prefix = entry.name.stem.slice(0, 3);
        if (prefix) addToBucket(prefixBuckets, prefix, index);
        const firstToken = entry.name.tokens.values().next().value as string | undefined;
        if (firstToken) addToBucket(tokenBuckets, firstToken, index);
      }
      if (entry.folderLower) addToBucket(folderBuckets, entry.folderLower, index);
    });

    // Exact CRC, version, and perceptual-hash buckets carry the strongest signal,
    // so evaluate them before broad folder/name buckets can consume the pair budget.
    const orderedBuckets = [
      sigBuckets,
      versionBuckets,
      phashBuckets,
      stemBuckets,
      folderBuckets,
      prefixBuckets,
      tokenBuckets,
    ];
    let evaluated = 0;
    outer: for (const buckets of orderedBuckets) {
      for (const indices of buckets.values()) {
        if (indices.length < 2) continue;
        // Pathologically large buckets (e.g. every mockup in one folder) are capped
        // so a single bucket cannot reintroduce quadratic work.
        const members = indices.length > 400 ? indices.slice(0, 400) : indices;
        for (let i = 0; i < members.length; i++) {
          for (let j = i + 1; j < members.length; j++) {
            if (evaluated >= AUTO_STACK_MAX_CANDIDATE_PAIRS) break outer;
            evaluated++;
            consider(prepared[members[i]], prepared[members[j]], true);
          }
        }
      }
    }
  }

  return suggestions.sort((x, y) => {
    if (x.reason !== y.reason) return x.reason === "identical_crc" ? -1 : 1;
    return y.similarityPct - x.similarityPct;
  });
}

/**
 * Desktop hydration loads a small first page for fast paint, then pages with a
 * larger size. Page 1 at the larger size overlaps the rows already shown, so
 * skip that prefix instead of advancing to page 2 (which would leave a gap).
 */
export function sliceHydratedPage<T>(items: T[], page: number, alreadyLoaded: number): T[] {
  return page === 1 && alreadyLoaded > 0 ? items.slice(alreadyLoaded) : items;
}
