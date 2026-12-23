// The cast. Every character is a layered vector portrait (shoulders, neck,
// head, face, hair, gear) that breathes, blinks, looks around, talks and
// changes mood. Design space: the face is centred on (0,0), about 150 wide
// and 200 high; the bust reaches down to y = 300.
import { P, fill, stroke, lin, rad, circle, ring, ell, line, rrect, at, lerp, clamp, glow, rgba, shade, mix, sin, cos, abs, max, min, PI, TAU, rng } from './util.js';

export const CAST = {
  juno: { skin: '#e9a67c', deep: '#a9583f', blush: '#e2604c', hair: '#17a7a0', suit: '#ff7a2e', trim: '#28313f', eye: '#38c6a6', lip: '#b8483f', color: '#ff8a3d' },
  bo: { skin: '#f0b996', deep: '#b06a4a', blush: '#e06a50', hair: '#c9541f', suit: '#e3b12b', trim: '#3a2c1c', eye: '#4f8fd8', lip: '#a8503f', color: '#f2c230' },
  mira: { skin: '#8a5638', deep: '#4b2618', blush: '#a8443a', hair: '#dfe6f2', suit: '#7a4fd0', trim: '#211a35', eye: '#e0a33a', lip: '#8c3140', color: '#a67cff' },
  rivet: { suit: '#5fd0ff', trim: '#1c2b38', color: '#5fd0ff' },
  ballast: { skin: '#7fc65a', deep: '#2f6a35', suit: '#d8435f', trim: '#3b1522', eye: '#ffcc33', color: '#8fe06a' },
  klamp: { skin: '#e6cdb8', deep: '#8d6a5c', blush: '#b8565a', hair: '#22222e', suit: '#3b1f33', trim: '#caa24a', eye: '#d8303a', lip: '#7d2b34', color: '#ff4a5a' },
};

const MOODS = {
  calm: { brow: 0, tilt: 0, smile: 0.25, open: 1 },
  happy: { brow: -4, tilt: -0.1, smile: 1, open: 0.85 },
  worried: { brow: -5, tilt: 0.28, smile: -0.5, open: 1.12 },
  angry: { brow: 6, tilt: -0.36, smile: -0.7, open: 0.78 },
  smug: { brow: 1, tilt: -0.14, smile: 0.7, open: 0.62 },
  shock: { brow: -11, tilt: 0.1, smile: -0.2, open: 1.35 },
};

function blinkOf(t, seed) {
  const k = (t + seed * 1.37) % 3.9;
  return k < 0.16 ? abs(k - 0.08) / 0.08 : 1;
}

/**
 * Draw a character bust.
 * o: { t, mood, talk (0..1 speaking), look (-1..1), nod, rim (light colour) }
 */
export function portrait(c, who, o = {}) {
  const t = o.t || 0, m = MOODS[o.mood] || MOODS.calm;
  const s = { t, m, look: clamp((o.look || 0) + sin(t * 0.7) * 0.12, -1, 1), rim: o.rim || '#7fd6ff',
    talk: o.talk ? clamp(0.35 + 0.65 * abs(sin(t * 11) * sin(t * 6.3 + 1)), 0, 1) * o.talk : 0, breathe: sin(t * 1.7) };
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const f = { rivet, ballast }[who];
  if (f) f(c, CAST[who], s); else human(c, who, CAST[who], s);
  c.restore();
}

function human(c, who, k, s) {
  const { t, look, breathe } = s;
  at(c, 0, 0, 0, 1, () => { if (who === 'juno') junoBack(c, k, s); else if (who === 'mira') miraBack(c, k, s); });
  c.save(); c.translate(0, breathe * 1.6);
  torso(c, who, k, s);
  c.restore();
  c.save();
  c.translate(look * 3, breathe * 0.9); c.rotate(look * 0.025 + sin(t * 0.9) * 0.012);
  // neck
  fill(c, 'M-34 60 C-32 100 -36 118 -48 134 C-20 156 20 156 48 134 C36 118 32 100 34 60Z', lin(c, -40, 0, 46, 0, shade(k.deep, -0.1), k.skin, k.deep));
  fill(c, 'M-36 78 C-20 108 22 108 37 74 L36 96 C20 122 -20 122 -37 98Z', rgba(shade(k.deep, -0.45), 0.55));
  const wide = who === 'bo' ? 1.13 : who === 'klamp' ? 0.9 : 1, tall = who === 'klamp' ? 1.1 : 1;
  c.scale(wide, tall);
  // ears
  for (const d of [-1, 1]) {
    at(c, d * 68 - look * 7, 8, 0, [d, 1], () => {
      fill(c, 'M-2 -20 C16 -30 20 -8 14 8 C11 20 2 26 -4 18Z', lin(c, 0, -20, 14, 20, k.skin, k.deep));
      stroke(c, 'M3 -12 C12 -16 13 -2 7 8', shade(k.deep, -0.2), 2, 0.7);
      if (who === 'mira') { circle(c, 7, 24, 5, '#ffd36b'); circle(c, 6, 23, 1.6, '#fff'); }
    });
  }
  const head = who === 'bo'
    ? 'M-70 -22 C-74 34 -62 74 -26 98 C-10 106 10 106 26 98 C62 74 74 34 70 -22 C70 -78 40 -102 0 -102 C-40 -102 -70 -78 -70 -22Z'
    : who === 'klamp'
      ? 'M-66 -26 C-70 22 -56 60 -34 84 C-22 104 -8 110 0 110 C8 110 22 104 34 84 C56 60 70 22 66 -26 C66 -80 38 -104 0 -104 C-38 -104 -66 -80 -66 -26Z'
      : 'M-68 -22 C-72 34 -52 72 -20 95 C-8 103 8 103 20 95 C52 72 72 34 68 -22 C68 -76 40 -100 0 -100 C-40 -100 -68 -76 -68 -22Z';
  fill(c, head, lin(c, -70, -60, 74, 70, shade(k.skin, 0.16), k.skin, [0.72, mix(k.skin, k.deep, 0.35)], [1, k.deep]));
  c.save(); c.clip(P(head));
  // sculpting: forehead light, cheek, jaw shadow, rim light
  ell(c, -18 - look * 5, -56, 44, 26, rad(c, -18, -56, 2, 46, rgba(shade(k.skin, 0.5), 0.5), rgba(k.skin, 0)));
  for (const d of [-1, 1]) {
    circle(c, d * 39 - look * -6, 36, 24, rad(c, d * 39 + look * 6, 36, 1, 24, rgba(k.blush, who === 'klamp' ? 0.2 : 0.34), rgba(k.blush, 0)));
    ell(c, d * 32 + look * 7, 1, 27, 19, rad(c, d * 32 + look * 7, 0, 5, 27, rgba(k.deep, 0.42), rgba(k.deep, 0)));
  }
  fill(c, 'M-72 40 C-40 96 40 96 74 34 L74 110 L-72 110Z', lin(c, 0, 50, 0, 108, rgba(k.deep, 0), rgba(shade(k.deep, -0.25), 0.55)));
  stroke(c, head, s.rim, 7, 0.28); stroke(c, head, '#ffffff', 2, 0.12);
  if (who === 'juno') {
    const r = rng(7); c.fillStyle = rgba('#a14e30', 0.55);
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 92, y = 18 + r() * 24 - abs(x) * 0.1; c.beginPath(); c.arc(x + look * 7, y, 0.9 + r() * 1.1, 0, TAU); c.fill(); }
  }
  if (who === 'mira' || who === 'klamp') { // lines of experience
    for (const d of [-1, 1]) {
      stroke(c, `M${d * 52} 12 q${d * 7} 4 ${d * 10} 10 M${d * 53} 6 q${d * 8} 0 ${d * 12} 2 M${d * 24} 32 q${d * 10} 10 ${d * 9} 26`, rgba(shade(k.deep, -0.2), 0.45), 1.7);
    }
    stroke(c, 'M-30 -58 Q0 -65 30 -58 M-24 -47 Q0 -53 24 -47', rgba(k.deep, 0.35), 1.6);
  }
  if (who === 'bo') { stroke(c, 'M34 -34 l9 22', '#f8d9c4', 3, 0.7); stroke(c, 'M34 -34 l9 22', k.deep, 1, 0.6); }
  c.restore();
  stroke(c, head, rgba(shade(k.deep, -0.55), 0.8), 2.2);
  face(c, who, k, s);
  ({ juno: junoFront, bo: boFront, mira: miraFront, klamp: klampFront })[who](c, k, s);
  c.restore();
}

