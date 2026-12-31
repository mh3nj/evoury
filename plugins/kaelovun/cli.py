"""
cli.py

Command-line interface for headless Kaelovun v2.0.0 operation.

Three classic modes:
  process   (default)      run the full asset pipeline on files / folders / archives
  convert   --convert-to   convert existing archives between RAR, 7z and ZIP only
  verify    --verify-only  integrity-test existing archives
  plan      --plan         show what the pipeline would do, changing nothing
  health    --health       probe engines and archiver availability

Adding ``--json`` emits newline-delimited JSON events for Evoury's plugin
bridge instead of relying on interactive console prompts.
"""

import argparse
import logging
import sys
import time
import uuid
from pathlib import Path

from config import Config
from logger import Logger

from files.archive_prefs import FORMATS, LEVELS, VERIFY_LEVELS, load_prefs

VERSION = "2.0.0"


def create_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Kaelovun - Creative Asset Processing and Preservation Engine",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  kaelovun-cli /path/to/project.psd
  kaelovun-cli /path/to/project_folder --format 7z
  kaelovun-cli /path/to/archive.zip --format smallest
  kaelovun-cli --plan /path/to/folder                   (show what would happen)
  kaelovun-cli --resume-failed

Convert existing archives (no Adobe/Affinity needed):
  kaelovun-cli --convert-to 7z /path/to/old.rar
  kaelovun-cli --convert-to 7z /path/to/library --original recycle
  kaelovun-cli --convert-to rar /path/to/a.7z /path/to/b.zip --level best
  kaelovun-cli --convert-to 7z /path/to/library --plan   (preview only)

