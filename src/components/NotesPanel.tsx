import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Pin, Plus, Search, StickyNote, Trash2 } from "lucide-react";
import { getStrings } from "../lib/i18n";
import { paginate } from "../lib/pagination";
import { useEvouryStore } from "../store/useEvouryStore";
import type { NoteCategory } from "../types/evoury";
import { PaginationBar } from "./PaginationBar";

export function NotesPanel() {
  const {
    notes,
    assets,
    projects,
    language,
    pageSizes,
    setPageSize,
    addNote,
    updateNote,
    deleteNote,
    togglePinNote,
    selectAsset,
    setSection,
    setSidebarFilter,
  } = useEvouryStore();

  const t = getStrings(language);
  const categoryLabels: Record<NoteCategory, string> = {
    general: t.notesCatGeneral,
    brief: t.notesCatBrief,
    direction: t.notesCatDirection,
    license: t.notesCatLicense,
  };

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<NoteCategory | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .filter((n) => catFilter === "all" || n.category === catFilter)
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }, [notes, query, catFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, catFilter]);

  const paged = useMemo(
    () => paginate(filtered, page, pageSizes.notes),
    [filtered, page, pageSizes.notes],
  );

  const active = notes.find((n) => n.id === selectedId) ?? paged.items[0] ?? filtered[0] ?? null;
  const liveAssets = assets.filter((a) => !a.trashed);

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      {/* Apple Notes-style List Column */}
      <div
        className="w-[292px] shrink-0 flex flex-col h-full"
        style={{
          background: "color-mix(in srgb, var(--evoury-surface) 70%, var(--evoury-bg))",
          borderInlineEnd: "0.5px solid var(--mac-hairline)",
        }}
      >
        <div className="p-3 space-y-2.5" style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--evoury-text-dim)" }}
                strokeWidth={1.6}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.notesSearchPlaceholder}
                aria-label={t.notesSearchPlaceholder}
                className="mac-input w-full ps-8 pe-2.5"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const id = addNote(t.notesUntitled, "general");
                setSelectedId(id);
                setPage(1);
              }}
              aria-label={t.notesNew}
              title={t.notesNew}
              className="mac-btn-primary px-2.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mac-segmented w-full overflow-x-auto">
            {(["all", "brief", "direction", "license", "general"] as const).map((c) => (
              <button
                key={c}
                type="button"
                data-active={catFilter === c}
                onClick={() => setCatFilter(c)}
                className="mac-segmented-item flex-1 px-1.5 text-[11px]"
              >
                {c === "all" ? t.notesCatAll : categoryLabels[c]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {paged.items.length === 0 ? (
            <div className="p-6 text-center text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.notesNoMatch}
            </div>
          ) : (
            paged.items.map((n) => {
              const isActive = active?.id === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className="w-full text-start px-3 py-2.5 rounded-lg transition-colors cursor-pointer space-y-1"
                  style={{
                    background: isActive ? "var(--mac-surface-active)" : "transparent",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold truncate" style={{ color: "var(--evoury-text)" }}>
                      {n.title || t.notesUntitled}
                    </span>
                    {n.pinned && (
                      <Pin className="w-3 h-3 shrink-0" style={{ color: "var(--evoury-accent)" }} />
                    )}
                  </div>
                  <div className="text-[11px] line-clamp-2" style={{ color: "var(--evoury-text-dim)" }}>
                    {n.body || t.notesEmptyPreview}
                  </div>
                  <div className="text-[10px] flex items-center justify-between" style={{ color: "var(--evoury-text-dim)" }}>
                    <span>{categoryLabels[n.category]}</span>
                    <span className="tabular-nums">{new Date(n.updatedAt).toLocaleDateString()}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <PaginationBar
          page={paged.page}
          totalPages={paged.totalPages}
          totalItems={paged.totalItems}
          pageSize={paged.pageSize}
          startIndex={paged.startIndex}
          endIndex={paged.endIndex}
          label={t.paginationNotes}
          onPageChange={setPage}
          onPageSizeChange={(size) => setPageSize("notes", size)}
        />
      </div>

      {/* Distraction-Free Editor */}
      <div className="flex-1 min-w-0 h-full flex flex-col" style={{ background: "var(--evoury-bg)" }}>
        {!active ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[13px]" style={{ color: "var(--evoury-text-dim)" }}>
            <StickyNote className="w-8 h-8 opacity-35" strokeWidth={1.3} />
            <span>{t.notesEmptyEditor}</span>
          </div>
        ) : (
          <>
            <div
              className="px-6 min-h-11 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
              style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
            >
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <select
                  aria-label={t.notesCatGeneral}
                  value={active.category}
                  onChange={(e) => updateNote(active.id, { category: e.target.value as NoteCategory })}
                  className="mac-input h-6 px-2 text-[11px]"
                >
                  {(Object.keys(categoryLabels) as NoteCategory[]).map((c) => (
                    <option key={c} value={c}>{categoryLabels[c]}</option>
                  ))}
                </select>
                <select
                  aria-label={t.notesNoAsset}
                  value={active.assetId ?? ""}
                  onChange={(e) => updateNote(active.id, { assetId: e.target.value || null })}
                  className="mac-input h-6 px-2 text-[11px] max-w-[180px]"
                >
                  <option value="">{t.notesNoAsset}</option>
                  {liveAssets.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                <select
                  aria-label={t.notesNoProject}
                  value={active.projectId ?? ""}
                  onChange={(e) => updateNote(active.id, { projectId: e.target.value || null })}
                  className="mac-input h-6 px-2 text-[11px] max-w-[160px]"
                >
                  <option value="">{t.notesNoProject}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                {active.assetId && (
                  <button
                    type="button"
                    onClick={() => {
                      selectAsset(active.assetId!, false);
                      setSection("library");
                    }}
                    className="mac-btn h-6 px-2 text-[11px]"
                    style={{ color: "var(--evoury-accent)" }}
                  >
                    {t.notesOpenAsset} <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
                {active.projectId && (
                  <button
                    type="button"
                    onClick={() => setSidebarFilter({ type: "project", id: active.projectId! })}
                    className="mac-btn h-6 px-2 text-[11px]"
                  >
                    {t.projects} <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => togglePinNote(active.id)}
                  aria-label={active.pinned ? "Unpin" : "Pin"}
                  className="mac-btn h-6 w-6 px-0"
                  style={active.pinned ? { color: "var(--evoury-accent)", background: "var(--evoury-accent-glow)" } : { color: "var(--evoury-text-dim)" }}
                >
                  <Pin className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteNote(active.id);
                    setSelectedId(null);
                  }}
                  aria-label={t.assistantDeleteChat}
                  className="mac-btn h-6 w-6 px-0"
                  style={{ color: "var(--evoury-error)" }}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-10 py-8 max-w-3xl w-full mx-auto space-y-4">
              <div className="text-[11px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                {t.notesUpdated} {new Date(active.updatedAt).toLocaleString()}
              </div>
              <input
                type="text"
                value={active.title}
                onChange={(e) => updateNote(active.id, { title: e.target.value })}
                placeholder={t.notesTitlePlaceholder}
                aria-label={t.notesTitlePlaceholder}
                className="w-full bg-transparent text-[26px] leading-[32px] font-display font-bold tracking-tight outline-none"
                style={{ color: "var(--evoury-text)" }}
              />
              <textarea
                value={active.body}
                onChange={(e) => updateNote(active.id, { body: e.target.value })}
                placeholder={t.notesBodyPlaceholder}
                aria-label={t.notesBodyPlaceholder}
                rows={18}
                className="w-full bg-transparent text-[14px] leading-relaxed outline-none resize-none"
                style={{ color: "var(--evoury-text)" }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
