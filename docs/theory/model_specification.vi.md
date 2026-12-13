# Đặc tả mô hình: hai cây có gốc, tối đa một nút lai

Tiếng Việt | [English](model_specification.md)

Phiên bản 1, ngày 09/12/2026. Tài liệu cụ thể hóa Mục 4 của
[đề xuất project](../proposal/proposal.md), làm tiêu chí nghiệm thu cho các
bộ kiểm tra mạng, quy trình trích cây được biểu diễn và các thuật toán tìm kiếm.
Bộ kiểm tra, bộ trích cây và vét cạn cơ sở đã được cài đặt; xem
[hướng dẫn triển khai](network_implementation.vi.md) để biết API, lệnh chạy
và các phép kiểm tra.

## 1. Bài toán và phạm vi

Cho hai cây nhị phân có gốc T1 và T2 trên cùng tập hữu hạn X các nhãn loài.
Tìm một mạng nhị phân có gốc N thỏa mãn:

1. Tập nhãn lá đúng bằng X.
2. Có tính chất normal.
3. Nhất quán thời gian theo Mục 5.
4. h(N) thuộc {0, 1}, trong đó h(N) là số đỉnh lai.
5. Biểu diễn cả hai cây đầu vào theo Mục 6.

Mục tiêu là tối thiểu hóa h(N). Trả về tất cả nghiệm tối ưu, sau khi loại
trùng theo đẳng cấu đồ thị có hướng bảo toàn gốc và từng nhãn lá. Tên các
đỉnh trong không mang ý nghĩa sinh học và không được dùng để phân biệt nghiệm.

Chỉ xét cấu trúc phân nhánh (topology). Căn chỉnh trình tự, suy luận cây từ
trình tự, ước lượng độ dài nhánh, xác suất di truyền và mạng có từ hai nút lai
trở lên nằm ngoài mô hình này. Không tìm được nghiệm trong lớp đang xét
không chứng minh rằng không có lai hóa hoặc không tồn tại mạng lớn hơn.

## 2. Quy định đối với cây đầu vào

- Mỗi tệp chứa đúng một cây Newick, kết thúc bằng `;`.
- Đỉnh ngoài cùng được cung cấp là gốc. Không suy luận gốc sinh học;
  từ chối cây có đánh dấu không có gốc `[&U]`.
- Có ít nhất hai lá. Mọi đỉnh trong, kể cả gốc, có đúng hai con. Từ chối
  đỉnh chỉ có một con và đa phân, thay vì tự rút gọn hoặc phân giải khi đọc.
- Mỗi lá có nhãn dạng chuỗi không rỗng và duy nhất trong cây. Nhãn phân biệt
  chữ hoa, chữ thường và phải khớp chính xác giữa hai cây; không tự đổi bí
  danh, loại loài hoặc lấy giao tập lá.
- Khi so sánh topology, bỏ qua thứ tự các con, độ dài nhánh, chú thích,
  nhãn đỉnh trong và giá trị hỗ trợ.

Ví dụ, `(A,(B,C));` và `((C:0.3,B:0.2)95:0.1,A:0.4);` có cùng topology
có gốc. `(B,(A,C));` có topology khác. Chỉ có cùng quan hệ khi bỏ gốc
chưa đủ để kết luận hai topology có gốc giống nhau.

Phần cài đặt hiện có nằm ở [src/phylo_network/io.py](../../src/phylo_network/io.py).
Biểu diễn topology chuẩn sắp xếp đệ quy mã của hai cây con và đặt nhãn lá
trong dấu nháy, bỏ qua mọi chú thích không thuộc topology.

## 3. Cấu trúc mạng và bậc các đỉnh

N = (V, E) là đồ thị đơn có hướng hữu hạn: không có khuyên và không lặp
cạnh có hướng. Đồ thị phải không có chu trình, có đúng một gốc rho và mọi
đỉnh đều đi tới được từ rho. Các loại đỉnh được phép là:

| Loại đỉnh | Bậc vào | Bậc ra | Nhãn lá |
|---|---:|---:|---|
| Gốc rho | 0 | 2 | Không có |
| Đỉnh cây bên trong | 1 | 2 | Không có |
| Đỉnh lai | 2 | 1 | Không có |
| Lá | 1 | 0 | Đúng một phần tử của X |

