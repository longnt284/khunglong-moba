// Assassins: get in, kill one weak target, get out.
import { EL } from '../../elements.js'; import { n, sin, cos, min, max, hypot, behind, lerp, again, offline } from './kit.js';
/** Allosaurus: open wounds that pile up to five */
const gash = (s, u, e, k) => { if (e.still || e.dead) return; const f = s.tagged(e, 'gash' + u.id), c = min(5, (f?.n || 0) + k); s.add(e, { k: 'dot', dps: c * (2 + u.lv * .7 + u.S.bad * .05) * (s.tagged(u, 'moon') ? 1.6 : 1), ty: 'p', src: u.id, t: 5, tag: 'gash' + u.id, n: c, acc: f?.acc || 0 }); };
const wounds = (s, u, e) => s.tagged(e, 'gash' + u.id)?.n || 0;
/** Microraptor: feathers that lie on the ground until they are called back */
const plume = (s, u, x, z) => { u.plumes = (u.plumes || []).filter((q) => !q.dead && q.till > s.t); if (u.plumes.length >= 9) u.plumes.shift().dead = 1; u.plumes.push(s.zone(u, { x, z, r: .7, dur: 7, every: 99, vis: 'plume' })); };
const lying = (s, u) => (u.plumes || []).filter((q) => !q.dead && q.till > s.t);
export default {
  raptor: {
    name: 'Dạ Trảo', species: 'Velociraptor', role: 'assassin', el: EL.dark, len: 4.3, r: 1.05, hard: 2, dmg: 'p', wu: .2,
    about: 'Bóng đêm có vuốt. Luôn tìm đường ra sau lưng con mồi.',
    st: { hp: [625, 104], mp: [300, 40], ad: [64, 3.5], ar: [30, 4.3], mr: [32, 1.6], as: [.74, .03], ms: 7, range: 1.8 },
    order: [0, 2, 1], paths: { 'Sát lực': ['fang0', 'boots', 'night', 'iron3', 'phantom', 'pierce', 'debt', 'veil'], 'Dồn sát thương': ['fang0', 'boots', 'debt', 'wise3', 'crush', 'pierce', 'night', 'deathdance'], 'Bền bỉ': ['fang0', 'boots', 'cleave', 'mercury3', 'night', 'survivor', 'deathdance', 'pierce'] },
    p: { name: 'Đâm Sau Lưng', ic: 'eye', text: 'Đòn đánh và Vồ Mồi từ sau lưng tướng địch mạnh thêm 26%. Hạ hoặc góp sức hạ tướng: Vồ Mồi hồi ngay, chạy nhanh thêm 30% trong 2,5 giây.' },
    k: [
      { name: 'Vồ Mồi', ic: 'claw', aim: 'unit', range: 7, cd: [9, 8, 7, 6, 5], mp: 35, act: 'leap', ai: 'gap', n: { a: n([65, 95, 125, 155, 185], { bad: 1.05 }) }, text: 'Vồ xuyên qua mục tiêu và đáp xuống ngay sau lưng nó, gây {a} sát thương.',
        run(s, u, r, t) { const e = s.get(t.id), d = e.r + u.r + .45, p = s.W.nearest(e.x + sin(t.yaw) * d, e.z + cos(t.yaw) * d); s.dash(u, { x: p.x, z: p.z, speed: 32, over: 1, trail: 1, end: () => { if (e.dead) return; u.yaw = Math.atan2(e.x - u.x, e.z - u.z); s.hit(u, e, s.val(u, this.n.a, r), 'p', { onhit: 1 }); s.fx('cone', u.id, u.el, 3.4, 1.5, .3, 'cross', 0); s.order(u, { t: 'atk', id: e.id }); } }); } },
      { name: 'Màn Đêm', ic: 'moon', aim: 'self', cd: [16, 15, 14, 13, 12], mp: 50, act: 'roar', ai: 'stealth', n: { a: n([40, 60, 80, 100, 120], { bad: .5 }), t: n([1.6, 1.8, 2, 2.2, 2.4]) }, text: 'Tàng hình {t} giây, chạy nhanh thêm 30%. Đòn đánh kế tiếp gây thêm {a} sát thương và làm câm lặng 0,8 giây.',
        run(s, u, r) { const t = this.n.t.v[r - 1]; s.fx('area', u.el, u.x, u.z, 3.5, 'gust', u.id, 0); s.add(u, { k: 'hide', t, tag: 'hide' }); s.add(u, { k: 'haste', v: .3, t: t + .5, tag: 'night' }); s.add(u, { k: 'emp', v: s.val(u, this.n.a, r), ty: 'p', t: t + 4, tag: 'emp', then: (e) => s.add(e, { k: 'sil', t: .8, src: u.id }) }); } },
      { name: 'Dao Xương', ic: 'fang', aim: 'line', range: 10, w: 1.3, cd: [10, 9, 8, 7, 6], mp: 45, ct: .16, act: 'swipe', ai: 'dmg', n: { a: n([50, 75, 100, 125, 150], { bad: .65 }) }, text: 'Ném dao xương bay ra rồi quay về tay. Mỗi lượt gây {a} sát thương lên mọi mục tiêu, lượt về làm chậm 40% trong 1,4 giây.',
        run(s, u, r, t) { const hit = (slow) => (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); if (slow) s.add(e, { k: 'slow', v: .4, t: 1.4, src: u.id }); }; s.shoot(u, { yaw: t.yaw, speed: 24, range: 10, w: 1.3, pierce: 1, vis: 'blade', size: .7, hit: hit(0), done: (x, z) => { const d = hypot(u.x - x, u.z - z); if (!u.dead && d > 1) s.shoot(u, { from: { x, z, r: 0 }, yaw: Math.atan2(u.x - x, u.z - z), speed: 27, range: d, w: 1.3, pierce: 1, vis: 'blade', size: .7, hit: hit(1) }); } }); } },
      { name: 'Kết Liễu', ic: 'skull', aim: 'unit', champ: 1, range: 9.5, cd: [85, 70, 55], mp: 100, act: 'leap', ai: 'kill', n: { a: n([140, 230, 320], { bad: 1 }) }, text: 'Hiện ra sau lưng một tướng, gây {a} cộng 25% máu đã mất của mục tiêu. Nếu hạ được, chiêu hồi 60%.',
        run(s, u, r, t) { const e = s.get(t.id); s.blink(u, e.x - sin(e.yaw) * (e.r + u.r + .4), e.z - cos(e.yaw) * (e.r + u.r + .4), e); s.add(u, { k: 'unt', t: .25 }); s.later(.18, () => { if (e.dead || u.dead) return; s.fx('cone', u.id, u.el, 4.2, 2, .34, 'cross', 0); s.fx('area', u.el, e.x, e.z, 2.4, 'impact', u.id, 0); s.hit(u, e, s.val(u, this.n.a, r) + (e.S.mx - e.hp) * .25, 'p'); if (e.dead) u.cd[3] *= .4; else s.order(u, { t: 'atk', id: e.id }); }); } },
    ],
    dmgMod(s, u, e, ty, o) { return e.kind === 'champ' && (o.basic || o.onhit) && behind(u, e) ? 1.26 : 1; },
    takedown(s, u) { u.cd[0] = 0; s.add(u, { k: 'haste', v: .3, t: 2.5, tag: 'hunt' }); },
  },
  utah: {
    name: 'Lôi Nha', species: 'Utahraptor', role: 'assassin', el: EL.volt, len: 5, r: 1.15, hard: 3, dmg: 'm', wu: .22,
    about: 'Tia chớp sống. Lao vào, phóng điện rồi giật lùi về chỗ cũ.',
    st: { hp: [640, 107], mp: [380, 48], ad: [62, 3.3], ar: [30, 4.4], mr: [34, 1.8], as: [.68, .022], ms: 6.9, range: 2 },
    order: [0, 1, 2], paths: { 'Dồn phép': ['ring0', 'boots', 'storm', 'witch3', 'duskflame', 'crown', 'void', 'hourglass'], 'Đánh rồi chém': ['ring0', 'boots', 'seal', 'wise3', 'storm', 'crown', 'void', 'soulring'], 'Trụ lâu': ['ring0', 'boots', 'soulring', 'mercury3', 'mask', 'hourglass', 'void', 'crown'] },
    p: { name: 'Tích Điện', ic: 'bolt', text: 'Chiêu trúng tướng để lại một điện tích. Đủ ba điện tích thì nổ, gây 30 cộng 10 mỗi cấp cộng 30% phép và làm giật 0,3 giây.' },
    k: [
      { name: 'Cầu Sét', ic: 'ring', aim: 'line', range: 12, w: 2.4, cd: [8, 7.5, 7, 6.5, 6], mp: 50, ct: .2, act: 'breath', ai: 'dmg', n: { a: n([26, 39, 52, 65, 78], { ap: .23 }) }, text: 'Thả quả cầu điện trôi chậm tới trước. Mỗi 0,3 giây nó giật mọi kẻ địch quanh nó, mỗi lần {a} sát thương phép.',
        run(s, u, r, t) { const seen = new Set(); s.zone(u, { x: u.x + sin(t.yaw) * 1.5, z: u.z + cos(t.yaw) * 1.5, vx: sin(t.yaw) * 7.6, vz: cos(t.yaw) * 7.6, r: 2.4, dur: 1.5, every: .3, vis: 'ball', foe: (e) => { const old = seen.has(e.id); seen.add(e.id); s.hit(u, e, s.val(u, this.n.a, r), 'm', old ? { quiet: 1 } : {}); } }); } },
      { name: 'Khiên Tĩnh Điện', ic: 'shield', aim: 'self', r: 5, cd: [13, 12, 11, 10, 9], mp: 55, act: 'swipe', ai: 'guard', n: { a: n([50, 80, 110, 140, 170], { ap: .35 }), b: n([65, 100, 135, 170, 205], { ap: .55 }) }, text: 'Bọc mình lớp giáp {a} trong 2 giây. Khi vỡ hoặc hết giờ, khiên phóng điện quanh thân gây {b} sát thương phép và làm chậm 30%.',
        run(s, u, r) { s.fx('orbit', u.id, u.el, 4, 2, 2.4, 'orb'); s.shield(u, u, s.val(u, this.n.a, r), 2, 'static', () => { if (u.dead) return; s.fx('area', u.el, u.x, u.z, 5, 'nova', u.id, 0); s.around(u, u.x, u.z, 5, (e) => { s.hit(u, e, s.val(u, this.n.b, r), 'm'); s.add(e, { k: 'slow', v: .3, t: 1.5, src: u.id }); }); }); } },
      { name: 'Dịch Chớp', ic: 'dash', aim: 'point', range: 8, cd: [16, 14.5, 13, 11.5, 10], mp: 60, act: 'leap', ai: 'gap', n: { a: n([50, 75, 100, 125, 150], { ap: .5 }) }, text: 'Dịch chuyển tức thì tới chỗ trỏ. Đòn đánh kế tiếp gây thêm {a} sát thương phép. Bấm lần nữa trong 3 giây để giật về chỗ cũ.',
        run(s, u, r, t) { const x = u.x, z = u.z; s.blink(u, t.x, t.z); s.zone(u, { x, z, r: 1.2, dur: 3, every: 99, vis: 'rune' }); again(s, u, 2, 3, { x, z, from: s.t + .4 }); s.add(u, { k: 'emp', v: s.val(u, this.n.a, r), ty: 'm', t: 4, tag: 'emp' }); s.around(u, u.x, u.z, 3, (e) => s.charge(u, e)); },
        again(s, u, r, t, f) { s.blink(u, f.x, f.z); }, re: (s, u, e, c, f) => (c.flee || (f.t < 1.6 && u.hp < u.S.mx * .55 && !c.kill) || (u.cd[0] > 0 && u.cd[1] > 0 && c.foes.length > 1) ? u : null) },
      { name: 'Hóa Sét', ic: 'storm', aim: 'self', r: 9, cd: [95, 80, 65], mp: 100, act: 'roar', ai: 'kill', n: { a: n([75, 120, 165], { ap: .32 }) }, text: 'Hóa thành sét trong 1,3 giây, không ai chọn trúng. Đánh nảy 5 lần vào kẻ địch gần đó, ưu tiên tướng, mỗi lần {a} sát thương phép.',
        run(s, u, r) { s.add(u, { k: 'unt', t: 1.35, tag: 'unt' }); s.fx('area', u.el, u.x, u.z, 4, 'nova', u.id, 0); let last = null; for (let i = 0; i < 5; i++) s.later(.1 + i * .25, () => { if (u.dead) return; const l = s.foes(u, u.x, u.z, 9), c = l.filter((e) => e.kind === 'champ'), p = c.length ? c : l; if (!p.length) return; const e = p.length > 1 ? p.filter((q) => q !== last).sort((a, b) => a.hp - b.hp)[0] : p[0]; last = e; s.fx('chain', u.el, [u.id, e.id]); const a = s.rnd() * 6.28; s.blink(u, e.x + sin(a) * 1.8, e.z + cos(a) * 1.8, e); s.hit(u, e, s.val(u, this.n.a, r), 'm'); }); } },
    ],
    skillHit(s, u, e) { s.charge(u, e); },
  },
  allo: {
    name: 'Huyết Nha', species: 'Allosaurus', role: 'assassin', el: EL.blood, len: 5.4, r: 1.25, hard: 2, dmg: 'p', wu: .22,
    about: 'Ngửi thấy máu là không buông. Rạch vết thương rồi hút cạn.',
    st: { hp: [620, 103], mp: [290, 38], ad: [62, 3.35], ar: [31, 4.4], mr: [32, 1.7], as: [.7, .029], ms: 6.95, range: 1.9 },
    order: [0, 1, 2], paths: { 'Chảy máu': ['fang0', 'boots', 'cleave', 'iron3', 'axe', 'night', 'deathdance', 'bloodfang'], 'Sát lực': ['fang0', 'boots', 'night', 'wise3', 'breaker', 'pierce', 'debt', 'deathdance'], 'Trâu máu': ['fang0', 'boots', 'axe', 'mercury3', 'survivor', 'deathdance', 'maw', 'giant'] },
    p: { name: 'Mùi Máu', ic: 'drop', text: 'Đòn đánh và chiêu rạch vết thương, chồng 5 lần, chảy máu trong 5 giây. Tướng địch dưới 40% máu trong 25 mét bị lộ vị trí, và Huyết Nha chạy nhanh thêm 18% khi có con mồi như vậy.' },
    k: [
      { name: 'Cắn Xé', ic: 'jaw', aim: 'cone', range: 4.4, arc: 1.5, cd: [7.5, 7, 6.5, 6, 5.5], mp: 32, ct: .14, act: 'bite', ai: 'dmg', n: { a: n([32, 48, 64, 80, 96], { ad: .5 }) }, text: 'Cắn liền hai nhát phía trước, mỗi nhát gây {a} sát thương và rạch một vết thương.',
        run(s, u, r, t) { for (const k of [0, 1]) s.later(k * .24 + .01, () => { if (u.dead) return; s.fx('cone', u.id, u.el, 4.6, 1.5, .3, 'jaws', 0); if (k) s.say(u, 'cast', u.id, 0, 'bite', 0); s.fan(u, k ? u.yaw : t.yaw, 4.6, 1.5, (e) => { s.hit(u, e, s.val(u, this.n.a, r), 'p'); gash(s, u, e, 1); }); }); } },
      { name: 'Hút Huyết', ic: 'drop', aim: 'self', r: 7.5, cd: [13, 12, 11, 10, 9], mp: 50, act: 'roar', ai: 'aoe', n: { a: n([14, 20, 26, 32, 38], { bad: .2 }), b: n([12, 17, 22, 27, 32], { bad: .12 }) }, text: 'Rút hết vết thương trên mọi kẻ địch quanh 7,5 mét: mỗi vết gây {a} sát thương và hồi {b} máu (lính và quái hồi một phần ba).',
        bot: (s, u, e, c) => (e && s.foes(u, u.x, u.z, 7).some((q) => { const w = wounds(s, u, q); return q.kind === 'champ' ? w >= 4 || (w > 1 && u.hp < u.S.mx * .5) : w >= 4 && u.hp < u.S.mx * .6; }) ? u : null),
        run(s, u, r) { s.fx('area', u.el, u.x, u.z, 7.5, 'ring', u.id, 0); for (const e of s.foes(u, u.x, u.z, 7.5)) { const f = s.tagged(e, 'gash' + u.id); if (!f) continue; const w = f.n; e.fx.splice(e.fx.indexOf(f), 1); s.fx('chain', u.el, [e.id, u.id]); s.hit(u, e, s.val(u, this.n.a, r) * w, 'p', { quiet: 1 }); s.heal(u, u, s.val(u, this.n.b, r) * w * (e.kind === 'champ' ? 1 : .33), 1); } } },
      { name: 'Nhảy Săn', ic: 'dash', aim: 'point', range: 7.5, r: 2.7, cd: [16, 14.5, 13, 11.5, 10], mp: 45, act: 'leap', ai: 'gap', n: { a: n([55, 85, 115, 145, 175], { bad: .75 }) }, text: 'Nhảy tới chỗ trỏ, qua được tường, gây {a} sát thương khi đáp. Đáp trúng kẻ có từ ba vết thương thì chiêu hồi 60%.',
        run(s, u, r, t) { s.dash(u, { x: t.x, z: t.z, speed: 21, over: 1, trail: 1, end: () => { let rich = 0; s.fx('area', u.el, u.x, u.z, 2.8, 'slam', u.id, 0); s.around(u, u.x, u.z, 2.8, (e) => { if (wounds(s, u, e) >= 3) rich = 1; s.hit(u, e, s.val(u, this.n.a, r), 'p'); gash(s, u, e, 1); }); if (rich) u.cd[2] *= .4; } }); } },
      { name: 'Huyết Nguyệt', ic: 'moon', aim: 'self', r: 8, cd: [110, 95, 80], mp: 100, act: 'roar', ai: 'fight', n: { a: n([20, 35, 50]), t: n([8, 9, 10]) }, text: 'Trăng máu mọc trong {t} giây: thêm {a} sát thương, chạy nhanh thêm 25%, vết thương chảy mạnh thêm 60%. Khi mở, rạch hai vết thương lên kẻ địch quanh 8 mét. Mỗi mạng hạ được kéo dài thêm 3 giây.',
        run(s, u, r) { const t = this.n.t.v[r - 1]; s.fx('area', u.el, u.x, u.z, 8, 'nova', u.id, 0); s.add(u, { k: 'moon', t, tag: 'moon' }); s.add(u, { k: 'ad', v: this.n.a.v[r - 1], t, tag: 'moonad' }); s.add(u, { k: 'haste', v: .25, t, tag: 'moonms' }); s.around(u, u.x, u.z, 8, (e) => { gash(s, u, e, 2); s.add(e, { k: 'slow', v: .4, t: 1, src: u.id }); }); } },
    ],
    onhit(s, u, e) { gash(s, u, e, 1); },
    tick(s, u) { if (s.t < (u.g.smell || 0)) return; u.g.smell = s.t + .4; for (const c of s.champs) if (c.team !== u.team && !c.dead && c.hp < c.S.mx * .4 && s.d(u, c) < 25) { (c.lit ||= [0, 0])[u.team] = s.t + .6; s.add(u, { k: 'haste', v: .18, t: .6, tag: 'smell' }); } },
    takedown(s, u) { for (const k of ['moon', 'moonad', 'moonms']) { const f = s.tagged(u, k); if (f) f.t += 3; } },
  },
  micro: {
    name: 'Vũ Ảnh', species: 'Microraptor', role: 'assassin', el: EL.wind, len: 4.2, r: .95, hard: 3, dmg: 'p', shot: 'feather', shotSize: .3, sv: 34, wu: .2,
    about: 'Bốn cánh, trăm lưỡi lông. Rải lông khắp nơi rồi gọi tất cả về.',
    st: { hp: [555, 92], mp: [310, 40], ad: [57, 3], ar: [26, 4], mr: [31, 1.5], as: [.72, .028], ms: 7, range: 6.8 },
    order: [0, 1, 2], paths: { 'Sát lực': ['fang0', 'boots', 'phantom', 'wise3', 'debt', 'pierce', 'night', 'veil'], 'Chí mạng': ['fang0', 'boots', 'scythe', 'swift3', 'crush', 'gale', 'pierce', 'bloodfang'], 'Dồn sát thương': ['fang0', 'boots', 'night', 'witch3', 'breaker', 'crush', 'pierce', 'debt'] },
    p: { name: 'Lông Rơi', ic: 'leaf', text: 'Chiêu và mỗi đòn đánh thứ ba để lại lông vũ trên đất trong 7 giây, tối đa 9 chiếc. Gọi Lông sẽ kéo tất cả về.' },
    k: [
      { name: 'Phóng Lông', ic: 'spike', aim: 'line', range: 11, w: .9, cd: [7, 6.5, 6, 5.5, 5], mp: 35, ct: .15, act: 'swipe', ai: 'dmg', n: { a: n([56, 86, 116, 146, 176], { bad: .75 }) }, text: 'Phóng ba chiếc lông hình quạt, xuyên mọi mục tiêu, chiếc đầu trúng gây {a} sát thương, chiếc sau 30%. Lông cắm lại ở cuối đường bay.',
        run(s, u, r, t) { const got = new Map(); for (const a of [-.17, 0, .17]) s.shoot(u, { yaw: t.yaw + a, speed: 30, range: 11, w: .9, pierce: 1, vis: 'feather', size: .42, hit: (e) => { const c = got.get(e) || 0; got.set(e, c + 1); s.hit(u, e, s.val(u, this.n.a, r) * (c ? .3 : 1), 'p', c ? { quiet: 1 } : {}); }, done: (x, z) => plume(s, u, x, z) }); } },
      { name: 'Gọi Lông', ic: 'whirl', aim: 'self', cd: [11, 10, 9, 8, 7], mp: 40, act: 'roar', ai: 'aoe', r: 12, n: { a: n([30, 43, 56, 69, 82], { bad: .38 }) }, text: 'Mọi lông vũ bay về, mỗi chiếc gây {a} sát thương lên kẻ địch trên đường, chiếc sau yếu hơn 12%. Trúng cùng một tướng ba chiếc thì trói chân 1 giây.',
        bot: (s, u, e) => { if (!e) return null; const l = lying(s, u); return l.filter((q) => offline(e, q, u) < 1.2 + e.r).length >= (e.kind === 'champ' ? 2 : 4) ? u : null; },
        run(s, u, r) { const c = new Map(); for (const q of lying(s, u)) { q.dead = 1; const d = hypot(u.x - q.x, u.z - q.z); s.shoot(u, { from: { x: q.x, z: q.z, r: 0 }, yaw: Math.atan2(u.x - q.x, u.z - q.z), speed: 34, range: max(1, d), w: 1.1, pierce: 1, vis: 'feather', size: .42, hit: (e) => { const k = (c.get(e) || 0) + 1; c.set(e, k); s.hit(u, e, s.val(u, this.n.a, r) * max(.3, 1.12 - k * .12), 'p', k > 1 ? { quiet: 1 } : {}); if (k === 3) { s.add(e, { k: 'root', t: 1, src: u.id }); s.fx('area', u.el, e.x, e.z, 2, 'spikes', u.id, 0); } } }); } u.plumes = []; } },
      { name: 'Lượn Gió', ic: 'dash', aim: 'point', range: 8, cd: [15, 13.5, 12, 10.5, 9], mp: 45, act: 'leap', ai: 'gap', n: { a: n([35, 55, 75, 95, 115], { bad: .4 }) }, text: 'Dang bốn cánh lượn tới chỗ trỏ, qua được tường, bỏ lại một chiếc lông ở chỗ cũ. Đòn đánh kế tiếp gây thêm {a} sát thương.',
        run(s, u, r, t) { plume(s, u, u.x, u.z); s.dash(u, { x: t.x, z: t.z, speed: 23, over: 1, trail: 1 }); s.add(u, { k: 'emp', v: s.val(u, this.n.a, r), ty: 'p', t: 4, tag: 'emp' }); } },
      { name: 'Vũ Bão', ic: 'burst', aim: 'self', r: 7, cd: [100, 85, 70], mp: 100, act: 'leap', ai: 'kill', n: { a: n([130, 215, 300], { bad: 1 }) }, text: 'Bay vút lên 1 giây, không ai chọn trúng, rồi trút mưa lông quanh 7 mét gây {a} sát thương và cắm bảy chiếc lông thành vòng.',
        bot: (s, u, e, c) => (c.fight && e?.kind === 'champ' && s.d(u, e) < 6 && (e.hp < e.S.mx * .75 || c.foes.length > 1) ? u : null),
        run(s, u, r) { s.add(u, { k: 'unt', t: 1.05, tag: 'unt' }); s.fx('area', u.el, u.x, u.z, 4, 'gust', u.id, 0); for (let i = 0; i < 8; i++) s.later(.45 + i * .06, () => { const a = i * 2.4, d = 1.5 + (i % 4) * 1.5; s.fx('rain', u.el, u.x + sin(a) * d, u.z + cos(a) * d, 1.2, .3, 'drop'); }); s.later(1, () => { if (u.dead) return; s.fx('area', u.el, u.x, u.z, 7, 'spikes', u.id, 0); s.around(u, u.x, u.z, 7, (e) => s.hit(u, e, s.val(u, this.n.a, r), 'p')); for (let i = 0; i < 7; i++) { const a = i * .898; plume(s, u, u.x + sin(a) * 6, u.z + cos(a) * 6); } }); } },
    ],
    onhit(s, u, e) { if ((u.g.pl = (u.g.pl || 0) + 1) % 3 === 0) { const a = Math.atan2(e.x - u.x, e.z - u.z); plume(s, u, e.x + sin(a) * 2, e.z + cos(a) * 2); } },
  },
};
