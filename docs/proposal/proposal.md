# ĐỀ XUẤT ĐỀ TÀI PROJECT MAT3390
## NHẬP MÔN TIN SINH HỌC

**Tên đề tài:** Tái dựng mạng phát sinh chủng loài normal, nhất quán thời gian từ hai cây có gốc với tối đa một nút lai.

**Tên tiếng Anh:** Reconstructing Rooted Normal, Time-Consistent Phylogenetic Networks from Two Rooted Trees with at Most One Reticulation.

**Nhóm thực hiện:** 4 thành viên. Thông tin họ tên, mã sinh viên và giảng viên hướng dẫn sẽ được bổ sung trước khi nộp.

## 1. Tóm tắt đề xuất

Nhóm đề xuất xây dựng chương trình Python tái dựng mạng phát sinh chủng loài từ hai cây nhị phân có gốc trên cùng tập loài. Mạng cần biểu diễn đồng thời hai cây đầu vào, thỏa mãn điều kiện normal và nhất quán thời gian (time-consistent), với tối đa một nút lai. Chương trình tìm nghiệm có số nút lai nhỏ nhất trong phạm vi này và thông báo rõ khi không tồn tại nghiệm phù hợp.

Đề tài gồm ba nội dung chính: mô hình hóa bài toán; cài đặt, đối chiếu tìm kiếm vét cạn với tìm kiếm dựa trên cấu trúc chung; và kiểm chứng tính đúng đắn bằng dữ liệu mô phỏng. Hai topology của nhóm bướm Heliconius trong nghiên cứu đã công bố được dùng làm trường hợp ứng dụng [3]. Sản phẩm gồm mã nguồn, bộ dữ liệu, kiểm thử, notebook minh họa, kết quả thực nghiệm và báo cáo.

Đóng góp dự kiến của project là một quy trình cài đặt minh bạch, có thể tái lập và giải thích được trong phạm vi môn học. Nhóm không đặt mục tiêu công bố một thuật toán mới vượt các kết quả hiện có.

## 2. Bối cảnh và lý do chọn đề tài

Cây phát sinh chủng loài mô tả quan hệ tiến hóa phân nhánh. Những quá trình như lai hóa và trao đổi vật liệu di truyền giữa các dòng có thể tạo ra quan hệ cần biểu diễn bằng mạng. Các vùng khác nhau của bộ gen cũng có thể hỗ trợ những cây khác nhau. Tuy nhiên, sự bất đồng giữa các cây còn có thể liên quan đến phân ly dòng dõi không hoàn toàn hoặc sai số suy luận; riêng sự bất đồng topology không đủ chứng minh lai hóa [3].

Trong lý thuyết mạng phát sinh chủng loài, lớp normal kết hợp điều kiện tree-child và không có cạnh shortcut [1, 2]. Giới hạn một nút lai giúp bài toán vừa sức với project nhập môn, đồng thời vẫn cho phép nghiên cứu cách hai cây khác nhau được giải thích bằng một cấu trúc mạng.

Đề tài kết nối kiến thức đồ thị có hướng, thuật toán tìm kiếm, kiểm tra đẳng cấu và ứng dụng tin sinh học. Việc so sánh thuật toán trên cùng dữ liệu giúp đánh giá lợi ích thực tế của cắt tỉa không gian tìm kiếm.

## 3. Mục tiêu và câu hỏi nghiên cứu

**Mục tiêu tổng quát:** Xây dựng và đánh giá chương trình tái dựng mạng đáp ứng các ràng buộc đã xác định, đồng thời giải thích chính xác ý nghĩa của kết quả tìm được.

Các mục tiêu cụ thể:

