// Ships and cave machinery. Everything is drawn in world units around (0,0)
// with "up" pointing away from the wall it stands on; the renderer rotates.
import { fill, stroke, lin, rad, circle, ring, ell, line, rrect, at, glow, rgba, shade, lerp, clamp, sin, cos, abs, max, min, PI, TAU, rng, makeCanvas, hypot } from './util.js';
import { CAST } from './characters.js';
import { WireCtx } from './wire.js';

export const LIVERY = {
  juno: ['#ff7a2e', '#26c0b8'], bo: ['#f2c230', '#3b6f8d'], mira: ['#9a6bff', '#ffd36b'], rivet: ['#4fc3ff', '#f25a4a'],
};

/** Paint the hull once, large; the game then only blits it. */
const hulls = new Map();
function hull(who, color, wire) {
  const key = who + color + wire;
  let s = hulls.get(key);
  if (s) return s;
  s = makeCanvas(384, 384);
  let c = s.getContext('2d'); if (wire) { c = new WireCtx(c, wire, 0.55); s.wire = 1; }
  const [a0, b] = LIVERY[who] || LIVERY.juno, a = color || a0, k = CAST[who] || CAST.juno;
  c.translate(192, 192); c.scale(9.6, 9.6); c.lineCap = c.lineJoin = 'round';
  // engine pods
  for (const d of [-1, 1]) {
    line(c, [[d * 5, 3], [d * 10.6, 6]], '#4a5563', 3); line(c, [[d * 5, 2.4], [d * 10.6, 5.4]], '#aab6c4', 0.7);
    fill(c, `M${d * 8.2} -1.5 C${d * 8.4} -5 ${d * 13.4} -5 ${d * 13.6} -1.5 L${d * 14} 7.5 L${d * 7.8} 7.5Z`, lin(c, d * 11 - 3, 0, d * 11 + 3, 0, '#f4f7fa', '#aeb9c6', '#5a6674'));
    fill(c, `M${d * 8.2} -1.5 C${d * 8.4} -5 ${d * 13.4} -5 ${d * 13.6} -1.5Z`, lin(c, d * 11 - 3, -4, d * 11 + 3, -1, shade(a, 0.35), a, shade(a, -0.45)));
    line(c, [[d * 8.1, 3], [d * 13.8, 3]], shade(b, -0.1), 1.1); line(c, [[d * 9, 5.4], [d * 13, 5.4]], '#48525f', 0.5);
    fill(c, `M${d * 8.3} 7.5 L${d * 13.5} 7.5 L${d * 14.6} 11 L${d * 7.2} 11Z`, lin(c, d * 11 - 4, 0, d * 11 + 4, 0, '#8e99a6', '#3a424d', '#1c2128'));
    line(c, [[d * 7.6, 9.6], [d * 14.2, 9.6]], '#ffb066', 0.35);
    // landing leg
    line(c, [[d * 5.5, 8], [d * 7.6, 13.2]], '#8794a3', 1.1); line(c, [[d * 6, 13.4], [d * 9.4, 13.4]], '#d8e0e8', 1);
  }
  // main body: a stubby tug with a pointed nose
  const body = 'M0 -17 C3.4 -13 7.4 -7 8 0 C8.4 5 7 8.6 4.6 10.4 L-4.6 10.4 C-7 8.6 -8.4 5 -8 0 C-7.4 -7 -3.4 -13 0 -17Z';
  fill(c, body, lin(c, -8, -4, 8, 4, '#ffffff', '#dfe6ee', [0.62, '#93a0b0'], [1, '#46515f']));
  c.save(); c.clip(new Path2D(body));
  fill(c, 'M-9 -18 H9 V-10.6 C4 -8.6 -4 -8.6 -9 -10.6Z', lin(c, -6, -16, 6, -10, shade(a, 0.4), a, shade(a, -0.4)));
  fill(c, 'M-9 4.6 C-4 6.8 4 6.8 9 4.6 V7.4 C4 9.4 -4 9.4 -9 7.4Z', lin(c, -8, 0, 8, 0, shade(a, 0.25), a, shade(a, -0.5)));
  stroke(c, 'M-9 -10.6 C-4 -8.6 4 -8.6 9 -10.6 M-9 4.6 C-4 6.8 4 6.8 9 4.6 M-9 7.4 C-4 9.4 4 9.4 9 7.4', 'rgba(20,28,38,.65)', 0.35);
  stroke(c, 'M-5.6 -6 C-6.8 -2 -6.8 2 -6.2 4 M5.6 -6 C6.8 -2 6.8 2 6.2 4', 'rgba(20,28,38,.45)', 0.3);
  for (const [x, y] of [[-6.6, -1], [6.6, -1], [-6.4, 2.4], [6.4, 2.4], [-3, 6.2], [3, 6.2], [0, 6.6]]) circle(c, x, y, 0.32, '#3e4a57');
  c.restore();
  stroke(c, body, '#1a212b', 0.7);
  // cockpit with the pilot inside
  const glass = 'M0 -9.6 C3.2 -8 4.9 -4.4 4.6 -1 C4.2 2 -4.2 2 -4.6 -1 C-4.9 -4.4 -3.2 -8 0 -9.6Z';
  fill(c, glass, lin(c, 0, -9, 0, 2, '#0c2a3d', '#174f6b', '#0a1c29'));
  c.save(); c.clip(new Path2D(glass));
  if (who === 'rivet') { rrect(c, -2.4, -5.4, 4.8, 4.6, 1, '#a9bccb'); circle(c, -1, -3.4, 1, '#7fe9ff'); circle(c, 1.1, -3.4, 0.8, '#7fe9ff'); } else {
    circle(c, 0, -3.2, 2.5, k.skin); fill(c, 'M-2.8 -3 C-3 -7 3 -7 2.8 -3 C1.6 -4.8 -1.6 -4.8 -2.8 -3Z', who === 'bo' ? '#37627c' : k.hair);
    if (who === 'bo') fill(c, 'M-2.4 -2.8 C-2.4 0 2.4 0 2.4 -2.8 C1 -2 -1 -2 -2.4 -2.8Z', k.hair);
    circle(c, -0.9, -3.2, 0.36, '#111'); circle(c, 0.9, -3.2, 0.36, '#111');
  }
  fill(c, 'M-4.6 1.4 C-3 -1.4 3 -1.4 4.6 1.4Z', k.suit);
  fill(c, 'M-3.6 -7 C-1.8 -9 0 -9 0.6 -8.6 C-1.6 -6 -2.8 -3 -2.8 0 L-4.6 -0.6Z', 'rgba(255,255,255,.42)');
  c.restore();
  stroke(c, glass, '#2b3541', 1); stroke(c, glass, b, 0.4);
  // winch housing and nav lights
  rrect(c, -2.6, 9.4, 5.2, 3.2, 1, lin(c, -3, 9, 3, 12, '#ffe08a', '#c98b1f', '#5b3b08')); circle(c, 0, 11.2, 1, '#1d1405');
  circle(c, 0, -17, 0.9, '#fff');
  hulls.set(key, s);
  return s;
}

