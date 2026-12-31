export type ArchiveFormat =
  | "7z"
  | "rar"
  | "zip"
  | "tar"
  | "image"
  | "font"
  | "model3d"
  | "code"
  | "document"
  | "unknown";
export type ArchiveLevel = "fast" | "normal" | "best";
export type SolidMode = "solid" | "type" | "off";
export type VerifyLevel = "standard" | "paranoid";
export type KaelovunEngine = "adobe" | "affinity";
export type FileCategory = "transformable" | "preservable" | "container" | "license_doc";
export type IntegrityStatus =
  | "verified"
  | "unverified"
  | "crc_mismatch"
  | "corrupt"
  | "missing_preview"
  | "orphaned_sidecar"
  | "broken_volume";

export type LicenseTier = "commercial" | "attribution" | "personal" | "unknown" | "missing";

export type ViewerKind =
  | "image"
  | "archive"
  | "model3d"
  | "font"
  | "code"
  | "contact_sheet"
  | "psd";

export interface ArchiveEntry {
  path: string;
  size: number;
  category: FileCategory;
  crc32?: string;
  isDir?: boolean;
  /** Optional text snippet for instant single-file peek & license preview */
  sampleContent?: string;
}

export interface KaelovunSidecar {
  schema: 1;
  tool: "Kaelovun";
  created: string;
  archive: string;
  archive_bytes: number;
  name: string;
  format: ArchiveFormat;
  source: { name: string; type: "file" | "directory" | "archive" };
  preview: string | null;
  settings: { level: ArchiveLevel; solid: SolidMode; dict_mb: number };
  files: ArchiveEntry[];
}

export interface Asset {
  id: string;
  /** Stable logical key (folder + stem, format-independent) so RAR->7z keeps metadata */
  stableKey: string;
  name: string;
  folder: string;
  rootId: string;
  archivePath: string;
  archiveFormat: ArchiveFormat;
  isSplitVolume?: boolean;
  splitParts?: number;
  fileSize: number;
  sourceSize: number;
  modifiedAt: string;
  previewUrl: string;
  /** Grid thumbnail paired beside the preview (`Name.thumb.avif`), when present */
  previewThumbUrl?: string;
  contactSheetUrls?: string[];
  viewerKind: ViewerKind;
  hasSidecar: boolean;
  sidecar?: KaelovunSidecar;
  /** Embedded entries (from .kaelovun.json or 7-Zip listing) */
  contents: ArchiveEntry[];
  /** Integrity / bit-rot tracking */
  integrity: IntegrityStatus;
  lastVerifiedAt: string | null;
  /** Visual intelligence */
  dominantColors: string[];
  phash: string;
  dimensions?: string;
  /** Metadata */
  tags: string[];
  autoTags: string[];
  rating: number;
  favorite: boolean;
  notes: string;
  collectionIds: string[];
  projectIds: string[];
  customFields: Record<string, string>;
  /** Version stacking */
  stackKey: string | null;
  versionLabel: string | null;
  versionOrder: number;
  stackCover?: boolean;
  stackPinned?: boolean;
  /** Soft delete (Recycle Bin) */
  trashed?: boolean;
  trashedAt?: string;
  /** Optional inline 3D OBJ or code text for specialized viewers */
  objSource?: string;
  codeSource?: string;
  fontFamily?: string;
}

export interface LibraryRoot {
  id: string;
  name: string;
  path: string;
  online: boolean;
  lastScanAt: string;
}

export interface LibraryScanResult {
  rootId: string;
  path: string;
  discovered: number;
  added: number;
  updated: number;
  unchanged: number;
  removed: number;
  scannedAt: string;
}

export interface Collection {
  id: string;
  name: string;
  kind: "manual" | "smart";
  query?: string;
  description?: string;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  status: "active" | "review" | "archived";
  assetIds: string[];
}

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  folder?: string;
}

export interface MetadataTemplate {
  id: string;
  name: string;
  tags: string[];
  rating: number;
  customFields: Record<string, string>;
}

export interface Relationship {
  id: string;
  fromId: string;
  toId: string;
  kind: "variant" | "uses_font" | "derived_from" | "bundle";
}

export interface VersionRecord {
  id: string;
  assetId: string;
  label: string;
  note: string;
  timestamp: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
  category: "catalog" | "kaelovun" | "integrity" | "metadata" | "duplicate" | "theme";
}

export interface MacroRecording {
  id: string;
  name: string;
  steps: { action: string; param: string }[];
  createdAt: string;
}

export interface PipelineDefinition {
  id: string;
  name: string;
  description: string;
  stages: { id: string; label: string; enabled: boolean }[];
}

export interface PluginEntry {
  id: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  kind: "processor" | "viewer" | "indexer";
}

export interface ShortcutBinding {
  id: string;
  action: string;
  keys: string;
  category: "Navigation" | "Viewer" | "Kaelovun" | "Curation";
}

export interface WorkstationPreset {
  id: string;
  name: string;
  sidebarOpen: boolean;
  inspectorOpen: boolean;
  gridSize: number;
  viewMode: "grid" | "list";
  stackVersions: boolean;
}

export interface ConvertDefaults {
  onlyIfSmaller: boolean;
  recursive: boolean;
  paranoid: boolean;
  outputDir: string;
}