1. Chuẩn hóa hai cây Newick và kiểm tra tính hợp lệ của đầu vào.
2. Cài đặt bộ sinh mạng một nút lai và các phép kiểm tra cấu trúc, thời gian, displayed trees.
3. Xây dựng hai phương pháp tìm kiếm và đối chiếu tập nghiệm sau loại trùng đẳng cấu.
4. Đánh giá tính đúng đắn, số ứng viên, thời gian chạy và bộ nhớ trên dữ liệu mô phỏng.
5. Thử nghiệm trên hai topology Heliconius, trình bày kết quả trong giới hạn của mô hình.

Các câu hỏi nghiên cứu:

- **RQ1:** Làm thế nào tìm hoặc xác nhận không tồn tại mạng normal, time-consistent có tối đa một nút lai biểu diễn hai cây đã cho?
- **RQ2:** Khai thác cây con chung giúp giảm số ứng viên và thời gian thực thi đến mức nào so với vét cạn?
- **RQ3:** Kết quả tính toán có phù hợp với tính duy nhất của mạng normal trong phạm vi xét không? Lớp mạng tổng quát có thể cho các nghiệm khác nhau như thế nào?
- **RQ4:** Hai topology Heliconius được chọn có thể đồng thời được biểu diễn trong mô hình một nút lai hay không?

## 4. Mô hình toán học và phạm vi

### 4.1. Đầu vào, đầu ra và điều kiện hợp lệ

Đầu vào là hai cây nhị phân có gốc T₁, T₂ trên cùng tập nhãn lá X, với |X| ≥ 2. Nhãn lá là duy nhất; thứ tự hai nhánh con không ảnh hưởng topology. Nhóm chỉ xét topology, bỏ qua độ dài nhánh và nhãn hỗ trợ nội bộ khi so sánh.

Mạng N = (V, E) là đồ thị có hướng không chu trình, không có khuyên hoặc cạnh song song; mọi đỉnh đều đi tới được từ gốc. Các loại đỉnh có bậc vào và bậc ra như sau:

| Loại đỉnh | Bậc vào | Bậc ra |
|---|---:|---:|
| Gốc | 0 | 2 |
| Đỉnh cây bên trong | 1 | 2 |
| Đỉnh lai | 2 | 1 |
| Lá, được gán nhãn thuộc X | 1 | 0 |

Mạng normal cần thỏa mãn tree-child: mỗi đỉnh không phải lá có ít nhất một con có bậc vào bằng 1; và shortcut-free: không có cạnh u → v đồng thời với một đường đi có hướng khác từ u đến v [1, 2].

Đề tài dùng quy ước thời gian: tồn tại t: V → ℝ sao cho t(u) < t(v) với cạnh đi vào đỉnh cây hoặc lá, và t(u) = t(v) với cạnh đi vào đỉnh lai. Như vậy hai đỉnh cha và đỉnh lai cùng thời điểm; thời gian ở đây chỉ là thứ tự tương đối, không phải niên đại tiến hóa ước lượng từ dữ liệu.

Một displayed tree được tạo bằng cách giữ đúng một cạnh vào mỗi đỉnh lai, loại phần không dẫn đến lá mang nhãn, rút gọn đỉnh có bậc vào và bậc ra đều bằng 1, và xử lý gốc chỉ còn một con. So sánh cây phải bảo toàn gốc và nhãn lá.

Đầu ra là tập nghiệm tối ưu không đẳng cấu, số nút lai h(N), các cây được biểu diễn và thống kê tìm kiếm. Bài toán tối ưu là tìm h(N) nhỏ nhất với h(N) ∈ {0, 1}, trong đó N thỏa mãn các ràng buộc và biểu diễn cả T₁, T₂.

### 4.2. Tính duy nhất và giới hạn kết luận

Nếu T₁ và T₂ giống nhau về topology, nghiệm tối ưu là chính cây đó, có h = 0. Nếu hai cây khác nhau, mạng một nút lai có nhiều nhất hai displayed trees; do đó mạng biểu diễn cả hai cây sẽ có tập displayed trees đúng bằng {T₁, T₂}. Kết hợp kết quả mạng normal được xác định duy nhất bởi toàn bộ tập displayed trees [2], suy ra có nhiều nhất một nghiệm normal với một nút lai, đến đẳng cấu bảo toàn nhãn lá.

