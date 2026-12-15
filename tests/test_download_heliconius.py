import hashlib
import json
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


def test_supplement_only_skips_archives_and_keeps_known_hashes(tmp_path, monkeypatch):
    script = Path(__file__).resolve().parents[1] / "scripts" / "download_heliconius.py"
    main = runpy.run_path(str(script))["main"]
    archive_hash = hashlib.sha256(b"archive").hexdigest()
    responses = {
        main.__globals__["DRYAD_FILES"]: {"total": 1, "_embedded": {"stash:files": [
            {"path": "big.tar.gz", "size": 7, "digestType": "sha-256", "digest": archive_hash},
        ]}},
        main.__globals__["ZENODO_DATA"]: {
            "files": [{"key": "big.tar.gz", "size": 7, "checksum": "md5:unused"}],
            "metadata": {"license": {"id": "cc-by-4.0"}},
        },
        main.__globals__["ZENODO_RECORD"]: {
            "files": [{"key": "tables.xlsx", "size": 3, "checksum": "md5:abc"}],
            "metadata": {"license": {"id": "cc-by-4.0"}},
        },
    }
    downloaded = []

    def fake_download(entry):
        downloaded.append(entry["path"])
        entry["sha256"] = "verified"

    (tmp_path / "download_manifest.json").write_text(
        '{"files": [{"path": "big.tar.gz", "repository_checksum": "%s", "sha256": "%s"}]}'
        % (archive_hash, archive_hash), encoding="utf-8",
    )
    monkeypatch.setitem(main.__globals__, "OUTPUT", tmp_path)
    monkeypatch.setitem(main.__globals__, "read_json", responses.__getitem__)
    monkeypatch.setitem(main.__globals__, "download", fake_download)
    main(["--supplement-only"])
    assert downloaded == ["supplement/tables.xlsx"]
    files = {item["path"]: item for item in json.loads((tmp_path / "download_manifest.json").read_text())["files"]}
    assert files["big.tar.gz"]["verified_this_run"] is False
    assert files["big.tar.gz"]["sha256"] == archive_hash
    assert files["supplement/tables.xlsx"]["verified_this_run"] is True
