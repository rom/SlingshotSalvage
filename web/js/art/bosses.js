// The eight moon bosses. Each is drawn around (0,0) in world units, facing
// the player, with armour that visibly comes off: hp/hpMax drives the damage.
// o: { t, hp, hpMax, state (0 closed, 1 open, 2 hurt, 3 dying), n:{x,y}, ang, a, rage, look }
import { fill, stroke, lin, rad, circle, ring, ell, line, rrect, at, glow, rgba, shade, mix, lerp, clamp, sin, cos, abs, max, min, PI, TAU, rng, floor, atan2 } from './util.js';

export const BOSSES = [null, 'clamps', 'gale', 'dredger', 'widow', 'magnus', 'wyrm', 'lantern', 'engine'];

export function boss(c, moon, o) {
  c.save(); c.lineCap = c.lineJoin = 'round';
  if (o.state === 2) c.translate(sin(o.t * 70) * 3, cos(o.t * 83) * 3);
  if (o.state === 3) { c.translate(sin(o.t * 50) * 4, 0); c.rotate(sin(o.t * 9) * 0.12); }
  [null, clamps, gale, dredger, widow, magnus, wyrm, lantern, engine][moon](c, o);
  const lost = o.hpMax - o.hp;
  if (lost > 0 && moon !== 6) smoke(c, o.t, lost);
  c.restore();
}
function smoke(c, t, n) {
  for (let i = 0; i < n * 4; i++) { const p = (t * 0.6 + i * 0.27) % 1; circle(c, sin(i * 5.1) * 30 + p * 12, -20 - p * 70, 5 + p * 13, `rgba(40,38,44,${0.4 * (1 - p)})`); }
  for (let i = 0; i < n * 2; i++) { const p = (t * 1.7 + i * 0.41) % 1; glow(c, sin(i * 3.7) * 34, -14 + cos(i * 2.2) * 20, 16 * (1 - p), '#ff7a2a', 1 - p); }
}
function eyeball(c, x, y, r, col, lx, ly, blink = 1, slit = 0) {
  circle(c, x, y, r * 1.18, '#0b0b10'); c.save(); c.beginPath(); c.ellipse(x, y, r, max(0.5, r * blink), 0, 0, TAU); c.clip();
  circle(c, x, y, r, rad(c, x - r * 0.3, y - r * 0.3, r * 0.1, r * 1.1, '#ffffff', shade(col, 0.5), col, shade(col, -0.6)));
  if (slit) ell(c, x + lx * r * 0.35, y + ly * r * 0.35, r * 0.2, r * 0.72, '#050507'); else circle(c, x + lx * r * 0.4, y + ly * r * 0.4, r * 0.42, '#050507');
  circle(c, x + lx * r * 0.3 - r * 0.25, y + ly * r * 0.3 - r * 0.28, r * 0.17, '#fff'); c.restore(); glow(c, x, y, r * 2.6, col, 0.4);
}
const blinkB = (t, s = 0) => { const k = (t + s) % 3.1; return k < 0.14 ? abs(k - 0.07) / 0.07 : 1; };

