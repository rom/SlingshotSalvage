// All sound is synthesised: effects, engine loops, babble voices, and a
// sequencer that composes a different tune for every level. A moon sets the
// scale, tempo and instruments; the level number seeds melody and groove.
import { rng } from './art/util.js';
let ac = null, master, music, sfx, voice, echo, noise, vol = { music: 0.6, sfx: 0.8, voice: 0.7 }, song = null, timer = 0, duck;
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ac = new A({ latencyHint: 'interactive' }); } catch { return; }
  master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ac.destination);
  const bus = (to) => { const g = ac.createGain(); g.connect(to); return g; }; duck = bus(master); music = bus(duck); sfx = bus(master); voice = bus(master);
  echo = ac.createDelay(1); echo.delayTime.value = 0.33; const fb = ac.createGain(); fb.gain.value = 0.36; const lp = ac.createBiquadFilter(); lp.frequency.value = 2400; echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(music);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  volumes(vol); if (song) { const s = song; song = null; play(s.id, s.moon, s.kind); }
}
export function volumes(v) { vol = { ...vol, ...v }; if (!ac) return; music.gain.setTargetAtTime(vol.music * vol.music * 0.62, ac.currentTime, 0.05); sfx.gain.setTargetAtTime(vol.sfx * vol.sfx * 0.9, ac.currentTime, 0.05); voice.gain.setTargetAtTime(vol.voice * vol.voice * 0.7, ac.currentTime, 0.05); }
export const suspend = (on) => { if (ac) on ? ac.suspend() : ac.resume(); };

// --- building blocks ---------------------------------------------------------------
function env(t, a, d, g, to) { const n = ac.createGain(); n.gain.setValueAtTime(0.0001, t); n.gain.exponentialRampToValueAtTime(Math.max(g, 0.0002), t + a); n.gain.exponentialRampToValueAtTime(0.0001, t + a + d); n.connect(to); return n; }
function tone(t, f, d, g, type = 'square', o = {}) { const s = ac.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.dt || d)); if (o.det) s.detune.value = o.det; let n = env(t, o.a || 0.004, d, g, o.out || sfx); if (o.cut) { const q = ac.createBiquadFilter(); q.type = o.ft || 'lowpass'; q.frequency.setValueAtTime(o.cut, t); if (o.cut2) q.frequency.exponentialRampToValueAtTime(o.cut2, t + d); q.Q.value = o.q || 1; q.connect(n); n = q; } s.connect(n); s.start(t); s.stop(t + d + 0.1 + (o.a || 0)); return s; }
function hiss(t, d, g, f, type = 'lowpass', o = {}) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const q = ac.createBiquadFilter(); q.type = type; q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d); q.Q.value = o.q || 0.8; s.connect(q); q.connect(env(t, o.a || 0.003, d, g, o.out || sfx)); s.start(t, Math.random()); s.stop(t + d + 0.1 + (o.a || 0)); }

