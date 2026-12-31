# Evoury v2.0.0 Architecture

Evoury separates the user-facing asset workspace from heavy file processing, SQLite persistence, and AI orchestration through explicit, inspectable protocols.

## Dual Runtime Model

Evoury ships a single React 19 + TypeScript GUI (`src/`) that operates in two runtime modes detected automatically via `isTauriDesktop()` (`src/lib/tauri-bridge.ts`):

1. **Desktop Mode (Tauri v2 + Rust + SQLite)**
   - `src/App.tsx` calls `hydrateFromDesktop()` on mount.
   - SQLite (`evoury.db` managed by `atlas-db`) is the source of truth for assets, library roots, collections, projects, notes, tasks, and saved searches.
   - **First-run migration:** If SQLite reports `totalItems === 0`, the store migrates any existing `localStorage["evoury_kaelovun_studio_v1"]` workspace once into SQLite via `add_library_root` and `upsert_*` commands. Fresh installs start with an empty library and no preview assets; legacy preview/demo records are stripped from localStorage and removed from SQLite by `cleanup_demo_data`.
   - Subsequent mutations write through to SQLite via `desktopCommands.*` while retaining `localStorage` strictly for UI preferences (theme, language, shortcuts, page sizes, AI configuration, chat threads) and transient undo/redo snapshots.
   - `listenEvouryEvents()` subscribes to Tauri's `evoury-event` channel (`__TAURI_INTERNALS__.transformCallback` + `plugin:event|listen`) to stream `plugin_stream`, `inbox_file_added`, `integrity_progress`, `catalog_updated`, `mcp_status_changed`, and `toast` payloads into Zustand.
   - Cloud AI requests route through Rust's SSRF-safe `ai_chat_proxy` command instead of an Express server.

2. **Web Preview Fallback (Browser + Express)**
   - When `__TAURI_INTERNALS__.invoke` is absent, all store actions continue to operate smoothly against `localStorage` and deterministic in-browser simulations.
   - `server.ts` serves Vite middleware in development, static `dist/` assets in production, and the SSRF-guarded `/api/ai/chat` proxy for allowlisted cloud LLM providers.

## Workspace Layers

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

## Version Linking and Visual Indexing

- The Inspector version-link control is a searchable combobox with keyboard navigation. Dragging a library card onto another asset links the dragged asset as a version of the drop target and keeps both asset names.
- Auto-stack and similar-version suggestions combine CRC signatures, 64-bit difference hashes, CIE76 Lab palette distance, and version-aware name similarity. Assets without a hash are never treated as exact visual matches.
- `src/lib/palette.ts` samples asset thumbnails on a canvas. Dominant colors come from coarse RGB buckets merged by perceptual distance, and the 64-bit difference hash is derived from a 9x8 grayscale grid. Both values are persisted through `upsert_asset`.
- Palette extraction runs in the background when `autoExtractPalettes` is enabled (default). Settings exposes the toggle and an "Extract Missing Palettes" action, and the Inspector can re-extract one asset.
- Color search accepts preset swatches, a custom color picker, library colors, and a CIE76 Delta-E tolerance (default 26). The same syntax works in the search box: `color:#A66544` or `color:#A66544~30`.
- OrbitRender loads `.obj`, `.gltf`, and `.glb` models and reports vertex, face, material, and bounds metrics. The Rust plugin in `crates/atlas-plugins/src/orbitrender.rs` inspects the same formats.
- The Node CLI (`cli/evoury-cli.mjs`) and stdio MCP server (`mcp/evoury-mcp.mjs`) share the 18-tool contract with the Assistant and the Rust `atlas-cli` and `atlas-mcp` binaries.

## Store Action to Rust IPC Command Mapping (54 Commands)

