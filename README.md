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
- [Bản PDF](docs/report/outline.pdf) - vét cạn, tìm kiếm có hướng dẫn, phép đo thử và trường hợp Heliconius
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
data/processed/     Newick đã chuẩn hóa (heliconius/: cặp cây cho benchmark)
data/simulated/     Dữ liệu mô phỏng, mạng nguồn và seed (benchmark/: 39 cặp)
docs/results/       Kết quả benchmark (tables/ do script sinh)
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
`incomplete`. Benchmark hai phương pháp trên 39 cặp Synthetic và 10 cặp cây
Heliconius đã công bố nằm ở [docs/results](docs/results/README.md).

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

## Tìm kiếm vét cạn và Guided Search

Chương trình hỗ trợ hai chiến lược tìm kiếm để tái dựng mạng phát sinh chủng loại (phylogenetic network) từ hai cây đầu vào: **Exhaustive Search** và **Guided Search**.

### 1. Exhaustive Search

Exhaustive Search duyệt không gian các mạng ứng viên theo phương pháp vét cạn để tìm mạng thỏa mãn các ràng buộc của bài toán.

Ví dụ, tái dựng mạng từ hai cây trong bộ dữ liệu mô phỏng:

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'

.\.venv\Scripts\python.exe -m phylo_network `
    "$caseDir/tree_1.nwk" `
    "$caseDir/tree_2.nwk" `
    --search exhaustive
```

Mặc định, chương trình sử dụng `class_mode="normal"`, tức là yêu cầu mạng ứng viên thỏa mãn tính normal và tính nhất quán thời gian.

### 2. Guided Search

Guided Search sử dụng heuristic để định hướng quá trình tìm kiếm, tập trung vào các ứng viên có tiềm năng thay vì duyệt toàn bộ không gian nghiệm.

Chạy với cấu hình mặc định:

```powershell
.\.venv\Scripts\python.exe -m phylo_network `
    "$caseDir/tree_1.nwk" `
    "$caseDir/tree_2.nwk" `
    --search guided
```

Có thể giới hạn số lượng ứng viên được giữ lại thông qua tham số `--beam-width`:

```powershell
.\.venv\Scripts\python.exe -m phylo_network `
    "$caseDir/tree_1.nwk" `
    "$caseDir/tree_2.nwk" `
    --search guided `
    --beam-width 1
```

**Lưu ý:** Guided Search có thể cắt bỏ các nhánh tìm kiếm chưa được mở rộng. Vì vậy, kết quả có trạng thái `incomplete` không đồng nghĩa với `no_solution`. Trạng thái này cũng không chứng minh nghiệm tìm được là tối ưu, kể cả khi chương trình đã tìm thấy một nghiệm hợp lệ.

### 3. Chế độ phân lớp mạng

Tham số `--class-mode` cho phép lựa chọn lớp mạng cần xét:

- `normal` (mặc định): Xét các mạng thỏa mãn tính normal và tính nhất quán thời gian.
- `general`: Xét lớp mạng nhị phân tổng quát, không áp dụng các ràng buộc normality và tính nhất quán thời gian.

Ví dụ:

```powershell
.\.venv\Scripts\python.exe -m phylo_network `
    "$caseDir/tree_1.nwk" `
    "$caseDir/tree_2.nwk" `
    --search exhaustive `
    --class-mode general
