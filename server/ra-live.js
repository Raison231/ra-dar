/* РаДар · единый центр эфира (v2).
   Любой разбор на сайте (дата, команда, бизнес, вопросы, ключ, совместимость, тесты) → сюда.
   Кабинет Ра видит всё полностью, оверлей эфира — только имя, инструмент и код (дату — когда Ра сам выводит человека на экран). */
'use strict';
module.exports = function ({ db, route, A, json, body, clip, limited, ipOf, userOf, emit, SUBS }) {
  db.exec(`CREATE TABLE IF NOT EXISTS live_acts(id INTEGER PRIMARY KEY, at INTEGER, tool TEXT, title TEXT, name TEXT, ds TEXT, code TEXT, sum TEXT, tags TEXT, uid INTEGER, vid TEXT, page TEXT);
CREATE INDEX IF NOT EXISTS live_acts_at ON live_acts(at);`);
  const KIND = t => /^(reading|matrix)$/.test(t) ? 'date' : /^team/.test(t) ? 'team' : t === 'biz' ? 'biz' : t === 'ask' ? 'ask' : t === 'key' ? 'key' : t === 'compat' || t === 'pair' ? 'pair' : t === 'test' || t === 'rentgen' ? 'test' : t === 'ra-contact' || t === 'club' ? 'lead' : 'other';
  const DSRE = /^\d{2}\.\d{2}\.\d{4}$/;
  const first = n => clip(String(n || '').trim().split(/\s+/)[0], 24);
  const pub = r => ({ id: r.id, at: r.at, tool: r.tool, kind: KIND(r.tool), title: clip(String(r.title || '').replace(/\d{2}\.\d{2}\.\d{4}/g, '••.••.••••'), 120), name: first(r.name), code: r.code, sum: clip(r.sum, 120), dm: r.ds ? r.ds.slice(0, 5) : '' });
  const full = r => ({ ...r, kind: KIND(r.tool), tags: (() => { try { return JSON.parse(r.tags || '[]'); } catch (e) { return []; } })(), login: r.uid ? ((db.prepare('SELECT login FROM users WHERE id=?').get(r.uid) || {}).login || '') : '' });

  route('POST', '/api/live/act', async (q, s) => {
    const ip = ipOf(q); if (limited(ip, 'act', 60)) return json(s, 429, { ok: false });
    let b; try { b = await body(q, 6e3); } catch (e) { return json(s, 400, { ok: false }); }
    const tool = clip(String(b.tool || '').replace(/[^\w-]/g, ''), 30); if (!tool) return json(s, 400, { ok: false });
    const tk = clip(b.tok, 80), ses = tk ? db.prepare("SELECT uid FROM sessions WHERE token=? AND kind='user'").get(tk) : null, u = userOf(q), uid = u ? u.id : ses ? ses.uid : null;
    let name = clip(b.name, 60); if (!name && uid) { const r = db.prepare('SELECT name, login FROM users WHERE id=?').get(uid); if (r) name = r.name || r.login; }
    const ds = DSRE.test(String(b.ds || '')) ? b.ds : '';
    /* одно и то же действие за 2 минуты не дублируем */
    const dup = db.prepare('SELECT id FROM live_acts WHERE tool=? AND title=? AND IFNULL(vid,?)=? AND at>?').get(tool, clip(b.title, 200), '', clip(b.vid, 40), Date.now() - 12e4);
    if (dup) return json(s, 200, { ok: true, id: dup.id, dup: 1 });
    const r = db.prepare('INSERT INTO live_acts(at,tool,title,name,ds,code,sum,tags,uid,vid,page) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(Date.now(), tool, clip(b.title, 200), name, ds, clip(b.code, 40), clip(b.sum, 300), clip(JSON.stringify((b.tags || []).slice(0, 8).map(t => clip(t, 40))), 400), uid, clip(b.vid, 40), clip(b.page, 120));
    const row = db.prepare('SELECT * FROM live_acts WHERE id=?').get(Number(r.lastInsertRowid));
    emit(SUBS.admin, 'act', full(row)); emit(SUBS.live, 'act', pub(row));
    json(s, 200, { ok: true, id: row.id });
  });
  route('GET', '/api/live/acts', (q, s) => json(s, 200, db.prepare('SELECT * FROM live_acts ORDER BY id DESC LIMIT 30').all().map(pub)));
  A('GET', '/api/admin/live/acts', (q, s) => {
    const u = new URL(q.url, 'http://x').searchParams, lim = Math.min(+u.get('limit') || 150, 500);
    const rows = db.prepare('SELECT * FROM live_acts ORDER BY id DESC LIMIT ?').all(lim).map(full);
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const today = {}; db.prepare('SELECT tool FROM live_acts WHERE at>=?').all(+d0).forEach(r => { const k = KIND(r.tool); today[k] = (today[k] || 0) + 1; });
    json(s, 200, { rows, today });
  });
  A('DELETE', '/api/admin/live/acts/:id', (q, s, a, p) => { db.prepare('DELETE FROM live_acts WHERE id=?').run(+p.id); json(s, 200, { ok: true }); });
};