/** o: { thrust, shield, t, spin, color, detail } */
export function ship(c, who, o) {
  const { t } = o, fl = 0.75 + 0.25 * sin(t * 61) + 0.15 * sin(t * 97);
  if (o.thrust) {
    for (const x of [-10.9, 10.9]) flame(c, x, 11, 4.6, 19 * fl, t);
    flame(c, 0, 12.4, 3.4, 12 * fl, t + 3);
  }
  c.drawImage(hull(who, o.color, c.wire), -20, -20, 40, 40);
  if (sin(t * 5) > 0.6) { glow(c, -13.5, 0, 7, '#ff5a5a', 0.9); glow(c, 13.5, 0, 7, '#6dff8a', 0.9); }
  if (o.shield) {
    const p = 0.5 + 0.5 * sin(t * 24);
    circle(c, 0, 0, 24, rad(c, 0, 0, 12, 24, 'rgba(90,200,255,0)', [0.75, 'rgba(90,200,255,.12)'], [1, 'rgba(160,230,255,.6)']));
    ring(c, 0, 0, 24, `rgba(200,245,255,${0.6 + 0.4 * p})`, 1.2);
    for (let i = 0; i < 3; i++) ring(c, 0, 0, 24, '#ffffff', 2, t * 5 + i * 2.1, t * 5 + i * 2.1 + 0.5);
    glow(c, 0, 0, 46, '#58c8ff', 0.4);
  }
}
function flame(c, x, y, w, l, t) {
  glow(c, x, y + l * 0.4, l * 1.5, '#ff8a2a', 0.75);
  fill(c, new Path2D(`M${x - w * 0.7} ${y} C${x - w} ${y + l * 0.45} ${x - w * 0.2} ${y + l * 0.8} ${x + sin(t * 40) * 0.8} ${y + l} C${x + w * 0.2} ${y + l * 0.8} ${x + w} ${y + l * 0.45} ${x + w * 0.7} ${y}Z`), lin(c, 0, y, 0, y + l, '#fff7d0', '#ffd24a', [0.6, '#ff7a1e'], [1, 'rgba(255,40,10,0)']));
  fill(c, new Path2D(`M${x - w * 0.35} ${y} C${x - w * 0.5} ${y + l * 0.3} ${x} ${y + l * 0.5} ${x} ${y + l * 0.62} C${x} ${y + l * 0.5} ${x + w * 0.5} ${y + l * 0.3} ${x + w * 0.35} ${y}Z`), lin(c, 0, y, 0, y + l * 0.6, '#ffffff', '#bfe9ff'));
}

