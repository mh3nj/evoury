import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  FolderOpen,
  Heart,
  Pin,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Unlink,
  X,
} from "lucide-react";
import {
  formatBytes,
  getAssetLicenseSummary,
  sortStackMembers,
} from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { useEvouryStore } from "../store/useEvouryStore";
import type { Asset } from "../types/evoury";
import { AssetPreview } from "./AssetPreview";

export function Inspector({ asset }: { asset: Asset | null }) {
  const {
    language,
    collections,
    projects,
    relationships,
    versions,
    assets,
    toggleFavorite,
    setRating,
    updateAsset,
    addTagToAssets,
    toggleAssetInCollection,
    toggleAssetInProject,
    openViewer,
    openArchive,
    openStackArchives,
    runIntegritySweep,
    convertAssetFormat,
    regeneratePreview,
    setSimilarToId,
    trashAssets,
    restoreAssets,
    toggleInspector,
    selectAsset,
    stackAssets,
    unstackAsset,
    setStackCover,
    moveStackMember,
    stackLabels,
    setStackLabel,
    setSlideLabel,
    paletteExtracting,
    extractPalettes,
  } = useEvouryStore();

  const t = getStrings(language);
  const [newTag, setNewTag] = useState("");
  const [linkQuery, setLinkQuery] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkIndex, setLinkIndex] = useState(0);

  const assetId = asset?.id ?? null;
  useEffect(() => {
    setLinkQuery("");
    setLinkOpen(false);
    setLinkIndex(0);
  }, [assetId]);

  if (!asset) {
    return (
      <aside
        className="mac-vibrancy mac-animate-inspector w-[292px] shrink-0 h-full flex items-center justify-center p-6 text-center text-[12px]"
        style={{ borderInlineStart: "0.5px solid var(--mac-hairline)", color: "var(--evoury-text-dim)" }}
      >
        {t.inspectorEmpty}
      </aside>
    );
  }

  const lic = getAssetLicenseSummary(asset);
  const stackMembers = asset.stackKey
    ? sortStackMembers(assets.filter((a) => !a.trashed && a.stackKey === asset.stackKey))
    : [];
  const linkableAssets = assets.filter(
    (a) => !a.trashed && a.id !== asset.id && (!asset.stackKey || a.stackKey !== asset.stackKey),
  );
  const linkQueryNorm = linkQuery.trim().toLowerCase();
  const filteredLinkable = (
    linkQueryNorm
      ? linkableAssets.filter(
          (cand) =>
            cand.name.toLowerCase().includes(linkQueryNorm) ||
            cand.folder.toLowerCase().includes(linkQueryNorm) ||
            cand.archiveFormat.toLowerCase().includes(linkQueryNorm),
        )
      : linkableAssets
  ).slice(0, 80);
  const activeLinkIndex = Math.min(linkIndex, Math.max(0, filteredLinkable.length - 1));
  const selectLinkCandidate = (candidateId: string) => {
    if (!candidateId) return;
    stackAssets(candidateId, asset.id);
    setLinkQuery("");
    setLinkOpen(false);
    setLinkIndex(0);
  };
  const relatedLinks = relationships.filter((r) => r.fromId === asset.id || r.toId === asset.id);
  const assetVersions = versions.filter((v) => v.assetId === asset.id);
  const fontCount = asset.contents.filter((e) => /\.(ttf|otf|woff2?)$/i.test(e.path)).length;

  return (
    <aside
      className="mac-vibrancy mac-animate-inspector w-[296px] shrink-0 h-full flex flex-col overflow-hidden"
      style={{ borderInlineStart: "0.5px solid var(--mac-hairline)" }}
    >
      <div
        className="px-4 h-10 flex items-center justify-between gap-2 shrink-0"
        style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
      >
        <span className="text-[12px] font-semibold tracking-tight" style={{ color: "var(--evoury-text)" }}>
          {t.inspectorTitle}
        </span>
        <button
          type="button"
          onClick={toggleInspector}
          aria-label={t.ariaCloseInspector}
          className="w-6 h-6 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
          style={{ color: "var(--evoury-text-dim)" }}
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.7} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12px]">
        {/* Preview + Centered Title + Sequoia Spec Grid */}
        <div className="space-y-3.5">
          <div className="relative rounded-lg overflow-hidden" style={{ boxShadow: "var(--mac-shadow-md)" }}>
            <button
              type="button"
              onClick={() => openViewer(asset.id)}
              className="w-full block cursor-pointer"
            >
              <AssetPreview
                asset={asset}
                useThumb
                className="w-full h-40 object-cover block"
                iconClassName="w-8 h-8"
              />
            </button>
            <div
              className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-1 rounded-lg"
              style={{
                background: "rgba(24,24,28,0.68)",
                backdropFilter: "saturate(180%) blur(18px)",
                boxShadow: "0 2px 10px rgba(0,0,0,0.32), inset 0 0 0 0.5px rgba(255,255,255,0.16)",
              }}
            >
              <button
                type="button"
                onClick={() => openViewer(asset.id, "archive")}
                title={t.ariaBrowseContents}
                aria-label={t.ariaBrowseContents}
                className="px-2 h-6 rounded-[5px] text-[11px] font-medium flex items-center gap-1 hover:bg-white/15 cursor-pointer text-white whitespace-nowrap"
              >
                <FolderOpen className="w-3 h-3" strokeWidth={1.7} /> {t.quickFiles}
              </button>
              <button
                type="button"
                onClick={() => void runIntegritySweep([asset.id])}
                title={t.ariaVerifyIntegrity}
                aria-label={t.ariaVerifyIntegrity}
                className="px-2 h-6 rounded-[5px] text-[11px] font-medium flex items-center gap-1 hover:bg-white/15 cursor-pointer text-white whitespace-nowrap"
              >
                <ShieldCheck className="w-3 h-3" strokeWidth={1.7} /> {t.quickVerify}
              </button>
              <button
                type="button"
                onClick={() => void regeneratePreview(asset.id)}
                title={t.ariaRegeneratePreview}
                aria-label={t.ariaRegeneratePreview}
                className="px-1.5 h-6 rounded-[5px] text-[11px] flex items-center hover:bg-white/15 cursor-pointer text-white"
              >
                <RefreshCw className="w-3 h-3" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={() => toggleFavorite(asset.id)}
                title={asset.favorite ? t.ariaRemoveFavorite : t.ariaAddFavorite}
                aria-label={asset.favorite ? t.ariaRemoveFavorite : t.ariaAddFavorite}
                className="px-1.5 h-6 rounded-[5px] flex items-center hover:bg-white/15 cursor-pointer"
                style={{ color: asset.favorite ? "#FF453A" : "#ffffff" }}
              >
                <Heart className="w-3 h-3" fill={asset.favorite ? "currentColor" : "none"} strokeWidth={1.7} />
              </button>
            </div>
          </div>

          <div className="text-center space-y-0.5 px-1">
            <div className="text-[16px] font-semibold tracking-tight leading-snug" style={{ color: "var(--evoury-text)" }}>
              {asset.name}
            </div>
            <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {asset.folder}
            </div>
          </div>

          {/* Right-aligned muted label / left-aligned crisp value spec table (mirrors in RTL) */}
          <dl className="grid grid-cols-[78px_1fr] gap-x-3 gap-y-1 text-[11.5px] leading-[17px] px-1">
            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specFormat}</dt>
            <dd className="uppercase font-medium tabular-nums" style={{ color: "var(--evoury-text)" }}>{asset.archiveFormat}</dd>

            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specSize}</dt>
            <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>{formatBytes(asset.fileSize)}</dd>

            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specFiles}</dt>
            <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>{asset.contents.length} {t.entriesWord}</dd>

            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specIntegrity}</dt>
            <dd
              className="capitalize font-medium"
              style={{ color: asset.integrity === "verified" ? "var(--evoury-success)" : "var(--evoury-warning)" }}
            >
              {asset.integrity.replace("_", " ")}
            </dd>

            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specLicense}</dt>
            <dd
              className="capitalize"
              style={{ color: lic.allowsCommercial ? "var(--evoury-text)" : "var(--evoury-warning)" }}
            >
              {lic.tier === "attribution" ? t.commercialAttr : lic.tier}
            </dd>

            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specFonts}</dt>
            <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>
              {fontCount > 0 ? `${fontCount} ${t.embeddedWord}` : t.noneWord}
            </dd>

            <dt className="text-end font-medium" style={{ color: "var(--evoury-text-dim)" }}>{t.specModified}</dt>
            <dd className="tabular-nums" style={{ color: "var(--evoury-text)" }}>
              {new Date(asset.modifiedAt).toLocaleDateString(language === "fa" ? "fa-IR" : language === "de" ? "de-DE" : undefined, { month: "short", day: "numeric", year: "numeric" })}
            </dd>
          </dl>

          <div className="flex flex-col items-center gap-2 pt-0.5">
            <div className="flex items-center gap-1" aria-label={t.ariaRating}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(asset.id, n === asset.rating ? 0 : n)}
                  aria-label={`${t.ariaRating}: ${n}`}
                  className="p-0.5 cursor-pointer"
                  style={{ color: n <= asset.rating ? "var(--evoury-warning)" : "var(--evoury-text-tertiary, var(--evoury-border-light))" }}
                >
                  <Star className="w-3.5 h-3.5" fill={n <= asset.rating ? "currentColor" : "none"} strokeWidth={1.6} />
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openViewer(asset.id)}
                className="mac-btn"
              >
                {t.moreInfo}
              </button>
              <button
                type="button"
                onClick={() => void convertAssetFormat(asset.id, "smallest")}
                className="mac-btn"
              >
                {t.convertSmallest}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void openArchive(asset.id)}
            title={`${t.openArchive}: ${asset.archivePath}`}
            aria-label={`${t.openArchive}: ${asset.name}`}
            className="mac-btn-primary w-full"
          >
            <FolderOpen className="w-3.5 h-3.5" /> {t.openArchive}
          </button>
        </div>

        {/* Version Stack */}
        <div className="space-y-2 pt-3.5" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--evoury-text-dim)" }}>
              {t.versionStack} {stackMembers.length > 1 ? `(${stackMembers.length})` : ""}
            </span>
            {stackMembers.length > 1 && (
              <button
                type="button"
                onClick={() => void openStackArchives(asset.id)}
                title={t.openAllStackArchives}
                aria-label={t.openAllStackArchives}
                className="mac-btn h-6 px-2 text-[10px] shrink-0"
              >
                <FolderOpen className="w-3 h-3" /> {t.openAllArchives}
              </button>
            )}
          </div>

          {stackMembers.length > 1 ? (
            <div className="space-y-2">
              {asset.stackKey && (
                <input
                  type="text"
                  value={stackLabels[asset.stackKey] ?? ""}
                  onChange={(e) => setStackLabel(asset.stackKey!, e.target.value)}
                  placeholder={t.customStackTitlePlaceholder}
                  aria-label={t.customStackTitlePlaceholder}
                  className="mac-input w-full px-2.5 h-7 text-[11px]"
                />
              )}
              <div className="space-y-1.5">
                {stackMembers.map((m, idx) => {
                  const isCurrent = m.id === asset.id;
                  const isCover = idx === 0;
                  return (
                    <div
                      key={m.id}
                      className="p-2 rounded-lg space-y-1.5"
                      style={{
                        background: isCurrent ? "var(--evoury-accent-glow)" : "color-mix(in srgb, var(--evoury-bg) 52%, transparent)",
                        boxShadow: isCurrent ? "inset 0 0 0 1px var(--evoury-accent)" : "var(--mac-edge-ring)",
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => selectAsset(m.id, false)}
                          className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <AssetPreview
                            asset={m}
                            useThumb
                            alt={m.name}
                            className="w-8 h-6 rounded-[4px] object-cover shrink-0"
                            iconClassName="w-3.5 h-3.5"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[11px]" style={{ color: "var(--evoury-text)" }}>
                              {m.name}
                            </div>
                            <div className="text-[10px] truncate" style={{ color: "var(--evoury-text-dim)" }}>
                              {isCover && m.versionLabel !== t.coverWord
                                ? `${t.coverWord} · ${m.versionLabel ?? `${t.slideWord} ${idx + 1}`}`
                                : (m.versionLabel ?? `${t.slideWord} ${idx + 1}`)}
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button type="button" onClick={() => void openArchive(m.id)} title={`${t.openArchive}: ${m.name}`} aria-label={`${t.openArchive}: ${m.name}`} className="p-1 rounded mac-hover-row cursor-pointer" style={{ color: "var(--evoury-accent)" }}>
                            <FolderOpen className="w-3 h-3" />
                          </button>
                          <button type="button" disabled={idx === 0} onClick={() => moveStackMember(m.id, -1)} aria-label={`${t.paginationPrev}: ${m.name}`} className="p-1 rounded disabled:opacity-30 mac-hover-row cursor-pointer" style={{ color: "var(--evoury-text-dim)" }}>
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button type="button" disabled={idx === stackMembers.length - 1} onClick={() => moveStackMember(m.id, 1)} aria-label={`${t.paginationNext}: ${m.name}`} className="p-1 rounded disabled:opacity-30 mac-hover-row cursor-pointer" style={{ color: "var(--evoury-text-dim)" }}>
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          {!isCover && (
                            <button type="button" onClick={() => setStackCover(m.id)} title={t.ariaSetCover} aria-label={`${t.ariaSetCover}: ${m.name}`} className="p-1 rounded mac-hover-row cursor-pointer" style={{ color: "var(--evoury-accent)" }}>
                              <Pin className="w-3 h-3" />
                            </button>
                          )}
                          <button type="button" onClick={() => unstackAsset(m.id)} title={t.ariaUnstackVersion} aria-label={`${t.ariaUnstackVersion}: ${m.name}`} className="p-1 rounded mac-hover-row cursor-pointer" style={{ color: "var(--evoury-error)" }}>
                            <Unlink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={m.versionLabel ?? ""}
                        onChange={(e) => setSlideLabel(m.id, e.target.value)}
                        placeholder={t.slideLabelPlaceholder}
                        aria-label={`${t.slideLabelPlaceholder} ${m.name}`}
                        className="mac-input w-full px-2 h-6 text-[10px]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.versionStackHint}
            </p>
          )}

          {linkableAssets.length > 0 && (
            <div
              className="relative"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setLinkOpen(false);
                }
              }}
            >
              <Search
                className="w-3 h-3 absolute start-2 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--evoury-text-dim)" }}
                strokeWidth={1.7}
              />
              <input
                type="text"
                role="combobox"
                aria-label={t.ariaLinkVersion}
                aria-expanded={linkOpen}
                aria-controls="version-link-listbox"
                aria-autocomplete="list"
                aria-activedescendant={
                  linkOpen && filteredLinkable[activeLinkIndex]
                    ? `version-link-option-${filteredLinkable[activeLinkIndex].id}`
                    : undefined
                }
                value={linkQuery}
                placeholder={t.linkVersionSearchPlaceholder}
                onFocus={() => setLinkOpen(true)}
                onClick={() => setLinkOpen(true)}
                onChange={(e) => {
                  setLinkQuery(e.target.value);
                  setLinkIndex(0);
                  setLinkOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setLinkOpen(true);
                    setLinkIndex((i) =>
                      filteredLinkable.length === 0
                        ? 0
                        : Math.min(filteredLinkable.length - 1, i + 1),
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setLinkOpen(true);
                    setLinkIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    const pick = filteredLinkable[activeLinkIndex];
                    if (pick) selectLinkCandidate(pick.id);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setLinkOpen(false);
                  }
                }}
                className="mac-input w-full ps-7 pe-2 h-7 text-[11px]"
              />
              {linkOpen && (
                <div
                  id="version-link-listbox"
                  role="listbox"
                  aria-label={t.ariaLinkVersion}
                  className="mac-popover absolute z-30 mt-1 w-full p-1 overflow-y-auto overscroll-contain"
                  style={{ maxHeight: 184 }}
                >
                  {filteredLinkable.length === 0 ? (
                    <div
                      className="px-2 py-2 text-[11px] text-center"
                      style={{ color: "var(--evoury-text-dim)" }}
                    >
                      {t.linkVersionNoMatches}
                    </div>
                  ) : (
                    filteredLinkable.map((cand, idx) => {
                      const active = idx === activeLinkIndex;
                      return (
                        <button
                          key={cand.id}
                          id={`version-link-option-${cand.id}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseEnter={() => setLinkIndex(idx)}
                          onClick={() => selectLinkCandidate(cand.id)}
                          className="w-full px-2 py-1.5 rounded-[5px] flex items-center gap-2 text-start cursor-pointer"
                          style={{
                            background: active ? "var(--evoury-accent-glow)" : undefined,
                            color: "var(--evoury-text)",
                          }}
                        >
                          <AssetPreview
                            asset={cand}
                            useThumb
                            alt={cand.name}
                            className="w-7 h-5 rounded-[3px] object-cover shrink-0"
                            iconClassName="w-3 h-3"
                          />
                          <span className="flex-1 min-w-0">
                            <span className="block truncate text-[11px] font-medium">{cand.name}</span>
                            <span
                              className="block truncate text-[10px]"
                              style={{ color: "var(--evoury-text-dim)" }}
                            >
                              {cand.folder ? `${cand.folder} · ` : ""}.{cand.archiveFormat}
                            </span>
                          </span>
                          <span
                            className="text-[10px] tabular-nums shrink-0"
                            style={{ color: "var(--evoury-accent)" }}
                          >
                            + {t.versionStack}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* License & Fonts */}
        <div className="space-y-1.5 pt-3.5" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--evoury-text-dim)" }}>
            {t.licenseAndFonts}
          </div>
          <div
            className="flex items-center gap-1.5 capitalize font-medium"
            style={{ color: lic.allowsCommercial ? "var(--evoury-success)" : "var(--evoury-warning)" }}
          >
            {lic.allowsCommercial ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            <span>{lic.tier === "attribution" ? t.commercialAttr : lic.tier}</span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--evoury-text-dim)" }}>{lic.excerpt}</p>
          <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
            {t.embeddedFontsLabel}: <span className="tabular-nums font-medium" style={{ color: "var(--evoury-text)" }}>{fontCount}</span>
          </div>
        </div>

        {/* Dominant Palette */}
        <div className="space-y-2 pt-3.5" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--evoury-text-dim)" }}>
              {t.palette}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void extractPalettes([asset.id], { force: true })}
                disabled={paletteExtracting}
                title={t.extractPaletteHint}
                aria-label={`${t.extractPalette}: ${asset.name}`}
                className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer disabled:opacity-50"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                <RefreshCw
                  className={`w-3 h-3 ${paletteExtracting ? "animate-spin" : ""}`}
                  strokeWidth={1.7}
                />
                {paletteExtracting ? t.paletteExtracting : t.extractPalette}
              </button>
              <button
                type="button"
                onClick={() => setSimilarToId(asset.id)}
                className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                style={{ color: "var(--evoury-accent)" }}
              >
                <Sparkles className="w-3 h-3" /> {t.similar}
              </button>
            </div>
          </div>
          {asset.dominantColors.length > 0 ? (
            <div className="flex items-center gap-2.5 flex-wrap">
              {asset.dominantColors.map((hex, idx) => (
                <div key={`${hex}-${idx}`} className="flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-[4px]" style={{ background: hex, boxShadow: "var(--mac-edge-ring)" }} />
                  <span className="font-mono text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>{hex}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.paletteEmptyHint}
            </p>
          )}
        </div>

        {/* Tags */}
        <div className="space-y-2 pt-3.5" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--evoury-text-dim)" }}>
            {t.tags}
          </div>
          <div className="flex flex-wrap gap-1">
            {[...asset.tags, ...asset.autoTags].map((tg) => (
              <span
                key={tg}
                className="px-2 py-0.5 rounded-[4px] text-[10px]"
                style={{ background: "var(--mac-segment-track)", color: "var(--evoury-text)" }}
              >
                {tg}
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTag.trim()) return;
              addTagToAssets([asset.id], newTag);
              setNewTag("");
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder={t.addTagPlaceholder}
              aria-label={t.addTagPlaceholder}
              className="mac-input flex-1 px-2.5 h-7"
            />
            <button type="submit" className="mac-btn h-7">{t.addButton}</button>
          </form>
        </div>

        {/* Collapsible Secondary Groups */}
        <details className="pt-3 group" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          <summary className="text-[11px] font-semibold uppercase tracking-wide cursor-pointer list-none flex items-center justify-between select-none" style={{ color: "var(--evoury-text-dim)" }}>
            <span className="flex items-center gap-1">
              <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" />
              {t.collectionsAndProjects}
            </span>
            <span className="tabular-nums">{asset.collectionIds.length + asset.projectIds.length}</span>
          </summary>
          <div className="space-y-2 pt-2.5 pl-4">
            <div className="space-y-1">
              {collections
                .filter((c) => c.kind === "manual")
                .map((c) => (
                  <label key={c.id} className="flex items-center gap-2 cursor-pointer text-[11px]" style={{ color: "var(--evoury-text)" }}>
                    <input
                      type="checkbox"
                      checked={asset.collectionIds.includes(c.id)}
                      onChange={() => toggleAssetInCollection(asset.id, c.id)}
                    />
                    {c.name}
                  </label>
                ))}
            </div>
            <div className="space-y-1 pt-1">
              {projects.map((p) => (
                <label key={p.id} className="flex items-center gap-2 cursor-pointer text-[11px]" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    checked={asset.projectIds.includes(p.id)}
                    onChange={() => toggleAssetInProject(asset.id, p.id)}
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </div>
        </details>

        <details className="pt-3 group" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          <summary className="text-[11px] font-semibold uppercase tracking-wide cursor-pointer list-none flex items-center gap-1 select-none" style={{ color: "var(--evoury-text-dim)" }}>
            <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" />
            {t.notesLabel}
          </summary>
          <textarea
            id="inspector-notes"
            aria-label={t.ariaAssetNotes}
            rows={3}
            value={asset.notes}
            onChange={(e) => updateAsset(asset.id, { notes: e.target.value }, "Edit notes")}
            className="mac-input w-full h-auto p-2 mt-2 resize-y text-[11px]"
          />
        </details>

        {(relatedLinks.length > 0 || assetVersions.length > 0) && (
          <details className="pt-3 group" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
            <summary className="text-[11px] font-semibold uppercase tracking-wide cursor-pointer list-none flex items-center justify-between select-none" style={{ color: "var(--evoury-text-dim)" }}>
              <span className="flex items-center gap-1">
                <ChevronRight className="w-3 h-3 transition-transform group-open:rotate-90" />
                {t.linksAndHistory}
              </span>
              <span className="tabular-nums">{relatedLinks.length + assetVersions.length}</span>
            </summary>
            <div className="space-y-2 pt-2.5 pl-4 text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {relatedLinks.map((r) => {
                const otherId = r.fromId === asset.id ? r.toId : r.fromId;
                const other = assets.find((a) => a.id === otherId);
                return (
                  <div key={r.id}>{r.kind.replace("_", " ")} → {other?.name ?? otherId}</div>
                );
              })}
              {assetVersions.map((v) => (
                <div key={v.id}>
                  <span className="font-medium" style={{ color: "var(--evoury-text)" }}>{v.label}</span>: {v.note}
                </div>
              ))}
            </div>
          </details>
        )}

        <div className="pt-3.5" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
          {asset.trashed ? (
            <button
              type="button"
              onClick={() => restoreAssets([asset.id])}
              className="mac-btn w-full"
              style={{ color: "var(--evoury-success)" }}
            >
              {t.restoreFromTrash}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => trashAssets([asset.id])}
              className="mac-btn w-full"
              style={{ color: "var(--evoury-error)" }}
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.moveToTrash}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
