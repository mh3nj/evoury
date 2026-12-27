# Evoury & Kaelovun v2.0.0: Studio Case Study

Executive project summary prepared for **dahgan.com**.

Credits: developed by Mohsen Jafari(mh3n.com) from Dahgan(dahgan.com) and brand identity design of Parsegan(parsegan.com).

## Architecture

Evoury v2.0.0 pairs a calm macOS Sequoia-inspired creative asset manager with Kaelovun v2.0.0, a decoupled processing sidecar communicating through NDJSON events and `.kaelovun.json` manifests. A unified 18-tool contract powers the built-in AI Assistant, standalone CLI, and stdio MCP server.

## Stack

- **Languages**: TypeScript, Rust, Python, SQL, ES Modules
- **Frameworks**: React 19, Vite 8, Tauri v2, Express, Tailwind CSS v4
- **Libraries**: Zustand, Lucide React, `node:test`, `unittest`, `notify`, Playwright CLI
- **Database**: SQLite with FTS5 archive-content indexing (desktop target); `localStorage` with JSON export/import (web preview)
- **Infrastructure**: Node.js proxy on port 3000, PyInstaller sidecar packaging (`Kaelovun.spec`), GitHub-ready repository layout

## Core Features

- Zero-unpack archive browsing with CRC32 integrity verification and sidecar manifests.
- Searchable version linking, drag-to-stack groups, custom slide labels, hover scrub, and split/overlay visual comparison.
- Automatic palette extraction, CIE76 color search, and perceptual similarity suggestions.
- Six peer engines: LookForge, TypeVault, OrbitRender, RightsGuard, ShipPack, and MindIndex.
- Complete English, Farsi (RTL), and German localization with logical CSS layout.
- Pagination, Undo/Redo, and customizable keyboard shortcuts with live conflict detection.
- Local and cloud AI Assistant (11 provider presets) with budget metering and 18 MCP tools.

## UI / UX

Clean, full-bleed macOS Sequoia surfaces with restrained typography, translucent toolbars, collapsible navigation, and a right-hand Inspector.

## Components

Modular library grid/list views, Inspector, Kaelovun queue, peer engine panels, shared `PaginationBar`, interactive shortcut recorder, and three-column AI Assistant workspace.

## Data Flow

Assets enter `_Inbox`, stream structured NDJSON progress from `kaelovun-cli`, emit `.kaelovun.json` sidecars, index into FTS5 search, and expose safe read/write operations to both the Assistant UI and external MCP/CLI clients.

## Algorithms

CRC32 exact duplicate detection, embedded entry overlap scoring, FTS query parsing, dominant-color extraction with 64-bit difference hashes, CIE76 color matching, deterministic version-stack grouping, and canonical shortcut conflict detection.

## Performance

Sidecar manifests eliminate repeated archive decompression, pagination caps rendered DOM nodes at 12 items by default, and dependency-free Node scripts start immediately for CLI and MCP automation.

## Optimization

Scoped custom styles inside Tailwind `@layer components`, migrated layouts to logical CSS properties for zero-duplication RTL support, and centralized provider presets and shortcut definitions.

## Problems

Style layer collisions, drifted shortcut hints after adding the AI Assistant tab, SSRF exposure on configurable AI endpoints, and incomplete secondary-panel localization.

## Debugging

Reproduced visual and keyboard issues in headless Chromium with Playwright, verified translation key parity via automated unit tests, and audited shortcut bindings against one source of truth.

## Solution

Unified styling inside Tailwind layers, enforced an HTTPS host allowlist on `/api/ai/chat`, added complete `en`/`fa`/`de` translations, and synchronized shortcuts across Settings, Command Palette, and global listeners.

## Compatibility

- **Operating systems**: Windows 10/11, macOS 13+, Linux
- **Browsers**: Chrome, Edge, Safari, Firefox
- **Hardware**: Standard studio workstations (optional GPU for external local LLM servers)
- **Versions**: Evoury v2.0.0, Kaelovun bridge v2.0.0, MCP protocol `2024-11-05`

## Security

Session-only API keys by default, strict HTTPS host allowlist for cloud AI proxying, explicit Approve/Deny confirmation for mutating AI tools, safe JSX markdown rendering, and locked Tauri CSP with empty static `assetScope`.

## Offline / Privacy

Full library curation, archive search, notes, tasks, and peer engines run offline. Local LLM providers connect directly on loopback; cloud APIs are used only on explicit opt-in.

## Build / Deployment

Built via `npm run build` and verified with `npm test` and `npm run lint`. Desktop Rust/Tauri and Python PyInstaller artifacts are built from `src-tauri/` and `plugins/kaelovun/` on the target OS.

## Repository

- Evoury: `https://github.com/mh3nj/evoury`
- Kaelovun: `https://github.com/mh3nj/kaelovun`
- Studio: `https://dahgan.com`
- Portfolio: `https://mh3n.com`
- Brand Identity: `https://parsegan.com`