/** The core: a caged, glowing reactor sphere. hp 0..100 cracks it. */
export function core(c, t, hp, ang = 0) {
  const hot = hp < 35, col = hot ? '#ff5a3a' : '#59ffd2', p = 0.75 + 0.25 * sin(t * (hot ? 14 : 4));
  glow(c, 0, 0, 58, col, 0.5 * p);
  at(c, 0, 0, ang, 1, () => {
    circle(c, 0, 0, 14.6, rad(c, -4, -5, 1, 17, '#ffffff', hot ? '#ffc08a' : '#c4fff0', [0.45, col], [0.8, hot ? '#a01c10' : '#0a7f74'], [1, '#06231f']));
    for (let i = 0; i < 3; i++) { // plasma swirls
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.9; c.beginPath();
      for (let a = 0; a < 2.4; a += 0.2) { const r = 3 + a * 3.4, q = a * 1.6 + t * 2.2 + i * 2.1; a ? c.lineTo(cos(q) * r, sin(q) * r) : c.moveTo(cos(q) * r, sin(q) * r); }
      c.stroke();
    }
    if (hp < 75) stroke(c, 'M-12 -4 L-6 -1 L-8 4 L-1 7', '#0a1512', 1.1);
    if (hp < 50) stroke(c, 'M11 -8 L5 -5 L7 1 L2 3 M-2 -13 L0 -7', '#0a1512', 1.1);
    if (hp < 25) stroke(c, 'M12 5 L6 7 L5 12 M-11 7 L-5 9', '#0a1512', 1.2);
    // cage
    for (let i = 0; i < 4; i++) at(c, 0, 0, i * PI / 2 + PI / 4, 1, () => {
      fill(c, 'M-3.4 -17.6 L3.4 -17.6 L2.4 -11 L-2.4 -11Z', lin(c, -3, 0, 3, 0, '#eef3f7', '#8895a3', '#36404b')); circle(c, 0, -15, 1, '#20272f');
    });
    ring(c, 0, 0, 16, '#2a333d', 3.2); ring(c, 0, 0, 16, '#aeb9c6', 1.7); ring(c, 0, 0, 16.4, '#ffffff', 0.5, 3.6, 5.2);
    for (let i = 0; i < 4; i++) at(c, 0, 0, i * PI / 2, 1, () => { rrect(c, -2.8, -18.2, 5.6, 4, 1, '#ffcf4a'); line(c, [[-1.8, -14.6], [0.4, -17.8]], '#1d1405', 1.1); });
    ring(c, 0, -20, 2.4, '#d9e1e8', 1.3);
  });
}

/** The wrecking ball: a riveted iron ball that shows its scars. */
export function boulder(c, t, ang = 0) {
  at(c, 0, 0, ang, 1, () => {
    circle(c, 0, 0, 17.5, rad(c, -6, -7, 2, 22, '#d7dde4', '#8a94a0', [0.55, '#4b545f'], [1, '#14181d']));
    c.save(); c.beginPath(); c.arc(0, 0, 17.5, 0, TAU); c.clip();
    fill(c, 'M-20 -4 H20 V4 H-20Z', 'rgba(255,196,60,.92)'); for (let i = -4; i < 5; i++) fill(c, `M${i * 7} -4 h3.6 l-3 8 h-3.6Z`, '#1a1a1a');
    stroke(c, 'M-20 -4.4 H20 M-20 4.4 H20', '#1c2127', 0.9); stroke(c, 'M-9 -13 l5 3 M4 9 l6 -1 M-12 9 l4 3', '#0e1114', 1.2);
    c.restore();
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.39; circle(c, cos(a) * 13.4, sin(a) * 13.4, 1.4, '#20262c'); circle(c, cos(a) * 13.4 - 0.4, sin(a) * 13.4 - 0.4, 0.6, '#eef2f5'); }
    ring(c, 0, 0, 17.3, '#0c0f12', 1); ring(c, 0, 0, 16.4, 'rgba(255,255,255,.35)', 0.8, 3.4, 5); ring(c, 0, -19.6, 3, '#c8d0d8', 1.8);
  });
}

