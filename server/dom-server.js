#!/usr/bin/env node
/* Дом · сервер платформы: аккаунты, баллы, проекты, маркетплейс, заявки, документы, файлы, админка, аналитика. Node >= 22.13.
   База: dom-db.js, SQLite или Postgres.
   Отдельная программа со своей базой (DOM_DB). РаДар её только запускает и передаёт ей адреса /api/dom/ (dom-link.js).
   Сама по себе: DOM_DB=./dom.db DOM_PORT=8790 node dom-server.js */
'use strict';
const http = require('node:http'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { promisify } = require('node:util');
const DB = require('./dom-db'), { one, all, run, tx } = DB;
const scrypt = promisify(crypto.scrypt), gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);
const DB_PATH = process.env.DOM_DB || path.join(__dirname, 'dom.db');
const ORIGINS = (process.env.DOM_ORIGINS || 'https://ra-dar.club,https://www.ra-dar.club').split(',').map(s => s.trim());
/* sha256 одноразового кода, который делает первый аккаунт администратором. Сам код в открытый репозиторий не кладём. */
const SETUP = process.env.DOM_SETUP_HASH || '0afba06210123556424bd5c1c0d28cf8f694edfbbde00310343d2200bc539b38';
const DAY = 864e5, KINDS = ['house', 'items', 'cars', 'interior'];
const SCHEMA = `CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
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
CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY, at INTEGER, kind TEXT, uid INTEGER, wid INTEGER, text TEXT, contact TEXT, done INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY, uid INTEGER, pid TEXT, at INTEGER, size INTEGER, data BLOB);
CREATE INDEX IF NOT EXISTS versions_p ON versions(uid, pid, at);
CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY, at INTEGER, wid INTEGER, author INTEGER, item TEXT, title TEXT, name TEXT, contact TEXT, text TEXT, price INTEGER, page TEXT, st TEXT DEFAULT 'new', note TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS leads_a ON leads(author);
CREATE TABLE IF NOT EXISTS docs(uid INTEGER, kind TEXT, id TEXT, name TEXT, at INTEGER, size INTEGER, pub INTEGER DEFAULT 0, data BLOB, cover BLOB, PRIMARY KEY(uid, kind, id));
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, uid INTEGER, at INTEGER, name TEXT, type TEXT, size INTEGER, got INTEGER DEFAULT 0, done INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS media_u ON media(uid);
CREATE TABLE IF NOT EXISTS alts(wid INTEGER PRIMARY KEY, mby TEXT, by TEXT, data BLOB, cover BLOB, upd INTEGER);
CREATE TABLE IF NOT EXISTS rates(uid INTEGER, wid INTEGER, n INTEGER, at INTEGER, PRIMARY KEY(uid, wid));
CREATE INDEX IF NOT EXISTS rates_w ON rates(wid);
CREATE TABLE IF NOT EXISTS votes(uid INTEGER, wid INTEGER, pick TEXT, at INTEGER, PRIMARY KEY(uid, wid));
CREATE INDEX IF NOT EXISTS votes_w ON votes(wid);
CREATE TABLE IF NOT EXISTS sparks(id INTEGER PRIMARY KEY, uid INTEGER, wid INTEGER, v INTEGER, x INTEGER, y INTEGER, tag TEXT, at INTEGER);
CREATE INDEX IF NOT EXISTS sparks_w ON sparks(wid);
CREATE TABLE IF NOT EXISTS shapes(wid INTEGER, v INTEGER, media TEXT, PRIMARY KEY(wid, v));
CREATE INDEX IF NOT EXISTS shapes_m ON shapes(media);
CREATE TABLE IF NOT EXISTS wk(uid INTEGER PRIMARY KEY, wid TEXT UNIQUE, name TEXT, th TEXT, at INTEGER, np INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS wk_th ON wk(th);
CREATE TABLE IF NOT EXISTS models(id TEXT PRIMARY KEY, uid INTEGER, src TEXT, kind TEXT, name TEXT, sx INTEGER, sy INTEGER, sz INTEGER, tris INTEGER, bytes INTEGER, media TEXT, at INTEGER, lib INTEGER DEFAULT 0, ride TEXT, seats INTEGER, cover BLOB, UNIQUE(uid, src));
CREATE TABLE IF NOT EXISTS mext(id TEXT PRIMARY KEY, far TEXT, fbytes INTEGER, seat TEXT);
CREATE INDEX IF NOT EXISTS mext_f ON mext(far);
CREATE TABLE IF NOT EXISTS pins(uid INTEGER, obj TEXT, media TEXT, PRIMARY KEY(uid, obj));
CREATE INDEX IF NOT EXISTS pins_m ON pins(media);
CREATE TABLE IF NOT EXISTS fun(uid INTEGER PRIMARY KEY, at INTEGER, state TEXT);
`;

