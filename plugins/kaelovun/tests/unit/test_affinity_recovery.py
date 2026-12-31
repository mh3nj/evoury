"""Affinity MCP session recovery and log-noise control."""

import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from conftest import RecordingLogger  # noqa: E402

from affinity.affinity import AffinityController  # noqa: E402


def make_controller(tmp_path):
    cfg = MagicMock()
    cfg.SCRIPTS_DIR = str(tmp_path)
    cfg.AFFINITY_MCP_URL = "http://[::1]:6767"
    cfg.AFFINITY_STARTUP_WAIT = 1
    cfg.AFFINITY_RECOVERY_WAIT = 0
    cfg.DOCUMENT_TIMEOUT = 1
    cfg.NAMING_MODE = "manual"
    cfg.AFFINITY_RESTART_EVERY = 10
    cfg.AFFINITY_PATH = str(tmp_path / "Affinity.exe")
    logger = RecordingLogger()
    ctrl = AffinityController(cfg, logger)
    ctrl.mcp = MagicMock()
    ctrl.mcp.is_reachable.return_value = True
    return ctrl


def test_save_unsupported_warns_only_once(tmp_path):
    ctrl = make_controller(tmp_path)
    ctrl._run_script = lambda fn, arg=None: '{"ok": false, "tried": ["doc.saveToFile"]}'
    for _ in range(5):
        ctrl.save()
    assert len([m for lvl, m in ctrl.logger.messages if lvl == "warning"]) == 1


def test_start_resets_stale_mcp_session(tmp_path):
    ctrl = make_controller(tmp_path)
    ctrl._is_app_running = lambda: True
    ctrl._wait_for_mcp = MagicMock()
    ctrl.mcp.initialize = MagicMock()
    ctrl._log_probe = MagicMock()
    ctrl.start()
    ctrl.mcp._reset_session.assert_called_once()
    ctrl.mcp.initialize.assert_called_once()
    assert ctrl._ready


def test_restart_waits_for_port_release_and_reinitialises_mcp(tmp_path):
    ctrl = make_controller(tmp_path)
    ctrl._launched_here = True
    ctrl._process = MagicMock(pid=1234)
    ctrl._files_opened = 10
    ctrl.close_all_documents = MagicMock()
    reach = [True, False, True]
    ctrl.mcp.is_reachable.side_effect = lambda timeout=2: reach.pop(0) if reach else True
    calls = []

    def fake_start():
        calls.append("start")
        ctrl._ready = True

    ctrl.start = fake_start
    with patch("affinity.affinity.time.sleep"), patch("affinity.affinity.subprocess.run"):
        ctrl.restart()
    assert calls == ["start"]
    ctrl.mcp._reset_session.assert_called()
    ctrl._process is None
