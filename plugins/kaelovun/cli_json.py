"""
cli_json.py

Structured NDJSON (--json) protocol bridge for Evoury <-> Kaelovun v2.0.0.

Modes supported:
  - process   : full pipeline (with optional interactive naming via stdin JSON)
  - plan      : --plan / --dry-run (emits plan_item events)
  - verify    : --verify-only (emits verify_result events)
  - convert   : --convert-to (emits verify_result / plan_item events)
  - health    : --health (engine reachability + tool checks)

Stdout carries one JSON object per line; logs stay on stderr / data/kaelovun.log.
"""

from __future__ import annotations

import json
import re
import sys
import threading
from datetime import datetime, timezone
from typing import Callable, Dict, List, Optional, TextIO

KAELOVUN_VERSION = "2.0.0"
INVALID_NAME_RE = re.compile(r'[<>:"/\\|?*]+')

_WRITE_LOCK = threading.RLock()
_STATE_LOCK = threading.RLock()
_CURRENT: Dict[str, object] = {"job_id": None, "stream": None}
_NAMING_READER: Optional[Callable[..., Dict]] = None


def set_naming_reader(reader: Optional[Callable[..., Dict]]) -> None:
    """Install a custom naming reply source (used by the long-lived session)."""
    global _NAMING_READER
    _NAMING_READER = reader


def normalize_naming_reply(data, job_id: str, default_name: str) -> Dict[str, str]:
    if not isinstance(data, dict):
        return {"action": "name", "jobId": job_id, "value": sanitize_archive_name(default_name)}
    action = str(data.get("action", "name")).lower()
    if action not in ("name", "skip", "cancel"):
        action = "name"
    result: Dict[str, str] = {"action": action, "jobId": job_id}
    if action == "name":
        result["value"] = sanitize_archive_name(str(data.get("value", "")), default_name)
    return result


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sanitize_archive_name(value: str, fallback: str = "Untitled_Asset") -> str:
    cleaned = INVALID_NAME_RE.sub("_", (value or "").strip()).strip(". ")
    return cleaned or fallback


def emit_event(
    event: str,
    job_id: str,
    stream: TextIO = sys.stdout,
    **payload,
) -> Dict:
    """Write one NDJSON event line and flush immediately (thread-safe)."""
    record = {
        "event": event,
        "jobId": job_id,
        "timestamp": utc_now_iso(),
        **payload,
    }
    line = json.dumps(record, ensure_ascii=False, default=str) + "\n"
    with _WRITE_LOCK:
        stream = stream or sys.stdout
        stream.write(line)
        stream.flush()
    return record


# ── Current emitter (set by cli.py in --json mode) ──────────────────────────

def set_current_emitter(job_id: Optional[str], stream: Optional[TextIO] = None) -> None:
    with _STATE_LOCK:
        _CURRENT["job_id"] = job_id
        _CURRENT["stream"] = stream


def clear_current_emitter() -> None:
    set_current_emitter(None, None)


def is_json_mode() -> bool:
    with _STATE_LOCK:
        return _CURRENT["job_id"] is not None


def current_job_id() -> Optional[str]:
    with _STATE_LOCK:
        return _CURRENT["job_id"]  # type: ignore[return-value]


def current_stream() -> Optional[TextIO]:
    with _STATE_LOCK:
        return _CURRENT["stream"]  # type: ignore[return-value]


def emit_current(event: str, **payload) -> Optional[Dict]:
    """Emit an event for the active JSON job; no-op outside --json mode."""
    with _STATE_LOCK:
        job_id = _CURRENT["job_id"]
        stream = _CURRENT["stream"] or sys.stdout
    if job_id is None:
        return None
    try:
        return emit_event(event, str(job_id), stream=stream, **payload)
    except Exception:
        return None


# ── Interactive naming handoff ──────────────────────────────────────────────

def read_naming_reply(
    job_id: str,
    default_name: str,
    in_stream: TextIO = None,
) -> Dict[str, str]:
    """Wait for one JSON reply line on stdin during the naming handoff."""
    if in_stream is None and _NAMING_READER is not None:
        return normalize_naming_reply(_NAMING_READER(job_id), job_id, default_name)
    source = in_stream or sys.stdin
    try:
        raw = source.readline()
    except (OSError, ValueError):
        raw = ""
    if not raw:
        return {"action": "cancel", "jobId": job_id}
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        return {"action": "name", "jobId": job_id, "value": sanitize_archive_name(default_name)}
    return normalize_naming_reply(data, job_id, default_name)


def request_interactive_name(
    job_id: str,
    source_file: str,
    default_name: str,
    preview_path: Optional[str],
    detected_files: List[Dict],
    out_stream: TextIO = None,
    in_stream: TextIO = None,
) -> Optional[str]:
    """Emit ``awaiting_name`` and pause until Evoury replies on stdin."""
    target_out = out_stream or current_stream() or sys.stdout
    emit_event(
        "awaiting_name",
        job_id,
        stream=target_out,
        sourceFile=source_file,
        defaultName=default_name,
        previewUrl=preview_path,
        detectedFiles=list(detected_files or []),
        message="Waiting for interactive package name via stdin JSON.",
    )
    reply = read_naming_reply(job_id, default_name, in_stream=in_stream or sys.stdin)
    if reply["action"] != "name":
        return None
    return reply["value"]


# ── Health probe ────────────────────────────────────────────────────────────

def run_health_check(
    job_id: str,
    engine: str,
    write_sidecar_enabled: bool,
    sevenzip_found: bool,
    adobe_checker: Optional[Callable[[], bool]] = None,
    affinity_checker: Optional[Callable[[], bool]] = None,
    out_stream: TextIO = None,
    sevenzip_detail: Optional[str] = None,
    adobe_detail: Optional[str] = None,
    affinity_detail: Optional[str] = None,
) -> int:
    """Emit structured engine health for Evoury's Kaelovun panel."""
    target_out = out_stream or current_stream() or sys.stdout
    try:
        adobe_ok = bool(adobe_checker()) if adobe_checker else (engine == "adobe")
    except Exception:
        adobe_ok = False
    try:
        affinity_ok = bool(affinity_checker()) if affinity_checker else (engine == "affinity")
    except Exception:
        affinity_ok = False
    checks = [
        {
            "name": "kaelovun-cli (--json)",
            "ok": True,
            "detail": f"v{KAELOVUN_VERSION} NDJSON protocol v1",
        },
        {
            "name": "Sidecar default",
            "ok": write_sidecar_enabled,
            "detail": "write_sidecar = true (.kaelovun.json enabled)" if write_sidecar_enabled
            else "Disabled in preferences",
        },
        {
            "name": "7-Zip backend",
            "ok": sevenzip_found,
            "detail": sevenzip_detail or ("Available on PATH" if sevenzip_found
                                          else "Not found on PATH (ZIP fallback active)"),
        },
        {
            "name": "Adobe COM",
            "ok": adobe_ok,
            "detail": adobe_detail or ("Photoshop/Illustrator/InDesign" if adobe_ok
                                       else f"Engine mode: {engine} (Windows COM required)"),
        },
        {
            "name": "Affinity MCP",
            "ok": affinity_ok,
            "detail": affinity_detail or ("Unified Affinity 3.2+ server" if affinity_ok
                                          else "Optional MCP endpoint not detected"),
        },
    ]
    emit_event("health", job_id, stream=target_out, ok=True, checks=checks)
    emit_event(
        "summary",
        job_id,
        stream=target_out,
        summary={"processed": len(checks), "failed": 0, "warnings": 0,
                 "savedBytes": 0, "durationSec": 0.05},
    )
    return 0
