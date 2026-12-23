// The game view: camera, cave, machinery, ships, cable, particles, light.
import { lerp, clamp, smooth, sin, cos, abs, max, min, PI, TAU, floor, hypot, atan2, circle, ring, line, rad, lin, glow, rgba, at, ell, fill, makeCanvas, shade } from './art/util.js';
import * as T from './art/things.js';
import { boss, wyrmBody } from './art/bosses.js';
import { miner } from './art/characters.js';
import { CavePainter, backdrop, MOONS, palette } from './art/cave.js';
import { WireCtx } from './art/wire.js';
import { K, EV } from './engine.js';

const TURRET = [null, '#ffb35a', '#7dffe0', '#5ad8ff', '#ff8ae0', '#ff7a4a', '#a8e4ff', '#b49aff', '#ff6a4a'];
export const wireOf = (theme) => (['vector', 'amber', 'beeb'].includes(theme) ? theme : '');

export class Renderer {
  constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.P = []; this.t = 0; this.cam = null; this.quality = 'high'; this.shakeOn = 1; this.shakeV = 0; this.flash = 0; this.dark = makeCanvas(2, 2); this.bloom = makeCanvas(2, 2); this.slow = 0; }
  resize(w, h, dpr, theme) {
    this.cssW = w; this.cssH = h; let k = dpr; if (this.quality === 'low') k = min(dpr, 1); else if (this.quality === 'medium') k = min(dpr, 1.5);
    if (w * h * k * k > 8.6e6) k = Math.sqrt(8.6e6 / (w * h)); if (theme === 'beeb') k = 288 / min(h, w * 1.2);
    this.k = k; const W = Math.round(w * k), H = Math.round(h * k); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.cv.classList.toggle('pixel', theme === 'beeb');
  }
  setLevel(geo, o) { // o: theme, pilots[], colors[]
    this.geo = geo; this.o = o; this.theme = o.theme; this.wire = wireOf(o.theme); this.moon = geo.level.moon; this.pal = palette(this.moon, o.theme); this.cave = new CavePainter(geo, o.theme); this.P = []; this.cam = null; this.fresh = 1; this.trail = []; this.boss = geo.level.items.find((i) => i.t === 'boss'); this.doorFlash = new Map(); this.kick = new Map();
    this.surface = (geo.sky + 0.5) * geo.cell; this.g = this.wire ? new WireCtx(this.c, this.wire) : this.c;
  }
  /** Follow the ship(s) and the load. */
  camera(s, dt, focus) {
    const asp = this.cssW / this.cssH, ships = s.ships.filter((q) => q.alive), q = ships.length ? ships : s.ships; let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of q) { x += p.x / q.length; y += p.y / q.length; x0 = min(x0, p.x); x1 = max(x1, p.x); y0 = min(y0, p.y); y1 = max(y1, p.y); }
    const vx = q.reduce((a, p) => a + p.vx, 0) / q.length, vy = q.reduce((a, p) => a + p.vy, 0) / q.length; x += clamp(vx * 0.5, -90, 90); y += clamp(vy * 0.45, -70, 90) + (q[0] && q[0].cable ? 34 : 0);
    let vh = this.boss ? 680 : 530; if (asp < 1) vh = min(980, (this.boss ? 600 : 500) / asp); else if (asp < 1.4) vh = max(vh, 760 / asp); vh = max(vh, (y1 - y0) + 330, ((x1 - x0) + 330) / asp); vh = min(vh, 1300);
    if (focus) { x = focus.x; y = focus.y; vh = focus.vh || vh; }
    const vw = vh * asp, L = this.geo; if (vw < L.w) x = clamp(x, vw / 2 - 60, L.w - vw / 2 + 60); else x = L.w / 2; y = clamp(y, vh / 2 - 190, max(vh / 2 - 190, L.h - vh / 2 + 70));
    if (!this.cam) this.cam = { x, y, vh }; const a = 1 - Math.exp(-dt * (focus ? 2.4 : 4.2)); this.cam.x = lerp(this.cam.x, x, a); this.cam.y = lerp(this.cam.y, y, a); this.cam.vh = lerp(this.cam.vh, vh, 1 - Math.exp(-dt * 2));
  }
  toScreen(x, y) { const m = this.cssH / this.cam.vh; return [(x - this.cam.x) * m + this.cssW / 2, (y - this.cam.y) * m + this.cssH / 2]; }

  // --- particles -----------------------------------------------------------------
  add(x, y, vx, vy, life, size, color, type = 'spark', g = 0) { if (this.P.length > (this.quality === 'low' ? 220 : 900)) this.P.shift(); this.P.push({ x, y, vx, vy, life, max: life, size, color, type, g, r: Math.random() * 6 }); }
  burst(x, y, n, sp, color, type, life = 0.6, size = 2) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.9); this.add(x, y, cos(a) * v, sin(a) * v, life * (0.5 + Math.random() * 0.7), size * (0.6 + Math.random() * 0.8), Array.isArray(color) ? color[floor(Math.random() * color.length)] : color, type); } }
  boom(x, y, k) {
    const hot = ['#fff3c0', '#ffb43a', '#ff6a2a', '#ff3a2a']; this.add(x, y, 0, 0, 0.35, 60 * k, '#ffd27a', 'flash'); this.add(x, y, 0, 0, 0.5, 70 * k, '#ffe0a0', 'ring');
    this.burst(x, y, 16 * k, 190 * k, hot, 'spark', 0.8, 2.4); this.burst(x, y, 9 * k, 60 * k, hot, 'fire', 0.6, 15 * k); this.burst(x, y, 8 * k, 46 * k, '#4a4452', 'smoke', 1.5, 16 * k); this.burst(x, y, 7 * k, 170 * k, ['#c8d2dc', '#7b8793', '#ffcf4a'], 'shard', 1.4, 4);
  }
  events(evs, s) {
    for (const e of evs) {
      const { x, y } = e;
      switch (e.kind) {
        case EV.SHOOT: this.burst(x, y, 3, 60, '#bfffe9', 'spark', 0.15, 1.4); break;
        case EV.ENEMY: this.burst(x, y, 5, 70, '#ffb08a', 'spark', 0.2, 1.6); this.kick.set(floor(x) + ',' + floor(y), 0.12); break;
        case EV.SPARK: this.burst(x, y, 6, 120, e.a === 2 ? '#7fe9ff' : ['#fff', '#ffd27a'], 'spark', 0.4, 1.6); break;
        case EV.BOOM: this.boom(x, y, e.a === K.MINE ? 1.5 : 1.05); this.shake(e.a ? 5 : 3); break;
        case EV.BIGBOOM: this.boom(x, y, 3); this.boom(x + 30, y - 20, 1.6); this.shake(16); this.flash = 0.5; break;
        case EV.DIE: this.boom(x, y, 2); this.shake(12); break;
        case EV.WALL: if (e.a > 25) { this.burst(x, y, min(14, e.a / 12), e.a * 0.8, ['#fff', '#ffd27a', this.pal.line], 'spark', 0.5, 1.6); this.burst(x, y, 3, 24, shade(this.pal.rock, 0.2), 'smoke', 0.8, 7); this.shake(e.a / 40); } break;
        case EV.COREWALL: this.burst(x, y, min(12, 3 + e.a / 18), 40 + e.a * 0.7, ['#59ffd2', '#fff'], 'spark', 0.5, 1.6); this.burst(x, y, 3, 30, shade(this.pal.rock, 0.2), 'smoke', 0.9, 8); if (e.a > 70) this.shake(e.a / 45); break;
        case EV.HOOK: this.add(x, y, 0, 0, 0.4, 40, '#59ffd2', 'ring'); this.burst(x, y, 8, 80, '#d9fff4', 'spark', 0.3, 1.4); break;
        case EV.CUT: this.burst(x, y + 14, 8, 90, ['#fff', '#ffcf4a'], 'spark', 0.35, 1.5); break;
        case EV.PICKUP: this.add(x, y, 0, 0, 0.6, 46, '#ffb43a', 'ring'); this.burst(x, y, 16, 80, '#ffb43a', 'fire', 0.7, 5); break;
        case EV.GEM: this.add(x, y, 0, 0, 0.4, 34, '#fff', 'ring'); this.burst(x, y, 14, 130, ['#ff5ad0', '#5ad8ff', '#ffe05a'], 'spark', 0.6, 2); break;
        case EV.MINER: this.burst(x, y, 12, 70, '#8affb0', 'spark', 0.7, 2); this.add(x, y, 0, 0, 0.5, 40, '#8affb0', 'ring'); break;
        case EV.SHIELD: this.burst(x, y, 9, 130, '#9be4ff', 'spark', 0.35, 1.8); break;
        case EV.PLING: this.burst(x, y, 6, 140, ['#fff', '#cfe0f0'], 'spark', 0.3, 1.6); break;
        case EV.DOOR: this.shake(3); break;
        case EV.CRUMBLE: this.boom(x, y, 1.4); for (let i = 0; i < 24; i++) this.add(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * e.a * 2, (Math.random() - 0.5) * 220, (Math.random() - 0.5) * 200, 1.6, 6, ['#aab6c2', '#6a7682', '#ff9a3a'][i % 3], 'shard', 200); this.shake(9); break;
        case EV.LOADHIT: this.burst(x, y, 12, 170, ['#fff', '#ffe08a'], 'spark', 0.4, 2.2); this.add(x, y, 0, 0, 0.25, 44, '#fff', 'ring'); this.shake(4); break;
        case EV.BOSSHIT: this.boom(x, y, 2); this.add(x, y, 0, 0, 0.7, 170, '#fff', 'ring'); this.shake(14); this.flash = 0.35; this.slow = 0.35; break;
        case EV.BOSSDIE: for (let i = 0; i < 6; i++) this.boom(x + (Math.random() - 0.5) * 120, y + (Math.random() - 0.5) * 100, 2.4); this.flash = 0.9; this.shake(28); break;
        case EV.SPLASH: for (let i = 0; i < 14; i++) this.add(x + (Math.random() - 0.5) * 24, y, (Math.random() - 0.5) * 90, -40 - Math.random() * min(170, 40 + e.a), 0.8, 2.6, '#bff0ff', 'drop', 260); break;
        case EV.ICICLE: this.burst(x, y, 9, 90, ['#fff', '#aee4ff'], 'shard', 0.9, 3.4); break;
        case EV.FLIP: this.flash = 0.2; this.shake(5); break;
        case EV.RESPAWN: if (e.a !== 2) { this.add(x, y, 0, 0, 0.8, 60, '#9be4ff', 'ring'); this.add(x, y, 0, 0, 0.5, 60, '#9be4ff', 'flash'); } break;
        case EV.LAUNCH: this.burst(x, y, 12, 60, '#8a8492', 'smoke', 1, 10); break;
        case EV.BOSSACT: this.add(x, y, 0, 0, 0.6, 120, e.a === 6 ? '#aee4ff' : '#ff8a5a', 'ring'); this.shake(3); break;
        default:
      }
    }
  }
  shake(v) { this.shakeV = max(this.shakeV, min(v, 26)); }
  parts(c, dt) {
    const w = this.wire;
    for (let i = this.P.length - 1; i >= 0; i--) {
      const p = this.P[i]; p.life -= dt; if (p.life <= 0) { this.P[i] = this.P[this.P.length - 1]; this.P.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; const d = p.type === 'drop' || p.type === 'shard' ? 0.6 : 2.6; p.vx *= 1 - d * dt; p.vy *= 1 - d * dt; const q = p.life / p.max;
      switch (p.type) {
        case 'smoke': if (w) break; circle(c, p.x, p.y, p.size * (1.7 - q), rgba(p.color[0] === '#' ? p.color : '#666666', 0.32 * q)); break;
        case 'fire': if (w) circle(c, p.x, p.y, p.size * q, p.color); else glow(c, p.x, p.y, p.size * 1.8 * q, p.color, q); break;
        case 'flash': glow(c, p.x, p.y, p.size * 2.2, p.color, q); break;
        case 'ring': ring(c, p.x, p.y, p.size * (1 - q * q), w ? p.color : rgba(p.color.length === 4 ? '#ffffff' : p.color, q), 3 * q + 0.4); break;
        case 'shard': at(c, p.x, p.y, p.r + p.life * 9, 1, () => { c.fillStyle = p.color; c.globalAlpha = min(1, q * 2); c.beginPath(); c.moveTo(-p.size, -p.size * 0.5); c.lineTo(p.size, 0); c.lineTo(-p.size * 0.3, p.size * 0.8); c.closePath(); c.fill(); }); break;
        case 'drop': circle(c, p.x, p.y, p.size * q, p.color, 0.8); break;
        case 'puff': circle(c, p.x, p.y, p.size * (1.6 - q), p.color, 0.25 * q); break;
        default: line(c, [[p.x, p.y], [p.x - p.vx * 0.035, p.y - p.vy * 0.035]], p.color, p.size * q + 0.3);
      }
    }
  }

  // --- one frame -------------------------------------------------------------------
  frame(s, dt, alpha, o = {}) {
    this.t += dt; const { c, g, t } = this, W = this.cv.width, H = this.cv.height; this.camera(s, dt, o.focus);
    this.shakeV *= Math.exp(-dt * 6); this.flash = max(0, this.flash - dt * 1.6); const sh = this.shakeOn ? this.shakeV + (s.fuse >= 0 && s.fuse < 12 ? 1.5 : 0) : 0, m = H / this.cam.vh, ox = (Math.random() - 0.5) * sh, oy = (Math.random() - 0.5) * sh;
    const vw = W / m, vh = this.cam.vh, v = { x0: this.cam.x - vw / 2 + ox, y0: this.cam.y - vh / 2 + oy }; v.x1 = v.x0 + vw; v.y1 = v.y0 + vh; this.v = v; this.m = m;
    c.setTransform(m, 0, 0, m, -v.x0 * m, -v.y0 * m); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    backdrop(c, v, this.moon, this.theme, t, this.surface, this.wire); this.weather(c, g, s, v, t);
    const see = (e, r) => e.x > v.x0 - r && e.x < v.x1 + r && e.y > v.y0 - r && e.y < v.y1 + r, E = s.ents, ex = (e) => e.x + e.vx * alpha, ey = (e) => e.y + e.vy * alpha;
    for (const e of E) if (e.kind === K.FAN && see(e, 400)) { c.save(); c.translate(e.x, e.y); c.beginPath(); c.rect(-e.nx, -e.ny, e.nx * 2, e.ny * 2); c.clip(); T.fanUnit(g, e.nx, e.ny, e.vx, e.vy, t, this.wire ? '#ffffff' : 'rgba(225,255,248,.8)'); c.restore(); }
    for (const e of E) if (e.kind === K.HOLE && see(e, 130)) at(g, e.x, e.y, 0, 1, () => T.hole(g, e, t));
    this.cave.setScale(m); this.cave.draw(c, v, this.fresh ? 99 : 2); this.fresh = 0;
    // walls of the world above ground
    for (const [x, d] of [[0, 1], [this.geo.w, -1]]) if (x > v.x0 && x < v.x1 && v.y0 < this.surface) { c.strokeStyle = this.wire ? g.map(this.pal.line) : lin(c, 0, this.surface - 330, 0, this.surface, rgba(this.pal.line, 0), rgba(this.pal.line, 0.45)); c.lineWidth = 1.5; c.setLineDash([4, 9]); c.lineDashOffset = -t * 20; c.beginPath(); c.moveTo(x + d * 2, this.surface - 330); c.lineTo(x + d * 2, this.surface); c.stroke(); c.setLineDash([]); }
    this.escapeLine(c, g, s, v, t);
    for (const e of E) { const r = e.kind === K.BOSS ? 400 : e.kind === K.LASER ? 600 : 110; if (e.kind !== K.FAN && e.kind !== K.HOLE && e.kind !== K.CORE && e.kind !== K.BOULDER && see(e, r)) this.ent(g, e, s, alpha, dt); }
    // cables, then loads, then ships
    s.ships.forEach((q, i) => { if (q.alive && q.cable) { const e = E.find((z) => z.id === q.cable); if (e) this.cable(c, g, q, e, s, alpha, i); } });
    for (const e of E) if ((e.kind === K.CORE || e.kind === K.BOULDER) && see(e, 90)) {
      const x = ex(e), y = ey(e), towed = s.ships.find((q) => q.alive && q.cable === e.id); let a = towed ? atan2(towed.x - x, -(towed.y - y)) : e.ang;
      const k2 = hypot(e.vx, e.vy); if (k2 > 170 && !this.wire) for (let i = 1; i < 5; i++) circle(c, x - e.vx * 0.012 * i, y - e.vy * 0.012 * i, 14 - i, e.kind === K.CORE ? '#59ffd2' : '#ffcf4a', 0.12);
      at(g, x, y, 0, 1, () => (e.kind === K.CORE ? T.core(g, t, e.hp, a) : T.boulder(g, t, a))); if (s.hookable === e.id) { ring(g, x, y, 26 + sin(t * 6) * 2, this.wire ? '#fff' : 'rgba(255,255,255,.75)', 1.4, t, t + 4.6); }
    }
    s.ships.forEach((q, i) => { if (!q.alive) return; const x = q.x + q.vx * alpha, y = q.y + q.vy * alpha; if (q.invuln > 0 && sin(t * 26) > 0.4 && !q.shield) return; at(g, x, y, q.ang + q.spin * alpha, 1, () => T.ship(g, this.o.pilots[i], { t, thrust: q.thrust, shield: q.shield, color: this.o.colors && this.o.colors[i] })); this.exhaust(q, dt); });
    for (const b of s.shots) if (see(b, 30)) this.shot(c, g, b, alpha);
    this.parts(g, dt); this.water(c, g, s, v, t); if (o.overlay) o.overlay(g, c, v);
    if (this.moon === 7) this.darkness(c, s, v, m, o.focus);
    if (this.flash > 0 && this.shakeOn) { c.fillStyle = `rgba(255,250,235,${this.flash * 0.55})`; c.fillRect(v.x0, v.y0, vw, vh); }
    if (s.fuse >= 0) { const p = 0.5 + 0.5 * sin(t * 7); c.fillStyle = rad(c, this.cam.x, this.cam.y, vh * 0.35, max(vw, vh) * 0.72, 'rgba(255,40,20,0)', `rgba(255,40,20,${0.12 + 0.2 * p})`); c.fillRect(v.x0, v.y0, vw, vh); }
    if (this.quality === 'high' && !this.wire && this.theme !== 'high-contrast') this.doBloom(c, W, H);
    if (this.theme === 'vector' || this.theme === 'amber') { c.setTransform(1, 0, 0, 1, 0, 0); if (this.quality === 'high') this.doBloom(c, W, H, 0.55); }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  doBloom(c, W, H, a = this.theme === 'neon' ? 0.5 : 0.2) { const b = this.bloom, w = max(2, W >> 3), h = max(2, H >> 3); if (b.width !== w || b.height !== h) { b.width = w; b.height = h; } const g = b.getContext('2d'); g.drawImage(this.cv, 0, 0, w, h); c.setTransform(1, 0, 0, 1, 0, 0); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, W, H); c.restore(); }

  exhaust(q, dt) {
    if (q.thrust && Math.random() < dt * 50) { const a = q.ang, bx = -sin(a), by = cos(a); for (const d of [-10.9, 10.9]) this.add(q.x + bx * 24 + cos(a) * d, q.y + by * 24 + sin(a) * d, q.vx * 0.3 + bx * 130 + (Math.random() - 0.5) * 40, q.vy * 0.3 + by * 130 + (Math.random() - 0.5) * 40, 0.55, q.inWater ? 3 : 6, q.inWater ? '#d8f6ff' : '#b8a8b8', 'puff'); }
    if (q.hull < q.hullMax * 0.35 && Math.random() < dt * 14) this.add(q.x, q.y, (Math.random() - 0.5) * 20, -30, 1, 8, '#3a3440', 'smoke');
  }
  cable(c, g, q, e, s, alpha, i) {
    const a = q.ang, x0 = q.x + q.vx * alpha - sin(a) * 11, y0 = q.y + q.vy * alpha + cos(a) * 11; let x1 = e.x + e.vx * alpha, y1 = e.y + e.vy * alpha; const d = hypot(x1 - x0, y1 - y0) || 1; x1 -= (x1 - x0) / d * 21; y1 -= (y1 - y0) / d * 21;
    const slack = max(0, q.len - d - 8), gy = s.gy < 0 ? -1 : 1, sag = Math.sqrt(slack * (q.len + 1)) * 0.62 * gy, hum = q.tension > 0.2 ? sin(this.t * 90) * min(1.4, q.tension * 0.3) : 0, cx = (x0 + x1) / 2 - (y1 - y0) / d * hum - q.vx * 0.05, cy = (y0 + y1) / 2 + sag + (x1 - x0) / d * hum;
    const col = this.wire ? g.map('#ffffff') : i ? '#ffd9a0' : '#eaf6ff', P = new Path2D(`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`); if (!this.wire) { c.strokeStyle = '#10151c'; c.lineWidth = 3.6; c.stroke(P); c.strokeStyle = q.tension > 1.2 ? '#ffb08a' : col; c.lineWidth = 1.9; c.stroke(P); c.setLineDash([2.4, 3.4]); c.strokeStyle = 'rgba(40,60,80,.7)'; c.lineWidth = 1.2; c.stroke(P); c.setLineDash([]); } else { c.strokeStyle = col; c.lineWidth = 1.3; c.stroke(P); }
  }
  shot(c, g, b, alpha) {
    const x = b.x + b.vx * alpha, y = b.y + b.vy * alpha, a = atan2(b.vy, b.vx);
    switch (b.kind) {
      case 0: glow(g, x, y, 13, '#7dffd8', 0.9); line(g, [[x, y], [x - cos(a) * 13, y - sin(a) * 13]], '#e8fff8', 2.4); break;
      case 1: glow(g, x, y, 17, '#ff6a4a', 0.9); circle(g, x, y, 4, '#ff7a4a'); circle(g, x, y, 2.1, '#fff'); break;
      case 2: at(g, x, y, this.t * 6, 1, () => { fill(g, 'M-9 -3 L-3 -9 L6 -7 L10 1 L4 9 L-6 7Z', '#a3785a'); fill(g, 'M-9 -3 L-3 -9 L6 -7 L-1 -1Z', '#d6aa86'); }); break;
      case 3: at(g, x, y, a, 1, () => T.missile(g, this.t)); if (Math.random() < 0.5) this.add(x - cos(a) * 12, y - sin(a) * 12, 0, 0, 0.7, 5, '#8a8492', 'smoke'); break;
      case 4: at(g, x, y, a, 1, () => { fill(g, 'M10 0 L-7 -4 L-3 0 L-7 4Z', '#cfefff'); }); glow(g, x, y, 15, '#8fdcff', 0.8); break;
      default: at(g, x, y, this.t * 3, 1, () => { for (let i = 0; i < 4; i++) line(g, [[-9 * cos(i * 0.785), -9 * sin(i * 0.785)], [9 * cos(i * 0.785), 9 * sin(i * 0.785)]], '#f0f4ff', 1); ring(g, 0, 0, 4, '#f0f4ff', 1); ring(g, 0, 0, 8, '#f0f4ff', 1); });
    }
  }
  ent(g, e, s, alpha, dt) {
    const t = this.t, up = atan2(e.nx, -e.ny), x = e.x + e.vx * (e.kind === K.BOSS ? 0 : alpha), y = e.y + e.vy * (e.kind === K.BOSS ? 0 : alpha), on = (rot, f, k = 1) => at(g, x, y, rot, k, f);
    switch (e.kind) {
      case K.TURRET: on(up, () => T.turret(g, { ...e, ang: up, t: 1, b: s.lvlHard }, t, TURRET[this.moon])); break;
      case K.FUEL: on(up, () => T.fuel(g, t, e.id)); break;
      case K.REACTOR: on(up, () => T.reactor(g, e, t)); break;
      case K.STAND: on(up, () => T.stand(g, t)); break;
      case K.GATE: case K.BULKHEAD: case K.TRAP: { // slides toward its min side
        const w = e.nx, h = e.ny, o = clamp(e.a, 0, 1), v = h >= w; if (o > 0.98) break; const f = this.doorFlash; let k = f.get(e.id) || { hp: e.hp, t: 0 }; if (e.hp < k.hp) k = { hp: e.hp, t: 0.25 }; k.t = max(0, k.t - dt); f.set(e.id, k);
        g.save(); g.translate(x, y); g.beginPath(); g.rect(-w - 1, -h - 1, w * 2 + 2, h * 2 + 2); g.clip(); g.translate(v ? 0 : -w * 2 * o, v ? -h * 2 * o : 0); T.door(g, w, h, e.kind, e.hp, e.hpMax, k.t, t); g.restore(); break;
      }
      case K.SWITCH: on(up, () => T.switchbox(g, e, t)); break;
      case K.DRONE: on(clamp(e.vx * 0.004, -0.4, 0.4), () => T.drone(g, e, t)); break;
      case K.MINE: on(0, () => T.mine(g, e, t)); break;
      case K.SILO: on(up, () => T.silo(g, e, t)); break;
      case K.LASER: on(up, () => { T.beam(g, { ...e, a: e.a }, t); T.laser(g, e, t); }); break;
      case K.MAGNET: on(up, () => T.magnet(g, e, t)); break;
      case K.MINER: on(up, () => miner(g, t, e.id, s.fuse >= 0)); break;
      case K.ICICLE: on(e.state === 2 ? 0 : up + PI, () => T.icicle(g, e, t)); break;
      case K.LAMP: on(up, () => T.lamp(g, e, t)); break;
      case K.GEM: on(0, () => T.gem(g, e, t)); break;
      case K.BOSS: {
        const sh = s.ships.find((q) => q.alive) || s.ships[0], d = hypot(sh.x - x, sh.y - y) || 1, look = { x: (sh.x - x) / d, y: (sh.y - y) / d }; let n = { x: e.nx, y: e.ny };
        if (this.moon === 6 && this.boss) { const cl = this.geo.cell, hx = this.boss.x * cl, hy = this.boss.y * cl, seg = (q) => ({ x: hx + cos(q) * (e.vx - 60), y: hy + sin(2 * q) * (e.vy - 50) * 0.75 }), S = []; for (let i = 1; i <= 7; i++) { const p = seg(e.ang - i * 0.13), q = seg(e.ang - i * 0.13 + 0.05); S.push({ x: p.x - x, y: p.y - y, a: atan2(q.y - p.y, q.x - p.x) }); } const p = seg(e.ang + 0.05), p0 = seg(e.ang); n = { x: p.x - p0.x, y: p.y - p0.y }; if (e.state !== 3) on(0, () => wyrmBody(g, S, t)); }
        on(0, () => boss(g, this.moon, { t, hp: e.hp, hpMax: e.hpMax, state: e.state, n, ang: e.ang, a: e.a, look })); break;
      }
      default:
    }
  }
  escapeLine(c, g, s, v, t) {
    const y = this.geo.escape; if (!s.towed || y < v.y0 - 20 || y > v.y1) return; c.save(); c.strokeStyle = this.wire ? g.map('#59ffd2') : 'rgba(89,255,210,.8)'; c.lineWidth = 2; c.setLineDash([16, 12]); c.lineDashOffset = -t * 40; c.beginPath(); c.moveTo(v.x0, y); c.lineTo(v.x1, y); c.stroke(); c.setLineDash([]);
    if (!this.wire) { c.fillStyle = lin(c, 0, y, 0, y - 150, 'rgba(89,255,210,.18)', 'rgba(89,255,210,0)'); c.fillRect(v.x0, y - 150, v.x1 - v.x0, 150); } for (let x = floor(v.x0 / 90) * 90; x < v.x1; x += 90) { const q = (t * 0.8 + (x * 0.01)) % 1; c.globalAlpha = 1 - q; line(c, [[x, y - 8 - q * 40], [x + 9, y - 18 - q * 40], [x + 18, y - 8 - q * 40]], c.strokeStyle, 2.4); } c.restore();
  }
  weather(c, g, s, v, t) {
    if (this.quality === 'low') return; const n = 46, w = v.x1 - v.x0, h = v.y1 - v.y0, m = this.moon; c.save();
    for (let i = 0; i < n; i++) { const a = (i * 0.618034) % 1, b = (i * 0.381966 * 3.7) % 1, dep = 0.5 + (i % 5) * 0.12; let vx = 0, vy = 0; if (m === 2) vx = 90; else if (m === 6) { vx = -14; vy = 34; } else if (m === 4) vy = s.gy > 0 ? 26 : -26; else if (m === 3) vy = -16; else if (m === 8) vy = -22; else { vx = 6; vy = 3; }
      const px = v.x0 + ((((a * w * 1.3 + vx * t * dep - v.x0 * dep) % (w + 40)) + w + 40) % (w + 40)) - 20, py = v.y0 + ((((b * h * 1.3 + vy * t * dep + sin(t + i) * 6 - v.y0 * dep) % (h + 40)) + h + 40) % (h + 40)) - 20;
      const al = 0.16 + 0.3 * abs(sin(t * 0.8 + i)); if (this.wire) { if (i % 3) continue; c.fillStyle = g.map(this.pal.acc); c.fillRect(px, py, 1.4, 1.4); } else if (m === 2) { c.globalAlpha = al * 0.6; line(c, [[px, py], [px + 16, py + 1]], '#ffe0b8', 1); } else if (m === 3) { c.globalAlpha = al; if (s.waterY && py > s.waterY) ring(c, px, py, 1.5 + (i % 3), '#cff6ff', 0.7); } else { c.globalAlpha = al; circle(c, px, py, m === 6 ? 1.8 : 1.2, m === 8 ? '#ff9a4a' : m === 6 ? '#ffffff' : this.pal.acc); } }
    c.restore();
  }
  water(c, g, s, v, t) {
    const y = s.waterY; if (!y || y > v.y1 + 10) return; const wave = (x) => y + sin(x * 0.03 + t * 1.6) * 2.4 + sin(x * 0.071 - t * 2.3) * 1.3; c.beginPath(); c.moveTo(v.x0, v.y1 + 5); for (let x = v.x0; x <= v.x1 + 8; x += 8) c.lineTo(x, wave(x)); c.lineTo(v.x1 + 8, v.y1 + 5); c.closePath();
    // only the cave holds water: clip the rock away
    c.save(); c.clip(); if (!this.wire) { const p = new Path2D(); p.rect(v.x0 - 10, v.y0 - 10, v.x1 - v.x0 + 20, v.y1 - v.y0 + 20); p.addPath(this.cave.rock); c.clip(p, 'evenodd'); c.fillStyle = lin(c, 0, y, 0, y + 460, 'rgba(70,200,230,.26)', 'rgba(16,80,130,.42)', 'rgba(6,30,70,.62)'); c.fillRect(v.x0, y - 8, v.x1 - v.x0, v.y1 - y + 12); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const x = v.x0 + ((i * 173 + 9 * sin(t * 0.4 + i) - v.x0 * 0.2) % (v.x1 - v.x0) + (v.x1 - v.x0)) % (v.x1 - v.x0); c.fillStyle = lin(c, 0, y, 0, y + 260, 'rgba(150,240,255,.12)', 'rgba(150,240,255,0)'); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y); c.lineTo(x + 66 + 14 * sin(t * 0.7 + i), y + 260); c.lineTo(x + 6, y + 260); c.fill(); } }
    c.restore(); c.save(); const q = new Path2D(); q.rect(v.x0 - 10, v.y0 - 10, v.x1 - v.x0 + 20, v.y1 - v.y0 + 20); q.addPath(this.cave.rock); c.clip(q, 'evenodd'); c.strokeStyle = this.wire ? g.map('#5ad8ff') : 'rgba(210,250,255,.85)'; c.lineWidth = 1.7; c.beginPath(); for (let x = v.x0; x <= v.x1 + 8; x += 8) x === v.x0 ? c.moveTo(x, wave(x)) : c.lineTo(x, wave(x)); c.stroke(); c.restore();
  }
  darkness(c, s, v, m, focus) {
    const d = this.dark, q = m / 4, w = Math.ceil((v.x1 - v.x0) * q), h = Math.ceil((v.y1 - v.y0) * q); if (d.width !== w || d.height !== h) { d.width = w; d.height = h; } const g = d.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    g.setTransform(q, 0, 0, q, -v.x0 * q, -v.y0 * q); const col = this.theme === 'high-contrast' ? 0.72 : 0.955; g.fillStyle = lin(g, 0, this.surface - 60, 0, this.surface + 170, 'rgba(2,1,8,0)', `rgba(2,1,8,${focus ? 0.6 : col})`); g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); g.globalCompositeOperation = 'destination-out';
    const L = (x, y, r, a = 1) => { if (x < v.x0 - r || x > v.x1 + r || y < v.y0 - r || y > v.y1 + r) return; g.fillStyle = rad(g, x, y, 0, r, `rgba(0,0,0,${a})`, [0.45, `rgba(0,0,0,${a * 0.7})`], [1, 'rgba(0,0,0,0)']); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    for (const p of s.ships) if (p.alive) { L(p.x, p.y, 120, 0.95); if (p.shield || p.thrust) L(p.x, p.y, 175, 0.55); g.save(); g.translate(p.x, p.y); g.rotate(p.ang); g.fillStyle = rad(g, 0, 0, 10, 340, 'rgba(0,0,0,.95)', 'rgba(0,0,0,0)'); g.beginPath(); g.moveTo(-5, -8); g.lineTo(-120, -340); g.lineTo(120, -340); g.lineTo(5, -8); g.fill(); g.restore(); }
    for (const e of s.ents) switch (e.kind) { case K.CORE: L(e.x, e.y, 130, 0.9); break; case K.LAMP: L(e.x, e.y, 170, 0.92); break; case K.REACTOR: L(e.x, e.y, 130, 0.8); break; case K.BOSS: L(e.x + 60, e.y - 40, 230 + 12 * sin(this.t * 5), 0.95); L(e.x - 60, e.y - 40, 200, 0.7); break; case K.FUEL: case K.GEM: case K.SWITCH: L(e.x, e.y, 52, 0.7); break; case K.DRONE: case K.MINE: case K.TURRET: L(e.x, e.y, 34, 0.75); break; case K.LASER: if (e.state === 1) L(e.x + e.nx * e.a / 2, e.y + e.ny * e.a / 2, 130, 0.6); break; default: }
    for (const b of s.shots) L(b.x, b.y, 60, 0.8); for (const p of this.P) if (p.type === 'flash' || p.type === 'fire') L(p.x, p.y, p.size * 3, p.life / p.max);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(d, 0, 0, this.cv.width, this.cv.height); c.restore();
  }
}
