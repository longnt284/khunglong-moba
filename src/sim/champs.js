// The ten champions: numbers, words and what every skill does. The text a player reads and the rule the engine runs use the same numbers.
import { EL } from '../elements.js';

/** body length of the 3D models in metres, as built */
export const LEN = { raptor: 2.7, utah: 6, anky: 6.6, trike: 8.6, rex: 12.8, spino: 14.2, dilo: 5.2, kentro: 4.3, para: 9.4, theri: 9.6, compy: 1.3, proto: 1.8, psitta: 1.7, styra: 6, iguan: 9.2, carno: 8, ovi: 2.6, pachy: 4.4, amarga: 10, giga: 13.4, allo: 9.6, galli: 4.2, micro: 1.2, cryo: 6.8, bary: 9, stego: 7.8, brachio: 21, lizard: .62, mammal: .5 };
export const ROLES = {
  assassin: { name: 'Sát thủ', about: 'Lẻn vào, hạ một mục tiêu yếu, thoát ra', lane: 1, ic: 'claw' },
  tank: { name: 'Đỡ đòn', about: 'Đi đầu, hứng đòn, khống chế cả nhóm', lane: 0, ic: 'shell' },
  fighter: { name: 'Đấu sĩ', about: 'Vừa trâu vừa đau, đánh lâu càng mạnh', lane: -1, ic: 'jaw' },
  marksman: { name: 'Xạ thủ', about: 'Bắn từ xa, phá trụ nhanh, cần được che', lane: 2, ic: 'spike' },
  healer: { name: 'Hồi máu', about: 'Hồi máu, tạo giáp, cứu đồng đội', lane: 2, ic: 'heart' },
};
// v = value per rank, then shares of: ad attack damage, bad bonus attack damage, ap magic, hp own maximum health
const n = (v, o = {}) => ({ v, ...o });
const { sin, cos, atan2, min } = Math;