### Library & Workspace (25)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `get_library_stats` | `desktopCommands.getLibraryStats` | Bridge API / diagnostics |
| `list_assets_paginated` | `desktopCommands.listAssetsPaginated` | `hydrateFromDesktop`, `runIntegritySweep` |
| `upsert_asset` | `desktopCommands.upsertAsset` | `hydrateFromDesktop`, `updateAsset`, `addTagToAssets`, `batchRenameAssets`, `applyTemplateToAssets`, `trashAssets`, `restoreAssets`, `stackAssets`, `convertAssetFormat` |
| `fts_search_ids` | `desktopCommands.ftsSearchIds` | Bridge API (FTS5 search) |
| `stack_assets` | `desktopCommands.stackAssets` | `stackAssets` |
| `unstack_asset` | `desktopCommands.unstackAsset` | `unstackAsset` |
| `auto_stack_suggestions` | `desktopCommands.autoStackSuggestions` | Bridge API |
| `auto_group_versions` | `desktopCommands.autoGroupVersions` | Bridge API |
| `list_embedded_fonts` | `desktopCommands.listEmbeddedFonts` | Bridge API |
| `list_library_roots` | `desktopCommands.listLibraryRoots` | `hydrateFromDesktop`, `scanLibraryRoot` |
| `add_library_root` | `desktopCommands.addLibraryRoot` | `hydrateFromDesktop`, `addLibraryRoot` |
| `update_library_root` | `desktopCommands.updateLibraryRoot` | `updateLibraryRoot` (`SettingsThemePanel`) |
| `remove_library_root` | `desktopCommands.removeLibraryRoot` | `removeLibraryRoot` (`SettingsThemePanel`) |
| `scan_library_root` | `desktopCommands.scanLibraryRoot` | `scanLibraryRoot` (`SettingsThemePanel`, `LibraryView` empty-state scan, auto-scan after add) |
| `pick_library_folder` | `desktopCommands.pickLibraryFolder` | `SettingsThemePanel` Browse buttons (native folder picker via `tauri-plugin-dialog`) |
| `list_collections` | `desktopCommands.listCollections` | `hydrateFromDesktop` |
| `upsert_collection` | `desktopCommands.upsertCollection` | `hydrateFromDesktop`, `addCollection` |
| `list_projects` | `desktopCommands.listProjects` | `hydrateFromDesktop` |
| `upsert_project` | `desktopCommands.upsertProject` | `hydrateFromDesktop`, `addProject` |
| `list_notes` | `desktopCommands.listNotes` | `hydrateFromDesktop` |
| `upsert_note` | `desktopCommands.upsertNote` | `hydrateFromDesktop`, `addNote`, `updateNote`, `togglePinNote` |
| `list_tasks` | `desktopCommands.listTasks` | `hydrateFromDesktop` |
| `upsert_task` | `desktopCommands.upsertTask` | `hydrateFromDesktop`, `addTask`, `toggleTask` |
| `list_saved_searches` | `desktopCommands.listSavedSearches` | `hydrateFromDesktop` |
| `upsert_saved_search` | `desktopCommands.upsertSavedSearch` | `hydrateFromDesktop`, `addSavedSearch` |

### Plugins (11)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `list_plugins` | `desktopCommands.listPlugins` | Bridge API |
| `set_plugin_executable` | `desktopCommands.setPluginExecutable` | Bridge API |
| `plugin_health` | `desktopCommands.pluginHealth` | `checkEngineHealth` |
| `run_plugin_job` | `desktopCommands.runPluginJob` | `runDryRunPlan`, `convertAssetFormat`, `runKaelovunIngest` |
| `send_plugin_naming_reply` | `desktopCommands.sendPluginNamingReply` | `submitNamingReply` |
| `cancel_plugin_job` | `desktopCommands.cancelPluginJob` | `cancelKaelovunJob` |
| `launch_kaelovun_gui` | `desktopCommands.launchKaelovunGui` | `launchKaelovunStandalone` (`KaelovunPanel`) |
| `typevault_audit_conflicts` | `desktopCommands.typevaultAuditConflicts` | Bridge API |
| `rightsguard_export_manifest` | `desktopCommands.rightsguardExportManifest` | Bridge API |
| `shippack_export_zip` | `desktopCommands.shippackExportZip` | Bridge API |
| `mindindex_search` | `desktopCommands.mindindexSearch` | Bridge API |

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

### Integrity & Duplicates (3)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `find_duplicates` | `desktopCommands.findDuplicates` | Bridge API |
| `resolve_duplicates` | `desktopCommands.resolveDuplicates` | `resolveDuplicateGroup` |
| `run_integrity_sweep` | `desktopCommands.runIntegritySweep` | `runIntegritySweep` |

### MCP Server & Embedded Tools (4)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `mcp_start` | `desktopCommands.mcpStart` | Bridge API |
| `mcp_stop` | `desktopCommands.mcpStop` | Bridge API |
| `mcp_status` | `desktopCommands.mcpStatus` | Bridge API |
| `mcp_call_embedded` | `desktopCommands.mcpCallEmbedded` | Bridge API |

### AI Proxy (1)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `ai_chat_proxy` | `desktopCommands.aiChatProxy` | `AssistantPanel.callUpstream` |

### Startup, Tray, Cleanup & Workspace Reset (5)
| Rust Command | Bridge Method | Primary Caller |
| --- | --- | --- |
| `get_startup_settings` | `desktopCommands.getStartupSettings` | `hydrateFromDesktop` |
| `set_startup_settings` | `desktopCommands.setStartupSettings` | `updateStartupSettings` (`SettingsThemePanel`) |
| `set_tray_color` | `desktopCommands.setTrayColor` | Store init + `setTheme` (including custom themes and `resetWorkspace`) |
| `cleanup_demo_data` | `desktopCommands.cleanupDemoData` | `hydrateFromDesktop` |
| `reset_workspace` | `desktopCommands.resetWorkspace` | `resetWorkspace` (`SettingsThemePanel`) |