const kv = async (k, d) => { const r = (await one('SELECT v FROM kv WHERE k=?', k)); return r ? JSON.parse(r.v) : d; }, kvSet = async (k, v) => (await run('INSERT INTO kv VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)));

/* ---------- числа, которые видит человек; меняются в админке ---------- */
const CONF = { start: 300, free: 30, slot: 20, boost: 50, boostDays: 3, project: 50, publish: 50, copy: 10, invite: 50, daily: 5, maxPrice: 1000 };
const conf = async () => ({ ...CONF, ...(await kv('conf', {})) });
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
setInterval(async () => { const n = Date.now(); for (const [k, b] of BUCKET) if (n - b.t > b.w) BUCKET.delete(k); try { await run('DELETE FROM sessions WHERE at<?', n - 90 * DAY); await run('DELETE FROM versions WHERE EXISTS(SELECT 1 FROM projects p WHERE p.uid=versions.uid AND p.id=versions.pid AND p.del=1 AND p.at<?)', n - 30 * DAY); await dropMedia(n); await DB.backup(); } catch (e) { console.error('dom: уборка', e.message); } }, 6e5).unref();
const guard = (who, key, max, win, msg = 'Слишком часто. Попробуйте чуть позже.') => { if (limited(who, key, max, win)) throw bad(429, msg); };
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const hashPw = async (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: (await scrypt(String(pw), salt, 64)).toString('hex') });
const checkPw = async (pw, salt, hash) => { const h = (await hashPw(clip(pw, 200), salt || 'x')).hash; return !!hash && crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(hash, 'hex')); };
const newSession = async uid => { const t = crypto.randomBytes(24).toString('base64url'); (await run('INSERT INTO sessions VALUES(?,?,?)', sha(t), uid, Date.now())); return t; };
const uidOfToken = async t => { if (!t) return null; const s = (await one('SELECT s.uid, s.at FROM sessions s JOIN users u ON u.id=s.uid WHERE s.th=? AND u.blocked=0', sha(t))); return s && Date.now() - s.at < 90 * DAY ? s.uid : null; };
const tokOf = q => { const h = q.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : ''; };
const userOf = async q => { const id = (await uidOfToken(tokOf(q))); if (!id) return null; const u = (await one('SELECT * FROM users WHERE id=?', id)), n = Date.now(); if (n - (u.seen || 0) > 6e4) { (await run('UPDATE users SET seen=? WHERE id=?', n, id)); (await run('UPDATE sessions SET at=? WHERE th=?', n, sha(tokOf(q)))); } return u; };
/* картинка приходит как dataURL; тип проверяем по первым байтам */
const image = s => { const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(typeof s === 'string' && s.length < 560000 ? s : ''); if (!m) return null; const b = Buffer.from(m[1], 'base64'); return mime(b) ? b : null; };
const need = (v, m) => { if (!v) throw bad(404, m); return v; };
const mime = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'image/png' : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : '';
/* проект чужого человека открывается в чужом браузере: убираем из строк и ключей всё, из чего собирается разметка */
const SWAP = { '<': '‹', '>': '›', '"': '″', "'": '’', '`': '’' };
/* просьбы человека к нейросети (P.variants, P.learn, договор learn.md) наружу не выходят */
const secret = (k, x) => !!x && typeof x === 'object' && !Array.isArray(x) && (k === 'learn' || (k === 'variants' && 'cur' in x));
const clean = (v, d = 0) => { if (d > 60) throw bad(400, 'Слишком сложный проект'); if (typeof v === 'string') return v.replace(/[<>"'`]/g, c => SWAP[c]).replace(/javascript:/gi, ''); if (Array.isArray(v)) return v.map(x => clean(x, d + 1)); if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && !secret(k, x)) o[clean(k)] = clean(x, d + 1); return o; } return v; };
const intOf = (v, a, b, d = 0) => { if (v == null || v === '') return d; const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

/* ---------- баллы: запись в журнале и баланс меняются вместе ---------- */
async function points(uid, n, kind, ref) { // вызывать внутри tx; повтор с тем же ref ничего не делает
  if (!n) return false; if (n < 0 && (await one('SELECT balance b FROM users WHERE id=?', uid)).b < -n) throw bad(402, `Не хватает баллов: нужно ${-n}`, { need: -n });
  if (!(await run('INSERT INTO ledger(uid,at,kind,ref,n) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING', uid, Date.now(), kind, ref, n)).changes) return false;
  (await run('UPDATE users SET balance=balance+? WHERE id=?', n, uid)); return true;
}
const uniq = k => k + ':' + crypto.randomBytes(8).toString('hex');
const ev = async (q, uid, name, val = '') => { try { const vid = clip(q.headers['x-dom-vid'], 40).replace(/[^\w-]/g, ''), sid = clip(q.headers['x-dom-sid'], 40).replace(/[^\w-]/g, ''); if (vid && sid) { (await run('INSERT INTO t_ev(at,vid,sid,uid,name,path,val) VALUES(?,?,?,?,?,?,?)', Date.now(), vid, sid, uid, name, '', clip(val, 200))); if (uid) (await run('UPDATE t_hits SET uid=? WHERE vid=? AND uid IS NULL', uid, vid)); } } catch (e) { console.error(e.message); } };

/* ---------- маршруты ---------- */
const R = [];
const route = (m, p, fn, o = {}) => R.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, ...o });
const U = (m, p, fn) => route(m, '/api/dom' + p, fn, { user: 1 }), A = (m, p, fn) => route(m, p, fn, { admin: 1 }), G = (m, p, fn) => route(m, '/api/dom' + p, fn);
const qs = q => new URL(q.url, 'http://x').searchParams;

G('GET', '/health', (q, s) => json(s, 200, { ok: true, base: DB.kind }));
G('GET', '/info', async (q, s) => json(s, 200, { on: true, weekend: wkOn(), ...infoOf((await conf())), users: (await one('SELECT COUNT(*) n FROM users WHERE blocked=0')).n, works: (await one("SELECT COUNT(*) n FROM works WHERE st='on'")).n }));

/* аккаунт */
const LOGIN = /^[a-z0-9_.]{3,24}$/, TAKEN = ['admin', 'administrator', 'support', 'root', 'moderator', 'domokroy', 'radar', 'ra'];
const loginOf = v => line(v, 120).toLowerCase().replace(/^@/, '');
const meOf = u => ({ id: u.id, login: u.login, name: u.name || u.login, email: u.email, bio: u.bio, role: u.role, at: u.at, balance: u.balance, slots: u.slots, word: !!u.whash });
const daily = async u => { const d = new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 10); if (new Date(u.at + 4 * 36e5).toISOString().slice(0, 10) !== d) (await tx(async () => (await points(u.id, (await conf()).daily, 'daily', 'daily:' + d)))); return (await one('SELECT * FROM users WHERE id=?', u.id)); };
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
  const id = (await tx(async () => {
    if (TAKEN.includes(login) || (await one('SELECT 1 FROM users WHERE login=?', login))) throw bad(400, 'Такой логин уже занят');
    if (email && (await one('SELECT 1 FROM users WHERE email=?', email))) throw bad(400, 'Эта почта уже зарегистрирована');
    const rf = (await one('SELECT id FROM users WHERE login=? AND blocked=0', loginOf(b.ref))), n = Date.now();
    const id = (await one('INSERT INTO users(at,login,email,name,salt,hash,wsalt,whash,ref,seen) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id', n, login, email, line(b.name, 60) || login, h.salt, h.hash, w.salt, w.hash, rf ? rf.id : null, n)).id;
    (await points(id, (await conf()).start, 'start', 'start')); return id;
  }));
  (await ev(q, id, 'auth:register', login)); json(s, 200, { token: (await newSession(id)), user: meOf((await one('SELECT * FROM users WHERE id=?', id))) });
});
const norm = w => line(w, 60).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
G('POST', '/auth/login', async (q, s) => {
  const b = await body(q), login = loginOf(b.login); guard(ipOf(q), 'login', 20, 6e5, 'Слишком много попыток. Подождите 10 минут.'); guard(login, 'loginu', 10, 6e5, 'Слишком много попыток. Подождите 10 минут.');
  const u = (await one("SELECT * FROM users WHERE login=? OR (email<>'' AND email=?)", login, login));
  if (!await checkPw(b.password, u && u.salt, u && u.hash)) throw bad(401, 'Неверный логин или пароль');
  if (u.blocked) throw bad(403, 'Аккаунт заблокирован'); (await ev(q, u.id, 'auth:login', u.login)); json(s, 200, { token: (await newSession(u.id)), user: meOf((await daily(u))) });
});
G('POST', '/auth/recover', async (q, s) => {
  const b = await body(q), login = loginOf(b.login); guard(ipOf(q), 'rec', 6, 36e5, 'Слишком много попыток. Попробуйте через час.'); guard(login, 'recu', 5, 36e5, 'Слишком много попыток. Попробуйте через час.');
  const u = (await one("SELECT * FROM users WHERE login=? OR (email<>'' AND email=?)", login, login)), ok = await checkPw(norm(b.word), u && u.wsalt, u && u.whash);
  if (!ok) throw bad(400, 'Логин или контрольное слово не подходят'); if (String(b.password || '').length < 8) throw bad(400, 'Новый пароль: не короче 8 символов');
  const h = await hashPw(clip(b.password, 200)); (await tx(async () => { (await run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, u.id)); (await run('DELETE FROM sessions WHERE uid=?', u.id)); })); json(s, 200, { ok: true, login: u.login });
});
G('POST', '/auth/help', async (q, s) => { guard(ipOf(q), 'help', 4, 36e5); const b = await body(q), u = (await one("SELECT id FROM users WHERE login=? OR (email<>'' AND email=?)", loginOf(b.login), loginOf(b.login))); if (!line(b.contact, 120)) throw bad(400, 'Оставьте контакт для связи'); (await run("INSERT INTO inbox(at,kind,uid,text,contact) VALUES(?,'access',?,?,?)", Date.now(), u ? u.id : null, line(b.login, 120), line(b.contact, 120))); json(s, 200, { ok: true }); });
U('POST', '/auth/logout', async (q, s) => { (await run('DELETE FROM sessions WHERE th=?', sha(tokOf(q)))); json(s, 200, { ok: true }); });
U('GET', '/me', async (q, s, u) => { u = (await daily(u)); const w = await one('SELECT wid,name,np FROM wk WHERE uid=?', u.id); json(s, 200, { ...meOf(u), weekend: w ? { id: w.wid, name: w.name } : null, nopw: !!(w && w.np), projects: (await one('SELECT COUNT(*) n FROM projects WHERE uid=? AND del=0', u.id)).n, limit: (await conf()).free + u.slots, invited: (await one('SELECT COUNT(*) n FROM users WHERE ref=?', u.id)).n, followers: (await one('SELECT COUNT(*) n FROM follows WHERE target=?', u.id)).n, works: (await one("SELECT COUNT(*) n FROM works WHERE uid=? AND st='on'", u.id)).n, copies: (await one('SELECT COUNT(*) n FROM takes t JOIN works w ON w.id=t.wid WHERE w.uid=?', u.id)).n, likes: (await one('SELECT COUNT(*) n FROM likes l JOIN works w ON w.id=l.wid WHERE w.uid=?', u.id)).n, leads: (await one("SELECT COUNT(*) n FROM leads WHERE author=? AND st='new'", u.id)).n, log: (await all('SELECT at,kind,ref,n FROM ledger WHERE uid=? ORDER BY id DESC LIMIT 60', u.id)) }); });
U('PUT', '/me', async (q, s, u) => {
  const b = await body(q), email = b.email == null ? u.email : line(b.email, 120).toLowerCase(); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad(400, 'Проверьте почту'); if (email && (await one('SELECT 1 FROM users WHERE email=? AND id<>?', email, u.id))) throw bad(400, 'Эта почта уже занята');
  (await run('UPDATE users SET name=?, bio=?, email=? WHERE id=?', b.name == null ? u.name : line(b.name, 60) || u.login, b.bio == null ? u.bio : line(b.bio, 400), email, u.id)); json(s, 200, meOf((await one('SELECT * FROM users WHERE id=?', u.id))));
});
U('POST', '/me/password', async (q, s, u) => {
  guard(u.id, 'pw', 8); const b = await body(q), np = await noPw(u.id); if (!np && !await checkPw(b.old, u.salt, u.hash)) throw bad(400, 'Нынешний пароль не подходит');
  if (b.word != null) { const w = norm(b.word); if (w.length < 4) throw bad(400, 'Контрольное слово: не короче 4 букв'); const h = await hashPw(w); (await run('UPDATE users SET wsalt=?, whash=? WHERE id=?', h.salt, h.hash, u.id)); }
  if (b.password != null) { if (String(b.password).length < 8) throw bad(400, 'Пароль: не короче 8 символов'); const h = await hashPw(clip(b.password, 200)); (await tx(async () => { (await run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, u.id)); await run('UPDATE wk SET np=0 WHERE uid=?', u.id); (await run('DELETE FROM sessions WHERE uid=? AND th<>?', u.id, sha(tokOf(q)))); })); }
  json(s, 200, { ok: true });
});
async function forget(id) { (await tx(async () => { for (const t of ['sessions', 'projects', 'likes', 'takes', 'comments', 'follows', 'ledger', 'inbox', 'versions', 'docs', 'fun', 'models', 'wk', 'pins', 'rates', 'votes', 'sparks']) (await run(`DELETE FROM ${t} WHERE uid=?`, id)); (await run('DELETE FROM follows WHERE target=?', id)); for (const w of (await all('SELECT id FROM works WHERE uid=?', id))) (await dropWork(w.id)); (await run('UPDATE users SET ref=NULL WHERE ref=?', id)); await run('DELETE FROM leads WHERE author=?', id); await run('DELETE FROM mext WHERE id NOT IN (SELECT id FROM models)'); await run('UPDATE media SET done=0, at=0 WHERE uid=?', id); (await run("UPDATE t_hits SET uid=NULL WHERE uid=?", id)); (await run("UPDATE t_ev SET uid=NULL, val=CASE WHEN name LIKE 'auth:%' THEN '' ELSE val END WHERE uid=?", id)); (await run('DELETE FROM users WHERE id=?', id)); })); }
const dropWork = async w => { for (const t of ['likes', 'takes', 'comments', 'inbox', 'alts', 'rates', 'votes', 'sparks', 'shapes']) (await run(`DELETE FROM ${t} WHERE wid=?`, w)); (await run('DELETE FROM works WHERE id=?', w)); };
U('POST', '/me/delete', async (q, s, u) => { guard(u.id, 'pw', 8); const b = await body(q); if (await noPw(u.id) ? loginOf(b.password) !== u.login : !await checkPw(b.password, u.salt, u.hash)) throw bad(400, await noPw(u.id) ? 'Введите свой логин' : 'Пароль не подходит'); if (u.role === 'admin' && (await one("SELECT COUNT(*) n FROM users WHERE role='admin'")).n < 2) throw bad(400, 'Это единственный администратор, удалить нельзя'); (await forget(u.id)); json(s, 200, { ok: true }); });

/* проекты: одна запись на проект, более старая правка не затирает новую */
const PID = /^[\w-]{1,48}$/, QUOTA = 60e6;
U('GET', '/projects', async (q, s, u) => json(s, 200, { list: (await all('SELECT p.id,p.name,p.kind,p.at,p.size,p.cv,w.id wid,w.st wst,w.upd wupd,w.price FROM projects p LEFT JOIN works w ON w.uid=p.uid AND w.pid=p.id WHERE p.uid=? AND p.del=0 ORDER BY p.at DESC', u.id)), gone: (await all('SELECT id,at FROM projects WHERE uid=? AND del=1', u.id)), limit: (await conf()).free + u.slots }));
U('GET', '/projects/:id', async (q, s, u, p) => { const r = (await one('SELECT id,name,kind,at,data FROM projects WHERE uid=? AND id=? AND del=0', u.id, p.id)); if (!r) throw bad(404, 'Проекта нет'); json(s, 200, { ...r, data: JSON.parse(await gunzip(r.data)) }); });
U('PUT', '/projects/:id', async (q, s, u, p) => {
  guard(u.id, 'save', 600); if (!PID.test(p.id)) throw bad(400, 'Неверный номер проекта'); const b = await body(q, 1.9e6); if (!b.data || typeof b.data !== 'object') throw bad(400, 'В проекте нет данных');
  const z = await gzip(JSON.stringify(b.data)), cov = image(b.cover), at = intOf(b.at, 0, Date.now() + 6e4, Date.now()) || Date.now(), kind = KINDS.includes(b.kind) ? b.kind : 'house', c = (await conf());
  const r = (await tx(async () => {
    const old = (await one('SELECT at,del,size FROM projects WHERE uid=? AND id=?', u.id, p.id)); if (old && old.at > at) return { ok: true, stale: true, del: !!old.del };
    const isNew = !old || old.del, use = (await one('SELECT COUNT(*) n, COALESCE(SUM(size),0) z FROM projects WHERE uid=? AND del=0', u.id)), lim = c.free + (await one('SELECT slots FROM users WHERE id=?', u.id)).slots;
    if (isNew && use.n >= lim) throw bad(402, `В аккаунте занято ${use.n} из ${lim} мест`, { slot: c.slot }); if (use.z - (old && !old.del ? old.size : 0) + z.length > QUOTA) throw bad(413, 'Место в аккаунте закончилось: удалите старые проекты');
    if (old && !old.del && old.at !== at) await keep(u.id, p.id, at);
    (await run('INSERT INTO projects(uid,id,name,kind,at,size,data,cover,cv,del) VALUES(?,?,?,?,?,?,?,?,?,0) ON CONFLICT(uid,id) DO UPDATE SET name=excluded.name,kind=excluded.kind,at=excluded.at,size=excluded.size,data=excluded.data,cover=COALESCE(excluded.cover,projects.cover),cv=COALESCE(excluded.cv,projects.cv),del=0', u.id, p.id, line(b.name, 120) || 'Без названия', kind, at, z.length, z, cov, cov ? Date.now() : null));
    if (isNew) { (await points(u.id, c.project, 'project', 'project')); if (u.ref && (await one('SELECT 1 FROM users WHERE id=?', u.ref))) (await points(u.ref, c.invite, 'invite', 'invite:' + u.id)); } return { ok: true, isNew };
  }));
  if (r.isNew) (await ev(q, u.id, 'project:save', kind)); json(s, 200, { ...r, balance: (await one('SELECT balance b FROM users WHERE id=?', u.id)).b });
});
/* прежние версии: при сохранении не чаще раза в 10 минут, при удалении и возврате всегда */
async function keep(uid, pid, now, force) { const l = await one('SELECT MAX(at) m FROM versions WHERE uid=? AND pid=?', uid, pid), o = await one('SELECT at,size,data FROM projects WHERE uid=? AND id=? AND del=0', uid, pid); if (!o || (!force && l.m && now - l.m < 6e5) || l.m === o.at) return; await run('INSERT INTO versions(uid,pid,at,size,data) VALUES(?,?,?,?,?)', uid, pid, o.at, o.size, o.data); await run('DELETE FROM versions WHERE uid=? AND pid=? AND id NOT IN (SELECT id FROM versions WHERE uid=? AND pid=? ORDER BY at DESC LIMIT 12)', uid, pid, uid, pid); }
U('DELETE', '/projects/:id', async (q, s, u, p) => { await tx(async () => { await keep(u.id, p.id, 0, 1); await run('UPDATE projects SET del=1, at=?, data=NULL, size=0 WHERE uid=? AND id=? AND del=0', Date.now(), u.id, p.id); }); json(s, 200, { ok: true }); });
U('GET', '/projects/:id/versions', async (q, s, u, p) => json(s, 200, { list: await all('SELECT id v, at, size FROM versions WHERE uid=? AND pid=? ORDER BY at DESC', u.id, p.id) }));
U('POST', '/projects/:id/restore', async (q, s, u, p) => { const b = await body(q), v = need(b.v ? await one('SELECT * FROM versions WHERE uid=? AND pid=? AND id=?', u.id, p.id, intOf(b.v, 0, 1e15)) : await one('SELECT * FROM versions WHERE uid=? AND pid=? ORDER BY at DESC LIMIT 1', u.id, p.id), 'Такой версии нет'), c = await conf();
  await tx(async () => { const o = need(await one('SELECT del FROM projects WHERE uid=? AND id=?', u.id, p.id), 'Проекта нет'); if (o.del && (await one('SELECT COUNT(*) n FROM projects WHERE uid=? AND del=0', u.id)).n >= c.free + u.slots) throw bad(402, 'В аккаунте нет свободных мест', { slot: c.slot }); await keep(u.id, p.id, 0, 1); await run('UPDATE projects SET data=?, size=?, at=?, del=0 WHERE uid=? AND id=?', v.data, v.size, Date.now(), u.id, p.id); }); json(s, 200, { ok: true }); });
