# Khủng Long Đại Chiến: MOBA 5 đấu 5

Game MOBA 3D chạy ngay trên trình duyệt. Góc nhìn thứ ba từ trên cao, ba đường, rừng, trụ, cửa hàng. Mười khủng long, năm vai trò. Chơi một mình với bot hoặc mời tối đa 10 người vào cùng phòng.

## Chạy thử

```bash
npm install
npm run dev
```

Lệnh khác: `npm test` (kiểm thử luật chơi), `npm run build` (bản phát hành trong `dist`), `npm run preview` (xem bản phát hành).

## Mười khủng long

| Vai trò | Khủng long | Loài | Nguyên tố |
| --- | --- | --- | --- |
| Sát thủ | Dạ Trảo | Velociraptor | Bóng tối |
| Sát thủ | Lôi Nha | Utahraptor | Sấm sét |
| Đỡ đòn | Thạch Giáp | Ankylosaurus | Đất đá |
| Đỡ đòn | Băng Giác | Triceratops | Băng |
| Đấu sĩ | Hỏa Vương | Tyrannosaurus Rex | Lửa |
| Đấu sĩ | Thủy Bá | Spinosaurus | Nước |
| Xạ thủ | Độc Mào | Dilophosaurus | Độc |
| Xạ thủ | Thiết Gai | Kentrosaurus | Kim loại |
| Hồi máu | Quang Ca | Parasaurolophus | Ánh sáng |
| Hồi máu | Mộc Linh | Therizinosaurus | Cây cỏ |

Mỗi con có một nội tại và bốn chiêu riêng.

## Điều khiển

Mặc định dùng được cả WASD và chuột phải cùng lúc.

| Phím | Tác dụng |
| --- | --- |
| W A S D | Đi theo hướng |
| Chuột phải | Đi tới chỗ trỏ, hoặc đánh kẻ địch đang trỏ vào |
| Chuột trái | Đánh. Giữ để đánh liên tục, vừa đi vừa đánh được |
| Q F E R | Bốn chiêu. Giữ để xem tầm, thả để tung |
| Shift + phím chiêu | Nâng chiêu |
| 1, 2, 3 | Tốc Biến, Hồi Phục, quả hồi máu |
| X, B, P, G, Tab | Dừng, về nhà, cửa hàng, báo hiệu, bảng điểm |

Trong Cài đặt có kiểu thứ hai: chỉ đi bằng chuột phải, chiêu nằm ở Q W E R, phép ở D F. Trên điện thoại dùng cần ảo và nút chiêu.

## Chơi cùng bạn bè

1. Bấm **Tạo phòng với bạn bè**. Bảng mời hiện mã phòng, link và mã QR.
2. Gửi link qua Zalo, Messenger, hoặc đọc mã cho bạn bè nhập vào ô **Mã phòng**.
3. Mỗi người chọn khủng long và đội. Chủ phòng bấm **Bắt đầu trận**. Chỗ trống do bot chơi.

Bạn bè vào muộn sẽ thế chỗ một bot. Chủ phòng thoát thì người vào sớm nhất tiếp quản trận đấu.

Phòng chạy ngang hàng (WebRTC) nên không cần máy chủ riêng. Các máy tìm nhau qua các relay Nostr và MQTT công cộng. Game chưa có máy chủ TURN: vài mạng 4G hoặc mạng công ty chặn kết nối ngang hàng thì sẽ không vào được phòng.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `src/sim` | Luật chơi, không phụ thuộc hình ảnh: bản đồ, tướng, đồ, lính, bot |
| `src/game` | Hiển thị đơn vị, camera, điều khiển, sương mù |
| `src/world` | Địa hình, nước, cây cối, công trình, bầu trời |
| `src/fx` | Hiệu ứng chiêu, hạt, hậu kỳ |
| `src/ui` | Giao diện trong trận, thực đơn, cửa hàng |
| `src/net`, `src/session.js` | Phòng chơi chung |
| `tools` | Đấu thử giữa các bot, vẽ bản đồ, dựng mô hình |

Chỉnh độ khó của bot ở `LEVELS` trong `src/sim/bot.js`. Chỉnh sức mạnh khủng long ở `src/sim/champs.js`. Sau khi chỉnh, chạy `node tools/match.mjs 12 0 0` để cho bot đấu thử 12 trận.

Thử phòng chơi mà không cần internet: chạy `node tools/relay.mjs`, rồi mở game với `?net=nostr&relay=ws://localhost:7777`.

Mô hình khủng long được dựng bằng code trong `tools/dino`.
