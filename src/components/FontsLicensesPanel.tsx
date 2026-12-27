import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Type } from "lucide-react";
import { extractEmbeddedFonts, formatBytes, getAssetLicenseSummary } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { paginate } from "../lib/pagination";
import { useEvouryStore } from "../store/useEvouryStore";
import { PaginationBar } from "./PaginationBar";

export function FontsLicensesPanel() {
  const { assets, openViewer, language, pageSizes, setPageSize } = useEvouryStore();
  const t = getStrings(language);
  const [licensePage, setLicensePage] = useState(1);
  const [fontPage, setFontPage] = useState(1);

  const live = useMemo(() => assets.filter((a) => !a.trashed), [assets]);
  const fonts = useMemo(() => extractEmbeddedFonts(assets), [assets]);
  const licenses = useMemo(
    () => live.map((asset) => ({ asset, summary: getAssetLicenseSummary(asset) })),
    [live],
  );

  const pagedLicenses = useMemo(
    () => paginate(licenses, licensePage, pageSizes.fonts),
    [licenses, licensePage, pageSizes.fonts],
  );
  const pagedFonts = useMemo(
    () => paginate(fonts, fontPage, pageSizes.fonts),
    [fonts, fontPage, pageSizes.fonts],
  );

  const missingCount = licenses.filter((l) => l.summary.tier === "missing").length;
  const commercialCount = licenses.filter((l) => l.summary.allowsCommercial).length;

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
          {t.fontsTitle}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--evoury-text-dim)" }}>
          {t.fontsSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="mac-card p-4">
          <div className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>{t.fontsCommercialOk}</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums" style={{ color: "var(--evoury-success)" }}>
            {commercialCount} / {live.length}
          </div>
        </div>
        <div className="mac-card p-4">
          <div className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>{t.fontsMissingLicense}</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums" style={{ color: missingCount ? "var(--evoury-warning)" : "var(--evoury-text)" }}>
            {missingCount}
          </div>
        </div>
        <div className="mac-card p-4">
          <div className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>{t.fontsUniqueEmbedded}</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums" style={{ color: "var(--evoury-text)" }}>
            {fonts.length}
          </div>
        </div>
      </div>

      {/* License Audit Table */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: "var(--evoury-text)" }}>
          <FileText className="w-4 h-4" style={{ color: "var(--evoury-accent)" }} />
          {t.fontsAuditHeading}
        </h2>
        <div className="mac-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ background: "var(--evoury-surface)", color: "var(--evoury-text-dim)" }}>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColPackage}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColTier}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColFile}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColSummary}</th>
                </tr>
              </thead>
              <tbody>
                {pagedLicenses.items.map(({ asset, summary }) => (
                  <tr key={asset.id} className="border-b mac-hover-row" style={{ borderColor: "var(--mac-hairline)" }}>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => openViewer(asset.id, summary.fileName ? "code" : "archive")}
                        className="font-medium hover:underline text-start cursor-pointer"
                        style={{ color: "var(--evoury-text)" }}
                      >
                        {asset.name}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className="inline-flex items-center gap-1 capitalize"
                        style={{
                          color:
                            summary.tier === "commercial" || summary.tier === "attribution"
                              ? "var(--evoury-success)"
                              : summary.tier === "missing" || summary.tier === "personal"
                                ? "var(--evoury-warning)"
                                : "var(--evoury-text-dim)",
                        }}
                      >
                        {summary.allowsCommercial ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                        {summary.tier === "attribution" ? t.commercialAttr : summary.tier}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono" style={{ color: "var(--evoury-text-dim)" }}>
                      {summary.fileName ?? t.fontsNoneDetected}
                    </td>
                    <td className="px-4 py-2.5 max-w-md truncate" style={{ color: "var(--evoury-text-dim)" }}>
                      {summary.excerpt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={pagedLicenses.page}
            totalPages={pagedLicenses.totalPages}
            totalItems={pagedLicenses.totalItems}
            pageSize={pagedLicenses.pageSize}
            startIndex={pagedLicenses.startIndex}
            endIndex={pagedLicenses.endIndex}
            label={t.paginationPackages}
            onPageChange={setLicensePage}
            onPageSizeChange={(size) => {
              setPageSize("fonts", size);
              setLicensePage(1);
              setFontPage(1);
            }}
          />
        </div>
      </section>

      {/* Embedded Font Inventory */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: "var(--evoury-text)" }}>
          <Type className="w-4 h-4" style={{ color: "var(--evoury-accent)" }} />
          {t.fontsInventoryHeading}
        </h2>
        <div className="mac-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr style={{ background: "var(--evoury-surface)", color: "var(--evoury-text-dim)" }}>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColFontFile}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColFamily}</th>
                  <th className="text-start px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColFormat}</th>
                  <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColSize}</th>
                  <th className="text-end px-4 py-2.5 font-medium border-b" style={{ borderColor: "var(--mac-hairline)" }}>{t.fontsColPackages}</th>
                </tr>
              </thead>
              <tbody>
                {pagedFonts.items.map((f) => (
                  <tr key={f.fileName} className="border-b mac-hover-row" style={{ borderColor: "var(--mac-hairline)" }}>
                    <td className="px-4 py-2.5 font-mono" style={{ color: "var(--evoury-text)" }}>{f.fileName}</td>
                    <td className="px-4 py-2.5" style={{ color: "var(--evoury-text-dim)" }}>{f.family}</td>
                    <td className="px-4 py-2.5" style={{ color: "var(--evoury-text-dim)" }}>{f.format}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums font-mono" style={{ color: "var(--evoury-text-dim)" }}>{formatBytes(f.size)}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums" style={{ color: f.assetIds.length > 1 ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }}>
                      {f.assetIds.length} {t.packagesCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={pagedFonts.page}
            totalPages={pagedFonts.totalPages}
            totalItems={pagedFonts.totalItems}
            pageSize={pagedFonts.pageSize}
            startIndex={pagedFonts.startIndex}
            endIndex={pagedFonts.endIndex}
            label={t.paginationFonts}
            enableKeyboard={false}
            onPageChange={setFontPage}
            onPageSizeChange={(size) => {
              setPageSize("fonts", size);
              setLicensePage(1);
              setFontPage(1);
            }}
          />
        </div>
      </section>
    </div>
  );
}
