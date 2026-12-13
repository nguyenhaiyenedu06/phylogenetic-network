# Kiểm tra mạng và trích cây được biểu diễn

Tiếng Việt | [English](network_implementation.md)

Đây là phần triển khai bước 4 của kế hoạch project.
[Đặc tả mô hình](model_specification.vi.md) vẫn là định nghĩa của đầu vào
và nghiệm hợp lệ. Đã có tái dựng vét cạn cơ sở trong `exhaustive.py`;
tìm kiếm theo cấu trúc và chứng minh đầy đủ tổng quát còn cần hoàn thiện.

## Chạy ví dụ có đáp án biết trước

Từ thư mục gốc repository, dùng môi trường project đã cài đặt:

```powershell
.\.venv\Scripts\python.exe -m phylo_network --network data/simulated/one_reticulation_3taxa/network.json
```

Kết quả phải thông báo mạng hợp lệ, normal, nhất quán thời gian, có h = 1
và hai cây được biểu diễn khác nhau. Newick chuẩn sắp thứ tự nhánh và đặt
nhãn trong dấu nháy, nên kết quả có dạng:

```text
('A',('B','C'));
('B',('A','C'));
```

Biểu diễn thứ hai có cùng topology có gốc với `((A,C),B);`. Thứ tự các con
không ảnh hưởng quan hệ phân nhánh. Mỗi kết quả còn liệt kê cạnh vào đỉnh
lai đã được giữ và bỏ.

Để kiểm tra mạng được cung cấp với hai cây đầu vào có đáp án biết trước:

```powershell
$caseDir = 'data/simulated/one_reticulation_3taxa'
.\.venv\Scripts\python.exe -m phylo_network "$caseDir/tree_1.nwk" "$caseDir/tree_2.nwk" --network "$caseDir/network.json"
```

Nếu mạng hợp lệ nhưng không biểu diễn cả hai cây, chương trình báo lỗi.
Điều này loại ứng viên đang xét; chưa chứng minh không tồn tại mạng khác.
Lệnh so sánh hai tệp cây ban đầu vẫn hoạt động khi không có `--network`.

## Biểu diễn và đọc dữ liệu

[io.py](../../src/phylo_network/io.py) bổ sung `network_from_dict(data)` và
`load_network(path)`. Tệp có thể chứa trực tiếp đối tượng mạng hoặc một
đối tượng bộ dữ liệu có trường `network`, như ví dụ mô phỏng.

Trong bộ nhớ, mạng được biểu diễn bằng `DiGraph` của NetworkX:

- `network.graph['root']` xác định gốc.
- Các đỉnh lá có thuộc tính chuỗi `label`; đỉnh trong không có nhãn.
- Trường tùy chọn `network.graph['time_assignment']` lưu chứng nhận thời gian được cung cấp.
- Mã đỉnh trong JSON là chuỗi không rỗng, tách biệt với nhãn loài.

Khi đọc JSON, chương trình từ chối khóa đối tượng lặp, mã đỉnh và cạnh
trùng, đầu mút không tồn tại và trường sai định dạng trước khi tạo đồ thị.
Bước này cần thiết vì `DiGraph` có thể tự gộp các cạnh lặp mà không báo lỗi.
Sau đó kiểm tra cấu trúc nhị phân và giới hạn một nút lai. Normality và
nhất quán thời gian được kiểm tra riêng; đọc thành công một đồ thị chưa
chứng minh nó thỏa toàn bộ mô hình.

## Trách nhiệm của các bộ kiểm tra

[validators.py](../../src/phylo_network/validators.py) cung cấp:

| Hàm | Kết quả khi thành công | Nội dung kiểm tra |
|---|---|---|
| `validate_structure(network, expected_labels=None)` | Tuple chứa mã các đỉnh lai | Loại đồ thị, khuyên, chu trình, gốc, khả năng đi tới, bậc, nhãn và giới hạn nút lai |
| `validate_normality(network)` | `None` | Cấu trúc nhị phân, tree-child và không có shortcut |
| `validate_time_consistency(network)` | Dictionary các giá trị thời gian nguyên | Gộp lớp cùng thời gian, mâu thuẫn/chu trình của bất đẳng thức nghiêm ngặt và chứng nhận thời gian đã lưu |
| `validate_network(network, expected_labels=None)` | Dictionary các giá trị thời gian nguyên | Mọi ràng buộc của project, bao gồm h <= 1 |

