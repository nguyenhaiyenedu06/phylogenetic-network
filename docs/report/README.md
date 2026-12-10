# Báo cáo project MAT3390

- `outline.tex`: nguồn LaTeX UTF-8, giữ tên tệp từ bản khung ban đầu để tương thích các liên kết.
- `outline.pdf`: bản PDF cập nhật từ nguồn trên, có bìa, mục lục, 9 phần chính, tài liệu tham khảo và phụ lục.

## Nội dung cập nhật ngày 10/12/2026

Báo cáo đã có phần mô hình, hình mạng hợp lệ/phản ví dụ, cài đặt đọc cây,
kiểm tra mạng, trích cây, vét cạn cơ sở và loại nghiệm đẳng cấu. Kết quả
hiện tại là 103/103 kiểm thử, phục hồi mạng normal mẫu và ba nghiệm
general giống nhau khi đảo cặp cây hồi quy. Báo cáo có xử lý gốc giả,
quy ước đo bộ nhớ, phân tích số ứng viên và lệnh tái lập.
[Bản ghi mới](../../results/logs/tests_2026-12-10_exhaustive_fixed.json)
lưu đầu ra, revision nền 853e35f và SHA-256 của mã có bản sửa cục bộ;
không coi bản vá chưa commit là nội dung sẵn có của commit nền.
[Bản ghi 81 kiểm thử](../../results/logs/tests_2026-12-10.txt) giữ nguyên làm lịch sử trước pull.

Tìm kiếm vét cạn đã có cài đặt; chứng minh đầy đủ của bộ sinh còn cần
hoàn thiện. Guided search, mô phỏng ngẫu nhiên, benchmark và cặp Newick
Heliconius đã xác minh vẫn chưa có. Chưa có số liệu so sánh hai phương
pháp hay kết luận ứng dụng Heliconius. API chưa có timeout/`incomplete`;
`peak_memory_bytes=None` khi bên gọi đã bật `tracemalloc` không phải 0 byte.

Đây là bản cập nhật tiến độ để tiếp tục phát triển thành báo cáo cuối kỳ.
Nhóm cần điền thông tin giảng viên, họ tên, MSSV và đóng góp thực tế trên
bìa/trong phần phân công, đồng thời bổ sung kết quả khi có thuật toán và
thí nghiệm. Xem thêm [hướng dẫn toàn bộ project](../project_guide.vi.md).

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
