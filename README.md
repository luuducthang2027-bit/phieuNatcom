# Tool Kiểm soát Phiếu Xuất Nhập – Natcom

## Gồm những gì
- `web/`: giao diện, chạy trên GitHub Pages, dùng được trên điện thoại và máy tính. Gồm `index.html`, `i18n.js`, `core.js`, `scan.js`, `more.js`.
- `AppsScript/Code.gs` và `appsscript.json`: máy chủ Google Apps Script, lưu dữ liệu vào Google Sheet và lưu file vào Drive.

## Cài đặt (khoảng 10 phút)

### 1. Tạo máy chủ Apps Script
1. Vào https://script.google.com, chọn **New project**, đặt tên "Phieu xuat nhap Natcom". Đăng nhập bằng tài khoản luuducthang2027@gmail.com.
2. Dán toàn bộ nội dung `Code.gs` vào file Code.gs.
3. Bật Drive API cho phần đọc chữ (OCR) dự phòng: ở mục **Services** bấm **+**, chọn **Drive API**, rồi **Add**.
4. Chọn hàm `caiDatLanDau` rồi bấm **Run**, cấp quyền Drive, Sheet và Docs khi được hỏi.
   Tool sẽ tự tạo Google Sheet **"Phiếu xuất nhập - Dữ liệu"** trong thư mục *Ảnh Phiếu xuất nhập và BB*, gồm các tab Phieu, Users, Config, DanhBa, Log. Danh bạ WhatsApp được lấy sẵn từ tab BenNhan.
5. Bấm **Deploy**, chọn **New deployment**, loại **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Bấm Deploy rồi copy link kết thúc bằng `/exec`.

### 2. Đưa giao diện lên GitHub
1. Tạo repo mới, ví dụ `phieuNatcom`, rồi tải 5 file trong thư mục `web/` lên.
2. Mở `index.html`, tìm dòng `const API_URL_DEFAULT = '';` rồi dán link `/exec` vào giữa hai dấu nháy. Nếu chưa dán ở đây, admin vẫn dán được ở mục "Link Web App" trên màn hình đăng nhập.
3. Vào Settings, chọn Pages, chọn nhánh **main** thư mục **/(root)**. Link app sẽ có dạng `https://luuducthang2027-bit.github.io/phieuNatcom/`.

### 3. Đăng nhập lần đầu
- Tài khoản: **admin**. Mật khẩu lần đầu do máy chủ sinh ngẫu nhiên, xem ở Nhật ký thực thi của Apps Script.
- Nhân viên tự bấm **Đăng ký**. Admin vào tab **Thêm → Người dùng & phân quyền** để chọn quyền cho từng người:
  - Kế toán: được tích, import, chụp ảnh.
  - Chỉ xem.
  - Khóa.

## Quy định đang cài (admin sửa được trong tab Thêm → Cài đặt)
| Mục | Giá trị |
|---|---|
| Hạn thủ kho nộp phiếu | 2 ngày |
| Hạn người nhận trả phiếu | 6 ngày |
| Cần bản người nhận trả | Phiếu xuất, Biên bản (phiếu nhập chỉ cần bản thủ kho) |
| Tự đăng xuất | sau 5 phút không thao tác |

## Cách dùng hằng ngày
1. **Import**: vào tab Thêm, chọn Import_Summary.xls và Export_Summary.xls tải từ hệ thống (chọn cùng lúc được). Import lại nhiều lần không làm mất dấu tích.
2. **Biên bản**: bấm "Đồng bộ biên bản". Tool đọc tab BienBan và tạo phiếu BB-số.
3. **Tìm & tích**: gõ số phiếu hoặc vài số cuối, bấm ô *Phiếu thủ kho* hoặc *Người nhận trả*. Dữ liệu tự lưu vào Google Sheet.
4. **Chụp phiếu**: chụp liên tục, giữ máy yên là tool tự chụp. Có 3 chế độ: Siêu nét, Đen trắng, Màu gốc. Tool đọc mã vạch trên phiếu và chặn lưu khi sai phiếu.
5. **Tách PDF**: chọn file scan nhiều phiếu. Tool đọc mã vạch từng trang, tách file theo phiếu và lưu Drive với tên `PXKFIN_NAT-26-002036_ThuKho.pdf` trong thư mục theo tháng, rồi tích một lần cho cả lô.
   - Trang không có mã (biên bản bàn giao kèm theo) tự gộp vào phiếu đứng sau nó trong cùng file, hoặc phiếu đứng trước nếu nằm cuối file. Kế toán chọn lại được.
6. **Báo cáo → Theo người**: danh sách ai đang nợ phiếu. Chọn ngôn ngữ HT, EN hoặc VI rồi bấm **WhatsApp**: tin nhắn soạn sẵn kèm danh sách số phiếu sẽ mở ra để gửi.

Số WhatsApp lấy từ tab **DanhBa** trong Sheet dữ liệu. Admin sửa trực tiếp ở đó. Cột `chinh = 1` là người nhận nhắc chính của chi nhánh.