export function stand(c, t) {
  for (const d of [-1, 1]) {
    line(c, [[d * 17, 0], [d * 9, -17]], '#2b333d', 4); line(c, [[d * 17, 0], [d * 9, -17]], '#8b98a6', 1.8);
    rrect(c, d * 17 - 5, -3, 10, 3.6, 1, '#5b6775');
  }
  rrect(c, -13, -19, 26, 4, 1.6, lin(c, 0, -19, 0, -15, '#dfe6ec', '#66727f')); line(c, [[-12, -8], [12, -8]], '#56616d', 1.8);
  for (let i = -1; i <= 1; i++) circle(c, i * 7, -8, 1.3, sin(t * 6 + i) > 0 ? '#59ffd2' : '#13463c');
}

export function turret(c, e, t, col) {
  // e.A = world aim, e.Ang = mounting angle
  fill(c, 'M-17 10 L-12 1 L12 1 L17 10Z', lin(c, -15, 0, 15, 0, '#9aa6b3', '#58636f', '#222930')); stroke(c, 'M-17 10 L-12 1 L12 1 L17 10', '#0d1116', 1);
  for (const x of [-11, 11]) circle(c, x, 6.4, 1.6, '#1a2026');
  for (let i = -2; i <= 2; i++) line(c, [[i * 4 - 1, 8.4], [i * 4 + 1, 3.4]], i % 2 ? '#ffcf4a' : '#1a1a1a', 1.5);
  at(c, 0, -2, e.a - e.ang + PI / 2, 1, () => { // barrel(s)
    const kick = e.t > 0 && e.t < 0.1 ? 2 : 0;
    for (const x of e.b ? [-4.4, 0, 4.4] : [-2.2, 2.2]) {
      rrect(c, x - 1.5, -19 + kick, 3, 16, 1, lin(c, x - 1.5, 0, x + 1.5, 0, '#e2e8ee', '#75818d', '#2b323a')); rrect(c, x - 2, -20.5 + kick, 4, 3, 0.8, '#262d35');
    }
  });
  circle(c, 0, -2, 9.6, rad(c, -3, -5, 1, 11, '#ffffff', shade(col, 0.2), shade(col, -0.35), shade(col, -0.75))); ring(c, 0, -2, 9.6, '#0d1116', 1);
  at(c, 0, -2, e.a - e.ang + PI / 2, 1, () => { ell(c, 0, -3, 4.6, 3, '#10151a'); ell(c, 0, -3.2, 3, 1.8, '#ff4a3a'); circle(c, -1, -3.7, 0.7, '#fff'); });
  glow(c, 0, -4, 13, '#ff4a3a', 0.45 + 0.25 * sin(t * 6 + e.id));
}

export function silo(c, e, t) {
  fill(c, 'M-18 12 L-15 -8 L15 -8 L18 12Z', lin(c, -16, 0, 16, 0, '#a4afbb', '#616c78', '#252c34')); stroke(c, 'M-18 12 L-15 -8 L15 -8 L18 12', '#0d1116', 1);
  rrect(c, -9, -10, 18, 5, 1.5, '#1a2027'); const o = clamp(1 - e.t, 0, 1) * 6;
  rrect(c, -9 - o, -12, 9, 4, 1, '#ffcf4a'); rrect(c, o, -12, 9, 4, 1, '#ffcf4a'); line(c, [[-6 - o, -9], [-4 - o, -11.5]], '#111', 1.4); line(c, [[4 + o, -9], [6 + o, -11.5]], '#111', 1.4);
  if (o > 3) { fill(c, 'M0 -16 L3 -10 H-3Z', '#ff5a3a'); glow(c, 0, -12, 14, '#ff8a3a', 0.6); }
  fill(c, 'M0 -3 L6 7 H-6Z', '#ff5a3a'); fill(c, 'M0 0 L3 5.6 H-3Z', '#1a0a08');
}