Mỗi đỉnh phải thuộc đúng một hàng. Tập lá tương ứng song ánh với X:
không có nhãn trùng, thừa hoặc thiếu, và không có đỉnh bậc ra bằng 0
mà không mang nhãn. Có tối đa một đỉnh lai và không có đỉnh (1,1)
trong mạng nguồn cuối cùng. Đỉnh (1,1) tạm thời được phép xuất hiện khi trích cây.

Loại cạnh được xác định bởi **đỉnh đích**. Cạnh đi vào đỉnh lai là cạnh lai;
mọi cạnh khác là cạnh cây. Mã định danh đỉnh và nhãn lá là hai khái niệm
khác nhau, ngay cả khi một ví dụ dùng cùng chuỗi cho cả hai.

Trong dữ liệu JSON, ví dụ hiện có lưu đồ thị ở trường `network`, gồm
`nodes`, `edges`, `root` và `leaf_labels` (ánh xạ mã đỉnh sang nhãn loài).
Trường tùy chọn `time_assignment` lưu một phép gán thời gian làm chứng nhận;
không cần thời gian để xác định topology đầu vào. Phải phát hiện cạnh lặp
trước khi chuyển sang biểu diễn đồ thị có thể tự gộp chúng.
Các mã đỉnh phải duy nhất; gốc được khai báo và mọi đầu mút cạnh phải tồn tại;
`leaf_labels` phải ánh xạ đúng tập lá. Nếu kiểm tra chứng nhận thời gian
được cung cấp, chứng nhận phải gán một giá trị thực cho mọi đỉnh và thỏa mãn
tất cả ràng buộc cạnh trong Mục 5.

## 4. Tính chất normal

### Điều kiện tree-child

Mỗi đỉnh không phải lá v phải có ít nhất một con w với indegree(w) = 1.
Đỉnh con đó có thể là đỉnh cây thông thường hoặc lá mang nhãn. Điều kiện
áp dụng cho gốc, đỉnh lai và mọi đỉnh trong khác.

### Không có cạnh shortcut

Cạnh (u,v) là cạnh shortcut nếu sau khi bỏ cạnh đó, vẫn còn một đường đi
có hướng khác từ u đến v. Trong một DAG đơn hợp lệ, đường đi thay thế
có ít nhất hai cạnh. Mạng không có shortcut nếu không cạnh nào là shortcut.

Có thể kiểm tra từng cạnh bằng cách xét khả năng đi từ u đến v trong N
sau khi bỏ cạnh đó. Khôi phục cạnh trước khi kiểm tra cạnh tiếp theo.

### Điều kiện kết hợp

Normal(N) = TreeChild(N) AND ShortcutFree(N), sau khi vượt qua các điều kiện
cấu trúc ở Mục 3. Chỉ là DAG chưa đủ để kết luận mạng normal.
Các định nghĩa này theo thuật ngữ mạng normal trong [1, Mục 2].

## 5. Nhất quán thời gian

Yêu cầu tồn tại hàm t: V -> R sao cho với mọi cạnh (u,v):

- t(u) = t(v) nếu v là đỉnh lai;
- t(u) < t(v) trong các trường hợp còn lại.

Cụ thể, hai đỉnh cha của một đỉnh lai và chính đỉnh lai đó có cùng thời điểm.
Trên cạnh cây, thời gian tăng từ tổ tiên đến hậu duệ. Đây là thứ tự tương đối,
không phải ước lượng theo đồng hồ phân tử. Không bắt buộc các lá có cùng thời
điểm. Đánh số tô pô thông thường trên DAG chưa đủ, vì cách đó cũng làm thời
gian tăng trên các cạnh lai.

Đây là quy ước cụ thể của project trong đề xuất. Không thay bằng quy ước
thời gian khác khi diễn giải một bộ dữ liệu bên ngoài.

### Quy trình quyết định và chứng nhận

1. Lập các lớp tương đương bằng cách gộp mỗi đỉnh lai với từng đỉnh cha.
   Lấy bao đóng bắc cầu của các quan hệ bằng nhau này.
2. Với mỗi cạnh cây (u,v), thêm cạnh biểu diễn bất đẳng thức nghiêm ngặt
   [u] -> [v] giữa các lớp.
3. Nếu một cạnh nghiêm ngặt nằm trong cùng một lớp thì có mâu thuẫn: từ chối.
4. Nếu các lớp tạo thành chu trình có hướng thì có mâu thuẫn: từ chối.
5. Nếu không, gán cho mỗi lớp vị trí của nó trong một thứ tự tô pô và gán
   cho từng đỉnh giá trị của lớp chứa nó. Trả về phép gán làm chứng nhận.

