// Tiny DOM helpers: element builder, icons, and spatial focus navigation so
// that every menu works with arrow keys, a gamepad or a TV remote.
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k in e && !['list', 'type', 'role'].includes(k) && !k.includes('-')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false && c !== '') e.append(c); return e;
}
const I = {
  back: 'M15 5l-7 7 7 7', play: 'M7 4.5v15l12-7.5z', gear: 'M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', undo: 'M8 5L3.5 9.5 8 14M4 9.5h9a6 6 0 010 12h-3', share: 'M12 15V3M7.5 7L12 3l4.5 4M5 12v8h14v-8', trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13', dig: 'M4 20l7-7M10 5c5-1 9 3 9 9-3-3-5-5-9-9z', rock: 'M3 18l3-9 6-4 6 3 3 8-4 3H6z', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', pause: 'M8 5v14M16 5v14', star: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', skull: 'M12 3a8 8 0 00-8 8c0 3 1.5 4.5 3 5.5V20h10v-3.5c1.5-1 3-2.5 3-5.5a8 8 0 00-8-8zM9 11v1M15 11v1', help: 'M9 9a3 3 0 116 0c0 2-3 2.5-3 4.5M12 18v.5', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 10h4M4 14h4M16 10h4M16 14h4', trophy: 'M7 4h10v6a5 5 0 01-10 0zM7 6H4c0 3 1 5 3 5M17 6h3c0 3-1 5-3 5M12 15v4M8 20h8', two: 'M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-4 2-5 5-5s5 1 5 5M14 14.5c4-1 7 .5 7 4.5', exit: 'M10 4H5v16h5M14 8l4 4-4 4M8 12h10',
};
export function icon(n, cls = '') { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic ' + cls + ' ic-' + n); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', I[n] || ''); s.append(p); return s; }
/** "**bold**" to nodes, everything else as text. */
export const rich = (s) => s.split('**').map((q, i) => (i % 2 ? h('b', {}, q) : q));

const SEL = 'button:not(:disabled),input,select,textarea,a[href],[tabindex="0"]';
const root = () => { const m = document.querySelectorAll('dialog[open]'); return m.length ? m[m.length - 1] : document.getElementById('ui'); };
export function focusables() { return [...root().querySelectorAll(SEL)].filter((e) => e.offsetParent !== null || e.getClientRects().length); }
export function focusFirst() { const l = focusables(), a = l.find((e) => e.dataset.focus !== undefined) || l[0]; if (a) a.focus({ preventScroll: true }); }
export function nav(dir) {
  const l = focusables(), a = document.activeElement; if (!l.length) return false; if (!l.includes(a)) { focusFirst(); return true; }
  if (a.type === 'range' && (dir === 'left' || dir === 'right')) { a.value = +a.value + (dir === 'left' ? -1 : 1) * ((+a.max - +a.min) / 20 || 1); a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); return true; }
  const r = a.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let best = null, bs = 1e9;
  for (const e of l) { if (e === a) continue; const q = e.getBoundingClientRect(), x = q.x + q.width / 2 - cx, y = q.y + q.height / 2 - cy, [f, s] = { left: [-x, Math.max(0, Math.abs(y) - (r.height + q.height) / 2 + 4)], right: [x, Math.max(0, Math.abs(y) - (r.height + q.height) / 2 + 4)], up: [-y, Math.max(0, Math.abs(x) - (r.width + q.width) / 2 + 4)], down: [y, Math.max(0, Math.abs(x) - (r.width + q.width) / 2 + 4)] }[dir]; if (f < 4) continue; const sc = f + s * 3.2; if (sc < bs) { bs = sc; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true; } return false;
}
