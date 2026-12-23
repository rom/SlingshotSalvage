// Moons: palettes, the painted rock, what grows on it, and the sky.
// Rock is painted once per 320-unit chunk and cached; the outline comes from
// the simulation, so what you see is exactly what you hit.
import { fill, stroke, lin, rad, circle, ring, ell, line, at, glow, rgba, shade, mix, lerp, clamp, sin, cos, abs, max, min, floor, PI, TAU, hypot, rng, makeCanvas } from './util.js';
import { WireCtx } from './wire.js';

export const MOONS = [null,
  { id: 'pebble', rock: '#5d5578', deep: '#1d1930', line: '#ffcf5a', back: '#1b1830', back2: '#2c2748', sky: ['#070716', '#1f1a45', '#6d4a7e'], planet: ['#ffb56b', '#8a3d5a'], acc: '#ffcf5a', ring: 1 },
  { id: 'zephyra', rock: '#a5613a', deep: '#3a1a1a', line: '#7dffe0', back: '#2b1520', back2: '#4b2630', sky: ['#0b1030', '#3a3a78', '#f09a6a'], planet: ['#8ff0e0', '#2c5a8a'], acc: '#7dffe0', ring: 0 },
  { id: 'drench', rock: '#2f7a80', deep: '#0b2436', line: '#5ad8ff', back: '#08202e', back2: '#10384a', sky: ['#04101f', '#0f3a55', '#4ba3a0'], planet: ['#cfe8ff', '#3a5f9a'], acc: '#5affc8', ring: 1 },
  { id: 'flipside', rock: '#8a3f86', deep: '#2a1038', line: '#ff8ae0', back: '#1f0d30', back2: '#3a1850', sky: ['#12061f', '#4a1a5e', '#ff7a8a'], planet: ['#ffe08a', '#c25a4a'], acc: '#ffe05a', ring: 1 },
  { id: 'ferrum', rock: '#7d5140', deep: '#251410', line: '#ff9a4a', back: '#1c1110', back2: '#35201a', sky: ['#0c0a10', '#3a221e', '#c2582e'], planet: ['#c8d0d8', '#4b5a6a'], acc: '#ff5a4a', ring: 0 },
  { id: 'shiver', rock: '#7fb4dc', deep: '#1d3a68', line: '#e9fbff', back: '#0a1732', back2: '#132c54', sky: ['#04081c', '#14356a', '#8fd0f0'], planet: ['#ffffff', '#6a9ad0'], acc: '#8fdcff', ring: 1 },
  { id: 'umbra', rock: '#40366a', deep: '#0d0a1c', line: '#9a7aff', back: '#0b0818', back2: '#17112e', sky: ['#020206', '#0a0818', '#2a1e4a'], planet: ['#4a3f6a', '#0c0a16'], acc: '#6affd0', ring: 0 },
  { id: 'maw', rock: '#4f2a35', deep: '#120810', line: '#ffb050', back: '#12070d', back2: '#2a0f18', sky: ['#030104', '#1c0610', '#6a1a1a'], planet: ['#000000', '#000000'], acc: '#ff6a2a', ring: 0 },
];
/** Adjust a palette for a theme. */
export function palette(moon, theme) {
  const m = MOONS[moon] || MOONS[1];
  if (theme === 'neon') return { ...m, rock: mix(m.rock, '#08060f', 0.82), deep: '#040308', back: '#030207', back2: mix(m.line, '#030207', 0.9), sky: ['#000004', '#0a0420', mix(m.line, '#12061f', 0.7)], neon: 1 };
  if (theme === 'high-contrast') return { ...m, rock: '#2b2f36', deep: '#15181c', back: '#000000', back2: '#000000', sky: ['#000000', '#000000', '#101418'], line: '#ffffff', hc: 1 };
  return m;
}
const H = (x, y, k = 0) => { let n = (x * 374761393 + y * 668265263 + k * 982451653) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

export const CHUNK = 320;
export class CavePainter {
  constructor(geo, theme) {
    this.geo = geo; this.moon = geo.level.moon; this.theme = theme; this.pal = palette(this.moon, theme); this.wire = ['vector', 'amber', 'beeb'].includes(theme) ? theme : '';
    this.lines = geo.lines.map((l) => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i] / 4, l[i + 1] / 4]); return o; });
    this.chunks = new Map(); this.scale = 0;
    const rock = new Path2D(), edge = new Path2D(), far = 4000;
    this.sky = null;
    for (const l of this.lines) {
      const a = l[0], b = l[l.length - 1], open = abs(a[0] - b[0]) + abs(a[1] - b[1]) > 1; let p = l;
      if (open) {
        if (a[0] > b[0]) p = l.slice().reverse();
        const s = p[0], e = p[p.length - 1]; this.sky = p; const ext = [[-far, s[1] + 30], [-600, s[1] + 14], [-220, s[1] - 16], ...p, [geo.w + 220, e[1] - 12], [geo.w + 600, e[1] + 18], [geo.w + far, e[1] + 26]];
        rock.moveTo(-far, geo.h + far); ext.forEach((q) => rock.lineTo(q[0], q[1])); rock.lineTo(geo.w + far, geo.h + far); rock.closePath();
        ext.forEach((q, i) => (i ? edge.lineTo(q[0], q[1]) : edge.moveTo(q[0], q[1])));
      } else { p.forEach((q, i) => { i ? (rock.lineTo(q[0], q[1]), edge.lineTo(q[0], q[1])) : (rock.moveTo(q[0], q[1]), edge.moveTo(q[0], q[1])); }); rock.closePath(); edge.closePath(); }
    }
    this.rock = rock; this.edge = edge; this.deco = this.decorate();
  }
  solid(x, y) {
    const { rows, cell } = this.geo, d = (i, j) => (j < 0 ? 0 : i < 0 || j >= rows.length || i >= rows[0].length ? 1 : rows[j][i] === '#' ? 1 : 0);
    const fx = x / cell, fy = y / cell, i = floor(fx), j = floor(fy), u = fx - i, v = fy - j;
    return (d(i, j) * (1 - u) + d(i + 1, j) * u) * (1 - v) + (d(i, j + 1) * (1 - u) + d(i + 1, j + 1) * u) * v > 0.5;
  }
  /** Things that grow on the walls, clear of the machinery. */
  decorate() {
    const out = [], r = rng(this.geo.level.id * 31 + this.moon), busy = this.geo.level.items.filter((i) => !['fan', 'gem', 'drone', 'mine', 'hole', 'boss', 'lamp'].includes(i.t)).map((i) => [i.x * this.geo.cell, i.y * this.geo.cell]);
    for (const l of this.lines) for (let i = 0; i + 1 < l.length; i++) {
      const [ax, ay] = l[i], [bx, by] = l[i + 1], len = hypot(bx - ax, by - ay); if (len < 5) continue;
      let nx = (by - ay) / len, ny = -(bx - ax) / len; const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (this.solid(mx + nx * 12, my + ny * 12)) { nx = -nx; ny = -ny; }
      for (let d = r() * 26; d < len; d += 13 + r() * 30) {
        const x = lerp(ax, bx, d / len), y = lerp(ay, by, d / len); if (busy.some((b) => hypot(b[0] - x, b[1] - y) < 62)) continue;
        out.push({ x, y, a: Math.atan2(nx, -ny), up: -ny, k: r(), s: 0.6 + r() * 0.8, sky: y < 480 && ny < -0.5 });
      }
    }
    return out;
  }
  setScale(s) { s = min(s, 2.6); if (abs(s - this.scale) / (this.scale || 1) > 0.18) { this.scale = s; this.chunks.clear(); } }
  /** Draw all chunks touching the view; paints at most `budget` new ones. */
  draw(c, v, budget = 2) {
    const x0 = floor(v.x0 / CHUNK), x1 = floor(v.x1 / CHUNK), y0 = floor(v.y0 / CHUNK), y1 = floor(v.y1 / CHUNK), pad = 30; let left = budget;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const k = i * 4096 + j; let s = this.chunks.get(k);
      if (!s) { if (left-- <= 0) { c.save(); c.beginPath(); c.rect(i * CHUNK, j * CHUNK, CHUNK, CHUNK); c.clip(); c.fillStyle = this.wire ? '#000' : mix(this.pal.rock, this.pal.deep, 0.5); c.fill(this.rock, 'evenodd'); c.strokeStyle = this.pal.line; c.lineWidth = 2; c.stroke(this.edge); c.restore(); continue; } s = this.paint(i, j, pad); this.chunks.set(k, s); if (this.chunks.size > 110) this.chunks.delete(this.chunks.keys().next().value); }
      const m = 0.5 / this.scale; c.drawImage(s, 0, 0, s.width, s.height, i * CHUNK - m, j * CHUNK - m, CHUNK + m * 2, CHUNK + m * 2);
    }
    for (let j = y0 - 1; j <= y1 + 1 && left === budget && budget < 9; j++) for (let i = x0 - 1; i <= x1 + 1 && left === budget; i++) { const k = i * 4096 + j; if (i < 0 || j < 0 || this.chunks.has(k)) continue; this.chunks.set(k, this.paint(i, j, pad)); left--; } // one ahead of the camera, so nothing pops in
  }
  paint(i, j) {
    const n = Math.ceil(CHUNK * this.scale), s = makeCanvas(n + 1, n + 1), g = s.getContext('2d'), k = n / CHUNK, X = i * CHUNK, Y = j * CHUNK, p = this.pal;
    g.lineCap = g.lineJoin = 'round'; g.setTransform(k, 0, 0, k, 0.5 - X * k, 0.5 - Y * k);
    if (this.wire) {
      g.fillStyle = '#000'; g.fill(this.rock, 'evenodd'); const w = new WireCtx(g, this.wire), col = w.map(p.line);
      g.save(); g.clip(this.rock, 'evenodd'); g.strokeStyle = col; g.globalAlpha = 0.16; g.lineWidth = 1; g.beginPath(); for (let q = 0; q < 32; q++) { g.moveTo(X + q * 20 - 320, Y); g.lineTo(X + q * 20, Y + 320); } g.stroke(); g.restore();
      if (this.wire !== 'beeb') { g.strokeStyle = col; g.globalAlpha = 0.25; g.lineWidth = 6; g.stroke(this.edge); g.globalAlpha = 1; }
      g.strokeStyle = col; g.lineWidth = this.wire === 'beeb' ? 3 : 1.7; g.stroke(this.edge); return s;
    }
    const depth = clamp((Y - 200) / 1600, 0, 1);
    g.save(); g.clip(this.rock, 'evenodd'); g.fillStyle = lin(g, 0, Y, 0, Y + CHUNK, mix(p.rock, p.deep, 0.46 + depth * 0.32), mix(p.rock, p.deep, 0.46 + clamp((Y + CHUNK - 200) / 1600, 0, 1) * 0.32)); g.fillRect(X - 2, Y - 2, CHUNK + 4, CHUNK + 4);
    // facets
    const C = 46, pt = (a, b) => [(a + 0.5 + (H(a, b) - 0.5) * 0.9) * C, (b + 0.5 + (H(a, b, 1) - 0.5) * 0.9) * C];
    for (let b = floor(Y / C) - 1; b * C < Y + CHUNK + C; b++) for (let a = floor(X / C) - 1; a * C < X + CHUNK + C; a++) {
      const q = [pt(a, b), pt(a + 1, b), pt(a + 1, b + 1), pt(a, b + 1)], d = H(a, b, 2) > 0.5;
      [[0, 1, d ? 2 : 3], d ? [0, 2, 3] : [1, 2, 3]].forEach((t, z) => { const v = H(a, b, 3 + z) - 0.5; g.fillStyle = v > 0 ? `rgba(255,240,230,${v * (p.neon || p.hc ? 0.05 : 0.2)})` : `rgba(4,2,14,${-v * 0.62})`; g.beginPath(); g.moveTo(...q[t[0]]); g.lineTo(...q[t[1]]); g.lineTo(...q[t[2]]); g.closePath(); g.fill(); });
    }
    // strata
    for (let y = floor(Y / 58) * 58 - 58; y < Y + CHUNK + 80; y += 58) { const r = H(0, y, 9); g.strokeStyle = r > 0.5 ? 'rgba(0,0,10,.28)' : rgba(p.line, 0.1); g.lineWidth = 2 + r * 6; g.beginPath(); for (let x = X - 20; x <= X + CHUNK + 20; x += 20) { const q = y + sin(x * 0.011 + y) * 16 + sin(x * 0.031 + y * 2) * 6; x === X - 20 ? g.moveTo(x, q) : g.lineTo(x, q); } g.stroke(); }
    this.inside(g, X, Y, p);
    // light from above on floors, shade under ceilings
    const pass = (dx, dy, w, st) => { g.save(); g.translate(dx, dy); g.strokeStyle = st; g.lineWidth = w; g.stroke(this.edge); g.restore(); };
    pass(0, 0, 90, 'rgba(0,0,10,.16)'); pass(0, 0, 46, rgba(shade(p.rock, 0.1), 0.35)); pass(0, 9, 22, rgba(shade(p.rock, 0.35), 0.5)); pass(0, 5, 10, rgba(shade(p.rock, 0.6), 0.5)); pass(0, -10, 18, 'rgba(6,2,20,.45)');
    g.restore();
    const near = this.deco.filter((d) => d.x > X - 40 && d.x < X + CHUNK + 40 && d.y > Y - 40 && d.y < Y + CHUNK + 40);
    for (const d of near) at(g, d.x, d.y, d.a, d.s, () => this.plant(g, d, p));
    // the vector outline
    g.strokeStyle = rgba(p.line, 0.13); g.lineWidth = p.neon ? 16 : 9; g.stroke(this.edge); g.strokeStyle = rgba(p.line, 0.3); g.lineWidth = p.neon ? 8 : 5; g.stroke(this.edge);
    g.strokeStyle = p.line; g.lineWidth = p.hc ? 3 : 2; g.stroke(this.edge); if (p.neon) { g.strokeStyle = '#ffffff'; g.lineWidth = 0.9; g.stroke(this.edge); }
    return s;
  }
  /** Fossils, crystals, bolts and lava inside the rock. */
  inside(g, X, Y, p) {
    const S = 80;
    for (let b = floor(Y / S) - 1; b * S < Y + CHUNK + S; b++) for (let a = floor(X / S) - 1; a * S < X + CHUNK + S; a++) {
      const r = H(a, b, 20), x = (a + H(a, b, 21)) * S, y = (b + H(a, b, 22)) * S, z = 0.6 + H(a, b, 23); if (r > 0.42 || p.hc) continue;
      at(g, x, y, H(a, b, 24) * 6, z, () => {
        switch (this.moon) {
          case 1: circle(g, 0, 0, 12, 'rgba(0,0,10,.3)'); ring(g, 0, 0, 12, 'rgba(255,240,220,.22)', 2, 0.4, 3); if (r < 0.1) for (let i = 0; i < 14; i++) circle(g, cos(i * 0.6) * i * 0.8, sin(i * 0.6) * i * 0.8, 1.4, 'rgba(255,230,190,.5)'); break;
          case 2: for (let i = 0; i < 3; i++) stroke(g, `M-22 ${i * 6} Q-8 ${i * 6 - 9} 4 ${i * 6} T26 ${i * 6}`, 'rgba(255,220,170,.22)', 2); break;
          case 3: if (r < 0.2) { for (let i = 0; i < 7; i++) stroke(g, new Path2D(`M0 8 Q${(i - 3) * 5} -4 ${(i - 3) * 6} -12`), 'rgba(160,255,230,.3)', 2); fill(g, 'M-4 8 h8 l-2 5 h-4Z', 'rgba(160,255,230,.35)'); } else for (let i = 0; i < 4; i++) ring(g, i * 7 - 10, sin(i * 4) * 6, 3 + i, 'rgba(140,240,255,.25)', 1.2); break;
          case 4: g.fillStyle = 'rgba(255,220,90,.16)'; for (let i = 0; i < 9; i++) if (i % 2) g.fillRect((i % 3) * 9 - 13, floor(i / 3) * 9 - 13, 9, 9); break;
          case 5: g.fillStyle = 'rgba(10,6,6,.4)'; g.fillRect(-22, -14, 44, 28); g.strokeStyle = 'rgba(255,190,140,.28)'; g.lineWidth = 1.4; g.strokeRect(-22, -14, 44, 28); for (const [u, v] of [[-18, -10], [18, -10], [-18, 10], [18, 10]]) circle(g, u, v, 1.8, 'rgba(255,210,170,.6)'); if (r < 0.15) line(g, [[-14, 6], [0, -6], [14, 6]], 'rgba(255,90,60,.4)', 3); break;
          case 6: for (let i = 0; i < 3; i++) at(g, 0, 0, i * 0.7, 1, () => fill(g, 'M-4 0 L0 -22 L4 0 L0 6Z', 'rgba(255,255,255,.22)')); break;
          case 7: for (let i = 0; i < 5; i++) { circle(g, cos(i * 2) * i * 5, sin(i * 2) * i * 5, 1.6, '#9affea'); } glow(g, 0, 0, 24, '#6affd0', 0.25); break;
          default: stroke(g, 'M-26 4 L-10 -3 L-4 8 L10 -2 L14 9 L28 2', 'rgba(255,90,30,.75)', 2.4); stroke(g, 'M-26 4 L-10 -3 L-4 8 L10 -2 L14 9 L28 2', '#ffd27a', 0.9); glow(g, 0, 0, 40, '#ff5a1e', 0.35);
        }
      });
    }
  }
  plant(g, d, p) {
    const { k, up } = d; if (p.hc) return;
    switch (this.moon) {
      case 1: if (up > 0.5) { ell(g, 0, 0, 3 + k * 6, 2 + k * 3, shade(p.rock, 0.25)); ell(g, -1, -1, 2 + k * 3, 1, shade(p.rock, 0.6)); if (k > 0.93) { line(g, [[0, 0], [0, -18]], '#cfd6e0', 1.2); fill(g, 'M0 -18 L10 -15 L0 -11Z', p.acc); } } else if (k > 0.6) fill(g, 'M-4 1 L0 -9 L4 1Z', shade(p.rock, 0.1)); break;
      case 2: if (up > 0.2) for (let i = 0; i < 5; i++) stroke(g, new Path2D(`M${i * 3 - 6} 1 Q${i * 3 - 4} ${-7 - k * 4} ${i * 3 + 3 + k * 5} ${-10 - (i % 3) * 4}`), i % 2 ? '#e8d06a' : '#8fc26a', 1.3); else if (k > 0.5) fill(g, 'M-5 1 L1 -14 L5 1Z', shade(p.rock, 0.2)); break;
      case 3: if (k < 0.55) for (let i = 0; i < 3; i++) stroke(g, new Path2D(`M${i * 4 - 4} 1 C${i * 4 - 10} -8 ${i * 4 + 4} -14 ${i * 4 - 4 + k * 6} ${-20 - i * 3}`), ['#3ad08a', '#2aa87a', '#8affb0'][i], 2); else { for (let i = -2; i <= 2; i++) line(g, [[0, 1], [i * 4, -9 - (i & 1) * 3]], '#ff7a8a', 2.6); } break;
      case 4: { const h = 8 + k * 9; line(g, [[0, 1], [0, -h]], '#ffe9d0', 3); fill(g, new Path2D(`M-9 ${-h} Q0 ${-h - 13} 9 ${-h} Q0 ${-h + 4} -9 ${-h}Z`), k > 0.5 ? '#ff4f7a' : '#ffb52a'); circle(g, -3, -h - 3, 1.4, '#fff'); circle(g, 3, -h - 4, 1.1, '#fff'); break; }
      case 5: if (k > 0.55) { g.fillStyle = '#8c98a4'; g.fillRect(-7, -3, 14, 4); circle(g, 0, -4, 2.6, '#dfe6ec'); } else if (k > 0.35) { stroke(g, 'M-6 1 V-6 H6 V-12', '#6d7a86', 3); circle(g, 6, -13, 2, '#ff8a4a'); } else for (let i = 0; i < 5; i++) line(g, [[i * 2 - 4, 1], [i * 3 - 6, -5 - (i % 2) * 3]], '#3a3f46', 1); break;
      case 6: if (up > 0.35) { fill(g, 'M-17 3 Q-10 -6 -2 -4 Q6 -9 16 3Z', '#ffffff'); fill(g, 'M-17 3 Q-6 0 16 3 L12 5 H-14Z', '#b8def5'); } else if (up < -0.35) fill(g, new Path2D(`M-4 0 L0 ${-10 - k * 14} L4 0Z`), lin(g, 0, 0, 0, -20, '#d8f3ff', '#6fb8ea')); break;
      case 7: if (k > 0.45) { const h = 6 + k * 9, col = k > 0.75 ? '#ff7ad9' : '#6affd0'; line(g, [[0, 1], [1, -h]], shade(col, -0.4), 2); fill(g, new Path2D(`M-6 ${-h} Q1 ${-h - 11} 8 ${-h}Z`), col); glow(g, 1, -h - 2, 22, col, 0.6); } break;
      default: if (k > 0.5) fill(g, new Path2D(`M-6 1 L${k * 6 - 4} ${-9 - k * 12} L6 1Z`), lin(g, 0, 0, 0, -20, '#ff7a2a', '#2a0c14', '#0a0408')); else if (k > 0.35) { circle(g, 0, 0, 3, '#ffd27a'); glow(g, 0, 0, 20, '#ff6a2a', 0.7); }
    }
  }
}

