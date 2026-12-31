# Evoury Architecture

This document describes the high-level architecture of Evoury.

---

## Overview

Evoury is built with a modular, event-driven architecture that separates concerns and enables extensibility. The application consists of:

1. **Rust Backend**: Core logic, services, and data management
2. **React Frontend**: User interface and interaction
3. **Tauri Bridge**: Secure communication between backend and frontend

---

<<<<<<< HEAD
1. **Presentation Layer (`src/`)**
   - Full-bleed macOS Sequoia shell with sidebar, toolbar, footer action strip, and right-side Inspector.
   - Complete localization for English (`ltr`), Farsi (`rtl`), and German (`ltr`) via `src/lib/i18n.ts` and logical CSS properties.
   - Typed IPC bridge (`src/lib/tauri-bridge.ts`) providing wrappers for all 54 Tauri commands and bidirectional DTO mappers (`toRust*` / `fromRust*`).

2. **Rust Workspace (`Cargo.toml`, `crates/*`, `src-tauri/`)**
   - `atlas-core`: Domain models, catalog stacking/duplicates, search parser, CRC32/SHA-256 integrity helpers.
   - `atlas-events`: Typed `EventBus` broadcasting `AtlasEvent` payloads to the Tauri WebView.
   - `atlas-db`: SQLite repository with migrations (`v001_initial`, `v002_workspace`, `v003_fts_and_integrity`, `v004_library_scan_state`, `v005_asset_preview_thumb`, `v006_search_indexes`) and FTS5 content search. `search_and_paginate` compiles search operators into parameterized SQL `WHERE` clauses with `ORDER BY modified_at DESC LIMIT/OFFSET`, so paging never loads the full catalog.
   - `atlas-core::scanner`: Per-folder recursive library scanner (`scan_library_path`, `merge_scanned_asset`, `scan_changed`, plus the `archive` naming helpers) that catalogs supported creative files, reads `.kaelovun.json` sidecars, skips hidden/temp files and `_Inbox`, and pairs Kaelovun `Name.avif` previews and `Name.thumb.avif` thumbnails with archives and design files. Real disk paths are stored in `preview_url` and `preview_thumb_url`; there are no fabricated placeholder images.
   - `atlas-plugins`: Unified `EvouryPlugin` trait, path-safe runner, Kaelovun NDJSON sidecar adapter, and 6 native Rust engine plugins (`lookforge`, `typevault`, `orbitrender`, `rightsguard`, `shippack`, `mindindex`).
   - `atlas-mcp`: Embedded and standalone stdio JSON-RPC 2.0 MCP server exposing 18 `evoury_*` tools.
   - `atlas-cli`: Scriptable CLI binary with `--json` output.
   - `src-tauri`: Tauri v2 desktop host registering 54 IPC commands across 8 modules, with a theme-aware system tray icon and Windows autostart controls. App/taskbar icon assets use a transparent `#ef8093` logomark, and the tray icon embeds a 32x32 transparent alpha mask (`icons/tray-mask-32.raw`) recolored at runtime to the active theme's `colors.logo`.
   - Kaelovun is exposed through `atlas-plugins::kaelovun::KaelovunPlugin`: modes `process` (with `ingest` accepted as an alias), `convert`, `verify`, `plan`, and `health`; `convert` accepts `format` and the legacy `target` alias; options accept camelCase `writeSidecar` (default `true`) and `interactiveName` while retaining snake_case option aliases. The store passes absolute inbox/library paths so Rust's absolute-path validation succeeds, and `inbox_file_added` events carry `path` into `InboxItem.path`.