U('GET', '/trash', async (q, s, u) => json(s, 200, { list: await all('SELECT p.id, p.name, p.kind, p.at FROM projects p WHERE p.uid=? AND p.del=1 AND p.at>? AND EXISTS(SELECT 1 FROM versions v WHERE v.uid=p.uid AND v.pid=p.id) ORDER BY p.at DESC LIMIT 50', u.id, Date.now() - 30 * DAY) }));
U('POST', '/slot', async (q, s, u) => { (await tx(async () => { (await points(u.id, -(await conf()).slot, 'slot', uniq('slot'))); (await run('UPDATE users SET slots=slots+1 WHERE id=?', u.id)); })); json(s, 200, { ok: true, balance: (await one('SELECT balance b FROM users WHERE id=?', u.id)).b }); });
const sendImg = (s, b, pub) => { if (!b) throw bad(404, 'Картинки нет'); b = Buffer.from(b); s.writeHead(200, { 'Content-Type': mime(b) || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': (pub ? 'public' : 'private') + ', max-age=604800' }); s.end(b); };
U('GET', '/projects/:id/cover', async (q, s, u, p) => sendImg(s, (await one('SELECT cover c FROM projects WHERE uid=? AND id=?', u.id, p.id))?.c, false));

/* маркетплейс */
const WSQL = `SELECT w.id,w.uid,w.pid,w.at,w.upd,w.title,w.descr,w.kind,w.price,w.official,w.st,w.boost,w.views,u.login,u.name,(SELECT COUNT(*) FROM likes l WHERE l.wid=w.id) likes,(SELECT COUNT(*) FROM takes t WHERE t.wid=w.id) copies,(SELECT COUNT(*) FROM comments c WHERE c.wid=w.id) talk,(SELECT COUNT(*) FROM rates r WHERE r.wid=w.id) rates,(SELECT COALESCE(SUM(r.n),0) FROM rates r WHERE r.wid=w.id) rsum,(SELECT a.by FROM alts a WHERE a.wid=w.id) aby,(SELECT a.mby FROM alts a WHERE a.wid=w.id) mby,(SELECT g.media FROM shapes g WHERE g.wid=w.id AND g.v=0) g0,(SELECT g.media FROM shapes g WHERE g.wid=w.id AND g.v=1) g1 FROM works w JOIN users u ON u.id=w.uid AND u.blocked=0`;
const workOf = async (w, me) => ({ id: w.id, title: w.title, descr: w.descr, kind: w.kind, price: w.price, official: !!w.official, at: w.at, upd: w.upd, likes: w.likes, copies: w.copies, talk: w.talk, rates: w.rates, rating: w.rates ? Math.round(w.rsum / w.rates * 10) / 10 : null, glb: w.g0 ? '/api/dom/media/' + w.g0 : null, by: w.mby || null, alt: w.aby ? { by: w.aby, glb: w.g1 ? '/api/dom/media/' + w.g1 : null, cover: `/api/dom/works/${w.id}/cover?v=${w.upd}&alt=1` } : null, boosted: w.boost > Date.now(), cover: `/api/dom/works/${w.id}/cover?v=${w.upd}`, author: { login: w.login, name: w.name || w.login }, ...(me ? { liked: !!(await one('SELECT 1 FROM likes WHERE uid=? AND wid=?', me.id, w.id)), mine: w.uid === me.id, taken: !!(await one('SELECT 1 FROM takes WHERE uid=? AND wid=?', me.id, w.id)) } : {}), ...(me && (me.id === w.uid || me.role === 'admin') ? { st: w.st, views: w.views, pid: w.pid } : {}) });
G('GET', '/feed', async (q, s) => {
  const p = qs(q), a = [], me = (await userOf(q)); let sql = 'SELECT * FROM (' + WSQL + " WHERE w.st='on'";
  if (KINDS.includes(p.get('kind'))) { sql += ' AND w.kind=?'; a.push(p.get('kind')); }
  if (p.get('author')) { sql += ' AND u.login=?'; a.push(loginOf(p.get('author'))); }
  if (p.get('official')) sql += ' AND w.official=1'; if (p.get('follow') && me) { sql += ' AND w.uid IN (SELECT target FROM follows WHERE uid=?)'; a.push(me.id); }
  const so = p.get('sort'), top = so === 'top' || so === 'best', lim = intOf(p.get('limit'), 1, 60, 24), off = intOf(p.get('offset'), 0, 1e5); sql += ') x' + (so === 'best' ? ' ORDER BY (rsum+10.5)/(rates+3) DESC, rates DESC, id DESC' : top ? ' ORDER BY likes+copies*3+rates DESC, id DESC' : ' ORDER BY (boost>?) DESC, at DESC, id DESC'); if (!top) a.push(Date.now());
  const f = line(p.get('q'), 60).toLowerCase(); /* LOWER в SQLite не знает кириллицу, поэтому поиск здесь */
  let L; if (f) L = (await all(sql + ' LIMIT 3000', ...a)).filter(w => (w.title + ' ' + w.descr + ' ' + w.name + ' ' + w.login).toLowerCase().includes(f)).slice(off, off + lim); else L = (await all(sql + ' LIMIT ? OFFSET ?', ...a, lim, off));
  json(s, 200, { list: (await Promise.all(L.map(async w => (await workOf(w, me))))), next: L.length === lim ? off + lim : null });
});
/* оценка, выбор варианта и «искры»: человек касается места на картинке, которое его зацепило */
const TAGS = ['love', 'idea', 'want', 'fix'], reactOf = async (w, me) => { const v = { engine: 0, ai: 0 }; if (w.aby) for (const x of await all('SELECT pick, COUNT(*) n FROM votes WHERE wid=? GROUP BY pick', w.id)) v[x.pick] = x.n; const sp = await all('SELECT id,uid,v,x,y,tag FROM sparks WHERE wid=? ORDER BY id DESC LIMIT 400', w.id), r = await one('SELECT COUNT(*) n, COALESCE(SUM(n),0) z FROM rates WHERE wid=?', w.id);
  return { rates: r.n, rating: r.n ? Math.round(r.z / r.n * 10) / 10 : null, votes: v, sparks: sp.map(x => ({ id: x.id, v: x.v, x: x.x / 1000, y: x.y / 1000, tag: x.tag, ...(me && x.uid === me.id ? { mine: true } : {}) })), myRate: me ? (await one('SELECT n FROM rates WHERE uid=? AND wid=?', me.id, w.id))?.n || 0 : 0, myVote: me ? (await one('SELECT pick FROM votes WHERE uid=? AND wid=?', me.id, w.id))?.pick || null : null }; };
const others = async (p, u) => { guard(u.id, 'react', 300); const w = await work(p.id, u); if (w.uid === u.id) throw bad(400, 'Свою работу оценить нельзя'); return w; };
G('GET', '/signals', async (q, s) => { guard(ipOf(q), 'sig', 60); const S = {}, V = {}; for (const x of await all('SELECT wid,tag,COUNT(*) n FROM sparks GROUP BY wid,tag')) (S[x.wid] ||= { love: 0, idea: 0, want: 0, fix: 0 })[x.tag] = x.n; for (const x of await all('SELECT wid,pick,COUNT(*) n FROM votes GROUP BY wid,pick')) (V[x.wid] ||= { engine: 0, ai: 0 })[x.pick] = x.n;
  json(s, 200, { list: (await all('SELECT * FROM (' + WSQL + " WHERE w.st='on') x ORDER BY likes+copies*3+rates DESC, id DESC LIMIT 500")).map(w => ({ id: w.id, kind: w.kind, by: w.mby || null, likes: w.likes, copies: w.copies, rates: w.rates, rating: w.rates ? Math.round(w.rsum / w.rates * 10) / 10 : null, votes: V[w.id] || { engine: 0, ai: 0 }, sparks: S[w.id] || { love: 0, idea: 0, want: 0, fix: 0 } })) }); });
U('POST', '/works/:id/rate', async (q, s, u, p) => { const w = await others(p, u), n = intOf((await body(q)).n, 0, 5); if (n) await run('INSERT INTO rates(uid,wid,n,at) VALUES(?,?,?,?) ON CONFLICT(uid,wid) DO UPDATE SET n=excluded.n, at=excluded.at', u.id, w.id, n, Date.now()); else await run('DELETE FROM rates WHERE uid=? AND wid=?', u.id, w.id); json(s, 200, await reactOf(w, u)); });
U('POST', '/works/:id/vote', async (q, s, u, p) => { const w = await others(p, u), k = (await body(q)).pick; if (!w.aby || !['engine', 'ai'].includes(k)) throw bad(400, 'У работы один вариант'); await run('INSERT INTO votes(uid,wid,pick,at) VALUES(?,?,?,?) ON CONFLICT(uid,wid) DO UPDATE SET pick=excluded.pick, at=excluded.at', u.id, w.id, k, Date.now()); json(s, 200, await reactOf(w, u)); });
U('POST', '/works/:id/spark', async (q, s, u, p) => { const w = await others(p, u), b = await body(q), x = Number(b.x), y = Number(b.y), v = b.v && w.aby ? 1 : 0; if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1) || !TAGS.includes(b.tag)) throw bad(400, 'Коснитесь места на картинке'); await tx(async () => { const L = await all('SELECT id FROM sparks WHERE uid=? AND wid=? AND v=? ORDER BY id', u.id, w.id, v); for (const o of L.slice(0, Math.max(0, L.length - 2))) await run('DELETE FROM sparks WHERE id=?', o.id); await run('INSERT INTO sparks(uid,wid,v,x,y,tag,at) VALUES(?,?,?,?,?,?,?)', u.id, w.id, v, Math.round(x * 1000), Math.round(y * 1000), b.tag, Date.now()); }); json(s, 200, await reactOf(w, u)); });
U('DELETE', '/works/:id/spark/:n', async (q, s, u, p) => { const w = await work(p.id, u); await run('DELETE FROM sparks WHERE id=? AND wid=? AND uid=?', intOf(p.n, 0, 1e15), w.id, u.id); json(s, 200, await reactOf(w, u)); });
const work = async (id, me) => { const w = (await one(WSQL + ' WHERE w.id=?', intOf(id, 0, 1e12))); if (!w || (w.st !== 'on' && !(me && (me.id === w.uid || me.role === 'admin' || (w.st === 'off' && (await one('SELECT 1 FROM takes WHERE uid=? AND wid=?', me.id, w.id))))))) throw bad(404, 'Работы нет или автор её снял'); return w; };
G('GET', '/works/:id', async (q, s, x, p) => { const me = (await userOf(q)), w = (await work(p.id, me)); if (!limited(ipOf(q) + w.id, 'view', 1, 36e5)) (await run('UPDATE works SET views=views+1 WHERE id=?', w.id)); json(s, 200, { ...(await workOf(w, me)), ...(await reactOf(w, me)), comments: (await all('SELECT c.id,c.at,c.text,u.login,u.name FROM comments c JOIN users u ON u.id=c.uid AND u.blocked=0 WHERE c.wid=? ORDER BY c.id DESC LIMIT 100', w.id)) }); });
G('GET', '/works/:id/cover', async (q, s, x, p) => { const alt = qs(q).get('alt'), w = (await one(alt ? 'SELECT a.cover c, w.st FROM works w JOIN alts a ON a.wid=w.id WHERE w.id=?' : 'SELECT cover c, st FROM works WHERE id=?', intOf(p.id, 0, 1e12))); if (w && w.st === 'hidden') throw bad(404, 'Картинки нет'); sendImg(s, w && w.c, true); });
/* взять работу: бесплатную можно и без аккаунта, платную один раз за баллы */
G('POST', '/works/:id/take', async (q, s, x, p) => {
  guard(ipOf(q), 'take', 60); const me = (await userOf(q)), w = (await work(p.id, me)); if (!me && w.price) throw bad(401, 'Чтобы взять платную работу, войдите в аккаунт');
  if (me && me.id !== w.uid) { const c = (await conf()); const fresh = (await tx(async () => { if ((await one('SELECT 1 FROM takes WHERE uid=? AND wid=?', me.id, w.id))) return false; const cur = (await one('SELECT price,st FROM works WHERE id=?', w.id)); if (cur.st !== 'on') throw bad(404, 'Автор снял работу'); if (cur.price !== w.price) throw bad(409, 'Автор изменил цену, обновите страницу'); if (w.price) { (await points(me.id, -w.price, 'buy', 'buy:' + w.id)); (await points(w.uid, w.price, 'sale', `sale:${w.id}:${me.id}`)); } (await points(w.uid, c.copy, 'copy', `copy:${w.id}:${me.id}`)); (await run('INSERT INTO takes VALUES(?,?,?,?)', me.id, w.id, Date.now(), w.price)); return true; })); if (fresh) (await ev(q, me.id, 'work:take', w.id)); } else if (!me) (await ev(q, null, 'work:take', w.id));
  const side = w.aby && qs(q).get('alt') ? await one('SELECT data FROM alts WHERE wid=?', w.id) : await one('SELECT data FROM works WHERE id=?', w.id); json(s, 200, { id: w.id, title: w.title, kind: w.kind, author: w.login, data: JSON.parse(await gunzip(side.data)), balance: me ? (await one('SELECT balance b FROM users WHERE id=?', me.id)).b : null });
});
async function publish(q, s, u) {
  guard(u.id, 'pub', 30); const b = await body(q, 1.9e6), c = (await conf()), pid = String(b.id || ''); if (!PID.test(pid)) throw bad(400, 'Неверный номер проекта');
  const pr = (await one('SELECT name,kind,data,cover FROM projects WHERE uid=? AND id=? AND del=0', u.id, pid)); let data = b.data; if (!data) { if (!pr) throw bad(404, 'Сначала сохраните проект в аккаунт'); data = JSON.parse(await gunzip(pr.data)); }
  const cover = image(b.cover) || (pr && pr.cover); if (!cover) throw bad(400, 'Нужна картинка работы', { cover: 1 }); const title = line(b.title, 80) || line(pr && pr.name, 80); if (title.length < 3) throw bad(400, 'Дайте работе название');
  const BY = x => x === 'ai' ? 'ai' : 'engine', alt = b.alt && typeof b.alt === 'object' && b.alt.data ? { mby: BY(b.by), by: BY(b.by) === 'ai' ? 'engine' : 'ai', z: await gzip(JSON.stringify(clean(b.alt.data))), cover: image(b.alt.cover) } : null; if (alt && !alt.cover) throw bad(400, 'Нужна картинка второго варианта', { cover: 2 });
  /* объёмная модель для показа: загруженный этим человеком GLB */
  const shape = async id => id && await one("SELECT id,size FROM media WHERE id=? AND uid=? AND done>0 AND type='model/gltf-binary' AND size<=15000000", clip(id, 40), u.id), g0 = await shape(b.glb), g1 = alt && await shape(b.alt.glb);
  const z = await gzip(JSON.stringify(clean(data))), n = Date.now(), kind = KINDS.includes(b.kind) ? b.kind : pr ? pr.kind : 'house', off = u.role === 'admin' && b.official ? 1 : 0, gone = [];
  const id = (await tx(async () => { gone.length = 0;
    const old = (await one('SELECT id,st,cover,data FROM works WHERE uid=? AND pid=?', u.id, pid)); if (old && old.st === 'hidden') throw bad(403, 'Работу скрыл администратор'); const v = [n, title, line(b.descr, 600), kind, intOf(b.price, 0, c.maxPrice), z, cover, off]; let id;
    if (old) { (await run("UPDATE works SET upd=?,title=?,descr=?,kind=?,price=?,data=?,cover=?,official=?,st='on' WHERE id=?", ...v, old.id)); id = old.id; } else id = (await one('INSERT INTO works(upd,title,descr,kind,price,data,cover,official,uid,pid,at) VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING id', ...v, u.id, pid, n)).id;
    /* проект изменился, а новой модели нет: старую не показываем */
    if (g0 || (old && !Buffer.from(old.data).equals(z))) { const o = await one('SELECT media FROM shapes WHERE wid=? AND v=0', id); await run('DELETE FROM shapes WHERE wid=? AND v=0', id); if (g0) await run('INSERT INTO shapes(wid,v,media) VALUES(?,0,?)', id, g0.id); if (o) gone.push(o.media); }
    if (alt || b.alt === null) { const o = await one('SELECT media FROM shapes WHERE wid=? AND v=1', id); await run('DELETE FROM shapes WHERE wid=? AND v=1', id); if (g1) await run('INSERT INTO shapes(wid,v,media) VALUES(?,1,?)', id, g1.id); if (o) gone.push(o.media); }
    /* метки стоят на картинке: сменилась картинка, метки снимаются; второй вариант заменён, голоса начинаются заново */
    if (old && !Buffer.from(old.cover).equals(cover)) await run('DELETE FROM sparks WHERE wid=? AND v=0', id);
    if (alt || b.alt === null) { await run('DELETE FROM sparks WHERE wid=? AND v=1', id); await run('DELETE FROM votes WHERE wid=?', id); await run('DELETE FROM alts WHERE wid=?', id); if (alt) await run('INSERT INTO alts(wid,mby,by,data,cover,upd) VALUES(?,?,?,?,?,?)', id, alt.mby, alt.by, alt.z, alt.cover, n); }
    (await points(u.id, c.publish, 'publish', 'publish')); return id;
  }));
  for (const m of gone) if (!await one('SELECT 1 FROM shapes WHERE media=? UNION ALL SELECT 1 FROM models WHERE media=?', m, m)) await retire(m, u);
  (await ev(q, u.id, 'work:publish', kind)); json(s, 200, { ...(await workOf((await work(id, u)), u)), balance: (await one('SELECT balance b FROM users WHERE id=?', u.id)).b });
}
U('POST', '/works', publish);
const own = async (id, u) => { const w = (await one('SELECT * FROM works WHERE id=? AND uid=?', intOf(id, 0, 1e12), u.id)); if (!w) throw bad(404, 'Работы нет'); return w; };
U('POST', '/works/:id/off', async (q, s, u, p) => { const w = (await own(p.id, u)); if (w.st === 'on') (await run("UPDATE works SET st='off' WHERE id=?", w.id)); json(s, 200, { ok: true }); });
U('POST', '/works/:id/boost', async (q, s, u, p) => { const w = (await own(p.id, u)), c = (await conf()); if (w.st !== 'on') throw bad(400, 'Сначала опубликуйте работу'); (await tx(async () => { (await points(u.id, -c.boost, 'boost', uniq('boost'))); (await run('UPDATE works SET boost=MAX(boost,?)+? WHERE id=?', Date.now(), c.boostDays * DAY, w.id)); })); json(s, 200, { ok: true, balance: (await one('SELECT balance b FROM users WHERE id=?', u.id)).b }); });
U('POST', '/works/:id/like', async (q, s, u, p) => { guard(u.id, 'like', 200); const w = (await work(p.id, u)), on = !(await run('DELETE FROM likes WHERE uid=? AND wid=?', u.id, w.id)).changes; if (on) (await run('INSERT INTO likes VALUES(?,?,?)', u.id, w.id, Date.now())); json(s, 200, { liked: on, likes: (await one('SELECT COUNT(*) n FROM likes WHERE wid=?', w.id)).n }); });
U('POST', '/works/:id/comments', async (q, s, u, p) => { guard(u.id, 'say', 20); const w = (await work(p.id, u)), t = line((await body(q)).text, 600); if (t.length < 2) throw bad(400, 'Напишите пару слов'); const id = (await one('INSERT INTO comments(wid,uid,at,text) VALUES(?,?,?,?) RETURNING id', w.id, u.id, Date.now(), t)).id; json(s, 200, { id, at: Date.now(), text: t, login: u.login, name: u.name }); });
U('DELETE', '/comments/:id', async (q, s, u, p) => { const c = (await one('SELECT c.uid, w.uid wu FROM comments c JOIN works w ON w.id=c.wid WHERE c.id=?', intOf(p.id, 0, 1e12))); if (!c || (c.uid !== u.id && c.wu !== u.id && u.role !== 'admin')) throw bad(404, 'Комментария нет'); (await run('DELETE FROM comments WHERE id=?', +p.id)); json(s, 200, { ok: true }); });
U('POST', '/works/:id/report', async (q, s, u, p) => { guard(u.id, 'rep', 10, 36e5); const w = (await work(p.id, u)); (await run("INSERT INTO inbox(at,kind,uid,wid,text) VALUES(?,'report',?,?,?)", Date.now(), u.id, w.id, line((await body(q)).text, 400))); json(s, 200, { ok: true }); });
G('GET', '/authors/:login', async (q, s, x, p) => { const me = (await userOf(q)), u = (await one('SELECT * FROM users WHERE login=? AND blocked=0', loginOf(decodeURIComponent(p.login)))); if (!u) throw bad(404, 'Автора нет'); json(s, 200, { login: u.login, name: u.name, bio: u.bio, at: u.at, works: (await one("SELECT COUNT(*) n FROM works WHERE uid=? AND st='on'", u.id)).n, followers: (await one('SELECT COUNT(*) n FROM follows WHERE target=?', u.id)).n, following: !!(me && (await one('SELECT 1 FROM follows WHERE uid=? AND target=?', me.id, u.id))), mine: !!me && me.id === u.id }); });
U('POST', '/authors/:login/follow', async (q, s, u, p) => { const t = (await one('SELECT id FROM users WHERE login=? AND blocked=0', loginOf(decodeURIComponent(p.login)))); if (!t || t.id === u.id) throw bad(400, 'На себя подписаться нельзя'); const on = !(await run('DELETE FROM follows WHERE uid=? AND target=?', u.id, t.id)).changes; if (on) (await run('INSERT INTO follows VALUES(?,?,?)', u.id, t.id, Date.now())); json(s, 200, { following: on }); });

/* данные бесплатной работы для страницы проекта: без входа, копией не считается */
G('GET', '/works/:id/data', async (q, s, x, p) => { guard(ipOf(q), 'data', 900); const me = await userOf(q), w = await work(p.id, me), o = await workOf(w, me); const shut = w.price && !(me && me.id === w.uid), a = w.aby ? await one('SELECT data FROM alts WHERE wid=?', w.id) : null; json(s, 200, { ...o, data: shut ? null : JSON.parse(await gunzip((await one('SELECT data FROM works WHERE id=?', w.id)).data)), alt: o.alt && { ...o.alt, data: shut ? null : JSON.parse(await gunzip(a.data)) } }); });

/* заявки покупателей: без входа; видят администратор и автор работы */
G('POST', '/leads', async (q, s) => {
  const b = await body(q); if (line(b.site, 10)) return json(s, 200, { ok: true, id: 0 }); guard(ipOf(q), 'lead', 6, 36e5, 'Заявки уже отправлены. Мы свяжемся с вами.'); guard('все', 'leadall', 300, 36e5);
  const contact = line(b.contact, 120); if (contact.length < 5) throw bad(400, 'Оставьте телефон, телеграм или почту'); let w = null; if (b.work) w = await work(b.work, null);
  const r = await one('INSERT INTO leads(at,wid,author,item,title,name,contact,text,price,page) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id', Date.now(), w ? w.id : null, w ? w.uid : null, line(b.item, 60), line(b.title, 120) || (w ? w.title : ''), line(b.name, 60), contact, line(b.text, 1000), intOf(b.price, 0, 1e12), line(b.page, 200));
  await ev(q, null, 'lead:send', line(b.item, 60)); json(s, 200, { ok: true, id: r.id });
});
U('GET', '/leads', async (q, s, u) => json(s, 200, { list: await all('SELECT * FROM leads WHERE author=? ORDER BY id DESC LIMIT 200', u.id) }));
U('PATCH', '/leads/:id', async (q, s, u, p) => { const b = await body(q), l = await one('SELECT * FROM leads WHERE id=?', intOf(p.id, 0, 1e15)); if (!l || (l.author !== u.id && u.role !== 'admin')) throw bad(404, 'Заявки нет'); await run('UPDATE leads SET st=?, note=? WHERE id=?', ['new', 'work', 'done', 'off'].includes(b.st) ? b.st : l.st, b.note == null ? l.note : line(b.note, 600), l.id); json(s, 200, { ok: true }); });
A('GET', '/api/dom/admin/leads', async (q, s) => json(s, 200, { list: await all('SELECT l.*, u.login FROM leads l LEFT JOIN users u ON u.id=l.author ORDER BY l.id DESC LIMIT 500') }));

/* документы режимов: ролики, страницы проектов, вещи, участки */
const DOCS = ['film', 'page', 'asset', 'yard', 'place'], dk = p => { if (!DOCS.includes(p.kind)) throw bad(404, 'Такого раздела нет'); return p.kind; };
U('GET', '/docs/:kind', async (q, s, u, p) => json(s, 200, { list: (await all('SELECT id,name,at,size,pub,CASE WHEN cover IS NULL THEN 0 ELSE 1 END cov FROM docs WHERE uid=? AND kind=? ORDER BY at DESC', u.id, dk(p))).map(d => ({ ...d, pub: !!d.pub, cov: undefined, cover: d.cov && d.pub ? `/api/dom/open/${p.kind}/${u.login}/${d.id}/cover?v=${d.at}` : null })) }));
U('GET', '/docs/:kind/:id', async (q, s, u, p) => { const d = need(await one('SELECT id,name,at,pub,data FROM docs WHERE uid=? AND kind=? AND id=?', u.id, dk(p), p.id), 'Документа нет'); json(s, 200, { ...d, pub: !!d.pub, data: JSON.parse(await gunzip(d.data)) }); });
U('PUT', '/docs/:kind/:id', async (q, s, u, p) => { guard(u.id, 'doc', 600); dk(p); if (!PID.test(p.id)) throw bad(400, 'Неверный номер документа'); const b = await body(q, 1.9e6); if (b.data == null) throw bad(400, 'В документе нет данных'); const z = await gzip(JSON.stringify(b.pub ? clean(b.data) : b.data)), cov = image(b.cover), now = Date.now();
  await tx(async () => { const t = await one('SELECT COUNT(*) n, COALESCE(SUM(size),0) z FROM docs WHERE uid=? AND NOT (kind=? AND id=?)', u.id, p.kind, p.id); if (t.n >= 300) throw bad(413, 'Документов уже 300, удалите ненужные'); if (t.z + z.length > QUOTA) throw bad(413, 'Место в аккаунте закончилось'); await run('INSERT INTO docs(uid,kind,id,name,at,size,pub,data,cover) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(uid,kind,id) DO UPDATE SET name=excluded.name,at=excluded.at,size=excluded.size,pub=excluded.pub,data=excluded.data,cover=COALESCE(excluded.cover,docs.cover)', u.id, p.kind, p.id, line(b.name, 120), now, z.length, b.pub ? 1 : 0, z, cov); }); json(s, 200, { ok: true, at: now }); });
U('DELETE', '/docs/:kind/:id', async (q, s, u, p) => { await run('DELETE FROM docs WHERE uid=? AND kind=? AND id=?', u.id, dk(p), p.id); json(s, 200, { ok: true }); });
const openDoc = async p => need(await one('SELECT d.*, u.login, u.name uname FROM docs d JOIN users u ON u.id=d.uid AND u.blocked=0 WHERE u.login=? AND d.kind=? AND d.id=? AND d.pub=1', loginOf(p.login), dk(p), p.id), 'Страницы нет или автор её закрыл');
G('GET', '/open/:kind/:login/:id', async (q, s, x, p) => { guard(ipOf(q), 'open', 600); const d = await openDoc(p); json(s, 200, { id: d.id, name: d.name, at: d.at, author: { login: d.login, name: d.uname }, cover: d.cover ? `/api/dom/open/${p.kind}/${d.login}/${d.id}/cover?v=${d.at}` : null, data: clean(JSON.parse(await gunzip(d.data))) }); });
G('GET', '/open/:kind/:login/:id/cover', async (q, s, x, p) => sendImg(s, (await openDoc(p)).cover, true));

/* ачивки: одна запись на человека, слияние без потерь (формат ветки «Добавить ачивки и таймер сборки») */
const FK = /^[\w:.-]{1,60}$/, pick = (o, f, n = 500) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => FK.test(k) && k !== '__proto__' && f(v)).slice(0, n)), isN = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const both = (a, b, f) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = k in o ? f(o[k], v) : v; return o; };
const normFun = x => { x = x && typeof x === 'object' ? x : {}; return { v: 1, got: pick(x.got, isN), c: pick(x.c, isN), best: pick(x.best, isN), s: Object.fromEntries(Object.entries(pick(x.s, Array.isArray, 60)).map(([k, v]) => [k, [...new Set(v.filter(y => typeof y === 'string' && FK.test(y)))].slice(0, 500)])) }; };
U('GET', '/fun', async (q, s, u) => { const r = await one('SELECT state FROM fun WHERE uid=?', u.id); json(s, 200, { state: r ? JSON.parse(r.state) : null }); });
U('PUT', '/fun', async (q, s, u) => { guard(u.id, 'fun', 200); const b = normFun((await body(q, 4e4)).state); const st = await tx(async () => { const r = await one('SELECT state FROM fun WHERE uid=?', u.id), a = normFun(r ? JSON.parse(r.state) : {}), m = { v: 1, got: both(a.got, b.got, Math.min), c: both(a.c, b.c, Math.max), best: both(a.best, b.best, Math.min), s: both(a.s, b.s, (x, y) => [...new Set([...x, ...y])]) }, t = JSON.stringify(m); if (t.length > 65536) throw bad(413, 'Слишком много записей'); await run('INSERT INTO fun(uid,at,state) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET at=excluded.at, state=excluded.state', u.id, Date.now(), t); return m; }); json(s, 200, { state: st }); });