function eye(c, x, y, k, s, d, o = {}) {
  const open = clamp(s.m.open * blinkOf(s.t, k.eye.charCodeAt(2)), 0, 1.4);
  const w = o.w || 17, h = 11.5 * open;
  at(c, x, y, 0, [d, 1], () => {
    const lid = `M${-w} 2 C${-w * 0.6} ${-h * 1.25} ${w * 0.5} ${-h * 1.35} ${w} ${-1 - open} C${w * 0.55} ${h * 0.95} ${-w * 0.5} ${h * 0.98} ${-w} 2Z`;
    const p = new Path2D(lid);
    fill(c, p, lin(c, 0, -h, 0, h, '#c9d3dd', '#ffffff', '#e6ebf0'));
    c.save(); c.clip(p);
    const ix = d * (s.look * 6 + sin(s.t * 0.53) * 1.4), iy = 0.4 + sin(s.t * 0.41);
    circle(c, ix, iy, 9.4, rad(c, ix, iy + 2, 1, 9.6, shade(k.eye, 0.45), k.eye, [0.86, shade(k.eye, -0.5)], [1, '#14181f']));
    for (let i = 0; i < 12; i++) line(c, [[ix + cos(i * 0.524) * 4.4, iy + sin(i * 0.524) * 4.4], [ix + cos(i * 0.524) * 8, iy + sin(i * 0.524) * 8]], rgba(shade(k.eye, 0.6), 0.4), 0.8);
    circle(c, ix, iy, 4.3, '#07090d');
    circle(c, ix - d * 3.2, iy - 3.4, 2.5, '#fff'); circle(c, ix + d * 3, iy + 3, 1.2, '#fff', 0.7);
    fill(c, `M${-w - 2} ${-h * 1.6} H${w + 2} V${-h * 0.55} Q0 ${-h * 0.9} ${-w - 2} ${-h * 0.2}Z`, 'rgba(20,10,20,.35)');
    c.restore();
    stroke(c, new Path2D(`M${-w} 2 C${-w * 0.6} ${-h * 1.25} ${w * 0.5} ${-h * 1.35} ${w + (o.lash || 0)} ${-1 - open - (o.lash || 0) * 0.6}`), shade(k.deep, -0.75), 3);
    stroke(c, new Path2D(`M${-w * 0.8} ${h * 0.55} C${-w * 0.4} ${h * 1.1} ${w * 0.5} ${h} ${w * 0.9} ${h * 0.2}`), rgba(shade(k.deep, -0.5), 0.6), 1.2);
    stroke(c, new Path2D(`M${-w * 0.8} ${-h * 1.1 - 3} C${-w * 0.3} ${-h * 1.35 - 6} ${w * 0.5} ${-h * 1.35 - 6} ${w * 0.95} ${-h * 0.9 - 2}`), rgba(shade(k.deep, -0.35), 0.5), 1.4);
  });
}

function brow(c, x, y, d, k, s, w, style) {
  at(c, x, y + s.m.brow, d * (s.m.tilt), [d, 1], () => {
    fill(c, `M-19 ${3 + w * 0.3} C-8 ${-5 - w * 0.4} 9 ${-6 - w * 0.4} 22 1 C10 ${-1 + w * 0.2} -6 ${1 + w * 0.3} -18 ${6 + w * 0.5}Z`, style);
    for (let i = 0; i < 6; i++) line(c, [[-16 + i * 5.6, 3 - i * 0.4], [-13 + i * 5.8, -4 - (i % 2)]], shade(style, 0.18), 1);
  });
}

function mouth(c, x, y, k, s, w = 24) {
  const sm = s.m.smile, o = s.talk * 13 + (s.m === MOODS.shock ? 8 : 0);
  at(c, x, y, 0, 1, () => {
    if (o > 1.5) {
      const p = new Path2D(`M${-w * 0.86} ${-sm * 4} C${-w * 0.4} ${-4} ${w * 0.4} ${-4} ${w * 0.86} ${-sm * 4} C${w * 0.6} ${o + 5 * max(sm, 0)} ${-w * 0.6} ${o + 5 * max(sm, 0)} ${-w * 0.86} ${-sm * 4}Z`);
      fill(c, p, '#3c0d14'); c.save(); c.clip(p);
      rrect(c, -w * 0.6, -6, w * 1.2, 8, 3, '#f7f4ee'); ell(c, 0, o + 5, w * 0.5, 7, '#c9525a'); c.restore();
      stroke(c, p, k.lip, 3);
    } else {
      stroke(c, new Path2D(`M${-w} ${-sm * 6} Q0 ${sm * 8} ${w} ${-sm * 6}`), shade(k.lip, -0.35), 3);
      stroke(c, new Path2D(`M${-w * 0.62} ${sm * 2 - 3} Q0 ${sm * 5 - 5} ${w * 0.62} ${sm * 2 - 3}`), rgba(k.lip, 0.8), 3);
    }
    stroke(c, new Path2D(`M${-w * 0.5} ${11 + o} Q0 ${16 + o} ${w * 0.5} ${11 + o}`), rgba(k.deep, 0.45), 2.2);
    for (const d of [-1, 1]) stroke(c, new Path2D(`M${d * (w + 1)} ${-sm * 6 - 4} q${d * 4} 4 ${d * 1} 8`), rgba(k.deep, 0.55), 2);
  });
}

