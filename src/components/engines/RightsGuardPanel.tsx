import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { buildClearanceMatrix, generateRightsManifestHtml, sha256Hex } from "../../lib/engines/rightsguard";
import { getStrings } from "../../lib/i18n";
import { useEvouryStore } from "../../store/useEvouryStore";

export function RightsGuardPanel() {
  const { assets, projects, showToast, language } = useEvouryStore();
  const t = getStrings(language);
  const [scope, setScope] = useState<string>("all");
  const [signer, setSigner] = useState("");
  const [lastHash, setLastHash] = useState<string | null>(null);

  const scopedAssets = useMemo(() => {
    if (scope === "all") return assets.filter((a) => !a.trashed);
    return assets.filter((a) => !a.trashed && a.projectIds.includes(scope));
  }, [assets, scope]);

  const scopeLabel =
    scope === "all" ? t.rightsFullVault : (projects.find((p) => p.id === scope)?.name ?? scope);

  const matrix = useMemo(() => buildClearanceMatrix(scopedAssets, scopeLabel), [scopedAssets, scopeLabel]);

  const tierLabel = (tier: string) => {
    switch (tier) {
      case "commercial": return t.rightsTierCommercial;
      case "attribution": return t.rightsTierAttribution;
      case "personal": return t.rightsTierPersonal;
      case "missing": return t.rightsTierMissing;
      default: return t.rightsTierUnknown;
    }
  };
  const statusLabel = (st: string) =>
    st === "cleared" ? t.rightsStatusCleared : st === "blocked" ? t.rightsStatusBlocked : t.rightsStatusReview;
  const riskNoteLabel = (tier: string) => {
    switch (tier) {
      case "commercial": return t.rightsNoteCommercial;
      case "attribution": return t.rightsNoteAttribution;
      case "personal": return t.rightsNotePersonal;
      case "missing": return t.rightsNoteMissing;
      default: return t.rightsNoteUnknown;
    }
  };
  const effectiveSigner = signer.trim() || t.rightsSignerDefault;

  const downloadBlob = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  const handleExportHtml = async () => {
    const hash = await sha256Hex(JSON.stringify({ scopeLabel, signer: effectiveSigner, rows: matrix.rows }));
    setLastHash(hash);
    const html = generateRightsManifestHtml(matrix, effectiveSigner, hash);
    downloadBlob(html, `RightsGuard_${scopeLabel.replace(/\s+/g, "_")}.html`, "text/html;charset=utf-8");
    showToast(t.rightsExportHtmlToast, "success");
  };

  const handleExportJson = async () => {
    const hash = await sha256Hex(JSON.stringify({ scopeLabel, signer: effectiveSigner, rows: matrix.rows }));
    setLastHash(hash);
    downloadBlob(
      JSON.stringify({ ...matrix, signer: effectiveSigner, sha256: hash }, null, 2),
      `RightsGuard_${scopeLabel.replace(/\s+/g, "_")}.json`,
      "application/json",
    );
    showToast(t.rightsExportJsonToast, "success");
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" style={{ color: "var(--evoury-accent)" }} />
              <h1 className="font-display text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
                RightsGuard
              </h1>
            </div>
            <p className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>
              {t.rightsSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              className="px-3 py-1.5 rounded-md border text-xs flex items-center gap-1.5 cursor-pointer"
              style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text)" }}
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
            <button
              type="button"
              onClick={() => void handleExportHtml()}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              style={{ background: "var(--evoury-accent)", color: "var(--evoury-accent-fg)" }}
            >
              <Download className="w-3.5 h-3.5" /> {t.rightsExportHtmlBtn}
            </button>
          </div>
        </div>

        <div
          className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.rightsProjectScope}</span>
              <select
                aria-label={t.rightsScopeAria}
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="rounded border px-2 py-1 outline-none"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              >
                <option value="all">{t.rightsFullVault}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.rightsSignedBy}</span>
              <input
                type="text"
                value={signer}
                onChange={(e) => setSigner(e.target.value)}
                placeholder={t.rightsSignerDefault}
                aria-label={t.rightsSignerAria}
                className="rounded border px-2 py-1 outline-none w-44"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              />
            </label>
          </div>

          <div
            className="flex items-center gap-1.5 font-medium"
            style={{
              color:
                matrix.status === "cleared"
                  ? "var(--evoury-success)"
                  : matrix.status === "blocked"
                    ? "var(--evoury-error)"
                    : "var(--evoury-warning)",
            }}
          >
            {matrix.status === "cleared" ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <ShieldAlert className="w-4 h-4" />
            )}
            <span>
              {statusLabel(matrix.status)} · {matrix.counts.commercial} {t.rightsCommercialSuffix} · {matrix.counts.missingOrUnknown} {t.rightsReviewSuffix} · {matrix.counts.personal} {t.rightsBlockedSuffix}
            </span>
          </div>
        </div>

        {lastHash && (
          <div
            className="rounded-lg border px-4 py-2 text-[11px] font-mono break-all"
            style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text-dim)" }}
          >
            {t.rightsLastHash}: <span style={{ color: "var(--evoury-text)" }}>{lastHash}</span>
          </div>
        )}

        <div className="rounded-xl border overflow-x-auto" style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)" }}>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr style={{ background: "var(--evoury-bg)", color: "var(--evoury-text-dim)" }}>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.rightsColPackage}</th>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.rightsColTier}</th>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.rightsColLicenseDoc}</th>
                <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.rightsColFonts}</th>
                <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--evoury-border)" }}>{t.rightsColNote}</th>
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((r) => (
                <tr key={r.assetId} className="border-b" style={{ borderColor: "var(--evoury-border)" }}>
                  <td className="px-4 py-2.5 font-medium" style={{ color: "var(--evoury-text)" }}>
                    {r.name} <span className="font-mono text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>.{r.archiveFormat}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className="inline-flex items-center gap-1"
                      style={{
                        color:
                          r.tier === "commercial" || r.tier === "attribution"
                            ? "var(--evoury-success)"
                            : r.tier === "personal"
                              ? "var(--evoury-error)"
                              : "var(--evoury-warning)",
                      }}
                    >
                      {r.tier === "personal" ? <XCircle className="w-3.5 h-3.5" /> : r.allowsCommercial ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                      {tierLabel(r.tier)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{r.licenseFile ?? t.rightsNone}</td>
                  <td className="px-4 py-2.5 text-end tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>{r.fontCount}</td>
                  <td className="px-4 py-2.5" style={{ color: "var(--evoury-text-dim)" }}>{riskNoteLabel(r.tier)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