export function fuel(c, t, id) {
  const l = 0.5 + 0.5 * sin(t * 2 + id);
  line(c, [[-9, 13], [-7, 6]], '#69747f', 2); line(c, [[9, 13], [7, 6]], '#69747f', 2);
  rrect(c, -10, -12, 20, 21, 6, lin(c, -10, 0, 10, 0, '#ffd27a', '#ff9a2a', [0.7, '#b85a0c'], [1, '#5b2804']));
  rrect(c, -10.6, -7, 21.2, 2.6, 1, '#3a2008'); rrect(c, -10.6, 3, 21.2, 2.6, 1, '#3a2008'); rrect(c, -4, -15, 8, 4, 1.4, '#cfd8e0');
  rrect(c, -6, -3.6, 12, 6, 1.4, '#fff3dc'); fill(c, 'M1 -3.2 L-2.6 0 H-0.2 L-1 2.2 L2.8 -1 H0.4Z', '#d8380a');
  line(c, [[-7, -10], [-7, 7]], 'rgba(255,255,255,.6)', 1.6); rrect(c, -10, -12, 20, 21, 6); c.strokeStyle = '#2a1405'; c.lineWidth = 0.9; c.stroke();
  glow(c, 0, -1, 24, '#ffa53a', 0.2 + 0.2 * l);
}

export function reactor(c, e, t) {
  const bad = e.state === 1, col = bad ? '#ff4a2a' : '#7fffb0', p = 0.6 + 0.4 * sin(t * (bad ? 16 : 3));
  rrect(c, -44, 20, 88, 13, 3, lin(c, 0, 20, 0, 33, '#7c8895', '#2f3740')); for (let i = -5; i < 6; i++) line(c, [[i * 8 - 2, 32], [i * 8 + 3, 21]], i % 2 ? '#ffcf4a' : '#171a1d', 3.4);
  fill(c, 'M-34 20 C-34 -14 -20 -33 0 -33 C20 -33 34 -14 34 20Z', lin(c, -34, 0, 34, 0, '#f0f4f7', '#a3afbb', [0.65, '#5a6672'], [1, '#20272e']));
  stroke(c, 'M-34 20 C-34 -14 -20 -33 0 -33 C20 -33 34 -14 34 20', '#0d1116', 1.4); stroke(c, 'M-20 20 C-20 -10 -12 -31 0 -33 M20 20 C20 -10 12 -31 0 -33', 'rgba(20,28,36,.5)', 1);
  circle(c, 0, 0, 14, '#12181e'); circle(c, 0, 0, 12, rad(c, 0, 0, 1, 12, '#ffffff', col, shade(col, -0.75))); ring(c, 0, 0, 14, '#c8d2db', 1.6);
  at(c, 0, 0, t * (bad ? 4 : 0.8), 1, () => { for (let i = 0; i < 3; i++) at(c, 0, 0, i * TAU / 3, 1, () => fill(c, 'M0 -3 L3.6 -11 A11.6 11.6 0 0 0 -3.6 -11Z', 'rgba(10,16,20,.75)')); });
  for (const d of [-1, 1]) { line(c, [[d * 30, 10], [d * 42, 10], [d * 42, 20]], '#39434d', 5); line(c, [[d * 30, 9], [d * 41, 9]], '#aab6c1', 1.4); }
  glow(c, 0, 0, 74, col, 0.55 * p); if (bad) stroke(c, 'M-24 -12 L-14 -16 L-18 -4 M18 -20 L22 -8 L14 6 M-6 -30 L2 -22', '#0a0c0e', 2);
}

export function switchbox(c, e, t) {
  const on = e.state === 1;
  rrect(c, -10, -2, 20, 11, 2.4, lin(c, 0, -2, 0, 9, '#c7d0d9', '#55606b')); rrect(c, -10, -2, 20, 11, 2.4); c.strokeStyle = '#0d1116'; c.lineWidth = 0.9; c.stroke();
  circle(c, 0, -5, 8, rad(c, -2, -7, 1, 9, '#fff', on ? '#6dff8a' : '#ff5a4a', on ? '#0c5a24' : '#6a0f0a')); ring(c, 0, -5, 8, '#1a2027', 1.6);
  if (!on) { ring(c, 0, -5, 12 + 4 * ((t * 1.4) % 1), rgba('#ffcf4a', 0.9 - 0.9 * ((t * 1.4) % 1)), 1.4); }
  glow(c, 0, -5, 24, on ? '#6dff8a' : '#ff5a4a', 0.5 + 0.3 * sin(t * 5));
}