Lý do đúng: các cạnh yêu cầu thời gian bằng nhau buộc ta phải gộp lớp.
Khuyên hoặc chu trình bất đẳng thức nghiêm ngặt sẽ đòi hỏi t(a) < t(a).
Ngược lại, thứ tự tô pô của DAG các lớp còn lại thỏa mãn mọi bất đẳng thức
nghiêm ngặt và gán cùng giá trị cho các đỉnh đã gộp. Vì vậy, thời gian nguyên
là đủ dù định nghĩa cho phép giá trị thực.

Normality và nhất quán thời gian là các yêu cầu cần kiểm tra rõ ràng;
không mặc định rằng chúng tạo ra những trường hợp loại trừ độc lập khi h <= 1.

## 6. Trích các cây được mạng biểu diễn (displayed trees)

Kiểm tra cấu trúc mạng nguồn trước khi trích. Với mỗi cách chọn đúng một
cạnh vào tại từng đỉnh lai, làm việc trên một bản sao mới của đồ thị:

1. Giữ cạnh vào đã chọn tại mỗi đỉnh lai và bỏ cạnh vào còn lại.
   Ban đầu giữ nguyên mọi cạnh khác.
2. Chỉ giữ những đỉnh vừa đi tới được từ gốc, vừa có đường đi đến một lá
   mang nhãn trong X. Tương đương, bỏ các nhánh cụt không có hậu duệ mang
   nhãn. Không được bỏ nhãn bắt buộc để làm phép so sánh thành công.
3. Rút gọn mỗi đỉnh có bậc vào 1 và bậc ra 1: thay p -> v -> c bằng
   p -> c và xóa v. Lặp đến khi không còn đỉnh như vậy.
4. Nếu gốc chỉ có một con, xóa gốc và lấy đỉnh con làm gốc mới. Lặp nếu cần.
   Đây là bước làm gọn sau lựa chọn cạnh, không phải xác định lại gốc đầu vào.
5. Kiểm tra kết quả là cây nhị phân có gốc trên đúng X. Nếu không hợp lệ,
   phải báo lỗi trích cây thay vì tiếp tục so sánh như một cây hợp lệ.
6. Chuẩn hóa topology có gốc, bảo toàn nhãn lá và loại các cây trùng nhau.

Khi h = 0, có đúng một lựa chọn rỗng: mạng vốn đã là cây.
Khi h = 1, có hai cách lựa chọn cạnh (switching), nên có tối đa hai kết quả
khác nhau. Không đếm một topology hai lần nếu sinh ra từ các lựa chọn khác
nhau. Lưu cạnh giữ/bỏ kèm mỗi kết quả để hỗ trợ tìm lỗi.

Ký hiệu D(N) là tập các cây chuẩn khác nhau thu được. Mạng biểu diễn cây
đầu vào Ti khi và chỉ khi canonical(Ti) thuộc D(N). Đây là trường hợp riêng
nhị phân trên toàn bộ tập lá của khái niệm biểu diễn trong [1, Mục 2].
Project không so sánh các tập con loài tùy ý hoặc cây không nhị phân.

## 7. Nghiệm tối ưu và cách diễn giải

- Nếu T1 và T2 có cùng topology có gốc, trả về chính cây đó làm nghiệm
  tối ưu h = 0; không cần tìm cách giải thích bằng một nút lai.
- Nếu khác nhau thì h = 0 là không thể. Một nghiệm hợp lệ với h = 1 là
  tối ưu và có tập cây được biểu diễn đúng bằng {T1,T2}, vì hai cây bắt buộc
  khác nhau đã chiếm hết tối đa hai kết quả từ các lựa chọn cạnh.
- Một mạng nhị phân normal được xác định bởi toàn bộ tập cây nó biểu diễn
  [1, Tóm tắt; 2, Giới thiệu]. Vì vậy có tối đa một nghiệm normal h = 1
  cho hai cây đầu vào khác nhau, xét đến đẳng cấu bảo toàn gốc và nhãn lá.
  Chỉ khảo sát nhiều nghiệm không đẳng cấu trong lớp đối chứng rộng hơn
  khi bỏ điều kiện normality.

Kết quả tìm kiếm sau này phải phân biệt các trường hợp:

