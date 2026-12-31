"""Static guards for the Photoshop JSX export script."""

from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "photoshop_export.jsx"


def test_locked_background_does_not_trigger_modal_unlock_commands():
    source = SCRIPT.read_text(encoding="utf-8")
    unlock = source[source.index("function unlockLayer") : source.index("function hideLayerSet")]
    assert "isBackgroundLayer" in unlock
    for property_name in ("positionLocked", "transparentPixelsLocked"):
        assignment = f"layer.{property_name} = false"
        position = unlock.index(assignment)
        guard = unlock.rfind("isBackgroundLayer", 0, position)
        assert guard != -1
        assert position - guard < 200