// 1. Old Clamps ------------------------------------------------------------------
function clamps(c, o) {
  const { t } = o, w = o.a * 3, lk = o.look;
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { // legs
    const p = w + i * 1.6 + (d > 0 ? 1 : 0), lift = max(0, sin(p)) * 9, x0 = d * (22 + i * 9), x1 = d * (48 + i * 13), x2 = d * (52 + i * 16) + cos(p) * 7;
    line(c, [[x0, 12], [x1, -8 - lift], [x2, 47 - lift]], '#1d1410', 9); line(c, [[x0, 12], [x1, -8 - lift]], i % 2 ? '#c4572a' : '#d8703a', 6.4); line(c, [[x1, -8 - lift], [x2, 47 - lift]], '#a03f1c', 4.6); line(c, [[x0, 10], [x1, -10 - lift]], '#ffb07a', 1.4); circle(c, x1, -8 - lift, 4.6, '#6f7b87'); circle(c, x1 - 1, -9 - lift, 1.8, '#e8eef3');
  }
  const shell = 'M-56 14 C-60 -28 -34 -50 0 -50 C34 -50 60 -28 56 14 C40 30 -40 30 -56 14Z';
  fill(c, shell, lin(c, -50, -50, 50, 26, '#ffa565', '#e0662c', [0.6, '#9c3615'], [1, '#431205'])); c.save(); c.clip(new Path2D(shell));
  for (let i = 0; i < 4; i++) { // excavator plates come off one by one
    const x = -39 + i * 26; if (i >= o.hp + 1) { fill(c, `M${x - 12} -60 h24 v52 h-24Z`, '#1d0b06'); for (let j = 0; j < 4; j++) circle(c, x - 8 + j * 5, -32 + (j % 2) * 12, 3, '#ff8a3a'); } else { fill(c, `M${x - 12} -60 h24 v50 q-12 8 -24 0Z`, lin(c, x - 12, 0, x + 12, 0, '#ffe08a', '#ffb52a', '#a8690c')); stroke(c, `M${x - 12} -60 v50 q12 8 24 0 v-50`, '#2a1604', 1.6); for (const y of [-34, -18]) { circle(c, x - 8, y, 1.8, '#3a2408'); circle(c, x + 8, y, 1.8, '#3a2408'); } }
  }
  fill(c, 'M-60 -4 H60 V6 H-60Z', '#201208'); for (let i = -6; i < 7; i++) fill(c, `M${i * 11} -4 h6 l-5 10 h-6Z`, '#ffcf4a'); c.restore();
  stroke(c, shell, '#1d0a04', 2.4); stroke(c, 'M-50 -6 C-48 -32 -26 -46 0 -46', 'rgba(255,255,255,.4)', 2.4);
  for (let i = 0; i < 6; i++) { circle(c, -38 + i * 15, 18, 4.4, '#ffd9b0'); circle(c, -38 + i * 15, 18, 2, '#6d2a10'); }
  // eye stalks
  for (const d of [-1, 1]) { const q = sin(t * 2 + d) * 2; line(c, [[d * 14, -44], [d * 19 + q, -66]], '#5b1f0c', 7); line(c, [[d * 14, -44], [d * 19 + q, -66]], '#e0662c', 4.4); eyeball(c, d * 19 + q, -70, 9, '#ffe04a', lk.x, lk.y, blinkB(t, d)); line(c, [[d * 19 + q - 9, -80 + d * 2.5], [d * 19 + q + 9, -80 - d * 2.5]], '#5b1f0c', 4); }
  stroke(c, `M-14 24 Q0 ${30 + 3 * sin(t * 8)} 14 24`, '#2a0c04', 3); for (let i = -2; i <= 2; i++) fill(c, `M${i * 5 - 2} 25 l2 6 l2 -6Z`, '#fff');
  // hydraulic claws
  for (const d of [-1, 1]) {
    const a = sin(t * 1.7 + d) * 0.2, op = 0.25 + 0.3 * abs(sin(t * 3.4 + d));
    line(c, [[d * 44, -8], [d * 70, -30]], '#2a333c', 13); line(c, [[d * 44, -8], [d * 70, -30]], '#a5b1bd', 7); line(c, [[d * 46, -11], [d * 66, -28]], '#fff', 1.6);
    at(c, d * 74, -36, d * (0.5 + a), [d, 1], () => {
      circle(c, 0, 0, 10, '#4b555f'); circle(c, 0, 0, 5, '#cfd8e0');
      at(c, 0, 0, -op, 1, () => { fill(c, 'M-8 -6 C-24 -26 -14 -52 6 -56 C-4 -44 0 -32 6 -10Z', lin(c, -18, -40, 6, -20, '#ffc08a', '#d8602a', '#6d210a')); stroke(c, 'M-8 -6 C-24 -26 -14 -52 6 -56 C-4 -44 0 -32 6 -10', '#1d0a04', 1.8); });
      at(c, 0, 0, op, 1, () => { fill(c, 'M6 -6 C24 -20 26 -42 12 -52 C14 -38 8 -28 0 -12Z', lin(c, 6, -40, 24, -20, '#e87a3e', '#a03f1c', '#4a1405')); stroke(c, 'M6 -6 C24 -20 26 -42 12 -52 C14 -38 8 -28 0 -12', '#1d0a04', 1.8); });
    });
  }
}

