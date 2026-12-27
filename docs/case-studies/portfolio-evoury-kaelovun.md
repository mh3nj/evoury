# Evoury v2.0.0 and Kaelovun v2.0.0: Technical Portfolio Case Study

Detailed engineering breakdown prepared for **mh3n.com**.

Credits: developed by Mohsen Jafari(mh3n.com) from Dahgan(dahgan.com) and brand identity design of Parsegan(parsegan.com).

## Architecture

Evoury and Kaelovun were originally two separate codebases: Evoury (`mh3nj/evoury`) as a Rust/Tauri desktop asset manager, and Kaelovun (`mh3nj/kaelovun`) as a Python automation tool for inspecting, converting, verifying, and archiving Adobe and Affinity packages.

The v2.0.0 architecture unifies both tools without coupling their runtimes:

1. **Evoury Desktop & Web Shell**: React 19 + TypeScript + Tailwind CSS v4 frontend running inside Tauri on desktop and Vite + Express in the web preview. All visual state is driven by a single Zustand store (`useEvouryStore.ts`) backed by explicit undo/redo history stacks.
2. **Kaelovun Processing Sidecar**: Packaged separately as a Python CLI (`kaelovun-cli`) communicating over newline-delimited JSON (NDJSON) stdout events and single-line JSON stdin replies. Flipping `write_sidecar` to `True` makes every archived package self-describing via `.kaelovun.json`.
3. **Peer Engine Suite**: Six domain-focused workspaces sit alongside Kaelovun inside Evoury: LookForge (color palettes and `.cube` LUT previews), TypeVault (font metadata and glyph inspection), OrbitRender (3D mesh inspection), RightsGuard (license clearance tracking), ShipPack (delivery bundle manifests), and MindIndex (local semantic query workflow).
4. **AI Assistant, CLI, and MCP Bridge**: A unified 18-tool catalog contract powers three surfaces: the built-in GPT-style Assistant panel, a scriptable Node.js CLI (`evoury-cli.mjs`), and a dependency-free stdio JSON-RPC 2.0 MCP server (`evoury-mcp.mjs`).
5. **Security Proxy Boundary (`server.ts`)**: Local LLM servers (Ollama, LM Studio, vLLM, Atomic Chat) are called directly via browser loopback requests. Cloud LLM APIs route through `/api/ai/chat`, which enforces an explicit HTTPS host allowlist and blocks loopback or private network targets.

## Stack

### Languages
- TypeScript 7 (frontend shell, pure domain logic, visual indexing, Express proxy, tests)
- Rust (Tauri command layer, process supervision, filesystem watcher, SQLite migrations)
- Python 3 (Kaelovun sidecar bridge, NDJSON protocol, interactive naming handoff)
- SQL (SQLite FTS5 archive-content indexing and integrity tracking)
- JavaScript ES Modules (dependency-free CLI and stdio MCP binaries)

### Frameworks
- React 19 and Vite 8
- Tauri (desktop host, `tauri.conf.json` locked CSP and empty static `assetScope`)
- Express (development Vite middleware host and allowlisted cloud AI proxy)
- Tailwind CSS v4 (`@layer components` styling system supporting light/dark macOS Sequoia surfaces and RTL layout)

### Libraries
- Zustand (persisted state management and snapshot-based undo/redo)
- Lucide React (consistent hairline icon language)
- Node built-in `node:test` and `node:assert/strict` (unit testing with zero test runner bloat)
- Python `unittest` (NDJSON bridge validation)
- `notify` crate (desktop `_Inbox` filesystem watching in Rust)
- Playwright CLI (end-to-end headless Chromium verification and screenshot capture)

### Database
- Web preview: `localStorage` persistence with JSON catalog export/import.
- Desktop Tauri target: SQLite with migration `v003_fts_and_integrity.rs` adding FTS5 virtual tables across embedded archive contents, `last_verified_at` timestamps, and sidecar status tracking.

### Infrastructure
- Single Node.js runtime on port 3000 for web preview and `/api/ai/chat` proxy.
- PyInstaller multi-target spec (`Kaelovun.spec`) emitting both `Kaelovun.exe` (GUI) and `kaelovun-cli.exe` (headless console sidecar).
- Single repository with PolyForm Noncommercial 1.0.0 licensing and documentation under `docs/`.

## Core Features

