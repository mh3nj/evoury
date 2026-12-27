"""
sidecar.py

Optional ``<archive>.kaelovun.json`` written next to each finished archive.

A stable, machine-readable description of what Kaelovun produced, so Evoury
(or any other tool) can index a package without opening the archive.

v2.0.0 keeps the original v1 schema fields (``schema``, ``tool``, ``archive``,
``archive_bytes``, ``files`` ...) and adds the Evoury-facing fields
(``schemaVersion``, ``archiveName``, ``contents``, CRC32/SHA-256 roots ...)
so both the classic Kaelovun UI/tests and Evoury read the same sidecar.
"""

import hashlib
import json
import re
import zlib
from datetime import datetime, timezone
from pathlib import Path

SCHEMA_VERSION = 1
SIDECAR_SCHEMA_VERSION = "2.0.0"

_FONT_EXTS = {".ttf", ".otf", ".ttc", ".woff", ".woff2", ".eot"}
_LICENSE_HINTS = ("license", "licence", "eula", "ofl", "copying", "rights")
_VERSION_FINAL_RE = re.compile(
    r"^(.+?)[_\-\s]+(final|master|client[_\-\s]?pick|approved|print)$", re.IGNORECASE
)
_VERSION_NUM_RE = re.compile(r"^(.+?)[_\-\s]+v(?:er)?(\d+)$", re.IGNORECASE)


def sidecar_path(archive: Path) -> Path:
    archive = Path(archive)
    return archive.with_name(archive.name + ".kaelovun.json")


def parse_version_tag(stem: str):
    """Return (base_name, version_label, sort_order) if ``stem`` carries a version tag."""
    m_final = _VERSION_FINAL_RE.match(stem or "")
    if m_final:
        return (m_final.group(1).strip(), m_final.group(2), 999)
    m_num = _VERSION_NUM_RE.match(stem or "")
    if m_num:
        n = int(m_num.group(2))
        return (m_num.group(1).strip(), f"v{n}", n)
    return None


def _archive_digests(path: Path):
    crc = 0
    sha = hashlib.sha256()
    with Path(path).open("rb") as fh:
        while True:
            chunk = fh.read(1024 * 1024)
            if not chunk:
                break
            crc = zlib.crc32(chunk, crc)
            sha.update(chunk)
    return f"{crc & 0xFFFFFFFF:08X}", sha.hexdigest()


def _contents_from_files(files):
    contents = []
    for item in files or []:
        if not isinstance(item, dict):
            continue
        path = str(item.get("path", ""))
        if not path:
            continue
        size = item.get("size", item.get("sizeBytes", 0))
        try:
            size = int(size)
        except (TypeError, ValueError):
            size = 0
        entry = {
            "path": path,
            "sizeBytes": size,
            "isDir": bool(item.get("isDir", False)),
            "category": str(item.get("category") or "preservable"),
        }
        crc = item.get("crc32")
        if crc is not None:
            entry["crc32"] = str(crc).upper()
        contents.append(entry)
    return contents


def build_evoury_fields(archive: Path, payload: dict, contents):
    """Evoury's v2 sidecar view layered over the classic Kaelovun schema."""
    archive = Path(archive)
    try:
        crc_root, sha256_hex = _archive_digests(archive)
    except OSError:
        crc_root, sha256_hex = None, None
    fonts = [
        c["path"] for c in contents
        if not c.get("isDir") and (
            c.get("category") == "font" or Path(c["path"]).suffix.lower() in _FONT_EXTS
        )
    ]
    license_file = None
    for c in contents:
        if c.get("isDir"):
            continue
        low = c["path"].lower()
        if c.get("category") == "license_doc" or any(tok in low for tok in _LICENSE_HINTS):
            license_file = c["path"]
            break
    version = parse_version_tag(archive.stem)
    return {
        "schemaVersion": SIDECAR_SCHEMA_VERSION,
        "generator": "kaelovun-cli",
        "generatedAt": payload["created"],
        "archiveName": archive.name,
        "archiveFormat": archive.suffix.lstrip(".").lower(),
        "sizeBytes": archive.stat().st_size,
        "crc32Root": crc_root,
        "sha256": sha256_hex,
        "entryCount": len(contents),
        "fontFiles": fonts,
        "licenseFile": license_file,
        "versionStack": (
            {"baseName": version[0], "label": version[1], "order": version[2]}
            if version else None
        ),
        "contents": contents,
    }


def write_sidecar(archive: Path, info: dict = None) -> Path:
    archive = Path(archive)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    payload = {
        "schema": SCHEMA_VERSION,
        "tool": "Kaelovun",
        "created": now,
        "archive": archive.name,
        "archive_bytes": archive.stat().st_size,
        **dict(info or {}),
    }
    contents = _contents_from_files(payload.get("files"))
    evoury = build_evoury_fields(archive, payload, contents)
    # Classic keys stay untouched; v2 fields never overwrite an explicit value.
    for key, value in evoury.items():
        payload.setdefault(key, value)
        if key in ("crc32Root", "sha256", "versionStack", "generatedAt"):
            payload[key] = value
    target = sidecar_path(archive)
    tmp = target.with_name(target.name + ".tmp")
    tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(target)
    return target