export interface UnifiedArchivePrefs {
  engine: KaelovunEngine;
  format: "rar" | "7z" | "zip" | "smallest";
  level: ArchiveLevel;
  solid: SolidMode;
  dictMb: number;
  recoveryPct: number;
  storePrecompressed: boolean;
  test: boolean;
  verify: VerifyLevel;
  writeSidecar: boolean;
  exportPreviews: boolean;
  interactiveNaming: boolean;
  autoWatchInbox: boolean;
  scheduleIntegrityHours: number;
  keepOriginalOnConvert: boolean;
  afterConvert: "keep" | "recycle";
  namingMode: "manual" | "automation";
  maxExtractGb: number;
  maxRatio: number;
  ratioFloorMb: number;
  maxFiles: number;
  threads: number;
  sevenzipPath: string;
  workspacePath: string;
  noCleanup: boolean;
  convertDefaults: ConvertDefaults;
}

export interface ConvertRunOptions {
  inputs: string[];
  target: "7z" | "rar" | "zip" | "smallest";
  level: ArchiveLevel;
  verify: VerifyLevel;
  writeSidecar: boolean;
  original: "keep" | "recycle";
  onlyIfSmaller: boolean;
  recursive: boolean;
  password: string;
  dryRun: boolean;
  outputDir: string;
  noCleanup: boolean;
}

export interface KaelovunReport {
  jobId: string;
  timestamp: string;
  name: string;
  assetName?: string;
  source: string;
  archive: string | null;
  format: string;
  targetFormat?: string;
  sourceBytes: number;
  archiveBytes: number;
  transformed: number;
  files: number;
  seconds: number;
  retries: number;
  warnings: string[];
  ok: boolean;
  status?: string;
  detail?: string;
  message?: string;
}

export interface InboxItem {
  id: string;
  fileName: string;
  size: number;
  /** Absolute path of the real file when discovered by the desktop `_Inbox` watcher. */
  path?: string;
  ext: string;
  detectedType: "design" | "archive" | "folder" | "image" | "unknown";
  addedAt: string;
  status: "queued" | "processing" | "awaiting_name" | "completed" | "failed" | "skipped";
  /** Last error message when status is failed (or a warning note). */
  error?: string;
  /** Short result note (output archive name/summary) after completion. */
  result?: string;
}

export interface KaelovunEvent {
  event:
    | "start"
    | "stage"
    | "progress"
    | "awaiting_name"
    | "warning"
    | "error"
    | "sidecar_written"
    | "health"
    | "plan_item"
    | "verify_result"
    | "report"
    | "queue_paused"
    | "queue_resumed"
    | "cancelled"
    | "summary";
  jobId: string;
  timestamp: string;
  stage?: string;
  pct?: number;
  message?: string;
  assetName?: string;
  defaultName?: string;
  sourceFile?: string;
  source?: string;
  previewUrl?: string;
  previewThumbUrl?: string;
  detectedFiles?: { path: string; size: number; category: FileCategory }[];
  format?: ArchiveFormat;
  targetFormat?: string;
  level?: string;
  verify?: string;
  willWriteSidecar?: boolean;
  sourceBytes?: number;
  archiveBytes?: number;
  archive?: string | null;
  output?: string | null;
  fileCount?: number;
  transformed?: number;
  files?: number;
  seconds?: number;
  retries?: number;
  warnings?: string[];
  status?: string;
  detail?: string;
  path?: string;
  paused?: boolean;
  ok?: boolean;
  checks?: { name: string; ok: boolean; detail: string }[];
  summary?: {
    processed: number;
    failed: number;
    skipped?: number;
    warnings: number;
    savedBytes: number;
    durationSec: number;
  };
}

export interface NamingPromptState {
  jobId: string;
  sourceFile: string;
  defaultName: string;
  previewUrl: string;
  previewThumbUrl?: string;
  detectedFiles: { path: string; size: number; category: FileCategory }[];
  targetFormat: "7z" | "rar" | "zip" | "smallest";
}

export interface DuplicateGroup {
  id: string;
  kind: "exact" | "overlap" | "shared_file";
  label: string;
  similarityPct: number;
  sharedPath?: string;
  wastedBytes: number;
  assetIds: string[];
}

export interface FontUsage {
  fileName: string;
  family: string;
  format: string;
  size: number;
  assetIds: string[];
}

export interface LicenseSummary {
  tier: LicenseTier;
  fileName: string | null;
  excerpt: string;
  allowsCommercial: boolean;
  requiresAttribution: boolean;
}

export type NoteCategory = "general" | "brief" | "direction" | "license";

export interface StudioNote {
  id: string;
  title: string;
  body: string;
  category: NoteCategory;
  pinned?: boolean;
  assetId?: string | null;
  projectId?: string | null;
  updatedAt: string;
}

export type TaskPriority = "high" | "normal" | "low";

export interface TaskItem {
  id: string;
  title: string;
  done: boolean;
  priority: TaskPriority;
  dueDate?: string;
  assetId?: string | null;
  projectId?: string | null;
  createdAt: string;
}

export interface AutoStackSuggestion {
  id: string;
  sourceId: string;
  targetId: string;
  reason: "identical_crc" | "visual_match";
  similarityPct: number;
}
