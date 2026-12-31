/**
 * Complete typed IPC bridge connecting Evoury v2.0.0's React UI to all 52 Tauri v2 Rust commands.
 * Includes bidirectional DTO mappers between frontend TS types and `atlas_core` Rust structs,
 * plus safe event listening without requiring an external npm dependency during web builds.
 */

import type {
  ArchiveEntry,
  ArchiveFormat,
  Asset,
  Collection,
  FileCategory,
  IntegrityStatus,
  LibraryRoot,
  NoteCategory,
  Project,
  SavedSearch,
  StudioNote,
  TaskItem,
  TaskPriority,
} from "../types/evoury";
import { viewerKindFromFormat } from "./catalog-logic";
import { isLegacyPlaceholderPreview } from "./preview-url";

// ---------------------------------------------------------------------------
// Tauri v2 internals contract
// ---------------------------------------------------------------------------

export interface TauriEvent<T = unknown> {
  event: string;
  id: number;
  payload: T;
}

export interface TauriInternals {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  transformCallback?: (callback: (event: TauriEvent) => void, once?: boolean) => number;
  unregisterCallback?: (id: number) => void;
  convertFileSrc?: (filePath: string, protocol?: string) => string;
}

export interface TauriWindow extends Window {
  __TAURI_INTERNALS__?: TauriInternals;
}

export function isTauriDesktop(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean((window as TauriWindow).__TAURI_INTERNALS__?.invoke)
  );
}

export async function tauriInvoke<T>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const internals =
    typeof window !== "undefined" ? (window as TauriWindow).__TAURI_INTERNALS__ : undefined;
  if (!internals?.invoke) {
    throw new Error(`Tauri IPC unavailable for command: ${cmd}`);
  }
  return internals.invoke<T>(cmd, args);
}

export async function listenTauriEvent<T>(
  eventName: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  const internals =
    typeof window !== "undefined" ? (window as TauriWindow).__TAURI_INTERNALS__ : undefined;
  if (!internals?.invoke || !internals.transformCallback) {
    return () => {};
  }
  const cbId = internals.transformCallback((evt: TauriEvent) => {
    handler(evt.payload as T);
  });
  const unlistenId = await internals.invoke<number>("plugin:event|listen", {
    event: eventName,
    target: { kind: "Any" },
    handler: cbId,
  });
  return () => {
    internals.unregisterCallback?.(cbId);
    void internals.invoke("plugin:event|unlisten", {
      event: eventName,
      eventId: unlistenId,
    });
  };
}

export async function listenEvouryEvents(
  handler: (payload: AtlasEventPayload) => void,
): Promise<() => void> {
  return listenTauriEvent<AtlasEventPayload>("evoury-event", handler);
}

function extractDroppedPaths(payload: unknown): string[] {
  if (Array.isArray(payload)) {
    return payload.filter((p): p is string => typeof p === "string");
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.paths)) {
      return obj.paths.filter((p): p is string => typeof p === "string");
    }
  }
  return [];
}

export interface NativeDropHandlers {
  onEnter?: () => void;
  onLeave?: () => void;
  onDrop: (paths: string[]) => void;
}

/** Subscribe to Tauri's native OS drag-and-drop events (which carry real paths). */
export async function listenNativeFileDrop(
  handlers: NativeDropHandlers,
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  const unlisteners = await Promise.all([
    listenTauriEvent<unknown>("tauri://drag-enter", () => handlers.onEnter?.()),
    listenTauriEvent<unknown>("tauri://drag-over", () => handlers.onEnter?.()),
    listenTauriEvent<unknown>("tauri://drag-leave", () => handlers.onLeave?.()),
    listenTauriEvent<unknown>("tauri://drag-drop", (payload) => {
      handlers.onLeave?.();
      handlers.onDrop(extractDroppedPaths(payload));
    }),
  ]);
  return () => {
    unlisteners.forEach((unlisten) => unlisten());
  };
}

