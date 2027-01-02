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
CREATE INDEX IF NOT EXISTS messages_room ON messages(room, id);
CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY, at INTEGER, kind TEXT, title TEXT, text TEXT, link TEXT, pack TEXT);`);
for (const c of ['status TEXT', 'badges TEXT', 'phi REAL']) { try { db.exec('ALTER TABLE users ADD COLUMN ' + c); } catch (e) {} }
try { db.exec('CREATE INDEX IF NOT EXISTS results_user ON results(user_id)'); } catch (e) {}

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
const json = (res, code, obj, hdr = {}) => { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', ...hdr }); res.end(b); };
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
function cors(req, res) {
  const o = req.headers.origin || '';
  if (ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization'); res.setHeader('Access-Control-Max-Age', '7200');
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
const RING = new Map(); let SEQ = Date.now();
const emit = (set, ev, data) => { const s = `event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`; for (const r of set) r.write(s); let rg = RING.get(set); if (!rg) { rg = []; RING.set(set, rg); } rg.push({ id: ++SEQ, ev, data }); if (rg.length > 200) rg.splice(0, rg.length - 200); };
/* короткий опрос вместо постоянного соединения: браузер держит максимум 6 соединений на сервер */
const pollOf = (set, q, s) => { const since = +new URL(q.url, 'http://x').searchParams.get('since') || 0, rg = RING.get(set) || []; json(s, 200, { seq: SEQ, ev: since ? rg.filter(x => x.id > since) : [] }); };
const cabAva = id => { try { const r = db.prepare('SELECT data FROM cab_profiles WHERE uid=?').get(id); return r ? (JSON.parse(r.data).profile || {}).avatar || '' : ''; } catch (e) { return ''; } };
const pubUser = u => u && ({ id: u.id, login: u.login, name: u.name || u.login, avatar: u.avatar === 'cab' ? cabAva(u.id) : (u.avatar || ''), city: u.city, bio: u.bio, status: u.status || '', badges: JSON.parse(u.badges || '[]'), arch: u.arch, free: u.phi, at: u.at, tags: JSON.parse(u.tags || '[]'), role: u.role || 'user' });
const userOf = req => { const h = req.headers.authorization || '', t = h.startsWith('Bearer ') ? h.slice(7) : ''; if (!t) return null; const s = db.prepare("SELECT uid, at FROM sessions WHERE token=? AND kind='user'").get(t); if (!s || Date.now() - s.at > 90 * 864e5) return null; if (Date.now() - s.at > 864e5) db.prepare('UPDATE sessions SET at=? WHERE token=?').run(Date.now(), t); return db.prepare('SELECT * FROM users WHERE id=?').get(s.uid) || null; };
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
  const yesterday = one('SELECT COUNT(*) n FROM results WHERE at>=? AND at<?', +day0 - 864e5, +day0).n, users = one('SELECT COUNT(*) n FROM users').n, usersToday = one('SELECT COUNT(*) n FROM users WHERE at>=?', +day0).n, regDays = days.map(([a]) => one('SELECT COUNT(*) n FROM users WHERE at>=? AND at<?', a, a + 864e5).n), online = one('SELECT COUNT(*) n FROM users WHERE seen>=?', now - 6e5).n;
  const topToday = {}; all('SELECT top FROM results WHERE at>=?', +day0).forEach(r => JSON.parse(r.top || '[]').slice(0, 1).forEach(t => topToday[t] = (topToday[t] || 0) + 1));
  return { yesterday, users, usersToday, regDays, online, topToday: Object.entries(topToday).sort((a, b) => b[1] - a[1]).slice(0, 5), total, today, hour, withContact, days, packs, arch, hours, facets: fn ? facets.map(x => x / fn) : facets, modes, followers: one('SELECT COUNT(*) n FROM followers').n + one("SELECT COUNT(*) n FROM follows WHERE target='ra'").n, avgFree: one('SELECT AVG(free) f FROM results').f || 0, live: SUBS.live.size, admins: SUBS.admin.size };
}

/* ---------- маршруты ---------- */
const R = [];
const route = (m, p, fn, opt = {}) => R.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, ...opt });

route('GET', '/api/health', (q, s) => json(s, 200, { ok: true, v: 1, at: Date.now() }));
route('GET', '/api/public', (q, s) => {
  const packs = db.prepare('SELECT id, data, updated, hidden FROM packs').all().map(p => p.hidden ? { id: p.id, hidden: true } : { ...JSON.parse(p.data), id: p.id, updated: p.updated, hidden: false });
  const pc = {}; db.prepare('SELECT pack, COUNT(*) n FROM results GROUP BY pack').all().forEach(r => pc[r.pack] = r.n);
  const lastNews = db.prepare('SELECT MAX(id) m FROM news').get().m || 0;
  json(s, 200, { state: kvGet('state'), profile: kvGet('profile'), packs, packCounts: pc, lastNews, users: db.prepare('SELECT COUNT(*) n FROM users').get().n, total: db.prepare('SELECT COUNT(*) n FROM results').get().n, followers: db.prepare('SELECT COUNT(*) n FROM followers').get().n + db.prepare("SELECT COUNT(*) n FROM follows WHERE target='ra'").get().n });
});
route('GET', '/api/feed', (q, s) => json(s, 200, db.prepare('SELECT * FROM results ORDER BY id DESC LIMIT 30').all().map(pubResult)));
route('GET', '/api/live/stream', (q, s) => sse(q, s, SUBS.live));
route('GET', '/api/live/poll', (q, s) => pollOf(SUBS.live, q, s));
route('POST', '/api/results', async (q, s) => {
  if (limited(ipOf(q), 'r', 20)) return json(s, 429, { error: 'Слишком часто. Попробуйте позже.' });
  const b = await body(q), name = clip(b.name, 60).trim(); if (!name) return json(s, 400, { error: 'name' });
  const card = typeof b.card === 'string' && b.card.startsWith('data:image/') && b.card.length < 600000 ? b.card : '';
  const data = JSON.stringify({ v: (b.v || []).slice(0, 12).map(Number), charge: (b.charge || []).slice(0, 20), answers: (b.answers || []).slice(0, 20).map(a => ({ q: clip(a.q, 300), pick: clip(a.pick, 200), text: clip(a.text, 1500), charge: +a.charge || 0, w: a.w && typeof a.w === 'object' ? Object.fromEntries(Object.entries(a.w).slice(0, 12).filter(([k, x]) => /^[a-z]{2,8}$/.test(k) && Number.isFinite(x)).map(([k, x]) => [k, Math.max(-2, Math.min(2, x))])) : undefined, sinc: a.sinc == null ? null : +a.sinc, tension: a.tension == null ? null : +a.tension, ev: (a.ev || []).slice(0, 12).map(e => clip(e, 120)) })), face: b.face || null, traits: (b.traits || []).slice(0, 10), insights: (b.insights || []).slice(0, 10).map(x => clip(x, 400)), role: clip(b.role, 10), ds: /^\d{2}\.\d{2}\.\d{4}$/.test(b.ds || '') ? b.ds : '', dur: +b.dur || 0, ua: clip(q.headers['user-agent'], 160) });
  const uo = userOf(q);
  const r = db.prepare('INSERT INTO results(at,name,contact,pack,pack_title,arch,free,top,mode,data,card,ip,user_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(Date.now(), name, clip(b.contact, 80).trim(), clip(b.pack, 40), clip(b.packTitle, 80), clip(b.arch, 40), +b.free || 0, JSON.stringify((b.top || []).slice(0, 3).map(x => clip(x, 40))), clip(b.mode, 12), data, card, ipOf(q), uo ? uo.id : null);
  if (uo) db.prepare('UPDATE users SET arch=?, phi=? WHERE id=?').run(clip(b.arch, 40), +b.free || 0, uo.id);
  const row = db.prepare('SELECT * FROM results WHERE id=?').get(r.lastInsertRowid);
  emit(SUBS.admin, 'result', { ...pubResult(row), contact: row.contact, mode: row.mode, hasCard: !!card, user: uo ? uo.login : null });
  emit(SUBS.live, 'result', pubResult(row));
  json(s, 200, { id: row.id });
});
route('POST', '/api/follow', async (q, s) => {
  if (limited(ipOf(q), 'f', 10)) return json(s, 429, { error: 'Слишком часто' });
  const b = await body(q, 4e3), name = clip(b.name, 60).trim(), contact = clip(b.contact, 80).trim(); if (!name && !contact) return json(s, 400, { error: 'empty' });
  const r = db.prepare('INSERT INTO followers(at,name,contact,source) VALUES(?,?,?,?)').run(Date.now(), name, contact, clip(b.source, 40));
  emit(SUBS.admin, 'follower', { id: Number(r.lastInsertRowid), name, contact, at: Date.now() });
  json(s, 200, { ok: true, followers: db.prepare('SELECT COUNT(*) n FROM followers').get().n + db.prepare("SELECT COUNT(*) n FROM follows WHERE target='ra'").get().n });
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
A('GET', '/api/admin/poll', (q, s) => pollOf(SUBS.admin, q, s));
A('GET', '/api/admin/stats', (q, s) => json(s, 200, stats()));
A('GET', '/api/admin/results', (q, s) => {
  const u = new URL(q.url, 'http://x').searchParams, lim = Math.min(200, +u.get('limit') || 50), before = +u.get('before') || 9e15, f = u.get('q') || '', pack = u.get('pack') || '', st = u.get('status') || '';
  let sql = 'SELECT id,at,name,contact,pack,pack_title,arch,free,top,mode,star,status,note,viewed FROM results WHERE id<?', a = [before];
  if (f) { sql += ' AND (name LIKE ? OR contact LIKE ? OR arch LIKE ?)'; a.push(`%${f}%`, `%${f}%`, `%${f}%`); }
  if (pack) { sql += ' AND pack=?'; a.push(pack); } if (st === 'star') sql += ' AND star=1'; else if (st === 'unseen') sql += ' AND viewed=0'; else if (st) { sql += ' AND status=?'; a.push(st); }
  json(s, 200, db.prepare(sql + ' ORDER BY id DESC LIMIT ' + lim).all(...a).map(r => ({ ...r, top: JSON.parse(r.top || '[]') })));
});
A('GET', '/api/admin/results/:id', (q, s, a, p) => { const r = db.prepare('SELECT * FROM results WHERE id=?').get(+p.id); if (!r) return json(s, 404, { error: 'нет' }); json(s, 200, { ...r, top: JSON.parse(r.top || '[]'), data: JSON.parse(r.data || '{}') }); });
A('PATCH', '/api/admin/results/:id', async (q, s, a, p) => { const b = await body(q, 2e4); const cur = db.prepare('SELECT star,status,note FROM results WHERE id=?').get(+p.id); if (!cur) return json(s, 404, {}); db.prepare('UPDATE results SET star=?, status=?, note=? WHERE id=?').run(b.star == null ? cur.star : b.star ? 1 : 0, clip(b.status ?? cur.status, 20), clip(b.note ?? cur.note, 2000), +p.id); json(s, 200, { ok: true }); });
A('DELETE', '/api/admin/results/:id', (q, s, a, p) => { db.prepare('DELETE FROM results WHERE id=?').run(+p.id); json(s, 200, { ok: true }); });
A('GET', '/api/admin/followers', (q, s) => json(s, 200, [...db.prepare("SELECT f.at, u.name, u.contact, '@'||u.login source, u.id user_id FROM follows f JOIN users u ON u.id=f.uid WHERE f.target='ra'").all(), ...db.prepare('SELECT * FROM followers').all()].sort((a, b) => b.at - a.at).slice(0, 1000)));
/* тесты: черновики (hidden) видит только кабинет, на сайт уходит лишь отметка, что тест скрыт */
const BUILTIN = require('./ra-karta-core.js').BASE;
const PKF = ['fail', 'judge', 'shine', 'delay', 'blame', 'over', 'ctrl', 'worth', 'money', 'bound', 'past', 'aim'];
const packQ = L => (Array.isArray(L) ? L : []).slice(0, 60).map(x => {
  if (typeof x === 'string') return clip(x, 1500); if (!x || typeof x !== 'object' || !clip(x.t, 300).trim()) return null;
  const o = (Array.isArray(x.o) ? x.o : []).slice(0, 6).filter(v => Array.isArray(v) && clip(v[0], 200).trim()).map(v => [clip(v[0], 200).trim(), Object.fromEntries(PKF.filter(k => v[1] && Number.isFinite(v[1][k]) && v[1][k]).map(k => [k, Math.max(-1, Math.min(1, v[1][k]))]))]);
  return { t: clip(x.t, 300).trim(), host: clip(x.host, 500), ...(x.fu ? { fu: clip(x.fu, 300) } : {}), ...(/^[a-z]{2,12}$/.test(x.g || '') ? { g: x.g } : {}), o };
}).filter(Boolean);
A('GET', '/api/admin/packs', (q, s) => json(s, 200, db.prepare('SELECT id, data, updated, hidden FROM packs ORDER BY rowid').all().map(p => ({ ...JSON.parse(p.data), id: p.id, updated: p.updated, hidden: !!p.hidden }))));
A('PUT', '/api/admin/packs/:id', async (q, s, a, p) => {
  const b = await body(q, 3e5), id = clip(p.id, 40).replace(/[^\w-]/g, ''), n = clip(b.n, 60).trim(); if (!id || !n) return json(s, 400, { error: 'Дай тесту название' });
  const old = db.prepare('SELECT data, updated, hidden FROM packs WHERE id=?').get(id), od = old ? JSON.parse(old.data) : null, now = Math.max(Date.now(), old ? old.updated + 1 : 0);
  /* base — версия, которую открывали: чужие правки молча не затираем */
  if (b.base !== undefined && (+b.base || 0) !== (old ? old.updated : 0)) return json(s, 409, { error: 'Этот тест уже изменили на другом устройстве' });
  const hidden = !!b.hidden && id !== 'rentgen', was = od ? od.pub || (old.hidden ? 0 : od.created || now) : BUILTIN.includes(id) ? now : 0;
  const data = { n, em: clip(b.em, 8), c: /^#[0-9a-f]{6}$/i.test(b.c || '') ? b.c : '#FFB21A', d: clip(b.d, 300), q: packQ(b.q), r: packQ(b.r), au: b.au !== false, st: clip(b.st, 12), art: /^[a-z]{2,12}$/.test(b.art || '') ? b.art : '', created: !hidden && !was ? now : od ? od.created || 0 : BUILTIN.includes(id) ? 0 : now, long: clip(b.long, 1200), pub: was || (hidden ? 0 : now) };
  db.prepare('INSERT INTO packs(id,data,updated,hidden) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated=excluded.updated, hidden=excluded.hidden').run(id, JSON.stringify(data), now, hidden ? 1 : 0);
  if (b.notify && !hidden) { const nid = db.prepare('INSERT INTO news(at,kind,title,text,link,pack) VALUES(?,?,?,?,?,?)').run(Date.now(), 'pack', (was ? 'Обновлён тест «' : 'Новый тест «') + n + '»', clip(b.d, 300), 'test?p=' + id, id).lastInsertRowid; emit(SUBS.live, 'news', { id: Number(nid) }); }
  json(s, 200, { ok: true, id, updated: now });
});
A('DELETE', '/api/admin/packs/:id', (q, s, a, p) => {
  db.prepare('DELETE FROM packs WHERE id=?').run(p.id);
  /* встроенный тест возвращается к исходному, свой исчезает: новость о нём вела бы в никуда */
  if (!BUILTIN.includes(p.id)) db.prepare("DELETE FROM news WHERE kind='pack' AND pack=?").run(p.id);
  json(s, 200, { ok: true });
});
A('PUT', '/api/admin/state', async (q, s) => { const b = await body(q, 2e4), st = { ...kvGet('state'), ...b }; kvSet('state', st); emit(SUBS.live, 'state', st); emit(SUBS.admin, 'state', st); json(s, 200, st); });
A('PUT', '/api/admin/profile', async (q, s) => { const b = await body(q, 8e5); const pr = { ...kvGet('profile'), ...b }; if (pr.avatar && pr.avatar.length > 700000) pr.avatar = ''; kvSet('profile', pr); json(s, 200, pr); });
A('GET', '/api/admin/export.csv', (q, s) => {
  const rows = db.prepare('SELECT id,at,name,contact,pack_title,arch,free,top,mode,status,note FROM results ORDER BY id DESC').all();
  const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = '\ufeff' + ['id;дата;имя;контакт;пакет;архетип;свобода;тормоза;режим;статус;заметка', ...rows.map(r => [r.id, new Date(r.at).toLocaleString('ru-RU'), r.name, r.contact, r.pack_title, r.arch, Math.round(r.free * 100) + '%', JSON.parse(r.top || '[]').join(', '), r.mode, r.status, r.note].map(esc).join(';'))].join('\n');
  s.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="radar-results.csv"' }); s.end(csv);
});


/* ---------- аккаунты (волна 2) ---------- */
const LOGIN_RE = /^[a-z0-9_.]{3,24}$/;
const claimTo = (uid, ids) => (ids || []).slice(0, 50).forEach(id => db.prepare('UPDATE results SET user_id=? WHERE id=? AND user_id IS NULL').run(uid, +id));
const newSession = uid => { const t = token(); db.prepare("INSERT INTO sessions(token,at,kind,uid) VALUES(?,?,'user',?)").run(t, Date.now(), uid); return t; };
route('POST', '/api/auth/register', async (q, s) => {
  if (limited(ipOf(q), 'reg', 8)) return json(s, 429, { error: 'Слишком много регистраций. Попробуйте позже.' });
  const b = await body(q, 8e3), login = String(b.login || '').trim().toLowerCase().replace(/^@/, '');
  if (!LOGIN_RE.test(login)) return json(s, 400, { error: 'Логин: 3–24 символа — латиница, цифры, _ или .' });
  if (['ra', 'admin', 'radar', 'support'].includes(login) || db.prepare('SELECT 1 FROM users WHERE login=?').get(login)) return json(s, 400, { error: 'Такой логин уже занят' });
  if (String(b.password || '').length < 6) return json(s, 400, { error: 'Пароль — минимум 6 символов' });
  const email = clip(b.email, 120).trim(); if (email && !/^\S+@\S+\.\S+$/.test(email)) return json(s, 400, { error: 'Проверь почту' });
  if (email && db.prepare("SELECT 1 FROM users WHERE lower(email)=lower(?)").get(email)) return json(s, 400, { error: 'Эта почта уже зарегистрирована' });
  const h = hashPw(b.password), r = db.prepare('INSERT INTO users(at,login,email,salt,hash,name,contact,city,bio,avatar,tags,arch,seen,status,badges) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(Date.now(), login, email, h.salt, h.hash, clip(b.name, 60) || login, clip(b.contact, 80), clip(b.city, 60), '', '', '[]', '', Date.now(), '', '[]');
  const uid = Number(r.lastInsertRowid); claimTo(uid, b.claim);
  const last = db.prepare('SELECT arch, free FROM results WHERE user_id=? ORDER BY id DESC LIMIT 1').get(uid); if (last) db.prepare('UPDATE users SET arch=?, phi=? WHERE id=?').run(last.arch, last.free, uid);
  if (b.followRa) db.prepare('INSERT OR IGNORE INTO follows(uid,target,at) VALUES(?,?,?)').run(uid, 'ra', Date.now());
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(uid); SOC.welcome(u); emit(SUBS.admin, 'user', pubUser(u)); json(s, 200, { token: newSession(uid), user: pubUser(u) });
});
route('POST', '/api/auth/login', async (q, s) => {
  if (limited(ipOf(q), 'ul', 15)) return json(s, 429, { error: 'Слишком много попыток. Подождите 10 минут.' });
  const b = await body(q, 4e3), login = String(b.login || '').trim().toLowerCase().replace(/^@/, '');
  const u = db.prepare("SELECT * FROM users WHERE login=? OR (email<>'' AND lower(email)=?)").get(login, login);
  if (!u || !checkPw(b.password || '', u)) return json(s, 401, { error: 'Неверный логин или пароль' });
  claimTo(u.id, b.claim); json(s, 200, { token: newSession(u.id), user: pubUser(u) });
});
const U = (m, p, fn) => route(m, p, async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); return fn(q, s, u, pr); });
U('GET', '/api/me', (q, s, u) => { db.prepare('UPDATE users SET seen=? WHERE id=?').run(Date.now(), u.id); json(s, 200, { ...pubUser(u), email: u.email, contact: u.contact, private: !!u.private, follows: db.prepare('SELECT target FROM follows WHERE uid=?').all(u.id).map(x => x.target), tests: db.prepare('SELECT COUNT(*) n FROM results WHERE user_id=?').get(u.id).n }); });
U('PUT', '/api/me', async (q, s, u) => { const b = await body(q, 8e5); const av = typeof b.avatar === 'string' && b.avatar.length < 400000 && (b.avatar === '' || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.avatar)) ? b.avatar : u.avatar;
  if (b.private != null) db.prepare('UPDATE users SET private=? WHERE id=?').run(b.private ? 1 : 0, u.id);
  db.prepare('UPDATE users SET name=?, contact=?, city=?, bio=?, avatar=?, tags=?, email=? WHERE id=?').run(clip(b.name ?? u.name, 60), clip(b.contact ?? u.contact, 80), clip(b.city ?? u.city, 60), clip(b.bio ?? u.bio, 300), av, JSON.stringify((b.tags || JSON.parse(u.tags || '[]')).slice(0, 12).map(x => clip(x, 30))), clip(b.email ?? u.email, 120), u.id);
  json(s, 200, pubUser(db.prepare('SELECT * FROM users WHERE id=?').get(u.id))); });
U('POST', '/api/me/password', async (q, s, u) => { const b = await body(q, 4e3); if (!checkPw(b.old || '', u)) return json(s, 400, { error: 'Старый пароль не подходит' }); if (String(b.password || '').length < 6) return json(s, 400, { error: 'Минимум 6 символов' }); const h = hashPw(b.password); db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?').run(h.salt, h.hash, u.id); json(s, 200, { ok: true }); });
U('POST', '/api/me/logout', (q, s) => { db.prepare('DELETE FROM sessions WHERE token=?').run((q.headers.authorization || '').slice(7)); json(s, 200, { ok: true }); });
U('GET', '/api/me/results', (q, s, u) => json(s, 200, db.prepare('SELECT id,at,pack,pack_title,arch,free,top,mode,data FROM results WHERE user_id=? ORDER BY id DESC LIMIT 100').all(u.id).map(r => { const d = JSON.parse(r.data || '{}'); return { id: r.id, at: r.at, pack: r.pack, pack_title: r.pack_title, arch: r.arch, free: r.free, mode: r.mode, top: JSON.parse(r.top || '[]'), v: d.v, insights: d.insights }; })));
U('POST', '/api/me/follow', async (q, s, u) => { const b = await body(q, 2e3), tg = clip(b.target || 'ra', 40); if (b.off) db.prepare('DELETE FROM follows WHERE uid=? AND target=?').run(u.id, tg); else { db.prepare('INSERT OR IGNORE INTO follows(uid,target,at) VALUES(?,?,?)').run(u.id, tg, Date.now()); if (tg === 'ra') emit(SUBS.admin, 'follower', { name: u.name, contact: '@' + u.login, at: Date.now() }); } json(s, 200, { ok: true }); });
route('GET', '/api/users', (q, s) => { const u = new URL(q.url, 'http://x').searchParams, f = clip(u.get('q'), 40);
  const rows = f ? db.prepare("SELECT * FROM users WHERE COALESCE(private,0)=0 AND (name LIKE ? OR login LIKE ? OR city LIKE ?) ORDER BY (status<>'') DESC, id DESC LIMIT 60").all(`%${f}%`, `%${f}%`, `%${f}%`) : db.prepare("SELECT * FROM users WHERE COALESCE(private,0)=0 ORDER BY (status<>'') DESC, seen DESC LIMIT 60").all();
  json(s, 200, rows.map(pubUser)); });
route('GET', '/api/users/:login', (q, s, a, p) => { const u = db.prepare('SELECT * FROM users WHERE login=?').get(String(p.login).toLowerCase()); if (!u) return json(s, 404, { error: 'нет' }); json(s, 200, { ...pubUser(u), tests: db.prepare('SELECT COUNT(*) n FROM results WHERE user_id=?').get(u.id).n, followers: db.prepare('SELECT COUNT(*) n FROM follows WHERE target=?').get('u:' + u.id).n }); });
route('GET', '/api/news', (q, s) => json(s, 200, db.prepare('SELECT * FROM news ORDER BY id DESC LIMIT 30').all()));
A('POST', '/api/admin/news', async (q, s) => { const b = await body(q, 2e4); const r = db.prepare('INSERT INTO news(at,kind,title,text,link,pack) VALUES(?,?,?,?,?,?)').run(Date.now(), clip(b.kind || 'post', 12), clip(b.title, 120), clip(b.text, 1000), clip(b.link, 300), clip(b.pack, 40)); emit(SUBS.live, 'news', { id: Number(r.lastInsertRowid) }); json(s, 200, { id: Number(r.lastInsertRowid) }); });
A('DELETE', '/api/admin/news/:id', (q, s, a, p) => { db.prepare('DELETE FROM news WHERE id=?').run(+p.id); json(s, 200, { ok: true }); });
A('GET', '/api/admin/users', (q, s) => { const u = new URL(q.url, 'http://x').searchParams, f = clip(u.get('q'), 40);
  const rows = db.prepare(`SELECT u.*, (SELECT COUNT(*) FROM results r WHERE r.user_id=u.id) tests, (SELECT COUNT(*) FROM follows f WHERE f.uid=u.id AND f.target='ra') fol FROM users u ${f ? 'WHERE u.name LIKE ? OR u.login LIKE ? OR u.contact LIKE ? OR u.email LIKE ?' : ''} ORDER BY u.id DESC LIMIT 300`).all(...(f ? [`%${f}%`, `%${f}%`, `%${f}%`, `%${f}%`] : []));
  json(s, 200, rows.map(r => ({ ...pubUser(r), email: r.email, contact: r.contact, seen: r.seen, tests: r.tests, followsRa: !!r.fol }))); });
A('GET', '/api/admin/users/:id', (q, s, a, p) => { const u = db.prepare('SELECT * FROM users WHERE id=?').get(+p.id); if (!u) return json(s, 404, {}); json(s, 200, { ...pubUser(u), email: u.email, contact: u.contact, private: !!u.private, seen: u.seen, results: db.prepare('SELECT id,at,pack_title,arch,free,top FROM results WHERE user_id=? ORDER BY id DESC').all(u.id).map(r => ({ ...r, top: JSON.parse(r.top || '[]') })) }); });
A('PATCH', '/api/admin/users/:id', async (q, s, a, p) => { const b = await body(q, 8e3), u = db.prepare('SELECT * FROM users WHERE id=?').get(+p.id); if (!u) return json(s, 404, {}); if (b.role != null && ['user', 'moderator'].includes(b.role)) db.prepare('UPDATE users SET role=? WHERE id=?').run(b.role, u.id);
  db.prepare('UPDATE users SET status=?, badges=? WHERE id=?').run(clip(b.status ?? u.status, 30), JSON.stringify((b.badges || JSON.parse(u.badges || '[]')).slice(0, 12).map(x => clip(x, 40))), u.id); json(s, 200, pubUser(db.prepare('SELECT * FROM users WHERE id=?').get(u.id))); });
A('DELETE', '/api/admin/users/:id', (q, s, a, p) => { db.prepare("DELETE FROM sessions WHERE kind='user' AND uid=?").run(+p.id); db.prepare('DELETE FROM follows WHERE uid=?').run(+p.id); db.prepare('UPDATE results SET user_id=NULL WHERE user_id=?').run(+p.id); db.prepare('DELETE FROM users WHERE id=?').run(+p.id);
  for (const t of ['cab_profiles', 'wallet', 'wallet_log', 'vozm_open', 'vozm_state', 'game_hero', 'inbox', 'karta']) try { db.prepare(`DELETE FROM ${t} WHERE uid=?`).run(+p.id); } catch (e) {} // номер аккаунта может достаться новому человеку
  try { db.prepare("UPDATE shop_orders SET uid=0, login='', contact='' WHERE uid=?").run(+p.id); } catch (e) {}
  try { db.prepare("UPDATE buys SET uid=0, login='', contact='', note='' WHERE uid=?").run(+p.id); } catch (e) {}
  try { db.prepare("UPDATE art_orders SET uid=0, login='', contact='', place='', msg='', status=CASE status WHEN 'new' THEN 'off' ELSE status END WHERE uid=?").run(+p.id); } catch (e) {} try { require('./ra-market').forget(db, +p.id); } catch (e) { console.error('market forget', e.message); } json(s, 200, { ok: true }); });
/* личный кабинет: аккаунты, профили с бизнесом, поиск людей (cabinet.html) */
require('./cabinet-api')({ db, route, json, body, clip, limited, ipOf, token, hashPw, checkPw });
/* соцслой: профили, лайки, подписки, уведомления, статистика, роли */
const SOC = require('./social')({ db, route, json, body, clip, limited, ipOf, userOf, pubUser, emit, SUBS, checkPw });
/* «Заявки»: общий центр обращений к Александру. Кабинет, аккаунты сайта, бот в Telegram */
const IB = require('./ra-inbox')({ db, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS });
/* стена Ра, восстановление доступа, полный профиль, аналитика, расширенный профиль */
require('./ra-plus')({ db, route, A, json, body, clip, limited, ipOf, userOf, pubUser, hashPw, checkPw, emit, SUBS, kvGet, IB });

/* единый центр эфира: все разборы сайта → кабинет Ра и оверлей */
require('./ra-live')({ db, route, A, json, body, clip, limited, ipOf, userOf, emit, SUBS });
/* своя веб-аналитика: визиты, источники, устройства, цели */
require('./ra-stats')({ db, route, A, json, body, clip, limited, ipOf, userOf });
/* игра «Ра»: комнаты до 6 человек, ходы, чат, голос */
const W = require('./ra-wallet')({ db, route, json, userOf }); // общий баланс: энергия, ресурсы, состояние
const GM = require('./ra-game')({ db, route, json, body, clip, limited, ipOf, userOf, W });
/* «Возможности»: 108 карт за накопленное, заявки Александру, дар недели, начисления за дела на платформе */
const VZ = require('./ra-vozm')({ db, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, W, GM, IB });
/* «Запасы»: пакеты и боксы за деньги, заказы через Александра, оплата через Tribute, реквизиты для документов */
require('./ra-shop')({ db, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, W, VZ, IB });

/* «Галерея»: картины Александра, фото и интерьеры, бронь и заказы. Снимки лежат в папке art рядом с базой */
require('./ra-art')({ db, dir: path.join(path.dirname(DB_PATH), 'art'), route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, W, VZ, IB });

/* «Мои покупки»: курсы, консультации, клуб и другое, что оформлено вне сайта. Счётчики для меню */
require('./ra-buys')({ db, route, A, json, body, clip, limited, ipOf, userOf, emit, SUBS, IB });
/* маркетплейс возможностей: бизнесы людей, проверка, услуги, заказы, комиссия. Снимки в папке market рядом с базой */
require('./ra-market')({ db, dir: path.join(path.dirname(DB_PATH), 'market'), route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, IB });
/* карта личности: снимок, достижение за все тесты, аналитика для Александра */
require('./ra-karta')({ db, route, A, json, body, clip, limited, ipOf, userOf, emit, SUBS, W, IB });
/* «Разработка»: заявки и вопросы разработчикам РаДара */
require('./ra-dev')({ route, json, body, clip, limited, ipOf, userOf, IB });
/* кабинет Ра 1.5: главный экран, аналитика разделов, поиск. Подключается последним: читает таблицы всех модулей выше */
require('./ra-pult')({ db, A, json, body, clip });

/* платформа «Дом» (ra-dar.club/dom/): отдельный процесс со своей базой, здесь только передача адресов /api/dom/ */
let DOM = null; try { DOM = require('./dom-link')(path.dirname(DB_PATH)); } catch (e) { console.error('dom:', e.message); }

/* ---------- сервер ---------- */
http.createServer(async (req, res) => {
  if (DOM && DOM.take(req, res)) return;
  cors(req, res); if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://x');
  for (const r of R) { if (r.m !== req.method) continue; const m = u.pathname.match(r.re); if (!m) continue;
    try { let a = null; if (r.admin) { a = adminOf(req); if (!a) return json(res, 401, { error: 'Нужен вход' }); } return await r.fn(req, res, a, m.groups || {}); }
    catch (e) { console.error(e); return json(res, e.code === 413 ? 413 : e.code === 400 ? 400 : 500, { error: e.code === 413 ? 'Слишком большой запрос' : 'Ошибка сервера' }); } }
  json(res, 404, { error: 'not found' });
}).listen(PORT, '127.0.0.1', () => console.log(`РаДар API: http://127.0.0.1:${PORT}  база: ${DB_PATH}`));
setInterval(() => { db.prepare('DELETE FROM sessions WHERE at<?').run(Date.now() - 30 * 864e5); }, 36e5).unref();
