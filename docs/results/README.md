# Kết quả benchmark Exhaustive Search và Guided Search

Thư mục `tables/` do `scripts/benchmark_search.py` sinh ra; mỗi lần chạy
script **xóa toàn bộ tệp cũ** trong `tables/` rồi ghi lại. Không sửa tay các tệp đó.

| Tệp | Nội dung |
|---|---|
| `tables/benchmark_runs.csv` | Mỗi dòng là một lần chạy (cặp × phương pháp × beam width × lần lặp) |
| `tables/summary_synthetic.csv` | Tổng hợp Synthetic: tất cả, 3–4 taxa, 5–6 taxa, ca có nghiệm, ca không nghiệm |
| `tables/summary_heliconius.csv` | Tổng hợp 10 cặp Heliconius |
| `tables/summary_all.csv` | Synthetic, Heliconius và tất cả |
| `tables/summary.md` | Các bảng tổng hợp ở dạng Markdown (10 cột chính) |
| `tables/benchmark_metadata.json` | Thời điểm, revision Git, Python, hệ điều hành, cấu hình |

CSV ghi bằng UTF-8 có BOM để Excel hiển thị đúng tiêu đề tiếng Việt.

## Chạy lại

```powershell
.\.venv\Scripts\python.exe scripts/generate_synthetic_benchmark.py   # 39 cặp Synthetic (khoảng 30 giây)
.\.venv\Scripts\python.exe scripts/download_heliconius.py --supplement-only
.\.venv\Scripts\python.exe scripts/prepare_heliconius_pairs.py       # 10 cặp Heliconius
.\.venv\Scripts\python.exe scripts/benchmark_search.py               # 3 lần lặp, vài phút
```

Chạy thử nhanh một nhóm ca: `scripts/benchmark_search.py --repeats 1 --only syn-4t`
(chú ý: lệnh này cũng ghi đè `tables/`; chạy lại lệnh đầy đủ trước khi dùng số liệu).

## Thiết kế

- Dữ liệu: 39 cặp Synthetic (21 có nghiệm, 18 không nghiệm; nhóm 3–4 và 5–6 taxa)
  và 10 cặp cây Heliconius đã công bố, 6 taxa. Xem
  `data/simulated/benchmark/README.vi.md` và `data/processed/heliconius/README.vi.md`.
- Cấu hình: Exhaustive Search và Guided Search với beam width 1, 8, 16, 64, 128,
  lớp mạng `normal` (normal, nhất quán thời gian, tối đa một nút lai).
  Cả sáu cấu hình chạy trên cùng các cặp cây, cùng máy, cùng phiên.
- Mỗi cấu hình chạy 3 lần trên mỗi cặp. Mỗi lần gồm hai lệnh gọi:
  một lệnh tắt `tracemalloc` để đo thời gian, một lệnh bật `tracemalloc` để đo
  bộ nhớ đỉnh. `tracemalloc` làm chậm khoảng 4–5 lần nên không dùng thời gian
  của lệnh có đo bộ nhớ (vẫn ghi ở cột `runtime_traced_sec`).

## Đáp án (ground truth)

- Synthetic có nghiệm: mạng nguồn của bộ sinh. Benchmark kiểm tra lại
  Exhaustive Search hoàn tất tìm được mạng này.
- Synthetic không nghiệm: Exhaustive Search hoàn tất trả `no_solution`
  (kiểm tra khi sinh dữ liệu và kiểm tra lại khi benchmark).
- Heliconius: kết quả Exhaustive Search hoàn tất. Recall của chính
  Exhaustive trên Heliconius vì vậy luôn bằng 1 theo định nghĩa.
- Guided Search không bao giờ được dùng để xác định đáp án.

## Ba loại kết luận (cột `outcome`)

| Giá trị | Ý nghĩa |
|---|---|
| `found_solution` | Trả ít nhất một mạng đã qua mọi bộ kiểm tra và biểu diễn cả hai cây |
| `proven_no_solution` | Duyệt hết không gian ứng viên (`complete = True`) và không có mạng nào |
| `incomplete` | Không tìm thấy nhưng đã cắt bớt ứng viên: **chưa đủ cơ sở kết luận** |

Guided Search tìm được nghiệm nhưng có cắt tỉa vẫn là `found_solution` với
`complete = False` (trạng thái gốc `incomplete`): mạng tìm được hợp lệ nhưng
chưa chứng minh đã có đủ mọi nghiệm. Cột `conclusion` so với đáp án:
`correct`, `inconclusive` (incomplete), `wrong` (mâu thuẫn đáp án; kỳ vọng 0).

## Cột trong bảng tổng hợp

Các giá trị trung bình (TB) lấy trên các cặp; mỗi cặp dùng trung vị của 3 lần chạy.

| Cột | Định nghĩa |
|---|---|
| Nhóm dữ liệu, Số cặp | Nhóm cặp cây được tổng hợp |
| Phương pháp, Beam width | Exhaustive (—) hoặc Guided với beam width |
| c_guided TB | Số ứng viên được kiểm tra đầy đủ (validator + displayed trees). Với Guided là C_guided = min(beam width, số ứng viên); với Exhaustive là C_base = mọi ứng viên |
| Candidate sinh/chấm TB | Số ứng viên sinh ra / số ứng viên được chấm điểm. Exhaustive không chấm điểm (—) |
| Runtime TB (s) | Trung bình giữa các cặp của trung vị 3 lần chạy; `SearchStats.runtime_sec` khi tắt `tracemalloc`, chỉ phần tìm kiếm sau kiểm tra đầu vào |
| Có nghiệm | Số cặp có kết luận `found_solution` |
| Recall TB | Trung bình trên các cặp có đáp án xác định và có ít nhất một nghiệm: tỉ lệ mạng đáp án tìm được (đến đẳng cấu bảo toàn nhãn lá). Ca không nghiệm không có recall |
| Cặp hoàn tất | Số cặp mà cả 3 lần chạy duyệt hết không gian ứng viên (`complete = True`) |
| Chứng minh không nghiệm | Số cặp `proven_no_solution` |
| Chưa kết luận | Số cặp `incomplete` |
| Kết luận sai | Số cặp có kết luận mâu thuẫn đáp án |
| Số cặp tính recall | Số cặp dùng để tính Recall TB |
| Candidate sinh TB, Candidate chấm TB | Hai thành phần của cột gộp, dạng số |
| Giảm ứng viên TB (%) | Trung bình 100 × (1 − C_guided / C_base) trên từng cặp |
| Peak memory TB (KiB) | Trung bình trung vị đỉnh bộ nhớ Python (`tracemalloc`), không phải RSS của tiến trình |

## Giới hạn

- Số ứng viên của bộ sinh là (2n−1)·2n với n loài: 30, 56, 90, 132
  cho n = 3…6. Beam width 128 vì vậy duyệt hết với n ≤ 5 nhưng không với n = 6.
- Guided Search vẫn sinh và chấm điểm mọi ứng viên; nó chỉ giảm số ứng viên
  kiểm tra đầy đủ. Ở kích thước 3–6 loài, chi phí chấm điểm có thể lớn hơn
  phần kiểm tra tiết kiệm được; xem số liệu thời gian thực tế trước khi kết luận.
- Thời gian phụ thuộc máy; số ứng viên, kết luận và recall là tất định.
- Kết luận chỉ đúng trong lớp mạng normal, nhất quán thời gian, tối đa một nút lai.
