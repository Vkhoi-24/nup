# Núp!

Trốn tìm biến hình 3D trong văn phòng cho 6-10 người. Mở link là chơi, không cài đặt, không cần máy chủ riêng.

- Người trốn có 25 giây để biến thành một món đồ. Thợ săn có 150 giây để tìm.
- Ai bị bắt thì thành thợ săn. Một trận 4 ván mất khoảng 13 phút.
- Thiếu người thì bot vào thay. Map văn phòng xáo trộn lại sau mỗi ván.
- Phím `` ` `` (dưới Esc) hiện bảng tính che màn hình. Điện thoại thì chạm 3 ngón tay.

## Đưa lên mạng bằng GitHub Pages

1. Vào **Settings → Pages** của kho mã này.
2. Mục **Source** chọn **Deploy from a branch**, nhánh `main`, thư mục `/docs`, rồi bấm **Save**.
3. Khoảng một phút sau, link nằm ở đầu trang đó, dạng `https://<tài khoản>.github.io/<tên kho>/`.

## Các máy nối với nhau thế nào

Máy của người tạo phòng giữ luật chơi. Các máy khác nối tới đó bằng một trong hai đường:

1. **Trực tiếp** (WebRTC, thư viện [Trystero](https://github.com/dmotz/trystero)): nhanh nhất, không qua máy trung gian. Trạm Nostr công cộng chỉ giúp các máy tìm thấy nhau.
2. **Dự phòng** qua trạm MQTT công cộng, khi mạng chặn đường trực tiếp. Dữ liệu được mã hóa bằng mã phòng. Các trạm này miễn phí và không cam kết luôn hoạt động.

Người tạo phòng thoát thì người vào sớm nhất tự tiếp quản. Nút **Kiểm tra mạng** ở trang đầu cho biết mạng đang dùng đi được đường nào.

## Sửa mã

```bash
npm install
```
```bash
npm run build
```

Mã nằm trong `src/`, bản đóng gói nằm ở `docs/index.html`. `npm test` chạy kiểm tra map và mô phỏng cân bằng với bot.

Mã nguồn theo giấy phép MIT. Phông chữ Be Vietnam Pro theo giấy phép OFL.
