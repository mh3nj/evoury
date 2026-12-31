import type { ShortcutBinding } from "../types/evoury";

export const DEFAULT_SHORTCUTS: ShortcutBinding[] = [
  { id: "cmd_palette", action: "Open Command Palette", keys: "Ctrl+K", category: "Navigation" },
  { id: "focus_search", action: "Focus Archive Search", keys: "/", category: "Navigation" },
  { id: "open_library", action: "Go to Library", keys: "Ctrl+1", category: "Navigation" },
  { id: "open_assistant", action: "Go to AI Assistant", keys: "Ctrl+2", category: "Navigation" },
  { id: "open_notes", action: "Go to Notes", keys: "Ctrl+3", category: "Navigation" },
  { id: "open_tasks", action: "Go to Tasks", keys: "Ctrl+4", category: "Navigation" },
  { id: "open_kaelovun", action: "Open Kaelovun Pipeline", keys: "Ctrl+Shift+K", category: "Kaelovun" },
  { id: "open_engines", action: "Go to Engines", keys: "Ctrl+5", category: "Navigation" },
  { id: "open_tools", action: "Go to Tools", keys: "Ctrl+6", category: "Navigation" },
  { id: "open_settings", action: "Open Settings", keys: "Ctrl+,", category: "Navigation" },
  { id: "open_shortcuts", action: "Show Keyboard Shortcuts", keys: "Ctrl+/", category: "Navigation" },
  { id: "toggle_sidebar", action: "Toggle Sidebar", keys: "Ctrl+B", category: "Navigation" },
  { id: "toggle_inspector", action: "Toggle Inspector", keys: "Ctrl+I", category: "Navigation" },
  { id: "open_about", action: "About Evoury", keys: "Ctrl+Shift+I", category: "Navigation" },
  { id: "page_next", action: "Next Page", keys: "Shift+ArrowRight", category: "Navigation" },
  { id: "page_prev", action: "Previous Page", keys: "Shift+ArrowLeft", category: "Navigation" },
  { id: "quick_look", action: "Quick Preview / Viewer", keys: "Space", category: "Viewer" },
  { id: "open_archive", action: "Open Archive in Default App", keys: "Ctrl+O", category: "Viewer" },
  { id: "open_stack_archives", action: "Open All Stack Archives", keys: "Ctrl+Shift+O", category: "Viewer" },
  { id: "compare_versions", action: "Compare Stacked Versions", keys: "C", category: "Viewer" },
  { id: "slide_prev", action: "Previous Stack Slide", keys: "[", category: "Viewer" },
  { id: "slide_next", action: "Next Stack Slide", keys: "]", category: "Viewer" },
  { id: "toggle_favorite", action: "Toggle Favorite", keys: "F", category: "Curation" },
  { id: "trash_selected", action: "Move to Recycle Bin", keys: "Delete", category: "Curation" },
  { id: "undo", action: "Undo Last Action", keys: "Ctrl+Z", category: "Curation" },
  { id: "redo", action: "Redo Last Action", keys: "Ctrl+Y", category: "Curation" },
  { id: "redo_alt", action: "Redo (Alternate)", keys: "Ctrl+Shift+Z", category: "Curation" },
];

const KEY_ALIASES: Record<string, string> = {
  " ": "Space",
  spacebar: "Space",
  esc: "Escape",
  del: "Delete",
  return: "Enter",
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
  cmd: "Ctrl",
  meta: "Ctrl",
  control: "Ctrl",
  command: "Ctrl",
  option: "Alt",
};

export function normalizeKeyToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower];
  if (trimmed.length === 1) return trimmed.toUpperCase();
  return trimmed[0].toUpperCase() + trimmed.slice(1);
}

export function normalizeCombo(raw: string): string {
  const parts = raw
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  let hasMod = false;
  let hasShift = false;
  let hasAlt = false;
  let mainKey = "";

  for (const p of parts) {
    const lower = p.toLowerCase();
    if (lower === "ctrl" || lower === "cmd" || lower === "meta" || lower === "control" || lower === "command") {
      hasMod = true;
    } else if (lower === "shift") {
      hasShift = true;
    } else if (lower === "alt" || lower === "option") {
      hasAlt = true;
    } else {
      mainKey = normalizeKeyToken(p);
    }
  }

  const out: string[] = [];
  if (hasMod) out.push("Ctrl");
  if (hasAlt) out.push("Alt");
  if (hasShift) out.push("Shift");
  if (mainKey) out.push(mainKey);
  return out.join("+");
}

export function eventToCombo(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">): string | null {
  const raw = e.key;
  if (raw === "Control" || raw === "Shift" || raw === "Alt" || raw === "Meta") {
    return null;
  }
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(normalizeKeyToken(raw));
  return parts.join("+");
}

export function matchesShortcut(
  e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">,
  binding: string,
): boolean {
  const actual = eventToCombo(e);
  if (!actual || !binding) return false;
  const target = normalizeCombo(binding);
  if (actual === target) return true;
  // Support '?' typed via Shift+/ when binding is '?'
  if (target === "?" && e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) return true;
  return false;
}

export function formatComboParts(binding: string): string[] {
  if (!binding) return [];
  return normalizeCombo(binding)
    .split("+")
    .map((p) => {
      if (p === "Ctrl") return "Ctrl/⌘";
      if (p === "Shift") return "⇧";
      if (p === "Alt") return "Alt";
      if (p === "ArrowLeft") return "←";
      if (p === "ArrowRight") return "→";
      if (p === "ArrowUp") return "↑";
      if (p === "ArrowDown") return "↓";
      if (p === "Delete") return "Del";
      return p;
    });
}

export function findShortcutConflict(
  shortcuts: ShortcutBinding[],
  editingId: string,
  candidateCombo: string,
): ShortcutBinding | null {
  const norm = normalizeCombo(candidateCombo);
  if (!norm) return null;
  return (
    shortcuts.find((s) => s.id !== editingId && normalizeCombo(s.keys) === norm) ?? null
  );
}

export function mergeShortcutsWithDefaults(saved?: ShortcutBinding[]): ShortcutBinding[] {
  if (!saved || saved.length === 0) return DEFAULT_SHORTCUTS.map((s) => ({ ...s }));
  const byId = new Map(saved.map((s) => [s.id, s]));
  return DEFAULT_SHORTCUTS.map((def) => {
    const existing = byId.get(def.id);
    if (existing && existing.keys) {
      return { ...def, keys: normalizeCombo(existing.keys) };
    }
    return { ...def };
  });
}
