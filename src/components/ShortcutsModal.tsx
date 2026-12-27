import { useEffect } from "react";
import { X } from "lucide-react";
import { getShortcutActionLabel, getShortcutCategoryLabel, getStrings } from "../lib/i18n";
import { formatComboParts } from "../lib/shortcuts";
import { useEvouryStore } from "../store/useEvouryStore";

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const language = useEvouryStore((s) => s.language);
  const shortcuts = useEvouryStore((s) => s.shortcuts);
  const t = getStrings(language);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const groups = ["Navigation", "Viewer", "Curation", "Kaelovun"]
    .map((cat) => ({
      title: getShortcutCategoryLabel(cat, t),
      items: shortcuts.filter((s) => s.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0, 0, 0, 0.36)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={t.shortcutsTitle}
      onClick={onClose}
    >
      <div
        className="mac-popover mac-animate-sheet w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-3.5 flex items-center justify-between"
          style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
        >
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight" style={{ color: "var(--evoury-text)" }}>
              {t.shortcutsTitle}
            </h2>
            <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.shortcutCustomHint}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.shortcutDismiss}
            className="w-6 h-6 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
            style={{ color: "var(--evoury-text-dim)" }}
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <div
                className="text-[11px] font-semibold uppercase tracking-wide px-1"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                {group.title}
              </div>
              <div
                className="rounded-lg overflow-hidden"
                style={{
                  background: "color-mix(in srgb, var(--evoury-bg) 55%, transparent)",
                  boxShadow: "var(--mac-edge-ring)",
                }}
              >
                {group.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="px-3 py-2 flex items-center justify-between gap-4 text-[12px]"
                    style={{
                      borderTop: idx > 0 ? "0.5px solid var(--mac-hairline)" : undefined,
                      color: "var(--evoury-text)",
                    }}
                  >
                    <span>{getShortcutActionLabel(item.id, item.action, t)}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {formatComboParts(item.keys).map((k, kIdx) => (
                        <kbd key={`${item.id}-${kIdx}`} className="mac-kbd">{k}</kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