// ---------------------------------------------------------------------------
// Rust atlas_core / atlas_events DTO shapes
// ---------------------------------------------------------------------------

export type AtlasEventPayload =
  | { kind: "plugin_stream"; plugin_id: string; job_id: string; payload: Record<string, unknown> }
  | { kind: "inbox_file_added"; library_id: string; path: string; detected_at: string }
  | { kind: "integrity_progress"; job_id: string; asset_id: string; status: string; checked: number; total: number }
  | { kind: "catalog_updated"; reason: string; affected_ids: string[] }
  | { kind: "mcp_status_changed"; running: boolean; pid: number | null }
  | { kind: "toast"; level: string; message: string };

export interface RustArchiveEntry {
  path: string;
  sizeBytes: number;
  compressedBytes: number | null;
  isDir: boolean;
  category: string;
  crc32: string | null;
}

export interface RustAsset {
  id: string;
  name: string;
  folder: string;
  archivePath: string;
  archiveFormat: string;
  sizeBytes: number;
  previewUrl: string | null;
  previewThumbUrl: string | null;
  tags: string[];
  smartTags: string[];
  rating: number;
  favorite: boolean;
  notes: string;
  libraryId: string;
  collectionIds: string[];
  projectIds: string[];
  contents: RustArchiveEntry[];
  integrityStatus: string;
  lastVerifiedAt: string | null;
  sidecarPath: string | null;
  hasSidecar: boolean;
  isSplitVolume: boolean;
  dominantColors: string[];
  phash: string | null;
  crc32Root: string | null;
  sha256: string | null;
  stackKey: string | null;
  stackLabel: string | null;
  slideLabel: string | null;
  versionOrder: number;
  licenseText: string | null;
  licenseFile: string | null;
  trashed: boolean;
  trashedAt: string | null;
  createdAt: string;
  modifiedAt: string;
  history: { timestamp: string; label: string; note: string }[];
}

export interface RustLibraryRoot {
  id: string;
  name: string;
  path: string;
  allowed: boolean;
  autoWatchInbox: boolean;
  assetCount: number;
  lastScanAt: string | null;
}

export interface RustLibraryScanResult {
  rootId: string;
  path: string;
  discovered: number;
  added: number;
  updated: number;
  unchanged: number;
  removed: number;
  scannedAt: string;
}

export interface RustCollection {
  id: string;
  name: string;
  isSmart: boolean;
  smartQuery: string | null;
  color: string | null;
}

export interface RustProject {
  id: string;
  name: string;
  client: string | null;
  status: string;
  dueDate: string | null;
  notes: string;
}

export interface RustNoteItem {
  id: string;
  title: string;
  body: string;
  projectId: string | null;
  assetId: string | null;
  pinned: boolean;
  updatedAt: string;
}

export interface RustTaskItem {
  id: string;
  title: string;
  done: boolean;
  priority: string;
  projectId: string | null;
  dueDate: string | null;
  updatedAt: string;
}

export interface RustSavedSearch {
  id: string;
  name: string;
  query: string;
  createdAt: string;
}

export interface RustPageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export interface RustPluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  kind: "sidecar_python" | "native_rust" | "hybrid";
  protocolVersion: string;
  defaultExecutable: string | null;
  capabilities: string[];
  supportedModes: string[];
  enabledByDefault: boolean;
  writesSidecarDefault: boolean;
}

export interface RustHealthCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface RustPickedFile {
  path: string;
  name: string;
  size: number;
  isDir: boolean;
}

export interface RustJobSummary {
  processed: number;
  failed: number;
  skipped?: number;
  warnings: number;
  savedBytes: number;
  durationSec: number;
}

export interface RustPluginJobResult {
  pluginId: string;
  jobId: string;
  mode: string;
  status: "completed" | "failed" | "cancelled";
  success: boolean;
  cancelled: boolean;
  exitCode: number | null;
  error: string | null;
  summary: RustJobSummary | null;
  warningCount: number;
}

