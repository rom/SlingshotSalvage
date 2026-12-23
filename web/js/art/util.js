// Small helpers for canvas vector art. Shapes are SVG path strings, cached
// as Path2D objects.
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const { sin, cos, abs, max, min, PI, floor, hypot, atan2 } = Math;

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const paths = new Map();
export function P(d) {
  let p = paths.get(d);
  if (!p) { p = new Path2D(d); paths.set(d, p); }
  return p;
}
export function fill(c, d, style, alpha = 1) {
  c.globalAlpha *= alpha; c.fillStyle = style;
  c.fill(typeof d === 'string' ? P(d) : d);
  if (alpha !== 1) c.globalAlpha /= alpha;
}
export function stroke(c, d, style, w = 1, alpha = 1) {
  c.globalAlpha *= alpha; c.strokeStyle = style; c.lineWidth = w;
  c.stroke(typeof d === 'string' ? P(d) : d);
  if (alpha !== 1) c.globalAlpha /= alpha;
}
export function lin(c, x0, y0, x1, y1, ...stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)));
  return g;
}
export function rad(c, x, y, r0, r1, ...stops) {
  const g = c.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)));
  return g;
}
export function circle(c, x, y, r, style, alpha = 1) {
  if (r <= 0) return;
  c.globalAlpha *= alpha; c.fillStyle = style; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  if (alpha !== 1) c.globalAlpha /= alpha;
}
export function ring(c, x, y, r, style, w = 1, a0 = 0, a1 = TAU) {
  if (r <= 0) return;
  c.strokeStyle = style; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke();
}
export function ell(c, x, y, rx, ry, style, rot = 0) {
  c.fillStyle = style; c.beginPath(); c.ellipse(x, y, max(rx, 0.01), max(ry, 0.01), rot, 0, TAU); c.fill();
}
export function line(c, pts, style, w = 1) {
  c.strokeStyle = style; c.lineWidth = w; c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.stroke();
}
export function rrect(c, x, y, w, h, r, style) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (style) { c.fillStyle = style; c.fill(); }
}
/** Run f with translate/rotate/scale applied. */
export function at(c, x, y, rot, s, f) {
  c.save(); c.translate(x, y); if (rot) c.rotate(rot);
  if (s !== 1) Array.isArray(s) ? c.scale(s[0], s[1]) : c.scale(s, s);
  f(); c.restore();
}
export function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const p = hex(a), q = hex(b);
  return '#' + p.map((v, i) => Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0')).join('');
}
export const shade = (a, k) => (k < 0 ? mix(a, '#000000', -k) : mix(a, '#ffffff', k));
export function rgba(h, a) { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; }
export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
/** Soft additive glow; sprites are cached per colour. */
const glows = new Map();
export function glow(c, x, y, r, color, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  let s = glows.get(color);
  if (!s) {
    s = makeCanvas(128, 128);
    const g = s.getContext('2d');
    g.fillStyle = rad(g, 64, 64, 0, 64, [0, rgba(color, 1)], [0.18, rgba(color, 0.55)], [0.5, rgba(color, 0.14)], [1, rgba(color, 0)]);
    g.fillRect(0, 0, 128, 128);
    glows.set(color, s);
  }
  const op = c.globalCompositeOperation, a = c.globalAlpha;
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * min(alpha, 1);
  c.drawImage(s, x - r, y - r, r * 2, r * 2);
  c.globalCompositeOperation = op; c.globalAlpha = a;
}
