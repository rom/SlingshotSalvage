// Online co-op in lockstep. Both browsers run the same simulation and swap
// only their inputs, a few ticks ahead; a hash every two seconds catches any
// difference. The server just relays the messages.
export const DELAY = 6; // ticks between pressing a key and seeing it
export class Link {
  constructor(on) { this.on = on; this.ws = null; this.me = 0; this.reset(0); }
  open(code) {
    const u = new URL('api/coop' + (code ? '?room=' + encodeURIComponent(code) : ''), location.href); u.protocol = u.protocol.replace('http', 'ws'); this.ws = new WebSocket(u); let ok = false;
    this.ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } ok = true; this.handle(m); }; this.ws.onclose = () => { if (this.ws) { this.ws = null; this.on(ok ? 'lost' : 'none'); } };
  }
  close() { const w = this.ws; this.ws = null; if (w) w.close(); }
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  handle(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'i') { if (m.g !== this.gen || !Array.isArray(m.b) || !Number.isInteger(m.n)) return; m.b.slice(0, 40).forEach((v, i) => { if (Array.isArray(v)) this.theirs.set(m.n + i, [v[0] & 127, v[1] & 255]); }); return; }
    if (m.t === 'h') { if (m.g === this.gen) { this.hashes.set(m.n, m.h); this.compare(m.n); } return; } if (m.t === 'peer') this.me = m.you; this.on(m.t, m);
  }
  /** Start of a level: both sides use the same generation number. */
  reset(gen) { this.gen = gen; this.mine = new Map(); this.theirs = new Map(); this.hashes = new Map(); this.own = new Map(); this.tick = 0; this.out = []; this.outAt = DELAY; for (let i = 0; i < DELAY; i++) { this.mine.set(i, [0, 0]); this.theirs.set(i, [0, 0]); } this.sampled = DELAY; }
  compare(n) { const a = this.own.get(n), b = this.hashes.get(n); if (a !== undefined && b !== undefined) { this.own.delete(n); this.hashes.delete(n); if (a !== b) this.on('desync'); } }
  /** Run as many of n wanted ticks as both inputs allow. */
  advance(game, n, sample) {
    let ran = 0; for (; ran < n; ran++) {
      if (this.sampled <= this.tick + DELAY) { const v = sample(); this.mine.set(this.sampled++, v); this.out.push(v); if (this.out.length >= 3) this.flush(); }
      const a = this.mine.get(this.tick), b = this.theirs.get(this.tick); if (!a || !b) { this.flush(); break; } this.mine.delete(this.tick); this.theirs.delete(this.tick); game.tick(1, this.me ? b : a, this.me ? a : b); this.tick++; if (this.tick % 120 === 0) { const h = game.hash(); this.own.set(this.tick, h); this.send({ t: 'h', g: this.gen, n: this.tick, h }); this.compare(this.tick); }
    } return ran;
  }
  flush() { if (!this.out.length) return; this.send({ t: 'i', g: this.gen, n: this.outAt, b: this.out }); this.outAt += this.out.length; this.out = []; }
}
