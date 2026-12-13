# phylogenetic-network
Project MAT3390 – Nhập môn Tin sinh học. Tái dựng mạng phát sinh chủng loài normal, nhất quán thời gian với tối đa một nút lai từ hai cây nhị phân có gốc trên cùng tập loài.

**Bắt đầu tại [hướng dẫn toàn bộ project](docs/project_guide.vi.md):** bài toán,
quy trình mô phỏng → tái dựng → kiểm chứng → benchmark → Heliconius,
các lệnh hiện có, tiến độ và tiêu chí hoàn thành từng bước.

## Proposal

- [Bản Markdown](docs/proposal/proposal.md)
- [Bản Word](docs/proposal/proposal.docx)

## Báo cáo project

- [Mã nguồn LaTeX](docs/report/outline.tex) — bản cập nhật tiến độ ngày 10/12/2026
- [Bản PDF](docs/report/outline.pdf) — có vét cạn cơ sở, 103 kiểm thử; benchmark và chứng minh đầy đủ còn cần hoàn thiện
- [Hướng dẫn compile](docs/report/README.md)

## Đặc tả mô hình

[Đặc tả mô hình](docs/theory/model_specification.vi.md) định nghĩa đầu vào,
bậc các đỉnh, normality, nhất quán thời gian, quy trình trích displayed trees
và ý nghĩa của nghiệm tối ưu hoặc kết quả không tìm thấy nghiệm.

## Tài liệu tiếng Việt

| Tài liệu | Bản tiếng Việt | Bản tiếng Anh |
|---|---|---|
| Hướng dẫn toàn bộ project | [Tiếng Việt](docs/project_guide.vi.md) | Chưa có |
| Đặc tả mô hình | [Tiếng Việt](docs/theory/model_specification.vi.md) | [English](docs/theory/model_specification.md) |
| Hướng dẫn kiểm tra mạng và trích cây | [Tiếng Việt](docs/theory/network_implementation.vi.md) | [English](docs/theory/network_implementation.md) |
| Ví dụ mô phỏng ba loài | [Tiếng Việt](data/simulated/one_reticulation_3taxa/README.vi.md) | [English](data/simulated/one_reticulation_3taxa/README.md) |
| Nguồn dữ liệu Heliconius | [Tiếng Việt](data/raw/heliconius/README.vi.md) | [English](data/raw/heliconius/README.md) |
| Các mẫu mạng kiểm thử | [Tiếng Việt](tests/fixtures/networks/README.vi.md) | [English](tests/fixtures/networks/README.md) |
| Mô tả dữ liệu gốc của tác giả | [Bản dịch](data/raw/heliconius/README.source.vi.md) | [Bản gốc](data/raw/heliconius/README.txt) |

Các bản dịch giữ nguyên API, lệnh chạy, biểu thức toán học và ví dụ Newick.
Tệp README gốc của tác giả được giữ nguyên để bảo toàn dữ liệu tải về.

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

Hiện dự án có bộ đọc Newick, so sánh topology, kiểm tra mạng và trích displayed trees.
Đã có tìm kiếm vét cạn cơ sở và tìm kiếm theo cấu trúc heuristic cho tối đa một
nút lai. Guided search có thể không duyệt đủ ứng viên và trả trạng thái
`incomplete`; benchmark tổng thể chưa được triển khai.

## Cài đặt và chạy thử (PowerShell)

Yêu cầu Python 3.11 trở lên; đã kiểm thử với Python 3.14.8. Chạy từ thư mục gốc:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m pytest
```

Không cần kích hoạt môi trường ảo. Biopython đọc Newick, NetworkX xử lý đồ thị;
pytest dùng để kiểm thử.
Xem [tài liệu Bio.Phylo](https://biopython.org/wiki/Phylo).

So sánh hai cây có cùng topology nhưng khác thứ tự nhánh, độ dài nhánh và nhãn hỗ trợ:

```powershell
.\.venv\Scripts\python.exe -m phylo_network tests/fixtures/tree_a.nwk tests/fixtures/tree_a_reordered.nwk
```

Kết quả thông báo cùng topology, nghiệm tối ưu có `h = 0`. Thử hai topology khác nhau:

```powershell
.\.venv\Scripts\python.exe -m phylo_network tests/fixtures/tree_a.nwk tests/fixtures/tree_b.nwk
```

Chương trình kiểm tra mỗi tệp có đúng một cây Newick kết thúc bằng `;`, có ít nhất hai lá,
nhãn lá không rỗng và không trùng, mỗi đỉnh trong (kể cả gốc) có đúng hai con,
và hai cây có cùng tập nhãn lá. Không tự cắt lá hoặc phân giải đa phân.
Đỉnh ngoài cùng trong Newick được xem là gốc do người dùng cung cấp; chương trình không
suy luận gốc sinh học. Từ chối cây có đánh dấu `[&U]` (unrooted).
So sánh bảo toàn gốc và nhãn lá, bỏ qua thứ tự nhánh, độ dài nhánh và nhãn đỉnh trong.
Hai cây khác topology chưa đủ để kết luận có hay không có mạng một nút lai.

Gọi từ Python sau khi cài đặt:

```python
from phylo_network.io import parse_newick, canonical_topology, same_topology

