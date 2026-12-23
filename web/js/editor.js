// The cave workshop. The preview is the real renderer showing an unfinished
// ("draft") cave, so what you draw is what you will fly through.
import { Game, checkLevel, info } from './engine.js';
import { clamp, floor, hypot, abs, min, max, ring, line, circle } from './art/util.js';
import { t, getLang } from './i18n.js';
import { h, icon } from './ui.js';

const WALL = ['core', 'boulder', 'turret', 'fuel', 'reactor', 'switch', 'silo', 'laser', 'magnet', 'miner', 'icicle', 'lamp'];
const DOOR = ['gate', 'bulkhead', 'trap'];
export const ITEMS = ['spawn', 'core', 'boulder', 'turret', 'silo', 'laser', 'drone', 'mine', 'icicle', 'magnet', 'hole', 'fan', 'gate', 'switch', 'bulkhead', 'trap', 'reactor', 'fuel', 'miner', 'gem', 'lamp', 'boss'];
const GRAV = [0, 30, 48, 52, -46, 50, 50, 50, 46];

export function blank() {
  const w = 40, H = 36, rows = []; for (let y = 0; y < H; y++) rows.push(y < 9 ? '.'.repeat(w) : '#'.repeat(w)); const l = { v: 1, id: 0, name: getLang() === 'sv' ? 'Min grotta' : 'My cave', moon: 1, w, h: H, rows, items: [{ t: 'spawn', x: 20, y: 5 }, { t: 'core', x: 14, y: 27, d: 'D' }, { t: 'fuel', x: 25, y: 27, d: 'D' }], gravity: 30, mass: 0.8 };
  for (const [x, y, r] of [[20, 9, 3], [20, 12, 3], [20, 16, 3], [19, 20, 3], [18, 24, 4], [14, 25, 4], [22, 25, 4], [25, 25, 3]]) dig(l, x, y, r, '.'); return l;
}
function dig(l, cx, cy, r, ch) { let hit = false; for (let y = max(ch === '#' ? 8 : 0, floor(cy - r)); y <= min(l.h - 2, cy + r); y++) { let s = l.rows[y]; for (let x = max(1, floor(cx - r)); x <= min(l.w - 2, cx + r); x++) if (hypot(x - cx, y - cy) <= r + 0.2 && s[x] !== ch) { s = s.slice(0, x) + ch + s.slice(x + 1); hit = true; } l.rows[y] = s; } return hit; }

