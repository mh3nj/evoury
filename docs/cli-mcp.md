# Evoury v2.0.0 CLI and MCP Reference

Evoury ships two automation surfaces that use the same 18-tool catalog contract:

- Node.js scripts in `cli/evoury-cli.mjs` and `mcp/evoury-mcp.mjs`, exposed through the `evoury-cli` and `evoury-mcp` entries in `package.json`. They operate on an exported catalog JSON file and need only the Node standard library.
- Native Rust binaries in `crates/atlas-cli` and `crates/atlas-mcp`. They operate directly on the SQLite catalog database.

## Evoury CLI (`cli/evoury-cli.mjs`)

Run from the repository root or through the `evoury-cli` bin entry in `package.json`.

### Commands

| Command | Description |
| --- | --- |
| `stats` | Show total package count, storage bytes, verified count, duplicate groups, notes, and open tasks. |
| `list [--page N] [--page-size N]` | List catalog packages with pagination. |
| `search <query> [--limit N]` | Search names, tags, folders, and embedded archive file paths. |
| `get <id-or-name>` | Return full JSON or text details for a single asset. |
| `duplicates` | Report exact CRC32 duplicate groups and reclaimable bytes. |
| `verify` | Check integrity and `.kaelovun.json` sidecar presence across the library. |
| `notes` | List studio notes. |
| `tasks [--filter all\|open\|done]` | List studio tasks filtered by status. |
| `mcp-tools` | Print all 18 MCP tool schemas. |
| `kaelovun-plan` | Emit a dry-run Kaelovun processing plan envelope. |

### Common Flags

- `--catalog <path>`: Path to an exported Evoury JSON catalog (defaults to `./evoury-catalog.json`).
- `--server <url>`: Optional running Evoury server URL.
- `--json`: Emit structured JSON output.
- `--version`, `-v`: Print `v2.0.0`.
- `--help`, `-h`: Print usage information.

### Native Rust CLI

```bash
cargo run -p atlas-cli -- --db ./evoury.db stats --json
cargo run -p atlas-cli -- --db ./evoury.db plugins --json
cargo run -p atlas-cli -- --db ./evoury.db mcp-tools
```

Available subcommands: `stats`, `search <query>`, `duplicates`, `fonts`, `plugins`, `kaelovun-health`, `mcp-tools`, `rights`, and `lookforge <cube-path> [--hex <color>]`.

## Evoury MCP Server (`mcp/evoury-mcp.mjs`)

Stdio JSON-RPC 2.0 server implementing MCP protocol version `2024-11-05`.

### Supported Methods

- `initialize`
- `notifications/initialized`
- `ping`
- `tools/list`
- `tools/call`
- `resources/list`
- `resources/read` (`evoury://catalog/stats`)

### Registered Tools (18)

Read-only tools:

- `evoury_get_library_stats`
- `evoury_search_assets`
- `evoury_list_assets`
- `evoury_get_asset`
- `evoury_find_duplicates`
- `evoury_list_notes`
- `evoury_list_tasks`

Mutating tools (require user approval in the Evoury Assistant UI when confirmation mode is active):

- `evoury_update_asset_tags`
- `evoury_set_asset_rating`
- `evoury_toggle_favorite`
- `evoury_rename_asset`
- `evoury_stack_versions`
- `evoury_verify_integrity`
- `evoury_create_note`
- `evoury_create_task`
- `evoury_toggle_task`
- `evoury_navigate_to`
- `evoury_kaelovun_plan`

### Example JSON-RPC Exchange

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0.0"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"evoury_get_library_stats","arguments":{}}}
```

### Example Desktop Client Configuration

```json
{
  "mcpServers": {
    "evoury": {
      "command": "node",
      "args": ["mcp/evoury-mcp.mjs", "--catalog", "/path/to/evoury-catalog.json"]
    }
  }
}
```

### Native Rust MCP Server

The Rust server uses the same protocol and tools against the SQLite database:

```bash
cargo run -p atlas-mcp -- --db ./evoury.db
```

The desktop app also embeds the same handler and exposes `mcp_start`, `mcp_stop`, `mcp_status`, and `mcp_call_embedded` to the frontend.