/* файлы роликов и картинок: кусками до 1,8 МБ, лежат на диске рядом с базой */
const MT = { 'video/mp4': b => b.subarray(4, 8).toString('latin1') === 'ftyp', 'video/webm': b => b.readUInt32BE(0) === 0x1a45dfa3, 'image/jpeg': b => mime(b) === 'image/jpeg', 'image/png': b => mime(b) === 'image/png', 'image/webp': b => mime(b) === 'image/webp', 'model/gltf-binary': b => b.subarray(0, 4).toString('latin1') === 'glTF' }, MMAX = 40e6, MUSER = 200e6, room = u => u.role === 'admin' ? 1e9 : MUSER, MALL = 3e9;
const mdir = () => { const d = path.join(DB.dir, 'media'); fs.mkdirSync(d, { recursive: true }); return d; }, mfile = id => path.join(mdir(), id);
async function dropMedia(now) { for (const m of await all(`SELECT id FROM media WHERE (done=0 AND at<?) OR (done=2 AND at<? AND ${FREE}) LIMIT 200`, now - 36e5, now - 30 * DAY)) { fs.rmSync(mfile(m.id), { force: true }); await run('DELETE FROM media WHERE id=?', m.id); } }
const mout = m => ({ id: m.id, url: `/api/dom/media/${m.id}`, type: m.type, size: m.size, name: m.name, at: m.at });
U('GET', '/media', async (q, s, u) => json(s, 200, { list: (await all('SELECT * FROM media WHERE uid=? AND done=1 ORDER BY at DESC', u.id)).map(mout), used: (await one('SELECT COALESCE(SUM(size),0) n FROM media WHERE uid=? AND done<2', u.id)).n, max: room(u) }));
U('POST', '/media', async (q, s, u) => { guard(u.id, 'media', u.role === 'admin' ? 1000 : 60); const b = await body(q), size = intOf(b.size, 0, 1e12), type = String(b.type || '').split(';')[0]; if (!Object.hasOwn(MT, type)) throw bad(400, 'Можно MP4, WebM, JPEG, PNG, WebP и GLB'); if (size < 16 || size > MMAX) throw bad(413, 'Файл больше 40 МБ');
  const f = fs.statfsSync(mdir()); if (f.bavail * f.bsize < 2e9) throw bad(507, 'На сервере заканчивается место, файл не загружен'); const id = crypto.randomBytes(16).toString('hex');
  await tx(async () => { if ((await one('SELECT COALESCE(SUM(size),0) n FROM media WHERE uid=? AND done<2', u.id)).n + size > room(u)) throw bad(413, 'Место для файлов закончилось, удалите старые'); if ((await one('SELECT COALESCE(SUM(size),0) n FROM media')).n + size > MALL) throw bad(507, 'Хранилище файлов заполнено'); await run('INSERT INTO media(id,uid,at,name,type,size) VALUES(?,?,?,?,?,?)', id, u.id, Date.now(), line(b.name, 120), type, size); }); json(s, 200, { id, chunk: 1.8e6 }); });
