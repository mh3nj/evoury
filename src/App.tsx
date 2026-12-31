<<<<<<< HEAD
import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Brain,
  ChevronDown,
  ChevronRight,
  CopyCheck,
  Cpu,
  Folder,
  FolderKanban,
  Grid,
  Heart,
  Info,
  Keyboard,
  Layers,
  LayoutGrid,
  List,
  ListTodo,
  MessageSquare,
  Moon,
  PackageCheck,
  Palette,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBasket,
  StickyNote,
  Sun,
  Trash2,
  Type,
  Undo2,
  Workflow,
  Wrench,
  X,
} from "lucide-react";
import { AboutModal } from "./components/AboutModal";
import { AssetViewerModal, CompareModal, downloadSingleEntry } from "./components/AssetViewers";
import { AssistantPanel } from "./components/AssistantPanel";
import { AutomationPanel } from "./components/AutomationPanel";
import { ColorSearchControl } from "./components/ColorSearchControl";
import { CommandPalette } from "./components/CommandPalette";
import { ConvertArchivesModal } from "./components/ConvertArchivesModal";
import { DuplicatesPanel } from "./components/DuplicatesPanel";
import { EnginesWorkspace } from "./components/EnginesWorkspace";
import { FontsLicensesPanel } from "./components/FontsLicensesPanel";
import { HealthPanel } from "./components/HealthPanel";
import { Inspector } from "./components/Inspector";
import { KaelovunPanel } from "./components/KaelovunPanel";
import { LibraryView } from "./components/LibraryView";
import { EvouryLogo } from "./components/Logo";
import { NamingHandoffModal } from "./components/NamingModal";
import { NotesPanel } from "./components/NotesPanel";
import { SettingsThemePanel } from "./components/SettingsThemePanel";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { TasksPanel } from "./components/TasksPanel";
import { BUILTIN_THEMES } from "./data/themes";
import { detectDuplicates } from "./lib/catalog-logic";
import { getStrings } from "./lib/i18n";
import { matchesShortcut } from "./lib/shortcuts";
import { useEvouryStore, type EngineId, type WorkspaceSection } from "./store/useEvouryStore";

const TOOL_SECTIONS: WorkspaceSection[] = [
  "duplicates",
  "health",
  "fonts_licenses",
  "automation",
];

const ENGINE_ITEMS: { id: EngineId; label: string; icon: React.ReactNode }[] = [
  { id: "lookforge", label: "LookForge", icon: <Palette className="w-3.5 h-3.5" strokeWidth={1.6} /> },
  { id: "typevault", label: "TypeVault", icon: <Type className="w-3.5 h-3.5" strokeWidth={1.6} /> },
  { id: "orbitrender", label: "OrbitRender", icon: <Box className="w-3.5 h-3.5" strokeWidth={1.6} /> },
  { id: "rightsguard", label: "RightsGuard", icon: <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> },
  { id: "shippack", label: "ShipPack", icon: <PackageCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> },
  { id: "mindindex", label: "MindIndex", icon: <Brain className="w-3.5 h-3.5" strokeWidth={1.6} /> },
];

