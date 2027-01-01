#!/usr/bin/env node
/* Дом · сервер платформы: аккаунты, баллы, проекты, маркетплейс, админка, аналитика. Node >= 22.13, без пакетов.
   Отдельная программа со своей базой (DOM_DB). РаДар её только запускает и передаёт ей адреса /api/dom/ (dom-link.js).
   Сама по себе: DOM_DB=./dom.db DOM_PORT=8790 node dom-server.js */
'use strict';
const http = require('node:http'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');
const scrypt = promisify(crypto.scrypt), gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);
const DB_PATH = process.env.DOM_DB || path.join(__dirname, 'dom.db');
const ORIGINS = (process.env.DOM_ORIGINS || 'https://ra-dar.club,https://www.ra-dar.club').split(',').map(s => s.trim());
/* sha256 одноразового кода, который делает первый аккаунт администратором. Сам код в открытый репозиторий не кладём. */
const SETUP = process.env.DOM_SETUP_HASH || '0afba06210123556424bd5c1c0d28cf8f694edfbbde00310343d2200bc539b38';
const DAY = 864e5, KINDS = ['house', 'items', 'cars', 'interior'];
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=OFF;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, login TEXT UNIQUE, email TEXT DEFAULT '', name TEXT DEFAULT '', bio TEXT DEFAULT '', salt TEXT, hash TEXT, wsalt TEXT, whash TEXT, role TEXT DEFAULT 'user', ref INTEGER, seen INTEGER, blocked INTEGER DEFAULT 0, balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0), slots INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(th TEXT PRIMARY KEY, uid INTEGER, at INTEGER);
CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, uid INTEGER, at INTEGER, kind TEXT, ref TEXT, n INTEGER, UNIQUE(uid, ref));
CREATE INDEX IF NOT EXISTS ledger_uid ON ledger(uid, id);
CREATE TABLE IF NOT EXISTS projects(uid INTEGER, id TEXT, name TEXT, kind TEXT, at INTEGER, size INTEGER, data BLOB, cover BLOB, cv INTEGER, del INTEGER DEFAULT 0, PRIMARY KEY(uid, id));
CREATE TABLE IF NOT EXISTS works(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, pid TEXT, at INTEGER, upd INTEGER, title TEXT, descr TEXT, kind TEXT, price INTEGER DEFAULT 0, data BLOB, cover BLOB, official INTEGER DEFAULT 0, st TEXT DEFAULT 'on', boost INTEGER DEFAULT 0, views INTEGER DEFAULT 0, UNIQUE(uid, pid));
CREATE TABLE IF NOT EXISTS likes(uid INTEGER, wid INTEGER, at INTEGER, PRIMARY KEY(uid, wid));
CREATE INDEX IF NOT EXISTS likes_w ON likes(wid);
CREATE TABLE IF NOT EXISTS takes(uid INTEGER, wid INTEGER, at INTEGER, price INTEGER, PRIMARY KEY(uid, wid));
CREATE INDEX IF NOT EXISTS takes_w ON takes(wid);
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY AUTOINCREMENT, wid INTEGER, uid INTEGER, at INTEGER, text TEXT);
CREATE INDEX IF NOT EXISTS comments_w ON comments(wid);
CREATE TABLE IF NOT EXISTS follows(uid INTEGER, target INTEGER, at INTEGER, PRIMARY KEY(uid, target));
CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY, at INTEGER, kind TEXT, uid INTEGER, wid INTEGER, text TEXT, contact TEXT, done INTEGER DEFAULT 0);`);

const P = q => { let s = P.c.get(q); if (!s) P.c.set(q, s = db.prepare(q)); return s; }; P.c = new Map();
const one = (q, ...a) => P(q).get(...a), all = (q, ...a) => P(q).all(...a), run = (q, ...a) => P(q).run(...a);
const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
const kv = (k, d) => { const r = one('SELECT v FROM kv WHERE k=?', k); return r ? JSON.parse(r.v) : d; }, kvSet = (k, v) => run('INSERT INTO kv VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v));

/* ---------- числа, которые видит человек; меняются в админке ---------- */
const CONF = { start: 300, free: 30, slot: 20, boost: 50, boostDays: 3, project: 50, publish: 50, copy: 10, invite: 50, daily: 5, maxPrice: 1000 };
const conf = () => ({ ...CONF, ...kv('conf', {}) });
const infoOf = c => ({ start: c.start, maxPrice: c.maxPrice, free: c.free, boostDays: c.boostDays,
  earn: [{ k: 'project', n: c.project, title: 'Первый сохранённый проект' }, { k: 'publish', n: c.publish, title: 'Первая публикация в маркетплейсе' }, { k: 'invite', n: c.invite, title: 'Приглашённый человек сохранил свой первый проект' }, { k: 'copy', n: c.copy, title: 'Кто-то взял вашу работу' }, { k: 'daily', n: c.daily, title: 'Вход раз в день' }],
  spend: [{ k: 'work', n: null, title: 'Платная работа другого автора: баллы получает автор' }, { k: 'boost', n: c.boost, title: `Поднять свою работу в ленте на ${c.boostDays} дн.` }, { k: 'slot', n: c.slot, title: `Место под проект сверх ${c.free} бесплатных` }] });

/* ---------- утилиты ---------- */
const bad = (code, msg, x) => Object.assign(new Error(msg), { http: code, x });
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); res.end(JSON.stringify(o)); };
const clip = (s, n) => String(s == null ? '' : s).slice(0, n), line = (s, n) => clip(s, n * 4).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, n);
const MAXJ = 8e6;
/* ждём тело не больше max байт по сети; сжатое раскрываем с пределом MAXJ */
const body = (req, max = 2e4) => new Promise((ok, no) => { let n = 0; const ch = []; req.on('data', c => { n += c.length; if (n > max) { no(bad(413, 'Слишком большой файл')); req.pause(); } else ch.push(c); }); req.on('error', no); req.on('end', async () => { try { let b = Buffer.concat(ch); if (req.headers['content-encoding'] === 'gzip') b = await gunzip(b, { maxOutputLength: MAXJ }).catch(() => { throw bad(413, 'Слишком большой проект'); }); const o = b.length ? JSON.parse(b) : {}; ok(o && typeof o === 'object' ? o : {}); } catch (e) { no(e.http ? e : bad(400, 'Не получилось прочитать запрос')); } }); });
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',').pop().trim();
const BUCKET = new Map();
const limited = (who, key, max, win = 6e5) => { const k = key + '|' + who, now = Date.now(); let b = BUCKET.get(k); if (!b || now - b.t > win) BUCKET.set(k, b = { t: now, n: 0, w: win }); return ++b.n > max; };
setInterval(() => { const n = Date.now(); for (const [k, b] of BUCKET) if (n - b.t > b.w) BUCKET.delete(k); run('DELETE FROM sessions WHERE at<?', n - 90 * DAY); }, 6e5).unref();
const guard = (who, key, max, win, msg = 'Слишком часто. Попробуйте чуть позже.') => { if (limited(who, key, max, win)) throw bad(429, msg); };
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const hashPw = async (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: (await scrypt(String(pw), salt, 64)).toString('hex') });
const checkPw = async (pw, salt, hash) => { const h = (await hashPw(clip(pw, 200), salt || 'x')).hash; return !!hash && crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(hash, 'hex')); };
const newSession = uid => { const t = crypto.randomBytes(24).toString('base64url'); run('INSERT INTO sessions VALUES(?,?,?)', sha(t), uid, Date.now()); return t; };
const uidOfToken = t => { if (!t) return null; const s = one('SELECT s.uid, s.at FROM sessions s JOIN users u ON u.id=s.uid WHERE s.th=? AND u.blocked=0', sha(t)); return s && Date.now() - s.at < 90 * DAY ? s.uid : null; };
const tokOf = q => { const h = q.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : ''; };
const userOf = q => { const id = uidOfToken(tokOf(q)); if (!id) return null; const u = one('SELECT * FROM users WHERE id=?', id), n = Date.now(); if (n - (u.seen || 0) > 6e4) { run('UPDATE users SET seen=? WHERE id=?', n, id); run('UPDATE sessions SET at=? WHERE th=?', n, sha(tokOf(q))); } return u; };
/* картинка приходит как dataURL; тип проверяем по первым байтам */
const image = s => { const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(typeof s === 'string' && s.length < 560000 ? s : ''); if (!m) return null; const b = Buffer.from(m[1], 'base64'); return mime(b) ? b : null; };
const mime = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'image/png' : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : '';
/* проект чужого человека открывается в чужом браузере: убираем из строк и ключей всё, из чего собирается разметка */
const SWAP = { '<': '‹', '>': '›', '"': '″', "'": '’', '`': '’' };
const clean = (v, d = 0) => { if (d > 60) throw bad(400, 'Слишком сложный проект'); if (typeof v === 'string') return v.replace(/[<>"'`]/g, c => SWAP[c]).replace(/javascript:/gi, ''); if (Array.isArray(v)) return v.map(x => clean(x, d + 1)); if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') o[clean(k)] = clean(x, d + 1); return o; } return v; };
const intOf = (v, a, b, d = 0) => { if (v == null || v === '') return d; const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

/* ---------- баллы: запись в журнале и баланс меняются вместе ---------- */
function points(uid, n, kind, ref) { // вызывать внутри tx; повтор с тем же ref ничего не делает
  if (!n) return false; if (n < 0 && one('SELECT balance b FROM users WHERE id=?', uid).b < -n) throw bad(402, `Не хватает баллов: нужно ${-n}`, { need: -n });
  if (!run('INSERT OR IGNORE INTO ledger(uid,at,kind,ref,n) VALUES(?,?,?,?,?)', uid, Date.now(), kind, ref, n).changes) return false;
  run('UPDATE users SET balance=balance+? WHERE id=?', n, uid); return true;
}
const uniq = k => k + ':' + crypto.randomBytes(8).toString('hex');
const ev = (q, uid, name, val = '') => { try { const vid = clip(q.headers['x-dom-vid'], 40).replace(/[^\w-]/g, ''), sid = clip(q.headers['x-dom-sid'], 40).replace(/[^\w-]/g, ''); if (vid && sid) { run('INSERT INTO t_ev(at,vid,sid,uid,name,path,val) VALUES(?,?,?,?,?,?,?)', Date.now(), vid, sid, uid, name, '', clip(val, 200)); if (uid) run('UPDATE t_hits SET uid=? WHERE vid=? AND uid IS NULL', uid, vid); } } catch (e) { console.error(e.message); } };

/* ---------- маршруты ---------- */
const R = [];
const route = (m, p, fn, o = {}) => R.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, ...o });
const U = (m, p, fn) => route(m, '/api/dom' + p, fn, { user: 1 }), A = (m, p, fn) => route(m, p, fn, { admin: 1 }), G = (m, p, fn) => route(m, '/api/dom' + p, fn);
const qs = q => new URL(q.url, 'http://x').searchParams;
require('./dom-stats')({ db, route, A, json, body, clip, limited, ipOf, uidOfToken });

G('GET', '/health', (q, s) => json(s, 200, { ok: true, v: 1 }));
G('GET', '/info', (q, s) => json(s, 200, { on: true, ...infoOf(conf()), users: one('SELECT COUNT(*) n FROM users WHERE blocked=0').n, works: one("SELECT COUNT(*) n FROM works WHERE st='on'").n }));

/* аккаунт */
const LOGIN = /^[a-z0-9_.]{3,24}$/, TAKEN = ['admin', 'administrator', 'support', 'root', 'moderator', 'domokroy', 'radar', 'ra'];
const loginOf = v => line(v, 120).toLowerCase().replace(/^@/, '');
const meOf = u => ({ id: u.id, login: u.login, name: u.name || u.login, email: u.email, bio: u.bio, role: u.role, at: u.at, balance: u.balance, slots: u.slots, word: !!u.whash });
const daily = u => { const d = new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 10); if (new Date(u.at + 4 * 36e5).toISOString().slice(0, 10) !== d) tx(() => points(u.id, conf().daily, 'daily', 'daily:' + d)); return one('SELECT * FROM users WHERE id=?', u.id); };
G('POST', '/auth/register', async (q, s) => {
  guard(ipOf(q), 'reg', 8, 36e5, 'Слишком много регистраций с этого адреса. Попробуйте через час.');
  const b = await body(q), login = loginOf(b.login), email = line(b.email, 120).toLowerCase(), pw = String(b.password || '');
  if (!LOGIN.test(login)) throw bad(400, 'Логин: от 3 до 24 символов, латиница, цифры, точка или _');
  if (pw.length < 8 || pw.length > 200) throw bad(400, 'Пароль: не короче 8 символов');
  if (pw.toLowerCase() === login) throw bad(400, 'Пароль не должен совпадать с логином');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad(400, 'Проверьте почту');
  if (!b.agree) throw bad(400, 'Нужно согласие на хранение данных аккаунта');
  const word = norm(b.word); if (word && word.length < 4) throw bad(400, 'Контрольное слово: не короче 4 букв');
  const h = await hashPw(pw), w = word ? await hashPw(word) : { salt: null, hash: null };
  const id = tx(() => {
    if (TAKEN.includes(login) || one('SELECT 1 FROM users WHERE login=?', login)) throw bad(400, 'Такой логин уже занят');
    if (email && one('SELECT 1 FROM users WHERE email=?', email)) throw bad(400, 'Эта почта уже зарегистрирована');
    const rf = one('SELECT id FROM users WHERE login=? AND blocked=0', loginOf(b.ref)), n = Date.now();
    const id = Number(run('INSERT INTO users(at,login,email,name,salt,hash,wsalt,whash,ref,seen) VALUES(?,?,?,?,?,?,?,?,?,?)', n, login, email, line(b.name, 60) || login, h.salt, h.hash, w.salt, w.hash, rf ? rf.id : null, n).lastInsertRowid);
    points(id, conf().start, 'start', 'start'); return id;
  });
  ev(q, id, 'auth:register', login); json(s, 200, { token: newSession(id), user: meOf(one('SELECT * FROM users WHERE id=?', id)) });
});
const norm = w => line(w, 60).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
G('POST', '/auth/login', async (q, s) => {
  const b = await body(q), login = loginOf(b.login); guard(ipOf(q), 'login', 20, 6e5, 'Слишком много попыток. Подождите 10 минут.'); guard(login, 'loginu', 10, 6e5, 'Слишком много попыток. Подождите 10 минут.');
  const u = one("SELECT * FROM users WHERE login=? OR (email<>'' AND email=?)", login, login);
  if (!await checkPw(b.password, u && u.salt, u && u.hash)) throw bad(401, 'Неверный логин или пароль');
  if (u.blocked) throw bad(403, 'Аккаунт заблокирован'); ev(q, u.id, 'auth:login', u.login); json(s, 200, { token: newSession(u.id), user: meOf(daily(u)) });
});
G('POST', '/auth/recover', async (q, s) => {
  const b = await body(q), login = loginOf(b.login); guard(ipOf(q), 'rec', 6, 36e5, 'Слишком много попыток. Попробуйте через час.'); guard(login, 'recu', 5, 36e5, 'Слишком много попыток. Попробуйте через час.');
  const u = one("SELECT * FROM users WHERE login=? OR (email<>'' AND email=?)", login, login), ok = await checkPw(norm(b.word), u && u.wsalt, u && u.whash);
  if (!ok) throw bad(400, 'Логин или контрольное слово не подходят'); if (String(b.password || '').length < 8) throw bad(400, 'Новый пароль: не короче 8 символов');
  const h = await hashPw(clip(b.password, 200)); tx(() => { run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, u.id); run('DELETE FROM sessions WHERE uid=?', u.id); }); json(s, 200, { ok: true, login: u.login });
});
G('POST', '/auth/help', async (q, s) => { guard(ipOf(q), 'help', 4, 36e5); const b = await body(q), u = one("SELECT id FROM users WHERE login=? OR (email<>'' AND email=?)", loginOf(b.login), loginOf(b.login)); if (!line(b.contact, 120)) throw bad(400, 'Оставьте контакт для связи'); run("INSERT INTO inbox(at,kind,uid,text,contact) VALUES(?,'access',?,?,?)", Date.now(), u ? u.id : null, line(b.login, 120), line(b.contact, 120)); json(s, 200, { ok: true }); });
U('POST', '/auth/logout', (q, s) => { run('DELETE FROM sessions WHERE th=?', sha(tokOf(q))); json(s, 200, { ok: true }); });
U('GET', '/me', (q, s, u) => { u = daily(u); json(s, 200, { ...meOf(u), projects: one('SELECT COUNT(*) n FROM projects WHERE uid=? AND del=0', u.id).n, limit: conf().free + u.slots, invited: one('SELECT COUNT(*) n FROM users WHERE ref=?', u.id).n, followers: one('SELECT COUNT(*) n FROM follows WHERE target=?', u.id).n, log: all('SELECT at,kind,ref,n FROM ledger WHERE uid=? ORDER BY id DESC LIMIT 60', u.id) }); });
U('PUT', '/me', async (q, s, u) => {
  const b = await body(q), email = b.email == null ? u.email : line(b.email, 120).toLowerCase(); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad(400, 'Проверьте почту'); if (email && one('SELECT 1 FROM users WHERE email=? AND id<>?', email, u.id)) throw bad(400, 'Эта почта уже занята');
  run('UPDATE users SET name=?, bio=?, email=? WHERE id=?', b.name == null ? u.name : line(b.name, 60) || u.login, b.bio == null ? u.bio : line(b.bio, 400), email, u.id); json(s, 200, meOf(one('SELECT * FROM users WHERE id=?', u.id)));
});
U('POST', '/me/password', async (q, s, u) => {
  guard(u.id, 'pw', 8); const b = await body(q); if (!await checkPw(b.old, u.salt, u.hash)) throw bad(400, 'Нынешний пароль не подходит');
  if (b.word != null) { const w = norm(b.word); if (w.length < 4) throw bad(400, 'Контрольное слово: не короче 4 букв'); const h = await hashPw(w); run('UPDATE users SET wsalt=?, whash=? WHERE id=?', h.salt, h.hash, u.id); }
  if (b.password != null) { if (String(b.password).length < 8) throw bad(400, 'Пароль: не короче 8 символов'); const h = await hashPw(clip(b.password, 200)); tx(() => { run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, u.id); run('DELETE FROM sessions WHERE uid=? AND th<>?', u.id, sha(tokOf(q))); }); }
  json(s, 200, { ok: true });
});
function forget(id) { tx(() => { for (const t of ['sessions', 'projects', 'likes', 'takes', 'comments', 'follows', 'ledger', 'inbox']) run(`DELETE FROM ${t} WHERE uid=?`, id); run('DELETE FROM follows WHERE target=?', id); for (const w of all('SELECT id FROM works WHERE uid=?', id)) dropWork(w.id); run('UPDATE users SET ref=NULL WHERE ref=?', id); run("UPDATE t_hits SET uid=NULL WHERE uid=?", id); run("UPDATE t_ev SET uid=NULL, val=CASE WHEN name LIKE 'auth:%' THEN '' ELSE val END WHERE uid=?", id); run('DELETE FROM users WHERE id=?', id); }); }
const dropWork = w => { for (const t of ['likes', 'takes', 'comments', 'inbox']) run(`DELETE FROM ${t} WHERE wid=?`, w); run('DELETE FROM works WHERE id=?', w); };
U('POST', '/me/delete', async (q, s, u) => { guard(u.id, 'pw', 8); const b = await body(q); if (!await checkPw(b.password, u.salt, u.hash)) throw bad(400, 'Пароль не подходит'); if (u.role === 'admin' && one("SELECT COUNT(*) n FROM users WHERE role='admin'").n < 2) throw bad(400, 'Это единственный администратор, удалить нельзя'); forget(u.id); json(s, 200, { ok: true }); });

