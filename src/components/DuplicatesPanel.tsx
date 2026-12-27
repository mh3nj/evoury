import { useMemo, useState } from "react";
import { Copy, RotateCcw, Trash2 } from "lucide-react";
import { detectDuplicates, formatBytes, type KeepRule } from "../lib/catalog-logic";
import { getStrings } from "../lib/i18n";
import { useEvouryStore } from "../store/useEvouryStore";
import { AssetPreview } from "./AssetPreview";

export function DuplicatesPanel() {
  const { assets, language, resolveDuplicateGroup, openViewer, undo, undoStack } = useEvouryStore();
  const t = getStrings(language);
  const [rule, setRule] = useState<KeepRule>("7z");
  const [mergeMeta, setMergeMeta] = useState(true);
  const [filterKind, setFilterKind] = useState<"all" | "exact" | "overlap" | "shared_file">("all");

  const groups = useMemo(() => detectDuplicates(assets), [assets]);
  const visible = useMemo(
    () => groups.filter((g) => filterKind === "all" || g.kind === filterKind),
    [groups, filterKind],
  );
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);

  const totalWasted = groups
    .filter((g) => g.kind === "exact")
    .reduce((sum, g) => sum + g.wastedBytes, 0);

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-0.5">
            <h1 className="font-display text-[26px] leading-[32px] font-bold tracking-tight" style={{ color: "var(--evoury-text)" }}>
              {t.toolDuplicates}
            </h1>
            <p className="text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.dupsSubtitle}
            </p>
          </div>
          {undoStack.length > 0 && (
            <button type="button" onClick={undo} className="mac-btn">
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.dupsUndoLast}
            </button>
          )}
        </div>

        {/* Segmented Control & Rule Bar */}
        <div className="mac-card px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-[12px]">
          <div className="mac-segmented">
            {(
              [
                ["all", `${t.dupsAll} (${groups.length})`],
                ["exact", `${t.dupsExact} (${groups.filter((g) => g.kind === "exact").length})`],
                ["overlap", `${t.dupsOverlap} (${groups.filter((g) => g.kind === "overlap").length})`],
                ["shared_file", `${t.dupsShared} (${groups.filter((g) => g.kind === "shared_file").length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-active={filterKind === id}
                onClick={() => setFilterKind(id)}
                className="mac-segmented-item"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2" style={{ color: "var(--evoury-text-dim)" }}>
              <span>{t.dupsKeep}</span>
              <select
                value={rule}
                onChange={(e) => setRule(e.target.value as KeepRule)}
                className="mac-input h-7 px-2"
              >
                <option value="7z">{t.dupsPrefer7z}</option>
                <option value="smallest">{t.dupsSmallest}</option>
                <option value="newest">{t.dupsNewest}</option>
              </select>
            </label>
            <label className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
              <input type="checkbox" checked={mergeMeta} onChange={(e) => setMergeMeta(e.target.checked)} />
              {t.dupsMergeMeta}
            </label>
            <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.dupsReclaimable}: {formatBytes(totalWasted)}
            </span>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="mac-card p-12 text-center text-[13px]" style={{ color: "var(--evoury-text-dim)" }}>
            {t.dupsEmpty}
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((group) => {
              const members = group.assetIds
                .map((id) => assetMap.get(id))
                .filter((a): a is NonNullable<typeof a> => Boolean(a));
              return (
                <div key={group.id} className="mac-card overflow-hidden">
                  <div
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold flex items-center gap-2" style={{ color: "var(--evoury-text)" }}>
                        <Copy className="w-3.5 h-3.5" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
                        {group.label}
                      </div>
                      <div className="text-[11px] mt-0.5 tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                        {group.kind === "exact"
                          ? t.sameCrc
                          : group.kind === "overlap"
                            ? `${group.similarityPct}% ${t.dupsOverlap}`
                            : `${t.dupsShared}: ${members.length} ${t.packagesCount}`}{" "}
                        · {formatBytes(group.wastedBytes)}
                      </div>
                    </div>
                    {group.kind !== "shared_file" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => resolveDuplicateGroup(group.assetIds, rule, mergeMeta, false)}
                          className="mac-btn"
                        >
                          {t.dupsMergeMeta}
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveDuplicateGroup(group.assetIds, rule, mergeMeta, true)}
                          className="mac-btn-primary"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> {t.dupsKeepAndRecycle} ({rule})
                        </button>
                      </div>
                    )}
                  </div>

                  {members.map((m, i) => (
                    <div
                      key={m.id}
                      className="px-4 py-2.5 flex items-center gap-4 text-[12px] mac-hover-row"
                      style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                    >
                      <AssetPreview
                        asset={m}
                        useThumb
                        alt={m.name}
                        className="w-12 h-9 rounded-[5px] object-cover shrink-0"
                        iconClassName="w-4 h-4"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium truncate" style={{ color: "var(--evoury-text)" }}>
                          {m.name}.{m.archiveFormat}
                        </div>
                        <div className="truncate text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                          {m.folder} · {m.tags.join(", ") || t.dupsNoTags} · {m.rating} {t.dupsStars}
                        </div>
                      </div>
                      <div className="tabular-nums font-mono text-[11px] shrink-0" style={{ color: "var(--evoury-text-dim)" }}>
                        {formatBytes(m.fileSize)}
                      </div>
                      <button
                        type="button"
                        onClick={() => openViewer(m.id, "archive")}
                        className="text-[12px] hover:underline shrink-0 cursor-pointer"
                        style={{ color: "var(--evoury-accent)" }}
                      >
                        {t.dupsInspect}
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
