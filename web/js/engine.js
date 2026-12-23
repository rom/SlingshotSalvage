// The bridge to the simulation core (WebAssembly, built from sim/ in Go).
// JavaScript sends inputs, asks for ticks and reads a flat snapshot; the
// layout is documented in sim/snapshot.go.
export const IN = { LEFT: 1, RIGHT: 2, THRUST: 4, FIRE: 8, SHIELD: 16, HOOK: 32, AIMED: 64 };
export const K = { TURRET: 1, FUEL: 2, REACTOR: 3, CORE: 4, BOULDER: 5, GATE: 6, BULKHEAD: 7, TRAP: 8, SWITCH: 9, DRONE: 10, MINE: 11, SILO: 12, LASER: 13, MAGNET: 14, MINER: 15, ICICLE: 16, HOLE: 17, FAN: 18, LAMP: 19, GEM: 20, BOSS: 21, STAND: 22 };
export const EV = { SHOOT: 1, ENEMY: 2, SPARK: 3, BOOM: 4, BIGBOOM: 5, WALL: 6, HOOK: 7, CUT: 8, PICKUP: 9, SHIELD: 10, DOOR: 11, SWITCH: 12, ALARM: 13, BEEP: 14, BOSSHIT: 15, PLING: 16, BOSSDIE: 17, WIN: 18, DIE: 19, RESPAWN: 20, SPLASH: 21, ICICLE: 22, MINER: 23, GEM: 24, FLIP: 25, COREWALL: 26, LAUNCH: 27, LOADHIT: 28, CRUMBLE: 29, BOSSACT: 30, FLIPWARN: 31, LOST: 32 };

let core = null, loading = null;
export let info = null;

export function loadCore(onProgress) {
  if (loading) return loading;
  loading = (async () => {
    await new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'wasm/wasm_exec.js'; s.onload = ok; s.onerror = () => bad(new Error('wasm_exec.js')); document.head.append(s); });
    const go = new globalThis.Go(), ready = new Promise((ok) => { window.onSlingshotCore = ok; });
    const res = await fetch('wasm/game.wasm'); if (!res.ok) throw new Error('game.wasm ' + res.status);
    const total = +res.headers.get('X-Uncompressed-Length') || 4.9e6; let got = 0, body = res;
    if (res.body && onProgress) {
      const rd = res.body.getReader();
      body = new Response(new ReadableStream({ async pull(c) { const { done, value } = await rd.read(); if (done) { c.close(); return; } got += value.length; onProgress(Math.min(1, got / total)); c.enqueue(value); } }), { headers: { 'Content-Type': 'application/wasm' } });
    }
    let inst;
    try { inst = (await WebAssembly.instantiateStreaming(body, go.importObject)).instance; } catch (e) {
      const r2 = await fetch('wasm/game.wasm'); inst = (await WebAssembly.instantiate(await r2.arrayBuffer(), go.importObject)).instance;
    }
    go.run(inst); await ready; core = window.SlingshotCore; info = JSON.parse(core.info());
    return core;
  })();
  return loading;
}
export const levelJSON = (id) => JSON.parse(core.level(id));
/** Validate an editor level; returns { level } or { error }. */
export function checkLevel(level) { const r = core.check(typeof level === 'string' ? level : JSON.stringify(level)); return typeof r === 'string' ? { level: JSON.parse(r) } : r || { error: 'bad level' }; }

const bytes = new Uint8Array(1 << 18), F = new Float32Array(bytes.buffer);

/** One running game. Only one exists at a time in the core. */
export class Game {
  constructor(opts) {
    const g = core.start(JSON.stringify(opts)); if (typeof g !== 'string') throw new Error((g && g.error) || 'start');
    this.opts = opts; this.geo = JSON.parse(g); this.acc = 0; this.snap = null; this.alpha = 0; this.read();
  }
  /** Run n ticks with inputs [[bits, aim], [bits, aim]]. */
  tick(n, a, b) { core.step(n, a[0], a[1], b ? b[0] : 0, b ? b[1] : 0); }
  /** Advance by dt seconds (local play). Returns the number of ticks. */
  advance(dt, input) {
    this.acc += Math.min(dt, 0.1) * 60; let n = Math.floor(this.acc); this.acc -= n; if (n > 0) { const i = input(); this.tick(n, i[0], i[1]); this.read(); } this.alpha = this.acc / 60; return n;
  }
  finish() { return JSON.parse(core.finish()); }
  hash() { return core.hash(); }
  read() {
    core.read(bytes); let o = 0; const h = F, s = { ships: [], ents: [], shots: [], evs: this.pending || [] };
    [s.tick, s.state, s.stateT, s.time, s.score, s.lives, s.fuse, s.gx, s.gy, s.flipT, s.waterY, s.shake] = h; const nS = h[12], nE = h[13], nB = h[14], nV = h[15];
    s.coreHP = h[16]; s.coreID = h[17]; s.hookable = h[18]; s.towed = h[19]; s.miners = h[20]; s.minersMax = h[21]; s.gems = h[22]; s.gemsMax = h[23]; o = 24;
    for (let i = 0; i < nS; i++, o += 20) s.ships.push({ x: F[o], y: F[o + 1], ang: F[o + 2], vx: F[o + 3], vy: F[o + 4], hull: F[o + 5], hullMax: F[o + 6], fuel: F[o + 7], fuelMax: F[o + 8], thrust: F[o + 9], shield: F[o + 10], alive: F[o + 11], cable: F[o + 12], len: F[o + 13], invuln: F[o + 14], respawn: F[o + 15], spin: F[o + 16], tension: F[o + 17], inWater: F[o + 18] });
    for (let i = 0; i < nE; i++, o += 16) s.ents.push({ kind: F[o], id: F[o + 1], x: F[o + 2], y: F[o + 3], ang: F[o + 4], vx: F[o + 5], vy: F[o + 6], nx: F[o + 7], ny: F[o + 8], hp: F[o + 9], hpMax: F[o + 10], state: F[o + 11], t: F[o + 12], a: F[o + 13], b: F[o + 14], r: F[o + 15] });
    for (let i = 0; i < nB; i++, o += 5) s.shots.push({ x: F[o], y: F[o + 1], vx: F[o + 2], vy: F[o + 3], kind: F[o + 4] });
    for (let i = 0; i < nV; i++, o += 4) s.evs.push({ kind: F[o], x: F[o + 1], y: F[o + 2], a: F[o + 3] });
    this.pending = s.evs; this.snap = s; return s;
  }
  /** Events since the last call. */
  events() { const e = this.snap.evs; this.pending = null; this.snap.evs = []; return e; }
}
