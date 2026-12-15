import hashlib
from io import BytesIO
from pathlib import Path
import runpy

import pytest


def test_download_verifies_content_and_preserves_existing_files(tmp_path, monkeypatch):
    script = Path(__file__).resolve().parents[1] / "scripts" / "download_heliconius.py"
    download = runpy.run_path(str(script))["download"]
    payload = b"synthetic download for an offline test\n"
    monkeypatch.setitem(download.__globals__, "OUTPUT", tmp_path)
    monkeypatch.setitem(download.__globals__, "request", lambda url: BytesIO(payload))
    entry = {
        "path": "example.txt", "url": "https://example.invalid/unused",
        "bytes": len(payload), "checksum_algorithm": "sha256",
        "repository_checksum": hashlib.sha256(payload).hexdigest(),
    }
    download(entry)
    assert (tmp_path / "example.txt").read_bytes() == payload
    assert entry["sha256"] == entry["repository_checksum"]

    def no_request(url):
        raise AssertionError("A verified existing file must not be downloaded again.")

    monkeypatch.setitem(download.__globals__, "request", no_request)
    download(entry)
    (tmp_path / "example.txt").write_bytes(b"local changes")
    with pytest.raises(ValueError, match="refusing to overwrite"):
        download(entry)
    assert (tmp_path / "example.txt").read_bytes() == b"local changes"


def test_invalid_download_is_not_promoted_to_source_file(tmp_path, monkeypatch):
    script = Path(__file__).resolve().parents[1] / "scripts" / "download_heliconius.py"
    download = runpy.run_path(str(script))["download"]
    monkeypatch.setitem(download.__globals__, "OUTPUT", tmp_path)
    monkeypatch.setitem(download.__globals__, "request", lambda url: BytesIO(b"wrong"))
    with pytest.raises(ValueError, match="checksum verification"):
        download({
            "path": "example.txt", "url": "https://example.invalid/unused", "bytes": 5,
            "checksum_algorithm": "sha256", "repository_checksum": hashlib.sha256(b"right").hexdigest(),
        })
    assert not (tmp_path / "example.txt").exists()
