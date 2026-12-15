# Hướng dẫn thực hiện toàn bộ project phylogenetic-network

Cập nhật ngày 10/12/2026. Dành cho nhóm project MAT3390 – Nhập môn Tin sinh học.

Tài liệu giải thích bài toán, thứ tự thực hiện, cách dùng phần mềm hiện có,
cách chuẩn bị dữ liệu và những việc còn phải làm để hoàn thành project.
Các lệnh thực thi bên dưới dùng PowerShell và chạy từ thư mục gốc repository.

Ba trạng thái được dùng xuyên suốt:

- **Đã có:** có mã nguồn hoặc tài liệu trong repository và đã được kiểm tra.
- **Dự kiến:** phương pháp, định dạng hoặc sản phẩm sẽ triển khai; chưa có lệnh chạy tương ứng.
- **Cần xác minh:** thông tin hoặc kết quả chưa đủ căn cứ để dùng làm bằng chứng.

Để bắt đầu ngay, làm theo Mục 4 rồi chạy ví dụ ở Mục 6. Việc lập trình tiếp
theo là kiểm chứng phạm vi bộ sinh vét cạn ở Mục 7 và mở rộng mô phỏng.
Đã có bản vét cạn cơ sở với các bản sửa hồi quy; chưa cần chạy lại phân tích trình tự của
nghiên cứu Heliconius để phát triển thuật toán tái dựng.

## Mục lục

