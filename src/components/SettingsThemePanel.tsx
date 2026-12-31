import { useEffect, useState } from "react";
import {
  Download,
  FolderOpen,
  FolderPlus,
  Globe,
  Info,
  Keyboard,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { BUILTIN_THEMES } from "../data/themes";
import { SUPPORTED_LANGUAGES, getShortcutActionLabel, getShortcutCategoryLabel, getStrings, isRtlLanguage } from "../lib/i18n";
import { eventToCombo, findShortcutConflict, formatComboParts } from "../lib/shortcuts";
import { desktopCommands, isTauriDesktop } from "../lib/tauri-bridge";
import { EVOURY_VERSION_TAG } from "../lib/version";
import { useEvouryStore } from "../store/useEvouryStore";
import type { LibraryRoot, UnifiedArchivePrefs } from "../types/evoury";

function ArchiveNumberField({
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  return (
    <label className="min-w-0 space-y-1">
      <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
        {label}
      </span>
      <input
        type="number"
        min={min}
        max={max}
        step={step ?? 1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const parsed = Number(draft);
          if (!Number.isFinite(parsed)) {
            setDraft(String(value));
            return;
          }
          onCommit(parsed);
          setDraft(String(Math.min(max, Math.max(min, parsed))));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="mac-input w-full min-w-0 px-2 tabular-nums"
      />
    </label>
  );
}

function ArchiveTextField({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);
  return (
    <label className="min-w-0 space-y-1">
      <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
        {label}
      </span>
      <input
        type="text"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== value) onCommit(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="mac-input w-full min-w-0 px-2"
      />
    </label>
  );
}

export function SettingsThemePanel() {
  const {
    themeId,
    language,
    customThemes,
    roots,
    assets,
    archivePrefs,
    shortcuts,
    startupSettings,
    autoExtractPalettes,
    paletteExtracting,
    setTheme,
    setLanguage,
    setAboutOpen,
    setAutoExtractPalettes,
    extractPalettes,
    updateArchivePrefs,
    resetArchivePrefs,
    updateStartupSettings,
    updateShortcut,
    resetShortcuts,
    addLibraryRoot,
    updateLibraryRoot,
    removeLibraryRoot,
    scanLibraryRoot,
    resetWorkspace,
    showToast,
  } = useEvouryStore();

  const t = getStrings(language);
  const [modeFilter, setModeFilter] = useState<"all" | "dark" | "light">("all");
  const [rootName, setRootName] = useState("");
  const [rootPath, setRootPath] = useState("");
  const [editingRootId, setEditingRootId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPath, setEditPath] = useState("");
  const [scanningRoot, setScanningRoot] = useState<string | "all" | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingShortcutId, setEditingShortcutId] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!editingShortcutId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setEditingShortcutId(null);
        setConflictMsg(null);
        return;
      }
      const combo = eventToCombo(e);
      if (!combo) return;
      const conflict = findShortcutConflict(shortcuts, editingShortcutId, combo);
      if (conflict) {
        setConflictMsg(`${t.shortcutsConflictPrefix} "${getShortcutActionLabel(conflict.id, conflict.action, t)}" (${combo})`);
        return;
      }
      setConflictMsg(null);
      updateShortcut(editingShortcutId, combo);
      setEditingShortcutId(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [editingShortcutId, shortcuts, updateShortcut, t.shortcutsConflictPrefix]);

  const allThemes = [...customThemes, ...BUILTIN_THEMES].filter(
    (th) => modeFilter === "all" || th.mode === modeFilter,
  );
  const activeTheme = [...customThemes, ...BUILTIN_THEMES].find((th) => th.id === themeId);
  const startupOptions = [
    { key: "runAtStartup" as const, label: t.startupRunAtStartup },
    { key: "runAtStartupInTray" as const, label: t.startupRunAtStartupInTray },
    { key: "closeToTray" as const, label: t.startupCloseToTray },
  ];
  const desktopRuntime = isTauriDesktop();

  const formatScanDate = (iso: string) => {
    if (!iso) return t.libraryNeverScanned;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return t.libraryNeverScanned;
    const locale = language === "fa" ? "fa-IR" : language === "de" ? "de-DE" : "en-US";
    return `${t.libraryLastScanned} ${date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}`;
  };

  const browseFolder = async (apply: (path: string) => void) => {
    if (!desktopRuntime) return;
    try {
      const picked = await desktopCommands.pickLibraryFolder(t.libraryPickFolderTitle);
      if (picked) apply(picked);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    }
  };

  const startEdit = (root: LibraryRoot) => {
    setEditingRootId(root.id);
    setEditName(root.name);
    setEditPath(root.path);
    setConfirmDeleteId(null);
  };

  const saveEdit = async () => {
    if (!editingRootId) return;
    const ok = await updateLibraryRoot(editingRootId, editName, editPath);
    if (ok) setEditingRootId(null);
  };

  const handleScan = async (rootId: string) => {
    if (scanningRoot !== null) return;
    setScanningRoot(rootId);
    setConfirmDeleteId(null);
    try {
      await scanLibraryRoot(rootId);
    } finally {
      setScanningRoot(null);
    }
  };

  const handleScanAll = async () => {
    if (scanningRoot !== null || roots.length === 0) return;
    setScanningRoot("all");
    setConfirmDeleteId(null);
    try {
      for (const root of roots) {
        await scanLibraryRoot(root.id);
      }
    } finally {
      setScanningRoot(null);
    }
  };

  const handleAddRoot = async () => {
    const addedId = await addLibraryRoot(rootName, rootPath);
    if (!addedId) return;
    setRootName("");
    setRootPath("");
    if (desktopRuntime) await handleScan(addedId);
  };

  const handleRemoveRoot = async (rootId: string) => {
    const ok = await removeLibraryRoot(rootId);
    if (!ok) return;
    setConfirmDeleteId(null);
    if (editingRootId === rootId) setEditingRootId(null);
  };

  const exportSyncedConfig = () => {
    const payload = {
      schema: 1,
      synced_from: "Evoury",
      version: EVOURY_VERSION_TAG,
      language,
      theme_id: themeId,
      theme_name: activeTheme?.name ?? themeId,
      kaelovun_profile: archivePrefs,
      assetScope: [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "evoury-kaelovun-sync.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    showToast(t.toastSettingsExported, "success");
  };

  return (
    <div className="h-full overflow-y-auto px-8 py-6" style={{ background: "var(--evoury-bg)" }}>
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-0.5">
            <h1 className="font-display text-[26px] leading-[32px] font-bold tracking-tight" style={{ color: "var(--evoury-text)" }}>
              {t.settingsTitle}
            </h1>
            <p className="text-[12px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.settingsSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => setAboutOpen(true)} className="mac-btn">
              <Info className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.aboutEvoury}
            </button>
            <button type="button" onClick={exportSyncedConfig} className="mac-btn">
              <Download className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.exportJson}
            </button>
            <button type="button" onClick={() => void resetWorkspace()} className="mac-btn" style={{ color: "var(--evoury-text-dim)" }}>
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.resetWorkspace}
            </button>
          </div>
        </div>

        {/* Language Switch (English / Farsi RTL / German) */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
            {t.languageHeading}
          </h2>
          <div className="mac-card p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <Globe className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
              <div className="space-y-0.5">
                <p className="text-[12px]" style={{ color: "var(--evoury-text)" }}>
                  {t.languageHint}
                </p>
                <p className="text-[11px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.directionLabel}: {isRtlLanguage(language) ? "RTL" : "LTR"}
                </p>
              </div>
            </div>
            <div className="mac-segmented shrink-0" role="radiogroup" aria-label={t.languageHeading}>
              {SUPPORTED_LANGUAGES.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-active={active}
                    data-lang={opt.code}
                    onClick={() => setLanguage(opt.code)}
                    className="mac-segmented-item"
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Startup & System Tray */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
            {t.startupHeading}
          </h2>
          <div className="mac-card overflow-hidden text-[12px]">
            {startupOptions.map((opt, i) => {
              const active = startupSettings[opt.key];
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => void updateStartupSettings({ [opt.key]: !active })}
                  className="w-full px-4 py-3 flex items-center justify-between gap-4 text-start cursor-pointer mac-hover-row"
                  style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                >
                  <span className="font-medium" style={{ color: "var(--evoury-text)" }}>
                    {opt.label}
                  </span>
                  <span
                    aria-hidden
                    className="relative w-8 h-[18px] rounded-full transition-colors shrink-0"
                    style={{
                      background: active ? "var(--evoury-accent)" : "var(--mac-segment-track)",
                      boxShadow: "inset 0 0 0 0.5px var(--mac-hairline)",
                    }}
                  >
                    <span
                      className="absolute top-[2px] w-[14px] h-[14px] rounded-full transition-all"
                      style={{
                        left: active ? 16 : 2,
                        background: "#fff",
                        boxShadow: "0 1px 2px rgba(0,0,0,0.25)",
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
            {t.startupHint}
          </p>
          {!desktopRuntime && (
            <p className="text-[11px]" style={{ color: "var(--evoury-warning)" }}>
              {t.startupDesktopOnly}
            </p>
          )}
        </section>

        {/* Native macOS Appearance Quick Cards */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
            {t.appearanceHeading}
          </h2>
          <div className="grid grid-cols-2 max-w-md gap-3">
            {[
              { id: "macos-light", label: t.macosLight, bg: "#FFFFFF", side: "#EFEFF1", accent: "#007AFF" },
              { id: "macos-dark", label: t.macosDark, bg: "#1E1E1E", side: "#262628", accent: "#0A84FF" },
            ].map((ap) => {
              const active = themeId === ap.id;
              return (
                <button
                  key={ap.id}
                  type="button"
                  onClick={() => setTheme(ap.id)}
                  className="text-start space-y-2 cursor-pointer group"
                >
                  <div
                    className="h-16 rounded-lg overflow-hidden flex transition-transform group-hover:scale-[1.01]"
                    style={{
                      background: ap.bg,
                      boxShadow: active
                        ? `0 0 0 1.5px var(--mac-select-ring), var(--mac-shadow-md)`
                        : "var(--mac-shadow-sm)",
                    }}
                  >
                    <div className="w-1/3 h-full p-2 flex flex-col gap-1.5" style={{ background: ap.side }}>
                      <div className="h-1.5 w-3/4 rounded-full" style={{ background: ap.accent, opacity: 0.7 }} />
                      <div className="h-1.5 w-1/2 rounded-full" style={{ background: ap.accent, opacity: 0.25 }} />
                    </div>
                    <div className="flex-1 p-2 flex items-end justify-end">
                      <div className="h-2 w-8 rounded-full" style={{ background: ap.accent }} />
                    </div>
                  </div>
                  <div className="text-[12px] font-medium text-center" style={{ color: active ? "var(--evoury-accent)" : "var(--evoury-text)" }}>
                    {ap.label}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* All Color Themes */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.colorThemesHeading} ({allThemes.length})
            </h2>
            <div className="mac-segmented">
              {(["all", "dark", "light"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-active={modeFilter === m}
                  onClick={() => setModeFilter(m)}
                  className="mac-segmented-item"
                >
                  {m === "all" ? t.filterAll : m === "dark" ? t.filterDark : t.filterLight}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {allThemes.map((th) => {
              const active = th.id === themeId;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setTheme(th.id)}
                  className="rounded-lg p-2.5 text-start transition-transform hover:scale-[1.01] cursor-pointer"
                  style={{
                    background: th.colors.bg,
                    boxShadow: active
                      ? `0 0 0 1.5px var(--mac-select-ring), var(--mac-shadow-md)`
                      : "var(--mac-shadow-sm)",
                  }}
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: th.colors.accent }} />
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: th.colors.accent2 }} />
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: th.colors.surface, boxShadow: "inset 0 0 0 0.5px rgba(128,128,128,0.4)" }} />
                  </div>
                  <div className="text-[12px] font-medium truncate" style={{ color: th.colors.text }}>
                    {th.family}
                  </div>
                  <div className="text-[10px]" style={{ color: th.colors.text_dim }}>
                    {th.mode === "dark" ? t.filterDark : t.filterLight}{active ? ` · ${t.activeLabel}` : ""}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Visual Indexing & Color Palette Extraction */}
        <section className="space-y-3">
          <div className="space-y-0.5">
            <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
              {t.paletteIndexHeading}
            </h2>
            <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
              {t.paletteIndexHint}
            </p>
          </div>
          <div className="mac-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-start gap-2.5 cursor-pointer max-w-2xl">
              <input
                type="checkbox"
                checked={autoExtractPalettes}
                onChange={(e) => {
                  setAutoExtractPalettes(e.target.checked);
                  if (e.target.checked) void extractPalettes(undefined, { silent: true });
                }}
                className="mt-0.5"
              />
              <span className="space-y-0.5">
                <span className="block text-[12px] font-medium" style={{ color: "var(--evoury-text)" }}>
                  {t.extractAllPalettesAutomatically}
                </span>
                <span className="block text-[11px] leading-relaxed" style={{ color: "var(--evoury-text-dim)" }}>
                  {t.extractAllPalettesAutomaticallyHint}
                </span>
              </span>
            </label>
            <button
              type="button"
              onClick={() => void extractPalettes()}
              disabled={paletteExtracting}
              className="mac-btn disabled:opacity-50 shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${paletteExtracting ? "animate-spin" : ""}`}
                strokeWidth={1.6}
              />
              {paletteExtracting ? t.paletteExtracting : t.extractAllPalettesNow}
            </button>
          </div>
        </section>

        {/* Grouped Library Scope Settings */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-[13px] font-semibold" style={{ color: "var(--evoury-text)" }}>
                {t.libraryFoldersHeading}
              </h2>
              <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.libraryScanHint}
              </p>
            </div>
            {desktopRuntime && roots.length > 0 && (
              <button
                type="button"
                onClick={() => void handleScanAll()}
                disabled={scanningRoot !== null}
                className="mac-btn disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${scanningRoot === "all" ? "animate-spin" : ""}`}
                  strokeWidth={1.6}
                />
                {scanningRoot === "all" ? t.libraryScanning : t.libraryScanAll}
              </button>
            )}
          </div>

          <div className="mac-card overflow-hidden text-[12px]">
            {roots.length === 0 ? (
              <div className="px-4 py-5 text-center text-[11.5px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.libraryNoFolders}
              </div>
            ) : (
              roots.map((r, i) => {
                const isEditing = editingRootId === r.id;
                const isConfirming = confirmDeleteId === r.id;
                const isScanning = scanningRoot === r.id || scanningRoot === "all";
                const count = assets.filter((a) => a.rootId === r.id && !a.trashed).length;
                return (
                  <div
                    key={r.id}
                    className="px-4 py-3"
                    style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") void saveEdit(); }}
                            placeholder={t.libraryLabelPlaceholder}
                            aria-label={t.libraryLabelPlaceholder}
                            className="mac-input px-3 h-8"
                          />
                          <input
                            type="text"
                            value={editPath}
                            onChange={(e) => setEditPath(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") void saveEdit(); }}
                            placeholder={t.libraryPathPlaceholder}
                            aria-label={t.libraryPathPlaceholder}
                            className="mac-input px-3 h-8 flex-1 min-w-[16rem] font-mono text-[11px]"
                          />
                          {desktopRuntime && (
                            <button
                              type="button"
                              onClick={() => void browseFolder(setEditPath)}
                              className="mac-btn h-8"
                            >
                              <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.libraryBrowse}
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void saveEdit()}
                            disabled={!editName.trim() || !editPath.trim()}
                            className="mac-btn h-8 disabled:opacity-50"
                            style={{ color: "var(--evoury-accent)" }}
                          >
                            <Save className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.librarySave}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRootId(null)}
                            className="mac-btn h-8"
                            style={{ color: "var(--evoury-text-dim)" }}
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.libraryCancel}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="font-medium truncate" style={{ color: "var(--evoury-text)" }}>{r.name}</div>
                            <span className="text-[10.5px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                              {count} {t.paginationAssets}
                            </span>
                            <span className="text-[10.5px]" style={{ color: "var(--evoury-success)" }}>{t.allowedLabel}</span>
                          </div>
                          <div className="font-mono text-[11px] mt-0.5 break-all" style={{ color: "var(--evoury-text-dim)" }}>{r.path}</div>
                          <div className="text-[10.5px] mt-0.5" style={{ color: "var(--evoury-text-dim)" }}>
                            {formatScanDate(r.lastScanAt)}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isConfirming ? (
                            <>
                              <span className="text-[11px]" style={{ color: "var(--evoury-error)" }}>
                                {t.libraryDeleteConfirm}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleRemoveRoot(r.id)}
                                className="mac-btn h-7 px-2 text-[11px]"
                                style={{ color: "var(--evoury-error)" }}
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.libraryDelete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="mac-btn h-7 px-2 text-[11px]"
                              >
                                {t.libraryCancel}
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleScan(r.id)}
                                disabled={scanningRoot !== null}
                                className="mac-btn h-7 px-2 text-[11px] disabled:opacity-50"
                                aria-label={`${t.libraryScan}: ${r.name}`}
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`}
                                  strokeWidth={1.6}
                                />
                                {isScanning ? t.libraryScanning : t.libraryScan}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(r)}
                                disabled={scanningRoot !== null}
                                className="mac-btn h-7 px-2 text-[11px] disabled:opacity-50"
                                aria-label={`${t.libraryEdit}: ${r.name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.libraryEdit}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(r.id);
                                  setEditingRootId(null);
                                }}
                                disabled={scanningRoot !== null}
                                className="mac-btn h-7 px-2 text-[11px] disabled:opacity-50"
                                style={{ color: "var(--evoury-error)" }}
                                aria-label={`${t.libraryDelete}: ${r.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.libraryDelete}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={rootName}
              onChange={(e) => setRootName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void handleAddRoot(); }}
              placeholder={t.libraryLabelPlaceholder}
              aria-label={t.libraryLabelPlaceholder}
              className="mac-input px-3"
            />
            <input
              type="text"
              value={rootPath}
              onChange={(e) => setRootPath(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void handleAddRoot(); }}
              placeholder={t.libraryPathPlaceholder}
              aria-label={t.libraryPathPlaceholder}
              className="mac-input px-3 w-64"
            />
            {desktopRuntime && (
              <button
                type="button"
                onClick={() => void browseFolder(setRootPath)}
                className="mac-btn"
              >
                <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.libraryBrowse}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleAddRoot()}
              disabled={!rootName.trim() || !rootPath.trim()}
              className="mac-btn disabled:opacity-50"
            >
              <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.addLibrary}
            </button>
          </div>

          <div className="mac-card p-4 space-y-3 text-[12px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <Shield className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
                <div className="space-y-1 min-w-0">
                  <div className="font-medium" style={{ color: "var(--evoury-text)" }}>
                    {t.desktopSidecarHeading}
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                    {t.desktopSidecarDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void resetArchivePrefs()}
                className="mac-btn h-7 px-2.5 text-[11px] shrink-0"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.6} /> {t.kaelovunSettingsReset}
              </button>
            </div>

            <div
              className="text-[11px] font-medium pt-2"
              style={{ borderTop: "0.5px solid var(--mac-hairline)", color: "var(--evoury-text-dim)" }}
            >
              {t.kaelovunSettingsBasic}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunEngine}</span>
                <select
                  value={archivePrefs.engine}
                  onChange={(e) => updateArchivePrefs({ engine: e.target.value as UnifiedArchivePrefs["engine"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="adobe">{t.kaelovunEngineAdobe}</option>
                  <option value="affinity">{t.kaelovunEngineAffinity}</option>
                </select>
              </label>
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunTargetFormat}</span>
                <select
                  value={archivePrefs.format}
                  onChange={(e) => updateArchivePrefs({ format: e.target.value as UnifiedArchivePrefs["format"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="smallest">{t.dupsSmallest}</option>
                  <option value="7z">7z</option>
                  <option value="rar">RAR</option>
                  <option value="zip">ZIP</option>
                </select>
              </label>
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunCompression}</span>
                <select
                  value={archivePrefs.level}
                  onChange={(e) => updateArchivePrefs({ level: e.target.value as UnifiedArchivePrefs["level"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="best">{t.kaelovunLevelBest}</option>
                  <option value="normal">{t.kaelovunLevelNormal}</option>
                  <option value="fast">{t.kaelovunLevelFast}</option>
                </select>
              </label>
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunVerification}</span>
                <select
                  value={archivePrefs.verify}
                  onChange={(e) => updateArchivePrefs({ verify: e.target.value as UnifiedArchivePrefs["verify"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="paranoid">{t.kaelovunVerifyParanoid}</option>
                  <option value="standard">{t.kaelovunVerifyStandard}</option>
                </select>
              </label>
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunAfterConvert}</span>
                <select
                  value={archivePrefs.afterConvert}
                  onChange={(e) => updateArchivePrefs({ afterConvert: e.target.value as UnifiedArchivePrefs["afterConvert"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="keep">{t.kaelovunAfterKeep}</option>
                  <option value="recycle">{t.kaelovunAfterRecycle}</option>
                </select>
              </label>
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunNamingMode}</span>
                <select
                  value={archivePrefs.namingMode}
                  onChange={(e) => updateArchivePrefs({ namingMode: e.target.value as UnifiedArchivePrefs["namingMode"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="manual">{t.kaelovunNamingManual}</option>
                  <option value="automation">{t.kaelovunNamingAutomation}</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
              {(
                [
                  ["writeSidecar", t.kaelovunWriteSidecar],
                  ["interactiveNaming", t.kaelovunInteractiveNaming],
                  ["autoWatchInbox", t.kaelovunAutoWatch],
                  ["exportPreviews", t.kaelovunExportPreviews],
                  ["storePrecompressed", t.kaelovunStorePrecompressed],
                  ["test", t.kaelovunTestArchive],
                  ["keepOriginalOnConvert", t.kaelovunKeepOriginal],
                  ["noCleanup", t.kaelovunNoCleanup],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer" style={{ color: "var(--evoury-text)" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(archivePrefs[key])}
                    onChange={(e) => updateArchivePrefs({ [key]: e.target.checked } as Partial<UnifiedArchivePrefs>)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div
              className="text-[11px] font-medium pt-2"
              style={{ borderTop: "0.5px solid var(--mac-hairline)", color: "var(--evoury-text-dim)" }}
            >
              {t.kaelovunSettingsAdvanced}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="min-w-0 space-y-1">
                <span className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{t.kaelovunSolid}</span>
                <select
                  value={archivePrefs.solid}
                  onChange={(e) => updateArchivePrefs({ solid: e.target.value as UnifiedArchivePrefs["solid"] })}
                  className="mac-input w-full min-w-0 px-2"
                >
                  <option value="solid">{t.kaelovunSolidSolid}</option>
                  <option value="type">{t.kaelovunSolidType}</option>
                  <option value="off">{t.kaelovunSolidOff}</option>
                </select>
              </label>
              <ArchiveNumberField
                label={t.kaelovunDictMb}
                value={archivePrefs.dictMb}
                min={1}
                max={1024}
                onCommit={(dictMb) => updateArchivePrefs({ dictMb })}
              />
              <ArchiveNumberField
                label={t.kaelovunRecoveryPct}
                value={archivePrefs.recoveryPct}
                min={0}
                max={10}
                onCommit={(recoveryPct) => updateArchivePrefs({ recoveryPct })}
              />
              <ArchiveNumberField
                label={t.kaelovunThreads}
                value={archivePrefs.threads}
                min={0}
                max={64}
                onCommit={(threads) => updateArchivePrefs({ threads })}
              />
              <ArchiveNumberField
                label={t.kaelovunMaxExtractGb}
                value={archivePrefs.maxExtractGb}
                min={0.01}
                max={100000}
                step={0.1}
                onCommit={(maxExtractGb) => updateArchivePrefs({ maxExtractGb })}
              />
              <ArchiveNumberField
                label={t.kaelovunMaxRatio}
                value={archivePrefs.maxRatio}
                min={2}
                max={1000000}
                onCommit={(maxRatio) => updateArchivePrefs({ maxRatio })}
              />
              <ArchiveNumberField
                label={t.kaelovunRatioFloorMb}
                value={archivePrefs.ratioFloorMb}
                min={1}
                max={1000000}
                onCommit={(ratioFloorMb) => updateArchivePrefs({ ratioFloorMb })}
              />
              <ArchiveNumberField
                label={t.kaelovunMaxFiles}
                value={archivePrefs.maxFiles}
                min={1}
                max={100000000}
                onCommit={(maxFiles) => updateArchivePrefs({ maxFiles })}
              />
              <ArchiveTextField
                label={t.kaelovunSevenzipPath}
                value={archivePrefs.sevenzipPath}
                placeholder={t.kaelovunSevenzipPlaceholder}
                onCommit={(sevenzipPath) => updateArchivePrefs({ sevenzipPath })}
              />
              <ArchiveTextField
                label={t.kaelovunWorkspacePath}
                value={archivePrefs.workspacePath}
                placeholder={t.kaelovunWorkspacePlaceholder}
                onCommit={(workspacePath) => updateArchivePrefs({ workspacePath })}
              />
            </div>
          </div>
        </section>

        {/* Customizable Keyboard Shortcuts Editor */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-[13px] font-semibold flex items-center gap-2" style={{ color: "var(--evoury-text)" }}>
                <Keyboard className="w-4 h-4" style={{ color: "var(--evoury-accent)" }} strokeWidth={1.6} />
                {t.shortcutsEditorHeading}
              </h2>
              <p className="text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                {t.shortcutsEditorHint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetShortcuts();
                setEditingShortcutId(null);
                setConflictMsg(null);
              }}
              className="mac-btn"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} /> {t.shortcutsResetDefaults}
            </button>
          </div>

          {conflictMsg && (
            <div
              role="alert"
              className="rounded-lg px-3.5 py-2 text-[12px]"
              style={{
                background: "color-mix(in srgb, var(--evoury-error) 12%, transparent)",
                color: "var(--evoury-error)",
                boxShadow: "inset 0 0 0 0.5px var(--evoury-error)",
              }}
            >
              {conflictMsg}
            </div>
          )}

          <div className="mac-card overflow-hidden text-[12px]">
            {shortcuts.map((sc, i) => {
              const isRecording = editingShortcutId === sc.id;
              return (
                <div
                  key={sc.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-4"
                  style={{ borderTop: i > 0 ? "0.5px solid var(--mac-hairline)" : undefined }}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate" style={{ color: "var(--evoury-text)" }}>
                      {getShortcutActionLabel(sc.id, sc.action, t)}
                    </div>
                    <div className="text-[10.5px]" style={{ color: "var(--evoury-text-dim)" }}>
                      {getShortcutCategoryLabel(sc.category, t)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setConflictMsg(null);
                      setEditingShortcutId(isRecording ? null : sc.id);
                    }}
                    title={t.shortcutsClickToRebind}
                    className="mac-btn h-7 px-2.5 shrink-0 font-mono text-[11px]"
                    style={
                      isRecording
                        ? {
                            background: "var(--evoury-accent)",
                            color: "var(--evoury-accent-fg)",
                            borderColor: "var(--evoury-accent)",
                          }
                        : undefined
                    }
                  >
                    {isRecording ? (
                      t.shortcutsRecording
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        {formatComboParts(sc.keys).map((part, idx) => (
                          <span key={`${sc.id}-${idx}`}>{part}</span>
                        ))}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