export interface RustMcpStatus {
  running: boolean;
  version: string;
  protocol: string;
  pid: number | null;
  toolCount: number;
}

export interface RustStartupSettings {
  runAtStartup: boolean;
  runAtStartupInTray: boolean;
  closeToTray: boolean;
}

export const DEFAULT_STARTUP_SETTINGS: RustStartupSettings = {
  runAtStartup: false,
  runAtStartupInTray: false,
  closeToTray: false,
};

// ---------------------------------------------------------------------------
// Bidirectional DTO mappers (UI <-> Rust SQLite)
// ---------------------------------------------------------------------------

function mapCategoryToRust(cat: FileCategory): string {
  switch (cat) {
    case "license_doc":
      return "document";
    case "transformable":
      return "design";
    case "preservable":
      return "font";
    default:
      return "other";
  }
}

function mapCategoryFromRust(cat: string): FileCategory {
  if (cat === "document") return "license_doc";
  if (cat === "font") return "preservable";
  if (cat === "design" || cat === "vector" || cat === "layout" || cat === "model3d") {
    return "transformable";
  }
  return "container";
}

function mapIntegrityToRust(status: IntegrityStatus): "verified" | "unverified" | "mismatch" | "missing" {
  if (status === "verified") return "verified";
  if (status === "crc_mismatch" || status === "corrupt") return "mismatch";
  if (status === "missing_preview" || status === "broken_volume") return "missing";
  return "unverified";
}

function mapIntegrityFromRust(status: string): IntegrityStatus {
  if (status === "verified") return "verified";
  if (status === "mismatch") return "crc_mismatch";
  if (status === "missing") return "missing_preview";
  return "unverified";
}

function mapFormat(raw: string): ArchiveFormat {
  const lower = raw.toLowerCase();
  if (
    lower === "7z" ||
    lower === "rar" ||
    lower === "zip" ||
    lower === "tar" ||
    lower === "image" ||
    lower === "font" ||
    lower === "model3d" ||
    lower === "code" ||
    lower === "document"
  ) {
    return lower;
  }
  return "unknown";
}

export function toRustAsset(asset: Asset): RustAsset {
  const licEntry = asset.contents.find((e) => e.category === "license_doc");
  const firstCrc = asset.contents.find((e) => e.crc32)?.crc32 ?? null;
  return {
    id: asset.id,
    name: asset.name,
    folder: asset.folder,
    archivePath: asset.archivePath,
    archiveFormat: asset.archiveFormat === "unknown" ? "dir" : asset.archiveFormat,
    sizeBytes: asset.fileSize,
    previewUrl: asset.previewUrl && !isLegacyPlaceholderPreview(asset.previewUrl) ? asset.previewUrl : null,
    previewThumbUrl:
      asset.previewThumbUrl && !isLegacyPlaceholderPreview(asset.previewThumbUrl)
        ? asset.previewThumbUrl
        : null,
    tags: asset.tags,
    smartTags: asset.autoTags,
    rating: asset.rating,
    favorite: asset.favorite,
    notes: asset.notes,
    libraryId: asset.rootId,
    collectionIds: asset.collectionIds,
    projectIds: asset.projectIds,
    contents: asset.contents.map((e) => ({
      path: e.path,
      sizeBytes: e.size,
      compressedBytes: null,
      isDir: Boolean(e.isDir),
      category: mapCategoryToRust(e.category),
      crc32: e.crc32 ?? null,
    })),
    integrityStatus: mapIntegrityToRust(asset.integrity),
    lastVerifiedAt: asset.lastVerifiedAt,
    sidecarPath: asset.hasSidecar ? `${asset.archivePath}.kaelovun.json` : null,
    hasSidecar: asset.hasSidecar,
    isSplitVolume: Boolean(asset.isSplitVolume),
    dominantColors: asset.dominantColors,
    phash: asset.phash || null,
    crc32Root: firstCrc,
    sha256: null,
    stackKey: asset.stackKey,
    stackLabel: null,
    slideLabel: asset.versionLabel,
    versionOrder: asset.versionOrder,
    licenseText: licEntry?.sampleContent ?? null,
    licenseFile: licEntry?.path ?? null,
    trashed: Boolean(asset.trashed),
    trashedAt: asset.trashedAt ?? null,
    createdAt: asset.modifiedAt,
    modifiedAt: asset.modifiedAt,
    history: [],
  };
}

