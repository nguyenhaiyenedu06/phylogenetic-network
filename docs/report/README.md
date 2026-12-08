# Outline báo cáo MAT3390

- `outline.tex`: mã nguồn UTF-8, có trang bìa, mục lục, 9 phần chính, tài liệu tham khảo và phụ lục.
- `outline.pdf`: bản đã compile từ mã nguồn trên.

Các đoạn “Nội dung cần hoàn thiện” là hướng dẫn viết báo cáo. Thay chúng bằng nội dung đã thực hiện và kết quả đã kiểm chứng trước khi nộp. Bổ sung thông tin nhóm trên trang bìa.

## Compile

Chạy từ thư mục gốc của repository với Tectonic:

```powershell
tectonic --outdir docs/report docs/report/outline.tex
```

Hoặc dùng LuaLaTeX/XeLaTeX với bộ LaTeX hoạt động bình thường, chạy hai lần để cập nhật mục lục và tham chiếu:

```powershell
lualatex -interaction=nonstopmode -halt-on-error -output-directory=docs/report docs/report/outline.tex
lualatex -interaction=nonstopmode -halt-on-error -output-directory=docs/report docs/report/outline.tex
```

Tài liệu dùng Times New Roman, Arial và Consolas. Máy compile cần có các font này; nếu dùng Overleaf, hãy chọn LuaLaTeX hoặc XeLaTeX và thay bằng các font tương ứng có sẵn.
