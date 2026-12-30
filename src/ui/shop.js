// The shop panel, and the small helpers that know what to buy or learn next.
import { ITEMS, price, statText } from '../sim/items.js'; import { CHAMPS } from '../sim/champs.js'; import { want } from '../sim/bot.js'; import { icon } from './icons.js';
const $ = (i) => document.getElementById(i), num = (n) => n.toLocaleString('vi-VN'), GROUP = [['Khởi đầu', (i) => i.tier === 0], ['Thành phần', (i) => i.tier === 1], ['Tấn công', (i) => i.tier === 2 && (i.st.ad || i.st.as)], ['Phép và hồi máu', (i) => i.tier === 2 && i.st.ap], ['Chống chịu', (i) => i.tier === 2 && !i.st.ad && !i.st.as && !i.st.ap]];
export const tint = (it) => (it.st.ap ? '#c79bff' : it.st.ad || it.st.as || it.st.crit ? '#ffb27a' : it.st.ar || it.st.mr ? '#9fc6e6' : it.st.hp ? '#8fdc78' : it.use ? '#ff8d7a' : '#e8dcae');
/** the item to work towards, and the piece of it that is affordable now */
export function advise(s, earned) {
  const id = want({ ch: s.ch, items: s.items, earned: earned || 0 }); if (!id) return null; const p = price(id, s.items), room = (u) => s.items.length - u < 6; if (s.gold >= p.cost && room(p.used.length)) return { id, buy: id, cost: p.cost, left: 0 };
  const have = [...s.items]; for (const f of ITEMS[id].from || []) { const i = have.indexOf(f); if (i >= 0) { have.splice(i, 1); continue; } if (s.gold >= ITEMS[f].cost && room(0)) return { id, buy: f, cost: ITEMS[f].cost, left: p.cost }; } if (!s.pots && s.gold >= 50 && s.lv < 9) return { id, buy: 'potion', cost: 50, left: p.cost }; return { id, buy: null, cost: 0, left: p.cost };
}
export const canLearn = (s, i) => s.pts > 0 && (i === 3 ? s.sk[3] < 3 && s.lv >= [6, 11, 16][s.sk[3]] : s.sk[i] < 5 && s.sk[i] < Math.ceil(s.lv / 2));
export function nextSkill(s) { const o = CHAMPS[s.ch].order; if (canLearn(s, 3)) return 3; if (s.lv <= 3) { const i = o.find((k) => !s.sk[k] && canLearn(s, k)); if (i !== undefined) return i; } return o.find((k) => canLearn(s, k)) ?? -1; }
export const itemTip = (id, own = []) => { const it = ITEMS[id], p = price(id, own); return `<b>${it.name}</b><small>${num(p.cost)} vàng${p.used.length ? `, giá gốc ${num(it.cost)}` : ''}</small>${Object.keys(it.st).length ? '<br>' + statText(it.st) + '.' : ''}${it.about ? '<br>' + it.about : ''}${it.from ? '<br><small>Ghép từ: ' + it.from.map((f) => ITEMS[f].name).join(', ') + '</small>' : ''}`; };
export class Shop {
  constructor(send, note) {
    this.send = send; this.note = note; this.open = false; this.sel = null; this.b = new Map(); const L = $('shL'); $('shX').innerHTML = icon('x'); $('shX').onclick = () => this.show(false);
    for (const [n, f] of GROUP) { const h = document.createElement('h3'), d = document.createElement('div'); h.textContent = n; d.className = 'its'; for (const [id, it] of Object.entries(ITEMS)) if (f(it)) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i style="--c:${tint(it)}">${icon(it.ic)}</i><span></span>`; b.setAttribute('aria-label', it.name); b.onclick = () => { this.sel = id; this.key = ''; this.update(this.s, this.earned); }; b.ondblclick = () => this.buy(id); b.oncontextmenu = (e) => { e.preventDefault(); this.buy(id); }; d.append(b); this.b.set(id, b); } L.append(h, d); }
  }
  show(on = !this.open) { this.open = on; $('shop').hidden = !on; this.key = ''; if (on && this.s) { if (!this.sel) this.sel = advise(this.s, this.earned)?.id || 'potion'; this.update(this.s, this.earned); } }
  can(s) { return s.home || s.dead > 0; }
  buy(id) { const s = this.s; if (!s) return; if (!this.can(s)) return this.note('Về suối hồi máu mới mua được đồ. Bấm B để về'); const p = price(id, s.items); if (s.gold < p.cost) return this.note(`Còn thiếu ${num(p.cost - s.gold)} vàng`); if (!ITEMS[id].use && s.items.length - p.used.length >= 6) return this.note('Túi đã đầy sáu món. Bán bớt một món trước'); this.send({ k: 'buy', id }); }
  update(s, earned) {
    this.s = s; this.earned = earned; if (!this.open || !s) return; const k = [s.gold, s.items, s.pots, this.sel, this.can(s)].join('|'); if (k === this.key) return; this.key = k; $('shG').textContent = num(s.gold) + ' vàng'; const a = advise(s, earned), R = $('shRec'); R.replaceChildren();
    if (a) { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.disabled = !a.buy || !this.can(s); b.textContent = !this.can(s) ? 'Về nhà để mua đồ' : a.buy ? `Mua ${ITEMS[a.buy].name} (${num(a.cost)})` : `Để dành cho ${ITEMS[a.id].name}: thiếu ${num(a.left - s.gold)}`; b.onclick = () => this.buy(a.buy); R.append(b); } else R.textContent = 'Bạn đã đủ bộ đồ gợi ý.';
    for (const [id, b] of this.b) { const p = price(id, s.items), own = s.items.includes(id), can = s.gold >= p.cost; b.className = (can ? 'can' : 'poor') + (own ? ' own' : ''); b.lastChild.textContent = p.cost; b.setAttribute('aria-pressed', id === this.sel); }
    const D = $('shD'), it = ITEMS[this.sel]; D.replaceChildren(); if (it) { const d = document.createElement('div'); d.innerHTML = itemTip(this.sel, s.items); const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = 'Mua'; b.disabled = !this.can(s) || s.gold < price(this.sel, s.items).cost; b.onclick = () => this.buy(this.sel); D.append(d, b); }
  }
}
