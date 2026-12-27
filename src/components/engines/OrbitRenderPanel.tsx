import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Box, Download, Pause, Play, Upload } from "lucide-react";
import { parseModelSource, type ModelGeometry } from "../../lib/engines/orbitrender";
import { getStrings } from "../../lib/i18n";
import { useEvouryStore } from "../../store/useEvouryStore";

const FALLBACK_MODEL: ModelGeometry = {
  format: "obj",
  vertices: [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ],
  faces: [
    [0, 1, 2], [0, 2, 3],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6],
    [3, 0, 4], [3, 4, 7],
  ],
  metrics: {
    vertices: 8,
    faces: 12,
    normals: 0,
    uvs: 0,
    materialLibs: [],
    usedMaterials: [],
    boundsSize: [2, 2, 2],
    missingTextureWarning: false,
    format: "OBJ",
  },
};

export function OrbitRenderPanel() {
  const { assets, showToast, language } = useEvouryStore();
  const t = getStrings(language);
  const defaultObj = useMemo(
    () =>
      assets.find((a) => a.objSource)?.objSource ??
      `# Fallback cube\nv -1 -1 -1\nv 1 -1 -1\nv 1 1 -1\nv -1 1 -1\nv -1 -1 1\nv 1 -1 1\nv 1 1 1\nv -1 1 1\nf 1 2 3 4\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8`,
    [assets],
  );

  const [modelSource, setModelSource] = useState<string | ArrayBuffer>(defaultObj);
  const [sourceName, setSourceName] = useState("fallback.obj");
  const [modelName, setModelName] = useState("Sculptural Desk Lamp 3D");
  const [renderMode, setRenderMode] = useState<"shaded" | "wireframe">("shaded");
  const [autoRotate, setAutoRotate] = useState(true);
  const [yaw, setYaw] = useState(0.6);
  const [pitch, setPitch] = useState(0.28);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const parsed = useMemo((): { geometry: ModelGeometry; error: boolean } => {
    try {
      return { geometry: parseModelSource(modelSource, sourceName), error: false };
    } catch {
      return { geometry: FALLBACK_MODEL, error: true };
    }
  }, [modelSource, sourceName]);
  const geometry = parsed.error ? FALLBACK_MODEL : parsed.geometry;
  const metrics = geometry.metrics;
  const parsedGeo = useMemo(
    () => ({ verts: geometry.vertices, faces: geometry.faces }),
    [geometry],
  );

  useEffect(() => {
    if (!autoRotate) return;
    let raf = 0;
    const tick = () => {
      setYaw((y) => y + 0.012);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRotate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#10141c";
    ctx.fillRect(0, 0, w, h);

    // Subtle studio floor grid
    ctx.strokeStyle = "rgba(148,163,184,0.12)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, h * 0.78); ctx.lineTo(x, h); ctx.stroke();
    }

    const { verts, faces } = parsedGeo;
    if (verts.length === 0) return;

    let maxR = 0.001;
    let cx = 0, cy = 0, cz = 0;
    for (const v of verts) { cx += v[0]; cy += v[1]; cz += v[2]; }
    cx /= verts.length; cy /= verts.length; cz /= verts.length;
    for (const v of verts) {
      maxR = Math.max(maxR, Math.hypot(v[0] - cx, v[1] - cy, v[2] - cz));
    }
    const scale = (Math.min(w, h) * 0.36) / maxR;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    const proj = verts.map(([x, y, z]) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const rx = dx * cyaw - dz * syaw;
      const rz = dx * syaw + dz * cyaw;
      const ry = dy * cp - rz * sp;
      const rz2 = dy * sp + rz * cp;
      const persp = 4.2 / (4.2 - rz2 / maxR);
      return [w / 2 + rx * scale * persp, h / 2 - ry * scale * persp, rz2] as [number, number, number];
    });

    const sortedFaces = faces
      .map((f) => ({
        f,
        z: f.reduce((s, idx) => s + proj[idx][2], 0) / f.length,
      }))
      .sort((a, b) => a.z - b.z);

    for (const { f, z } of sortedFaces) {
      ctx.beginPath();
      f.forEach((idx, i) => {
        const [px, py] = proj[idx];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      if (renderMode === "shaded") {
        const shade = Math.max(0.22, Math.min(0.92, 0.55 + z / (maxR * 2.2)));
        ctx.fillStyle = `rgba(196, 173, 128, ${shade.toFixed(2)})`;
        ctx.fill();
        ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(131, 152, 236, 0.85)";
        ctx.stroke();
      }
    }
  }, [parsedGeo, yaw, pitch, renderMode]);

  const saveSnapshot = () => {
    if (!canvasRef.current) return;
    const a = document.createElement("a");
    a.href = canvasRef.current.toDataURL("image/png");
    a.download = `${modelName.replace(/\s+/g, "_")}_turntable.png`;
    a.click();
    showToast(t.orbitSnapshotSaved, "success");
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Box className="w-5 h-5" style={{ color: "var(--evoury-accent)" }} />
              <h1 className="font-display text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
                OrbitRender
              </h1>
            </div>
            <p className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>
              {t.orbitSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              className="px-3 py-1.5 rounded-md border text-xs flex items-center gap-1.5 cursor-pointer"
              style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text)" }}
            >
              <Upload className="w-3.5 h-3.5" /> {t.orbitLoadObj}
              <input
                type="file"
                accept=".obj,.gltf,.glb"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const isBinary = /\.glb$/i.test(f.name);
                    const source: string | ArrayBuffer = isBinary
                      ? await f.arrayBuffer()
                      : await f.text();
                    // Validate before replacing the current model.
                    parseModelSource(source, f.name);
                    setModelSource(source);
                    setSourceName(f.name);
                    setModelName(f.name.replace(/\.(obj|gltf|glb)$/i, ""));
                    showToast(`${t.orbitLoaded}: ${f.name}`, "success");
                  } catch {
                    showToast(t.orbitParseFailed, "error");
                  }
                }}
              />
            </label>
            <button
              type="button"
              onClick={saveSnapshot}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              style={{ background: "var(--evoury-accent)", color: "var(--evoury-accent-fg)" }}
            >
              <Download className="w-3.5 h-3.5" /> {t.orbitSnapshotBtn}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                {(["shaded", "wireframe"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRenderMode(m)}
                    className="px-2.5 py-1 rounded capitalize cursor-pointer"
                    style={{
                      background: renderMode === m ? "var(--evoury-accent-glow)" : "transparent",
                      color: renderMode === m ? "var(--evoury-accent)" : "var(--evoury-text-dim)",
                    }}
                  >
                    {m === "shaded" ? t.orbitShaded : t.orbitWireframe}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className="px-2.5 py-1 rounded border flex items-center gap-1 cursor-pointer"
                style={{ borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              >
                {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {autoRotate ? t.orbitPause : t.orbitSpin}
              </button>
            </div>

            <div className="rounded-lg overflow-hidden border" style={{ borderColor: "var(--evoury-border)" }}>
              <canvas ref={canvasRef} width={760} height={440} className="w-full h-auto block" />
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs" style={{ color: "var(--evoury-text-dim)" }}>
              <label className="flex items-center gap-2">
                <span>{t.orbitYaw}</span>
                <input
                  type="range"
                  min={0}
                  max={6.28}
                  step={0.05}
                  value={((yaw % 6.28) + 6.28) % 6.28}
                  onChange={(e) => { setAutoRotate(false); setYaw(Number(e.target.value)); }}
                  className="flex-1"
                />
              </label>
              <label className="flex items-center gap-2">
                <span>{t.orbitTilt}</span>
                <input
                  type="range"
                  min={-1.2}
                  max={1.2}
                  step={0.05}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="flex-1"
                />
              </label>
            </div>
          </div>

          <div
            className="rounded-xl border p-4 space-y-3 text-xs h-fit"
            style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-sm truncate" style={{ color: "var(--evoury-text)" }}>{modelName}</div>
              <span
                className="text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0"
                style={{ background: "var(--evoury-accent-glow)", color: "var(--evoury-accent)" }}
              >
                {metrics.format ?? geometry.format.toUpperCase()}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="p-2.5 rounded border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.orbitVertices}</div>
                <div className="text-base font-semibold" style={{ color: "var(--evoury-text)" }}>{metrics.vertices}</div>
              </div>
              <div className="p-2.5 rounded border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.orbitFaces}</div>
                <div className="text-base font-semibold" style={{ color: "var(--evoury-text)" }}>{metrics.faces}</div>
              </div>
              <div className="p-2.5 rounded border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.orbitNormals}</div>
                <div className="text-sm font-medium" style={{ color: "var(--evoury-text)" }}>{metrics.normals}</div>
              </div>
              <div className="p-2.5 rounded border" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                <div style={{ color: "var(--evoury-text-dim)" }}>{t.orbitUvs}</div>
                <div className="text-sm font-medium" style={{ color: "var(--evoury-text)" }}>{metrics.uvs}</div>
              </div>
            </div>
            <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.orbitBounds}: <span className="font-mono" style={{ color: "var(--evoury-text)" }}>{metrics.boundsSize.join(" × ")}</span>
            </div>
            {metrics.missingTextureWarning ? (
              <div className="p-2.5 rounded border flex items-start gap-2" style={{ borderColor: "var(--evoury-warning)", color: "var(--evoury-warning)" }}>
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.orbitMissingMtl}</span>
              </div>
            ) : (
              <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.orbitDesktopHint}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