// 2. Madame Gale -------------------------------------------------------------------
function gale(c, o) {
  const { t } = o, f = sin(t * 9), lk = o.look, lost = o.hpMax - o.hp;
  for (const d of [-1, 1]) at(c, d * 8, -8, 0, [d * (0.62 + 0.38 * abs(f)), 1], () => {
    const up = 'M0 0 C20 -58 72 -78 100 -60 C106 -34 90 -10 62 2 C40 10 14 8 0 4Z', lo = 'M0 6 C24 8 58 12 70 34 C70 60 44 70 28 54 C14 40 6 24 0 10Z';
    for (const [p, c1, c2, c3] of [[lo, '#ffe9a8', '#f2a33a', '#7a2f5a'], [up, '#d6fff6', '#37c2b4', '#224a8a']]) {
      fill(c, p, rad(c, 10, 0, 4, 105, c1, c2, c3)); c.save(); c.clip(new Path2D(p));
      for (let i = 0; i < 9; i++) stroke(c, `M0 0 Q${30 + i * 6} ${-60 + i * 14} ${108 - i * 3} ${-80 + i * 19}`, 'rgba(10,20,50,.45)', 1.2);
      if (p === up) { eyeball(c, 66, -36, 13, '#ff5a8a', 0, 0); ring(c, 66, -36, 19, '#ffe08a', 3); for (let i = 0; i < 7; i++) circle(c, 88 + sin(i) * 6, -62 + i * 9, 3, '#fff', 0.8); } else { circle(c, 46, 40, 9, '#ff7a4a'); circle(c, 46, 40, 4.5, '#fff0c0'); }
      if (lost > 0) { c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < lost * 2; i++) ell(c, 40 + (i * 23) % 50, -20 + (i * 31) % 60 - (p === up ? 30 : 0), 5 + i, 7, '#000'); c.globalCompositeOperation = 'source-over'; }
      c.restore(); stroke(c, p, '#101a38', 2);
    }
  });
  for (let i = 5; i >= 0; i--) ell(c, sin(t * 3 + i * 0.5) * i * 0.6, 8 + i * 9, 13 - i * 1.3, 8, i % 2 ? '#3a2358' : lin(c, -12, 0, 12, 0, '#ffd9f0', '#a25ac0', '#3a1a52'));
  for (let i = 0; i < 18; i++) { const a = PI * 0.95 + i / 17 * PI * 1.1; line(c, [[cos(a) * 11, -8 + sin(a) * 9], [cos(a) * 20, -7 + sin(a) * 17 + sin(t * 4 + i)]], i % 2 ? '#fff' : '#e6d2ff', 4); }
  circle(c, 0, -22, 17, rad(c, -5, -28, 2, 20, '#ffffff', '#e4c8ff', '#8a55b8', '#341450')); ring(c, 0, -22, 17, '#1a0a2c', 1.6);
  for (const d of [-1, 1]) { eyeball(c, d * 8, -24, 7.6, '#ff3a6a', lk.x, lk.y, blinkB(t)); const s = sin(t * 5 + d) * 4; stroke(c, `M${d * 5} -37 C${d * 10} -56 ${d * 26 + s} -62 ${d * 34 + s} -52`, '#1a0a2c', 3); for (let i = 1; i < 7; i++) { const x = d * (6 + i * 4.4) + s * i / 7, y = -40 - sin(i / 7 * PI) * 20; line(c, [[x, y], [x + d * 2, y - 7]], '#d9b8ff', 1.6); } }
  stroke(c, 'M-5 -12 Q0 -8 5 -12', '#1a0a2c', 2); fill(c, 'M-9 -38 L-6 -50 L-2 -41 L0 -54 L3 -41 L7 -50 L9 -38 Q0 -33 -9 -38Z', lin(c, 0, -54, 0, -36, '#fff6c0', '#ffcf4a', '#a8690c')); circle(c, 0, -43, 2.2, '#ff3a6a');
  glow(c, 0, 0, 110, '#6affea', 0.18);
}

// 3. The Dredger --------------------------------------------------------------------
function dredger(c, o) {
  const { t } = o, lk = o.look, lost = o.hpMax - o.hp;
  for (let i = 0; i < 8; i++) { // tentacles with suckers
    const d = i < 4 ? -1 : 1, k = i % 4, pts = []; for (let j = 0; j <= 14; j++) { const q = j / 14; pts.push([d * (14 + k * 10 + q * (34 + k * 9) + sin(t * 2.4 + k + q * 5) * 13 * q), 22 + q * (54 - k * 15) + cos(t * 1.9 + k * 1.3 + q * 4) * 15 * q - k * 6 * q]); }
    for (let j = 0; j < 14; j++) line(c, [pts[j], pts[j + 1]], '#0d1c28', 17 - j); for (let j = 0; j < 14; j++) line(c, [pts[j], pts[j + 1]], mix('#ff6a8a', '#7a1f5a', j / 14), 13.6 - j * 0.92);
    for (let j = 1; j < 13; j += 2) circle(c, pts[j][0] - d * 2, pts[j][1] + 2, 3 - j * 0.16, '#ffd6dc');
  }
  const head = 'M-46 26 C-60 -6 -52 -58 0 -60 C52 -58 60 -6 46 26 C30 42 -30 42 -46 26Z';
  fill(c, head, rad(c, -16, -34, 4, 92, '#ffc2cc', '#f0566e', [0.6, '#98224c'], [1, '#380a2c'])); c.save(); c.clip(new Path2D(head)); const r = rng(5);
  for (let i = 0; i < 24; i++) { const x = (r() - 0.5) * 100, y = -58 + r() * 60, q = 2 + r() * 6; circle(c, x, y, q, 'rgba(120,20,70,.35)'); circle(c, x - q * 0.3, y - q * 0.3, q * 0.4, 'rgba(255,220,230,.5)'); } c.restore(); stroke(c, head, '#260620', 2.4);
  // iron diving helmet: plates and portholes
  const hel = 'M-50 -8 C-52 -52 -28 -70 0 -70 C28 -70 52 -52 50 -8 C30 -18 -30 -18 -50 -8Z';
  fill(c, hel, lin(c, -46, -60, 46, -10, '#fff0bf', '#d9a43a', [0.6, '#8a5a14'], [1, '#3b2205'])); stroke(c, hel, '#1f1202', 2.2); stroke(c, 'M-22 -14 C-24 -44 -14 -66 0 -70 M22 -14 C24 -44 14 -66 0 -70', 'rgba(40,22,2,.65)', 2);
  for (let i = 0; i < 9; i++) { const a = PI + 0.2 + i * 0.34; circle(c, cos(a) * 45, -14 + sin(a) * 45, 2.4, '#4a2c06'); circle(c, cos(a) * 45 - 0.7, -14.7 + sin(a) * 45, 1, '#fff'); }
  if (lost > 0) stroke(c, 'M-34 -50 l12 10 l-6 12 l10 6', '#120900', 3); if (lost > 1) { fill(c, 'M14 -66 L40 -48 L34 -26 L18 -34Z', '#260620'); stroke(c, 'M14 -66 L40 -48 L34 -26 L18 -34Z', '#120900', 2); }
  circle(c, 0, -44, 9, '#1f1202'); circle(c, 0, -44, 7, rad(c, -2, -46, 1, 8, '#fff', '#7fe9ff', '#12506a'));
  for (const d of [-1, 1]) { eyeball(c, d * 22, 2, 13.5, '#ffd23a', lk.x, lk.y, blinkB(t, d * 0.1) * (o.state === 0 ? 0.5 : 1), 0); stroke(c, `M${d * 36} -14 Q${d * 22} ${-14} ${d * 8} -5`, '#260620', 5); }
  fill(c, 'M-11 20 Q0 12 11 20 Q6 34 0 36 Q-6 34 -11 20Z', lin(c, 0, 16, 0, 36, '#4b4336', '#15120d')); stroke(c, 'M-11 20 Q0 26 11 20', '#c9b98f', 1.6);
  for (let i = 0; i < 9; i++) { const p = (t * 0.5 + i * 0.137) % 1; ring(c, sin(i * 9) * 46, 30 - p * 90, 2 + (i % 3) * 1.6, `rgba(200,240,255,${0.8 * (1 - p)})`, 1); }
}