- **Archive-First Asset Management**: Inspect PSD, AI, INDD, Affinity, font, 3D OBJ, code, and license files inside `.7z`/`.zip`/`.rar` packages without unpacking entire archives.
- **Version Stacks & Comparison**: Drag a card onto another asset or pick a searchable combobox in the Inspector to link versions, auto-stack similar assets, assign custom stack titles and per-slide labels, scrub previews horizontally, navigate slides with `[` and `]`, and compare versions with Split Slider, Side-by-Side, or Difference Overlay modes.
- **Color Search & Palette Indexing**: Background thumbnail analysis extracts dominant palettes and 64-bit difference hashes. The Color Search popover and the `color:#HEX~tolerance` search operator match assets by CIE76 Delta-E distance.
- **Kaelovun v2.0.0 Pipeline**: Drop files into `_Inbox`, run dry-run plans (`--plan`), verify CRC32 integrity (`--verify-only`), check Adobe/Affinity reachability (`--health`), write `.kaelovun.json` sidecars automatically, and pause for interactive naming handoff.
- **Duplicate Intelligence**: Detects byte-identical CRC32 matches, overlapping archives by embedded file ratio, and shared fonts/assets across packages with one-click metadata merge and undoable recycle.
- **Six Peer Engines**: LookForge, TypeVault, OrbitRender (`.obj`, `.gltf`, `.glb`), RightsGuard, ShipPack, and MindIndex integrated into a unified workspace switcher.
- **Full Localization (`en`, `fa`, `de`)**: Complete translation coverage with automatic `dir="rtl"` document switching and logical CSS spacing for Farsi.
- **Pagination Everywhere**: Configurable page sizes and `Shift+Arrow` keyboard paging across Library, Notes, Tasks, Fonts & Licenses, and Health tables.
- **Customizable Keyboard Shortcuts**: In-app click-to-record shortcut editor with live conflict detection, reset-to-defaults, and synced keycaps across the UI and Command Palette.
- **Undo & Redo**: Full action history supporting `Ctrl+Z`, `Ctrl+Y`, and `Ctrl+Shift+Z` from keyboard or footer controls.
- **Multi-Provider AI Assistant & 18 MCP Tools**: 11 provider presets (local and cloud), per-session API keys with optional local storage persistence, temperature/top-p/max-tokens/system prompt controls, session USD budget meter, token accounting, thread CRUD, and Approve/Deny confirmation cards for mutating tool calls.

## UI / UX

The interface was rebuilt around a calm, full-bleed **macOS Sequoia** layout without synthetic window chrome or decorative status clutter. Primary navigation lives in a compact translucent toolbar paired with a collapsible sidebar for Vault views, Libraries, Collections, Projects, Saved Searches, and Tags. Secondary metadata opens in a right-hand Inspector, keeping visual assets dominant.

## Components

Key reusable components include:

- **`LibraryView.tsx`**: Virtualized-ready paginated grid/list views, hover-scrub version strips, drag-to-stack overlays, inline selection bar, and contextual right-click menu.
- **`Inspector.tsx`**: Grouped specification rows, custom stack naming, slide label editor, palette swatches, similar-asset lookup, and license/font summaries.
- **`AssistantPanel.tsx`**: Three-column chat workspace (thread sidebar, safe JSX markdown timeline with tool-call trace cards, collapsible model/API/MCP/budget drawer).
- **`PaginationBar.tsx`**: Shared accessible paginator with page-size selector, direct page jump input, and `evoury:page-step` keyboard listener.
- **`SettingsThemePanel.tsx`**: Language switcher, light/dark appearance and curated color themes, allowed library folder registry, palette extraction controls, and interactive keyboard shortcut recorder.
- **`ColorSearchControl.tsx`**: Top-bar color search popover with preset swatches, custom color input, library colors, and a Delta-E tolerance slider.
- **`AboutModal.tsx`**: Version specification card and attribution dialog accessible from the top-bar info (`i`) icon.

## Data Flow

1. **Ingest Flow**: File enters `_Inbox` -> `inbox_watcher.rs` detects change -> `kaelovun.rs` spawns `kaelovun-cli --json` -> NDJSON events stream progress -> optional `awaiting_name` pauses for stdin JSON reply -> `.kaelovun.json` sidecar written -> Evoury indexes entries into FTS5 / store state.
2. **Search & Pagination Flow**: User enters query -> `searchAssetsFTS` scores names, tags, folders, and embedded archive paths -> results are grouped into version stacks -> `paginate()` slices the active page and exposes bounds to `PaginationBar` and arrow-key navigation.
3. **AI & MCP Tool Flow**: User sends message in `AssistantPanel` -> local provider URLs call loopback directly; cloud URLs POST to `/api/ai/chat` -> model emits tool call -> mutating tools pause for explicit Approve/Deny confirmation -> `executeEvouryTool()` runs against store state -> JSON result returns to the model loop -> token usage and session USD cost update live.
4. **External Automation Flow**: CLI (`evoury-cli.mjs`) or stdio MCP client (`evoury-mcp.mjs`) reads/updates the exported catalog JSON directly using the same 18 tool names.

