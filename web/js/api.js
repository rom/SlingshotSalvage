// Talking to the game server: client configuration and the Top 10.
const FALLBACK = { title: 'Slingshot Salvage', version: 'dev', defaultDifficulty: 'normal', demoIdle: 40, unlockAllLevels: false, musicVolume: 60, sfxVolume: 80, defaultTheme: 'modern', exitUrl: '', allowScores: false, motd: '', onlineCoop: false, maxNameLength: 16 };

export async function getConfig() {
  try {
    const r = await fetch('api/config', { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(r.status);
    return { ...FALLBACK, ...(await r.json()) };
  } catch { return FALLBACK; } // opened from a plain static server
}

export async function getScores(difficulty = 'all', limit = 10) {
  const r = await fetch(`api/scores?difficulty=${encodeURIComponent(difficulty)}&limit=${limit}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('scores ' + r.status);
  return (await r.json()).entries || [];
}

/** Submit a run. The arcade launcher's bridge also reads the top-level "score". */
export async function submitScore(entry) {
  const r = await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(entry) });
  let j = {}; try { j = await r.json(); } catch { /* ignore */ }
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
}