/* проекты: одна запись на проект, более старая правка не затирает новую */
const PID = /^[\w-]{1,48}$/, QUOTA = 60e6;
U('GET', '/projects', (q, s, u) => json(s, 200, { list: all('SELECT p.id,p.name,p.kind,p.at,p.size,p.cv,w.id wid,w.st wst,w.upd wupd,w.price FROM projects p LEFT JOIN works w ON w.uid=p.uid AND w.pid=p.id WHERE p.uid=? AND p.del=0 ORDER BY p.at DESC', u.id), gone: all('SELECT id,at FROM projects WHERE uid=? AND del=1', u.id), limit: conf().free + u.slots }));
U('GET', '/projects/:id', async (q, s, u, p) => { const r = one('SELECT id,name,kind,at,data FROM projects WHERE uid=? AND id=? AND del=0', u.id, p.id); if (!r) throw bad(404, 'Проекта нет'); json(s, 200, { ...r, data: JSON.parse(await gunzip(r.data)) }); });
U('PUT', '/projects/:id', async (q, s, u, p) => {
  guard(u.id, 'save', 600); if (!PID.test(p.id)) throw bad(400, 'Неверный номер проекта'); const b = await body(q, 1.9e6); if (!b.data || typeof b.data !== 'object') throw bad(400, 'В проекте нет данных');
  const z = await gzip(JSON.stringify(b.data)), cov = image(b.cover), at = intOf(b.at, 0, Date.now() + 6e4, Date.now()) || Date.now(), kind = KINDS.includes(b.kind) ? b.kind : 'house', c = conf();
  const r = tx(() => {
    const old = one('SELECT at,del,size FROM projects WHERE uid=? AND id=?', u.id, p.id); if (old && old.at > at) return { ok: true, stale: true, del: !!old.del };
    const isNew = !old || old.del, use = one('SELECT COUNT(*) n, COALESCE(SUM(size),0) z FROM projects WHERE uid=? AND del=0', u.id), lim = c.free + one('SELECT slots FROM users WHERE id=?', u.id).slots;
    if (isNew && use.n >= lim) throw bad(402, `В аккаунте занято ${use.n} из ${lim} мест`, { slot: c.slot }); if (use.z - (old && !old.del ? old.size : 0) + z.length > QUOTA) throw bad(413, 'Место в аккаунте закончилось: удалите старые проекты');
    run('INSERT INTO projects(uid,id,name,kind,at,size,data,cover,cv,del) VALUES(?,?,?,?,?,?,?,?,?,0) ON CONFLICT(uid,id) DO UPDATE SET name=excluded.name,kind=excluded.kind,at=excluded.at,size=excluded.size,data=excluded.data,cover=COALESCE(excluded.cover,cover),cv=COALESCE(excluded.cv,cv),del=0', u.id, p.id, line(b.name, 120) || 'Без названия', kind, at, z.length, z, cov, cov ? Date.now() : null);
    if (isNew) { points(u.id, c.project, 'project', 'project'); if (u.ref && one('SELECT 1 FROM users WHERE id=?', u.ref)) points(u.ref, c.invite, 'invite', 'invite:' + u.id); } return { ok: true, isNew };
  });
  if (r.isNew) ev(q, u.id, 'project:save', kind); json(s, 200, { ...r, balance: one('SELECT balance b FROM users WHERE id=?', u.id).b });
});
U('DELETE', '/projects/:id', (q, s, u, p) => { run("UPDATE projects SET del=1, at=?, data=NULL, cover=NULL, cv=NULL, size=0 WHERE uid=? AND id=?", Date.now(), u.id, p.id); json(s, 200, { ok: true }); });
U('POST', '/slot', (q, s, u) => { tx(() => { points(u.id, -conf().slot, 'slot', uniq('slot')); run('UPDATE users SET slots=slots+1 WHERE id=?', u.id); }); json(s, 200, { ok: true, balance: one('SELECT balance b FROM users WHERE id=?', u.id).b }); });
const sendImg = (s, b, pub) => { if (!b) throw bad(404, 'Картинки нет'); b = Buffer.from(b); s.writeHead(200, { 'Content-Type': mime(b) || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': (pub ? 'public' : 'private') + ', max-age=604800' }); s.end(b); };
U('GET', '/projects/:id/cover', (q, s, u, p) => sendImg(s, one('SELECT cover c FROM projects WHERE uid=? AND id=?', u.id, p.id)?.c, false));

/* маркетплейс */
const WSQL = `SELECT w.id,w.uid,w.pid,w.at,w.upd,w.title,w.descr,w.kind,w.price,w.official,w.st,w.boost,w.views,u.login,u.name,(SELECT COUNT(*) FROM likes l WHERE l.wid=w.id) likes,(SELECT COUNT(*) FROM takes t WHERE t.wid=w.id) copies,(SELECT COUNT(*) FROM comments c WHERE c.wid=w.id) talk FROM works w JOIN users u ON u.id=w.uid AND u.blocked=0`;
const workOf = (w, me) => ({ id: w.id, title: w.title, descr: w.descr, kind: w.kind, price: w.price, official: !!w.official, at: w.at, likes: w.likes, copies: w.copies, talk: w.talk, boosted: w.boost > Date.now(), cover: `/api/dom/works/${w.id}/cover?v=${w.upd}`, author: { login: w.login, name: w.name || w.login }, ...(me ? { liked: !!one('SELECT 1 FROM likes WHERE uid=? AND wid=?', me.id, w.id), mine: w.uid === me.id, taken: !!one('SELECT 1 FROM takes WHERE uid=? AND wid=?', me.id, w.id) } : {}), ...(me && (me.id === w.uid || me.role === 'admin') ? { st: w.st, views: w.views, pid: w.pid } : {}) });
G('GET', '/feed', (q, s) => {
  const p = qs(q), a = [], me = userOf(q); let sql = WSQL + " WHERE w.st='on'";
  if (KINDS.includes(p.get('kind'))) { sql += ' AND w.kind=?'; a.push(p.get('kind')); }
  if (p.get('author')) { sql += ' AND u.login=?'; a.push(loginOf(p.get('author'))); }
  if (p.get('official')) sql += ' AND w.official=1'; if (p.get('follow') && me) { sql += ' AND w.uid IN (SELECT target FROM follows WHERE uid=?)'; a.push(me.id); }
  const top = p.get('sort') === 'top', lim = intOf(p.get('limit'), 1, 60, 24), off = intOf(p.get('offset'), 0, 1e5); sql += top ? ' ORDER BY likes+copies*3 DESC, w.id DESC' : ' ORDER BY (w.boost>?) DESC, w.at DESC, w.id DESC'; if (!top) a.push(Date.now());
  const f = line(p.get('q'), 60).toLowerCase(); /* LOWER в SQLite не знает кириллицу, поэтому поиск здесь */
  let L; if (f) L = all(sql + ' LIMIT 3000', ...a).filter(w => (w.title + ' ' + w.descr + ' ' + w.name + ' ' + w.login).toLowerCase().includes(f)).slice(off, off + lim); else L = all(sql + ' LIMIT ? OFFSET ?', ...a, lim, off);
  json(s, 200, { list: L.map(w => workOf(w, me)), next: L.length === lim ? off + lim : null });
});
const work = (id, me) => { const w = one(WSQL + ' WHERE w.id=?', intOf(id, 0, 1e12)); if (!w || (w.st !== 'on' && !(me && (me.id === w.uid || me.role === 'admin' || (w.st === 'off' && one('SELECT 1 FROM takes WHERE uid=? AND wid=?', me.id, w.id)))))) throw bad(404, 'Работы нет или автор её снял'); return w; };
G('GET', '/works/:id', (q, s, x, p) => { const me = userOf(q), w = work(p.id, me); if (!limited(ipOf(q) + w.id, 'view', 1, 36e5)) run('UPDATE works SET views=views+1 WHERE id=?', w.id); json(s, 200, { ...workOf(w, me), comments: all('SELECT c.id,c.at,c.text,u.login,u.name FROM comments c JOIN users u ON u.id=c.uid AND u.blocked=0 WHERE c.wid=? ORDER BY c.id DESC LIMIT 100', w.id) }); });
G('GET', '/works/:id/cover', (q, s, x, p) => { const w = one('SELECT cover c, st FROM works WHERE id=?', intOf(p.id, 0, 1e12)); if (w && w.st === 'hidden') throw bad(404, 'Картинки нет'); sendImg(s, w && w.c, true); });
/* взять работу: бесплатную можно и без аккаунта, платную один раз за баллы */
G('POST', '/works/:id/take', async (q, s, x, p) => {
  guard(ipOf(q), 'take', 60); const me = userOf(q), w = work(p.id, me); if (!me && w.price) throw bad(401, 'Чтобы взять платную работу, войдите в аккаунт');
  if (me && me.id !== w.uid) { const c = conf(); const fresh = tx(() => { if (one('SELECT 1 FROM takes WHERE uid=? AND wid=?', me.id, w.id)) return false; const cur = one('SELECT price,st FROM works WHERE id=?', w.id); if (cur.st !== 'on') throw bad(404, 'Автор снял работу'); if (cur.price !== w.price) throw bad(409, 'Автор изменил цену, обновите страницу'); if (w.price) { points(me.id, -w.price, 'buy', 'buy:' + w.id); points(w.uid, w.price, 'sale', `sale:${w.id}:${me.id}`); } points(w.uid, c.copy, 'copy', `copy:${w.id}:${me.id}`); run('INSERT INTO takes VALUES(?,?,?,?)', me.id, w.id, Date.now(), w.price); return true; }); if (fresh) ev(q, me.id, 'work:take', w.id); } else if (!me) ev(q, null, 'work:take', w.id);
  json(s, 200, { id: w.id, title: w.title, kind: w.kind, author: w.login, data: JSON.parse(await gunzip(one('SELECT data FROM works WHERE id=?', w.id).data)), balance: me ? one('SELECT balance b FROM users WHERE id=?', me.id).b : null });
});
async function publish(q, s, u) {
  guard(u.id, 'pub', 30); const b = await body(q, 1.9e6), c = conf(), pid = String(b.id || ''); if (!PID.test(pid)) throw bad(400, 'Неверный номер проекта');
  const pr = one('SELECT name,kind,data,cover FROM projects WHERE uid=? AND id=? AND del=0', u.id, pid); let data = b.data; if (!data) { if (!pr) throw bad(404, 'Сначала сохраните проект в аккаунт'); data = JSON.parse(await gunzip(pr.data)); }
  const cover = image(b.cover) || (pr && pr.cover); if (!cover) throw bad(400, 'Нужна картинка работы', { cover: 1 }); const title = line(b.title, 80) || line(pr && pr.name, 80); if (title.length < 3) throw bad(400, 'Дайте работе название');
  const z = await gzip(JSON.stringify(clean(data))), n = Date.now(), kind = KINDS.includes(b.kind) ? b.kind : pr ? pr.kind : 'house', off = u.role === 'admin' && b.official ? 1 : 0;
  const id = tx(() => {
    const old = one('SELECT id,st FROM works WHERE uid=? AND pid=?', u.id, pid); if (old && old.st === 'hidden') throw bad(403, 'Работу скрыл администратор'); const v = [n, title, line(b.descr, 600), kind, intOf(b.price, 0, c.maxPrice), z, cover, off]; let id;
    if (old) { run("UPDATE works SET upd=?,title=?,descr=?,kind=?,price=?,data=?,cover=?,official=?,st='on' WHERE id=?", ...v, old.id); id = old.id; } else id = Number(run('INSERT INTO works(upd,title,descr,kind,price,data,cover,official,uid,pid,at) VALUES(?,?,?,?,?,?,?,?,?,?,?)', ...v, u.id, pid, n).lastInsertRowid);
    points(u.id, c.publish, 'publish', 'publish'); return id;
  });
  ev(q, u.id, 'work:publish', kind); json(s, 200, { ...workOf(work(id, u), u), balance: one('SELECT balance b FROM users WHERE id=?', u.id).b });
}
U('POST', '/works', publish);
const own = (id, u) => { const w = one('SELECT * FROM works WHERE id=? AND uid=?', intOf(id, 0, 1e12), u.id); if (!w) throw bad(404, 'Работы нет'); return w; };
U('POST', '/works/:id/off', (q, s, u, p) => { const w = own(p.id, u); if (w.st === 'on') run("UPDATE works SET st='off' WHERE id=?", w.id); json(s, 200, { ok: true }); });
U('POST', '/works/:id/boost', (q, s, u, p) => { const w = own(p.id, u), c = conf(); if (w.st !== 'on') throw bad(400, 'Сначала опубликуйте работу'); tx(() => { points(u.id, -c.boost, 'boost', uniq('boost')); run('UPDATE works SET boost=MAX(boost,?)+? WHERE id=?', Date.now(), c.boostDays * DAY, w.id); }); json(s, 200, { ok: true, balance: one('SELECT balance b FROM users WHERE id=?', u.id).b }); });
U('POST', '/works/:id/like', (q, s, u, p) => { guard(u.id, 'like', 200); const w = work(p.id, u), on = !run('DELETE FROM likes WHERE uid=? AND wid=?', u.id, w.id).changes; if (on) run('INSERT INTO likes VALUES(?,?,?)', u.id, w.id, Date.now()); json(s, 200, { liked: on, likes: one('SELECT COUNT(*) n FROM likes WHERE wid=?', w.id).n }); });
U('POST', '/works/:id/comments', async (q, s, u, p) => { guard(u.id, 'say', 20); const w = work(p.id, u), t = line((await body(q)).text, 600); if (t.length < 2) throw bad(400, 'Напишите пару слов'); const id = run('INSERT INTO comments(wid,uid,at,text) VALUES(?,?,?,?)', w.id, u.id, Date.now(), t).lastInsertRowid; json(s, 200, { id: Number(id), at: Date.now(), text: t, login: u.login, name: u.name }); });
U('DELETE', '/comments/:id', (q, s, u, p) => { const c = one('SELECT c.uid, w.uid wu FROM comments c JOIN works w ON w.id=c.wid WHERE c.id=?', intOf(p.id, 0, 1e12)); if (!c || (c.uid !== u.id && c.wu !== u.id && u.role !== 'admin')) throw bad(404, 'Комментария нет'); run('DELETE FROM comments WHERE id=?', +p.id); json(s, 200, { ok: true }); });
U('POST', '/works/:id/report', async (q, s, u, p) => { guard(u.id, 'rep', 10, 36e5); const w = work(p.id, u); run("INSERT INTO inbox(at,kind,uid,wid,text) VALUES(?,'report',?,?,?)", Date.now(), u.id, w.id, line((await body(q)).text, 400)); json(s, 200, { ok: true }); });
G('GET', '/authors/:login', (q, s, x, p) => { const me = userOf(q), u = one('SELECT * FROM users WHERE login=? AND blocked=0', loginOf(decodeURIComponent(p.login))); if (!u) throw bad(404, 'Автора нет'); json(s, 200, { login: u.login, name: u.name, bio: u.bio, at: u.at, works: one("SELECT COUNT(*) n FROM works WHERE uid=? AND st='on'", u.id).n, followers: one('SELECT COUNT(*) n FROM follows WHERE target=?', u.id).n, following: !!(me && one('SELECT 1 FROM follows WHERE uid=? AND target=?', me.id, u.id)), mine: !!me && me.id === u.id }); });
U('POST', '/authors/:login/follow', (q, s, u, p) => { const t = one('SELECT id FROM users WHERE login=? AND blocked=0', loginOf(decodeURIComponent(p.login))); if (!t || t.id === u.id) throw bad(400, 'На себя подписаться нельзя'); const on = !run('DELETE FROM follows WHERE uid=? AND target=?', u.id, t.id).changes; if (on) run('INSERT INTO follows VALUES(?,?,?)', u.id, t.id, Date.now()); json(s, 200, { following: on }); });

/* ---------- админка ---------- */
const D = '/api/dom/admin';
U('POST', '/admin/claim', async (q, s, u) => { guard(ipOf(q), 'claim', 5, 36e5); const b = await body(q); if (kv('claimed') || !/^[0-9a-f]{64}$/.test(SETUP) || !crypto.timingSafeEqual(Buffer.from(sha(line(b.code, 80))), Buffer.from(SETUP))) throw bad(403, 'Код не подходит или уже использован'); tx(() => { run("UPDATE users SET role='admin' WHERE id=?", u.id); kvSet('claimed', { uid: u.id, at: Date.now() }); }); json(s, 200, meOf(one('SELECT * FROM users WHERE id=?', u.id))); });
A('GET', D + '/summary', (q, s) => {
  const n = Date.now(), d = new Date(n + 4 * 36e5); d.setUTCHours(0, 0, 0, 0); const t0 = +d - 4 * 36e5, c = (sql, ...a) => one(sql, ...a).n, days = [];
  for (let i = 29; i >= 0; i--) { const a = t0 - i * DAY, z = a + DAY; days.push({ at: a, visitors: c('SELECT COUNT(DISTINCT vid) n FROM t_hits WHERE at>=? AND at<?', a, z), users: c('SELECT COUNT(*) n FROM users WHERE at>=? AND at<?', a, z), works: c('SELECT COUNT(*) n FROM works WHERE at>=? AND at<?', a, z) }); }
  json(s, 200, { online: c('SELECT COUNT(DISTINCT vid) n FROM t_hits WHERE last>=?', n - 3e5), visitorsToday: days[29].visitors, visitors: c('SELECT COUNT(DISTINCT vid) n FROM t_hits'), users: c('SELECT COUNT(*) n FROM users'), usersToday: days[29].users, active7: c('SELECT COUNT(*) n FROM users WHERE seen>=?', n - 7 * DAY), projects: c('SELECT COUNT(*) n FROM projects WHERE del=0'), works: c("SELECT COUNT(*) n FROM works WHERE st='on'"), takes: c('SELECT COUNT(*) n FROM takes'), points: one('SELECT COALESCE(SUM(balance),0) n FROM users').n, inbox: c('SELECT COUNT(*) n FROM inbox WHERE done=0'), days,
    kinds: KINDS.map(k => ({ k, projects: c('SELECT COUNT(*) n FROM projects WHERE del=0 AND kind=?', k), works: c("SELECT COUNT(*) n FROM works WHERE st='on' AND kind=?", k) })), ledger: all('SELECT kind, COUNT(*) c, SUM(n) n FROM ledger GROUP BY kind ORDER BY ABS(SUM(n)) DESC'), conf: conf() });
});
A('GET', D + '/users', (q, s) => { const f = line(qs(q).get('q'), 60).toLowerCase(); let L = all(`SELECT u.id,u.at,u.login,u.name,u.email,u.role,u.seen,u.blocked,u.balance,r.login refl,(SELECT COUNT(*) FROM projects p WHERE p.uid=u.id AND p.del=0) projects,(SELECT COUNT(*) FROM works w WHERE w.uid=u.id AND w.st='on') works,(SELECT COUNT(*) FROM users z WHERE z.ref=u.id) invited FROM users u LEFT JOIN users r ON r.id=u.ref ORDER BY u.id DESC LIMIT 5000`); if (f) L = L.filter(u => (u.login + ' ' + u.name + ' ' + u.email).toLowerCase().includes(f)); json(s, 200, { total: L.length, list: L.slice(0, 200) }); });
/* человек целиком: откуда пришёл, что делал, с кем связан */
A('GET', D + '/users/:id', (q, s, a, p) => {
  const id = intOf(p.id, 0, 1e12), u = one('SELECT u.*, r.login refl FROM users u LEFT JOIN users r ON r.id=u.ref WHERE u.id=?', id); if (!u) throw bad(404, 'Человека нет'); const first = one('SELECT at,path,rhost,ch,src,camp,dev,os,br,tz FROM t_hits WHERE uid=? ORDER BY at LIMIT 1', id);
  json(s, 200, { ...meOf(u), blocked: u.blocked, seen: u.seen, ref: u.refl, first: first || null, visits: one('SELECT COUNT(DISTINCT sid) n, COALESCE(SUM(dur),0) t FROM t_hits WHERE uid=?', id), devices: all('SELECT dev,os,br,COUNT(DISTINCT sid) n FROM t_hits WHERE uid=? GROUP BY dev,os,br ORDER BY n DESC LIMIT 6', id),
    trail: [...all("SELECT at,'pv' t,path name,title val,dur FROM t_hits WHERE uid=? ORDER BY id DESC LIMIT 150", id), ...all("SELECT at,'ev' t,name,val,0 dur FROM t_ev WHERE uid=? ORDER BY id DESC LIMIT 150", id)].sort((x, y) => y.at - x.at).slice(0, 200),
    projects: all('SELECT id,name,kind,at,size FROM projects WHERE uid=? AND del=0 ORDER BY at DESC LIMIT 100', id), works: all(WSQL + ' WHERE w.uid=? ORDER BY w.id DESC', id).map(w => workOf(w, a)), log: all('SELECT at,kind,ref,n FROM ledger WHERE uid=? ORDER BY id DESC LIMIT 100', id),
    links: { invited: all('SELECT login,at FROM users WHERE ref=? ORDER BY id DESC LIMIT 100', id), took: all('SELECT w.id,w.title,u.login,t.at,t.price FROM takes t JOIN works w ON w.id=t.wid JOIN users u ON u.id=w.uid WHERE t.uid=? ORDER BY t.at DESC LIMIT 100', id), takenBy: all('SELECT w.id,w.title,u.login,t.at,t.price FROM takes t JOIN works w ON w.id=t.wid JOIN users u ON u.id=t.uid WHERE w.uid=? ORDER BY t.at DESC LIMIT 100', id), follows: all('SELECT u.login,f.at FROM follows f JOIN users u ON u.id=f.target WHERE f.uid=?', id), followers: all('SELECT u.login,f.at FROM follows f JOIN users u ON u.id=f.uid WHERE f.target=?', id) } });
});
A('PATCH', D + '/users/:id', async (q, s, a, p) => { const b = await body(q), id = intOf(p.id, 0, 1e12), u = one('SELECT * FROM users WHERE id=?', id); if (!u) throw bad(404, 'Человека нет'); if (id === a.id && (b.blocked || b.role)) throw bad(400, 'Себя заблокировать или разжаловать нельзя');
  tx(() => { if (b.blocked != null) { run('UPDATE users SET blocked=? WHERE id=?', b.blocked ? 1 : 0, id); if (b.blocked) run('DELETE FROM sessions WHERE uid=?', id); } if (['user', 'admin'].includes(b.role)) run('UPDATE users SET role=? WHERE id=?', b.role, id); if (b.points) points(id, intOf(b.points, -1e5, 1e5), 'gift', uniq('gift')); }); json(s, 200, { ok: true }); });
A('POST', D + '/users/:id/reset', async (q, s, a, p) => { const id = intOf(p.id, 0, 1e12), u = one('SELECT login FROM users WHERE id=?', id); if (!u) throw bad(404, 'Человека нет'); const pw = crypto.randomBytes(8).toString('base64url').replace(/[-_]/g, 'x'), h = await hashPw(pw); tx(() => { run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, id); run('DELETE FROM sessions WHERE uid=?', id); run("UPDATE inbox SET done=1 WHERE uid=? AND kind='access'", id); }); json(s, 200, { login: u.login, password: pw }); });
A('GET', D + '/works', (q, s, a) => json(s, 200, { list: all(WSQL + ' ORDER BY w.id DESC LIMIT 500').map(w => workOf(w, a)) }));
A('PATCH', D + '/works/:id', async (q, s, a, p) => { const b = await body(q), id = intOf(p.id, 0, 1e12); if (!one('SELECT 1 FROM works WHERE id=?', id)) throw bad(404, 'Работы нет'); if (b.official != null) run('UPDATE works SET official=? WHERE id=?', b.official ? 1 : 0, id); if (['on', 'hidden'].includes(b.st)) run('UPDATE works SET st=? WHERE id=?', b.st, id); if (b.boostDays) run('UPDATE works SET boost=MAX(boost,?)+? WHERE id=?', Date.now(), intOf(b.boostDays, 1, 60) * DAY, id); json(s, 200, { ok: true }); });
A('GET', D + '/inbox', (q, s) => json(s, 200, { list: all('SELECT i.*, u.login, w.title FROM inbox i LEFT JOIN users u ON u.id=i.uid LEFT JOIN works w ON w.id=i.wid ORDER BY i.done, i.id DESC LIMIT 200') }));
A('POST', D + '/inbox/:id/done', (q, s, a, p) => { run('UPDATE inbox SET done=1 WHERE id=?', +p.id); json(s, 200, { ok: true }); });
A('PUT', D + '/conf', async (q, s) => { const b = await body(q), c = conf(); for (const k of Object.keys(CONF)) if (b[k] != null) c[k] = intOf(b[k], k === 'free' || k === 'boostDays' ? 1 : 0, 1e5, c[k]); kvSet('conf', c); json(s, 200, c); });
/* взаимосвязи: кто кого привёл, кто чьи работы берёт */
A('GET', D + '/links', (q, s) => { const L = [...all("SELECT r.login a,u.login b,'invite' k,1 n FROM users u JOIN users r ON r.id=u.ref LIMIT 1000"), ...all("SELECT u.login a,o.login b,'take' k,COUNT(*) n FROM takes t JOIN works w ON w.id=t.wid JOIN users u ON u.id=t.uid JOIN users o ON o.id=w.uid GROUP BY u.id,o.id LIMIT 1000"), ...all("SELECT u.login a,o.login b,'follow' k,1 n FROM follows f JOIN users u ON u.id=f.uid JOIN users o ON o.id=f.target LIMIT 1000")]; json(s, 200, { links: L, sources: all("SELECT COALESCE(NULLIF(h.src,''),NULLIF(h.rhost,''),h.ch) k, COUNT(*) users, SUM(EXISTS(SELECT 1 FROM projects p WHERE p.uid=h.uid AND p.del=0)) saved, SUM(EXISTS(SELECT 1 FROM works w WHERE w.uid=h.uid)) published FROM t_hits h WHERE h.uid IS NOT NULL AND h.id=(SELECT MIN(id) FROM t_hits z WHERE z.uid=h.uid) GROUP BY k ORDER BY users DESC") }); });

/* ---------- сервер ---------- */
async function handle(req, res) {
  const o = req.headers.origin || ''; res.setHeader('Vary', 'Origin'); if (ORIGINS.includes(o) || (process.env.DOM_DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o))) res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Content-Encoding,Authorization,X-Dom-Vid,X-Dom-Sid'); res.setHeader('Access-Control-Max-Age', '7200');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  try {
    const pth = new URL(req.url, 'http://x').pathname; guard(ipOf(req), 'any', 3000, 6e5);
    for (const r of R) { if (r.m !== req.method) continue; const m = pth.match(r.re); if (!m) continue; let u = null; if (r.user || r.admin) { u = userOf(req); if (!u) throw bad(401, 'Нужно войти в аккаунт'); if (r.admin && u.role !== 'admin') throw bad(403, 'Это раздел администратора'); } return await r.fn(req, res, u, m.groups || {}); }
    throw bad(404, 'Такого адреса нет');
  } catch (e) { if (!e.http) console.error('dom', req.method, req.url.split('?')[0], e); if (!res.headersSent) json(res, e.http || 500, { error: e.http ? e.message : 'Ошибка сервера', ...(e.x || {}) }); else res.end(); }
}
const srv = http.createServer(handle); srv.requestTimeout = 60000;
srv.listen(+process.env.DOM_PORT || 0, '127.0.0.1', () => { const port = srv.address().port; if (process.send) process.send({ port }); else console.log(`Дом API: http://127.0.0.1:${port}  база: ${DB_PATH}`); });
if (process.send) process.on('disconnect', () => process.exit(0));
