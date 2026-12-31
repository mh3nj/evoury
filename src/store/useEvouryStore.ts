import { create } from "zustand";
import {
  BUILTIN_THEMES,
  DEFAULT_THEME_ID,
  applyThemeToDocument,
  type StudioTheme,
} from "../data/themes";
import {
  DEFAULT_ARCHIVE_PREFS,
  SEED_ACTIVITY,
  SEED_ASSETS,
  SEED_COLLECTIONS,
  SEED_INBOX,
  SEED_MACROS,
  SEED_NOTES,
  SEED_PIPELINES,
  SEED_PLUGINS,
  SEED_PROJECTS,
  SEED_RELATIONSHIPS,
  SEED_ROOTS,
  SEED_SAVED_SEARCHES,
  SEED_SHORTCUTS,
  SEED_TASKS,
  SEED_TEMPLATES,
  SEED_VERSIONS,
  SEED_WORKSTATIONS,
} from "../data/seed";
import {
  computeReorderStackMember,
  computeSetStackCover,
  computeSmartTags,
  computeStackMerge,
  computeUnstackAsset,
  makeStableKey,
  mergeAssetMetadata,
  normalizeHexColor,
  parseVersionInfo,
  pickKeepCandidate,
  sliceHydratedPage,
  sortStackMembers,
  viewerKindFromFormat,
  type KeepRule,
} from "../lib/catalog-logic";
import { extractAssetImageFeatures } from "../lib/palette";
import { assetThumbSrc, isLegacyPlaceholderPreview } from "../lib/preview-url";
import {
  INITIAL_PIPELINE_STATE,
  appendArchiveReport,
  normalizeInbox,
  reducePipelineEvent,
  sanitizeNamingValue,
  serializeNamingReply,
  toKaelovunReport,
  upsertInboxItem,
  type PipelineProgressState,
} from "../lib/kaelovun-protocol";
import {
  buildKaelovunConvertJobOptions,
  buildKaelovunIngestOptions,
  mapKaelovunSettingsToPrefs,
  prefsToKaelovunSettings,
  sanitizeArchivePrefsPatch,
} from "../lib/kaelovun-settings";
import {
  NAME_HISTORY_LIMIT,
  mergeNameHistory,
  parseNameHistoryEvent,
} from "../lib/name-history";
import {
  DEFAULT_AI_CONFIG,
  type AIConfig,
  type ChatMessage,
  type ChatThread,
} from "../lib/ai-providers";
import { DEFAULT_SHORTCUTS, mergeShortcutsWithDefaults, normalizeCombo } from "../lib/shortcuts";
import {
  DEFAULT_LANGUAGE,
  applyLanguageToDocument,
  getStrings,
  type LanguageCode,
} from "../lib/i18n";
import { EVOURY_VERSION_TAG } from "../lib/version";
import {
  DEFAULT_STARTUP_SETTINGS,
  desktopCommands,
  fromRustAsset,
  fromRustCollection,
  fromRustNote,
  fromRustProject,
  fromRustRoot,
  fromRustSavedSearch,
  fromRustTask,
  isTauriDesktop,
  listenEvouryEvents,
  toRustAsset,
  toRustCollection,
  toRustNote,
  toRustProject,
  toRustRoot,
  toRustSavedSearch,
  toRustTask,
  type AtlasEventPayload,
  type RustPluginJobResult,
  type RustStartupSettings,
} from "../lib/tauri-bridge";
import type {
  ActivityEntry,
  ArchiveFormat,
  Asset,
  Collection,
  ConvertRunOptions,
  InboxItem,
  KaelovunEvent,
  KaelovunReport,
  LibraryRoot,
  LibraryScanResult,
  MacroRecording,
  MetadataTemplate,
  NamingPromptState,
  PipelineDefinition,
  PluginEntry,
  Project,
  Relationship,
  SavedSearch,
  ShortcutBinding,
  StudioNote,
  TaskItem,
  TaskPriority,
  UnifiedArchivePrefs,
  VersionRecord,
  WorkstationPreset,
} from "../types/evoury";

const STORAGE_KEY = "evoury_kaelovun_studio_v1";

export type EngineId =
  | "lookforge"
  | "typevault"
  | "orbitrender"
  | "rightsguard"
  | "shippack"
  | "mindindex";

export type WorkspaceSection =
  | "library"
  | "assistant"
  | "notes"
  | "tasks"
  | "kaelovun"
  | "engines"
  | "duplicates"
  | "health"
  | "fonts_licenses"
  | "automation"
  | "settings";

export type SidebarFilter =
  | { type: "all" }
  | { type: "favorites" }
  | { type: "trash" }
  | { type: "folder"; folder: string }
  | { type: "root"; rootId: string }
  | { type: "collection"; id: string }
  | { type: "project"; id: string }
  | { type: "tag"; tag: string };

interface PersistedSlice {
  assets: Asset[];
  roots: LibraryRoot[];
  collections: Collection[];
  projects: Project[];
  savedSearches: SavedSearch[];
  templates: MetadataTemplate[];
  relationships: Relationship[];
  versions: VersionRecord[];
  macros: MacroRecording[];
  pipelines: PipelineDefinition[];
  plugins: PluginEntry[];
  shortcuts: ShortcutBinding[];
  activity: ActivityEntry[];
  basketIds: string[];
  themeId: string;
  language: LanguageCode;
  customThemes: StudioTheme[];
  archivePrefs: UnifiedArchivePrefs;
  nameHistory: string[];
  inbox: InboxItem[];
  stackVersions: boolean;
  stackLabels: Record<string, string>;
  dismissedStackSuggestions: string[];
  autoExtractPalettes: boolean;
  colorTolerance: number;
  viewMode: "grid" | "list";
  gridSize: number;
  notes: StudioNote[];
  tasks: TaskItem[];
  activeFontsByProject: Record<string, string[]>;
  aiConfig: AIConfig;
  chatThreads: ChatThread[];
  startupSettings: RustStartupSettings;
  pageSizes: {
    library: number;
    notes: number;
    tasks: number;
    fonts: number;
    health: number;
  };
}

const LEGACY_DEMO_ASSET_IDS = new Set([
  "asset-packaging-master",
  "asset-packaging-copy",
  "asset-forma-v1",
  "asset-forma-v2",
  "asset-forma-final",
  "asset-materials-board",
  "asset-lamp-3d",
  "asset-stationery-suite",
  "asset-jsx-automation",
]);
const LEGACY_DEMO_ROOT_IDS = new Set(["root-studio", "root-client"]);
const LEGACY_DEMO_COLLECTION_IDS = new Set([
  "col-featured",
  "col-review",
  "smart-fonts",
  "smart-missing-lic",
  "smart-psd",
  "smart-unverified",
  "smart-split",
  "smart-commercial",
]);
const LEGACY_DEMO_PROJECT_IDS = new Set(["proj-aura", "proj-forma"]);
const LEGACY_DEMO_SEARCH_IDS = new Set(["ss-roboto", "ss-7z-fav", "ss-missing-lic"]);
const LEGACY_DEMO_MACRO_IDS = new Set(["mac-1", "mac-2"]);
const LEGACY_DEMO_ACTIVITY_IDS = new Set(["act-1", "act-2", "act-3"]);
const LEGACY_DEMO_INBOX_IDS = new Set(["inbox-1", "inbox-2"]);
const LEGACY_DEMO_NOTE_IDS = new Set(["note-1", "note-2", "note-3"]);
const LEGACY_DEMO_TASK_IDS = new Set(["task-1", "task-2", "task-3", "task-4"]);
const LEGACY_DEMO_RELATIONSHIP_IDS = new Set(["rel-1", "rel-2", "rel-3"]);
const LEGACY_DEMO_VERSION_IDS = new Set(["ver-1", "ver-2", "ver-3"]);

function normalizeStartupSettings(settings: RustStartupSettings): RustStartupSettings {
  const next = { ...settings };
  if (next.runAtStartup && next.runAtStartupInTray) {
    next.runAtStartupInTray = false;
  }
  return next;
}

function applyStartupPatch(
  base: RustStartupSettings,
  patch: Partial<RustStartupSettings>,
): RustStartupSettings {
  const next = { ...base, ...patch };
  if (next.runAtStartup && next.runAtStartupInTray) {
    if (patch.runAtStartupInTray) {
      next.runAtStartup = false;
    } else {
      next.runAtStartupInTray = false;
    }
  }
  return next;
}

function sanitizePersisted(parsed: Partial<PersistedSlice>): Partial<PersistedSlice> {
  const clean: Partial<PersistedSlice> = { ...parsed };
  if (Array.isArray(parsed.assets)) {
    clean.assets = parsed.assets
      .filter(
        (a) =>
          !LEGACY_DEMO_ASSET_IDS.has(a.id) &&
          !(a.previewUrl ?? "").startsWith("/src/assets/images/"),
      )
      .map((a) => ({
        ...a,
        previewUrl: isLegacyPlaceholderPreview(a.previewUrl) ? "" : (a.previewUrl ?? ""),
        previewThumbUrl: isLegacyPlaceholderPreview(a.previewThumbUrl)
          ? undefined
          : a.previewThumbUrl,
      }));
  }
  if (Array.isArray(parsed.roots)) {
    clean.roots = parsed.roots.filter((r) => !LEGACY_DEMO_ROOT_IDS.has(r.id));
  }
  if (Array.isArray(parsed.collections)) {
    clean.collections = parsed.collections.filter((c) => !LEGACY_DEMO_COLLECTION_IDS.has(c.id));
  }
  if (Array.isArray(parsed.projects)) {
    clean.projects = parsed.projects
      .filter((p) => !LEGACY_DEMO_PROJECT_IDS.has(p.id))
      .map((p) => ({
        ...p,
        assetIds: (p.assetIds ?? []).filter((id) => !LEGACY_DEMO_ASSET_IDS.has(id)),
      }));
  }
  if (Array.isArray(parsed.savedSearches)) {
    clean.savedSearches = parsed.savedSearches.filter((s) => !LEGACY_DEMO_SEARCH_IDS.has(s.id));
  }
  if (Array.isArray(parsed.relationships)) {
    clean.relationships = parsed.relationships.filter(
      (r) =>
        !LEGACY_DEMO_RELATIONSHIP_IDS.has(r.id) &&
        !LEGACY_DEMO_ASSET_IDS.has(r.fromId) &&
        !LEGACY_DEMO_ASSET_IDS.has(r.toId),
    );
  }
  if (Array.isArray(parsed.versions)) {
    clean.versions = parsed.versions.filter(
      (v) => !LEGACY_DEMO_VERSION_IDS.has(v.id) && !LEGACY_DEMO_ASSET_IDS.has(v.assetId),
    );
  }
  if (Array.isArray(parsed.macros)) {
    clean.macros = parsed.macros.filter((m) => !LEGACY_DEMO_MACRO_IDS.has(m.id));
  }
  if (Array.isArray(parsed.activity)) {
    clean.activity = parsed.activity.filter((a) => !LEGACY_DEMO_ACTIVITY_IDS.has(a.id));
  }
  if (Array.isArray(parsed.nameHistory)) {
    const names: string[] = [];
    for (const raw of parsed.nameHistory) {
      if (typeof raw !== "string") continue;
      const cleanName = raw.trim();
      if (!cleanName || names.includes(cleanName)) continue;
      names.push(cleanName);
    }
    clean.nameHistory = names.slice(-NAME_HISTORY_LIMIT);
  }
  if (Array.isArray(parsed.inbox)) {
    clean.inbox = normalizeInbox(
      parsed.inbox.filter((i) => !LEGACY_DEMO_INBOX_IDS.has(i.id)),
      isTauriDesktop(),
    );
  }
  if (Array.isArray(parsed.notes)) {
    clean.notes = parsed.notes.filter(
      (n) =>
        !LEGACY_DEMO_NOTE_IDS.has(n.id) &&
        !(n.assetId && LEGACY_DEMO_ASSET_IDS.has(n.assetId)),
    );
  }
  if (Array.isArray(parsed.tasks)) {
    clean.tasks = parsed.tasks.filter(
      (t) =>
        !LEGACY_DEMO_TASK_IDS.has(t.id) &&
        !(t.assetId && LEGACY_DEMO_ASSET_IDS.has(t.assetId)),
    );
  }
  if (parsed.startupSettings) {
    clean.startupSettings = normalizeStartupSettings({
      ...DEFAULT_STARTUP_SETTINGS,
      ...parsed.startupSettings,
    });
  }
  return clean;
}

function loadPersisted(): Partial<PersistedSlice> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizePersisted(JSON.parse(raw) as Partial<PersistedSlice>);
  } catch {
    return {};
  }
}

function persistState(slice: PersistedSlice): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slice));
  } catch {
    // Ignore storage quota issues
  }
}

let _desktopUnlisten: (() => void) | null = null;
let _desktopHydrating = false;
// Bumped whenever a full asset window is reloaded so an in-flight progressive
// hydration loop stops appending stale pages.
let _assetReloadToken = 0;

/** First paint only needs enough rows to fill the grid; the rest stream in. */
const HYDRATE_FIRST_PAGE = 250;
const HYDRATE_PAGE_SIZE = 750;
/** Client-side catalog window cap. SQL paging supports far larger libraries. */
const MAX_CLIENT_ASSETS = 5000;
/** Desktop keeps a tiny localStorage cache for instant first paint before SQLite loads. */
const LOCAL_ASSET_CACHE_LIMIT = 24;

async function loadDesktopAssetWindow(firstPage?: {
  items: unknown[];
  totalItems: number;
}): Promise<Asset[]> {
  const out: Asset[] = [];
  const first = firstPage
    ? (firstPage.items as Parameters<typeof fromRustAsset>[0][]).map(fromRustAsset)
    : [];
  out.push(...first);
  const total = firstPage ? firstPage.totalItems : Number.POSITIVE_INFINITY;
  // Page offsets are computed from the page size passed on each call. The
  // first paint uses HYDRATE_FIRST_PAGE rows, so page 1 with the larger page
  // size is fetched next and its already-loaded prefix skipped. Jumping
  // straight to page 2 would skip the rows between the two page sizes.
  const firstPageSize = first.length;
  let page = 1;
  while (out.length < Math.min(total, MAX_CLIENT_ASSETS)) {
    const res = await desktopCommands.listAssetsPaginated("", page, HYDRATE_PAGE_SIZE, true);
    if (res.items.length === 0) break;
    const fresh = sliceHydratedPage(res.items, page, firstPageSize);
    out.push(...fresh.map(fromRustAsset));
    if (res.items.length < HYDRATE_PAGE_SIZE) break;
    page++;
  }
  return out;
}

function syncDesktop(label: string, fn: () => Promise<unknown>): void {
  if (!isTauriDesktop()) return;
  void fn().catch((err) => {
    console.warn(`[Evoury SQLite sync] ${label} failed:`, err);
  });
}

// One long-lived Kaelovun sidecar serves the whole auto-drained queue so
// design apps stay open across rows and close once at queue end/cancel.
let _kaelovunSessionOpen = false;

type KaelovunJobRequest = {
  pluginId: string;
  mode: string;
  inputs: string[];
  options?: Record<string, unknown>;
};

async function runDesktopKaelovunSessionJob(
  req: KaelovunJobRequest,
): Promise<RustPluginJobResult> {
  if (!_kaelovunSessionOpen) {
    await desktopCommands.startKaelovunSession();
    _kaelovunSessionOpen = true;
  }
  try {
    return await desktopCommands.runKaelovunSessionJob(req);
  } catch (err) {
    const msg = errorMessage(err);
    // If the sidecar exited between rows, start a fresh session once.
    if (_kaelovunSessionOpen && /session/i.test(msg)) {
      _kaelovunSessionOpen = false;
      await desktopCommands.startKaelovunSession();
      _kaelovunSessionOpen = true;
      return await desktopCommands.runKaelovunSessionJob(req);
    }
    throw err;
  }
}

