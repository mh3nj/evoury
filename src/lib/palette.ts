/**
 * Client-side visual feature extraction for library assets.
 *
 * Loads an asset's thumbnail/full preview through the same URL helper the
 * cards use, samples it on a small canvas, and derives:
 *  - a merged dominant-color palette (stored in `asset.dominantColors`)
 *  - a 64-bit difference hash (stored hex-encoded in `asset.phash`)
 *
 * The pure helpers (`paletteFromPixels`, `dhashFromPixels`) have no DOM
 * dependency so they can be unit-tested in Node.
 */
import { colorDistance } from "./catalog-logic";
import { assetThumbSrc } from "./preview-url";
import type { Asset } from "../types/evoury";

export interface ExtractedImageFeatures {
  dominantColors: string[];
  phash: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const channel = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

interface ColorBucket {
  r: number;
  g: number;
  b: number;
  count: number;
}

/**
 * Build a compact palette from RGBA pixel data. Pixels are grouped into coarse
 * RGB buckets, then near-identical buckets are merged in perceptual distance
 * so the final swatches are distinct and ordered by coverage.
 */
export function paletteFromPixels(pixels: Uint8ClampedArray, maxColors = 6): string[] {
  const buckets = new Map<string, ColorBucket>();
  const pixelCount = Math.floor(pixels.length / 4);
  // Sample at most ~12k pixels so huge preview buffers stay cheap.
  const stride = Math.max(1, Math.floor(pixelCount / 12_000));

  for (let p = 0; p < pixelCount; p += stride) {
    const i = p * 4;
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const cur = buckets.get(key);
    if (cur) {
      cur.r += r;
      cur.g += g;
      cur.b += b;
      cur.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }

  const averages = Array.from(buckets.values())
    .map((b) => ({
      r: b.r / b.count,
      g: b.g / b.count,
      b: b.b / b.count,
      count: b.count,
    }))
    .sort((a, b) => b.count - a.count);

  const merged: ColorBucket[] = [];
  for (const candidate of averages) {
    const candidateHex = rgbToHex(candidate.r, candidate.g, candidate.b);
    const near = merged.find((m) => {
      const mHex = rgbToHex(m.r / m.count, m.g / m.count, m.b / m.count);
      return colorDistance(candidateHex, mHex) < 9;
    });
    if (near) {
      near.r += candidate.r * candidate.count;
      near.g += candidate.g * candidate.count;
      near.b += candidate.b * candidate.count;
      near.count += candidate.count;
    } else {
      merged.push({
        r: candidate.r * candidate.count,
        g: candidate.g * candidate.count,
        b: candidate.b * candidate.count,
        count: candidate.count,
      });
    }
  }

  return merged
    .sort((a, b) => b.count - a.count)
    .slice(0, Math.max(1, maxColors))
    .map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));
}

/**
 * 64-bit difference hash from a 9x8 grayscale grid. Returns 16 lowercase hex
 * characters (MSB-first), compatible with `hammingDistanceHex`.
 */
export function dhashFromGrayscale(gray: Uint8ClampedArray | number[], width = 9, height = 8): string {
  let bits = "";
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      const left = gray[y * width + x] ?? 0;
      const right = gray[y * width + x + 1] ?? 0;
      bits += left > right ? "1" : "0";
    }
  }
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) {
    hex += parseInt(bits.slice(i, i + 4).padEnd(4, "0"), 2).toString(16);
  }
  return hex.padEnd(16, "0").slice(0, 16);
}

/** Derive a difference hash directly from RGBA pixels sampled onto a 9x8 grid. */
export function dhashFromPixels(pixels: Uint8ClampedArray, width = 9, height = 8): string {
  const gray = new Array<number>(width * height).fill(0);
  const count = Math.min(width * height, Math.floor(pixels.length / 4));
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    gray[i] = 0.299 * pixels[o] + 0.587 * pixels[o + 1] + 0.114 * pixels[o + 2];
  }
  return dhashFromGrayscale(gray, width, height);
}

function loadImage(src: string, useCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image failed to load"));
    img.src = src;
  });
}

async function loadImageWithFallback(src: string): Promise<HTMLImageElement> {
  try {
    return await loadImage(src, true);
  } catch {
    // Same-origin / blob / data URLs do not need CORS; give them a second try.
    return loadImage(src, false);
  }
}

function sampleImage(img: HTMLImageElement, width: number, height: number): Uint8ClampedArray | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  } catch {
    // Canvas tainted by a cross-origin image without CORS headers.
    return null;
  }
}

/**
 * Extract palette + perceptual hash from an image URL. Returns null when the
 * image cannot be loaded or read (missing preview, tainted canvas, etc.).
 */
export async function extractImageFeatures(
  src: string | null | undefined,
  maxColors = 6,
): Promise<ExtractedImageFeatures | null> {
  if (!src || typeof document === "undefined" || typeof Image === "undefined") return null;
  let img: HTMLImageElement;
  try {
    img = await loadImageWithFallback(src);
  } catch {
    return null;
  }
  if (!img.naturalWidth && !img.width) return null;

  const palettePixels = sampleImage(img, 48, 48);
  if (!palettePixels) return null;
  const dominantColors = paletteFromPixels(palettePixels, maxColors);

  const hashPixels = sampleImage(img, 9, 8);
  const phash = hashPixels ? dhashFromPixels(hashPixels, 9, 8) : "";

  if (dominantColors.length === 0 && !phash) return null;
  return { dominantColors, phash };
}

type FeatureAsset = Pick<Asset, "previewUrl" | "previewThumbUrl">;

/** Extract palette + perceptual hash for an asset using its thumbnail (or preview fallback). */
export async function extractAssetImageFeatures(
  asset: FeatureAsset,
  maxColors = 6,
): Promise<ExtractedImageFeatures | null> {
  return extractImageFeatures(assetThumbSrc(asset), maxColors);
}
