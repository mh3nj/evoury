import type { Asset } from "../../types/evoury";
import { colorDistance } from "../catalog-logic";

export interface SemanticResult {
  asset: Asset;
  score: number;
  matchedConcepts: string[];
}

const COLOR_ANCHORS: { word: string; hex: string; aliases: string[] }[] = [
  { word: "terracotta", hex: "#A66544", aliases: ["clay", "rust", "warm", "earthy", "ochre"] },
  { word: "cream", hex: "#E4DDD2", aliases: ["ivory", "beige", "linen", "light", "soft daylight", "minimal"] },
  { word: "charcoal", hex: "#46423E", aliases: ["dark", "matte", "obsidian", "moody", "black"] },
  { word: "slate", hex: "#2A4B5C", aliases: ["blue", "cool", "steel", "navy"] },
  { word: "teal", hex: "#245156", aliases: ["petrol", "deep green", "sea", "cyan"] },
  { word: "brass", hex: "#B49A6A", aliases: ["gold", "bronze", "metallic", "luxury"] },
];

const SYNONYM_GROUPS: string[][] = [
  ["minimal", "minimalist", "clean", "editorial", "modern", "studio"],
  ["daylight", "sunlight", "soft", "natural", "bright", "airy"],
  ["packaging", "box", "sleeve", "unboxing", "product"],
  ["poster", "print", "exhibition", "identity", "brand", "graphic"],
  ["stationery", "letterhead", "card", "envelope", "paper"],
  ["3d", "render", "lamp", "sculptural", "mesh", "obj", "model"],
  ["texture", "material", "ceramic", "surface", "swatch", "board"],
  ["script", "code", "automation", "jsx", "extendscript"],
  ["font", "type", "typography", "typeface", "serif", "sans"],
];

const STOP_WORDS = new Set([
  "in",
  "on",
  "of",
  "with",
  "the",
  "an",
  "for",
  "and",
  "to",
  "by",
  "at",
  "is",
  "it",
  "or",
  "as",
  "from",
]);

function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function expandQueryTokens(query: string): string[] {
  const raw = tokenizeQuery(query);
  const expanded = new Set(raw);
  for (const tok of raw) {
    for (const group of SYNONYM_GROUPS) {
      if (group.includes(tok)) {
        group.forEach((g) => expanded.add(g));
      }
    }
  }
  return Array.from(expanded);
}

/** Build descriptive natural-language concepts directly from an asset's perceptual colors + metadata. */
export function buildAssetConcepts(asset: Asset): string[] {
  const concepts = new Set<string>();
  const textBlob = [
    asset.name,
    asset.folder,
    asset.notes,
    asset.viewerKind,
    asset.archiveFormat,
    ...asset.tags,
    ...asset.autoTags,
    ...asset.contents.map((e) => e.path),
  ]
    .join(" ")
    .toLowerCase();

  for (const w of textBlob.split(/[^a-z0-9]+/)) {
    if (w.length >= 2) concepts.add(w);
  }
  for (const hex of asset.dominantColors) {
    for (const anchor of COLOR_ANCHORS) {
      if (colorDistance(hex, anchor.hex) < 95) {
        concepts.add(anchor.word);
        anchor.aliases.forEach((a) => concepts.add(a));
      }
    }
  }
  return Array.from(concepts);
}

/** Offline local semantic search scoring normalized overlap across expanded concepts & color descriptors. */
export function semanticSearchAssets(
  assets: Asset[],
  query: string,
): SemanticResult[] {
  const live = assets.filter((a) => !a.trashed);
  const trimmed = query.trim();
  if (!trimmed) return [];

  const qRaw = tokenizeQuery(trimmed);
  const qExpanded = expandQueryTokens(trimmed);
  if (qExpanded.length === 0) return [];

  return live
    .map((asset) => {
      const concepts = new Set(buildAssetConcepts(asset));
      const matched: string[] = [];
      let hits = 0;
      for (const tok of qRaw) {
        if (concepts.has(tok)) {
          hits += 2;
          matched.push(tok);
        } else {
          // Check synonym match
          const syn = SYNONYM_GROUPS.find((g) => g.includes(tok));
          const foundSyn = syn?.find((s) => concepts.has(s));
          if (foundSyn) {
            hits += 1.25;
            matched.push(foundSyn);
          }
        }
      }
      // Phrase check against color aliases (e.g. "soft daylight")
      const lowerQ = trimmed.toLowerCase();
      for (const anchor of COLOR_ANCHORS) {
        if (anchor.aliases.some((a) => a.includes(" ") && lowerQ.includes(a))) {
          if (concepts.has(anchor.word)) {
            hits += 1.2;
            if (!matched.includes(anchor.word)) matched.push(anchor.word);
          }
        }
      }

      const denom = Math.max(1, qRaw.length * 2);
      const score = Math.min(1, hits / denom);
      return {
        asset,
        score: Number(score.toFixed(2)),
        matchedConcepts: Array.from(new Set(matched)),
      };
    })
    .filter((r) => r.score > 0)
    .sort((x, y) => y.score - x.score || y.asset.rating - x.asset.rating);
}
