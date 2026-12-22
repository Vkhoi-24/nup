# Núp!

Trốn tìm biến hình 3D cho 6-10 người. Mở link là chơi, không cài đặt, không cần máy chủ riêng.

![Tám map trong game](docs/maps.jpg)

- **8 map**: Văn phòng, Siêu thị mini, Cà phê sân vườn, Kho hàng, Chợ Tết, Trường học, Nhà phố, Bãi biển. Mỗi ván đổi một map, đồ đạc xáo trộn lại từ đầu.
- **128 món đồ** để biến thành, mỗi món có 3 kiểu màu.
- Người trốn có 25 giây để biến hình. Thợ săn có 150 giây để tìm. Ai bị bắt thì thành thợ săn.
- Một trận 4 ván mất khoảng 13 phút. Thiếu người thì bot vào thay, có 3 mức khó.
- Phím `` ` `` (dưới Esc) hiện bảng tính che màn hình. Điện thoại thì chạm 3 ngón tay.

## Luật thêm, chủ phòng bật tắt được

| Luật | Nội dung |
|---|---|
| Đổi đồ bắt buộc | Mỗi hình chỉ giữ được 30, 45 hoặc 60 giây. Tự đổi thì đồng hồ tính lại, để hết giờ thì máy chọn món ngẫu nhiên |
| Mồi giả (F) | Để lại bản sao của mình. Thợ săn bắn trúng thì khựng 2 giây, chủ mồi được 25 điểm |
| Bom khói (G) | Che mắt thợ săn trong 7 mét khoảng 2,6 giây |
| Máy dò (F, thợ săn) | Đếm số món đáng ngờ trong 10 mét, kể cả mồi giả |
| Sự kiện bất ngờ | Mỗi ván một lần: cúp điện, tổng đổi đồ hoặc điểm danh |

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

Mã nằm trong `src/`, bản đóng gói nằm ở `docs/index.html`. `npm test` kiểm tra map, mô hình và mô phỏng cân bằng với bot. Thêm map mới bằng một tệp trong `src/core/themes/`, rồi khai báo ánh sáng và màu trong `src/view/look.js`.

Mã nguồn theo giấy phép MIT. Phông chữ Be Vietnam Pro theo giấy phép OFL.
