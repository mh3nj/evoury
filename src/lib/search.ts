import type { Asset } from "../types/evoury";
import { matchesDominantColor, normalizeHexColor } from "./catalog-logic";
import { hasPreview } from "./preview-url";

export interface ColorQuery {
  hex: string;
  /** Perceptual Delta-E tolerance (defaults to 26). */
  tolerance: number;
}

interface ParsedQuery {
  terms: string[];
  formats: string[];
  tags: string[];
  inFiles: string[];
  has: string[];
  states: string[];
  colors: ColorQuery[];
  minRating: number;
  favoriteOnly: boolean;
}

const DEFAULT_COLOR_TOLERANCE = 26;

/**
 * Parse FTS5-style query supporting field operators like
 * format:7z tag:"Has Fonts" in:Roboto.ttf has:license rating>=4 color:#A66544~30
 */
export function parseSearchQuery(raw: string): ParsedQuery {
  const parsed: ParsedQuery = {
    terms: [],
    formats: [],
    tags: [],
    inFiles: [],
    has: [],
    states: [],
    colors: [],
    minRating: 0,
    favoriteOnly: false,
  };
  const tokenRe = /(\w+)(>=|<=|:|=)(?:"([^"]+)"|(\S+))|"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(raw)) !== null) {
    if (match[1]) {
      const key = match[1].toLowerCase();
      const val = (match[3] ?? match[4] ?? "").toLowerCase();
      if (key === "format" || key === "ext") parsed.formats.push(val);
      else if (key === "tag") parsed.tags.push(val);
      else if (key === "in" || key === "file") parsed.inFiles.push(val);
      else if (key === "has") parsed.has.push(val);
      else if (key === "state" || key === "integrity") parsed.states.push(val);
      else if (key === "color" || key === "colour") {
        const [hexPart, tolPart] = val.split("~");
        const hex = normalizeHexColor(hexPart);
        if (hex) {
          const parsedTol = tolPart ? parseInt(tolPart, 10) : NaN;
          const tolerance = Number.isFinite(parsedTol)
            ? Math.max(4, Math.min(80, parsedTol))
            : DEFAULT_COLOR_TOLERANCE;
          parsed.colors.push({ hex, tolerance });
        }
      } else if (key === "rating") parsed.minRating = Math.max(parsed.minRating, parseInt(val, 10) || 0);
      else if (key === "fav" || key === "favorite") parsed.favoriteOnly = val === "true" || val === "1" || val === "yes";
      else parsed.terms.push(`${key}:${val}`);
    } else {
      const term = (match[5] ?? match[6] ?? "").toLowerCase();
      if (term) parsed.terms.push(term);
    }
  }
  return parsed;
}

export interface SearchHit {
  asset: Asset;
  score: number;
  matchedInside: string[];
}

interface PreparedAsset {
  nameLower: string;
  folderLower: string;
  notesLower: string;
  allTags: string[];
  contentPaths: string[];
  contentLower: string[];
}

// Typing in the library search recomputes hits on every keystroke. Asset objects
// are replaced immutably on edits, so caching lowercased strings in a WeakMap
// keeps repeated searches cheap without retaining stale entries.
const preparedAssetCache = new WeakMap<Asset, PreparedAsset>();

function prepareAssetForSearch(asset: Asset): PreparedAsset {
  const cached = preparedAssetCache.get(asset);
  if (cached) return cached;
  const contentPaths = asset.contents.filter((e) => !e.isDir).map((e) => e.path);
  const prepared: PreparedAsset = {
    nameLower: asset.name.toLowerCase(),
    folderLower: asset.folder.toLowerCase(),
    notesLower: asset.notes.toLowerCase(),
    allTags: [...asset.tags, ...asset.autoTags].map((t) => t.toLowerCase()),
    contentPaths,
    contentLower: contentPaths.map((p) => p.toLowerCase()),
  };
  preparedAssetCache.set(asset, prepared);
  return prepared;
}

function matchesContentPath(p: string, term: string): boolean {
  if (p.includes(term)) return true;
  const dot = term.lastIndexOf(".");
  if (dot > 0 && dot < term.length - 1) {
    const stem = term.slice(0, dot);
    const ext = term.slice(dot);
    return p.includes(stem) && p.endsWith(ext);
  }
  return false;
}

/**
 * Full-text tokenized search across asset metadata AND embedded archive contents
 * (mirroring SQLite FTS5 over assets + package_files).
 */
export function searchAssetsFTS(assets: Asset[], rawQuery: string): SearchHit[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return assets.map((asset) => ({ asset, score: 1, matchedInside: [] }));
  }
  const q = parseSearchQuery(trimmed);
  const hits: SearchHit[] = [];

  for (const asset of assets) {
    if (q.favoriteOnly && !asset.favorite) continue;
    if (q.minRating > 0 && asset.rating < q.minRating) continue;
    if (q.formats.length > 0 && !q.formats.includes(asset.archiveFormat.toLowerCase())) continue;
    if (q.states.length > 0 && !q.states.some((s) => asset.integrity.toLowerCase().includes(s))) continue;
    if (
      q.colors.length > 0 &&
      !q.colors.every((c) => matchesDominantColor(asset, c.hex, c.tolerance))
    ) {
      continue;
    }

    const { nameLower, folderLower, notesLower, allTags, contentPaths, contentLower } =
      prepareAssetForSearch(asset);
    if (q.tags.length > 0 && !q.tags.every((t) => allTags.some((at) => at.includes(t)))) continue;

    if (q.has.length > 0) {
      let hasOk = true;
      for (const h of q.has) {
        if (h === "font" || h === "fonts") {
          hasOk = allTags.includes("has fonts");
        } else if (h === "license") {
          hasOk = !allTags.includes("missing license");
        } else if (h === "sidecar") {
          hasOk = asset.hasSidecar;
        } else if (h === "psd") {
          hasOk = allTags.includes("contains psd");
        } else if (h === "preview") {
          hasOk = hasPreview(asset);
        }
        if (!hasOk) break;
      }
      if (!hasOk) continue;
    }

    const matchedInside: string[] = [];
    if (q.inFiles.length > 0) {
      let inOk = true;
      for (const needle of q.inFiles) {
        const matches = contentPaths.filter((p) => matchesContentPath(p.toLowerCase(), needle));
        if (matches.length === 0) {
          inOk = false;
          break;
        }
        matches.slice(0, 3).forEach((m) => {
          if (!matchedInside.includes(m)) matchedInside.push(m);
        });
      }
      if (!inOk) continue;
    }

    let score = 1;
    let termsOk = true;

    for (const term of q.terms) {
      let matched = false;
      if (nameLower.includes(term)) {
        score += nameLower.startsWith(term) ? 12 : 8;
        matched = true;
      }
      if (folderLower.includes(term)) {
        score += 3;
        matched = true;
      }
      if (allTags.some((t) => t.includes(term))) {
        score += 5;
        matched = true;
      }
      if (notesLower.includes(term)) {
        score += 2;
        matched = true;
      }
      const insideIdx = contentLower.findIndex((p) => matchesContentPath(p, term));
      if (insideIdx >= 0) {
        score += 6;
        matched = true;
        contentPaths
          .filter((p, idx) => matchesContentPath(contentLower[idx], term))
          .slice(0, 3)
          .forEach((m) => {
            if (!matchedInside.includes(m)) matchedInside.push(m);
          });
      }
      if (!matched) {
        termsOk = false;
        break;
      }
    }

    if (termsOk) {
      hits.push({ asset, score, matchedInside });
    }
  }

  return hits.sort((a, b) => b.score - a.score || a.asset.name.localeCompare(b.asset.name));
}
