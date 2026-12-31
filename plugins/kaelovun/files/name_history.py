"""
name_history.py

Confirmed interactive package names, persisted beside settings.json as
``name_history.json``. Matches the original desktop app: duplicates move to the
end, new names append, and the file is capped at the most recent 200 entries.
"""

import json
from pathlib import Path

NAME_HISTORY_LIMIT = 200


def history_file_for(settings_file) -> Path:
    """Return ``name_history.json`` next to ``settings.json``."""
    return Path(settings_file).with_name("name_history.json")


def load_history(settings_file, limit: int = NAME_HISTORY_LIMIT) -> list:
    try:
        data = json.loads(history_file_for(settings_file).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    if not isinstance(data, list):
        return []
    names = [str(item) for item in data if isinstance(item, str) and item.strip()]
    return names[-limit:]


def save_history(settings_file, names: list, limit: int = NAME_HISTORY_LIMIT) -> list:
    trimmed = [str(name) for name in names if isinstance(name, str) and name.strip()][-limit:]
    target = history_file_for(settings_file)
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(trimmed, ensure_ascii=False), encoding="utf-8")
    except OSError:
        pass
    return trimmed


def record_name(settings_file, name, limit: int = NAME_HISTORY_LIMIT) -> list:
    """Dedupe then append ``name`` (moving it to the most recent slot)."""
    clean = str(name or "").strip()
    if not clean:
        return load_history(settings_file, limit)
    names = load_history(settings_file, limit)
    if clean in names:
        names.remove(clean)
    names.append(clean)
    return save_history(settings_file, names, limit)
