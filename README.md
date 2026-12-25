# Núp!

Trốn tìm biến hình 3D cho 4-10 người. Mở link là chơi, không cài đặt, không cần máy chủ riêng.

![Tám map trong game](docs/maps.jpg)

- **8 map**: Văn phòng, Siêu thị mini, Cà phê sân vườn, Kho hàng, Chợ Tết, Trường học, Nhà phố, Bãi biển. Mỗi map rộng khoảng 2.000 m², **hình dạng mỗi ván một khác** với khu nhô ra, góc vát và vách xiên, **có tầng lầu** với hai cầu thang nhìn xuống sảnh thông tầng, có hẻm gãy khúc và nhiều lối thông nhau. Mỗi ván đổi một map, phòng ốc và đồ đạc xáo trộn lại từ đầu.
- **128 món đồ** để biến thành, mỗi món có 3 kiểu màu.
- Người trốn có 25 giây để biến hình. Thợ săn có 150 giây để tìm. Ở chế độ gốc, ai bị bắt thì thành thợ săn. 4-5 người có 1 thợ săn, 6-8 người có 2, 9-10 người có 3.
- Một trận 4 ván mất khoảng 13 phút. Thiếu người thì bot vào thay, có 3 mức khó.
- **Lộ bóng**: cứ một lúc, từng người trốn bị thợ săn nhìn thấy bóng đỏ xuyên tường trong 2,5 giây, mỗi người một thời điểm khác nhau. Người bị lộ được báo ngay. Không cần loa hay tai nghe vẫn chơi đủ.
- **Ảnh đại diện**: bấm vào ô ảnh cạnh tên để chọn ảnh từ máy hoặc một hình có sẵn. Ảnh được thu nhỏ ngay trên máy bạn, chỉ gửi cho người trong phòng, và hiện ở phòng chờ, thanh trên, bảng điểm và bản đồ nhỏ.
- Phím `E` khóa đứng yên: lỡ chạm phím hay lăn chuột cũng không nhúc nhích, máy quay vẫn xoay. Phím `M` phóng to bản đồ.
- Đang chơi thì con trỏ chuột ẩn hẳn. `Esc` mở menu tạm nghỉ và hiện lại con trỏ, `N` tắt tiếng.
- Điện thoại luôn chơi màn hình ngang, kể cả khi máy đang khóa xoay. Cần iOS 16 hoặc Android có Chrome từ bản 105.
- Phím `` ` `` (dưới Esc) là báo động: **mọi máy trong phòng** cùng hiện bảng tính và ván tạm dừng. Bấm `` ` `` nhiều lần vẫn chỉ là bật. An toàn rồi thì bấm `Esc` để thoát ở máy mình. Điện thoại thì chạm nút **Báo động** ở góc trên (hoặc đặt 3 ngón tay cùng lúc), thoát bằng nút **Xong** trên bảng tính. Khi mọi người đã quay lại, hoặc quá nửa đã quay lại và chờ thêm 20 giây, game đếm ngược 3 giây rồi chơi tiếp. Ai bấm cũng được, không riêng chủ phòng, và luật này luôn bật.

## Chế độ chơi

Chủ phòng chọn ở phòng chờ. Chọn **Ngẫu nhiên** thì mỗi ván một chế độ, không lặp hai ván liền.

| Chế độ | Nội dung |
|---|---|
| Lây lan | Luật gốc: ai bị bắt thì thành thợ săn |
| Giải cứu | Bị bắn thì đóng băng 15 giây. Biển cứu hộ hiện ngay trên màn hình đồng đội, chỉ hướng, khoảng cách và số giây còn lại; người bị băng bấm chuột để kêu cứu. Đứng cạnh 2 giây là cứu được. Người cứu: +40 điểm, hồi đủ kỹ năng, chạy nhanh 4 giây. Người được cứu: +15 điểm, hồi đủ kỹ năng, 3 giây an toàn. Không ai cứu, hoặc bị bắt lần hai, thì thành thợ săn. Không còn ai tự do thì thợ săn thắng |
| Nhặt sao | Người trốn chạy qua sao để nhặt. Mỗi sao: +20 điểm, hồi một kỹ năng, chạy nhanh 4 giây, 15 giây không bị lộ bóng. Cứ đủ một phần ba số sao thì cả đội nhìn thấy thợ săn 8 giây (Mắt thần). Gom đủ 11-15 sao tùy cỡ phòng là thắng ngay, hết giờ mà chưa đủ thì thợ săn thắng. Mỗi lần nhặt có tiếng động, và sao để lâu sẽ dời chỗ |

## Luật thêm, chủ phòng bật tắt được

| Luật | Nội dung |
|---|---|
| Đổi đồ bắt buộc | Mỗi hình chỉ giữ được 30, 45 hoặc 60 giây. Hết hạn thì máy tự đổi sang món ngẫu nhiên. Người chơi chỉ tự biến hình được trong giờ trốn, hoặc ngay sau khi được cứu |
| Mồi giả (F) | Để lại bản sao của mình. Thợ săn bắn trúng thì khựng, chủ mồi được 25 điểm. Hồi lại đúng bằng hạn đổi đồ của phòng (30, 45 hoặc 60 giây, tắt luật đổi đồ thì 45). Mỗi người chỉ có một mồi trên map, đặt mồi mới thì mồi cũ biến mất |
| Bom khói (G) | Có sẵn một quả. Che mắt thợ săn trong 10,5 mét suốt 5 giây, ai chạy vào khói cũng bị mù. Mỗi ván có thêm 2 quả rơi trên map ở hai lúc khác nhau: cả hai phe đều thấy, chỉ người trốn nhặt được, mang tối đa 3 quả |
| Máy dò (F, thợ săn) | Đếm số món đáng ngờ trong 10-12 mét, kể cả mồi giả |
| Đạn có hạn | Mặc định tắt. Thợ săn có 6 viên, bắt được người thì đầy lại. Bắn hết thì tự thay băng trong 4 giây, và người trốn cùng tầng trong 13 mét giật mình lộ bóng (tối đa 18 giây một lần). Đổi lại người trốn phải đổi đồ sớm hơn 20% và lộ bóng dày hơn một chút |
| Sự kiện bất ngờ | Mỗi ván một lần: cúp điện (tối đen 15 giây, thợ săn phải soi đèn pin), tổng đổi đồ hoặc điểm danh |

Nhịp dò của thợ săn và nhịp lộ bóng của người trốn tự chỉnh theo số người, để hai phe gần cân nhau ở mọi cỡ phòng. Hệ số nằm ở `AID` trong `src/core/game.js`.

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

Mã nằm trong `src/`, bản đóng gói nằm ở `docs/index.html`. `npm test` kiểm tra map, cách kê đồ, lộ bóng và bom khói, tầng lầu, gầm thang, tường chéo, mô hình và mô phỏng cân bằng với bot. Thêm map mới bằng một tệp trong `src/core/themes/`, rồi khai báo ánh sáng và màu trong `src/view/look.js`.

Mã nguồn theo giấy phép MIT. Phông chữ Be Vietnam Pro theo giấy phép OFL.