const raw = (q, max) => new Promise((ok, no) => { let n = 0; const c = []; q.on('data', d => { n += d.length; if (n > max) { no(bad(413, 'Слишком большой кусок')); q.pause(); } else c.push(d); }); q.on('error', no); q.on('end', () => ok(Buffer.concat(c))); });
const BUSY = new Set();
U('PUT', '/media/:id', async (q, s, u, p) => { const m = need(await one('SELECT * FROM media WHERE id=? AND uid=? AND done=0', p.id, u.id), 'Загрузка не найдена, начните заново'); if (BUSY.has(m.id)) throw bad(409, 'Этот файл уже загружается'); BUSY.add(m.id);
  try { const off = intOf(qs(q).get('off'), 0, 1e12), b = await raw(q, 1.9e6), cur = (await one('SELECT got FROM media WHERE id=?', m.id)).got; if (off !== cur) return json(s, 200, { got: cur, done: false }); if (!b.length || off + b.length > m.size) throw bad(400, 'Размер файла не сходится'); if (!off && !MT[m.type](b.length >= 16 ? b : Buffer.concat([b, Buffer.alloc(16)]))) throw bad(400, 'Содержимое файла не похоже на ' + m.type); const h = await fs.promises.open(mfile(m.id), off ? 'r+' : 'w'); try { await h.write(b, 0, b.length, off); } finally { await h.close(); } const got = off + b.length, done = got === m.size; await run('UPDATE media SET got=?, done=? WHERE id=?', got, done ? 1 : 0, m.id); json(s, 200, { got, done, ...(done ? mout(m) : {}) }); } finally { BUSY.delete(m.id); } });