export function fromRustAsset(r: RustAsset): Asset {
  const contents: ArchiveEntry[] = r.contents.map((e) => ({
    path: e.path,
    size: e.sizeBytes,
    category: mapCategoryFromRust(e.category),
    crc32: e.crc32 ?? undefined,
    isDir: e.isDir,
    sampleContent: r.licenseFile && e.path === r.licenseFile ? (r.licenseText ?? undefined) : undefined,
  }));
  const cleanFolder = r.folder.replace(/\\/g, "/").toLowerCase();
  const cleanName = r.name.replace(/\.(7z|rar|zip|tar)$/i, "").toLowerCase();
  const format = mapFormat(r.archiveFormat);
  return {
    id: r.id,
    stableKey: `${cleanFolder}::${cleanName}`,
    name: r.name,
    folder: r.folder,
    rootId: r.libraryId,
    archivePath: r.archivePath,
    archiveFormat: format,
    isSplitVolume: r.isSplitVolume,
    fileSize: r.sizeBytes,
    sourceSize: r.sizeBytes,
    modifiedAt: r.modifiedAt,
    previewUrl:
      r.previewUrl && !isLegacyPlaceholderPreview(r.previewUrl) ? r.previewUrl : "",
    previewThumbUrl:
      r.previewThumbUrl && !isLegacyPlaceholderPreview(r.previewThumbUrl)
        ? r.previewThumbUrl
        : undefined,
    viewerKind: viewerKindFromFormat(format),
    hasSidecar: r.hasSidecar,
    contents,
    integrity: mapIntegrityFromRust(r.integrityStatus),
    lastVerifiedAt: r.lastVerifiedAt,
    dominantColors: r.dominantColors,
    phash: r.phash ?? "",
    tags: r.tags,
    autoTags: r.smartTags,
    rating: r.rating,
    favorite: r.favorite,
    notes: r.notes,
    collectionIds: r.collectionIds,
    projectIds: r.projectIds,
    customFields: {},
    stackKey: r.stackKey,
    versionLabel: r.slideLabel,
    versionOrder: r.versionOrder,
    trashed: r.trashed,
    trashedAt: r.trashedAt ?? undefined,
  };
}

export function toRustRoot(root: LibraryRoot): RustLibraryRoot {
  return {
    id: root.id,
    name: root.name,
    path: root.path,
    allowed: root.online,
    autoWatchInbox: true,
    assetCount: 0,
    lastScanAt: root.lastScanAt.trim() ? root.lastScanAt : null,
  };
}

export function fromRustRoot(r: RustLibraryRoot): LibraryRoot {
  return {
    id: r.id,
    name: r.name,
    path: r.path,
    online: r.allowed,
    lastScanAt: r.lastScanAt ?? "",
  };
}

export function toRustCollection(c: Collection): RustCollection {
  return {
    id: c.id,
    name: c.name,
    isSmart: c.kind === "smart",
    smartQuery: c.query ?? null,
    color: null,
  };
}

export function fromRustCollection(r: RustCollection): Collection {
  return {
    id: r.id,
    name: r.name,
    kind: r.isSmart ? "smart" : "manual",
    query: r.smartQuery ?? undefined,
  };
}

export function toRustProject(p: Project): RustProject {
  return {
    id: p.id,
    name: p.name,
    client: p.client || null,
    status: p.status,
    dueDate: null,
    notes: "",
  };
}