const FX = {
  shoot: (t) => { tone(t, 1300, 0.11, 0.13, 'square', { to: 280 }); hiss(t, 0.04, 0.06, 5000, 'highpass'); },
  enemy: (t, k) => { tone(t, 520, 0.16, 0.12 * k, 'sawtooth', { to: 130, cut: 2200 }); },
  spark: (t, k) => hiss(t, 0.07, 0.1 * k, 4200, 'highpass'),
  boom: (t, k) => { hiss(t, 0.55, 0.6 * k, 1400, 'lowpass', { to: 90 }); tone(t, 150, 0.4, 0.5 * k, 'sine', { to: 34 }); },
  bigboom: (t) => { hiss(t, 1.7, 0.95, 2200, 'lowpass', { to: 50 }); tone(t, 120, 1.3, 0.8, 'sine', { to: 24 }); hiss(t + 0.12, 1.1, 0.4, 700, 'bandpass', { to: 120 }); },
  wall: (t, k) => { tone(t, 130, 0.13, 0.4 * k, 'triangle', { to: 50 }); hiss(t, 0.1, 0.3 * k, 900); },
  corewall: (t, k) => { for (const f of [410, 667, 1093]) tone(t, f, 0.4, 0.11 * k, 'sine'); hiss(t, 0.06, 0.25 * k, 1500); },
  hook: (t) => { tone(t, 220, 0.07, 0.25, 'square'); for (const [f, d] of [[880, 0.03], [1320, 0.09]]) tone(t + d, f, 0.22, 0.14, 'triangle'); hiss(t, 0.05, 0.2, 3000, 'bandpass'); },
  cut: (t) => { tone(t, 1900, 0.2, 0.18, 'sawtooth', { to: 160, cut: 3500 }); hiss(t, 0.09, 0.22, 3500, 'highpass'); },
  pickup: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.055, f, 0.16, 0.13, 'square', { cut: 3200 })),
  gem: (t) => [1319, 1760, 2637].forEach((f, i) => tone(t + i * 0.05, f, 0.24, 0.1, 'triangle')),
  miner: (t) => [392, 523, 659, 1047].forEach((f, i) => tone(t + i * 0.08, f, 0.14, 0.12, 'square', { cut: 2400 })),
  shield: (t) => { tone(t, 640, 0.2, 0.2, 'sine', { to: 1500 }); tone(t, 320, 0.2, 0.1, 'sawtooth', { to: 900, cut: 1800 }); },
  door: (t) => { hiss(t, 0.7, 0.28, 420, 'bandpass', { a: 0.05 }); tone(t, 62, 0.7, 0.3, 'sawtooth', { cut: 300 }); tone(t + 0.66, 90, 0.16, 0.5, 'sine', { to: 40 }); },
  switch: (t) => { tone(t, 440, 0.07, 0.2); tone(t + 0.09, 880, 0.18, 0.2); },
  alarm: (t) => { for (let i = 0; i < 4; i++) tone(t + i * 0.36, 740, 0.32, 0.2, 'sawtooth', { to: 490, cut: 2600 }); },
  beep: (t, k) => tone(t, k > 1.4 ? 1760 : 1175, 0.09, 0.2, 'square', { cut: 4000 }),
  bosshit: (t) => { hiss(t, 0.7, 0.7, 2600, 'lowpass', { to: 120 }); for (const f of [98, 147, 233, 370]) tone(t, f, 0.75, 0.2, 'sawtooth', { to: f * 0.6, cut: 2400, cut2: 200 }); },
  pling: (t) => { tone(t, 2350, 0.13, 0.12, 'triangle'); tone(t, 3300, 0.09, 0.07, 'sine'); },
  win: (t) => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.11, f, 0.32, 0.15, 'square', { cut: 3000 }); tone(t + i * 0.11, f / 2, 0.3, 0.13, 'triangle'); }); },
  die: (t) => { FX.boom(t, 1.2); tone(t, 700, 0.9, 0.22, 'sawtooth', { to: 50, cut: 2000 }); },
  lost: (t) => [392, 370, 349, 262].forEach((f, i) => tone(t + i * 0.24, f, 0.5, 0.17, 'sawtooth', { cut: 1300 })),
  respawn: (t) => tone(t, 200, 0.5, 0.17, 'triangle', { to: 1200 }),
  splash: (t) => { hiss(t, 0.45, 0.34, 1900, 'bandpass', { to: 500 }); },
  icicle: (t) => { for (const f of [2093, 2794, 3520]) tone(t + Math.random() * 0.05, f, 0.22, 0.07, 'sine'); hiss(t, 0.12, 0.12, 6000, 'highpass'); },
  flip: (t) => { tone(t, 90, 0.8, 0.4, 'sine', { to: 480 }); hiss(t, 0.6, 0.2, 300, 'bandpass', { to: 2600 }); },
  flipwarn: (t) => { for (let i = 0; i < 3; i++) tone(t + i * 0.16, 990, 0.08, 0.14); },
  launch: (t) => hiss(t, 0.8, 0.38, 500, 'bandpass', { to: 2400 }),
  crumble: (t) => { FX.boom(t, 1.3); for (let i = 0; i < 6; i++) hiss(t + 0.1 + i * 0.07, 0.1, 0.25, 500 + Math.random() * 900); },
  loadhit: (t) => { tone(t, 180, 0.25, 0.55, 'sine', { to: 50 }); for (const f of [523, 811]) tone(t, f, 0.3, 0.12, 'triangle'); },
  bossact: (t, k) => { tone(t, 60 + k * 14, 0.75, 0.36, 'sawtooth', { to: 180 + k * 22, cut: 500, cut2: 1800, q: 5 }); },
  star: (t, k) => { tone(t, 784 * k, 0.3, 0.16, 'square', { cut: 3500 }); tone(t + 0.05, 1568 * k, 0.4, 0.1, 'triangle'); },
  move: (t) => tone(t, 660, 0.04, 0.07, 'square', { cut: 2000 }), ok: (t) => { tone(t, 660, 0.06, 0.1); tone(t + 0.05, 990, 0.1, 0.1); }, back: (t) => tone(t, 440, 0.09, 0.1, 'square', { to: 250 }), count: (t) => tone(t, 1500, 0.03, 0.05),
};
const lastAt = {};
export function fx(name, k = 1) { if (!ac || ac.state !== 'running' || !FX[name]) return; const t = ac.currentTime; if (t - (lastAt[name] || -1) < 0.035) return; lastAt[name] = t; FX[name](t + 0.001, Math.min(1.6, k)); if (['bigboom', 'bosshit', 'alarm'].includes(name)) { duck.gain.setTargetAtTime(0.35, t, 0.02); duck.gain.setTargetAtTime(1, t + 0.6, 0.4); } }