U('DELETE', '/media/:id', async (q, s, u, p) => { const m = need(await one('SELECT id FROM media WHERE id=? AND uid=?', p.id, u.id), 'Файла нет'); await run('DELETE FROM models WHERE media=? AND uid=?', m.id, u.id); await run('DELETE FROM media WHERE id=?', m.id); fs.rmSync(mfile(m.id), { force: true }); json(s, 200, { ok: true }); });
G('GET', '/media/:id', async (q, s, x, p) => { if (!/^[0-9a-f]{32}$/.test(p.id)) throw bad(404, 'Файла нет'); const m = need(await one('SELECT m.* FROM media m JOIN users u ON u.id=m.uid AND u.blocked=0 WHERE m.id=? AND m.done>0', p.id), 'Файла нет'), r = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || ''); let a = 0, z = m.size - 1, code = 200; if (r && (r[1] || r[2])) { if (r[1]) { a = +r[1]; if (r[2]) z = Math.min(z, +r[2]); } else a = Math.max(0, m.size - +r[2]); if (a > z) { s.writeHead(416, { 'Content-Range': 'bytes */' + m.size }); return s.end(); } code = 206; }
  s.setHeader('Access-Control-Allow-Origin', '*'); s.writeHead(code, { 'Content-Type': m.type, 'Content-Length': z - a + 1, 'Accept-Ranges': 'bytes', ...(code === 206 ? { 'Content-Range': `bytes ${a}-${z}/${m.size}` } : {}), 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; media-src 'self'", 'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': 'public, max-age=604800' }); const f = fs.createReadStream(mfile(m.id), { start: a, end: z }); f.on('error', () => s.destroy()); s.on('close', () => f.destroy()); f.pipe(s); });

/* ---------- Weekend: единый аккаунт и модели для игры. Договор: weekend.md ----------
   Общих секретов нет: одноразовый код мы сами обмениваем по https у сервера игры и тем же запросом даём ему ключ на чтение моделей этого человека */
const WK_API = process.env.DOM_WK || 'https://api.weeekend.me/api/dom/exchange', TICKET = new Map();
/* кнопка «Войти через Weekend» появляется сама, когда на стороне игры включён обмен */
let wkS = { at: 0, on: false }; function wkOn() { if (Date.now() - wkS.at > 3e5) { wkS.at = Date.now(); fetch(WK_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"code":"proverka","token":"proverka"}', signal: AbortSignal.timeout(8000), redirect: 'manual' }).then(async r => { const j = await r.json().catch(() => null); wkS.on = r.status === 400 || (r.status < 500 && !!j && j.ok === false); }).catch(() => { wkS.on = false; }); } return wkS.on; }
const noPw = async id => !!(await one('SELECT 1 FROM wk WHERE uid=? AND np=1', id));
const wkIn = async (q, s, id, kind) => { const u = await one('SELECT * FROM users WHERE id=?', id); if (u.blocked) throw bad(403, 'Аккаунт заблокирован'); await ev(q, id, kind, u.login); json(s, 200, { token: await newSession(id), user: meOf(await daily(u)) }); };
/* ключ игры меняется при каждом входе, даже если связать не вышло: прежней связке он нужен новый */
const wkLink = async (u, t) => { await run('UPDATE wk SET th=?, at=? WHERE wid=?', t.th, t.at, t.wid); return tx(async () => { const o = await one('SELECT wid FROM wk WHERE uid=?', u.id), b = await one('SELECT w.uid, u.login FROM wk w JOIN users u ON u.id=w.uid WHERE w.wid=?', t.wid); if (b && b.uid !== u.id) throw bad(409, `Этот аккаунт Weekend уже связан с @${b.login}. Выйдите и войдите через Weekend.`); if (o && o.wid !== t.wid) throw bad(409, 'К аккаунту уже подключён другой Weekend. Сначала отключите его в настройках.'); await run('INSERT INTO wk(uid,wid,name,th,at) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name, th=excluded.th, at=excluded.at', u.id, t.wid, t.name, t.th, Date.now()); }); };
G('POST', '/wk/login', async (q, s) => {
  guard(ipOf(q), 'wk', 20, 6e5); const b = await body(q), me = await userOf(q), code = clip(b.code, 200), token = crypto.randomBytes(32).toString('base64url'); if (!/^[\w.~-]{8,200}$/.test(code)) throw bad(400, 'Вход через Weekend не завершён, попробуйте ещё раз');
  let x; try { const r = await fetch(WK_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, token }), signal: AbortSignal.timeout(10000), redirect: 'error' }); x = JSON.parse((await r.text()).slice(0, 2e4)); if (!r.ok) x = r.status < 500 ? { ok: false } : null; } catch { x = null; }
  if (!x) throw bad(502, 'Weekend сейчас не отвечает, попробуйте позже'); const wid = x.ok && x.user ? line(x.user.id, 64) : ''; if (!wid) throw bad(400, 'Код входа устарел, попробуйте ещё раз');
  const t = { wid, name: line(x.user.name, 60), th: sha(token), at: Date.now() }; if (me) { await wkLink(me, t); return json(s, 200, { ok: true, linked: true }); }
  const l = await one('SELECT uid FROM wk WHERE wid=?', wid); if (l) { await run('UPDATE wk SET th=?, name=?, at=? WHERE uid=?', t.th, t.name, t.at, l.uid); return wkIn(q, s, l.uid, 'auth:login'); }
  for (const [k, v] of TICKET) if (t.at - v.at > 9e5 || TICKET.size > 5000) TICKET.delete(k); const k = crypto.randomBytes(24).toString('base64url'); TICKET.set(k, t); json(s, 200, { ticket: k, name: t.name });
});
/* новый человек: либо создаёт аккаунт, либо вошёл в уже имеющийся и связывает его */
G('POST', '/wk/finish', async (q, s) => {
  const b = await body(q), me = await userOf(q), t = TICKET.get(String(b.ticket)); if (!t || Date.now() - t.at > 9e5) throw bad(400, 'Время вышло, войдите через Weekend ещё раз'); if (me) { await wkLink(me, t); TICKET.delete(b.ticket); return json(s, 200, { ok: true, linked: true }); }
  if (!b.agree) throw bad(400, 'Нужно согласие на хранение данных аккаунта'); guard(ipOf(q), 'reg', 10, 36e5); TICKET.delete(b.ticket); const h = await hashPw(crypto.randomBytes(24).toString('hex')), base = (t.name.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 16) || 'weekend').padEnd(3, '0');
  const id = await tx(async () => { if (await one('SELECT 1 FROM wk WHERE wid=?', t.wid)) throw bad(409, 'Аккаунт уже создан, войдите через Weekend ещё раз'); let login = base; for (let i = 0; TAKEN.includes(login) || await one('SELECT 1 FROM users WHERE login=?', login); i++) login = base + crypto.randomInt(10, i > 5 ? 1e7 : 9999);
    const n = Date.now(), rf = await one('SELECT id FROM users WHERE login=? AND blocked=0', loginOf(b.ref)), id = (await one('INSERT INTO users(at,login,email,name,salt,hash,ref,seen) VALUES(?,?,?,?,?,?,?,?) RETURNING id', n, login, '', t.name || login, h.salt, h.hash, rf ? rf.id : null, n)).id; await points(id, (await conf()).start, 'start', 'start'); await run('INSERT INTO wk(uid,wid,name,th,at,np) VALUES(?,?,?,?,?,1)', id, t.wid, t.name, t.th, n); return id; });
  await wkIn(q, s, id, 'auth:register');
});
U('DELETE', '/wk/link', async (q, s, u) => { if (await noPw(u.id)) throw bad(400, 'Сначала задайте пароль, иначе в аккаунт будет не войти'); await run('DELETE FROM wk WHERE uid=?', u.id); json(s, 200, { ok: true }); });

const WEB = process.env.DOM_WEB || 'https://api.ra-dar.club', MSEL = 'SELECT * FROM (SELECT m.id,uid,src,kind,name,sx,sy,sz,tris,bytes,media,at,lib,ride,seats,CASE WHEN cover IS NULL THEN 0 ELSE 1 END cov,e.far,e.fbytes,e.seat FROM models m LEFT JOIN mext e ON e.id=m.id) z', mdl = (m, uid) => ({ id: m.id, name: m.name, kind: m.kind, size: [m.sx, m.sy, m.sz], tris: m.tris, bytes: m.bytes, glb: `${WEB}/api/dom/media/${m.media}`, far: m.far ? `${WEB}/api/dom/media/${m.far}` : null, farBytes: m.fbytes || null, cover: m.cov ? `${WEB}/api/dom/models/${m.id}/cover?v=${m.at}` : null, at: m.at, own: m.uid === uid, lib: !!m.lib, ride: m.ride, seats: m.seats, seat: m.seat ? JSON.parse(m.seat) : null, ...(m.uid === uid ? { src: m.src } : {}) });
/* готовый набор лежит файлами на сайте, список обновляем раз в 10 минут; сайт не ответил, отдаём прежний */
const LIB = process.env.DOM_LIB || 'https://ra-dar.club/dom/models/index.json'; let lib0 = { at: 0, list: [], job: null };
const readLib = async () => { const r = await fetch(LIB, { signal: AbortSignal.timeout(8000) }); if (r.status === 404) return []; if (!r.ok) throw new Error('lib ' + r.status); const t = await r.text(); if (t.length > 2e6) throw new Error('lib большой'); const U2 = x => x ? new URL(x, LIB).href : null;
  return JSON.parse(t).list.slice(0, 2000).filter(m => m && m.id && m.glb && Array.isArray(m.size)).map(m => ({ id: 'lib:' + String(m.id).replace(/^lib:/, ''), name: line(m.name, 80), kind: m.kind, size: m.size.slice(0, 3).map(Number), tris: m.tris || 0, bytes: m.bytes || 0, glb: U2(m.glb), far: U2(m.far), farBytes: m.farBytes || null, cover: U2(m.cover), at: m.at || 0, own: false, lib: true, ride: m.ride || null, seats: m.seats || null, seat: m.seat || null, ...(m.group ? { group: line(m.group, 40) } : {}) })); };
const statics = async () => { if (Date.now() - lib0.at > 6e5) { lib0.at = Date.now(); lib0.job = readLib().then(l => { lib0.list = l; }).catch(e => { lib0.at = Date.now() - 54e4; console.error('dom: библиотека моделей', e.message); }); if (!lib0.list.length) await lib0.job; } return lib0.list; };
G('GET', '/models/lib', async (q, s) => { s.setHeader('Access-Control-Allow-Origin', '*'); json(s, 200, { list: (await all(MSEL + ' WHERE lib=1 ORDER BY kind, name')).map(m => mdl(m, -1)).concat(await statics()) }); });
G('GET', '/models/:id/cover', async (q, s, x, p) => { const m = need(await one('SELECT cover FROM models WHERE id=?', p.id), 'Модели нет'); s.setHeader('Access-Control-Allow-Origin', '*'); sendImg(s, m.cover, true); });
U('GET', '/models', async (q, s, u) => json(s, 200, { list: (await all(MSEL + ' WHERE uid=? ORDER BY at DESC', u.id)).map(m => mdl(m, u.id)) }));
/* адрес файла неизменен, новая версия получает новый. Прежняя версия живёт 30 дней, а стоящая на карте игры (pins) живёт, пока стоит; неприкреплённых хранится до 200 МБ на человека */
const FREE = 'NOT EXISTS(SELECT 1 FROM pins WHERE pins.media=media.id) AND NOT EXISTS(SELECT 1 FROM shapes WHERE shapes.media=media.id) AND NOT EXISTS(SELECT 1 FROM models WHERE models.media=media.id) AND NOT EXISTS(SELECT 1 FROM mext WHERE mext.far=media.id)';
async function retire(id, u) { await run('UPDATE media SET done=2, at=? WHERE id=?', Date.now(), id); let n = 0; for (const m of await all(`SELECT id,size FROM media WHERE uid=? AND done=2 AND ${FREE} ORDER BY at DESC`, u.id)) if ((n += m.size) > MUSER) { fs.rmSync(mfile(m.id), { force: true }); await run('DELETE FROM media WHERE id=?', m.id); } }
U('POST', '/models', async (q, s, u) => { const b = await body(q, 1.9e6), src = line(b.src, 80), f = need(await one("SELECT * FROM media WHERE id=? AND uid=? AND done=1 AND type='model/gltf-binary'", clip(b.media, 40), u.id), 'Сначала загрузите файл GLB'); if (!/^[\w:.-]{1,80}$/.test(src) || ![...KINDS, 'mesh'].includes(b.kind)) throw bad(400, 'Не указано, что это за модель'); if (f.size > 15e6) throw bad(413, 'Модель больше 15 МБ'); const far = b.far ? need(await one("SELECT id,size FROM media WHERE id=? AND uid=? AND done=1 AND type='model/gltf-binary' AND size<=1000000", clip(b.far, 40), u.id), 'Дальний вид не загружен или больше 1 МБ') : null, seat = Array.isArray(b.seat) && b.seat.length === 3 && b.seat.every(v => Number.isFinite(v) && Math.abs(v) < 1e6) ? JSON.stringify(b.seat) : null;
  const z = (Array.isArray(b.size) ? b.size : []).slice(0, 3).map(v => intOf(v, 1, 1e7)); if (z.length < 3) throw bad(400, 'Не указаны размеры модели'); const cov = image(b.cover), lib = b.lib && u.role === 'admin' ? 1 : 0, ride = ['street', 'quad', 'moto', 'boat', 'jetski'].includes(b.ride) ? b.ride : null, now = Date.now();
  const r = await tx(async () => { const o = await one('SELECT m.id,media,e.far FROM models m LEFT JOIN mext e ON e.id=m.id WHERE uid=? AND src=?', u.id, src); if (!o && u.role !== 'admin' && (await one('SELECT COUNT(*) n FROM models WHERE uid=?', u.id)).n >= 100) throw bad(413, 'Моделей уже 100, удалите ненужные'); const id = o ? o.id : 'm' + crypto.randomBytes(9).toString('hex'); await run('INSERT INTO models(id,uid,src,kind,name,sx,sy,sz,tris,bytes,media,at,lib,ride,seats,cover) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(uid,src) DO UPDATE SET kind=excluded.kind,name=excluded.name,sx=excluded.sx,sy=excluded.sy,sz=excluded.sz,tris=excluded.tris,bytes=excluded.bytes,media=excluded.media,at=excluded.at,lib=excluded.lib,ride=excluded.ride,seats=excluded.seats,cover=COALESCE(excluded.cover,models.cover)', id, u.id, src, b.kind, line(b.name, 80) || 'Модель', ...z, intOf(b.tris, 0, 1e9), f.size, f.id, now, lib, ride, ride ? intOf(b.seats, 1, 20, 1) : null, cov); await run('INSERT INTO mext(id,far,fbytes,seat) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET far=excluded.far, fbytes=excluded.fbytes, seat=excluded.seat', id, far && far.id, far && far.size, seat); return { id, old: o && o.media !== f.id ? o.media : null, ofar: o && o.far && o.far !== far?.id ? o.far : null }; });
  if (r.old) await retire(r.old, u); if (r.ofar) await retire(r.ofar, u); json(s, 200, mdl(await one(MSEL + ' WHERE id=?', r.id), u.id)); });
U('DELETE', '/models/:id', async (q, s, u, p) => { const m = need(await one('SELECT media,e.far FROM models m LEFT JOIN mext e ON e.id=m.id WHERE m.id=? AND uid=?', p.id, u.id), 'Модели нет'); await run('DELETE FROM models WHERE id=?', p.id); await run('DELETE FROM mext WHERE id=?', p.id); if (m.far) await retire(m.far, u); await retire(m.media, u); json(s, 200, { ok: true }); });
/* чтение для сервера игры: ключ связи, не вход в аккаунт */
const wkOf = async q => { const t = tokOf(q), r = t ? await one('SELECT w.uid FROM wk w JOIN users u ON u.id=w.uid AND u.blocked=0 WHERE w.th=?', sha(t)) : null; if (!r) throw bad(401, 'Связь с платформой отключена'); guard(r.uid, 'wkr', 300); return r.uid; };
G('GET', '/wk/models', async (q, s) => { const id = await wkOf(q); json(s, 200, { list: (await all(MSEL + ' WHERE uid=? OR lib=1 ORDER BY CASE WHEN uid=? THEN 0 ELSE 1 END, at DESC LIMIT 1000', id, id)).map(m => mdl(m, id)).concat(await statics()) }); });
/* игра сообщает, какой файл стоит у объекта на карте: {obj, glb} поставлен, {obj, glb:null} убран */
G('POST', '/wk/pins', async (q, s) => { const id = await wkOf(q), b = await body(q), obj = line(b.obj, 80); if (!obj) throw bad(400, 'Нет номера объекта'); if (!b.glb) { await run('DELETE FROM pins WHERE uid=? AND obj=?', id, obj); return json(s, 200, { ok: true }); } const f = need(await one("SELECT id FROM media WHERE id=? AND done>0 AND type='model/gltf-binary'", clip(b.glb, 300).split('/').pop()), 'Файла модели нет'); if ((await one('SELECT COUNT(*) n FROM pins WHERE uid=?', id)).n >= 5000) throw bad(413, 'Слишком много объектов'); await run('INSERT INTO pins(uid,obj,media) VALUES(?,?,?) ON CONFLICT(uid,obj) DO UPDATE SET media=excluded.media', id, obj, f.id); json(s, 200, { ok: true }); });
G('GET', '/wk/places', async (q, s) => { const id = await wkOf(q), L = []; let n = 0; for (const d of await all("SELECT id,name,at,size,data FROM docs WHERE uid=? AND kind='place' ORDER BY at DESC LIMIT 200", id)) { if ((n += d.size) > 2e6) break; L.push({ id: d.id, name: d.name, at: d.at, data: JSON.parse(await gunzip(d.data)) }); } json(s, 200, { list: L }); });

/* ---------- админка ---------- */
const D = '/api/dom/admin', backupAt = () => { for (const f of [path.join(DB.dir, 'pg.backup'), path.join(DB.dir, 'backup')]) try { return DB.kind === 'postgres' ? fs.statSync(path.join(DB.dir, 'pg.backup')).mtimeMs : Math.max(...fs.readdirSync(path.join(DB.dir, 'backup')).map(x => fs.statSync(path.join(DB.dir, 'backup', x)).mtimeMs)) || null; } catch { return null; } };
U('POST', '/admin/claim', async (q, s, u) => { guard(ipOf(q), 'claim', 5, 36e5); const b = await body(q); if ((await kv('claimed')) || !/^[0-9a-f]{64}$/.test(SETUP) || !crypto.timingSafeEqual(Buffer.from(sha(line(b.code, 80))), Buffer.from(SETUP))) throw bad(403, 'Код не подходит или уже использован'); (await tx(async () => { (await run("UPDATE users SET role='admin' WHERE id=?", u.id)); (await kvSet('claimed', { uid: u.id, at: Date.now() })); })); json(s, 200, meOf((await one('SELECT * FROM users WHERE id=?', u.id)))); });
A('GET', D + '/summary', async (q, s) => {
  const n = Date.now(), d = new Date(n + 4 * 36e5); d.setUTCHours(0, 0, 0, 0); const t0 = +d - 4 * 36e5, c = async (sql, ...a) => (await one(sql, ...a)).n, days = [];
  for (let i = 29; i >= 0; i--) { const a = t0 - i * DAY, z = a + DAY; days.push({ at: a, visitors: (await c('SELECT COUNT(DISTINCT vid) n FROM t_hits WHERE at>=? AND at<?', a, z)), users: (await c('SELECT COUNT(*) n FROM users WHERE at>=? AND at<?', a, z)), works: (await c('SELECT COUNT(*) n FROM works WHERE at>=? AND at<?', a, z)) }); }
  json(s, 200, { online: (await c('SELECT COUNT(DISTINCT vid) n FROM t_hits WHERE last>=?', n - 3e5)), visitorsToday: days[29].visitors, visitors: (await c('SELECT COUNT(DISTINCT vid) n FROM t_hits')), users: (await c('SELECT COUNT(*) n FROM users')), usersToday: days[29].users, active7: (await c('SELECT COUNT(*) n FROM users WHERE seen>=?', n - 7 * DAY)), projects: (await c('SELECT COUNT(*) n FROM projects WHERE del=0')), works: (await c("SELECT COUNT(*) n FROM works WHERE st='on'")), takes: (await c('SELECT COUNT(*) n FROM takes')), points: (await one('SELECT COALESCE(SUM(balance),0) n FROM users')).n, inbox: (await c('SELECT COUNT(*) n FROM inbox WHERE done=0')), leads: (await c("SELECT COUNT(*) n FROM leads WHERE st='new'")), base: DB.kind, backup: backupAt(), days,
    kinds: (await Promise.all(KINDS.map(async k => ({ k, projects: (await c('SELECT COUNT(*) n FROM projects WHERE del=0 AND kind=?', k)), works: (await c("SELECT COUNT(*) n FROM works WHERE st='on' AND kind=?", k)) })))), ledger: (await all('SELECT kind, COUNT(*) c, SUM(n) n FROM ledger GROUP BY kind ORDER BY ABS(SUM(n)) DESC')), conf: (await conf()) });
});
A('GET', D + '/users', async (q, s) => { const f = line(qs(q).get('q'), 60).toLowerCase(); let L = (await all(`SELECT u.id,u.at,u.login,u.name,u.email,u.role,u.seen,u.blocked,u.balance,r.login refl,(SELECT COUNT(*) FROM projects p WHERE p.uid=u.id AND p.del=0) projects,(SELECT COUNT(*) FROM works w WHERE w.uid=u.id AND w.st='on') works,(SELECT COUNT(*) FROM users z WHERE z.ref=u.id) invited FROM users u LEFT JOIN users r ON r.id=u.ref ORDER BY u.id DESC LIMIT 5000`)); if (f) L = L.filter(u => (u.login + ' ' + u.name + ' ' + u.email).toLowerCase().includes(f)); json(s, 200, { total: L.length, list: L.slice(0, 200) }); });
/* человек целиком: откуда пришёл, что делал, с кем связан */
A('GET', D + '/users/:id', async (q, s, a, p) => {
  const id = intOf(p.id, 0, 1e12), u = (await one('SELECT u.*, r.login refl FROM users u LEFT JOIN users r ON r.id=u.ref WHERE u.id=?', id)); if (!u) throw bad(404, 'Человека нет'); const first = (await one('SELECT at,path,rhost,ch,src,camp,dev,os,br,tz FROM t_hits WHERE uid=? ORDER BY at LIMIT 1', id));
  json(s, 200, { ...meOf(u), blocked: u.blocked, seen: u.seen, ref: u.refl, first: first || null, visits: (await one('SELECT COUNT(DISTINCT sid) n, COALESCE(SUM(dur),0) t FROM t_hits WHERE uid=?', id)), devices: (await all('SELECT dev,os,br,COUNT(DISTINCT sid) n FROM t_hits WHERE uid=? GROUP BY dev,os,br ORDER BY n DESC LIMIT 6', id)),
    trail: [...(await all("SELECT at,'pv' t,path name,title val,dur FROM t_hits WHERE uid=? ORDER BY id DESC LIMIT 150", id)), ...(await all("SELECT at,'ev' t,name,val,0 dur FROM t_ev WHERE uid=? ORDER BY id DESC LIMIT 150", id))].sort((x, y) => y.at - x.at).slice(0, 200),
    projects: (await all('SELECT id,name,kind,at,size FROM projects WHERE uid=? AND del=0 ORDER BY at DESC LIMIT 100', id)), works: (await Promise.all((await all(WSQL + ' WHERE w.uid=? ORDER BY w.id DESC', id)).map(async w => (await workOf(w, a))))), log: (await all('SELECT at,kind,ref,n FROM ledger WHERE uid=? ORDER BY id DESC LIMIT 100', id)),
    links: { invited: (await all('SELECT login,at FROM users WHERE ref=? ORDER BY id DESC LIMIT 100', id)), took: (await all('SELECT w.id,w.title,u.login,t.at,t.price FROM takes t JOIN works w ON w.id=t.wid JOIN users u ON u.id=w.uid WHERE t.uid=? ORDER BY t.at DESC LIMIT 100', id)), takenBy: (await all('SELECT w.id,w.title,u.login,t.at,t.price FROM takes t JOIN works w ON w.id=t.wid JOIN users u ON u.id=t.uid WHERE w.uid=? ORDER BY t.at DESC LIMIT 100', id)), follows: (await all('SELECT u.login,f.at FROM follows f JOIN users u ON u.id=f.target WHERE f.uid=?', id)), followers: (await all('SELECT u.login,f.at FROM follows f JOIN users u ON u.id=f.uid WHERE f.target=?', id)) } });
});
A('PATCH', D + '/users/:id', async (q, s, a, p) => { const b = await body(q), id = intOf(p.id, 0, 1e12), u = (await one('SELECT * FROM users WHERE id=?', id)); if (!u) throw bad(404, 'Человека нет'); if (id === a.id && (b.blocked || b.role)) throw bad(400, 'Себя заблокировать или разжаловать нельзя');
  (await tx(async () => { if (b.blocked != null) { (await run('UPDATE users SET blocked=? WHERE id=?', b.blocked ? 1 : 0, id)); if (b.blocked) (await run('DELETE FROM sessions WHERE uid=?', id)); } if (['user', 'admin'].includes(b.role)) (await run('UPDATE users SET role=? WHERE id=?', b.role, id)); if (b.points) (await points(id, intOf(b.points, -1e5, 1e5), 'gift', uniq('gift'))); })); json(s, 200, { ok: true }); });
A('POST', D + '/users/:id/reset', async (q, s, a, p) => { const id = intOf(p.id, 0, 1e12), u = (await one('SELECT login FROM users WHERE id=?', id)); if (!u) throw bad(404, 'Человека нет'); const pw = crypto.randomBytes(8).toString('base64url').replace(/[-_]/g, 'x'), h = await hashPw(pw); (await tx(async () => { (await run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, id)); (await run('DELETE FROM sessions WHERE uid=?', id)); (await run("UPDATE inbox SET done=1 WHERE uid=? AND kind='access'", id)); })); json(s, 200, { login: u.login, password: pw }); });
A('GET', D + '/works', async (q, s, a) => json(s, 200, { list: (await Promise.all((await all(WSQL + ' ORDER BY w.id DESC LIMIT 500')).map(async w => (await workOf(w, a))))) }));
A('PATCH', D + '/works/:id', async (q, s, a, p) => { const b = await body(q), id = intOf(p.id, 0, 1e12); if (!(await one('SELECT 1 FROM works WHERE id=?', id))) throw bad(404, 'Работы нет'); if (b.official != null) (await run('UPDATE works SET official=? WHERE id=?', b.official ? 1 : 0, id)); if (['on', 'hidden'].includes(b.st)) (await run('UPDATE works SET st=? WHERE id=?', b.st, id)); if (b.boostDays) (await run('UPDATE works SET boost=MAX(boost,?)+? WHERE id=?', Date.now(), intOf(b.boostDays, 1, 60) * DAY, id)); json(s, 200, { ok: true }); });
A('GET', D + '/inbox', async (q, s) => json(s, 200, { list: (await all('SELECT i.*, u.login, w.title FROM inbox i LEFT JOIN users u ON u.id=i.uid LEFT JOIN works w ON w.id=i.wid ORDER BY i.done, i.id DESC LIMIT 200')) }));
A('POST', D + '/inbox/:id/done', async (q, s, a, p) => { (await run('UPDATE inbox SET done=1 WHERE id=?', +p.id)); json(s, 200, { ok: true }); });
A('PUT', D + '/conf', async (q, s) => { const b = await body(q), c = (await conf()); for (const k of Object.keys(CONF)) if (b[k] != null) c[k] = intOf(b[k], k === 'free' || k === 'boostDays' ? 1 : 0, 1e5, c[k]); (await kvSet('conf', c)); json(s, 200, c); });
/* взаимосвязи: кто кого привёл, кто чьи работы берёт */
A('GET', D + '/links', async (q, s) => { const L = [...(await all("SELECT r.login a,u.login b,'invite' k,1 n FROM users u JOIN users r ON r.id=u.ref LIMIT 1000")), ...(await all("SELECT u.login a,o.login b,'take' k,COUNT(*) n FROM takes t JOIN works w ON w.id=t.wid JOIN users u ON u.id=t.uid JOIN users o ON o.id=w.uid GROUP BY u.id,o.id LIMIT 1000")), ...(await all("SELECT u.login a,o.login b,'follow' k,1 n FROM follows f JOIN users u ON u.id=f.uid JOIN users o ON o.id=f.target LIMIT 1000"))]; json(s, 200, { links: L, sources: (await all("SELECT COALESCE(NULLIF(h.src,''),NULLIF(h.rhost,''),h.ch) k, COUNT(*) users, SUM(CASE WHEN EXISTS(SELECT 1 FROM projects p WHERE p.uid=h.uid AND p.del=0) THEN 1 ELSE 0 END) saved, SUM(CASE WHEN EXISTS(SELECT 1 FROM works w WHERE w.uid=h.uid) THEN 1 ELSE 0 END) published FROM t_hits h WHERE h.uid IS NOT NULL AND h.id=(SELECT MIN(id) FROM t_hits z WHERE z.uid=h.uid) GROUP BY k ORDER BY users DESC")) }); });