export function fromRustProject(r: RustProject, assets: Asset[]): Project {
  const status = r.status === "review" || r.status === "archived" ? r.status : "active";
  return {
    id: r.id,
    name: r.name,
    client: r.client ?? "",
    status,
    assetIds: assets.filter((a) => a.projectIds.includes(r.id)).map((a) => a.id),
  };
}

export function toRustNote(n: StudioNote): RustNoteItem {
  return {
    id: n.id,
    title: n.title,
    body: JSON.stringify({ category: n.category, text: n.body }),
    projectId: n.projectId ?? null,
    assetId: n.assetId ?? null,
    pinned: Boolean(n.pinned),
    updatedAt: n.updatedAt,
  };
}

export function fromRustNote(r: RustNoteItem): StudioNote {
  let category: NoteCategory = "general";
  let body = r.body;
  try {
    const parsed = JSON.parse(r.body) as { category?: NoteCategory; text?: string };
    if (parsed && typeof parsed.text === "string") {
      body = parsed.text;
      if (parsed.category) category = parsed.category;
    }
  } catch {
    // Plain markdown body stored directly by CLI/MCP
  }
  return {
    id: r.id,
    title: r.title,
    body,
    category,
    pinned: r.pinned,
    assetId: r.assetId,
    projectId: r.projectId,
    updatedAt: r.updatedAt,
  };
}

export function toRustTask(t: TaskItem): RustTaskItem {
  return {
    id: t.id,
    title: t.title,
    done: t.done,
    priority: t.priority,
    projectId: t.projectId ?? null,
    dueDate: t.dueDate ?? null,
    updatedAt: t.createdAt,
  };
}

export function fromRustTask(r: RustTaskItem): TaskItem {
  const priority: TaskPriority = r.priority === "high" || r.priority === "low" ? r.priority : "normal";
  return {
    id: r.id,
    title: r.title,
    done: r.done,
    priority,
    dueDate: r.dueDate ?? undefined,
    assetId: null,
    projectId: r.projectId,
    createdAt: r.updatedAt,
  };
}

export function toRustSavedSearch(s: SavedSearch): RustSavedSearch {
  return {
    id: s.id,
    name: s.name,
    query: s.query,
    createdAt: new Date().toISOString(),
  };
}

export function fromRustSavedSearch(r: RustSavedSearch): SavedSearch {
  return {
    id: r.id,
    name: r.name,
    query: r.query,
  };
}

// ---------------------------------------------------------------------------
// Complete wrappers for all 52 Tauri v2 commands registered in src-tauri/src/lib.rs
// ---------------------------------------------------------------------------