export class Editor {
  constructor(level, o) { // o: r (renderer), theme, root, onTest, onExit, onSave, ask, share
    this.l = JSON.parse(JSON.stringify(level)); this.o = o; this.tool = 'dig'; this.brush = 2; this.undo = []; this.cam = { x: this.l.w * 20, y: 500, vh: 900 }; this.dirty = true; this.ptr = new Map(); this.ui(); this.rebuild();
  }
  rebuild() { this.dirty = false; try { this.g = new Game({ custom: this.l, draft: true, difficulty: 2, players: 1, stamina: 0, strength: 0, seed: 1 }); } catch (e) { return; } const f = this.o.r.fresh; this.o.r.setLevel(this.g.geo, { theme: this.o.theme(), pilots: ['juno', 'bo'] }); this.o.r.fresh = 1; }
  snap() { this.undo.push(JSON.stringify(this.l)); if (this.undo.length > 80) this.undo.shift(); }
  back() { const s = this.undo.pop(); if (s) { this.l = JSON.parse(s); this.rebuild(); this.o.onSave(this.l); this.panel(); } }
  changed() { this.rebuild(); this.o.onSave(this.l); }
  cell(e) { const r = this.o.r, m = r.cssH / this.cam.vh; return [((e.clientX - r.cssW / 2) / m + this.cam.x) / 40, ((e.clientY - r.cssH / 2) / m + this.cam.y) / 40]; }
  solid(x, y) { return y < 0 ? false : x < 0 || y >= this.l.h || x >= this.l.w || this.l.rows[y][x] === '#'; }
  dist(x, y, dx, dy) { let k = 0; while (k < 90 && !this.solid(x + dx * (k + 1), y + dy * (k + 1))) { k++; if (y + dy * k < -2) return 99; } return k; }
  near(x, y, r = 1.4) { let b = null, d = r; for (const i of this.l.items) { let px = i.x, py = i.y; if (WALL.includes(i.t)) { const [dx, dy] = { U: [0, -1], L: [-1, 0], R: [1, 0] }[i.d] || [0, 1], k = this.dist(floor(i.x + 0.5), floor(i.y + 0.5), dx, dy); px += dx * k; py += dy * k; } const q = hypot(px - x, py - y); if (q < d) { d = q; b = i; } } return b; }
  /** Put the current item at a cell, or change the one that is there. */
  put(x, y) {
    const T = this.tool, l = this.l, cx = clamp(floor(x + 0.5), 1, l.w - 2), cy = clamp(floor(y + 0.5), 1, l.h - 2), old = this.near(x, y); this.snap();
    if (old && old.t === T) { if (T === 'magnet') old.p = [((old.p || [1])[0]) * -1]; else if (T === 'fan') { const p = old.p || [6, 6, 0, -60], [, , fx, fy] = p; old.p = [p[0], p[1], -fy, fx]; } else if (DOOR.includes(T)) old.d = old.d === 'H' ? 'V' : 'H'; else if (WALL.includes(T)) old.d = { D: 'R', R: 'U', U: 'L', L: 'D' }[old.d || 'D']; return this.changed(); }
    if (this.solid(cx, cy)) dig(l, cx, cy, 1, '.'); const cap = info.items[T], same = l.items.filter((i) => i.t === T); if (same.length >= cap) l.items.splice(l.items.indexOf(same[0]), 1); const it = { t: T, x: cx, y: cy };
    if (WALL.includes(T)) { const o = [['D', 0, 1], ['U', 0, -1], ['L', -1, 0], ['R', 1, 0]].map(([d, a, b]) => [this.dist(cx, cy, a, b) + (d === 'D' ? -0.5 : 0) + (T === 'core' || T === 'boulder' || T === 'reactor' ? (d === 'D' ? -50 : 0) : 0) + (T === 'icicle' ? (d === 'U' ? -50 : 0) : 0), d]).sort((a, b) => a[0] - b[0]); it.d = o[0][1]; }
    if (DOOR.includes(T)) it.d = this.dist(cx, cy, 0, 1) + this.dist(cx, cy, 0, -1) <= this.dist(cx, cy, 1, 0) + this.dist(cx, cy, -1, 0) ? 'V' : 'H'; if (T === 'fan') it.p = [6, 6, 0, -60]; if (T === 'magnet') it.p = [1]; if (T === 'boss') it.p = [12, 6]; l.items.push(it); this.changed();
  }
  down(e) { this.ptr.set(e.pointerId, [e.clientX, e.clientY]); if (this.ptr.size > 1 || e.button > 0) { if (this.stroke) { this.stroke = false; this.back(); } this.pan = true; this.pinch = this.span(); return; } const [x, y] = this.cell(e); if (this.tool === 'dig' || this.tool === 'rock') { this.snap(); this.stroke = true; this.paint(x, y); } else if (this.tool === 'erase') { const i = this.near(x, y, 2); if (i) { this.snap(); this.l.items.splice(this.l.items.indexOf(i), 1); this.changed(); } } else this.put(x, y); }
  paint(x, y) { if (dig(this.l, floor(x + 0.5), floor(y + 0.5), this.brush - 0.5, this.tool === 'dig' ? '.' : '#')) this.dirty = true; }
  span() { const p = [...this.ptr.values()]; return p.length > 1 ? hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0; }
  move(e) { const [x, y] = this.cell(e); this.hover = [x, y]; const p = this.ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; this.ptr.set(e.pointerId, [e.clientX, e.clientY]); if (this.pan) { const m = this.cam.vh / this.o.r.cssH / this.ptr.size; this.cam.x -= dx * m; this.cam.y -= dy * m; const s = this.span(); if (s && this.pinch) { this.zoom(this.pinch / s); this.pinch = s; } this.clampCam(); } else if (this.stroke) { const n = Math.ceil(hypot(dx, dy) / 8); for (let i = 1; i <= n; i++) { const [a, b] = this.cell({ clientX: e.clientX - dx * (1 - i / n), clientY: e.clientY - dy * (1 - i / n) }); this.paint(a, b); } } }
  up(e) { this.ptr.delete(e.pointerId); if (this.stroke) { this.stroke = false; this.changed(); } if (!this.ptr.size) this.pan = false; }
  zoom(f) { this.cam.vh = clamp(this.cam.vh * f, 300, 3200); this.clampCam(); }
  clampCam() { this.cam.x = clamp(this.cam.x, 0, this.l.w * 40); this.cam.y = clamp(this.cam.y, -100, this.l.h * 40); }
  key(e) { const s = this.cam.vh * 0.08, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.code]; if (m) { this.cam.x += m[0]; this.cam.y += m[1]; this.clampCam(); return true; } if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' || e.code === 'KeyU') { this.back(); return true; } if (e.key === '+' || e.key === '-') { this.zoom(e.key === '+' ? 0.85 : 1.18); return true; } return false; }

