// The shop. Small parts grow into bigger ones along nine branches; whatever part you already own, at any depth, is taken off the price.
// What a finished item does in a fight lives in gear.js under the same key.
const i = (name, cost, st, o = {}) => ({ name, cost, st, ...o });
/** the branches a player picks from, in the order of the shop */
export const BRANCH = {
  crit: { name: 'Chí mạng', ic: 'burst', c: '#ff8a4c', about: 'Đòn đánh thường nổ sát thương lớn. Hợp Xạ thủ.' },
  speed: { name: 'Tốc đánh', ic: 'whirl', c: '#ffd257', about: 'Đánh nhanh, mỗi đòn kèm hiệu ứng. Hợp Xạ thủ, Đấu sĩ.' },
  lethal: { name: 'Sát lực', ic: 'claw', c: '#ff5d6c', about: 'Xuyên giáp, hạ mục tiêu yếu thật nhanh. Hợp Sát thủ.' },
  fight: { name: 'Đấu sĩ', ic: 'swords', c: '#f0a35a', about: 'Vừa sát thương vừa máu, đánh lâu càng lợi. Hợp Đấu sĩ.' },
  magic: { name: 'Phép thuật', ic: 'eye', c: '#c48bff', about: 'Chiêu mạnh hơn, hồi nhanh hơn. Hợp con dùng phép.' },
  armor: { name: 'Giáp và máu', ic: 'shell', c: '#d8b27a', about: 'Chịu đòn đánh vật lý. Hợp Đỡ đòn.' },
  ward: { name: 'Kháng phép', ic: 'shield', c: '#74c7e8', about: 'Chịu chiêu phép và khống chế. Hợp Đỡ đòn, Đấu sĩ.' },
  heal: { name: 'Hỗ trợ', ic: 'heart', c: '#7fdc8b', about: 'Hồi máu, tạo giáp, cứu đồng đội. Hợp Hồi máu.' },
  boots: { name: 'Giày', ic: 'foot', c: '#e6d3a3', about: 'Chỉ mang một đôi. Nâng cấp theo kẻ địch.' },
};
// tier 0 to begin with, 1 parts, 2 halves, 3 finished
const start = (o) => ({ tier: 0, ...o }), part = (o) => ({ tier: 1, ...o }), half = (from, o) => ({ tier: 2, from, ...o }), big = (br, from, o) => ({ tier: 3, br, from, ...o });
export const ITEMS = {
  // ---- to begin with ----
  fang0: i('Nanh Non', 400, { ad: 8, hp: 80, vamp: .025 }, start({ about: 'Khởi đầu cho con đánh thường.' })),
  shell0: i('Vỏ Non', 400, { hp: 110, regen: 6 }, start({ about: 'Khởi đầu cho con đỡ đòn.' })),
  ring0: i('Hổ Phách Non', 400, { ap: 15, hp: 70, mreg: 4 }, start({ about: 'Khởi đầu cho con dùng phép.' })),
  hunt0: i('Trứng Thợ Săn', 400, { hp: 60 }, start({ hunt: 1, about: 'Khởi đầu cho người đi rừng. Hồi Phục đổi thành Kết Liễu. Đánh quái đau hơn và hồi máu, nhưng lính chỉ cho 60% vàng. Dọn đủ 15 bãi thì trứng nở: hết chiếm ô đồ, lính cho đủ vàng, Kết Liễu mạnh thêm 150.' })),
  potion: i('Quả Hồi Máu', 50, {}, start({ use: 1, about: 'Ăn để hồi 150 máu trong 10 giây. Mang tối đa 5 quả.' })),
  // ---- parts ----
  claw1: i('Vuốt Bén', 350, { ad: 10 }, part()), jaw1: i('Hàm Thép', 850, { ad: 25 }, part()), sinew1: i('Gân Thép', 300, { as: .12 }, part()), luck1: i('Mắt Ưng', 600, { crit: .15 }, part()),
  heart1: i('Tim Đá', 400, { hp: 150 }, part()), scale1: i('Vảy Sắt', 300, { ar: 15 }, part()), bark1: i('Vảy Ngọc', 400, { mr: 20 }, part()), moss1: i('Rêu Lành', 250, { regen: 6 }, part()),
  amber1: i('Hổ Phách', 400, { ap: 20 }, part()), gem1: i('Tinh Thể Lớn', 850, { ap: 45 }, part()), dew1: i('Giọt Sương', 300, { mreg: 4 }, part()), boots: i('Chân Nhanh', 350, { ms: .5 }, part({ br: 'boots', about: 'Chạy nhanh hơn. Nâng lên một trong sáu loại giày.' })),
  // ---- halves ----
  edge2: i('Răng Cưa', 1000, { ad: 20, leth: 7 }, half(['claw1', 'claw1'])), sharp2: i('Nanh May Mắn', 1200, { ad: 18, crit: .15 }, half(['claw1', 'luck1'])), zeal2: i('Đuôi Gió', 1100, { as: .16, crit: .15, ms: .2 }, half(['sinew1', 'luck1'])),
  bow2: i('Cung Gân', 950, { as: .22 }, half(['sinew1', 'sinew1'], { about: 'Đòn đánh gây thêm 12 sát thương.' })), leech2: i('Răng Đỉa', 900, { ad: 15, vamp: .07 }, half(['claw1'])), horn2: i('Búa Xương', 1100, { ad: 15, hp: 200 }, half(['claw1', 'heart1'], { about: 'Đánh trúng thì chạy nhanh thêm 6% trong 2 giây.' })),
  hide2: i('Da Dày', 900, { hp: 340 }, half(['heart1'])), mail2: i('Áo Vảy', 900, { ar: 38 }, half(['scale1', 'scale1'])), robe2: i('Áo Lá', 1050, { mr: 30, hp: 160 }, half(['bark1', 'heart1'])), stone2: i('Đá Sống', 800, { hp: 180, haste: 10 }, half(['heart1'])),
  tablet2: i('Phiến Đá Khắc', 1100, { ap: 38, haste: 10, mreg: 4 }, half(['amber1', 'dew1'])), torch2: i('Đuốc Nhựa', 1100, { ap: 32, hp: 170 }, half(['amber1', 'heart1'])), prism2: i('Lăng Kính', 1050, { ap: 28, mpen: .12 }, half(['amber1'])), charm2: i('Bùa Lá', 800, { healp: .07, mreg: 5, ap: 12 }, half(['dew1', 'moss1'])),
  // ---- critical strikes ----
  crush: i('Nanh Hủy Diệt', 3300, { ad: 65, crit: .25, critd: .4 }, big('crit', ['jaw1', 'sharp2'], { fx: 0, about: 'Đòn chí mạng gây 220% sát thương thay vì 180%.' })),
  gale: i('Vũ Điệu Cuồng Phong', 2700, { as: .45, crit: .25, ms: .4 }, big('crit', ['zeal2', 'bow2'], { fx: 7, about: 'Bốn đòn đánh liền nhau: đánh nhanh thêm 30% trong 3 giây và đi xuyên qua lính.' })),
  thunder: i('Đuôi Sấm', 2800, { ad: 30, as: .3, crit: .25 }, big('crit', ['zeal2', 'jaw1'], { fx: 2, about: 'Mỗi đòn thứ tư phóng sét nảy qua 5 kẻ địch, gây 60 đến 150 sát thương phép.' })),
  hawk: i('Mắt Thần Ưng', 2700, { ad: 20, as: .3, crit: .25 }, big('crit', ['zeal2', 'claw1', 'claw1'], { fx: 14, about: 'Đi và đánh để tích lực. Đầy thì đòn kế tiếp xa thêm 35% và gây thêm 70 đến 160 sát thương phép.' })),
  split: i('Gai Xòe', 2700, { as: .4, crit: .25 }, big('crit', ['zeal2', 'bow2'], { fx: 5, about: 'Đánh xa: bắn kèm hai gai vào kẻ gần đó, mỗi gai 45% sát thương. Cận chiến: đòn đánh quét 45% ra xung quanh.' })),
  scythe: i('Lưỡi Liềm Trăng', 2900, { ad: 45, crit: .25, haste: 15 }, big('crit', ['sharp2', 'jaw1'], { fx: 14, about: 'Đòn chí mạng rút ngắn thời gian hồi ba chiêu đầu 0,7 giây.' })),
  bloodfang: i('Nanh Hút Máu', 3200, { ad: 55, crit: .2, vamp: .14 }, big('crit', ['leech2', 'jaw1', 'luck1'], { fx: 11, about: 'Hút máu khi đã đầy máu sẽ thành lớp giáp, tối đa 60 đến 330.' })),
  // ---- attack speed ----
  kingfang: i('Răng Vua Cổ Đại', 3000, { ad: 30, as: .25, vamp: .1 }, big('speed', ['leech2', 'bow2'], { fx: 18, about: 'Đòn đánh gây thêm 6% máu hiện tại của mục tiêu (cận chiến 9%). Đòn thứ ba lên cùng một tướng làm chậm 30%.' })),
  triple: i('Móng Ba Nhịp', 2900, { ad: 40, as: .35 }, big('speed', ['jaw1', 'bow2'], { fx: 1, about: 'Mỗi đòn thứ ba gây thêm 50 đến 150 sát thương, tăng tới 50% khi mục tiêu ít máu.' })),
  rage: i('Cơn Thịnh Nộ', 2900, { ad: 30, ap: 30, as: .3 }, big('speed', ['bow2', 'amber1', 'claw1'], { fx: 0, about: 'Mỗi đòn cộng 7% tốc đánh, chồng 4 lần. Đủ bốn tầng, mỗi đòn thứ ba kích hoạt hiệu ứng trúng đích hai lần.' })),
  storm3: i('Bão Cuối', 2800, { as: .45, mr: 45, ten: .2 }, big('speed', ['bow2', 'bark1', 'bark1'], { fx: 1, about: 'Đòn đánh gây thêm 15 đến 60 sát thương phép. Bị khống chế ngắn hơn 20%.' })),
  witchclaw: i('Vuốt Phù Thủy', 2900, { ap: 70, as: .4 }, big('speed', ['bow2', 'gem1'], { fx: 9, about: 'Đòn đánh gây thêm 15 cộng 20% phép sát thương phép.' })),
  hammer: i('Búa Khổng Tượng', 3000, { hp: 450, as: .3, ad: 20 }, big('speed', ['horn2', 'bow2'], { fx: 6, about: 'Đòn đánh gây thêm sát thương bằng 1,5% máu tối đa của bạn, lan ra sau lưng mục tiêu.' })),
  // ---- lethality ----
  night: i('Móng Bóng Đêm', 2800, { ad: 55, leth: 15, haste: 10 }, big('lethal', ['edge2', 'jaw1'], { fx: 9, about: 'Hạ hoặc góp sức hạ tướng: tàng hình 1,5 giây.' })),
  phantom: i('Bóng Ma Rừng', 2700, { ad: 50, leth: 15, ms: .2 }, big('lethal', ['edge2', 'claw1', 'claw1'], { fx: 7, about: 'Ngoài giao tranh chạy nhanh thêm 12%. Đòn đánh đầu tiên khi nhập trận mạnh thêm 40 đến 110.' })),
  debt: i('Kẻ Đòi Nợ', 2900, { ad: 45, leth: 10, crit: .2 }, big('lethal', ['edge2', 'sharp2'], { fx: 11, about: 'Kết liễu ngay tướng còn dưới 6% máu và nhận thêm 40 vàng.' })),
  breaker: i('Nanh Phá Khiên', 2600, { ad: 50, leth: 14 }, big('lethal', ['edge2', 'claw1'], { fx: 4, about: 'Sát thương của bạn phá thêm 40% lớp giáp ảo và chặn 40% hồi máu trong 3 giây.' })),
  pierce: i('Gai Xuyên Giáp', 2900, { ad: 40, pen: .35, crit: .2 }, big('lethal', ['jaw1', 'sharp2'], { fx: 5, about: 'Bỏ qua 35% giáp. Mục tiêu nhiều máu hơn bạn chịu thêm tới 12% sát thương.' })),
  veil: i('Màn Vảy', 2800, { ad: 45, leth: 12, hp: 250 }, big('lethal', ['edge2', 'heart1', 'claw1'], { fx: 17, about: 'Lớp vảy chặn một chiêu của đối phương, hồi sau 35 giây.' })),
  // ---- fighters ----
  axe: i('Rìu Xương Máu', 3000, { ad: 40, hp: 400, haste: 20 }, big('fight', ['horn2', 'stone2'], { fx: 12, about: 'Sát thương vật lý lên tướng xé 5% giáp, chồng 5 lần trong 6 giây.' })),
  cleave: i('Vuốt Chẻ Sóng', 3000, { ad: 50, hp: 250, regen: 8 }, big('fight', ['horn2', 'jaw1'], { fx: 1, about: 'Đòn đánh quét một vùng trước mặt, gây 40% sát thương cho mọi kẻ địch khác.' })),
  trine: i('Vuốt Tam Hợp', 3300, { ad: 36, as: .3, hp: 300, haste: 15 }, big('fight', ['horn2', 'stone2', 'sinew1'], { fx: 15, about: 'Sau khi tung chiêu, đòn đánh kế tiếp gây thêm 180% sát thương gốc.' })),
  survivor: i('Kẻ Sống Sót', 3000, { ad: 40, hp: 450, ten: .2 }, big('fight', ['horn2', 'hide2'], { fx: 11, about: 'Dưới 30% máu: nhận lớp giáp bằng 60% máu thưởng trong 4 giây. Hồi sau 60 giây.' })),
  deathdance: i('Vũ Khúc Tử Thần', 3200, { ad: 50, ar: 45, haste: 10 }, big('fight', ['jaw1', 'mail2', 'claw1'], { fx: 11, about: '30% sát thương nhận vào bị hoãn lại, trừ dần trong 3 giây. Góp hạ tướng thì xóa phần còn lại và hồi 12% máu.' })),
  maw: i('Hàm Nuốt Phép', 2900, { ad: 50, mr: 45, haste: 10 }, big('fight', ['jaw1', 'bark1', 'bark1'], { fx: 9, about: 'Dưới 35% máu vì sát thương phép: nhận lớp giáp 200 đến 480 trong 4 giây. Hồi sau 60 giây.' })),
  // ---- magic ----
  crown: i('Vương Miện Hóa Thạch', 3500, { ap: 115 }, big('magic', ['gem1', 'gem1', 'amber1', 'amber1'], { fx: 14, amp: .28, about: 'Tổng sức mạnh phép tăng thêm 28%.' })),
  storm: i('Mắt Bão', 2900, { ap: 80, haste: 15, mreg: 5 }, big('magic', ['tablet2', 'gem1'], { fx: 2, about: 'Chiêu trúng đích nổ sét: 60 đến 130 cộng 10% phép lên mục tiêu và ba kẻ gần nhất. Hồi sau 8 giây.' })),
  mask: i('Mặt Nạ Than', 3000, { ap: 70, hp: 300 }, big('magic', ['torch2', 'gem1'], { fx: 16, about: 'Chiêu thiêu mục tiêu: 1,6% máu tối đa mỗi giây trong 3 giây.' })),
  void: i('Nanh Hư Không', 2900, { ap: 80, mpen: .38 }, big('magic', ['prism2', 'gem1'], { fx: 9, about: 'Bỏ qua 38% kháng phép.' })),
  frost2: i('Sừng Sương Giá', 2700, { ap: 65, hp: 330 }, big('magic', ['torch2', 'amber1', 'heart1'], { fx: 3, about: 'Chiêu trúng đích làm chậm 25% trong 1 giây.' })),
  hourglass: i('Tượng Hổ Phách', 3100, { ap: 90, ar: 45, haste: 10 }, big('magic', ['gem1', 'mail2', 'amber1'], { fx: 15, about: 'Dưới 25% máu: hóa hổ phách 1,6 giây, không ai chạm được. Hồi sau 90 giây.' })),
  duskflame: i('Lửa Tím', 3000, { ap: 100, mleth: 10 }, big('magic', ['prism2', 'gem1', 'amber1'], { fx: 17, about: 'Kẻ địch dưới 40% máu chịu thêm 20% sát thương phép từ bạn.' })),
  seal: i('Ấn Đá Cổ', 2900, { ap: 85, ms: .3, haste: 10 }, big('magic', ['tablet2', 'gem1'], { fx: 19, about: 'Sau khi tung chiêu, đòn đánh kế tiếp gây thêm 70% sát thương gốc cộng 45% phép.' })),
  soulring: i('Vòng Hút Hồn', 3000, { ap: 70, hp: 350, haste: 12 }, big('magic', ['torch2', 'stone2'], { fx: 11, about: 'Đánh nhau càng lâu càng mạnh: mỗi giây thêm 2% sát thương, tối đa 10%. Chiêu hút 10% máu.' })),
  // ---- armour and life ----
  giant: i('Tim Khổng Lồ', 3000, { hp: 850, regen: 12 }, big('armor', ['hide2', 'hide2'], { fx: 11, about: 'Mỗi 12 giây, đòn đánh lên tướng gây thêm 60 cộng 6% máu tối đa của bạn và cộng vĩnh viễn 18 máu.' })),
  thorn: i('Giáp Gai', 2700, { ar: 70, hp: 350 }, big('armor', ['mail2', 'hide2'], { fx: 6, about: 'Kẻ đánh thường vào bạn chịu 20 cộng 15% giáp sát thương phép và giảm 40% hồi máu.' })),
  glacier: i('Khiên Sông Băng', 2600, { ar: 75, haste: 20, hp: 150 }, big('armor', ['mail2', 'stone2'], { fx: 3, about: 'Kẻ địch trong 7 mét đánh chậm hơn 20%.' })),
  sunhide: i('Da Rực Lửa', 2800, { hp: 480, ar: 50 }, big('armor', ['hide2', 'mail2'], { fx: 16, about: 'Thiêu kẻ địch trong 4,5 mét, mỗi giây 14 cộng 1% máu tối đa của bạn. Gây 180% lên lính và quái rừng.' })),
  omen: i('Điềm Đá', 2700, { hp: 350, ar: 65 }, big('armor', ['mail2', 'hide2'], { fx: 6, about: 'Đòn chí mạng vào bạn yếu đi 30%. Dưới 50% máu: giậm nền làm chậm 50% quanh mình trong 2 giây, hồi sau 30 giây.' })),
  plate: i('Áo Kẻ Đi Đêm', 2800, { hp: 350, ar: 50, ms: .3 }, big('armor', ['mail2', 'hide2'], { fx: 12, about: 'Đi liên tục để lấy đà, chạy nhanh thêm tới 12%. Đòn đánh kế tiếp dùng hết đà, gây tới 120 sát thương và làm chậm 40%.' })),
  bastion: i('Khiên Vững Chãi', 3200, { hp: 350, ar: 40, mr: 40 }, big('armor', ['mail2', 'robe2'], { fx: 19, about: 'Giao tranh quá 4 giây: giáp và kháng phép thưởng tăng thêm 30%.' })),
  // ---- magic resistance ----
  bark: i('Vỏ Cổ Thụ', 2800, { hp: 400, mr: 55, haste: 10, regen: 10 }, big('ward', ['robe2', 'stone2'], { fx: 8, about: 'Mọi nguồn hồi máu và giáp ảo lên bạn mạnh thêm 25%.' })),
  aegis: i('Lá Chắn Nguyên Sinh', 2800, { hp: 400, mr: 65 }, big('ward', ['robe2', 'bark1', 'heart1'], { fx: 19, about: 'Không trúng phép trong 9 giây: nhận lớp giáp bằng 16% máu tối đa, chỉ chặn sát thương phép.' })),
  mist: i('Màn Sương', 2700, { hp: 380, mr: 55, ms: .3 }, big('ward', ['robe2', 'bark1'], { fx: 7, about: 'Trúng phép thì cộng dồn. Đủ 4 lần: chạy nhanh thêm 12% và giảm 20% sát thương phép trong 5 giây.' })),
  abyss: i('Mặt Nạ Vực Sâu', 2600, { hp: 350, mr: 45, haste: 10 }, big('ward', ['robe2', 'stone2'], { fx: 9, about: 'Kẻ địch trong 6 mét chịu thêm 12% sát thương phép.' })),
  // ---- support ----
  censer: i('Lư Hương Rừng', 2400, { ap: 45, healp: .15, haste: 10, mreg: 5 }, big('heal', ['charm2', 'amber1', 'amber1'], { fx: 18, about: 'Hồi máu hoặc tạo giáp cho đồng minh: họ đánh nhanh thêm 22% và mỗi đòn gây thêm 18 sát thương phép trong 6 giây.' })),
  spring: i('Rêu Tái Sinh', 2400, { ap: 40, hp: 200, healp: .1, haste: 15 }, big('heal', ['charm2', 'stone2'], { fx: 8, about: 'Hồi máu của bạn nảy sang một đồng minh khác gần đó với 35% sức.' })),
  warhorn: i('Tù Và Hộ Mệnh', 2500, { hp: 250, ar: 30, mr: 30, haste: 10 }, big('heal', ['stone2', 'scale1', 'bark1'], { fx: 10, about: 'Đồng minh gần đó xuống dưới 35% máu: cả đội quanh 9 mét nhận lớp giáp 170 đến 420. Hồi sau 60 giây.' })),
  rainfall: i('Nguồn Mưa', 2400, { hp: 250, healp: .12, haste: 15, mreg: 6 }, big('heal', ['charm2', 'stone2'], { fx: 1, about: 'Tung chiêu cuối: mưa hồi 130 đến 380 máu cho đồng minh quanh 10 mét.' })),
  hunter: i('Ấn Săn Đuổi', 2400, { ap: 60, haste: 20, mreg: 5 }, big('heal', ['tablet2', 'charm2'], { fx: 13, about: 'Bạn làm chậm hoặc khống chế tướng: đánh dấu. Đồng minh đánh vào dấu gây thêm 60 đến 170 sát thương phép.' })),
  // ---- boots ----
  swift3: i('Vuốt Chạy', 1100, { ms: .9, as: .3 }, big('boots', ['boots', 'sinew1', 'sinew1'], { boot: 1, fx: 2 })),
  witch3: i('Móng Phù Thủy', 1100, { ms: .9, mleth: 14 }, big('boots', ['boots', 'amber1'], { boot: 1, fx: 9 })),
  iron3: i('Móng Bọc Thép', 1100, { ms: .9, ar: 22 }, big('boots', ['boots', 'scale1'], { boot: 1, fx: 5, about: 'Đòn đánh thường vào bạn yếu đi 10%.' })),
  mercury3: i('Móng Nước Bạc', 1200, { ms: .9, mr: 22, ten: .3 }, big('boots', ['boots', 'bark1'], { boot: 1, fx: 1, about: 'Bị khống chế ngắn hơn 30%.' })),
  wise3: i('Móng Trí Tuệ', 950, { ms: .9, haste: 18 }, big('boots', ['boots', 'dew1'], { boot: 1, fx: 14 })),
  wind3: i('Móng Gió', 1000, { ms: 1.25 }, big('boots', ['boots'], { boot: 1, fx: 7, about: 'Bị làm chậm nhẹ hơn 30%.' })),
};
export const isBoot = (id) => id === 'boots' || !!ITEMS[id].boot;
export const STAT = { ad: ['Sát thương', 0], ap: ['Sức mạnh phép', 0], hp: ['Máu', 0], ar: ['Giáp', 0], mr: ['Kháng phép', 0], as: ['Tốc độ đánh', 1], ms: ['Tốc độ chạy', 0], crit: ['Tỉ lệ chí mạng', 1], critd: ['Sát thương chí mạng', 1], vamp: ['Hút máu', 1], haste: ['Hồi chiêu nhanh', 0], regen: ['Hồi máu mỗi 5 giây', 0], mreg: ['Hồi năng lượng mỗi 5 giây', 0], pen: ['Xuyên giáp', 1], leth: ['Xuyên giáp', 0], mpen: ['Xuyên kháng phép', 1], mleth: ['Xuyên kháng phép', 0], healp: ['Sức hồi máu', 1], ten: ['Kháng khống chế', 1] };
export const statList = (st) => Object.entries(st).map(([k, v]) => [`+${String(STAT[k][1] ? Math.round(v * 1000) / 10 + '%' : v).replace('.', ',')}`, STAT[k][0], k]);
export const statText = (st) => statList(st).map(([v, n]) => `${v} ${n.toLowerCase()}`).join(', ');
/** price for someone who already owns these; and which parts get used up */
export function price(id, own) {
  const left = [...own], used = [], rest = (q) => { let c = ITEMS[q].cost; for (const f of ITEMS[q].from || []) { const j = left.indexOf(f); c -= ITEMS[f].cost; if (j >= 0) { left.splice(j, 1); used.push(f); } else c += rest(f); } return c; };
  return { cost: rest(id), used };
}
/** the dearest missing piece of an item that this much gold buys, or null */
export function piece(id, own, gold) {
  const left = [...own]; let best = null; const walk = (q) => { for (const f of ITEMS[q].from || []) { const j = left.indexOf(f); if (j >= 0) { left.splice(j, 1); continue; } const p = price(f, left); if (p.cost <= gold && (!best || p.cost > best.cost)) best = { id: f, cost: p.cost, used: p.used }; walk(f); } }; walk(id); return best;
}
/** everything that is built from this part */
export const into = (id) => Object.keys(ITEMS).filter((k) => ITEMS[k].from?.includes(id));