## Algorithms

- **Duplicate & Overlap Detection (`detectDuplicates`)**: Groups live assets by exact CRC32 content signature first, then computes pairwise Jaccard-style embedded entry overlap percentages to surface repackaged variants and shared font dependencies without decompressing payloads.
- **Version Stack Grouping (`buildVersionStacks`)**: Collapses assets sharing a `stackId` into ordered slides, guarantees a single cover selection, and keeps arrow-key focus synchronized with the visible paginated slice.
- **FTS Query Parser (`searchAssetsFTS`)**: Parses quoted phrases and field operators (`tag:`, `format:`, `in:`, `has:`, `rating>=`, `color:`) to search top-level metadata, nested archive entry paths, and extracted palettes deterministically.
- **Shortcut Normalization & Conflict Detection (`shortcuts.ts`)**: Canonicalizes modifier ordering (`ctrl+shift+k`, `meta` mapped cleanly) so user-recorded combos match consistently across operating systems and flag collisions before saving.
- **Palette Extraction & Perceptual Hashing (`palette.ts`)**: Builds dominant colors from coarse RGB buckets merged by perceptual distance and derives a 64-bit difference hash from a 9x8 grayscale grid.
- **Perceptual Similarity & Auto-Stack Suggestions**: Compares CRC signatures, 64-bit difference hashes, CIE76 Lab palette distance, and version-aware names to propose non-destructive stack merges with one-click acceptance.
- **Safe Markdown Rendering (`AssistantPanel.tsx`)**: Parses headings, code fences, inline code, bold text, and lists directly into React JSX nodes instead of using HTML injection sinks.

## Performance

- **Zero-Unpack Browsing**: Reading `.kaelovun.json` sidecars eliminates spawning 7-Zip during library browsing, search, and duplicate scanning.
- **Bounded Rendering via Pagination**: Defaulting to 12 items per page across Library, Notes, Tasks, Fonts & Licenses, and Health caps DOM node counts and image decodes regardless of catalog size.
- **Incremental Filtering & Memoization**: Filtered asset lists, duplicate groups, embedded font maps, and pagination slices are wrapped in `useMemo`, preventing unrelated inspector or drawer edits from recomputing catalog scans.
- **Dependency-Free Automation Binaries**: `evoury-cli.mjs` and `evoury-mcp.mjs` use only Node standard library modules (`node:fs`, `node:path`, `node:readline`) for instant cold start.

## Optimization

- Moved custom `.mac-*` utility rules inside Tailwind v4 `@layer components` so spacing and responsive utility classes override cleanly without specificity fights.
- Replaced hard-coded `left`/`right`/`pl-`/`pr-` properties with CSS logical properties (`start`/`end`, `ps-`/`pe-`, `borderInlineEnd`, `text-start`/`text-end`) so Farsi RTL flips cleanly with zero duplicate stylesheets.
- Consolidated 11 AI provider presets into a single declarative config module (`ai-providers.ts`) supporting OpenAI-compatible, Anthropic Messages, and Gemini endpoints.
- Added explicit `evoury:page-step` window events so `Shift+ArrowLeft` / `Shift+ArrowRight` works cleanly across active paginated panels without prop drilling.

## Problems

1. **CSS Specificity Collisions**: Earlier custom component classes outside Tailwind layers overrode padding and border utilities, causing cramped toolbar controls and misaligned badges.
2. **Stale Shortcut Hints**: Adding the AI Assistant tab shifted `Ctrl+1..6` assignments, leaving older hints inside the Command Palette and static documentation.
3. **Cloud AI Proxy Safety**: Supporting 11 user-selectable AI providers risked turning `/api/ai/chat` into an open SSRF relay if arbitrary URLs were accepted.
4. **Incomplete RTL & Hardcoded Strings**: Several secondary panels contained hardcoded English headers, placeholders, and physical left/right borders that broke symmetry in Farsi (`fa`).
5. **Token Accounting on Tool-Calling Turns**: Appending an empty assistant placeholder message before streaming/tool execution meant thread token totals could stay at zero unless explicitly reconciled after each round.

## Debugging

