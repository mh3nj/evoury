import { useEffect, useMemo, useRef, useState } from "react";
import { Palette, RefreshCw, Search, X } from "lucide-react";
import { colorDistance, normalizeHexColor } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { useEvouryStore } from "../store/useEvouryStore";

export const COLOR_PRESETS: { hex: string; key: string }[] = [
  { hex: "#2A4B5C", key: "colorSlate" },
  { hex: "#46423E", key: "colorCharcoal" },
  { hex: "#245156", key: "colorTeal" },
  { hex: "#A66544", key: "colorTerracotta" },
  { hex: "#B49A6A", key: "colorBrass" },
  { hex: "#E4DDD2", key: "colorTravertine" },
  { hex: "#B33A3A", key: "" },
  { hex: "#D98C9A", key: "" },
  { hex: "#D99A2B", key: "" },
  { hex: "#6B7A3A", key: "" },
  { hex: "#2F6B4F", key: "" },
  { hex: "#5B9BD5", key: "" },
  { hex: "#3157A6", key: "" },
  { hex: "#7A5AA6", key: "" },
  { hex: "#E8B4B8", key: "" },
  { hex: "#F2E8D5", key: "" },
  { hex: "#1E222A", key: "" },
  { hex: "#F7F7F5", key: "" },
];