Mỗi hàm phát sinh `ValueError` với thông báo rõ ràng khi thất bại. Bộ kiểm
tra đầy đủ dừng ở yêu cầu bị vi phạm đầu tiên. Đồ thị gốc và các thuộc tính
không bị thay đổi, kể cả khi kiểm tra thất bại.

Chứng nhận thời gian dùng mức theo độ dài đường đi dài nhất sau khi gộp
các đỉnh cùng thời gian. Với ví dụ của project, kết quả là r=0, u=v=h=1
và A=B=C=2. Chứng nhận được cung cấp có thể dùng giá trị hợp lệ khác,
kể cả giá trị không nguyên; phải gán đúng tập đỉnh, dùng số hữu hạn và
thỏa mọi ràng buộc cạnh. Chứng nhận được cung cấp sai sẽ bị từ chối dù
tồn tại một phép gán hợp lệ khác. Chứng nhận do hàm tính ra không được
ghi đè lên chứng nhận đã lưu.

`validate_structure(..., max_reticulations=None)` và các phép kiểm tra
normality/thời gian độc lập có thể xét đồ thị nhị phân lớn hơn để kiểm thử,
chẩn đoán. Bộ kiểm tra toàn bộ mô hình luôn dùng h <= 1. Bộ trích cây cũng
áp dụng h <= 1; các mẫu kiểm thử lớn hơn không mở rộng phạm vi project.

## Trích cây được biểu diễn

[displayed.py](../../src/phylo_network/displayed.py) cung cấp
`displayed_trees(network)` và `displays_trees(network, first, second)`.

`displayed_trees` trả về dictionary có khóa là các chuỗi Newick chuẩn
khác nhau. Giá trị tương ứng liệt kê mọi chứng cứ `Switching` sinh ra
topology đó, gồm `retained_edges` và `removed_edges` của đồ thị nguồn.

Bộ trích kiểm tra cấu trúc, liệt kê các cách chọn đỉnh cha cho đỉnh lai
và làm việc trên một bản sao với mỗi lựa chọn. Nó bỏ các cạnh vào không
được chọn và các nhánh không có hậu duệ mang nhãn. Duyệt theo thứ tự tô pô
đảo xây dựng cây Biopython, bỏ qua các đỉnh chỉ có một con; thao tác này
cũng lấy con duy nhất của gốc làm gốc mới. Sau đó kiểm tra kết quả nhị phân,
giữ đúng các nhãn loài ban đầu, chuẩn hóa và loại trùng. Khi h=0, lựa chọn
rỗng duy nhất trả về chính cây đó.

Normality và nhất quán thời gian được kiểm tra riêng với bước trích cây.
Một mạng đối chứng hợp lệ về cấu trúc có thể biểu diễn các cây yêu cầu
nhưng không thỏa mô hình. Vì vậy thuật toán tìm kiếm sau này phải dùng
cả bộ kiểm tra đầy đủ lẫn phép so sánh các cây được biểu diễn:

```python
from phylo_network.io import load_network, load_tree_pair, validate_tree
from phylo_network.validators import validate_network
from phylo_network.displayed import displayed_trees, displays_trees

network = load_network('data/simulated/one_reticulation_3taxa/network.json')
first, second = load_tree_pair(
    'data/simulated/one_reticulation_3taxa/tree_1.nwk',
    'data/simulated/one_reticulation_3taxa/tree_2.nwk',
)
times = validate_network(network, expected_labels=validate_tree(first))
assert displays_trees(network, first, second)
for topology, witnesses in displayed_trees(network).items():
    print(topology, witnesses)
```

## Tái dựng vét cạn và phép đo

Để tái dựng từ hai tệp thay vì kiểm tra một mạng được cung cấp:

```powershell
.\.venv\Scripts\python.exe -m phylo_network tests/fixtures/tree_a.nwk tests/fixtures/tree_b.nwk --search exhaustive
```

