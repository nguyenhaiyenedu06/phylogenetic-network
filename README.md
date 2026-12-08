# phylogenetic-network
Project MAT3390 – Nhập môn Tin sinh học. Tái dựng mạng phát sinh chủng loài normal, nhất quán thời gian với tối đa một nút lai từ hai cây nhị phân có gốc trên cùng tập loài.

## Proposal

- [Bản Markdown](docs/proposal/proposal.md)
- [Bản Word](docs/proposal/proposal.docx)

## Outline báo cáo

- [Mã nguồn LaTeX](docs/report/outline.tex)
- [Bản PDF](docs/report/outline.pdf)
- [Hướng dẫn compile](docs/report/README.md)

Với hai cây khác nhau, nghiệm normal một nút lai, nếu tồn tại, là duy nhất đến đẳng cấu bảo toàn nhãn lá. Khảo sát nhiều nghiệm dành cho lớp mạng tổng quát. Không tìm thấy nghiệm chỉ có ý nghĩa trong phạm vi mô hình đang xét.

## Cấu trúc thư mục

```text
docs/proposal/       Proposal
docs/theory/         Lý thuyết, chứng minh và giả mã
docs/report/         Báo cáo cuối kỳ
data/raw/heliconius/ Dữ liệu gốc và thông tin nguồn
data/processed/     Newick đã chuẩn hóa
data/simulated/     Dữ liệu mô phỏng, mạng nguồn và seed
src/phylo_network/  Các module Python
tests/fixtures/     Ví dụ nhỏ đã kiểm chứng đáp án
notebooks/          Demo và phân tích
scripts/            Tạo dữ liệu, chạy thí nghiệm, xuất tài liệu
results/tables/     Bảng số liệu
results/figures/    Hình và biểu đồ
results/logs/       Nhật ký chạy và cấu hình
slides/             Slide thuyết trình
```

Giữ nguyên dữ liệu trong `data/raw/`; lưu dữ liệu đã xử lý ở `data/processed/`. Mỗi bộ dữ liệu cần ghi nguồn và cách xử lý. Kết quả thực nghiệm cần kèm seed, cấu hình và phiên bản mã nguồn. Notebook gọi module trong `src/` để tránh sao chép thuật toán.

Hiện dự án có proposal và khung thư mục; các thuật toán chưa được cài đặt. Khi bắt đầu lập trình, bổ sung quản lý phụ thuộc và hướng dẫn chạy thử.

## Xuất lại bản Word

Script `scripts/build_proposal.py` dùng thư viện `python-docx` để xuất Word từ Markdown:

```powershell
python scripts/build_proposal.py
```

Sau khi xuất, kiểm tra lại ngắt trang và bảng trước khi nộp.
