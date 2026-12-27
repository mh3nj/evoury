export interface CubeLut {
  title: string;
  size: number;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  data: [number, number, number][];
}

export interface CmykColor {
  c: number;
  m: number;
  y: number;
  k: number;
}

export interface GamutReport {
  hex: string;
  cmyk: CmykColor;
  totalInkPct: number;
  outOfGamut: boolean;
  reason: string | null;
}

export const BUILTIN_LUTS: { id: string; name: string; description: string; cube: string }[] = [
  {
    id: "neutral",
    name: "Studio Neutral",
    description: "Identity 3D LUT (no color shift)",
    cube: `TITLE "Studio Neutral"
LUT_3D_SIZE 2
0.0 0.0 0.0
1.0 0.0 0.0
0.0 1.0 0.0
1.0 1.0 0.0
0.0 0.0 1.0
1.0 0.0 1.0
0.0 1.0 1.0
1.0 1.0 1.0`,
  },
  {
    id: "warm-editorial",
    name: "Warm Editorial Film",
    description: "Soft ivory highlights, warm midtones, lifted shadow blacks",
    cube: `TITLE "Warm Editorial Film"
LUT_3D_SIZE 2
0.06 0.04 0.03
0.98 0.08 0.04
0.09 0.92 0.05
1.00 0.94 0.14
0.08 0.06 0.84
0.95 0.10 0.82
0.10 0.92 0.86
1.00 0.97 0.90`,
  },
  {
    id: "cool-architectural",
    name: "Cool Architectural Slate",
    description: "Muted saturation with crisp steel-blue shadows",
    cube: `TITLE "Cool Architectural Slate"
LUT_3D_SIZE 2
0.02 0.04 0.08
0.88 0.10 0.14
0.08 0.88 0.18
0.90 0.93 0.24
0.06 0.12 0.94
0.86 0.16 0.92
0.12 0.90 0.96
0.94 0.96 1.00`,
  },
  {
    id: "kodak-matte",
    name: "Print Matte 2383",
    description: "Classic print-emulation matte roll-off with gentle teal shadows",
    cube: `TITLE "Print Matte 2383"
LUT_3D_SIZE 2
0.05 0.07 0.08
0.92 0.09 0.07
0.07 0.86 0.12
0.96 0.90 0.20
0.05 0.10 0.80
0.88 0.12 0.78
0.09 0.88 0.84
0.97 0.95 0.90`,
  },
];

/** Parse a standard Adobe/Resolve .cube 3D LUT file. */
export function parseCubeLut(raw: string): CubeLut | null {
  const lines = raw.split(/\r?\n/);
  let title = "Untitled LUT";
  let size = 0;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  const data: [number, number, number][] = [];

  for (const line of lines) {
    const clean = line.split("#")[0].trim();
    if (!clean) continue;
    if (clean.startsWith("TITLE")) {
      const m = clean.match(/TITLE\s+"?([^"]+)"?/i);
      if (m) title = m[1].trim();
      continue;
    }
    if (clean.startsWith("LUT_3D_SIZE")) {
      size = parseInt(clean.split(/\s+/)[1] ?? "0", 10);
      continue;
    }
    if (clean.startsWith("DOMAIN_MIN")) {
      const p = clean.split(/\s+/).slice(1).map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) domainMin = [p[0], p[1], p[2]];
      continue;
    }
    if (clean.startsWith("DOMAIN_MAX")) {
      const p = clean.split(/\s+/).slice(1).map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) domainMax = [p[0], p[1], p[2]];
      continue;
    }
    const nums = clean.split(/\s+/).map(Number);
    if (nums.length === 3 && nums.every(Number.isFinite)) {
      data.push([nums[0], nums[1], nums[2]]);
    }
  }

  if (size < 2 || data.length < size * size * size) return null;
  return { title, size, domainMin, domainMax, data: data.slice(0, size * size * size) };
}