| Kết quả | Ý nghĩa |
|---|---|
| Đầu vào không hợp lệ | Một cây vi phạm Mục 2; chưa chạy tìm kiếm |
| Tìm thấy, h = 0 | Hai topology có gốc của đầu vào giống nhau |
| Tìm thấy, h = 1 | Mạng thỏa mọi yêu cầu và biểu diễn cả hai cây |
| Không có nghiệm trong mô hình | Tìm kiếm đầy đủ đã loại mọi ứng viên trong lớp này |
| Chưa hoàn tất | Hết thời gian, giới hạn tài nguyên hoặc đã xét hết các ứng viên do heuristic sinh ra; chưa kết luận được sự tồn tại |

Không được ghi tìm kiếm chưa hoàn tất là “không có nghiệm”. Tính đầy đủ
của bộ sinh ứng viên vét cạn cần một lập luận riêng; đặc tả mô hình này
không chứng minh tính đầy đủ của một cài đặt.

## 8. Ví dụ và các phép kiểm tra nghiệm thu

[Ví dụ mô phỏng ba loài](../../data/simulated/one_reticulation_3taxa/README.vi.md)
có các cạnh r->u, r->v, u->A, u->h, v->B, v->h, h->C.
Gốc là r và đỉnh lai duy nhất là h.

- Chứng cứ tree-child: r có u, u có A, v có B và h có C.
- Không cạnh nào có đường đi thay thế với cùng hai đầu mút.
- Chứng nhận thời gian: t(r)=0, t(u)=t(v)=t(h)=1 và t(A)=t(B)=t(C)=2.
- Giữ u->h cho cây `((A,C),B);`; giữ v->h cho cây `(A,(B,C));`.
- Hai cây đầu vào khác nhau và mạng hợp lệ, nên giá trị tối ưu là h = 1.

Các bộ kiểm tra/trích cây cũng phải từ chối khuyên, cạnh lặp, chu trình,
đỉnh không liên thông từ gốc, sai bậc, nhãn lá thiếu hoặc trùng, quá nhiều
đỉnh lai, vi phạm tree-child, cạnh shortcut và ràng buộc thời gian mâu thuẫn.
Không phải mỗi lỗi đều cần một ví dụ độc lập là mạng hợp lệ có một nút lai:
có thể kiểm thử từng bộ kiểm tra trên các đồ thị trung gian rộng hơn.
Kiểm tra cấu trúc trước để tránh kết luận sai ở các bước cao hơn.

So sánh mạng tái dựng với mạng nguồn bằng đẳng cấu đồ thị có hướng bảo toàn
gốc và nhãn, thay vì so sánh tên các đỉnh trong. Đổi tên đỉnh trong hoặc
hoán vị thứ tự con trong Newick không được làm thay đổi kết quả.

## Tài liệu tham khảo và tình trạng triển khai

1. Bordewich, Linz và Semple, *When is a set of phylogenetic trees displayed
   by a normal network?*, [arXiv:2407.06638](https://arxiv.org/abs/2407.06638).
2. Cùng các tác giả, [bản thảo ngày 02/05/2026](https://www.math.canterbury.ac.nz/~c.semple/papers/BLS24.pdf),
   phần Giới thiệu và Mục 2. Project dùng mạng nhị phân, không dùng lớp
   semi-binary tổng quát hơn cũng được nghiên cứu trong bài.
3. [Đề xuất project](../proposal/proposal.md), Mục 4, 5.1 và 5.4:
   phạm vi project, quy ước thời gian và thuật toán dự kiến.

Đã triển khai: đọc cây, kiểm tra cây đầu vào, so sánh topology chuẩn,
kiểm tra cấu trúc/normality/thời gian của mạng, trích cây được biểu diễn
với h <= 1 và CLI kiểm tra một mạng được cung cấp với cặp cây đầu vào.
`tests/test_demo_data.py` kiểm tra độc lập ví dụ cố định;
`tests/test_networks.py` kiểm tra các module dùng chung trên đồ thị hợp lệ
và không hợp lệ. Đã có vét cạn cơ sở và loại nghiệm đẳng cấu có hướng,
kèm hồi quy cho gốc giả và phép đo bộ nhớ. API trả `found_h0`,
`found_h1`, `no_solution` hoặc `incomplete`. Guided Search dùng top-k
candidate pruning và không được xem là tìm kiếm đầy đủ. `incomplete`
có thể kèm nghiệm đã tìm được; quá trình vẫn chưa duyệt đủ không gian
candidate sau cắt nhánh.
Chứng minh đầy đủ vẫn là yêu cầu riêng, không được thay bằng kiểm thử.
Chưa triển khai tìm kiếm theo cấu trúc.
Xem [hướng dẫn triển khai](network_implementation.vi.md) để biết cách dùng
và các giới hạn.