Vì vậy, phần tính duy nhất sẽ kiểm chứng hệ quả lý thuyết này. Khảo sát nhiều nghiệm chỉ thực hiện cho lớp mạng nhị phân tổng quát khi bỏ ràng buộc normal. Nhóm cũng sẽ kiểm tra liệu điều kiện thời gian có phát sinh thêm loại trừ trong phạm vi một nút lai; không mặc định các ràng buộc đều độc lập.

Đề tài không suy luận cây trực tiếp từ trình tự thô, không ước lượng xác suất di truyền hoặc độ dài nhánh, và không mở rộng tìm kiếm sang hai hay nhiều nút lai. Kết quả không có nghiệm chỉ có nghĩa là không có nghiệm trong lớp mạng và giới hạn đang xét.

## 5. Phương pháp thực hiện

### 5.1. Tiền xử lý

Đọc hai cây Newick; kiểm tra cú pháp, tập nhãn, nhãn trùng, gốc và tính nhị phân. Từ chối dữ liệu sai thay vì tự sửa topology. Chuẩn hóa cây bằng biểu diễn đệ quy có sắp thứ tự nhánh con theo mã chuẩn, rồi kiểm tra trường hợp h = 0 trước khi sinh mạng.

### 5.2. Phương pháp cơ sở: tìm kiếm vét cạn

Từ T₁, xét các cặp cạnh có thứ tự. Chia cạnh thứ nhất bằng đỉnh u, cạnh thứ hai bằng đỉnh v, rồi thêm cạnh u → v để tạo một đỉnh lai. Bộ sinh xử lý rõ các trường hợp hai vị trí trên cùng cạnh, loại cạnh trùng và ứng viên có chu trình. Với lớp tổng quát phục vụ đối chứng, cần xét cả vị trí trên gốc vì gốc mạng có thể bị rút gọn trong một displayed tree.

Mỗi ứng viên được kiểm tra bậc, tập lá và khả năng đi tới từ gốc; kiểm tra DAG, tree-child, shortcut-free, thời gian; sau đó sinh các displayed trees và đối chiếu với đầu vào. Các nghiệm trùng được loại bằng đẳng cấu đồ thị có hướng bảo toàn gốc và nhãn lá, không dựa riêng vào tên các đỉnh bên trong.

Nhóm sẽ lập luận tính đầy đủ của bộ sinh bằng phép xóa một cạnh vào đỉnh lai và rút gọn về cây đầu vào. Nếu cách sinh chưa bao phủ một lớp đối chứng, báo cáo sẽ ghi rõ phạm vi đã liệt kê thay vì gọi đó là toàn bộ không gian nghiệm.

### 5.3. Phương pháp dựa trên cấu trúc chung

Xác định các cây con treo chung của hai cây, bao gồm cây con chỉ có một lá. Với mỗi cây con ứng viên, cắt nó khỏi cả hai cây và rút gọn phần còn lại. Nếu hai cây nền giống nhau, xem xét các vị trí gắn của cây con trong hai cây để xây dựng mạng, rồi dùng cùng bộ kiểm tra với phương pháp cơ sở.

Nhóm sẽ phân tích vì sao các phép cắt tỉa giữ lại mọi nghiệm cần tìm. Trước khi có chứng minh đầy đủ, phương pháp được xem là heuristic và được đo mức bỏ sót trên dữ liệu nhỏ đã vét cạn. Hai phương pháp phải so sánh tập nghiệm không đẳng cấu, thay vì chỉ so sánh việc có tìm thấy một nghiệm hay không.

### 5.4. Kiểm tra thời gian và cài đặt

