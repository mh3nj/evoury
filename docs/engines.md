# Evoury Peer Engines

Six peer engines sit beside Kaelovun in the Engines workspace. Each one has a TypeScript implementation under `src/lib/engines/`, a Rust module in `crates/atlas-plugins/src/`, a manifest in `plugins/manifests/*.json`, and a Tauri command where applicable.

| Engine | Scope | Manifest |
| --- | --- | --- |
| LookForge | `.cube` LUT parsing, color gamut analysis, palette extraction, contact-sheet planning | `lookforge.json` |
| TypeVault | SFNT font parsing, variable axes, license conflict audit, temporary activation plans | `typevault.json` |
| OrbitRender | `.obj`, `.gltf`, and `.glb` model metrics, missing texture and material detection, Blender turntable plans | `orbitrender.json` |
| RightsGuard | License text classification and clearance matrix with SHA-256 manifest export | `rightsguard.json` |
| ShipPack | Delivery bundle plans, checksum manifests, and ZIP export | `shippack.json` |
| MindIndex | Local semantic lookup over color terms, palettes, and asset metadata | `mindindex.json` |

## Plugin Manifests

Every manifest uses the same structure:

```json
{
  "id": "orbitrender",
  "name": "OrbitRender",
  "version": "2.0.0",
  "kind": "hybrid",
  "protocolVersion": "native-v1",
  "defaultExecutable": "orbitrender-cli",
  "writesSidecarDefault": false,
  "capabilities": ["obj_parse", "glb_header", "missing_textures", "blender_turntable"],
  "supportedModes": ["inspect_model", "turntable_plan", "health"],
  "enabledByDefault": true
}
```

The Tauri host loads the manifests from `plugins/manifests/` as bundled resources. `crates/atlas-plugins` also keeps built-in manifests for the same seven plugins so the CLI, MCP server, and tests can run without the desktop bundle.

## Rust Invocation

The engine commands registered in `src-tauri/src/lib.rs` are:

- `typevault_audit_conflicts`
- `rightsguard_export_manifest`
- `shippack_export_zip`
- `mindindex_search`

Plugin lifecycle commands (`list_plugins`, `plugin_health`, `run_plugin_job`, `set_plugin_executable`, and job control) are shared with Kaelovun. Kaelovun uses the NDJSON sidecar protocol; the peer engine manifests declare `native-v1`. A peer engine that runs as a separate binary is started with `--json`, `--health`, or `--plan` and emits newline-delimited JSON events on stdout (`start`, `stage`, `progress`, `warning`, `error`, `summary`), matching the Kaelovun event shape.
