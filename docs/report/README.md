# Báo cáo project MAT3390

- `outline.tex`: nguồn LaTeX UTF-8, giữ tên tệp từ bản khung ban đầu để tương thích các liên kết.
- `outline.pdf`: bản PDF cập nhật từ nguồn trên, có bìa, mục lục, 9 phần chính, tài liệu tham khảo và phụ lục.

## Nội dung cập nhật ngày 14/12/2026

Báo cáo mô tả vét cạn và tìm kiếm có hướng dẫn, cách kiểm tra mạng,
trích cây hiển thị và loại nghiệm đẳng cấu. Lượt kiểm thử trên revision
`7ab6b2e` đạt **115/115** trường hợp.

- [Phép đo thử](../../results/tables/search_benchmark.csv) gồm ba cặp cây và ba kích thước chùm. Chùm nhỏ giảm số lượt kiểm tra đầy đủ, có thể bỏ sót nghiệm và chưa rút ngắn thời gian trong phép đo này.
- [Hai cây Heliconius và lệnh chạy lại](../../data/processed/heliconius/README.md) được lưu kèm nguồn. Vét cạn tìm được một mạng normal, nhất quán thời gian với một nút lai.
- [Bản ghi 103 kiểm thử](../../results/logs/tests_2026-12-10_exhaustive_fixed.json) và [bản ghi 81 kiểm thử](../../results/logs/tests_2026-12-10.txt) lưu các lượt chạy trước.

Báo cáo gồm Mở đầu, ba mục nội dung, Kết luận, tài liệu tham khảo và phụ lục.
Phân công của nhóm được lưu trong [hướng dẫn đề tài](../project_guide.vi.md#tien-do).

## Compile

Chạy từ thư mục gốc của repository với Tectonic:

```powershell
tectonic --outdir docs/report docs/report/outline.tex
```

Nếu đang dùng compiler đã tải cục bộ trong workspace:

```powershell
.\.tmp\tectonic\tectonic.exe --outdir docs/report docs/report/outline.tex
```

Hoặc dùng LuaLaTeX/XeLaTeX với bộ LaTeX hoạt động bình thường, chạy hai lần để cập nhật mục lục và tham chiếu:

```powershell
lualatex -interaction=nonstopmode -halt-on-error -output-directory=docs/report docs/report/outline.tex
lualatex -interaction=nonstopmode -halt-on-error -output-directory=docs/report docs/report/outline.tex
```

Tài liệu dùng Times New Roman, Arial và Consolas. Máy compile cần có các font này; nếu dùng Overleaf, hãy chọn LuaLaTeX hoặc XeLaTeX và thay bằng các font tương ứng có sẵn.
