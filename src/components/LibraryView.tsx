import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Heart,
  Layers,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  findAutoStackSuggestions,
  findSimilarAssets,
  formatBytes,
  groupVersionStacks,
  matchesDominantColor,
  sortStackMembers,
} from "../lib/catalog-logic";
import { AssetPreview } from "./AssetPreview";
import { COLOR_PRESETS } from "./ColorSearchControl";
import { PaginationBar } from "./PaginationBar";
import { paginate } from "../lib/pagination";
import { searchAssetsFTS } from "../lib/search";
import { getStrings } from "../lib/i18n";
import { formatComboParts } from "../lib/shortcuts";
import { useEvouryStore } from "../store/useEvouryStore";
import type { Asset } from "../types/evoury";

export function LibraryView() {
  const {
    language,
    assets,
    roots,
    collections,
    sidebarFilter,
    searchQuery,
    colorFilter,
    colorTolerance,
    similarToId,
    sortBy,
    viewMode,
    gridSize,
    stackVersions,
    shortcuts,
    selectedAssetIds,
    templates,
    setSearchQuery,
    setColorFilter,
    setSimilarToId,
    setSortBy,
    setGridSize,
    selectAsset,
    selectAllVisible,
    clearSelection,
    openViewer,
    openCompare,
    openArchive,
    openStackArchives,
    toggleFavorite,
    addTagToAssets,
    batchRenameAssets,
    applyTemplateToAssets,
    trashAssets,
    restoreAssets,
    addSavedSearch,
    convertAssetFormat,
    runIntegritySweep,
    regeneratePreview,
    toggleBasket,
    stackAssets,
    unstackAsset,
    setStackCover,
    batchStackSelected,
    stackLabels,
    dismissedStackSuggestions,
    dismissStackSuggestion,
    activeAssetId,
    pageSizes,
    setPageSize,
    scanLibraryRoot,
  } = useEvouryStore();

  const t = getStrings(language);
  const [scanningLibrary, setScanningLibrary] = useState(false);
  const [suggestions, setSuggestions] = useState<ReturnType<typeof findAutoStackSuggestions>>([]);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; asset: Asset } | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [batchTag, setBatchTag] = useState("");
  const [batchPrefix, setBatchPrefix] = useState("");
  const [page, setPage] = useState(1);
  const [slideIndexByStack, setSlideIndexByStack] = useState<Record<string, number>>({});
  const [hoverSlideByStack, setHoverSlideByStack] = useState<Record<string, number>>({});
  const [draggingAssetId, setDraggingAssetId] = useState<string | null>(null);
  const [dragOverStackKey, setDragOverStackKey] = useState<string | null>(null);
  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    const close = () => setCtxMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  const scopedAssets = useMemo(() => {
    if (sidebarFilter.type === "trash") {
      return assets.filter((a) => a.trashed);
    }
    let list = assets.filter((a) => !a.trashed);
    if (sidebarFilter.type === "favorites") list = list.filter((a) => a.favorite);
    if (sidebarFilter.type === "root") list = list.filter((a) => a.rootId === sidebarFilter.rootId);
    if (sidebarFilter.type === "folder") list = list.filter((a) => a.folder === sidebarFilter.folder);
    if (sidebarFilter.type === "project") list = list.filter((a) => a.projectIds.includes(sidebarFilter.id));
    if (sidebarFilter.type === "tag") {
      list = list.filter(
        (a) => a.tags.includes(sidebarFilter.tag) || a.autoTags.includes(sidebarFilter.tag),
      );
    }
    if (sidebarFilter.type === "collection") {
      const col = collections.find((c) => c.id === sidebarFilter.id);
      if (col?.kind === "smart" && col.query) {
        list = searchAssetsFTS(list, col.query).map((h) => h.asset);
      } else if (col) {
        list = list.filter((a) => a.collectionIds.includes(col.id));
      }
    }
    if (colorFilter) {
      list = list.filter((a) => matchesDominantColor(a, colorFilter, colorTolerance));
    }
    if (similarToId) {
      const target = assets.find((a) => a.id === similarToId);
      if (target) {
        list = findSimilarAssets(target, list, 12).map((s) => s.asset);
      }
    }
    return list;
  }, [assets, collections, sidebarFilter, colorFilter, colorTolerance, similarToId]);

  const searchHits = useMemo(() => {
    const hits = searchAssetsFTS(scopedAssets, deferredSearchQuery);
    if (!deferredSearchQuery.trim()) {
      hits.sort((a, b) => {
        if (sortBy === "name") return a.asset.name.localeCompare(b.asset.name);
        if (sortBy === "size") return b.asset.fileSize - a.asset.fileSize;
        if (sortBy === "rating") return b.asset.rating - a.asset.rating;
        return Date.parse(b.asset.modifiedAt) - Date.parse(a.asset.modifiedAt);
      });
    }
    return hits;
  }, [scopedAssets, deferredSearchQuery, sortBy]);

  const matchedMap = useMemo(
    () => new Map(searchHits.map((h) => [h.asset.id, h.matchedInside])),
    [searchHits],
  );

  const stackMembersById = useMemo(() => {
    const byKey = new Map<string, Asset[]>();
    for (const a of scopedAssets) {
      if (!a.stackKey) continue;
      const list = byKey.get(a.stackKey) ?? [];
      list.push(a);
      byKey.set(a.stackKey, list);
    }
    const map = new Map<string, Asset[]>();
    for (const list of byKey.values()) {
      if (list.length <= 1) continue;
      const sorted = sortStackMembers(list);
      for (const m of sorted) map.set(m.id, sorted);
    }
    return map;
  }, [scopedAssets]);

  const stacks = useMemo(
    () => groupVersionStacks(searchHits.map((h) => h.asset), stackVersions && sidebarFilter.type !== "trash"),
    [searchHits, stackVersions, sidebarFilter.type],
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, colorFilter, similarToId, sidebarFilter, sortBy, viewMode, stackVersions]);

  const pagedStacks = useMemo(
    () => paginate(stacks, page, pageSizes.library),
    [stacks, page, pageSizes.library],
  );
  const pagedList = useMemo(
    () => paginate(searchHits, page, pageSizes.library),
    [searchHits, page, pageSizes.library],
  );
  const activePagination = viewMode === "grid" ? pagedStacks : pagedList;

  // Pairwise visual/name indexing is deferred so it never blocks first paint,
  // search typing, or a progressive hydration batch from rendering.
  useEffect(() => {
    if (sidebarFilter.type === "trash") {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setSuggestions(
        findAutoStackSuggestions(assets, dismissedStackSuggestions).slice(0, 1),
      );
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [assets, dismissedStackSuggestions, sidebarFilter.type]);

  useEffect(() => {
    const onSlide = (ev: Event) => {
      const delta = (ev as CustomEvent<{ delta: number }>).detail?.delta ?? 0;
      if (!delta || !activeAssetId) return;
      const targetStack = stacks.find(
        (s) => s.isStacked && s.members.some((m) => m.id === activeAssetId),
      );
      if (!targetStack) return;
      const curIdx =
        slideIndexByStack[targetStack.key] ??
        Math.max(0, targetStack.members.findIndex((m) => m.id === activeAssetId));
      const len = targetStack.members.length;
      const nextIdx = (curIdx + delta + len) % len;
      setSlideIndexByStack((prev) => ({ ...prev, [targetStack.key]: nextIdx }));
      selectAsset(targetStack.members[nextIdx].id, false);
    };
    window.addEventListener("evoury:slide-active", onSlide);
    return () => window.removeEventListener("evoury:slide-active", onSlide);
  }, [activeAssetId, stacks, slideIndexByStack, selectAsset]);

  useEffect(() => {
    const onNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ key: string; openInViewer?: boolean }>).detail;
      if (!detail?.key) return;
      const { key, openInViewer } = detail;

      if (viewMode === "list") {
        const items = pagedList.items;
        if (items.length === 0) return;
        const curIdx = activeAssetId
          ? items.findIndex((h) => h.asset.id === activeAssetId)
          : -1;
        let nextIdx = curIdx;
        if (curIdx === -1) {
          nextIdx = 0;
        } else if (key === "ArrowDown" || key === "ArrowRight") {
          nextIdx = Math.min(items.length - 1, curIdx + 1);
        } else if (key === "ArrowUp" || key === "ArrowLeft") {
          nextIdx = Math.max(0, curIdx - 1);
        }
        const nextAsset = items[nextIdx]?.asset;
        if (!nextAsset) return;
        selectAsset(nextAsset.id, false);
        if (openInViewer) openViewer(nextAsset.id);
        const rowEl = listRef.current?.children[nextIdx] as HTMLElement | undefined;
        rowEl?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        return;
      }

      if (pagedStacks.items.length === 0) return;
      const curIdx = activeAssetId
        ? pagedStacks.items.findIndex((s) => s.members.some((m) => m.id === activeAssetId))
        : -1;

      let cols = 1;
      const gridEl = gridRef.current;
      if (gridEl && gridEl.children.length > 1) {
        const firstTop = (gridEl.children[0] as HTMLElement).offsetTop;
        let count = 0;
        for (let i = 0; i < gridEl.children.length; i++) {
          if ((gridEl.children[i] as HTMLElement).offsetTop === firstTop) count++;
          else break;
        }
        if (count > 0) cols = count;
      }

      let nextIdx = curIdx;
      if (curIdx === -1) {
        nextIdx = 0;
      } else if (key === "ArrowRight") {
        nextIdx = Math.min(pagedStacks.items.length - 1, curIdx + 1);
      } else if (key === "ArrowLeft") {
        nextIdx = Math.max(0, curIdx - 1);
      } else if (key === "ArrowDown") {
        nextIdx = Math.min(pagedStacks.items.length - 1, curIdx + cols);
      } else if (key === "ArrowUp") {
        nextIdx = Math.max(0, curIdx - cols);
      }

      const nextStack = pagedStacks.items[nextIdx];
      if (!nextStack) return;
      const memberIdx = Math.min(
        slideIndexByStack[nextStack.key] ?? 0,
        nextStack.members.length - 1,
      );
      const nextAsset = nextStack.members[memberIdx] ?? nextStack.primary;
      selectAsset(nextAsset.id, false);
      if (openInViewer) openViewer(nextAsset.id);
      const cardEl = gridEl?.children[nextIdx] as HTMLElement | undefined;
      cardEl?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };

    window.addEventListener("evoury:nav-asset", onNav);
    return () => window.removeEventListener("evoury:nav-asset", onNav);
  }, [viewMode, pagedList.items, pagedStacks.items, activeAssetId, slideIndexByStack, selectAsset, openViewer]);

  const similarTarget = similarToId ? assets.find((a) => a.id === similarToId) : null;
  const hasFilters = Boolean(searchQuery.trim() || colorFilter || similarToId);
  const filterRoot =
    sidebarFilter.type === "root"
      ? roots.find((r) => r.id === sidebarFilter.rootId)
      : undefined;
  const scanTargetRoot = filterRoot ?? roots.find((r) => r.online) ?? roots[0] ?? null;
  const runQuickScan = async () => {
    if (!scanTargetRoot || scanningLibrary) return;
    setScanningLibrary(true);
    try {
      await scanLibraryRoot(scanTargetRoot.id);
    } finally {
      setScanningLibrary(false);
    }
  };

  const kbdFor = (id: string, fallback: string): string => {
    const binding = shortcuts.find((s) => s.id === id)?.keys;
    return binding ? formatComboParts(binding).join("") : fallback;
  };

  return (
    <div className="relative flex flex-col h-full min-w-0" style={{ background: "var(--evoury-bg)" }}>
      {/* Quiet Scrollable Canvas */}
      <div className="flex-1 overflow-y-auto px-5 py-4 pb-20 space-y-4">
        {/* Lightweight Filter Strip (hidden only on empty un-filtered vault) */}
        {(stacks.length > 0 || hasFilters) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-1.5" aria-label={t.ariaColorFilter}>
                {COLOR_PRESETS.slice(0, 12).map((sw) => {
                  const active = colorFilter === sw.hex;
                  const label = sw.key ? (t[sw.key as keyof typeof t] as string) : sw.hex;
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={`${label} (${sw.hex})`}
                      aria-label={`${t.ariaColorFilter}: ${label}`}
                      aria-pressed={active}
                      onClick={() => setColorFilter(active ? null : sw.hex)}
                      className="w-3.5 h-3.5 rounded-full transition-transform cursor-pointer"
                      style={{
                        background: sw.hex,
                        boxShadow: active
                          ? `0 0 0 2px var(--evoury-bg), 0 0 0 3.5px var(--evoury-accent)`
                          : "inset 0 0 0 0.5px rgba(255,255,255,0.22)",
                        transform: active ? "scale(1.15)" : "scale(1)",
                      }}
                    />
                  );
                })}
                {colorFilter && (
                  <>
                    <span
                      className="text-[10px] tabular-nums px-1.5 py-0.5 rounded"
                      style={{ background: "var(--mac-segment-track)", color: "var(--evoury-text-dim)" }}
                      title={t.colorToleranceLabel}
                    >
                      ΔE {colorTolerance}
                    </span>
                    <button
                      type="button"
                      onClick={() => setColorFilter(null)}
                      className="text-[11px] hover:underline ms-0.5 cursor-pointer"
                      style={{ color: "var(--evoury-accent)" }}
                    >
                      {t.clear}
                    </button>
                  </>
                )}
              </div>

              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => addSavedSearch(searchQuery.trim(), searchQuery.trim())}
                  className="mac-btn h-6 px-2 text-[11px]"
                >
                  <BookmarkPlus className="w-3 h-3" strokeWidth={1.6} /> {t.saveSearch}
                </button>
              )}

              {similarTarget && (
                <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: "var(--evoury-accent)" }}>
                  <Sparkles className="w-3 h-3" /> {t.similar}: {similarTarget.name}
                  <button type="button" onClick={() => setSimilarToId(null)} aria-label={t.ariaClearSimilar} className="cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              <select
                aria-label={t.ariaSortAssets}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="mac-input h-6 px-2 text-[11px] cursor-pointer"
              >
                <option value="modified">{t.sortNewest}</option>
                <option value="name">{t.sortName}</option>
                <option value="size">{t.sortSize}</option>
                <option value="rating">{t.sortRating}</option>
              </select>

              {viewMode === "grid" && (
                <input
                  type="range"
                  min={170}
                  max={340}
                  value={gridSize}
                  aria-label={t.ariaThumbSize}
                  onChange={(e) => setGridSize(Number(e.target.value))}
                  className="w-16 hidden sm:block"
                />
              )}

              <button
                type="button"
                onClick={() => selectAllVisible(searchHits.map((h) => h.asset.id))}
                className="hover:underline whitespace-nowrap cursor-pointer"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                {t.selectAll}
              </button>
            </div>
          </div>
        )}

        {/* Quiet Auto-Stack Suggestion */}
        {suggestions.length > 0 && (() => {
          const sug = suggestions[0];
          const tAsset = assets.find((x) => x.id === sug.targetId);
          const sAsset = assets.find((x) => x.id === sug.sourceId);
          if (!tAsset || !sAsset) return null;
          return (
            <div
              className="rounded-lg px-3.5 py-2 flex items-center justify-between gap-3 text-[12px]"
              style={{
                background: "var(--evoury-accent-glow)",
                boxShadow: "inset 0 0 0 0.5px color-mix(in srgb, var(--evoury-accent) 30%, transparent)",
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
                <span className="truncate" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.stackMatch}: <strong className="font-medium" style={{ color: "var(--evoury-text)" }}>{tAsset.name}</strong> +{" "}
                  <strong className="font-medium" style={{ color: "var(--evoury-text)" }}>{sAsset.name}</strong>{" "}
                  ({sug.reason === "identical_crc" ? t.sameCrc : `${sug.similarityPct}% ${t.visualPct}`})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => stackAssets(sug.sourceId, sug.targetId)}
                  className="font-medium hover:underline cursor-pointer"
                  style={{ color: "var(--evoury-accent)" }}
                >
                  {t.stackVersions}
                </button>
                <button
                  type="button"
                  onClick={() => dismissStackSuggestion(sug.id)}
                  className="hover:underline cursor-pointer"
                  style={{ color: "var(--evoury-text-dim)" }}
                >
                  {t.dismiss}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Empty State */}
        {stacks.length === 0 ? (
          <div className="h-[58vh] flex flex-col items-center justify-center text-center gap-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center"
              style={{ background: "var(--mac-segment-track)", color: "var(--evoury-text-dim)" }}
            >
              <FolderOpen className="w-6 h-6" strokeWidth={1.4} />
            </div>
            <div className="space-y-1">
              <div className="text-[14px] font-semibold" style={{ color: "var(--evoury-text)" }}>
                {sidebarFilter.type === "trash" ? t.emptyTrashTitle : t.emptyLibraryTitle}
              </div>
              <p className="text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
                {sidebarFilter.type === "trash"
                  ? t.emptyTrashDesc
                  : t.emptyLibraryDesc}
              </p>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setColorFilter(null);
                  setSimilarToId(null);
                }}
                className="mac-btn mt-1"
              >
                {t.clearFilters}
              </button>
            )}
            {!hasFilters && sidebarFilter.type !== "trash" && scanTargetRoot && (
              <button
                type="button"
                onClick={() => void runQuickScan()}
                disabled={scanningLibrary}
                className="mac-btn mt-1 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${scanningLibrary ? "animate-spin" : ""}`}
                  strokeWidth={1.6}
                />
                {scanningLibrary ? t.libraryScanning : `${t.libraryScan}: ${scanTargetRoot.name}`}
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div
            ref={gridRef}
            className="grid gap-4"
            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${gridSize}px, 1fr))` }}
          >
            {pagedStacks.items.map((stack, cardIdx) => {
              const rawIdx = slideIndexByStack[stack.key] ?? 0;
              const hoverIdx = hoverSlideByStack[stack.key];
              const displayIdx =
                stack.isStacked && hoverIdx !== undefined
                  ? Math.min(hoverIdx, stack.members.length - 1)
                  : stack.members.length > 0
                    ? Math.min(rawIdx, stack.members.length - 1)
                    : 0;
              const activeIdx = displayIdx;
              const a = stack.members[activeIdx] ?? stack.primary;
              const customStackTitle = stackLabels[stack.key];
              const selected = stack.members.some((m) => selectedAssetIds.includes(m.id));
              const insideMatches = matchedMap.get(a.id) ?? matchedMap.get(stack.primary.id) ?? [];
              const isDropTarget =
                dragOverStackKey === stack.key &&
                draggingAssetId !== null &&
                !stack.members.some((m) => m.id === draggingAssetId);

              const stepSlide = (delta: number) => {
                if (!stack.isStacked) return;
                const len = stack.members.length;
                const curIdx = Math.min(rawIdx, len - 1);
                const nextIdx = (curIdx + delta + len) % len;
                setSlideIndexByStack((prev) => ({ ...prev, [stack.key]: nextIdx }));
                selectAsset(stack.members[nextIdx].id, false);
              };

              return (
                <article
                  key={stack.key}
                  data-stack-key={stack.key}
                  data-asset-id={a.id}
                  draggable={sidebarFilter.type !== "trash"}
                  onDragStart={(e) => {
                    setDraggingAssetId(a.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", a.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggingAssetId || stack.members.some((m) => m.id === draggingAssetId)) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverStackKey !== stack.key) setDragOverStackKey(stack.key);
                  }}
                  onDragLeave={() => {
                    if (dragOverStackKey === stack.key) setDragOverStackKey(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId = draggingAssetId || e.dataTransfer.getData("text/plain");
                    setDraggingAssetId(null);
                    setDragOverStackKey(null);
                    if (
                      droppedId &&
                      droppedId !== a.id &&
                      !stack.members.some((m) => m.id === droppedId)
                    ) {
                      // The asset currently shown on the card is the drop target:
                      // the dragged asset becomes one of its versions.
                      stackAssets(droppedId, a.id);
                      setSlideIndexByStack((prev) => ({ ...prev, [stack.key]: 0 }));
                    }
                  }}
                  onDragEnd={() => {
                    setDraggingAssetId(null);
                    setDragOverStackKey(null);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    selectAsset(a.id, false);
                    setCtxMenu({ x: e.clientX, y: e.clientY, asset: a });
                  }}
                  className="group relative mac-card mac-card-interactive mac-animate-card overflow-hidden flex flex-col"
                  style={{
                    animationDelay: `${Math.min(cardIdx * 28, 220)}ms`,
                    boxShadow: isDropTarget
                      ? `0 0 0 1.5px var(--evoury-accent), var(--mac-shadow-md)`
                      : selected
                        ? `0 0 0 1.5px var(--mac-select-ring), var(--mac-shadow-md)`
                        : undefined,
                    opacity: draggingAssetId === a.id ? 0.55 : 1,
                    transform: draggingAssetId === a.id ? "scale(0.97)" : undefined,
                  }}
                >
                  <div
                    className="relative aspect-[4/3] w-full overflow-hidden"
                    style={{ background: "var(--evoury-tertiary)" }}
                    onMouseMove={(e) => {
                      if (!stack.isStacked || draggingAssetId) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const relX = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
                      if (relX < 0.16 || relX > 0.84) return;
                      const scrub = (relX - 0.16) / 0.68;
                      const nextIdx = Math.min(
                        stack.members.length - 1,
                        Math.floor(scrub * stack.members.length),
                      );
                      if (hoverSlideByStack[stack.key] !== nextIdx) {
                        setHoverSlideByStack((prev) => ({ ...prev, [stack.key]: nextIdx }));
                      }
                    }}
                    onMouseLeave={() => {
                      if (hoverSlideByStack[stack.key] !== undefined) {
                        setHoverSlideByStack((prev) => {
                          const next = { ...prev };
                          delete next[stack.key];
                          return next;
                        });
                      }
                    }}
                  >
                    {stack.isStacked && (
                      <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex gap-0.5 px-1.5 pt-1.5">
                        {stack.members.map((m, i) => (
                          <span
                            key={m.id}
                            className="h-0.5 flex-1 rounded-full transition-colors"
                            style={{
                              background: i === activeIdx ? "#f8fafc" : "rgba(248,250,252,0.3)",
                            }}
                          />
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => selectAsset(a.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                      onDoubleClick={() => openViewer(a.id)}
                      aria-label={`${a.name}`}
                      className="block w-full h-full focus:outline-none cursor-pointer"
                    >
                      <AssetPreview
                        asset={a}
                        useThumb
                        alt={a.name}
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.035]"
                      />
                    </button>

                    {stack.isStacked && (
                      <>
                        <div
                          className="pointer-events-none absolute top-2 right-2 max-w-[58%] truncate px-1.5 py-0.5 rounded-[5px] text-[10px] font-medium tabular-nums"
                          style={{ background: "rgba(20,20,24,0.68)", color: "#f5f5f7", backdropFilter: "blur(8px)" }}
                        >
                          {activeIdx + 1}/{stack.members.length}
                          {a.versionLabel ? ` · ${a.versionLabel}` : ""}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            stepSlide(-1);
                          }}
                          aria-label={`${t.paginationPrev}: ${stack.primary.name}`}
                          className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full flex items-center justify-center transition-all opacity-90 hover:opacity-100 hover:scale-105 cursor-pointer"
                          style={{ background: "rgba(20,20,24,0.65)", color: "#f5f5f7", backdropFilter: "blur(10px)" }}
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            stepSlide(1);
                          }}
                          aria-label={`${t.paginationNext}: ${stack.primary.name}`}
                          className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full flex items-center justify-center transition-all opacity-90 hover:opacity-100 hover:scale-105 cursor-pointer"
                          style={{ background: "rgba(20,20,24,0.65)", color: "#f5f5f7", backdropFilter: "blur(10px)" }}
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>

                      </>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(a.id);
                      }}
                      aria-label={a.favorite ? `${t.ariaRemoveFavorite}: ${a.name}` : `${t.ariaAddFavorite}: ${a.name}`}
                      className={`absolute top-2 left-2 z-10 p-1.5 rounded-full transition-all cursor-pointer ${
                        a.favorite
                          ? "opacity-95 hover:scale-105"
                          : "opacity-0 group-hover:opacity-90 group-focus-within:opacity-90 hover:scale-105"
                      }`}
                      style={{
                        background: "rgba(20,20,24,0.58)",
                        backdropFilter: "blur(8px)",
                        color: a.favorite ? "#FF453A" : "#f5f5f7",
                      }}
                    >
                      <Heart className="w-3.5 h-3.5" fill={a.favorite ? "currentColor" : "none"} strokeWidth={1.75} />
                    </button>

                    {isDropTarget && (
                      <div
                        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[12px] font-semibold"
                        style={{
                          background: "color-mix(in srgb, var(--evoury-accent) 28%, rgba(20,20,24,0.55))",
                          border: "2px dashed var(--evoury-accent)",
                          color: "#ffffff",
                        }}
                      >
                        {t.dropToStack}
                      </div>
                    )}
                  </div>

                  {stack.isStacked && (
                    <div className="px-2 pt-2 space-y-1">
                      <div className="flex items-center justify-between gap-1.5 px-0.5">
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-medium truncate"
                          style={{ color: "var(--evoury-text-dim)" }}
                        >
                          <Layers className="w-3 h-3 shrink-0" strokeWidth={1.7} />
                          {stack.members.length} {t.altsWord}
                        </span>
                        <button
                          type="button"
                          onClick={() => void openStackArchives(a.id)}
                          title={t.openAllStackArchives}
                          aria-label={t.openAllStackArchives}
                          className="inline-flex items-center gap-1 text-[10px] font-medium hover:underline shrink-0 cursor-pointer"
                          style={{ color: "var(--evoury-accent)" }}
                        >
                          <FolderOpen className="w-3 h-3" strokeWidth={1.7} />
                          {t.openAllArchives}
                        </button>
                      </div>
                      <div
                        className="flex items-center gap-1 overflow-x-auto pb-0.5"
                        role="group"
                        aria-label={t.versionStack}
                      >
                        {stack.members.map((m, idx) => {
                          const activeAlt = idx === activeIdx;
                          return (
                            <div
                              key={m.id}
                              className="inline-flex items-center rounded-[6px] overflow-hidden shrink-0"
                              style={{
                                background: activeAlt ? "var(--evoury-accent-glow)" : "var(--mac-segment-track)",
                                boxShadow: activeAlt ? "inset 0 0 0 1px var(--evoury-accent)" : "var(--mac-edge-ring)",
                              }}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                selectAsset(m.id, false);
                                setSlideIndexByStack((prev) => ({ ...prev, [stack.key]: idx }));
                                setCtxMenu({ x: e.clientX, y: e.clientY, asset: m });
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSlideIndexByStack((prev) => ({ ...prev, [stack.key]: idx }));
                                  selectAsset(m.id, false);
                                }}
                                title={m.name}
                                aria-label={`${t.slideWord} ${idx + 1}: ${m.name}`}
                                aria-pressed={activeAlt}
                                className="inline-flex items-center gap-1 ps-1 pe-1.5 h-6 text-[10px] font-medium cursor-pointer min-w-0"
                                style={{ color: activeAlt ? "var(--evoury-text)" : "var(--evoury-text-dim)" }}
                              >
                                <AssetPreview
                                  asset={m}
                                  useThumb
                                  alt={m.name}
                                  className="w-5 h-4 rounded-[3px] object-cover shrink-0"
                                  iconClassName="w-2.5 h-2.5"
                                />
                                <span className="max-w-[56px] truncate">
                                  {m.versionLabel ?? `${t.slideWord} ${idx + 1}`}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void openArchive(m.id)}
                                title={`${t.openArchive}: ${m.name}`}
                                aria-label={`${t.openArchive}: ${m.name}`}
                                className="w-5 h-6 inline-flex items-center justify-center cursor-pointer"
                                style={{ color: "var(--evoury-accent)" }}
                              >
                                <FolderOpen className="w-2.5 h-2.5" strokeWidth={1.7} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => selectAsset(a.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                    onDoubleClick={() => openViewer(a.id)}
                    className="px-3 py-2.5 space-y-0.5 text-start w-full focus:outline-none cursor-pointer"
                  >
                    <div className="text-[13px] font-medium truncate tracking-tight" style={{ color: "var(--evoury-text)" }}>
                      {customStackTitle && stack.isStacked ? customStackTitle : a.name}
                    </div>
                    <div className="text-[11px] truncate tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                      {customStackTitle && stack.isStacked ? `${a.name} · ` : ""}
                      .{a.archiveFormat} · {formatBytes(a.fileSize)} · {a.contents.length} {t.filesWord}
                      {a.integrity !== "verified" ? ` · ${a.integrity.replace("_", " ")}` : ""}
                    </div>
                    {insideMatches.length > 0 && (
                      <div className="text-[10px] font-mono truncate pt-0.5" style={{ color: "var(--evoury-accent)" }}>
                        {t.insideMatch}: {insideMatches[0]}
                      </div>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mac-card overflow-x-auto">
            <table className="w-full text-[12px] border-collapse">
              <thead>
                <tr
                  style={{
                    color: "var(--evoury-text-dim)",
                    borderBottom: "0.5px solid var(--mac-hairline)",
                  }}
                >
                  <th className="text-start px-4 h-9 font-medium">{t.colName}</th>
                  <th className="text-start px-4 h-9 font-medium">{t.colFolder}</th>
                  <th className="text-start px-4 h-9 font-medium">{t.colFormat}</th>
                  <th className="text-end px-4 h-9 font-medium">{t.colSize}</th>
                  <th className="text-start px-4 h-9 font-medium">{t.colIntegrity}</th>
                  <th className="text-start px-4 h-9 font-medium">{t.colTags}</th>
                </tr>
              </thead>
              <tbody ref={listRef}>
                {pagedList.items.map(({ asset: a }, i) => {
                  const selected = selectedAssetIds.includes(a.id);
                  const rowDropTarget =
                    dragOverRowId === a.id && draggingAssetId !== null && draggingAssetId !== a.id;
                  const stackMates = stackMembersById.get(a.id);
                  return (
                    <tr
                      key={a.id}
                      data-asset-id={a.id}
                      draggable={sidebarFilter.type !== "trash"}
                      onDragStart={(e) => {
                        if (sidebarFilter.type === "trash") return;
                        setDraggingAssetId(a.id);
                        setDragOverRowId(null);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", a.id);
                      }}
                      onDragOver={(e) => {
                        if (!draggingAssetId || draggingAssetId === a.id) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dragOverRowId !== a.id) setDragOverRowId(a.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverRowId === a.id) setDragOverRowId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const droppedId = draggingAssetId || e.dataTransfer.getData("text/plain");
                        setDraggingAssetId(null);
                        setDragOverRowId(null);
                        if (droppedId && droppedId !== a.id) {
                          stackAssets(droppedId, a.id);
                        }
                      }}
                      onDragEnd={() => {
                        setDraggingAssetId(null);
                        setDragOverRowId(null);
                      }}
                      onClick={(e) => selectAsset(a.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                      onDoubleClick={() => openViewer(a.id)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        selectAsset(a.id, false);
                        setCtxMenu({ x: e.clientX, y: e.clientY, asset: a });
                      }}
                      className="cursor-pointer mac-hover-row"
                      style={{
                        borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined,
                        background: rowDropTarget
                          ? "var(--evoury-accent-glow)"
                          : selected
                            ? "var(--evoury-accent-glow)"
                            : undefined,
                        boxShadow: rowDropTarget
                          ? "inset 0 0 0 1.5px var(--evoury-accent)"
                          : undefined,
                        opacity: draggingAssetId === a.id ? 0.55 : 1,
                      }}
                    >
                      <td className="px-4 py-2 font-medium align-middle" style={{ color: "var(--evoury-text)" }}>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <AssetPreview
                              asset={a}
                              useThumb
                              alt={a.name}
                              className="w-7 h-5 rounded-[4px] object-cover shrink-0"
                              iconClassName="w-3.5 h-3.5"
                            />
                            <span className="truncate">{a.name}</span>
                          </div>
                          {rowDropTarget && (
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap"
                              style={{
                                background: "var(--evoury-accent)",
                                color: "var(--evoury-accent-fg)",
                              }}
                            >
                              {t.dropToStack}
                            </span>
                          )}
                          {stackMates && (
                            <div
                              className="inline-flex flex-wrap items-center gap-1"
                              role="group"
                              aria-label={t.versionStack}
                              onClick={(e) => e.stopPropagation()}
                              onDoubleClick={(e) => e.stopPropagation()}
                            >
                              <span
                                className="inline-flex items-center gap-0.5 text-[10px] px-1 py-0.5 rounded whitespace-nowrap"
                                style={{
                                  background: "var(--mac-segment-track)",
                                  color: "var(--evoury-text-dim)",
                                }}
                                title={t.versionStack}
                              >
                                <Layers className="w-2.5 h-2.5" strokeWidth={1.8} />
                                {stackMates.length} {t.altsWord}
                              </span>
                              {stackMates.map((m, idx) => {
                                const activeAlt = m.id === a.id;
                                return (
                                  <span
                                    key={m.id}
                                    className="inline-flex items-center rounded-[5px] overflow-hidden"
                                    style={{
                                      background: activeAlt ? "var(--evoury-accent-glow)" : "var(--mac-segment-track)",
                                      boxShadow: activeAlt ? "inset 0 0 0 1px var(--evoury-accent)" : "var(--mac-edge-ring)",
                                    }}
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      selectAsset(m.id, false);
                                      setCtxMenu({ x: e.clientX, y: e.clientY, asset: m });
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        selectAsset(m.id, false);
                                      }}
                                      title={m.name}
                                      aria-label={`${t.slideWord} ${idx + 1}: ${m.name}`}
                                      aria-pressed={activeAlt}
                                      className="px-1.5 h-5 text-[10px] font-medium whitespace-nowrap cursor-pointer"
                                      style={{ color: activeAlt ? "var(--evoury-text)" : "var(--evoury-text-dim)" }}
                                    >
                                      {m.versionLabel ?? `${t.slideWord} ${idx + 1}`}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void openArchive(m.id);
                                      }}
                                      title={`${t.openArchive}: ${m.name}`}
                                      aria-label={`${t.openArchive}: ${m.name}`}
                                      className="w-5 h-5 inline-flex items-center justify-center cursor-pointer"
                                      style={{ color: "var(--evoury-accent)" }}
                                    >
                                      <FolderOpen className="w-2.5 h-2.5" strokeWidth={1.7} />
                                    </button>
                                  </span>
                                );
                              })}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void openStackArchives(a.id);
                                }}
                                title={t.openAllStackArchives}
                                aria-label={t.openAllStackArchives}
                                className="inline-flex items-center gap-1 h-5 px-1 text-[10px] font-medium whitespace-nowrap hover:underline cursor-pointer"
                                style={{ color: "var(--evoury-accent)" }}
                              >
                                <FolderOpen className="w-2.5 h-2.5" strokeWidth={1.7} />
                                {t.openAllArchives}
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 h-10" style={{ color: "var(--evoury-text-dim)" }}>{a.folder}</td>
                      <td className="px-4 h-10 uppercase font-mono text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{a.archiveFormat}</td>
                      <td className="px-4 h-10 text-right tabular-nums font-mono text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{formatBytes(a.fileSize)}</td>
                      <td className="px-4 h-10 capitalize" style={{ color: a.integrity === "verified" ? "var(--evoury-success)" : "var(--evoury-warning)" }}>
                        {a.integrity.replace("_", " ")}
                      </td>
                      <td className="px-4 h-10 truncate max-w-[220px]" style={{ color: "var(--evoury-text-dim)" }}>
                        {[...a.tags, ...a.autoTags].slice(0, 3).join(", ")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Floating Translucent macOS Batch Action Bar */}
      {selectedAssetIds.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[94%]">
          <div className="mac-floating-bar mac-animate-toast px-3 py-2 flex flex-wrap items-center gap-2 text-[12px]">
            <span className="font-semibold tabular-nums px-1" style={{ color: "var(--evoury-text)" }}>
              {selectedAssetIds.length} {t.selectedCount}
            </span>
            <input
              type="text"
              value={batchTag}
              onChange={(e) => setBatchTag(e.target.value)}
              placeholder={t.tagPlaceholder}
              className="mac-input h-7 px-2 w-24"
            />
            <button
              type="button"
              onClick={() => {
                addTagToAssets(selectedAssetIds, batchTag);
                setBatchTag("");
              }}
              className="mac-btn h-7"
            >
              <Tag className="w-3 h-3" /> {t.tagButton}
            </button>
            <input
              type="text"
              value={batchPrefix}
              onChange={(e) => setBatchPrefix(e.target.value)}
              placeholder={t.prefixPlaceholder}
              className="mac-input h-7 px-2 w-24"
            />
            <button
              type="button"
              onClick={() => {
                batchRenameAssets(selectedAssetIds, batchPrefix, "");
                setBatchPrefix("");
              }}
              className="mac-btn h-7"
            >
              {t.renameButton}
            </button>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyTemplateToAssets(selectedAssetIds, e.target.value);
                e.target.value = "";
              }}
              className="mac-input h-7 px-2"
            >
              <option value="">{t.templatePlaceholder}</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>{tpl.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={batchStackSelected}
              className="mac-btn-primary h-7"
            >
              <Layers className="w-3 h-3" /> {t.stackButton}
            </button>
            <button
              type="button"
              onClick={() => trashAssets(selectedAssetIds)}
              className="mac-btn h-7"
              style={{ color: "var(--evoury-error)" }}
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label={t.ariaClearSelection}
              className="p-1 rounded mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Frosted macOS Context Menu */}
      {ctxMenu && (
        <div
          className="mac-popover mac-animate-sheet fixed z-50 w-64 p-1.5 text-[12px]"
          style={{
            left: Math.max(8, Math.min(ctxMenu.x, window.innerWidth - 268)),
            top: Math.max(8, Math.min(ctxMenu.y, window.innerHeight - 448)),
            maxHeight: "calc(100vh - 16px)",
            overflowY: "auto",
            color: "var(--evoury-text)",
          }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          {[
            { label: t.openArchive, kbd: kbdFor("open_archive", "Ctrl+O"), action: () => void openArchive(ctxMenu.asset.id) },
            { label: t.ctxQuickLook, kbd: "Space", action: () => openViewer(ctxMenu.asset.id) },
            { label: t.ctxArchiveContents, action: () => openViewer(ctxMenu.asset.id, "archive") },
            { label: t.ctxConvert7z, action: () => void convertAssetFormat(ctxMenu.asset.id, "7z") },
            { label: t.ctxConvertSmallest, action: () => void convertAssetFormat(ctxMenu.asset.id, "smallest") },
            { label: t.ctxVerifyIntegrity, action: () => void runIntegritySweep([ctxMenu.asset.id]) },
            { label: t.ctxRegeneratePreview, action: () => void regeneratePreview(ctxMenu.asset.id) },
            { label: t.ctxFindSimilar, action: () => setSimilarToId(ctxMenu.asset.id) },
            { label: t.ctxToggleBasket, action: () => toggleBasket(ctxMenu.asset.id) },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                item.action();
                setCtxMenu(null);
              }}
              className="w-full px-2.5 h-7 rounded-[5px] flex items-center justify-between text-start mac-hover-row cursor-pointer"
            >
              <span>{item.label}</span>
              {item.kbd && <kbd className="mac-kbd">{item.kbd}</kbd>}
            </button>
          ))}
          {ctxMenu.asset.stackKey && (
            <>
              <div className="my-1" style={{ borderTop: "0.5px solid var(--mac-hairline)" }} />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  void openStackArchives(ctxMenu.asset.id);
                  setCtxMenu(null);
                }}
                className="w-full px-2.5 h-7 rounded-[5px] flex items-center justify-between gap-2 text-start mac-hover-row cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <FolderOpen className="w-3 h-3 shrink-0" strokeWidth={1.6} />
                  <span className="truncate">{t.openAllStackArchives}</span>
                </span>
                <kbd className="mac-kbd shrink-0">{kbdFor("open_stack_archives", "Ctrl+Shift+O")}</kbd>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const sibling = assets.find((x) => x.stackKey === ctxMenu.asset.stackKey && x.id !== ctxMenu.asset.id);
                  if (sibling) openCompare(ctxMenu.asset.id, sibling.id);
                  setCtxMenu(null);
                }}
                className="w-full px-2.5 h-7 rounded-[5px] flex items-center justify-between gap-2 text-start mac-hover-row cursor-pointer"
              >
                <span>{t.ctxCompareVersion}</span>
                <kbd className="mac-kbd shrink-0">{kbdFor("compare_versions", "C")}</kbd>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setStackCover(ctxMenu.asset.id);
                  setCtxMenu(null);
                }}
                className="w-full px-2.5 h-7 rounded-[5px] text-start mac-hover-row cursor-pointer"
              >
                {t.ctxSetCover}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  unstackAsset(ctxMenu.asset.id);
                  setCtxMenu(null);
                }}
                className="w-full px-2.5 h-7 rounded-[5px] text-start mac-hover-row cursor-pointer"
              >
                {t.ctxUnstackVersion}
              </button>
            </>
          )}
          <div className="my-1" style={{ borderTop: "0.5px solid var(--mac-hairline)" }} />
          {ctxMenu.asset.trashed ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                restoreAssets([ctxMenu.asset.id]);
                setCtxMenu(null);
              }}
              className="w-full px-2.5 h-7 rounded-[5px] text-start mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-success)" }}
            >
              {t.ctxRestore}
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                trashAssets([ctxMenu.asset.id]);
                setCtxMenu(null);
              }}
              className="w-full px-2.5 h-7 rounded-[5px] flex items-center justify-between text-start mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-error)" }}
            >
              <span>{t.ctxTrash}</span>
              <kbd className="mac-kbd">Del</kbd>
            </button>
          )}
        </div>
      )}

      <PaginationBar
        page={activePagination.page}
        totalPages={activePagination.totalPages}
        totalItems={activePagination.totalItems}
        pageSize={activePagination.pageSize}
        startIndex={activePagination.startIndex}
        endIndex={activePagination.endIndex}
        label={t.paginationAssets}
        onPageChange={setPage}
        onPageSizeChange={(size) => setPageSize("library", size)}
      />
    </div>
  );
}
