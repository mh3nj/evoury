"""Tests for the long-lived Kaelovun session used by Evoury's queue."""

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import cli_session  # noqa: E402
from cli import create_parser  # noqa: E402
from conftest import FakeConfig, RecordingLogger  # noqa: E402
from pipeline.job import Job, JobStatus  # noqa: E402


class FakeApp:
    def __init__(self):
        self.closed = 0

    def close(self):
        self.closed += 1


class FakeScanner:
    def __init__(self, names):
        self.names = names

    def scan_input(self, path):
        return [Job(Path(path) / name) for name in self.names]


class FakeProcessor:
    def __init__(self, log):
        self.log = log
        self.reports = []
        self._total_packages = 0
        self._processed = 0
        self._failed = 0
        self._skipped = 0
        self.should_continue = lambda: True
        self.photoshop = FakeApp()
        self.illustrator = FakeApp()
        self.indesign = FakeApp()
        self.affinity = FakeApp()

    def set_queue_size(self, size):
        self._total_packages = size
        self._processed = 0
        self._failed = 0
        self._skipped = 0
        self.reports = []

    def process(self, job):
        assert self.should_continue()
        self.log.append(job.source_file.name)
        job.set_status(JobStatus.DONE)
        self._processed += 1

    def get_summary(self):
        return "fake summary"


def make_session(tmp_path):
    config = FakeConfig(tmp_path)
    logger = RecordingLogger()
    session = cli_session.ProcessingSession(config, logger)
    log = []
    session.processor = FakeProcessor(log)
    session.scanner = FakeScanner(["first.psd", "second.psd"])
    session._ready = True
    return session, log


def test_session_reuses_apps_across_jobs_and_closes_once(tmp_path):
    session, log = make_session(tmp_path)
    source = tmp_path / "batch"
    source.mkdir()
    args = create_parser().parse_args(["--json", "--format", "7z", str(source)])
    session.reset_options(args)

    rc, error = session._run_process(args)
    assert (rc, error) == (0, None)
    assert log == ["first.psd", "second.psd"]
    for attr in ("photoshop", "illustrator", "indesign", "affinity"):
        assert getattr(session.processor, attr).closed == 0

    rc, error = session._run_process(args)
    assert (rc, error) == (0, None)
    assert log == ["first.psd", "second.psd", "first.psd", "second.psd"]
    for attr in ("photoshop", "illustrator", "indesign", "affinity"):
        assert getattr(session.processor, attr).closed == 0

    session.close_apps()
    for attr in ("photoshop", "illustrator", "indesign", "affinity"):
        assert getattr(session.processor, attr).closed == 1


def test_session_request_cancel_stops_active_queue(tmp_path):
    session, _ = make_session(tmp_path)

    class FakeQueue:
        def __init__(self):
            self.stopped = 0

        def stop(self):
            self.stopped += 1

    queue = FakeQueue()
    session._current_queue = queue
    session.request_cancel()
    assert queue.stopped == 1
    assert session.cancel_event.is_set()


def test_cli_session_processes_multiple_jobs_in_one_process(tmp_path):
    source = tmp_path / "asset.psd"
    source.write_bytes(b"not a real psd")
    data_dir = tmp_path / "data"
    env = os.environ.copy()
    env["KAELOVUN_DATA_DIR"] = str(data_dir)
    env["PYTHONUTF8"] = "1"
    commands = [
        {
            "type": "job",
            "jobId": "job-one",
            "args": ["--json", "--plan", str(source)],
        },
        {
            "type": "job",
            "jobId": "job-two",
            "args": ["--json", "--plan", str(source)],
        },
        {"type": "shutdown"},
    ]
    payload = "".join(json.dumps(command) + "\n" for command in commands)
    proc = subprocess.run(
        [sys.executable, str(ROOT / "cli.py"), "--json", "--session"],
        input=payload,
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(ROOT),
        env=env,
        timeout=30,
    )
    assert proc.returncode == 0, proc.stderr
    events = [json.loads(line) for line in proc.stdout.splitlines() if line.strip()]
    finished = [ev for ev in events if ev.get("event") == "session_job_finished"]
    assert [ev["jobId"] for ev in finished] == ["job-one", "job-two"]
    assert all(ev["ok"] for ev in finished)
    seen_jobs = {ev.get("jobId") for ev in events if ev.get("event") != "session_job_finished"}
    assert seen_jobs == {"job-one", "job-two"}


def test_naming_reader_hook_used_in_session(tmp_path):
    import cli_json

    cli_json.set_naming_reader(lambda job_id: {"action": "name", "value": "Better:Name"})
    try:
        reply = cli_json.read_naming_reply("job-x", "Default")
    finally:
        cli_json.set_naming_reader(None)
    assert reply == {"action": "name", "jobId": "job-x", "value": "Better_Name"}
