import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CheckCircle2, Circle, Plus, Trash2 } from "lucide-react";
import { getStrings } from "../lib/i18n";
import { paginate } from "../lib/pagination";
import { useEvouryStore } from "../store/useEvouryStore";
import type { TaskPriority } from "../types/evoury";
import { PaginationBar } from "./PaginationBar";

const PRIORITY_RANK: Record<TaskPriority, number> = { high: 0, normal: 1, low: 2 };

export function TasksPanel() {
  const {
    tasks,
    assets,
    projects,
    language,
    pageSizes,
    setPageSize,
    addTask,
    toggleTask,
    deleteTask,
    clearCompletedTasks,
    selectAsset,
    setSection,
    setSidebarFilter,
  } = useEvouryStore();

  const t = getStrings(language);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [dueDate, setDueDate] = useState("");
  const [assetId, setAssetId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "done">("open");
  const [page, setPage] = useState(1);

  const liveAssets = assets.filter((a) => !a.trashed);
  const openCount = tasks.filter((item) => !item.done).length;
  const doneCount = tasks.length - openCount;

  const visible = useMemo(() => {
    return [...tasks]
      .filter((item) => (statusFilter === "all" ? true : statusFilter === "open" ? !item.done : item.done))
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }
        return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
      });
  }, [tasks, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  const paged = useMemo(
    () => paginate(visible, page, pageSizes.tasks),
    [visible, page, pageSizes.tasks],
  );

  const priorityColor = (p: TaskPriority) =>
    p === "high"
      ? "var(--evoury-error)"
      : p === "normal"
        ? "var(--evoury-accent)"
        : "var(--evoury-text-dim)";

  const priorityLabel = (p: TaskPriority) =>
    p === "high" ? t.tasksPriorityHigh : p === "normal" ? t.tasksPriorityNormal : t.tasksPriorityLow;

  return (
    <div className="flex flex-col h-full min-h-0" style={{ background: "var(--evoury-bg)" }}>
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-0.5">
              <h1 className="font-display text-[26px] leading-[32px] font-bold tracking-tight" style={{ color: "var(--evoury-text)" }}>
                {t.tasksTitle}
              </h1>
              <p className="text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.tasksSubtitle}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
              <span><strong style={{ color: "var(--evoury-text)" }}>{openCount}</strong> {t.tasksOpen}</span>
              <span><strong style={{ color: "var(--evoury-text)" }}>{doneCount}</strong> {t.tasksDone}</span>
            </div>
          </div>

          {/* Grouped Quick-Add Card */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              addTask({
                title: title.trim(),
                priority,
                dueDate: dueDate || undefined,
                assetId: assetId || null,
                projectId: projectId || null,
              });
              setTitle("");
              setDueDate("");
              setAssetId("");
              setProjectId("");
              setPage(1);
            }}
            className="mac-card p-3.5 space-y-3"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.tasksNewPlaceholder}
                aria-label={t.tasksNewPlaceholder}
                className="mac-input flex-1 h-8 px-3 text-[13px]"
              />
              <button type="submit" className="mac-btn-primary h-8">
                <Plus className="w-3.5 h-3.5" /> {t.addButton}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <select
                aria-label={t.tasksPriorityNormal}
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mac-input h-6 px-2 text-[11px]"
              >
                <option value="high">{t.tasksPriorityHigh}</option>
                <option value="normal">{t.tasksPriorityNormal}</option>
                <option value="low">{t.tasksPriorityLow}</option>
              </select>
              <input
                type="date"
                aria-label={t.tasksDuePrefix}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mac-input h-6 px-2 text-[11px]"
              />
              <select
                aria-label={t.tasksLinkAsset}
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className="mac-input h-6 px-2 text-[11px] max-w-[180px]"
              >
                <option value="">{t.tasksLinkAsset}</option>
                {liveAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <select
                aria-label={t.tasksLinkProject}
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="mac-input h-6 px-2 text-[11px] max-w-[160px]"
              >
                <option value="">{t.tasksLinkProject}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </form>

          {/* Segmented Filter */}
          <div className="flex items-center justify-between gap-3">
            <div className="mac-segmented">
              {(["open", "all", "done"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  data-active={statusFilter === f}
                  onClick={() => setStatusFilter(f)}
                  className="mac-segmented-item"
                >
                  {f === "open" ? t.tasksOpen : f === "all" ? t.tasksAll : t.tasksDone}
                </button>
              ))}
            </div>
            {doneCount > 0 && (
              <button
                type="button"
                onClick={clearCompletedTasks}
                className="text-[12px] hover:underline cursor-pointer"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                {t.tasksClearCompleted} ({doneCount})
              </button>
            )}
          </div>

          {/* Grouped Inset Task List */}
          <div className="mac-card overflow-hidden">
            {paged.items.length === 0 ? (
              <div className="p-10 text-center text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.tasksEmpty}
              </div>
            ) : (
              paged.items.map((item, i) => {
                const linkedAsset = item.assetId ? assets.find((a) => a.id === item.assetId) : null;
                const linkedProj = item.projectId ? projects.find((p) => p.id === item.projectId) : null;
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-center gap-3 mac-hover-row"
                    style={{
                      borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined,
                      opacity: item.done ? 0.6 : 1,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(item.id)}
                      aria-label={item.title}
                      className="shrink-0 cursor-pointer"
                      style={{ color: item.done ? "var(--evoury-success)" : priorityColor(item.priority) }}
                    >
                      {item.done ? <CheckCircle2 className="w-[18px] h-[18px]" strokeWidth={1.8} /> : <Circle className="w-[18px] h-[18px]" strokeWidth={1.6} />}
                    </button>

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className={`text-[13px] ${item.done ? "line-through" : ""}`} style={{ color: "var(--evoury-text)" }}>
                        {item.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                        <span style={{ color: priorityColor(item.priority) }}>
                          {priorityLabel(item.priority)}
                        </span>
                        {item.dueDate && <span className="tabular-nums">{t.tasksDuePrefix} {item.dueDate}</span>}
                        {linkedAsset && (
                          <button
                            type="button"
                            onClick={() => {
                              selectAsset(linkedAsset.id, false);
                              setSection("library");
                            }}
                            className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                            style={{ color: "var(--evoury-accent)" }}
                          >
                            {linkedAsset.name} <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                        {linkedProj && (
                          <button
                            type="button"
                            onClick={() => setSidebarFilter({ type: "project", id: linkedProj.id })}
                            className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                          >
                            {linkedProj.name} <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteTask(item.id)}
                      aria-label={`${t.assistantDeleteChat} ${item.title}`}
                      className="p-1.5 rounded-md mac-hover-row cursor-pointer shrink-0"
                      style={{ color: "var(--evoury-text-dim)" }}
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <PaginationBar
        page={paged.page}
        totalPages={paged.totalPages}
        totalItems={paged.totalItems}
        pageSize={paged.pageSize}
        startIndex={paged.startIndex}
        endIndex={paged.endIndex}
        label={t.paginationTasks}
        onPageChange={setPage}
        onPageSizeChange={(size) => setPageSize("tasks", size)}
      />
    </div>
  );
}
