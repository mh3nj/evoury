# Contributing to Evoury v2

Contributions are welcome. This guide covers local setup, the checks that must pass, and how to submit changes.

## Before You Start

- Open an issue for bugs, feature requests, or larger changes before sending a pull request.
- Follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Development Setup

Requirements:

- Node.js 22 or newer for the frontend, web preview, CLI, and MCP server.
- Rust stable for the workspace. The desktop app also needs the Tauri v2 prerequisites for your platform.
- Python 3.11 or newer for the Kaelovun plugin and its tests.

Install frontend dependencies and start the web preview:

```powershell
npm install
npm run dev
```

The desktop app needs a compiled Kaelovun sidecar at `src-tauri/binaries/kaelovun-cli-<target-triple>` (`.exe` on Windows). The build steps are in the [README](README.md#getting-started).

Set up the Python plugin:

```powershell
cd plugins/kaelovun
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
copy config.example.py config.py
```

On macOS or Linux, activate the environment with `source .venv/bin/activate` and copy the config with `cp config.example.py config.py`.

## Checks

Run the checks that match your change before opening a pull request.

```powershell
npm test
npm run lint
npm run build
cargo test --workspace
```

For changes under `plugins/kaelovun`:

```powershell
python -m pytest tests -q
```

The Node tests cover catalog logic, version linking and similarity, palette extraction and color search, engine helpers, preview URLs, Tauri bridge mappings, MCP tools, and translation parity across English, Farsi, and German. The Rust workspace covers the core library, SQLite layer, scanner, plugin adapters, and MCP handler. The Python tests cover the Kaelovun pipeline, archive safety, CLI bridge, and interactive naming.

## Pull Requests

Keep each pull request focused on one change. Include a short description of the problem, the approach, and how you verified the result. Update relevant documentation and add an entry under the next version in [CHANGELOG.md](CHANGELOG.md) when behavior changes. Remove build output, local databases, logs, and credentials before committing.

Use plain, direct prose in documentation and interface copy. Do not use em dashes or emojis.

## License

By contributing, you agree that your contributions will be distributed under the [PolyForm Noncommercial License 1.0.0](LICENSE).
