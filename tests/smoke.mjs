// Browser smoke test. Needs Playwright and a running server:
//   ./bin/slingshot -port 8391 -data-dir /tmp/slingshot &
//   node tests/smoke.mjs http://127.0.0.1:8391/ [first level] [last level]
// The autopilot flies every level in the real client (renderer, instruments,
// sound, films and results). Any script error fails the run.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8391/', from = +(process.argv[3] || 1), to = +(process.argv[4] || 40), errors = [];
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 800, height: 450 } });
await c.addInitScript(() => { localStorage.setItem('slingshot.settings', JSON.stringify({ quality: 'low' })); localStorage.setItem('slingshot.profile', JSON.stringify({ unlocked: 40, wins: 1, xp: 3000, stamina: 50, strength: 50, seen: { intro: 1 } })); });
const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(url); await p.waitForFunction(() => window.slingshot?.mode === 'title');
for (let id = from; id <= to; id++) {
  const themes = ['modern', 'neon', 'vector', 'beeb', 'amber', 'high-contrast'];
  await p.evaluate(async ([n, theme]) => { const s = await import('./js/settings.js'); s.set('theme', theme); window.slingshot.autopilot = true; document.querySelectorAll('.menu .btn')[1].click(); document.querySelector('.row.end .btn').click(); document.querySelectorAll('.lvl')[n - 1].click(); }, [id, themes[id % 6]]);
  if (id % 5 === 1) { await p.waitForFunction(() => window.slingshot.mode === 'film'); await p.waitForTimeout(500); await p.keyboard.press('Escape'); }
  await p.waitForFunction(() => window.slingshot.mode === 'play');
  // let the client draw a little of every stage, and simulate quickly in between
  const r = await p.evaluate(async () => { const a = window.slingshot, frame = () => new Promise((f) => requestAnimationFrame(f)); a.intro = null; let n = 0; while (a.mode === 'play' && !a.game.snap.state && n++ < 700) { a.game.tick(40, [0, 0]); a.game.read(); if (n % 8 === 0) await frame(); } return a.game ? [a.game.snap.state, Math.round(a.game.snap.time)] : null; });
  await p.waitForFunction(() => window.slingshot.mode === 'result' || window.slingshot.mode === 'title', null, { timeout: 15000 });
  if (!r || r[0] !== 1) errors.push(`level ${id}: the autopilot did not win (${r})`); await p.waitForTimeout(150);
  await p.evaluate(() => { const q = [...document.querySelectorAll('.panel .btn')].pop(); if (window.slingshot.mode === 'result') q.click(); });
  await p.waitForFunction(() => window.slingshot.mode === 'title');
}
await b.close(); if (errors.length) { console.error(errors.join('\n')); process.exit(1); } console.log(`levels ${from}-${to}: ok`);
