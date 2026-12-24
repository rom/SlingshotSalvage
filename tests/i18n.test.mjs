// Both languages must be complete: run with `node --test tests/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { _all, _names, setLang, pickLang, t, levelName } from '../web/js/i18n.js';

const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
test('every text exists in English and Swedish with the same parameters', () => {
  for (const [k, v] of Object.entries(_all)) {
    assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], `${k} has an empty text`); assert.equal(holes(v[0]), holes(v[1]), `${k} differs in parameters`);
  }
});
test('all 40 levels have two names', () => {
  assert.equal(Object.keys(_names).length, 40);
  for (const lang of ['en', 'sv']) { setLang(lang); for (let i = 1; i <= 40; i++) assert.ok(levelName(i).length > 1); }
});
test('every key used in the client exists', () => {
  const dir = new URL('../web/js/', import.meta.url); let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'i18n.js')) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/(?<![\w.$])t\('([\w-]+)'\s*[,)]/g)) { n++; assert.ok(_all[m[1]], `${f} uses unknown text ${m[1]}`); }
  assert.ok(n > 80); setLang('en'); assert.equal(typeof t('play'), 'string');
});
test('the first browser language that the game has decides', () => {
  const pick = (...languages) => { Object.defineProperty(globalThis, 'navigator', { value: { languages }, configurable: true }); return pickLang(); };
  assert.equal(pick('sv-SE', 'en'), 'sv'); assert.equal(pick('en-GB', 'sv'), 'en'); assert.equal(pick('de', 'sv'), 'sv'); assert.equal(pick('de'), 'en');
});