// 4. The Ceiling Widow ----------------------------------------------------------------
function widow(c, o) {
  const { t } = o, lk = o.look, lost = o.hpMax - o.hp;
  line(c, [[0, -34], [0, -900]], 'rgba(220,235,255,.55)', 1.6); line(c, [[2, -34], [1, -900]], 'rgba(255,255,255,.25)', 0.8);
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = sin(t * 3.4 + i * 1.3 + d) * 5, x1 = d * (34 + i * 9), y1 = -40 + i * 13 + a, x2 = d * (56 + i * 6), y2 = -4 + i * 20 + a * 1.5;
    if (lost > i && d > 0 && i < 2) { line(c, [[d * 12, -8 + i * 5], [x1 * 0.7, y1 * 0.6]], '#8f3adf', 6); glow(c, x1 * 0.7, y1 * 0.6, 12, '#ff8a3a', 1); continue; }
    line(c, [[d * 12, -8 + i * 5], [x1, y1], [x2, y2]], '#12061f', 8); line(c, [[d * 12, -8 + i * 5], [x1, y1]], '#6a2aa8', 5); line(c, [[x1, y1], [x2, y2]], '#9a5ae0', 3.2); line(c, [[d * 12, -10 + i * 5], [x1, y1 - 2]], '#d9b0ff', 1.1); circle(c, x1, y1, 3.6, '#ff5ab0');
    for (let j = 1; j < 5; j++) { const q = j / 5, x = lerp(x1, x2, q), y = lerp(y1, y2, q); line(c, [[x, y], [x + d * 4, y - 2]], '#d9b0ff', 0.8); }
  }
  ell(c, 0, -22, 31, 28, rad(c, -9, -34, 2, 38, '#e6c2ff', '#8a3ad0', [0.6, '#3d1068'], [1, '#12041f'])); c.strokeStyle = '#0c0216'; c.lineWidth = 2; c.stroke();
  fill(c, 'M-9 -40 L9 -40 L2.6 -26 L9 -12 L-9 -12 L-2.6 -26Z', lin(c, 0, -40, 0, -12, '#ffd0dc', '#ff2a5a', '#8a0c2a')); glow(c, 0, -26, 34, '#ff2a5a', 0.5 + 0.2 * sin(t * 4));
  for (let i = 0; i < 14; i++) { const a = PI + i * PI / 13; line(c, [[cos(a) * 30, -22 + sin(a) * 27], [cos(a) * 36, -22 + sin(a) * 33]], 'rgba(217,176,255,.7)', 1.2); }
  ell(c, 0, 12, 22, 18, rad(c, -6, 5, 2, 25, '#c99af5', '#5a1f92', '#1a0630')); c.strokeStyle = '#0c0216'; c.stroke();
  for (const [x, y, r] of [[-8.5, 9, 6.4], [8.5, 9, 6.4], [-17, 6, 3.6], [17, 6, 3.6], [-5, 0, 2.6], [5, 0, 2.6], [-12.5, 0, 2.2], [12.5, 0, 2.2]]) eyeball(c, x, y, r, '#7dff5a', lk.x, lk.y, blinkB(t, x * 0.02));
  for (const d of [-1, 1]) { const b = sin(t * 6) * 2; fill(c, `M${d * 4} 23 C${d * 12} 24 ${d * 13} 34 ${d * (4 + b)} 41 C${d * 6} 34 ${d * 3} 30 ${d * 2} 26Z`, lin(c, 0, 23, 0, 41, '#ffffff', '#a88fd0')); circle(c, d * (4 + b), 43 + ((t * 20) % 16), 1.6, '#8aff5a', 1 - ((t * 20) % 16) / 16); }
  // little hat with a veil: she is a widow, after all
  ell(c, 0, -5, 17, 4, '#0a0510'); fill(c, 'M-10 -6 L-8 -20 L8 -20 L10 -6Z', lin(c, -10, 0, 10, 0, '#4a3a60', '#120a1c')); fill(c, 'M-10 -9 L10 -9 L10 -6 L-10 -6Z', '#ff2a5a');
}

