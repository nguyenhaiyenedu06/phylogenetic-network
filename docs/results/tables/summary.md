# Kết quả benchmark (tự sinh)

Sinh bởi `scripts/benchmark_search.py` lúc 2026-12-15T04:53:51+00:00 (UTC), revision `a30b0cf49670f5b372254c27c07b8c3198fbe608+local-changes`, Python 3.11.9, Windows-10-10.0.26200-SP0. 3 lần chạy mỗi cấu hình. Đầy đủ cột: xem các tệp CSV cùng thư mục.

## summary_synthetic.csv

| Nhóm dữ liệu | Số cặp | Phương pháp | Beam width | c_guided TB | Candidate sinh/chấm TB | Runtime TB (s) | Có nghiệm | Recall TB | Cặp hoàn tất |
|---|---|---|---|---|---|---|---|---|---|
| Synthetic – tất cả | 39 | Exhaustive | — | 87.8 | 87.8 / — | 0.0277 | 21 | 1.000 | 39 |
| Synthetic – tất cả | 39 | Guided | 1 | 1.0 | 87.8 / 87.8 | 0.0401 | 6 | 0.286 | 0 |
| Synthetic – tất cả | 39 | Guided | 8 | 8.0 | 87.8 / 87.8 | 0.0429 | 21 | 1.000 | 0 |
| Synthetic – tất cả | 39 | Guided | 16 | 16.0 | 87.8 / 87.8 | 0.0451 | 21 | 1.000 | 0 |
| Synthetic – tất cả | 39 | Guided | 64 | 58.9 | 87.8 / 87.8 | 0.0538 | 21 | 1.000 | 15 |
| Synthetic – tất cả | 39 | Guided | 128 | 86.6 | 87.8 / 87.8 | 0.0559 | 21 | 1.000 | 27 |
| Synthetic 3–4 taxa | 15 | Exhaustive | — | 50.8 | 50.8 / — | 0.0100 | 9 | 1.000 | 15 |
| Synthetic 3–4 taxa | 15 | Guided | 1 | 1.0 | 50.8 / 50.8 | 0.0166 | 1 | 0.111 | 0 |
| Synthetic 3–4 taxa | 15 | Guided | 8 | 8.0 | 50.8 / 50.8 | 0.0183 | 9 | 1.000 | 0 |
| Synthetic 3–4 taxa | 15 | Guided | 16 | 16.0 | 50.8 / 50.8 | 0.0198 | 9 | 1.000 | 0 |
| Synthetic 3–4 taxa | 15 | Guided | 64 | 50.8 | 50.8 / 50.8 | 0.0230 | 9 | 1.000 | 15 |
| Synthetic 3–4 taxa | 15 | Guided | 128 | 50.8 | 50.8 / 50.8 | 0.0225 | 9 | 1.000 | 15 |
| Synthetic 5–6 taxa | 24 | Exhaustive | — | 111.0 | 111.0 / — | 0.0387 | 12 | 1.000 | 24 |
| Synthetic 5–6 taxa | 24 | Guided | 1 | 1.0 | 111.0 / 111.0 | 0.0548 | 5 | 0.417 | 0 |
| Synthetic 5–6 taxa | 24 | Guided | 8 | 8.0 | 111.0 / 111.0 | 0.0584 | 12 | 1.000 | 0 |
| Synthetic 5–6 taxa | 24 | Guided | 16 | 16.0 | 111.0 / 111.0 | 0.0610 | 12 | 1.000 | 0 |
| Synthetic 5–6 taxa | 24 | Guided | 64 | 64.0 | 111.0 / 111.0 | 0.0731 | 12 | 1.000 | 0 |
| Synthetic 5–6 taxa | 24 | Guided | 128 | 109.0 | 111.0 / 111.0 | 0.0768 | 12 | 1.000 | 12 |
| Synthetic – ca có nghiệm | 21 | Exhaustive | — | 83.7 | 83.7 / — | 0.0264 | 21 | 1.000 | 21 |
| Synthetic – ca có nghiệm | 21 | Guided | 1 | 1.0 | 83.7 / 83.7 | 0.0376 | 6 | 0.286 | 0 |
| Synthetic – ca có nghiệm | 21 | Guided | 8 | 8.0 | 83.7 / 83.7 | 0.0407 | 21 | 1.000 | 0 |
| Synthetic – ca có nghiệm | 21 | Guided | 16 | 16.0 | 83.7 / 83.7 | 0.0428 | 21 | 1.000 | 0 |
| Synthetic – ca có nghiệm | 21 | Guided | 64 | 56.9 | 83.7 / 83.7 | 0.0520 | 21 | 1.000 | 9 |
| Synthetic – ca có nghiệm | 21 | Guided | 128 | 82.6 | 83.7 / 83.7 | 0.0545 | 21 | 1.000 | 15 |
| Synthetic – ca không nghiệm | 18 | Exhaustive | — | 92.7 | 92.7 / — | 0.0292 | 0 |  | 18 |
| Synthetic – ca không nghiệm | 18 | Guided | 1 | 1.0 | 92.7 / 92.7 | 0.0430 | 0 |  | 0 |
| Synthetic – ca không nghiệm | 18 | Guided | 8 | 8.0 | 92.7 / 92.7 | 0.0456 | 0 |  | 0 |
| Synthetic – ca không nghiệm | 18 | Guided | 16 | 16.0 | 92.7 / 92.7 | 0.0478 | 0 |  | 0 |
| Synthetic – ca không nghiệm | 18 | Guided | 64 | 61.3 | 92.7 / 92.7 | 0.0559 | 0 |  | 6 |
| Synthetic – ca không nghiệm | 18 | Guided | 128 | 91.3 | 92.7 / 92.7 | 0.0576 | 0 |  | 12 |