Desktop startup behavior: `run_at_startup` registers the app in Windows autostart, `run_at_startup_in_tray` registers the same entry with `--tray` so the main window stays hidden at launch, and `close_to_tray` intercepts the window close button and keeps the process alive in the system tray. The first two options are mutually exclusive; both may be off. Settings persist in `startup-settings.json` under the app config directory and are re-applied at launch. The tray menu provides **Open Evoury** and **Quit Evoury**, and left-clicking the tray icon restores the main window. The tray icon is rendered from an embedded transparent logomark alpha mask and tinted with the active theme's `colors.logo` via `set_tray_color` (default `#ef8093`, matching the sidebar `EvouryLogo`); the frontend calls it at store initialization and on every theme change. `reset_workspace` clears all user library, collection, project, note, task, activity, search, macro, and FTS rows in SQLite while leaving the schema and plugin configuration intact.

Large library performance: desktop hydration fetches a 250-row first page for immediate paint, then streams remaining rows in 750-row pages up to the 5,000-row client window while `localStorage` keeps only a 24-row cache. Search and sort work over precomputed lowercase search descriptors cached per asset object, `findAutoStackSuggestions` precomputes names, palettes, and CRC signatures and switches to prioritized CRC/version/pHash/folder/name buckets above 1,500 live assets, and the library UI defers search and suggestion recomputation off the interaction path.

## DTO Mapping Notes

- `Asset`: Maps `rootId <-> libraryId`, `fileSize <-> sizeBytes`, `integrity <-> integrityStatus`, `versionLabel <-> slideLabel`, and `autoTags <-> smartTags`. `previewUrl <-> preview_url` and `previewThumbUrl <-> preview_thumb_url` carry raw on-disk preview paths (or `null`); legacy `data:image/svg+xml` placeholder values are discarded on load. `viewerKind` is derived from `archiveFormat` (`image`, `font`, `model3d`, `code`/`document`, otherwise `archive`).
- `ArchiveEntry`: Maps `size <-> sizeBytes` and category enums (`license_doc <-> document`, `transformable <-> design`, `preservable <-> font`).
- `LibraryRoot`: Maps `online <-> allowed` and `lastScanAt <-> last_scan_at` (empty string `""` <-> `null`).
- `LibraryScanResult`: Direct camelCase DTO (`rootId`, `path`, `discovered`, `added`, `updated`, `unchanged`, `removed`, `scannedAt`).
- `ArchiveFormat`: Scanner-cataloged loose files map to `image`, `font`, `model3d`, `code`, and `document`; archive formats remain `7z`, `zip`, `rar`, `tar`, and `dir`.
- `Collection`: Maps `kind <-> isSmart` and `query <-> smartQuery`.
- `StudioNote`: Encodes `{ category, text }` JSON inside Rust's `body` column, with automatic plain-markdown fallback when notes are written via CLI or MCP.
- `TaskItem`: Maps `createdAt <-> updatedAt`.
- `KeepRule`: Maps `"7z" | "smallest" | "newest"` to Rust `DuplicateRule` (`"prefer7z" | "keep_smallest" | "keep_newest"`).

## Library Scanning & Root Management

- **Add / edit / delete:** Settings -> Library Folders & Scope provides native folder browsing (`pick_library_folder`), inline rename/path editing (`update_library_root`), and inline delete confirmation (`remove_library_root`). Duplicate folder paths are rejected. Deleting a root also removes its cataloged assets and FTS rows. Renaming preserves scope flags and the last scan time; changing the path resets the scan time until the new folder is scanned.
- **Scan (`scan_library_root`):** Runs on a worker thread (`#[tauri::command(async)]`), walks the folder recursively (depth cap 24, symlinked directories skipped), catalogs supported archive, image, font, 3D, code, and document files, reads sibling `<file>.kaelovun.json` sidecars, and skips hidden files, temporary artifacts, `_Inbox`, and sidecar files themselves.
- **Merge/preserve/prune:** Existing catalog rows are matched by normalized path and merged with `merge_scanned_asset` so user tags, rating, favorite, notes, collections, projects, trash state, and version stacks survive rescans. Rows whose files disappeared are pruned, and `last_scan_at` plus `asset_count` update in SQLite. Each scan emits `CatalogUpdated` with the affected ids; the store refreshes assets and roots via `list_assets_paginated` and `list_library_roots`.
- **Previews & thumbnails:** The scanner pairs companion files within each folder only: archives are deduped by `(modified, format rank, reverse path)` (`7z > rar > zip > tar`), split volumes use only the first volume, `.kaelovun-part` partial outputs are ignored, and previews prefer `avif > webp > jpg/jpeg > png`. Companion previews/thumbs are consumed rather than indexed as separate assets; standalone raster images are indexed with themselves as the preview and an optional `Name.thumb.*` as the thumbnail; orphan `.thumb.*` files are skipped. `preview_thumb_url` is persisted by `v005_asset_preview_thumb`. Tauri's `assetProtocol.scope` stays empty: stored roots are granted to the asset protocol at startup and each root is granted on add/update/scan. `src/lib/preview-url.ts` converts disk paths to `asset:` URLs (using `__TAURI_INTERNALS__.convertFileSrc` with an `http://asset.localhost/...` / `asset://localhost/...` fallback), and `src/components/AssetPreview.tsx` renders a clean format-icon fallback instead of a fake placeholder whenever no preview exists or an image fails to load.