Gộp các đỉnh bị ràng buộc bằng nhau bởi cạnh vào đỉnh lai. Các cạnh cây tạo ràng buộc tăng nghiêm ngặt giữa các lớp. Nếu có cạnh tăng nằm trong một lớp hoặc đồ thị ràng buộc tạo chu trình thì mạng không nhất quán thời gian; nếu không, thứ tự tô pô cho một phép gán thời gian hợp lệ.

Python là ngôn ngữ chính. Dự kiến dùng NetworkX để quản lý đồ thị và đẳng cấu, Biopython để đọc Newick, Matplotlib để vẽ, pytest để kiểm thử. Phân tích độ phức tạp sẽ tách số ứng viên khỏi chi phí kiểm tra, sinh cây và loại trùng; không gán độ phức tạp cho toàn bộ thuật toán chỉ từ số cặp cạnh.

## 6. Dữ liệu và thiết kế thực nghiệm

### 6.1. Dữ liệu mô phỏng

Tạo mạng hợp lệ trước, sinh hai displayed trees và lưu cả mạng nguồn, seed ngẫu nhiên, cấu hình sinh. Với mạng nguồn normal một nút lai, việc khôi phục đúng được đánh giá bằng đẳng cấu bảo toàn nhãn lá. Với mạng nguồn tổng quát, nghiệm tối ưu có thể khác mạng nguồn nên cần kiểm tra tập nghiệm và số nút lai, thay vì bắt buộc phục hồi đúng mạng đã sinh.

| Nhóm kiểm thử | Mục đích và kết quả cần kiểm tra |
|---|---|
| Hai cây giống nhau | Trả nghiệm tối ưu h = 0 |
| Hai cây từ mạng normal một nút lai | Phục hồi mạng nguồn và hai displayed trees |
| Không có nghiệm trong phạm vi | Xác nhận bằng liệt kê đầy đủ trên dữ liệu nhỏ |
| Các mạng tổng quát cùng biểu diễn một cặp cây | Đếm nghiệm không đẳng cấu nếu có; đối chiếu với lớp normal |
| Đồ thị có chu trình, sai bậc hoặc sai nhãn | Bộ kiểm tra từ chối và báo đúng nguyên nhân |
| Đồ thị có shortcut hoặc mâu thuẫn thời gian | Kiểm tra riêng từng điều kiện, không coi các lỗi là độc lập |
| Đổi tên đỉnh trong, đổi thứ tự nhánh Newick | Kết quả không thay đổi |

### 6.2. Trường hợp ứng dụng Heliconius

Nghiên cứu của Thawornwattana và cộng sự mô tả xung đột giữa cây được nhiễm sắc thể thường ưu tiên (tree i) và cây được nhiễm sắc thể Z ưu tiên (tree ii) ở nhóm erato-sara [3]. Nhóm dự kiến trích hai topology từ bài báo hoặc tài liệu bổ sung và tham khảo bộ dữ liệu Dryad [4].

Mỗi cây cần có bản ghi nguồn, vị trí hình hoặc tệp, tập taxa và cách xác định gốc. Nếu chuyển cây từ hình sang Newick, hai thành viên kiểm tra độc lập. Chỉ dùng cùng tập taxa; mọi thao tác lấy giao tập lá, cắt cây hoặc rút gọn phải được ghi lại. Không tự phân giải đa phân khi thiếu căn cứ.

Nếu mô hình một nút lai không phù hợp, nhóm giữ nguyên kết quả này và phân tích giới hạn mô hình. Không thay đổi cây để ép xuất hiện nghiệm. Trường hợp không xác minh được topology gốc sẽ được ghi nhận và không dùng làm bằng chứng đánh giá độ chính xác.

### 6.3. Chỉ số đánh giá

