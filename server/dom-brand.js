/* Свои вывески: название и логотип на зданиях бизнеса. Договор: update-2027/vyveski.md.
   Вывеска принадлежит аккаунту, в мире у здания лежит только её номер (u12-ab12cd34). Скрыли вывеску или кончился тариф: она пропадает сразу во всех мирах.
   Тариф (таблица plans) выдаёт администратор вручную. Денег здесь не списывает ничто. */
'use strict';
const crypto = require('node:crypto');
const SCHEMA = `CREATE TABLE IF NOT EXISTS plans(uid INTEGER PRIMARY KEY, plan TEXT, till INTEGER DEFAULT 0, at INTEGER, by INTEGER);
CREATE TABLE IF NOT EXISTS brands(id TEXT PRIMARY KEY, uid INTEGER, at INTEGER, upd INTEGER, name TEXT, sub TEXT, look TEXT, logo BLOB, off INTEGER DEFAULT 0, why TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS brands_u ON brands(uid);
CREATE TABLE IF NOT EXISTS breps(bid TEXT, who TEXT, at INTEGER, text TEXT, PRIMARY KEY(bid, who));
`;
/* plan: по тарифу, all: всем, кто вошёл, off: вывесок нет ни у кого */
const MODES = ['plan', 'all', 'off'], CONF = { mode: 'plan', max: 5 }, DAY = 864e5, ID = /^u\d{1,12}-[0-9a-f]{8}$/;
const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d;
module.exports = function ({ one, all, run, tx, kv, kvSet, U, G, A, json, body, bad, line, guard, ipOf, intOf, userOf, image, sendImg, sha }) {
  const D = '/api/dom/admin', conf = async () => ({ ...CONF, ...(await kv('brand', {})) });
  const planOf = async id => { const p = await one('SELECT plan,till FROM plans WHERE uid=?', id); return p && (!p.till || p.till > Date.now()) ? p : null; };
  const may = async (u, c) => c.mode === 'all' || (c.mode === 'plan' && (u.role === 'admin' || !!await planOf(u.id)));
  const look = v => { v = v && typeof v === 'object' ? v : {}; return JSON.stringify({ bg: hex(v.bg, '#17211c'), fg: hex(v.fg, '#ffffff'), f: intOf(v.f, 0, 3), glow: v.glow === false || v.glow === 0 ? 0 : 1 }); };
  const COL = 'b.id,b.uid,b.at,b.upd,b.name,b.sub,b.look,b.off,b.why,CASE WHEN b.logo IS NULL THEN 0 ELSE 1 END lg', out = b => ({ id: b.id, v: b.upd, name: b.name, sub: b.sub, look: JSON.parse(b.look), logo: b.lg ? `/api/dom/brands/${b.id}/logo?v=${b.upd}` : '' });
  /* видно всем: не скрыта, автор не заблокирован, тариф действует */
  const LIVE = `FROM brands b JOIN users u ON u.id=b.uid AND u.blocked=0 LEFT JOIN plans p ON p.uid=b.uid WHERE b.off=0`, paid = (c, r) => c.mode === 'all' || (c.mode === 'plan' && (r.role === 'admin' || (!!r.plan && (!r.till || r.till > Date.now()))));
  G('GET', '/brands', async (q, s) => { const c = await conf(), ids = [...new Set((new URL(q.url, 'http://x').searchParams.get('ids') || '').split(','))].filter(x => ID.test(x)).slice(0, 100); const L = c.mode === 'off' || !ids.length ? [] : await all(`SELECT ${COL},u.role,p.plan,p.till ${LIVE} AND b.id IN (${ids.map(() => '?').join(',')})`, ...ids); json(s, 200, { mode: c.mode, list: L.filter(r => paid(c, r)).map(out) }); });
  G('GET', '/brands/:id/logo', async (q, s, x, p) => { const c = await conf(), r = ID.test(p.id) && await one(`SELECT b.logo,u.role,p.plan,p.till ${LIVE} AND b.id=?`, p.id), me = !r || !paid(c, r) ? await userOf(q) : null, own = me && ID.test(p.id) ? await one('SELECT logo,uid FROM brands WHERE id=?', p.id) : null, b = own ? (own.uid === me.id || me.role === 'admin') && own.logo : r && paid(c, r) && r.logo; if (!b) throw bad(404, 'Картинки нет'); s.setHeader('Access-Control-Allow-Origin', '*'); sendImg(s, b, !own); });
  const mineOf = async u => { const c = await conf(), p = await planOf(u.id); return { mode: c.mode, max: c.max, may: await may(u, c), till: p ? p.till : null, asked: !!await one("SELECT 1 FROM inbox WHERE uid=? AND kind='plan' AND done=0", u.id), list: (await all(`SELECT ${COL} FROM brands b WHERE b.uid=? ORDER BY b.upd DESC`, u.id)).map(b => ({ ...out(b), off: b.off, why: b.why })) }; };
  U('GET', '/brand', async (q, s, u) => json(s, 200, await mineOf(u)));
  U('POST', '/brand', async (q, s, u) => {
    guard(u.id, 'brand', 60); const b = await body(q, 7e5), c = await conf(); if (!await may(u, c)) throw bad(402, c.mode === 'off' ? 'Свои вывески сейчас выключены' : 'Своё название и логотип входят в платный тариф');
    const name = line(b.name, 32).replace(/[<>]/g, ''), sub = line(b.sub, 40).replace(/[<>]/g, ''), keep = b.logo === undefined, logo = b.logo ? image(b.logo) : null; if (b.logo && !logo) throw bad(400, 'Логотип: PNG, JPEG или WebP до 400 КБ');
    const id = await tx(async () => { const o = b.id ? await one('SELECT id,upd,CASE WHEN logo IS NULL THEN 0 ELSE 1 END lg FROM brands WHERE id=? AND uid=?', String(b.id), u.id) : null; if (b.id && !o) throw bad(404, 'Вывески нет'); if (!name && !logo && !(keep && o?.lg)) throw bad(400, 'Напишите название или добавьте логотип');
      if (!o && (await one('SELECT COUNT(*) n FROM brands WHERE uid=?', u.id)).n >= c.max) throw bad(400, `Можно держать до ${c.max} вывесок. Измените или удалите одну из них.`);
      const now = Math.max(Date.now(), (o?.upd || 0) + 1), id = o ? o.id : `u${u.id}-${crypto.randomBytes(4).toString('hex')}`;
      if (o) { await run('UPDATE brands SET upd=?, name=?, sub=?, look=? WHERE id=?', now, name, sub, look(b.look), id); if (!keep) await run('UPDATE brands SET logo=? WHERE id=?', logo, id); } else await run('INSERT INTO brands(id,uid,at,upd,name,sub,look,logo) VALUES(?,?,?,?,?,?,?,?)', id, u.id, now, now, name, sub, look(b.look), logo); return id; });
    json(s, 200, { id, ...(await mineOf(u)) }); });
  U('DELETE', '/brand/:id', async (q, s, u, p) => { if (!(await run('DELETE FROM brands WHERE id=? AND uid=?', p.id, u.id)).changes) throw bad(404, 'Вывески нет'); await run('DELETE FROM breps WHERE bid=?', p.id); json(s, 200, await mineOf(u)); });
  /* хочет тариф: обращение администратору, одно на человека */
  U('POST', '/brand/want', async (q, s, u) => { guard(u.id, 'bwant', 5, 36e5); if (!await one("SELECT 1 FROM inbox WHERE uid=? AND kind='plan' AND done=0", u.id)) await run("INSERT INTO inbox(at,kind,uid,text,contact) VALUES(?,'plan',?,?,?)", Date.now(), u.id, 'Хочет свои вывески и логотип', u.email || ''); json(s, 200, { ok: true }); });
  G('POST', '/brands/:id/report', async (q, s, x, p) => { guard(ipOf(q), 'brep', 10, 36e5); const b = ID.test(p.id) && await one('SELECT b.name,u.login FROM brands b JOIN users u ON u.id=b.uid WHERE b.id=?', p.id); if (!b) throw bad(404, 'Вывески нет'); const u = await userOf(q), t = line((await body(q)).text, 200), r = await run('INSERT INTO breps(bid,who,at,text) VALUES(?,?,?,?) ON CONFLICT DO NOTHING', p.id, u ? 'u' + u.id : 'g' + sha('brep' + ipOf(q)).slice(0, 16), Date.now(), t);
    if (r.changes) await run("INSERT INTO inbox(at,kind,uid,text,contact) VALUES(?,'sign',?,?,'')", Date.now(), u ? u.id : null, `«${b.name || 'логотип'}», владелец @${b.login}${t ? ': ' + t : ''}`); json(s, 200, { ok: true }); });
  /* ---------- админка ---------- */
  A('GET', D + '/brands', async (q, s) => { const now = Date.now(); json(s, 200, { conf: await conf(), list: (await all(`SELECT ${COL},u.login,u.role,p.plan,p.till,(SELECT COUNT(*) FROM breps r WHERE r.bid=b.id) reps FROM brands b JOIN users u ON u.id=b.uid LEFT JOIN plans p ON p.uid=b.uid ORDER BY b.upd DESC LIMIT 500`)).map(b => ({ ...out(b), off: b.off, why: b.why, login: b.login, uid: b.uid, reps: b.reps, paid: b.role === 'admin' || (!!b.plan && (!b.till || b.till > now)) })), plans: await all('SELECT p.uid,p.till,p.at,u.login,u.name FROM plans p JOIN users u ON u.id=p.uid ORDER BY p.at DESC LIMIT 500'), asks: await all("SELECT i.id,i.at,i.uid,u.login,u.name FROM inbox i JOIN users u ON u.id=i.uid WHERE i.kind='plan' AND i.done=0 ORDER BY i.id DESC LIMIT 200") }); });
  A('PATCH', D + '/brands/:id', async (q, s, a, p) => { const b = await body(q); if (!(await run('UPDATE brands SET off=?, why=? WHERE id=?', b.off ? 1 : 0, b.off ? line(b.why, 200) : '', p.id)).changes) throw bad(404, 'Вывески нет'); json(s, 200, { ok: true }); });
  A('PUT', D + '/brand-conf', async (q, s) => { const b = await body(q), c = await conf(); if (b.mode != null && !MODES.includes(b.mode)) throw bad(400, 'Такого режима нет'); await kvSet('brand', { mode: b.mode ?? c.mode, max: intOf(b.max, 1, 50, c.max) }); json(s, 200, await conf()); });
  /* days: 0 без срока; off: забрать */
  A('PUT', D + '/plans', async (q, s, a) => { const b = await body(q), l = line(b.login, 120).toLowerCase().replace(/^@/, ''), u = await one('SELECT id,login FROM users WHERE login=?', l); if (!u) throw bad(404, 'Человека с таким логином нет'); if (b.off) await run('DELETE FROM plans WHERE uid=?', u.id); else { const d = intOf(b.days, 0, 3650), now = Date.now(); await run("INSERT INTO plans(uid,plan,till,at,by) VALUES(?,'pro',?,?,?) ON CONFLICT(uid) DO UPDATE SET plan=excluded.plan, till=excluded.till, at=excluded.at, by=excluded.by", u.id, d ? now + d * DAY : 0, now, a.id); await run("UPDATE inbox SET done=1 WHERE uid=? AND kind='plan'", u.id); } json(s, 200, { ok: true, login: u.login }); });
};
Object.assign(module.exports, { SCHEMA });
