<<<<<<< HEAD
![Evoury v2.0.0 banner](docs/banner.webp)

=======
<<<<<<< HEAD
>>>>>>> 190e6875e3d9af7b133fd6fd7c032ff84a2fc2fc
# Evoury v2.0.0

[![Version](https://img.shields.io/badge/version-2.0.0-blue)](https://github.com/mh3nj/evoury/releases)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-orange)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB)](https://v2.tauri.app)
[![Rust](https://img.shields.io/badge/Rust-workspace-000000)](Cargo.toml)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933)](package.json)

Evoury is an offline-first desktop creative asset manager for design archives. It catalogs archive files, images, fonts, 3D models, code, and documents from folders you register, reads `.kaelovun.json` manifests, and stores tags, notes, collections, version stacks, and license data in a local SQLite database.

Kaelovun v2.0.0 runs beside Evoury as the archive processing sidecar. Six peer engines cover color grading, typography, 3D inspection, rights clearance, delivery packaging, and local semantic lookup.

![Evoury v2.0.0 library workspace](docs/screenshots/library.webp)

## Screenshots

| Color search | Version linking |
| --- | --- |
| ![Color search popover with palette swatches and tolerance controls](docs/screenshots/color-search.webp) | ![Inspector version linking combobox with version stack](docs/screenshots/version-linking.webp) |
| LookForge | OrbitRender |
| ![LookForge LUT grading and CMYK gamut workspace](docs/screenshots/engines-lookforge.webp) | ![OrbitRender 3D model inspection workspace](docs/screenshots/engines-orbitrender.webp) |
| Kaelovun | Assistant |
| ![Kaelovun inbox queue and archive profile](docs/screenshots/kaelovun.webp) | ![Assistant chat with tool call output and model settings](docs/screenshots/assistant.webp) |

Screenshots use a sample catalog for illustration. Fresh installs start with an empty library.

Palette extraction is configured in Settings:

![Color palettes and visual indexing settings](docs/screenshots/palette-indexing.webp)

## Features

- **Library indexing.** Register folders in Settings and scan one library or all libraries. Evoury catalogs archives (`.7z`, `.zip`, `.rar`, `.tar`, `.tgz`), images, fonts, 3D files, code, and documents. It pairs Kaelovun previews and thumbnails, reads embedded manifests, and skips `_Inbox`, hidden files, and partial outputs. Desktop mode stores the catalog in SQLite with FTS5 search.
- **Version stacks and linking.** Auto-stack and similar-version suggestions combine CRC signatures, 64-bit difference hashes, CIE76 Lab palette distance, and version-aware name matching. Link versions from the searchable Inspector combobox or by dragging one card onto another. Compare stacked versions with split, side-by-side, and difference overlay modes.
- **Palette extraction and color search.** Background thumbnail analysis extracts dominant colors and a 64-bit difference hash. Search by preset, custom, or library colors with a CIE76 Delta-E tolerance, or use the search operator directly, for example `color:#A66544~30`.
- **Kaelovun v2.0.0 processing.** The bundled Python sidecar inspects, previews, packages, converts, and verifies creative assets. It emits NDJSON progress events, pauses for interactive naming over stdin, and writes hybrid `.kaelovun.json` sidecars by default. The standalone `Kaelovun.exe` GUI is available from the Kaelovun workspace.
- **Six peer engines.** LookForge handles `.cube` LUTs and CMYK gamut checks. TypeVault parses SFNT fonts and reports license conflicts. OrbitRender inspects `.obj`, `.gltf`, and `.glb` models. RightsGuard builds license clearance matrices. ShipPack prepares delivery bundles. MindIndex searches colors and asset metadata by concept.
- **Assistant, CLI, and MCP.** The AI Assistant connects to local providers on loopback or cloud providers through an allowlisted proxy. The same 18 tools are available to the Node.js CLI (`cli/evoury-cli.mjs`), the stdio MCP server (`mcp/evoury-mcp.mjs`), and the native Rust binaries in `crates/atlas-cli` and `crates/atlas-mcp`.
- **Three languages.** English, Farsi with right-to-left layout, and German cover the interface, including validation messages and pagination.
- **Desktop behavior.** Startup, tray launch, close-to-tray, undo and redo, customizable shortcuts, and a theme-aware tray icon are handled in the Tauri host. API keys stay in memory unless you enable local storage for them.

## Repository Layout

```text
.
├── cli/                       # Node.js CLI (evoury-cli.mjs)
├── mcp/                       # Node.js stdio MCP server (evoury-mcp.mjs)
├── crates/
│   ├── atlas-core/            # Domain models, scanner, stacking, duplicates, search, CRC32/SHA-256
│   ├── atlas-db/              # SQLite repository, FTS5, migrations v001 to v005
│   ├── atlas-events/          # Typed event bus
│   ├── atlas-plugins/         # Plugin trait, Kaelovun adapter, six engine plugins
│   ├── atlas-cli/             # Native evoury-cli binary
│   └── atlas-mcp/             # Native evoury-mcp stdio server (18 tools)
├── src-tauri/                 # Tauri v2 host, 54 IPC commands, tray, autostart, AI proxy
├── plugins/
│   ├── kaelovun/              # Kaelovun v2.0.0 Python sidecar and desktop GUI
│   └── manifests/             # Manifests for Kaelovun and the six peer engines
├── src/                       # React 19, TypeScript, and Tailwind CSS v4 frontend
├── docs/                      # Architecture, CLI and MCP reference, engines, case studies, screenshots
├── server.ts                  # Web preview server and cloud AI proxy
├── Cargo.toml                 # Rust workspace
└── package.json               # Frontend, CLI, and MCP scripts
```

## Requirements

- Node.js 22 or newer for the frontend, CLI, and MCP server.
- Rust stable and the Tauri v2 prerequisites for your platform. Install the Tauri CLI with `cargo install tauri-cli --version "^2"` if `cargo tauri` is not available.
- Python 3.11 or newer for the Kaelovun plugin and its tests.
- PyInstaller when building the Kaelovun sidecar executable.
- Optional external tools used by Kaelovun workflows: Adobe Photoshop and Illustrator or Affinity, plus 7-Zip and WinRAR for archive creation.

## Getting Started

### Desktop App

The desktop build expects a compiled Kaelovun sidecar at `src-tauri/binaries/kaelovun-cli-<target-triple>.exe` (or without `.exe` on other platforms). Build it first from the plugin sources:

```powershell
npm install

cd plugins/kaelovun
copy config.example.py config.py
python -m pip install -r requirements-dev.txt
python -m pip install pyinstaller
python -m pytest tests -q
python -m PyInstaller Kaelovun.spec --noconfirm --clean
copy dist\kaelovun-cli.exe ..\..\src-tauri\binaries\kaelovun-cli-x86_64-pc-windows-msvc.exe
cd ..\..
```

Use the host Rust target triple in the file name on macOS or Linux (`rustc -vV` prints the host). Then test and package the workspace:

```powershell
cargo test --workspace
cargo tauri build --bundles msi,nsis
```

On Windows the installers are written to:

```text
target/release/bundle/msi/Evoury_2.0.0_x64_en-US.msi
target/release/bundle/nsis/Evoury_2.0.0_x64-setup.exe
```

### First Run

Evoury opens with an empty library and does not seed sample assets. Open Settings, go to Library Folders & Scope, and add a folder to scan. On desktop, catalogs and user data are stored in `evoury.db`. The desktop app can run at login, start hidden in the system tray, and keep running in the tray when the main window closes.

### Web Preview

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. To use another port, set `PORT` before starting the server, for example `$env:PORT=3010; npm run dev` in PowerShell or `PORT=3010 npm run dev` on macOS and Linux, then open `http://localhost:3010`.

The browser preview keeps catalog data in `localStorage` and uses deterministic in-browser simulations for desktop-only actions. Local models (Ollama, LM Studio, vLLM, Atomic Chat) are called directly on loopback. Cloud providers route through `/api/ai/chat` in `server.ts` or through the Rust `ai_chat_proxy` command in the desktop app, with an HTTPS host allowlist and checks against private network addresses.

### CLI and MCP

```powershell
node cli/evoury-cli.mjs --help
node mcp/evoury-mcp.mjs --catalog .\evoury-catalog.json
```

The native binaries read the SQLite catalog directly:

```powershell
cargo run -p atlas-cli -- --db .\evoury.db stats --json
cargo run -p atlas-mcp -- --db .\evoury.db
```

See [docs/cli-mcp.md](docs/cli-mcp.md) for commands, tool names, and client configuration.

## Testing

```powershell
npm test
npm run lint
npm run build

cargo test --workspace

cd plugins/kaelovun
python -m pytest tests -q
```

The Node test suite covers domain logic, version linking and similarity, palette extraction and color search, peer engine helpers, preview URL handling, Tauri IPC mappings, MCP tool definitions, and translation key parity across English, Farsi, and German. The Rust workspace covers the core catalog, SQLite layer, scanner, plugin adapters, and MCP handler. The Python suite covers the Kaelovun pipeline, archive safety, NDJSON bridge, and interactive naming.

## Documentation

- [Architecture](docs/architecture.md)
- [CLI and MCP Reference](docs/cli-mcp.md)
- [Peer Engines](docs/engines.md)
- [Portfolio Case Study](docs/case-studies/portfolio-evoury-kaelovun.md)
- [Studio Case Study](docs/case-studies/studio-evoury-kaelovun.md)
- [Changelog](CHANGELOG.md)

## Contributing and Security

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

Evoury v2.0.0 and the bundled Kaelovun plugin are licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). Noncommercial use, personal projects, study, and use by noncommercial organizations are permitted. Commercial use requires a separate license from the copyright holder.

## Credits

Developed by Mohsen Jafari ([mh3n.com](https://mh3n.com)) from Dahgan ([dahgan.com](https://dahgan.com)).

Brand identity design by Parsegan ([parsegan.com](https://parsegan.com)).
=======
<p align="center">
  <img src="docs/images/logo.png" alt="Evoury Logo" width="120" height="120" style="border-radius: 20px;">
</p>

<h1 align="center">Evoury</h1>

<p align="center">
  <strong>Offline-first Creative Asset Manager</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#installation">Installation</a> •
  <a href="#development">Development</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#contributing">Contributing</a> •
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.2.0-blue.svg" alt="Version">
  <img src="https://img.shields.io/badge/rust-2021-orange.svg" alt="Rust Edition">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License">
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg" alt="Platform">
</p>

---

## About

Evoury is a powerful, offline-first creative asset manager built with Tauri, React, and Rust. Designed for creative professionals who need fast, reliable access to their digital assets without compromising on performance or privacy.

### Why Evoury?

- **Offline-first**: Your assets stay on your machine. No cloud dependency.
- **Blazing fast**: Built with Rust for performance that scales with your library.
- **Modular architecture**: 40+ specialized crates for maximum flexibility.
- **Beautiful UI**: Modern, responsive interface built with React and Tailwind CSS.

---

## Features

### Core Engine

- **Multi-format Support**: Images, videos, 3D models, audio, documents, and more
- **Smart Asset Pairing**: Automatically groups related files (e.g., `.blend`, `.fbx`, `.png`)
- **Asset State Machine**: Track assets through discovery, validation, indexing, and archival
- **Event-driven Architecture**: Decoupled services communicating via event bus

### Library Management

- **Advanced Scanner**: Full, incremental, folder-specific, and background scanning modes
- **Filesystem Watcher**: Real-time sync without manual refresh
- **Metadata Pipeline**: Extract, normalize, validate, and cache metadata automatically
- **Duplicate Detection**: SHA256, perceptual hashing, and metadata-based detection

### Search & Organization

- **Persistent Search Index**: Lightning-fast full-text search with FTS5
- **Smart Collections**: Rule-based auto-updating collections
- **Advanced Query Language**: Filter by type, tag, rating, date, camera, and more
- **Search Profiles**: Save and switch between search configurations

### Workspace System

- **Persistent Workspaces**: Remember your entire session state
- **Multiple Workspaces**: Switch between different project contexts
- **Workstations**: Pre-configured layouts with tools, shortcuts, and themes
- **Dockable Panels**: Fully customizable layout engine

### Appearance

- **Theme Studio**: 34 mh3nj color themes built in (17 families, dark and light). Apply, live-preview, edit, create, save, save and apply, import VS Code or Evoury theme JSON, export, or delete themes. A custom copy overrides a built-in with the same id; delete the copy and the original returns.
- **Dark, light or system mode** with density, accent color, radius and typography tokens. The active color theme is remembered across launches.

### Health & Maintenance

- **Health Engine**: Check filesystem, database, cache, and metadata integrity
- **Automatic Repair**: One-click repair for detected issues
- **Session Recovery**: Restore workspace after unexpected shutdowns
- **Sleep Mode**: Minimal resource usage when idle

---

## Libraries, instant start-up and duplicates

- **Libraries.** Add several folders under **Libraries** in the top bar. They are shown together; each can be renamed, rescanned or removed (files on disk are never touched). A library on an unplugged drive keeps its assets until it returns.
- **Instant start-up.** The library is kept in a local SQLite index (`atlas-db`), so Evoury opens already populated. A quick incremental scan then lists only the folders that changed. Use **Rescan** in the Libraries dialog to check every file.
- **Duplicates.** The **Duplicates** button finds identical archives, packs that mostly contain the same files (the same pack saved twice, in two formats or two folders) and files that sit inside several packages. It shows where the copies are and never deletes anything. Contents come from Kaelovun's manifest instantly, or from 7-Zip once per archive.
- **Security.** A Content-Security-Policy limits the app to its own bundled code and the preview files in your libraries; there is no network access.
- **Themes.** Settings > Appearance > Color theme (or the command palette: Open Theme Studio) lists the 34 mh3nj themes. Anything you change there is stored in `themes.json` in the app data folder and the active theme id is kept in preferences, so the look survives restarts.

---

## Works with Kaelovun

Evoury shows and hosts what [Kaelovun](https://github.com/mh3nj/kaelovun) organizes. Kaelovun writes, for every package:

```
Name.7z | Name.rar | Name.zip    the archive
Name.avif                        preview
Name.thumb.avif                  grid thumbnail
Name.7z.kaelovun.json            optional manifest: every file with its size and category
```

Evoury pairs them by folder and name, ignores anything still being written (`*.kaelovun-part.*`), and keeps an asset's id (and so its tags, ratings and favourites) when Kaelovun converts `Name.rar` to `Name.7z`. Split archives (`.part1.rar`, `.7z.001`) are one asset. To see inside an archive, open it in the viewer and press the folder button: with Kaelovun's manifest this is instant; without it, install [7-Zip](https://www.7-zip.org).

---

## Screenshots

<p align="center">
  <img src="public/images/main_dark.webp" alt="Main Interface (Dark)" width="800" style="border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
</p>

<p align="center">
  <em>Main Interface - Dark Theme</em>
</p>

<p align="center">
  <img src="public/images/main_light.webp" alt="Main Interface (Light)" width="800" style="border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
</p>

<p align="center">
  <em>Main Interface - Light Theme</em>
</p>

<p align="center">
  <img src="public/images/settings.webp" alt="Settings" width="800" style="border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
</p>

<p align="center">
  <em>Settings Panel</em>
</p>

---

## Installation

### Prerequisites

- [Rust](https://www.rust-lang.org/tools/install) (latest stable)
- [Node.js](https://nodejs.org/) (v18 or later)
- [pnpm](https://pnpm.io/) (v8 or later)

### Download

Download the latest release from the [Releases](https://github.com/mh3nj/evoury/releases) page. Windows ships as both an MSI (`Evoury_<version>_x64_en-US.msi`) and an NSIS setup (`Evoury_<version>_x64-setup.exe`); macOS and Linux bundles are produced by the release workflow.

### Build from Source

```bash
# Clone the repository
git clone https://github.com/mh3nj/evoury.git
cd evoury

# Install dependencies
pnpm install

# Start development server
pnpm tauri dev

# Build for production
pnpm tauri build
```

---

## Development

### Project Structure

```
evoury/
├── crates/                    # Rust crates (backend modules)
│   ├── atlas-core/           # Core domain models
│   ├── atlas-events/         # Event bus system
│   ├── atlas-scanner/        # Library scanning
│   ├── atlas-metadata/       # Metadata pipeline
│   ├── atlas-search/         # Search engine
│   ├── atlas-preview/        # Preview generation
│   ├── atlas-health/         # Health checks
│   ├── atlas-workspace/      # Workspace management
│   ├── atlas-layout/         # Layout engine
│   └── ...                   # 40+ specialized crates
├── src/                       # React frontend
│   ├── components/           # UI components
│   ├── hooks/                # React hooks
│   ├── stores/               # State management
│   ├── pages/                # Page components
│   └── styles/               # Global styles
├── src-tauri/                # Tauri configuration
├── public/                   # Static assets
└── docs/                     # Documentation
```

### Available Scripts

```bash
# Development
pnpm dev              # Start Vite dev server
pnpm tauri dev        # Start Tauri in development mode

# Building
pnpm build            # Build frontend
pnpm tauri build      # Build Tauri app for production

# Testing
pnpm test             # Run frontend tests
cargo test            # Run Rust tests

# Linting
pnpm lint             # Run ESLint
cargo clippy          # Run Clippy
```

### Architecture Overview

Evoury follows a modular, event-driven architecture:

1. **Core Layer**: Pure Rust domain models with no external dependencies
2. **Service Layer**: Specialized services (scanner, preview, search, etc.)
3. **Event Bus**: Decoupled communication between services
4. **Tauri Bridge**: Secure IPC between Rust backend and React frontend
5. **UI Layer**: React components with Zustand state management

For detailed architecture documentation, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Tech Stack

### Backend

- **Rust** - Systems programming language
- **Tauri** - Desktop application framework
- **SQLite** - Local database for metadata and search index
- **Crossbeam** - Concurrent programming primitives

### Frontend

- **React** - UI library
- **TypeScript** - Type-safe JavaScript
- **Tailwind CSS** - Utility-first CSS framework
- **Zustand** - State management
- **Vite** - Build tool and dev server

---

## Supported Formats

| Category  | Formats                                                            |
| --------- | ------------------------------------------------------------------ |
| Images    | PNG, JPG, JPEG, GIF, BMP, TIFF, WebP, SVG, PSD, AI, EXR, HDR       |
| Videos    | MP4, MOV, AVI, MKV, WebM, FLV, WMV                                 |
| 3D Models | OBJ, FBX, GLTF, GLB, STL, BLEND, 3DS, MAX                          |
| Audio     | MP3, WAV, FLAC, AAC, OGG, WMA, M4A                                 |
| Documents | PDF, DOC, DOCX, TXT, RTF, MD                                       |
| Design    | Sketch, Figma, XD, PSD                                             |
| Archives  | ZIP, RAR, 7z, TAR (.gz, .bz2, .xz) with AVIF/WebP/JPG/PNG previews |

_Note: Support varies by platform. Some formats may require additional dependencies._

---

## Roadmap

See [ROADMAP.md](ROADMAP.md) for detailed development roadmap.

### Current Phase: Core Engine

- [x] Domain model implementation
- [x] Event bus system
- [ ] Library scanner
- [ ] Metadata pipeline
- [ ] Search engine
- [ ] Preview system

### Next Phases

- Phase 2: Library Engine
- Phase 3: User Experience & Workspace
- Phase 4: Advanced Features
- Phase 5: Polish & Performance

---

## Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) first.

### Development Setup

1. Fork the repository
2. Clone your fork
3. Create a feature branch
4. Make your changes
5. Run tests and linters
6. Submit a pull request

### Code Style

- **Rust**: Follow `rustfmt` defaults
- **TypeScript**: Follow ESLint configuration
- **Commits**: Use conventional commits

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## Acknowledgments

- [Tauri](https://tauri.app/) - For the amazing desktop framework
- [React](https://react.dev/) - For the UI library
- [Rust](https://www.rust-lang.org/) - For the safe and fast systems language

---

## Support

- **Issues**: [GitHub Issues](https://github.com/mh3nj/evoury/issues)
- **Website**: [mh3n.com](https://mh3n.com)

---

<p align="center">
  Built by <a href="https://github.com/mh3nj">Mohsen Jafari</a><br>
  Founder of <a href="https://parsegan.com">Parsegan</a> (Brand Identity) & <a href="https://dahgan.com">Dahgan</a> (Software)
</p>
>>>>>>> 55b9e8def0b1faeb70a06e1771f3b92b2935e627
