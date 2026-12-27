import { useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Play,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { formatBytes } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { useEvouryStore } from "../store/useEvouryStore";

export function KaelovunPanel() {
  const {
    inbox,
    archivePrefs,
    pipelineState,
    kaelovunLog,
    engineHealth,
    language,
    addInboxFile,
    removeInboxItem,
    updateArchivePrefs,
    checkEngineHealth,
    runDryRunPlan,
    runIntegritySweep,
    runKaelovunIngest,
    cancelKaelovunJob,
    launchKaelovunStandalone,
    showToast,
  } = useEvouryStore();

  const t = getStrings(language);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => addInboxFile(f.name, f.size));
    showToast(`${t.kaelovunAddedInbox}: ${files.length}`, "info");
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-0.5">
            <h1 className="font-display text-[26px] leading-[32px] font-bold tracking-tight" style={{ color: "var(--evoury-text)" }}>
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
              onClick={() => void launchKaelovunStandalone()}
              className="mac-btn"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.kaelovunStandalone}
            </button>
          </div>
        </div>

        {/* Pipeline Status Capsule */}
        <div className="mac-card p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[13px] font-medium" style={{ color: "var(--evoury-text)" }}>
              {t.kaelovunPipeline}: {pipelineState.stage}
            </span>
            <div className="flex items-center gap-3 text-[12px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{pipelineState.pct}%</span>
              {pipelineState.running && (
                <button type="button" onClick={cancelKaelovunJob} className="mac-btn h-6" style={{ color: "var(--evoury-error)" }}>
                  <Square className="w-3 h-3" /> {t.kaelovunCancel}
                </button>
              )}
            </div>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--mac-segment-track)" }}>
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{ width: `${pipelineState.pct}%`, background: "var(--evoury-accent)" }}
            />
          </div>
          {pipelineState.lastSummary && (
            <p className="text-[11px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
              {pipelineState.lastSummary.processed} · {pipelineState.lastSummary.warnings} · {formatBytes(pipelineState.lastSummary.savedBytes)} · {pipelineState.lastSummary.durationSec}s
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* _Inbox Drop Zone + Queue */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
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
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              className="rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors"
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
                <button type="button" onClick={() => fileInputRef.current?.click()} className="mac-btn">
                  {t.kaelovunBrowse}
                </button>
                <button
                  type="button"
                  disabled={pipelineState.running}
                  onClick={() => void runKaelovunIngest()}
                  className="mac-btn-primary disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" /> {t.kaelovunProcessNext}
                </button>
              </div>
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
            </div>

            <div className="mac-card overflow-hidden">
              <table className="w-full text-[12px] border-collapse">
                <thead>
                  <tr style={{ color: "var(--evoury-text-dim)", borderBottom: "0.5px solid var(--mac-hairline)" }}>
                    <th className="text-start px-3.5 h-8 font-medium">{t.kaelovunColFile}</th>
                    <th className="text-start px-3 h-8 font-medium">{t.kaelovunColType}</th>
                    <th className="text-end px-3 h-8 font-medium">{t.kaelovunColSize}</th>
                    <th className="text-start px-3 h-8 font-medium">{t.kaelovunColStatus}</th>
                    <th className="text-end px-3.5 h-8 font-medium">{t.kaelovunColAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {inbox.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
                        {t.kaelovunInboxEmpty}
                      </td>
                    </tr>
                  )}
                  {inbox.map((item, i) => (
                    <tr key={item.id} className="mac-hover-row" style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}>
                      <td className="px-3.5 h-9 font-mono text-[11px]" style={{ color: "var(--evoury-text)" }}>{item.fileName}</td>
                      <td className="px-3 h-9 capitalize" style={{ color: "var(--evoury-text-dim)" }}>{item.detectedType}</td>
                      <td className="px-3 h-9 text-end tabular-nums font-mono text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{formatBytes(item.size)}</td>
                      <td className="px-3 h-9 capitalize" style={{ color: item.status === "completed" ? "var(--evoury-success)" : item.status === "awaiting_name" ? "var(--evoury-warning)" : "var(--evoury-text-dim)" }}>
                        {item.status.replace("_", " ")}
                      </td>
                      <td className="px-3.5 h-9 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {item.status === "queued" && (
                            <button
                              type="button"
                              onClick={() => void runKaelovunIngest(item.id)}
                              className="text-[11px] hover:underline cursor-pointer"
                              style={{ color: "var(--evoury-accent)" }}
                            >
                              {t.kaelovunIngest}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeInboxItem(item.id)}
                            aria-label={`${t.assistantDeleteChat} ${item.fileName}`}
                            className="cursor-pointer"
                            style={{ color: "var(--evoury-text-dim)" }}
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Archive Profile & Engine Health */}
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.kaelovunProfileTitle}
            </h2>
            <div className="mac-card p-4 space-y-3 text-[12px]">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunEngine}</span>
                  <select
                    value={archivePrefs.engine}
                    onChange={(e) => updateArchivePrefs({ engine: e.target.value as "adobe" | "affinity" })}
                    className="mac-input w-full px-2"
                  >
                    <option value="adobe">{t.kaelovunEngineAdobe}</option>
                    <option value="affinity">{t.kaelovunEngineAffinity}</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunTargetFormat}</span>
                  <select
                    value={archivePrefs.format}
                    onChange={(e) => updateArchivePrefs({ format: e.target.value as typeof archivePrefs.format })}
                    className="mac-input w-full px-2"
                  >
                    <option value="smallest">{t.dupsSmallest}</option>
                    <option value="7z">7z</option>
                    <option value="rar">RAR</option>
                    <option value="zip">ZIP</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunCompression}</span>
                  <select
                    value={archivePrefs.level}
                    onChange={(e) => updateArchivePrefs({ level: e.target.value as typeof archivePrefs.level })}
                    className="mac-input w-full px-2"
                  >
                    <option value="best">{t.kaelovunLevelBest}</option>
                    <option value="normal">{t.kaelovunLevelNormal}</option>
                    <option value="fast">{t.kaelovunLevelFast}</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunVerification}</span>
                  <select
                    value={archivePrefs.verify}
                    onChange={(e) => updateArchivePrefs({ verify: e.target.value as typeof archivePrefs.verify })}
                    className="mac-input w-full px-2"
                  >
                    <option value="paranoid">{t.kaelovunVerifyParanoid}</option>
                    <option value="standard">{t.kaelovunVerifyStandard}</option>
                  </select>
                </label>
              </div>
              <div className="space-y-2 pt-2" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
                <label className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    checked={archivePrefs.writeSidecar}
                    onChange={(e) => updateArchivePrefs({ writeSidecar: e.target.checked })}
                  />
                  <span>{t.kaelovunWriteSidecar} (<code className="font-mono text-[11px]">.kaelovun.json</code>)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    checked={archivePrefs.interactiveNaming}
                    onChange={(e) => updateArchivePrefs({ interactiveNaming: e.target.checked })}
                  />
                  <span>{t.kaelovunInteractiveNaming}</span>
                </label>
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
                    <div>
                      <div className="font-medium" style={{ color: "var(--evoury-text)" }}>{c.name}</div>
                      <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{c.detail}</div>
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

        <details open={kaelovunLog.length > 0} className="mac-card overflow-hidden">
          <summary
            className="px-4 py-2.5 text-[12px] font-medium cursor-pointer select-none list-none flex items-center justify-between"
            style={{ color: "var(--evoury-text-dim)" }}
          >
            <span>{t.kaelovunEventLog}</span>
            <span className="tabular-nums text-[11px]">{kaelovunLog.length}</span>
          </summary>
          <div
            className="max-h-56 overflow-auto p-3 font-mono text-[11px] space-y-1"
            style={{ borderTop: "0.5px solid var(--mac-hairline)" }}
          >
            {kaelovunLog.length === 0 && (
              <div style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunNoEvents}</div>
            )}
            {kaelovunLog.map((ev, i) => (
              <div key={i} className="truncate" style={{ color: ev.event === "error" ? "var(--evoury-error)" : ev.event === "warning" ? "var(--evoury-warning)" : ev.event === "sidecar_written" ? "var(--evoury-success)" : "var(--evoury-text)" }}>
                {JSON.stringify(ev)}
              </div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
