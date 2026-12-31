"""
session.py

Persistent queue/session storage and per-folder asset state tracking.

SessionManager: global job queue persistence (data/session.json).
AssetStateManager: per-folder .kaelovun_state.json for resume after interruption.
"""

import json
from pathlib import Path
from datetime import datetime, timezone


class SessionManager:

    def __init__(self, config, logger):
        self.config = config
        self.logger = logger

    def save(self, jobs):
        data = []
        for job in jobs:
            data.append({
                "source": str(job.source_file),
                "preview": str(job.preview_file) if job.preview_file else None,
                "archive": str(job.archive_file) if job.archive_file else None,
                "name": job.final_name,
                "status": job.status.value,
                "error": job.error_message,
                "retry": job.retry_count,
            })
        with open(self.config.SESSION_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        self.logger.info("Session saved.")

    def load(self):
        file = self.config.SESSION_FILE
        if not file.exists():
            return []
        with open(file, "r", encoding="utf-8") as f:
            data = json.load(f)
        self.logger.info("Session loaded.")
        return data

    def failed_jobs(self):
        """
        Entries from the last session that never reached "done". Filters to
        ones whose source file is still on disk. A job only gets renamed
        after it fully succeeds, so an incomplete job's source is always
        still sitting at its original path, safe to reprocess from scratch.
        """
        recoverable = []
        for entry in self.load():
            if entry.get("status") == "done":
                continue
            source = Path(entry["source"])
            if source.exists():
                recoverable.append(source)
            else:
                self.logger.warning(f"Skipping unrecoverable session entry (source missing): {entry['source']}")
        return recoverable


class AssetStateManager:
    """
    Per-folder state tracking for resume after interruption.

    Creates .kaelovun_state.json in each processed folder.

    State file format:
    {
        "folder": "C:\\\\project",
        "status": "completed",          // pending | processing | completed | interrupted
        "started_at": "2026-09-25T10:00:00Z",
        "completed_at": "2026-09-25T10:05:00Z",
        "interrupted_at": null,
        "files": {
            "logo.psd": {
                "status": "completed",
                "archive": "project.rar",
                "preview": "logo.avif",
                "thumb": "logo.thumb.avif",
                "layers_hidden": true,
                "error": null
            }
        }
    }
    """

    STATE_FILE_NAME = ".kaelovun_state.json"

    def __init__(self, config, logger):
        self.config = config
        self.logger = logger

    def state_path(self, folder: Path) -> Path:
        """Return the path to the state file for a given folder."""
        return folder / self.STATE_FILE_NAME

    def load_state(self, folder: Path) -> dict:
        """Load the state file for a folder. Returns empty state if not found."""
        path = self.state_path(folder)
        if not path.exists():
            return self._empty_state(folder)
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            self.logger.warning(f"Could not load state file {path}: {e}")
            return self._empty_state(folder)

    def save_state(self, folder: Path, state: dict):
        """Save the state file for a folder."""
        path = self.state_path(folder)
        state["folder"] = str(folder)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(state, f, indent=4, ensure_ascii=False)
        self.logger.info(f"State saved: {path}")

    def _empty_state(self, folder: Path) -> dict:
        return {
            "folder": str(folder),
            "status": "pending",
            "started_at": None,
            "completed_at": None,
            "interrupted_at": None,
            "files": {}
        }

    def start_processing(self, folder: Path):
        """Mark the folder as being processed."""
        state = self.load_state(folder)
        state["status"] = "processing"
        state["started_at"] = datetime.now(timezone.utc).isoformat()
        state["interrupted_at"] = None
        self.save_state(folder, state)

    def mark_file_completed(self, folder: Path, filename: str, archive_name: str = None,
                            preview_name: str = None, thumb_name: str = None):
        """Mark a single file as completed."""
        state = self.load_state(folder)
        state["files"][filename] = {
            "status": "completed",
            "archive": archive_name,
            "preview": preview_name,
            "thumb": thumb_name,
            "layers_hidden": True,
            "error": None
        }
        self.save_state(folder, state)

    def mark_file_failed(self, folder: Path, filename: str, error: str):
        """Mark a single file as failed."""
        state = self.load_state(folder)
        if filename in state["files"]:
            state["files"][filename]["status"] = "failed"
            state["files"][filename]["error"] = error
        self.save_state(folder, state)

    def mark_interrupted(self, folder: Path):
        """Mark the folder as interrupted (power loss, crash, etc.)."""
        state = self.load_state(folder)
        state["status"] = "interrupted"
        state["interrupted_at"] = datetime.now(timezone.utc).isoformat()
        self.save_state(folder, state)

    def mark_completed(self, folder: Path):
        """Mark the folder as fully completed."""
        state = self.load_state(folder)
        state["status"] = "completed"
        state["completed_at"] = datetime.now(timezone.utc).isoformat()
        state["interrupted_at"] = None
        self.save_state(folder, state)

    ARCHIVE_SUFFIXES = (
        ".rar", ".7z", ".zip", ".tar", ".tar.gz", ".tgz",
        ".tar.bz2", ".tbz2", ".tar.xz", ".txz",
    )

    def get_pending_files(self, folder: Path, scannable_files: list) -> list:
        """
        Return files that need processing.

        A file is skipped when the state says it completed and its archive
        still exists next to the source (or in the folder), or when a
        same-stem archive already exists beside the source. Output archives
        from an earlier run are skipped even though they look like archive
        inputs, and newly added files are always picked up. Anything with a
        failed or missing state stays pending.
        """
        state = self.load_state(folder)
        files_state = state.get("files") or {}
        pending = []

        existing_archives = set()
        for path in folder.rglob("*"):
            if not path.is_file():
                continue
            lower = path.name.lower()
            if lower.endswith(self.ARCHIVE_SUFFIXES):
                existing_archives.add(lower)

        completed_outputs = set()
        for entry in files_state.values():
            if isinstance(entry, dict) and entry.get("status") == "completed":
                archive_name = entry.get("archive")
                if archive_name:
                    completed_outputs.add(str(archive_name).lower())

        for item in scannable_files:
            source = item.source_file
            filename = source.name
            try:
                relative_key = source.relative_to(folder).as_posix()
            except ValueError:
                relative_key = filename
            file_state = files_state.get(relative_key) or files_state.get(filename)
            if not getattr(item, "is_archive", False):
                # Archive entries carry is_archive=True; a few callers build
                # bare Job objects for archive files, so detect them too.
                is_archive_input = bool(
                    getattr(item, "archive_metadata", None)
                    or source.name.lower().endswith(self.ARCHIVE_SUFFIXES)
                )
            else:
                is_archive_input = True

            if is_archive_input:
                # Archives produced by Kaelovun are recorded in the state
                # file. Do not feed them back in as new packages.
                if filename.lower() in completed_outputs:
                    continue
                if isinstance(file_state, dict) and file_state.get("status") == "completed":
                    archive_name = file_state.get("archive")
                    if archive_name:
                        adjacent = source.parent / str(archive_name)
                        if adjacent.exists() or str(archive_name).lower() in existing_archives:
                            continue
                pending.append(item)
                continue

            if isinstance(file_state, dict) and file_state.get("status") == "completed":
                archive_name = file_state.get("archive")
                if archive_name:
                    adjacent = source.parent / str(archive_name)
                    if adjacent.exists() or str(archive_name).lower() in existing_archives:
                        continue

            # If a same-stem archive already exists beside the source (from a
            # previous run before state tracking existed), skip the source.
            if any(
                (source.parent / (source.stem + ext)).exists()
                for ext in (".rar", ".7z", ".zip")
            ):
                continue

            pending.append(item)

        return pending
