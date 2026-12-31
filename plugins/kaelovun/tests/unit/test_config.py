"""Data-directory resolution for source runs and frozen PyInstaller builds."""

import os
import sys

import pytest

import config


def test_source_run_uses_data_beside_config(tmp_path, monkeypatch):
    monkeypatch.delenv("KAELOVUN_DATA_DIR", raising=False)
    monkeypatch.delattr(sys, "frozen", raising=False)

    assert config.resolve_data_dir(tmp_path) == tmp_path / "data"


def test_data_dir_override_wins(tmp_path, monkeypatch):
    target = tmp_path / "custom-data"
    monkeypatch.setenv("KAELOVUN_DATA_DIR", str(target))
    monkeypatch.setattr(sys, "frozen", True, raising=False)

    assert config.resolve_data_dir(tmp_path) == target


@pytest.mark.skipif(os.name != "nt", reason="Windows LOCALAPPDATA layout")
def test_frozen_windows_uses_localappdata(tmp_path, monkeypatch):
    monkeypatch.delenv("KAELOVUN_DATA_DIR", raising=False)
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path / "local"))

    assert config.resolve_data_dir(tmp_path / "temp" / "_MEI123") == (
        tmp_path / "local" / "Kaelovun" / "data"
    )


@pytest.mark.skipif(os.name == "nt", reason="POSIX XDG layout")
def test_frozen_posix_uses_xdg_data_home(tmp_path, monkeypatch):
    monkeypatch.delenv("KAELOVUN_DATA_DIR", raising=False)
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path / "xdg"))

    assert config.resolve_data_dir(tmp_path / "temp" / "_MEI123") == (
        tmp_path / "xdg" / "kaelovun" / "data"
    )


def test_frozen_config_keeps_files_out_of_extraction_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    if os.name == "nt":
        monkeypatch.delenv("KAELOVUN_DATA_DIR", raising=False)
        monkeypatch.setenv("LOCALAPPDATA", str(tmp_path / "local"))
        expected = tmp_path / "local" / "Kaelovun" / "data"
    else:
        monkeypatch.delenv("KAELOVUN_DATA_DIR", raising=False)
        monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path / "xdg"))
        expected = tmp_path / "xdg" / "kaelovun" / "data"

    cfg = config.Config()

    assert cfg.DATA_DIR == expected
    assert cfg.LOG_FILE == expected / "kaelovun.log"
    assert cfg.SETTINGS_FILE == expected / "settings.json"
    assert cfg.SESSION_FILE == expected / "session.json"
    assert expected.is_dir()
