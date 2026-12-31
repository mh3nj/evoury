![Evoury banner](docs/banner.webp)

# Evoury

[![Release](https://img.shields.io/badge/release-v2.2.2-blue)](https://github.com/mh3nj/evoury/releases/tag/v2.2.2)
[![License](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-orange)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB)](https://v2.tauri.app)
[![Rust](https://img.shields.io/badge/Rust-workspace-000000)](Cargo.toml)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933)](package.json)

Evoury is an offline-first desktop creative asset manager for design archives. It catalogs archive files, images, fonts, 3D models, code, and documents from folders you register, reads `.kaelovun.json` manifests, and stores tags, notes, collections, version stacks, and license data in a local SQLite database.

Kaelovun is integrated as Evoury's archive-processing plugin. Six peer engines cover color grading, typography, 3D inspection, rights clearance, delivery packaging, and local semantic lookup.

![Evoury library workspace](docs/screenshots/library.webp)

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

## Demo

A product walkthrough video is coming soon.

## Downloads

Installers for Windows, macOS, and Linux are published on the [v2.2.2 release page](https://github.com/mh3nj/evoury/releases/tag/v2.2.2). Downloads include Windows MSI and NSIS installers, macOS DMG packages for Intel and Apple Silicon, and Linux AppImage, DEB, and RPM packages. Verify downloads with the accompanying `SHA256SUMS.txt`.

## Features

- **Library indexing.** Register folders in Settings and scan one library or all libraries. Evoury catalogs archives (`.7z`, `.zip`, `.rar`, `.tar`, `.tgz`), images, fonts, 3D files, code, and documents. It pairs Kaelovun previews and thumbnails, reads embedded manifests, and skips `_Inbox`, hidden files, and partial outputs. Desktop mode stores the catalog in SQLite with FTS5 search.
- **Version stacks and linking.** Auto-stack and similar-version suggestions combine CRC signatures, 64-bit difference hashes, CIE76 Lab palette distance, and version-aware name matching. Link versions from the searchable Inspector combobox or by dragging one card onto another. Compare stacked versions with split, side-by-side, and difference overlay modes.
- **Palette extraction and color search.** Background thumbnail analysis extracts dominant colors and a 64-bit difference hash. Search by preset, custom, or library colors with a CIE76 Delta-E tolerance, or use the search operator directly, for example `color:#A66544~30`.
- **Kaelovun processing.** The bundled Python plugin inspects, previews, packages, converts, and verifies creative assets. It emits NDJSON progress events, pauses for interactive naming over stdin, and writes hybrid `.kaelovun.json` sidecars by default.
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
│   ├── kaelovun/              # Integrated Kaelovun Python plugin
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

Installers are written under `target/release/bundle/`. Run the matching command for your operating system:

```bash
# Windows
cargo tauri build --bundles msi,nsis

# macOS
cargo tauri build --bundles dmg

# Linux
cargo tauri build --bundles appimage,deb,rpm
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
- [Kaelovun Sidecar and Windows Installers](docs/kaelovun-installers.md)
- [Portfolio Case Study](docs/case-studies/portfolio-evoury-kaelovun.md)
- [Studio Case Study](docs/case-studies/studio-evoury-kaelovun.md)
- [Changelog](CHANGELOG.md)

Download the latest published installers from the [GitHub Releases page](https://github.com/mh3nj/evoury/releases). For local packaging details, see [docs/kaelovun-installers.md](docs/kaelovun-installers.md).

## Contributing and Security

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

Evoury and the bundled Kaelovun plugin are licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE). Noncommercial use, personal projects, study, and use by noncommercial organizations are permitted. Commercial use requires a separate license from the copyright holder.

## Credits

Developed by Mohsen Jafari ([mh3n.com](https://mh3n.com)) from Dahgan ([dahgan.com](https://dahgan.com)).

Brand identity design by Parsegan ([parsegan.com](https://parsegan.com)).
