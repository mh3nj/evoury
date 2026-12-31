import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  FileArchive,
  FolderOpen,
  Play,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatBytes } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import {
  desktopCommands,
  isTauriDesktop,
  listenNativeFileDrop,
} from "../lib/tauri-bridge";
import { useEvouryStore } from "../store/useEvouryStore";
import type { ConvertRunOptions, KaelovunEvent } from "../types/evoury";

function planEventText(ev: KaelovunEvent): string {
  if (ev.message) return ev.message;
  const name = ev.assetName ?? ev.sourceFile ?? "";
  const format = ev.targetFormat ?? ev.format ?? "";
  const sizes =
    ev.sourceBytes || ev.archiveBytes
      ? `${formatBytes(ev.sourceBytes ?? 0)} -> ${formatBytes(ev.archiveBytes ?? 0)}`
      : "";
  return [name, format ? `.${format}` : "", sizes].filter(Boolean).join(" | ");
}

function reportEventText(ev: KaelovunEvent): string {
  const rec = ev as unknown as Record<string, unknown>;
  const output =
    typeof ev.output === "string"
      ? ev.output
      : typeof ev.archive === "string"
        ? ev.archive
        : "";
  const name =
    ev.assetName ??
    (typeof rec.name === "string"
      ? rec.name
      : output.split(/[\\/]/).pop() ?? "");
  const format = ev.targetFormat ?? ev.format ?? "";
  const parts: string[] = [];
  if (name) parts.push(format ? `${name} -> .${format}` : name);
  else if (format) parts.push(`.${format}`);
  if (output) parts.push(output);
  const sourceBytes = typeof ev.sourceBytes === "number" ? ev.sourceBytes : 0;
  const archiveBytes = typeof ev.archiveBytes === "number" ? ev.archiveBytes : 0;
  if (sourceBytes || archiveBytes) {
    parts.push(`${formatBytes(sourceBytes)} -> ${formatBytes(archiveBytes)}`);
  }
  if (typeof ev.fileCount === "number" && ev.fileCount > 0) {
    parts.push(`${ev.fileCount} files`);
  }
  if (typeof ev.seconds === "number" && ev.seconds > 0) {
    parts.push(`${ev.seconds.toFixed(2)}s`);
  }
  if (ev.detail) parts.push(ev.detail);
  else if (ev.status) parts.push(ev.status);
  return parts.join(" | ");
}