function face(c, who, k, s) {
  const dx = s.look * 8;
  // nose
  const n = who === 'klamp' ? 1.25 : who === 'bo' ? 1.3 : 1;
  at(c, dx * 1.25, 24, 0, [n, n], () => {
    fill(c, 'M3 -28 C9 -10 17 4 13 12 C6 18 -8 18 -13 11 C-7 14 3 13 5 4Z', rgba(k.deep, 0.5));
    stroke(c, 'M-12 10 C-15 16 -6 17 -3 14 M12 10 C15 16 6 17 3 14', rgba(shade(k.deep, -0.4), 0.8), 1.8);
    fill(c, 'M-4 -22 C-6 -6 -6 2 -1 7 C2 4 1 -8 0 -24Z', 'rgba(255,240,225,.38)');
  });
  const hair = who === 'mira' ? '#c3cbdb' : who === 'juno' ? '#0f6f6c' : k.hair;
  eye(c, -30 + dx, 0, k, s, -1, { lash: who === 'juno' || who === 'mira' ? 5 : 0 });
  if (who === 'klamp') monocle(c, 30 + dx, 0, k, s); else eye(c, 30 + dx, 0, k, s, 1, { lash: who === 'juno' || who === 'mira' ? 5 : 0 });
  brow(c, -31 + dx, -25, -1, k, s, who === 'bo' ? 12 : who === 'klamp' ? 8 : 4, hair);
  brow(c, 31 + dx, -25, 1, k, s, who === 'bo' ? 12 : who === 'klamp' ? 8 : 4, hair);
  if (who !== 'bo') mouth(c, dx, who === 'klamp' ? 70 : 62, k, s, who === 'klamp' ? 20 : 23);
}

function strands(c, list, color, hi, w = 2) {
  for (const [d, a] of list) stroke(c, d, a ? hi : color, w, a || 0.5);
}

function torso(c, who, k, s) {
  const w = who === 'bo' ? 1.2 : who === 'klamp' ? 0.95 : 1;
  c.save(); c.scale(w, 1);
  const body = 'M-52 122 C-86 134 -138 146 -158 178 C-176 208 -182 260 -186 330 L186 330 C182 260 176 208 158 178 C138 146 86 134 52 122 C30 150 -30 150 -52 122Z';
  fill(c, body, lin(c, -170, 120, 170, 300, shade(k.suit, 0.12), k.suit, [0.7, shade(k.suit, -0.35)], [1, shade(k.suit, -0.62)]));
  c.save(); c.clip(P(body));
  stroke(c, 'M-104 150 C-112 210 -112 270 -106 330 M104 150 C112 210 112 270 106 330', rgba(shade(k.suit, -0.7), 0.7), 4);
  stroke(c, 'M-98 150 C-106 210 -106 270 -100 330', 'rgba(255,255,255,.18)', 2);
  if (who === 'klamp') {
    // frock coat, waistcoat, cravat, chain
    fill(c, 'M-44 130 L0 330 L44 130 C24 156 -24 156 -44 130Z', lin(c, 0, 130, 0, 330, '#5d1826', '#2c0b14'));
    for (let y = 190; y < 330; y += 30) { circle(c, 0, y, 5, k.trim); circle(c, -1.5, y - 1.5, 1.7, '#fff', 0.7); }
    fill(c, 'M-52 122 L-96 158 L-40 330 L-14 330Z', lin(c, -90, 120, -20, 300, '#5a3350', '#241120'));
    fill(c, 'M52 122 L96 158 L40 330 L14 330Z', lin(c, 90, 120, 20, 300, '#34182b', '#1a0b17'));
    stroke(c, 'M-52 122 L-96 158 L-40 330 M52 122 L96 158 L40 330', k.trim, 3);
    fill(c, 'M-22 128 C-30 150 -24 176 0 190 C24 176 30 150 22 128 C10 140 -10 140 -22 128Z', lin(c, 0, 130, 0, 190, '#fff6e2', '#c9b493'));
    stroke(c, 'M-12 140 Q-6 166 0 186 M12 140 Q8 166 0 186 M0 138 V186', '#a48c68', 1.5);
    circle(c, 0, 146, 9, rad(c, -3, 143, 1, 10, '#ffb0b0', '#d8202e', '#5b0710')); ring(c, 0, 146, 9.5, k.trim, 3);
    stroke(c, 'M-34 236 Q0 268 34 232', k.trim, 3.5); stroke(c, 'M-34 236 Q0 268 34 232', '#fff2c0', 1);
  } else {
    // flight suit: yoke, zip, harness, badge, hoses
    fill(c, 'M-52 122 C-70 128 -96 136 -112 142 C-60 186 60 186 112 142 C96 136 70 128 52 122 C30 152 -30 152 -52 122Z', lin(c, 0, 122, 0, 180, shade(k.trim, 0.22), k.trim));
    stroke(c, 'M-112 142 C-60 186 60 186 112 142', shade(k.suit, 0.35), 2.5, 0.7);
    line(c, [[0, 172], [0, 330]], shade(k.suit, -0.6), 7);
    for (let y = 176; y < 330; y += 6) line(c, [[-3, y], [3, y + 2]], '#d9dee6', 1.6);
    rrect(c, -5, 184, 10, 16, 3, '#eef2f6'); circle(c, 0, 196, 2, '#66707c');
    for (const d of [-1, 1]) {
      const g = lin(c, d * 40, 150, d * 74, 330, shade(k.trim, 0.3), k.trim);
      fill(c, `M${d * 58} 158 L${d * 82} 152 L${d * 66} 330 L${d * 40} 330Z`, g);
      stroke(c, `M${d * 61} 160 L${d * 43} 330 M${d * 79} 156 L${d * 63} 330`, 'rgba(255,255,255,.28)', 1.4);
      rrect(c, d * 62 - 13, 214, 26, 20, 4, '#8d97a4'); rrect(c, d * 62 - 9, 218, 18, 12, 2, '#39424e');
      line(c, [[d * 62 - 8, 220], [d * 62 + 4, 220]], '#e8eef5', 2);
    }
    at(c, 112, 210, 0.05, 1, () => { // mission patch
      circle(c, 0, 0, 22, shade(k.trim, -0.2)); ring(c, 0, 0, 21, '#ffd36b', 3); ring(c, 0, 0, 14, k.color, 1.5);
      fill(c, 'M0 -13 L8 6 L0 2 L-8 6Z', '#fff'); line(c, [[0, 4], [0, 11]], '#ffd36b', 1.6); circle(c, 0, 13, 3.4, '#ffd36b');
    });
    at(c, -116, 212, -0.05, 1, () => { rrect(c, -24, -11, 48, 22, 4, shade(k.trim, -0.1)); rrect(c, -21, -8, 42, 16, 3, shade(k.suit, 0.55)); line(c, [[-15, -2], [12, -2]], '#333', 2.5); line(c, [[-15, 4], [5, 4]], '#555', 2); });
    // collar ring
    fill(c, 'M-60 118 C-40 160 40 160 60 118 C66 126 66 136 60 142 C36 176 -36 176 -60 142 C-66 136 -66 126 -60 118Z', lin(c, -60, 120, 60, 170, '#f2f6fa', '#9aa6b4', '#4a5562'));
    stroke(c, 'M-60 122 C-40 164 40 164 60 122', '#fff', 1.6, 0.8);
    for (let i = -3; i <= 3; i++) circle(c, i * 16, 160 - i * i * 2.6, 2.6, '#38424d');
  }
  c.restore();
  stroke(c, body, 'rgba(8,8,16,.7)', 2.5); stroke(c, 'M158 178 C176 208 182 260 186 330', s.rim, 4, 0.5);
  c.restore();
}

