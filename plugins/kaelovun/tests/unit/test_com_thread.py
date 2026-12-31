"""Tests for the dedicated Adobe COM thread executor."""

import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from adobe.com_thread import ComThread  # noqa: E402


def test_calls_run_on_one_persistent_thread_with_args():
    com = ComThread("test-com")
    main_ident = threading.get_ident()
    idents = []
    try:
        result = com.call(lambda value, suffix="": (value + suffix, threading.get_ident()), "ok", suffix="!")
        assert result[0] == "ok!"
        idents.append(result[1])
        result = com.call(lambda value: (value * 2, threading.get_ident()), 21)
        assert result[0] == 42
        idents.append(result[1])
    finally:
        com.stop()
    assert idents[0] == idents[1]
    assert idents[0] != main_ident
    assert not com.started


def test_exception_is_propagated_and_thread_stays_usable():
    com = ComThread("test-com-error")

    def boom():
        raise ValueError("boom")

    try:
        try:
            com.call(boom)
            raise AssertionError("expected ValueError")
        except ValueError as exc:
            assert str(exc) == "boom"
        assert com.call(lambda: "still alive") == "still alive"
    finally:
        com.stop()


def test_can_restart_after_stop():
    com = ComThread("test-com-restart")
    first = com.call(threading.get_ident)
    com.stop()
    second = com.call(threading.get_ident)
    com.stop()
    assert first != second
