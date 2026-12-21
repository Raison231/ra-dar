#!/usr/bin/env node
/* РаДар · API платформы. Node ≥ 22.13, без внешних зависимостей (node:sqlite).
   Волна 1: результаты тестов → живая лента Ра, кабинет, пакеты вопросов, пульт эфира, подписчики.
   Волна 2 (схема заложена): аккаунты, подписки, потоки-мэтчинг, микрочаты. */
'use strict';
const http = require('node:http'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = +process.env.PORT || 8787;
const DB_PATH = process.env.DB || path.join(__dirname, 'ra.db');
const ORIGINS = (process.env.ORIGINS || 'https://ra-dar.club,https://www.ra-dar.club,https://raison231.github.io').split(',').map(s => s.trim());
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY, at INTEGER, name TEXT, contact TEXT, pack TEXT, pack_title TEXT, arch TEXT, free REAL, top TEXT, mode TEXT, data TEXT, card TEXT, star INTEGER DEFAULT 0, status TEXT DEFAULT 'new', note TEXT DEFAULT '', ip TEXT, user_id INTEGER);
CREATE INDEX IF NOT EXISTS results_at ON results(at);
CREATE TABLE IF NOT EXISTS packs(id TEXT PRIMARY KEY, data TEXT, updated INTEGER, hidden INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS followers(id INTEGER PRIMARY KEY, at INTEGER, name TEXT, contact TEXT, source TEXT, user_id INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, at INTEGER, kind TEXT, uid INTEGER);
-- волна 2
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, at INTEGER, login TEXT UNIQUE, email TEXT, salt TEXT, hash TEXT, name TEXT, contact TEXT, city TEXT, bio TEXT, avatar TEXT, tags TEXT, arch TEXT, seen INTEGER);
CREATE TABLE IF NOT EXISTS follows(uid INTEGER, target TEXT, at INTEGER, PRIMARY KEY(uid, target));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, at INTEGER, room TEXT, uid INTEGER, text TEXT);
CREATE INDEX IF NOT EXISTS messages_room ON messages(room, id);`);

const kvGet = (k, d) => { const r = db.prepare('SELECT v FROM kv WHERE k=?').get(k); return r ? JSON.parse(r.v) : d; };
const kvSet = (k, v) => db.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, JSON.stringify(v));
const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: crypto.scryptSync(String(pw), salt, 64).toString('hex') });
const checkPw = (pw, rec) => rec && crypto.timingSafeEqual(Buffer.from(hashPw(pw, rec.salt).hash, 'hex'), Buffer.from(rec.hash, 'hex'));

/* первый запуск: логин и пароль Ра */
if (!kvGet('admin')) {
  const pw = process.env.ADMIN_PASS || crypto.randomBytes(6).toString('base64url');
  kvSet('admin', { login: process.env.ADMIN_LOGIN || 'ra', ...hashPw(pw) });
  console.log(`\n  РаДар: создан доступ в кабинет — логин: ${process.env.ADMIN_LOGIN || 'ra'}  пароль: ${pw}\n`);
}
if (!kvGet('profile')) kvSet('profile', { name: 'Александр Ра', role: 'Автор системы «РаДар»', bio: 'Диагностика и прогнозирование модели поведения человека: цифровая психология, профайлинг, физиогномика.', avatar: '', links: { tg: 'https://t.me/radar_cena', cards: 'https://t.me/+9Zqqbzk8JoUyNTFi', net: 'https://t.me/+LnBc07E2Pr4wNzVi', site: 'https://vsfere.site/radar' }, highlights: [] });
if (!kvGet('state')) kvSet('state', { activePack: 'rentgen', announce: '', live: { on: false, pack: 'rentgen', qi: 0, q: '' }, deal: 'phi' });

/* ---------- утилиты ---------- */
const json = (res, code, obj, hdr = {}) => { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...hdr }); res.end(b); };
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
function cors(req, res) {
  const o = req.headers.origin || '';
  if (ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}
const body = (req, max = 1.2e6) => new Promise((ok, no) => { let n = 0; const ch = []; req.on('data', c => { n += c.length; if (n > max) { no(Object.assign(new Error('too big'), { code: 413 })); req.destroy(); } else ch.push(c); }); req.on('end', () => { try { ok(ch.length ? JSON.parse(Buffer.concat(ch)) : {}); } catch (e) { no(Object.assign(e, { code: 400 })); } }); });
const ipOf = req => (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const BUCKET = new Map(); // ограничение частоты: 30 запросов / 10 минут на IP для публичных записей
const limited = (ip, key, max = 30, win = 6e5) => { const k = key + ip, now = Date.now(), b = BUCKET.get(k) || []; const fresh = b.filter(t => now - t < win); fresh.push(now); BUCKET.set(k, fresh); if (BUCKET.size > 5e4) BUCKET.clear(); return fresh.length > max; };
const token = () => crypto.randomBytes(24).toString('base64url');
const adminOf = req => { const h = req.headers.authorization || '', t = h.startsWith('Bearer ') ? h.slice(7) : new URL(req.url, 'http://x').searchParams.get('token'); if (!t) return null; const s = db.prepare("SELECT * FROM sessions WHERE token=? AND kind='admin'").get(t); if (!s || Date.now() - s.at > 30 * 864e5) return null; return s; };

/* ---------- живые потоки (SSE) ---------- */
const SUBS = { admin: new Set(), live: new Set() };
function sse(req, res, set) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n'); set.add(res); const ka = setInterval(() => res.write(': ka\n\n'), 25000);
  req.on('close', () => { clearInterval(ka); set.delete(res); });
}
const emit = (set, ev, data) => { const s = `event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`; for (const r of set) r.write(s); };
const pubResult = r => ({ id: r.id, at: r.at, name: clip(r.name, 40), arch: r.arch, free: r.free, top: JSON.parse(r.top || '[]'), pack: r.pack, packTitle: r.pack_title });

/* ---------- статистика ---------- */
function stats() {
  const now = Date.now(), day0 = new Date(); day0.setHours(0, 0, 0, 0);
  const one = (q, ...a) => db.prepare(q).get(...a);
  const all = (q, ...a) => db.prepare(q).all(...a);
  const total = one('SELECT COUNT(*) n FROM results').n, today = one('SELECT COUNT(*) n FROM results WHERE at>=?', +day0).n;
  const hour = one('SELECT COUNT(*) n FROM results WHERE at>=?', now - 36e5).n;
  const withContact = one("SELECT COUNT(*) n FROM results WHERE contact<>''").n;
  const days = []; for (let i = 13; i >= 0; i--) { const a = +day0 - i * 864e5; days.push([a, one('SELECT COUNT(*) n FROM results WHERE at>=? AND at<?', a, a + 864e5).n]); }
  const packs = all('SELECT pack, pack_title t, COUNT(*) n, AVG(free) f FROM results GROUP BY pack ORDER BY n DESC');
  const arch = all('SELECT arch, COUNT(*) n FROM results GROUP BY arch ORDER BY n DESC');
  const hours = new Array(24).fill(0); all('SELECT at FROM results WHERE at>=?', now - 30 * 864e5).forEach(r => hours[new Date(r.at).getHours()]++);
  const facets = new Array(12).fill(0); let fn = 0; all('SELECT data FROM results ORDER BY id DESC LIMIT 500').forEach(r => { try { const v = JSON.parse(r.data).v; if (v && v.length === 12) { v.forEach((x, i) => facets[i] += x); fn++; } } catch (e) {} });
  const modes = all('SELECT mode, COUNT(*) n FROM results GROUP BY mode');
  return { total, today, hour, withContact, days, packs, arch, hours, facets: fn ? facets.map(x => x / fn) : facets, modes, followers: one('SELECT COUNT(*) n FROM followers').n, avgFree: one('SELECT AVG(free) f FROM results').f || 0, live: SUBS.live.size, admins: SUBS.admin.size };
}

/* ---------- маршруты ---------- */
const R = [];
const route = (m, p, fn, opt = {}) => R.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, ...opt });

route('GET', '/api/health', (q, s) => json(s, 200, { ok: true, v: 1, at: Date.now() }));
route('GET', '/api/public', (q, s) => {
  const packs = db.prepare('SELECT id, data, updated, hidden FROM packs').all().map(p => ({ ...JSON.parse(p.data), id: p.id, updated: p.updated, hidden: !!p.hidden }));
  json(s, 200, { state: kvGet('state'), profile: kvGet('profile'), packs, total: db.prepare('SELECT COUNT(*) n FROM results').get().n, followers: db.prepare('SELECT COUNT(*) n FROM followers').get().n });
});
route('GET', '/api/feed', (q, s) => json(s, 200, db.prepare('SELECT * FROM results ORDER BY id DESC LIMIT 30').all().map(pubResult)));
route('GET', '/api/live/stream', (q, s) => sse(q, s, SUBS.live));
route('POST', '/api/results', async (q, s) => {
  if (limited(ipOf(q), 'r', 20)) return json(s, 429, { error: 'Слишком часто. Попробуйте позже.' });
  const b = await body(q), name = clip(b.name, 60).trim(); if (!name) return json(s, 400, { error: 'name' });
  const card = typeof b.card === 'string' && b.card.startsWith('data:image/') && b.card.length < 600000 ? b.card : '';
  const data = JSON.stringify({ v: (b.v || []).slice(0, 12).map(Number), charge: (b.charge || []).slice(0, 20), answers: (b.answers || []).slice(0, 20).map(a => ({ q: clip(a.q, 300), pick: clip(a.pick, 200), text: clip(a.text, 1500), charge: +a.charge || 0, sinc: a.sinc == null ? null : +a.sinc, tension: a.tension == null ? null : +a.tension, ev: (a.ev || []).slice(0, 12).map(e => clip(e, 120)) })), face: b.face || null, traits: (b.traits || []).slice(0, 10), insights: (b.insights || []).slice(0, 10).map(x => clip(x, 400)), role: clip(b.role, 10), dur: +b.dur || 0, ua: clip(q.headers['user-agent'], 160) });
  const r = db.prepare('INSERT INTO results(at,name,contact,pack,pack_title,arch,free,top,mode,data,card,ip) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(Date.now(), name, clip(b.contact, 80).trim(), clip(b.pack, 40), clip(b.packTitle, 80), clip(b.arch, 40), +b.free || 0, JSON.stringify((b.top || []).slice(0, 3).map(x => clip(x, 40))), clip(b.mode, 12), data, card, ipOf(q));
  const row = db.prepare('SELECT * FROM results WHERE id=?').get(r.lastInsertRowid);
  emit(SUBS.admin, 'result', { ...pubResult(row), contact: row.contact, mode: row.mode, hasCard: !!card });
  emit(SUBS.live, 'result', pubResult(row));
  json(s, 200, { id: row.id });
});
route('POST', '/api/follow', async (q, s) => {
  if (limited(ipOf(q), 'f', 10)) return json(s, 429, { error: 'Слишком часто' });
  const b = await body(q, 4e3), name = clip(b.name, 60).trim(), contact = clip(b.contact, 80).trim(); if (!name && !contact) return json(s, 400, { error: 'empty' });
  const r = db.prepare('INSERT INTO followers(at,name,contact,source) VALUES(?,?,?,?)').run(Date.now(), name, contact, clip(b.source, 40));
  emit(SUBS.admin, 'follower', { id: Number(r.lastInsertRowid), name, contact, at: Date.now() });
  json(s, 200, { ok: true, followers: db.prepare('SELECT COUNT(*) n FROM followers').get().n });
});

/* кабинет */
route('POST', '/api/admin/login', async (q, s) => {
  if (limited(ipOf(q), 'l', 12)) return json(s, 429, { error: 'Слишком много попыток. Подождите 10 минут.' });
  const b = await body(q, 4e3), a = kvGet('admin');
  if (!a || String(b.login || '').trim().toLowerCase() !== a.login.toLowerCase() || !checkPw(b.password || '', a)) return json(s, 401, { error: 'Неверный логин или пароль' });
  const t = token(); db.prepare("INSERT INTO sessions(token,at,kind) VALUES(?,?,'admin')").run(t, Date.now()); json(s, 200, { token: t, login: a.login });
});
const A = (m, p, fn) => route(m, p, fn, { admin: true });
A('GET', '/api/admin/me', (q, s) => json(s, 200, { login: kvGet('admin').login }));
A('POST', '/api/admin/logout', (q, s, a) => { db.prepare('DELETE FROM sessions WHERE token=?').run(a.token); json(s, 200, { ok: true }); });
A('POST', '/api/admin/password', async (q, s) => {
  const b = await body(q, 4e3), a = kvGet('admin'); if (!checkPw(b.old || '', a)) return json(s, 400, { error: 'Старый пароль не подходит' });
  if (String(b.password || '').length < 6) return json(s, 400, { error: 'Пароль — минимум 6 символов' });
  kvSet('admin', { login: clip(b.login || a.login, 40).trim() || a.login, ...hashPw(b.password) }); db.prepare("DELETE FROM sessions WHERE kind='admin'").run(); json(s, 200, { ok: true });
});
A('GET', '/api/admin/stream', (q, s) => sse(q, s, SUBS.admin));
A('GET', '/api/admin/stats', (q, s) => json(s, 200, stats()));
A('GET', '/api/admin/results', (q, s) => {
  const u = new URL(q.url, 'http://x').searchParams, lim = Math.min(200, +u.get('limit') || 50), before = +u.get('before') || 9e15, f = u.get('q') || '', pack = u.get('pack') || '', st = u.get('status') || '';
  let sql = 'SELECT id,at,name,contact,pack,pack_title,arch,free,top,mode,star,status,note FROM results WHERE id<?', a = [before];
  if (f) { sql += ' AND (name LIKE ? OR contact LIKE ? OR arch LIKE ?)'; a.push(`%${f}%`, `%${f}%`, `%${f}%`); }
  if (pack) { sql += ' AND pack=?'; a.push(pack); } if (st === 'star') sql += ' AND star=1'; else if (st) { sql += ' AND status=?'; a.push(st); }
  json(s, 200, db.prepare(sql + ' ORDER BY id DESC LIMIT ' + lim).all(...a).map(r => ({ ...r, top: JSON.parse(r.top || '[]') })));
});
A('GET', '/api/admin/results/:id', (q, s, a, p) => { const r = db.prepare('SELECT * FROM results WHERE id=?').get(+p.id); if (!r) return json(s, 404, { error: 'нет' }); json(s, 200, { ...r, top: JSON.parse(r.top || '[]'), data: JSON.parse(r.data || '{}') }); });
A('PATCH', '/api/admin/results/:id', async (q, s, a, p) => { const b = await body(q, 2e4); const cur = db.prepare('SELECT star,status,note FROM results WHERE id=?').get(+p.id); if (!cur) return json(s, 404, {}); db.prepare('UPDATE results SET star=?, status=?, note=? WHERE id=?').run(b.star == null ? cur.star : b.star ? 1 : 0, clip(b.status ?? cur.status, 20), clip(b.note ?? cur.note, 2000), +p.id); json(s, 200, { ok: true }); });
A('DELETE', '/api/admin/results/:id', (q, s, a, p) => { db.prepare('DELETE FROM results WHERE id=?').run(+p.id); json(s, 200, { ok: true }); });
A('GET', '/api/admin/followers', (q, s) => json(s, 200, db.prepare('SELECT * FROM followers ORDER BY id DESC LIMIT 500').all()));
A('PUT', '/api/admin/packs/:id', async (q, s, a, p) => { const b = await body(q, 3e5); const id = clip(p.id, 40).replace(/[^\w-]/g, ''); db.prepare('INSERT INTO packs(id,data,updated,hidden) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated=excluded.updated, hidden=excluded.hidden').run(id, JSON.stringify({ n: clip(b.n, 60), em: clip(b.em, 8), c: clip(b.c, 12), d: clip(b.d, 300), q: (b.q || []).slice(0, 40), r: (b.r || []).slice(0, 40) }), Date.now(), b.hidden ? 1 : 0); json(s, 200, { ok: true, id }); });
A('DELETE', '/api/admin/packs/:id', (q, s, a, p) => { db.prepare('DELETE FROM packs WHERE id=?').run(p.id); json(s, 200, { ok: true }); });
A('PUT', '/api/admin/state', async (q, s) => { const b = await body(q, 2e4), st = { ...kvGet('state'), ...b }; kvSet('state', st); emit(SUBS.live, 'state', st); emit(SUBS.admin, 'state', st); json(s, 200, st); });
A('PUT', '/api/admin/profile', async (q, s) => { const b = await body(q, 8e5); const pr = { ...kvGet('profile'), ...b }; if (pr.avatar && pr.avatar.length > 700000) pr.avatar = ''; kvSet('profile', pr); json(s, 200, pr); });
A('GET', '/api/admin/export.csv', (q, s) => {
  const rows = db.prepare('SELECT id,at,name,contact,pack_title,arch,free,top,mode,status,note FROM results ORDER BY id DESC').all();
  const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = '\ufeff' + ['id;дата;имя;контакт;пакет;архетип;свобода;тормоза;режим;статус;заметка', ...rows.map(r => [r.id, new Date(r.at).toLocaleString('ru-RU'), r.name, r.contact, r.pack_title, r.arch, Math.round(r.free * 100) + '%', JSON.parse(r.top || '[]').join(', '), r.mode, r.status, r.note].map(esc).join(';'))].join('\n');
  s.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="radar-results.csv"' }); s.end(csv);
});

/* личный кабинет: аккаунты, профили с бизнесом, поиск людей (cabinet.html) */
require('./cabinet-api')({ db, route, json, body, clip, limited, ipOf, token, hashPw, checkPw });

/* ---------- сервер ---------- */
http.createServer(async (req, res) => {
  cors(req, res); if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://x');
  for (const r of R) { if (r.m !== req.method) continue; const m = u.pathname.match(r.re); if (!m) continue;
    try { let a = null; if (r.admin) { a = adminOf(req); if (!a) return json(res, 401, { error: 'Нужен вход' }); } return await r.fn(req, res, a, m.groups || {}); }
    catch (e) { console.error(e); return json(res, e.code === 413 ? 413 : e.code === 400 ? 400 : 500, { error: e.code === 413 ? 'Слишком большой запрос' : 'Ошибка сервера' }); } }
  json(res, 404, { error: 'not found' });
}).listen(PORT, '127.0.0.1', () => console.log(`РаДар API: http://127.0.0.1:${PORT}  база: ${DB_PATH}`));
setInterval(() => { db.prepare('DELETE FROM sessions WHERE at<?').run(Date.now() - 30 * 864e5); }, 36e5).unref();
