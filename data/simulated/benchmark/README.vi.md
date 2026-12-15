# Bộ dữ liệu Synthetic cho benchmark

Tiếng Việt | [English](README.md)

Dữ liệu nhân tạo có seed, dùng để so sánh Exhaustive Search và Guided Search.
Nhãn A–F chỉ là nhãn giữ chỗ, **không** đại diện cho loài Heliconius.

Tạo lại (ghi đè các thư mục `syn-*`, `manifest.json`, `cases.csv`; giữ README):

```powershell
.\.venv\Scripts\python.exe scripts/generate_synthetic_benchmark.py
```

## Thành phần

| Số loài | Nhóm | Ca có nghiệm | Ca âm SPR-1 | Ca âm ngẫu nhiên |
|---:|---|---:|---:|---:|
| 3 | 3–4 taxa | 3 | 0 | 0 |
| 4 | 3–4 taxa | 6 | 3 | 3 |
| 5 | 5–6 taxa | 6 | 3 | 3 |
| 6 | 5–6 taxa | 6 | 3 | 3 |

Tổng 39 cặp: 21 có nghiệm, 18 không có nghiệm. Với 3 loài không tồn tại ca âm:
mọi cặp hai cây 3 loài khác nhau đều có mạng normal một nút lai (chỉ có 3
cặp không thứ tự, cả 3 đều có trong bộ dữ liệu).

## Cách sinh

- **Ca có nghiệm (`pos`)**: sinh cây ngẫu nhiên đều theo topology, thêm một
  cạnh lai (đỉnh cho `u` trên một cạnh cây hoặc trên cạnh phía trên gốc, nút
  lai `h` trên cạnh cây khác), giữ mạng chỉ khi `validate_network` chấp nhận
  (normal, nhất quán thời gian, một nút lai) và mạng cho đúng hai cây khác nhau.
  Hai cây đó là đầu vào. Mạng nguồn lưu trong `case.json` là đáp án; script
  yêu cầu Exhaustive Search hoàn tất tìm lại đúng mạng này (đến đẳng cấu).
  Bộ sinh này viết riêng, không dùng bộ sinh ứng viên của thuật toán tìm kiếm.
- **Ca âm SPR-1 (`neg-spr1`)**: cây thứ hai = cây thứ nhất sau một phép
  prune-and-regraft có gốc. Hai cây gần nhau, có mạng nhị phân tổng quát
  một nút lai nhưng không có mạng normal nhất quán thời gian.
- **Ca âm ngẫu nhiên (`neg-rand`)**: hai cây ngẫu nhiên độc lập.
- Ca âm **chỉ** được nhận khi Exhaustive Search (lớp normal) chạy hoàn tất
  và trả `no_solution`. Kết quả Guided Search không bao giờ dùng để gán nhãn âm.
  `verification.general_class_status` ghi thêm kết quả vét cạn ở lớp tổng quát.

## Tệp

- `manifest.json`: seed gốc (`master_seed`), kế hoạch, revision mã nguồn và
  toàn bộ ca (cây, seed riêng `case_seed`, mạng nguồn, kết quả kiểm chứng).
- `cases.csv`: bảng tóm tắt các ca.
- `syn-<n>t-<loại>-<k>/tree_1.nwk`, `tree_2.nwk`, `case.json`: từng ca, chạy
  được trực tiếp bằng CLI `python -m phylo_network tree_1.nwk tree_2.nwk --search exhaustive`.

Mỗi ca tái lập được từ `case_seed` qua `make_positive`/`make_negative` trong script.