// engine, shield and cable loops
let loops = null;
function makeLoops() { const mk = (f, type, q) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(sfx); s.start(); return { g, b }; }; const os = (f, type) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0; o.connect(g); g.connect(sfx); o.start(); return { g, o }; }; loops = { th: mk(420, 'lowpass', 1), rum: os(52, 'triangle'), sh: os(170, 'sawtooth'), wind: mk(700, 'bandpass', 2.5), cab: os(300, 'sine') }; }
export function engine(th, sh, wind = 0, cable = 0, wet = false) { if (!ac || ac.state !== 'running') return; if (!loops) makeLoops(); const t = ac.currentTime, s = (g, v) => g.gain.setTargetAtTime(v, t, 0.04); s(loops.th.g, th * 0.34); loops.th.b.frequency.setTargetAtTime(wet ? 190 : 480 + 60 * Math.random(), t, 0.05); s(loops.rum.g, th * 0.2); s(loops.sh.g, sh * 0.05); loops.sh.o.frequency.setTargetAtTime(170 + 12 * Math.sin(t * 30), t, 0.02); s(loops.wind.g, wind * 0.13); s(loops.cab.g, Math.min(0.03, cable * 0.012)); loops.cab.o.frequency.setTargetAtTime(150 + cable * 60, t, 0.05); }

/** One syllable of babble in a character's voice. */
const VOICE = { juno: [330, 'triangle'], bo: [130, 'sawtooth'], mira: [250, 'triangle'], rivet: [520, 'square'], ballast: [175, 'sawtooth'], klamp: [98, 'sawtooth'] };
export function babble(who, ch) { if (!ac || ac.state !== 'running') return; const [f, ty] = VOICE[who] || VOICE.juno, k = 1 + ((ch.charCodeAt(0) * 7) % 9 - 4) * 0.045; tone(ac.currentTime, f * k, 0.075, 0.24, ty, { out: voice, cut: 700 + (ch.charCodeAt(0) * 53) % 1700, ft: 'bandpass', q: 3, to: f * k * 0.9 }); }