// ---- Juno Hawser: teal undercut, goggles, freckles ---------------------------
function junoBack(c, k, s) {
  const w = sin(s.t * 1.3) * 4;
  fill(c, new Path2D(`M-70 -40 C-96 0 -92 60 ${-84 + w} 104 C-66 92 -52 60 -50 10Z`), lin(c, -90, -40, -50, 100, shade(k.hair, -0.35), shade(k.hair, -0.6)));
}
function junoFront(c, k, s) {
  const w = sin(s.t * 1.3) * 3, l = s.look * 5;
  // shaved side
  fill(c, 'M58 -60 C70 -44 72 -20 69 2 L60 -6 C62 -26 58 -46 50 -62Z', rgba('#0b4a4a', 0.75));
  const top = new Path2D(`M60 -66 C54 -112 -4 -132 -48 -108 C-84 -92 -92 -48 -84 -8 C-82 26 ${-88 + w} 52 ${-80 + w} 78 C-66 60 -60 36 -60 8 C-60 -16 ${-54 + l} -36 ${-38 + l} -50 C${-10 + l} -40 34 -44 62 -66Z`);
  fill(c, top, lin(c, -70, -120, 40, 20, shade(k.hair, 0.42), k.hair, shade(k.hair, -0.45)));
  c.save(); c.clip(top);
  for (let i = 0; i < 26; i++) {
    const x = -84 + i * 5.6;
    stroke(c, new Path2D(`M${50 - i * 1.4} ${-108 + i * 0.6} C${x + 40} -104 ${x + 4} -70 ${x - 2 + w * 0.4} ${10 + (25 - i) * 2.8}`), i % 3 ? shade(k.hair, -0.4) : shade(k.hair, 0.6), i % 3 ? 1.6 : 1.3, i % 3 ? 0.5 : 0.7);
  }
  c.restore();
  stroke(c, top, shade(k.hair, -0.72), 2);
  // goggles pushed up
  at(c, 2 + l, -80, -0.05, 1, () => {
    stroke(c, 'M-76 18 C-40 -8 40 -10 70 14', '#1b2029', 13); stroke(c, 'M-76 15 C-40 -11 40 -13 70 11', '#4b5563', 2);
    for (const d of [-1, 1]) {
      ell(c, d * 26, -4, 27, 20, lin(c, 0, -24, 0, 16, '#d5dbe3', '#6a7480', '#2a313a'));
      ell(c, d * 26, -4, 21, 15, lin(c, d * 26 - 18, -18, d * 26 + 16, 12, '#ffe9a8', '#ff9a3c', '#8a2f1a'));
      fill(c, `M${d * 26 - 14} -10 Q${d * 26 - 4} -18 ${d * 26 + 8} -14 L${d * 26 - 4} 4 Q${d * 26 - 12} 0 ${d * 26 - 14} -10Z`, 'rgba(255,255,255,.55)');
      for (let a = 0; a < 6; a++) circle(c, d * 26 + cos(a * 1.05) * 24, -4 + sin(a * 1.05) * 17.5, 1.5, '#20262e');
    }
  });
  stroke(c, 'M42 22 l16 -3', '#f6f1e6', 7); stroke(c, 'M46 24 l0 -5 M52 23 l0 -5', '#c9bda6', 1); // plaster
}

// ---- Bo Grapnel: beard, beanie, headset ------------------------------------------
function boFront(c, k, s) {
  const o = s.talk * 11, l = s.look * 7, sm = s.m.smile;
  const beard = new Path2D(`M-71 -4 C-78 50 -70 96 -40 ${124 + o} C-18 ${142 + o} 18 ${142 + o} 40 ${124 + o} C70 96 78 50 71 -4 C62 22 52 38 36 42 C18 34 -18 34 -36 42 C-52 38 -62 22 -71 -4Z`);
  fill(c, beard, lin(c, -60, 20, 50, 140, shade(k.hair, 0.28), k.hair, shade(k.hair, -0.5)));
  c.save(); c.clip(beard);
  for (let i = 0; i < 46; i++) {
    const a = -1.25 + (i / 45) * 2.5, x = sin(a) * 60, y = 40 + cos(a) * 26;
    stroke(c, new Path2D(`M${x} ${y - 20} q${sin(a) * 10 + (i % 2 ? 4 : -4)} 22 ${sin(a) * 26} ${46 + (i % 5) * 7 + o * 0.6}`), i % 3 ? shade(k.hair, -0.45) : shade(k.hair, 0.55), 1.7, i % 3 ? 0.55 : 0.7);
  }
  c.restore();
  stroke(c, beard, shade(k.hair, -0.72), 2);
  mouth(c, l, 62, k, s, 18);
  fill(c, new Path2D(`M${l} 40 C${-14 + l} 34 -44 42 -52 ${62 - sm * 7} C-34 60 -14 64 ${l} 54 C14 64 34 60 52 ${62 - sm * 7} C44 42 ${14 + l} 34 ${l} 40Z`), lin(c, 0, 36, 0, 66, shade(k.hair, 0.35), shade(k.hair, -0.25)));
  stroke(c, new Path2D(`M${l - 4} 44 C-20 42 -36 48 -46 ${58 - sm * 6} M${l + 4} 44 C20 42 36 48 46 ${58 - sm * 6}`), shade(k.hair, 0.6), 1.5, 0.7);
  // beanie
  const hat = 'M-76 -38 C-82 -104 -44 -138 0 -138 C44 -138 82 -104 76 -38 C40 -58 -40 -58 -76 -38Z';
  fill(c, hat, lin(c, -70, -130, 60, -30, '#4f7f9c', '#2b5068', '#132837'));
  c.save(); c.clip(P(hat));
  for (let i = -7; i <= 7; i++) stroke(c, `M${i * 5} -140 C${i * 9} -110 ${i * 11} -80 ${i * 11.4} -40`, '#0e2230', 3, 0.5);
  c.restore();
  fill(c, 'M-81 -34 C-40 -58 40 -58 81 -34 C84 -46 83 -58 79 -66 C40 -88 -40 -88 -79 -66 C-83 -58 -84 -46 -81 -34Z', lin(c, 0, -84, 0, -34, '#79a9c4', '#37627c'));
  for (let i = -9; i <= 9; i++) stroke(c, `M${i * 8.6} ${-78 + i * i * 0.16} L${i * 9} ${-52 + i * i * 0.2}`, '#1b3e54', 2, 0.6);
  circle(c, 0, -142, 13, rad(c, -4, -146, 1, 15, '#fff0d8', '#e3b12b', '#8a5f12'));
  // headset
  stroke(c, 'M80 -40 C92 -10 92 10 84 26', '#20262e', 7); rrect(c, 72, -8, 22, 40, 9, lin(c, 72, 0, 94, 30, '#59636f', '#1d232b'));
  stroke(c, 'M84 28 C82 70 58 84 36 80', '#2a313a', 4); ell(c, 34, 80, 9, 6, '#11151a'); circle(c, 83, 6, 3, sin(s.t * 5) > 0 ? '#6dff8a' : '#1f5a2c');
}