export function drone(c, e, t) {
  const sp = t * 30 + e.id;
  for (const d of [-1, 1]) {
    line(c, [[d * 6, -3], [d * 15, -8]], '#7f8b98', 2.2); ell(c, d * 15, -10, 9 * abs(cos(sp)) + 2, 1.4, 'rgba(220,235,250,.7)'); circle(c, d * 15, -9, 2, '#2b323a');
    line(c, [[d * 7, 5], [d * 11, 11], [d * 7, 14]], '#5d6874', 1.8);
  }
  circle(c, 0, 0, 10.5, rad(c, -3, -4, 1, 12, '#fff', '#c39bff', '#5f38a8', '#1e0f3c')); ring(c, 0, 0, 10.5, '#120a22', 1); stroke(c, 'M-10 2 Q0 7 10 2', '#120a22', 1);
  const lx = clamp(e.vx * 0.05, -3, 3), ly = clamp(e.vy * 0.05, -2, 2);
  circle(c, lx, -1 + ly, 5.4, '#0b0714'); circle(c, lx, -1 + ly, 3.8, rad(c, lx, -1 + ly, 0.4, 4, '#fff', '#ffd84a', '#c2310a')); circle(c, lx - 1.2, -2.2 + ly, 0.9, '#fff');
  glow(c, lx, ly, 22, '#ffb43a', 0.45);
}

export function mine(c, e, t) {
  const p = sin(t * 5 + e.id) > 0.5;
  at(c, 0, 0, t * 0.4 + e.id, 1, () => {
    for (let i = 0; i < 8; i++) at(c, 0, 0, i * PI / 4, 1, () => { fill(c, 'M-2 -9 L-1.2 -15 L1.2 -15 L2 -9Z', '#7b8793'); circle(c, 0, -15.4, 1.6, p ? '#ff6a5a' : '#5a1a14'); });
    circle(c, 0, 0, 10.4, rad(c, -3, -4, 1, 12, '#cfd7de', '#6a7581', '#2c343c', '#0c1014')); ring(c, 0, 0, 10.4, '#0a0d10', 0.9);
    line(c, [[-10, 0], [10, 0]], '#1c2229', 1.4); line(c, [[0, -10], [0, 10]], '#1c2229', 1.4);
  });
  circle(c, 0, 0, 3.4, p ? '#ff4a3a' : '#7a1410'); if (p) glow(c, 0, 0, 26, '#ff4a3a', 0.7);
}

export function laser(c, e, t) { // beam is drawn by the renderer in e.n direction
  rrect(c, -10, -4, 20, 10, 2, lin(c, 0, -4, 0, 6, '#c7d0d9', '#4b5661')); rrect(c, -5, -9, 10, 7, 1.6, '#20272e'); circle(c, 0, -8, 3, e.state ? '#ff5aa8' : '#5a1838');
  if (e.state === 2) glow(c, 0, -9, 20, '#ff5aa8', 0.6 + 0.4 * sin(t * 40));
}
export function beam(c, e, t) {
  const l = e.a, w = 1 + 0.4 * sin(t * 50);
  if (e.state === 1) {
    c.save(); c.globalCompositeOperation = 'lighter';
    line(c, [[0, -8], [0, -l]], 'rgba(255,60,150,.25)', 13 * w); line(c, [[0, -8], [0, -l]], 'rgba(255,90,170,.7)', 5 * w); line(c, [[0, -8], [0, -l]], '#fff0f8', 1.8);
    c.restore(); glow(c, 0, -l, 26, '#ff5aa8', 0.9); glow(c, 0, -9, 26, '#ff5aa8', 0.9);
  } else { c.setLineDash([3, 7]); line(c, [[0, -8], [0, -l]], `rgba(255,90,170,${e.state === 2 ? 0.7 : 0.22})`, 1); c.setLineDash([]); }
}

export function magnet(c, e, t) {
  const rep = e.a < 0, col = rep ? '#4aa8ff' : '#ff4a4a', dir = rep ? 1 : -1;
  for (let i = 0; i < 4; i++) { const q = ((t * 0.7 * -dir + i / 4) % 1 + 1) % 1; ring(c, 0, -8, 16 + q * 70, rgba(col, 0.5 * (1 - q)), 1.6, PI * 1.15, PI * 1.85); }
  rrect(c, -13, 4, 26, 7, 2, lin(c, 0, 4, 0, 11, '#8e9aa6', '#333c45'));
  c.lineCap = 'butt';
  const g = lin(c, -15, 0, 15, 0, shade(col, 0.35), col, shade(col, -0.5));
  c.strokeStyle = '#0d1116'; c.lineWidth = 9.6; c.beginPath(); c.moveTo(-10, -14); c.lineTo(-10, -4); c.arc(0, -4, 10, PI, 0, true); c.lineTo(10, -14); c.stroke();
  c.strokeStyle = g; c.lineWidth = 7.8; c.stroke(); c.lineCap = 'round';
  for (const d of [-1, 1]) { rrect(c, d * 10 - 4, -18, 8, 6, 1, lin(c, d * 10 - 4, 0, d * 10 + 4, 0, '#ffffff', '#a8b3be')); }
  if (sin(t * 23 + e.id) > 0.2) { const r = rng(1 + floorT(t * 12)); stroke(c, new Path2D(`M-10 -18 L${-4 + r() * 3} ${-20 - r() * 6} L${2 + r() * 3} ${-17 - r() * 6} L10 -18`), '#eaf6ff', 1.1); glow(c, 0, -18, 22, col, 0.7); }
}
const floorT = (x) => Math.floor(x);

