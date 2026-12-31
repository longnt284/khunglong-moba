# Khủng Long Đại Chiến: MOBA 5 đấu 5

Game MOBA 3D chạy ngay trên trình duyệt. Góc nhìn thứ ba từ trên cao, ba đường, rừng, trụ, cửa hàng. Hai mươi khủng long, năm vai trò, 87 món đồ trong chín nhánh. Chơi một mình với bot hoặc mời tối đa 10 người vào cùng phòng.

## Chạy thử

```bash
npm install
npm run dev
```

Lệnh khác: `npm test` (kiểm thử luật chơi), `npm run build` (bản phát hành trong `dist`), `npm run preview` (xem bản phát hành).

## Hai mươi khủng long

| Vai trò | Khủng long | Loài | Lối đánh |
| --- | --- | --- | --- |
| Sát thủ | Dạ Trảo | Velociraptor | Bóng đêm có vuốt. Luôn tìm đường ra sau lưng con mồi. |
| Sát thủ | Lôi Nha | Utahraptor | Tia chớp sống. Lao vào, phóng điện rồi giật lùi về chỗ cũ. |
| Sát thủ | Huyết Nha | Allosaurus | Ngửi thấy máu là không buông. Rạch vết thương rồi hút cạn. |
| Sát thủ | Vũ Ảnh | Microraptor | Bốn cánh, trăm lưỡi lông. Rải lông khắp nơi rồi gọi tất cả về. |
| Đỡ đòn | Thạch Giáp | Ankylosaurus | Tảng đá biết lăn. Cuộn tròn lao vào rồi quật chùy đuôi. |
| Đỡ đòn | Băng Giác | Triceratops | Bức tường băng. Chặn đạn cho đồng đội, nhốt cả đội địch trong vòng băng. |
| Đỡ đòn | Nham Lân | Stegosaurus | Lưng là lò nung. Càng bị đánh càng nóng, càng nóng càng nguy hiểm. |
| Đỡ đòn | Sơn Vương | Brachiosaurus | Ngọn núi biết đi. Đứng cạnh nó là an toàn. |
| Đấu sĩ | Hỏa Vương | Tyrannosaurus Rex | Bạo chúa lửa. Càng mất máu càng điên. |
| Đấu sĩ | Thủy Bá | Spinosaurus | Chúa tể dòng sông. Đi tới đâu nước ngập tới đó. |
| Đấu sĩ | Cuồng Ngưu | Carnotaurus | Hai sừng, một đường thẳng. Chạy càng lâu húc càng đau. |
| Đấu sĩ | Thiết Đầu | Pachycephalosaurus | Võ sĩ húc đầu. Chiêu nối đòn, đòn nối chiêu. |
| Xạ thủ | Độc Mào | Dilophosaurus | Bắn nọc từ xa. Độc ngấm dần rồi lây sang cả đám. |
| Xạ thủ | Thiết Gai | Kentrosaurus | Bắn gai thép ghim vào con mồi rồi rút ra một lượt. |
| Xạ thủ | Phi Sa | Gallimimus | Tay súng chạy bộ. Đứng yên là phí. |
| Xạ thủ | Tinh Tiễn | Amargasaurus | Pháo đài sao băng. Bắn chậm, phát nào ra phát đó. |
| Hồi máu | Quang Ca | Parasaurolophus | Nhạc trưởng ánh sáng. Mỗi chiêu thứ ba là một nốt cao. |
| Hồi máu | Mộc Linh | Therizinosaurus | Thần rừng vuốt dài. Trồng hoa chữa lành khắp trận địa. |
| Hồi máu | Mẹ Trứng | Oviraptor | Bà mẹ của cả đàn. Đàn con cắn địch, quả trứng cứu mạng. |
| Hồi máu | Hiền Trượng | Iguanodon | Trưởng lão nhựa hổ phách. Chữa bền, giữ chân giỏi, khó hạ. |

Mỗi con có một nội tại, bốn chiêu, trang phục và ba lối lên đồ riêng.

## Đánh thường và canh lính

- Vòng mảnh quanh bạn là tầm đánh. Vòng dưới chân mỗi con là đúng thân của nó: hai vòng chạm nhau thì đánh tới.
- Thanh dưới máu của bạn là nhịp đánh. Phần cam là lúc vung đòn, đi mất trước vạch trắng thì mất đòn. Phần sáng là chờ đòn kế. Vàng là sẵn sàng.
- Game không báo lúc nào một đòn là đủ. Mỗi vạch trên thanh máu lính là 100 máu, so với sát thương của bạn mà canh.
- **Chuỗi đòn cuối**: từ con lính thứ ba liên tiếp, mỗi con thêm 1 đến 4 vàng, cứ mười con thêm 20 vàng. Để lỡ một con trong tầm đánh hoặc vừa đánh trúng thì chuỗi về 0. Đồng đội ăn, hoặc bạn đang bị tướng đánh hay khống chế, thì không tính là lỡ.

