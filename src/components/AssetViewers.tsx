import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  Grid,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
  Type,
  Upload,
  X,
  Box,
} from "lucide-react";
import { formatBytes, sortStackMembers } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { previewSrc } from "../lib/preview-url";
import { useEvouryStore } from "../store/useEvouryStore";
import type { ArchiveEntry, Asset, ViewerKind } from "../types/evoury";
import { AssetPreview } from "./AssetPreview";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function parseObjMesh(source: string): { vertices: Vec3[]; faces: number[][] } {
  const vertices: Vec3[] = [];
  const faces: number[][] = [];
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("v ")) {
      const parts = line.split(/\s+/);
      const x = parseFloat(parts[1]);
      const y = parseFloat(parts[2]);
      const z = parseFloat(parts[3]);
      if (!Number.isNaN(x) && !Number.isNaN(y) && !Number.isNaN(z)) {
        vertices.push({ x, y, z });
      }
    } else if (line.startsWith("f ")) {
      const idxs = line
        .split(/\s+/)
        .slice(1)
        .map((tok) => parseInt(tok.split("/")[0], 10) - 1)
        .filter((i) => !Number.isNaN(i) && i >= 0);
      if (idxs.length >= 3) faces.push(idxs);
    }
  }
  return { vertices, faces };
}

