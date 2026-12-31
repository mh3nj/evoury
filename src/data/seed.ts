import { DEFAULT_SHORTCUTS } from "../lib/shortcuts";
import type {
  ActivityEntry,
  Asset,
  Collection,
  InboxItem,
  LibraryRoot,
  MacroRecording,
  MetadataTemplate,
  PipelineDefinition,
  PluginEntry,
  Project,
  Relationship,
  SavedSearch,
  ShortcutBinding,
  StudioNote,
  TaskItem,
  UnifiedArchivePrefs,
  VersionRecord,
  WorkstationPreset,
} from "../types/evoury";

export const SEED_PREVIEW_POOL: string[] = [];

export const SEED_ROOTS: LibraryRoot[] = [];
export const SEED_ASSETS: Asset[] = [];
export const SEED_COLLECTIONS: Collection[] = [];
export const SEED_PROJECTS: Project[] = [];
export const SEED_SAVED_SEARCHES: SavedSearch[] = [];
export const SEED_RELATIONSHIPS: Relationship[] = [];
export const SEED_VERSIONS: VersionRecord[] = [];
export const SEED_MACROS: MacroRecording[] = [];
export const SEED_INBOX: InboxItem[] = [];
export const SEED_ACTIVITY: ActivityEntry[] = [];
export const SEED_NOTES: StudioNote[] = [];
export const SEED_TASKS: TaskItem[] = [];

export const SEED_TEMPLATES: MetadataTemplate[] = [
  {
    id: "tpl-commercial",
    name: "Client Delivery (Commercial)",
    tags: ["approved", "client-ready"],
    rating: 5,
    customFields: { Rights: "Commercial", VerifiedBy: "Kaelovun" },
  },
  {
    id: "tpl-archive-only",
    name: "Cold Archive Import",
    tags: ["archived", "needs-review"],
    rating: 2,
    customFields: { Retention: "Long-term" },
  },
];

export const SEED_PIPELINES: PipelineDefinition[] = [
  {
    id: "pipe-ingest",
    name: "Kaelovun Full Ingest",
    description: "Discover, preview, interactive naming, archive, CRC32 verify, and write sidecar.",
    stages: [
      { id: "s1", label: "Discover & Classify", enabled: true },
      { id: "s2", label: "Generate AVIF Preview & Thumb", enabled: true },
      { id: "s3", label: "Interactive Naming Handoff", enabled: true },
      { id: "s4", label: "Archive (Smallest / 7z)", enabled: true },
      { id: "s5", label: "Paranoid CRC32 Verify", enabled: true },
      { id: "s6", label: "Write .kaelovun.json Sidecar", enabled: true },
    ],
  },
  {
    id: "pipe-health",
    name: "Nightly Bit-Rot Sweep",
    description: "Read-only archive verification with orphaned sidecar and split volume checks.",
    stages: [
      { id: "h1", label: "List Missing Previews", enabled: true },
      { id: "h2", label: "Run kaelovun-cli --verify-only", enabled: true },
      { id: "h3", label: "Refresh Smart Tags", enabled: true },
    ],
  },
];

export const SEED_PLUGINS: PluginEntry[] = [
  {
    id: "plugin.kaelovun",
    name: "Kaelovun Processing Engine",
    version: "2.0.0",
    description: "Sidecar NDJSON pipeline for PSD/AI/INDD/Affinity previewing, safe archiving, and conversion.",
    enabled: true,
    kind: "processor",
  },
  {
    id: "plugin.fts5",
    name: "Manifest FTS5 Indexer",
    version: "2.0.0",
    description: "Indexes embedded archive file paths, fonts, and license documents from .kaelovun.json.",
    enabled: true,
    kind: "indexer",
  },
  {
    id: "plugin.viewers",
    name: "Specialized Viewers Pack",
    version: "2.0.0",
    description: "Interactive 3D OBJ mesh viewport, FontFace specimen grid, JSX/JSON highlighter, and contact sheets.",
    enabled: true,
    kind: "viewer",
  },
  {
    id: "plugin.mcp",
    name: "CLI & MCP Automation Bridge",
    version: "2.0.0",
    description: "Exposes 18 catalog, integrity, note, task, and Kaelovun tools over CLI and JSON-RPC 2.0 MCP.",
    enabled: true,
    kind: "indexer",
  },
];

export const SEED_SHORTCUTS: ShortcutBinding[] = DEFAULT_SHORTCUTS.map((s) => ({ ...s }));

export const SEED_WORKSTATIONS: WorkstationPreset[] = [
  {
    id: "ws-default",
    name: "Balanced Library",
    sidebarOpen: true,
    inspectorOpen: true,
    gridSize: 240,
    viewMode: "grid",
    stackVersions: true,
  },
  {
    id: "ws-curation",
    name: "Dense Curation",
    sidebarOpen: true,
    inspectorOpen: false,
    gridSize: 185,
    viewMode: "grid",
    stackVersions: false,
  },
  {
    id: "ws-audit",
    name: "License & Audit Table",
    sidebarOpen: true,
    inspectorOpen: true,
    gridSize: 220,
    viewMode: "list",
    stackVersions: false,
  },
];

export const DEFAULT_ARCHIVE_PREFS: UnifiedArchivePrefs = {
  engine: "adobe",
  format: "smallest",
  level: "best",
  solid: "solid",
  dictMb: 64,
  recoveryPct: 0,
  storePrecompressed: true,
  test: true,
  verify: "paranoid",
  writeSidecar: true,
  exportPreviews: true,
  interactiveNaming: true,
  autoWatchInbox: false,
  scheduleIntegrityHours: 24,
  keepOriginalOnConvert: true,
  afterConvert: "keep",
  namingMode: "manual",
  maxExtractGb: 200,
  maxRatio: 300,
  ratioFloorMb: 512,
  maxFiles: 250000,
  threads: 0,
  sevenzipPath: "",
  workspacePath: "",
  noCleanup: false,
  convertDefaults: {
    onlyIfSmaller: true,
    recursive: true,
    paranoid: false,
    outputDir: "",
  },
};
