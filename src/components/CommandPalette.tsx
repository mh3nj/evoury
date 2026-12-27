import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Brain,
  CopyCheck,
  CornerDownLeft,
  FolderOpen,
  Info,
  LayoutGrid,
  ListTodo,
  MessageSquare,
  PackageCheck,
  Palette,
  Redo2,
  Search,
  Settings,
  ShieldCheck,
  StickyNote,
  Type,
  Undo2,
  Workflow,
} from "lucide-react";
import { getStrings } from "../lib/i18n";
import { formatComboParts } from "../lib/shortcuts";
import { useEvouryStore } from "../store/useEvouryStore";

interface CmdItem {
  id: string;
  group: "nav" | "engines" | "actions" | "search";
  label: string;
  hint?: string;
  keys?: string[];
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setSection,
    setActiveEngine,
    runIntegritySweep,
    runDryRunPlan,
    checkEngineHealth,
    toggleStackVersions,
    undo,
    redo,
    setSearchQuery,
    language,
    shortcuts,
    setAboutOpen,
  } = useEvouryStore();

  const t = getStrings(language);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);

  const keyFor = (id: string): string[] | undefined => {
    const found = shortcuts.find((s) => s.id === id);
    return found ? formatComboParts(found.keys) : undefined;
  };

  const commands = useMemo<CmdItem[]>(
    () => [
      { id: "n1", group: "nav", label: t.navLibrary, keys: keyFor("open_library"), icon: <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("library") },
      { id: "n2", group: "nav", label: t.navAssistant, keys: keyFor("open_assistant"), icon: <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("assistant") },
      { id: "n3", group: "nav", label: t.navNotes, keys: keyFor("open_notes"), icon: <StickyNote className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("notes") },
      { id: "n4", group: "nav", label: t.navTasks, keys: keyFor("open_tasks"), icon: <ListTodo className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("tasks") },
      { id: "n5", group: "nav", label: t.navKaelovun, keys: keyFor("open_kaelovun"), icon: <Workflow className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("kaelovun") },
      { id: "n6", group: "nav", label: t.toolDuplicates, hint: t.navTools, keys: keyFor("open_tools"), icon: <CopyCheck className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("duplicates") },
      { id: "n7", group: "nav", label: t.fontsTitle, hint: t.navTools, icon: <Type className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("fonts_licenses") },
      { id: "n8", group: "nav", label: t.toolAutomation, hint: t.navTools, icon: <Workflow className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("automation") },
      { id: "n9", group: "nav", label: t.navSettings, keys: keyFor("open_settings"), icon: <Settings className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setSection("settings") },
      { id: "n10", group: "nav", label: t.aboutEvoury, keys: keyFor("open_about"), icon: <Info className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setAboutOpen(true) },
      { id: "e1", group: "engines", label: "LookForge", hint: t.engineHintLookForge, icon: <Palette className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setActiveEngine("lookforge") },
      { id: "e2", group: "engines", label: "TypeVault", hint: t.engineHintTypeVault, icon: <Type className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setActiveEngine("typevault") },
      { id: "e3", group: "engines", label: "OrbitRender", hint: t.engineHintOrbitRender, icon: <Box className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setActiveEngine("orbitrender") },
      { id: "e4", group: "engines", label: "RightsGuard", hint: t.engineHintRightsGuard, icon: <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setActiveEngine("rightsguard") },
      { id: "e5", group: "engines", label: "ShipPack", hint: t.engineHintShipPack, icon: <PackageCheck className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setActiveEngine("shippack") },
      { id: "e6", group: "engines", label: "MindIndex", hint: t.engineHintMindIndex, icon: <Brain className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => setActiveEngine("mindindex") },
      { id: "a1", group: "actions", label: `${t.healthRunSweep} (--verify-only)`, icon: <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => { setSection("health"); void runIntegritySweep(); } },
      { id: "a2", group: "actions", label: `${t.kaelovunDryRun} (--plan)`, icon: <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => { setSection("kaelovun"); void runDryRunPlan(); } },
      { id: "a3", group: "actions", label: t.kaelovunHealth, icon: <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => { setSection("kaelovun"); void checkEngineHealth(); } },
      { id: "a4", group: "actions", label: t.stacks, icon: <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => toggleStackVersions() },
      { id: "a5", group: "actions", label: t.undo, keys: keyFor("undo"), icon: <Undo2 className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => undo() },
      { id: "a6", group: "actions", label: t.redo, keys: keyFor("redo"), icon: <Redo2 className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => redo() },
      { id: "s1", group: "search", label: "Roboto.ttf", icon: <Search className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => { setSection("library"); setSearchQuery("Roboto.ttf"); } },
      { id: "s2", group: "search", label: 'tag:"Missing License"', icon: <Search className="w-3.5 h-3.5" strokeWidth={1.6} />, run: () => { setSection("library"); setSearchQuery('tag:"Missing License"'); } },
    ],
    [t, shortcuts, setSection, setActiveEngine, runIntegritySweep, runDryRunPlan, checkEngineHealth, toggleStackVersions, undo, redo, setSearchQuery, setAboutOpen],
  );

  const groupLabels: Record<CmdItem["group"], string> = {
    nav: t.cmdGroupNav,
    engines: t.cmdGroupEngines,
    actions: t.cmdGroupActions,
    search: t.cmdGroupSearch,
  };

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return commands.filter(
      (c) =>
        !term ||
        c.label.toLowerCase().includes(term) ||
        (c.hint ?? "").toLowerCase().includes(term) ||
        groupLabels[c.group].toLowerCase().includes(term),
    );
  }, [commands, q, groupLabels]);

  useEffect(() => {
    setCursor(0);
  }, [q, commandPaletteOpen]);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setCommandPaletteOpen(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setCursor((c) => (filtered.length ? (c + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setCursor((c) => (filtered.length ? (c - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[cursor]) {
        e.preventDefault();
        filtered[cursor].run();
        setCommandPaletteOpen(false);
        setQ("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandPaletteOpen, filtered, cursor, setCommandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  let flatIndex = 0;
  const groups = (["nav", "engines", "actions", "search"] as const)
    .map((id) => ({ id, name: groupLabels[id], items: filtered.filter((c) => c.group === id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] p-4"
      style={{ background: "rgba(0, 0, 0, 0.28)", backdropFilter: "blur(4px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={t.commandPaletteTitle}
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="mac-popover mac-animate-sheet w-full max-w-[580px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-4 h-12"
          style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: "var(--evoury-text-dim)" }} strokeWidth={1.75} />
          <input
            type="text"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.cmdPlaceholder}
            aria-label={t.cmdPlaceholder}
            className="flex-1 bg-transparent outline-none text-[15px] tracking-tight"
            style={{ color: "var(--evoury-text)" }}
          />
          <kbd className="mac-kbd">Esc</kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2 space-y-2.5">
          {groups.length === 0 ? (
            <div className="py-10 text-center text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.cmdEmpty}
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.id} className="space-y-0.5">
                <div
                  className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--evoury-text-dim)" }}
                >
                  {g.name}
                </div>
                {g.items.map((cmd) => {
                  const idx = flatIndex++;
                  const selected = idx === cursor;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setCursor(idx)}
                      onClick={() => {
                        cmd.run();
                        setCommandPaletteOpen(false);
                        setQ("");
                      }}
                      className="w-full px-2.5 h-9 rounded-md flex items-center justify-between gap-3 text-start text-[13px] cursor-pointer transition-colors"
                      style={{
                        background: selected ? "var(--evoury-accent)" : "transparent",
                        color: selected ? "var(--evoury-accent-fg)" : "var(--evoury-text)",
                      }}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span style={{ opacity: selected ? 1 : 0.72 }}>{cmd.icon}</span>
                        <span className="truncate font-medium">{cmd.label}</span>
                        {cmd.hint && (
                          <span
                            className="text-[11px] truncate"
                            style={{ color: selected ? "var(--evoury-accent-fg)" : "var(--evoury-text-dim)", opacity: selected ? 0.8 : 1 }}
                          >
                            {cmd.hint}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {cmd.keys ? (
                          cmd.keys.map((k, ki) => (
                            <kbd
                              key={`${k}-${ki}`}
                              className="mac-kbd"
                              style={selected ? { background: "rgba(255,255,255,0.22)", borderColor: "rgba(255,255,255,0.3)", color: "var(--evoury-accent-fg)" } : undefined}
                            >
                              {k}
                            </kbd>
                          ))
                        ) : selected ? (
                          <CornerDownLeft className="w-3.5 h-3.5 opacity-80" />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