// ---- Mira Tackle: silver braid, scanner eyepiece ---------------------------------------
function miraBack(c, k, s) {
  const w = sin(s.t * 1.1) * 3;
  fill(c, 'M-70 -30 C-80 6 -76 34 -62 50 L62 50 C82 56 92 60 88 74 C70 84 60 70 54 56 C76 30 80 6 70 -30Z', lin(c, 0, -30, 0, 70, '#9aa6bd', '#6b7690'));
  for (let i = 0; i < 8; i++) { // braid over the shoulder
    at(c, 78 + sin(i * 0.5) * 6 + w * i * 0.2, 66 + i * 25, 0.12, 1, () => {
      fill(c, 'M0 -16 C20 -14 20 10 0 17 C-20 10 -20 -14 0 -16Z', lin(c, -14, -14, 14, 14, '#ffffff', k.hair, '#8390a8'));
      stroke(c, 'M-12 -8 Q0 4 0 15 M12 -8 Q4 2 0 15 M-6 -13 Q2 -2 6 10', '#77839b', 1.5);
    });
  }
}
function miraFront(c, k, s) {
  const l = s.look * 5;
  const top = 'M-72 -6 C-86 -70 -52 -120 4 -118 C58 -118 86 -72 72 -4 C68 -30 58 -50 38 -64 C6 -54 -32 -52 -54 -62 C-64 -46 -70 -28 -72 -6Z';
  fill(c, top, lin(c, -60, -110, 60, -10, '#ffffff', k.hair, '#8390a8'));
  c.save(); c.clip(P(top));
  for (let i = 0; i < 30; i++) stroke(c, `M${-6 + i * 0.6} -118 C${-90 + i * 6} -96 ${-84 + i * 5.8} -50 ${-80 + i * 5.6} ${-10 - 26 * sin(i / 29 * PI)}`, i % 3 ? '#8592aa' : '#ffffff', 1.4, 0.7);
  c.restore();
  stroke(c, top, '#5b667c', 2);
  // scanner over the right eye
  at(c, 32 + l * 1.4, 0, 0, 1, () => {
    stroke(c, 'M20 -4 C38 -8 42 -4 44 2', '#2a2440', 8);
    rrect(c, -22, -17, 44, 32, 9, lin(c, -20, -16, 20, 16, '#6d5aa6', '#2a2045')); rrect(c, -16, -12, 32, 22, 6, '#0b1720');
    c.save(); rrect(c, -16, -12, 32, 22, 6); c.clip();
    c.fillStyle = 'rgba(70,255,190,.22)'; c.fillRect(-16, -12, 32, 22);
    const y = -12 + ((s.t * 16) % 22); line(c, [[-16, y], [16, y]], '#7dffd0', 1.6);
    ring(c, sin(s.t) * 3, -1, 6, '#7dffd0', 1.3); line(c, [[-14, -1], [-8, -1]], '#7dffd0', 1); line(c, [[8, -1], [14, -1]], '#7dffd0', 1);
    fill(c, 'M-14 -10 L2 -10 L-8 8 L-14 8Z', 'rgba(255,255,255,.18)'); c.restore();
    circle(c, 17, -13, 2.4, sin(s.t * 4) > 0 ? '#ff5a6a' : '#5a1a22');
  });
  glow(c, 32 + l * 1.4, 0, 34, '#46ffbe', 0.35);
}

