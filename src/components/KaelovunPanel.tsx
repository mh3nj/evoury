import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FileArchive,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { formatBytes } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import {
  desktopCommands,
  isTauriDesktop,
  listenNativeFileDrop,
  type RustPickedFile,
} from "../lib/tauri-bridge";
import { useEvouryStore } from "../store/useEvouryStore";
import type { KaelovunReport } from "../types/evoury";

function pipelineAccent(status: string): string {
  if (status === "failed") return "var(--evoury-error)";
  if (status === "cancelled") return "var(--evoury-warning)";
  if (status === "completed") return "var(--evoury-success)";
  return "var(--evoury-accent)";
}

function inboxStatusColor(status: string): string {
  if (status === "completed") return "var(--evoury-success)";
  if (status === "failed") return "var(--evoury-error)";
  if (status === "awaiting_name" || status === "skipped") return "var(--evoury-warning)";
  return "var(--evoury-text-dim)";
}

function reportTone(report: KaelovunReport): string {
  const status = (report.status ?? "").toLowerCase();
  if (!report.ok || status.includes("fail") || status.includes("cancel")) {
    return "var(--evoury-error)";
  }
  if (status.includes("skip")) return "var(--evoury-warning)";
  return "var(--evoury-success)";
}

function NumberSetting({
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  const commit = () => {
    const parsed = Number(draft);
    if (Number.isFinite(parsed)) onCommit(parsed);
    else setDraft(String(value));
  };
  return (
    <label className="min-w-0 space-y-1">
      <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
        {label}
      </span>
      <input
        type="number"
        min={min}
        max={max}
        step={step ?? 1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="mac-input w-full min-w-0 px-2 tabular-nums"
      />
    </label>
  );
}

function TextSetting({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);
  return (
    <label className="min-w-0 space-y-1">
      <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
        {label}
      </span>
      <input
        type="text"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== value) onCommit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="mac-input w-full min-w-0 px-2"
      />
    </label>
  );
}

export function KaelovunPanel() {
  const {
    inbox,
    archivePrefs,
    pipelineState,
    kaelovunLog,
    engineHealth,
    language,
    queuePaused,
    archiveReports,
    convertRunning,
    resumeRunning,
    addInboxFile,
    removeInboxItem,
    updateArchivePrefs,
    resetArchivePrefs,
    checkEngineHealth,
    runDryRunPlan,
    runIntegritySweep,
    runKaelovunIngest,
    cancelKaelovunJob,
    pauseKaelovunJob,
    resumeKaelovunJob,
    resumeFailedKaelovun,
    setConvertDialogOpen,
    launchKaelovunStandalone,
    showToast,
    revealPathInFileManager,
    revealLastArchive,
    clearArchiveReports,
    _kaelovunBusy,
  } = useEvouryStore();

  const t = getStrings(language);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const busy = pipelineState.running || _kaelovunBusy;
  const hasQueued = inbox.some((i) => i.status === "queued");
  const accent = pipelineAccent(pipelineState.status);
  const locale = language === "fa" ? "fa-IR" : language === "de" ? "de-DE" : "en-US";

  const addPickedFiles = (picked: RustPickedFile[]) => {
    if (picked.length === 0) return;
    picked.forEach((f) => addInboxFile(f.name, f.size, f.path, f.isDir));
    showToast(`${t.kaelovunAddedInbox}: ${picked.length}`, "info");
    // Adding inputs starts the queue right away and keeps draining it until
    // every queued item is processed, so large drops do not need per-item clicks.
    void runKaelovunIngest();
  };

  const handleWebFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((f) => addInboxFile(f.name, f.size));
    showToast(`${t.kaelovunAddedInbox}: ${files.length}`, "info");
    void runKaelovunIngest();
  };

  const handleBrowse = async () => {
    if (!isTauriDesktop()) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const picked = await desktopCommands.pickPluginFiles(t.kaelovunBrowse);
      addPickedFiles(picked);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const handleBrowseFolder = async () => {
    if (!isTauriDesktop()) {
      folderInputRef.current?.click();
      return;
    }
    try {
      const picked = await desktopCommands.pickPluginFolder(t.kaelovunBrowseFolder);
      addPickedFiles(picked);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const copyReportText = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        if (!ok) throw new Error("copy failed");
      }
      showToast(t.assistantCopied, "success");
    } catch {
      showToast(t.kaelovunCopyFailed, "error");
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
            if (!disposed) addPickedFiles(picked);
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
        console.warn("[Evoury] native drag-drop listener failed:", err);
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
    // Re-register only when the language (toast text) changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, addInboxFile, showToast]);

  return (
    <div
      className="h-full overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 lg:px-8 sm:py-6"
      style={{ background: "var(--evoury-bg)" }}
    >
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
          <div className="min-w-0 space-y-0.5">
            <h1
              className="font-display text-[22px] sm:text-[26px] leading-[30px] sm:leading-[32px] font-bold tracking-tight break-words"
              style={{ color: "var(--evoury-text)" }}
            >
              {t.navKaelovun}
            </h1>
            <p className="text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.kaelovunSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void checkEngineHealth()} className="mac-btn">
              <Activity className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunHealth}
            </button>
            <button type="button" onClick={() => void runDryRunPlan()} className="mac-btn">
              <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunDryRun}
            </button>
            <button type="button" onClick={() => void runIntegritySweep()} className="mac-btn">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunVerify}
            </button>
            <button
              type="button"
              disabled={busy || resumeRunning || convertRunning}
              onClick={() => void resumeFailedKaelovun()}
              className="mac-btn disabled:opacity-40 disabled:cursor-default"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunResumeFailed}
            </button>
            <button
              type="button"
              disabled={convertRunning}
              onClick={() => setConvertDialogOpen(true)}
              className="mac-btn disabled:opacity-40 disabled:cursor-default"
            >
              <FileArchive className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunConvertArchives}
            </button>
            <button
              type="button"
              onClick={() => void launchKaelovunStandalone()}
              className="mac-btn"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunStandalone}
            </button>
          </div>
        </div>

        {/* Pipeline Status Capsule */}
        <div className="mac-card p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
            <span
              className="text-[13px] font-medium break-words"
              style={{ color: pipelineState.status === "failed" ? "var(--evoury-error)" : "var(--evoury-text)" }}
            >
              {t.kaelovunPipeline}: {pipelineState.stage}
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[12px] tabular-nums shrink-0" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{pipelineState.pct}%</span>
              {busy && !convertRunning && !queuePaused && (
                <button
                  type="button"
                  onClick={() => void pauseKaelovunJob()}
                  className="mac-btn h-6"
                >
                  <Pause className="w-3 h-3" /> {t.kaelovunPause}
                </button>
              )}
              {queuePaused && (
                <button
                  type="button"
                  onClick={() => void resumeKaelovunJob()}
                  className="mac-btn h-6"
                  style={{ color: "var(--evoury-accent)" }}
                >
                  <Play className="w-3 h-3" /> {t.kaelovunResume}
                </button>
              )}
              {(pipelineState.running || (queuePaused && hasQueued)) && (
                <button
                  type="button"
                  onClick={() => cancelKaelovunJob()}
                  className="mac-btn h-6"
                  style={{ color: "var(--evoury-error)" }}
                >
                  <Square className="w-3 h-3" /> {t.kaelovunCancel}
                </button>
              )}
            </div>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--mac-segment-track)" }}>
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{ width: `${pipelineState.pct}%`, background: accent }}
            />
          </div>
          {queuePaused && (
            <div className="text-[11px]" style={{ color: "var(--evoury-warning)" }}>
              {t.kaelovunQueuePaused}
            </div>
          )}
          {pipelineState.lastSummary && (
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <span>
                {t.kaelovunProcessed}: {pipelineState.lastSummary.processed}
              </span>
              <span
                style={{
                  color:
                    pipelineState.lastSummary.failed > 0 ? "var(--evoury-error)" : "var(--evoury-text-dim)",
                }}
              >
                {t.kaelovunFailed}: {pipelineState.lastSummary.failed}
              </span>
              <span
                style={{
                  color:
                    pipelineState.lastSummary.warnings > 0 ? "var(--evoury-warning)" : "var(--evoury-text-dim)",
                }}
              >
                {t.kaelovunWarnings}: {pipelineState.lastSummary.warnings}
              </span>
              {(pipelineState.lastSummary.skipped ?? 0) > 0 && (
                <span style={{ color: "var(--evoury-warning)" }}>
                  {t.kaelovunSkipped}: {pipelineState.lastSummary.skipped}
                </span>
              )}
              <span>{formatBytes(pipelineState.lastSummary.savedBytes)}</span>
              <span>{pipelineState.lastSummary.durationSec}s</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* _Inbox Drop Zone + Queue */}
          <div className="min-w-0 space-y-4 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
                {t.kaelovunInboxTitle}
              </h2>
              <label className="flex items-center gap-2 text-[12px] cursor-pointer" style={{ color: "var(--evoury-text-dim)" }}>
                <input
                  type="checkbox"
                  checked={archivePrefs.autoWatchInbox}
                  onChange={(e) => updateArchivePrefs({ autoWatchInbox: e.target.checked })}
                />
                {t.kaelovunAutoWatch}
              </label>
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
                handleWebFiles(e.dataTransfer.files);
              }}
              className="rounded-xl p-4 sm:p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors"
              style={{
                border: `1.5px dashed ${dragOver ? "var(--evoury-accent)" : "var(--evoury-border-light)"}`,
                background: dragOver ? "var(--evoury-accent-glow)" : "var(--mac-card-bg)",
              }}
            >
              <Upload className="w-5 h-5" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
              <div className="text-[13px] font-medium" style={{ color: "var(--evoury-text)" }}>
                {t.kaelovunDropTitle}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                <button type="button" onClick={() => void handleBrowseFolder()} className="mac-btn">
                  <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunBrowseFolder}
                </button>
                <button type="button" onClick={() => void handleBrowse()} className="mac-btn">
                  {t.kaelovunBrowse}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runKaelovunIngest()}
                  className="mac-btn-primary disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" /> {t.kaelovunProcessAll}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleWebFiles(e.target.files);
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
                  handleWebFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            <div className="mac-card overflow-hidden">
              {inbox.length === 0 ? (
                <div className="px-4 py-8 text-center text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.kaelovunInboxEmpty}
                </div>
              ) : (
                inbox.map((item, i) => {
                  const locked =
                    item.status === "processing" || item.status === "awaiting_name";
                  const note = item.error ?? item.result;
                  return (
                    <div
                      key={item.id}
                      className="mac-hover-row px-3.5 sm:px-4 py-2.5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"
                      style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div
                          className="font-mono text-[11px] leading-snug break-words"
                          style={{ color: "var(--evoury-text)" }}
                          title={item.path ?? item.fileName}
                        >
                          {item.fileName}
                        </div>
                        {note && (
                          <div
                            className="text-[10px] leading-snug break-words"
                            title={note}
                            style={{
                              color:
                                item.status === "failed" ? "var(--evoury-error)" : "var(--evoury-text-dim)",
                            }}
                          >
                            {note}
                          </div>
                        )}
                        <div
                          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]"
                          style={{ color: "var(--evoury-text-dim)" }}
                        >
                          <span className="capitalize">{item.detectedType}</span>
                          <span aria-hidden="true" style={{ color: "var(--evoury-text-tertiary)" }}>
                            ·
                          </span>
                          <span className="whitespace-nowrap tabular-nums font-mono">
                            {formatBytes(item.size)}
                          </span>
                          <span aria-hidden="true" style={{ color: "var(--evoury-text-tertiary)" }}>
                            ·
                          </span>
                          <span className="capitalize whitespace-nowrap" style={{ color: inboxStatusColor(item.status) }}>
                            {item.status.replace("_", " ")}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                        {(item.status === "queued" ||
                          item.status === "failed" ||
                          item.status === "skipped") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runKaelovunIngest(item.id)}
                            className="mac-btn h-6 px-2 text-[11px] disabled:opacity-40 disabled:cursor-default"
                            style={{ color: "var(--evoury-accent)" }}
                          >
                            {t.kaelovunIngest}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => removeInboxItem(item.id)}
                          aria-label={`${t.assistantDeleteChat} ${item.fileName}`}
                          className="cursor-pointer disabled:opacity-30 disabled:cursor-default"
                          style={{ color: "var(--evoury-text-dim)" }}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Archive Profile & Engine Health */}
          <div className="min-w-0 space-y-4 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
                {t.kaelovunProfileTitle}
              </h2>
              <button
                type="button"
                onClick={() => void resetArchivePrefs()}
                className="mac-btn h-6 px-2 text-[11px]"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunSettingsReset}
              </button>
            </div>
            <div className="mac-card p-4 space-y-3 text-[12px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="min-w-0 space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunEngine}</span>
                  <select
                    value={archivePrefs.engine}
                    onChange={(e) => updateArchivePrefs({ engine: e.target.value as "adobe" | "affinity" })}
                    className="mac-input w-full min-w-0 px-2"
                  >
                    <option value="adobe">{t.kaelovunEngineAdobe}</option>
                    <option value="affinity">{t.kaelovunEngineAffinity}</option>
                  </select>
                </label>
                <label className="min-w-0 space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunTargetFormat}</span>
                  <select
                    value={archivePrefs.format}
                    onChange={(e) => updateArchivePrefs({ format: e.target.value as typeof archivePrefs.format })}
                    className="mac-input w-full min-w-0 px-2"
                  >
                    <option value="smallest">{t.dupsSmallest}</option>
                    <option value="7z">7z</option>
                    <option value="rar">RAR</option>
                    <option value="zip">ZIP</option>
                  </select>
                </label>
                <label className="min-w-0 space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunCompression}</span>
                  <select
                    value={archivePrefs.level}
                    onChange={(e) => updateArchivePrefs({ level: e.target.value as typeof archivePrefs.level })}
                    className="mac-input w-full min-w-0 px-2"
                  >
                    <option value="best">{t.kaelovunLevelBest}</option>
                    <option value="normal">{t.kaelovunLevelNormal}</option>
                    <option value="fast">{t.kaelovunLevelFast}</option>
                  </select>
                </label>
                <label className="min-w-0 space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunVerification}</span>
                  <select
                    value={archivePrefs.verify}
                    onChange={(e) => updateArchivePrefs({ verify: e.target.value as typeof archivePrefs.verify })}
                    className="mac-input w-full min-w-0 px-2"
                  >
                    <option value="paranoid">{t.kaelovunVerifyParanoid}</option>
                    <option value="standard">{t.kaelovunVerifyStandard}</option>
                  </select>
                </label>
                <label className="min-w-0 space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunAfterConvert}</span>
                  <select
                    value={archivePrefs.afterConvert}
                    onChange={(e) => updateArchivePrefs({ afterConvert: e.target.value as typeof archivePrefs.afterConvert })}
                    className="mac-input w-full min-w-0 px-2"
                  >
                    <option value="keep">{t.kaelovunAfterKeep}</option>
                    <option value="recycle">{t.kaelovunAfterRecycle}</option>
                  </select>
                </label>
                <label className="min-w-0 space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunNamingMode}</span>
                  <select
                    value={archivePrefs.namingMode}
                    onChange={(e) => updateArchivePrefs({ namingMode: e.target.value as typeof archivePrefs.namingMode })}
                    className="mac-input w-full min-w-0 px-2"
                  >
                    <option value="manual">{t.kaelovunNamingManual}</option>
                    <option value="automation">{t.kaelovunNamingAutomation}</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2 pt-2" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
                <label className="flex items-start gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={archivePrefs.writeSidecar}
                    onChange={(e) => updateArchivePrefs({ writeSidecar: e.target.checked })}
                  />
                  <span className="min-w-0 break-words">{t.kaelovunWriteSidecar} (<code className="font-mono text-[11px]">.kaelovun.json</code>)</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={archivePrefs.interactiveNaming}
                    onChange={(e) => updateArchivePrefs({ interactiveNaming: e.target.checked })}
                  />
                  <span className="min-w-0 break-words">{t.kaelovunInteractiveNaming}</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={archivePrefs.exportPreviews}
                    onChange={(e) => updateArchivePrefs({ exportPreviews: e.target.checked })}
                  />
                  <span className="min-w-0 break-words">{t.kaelovunExportPreviews}</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={archivePrefs.storePrecompressed}
                    onChange={(e) => updateArchivePrefs({ storePrecompressed: e.target.checked })}
                  />
                  <span className="min-w-0 break-words">{t.kaelovunStorePrecompressed}</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={archivePrefs.test}
                    onChange={(e) => updateArchivePrefs({ test: e.target.checked })}
                  />
                  <span className="min-w-0 break-words">{t.kaelovunTestArchive}</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={archivePrefs.noCleanup}
                    onChange={(e) => updateArchivePrefs({ noCleanup: e.target.checked })}
                  />
                  <span className="min-w-0 break-words">
                    {t.kaelovunNoCleanup}
                    <span className="block text-[10px] leading-snug" style={{ color: "var(--evoury-text-dim)" }}>
                      {t.kaelovunNoCleanupHint}
                    </span>
                  </span>
                </label>
              </div>

              <div className="space-y-2 pt-2" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
                <div className="text-[11px] font-medium" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.kaelovunSettingsAdvanced}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="min-w-0 space-y-1">
                    <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunSolid}</span>
                    <select
                      value={archivePrefs.solid}
                      onChange={(e) => updateArchivePrefs({ solid: e.target.value as typeof archivePrefs.solid })}
                      className="mac-input w-full min-w-0 px-2"
                    >
                      <option value="solid">{t.kaelovunSolidSolid}</option>
                      <option value="type">{t.kaelovunSolidType}</option>
                      <option value="off">{t.kaelovunSolidOff}</option>
                    </select>
                  </label>
                  <NumberSetting
                    label={t.kaelovunDictMb}
                    value={archivePrefs.dictMb}
                    min={1}
                    max={1024}
                    onCommit={(dictMb) => updateArchivePrefs({ dictMb })}
                  />
                  <NumberSetting
                    label={t.kaelovunRecoveryPct}
                    value={archivePrefs.recoveryPct}
                    min={0}
                    max={10}
                    onCommit={(recoveryPct) => updateArchivePrefs({ recoveryPct })}
                  />
                  <NumberSetting
                    label={t.kaelovunThreads}
                    value={archivePrefs.threads}
                    min={0}
                    max={64}
                    onCommit={(threads) => updateArchivePrefs({ threads })}
                  />
                  <NumberSetting
                    label={t.kaelovunMaxExtractGb}
                    value={archivePrefs.maxExtractGb}
                    min={0.01}
                    max={100000}
                    step={0.1}
                    onCommit={(maxExtractGb) => updateArchivePrefs({ maxExtractGb })}
                  />
                  <NumberSetting
                    label={t.kaelovunMaxRatio}
                    value={archivePrefs.maxRatio}
                    min={2}
                    max={1000000}
                    onCommit={(maxRatio) => updateArchivePrefs({ maxRatio })}
                  />
                  <NumberSetting
                    label={t.kaelovunRatioFloorMb}
                    value={archivePrefs.ratioFloorMb}
                    min={1}
                    max={1000000}
                    onCommit={(ratioFloorMb) => updateArchivePrefs({ ratioFloorMb })}
                  />
                  <NumberSetting
                    label={t.kaelovunMaxFiles}
                    value={archivePrefs.maxFiles}
                    min={1}
                    max={100000000}
                    onCommit={(maxFiles) => updateArchivePrefs({ maxFiles })}
                  />
                  <TextSetting
                    label={t.kaelovunSevenzipPath}
                    value={archivePrefs.sevenzipPath}
                    placeholder={t.kaelovunSevenzipPlaceholder}
                    onCommit={(sevenzipPath) => updateArchivePrefs({ sevenzipPath })}
                  />
                  <TextSetting
                    label={t.kaelovunWorkspacePath}
                    value={archivePrefs.workspacePath}
                    placeholder={t.kaelovunWorkspacePlaceholder}
                    onCommit={(workspacePath) => updateArchivePrefs({ workspacePath })}
                  />
                </div>
              </div>
            </div>

            {engineHealth && (
              <div className="mac-card overflow-hidden">
                <div className="px-4 py-2.5 text-[12px] font-semibold" style={{ borderBottom: "0.5px solid var(--mac-hairline)", color: "var(--evoury-text)" }}>
                  {t.kaelovunReachability}
                </div>
                {engineHealth.map((c, i) => (
                  <div
                    key={c.name}
                    className="px-4 py-2.5 flex items-start justify-between gap-3 text-[12px]"
                    style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                  >
                    <div className="min-w-0">
                      <div className="font-medium break-words" style={{ color: "var(--evoury-text)" }}>{c.name}</div>
                      <div className="text-[11px] break-words" style={{ color: "var(--evoury-text-dim)" }}>{c.detail}</div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] shrink-0" style={{ color: c.ok ? "var(--evoury-success)" : "var(--evoury-warning)" }}>
                      {c.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                      {c.ok ? t.kaelovunReady : t.kaelovunStandby}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Per-archive reports */}
        <div className="mac-card overflow-hidden">
          <div
            className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
          >
            <div className="text-[12px] font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.kaelovunReportsTitle}{" "}
              <span className="tabular-nums text-[11px] font-normal" style={{ color: "var(--evoury-text-dim)" }}>
                ({archiveReports.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={archiveReports.length === 0}
                onClick={() => void copyReportText(JSON.stringify(archiveReports[0], null, 2))}
                className="mac-btn h-6 px-2 text-[11px] disabled:opacity-40 disabled:cursor-default"
              >
                <Copy className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunReportCopyLatest}
              </button>
              <button
                type="button"
                disabled={archiveReports.length === 0}
                onClick={() => void revealLastArchive()}
                className="mac-btn h-6 px-2 text-[11px] disabled:opacity-40 disabled:cursor-default"
              >
                <FolderOpen className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunRevealArchive}
              </button>
              <button
                type="button"
                disabled={archiveReports.length === 0}
                onClick={() => clearArchiveReports()}
                className="mac-btn h-6 px-2 text-[11px] disabled:opacity-40 disabled:cursor-default"
              >
                <Trash2 className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunClearReports}
              </button>
            </div>
          </div>
          {archiveReports.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.kaelovunNoReports}
            </div>
          ) : (
            archiveReports.map((report, i) => (
              <div
                key={`${report.jobId}-${report.archive ?? report.name}-${report.status ?? ""}-${i}`}
                className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"
                style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
              >
                <div className="min-w-0 flex-1 space-y-1 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium break-words" style={{ color: "var(--evoury-text)" }}>
                      {report.name}{report.format ? `.${report.format}` : ""}
                    </span>
                    {report.status && (
                      <span style={{ color: reportTone(report) }}>{report.status}</span>
                    )}
                    {report.targetFormat && report.targetFormat !== report.format && (
                      <span style={{ color: "var(--evoury-text-dim)" }}>{"->"} {report.targetFormat}</span>
                    )}
                  </div>
                  {report.archive && (
                    <div className="font-mono text-[10px] break-all" style={{ color: "var(--evoury-text-dim)" }}>
                      {report.archive}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                    {report.sourceBytes > 0 && <span>{formatBytes(report.sourceBytes)}</span>}
                    {report.archiveBytes > 0 && <span>{formatBytes(report.archiveBytes)}</span>}
                    {report.files > 0 && <span>{report.files} {t.kaelovunColFile.toLowerCase()}</span>}
                    {report.seconds > 0 && <span>{report.seconds.toFixed(2)}s</span>}
                    {report.timestamp && (
                      <span>{new Date(report.timestamp).toLocaleString(locale)}</span>
                    )}
                  </div>
                  {(report.detail || report.message) && (
                    <div className="break-words" style={{ color: "var(--evoury-text-dim)" }}>
                      {report.detail ?? report.message}
                    </div>
                  )}
                  {report.warnings.length > 0 && (
                    <div className="break-words" style={{ color: "var(--evoury-warning)" }}>
                      {report.warnings.join(" | ")}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start">
                  <button
                    type="button"
                    onClick={() => void copyReportText(JSON.stringify(report, null, 2))}
                    className="mac-btn h-6 px-2 text-[11px]"
                  >
                    <Copy className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunReportCopy}
                  </button>
                  {report.archive && (
                    <button
                      type="button"
                      onClick={() => void revealPathInFileManager(report.archive as string)}
                      className="mac-btn h-6 px-2 text-[11px]"
                    >
                      <FolderOpen className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunRevealArchive}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <details open={kaelovunLog.length > 0} className="mac-card overflow-hidden">
          <summary
            className="px-4 py-2.5 text-[12px] font-medium cursor-pointer select-none list-none flex items-center justify-between gap-3"
            style={{ color: "var(--evoury-text-dim)" }}
          >
            <span className="min-w-0 break-words">{t.kaelovunEventLog}</span>
            <span className="tabular-nums text-[11px] shrink-0">{kaelovunLog.length}</span>
          </summary>
          <div
            className="max-h-64 overflow-auto p-3 font-mono text-[11px] space-y-1.5"
            style={{ borderTop: "0.5px solid var(--mac-hairline)" }}
          >
            {kaelovunLog.length === 0 && (
              <div style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunNoEvents}</div>
            )}
            {kaelovunLog.map((ev, i) => (
              <div
                key={i}
                className="whitespace-pre-wrap break-all leading-snug select-text"
                style={{ color: ev.event === "error" ? "var(--evoury-error)" : ev.event === "warning" ? "var(--evoury-warning)" : ev.event === "sidecar_written" ? "var(--evoury-success)" : "var(--evoury-text)" }}
              >
                {JSON.stringify(ev)}
              </div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
