# Contributing to Kaelovun

Kaelovun is the archive processing sidecar and desktop plugin bundled with Evoury v2.0.0. This guide covers local setup, tests, and the release flow for the plugin.

## Before You Start

- Open an issue for bugs, feature requests, or larger changes before sending a pull request.
- Follow the [Code of Conduct](../../CODE_OF_CONDUCT.md).
- Report security vulnerabilities privately as described in the [Security Policy](../../SECURITY.md).

## Development Setup

Requirements:

- Windows 10 or newer for Adobe COM and Affinity automation.
- Python 3.11 or newer.
- Optional Adobe Photoshop, Illustrator, or the unified Affinity app for engine-specific tests.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
copy config.example.py config.py
```

`config.py` is local and ignored by git. Keep machine-specific values out of `config.example.py`. On macOS or Linux, use `source .venv/bin/activate` and `cp config.example.py config.py` for development of the non-COM code.

## Project Layout

```text
cli.py                     Headless CLI entry point
cli_json.py                NDJSON bridge, interactive naming, health check
main.py                    Desktop GUI entry point
config.example.py          Configuration template
pipeline/                  Scanner, job queue, processor, archive converter
files/                     Archive, manifest, sidecar, preview, workspace, settings
adobe/                     Adobe COM controllers and ExtendScript bridge
affinity/                  Affinity MCP client and popup handling
ui/                        Tkinter GUI and dialogs
scripts/                   Photoshop, Illustrator, and Affinity automation scripts
installer/                 NSIS installer script
tests/unit/                Unit test suite
```

## Checks

Run the unit tests before opening a pull request:

```powershell
python -m pytest tests -q
```

The tests run without Adobe or Affinity. Tests that need external archive tools skip when those tools are not installed. If you change UI or automation scripts, also run a manual check through the GUI or CLI on at least one supported file.

## Conventions

- Follow the style of nearby code. Keep modules focused and use the existing logger instead of `print()`.
- Put standard library imports first, then third-party imports, then local imports.
- Treat extracted archives as untrusted input. Keep path validation, size limits, link checks, and manifest verification in place.
- Use plain, direct prose in documentation and interface text. Do not use em dashes or emojis.
- Update `README.md` when behavior, configuration, or workflows change, and add an entry under the next version in `CHANGELOG.md`.

## Release and Packaging

1. Update the version in `cli.py` (`VERSION`) and `cli_json.py` (`KAELOVUN_VERSION`), then update `CHANGELOG.md`.
2. Run `python -m pytest tests -q`.
3. Build both executables with `python -m PyInstaller Kaelovun.spec --noconfirm --clean`.
4. Test `dist/Kaelovun/Kaelovun.exe` and `dist/kaelovun-cli.exe`.
5. For the Evoury desktop build, copy `dist/kaelovun-cli.exe` to `../../src-tauri/binaries/kaelovun-cli-x86_64-pc-windows-msvc.exe`.
6. Optionally build the Windows installer with `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build_installer.ps1`.

## License

By contributing, you agree that your contributions will be distributed under the [PolyForm Noncommercial License 1.0.0](LICENSE).