first = parse_newick("(A,(B,C));")
second = parse_newick("((C,B),A);")
print(canonical_topology(first))  # ('A',('B','C'));
print(same_topology(first, second))  # True
```

## Dữ liệu mô phỏng đầu tiên

Ví dụ [one_reticulation_3taxa](data/simulated/one_reticulation_3taxa/README.vi.md)
gồm một mạng nguồn normal, nhất quán thời gian, một nút lai và hai cây Newick
`((A,C),B);`, `(A,(B,C));`. Đây là dữ liệu nhân tạo có đáp án biết trước:
số nút lai tối thiểu bằng 1. Các nhãn A, B, C không đại diện cho dữ liệu Heliconius.

```powershell
.\.venv\Scripts\python.exe scripts/generate_demo_data.py
.\.venv\Scripts\python.exe -m phylo_network data/simulated/one_reticulation_3taxa/tree_1.nwk data/simulated/one_reticulation_3taxa/tree_2.nwk
```

Script tạo lại hai cây từ mạng nguồn và ghi `network.json` chứa cấu hình,
phép gán thời gian, lựa chọn cạnh và đáp án. Đây là ví dụ cố định, không dùng ngẫu nhiên.
CLI cũng có thể kiểm tra mạng nguồn và trích displayed trees:

```powershell
.\.venv\Scripts\python.exe -m phylo_network --network data/simulated/one_reticulation_3taxa/network.json
```

Để xác nhận mạng biểu diễn cả hai cây đầu vào:

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --network "$caseDir/network.json"
```

Mạng phải qua kiểm tra cấu trúc, normality và nhất quán thời gian.
Kết quả gồm phép gán thời gian, các topology khác nhau và lựa chọn cạnh sinh
ra từng cây. Xem [hướng dẫn triển khai](docs/theory/network_implementation.vi.md)
để biết API, cách kiểm thử và giới hạn của bộ kiểm tra mạng.

## Tìm kiếm vét cạn

Tái dựng từ hai cây, mặc định yêu cầu normal và nhất quán thời gian:

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --search exhaustive
```

Chạy Guided Search heuristic với giới hạn candidate:

```powershell
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --search guided
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --search guided --beam-width 1
```

Guided Search có thể cắt nhánh và trả `incomplete`, kể cả khi đã tìm được
nghiệm. Không diễn giải `incomplete` là `no_solution` hay chứng minh tính tối ưu.

Thêm `--class-mode general` để xét lớp mạng nhị phân tổng quát, không áp
dụng normality hoặc nhất quán thời gian. Không dùng `--search` đồng thời
với `--network`; tìm kiếm luôn cần đủ hai tệp cây. API Python chỉ chấp
nhận `class_mode="normal"` hoặc `class_mode="general"`.

Trong `SearchStats`, `runtime_sec` đo phần tìm kiếm sau kiểm tra đầu vào.
Hàm tự bật/tắt `tracemalloc` khi chưa có phiên đo. Nếu bên gọi đã bật
theo dõi bộ nhớ, hàm giữ nguyên phiên đó và trả `peak_memory_bytes=None`;
bên gọi cần dùng phép đo của mình, không diễn giải `None` là 0 byte.

Các kiểm thử hồi quy đối chiếu nghiệm khi đổi thứ tự hai cây, bao gồm mạng
có vị trí phía trên gốc. Chứng minh đầy đủ phạm vi bộ sinh vẫn là yêu cầu
riêng trước khi trình bày phương pháp cơ sở như một kết quả lý thuyết đã chứng minh.

## Dữ liệu Heliconius

[Dữ liệu gốc và thông tin nguồn](data/raw/heliconius/README.vi.md) gồm bốn archive
đầu vào BPP/3s, README gốc và tài liệu bổ sung. Script tải từ bản công khai
Zenodo được Dryad liên kết, đối chiếu SHA-256 của các tệp gốc với Dryad,
và lưu manifest nguồn/checksum. Các archive lớn không được đưa vào Git.

```powershell
.\.venv\Scripts\python.exe scripts/download_heliconius.py
```

Đây là dữ liệu gốc của nghiên cứu; cặp Newick tree i/ii cho chương trình
cần được trích và kiểm chứng riêng trước khi lưu vào `data/processed/`.

## Xuất lại bản Word

Script `scripts/build_proposal.py` dùng thư viện `python-docx` để xuất Word từ Markdown:

```powershell
python scripts/build_proposal.py
```

Sau khi xuất, kiểm tra lại ngắt trang và bảng trước khi nộp.