export const CHAMPS = {
  // ---- assassins ---------------------------------------------------------------
  raptor: {
    name: 'Dạ Trảo', species: 'Velociraptor', role: 'assassin', el: EL.dark, coat: 0, len: 4.3, r: 1.1, hard: 2, dmg: 'p',
    about: 'Thợ săn đêm. Tàng hình, vồ con đi lẻ rồi biến mất.',
    st: { hp: [610, 100], mp: [300, 40], ad: [63, 3.4], ar: [30, 4.3], mr: [32, 1.6], as: [.69, .028], ms: 7, range: 2 },
    order: [0, 2, 1], build: ['fang0', 'boots', 'night', 'pierce', 'crush', 'drain', 'frenzy'],
    p: { name: 'Săn Con Đi Lẻ', ic: 'eye', text: 'Đòn vào mục tiêu không có tướng đồng minh ở gần mạnh thêm 14%. Hạ hoặc góp sức hạ tướng: chạy nhanh thêm 35% trong 3 giây, Q và E hồi ngay.' },
    k: [
      { name: 'Vồ Mồi', ic: 'claw', aim: 'unit', range: 7, cd: [9, 8, 7, 6, 5], mp: 35, act: 'leap', ai: 'gap', n: { a: n([65, 95, 125, 155, 185], { bad: 1 }), b: n([20, 30, 40, 50, 60], { bad: .3 }) }, text: 'Vồ tới mục tiêu, gây {a} sát thương và làm chảy máu {b} trong 3 giây.',
        run(s, u, r, t) { const e = s.get(t.id); s.dash(u, { id: e.id, speed: 30, end: () => { if (!e.dead) { s.hit(u, e, s.val(u, this.n.a, r), 'p', { onhit: 1 }); s.dot(u, e, s.val(u, this.n.b, r), 3, 'p', 'bleed'); s.fx('cone', u.id, u.el, 3.4, 1.5, .3, 'cross', 0); } } }); } },
      { name: 'Màn Đêm', ic: 'moon', aim: 'self', cd: [16, 15, 14, 13, 12], mp: 50, act: 'roar', ai: 'stealth', n: { a: n([40, 60, 80, 100, 120], { bad: .5 }), t: n([1.6, 1.8, 2, 2.2, 2.4]) }, text: 'Tàng hình {t} giây, chạy nhanh thêm 30%. Đòn đánh kế tiếp gây thêm {a} sát thương.',
        run(s, u, r) { const t = this.n.t.v[r - 1]; s.fx('area', u.el, u.x, u.z, 3.5, 'gust', u.id, 0); s.add(u, { k: 'hide', t, tag: 'hide' }); s.add(u, { k: 'haste', v: .3, t: t + .5, tag: 'night' }); s.add(u, { k: 'emp', v: s.val(u, this.n.a, r), ty: 'p', t: t + 4, tag: 'emp' }); } },
      { name: 'Phi Nanh', ic: 'fang', aim: 'line', range: 13, w: 1.1, cd: [10, 9, 8, 7, 6], mp: 45, ct: .18, act: 'spit', ai: 'dmg', n: { a: n([70, 105, 140, 175, 210], { bad: .8 }) }, text: 'Phóng nanh bóng tối, trúng con đầu tiên gây {a} sát thương và làm chậm 40% trong 1,6 giây.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 27, range: 13, w: 1.1, vis: 'blade', size: .55, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.add(e, { k: 'slow', v: .4, t: 1.6, src: u.id }); } }); } },
      { name: 'Kết Liễu', ic: 'skull', aim: 'unit', champ: 1, range: 9.5, cd: [80, 65, 50], mp: 100, act: 'leap', ai: 'kill', n: { a: n([140, 230, 320], { bad: 1 }) }, text: 'Hiện ra sau lưng một tướng, gây {a} cộng 25% máu đã mất của mục tiêu. Nếu hạ được, chiêu hồi 60%.',
        run(s, u, r, t) { const e = s.get(t.id); s.blink(u, e.x - sin(e.yaw) * (e.r + u.r + .4), e.z - cos(e.yaw) * (e.r + u.r + .4), e); s.add(u, { k: 'unt', t: .25 }); s.later(.18, () => { if (e.dead) return; s.fx('cone', u.id, u.el, 4.2, 2, .34, 'cross', 0); s.fx('area', u.el, e.x, e.z, 2.4, 'impact', u.id, 0); s.hit(u, e, s.val(u, this.n.a, r) + (e.S.mx - e.hp) * .25, 'p'); if (e.dead) u.cd[3] *= .4; else s.order(u, { t: 'atk', id: e.id }); }); } },
    ],
    dmgMod(s, u, e) { return e.kind === 'champ' && !s.champs.some((q) => q !== e && !q.dead && q.team === e.team && s.d(q, e) < 9) ? 1.14 : 1; },
    takedown(s, u) { u.cd[0] = u.cd[2] = 0; s.add(u, { k: 'haste', v: .35, t: 3, tag: 'hunt' }); },
  },
  utah: {
    name: 'Lôi Nha', species: 'Utahraptor', role: 'assassin', el: EL.volt, coat: 0, len: 5, r: 1.2, hard: 3, dmg: 'm',
    about: 'Tia chớp sống. Dồn chiêu trong một nhịp rồi lướt đi.',
    st: { hp: [600, 98], mp: [380, 48], ad: [58, 3], ar: [28, 4.2], mr: [34, 1.8], as: [.66, .022], ms: 6.9, range: 2.1 },
    order: [0, 1, 2], build: ['ring0', 'boots', 'storm', 'crown', 'void', 'frost2', 'vital'],
    p: { name: 'Tích Điện', ic: 'bolt', text: 'Chiêu trúng tướng để lại một điện tích. Đủ ba điện tích thì nổ, gây 30 cộng 10 mỗi cấp cộng 30% phép và làm giật 0,3 giây.' },
    k: [
      { name: 'Tia Chớp', ic: 'bolt', aim: 'line', range: 13.5, w: 1.1, cd: [7, 6.5, 6, 5.5, 5], mp: 45, ct: .24, act: 'breath', ai: 'dmg', n: { a: n([80, 120, 160, 200, 240], { ap: .7 }) }, text: 'Bắn tia sét xuyên mọi mục tiêu trên đường thẳng, gây {a} sát thương phép.',
        run(s, u, r, t) { s.fx('line', u.el, u.x + sin(t.yaw) * 1.6, u.z + cos(t.yaw) * 1.6, t.yaw, 13.5, .5, .3, 'beam', 1); s.strip(u, t.yaw, 14, 1.1, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); }); } },
      { name: 'Vòng Sét', ic: 'ring', aim: 'self', r: 5.2, cd: [11, 10, 9, 8, 7], mp: 55, act: 'swipe', ai: 'aoe', n: { a: n([65, 100, 135, 170, 205], { ap: .6 }) }, text: 'Phóng điện quanh thân, gây {a} sát thương phép. Lôi Nha chạy nhanh thêm 30% trong 2 giây.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 5.2, 'nova', u.id, 0); s.around(u, u.x, u.z, 5.2, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); }); s.add(u, { k: 'haste', v: .3, t: 2, tag: 'spark' }); } },
      { name: 'Dịch Chớp', ic: 'dash', aim: 'point', range: 8, cd: [15, 13.5, 12, 10.5, 9], mp: 60, act: 'leap', ai: 'gap', n: { a: n([50, 75, 100, 125, 150], { ap: .5 }) }, text: 'Lướt tức thì tới chỗ trỏ, xuyên được tường mỏng. Đòn đánh kế tiếp gây thêm {a} sát thương phép.',
        run(s, u, r, t) { s.blink(u, t.x, t.z); s.add(u, { k: 'emp', v: s.val(u, this.n.a, r), ty: 'm', t: 4, tag: 'emp' }); s.around(u, u.x, u.z, 3, (e) => s.charge(u, e)); } },
      { name: 'Hóa Sét', ic: 'storm', aim: 'self', r: 9, cd: [95, 80, 65], mp: 100, act: 'roar', ai: 'kill', n: { a: n([75, 120, 165], { ap: .32 }) }, text: 'Hóa thành sét trong 1,3 giây, không ai chọn trúng. Đánh nảy 5 lần vào kẻ địch gần đó, ưu tiên tướng, mỗi lần {a} sát thương phép.',
        run(s, u, r) { s.add(u, { k: 'unt', t: 1.35, tag: 'unt' }); s.fx('area', u.el, u.x, u.z, 4, 'nova', u.id, 0); let last = null; for (let i = 0; i < 5; i++) s.later(.1 + i * .25, () => { if (u.dead) return; const l = s.foes(u, u.x, u.z, 9).filter((e) => e.kind !== 'tower' && e.kind !== 'egg' && e.kind !== 'nest'); const c = l.filter((e) => e.kind === 'champ'), p = c.length ? c : l; if (!p.length) return; const e = p.length > 1 ? p.filter((q) => q !== last).sort((a, b) => a.hp - b.hp)[0] : p[0]; last = e; s.fx('chain', u.el, [u.id, e.id]); const a = s.rnd() * 6.28; s.blink(u, e.x + sin(a) * 1.8, e.z + cos(a) * 1.8, e); s.hit(u, e, s.val(u, this.n.a, r), 'm'); }); } },
    ],
    skillHit(s, u, e) { s.charge(u, e); },
  },
  // ---- tanks -------------------------------------------------------------------
  anky: {
    name: 'Thạch Giáp', species: 'Ankylosaurus', role: 'tank', el: EL.earth, coat: 0, len: 5.3, r: 1.5, hard: 1, dmg: 'm',
    about: 'Pháo đài biết đi. Chùy đuôi hất tung cả đội địch.',
    st: { hp: [690, 118], mp: [320, 42], ad: [62, 3.6], ar: [38, 5], mr: [33, 2.1], as: [.62, .02], ms: 6.6, range: 1.9 },
    order: [0, 1, 2], build: ['shell0', 'boots', 'giant', 'thorn', 'bark', 'glacier', 'vital'],
    p: { name: 'Giáp Cổ Đại', ic: 'shell', text: 'Sau 7 giây không bị đánh, nhận lớp giáp bằng 9% máu tối đa.' },
    k: [
      { name: 'Đuôi Chùy', ic: 'tail', aim: 'line', range: 10.5, w: 1.9, cd: [12, 11, 10, 9, 8], mp: 55, ct: .32, act: 'tail', ai: 'cc', n: { a: n([70, 110, 150, 190, 230], { ap: .6, hp: .03 }) }, text: 'Nện đuôi xuống đất, vết nứt chạy thẳng tới trước gây {a} sát thương phép và hất tung 0,75 giây.',
        run(s, u, r, t) { s.fx('line', u.el, u.x + sin(t.yaw) * 1.4, u.z + cos(t.yaw) * 1.4, t.yaw, 10.5, 1.5, .34, 'quake', 1); s.shoot(u, { yaw: t.yaw, speed: 32, range: 10.5, w: 1.9, pierce: 1, hidden: 1, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.add(e, { k: 'air', t: .75, src: u.id }); } }); } },
      { name: 'Cuộn Giáp', ic: 'shield', aim: 'self', r: 5, cd: [15, 14, 13, 12, 11], mp: 50, act: 'hurt', ai: 'guard', n: { a: n([60, 95, 130, 165, 200], { ap: .4, hp: .05 }), d: n([30, 34, 38, 42, 46]) }, text: 'Giảm {d}% sát thương nhận vào trong 2,5 giây, sau đó bung ra gây {a} sát thương phép quanh thân.',
        run(s, u, r) { s.add(u, { k: 'dr', v: this.n.d.v[r - 1] / 100, t: 2.5, tag: 'roll' }); s.fx('orbit', u.id, u.el, 6, 2.5, 2.7, 'plate'); s.later(2.5, () => { if (u.dead) return; s.fx('area', u.el, u.x, u.z, 5, 'slam', u.id, 0); s.around(u, u.x, u.z, 5, (e) => s.hit(u, e, s.val(u, this.n.a, r), 'm')); }); } },
      { name: 'Lăn Đá', ic: 'rock', aim: 'dash', range: 9.5, cd: [14, 13, 12, 11, 10], mp: 60, act: 'headbutt', ai: 'gap', n: { a: n([60, 95, 130, 165, 200], { ap: .5 }), t: n([.9, 1, 1.1, 1.2, 1.3]) }, text: 'Lăn tới trước, đâm trúng tướng đầu tiên thì dừng, gây {a} sát thương phép và làm choáng {t} giây.',
        run(s, u, r, t) { s.dash(u, { x: u.x + sin(t.yaw) * 9.5, z: u.z + cos(t.yaw) * 9.5, speed: 21, w: 1.2, trail: 1, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); if (e.kind !== 'champ') return false; s.add(e, { k: 'stun', t: this.n.t.v[r - 1], src: u.id }); s.fx('area', u.el, e.x, e.z, 2.6, 'impact', u.id, 0); return true; } }); } },
      { name: 'Địa Chấn', ic: 'quake', aim: 'self', r: 8.5, cd: [120, 100, 80], mp: 100, ct: .5, act: 'slam', ai: 'team', n: { a: n([170, 270, 370], { ap: .6, hp: .04 }) }, text: 'Dậm nát mặt đất, gây {a} sát thương phép và hất tung mọi kẻ địch quanh mình 1,1 giây. Nền nứt làm chậm 40% trong 4 giây.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 8.5, 'crater', u.id, 0); s.around(u, u.x, u.z, 8.5, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.add(e, { k: 'air', t: 1.1, src: u.id }); }); s.zone(u, { x: u.x, z: u.z, r: 8, dur: 4, every: .5, vis: 'pool', foe: (e) => s.add(e, { k: 'slow', v: .4, t: .7, src: u.id, tag: 'crack' }) }); } },
    ],
    tick(s, u) { if (s.t - u.hurtAt > 7 && !u.fx.some((f) => f.tag === 'old')) s.shield(u, u, u.S.mx * .09, 99, 'old'); },
  },
  trike: {
    name: 'Băng Giác', species: 'Triceratops', role: 'tank', el: EL.ice, coat: 0, len: 5.6, r: 1.5, hard: 1, dmg: 'm',
    about: 'Lá chắn băng. Húc bay kẻ địch, đóng băng cả đường.',
    st: { hp: [680, 116], mp: [340, 44], ad: [64, 3.5], ar: [36, 4.8], mr: [34, 2.1], as: [.63, .021], ms: 6.7, range: 2.1 },
    order: [2, 0, 1], build: ['shell0', 'boots', 'glacier', 'giant', 'bark', 'thorn', 'vital'],
    p: { name: 'Da Băng', ic: 'snow', text: 'Kẻ đánh thường vào Băng Giác bị giảm 20% tốc độ đánh trong 2 giây.' },
    k: [
      { name: 'Húc Bay', ic: 'horn', aim: 'dash', range: 7.5, cd: [14, 13, 12, 11, 10], mp: 50, act: 'headbutt', ai: 'gap', n: { a: n([70, 110, 150, 190, 230], { ap: .5, hp: .03 }) }, text: 'Lao tới húc, gây {a} sát thương phép và đẩy lùi tướng đầu tiên 5 mét. Nếu mục tiêu đập vào tường thì choáng 1,2 giây.',
        run(s, u, r, t) { s.dash(u, { x: u.x + sin(t.yaw) * 7.5, z: u.z + cos(t.yaw) * 7.5, speed: 23, w: 1.2, trail: 1, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); if (e.kind !== 'champ') return false; s.fx('area', u.el, e.x, e.z, 2.6, 'impact', u.id, 0); s.push(u, e, t.yaw, 5, () => { s.add(e, { k: 'stun', t: 1.2, src: u.id }); s.fx('freeze', e.id); }); return true; } }); } },
      { name: 'Khiên Diềm', ic: 'shield', aim: 'self', r: 8, ally: 1, cd: [15, 14, 13, 12, 11], mp: 65, act: 'roar', ai: 'shield', n: { a: n([60, 95, 130, 165, 200], { ap: .4, hp: .05 }) }, text: 'Che cho mình và đồng minh quanh 8 mét lớp giáp {a} trong 3 giây.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 8, 'ring', u.id, 0); s.pals(u, u.x, u.z, 8, (e) => s.shield(u, e, s.val(u, this.n.a, r), 3, 'frill')); } },
      { name: 'Hơi Thở Băng', ic: 'breath', aim: 'cone', range: 7.5, arc: 1.05, cd: [9, 8.5, 8, 7.5, 7], mp: 55, ct: .15, act: 'breath', ai: 'dmg', n: { a: n([75, 115, 155, 195, 235], { ap: .6 }) }, text: 'Phả hơi lạnh hình quạt, gây tổng cộng {a} sát thương phép trong 0,9 giây và làm chậm 40%.',
        run(s, u, r, t) { s.fx('cone', u.id, u.el, 7.5, 1.05, .95, 'breath', 0); for (let i = 0; i < 3; i++) s.later(.05 + i * .4, () => { if (u.dead) return; s.fan(u, u.yaw, 7.8, 1.05, (e) => { s.hit(u, e, s.val(u, this.n.a, r) / 3, 'm'); s.add(e, { k: 'slow', v: .4, t: 1.1, src: u.id, tag: 'chill' }); }); }); } },
      { name: 'Kỷ Băng Hà', ic: 'wave', aim: 'line', range: 21, w: 2.4, cd: [120, 100, 80], mp: 100, ct: .45, act: 'slam', ai: 'team', n: { a: n([150, 250, 350], { ap: .7 }) }, text: 'Đẩy một đợt sóng băng chạy xa, gây {a} sát thương phép và đóng băng mọi kẻ địch trên đường 1,4 giây.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 21, range: 21, w: 2.4, pierce: 1, vis: 'wave', size: 2.6, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.add(e, { k: 'stun', t: 1.4, ice: 1, src: u.id }); s.fx('freeze', e.id); } }); } },
    ],
    struck(s, u, by) { if (by.kind === 'champ' || by.kind === 'minion') s.add(by, { k: 'asp', v: -.2, t: 2, tag: 'numb' }); },
  },
  // ---- fighters ----------------------------------------------------------------
  rex: {
    name: 'Hỏa Vương', species: 'Tyrannosaurus Rex', role: 'fighter', el: EL.fire, coat: 0, len: 6.3, r: 1.5, hard: 1, dmg: 'p',
    about: 'Bạo chúa lửa. Càng mất máu càng điên.',
    st: { hp: [680, 112], mp: [290, 38], ad: [67, 4.2], ar: [36, 4.6], mr: [32, 2], as: [.63, .023], ms: 6.8, range: 2.2 },
    order: [0, 2, 1], build: ['fang0', 'boots', 'axe', 'drain', 'giant', 'crush', 'bark'],
    p: { name: 'Máu Điên', ic: 'drop', text: 'Càng mất máu đòn càng mạnh và hút máu càng nhiều, tối đa thêm 22% sát thương và 18% hút máu.' },
    k: [
      { name: 'Ngoạm Xương', ic: 'jaw', aim: 'cone', range: 4.9, arc: 1.5, cd: [8, 7.5, 7, 6.5, 6], mp: 30, ct: .24, act: 'bite', ai: 'dmg', n: { a: n([55, 85, 115, 145, 175], { ad: 1 }) }, text: 'Ngoạm mạnh phía trước, gây {a} sát thương. Mỗi tướng trúng đòn giúp hồi 10% máu đã mất.',
        run(s, u, r, t) { s.fx('cone', u.id, u.el, 5, 1.5, .3, 'jaws', 0); s.fx('cone', u.id, u.el, 5, 1.6, .3, 'slash', 0); s.fan(u, t.yaw, 5, 1.5, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); if (e.kind === 'champ') s.heal(u, u, (u.S.mx - u.hp) * .1); }); } },
      { name: 'Gầm Thét', ic: 'roar', aim: 'self', r: 6.5, cd: [16, 15, 14, 13, 12], mp: 50, ct: .2, act: 'roar', ai: 'aoe', n: { a: n([50, 75, 100, 125, 150], { bad: .5 }), t: n([.8, .9, 1, 1.1, 1.2]) }, text: 'Gầm vang, gây {a} sát thương, làm kẻ địch hoảng sợ {t} giây và giảm 15% sát thương của chúng trong 3 giây.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 6.5, 'gust', u.id, 0); s.fx('area', u.el, u.x, u.z, 6.5, 'ring', u.id, 0); s.around(u, u.x, u.z, 6.5, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.add(e, { k: 'fear', t: this.n.t.v[r - 1], src: u.id, x: u.x, z: u.z }); s.add(e, { k: 'weak', v: .15, t: 3, tag: 'weak' }); }); } },
      { name: 'Nhảy Vồ', ic: 'dash', aim: 'point', range: 8, r: 3.4, cd: [14, 13, 12, 11, 10], mp: 45, act: 'leap', ai: 'gap', n: { a: n([60, 95, 130, 165, 200], { bad: .8 }) }, text: 'Nhảy tới chỗ trỏ, chạm đất gây {a} sát thương quanh đó và làm chậm 35% trong 1,5 giây.',
        run(s, u, r, t) { s.dash(u, { x: t.x, z: t.z, speed: 19, over: 1, end: () => { s.fx('area', u.el, u.x, u.z, 3.6, 'slam', u.id, 0); s.around(u, u.x, u.z, 3.6, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.add(e, { k: 'slow', v: .35, t: 1.5, src: u.id }); }); } }); } },
      { name: 'Bạo Chúa Giáng Thế', ic: 'crown', aim: 'self', cd: [110, 95, 80], mp: 100, act: 'roar', ai: 'fight', n: { a: n([280, 460, 640]), b: n([20, 35, 50]) }, text: 'Hóa khổng lồ trong 12 giây: thêm {a} máu, {b} sát thương, đòn đánh quét rộng và thiêu cháy.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 6, 'nova', u.id, 0); s.add(u, { k: 'hpmax', v: this.n.a.v[r - 1], t: 12, tag: 'king' }); s.add(u, { k: 'ad', v: this.n.b.v[r - 1], t: 12, tag: 'king' }); s.add(u, { k: 'big', v: .32, t: 12, tag: 'king' }); u.hp += this.n.a.v[r - 1]; } },
    ],
    dmgMod(s, u) { return 1 + (1 - u.hp / u.S.mx) * .22; }, stat(s, u, S) { S.vamp += (1 - u.hp / S.mx) * .18; },
    onhit(s, u, e) { if (!u.fx.some((f) => f.k === 'big')) return; s.fx('cone', u.id, u.el, 4.6, 2.2, .3, 'slash', 0); s.dot(u, e, 24 + u.S.ad * .2, 2, 'm', 'burn'); s.around(u, e.x, e.z, 3.2, (q) => { if (q !== e) s.hit(u, q, u.S.ad * .5, 'p', { quiet: 1 }); }); },
  },
  spino: {
    name: 'Thủy Bá', species: 'Spinosaurus', role: 'fighter', el: EL.water, coat: 0, len: 6.6, r: 1.5, hard: 2, dmg: 'p',
    about: 'Chúa tể dòng sông. Kéo con mồi vào tầm vuốt.',
    st: { hp: [650, 108], mp: [300, 40], ad: [65, 3.8], ar: [34, 4.4], mr: [33, 2], as: [.65, .026], ms: 6.8, range: 2.2 },
    order: [0, 1, 2], build: ['fang0', 'boots', 'axe', 'frenzy', 'bark', 'drain', 'giant'],
    p: { name: 'Vua Dòng Sông', ic: 'drop', text: 'Ở dưới sông chạy nhanh thêm 18%. Mỗi đòn đánh thứ ba quét rộng và hồi 3% máu tối đa.' },
    k: [
      { name: 'Chém Nước', ic: 'crescent', aim: 'line', range: 11, w: 1.6, cd: [8, 7.5, 7, 6.5, 6], mp: 40, ct: .2, act: 'swipe', ai: 'dmg', n: { a: n([70, 105, 140, 175, 210], { bad: .9 }) }, text: 'Quạt lưỡi nước hình trăng khuyết, xuyên mọi mục tiêu, gây {a} sát thương.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 24, range: 11, w: 1.6, pierce: 1, vis: 'crescent', size: 1.7, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.add(e, { k: 'slow', v: .2, t: 1, src: u.id }); } }); } },
      { name: 'Cuồng Lưu', ic: 'whirl', aim: 'self', cd: [16, 15, 14, 13, 12], mp: 45, act: 'roar', ai: 'fight', n: { a: n([40, 50, 60, 70, 80]) }, text: 'Trong 5 giây: đánh nhanh thêm {a}%, chạy nhanh thêm 15%, hút thêm 12% máu.',
        run(s, u, r) { s.fx('orbit', u.id, u.el, 4, 5, 2.6, 'orb'); s.fx('area', u.el, u.x, u.z, 3.5, 'spin', u.id, 0); s.add(u, { k: 'asp', v: this.n.a.v[r - 1] / 100, t: 5, tag: 'flow' }); s.add(u, { k: 'haste', v: .15, t: 5, tag: 'flow' }); s.add(u, { k: 'vamp', v: .12, t: 5, tag: 'flow' }); } },
      { name: 'Móc Hàm', ic: 'hook', aim: 'line', range: 11.5, w: 1.1, cd: [18, 16.5, 15, 13.5, 12], mp: 60, ct: .28, act: 'spit', ai: 'cc', n: { a: n([60, 95, 130, 165, 200], { bad: .6 }) }, text: 'Phóng móc nước, kéo con đầu tiên trúng đòn về sát mình, gây {a} sát thương và làm chậm 30%.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 27, range: 11.5, w: 1.1, vis: 'hook', size: .7, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); if (e.still) return; const d = u.r + e.r + .5, a = atan2(e.x - u.x, e.z - u.z); s.fx('hook', u.id, e.id, u.el); s.add(e, { k: 'slow', v: .3, t: 1.5, src: u.id }); s.force(u, e, u.x + sin(a) * d, u.z + cos(a) * d, 24); s.order(u, { t: 'atk', id: e.id }); } }); } },
      { name: 'Sóng Thần', ic: 'wave', aim: 'line', range: 17, w: 3, cd: [110, 95, 80], mp: 100, ct: .4, act: 'slam', ai: 'team', n: { a: n([170, 290, 410], { bad: 1 }) }, text: 'Gọi sóng thần cao quá đầu, gây {a} sát thương, hất tung 0,9 giây và làm chậm 40% trong 2 giây.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 17, range: 17, w: 3, pierce: 1, vis: 'wave', size: 3.2, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.add(e, { k: 'air', t: .9, src: u.id }); s.add(e, { k: 'slow', v: .4, t: 2.9, src: u.id }); } }); } },
    ],
    stat(s, u, S) { if (s.W.wet(u.x, u.z)) S.ms *= 1.18; },
    onhit(s, u, e) { u.n3 = (u.n3 || 0) + 1; if (u.n3 % 3) return; s.fx('area', u.el, u.x, u.z, 4, 'spin', u.id, 0); s.heal(u, u, u.S.mx * .03); s.around(u, u.x, u.z, 4.2, (q) => { if (q !== e) s.hit(u, q, u.S.ad * .6, 'p', { quiet: 1 }); }); },
  },
  // ---- marksmen ----------------------------------------------------------------
  dilo: {
    name: 'Độc Mào', species: 'Dilophosaurus', role: 'marksman', el: EL.poison, coat: 0, len: 4.8, r: 1.15, hard: 2, dmg: 'p', shot: 'glob', shotSize: .34,
    about: 'Bắn nọc từ xa. Độc ngấm dần, càng lâu càng đau.',
    st: { hp: [570, 96], mp: [310, 38], ad: [59, 3.3], ar: [24, 4], mr: [30, 1.3], as: [.67, .032], ms: 6.6, range: 11 },
    order: [0, 1, 2], build: ['fang0', 'boots', 'frenzy', 'crush', 'drain', 'pierce', 'storm'],
    p: { name: 'Nọc Ngấm', ic: 'drop', text: 'Đòn đánh và Q tiêm nọc, chồng 5 lần. Mỗi tầng gây 2 cộng 0,55 mỗi cấp cộng 5% sát thương thêm mỗi giây, kéo dài 4 giây.' },
    k: [
      { name: 'Phun Nọc', ic: 'spit', aim: 'line', range: 17, w: .95, cd: [6.5, 6, 5.5, 5, 4.5], mp: 32, ct: .2, act: 'spit', ai: 'dmg', n: { a: n([35, 60, 85, 110, 135], { ad: 1.05 }) }, text: 'Phun tia nọc xa, trúng con đầu tiên gây {a} sát thương, tiêm hai tầng nọc. Trúng đích thì chiêu hồi nhanh 1,5 giây.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 32, range: 17, w: .95, vis: 'glob', size: .55, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.venom(u, e, 2); u.cd[0] = Math.max(0, u.cd[0] - 1.5); } }); } },
      { name: 'Vũng Độc', ic: 'pool', aim: 'point', range: 14, r: 3.8, cd: [15, 14, 13, 12, 11], mp: 60, ct: .2, act: 'spit', ai: 'zone', n: { a: n([18, 28, 38, 48, 58], { bad: .15, ap: .2 }) }, text: 'Nhổ vũng độc tồn tại 4 giây, mỗi nửa giây gây {a} sát thương phép, làm chậm 30% và giảm hồi máu của kẻ đứng trong.',
        run(s, u, r, t) { s.fx('proj', s.nid(), u.el, u.x, 2.2, u.z, (t.x - u.x) / .45, 5, (t.z - u.z) / .45, .45, .6, 'glob', 0, 0, 22, 0); s.later(.45, () => { s.fx('area', u.el, t.x, t.z, 3.8, 'burst', u.id, 0); s.zone(u, { x: t.x, z: t.z, r: 3.8, dur: 4, every: .5, vis: 'pool', foe: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm', { quiet: 1 }); s.add(e, { k: 'slow', v: .3, t: .8, src: u.id, tag: 'mire' }); s.add(e, { k: 'griev', v: .4, t: 2, tag: 'griev' }); } }); }); } },
      { name: 'Bung Mào', ic: 'frill', aim: 'dash', range: 5.8, cd: [18, 16.5, 15, 13.5, 12], mp: 45, act: 'leap', ai: 'kite', n: { a: n([25, 32, 39, 46, 53]) }, text: 'Bật nhanh về hướng trỏ rồi bung mào: đánh nhanh thêm {a}% trong 4 giây.',
        run(s, u, r, t) { s.dash(u, { x: u.x + sin(t.yaw) * 5.8, z: u.z + cos(t.yaw) * 5.8, speed: 25 }); s.add(u, { k: 'asp', v: this.n.a.v[r - 1] / 100, t: 4, tag: 'frill' }); s.fx('puff', u.el, u.x, u.z); } },
      { name: 'Mưa Axit', ic: 'rain', aim: 'point', range: 19, r: 6, cd: [110, 95, 80], mp: 100, ct: .35, act: 'roar', ai: 'team', n: { a: n([42, 66, 90], { bad: .28, ap: .2 }) }, text: 'Gọi mưa axit xuống một vùng trong 3 giây. Mỗi 0,4 giây gây {a} sát thương phép, làm chậm 35% và tiêm một tầng nọc.',
        run(s, u, r, t) { s.zone(u, { x: t.x, z: t.z, r: 6, dur: 3.1, every: .4, vis: 'pool', foe: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.venom(u, e, 1); s.add(e, { k: 'slow', v: .35, t: .7, src: u.id, tag: 'acid' }); }, each: () => { for (let i = 0; i < 3; i++) { const a = s.rnd() * 6.28, d = Math.sqrt(s.rnd()) * 5; s.fx('rain', u.el, t.x + sin(a) * d, t.z + cos(a) * d, 1.7, .4, 'drop'); } } }); } },
    ],
    onhit(s, u, e) { s.venom(u, e, 1); },
  },
  kentro: {
    name: 'Thiết Gai', species: 'Kentrosaurus', role: 'marksman', el: EL.metal, coat: 0, len: 4.7, r: 1.25, hard: 1, dmg: 'p', shot: 'spike', shotSize: .42,
    about: 'Bắn gai thép. Tầm xa, chí mạng, bắn nhiều mục tiêu.',
    st: { hp: [580, 98], mp: [300, 36], ad: [63, 3.6], ar: [28, 4.2], mr: [30, 1.3], as: [.65, .03], ms: 6.5, range: 11.4 },
    order: [0, 1, 2], build: ['fang0', 'boots', 'crush', 'frenzy', 'pierce', 'drain', 'night'],
    p: { name: 'Gai Nảy', ic: 'spike', text: 'Mỗi đòn đánh thứ tư chắc chắn chí mạng và nảy sang một kẻ địch gần đó, gây 60% sát thương.' },
    k: [
      { name: 'Gai Xuyên Phá', ic: 'lance', aim: 'line', range: 23, w: 1.15, cd: [10, 9.5, 9, 8.5, 8], mp: 50, ct: .5, act: 'tail', ai: 'dmg', n: { a: n([50, 95, 140, 185, 230], { ad: 1.15 }) }, text: 'Dồn lực bắn gai khổng lồ xuyên cả đường, gây {a} sát thương, giảm 12% sau mỗi mục tiêu.',
        run(s, u, r, t) { let q = 1; s.shoot(u, { yaw: t.yaw, speed: 40, range: 23, w: 1.15, pierce: 1, vis: 'lance', size: .62, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r) * q, 'p'); q = Math.max(.5, q - .12); } }); } },
      { name: 'Bãi Gai', ic: 'trap', aim: 'point', range: 13, r: 3.5, cd: [17, 16, 15, 14, 13], mp: 55, ct: .2, act: 'slam', ai: 'zone', n: { a: n([18, 28, 38, 48, 58], { bad: .2 }), t: n([.7, .8, .9, 1, 1.1]) }, text: 'Rải bãi gai thép 4 giây. Kẻ bước vào lần đầu bị ghim {t} giây, mỗi nửa giây chịu {a} sát thương.',
        run(s, u, r, t) { const seen = new Set(); s.later(.3, () => s.zone(u, { x: t.x, z: t.z, r: 3.5, dur: 4, every: .5, vis: 'thorns', foe: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p', { quiet: 1 }); if (!seen.has(e.id)) { seen.add(e.id); s.add(e, { k: 'root', t: this.n.t.v[r - 1], src: u.id }); } } })); } },
      { name: 'Quất Đuôi', ic: 'tail', aim: 'self', r: 5, cd: [16, 15, 14, 13, 12], mp: 45, act: 'tail', ai: 'peel', n: { a: n([50, 80, 110, 140, 170], { bad: .6 }) }, text: 'Quất đuôi gai quanh mình, gây {a} sát thương, đẩy lùi kẻ địch 4,5 mét và làm chậm 35% trong 1,5 giây.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 5, 'spin', u.id, 0); s.around(u, u.x, u.z, 5, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); s.add(e, { k: 'slow', v: .35, t: 1.5, src: u.id }); s.push(u, e, atan2(e.x - u.x, e.z - u.z), 4.5); }); } },
      { name: 'Vạn Gai', ic: 'burst', aim: 'self', cd: [100, 85, 70], mp: 100, act: 'roar', ai: 'fight', n: { a: n([35, 50, 65]) }, text: 'Trong 8 giây: đánh nhanh thêm {a}%, mỗi phát bắn kèm hai gai phụ vào kẻ địch khác trong tầm, gây 55% sát thương.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 4.5, 'spikes', u.id, 0); s.add(u, { k: 'asp', v: this.n.a.v[r - 1] / 100, t: 8, tag: 'many' }); s.add(u, { k: 'many', v: 1, t: 8, tag: 'many' }); } },
    ],
    crit(s, u) { return ((u.n4 || 0) + 1) % 4 === 0; },
    fired(s, u, e) { if (u.fx.some((f) => f.k === 'many')) s.foes(u, u.x, u.z, u.S.range + 2).filter((q) => q !== e && !q.still).sort((a, b) => s.d(u, a) - s.d(u, b)).slice(0, 2).forEach((q) => s.shoot(u, { tgt: q, speed: 34, vis: 'spike', size: .3, hit: (k) => s.hit(u, k, u.S.ad * .55, 'p', { quiet: 1 }) })); },
    onhit(s, u, e) { u.n4 = (u.n4 || 0) + 1; if (u.n4 % 4) return; const q = s.foes(u, e.x, e.z, 7).filter((k) => k !== e && !k.still).sort((a, b) => a.hp - b.hp)[0]; if (q) s.shoot(u, { from: e, tgt: q, speed: 30, vis: 'spike', size: .34, hit: (k) => s.hit(u, k, u.S.ad * .6, 'p', { quiet: 1 }) }); },
  },
  // ---- healers -----------------------------------------------------------------
  para: {
    name: 'Quang Ca', species: 'Parasaurolophus', role: 'healer', el: EL.light, coat: 0, len: 5.6, r: 1.3, hard: 1, dmg: 'm', shot: 'orb', shotSize: .3,
    about: 'Tiếng tù và chữa lành. Hồi máu cả đội, tăng tốc giao tranh.',
    st: { hp: [570, 94], mp: [400, 52], ad: [51, 2.8], ar: [27, 4.2], mr: [31, 1.4], as: [.64, .02], ms: 6.6, range: 10.5 },
    order: [1, 2, 0], build: ['ring0', 'boots', 'censer', 'vital', 'frost2', 'storm', 'bark'],
    p: { name: 'Khúc Hành Quân', ic: 'note', text: 'Đồng minh được hồi máu hoặc nhận giáp chạy nhanh thêm 18% trong 2 giây.' },
    k: [
      { name: 'Sóng Âm', ic: 'sound', aim: 'cone', range: 9, arc: .85, cd: [9, 8.5, 8, 7.5, 7], mp: 50, ct: .2, act: 'roar', ai: 'dmg', n: { a: n([65, 100, 135, 170, 205], { ap: .6 }), h: n([25, 35, 45, 55, 65], { ap: .15 }) }, text: 'Thổi sóng âm hình quạt, gây {a} sát thương phép, làm chậm 30%. Mỗi tướng trúng đòn hồi {h} máu cho đồng minh yếu nhất ở gần.',
        run(s, u, r, t) { s.fx('cone', u.id, u.el, 9, .85, .4, 'blast', 0); s.fan(u, t.yaw, 9.2, .85, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.add(e, { k: 'slow', v: .3, t: 1.5, src: u.id }); if (e.kind === 'champ') { const q = s.weak(u, 11); if (q) s.heal(u, q, s.val(u, this.n.h, r)); } }); } },
      { name: 'Khúc Hồi Sinh', ic: 'heart', aim: 'ally', range: 13, cd: [10, 9.5, 9, 8.5, 8], mp: [60, 70, 80, 90, 100], act: 'roar', ai: 'heal', n: { a: n([75, 115, 155, 195, 235], { ap: .5 }) }, text: 'Hồi {a} máu cho một đồng minh, rồi nảy sang hai đồng minh gần đó với 60% hiệu quả. Không trỏ vào ai thì tự chọn con yếu nhất.',
        run(s, u, r, t) { const done = new Set(); let from = u, e = s.get(t.id) || u, k = 1; for (let i = 0; i < 3 && e; i++) { const a = from, b = e, q = k; done.add(b); s.later(i * .15, () => { if (b.dead) return; if (a !== b) s.fx('chain', u.el, [a.id, b.id]); s.fx('area', u.el, b.x, b.z, 1.8, 'pillar', b.id, 0); s.heal(u, b, s.val(u, this.n.a, r) * q); }); from = e; k = .6; e = s.pals(u, e.x, e.z, 8).filter((q2) => !done.has(q2)).sort((x, y) => x.hp / x.S.mx - y.hp / y.S.mx)[0]; } } },
      { name: 'Hành Khúc', ic: 'note', aim: 'self', r: 11, ally: 1, cd: [14, 13, 12, 11, 10], mp: 70, act: 'roar', ai: 'shield', n: { a: n([50, 80, 110, 140, 170], { ap: .35 }) }, text: 'Đồng minh quanh 11 mét nhận lớp giáp {a} và chạy nhanh thêm 25% trong 2,5 giây.',
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 11, 'ring', u.id, 0); s.pals(u, u.x, u.z, 11, (e) => { s.shield(u, e, s.val(u, this.n.a, r), 2.5, 'march'); s.add(e, { k: 'haste', v: .25, t: 2.5, tag: 'march' }); }); } },
      { name: 'Tù Và Cổ Đại', ic: 'horn', aim: 'line', range: 19, w: 2.6, cd: [120, 105, 90], mp: 100, ct: .4, act: 'roar', ai: 'team', n: { a: n([150, 240, 330], { ap: .6 }), h: n([150, 250, 350], { ap: .5 }) }, text: 'Thổi luồng sáng chạy xa. Kẻ địch chịu {a} sát thương phép và choáng 1,3 giây, đồng minh trên đường được hồi {h} máu.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 25, range: 19, w: 2.6, pierce: 1, vis: 'wave', size: 2.8, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.add(e, { k: 'stun', t: 1.3, src: u.id }); }, ally: (e) => s.heal(u, e, s.val(u, this.n.h, r)) }); } },
    ],
    aided(s, u, e) { if (e !== u) s.add(e, { k: 'haste', v: .18, t: 2, tag: 'tune' }); },
  },
  theri: {
    name: 'Mộc Linh', species: 'Therizinosaurus', role: 'healer', el: EL.wood, coat: 0, len: 5.2, r: 1.3, hard: 2, dmg: 'm', shot: 'orb', shotSize: .3,
    about: 'Thần rừng vuốt dài. Trói kẻ địch, che chở đồng đội.',
    st: { hp: [590, 97], mp: [390, 50], ad: [52, 2.9], ar: [29, 4.3], mr: [31, 1.5], as: [.64, .02], ms: 6.6, range: 9.6 },
    order: [2, 1, 0], build: ['ring0', 'boots', 'censer', 'frost2', 'vital', 'storm', 'glacier'],
    p: { name: 'Cỏ Lành', ic: 'leaf', text: 'Tướng đồng minh trong 9 mét hồi 0,7% máu tối đa mỗi giây. Chiêu hồi máu lên đồng minh dưới 40% máu mạnh thêm 30%.' },
    k: [
      { name: 'Rễ Trói', ic: 'root', aim: 'line', range: 13.5, w: 1.1, cd: [12, 11, 10, 9, 8], mp: 55, ct: .22, act: 'swipe', ai: 'cc', n: { a: n([70, 110, 150, 190, 230], { ap: .6 }), t: n([1.1, 1.25, 1.4, 1.55, 1.7]) }, text: 'Phóng rễ, trúng con đầu tiên gây {a} sát thương phép và trói chân {t} giây.',
        run(s, u, r, t) { s.shoot(u, { yaw: t.yaw, speed: 25, range: 13.5, w: 1.1, vis: 'orb', size: .6, hit: (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'm'); s.add(e, { k: 'root', t: this.n.t.v[r - 1], src: u.id }); s.fx('area', u.el, e.x, e.z, 2, 'spikes', u.id, 0); } }); } },
      { name: 'Vườn Hồi Sinh', ic: 'flower', aim: 'point', range: 11, r: 4.8, ally: 1, cd: [15, 14, 13, 12, 11], mp: [70, 80, 90, 100, 110], ct: .15, act: 'slam', ai: 'healzone', n: { a: n([18, 27, 36, 45, 54], { ap: .13 }) }, text: 'Trồng khu vườn 4 giây. Mỗi nửa giây hồi {a} máu cho tướng đồng minh đứng trong và làm chậm kẻ địch 25%.',
        run(s, u, r, t) { s.zone(u, { x: t.x, z: t.z, r: 4.8, dur: 4, every: .5, vis: 'nest', foe: (e) => s.add(e, { k: 'slow', v: .25, t: .7, src: u.id, tag: 'vine' }), pal: (e) => s.heal(u, e, s.val(u, this.n.a, r), 1) }); } },
      { name: 'Vỏ Cây', ic: 'shield', aim: 'ally', range: 12, cd: [10, 9.5, 9, 8.5, 8], mp: 60, act: 'swipe', ai: 'shield1', n: { a: n([80, 120, 160, 200, 240], { ap: .5 }), b: n([50, 80, 110, 140, 170], { ap: .4 }) }, text: 'Bọc đồng minh lớp giáp {a} trong 3 giây. Khi vỡ hoặc hết giờ, vỏ nổ gây {b} sát thương phép quanh đó và làm chậm 30%.',
        run(s, u, r, t) { const e = s.get(t.id) || u; s.fx('orbit', e.id, u.el, 5, 3, 2.2, 'orb'); s.shield(u, e, s.val(u, this.n.a, r), 3, 'bark', () => { if (e.dead) return; s.fx('area', u.el, e.x, e.z, 3.8, 'burst', e.id, 0); s.around(u, e.x, e.z, 3.8, (q) => { s.hit(u, q, s.val(u, this.n.b, r), 'm'); s.add(q, { k: 'slow', v: .3, t: 1.2, src: u.id }); }); }); } },
      { name: 'Rừng Che Chở', ic: 'tree', aim: 'ally', range: 13, r: 6.5, cd: [130, 110, 90], mp: 100, act: 'slam', ai: 'save', n: { a: n([180, 300, 420], { ap: .65 }), b: n([100, 170, 240], { ap: .4 }) }, text: 'Rừng mọc quanh một đồng minh: tướng đội mình trong 6,5 mét hồi {a} máu và giảm 40% sát thương nhận vào trong 2,5 giây. Kẻ địch chịu {b} sát thương phép, bị trói 1 giây.',
        run(s, u, r, t) { const e = s.get(t.id) || u; s.fx('area', u.el, e.x, e.z, 6.5, 'pillars', e.id, 3); s.fx('area', u.el, e.x, e.z, 6.5, 'spikes', e.id, 0); s.pals(u, e.x, e.z, 6.5, (q) => { s.heal(u, q, s.val(u, this.n.a, r)); s.add(q, { k: 'dr', v: .4, t: 2.5, tag: 'grove' }); }); s.around(u, e.x, e.z, 6.5, (q) => { s.hit(u, q, s.val(u, this.n.b, r), 'm'); s.add(q, { k: 'root', t: 1, src: u.id }); }); } },
    ],
    healMod(s, u, e) { return e.hp / e.S.mx < .4 ? 1.3 : 1; },
    tick(s, u, dt) { u.aura = (u.aura || 0) + dt; if (u.aura < 1) return; u.aura -= 1; s.pals(u, u.x, u.z, 9, (e) => { if (e.hp < e.S.mx) e.hp = min(e.S.mx, e.hp + e.S.mx * .007); }); },
  },
};
export const IDS = Object.keys(CHAMPS);
export const byRole = (r) => IDS.filter((i) => CHAMPS[i].role === r);
/** words of a skill with its numbers at a rank (1 when not learnt yet) */
export function tell(sk, r, S) {
  r = Math.max(1, r); return sk.text.replace(/\{(\w)\}/g, (_, k) => { const q = sk.n[k], v = q.v[Math.min(r, q.v.length) - 1]; let t = v; if (S) t += (q.ad || 0) * S.ad + (q.bad || 0) * S.bad + (q.ap || 0) * S.ap + (q.hp || 0) * S.mx; return (Number.isInteger(v) ? Math.round(t) : Math.round(t * 100) / 100).toString().replace('.', ','); });
}
export const SPELLS = [
  { name: 'Tốc Biến', ic: 'dash', cd: 150, aim: 'point', range: 8, text: 'Dịch chuyển tức thì 8 mét về hướng trỏ, qua được tường.' },
  { name: 'Hồi Phục', ic: 'heart', cd: 120, aim: 'self', r: 14, text: 'Hồi máu ngay cho mình và đồng minh yếu nhất ở gần, cả hai chạy nhanh thêm 30% trong 1,5 giây.' },
];