- **Layer Inspection**: Reproduced layout overrides in headless Chromium via `playwright-cli` and inspected computed box models against Tailwind utility classes.
- **Shortcut Matrix Audit**: Cross-referenced `DEFAULT_SHORTCUTS`, `App.tsx` key handlers, `ShortcutsModal.tsx`, and `CommandPalette.tsx` to find drift.
- **i18n Key Parity Checks**: Built automated unit assertions comparing every key in `TRANSLATIONS.en`, `TRANSLATIONS.fa`, and `TRANSLATIONS.de` to catch missing or drifting strings.
- **Copy Sweep**: Ran repository-wide scans to keep UI copy, comments, and documentation free of formatting artifacts.

## Solution

- Wrapped all `.mac-*` styles in `@layer components` and enforced calm translucent surfaces with hairline dividers.
- Centralized shortcut definitions and rendering helpers in `src/lib/shortcuts.ts` so Settings, Command Palette, Shortcuts Modal, and `App.tsx` all read the exact same live bindings.
- Locked `/api/ai/chat` behind `ALLOWED_CLOUD_HOSTS` HTTPS verification while routing local inference (`ollama`, `lmstudio`, `vllm`, `atomic_chat`) directly over browser loopback.
- Expanded `src/lib/i18n.ts` to cover every panel, modal, table header, viewer tab, and assistant control across English, Farsi, and German, switching remaining components to logical CSS properties.
- Reconciled final prompt/completion token counts and USD session cost totals after each tool-calling iteration inside `AssistantPanel.tsx`.

## Compatibility

### Operating Systems
- Web preview & CLI/MCP: Linux, macOS, Windows (Node.js 20+)
- Desktop Tauri integration targets: Windows 10/11, macOS 13+ (Sequoia visual target), Linux

### Browsers
- Chromium / Google Chrome (verified via headless Playwright Chromium)
- Edge, Safari, Firefox (modern evergreen releases supporting CSS `color-mix`, logical properties, and `backdrop-filter`)

### Hardware
- Low-memory workstation friendly (no mandatory GPU/WebGL requirements; 3D OBJ viewer renders via 2D Canvas)
- Optional local GPU acceleration when paired with external Ollama, LM Studio, or vLLM servers

### Versions
- Evoury: `v2.0.0`
- Kaelovun bridge: `v2.0.0` (NDJSON protocol v1)
- MCP server: `v2.0.0` (protocol `2024-11-05`)

## Security

- **No Hardcoded Secrets**: API keys are never bundled or written into source control; the Assistant keeps keys in memory by default with an explicit opt-in toggle for browser-local storage.
- **SSRF Protection**: `server.ts` validates protocol (`https:`) and hostname allowlists on `/api/ai/chat` and rejects loopback, link-local, and private network destinations.
- **Human-in-the-Loop Tool Safety**: Mutating MCP tools pause for explicit Approve/Deny confirmation before changing tags, ratings, stacks, notes, tasks, or verification state.
- **Locked Desktop Capabilities**: `tauri.conf.json` sets `"all": false`, keeps `assetScope: []` empty until runtime library registration, and applies a strict Content Security Policy.
- **Safe Rendering**: Markdown in chat responses is rendered through typed React JSX nodes with zero raw HTML injection.

## Offline / Privacy

- Core asset browsing, archive manifest search, duplicate detection, notes, tasks, pagination, shortcuts, and all six peer engines work fully offline with zero cloud uploads.
- Local AI inference through Ollama, LM Studio, vLLM, or Atomic Chat stays on loopback.
- Cloud AI requests occur only when the user explicitly selects a cloud provider, supplies a key, and sends a prompt.
- Note: Native Rust/Tauri binaries and Python PyInstaller executables are built from `src-tauri/` and `plugins/kaelovun/` on the target desktop toolchain. They are not part of the web preview.

## Build / Deployment

- **Web App**: `npm run build` compiles the Vite production bundle; `npm start` runs `tsx server.ts`.
- **Unit & Integration Checks**: `npm test` executes Node test suites for domain logic, visual indexing, engine helpers, i18n parity, preview URL handling, Tauri bridge mappings, and MCP tools.
- **CLI / MCP Distribution**: Published as executable ES module scripts via `package.json` `"bin"` (`evoury-cli`, `evoury-mcp`).
- **Desktop Packaging**: Build the Kaelovun sidecar with PyInstaller from `plugins/kaelovun/Kaelovun.spec`, copy `dist/kaelovun-cli.exe` to `src-tauri/binaries/kaelovun-cli-x86_64-pc-windows-msvc.exe`, then run `cargo tauri build` from the repository root.

## Repository

- Evoury: `https://github.com/mh3nj/evoury`
- Kaelovun: `https://github.com/mh3nj/kaelovun`
- Studio: `https://dahgan.com`
- Portfolio: `https://mh3n.com`
- Brand Identity: `https://parsegan.com`