export function icicle(c, e, t) {
  const sh = e.state === 1 ? sin(t * 70) * 1.3 : 0;
  at(c, sh, 0, 0, 1, () => {
    fill(c, 'M-10 -20 C-8 -6 -4 4 0 18 C4 6 8 -4 10 -20Z', lin(c, -9, 0, 9, 0, '#ffffff', '#bfeaff', '#5fb2e6', '#2a6ea8')); fill(c, 'M-5 -20 C-4 -10 -2 -2 -0.6 8 C-1 -4 -1 -12 0 -20Z', 'rgba(255,255,255,.75)');
    stroke(c, 'M-10 -20 C-8 -6 -4 4 0 18 C4 6 8 -4 10 -20', '#e9fbff', 0.8);
  });
  glow(c, 0, 4, 20, '#8fdcff', 0.3);
}

export function hole(c, e, t) {
  c.save();
  for (let i = 5; i > 0; i--) { c.globalAlpha = 0.11; at(c, 0, 0, t * (0.5 + i * 0.12), [1, 0.92], () => { circle(c, 0, 0, 26 + i * 15, rad(c, 0, 0, 20, 26 + i * 15, 'rgba(255,170,60,.9)', 'rgba(255,60,160,.35)', 'rgba(80,40,255,0)')); }); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996 + t * (2.6 - (i % 9) * 0.16), r = 27 + ((i * 7) % 50), q = 0.25 + (i % 5) * 0.09;
    c.strokeStyle = i % 3 ? `rgba(255,${150 + (i * 13) % 90},80,${0.75 - r / 130})` : `rgba(255,120,220,${0.7 - r / 130})`; c.lineWidth = 2.4 - r / 45;
    c.beginPath(); c.ellipse(0, 0, r, r * 0.9, 0, a, a + q); c.stroke();
  }
  c.restore();
  circle(c, 0, 0, 25, rad(c, 0, 0, 16, 25, '#000000', '#000000', [0.9, '#1a0510'], [1, 'rgba(255,190,110,.9)'])); ring(c, 0, 0, 24.6, '#fff1d0', 1.4); glow(c, 0, 0, 120, '#ff7a3a', 0.3);
  circle(c, 0, 0, 22, '#000');
}

export function lamp(c, e, t) {
  line(c, [[0, 8], [0, 1]], '#55606b', 2.4); rrect(c, -6, -1, 12, 4, 1, '#8b98a4'); fill(c, 'M-4.6 -1 C-5 -9 5 -9 4.6 -1Z', rad(c, 0, -3, 0.5, 7, '#ffffff', '#ffe08a', '#d9902a')); glow(c, 0, -4, 40, '#ffd27a', 0.6 + 0.08 * sin(t * 9 + e.id));
}

export function gem(c, e, t) {
  const s = abs(cos(t * 1.8 + e.id)), col = ['#ff5ad0', '#5ad8ff', '#ffe05a', '#8aff6a'][e.id % 4];
  at(c, 0, sin(t * 2 + e.id) * 2, 0, [0.35 + 0.65 * s, 1], () => {
    fill(c, 'M0 -11 L8 -3 L0 11 L-8 -3Z', lin(c, -8, -8, 8, 8, '#ffffff', shade(col, 0.2), shade(col, -0.45))); fill(c, 'M0 -11 L3 -3 L0 11 L-3 -3Z', rgba('#ffffff', 0.45)); line(c, [[-8, -3], [8, -3]], 'rgba(255,255,255,.8)', 0.7); stroke(c, 'M0 -11 L8 -3 L0 11 L-8 -3Z', shade(col, -0.6), 0.7);
  });
  glow(c, 0, 0, 24, col, 0.55);
}

