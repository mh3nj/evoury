# Kaelovun sidecar and Windows installers

## Why batches failed with "Shim: Could not create process"

On systems with 7-Zip installed through Scoop, `7z` on PATH is a small launcher executable with a sibling `.shim` file pointing at the real `7z.exe`. The headless Kaelovun sidecar occasionally fails to start that launcher, which breaks archive verification even when the archive itself is fine.

Three things caused the failures:

- The shipped `kaelovun-cli.exe` predated the shim resolution fix in the source tree.
- Only archive creation retried after a shim failure. Listing and integrity checks did not.
- A self-launched Affinity recycle could leave the MCP server unreachable for the next file.

## What changed

`plugins/kaelovun/files/archive_backends.py` resolves Scoop shims to their real executables during tool discovery and skips broken shims. Every 7-Zip and WinRAR command (list, test, extract, create) now retries with the resolved target or another installed archiver when a shim fails to launch. For RAR files, 7-Zip and WinRAR also act as fallbacks for each other.

`plugins/kaelovun/affinity/affinity.py` and `affinity/mcp_client.py` reset the MCP session before reconnecting, wait for the old instance to release its port during a recycle, and retry startup. `plugins/kaelovun/pipeline/processor.py` falls back to Photoshop or Illustrator when Affinity cannot open a PSD, AI, or EPS file. Affinity's "save unsupported" warning is now logged once per run.

The same fixes were applied to the standalone Kaelovun project in `D:\Projects\CoddedProgramsProjects\Python\Kaelovun2026Jul22\Kaelovun2026Jul22`.

## Verification

Python unit tests: 221 passed, 1 skipped for the Evoury plugin, and 196 passed for the standalone Kaelovun project.

A full batch was run on `C:\Users\Leonos\Desktop\fsdf` with the installed `C:\Program Files\Evoury\kaelovun-cli.exe` using the RAR and Affinity settings from the machine. All 11 PSD files produced a verified `.rar`, an `.avif` preview, a thumbnail, and a `.kaelovun.json` sidecar. The run reported 11 processed, 0 failed, 0 skipped, 0 warnings, and 490,780,848 bytes saved.

## Rebuilding the sidecar

Run this from `plugins/kaelovun` after changing any Python source:

```powershell
python -m PyInstaller Kaelovun.spec --noconfirm --clean
```

Copy `dist\kaelovun-cli.exe` to `src-tauri\binaries\kaelovun-cli-x86_64-pc-windows-msvc.exe`, to `target\release\kaelovun-cli.exe` if you launch from there, and to `C:\Program Files\Evoury\kaelovun-cli.exe` if you use the installed app. The last copy needs administrator rights.

## Building the MSI and NSIS installers

`installer/build-installers.ps1` builds both installers from `target\release\evoury-desktop.exe` and the bundled sidecar. It requires WiX Toolset 3.14 and NSIS in their default `Program Files (x86)` locations, plus the NSIS script that Tauri generates at `target\release\nsis\x64\installer.nsi`.

```powershell
cd installer
powershell -ExecutionPolicy Bypass -File .\build-installers.ps1
```

The output lands in `installer\out`:

- `Evoury_2.0.0_x64_en-US.msi`
- `Evoury_2.0.0_x64-setup.exe`

The MSI source is `installer/Evoury.wxs`. Both packages install `evoury-desktop.exe`, `kaelovun-cli.exe`, and the plugin manifests under `C:\Program Files\Evoury`.
