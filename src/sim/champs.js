// The twenty champions, four for each role. Their numbers, words and rules live in champs/, one file per role; the text a player reads and the rule the engine runs use the same numbers.
//   st     health, mana, damage, armour, magic resistance, attack speed: [at level 1, per level]
//   wu     share of a second (at one blow per second) between the first move of a blow and the hurt
//   paths  ways to build, each a shopping list; the first is what bots start from
//   k      four skills. aim = how it is pointed, ai = when a bot uses it, bot() = its own judgement, re() = when it presses a second time
import assassin from './champs/assassin.js'; import tank from './champs/tank.js'; import fighter from './champs/fighter.js'; import marksman from './champs/marksman.js'; import healer from './champs/healer.js';

/** body length of the 3D models in metres, as built */
export const LEN = { raptor: 2.7, utah: 6, anky: 6.6, trike: 8.6, rex: 12.8, spino: 14.2, dilo: 5.2, kentro: 4.3, para: 9.4, theri: 9.6, compy: 1.3, proto: 1.8, psitta: 1.7, styra: 6, iguan: 9.2, carno: 8, ovi: 2.6, pachy: 4.4, amarga: 10, giga: 13.4, allo: 9.6, galli: 4.2, micro: 1.2, cryo: 6.8, bary: 9, stego: 7.8, brachio: 21, lizard: .62, mammal: .5, cerato: 6.2, sauro: 5.2 };
export const ROLES = {
  assassin: { name: 'Sát thủ', about: 'Lẻn vào, hạ một mục tiêu yếu, thoát ra', lane: 1, ic: 'claw' },
  tank: { name: 'Đỡ đòn', about: 'Đi đầu, hứng đòn, khống chế cả nhóm', lane: 0, ic: 'shell' },
  fighter: { name: 'Đấu sĩ', about: 'Vừa trâu vừa đau, đánh lâu càng mạnh', lane: -1, ic: 'jaw' },
  marksman: { name: 'Xạ thủ', about: 'Bắn từ xa, phá trụ nhanh, cần được che', lane: 2, ic: 'spike' },
  healer: { name: 'Hồi máu', about: 'Hồi máu, tạo giáp, cứu đồng đội', lane: 2, ic: 'heart' },
};
export const CHAMPS = { ...assassin, ...tank, ...fighter, ...marksman, ...healer };
export const IDS = Object.keys(CHAMPS);
export const byRole = (r) => IDS.filter((i) => CHAMPS[i].role === r);
/** words of a skill with its numbers at a rank (1 when not learnt yet) */
export function tell(sk, r, S) {
  r = Math.max(1, r); return sk.text.replace(/\{(\w)\}/g, (_, k) => { const q = sk.n[k], v = q.v[Math.min(r, q.v.length) - 1]; let t = v; if (S) t += (q.ad || 0) * S.ad + (q.bad || 0) * S.bad + (q.ap || 0) * S.ap + (q.hp || 0) * S.mx; return (Number.isInteger(v) ? Math.round(t) : Math.round(t * 100) / 100).toString().replace('.', ','); });
}
export const SPELLS = [
  { name: 'Tốc Biến', ic: 'dash', cd: 150, aim: 'point', range: 8, text: 'Dịch chuyển tức thì 8 mét về hướng trỏ, qua được tường.' },
  { name: 'Hồi Phục', ic: 'heart', cd: 120, aim: 'self', r: 14, text: 'Hồi máu ngay cho mình và đồng minh yếu nhất ở gần, cả hai chạy nhanh thêm 30% trong 1,5 giây.' },
  // takes the place of the second one for whoever carries the hunter's egg
  { name: 'Kết Liễu', ic: 'finish', cd: 50, aim: 'wild', range: 7, text: 'Cắn một quái rừng, rồng hay baron: sát thương chuẩn, không gì giảm được. Hồi 10% máu cho bạn.' },
];
/** the two spells of a champion: hunters trade the healing one for the finishing bite */
export const spells = (hunt) => [SPELLS[0], SPELLS[hunt ? 2 : 1]];

