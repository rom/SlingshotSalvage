// The pilot's career: XP, rank, stamina and strength (which grow with every
// level won), stars, unlocked levels, own caves and the local Top 10.
const KEY = 'slingshot.profile';
const fresh = () => ({ xp: 0, stamina: 0, strength: 0, wins: 0, unlocked: 1, stars: {}, best: {}, seen: {}, caves: [], local: [], miners: 0, finished: false });
let p = fresh();
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && typeof j === 'object') for (const k of Object.keys(p)) if (typeof j[k] === typeof p[k]) p[k] = j[k]; } catch { /* first run */ }
export const get = () => p;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } }
export function wipe() { const caves = p.caves; p = fresh(); p.caves = caves; save(); }

/** XP needed for rank r (1-based). */
export const need = (r) => Math.round(120 * (r - 1) + 40 * (r - 1) * (r - 1));
export function rank(xp = p.xp) { let r = 1; while (r < 50 && xp >= need(r + 1)) r++; return r; }
export const rankProgress = () => { const r = rank(); return (p.xp - need(r)) / (need(r + 1) - need(r)); };

/** Book a won level. Returns what grew. */
export function won(level, res, miners) {
  const r0 = rank(), first = !p.stars[level], up = first ? 3 : 1, a = { stamina: Math.min(100, p.stamina + up) - p.stamina, strength: Math.min(100, p.strength + up) - p.strength };
  p.xp += res.XP; p.stamina += a.stamina; p.strength += a.strength; p.wins++; p.miners += miners || 0;
  p.stars[level] = Math.max(p.stars[level] || 0, res.Stars); p.best[level] = Math.max(p.best[level] || 0, res.Total); p.unlocked = Math.max(p.unlocked, Math.min(40, level + 1)); if (level === 40) p.finished = true;
  save(); return { ...a, xp: res.XP, rank: rank(), up: rank() > r0 };
}
export const totalStars = () => Object.values(p.stars).reduce((a, b) => a + b, 0);
export function addLocal(e) { p.local.push({ ...e, date: new Date().toISOString() }); p.local.sort((a, b) => b.score - a.score); p.local = p.local.slice(0, 60); save(); }