## summary_heliconius.csv

| Nhóm dữ liệu | Số cặp | Phương pháp | Beam width | c_guided TB | Candidate sinh/chấm TB | Runtime TB (s) | Có nghiệm | Recall TB | Cặp hoàn tất |
|---|---|---|---|---|---|---|---|---|---|
| Heliconius | 10 | Exhaustive | — | 132.0 | 132.0 / — | 0.0598 | 4 | 1.000 | 10 |
| Heliconius | 10 | Guided | 1 | 1.0 | 132.0 / 132.0 | 0.0723 | 0 | 0.000 | 0 |
| Heliconius | 10 | Guided | 8 | 8.0 | 132.0 / 132.0 | 0.0752 | 4 | 1.000 | 0 |
| Heliconius | 10 | Guided | 16 | 16.0 | 132.0 / 132.0 | 0.0779 | 4 | 1.000 | 0 |
| Heliconius | 10 | Guided | 64 | 64.0 | 132.0 / 132.0 | 0.0942 | 4 | 1.000 | 0 |
| Heliconius | 10 | Guided | 128 | 128.0 | 132.0 / 132.0 | 0.1031 | 4 | 1.000 | 0 |

## summary_all.csv

| Nhóm dữ liệu | Số cặp | Phương pháp | Beam width | c_guided TB | Candidate sinh/chấm TB | Runtime TB (s) | Có nghiệm | Recall TB | Cặp hoàn tất |
|---|---|---|---|---|---|---|---|---|---|
| Synthetic | 39 | Exhaustive | — | 87.8 | 87.8 / — | 0.0277 | 21 | 1.000 | 39 |
| Synthetic | 39 | Guided | 1 | 1.0 | 87.8 / 87.8 | 0.0401 | 6 | 0.286 | 0 |
| Synthetic | 39 | Guided | 8 | 8.0 | 87.8 / 87.8 | 0.0429 | 21 | 1.000 | 0 |
| Synthetic | 39 | Guided | 16 | 16.0 | 87.8 / 87.8 | 0.0451 | 21 | 1.000 | 0 |
| Synthetic | 39 | Guided | 64 | 58.9 | 87.8 / 87.8 | 0.0538 | 21 | 1.000 | 15 |
| Synthetic | 39 | Guided | 128 | 86.6 | 87.8 / 87.8 | 0.0559 | 21 | 1.000 | 27 |
| Heliconius | 10 | Exhaustive | — | 132.0 | 132.0 / — | 0.0598 | 4 | 1.000 | 10 |
| Heliconius | 10 | Guided | 1 | 1.0 | 132.0 / 132.0 | 0.0723 | 0 | 0.000 | 0 |
| Heliconius | 10 | Guided | 8 | 8.0 | 132.0 / 132.0 | 0.0752 | 4 | 1.000 | 0 |
| Heliconius | 10 | Guided | 16 | 16.0 | 132.0 / 132.0 | 0.0779 | 4 | 1.000 | 0 |
| Heliconius | 10 | Guided | 64 | 64.0 | 132.0 / 132.0 | 0.0942 | 4 | 1.000 | 0 |
| Heliconius | 10 | Guided | 128 | 128.0 | 132.0 / 132.0 | 0.1031 | 4 | 1.000 | 0 |
| Tất cả | 49 | Exhaustive | — | 96.9 | 96.9 / — | 0.0342 | 25 | 1.000 | 49 |
| Tất cả | 49 | Guided | 1 | 1.0 | 96.9 / 96.9 | 0.0467 | 6 | 0.240 | 0 |
| Tất cả | 49 | Guided | 8 | 8.0 | 96.9 / 96.9 | 0.0495 | 25 | 1.000 | 0 |
| Tất cả | 49 | Guided | 16 | 16.0 | 96.9 / 96.9 | 0.0518 | 25 | 1.000 | 0 |
| Tất cả | 49 | Guided | 64 | 60.0 | 96.9 / 96.9 | 0.0621 | 25 | 1.000 | 15 |
| Tất cả | 49 | Guided | 128 | 95.1 | 96.9 / 96.9 | 0.0655 | 25 | 1.000 | 27 |
