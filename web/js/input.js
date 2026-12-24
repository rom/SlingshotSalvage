// Keyboard, gamepads and touch, turned into the two bytes per player the
// simulation takes: action bits and an optional wanted heading.
import * as S from './settings.js';
import { t } from './i18n.js';
import { IN } from './engine.js';
const BIT = { left: IN.LEFT, right: IN.RIGHT, thrust: IN.THRUST, fire: IN.FIRE, shield: IN.SHIELD, hook: IN.HOOK };
const down = new Set(), taps = new Set(); let capture = null; const subs = [];
export const touch = { bits: 0, ang: null, on: false };
export let last = 'keys'; // keys | pad | touch: which hints to show

export const onKey = (f) => subs.push(f);
/** Hand the next key press to f (key rebinding). */
export function grab(f) { capture = f; }
const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' && !['range', 'checkbox'].includes(a.type) || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); };
export function init() {
  addEventListener('keydown', (e) => {
    if (capture) { e.preventDefault(); e.stopPropagation(); const f = capture; capture = null; f(e.code); return; }
    if (typing() || e.ctrlKey && !/^Control/.test(e.code) || e.metaKey) return; last = 'keys';
    if (!e.repeat) { down.add(e.code); taps.add(e.code); }
    let used = false; for (const f of subs) used = f(e) || used; if (used || inGame && Object.values(BITS()).some((m) => m.includes(e.code))) e.preventDefault();
  }, true);
  addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => { down.clear(); touch.bits = 0; });
}
let inGame = false; export const setInGame = (v) => { inGame = v; taps.clear(); };
const BITS = () => { const k = S.get('keys'); return Object.fromEntries(S.ACTIONS.map((a) => [a, [k[0][a], k[1][a]]])); };

function fromKeys(sets) { let b = 0; const k = S.get('keys'); for (const i of sets) for (const a of S.ACTIONS) { const c = k[i][a]; if (down.has(c) || taps.has(c)) b |= BIT[a]; } return b; }
function fromPad(g) {
  if (!g) return [0, 0]; const v = (i) => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.35); let b = 0, aim = 0;
  if (v(14)) b |= IN.LEFT; if (v(15)) b |= IN.RIGHT; if (v(0) || v(7) || v(12)) b |= IN.THRUST; if (v(2) || v(5)) b |= IN.FIRE; if (v(1) || v(6) || v(13)) b |= IN.SHIELD; if (v(3) || v(4)) b |= IN.HOOK;
  const x = g.axes[0] || 0, y = g.axes[1] || 0, m = Math.hypot(x, y); if (S.get('steer') === 'point') { if (m > 0.45) { b |= IN.AIMED; aim = heading(x, y); } } else { if (x < -0.4) b |= IN.LEFT; if (x > 0.4) b |= IN.RIGHT; }
  if (b) last = 'pad'; return [b, aim];
}
const heading = (x, y) => Math.round(Math.atan2(x, -y) / (Math.PI * 2) * 256) & 255;
export const pads = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((g) => g && g.connected && g.buttons.length > 5);

/** Inputs for this tick: [[bits, aim], [bits, aim]]. */
export function read(players, keepTaps) {
  const g = pads(); let a, b = [0, 0];
  if (players === 2) { const p0 = g.length > 1 ? fromPad(g[0]) : [0, 0], p1 = fromPad(g.length > 1 ? g[1] : g[0]); a = [fromKeys([0]) | p0[0], p0[1]]; b = [fromKeys([1]) | p1[0], p1[1]]; } else { const p = fromPad(g[0]); a = [fromKeys([0, 1]) | p[0], p[1]]; }
  if (touch.on) { a[0] |= touch.bits; if (touch.ang !== null) { a[0] |= IN.AIMED; a[1] = touch.ang; } }
  if (!keepTaps) taps.clear(); return [a, b];
}
/** Edge-triggered gamepad buttons for menus. */
let prev = []; export function menuPad() {
  const out = []; pads().forEach((g, i) => { const x = g.axes[0] || 0, y = g.axes[1] || 0, now = { up: g.buttons[12]?.pressed || y < -0.6, down: g.buttons[13]?.pressed || y > 0.6, left: g.buttons[14]?.pressed || x < -0.6, right: g.buttons[15]?.pressed || x > 0.6, ok: g.buttons[0]?.pressed, back: g.buttons[1]?.pressed, start: g.buttons[9]?.pressed }; const p = prev[i] || {}; for (const k in now) if (now[k] && !p[k]) { out.push(k); last = 'pad'; } prev[i] = now; }); return out;
}
export function rumble(ms, k) { if (!S.get('vibrate')) return; if (last === 'touch' && navigator.vibrate) navigator.vibrate(ms); for (const g of pads()) g.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k }).catch?.(() => {}); }

/** On-screen controls: a stick that points the ship, and four buttons. */
export function initTouch(root) {
  const stick = root.querySelector('.stick'), knob = root.querySelector('.knob'); let id = null;
  const move = (e) => { const r = stick.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, m = Math.hypot(dx, dy), R = r.width / 2; knob.style.transform = `translate(${dx * Math.min(1, R / (m || 1)) * 0.6}px,${dy * Math.min(1, R / (m || 1)) * 0.6}px)`; touch.ang = m > R * 0.18 ? heading(dx, dy) : null; };
  stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); touch.on = true; last = 'touch'; move(e); e.preventDefault(); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); }); const end = (e) => { if (e.pointerId === id) { id = null; touch.ang = null; knob.style.transform = ''; } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, end);
  root.querySelectorAll('[data-act]').forEach((b) => { const bit = BIT[b.dataset.act]; b.addEventListener('pointerdown', (e) => { touch.bits |= bit; touch.on = true; last = 'touch'; b.classList.add('on'); b.setPointerCapture(e.pointerId); e.preventDefault(); }); const up = () => { touch.bits &= ~bit; b.classList.remove('on'); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); });
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}
const NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Enter', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'AltGr', Backspace: '⌫', Tab: 'Tab', Escape: 'Esc' };
export function keyName(c) { if (c === 'Space') return t('space'); return NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); }
export function hint(action) { const k = S.get('keys'); if (last === 'pad') return { left: '🕹', right: '🕹', thrust: 'A / RT', fire: 'X / RB', shield: 'B / LT', hook: 'Y / LB' }[action]; if (last === 'touch') return { thrust: '▲', fire: '✦', shield: '⛨', hook: '⚓' }[action] || '◉'; return keyName(k[0][action]); }
