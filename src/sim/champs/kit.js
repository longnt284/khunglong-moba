// Shared by the five files that describe the champions.
// v = value per rank, then shares of: ad attack damage, bad bonus attack damage, ap magic, hp own maximum health
export const n = (v, o = {}) => ({ v, ...o });
export const { sin, cos, atan2, min, max, hypot, abs, PI } = Math;
export const wrap = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
/** does u stand behind the back of e */
export const behind = (u, e) => abs(wrap(atan2(e.x - u.x, e.z - u.z) - e.yaw)) < 1.25;
/** something that grows evenly from level 1 to 18 */
export const lerp = (u, a, b) => a + ((b - a) * (u.lv - 1)) / 17;
/** marks that pile up on a target and belong to one champion */
export const stack = (s, u, e, tag, add, top, t) => { const f = s.tagged(e, tag + u.id), c = min(top, (f?.n || 0) + add); s.add(e, { k: 'pile', n: c, t, tag: tag + u.id, src: u.id }); return c; };
export const piles = (s, u, e, tag) => s.tagged(e, tag + u.id)?.n || 0;
/** the skill can be pressed again for t seconds */
export const again = (s, u, i, t, o = {}) => s.add(u, { k: 'again', i, t, tag: 'again' + i, ...o });
/** distance from a point to a stretch of line */
export const offline = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, k = max(0, min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return hypot(p.x - a.x - dx * k, p.z - a.z - dz * k); };