1. [Tổng quan project](#tong-quan)
2. [Các khái niệm cần biết](#khai-niem)
3. [Quy trình tổng thể](#quy-trinh)
4. [Cấu trúc repository và cài đặt](#cai-dat)
5. [Chuẩn bị dữ liệu](#du-lieu)
6. [Các thành phần đã triển khai](#trien-khai)
7. [Tái dựng bằng tìm kiếm vét cạn](#vet-can)
8. [Tái dựng theo cấu trúc chung](#cau-truc-chung)
9. [Kiểm tra tính đúng đắn](#kiem-thu)
10. [Thí nghiệm và benchmark](#benchmark)
11. [Trường hợp ứng dụng Heliconius](#heliconius)
12. [Báo cáo, demo và thuyết trình](#bao-cao)
13. [Tiến độ, mốc hoàn thành và phân công](#tien-do)
14. [Phụ lục](#phu-luc)

<a id="tong-quan"></a>

## 1. Tổng quan project

### 1.1. Bài toán cần giải

Đầu vào là hai cây nhị phân có gốc T1 và T2 trên cùng tập loài X. Cần tìm
một mạng nhị phân có gốc N, có tính chất normal, nhất quán thời gian và
biểu diễn cả hai cây, với số nút lai h(N) nhỏ nhất trong {0, 1}.

“Tái dựng” ở đây là tìm mạng từ hai cây đã có. Project không suy luận cây
từ DNA, không ước lượng độ dài nhánh và không tìm mạng có từ hai nút lai
trở lên. Khi có nhiều ứng viên, loại các mạng đẳng cấu bảo toàn gốc và nhãn lá.

| Đầu vào/kết quả | Nội dung |
|---|---|
| Đầu vào | Hai tệp Newick hợp lệ, cùng tập nhãn lá |
| Nghiệm h = 0 | Hai cây cùng topology có gốc; chính cây đó là nghiệm |
| Nghiệm h = 1 | Mạng hợp lệ biểu diễn cả hai cây khác nhau |
| Không có nghiệm trong mô hình | Tìm kiếm đầy đủ đã loại mọi khả năng trong lớp đang xét |
| Chưa hoàn tất | Hết thời gian/tài nguyên hoặc chỉ tìm bằng heuristic; chưa kết luận được |

CLI hiện so sánh hai cây, kiểm tra một mạng được cung cấp hoặc tái dựng
bằng `--search exhaustive`. Bộ tìm kiếm cơ sở có hai chế độ `normal` và
`general`; tính đầy đủ của phạm vi bộ sinh vẫn cần lập luận riêng.

### 1.2. Mục đích nghiên cứu

Theo [đề xuất project](proposal/proposal.md), nhóm cần trả lời:

- Làm thế nào tìm hoặc xác nhận không tồn tại nghiệm trong mô hình?
- Khai thác cấu trúc chung giảm bao nhiêu ứng viên và thời gian so với vét cạn?
- Kết quả có phù hợp với tính duy nhất của nghiệm normal trong phạm vi xét không?
- Hai topology Heliconius được chọn có cùng được biểu diễn trong mô hình một nút lai không?

Đóng góp của project là quy trình cài đặt, kiểm chứng và thực nghiệm có thể
tái lập trong phạm vi môn học. Không mặc định thuật toán là kết quả mới.

### 1.3. Cách hiểu kết luận

Một mạng phù hợp giải thích được sự khác biệt của hai topology theo các
ràng buộc toán học đã chọn. Kết quả đó không tự chứng minh đã có lai hóa
trong tự nhiên. Ngược lại, không có nghiệm trong lớp normal, nhất quán
thời gian với h <= 1 không có nghĩa là không tồn tại lịch sử tiến hóa khác.

<a id="khai-niem"></a>

## 2. Các khái niệm cần biết

### 2.1. Cây có gốc và Newick

Gốc biểu thị điểm xuất phát của quan hệ tổ tiên–hậu duệ. Trong cây nhị phân,
mỗi đỉnh trong có đúng hai con. Newick biểu diễn quan hệ này bằng ngoặc:

```text
((A,C),B);
```

A và C tạo thành một nhánh đơn ngành; B nằm ở nhánh còn lại từ gốc.
`(B,(C,A));` có cùng topology. Thứ tự viết các nhánh không đổi quan hệ.
Độ dài nhánh và nhãn hỗ trợ được bỏ qua khi so sánh topology trong project.

### 2.2. Mạng và nút lai

Mạng có hướng cho phép một nút lai nhận hai cạnh vào. Các đỉnh hợp lệ:

| Loại đỉnh | Bậc vào | Bậc ra |
|---|---:|---:|
| Gốc | 0 | 2 |
| Đỉnh cây bên trong | 1 | 2 |
| Đỉnh lai | 2 | 1 |
| Lá | 1 | 0 |

Mạng phải không có chu trình, khuyên hoặc cạnh lặp; mọi đỉnh đi tới được
từ gốc. Nhãn lá không rỗng, không trùng và khớp đúng tập loài đầu vào.

### 2.3. Normality và nhất quán thời gian

Mạng normal thỏa cả hai điều kiện:

- **Tree-child:** mỗi đỉnh không phải lá có ít nhất một con có bậc vào 1.
- **Không có shortcut:** bỏ một cạnh (u,v) thì không còn đường đi khác từ u đến v.

Thời gian phải bằng nhau trên cạnh đi vào đỉnh lai và tăng nghiêm ngặt
trên mọi cạnh khác. Hai cha và nút lai vì vậy cùng thời điểm. Đây là thứ
tự tương đối, không phải niên đại hay đồng hồ phân tử; các lá không bắt
buộc cùng thời điểm. Xem [đặc tả](theory/model_specification.vi.md) để biết
định nghĩa chính xác và cách gộp các lớp cùng thời gian.

### 2.4. Cây được biểu diễn và ví dụ xuyên suốt

Chọn đúng một cạnh vào tại mỗi nút lai, bỏ phần không dẫn đến lá mang
nhãn, rút gọn các đỉnh có bậc vào và bậc ra đều bằng 1, rồi làm gọn gốc
nếu chỉ còn một con. Kết quả là một cây được mạng biểu diễn (displayed tree).

```mermaid
flowchart TD
    r((r)) --> u((u))
    r --> v((v))
    u --> A[A]
    v --> B[B]
    u --> h{h}
    v --> h
    h --> C[C]
```

Trong ví dụ này:

| Lựa chọn cạnh | Cây thu được |
|---|---|
| Giữ u->h, bỏ v->h | `((A,C),B);` |
| Giữ v->h, bỏ u->h | `(A,(B,C));` |

Phép gán r=0, u=v=h=1, A=B=C=2 chứng nhận nhất quán thời gian.
Hai cây khác nhau nên không thể dùng h=0; mạng trên cung cấp nghiệm h=1.
Ví dụ được giải thích trong [tài liệu dữ liệu mô phỏng](../data/simulated/one_reticulation_3taxa/README.vi.md).

<a id="quy-trinh"></a>

## 3. Quy trình tổng thể

```mermaid
flowchart TD
    M[Chốt mô hình và kiểm tra đầu vào] --> S[Tạo mạng mô phỏng hợp lệ]
    S --> T[Trích cặp cây và lưu mạng nguồn]
    T --> E[Tái dựng bằng vét cạn]
    E --> V[Kiểm tra nghiệm và đối chiếu đáp án]
    V --> G[Tìm kiếm theo cấu trúc chung]
    G --> B[Benchmark trên cùng bộ dữ liệu]
    H[Trích và xác minh cặp cây Heliconius] --> A[Chạy trường hợp ứng dụng]
    V --> A
    B --> R[Báo cáo, demo và slide]
    A --> R
```

Mô phỏng trước giúp kiểm tra thuật toán với đáp án biết trước. Heliconius
là trường hợp ứng dụng sinh học; thường không có một mạng nguồn đã biết
để chấm kết quả như dữ liệu mô phỏng. Có thể chuẩn bị cặp cây Heliconius
song song với việc lập trình, nhưng chưa dùng chúng thay cho kiểm thử đúng đắn.

Thứ tự thực hiện ưu tiên: kiểm tra mô hình và ví dụ nhỏ → vét cạn có thể
kiểm chứng → tìm kiếm theo cấu trúc → mở rộng thí nghiệm → hoàn thiện báo cáo.

<a id="cai-dat"></a>

## 4. Cấu trúc repository và cài đặt

### 4.1. Nơi lưu từng sản phẩm

| Thư mục/tệp | Mục đích và trạng thái hiện tại |
|---|---|
| `README.md` | Điểm vào, cài đặt và liên kết tài liệu |
| `docs/proposal/` | Đề xuất bằng Markdown và Word |
| `docs/theory/` | Đặc tả mô hình và hướng dẫn triển khai song ngữ |
| `docs/report/` | Báo cáo tiến độ LaTeX/PDF; có kết quả tái dựng nhỏ, chưa có benchmark đầy đủ |
| `src/phylo_network/` | Các module dùng chung đã cài đặt |
| `tests/` | Kiểm thử tự động và các mẫu nhỏ |
| `data/raw/heliconius/` | Dữ liệu gốc, tài liệu nguồn và manifest tải |
| `data/processed/` | Nơi dự kiến lưu cặp Newick Heliconius đã xử lý; hiện chưa có cặp đã xác minh |
| `data/simulated/` | Hiện có một ví dụ cố định ba loài |
| `scripts/` | Sinh lại ví dụ, tải dữ liệu, xuất proposal |
| `notebooks/` | Chưa có notebook demo |
| `results/tables/`, `results/figures/`, `results/logs/` | Chưa có kết quả benchmark |
| `slides/` | Chưa có bộ slide |

### 4.2. Cài đặt môi trường

Yêu cầu Python 3.11 trở lên. Môi trường đã dùng cho project là Python 3.14.8.
Các phiên bản trong `pyproject.toml`: Biopython 1.88, NetworkX 3.6.1,
pytest 9.2.0 khi cài nhóm phụ thuộc `dev`.

```powershell
python --version
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m pytest -q
```

Không cần kích hoạt môi trường ảo vì lệnh gọi trực tiếp Python trong `.venv`.
Biopython xử lý cây, NetworkX xử lý đồ thị, pytest chạy kiểm thử. Việc cài
gói cần Internet. Script xuất Word dùng `python-docx`, là phụ thuộc riêng
của quy trình xuất proposal, không thuộc bộ phụ thuộc thuật toán hiện tại.

### 4.3. Thói quen làm việc

Giữ dữ liệu gốc bất biến; chỉ xử lý trên bản sao và ghi kết quả ở nơi phù hợp.
Notebook gọi module trong `src/`, không chép một phiên bản thuật toán khác.
Trước khi chia sẻ thay đổi, chạy kiểm thử liên quan và kiểm tra chênh lệch Git.
Không đưa `.venv`, bộ nhớ đệm hay archive lớn vào Git; các tệp tải lớn
có thể lấy lại bằng script và manifest đã lưu.

<a id="du-lieu"></a>

## 5. Chuẩn bị dữ liệu

### 5.1. Ba loại dữ liệu có vai trò khác nhau

| Loại | Dùng để làm gì? | Có đáp án biết trước không? |
|---|---|---|
| Mẫu kiểm thử thủ công | Kiểm tra một hành vi hoặc lỗi cụ thể | Có, được xác định cho từng mẫu |
| Mô phỏng từ mạng nguồn | Đánh giá tái dựng, sau đó tăng kích thước và đo hiệu năng | Có mạng nguồn; vẫn phải xác định đúng mục tiêu tối ưu |
| Hai cây Heliconius từ công bố | Đánh giá khả năng áp dụng mô hình cho một trường hợp thực tế | Không mặc định biết mạng tiến hóa thật |

### 5.2. Ví dụ cố định hiện có

Đã có `data/simulated/one_reticulation_3taxa/`, gồm mạng nguồn JSON và hai
tệp Newick. Tạo lại bằng:

```powershell
.\.venv\Scripts\python.exe scripts/generate_demo_data.py
```

Script ghi lại ba tệp được sinh với nội dung cố định. `random_seed` là
`null` vì không dùng ngẫu nhiên. Đây chưa phải bộ sinh mô phỏng ngẫu nhiên.

### 5.3. Mô phỏng lớn hơn — dự kiến

**Cập nhật 15/12/2026:** đã có bộ 39 cặp có seed cho 3–6 loài
(`scripts/generate_synthetic_benchmark.py`, xem
[data/simulated/benchmark](../data/simulated/benchmark/README.vi.md)): ca có
nghiệm sinh từ mạng nguồn, ca âm chỉ nhận khi vét cạn hoàn tất trả
`no_solution`. Kích thước 8–12 loài vẫn là kế hoạch.

Sinh mạng trước rồi mới trích cây, thay vì lấy hai cây ngẫu nhiên độc lập
và mặc định chúng luôn có nghiệm một nút lai. Quy trình cần triển khai:

1. Chọn số loài, nhãn loài, loại trường hợp và seed.
2. Sinh một mạng ứng viên theo quy tắc đã ghi rõ.
3. Kiểm tra cấu trúc, normality và thời gian bằng các module hiện có.
4. Trích các topology khác nhau; kiểm tra chúng đúng tập loài và đúng số
   trường hợp mong muốn. Trường hợp normal h=1 cần hai topology khác nhau.
5. Lưu mạng, chứng nhận thời gian, cặp cây, seed và cấu hình sinh.
6. Đối chiếu thuật toán tái dựng với đáp án thích hợp.

Theo đề xuất, mục tiêu thử 4, 5, 6, 8, 10 và 12 loài, ít nhất 20 cặp mỗi
kích thước nếu tài nguyên cho phép. Đây là kế hoạch, chưa phải dữ liệu đã có.
Ghi cả số lần sinh thất bại và quy tắc chọn mẫu; một họ mạng dễ sinh có
thể không đại diện cho mọi topology. Tăng kích thước sau khi các trường
hợp nhỏ đã được kiểm tra.

Với mạng nguồn normal một nút lai sinh hai cây khác nhau, so sánh mạng
tái dựng với mạng nguồn đến đẳng cấu. Trong lớp mạng tổng quát dùng làm
đối chứng, không mặc định mạng nguồn là nghiệm tối ưu hoặc duy nhất.

Để có trường hợp âm “không có nghiệm”, cần xác nhận bằng liệt kê đầy đủ
trên dữ liệu nhỏ hoặc lập luận đã kiểm chứng. Không gán nhãn âm chỉ vì
mạng bị bộ kiểm tra loại hoặc một lần tìm kiếm thất bại.

### 5.4. Thông tin phải lưu cho mỗi trường hợp — dự kiến

Tối thiểu gồm mã trường hợp, số loài, tập nhãn, loại trường hợp, cách sinh,
seed, phiên bản bộ sinh, cấu hình, mạng nguồn khi có, chứng nhận thời gian,
các cây đầu vào và căn cứ của đáp án mong đợi. Với dữ liệu không ngẫu nhiên,
ghi rõ phương pháp dựng thay vì tự đặt một seed không được sử dụng.

Không đặt nhãn “không có nghiệm” hoặc “tối ưu h=1” chỉ dựa vào tên tệp.
Đáp án phải có chứng cứ gắn với trường hợp dữ liệu.

### 5.5. Dữ liệu Heliconius đã tải

Đã tải bốn archive đầu vào BPP/3s, README gốc, PDF bổ sung và workbook
bổ sung: bảy tệp, tổng 305.675.130 byte. Xem
[nguồn và checksum](../data/raw/heliconius/README.vi.md).

```powershell
.\.venv\Scripts\python.exe scripts/download_heliconius.py
```

Script đối chiếu kích thước và checksum, bỏ qua tệp đã xác minh, từ chối
ghi đè tệp hoàn chỉnh khác nguồn. Chỉ cần chạy khi thiếu tệp hoặc cần
kiểm tra lại; không cần tải lại cho mỗi lần thử thuật toán.

Các archive là đầu vào phân tích hệ gen của nghiên cứu gốc. Chương trình
project nhận hai cây Newick, không nhận trực tiếp archive hay trình tự DNA.
PDF/workbook và bài báo hỗ trợ xác định hai topology công bố; việc chuẩn
bị cặp cây được mô tả ở Mục 11.

<a id="trien-khai"></a>

## 6. Các thành phần đã triển khai

### 6.1. Bản đồ mã nguồn

| Module | Chức năng hiện có |
|---|---|
| [io.py](../src/phylo_network/io.py) | Đọc Newick/JSON, kiểm tra cây, chuẩn hóa và so sánh topology |
| [validators.py](../src/phylo_network/validators.py) | Kiểm tra cấu trúc, normality, thời gian và toàn bộ mô hình |
| [displayed.py](../src/phylo_network/displayed.py) | Trích topology khác nhau, lưu chứng cứ lựa chọn cạnh, kiểm tra biểu diễn hai cây |
| [exhaustive.py](../src/phylo_network/exhaustive.py) | Tìm kiếm vét cạn cơ sở, loại nghiệm đẳng cấu và thống kê tìm kiếm |
| [__main__.py](../src/phylo_network/__main__.py) | CLI so sánh cây, kiểm tra mạng hoặc tìm kiếm vét cạn |

Chi tiết API và cách triển khai nằm trong
[hướng dẫn kiểm tra mạng](theory/network_implementation.vi.md).

### 6.2. Chạy các tình huống cơ bản

So sánh hai cây giống topology nhưng khác thứ tự nhánh và chú thích:

```powershell
.\.venv\Scripts\python.exe -m phylo_network tests/fixtures/tree_a.nwk tests/fixtures/tree_a_reordered.nwk
```

Kỳ vọng: thông báo cùng topology có gốc, nghiệm tối ưu h=0.

Kiểm tra mạng ví dụ và xác nhận nó biểu diễn cả hai cây:

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --network "$caseDir/network.json"
```

Kỳ vọng: mạng hợp lệ h=1, normal, nhất quán thời gian; hai topology khác
nhau; thông báo mạng biểu diễn cả hai cây. Newick chuẩn in ra là
`('A',('B','C'));` và `('B',('A','C'));`. Đây là cùng hai quan hệ ở Mục 2,
dù thứ tự nhánh và dấu nháy khác cách viết ban đầu.

Thử một mạng sai normality:

```powershell
.\.venv\Scripts\python.exe -m phylo_network --network tests/fixtures/networks/shortcut.json
```

Kỳ vọng: báo `Shortcut edge` và mã thoát 2. Đây là lỗi có chủ đích để
kiểm tra bộ kiểm tra, không phải lỗi cài đặt môi trường.

### 6.3. Dùng API Python

Ví dụ sau chạy được sau khi cài project, với thư mục làm việc là gốc repository:

```python
from phylo_network.io import load_network, load_tree_pair, validate_tree
from phylo_network.validators import validate_network
from phylo_network.displayed import displayed_trees, displays_trees

case_dir = 'data/simulated/one_reticulation_3taxa'
network = load_network(f'{case_dir}/network.json')
first, second = load_tree_pair(
    f'{case_dir}/tree_1.nwk',
    f'{case_dir}/tree_2.nwk',
)
times = validate_network(network, expected_labels=validate_tree(first))
assert displays_trees(network, first, second)
print(times)
for topology, witnesses in displayed_trees(network).items():
    print(topology, witnesses)
```

`load_network` kiểm tra cấu trúc nhưng chưa kết luận normality/thời gian.
`displayed_trees` cho phép trích từ mạng đối chứng hợp lệ về cấu trúc dù
không normal. Do đó thuật toán tìm nghiệm phải dùng `validate_network`
đồng thời với phép kiểm tra biểu diễn cây, không chỉ gọi bộ trích.

Chứng nhận thời gian được cung cấp sai sẽ bị từ chối dù đồ thị có thể
có phép gán hợp lệ khác. Khi sinh ứng viên mới từ một mạng cũ, không tái
sử dụng chứng nhận cũ mà chưa kiểm tra lại; có thể bỏ chứng nhận để bộ
kiểm tra tự tính chứng nhận mới.

<a id="vet-can"></a>

## 7. Tái dựng bằng tìm kiếm vét cạn

**Đã có cài đặt cơ sở trong `exhaustive.py`, đã sửa bốn lỗi hồi quy.**
Các ví dụ nhỏ được kiểm chứng để chuẩn bị đối chiếu phương pháp theo cấu
trúc; chưa có chứng minh hình thức đầy đủ cho mọi đầu vào.

### 7.1. Luồng xử lý

1. Đọc và kiểm tra hai cây; từ chối đầu vào sai.
2. Nếu cùng topology, trả nghiệm h=0.
3. Nếu khác, sinh các ứng viên có một nút lai trong phạm vi đã mô tả.
4. Kiểm tra từng ứng viên về cấu trúc; trong chế độ `normal`, kiểm tra thêm normality và thời gian.
5. Trích cây được biểu diễn, chỉ giữ ứng viên biểu diễn cả T1 và T2.
6. Loại nghiệm đẳng cấu, lưu nghiệm và thống kê; có thể gọi lại bộ trích
   để lấy chứng cứ cạnh cho từng mạng kết quả.
7. Nếu không còn nghiệm, trả `no_solution` sau khi xét hết các ứng viên
   bộ sinh hiện tại. Diễn giải thành không tồn tại trong toàn bộ mô hình
   vẫn cần chứng minh bộ sinh đầy đủ. Ngoại lệ không được biến thành
   `no_solution`. Guided Search có thể trả `incomplete` khi đã cắt nhánh.

### 7.2. Bộ sinh hiện tại và xử lý gốc

Theo đề xuất, xuất phát từ T1, chọn một cặp cạnh có thứ tự, chia cạnh
thứ nhất bằng đỉnh u, cạnh thứ hai bằng đỉnh v rồi thêm u->v. Với hai
cạnh khác nhau e=(a,b), f=(c,d), phép chia thay chúng bằng a->u->b và
c->v->d. Cạnh mới u->v làm v trở thành nút lai. Nhiều ứng viên sẽ sai
cấu trúc hoặc có chu trình/shortcut và phải bị loại.

Mã hiện tại xét cặp cạnh có thứ tự, gồm cả cặp trùng với hai thứ tự chia
cạnh. Những trường hợp tạo sai bậc hoặc chu trình bị bộ kiểm tra loại.
Bộ sinh còn thêm một cạnh tạm phía trên gốc để xét mạng có gốc bị rút
gọn trong cây đầu vào. Sau khi dựng ứng viên, phải bỏ gốc giả, lấy con
của nó làm gốc mạng rồi mới kiểm tra cấu trúc. Bản sửa đã khắc phục việc
mọi ứng viên phía trên gốc trước đây bị loại vì gốc giả chỉ có một con.

Bộ sinh đã có mã chạy, nhưng mã và kiểm thử chưa phải bằng chứng nó bao phủ mọi nghiệm.
Với cây n lá có q=2n−2 cạnh, số ứng viên trước lọc hiện là
(q+1)(q+2)=2n(2n−1), gồm cả ứng viên không hợp lệ. Mã giữ tất cả bản sao
đồ thị trong một danh sách, nên riêng phần sinh/lưu có cận O(n^3).
Chi phí kiểm tra và đẳng cấu còn được cộng thêm; chưa có benchmark lớn
để dùng những cận này thay cho số đo hiệu năng.
Lập luận đầy đủ phải đi từ một mạng nghiệm: bỏ một cạnh vào nút lai,
rút gọn về cây đầu vào rồi chứng minh các vị trí bị rút gọn đều có thể
được bộ sinh dựng lại. Ghi rõ lớp mạng được bao phủ và cách xử lý gốc.

### 7.3. Loại trùng và kết quả

Dùng đẳng cấu có hướng bảo toàn nhãn lá và vai trò gốc; tên đỉnh trong
không được ảnh hưởng. So sánh NetworkX mặc định không tự áp dụng các
điều kiện nhãn/gốc của bài toán, nên phải đưa chúng vào phép đối chiếu.
Không dùng riêng tên đỉnh hoặc tập displayed trees để loại trùng trong
lớp mạng tổng quát, nơi các mạng khác nhau có thể biểu diễn cùng tập cây.

`SearchResult` hiện chứa `status` (`found_h0`, `found_h1`, `no_solution`, `incomplete`),
`optimal_h`, `solutions`, `canonical_tree` khi h=0 và `stats`.
`SearchStats` lưu phương pháp, lớp mạng, số ứng viên, số qua cấu trúc,
normality, thời gian, số khớp displayed trees, số nghiệm không đẳng cấu,
thời gian chạy, bộ nhớ và các lý do lọc. Trong `general`, các bộ lọc
normality/thời gian không chạy; số đếm 0 không có nghĩa mọi ứng viên đều thất bại.
Mạng nghiệm normal h=1 được lưu kèm chứng nhận thời gian; chứng cứ lựa chọn
cạnh lấy bằng `displayed_trees`. Chưa có xuất tệp kết quả hay quản lý giới hạn chạy.
Một nghiệm hợp lệ h=1 là tối ưu khi hai cây khác nhau, nhưng tuyên bố
đã tìm đủ mọi nghiệm vẫn cần tính đầy đủ của tìm kiếm.

Đã kiểm chứng h=0, phục hồi mạng normal mẫu, trường hợp âm đã biết và
hồi quy mạng phía trên gốc. Với `(A,(B,C));` và `((A,B),C);`, chế độ
`general` hiện trả ba lớp đẳng cấu giống nhau ở cả hai thứ tự đầu vào.
Ba nghiệm tổng quát không mâu thuẫn với tính duy nhất trong lớp normal.
Mốc còn lại là hoàn thiện lập luận phạm vi đầy đủ và mở rộng dữ liệu kiểm chứng.

### 7.4. Lệnh chạy và API

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --search exhaustive
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --search exhaustive --class-mode general
```

`normal` là mặc định, yêu cầu cấu trúc, normality và thời gian. `general`
chỉ yêu cầu cấu trúc nhị phân và biểu diễn hai cây. API từ chối mọi
`class_mode` khác hai chuỗi này. `--search` và `--network` loại trừ nhau;
tìm kiếm luôn cần hai tệp cây, còn lệnh không có `--search` vẫn chỉ so sánh cây.

```python
from phylo_network.io import parse_newick
from phylo_network.exhaustive import exhaustive_search

first = parse_newick('(A,(B,C));')
second = parse_newick('((A,B),C);')
result = exhaustive_search(first, second, class_mode='general')
assert result.status == 'found_h1'
assert result.optimal_h == 1
assert len(result.solutions) == 3
print(result.status, result.stats.unique_solutions)
```

### 7.5. Thời gian và bộ nhớ

`runtime_sec` đo phần tìm kiếm sau kiểm tra đầu vào, gồm sinh, lọc và
loại trùng, không gồm đọc tệp và in CLI. Hàm tự bật `tracemalloc` nếu
chưa có phiên đo và đóng bằng `try/finally`, kể cả khi có ngoại lệ.
Nếu bên gọi đã bật theo dõi, hàm giữ nguyên phiên đó và trả
`peak_memory_bytes=None`; đây là số đo không có sẵn, không phải 0 byte.
Bên gọi benchmark có thể tự đo nhưng phải công bố rõ phạm vi đo và ảnh
hưởng của việc bật theo dõi lên thời gian chạy.

<a id="cau-truc-chung"></a>

## 8. Tái dựng theo cấu trúc chung

**Đã có phiên bản heuristic.** Guided Search loại cluster tầm thường,
tính riêng mức bảo toàn cluster cho hai cây đầu vào và giữ top-k candidate
bằng heap. Đây vẫn không phải Beam Search qua nhiều vòng mở rộng trạng thái.
Trong [guided.py](../src/phylo_network/guided.py):

1. Sinh toàn bộ candidate từ bộ sinh dùng chung.
2. Tính điểm cấu trúc cho từng candidate.
3. Giữ tối đa `beam_width` candidate trong top-k heap.
4. Chạy validator và kiểm tra displayed trees trên candidate được giữ.
5. Loại nghiệm đẳng cấu.

Heuristic không được xem là mở rộng candidate giảm chi phí sinh: implementation
vẫn phải sinh và chấm toàn bộ candidate. Nó giảm chi phí validation expensive
và số candidate được kiểm tra đầy đủ.

Không mặc định một quy tắc chọn cây con là đầy đủ. Mỗi bước cắt tỉa phải
có lập luận không bỏ nghiệm. Khi chưa chứng minh được, ghi phương pháp
là heuristic, ghi các trường hợp bỏ sót và không dùng sự thất bại của nó
để kết luận không có nghiệm.

Tiêu chí hoàn thành: có mã chạy, quy tắc cắt tỉa được mô tả, kiểm tra chéo
trên dữ liệu nhỏ, kết quả về số ứng viên/thời gian và phần lập luận hoặc
giới hạn heuristic. Chỉ tuyên bố hiệu quả hơn khi có số liệu đối chiếu.

<a id="kiem-thu"></a>

## 9. Kiểm tra tính đúng đắn

### 9.1. Những kiểm thử đã có

[Các mẫu mạng](../tests/fixtures/networks/README.vi.md) và các tệp trong
`tests/` kiểm tra cây, JSON, cấu trúc mạng, normality, thời gian, trích cây,
giữ chứng cứ và thông báo CLI. Lần kiểm thử đầy đủ gần nhất trước tài
liệu này sau bản sửa ghi nhận **103/103 trường hợp đạt**; đây không phải số liệu benchmark.
Trong đó có bốn kiểm thử vét cạn và 18 trường hợp hồi quy cho gốc giả,
phiên đo bộ nhớ, `class_mode` sai và CLI xung đột. Kiểm thử âm bốn loài
đã có đáp án xác định, không còn chấp nhận tùy ý cả có/không có nghiệm.
Xem [bản ghi mới](../results/logs/tests_2026-12-10_exhaustive_fixed.json).
Bản ghi 81 kiểm thử trước lần pull được giữ nguyên làm lịch sử.

Các mẫu có hai nút lai chỉ phục vụ kiểm tra độc lập một số tính chất.
Bộ kiểm tra đầy đủ và bộ trích cây vẫn giới hạn h <= 1.

### 9.2. Những kiểm thử cần thêm cho tìm kiếm

| Trường hợp | Điều cần kiểm tra |
|---|---|
| Hai cây giống nhau | Trả nghiệm h=0 và không tìm mạng lai không cần thiết |
| Hai cây từ mạng normal một nút lai | Nghiệm hợp lệ, biểu diễn cả hai cây, khớp mạng nguồn đến đẳng cấu |
| Cặp đã xác nhận không có nghiệm | Tìm kiếm đầy đủ trả đúng trạng thái không có nghiệm trong mô hình |
| Mạng tổng quát đối chứng | Kiểm tra tập nghiệm và tối ưu; không bắt buộc khớp mạng sinh dữ liệu |
| Đổi tên đỉnh trong, đổi thứ tự con | Tập nghiệm không đổi đến đẳng cấu |
| Hoán đổi thứ tự T1 và T2 | Kết quả tồn tại và tập nghiệm không đổi đến đẳng cấu |
| Hết thời gian hoặc bộ nhớ | Ghi chưa hoàn tất, không gán nhãn không có nghiệm |

Không chỉ cho hai thuật toán dùng chung một bộ sinh rồi coi sự đồng ý là
bằng chứng đúng. Dùng thêm ví dụ có đáp án kiểm chứng bằng tay, phép
đối chiếu độc lập trên dữ liệu nhỏ và lập luận tính đầy đủ. Các kiểm thử
độc lập trong ví dụ cố định cần được giữ lại khi tái sử dụng module chung.

### 9.3. Lệnh kiểm thử

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest tests/test_networks.py -q
```

Khi một kiểm thử thất bại, ghi trường hợp và nguyên nhân, sửa ở module
chịu trách nhiệm rồi chạy kiểm thử liên quan. Không sửa đáp án chỉ để
làm kiểm thử thành công khi chưa xác minh lại định nghĩa.

<a id="benchmark"></a>

## 10. Thí nghiệm và benchmark

**Đã có bản đầu (15/12/2026).** `scripts/benchmark_search.py` chạy vét cạn
và Guided Search (beam 1, 8, 16, 64, 128), 3 lần mỗi cấu hình, trên 39 cặp
Synthetic và 10 cặp Heliconius; kết quả và định nghĩa cột ở
[docs/results](results/README.md). Các mục dưới đây vẫn là thiết kế đầy đủ
(nhiều kích thước hơn, 5 lần lặp, giới hạn thời gian) cho các vòng sau.

### 10.1. Thiết kế thí nghiệm

- Theo kế hoạch: 4, 5, 6, 8, 10 và 12 loài; ít nhất 20 cặp mỗi kích thước
  nếu khả thi. Tách rõ trường hợp h=0, h=1 và không có nghiệm đã xác nhận.
- Mỗi cặp chạy năm lần cho từng phương pháp trên cùng máy; báo cáo trung
  vị thời gian của các lần hoàn tất, kèm số lần không hoàn tất.
- Cố định dữ liệu trước khi so sánh. Ghi seed, phiên bản mã nguồn, môi
  trường, cấu hình máy, giới hạn thời gian và giới hạn bộ nhớ.
- Chốt phạm vi đo: thời gian tìm kiếm có bao gồm đọc tệp, vẽ hình hay
  ghi kết quả không. Tách các phần này nếu muốn so sánh thuật toán thuần.
- Thử dữ liệu nhỏ trước để ước lượng chi phí. Nếu phải giảm kích thước
  hoặc số trường hợp, ghi thay đổi và nguyên nhân.

Nếu dùng đúng 20 cặp cho mỗi trong sáu kích thước, năm lần lặp và hai
phương pháp thì có 1.200 lần chạy dự kiến. Con số này là khối lượng kế
hoạch, không phải số lần đã thực hiện.

### 10.2. Chỉ số cần thu thập

| Chỉ số | Mục đích |
|---|---|
| Tính hợp lệ và khả năng biểu diễn | Nghiệm thỏa mô hình và hai cây đầu vào |
| Mức khớp tập nghiệm | Hai phương pháp đồng ý đến đẳng cấu trên các lần hoàn tất |
| Ứng viên được sinh và qua từng bộ lọc | Định vị bước tốn chi phí và tác dụng cắt tỉa |
| Số nghiệm không đẳng cấu | Tránh đếm tên đỉnh khác nhau thành nhiều nghiệm |
| Thời gian chạy | Đánh giá chi phí theo kích thước và loại trường hợp |
| Đỉnh bộ nhớ Python bằng `tracemalloc` | Đo cấp phát Python; không đại diện toàn bộ RAM của tiến trình |
| Trạng thái dừng | Phân biệt hoàn tất, timeout, giới hạn bộ nhớ và lỗi |

Bộ tìm kiếm cơ sở đã có các trường thống kê nhưng chưa có hệ thống
benchmark hoặc cơ chế timeout. Khi `peak_memory_bytes` là `None`, bảng
kết quả phải ghi không có số đo, không chuyển thành 0. Trong lớp tổng
quát, các bộ lọc bị bỏ qua cần được đánh dấu không áp dụng khi tổng hợp.

Tỷ lệ giảm ứng viên là 100 × (1 − C_cấu_trúc / C_vét_cạn), chỉ xác định
khi C_vét_cạn > 0 và cách đếm nhất quán. Tỷ số tăng tốc có thể lấy thời
gian vét cạn chia thời gian phương pháp theo cấu trúc khi hai giá trị
đều đo được và phương pháp theo cấu trúc có thời gian dương. Không biến
timeout thành thời gian hoàn tất hoặc tự loại các trường hợp khó khỏi bảng.

### 10.3. Sản phẩm thí nghiệm cần tạo

- `results/logs/`: cấu hình, revision Git, seed, nhật ký và trạng thái mỗi lần chạy.
- `results/tables/`: bảng từng lần chạy và bảng tổng hợp; ghi đơn vị đo.
- `results/figures/`: đồ thị thời gian, số ứng viên, bộ nhớ và tỷ lệ hoàn tất.
- Script chạy lại dữ liệu và tạo bảng/hình; notebook giải thích, gọi code dùng chung.

Định dạng hàng kết quả dự kiến cần các trường: mã trường hợp, số loài,
phương pháp, lần lặp, seed, revision, trạng thái, số ứng viên, số nghiệm,
thời gian theo giây và đỉnh bộ nhớ Python theo byte. Định nghĩa chi tiết
trước khi thu thập để tránh thay đổi cách đếm giữa hai phương pháp.

<a id="heliconius"></a>

## 11. Trường hợp ứng dụng Heliconius

### 11.1. Câu hỏi và vai trò dữ liệu

Project dùng hai topology được công bố cho cùng nhóm bướm để hỏi liệu
chúng có thể được biểu diễn bằng một mạng normal, nhất quán thời gian,
với tối đa một nút lai hay không. Dữ liệu mô phỏng kiểm tra thuật toán
với đáp án biết trước; trường hợp Heliconius kiểm tra mức phù hợp của
mô hình với một ví dụ sinh học công bố.

Theo đề xuất, chọn cây i được dữ liệu nhiễm sắc thể thường ưu tiên và
cây ii được dữ liệu nhiễm sắc thể Z ưu tiên. Nguồn bài báo, dữ liệu và
phiên bản tài liệu bổ sung nằm trong [hồ sơ xuất xứ](../data/raw/heliconius/README.vi.md).
Cập nhật 15/12/2026: cây i/ii và tám topology khác lấy nguyên văn từ bảng
bổ sung S6/S7 (cây MAP của BPP theo khối locus), 10 cặp được chọn lưu ở
[data/processed/heliconius](../data/processed/heliconius/README.vi.md).
Chép từ bảng máy đọc được nên không cần chép từ hình; cặp `hel-i-ii` có
cùng topology với `tree_i.nwk`/`tree_ii.nwk` nhóm chép từ Hình 2. Hai thành
viên vẫn nên đối chiếu nhãn loài và chỉ số Hình 2 trước khi đưa vào báo cáo.

### 11.2. Trích và xác minh cặp Newick — cần thực hiện

1. Xác định đúng cây i/ii trong bài báo và tài liệu bổ sung; ghi vị trí
   hình, bảng hoặc tệp. Ưu tiên topology dạng máy đọc được nếu nguồn có sẵn.
2. Xác định toàn bộ nhãn loài và vị trí gốc theo nguồn. Không suy ra gốc
   sinh học chỉ vì chuỗi Newick có một đỉnh ngoài cùng.
3. Nếu chép từ hình, viết Newick giữ nguyên từng quan hệ cây con.
4. Lập bảng đối chiếu tên viết tắt/tên loài với nhãn sử dụng trong tệp.
   Ghi rõ mọi thao tác cắt cây, lấy giao tập lá hoặc chuẩn hóa nhãn.
5. Hai thành viên kiểm tra độc lập theo đề xuất, đối chiếu cây con/nhóm
   loài với bản nguồn. Chạy bộ đọc và kiểm tra cây sau bước chép.
6. Chỉ lưu bản đã xác minh vào `data/processed/`, kèm nguồn, quy trình
   và ghi nhận kiểm tra. Không thay dữ liệu gốc trong `data/raw/`.

Đọc Newick thành công chỉ chứng minh chuỗi thỏa quy tắc chương trình;
chưa chứng minh đã chép đúng hình hoặc dùng đúng cây của bài báo.
Không tự phân giải đa phân, chuyển gốc hoặc sửa topology để ép có nghiệm.
Nếu không xác minh được, ghi rõ giới hạn đó và không dùng cặp cây làm
bằng chứng đánh giá độ chính xác.

### 11.3. Chạy và diễn giải — sau khi có thuật toán tìm kiếm

Trước hết nạp cặp đã xác minh để kiểm tra cú pháp, nhị phân và tập lá.
Sau khi triển khai tái dựng, chạy phương pháp cơ sở và phương pháp theo
cấu trúc, lưu cấu hình, trạng thái và mạng kết quả. Xác nhận lại nghiệm
bằng bộ kiểm tra độc lập với quyết định chọn ứng viên.

Nếu có nghiệm, mô tả vị trí nút lai và cách mỗi lựa chọn cạnh cho lại
từng cây. Nếu tìm kiếm đầy đủ không có nghiệm, chỉ kết luận trong lớp
mạng đã chọn. Nếu timeout hoặc chỉ dùng heuristic thì chưa kết luận
được không tồn tại. Kết quả chạy của project cho 10 cặp nằm trong
[docs/results/tables](results/tables/summary.md);
không dùng kết quả công bố của tác giả làm kết quả chạy của chương trình.

<a id="bao-cao"></a>

## 12. Báo cáo, demo và thuyết trình

### 12.1. Ghép câu hỏi với bằng chứng

| Nội dung báo cáo | Bằng chứng cần có |
|---|---|
| Mô hình và tính đúng đắn | Định nghĩa, thuật toán, lập luận, kiểm thử độc lập |
| Tìm được/không có nghiệm | Nghiệm đã kiểm tra hoặc tìm kiếm đầy đủ với trạng thái hoàn tất |
| Lợi ích cấu trúc chung | So sánh tập nghiệm, số ứng viên, thời gian và bộ nhớ |
| Tính duy nhất trong lớp normal | Căn cứ lý thuyết và kiểm chứng; phân biệt với lớp tổng quát |
| Ứng dụng Heliconius | Cặp cây có nguồn và xác minh, cấu hình chạy, kết quả và giới hạn |
| Khả năng tái lập | Seed, revision, môi trường, dữ liệu và lệnh/script tạo kết quả |

Khung báo cáo ở [docs/report](report/README.md) chứa các đoạn cần hoàn
thiện; thay bằng nội dung và kết quả đã thực hiện. Không trình bày kế
hoạch thực nghiệm như kết quả đo. Nhóm bổ sung họ tên, mã sinh viên và
minh chứng đóng góp theo phân công ở mục 13.3.

### 12.2. Demo và slide cần chuẩn bị

Một demo nên có: đọc cặp cây, xử lý đầu vào sai, trường hợp h=0, tái
dựng ví dụ h=1 có đáp án, kiểm tra mạng và trích lại hai cây. Trường hợp
không có nghiệm chỉ đưa vào sau khi đã có xác nhận đầy đủ. Thêm Heliconius
khi cặp cây và thuật toán sẵn sàng.

Notebook gọi các module thay vì chép thuật toán. Slide trình bày bài
toán, ví dụ, hai phương pháp, kiểm chứng, kết quả đo và giới hạn. Chọn
hình minh họa đủ rõ để người xem theo dõi hai cạnh vào nút lai và hai
cây kết quả. Hiện chưa có notebook demo và bộ slide hoàn chỉnh.

<a id="tien-do"></a>

## 13. Tiến độ, mốc hoàn thành và phân công

### 13.1. Ảnh chụp tiến độ ngày 10/12/2026

| Thành phần | Trạng thái |
|---|---|
| Proposal, khung báo cáo, đặc tả và tài liệu song ngữ | Đã có; báo cáo kết quả chưa hoàn chỉnh |
| Môi trường Python, đọc cây, chuẩn hóa topology | Đã có |
| Kiểm tra mạng, thời gian, trích cây và CLI | Đã có |
| Ví dụ cố định ba loài, mạng nguồn và chứng nhận | Đã có |
| Dữ liệu Heliconius gốc, checksum và bộ tải | Đã có |
| Cặp Newick Heliconius đã xác minh | Cần thực hiện |
| Tìm kiếm vét cạn cơ sở và loại nghiệm đẳng cấu | Đã có, đã kiểm thử hồi quy |
| Lập luận đầy đủ của bộ sinh | Cần hoàn thiện riêng |
| Tìm kiếm theo cấu trúc | Đã có heuristic guided search, có thể trả incomplete |
| Bộ sinh ngẫu nhiên nhiều kích thước | Chưa triển khai |
| Benchmark, biểu đồ, notebook và slide | Chưa triển khai |

### 13.2. Các mốc tiếp theo

| Thứ tự | Công việc | Điều kiện hoàn thành |
|---|---|---|
| 1 | Hoàn thiện chứng minh và mở rộng kiểm chứng vét cạn | Giữ các hồi quy đã đạt; lập luận bao phủ, thêm dữ liệu nhỏ độc lập |
| 2 | Mở rộng mô phỏng | Có bộ sinh, seed/cấu hình/mạng nguồn và kiểm chứng dữ liệu |
| 3 | Phương pháp theo cấu trúc | Đối chiếu tập nghiệm với cơ sở; chứng minh cắt tỉa hoặc ghi heuristic |
| Song song | Chuẩn bị cây Heliconius | Hai tệp Newick, nguồn, ánh xạ nhãn và kiểm tra độc lập |
| 4 | Benchmark | Chạy cùng dữ liệu, lưu trạng thái và tạo lại được bảng/hình |
| 5 | Chạy Heliconius | Có cặp xác minh, thuật toán đã kiểm chứng, kết quả và diễn giải đúng phạm vi |
| 6 | Hoàn thiện sản phẩm nộp | Báo cáo, demo, slide, README và quy trình chạy lại nhất quán |

Không cần đợi mô phỏng lớn hoàn tất mới bắt đầu phương pháp theo cấu trúc;
nhưng phải có phương pháp cơ sở và ví dụ nhỏ để kiểm tra chéo. Khi tài
nguyên hạn chế, ưu tiên tính đúng đắn và tái lập trên dữ liệu nhỏ.

### 13.3. Phân công theo đề cương báo cáo

Số mục trong bảng theo [đề cương báo cáo](report/outline.tex).

| Thành viên | Trách nhiệm chính |
|---|---|
| Y | Mục 2 Cơ sở lý thuyết, mục 3 Phát biểu bài toán và quy ước xử lý. Tổng hợp báo cáo. |
| L | Mục 4 Thiết kế và cài đặt thuật toán, phụ trách phần vét cạn. Chuẩn bị slide. |
| M | Structured guided search (mục 4.3) và mục 5 Dữ liệu và thiết kế thực nghiệm. |
| H | Mục 6 Kết quả thực nghiệm. Chuẩn bị demo. |

<a id="phu-luc"></a>

## 14. Phụ lục

### 14.1. Thuật ngữ Việt–Anh

| Thuật ngữ | Cách hiểu trong project |
|---|---|
| Rooted binary tree | Cây nhị phân có gốc |
| Topology | Cấu trúc phân nhánh, không tính thứ tự con và chú thích nhánh |
| Taxon / taxa | Đơn vị phân loại; trong dữ liệu project dùng làm nhãn loài |
| Reticulation | Đỉnh lai, bậc vào 2 và bậc ra 1 trong mô hình này |
| Tree-child | Mỗi đỉnh không phải lá có con bậc vào 1 |
| Shortcut | Cạnh có đường đi có hướng khác nối cùng hai đầu mút |
| Normal network | Mạng tree-child và không có shortcut |
| Time consistency | Tồn tại phép gán thời gian theo quy ước cạnh lai/cạnh cây |
| Displayed tree | Cây được mạng biểu diễn sau lựa chọn và làm gọn cạnh |
| Switching | Một cách giữ đúng một cạnh vào tại mỗi đỉnh lai |
| Isomorphism | Đẳng cấu; phải bảo toàn hướng, gốc và nhãn lá |
| Seed | Giá trị khởi tạo bộ sinh giả ngẫu nhiên để tái lập |
| Benchmark | Thí nghiệm đo và so sánh hiệu năng trong điều kiện xác định |
| Heuristic | Phương pháp chưa bảo đảm tìm đủ nghiệm trong phạm vi công bố |
| Provenance | Nguồn gốc dữ liệu và các bước xử lý |

### 14.2. Bảng lệnh hiện có

| Nhu cầu | Lệnh sau `.\.venv\Scripts\python.exe` |
|---|---|
| Xem trợ giúp | `-m phylo_network --help` |
| Chạy kiểm thử | `-m pytest -q` |
| So sánh cặp mẫu | `-m phylo_network tests/fixtures/tree_a.nwk tests/fixtures/tree_b.nwk` |
| Kiểm tra mạng mẫu | `-m phylo_network --network tests/fixtures/networks/one_reticulation.json` |
| Tái dựng mẫu normal | `-m phylo_network tests/fixtures/tree_a.nwk tests/fixtures/tree_b.nwk --search exhaustive` |
| Tái dựng lớp tổng quát | Thêm `--class-mode general` vào lệnh tìm kiếm |
| Tạo lại ví dụ cố định | `scripts/generate_demo_data.py` |
| Tải/kiểm tra dữ liệu nguồn | `scripts/download_heliconius.py` (thêm `--supplement-only` để chỉ lấy bảng bổ sung) |
| Tái dựng bằng Guided Search | Thay `--search exhaustive` bằng `--search guided --beam-width 16` |
| Sinh 39 cặp Synthetic | `scripts/generate_synthetic_benchmark.py` |
| Trích và chọn cặp Heliconius | `scripts/prepare_heliconius_pairs.py` |
| Chạy benchmark | `scripts/benchmark_search.py` (ghi `docs/results/tables/`) |

Đã có lệnh tìm kiếm vét cạn, Guided Search, sinh dữ liệu Synthetic có seed
và benchmark (cập nhật 15/12/2026). Mô phỏng 8–12 loài và giới hạn thời gian
vẫn là hướng dẫn phát triển.

### 14.3. Định dạng mạng đang dùng

Một đối tượng mạng tối thiểu hợp lệ, cũng là cây hai loài h=0:

```json
{
  "root": "r",
  "nodes": ["r", "a", "b"],
  "edges": [["r", "a"], ["r", "b"]],
  "leaf_labels": {"a": "A", "b": "B"},
  "time_assignment": {"r": 0, "a": 1, "b": 1}
}
```

Mã đỉnh a/b khác nhãn loài A/B. Trường `time_assignment` là tùy chọn;
nếu có, phải đúng toàn bộ tập đỉnh và ràng buộc thời gian. Tệp cũng có
thể chứa đối tượng trên trong trường `network`, như bộ dữ liệu mô phỏng.
`displayed_trees` trả dictionary từ Newick chuẩn đến danh sách chứng cứ
`Switching`; không nhầm cấu trúc trả về này với tệp mạng JSON.

### 14.4. Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
|---|---|
| Không tìm thấy `phylo_network`, `Bio` hoặc `networkx` | Dùng đúng Python trong `.venv` và cài project bằng `-m pip install -e ".[dev]"` |
| Không tìm thấy đường dẫn ví dụ | Chạy từ thư mục gốc repository; đặt đường dẫn có khoảng trắng trong dấu nháy |
| Newick không hợp lệ | Kiểm tra dấu `;`, nhãn lá, đúng một cây, nhị phân và không có `[&U]` |
| Hai cây không cùng nhãn | Kiểm tra bảng ánh xạ loài; không tự bỏ lá chỉ để vượt kiểm tra |
| `Shortcut edge` hoặc lỗi thời gian | Đối chiếu với đặc tả; ứng viên có thể không thỏa mô hình |
| Chứng nhận thời gian sai sau khi sửa mạng | Tính lại hoặc bỏ chứng nhận cũ để kiểm tra sự tồn tại phép gán mới |
| Tệp `.part` còn lại | Lượt tải chưa hoàn tất; chạy lại bộ tải, không dùng tệp đó làm dữ liệu |
| Pytest không ghi được thư mục tạm trong môi trường hạn chế | Chọn thư mục tạm có quyền ghi theo hướng dẫn dưới đây |
| Không có đầu ra tái dựng khi chỉ nhập hai cây khác nhau | Thêm `--search exhaustive`; không có cờ này thì CLI chỉ so sánh topology |
| `class_mode must be...` | Chỉ truyền `normal` hoặc `general`; không tự thay chuỗi sai bằng lớp tổng quát |
| `not allowed with argument` | Không dùng đồng thời `--search` và `--network` |
| `Search requires two Newick files` | Cung cấp đủ hai cây cho lệnh tìm kiếm |
| `peak_memory_bytes` là `None` | Bên gọi đang bật `tracemalloc`; dùng phép đo ngoài hoặc ghi không có số đo riêng |

Nếu môi trường hạn chế quyền ghi thư mục tạm, dùng thư mục riêng trong
workspace cho phiên PowerShell đó, rồi chạy lại kiểm thử:

```powershell
$testTempDir = Join-Path (Get-Location).Path '.tmp'
New-Item -ItemType Directory -Force -Path $testTempDir | Out-Null
$env:TEMP = $testTempDir
$env:TMP = $testTempDir
.\.venv\Scripts\python.exe -m pytest -q
```

Thiết lập này chỉ phục vụ kiểm thử trong phiên hiện tại. Khi cài gói trên
Windows, nếu đường dẫn tạm quá dài gây lỗi dựng gói, dùng thư mục tạm
ngắn có quyền ghi hoặc mở phiên PowerShell mới với cấu hình tạm mặc định.

### 14.5. Tài liệu đọc tiếp

- [Đề xuất project](proposal/proposal.md): mục tiêu, phạm vi và kế hoạch gốc.
- [Đặc tả mô hình](theory/model_specification.vi.md): định nghĩa, đầu ra và căn cứ lý thuyết.
- [Hướng dẫn triển khai](theory/network_implementation.vi.md): API, thuật toán kiểm tra và giới hạn.
- [Ví dụ mô phỏng](../data/simulated/one_reticulation_3taxa/README.vi.md): mạng nguồn và đáp án.
- [Mẫu mạng kiểm thử](../tests/fixtures/networks/README.vi.md): các trường hợp hợp lệ và sai.
- [Nguồn Heliconius](../data/raw/heliconius/README.vi.md): tác giả, DOI, phiên bản, giấy phép và checksum.
- [Hướng dẫn báo cáo LaTeX](report/README.md): cách biên dịch khung báo cáo.

Khi bổ sung thuật toán hoặc có kết quả mới, cập nhật các mục trạng thái,
lệnh chạy và tiêu chí nghiệm thu trong tài liệu này cùng README. Giữ rõ
ranh giới giữa điều đã kiểm chứng và kế hoạch tiếp theo.
