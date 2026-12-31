"""
com_thread.py

Dedicated single-thread executor for Adobe COM calls.

COM objects are apartment-bound: an interface pointer created on one thread
must be used from that same thread. Kaelovun's queue worker is a fresh thread
for every batch (and every session job), so controllers keep one persistent STA
thread of their own and run every COM operation there. The thread stays alive
between jobs, which lets Photoshop, Illustrator and InDesign stay open while a
session drains several assets, and closes them on their own thread at the end.
"""

from __future__ import annotations

import queue
import threading


class ComThread:
    """Run callables in order on one persistent COM-initialized thread."""

    def __init__(self, name: str):
        self._name = name
        self._queue: queue.Queue = queue.Queue()
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None

    @property
    def started(self) -> bool:
        with self._lock:
            return bool(self._thread and self._thread.is_alive())

    def _ensure_started(self) -> None:
        with self._lock:
            if self._thread and self._thread.is_alive():
                return
            self._thread = threading.Thread(
                target=self._run, name=self._name, daemon=True
            )
            self._thread.start()

    def call(self, func, *args, **kwargs):
        """Run ``func`` on the COM thread, wait for it and return/raise its result."""
        self._ensure_started()
        done = threading.Event()
        box = []
        self._queue.put((func, args, kwargs, box, done))
        done.wait()
        ok, value = box[0]
        if ok:
            return value
        raise value

    def stop(self) -> None:
        """Ask the thread to finish after the current call and wait briefly for it."""
        with self._lock:
            thread = self._thread
            self._thread = None
        if not thread or not thread.is_alive():
            return
        if threading.current_thread() is thread:
            return
        self._queue.put(None)
        thread.join(5)

    def _run(self) -> None:
        pythoncom = None
        init_error = None
        try:
            import pythoncom as _pythoncom
        except ImportError:
            _pythoncom = None
        if _pythoncom is not None:
            try:
                pythoncom = _pythoncom
                pythoncom.CoInitialize()
            except Exception as exc:
                init_error = exc
        try:
            while True:
                item = self._queue.get()
                if item is None:
                    break
                func, args, kwargs, box, done = item
                try:
                    if init_error is not None:
                        raise RuntimeError(f"COM initialization failed: {init_error}")
                    box.append((True, func(*args, **kwargs)))
                except BaseException as exc:
                    box.append((False, exc))
                finally:
                    done.set()
        finally:
            if pythoncom is not None and init_error is None:
                try:
                    pythoncom.CoUninitialize()
                except Exception:
                    pass
