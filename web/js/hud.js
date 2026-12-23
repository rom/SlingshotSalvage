// Instruments, drawn on their own canvas at full resolution above the game.
import { clamp, lerp, sin, abs, max, min, floor, PI, TAU, rgba, mix, shade, lin, circle, ring, line, rrect, makeCanvas, atan2, hypot, cos } from './art/util.js';
import { portrait, CAST } from './art/characters.js';
import { WireCtx } from './art/wire.js';
import { K } from './engine.js';
import { t, num, getLang } from './i18n.js';
import * as S from './settings.js';

export class Hud {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.shown = 0; this.msg = null; this.queue = []; this.faces = [makeCanvas(96, 96), makeCanvas(96, 96)]; this.comm = makeCanvas(160, 160); this.n = 0; this.title = null; }
  resize(w, h, dpr) { this.w = w; this.h = h; this.k = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
  setLevel(geo, o) { // o: pilots, wire, accent, name, sub
    this.geo = geo; this.o = o; this.title = { t: 0, name: o.name, sub: o.sub }; this.msg = null; this.queue = []; this.hot = [0, 0]; const { rows } = geo, W = rows[0].length, H = rows.length, z = max(2, floor(150 / max(W, H))); this.mz = z; this.map = makeCanvas(W * z, H * z); this.seen = new Uint8Array(W * H); this.lastCell = -1; this.goalT = 0;
    this.reveal(W / 2, 4, 14, true);
  }
  reveal(cx, cy, r, sky) {
    const { rows } = this.geo, W = rows[0].length, H = rows.length, g = this.map.getContext('2d'), z = this.mz;
    for (let y = max(0, floor(cy - r)); y <= min(H - 1, cy + r); y++) for (let x = max(0, floor(sky ? 0 : cx - r)); x <= min(W - 1, sky ? W : cx + r); x++) { const i = y * W + x; if (this.seen[i] || (!sky && hypot(x - cx, y - cy) > r)) continue; this.seen[i] = 1; if (rows[y][x] === '#') { const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (rows[y + b] || '')[x + a] === '.'); g.fillStyle = edge ? this.o.line : 'rgba(255,255,255,.1)'; } else g.fillStyle = 'rgba(8,14,30,.55)'; g.fillRect(x * z, y * z, z, z); }
  }
  say(who, text, mood = 'calm') { if (!S.get('comms')) return; if (this.queue.length < 2) this.queue.push({ who, text, mood, t: 0, dur: 2.2 + text.length * 0.052 }); }
  hush() { this.queue = []; this.msg = null; }

  frame(s, dt, o) { // o: score, goal, touch, demo, r (renderer), waiting
    const { c, k } = this, W = this.w, H = this.h; this.n++; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); const u = clamp(W < H ? min(W / 540, H / 640) : min(W / 1050, H / 600), 0.66, 3.4) * S.get('hud'); c.setTransform(k * u, 0, 0, k * u, 0, 0); const w = W / u, h = H / u, T = o.r.t, acc = this.o.accent, wire = this.o.wire, A = (x) => (wire ? this.o.line : x); this.u = u;
    const inset = o.inset || 0, font = (z, b = 700) => { c.font = `${b} ${z}px Orbitron, sans-serif`; }, text = (q, x, y, col, al = 'left') => { c.textAlign = al; c.lineWidth = 3.4; c.strokeStyle = 'rgba(4,6,16,.72)'; c.strokeText(q, x, y); c.fillStyle = col; c.fillText(q, x, y); }; c.textBaseline = 'alphabetic'; c.lineJoin = c.lineCap = 'round'; const m = 14 + inset;
    // pilots: portrait, hull, fuel
    s.ships.forEach((p, i) => {
      const y = m + i * 76, x = m; const q = this.faces[i], low = p.hull < p.hullMax * 0.35, mood = !p.alive ? 'shock' : low ? 'worried' : p.cable ? 'calm' : 'happy';
      if (this.n % 6 === i * 3 || this.n < 4) { const g0 = q.getContext('2d'); g0.setTransform(1, 0, 0, 1, 0, 0); g0.clearRect(0, 0, 96, 96); const g = wire ? new WireCtx(g0, wire, 1.6) : g0; g0.save(); g0.beginPath(); g0.roundRect(0, 0, 96, 96, 18); g0.clip(); if (!wire) { g0.fillStyle = lin(g0, 0, 0, 0, 96, mix(CAST[this.o.pilots[i]].color, '#0b1020', 0.55), '#0b1020'); g0.fillRect(0, 0, 96, 96); } g0.translate(48, 48); g0.scale(0.37, 0.37); portrait(g, this.o.pilots[i], { t: T + i, mood, look: clamp(p.vx / 160, -1, 1) }); g0.restore(); }
      c.drawImage(q, x, y, 56, 56); rrect(c, x, y, 56, 56, 10); c.strokeStyle = A(i ? '#ffc070' : acc); c.lineWidth = 2; c.stroke();
      const bar = (yy, v, vm, col, label, warn) => { const bw = w > 640 ? 176 : 150, f = clamp(v / vm, 0, 1); rrect(c, x + 66, yy, bw, 15, 4, 'rgba(6,10,24,.72)'); const seg = 16, on = f * seg; for (let j = 0; j < seg; j++) { const a = clamp(on - j, 0, 1); if (a <= 0) break; c.globalAlpha = 0.35 + 0.65 * a; rrect(c, x + 69 + j * (bw - 6) / seg, yy + 3, (bw - 6) / seg - 2, 9, 1.6, warn && sin(T * 10) > 0 ? '#ffffff' : A(col)); } c.globalAlpha = 1; rrect(c, x + 66, yy, bw, 15, 4); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; c.stroke(); if (w > 640) { font(8.5); text(label, x + 66 + bw + 6, yy + 11, 'rgba(255,255,255,.85)'); } };
      const hf = p.hull / p.hullMax, ff = p.fuel / p.fuelMax; bar(y + 6, p.hull, p.hullMax, hf > 0.6 ? '#5fe08a' : hf > 0.3 ? '#ffc93a' : '#ff5a4a', t('hull'), low); bar(y + 27, p.fuel, p.fuelMax, ff > 0.25 ? '#ffa53a' : '#ff5a4a', t('fuel'), ff < 0.2);
      if (i === 0) { for (let j = 0; j < min(9, s.lives); j++) { const lx = x + 72 + j * 15, ly = y + 52; c.fillStyle = A(j === 0 ? '#ffffff' : '#9fb2c8'); c.beginPath(); c.moveTo(lx, ly - 6); c.lineTo(lx + 4.6, ly + 4); c.lineTo(lx, ly + 1.6); c.lineTo(lx - 4.6, ly + 4); c.fill(); } }
      if (!p.alive && s.lives > 0) { font(10); text(t('waitRespawn') + (p.respawn > 0 ? ' ' + Math.ceil(p.respawn) : ''), x + 66, y + 72, '#ffd27a'); }
    });
    // score and time
    this.shown = abs(o.score - this.shown) < 2 ? o.score : lerp(this.shown, o.score, 0.16); const cx = w > 640 ? w / 2 : w - m; const al = w > 640 ? 'center' : 'right'; font(w > 640 ? 24 : 18, 900); text(num(this.shown), cx, m + 20, A('#ffffff'), al); const tm = max(0, s.time), par = this.geo.level.time; font(11); text(`${floor(tm / 60)}:${String(floor(tm % 60)).padStart(2, '0')} / ${floor(par / 60)}:${String(floor(par % 60)).padStart(2, '0')}`, cx, m + 37, tm > par ? 'rgba(255,255,255,.55)' : A(acc), al);
    // meltdown
    if (s.fuse >= 0) { const p = 1 + 0.08 * sin(T * 12), z = s.fuse < 10 ? 58 : 44; c.save(); c.translate(w / 2, m + (w > 640 ? 84 : 128)); c.scale(p, p); font(z, 900); text(s.fuse.toFixed(1).replace('.', getLang() === 'sv' ? ',' : '.'), 0, 14, sin(T * 9) > 0 ? '#ff5a3a' : '#ffd0a0', 'center'); font(12, 900); text(t('meltdown'), 0, 30, '#ff7a5a', 'center'); c.restore(); }
    // gravity gauge
    if (this.geo.level.flip) { const f = clamp(s.flipT / this.geo.level.flip, 0, 1), gx = w / 2 - (w > 640 ? 190 : 0), gy = m + (w > 640 ? 22 : 74), warn = s.flipT < 2; ring(c, gx, gy, 17, 'rgba(255,255,255,.2)', 4); ring(c, gx, gy, 17, warn && sin(T * 20) > 0 ? '#fff' : A('#ff8ae0'), 4, -PI / 2, -PI / 2 + TAU * f); c.save(); c.translate(gx, gy); if (s.gy < 0) c.rotate(PI); line(c, [[0, -8], [0, 7]], '#fff', 2.6); line(c, [[-5, 2], [0, 8], [5, 2]], '#fff', 2.6); c.restore(); }
    // right: core, crystals, miners, map
    const rx = w - m; let ry = w > 640 ? m : m + 48; if (s.coreHP >= 0) { const f = s.coreHP / 100, col = f > 0.6 ? '#59ffd2' : f > 0.3 ? '#ffc93a' : '#ff5a3a'; circle(c, rx - 18, ry + 18, 15, 'rgba(6,10,24,.7)'); ring(c, rx - 18, ry + 18, 15, 'rgba(255,255,255,.22)', 5); ring(c, rx - 18, ry + 18, 15, A(col), 5, -PI / 2, -PI / 2 + TAU * f); circle(c, rx - 18, ry + 18, 6 + sin(T * 4), A(col)); font(9); text(t('core'), rx - 42, ry + 16, '#fff', 'right'); font(12); text(Math.ceil(s.coreHP) + '%', rx - 42, ry + 30, A(col), 'right'); ry += 44; }
    font(12); if (s.gemsMax) { const x = rx - 9; c.fillStyle = A('#ff8ae0'); c.beginPath(); c.moveTo(x, ry); c.lineTo(x + 6, ry + 6); c.lineTo(x, ry + 14); c.lineTo(x - 6, ry + 6); c.fill(); text(`${s.gems}/${s.gemsMax}`, rx - 22, ry + 12, '#fff', 'right'); } if (s.minersMax) { const x = rx - 78; circle(c, x, ry + 4, 4.4, A('#8affb0')); rrect(c, x - 4.4, ry + 7, 8.8, 7, 2.4, A('#8affb0')); text(`${s.miners}/${s.minersMax}`, x - 10, ry + 12, '#fff', 'right'); } ry += 24;
    if (!o.noMap && h > 380) this.minimap(c, s, rx, ry, T, A);
    if (!o.r.boss || s.coreHP >= 0) this.pointer(c, s, o, w, h, T, A(acc)); this.toasts(c, dt, w, h, m, o, T, A, font, text); this.card(c, dt, w, h, font, text, A(acc));
    if (S.get('fps')) { font(10); text(Math.round(o.fps || 0) + ' fps', rx, h - 8, '#fff', 'right'); }
    if (o.demo) { font(15, 900); const dw = c.measureText(t('demoMode')).width + 40; rrect(c, w / 2 - dw / 2, h - 46, dw, 31, 15, 'rgba(8,12,28,.72)'); c.globalAlpha = 0.65 + 0.35 * sin(T * 3); text(t('demoMode'), w / 2, h - 26, '#ffffff', 'center'); c.globalAlpha = 1; }
    if (o.waiting) { font(16, 900); text(t('waitingPartner'), w / 2, h / 2, '#ffd27a', 'center'); }
  }
  minimap(c, s, rx, ry, T, A) {
    const L = this.geo, cell = L.cell, p = s.ships[0], i = floor(p.y / cell) * 200 + floor(p.x / cell); if (i !== this.lastCell) { this.lastCell = i; for (const q of s.ships) if (q.alive) this.reveal(q.x / cell, q.y / cell, L.level.moon === 7 ? 5 : 9); }
    const W = this.map.width, H = this.map.height, z = 104 / max(W, H), x0 = rx - W * z, y0 = ry; c.globalAlpha = 0.86; c.drawImage(this.map, x0, y0, W * z, H * z); c.globalAlpha = 1; const f = this.mz * z / cell, dot = (e, r, col) => circle(c, x0 + e.x * f, y0 + e.y * f, r, col), W0 = L.rows[0].length;
    for (const e of s.ents) { const seen = this.seen[clamp(floor(e.y / cell), 0, L.rows.length - 1) * W0 + clamp(floor(e.x / cell), 0, W0 - 1)]; if (e.kind === K.CORE) dot(e, 2.6 + sin(T * 5) * 0.8, A('#59ffd2')); else if (!seen) continue; else if (e.kind === K.FUEL) dot(e, 1.5, A('#ffa53a')); else if (e.kind === K.TURRET || e.kind === K.SILO) dot(e, 1.3, A('#ff5a4a')); else if (e.kind === K.MINER) dot(e, 1.5, A('#8affb0')); else if (e.kind === K.SWITCH && !e.state) dot(e, 1.7, A('#ffcf4a')); else if (e.kind === K.BOSS) dot(e, 3.4, A('#ff3a5a')); else if (e.kind === K.BOULDER) dot(e, 1.8, '#c8d0d8'); }
    s.ships.forEach((q, j) => { if (q.alive && sin(T * 8) > -0.6) dot(q, 2.2, j ? '#ffc070' : '#ffffff'); });
  }
  /** Arrow at the screen edge towards the core. */
  pointer(c, s, o, w, h, T, col) {
    const e = s.ents.find((q) => q.kind === K.CORE); if (!e || s.ships.some((q) => q.cable === e.id)) return; const [x, y] = o.r.toScreen(e.x, e.y).map((v) => v / this.u), pad = 70; if (x > 30 && x < w - 30 && y > 30 && y < h - 30) return; const a = atan2(y - h / 2, x - w / 2), px = clamp(x, pad, w - pad), py = clamp(y, pad + 40, h - pad); c.save(); c.translate(px, py); c.rotate(a); const q = sin(T * 5) * 4; c.fillStyle = '#59ffd2'; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(16 + q, 0); c.lineTo(-2 + q, -10); c.lineTo(3 + q, 0); c.lineTo(-2 + q, 10); c.fill(); c.restore(); ring(c, px - cos(a) * 14, py - sin(a) * 14, 6, '#59ffd2', 2);
  }
  toasts(c, dt, w, h, m, o, T, A, font, text) {
    if (!this.msg && this.queue.length) this.msg = this.queue.shift(); const q = this.msg;
    if (q) {
      q.t += dt; if (q.t > q.dur) { this.msg = null; } else {
        const a = min(1, q.t * 5, (q.dur - q.t) * 4), bw = min(380, w - m * 2 - (o.touch ? 0 : 0)), x = o.touch ? (w - bw) / 2 : m, bh = 78, y = o.touch ? m + (w < 640 ? 206 : this.o.pilots.length > 1 ? 160 : 92) : h - bh - m - (o.demo ? 20 : 0); const g0 = this.comm.getContext('2d'); g0.setTransform(1, 0, 0, 1, 0, 0); g0.clearRect(0, 0, 160, 160); const g = this.o.wire ? new WireCtx(g0, this.o.wire, 1.6) : g0; if (!this.o.wire) { g0.fillStyle = lin(g0, 0, 0, 0, 160, mix(CAST[q.who].color, '#0b1020', 0.45), '#0b1020'); g0.fillRect(0, 0, 160, 160); } g0.translate(80, 84); g0.scale(0.6, 0.6); portrait(g, q.who, { t: T, mood: q.mood, talk: q.t < q.text.length * 0.04 ? 1 : 0 });
        c.save(); c.globalAlpha = a; c.translate((1 - a) * -30, 0); rrect(c, x, y, bw, bh, 12, 'rgba(8,12,28,.86)'); c.strokeStyle = A(CAST[q.who].color); c.lineWidth = 1.8; c.stroke(); c.save(); c.beginPath(); c.roundRect(x + 7, y + 7, 64, 64, 9); c.clip(); c.drawImage(this.comm, x + 7, y + 7, 64, 64); c.restore(); font(9.5); c.textAlign = 'left'; c.fillStyle = A(CAST[q.who].color); c.fillText(t('p_' + q.who).toUpperCase(), x + 80, y + 19); c.font = '500 13px Inter, sans-serif'; c.fillStyle = '#eef3ff'; wrap(c, q.text.slice(0, Math.ceil(q.t * 48)), x + 80, y + 36, bw - 92, 16, q.text); c.restore();
      }
    }
    if (o.goal) { font(12.5, 700); const gy = o.touch && w < h ? h - (min(this.w, this.h) * 0.34 * S.get('touchSize') + 40) / this.u : h - 20; const tw = min(c.measureText(o.goal).width, w - 20) + 26; if (!(q && !o.touch && w / 2 - tw / 2 < m + 390) && !o.demo) { rrect(c, w / 2 - tw / 2, gy - 17, tw, 25, 12, 'rgba(8,12,28,.66)'); c.fillStyle = '#eaf2ff'; c.textAlign = 'center'; c.fillText(o.goal, w / 2, gy, w - 26); } }
  }
  card(c, dt, w, h, font, text, acc) {
    const q = this.title; if (!q) return; q.t += dt; if (q.t > 3) { this.title = null; return; } const a = min(1, q.t * 3, (3 - q.t) * 2.4), y = h * 0.34; c.save(); c.globalAlpha = a; c.fillStyle = lin(c, 0, 0, w, 0, 'rgba(6,9,22,0)', 'rgba(6,9,22,.8)', 'rgba(6,9,22,0)'); c.fillRect(0, y - 46, w, 92); let z = min(38, w / 13); font(z, 900); while (c.measureText(q.name).width > w - 40) font(--z, 900); text(q.name, w / 2 + (1 - a) * 30, y + 4, '#fff', 'center'); font(min(13, w / 30)); text(q.sub, w / 2 - (1 - a) * 30, y + 28, acc, 'center'); line(c, [[w / 2 - 150 * a, y - 38], [w / 2 + 150 * a, y - 38]], acc, 2); c.restore();
  }
}
/** Word wrap that breaks where the complete text would, so typing does not jump. */
export function wrap(c, s, x, y, w, lh, full = s) { const out = []; let l = ''; for (const wd of full.split(' ')) { const q = l ? l + ' ' + wd : wd; if (c.measureText(q).width > w && l) { out.push(l); l = wd; } else l = q; } out.push(l); let n = 0; out.forEach((ln, i) => { const v = s.slice(n, n + ln.length); n += ln.length + 1; if (v) c.fillText(v, x, y + i * lh); }); return out.length; }
