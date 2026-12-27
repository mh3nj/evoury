import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { formatBytes } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { paginate } from "../lib/pagination";
import { useEvouryStore } from "../store/useEvouryStore";
import { PaginationBar } from "./PaginationBar";

export function HealthPanel() {
  const {
    assets,
    archivePrefs,
    language,
    pageSizes,
    setPageSize,
    updateArchivePrefs,
    runIntegritySweep,
    regeneratePreview,
    convertAssetFormat,
    openViewer,
  } = useEvouryStore();

  const t = getStrings(language);
  const [page, setPage] = useState(1);

  const live = useMemo(() => assets.filter((a) => !a.trashed), [assets]);
  const paged = useMemo(
    () => paginate(live, page, pageSizes.health),
    [live, page, pageSizes.health],
  );
  const verified = live.filter((a) => a.integrity === "verified").length;
  const flagged = live.filter((a) => a.integrity !== "verified");
  const missingSidecar = live.filter((a) => !a.hasSidecar).length;
  const splitVolumes = live.filter((a) => a.isSplitVolume).length;

  return (
    <div className="flex flex-col h-full min-h-0" style={{ background: "var(--evoury-bg)" }}>
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.healthTitle}
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--evoury-text-dim)" }}>
              {t.healthSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runIntegritySweep()}
            className="mac-btn-primary whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" /> {t.healthRunSweep}
          </button>
        </div>

        {/* Flat stats row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: t.healthVerified, value: `${verified} / ${live.length}` },
            { label: t.healthFlagged, value: `${flagged.length}` },
            { label: t.healthMissingSidecar, value: `${missingSidecar}` },
            { label: t.healthSplitSets, value: `${splitVolumes}` },
          ].map((stat) => (
            <div key={stat.label} className="mac-card p-4">
              <div className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>{stat.label}</div>
              <div className="text-2xl font-semibold mt-1 tabular-nums" style={{ color: "var(--evoury-text)" }}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Schedule control */}
        <div className="mac-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <div className="font-medium" style={{ color: "var(--evoury-text)" }}>{t.healthScheduleTitle}</div>
            <div style={{ color: "var(--evoury-text-dim)" }}>
              {t.healthScheduleDesc}
            </div>
          </div>
          <select
            aria-label={t.healthScheduleTitle}
            value={archivePrefs.scheduleIntegrityHours}
            onChange={(e) => updateArchivePrefs({ scheduleIntegrityHours: Number(e.target.value) })}
            className="mac-input h-8 px-3"
          >
            <option value={0}>{t.healthManual}</option>
            <option value={24}>{t.health24h}</option>
            <option value={168}>{t.healthWeekly}</option>
            <option value={720}>{t.healthMonthly}</option>
          </select>
        </div>

        {/* Asset integrity table */}
        <div className="mac-card overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr style={{ background: "var(--evoury-surface)", color: "var(--evoury-text-dim)" }}>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.healthColPackage}</th>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.healthColStatus}</th>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.healthColSidecar}</th>
                <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.healthColSize}</th>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.healthColLastVerified}</th>
                <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.healthColActions}</th>
              </tr>
            </thead>
            <tbody>
              {paged.items.map((a) => {
                const ok = a.integrity === "verified";
                return (
                  <tr key={a.id} className="border-b mac-hover-row" style={{ borderColor: "var(--mac-hairline)" }}>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => openViewer(a.id, "archive")}
                        className="font-medium hover:underline text-start cursor-pointer"
                        style={{ color: "var(--evoury-text)" }}
                      >
                        {a.name}.{a.archiveFormat}
                      </button>
                      {a.isSplitVolume && (
                        <div style={{ color: "var(--evoury-text-dim)" }}>{a.splitParts} {t.healthSplitSets}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className="inline-flex items-center gap-1 capitalize"
                        style={{ color: ok ? "var(--evoury-success)" : a.integrity === "crc_mismatch" ? "var(--evoury-error)" : "var(--evoury-warning)" }}
                      >
                        {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        {a.integrity.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-2.5" style={{ color: a.hasSidecar ? "var(--evoury-text)" : "var(--evoury-warning)" }}>
                      {a.hasSidecar ? t.healthPresent : t.healthMissing}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums font-mono" style={{ color: "var(--evoury-text-dim)" }}>
                      {formatBytes(a.fileSize)}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                      {a.lastVerifiedAt ? new Date(a.lastVerifiedAt).toLocaleDateString() : t.healthNever}
                    </td>
                    <td className="px-4 py-2.5 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void runIntegritySweep([a.id])}
                          className="hover:underline cursor-pointer"
                          style={{ color: "var(--evoury-accent)" }}
                        >
                          {t.kaelovunVerify}
                        </button>
                        <button
                          type="button"
                          onClick={() => void regeneratePreview(a.id)}
                          className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                          style={{ color: "var(--evoury-text-dim)" }}
                        >
                          <RefreshCw className="w-3 h-3" /> {t.viewerPreview}
                        </button>
                        {!a.hasSidecar && (
                          <button
                            type="button"
                            onClick={() => void convertAssetFormat(a.id, "7z")}
                            className="hover:underline cursor-pointer"
                            style={{ color: "var(--evoury-text)" }}
                          >
                            {t.healthBuildSidecar}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <PaginationBar
        page={paged.page}
        totalPages={paged.totalPages}
        totalItems={paged.totalItems}
        pageSize={paged.pageSize}
        startIndex={paged.startIndex}
        endIndex={paged.endIndex}
        label={t.paginationPackages}
        onPageChange={setPage}
        onPageSizeChange={(size) => setPageSize("health", size)}
      />
    </div>
  );
}