Thử nghiệm dự kiến trên 4, 5, 6, 8, 10 và 12 taxa, điều chỉnh theo tài nguyên thực tế. Với mỗi kích thước, mục tiêu là ít nhất 20 cặp cây có seed cố định; mỗi cặp chạy 5 lần trên cùng máy để báo cáo trung vị thời gian. Cấu hình máy, phiên bản thư viện và giới hạn chạy phải được lưu cùng kết quả.

Các chỉ số gồm tính hợp lệ của nghiệm, sự trùng khớp tập nghiệm giữa hai phương pháp, số ứng viên sinh ra, số ứng viên qua từng bộ lọc, số nghiệm không đẳng cấu, thời gian chạy và bộ nhớ Python cực đại đo bằng tracemalloc. Bộ nhớ này không đại diện cho toàn bộ RAM của tiến trình. Tỷ lệ giảm ứng viên được tính bằng 100 × (1 − C_cấu_trúc / C_vét_cạn) khi C_vét_cạn > 0.

Trường hợp hết thời gian hoặc bộ nhớ được ghi là chưa hoàn tất, không được tính là không có nghiệm. Dữ liệu nhỏ được liệt kê đầy đủ là cơ sở kiểm tra tính đầy đủ; dữ liệu lớn hơn dùng để đánh giá khả năng mở rộng.

## 7. Cấu trúc thư mục và quản lý dự án

```text
phylogenetic-network/
├── README.md
├── docs/
│   ├── proposal/          # Proposal và bản Word để nộp
│   ├── theory/            # Định nghĩa, chứng minh, giả mã
│   └── report/            # Báo cáo cuối kỳ
├── data/
│   ├── raw/               # Dữ liệu gốc, không sửa trực tiếp
│   │   └── heliconius/
│   ├── processed/         # Newick đã chuẩn hóa
│   └── simulated/         # Cây, mạng nguồn, seed và cấu hình
├── src/
│   └── phylo_network/     # Các module Python của project
├── tests/                 # Kiểm thử đầu vào, validator và tìm kiếm
│   └── fixtures/          # Các ví dụ nhỏ có đáp án kiểm chứng
├── notebooks/             # Minh họa và phân tích kết quả
├── scripts/               # Lệnh chạy thí nghiệm và tạo dữ liệu
├── results/
│   ├── tables/            # Số liệu CSV
│   ├── figures/           # Hình cây, mạng và biểu đồ
│   └── logs/              # Nhật ký chạy và cấu hình
└── slides/                # Slide thuyết trình
```

Các module dự kiến trong src/phylo_network gồm io.py (đọc và chuẩn hóa cây), validators.py (kiểm tra mạng), displayed.py (sinh và so sánh cây), exhaustive.py và guided.py (hai phương pháp tìm kiếm), isomorphism.py (loại trùng), visualize.py (vẽ cây và mạng). Đây là phân chia trách nhiệm dự kiến; chỉ tạo module khi bắt đầu cài đặt.

Dữ liệu gốc được giữ nguyên, dữ liệu chuẩn hóa được tạo bằng script có thể chạy lại. Mỗi bộ dữ liệu cần mô tả nguồn, quy trình xử lý và điều kiện sử dụng. Kết quả gắn với mã lần chạy, seed và phiên bản mã nguồn. Notebook gọi lại module trong src để tránh sao chép thuật toán. Khi bắt đầu lập trình, nhóm bổ sung tệp quản lý phụ thuộc và chốt phiên bản môi trường.

## 8. Kế hoạch thực hiện và phân công

Kế hoạch tương đối gồm 6 tuần, điều chỉnh theo lịch nộp chính thức của học phần.

