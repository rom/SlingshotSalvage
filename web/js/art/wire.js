// A drawing context that turns painted art into glowing line art. The retro
// themes hand it to the very same drawing code the modern theme uses: every
// filled shape becomes a black shape with a bright outline, the way the
// vector monitors of 1982 (and the BBC Micro in 1986) would have shown it.
const cache = new Map();
function parse(s) {
  if (s[0] === '#') { const n = parseInt(s.length === 4 ? s.slice(1).replace(/./g, '$&$&') : s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 1]; }
  const m = s.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : [255, 255, 255, 1];
}
const MODES = {
  vector: ([r, g, b]) => { const m = Math.max(r, g, b, 1), k = 255 / m; return [r * k, g * k, b * k].map((v) => 255 * Math.pow(v / 255, 1.6)); },
  amber: ([r, g, b]) => { const l = Math.min(1, (r * 0.3 + g * 0.59 + b * 0.11) / 170); return [255 * (0.35 + 0.65 * l), 176 * (0.3 + 0.7 * l), 20 + 60 * l * l]; },
  beeb: ([r, g, b]) => { const m = Math.max(r, g, b, 1); return [r, g, b].map((v) => (v > m * 0.62 ? 255 : 0)); },
};
class Grad { constructor() { this.s = []; } addColorStop(o, c) { this.s.push(c); } }

export class WireCtx {
  constructor(real, mode, lw = 1.15) {
    this.r = real; this.mode = mode; this.wire = mode; this.lw = lw; this.f = '#000'; this.s = '#fff'; this.w = 1; this.stack = [];
  }
  map(style) {
    let key = style, best;
    if (style instanceof Grad) key = style.k || (style.k = style.s.join('|'));
    if (typeof key !== 'string') return null;
    const id = this.mode + key; let v = cache.get(id);
    if (v !== undefined) return v;
    best = null; let score = -1;
    for (const c of style instanceof Grad ? style.s : [style]) {
      const p = parse(c), hi = Math.max(p[0], p[1], p[2]), sat = hi - Math.min(p[0], p[1], p[2]), q = (hi * 0.5 + sat) * p[3];
      if (q > score) { score = q; best = p; }
    }
    if (!best || Math.max(best[0], best[1], best[2]) < 70 || best[3] < 0.3) v = null;
    else v = `rgb(${MODES[this.mode](best).map((x) => Math.round(x)).join(',')})`;
    if (cache.size > 4000) cache.clear();
    cache.set(id, v); return v;
  }
  set fillStyle(v) { this.f = v; } get fillStyle() { return this.f; }
  set strokeStyle(v) { this.s = v; } get strokeStyle() { return this.s; }
  set lineWidth(v) { this.w = v; } get lineWidth() { return this.w; }
  save() { this.stack.push([this.f, this.s, this.w]); this.r.save(); }
  restore() { const q = this.stack.pop(); if (q) [this.f, this.s, this.w] = q; this.r.restore(); }
  createLinearGradient() { return new Grad(); }
  createRadialGradient() { return new Grad(); }
  fill(p, rule) {
    const c = this.map(this.f), r = this.r;
    if (typeof this.f === 'string' && this.f[0] === 'r' && parse(this.f)[3] < 0.5) return;
    r.fillStyle = '#000'; p instanceof Path2D ? r.fill(p, rule || 'nonzero') : r.fill();
    if (c) { r.strokeStyle = c; r.lineWidth = this.lw; p instanceof Path2D ? r.stroke(p) : r.stroke(); }
  }
  stroke(p) { const c = this.map(this.s); if (!c) return; const r = this.r; r.strokeStyle = c; r.lineWidth = Math.min(this.w, this.lw * 1.5); p ? r.stroke(p) : r.stroke(); }
  fillRect(x, y, w, h) { const c = this.map(this.f); if (c && Math.abs(w * h) > 40) { this.r.strokeStyle = c; this.r.lineWidth = this.lw; this.r.strokeRect(x, y, w, h); } }
  strokeRect(x, y, w, h) { const c = this.map(this.s); if (c) { this.r.strokeStyle = c; this.r.lineWidth = this.lw; this.r.strokeRect(x, y, w, h); } }
  drawImage(img, ...a) { if (img.wire) this.r.drawImage(img, ...a); }
}
for (const k of ['translate', 'rotate', 'scale', 'transform', 'setTransform', 'getTransform', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'clip', 'setLineDash', 'clearRect']) {
  WireCtx.prototype[k] = function (...a) { return this.r[k](...a); };
}
for (const k of ['globalAlpha', 'globalCompositeOperation', 'lineCap', 'lineJoin', 'lineDashOffset', 'filter']) {
  Object.defineProperty(WireCtx.prototype, k, { get() { return this.r[k]; }, set(v) { this.r[k] = v; } });
}
