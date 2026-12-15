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
