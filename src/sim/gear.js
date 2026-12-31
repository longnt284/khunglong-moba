// What finished items do in a fight. Each entry names the moments it cares about; sim.js calls them and knows no item by name.
//   stat(s,u,S)            numbers, every step            tick(s,u,dt)          every step
//   deal(s,u,e,ty,o)       factor on damage I do          take(s,u,by,ty,o)     factor on damage I take
//   hit(s,u,e,o)           my blow landed (on-hit)        skill(s,u,e,o)        my skill landed
//   struck(s,u,by,v,ty,o)  I was hurt                     down(s,u,e)           I killed or helped to kill a champion
//   cast(s,u,i)            I used a skill                 aid(s,u,e,v)          I healed or shielded somebody
//   crit(s,u,e)            my blow was critical           est(s,u)              extra harm of the next blow to a lane troop, for the last-hit mark
// u.g holds the private timers of all items of a champion.
import { HUNT } from './units.js';
const { min, max, atan2, abs, PI } = Math, lerp = (u, a, b) => a + ((b - a) * (u.lv - 1)) / 17, melee = (u) => !u.shoots;
const wrap = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const ready = (s, u, k, cd) => { if (s.t < (u.g[k] || 0)) return false; u.g[k] = s.t + cd; return true; };
/** harm that comes from an item: no on-hit effects of its own */
const burn = (s, u, e, v, ty = 'm') => s.hit(u, e, v, ty, { quiet: 1, gear: 1 });
/** tells the picture that an item did its thing */
const show = (s, u, id, e, r = 0) => s.say(e || u, 'gear', id, u.id, e ? e.id : 0, r);
const near = (s, u, x, z, r, but) => s.foes(u, x, z, r).filter((e) => e !== but).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
const count = (u, k, n) => (u.g[k] = (u.g[k] || 0) + 1) % n === 0;
/** the promised strong blow after a skill */
const charged = (id, v) => ({
  cast(s, u) { if (s.t >= (u.g[id + 'c'] || 0)) u.g[id] = s.t + 8; }, est: (s, u) => (u.g[id] > s.t ? v(u) : 0),
  hit(s, u, e) { if (!(u.g[id] > s.t)) return; u.g[id] = 0; u.g[id + 'c'] = s.t + 1.5; show(s, u, id, e); burn(s, u, e, v(u), id === 'seal' ? 'm' : 'p'); },
});
const lifeline = (id, at, cd, v, only) => ({ struck(s, u, by, d, ty) { if (u.hp < u.S.mx * at && (!only || ty === only) && ready(s, u, id, cd)) { s.shield(u, u, v(u), 4, id); show(s, u, id); } } });

