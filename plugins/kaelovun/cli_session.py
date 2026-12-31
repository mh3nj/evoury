"""
cli_session.py

Long-lived NDJSON session for Evoury's Kaelovun panel.

One process owns one Kaelovun processor and its Adobe/Affinity controllers
for the whole queue, matching the original desktop app's lifecycle: the
design apps launch on the first asset and stay open while later assets are
drained, then close once when the session ends.

Protocol on stdin/stdout:
  stdin  {"type": "job", "jobId": "...", "args": ["--format", "7z", ...]}
         {"type": "cancel", "jobId": "..."}      (graceful stop)
         {"type": "shutdown"}
  stdout normal Kaelovun NDJSON events tagged with the job id, followed by
         {"event": "session_job_finished", "jobId": "...", "ok": ...}

Interactive naming replies use the same one-line JSON format as one-shot
mode. A reader thread routes them to the paused processor while still
allowing cancel/shutdown control lines to arrive during a job.
"""

from __future__ import annotations

import json
import queue as queue_lib
import sys
import threading
import time
import traceback
from pathlib import Path

from config import Config
from logger import Logger

from cli import (
    _apply_overrides,
    _emit_summary,
    _emit_totals,
    _quiet_console,
    create_parser,
    run_convert,
    run_health,
    run_plan,
    run_verify_only,
)


def _emit(event, **payload):
    from cli_json import emit_current
    return emit_current(event, **payload)