export function fanUnit(c, w, h, fx, fy, t, col) { // the drifting streaks of a wind zone
  const l = hypot(fx, fy) || 1, ux = fx / l, uy = fy / l, L = abs(ux) * w * 2 + abs(uy) * h * 2, S = abs(uy) * w + abs(ux) * h;
  c.strokeStyle = col; c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const p = ((t * (0.35 + (i % 5) * 0.07) * (l / 60) + i * 0.381) % 1), o = ((i * 0.618) % 1) * 2 - 1, d = (p - 0.5) * L, wob = sin(p * 9 + i) * 6;
    c.globalAlpha = sin(p * PI) * 0.5; c.lineWidth = 1 + (i % 3) * 0.6; c.beginPath();
    const x = ux * d - uy * (o * S + wob), y = uy * d + ux * (o * S + wob); c.moveTo(x, y); c.lineTo(x + ux * (18 + (i % 4) * 9), y + uy * (18 + (i % 4) * 9)); c.stroke();
  }
  c.globalAlpha = 1;
}

/** Doors: half sizes w,h; kind 6 gate, 7 bulkhead, 8 trap; hp left. */
export function door(c, w, h, kind, hp, hpMax, flash, t) {
  const col = kind === 6 ? '#4aa8ff' : kind === 7 ? '#ff9a3a' : '#ff4a5a', v = h >= w;
  c.save(); c.beginPath(); c.rect(-w, -h, w * 2, h * 2); c.clip();
  c.fillStyle = v ? lin(c, -w, 0, w, 0, '#e3e9ef', '#8f9ba8', '#3a444e') : lin(c, 0, -h, 0, h, '#e3e9ef', '#8f9ba8', '#3a444e'); c.fillRect(-w, -h, w * 2, h * 2);
  const n = max(w, h);
  for (let i = -n; i < n; i += 26) {
    if (v) { c.fillStyle = 'rgba(10,14,18,.5)'; c.fillRect(-w, i, w * 2, 1.6); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-w, i + 1.6, w * 2, 0.8); fill(c, new Path2D(`M${-w * 0.5} ${i + 8} L${w * 0.5} ${i + 14} L${-w * 0.5} ${i + 20}Z`), col); } else { c.fillStyle = 'rgba(10,14,18,.5)'; c.fillRect(i, -h, 1.6, h * 2); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(i + 1.6, -h, 0.8, h * 2); fill(c, new Path2D(`M${i + 8} ${-h * 0.5} L${i + 14} ${h * 0.5} L${i + 20} ${-h * 0.5}Z`), col); }
    circle(c, v ? -w + 3 : i + 4, v ? i + 5 : -h + 3, 1.2, '#1d242b'); circle(c, v ? w - 3 : i + 4, v ? i + 5 : h - 3, 1.2, '#1d242b');
  }
  if (kind !== 6 && hp < hpMax) stroke(c, new Path2D(v ? `M${-w} -30 L2 -18 L-4 -4 L6 8 L${-2} 26 L${w} 38` : 'M-30 -9 L-18 2 L-4 -4 L8 6 L26 -2 L38 9'), '#0a0d10', 2.6);
  if (kind === 7) for (const q of [-0.45, 0.4]) stroke(c, new Path2D(v ? `M${-w * 0.8} ${h * q} l8 7 l-3 9 l9 6` : `M${w * q} ${-h * 0.8} l7 8 l9 -3 l6 9`), 'rgba(10,13,16,.75)', 1.2);
  if (flash > 0) { c.fillStyle = `rgba(255,255,255,${flash * 2.5})`; c.fillRect(-w, -h, w * 2, h * 2); }
  c.restore(); c.strokeStyle = '#0a0d10'; c.lineWidth = 1.6; c.strokeRect(-w, -h, w * 2, h * 2);
  if (kind === 8 && sin(t * 8) > 0) glow(c, 0, 0, 46, col, 0.35);
}

export function missile(c, t) { // points along +x
  flameX(c, -8, t);
  fill(c, 'M10 0 C7 -3.4 3 -3.6 -8 -3 L-8 3 C3 3.6 7 3.4 10 0Z', lin(c, 0, -3, 0, 3, '#ffffff', '#aab5c0', '#4c5763')); fill(c, 'M10 0 C8 -2.4 6 -3 4 -3.2 L4 3.2 C6 3 8 2.4 10 0Z', '#ff5a3a');
  fill(c, 'M-8 -3 L-12 -6 L-10 0 L-12 6 L-8 3Z', '#d8380a');
}
function flameX(c, x, t) { glow(c, x - 5, 0, 16, '#ff9a3a', 0.8); fill(c, new Path2D(`M${x} -2 L${x - 9 - 3 * sin(t * 50)} 0 L${x} 2Z`), '#ffe08a'); }