/** Trilinearly interpolate an RGB value (0..1) through a parsed 3D LUT. */
export function applyLutToRgb(
  r: number,
  g: number,
  b: number,
  lut: CubeLut,
): [number, number, number] {
  const s = lut.size;
  const max = s - 1;
  const norm = (v: number, i: number) => {
    const span = lut.domainMax[i] - lut.domainMin[i] || 1;
    return Math.max(0, Math.min(1, (v - lut.domainMin[i]) / span)) * max;
  };
  const nr = norm(r, 0);
  const ng = norm(g, 1);
  const nb = norm(b, 2);

  const r0 = Math.floor(nr), r1 = Math.min(max, r0 + 1), fr = nr - r0;
  const g0 = Math.floor(ng), g1 = Math.min(max, g0 + 1), fg = ng - g0;
  const b0 = Math.floor(nb), b1 = Math.min(max, b0 + 1), fb = nb - b0;

  const at = (ri: number, gi: number, bi: number) => lut.data[ri + gi * s + bi * s * s];
  const lerp = (a: number, c: number, t: number) => a + (c - a) * t;
  const lerp3 = (a: [number, number, number], c: [number, number, number], t: number): [number, number, number] => [
    lerp(a[0], c[0], t),
    lerp(a[1], c[1], t),
    lerp(a[2], c[2], t),
  ];

  const c00 = lerp3(at(r0, g0, b0), at(r1, g0, b0), fr);
  const c10 = lerp3(at(r0, g1, b0), at(r1, g1, b0), fr);
  const c01 = lerp3(at(r0, g0, b1), at(r1, g0, b1), fr);
  const c11 = lerp3(at(r0, g1, b1), at(r1, g1, b1), fr);
  const c0 = lerp3(c00, c10, fg);
  const c1 = lerp3(c01, c11, fg);
  const out = lerp3(c0, c1, fb);
  return [
    Math.max(0, Math.min(1, out[0])),
    Math.max(0, Math.min(1, out[1])),
    Math.max(0, Math.min(1, out[2])),
  ];
}

export function hexToCmyk(hex: string): CmykColor {
  const clean = hex.replace(/^#/, "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 0.999) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: Math.round(((1 - r - k) / (1 - k)) * 100),
    m: Math.round(((1 - g - k) / (1 - k)) * 100),
    y: Math.round(((1 - b - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  };
}

/** Estimate whether a hex color is likely outside typical FOGRA39 / SWOP coated CMYK press gamut. */
export function analyzeGamut(hex: string): GamutReport {
  const clean = hex.replace(/^#/, "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const cmyk = hexToCmyk(hex);
  const totalInkPct = cmyk.c + cmyk.m + cmyk.y + cmyk.k;

  if (sat > 0.82 && max > 0.8 && (g > 0.72 || b > 0.78 || (r > 0.9 && g < 0.2))) {
    return {
      hex,
      cmyk,
      totalInkPct,
      outOfGamut: true,
      reason: "High-chroma RGB tone may shift dull in coated CMYK print.",
    };
  }
  if (totalInkPct > 300) {
    return {
      hex,
      cmyk,
      totalInkPct,
      outOfGamut: true,
      reason: `Total ink coverage (${totalInkPct}%) exceeds 300% TAC limit.`,
    };
  }
  return { hex, cmyk, totalInkPct, outOfGamut: false, reason: null };
}

/** Build a simple perceptual swatch summary by bucketing sampled RGB pixels. */
export function quantizePixelsToPalette(pixels: Uint8ClampedArray, maxColors = 6): string[] {
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  const step = Math.max(4, Math.floor(pixels.length / (4 * 4000)) * 4);
  for (let i = 0; i < pixels.length; i += step) {
    if (pixels[i + 3] < 128) continue;
    const rq = Math.round(pixels[i] / 32) * 32;
    const gq = Math.round(pixels[i + 1] / 32) * 32;
    const bq = Math.round(pixels[i + 2] / 32) * 32;
    const key = `${rq},${gq},${bq}`;
    const cur = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
    cur.r += pixels[i];
    cur.g += pixels[i + 1];
    cur.b += pixels[i + 2];
    cur.count += 1;
    buckets.set(key, cur);
  }
  const hex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, maxColors)
    .map((b) => `#${hex(b.r / b.count)}${hex(b.g / b.count)}${hex(b.b / b.count)}`.toUpperCase());
}
