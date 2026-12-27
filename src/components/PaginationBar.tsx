import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { getStrings } from "../lib/i18n";
import { PAGE_SIZE_OPTIONS, clampPage } from "../lib/pagination";
import { useEvouryStore } from "../store/useEvouryStore";

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
  label?: string;
  sizeOptions?: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  enableKeyboard?: boolean;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  startIndex,
  endIndex,
  label,
  sizeOptions = PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
  enableKeyboard = true,
}: PaginationBarProps) {
  const language = useEvouryStore((s) => s.language);
  const t = getStrings(language);
  const resolvedLabel = label ?? t.paginationAssets;
  const [draft, setDraft] = useState(String(page));

  useEffect(() => {
    setDraft(String(page));
  }, [page]);

  useEffect(() => {
    if (!enableKeyboard) return;
    const onPageEvent = (ev: Event) => {
      const delta = (ev as CustomEvent<{ delta: number }>).detail?.delta ?? 0;
      if (!delta) return;
      onPageChange(clampPage(page + delta, totalPages));
    };
    window.addEventListener("evoury:page-step", onPageEvent);
    return () => window.removeEventListener("evoury:page-step", onPageEvent);
  }, [enableKeyboard, page, totalPages, onPageChange]);

  const commitDraft = () => {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(page));
      return;
    }
    const next = clampPage(parsed, totalPages);
    setDraft(String(next));
    if (next !== page) onPageChange(next);
  };

  if (totalItems === 0) return null;

  return (
    <nav
      aria-label={`${t.paginationPage} ${resolvedLabel}`}
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-[11.5px] shrink-0"
      style={{
        borderTop: "0.5px solid var(--mac-hairline)",
        background: "var(--evoury-bg)",
        color: "var(--evoury-text-dim)",
      }}
    >
      <div className="flex items-center gap-3 flex-wrap">
        <span className="tabular-nums">
          {startIndex}-{endIndex} {t.paginationOf} {totalItems} {resolvedLabel}
        </span>
        <label className="inline-flex items-center gap-1.5">
          <span>{t.paginationPerPage}</span>
          <select
            aria-label={`${t.paginationPerPage} ${resolvedLabel}`}
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="mac-input h-6 px-1.5 text-[11px] tabular-nums cursor-pointer"
          >
            {sizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          aria-label={t.paginationFirst}
          title={t.paginationFirst}
          className="mac-btn h-6 w-6 px-0 disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <ChevronsLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label={t.paginationPrev}
          title={`${t.paginationPrev} (Shift+Left)`}
          className="mac-btn h-6 w-6 px-0 disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitDraft();
          }}
          className="inline-flex items-center gap-1.5 px-1.5"
        >
          <span>{t.paginationPage}</span>
          <input
            type="text"
            inputMode="numeric"
            aria-label={t.paginationPage}
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, ""))}
            onBlur={commitDraft}
            className="mac-input h-6 w-11 text-center text-[11px] tabular-nums px-1"
          />
          <span className="tabular-nums">{t.paginationOf} {totalPages}</span>
        </form>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label={t.paginationNext}
          title={`${t.paginationNext} (Shift+Right)`}
          className="mac-btn h-6 w-6 px-0 disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          aria-label={t.paginationLast}
          title={t.paginationLast}
          className="mac-btn h-6 w-6 px-0 disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <ChevronsRight className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>
      </div>
    </nav>
  );
}