export const desktopCommands = {
  // Library & workspace (25)
  getLibraryStats: () => tauriInvoke<Record<string, number>>("get_library_stats"),
  listAssetsPaginated: (query: string, page: number, pageSize: number, includeTrashed: boolean) =>
    tauriInvoke<RustPageResult<RustAsset>>("list_assets_paginated", {
      query,
      page,
      pageSize,
      includeTrashed,
    }),
  upsertAsset: (asset: RustAsset) => tauriInvoke<void>("upsert_asset", { asset }),
  ftsSearchIds: (term: string) => tauriInvoke<string[]>("fts_search_ids", { term }),
  stackAssets: (assetIds: string[], stackLabel?: string | null) =>
    tauriInvoke<string>("stack_assets", { assetIds, stackLabel: stackLabel ?? null }),
  unstackAsset: (assetId: string) => tauriInvoke<void>("unstack_asset", { assetId }),
  autoStackSuggestions: (dismissed: string[]) =>
    tauriInvoke<unknown[]>("auto_stack_suggestions", { dismissed }),
  autoGroupVersions: () => tauriInvoke<number>("auto_group_versions"),
  listEmbeddedFonts: () => tauriInvoke<unknown[]>("list_embedded_fonts"),
  listLibraryRoots: () => tauriInvoke<RustLibraryRoot[]>("list_library_roots"),
  addLibraryRoot: (root: RustLibraryRoot) => tauriInvoke<void>("add_library_root", { root }),
  updateLibraryRoot: (root: RustLibraryRoot) => tauriInvoke<void>("update_library_root", { root }),
  removeLibraryRoot: (rootId: string) => tauriInvoke<number>("remove_library_root", { rootId }),
  scanLibraryRoot: (rootId: string) =>
    tauriInvoke<RustLibraryScanResult>("scan_library_root", { rootId }),
  pickLibraryFolder: (title?: string) =>
    tauriInvoke<string | null>("pick_library_folder", { title: title ?? null }),
  listCollections: () => tauriInvoke<RustCollection[]>("list_collections"),
  upsertCollection: (collection: RustCollection) =>
    tauriInvoke<void>("upsert_collection", { collection }),
  listProjects: () => tauriInvoke<RustProject[]>("list_projects"),
  upsertProject: (project: RustProject) => tauriInvoke<void>("upsert_project", { project }),
  listNotes: () => tauriInvoke<RustNoteItem[]>("list_notes"),
  upsertNote: (note: RustNoteItem) => tauriInvoke<void>("upsert_note", { note }),
  listTasks: () => tauriInvoke<RustTaskItem[]>("list_tasks"),
  upsertTask: (task: RustTaskItem) => tauriInvoke<void>("upsert_task", { task }),
  listSavedSearches: () => tauriInvoke<RustSavedSearch[]>("list_saved_searches"),
  upsertSavedSearch: (search: RustSavedSearch) =>
    tauriInvoke<void>("upsert_saved_search", { search }),

  // Plugins (11)
  listPlugins: () => tauriInvoke<RustPluginManifest[]>("list_plugins"),
  setPluginExecutable: (pluginId: string, path: string) =>
    tauriInvoke<void>("set_plugin_executable", { pluginId, path }),
  pluginHealth: (pluginId: string) =>
    tauriInvoke<RustHealthCheck[]>("plugin_health", { pluginId }),
  runPluginJob: (req: {
    pluginId: string;
    mode: string;
    inputs: string[];
    options?: Record<string, unknown>;
  }) => tauriInvoke<RustPluginJobResult>("run_plugin_job", { req }),
  startKaelovunSession: () => tauriInvoke<void>("start_kaelovun_session"),
  runKaelovunSessionJob: (req: {
    pluginId: string;
    mode: string;
    inputs: string[];
    options?: Record<string, unknown>;
  }) => tauriInvoke<RustPluginJobResult>("run_kaelovun_session_job", { req }),
  closeKaelovunSession: () => tauriInvoke<void>("close_kaelovun_session"),
  pauseKaelovunSession: () => tauriInvoke<void>("pause_kaelovun_session"),
  resumeKaelovunSession: () => tauriInvoke<void>("resume_kaelovun_session"),
  sendPluginNamingReply: (reply: {
    action: "name" | "skip" | "cancel";
    jobId: string;
    value?: string;
  }) => tauriInvoke<void>("send_plugin_naming_reply", { reply }),
  cancelPluginJob: () => tauriInvoke<void>("cancel_plugin_job"),
  launchKaelovunGui: () => tauriInvoke<void>("launch_kaelovun_gui"),
  kaelovunGetSettings: () => tauriInvoke<Record<string, unknown>>("kaelovun_get_settings"),
  kaelovunApplySettings: (values: Record<string, unknown>, reset = false) =>
    tauriInvoke<Record<string, unknown>>("kaelovun_apply_settings", { values, reset }),
  kaelovunGetNameHistory: () => tauriInvoke<Record<string, unknown>>("kaelovun_get_name_history"),
  kaelovunAddNameHistory: (name: string) =>
    tauriInvoke<Record<string, unknown>>("kaelovun_add_name_history", { name }),

  // Kaelovun native file/folder picker and dropped-path resolution (3)
  pickPluginFiles: (title?: string) =>
    tauriInvoke<RustPickedFile[]>("pick_plugin_files", { title: title ?? null }),
  pickPluginFolder: (title?: string) =>
    tauriInvoke<RustPickedFile[]>("pick_plugin_folder", { title: title ?? null }),
  describeDroppedPaths: (paths: string[]) =>
    tauriInvoke<RustPickedFile[]>("describe_dropped_paths", { paths }),
  typevaultAuditConflicts: () => tauriInvoke<unknown[]>("typevault_audit_conflicts"),
  rightsguardExportManifest: (scopeLabel: string, signer: string) =>
    tauriInvoke<{ matrix: unknown; html: string }>("rightsguard_export_manifest", {
      scopeLabel,
      signer,
    }),
  shippackExportZip: (bundleName: string, outputZipPath: string) =>
    tauriInvoke<unknown>("shippack_export_zip", { bundleName, outputZipPath }),
  mindindexSearch: (query: string) => tauriInvoke<unknown[]>("mindindex_search", { query }),

  // Archive opening in the user's default app (2)
  openArchive: (archivePath: string) =>
    tauriInvoke<void>("open_archive_in_default_app", { archivePath }),
  revealPathInFileManager: (filePath: string) =>
    tauriInvoke<void>("reveal_path_in_file_manager", { filePath }),

  // Inbox watcher & safe extraction (2)
  extractSingleEntry: (archivePath: string, entryPath: string) =>
    tauriInvoke<string>("extract_single_entry_to_temp", { archivePath, entryPath }),
  startInboxWatcher: (libraryId: string, inboxDir: string) =>
    tauriInvoke<void>("start_inbox_watcher", { libraryId, inboxDir }),

  // Integrity & duplicates (3)
  findDuplicates: () => tauriInvoke<unknown[]>("find_duplicates"),
  resolveDuplicates: (
    assetIds: string[],
    rule: "prefer7z" | "keep_smallest" | "keep_newest",
    mergeMetadata: boolean,
  ) =>
    tauriInvoke<string | null>("resolve_duplicates", {
      assetIds,
      rule,
      mergeMetadata,
    }),
  runIntegritySweep: (assetIds?: string[]) =>
    tauriInvoke<number>("run_integrity_sweep", { assetIds: assetIds ?? null }),

  // MCP server & embedded tools (4)
  mcpStart: (binPath?: string) =>
    tauriInvoke<RustMcpStatus>("mcp_start", { binPath: binPath ?? null }),
  mcpStop: () => tauriInvoke<RustMcpStatus>("mcp_stop"),
  mcpStatus: () => tauriInvoke<RustMcpStatus>("mcp_status"),
  mcpCallEmbedded: (toolName: string, argumentsObj: Record<string, unknown>) =>
    tauriInvoke<unknown>("mcp_call_embedded", { toolName, arguments: argumentsObj }),

  // SSRF-safe AI proxy (1)
  aiChatProxy: (req: {
    endpoint: string;
    protocol: "openai" | "anthropic";
    apiKey?: string;
    body: Record<string, unknown>;
  }) => tauriInvoke<{ status: number; data: Record<string, unknown> }>("ai_chat_proxy", { req }),

  // Desktop startup, tray, demo cleanup, and workspace reset (5)
  getStartupSettings: () => tauriInvoke<RustStartupSettings>("get_startup_settings"),
  setStartupSettings: (settings: RustStartupSettings) =>
    tauriInvoke<RustStartupSettings>("set_startup_settings", { settings }),
  setTrayColor: (color: string) => tauriInvoke<void>("set_tray_color", { color }),
  cleanupDemoData: () => tauriInvoke<number>("cleanup_demo_data"),
  resetWorkspace: () => tauriInvoke<number>("reset_workspace"),
};