## Đi rừng

- Mua **Trứng Thợ Săn** lúc đầu trận. Phép Hồi Phục đổi thành **Kết Liễu**: sát thương chuẩn lên một quái rừng, rồng hay baron, hồi 50 giây.
- Trứng làm bạn đánh quái đau hơn và hồi máu, đổi lại lính chỉ cho 60% vàng. Dọn đủ 15 bãi (rồng, baron tính bằng ba) thì trứng nở: ô đồ trống lại, lính cho đủ vàng, Kết Liễu mạnh thêm 150.
- Quái ra ở giây 35. Bãi thường mọc lại sau 85 giây, Sương Long và Hỏa Long sau 130 giây. Bản đồ nhỏ đếm giây bãi của đội bạn. Bãi bên kia bị dọn mà đội bạn không thấy thì vẫn hiện như còn.
- Đội không có người đi rừng thì một bot đi. Có người mua trứng thì bot đi rừng ra đường.

## Mắt và máy quét

Mỗi người mang một trong hai, đổi ở nhà (chuột phải vào nút, hoặc trong cửa hàng).

| | Mắt Lá | Ốc Quét |
| --- | --- | --- |
| Tác dụng | Nhìn quanh 11 mét, cắm trong bụi thì thấy cả bụi | 9 giây, mắt đối phương quanh bạn 11 mét hiện ra và mù |
| Lượt | Giữ 2, hồi 105 đến 70 giây | Giữ 1, hồi 80 đến 55 giây |
| Giới hạn | Ba mắt mỗi người, sống 95 đến 150 giây | |

Đối phương chỉ thấy mắt trong 1,5 giây đầu hoặc khi có máy quét. Phá mắt mất ba đòn thường, được 30 vàng. Số liệu ở `EYES`, `HUNT`, `RUN` trong `src/sim/units.js`.

## Trang bị

Mỗi món lớn ghép từ các mảnh nhỏ, mảnh đã có được trừ vào giá. Chín nhánh: chí mạng, tốc đánh, sát lực, đấu sĩ, phép thuật, giáp và máu, kháng phép, hỗ trợ, giày. Mỗi món lớn có hiệu ứng riêng khi đánh. Số liệu ở `src/sim/items.js`, hiệu ứng ở `src/sim/gear.js`, tranh ở `src/ui/itemart.js`.

## Bản đồ và hai hang quái

Ba đường lát đá, sông chảy chéo giữa bản đồ có bốn thác nước. Hai đầu sông là hai hang:

- **Hang Rồng Cổ** (góc dưới phải): cả đội hạ được thì nhận **Máu Rồng**, cộng chỉ số cho tới hết trận. Mỗi con cộng dồn thêm một lần.
- **Hang Baron Bạo Long** (góc trên trái): cả đội nhận **Uy Baron** trong 130 giây. Sát thương tăng, về nhà nhanh hơn, lính đứng gần khỏe hơn hẳn. Dùng để phá trụ.

Số liệu ở `src/sim/units.js`, hình khối ở `src/world/props.js`.

## Điều khiển

Mặc định dùng được cả WASD và chuột phải cùng lúc.

| Phím | Tác dụng |
| --- | --- |
| W A S D | Đi theo hướng |
| Chuột phải | Đi tới chỗ trỏ, hoặc đánh kẻ địch đang trỏ vào |
| Chuột trái | Đánh. Giữ để đánh liên tục, vừa đi vừa đánh được |
| Q F E R | Bốn chiêu. Giữ để xem tầm, thả để tung |
| Shift + phím chiêu | Nâng chiêu |
| 1, 2, 3 | Tốc Biến, Hồi Phục (đi rừng là Kết Liễu), quả hồi máu |
| C hoặc 4 | Cắm mắt hoặc bật máy quét |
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

Chỉnh độ khó của bot ở `LEVELS` trong `src/sim/bot.js`. Chỉnh sức mạnh khủng long ở `src/sim/champs/`. Sau khi chỉnh, chạy `node tools/match.mjs 12 0 0` để cho bot đấu thử 12 trận. Muốn xem từng con mạnh hay yếu, chạy `node tools/balance.mjs 100`: 100 trận mất chừng sáu phút, cột `own%` là phần thắng của riêng con đó sau khi trừ phần của đồng đội và đối thủ.

Thử phòng chơi mà không cần internet: chạy `node tools/relay.mjs`, rồi mở game với `?net=nostr&relay=ws://localhost:7777`.

Mô hình khủng long được dựng bằng code trong `tools/dino`.