class ProcessingSession:
    """Owns the persistent controllers and processor across queue jobs."""

    def __init__(self, config, logger):
        self.config = config
        self.logger = logger
        self.base_engine = getattr(config, "ENGINE", "adobe")
        self.base_max_depth = getattr(config, "MAX_ARCHIVE_DEPTH", 2)
        self._ready = False
        self.scanner = None
        self.processor = None
        self.session = None
        self.cancel_event = threading.Event()
        self._paused = False
        self._current_queue = None

    def request_cancel(self):
        self.cancel_event.set()
        self._paused = False
        q = self._current_queue
        if q is not None:
            try:
                q.stop()
            except Exception:
                pass

    def request_pause(self):
        self._paused = True
        q = self._current_queue
        if q is not None:
            try:
                q.pause()
            except Exception:
                pass
        _emit("queue_paused", paused=True, message="Queue paused.")

    def request_resume(self):
        self._paused = False
        q = self._current_queue
        if q is not None:
            try:
                q.resume()
            except Exception:
                pass
        _emit("queue_resumed", paused=False, message="Queue resumed.")

    def ensure_ready(self):
        if self._ready:
            return
        from pipeline.scanner import AssetScanner
        from pipeline.processor import AssetProcessor
        from files.storage import StorageMonitor
        from files.preview import PreviewProcessor
        from files.archive import ArchiveManager
        from files.session import SessionManager
        from files.workspace import sweep_stale
        from files.archive_prefs import load_prefs
        from adobe.photoshop import PhotoshopController
        from adobe.illustrator import IllustratorController
        from adobe.indesign import InDesignController
        from affinity.affinity import AffinityController
        from requirements_check import check_environment

        _emit("stage", stage="Checking environment", pct=4)
        try:
            check_environment(self.config, self.logger)
        except Exception as exc:
            self.logger.error(f"Environment check failed: {exc}")
            raise
        sweep_stale(load_prefs(self.config), self.logger)

        self.scanner = AssetScanner(self.config, self.logger)
        storage = StorageMonitor(self.config, self.logger)
        preview = PreviewProcessor(self.config, self.logger)
        archive = ArchiveManager(self.config, self.logger)
        photoshop = PhotoshopController(self.config, self.logger)
        illustrator = IllustratorController(self.config, self.logger)
        indesign = InDesignController(self.config, self.logger)
        affinity = AffinityController(self.config, self.logger)
        self.processor = AssetProcessor(
            self.config, self.logger, preview, archive,
            photoshop, illustrator, storage,
            indesign=indesign, affinity=affinity,
        )
        self.session = SessionManager(self.config, self.logger)
        self.processor.session = self.session
        self._ready = True

    def reset_options(self, args):
        # Reload machine-local settings before every job so Settings changes in
        # Evoury (or the standalone app) take effect without restarting the session.
        self.config.ARCHIVE_OVERRIDES = {}
        apply_user = getattr(self.config, "_apply_user_settings", None)
        if callable(apply_user):
            try:
                apply_user()
            except Exception as exc:
                self.logger.warning(f"Could not reload Kaelovun settings: {exc}")
        else:
            self.config.ENGINE = self.base_engine
            self.config.MAX_ARCHIVE_DEPTH = self.base_max_depth
        if getattr(args, "engine", None) and args.engine != "auto":
            self.config.ENGINE = args.engine
        if getattr(args, "max_depth", None):
            self.config.MAX_ARCHIVE_DEPTH = args.max_depth
        _apply_overrides(args, self.config)

    def close_apps(self):
        if not self.processor:
            return
        for attr in ("photoshop", "illustrator", "indesign", "affinity"):
            app = getattr(self.processor, attr, None)
            if app:
                try:
                    app.close()
                except Exception as exc:
                    self.logger.warning(f"Could not close {attr}: {exc}")

    def _run_process(self, args):
        from pipeline.jobqueue import JobQueue
        from pipeline.job import Job

        self.ensure_ready()
        started = time.monotonic()
        processor = self.processor

        if args.plan:
            return run_plan(args, self.config, self.logger, self.scanner), None

        processor.output_dir = Path(args.output) if args.output else None
        processor.keep_workspace = bool(args.no_cleanup)
        processor.naming_backend = "json"
        processor.interactive_naming = bool(args.interactive_name)

        queue = JobQueue(
            processor, self.logger, session=self.session,
            close_apps_on_finish=False,
        )
        self._current_queue = queue
        processor.should_continue = lambda: queue.running
        if self._paused:
            queue.pause()

        try:
            if args.resume_failed:
                sources = self.session.failed_jobs()
                if not sources:
                    self.logger.info("No incomplete jobs from last session")
                    _emit("warning", message="No incomplete jobs from last session")
                    _emit_totals(0, 0, 0, 0, started)
                    return 0, None
                queue.add_jobs([Job(source) for source in sources])
            elif args.input:
                _emit("stage", stage="Discover", pct=8)
                for raw in args.input:
                    input_path = Path(raw)
                    if not input_path.exists():
                        self.logger.error(f"Input not found: {input_path}")
                        _emit("error", message=f"Input not found: {input_path}")
                        _emit_totals(0, 1, 0, 0, started)
                        return 1, None
                    jobs = self.scanner.scan_input(input_path)
                    if not jobs:
                        self.logger.warning(f"No processable assets found in {input_path}")
                        _emit("warning", message=f"No processable assets found in {input_path}")
                        continue
                    if args.name:
                        for job in jobs:
                            job.final_name = args.name
                    queue.add_jobs(jobs)
            else:
                message = "No input specified. Use --help for usage."
                self.logger.error(message)
                _emit("error", message=message)
                _emit_totals(0, 1, 0, 0, started)
                return 1, None

            if not queue.jobs:
                _emit_totals(0, 0, 0, 0, started)
                return 0, None

            if self.cancel_event.is_set():
                queue.stop()
            queue.start()
            try:
                queue.join()
            except KeyboardInterrupt:
                queue.stop()
                queue.join()
            self._current_queue = None

            self.logger.info("=" * 50)
            self.logger.info(processor.get_summary())
            for report in processor.reports:
                self.logger.info(
                    f"  {report['name']}.{report['format']}: "
                    f"{report['source_bytes']} -> {report['archive_bytes']} bytes "
                    f"in {report['seconds']}s"
                )
                for warning in report["warnings"]:
                    self.logger.warning(f"    ! {warning}")
            self.logger.info("=" * 50)
            _emit_summary(processor, started)
            if self.cancel_event.is_set():
                return 1, "Cancelled."
            if processor._failed:
                return 1, f"{processor._failed} package(s) failed"
            return 0, None
        finally:
            self._current_queue = None

    def run_job(self, job_id, raw_args):
        self.cancel_event.clear()
        parser = create_parser()
        try:
            args = parser.parse_args(list(raw_args or []))
        except SystemExit:
            message = "Invalid Kaelovun job arguments."
            _emit("error", message=message)
            _emit_totals(0, 1, 0, 0, time.monotonic())
            return False, message

        self.reset_options(args)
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
                rc = run_health(args, self.config, self.logger, job_id)
                return rc == 0, None if rc == 0 else "Health check reported problems."
            from files.archive_prefs import load_prefs
            prefs = load_prefs(self.config)
            _emit("start", mode=mode, writeSidecar=bool(prefs.write_sidecar))
            if args.convert_to:
                rc = run_convert(
                    args, self.config, self.logger,
                    cancel=self.cancel_event.is_set,
                )
                return rc == 0, None if rc == 0 else "Archive conversion failed."
            if args.verify_only:
                rc = run_verify_only(args, self.config, self.logger)
                return rc == 0, None if rc == 0 else "Archive verification failed."
            rc, error = self._run_process(args)
            return rc == 0, error
        except KeyboardInterrupt:
            self.logger.warning("Interrupted.")
            _emit("warning", message="Interrupted.")
            _emit_totals(0, 1, 1, 0, time.monotonic())
            return False, "Interrupted."
        except Exception as exc:
            self.logger.error(f"Kaelovun session job failed: {exc}")
            self.logger.error(traceback.format_exc())
            _emit("error", message=str(exc))
            _emit_totals(0, 1, 0, 0, time.monotonic())
            return False, str(exc)