// --- the composer ----------------------------------------------------------------------
const SC = { min: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], phr: [0, 1, 3, 5, 7, 8, 10], lyd: [0, 2, 4, 6, 7, 9, 11], mix: [0, 2, 4, 5, 7, 9, 10], har: [0, 2, 3, 5, 7, 8, 11], pen: [0, 3, 5, 7, 10, 12, 15] };
const MOON = [
  { sc: 'dor', bpm: 104, root: 45, lead: 'triangle', bass: 'sine', pad: 'triangle', drum: 0.7 }, { sc: 'dor', bpm: 112, root: 45, lead: 'square', bass: 'triangle', pad: 'sawtooth', drum: 0.9 }, { sc: 'mix', bpm: 118, root: 43, lead: 'triangle', bass: 'sawtooth', pad: 'triangle', drum: 0.8 }, { sc: 'lyd', bpm: 96, root: 41, lead: 'sine', bass: 'sine', pad: 'triangle', drum: 0.6 }, { sc: 'har', bpm: 124, root: 47, lead: 'square', bass: 'square', pad: 'triangle', drum: 0.9 },
  { sc: 'phr', bpm: 116, root: 40, lead: 'sawtooth', bass: 'sawtooth', pad: 'sawtooth', drum: 1 }, { sc: 'min', bpm: 100, root: 45, lead: 'triangle', bass: 'triangle', pad: 'sine', drum: 0.6 }, { sc: 'phr', bpm: 88, root: 38, lead: 'sine', bass: 'sawtooth', pad: 'triangle', drum: 0.55 }, { sc: 'har', bpm: 128, root: 38, lead: 'sawtooth', bass: 'sawtooth', pad: 'sawtooth', drum: 1 }];