// ---- Baron Magnus Klamp: top hat, monocle, moustache, steel jaw -----------------------------
function monocle(c, x, y, k, s) {
  eye(c, x, y, { ...k, eye: '#ff3a3a' }, s, 1, { w: 15 });
  ring(c, x, y, 22, '#6b4d14', 6); ring(c, x, y, 22, k.trim, 4); ring(c, x - 0.6, y - 0.6, 23, '#fff0b8', 1, 3.4, 5);
  circle(c, x, y, 20, 'rgba(255,90,90,.12)');
  fill(c, `M${x - 14} ${y - 6} Q${x - 6} ${y - 18} ${x + 8} ${y - 16} L${x - 8} ${y + 8}Z`, 'rgba(255,255,255,.35)');
  stroke(c, `M${x + 18} ${y + 14} C${x + 30} 60 ${x + 34} 110 ${x + 18} 170`, k.trim, 1.6);
  glow(c, x, y, 40, '#ff3a3a', 0.3 + 0.12 * sin(s.t * 3));
}
function klampFront(c, k, s) {
  const l = s.look * 8, o = s.talk * 7;
  // steel jaw clamp
  at(c, 0, o, 0, 1, () => {
    fill(c, 'M-62 34 C-58 66 -44 96 -24 112 C-10 122 10 122 24 112 C44 96 58 66 62 34 L50 40 C46 66 34 84 20 92 C8 98 -8 98 -20 92 C-34 84 -46 66 -50 40Z', lin(c, -60, 30, 60, 120, '#e4eaf1', '#8d98a6', '#39424d'));
    stroke(c, 'M-62 34 C-58 66 -44 96 -24 112 C-10 122 10 122 24 112 C44 96 58 66 62 34', '#12161c', 2);
    stroke(c, 'M-54 44 C-49 72 -36 92 -20 101 C-8 107 8 107 20 101', '#ffffff', 1.6, 0.7);
    for (const [x, y] of [[-56, 44], [-44, 80], [-20, 103], [20, 103], [44, 80], [56, 44]]) { circle(c, x, y, 4.4, '#2b323a'); circle(c, x - 1, y - 1, 2, '#c7d0da'); }
  });
  for (const d of [-1, 1]) { circle(c, d * 64, 30, 9, rad(c, d * 64 - 2, 28, 1, 10, '#fff', '#8d98a6', '#262d35')); line(c, [[d * 64 - 5, 30], [d * 64 + 5, 30]], '#1a1f26', 2); }
  // waxed moustache
  const tw = sin(s.t * 2.2) * 2 + s.m.smile * 5;
  for (const d of [-1, 1]) {
    const p = new Path2D(`M${l} 48 C${d * 16 + l} 42 ${d * 34} 60 ${d * 56} ${46 - tw} C${d * 68} ${38 - tw} ${d * 70} ${24 - tw} ${d * 60} ${22 - tw} C${d * 66} ${32 - tw} ${d * 58} ${38 - tw} ${d * 46} ${42 - tw * 0.5} C${d * 30} 46 ${d * 18} 32 ${l} 40Z`);
    fill(c, p, lin(c, 0, 34, 0, 62, '#4a4a5e', '#14141c')); stroke(c, p, '#07070b', 1.4);
    stroke(c, new Path2D(`M${d * 8 + l} 45 C${d * 22} 44 ${d * 36} 54 ${d * 54} ${43 - tw}`), '#8c8caa', 1.3, 0.8);
  }
  // hair and hat
  for (const d of [-1, 1]) fill(c, `M${d * 60} -60 C${d * 78} -40 ${d * 76} -10 ${d * 68} 10 C${d * 64} -10 ${d * 62} -30 ${d * 50} -52Z`, lin(c, 0, -60, 0, 10, '#55556a', '#1c1c26'));
  fill(c, 'M-62 -66 C-66 -130 -70 -170 -62 -206 C-30 -220 30 -220 62 -206 C70 -170 66 -130 62 -66Z', lin(c, -66, -140, 66, -120, '#43404f', '#1d1b25', [0.6, '#2f2c3a'], [1, '#0b0a10']));
  ell(c, 0, -206, 62, 13, lin(c, -60, -210, 60, -200, '#5d5a6c', '#22202b'));
  fill(c, 'M-64 -92 C-30 -78 30 -78 64 -92 L63 -66 C30 -52 -30 -52 -63 -66Z', lin(c, -60, 0, 60, 0, '#a51c30', '#6e0f1e', '#3c0710'));
  ell(c, 0, -62, 104, 19, '#0a090e'); ell(c, 0, -66, 104, 19, lin(c, -100, -80, 100, -50, '#5b5769', '#26232f', '#100e16'));
  fill(c, 'M-62 -72 C-30 -58 30 -58 62 -72 C50 -52 -50 -52 -62 -72Z', '#0b0a10');
  at(c, 34, -78, 0.06, 1, () => { // brass cog
    c.fillStyle = k.trim; for (let i = 0; i < 8; i++) at(c, 0, 0, i * PI / 4 + s.t * 0.6, 1, () => c.fillRect(-3.4, -17, 6.8, 8));
    circle(c, 0, 0, 12, rad(c, -3, -3, 1, 13, '#fff0b8', k.trim, '#6b4d14')); circle(c, 0, 0, 4.4, '#2a0a10');
  });
}

// ---- Rivet, the ship's mechanic ------------------------------------------------------------
function rivet(c, k, s) {
  const { t, look } = s, metal = (x0, x1) => lin(c, x0, -80, x1, 90, '#f1f7fb', '#a9bccb', [0.6, '#6d8496'], [1, '#2c3e4d']);
  // body
  c.save(); c.translate(0, s.breathe * 1.2);
  fill(c, 'M-120 176 C-120 148 -60 132 0 132 C60 132 120 148 120 176 L128 330 L-128 330Z', metal(-120, 120));
  stroke(c, 'M-120 176 C-120 148 -60 132 0 132 C60 132 120 148 120 176 L128 330 M-120 176 L-128 330', '#13202b', 3);
  for (const d of [-1, 1]) {
    circle(c, d * 134, 196, 36, rad(c, d * 134 - 8, 184, 3, 40, '#eaf4fa', k.suit, '#1c4a63')); ring(c, d * 134, 196, 36, '#13202b', 3); circle(c, d * 134, 196, 11, '#24333f'); circle(c, d * 134 - 3, 193, 4, '#9fb4c4');
    for (let i = 0; i < 5; i++) rrect(c, d * 140 - 22, 236 + i * 19, 44, 15, 6, i % 2 ? '#455867' : '#6b8192');
  }
  rrect(c, -62, 182, 124, 92, 12, '#1a2731'); rrect(c, -56, 188, 112, 80, 8, '#0a1318');
  c.save(); rrect(c, -56, 188, 112, 80, 8); c.clip();
  c.beginPath(); for (let x = -56; x <= 56; x += 2) { const y = 228 + sin(x * 0.12 + t * 5) * 14 * (0.4 + s.talk) + sin(x * 0.4 + t * 9) * 5 * s.talk; x === -56 ? c.moveTo(x, y) : c.lineTo(x, y); }
  c.strokeStyle = '#59f2c0'; c.lineWidth = 2.4; c.stroke();
  c.strokeStyle = 'rgba(89,242,192,.15)'; c.lineWidth = 1; for (let i = -50; i < 60; i += 14) { c.beginPath(); c.moveTo(i, 188); c.lineTo(i, 268); c.moveTo(-56, 238 + i * 0.7); c.lineTo(56, 238 + i * 0.7); c.stroke(); }
  c.restore();
  for (const [x, col, sp] of [[-86, '#ff5a5a', 3], [-86, '#ffd05a', 2.1], [-86, '#6dff8a', 4]].map((v, i) => [[v[0], 200 + i * 24], v[1], v[2]])) { circle(c, x[0], x[1], 7, '#17232c'); circle(c, x[0], x[1], 5, sin(t * sp + x[1]) > 0 ? col : shade(col, -0.65)); }
  for (const [x, y] of [[-108, 170], [108, 170], [-114, 300], [114, 300], [84, 186], [84, 280]]) { circle(c, x, y, 4.5, '#33454f'); circle(c, x - 1.2, y - 1.2, 1.8, '#dfeaf2'); }
  c.restore();
  // neck bellows
  for (let i = 0; i < 4; i++) { ell(c, look * 2 * (4 - i) * 0.3, 92 + i * 13, 34 + i * 3, 9, i % 2 ? '#27343e' : '#4d6070'); }
  c.save(); c.translate(look * 5, s.breathe + (s.talk ? sin(t * 9) * 1.4 : 0)); c.rotate(look * 0.05 + sin(t * 0.8) * 0.03);
  // antenna
  const sway = sin(t * 3) * 0.12;
  at(c, 38, -84, 0.2 + sway, 1, () => { stroke(c, 'M0 0 V-46', '#8ba0b0', 4); stroke(c, 'M0 0 V-46', '#e6f0f6', 1.2); circle(c, 0, -52, 8, rad(c, -2, -54, 1, 9, '#fff', '#ff6a5a', '#8a1a1a')); glow(c, 0, -52, 26, '#ff6a5a', 0.4 + 0.4 * sin(t * 6)); });
  const head = 'M-74 -52 C-74 -78 -56 -90 -30 -90 L30 -90 C56 -90 74 -78 74 -52 L78 44 C78 72 58 86 34 86 L-34 86 C-58 86 -78 72 -78 44Z';
  fill(c, head, metal(-80, 80)); c.save(); c.clip(P(head));
  fill(c, 'M-80 40 H80 V90 H-80Z', 'rgba(20,40,55,.28)'); fill(c, 'M-80 -92 H80 V-62 H-80Z', lin(c, 0, -92, 0, -62, k.suit, shade(k.suit, -0.35)));
  stroke(c, 'M-80 -61 H80', '#173242', 2); stroke(c, head, s.rim, 8, 0.4); stroke(c, 'M52 -20 l18 26 l-8 14', '#5b6f7e', 2); // dent
  fill(c, 'M-66 -56 L-30 -56 L-62 30 L-70 30Z', 'rgba(255,255,255,.2)'); c.restore();
  stroke(c, head, '#13202b', 3);
  for (const [x, y] of [[-64, -44], [64, -44], [-66, 52], [66, 52], [-20, 76], [20, 76]]) { circle(c, x, y, 4, '#3c505e'); circle(c, x - 1, y - 1, 1.7, '#eef6fb'); }
  for (const d of [-1, 1]) { rrect(c, d * 86 - 10, -24, 20, 44, 7, '#40535f'); rrect(c, d * 90 - 5, -14, 10, 24, 4, k.suit); }
  // eyes: two camera lenses, one bigger
  const bl = blinkOf(t, 3) * clamp(s.m.open, 0.5, 1.15), dx = look * 7;
  for (const [x, r] of [[-31, 29], [33, 23]]) {
    circle(c, x, -14, r + 6, '#1b2831'); ring(c, x, -14, r + 4, '#8fa5b5', 3); circle(c, x, -14, r, '#04090c');
    c.save(); c.beginPath(); c.ellipse(x, -14, r, max(1, r * bl), 0, 0, TAU); c.clip();
    circle(c, x + dx, -14, r * 0.86, rad(c, x + dx, -14, 1, r * 0.9, '#ffffff', '#8df0ff', [0.55, '#18a4d6'], [1, '#04202e']));
    for (let i = 0; i < 6; i++) at(c, x + dx, -14, i * PI / 3 + t * 0.2, 1, () => fill(c, `M${r * 0.42} 0 L${r} ${-r * 0.3} L${r} ${r * 0.2}Z`, 'rgba(0,20,32,.5)'));
    circle(c, x + dx - r * 0.3, -14 - r * 0.34, r * 0.18, '#fff'); c.restore();
    at(c, x, -14 - r - 7 + s.m.brow, s.m.tilt * (x < 0 ? -1 : 1) * 0.8, 1, () => { rrect(c, -r * 0.9, -4, r * 1.8, 8, 4, '#2c3e4d'); line(c, [[-r * 0.8, -2.5], [r * 0.7, -2.5]], '#a9bccb', 1.4); });
    glow(c, x + dx, -14, r * 1.8, '#3fd0ff', 0.35);
  }
  // mouth grille
  rrect(c, -40, 36, 80, 28, 8, '#101a21');
  for (let i = 0; i < 9; i++) {
    const h = 3 + 19 * s.talk * abs(sin(t * 13 + i * 1.3)) + max(0, s.m.smile) * (abs(i - 4) * 0.5);
    rrect(c, -35 + i * 8, 50 - h / 2, 5.4, h, 2, i % 2 ? '#59f2c0' : '#2fb98d');
  }
  c.restore();
}