// 5. Magnus Ferrox ------------------------------------------------------------------------
function magnus(c, o) {
  const { t } = o, pol = o.ang, col = pol > 0 ? '#ff4a3a' : pol < 0 ? '#3aa0ff' : '#ffcf4a', lk = o.look, lost = o.hpMax - o.hp;
  if (pol) for (let i = 0; i < 5; i++) { const q = ((pol > 0 ? 1 - (t * 0.8 + i / 5) % 1 : (t * 0.8 + i / 5) % 1)); ring(c, 0, 0, 50 + q * 130, rgba(col, 0.55 * (1 - q)), 2.6); }
  for (const d of [-1, 1]) { // arms of scrap ending in horseshoe magnets
    const s = sin(t * 1.6 + d) * 6, ax = d * 74, ay = 6 + s; line(c, [[d * 34, -14], [d * 62, -22 + s * 0.4], [ax, ay]], '#1a1512', 14); line(c, [[d * 34, -14], [d * 62, -22 + s * 0.4], [ax, ay]], '#8a7a6c', 9); for (let i = 0; i < 5; i++) circle(c, lerp(d * 40, ax, i / 5), lerp(-16, ay, i / 5), 5.4, i % 2 ? '#5b4d42' : '#b0a294');
    at(c, ax, ay + 6, -d * 0.3, 1, () => { c.lineCap = 'butt'; c.strokeStyle = '#140d0a'; c.lineWidth = 15; c.beginPath(); c.moveTo(-12, 24); c.lineTo(-12, 10); c.arc(0, 10, 12, PI, 0); c.lineTo(12, 24); c.stroke(); c.strokeStyle = lin(c, -16, 0, 16, 0, shade(col, 0.4), col, shade(col, -0.5)); c.lineWidth = 12; c.stroke(); for (const q of [-12, 12]) rrect(c, q - 6, 22, 12, 9, 1, '#f1f5f8'); c.lineCap = 'round'; });
  }
  const bd = 'M-40 -34 L-26 -50 L26 -50 L40 -34 L46 22 L28 48 L-28 48 L-46 22Z';
  fill(c, bd, lin(c, -44, -40, 44, 44, '#f0d2b4', '#b07a50', [0.6, '#6a4028'], [1, '#26130a'])); stroke(c, bd, '#160a05', 2.6); const r = rng(9);
  c.save(); c.clip(new Path2D(bd)); for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 90, y = (r() - 0.5) * 100; rrect(c, x, y, 8 + r() * 14, 6 + r() * 10, 1.6, ['#8d98a4', '#a3562a', '#6d7884', '#c98a4a', '#4b3a30'][i % 5]); c.strokeStyle = 'rgba(15,8,4,.6)'; c.lineWidth = 0.9; c.stroke(); circle(c, x + 2, y + 2, 1, '#1a0e08'); }
  if (lost) for (let i = 0; i < lost; i++) { circle(c, -24 + i * 24, 30 - (i % 2) * 8, 10, '#140805'); circle(c, -24 + i * 24, 30 - (i % 2) * 8, 6, '#ff7a2a'); } c.restore();
  // chest coil
  circle(c, 0, 14, 21, '#140d0a'); for (let i = 0; i < 6; i++) ring(c, 0, 14, 18 - i * 2.7, i % 2 ? '#8a3d12' : '#ffa05a', 2.4); const op = o.state === 1 ? 1 : 0; circle(c, 0, 14, 7, rad(c, 0, 14, 0.5, 7, '#fff', col, shade(col, -0.7))); glow(c, 0, 14, 50, col, op ? 0.9 : 0.35);
  if (!op) { for (const d of [-1, 1]) { rrect(c, d > 0 ? 1 : -20, -4, 19, 36, 3, lin(c, 0, -4, 0, 32, '#c7d0d9', '#59646f')); c.strokeStyle = '#160a05'; c.lineWidth = 1.4; c.stroke(); line(c, [[d * 6, 4], [d * 14, 26]], '#38424c', 2); } }
  // head
  at(c, 0, -56, sin(t * 1.3) * 0.05, 1, () => { rrect(c, -27, -26, 54, 36, 7, lin(c, -26, -24, 26, 10, '#eef2f5', '#93a0ac', '#38424c')); c.strokeStyle = '#160a05'; c.lineWidth = 2.2; c.stroke(); for (const d of [-1, 1]) { eyeball(c, d * 12, -9, 7.4, col, lk.x, lk.y, blinkB(t, d * 0.05)); line(c, [[d * 22, -22], [d * 4, -17]], '#160a05', 4.4); rrect(c, d * 30 - 4, -18, 8, 18, 2, '#6a4028'); } rrect(c, -16, 1, 32, 7, 2, '#160a05'); for (let i = -3; i <= 3; i++) rrect(c, i * 4.4 - 1.7, 1.6 + sin(t * 9 + i) * 0.6, 3.4, 5.4, 0.6, '#e8edf1'); fill(c, 'M-20 -26 L-14 -40 L-8 -28 L0 -44 L8 -28 L14 -40 L20 -26Z', lin(c, 0, -44, 0, -26, '#fff0b8', '#d99a2a')); });
}