3. **Kaelovun Python Plugin (`plugins/kaelovun/`)**
   - Kaelovun v2.0.0 keeps the original top-level module layout (`cli.py`, `cli_json.py`, `config.py`, `logger.py`, `requirements_check.py`, `pipeline/`, `files/`, `adobe/`, `affinity/`, `ui/`, `assets/`, `scripts/`, `tests/`). The desktop GUI remains available (`Kaelovun.exe`), and the headless `kaelovun-cli` sidecar is built from the same sources (`Kaelovun.spec` emits both).
   - The headless `kaelovun-cli` sidecar speaks NDJSON events over stdout and accepts interactive naming replies over stdin. After an `awaiting_name` event, it reads one JSON line such as `{"action":"name"|"skip"|"cancel","jobId":"...","value":"..."}`. Stdout is NDJSON-only in `--json` mode; logs stay off stdout.
   - Frozen builds keep logs, settings, and session data in a stable per-user directory (`%LOCALAPPDATA%\Kaelovun\data` on Windows, `$XDG_DATA_HOME/kaelovun/data` elsewhere) instead of PyInstaller's temporary `_MEI` folder; `KAELOVUN_DATA_DIR` overrides the location.
   - When the desktop host receives an `awaiting_name` event, it grants Tauri asset-protocol access to the staged `previewUrl` and `previewThumbUrl` files before forwarding the event, so the naming modal renders the generated preview while the sidecar waits on stdin.
   - CLI modes: default `process`; `--convert-to 7z|rar|zip`; `--verify-only`; `--plan`; `--health`. Shared options: `--level fast|normal|best`, `--verify standard|paranoid`, `--engine adobe|affinity|auto`, `--write-sidecar` / `--no-sidecar`, `--interactive-name`.
   - Defaults `write_sidecar = true` so every archived package emits a `.kaelovun.json` manifest. The sidecar is a hybrid: original v1 fields (`schema: 1`, `tool: "Kaelovun"`, `created`, `archive`, `archive_bytes`, `name`, `format`, `source`, `preview`, `settings`, `files[]` with `path`, `size`, `category`, `crc32`) plus Evoury v2 fields (`schemaVersion: "2.0.0"`, `generator: "kaelovun-cli"`, `generatedAt`, `archiveName`, `archiveFormat`, `sizeBytes`, `crc32Root`, `sha256`, `entryCount`, `fontFiles`, `licenseFile`, `versionStack`, `contents[]` with `path`, `sizeBytes`, `isDir`, `category`, `crc32`).
   - Engine manifests for Kaelovun and all 6 peer engines live in `plugins/manifests/*.json`.
=======
## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      User Interface                         │
│                    (React + TypeScript)                      │
├─────────────────────────────────────────────────────────────┤
│                     Tauri IPC Bridge                         │
├─────────────────────────────────────────────────────────────┤
│                      Service Layer                          │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐          │
│  │ Scanner │ │ Preview │ │ Search  │ │ Health  │ ...       │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘          │
├─────────────────────────────────────────────────────────────┤
│                       Event Bus                             │
│              (Publish/Subscribe System)                      │
├─────────────────────────────────────────────────────────────┤
│                      Core Layer                             │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐          │
│  │ Domain  │ │ Registry│ │Scheduler│ │  Worker │ ...       │
│  │ Models  │ │         │ │         │ │  Pool   │          │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘          │
├─────────────────────────────────────────────────────────────┤
│                     Data Layer                              │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐                       │
│  │ SQLite  │ │  File   │ │  Cache  │                       │
│  │  (FTS5) │ │  System │ │  System │                       │
│  └─────────┘ └─────────┘ └─────────┘                       │
└─────────────────────────────────────────────────────────────┘
```

---
>>>>>>> 190e6875e3d9af7b133fd6fd7c032ff84a2fc2fc

## Core Components

### 1. Domain Models (`atlas-core`)

<<<<<<< HEAD
## Store Action to Rust IPC Command Mapping (54 Commands)
=======
Pure Rust data structures representing the application's domain:
>>>>>>> 190e6875e3d9af7b133fd6fd7c032ff84a2fc2fc

```rust
// Example domain models
pub struct Asset {
    pub id: Uuid,
    pub path: PathBuf,
    pub state: AssetState,
    pub metadata: AssetMetadata,
}

pub struct Library {
    pub id: Uuid,
    pub name: String,
    pub root_path: PathBuf,
    pub settings: LibrarySettings,
}

<<<<<<< HEAD
### Archive Opening (1)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `open_archive_in_default_app` | `desktopCommands.openArchive` | `openArchive`, `openStackArchives` (Inspector, LibraryView, AssetViewerModal, shortcuts) |

