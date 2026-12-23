// Makes the pictures in docs/images. Needs Playwright and a running server:
//   node tests/screenshots.mjs http://127.0.0.1:8391/ [group]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8391/', only = process.argv[3], out = new URL('../docs/images/', import.meta.url).pathname;
const prof = { unlocked: 23, wins: 22, xp: 7100, stamina: 58, strength: 58, seen: { intro: 1 }, stars: Object.fromEntries([...Array(22)].map((_, i) => [i + 1, 1 + ((i * 7) % 3)])) };
const b = await chromium.launch();
async function open(o = {}, set = {}, p0 = prof) {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: 'en-GB', ...o });
  await c.addInitScript(([a, s]) => { if (!localStorage.getItem('slingshot.settings')) localStorage.setItem('slingshot.settings', JSON.stringify({ quality: 'high', films: false, ...s })); if (!localStorage.getItem('slingshot.profile')) localStorage.setItem('slingshot.profile', JSON.stringify(a)); }, [p0, set]);
  const p = await c.newPage(); p.on('pageerror', (e) => { console.error(e); process.exitCode = 1; }); await p.goto(url); await p.waitForFunction(() => window.slingshot?.mode === 'title'); await p.waitForTimeout(400); return p;
}
const shot = (p, n) => p.screenshot({ path: out + n + '.jpg', type: 'jpeg', quality: 86 });
/** Let the autopilot fly level id until `when(snapshot)` holds, then take a picture. */
async function fly(p, id, n, when, extra = 0) {
  await p.evaluate(async ([i, w]) => {
    const a = window.slingshot; a.autopilot = true; document.querySelectorAll('.menu .btn')[1].click(); document.querySelector('.row.end .btn').click(); document.querySelectorAll('.lvl')[i - 1].disabled = false; document.querySelectorAll('.lvl')[i - 1].click(); a.intro = null; a.hud.title = null; const f = new Function('s', 'return ' + w); let k = 0;
    while (k++ < 9000 && !a.game.snap.state && !f(a.game.snap)) { a.game.tick(2, [0, 0]); a.game.read(); }
    
    await new Promise((r) => setTimeout(r, 900));
  }, [id, when]); if (extra) await p.waitForTimeout(extra); await shot(p, n);
}
const G = {
  cover: async () => { const p = await open({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 }); await p.evaluate(() => { document.querySelectorAll('.menu,.corner,.title footer').forEach((e) => { e.hidden = true; }); }); await p.waitForTimeout(2500); await p.screenshot({ path: new URL('../deploy/arcade/slingshot-salvage.jpg', import.meta.url).pathname, type: 'jpeg', quality: 88 }); },
  menu: async () => { const p = await open(); await shot(p, 'title'); await p.locator('.menu .btn').nth(1).click(); await p.waitForTimeout(300); await shot(p, 'pilots'); await p.locator('.row.end .btn').click(); await p.waitForTimeout(300); await shot(p, 'map'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Settings' }).click(); await p.getByRole('tab', { name: 'Look' }).click(); await p.waitForTimeout(800); await shot(p, 'settings'); await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Help' }).click(); await p.getByRole('tab', { name: 'Things in caves' }).click(); await p.waitForTimeout(300); await shot(p, 'help'); },
  haul: async () => { const p = await open(); await fly(p, 9, 'haul', 's.time>8&&s.ships[0].cable&&s.coreHP>0'); },
  water: async () => { const p = await open(); await fly(p, 13, 'water', 's.time>10&&s.ships[0].cable'); },
  boss1: async () => { const p = await open(); await fly(p, 5, 'boss-old-clamps', 's.ships[0].cable&&s.ents.some((e)=>e.kind===21&&Math.hypot(e.x-s.ships[0].x,e.y-s.ships[0].y)<270)&&s.time>7'); },
  boss2: async () => { const p = await open(); await fly(p, 30, 'boss-frostwyrm', 's.ships[0].cable&&s.ents.some((e)=>e.kind===21&&Math.hypot(e.x-s.ships[0].x,e.y-s.ships[0].y)<270)&&s.time>7'); },
  boss3: async () => { const p = await open(); await fly(p, 40, 'boss-singularity', 's.ships[0].cable&&s.ents.some((e)=>e.kind===21&&Math.hypot(e.x-s.ships[0].x,e.y-s.ships[0].y)<270)&&s.time>7'); },
  bossin: async () => { const p = await open({}, { lang: 'sv' }); await p.locator('.menu .btn').nth(1).click(); await p.locator('.row.end .btn').click(); await p.locator('.lvl').nth(19).click(); await p.waitForTimeout(3600); await shot(p, 'boss-intro-sv'); },
  dark: async () => { const p = await open(); await fly(p, 33, 'dark', 's.time>12&&s.ships[0].cable'); },
  hole: async () => { const p = await open(); await fly(p, 37, 'black-hole', 's.time>10&&s.ships[0].cable'); },
  vector: async () => { const p = await open({}, { theme: 'vector' }); await fly(p, 2, 'theme-vector', 's.time>14&&s.ships[0].cable'); },
  beeb: async () => { const p = await open({}, { theme: 'beeb' }); await fly(p, 8, 'theme-micro', 's.time>9&&s.ships[0].cable'); },
  film: async () => { const p = await open({}, { films: true }, { ...prof, seen: {} }); await p.getByRole('button', { name: 'Watch the intro' }).click(); for (const n of [0, 'film-klamp', 'film-ballast', 'film-hangar']) { if (n) { await p.waitForTimeout(2600); await shot(p, n); } await p.keyboard.press('KeyX'); await p.waitForTimeout(80); await p.keyboard.press('KeyX'); if (!n) { await p.waitForTimeout(100); await p.keyboard.press('KeyX'); await p.waitForTimeout(80); await p.keyboard.press('KeyX'); } } },
  editor: async () => { const p = await open(); await p.evaluate(async () => { const e = await import('./js/engine.js'), pr = await import('./js/profile.js'); const l = e.levelJSON(8); l.id = 0; l.name = 'My chimneys'; pr.get().caves.unshift({ id: 'x', level: l }); }); await p.getByRole('button', { name: 'Cave editor' }).click(); await p.getByRole('button', { name: 'Edit', exact: true }).click(); await p.waitForTimeout(300); await p.locator('[data-t=turret]').click(); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowDown'); await p.waitForTimeout(2500); await shot(p, 'editor'); },
  phone: async () => { const o = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }; const p = await open(o, { lang: 'sv' }); await shot(p, 'phone-title-sv'); await fly(p, 3, 'phone-play-sv', 's.time>8&&s.ships[0].cable'); },
  tv: async () => { const p = await open({ viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 }); await p.screenshot({ path: out + 'tv.jpg', type: 'jpeg', quality: 80, scale: 'css' }); },
  coop: async () => { const p = await open(); await p.locator('.menu .btn').nth(2).click(); await p.getByRole('button', { name: 'Play' }).click(); await p.locator('.row.end .btn').click(); await p.locator('.lvl').nth(0).click(); await p.waitForTimeout(400);
    // a cave where both start close to the core, and a tiny script for each pilot
    await p.keyboard.press('Escape'); await p.evaluate(async () => { const e = await import('./js/engine.js'), a = window.slingshot, l = e.levelJSON(6), c = l.items.find((q) => q.t === 'core'); const s = l.items.filter((q) => q.t === 'spawn'); s.forEach((q, n) => { q.x = c.x + (n ? 3 : -1); q.y = c.y - 4; }); if (s.length < 2) l.items.push({ ...s[0], x: c.x + 3 }); a.run.custom = l; a.run.level = 0; });
    await p.getByRole('button', { name: 'Restart' }).click(); await p.evaluate(() => {
      const a = window.slingshot, g = a.game, core = () => g.snap.ents.find((q) => q.kind === 4); let up = 0;
      for (let i = 0; i < 700; i++) { const s = g.snap, c = core(); if (!c) break; if (s.ships.every((q) => q.cable)) up += 0.5; const inp = s.ships.map((q, n) => { const tx = c.x + (n ? 46 : -46), ty = (a.y0 ??= c.y) - 62 - Math.min(up, 90), ax = (tx - q.x) * 2 - q.vx * 2.4, ay = (ty - q.y) * 2.4 - q.vy * 2.6 - 70, m = Math.hypot(ax, ay); return [64 | (m > 45 ? 4 : 0) | (!q.cable && i % 20 < 2 && s.ships.every((v) => Math.hypot(v.x - c.x, v.y - c.y) < 100) ? 32 : 0), Math.round((Math.atan2(ax, -ay) / (2 * Math.PI)) * 256) & 255]; }); g.tick(1, inp[0], inp[1]); g.read(); }
      a.paused = false; a.hud.title = null; 
    }); await p.waitForTimeout(250); await shot(p, 'coop'); },
};
for (const k of (only ? only.split(',') : Object.keys(G))) { await G[k](); }
await b.close();