const PROG = [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 4], [0, 2, 3, 5], [0, 5, 3, 4], [0, 4, 5, 3], [0, 3, 0, 4], [0, 1, 0, 6]];
/** kind: level | boss | title | film | calm. */
export function compose(id, moon, kind) {
  const m = MOON[moon] || MOON[0], r = rng(id * 97 + moon * 13 + 7), boss = kind === 'boss', bpm = m.bpm * (boss ? 1.18 : kind === 'film' ? 0.8 : 1) + (r() - 0.5) * 10, pick = (a) => a[Math.floor(r() * a.length)];
  const prog = pick(PROG), motif = () => { const o = []; let d = Math.floor(r() * 5); for (let i = 0; i < 16; i++) { const on = i % 4 === 0 ? r() < 0.75 : i % 2 === 0 ? r() < 0.5 : r() < 0.2; if (on) { d += Math.floor(r() * 5) - 2; d = Math.max(-2, Math.min(9, d)); } o.push(on ? d : null); } return o; };
  const A = motif(), B = motif(), bassP = pick([[0, , , 0, , , 0, , 0, , , 0, , , 7, ], [0, , 0, , 0, , 0, , 0, , 0, , 0, , 0, ], [0, , , , 7, , 0, , , 0, , , 7, , 5, ], [0, , , 0, , 0, , , 0, , , 0, , 7, , 0]]), arp = pick([[0, 2, 4, 7], [0, 4, 2, 4], [7, 4, 2, 0], [0, 2, 4, 2], [0, 4, 7, 9]]), kick = pick(['x...x...x...x...', 'x..x..x...x.x...', 'x.....x.x.....x.', 'x...x..xx...x...']), snare = pick(['....x.......x...', '....x.......x..x', '....x..x....x...']), hat = pick(['x.x.x.x.x.x.x.x.', '..x...x...x...x.', 'xxx.xxx.xxx.xxx.']);
  return { id, moon, kind, bpm, m, sc: SC[m.sc], root: m.root + Math.floor(r() * 5) - 2, prog, A, B, bassP, arp, kick: boss ? 'x...x...x...x...' : kick, snare, hat: boss ? 'x.xxx.xxx.xxx.xx' : hat, step: 0, next: 0 };
}
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12), deg = (s, d) => s.root + s.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
export function play(id, moon, kind = 'level') {
  if (song && song.id === id && song.moon === moon && song.kind === kind) return; song = compose(id, moon, kind); if (!ac) return; song.next = ac.currentTime + 0.08; clearInterval(timer); timer = setInterval(pump, 40); echo.delayTime.setTargetAtTime(60 / song.bpm * 0.75, ac.currentTime, 0.1);
}
export function stop() { song = null; clearInterval(timer); }
export let tension = 0; export const setTension = (v) => { tension = v; };
function pump() { if (!song || !ac || ac.state !== 'running') return; if (song.next < ac.currentTime - 0.5) song.next = ac.currentTime + 0.05; while (song.next < ac.currentTime + 0.18) { sched(song, song.next); song.next += 60 / (song.bpm * (1 + tension * 0.14)) / 4; song.step++; } }
function sched(s, t) {
  const i = s.step % 16, bar = Math.floor(s.step / 16), sec = Math.floor(bar / 8) % 4, ch = s.prog[bar % 4], calm = s.kind === 'title' || s.kind === 'film' || s.kind === 'calm', q = 60 / s.bpm / 4, out = music, m = s.m, full = sec !== 0 || s.kind === 'boss' || bar >= 32;
  if (i === 0) for (const [k, d] of [[0, -4], [2, 3], [4, 5]]) { const f = hz(deg(s, ch + k) + 12); tone(t, f, q * 15, 0.042, m.pad, { out, a: 0.25, det: d, cut: 900 + 500 * Math.sin(bar), q: 0.7 }); tone(t, f, q * 15, 0.03, m.pad, { out, a: 0.3, det: -d - 7, cut: 1200 }); }
  const b = s.bassP[i]; if (b !== undefined && (!calm || i % 8 === 0)) tone(t, hz(deg(s, ch) - 12 + (b === 7 ? 12 : b)), q * 1.8, 0.24, m.bass, { out, cut: 700, cut2: 160, q: 3 });
  if (full || calm) { const a = s.arp[i % 4]; if (!calm || i % 2 === 0) tone(t, hz(deg(s, ch + a) + 24), q * 1.3, 0.05, 'square', { out: i % 4 === 3 ? echo : out, cut: 1100 + 900 * (0.5 + 0.5 * Math.sin(s.step * 0.05)), q: 4 }); }
  const mel = (bar % 4 < 2 ? s.A : bar % 4 === 2 ? s.B : s.A)[i]; if (mel !== null && (sec === 1 || sec === 3 || calm && bar % 8 > 3 || s.kind === 'boss')) { const f = hz(deg(s, mel + (bar % 4 === 3 ? 2 : 0)) + 24), d = q * 2.6; tone(t, f, d, 0.085, m.lead, { out, a: 0.012, cut: 2600 }); tone(t, f, d, 0.04, m.lead, { out: echo, det: 7, a: 0.012, cut: 2000 }); }
  if (calm) { if (i === 0 && s.kind === 'title') hiss(t, 0.05, 0.03, 7000, 'highpass', { out }); return; } const D = m.drum;
  if (s.kick[i] === 'x' && (full || i % 8 === 0)) { tone(t, 135, 0.2, 0.5 * D, 'sine', { to: 42, out }); } if (s.snare[i] === 'x' && full) { hiss(t, 0.14, 0.2 * D, 1900, 'bandpass', { out }); tone(t, 210, 0.08, 0.12 * D, 'triangle', { to: 140, out }); } if (s.hat[i] === 'x' && sec) hiss(t, i % 4 === 2 ? 0.07 : 0.03, 0.055 * D, 7500, 'highpass', { out });
  if (tension > 0 && i % 4 === 0) tone(t, hz(s.root + 36 + (i % 8 ? 1 : 0)), 0.09, 0.05 * tension, 'square', { out });
}
