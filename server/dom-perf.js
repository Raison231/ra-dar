/* Дом · анонимный журнал плавности игры. Сбор: POST /api/dom/perf (sendBeacon, текст с JSON, до 12 КБ).
   Сводка для всех, без отдельных записей: GET /api/dom/perf?days=7, полная сводка: GET /api/dom/admin/perf/sum. Записи целиком: GET /api/dom/admin/perf (администратор).
   Не храним: имя, аккаунт, IP, мир, место. Только устройство (вид, браузер, видеокарта), набор настроек и числа о кадрах. Записи живут 30 дней. */
'use strict';
module.exports = async function ({ one, rows, run, route, A, json, body, clip, limited, ipOf }) {
  const num = (v, max) => Math.max(0, Math.min(max, Number(v) || 0)), word = (v, n) => clip(String(v ?? '').replace(/[^\wа-яёА-ЯЁ .,:()+/-]/g, ''), n);
  const WHY = s => word(s, 48);
  function clean(b) {
    const by = Object.create(null); for (const [k, v] of Object.entries(b.by && typeof b.by === 'object' ? b.by : {}).slice(0, 24)) if (Array.isArray(v)) by[WHY(k)] = [num(v[0], 1e5) | 0, num(v[1], 1e7) | 0, num(v[2], 1e5) | 0];
    const stalls = (Array.isArray(b.stalls) ? b.stalls : []).slice(-40).map(q => ({ t: num(q?.t, 1e6), ms: num(q?.ms, 1e5) | 0, js: num(q?.js, 1e5) | 0, why: WHY(q?.why), L: (Array.isArray(q?.L) ? q.L : []).slice(0, 4).map(a => [WHY(a?.[0]), num(a?.[1], 1e5) | 0]) }));
    const top = (Array.isArray(b.top) ? b.top : []).slice(0, 8).map(a => [WHY(a?.[0]), num(a?.[1], 1e5) | 0, num(a?.[2], 1e6) | 0]); // вид вещи, рисований, тысяч треугольников
    return { os: word(b.os, 12), ua: word(b.ua, 12), gpu: word(b.gpu, 60), phone: b.phone ? 1 : 0, dpr: num(b.dpr, 8), cores: num(b.cores, 256) | 0, set: word(b.set, 16), res: num(b.res, 8), kind: word(b.kind, 8), num: num(b.num, 1e5) | 0, min: num(b.min, 1e4), fr: num(b.fr, 1e8) | 0, fps: num(b.fps, 500), p50: num(b.p50, 1e4), p95: num(b.p95, 1e4), p99: num(b.p99, 1e4), js: num(b.js, 1e4), gpu_ms: num(b.gpu_ms, 1e4), calls: num(b.calls, 1e6) | 0, tris: num(b.tris, 1e9) | 0, bad: num(b.bad, 1e6) | 0, hist: (Array.isArray(b.hist) ? b.hist : []).slice(0, 6).map(v => num(v, 1e8) | 0), by, stalls, top };
  }
  route('POST', '/api/dom/perf', async (q, s) => {
    if (limited(ipOf(q), 'perf', 40, 6e5)) return json(s, 429, { ok: false }); let b; try { b = await body(q, 12e3); } catch { return json(s, 400, { ok: false }); } if (!b || typeof b !== 'object' || !(b.fr > 0)) return json(s, 400, { ok: false });
    const r = clean(b), sid = word(b.sid, 24), now = Date.now(); if (!/^[\w-]{6,24}$/.test(sid)) return json(s, 400, { ok: false });
    await run('DELETE FROM t_perf WHERE sid=?', sid); await run('INSERT INTO t_perf(at, sid, os, ua, setn, fps, d) VALUES(?,?,?,?,?,?,?)', now, sid, r.os, r.ua, r.set, r.fps, JSON.stringify(r)); json(s, 200, { ok: true });
  });
  /* срок 30 дней держим и тогда, когда никто не играет */
  const old = () => run('DELETE FROM t_perf WHERE at<?', Date.now() - 30 * 864e5).catch(e => console.error('dom: журнал плавности', e.message)); await old(); setInterval(old, 36e5).unref();
  const list = async q => { const u = new URL(q.url, 'http://x'), d = Math.max(1, Math.min(30, +u.searchParams.get('days') || 7)); return (await rows('SELECT at, d FROM t_perf WHERE at>? ORDER BY at DESC LIMIT 3000', Date.now() - d * 864e5)).map(r => ({ at: r.at, ...JSON.parse(r.d) })); };
  const med = L => { const a = [...L].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
  /* открытая сводка: подпись видна, только если она пришла не меньше чем из FEW записей, остальное складывается вместе; администратор видит всё */
  const FEW = 3, sum = async (q, s, few) => {
    const L = await list(q), G = new Map(); const cnt = L => { const m = new Map(); for (const k of L) m.set(k, (m.get(k) || 0) + 1); return k => m.get(k) >= few ? k : 'прочее'; }, name = r => [r.os, r.ua, r.set].join(' · '), kg = cnt(L.map(name)), kw = cnt(L.flatMap(r => Object.keys(r.by))); for (const r of L) { const k = kg(name(r)); (G.get(k) || G.set(k, []).get(k)).push(r); } const why = Object.create(null); for (const r of L) for (const [k, v] of Object.entries(r.by)) { const w = why[kw(k)] ||= [0, 0, 0]; w[0] += v[0]; w[1] += v[1]; w[2] = Math.max(w[2], v[2]); }
    const kt = cnt(L.flatMap(r => (r.top || []).map(a => a[0]))), what = Object.create(null); for (const r of L) for (const [k, c, t] of r.top || []) { const w = what[kt(k)] ||= [0, 0, 0]; w[0]++; w[1] += c; w[2] += t; }
    json(s, 200, { ok: true, n: L.length, min: Math.round(L.reduce((a, r) => a + r.min, 0)), groups: [...G].filter(([, l]) => l.length).map(([k, l]) => ({ k, n: l.length, fps: med(l.map(r => r.fps)), p95: med(l.map(r => r.p95)), p99: med(l.map(r => r.p99)), js: med(l.map(r => r.js)), calls: med(l.map(r => r.calls)), tris: med(l.map(r => r.tris)), badPerMin: +(l.reduce((a, r) => a + r.bad, 0) / Math.max(1, l.reduce((a, r) => a + r.min, 0))).toFixed(2) })).sort((a, b) => b.n - a.n).slice(0, 60), why: Object.entries(why).sort((a, b) => b[1][1] - a[1][1]).slice(0, 24).map(([k, v]) => ({ k, n: v[0], ms: v[1], max: v[2] })), what: Object.entries(what).sort((a, b) => b[1][2] - a[1][2]).slice(0, 20).map(([k, v]) => ({ k, n: v[0], calls: Math.round(v[1] / v[0]), ktris: Math.round(v[2] / v[0]) })) });
  };
  route('GET', '/api/dom/perf', (q, s) => sum(q, s, FEW)); A('GET', '/api/dom/admin/perf/sum', (q, s) => sum(q, s, 1));
  A('GET', '/api/dom/admin/perf', async (q, s) => json(s, 200, { ok: true, list: (await list(q)).slice(0, 300) }));
  void one;
};
module.exports.SCHEMA = `CREATE TABLE IF NOT EXISTS t_perf(id INTEGER PRIMARY KEY, at INTEGER, sid TEXT, os TEXT, ua TEXT, setn TEXT, fps REAL, d TEXT); CREATE INDEX IF NOT EXISTS t_perf_at ON t_perf(at); CREATE INDEX IF NOT EXISTS t_perf_sid ON t_perf(sid);`;