/** Real interactive 3D OBJ mesh viewport rendered on 2D canvas (zero WebGL stalls) */
export function Model3DViewer({ objSource, assetName }: { objSource?: string; assetName: string }) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rotY, setRotY] = useState(0.55);
  const [rotX, setRotX] = useState(0.32);
  const [zoom, setZoom] = useState(1.0);
  const [wireframe, setWireframe] = useState(false);
  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);

  const mesh = useMemo(() => parseObjMesh(objSource ?? ""), [objSource]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const styles = getComputedStyle(document.documentElement);
    const bg = styles.getPropertyValue("--evoury-bg").trim() || "#12151c";
    const accent = styles.getPropertyValue("--evoury-accent").trim() || "#5aa9e6";
    const border = styles.getPropertyValue("--evoury-border").trim() || "#2a3140";
    const text = styles.getPropertyValue("--evoury-text").trim() || "#e8ecf4";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle reference grid
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const gx = w / 2 + i * 48;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(gx, h * 0.72);
      ctx.lineTo(w / 2 + i * 86, h * 0.96);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (mesh.vertices.length === 0) return;

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const project = (v: Vec3) => {
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;
      const dist = 5.4;
      const scale = (230 * zoom) / Math.max(1.2, dist + z2);
      return { x: w / 2 + x1 * scale, y: h * 0.48 - y2 * scale, z: z2, vx: x1, vy: y2, vz: z2 };
    };

    const projected = mesh.vertices.map(project);
    const faceItems = mesh.faces
      .map((indices) => {
        const pts = indices.map((i) => projected[i]).filter(Boolean);
        if (pts.length < 3) return null;
        const avgZ = pts.reduce((s, p) => s + p.z, 0) / pts.length;
        const ux = pts[1].vx - pts[0].vx;
        const uy = pts[1].vy - pts[0].vy;
        const uz = pts[1].vz - pts[0].vz;
        const wx = pts[2].vx - pts[0].vx;
        const wy = pts[2].vy - pts[0].vy;
        const wz = pts[2].vz - pts[0].vz;
        const nx = uy * wz - uz * wy;
        const ny = uz * wx - ux * wz;
        const nz = ux * wy - uy * wx;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const shade = Math.max(0.18, Math.min(1, Math.abs(nx * 0.3 + ny * 0.55 - nz * 0.78) / nLen));
        return { pts, avgZ, shade };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null)
      .sort((a, b) => b.avgZ - a.avgZ);

    for (const face of faceItems) {
      ctx.beginPath();
      ctx.moveTo(face.pts[0].x, face.pts[0].y);
      for (let i = 1; i < face.pts.length; i++) ctx.lineTo(face.pts[i].x, face.pts[i].y);
      ctx.closePath();
      if (!wireframe) {
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.18 + face.shade * 0.52;
        ctx.fill();
      }
      ctx.globalAlpha = wireframe ? 0.9 : 0.65;
      ctx.strokeStyle = wireframe ? accent : text;
      ctx.lineWidth = wireframe ? 1.4 : 0.8;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, [mesh, rotX, rotY, zoom, wireframe]);

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center justify-between text-xs" style={{ color: "var(--evoury-text-dim)" }}>
        <span className="tabular-nums">
          {assetName}.obj · {mesh.vertices.length} vertices · {mesh.faces.length} faces
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className="px-2.5 py-1 rounded border text-xs whitespace-nowrap shrink-0 transition-colors"
            style={{
              borderColor: wireframe ? "var(--evoury-accent)" : "var(--evoury-border)",
              color: wireframe ? "var(--evoury-accent)" : "var(--evoury-text)",
              background: wireframe ? "var(--evoury-accent-glow)" : "var(--evoury-surface)",
            }}
          >
            {wireframe ? t.viewerShaded : t.viewerWireframe}
          </button>
          <button
            type="button"
            onClick={() => {
              setRotX(0.32);
              setRotY(0.55);
              setZoom(1);
            }}
            className="px-2.5 py-1 rounded border text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
            style={{ borderColor: "var(--evoury-border)", color: "var(--evoury-text)", background: "var(--evoury-surface)" }}
          >
            <RotateCcw className="w-3.5 h-3.5" /> {t.viewerReset}
          </button>
        </div>
      </div>
      <div
        className="relative flex-1 rounded-lg overflow-hidden border cursor-grab active:cursor-grabbing"
        style={{ borderColor: "var(--evoury-border)", minHeight: 340 }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { x: e.clientX, y: e.clientY, rx: rotX, ry: rotY };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          setRotY(dragRef.current.ry + dx * 0.01);
          setRotX(Math.max(-1.4, Math.min(1.4, dragRef.current.rx + dy * 0.01)));
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onWheel={(e) => {
          setZoom((z) => Math.max(0.5, Math.min(2.2, z - e.deltaY * 0.001)));
        }}
      >
        <canvas
          ref={canvasRef}
          width={760}
          height={420}
          data-testid="model3d-canvas"
          className="w-full h-full object-contain block"
        />
        <span
          className="absolute bottom-3 left-3 text-[11px] px-2 py-1 rounded"
          style={{ background: "rgba(0,0,0,0.55)", color: "#e5e7eb" }}
        >
          Drag to orbit · Scroll to zoom
        </span>
      </div>
    </div>
  );
}

/** Live Font Specimen viewer with real FontFace file loading */
export function FontSpecimenViewer({ defaultFamily }: { defaultFamily?: string }) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);
  const [family, setFamily] = useState(defaultFamily || "Plus Jakarta Sans");
  const [sampleText, setSampleText] = useState("Sphinx of black quartz, judge my vow.");
  const [size, setSize] = useState(38);
  const [weight, setWeight] = useState(600);
  const [loadedCustom, setLoadedCustom] = useState<string | null>(null);

  const handleLoadFont = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const customName = `EvouryPreview_${Date.now()}`;
    const face = new FontFace(customName, buffer);
    await face.load();
    document.fonts.add(face);
    setFamily(customName);
    setLoadedCustom(file.name);
  };

  const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&%$#@!?";

  return (
    <div className="flex flex-col gap-5 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
          Size <span className="tabular-nums font-mono">{size}px</span>
          <input
            type="range"
            min={18}
            max={84}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-28"
          />
        </label>
        <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
          Weight <span className="tabular-nums font-mono">{weight}</span>
          <input
            type="range"
            min={400}
            max={700}
            step={100}
            value={weight}
            onChange={(e) => setWeight(Number(e.target.value))}
            className="w-24"
          />
        </label>
        <label
          className="ml-auto px-3 py-1.5 rounded border text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text)" }}
        >
          <Upload className="w-3.5 h-3.5" />
          {t.viewerLoadFont}
          <input
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleLoadFont(f);
            }}
          />
        </label>
      </div>
      {loadedCustom && (
        <div className="text-xs" style={{ color: "var(--evoury-success)" }}>
          {t.viewerLoadedFontFace} {loadedCustom}
        </div>
      )}
      <div className="rounded-lg border p-5" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
        <input
          type="text"
          aria-label={t.viewerFontPreviewLabel}
          value={sampleText}
          onChange={(e) => setSampleText(e.target.value)}
          className="w-full bg-transparent outline-none"
          style={{ fontFamily: `"${family}", system-ui, sans-serif`, fontSize: `${size}px`, fontWeight: weight, color: "var(--evoury-text)" }}
        />
      </div>
      <div className="grid grid-cols-8 sm:grid-cols-10 gap-2">
        {glyphs.split("").map((ch, idx) => (
          <div
            key={idx}
            className="h-11 rounded border flex items-center justify-center text-lg"
            style={{
              borderColor: "var(--evoury-border)",
              background: "var(--evoury-surface)",
              color: "var(--evoury-text)",
              fontFamily: `"${family}", system-ui, sans-serif`,
              fontWeight: weight,
            }}
          >
            {ch}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Real tokenizer syntax highlighter for JSX, JS, JSON, and license text */
export function CodeSyntaxViewer({ source, fileName }: { source: string; fileName: string }) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);
  const [copied, setCopied] = useState(false);

  const lines = source.split(/\r?\n/);

  const highlightLine = (line: string): React.ReactNode => {
    const trimmed = line.trimStart();
    if (trimmed.startsWith("//") || trimmed.startsWith("#")) {
      return <span style={{ color: "var(--evoury-text-dim)" }}>{line}</span>;
    }
    const tokens = line.split(/(\b(?:function|var|let|const|if|return|throw|new|export|import|true|false|null)\b|"[^"]*"|\b\d+(?:\.\d+)?\b)/g);
    return tokens.map((tok, i) => {
      if (/^(function|var|let|const|if|return|throw|new|export|import|true|false|null)$/.test(tok)) {
        return <span key={i} style={{ color: "var(--evoury-accent)" }}>{tok}</span>;
      }
      if (tok.startsWith('"') && tok.endsWith('"')) {
        return <span key={i} style={{ color: "var(--evoury-success)" }}>{tok}</span>;
      }
      if (/^\d+(?:\.\d+)?$/.test(tok)) {
        return <span key={i} style={{ color: "var(--evoury-warning)" }}>{tok}</span>;
      }
      return <span key={i}>{tok}</span>;
    });
  };

  return (
    <div className="flex flex-col h-full rounded-lg border overflow-hidden" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
      <div
        className="flex items-center justify-between px-4 py-2 border-b text-xs"
        style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text-dim)" }}
      >
        <span className="font-mono">{fileName} · {lines.length}</span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(source);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="flex items-center gap-1 px-2 py-1 rounded border text-xs whitespace-nowrap shrink-0 cursor-pointer"
          style={{ borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? t.assistantCopied : t.assistantCopy}
        </button>
      </div>
      <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed">
        {lines.map((line, i) => (
          <div key={i} className="flex gap-4">
            <span className="w-8 text-right select-none tabular-nums shrink-0" style={{ color: "var(--evoury-text-dim)" }}>
              {i + 1}
            </span>
            <pre className="m-0 whitespace-pre" style={{ color: "var(--evoury-text)" }}>
              {highlightLine(line)}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Trigger browser download for single-file peek & partial extraction */
export function downloadSingleEntry(asset: Asset, entry: ArchiveEntry): void {
  const payload =
    entry.sampleContent ??
    [
      `Evoury Single-File Extract Placeholder`,
      `Package: ${asset.archivePath}`,
      `Entry: ${entry.path}`,
      `Size: ${entry.size} bytes`,
      `CRC32: ${entry.crc32 ?? "N/A"}`,
      `Category: ${entry.category}`,
      ``,
      `On desktop Tauri, this command invokes 7z e "${asset.archivePath}" "${entry.path}" without unpacking the full archive.`,
    ].join("\n");
  const blob = new Blob([payload], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = entry.path.split("/").pop() ?? "extracted.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

/** Archive contents viewer with category filter, CRC32 display, and single-file peek/extract */
export function ArchiveTreeViewer({ asset, onExtract }: { asset: Asset; onExtract: (entry: ArchiveEntry) => void }) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);
  const [filter, setFilter] = useState("");
  const [peekEntry, setPeekEntry] = useState<ArchiveEntry | null>(null);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return asset.contents.filter((e) => !q || e.path.toLowerCase().includes(q) || e.category.includes(q));
  }, [asset.contents, filter]);

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div style={{ color: "var(--evoury-text-dim)" }}>
          {asset.hasSidecar ? ".kaelovun.json" : "7-Zip"} ·{" "}
          <span className="tabular-nums">{asset.contents.length} {t.entriesWord}</span> ·{" "}
          <span className="tabular-nums">{formatBytes(asset.sourceSize)}</span>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--evoury-text-dim)" }} />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t.viewerFilterEntries}
            aria-label={t.viewerFilterEntries}
            className="ps-8 pe-3 py-1.5 rounded border text-xs outline-none w-56"
            style={{
              background: "var(--evoury-bg)",
              borderColor: "var(--evoury-border)",
              color: "var(--evoury-text)",
            }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto rounded-lg border" style={{ borderColor: "var(--evoury-border)" }}>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr style={{ background: "var(--evoury-surface)", color: "var(--evoury-text-dim)" }}>
              <th className="text-start font-medium px-3 py-2 border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.viewerColPath}</th>
              <th className="text-start font-medium px-3 py-2 border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.viewerColCategory}</th>
              <th className="text-end font-medium px-3 py-2 border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.viewerColSize}</th>
              <th className="text-start font-medium px-3 py-2 border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.viewerColCrc32}</th>
              <th className="text-end font-medium px-3 py-2 border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.viewerColAction}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => (
              <tr
                key={entry.path}
                className="border-b transition-colors hover:opacity-95"
                style={{ borderColor: "var(--evoury-border)" }}
              >
                <td className="px-3 py-2 font-mono" style={{ color: "var(--evoury-text)" }}>{entry.path}</td>
                <td className="px-3 py-2" style={{ color: "var(--evoury-text-dim)" }}>
                  {entry.category.replace("_", " ")}
                </td>
                <td className="px-3 py-2 text-right tabular-nums font-mono" style={{ color: "var(--evoury-text-dim)" }}>
                  {formatBytes(entry.size)}
                </td>
                <td className="px-3 py-2 font-mono tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                  {entry.crc32 ?? "n/a"}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    {entry.sampleContent && (
                      <button
                        type="button"
                        onClick={() => setPeekEntry(entry)}
                        className="text-xs hover:underline"
                        style={{ color: "var(--evoury-accent)" }}
                      >
                        {t.viewerPeek}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onExtract(entry)}
                      className="inline-flex items-center gap-1 text-xs hover:underline cursor-pointer"
                      style={{ color: "var(--evoury-text)" }}
                    >
                      <Download className="w-3 h-3" /> {t.viewerExtract}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {peekEntry && (
        <div className="h-44 shrink-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-mono" style={{ color: "var(--evoury-text-dim)" }}>{peekEntry.path}</span>
            <button
              type="button"
              onClick={() => setPeekEntry(null)}
              className="text-xs hover:underline cursor-pointer"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              {t.viewerClosePeek}
            </button>
          </div>
          <div className="h-36">
            <CodeSyntaxViewer source={peekEntry.sampleContent ?? ""} fileName={peekEntry.path} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Full Asset Viewer Modal supporting Image, Archive Tree, 3D Mesh, Font Specimen, Code Highlighter, Contact Sheet */
export function AssetViewerModal({
  asset,
  initialTab,
  onClose,
  onPrev,
  onNext,
  onExtract,
  onVerify,
  onConvert,
}: {
  asset: Asset;
  initialTab?: string | null;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onExtract: (entry: ArchiveEntry) => void;
  onVerify: () => void;
  onConvert: (fmt: "7z" | "smallest") => void;
}) {
  const defaultTab: ViewerKind =
    (initialTab as ViewerKind) ||
    (asset.viewerKind === "model3d" && asset.objSource
      ? "model3d"
      : asset.viewerKind === "code"
        ? "code"
        : asset.viewerKind === "font"
          ? "font"
          : asset.viewerKind === "contact_sheet" && asset.contactSheetUrls?.length
            ? "contact_sheet"
            : asset.viewerKind === "archive"
              ? "archive"
              : "image");

  const language = useEvouryStore((s) => s.language);
  const assets = useEvouryStore((s) => s.assets);
  const openArchive = useEvouryStore((s) => s.openArchive);
  const openStackArchives = useEvouryStore((s) => s.openStackArchives);
  const openCompare = useEvouryStore((s) => s.openCompare);
  const openViewer = useEvouryStore((s) => s.openViewer);
  const t = getStrings(language);
  const [tab, setTab] = useState<ViewerKind>(defaultTab);
  const stackMembers = asset.stackKey
    ? sortStackMembers(assets.filter((a) => !a.trashed && a.stackKey === asset.stackKey))
    : [];
  const stackSiblings = stackMembers.filter((a) => a.id !== asset.id);

  const tabs: { id: ViewerKind; label: string; icon: React.ReactNode }[] = [
    { id: "image", label: t.viewerPreview, icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: "archive", label: t.viewerArchive, icon: <FolderOpen className="w-3.5 h-3.5" /> },
    { id: "contact_sheet", label: t.viewerContactSheet, icon: <Grid className="w-3.5 h-3.5" /> },
    { id: "model3d", label: t.viewerModel3d, icon: <Box className="w-3.5 h-3.5" /> },
    { id: "font", label: t.viewerFont, icon: <Type className="w-3.5 h-3.5" /> },
    { id: "code", label: t.viewerCode, icon: <FileCode2 className="w-3.5 h-3.5" /> },
  ];

  const firstCode =
    asset.codeSource ??
    asset.contents.find((e) => e.sampleContent)?.sampleContent ??
    `// No inline text file found in ${asset.name}.${asset.archiveFormat}\n// Use "Extract" in the Archive tab to inspect on disk.`;
  const firstCodeName =
    asset.contents.find((e) => e.sampleContent)?.path ?? `${asset.name}.manifest.json`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{ background: "rgba(0, 0, 0, 0.36)", backdropFilter: "blur(8px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`${t.viewerPreview}: ${asset.name}`}
    >
      <div className="mac-sheet mac-animate-sheet w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden">
        <div
          className="flex items-center justify-between gap-4 px-5 h-[52px] shrink-0"
          style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
        >
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold truncate tracking-tight" style={{ color: "var(--evoury-text)" }}>
              {asset.name}
            </h2>
            <p className="text-[11px] truncate tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
              .{asset.archiveFormat.toUpperCase()} · {formatBytes(asset.fileSize)} · {asset.folder} · {asset.integrity.replace("_", " ")}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void openArchive(asset.id)}
              title={`${t.openArchive}: ${asset.archivePath}`}
              className="mac-btn"
            >
              <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.openArchive}
            </button>
            {stackSiblings.length > 0 && (
              <button
                type="button"
                onClick={() => openCompare(asset.id, stackSiblings[0].id)}
                className="mac-btn-primary"
              >
                <Layers className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.compareWith} {stackSiblings[0].versionLabel ?? stackSiblings[0].name}
              </button>
            )}
            <button type="button" onClick={onVerify} className="mac-btn">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.viewerVerify}
            </button>
            <button type="button" onClick={() => onConvert("smallest")} className="mac-btn">
              {t.convertSmallest}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.viewerCloseViewer}
              className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        <div
          className="flex items-center justify-center px-5 py-2 shrink-0 overflow-x-auto"
          style={{ borderBottom: "0.5px solid var(--mac-hairline)", background: "color-mix(in srgb, var(--evoury-bg) 50%, var(--evoury-surface))" }}
        >
          <div className="mac-segmented" role="tablist">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-active={active}
                  onClick={() => setTab(t.id)}
                  className="mac-segmented-item"
                >
                  {t.icon} {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {stackMembers.length > 1 && (
          <div
            className="flex items-center gap-2.5 px-5 py-2 shrink-0 overflow-x-auto"
            style={{
              borderBottom: "0.5px solid var(--mac-hairline)",
              background: "color-mix(in srgb, var(--evoury-bg) 72%, var(--evoury-surface))",
            }}
          >
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide shrink-0"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={1.7} /> {t.versionStack}
            </span>
            <div className="flex items-center gap-1.5" role="group" aria-label={t.versionStack}>
              {stackMembers.map((m, idx) => {
                const activeAlt = m.id === asset.id;
                return (
                  <div
                    key={m.id}
                    className="inline-flex items-center rounded-[6px] overflow-hidden shrink-0"
                    style={{
                      background: activeAlt ? "var(--evoury-accent-glow)" : "var(--mac-segment-track)",
                      boxShadow: activeAlt ? "inset 0 0 0 1px var(--evoury-accent)" : "var(--mac-edge-ring)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeAlt) openViewer(m.id, tab);
                      }}
                      title={m.name}
                      aria-label={`${t.slideWord} ${idx + 1}: ${m.name}`}
                      aria-pressed={activeAlt}
                      className="inline-flex items-center gap-1.5 ps-1 pe-2 h-7 text-[11px] font-medium cursor-pointer"
                      style={{ color: activeAlt ? "var(--evoury-text)" : "var(--evoury-text-dim)" }}
                    >
                      <AssetPreview
                        asset={m}
                        useThumb
                        alt={m.name}
                        className="w-6 h-4 rounded-[3px] object-cover shrink-0"
                        iconClassName="w-3 h-3"
                      />
                      <span className="max-w-[110px] truncate">
                        {m.versionLabel ?? `${t.slideWord} ${idx + 1}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void openArchive(m.id)}
                      title={`${t.openArchive}: ${m.name}`}
                      aria-label={`${t.openArchive}: ${m.name}`}
                      className="w-6 h-7 inline-flex items-center justify-center cursor-pointer"
                      style={{ color: "var(--evoury-accent)" }}
                    >
                      <FolderOpen className="w-3 h-3" strokeWidth={1.7} />
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => void openStackArchives(asset.id)}
              title={t.openAllStackArchives}
              className="mac-btn h-7 px-2.5 text-[11px] shrink-0 ms-auto"
            >
              <FolderOpen className="w-3 h-3" strokeWidth={1.6} /> {t.openAllArchives}
            </button>
          </div>
        )}

        <div className="flex-1 overflow-auto p-5" style={{ background: "var(--evoury-bg)" }}>
          {tab === "image" && (
            <div className="relative h-full flex items-center justify-center rounded-xl overflow-hidden" style={{ background: "color-mix(in srgb, var(--evoury-surface) 45%, var(--evoury-bg))", boxShadow: "var(--mac-edge-ring)" }}>
              <AssetPreview
                asset={asset}
                useThumb={false}
                alt={asset.name}
                className="w-full h-full object-contain"
                iconClassName="w-12 h-12"
                emptyLabel={t.viewerNoPreview}
              />
              <div className="mac-floating-bar absolute bottom-4 left-1/2 -translate-x-1/2 px-2 py-1.5 flex items-center gap-1">
                {onPrev && (
                  <button type="button" onClick={onPrev} aria-label={t.viewerPrevPackage} title={`${t.viewerPrevPackage} (←)`} className="mac-btn h-7 w-7 px-0">
                    <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
                  </button>
                )}
                <button type="button" onClick={() => setTab("archive")} className="mac-btn h-7 text-[11px]">
                  <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.viewerContents}
                </button>
                <button type="button" onClick={onVerify} className="mac-btn h-7 text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.viewerVerify}
                </button>
                <button type="button" onClick={() => onConvert("smallest")} className="mac-btn h-7 text-[11px]">
                  {t.viewerConvert}
                </button>
                {onNext && (
                  <button type="button" onClick={onNext} aria-label={t.viewerNextPackage} title={`${t.viewerNextPackage} (→)`} className="mac-btn h-7 w-7 px-0">
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.7} />
                  </button>
                )}
              </div>
            </div>
          )}
          {tab === "archive" && <ArchiveTreeViewer asset={asset} onExtract={onExtract} />}
          {tab === "contact_sheet" && (
            <div className="grid grid-cols-2 gap-4 h-full">
              {(asset.contactSheetUrls?.length
                ? asset.contactSheetUrls.map((u) => previewSrc(u))
                : [null]
              ).map((src, i) => (
                <div key={i} className="rounded-lg border overflow-hidden flex flex-col" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-bg)" }}>
                  {src ? (
                    <img
                      src={src}
                      alt={`${asset.name} frame ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-56 object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <AssetPreview
                      asset={asset}
                      useThumb={false}
                      alt={`${asset.name} frame ${i + 1}`}
                      className="w-full h-56 object-contain"
                      iconClassName="w-10 h-10"
                      emptyLabel={t.viewerNoPreview}
                    />
                  )}
                  <div className="px-3 py-2 text-xs tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                    Frame 0{i + 1} · {asset.dimensions ?? "4000 × 3000"}
                  </div>
                </div>
              ))}
            </div>
          )}
          {tab === "model3d" && (
            <Model3DViewer
              objSource={
                asset.objSource ??
                `v 0 1 0\nv 1 -1 1\nv -1 -1 1\nv -1 -1 -1\nv 1 -1 -1\nf 1 2 3\nf 1 3 4\nf 1 4 5\nf 1 5 2\nf 2 5 4 3`
              }
              assetName={asset.name}
            />
          )}
          {tab === "font" && <FontSpecimenViewer defaultFamily={asset.fontFamily} />}
          {tab === "code" && (
            <div className="h-full flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs" style={{ color: "var(--evoury-text-dim)" }}>
                <FileText className="w-3.5 h-3.5" /> Highlighting syntax for {firstCodeName}
              </div>
              <div className="flex-1 min-h-0">
                <CodeSyntaxViewer source={firstCode} fileName={firstCodeName} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Side-by-side / Split Slider / Difference Overlay comparison for Version Stacks */
export function CompareModal({
  a,
  b,
  onClose,
}: {
  a: Asset;
  b: Asset;
  onClose: () => void;
}) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);
  const [mode, setMode] = useState<"split" | "side" | "overlay">("split");
  const [pos, setPos] = useState(50);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0, 0, 0, 0.36)", backdropFilter: "blur(8px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={t.viewerCompare}
    >
      <div className="mac-sheet mac-animate-sheet w-full max-w-5xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 h-[50px]" style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}>
          <div className="text-[14px] font-semibold tracking-tight" style={{ color: "var(--evoury-text)" }}>
            {t.viewerCompare}: {a.name} / {b.name}
          </div>
          <div className="flex items-center gap-3">
            <div className="mac-segmented">
              {(["split", "side", "overlay"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-active={mode === m}
                  onClick={() => setMode(m)}
                  className="mac-segmented-item"
                >
                  {m === "side" ? t.viewerSideBySide : m === "split" ? t.viewerSplitSlider : t.viewerDiffOverlay}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.viewerCloseCompare}
              className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>
        <div className="p-5" style={{ background: "var(--evoury-bg)" }}>
          {mode === "side" && (
            <div className="grid grid-cols-2 gap-4">
              {[a, b].map((item) => (
                <div key={item.id} className="rounded-lg border overflow-hidden" style={{ borderColor: "var(--evoury-border)" }}>
                  <AssetPreview
                    asset={item}
                    useThumb={false}
                    alt={item.name}
                    className="w-full h-80 object-cover"
                    iconClassName="w-10 h-10"
                  />
                  <div className="px-3 py-2 text-xs tabular-nums" style={{ color: "var(--evoury-text)" }}>
                    {item.name} · .{item.archiveFormat} · {formatBytes(item.fileSize)}
                  </div>
                </div>
              ))}
            </div>
          )}
          {mode === "split" && (
            <div className="flex flex-col gap-3">
              <div
                className="relative h-96 rounded-lg overflow-hidden border select-none touch-none cursor-ew-resize"
                style={{ borderColor: "var(--evoury-border)" }}
                onPointerDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const update = (clientX: number) => {
                    const pct = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
                    setPos(Math.round(pct));
                  };
                  update(e.clientX);
                  const move = (ev: PointerEvent) => update(ev.clientX);
                  const up = () => {
                    window.removeEventListener("pointermove", move);
                    window.removeEventListener("pointerup", up);
                  };
                  window.addEventListener("pointermove", move);
                  window.addEventListener("pointerup", up);
                }}
              >
                <AssetPreview
                  asset={b}
                  useThumb={false}
                  alt={b.name}
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  iconClassName="w-10 h-10"
                />
                <AssetPreview
                  asset={a}
                  useThumb={false}
                  alt={a.name}
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  iconClassName="w-10 h-10"
                  style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 pointer-events-none"
                  style={{ left: `${pos}%`, background: "var(--evoury-accent)" }}
                >
                  <div
                    className="w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-lg absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold"
                    style={{
                      background: "var(--evoury-surface)",
                      borderColor: "var(--evoury-accent)",
                      color: "var(--evoury-text)",
                    }}
                  >
                    ↔
                  </div>
                </div>
                <span
                  className="pointer-events-none absolute top-3 left-3 px-2 py-0.5 rounded text-[11px] font-medium"
                  style={{ background: "rgba(15,20,28,0.75)", color: "#f8fafc" }}
                >
                  {a.versionLabel ?? a.name}
                </span>
                <span
                  className="pointer-events-none absolute top-3 right-3 px-2 py-0.5 rounded text-[11px] font-medium"
                  style={{ background: "rgba(15,20,28,0.75)", color: "#f8fafc" }}
                >
                  {b.versionLabel ?? b.name}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                <span className="truncate max-w-[160px]">{a.name}</span>
                <input
                  type="range"
                  min={4}
                  max={96}
                  value={pos}
                  aria-label={t.viewerSplitSliderPos}
                  onChange={(e) => setPos(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="truncate max-w-[160px]">{b.name}</span>
              </div>
            </div>
          )}
          {mode === "overlay" && (
            <div className="relative h-96 rounded-lg overflow-hidden border" style={{ borderColor: "var(--evoury-border)" }}>
              <AssetPreview
                asset={a}
                useThumb={false}
                alt={a.name}
                className="absolute inset-0 w-full h-full object-contain"
                iconClassName="w-10 h-10"
              />
              <AssetPreview
                asset={b}
                useThumb={false}
                alt={b.name}
                className="absolute inset-0 w-full h-full object-contain"
                iconClassName="w-10 h-10"
                style={{ mixBlendMode: "difference" }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
