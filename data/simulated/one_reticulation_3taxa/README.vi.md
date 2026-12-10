# Mạng ba loài với một nút lai

Tiếng Việt | [English](README.md)

Đây là ví dụ nhân tạo có đáp án biết trước, không phải bằng chứng sinh học.
`A`, `B` và `C` là nhãn loài giả định. Bộ sinh dựng mạng trước, sau đó
sinh hai cây bằng cách chọn một cạnh vào tại `h`.

## Các tệp và cách tái lập

- `network.json`: đồ thị nguồn, phép gán thời gian, các lựa chọn cạnh,
  thông tin bộ sinh và đáp án mong đợi.
- `tree_1.nwk`: `((A,C),B);` — A và C tạo thành một nhánh đơn ngành (clade).
- `tree_2.nwk`: `(A,(B,C));` — B và C tạo thành một nhánh đơn ngành.

Từ thư mục gốc repository, sau khi cài đặt project:

```powershell
.\.venv\Scripts\python.exe scripts/generate_demo_data.py
.\.venv\Scripts\python.exe -m phylo_network data/simulated/one_reticulation_3taxa/tree_1.nwk data/simulated/one_reticulation_3taxa/tree_2.nwk
```

Bộ sinh ghi đè ba tệp được sinh ở trên bằng cùng nội dung. Không có ngẫu
nhiên nên `random_seed` là `null`. Cấu hình là đồ thị nguồn và phép gán
thời gian được ghi tường minh trong script và JSON. Phiên bản bộ sinh 1
và phiên bản mã nguồn trong repository xác định cách dựng. Không cung cấp
độ dài nhánh, dữ liệu trình tự hoặc xác suất di truyền.

## Mạng nguồn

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

Đồ thị có bảy đỉnh và bảy cạnh có hướng. `r` là gốc; `u` và `v` là
đỉnh cây thông thường. `h` là đỉnh lai duy nhất, có hai cha và một con.
Hậu duệ của nó là C.

| Đỉnh | Cha | Con | Thời gian tương đối |
|---|---|---|---:|
| r | Không có | u, v | 0 |
| u | r | A, h | 1 |
| v | r | B, h | 1 |
| h | u, v | C | 1 |
| A | u | Không có | 2 |
| B | v | Không có | 2 |
| C | h | Không có | 2 |

## Vì sao mạng nguồn thỏa mô hình

- Đồ thị không có chu trình và mọi đỉnh đều đi tới được từ r.
- Gốc có bậc (vào=0, ra=2), u và v có (1,2), h có (2,1),
  mỗi lá mang nhãn có (1,0).
- Thỏa tree-child: r có con là đỉnh cây thông thường, u có lá A,
  v có lá B và h có lá C. Vì vậy mỗi đỉnh trong có một con bậc vào bằng 1.
- Không có shortcut: không cạnh nào có đường đi có hướng khác nối cùng
  hai đầu mút. Kết hợp với tree-child, mạng là normal theo định nghĩa của đề xuất.
- Nhất quán thời gian: hai cạnh đi vào h nối các đỉnh tại thời điểm 1;
  mọi cạnh khác làm thời gian tăng nghiêm ngặt. Các số này chứng nhận
  thứ tự tương đối, không phải niên đại tiến hóa hay độ dài nhánh.

## Cách thu được hai cây

1. Giữ `u -> h`, bỏ `v -> h`. Rút gọn các đỉnh chỉ có một con h và v
   xuất hiện sau thao tác. Kết quả là `((A,C),B);`.
2. Giữ `v -> h`, bỏ `u -> h`. Rút gọn các đỉnh chỉ có một con h và u.
   Kết quả là `(A,(B,C));`.

Có đúng hai cách lựa chọn cạnh vì h là đỉnh lai duy nhất và có hai cạnh
vào. Hai lựa chọn cho hai cây có gốc khác nhau.

## Kết quả tái dựng mong đợi

Số nút lai tối thiểu là **một**. Mạng không có nút lai là một cây và
không thể biểu diễn đồng thời hai topology có gốc khác nhau này. Mạng
được cung cấp biểu diễn cả hai và thỏa mô hình, nên cho một nghiệm có
một nút lai.

Dùng `tree_1.nwk` và `tree_2.nwk` làm đầu vào tái dựng. Giữ `network.json`
làm đáp án để kiểm tra; tên các đỉnh trong có thể thay đổi. Mạng tái dựng
phải bảo toàn gốc, các liên kết có hướng và nhãn lá đến đẳng cấu đồ thị.
CLI hiện kiểm tra mạng được cung cấp, trích cây được biểu diễn và so sánh
các cây đầu vào:

```powershell
.\.venv\Scripts\python.exe -m phylo_network --network data/simulated/one_reticulation_3taxa/network.json
```

Đã có tái dựng vét cạn cơ sở:

```powershell
.\.venv\Scripts\python.exe -m phylo_network data/simulated/one_reticulation_3taxa/tree_1.nwk data/simulated/one_reticulation_3taxa/tree_2.nwk --search exhaustive
```

Kết quả có một nghiệm normal đẳng cấu với mạng nguồn. Xem
[hướng dẫn triển khai](../../../docs/theory/network_implementation.vi.md).

Trường hợp duy nhất này kiểm tra một ví dụ cơ bản có nghiệm. Nó chưa
chứng minh tính đầy đủ, hiệu năng của thuật toán hoặc cách hoạt động trên
dữ liệu loài thực tế.