/* ---------- сервер ---------- */
async function handle(req, res) {
  const o = req.headers.origin || ''; res.setHeader('Vary', 'Origin'); if (ORIGINS.includes(o) || (process.env.DOM_DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o))) res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Content-Encoding,Authorization,X-Dom-Vid,X-Dom-Sid'); res.setHeader('Access-Control-Max-Age', '7200');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  try {
    const pth = new URL(req.url, 'http://x').pathname; guard(ipOf(req), 'any', 3000, 6e5);
    for (const r of R) { if (r.m !== req.method) continue; const m = pth.match(r.re); if (!m) continue; let u = null; if (r.user || r.admin) { u = (await userOf(req)); if (!u) throw bad(401, 'Нужно войти в аккаунт'); if (r.admin && u.role !== 'admin') throw bad(403, 'Это раздел администратора'); } return await r.fn(req, res, u, m.groups || {}); }
    throw bad(404, 'Такого адреса нет');
  } catch (e) { /* сначала дочитываем запрос, потом отвечаем: иначе мост рвёт соединение и человек видит «нет связи» вместо причины */
    if (!req.complete) await new Promise(ok => { const t = setTimeout(ok, 5000), f = () => { clearTimeout(t); ok(); }; req.once('end', f); req.once('close', f); req.resume(); });
    if (!e.http) console.error('dom', req.method, req.url.split('?')[0], e); if (!res.headersSent) json(res, e.http || 500, { error: e.http ? e.message : 'Ошибка сервера', ...(e.x || {}) }); else res.end(); req.resume(); }
}
(async () => {
  const stats = require('./dom-stats'); await DB.open(DB_PATH, SCHEMA + stats.SCHEMA); await stats({ DB, one, rows: all, run, route, A, json, body, clip, limited, ipOf, uidOfToken });
  DB.backup().catch(e => console.error('dom: копия базы', e.message));
  const srv = http.createServer(handle); srv.requestTimeout = 120000;
  srv.listen(+process.env.DOM_PORT || 0, '127.0.0.1', () => { const port = srv.address().port; if (process.send) process.send({ port }); else console.log(`Дом API: http://127.0.0.1:${port}  база: ${DB.kind}`); });
})().catch(e => { console.error('dom: не запустился:', e.message); process.exit(1); });
process.on('unhandledRejection', e => console.error('dom: необработано', e));
if (process.send) process.on('disconnect', () => process.exit(0));