// 6. The Frostwyrm --------------------------------------------------------------------------
/** segs: body positions relative to the head, nearest first. */
export function wyrmBody(c, segs, t) {
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], r = 27 - i * 2.1, a = s.a;
    at(c, s.x, s.y, a, 1, () => {
      for (const d of [-1, 1]) fill(c, new Path2D(`M${-r * 0.4} ${d * r * 0.7} L${-r * 0.9} ${d * (r * 1.7 + sin(t * 6 + i) * 3)} L${r * 0.4} ${d * r * 0.75}Z`), lin(c, 0, 0, 0, d * r * 1.6, '#3f9fe0', '#dff6ff'));
      ell(c, 0, 0, r * 1.08, r, lin(c, 0, -r, 0, r, '#ffffff', '#9fe0ff', [0.6, '#3a86cc'], [1, '#12305e'])); c.strokeStyle = '#0a1c38'; c.lineWidth = 2; c.stroke();
      stroke(c, new Path2D(`M${-r * 0.2} ${-r * 0.9} Q${r * 0.6} 0 ${-r * 0.2} ${r * 0.9}`), 'rgba(10,40,80,.55)', 2); stroke(c, new Path2D(`M${r * 0.3} ${-r * 0.8} Q${r * 0.95} 0 ${r * 0.3} ${r * 0.8}`), 'rgba(255,255,255,.5)', 1.6);
      fill(c, new Path2D(`M${-r * 0.5} ${-r * 0.75} L${-r * 0.1} ${-r * 1.55} L${r * 0.35} ${-r * 0.8}Z`), lin(c, 0, -r * 1.5, 0, -r * 0.7, '#ffffff', '#7fd0ff'));
    });
  }
}
function wyrm(c, o) {
  const { t } = o, a = atan2(o.n.y, o.n.x), flip = cos(a) < 0 ? -1 : 1, lost = o.hpMax - o.hp, jaw = 0.18 + 0.2 * abs(sin(t * 3));
  c.rotate(a); c.scale(1, flip);
  for (let i = 0; i < 6; i++) fill(c, new Path2D(`M${-26 + i * 3} ${-22 + i * 4} L${-62 - (i % 2) * 10} ${-44 + i * 13 + sin(t * 5 + i) * 4} L${-24 + i * 2} ${-10 + i * 4}Z`), lin(c, -60, 0, -20, 0, '#ffffff', '#5ab4ee'));
  at(c, -6, 8, jaw, 1, () => { fill(c, 'M-18 0 C0 18 34 18 48 6 L44 0 L-14 -4Z', lin(c, 0, 0, 0, 16, '#8ad4ff', '#1d4d8a')); stroke(c, 'M-18 0 C0 18 34 18 48 6', '#0a1c38', 2); for (let i = 0; i < 6; i++) fill(c, `M${4 + i * 7} 2 l3 -9 l3 9Z`, '#fff'); fill(c, 'M-6 0 C8 8 28 8 38 3 L-6 -4Z', '#e0486a'); });
  const h = 'M-34 -4 C-36 -30 -8 -38 14 -30 C34 -24 52 -12 54 0 C50 8 36 8 24 8 L-16 12 C-28 10 -34 4 -34 -4Z';
  fill(c, h, lin(c, 0, -34, 0, 14, '#ffffff', '#a6e4ff', [0.55, '#3f8fd4'], [1, '#143a6e'])); stroke(c, h, '#0a1c38', 2.4); for (let i = 0; i < 6; i++) fill(c, `M${6 + i * 7.4} 7 l3 9 l3 -9Z`, '#fff');
  for (let i = 0; i < 4; i++) if (i >= lost) fill(c, new Path2D(`M${-28 + i * 11} -26 L${-40 + i * 9} ${-58 + i * 4} L${-18 + i * 11} -31Z`), lin(c, 0, -58, 0, -26, '#ffffff', '#6cc4f5')); else { line(c, [[-28 + i * 11, -27], [-24 + i * 11, -34], [-20 + i * 11, -29]], '#dff6ff', 3); }
  eyeball(c, 12, -14, 7.6, '#ffb43a', 0.5, 0, blinkB(t), 1); line(c, [[0, -26], [22, -20]], '#0a1c38', 5); circle(c, 46, -5, 2.4, '#0a1c38');
  for (let i = 0; i < 5; i++) { const p = (t * 1.2 + i * 0.2) % 1; circle(c, 56 + p * 40, sin(i * 4) * 12 * p, 3 + p * 8, `rgba(220,245,255,${0.35 * (1 - p)})`); } glow(c, 10, -8, 70, '#8fdcff', 0.3);
}