`--class-mode normal` là mặc định, kiểm tra normality và thời gian;
`--class-mode general` chỉ kiểm tra cấu trúc nhị phân. Cả hai yêu cầu
mạng biểu diễn hai cây. Tìm kiếm cần hai tệp và không dùng đồng thời
với `--network`. API từ chối tên lớp khác `normal` và `general`.

`exhaustive_search(first, second, class_mode='normal')` trả `SearchResult`
gồm trạng thái `found_h0`, `found_h1`, `no_solution`, `incomplete`, h tối ưu, các mạng
nghiệm, cây chuẩn khi h=0 và `SearchStats`. Bộ sinh có cạnh tạm phía trên
cây thứ nhất; bỏ gốc giả trước kiểm tra cấu trúc. Đẳng cấu có hướng bảo
toàn gốc và nhãn lá. Cặp hồi quy `(A,(B,C));`, `((A,B),C);` hiện cho cùng
ba lớp nghiệm general ở cả hai thứ tự. Đây chưa phải chứng minh đầy đủ
cho mọi đầu vào. `incomplete` cũng có thể kèm nghiệm đã tìm được; nó
không được diễn giải là không có nghiệm. Chưa có timeout.

`runtime_sec` đo sau kiểm tra đầu vào, gồm sinh, lọc và loại trùng, không
gồm đọc tệp hoặc in CLI. Hàm chỉ bật/tắt phiên `tracemalloc` của chính
nó khi chưa có phiên khác, dọn bằng `try/finally`. Phiên của bên gọi được
giữ nguyên và `peak_memory_bytes` là `None`, không lấy đỉnh toàn cục
làm số đo riêng. Số đếm bộ lọc normality/thời gian bị bỏ qua ở general
vẫn bằng 0; cần phân biệt với trường hợp tất cả ứng viên thất bại.

Bản mã đã sửa đạt 103 kiểm thử. [Bản ghi mới](../../results/logs/tests_2026-12-10_exhaustive_fixed.json)
lưu đầu ra thật và hash từng tệp của bản sửa cục bộ trên revision nền
853e35f. Bản ghi 81 kiểm thử trước đó được giữ riêng làm lịch sử.

## Kiểm chứng và giới hạn

Các kiểm thử bao gồm mạng có đáp án biết trước, cây không có nút lai,
đỉnh lai mang cây con nhiều lá, cấu trúc và JSON sai, chứng nhận thời gian
sai, shortcut, vi phạm tree-child, chu trình thời gian xuất hiện sau gộp lớp,
làm gọn gốc, topology kết quả trùng, chứng cứ lựa chọn cạnh, đổi tên đỉnh
trong, thứ tự con, dấu câu trong nhãn, tính bất biến của đồ thị và lỗi CLI.
Xem [các mẫu mạng kiểm thử](../../tests/fixtures/networks/README.vi.md).

Với n đỉnh và m cạnh, kiểm tra cấu trúc và tree-child có độ phức tạp tuyến
tính. Cách kiểm tra shortcut hiện tại thực hiện một truy vấn khả năng đi tới
cho mỗi cạnh, tốn O(m(n+m)). Kiểm tra thời gian dùng union-find và DAG
thương. Trong mô hình được chấp nhận, bộ trích thử tối đa hai lựa chọn.
Cài đặt hiện tại tìm tổ tiên riêng cho từng trong k lá, nên bước làm gọn
đồ thị có cận O(k(n+m)) cho mỗi lựa chọn; chưa dùng một lượt duyệt ngược
chung từ tất cả lá. Cách mã hóa chuẩn ghép chuỗi đệ quy có thể tốn O(k^2)
trên cây rất lệch và được thiết kế cho các cây nhỏ của project. Độ sâu
đệ quy cũng phụ thuộc chiều cao cây.

Các phép toán đồ thị dùng NetworkX 3.6.1, được cố định phiên bản cùng
Biopython trong `pyproject.toml`; xem [tài liệu NetworkX](https://networkx.org/documentation/networkx-3.6/)
để biết API đồ thị nền tảng. Các bộ kiểm tra/trích cây xử lý mạng được
cung cấp; module vét cạn riêng sinh ứng viên. Chứng minh đầy đủ tổng quát,
guided search, mô phỏng lớn, benchmark và cặp Newick Heliconius đã xác minh
vẫn là các phần cần hoàn thiện.