  ui() {
    const r = this.o.root; r.replaceChildren(); r.className = 'ed'; const tb = (label, ic, f, cls = '') => h('button', { class: 'ebtn ' + cls, title: label, 'aria-label': label, onclick: f }, icon(ic), h('span', {}, label));
    this.nameEl = h('input', { class: 'ename', maxlength: 40, value: this.l.name, 'aria-label': t('cName') }); this.nameEl.addEventListener('change', () => { this.l.name = this.nameEl.value.replace(/[\u0000-\u001f]/g, '').trim() || t('customCave'); this.o.onSave(this.l); });
    r.append(h('div', { class: 'etop' }, tb(t('back'), 'back', () => this.o.onExit()), this.nameEl, tb(t('undo'), 'undo', () => this.back()), tb(t('settings'), 'gear', () => { this.prop.hidden = !this.prop.hidden; }), tb(t('exportC'), 'share', () => this.o.share(this.l)), tb(t('test'), 'play', () => this.test(), 'hot')));
    this.pal = h('div', { class: 'epal', role: 'toolbar' }); const add = (id, label, ic) => this.pal.append(h('button', { class: 'etool', 'data-t': id, onclick: () => { this.tool = id; this.mark(); } }, ic, h('span', {}, label))); add('dig', t('air'), icon('dig')); add('rock', t('rock'), icon('rock')); add('erase', t('erase'), icon('trash')); for (const i of ITEMS) add(i, t('i_' + i), this.o.thumb(i)); r.append(this.pal);
    this.prop = h('div', { class: 'eprop', hidden: true }); r.append(this.prop); this.note = h('div', { class: 'enote', role: 'status' }, t('editHelp')); r.append(this.note); this.panel(); this.mark();
  }
  mark() { this.pal.querySelectorAll('.etool').forEach((b) => b.classList.toggle('on', b.dataset.t === this.tool)); }
  panel() {
    this.nameEl.value = this.l.name; const l = this.l, row = (label, el, out) => h('label', { class: 'erow' }, h('span', {}, label), el, out || ''), rng = (label, lo, hi, st, v, f, fmt = (x) => x) => { const o = h('b', {}, fmt(v)), i = h('input', { type: 'range', min: lo, max: hi, step: st, value: v }); i.addEventListener('input', () => { o.textContent = fmt(+i.value); }); i.addEventListener('change', () => { this.snap(); f(+i.value); this.changed(); }); return row(label, i, o); };
    const moon = h('select', {}, ...[1, 2, 3, 4, 5, 6, 7, 8].map((m) => h('option', { value: m, selected: m === l.moon }, `${t('m' + m)}: ${t('r' + m)}`))); moon.addEventListener('change', () => { this.snap(); l.moon = +moon.value; l.gravity = GRAV[l.moon]; if (l.moon === 3 && !l.water) l.water = floor(l.h * 0.65); this.changed(); this.panel(); });
    this.prop.replaceChildren(row(t('cMoon'), moon), rng(t('brush'), 1, 6, 1, this.brush, (v) => { this.brush = v; }), rng(t('cGravity'), -80, 80, 2, l.gravity, (v) => { l.gravity = v; }), rng(t('cMass'), 0.4, 1.8, 0.1, l.mass || 0.9, (v) => { l.mass = v; }), rng(t('cWater'), 0, l.h - 2, 1, l.water ? l.h - l.water : 0, (v) => { l.water = v ? l.h - v : 0; }, (v) => (v ? v : t('none'))), rng(t('cFlip'), 0, 20, 1, l.flip || 0, (v) => { l.flip = v; }, (v) => (v ? v + ' s' : t('none'))), rng(`${t('cSize')} ↔`, 24, 90, 1, l.w, (v) => this.size(v, l.h)), rng(`${t('cSize')} ↕`, 22, 90, 1, l.h, (v) => this.size(l.w, v)));
  }
  size(w, H) { const l = this.l, fit = (s, y) => (s + (y < 9 ? '.' : '#').repeat(90)).slice(0, w - 1) + (y < 9 ? '.' : '#'), rows = []; for (let y = 0; y < H; y++) rows.push(fit(l.rows[y] || '#'.repeat(w), y)); rows[H - 1] = '#'.repeat(w); l.rows = rows; l.w = w; l.h = H; l.items = l.items.filter((i) => i.x < w - 1 && i.y < H - 1); this.clampCam(); }
  test() { const c = checkLevel(this.l); if (c.error) { this.say(t('e_bad', { e: t(c.error) }), true); return; } this.o.onTest(this.l); }
  say(s, bad) { this.note.textContent = s; this.note.classList.toggle('bad', !!bad); clearTimeout(this.nt); this.nt = setTimeout(() => { this.note.textContent = t('editHelp'); this.note.classList.remove('bad'); }, 6000); }
  frame(dt) {
    if (this.dirty) this.rebuild(); if (!this.g) return; const r = this.o.r; r.camera = () => { r.cam = { ...this.cam }; }; r.frame(this.g.snap, dt, 0, { focus: this.cam, overlay: (g, c, v) => {
      c.save(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.07)'; c.beginPath(); if (this.cam.vh < 1500) { for (let x = max(0, floor(v.x0 / 40)); x <= min(this.l.w, v.x1 / 40); x++) { c.moveTo(x * 40, v.y0); c.lineTo(x * 40, v.y1); } for (let y = floor(v.y0 / 40); y <= min(this.l.h, v.y1 / 40); y++) { c.moveTo(v.x0, y * 40); c.lineTo(v.x1, y * 40); } } c.stroke(); c.strokeStyle = 'rgba(255,200,90,.8)'; c.lineWidth = 3; c.strokeRect(0, -160, (this.l.w - 1) * 40, this.l.h * 40 + 130);
      for (const i of this.l.items) { if (i.t === 'fan') { const p = i.p || [6, 6]; c.strokeStyle = 'rgba(125,255,224,.8)'; c.setLineDash([10, 8]); c.strokeRect((i.x - p[0] / 2) * 40, (i.y - p[1] / 2) * 40, p[0] * 40, p[1] * 40); c.setLineDash([]); } if (i.t === 'boss') { const p = i.p || [9, 5]; c.strokeStyle = 'rgba(255,90,90,.8)'; c.strokeRect((i.x - p[0]) * 40, (i.y - p[1]) * 40, p[0] * 80, p[1] * 80); } }
      if (this.hover) { const [x, y] = this.hover; ring(c, x * 40, y * 40, this.tool === 'dig' || this.tool === 'rock' ? this.brush * 40 : 26, this.tool === 'dig' ? '#59ffd2' : this.tool === 'erase' ? '#ff5a4a' : '#ffcf4a', 2.4); } c.restore(); } });
  }
  leave() { delete this.o.r.camera; this.o.root.replaceChildren(); this.o.root.className = ''; }
}
