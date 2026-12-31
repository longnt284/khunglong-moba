// Everything on the field that is not a champion: lane troops, monsters of the jungle and buildings.
import { EL } from '../elements.js';
import { LEN } from './champs.js';
const { min, max } = Math;

/** lane troops. hpG and adG grow with every wave */
export const TROOPS = {
  melee: { name: 'Lính Sừng', sp: 'proto', len: 2.5, r: .75, hp: 470, hpG: 20, ad: 13, adG: .8, ar: 5, as: .85, ms: 5.6, range: 1.5, gold: 30, xp: 66 },
  ranged: { name: 'Lính Mỏ', sp: 'psitta', len: 2.3, r: .7, hp: 300, hpG: 13, ad: 23, adG: 1.4, ar: 0, as: .67, ms: 5.6, range: 9, gold: 23, xp: 40, shot: 'orb' },
  siege: { name: 'Lính Phá Thành', sp: 'styra', len: 3.6, r: 1, hp: 880, hpG: 34, ad: 40, adG: 1.8, ar: 25, as: .7, ms: 5.6, range: 9.6, gold: 68, xp: 105, shot: 'spike', ram: 1.9 },
  super: { name: 'Lính Khổng Lồ', sp: 'styra', len: 4.6, r: 1.25, hp: 1700, hpG: 60, ad: 110, adG: 4, ar: 60, as: .8, ms: 5.8, range: 2, gold: 60, xp: 100, ram: 1.5 },
};
/** helpers that champions put on the field */
export const PETS = {
  chick: { name: 'Con non', sp: 'ovi', len: 1.7, r: .5, hp: 170, hpG: 26, ad: 9, adG: 1.7, ap: .1, as: .9, ms: 8, range: 1, life: 26 },
};
/** jungle. n = how many stand in the camp, back = seconds until it returns */
export const WILD = {
  frost: { name: 'Sương Long', sp: 'cryo', el: EL.ice, len: 5, r: 1.35, hp: 1050, hpG: 80, ad: 52, adG: 5, ar: 15, as: .6, ms: 7, range: 2, gold: 98, xp: 152, first: 35, back: 130, n: 1, buff: 'frost' },
  ember: { name: 'Hỏa Long', sp: 'cerato', el: EL.fire, len: 5, r: 1.35, hp: 1050, hpG: 80, ad: 55, adG: 5, ar: 15, as: .6, ms: 7, range: 2, gold: 98, xp: 152, first: 35, back: 130, n: 1, buff: 'ember' },
  pack: { name: 'Bầy Trộm Trứng', sp: 'compy', el: EL.wind, len: 2.7, r: .85, hp: 330, hpG: 26, ad: 20, adG: 2, ar: 5, as: .8, ms: 7.4, range: 1.6, gold: 32, xp: 46, first: 35, back: 85, n: 3 },
  brute: { name: 'Gai Lưng', sp: 'sauro', el: EL.earth, len: 5, r: 1.4, hp: 900, hpG: 70, ad: 48, adG: 5, ar: 28, as: .55, ms: 6.4, range: 2, gold: 88, xp: 128, first: 35, back: 85, n: 1 },
  drake: { name: 'Rồng Cổ', sp: 'bary', el: EL.fire, len: 10, r: 2.4, hp: 3600, hpG: 260, ad: 120, adG: 7, ar: 35, as: .6, ms: 6.6, range: 2.8, gold: 90, xp: 220, first: 180, back: 210, n: 1, boss: 1 },
  giga: { name: 'Baron Bạo Long', sp: 'giga', el: EL.dark, len: 13, r: 3.1, hp: 7600, hpG: 360, ad: 215, adG: 10, ar: 60, as: .55, ms: 6.4, range: 3.4, gold: 220, xp: 600, first: 480, back: 300, n: 1, boss: 1 },
};
export const HOUSES = {
  tower: { name: 'Trụ', r: 1.7, hp: [0, 2700, 3000, 3300, 2700], ad: [0, 150, 170, 190, 165], ar: 45, as: .83, range: 10.5 },
  nest: { name: 'Tổ Trứng', r: 2.2, hp: [0, 0, 0, 3000], ad: null, ar: 20 },
  egg: { name: 'Trứng Thần', r: 3.4, hp: [0, 0, 0, 0, 0, 4600], ad: null, ar: 20 },
};
export const BUFFS = {
  frost: { name: 'Hơi Sương', ic: 'snow', t: 110, text: 'Hồi chiêu nhanh thêm 10, hồi thêm năng lượng.' },
  ember: { name: 'Than Hồng', ic: 'flame', t: 110, text: 'Đòn đánh thiêu cháy và làm chậm nhẹ, hồi thêm máu.' },
  giga: { name: 'Uy Baron', ic: 'crown', t: 130, text: 'Thêm 30 sát thương và 45 phép. Lính gần bạn đánh mạnh gần gấp đôi và lì đòn hơn. Về nhà nhanh gần gấp đôi. Chết thì mất.' },
  river: { name: 'Máu Rồng', ic: 'flame', text: 'Mỗi con rồng đã hạ cho cả đội thêm 5% sát thương, 5% phép, 4 giáp và 4 kháng phép, giữ đến hết trận.' },
};
/** last hits in a row: the third and every later one pays a little more, every tenth pays a prize. Losing a troop you could have had ends it */
export const RUN = { from: 3, most: 4, every: 10, prize: 20, gold: (n) => min(RUN.most, max(0, n - RUN.from + 1)) + (n % RUN.every ? 0 : RUN.prize) };
/** what a champion carries beside its bag: 0 wards, 1 the scanner. most = charges kept, back = seconds until the next one, at level 1 and at 18 */
export const EYES = [
  { name: 'Mắt Lá', ic: 'ward', most: 2, back: [105, 70], range: 7, life: [95, 150], field: 3, hits: 3, fresh: 1.5, gold: 30, xp: 30, text: 'Cắm một con mắt nhìn quanh 11 mét, cắm trong bụi thì thấy cả bụi. Đối phương không thấy mắt sau 1,5 giây, trừ khi họ dùng máy quét. Mỗi người giữ tối đa ba mắt.' },
  { name: 'Ốc Quét', ic: 'scan', most: 1, back: [80, 55], r: 11, t: 9, text: 'Trong 9 giây, mọi mắt của đối phương quanh bạn 11 mét hiện ra và mù. Đánh ba đòn thường để phá mắt.' },
];
/** the way of the hunter: comes with the egg from the shop. need = camps until the egg hatches and leaves the bag */
export const HUNT = { range: 7, need: 15, lane: .6, bite: (u) => 380 + 32 * u.lv + (u.hunt === 2 ? 150 : 0), burn: (u) => 14 + 4 * u.lv, mend: (u) => 5 + u.lv * 1.2, heal: .1 };
export const byLv = ([a, b], lv) => a + ((b - a) * (lv - 1)) / 17;
/** drawing size of a model against its built length */
export const scaleOf = (sp, len) => len / LEN[sp];