// ---- Auntie Ballast, the dispatcher: a large, kind amphibian ----------------------------------
function ballast(c, k, s) {
  const { t, look } = s, o = s.talk * 20, l = look * 8;
  c.save(); c.translate(0, s.breathe * 2);
  const body = 'M-90 120 C-150 140 -190 200 -196 330 L196 330 C190 200 150 140 90 120Z';
  fill(c, body, lin(c, -180, 120, 180, 320, shade(k.suit, 0.2), k.suit, shade(k.suit, -0.55)));
  stroke(c, body, 'rgba(0,0,0,.55)', 3);
  fill(c, 'M-90 118 C-60 190 60 190 90 118 C110 124 122 132 128 140 C80 232 -80 232 -128 140 C-122 132 -110 124 -90 118Z', lin(c, 0, 120, 0, 220, '#fff1d6', '#d7b98a')); // shawl collar
  for (let i = -6; i <= 6; i++) stroke(c, `M${i * 15} ${188 - i * i * 1.9} q${i} 12 ${i * 1.6} 20`, '#a8854f', 1.6, 0.7);
  for (const [x, y] of [[-150, 230], [-120, 280], [150, 230], [120, 280], [-40, 290], [40, 290]]) { circle(c, x, y, 9, '#ffd36b', 0.8); for (let i = 0; i < 5; i++) circle(c, x + cos(i * 1.257) * 11, y + sin(i * 1.257) * 11, 6, '#ffb0c0', 0.75); circle(c, x, y, 5, '#ffd36b'); }
  for (let i = -5; i <= 5; i++) { circle(c, i * 17, 172 - i * i * 2.1, 8, rad(c, i * 17 - 2, 170 - i * i * 2.1, 1, 9, '#fff', '#dff2ff', '#86a3bd')); }
  c.restore();
  c.save(); c.translate(look * 4, s.breathe * 1.3); c.rotate(look * 0.03 + sin(t * 0.7) * 0.015);
  const head = `M-112 26 C-120 -14 -96 -52 -58 -58 C-30 -64 30 -64 58 -58 C96 -52 120 -14 112 26 C108 ${88 + o * 0.6} 60 ${122 + o * 0.6} 0 ${122 + o * 0.6} C-60 ${122 + o * 0.6} -108 ${88 + o * 0.6} -112 26Z`;
  const hp = new Path2D(head);
  // eye domes
  for (const d of [-1, 1]) { const x = d * 58; circle(c, x, -52, 42, lin(c, x - 40, -90, x + 40, 0, shade(k.skin, 0.35), k.skin, k.deep)); ring(c, x, -52, 42, shade(k.deep, -0.5), 2.4); }
  fill(c, hp, lin(c, -100, -60, 100, 110, shade(k.skin, 0.32), k.skin, [0.7, mix(k.skin, k.deep, 0.5)], [1, k.deep]));
  c.save(); c.clip(hp);
  fill(c, `M-96 ${70 + o * 0.4} C-50 ${104 + o * 0.5} 50 ${104 + o * 0.5} 96 ${70 + o * 0.4} L96 170 L-96 170Z`, lin(c, 0, 80, 0, 130, '#e8f2b4', '#9dc06a'), 0.75);
  const r = rng(21);
  for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 210, y = -50 + r() * 130, q = 2 + r() * 7; ell(c, x + l * 0.6, y, q, q * 0.8, rgba(shade(k.deep, -0.1), 0.35)); circle(c, x + l * 0.6 - q * 0.3, y - q * 0.3, q * 0.35, 'rgba(230,255,200,.45)'); }
  for (const d of [-1, 1]) circle(c, d * 80, 44, 24, rad(c, d * 80, 44, 1, 24, 'rgba(255,120,120,.4)', 'rgba(255,120,120,0)'));
  stroke(c, hp, s.rim, 9, 0.3); c.restore();
  stroke(c, hp, shade(k.deep, -0.5), 2.6);
  // eyes
  const bl = blinkOf(t, 5) * min(1.1, s.m.open);
  for (const d of [-1, 1]) {
    const x = d * 58 + l * 0.5, y = -54;
    circle(c, x, y, 31, rad(c, x - 6, y - 8, 2, 34, '#fff6c8', k.eye, '#b8651a')); ring(c, x, y, 31, '#3a2a0a', 2.4);
    ell(c, x + l, y, 17, 8.5, '#0a0a08'); circle(c, x + l - 8, y - 9, 6, '#fff', 0.95); circle(c, x + l + 9, y + 7, 3, '#fff', 0.6);
    c.save(); c.beginPath(); c.arc(x, y, 33, 0, TAU); c.clip();
    const lid = -34 + 68 * (1 - clamp(bl, 0, 1)) + (s.m.tilt < 0 ? 6 : 0) + 4;
    c.fillStyle = lin(c, 0, y - 34, 0, y + 20, shade(k.skin, 0.15), mix(k.skin, k.deep, 0.5)); c.fillRect(x - 36, y - 36, 72, lid + 6);
    c.fillStyle = rgba('#7a5bd0', 0.45); c.fillRect(x - 36, y - 36, 72, lid + 6); line(c, [[x - 34, y - 30 + lid], [x + 34, y - 30 + lid]], '#1c2a14', 3); c.restore();
    for (let i = -1; i <= 1; i++) line(c, [[x + d * 24 + i * 5, y - 22 + i * 4], [x + d * 34 + i * 7, y - 33 + i * 3]], '#1c2a14', 2.6);
  }
  circle(c, -9 + l, 6, 3, '#24421f'); circle(c, 9 + l, 6, 3, '#24421f');
  // wide mouth
  const sm = s.m.smile * 12;
  if (o > 2) {
    const p = new Path2D(`M${-66 + l} ${46 - sm} C-30 58 30 58 ${66 + l} ${46 - sm} C40 ${66 + o * 1.5} -40 ${66 + o * 1.5} ${-66 + l} ${46 - sm}Z`);
    fill(c, p, '#4a1024'); c.save(); c.clip(p); ell(c, l, 74 + o, 36, 18, '#f07a8a'); c.restore(); stroke(c, p, '#b32a52', 5);
  } else stroke(c, new Path2D(`M${-66 + l} ${46 - sm} C-30 ${58 + sm * 0.4} 30 ${58 + sm * 0.4} ${66 + l} ${46 - sm}`), '#b32a52', 6);
  // curlers and headset
  for (let i = -2; i <= 2; i++) at(c, i * 24, -84 - (4 - i * i) * 5, i * 0.18, 1, () => { rrect(c, -13, -13, 26, 24, 9, lin(c, -12, -12, 12, 12, '#ffc7dc', '#e2588e', '#8f2553')); for (let j = -1; j <= 1; j++) line(c, [[-11, j * 7], [11, j * 7]], 'rgba(255,255,255,.55)', 1.4); });
  stroke(c, 'M-108 10 C-122 -90 -70 -128 0 -128 C70 -128 122 -90 108 10', '#262c36', 8); stroke(c, 'M-106 0 C-118 -88 -68 -124 0 -124', '#7b8796', 2);
  for (const d of [-1, 1]) { ell(c, d * 112, 20, 17, 27, lin(c, d * 112 - 16, 0, d * 112 + 16, 40, '#5e6a79', '#191e26')); ell(c, d * 114, 20, 8, 15, '#d8435f'); }
  stroke(c, `M-114 40 C-112 92 -80 ${96 + o * 0.5} -48 ${88 + o * 0.5}`, '#2c333e', 5); ell(c, -44, 87 + o * 0.5, 11, 7, '#11151b');
  c.restore();
}