### File Picker & Native Drag-Drop (2)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `pick_plugin_files` | `desktopCommands.pickPluginFiles` | `KaelovunPanel` native picker |
| `describe_dropped_paths` | `desktopCommands.describeDroppedPaths` | `KaelovunPanel` desktop drag-drop |

### Inbox Watcher & Extraction (2)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `extract_single_entry_to_temp` | `desktopCommands.extractSingleEntry` | Bridge API (safe single-file drag-out) |
| `start_inbox_watcher` | `desktopCommands.startInboxWatcher` | `hydrateFromDesktop` |
=======
pub struct Workspace {
    pub id: Uuid,
    pub name: String,
    pub libraries: Vec<Uuid>,
    pub layout: Layout,
}
```
>>>>>>> 190e6875e3d9af7b133fd6fd7c032ff84a2fc2fc

**Key Principles:**
- Pure data structures with no logic
- No external dependencies
- Serializable with serde
- UUID-based identity

### 2. Event Bus (`atlas-events`)

Decoupled communication system between services:

```rust
// Event types
pub enum Event {
    AssetAdded(Asset),
    AssetRemoved(Uuid),
    FolderScanned(PathBuf),
    PreviewUpdated(Uuid),
    SearchCompleted(Vec<Uuid>),
}

// Publish/Subscribe pattern
event_bus.publish(Event::AssetAdded(asset));
event_bus.subscribe::<AssetAdded>(|event| {
    // Handle event
});
```

<<<<<<< HEAD
Large library performance: desktop hydration fetches a 250-row first page for immediate paint, then streams remaining rows in 750-row pages up to the 5,000-row client window while `localStorage` keeps only a 24-row cache. Search and sort work over precomputed lowercase search descriptors cached per asset object, `findAutoStackSuggestions` precomputes names, palettes, and CRC signatures and switches to prioritized CRC/version/pHash/folder/name buckets above 1,500 live assets, and the library UI defers search and suggestion recomputation off the interaction path.

## DTO Mapping Notes
=======
**Key Principles:**
- Services never call each other directly
- All communication through events
- Supports async handlers
- Event history for debugging
>>>>>>> 190e6875e3d9af7b133fd6fd7c032ff84a2fc2fc

### 3. Service Layer

Each service has a single responsibility:

```
┌─────────────────────────────────────────┐
│              Service Layer              │
├─────────────────────────────────────────┤
│ ScannerService    - File discovery      │
│ MetadataService   - Data extraction     │
│ PreviewService    - Thumbnail generation│
│ SearchService     - Query execution     │
│ HealthService     - Integrity checks    │
│ WorkspaceService  - Session state       │
│ CommandService    - User actions        │
│ RegistryService   - Feature discovery   │
└─────────────────────────────────────────┘
```

**Key Principles:**
- Single responsibility
- Public API only
- No direct service-to-service calls
- Async where appropriate

### 4. Registry System (`atlas-registry`)

Runtime discovery of capabilities:

```rust
// Capabilities registered at startup
registry.register(PreviewCapability);
registry.register(SearchCapability);
registry.register(HealthCapability);

// Query capabilities at runtime
if registry.supports::<PreviewCapability>() {
    // Show preview UI
}
```

### 5. Command System (`atlas-command`)

All user actions as commands:

```rust
pub trait Command {
    fn execute(&self) -> Result<()>;
    fn undo(&self) -> Result<()>;
    fn description(&self) -> &str;
}

// Commands accessible from:
// - Toolbar
// - Keyboard shortcuts
// - Command palette
// - Context menus
```

---

## Data Flow

### 1. Library Scanning

```
User Action (Scan Folder)
    ↓
Command: ScanFolderCommand
    ↓
ScannerService.scan()
    ↓
EventBus: FolderScanned
    ↓
MetadataService.extract()
    ↓
EventBus: MetadataExtracted
    ↓
SearchService.updateIndex()
    ↓
UI Updates
```

### 2. Asset Preview

```
User Selects Asset
    ↓
Command: SelectAssetCommand
    ↓
PreviewService.requestPreview()
    ↓
Check Memory Cache
    ↓ (miss)
