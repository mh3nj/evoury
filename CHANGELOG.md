# Changelog

All notable changes to Evoury are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/), and this project uses [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-12-26

### Added

- Searchable version linking in the Inspector with keyboard navigation, plus drag a library card onto another asset to link it as a version.
- Similar-version detection using CRC signatures, 64-bit difference hashes, CIE76 Lab palette distance, and version-aware name matching.
- Automatic thumbnail palette extraction and 64-bit difference hashing in `src/lib/palette.ts`, with a settings toggle, an Extract Missing Palettes action, and per-asset re-extraction.
- Color search popover with preset swatches, a custom color picker, library colors, and a Delta-E tolerance slider.
- Search operator support for color matching, including optional tolerance such as `color:#A66544~30`.
- OrbitRender support for `.obj`, `.gltf`, and `.glb` models in both TypeScript and Rust.
- Hybrid `.kaelovun.json` sidecar output with v1 fields and v2 metadata, enabled by default.
- Kaelovun NDJSON bridge (`--json`), interactive naming over stdin (`--interactive-name`), and an environment health probe (`--health`).
- Test coverage for palette extraction, color search, similarity matching, i18n parity, and the Kaelovun CLI bridge.
- Repository contribution guides, security policy, changelog, issue and pull request templates, and a CI workflow.

### Changed

- Library cards show thumbnails only. The full preview opens in the asset modal.
- The CLI and MCP scripts live at `cli/evoury-cli.mjs` and `mcp/evoury-mcp.mjs`. The obsolete duplicate tree under `integration/` was removed.
- Page metadata and interface strings now consistently identify the application as Evoury v2.0.0.
- Kaelovun uses the current repository layout in its build scripts and documentation, including the sidecar binary path.

### Fixed

- Desktop sidecar configuration text in English, Farsi, and German points to `src-tauri/tauri.conf.json`.
- Archive tool tests handle UTF-8 output consistently on Windows.
- Removed stale build artifacts, duplicate archives, generated schemas, and local runtime data from the repository tree.
- Kaelovun resolves Scoop 7-Zip shims to their real executables and retries list, test, extract, and create commands when a shim fails to launch. For RAR files, 7-Zip and WinRAR fall back to each other.
- Affinity MCP sessions reset after a recycle, and Photoshop or Illustrator takes over if Affinity cannot open a file.
- Rebuilt the Kaelovun sidecar and shipped it with the MSI and NSIS installers.

### License

- Evoury v2.0.0 and the bundled Kaelovun plugin are licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).