/** Library-wide swatch index: most frequent extracted colors, merged when near-identical. */
export function buildLibraryColorIndex(
  assets: { dominantColors: string[]; trashed?: boolean }[],
  limit = 24,
): string[] {
  const counts = new Map<string, number>();
  for (const asset of assets) {
    if (asset.trashed) continue;
    for (const raw of asset.dominantColors) {
      const hex = normalizeHexColor(raw);
      if (!hex) continue;
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  }
  const merged: { hex: string; count: number }[] = [];
  for (const [hex, count] of Array.from(counts.entries()).sort((a, b) => b[1] - a[1])) {
    const near = merged.find((m) => colorDistance(m.hex, hex) < 7);
    if (near) {
      near.count += count;
    } else {
      merged.push({ hex, count });
    }
  }
  return merged
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((m) => m.hex);
}

export function toleranceLabelKey(tolerance: number): "colorToleranceExact" | "colorToleranceClose" | "colorToleranceBroad" {
  if (tolerance <= 16) return "colorToleranceExact";
  if (tolerance <= 34) return "colorToleranceClose";
  return "colorToleranceBroad";
}

export function ColorSearchControl() {
  const {
    assets,
    colorFilter,
    colorTolerance,
    paletteExtracting,
    language,
    setColorFilter,
    setColorTolerance,
    extractPalettes,
  } = useEvouryStore();
  const t = getStrings(language);
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(colorFilter ?? "#A66544");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHexDraft(colorFilter ?? "#A66544");
  }, [colorFilter]);

  useEffect(() => {
    if (!open) return;
    const onDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) setOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const libraryColors = useMemo(() => buildLibraryColorIndex(assets), [assets]);

  const colorCount = useMemo(
    () => assets.filter((a) => !a.trashed && a.dominantColors.length > 0).length,
    [assets],
  );
  const liveCount = useMemo(
    () => assets.filter((a) => !a.trashed).length,
    [assets],
  );

  const activeHex = colorFilter ? normalizeHexColor(colorFilter) : null;
  const draftValidHex = normalizeHexColor(hexDraft);
  const pickerValue = activeHex ?? draftValidHex ?? "#A66544";

  const applyHex = (value: string) => {
    const normalized = normalizeHexColor(value);
    if (!normalized) return;
    setColorFilter(normalized);
    setHexDraft(normalized);
  };

  const swatchClass = (hex: string, active: boolean) =>
    `w-6 h-6 rounded-full transition-transform cursor-pointer ${
      active ? "scale-110" : "hover:scale-110"
    }`;
  const swatchStyle = (hex: string, active: boolean) => ({
    background: hex,
    boxShadow: active
      ? `0 0 0 2px var(--evoury-surface), 0 0 0 3.5px var(--evoury-accent)`
      : "inset 0 0 0 0.5px rgba(128,128,128,0.45)",
  });

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.ariaOpenColorSearch}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={t.colorSearchTitle}
        className="h-7 px-2 rounded-md flex items-center gap-1.5 mac-hover-row cursor-pointer"
        style={{
          color: activeHex ?? "var(--evoury-text-dim)",
          background: open ? "var(--mac-surface-active)" : undefined,
        }}
      >
        {activeHex ? (
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0"
            style={{
              background: activeHex,
              boxShadow: "0 0 0 1.5px var(--evoury-surface), 0 0 0 2.5px var(--evoury-accent)",
            }}
          />
        ) : (
          <Palette className="w-4 h-4" strokeWidth={1.6} />
        )}
        <span className="hidden xl:inline text-[11px] font-medium">
          {activeHex ?? t.colorSearchTitle}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.colorSearchTitle}
          className="mac-popover absolute end-0 top-[calc(100%+8px)] z-50 w-[340px] max-w-[92vw] p-3.5 space-y-3 text-[11px]"
          style={{ color: "var(--evoury-text)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 shrink-0" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
              <span className="font-semibold text-[12px] truncate">{t.colorSearchTitle}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeHex && (
                <button
                  type="button"
                  onClick={() => setColorFilter(null)}
                  className="inline-flex items-center gap-1 text-[10.5px] px-1.5 h-5 rounded mac-hover-row cursor-pointer"
                  style={{ color: "var(--evoury-accent)" }}
                >
                  <X className="w-3 h-3" /> {t.clear}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.ariaCloseColorSearch}
                className="p-1 rounded mac-hover-row cursor-pointer"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-medium" style={{ color: "var(--evoury-text-dim)" }}>
              {t.colorPresetsLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => {
                const label = preset.key
                  ? t[preset.key as keyof typeof t] as string
                  : preset.hex;
                const active = activeHex === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={`${label} (${preset.hex})`}
                    aria-label={`${t.ariaColorFilter}: ${label}`}
                    aria-pressed={active}
                    onClick={() => setColorFilter(active ? null : preset.hex)}
                    className={swatchClass(preset.hex, active)}
                    style={swatchStyle(preset.hex, active)}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-medium" style={{ color: "var(--evoury-text-dim)" }}>
              {t.colorCustomLabel}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={pickerValue}
                aria-label={t.colorCustomLabel}
                onChange={(e) => applyHex(e.target.value)}
                className="w-8 h-7 rounded cursor-pointer bg-transparent"
                style={{ boxShadow: "var(--mac-edge-ring)" }}
              />
              <div className="relative flex-1">
                <input
                  type="text"
                  value={hexDraft}
                  onChange={(e) => {
                    const next = e.target.value;
                    setHexDraft(next);
                    const normalized = normalizeHexColor(next);
                    if (normalized && normalized.length === 7 && next.trim().length >= 6) {
                      setColorFilter(normalized);
                    }
                  }}
                  onBlur={() => {
                    const normalized = normalizeHexColor(hexDraft);
                    if (normalized) setHexDraft(normalized);
                    else setHexDraft(activeHex ?? "#A66544");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") applyHex(hexDraft);
                  }}
                  placeholder={t.colorHexPlaceholder}
                  aria-label={t.colorHexPlaceholder}
                  spellCheck={false}
                  className="mac-input w-full h-7 px-2 font-mono text-[11px] uppercase"
                />
                {draftValidHex && draftValidHex !== activeHex && (
                  <button
                    type="button"
                    onClick={() => applyHex(hexDraft)}
                    className="absolute end-1 top-1/2 -translate-y-1/2 h-5 px-1.5 rounded text-[10px] cursor-pointer"
                    style={{ background: "var(--evoury-accent)", color: "var(--evoury-accent-fg)" }}
                  >
                    <Search className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium" style={{ color: "var(--evoury-text-dim)" }}>
                {t.colorToleranceLabel}
              </span>
              <span className="tabular-nums font-medium" style={{ color: "var(--evoury-accent)" }}>
                {t[toleranceLabelKey(colorTolerance)]} · ΔE {colorTolerance}
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={64}
              step={1}
              value={colorTolerance}
              aria-label={t.colorToleranceLabel}
              onChange={(e) => setColorTolerance(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.colorToleranceExact}</span>
              <span>{t.colorToleranceClose}</span>
              <span>{t.colorToleranceBroad}</span>
            </div>
          </div>

          <div className="space-y-1.5 pt-2" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium" style={{ color: "var(--evoury-text-dim)" }}>
                {t.colorLibraryColors}
                {colorCount > 0 ? ` (${colorCount}/${liveCount})` : ""}
              </span>
              <button
                type="button"
                onClick={() => void extractPalettes()}
                disabled={paletteExtracting}
                className="inline-flex items-center gap-1 text-[10.5px] px-1.5 h-5 rounded mac-hover-row cursor-pointer disabled:opacity-50"
                style={{ color: "var(--evoury-accent)" }}
              >
                <RefreshCw
                  className={`w-3 h-3 ${paletteExtracting ? "animate-spin" : ""}`}
                  strokeWidth={1.7}
                />
                {paletteExtracting ? t.paletteExtracting : t.extractMissingPalettes}
              </button>
            </div>
            {libraryColors.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pe-1">
                {libraryColors.map((hex) => {
                  const active = activeHex === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      aria-label={`${t.ariaColorFilter}: ${hex}`}
                      aria-pressed={active}
                      onClick={() => setColorFilter(active ? null : hex)}
                      className={swatchClass(hex, active)}
                      style={swatchStyle(hex, active)}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="text-[10.5px] leading-relaxed" style={{ color: "var(--evoury-text-dim)" }}>
                {paletteExtracting ? t.paletteExtracting : t.paletteEmptyHint}
              </p>
            )}
          </div>

          <p className="text-[10.5px] leading-relaxed pt-2" style={{ color: "var(--evoury-text-dim)", borderTop: "0.5px solid var(--mac-hairline)" }}>
            {t.colorSearchHint}
          </p>
        </div>
      )}
    </div>
  );
}
