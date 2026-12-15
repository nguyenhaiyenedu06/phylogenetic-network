# Cặp cây Heliconius cho benchmark

Hai cây i/ii dùng trong báo cáo (`tree_i.nwk`, `tree_ii.nwk`): xem [README.md](README.md).

Các cây ở đây là cây loài **đã công bố** của Thawornwattana và cs. (2022),
không phải dữ liệu giả. Nguồn: bảng bổ sung S6 và S7 trong
`data/raw/heliconius/supplement/tables.xlsx` (Zenodo 10.5281/zenodo.5941161),
được `scripts/download_heliconius.py` tải và kiểm tra checksum. Mỗi dòng là
cây MAP do tác giả ước lượng bằng BPP (mô hình MSC, phân tích A01) cho một
khối 100 locus (S6) hoặc 200 locus (S7), tóm tắt theo vùng mã hóa và nhiễm sắc thể.

Tạo lại (chỉ cần thư viện chuẩn và package của project):

```powershell
.\.venv\Scripts\python.exe scripts/download_heliconius.py --supplement-only
.\.venv\Scripts\python.exe scripts/prepare_heliconius_pairs.py
```

## Nhãn loài (bảng S1 của tài liệu bổ sung)

| Nhãn | Loài |
|---|---|
| Era | *H. erato demophoon* |
| Him | *H. himera* |
| Sia | *H. hecalesia formosus* |
| Tel | *H. telesiphe telesiphe* |
| Dem | *H. demeter* |
| Sar | *H. sara magdalena* |

Gốc: đỉnh ngoài cùng của chuỗi Newick trong bảng, tức gốc của cây loài BPP
(mô hình đồng hồ phân tử). Script không đổi gốc, không phân giải đa phân,
không sửa topology. Chỉ số cây 1–10 trong bảng tương ứng chỉ số i–x của
Hình 2 bài báo (chú thích bảng S5).

## Thống kê (`stats.json`)

- 132 dòng (S6) + 91 dòng (S7); 1682 cây ước lượng theo khối 100 locus và 854
  theo khối 200 locus; 25 vùng nhiễm sắc thể.
- 10 topology khác nhau, mọi cây có đúng 6 loài, chỉ một tập loài.
- 45 cặp topology khác nhau, cả 45 có cùng tập loài; khoảng cách
  Robinson–Foulds có gốc: 12 cặp = 2, 24 cặp = 4, 9 cặp = 6.

## Quy tắc chọn 10 cặp

1. Cặp đầu: cây i (đa số dữ liệu nhiễm sắc thể thường) và cây ii (đa số
   nhiễm sắc thể Z, chr 21), đúng cặp trong đề xuất.
2. Thêm dần cặp phủ nhiều topology chưa dùng nhất; sau đó ưu tiên khoảng
   cách RF ít xuất hiện nhất trong các cặp đã chọn; rồi hỗ trợ khối lớn hơn
   (số khối nhỏ hơn của hai cây); rồi RF lớn hơn.
3. Quy tắc không dùng kết quả tìm kiếm, nên không thiên về cặp có nghiệm.

Kết quả: 10 cặp phủ đủ 10 topology, RF = 2 (4 cặp), 4 (3 cặp), 6 (3 cặp).

## Tệp

- `tree_records.csv`: mọi dòng trích từ S6/S7 (vùng, nhiễm sắc thể, cây, số khối, xác suất hậu nghiệm).
- `trees.csv`: 10 topology với chỉ số Hình 2, số khối và nơi xuất hiện.
- `all_pairs.csv`: 45 cặp, khoảng cách RF, cột `selected`.
- `selected_pairs.csv`, `selected_pairs.json`: các cặp đã chọn và lý do (đầu vào của benchmark).
- `pairs/<mã cặp>/tree_1.nwk`, `tree_2.nwk`: Newick giữ nguyên chuỗi trong bảng.
- `stats.json`: thống kê và SHA-256 của tệp nguồn.

Đáp án cho các cặp này được xác định bằng Exhaustive Search hoàn tất trong
benchmark, không lấy từ Guided Search. Có hay không có mạng chỉ là kết luận
trong lớp mạng normal, nhất quán thời gian, tối đa một nút lai; không phải
bằng chứng trực tiếp về lai hóa sinh học.
