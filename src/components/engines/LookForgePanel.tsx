import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Palette, Upload } from "lucide-react";
import {
  analyzeGamut,
  applyLutToRgb,
  BUILTIN_LUTS,
  parseCubeLut,
  quantizePixelsToPalette,
  type CubeLut,
} from "../../lib/engines/lookforge";
import { getStrings } from "../../lib/i18n";
import { assetPreviewSrc } from "../../lib/preview-url";
import { useEvouryStore } from "../../store/useEvouryStore";

export function LookForgePanel() {
  const { assets, showToast, language } = useEvouryStore();
  const t = getStrings(language);
  const lutLabels: Record<string, { name: string; desc: string }> = {
    neutral: { name: t.lookforgePresetNeutralName, desc: t.lookforgePresetNeutralDesc },
    "warm-editorial": { name: t.lookforgePresetWarmName, desc: t.lookforgePresetWarmDesc },
    "cool-architectural": { name: t.lookforgePresetCoolName, desc: t.lookforgePresetCoolDesc },
    "kodak-matte": { name: t.lookforgePresetMatteName, desc: t.lookforgePresetMatteDesc },
  };
  const liveAssets = useMemo(() => assets.filter((a) => !a.trashed), [assets]);
  const [selectedId, setSelectedId] = useState(liveAssets[0]?.id ?? "");
  const [lutId, setLutId] = useState("warm-editorial");
  const [customLut, setCustomLut] = useState<CubeLut | null>(null);
  const [lutStrength, setLutStrength] = useState(85);
  const [extractedPalette, setExtractedPalette] = useState<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const asset = liveAssets.find((a) => a.id === selectedId) ?? liveAssets[0];

  const activeLut = useMemo(() => {
    if (lutId === "custom" && customLut) return customLut;
    const found = BUILTIN_LUTS.find((l) => l.id === lutId) ?? BUILTIN_LUTS[0];
    return parseCubeLut(found.cube);
  }, [lutId, customLut]);

  // Render live .cube LUT preview + extract perceptual pixel palette on Canvas
  useEffect(() => {
    if (!asset || !canvasRef.current || !activeLut) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const src = assetPreviewSrc(asset);
    if (!src) {
      setExtractedPalette([]);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = 640;
        const h = Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * w);
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h);
        const d = imageData.data;
        const mix = lutStrength / 100;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i] / 255;
          const g = d[i + 1] / 255;
          const b = d[i + 2] / 255;
          const [lr, lg, lb] = applyLutToRgb(r, g, b, activeLut);
          d[i] = Math.round((r * (1 - mix) + lr * mix) * 255);
          d[i + 1] = Math.round((g * (1 - mix) + lg * mix) * 255);
          d[i + 2] = Math.round((b * (1 - mix) + lb * mix) * 255);
        }
        ctx.putImageData(imageData, 0, 0);
        setExtractedPalette(quantizePixelsToPalette(d, 6));
      } catch {
        setExtractedPalette([]);
      }
    };
    img.onerror = () => setExtractedPalette([]);
    img.src = src;
  }, [asset, activeLut, lutStrength]);

  const gamutReports = useMemo(() => {
    const swatches = extractedPalette.length > 0 ? extractedPalette : asset?.dominantColors ?? [];
    return swatches.map((hex) => analyzeGamut(hex));
  }, [extractedPalette, asset]);

  const exportContactSheet = () => {
    if (!canvasRef.current || !asset) return;
    const sheet = document.createElement("canvas");
    sheet.width = 960;
    sheet.height = 680;
    const sctx = sheet.getContext("2d");
    if (!sctx) return;
    sctx.fillStyle = "#161922";
    sctx.fillRect(0, 0, sheet.width, sheet.height);
    sctx.drawImage(canvasRef.current, 40, 40, 880, 495);
    sctx.fillStyle = "#f1f5f9";
    sctx.font = "600 18px system-ui, sans-serif";
    sctx.fillText(`${asset.name} (${activeLut?.title ?? "LUT"}, ${lutStrength}%)`, 40, 566);

    const swatches = extractedPalette.length > 0 ? extractedPalette : asset.dominantColors;
    swatches.forEach((hex, idx) => {
      const x = 40 + idx * 148;
      sctx.fillStyle = hex;
      sctx.fillRect(x, 588, 134, 48);
      sctx.fillStyle = "#cbd5e1";
      sctx.font = "12px ui-monospace, monospace";
      sctx.fillText(hex, x, 654);
    });

    const a = document.createElement("a");
    a.href = sheet.toDataURL("image/png");
    a.download = `${asset.name.replace(/\s+/g, "_")}_lookforge_sheet.png`;
    a.click();
    showToast(t.lookforgeSheetDownloaded, "success");
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5" style={{ color: "var(--evoury-accent)" }} />
              <h1 className="font-display text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
                LookForge
              </h1>
            </div>
            <p className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>
              {t.lookforgeSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              className="px-3 py-1.5 rounded-md border text-xs flex items-center gap-1.5 cursor-pointer"
              style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text)" }}
            >
              <Upload className="w-3.5 h-3.5" /> {t.lookforgeLoadLut}
              <input
                type="file"
                accept=".cube"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const parsed = parseCubeLut(await file.text());
                  if (!parsed) {
                    showToast(t.lookforgeLutInvalid, "error");
                    return;
                  }
                  setCustomLut(parsed);
                  setLutId("custom");
                  showToast(`${t.lookforgeLutToastLoaded} "${parsed.title}" (${parsed.size}³)`, "success");
                }}
              />
            </label>
            <button
              type="button"
              onClick={exportContactSheet}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              style={{ background: "var(--evoury-accent)", color: "var(--evoury-accent-fg)" }}
            >
              <Download className="w-3.5 h-3.5" /> {t.lookforgeContactSheet}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <select
                aria-label={t.lookforgeSelectAsset}
                value={asset?.id ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded border px-2.5 py-1.5 outline-none"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              >
                {liveAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <span style={{ color: "var(--evoury-text-dim)" }}>{t.lookforgeLutStrength}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={lutStrength}
                  aria-label={t.lookforgeLutStrength}
                  onChange={(e) => setLutStrength(Number(e.target.value))}
                  className="w-28"
                />
                <span className="tabular-nums w-9 text-end" style={{ color: "var(--evoury-text)" }}>
                  {lutStrength}%
                </span>
              </div>
            </div>

            <div className="rounded-lg overflow-hidden border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </div>
          </div>

          <div className="space-y-4">
            <div
              className="rounded-xl border p-4 space-y-2.5"
              style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--evoury-text)" }}>{t.lookforgePresetsHeading}</div>
              {BUILTIN_LUTS.map((l) => {
                const on = lutId === l.id;
                const localized = lutLabels[l.id];
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLutId(l.id)}
                    className="w-full text-start px-3 py-2 rounded-lg border text-xs cursor-pointer"
                    style={{
                      borderColor: on ? "var(--evoury-accent)" : "var(--evoury-border)",
                      background: on ? "var(--evoury-accent-glow)" : "var(--evoury-bg)",
                    }}
                  >
                    <div className="font-medium" style={{ color: "var(--evoury-text)" }}>{localized?.name ?? l.name}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--evoury-text-dim)" }}>{localized?.desc ?? l.description}</div>
                  </button>
                );
              })}
              {customLut && (
                <button
                  type="button"
                  onClick={() => setLutId("custom")}
                  className="w-full text-start px-3 py-2 rounded-lg border text-xs cursor-pointer"
                  style={{
                    borderColor: lutId === "custom" ? "var(--evoury-accent)" : "var(--evoury-border)",
                    background: lutId === "custom" ? "var(--evoury-accent-glow)" : "var(--evoury-bg)",
                  }}
                >
                  <div className="font-medium" style={{ color: "var(--evoury-text)" }}>{t.lookforgeCustomPrefix}: {customLut.title}</div>
                  <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{customLut.size}³ {t.lookforgeLutLoaded}</div>
                </button>
              )}
            </div>

            <div
              className="rounded-xl border p-4 space-y-2.5"
              style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--evoury-text)" }}>
                {t.lookforgePaletteHeading}
              </div>
              <div className="space-y-2">
                {gamutReports.map((g) => {
                  const gamutText = g.outOfGamut
                    ? g.totalInkPct > 300
                      ? `${t.lookforgeGamutTacWarn} (${g.totalInkPct}%)`
                      : t.lookforgeGamutChromaWarn
                    : `${t.lookforgeSafeCmyk} (${g.totalInkPct}% TAC)`;
                  return (
                    <div key={g.hex} className="flex items-center gap-2.5 text-xs">
                      <span
                        className="w-7 h-7 rounded border shrink-0"
                        style={{ background: g.hex, borderColor: "var(--evoury-border)" }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-mono text-[11px]" style={{ color: "var(--evoury-text)" }}>
                          <span dir="ltr" className="inline-block">
                            {g.hex} · C{g.cmyk.c} M{g.cmyk.m} Y{g.cmyk.y} K{g.cmyk.k}
                          </span>
                        </div>
                        <div
                          className="text-[10px] flex items-center gap-1"
                          style={{ color: g.outOfGamut ? "var(--evoury-warning)" : "var(--evoury-text-dim)" }}
                        >
                          {g.outOfGamut ? <AlertTriangle className="w-3 h-3 shrink-0" /> : <CheckCircle2 className="w-3 h-3 shrink-0" />}
                          <span className="truncate">{gamutText}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
