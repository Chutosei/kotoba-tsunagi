// ことばつなぎ: static game + a tiny score API.
// POST /api/score  {d: 'YYYY-MM-DD' or 'gYYYY-MM-DD' (げきむず), pid: hex id kept in the player's browser, t: 0..5000}
//   saves a player's total for a day; only the first total per player and day is kept.
// GET  /api/dist?d=YYYY-MM-DD
//   { days: { date: { n, mean } }, hist: [101 counts of totals rounded to 50 points for d] }
const START = '2026-12-01';
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
const jstToday = (plusDays = 0) => new Date(Date.now() + 9 * 3600e3 + plusDays * 864e5).toISOString().slice(0, 10);
// a day key is 'YYYY-MM-DD' for the daily set, or 'gYYYY-MM-DD' for that day's げきむず set
const validDate = d => typeof d === 'string' && /^g?\d{4}-\d{2}-\d{2}$/.test(d) && d.replace(/^g/, '') >= START && d.replace(/^g/, '') <= jstToday(1);

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/api/score') {
      if (req.method !== 'POST') return json({ error: 'method' }, 405);
      let b; try { b = await req.json(); } catch { return json({ error: 'json' }, 400); }
      const { d, pid, t } = b || {};
      if (!validDate(d) || typeof pid !== 'string' || !/^[0-9a-f]{16,48}$/.test(pid) || !Number.isInteger(t) || t < 0 || t > 5000)
        return json({ error: 'invalid' }, 400);
      await env.DB.prepare('INSERT OR IGNORE INTO scores (d, pid, total, at) VALUES (?, ?, ?, ?)').bind(d, pid, t, Date.now()).run();
      return json({ ok: true });
    }
    if (url.pathname === '/api/dist') {
      const d = url.searchParams.get('d');
      if (!validDate(d)) return json({ error: 'invalid' }, 400);
      const cache = caches.default;
      const key = new Request(url.origin + '/api/dist?d=' + d);
      const hit = await cache.match(key);
      if (hit) return hit;
      const [days, hist] = await env.DB.batch([
        env.DB.prepare('SELECT d, COUNT(*) AS n, AVG(total) AS mean FROM scores GROUP BY d'),
        env.DB.prepare('SELECT CAST(ROUND(total / 50.0) AS INTEGER) AS b, COUNT(*) AS c FROM scores WHERE d = ? GROUP BY b').bind(d),
      ]);
      const out = { days: {}, hist: new Array(101).fill(0) };
      for (const r of days.results) out.days[r.d] = { n: r.n, mean: Math.round(r.mean) };
      for (const r of hist.results) if (r.b >= 0 && r.b <= 100) out.hist[r.b] = r.c;
      const res = json(out, 200, { 'cache-control': 'public, max-age=30' });
      ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    return env.ASSETS.fetch(req);
  },
};