class SessionIO:
    """Reads stdin on a daemon thread so cancel/shutdown work during a job."""

    def __init__(self, session):
        self.session = session
        self.commands = queue_lib.Queue()
        self.naming_replies = queue_lib.Queue()
        self.shutting_down = threading.Event()
        self._thread = threading.Thread(
            target=self._read_loop, name="kaelovun-stdin", daemon=True
        )
        self._thread.start()

    def next_command(self):
        return self.commands.get()

    def clear_naming(self):
        while True:
            try:
                self.naming_replies.get_nowait()
            except queue_lib.Empty:
                break

    def read_naming(self, job_id):
        if self.session.cancel_event.is_set() or self.shutting_down.is_set():
            return {"action": "cancel", "jobId": job_id}
        while True:
            if self.session.cancel_event.is_set() or self.shutting_down.is_set():
                return {"action": "cancel", "jobId": job_id}
            try:
                reply = self.naming_replies.get(timeout=0.1)
            except queue_lib.Empty:
                continue
            if not isinstance(reply, dict):
                return {"action": "cancel", "jobId": job_id}
            return reply

    def _read_loop(self):
        while True:
            try:
                line = sys.stdin.readline()
            except (OSError, ValueError):
                line = ""
            if not line:
                break
            text = line.strip()
            if not text:
                continue
            try:
                data = json.loads(text)
            except (TypeError, ValueError):
                continue
            if not isinstance(data, dict):
                continue
            kind = str(data.get("type", "")).lower()
            if kind == "cancel":
                self.session.request_cancel()
                continue
            if kind == "pause":
                self.session.request_pause()
                continue
            if kind == "resume":
                self.session.request_resume()
                continue
            if kind in ("shutdown", "close", "quit"):
                self.shutting_down.set()
                self.session.request_cancel()
                self.commands.put({"type": "shutdown"})
                continue
            if kind == "job":
                self.commands.put(data)
                continue
            if "action" in data:
                self.naming_replies.put(data)
        self.shutting_down.set()
        self.session.request_cancel()
        self.commands.put({"type": "shutdown"})


def _emit_finished(job_id, ok, cancelled=False, error=None):
    from cli_json import emit_event
    emit_event(
        "session_job_finished",
        job_id,
        stream=sys.stdout,
        ok=bool(ok),
        cancelled=bool(cancelled),
        error=error,
    )


def run_session(config, logger) -> int:
    _quiet_console(logger)
    session = ProcessingSession(config, logger)
    io = SessionIO(session)
    from cli_json import (
        clear_current_emitter,
        set_current_emitter,
        set_naming_reader,
    )
    set_naming_reader(io.read_naming)
    try:
        while True:
            command = io.next_command()
            if command is None:
                break
            kind = str(command.get("type", "")).lower()
            if kind in ("shutdown", "close", "quit"):
                break
            if kind != "job":
                continue
            job_id = str(command.get("jobId") or "")
            if not job_id:
                continue
            raw_args = command.get("args")
            if not isinstance(raw_args, list):
                raw_args = []
            io.clear_naming()
            set_current_emitter(job_id, sys.stdout)
            try:
                ok, error = session.run_job(job_id, raw_args)
            finally:
                clear_current_emitter()
            _emit_finished(
                job_id,
                ok,
                cancelled=session.cancel_event.is_set(),
                error=error,
            )
        return 0
    finally:
        set_naming_reader(None)
        clear_current_emitter()
        session.close_apps()
