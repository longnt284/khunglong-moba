// The shop. Big items are built from small ones: whatever part you already own is taken off the price.
const i = (name, cost, st, o = {}) => ({ name, cost, st, ...o });
export const ITEMS = {
  // to begin with
  fang0: i('Nanh Non', 400, { ad: 8, hp: 80, vamp: .025 }, { tier: 0, ic: 'fang', about: 'Khởi đầu cho con đánh thường.' }),
  shell0: i('Vỏ Non', 400, { hp: 110, regen: 6 }, { tier: 0, ic: 'shell', about: 'Khởi đầu cho con đỡ đòn.' }),
  ring0: i('Hổ Phách Non', 400, { ap: 15, hp: 70, mreg: 4 }, { tier: 0, ic: 'gem', about: 'Khởi đầu cho con dùng phép.' }),
  potion: i('Quả Hồi Máu', 50, {}, { tier: 0, ic: 'berry', use: 1, about: 'Bấm phím 1 để ăn: hồi 150 máu trong 10 giây. Mang tối đa 5 quả.' }),
  boots: i('Chân Nhanh', 700, { ms: .9 }, { tier: 1, ic: 'foot', about: 'Chạy nhanh hơn. Chỉ mang một đôi.' }),
  // parts
  claw1: i('Vuốt Bén', 800, { ad: 20 }, { tier: 1, ic: 'claw' }),
  heart1: i('Tim Đá', 750, { hp: 220 }, { tier: 1, ic: 'heart' }),
  amber1: i('Hổ Phách', 800, { ap: 32 }, { tier: 1, ic: 'gem' }),
  scale1: i('Vảy Sắt', 700, { ar: 28 }, { tier: 1, ic: 'shell' }),
  bark1: i('Vảy Ngọc', 700, { mr: 28 }, { tier: 1, ic: 'shield' }),
  sinew1: i('Gân Thép', 750, { as: .22 }, { tier: 1, ic: 'whirl' }),
  // attack
  crush: i('Nanh Hủy Diệt', 2700, { ad: 55, crit: .2 }, { tier: 2, ic: 'jaw', from: ['claw1', 'claw1'], about: 'Đòn chí mạng gây 220% thay vì 180%.', big: 1 }),
  frenzy: i('Vuốt Cuồng Phong', 2400, { as: .42, crit: .2, ms: .3 }, { tier: 2, ic: 'whirl', from: ['sinew1', 'sinew1'] }),
  drain: i('Nanh Hút Máu', 2600, { ad: 45, vamp: .14, hp: 100 }, { tier: 2, ic: 'drop', from: ['claw1', 'claw1'] }),
  pierce: i('Gai Xuyên Giáp', 2500, { ad: 38, pen: .3 }, { tier: 2, ic: 'lance', from: ['claw1'], about: 'Bỏ qua 30% giáp của mục tiêu.' }),
  night: i('Móng Bóng Đêm', 2500, { ad: 48, leth: 14, ms: .25 }, { tier: 2, ic: 'moon', from: ['claw1', 'claw1'], about: 'Bỏ qua 14 giáp của mục tiêu.' }),
  axe: i('Rìu Xương Máu', 2700, { ad: 38, hp: 380, haste: 12 }, { tier: 2, ic: 'crescent', from: ['claw1', 'heart1'] }),
  // magic
  storm: i('Mắt Bão', 2500, { ap: 75, haste: 15, mreg: 3 }, { tier: 2, ic: 'eye', from: ['amber1'] }),
  crown: i('Vương Miện Hóa Thạch', 3000, { ap: 95 }, { tier: 2, ic: 'crown', from: ['amber1', 'amber1'], about: 'Tổng sức mạnh phép tăng thêm 25%.', amp: .25 }),
  void: i('Nanh Hư Không', 2500, { ap: 65, mpen: .35 }, { tier: 2, ic: 'skull', from: ['amber1'], about: 'Bỏ qua 35% kháng phép của mục tiêu.' }),
  frost2: i('Sừng Sương Giá', 2500, { ap: 60, hp: 280 }, { tier: 2, ic: 'snow', from: ['amber1', 'heart1'], about: 'Chiêu trúng đích làm chậm 20% trong 1 giây.', chill: 1 }),
  censer: i('Lư Hương Rừng', 2300, { ap: 45, hp: 220, healp: .22, haste: 10, mreg: 4 }, { tier: 2, ic: 'flower', from: ['amber1'], about: 'Hồi máu và tạo giáp mạnh thêm 22%.' }),
  // defence
  giant: i('Tim Khổng Lồ', 2700, { hp: 750, regen: 12 }, { tier: 2, ic: 'heart', from: ['heart1', 'heart1'] }),
  thorn: i('Giáp Gai', 2500, { ar: 65, hp: 280 }, { tier: 2, ic: 'burst', from: ['scale1', 'heart1'], about: 'Kẻ đánh thường vào bạn chịu 20 cộng 15% giáp sát thương phép và giảm 40% hồi máu.', thorns: 1 }),
  bark: i('Vỏ Cổ Thụ', 2500, { mr: 60, hp: 320, regen: 8 }, { tier: 2, ic: 'tree', from: ['bark1', 'heart1'] }),
  glacier: i('Khiên Sông Băng', 2500, { ar: 50, hp: 300, haste: 15 }, { tier: 2, ic: 'shield', from: ['scale1', 'heart1'], about: 'Kẻ địch trong 7 mét đánh chậm hơn 15%.', cold: 1 }),
  vital: i('Lá Chắn Nguyên Sinh', 2600, { hp: 420, ar: 30, mr: 30 }, { tier: 2, ic: 'leaf', from: ['heart1', 'scale1', 'bark1'], about: 'Dưới 35% máu, nhận giáp 250 trong 4 giây, hồi sau 60 giây.', save: 1 }),
};
export const STAT = { ad: ['Sát thương', 0], ap: ['Sức mạnh phép', 0], hp: ['Máu', 0], ar: ['Giáp', 0], mr: ['Kháng phép', 0], as: ['Tốc độ đánh', 1], ms: ['Tốc độ chạy', 0], crit: ['Chí mạng', 1], vamp: ['Hút máu', 1], haste: ['Hồi chiêu nhanh', 0], regen: ['Hồi máu mỗi 5 giây', 0], mreg: ['Hồi năng lượng mỗi 5 giây', 0], pen: ['Xuyên giáp', 1], leth: ['Xuyên giáp', 0], mpen: ['Xuyên kháng phép', 1], healp: ['Sức hồi máu', 1] };
export const statText = (st) => Object.entries(st).map(([k, v]) => `+${String(STAT[k][1] ? Math.round(v * 1000) / 10 + '%' : v).replace('.', ',')} ${STAT[k][0].toLowerCase()}`).join(', ');
/** price for someone who already owns these; and which parts get used up */
export function price(id, own) { const it = ITEMS[id], left = [...own], used = []; let c = it.cost; for (const f of it.from || []) { const j = left.indexOf(f); if (j >= 0) { left.splice(j, 1); used.push(f); c -= ITEMS[f].cost; } } return { cost: c, used }; }