// 7. The Lantern -----------------------------------------------------------------------------
function lantern(c, o) {
  const { t } = o, d = o.look.x >= 0 ? 1 : -1, open = o.state === 1 || o.state === 2 ? 1 : 0.12, lost = o.hpMax - o.hp;
  c.scale(d, 1); const g = (0.12 + 0.5 * open) * (1 + 0.05 * sin(t * 12));
  for (let i = 0; i < 5; i++) fill(c, new Path2D(`M-44 ${-10 + i * 5} L${-86 + (i % 2) * 8} ${-34 + i * 17 + sin(t * 6 + i) * 6} L-42 ${4 + i * 4}Z`), lin(c, -86, 0, -40, 0, '#6a4aa0', '#1a1030'));
  fill(c, new Path2D(`M-14 -46 C-20 -70 10 -76 24 -${66 + 3 * sin(t * 3)} L14 -42Z`), lin(c, 0, -74, 0, -40, '#7a58b8', '#20143a'));
  at(c, 6, 10, g, 1, () => { fill(c, 'M-40 -4 C-30 44 30 50 58 6 L46 -2 L-20 -8Z', lin(c, 0, 0, 0, 40, '#4a3578', '#150c28')); stroke(c, 'M-40 -4 C-30 44 30 50 58 6', '#07040e', 2.6); fill(c, 'M-26 -2 C-14 26 28 28 46 2 L-20 -8Z', '#8a1438'); for (let i = 0; i < 9; i++) fill(c, `M${-14 + i * 7.4} ${3 - (i % 2) * 2} l3.4 ${-19 + (i % 3) * 5} l3.6 19Z`, '#f4f0e2'); });
  const bd = 'M-54 0 C-54 -44 -10 -56 24 -44 C48 -34 60 -14 62 2 L30 2 C0 0 -20 8 -36 22 C-48 18 -54 10 -54 0Z';
  fill(c, bd, rad(c, 0, -30, 4, 74, '#9a7ad8', '#4c3688', [0.6, '#221648'], [1, '#0a0618'])); c.save(); c.clip(new Path2D(bd)); const r = rng(13); for (let i = 0; i < 30; i++) circle(c, (r() - 0.5) * 110, -48 + r() * 60, 1 + r() * 2.4, `rgba(140,255,240,${0.3 + 0.5 * abs(sin(t * 2 + i))})`); c.restore(); stroke(c, bd, '#07040e', 2.6);
  for (let i = 0; i < 9; i++) fill(c, `M${-6 + i * 7.4} ${1 + (i % 2)} l3.4 ${17 - (i % 3) * 5} l3.6 -17Z`, '#fffbe9');
  for (let i = 0; i < 5; i++) if (i >= lost) fill(c, `M${-34 + i * 11} ${-42 - i * 2} l-5 -14 l13 9Z`, '#b79ae8'); else line(c, [[-34 + i * 11, -42], [-26 + i * 11, -36], [-30 + i * 11, -26]], '#ff6a8a', 3);
  eyeball(c, 24, -20, 11, '#d8ff4a', 0.6, 0.1, blinkB(t), 1); line(c, [[10, -34], [36, -28]], '#07040e', 5); stroke(c, 'M-24 2 q-4 8 2 14 M-32 0 q-5 8 0 14', '#0a0618', 2.4);
  // the lure
  const lx = 66 + sin(t * 1.7) * 7, ly = -50 + cos(t * 2.1) * 7; stroke(c, `M6 -50 C10 -92 50 -96 ${lx} ${ly}`, '#07040e', 5); stroke(c, `M6 -50 C10 -92 50 -96 ${lx} ${ly}`, '#7a58b8', 2.6);
  rrect(c, lx - 7, ly - 3, 14, 18, 3, '#1c1508'); circle(c, lx, ly + 7, 7, rad(c, lx, ly + 6, 0.5, 8, '#ffffff', '#ffe98a', '#ff9a2a')); line(c, [[lx - 7, ly - 3], [lx - 7, ly + 15]], '#caa24a', 1.6); line(c, [[lx + 7, ly - 3], [lx + 7, ly + 15]], '#caa24a', 1.6); rrect(c, lx - 9, ly - 6, 18, 4, 1, '#caa24a'); glow(c, lx, ly + 7, 90, '#ffd86a', 0.85);
}