async function closeDesktopKaelovunSession(): Promise<void> {
  if (!_kaelovunSessionOpen) return;
  _kaelovunSessionOpen = false;
  try {
    await desktopCommands.closeKaelovunSession();
  } catch (err) {
    console.warn("[Evoury Kaelovun] session close failed:", err);
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function normalizeRootPath(raw: string): string {
  return raw.trim().replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

function mapKeepRuleToRust(rule: KeepRule): "prefer7z" | "keep_smallest" | "keep_newest" {
  if (rule === "smallest") return "keep_smallest";
  if (rule === "newest") return "keep_newest";
  return "prefer7z";
}

interface EvouryState extends PersistedSlice {
  // Navigation & UI chrome
  activeSection: WorkspaceSection;
  activeEngine: EngineId;
  sidebarFilter: SidebarFilter;
  searchQuery: string;
  colorFilter: string | null;
  similarToId: string | null;
  paletteExtracting: boolean;
  sortBy: "modified" | "name" | "size" | "rating";
  viewMode: "grid" | "list";
  gridSize: number;
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  selectedAssetIds: string[];
  activeAssetId: string | null;
  viewerAssetId: string | null;
  viewerTab: string | null;
  compareIds: [string, string] | null;
  commandPaletteOpen: boolean;
  aboutOpen: boolean;
  activeThreadId: string | null;
  toast: { message: string; kind: "info" | "success" | "warning" | "error" } | null;

  // Undo/Redo
  undoStack: { assets: Asset[]; label: string }[];
  redoStack: { assets: Asset[]; label: string }[];

  // Kaelovun live pipeline state
  pipelineState: PipelineProgressState;
  kaelovunLog: KaelovunEvent[];
  namingPrompt: NamingPromptState | null;
  engineHealth: { name: string; ok: boolean; detail: string }[] | null;
  /** True while the user has paused the queue between assets. */
  queuePaused: boolean;
  /** Newest-first durable per-archive reports emitted by the sidecar. */
  archiveReports: KaelovunReport[];
  /** Convert Archives dialog activity (kept in sync with the convert job). */
  convertDialogOpen: boolean;
  convertRunning: boolean;
  convertJobId: string | null;
  convertEvents: KaelovunEvent[];
  convertError: string | null;
  convertCancelled: boolean;
  /** True while a Resume Failed job is running. */
  resumeRunning: boolean;

  // Desktop runtime & SQLite hydration state
  runtimeMode: "tauri" | "web";
  sqliteHydrated: boolean;

  // Internal resolver for interactive naming pause/resume (web fallback only)
  _namingResolver: ((reply: { action: "name" | "skip" | "cancel"; value?: string }) => void) | null;
  _cancelFlag: boolean;
  /** Why the active desktop sidecar job was stopped ("skip" keeps the row queued). */
  _cancelReason: "cancel" | "skip" | null;
  /** True while a Kaelovun sidecar job is running (prevents overlapping jobs). */
  _kaelovunBusy: boolean;
  /** True while the queue is auto-draining every queued inbox row. */
  _kaelovunDraining: boolean;
  /** True after "Use defaults for remaining" for the active sidecar job. */
  _autoNameRemaining: boolean;
  /** Inbox row currently owned by the active sidecar job. */
  _activeInboxId: string | null;
  /** Rust job id of the currently running sidecar job (filled from stream events). */
  _activeKaelovunJobId: string | null;
  /** Append streamed events to convertEvents while a conversion runs. */
  _convertCapture: boolean;

  // Actions
  hydrateFromDesktop: () => Promise<void>;
  launchKaelovunStandalone: () => Promise<void>;
  setSection: (section: WorkspaceSection) => void;
  setSidebarFilter: (filter: SidebarFilter) => void;
  setSearchQuery: (q: string) => void;
  setColorFilter: (hex: string | null) => void;
  setColorTolerance: (tolerance: number) => void;
  setAutoExtractPalettes: (enabled: boolean) => void;
  extractPalettes: (assetIds?: string[], options?: { silent?: boolean; force?: boolean }) => Promise<number>;
  setSimilarToId: (id: string | null) => void;
  setSortBy: (s: EvouryState["sortBy"]) => void;
  setViewMode: (m: "grid" | "list") => void;
  setGridSize: (n: number) => void;
  toggleSidebar: () => void;
  toggleInspector: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  showToast: (message: string, kind?: "info" | "success" | "warning" | "error") => void;
  clearToast: () => void;

  selectAsset: (id: string, multi?: boolean) => void;
  selectAllVisible: (ids: string[]) => void;
  clearSelection: () => void;
  openViewer: (id: string, tab?: string) => void;
  closeViewer: () => void;
  openCompare: (aId: string, bId: string) => void;
  closeCompare: () => void;
  openArchive: (assetId: string) => Promise<void>;
  openStackArchives: (assetId: string) => Promise<void>;

  // Metadata & Undo
  updateAsset: (id: string, patch: Partial<Asset>, label?: string) => void;
  toggleFavorite: (id: string) => void;
  setRating: (id: string, rating: number) => void;
  addTagToAssets: (ids: string[], tag: string) => void;
  batchRenameAssets: (ids: string[], prefix: string, suffix: string) => void;
  applyTemplateToAssets: (ids: string[], templateId: string) => void;
  trashAssets: (ids: string[]) => void;
  restoreAssets: (ids: string[]) => void;
  undo: () => void;
  redo: () => void;
  toggleStackVersions: () => void;
  stackAssets: (sourceId: string, targetId: string) => void;
  unstackAsset: (assetId: string) => void;
  setStackCover: (assetId: string) => void;
  moveStackMember: (assetId: string, direction: -1 | 1) => void;
  batchStackSelected: () => void;
  setStackLabel: (stackKey: string, label: string) => void;
  setSlideLabel: (assetId: string, label: string) => void;
  dismissStackSuggestion: (suggestionId: string) => void;

  // Standalone Notes & Tasks plugins + Engines
  setActiveEngine: (engine: EngineId) => void;
  toggleProjectFont: (projectId: string, fontFile: string) => void;
  addNote: (title: string, category?: StudioNote["category"], assetId?: string | null, projectId?: string | null) => string;
  updateNote: (id: string, patch: Partial<StudioNote>) => void;
  deleteNote: (id: string) => void;
  togglePinNote: (id: string) => void;
  addTask: (input: { title: string; priority: TaskPriority; dueDate?: string; assetId?: string | null; projectId?: string | null }) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  clearCompletedTasks: () => void;

  // Collections / Projects / Basket / Saved Searches / Templates
  addCollection: (name: string, kind: "manual" | "smart", query?: string) => void;
  toggleAssetInCollection: (assetId: string, collectionId: string) => void;
  addProject: (name: string, client: string) => void;
  toggleAssetInProject: (assetId: string, projectId: string) => void;
  toggleBasket: (assetId: string) => void;
  clearBasket: () => void;
  addSavedSearch: (name: string, query: string) => void;
  removeSavedSearch: (id: string) => void;
  addRelationship: (fromId: string, toId: string, kind: Relationship["kind"]) => void;
  addLibraryRoot: (name: string, path: string) => Promise<string | null>;
  updateLibraryRoot: (id: string, name: string, path: string) => Promise<boolean>;
  removeLibraryRoot: (id: string) => Promise<boolean>;
  scanLibraryRoot: (id: string) => Promise<LibraryScanResult | null>;
  togglePlugin: (id: string) => void;
  togglePipelineStage: (pipelineId: string, stageId: string) => void;
  runMacroOnSelected: (macroId: string) => void;
  addMacro: (name: string, action: string, param: string) => void;
  applyWorkstation: (preset: WorkstationPreset) => void;

  // Duplicate resolution
  resolveDuplicateGroup: (
    assetIds: string[],
    rule: KeepRule,
    mergeMeta: boolean,
    recycleLosers: boolean,
  ) => void;

  // Themes & Unified Settings
  setTheme: (themeId: string) => void;
  setLanguage: (lang: LanguageCode) => void;
  saveCustomTheme: (theme: StudioTheme) => void;
  deleteCustomTheme: (themeId: string) => void;
  updateArchivePrefs: (patch: Partial<UnifiedArchivePrefs>) => void;
  resetArchivePrefs: () => Promise<void>;
  updateStartupSettings: (patch: Partial<RustStartupSettings>) => Promise<void>;

  // Kaelovun operations & Inbox
  addInboxFile: (fileName: string, size: number, path?: string, isDir?: boolean) => void;
  removeInboxItem: (id: string) => void;
  checkEngineHealth: () => Promise<void>;
  runDryRunPlan: (assetIds?: string[]) => Promise<void>;
  runIntegritySweep: (assetIds?: string[]) => Promise<void>;
  convertAssetFormat: (assetId: string, target: "7z" | "rar" | "zip" | "smallest") => Promise<void>;
  runKaelovunConvert: (
    options: ConvertRunOptions,
  ) => Promise<{ ok: boolean; cancelled: boolean; jobId: string; error?: string } | null>;
  setConvertDialogOpen: (open: boolean) => void;
  resumeFailedKaelovun: () => Promise<void>;
  regeneratePreview: (assetId: string) => Promise<void>;
  runKaelovunIngest: (inboxItemId?: string) => Promise<void>;
  pauseKaelovunJob: () => Promise<void>;
  resumeKaelovunJob: () => Promise<void>;
  submitNamingReply: (action: "name" | "nameRest" | "skip" | "cancel", value?: string) => Promise<void>;
  cancelKaelovunJob: (reason?: "cancel" | "skip") => void;
  revealPathInFileManager: (filePath: string) => Promise<void>;
  revealLastArchive: () => Promise<void>;
  clearArchiveReports: () => void;
  resetWorkspace: () => Promise<void>;

  // About, Shortcuts, Pagination & AI Assistant
  setAboutOpen: (open: boolean) => void;
  updateShortcut: (id: string, keys: string) => void;
  resetShortcuts: () => void;
  setPageSize: (scope: "library" | "notes" | "tasks" | "fonts" | "health", size: number) => void;
  updateAIConfig: (patch: Partial<AIConfig>) => void;
  createChatThread: (title?: string) => string;
  selectChatThread: (id: string) => void;
  deleteChatThread: (id: string) => void;
  renameChatThread: (id: string, title: string) => void;
  appendChatMessage: (threadId: string, message: ChatMessage) => void;
  updateChatMessage: (threadId: string, messageId: string, patch: Partial<ChatMessage>) => void;
  clearChatThread: (threadId: string) => void;

  // Helper
  _logActivity: (action: string, detail: string, category: ActivityEntry["category"]) => void;
  _save: () => void;
}

const persisted = loadPersisted();
const initialThemeId = persisted.themeId ?? DEFAULT_THEME_ID;
const initialCustomThemes = persisted.customThemes ?? [];
const initialTheme =
  [...initialCustomThemes, ...BUILTIN_THEMES].find((t) => t.id === initialThemeId) ??
  BUILTIN_THEMES.find((t) => t.id === DEFAULT_THEME_ID) ??
  BUILTIN_THEMES[0];

const initialLanguage: LanguageCode =
  persisted.language === "fa" || persisted.language === "de" || persisted.language === "en"
    ? persisted.language
    : DEFAULT_LANGUAGE;

if (typeof document !== "undefined") {
  if (initialTheme) applyThemeToDocument(initialTheme);
  applyLanguageToDocument(initialLanguage);
}
if (initialTheme && isTauriDesktop()) {
  // Align the tray glyph with the persisted theme's logomark color (default #ef8093).
  void desktopCommands.setTrayColor(initialTheme.colors.logo).catch(() => {});
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const paletteInFlight = new Set<string>();
const paletteAttempted = new Set<string>();
let paletteBatchRunning = false;

function paletteFeatureKey(asset: Asset): string {
  return `${asset.id}|${asset.previewThumbUrl ?? ""}|${asset.previewUrl ?? ""}`;
}

function hasVisualFeatures(asset: Asset): boolean {
  return asset.dominantColors.length > 0 && asset.phash.trim().length >= 8;
}

const persistedStartup = normalizeStartupSettings({
  ...DEFAULT_STARTUP_SETTINGS,
  ...(persisted.startupSettings ?? {}),
});
const initialAssets = persisted.assets ?? SEED_ASSETS;

export const useEvouryStore = create<EvouryState>((set, get) => {
  const snapshotAssets = (assets: Asset[]) => assets.map((a) => ({ ...a }));

  // Serialize settings.json writes so overlapping toggles reach the sidecar in
  // order and an older response never overwrites a newer local edit.
  let settingsWriteChain: Promise<void> = Promise.resolve();
  // Monotonic version so stale settings responses never overwrite newer edits.
  let settingsWriteSeq = 0;
  // Same for name-history appends (each returns the full merged list).
  let nameHistoryChain: Promise<void> = Promise.resolve();

  const mergeHistoryLists = (primary: string[], secondary: string[]): string[] => {
    const merged = [...primary];
    for (const raw of secondary) {
      const clean = raw.trim();
      if (!clean || merged.includes(clean)) continue;
      merged.push(clean);
    }
    return merged.slice(-NAME_HISTORY_LIMIT);
  };

  const recordNamingName = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    set((s) => ({ nameHistory: mergeNameHistory(s.nameHistory, clean) }));
    get()._save();
    if (!isTauriDesktop()) return;
    nameHistoryChain = nameHistoryChain.then(async () => {
      try {
        const response = await desktopCommands.kaelovunAddNameHistory(clean);
        const names = parseNameHistoryEvent(response);
        if (names) {
          set((s) => ({ nameHistory: mergeHistoryLists(names, s.nameHistory) }));
          get()._save();
        }
      } catch (err) {
        console.warn("[Evoury Kaelovun] name history save failed:", err);
      }
    });
  };

  const pushEvent = (ev: KaelovunEvent) => {
    const report = ev.event === "report" ? toKaelovunReport(ev) : null;
    set((s) => ({
      kaelovunLog: [ev, ...s.kaelovunLog].slice(0, 120),
      pipelineState: reducePipelineEvent(s.pipelineState, ev),
      ...(report ? { archiveReports: appendArchiveReport(s.archiveReports, report) } : {}),
      ...(ev.event === "queue_paused" ? { queuePaused: true } : {}),
      ...(ev.event === "queue_resumed" ? { queuePaused: false } : {}),
      ...(s._convertCapture ||
      (s.convertJobId !== null && ev.jobId === s.convertJobId)
        ? { convertEvents: [...s.convertEvents, ev] }
        : {}),
    }));
  };

  const ensureJobSummary = (
    jobId: string,
    fallback: NonNullable<KaelovunEvent["summary"]>,
  ) => {
    const hasSummary = get().kaelovunLog.some(
      (ev) => ev.jobId === jobId && ev.event === "summary",
    );
    if (!hasSummary) {
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: fallback,
      });
    }
  };

  return {
    assets: initialAssets,
    roots: persisted.roots ?? SEED_ROOTS,
    collections: persisted.collections ?? SEED_COLLECTIONS,
    projects: persisted.projects ?? SEED_PROJECTS,
    savedSearches: persisted.savedSearches ?? SEED_SAVED_SEARCHES,
    templates: persisted.templates ?? SEED_TEMPLATES,
    relationships: persisted.relationships ?? SEED_RELATIONSHIPS,
    versions: persisted.versions ?? SEED_VERSIONS,
    macros: persisted.macros ?? SEED_MACROS,
    pipelines: persisted.pipelines ?? SEED_PIPELINES,
    plugins: persisted.plugins ?? SEED_PLUGINS,
    shortcuts: mergeShortcutsWithDefaults(persisted.shortcuts),
    activity: persisted.activity ?? SEED_ACTIVITY,
    basketIds: persisted.basketIds ?? [],
    themeId: initialThemeId,
    language: initialLanguage,
    customThemes: initialCustomThemes,
    archivePrefs: {
      ...DEFAULT_ARCHIVE_PREFS,
      ...(persisted.archivePrefs ?? {}),
      convertDefaults: {
        ...DEFAULT_ARCHIVE_PREFS.convertDefaults,
        ...(persisted.archivePrefs?.convertDefaults ?? {}),
      },
    },
    nameHistory: persisted.nameHistory ?? [],
    inbox: normalizeInbox(persisted.inbox ?? SEED_INBOX, isTauriDesktop()),
    stackVersions: persisted.stackVersions ?? true,
    stackLabels: persisted.stackLabels ?? {},
    dismissedStackSuggestions: persisted.dismissedStackSuggestions ?? [],
    autoExtractPalettes: persisted.autoExtractPalettes ?? true,
    colorTolerance:
      typeof persisted.colorTolerance === "number"
        ? Math.max(6, Math.min(70, persisted.colorTolerance))
        : 26,
    viewMode: persisted.viewMode === "list" ? "list" : "grid",
    gridSize:
      typeof persisted.gridSize === "number"
        ? Math.max(150, Math.min(360, persisted.gridSize))
        : 210,
    notes: persisted.notes ?? SEED_NOTES,
    tasks: persisted.tasks ?? SEED_TASKS,
    activeFontsByProject: persisted.activeFontsByProject ?? {},
    aiConfig: { ...DEFAULT_AI_CONFIG, ...(persisted.aiConfig ?? {}) },
    chatThreads: persisted.chatThreads ?? [],
    startupSettings: persistedStartup,
    pageSizes: {
      library: persisted.pageSizes?.library ?? 12,
      notes: persisted.pageSizes?.notes ?? 12,
      tasks: persisted.pageSizes?.tasks ?? 12,
      fonts: persisted.pageSizes?.fonts ?? 12,
      health: persisted.pageSizes?.health ?? 12,
    },

    activeSection: "library",
    activeEngine: "lookforge",
    sidebarFilter: { type: "all" },
    searchQuery: "",
    colorFilter: null,
    similarToId: null,
    paletteExtracting: false,
    sortBy: "modified",
    sidebarOpen: true,
    inspectorOpen: true,
    selectedAssetIds: initialAssets[0] ? [initialAssets[0].id] : [],
    activeAssetId: initialAssets[0]?.id ?? null,
    viewerAssetId: null,
    viewerTab: null,
    compareIds: null,
    commandPaletteOpen: false,
    aboutOpen: false,
    activeThreadId: persisted.chatThreads?.[0]?.id ?? null,
    toast: null,
    undoStack: [],
    redoStack: [],
    pipelineState: INITIAL_PIPELINE_STATE,
    kaelovunLog: [],
    namingPrompt: null,
    engineHealth: null,
    queuePaused: false,
    archiveReports: [],
    convertDialogOpen: false,
    convertRunning: false,
    convertJobId: null,
    convertEvents: [],
    convertError: null,
    convertCancelled: false,
    resumeRunning: false,
    runtimeMode: isTauriDesktop() ? "tauri" : "web",
    sqliteHydrated: false,
    _namingResolver: null,
    _cancelFlag: false,
    _cancelReason: null,
    _kaelovunBusy: false,
    _kaelovunDraining: false,
    _autoNameRemaining: false,
    _activeInboxId: null,
    _activeKaelovunJobId: null,
    _convertCapture: false,

    hydrateFromDesktop: async () => {
      if (!isTauriDesktop() || get().sqliteHydrated || _desktopHydrating) return;
      _desktopHydrating = true;
      try {
        await desktopCommands.cleanupDemoData().catch(() => 0);
        const [
          pageRes,
          rustRoots,
          rustCols,
          rustProjs,
          rustNotes,
          rustTasks,
          rustSearches,
          rustStartup,
          kaelovunSettings,
          kaelovunHistory,
        ] = await Promise.all([
          desktopCommands.listAssetsPaginated("", 1, HYDRATE_FIRST_PAGE, true),
          desktopCommands.listLibraryRoots(),
          desktopCommands.listCollections(),
          desktopCommands.listProjects(),
          desktopCommands.listNotes(),
          desktopCommands.listTasks(),
          desktopCommands.listSavedSearches(),
          desktopCommands.getStartupSettings(),
          desktopCommands.kaelovunGetSettings().catch(() => null),
          desktopCommands.kaelovunGetNameHistory().catch(() => null),
        ]);

        set({ startupSettings: normalizeStartupSettings(rustStartup) });

        if (kaelovunSettings) {
          set((s) => ({
            archivePrefs: mapKaelovunSettingsToPrefs(s.archivePrefs, kaelovunSettings),
          }));
          get()._save();
        }
        const historyNames = parseNameHistoryEvent(kaelovunHistory);
        if (historyNames) {
          set((s) => ({ nameHistory: mergeHistoryLists(historyNames, s.nameHistory) }));
          get()._save();
        }

        if (pageRes.totalItems === 0) {
          // First desktop launch: migrate the clean localStorage workspace into SQLite once.
          const current = get();
          await Promise.all([
            ...current.roots.map((r) =>
              desktopCommands.addLibraryRoot(toRustRoot({ ...r, lastScanAt: "" })),
            ),
            ...current.collections.map((c) => desktopCommands.upsertCollection(toRustCollection(c))),
            ...current.projects.map((p) => desktopCommands.upsertProject(toRustProject(p))),
            ...current.assets.map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
            ...current.notes.map((n) => desktopCommands.upsertNote(toRustNote(n))),
            ...current.tasks.map((t) => desktopCommands.upsertTask(toRustTask(t))),
            ...current.savedSearches.map((s) => desktopCommands.upsertSavedSearch(toRustSavedSearch(s))),
          ]);
          const migratedRoots = await desktopCommands.listLibraryRoots().catch(() => []);
          if (migratedRoots.length > 0) {
            set({ roots: migratedRoots.map(fromRustRoot) });
          }
          set({ runtimeMode: "tauri", sqliteHydrated: true });
        } else {
          const mappedAssets = pageRes.items.map(fromRustAsset);
          const mappedRoots = rustRoots.map(fromRustRoot);
          const mappedCols = rustCols.map(fromRustCollection);
          const mappedProjs = rustProjs.map((p) => fromRustProject(p, mappedAssets));
          const mappedNotes = rustNotes.map(fromRustNote);
          const mappedTasks = rustTasks.map(fromRustTask);
          const mappedSearches = rustSearches.map(fromRustSavedSearch);
          const currentActive = get().activeAssetId;
          const validActive = mappedAssets.some((a) => a.id === currentActive)
            ? currentActive
            : (mappedAssets[0]?.id ?? null);
          // Paint the first page immediately; remaining pages stream in below.
          set({
            assets: mappedAssets,
            roots: mappedRoots.length > 0 ? mappedRoots : get().roots,
            collections: mappedCols,
            projects: mappedProjs,
            notes: mappedNotes,
            tasks: mappedTasks,
            savedSearches: mappedSearches,
            activeAssetId: validActive,
            selectedAssetIds: validActive ? [validActive] : [],
            runtimeMode: "tauri",
            sqliteHydrated: true,
          });

          if (pageRes.totalItems > mappedAssets.length) {
            const token = ++_assetReloadToken;
            const firstPage = {
              items: pageRes.items as unknown[],
              totalItems: pageRes.totalItems,
            };
            void loadDesktopAssetWindow(firstPage)
              .then((allAssets) => {
                if (_assetReloadToken !== token) return;
                if (allAssets.length > mappedAssets.length) {
                  set({ assets: allAssets });
                }
              })
              .catch((err) => {
                console.warn("[Evoury desktop] Background asset load stopped:", err);
              });
          }
        }

        if (!_desktopUnlisten) {
          _desktopUnlisten = await listenEvouryEvents((evt: AtlasEventPayload) => {
            if (evt.kind === "plugin_stream") {
              const p = evt.payload;
              const eventType = typeof p.event === "string" ? p.event : "stage";
              const timestamp = typeof p.timestamp === "string" ? p.timestamp : new Date().toISOString();
              const jobId = typeof p.jobId === "string" ? p.jobId : evt.job_id;
              if (jobId && get()._activeKaelovunJobId !== jobId) {
                set({ _activeKaelovunJobId: jobId });
              }
              if (eventType === "awaiting_name") {
                const sourceFile = typeof p.sourceFile === "string" ? p.sourceFile : "archive";
                const defaultName = typeof p.defaultName === "string" ? p.defaultName : sourceFile;
                const activeInboxId = get()._activeInboxId;
                if (get()._autoNameRemaining) {
                  // The user asked to use default names for the rest of this
                  // batch, so answer this pause immediately without a modal.
                  pushEvent({
                    ...(p as Partial<KaelovunEvent>),
                    event: eventType as KaelovunEvent["event"],
                    jobId,
                    timestamp,
                  } as KaelovunEvent);
                  set((st) => ({
                    inbox: activeInboxId
                      ? st.inbox.map((i) =>
                          i.id === activeInboxId ? { ...i, status: "processing" } : i,
                        )
                      : st.inbox,
                  }));
                  if (activeInboxId) get()._save();
                  recordNamingName(sanitizeNamingValue(defaultName));
                  void desktopCommands
                    .sendPluginNamingReply({
                      action: "name",
                      jobId,
                      value: defaultName,
                    })
                    .catch((err) => {
                      const msg = err instanceof Error ? err.message : String(err);
                      set({ _autoNameRemaining: false, _kaelovunDraining: false });
                      get().cancelKaelovunJob();
                      get().showToast(msg, "error");
                    });
                  return;
                }
                set((st) => ({
                  namingPrompt: {
                    jobId,
                    sourceFile,
                    defaultName,
                    previewUrl: typeof p.previewUrl === "string" ? p.previewUrl : "",
                    previewThumbUrl:
                      typeof p.previewThumbUrl === "string"
                        ? p.previewThumbUrl
                        : typeof p.preview_thumb_url === "string"
                          ? p.preview_thumb_url
                          : undefined,
                    detectedFiles: Array.isArray(p.detectedFiles)
                      ? (p.detectedFiles as NamingPromptState["detectedFiles"])
                      : [],
                    targetFormat: get().archivePrefs.format,
                  },
                  inbox: activeInboxId
                    ? st.inbox.map((i) =>
                        i.id === activeInboxId ? { ...i, status: "awaiting_name" } : i,
                      )
                    : st.inbox,
                }));
                if (activeInboxId) get()._save();
              }
              pushEvent({
                ...(p as Partial<KaelovunEvent>),
                event: eventType as KaelovunEvent["event"],
                jobId,
                timestamp,
              } as KaelovunEvent);
            } else if (evt.kind === "inbox_file_added") {
              const baseName = evt.path.split(/[\\/]/).pop() || evt.path;
              get().addInboxFile(baseName, 0, evt.path);
            } else if (evt.kind === "integrity_progress") {
              const pct = evt.total > 0 ? Math.round((evt.checked / evt.total) * 100) : 100;
              pushEvent({
                event: "stage",
                jobId: evt.job_id,
                timestamp: new Date().toISOString(),
                stage: `Integrity ${evt.checked}/${evt.total}: ${evt.status}`,
                pct,
              });
            } else if (evt.kind === "toast") {
              const level = evt.level === "error" || evt.level === "warning" || evt.level === "success"
                ? evt.level
                : "info";
              get().showToast(evt.message, level);
            }
          });
        }

        if (get().archivePrefs.autoWatchInbox) {
          for (const root of get().roots) {
            if (!root.online || !root.path) continue;
            const sep = root.path.includes("\\") ? "\\" : "/";
            const inboxDir = `${root.path.replace(/[\\/]+$/, "")}${sep}_Inbox`;
            syncDesktop(`startInboxWatcher(${root.id})`, () =>
              desktopCommands.startInboxWatcher(root.id, inboxDir),
            );
          }
        }

      } catch (err) {
        console.warn("[Evoury desktop] Hydration failed, continuing with local fallback:", err);
      } finally {
        _desktopHydrating = false;
      }
    },

    launchKaelovunStandalone: async () => {
      const t = getStrings(get().language);
      if (!isTauriDesktop()) {
        get().showToast(t.kaelovunLaunchNotice, "info");
        return;
      }
      try {
        await desktopCommands.launchKaelovunGui();
        get().showToast(t.kaelovunLaunchNotice, "success");
      } catch (err) {
        get().showToast(err instanceof Error ? err.message : String(err), "error");
      }
    },

    _save: () => {
      const s = get();
      // Once SQLite is the live source on desktop, keep only a small first-page
      // cache in localStorage so saving stays fast at any library size.
      const cacheAssets =
        isTauriDesktop() && s.sqliteHydrated
          ? s.assets.slice(0, LOCAL_ASSET_CACHE_LIMIT)
          : s.assets;
      persistState({
        assets: cacheAssets,
        roots: s.roots,
        collections: s.collections,
        projects: s.projects,
        savedSearches: s.savedSearches,
        templates: s.templates,
        relationships: s.relationships,
        versions: s.versions,
        macros: s.macros,
        pipelines: s.pipelines,
        plugins: s.plugins,
        shortcuts: s.shortcuts,
        activity: s.activity,
        basketIds: s.basketIds,
        themeId: s.themeId,
        language: s.language,
        customThemes: s.customThemes,
        archivePrefs: s.archivePrefs,
        nameHistory: s.nameHistory,
        inbox: s.inbox,
        stackVersions: s.stackVersions,
        stackLabels: s.stackLabels,
        dismissedStackSuggestions: s.dismissedStackSuggestions,
        autoExtractPalettes: s.autoExtractPalettes,
        colorTolerance: s.colorTolerance,
        viewMode: s.viewMode,
        gridSize: s.gridSize,
        notes: s.notes,
        tasks: s.tasks,
        activeFontsByProject: s.activeFontsByProject,
        aiConfig: s.aiConfig,
        chatThreads: s.chatThreads.slice(0, 40),
        startupSettings: s.startupSettings,
        pageSizes: s.pageSizes,
      });
    },

    _logActivity: (action, detail, category) => {
      const entry: ActivityEntry = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        action,
        detail,
        category,
      };
      set((s) => ({ activity: [entry, ...s.activity].slice(0, 80) }));
    },

    setSection: (section) => set({ activeSection: section }),
    setSidebarFilter: (filter) => set({ sidebarFilter: filter, activeSection: "library", similarToId: null }),
    setSearchQuery: (q) => set({ searchQuery: q }),
    setColorFilter: (hex) =>
      set({ colorFilter: hex ? normalizeHexColor(hex) ?? hex : null }),
    setColorTolerance: (tolerance) => {
      set({ colorTolerance: Math.max(6, Math.min(70, Math.round(tolerance))) });
      get()._save();
    },
    setAutoExtractPalettes: (enabled) => {
      set({ autoExtractPalettes: enabled });
      get()._save();
    },
    extractPalettes: async (assetIds, options) => {
      const t = getStrings(get().language);
      if (paletteBatchRunning) {
        if (!options?.silent) get().showToast(t.paletteExtracting, "info");
        return 0;
      }
      const allAssets = get().assets;
      const targets = allAssets.filter((a) => {
        if (a.trashed) return false;
        if (assetIds && !assetIds.includes(a.id)) return false;
        if (!assetThumbSrc(a)) return false;
        if (assetIds) return true;
        if (!options?.force && hasVisualFeatures(a)) return false;
        return true;
      });
      const candidates = targets.filter((a) => {
        const key = paletteFeatureKey(a);
        if (paletteInFlight.has(key)) return false;
        // Background auto-indexing never retries failed previews in a loop, while
        // explicit per-asset or "extract all" actions retry them on demand.
        if (!assetIds && !options?.force && options?.silent && paletteAttempted.has(key)) {
          return false;
        }
        return true;
      });
      if (candidates.length === 0) {
        if (!options?.silent) {
          get().showToast(t.toastNoPalettesFound, "info");
        }
        return 0;
      }

      paletteBatchRunning = true;
      set({ paletteExtracting: true });
      const updates = new Map<string, { dominantColors: string[]; phash: string }>();
      try {
        const queue = [...candidates];
        const worker = async () => {
          while (queue.length > 0) {
            const asset = queue.shift();
            if (!asset) break;
            const key = paletteFeatureKey(asset);
            if (paletteInFlight.has(key)) continue;
            paletteInFlight.add(key);
            paletteAttempted.add(key);
            try {
              const features = await extractAssetImageFeatures(asset);
              if (features && (features.dominantColors.length > 0 || features.phash.length >= 8)) {
                updates.set(asset.id, {
                  dominantColors:
                    features.dominantColors.length > 0
                      ? features.dominantColors
                      : asset.dominantColors,
                  phash: features.phash.length >= 8 ? features.phash : asset.phash,
                });
              }
            } catch {
              // Unreadable / tainted preview: skip and keep any existing features.
            } finally {
              paletteInFlight.delete(key);
            }
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(3, queue.length) }, () => worker()),
        );

        if (updates.size > 0) {
          const changed: Asset[] = [];
          set((s) => ({
            assets: s.assets.map((a) => {
              const u = updates.get(a.id);
              if (!u) return a;
              const updated: Asset = {
                ...a,
                dominantColors: u.dominantColors,
                phash: u.phash,
              };
              updated.autoTags = computeSmartTags(updated);
              changed.push(updated);
              return updated;
            }),
          }));
          syncDesktop("extractPalettes", () =>
            Promise.all(changed.map((a) => desktopCommands.upsertAsset(toRustAsset(a)))),
          );
          get()._save();
        }
        if (!options?.silent) {
          if (updates.size > 0) {
            get().showToast(`${t.toastPaletteExtracted} (${updates.size})`, "success");
          } else {
            get().showToast(t.toastNoPalettesFound, "info");
          }
        }
        return updates.size;
      } finally {
        paletteBatchRunning = false;
        set({ paletteExtracting: false });
      }
    },
    setSimilarToId: (id) => set({ similarToId: id, activeSection: "library" }),
    setSortBy: (sortBy) => set({ sortBy }),
    setViewMode: (viewMode) => {
      set({ viewMode });
      get()._save();
    },
    setGridSize: (gridSize) => {
      set({ gridSize: Math.max(150, Math.min(360, gridSize)) });
      get()._save();
    },
    toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
    toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),
    setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
    showToast: (message, kind = "info") => set({ toast: { message, kind } }),
    clearToast: () => set({ toast: null }),

    selectAsset: (id, multi = false) =>
      set((s) => {
        if (!multi) {
          return { selectedAssetIds: [id], activeAssetId: id };
        }
        const exists = s.selectedAssetIds.includes(id);
        const next = exists
          ? s.selectedAssetIds.filter((x) => x !== id)
          : [...s.selectedAssetIds, id];
        return { selectedAssetIds: next, activeAssetId: id };
      }),
    selectAllVisible: (ids) => set({ selectedAssetIds: ids, activeAssetId: ids[0] ?? null }),
    clearSelection: () => set({ selectedAssetIds: [] }),
    openViewer: (id, tab) => set({ viewerAssetId: id, viewerTab: tab ?? null, activeAssetId: id }),
    closeViewer: () => set({ viewerAssetId: null, viewerTab: null }),
    openCompare: (aId, bId) => set({ compareIds: [aId, bId] }),
    closeCompare: () => set({ compareIds: null }),
    openArchive: async (assetId) => {
      const asset = get().assets.find((a) => a.id === assetId);
      if (!asset) return;
      const t = getStrings(get().language);
      if (!isTauriDesktop()) {
        get().showToast(t.toastOpenArchiveDesktopOnly, "warning");
        return;
      }
      try {
        await desktopCommands.openArchive(asset.archivePath);
      } catch (err) {
        get().showToast(`${t.toastOpenArchiveFailed}: ${errorMessage(err)}`, "error");
      }
    },
    openStackArchives: async (assetId) => {
      const state = get();
      const asset = state.assets.find((a) => a.id === assetId);
      if (!asset) return;
      const t = getStrings(state.language);
      const stackMembers = asset.stackKey
        ? sortStackMembers(
            state.assets.filter((a) => !a.trashed && a.stackKey === asset.stackKey),
          )
        : [];
      const members = stackMembers.length > 0 ? stackMembers : [asset];
      if (!isTauriDesktop()) {
        state.showToast(t.toastOpenArchiveDesktopOnly, "warning");
        return;
      }
      const failures: string[] = [];
      for (const member of members) {
        try {
          await desktopCommands.openArchive(member.archivePath);
        } catch (err) {
          failures.push(`${member.name}: ${errorMessage(err)}`);
        }
      }
      if (failures.length > 0) {
        get().showToast(`${t.toastOpenArchiveFailed}: ${failures[0]}`, "error");
      }
    },

    updateAsset: (id, patch, label = "Update asset") => {
      const prev = snapshotAssets(get().assets);
      let updatedAsset: Asset | null = null;
      set((s) => ({
        undoStack: [{ assets: prev, label }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) => {
          if (a.id !== id) return a;
          const updated = { ...a, ...patch };
          updated.autoTags = computeSmartTags(updated);
          updatedAsset = updated;
          return updated;
        }),
      }));
      if (updatedAsset) {
        syncDesktop(`upsertAsset(${id})`, () =>
          desktopCommands.upsertAsset(toRustAsset(updatedAsset as Asset)),
        );
      }
      get()._save();
    },

    toggleFavorite: (id) => {
      const asset = get().assets.find((a) => a.id === id);
      if (!asset) return;
      get().updateAsset(id, { favorite: !asset.favorite }, "Toggle favorite");
    },

    setRating: (id, rating) => {
      get().updateAsset(id, { rating }, "Set rating");
    },

    addTagToAssets: (ids, rawTag) => {
      const tag = rawTag.trim();
      if (!tag || ids.length === 0) return;
      const prev = snapshotAssets(get().assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: `Add tag "${tag}"` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) =>
          ids.includes(a.id) && !a.tags.includes(tag) ? { ...a, tags: [...a.tags, tag] } : a,
        ),
      }));
      syncDesktop("addTagToAssets", () =>
        Promise.all(
          get().assets.filter((a) => ids.includes(a.id)).map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
        ),
      );
      get()._logActivity("Tagged assets", `Added "${tag}" to ${ids.length} item(s).`, "metadata");
      get().showToast(`${getStrings(get().language).toastAddedTag}: "${tag}" (${ids.length})`, "success");
      get()._save();
    },

    batchRenameAssets: (ids, prefix, suffix) => {
      if (ids.length === 0 || (!prefix && !suffix)) return;
      const prev = snapshotAssets(get().assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: "Batch rename" }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) => {
          if (!ids.includes(a.id)) return a;
          const newName = `${prefix}${a.name}${suffix}`.trim();
          const v = parseVersionInfo(newName);
          return {
            ...a,
            name: newName,
            stableKey: makeStableKey(a.folder, newName),
            stackKey: v.stackKey,
            versionLabel: v.versionLabel,
            versionOrder: v.versionOrder,
          };
        }),
      }));
      syncDesktop("batchRenameAssets", () =>
        Promise.all(
          get().assets.filter((a) => ids.includes(a.id)).map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
        ),
      );
      get()._logActivity("Batch rename", `Renamed ${ids.length} asset(s).`, "metadata");
      get().showToast(`${getStrings(get().language).toastRenamed} (${ids.length})`, "success");
      get()._save();
    },

    applyTemplateToAssets: (ids, templateId) => {
      const tpl = get().templates.find((t) => t.id === templateId);
      if (!tpl || ids.length === 0) return;
      const prev = snapshotAssets(get().assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: `Apply ${tpl.name}` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) =>
          ids.includes(a.id)
            ? {
                ...a,
                tags: Array.from(new Set([...a.tags, ...tpl.tags])),
                rating: Math.max(a.rating, tpl.rating),
                customFields: { ...a.customFields, ...tpl.customFields },
              }
            : a,
        ),
      }));
      syncDesktop("applyTemplateToAssets", () =>
        Promise.all(
          get().assets.filter((a) => ids.includes(a.id)).map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
        ),
      );
      get()._logActivity("Applied template", `Applied "${tpl.name}" to ${ids.length} item(s).`, "metadata");
      get().showToast(`${getStrings(get().language).toastApplied} "${tpl.name}"`, "success");
      get()._save();
    },

    trashAssets: (ids) => {
      if (ids.length === 0) return;
      const prev = snapshotAssets(get().assets);
      const now = new Date().toISOString();
      set((s) => ({
        undoStack: [{ assets: prev, label: `Move ${ids.length} to Recycle Bin` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) => (ids.includes(a.id) ? { ...a, trashed: true, trashedAt: now } : a)),
        selectedAssetIds: s.selectedAssetIds.filter((id) => !ids.includes(id)),
      }));
      syncDesktop("trashAssets", () =>
        Promise.all(
          get().assets.filter((a) => ids.includes(a.id)).map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
        ),
      );
      get()._logActivity("Recycled", `Moved ${ids.length} asset(s) to Recycle Bin.`, "duplicate");
      get().showToast(`${getStrings(get().language).toastMovedTrash} (${ids.length})`, "info");
      get()._save();
    },

    restoreAssets: (ids) => {
      const prev = snapshotAssets(get().assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: "Restore from Recycle Bin" }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) => (ids.includes(a.id) ? { ...a, trashed: false, trashedAt: undefined } : a)),
      }));
      syncDesktop("restoreAssets", () =>
        Promise.all(
          get().assets.filter((a) => ids.includes(a.id)).map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
        ),
      );
      get().showToast(`${getStrings(get().language).toastRestored} (${ids.length})`, "success");
      get()._save();
    },

    undo: () => {
      const { undoStack, assets } = get();
      if (undoStack.length === 0) return;
      const [head, ...rest] = undoStack;
      set((s) => ({
        assets: head.assets,
        undoStack: rest,
        redoStack: [{ assets: snapshotAssets(assets), label: head.label }, ...s.redoStack].slice(0, 20),
      }));
      get().showToast(`${getStrings(get().language).toastUndid}: ${head.label}`, "info");
      get()._save();
    },

    redo: () => {
      const { redoStack, assets } = get();
      if (redoStack.length === 0) return;
      const [head, ...rest] = redoStack;
      set((s) => ({
        assets: head.assets,
        redoStack: rest,
        undoStack: [{ assets: snapshotAssets(assets), label: head.label }, ...s.undoStack].slice(0, 20),
      }));
      get().showToast(`${getStrings(get().language).toastRedid}: ${head.label}`, "info");
      get()._save();
    },

    toggleStackVersions: () => {
      set((s) => ({ stackVersions: !s.stackVersions }));
      get()._save();
    },

    stackAssets: (sourceId, targetId) => {
      if (sourceId === targetId) return;
      const { assets } = get();
      const source = assets.find((a) => a.id === sourceId);
      const target = assets.find((a) => a.id === targetId);
      if (!source || !target) return;
      const { assets: next, stackKey } = computeStackMerge(assets, sourceId, targetId);
      if (!stackKey) return;
      const prev = snapshotAssets(assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: `Stack "${source.name}" with "${target.name}"` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: next,
        stackVersions: true,
        activeAssetId: targetId,
        selectedAssetIds: [targetId],
      }));
      syncDesktop("stackAssets", async () => {
        await desktopCommands.stackAssets([sourceId, targetId], get().stackLabels[stackKey] ?? null);
        await Promise.all(
          next.filter((a) => a.stackKey === stackKey).map((a) => desktopCommands.upsertAsset(toRustAsset(a))),
        );
      });
      get()._logActivity("Stacked versions", `Grouped "${source.name}" with "${target.name}".`, "metadata");
      get().showToast(`${getStrings(get().language).toastStacked}: "${source.name}" + "${target.name}"`, "success");
      get()._save();
    },

    unstackAsset: (assetId) => {
      const { assets } = get();
      const target = assets.find((a) => a.id === assetId);
      if (!target || !target.stackKey) return;
      const prev = snapshotAssets(assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: `Unstack "${target.name}"` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: computeUnstackAsset(assets, assetId),
      }));
      syncDesktop("unstackAsset", () => desktopCommands.unstackAsset(assetId));
      get()._logActivity("Unstacked version", `Separated "${target.name}" from its stack.`, "metadata");
      get().showToast(`${getStrings(get().language).toastUnstacked}: "${target.name}"`, "info");
      get()._save();
    },

    setStackCover: (assetId) => {
      const { assets } = get();
      const target = assets.find((a) => a.id === assetId);
      if (!target || !target.stackKey) return;
      const prev = snapshotAssets(assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: `Set "${target.name}" as cover` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: computeSetStackCover(assets, assetId),
      }));
      get().showToast(`${getStrings(get().language).ariaSetCover}: "${target.name}"`, "success");
      get()._save();
    },

    moveStackMember: (assetId, direction) => {
      const { assets } = get();
      const prev = snapshotAssets(assets);
      set((s) => ({
        undoStack: [{ assets: prev, label: "Reorder stack slides" }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: computeReorderStackMember(assets, assetId, direction),
      }));
      get()._save();
    },

    batchStackSelected: () => {
      const { selectedAssetIds, assets } = get();
      if (selectedAssetIds.length < 2) return;
      const prev = snapshotAssets(assets);
      const anchorId = selectedAssetIds[0];
      let next = assets;
      for (const id of selectedAssetIds.slice(1)) {
        next = computeStackMerge(next, id, anchorId).assets;
      }
      set((s) => ({
        undoStack: [{ assets: prev, label: `Stack ${selectedAssetIds.length} items` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: next,
        stackVersions: true,
        selectedAssetIds: [anchorId],
        activeAssetId: anchorId,
      }));
      get()._logActivity("Stacked versions", `Grouped ${selectedAssetIds.length} selected items.`, "metadata");
      get().showToast(`${getStrings(get().language).toastStackedMany} (${selectedAssetIds.length})`, "success");
      get()._save();
    },

    setStackLabel: (stackKey, rawLabel) => {
      const label = rawLabel.trim();
      set((s) => {
        const next = { ...s.stackLabels };
        if (label) next[stackKey] = label;
        else delete next[stackKey];
        return { stackLabels: next };
      });
      get()._save();
    },

    setSlideLabel: (assetId, rawLabel) => {
      const versionLabel = rawLabel.trim() || null;
      get().updateAsset(assetId, { versionLabel }, "Rename slide label");
    },

    dismissStackSuggestion: (suggestionId) => {
      set((s) => ({
        dismissedStackSuggestions: Array.from(new Set([...s.dismissedStackSuggestions, suggestionId])),
      }));
      get()._save();
    },

    setActiveEngine: (activeEngine) => set({ activeEngine, activeSection: "engines" }),

    toggleProjectFont: (projectId, fontFile) => {
      set((s) => {
        const cur = s.activeFontsByProject[projectId] ?? [];
        const exists = cur.includes(fontFile);
        const next = exists ? cur.filter((f) => f !== fontFile) : [...cur, fontFile];
        return {
          activeFontsByProject: { ...s.activeFontsByProject, [projectId]: next },
        };
      });
      get()._save();
    },

    addNote: (title, category = "general", assetId = null, projectId = null) => {
      const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const note: StudioNote = {
        id,
        title: title.trim() || "Untitled note",
        body: "",
        category,
        pinned: false,
        assetId,
        projectId,
        updatedAt: new Date().toISOString(),
      };
      set((s) => ({ notes: [note, ...s.notes] }));
      syncDesktop("addNote", () => desktopCommands.upsertNote(toRustNote(note)));
      get()._save();
      return id;
    },

    updateNote: (id, patch) => {
      let updatedNote: StudioNote | null = null;
      set((s) => ({
        notes: s.notes.map((n) => {
          if (n.id !== id) return n;
          updatedNote = { ...n, ...patch, updatedAt: new Date().toISOString() };
          return updatedNote;
        }),
      }));
      if (updatedNote) {
        syncDesktop("updateNote", () => desktopCommands.upsertNote(toRustNote(updatedNote as StudioNote)));
      }
      get()._save();
    },

    deleteNote: (id) => {
      set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
      get().showToast(getStrings(get().language).toastDeletedNote, "info");
      get()._save();
    },

    togglePinNote: (id) => {
      let updatedNote: StudioNote | null = null;
      set((s) => ({
        notes: s.notes.map((n) => {
          if (n.id !== id) return n;
          updatedNote = { ...n, pinned: !n.pinned };
          return updatedNote;
        }),
      }));
      if (updatedNote) {
        syncDesktop("togglePinNote", () => desktopCommands.upsertNote(toRustNote(updatedNote as StudioNote)));
      }
      get()._save();
    },

    addTask: ({ title, priority, dueDate, assetId = null, projectId = null }) => {
      const clean = title.trim();
      if (!clean) return;
      const item: TaskItem = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: clean,
        done: false,
        priority,
        dueDate,
        assetId,
        projectId,
        createdAt: new Date().toISOString(),
      };
      set((s) => ({ tasks: [item, ...s.tasks] }));
      syncDesktop("addTask", () => desktopCommands.upsertTask(toRustTask(item)));
      get().showToast(getStrings(get().language).toastTaskAdded, "success");
      get()._save();
    },

    toggleTask: (id) => {
      let updatedTask: TaskItem | null = null;
      set((s) => ({
        tasks: s.tasks.map((t) => {
          if (t.id !== id) return t;
          updatedTask = { ...t, done: !t.done };
          return updatedTask;
        }),
      }));
      if (updatedTask) {
        syncDesktop("toggleTask", () => desktopCommands.upsertTask(toRustTask(updatedTask as TaskItem)));
      }
      get()._save();
    },

    deleteTask: (id) => {
      set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
      get()._save();
    },

    clearCompletedTasks: () => {
      set((s) => ({ tasks: s.tasks.filter((t) => !t.done) }));
      get().showToast(getStrings(get().language).toastClearedTasks, "info");
      get()._save();
    },

    addCollection: (name, kind, query) => {
      const clean = name.trim();
      if (!clean) return;
      const col: Collection = {
        id: `col-${Date.now()}`,
        name: clean,
        kind,
        query: kind === "smart" ? query : undefined,
      };
      set((s) => ({ collections: [...s.collections, col] }));
      syncDesktop("addCollection", () => desktopCommands.upsertCollection(toRustCollection(col)));
      get().showToast(`${getStrings(get().language).toastCreatedCollection}: "${clean}"`, "success");
      get()._save();
    },

    toggleAssetInCollection: (assetId, collectionId) => {
      const asset = get().assets.find((a) => a.id === assetId);
      if (!asset) return;
      const has = asset.collectionIds.includes(collectionId);
      get().updateAsset(assetId, {
        collectionIds: has
          ? asset.collectionIds.filter((c) => c !== collectionId)
          : [...asset.collectionIds, collectionId],
      });
    },

    addProject: (name, client) => {
      if (!name.trim()) return;
      const p: Project = {
        id: `proj-${Date.now()}`,
        name: name.trim(),
        client: client.trim() || "Internal",
        status: "active",
        assetIds: [],
      };
      set((s) => ({ projects: [...s.projects, p] }));
      syncDesktop("addProject", () => desktopCommands.upsertProject(toRustProject(p)));
      get().showToast(`${getStrings(get().language).toastCreatedProject}: "${p.name}"`, "success");
      get()._save();
    },

    toggleAssetInProject: (assetId, projectId) => {
      const asset = get().assets.find((a) => a.id === assetId);
      if (!asset) return;
      const has = asset.projectIds.includes(projectId);
      get().updateAsset(assetId, {
        projectIds: has
          ? asset.projectIds.filter((p) => p !== projectId)
          : [...asset.projectIds, projectId],
      });
      set((s) => ({
        projects: s.projects.map((p) =>
          p.id !== projectId
            ? p
            : {
                ...p,
                assetIds: has ? p.assetIds.filter((id) => id !== assetId) : [...p.assetIds, assetId],
              },
        ),
      }));
      get()._save();
    },

    toggleBasket: (assetId) => {
      set((s) => ({
        basketIds: s.basketIds.includes(assetId)
          ? s.basketIds.filter((id) => id !== assetId)
          : [...s.basketIds, assetId],
      }));
      get()._save();
    },

    clearBasket: () => {
      set({ basketIds: [] });
      get()._save();
    },

    addSavedSearch: (name, query) => {
      if (!name.trim() || !query.trim()) return;
      const item: SavedSearch = { id: `ss-${Date.now()}`, name: name.trim(), query: query.trim() };
      set((s) => ({
        savedSearches: [...s.savedSearches, item],
      }));
      syncDesktop("addSavedSearch", () => desktopCommands.upsertSavedSearch(toRustSavedSearch(item)));
      get().showToast(`${getStrings(get().language).toastSavedSearch}: "${name.trim()}"`, "success");
      get()._save();
    },

    removeSavedSearch: (id) => {
      set((s) => ({ savedSearches: s.savedSearches.filter((x) => x.id !== id) }));
      get()._save();
    },

    addRelationship: (fromId, toId, kind) => {
      if (fromId === toId) return;
      set((s) => ({
        relationships: [...s.relationships, { id: `rel-${Date.now()}`, fromId, toId, kind }],
      }));
      get().showToast(getStrings(get().language).toastLinkedAssets, "success");
      get()._save();
    },

    addLibraryRoot: async (name, path) => {
      const trimmedName = name.trim();
      const trimmedPath = path.trim();
      if (!trimmedName || !trimmedPath) return null;
      const t = getStrings(get().language);
      const existing = get().roots;
      if (existing.some((r) => normalizeRootPath(r.path) === normalizeRootPath(trimmedPath))) {
        get().showToast(`${t.toastLibraryDuplicate}: "${trimmedName}"`, "warning");
        return null;
      }
      const root: LibraryRoot = {
        id: `root-${Date.now()}`,
        name: trimmedName,
        path: trimmedPath,
        online: true,
        lastScanAt: "",
      };
      if (isTauriDesktop()) {
        try {
          await desktopCommands.addLibraryRoot(toRustRoot(root));
        } catch (err) {
          get().showToast(errorMessage(err), "error");
          return null;
        }
      }
      set((s) => ({
        roots: [...s.roots, root],
      }));
      get()._logActivity("Added library root", `${trimmedName} (${trimmedPath})`, "catalog");
      get().showToast(`${t.toastRegisteredLibrary}: "${trimmedName}"`, "success");
      get()._save();
      return root.id;
    },

    updateLibraryRoot: async (id, name, path) => {
      const trimmedName = name.trim();
      const trimmedPath = path.trim();
      if (!trimmedName || !trimmedPath) return false;
      const t = getStrings(get().language);
      const current = get().roots.find((r) => r.id === id);
      if (!current) return false;
      const duplicate = get().roots.some(
        (r) => r.id !== id && normalizeRootPath(r.path) === normalizeRootPath(trimmedPath),
      );
      if (duplicate) {
        get().showToast(`${t.toastLibraryDuplicate}: "${trimmedName}"`, "warning");
        return false;
      }
      const pathChanged = normalizeRootPath(current.path) !== normalizeRootPath(trimmedPath);
      const updated: LibraryRoot = {
        ...current,
        name: trimmedName,
        path: trimmedPath,
        lastScanAt: pathChanged ? "" : current.lastScanAt,
      };
      if (isTauriDesktop()) {
        try {
          await desktopCommands.updateLibraryRoot(toRustRoot(updated));
        } catch (err) {
          get().showToast(errorMessage(err), "error");
          return false;
        }
      }
      set((s) => ({
        roots: s.roots.map((r) => (r.id === id ? updated : r)),
      }));
      get()._logActivity("Updated library root", `${trimmedName} (${trimmedPath})`, "catalog");
      get().showToast(`${t.toastLibraryUpdated}: "${trimmedName}"`, "success");
      get()._save();
      return true;
    },

    removeLibraryRoot: async (id) => {
      const t = getStrings(get().language);
      const existing = get().roots.find((r) => r.id === id);
      if (!existing) return false;
      if (isTauriDesktop()) {
        try {
          await desktopCommands.removeLibraryRoot(id);
        } catch (err) {
          get().showToast(errorMessage(err), "error");
          return false;
        }
      }
      set((s) => {
        const removedIds = new Set(s.assets.filter((a) => a.rootId === id).map((a) => a.id));
        const assets = s.assets.filter((a) => a.rootId !== id);
        const activeAssetId = s.activeAssetId && removedIds.has(s.activeAssetId)
          ? (assets[0]?.id ?? null)
          : s.activeAssetId;
        const selected = s.selectedAssetIds.filter((assetId) => !removedIds.has(assetId));
        const sidebarFilter =
          s.sidebarFilter.type === "root" && s.sidebarFilter.rootId === id
            ? ({ type: "all" } as const)
            : s.sidebarFilter;
        return {
          roots: s.roots.filter((r) => r.id !== id),
          assets,
          basketIds: s.basketIds.filter((assetId) => !removedIds.has(assetId)),
          activeAssetId,
          selectedAssetIds:
            selected.length > 0 ? selected : activeAssetId ? [activeAssetId] : [],
          viewerAssetId:
            s.viewerAssetId && removedIds.has(s.viewerAssetId) ? null : s.viewerAssetId,
          compareIds:
            s.compareIds && (removedIds.has(s.compareIds[0]) || removedIds.has(s.compareIds[1]))
              ? null
              : s.compareIds,
          sidebarFilter,
        };
      });
      get()._logActivity("Removed library root", `${existing.name} (${existing.path})`, "catalog");
      get().showToast(`${t.toastLibraryRemoved}: "${existing.name}"`, "success");
      get()._save();
      return true;
    },

    scanLibraryRoot: async (id) => {
      const t = getStrings(get().language);
      if (!isTauriDesktop()) {
        get().showToast(t.toastScanDesktopOnly, "info");
        return null;
      }
      try {
        const result = await desktopCommands.scanLibraryRoot(id);
        const token = ++_assetReloadToken;
        const [mappedAssets, rustRoots] = await Promise.all([
          loadDesktopAssetWindow(),
          desktopCommands.listLibraryRoots(),
        ]);
        if (_assetReloadToken !== token) {
          get()._save();
          return result;
        }
        const mappedRoots = rustRoots.map(fromRustRoot);
        set((s) => {
          const assetIds = new Set(mappedAssets.map((a) => a.id));
          const validActive =
            s.activeAssetId && assetIds.has(s.activeAssetId)
              ? s.activeAssetId
              : (mappedAssets[0]?.id ?? null);
          const selected = s.selectedAssetIds.filter((assetId) => assetIds.has(assetId));
          return {
            assets: mappedAssets,
            roots: mappedRoots.length > 0 ? mappedRoots : s.roots,
            activeAssetId: validActive,
            selectedAssetIds:
              selected.length > 0 ? selected : validActive ? [validActive] : [],
            viewerAssetId:
              s.viewerAssetId && assetIds.has(s.viewerAssetId) ? s.viewerAssetId : null,
          };
        });
        const name =
          mappedRoots.find((r) => r.id === id)?.name ??
          get().roots.find((r) => r.id === id)?.name ??
          result.path;
        const summary = `+${result.added} / ~${result.updated} / -${result.removed}`;
        get()._logActivity(t.toastScannedLibrary, `${name} (${summary})`, "catalog");
        get().showToast(`${t.toastScannedLibrary}: ${name} (${summary})`, "success");
        get()._save();
        return result;
      } catch (err) {
        get().showToast(`${t.toastLibraryScanFailed}: ${errorMessage(err)}`, "error");
        return null;
      }
    },

    togglePlugin: (id) => {
      set((s) => ({
        plugins: s.plugins.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
      }));
      get()._save();
    },

    togglePipelineStage: (pipelineId, stageId) => {
      set((s) => ({
        pipelines: s.pipelines.map((p) =>
          p.id !== pipelineId
            ? p
            : {
                ...p,
                stages: p.stages.map((st) =>
                  st.id === stageId ? { ...st, enabled: !st.enabled } : st,
                ),
              },
        ),
      }));
      get()._save();
    },

    runMacroOnSelected: (macroId) => {
      const macro = get().macros.find((m) => m.id === macroId);
      const ids = get().selectedAssetIds;
      if (!macro || ids.length === 0) {
        get().showToast(getStrings(get().language).toastSelectAssetFirst, "warning");
        return;
      }
      for (const step of macro.steps) {
        if (step.action === "tag.add") get().addTagToAssets(ids, step.param);
        if (step.action === "rating.set") {
          const r = parseInt(step.param, 10) || 5;
          ids.forEach((id) => get().setRating(id, r));
        }
        if (step.action === "kaelovun.verify") {
          void get().runIntegritySweep(ids);
        }
        if (step.action === "kaelovun.convert" && ids[0]) {
          void get().convertAssetFormat(ids[0], (step.param as "7z" | "smallest") || "smallest");
        }
      }
      get()._logActivity("Ran macro", `"${macro.name}" on ${ids.length} item(s).`, "kaelovun");
    },

    addMacro: (name, action, param) => {
      if (!name.trim()) return;
      const m: MacroRecording = {
        id: `mac-${Date.now()}`,
        name: name.trim(),
        steps: [{ action, param: param.trim() || "default" }],
        createdAt: new Date().toISOString(),
      };
      set((s) => ({ macros: [...s.macros, m] }));
      get().showToast(`${getStrings(get().language).toastRecordedMacro}: "${m.name}"`, "success");
      get()._save();
    },

    applyWorkstation: (preset) => {
      set({
        sidebarOpen: preset.sidebarOpen,
        inspectorOpen: preset.inspectorOpen,
        gridSize: preset.gridSize,
        viewMode: preset.viewMode,
        stackVersions: preset.stackVersions,
      });
      get().showToast(`${getStrings(get().language).toastApplied} "${preset.name}"`, "info");
    },

    resolveDuplicateGroup: (assetIds, rule, mergeMeta, recycleLosers) => {
      const group = get().assets.filter((a) => !a.trashed && assetIds.includes(a.id));
      if (group.length < 2) return;
      const prev = snapshotAssets(get().assets);
      const keep = pickKeepCandidate(group, rule);
      const losers = group.filter((a) => a.id !== keep.id);
      const merged = mergeMeta ? mergeAssetMetadata(keep, losers) : keep;
      const loserIds = new Set(losers.map((l) => l.id));
      const now = new Date().toISOString();

      set((s) => ({
        undoStack: [{ assets: prev, label: `Resolve duplicate (${rule})` }, ...s.undoStack].slice(0, 20),
        redoStack: [],
        assets: s.assets.map((a) => {
          if (a.id === keep.id) return merged;
          if (recycleLosers && loserIds.has(a.id)) return { ...a, trashed: true, trashedAt: now };
          return a;
        }),
      }));
      syncDesktop("resolveDuplicateGroup", () =>
        desktopCommands.resolveDuplicates(assetIds, mapKeepRuleToRust(rule), mergeMeta),
      );
      get()._logActivity(
        "Resolved duplicates",
        `Kept "${keep.name}.${keep.archiveFormat}" (${rule})${mergeMeta ? ", merged metadata" : ""}${recycleLosers ? `, recycled ${losers.length}` : ""}.`,
        "duplicate",
      );
      get().showToast(
        `Kept "${keep.name}.${keep.archiveFormat}"${recycleLosers ? ` and recycled ${losers.length}` : ""}`,
        "success",
      );
      get()._save();
    },

    setTheme: (themeId) => {
      const all = [...get().customThemes, ...BUILTIN_THEMES];
      const theme = all.find((t) => t.id === themeId);
      if (!theme) return;
      applyThemeToDocument(theme);
      if (isTauriDesktop()) {
        // Keep the tray logomark in sync with the active theme's colors.logo.
        void desktopCommands.setTrayColor(theme.colors.logo).catch(() => {});
      }
      set({ themeId: theme.id });
      get()._logActivity("Synced theme", `Applied "${theme.name}" across Evoury & Kaelovun.`, "theme");
      get()._save();
    },

    setLanguage: (language) => {
      applyLanguageToDocument(language);
      set({ language });
      get()._save();
      get().showToast(getStrings(language).languageChangedToast, "success");
    },

    saveCustomTheme: (theme) => {
      set((s) => ({
        customThemes: [theme, ...s.customThemes.filter((t) => t.id !== theme.id)],
      }));
      get().setTheme(theme.id);
    },

    deleteCustomTheme: (themeId) => {
      set((s) => ({ customThemes: s.customThemes.filter((t) => t.id !== themeId) }));
      if (get().themeId === themeId) get().setTheme(DEFAULT_THEME_ID);
      get()._save();
    },

    updateArchivePrefs: (patch) => {
      const base = get().archivePrefs;
      const clean = sanitizeArchivePrefsPatch(patch, base);
      if (Object.keys(clean).length === 0) return;
      set((s) => ({ archivePrefs: { ...s.archivePrefs, ...clean } }));
      get()._save();
      if (!isTauriDesktop()) return;
      const values = prefsToKaelovunSettings(get().archivePrefs);
      const seq = ++settingsWriteSeq;
      settingsWriteChain = settingsWriteChain.then(async () => {
        try {
          const response = await desktopCommands.kaelovunApplySettings(values, false);
          if (seq !== settingsWriteSeq) return;
          set((s) => ({
            archivePrefs: mapKaelovunSettingsToPrefs(s.archivePrefs, response),
          }));
          get()._save();
        } catch (err) {
          console.warn("[Evoury Kaelovun] settings save failed:", err);
          if (seq === settingsWriteSeq) {
            get().showToast(errorMessage(err), "error");
          }
        }
      });
    },

    resetArchivePrefs: async () => {
      const defaults: UnifiedArchivePrefs = {
        ...DEFAULT_ARCHIVE_PREFS,
        convertDefaults: { ...DEFAULT_ARCHIVE_PREFS.convertDefaults },
      };
      set({ archivePrefs: defaults });
      get()._save();
      const t = getStrings(get().language);
      if (!isTauriDesktop()) {
        get().showToast(t.toastSettingsReset, "info");
        return;
      }
      let error: string | null = null;
      const seq = ++settingsWriteSeq;
      settingsWriteChain = settingsWriteChain.then(async () => {
        try {
          const response = await desktopCommands.kaelovunApplySettings({}, true);
          if (seq !== settingsWriteSeq) return;
          set((s) => ({
            archivePrefs: mapKaelovunSettingsToPrefs(s.archivePrefs, response),
          }));
          get()._save();
        } catch (err) {
          error = errorMessage(err);
          console.warn("[Evoury Kaelovun] settings reset failed:", err);
        }
      });
      await settingsWriteChain;
      if (error) get().showToast(error, "error");
      else get().showToast(t.toastSettingsReset, "info");
    },

    updateStartupSettings: async (patch) => {
      const previous = get().startupSettings;
      const next = applyStartupPatch(previous, patch);
      set({ startupSettings: next });
      get()._save();
      if (!isTauriDesktop()) return;
      try {
        const applied = normalizeStartupSettings(
          await desktopCommands.setStartupSettings(next),
        );
        set({ startupSettings: applied });
        get()._save();
      } catch (err) {
        set({ startupSettings: previous });
        get()._save();
        get().showToast(err instanceof Error ? err.message : String(err), "error");
      }
    },

    addInboxFile: (fileName, size, path, isDir) => {
      const ext = isDir ? "" : (fileName.split(".").pop()?.toLowerCase() ?? "");
      const detectedType: InboxItem["detectedType"] = isDir
        ? "folder"
        : ["psd", "psb", "ai", "eps", "indd", "indt", "afphoto", "afdesign", "afpub"].includes(ext)
          ? "design"
          : ["zip", "rar", "7z", "tar", "gz", "tgz", "tar.gz"].includes(ext)
            ? "archive"
            : ["png", "jpg", "jpeg", "avif", "webp"].includes(ext)
              ? "image"
              : "unknown";
      const item: InboxItem = {
        id: `inbox-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        fileName,
        size,
        ...(path ? { path } : {}),
        ext,
        detectedType,
        addedAt: new Date().toISOString(),
        status: "queued",
      };
      const before = get().inbox;
      const next = upsertInboxItem(before, item);
      if (next === before) return;
      set({ inbox: next });
      get()._save();
      if (get().archivePrefs.autoWatchInbox) {
        void get().runKaelovunIngest();
      }
    },

    removeInboxItem: (id) => {
      set((s) => ({ inbox: s.inbox.filter((i) => i.id !== id) }));
      get()._save();
    },

    checkEngineHealth: async () => {
      const jobId = `health-${Date.now()}`;
      pushEvent({ event: "start", jobId, timestamp: new Date().toISOString(), stage: "Engine health check" });
      if (isTauriDesktop()) {
        try {
          const checks = await desktopCommands.pluginHealth("kaelovun");
          set({ engineHealth: checks });
          pushEvent({
            event: "health",
            jobId,
            timestamp: new Date().toISOString(),
            ok: checks.every((c) => c.ok),
            checks,
            message: "Completed live Rust/sidecar engine health probe.",
          });
          pushEvent({
            event: "summary",
            jobId,
            timestamp: new Date().toISOString(),
            summary: { processed: checks.length, failed: checks.filter((c) => !c.ok).length, warnings: 0, savedBytes: 0, durationSec: 0.1 },
          });
          get().showToast(getStrings(get().language).toastHealthComplete, "success");
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const checks = [{ name: "kaelovun-cli (--json)", ok: false, detail: msg }];
          set({ engineHealth: checks });
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          get().showToast(msg, "error");
          return;
        }
      }
      await delay(280);
      const prefs = get().archivePrefs;
      const checks = [
        { name: "kaelovun-cli (--json)", ok: true, detail: `${EVOURY_VERSION_TAG} NDJSON protocol ready (desktop Tauri workspace)` },
        { name: "Sidecar default", ok: prefs.writeSidecar, detail: prefs.writeSidecar ? "write_sidecar = true (.kaelovun.json enabled)" : "Disabled. Turn on in Settings." },
        { name: "7-Zip / Archive backend", ok: true, detail: "Available for RAR/7z/ZIP listing and single-file peek" },
        { name: "Adobe COM (Photoshop / AI)", ok: prefs.engine === "adobe", detail: "Windows-only COM bridge via desktop kaelovun-cli" },
        { name: "Affinity MCP Server", ok: prefs.engine === "affinity", detail: "Unified Affinity 3.2+ FileSystem permission required" },
      ];
      set({ engineHealth: checks });
      pushEvent({
        event: "health",
        jobId,
        timestamp: new Date().toISOString(),
        ok: true,
        checks,
        message: "Completed engine reachability probe.",
      });
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: { processed: checks.length, failed: 0, warnings: 0, savedBytes: 0, durationSec: 0.3 },
      });
      get().showToast(getStrings(get().language).toastHealthComplete, "success");
    },

    runDryRunPlan: async (assetIds) => {
      const jobId = `plan-${Date.now()}`;
      const prefs = get().archivePrefs;
      const targets = assetIds?.length
        ? get().assets.filter((a) => assetIds.includes(a.id))
        : get().assets.filter((a) => !a.trashed).slice(0, 4);
      pushEvent({ event: "start", jobId, timestamp: new Date().toISOString(), stage: "Dry-run plan (--plan)" });
      if (isTauriDesktop()) {
        try {
          const result = await desktopCommands.runPluginJob({
            pluginId: "kaelovun",
            mode: "plan",
            inputs: targets.map((a) => a.archivePath),
            options: {
              format: prefs.format,
              level: prefs.level,
              verify: prefs.verify,
              writeSidecar: prefs.writeSidecar,
            },
          });
          ensureJobSummary(
            result.jobId,
            result.summary ?? {
              processed: result.success ? targets.length : 0,
              failed: result.success ? 0 : 1,
              warnings: result.warningCount,
              savedBytes: 0,
              durationSec: 0,
            },
          );
          if (!result.success) {
            const msg = result.error ?? `${getStrings(get().language).toastDryRunReady}: failed`;
            pushEvent({ event: "error", jobId: result.jobId, timestamp: new Date().toISOString(), message: msg });
            get().showToast(msg, "error");
            return;
          }
          get().showToast(`${getStrings(get().language).toastDryRunReady} (${targets.length})`, "info");
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          ensureJobSummary(jobId, { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 0 });
          get().showToast(msg, "error");
          return;
        }
      }
      await delay(200);
      for (const a of targets) {
        pushEvent({
          event: "plan_item",
          jobId,
          timestamp: new Date().toISOString(),
          assetName: a.name,
          format: prefs.format === "smallest" ? "7z" : prefs.format,
          message: `${a.name}.${a.archiveFormat} -> ${prefs.format} (level: ${prefs.level}, verify: ${prefs.verify}, sidecar: ${prefs.writeSidecar})`,
        });
      }
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: { processed: targets.length, failed: 0, warnings: 0, savedBytes: 0, durationSec: 0.2 },
      });
      get().showToast(`${getStrings(get().language).toastDryRunReady} (${targets.length})`, "info");
    },

    runIntegritySweep: async (assetIds) => {
      set({ _cancelFlag: false });
      const jobId = `verify-${Date.now()}`;
      const targets = assetIds?.length
        ? get().assets.filter((a) => assetIds.includes(a.id))
        : get().assets.filter((a) => !a.trashed);
      pushEvent({ event: "start", jobId, timestamp: new Date().toISOString(), stage: "Verify integrity (--verify-only)" });
      if (isTauriDesktop()) {
        try {
          const verifiedCount = await desktopCommands.runIntegritySweep(targets.map((a) => a.id));
          const token = ++_assetReloadToken;
          const mapped = await loadDesktopAssetWindow();
          if (_assetReloadToken === token) {
            set({ assets: mapped });
          }
          pushEvent({
            event: "summary",
            jobId,
            timestamp: new Date().toISOString(),
            summary: {
              processed: targets.length,
              failed: Math.max(0, targets.length - verifiedCount),
              warnings: 0,
              savedBytes: 0,
              durationSec: 0.4,
            },
          });
          get()._logActivity("Integrity sweep", `Verified ${verifiedCount}/${targets.length} package(s) via Rust CRC32/SHA-256.`, "integrity");
          get().showToast(`${getStrings(get().language).toastVerifiedCount} (${verifiedCount}/${targets.length})`, "success");
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          get().showToast(msg, "error");
          return;
        }
      }
      let repaired = 0;
      for (let i = 0; i < targets.length; i++) {
        if (get()._cancelFlag) {
          pushEvent({ event: "warning", jobId, timestamp: new Date().toISOString(), message: "Verification cancelled by user." });
          break;
        }
        const a = targets[i];
        pushEvent({
          event: "stage",
          jobId,
          timestamp: new Date().toISOString(),
          stage: `Verifying ${a.name}`,
          pct: Math.round(((i + 1) / Math.max(1, targets.length)) * 95),
        });
        await delay(180);
        const now = new Date().toISOString();
        const isOk = a.integrity !== "crc_mismatch" && a.integrity !== "corrupt";
        pushEvent({
          event: "verify_result",
          jobId,
          timestamp: now,
          assetName: a.name,
          ok: isOk,
          message: isOk ? `CRC32 OK (${a.contents.length} entries)` : `CRC32 mismatch detected in ${a.name}`,
        });
        if (a.integrity === "unverified") {
          repaired++;
          get().updateAsset(a.id, { integrity: "verified", lastVerifiedAt: now }, "Verify integrity");
        } else {
          set((s) => ({
            assets: s.assets.map((x) => (x.id === a.id ? { ...x, lastVerifiedAt: now } : x)),
          }));
        }
      }
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: { processed: targets.length, failed: 0, warnings: targets.filter((t) => t.integrity === "crc_mismatch").length, savedBytes: 0, durationSec: Number((targets.length * 0.18).toFixed(1)) },
      });
      get()._logActivity("Integrity sweep", `Verified ${targets.length} package(s); marked ${repaired} newly verified.`, "integrity");
      get().showToast(`${getStrings(get().language).toastVerifiedCount} (${targets.length})`, "success");
      get()._save();
    },

    convertAssetFormat: async (assetId, target) => {
      const asset = get().assets.find((a) => a.id === assetId);
      if (!asset) return;
      const jobId = `convert-${Date.now()}`;
      const chosen: ArchiveFormat = target === "smallest" ? "7z" : target;
      const t = getStrings(get().language);
      pushEvent({ event: "start", jobId, timestamp: new Date().toISOString(), stage: `Convert ${asset.name} -> ${target}` });
      if (isTauriDesktop()) {
        try {
          const convertPrefs = get().archivePrefs;
          const defaults = convertPrefs.convertDefaults;
          const options: ConvertRunOptions = {
            inputs: [asset.archivePath],
            target,
            level: convertPrefs.level,
            verify: defaults.paranoid ? "paranoid" : convertPrefs.verify,
            writeSidecar: convertPrefs.writeSidecar,
            original: convertPrefs.keepOriginalOnConvert ? "keep" : convertPrefs.afterConvert,
            onlyIfSmaller: defaults.onlyIfSmaller,
            recursive: defaults.recursive,
            password: "",
            dryRun: false,
            outputDir: defaults.outputDir,
            noCleanup: convertPrefs.noCleanup,
          };
          const result = await desktopCommands.runPluginJob({
            pluginId: "kaelovun",
            mode: "convert",
            inputs: [asset.archivePath],
            options: buildKaelovunConvertJobOptions(options),
          });
          if (result.cancelled) {
            pushEvent({
              event: "cancelled",
              jobId: result.jobId,
              timestamp: new Date().toISOString(),
              message: "Conversion cancelled.",
            });
            get().showToast(t.toastCancellingJob, "warning");
            return;
          }
          ensureJobSummary(
            result.jobId,
            result.summary ?? {
              processed: result.success ? 1 : 0,
              failed: result.success ? 0 : 1,
              warnings: result.warningCount,
              savedBytes: 0,
              durationSec: 0,
            },
          );
          if (!result.success) {
            const msg = result.error ?? `Conversion to ${target} failed`;
            const hasError = get().kaelovunLog.some(
              (ev) => ev.jobId === result.jobId && ev.event === "error",
            );
            if (!hasError) {
              pushEvent({ event: "error", jobId: result.jobId, timestamp: new Date().toISOString(), message: msg });
            }
            get().showToast(msg, "error");
            return;
          }
          // Streamed report/verify events can arrive just after the command
          // resolves; give the listener a moment so "smallest" resolves to the
          // format that actually won.
          await delay(140);
          const convertedEvent = get().kaelovunLog.find(
            (ev) =>
              ev.jobId === result.jobId &&
              (ev.event === "verify_result" || ev.event === "report") &&
              typeof ev.output === "string" &&
              ev.output.length > 0,
          );
          const report = get().archiveReports.find(
            (r) => r.jobId === result.jobId && typeof r.archive === "string" && r.archive.length > 0,
          );
          const newPath =
            convertedEvent?.output ??
            report?.archive ??
            asset.archivePath.replace(/\.(7z|rar|zip|tar\.gz|tgz)$/i, `.${chosen}`);
          const actualFormat: ArchiveFormat = /\.rar$/i.test(newPath)
            ? "rar"
            : /\.zip$/i.test(newPath)
              ? "zip"
              : /\.(tar\.gz|tgz|tar)$/i.test(newPath)
                ? "tar"
                : "7z";
          const outBytes =
            typeof convertedEvent?.archiveBytes === "number" && convertedEvent.archiveBytes > 0
              ? convertedEvent.archiveBytes
              : report && report.archiveBytes > 0
                ? report.archiveBytes
                : asset.fileSize;
          get().updateAsset(
            assetId,
            {
              archiveFormat: actualFormat,
              archivePath: newPath,
              fileSize: outBytes,
              hasSidecar: get().archivePrefs.writeSidecar || asset.hasSidecar,
              integrity: "verified",
              lastVerifiedAt: new Date().toISOString(),
              modifiedAt: new Date().toISOString(),
            },
            `Convert to ${actualFormat}`,
          );
          get().showToast(`${t.toastConverted}: "${asset.name}" (.${actualFormat})`, "success");
          return;
        } catch (err) {
          const msg = errorMessage(err);
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          ensureJobSummary(jobId, { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 0 });
          get().showToast(msg, "error");
          return;
        }
      }
      await delay(260);
      pushEvent({ event: "stage", jobId, timestamp: new Date().toISOString(), stage: "Testing integrity & building manifest", pct: 60 });
      await delay(260);
      const newSize = chosen === "7z" ? Math.round(asset.fileSize * 0.84) : chosen === "rar" ? Math.round(asset.fileSize * 0.94) : Math.round(asset.fileSize * 1.05);
      const saved = Math.max(0, asset.fileSize - newSize);
      const newPath = asset.archivePath.replace(/\.(7z|rar|zip|tar\.gz|tgz)$/i, `.${chosen}`);
      // Same stableKey -> metadata, tags, ratings, favorites stay attached!
      get().updateAsset(
        assetId,
        {
          archiveFormat: chosen,
          archivePath: newPath,
          fileSize: Math.min(asset.fileSize, newSize),
          hasSidecar: get().archivePrefs.writeSidecar || asset.hasSidecar,
          integrity: "verified",
          lastVerifiedAt: new Date().toISOString(),
          modifiedAt: new Date().toISOString(),
        },
        `Convert to ${chosen}`,
      );
      pushEvent({
        event: "sidecar_written",
        jobId,
        timestamp: new Date().toISOString(),
        assetName: asset.name,
        format: chosen,
        sourceBytes: asset.fileSize,
        archiveBytes: Math.min(asset.fileSize, newSize),
        message: `Updated ${asset.name}.${chosen}.kaelovun.json (stable ID preserved).`,
      });
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: { processed: 1, failed: 0, warnings: 0, savedBytes: saved, durationSec: 0.5 },
      });
      get()._logActivity("Converted archive", `${asset.name}: ${asset.archiveFormat} → ${chosen} (metadata preserved).`, "kaelovun");
      get().showToast(`${getStrings(get().language).toastConverted}: "${asset.name}" (.${chosen})`, "success");
    },

    runKaelovunConvert: async (options) => {
      const t = getStrings(get().language);
      const jobId = `convert-${Date.now()}`;
      set({
        convertRunning: true,
        convertError: null,
        convertCancelled: false,
        convertJobId: null,
        convertEvents: [],
        _convertCapture: true,
      });
      pushEvent({
        event: "start",
        jobId,
        timestamp: new Date().toISOString(),
        stage: options.dryRun
          ? `Preview convert (${options.inputs.length})`
          : `Convert ${options.inputs.length} item(s) -> ${options.target}`,
      });
      try {
        if (isTauriDesktop()) {
          const result = await desktopCommands.runPluginJob({
            pluginId: "kaelovun",
            mode: "convert",
            inputs: options.inputs,
            options: buildKaelovunConvertJobOptions(options),
          });
          // Let streamed NDJSON events reach the listener before freezing the
          // dialog results, then keep only this job's events.
          await delay(140);
          const freezeEvents = (extra: Partial<EvouryState> = {}) => {
            set((s) => ({
              ...extra,
              convertEvents: s.convertEvents.filter((ev) => ev.jobId === result.jobId),
              convertJobId: result.jobId,
              convertRunning: false,
              _convertCapture: false,
            }));
          };
          if (result.cancelled) {
            pushEvent({
              event: "cancelled",
              jobId: result.jobId,
              timestamp: new Date().toISOString(),
              message: options.dryRun ? "Preview cancelled." : "Conversion cancelled.",
            });
            freezeEvents({ convertCancelled: true });
            get().showToast(t.toastCancellingJob, "warning");
            return { ok: false, cancelled: true, jobId: result.jobId };
          }
          ensureJobSummary(
            result.jobId,
            result.summary ?? {
              processed: result.success ? options.inputs.length : 0,
              failed: result.success ? 0 : Math.max(1, options.inputs.length),
              warnings: result.warningCount,
              savedBytes: 0,
              durationSec: 0,
            },
          );
          if (!result.success) {
            const msg = result.error ?? `${options.dryRun ? "Preview" : "Conversion"} failed`;
            const hasError = get().kaelovunLog.some(
              (ev) => ev.jobId === result.jobId && ev.event === "error",
            );
            if (!hasError) {
              pushEvent({ event: "error", jobId: result.jobId, timestamp: new Date().toISOString(), message: msg });
            }
            freezeEvents({ convertError: msg });
            get().showToast(msg, "error");
            return { ok: false, cancelled: false, jobId: result.jobId, error: msg };
          }
          freezeEvents();
          const processed = result.summary?.processed ?? options.inputs.length;
          get().showToast(
            options.dryRun
              ? `${t.toastConvertPreviewDone}: ${processed}`
              : `${t.toastConverted}: ${processed}`,
            "success",
          );
          return { ok: true, cancelled: false, jobId: result.jobId };
        }
        await delay(240);
        const outDir = options.outputDir.trim().replace(/[\\/]+$/, "");
        for (const input of options.inputs) {
          const base = input.split(/[\\/]/).pop() ?? input;
          const stem = base.replace(/\.[^.]+$/, "");
          const ext = options.target === "smallest" ? "7z" : options.target;
          const outPath = outDir
            ? `${outDir}/${stem}.${ext}`
            : input.replace(/\.[^\\/]+$/, `.${ext}`);
          if (options.dryRun) {
            pushEvent({
              event: "plan_item",
              jobId,
              timestamp: new Date().toISOString(),
              assetName: stem,
              targetFormat: ext,
              message: `${base} -> ${outPath}`,
            });
          } else {
            pushEvent({
              event: "verify_result",
              jobId,
              timestamp: new Date().toISOString(),
              assetName: stem,
              ok: true,
              targetFormat: ext,
              format: ext as ArchiveFormat,
              output: outPath,
              status: "ok",
              detail: `Converted to .${ext}`,
              message: `Converted to .${ext}`,
            });
            pushEvent({
              event: "report",
              jobId,
              timestamp: new Date().toISOString(),
              assetName: stem,
              name: stem,
              source: input,
              archive: outPath,
              format: ext as ArchiveFormat,
              targetFormat: ext,
              status: "ok",
              detail: `Converted to .${ext}`,
              ok: true,
            } as unknown as KaelovunEvent);
          }
        }
        pushEvent({
          event: "summary",
          jobId,
          timestamp: new Date().toISOString(),
          summary: { processed: options.inputs.length, failed: 0, warnings: 0, savedBytes: 0, durationSec: 0.2 },
        });
        set({ convertJobId: jobId, convertRunning: false, _convertCapture: false });
        get().showToast(
          options.dryRun
            ? `${t.toastConvertPreviewDone}: ${options.inputs.length}`
            : `${t.toastConverted}: ${options.inputs.length}`,
          "success",
        );
        return { ok: true, cancelled: false, jobId };
      } catch (err) {
        const msg = errorMessage(err);
        pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
        ensureJobSummary(jobId, { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 0 });
        set({ convertError: msg, convertJobId: jobId, convertRunning: false, _convertCapture: false });
        get().showToast(msg, "error");
        return { ok: false, cancelled: false, jobId, error: msg };
      }
    },

    setConvertDialogOpen: (open) => {
      set((s) => ({
        convertDialogOpen: open,
        ...(open
          ? {
              convertError: null,
              convertCancelled: false,
              convertEvents: [],
              convertJobId: null,
              _convertCapture: false,
            }
          : {}),
      }));
    },

    resumeFailedKaelovun: async () => {
      if (get().resumeRunning) return;
      const t = getStrings(get().language);
      const jobId = `resume-${Date.now()}`;
      set({ resumeRunning: true, _cancelFlag: false });
      pushEvent({
        event: "start",
        jobId,
        timestamp: new Date().toISOString(),
        stage: "Resume failed (--resume-failed)",
      });
      if (isTauriDesktop()) {
        try {
          const prefs = get().archivePrefs;
          const result = await desktopCommands.runPluginJob({
            pluginId: "kaelovun",
            mode: "process",
            inputs: [],
            options: { ...buildKaelovunIngestOptions(prefs), resumeFailed: true },
          });
          if (result.cancelled) {
            pushEvent({
              event: "cancelled",
              jobId: result.jobId,
              timestamp: new Date().toISOString(),
              message: "Resume failed cancelled.",
            });
            get().showToast(t.toastCancellingJob, "warning");
            return;
          }
          ensureJobSummary(
            result.jobId,
            result.summary ?? {
              processed: result.success ? 1 : 0,
              failed: result.success ? 0 : 1,
              warnings: result.warningCount,
              savedBytes: 0,
              durationSec: 0,
            },
          );
          const warnings = get().kaelovunLog
            .filter(
              (ev) =>
                ev.jobId === result.jobId &&
                ev.event === "warning" &&
                typeof ev.message === "string",
            )
            .map((ev) => ev.message as string);
          if (!result.success) {
            const msg = result.error ?? warnings[0] ?? "Resume failed job failed.";
            const hasError = get().kaelovunLog.some(
              (ev) => ev.jobId === result.jobId && ev.event === "error",
            );
            if (!hasError) {
              pushEvent({ event: "error", jobId: result.jobId, timestamp: new Date().toISOString(), message: msg });
            }
            get().showToast(msg, "error");
            return;
          }
          const noIncomplete = warnings.find((w) => /no incomplete jobs/i.test(w));
          if (noIncomplete) {
            get().showToast(noIncomplete, "info");
            return;
          }
          get().showToast(t.toastResumeDone, "success");
          return;
        } catch (err) {
          const msg = errorMessage(err);
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          ensureJobSummary(jobId, { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 0 });
          get().showToast(msg, "error");
          return;
        } finally {
          set({ resumeRunning: false });
        }
      }
      await delay(220);
      pushEvent({ event: "warning", jobId, timestamp: new Date().toISOString(), message: t.kaelovunResumeNone });
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: { processed: 0, failed: 0, warnings: 1, savedBytes: 0, durationSec: 0.1 },
      });
      set({ resumeRunning: false });
      get().showToast(t.kaelovunResumeNone, "info");
    },

    pauseKaelovunJob: async () => {
      set({ queuePaused: true });
      if (isTauriDesktop() && _kaelovunSessionOpen) {
        try {
          await desktopCommands.pauseKaelovunSession();
        } catch (err) {
          console.warn("[Evoury Kaelovun] pause failed:", err);
        }
      }
    },

    resumeKaelovunJob: async () => {
      set({ queuePaused: false });
      if (isTauriDesktop() && _kaelovunSessionOpen) {
        try {
          await desktopCommands.resumeKaelovunSession();
        } catch (err) {
          console.warn("[Evoury Kaelovun] resume failed:", err);
        }
      }
      const st = get();
      if (!st._kaelovunBusy && st._kaelovunDraining && st.inbox.some((i) => i.status === "queued")) {
        void st.runKaelovunIngest();
      }
    },

    revealPathInFileManager: async (filePath) => {
      if (!filePath || !isTauriDesktop()) return;
      try {
        await desktopCommands.revealPathInFileManager(filePath);
      } catch (err) {
        get().showToast(errorMessage(err), "error");
      }
    },

    revealLastArchive: async () => {
      const target = get().archiveReports.find((r) => typeof r.archive === "string" && r.archive.length > 0);
      if (!target?.archive) {
        get().showToast(getStrings(get().language).kaelovunRevealNone, "info");
        return;
      }
      await get().revealPathInFileManager(target.archive);
    },

    clearArchiveReports: () => set({ archiveReports: [] }),

    regeneratePreview: async (assetId) => {
      const asset = get().assets.find((a) => a.id === assetId);
      if (!asset) return;
      const t = getStrings(get().language);
      if (isTauriDesktop() && asset.rootId) {
        // Previews are produced by Kaelovun beside the archive; rescanning the
        // library root picks up new companion preview/thumbnail files.
        const result = await get().scanLibraryRoot(asset.rootId);
        if (!result) return;
        const refreshed = get().assets.find((a) => a.id === assetId);
        if (refreshed && (refreshed.previewUrl || refreshed.previewThumbUrl)) {
          get().showToast(`${t.toastRegeneratedPreview}: "${asset.name}"`, "success");
        } else {
          get().showToast(`${t.toastNoPreviewFound}: "${asset.name}"`, "info");
        }
        return;
      }
      if (asset.previewUrl || asset.previewThumbUrl) {
        get().showToast(`${t.toastRegeneratedPreview}: "${asset.name}"`, "success");
      } else {
        get().showToast(`${t.toastNoPreviewFound}: "${asset.name}"`, "info");
      }
    },

    runKaelovunIngest: async (inboxItemId) => {
      const stateBefore = get();
      if (!inboxItemId && stateBefore.queuePaused) return;
      if (stateBefore._kaelovunBusy) {
        // A no-argument call means "process all"; remember that so the queue
        // keeps draining after the active item finishes.
        if (!inboxItemId) set({ _kaelovunDraining: true });
        return;
      }
      const s = stateBefore;
      const target = inboxItemId
        ? s.inbox.find((i) => i.id === inboxItemId)
        : s.inbox.find((i) => i.status === "queued");
      if (!target) {
        if (!inboxItemId) set({ _kaelovunDraining: false });
        get().showToast(getStrings(get().language).toastNoInboxItems, "warning");
        return;
      }
      const jobId = `ingest-${Date.now()}`;
      const prefs = s.archivePrefs;
      const stemDefault = target.fileName.replace(/\.[^.]+$/, "").replace(/_/g, " ");
      const previewUrl = "";
      // "Use defaults for remaining" stays active across auto-drained rows,
      // and is cleared when a fresh batch starts or the queue ends.
      const keepAutoName = s._kaelovunDraining && s._autoNameRemaining;

      set((st) => ({
        inbox: st.inbox.map((i) =>
          i.id === target.id
            ? { ...i, status: "processing", error: undefined, result: undefined }
            : i,
        ),
        _cancelFlag: false,
        _cancelReason: null,
        _kaelovunBusy: true,
        _kaelovunDraining: inboxItemId ? false : true,
        _autoNameRemaining: keepAutoName,
        _activeInboxId: target.id,
      }));
      get()._save();

      pushEvent({ event: "start", jobId, timestamp: new Date().toISOString(), stage: "Discover & Classify", sourceFile: target.fileName });
      try {
        if (isTauriDesktop()) {
        // Rust validation requires an absolute existing path. Desktop picker/drop
        // items carry real absolute paths; watcher events already include one.
        let ingestPath = target.path;
        if (!ingestPath && /[\\/]/.test(target.fileName)) ingestPath = target.fileName;
        if (!ingestPath) {
          const msg = getStrings(get().language).toastInboxPathMissing;
          set((st) => ({
            inbox: st.inbox.map((i) =>
              i.id === target.id ? { ...i, status: "failed", error: msg } : i,
            ),
          }));
          get()._save();
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          ensureJobSummary(jobId, { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 0 });
          get().showToast(msg, "error");
          return;
        }
        // If the source sits inside a library root's `_Inbox`, publish the
        // finished archive next to it in the root so the scanner catalogs it.
        let outputDir: string | undefined;
        for (const root of s.roots) {
          if (!root.path) continue;
          const rootPrefix = normalizeRootPath(root.path) + "/_inbox/";
          if (normalizeRootPath(ingestPath).startsWith(rootPrefix)) {
            outputDir = root.path;
            break;
          }
        }
        try {
          const result = await runDesktopKaelovunSessionJob({
            pluginId: "kaelovun",
            mode: "process",
            inputs: [ingestPath],
            options: buildKaelovunIngestOptions(prefs, outputDir),
          });
          if (result.cancelled) {
            const skipped = get()._cancelReason === "skip";
            const t = getStrings(get().language);
            set((st) => ({
              inbox: st.inbox.map((i) =>
                i.id === target.id
                  ? {
                      ...i,
                      status: skipped ? "skipped" : "queued",
                      error: undefined,
                      result: skipped ? "Skipped for later" : "Cancelled",
                    }
                  : i,
              ),
              namingPrompt: null,
            }));
            get()._save();
            pushEvent({
              event: "cancelled",
              jobId: result.jobId,
              timestamp: new Date().toISOString(),
              message: skipped ? "Skipped for later." : "Ingest cancelled.",
            });
            if (skipped) {
              get().showToast(t.namingSkip, "info");
            } else {
              get().showToast(t.toastCancellingJob, "warning");
            }
            return;
          }
          ensureJobSummary(
            result.jobId,
            result.summary ?? {
              processed: result.success ? 1 : 0,
              failed: result.success ? 0 : 1,
              warnings: result.warningCount,
              savedBytes: 0,
              durationSec: 0,
            },
          );
          if (!result.success) {
            const msg = result.error ?? "Kaelovun job failed.";
            set((st) => ({
              inbox: st.inbox.map((i) =>
                i.id === target.id ? { ...i, status: "failed", error: msg } : i,
              ),
              namingPrompt: null,
            }));
            get()._save();
            const hasErrorEvent = get().kaelovunLog.some(
              (ev) => ev.jobId === result.jobId && ev.event === "error",
            );
            if (!hasErrorEvent) {
              pushEvent({
                event: "error",
                jobId: result.jobId,
                timestamp: new Date().toISOString(),
                message: msg,
              });
            }
            get()._logActivity("Kaelovun ingest failed", `${target.fileName}: ${msg}`, "kaelovun");
            get().showToast(msg, "error");
            return;
          }
          const warnings = Math.max(
            result.summary?.warnings ?? 0,
            result.warningCount ?? 0,
          );
          const processed = result.summary?.processed ?? 0;
          const skipped = result.summary?.skipped ?? 0;
          const allSkipped = processed === 0 && skipped > 0;
          const note = result.summary
            ? `${result.summary.processed} processed` +
              (skipped > 0 ? `, ${skipped} skipped` : "") +
              `, ${result.summary.warnings} warning(s)`
            : "Completed";
          set((st) => ({
            inbox: st.inbox.map((i) =>
              i.id === target.id
                ? {
                    ...i,
                    status: allSkipped ? "skipped" : "completed",
                    error: undefined,
                    result: note,
                  }
                : i,
            ),
            namingPrompt: null,
          }));
          get()._save();
          const t = getStrings(get().language);
          if (allSkipped) {
            get().showToast(`${t.namingSkip}: "${target.fileName}" (${skipped})`, "info");
          } else if (processed === 0) {
            get().showToast(`${t.toastIngested}: "${target.fileName}" (0 processed)`, "warning");
          } else if (warnings > 0) {
            get().showToast(
              `${t.toastIngested}: "${target.fileName}" (${warnings} warning(s))`,
              "warning",
            );
          } else {
            get().showToast(`${t.toastIngested}: "${target.fileName}"`, "success");
          }
          get()._logActivity(
            "Ingested package",
            `Processed "${target.fileName}" (${processed} package(s), ${skipped} skipped, ${warnings} warning(s)).`,
            "kaelovun",
          );
          // Refresh any library root that owns this source or output.
          const normIngest = normalizeRootPath(ingestPath);
          const normOut = outputDir ? normalizeRootPath(outputDir) : "";
          const rootsToScan = s.roots.filter(
            (root) =>
              root.path &&
              (normIngest.startsWith(normalizeRootPath(root.path) + "/") ||
                (normOut !== "" && normOut === normalizeRootPath(root.path))),
          );
          for (const root of rootsToScan) {
            try {
              await get().scanLibraryRoot(root.id);
            } catch (scanErr) {
              console.warn("[Evoury Kaelovun] post-ingest rescan failed:", scanErr);
            }
          }
          return;
        } catch (err) {
          const msg = errorMessage(err);
          set((st) => ({
            inbox: st.inbox.map((i) =>
              i.id === target.id ? { ...i, status: "failed", error: msg } : i,
            ),
            namingPrompt: null,
          }));
          get()._save();
          pushEvent({ event: "error", jobId, timestamp: new Date().toISOString(), message: msg });
          ensureJobSummary(jobId, { processed: 0, failed: 1, warnings: 0, savedBytes: 0, durationSec: 0 });
          get()._logActivity("Kaelovun ingest failed", `${target.fileName}: ${msg}`, "kaelovun");
          get().showToast(msg, "error");
          return;
        }
      }
      await delay(280);
      const detectedFiles = [
        { path: `SOURCE/${target.fileName}`, size: target.size, category: "transformable" as const },
        { path: "FONTS/InterTight-SemiBold.ttf", size: 118_400, category: "preservable" as const },
        { path: "LICENSE/LICENSE.txt", size: 1_240, category: "license_doc" as const },
      ];
      pushEvent({ event: "stage", jobId, timestamp: new Date().toISOString(), stage: "Generate AVIF preview & thumb", pct: 35 });
      await delay(320);

      let finalName = stemDefault;
      if (prefs.interactiveNaming) {
        set((st) => ({
          inbox: st.inbox.map((i) => (i.id === target.id ? { ...i, status: "awaiting_name" } : i)),
        }));
        pushEvent({
          event: "awaiting_name",
          jobId,
          timestamp: new Date().toISOString(),
          sourceFile: target.fileName,
          defaultName: stemDefault,
          previewUrl,
          detectedFiles,
          message: "Paused awaiting interactive name confirmation via stdin JSON.",
        });

        const reply = await new Promise<{ action: "name" | "skip" | "cancel"; value?: string }>((resolve) => {
          set({
            _namingResolver: resolve,
            namingPrompt: {
              jobId,
              sourceFile: target.fileName,
              defaultName: stemDefault,
              previewUrl,
              detectedFiles,
              targetFormat: prefs.format,
            },
          });
        });
        set({ namingPrompt: null, _namingResolver: null });
        if (reply.action === "skip" || reply.action === "cancel") {
          set((st) => ({
            inbox: st.inbox.map((i) =>
              i.id === target.id ? { ...i, status: "queued", error: undefined } : i,
            ),
            namingPrompt: null,
          }));
          get()._save();
          if (reply.action === "cancel") {
            pushEvent({
              event: "cancelled",
              jobId,
              timestamp: new Date().toISOString(),
              message: "Ingest cancelled.",
            });
            get().showToast(getStrings(get().language).toastCancellingJob, "warning");
            return;
          }
          pushEvent({
            event: "warning",
            jobId,
            timestamp: new Date().toISOString(),
            message: "Skipped item for later.",
          });
          pushEvent({
            event: "summary",
            jobId,
            timestamp: new Date().toISOString(),
            summary: { processed: 0, failed: 0, warnings: 1, savedBytes: 0, durationSec: 0.6 },
          });
          return;
        }
        finalName = reply.value || stemDefault;
      }

      const chosenFormat: ArchiveFormat = prefs.format === "smallest" ? "7z" : prefs.format;
      pushEvent({ event: "stage", jobId, timestamp: new Date().toISOString(), stage: `Archiving as .${chosenFormat}`, pct: 68 });
      await delay(280);
      pushEvent({ event: "stage", jobId, timestamp: new Date().toISOString(), stage: `Verifying (${prefs.verify})`, pct: 86 });
      await delay(260);

      const archiveSize = Math.round(target.size * (chosenFormat === "7z" ? 0.62 : 0.72));
      const newId = `asset-ingested-${Date.now()}`;
      const v = parseVersionInfo(finalName);
      const newAsset: Asset = {
        id: newId,
        stableKey: makeStableKey("Inbox Imports", finalName),
        name: finalName,
        folder: "Inbox Imports",
        rootId: "root-studio",
        archivePath: `D:/Assets/StudioVault/Inbox Imports/${finalName}.${chosenFormat}`,
        archiveFormat: chosenFormat,
        fileSize: archiveSize,
        sourceSize: target.size,
        modifiedAt: new Date().toISOString(),
        previewUrl,
        viewerKind: viewerKindFromFormat(chosenFormat),
        hasSidecar: prefs.writeSidecar,
        integrity: "verified",
        lastVerifiedAt: new Date().toISOString(),
        dominantColors: ["#334E58", "#C8B8A2", "#6A7A76"],
        phash: "a8e4c2b2f0934700",
        dimensions: "4000 × 3000",
        tags: ["kaelovun-ingested"],
        autoTags: [],
        rating: 4,
        favorite: false,
        notes: `Ingested from _Inbox (${target.fileName}) via ${prefs.engine} engine.`,
        collectionIds: [],
        projectIds: [],
        customFields: { Engine: prefs.engine, Source: target.fileName },
        stackKey: v.stackKey,
        versionLabel: v.versionLabel,
        versionOrder: v.versionOrder,
        contents: [
          { path: `SOURCE/${target.fileName}`, size: target.size, category: "transformable", crc32: "9F12AB34" },
          { path: "FONTS/InterTight-SemiBold.ttf", size: 118_400, category: "preservable", crc32: "7A81CD22" },
          {
            path: "LICENSE/LICENSE.txt",
            size: 1_240,
            category: "license_doc",
            crc32: "11B2CC99",
            sampleContent: "Royalty-free commercial use license.",
          },
        ],
      };
      newAsset.autoTags = computeSmartTags(newAsset);

      set((st) => ({
        assets: [newAsset, ...st.assets],
        inbox: st.inbox.map((i) => (i.id === target.id ? { ...i, status: "completed" } : i)),
        activeAssetId: newId,
        selectedAssetIds: [newId],
      }));

      if (prefs.writeSidecar) {
        pushEvent({
          event: "sidecar_written",
          jobId,
          timestamp: new Date().toISOString(),
          assetName: finalName,
          format: chosenFormat,
          sourceBytes: target.size,
          archiveBytes: archiveSize,
          message: `Wrote ${finalName}.${chosenFormat}.kaelovun.json`,
        });
      }
      pushEvent({
        event: "summary",
        jobId,
        timestamp: new Date().toISOString(),
        summary: { processed: 1, failed: 0, warnings: 0, savedBytes: Math.max(0, target.size - archiveSize), durationSec: 1.4 },
      });
      get()._logActivity("Ingested package", `Cataloged "${finalName}.${chosenFormat}" from _Inbox.`, "kaelovun");
      get().showToast(`${getStrings(get().language).toastIngested}: "${finalName}.${chosenFormat}"`, "success");
      get()._save();
      } finally {
        const drainRequested = get()._kaelovunDraining;
        const hasQueuedBefore = get().inbox.some((i) => i.status === "queued");
        const keepAutoNameBefore = get()._autoNameRemaining;
        if (isTauriDesktop() && !(drainRequested && hasQueuedBefore)) {
          // Queue finished (or was cancelled): close apps once and let the
          // next batch launch a fresh session. New files dropped while the
          // apps were closing re-arm auto-drain, so re-check afterwards.
          await closeDesktopKaelovunSession();
        }
        const drainAfter = get()._kaelovunDraining;
        const hasQueuedAfter = get().inbox.some((i) => i.status === "queued");
        const keepDraining = drainAfter && hasQueuedAfter;
        const hasNext = keepDraining && !get().queuePaused;
        set({
          _kaelovunBusy: false,
          _kaelovunDraining: keepDraining,
          _autoNameRemaining: keepDraining ? keepAutoNameBefore : false,
          _activeInboxId: null,
          _activeKaelovunJobId: null,
          _cancelReason: null,
        });
        if (hasNext) {
          // Let the result/event handlers settle before starting the next row.
          setTimeout(() => {
            const st = get();
            if (!st._kaelovunBusy && st._kaelovunDraining && !st.queuePaused) {
              void st.runKaelovunIngest();
            }
          }, 0);
        }
      }
    },

    submitNamingReply: async (action, value) => {
      const resolver = get()._namingResolver;
      const prompt = get().namingPrompt;
      const autoRest = action === "nameRest";
      const sidecarAction: "name" | "skip" | "cancel" = autoRest ? "name" : action;
      if (sidecarAction === "name") {
        const confirmed = sanitizeNamingValue(
          value ?? prompt?.defaultName ?? "",
          prompt?.defaultName ?? "Untitled_Asset",
        );
        if (confirmed) recordNamingName(confirmed);
      }
      if (prompt) {
        // Record sanitized stdin payload in log so developers see exact protocol
        const serialized = serializeNamingReply({
          action: sidecarAction,
          jobId: prompt.jobId,
          value,
        });
        pushEvent({
          event: "stage",
          jobId: prompt.jobId,
          timestamp: new Date().toISOString(),
          stage: `stdin -> ${serialized}`,
          pct: 52,
        });
      }
      if (resolver) {
        set({ namingPrompt: null, _namingResolver: null });
        resolver({ action: sidecarAction, value });
        return;
      }
      if (!prompt || !isTauriDesktop()) return;
      if (sidecarAction === "cancel") {
        get().cancelKaelovunJob("cancel");
        return;
      }
      try {
        // Set this before sending the reply so the next awaiting_name event
        // (which the sidecar may emit almost immediately) sees it.
        if (autoRest) set({ _autoNameRemaining: true });
        await desktopCommands.sendPluginNamingReply({
          action: sidecarAction,
          jobId: prompt.jobId,
          value,
        });
        const activeInboxId = get()._activeInboxId;
        set((st) => ({
          namingPrompt: null,
          inbox: activeInboxId
            ? st.inbox.map((i) =>
                i.id === activeInboxId ? { ...i, status: "processing" } : i,
              )
            : st.inbox,
        }));
        if (sidecarAction === "skip") {
          get().showToast(getStrings(get().language).namingSkip, "info");
        }
        if (activeInboxId) get()._save();
      } catch (err) {
        const msg = errorMessage(err);
        pushEvent({
          event: "error",
          jobId: prompt.jobId,
          timestamp: new Date().toISOString(),
          message: msg,
        });
        get().showToast(msg, "error");
        set({ namingPrompt: null, _autoNameRemaining: false });
      }
    },

    cancelKaelovunJob: (reason = "cancel") => {
      const wasBusy = get()._kaelovunBusy;
      const wasDraining = get()._kaelovunDraining;
      set({
        _cancelFlag: true,
        _cancelReason: reason,
        namingPrompt: null,
        _kaelovunDraining: false,
        _autoNameRemaining: false,
        queuePaused: false,
      });
      const resolver = get()._namingResolver;
      if (resolver) {
        set({ _namingResolver: null });
        resolver({ action: "cancel" });
      }
      if (isTauriDesktop()) {
        syncDesktop("cancelPluginJob", () => desktopCommands.cancelPluginJob());
        if (!wasBusy && wasDraining) {
          // Paused between rows: no active job will reach the runKaelovunIngest
          // finally block, so release the persistent session here.
          void closeDesktopKaelovunSession();
        }
      }
      const t = getStrings(get().language);
      if (reason === "skip") {
        get().showToast(t.namingSkip, "info");
      } else {
        get().showToast(t.toastCancellingJob, "warning");
      }
    },

    resetWorkspace: async () => {
      if (isTauriDesktop()) {
        try {
          await desktopCommands.resetWorkspace();
        } catch (err) {
          get().showToast(err instanceof Error ? err.message : String(err), "error");
          return;
        }
      }
      localStorage.removeItem(STORAGE_KEY);
      set({
        assets: SEED_ASSETS,
        roots: SEED_ROOTS,
        collections: SEED_COLLECTIONS,
        projects: SEED_PROJECTS,
        savedSearches: SEED_SAVED_SEARCHES,
        templates: SEED_TEMPLATES,
        relationships: SEED_RELATIONSHIPS,
        versions: SEED_VERSIONS,
        macros: SEED_MACROS,
        pipelines: SEED_PIPELINES,
        plugins: SEED_PLUGINS,
        shortcuts: DEFAULT_SHORTCUTS.map((s) => ({ ...s })),
        activity: SEED_ACTIVITY,
        inbox: SEED_INBOX,
        basketIds: [],
        archivePrefs: {
          ...DEFAULT_ARCHIVE_PREFS,
          convertDefaults: { ...DEFAULT_ARCHIVE_PREFS.convertDefaults },
        },
        nameHistory: [],
        archiveReports: [],
        queuePaused: false,
        convertDialogOpen: false,
        convertRunning: false,
        convertJobId: null,
        convertEvents: [],
        convertError: null,
        convertCancelled: false,
        resumeRunning: false,
        aiConfig: DEFAULT_AI_CONFIG,
        chatThreads: [],
        activeThreadId: null,
        notes: SEED_NOTES,
        tasks: SEED_TASKS,
        stackVersions: true,
        stackLabels: {},
        dismissedStackSuggestions: [],
        activeFontsByProject: {},
        activeAssetId: null,
        selectedAssetIds: [],
        viewerAssetId: null,
        viewerTab: null,
        compareIds: null,
        undoStack: [],
        redoStack: [],
        namingPrompt: null,
      });
      get().setTheme(DEFAULT_THEME_ID);
      get().setLanguage(DEFAULT_LANGUAGE);
      get()._save();
      if (isTauriDesktop()) {
        try {
          const response = await desktopCommands.kaelovunApplySettings({}, true);
          set((s) => ({
            archivePrefs: mapKaelovunSettingsToPrefs(s.archivePrefs, response),
          }));
          get()._save();
        } catch (err) {
          console.warn("[Evoury Kaelovun] settings reset during workspace reset failed:", err);
        }
      }
      get().showToast(getStrings(get().language).toastWorkspaceReset, "info");
    },

    setAboutOpen: (aboutOpen) => set({ aboutOpen }),

    updateShortcut: (id, keys) => {
      const normalized = normalizeCombo(keys);
      if (!normalized) return;
      set((s) => ({
        shortcuts: s.shortcuts.map((sc) => (sc.id === id ? { ...sc, keys: normalized } : sc)),
      }));
      get()._save();
      get().showToast(`${getStrings(get().language).toastShortcutUpdated}: ${normalized}`, "success");
    },

    resetShortcuts: () => {
      set({ shortcuts: DEFAULT_SHORTCUTS.map((s) => ({ ...s })) });
      get()._save();
      get().showToast(getStrings(get().language).shortcutsResetDefaults, "info");
    },

    setPageSize: (scope, size) => {
      const safe = Math.max(6, Math.min(200, Math.floor(size)));
      set((s) => ({ pageSizes: { ...s.pageSizes, [scope]: safe } }));
      get()._save();
    },

    updateAIConfig: (patch) => {
      set((s) => ({ aiConfig: { ...s.aiConfig, ...patch } }));
      get()._save();
    },

    createChatThread: (title = "New conversation") => {
      const id = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const thread: ChatThread = {
        id,
        title,
        createdAt: now,
        updatedAt: now,
        messages: [],
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCostUsd: 0,
      };
      set((s) => ({
        chatThreads: [thread, ...s.chatThreads],
        activeThreadId: id,
      }));
      get()._save();
      return id;
    },

    selectChatThread: (id) => set({ activeThreadId: id }),

    deleteChatThread: (id) => {
      set((s) => {
        const next = s.chatThreads.filter((t) => t.id !== id);
        return {
          chatThreads: next,
          activeThreadId: s.activeThreadId === id ? (next[0]?.id ?? null) : s.activeThreadId,
        };
      });
      get()._save();
    },

    renameChatThread: (id, title) => {
      const clean = title.trim();
      if (!clean) return;
      set((s) => ({
        chatThreads: s.chatThreads.map((t) => (t.id === id ? { ...t, title: clean, updatedAt: new Date().toISOString() } : t)),
      }));
      get()._save();
    },

    appendChatMessage: (threadId, message) => {
      const now = new Date().toISOString();
      set((s) => ({
        chatThreads: s.chatThreads.map((t) => {
          if (t.id !== threadId) return t;
          const isFirstUser = t.messages.length === 0 && message.role === "user";
          const nextTitle = isFirstUser ? message.content.slice(0, 44).trim() || t.title : t.title;
          return {
            ...t,
            title: nextTitle,
            updatedAt: now,
            messages: [...t.messages, message],
            totalInputTokens: t.totalInputTokens + (message.inputTokens ?? 0),
            totalOutputTokens: t.totalOutputTokens + (message.outputTokens ?? 0),
            totalCostUsd: Number((t.totalCostUsd + (message.costUsd ?? 0)).toFixed(6)),
          };
        }),
      }));
      get()._save();
    },

    updateChatMessage: (threadId, messageId, patch) => {
      set((s) => ({
        chatThreads: s.chatThreads.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            updatedAt: new Date().toISOString(),
            messages: t.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
          };
        }),
      }));
      get()._save();
    },

    clearChatThread: (threadId) => {
      set((s) => ({
        chatThreads: s.chatThreads.map((t) =>
          t.id === threadId
            ? { ...t, messages: [], totalInputTokens: 0, totalOutputTokens: 0, totalCostUsd: 0, updatedAt: new Date().toISOString() }
            : t,
        ),
      }));
      get()._save();
    },
  };
});
