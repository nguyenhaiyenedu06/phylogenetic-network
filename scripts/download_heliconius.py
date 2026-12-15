"""Download the proposal's public Dryad data and linked Zenodo supplement.

Files are kept unchanged and checked against the repositories' checksums.
Run from any directory after installing Python; no extra packages are needed.

The published species trees used by scripts/prepare_heliconius_pairs.py are
in supplement/tables.xlsx. Pass --supplement-only to fetch or verify just the
supplement and skip the ~300 MB BPP/3s sequence archives.
"""

import argparse
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import quote


OUTPUT = Path(__file__).resolve().parents[1] / "data" / "raw" / "heliconius"
DRYAD_FILES = "https://datadryad.org/api/v2/versions/161794/files"
ZENODO_DATA = "https://zenodo.org/api/records/5639716"
ZENODO_RECORD = "https://zenodo.org/api/records/5941161"


def request(url):
    return urlopen(Request(url, headers={"User-Agent": "MAT3390-phylogenetic-network/0.1"}), timeout=60)


def read_json(url):
    with request(url) as response:
        return json.load(response)


def digest(path, algorithm):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, algorithm).hexdigest()


def download(entry):
    path = OUTPUT / entry["path"]
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        if path.stat().st_size != entry["bytes"] or digest(path, entry["checksum_algorithm"]) != entry["repository_checksum"]:
            raise ValueError(f"Existing file differs from source; refusing to overwrite: {path}")
        print(f"Already verified: {entry['path']}", flush=True)
    else:
        temporary = path.with_name(path.name + ".part")
        print(f"Downloading: {entry['path']} ({entry['bytes']:,} bytes)", flush=True)
        with request(entry["url"]) as response, temporary.open("wb") as handle:
            while block := response.read(1024 * 1024):
                handle.write(block)
        if temporary.stat().st_size != entry["bytes"] or digest(temporary, entry["checksum_algorithm"]) != entry["repository_checksum"]:
            raise ValueError(f"Download failed size/checksum verification: {temporary}")
        temporary.replace(path)
    entry["sha256"] = digest(path, "sha256")
    print(f"Verified: {entry['path']}", flush=True)


def previous_hashes():
    """SHA-256 values from an earlier manifest, keyed by path and source checksum."""
    try:
        manifest = json.loads((OUTPUT / "download_manifest.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {
        (item["path"], item["repository_checksum"]): item["sha256"]
        for item in manifest.get("files", []) if "sha256" in item
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description="Download and verify the Heliconius source files.")
    parser.add_argument(
        "--supplement-only", action="store_true",
        help="Only fetch/verify supplement/ files (tables.xlsx, SI PDF); skip the large archives.",
    )
    args = parser.parse_args(argv)
    dryad = read_json(DRYAD_FILES)
    mirror = read_json(ZENODO_DATA)
    zenodo = read_json(ZENODO_RECORD)
    mirrored_files = {item["key"]: item for item in mirror["files"]}
    entries = []
    unavailable = []
    for item in dryad["_embedded"]["stash:files"]:
        name = item["path"]
        if Path(name).name != name or "\\" in name:
            raise ValueError(f"Unexpected remote filename: {name!r}")
        if name not in mirrored_files:
            unavailable.append({"path": name, "reason": "Dryad download requires authentication; not present in linked public Zenodo mirror."})
            continue
        mirrored = mirrored_files[name]
        if mirrored["size"] != item["size"]:
            raise ValueError(f"Mirror file size differs from Dryad: {name}")
        if item["digestType"] != "sha-256":
            raise ValueError("Unexpected Dryad checksum algorithm.")
        entries.append({
            "path": name, "source": "Zenodo mirror of Dryad",
            "url": f"https://zenodo.org/records/5639716/files/{quote(name)}?download=1",
            "bytes": item["size"], "checksum_algorithm": "sha256", "repository_checksum": item["digest"],
            "mirror_checksum": mirrored["checksum"],
        })
    if dryad["total"] != len(entries) + len(unavailable):
        raise ValueError("Dryad file inventory is incomplete.")
    for item in zenodo["files"]:
        name = item["key"]
        if Path(name).name != name or "\\" in name:
            raise ValueError(f"Unexpected remote filename: {name!r}")
        algorithm, checksum = item["checksum"].split(":", 1)
        if algorithm != "md5":
            raise ValueError("Unexpected Zenodo checksum algorithm.")
        entries.append({
            "path": "supplement/" + name, "source": "Zenodo",
            "url": f"https://zenodo.org/records/5941161/files/{quote(name)}?download=1",
            "bytes": item["size"], "checksum_algorithm": algorithm, "repository_checksum": checksum,
        })
    wanted = [
        entry for entry in entries
        if not args.supplement_only or entry["path"].startswith("supplement/")
        or (OUTPUT / entry["path"]).exists()  # existing files are verified, not downloaded
    ]
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(download, sorted(wanted, key=lambda item: item["bytes"])))
    earlier = previous_hashes()
    for entry in entries:
        entry["verified_this_run"] = entry in wanted
        if not entry["verified_this_run"]:
            # Not fetched in this run: keep a hash recorded by an earlier full download.
            known = earlier.get((entry["path"], entry["repository_checksum"]))
            if known:
                entry["sha256"] = known
            print(f"Skipped (--supplement-only): {entry['path']}", flush=True)
    manifest = {
        "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
        "dryad_doi": "10.5061/dryad.dfn2z3526", "dryad_metadata_version": 161794,
        "dryad_files_api": DRYAD_FILES, "dryad_license": "CC0-1.0",
        "mirror_doi": "10.5281/zenodo.5639716", "mirror_api": ZENODO_DATA,
        "mirror_license": mirror["metadata"]["license"]["id"],
        "zenodo_doi": "10.5281/zenodo.5941161", "zenodo_record_api": ZENODO_RECORD,
        "zenodo_license": zenodo["metadata"]["license"]["id"],
        "total_bytes": sum(entry["bytes"] for entry in entries), "files": entries,
        "unavailable_files": unavailable,
    }
    (OUTPUT / "download_manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    verified = [entry for entry in entries if entry["verified_this_run"]]
    print(
        f"Complete: verified {len(verified)} of {len(entries)} files "
        f"({sum(entry['bytes'] for entry in verified):,} of {manifest['total_bytes']:,} bytes).",
        flush=True,
    )


if __name__ == "__main__":
    main()
