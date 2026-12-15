# Hai cây Heliconius dùng trong báo cáo

Hai tệp Newick ghi lại cây i và cây ii trong Hình 2 của Thawornwattana và cộng sự (2022). Gốc tách nhánh `(Dem,Sar)` khỏi bốn loài còn lại. Hai tệp giữ cùng sáu nhãn và cấu trúc phân nhánh trong hình. Phần mô tả kết quả trong bài xác nhận vị trí của `Sia` thay đổi giữa hai cây. [Bài báo](https://doi.org/10.1093/sysbio/syac009)

| Nhãn | Loài |
|---|---|
| `Dem` | *H. demeter* |
| `Sar` | *H. sara* |
| `Era` | *H. erato* |
| `Him` | *H. himera* |
| `Sia` | *H. hecalesia* |
| `Tel` | *H. telesiphe* |

Chạy từ thư mục gốc của kho mã:

```powershell
.\.venv\Scripts\python.exe -m phylo_network `
  data/processed/heliconius/tree_i.nwk data/processed/heliconius/tree_ii.nwk `
  --search exhaustive --class-mode normal
```

Kết quả là `found_h1`, với một nghiệm và 132 ứng viên trước lọc. Mạng nghiệm biểu diễn được hai cấu trúc đã chọn trong mô hình của đề tài.

## Cặp cây cho benchmark

Ngoài hai tệp trên, thư mục này chứa 10 cặp cây Heliconius dùng cho benchmark
(`pairs/<mã cặp>/tree_1.nwk`, `tree_2.nwk`, danh sách trong `selected_pairs.json`).
Các cây lấy nguyên văn từ bảng bổ sung S6/S7 (cây MAP của BPP theo khối locus),
do `scripts/prepare_heliconius_pairs.py` trích và chọn; cặp `hel-i-ii` có cùng
topology với `tree_i.nwk` và `tree_ii.nwk`. Nguồn, nhãn loài, thống kê và quy tắc
chọn cặp: xem [README.vi.md](README.vi.md).