export function ConvertArchivesModal() {
  const language = useEvouryStore((s) => s.language);
  const archivePrefs = useEvouryStore((s) => s.archivePrefs);
  const convertRunning = useEvouryStore((s) => s.convertRunning);
  const convertEvents = useEvouryStore((s) => s.convertEvents);
  const convertError = useEvouryStore((s) => s.convertError);
  const convertCancelled = useEvouryStore((s) => s.convertCancelled);
  const setConvertDialogOpen = useEvouryStore((s) => s.setConvertDialogOpen);
  const runKaelovunConvert = useEvouryStore((s) => s.runKaelovunConvert);
  const cancelKaelovunJob = useEvouryStore((s) => s.cancelKaelovunJob);
  const updateArchivePrefs = useEvouryStore((s) => s.updateArchivePrefs);
  const showToast = useEvouryStore((s) => s.showToast);

  const t = getStrings(language);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [inputs, setInputs] = useState<string[]>([]);
  const [outputDir, setOutputDir] = useState(archivePrefs.convertDefaults.outputDir);
  const [password, setPassword] = useState("");
  const [onlyIfSmaller, setOnlyIfSmaller] = useState(
    archivePrefs.convertDefaults.onlyIfSmaller,
  );
  const [recursive, setRecursive] = useState(archivePrefs.convertDefaults.recursive);
  const [paranoid, setParanoid] = useState(archivePrefs.convertDefaults.paranoid);
  const [recycleConfirm, setRecycleConfirm] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const addPaths = (paths: string[]) => {
    const clean = paths.map((p) => p.trim()).filter(Boolean);
    if (clean.length === 0) return;
    setInputs((prev) => {
      const seen = new Set(prev.map((p) => p.toLowerCase()));
      const next = [...prev];
      for (const path of clean) {
        const key = path.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(path);
      }
      return next;
    });
  };

  const handleAddFiles = async () => {
    if (!isTauriDesktop()) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const picked = await desktopCommands.pickPluginFiles(t.convertAddFiles);
      addPaths(picked.map((p) => p.path));
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleAddFolder = async () => {
    if (!isTauriDesktop()) {
      folderInputRef.current?.click();
      return;
    }
    try {
      const picked = await desktopCommands.pickPluginFolder(t.convertAddFolder);
      addPaths(picked.map((p) => p.path));
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const browseOutputDir = async () => {
    if (!isTauriDesktop()) return;
    try {
      const picked = await desktopCommands.pickPluginFolder(t.convertOutputDir);
      if (picked.length > 0 && picked[0].path) setOutputDir(picked[0].path);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  useEffect(() => {
    if (!isTauriDesktop()) return;
    let disposed = false;
    let unlisten: (() => void) | null = null;
    void listenNativeFileDrop({
      onEnter: () => {
        if (!disposed) setDragOver(true);
      },
      onLeave: () => {
        if (!disposed) setDragOver(false);
      },
      onDrop: (paths) => {
        if (disposed) return;
        setDragOver(false);
        void desktopCommands
          .describeDroppedPaths(paths)
          .then((picked) => {
            if (!disposed) addPaths(picked.map((p) => p.path));
          })
          .catch((err) => {
            if (!disposed) {
              showToast(err instanceof Error ? err.message : String(err), "error");
            }
          });
      },
    })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch((err) => {
        console.warn("[Evoury] convert drag-drop listener failed:", err);
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast]);

  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !convertRunning) setConvertDialogOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [convertRunning, setConvertDialogOpen]);

  const targetLabel =
    archivePrefs.format === "smallest"
      ? t.dupsSmallest
      : archivePrefs.format === "rar"
        ? "RAR"
        : archivePrefs.format === "zip"
          ? "ZIP"
          : "7z";
  const levelLabel =
    archivePrefs.level === "best"
      ? t.kaelovunLevelBest
      : archivePrefs.level === "normal"
        ? t.kaelovunLevelNormal
        : t.kaelovunLevelFast;
  const originalLabel =
    archivePrefs.afterConvert === "recycle"
      ? t.kaelovunAfterRecycle
      : t.kaelovunAfterKeep;

  const startConvert = async (dryRun: boolean) => {
    if (convertRunning) return;
    if (inputs.length === 0) {
      showToast(t.convertNoInputs, "warning");
      return;
    }
    setRecycleConfirm(false);
    const options: ConvertRunOptions = {
      inputs,
      target: archivePrefs.format,
      level: archivePrefs.level,
      verify: paranoid ? "paranoid" : archivePrefs.verify,
      writeSidecar: archivePrefs.writeSidecar,
      original: archivePrefs.afterConvert,
      onlyIfSmaller,
      recursive,
      password,
      dryRun,
      outputDir,
      noCleanup: archivePrefs.noCleanup,
    };
    updateArchivePrefs({
      convertDefaults: {
        onlyIfSmaller,
        recursive,
        paranoid,
        outputDir: outputDir.trim(),
      },
    });
    await runKaelovunConvert(options);
  };

  const handleRunClick = () => {
    if (convertRunning) return;
    if (inputs.length === 0) {
      showToast(t.convertNoInputs, "warning");
      return;
    }
    if (archivePrefs.afterConvert === "recycle") {
      setRecycleConfirm(true);
      return;
    }
    void startConvert(false);
  };

  const handleClose = () => {
    if (!convertRunning) setConvertDialogOpen(false);
  };

  const planEvents = convertEvents.filter((ev) => ev.event === "plan_item");
  const reportEvents = convertEvents.filter((ev) => ev.event === "report");
  const verifyEvents = convertEvents.filter((ev) => ev.event === "verify_result");
  const noticeEvents = convertEvents.filter(
    (ev) =>
      ev.event === "warning" || ev.event === "error" || ev.event === "cancelled",
  );
  const hasResults =
    planEvents.length > 0 ||
    reportEvents.length > 0 ||
    verifyEvents.length > 0 ||
    noticeEvents.length > 0 ||
    !!convertError ||
    convertCancelled;
  const dedupedNotices: { text: string; tone: "warn" | "error" | "info" }[] = [];
  for (const ev of noticeEvents) {
    const text = ev.message ?? ev.detail ?? ev.event;
    if (!text) continue;
    if (dedupedNotices.some((n) => n.text === text)) continue;
    dedupedNotices.push({
      text,
      tone:
        ev.event === "error"
          ? "error"
          : ev.event === "warning"
            ? "warn"
            : "info",
    });
  }
  if (convertError && !dedupedNotices.some((n) => n.text === convertError)) {
    dedupedNotices.push({ text: convertError, tone: "error" });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0, 0, 0, 0.36)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={t.convertTitle}
    >
      <div className="mac-sheet mac-animate-sheet w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div
          className="px-5 py-3.5 flex items-start justify-between gap-3"
          style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
        >
          <div className="min-w-0">
            <h2
              className="text-[15px] font-semibold tracking-tight"
              style={{ color: "var(--evoury-text)" }}
            >
              {t.convertTitle}
            </h2>
            <p
              className="text-[11px] mt-0.5 break-words"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              {t.convertSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={convertRunning}
            aria-label={t.convertClose}
            className="shrink-0 cursor-pointer disabled:opacity-30 disabled:cursor-default"
            style={{ color: "var(--evoury-text-dim)" }}
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-[12px] font-medium"
                style={{ color: "var(--evoury-text)" }}
              >
                {t.convertInputsLabel}
              </span>
              <button
                type="button"
                disabled={convertRunning || inputs.length === 0}
                onClick={() => setInputs([])}
                className="mac-btn h-6 px-2 text-[11px] disabled:opacity-40 disabled:cursor-default"
              >
                <Trash2 className="w-3 h-3" strokeWidth={1.6} /> {t.convertClear}
              </button>
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isTauriDesktop()) setDragOver(true);
              }}
              onDragLeave={() => {
                if (!isTauriDesktop()) setDragOver(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (isTauriDesktop()) return;
                setDragOver(false);
                const names = Array.from(e.dataTransfer.files).map(
                  (f) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
                );
                addPaths(names);
              }}
              className="rounded-xl overflow-hidden"
              style={{
                border: `1.5px dashed ${dragOver ? "var(--evoury-accent)" : "var(--evoury-border-light)"}`,
                background: dragOver ? "var(--evoury-accent-glow)" : "var(--mac-card-bg)",
              }}
            >
              {inputs.length === 0 ? (
                <div
                  className="px-4 py-6 text-center text-[12px]"
                  style={{ color: "var(--evoury-text-dim)" }}
                >
                  {t.convertEmpty}
                </div>
              ) : (
                <div className="max-h-36 overflow-auto">
                  {inputs.map((path, i) => (
                    <div
                      key={path}
                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                      style={{
                        borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined,
                      }}
                    >
                      <span
                        className="font-mono truncate min-w-0 flex-1"
                        title={path}
                        style={{ color: "var(--evoury-text)" }}
                      >
                        {path}
                      </span>
                      <button
                        type="button"
                        disabled={convertRunning}
                        onClick={() =>
                          setInputs((prev) => prev.filter((item) => item !== path))
                        }
                        aria-label={`${t.convertRemove} ${path}`}
                        className="shrink-0 cursor-pointer disabled:opacity-30 disabled:cursor-default"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={convertRunning}
                onClick={() => void handleAddFiles()}
                className="mac-btn disabled:opacity-40"
              >
                <FileArchive className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.convertAddFiles}
              </button>
              <button
                type="button"
                disabled={convertRunning}
                onClick={() => void handleAddFolder()}
                className="mac-btn disabled:opacity-40"
              >
                <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.convertAddFolder}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const names = Array.from(e.target.files ?? []).map((f) => f.name);
                  addPaths(names);
                  e.target.value = "";
                }}
              />
              <input
                ref={(el) => {
                  folderInputRef.current = el;
                  if (el) {
                    el.setAttribute("webkitdirectory", "");
                    el.setAttribute("directory", "");
                  }
                }}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const names = Array.from(e.target.files ?? []).map(
                    (f) =>
                      (f as File & { webkitRelativePath?: string }).webkitRelativePath ||
                      f.name,
                  );
                  addPaths(names);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
            <div className="rounded-lg px-3 py-2" style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)" }}>
              <div className="text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.convertTarget}
              </div>
              <div className="font-medium break-words" style={{ color: "var(--evoury-text)" }}>
                {targetLabel}
              </div>
            </div>
            <div className="rounded-lg px-3 py-2" style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)" }}>
              <div className="text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.convertLevel}
              </div>
              <div className="font-medium break-words" style={{ color: "var(--evoury-text)" }}>
                {levelLabel}
              </div>
            </div>
            <div className="rounded-lg px-3 py-2" style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)" }}>
              <div className="text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.convertOriginal}
              </div>
              <div className="font-medium break-words" style={{ color: "var(--evoury-text)" }}>
                {originalLabel}
              </div>
            </div>
          </div>
          <p className="text-[10px] leading-snug" style={{ color: "var(--evoury-text-tertiary)" }}>
            {t.convertScanSettingsHint}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
            <label className="min-w-0 space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.convertOutputDir}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={outputDir}
                  disabled={convertRunning}
                  onChange={(e) => setOutputDir(e.target.value)}
                  placeholder={t.convertOutputDirPlaceholder}
                  className="mac-input w-full min-w-0 px-2 disabled:opacity-60"
                />
                {isTauriDesktop() && (
                  <button
                    type="button"
                    disabled={convertRunning}
                    onClick={() => void browseOutputDir()}
                    className="mac-btn shrink-0 disabled:opacity-40"
                  >
                    <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                )}
              </div>
            </label>
            <label className="min-w-0 space-y-1">
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.convertPassword}
              </span>
              <input
                type="password"
                value={password}
                disabled={convertRunning}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
                className="mac-input w-full min-w-0 px-2 disabled:opacity-60"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px]">
            <label className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input
                type="checkbox"
                checked={onlyIfSmaller}
                disabled={convertRunning}
                onChange={(e) => setOnlyIfSmaller(e.target.checked)}
              />
              <span>{t.convertOnlyIfSmaller}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input
                type="checkbox"
                checked={recursive}
                disabled={convertRunning}
                onChange={(e) => setRecursive(e.target.checked)}
              />
              <span>{t.convertRecursive}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input
                type="checkbox"
                checked={paranoid}
                disabled={convertRunning}
                onChange={(e) => setParanoid(e.target.checked)}
              />
              <span>{t.convertParanoid}</span>
            </label>
          </div>

          {recycleConfirm && archivePrefs.afterConvert === "recycle" && (
            <div
              className="rounded-lg px-3.5 py-3 space-y-2.5 text-[12px]"
              style={{
                background: "color-mix(in srgb, var(--evoury-warning) 12%, transparent)",
                color: "var(--evoury-warning)",
                boxShadow: "inset 0 0 0 0.5px var(--evoury-warning)",
              }}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
                <span className="break-words">{t.convertRecycleWarning}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void startConvert(false)}
                  className="mac-btn-primary"
                  style={{ background: "var(--evoury-warning)", color: "#1a1a1a" }}
                >
                  {t.convertRecycleConfirm}
                </button>
                <button
                  type="button"
                  onClick={() => setRecycleConfirm(false)}
                  className="mac-btn"
                >
                  {t.convertRecycleCancel}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div
              className="text-[12px] font-medium"
              style={{ color: "var(--evoury-text)" }}
            >
              {t.convertResults}
            </div>
            <div
              className="rounded-lg p-3 max-h-44 overflow-auto font-mono text-[11px] space-y-1"
              style={{ background: "var(--evoury-bg)", boxShadow: "var(--mac-edge-ring)" }}
            >
              {!hasResults && (
                <div style={{ color: "var(--evoury-text-dim)" }}>
                  {convertRunning ? `${t.convertResults}...` : t.convertNoResults}
                </div>
              )}
              {hasResults && planEvents.length > 0 && planEvents.map((ev, i) => (
                <div
                  key={`plan-${i}`}
                  className="whitespace-pre-wrap break-all leading-snug"
                  style={{ color: "var(--evoury-text)" }}
                >
                  {planEventText(ev)}
                </div>
              ))}
              {hasResults && planEvents.length === 0 && reportEvents.length > 0 &&
                reportEvents.map((ev, i) => (
                  <div
                    key={`rep-${i}`}
                    className="whitespace-pre-wrap break-all leading-snug"
                    style={{ color: ev.ok === false ? "var(--evoury-error)" : "var(--evoury-success)" }}
                  >
                    {reportEventText(ev)}
                  </div>
                ))}
              {hasResults && planEvents.length === 0 && reportEvents.length === 0 &&
                verifyEvents.map((ev, i) => (
                  <div
                    key={`ver-${i}`}
                    className="whitespace-pre-wrap break-all leading-snug"
                    style={{ color: ev.ok === false ? "var(--evoury-error)" : "var(--evoury-text)" }}
                  >
                    {ev.detail ?? ev.message ?? ev.status ?? ""}
                  </div>
                ))}
              {dedupedNotices.map((notice, i) => (
                <div
                  key={`notice-${i}`}
                  className="whitespace-pre-wrap break-all leading-snug"
                  style={{
                    color:
                      notice.tone === "error"
                        ? "var(--evoury-error)"
                        : notice.tone === "warn"
                          ? "var(--evoury-warning)"
                          : "var(--evoury-text-dim)",
                  }}
                >
                  {notice.text}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            borderTop: "0.5px solid var(--mac-hairline)",
            background: "color-mix(in srgb, var(--evoury-bg) 55%, var(--evoury-surface))",
          }}
        >
          <div className="flex items-center gap-2">
            {convertRunning && (
              <button
                type="button"
                onClick={() => cancelKaelovunJob()}
                className="mac-btn"
                style={{ color: "var(--evoury-error)" }}
              >
                <Square className="w-3 h-3" /> {t.convertStop}
              </button>
            )}
            {convertRunning && (
              <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                <Upload className="w-3 h-3 inline me-1" strokeWidth={1.6} />
                {t.convertResults}...
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={convertRunning}
              onClick={handleClose}
              className="mac-btn disabled:opacity-40"
            >
              {t.convertClose}
            </button>
            <button
              type="button"
              disabled={convertRunning || inputs.length === 0 || recycleConfirm}
              onClick={() => void startConvert(true)}
              className="mac-btn disabled:opacity-40"
            >
              {t.convertPreview}
            </button>
            <button
              type="button"
              disabled={convertRunning || inputs.length === 0 || recycleConfirm}
              onClick={handleRunClick}
              className="mac-btn-primary disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" /> {t.convertRun}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
