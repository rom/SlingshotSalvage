// Player settings, kept in localStorage. The arcade launcher writes the
// language into the "lang" field of the same key before it opens the game.
export const KEY = 'slingshot.settings';
export const THEMES = ['modern', 'neon', 'vector', 'beeb', 'amber', 'high-contrast'];
export const ACTIONS = ['left', 'right', 'thrust', 'fire', 'shield', 'hook'];
export const KEYS_DEFAULT = [
  { left: 'KeyA', right: 'KeyD', thrust: 'KeyW', fire: 'Space', shield: 'KeyS', hook: 'KeyE' },
  { left: 'ArrowLeft', right: 'ArrowRight', thrust: 'ArrowUp', fire: 'Enter', shield: 'ArrowDown', hook: 'ShiftRight' },
];
export const SHIP_COLORS = ['', '#ff7a2e', '#f2c230', '#9a6bff', '#4fc3ff', '#ff4a6e', '#5fd06a', '#f4f6fa', '#3a4250'];
const DEFAULTS = {
  lang: '', theme: '', difficulty: '', pilot: 'juno', pilot2: 'bo', name: '', music: -1, sfx: -1, voice: 70, quality: 'auto', shake: true, films: true, comms: true, hud: 1, steer: 'point', touchSize: 1, touchSwap: false, uiColor: '', keys: null, colors: ['', ''], cb: false, vibrate: true, fps: false,
};
let s = null; const subs = new Set();

function load() {
  let j = {}; try { j = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first run or blocked */ }
  s = { ...DEFAULTS }; for (const k of Object.keys(DEFAULTS)) if (j[k] !== undefined && j[k] !== null && (DEFAULTS[k] === null || typeof j[k] === typeof DEFAULTS[k])) s[k] = j[k];
  const ok = (m, d) => (m && typeof m === 'object' ? Object.fromEntries(ACTIONS.map((a) => [a, typeof m[a] === 'string' ? m[a] : d[a]])) : { ...d });
  s.keys = KEYS_DEFAULT.map((d, i) => ok(Array.isArray(s.keys) && s.keys[i], d));
  if (!Array.isArray(s.colors)) s.colors = ['', '']; s.colors = [0, 1].map((i) => (SHIP_COLORS.includes(s.colors[i]) ? s.colors[i] : ''));
  if (s.theme && !THEMES.includes(s.theme)) s.theme = '';
}
load();
export const get = (k) => s[k];
export const all = () => s;
export function set(k, v) { s[k] = v; save(); subs.forEach((f) => f(k, v)); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
export const onChange = (f) => { subs.add(f); };
export function reset() { const keep = { lang: s.lang, name: s.name }; s = { ...DEFAULTS, ...keep, keys: KEYS_DEFAULT.map((k) => ({ ...k })), colors: ['', ''] }; save(); subs.forEach((f) => f('*')); }
/** Fill gaps from the server's configuration. */
export function defaults(cfg) {
  if (!s.theme) s.theme = THEMES.includes(cfg.defaultTheme) ? cfg.defaultTheme : 'modern';
  if (!s.difficulty) s.difficulty = cfg.defaultDifficulty || 'normal';
  if (s.music < 0) s.music = cfg.musicVolume ?? 60; if (s.sfx < 0) s.sfx = cfg.sfxVolume ?? 80;
}