// --- backdrops -------------------------------------------------------------------
let tileKey = '', tiles = [];
function makeTiles(moon, theme, p) {
  tileKey = moon + theme; tiles = [];
  for (let L = 0; L < 2; L++) {
    const S = 640, s = makeCanvas(S, S), g = s.getContext('2d'), N = L ? 9 : 7, C = S / N, r = rng(moon * 7 + L * 3), m = (a) => ((a % N) + N) % N;
    const pt = (a, b) => [(a + 0.5 + (H(m(a), m(b), L * 9 + moon) - 0.5) * 0.95) * C, (b + 0.5 + (H(m(a), m(b), L * 9 + moon + 40) - 0.5) * 0.95) * C];
    for (let b = -1; b <= N; b++) for (let a = -1; a <= N; a++) { const q = [pt(a, b), pt(a + 1, b), pt(a + 1, b + 1), pt(a, b + 1)]; [[0, 1, 2], [0, 2, 3]].forEach((t, z) => { const v = H(m(a), m(b), 80 + z + L * 5); if (L && v < 0.55) return; g.fillStyle = L ? rgba(mix(p.back, '#000000', 0.45), 0.5 + v * 0.3) : mix(p.back, p.back2, v); g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.beginPath(); t.forEach((i, z2) => (z2 ? g.lineTo(...q[i]) : g.moveTo(...q[i]))); g.closePath(); g.fill(); if (!L) g.stroke(); }); }
    if (!L) for (let i = 0; i < 26; i++) circle(g, 40 + r() * 560, 40 + r() * 560, 1 + r() * 2, rgba(p.acc, 0.25)); tiles.push(s);
  }
}
/** Everything behind the rock. v: view {x0,y0,x1,y1}, surface: y of the ground. */
export function backdrop(c, v, moon, theme, t, surface, wire) {
  const p = palette(moon, theme), w = v.x1 - v.x0, h = v.y1 - v.y0;
  if (wire) {
    c.fillStyle = '#000'; c.fillRect(v.x0, v.y0, w, h); const m = new WireCtx(c, wire); c.fillStyle = m.map('#cfe0ff');
    for (let i = 0; i < 90; i++) { const x = v.x0 + (((H(i, 1) * 1400 - v.x0 * 0.12) % 1400) + 1400) % 1400, y = H(i, 2) * (surface + 60) - 260 + v.y0 * 0.5; if (y < surface - 30 && (sin(t * 2 + i) > -0.7)) c.fillRect(x, y, 1.6, 1.6); }
    c.strokeStyle = m.map(p.planet[0] === '#000000' ? '#ff8a3a' : p.planet[0]); c.lineWidth = 1.4; const px = v.x0 + w * 0.72, py = v.y0 + (surface - v.y0) * 0.42; if (py > v.y0 - 90 && surface > v.y0 + 60) { ring(c, px, py, 70, c.strokeStyle, 1.4); for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(px, py, 70, 70 * i / 4, 0, 0, TAU); c.stroke(); } }
    return;
  }
  if (v.y0 < surface + 90) {
    c.fillStyle = lin(c, 0, surface - 720, 0, surface + 40, ...p.sky); c.fillRect(v.x0, v.y0, w, h);
    for (let i = 0; i < 150; i++) { const x = v.x0 + (((H(i, 1) * 1600 - v.x0 * 0.1) % 1600) + 1600) % 1600, y = surface - 60 - H(i, 2) * 760 + (v.y0 - surface) * 0.4; if (x > v.x1 || y < v.y0) continue; c.fillStyle = `rgba(255,255,255,${(0.35 + 0.5 * abs(sin(t * (0.5 + H(i, 3)) + i))) * clamp((surface - y) / 300, 0.1, 1)})`; const s = 0.7 + H(i, 4) * 1.5; c.fillRect(x, y, s, s); }
    planet(c, v.x0 + w * 0.74 - v.x0 * 0.05, surface - 330 + (v.y0 - surface + 420) * 0.62, 118, p, moon, t);
    for (let L = 0; L < 3; L++) { // far ridges
      const f = 0.72 - L * 0.17, col = mix(p.sky[2], p.deep, 0.35 + L * 0.24), base = surface - 78 + L * 34 + (v.y0 + h * 0.5 - surface) * f * 0.25; c.fillStyle = col; c.beginPath(); c.moveTo(v.x0, surface + 200);
      for (let x = v.x0 - 12; x <= v.x1 + 12; x += 12) { const q = x - v.x0 * f + L * 900; c.lineTo(x, base - abs(sin(q * 0.006)) * (74 - L * 14) - abs(sin(q * 0.017 + 2)) * 26 - sin(q * 0.05) * 4); } c.lineTo(v.x1 + 12, surface + 200); c.fill();
    }
    // horizon haze
    c.fillStyle = lin(c, 0, surface - 170, 0, surface + 30, rgba(p.sky[2], 0), rgba(p.sky[2], 0.35)); c.fillRect(v.x0, surface - 170, w, 200);
  }
  if (v.y1 > surface - 60) { // inside the cave
    if (tileKey !== moon + theme) makeTiles(moon, theme, p);
    c.save(); c.beginPath(); c.rect(v.x0, max(v.y0, surface - 6), w, h + 10); c.clip();
    c.fillStyle = p.back; c.fillRect(v.x0, v.y0, w, h);
    if (!p.hc) for (let L = 0; L < 2; L++) { const f = L ? 0.35 : 0.6, S = L ? 760 : 620, ox = floor((v.x0 * (1 - f)) / S) * S + v.x0 * f, oy = floor((v.y0 * (1 - f)) / S) * S + v.y0 * f; for (let y = oy; y < v.y1; y += S) for (let x = ox; x < v.x1; x += S) c.drawImage(tiles[L], x, y, S + 0.6, S + 0.6); }
    c.fillStyle = lin(c, 0, surface - 6, 0, surface + 190, rgba(mix(p.sky[2], p.deep, 0.83), 1), rgba(mix(p.sky[2], p.deep, 0.83), 0.55), rgba(p.deep, 0)); c.fillRect(v.x0, surface - 6, w, 200);
    if (!p.hc) { const mx = (v.x0 + v.x1) / 2, my = (v.y0 + v.y1) / 2; c.fillStyle = rad(c, mx, my, h * 0.2, max(w, h) * 0.7, rgba(p.line, p.neon ? 0.02 : 0.07), 'rgba(0,0,6,.5)'); c.fillRect(v.x0, v.y0, w, h); }
    c.restore();
    if (surface - 46 < v.y1) { const q = mix(p.sky[2], p.deep, 0.83); c.fillStyle = lin(c, 0, surface - 60, 0, surface - 6, rgba(q, 0), rgba(q, 1)); c.fillRect(v.x0, surface - 60, w, 55); } // no hard edge at the cave mouth
  }
}
export function planet(c, x, y, r, p, moon, t) {
  if (moon === 8) { // the black hole hangs in the sky
    glow(c, x, y, r * 3, '#ff6a2a', 0.6); c.save(); c.translate(x, y); c.rotate(-0.35); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(255,${110 + i * 5},${40 + i * 3},${0.32 - i * 0.008})`; c.lineWidth = 3; const q = r * (0.75 + i * 0.045); c.beginPath(); c.ellipse(0, 0, q, q * 0.26, 0, t * 0.4 + i * 0.7, t * 0.4 + i * 0.7 + 4.4); c.stroke(); } c.restore();
    circle(c, x, y, r * 0.56, '#000'); ring(c, x, y, r * 0.58, '#ffe0a0', 2.4); c.save(); c.translate(x, y); c.rotate(-0.35); c.strokeStyle = 'rgba(255,190,110,.9)'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, r * 1.1, r * 0.2, 0, 0.1, PI - 0.1); c.stroke(); c.restore(); return;
  }
  const [a, b] = p.planet; glow(c, x, y, r * 1.7, a, 0.3);
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillStyle = lin(c, x - r, y - r, x + r, y + r, shade(a, 0.3), a, b, shade(b, -0.6)); c.fillRect(x - r, y - r, r * 2, r * 2);
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? rgba(shade(b, -0.2), 0.25) : rgba(shade(a, 0.4), 0.2); c.beginPath(); const yy = y - r + i * r * 0.24; c.moveTo(x - r, yy); for (let q = -r; q <= r; q += 10) c.lineTo(x + q, yy + sin(q * 0.05 + i + t * 0.05) * 4 + q * q / r * 0.06); c.lineTo(x + r, yy + r * 0.12); c.lineTo(x - r, yy + r * 0.12); c.fill(); }
  circle(c, x + r * 0.3, y + r * 0.35, r * 0.17, rgba(shade(a, 0.5), 0.35)); c.fillStyle = rad(c, x - r * 0.45, y - r * 0.45, r * 0.3, r * 1.75, 'rgba(0,0,0,0)', 'rgba(0,0,10,.86)'); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  if (p.ring) { c.save(); c.translate(x, y); c.rotate(-0.28); for (const [q, w, al] of [[1.45, 9, 0.5], [1.62, 5, 0.35], [1.78, 11, 0.22]]) { c.strokeStyle = rgba(shade(a, 0.4), al); c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.ellipse(0, 0, r * q, r * q * 0.2, 0, -0.18, PI + 0.18); c.stroke(); } c.restore(); }
}
