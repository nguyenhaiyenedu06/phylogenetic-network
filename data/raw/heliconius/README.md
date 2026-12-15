# Heliconius source data and provenance

[Tiếng Việt](README.vi.md) | English

These are unchanged public research files for the biological case study in
the project proposal. They are distinct from our synthetic A/B/C examples.

## Sources

Thawornwattana, Y., Seixas, F., Yang, Z. and Mallet, J. (2022),
*Full-likelihood genomic analysis clarifies a complex history of species
divergence and introgression: the example of the erato-sara group of
Heliconius butterflies*.

- Article: [10.1093/sysbio/syac009](https://doi.org/10.1093/sysbio/syac009).
- Proposal's dataset: [Dryad, 10.5061/dryad.dfn2z3526](https://datadryad.org/dataset/doi:10.5061/dryad.dfn2z3526).
- Download location: [authors' linked Zenodo data, version 5639716](https://zenodo.org/records/5639716).
- Updated supplementary material: [Zenodo, version 5941161](https://zenodo.org/records/5941161).

Dryad's download API required authentication in this session; its public
metadata linked the Zenodo data record. The downloader uses that record's
public file links and compares every original file against the SHA-256
checksum in Dryad's version-161794 file inventory. Matching hashes establish
that these bytes are identical to the Dryad files, rather than a newly
processed substitute. Zenodo's separate supplement is version 5941161;
the earlier supplementary files bundled in record 5639716 are not downloaded.

Dryad metadata lists CC0-1.0. The Zenodo data and supplementary records list
CC-BY-4.0. Retain attribution to the authors and the version-specific links
above. No claim is made that our own scripts produced these source data.

## Downloaded files

| File | Bytes | Role |
|---|---:|---|
| `README.txt` | 607 | Original authors' dataset description |
| `3s.tar.gz` | 176,756,967 | Original inputs for 3s analyses |
| `bpp-all-loci.tar.gz` | 41,542,495 | Original BPP all-loci inputs |
| `bpp-block100.tar.gz` | 41,881,086 | Original BPP inputs grouped into 100-locus blocks |
| `bpp-block200.tar.gz` | 41,714,215 | Original BPP inputs grouped into 200-locus blocks |
| `supplement/erato-gene-flow.SI.pdf` | 3,653,789 | Updated supplementary methods, figures and tables |
| `supplement/tables.xlsx` | 125,971 | Updated supplementary tables |

Total: 305,675,130 bytes (about 305.7 MB, or 291.5 MiB).
`download_manifest.json` records actual retrieval time, source URLs, file
sizes, repository checksums and SHA-256 hashes for each downloaded file.
Original Dryad files use SHA-256 verification; supplementary files use
Zenodo's published MD5 checksums plus locally recorded SHA-256 hashes.

## Reproduce or verify the downloads

From the repository root, with public internet access:

```powershell
.\.venv\Scripts\python.exe scripts/download_heliconius.py
```

The downloader requires only Python's standard library. It pins the source
record versions, verifies sizes and checksums, skips already verified files,
and refuses to overwrite an existing final file that differs from its source.
An incomplete download has a `.part` suffix and is not a usable source file;
rerunning restarts that file. Archives remain compressed and unmodified.

The large `*.tar.gz` downloads and temporary `*.part` files are ignored by
Git. Keep this provenance document, the downloader and manifest with the
project so the archive files can be obtained again.

## Relationship to the reconstruction inputs

The authors' original README describes six species: H. erato demophoon,
H. himera, H. hecalesia formosus, H. telesiphe telesiphe, H. demeter and
H. sara magdalena. The 3s inputs additionally use H. melpomene as an outgroup.

These archives are inputs for the original genomic analyses. They are not
passed directly to our two-Newick-file CLI. The project proposal identifies
published tree i (autosome-majority) and tree ii (Z-chromosome-majority) as
the intended case-study topologies; see the article's Figure 2 and the
supplementary tables. A project-ready Newick pair has not yet been verified
and is not supplied by this download step.

Update 2026-12-15: supplementary tables S6/S7 in `supplement/tables.xlsx`
list the MAP species trees (BPP, analysis A01) for each 100/200-locus block,
indexed i–x as in Figure 2. `scripts/prepare_heliconius_pairs.py` checks this
file's SHA-256 against the manifest, copies those trees verbatim and selects
benchmark pairs into `data/processed/heliconius/`. To fetch only the
supplement, run the downloader with `--supplement-only` (skips the ~300 MB
archives; the manifest records `verified_this_run` per file and keeps known
SHA-256 values for files not fetched again).

Before adding that pair to `data/processed/`, record the exact figure or
table/file location for each topology, an explicit mapping of species labels,
and the published rooting. If transcription from a figure is required, the
proposal calls for two team members to check it independently. Document any
pruning or label normalization and keep the originals here unchanged. Do not
alter a published tree to force a one-reticulation solution.