// 8. The Singularity Engine, with the Baron at the controls --------------------------------------
function engine(c, o) {
  const { t } = o, lost = o.hpMax - o.hp;
  // rotating shield; the gap (half angle 1.0) points along o.ang
  const G = 1.0;
  c.save(); c.rotate(o.ang);
  c.lineCap = 'butt'; for (const [r, w, col] of [[60, 13, '#0b0710'], [60, 10, '#7c6a94'], [57.5, 2, '#e9dcff'], [63, 1.6, '#3a2a50']]) ring(c, 0, 0, r, col, w, G, TAU - G);
  for (let i = 0; i < 13; i++) { const a = G + 0.16 + i * (TAU - 2 * G - 0.32) / 12; at(c, cos(a) * 60, sin(a) * 60, a, 1, () => { rrect(c, -6, -3, 12, 6, 1, i % 2 ? '#ffcf4a' : '#1a1020'); circle(c, 0, 0, 1.6, '#fff'); }); }
  for (const d of [-1, 1]) { circle(c, cos(G * d) * 60, sin(G * d) * 60, 8, '#2a1a3a'); circle(c, cos(G * d) * 60, sin(G * d) * 60, 5, '#ff4ae0'); glow(c, cos(G * d) * 60, sin(G * d) * 60, 26, '#ff4ae0', 0.9); }
  c.setLineDash([4, 6]); ring(c, 0, 0, 60, 'rgba(255,120,240,.45)', 1.4, -G, G); c.setLineDash([]); c.restore(); c.lineCap = 'round';
  // counter-rotating gear
  at(c, 0, 0, -t * 0.7, 1, () => { for (let i = 0; i < 16; i++) at(c, 0, 0, i * PI / 8, 1, () => { if (i % 4 === 0 && i / 4 < lost) return; fill(c, 'M-5 -40 L-3.6 -51 L3.6 -51 L5 -40Z', lin(c, -5, 0, 5, 0, '#ffe9a8', '#c98f2a', '#5b3808')); }); circle(c, 0, 0, 43, rad(c, -12, -14, 4, 48, '#fff0bf', '#c98f2a', [0.7, '#6d430c'], [1, '#2a1702'])); ring(c, 0, 0, 43, '#1a0d02', 2); for (let i = 0; i < 8; i++) circle(c, cos(i * PI / 4) * 37, sin(i * PI / 4) * 37, 2.6, '#2a1702'); });
  // caged singularity
  circle(c, 0, 6, 29, '#0b0710'); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const a = i * 2.4 + t * (3 + lost), r = 10 + (i * 5) % 18; ring(c, 0, 6, r, i % 2 ? 'rgba(255,120,60,.75)' : 'rgba(230,80,255,.7)', 1.8, a, a + 0.7); } c.restore(); circle(c, 0, 6, 9, '#000'); ring(c, 0, 6, 9.4, '#fff1d0', 1.4); glow(c, 0, 6, 64, '#ff4ae0', 0.55 + 0.2 * sin(t * 5));
  ring(c, 0, 6, 29, '#d9b24a', 3.4); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.5; line(c, [[cos(a) * 29, 6 + sin(a) * 29], [cos(a) * 17, 6 + sin(a) * 17]], '#8a5c14', 3.4); }
  // the Baron in his bubble on top
  at(c, 0, -46, sin(t * 2) * 0.05, 1, () => {
    circle(c, 0, 0, 17, 'rgba(20,10,30,.85)'); fill(c, 'M-11 14 C-10 4 10 4 11 14Z', '#5d1826'); circle(c, 0, 0, 6.6, '#e6cdb8'); fill(c, 'M-5 3 C-3 9 3 9 5 3Z', '#9aa6b3'); stroke(c, `M0 2.4 C-4 1 -6 5 -9 ${1 - sin(t * 9)} M0 2.4 C4 1 6 5 9 ${1 - sin(t * 9)}`, '#14141c', 1.8); circle(c, -2.6, -1.2, 1.1, '#200'); circle(c, 2.8, -1.2, 2.2, '#ff4a4a'); ring(c, 2.8, -1.2, 2.6, '#caa24a', 0.9); line(c, [[-5, -4.4], [-1, -2.8]], '#14141c', 1.4);
    ell(c, 0, -5.4, 10, 2, '#1d1b25'); rrect(c, -5.6, -15.4, 11.2, 10.4, 1, '#26232f'); rrect(c, -5.8, -8.2, 11.6, 2.2, 0.4, '#a51c30');
    for (const d of [-1, 1]) line(c, [[d * 8, 9], [d * 11, 4 + sin(t * 8 + d) * 3]], '#5d1826', 3); circle(c, 0, 0, 17, 'rgba(160,220,255,.13)'); ring(c, 0, 0, 17, '#d9b24a', 2.2); ring(c, 0, 0, 14.4, 'rgba(255,255,255,.7)', 1.6, 3.5, 4.5);
  });
}