| Tuần | Công việc trọng tâm | Sản phẩm kiểm tra được |
|---|---|---|
| 1 | Đọc tài liệu; chốt mô hình, tính duy nhất và quy ước | Định nghĩa bài toán, danh mục nguồn |
| 2 | Chuẩn hóa Newick; chuẩn bị dữ liệu mô phỏng và Heliconius | Bộ dữ liệu, bản ghi nguồn, parser |
| 3 | Cài bộ kiểm tra, displayed trees và vét cạn | Phương pháp cơ sở chạy được trên ví dụ nhỏ |
| 4 | Cài tìm kiếm theo cấu trúc; phân tích tính đầy đủ | Mã nguồn và đối chiếu tập nghiệm |
| 5 | Chạy thí nghiệm; tổng hợp số liệu và trực quan hóa | Bảng kết quả, biểu đồ, nhật ký |
| 6 | Hoàn thiện báo cáo, notebook và slide; chạy lại demo | Bộ sản phẩm có thể tái lập |

| Thành viên | Trách nhiệm chính | Tỷ lệ dự kiến |
|---|---|---:|
| 1 | Lý thuyết, mô hình, validator, lập luận đúng đắn | 25% |
| 2 | Nguồn dữ liệu, Newick, mô phỏng và mô tả dữ liệu | 25% |
| 3 | Hai thuật toán tìm kiếm, loại trùng, độ phức tạp | 25% |
| 4 | Displayed trees, kiểm thử, đo hiệu suất, trực quan hóa | 25% |

Các thành viên cùng viết báo cáo, kiểm tra chéo kết quả và chuẩn bị thuyết trình. Thành viên 1 và 3 đối chiếu lập luận với mã; thành viên 2 và 4 kiểm tra độc lập dữ liệu thực nghiệm. Mỗi phần việc cần có ví dụ chạy và tiêu chí hoàn thành trước khi tích hợp.

## 9. Sản phẩm, tiêu chí hoàn thành và rủi ro

Project hoàn thành khi có: chương trình nhận hai cây Newick và trả nghiệm hoặc thông báo đúng phạm vi; bộ kiểm tra cấu trúc và thời gian; hai phương pháp tìm kiếm có đối chiếu trên dữ liệu nhỏ; dữ liệu mô phỏng có nguồn sinh; hồ sơ xử lý topology Heliconius; bảng thực nghiệm; notebook demo; báo cáo và slide. README phải hướng dẫn cài môi trường, chạy ví dụ và tái lập các bảng kết quả chính.

Nếu phương pháp cắt tỉa chưa được chứng minh đầy đủ, nhóm ghi rõ là heuristic và công bố các trường hợp bỏ sót tìm được. Nếu không xử lý kịp dữ liệu lớn, ưu tiên tính đúng đắn và tái lập trên dữ liệu nhỏ. Trường hợp Heliconius không có nghiệm hoặc không đủ dữ liệu xác minh vẫn được báo cáo trung thực; kết quả cốt lõi của project dựa trên bộ mô phỏng có đáp án kiểm chứng.

## 10. Tài liệu tham khảo

[1] Willson, S. J. (2010). Properties of normal phylogenetic networks. Bulletin of Mathematical Biology, 72, 340–358. https://doi.org/10.1007/s11538-009-9449-z

[2] Bordewich, M., Linz, S., & Semple, C. (2026). When is a set of phylogenetic trees displayed by a normal network? Journal of Computer and System Sciences, 160, 103811. https://doi.org/10.1016/j.jcss.2026.103811. Bản toàn văn tham khảo: https://arxiv.org/abs/2407.06638

[3] Thawornwattana, Y., Seixas, F., Yang, Z., & Mallet, J. (2022). Full-likelihood genomic analysis clarifies a complex history of species divergence and introgression: The example of the erato-sara group of Heliconius butterflies. Systematic Biology, 71(5), 1159–1177. https://doi.org/10.1093/sysbio/syac009

[4] Thawornwattana, Y., Seixas, F., Yang, Z., & Mallet, J. (2022). Full-likelihood genomic analysis clarifies a complex history of species divergence and introgression: The example of the erato-sara group of Heliconius butterflies [Dataset]. Dryad. https://doi.org/10.5061/dryad.dfn2z3526
