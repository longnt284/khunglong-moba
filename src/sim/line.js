// Who plays: fills the ten places of a match with people first and bots for the rest.
import { CHAMPS, IDS, ROLES } from './champs.js';
import { rng } from './map.js';
const ORDER = ['tank', 'fighter', 'assassin', 'marksman', 'healer'];
const NAMES = ['Mực', 'Bông', 'Tèo', 'Sún', 'Cà Rốt', 'Gấu', 'Khoai', 'Mít', 'Ốc', 'Bắp', 'Sóc', 'Đậu', 'Cốm', 'Na', 'Tôm', 'Vịt'];
/** people: [{ pid, name, ch, team }], level: skill of the enemy bots (allies of a person are at least normal) */
export function lineup(people, level = 0, seed = 1) {
  const R = rng(seed ^ 0x51ab), pick = (l) => l[Math.floor(R() * l.length)], out = [], names = [...NAMES].sort(() => R() - .5), taken = new Set(people.map((p) => p.ch));
  for (const team of [0, 1]) {
    const mine = people.filter((p) => p.team === team).slice(0, 5), left = [...ORDER], l = []; for (const p of mine) { const r = CHAMPS[p.ch].role, i = left.indexOf(r); l.push({ ...p, role: i >= 0 ? left.splice(i, 1)[0] : null }); } for (const p of l) if (!p.role) p.role = left.shift();
    while (l.length < 5) { const role = left.shift(), free = IDS.filter((i) => CHAMPS[i].role === role && !taken.has(i)), ch = pick(free.length ? free : IDS.filter((i) => !taken.has(i))); taken.add(ch); l.push({ pid: null, ch, team, name: names.pop(), role, lvl: people.some((p) => p.team === team) ? Math.max(1, level) : level }); }
    l.sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role)); for (const p of l) out.push({ team, ch: p.ch, name: p.name, pid: p.pid ?? null, lvl: p.lvl ?? 1, lane: ROLES[p.role].lane });
  }
  // the lanes are named from the map, so a top lane bot of one side meets the top lane bot of the other
  return out;
}