export default function App() {
  const {
    assets,
    roots,
    collections,
    projects,
    savedSearches,
    tasks,
    basketIds,
    themeId,
    language,
    aboutOpen,
    customThemes,
    activeSection,
    activeEngine,
    sidebarFilter,
    sidebarOpen,
    inspectorOpen,
    searchQuery,
    viewMode,
    stackVersions,
    autoExtractPalettes,
    extractPalettes,
    activeAssetId,
    selectedAssetIds,
    viewerAssetId,
    viewerTab,
    compareIds,
    namingPrompt,
    convertDialogOpen,
    toast,
    undoStack,
    redoStack,
    shortcuts,
    setTheme,
    setSection,
    setActiveEngine,
    setSidebarFilter,
    setSearchQuery,
    setViewMode,
    toggleStackVersions,
    toggleSidebar,
    toggleInspector,
    setCommandPaletteOpen,
    openViewer,
    closeViewer,
    openCompare,
    closeCompare,
    openArchive,
    openStackArchives,
    submitNamingReply,
    clearToast,
    showToast,
    addCollection,
    addProject,
    removeSavedSearch,
    clearBasket,
    runIntegritySweep,
    convertAssetFormat,
    toggleFavorite,
    setRating,
    trashAssets,
    undo,
    redo,
    setAboutOpen,
    hydrateFromDesktop,
  } = useEvouryStore();

  const t = getStrings(language);
  const [newColName, setNewColName] = useState("");
  const [newProjName, setNewProjName] = useState("");
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [addingCol, setAddingCol] = useState(false);
  const [addingProj, setAddingProj] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    libraries: true,
    collections: true,
    projects: true,
    saved: false,
    tags: true,
  });

  const toggleGroup = (k: keyof typeof openGroups) =>
    setOpenGroups((prev) => ({ ...prev, [k]: !prev[k] }));

  const currentTheme = useMemo(
    () => [...customThemes, ...BUILTIN_THEMES].find((t) => t.id === themeId),
    [customThemes, themeId],
  );
  const isDark = currentTheme ? currentTheme.mode === "dark" : true;

  const toggleAppearance = () => {
    if (isDark) {
      const twin = BUILTIN_THEMES.find((t) => currentTheme && t.family === currentTheme.family && t.mode === "light");
      setTheme(twin?.id ?? "macos-light");
    } else {
      const twin = BUILTIN_THEMES.find((t) => currentTheme && t.family === currentTheme.family && t.mode === "dark");
      setTheme(twin?.id ?? "macos-dark");
    }
  };

  useEffect(() => {
    void hydrateFromDesktop();
  }, [hydrateFromDesktop]);

  // Automatic background palette + visual hash indexing for scanned assets.
  useEffect(() => {
    if (!autoExtractPalettes) return;
    const timer = window.setTimeout(() => {
      void extractPalettes(undefined, { silent: true });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [autoExtractPalettes, assets, extractPalettes]);

  // Global macOS keyboard shortcuts wired to user-customizable bindings
  useEffect(() => {
    const byId = (id: string) => shortcuts.find((s) => s.id === id)?.keys ?? "";

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (matchesShortcut(e, byId("cmd_palette"))) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      if (matchesShortcut(e, byId("open_kaelovun"))) {
        e.preventDefault();
        setSection("kaelovun");
        return;
      }
      if (matchesShortcut(e, byId("open_settings"))) {
        e.preventDefault();
        setSection("settings");
        return;
      }
      if (matchesShortcut(e, byId("open_shortcuts"))) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (matchesShortcut(e, byId("open_about"))) {
        e.preventDefault();
        setAboutOpen(!aboutOpen);
        return;
      }
      if (matchesShortcut(e, "Ctrl+F")) {
        e.preventDefault();
        setSection("library");
        setTimeout(() => document.getElementById("archive-search-input")?.focus(), 0);
        return;
      }
      if (!isEditing && matchesShortcut(e, byId("toggle_sidebar"))) {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (!isEditing && matchesShortcut(e, byId("toggle_inspector"))) {
        e.preventDefault();
        toggleInspector();
        return;
      }
      if (!isEditing && (matchesShortcut(e, byId("redo")) || matchesShortcut(e, byId("redo_alt")))) {
        e.preventDefault();
        redo();
        return;
      }
      if (!isEditing && matchesShortcut(e, byId("undo"))) {
        e.preventDefault();
        undo();
        return;
      }

      const navBindings: Array<[string, WorkspaceSection]> = [
        ["open_library", "library"],
        ["open_assistant", "assistant"],
        ["open_notes", "notes"],
        ["open_tasks", "tasks"],
        ["open_engines", "engines"],
        ["open_tools", "duplicates"],
      ];
      for (const [id, section] of navBindings) {
        if (matchesShortcut(e, byId(id))) {
          e.preventDefault();
          setSection(section);
          return;
        }
      }

      if (isEditing) return;

      if (matchesShortcut(e, byId("focus_search"))) {
        e.preventDefault();
        setSection("library");
        setTimeout(() => document.getElementById("archive-search-input")?.focus(), 0);
        return;
      }

      if (matchesShortcut(e, byId("page_next"))) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("evoury:page-step", { detail: { delta: 1 } }));
        return;
      }
      if (matchesShortcut(e, byId("page_prev"))) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("evoury:page-step", { detail: { delta: -1 } }));
        return;
      }

      if (e.key === "Escape" && aboutOpen) {
        e.preventDefault();
        setAboutOpen(false);
        return;
      }

      if (activeSection !== "library") return;

      if (
        !e.shiftKey &&
        (e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown")
      ) {
        if (compareIds) return;
        if (viewerAssetId && (e.key === "ArrowUp" || e.key === "ArrowDown")) return;
        e.preventDefault();
        window.dispatchEvent(
          new CustomEvent("evoury:nav-asset", {
            detail: { key: e.key, openInViewer: Boolean(viewerAssetId) },
          }),
        );
        return;
      }

      if (e.key === "Enter" && activeAssetId && !viewerAssetId && !compareIds) {
        const isButton = target?.tagName === "BUTTON" || target?.tagName === "A";
        if (!isButton) {
          e.preventDefault();
          openViewer(activeAssetId);
          return;
        }
      }

      if (e.key === "Escape" && compareIds) {
        e.preventDefault();
        closeCompare();
        return;
      }
      if (e.key === "Escape" && viewerAssetId) {
        e.preventDefault();
        closeViewer();
        return;
      }

      if (!compareIds && matchesShortcut(e, byId("quick_look")) && activeAssetId) {
        e.preventDefault();
        if (viewerAssetId) closeViewer();
        else openViewer(activeAssetId);
      } else if (matchesShortcut(e, byId("open_archive")) && activeAssetId) {
        e.preventDefault();
        void openArchive(activeAssetId);
      } else if (matchesShortcut(e, byId("open_stack_archives")) && activeAssetId) {
        e.preventDefault();
        void openStackArchives(activeAssetId);
      } else if (matchesShortcut(e, byId("toggle_favorite")) && activeAssetId) {
        e.preventDefault();
        toggleFavorite(activeAssetId);
      } else if (["1", "2", "3", "4", "5"].includes(e.key) && activeAssetId) {
        const n = Number(e.key);
        const cur = assets.find((a) => a.id === activeAssetId);
        if (cur) {
          e.preventDefault();
          setRating(activeAssetId, cur.rating === n ? 0 : n);
          showToast(`${t.toastRated} ${cur.name}: ${cur.rating === n ? t.toastRatingCleared : `${n} ${t.toastStars}`}`, "info");
        }
      } else if (matchesShortcut(e, byId("slide_prev"))) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("evoury:slide-active", { detail: { delta: -1 } }));
      } else if (matchesShortcut(e, byId("slide_next"))) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("evoury:slide-active", { detail: { delta: 1 } }));
      } else if (matchesShortcut(e, byId("compare_versions")) && activeAssetId) {
        const cur = assets.find((a) => a.id === activeAssetId);
        if (cur?.stackKey) {
          const sibling = assets.find((x) => !x.trashed && x.stackKey === cur.stackKey && x.id !== cur.id);
          if (sibling) {
            e.preventDefault();
            openCompare(cur.id, sibling.id);
          }
        }
      } else if ((matchesShortcut(e, byId("trash_selected")) || e.key === "Backspace") && selectedAssetIds.length > 0 && !viewerAssetId) {
        e.preventDefault();
        trashAssets(selectedAssetIds);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    shortcuts,
    aboutOpen,
    activeSection,
    activeAssetId,
    selectedAssetIds,
    viewerAssetId,
    compareIds,
    assets,
    setCommandPaletteOpen,
    setSection,
    setAboutOpen,
    toggleSidebar,
    toggleInspector,
    undo,
    redo,
    openViewer,
    closeViewer,
    openCompare,
    closeCompare,
    openArchive,
    openStackArchives,
    toggleFavorite,
    setRating,
    trashAssets,
    showToast,
  ]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 3200);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  const liveAssets = useMemo(() => assets.filter((a) => !a.trashed), [assets]);
  const trashedCount = assets.length - liveAssets.length;
  const favCount = liveAssets.filter((a) => a.favorite).length;
  const dupCount = useMemo(() => detectDuplicates(assets).length, [assets]);
  const openTasksCount = useMemo(() => tasks.filter((t) => !t.done).length, [tasks]);

  const activeAsset = assets.find((a) => a.id === activeAssetId) ?? null;
  const viewerAsset = viewerAssetId ? assets.find((a) => a.id === viewerAssetId) ?? null : null;
  const compareA = compareIds ? assets.find((a) => a.id === compareIds[0]) ?? null : null;
  const compareB = compareIds ? assets.find((a) => a.id === compareIds[1]) ?? null : null;

  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of liveAssets) {
      for (const t of new Set([...a.tags, ...a.autoTags])) {
        map.set(t, (map.get(t) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((x, y) => y[1] - x[1]);
  }, [liveAssets]);

  const sq = sidebarQuery.trim().toLowerCase();
  const filteredRoots = roots.filter((r) => !sq || r.name.toLowerCase().includes(sq) || r.path.toLowerCase().includes(sq));
  const filteredCollections = collections.filter((c) => !sq || c.name.toLowerCase().includes(sq));
  const filteredProjects = projects.filter((p) => !sq || p.name.toLowerCase().includes(sq));
  const filteredSavedSearches = savedSearches.filter((ss) => !sq || ss.name.toLowerCase().includes(sq) || ss.query.toLowerCase().includes(sq));
  const filteredTagsAll = allTags.filter(([tag]) => !sq || tag.toLowerCase().includes(sq));
  const filteredTags = filteredTagsAll.slice(0, sq || showAllTags ? 30 : 8);

  const isToolsActive = TOOL_SECTIONS.includes(activeSection);

  const navItems: {
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    badge?: number;
    onClick: () => void;
  }[] = [
    { id: "library", label: t.navLibrary, icon: <LayoutGrid className="w-4 h-4" strokeWidth={1.6} />, active: activeSection === "library", onClick: () => setSection("library") },
    { id: "assistant", label: t.navAssistant, icon: <MessageSquare className="w-4 h-4" strokeWidth={1.6} />, active: activeSection === "assistant", onClick: () => setSection("assistant") },
    { id: "notes", label: t.navNotes, icon: <StickyNote className="w-4 h-4" strokeWidth={1.6} />, active: activeSection === "notes", onClick: () => setSection("notes") },
    { id: "tasks", label: t.navTasks, icon: <ListTodo className="w-4 h-4" strokeWidth={1.6} />, active: activeSection === "tasks", badge: openTasksCount > 0 ? openTasksCount : undefined, onClick: () => setSection("tasks") },
    { id: "kaelovun", label: t.navKaelovun, icon: <Workflow className="w-4 h-4" strokeWidth={1.6} />, active: activeSection === "kaelovun", onClick: () => setSection("kaelovun") },
    { id: "engines", label: t.navEngines, icon: <Cpu className="w-4 h-4" strokeWidth={1.6} />, active: activeSection === "engines", onClick: () => setSection("engines") },
    { id: "tools", label: t.navTools, icon: <Wrench className="w-4 h-4" strokeWidth={1.6} />, active: isToolsActive, badge: dupCount > 0 ? dupCount : undefined, onClick: () => setSection(isToolsActive ? activeSection : "duplicates") },
  ];

  const toolItems: { id: WorkspaceSection; label: string; icon: React.ReactNode }[] = [
    { id: "duplicates", label: t.toolDuplicates, icon: <CopyCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> },
    { id: "health", label: t.toolIntegrity, icon: <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.6} /> },
    { id: "fonts_licenses", label: t.toolFonts, icon: <Type className="w-3.5 h-3.5" strokeWidth={1.6} /> },
    { id: "automation", label: t.toolAutomation, icon: <Workflow className="w-3.5 h-3.5" strokeWidth={1.6} /> },
  ];

  const isSidebarActive = (type: string, value?: string) => {
    if (activeSection !== "library") return false;
    if (sidebarFilter.type !== type) return false;
    if (sidebarFilter.type === "root") return sidebarFilter.rootId === value;
    if (sidebarFilter.type === "collection") return sidebarFilter.id === value;
    if (sidebarFilter.type === "project") return sidebarFilter.id === value;
    if (sidebarFilter.type === "tag") return sidebarFilter.tag === value;
    return true;
  };

  const viewTitle = (() => {
    if (activeSection === "library") {
      if (sidebarFilter.type === "favorites") return t.favorites;
      if (sidebarFilter.type === "trash") return t.recycleBin;
      if (sidebarFilter.type === "root") return roots.find((r) => r.id === sidebarFilter.rootId)?.name ?? t.navLibrary;
      if (sidebarFilter.type === "collection") return collections.find((c) => c.id === sidebarFilter.id)?.name ?? t.collections;
      if (sidebarFilter.type === "project") return projects.find((p) => p.id === sidebarFilter.id)?.name ?? t.projects;
      if (sidebarFilter.type === "tag") return `#${sidebarFilter.tag}`;
      return t.allAssets;
    }
    if (activeSection === "assistant") return t.navAssistant;
    if (activeSection === "notes") return t.navNotes;
    if (activeSection === "tasks") return t.navTasks;
    if (activeSection === "kaelovun") return t.navKaelovun;
    if (activeSection === "engines") return t.navEngines;
    if (activeSection === "settings") return t.navSettings;
    return t.navTools;
  })();

  return (
    <div
      className="h-screen w-screen flex overflow-hidden"
      style={{ background: "var(--evoury-bg)", color: "var(--evoury-text)" }}
    >
      {/* Clean Full-Height Translucent Sidebar */}
      {sidebarOpen && (
        <aside
          className="mac-vibrancy w-[224px] shrink-0 h-full flex flex-col overflow-hidden select-none"
          style={{ borderInlineEnd: "0.5px solid var(--mac-hairline)" }}
        >
          {/* Minimal Brand Header */}
          <div className="h-[48px] px-3.5 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setSection("library")}
              className="flex items-center gap-2 cursor-pointer"
            >
              <EvouryLogo size={18} />
              <span className="text-[13px] font-semibold tracking-tight" style={{ color: "var(--evoury-text)" }}>
                Evoury
              </span>
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={t.hideSidebar}
              title={`${t.hideSidebar} (⌘B)`}
              className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
              style={{ color: "var(--evoury-text-dim)" }}
            >
              <PanelLeft className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>

          {/* Scrollable Sidebar Nav */}
          <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-4">

              {/* Primary Workspaces */}
              <nav className="space-y-0.5" aria-label={t.ariaPrimaryNav}>
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-active={item.active}
                    onClick={item.onClick}
                    className="mac-sidebar-row"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span style={{ color: item.active ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }}>
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="text-[11px] tabular-nums" style={{ color: "var(--evoury-text-dim)" }}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>

              {/* Context-scoped Library Tree */}
              {activeSection === "library" && (
                <div className="space-y-4 pt-2" style={{ borderTop: "0.5px solid var(--mac-hairline)" }}>
                  {/* Quick sidebar filter */}
                  <div className="relative px-0.5">
                    <Search
                      className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: "var(--evoury-text-dim)" }}
                      strokeWidth={1.6}
                    />
                    <input
                      type="text"
                      value={sidebarQuery}
                      onChange={(e) => setSidebarQuery(e.target.value)}
                      placeholder={t.filterSidebarPlaceholder}
                      aria-label={t.ariaFilterSidebar}
                      className="mac-input w-full ps-7 pe-6 text-[11px]"
                    />
                    {sidebarQuery && (
                      <button
                        type="button"
                        onClick={() => setSidebarQuery("")}
                        aria-label={t.ariaClearSidebarFilter}
                        className="absolute end-2 top-1/2 -translate-y-1/2 cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Vault */}
                  <div className="space-y-0.5">
                    <div className="px-2 pb-1 text-[11px] font-semibold" style={{ color: "var(--evoury-text-dim)" }}>
                      {t.vaultHeading}
                    </div>
                    <button
                      type="button"
                      data-active={isSidebarActive("all")}
                      onClick={() => setSidebarFilter({ type: "all" })}
                      className="mac-sidebar-row text-[12px]"
                    >
                      <span className="flex items-center gap-2"><LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.6} style={{ color: isSidebarActive("all") ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }} /> {t.allAssets}</span>
                      <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{liveAssets.length}</span>
                    </button>
                    <button
                      type="button"
                      data-active={isSidebarActive("favorites")}
                      onClick={() => setSidebarFilter({ type: "favorites" })}
                      className="mac-sidebar-row text-[12px]"
                    >
                      <span className="flex items-center gap-2"><Heart className="w-3.5 h-3.5" strokeWidth={1.6} style={{ color: isSidebarActive("favorites") ? "var(--evoury-error)" : "var(--evoury-text-dim)" }} /> {t.favorites}</span>
                      <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{favCount}</span>
                    </button>
                    <button
                      type="button"
                      data-active={isSidebarActive("trash")}
                      onClick={() => setSidebarFilter({ type: "trash" })}
                      className="mac-sidebar-row text-[12px]"
                    >
                      <span className="flex items-center gap-2"><Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} style={{ color: "var(--evoury-text-dim)" }} /> {t.recycleBin}</span>
                      <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{trashedCount}</span>
                    </button>
                  </div>

                  {/* Libraries */}
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup("libraries")}
                      className="w-full px-2 pb-1 text-[11px] font-semibold flex items-center justify-between cursor-pointer"
                      style={{ color: "var(--evoury-text-dim)" }}
                    >
                      <span>{t.libraries}</span>
                      {openGroups.libraries ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </button>
                    {(openGroups.libraries || sq) &&
                      filteredRoots.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          data-active={isSidebarActive("root", r.id)}
                          onClick={() => setSidebarFilter({ type: "root", rootId: r.id })}
                          className="mac-sidebar-row text-[12px]"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Folder className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} style={{ color: isSidebarActive("root", r.id) ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }} />
                            <span className="truncate">{r.name}</span>
                          </span>
                          <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                            {liveAssets.filter((a) => a.rootId === r.id).length}
                          </span>
                        </button>
                      ))}
                  </div>

                  {/* Collections */}
                  <div className="space-y-0.5">
                    <div className="px-2 pb-1 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => toggleGroup("collections")}
                        className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        {openGroups.collections ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        <span>{t.collections}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={t.ariaAddCollection}
                        onClick={() => {
                          setOpenGroups((prev) => ({ ...prev, collections: true }));
                          setAddingCol((v) => !v);
                        }}
                        className="w-4 h-4 rounded flex items-center justify-center mac-hover-row cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    {(openGroups.collections || sq) && (
                      <>
                        {filteredCollections.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            data-active={isSidebarActive("collection", c.id)}
                            onClick={() => setSidebarFilter({ type: "collection", id: c.id })}
                            className="mac-sidebar-row text-[12px]"
                          >
                            <span className="truncate">{c.name}</span>
                            {c.kind === "smart" && (
                              <span className="text-[10px]" style={{ color: "var(--evoury-text-dim)" }}>{t.smartBadge}</span>
                            )}
                          </button>
                        ))}
                        {addingCol && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newColName.trim()) return;
                              addCollection(newColName, "manual");
                              setNewColName("");
                              setAddingCol(false);
                            }}
                            className="flex gap-1 pt-1 px-1"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={newColName}
                              onChange={(e) => setNewColName(e.target.value)}
                              placeholder={t.newCollectionPlaceholder}
                              aria-label={t.newCollectionPlaceholder}
                              className="mac-input flex-1 min-w-0 px-2 h-6 text-[11px]"
                            />
                            <button type="submit" aria-label={t.ariaAddCollection} className="mac-btn h-6 px-1.5">
                              <Plus className="w-3 h-3" />
                            </button>
                          </form>
                        )}
                      </>
                    )}
                  </div>

                  {/* Projects */}
                  <div className="space-y-0.5">
                    <div className="px-2 pb-1 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => toggleGroup("projects")}
                        className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        {openGroups.projects ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        <span>{t.projects}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={t.ariaAddProject}
                        onClick={() => {
                          setOpenGroups((prev) => ({ ...prev, projects: true }));
                          setAddingProj((v) => !v);
                        }}
                        className="w-4 h-4 rounded flex items-center justify-center mac-hover-row cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    {(openGroups.projects || sq) && (
                      <>
                        {filteredProjects.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            data-active={isSidebarActive("project", p.id)}
                            onClick={() => setSidebarFilter({ type: "project", id: p.id })}
                            className="mac-sidebar-row text-[12px]"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <FolderKanban className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} style={{ color: isSidebarActive("project", p.id) ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }} />
                              <span className="truncate">{p.name}</span>
                            </span>
                            <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>
                              {liveAssets.filter((a) => a.projectIds.includes(p.id)).length}
                            </span>
                          </button>
                        ))}
                        {addingProj && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newProjName.trim()) return;
                              addProject(newProjName, "Studio");
                              setNewProjName("");
                              setAddingProj(false);
                            }}
                            className="flex gap-1 pt-1 px-1"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={newProjName}
                              onChange={(e) => setNewProjName(e.target.value)}
                              placeholder={t.newProjectPlaceholder}
                              aria-label={t.newProjectPlaceholder}
                              className="mac-input flex-1 min-w-0 px-2 h-6 text-[11px]"
                            />
                            <button type="submit" aria-label={t.ariaAddProject} className="mac-btn h-6 px-1.5">
                              <Plus className="w-3 h-3" />
                            </button>
                          </form>
                        )}
                      </>
                    )}
                  </div>

                  {/* Saved Searches */}
                  {filteredSavedSearches.length > 0 && (
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => toggleGroup("saved")}
                        className="w-full px-2 pb-1 text-[11px] font-semibold flex items-center justify-between cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        <span>{t.savedSearches} ({filteredSavedSearches.length})</span>
                        {openGroups.saved || sq ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      </button>
                      {(openGroups.saved || sq) &&
                        filteredSavedSearches.map((ss) => (
                          <div key={ss.id} className="mac-sidebar-row text-[12px]">
                            <button
                              type="button"
                              onClick={() => {
                                setSection("library");
                                setSearchQuery(ss.query);
                              }}
                              className="truncate text-left flex-1 cursor-pointer"
                            >
                              {ss.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSavedSearch(ss.id)}
                              aria-label={`${t.clear} ${ss.name}`}
                              className="cursor-pointer opacity-60 hover:opacity-100"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Tags */}
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup("tags")}
                      className="w-full px-2 pb-1 text-[11px] font-semibold flex items-center justify-between cursor-pointer"
                      style={{ color: "var(--evoury-text-dim)" }}
                    >
                      <span>{t.tags}</span>
                      {openGroups.tags ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </button>
                    {(openGroups.tags || sq) && (
                      <>
                        {filteredTags.map(([tag, count]) => (
                          <button
                            key={tag}
                            type="button"
                            data-active={isSidebarActive("tag", tag)}
                            onClick={() => setSidebarFilter({ type: "tag", tag })}
                            className="mac-sidebar-row text-[12px]"
                          >
                            <span className="truncate" style={{ color: isSidebarActive("tag", tag) ? "var(--evoury-text)" : "var(--evoury-text-dim)" }}>
                              {tag}
                            </span>
                            <span className="tabular-nums text-[11px]" style={{ color: "var(--evoury-text-dim)" }}>{count}</span>
                          </button>
                        ))}
                        {!sq && filteredTagsAll.length > 8 && (
                          <button
                            type="button"
                            onClick={() => setShowAllTags((v) => !v)}
                            className="px-2 pt-1 text-[11px] hover:underline cursor-pointer"
                            style={{ color: "var(--evoury-accent)" }}
                          >
                            {showAllTags ? t.showFewer : `${t.showAll} (${filteredTagsAll.length})`}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Docked Sidebar Utilities */}
            <div
              className="p-2.5 flex items-center justify-between gap-1 shrink-0"
              style={{ borderTop: "0.5px solid var(--mac-hairline)" }}
            >
              <button
                type="button"
                data-active={activeSection === "settings"}
                onClick={() => setSection("settings")}
                className="mac-sidebar-row flex-1 text-[12px]"
                title={`${t.navSettings} (⌘,)`}
              >
                <span className="flex items-center gap-2">
                  <Settings className="w-3.5 h-3.5" strokeWidth={1.6} style={{ color: activeSection === "settings" ? "var(--evoury-accent)" : "var(--evoury-text-dim)" }} />
                  {t.navSettings}
                </span>
                <kbd className="mac-kbd">⌘,</kbd>
              </button>
              <button
                type="button"
                onClick={toggleAppearance}
                aria-label={isDark ? t.switchToLight : t.switchToDark}
                title={isDark ? t.switchToLight : t.switchToDark}
                className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer shrink-0"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                {isDark ? <Sun className="w-3.5 h-3.5" strokeWidth={1.6} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.6} />}
              </button>
            </div>
          </aside>
        )}

        {/* Right Primary Window Region */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden" style={{ background: "var(--evoury-bg)" }}>
          {/* Unified 48px Top Bar */}
          <header className="mac-toolbar h-[48px] px-4 flex items-center justify-between gap-4 shrink-0">
            {/* Left: Expand button + Active Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label={t.showSidebar}
                  title={`${t.showSidebar} (⌘B)`}
                  className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
                  style={{ color: "var(--evoury-text-dim)" }}
                >
                  <PanelLeft className="w-4 h-4" strokeWidth={1.6} />
                </button>
              )}
              <div className="flex items-baseline gap-2 min-w-0">
                <h1 className="text-[15px] font-semibold tracking-tight truncate" style={{ color: "var(--evoury-text)" }}>
                  {viewTitle}
                </h1>
                {activeSection === "library" && (
                  <span className="text-[11px] tabular-nums shrink-0" style={{ color: "var(--evoury-text-dim)" }}>
                    {sidebarFilter.type === "trash" ? trashedCount : liveAssets.length}
                  </span>
                )}
              </div>
            </div>

            {/* Center: Contextual Apple Segmented Control */}
            <div className="hidden md:flex items-center justify-center gap-2">
              {activeSection === "library" && (
                <>
                  <div className="mac-segmented" role="tablist" aria-label={t.ariaViewMode}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "grid"}
                      data-active={viewMode === "grid"}
                      onClick={() => setViewMode("grid")}
                      className="mac-segmented-item"
                      aria-label={t.ariaGridView}
                    >
                      <Grid className="w-3.5 h-3.5" strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "list"}
                      data-active={viewMode === "list"}
                      onClick={() => setViewMode("list")}
                      className="mac-segmented-item"
                      aria-label={t.ariaListView}
                    >
                      <List className="w-3.5 h-3.5" strokeWidth={1.7} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={toggleStackVersions}
                    aria-label={t.ariaStackVersions}
                    className="mac-btn"
                    style={
                      stackVersions
                        ? { background: "var(--evoury-accent-glow)", color: "var(--evoury-accent)" }
                        : { color: "var(--evoury-text-dim)" }
                    }
                  >
                    <Layers className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{t.stacks}</span>
                  </button>
                </>
              )}

              {activeSection === "engines" && (
                <div className="mac-segmented overflow-x-auto" role="tablist" aria-label={t.enginesAriaLabel}>
                  {ENGINE_ITEMS.map((eng) => (
                    <button
                      key={eng.id}
                      type="button"
                      role="tab"
                      aria-selected={activeEngine === eng.id}
                      data-active={activeEngine === eng.id}
                      onClick={() => setActiveEngine(eng.id)}
                      className="mac-segmented-item"
                    >
                      {eng.icon}
                      <span>{eng.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {isToolsActive && (
                <div className="mac-segmented" role="tablist" aria-label={t.ariaToolsTabs}>
                  {toolItems.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      role="tab"
                      aria-selected={activeSection === st.id}
                      data-active={activeSection === st.id}
                      onClick={() => setSection(st.id)}
                      className="mac-segmented-item"
                    >
                      {st.icon}
                      <span>{st.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Inline Search / Color Search / Spotlight trigger / Inspector Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              {activeSection === "library" ? (
                <>
                  <div className="relative w-44 lg:w-56">
                    <Search
                      className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: "var(--evoury-text-dim)" }}
                      strokeWidth={1.7}
                    />
                    <input
                      id="archive-search-input"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchAssetsPlaceholder}
                      aria-label={t.ariaSearchLibrary}
                      className="mac-input w-full ps-8 pe-7"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label={t.ariaClearSearch}
                        className="absolute end-2 top-1/2 -translate-y-1/2 cursor-pointer"
                        style={{ color: "var(--evoury-text-dim)" }}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <ColorSearchControl />
                </>
              ) : null}

              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label={t.ariaOpenCmdPalette}
                title={`${t.commandPaletteTitle} (⌘K)`}
                className="mac-btn px-2"
              >
                <Search className="w-3.5 h-3.5 md:hidden" strokeWidth={1.7} />
                <kbd className="mac-kbd hidden sm:inline-flex border-0 bg-transparent p-0">⌘K</kbd>
              </button>

              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                aria-label={t.shortcutsTitle}
                title={`${t.shortcutsTitle} (⌘/)`}
                className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                <Keyboard className="w-4 h-4" strokeWidth={1.6} />
              </button>

              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                aria-label={t.aboutTitle}
                title={t.aboutTooltip}
                className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
                style={{ color: "var(--evoury-text-dim)" }}
              >
                <Info className="w-4 h-4" strokeWidth={1.6} />
              </button>

              {activeSection === "library" && (
                <button
                  type="button"
                  onClick={toggleInspector}
                  aria-label={t.ariaToggleInspector}
                  title={`${t.ariaToggleInspector} (⌘I)`}
                  className="w-7 h-7 rounded-md flex items-center justify-center mac-hover-row cursor-pointer"
                  style={{
                    background: inspectorOpen ? "var(--mac-surface-active)" : undefined,
                    color: inspectorOpen ? "var(--evoury-accent)" : "var(--evoury-text-dim)",
                  }}
                >
                  <PanelRight className="w-4 h-4" strokeWidth={1.6} />
                </button>
              )}
            </div>
          </header>

          {/* Content + Optional Slide-Out Inspector */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <main className="flex-1 min-w-0 h-full overflow-hidden">
              {activeSection === "library" && <LibraryView />}
              {activeSection === "assistant" && <AssistantPanel />}
              {activeSection === "notes" && <NotesPanel />}
              {activeSection === "tasks" && <TasksPanel />}
              {activeSection === "kaelovun" && <KaelovunPanel />}
              {activeSection === "engines" && <EnginesWorkspace />}
              {activeSection === "duplicates" && <DuplicatesPanel />}
              {activeSection === "health" && <HealthPanel />}
              {activeSection === "fonts_licenses" && <FontsLicensesPanel />}
              {activeSection === "automation" && <AutomationPanel />}
              {activeSection === "settings" && <SettingsThemePanel />}
            </main>

            {activeSection === "library" && inspectorOpen && <Inspector asset={activeAsset} />}
          </div>

          {/* Minimal Status Strip */}
          <footer
            className="h-[26px] px-4 flex items-center justify-between text-[11px] shrink-0 select-none"
            style={{
              background: "var(--evoury-bg)",
              borderTop: "0.5px solid var(--mac-hairline)",
              color: "var(--evoury-text-dim)",
            }}
          >
            <div className="flex items-center gap-3">
              <span className="tabular-nums">{liveAssets.length} {t.packagesCount}</span>
              {basketIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearBasket();
                    showToast(t.toastClearedBasket, "info");
                  }}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: "var(--evoury-accent)" }}
                >
                  <ShoppingBasket className="w-3 h-3" /> {t.basket} ({basketIds.length}) · {t.clear}
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              {undoStack.length > 0 && (
                <button type="button" onClick={undo} className="inline-flex items-center gap-1 hover:underline cursor-pointer">
                  <Undo2 className="w-3 h-3" /> {t.undo}
                </button>
              )}
              {redoStack.length > 0 && (
                <button type="button" onClick={redo} className="inline-flex items-center gap-1 hover:underline cursor-pointer">
                  <Redo2 className="w-3 h-3" /> {t.redo}
                </button>
              )}
              <span>{currentTheme?.name ?? "macOS"}</span>
            </div>
          </footer>
        </div>

      {/* Modals & Sheets */}
      {viewerAsset && (
        <AssetViewerModal
          asset={viewerAsset}
          initialTab={viewerTab}
          onClose={closeViewer}
          onPrev={() =>
            window.dispatchEvent(
              new CustomEvent("evoury:nav-asset", {
                detail: { key: "ArrowLeft", openInViewer: true },
              }),
            )
          }
          onNext={() =>
            window.dispatchEvent(
              new CustomEvent("evoury:nav-asset", {
                detail: { key: "ArrowRight", openInViewer: true },
              }),
            )
          }
          onExtract={(entry) => {
            downloadSingleEntry(viewerAsset, entry);
            showToast(`${t.toastExtracted} ${entry.path.split("/").pop()}`, "success");
          }}
          onVerify={() => void runIntegritySweep([viewerAsset.id])}
          onConvert={(fmt) => void convertAssetFormat(viewerAsset.id, fmt)}
        />
      )}
      {compareA && compareB && <CompareModal a={compareA} b={compareB} onClose={closeCompare} />}
      {namingPrompt && <NamingHandoffModal prompt={namingPrompt} onReply={submitNamingReply} />}
      {convertDialogOpen && <ConvertArchivesModal />}
      <CommandPalette />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Lightweight macOS Toast Notification */}
      {toast && (
        <div
          role="status"
          className="mac-popover mac-animate-toast fixed bottom-10 end-5 z-50 px-3.5 py-2 flex items-center gap-2 text-[12px] font-medium"
          style={{ color: "var(--evoury-text)" }}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              background:
                toast.kind === "success"
                  ? "var(--evoury-success)"
                  : toast.kind === "error"
                    ? "var(--evoury-error)"
                    : toast.kind === "warning"
                      ? "var(--evoury-warning)"
                      : "var(--evoury-accent)",
            }}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
=======
import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/tauri";
import Home from "./pages/Home";
import {
  useThemeStore,
  usePreferencesStore,
  useGalleryStore,
  useWorkspaceStore,
} from "./stores";

function App() {
  const loadTheme = useThemeStore((s) => s.load);
  const loadPrefs = usePreferencesStore((s) => s.load);
  const prefsLoaded = usePreferencesStore((s) => s.loaded);
  const theme = usePreferencesStore((s) => s.theme);
  const gridSize = usePreferencesStore((s) => s.default_view.grid_size);
  const viewMode = usePreferencesStore((s) => s.default_view.view_mode);
  const reduceMotion = usePreferencesStore((s) => s.performance.reduce_motion);
  const rememberCollection = usePreferencesStore(
    (s) => s.default_view.remember_last_collection,
  );
  const previewMemory = usePreferencesStore(
    (s) => s.performance.max_preview_memory,
  );

  useEffect(() => {
    loadTheme();
    loadPrefs();
  }, [loadTheme, loadPrefs]);

  // Keep the gallery layout in sync with the saved view preferences. This waits
  // for the saved values, otherwise the defaults would win over the last session.
  useEffect(() => {
    if (!prefsLoaded || !viewMode) return;
    const gallery = useGalleryStore.getState();
    if (gallery.gridSize !== gridSize || gallery.viewMode !== viewMode) {
      gallery.applyView(gridSize, viewMode);
    }
  }, [prefsLoaded, gridSize, viewMode]);

  // "Remember last collection" decides whether the saved collection survives a restart
  useEffect(() => {
    if (!prefsLoaded || rememberCollection) return;
    const workspace = useWorkspaceStore.getState();
    if (workspace.currentCollection || workspace.currentCategory) {
      workspace.setCollection(null);
      workspace.setCategory(null);
    }
  }, [prefsLoaded, rememberCollection]);

  // Preview memory budget is enforced by the Rust cache
  useEffect(() => {
    if (!prefsLoaded) return;
    invoke("set_preview_memory_budget", { megabytes: previewMemory }).catch(
      (e) => console.error("Failed to set preview memory budget", e),
    );
  }, [prefsLoaded, previewMemory]);

  // Follow the OS theme while "System" is selected
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    function onChange() {
      if (theme !== "System") return;
      const root = document.documentElement;
      root.classList.toggle("theme-light", !mq.matches);
    }
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduced-motion", !!reduceMotion);
  }, [reduceMotion]);

  return <Home />;
}

export default App;
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