Check archives / engines:
  kaelovun-cli --verify-only /path/to/folder_or_archive
  kaelovun-cli --health
  kaelovun-cli --json --health
        """
    )

    parser.add_argument("input", nargs="*",
                        help="Input file(s), directory(ies), or archive(s)")

    parser.add_argument("--engine", choices=["adobe", "affinity", "auto"],
                        help="Processing engine to use (auto = config default)")
    parser.add_argument("--output", "-o",
                        help="Output directory for archives (default: next to source)")
    parser.add_argument("--name",
                        help="Name for the output archive (overrides interactive prompt)")
    parser.add_argument("--resume-failed", action="store_true",
                        help="Resume incomplete jobs from last session")
    parser.add_argument("--no-cleanup", action="store_true",
                        help="Keep workspace files after processing (for debugging)")
    parser.add_argument("--max-depth", type=int,
                        help="Maximum archive extraction depth (default: 2)")

    group = parser.add_argument_group("archive output")
    group.add_argument("--format", choices=FORMATS,
                       help="Archive format to produce (default: from Settings). "
                            "'smallest' builds 7z, ZIP and RAR and keeps the smallest")
    group.add_argument("--level", choices=LEVELS, help="Compression level")
    group.add_argument("--verify", choices=VERIFY_LEVELS, dest="verify_level",
                       help="standard = names+sizes, paranoid = also CRC32 of every file")
    group.add_argument("--workspace", help="Scratch folder for temporary work (pick a roomy drive)")
    group.add_argument("--write-sidecar", dest="write_sidecar", action="store_true", default=None,
                       help="Write <archive>.kaelovun.json next to each result (v2 default: on)")
    group.add_argument("--no-sidecar", dest="write_sidecar", action="store_false",
                       help="Do not write .kaelovun.json sidecars")

    conv = parser.add_argument_group("convert / verify existing archives")
    conv.add_argument("--convert-to", choices=("7z", "rar", "zip", "smallest"), metavar="FORMAT",
                      help="Convert the given archives (or every archive in the given "
                           "folders) to FORMAT: 7z, rar, zip or smallest")
    conv.add_argument("--original", choices=("keep", "recycle"), default="keep",
                      help="What to do with the original after a verified conversion "
                           "(recycle = Recycle Bin, never a permanent delete). Default: keep")
    conv.add_argument("--allow-larger", action="store_true",
                      help="Keep the converted archive even if it is not smaller")
    conv.add_argument("--no-recursive", action="store_true",
                      help="Do not look inside sub-folders for archives")
    conv.add_argument("--ask-password", action="store_true",
                      help="Prompt for the password of encrypted archives")
    conv.add_argument("--password", help="Password for encrypted archives "
                                         "(visible in shell history; prefer --ask-password)")
    conv.add_argument("--verify-only", action="store_true",
                      help="Only integrity-test the given archives, don't process")

    parser.add_argument("--plan", "--dry-run", dest="plan", action="store_true",
                        help="Show what would happen without changing anything")
    parser.add_argument("--list-formats", action="store_true",
                        help="List supported formats and tool availability, then exit")
    parser.add_argument("--json", action="store_true",
                        help="Emit newline-delimited JSON events on stdout (Evoury bridge)")
    parser.add_argument("--health", action="store_true",
                        help="Probe Adobe/Affinity engines and archiver backends")
    parser.add_argument("--interactive-name", action="store_true",
                        help="During --json processing, pause at awaiting_name for stdin JSON naming")
    parser.add_argument("--session", action="store_true",
                        help="Stay alive and accept JSON job commands on stdin (Evoury batch queue)")
    parser.add_argument("--version", action="version", version=f"Kaelovun {VERSION}")
    parser.add_argument("--get-settings", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--apply-settings", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--get-name-history", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--add-name-history", metavar="NAME", help=argparse.SUPPRESS)
    return parser


# ── Info ────────────────────────────────────────────────────────────────────

def list_formats(config=None, logger=None):
    """Print supported formats and which archivers are available."""
    print("Supported input formats:")
    print("  Creative files:")
    print("    .psd, .psb          - Photoshop")
    print("    .ai, .eps           - Illustrator")
    print("    .indd, .indt        - InDesign")
    print("    .afphoto, .afdesign, .afpub  - Affinity")
    print("  Archives:")
    print("    .zip, .rar, .7z")
    print("    .tar, .tar.gz, .tgz, .tar.bz2, .tbz2, .tar.xz, .txz")
    print("  Directories:")
    print("    Any folder containing supported files")
    print("\nOutput formats:")
    if config is None:
        try:
            config = Config()
        except Exception:
            config = None
    if config is not None:
        from files.archive import ArchiveManager

        class _Quiet:
            def info(self, *_): pass
            warning = error = info

        status = ArchiveManager(config, logger or _Quiet()).format_status()
        notes = {"rar": "RAR5 (needs WinRAR)", "7z": "7z / LZMA2 (needs 7-Zip)",
                 "zip": "ZIP / Deflate (built in)"}
        for fmt in ("rar", "7z", "zip"):
            ok, why = status[fmt]
            print(f"  {fmt:<4} {notes[fmt]:<28} {'available' if ok else 'NOT AVAILABLE - ' + why}")
        prefs = load_prefs(config)
        print("  smallest  builds 7z, ZIP and RAR, keeps the smallest")
        print(f"\nCurrent default: {prefs.format}, level {prefs.level}, "
              f"solid={prefs.solid}, verify={prefs.verify}, sidecar={prefs.write_sidecar}")
    else:
        print("  rar, 7z, zip, smallest")


def _fmt_size(n):
    from files.archive_backends import human_size
    return human_size(n)


# ── JSON helpers ────────────────────────────────────────────────────────────

def _emit(event, **payload):
    from cli_json import emit_current
    return emit_current(event, **payload)


def _emit_summary(processor, started):
    reports = getattr(processor, "reports", []) or []
    saved = sum(max(0, int(r.get("source_bytes", 0)) - int(r.get("archive_bytes", 0)))
                for r in reports)
    warnings = sum(len(r.get("warnings") or []) for r in reports)
    _emit(
        "summary",
        summary={
            "processed": int(getattr(processor, "_processed", 0) or 0),
            "failed": int(getattr(processor, "_failed", 0) or 0),
            "skipped": int(getattr(processor, "_skipped", 0) or 0),
            "warnings": warnings,
            "savedBytes": saved,
            "durationSec": round(max(0.0, time.monotonic() - started), 2),
        },
    )


def _emit_totals(processed, failed, warnings, saved, started):
    _emit(
        "summary",
        summary={
            "processed": int(processed),
            "failed": int(failed),
            "skipped": 0,
            "warnings": int(warnings),
            "savedBytes": int(max(0, saved)),
            "durationSec": round(max(0.0, time.monotonic() - started), 2),
        },
    )


def _quiet_console(logger):
    """In --json mode stdout is reserved for NDJSON; keep logs in the log file only."""
    try:
        for handler in list(logger.logger.handlers):
            if type(handler) is logging.StreamHandler:
                logger.logger.removeHandler(handler)
    except Exception:
        pass


# ── Convert / verify modes ──────────────────────────────────────────────────

def _settings_snapshot(config):
    """Current stored overrides plus effective values (used by Evoury's settings sync)."""
    from files.app_settings import AppSettings

    stored = AppSettings(config.SETTINGS_FILE).load()
    prefs = load_prefs(config)
    profile = {
        "format": prefs.format,
        "level": prefs.level,
        "solid": prefs.solid,
        "dict_mb": prefs.dict_mb,
        "recovery_pct": prefs.recovery_pct,
        "store_precompressed": prefs.store_precompressed,
        "threads": prefs.threads,
        "test": prefs.test,
        "verify": prefs.verify,
        "write_sidecar": prefs.write_sidecar,
        "export_previews": prefs.export_previews,
        "max_extract_gb": prefs.max_extract_gb,
        "max_ratio": prefs.max_ratio,
        "ratio_floor_mb": prefs.ratio_floor_mb,
        "max_files": prefs.max_files,
    }
    convert_defaults = getattr(config, "CONVERT_DEFAULTS", {}) or {}
    effective = {
        "ARCHIVE_PROFILE": profile,
        "AFTER_CONVERT": getattr(config, "AFTER_CONVERT", "keep"),
        "NAMING_MODE": getattr(config, "NAMING_MODE", "manual"),
        "ENGINE": getattr(config, "ENGINE", "adobe"),
        "THEME": getattr(config, "THEME", ""),
        "CONVERT_DEFAULTS": {
            "only_if_smaller": bool(convert_defaults.get("only_if_smaller", True)),
            "recursive": bool(convert_defaults.get("recursive", True)),
            "paranoid": bool(convert_defaults.get("paranoid", False)),
            "output_dir": str(convert_defaults.get("output_dir") or ""),
        },
        "SEVENZIP_PATH": stored.get("SEVENZIP_PATH", ""),
        "WORKSPACE_DIR": stored.get("WORKSPACE_DIR", ""),
    }
    return stored, effective


def _handle_meta_modes(args, config, logger) -> int:
    """Internal one-shot commands for settings and name-history persistence."""
    import json as _json
    from files.app_settings import AppSettings
    from files.name_history import load_history, record_name

    if getattr(args, "get_settings", False):
        stored, effective = _settings_snapshot(config)
        _emit("settings_state", stored=stored, effective=effective)
        return 0
    if getattr(args, "apply_settings", False):
        try:
            raw = sys.stdin.read()
            payload = _json.loads(raw) if raw.strip() else {}
            if not isinstance(payload, dict):
                raise ValueError("settings payload must be a JSON object")
        except Exception as exc:
            _emit("error", message=f"Invalid settings payload: {exc}")
            return 1
        values = payload.get("values") if isinstance(payload.get("values"), dict) else {}
        reset = bool(payload.get("reset"))
        try:
            AppSettings(config.SETTINGS_FILE).apply_settings(values, reset=reset)
            apply_user = getattr(config, "_apply_user_settings", None)
            if callable(apply_user):
                apply_user()
        except Exception as exc:
            _emit("error", message=f"Could not save settings: {exc}")
            return 1
        stored, effective = _settings_snapshot(config)
        _emit("settings_state", stored=stored, effective=effective)
        return 0
    if getattr(args, "get_name_history", False):
        names = load_history(config.SETTINGS_FILE)
        _emit("name_history", names=names)
        return 0
    if getattr(args, "add_name_history", None) is not None:
        names = record_name(config.SETTINGS_FILE, args.add_name_history)
        _emit("name_history", names=names)
        return 0
    return None


def _password(args):
    if args.password:
        return args.password
    if args.ask_password:
        import getpass
        return getpass.getpass("Archive password: ")
    return None


def _progress_printer(args=None):
    tty = sys.stderr.isatty() and not (args is not None and getattr(args, "json", False))
    last = [""]

    def show(stage, pct):
        _emit("stage", stage=str(stage), pct=int(round(pct)) if pct is not None else 0)
        if not tty:
            return
        text = stage if pct is None else f"{stage} {pct:3.0f}%"
        if text != last[0]:
            last[0] = text
            sys.stderr.write("\r" + text[:100].ljust(100))
            sys.stderr.flush()

    def done():
        if tty and last[0]:
            sys.stderr.write("\r" + " " * 100 + "\r")
            sys.stderr.flush()
    return show, done


def _write_converted_sidecar(config, logger, result, prefs):
    """Write a v2 hybrid sidecar for a freshly converted archive (best-effort)."""
    from files.archive import ArchiveManager
    from files.sidecar import write_sidecar

    manager = ArchiveManager(config, logger)
    files = []
    try:
        for entry in manager.list_entries(result.output):
            if entry.is_dir:
                continue
            path = entry.path
            low = path.lower()
            ext = Path(path).suffix.lower()
            if ext in (".ttf", ".otf", ".ttc", ".woff", ".woff2", ".eot"):
                category = "font"
            elif any(tok in low for tok in ("license", "licence", "eula", "ofl", "copying", "rights")):
                category = "license_doc"
            else:
                category = "preservable"
            item = {"path": path, "size": int(entry.size), "category": category}
            if entry.crc is not None:
                try:
                    item["crc32"] = f"{int(entry.crc):08X}"
                except (TypeError, ValueError):
                    pass
            files.append(item)
    except Exception as exc:
        logger.warning(f"Could not list converted archive for sidecar: {exc}")

    info = {
        "name": result.output.stem,
        "format": result.output.suffix.lstrip("."),
        "source": {"name": result.source.name, "type": "archive"},
        "preview": None,
        "settings": {"level": prefs.level, "solid": prefs.solid, "dict_mb": prefs.dict_mb},
        "files": files,
    }
    return write_sidecar(result.output, info)


def run_convert(args, config, logger, cancel=None) -> int:
    from pipeline.convert import ArchiveConverter, ConvertOptions
    from pipeline.processor import AssetProcessor

    started = time.monotonic()
    if not args.input:
        logger.error("Nothing to convert. Give archive files or folders after --convert-to FORMAT.")
        _emit("error", message="Nothing to convert.")
        _emit_totals(0, 1, 0, 0, started)
        return 1
    missing = [p for p in args.input if not Path(p).exists()]
    if missing:
        for p in missing:
            logger.error(f"Not found: {p}")
        _emit("error", message=f"Not found: {missing[0]}")
        _emit_totals(0, len(missing), 0, 0, started)
        return 1

    prefs = load_prefs(config)
    effective_level = args.level or prefs.level
    effective_verify = args.verify_level or prefs.verify
    opts = ConvertOptions(
        target=args.convert_to,
        level=args.level,
        keep_original=args.original,
        output_dir=Path(args.output) if args.output else None,
        only_if_smaller=not args.allow_larger,
        password=_password(args),
        dry_run=args.plan,
        verify=args.verify_level,
    )
    converter = ArchiveConverter(config, logger)
    targets = converter.discover(args.input, recursive=not args.no_recursive)
    if not targets:
        logger.warning("No archives found to convert.")
        _emit_totals(0, 0, 0, 0, started)
        return 0
    logger.info(f"{'Planning' if args.plan else 'Converting'} {len(targets)} archive(s) to {args.convert_to}")
    _emit("stage", stage=f"{'Planning' if args.plan else 'Converting'} {len(targets)} archive(s) to {args.convert_to}", pct=8)

    def on_result(result):
        ok = result.status in ("converted", "skipped", "dry-run")
        sidecar = None
        if result.status == "converted" and result.output and prefs.write_sidecar:
            try:
                sidecar = _write_converted_sidecar(config, logger, result, prefs)
            except Exception as exc:
                logger.warning(f"Could not write sidecar for {result.output}: {exc}")
        message = result.line()
        out_format = result.output.suffix.lstrip(".") if result.output else args.convert_to
        _emit(
            "verify_result",
            source=str(result.source),
            sourceFile=result.source.name,
            assetName=result.output.stem if result.output else result.source.stem,
            ok=ok,
            status=result.status,
            detail=message,
            message=message,
            format=out_format,
            targetFormat=args.convert_to,
            level=effective_level,
            verify=effective_verify,
            willWriteSidecar=bool(prefs.write_sidecar),
            output=str(result.output) if result.output else None,
            sourceBytes=result.src_bytes,
            archiveBytes=result.out_bytes,
            fileCount=int(getattr(result, "file_count", 0) or 0),
            seconds=round(float(getattr(result, "seconds", 0.0) or 0.0), 2),
        )
        if result.status == "dry-run":
            _emit(
                "plan_item",
                source=str(result.source),
                sourceFile=result.source.name,
                assetName=result.source.stem,
                format=args.convert_to,
                targetFormat=args.convert_to,
                level=effective_level,
                verify=effective_verify,
                willWriteSidecar=prefs.write_sidecar,
                sourceBytes=result.src_bytes,
                archiveBytes=result.out_bytes,
                ok=True,
                message=message,
            )
        else:
            report = {
                "name": result.output.stem if result.output else result.source.stem,
                "source": str(result.source),
                "archive": str(result.output) if result.output else None,
                "format": out_format,
                "source_bytes": result.src_bytes,
                "archive_bytes": result.out_bytes,
                "files": int(getattr(result, "file_count", 0) or 0),
                "transformed": 0,
                "seconds": round(float(getattr(result, "seconds", 0.0) or 0.0), 2),
                "retries": 0,
                "warnings": [] if ok else [result.reason or message],
            }
            _emit(
                "report",
                **AssetProcessor._report_payload(
                    report,
                    ok=ok,
                    status=result.status,
                    detail=message,
                    targetFormat=args.convert_to,
                    output=str(result.output) if result.output else None,
                    fileCount=int(getattr(result, "file_count", 0) or 0),
                ),
            )
        if sidecar is not None:
            _emit(
                "sidecar_written",
                path=str(sidecar),
                assetName=result.output.stem,
                format=result.output.suffix.lstrip("."),
                sourceBytes=result.src_bytes,
                archiveBytes=result.out_bytes,
                message=f"Wrote {sidecar.name}",
            )

    show, done = _progress_printer(args)
    try:
        results = converter.convert_many(
            targets, opts, progress=show, cancel=cancel, on_result=on_result,
        )
    except KeyboardInterrupt:
        done()
        logger.warning("Interrupted. Originals were not touched.")
        _emit("warning", message="Interrupted. Originals were not touched.")
        _emit_totals(0, 1, 1, 0, started)
        return 130
    done()

    logger.info("=" * 50)
    for r in results:
        logger.info(r.line())
    logger.info(ArchiveConverter.summarize(results))
    logger.info("=" * 50)
    failed = [r for r in results if r.status in ("failed", "cancelled")]
    skipped = [r for r in results if r.status == "skipped"]
    done_ok = [r for r in results if r.status in ("converted", "dry-run")]
    saved = sum(max(0, r.src_bytes - r.out_bytes) for r in results if r.status == "converted")
    _emit_totals(len(done_ok) + len(skipped), len(failed), len(skipped), saved, started)
    return 0 if all(r.status in ("converted", "skipped", "dry-run") for r in results) else 1


def run_verify_only(args, config, logger) -> int:
    from files.archive import ArchiveManager
    from pipeline.convert import is_convertible
    import os

    started = time.monotonic()
    if not args.input:
        logger.error("Nothing to verify. Give archive files or folders.")
        _emit("error", message="Nothing to verify.")
        _emit_totals(0, 1, 0, 0, started)
        return 1
    archives = []
    for raw in args.input:
        p = Path(raw)
        if p.is_dir():
            for dp, _d, fns in os.walk(p):
                archives += [Path(dp, f) for f in sorted(fns) if is_convertible(Path(f))]
        elif p.is_file():
            archives.append(p)
        else:
            logger.error(f"Not found: {p}")
            _emit("error", message=f"Not found: {p}")
            _emit_totals(0, 1, 0, 0, started)
            return 1
    manager = ArchiveManager(config, logger)
    bad = 0
    for i, a in enumerate(archives, start=1):
        _emit("stage", stage=f"Verifying {a.name}", pct=int(i * 90 / max(1, len(archives))))
        ok = manager.test_archive(a, password=_password(args))
        count = len(manager.list_archive(a)) if ok else 0
        line = f"{'OK  ' if ok else 'FAIL'} {a}" + (f"  ({count} files)" if ok else "")
        logger.info(line)
        _emit(
            "verify_result",
            source=str(a),
            sourceFile=a.name,
            assetName=a.stem,
            ok=bool(ok),
            detail=line,
            message=line,
            fileCount=count,
        )
        bad += 0 if ok else 1
    logger.info(f"{len(archives) - bad} OK, {bad} failed")
    _emit_totals(len(archives) - bad, bad, 0, 0, started)
    return 0 if bad == 0 else 1


# ── Health mode ─────────────────────────────────────────────────────────────

def _probe_adobe(config):
    try:
        import win32com.client  # noqa: F401
    except Exception as exc:
        return False, f"Adobe COM unavailable: {exc}"
    found = []
    for label, attr in (("Photoshop", "PHOTOSHOP_PATH"), ("Illustrator", "ILLUSTRATOR_PATH")):
        path = getattr(config, attr, None)
        try:
            if path and Path(path).exists():
                found.append(label)
        except OSError:
            pass
    if found:
        return True, f"Adobe COM ready ({', '.join(found)} detected)"
    return False, "Photoshop/Illustrator not found (COM present)"


def _probe_affinity(config):
    path = getattr(config, "AFFINITY_PATH", None)
    try:
        installed = bool(path and Path(path).exists())
    except OSError:
        installed = False
    try:
        from requirements_check import _mcp_reachable
        reachable = bool(_mcp_reachable(config))
    except Exception:
        reachable = False
    if installed and reachable:
        return True, f"Affinity MCP answering at {getattr(config, 'AFFINITY_MCP_URL', '')}"
    if installed:
        return False, "Affinity installed; MCP server not answering (optional)"
    return False, "Affinity not installed / MCP endpoint not detected"


def run_health(args, config, logger, job_id) -> int:
    from cli_json import run_health_check
    from files.archive import ArchiveManager

    prefs = load_prefs(config)

    class _Quiet:
        def info(self, *_): pass
        warning = error = info

    try:
        status = ArchiveManager(config, _Quiet()).format_status()
        seven_ok, seven_why = status.get("7z", (False, "7-Zip backend unavailable"))
    except Exception as exc:
        seven_ok, seven_why = False, f"Backend check failed: {exc}"
    adobe_ok, adobe_detail = _probe_adobe(config)
    affinity_ok, affinity_detail = _probe_affinity(config)
    engine = args.engine if args.engine and args.engine != "auto" else getattr(config, "ENGINE", "adobe")
    return run_health_check(
        job_id=job_id,
        engine=engine,
        write_sidecar_enabled=bool(prefs.write_sidecar),
        sevenzip_found=bool(seven_ok),
        adobe_checker=lambda: adobe_ok,
        affinity_checker=lambda: affinity_ok,
        out_stream=sys.stdout,
        sevenzip_detail=seven_why if not seven_ok else (seven_why or "Available"),
        adobe_detail=adobe_detail,
        affinity_detail=affinity_detail,
    )


# ── Main entry ──────────────────────────────────────────────────────────────

def _apply_overrides(args, config):
    overrides = {}
    if args.format:
        overrides["format"] = args.format
    if args.level:
        overrides["level"] = args.level
    if args.verify_level:
        overrides["verify"] = args.verify_level
    if args.workspace:
        overrides["workspace_dir"] = args.workspace
    if getattr(args, "write_sidecar", None) is not None:
        overrides["write_sidecar"] = bool(args.write_sidecar)
    if overrides:
        config.ARCHIVE_OVERRIDES = overrides


def run_cli(args: argparse.Namespace) -> int:
    """Run CLI with parsed arguments."""
    if args.list_formats:
        list_formats()
        return 0

    try:
        config = Config()
    except ImportError:
        print("config.py not found. Run: copy config.example.py config.py")
        return 1

    if getattr(args, "session", False):
        if not args.json:
            print("--session requires --json")
            return 2
        logger = Logger(config)
        from cli_session import run_session
        return run_session(config, logger)

    if args.engine and args.engine != "auto":
        config.ENGINE = args.engine
    if args.max_depth:
        config.MAX_ARCHIVE_DEPTH = args.max_depth
    _apply_overrides(args, config)

    logger = Logger(config)

    if args.json:
        _quiet_console(logger)
        from cli_json import set_current_emitter, clear_current_emitter
        job_id = getattr(args, "job_id", None) or str(uuid.uuid4())
        set_current_emitter(job_id, sys.stdout)
    else:
        from cli_json import clear_current_emitter
        clear_current_emitter()
    logger.info("Kaelovun CLI started.")

    meta_rc = _handle_meta_modes(args, config, logger)
    if meta_rc is not None:
        if args.json:
            from cli_json import clear_current_emitter
            clear_current_emitter()
        return meta_rc

    mode = "process"
    if args.health:
        mode = "health"
    elif args.convert_to:
        mode = "convert"
    elif args.verify_only:
        mode = "verify"
    elif args.plan:
        mode = "plan"

    try:
        if args.health:
            return run_health(args, config, logger, job_id if args.json else str(uuid.uuid4()))

        prefs = load_prefs(config)
        _emit("start", mode=mode, writeSidecar=bool(prefs.write_sidecar))

        if args.convert_to:
            return run_convert(args, config, logger)
        if args.verify_only:
            return run_verify_only(args, config, logger)

        return _run_process(args, config, logger)
    except KeyboardInterrupt:
        logger.warning("Interrupted.")
        _emit("warning", message="Interrupted.")
        _emit_totals(0, 1, 1, 0, time.monotonic())
        return 130
    except Exception as exc:
        logger.error(f"Kaelovun CLI failed: {exc}")
        _emit("error", message=str(exc))
        _emit_totals(0, 1, 0, 0, time.monotonic())
        return 1
    finally:
        if args.json:
            from cli_json import clear_current_emitter
            clear_current_emitter()


def _run_process(args, config, logger) -> int:
    from pipeline.scanner import AssetScanner
    from pipeline.jobqueue import JobQueue
    from pipeline.job import Job
    from pipeline.processor import AssetProcessor
    from files.storage import StorageMonitor
    from files.preview import PreviewProcessor
    from files.archive import ArchiveManager
    from files.session import SessionManager
    from files.workspace import sweep_stale
    from adobe.photoshop import PhotoshopController
    from adobe.illustrator import IllustratorController
    from adobe.indesign import InDesignController
    from affinity.affinity import AffinityController
    from requirements_check import check_environment

    started = time.monotonic()
    scanner = AssetScanner(config, logger)

    if args.plan:
        return run_plan(args, config, logger, scanner)

    _emit("stage", stage="Checking environment", pct=4)
    try:
        check_environment(config, logger)
    except Exception as e:
        logger.error(f"Environment check failed: {e}")
        _emit("error", message=f"Environment check failed: {e}")
        _emit_totals(0, 1, 0, 0, started)
        return 1

    sweep_stale(load_prefs(config), logger)

    storage = StorageMonitor(config, logger)
    preview = PreviewProcessor(config, logger)
    archive = ArchiveManager(config, logger)

    photoshop = PhotoshopController(config, logger)
    illustrator = IllustratorController(config, logger)
    indesign = InDesignController(config, logger)
    affinity = AffinityController(config, logger)

    processor = AssetProcessor(
        config, logger, preview, archive,
        photoshop, illustrator, storage,
        indesign=indesign,
        affinity=affinity,
    )
    if args.output:
        processor.output_dir = Path(args.output)
    processor.keep_workspace = args.no_cleanup
    processor.naming_backend = "json" if args.json else "console"
    processor.interactive_naming = bool(args.json and args.interactive_name)

    queue = JobQueue(processor, logger)
    processor.should_continue = lambda: queue.running

    session = SessionManager(config, logger)
    processor.session = session
    queue.session = session

    # Handle resume-failed
    if args.resume_failed:
        sources = session.failed_jobs()
        if not sources:
            logger.info("No incomplete jobs from last session")
            _emit("warning", message="No incomplete jobs from last session")
            _emit_totals(0, 0, 0, 0, started)
            return 0
        jobs = [Job(source) for source in sources]
        queue.add_jobs(jobs)
        logger.info(f"Re-queued {len(jobs)} incomplete job(s)")

    # Handle input
    elif args.input:
        _emit("stage", stage="Discover", pct=8)
        total = 0
        for raw in args.input:
            input_path = Path(raw)
            if not input_path.exists():
                logger.error(f"Input not found: {input_path}")
                _emit("error", message=f"Input not found: {input_path}")
                _emit_totals(0, 1, 0, 0, started)
                return 1
            jobs = scanner.scan_input(input_path)
            if not jobs:
                logger.warning(f"No processable assets found in {input_path}")
                _emit("warning", message=f"No processable assets found in {input_path}")
                continue
            if args.name:
                for job in jobs:
                    job.final_name = args.name
            queue.add_jobs(jobs)
            total += len(jobs)
            logger.info(f"Queued {len(jobs)} package(s) from {input_path}")
        if total == 0:
            _emit_totals(0, 0, 0, 0, started)
            return 0
    else:
        logger.error("No input specified. Use --help for usage.")
        _emit("error", message="No input specified. Use --help for usage.")
        _emit_totals(0, 1, 0, 0, started)
        return 1

    # Run queue (headless - no UI)
    logger.info("Starting headless processing...")
    queue.start()
    try:
        queue.join()
    except KeyboardInterrupt:
        logger.warning("Interrupted - finishing the current package, then stopping.")
        queue.stop()
        queue.join()

    # Print summary
    logger.info("=" * 50)
    logger.info(processor.get_summary())
    for r in processor.reports:
        logger.info(f"  {r['name']}.{r['format']}: {_fmt_size(r['source_bytes'])} -> "
                    f"{_fmt_size(r['archive_bytes'])} in {r['seconds']}s")
        for warning in r["warnings"]:
            logger.warning(f"    ! {warning}")
    logger.info("=" * 50)
    _emit_summary(processor, started)

    return 0 if processor._failed == 0 else 1


def run_plan(args, config, logger, scanner) -> int:
    """--plan: show what the pipeline would do. Writes nothing."""
    from files.archive_extraction import ArchiveInspector

    started = time.monotonic()
    if not args.input:
        logger.error("Nothing to plan. Give files, folders or archives.")
        _emit("error", message="Nothing to plan.")
        _emit_totals(0, 1, 0, 0, started)
        return 1
    prefs = load_prefs(config)
    inspector = ArchiveInspector(config, logger)
    logger.info(f"Plan: output format '{prefs.format}', level '{prefs.level}', "
                f"verify '{prefs.verify}'" + (f", into {args.output}" if args.output else ", next to each source"))
    _emit("stage", stage="Planning", pct=10)
    count = 0
    for raw in args.input:
        p = Path(raw)
        if not p.exists():
            logger.error(f"Input not found: {p}")
            _emit("error", message=f"Input not found: {p}")
            _emit_totals(count, 1, 0, 0, started)
            return 1
        for job in scanner.scan_input(p):
            count += 1
            src = job.source_file
            source_bytes = 0
            archive_bytes = 0
            try:
                if src.is_file():
                    source_bytes = src.stat().st_size
            except OSError:
                pass
            if job.is_archive:
                contents = inspector.list_contents(src)
                files = [c for c in contents if c["type"] == "file"]
                size = sum(c["size"] for c in files)
                source_bytes = size
                message = (f"ARCHIVE {src.name}: {len(files)} files, {_fmt_size(size)} unpacked "
                           f"-> will be extracted, processed and rebuilt as {prefs.format}")
                logger.info(f"  ARCHIVE  {src.name}: {len(files)} files, {_fmt_size(size)} unpacked "
                            f"-> will be extracted, processed and rebuilt as {prefs.format}")
            elif src.is_dir():
                message = (f"FOLDER {src.name}: copied to the workspace, processed, "
                           f"rebuilt as {prefs.format}")
                logger.info(f"  FOLDER   {src.name}: copied to the workspace, processed, "
                            f"rebuilt as {prefs.format}")
            else:
                message = (f"FILE {src.name}: {_fmt_size(source_bytes)} "
                           f"-> preview + layers hidden, packed as {prefs.format}")
                logger.info(f"  FILE     {src.name}: {_fmt_size(source_bytes)} "
                            f"-> preview + layers hidden, packed as {prefs.format}")
            _emit(
                "plan_item",
                source=str(src),
                sourceFile=src.name,
                assetName=job.final_name or src.stem,
                format=prefs.format,
                targetFormat=prefs.format,
                level=prefs.level,
                verify=prefs.verify,
                willWriteSidecar=bool(prefs.write_sidecar),
                sourceBytes=source_bytes,
                archiveBytes=archive_bytes,
                ok=True,
                message=message,
            )
    logger.info(f"{count} package(s) would be processed. Nothing was changed.")
    _emit_totals(count, 0, 0, 0, started)
    return 0


def main():
    parser = create_parser()
    args = parser.parse_args()
    sys.exit(run_cli(args))


if __name__ == "__main__":
    main()