Check Disk Cache
    ↓ (miss)
Generate Thumbnail
    ↓
Store in Cache
    ↓
EventBus: PreviewReady
    ↓
UI Displays Preview
```

### 3. Search

```
User Types Query
    ↓
Command: SearchCommand
    ↓
SearchService.search()
    ↓
Query SQLite FTS5
    ↓
Return Results
    ↓
EventBus: SearchCompleted
    ↓
UI Displays Results
```

---

## Crate Organization

### Core Crates

| Crate | Purpose |
|-------|---------|
| `atlas-core` | Domain models and types |
| `atlas-events` | Event bus system |
| `atlas-registry` | Capability discovery |
| `atlas-command` | Command system |
| `atlas-scheduler` | Task scheduling |

### Service Crates

| Crate | Purpose |
|-------|---------|
| `atlas-scanner` | File system scanning |
| `atlas-metadata` | Metadata extraction |
| `atlas-preview` | Preview generation |
| `atlas-search` | Search engine |
| `atlas-health` | Health checks |
| `atlas-duplicate` | Duplicate detection |

### Workspace Crates

| Crate | Purpose |
|-------|---------|
| `atlas-workspace` | Workspace management |
| `atlas-workstation` | Workstation presets |
| `atlas-layout` | Layout engine |
| `atlas-navigation` | Sidebar navigation |
| `atlas-selection` | Selection management |

### Infrastructure Crates

| Crate | Purpose |
|-------|---------|
| `atlas-db` | SQLite database |
| `atlas-cache` | Caching system |
| `atlas-worker` | Worker pool |
| `atlas-notification` | Notifications |

---

## Frontend Architecture

### Component Structure

```
src/
├── components/
│   ├── common/          # Shared components
│   ├── gallery/         # Gallery view
│   ├── inspector/       # Inspector panel
│   ├── sidebar/         # Navigation sidebar
│   ├── toolbar/         # Top toolbar
│   ├── search/          # Search components
│   └── modals/          # Modal dialogs
├── hooks/               # Custom React hooks
├── stores/              # Zustand state stores
├── pages/               # Page components
├── styles/              # Global styles
├── types/               # TypeScript types
└── i18n/                # Internationalization
```

### State Management

Using Zustand for state management:

```typescript
// Example store
interface AppStore {
  // State
  assets: Asset[];
  selectedAsset: Asset | null;
  searchQuery: string;
  
  // Actions
  selectAsset: (asset: Asset) => void;
  setSearchQuery: (query: string) => void;
}
```

### Tauri IPC

Communication with Rust backend:

```typescript
// Calling Rust commands
const assets = await invoke<Asset[]>('get_assets');

// Listening to events
listen('asset-updated', (event) => {
  updateAsset(event.payload);
});
```

---

## Performance Considerations

### Virtual Scrolling

Large libraries use virtual scrolling:
- Only render visible items
- Dynamic item heights
- Smooth scrolling

### Lazy Loading

- Thumbnails load on demand
- Metadata fetched as needed
- Preview generation prioritized

### Caching Strategy

```
Memory Cache (LRU)
    ↓ (miss)
Disk Cache
    ↓ (miss)
Generate & Cache
```

### Background Workers

- Scanner worker for file operations
- Preview worker for thumbnail generation
- Index worker for search updates
- Health worker for integrity checks

---

## Security Model

### Tauri Security

- CSP (Content Security Policy) configured
- IPC validation
- File system access control

### Data Isolation

- All data stored locally
- No network requests without explicit permission
- User controls all file access

---

## Future Considerations

### Plugin System

- Sandboxed plugin execution
- API surface definition
- Plugin marketplace

### Cloud Sync (Optional)

- Encrypted sync
- Conflict resolution
- Offline-first with optional sync

### Multi-User Support

- Shared libraries
- Permission system
- Collaboration features

---

## References

- [Tauri Documentation](https://tauri.app/v1/guides/)
- [Rust Book](https://doc.rust-lang.org/book/)
- [React Documentation](https://react.dev/)
- [Event-Driven Architecture](https://martinfowler.com/articles/201701-event-driven.html)

---

*Last updated: September 2026*