```

**Các ràng buộc khi sử dụng:**

- Chế độ tìm kiếm yêu cầu cung cấp đầy đủ hai tệp cây đầu vào.
- Không sử dụng đồng thời `--search` và `--network`.
- API Python chỉ chấp nhận hai giá trị `class_mode`: `"normal"` và `"general"`.

### 4. Thống kê quá trình tìm kiếm

Kết quả tìm kiếm có thể đi kèm `SearchStats`, cung cấp thông tin về hiệu năng thực thi, bao gồm:

- `runtime_sec`: Thời gian thực hiện tìm kiếm, tính từ sau bước kiểm tra đầu vào.
- `peak_memory_bytes`: Bộ nhớ cực đại được ghi nhận trong quá trình tìm kiếm (byte).

Cơ chế đo bộ nhớ sử dụng `tracemalloc`:

- Nếu chưa có phiên theo dõi bộ nhớ, hàm sẽ tự khởi tạo và kết thúc phiên đo.
- Nếu bên gọi đã bật `tracemalloc`, hàm giữ nguyên trạng thái theo dõi hiện tại và trả về `peak_memory_bytes=None`.

Trong trường hợp thứ hai, `None` có nghĩa là hàm không cung cấp số liệu bộ nhớ cực đại độc lập; không được diễn giải giá trị này là 0 byte. Bên gọi cần tự thực hiện phép đo nếu muốn thu thập thống kê bộ nhớ.

Truyền `trace_memory=False` để không bật `tracemalloc`: thời gian không bị
chậm do đo bộ nhớ và `peak_memory_bytes=None`. Vét cạn ghi
`candidates_examined` bằng số ứng viên sinh ra vì mọi ứng viên đều được kiểm tra đầy đủ.

### 5. Kiểm thử và giới hạn hiện tại

Các kiểm thử hồi quy được sử dụng để đối chiếu tính nhất quán của kết quả khi thay đổi thứ tự hai cây đầu vào. Phạm vi kiểm thử bao gồm cả các trường hợp mạng có vị trí lai ghép (reticulation) nằm phía trên gốc.

Tuy nhiên, các kiểm thử này chưa thay thế cho một chứng minh đầy đủ về tính bao quát của không gian mạng được bộ sinh tạo ra. Do đó, tính đầy đủ của phương pháp tìm kiếm vét cạn vẫn là một vấn đề cần được chứng minh riêng trước khi có thể xem đây là một kết quả lý thuyết đã được xác lập.

## Dữ liệu Heliconius

[Dữ liệu gốc và thông tin nguồn](data/raw/heliconius/README.vi.md) gồm bốn archive
đầu vào BPP/3s, README gốc và tài liệu bổ sung. Script tải từ bản công khai
Zenodo được Dryad liên kết, đối chiếu SHA-256 của các tệp gốc với Dryad,
và lưu manifest nguồn/checksum. Các archive lớn không được đưa vào Git.

```powershell
.\.venv\Scripts\python.exe scripts/download_heliconius.py                    # toàn bộ, ~306 MB
.\.venv\Scripts\python.exe scripts/download_heliconius.py --supplement-only  # chỉ tables.xlsx và SI PDF
```

Cây loài đã công bố nằm trong bảng bổ sung S6/S7 (`supplement/tables.xlsx`):
cây MAP do tác giả ước lượng bằng BPP cho từng khối 100/200 locus. Script
sau trích các cây đó (không sửa topology, không đổi gốc), thống kê và chọn
10 cặp có topology đa dạng, bắt đầu từ cặp tree i/ii của đề xuất:

```powershell
.\.venv\Scripts\python.exe scripts/prepare_heliconius_pairs.py
```

Kết quả ở [data/processed/heliconius](data/processed/heliconius/README.vi.md):
10 topology, 6 loài, 45 cặp cùng tập loài; danh sách cặp đã chọn trong
`selected_pairs.json` để tái lập thực nghiệm.

## Benchmark

```powershell
.\.venv\Scripts\python.exe scripts/generate_synthetic_benchmark.py  # 39 cặp có seed, ca âm xác nhận bằng vét cạn
.\.venv\Scripts\python.exe scripts/prepare_heliconius_pairs.py
.\.venv\Scripts\python.exe scripts/benchmark_search.py              # ghi docs/results/tables/
```

So sánh Exhaustive Search với Guided Search (beam width 1, 8, 16, 64, 128),
3 lần mỗi cấu hình, phân biệt có nghiệm / chứng minh không nghiệm / chưa
kết luận. Định nghĩa cột và cách đo: [docs/results/README.md](docs/results/README.md);
bảng số liệu: [docs/results/tables/summary.md](docs/results/tables/summary.md).

## Xuất lại bản Word

Script `scripts/build_proposal.py` dùng thư viện `python-docx` để xuất Word từ Markdown:

```powershell
python scripts/build_proposal.py
```

Sau khi xuất, kiểm tra lại ngắt trang và bảng trước khi nộp.
