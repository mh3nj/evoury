import { useMemo, useState } from "react";
import { ArrowUpRight, Brain, Search } from "lucide-react";
import { semanticSearchAssets } from "../../lib/engines/mindindex";
import { getStrings } from "../../lib/i18n";
import { useEvouryStore } from "../../store/useEvouryStore";
import { AssetPreview } from "../AssetPreview";

export function MindIndexPanel() {
  const { assets, selectAsset, setSection, language } = useEvouryStore();
  const t = getStrings(language);
  const sampleQueries = useMemo(() => {
    const seen = new Set<string>();
    const items: string[] = [];
    for (const asset of assets) {
      const candidate = asset.folder.trim() || asset.name.trim();
      if (candidate && !seen.has(candidate)) {
        seen.add(candidate);
        items.push(candidate);
      }
      if (items.length >= 4) break;
    }
    return items;
  }, [assets]);
  const [query, setQuery] = useState("");

  const results = useMemo(() => semanticSearchAssets(assets, query), [assets, query]);

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5" style={{ color: "var(--evoury-accent)" }} />
            <h1 className="font-display text-xl font-semibold" style={{ color: "var(--evoury-text)" }}>
              MindIndex
            </h1>
          </div>
          <p className="text-xs" style={{ color: "var(--evoury-text-dim)" }}>
            {t.mindSubtitle}
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2"
              style={{ color: "var(--evoury-text-dim)" }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.mindPlaceholder}
              aria-label={t.mindSearchAria}
              className="w-full ps-10 pe-4 py-3 rounded-xl border text-sm outline-none"
              style={{
                background: "var(--evoury-surface)",
                borderColor: "var(--evoury-border)",
                color: "var(--evoury-text)",
              }}
            />
          </div>
          {sampleQueries.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs">
              {sampleQueries.map((sq) => (
                <button
                  key={sq}
                  type="button"
                  onClick={() => setQuery(sq)}
                  className="px-2.5 py-1 rounded-md border cursor-pointer hover:opacity-90"
                  style={{
                    background: query === sq ? "var(--evoury-accent-glow)" : "var(--evoury-surface)",
                    borderColor: query === sq ? "var(--evoury-accent)" : "var(--evoury-border)",
                    color: query === sq ? "var(--evoury-accent)" : "var(--evoury-text-dim)",
                  }}
                >
                  {sq}
                </button>
              ))}
            </div>
          )}
        </div>

        {results.length === 0 ? (
          <div
            className="rounded-xl border p-12 text-center text-xs"
            style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)", color: "var(--evoury-text-dim)" }}
          >
            {t.mindEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map(({ asset, score, matchedConcepts }) => (
              <div
                key={asset.id}
                className="rounded-xl border overflow-hidden flex flex-col"
                style={{ background: "var(--evoury-surface)", borderColor: "var(--evoury-border)" }}
              >
                <div className="relative aspect-[4/3] overflow-hidden" style={{ background: "var(--evoury-bg)" }}>
                  <AssetPreview
                    asset={asset}
                    useThumb
                    alt={asset.name}
                    className="w-full h-full object-cover"
                    iconClassName="w-10 h-10"
                  />
                  <span
                    className="absolute top-2 end-2 px-2 py-0.5 rounded text-[11px] font-medium tabular-nums"
                    style={{ background: "rgba(15,20,28,0.8)", color: "#f8fafc" }}
                  >
                    {Math.round(score * 100)}% {t.mindMatchPct}
                  </span>
                </div>
                <div className="p-3.5 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium truncate" style={{ color: "var(--evoury-text)" }}>
                      {asset.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        selectAsset(asset.id, false);
                        setSection("library");
                      }}
                      className="text-xs inline-flex items-center gap-0.5 shrink-0 cursor-pointer hover:underline"
                      style={{ color: "var(--evoury-accent)" }}
                    >
                      {t.mindOpen} <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                    {t.mindMatchedPrefix}: {matchedConcepts.join(", ")}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
