# Các mẫu mạng kiểm thử

Tiếng Việt | [English](README.md)

- `one_reticulation.json`: mạng hợp lệ, normal, nhất quán thời gian;
  biểu diễn hai cây `((A,C),B);` và `(A,(B,C));`. Đây lần lượt là
  topology của `../tree_b.nwk` và `../tree_a.nwk`.
- `shortcut.json`: cấu trúc nhị phân hợp lệ với một nút lai, nhưng cạnh
  r->h có đường đi thay thế r->u->h. Mạng thỏa tree-child nhưng không
  normal và không nhất quán thời gian. Cả hai cách lựa chọn cạnh đều
  biểu diễn `(A,B);`; lựa chọn thứ hai cần rút gọn gốc chỉ có một con.
  Dùng để kiểm tra loại trùng và giữ cả hai chứng cứ lựa chọn cạnh.
- `duplicate_edge.json`: phải từ chối ngay khi đọc JSON, trước khi
  `DiGraph` có thể tự gộp cạnh lặp mà không báo lỗi.
- `time_cycle_two_reticulations.json`: DAG nhị phân normal có hai nút
  lai. Các quan hệ thời gian bằng nhau gộp {p,b,h1} và {q,a,h2}; các
  cạnh nghiêm ngặt p->a và q->b tạo chu trình giữa hai lớp. Mô hình
  project loại mạng do vượt số nút lai; các phép kiểm tra độc lập dùng
  mẫu này để kiểm tra chu trình thời gian, phân biệt với chu trình của
  đồ thị ban đầu.
- `not_tree_child.json`: DAG nhị phân có hai nút lai. Đỉnh p chỉ có
  các con là đỉnh lai, vi phạm tree-child. Mạng có một phép gán thời
  gian hợp lệ, nhưng cũng vượt giới hạn một nút lai của project.

Các mẫu lớn hơn dùng để kiểm tra từng bộ kiểm tra trên đồ thị trung gian.
Chúng không mở rộng mô hình được chấp nhận hoặc bộ trích cây được biểu
diễn ra ngoài phạm vi h <= 1.