export const GEAR = {
  // the hunter's egg, also after it hatched
  hunt0: { hit(s, u, e) { if (e.kind !== 'wild') return; s.heal(u, u, HUNT.mend(u), 2); burn(s, u, e, HUNT.burn(u)); }, skill(s, u, e) { if (e.kind === 'wild') s.dot(u, e, HUNT.burn(u) * 2, 2, 'm', 'hunt'); } },
  // critical strikes
  gale: { hit(s, u, e) { if (s.t - (u.g.galeT || 0) > 2.5) u.g.gale = 0; u.g.galeT = s.t; if (++u.g.gale >= 4) { u.g.gale = 0; s.add(u, { k: 'asp', v: .3, t: 3, tag: 'gale' }); s.add(u, { k: 'slip', v: 1, t: 3, tag: 'gale' }); show(s, u, 'gale'); } } },
  thunder: { hit(s, u, e) { if (!count(u, 'thunder', 4)) return; const l = [e, ...near(s, u, e.x, e.z, 7, e).slice(0, 4)], v = lerp(u, 60, 150); s.fx('chain', 2, [u.id, ...l.map((q) => q.id)]); for (const q of l) burn(s, u, q, v); }, est: (s, u) => (((u.g.thunder || 0) + 1) % 4 ? 0 : lerp(u, 60, 150)) },
  hawk: { tick(s, u, dt) { u.g.hawk = min(100, (u.g.hawk || 0) + (u.moved >= s.t - .1 ? 9 * dt : 0)); }, stat(s, u, S) { if (u.g.hawk >= 100) S.range *= 1.35; }, est: (s, u) => (u.g.hawk >= 100 ? lerp(u, 70, 160) : 0), hit(s, u, e) { if (u.g.hawk >= 100) { u.g.hawk = 0; show(s, u, 'hawk', e); burn(s, u, e, lerp(u, 70, 160)); } else u.g.hawk = min(100, (u.g.hawk || 0) + 8); } },
  split: {
    fired(s, u, e) { for (const q of near(s, u, u.x, u.z, u.S.range + 1, e).filter((q) => !q.still).slice(0, 2)) s.shoot(u, { tgt: q, speed: 32, vis: 'spike', size: .22, hit: (k) => s.hit(u, k, u.S.ad * .45, 'p', { quiet: 1, gear: 1 }) }); },
    hit(s, u, e) { if (!melee(u)) return; for (const q of near(s, u, e.x, e.z, 3, e).slice(0, 4)) burn(s, u, q, u.S.ad * .45, 'p'); show(s, u, 'split', e, 3); },
  },
  scythe: { crit(s, u, e) { for (let i = 0; i < 3; i++) if (u.cd[i] > 0) u.cd[i] = max(0, u.cd[i] - .7); if (ready(s, u, 'scythe', 1)) show(s, u, 'scythe', e); } },
  bloodfang: { over(s, u, v) { let f = s.tagged(u, 'bloodfang'); const top = lerp(u, 60, 330); if (!f) f = s.add(u, { k: 'shield', v: 0, t: 12, tag: 'bloodfang' }); if (f) { f.v = min(top, f.v + v); f.t = 12; } } },
  // attack speed
  kingfang: { est: (s, u) => 15, hit(s, u, e) { const v = e.hp * (melee(u) ? .09 : .06); burn(s, u, e, max(15, e.kind === 'champ' ? v : min(60, v)), 'p'); if (e.kind !== 'champ') return; if (u.g.kingT !== e.id) { u.g.kingT = e.id; u.g.king = 0; } if (++u.g.king % 3 === 0) { s.add(e, { k: 'slow', v: .3, t: 1, src: u.id, tag: 'king' }); show(s, u, 'kingfang', e); } } },
  triple: { hit(s, u, e) { if (count(u, 'triple', 3)) { show(s, u, 'triple', e); burn(s, u, e, lerp(u, 50, 150) * (1.5 - .5 * e.hp / e.S.mx), 'p'); } }, est: (s, u) => (((u.g.triple || 0) + 1) % 3 ? 0 : lerp(u, 50, 150)) },
  rage: { hit(s, u, e, o) { const f = s.tagged(u, 'rage'); s.add(u, { k: 'asp', v: min(.28, (f?.v || 0) + .07), t: 4, tag: 'rage' }); if ((f?.v || 0) >= .27 && !o.twice && count(u, 'rage', 3)) { show(s, u, 'rage', e); s.onhit(u, e, { ...o, twice: 1 }); } } },
  storm3: { est: (s, u) => lerp(u, 15, 60), hit(s, u, e) { burn(s, u, e, lerp(u, 15, 60)); } },
  witchclaw: { est: (s, u) => 15 + u.S.ap * .2, hit(s, u, e) { burn(s, u, e, 15 + u.S.ap * .2); } },
  hammer: { est: (s, u) => u.S.mx * .015, hit(s, u, e) { const v = u.S.mx * .015; burn(s, u, e, v, 'p'); const a = atan2(e.x - u.x, e.z - u.z); for (const q of near(s, u, e.x, e.z, 4.5, e)) if (abs(wrap(atan2(q.x - u.x, q.z - u.z) - a)) < 1) burn(s, u, q, v * 1.8, 'p'); show(s, u, 'hammer', e, 4); } },
  // lethality
  night: { down(s, u) { s.add(u, { k: 'hide', t: 1.5, tag: 'hide' }); show(s, u, 'night'); } },
  phantom: { stat(s, u, S) { if (s.t - max(u.hurtAt, u.foughtAt || -9) > 5) S.ms *= 1.12; }, est: (s, u) => 0, hit(s, u, e, o) { if (e.kind === 'champ' && o.calm > 5) { show(s, u, 'phantom', e); burn(s, u, e, lerp(u, 40, 110), 'p'); } } },
  debt: { after(s, u, e) { if (e.kind === 'champ' && !e.dead && e.hp > 0 && e.hp < e.S.mx * .06 && !s.has(e, 'unt')) { show(s, u, 'debt', e); s.hit(u, e, e.hp + 9999, 't', { quiet: 1, gear: 1, execute: 1 }); if (e.dead) s.pay(u, 40, 1); } } },
  breaker: { shieldmul: 1.4, after(s, u, e) { if (e.kind === 'champ') s.add(e, { k: 'griev', v: .4, t: 3, tag: 'griev' }); } },
  pierce: { deal: (s, u, e) => 1 + (e.kind === 'champ' ? .12 * min(1, max(0, e.S.mx - u.S.mx) / 1500) : 0) },
  veil: { tick(s, u) { if (s.t >= (u.g.veil || 0) && !s.has(u, 'ward')) s.add(u, { k: 'ward', v: 1, t: 1e9, tag: 'veil' }); }, warded(s, u) { u.g.veil = s.t + 35; show(s, u, 'veil'); } },
  // fighters
  axe: { after(s, u, e, ty) { if (ty === 'p' && e.kind === 'champ' && !e.dead) { const f = s.tagged(e, 'sund' + u.id); s.add(e, { k: 'sund', n: min(5, (f?.n || 0) + 1), v: .05, t: 6, tag: 'sund' + u.id, src: u.id }); if (f?.n === 4) show(s, u, 'axe', e); } } },
  cleave: { hit(s, u, e) { const a = atan2(e.x - u.x, e.z - u.z), R = u.shoots ? 3 : 4.6, o = u.shoots ? e : u; for (const q of near(s, u, o.x, o.z, R, e)) if (u.shoots || abs(wrap(atan2(q.x - u.x, q.z - u.z) - a)) < 1.25) burn(s, u, q, u.S.ad * .4, 'p'); show(s, u, 'cleave', e, R); } },
  trine: charged('trine', (u) => (u.S.ad - u.S.bad) * 1.8),
  survivor: lifeline('survivor', .3, 60, (u) => (u.it.hp || 0) * .6 + 100),
  deathdance: { take: (s, u, by, ty, o) => (o.self ? 1 : .7), struck(s, u, by, v, ty, o) { if (o.self) return; const f = s.tagged(u, 'dance'), left = f ? f.dps * f.t : 0; s.add(u, { k: 'dot', dps: (left + (v / .7) * .3) / 3, ty: 't', src: by.id, t: 3, acc: f?.acc || 0, tag: 'dance', self: 1 }); }, down(s, u) { const f = s.tagged(u, 'dance'); if (f) f.t = 0; s.heal(u, u, u.S.mx * .12); show(s, u, 'deathdance'); } },
  maw: lifeline('maw', .35, 60, (u) => lerp(u, 200, 480), 'm'),
  // magic
  storm: { skill(s, u, e) { if (!ready(s, u, 'storm', 8)) return; const v = lerp(u, 60, 130) + u.S.ap * .1, l = [e, ...near(s, u, e.x, e.z, 6, e).slice(0, 3)]; s.fx('bolt', 2, e.x, e.z); if (l.length > 1) s.fx('chain', 2, l.map((q) => q.id)); for (const q of l) burn(s, u, q, v); } },
  mask: { skill(s, u, e) { if (!e.still) s.dot(u, e, min(e.kind === 'champ' ? 1e9 : 90, e.S.mx * .048), 3, 'm', 'mask'); } },
  frost2: { skill(s, u, e) { s.add(e, { k: 'slow', v: .25, t: 1, src: u.id, tag: 'chill2' }); } },
  hourglass: { struck(s, u) { if (u.hp < u.S.mx * .25 && ready(s, u, 'hourglass', 90)) { u.mv = u.cst = u.wind = null; s.add(u, { k: 'unt', t: 1.6, tag: 'amber' }); s.add(u, { k: 'amber', t: 1.6, tag: 'amber' }); show(s, u, 'hourglass'); } } },
  duskflame: { deal: (s, u, e, ty) => (ty === 'm' && e.kind === 'champ' && e.hp < e.S.mx * .4 ? 1.2 : 1) },
  seal: charged('seal', (u) => (u.S.ad - u.S.bad) * .7 + u.S.ap * .45),
  soulring: { tick(s, u, dt) { const on = s.t - max(u.hurtAt, u.foughtAt || -9) < 3; u.g.soul = on ? min(5, (u.g.soul || 0) + dt) : 0; }, deal: (s, u) => 1 + (u.g.soul || 0) * .02, stat(s, u, S) { S.omni += .1; } },
  // armour and life
  giant: { stat(s, u, S) { S.mx += u.g.giant || 0; }, hit(s, u, e) { if (e.kind === 'champ' && ready(s, u, 'giantT', 12)) { u.g.giant = (u.g.giant || 0) + 18; show(s, u, 'giant', e); burn(s, u, e, 60 + u.S.mx * .06, 'p'); } } },
  thorn: { struck(s, u, by, v, ty, o) { if (!o.basic || by.kind !== 'champ') return; burn(s, u, by, 20 + u.S.ar * .15); s.add(by, { k: 'griev', v: .4, t: 3, tag: 'griev' }); show(s, u, 'thorn', by); } },
  glacier: { tick(s, u) { if (ready(s, u, 'cold', .5)) s.around(u, u.x, u.z, 7, (e) => s.add(e, { k: 'asp', v: -.2, t: .8, tag: 'cold' })); } },
  sunhide: { tick(s, u) { if (s.t - max(u.hurtAt, u.foughtAt || -9) < 4 && ready(s, u, 'sun', 1)) { const v = 14 + u.S.mx * .01; let n = 0; s.around(u, u.x, u.z, 4.5, (e) => { n++; burn(s, u, e, e.kind === 'champ' ? v : v * 1.8); }); if (n) show(s, u, 'sunhide', null, 4.5); } } },
  omen: { take: (s, u, by, ty, o) => (o.crit ? .7 : 1), struck(s, u) { if (u.hp < u.S.mx * .5 && ready(s, u, 'omen', 30)) { s.around(u, u.x, u.z, 5.5, (e) => s.add(e, { k: 'slow', v: .5, t: 2, src: u.id, tag: 'omen' })); show(s, u, 'omen', null, 5.5); } } },
  plate: { tick(s, u, dt) { u.g.plate = u.moved >= s.t - .1 ? min(1, (u.g.plate || 0) + dt / 4) : max(0, (u.g.plate || 0) - dt / 3); }, stat(s, u, S) { S.ms *= 1 + .12 * (u.g.plate || 0); }, est: (s, u) => 120 * (u.g.plate || 0), hit(s, u, e) { const k = u.g.plate || 0; if (k < .3) return; u.g.plate = 0; burn(s, u, e, 120 * k, 'p'); if (k > .9) { s.add(e, { k: 'slow', v: .4, t: 1, src: u.id, tag: 'plate' }); show(s, u, 'plate', e); } } },
  bastion: { tick(s, u, dt) { const on = s.t - max(u.hurtAt, u.foughtAt || -9) < 3, was = u.g.bast || 0; u.g.bast = on ? was + dt : 0; if (was < 4 && u.g.bast >= 4) show(s, u, 'bastion'); }, stat(s, u, S) { if (u.g.bast >= 4) { S.ar += (u.it.ar || 0) * .3; S.mr += (u.it.mr || 0) * .3; } } },
  // magic resistance
  bark: { got: 1.25 },
  aegis: { struck(s, u, by, v, ty) { if (ty === 'm') u.g.aegis = s.t; }, tick(s, u) { if (s.t - (u.g.aegis || 0) > 9 && !s.tagged(u, 'aegis')) { s.add(u, { k: 'shield', only: 'm', v: u.S.mx * .16, t: 1e9, tag: 'aegis' }); show(s, u, 'aegis'); } } },
  mist: { struck(s, u, by, v, ty, o) { if (ty !== 'm' || u.g.mistOn > s.t) return; if (s.t - (u.g.mistT || 0) > 4) u.g.mist = 0; u.g.mistT = s.t; if (++u.g.mist >= 4) { u.g.mist = 0; u.g.mistOn = s.t + 5; s.add(u, { k: 'haste', v: .12, t: 5, tag: 'mist' }); show(s, u, 'mist'); } }, take: (s, u, by, ty) => (ty === 'm' && u.g.mistOn > s.t ? .8 : 1) },
  abyss: { tick(s, u) { if (ready(s, u, 'abyss', .5)) for (const c of s.champs) if (c.team !== u.team && !c.dead && s.d(c, u) < 6 + c.r) s.add(c, { k: 'vulm', v: .12, t: .8, tag: 'abyss' }); } },
  // support
  censer: { aid(s, u, e) { if (e === u) return; const old = s.tagged(e, 'censer'); s.add(e, { k: 'asp', v: .22, t: 6, tag: 'censer' }); s.add(e, { k: 'oh', v: 18, t: 6, tag: 'censer' }); if (!old) show(s, u, 'censer', e); } },
  spring: { aid(s, u, e, v, heal) { if (!heal || !ready(s, u, 'spring', .4)) return; const q = s.pals(u, e.x, e.z, 8).filter((p) => p !== e && p.hp < p.S.mx).sort((a, b) => a.hp / a.S.mx - b.hp / b.S.mx)[0]; if (q) { s.fx('chain', 8, [e.id, q.id]); s.heal(u, q, v * .35, 2); } } },
  warhorn: { tick(s, u) { if (s.t < (u.g.warhorn || 0) || u.dead) return; const l = s.pals(u, u.x, u.z, 9); if (!l.some((e) => e.hp < e.S.mx * .35 && s.t - e.hurtAt < 1.5)) return; u.g.warhorn = s.t + 60; for (const e of l) s.shield(u, e, lerp(u, 170, 420), 3, 'old'); show(s, u, 'warhorn', null, 9); } },
  rainfall: { cast(s, u, i) { if (i !== 3) return; const v = lerp(u, 130, 380); s.later(.35, () => s.pals(u, u.x, u.z, 10, (e) => s.heal(u, e, v, 2))); show(s, u, 'rainfall', null, 10); } },
  hunter: { cc(s, u, e) { if (e.kind === 'champ' && s.t >= (e.huntAt || 0)) { e.huntAt = s.t + 6; s.add(e, { k: 'prey', v: lerp(u, 60, 170), t: 4, src: u.id, tag: 'prey' }); show(s, u, 'hunter', e); } } },
  iron3: { take: (s, u, by, ty, o) => (o.basic ? .9 : 1) },
};
// halves that already help a little
GEAR.bow2 = { est: () => 12, hit(s, u, e) { burn(s, u, e, 12, 'p'); } };
GEAR.horn2 = { hit(s, u) { s.add(u, { k: 'haste', v: .06, t: 2, tag: 'horn2' }); } };
