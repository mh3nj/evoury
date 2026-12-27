import { useEffect, useMemo, useState } from "react";
import { Download, PackageCheck, ShoppingBasket } from "lucide-react";
import { formatBytes } from "../../lib/catalog-logic";
import {
  buildShipPackBundle,
  generateShipPackGalleryHtml,
  type ShipPackBundle,
} from "../../lib/engines/shippack";
import { getStrings } from "../../lib/i18n";
import { useEvouryStore } from "../../store/useEvouryStore";

export function ShipPackPanel() {
  const { assets, projects, basketIds, toggleBasket, showToast, language } = useEvouryStore();
  const t = getStrings(language);
  const [source, setSource] = useState<string>(basketIds.length > 0 ? "basket" : (projects[0]?.id ?? "all"));
  const [bundleName, setBundleName] = useState("Client_Delivery_Q1");
  const [bundle, setBundle] = useState<ShipPackBundle | null>(null);

  const selectedAssets = useMemo(() => {
    const live = assets.filter((a) => !a.trashed);
    if (source === "basket") return live.filter((a) => basketIds.includes(a.id));
    if (source === "all") return live;
    return live.filter((a) => a.projectIds.includes(source));
  }, [assets, source, basketIds]);

  useEffect(() => {
    let active = true;
    void buildShipPackBundle(bundleName, selectedAssets).then((res) => {
      if (active) setBundle(res);
    });
    return () => {
      active = false;
    };
  }, [bundleName, selectedAssets]);

  const downloadFile = (text: string, filename: string, mime: string) => {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap lg:flex-nowrap items-end justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-5 h-5 shrink-0" style={{ color: "var(--evoury-accent)" }} />
              <h1 className="font-display text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
                ShipPack
              </h1>
            </div>
            <p className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>
              {t.shipSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!bundle || bundle.assets.length === 0}
              onClick={() => {
                if (!bundle) return;
                downloadFile(bundle.sha256Text, `${bundle.bundleName}_SHA256SUMS.txt`, "text/plain;charset=utf-8");
                showToast(t.shipSumsToast, "success");
              }}
              className="px-3 py-1.5 rounded-md border text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              style={{ borderColor: "var(--evoury-border)", background: "var(--evoury-surface)", color: "var(--evoury-text)" }}
            >
              <Download className="w-3.5 h-3.5" /> SHA256SUMS.txt
            </button>
            <button
              type="button"
              disabled={!bundle || bundle.assets.length === 0}
              onClick={() => {
                if (!bundle) return;
                downloadFile(generateShipPackGalleryHtml(bundle), `${bundle.bundleName}_Gallery.html`, "text/html;charset=utf-8");
                showToast(t.shipGalleryToast, "success");
              }}
              className="px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              style={{ background: "var(--evoury-accent)", color: "var(--evoury-accent-fg)" }}
            >
              <Download className="w-3.5 h-3.5" /> {t.shipExportGallery}
            </button>
          </div>
        </div>

        <div
          className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
          style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.shipBundleName}</span>
              <input
                type="text"
                value={bundleName}
                onChange={(e) => setBundleName(e.target.value)}
                aria-label={t.shipBundleNameAria}
                className="rounded border px-2 py-1 outline-none"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              />
            </label>
            <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.shipSource}</span>
              <select
                aria-label={t.shipSourceAria}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="rounded border px-2 py-1 outline-none"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)", color: "var(--evoury-text)" }}
              >
                <option value="basket">{t.shipProjectBasket} ({basketIds.length})</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                <option value="all">{t.shipFullVault}</option>
              </select>
            </label>
          </div>
          {bundle && (
            <div className="tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
              <strong style={{ color: "var(--evoury-text)" }}>{bundle.assets.length}</strong> {t.shipPackagesUnit} ·{" "}
              <strong style={{ color: "var(--evoury-text)" }}>{bundle.fonts.length}</strong> {t.shipFontsUnit} ·{" "}
              <strong style={{ color: "var(--evoury-text)" }}>{formatBytes(bundle.totalBytes)}</strong>
            </div>
          )}
        </div>

        {selectedAssets.length === 0 ? (
          <div
            className="rounded-xl border p-10 text-center text-xs space-y-2"
            style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)", color: "var(--evoury-text-dim)" }}
          >
            <ShoppingBasket className="w-7 h-7 mx-auto opacity-40" />
            <div>{t.shipEmptyBasket}</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-5 rounded-xl border p-4 space-y-3"
              style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--evoury-text)" }}>
                {t.shipLayoutPreview}
              </div>
              <div dir="ltr" className="space-y-1.5 text-xs font-mono text-start" style={{ color: "var(--evoury-text-dim)" }}>
                <div style={{ color: "var(--evoury-text)" }}>{bundleName}/</div>
                <div className="pl-4">├── index.html <span className="font-sans">{t.shipWebGalleryHint}</span></div>
                <div className="pl-4">├── SHA256SUMS.txt</div>
                <div className="pl-4">├── PACKAGES/ ({bundle?.assets.length ?? 0})</div>
                {bundle?.assets.map((a) => (
                  <div key={a.id} className="pl-8 flex items-center justify-between gap-2">
                    <span className="truncate">├── {a.name}.{a.format}</span>
                    {source === "basket" && (
                      <button
                        type="button"
                        onClick={() => toggleBasket(a.id)}
                        className="text-[10px] font-sans hover:underline cursor-pointer shrink-0"
                        style={{ color: "var(--evoury-error)" }}
                      >
                        {t.shipRemove}
                      </button>
                    )}
                  </div>
                ))}
                <div className="pl-4">└── FONTS/ ({bundle?.fonts.length ?? 0})</div>
              </div>
            </div>

            <div
              className="lg:col-span-7 rounded-xl border p-4 space-y-2.5 min-w-0"
              style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--evoury-text)" }}>
                {t.shipChecksumHeading}
              </div>
              <div
                className="rounded-lg border overflow-y-auto max-h-72"
                style={{ background: "var(--evoury-bg)", borderColor: "var(--evoury-border)" }}
              >
                {bundle?.sha256Text
                  .split("\n")
                  .filter(Boolean)
                  .map((line) => {
                    const spaceIdx = line.indexOf("  ");
                    const hash = spaceIdx >= 0 ? line.slice(0, spaceIdx) : line;
                    const path = spaceIdx >= 0 ? line.slice(spaceIdx + 2) : "";
                    return (
                      <div
                        key={path || hash}
                        className="px-3 py-2 space-y-0.5 border-b last:border-b-0"
                        style={{ borderColor: "var(--evoury-border)" }}
                      >
                        <div className="text-[11px] font-medium font-mono truncate" style={{ color: "var(--evoury-text)" }}>
                          {path}
                        </div>
                        <div className="text-[10px] font-mono break-all" style={{ color: "var(--evoury-text-dim)" }}>
                          {hash}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
