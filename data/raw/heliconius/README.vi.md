# Dữ liệu nguồn Heliconius và thông tin xuất xứ

Tiếng Việt | [English](README.md)

Đây là các tệp nghiên cứu công khai, được giữ nguyên để dùng cho trường
hợp ứng dụng sinh học trong đề xuất project. Chúng tách biệt với các ví dụ
nhân tạo A/B/C của project.

## Nguồn

Thawornwattana, Y., Seixas, F., Yang, Z. và Mallet, J. (2022),
*Full-likelihood genomic analysis clarifies a complex history of species
divergence and introgression: the example of the erato-sara group of
Heliconius butterflies*.

- Bài báo: [10.1093/sysbio/syac009](https://doi.org/10.1093/sysbio/syac009).
- Bộ dữ liệu trong đề xuất: [Dryad, 10.5061/dryad.dfn2z3526](https://datadryad.org/dataset/doi:10.5061/dryad.dfn2z3526).
- Nơi tải: [dữ liệu Zenodo của tác giả được liên kết, phiên bản 5639716](https://zenodo.org/records/5639716).
- Tài liệu bổ sung cập nhật: [Zenodo, phiên bản 5941161](https://zenodo.org/records/5941161).

API tải của Dryad yêu cầu xác thực trong phiên làm việc này; metadata
công khai của nó liên kết đến bản dữ liệu Zenodo. Bộ tải dùng liên kết
tệp công khai của bản đó và so sánh từng tệp gốc với checksum SHA-256
trong danh mục tệp phiên bản 161794 của Dryad. Hash khớp chứng minh các
byte giống hệt tệp Dryad, không phải bản thay thế đã qua xử lý mới.
Tài liệu bổ sung riêng trên Zenodo là phiên bản 5941161; không tải các
tệp bổ sung cũ đi kèm bản ghi 5639716.

Metadata Dryad ghi giấy phép CC0-1.0. Các bản ghi dữ liệu và tài liệu bổ
sung Zenodo ghi CC-BY-4.0. Giữ thông tin ghi công tác giả và các liên kết
phiên bản cụ thể ở trên. Các script của project không tạo ra dữ liệu nguồn này.

## Các tệp đã tải

| Tệp | Số byte | Vai trò |
|---|---:|---|
| `README.txt` | 607 | Mô tả bộ dữ liệu gốc của tác giả |
| `3s.tar.gz` | 176,756,967 | Đầu vào gốc cho các phân tích 3s |
| `bpp-all-loci.tar.gz` | 41,542,495 | Đầu vào BPP gốc dùng toàn bộ locus |
| `bpp-block100.tar.gz` | 41,881,086 | Đầu vào BPP gốc chia thành các khối 100 locus |
| `bpp-block200.tar.gz` | 41,714,215 | Đầu vào BPP gốc chia thành các khối 200 locus |
| `supplement/erato-gene-flow.SI.pdf` | 3,653,789 | Phương pháp, hình và bảng bổ sung đã cập nhật |
| `supplement/tables.xlsx` | 125,971 | Các bảng bổ sung đã cập nhật |

Tổng: 305,675,130 byte, khoảng 305,7 MB hoặc 291,5 MiB.
`download_manifest.json` ghi thời điểm tải, URL nguồn, kích thước tệp,
checksum do kho công bố và hash SHA-256 của từng tệp đã tải. Các tệp
Dryad gốc được kiểm tra bằng SHA-256; tệp bổ sung dùng checksum MD5
Zenodo công bố, đồng thời lưu thêm SHA-256 tính cục bộ.

Xem [bản dịch mô tả gốc của tác giả](README.source.vi.md) nếu cần đọc
nội dung `README.txt` bằng tiếng Việt; tệp gốc được giữ nguyên.

## Tái lập hoặc kiểm tra các tệp tải

Từ thư mục gốc repository, khi có kết nối Internet công khai:

```powershell
.\.venv\Scripts\python.exe scripts/download_heliconius.py
```

Bộ tải chỉ cần thư viện chuẩn Python. Nó cố định phiên bản bản ghi nguồn,
kiểm tra kích thước và checksum, bỏ qua tệp đã được xác minh, và từ chối
ghi đè tệp hoàn chỉnh hiện có nếu khác nguồn. Tệp tải chưa hoàn tất có
hậu tố `.part` và chưa dùng được như dữ liệu nguồn; chạy lại sẽ tải lại
tệp đó từ đầu. Các archive được giữ nguyên ở dạng nén.

Các tệp tải lớn `*.tar.gz` và tệp tạm `*.part` được Git bỏ qua. Giữ tài
liệu xuất xứ này, bộ tải và manifest cùng project để có thể tải lại archive.

## Quan hệ với đầu vào tái dựng

README gốc của tác giả mô tả sáu loài: H. erato demophoon, H. himera,
H. hecalesia formosus, H. telesiphe telesiphe, H. demeter và H. sara
magdalena. Đầu vào 3s còn dùng H. melpomene làm nhóm ngoài (outgroup).

Các archive là đầu vào của phân tích hệ gen gốc. Không truyền trực tiếp
chúng cho CLI nhận hai tệp Newick của project. Đề xuất chọn cây i
(được đa số dữ liệu nhiễm sắc thể thường hỗ trợ) và cây ii (được đa số
dữ liệu nhiễm sắc thể Z hỗ trợ) đã công bố làm topology cho trường hợp
ứng dụng; xem Hình 2 của bài báo và các bảng bổ sung. Chưa có cặp
Newick sẵn dùng cho project được kiểm chứng; bước tải này chưa cung cấp cặp đó.

Cập nhật 15/12/2026: bảng bổ sung S6/S7 trong `supplement/tables.xlsx` chứa
cây loài MAP (BPP, phân tích A01) cho từng khối 100/200 locus, đánh chỉ số
i–x theo Hình 2. `scripts/prepare_heliconius_pairs.py` kiểm tra SHA-256 của
tệp này theo manifest, trích nguyên văn các cây đó và chọn cặp cho benchmark
vào `data/processed/heliconius/`. Chỉ cần phần bổ sung thì chạy bộ tải với
`--supplement-only` (bỏ qua ~300 MB archive; manifest ghi `verified_this_run`
cho từng tệp và giữ SHA-256 đã biết của tệp không tải lại).

Trước khi đưa cặp cây vào `data/processed/`, ghi vị trí hình hoặc bảng/tệp
chính xác cho mỗi topology, ánh xạ rõ các nhãn loài và cách xác định gốc
trong công bố. Nếu phải chép cây từ hình, đề xuất yêu cầu hai thành viên
kiểm tra độc lập. Ghi lại mọi thao tác cắt cây hoặc chuẩn hóa nhãn và
giữ nguyên các bản gốc ở đây. Không sửa cây đã công bố để ép có nghiệm
một nút lai.