/** A little full-body figure (about 24 units high): the stranded miners. */
export function miner(c, t, seed, panic) {
  const w = panic ? sin(t * 14) : sin(t * 5 + seed), leg = panic ? sin(t * 16) * 4 : 0;
  const suit = ['#ffb03a', '#58c7ff', '#ff6f8f', '#9be36a'][seed % 4];
  c.lineCap = c.lineJoin = 'round';
  line(c, [[-2.6, 3], [-3 - leg * 0.5, 7], [-3.4 - leg, 10.5]], shade(suit, -0.4), 3); line(c, [[2.6, 3], [3 + leg * 0.5, 7], [3.4 + leg, 10.5]], shade(suit, -0.25), 3);
  line(c, [[-5 - leg, 10.8], [-1.6 - leg, 10.8]], '#1c1f27', 2.4); line(c, [[1.8 + leg, 10.8], [5.2 + leg, 10.8]], '#1c1f27', 2.4);
  rrect(c, -7.2, -4.5, 4, 8, 1.6, '#66717f');
  rrect(c, -5, -5.4, 10, 10.4, 3.4, lin(c, -5, -5, 5, 5, shade(suit, 0.35), suit, shade(suit, -0.4)));
  line(c, [[-4.6, 1.8], [4.6, 1.8]], '#2a2d36', 1.8); circle(c, 0, 1.8, 1.2, '#ffe08a');
  line(c, [[4.4, -3.4], [8.4, -6 - w * 2], [9.6, -11 - w * 2.4]], shade(suit, -0.05), 2.8); circle(c, 9.8, -12 - w * 2.4, 1.8, '#f0f3f6');
  line(c, [[-4.4, -3.4], [-7.8, -6 + w * 2], [-9, -10.6 + w * 2.4]], shade(suit, -0.3), 2.8); circle(c, -9.2, -11.6 + w * 2.4, 1.8, '#d9dee4');
  circle(c, 0, -9.4, 5.7, lin(c, -5, -14, 5, -4, '#ffffff', '#c3ccd6', '#7c8896'));
  ell(c, 1, -9.2, 4.1, 3.5, lin(c, -3, -12, 4, -6, '#ffd9b8', '#c98762')); circle(c, -0.2, -9.4, 0.7, '#1a1a1a'); circle(c, 2.6, -9.4, 0.7, '#1a1a1a');
  if (panic || w > 0.3) ell(c, 1.3, -7.4, 1, 0.9, '#6b2020'); else line(c, [[0.4, -7.6], [2.2, -7.6]], '#7a3a2a', 0.6);
  stroke(c, 'M-2 -12 Q1 -14 4 -11.4', 'rgba(255,255,255,.8)', 0.8); ring(c, 1, -9.2, 4.3, 'rgba(255,255,255,.35)', 0.6);
  circle(c, 0, -15, 1.3, '#fff3b0'); glow(c, 0, -15, 9, '#fff0a0', 0.6);
}
