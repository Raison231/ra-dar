/* Онлайн-мир платформы «Дом»: комнаты, игроки, общая стройка, сохранение. Отдельный процесс, его запускает dom-link.js при первом входе
   и он сам выключается, когда никого нет. База своя (dom/net/net.db). Аккаунт проверяет dom-server по /api/dom/me.
   Договор обмена: /mnt/project-files/update-2027/online.md. Поток вниз: строки JSON (POST /live), вверх: короткие POST /in. */
'use strict';
const http = require('node:http'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');
const gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);
const FILE = process.env.DOM_NET_DB || path.join(__dirname, 'net.db'), DIR = path.dirname(FILE), ORIGINS = (process.env.DOM_ORIGINS || 'https://ra-dar.club,https://www.ra-dar.club').split(',').map(s => s.trim());
let domPort = +process.env.DOM_PORT_ACC || 0;
const LIM = { players: 30, total: +process.env.DOM_NET_MAX || 150, objs: 5000, obj: 8192, vox: 16384, cells: 9, cellsN: 36, world: 6e6, loaded: 24e6, asset: 1.5e6, assets: 60e6, worlds: 10, meta: 20000, idle: +process.env.DOM_NET_IDLE || 6e5 };
try { fs.writeFileSync('/proc/self/oom_score_adj', '900'); } catch {} // если памяти не хватит, первым уйдёт этот процесс, а не РаДар

/* ---------- база ---------- */
fs.mkdirSync(DIR, { recursive: true }); const db = new DatabaseSync(FILE);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000; PRAGMA cache_size=-4000;
CREATE TABLE IF NOT EXISTS worlds(id TEXT PRIMARY KEY, uid TEXT, login TEXT, uname TEXT, name TEXT, meta TEXT, access TEXT, jn TEXT, edit TEXT, key TEXT, at INTEGER, upd INTEGER, cover BLOB, cv INTEGER DEFAULT 0, del INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS worlds_u ON worlds(uid);
CREATE TABLE IF NOT EXISTS objs(w TEXT, id TEXT, data TEXT, PRIMARY KEY(w,id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS assets(w TEXT, h TEXT, data BLOB, size INTEGER, at INTEGER, PRIMARY KEY(w,h));
CREATE TABLE IF NOT EXISTS members(w TEXT, uid TEXT, name TEXT, role TEXT, at INTEGER, PRIMARY KEY(w,uid));
CREATE INDEX IF NOT EXISTS members_u ON members(uid, at);
CREATE TABLE IF NOT EXISTS vers(w TEXT, at INTEGER, n INTEGER, data BLOB, PRIMARY KEY(w,at));`);
if (!db.prepare('PRAGMA table_xinfo(worlds)').all().some(c => c.name === 'pl')) db.exec("ALTER TABLE worlds ADD COLUMN pl TEXT GENERATED ALWAYS AS (json_extract(meta,'$.place')) VIRTUAL");
if (!db.prepare('PRAGMA table_xinfo(worlds)').all().some(c => c.name === 'md')) db.exec("ALTER TABLE worlds ADD COLUMN md TEXT GENERATED ALWAYS AS (json_extract(meta,'$.mods')) VIRTUAL");
for (const [c, t] of [['code', 'TEXT'], ['about', "TEXT DEFAULT ''"], ['mx', 'INTEGER DEFAULT 16'], ['cfg', 'TEXT']]) if (!db.prepare('PRAGMA table_info(worlds)').all().some(x => x.name === c)) { db.exec(`ALTER TABLE worlds ADD COLUMN ${c} ${t}`); if (c === 'cfg') db.exec('UPDATE worlds SET mx=30 WHERE mx=16'); }
/* cfg: свои роли, моды, приветствие, перерыв */
/* saves: где человек остановился в мире и его вещи; строка '#chat' это переписка мира. hist: история мира */
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS worlds_c ON worlds(code);
CREATE TABLE IF NOT EXISTS saves(w TEXT, uid TEXT, at INTEGER, played INTEGER DEFAULT 0, hid INTEGER DEFAULT 0, data TEXT, PRIMARY KEY(w,uid)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS hist(id INTEGER PRIMARY KEY, w TEXT, at INTEGER, uid TEXT, name TEXT, k TEXT, t TEXT, n INTEGER DEFAULT 1);
CREATE INDEX IF NOT EXISTS hist_w ON hist(w, id);`);
const ST = new Map(), st = q => { let s = ST.get(q); if (!s) ST.set(q, s = db.prepare(q)); return s; }, one = (q, ...a) => st(q).get(...a), all = (q, ...a) => st(q).all(...a), run = (q, ...a) => st(q).run(...a);
const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

/* ---------- мелочи ---------- */
const bad = (code, msg) => Object.assign(new Error(msg), { http: code });
const rnd = n => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, 'x'), sha = s => crypto.createHash('sha256').update(s).digest('hex');
const line = (s, n) => String(s == null ? '' : s).slice(0, n * 4).toWellFormed().replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>"'`]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, n);
const CC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', newCode = () => { for (;;) { let c = ''; for (let i = 0; i < 6; i++) c += CC[crypto.randomInt(CC.length)]; if (!one('SELECT 1 FROM worlds WHERE code=?', c)) return c; } };
for (const w of all('SELECT id FROM worlds WHERE code IS NULL')) run('UPDATE worlds SET code=? WHERE id=?', newCode(), w.id);
const SWAP = { '<': '‹', '>': '›', '"': '″', "'": '’', '`': '’' }, BADK = new Set(['__proto__', 'constructor', 'prototype']);
/* чужие строки попадут на экран другим людям: те же замены, что в проектах платформы */
const clean = (v, d = 0) => { if (d > 40) throw bad(400, 'Слишком сложный объект'); if (typeof v === 'string') return v.toWellFormed().replace(/[<>"'`]/g, c => SWAP[c]); if (typeof v === 'number') return Number.isFinite(v) ? v : 0; if (v === null || typeof v === 'boolean') return v; if (Array.isArray(v)) return v.map(x => clean(x, d + 1)); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) if (!BADK.has(k)) o[k.replace(/[<>"'`]/g, '')] = clean(v[k], d + 1); return o; } return null; };
const isO = x => !!x && typeof x === 'object' && !Array.isArray(x), len = x => Buffer.byteLength(JSON.stringify(x)), ID = /^[\w:.,-]{1,48}$/, okId = x => typeof x === 'string' && ID.test(x) && !BADK.has(x);
const num = x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e7, vec = (v, n) => Array.isArray(v) && v.length === n && v.every(num);
const B = new Map(), limited = (k, max, win) => { const now = Date.now(); let b = B.get(k); if (!b || now > b.t) B.set(k, b = { t: now + win, n: 0 }); return ++b.n > max; };
const guard = (k, max, win = 6e5) => { if (limited(k, max, win)) throw bad(429, 'Слишком часто. Попробуйте чуть позже.'); };
const ipOf = q => String(q.headers['x-forwarded-for'] || q.socket.remoteAddress || '').split(',').pop().trim();

/* ---------- кто пришёл ---------- */
const WHO = new Map();
async function whoOf(tok) {
  if (!tok || typeof tok !== 'string' || tok.length > 200) return null; const k = sha(tok), c = WHO.get(k); if (c && Date.now() - c.at < 3e5) return c.u;
  if (!domPort) throw bad(503, 'Сервер платформы запускается'); let r;
  try { r = await fetch(`http://127.0.0.1:${domPort}/api/dom/me`, { headers: { Authorization: 'Bearer ' + tok }, signal: AbortSignal.timeout(8000) }); } catch { throw bad(503, 'Сервер аккаунтов не ответил'); }
  if (r.status !== 200 && r.status !== 401) throw bad(503, 'Сервер аккаунтов не ответил');
  const j = r.status === 200 ? await r.json() : null, u = j ? { uid: 'u' + j.id, login: j.login, name: line(j.name || j.login, 40), boss: j.role === 'admin' } : null;
  if (WHO.size > 2000) WHO.clear(); WHO.set(k, { at: Date.now(), u }); return u;
}
const guestOf = (gt, name) => typeof gt === 'string' && /^[\w-]{20,80}$/.test(gt) ? { uid: 'g' + sha(gt).slice(0, 14), login: '', name: line(name, 24) || 'Гость', guest: true } : null;
const tokOf = q => { const h = q.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7) : ''; };

/* ---------- права ---------- */
const RANK = { guest: 1, builder: 2, helper: 3, owner: 4 }, CAN = ['build', 'edit', 'dig', 'meta', 'kick', 'invite'], HAS = { guest: [], builder: ['build', 'dig'], helper: CAN, owner: CAN };
const cfg = w => { if (!w.cfgo) { let c = {}; try { c = JSON.parse(w.cfg || '{}'); } catch {} Object.defineProperty(w, 'cfgo', { value: c, writable: true, configurable: true }); } return w.cfgo; }, own1 = (w, r) => cfg(w).roles?.find(x => x.id === r);
const rk = (w, r) => { if (RANK[r]) return RANK[r]; const q = own1(w, r); return !q ? 0 : ['build', 'dig', 'edit'].some(x => q.can.includes(x)) ? 2 : 1; }, can = (w, r, k) => (HAS[r] || own1(w, r)?.can || []).includes(k), rank = p => rk(p.R.w, p.role), may = (p, k) => can(p.R.w, p.role, k), look = (w, r) => { const q = own1(w, r); return q ? { rn: q.n, rc: q.c } : {}; };
const roles = L => { const seen = new Set(Object.keys(RANK)); return (Array.isArray(L) ? L : []).slice(0, 12).filter(isO).map(r => ({ id: typeof r.id === 'string' && /^r[\w-]{1,12}$/.test(r.id) ? r.id : 'r' + rnd(5), n: line(r.n, 24) || 'Роль', c: /^#[0-9a-f]{6}$/i.test(r.c) ? r.c : '#7A6A53', can: CAN.filter(k => Array.isArray(r.can) && r.can.includes(k)) })).filter(r => !seen.has(r.id) && seen.add(r.id)); };
const worldOf = id => okId(id) ? one('SELECT id,uid,login,uname,name,meta,access,jn,edit,key,at,upd,cv,del,code,about,mx,cfg FROM worlds WHERE id=? AND del=0', id) : null;
function roleIn(w, u, key) {
  if (!u) return ''; if (w.uid === u.uid || u.boss) return 'owner'; const m = one('SELECT role FROM members WHERE w=? AND uid=?', w.id, u.uid); if (m?.role === 'ban') return '';
  if (m && rk(w, m.role)) return m.role; if (w.access === 'private' && !m && !(typeof key === 'string' && key.length === w.key.length && crypto.timingSafeEqual(Buffer.from(sha(key)), Buffer.from(sha(w.key))))) return '';
  return u.guest && w.access === 'open' ? 'guest' : rk(w, w.jn) ? w.jn : 'guest';
}
/* районы: участок 64×64 м это объект c:i,j, хозяин в полях own, ownName, with (их пишет только сервер). Те же правила у клиента: engine/net/zones.js */
const OWN = ['own', 'ownName', 'with', 'sq', 'zf'], fl = x => Math.floor(x / 64), fin = x => typeof x === 'number' && Number.isFinite(x);
/* форма района: поле zf, 256 знаков 0-f, сетка 32×32 клетки по 2 м; нет поля: занят весь участок */
const ZF = /^[0-9a-f]{256}$/, bit = (f, u, v) => parseInt(f[v * 8 + (u >> 2)], 16) >> 3 - (u & 3) & 1, isF = f => typeof f === 'string' && ZF.test(f) && /[^0]/.test(f), areaOf = o => isF(o?.zf) ? [...o.zf].reduce((a, c) => a + [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4][parseInt(c, 16)], 0) : 1024;
const hit = (o, i, j, x0, z0, x1, z1, x, z, r) => { const f = o?.zf; if (!isF(f)) return true; const c = (q, a) => Math.max(0, Math.min(31, Math.floor((q - a * 64) / 2))); for (let v = c(z0, j); v <= c(z1, j); v++) for (let u = c(x0, i); u <= c(x1, i); u++) { if (!bit(f, u, v)) continue; if (x == null) return true; const a = i * 64 + u * 2, b = j * 64 + v * 2, dx = x - Math.max(a, Math.min(a + 2, x)), dz = z - Math.max(b, Math.min(b + 2, z)); if (dx * dx + dz * dz <= r * r) return true; } return false; };
function cellsOf(id, o, at, f) {
  const S = new Set(), ring = (x, z, r) => { r = Math.min(Math.max(0, r), 400); for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) { const c = i + ',' + j; if (!S.has(c) && (!at || hit(at(c), i, j, x - r, z - r, x + r, z + r, x, z, r))) S.add(c); } }; let m = /^[vd]:(-?\d+),(-?\d+),(-?\d+)$/.exec(id); if (m) { const a = +m[1], b = +m[3], i = Math.floor(a / 8), j = Math.floor(b / 8), c = i + ',' + j; const K = f && Object.keys(f).filter(k => /^\d{1,3}$/.test(k)), q = at?.(c); if (!at || (K?.length ? K.some(k => hit(q, i, j, a * 8 + (k & 7), b * 8 + (k >> 3 & 7), a * 8 + (k & 7) + .9, b * 8 + (k >> 3 & 7) + .9)) : hit(q, i, j, a * 8, b * 8, a * 8 + 7.9, b * 8 + 7.9))) S.add(c); return S; } m = /^c:(-?\d+),(-?\d+)$/.exec(id); if (m) return S.add(+m[1] + ',' + +m[2]); if (!o) return S;
  if (Array.isArray(o.pts)) for (const q of o.pts.slice(0, 400)) { if (Array.isArray(q) && fin(q[0]) && fin(q[1])) ring(q[0], q[1], (fin(o.w) ? o.w : 0) / 2); } else if (Array.isArray(o.p) && fin(o.p[0]) && fin(o.p[2])) ring(o.p[0], o.p[2], fin(o.R) ? o.R : fin(o.w) && fin(o.l) ? Math.max(o.w, o.l) / 2 : Array.isArray(o.size) && fin(o.size[0]) && fin(o.size[2]) ? Math.max(o.size[0], o.size[2]) / 2 * (fin(o.s) ? o.s : 1) : 0); return S;
}
/* что правка меняет в куске v:, проверяются только эти клетки */
const diff = (id, k, d, cur) => { if (!id.startsWith('v:') || !isO(d)) return null; const r = {}; for (const x of Object.keys(k === 'put' ? { ...cur, ...d } : d)) { const m = /^s?(\d{1,3})$/.exec(x); if (m && (d[x] ?? null) !== (cur?.[x] ?? null)) r[m[1]] = 1; } return r; };
const cellAt = R => c => R.objs.get('c:' + c);
/* -1 задевает чужой район, 1 целиком в своём, 0 ничья земля */
const landOf = (R, p, S) => { let all = S.size > 0; for (const c of S) { const q = R.objs.get('c:' + c); if (q?.own && q.own !== p.uid && !q.with?.includes(p.uid)) return -1; if (q?.own !== p.uid) all = false; } return all ? 1 : 0; };
const top = p => rank(p) >= 3 || may(p, 'edit'), canEdit = (R, p, o, f) => { if (top(p)) return true; if (rank(p) < 2) return false; const z = landOf(R, p, cellsOf(o.id, o, cellAt(R), f)); return z >= 0 && (z > 0 || o.by === p.uid || (R.w.edit === 'all' && !o.lock)); };
const whose = (R, p, id, o, f) => { for (const c of cellsOf(id, o, cellAt(R), f)) { const q = R.objs.get('c:' + c); if (q?.own && q.own !== p.uid && !q.with?.includes(p.uid)) return q.ownName || 'другого игрока'; } return ''; };

/* ---------- комнаты ---------- */
const ROOMS = new Map(), SID = new Map(); let lastUse = Date.now(), closing = false, resting = false;
const online = id => { const R = ROOMS.get(id); return R ? [...R.P.values()].filter(p => !p.gone && !ghost(p)).length : 0; }, ghost = p => p.hide === 'ghost';
const COL = ['#E4572E', '#2E86AB', '#3FA34D', '#F2A541', '#8E5DB8', '#D6457B', '#1FA39A', '#7A6A53', '#5B6EE1', '#B0413E', '#4F9D69', '#C98B2B', '#6C4AB6', '#008891', '#A23E48', '#5C7F2B', '#D98324', '#3D5A80', '#98C1D9', '#EE6C4D', '#6A994E', '#BC4749', '#9D4EDD', '#00A6A6', '#F06595', '#748CAB', '#B08968', '#52796F', '#E0A458', '#845EC2'];
function roomOf(w) {
  let R = ROOMS.get(w.id); if (R) return R; let size = 0; const objs = new Map();
  for (const r of st('SELECT id,data FROM objs WHERE w=?').iterate(w.id)) { const o = JSON.parse(r.data); delete o.held; objs.set(r.id, o); size += r.data.length; }
  let sum = size; for (const x of ROOMS.values()) sum += x.size; if (sum > LIM.loaded && ROOMS.size) throw bad(503, 'Сейчас открыто слишком много миров. Попробуйте через несколько минут.');
  R = { id: w.id, w, meta: JSON.parse(w.meta || '{}'), objs, size, P: new Map(), n: Date.now(), ops: [], dirty: new Set(), dmeta: false, rides: new Map(), holds: new Map(), chat: JSON.parse(one("SELECT data FROM saves WHERE w=? AND uid='#chat'", w.id)?.data || '[]'), dchat: false, ev: [], mv: {}, rv: {}, opq: [], chg: 0, ver: one('SELECT MAX(at) a FROM vers WHERE w=?', w.id).a || 0, free: 0, as: one('SELECT COALESCE(SUM(size),0) n FROM assets WHERE w=?', w.id).n };
  ROOMS.set(w.id, R); return R;
}
const shown = p => p.hide === 'rank' ? 'builder' : p.role, ghosts = R => [...R.P.values()].filter(x => !x.gone && !ghost(x));
const priv = p => ({ role: p.role, hide: p.hide || '', can: HAS[p.role] || own1(p.R.w, p.role)?.can || [], ...look(p.R.w, p.role) });
const pub = p => ({ id: p.id, uid: p.uid, name: p.name, login: p.hide ? '' : p.login, color: p.color, role: shown(p), ...look(p.R.w, shown(p)), ...(p.dir ? { dir: 1 } : {}), guest: !!p.guest, away: !!p.away, s: p.s, doing: p.doing });
/* набор модов живёт в meta.mods: { имя: 0 | 1 | 2 } */
const modsOk = m => m === null || (isO(m) && Object.keys(m).length <= 64 && Object.keys(m).every(k => /^[a-z0-9*]{1,16}$/.test(k) && [0, 1, 2].includes(m[k])));
const modsOf = w => { const R = ROOMS.get(w.id); if (R) return R.meta.mods ?? null; try { return 'md' in w ? JSON.parse(w.md || 'null') : JSON.parse(w.meta || '{}').mods ?? null; } catch { return null; } };
const wpub = (w, p) => ({ id: w.id, name: w.name, roles: cfg(w).roles || [], mods: modsOf(w), motd: cfg(w).motd || '', closed: cfg(w).closed ? 1 : 0, owner: { ...(p && rank(p) >= 3 ? { uid: w.uid } : {}), login: w.login, name: w.uname }, access: w.access, join: w.jn, edit: w.edit, at: w.at, upd: w.upd, cover: w.cv ? `/api/dom/net/cover/${w.id}?v=${w.cv}` : '', about: w.about || '', max: w.mx || LIM.players, ...(p && may(p, 'invite') ? { key: w.key, code: w.code } : {}) });
const seatsOf = r => Object.fromEntries([...r.seats].map(([s, id]) => [s, id]));
const snap = (R, p) => ({ n: R.n, world: wpub(R.w, p), meta: R.meta, objects: [...R.objs.values()], me: { ...pub(p), ...priv(p) }, mine: mineOf(p), players: ghosts(R).filter(x => x !== p).map(pub), rides: Object.fromEntries([...R.rides].map(([id, r]) => [id, { seats: seatsOf(r), s: r.s }])), holds: Object.fromEntries([...R.holds].map(([id, h]) => [id, h.p])), chat: R.chat, hz: hz(), p2p: R.w.access !== 'open' });
const hz = () => { const n = SID.size; return n > 80 ? 4 : n > 40 ? 6 : n > 20 ? 10 : n > 10 ? 12 : 15; };
const op = (R, ...a) => { const x = [++R.n, ...a]; R.ops.push(x); if (R.ops.length > 600) R.ops.splice(0, 200); R.opq.push(x); R.chg++; R.w.upd = Date.now(); };
const store = (R, o) => { const t = JSON.stringify(o), old = R.objs.get(o.id); R.size += t.length - (old ? JSON.stringify(old).length : 0); R.objs.set(o.id, o); R.dirty.add(o.id); };
const erase = (R, id) => { const o = R.objs.get(id); if (!o) return; R.size -= JSON.stringify(o).length; R.objs.delete(id); R.dirty.add(id); R.holds.delete(id); if (R.rides.delete(id)) { for (const p of R.P.values()) if (p.ride === id) p.ride = null; R.ev.push(['seats', id, {}]); } };
const SYS = new Set(['id', 'by', 'byName', 'at']);
const poseOk = s => isO(s) && vec(s.p, 3) && (s.r == null || num(s.r)) && (s.q == null || vec(s.q, 4)) && len(s) <= 700;

/* где остановился: место, режим, машина, вещи в руках и то, что положили модули игры (net.keep) */
const mineOf = p => p.sv ? { ...p.sv, hold: undefined, hide: undefined, as: undefined, at: p.sat, time: Math.round(p.played / 60) } : null;
function keep(p) {
  const now = Date.now(), R = p.R; p.played += Math.round((now - p.pt) / 1000); p.pt = now; const s = p.s, v = p.sv ||= { f: {} }; if (s) { v.p = s.p; v.r = s.r ?? 0; v.m = line(s.m, 12); v.w = line(s.w, 40); }
  const r = p.ride && R.rides.get(p.ride); v.ride = null; if (r) for (const [n, x] of r.seats) if (x === p.id) v.ride = { id: p.ride, seat: n }; v.hide = p.hide || ''; v.as = p.as || ''; v.hold = []; for (const [id, o] of R.objs) if (o.held === p.id) v.hold.push(id);
  try { run('INSERT INTO saves(w,uid,at,played,hid,data) VALUES(?,?,?,?,0,?) ON CONFLICT(w,uid) DO UPDATE SET at=excluded.at, played=excluded.played, hid=0, data=excluded.data', R.id, p.uid, now, p.played, JSON.stringify(v)); p.sat = now; p.dk = false; } catch (e) { console.error('dom-net: место игрока', e.message); }
}
/* история мира: одинаковые подряд от одного человека склеиваются */
function hist(R, p, k, t, glue = 6e5) {
  if (ghost(p)) return;
  try { const L = one('SELECT id,k,t,at FROM hist WHERE w=? AND uid=? ORDER BY id DESC LIMIT 1', R.id, p.uid), now = Date.now(); if (L && L.k === k && L.t === t && now - L.at < glue) run('UPDATE hist SET at=?, n=n+1 WHERE id=?', now, L.id); else run('INSERT INTO hist(w,at,uid,name,k,t) VALUES(?,?,?,?,?,?)', R.id, now, p.uid, p.name, k, t); } catch (e) { console.error('dom-net: история', e.message); }
}
const trim = id => run('DELETE FROM hist WHERE w=? AND id NOT IN (SELECT id FROM hist WHERE w=? ORDER BY id DESC LIMIT 500)', id, id);
const KIND = { house: 'дом', car: 'технику', item: 'предмет', mesh: 'модель', gate: 'ворота' };
function told(R, p, L) { const a = L.filter(x => x.k !== 'vox'); if (a.length > 3) hist(R, p, 'many', 'ставит много нового'); else for (const o of a) hist(R, p, 'put', 'ставит ' + (o.n ? `«${line(o.n, 60)}»` : KIND[o.k])); if (L.length > a.length) hist(R, p, 'vox', 'строит из блоков'); }

/* играл гостем, потом вошёл в аккаунт: миры, роль, постройки, район и место переходят к аккаунту */
function adopt(gt, u) {
  const g = guestOf(gt, ''); if (!g || !u || u.guest) return; voice?.adopt(g.uid, u); phone?.adopt(g.uid, u); const L = all('SELECT w,role FROM members WHERE uid=?', g.uid); if (!L.length) return;
  for (const m of L) { const w = worldOf(m.w), R = ROOMS.get(m.w); let hit = 0; const fix = o => { let n = null; if (o.by === g.uid) n = { ...o, by: u.uid, byName: u.name }; if (o.own === g.uid) n = { ...(n || o), own: u.uid, ownName: u.name }; if (Array.isArray(o.with) && o.with.includes(g.uid)) n = { ...(n || o), with: o.with.map(x => x === g.uid ? u.uid : x) }; if (Array.isArray(o.sq) && o.sq.includes(g.uid)) n = { ...(n || o), sq: o.sq.map(x => x === g.uid ? u.uid : x) }; if (n) hit++; return n; };
    if (R) { for (const o of [...R.objs.values()]) { const n = fix(o); if (n) store(R, n); } if (hit) R.ev.push(['reset']); }
    tx(() => { if (!R) for (const r of all('SELECT id,data FROM objs WHERE w=? AND instr(data,?)>0', m.w, g.uid)) { const n = fix(JSON.parse(r.data)); if (n) run('UPDATE objs SET data=? WHERE w=? AND id=?', JSON.stringify(n), m.w, r.id); }
      const c = one('SELECT role FROM members WHERE w=? AND uid=?', m.w, u.uid); if (w && w.uid !== u.uid) { if (!c) run('INSERT INTO members(w,uid,name,role,at) SELECT w,?,?,role,at FROM members WHERE w=? AND uid=?', u.uid, u.name, m.w, g.uid); else if (m.role === 'ban' || (!c.role && m.role)) run('UPDATE members SET role=? WHERE w=? AND uid=?', m.role, m.w, u.uid); } run('DELETE FROM members WHERE w=? AND uid=?', m.w, g.uid);
      run('UPDATE OR IGNORE saves SET uid=? WHERE w=? AND uid=?', u.uid, m.w, g.uid); run('DELETE FROM saves WHERE w=? AND uid=?', m.w, g.uid); run('UPDATE hist SET uid=?, name=? WHERE w=? AND uid=?', u.uid, u.name, m.w, g.uid); }); }
}

function save(R) {
  if (R.dchat) { R.dchat = false; try { run("INSERT INTO saves(w,uid,at,data) VALUES(?,'#chat',?,?) ON CONFLICT(w,uid) DO UPDATE SET at=excluded.at, data=excluded.data", R.id, Date.now(), JSON.stringify(R.chat)); } catch (e) { R.dchat = true; console.error('dom-net: переписка', e.message); } }
  if (!R.dirty.size && !R.dmeta) return; const ids = [...R.dirty]; R.dirty.clear();
  try { tx(() => { for (const id of ids) { const o = R.objs.get(id); if (o) run('INSERT INTO objs VALUES(?,?,?) ON CONFLICT(w,id) DO UPDATE SET data=excluded.data', R.id, id, JSON.stringify(o)); else run('DELETE FROM objs WHERE w=? AND id=?', R.id, id); } run('UPDATE worlds SET meta=?, upd=? WHERE id=?', JSON.stringify(R.meta), R.w.upd || Date.now(), R.id); }); R.dmeta = false; }
  catch (e) { for (const id of ids) R.dirty.add(id); console.error('dom-net: не сохранено', R.id, e.message); }
}
/* прежние версии: не чаще раза в 20 минут и перед каждым возвратом, двенадцать последних */
function version(R, gap = 12e5) {
  if (!R.chg || Date.now() - R.ver < gap) return; R.ver = Date.now(); R.chg = 0;
  run('INSERT OR REPLACE INTO vers VALUES(?,?,?,?)', R.id, R.ver, R.objs.size, zlib.gzipSync(JSON.stringify({ meta: R.meta, objects: [...R.objs.values()] }))); run('DELETE FROM vers WHERE w=? AND at NOT IN (SELECT at FROM vers WHERE w=? ORDER BY at DESC LIMIT 12)', R.id, R.id);
}
function unseat(R, p) {
  const id = p.ride; if (!id) return; p.ride = null; const r = R.rides.get(id), o = R.objs.get(id); if (!r) return; let drv = false;
  for (const [s, x] of r.seats) if (x === p.id) { r.seats.delete(s); if (s === 0) drv = true; }
  if (drv && r.s && o) { const f = { p: r.s.p }; if (r.s.r != null) f.r = r.s.r; if (r.s.q) f.q = r.s.q; store(R, { ...o, ...f }); op(R, 'patch', id, f, p.id, 0); r.s = null; }
  if (!r.seats.size) R.rides.delete(id); R.ev.push(['seats', id, seatsOf(r)]);
}
function drop(p, why) {
  if (p.gone) return; keep(p); p.gone = true; const R = p.R; try { voice?.drop(p); } catch (e) { console.error('dom-voice', e.message); } try { phone?.drop(p); } catch (e) { console.error('dom-phone', e.message); } unseat(R, p); for (const [id, h] of R.holds) if (h.p === p.id) { R.holds.delete(id); R.ev.push(['hold', id, null]); }
  for (const [id, o] of R.objs) if (o.held === p.id) { const n = { ...o }; delete n.held; store(R, n); op(R, 'patch', id, { held: null }, p.id, 0); } // вещь из рук остаётся там, где была
  SID.delete(p.sid); R.P.delete(p.id); delete R.mv[p.id]; if (!ghost(p)) R.ev.push(['leave', p.id, why || '']); if (p.out) { const o = p.out; p.out = null; if (why) o.write(JSON.stringify({ bye: why }) + '\n'); o.end(); } if (!R.P.size) { R.free = Date.now(); save(R); version(R, 12e4); trim(R.id); }
}

/* запасной путь: если сеть человека копит поток, ответ закрывается после каждой порции и клиент сразу спрашивает снова */
const cut = p => { const o = p.out; p.out = null; p.seen = Date.now(); o.end(); };
/* накопленное уходит одной строкой сразу после правки или шага, но не чаще, чем раз в 33 мс (при многолюдье раз в 100) */
function flush(R) {
  clearTimeout(R.ft); R.ft = 0; R.fl = Date.now(); if (!(R.opq.length || R.ev.length || Object.keys(R.mv).length || Object.keys(R.rv).length)) return; const m = { n: R.n }; if (Object.keys(R.mv).length) m.m = R.mv; if (Object.keys(R.rv).length) m.v = R.rv; if (R.opq.length) m.o = R.opq; if (R.ev.length) m.e = R.ev; const s = JSON.stringify(m) + '\n'; R.mv = {}; R.rv = {}; R.opq = []; R.ev = [];
  for (const p of R.P.values()) if (p.out) { if (p.out.writableLength > 2e6) { p.out.destroy(); continue; } p.out.write(s); if (p.once) cut(p); }
}
const soon = R => { const n = SID.size; R.ft ||= setTimeout(() => flush(R), Math.max(6, (R.fl || 0) + (n > 40 ? 100 : n > 10 ? 50 : 33) - Date.now())); };
setInterval(() => { for (const R of ROOMS.values()) if (!R.ft) flush(R); }, 100);
/* знакомство для прямой связи: предложение и адреса одному игроку, сервер их не хранит */
const signal = p => { if (!p.out || !p.gq?.length) return; for (const g of p.gq) p.out.write(JSON.stringify({ g }) + '\n'); p.gq = []; if (p.once) cut(p); };
setInterval(() => {
  const now = Date.now();
  for (const R of ROOMS.values()) {
    for (const p of [...R.P.values()]) { const q = now - Math.max(p.seen, p.out ? now : 0); if (q > 25000) drop(p); else if (!!p.away !== q > 4000) { p.away = q > 4000; if (!ghost(p)) R.ev.push(['away', p.id, p.away]); } if (p.out && now - p.ka > 12000) { p.ka = now; p.out.write('\n'); if (p.once) cut(p); } }
    for (const p of R.P.values()) if (now - p.pt > 20000 || (p.dk && now - p.pt > 3000)) keep(p);
    for (const [id, h] of R.holds) if (now > h.t) { R.holds.delete(id); R.ev.push(['hold', id, null]); }
    save(R); version(R); if (!R.P.size && now - R.free > 60000 && !R.dirty.size) ROOMS.delete(R.id);
  }
  for (const [k, b] of B) if (now > b.t) B.delete(k);
  const mem = process.memoryUsage().rss; if (mem > 190e6 && !closing) { console.error('dom-net: много памяти', mem); stop(1); }
  if (!SID.size && now - lastUse > LIM.idle && !resting) { if (process.send) { resting = true; process.send({ bye: 1 }); } else stop(0); }
}, 2000);
function stop(code) { if (closing) return; closing = true; for (const R of ROOMS.values()) { for (const p of [...R.P.values()]) { keep(p); unseat(R, p); } save(R); version(R); for (const p of R.P.values()) p.out?.end(); } try { db.close(); } catch {} process.exit(code); }

/* ---------- раз в сутки: копия базы, чистка корзины; удалённые аккаунты приходят файлом gone.txt от dom-server ---------- */
const wipe = id => { for (const t of ['objs', 'assets', 'members', 'vers', 'saves', 'hist']) run(`DELETE FROM ${t} WHERE w=?`, id); run('DELETE FROM worlds WHERE id=?', id); };
const shut = (id, why) => { const R = ROOMS.get(id); if (R) { for (const p of [...R.P.values()]) drop(p, why); ROOMS.delete(id); } };
/* построенное в чужих мирах остаётся, но без имени и хозяина */
const anon = (o, u) => { let n = null; if (o.by === u) n = { ...o, by: '', byName: '' }; if (o.own === u) { n = { ...(n || o) }; for (const k of OWN) delete n[k]; } if (Array.isArray(o.with) && o.with.includes(u)) n = { ...(n || o), ...(o.own === u ? {} : { with: o.with.filter(x => x !== u), sq: (o.sq || []).filter(x => x !== u) }) }; return n; };
function gone() { const f = path.join(DIR, 'gone.txt'); let L; try { L = fs.readFileSync(f, 'utf8'); } catch { return; } for (const n of L.split('\n').filter(x => /^\d+$/.test(x))) { const u = 'u' + n; for (const p of [...SID.values()]) if (p.uid === u) drop(p, 'Аккаунт удалён'); for (const w of all('SELECT id FROM worlds WHERE uid=?', u)) { shut(w.id, 'Мир удалён'); tx(() => wipe(w.id)); } run('DELETE FROM members WHERE uid=?', u); run('DELETE FROM saves WHERE uid=?', u); run('DELETE FROM hist WHERE uid=?', u); voice?.gone(u); phone?.gone(u); for (const r of all("SELECT w,data FROM saves WHERE uid='#chat' AND instr(data,?)>0", `"${u}"`)) run("UPDATE saves SET data=? WHERE w=? AND uid='#chat'", JSON.stringify(JSON.parse(r.data).filter(m => m.uid !== u)), r.w); for (const R of ROOMS.values()) { R.chat = R.chat.filter(m => m.uid !== u); let hit = 0; for (const o of [...R.objs.values()]) { const n = anon(o, u); if (n) { store(R, n); hit++; } } if (hit) { R.ev.push(['reset']); save(R); } } for (const r of all('SELECT w,id,data FROM objs WHERE instr(data,?)>0', `"${u}"`)) { const n = anon(JSON.parse(r.data), u); if (n) run('UPDATE objs SET data=? WHERE w=? AND id=?', JSON.stringify(n), r.w, r.id); } } fs.unlinkSync(f); }
function daily() {
  try { gone(); for (const w of all('SELECT id FROM worlds WHERE del>0 AND del<?', Date.now() - 30 * 864e5)) tx(() => wipe(w.id));
    const d = path.join(DIR, 'backup'), f = path.join(d, `net-${new Date().toISOString().slice(0, 10)}.db`); if (fs.existsSync(f)) return; fs.mkdirSync(d, { recursive: true }); const s = fs.statfsSync(d); if (s.bavail * s.bsize < fs.statSync(FILE).size * 3 + 1e9) return console.error('dom-net: для копии мало места');
    db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}.tmp'`); fs.renameSync(f + '.tmp', f); for (const x of fs.readdirSync(d).filter(x => /^net-.*\.db$/.test(x)).sort().slice(0, -5)) fs.unlinkSync(path.join(d, x));
  } catch (e) { console.error('dom-net: уход за базой', e.message); } }
setTimeout(daily, 3000); setInterval(daily, 36e5); setInterval(() => { try { gone(); } catch (e) { console.error('dom-net:', e.message); } }, 60000);

/* ---------- адреса ---------- */
const raw = (q, max) => new Promise((ok, no) => { let n = 0; const c = []; q.on('data', d => { n += d.length; if (n > max) { no(bad(413, 'Слишком большой запрос')); c.length = 0; } else c.push(d); }); q.on('end', () => ok(Buffer.concat(c))); q.on('error', no); });
const body = async (q, max = 3e5) => { let b = await raw(q, max); if (q.headers['content-encoding'] === 'gzip') try { b = await gunzip(b, { maxOutputLength: 5e6 }); } catch { throw bad(400, 'Данные не читаются'); } try { const j = b.length ? JSON.parse(b) : {}; if (!isO(j)) throw 0; return j; } catch { throw bad(400, 'Данные не читаются'); } };
const json = async (q, s, o, code = 200) => { let b = Buffer.from(JSON.stringify(o)); const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }; if (b.length > 4000 && /gzip/.test(q.headers['accept-encoding'] || '')) { b = await gzip(b); h['Content-Encoding'] = 'gzip'; } h['Content-Length'] = b.length; s.writeHead(code, h); s.end(b); };
const need = b => { const p = SID.get(b.sid); if (!p) throw bad(410, 'Вы вышли из мира'); p.seen = Date.now(); return p; };
const listed = (w, me) => ({ ...wpub(w), ...(w.uid === 'sys' ? { sys: 1 } : {}), place: w.pl || '', online: online(w.id), ...(r => ({ role: r, ...look(w, r) }))(me ? roleIn(w, me) : '') });
const WC = 'id,uid,login,uname,name,access,jn,edit,key,at,upd,cv,del,pl,md,code,about,mx,cfg';
const full = (w, u) => { const l = listed(w, u), s = one('SELECT at,played FROM saves WHERE w=? AND uid=?', w.id, u.uid), R = ROOMS.get(w.id); return { ...l, my: s?.at || one('SELECT at FROM members WHERE w=? AND uid=?', w.id, u.uid)?.at || 0, time: Math.round((s?.played || 0) / 60), people: one("SELECT COUNT(*) n FROM members WHERE w=? AND role<>'ban'", w.id).n, n: R ? R.objs.size : one('SELECT COUNT(*) n FROM objs WHERE w=?', w.id).n, who: R && l.role ? ghosts(R).map(p => p.name) : [], ...(can(w, l.role, 'invite') ? { key: w.key, code: w.code } : {}) }; };
const RECENT = `SELECT ${WC.split(',').map(x => 'w.' + x).join(',')} FROM members m JOIN worlds w ON w.id=m.w AND w.del=0 LEFT JOIN saves s ON s.w=m.w AND s.uid=m.uid WHERE m.uid=? AND w.uid<>? AND m.role<>'ban' AND COALESCE(s.hid,0)=0 ORDER BY m.at DESC LIMIT 30`;
const seats = x => Math.max(2, Math.min(LIM.players, Math.round(+x) || LIM.players));
const cfgSet = (c, b) => { c = { ...c }; if (Array.isArray(b.roles)) c.roles = roles(b.roles); if (b.motd != null) c.motd = line(b.motd, 300); if (b.closed != null) c.closed = b.closed ? 1 : 0; return c; };
const ACC = ['private', 'link', 'open'], JN = ['builder', 'guest'], ED = ['all', 'own'];

const H = {
  'GET health': async (q, s) => json(q, s, { ok: true, online: SID.size, rooms: ROOMS.size, hz: hz(), rss: Math.round(process.memoryUsage().rss / 1e6), ...voice?.stat(), ...phone?.stat() }),
  'GET worlds': async (q, s) => { const u = await whoOf(tokOf(q));
    json(q, s, { me: u ? { uid: u.uid, name: u.name, boss: u.boss } : null, limit: LIM.worlds, mine: u ? all(`SELECT ${WC} FROM worlds WHERE uid=? AND del=0 ORDER BY upd DESC`, u.uid).map(w => ({ ...listed(w, u), key: w.key })) : [],
      recent: u ? all(`SELECT ${WC.split(',').map(x => 'w.' + x).join(',')} FROM members m JOIN worlds w ON w.id=m.w AND w.del=0 WHERE m.uid=? AND w.uid<>? AND m.role<>'ban' ORDER BY m.at DESC LIMIT 20`, u.uid, u.uid).map(w => listed(w, u)) : [],
      open: all(`SELECT ${WC} FROM worlds WHERE access='open' AND del=0 ORDER BY upd DESC LIMIT 60`).map(w => listed(w, u)).sort((a, b) => b.online - a.online) }); },
  'POST list': async (q, s) => { const b = await body(q), a = await whoOf(tokOf(q)); if (a) adopt(b.gt, a); const u = a || guestOf(b.gt, '');
    json(q, s, { me: a ? { uid: a.uid, name: a.name, boss: a.boss } : null, limit: LIM.worlds, mine: a ? all(`SELECT ${WC} FROM worlds WHERE uid=? AND del=0 ORDER BY upd DESC`, a.uid).map(w => full(w, a)) : [], recent: u ? all(RECENT, u.uid, u.uid).map(w => full(w, u)) : [],
      open: all(`SELECT ${WC} FROM worlds WHERE access='open' AND del=0 ORDER BY upd DESC LIMIT 60`).map(w => listed(w, u)).sort((x, y) => y.online - x.online) }); },
  /* короткий код входа, как адрес сервера */
  'POST code': async (q, s) => { const b = await body(q); guard('code' + ipOf(q), 60); const c = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), w = c.length === 6 && one('SELECT id,key FROM worlds WHERE code=? AND del=0', c); if (!w) throw bad(404, 'Сервера с таким кодом нет. Проверьте буквы и цифры.'); json(q, s, { id: w.id, key: w.key }); },
  /* без входа: что за мир по ссылке, чтобы показать имя до входа */
  'POST peek': async (q, s) => { const b = await body(q), w = worldOf(b.id); guard('peek' + ipOf(q), 120); if (!w) throw bad(404, 'Такого мира нет или его удалили'); const u = await whoOf(tokOf(q)) || guestOf(b.gt, '') || { uid: 'g', guest: true }, r = roleIn(w, u, b.key); if (!r) throw bad(403, 'Мир закрыт. Попросите у хозяина новую ссылку.'); json(q, s, { ...wpub(w), online: online(w.id), role: r }); },
  'POST join': async (q, s) => {
    const b = await body(q); guard('join' + ipOf(q), 150); const u = await whoOf(tokOf(q)) || guestOf(b.gt, b.name); if (!u) throw bad(401, 'Назовите себя или войдите в аккаунт'); const g0 = !u.guest && guestOf(b.gt, ''); if (g0) { const o = b.old && SID.get(b.old); if (o && o.uid === g0.uid) drop(o); adopt(b.gt, u); } const w0 = worldOf(b.id); if (!w0) throw bad(404, 'Такого мира нет или его удалили');
    const role = roleIn(w0, u, b.key); if (!role) throw bad(403, 'Мир закрыт. Попросите у хозяина новую ссылку.');
    if (cfg(w0).closed && rk(w0, role) < 3) throw bad(503, 'На сервере перерыв. Загляните позже.'); const R = roomOf(w0), old = b.old && SID.get(b.old); if (old && old.uid === u.uid && old.R === R) drop(old); // вернулся после обрыва
    if (SID.size >= LIM.total) throw bad(503, 'Сейчас в мирах слишком много людей. Попробуйте через несколько минут.'); const mx = Math.min(R.w.mx || LIM.players, LIM.players); if (R.P.size >= mx && !(RANK[role] >= 4 && R.P.size < LIM.players)) throw bad(503, `Все места заняты: ${mx} из ${mx}. Подождите, пока кто-то выйдет.`);
    const used = new Set([...R.P.values()].map(p => p.color)), i0 = parseInt(sha(u.uid).slice(0, 4), 16); let color = COL[i0 % COL.length]; for (let i = 0; used.has(color) && i < COL.length; i++) color = COL[(i0 + i) % COL.length];
    const p = { id: typeof b.pid === 'string' && /^[A-Za-z0-9]{6,8}$/.test(b.pid) && !R.P.has(b.pid) ? b.pid : rnd(5), sid: rnd(24), R, uid: u.uid, login: u.login, name: u.name, guest: u.guest, boss: u.boss, tok: tokOf(q), role, color, seen: Date.now(), ka: 0, s: null, doing: null, ride: null, out: null, tb: 60, tt: Date.now(), ob: 1500, pt: Date.now() };
    const sv = one('SELECT at,played,data FROM saves WHERE w=? AND uid=?', R.id, u.uid); p.played = sv?.played || 0; p.sat = sv?.at || 0; p.sv = sv?.data ? JSON.parse(sv.data) : null; p.dir = !!b.dir; if (p.sv?.hide && hideOk(p, p.sv.hide)) { p.hide = p.sv.hide; if (p.sv.as) { p.as = p.sv.as; p.name = p.as; } } const met = one('SELECT 1 FROM members WHERE w=? AND uid=?', R.id, u.uid);
    R.P.set(p.id, p); SID.set(p.sid, p); run('INSERT INTO members VALUES(?,?,?,?,?) ON CONFLICT(w,uid) DO UPDATE SET name=excluded.name, at=excluded.at', R.id, u.uid, u.name, '', Date.now()); run('UPDATE saves SET hid=0 WHERE w=? AND uid=?', R.id, u.uid); if (!b.again) hist(R, p, 'in', met ? 'снова в мире' : 'впервые в мире', 36e5);
    for (const id of p.sv?.hold || []) { const o = R.objs.get(id); if (o && !o.held && (o.use?.includes?.('held') || (canEdit(R, p, o)))) { store(R, { ...o, held: p.id }); op(R, 'patch', id, { held: p.id }, p.id, 0); } } if (!ghost(p)) R.ev.push(['join', pub(p)]); try { phone?.came(p); } catch (e) { console.error('dom-phone', e.message); } await json(q, s, { sid: p.sid, ...snap(R, p) }); },
  'POST snap': async (q, s) => { const p = need(await body(q)); guard('snap' + p.id, 30, 60000); await json(q, s, snap(p.R, p)); },
  'POST live': async (q, s) => {
    const b = await body(q), p = need(b), R = p.R; if (p.out) { const o = p.out; p.out = null; o.end(); }
    s.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' }); s.socket?.setNoDelay(true); const n = +b.n || 0;
    /* ещё не разосланное дойдёт общим тактом, здесь только пропущенное раньше; повтор одного номера клиент отбрасывает */
    const miss = R.ops.filter(x => x[0] > n); s.write(JSON.stringify(n < R.n && (!R.ops.length || R.ops[0][0] > n + 1) ? { reset: 1 } : { n: R.n, o: miss, pl: ghosts(R).map(pub), rides: snapRides(R), holds: Object.fromEntries([...R.holds].map(([id, h]) => [id, h.p])) }) + '\n');
    p.out = s; p.once = !!b.once; p.ka = Date.now(); signal(p); s.on('error', () => {}); s.on('close', () => { if (p.out === s) { p.out = null; p.seen = Date.now(); } }); },
  'POST leave': async (q, s) => { const b = await body(q), p = SID.get(b.sid); if (p) { input(p, b); drop(p); } json(q, s, { ok: true }); },
  'POST in': async (q, s) => { const b = await body(q, 1.9e6); const p = need(b), r = input(p, b); soon(p.R); json(q, s, r); },
  'POST asset': async (q, s) => {
    const p = SID.get(tokOf(q)); if (!p) throw bad(410, 'Вы вышли из мира'); p.seen = Date.now(); if (rank(p) < 2) throw bad(403, 'В этом мире вы гость: строить может только приглашённый строитель'); guard('as' + p.uid, 400); const R = p.R, j = JSON.stringify(clean(await body(q, 1.9e6))); if (Buffer.byteLength(j) > LIM.asset) throw bad(413, 'Слишком большая модель для общего мира');
    const h = 'h' + sha(j).slice(0, 24); if (!one('SELECT 1 FROM assets WHERE w=? AND h=?', R.id, h)) { const z = await gzip(j); if (R.as + z.length > LIM.assets) { sweep(R); if (R.as + z.length > LIM.assets) throw bad(413, 'В мире закончилось место для моделей'); } R.as += Number(run('INSERT OR IGNORE INTO assets VALUES(?,?,?,?,?)', R.id, h, z, z.length, Date.now()).changes) * z.length; } json(q, s, { h }); },
  /* управление: свои миры, роли, версии */
  'POST worlds': async (q, s) => {
    const b = await body(q, 1.9e6), u = await whoOf(tokOf(q)); const au = u || guestOf(b.gt, '');
    if (b.act === 'forget' && au && okId(b.id)) { run('INSERT INTO saves(w,uid,at,hid) VALUES(?,?,0,1) ON CONFLICT(w,uid) DO UPDATE SET hid=1', b.id, au.uid); return json(q, s, { ok: true }); }
    if (b.act === 'log' && au) { const w = worldOf(b.id); if (!w || !roleIn(w, au, b.key)) throw bad(403, 'Этот мир закрыт'); return json(q, s, { list: all('SELECT id,at,uid,name,k,t,n FROM hist WHERE w=? AND id<? ORDER BY id DESC LIMIT 60', w.id, +b.before || 9e15) }); }
    if (!u) throw bad(401, 'Чтобы создать мир, войдите в аккаунт'); guard('w' + u.uid, 120);
    if (b.act === 'create' || b.act === 'copy') {
      if (!u.boss && one('SELECT COUNT(*) n FROM worlds WHERE uid=? AND del=0', u.uid).n >= LIM.worlds) throw bad(400, `Можно держать до ${LIM.worlds} миров. Удалите ненужный.`); let src = null, meta = clean(isO(b.meta) ? b.meta : {}), objs = Array.isArray(b.objects) ? b.objects : [];
      if (b.act === 'copy') { src = worldOf(b.id); if (!src || rk(src, roleIn(src, u)) < 3) throw bad(403, 'Копировать мир может хозяин или помощник'); const R = ROOMS.get(src.id); if (R) save(R); src = worldOf(b.id); meta = JSON.parse(src.meta); objs = all('SELECT data FROM objs WHERE w=?', src.id).map(r => JSON.parse(r.data)); }
      if (b.mods !== undefined && b.act === 'create') { if (!modsOk(b.mods)) throw bad(400, 'Набор модов не подошёл'); if (b.mods) meta.mods = b.mods; } if (len(meta) > LIM.meta || objs.length > LIM.objs) throw bad(413, 'Слишком большой мир'); const id = rnd(9), now = Date.now(), seen = new Set(); let sum = 0;
      tx(() => { run('INSERT INTO worlds(id,uid,login,uname,name,meta,access,jn,edit,key,at,upd,code,about,mx,cfg) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id, u.uid, u.login, u.name, line(b.name, 60) || 'Мой мир', JSON.stringify(meta), src?.access || (ACC.includes(b.access) ? b.access : 'link'), src?.jn || (JN.includes(b.join) ? b.join : 'builder'), src?.edit || (ED.includes(b.edit) ? b.edit : 'all'), rnd(9), now, now, newCode(), line(b.about ?? src?.about, 200), seats(b.max ?? src?.mx), JSON.stringify(src ? cfg(src) : cfgSet({}, b)));
        for (const x of objs) { if (!isO(x)) continue; const o = { ...clean(x), id: okId(x.id) && !seen.has(x.id) ? x.id : rnd(6), by: u.uid, byName: u.name, at: now }; if (!src && !sign(o, null, u)) delete o.br; const t = JSON.stringify(o); sum += t.length; if (Buffer.byteLength(t) > (o.id.startsWith('v:') ? LIM.vox : LIM.obj) || sum > LIM.world) throw bad(413, 'Слишком большой мир'); seen.add(o.id); run('INSERT INTO objs VALUES(?,?,?)', id, o.id, t); }
        if (src) run('INSERT INTO assets SELECT ?,h,data,size,at FROM assets WHERE w=?', id, src.id); }); return json(q, s, full({ ...worldOf(id), pl: '' }, u));
    }
    const w = worldOf(b.id); if (!w) throw bad(404, 'Такого мира нет'); const role = roleIn(w, u), R = ROOMS.get(w.id); const boss = n => { if (rk(w, role) < n) throw bad(403, n > 3 ? 'Это может только хозяин мира' : 'Это могут хозяин и помощник'); };
    if (b.act === 'remove') { boss(4); if (R) { save(R); shut(w.id, 'Хозяин удалил мир'); } run('UPDATE worlds SET del=? WHERE id=?', Date.now(), w.id); return json(q, s, { ok: true }); }
    if (b.act === 'set') { boss(4); if (b.mods !== undefined) { if (!modsOk(b.mods)) throw bad(400, 'Набор модов не подошёл'); if (R) { const m = { ...R.meta, mods: b.mods }; if (b.mods === null) delete m.mods; R.meta = m; R.dmeta = true; op(R, 'meta', { mods: b.mods }, '', 0); save(R); } else { const m = JSON.parse(w.meta || '{}'); if (b.mods === null) delete m.mods; else m.mods = b.mods; w.meta = JSON.stringify(m); run('UPDATE worlds SET meta=? WHERE id=?', w.meta, w.id); } }
      const n = { name: b.name != null ? line(b.name, 60) || w.name : w.name, access: ACC.includes(b.access) ? b.access : w.access, cfgo: cfgSet(cfg(w), b), jn: JN.includes(b.join) || (typeof b.join === 'string' && (b.roles ? roles(b.roles) : cfg(w).roles || []).some(r => r.id === b.join)) ? b.join : w.jn, edit: ED.includes(b.edit) ? b.edit : w.edit, key: b.newkey || (b.newcode && w.access === 'private') ? rnd(9) : w.key, code: b.newkey || b.newcode ? newCode() : w.code, about: b.about != null ? line(b.about, 200) : w.about, mx: b.max != null ? seats(b.max) : w.mx };
      run('UPDATE worlds SET name=?,access=?,jn=?,edit=?,key=?,code=?,about=?,mx=?,cfg=? WHERE id=?', n.name, n.access, n.jn, n.edit, n.key, n.code, n.about, n.mx, JSON.stringify(n.cfgo), w.id); if (R) { const { cfgo, ...nn } = n; Object.assign(R.w, nn); cfg(R.w); R.w.cfgo = cfgo; for (const p of [...R.P.values()]) { const r = roleIn(R.w, p); if (r && (r !== p.role || b.roles)) { p.role = r; told1(p); } if (cfgo.closed && rank(p) < 3) drop(p, 'На сервере перерыв. Загляните позже.'); } const { key, ...pubw } = wpub(R.w); R.ev.push(['world', pubw]); } return json(q, s, { ...wpub(Object.assign({ ...w }, n)), key: n.key, code: n.code }); }
    if (b.act === 'cover') { boss(3); const m = /^data:image\/(?:jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(typeof b.cover === 'string' ? b.cover.slice(0, 3e5) : ''); if (!m) throw bad(400, 'Картинка не подошла'); const c = Buffer.from(m[1], 'base64'), cv = Date.now(); if (!(c[0] === 0xff && c[1] === 0xd8) && c.subarray(8, 12).toString('latin1') !== 'WEBP') throw bad(400, 'Картинка не подошла'); run('UPDATE worlds SET cover=?, cv=? WHERE id=?', c, cv, w.id); if (R) R.w.cv = cv; return json(q, s, { ok: true }); }
    if (b.act === 'kick') { if (!can(w, role, 'kick')) boss(3); let n = 0; if (R) for (const p of [...R.P.values()]) if (p.uid === b.uid && p.uid !== u.uid && !p.boss && rank(p) < rk(w, role)) { drop(p, 'Вас попросили выйти с сервера'); n++; } if (!n) throw bad(400, 'Этого человека выгнать нельзя или он уже вышел'); return json(q, s, { ok: true }); }
    if (b.act === 'members') { if (!can(w, role, 'kick')) boss(3); return json(q, s, { list: all('SELECT m.uid,m.name,m.role,MAX(m.at,COALESCE(s.at,0)) at,COALESCE(s.played,0) played FROM members m LEFT JOIN saves s ON s.w=m.w AND s.uid=m.uid WHERE m.w=? AND m.uid<>? ORDER BY m.at DESC LIMIT 200', w.id, w.uid).map(m => ({ ...m, ...(r => ({ role: r, ...look(w, r) }))(m.role || (m.uid[0] === 'g' && w.access === 'open' ? 'guest' : w.jn)), online: !!R && [...R.P.values()].some(p => p.uid === m.uid) })) }); }
    if (b.act === 'role') { if (b.role !== 'ban' || !can(w, role, 'kick')) boss(3); if (!(['helper', 'builder', 'guest', 'ban', ''].includes(b.role) || own1(w, b.role)) || typeof b.uid !== 'string' || b.uid === w.uid || b.uid === u.uid) throw bad(400, 'Роль не подошла'); const cur = one('SELECT role FROM members WHERE w=? AND uid=?', w.id, b.uid); if (!cur) throw bad(404, 'Этого человека в мире не было'); if (rk(w, role) < 4 && (b.role === 'helper' || cur.role === 'helper' || (b.role === 'ban' && rk(w, role) <= rk(w, cur.role || w.jn) && rk(w, role) < 3))) throw bad(403, 'Помощников назначает хозяин мира');
      run('UPDATE members SET role=? WHERE w=? AND uid=?', b.role, w.id, b.uid); if (R) for (const p of [...R.P.values()]) if (p.uid === b.uid && !p.boss) { if (b.role === 'ban') drop(p, 'Хозяин закрыл вам вход в этот мир'); else { p.role = roleIn(R.w, p); told1(p); } } return json(q, s, { ok: true }); }
    if (b.act === 'versions') { boss(4); return json(q, s, { list: all('SELECT at,n FROM vers WHERE w=? ORDER BY at DESC', w.id) }); }
    if (b.act === 'restore') { boss(4); const v = one('SELECT data FROM vers WHERE w=? AND at=?', w.id, +b.at || 0); if (!v) throw bad(404, 'Такой версии нет'); const d = JSON.parse(zlib.gunzipSync(v.data)), X = R || roomOf(w); X.chg = X.chg || 1; version(X, 0); for (const p of X.P.values()) p.ride = null; X.rides.clear(); X.holds.clear(); for (const id of X.objs.keys()) X.dirty.add(id); X.objs.clear(); X.size = 0; X.meta = d.meta; X.dmeta = true; for (const o of d.objects) store(X, o); X.ops = []; X.n += 2; X.w.upd = Date.now(); X.ev.push(['reset']); save(X); if (!X.P.size) X.free = Date.now(); return json(q, s, { ok: true }); }
    throw bad(400, 'Такого действия нет'); },
  /* все миры для админки платформы */
  'GET all': async (q, s) => { const u = await whoOf(tokOf(q)); if (!u?.boss) throw bad(403, 'Это раздел администратора'); json(q, s, { online: SID.size, list: all(`SELECT ${WC},(SELECT COUNT(*) FROM objs o WHERE o.w=worlds.id) objs,(SELECT COUNT(*) FROM members m WHERE m.w=worlds.id) people FROM worlds WHERE del=0 ORDER BY upd DESC LIMIT 500`).map(w => ({ ...listed(w, u), objs: w.objs, people: w.people })) }); },
};
const snapRides = R => Object.fromEntries([...R.rides].map(([id, r]) => [id, { seats: seatsOf(r), s: r.s }]));
function sweep(R) { const live = JSON.stringify([...R.objs.values(), R.meta]); for (const a of all('SELECT h,size FROM assets WHERE w=? AND at<?', R.id, Date.now() - 864e5)) if (!live.includes(a.h)) { run('DELETE FROM assets WHERE w=? AND h=?', R.id, a.h); R.as -= a.size; } }

function input(p, b) {
    const R = p.R, now = Date.now(); p.tb = Math.min(80, p.tb + (now - p.tt) / 1000 * 45); p.ob = Math.min(1500, p.ob + (now - p.tt) / 1000 * 100); p.tt = now; if (p.tb < 1) throw bad(429, 'Слишком часто'); p.tb--; const rej = [], gone = [], res = {}, made = []; let kerr;
    if (isO(b.k)) { const v = p.sv ||= { f: {} }, f = { ...v.f }; for (const x of Object.keys(b.k)) if (/^[\w.-]{1,40}$/.test(x) && !BADK.has(x)) { if (b.k[x] === null) delete f[x]; else f[x] = clean(b.k[x]); } if (len(f) > 16384) kerr = 1; else { v.f = f; p.dk = true; } }
    for (const l of Array.isArray(b.l) ? b.l.slice(0, 5) : []) { const t = line(l, 120); if (t && !limited('log' + p.uid, 10, 60000)) hist(R, p, 'log', t); }
    const late = (x, o) => o && x.t0 < o.t0 && o.t0 - x.t0 < 3000; if (b.s && poseOk(b.s) && !late(b.s, p.s)) { p.s = clean(b.s); if (!ghost(p)) R.mv[p.id] = p.s; }
    if (b.v && p.ride && poseOk(b.v)) { const r = R.rides.get(p.ride); if (r && r.seats.get(0) === p.id && !late(b.v, r.s)) R.rv[p.ride] = r.s = clean(b.v); }
    if (b.d !== undefined) { p.doing = isO(b.d) && len(b.d) < 400 ? clean(b.d) : null; if (!ghost(p)) R.ev.push(['doing', p.id, p.doing]); }
    for (const a of Array.isArray(b.a) && !ghost(p) ? b.a.slice(0, 10) : []) if (Array.isArray(a) && typeof a[0] === 'string' && !limited('act' + p.id, 40, 4000)) { const d = a[1] === undefined ? null : a[1]; if (len(d) <= 1024) R.ev.push(['act', p.id, line(a[0], 30), clean(d), +a[2] || 0]); }
    if (!ghost(p)) for (const g of Array.isArray(b.g) ? b.g.slice(0, 20) : []) { const t = Array.isArray(g) && R.P.get(g[0]); if (!t || t === p || ghost(t) || (R.w.access === 'open' && !(p.dir && t.dir)) || !isO(g[1]) || len(g[1]) > 8000 || limited('sig' + p.id, 600, 60000)) continue; (t.gq ||= []).push([p.id, g[1]]); if (t.gq.length > 120) t.gq.shift(); signal(t); }
    for (const t of Array.isArray(b.c) && !ghost(p) ? b.c.slice(0, 3) : []) { const x = line(t, 300); if (x && !limited('chat' + p.uid, 12, 20000)) { const m = { id: p.id, uid: p.uid, name: p.name, color: p.color, t: x, at: now }; R.chat.push(m); if (R.chat.length > 60) R.chat.shift(); R.dchat = true; R.ev.push(['chat', m]); } }
    for (const o of Array.isArray(b.o) ? b.o.slice(0, 1500) : []) { if (!Array.isArray(o)) continue; if (o[0] === 'del' && !R.objs.has(o[1])) gone.push({ q: +o[3] || 0, id: o[1], n: R.n }); const why = p.ob-- < 1 ? 'Слишком много изменений сразу' : change(R, p, o, made); if (why) { const id = typeof o[1] === 'string' ? o[1] : ''; rej.push({ q: +o[3] || 0, id, why, n: R.n, ...(o[0] === 'meta' ? { meta: R.meta } : { obj: R.objs.get(id) || null }) }); } }
    for (const x of Array.isArray(b.x) ? b.x.slice(0, 20) : []) if (Array.isArray(x)) res[String(x[0]).slice(0, 12)] = ask(R, p, x[1], x[2], x[3], now);
    if (made.length) told(R, p, made);
    return { hz: hz(), ...(kerr ? { kerr } : {}), ...(rej.length ? { rej } : {}), ...(gone.length ? { gone } : {}), ...(b.x ? { res } : {}) };
}
/* вывеску (поле br, номер u12-ab12cd34) вешает только её хозяин; чужую при постановке убираем, в правке отказываем */
const sign = (f, o, u) => !f.br || f.br === o?.br || u.boss || (typeof f.br === 'string' && f.br.startsWith(u.uid + '-'));
/* одно изменение мира: [вид, id, данные, номер у отправителя]; возвращает причину отказа или '' */
function change(R, p, [k, id, d, q], made) {
  try {
    q = +q || 0; const now = Date.now();
    if (k === 'meta') { if (!may(p, 'meta')) return 'Погоду и время меняют хозяин и помощник'; if (!isO(d)) return 'Не подошло'; const f = clean(d); if ('mods' in f && (rank(p) < 3 || !modsOk(f.mods))) return 'Моды включают хозяин и помощник'; const m = { ...R.meta, ...f }; for (const x in m) if (m[x] === null) delete m[x]; if (len(m) > LIM.meta) return 'Слишком много настроек'; R.meta = m; R.dmeta = true; op(R, 'meta', f, p.id, q); return ''; }
    if (!okId(id)) return 'Не подошло'; const o = R.objs.get(id);
    if (k === 'use') { if (!o) return 'Этого предмета уже нет'; if (!isO(d)) return 'Не подошло'; const ok = new Set(Array.isArray(o.use) ? o.use : []), f = {}; for (const x of Object.keys(d)) { if (/^u_[\w-]{1,24}$/.test(x)) { const v = d[x]; if (!(v === null || typeof v === 'boolean' || num(v) || (typeof v === 'string' && v.length <= 60))) return 'Не подошло'; f[x] = clean(v); continue; } if (!ok.has(x) || SYS.has(x) || ['lock', 'use', 'a', 'seats'].includes(x)) return 'Этим пользоваться нельзя'; f[x] = clean(d[x]); } const n = { ...o, ...f }; for (const x in n) if (n[x] === null) delete n[x]; if (len(n) > LIM.obj + 2000) return 'Слишком большой предмет'; store(R, n); op(R, 'patch', id, f, p.id, q); return ''; }
    if (rank(p) < 2) return 'В этом мире вы гость: строить может только приглашённый строитель'; const df = diff(id, k, d, o), far = (x, w) => !top(p) && (w = whose(R, p, id, x, df)) ? `Здесь район: ${w}. Строить может только хозяин района` : ''; if (o && !canEdit(R, p, o, df)) return far(o) || 'Это построил другой человек и закрыл от изменений'; const h = R.holds.get(id); if (h && h.p !== p.id && now < h.t) return 'Сейчас это двигает другой игрок';
    if (k === 'del') { if (!o) return ''; if (['house', 'car'].includes(o.k)) hist(R, p, 'del', 'убирает ' + (o.n ? `«${line(o.n, 60)}»` : KIND[o.k])); erase(R, id); op(R, 'del', id, p.id, q); return ''; }
    if (!isO(d)) return 'Не подошло'; const f = clean(d); for (const x of SYS) delete f[x]; const cell = id.startsWith('c:'), max = id.startsWith('v:') ? LIM.vox : LIM.obj; if (cell) for (const x of OWN) delete f[x]; const soft = id.startsWith('v:') && k === 'patch' && Object.keys(f).some(x => /^s\d/.test(x)) && !Object.keys(f).some(x => /^\d/.test(x)), digs = soft || ['land', 'clear'].includes(f.k || o?.k) || (id.startsWith('v:') && Object.keys(f).some(x => f[x] === 'aiC0' && o?.[x] !== 'aiC0')), puts = !digs || (id.startsWith('v:') && Object.keys(f).some(x => /^\d+$/.test(x) && f[x] && f[x] !== 'aiC0' && o?.[x] !== f[x])); if (digs && !may(p, 'dig')) return 'Ваша роль не разрешает копать'; if (puts && !may(p, 'build') && !(o && may(p, 'edit'))) return 'Ваша роль не разрешает строить'; if ('lock' in f && o && o.by !== p.uid && !top(p)) return 'Закрыть от изменений может тот, кто построил';
    if (!sign(f, o, p)) { if (k === 'patch') return 'Эта вывеска принадлежит другому человеку'; delete f.br; }
    if (k === 'put') { const n = { ...f, id, by: o ? o.by : p.uid, byName: o ? o.byName : p.name, at: now }; if (cell && o?.own) for (const x of OWN) if (o[x] != null) n[x] = o[x]; const w = far(n); if (w) return w; if (len(n) > max) return 'Слишком большой предмет'; if (!o && R.objs.size >= LIM.objs) return 'В мире уже слишком много предметов'; if (R.size > LIM.world) return 'В мире закончилось место'; if (made && (n.k === 'vox' || (!o && KIND[n.k]))) made.push(n); store(R, n); op(R, 'put', n, p.id, q); return ''; }
    if (k === 'patch') { if (!o) return 'Этого предмета уже нет'; const n = { ...o, ...f }; for (const x in n) if (n[x] === null) delete n[x]; const w = far(n); if (w) return w; if (len(n) > max) return 'Слишком большой предмет'; if (R.size > LIM.world && len(f) > 200) return 'В мире закончилось место'; store(R, n); op(R, 'patch', id, f, p.id, q); return ''; }
    return 'Не подошло';
  } catch (e) { if (!e.http) console.error('dom-net: правка', e); return e.http ? e.message : 'Не получилось'; }
}
/* просьбы с ответом: место в машине, занять объект */
function ask(R, p, k, id, a, now) {
  if (k === 'hide') return hide(R, p, id, a); if (k === 'dir') { p.dir = !!a; if (!ghost(p)) R.ev.push(['dir', p.id, p.dir ? 1 : 0]); return true; }
  if (k === 'stand') { unseat(R, p); return true; } if (!okId(id)) return false; const o = R.objs.get(id);
  if (k === 'free') { if (R.holds.get(id)?.p === p.id) { R.holds.delete(id); R.ev.push(['hold', id, null]); } return true; } if (k === 'claim' || k === 'unclaim' || k === 'share') return land(R, p, k, id, a, o); if (!o) return false;
  if (k === 'hold') { const h = R.holds.get(id); if (rank(p) < 2 || !canEdit(R, p, o) || (h && h.p !== p.id && now < h.t)) return false; if (!h || h.p !== p.id) R.ev.push(['hold', id, p.id]); R.holds.set(id, { p: p.id, t: now + 20000 }); return true; }
  if (k === 'sit' && ghost(p)) return false;
  if (k === 'sit') { const n = Math.trunc(+a) || 0, max = Math.min(12, Number(o.seats) || 0); if (n < 0 || n >= max) return false; let r = R.rides.get(id); if (r && r.seats.has(n) && r.seats.get(n) !== p.id) return false; if (r && r.seats.get(n) === p.id) return true; unseat(R, p); r = R.rides.get(id); if (!r) R.rides.set(id, r = { seats: new Map(), s: null }); r.seats.set(n, p.id); p.ride = id; R.ev.push(['seats', id, seatsOf(r)]); return true; }
  return false;
}

/* роль изменилась: всем видимая, самому человеку настоящая */
const told1 = p => { if (!ghost(p)) p.R.ev.push(['role', p.id, shown(p), look(p.R.w, shown(p))]); const w = wpub(p.R.w, p); (p.gq ||= []).push(['~me', { ...priv(p), key: w.key, code: w.code }]); signal(p); };
/* хозяин может не показывать, что он хозяин (rank), или стать невидимкой (ghost). Администратор платформы в чужом мире виден всегда */
const hideOk = (p, k) => !k || (p.R.w.uid === p.uid && ['rank', 'ghost'].includes(k)) || (k === 'rank' && p.role === 'helper' && !(p.boss && p.R.w.uid !== p.uid));
function hide(R, p, k, as) {
  k = k || ''; if (!hideOk(p, k)) return 'Скрываться может только хозяин сервера'; if (limited('hide' + p.id, 12, 60000)) return 'Слишком часто'; const name = k === 'rank' && line(as, 24) || one('SELECT name FROM members WHERE w=? AND uid=?', R.id, p.uid)?.name || p.name, was = p.hide || '', re = name !== p.name || k === 'ghost' || was === 'ghost';
  if (re && was !== 'ghost') R.ev.push(['leave', p.id, '']); p.hide = k; p.as = k === 'rank' && as ? name : ''; p.name = name; delete R.mv[p.id];
  if (k === 'ghost') { unseat(R, p); try { voice?.drop(p); } catch (e) { console.error('dom-voice', e.message); } p.doing = null; for (const [i, h] of R.holds) if (h.p === p.id) { R.holds.delete(i); R.ev.push(['hold', i, null]); } for (const o of [...R.objs.values()]) if (o.held === p.id) { const n = { ...o }; delete n.held; store(R, n); op(R, 'patch', o.id, { held: null }, '', 0); } } else if (re) R.ev.push(['join', pub(p)]);
  if (k !== 'ghost') try { voice?.back(p); } catch (e) { console.error('dom-voice', e.message); } try { phone?.came(p); } catch (e) { console.error('dom-phone', e.message); } told1(p); keep(p); return true;
}
/* занять участок, освободить, пустить друга; ответ true или причина словами */
function land(R, p, k, id, a, o) {
  const m = /^c:(-?\d{1,4}),(-?\d{1,4})$/.exec(id); if (!m) return 'Такого участка нет'; if (rank(p) < 2) return 'В этом мире вы гость: строить может только приглашённый строитель'; const boss = rank(p) >= 3; if (limited('land' + p.id, 60, 60000)) return 'Слишком часто'; const set = (n, f) => { store(R, n); if (o) op(R, 'patch', id, f, p.id, 0); else op(R, 'put', n, p.id, 0); voice?.land(R, id, k, Array.isArray(a) ? a[0] : ''); return true; };
  if (k === 'claim') {
    const zf = typeof a === 'string' && isF(a) ? a : null, was = o?.own === p.uid, c = `${+m[1]},${+m[2]}`; if (typeof a === 'string' && a && !zf) return 'Не подошло'; if (was && (a === undefined || a === null)) return true; if (o?.own && !was) return `Этот участок уже занят: ${o.ownName || 'другой игрок'}`; let n = 0, ar = areaOf({ zf }); const at = () => ({ zf });
    const more = !was || ar > areaOf(o); if (!boss && (!was || zf !== (o.zf || null))) for (const x of R.objs.values()) { if (more && x.own === p.uid && x.id !== id && (++n >= LIM.cellsN || (ar += areaOf(x)) > LIM.cells * 1024)) return `Можно занять до ${LIM.cells} участков 64 на 64 метра`; if (x.by !== p.uid && !x.id.startsWith('c:') && (x.lock || R.w.edit === 'own') && cellsOf(x.id, x, q => q === c ? at() : null).has(c) && !(was && cellsOf(x.id, x, q => q === c ? o : null).has(c))) return `Здесь уже построил ${x.byName || 'другой игрок'}`; }
    if (!o && R.objs.size >= LIM.objs) return 'В мире уже слишком много предметов'; if (!was) hist(R, p, 'claim', 'занимает участок'); const f = { own: p.uid, ownName: p.name, ...(zf || o?.zf ? { zf } : {}) }, n2 = o ? { ...o, ...f } : { id, k: 'cell', ...f, by: p.uid, byName: p.name, at: Date.now() }; if (!zf) delete n2.zf; return set(n2, f);
  }
  if (!o?.own) return 'Участок свободен'; if (o.own !== p.uid && !boss) return 'Это может только хозяин района'; const c = { ...o };
  if (k === 'unclaim') { const F = [...OWN, 'dn', 'dd', 'col']; for (const x of F) delete c[x]; return set(c, Object.fromEntries(F.map(x => [x, null]))); }
  const u = Array.isArray(a) ? a[0] : '', L = (o.with || []).filter(x => x !== u); if (typeof u !== 'string' || !/^[ug]\w{1,20}$/.test(u)) return 'Такого человека нет'; if (!a[1] && voice?.held(o.own, u)) return 'Ваш сквад строит здесь вместе с вами. Выключить это можно в окне сквада'; if (a[1]) L.push(u); if (L.length > 20) return 'Слишком много людей'; c.with = L; return set(c, { with: L });
}

/* голос, сквады, передача участков. Без этого файла мир работает как раньше */
let voice = null, phone = null, CX = null; try { const newC = () => { for (;;) { const c = newCode(); if (!one("SELECT 1 FROM sqlite_master WHERE name='squads'") || !one('SELECT 1 FROM squads WHERE code=?', c)) return c; } }; voice = require('./dom-voice.js')(CX = { SID, ROOMS, H, db, run, one, all, tx, bad, line, rnd, num, limited, guard, rank, need, body, json, raw, worldOf, roleIn, op, store, soon, hist, signal, code: newC, ipOf, LIM, areaOf, whoOf, tokOf, guestOf, may, adopt }); } catch (e) { console.error('dom-voice не загрузился', e.message); }
try { if (CX) phone = require('./dom-phone.js')(CX); } catch (e) { console.error('dom-phone не загрузился', e.message); }

const srv = http.createServer(async (q, s) => {
  const o = q.headers.origin || ''; s.setHeader('Vary', 'Origin'); if (ORIGINS.includes(o) || (process.env.DOM_DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o))) s.setHeader('Access-Control-Allow-Origin', o);
  s.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); s.setHeader('Access-Control-Allow-Headers', 'Content-Type,Content-Encoding,Authorization,X-Dom-Vid,X-Dom-Sid'); s.setHeader('Access-Control-Max-Age', '7200'); if (q.method === 'OPTIONS') { s.writeHead(204); return s.end(); }
  lastUse = Date.now();
  try {
    const u = new URL(q.url, 'http://x'), a = u.pathname.replace(/^\/api\/dom\/net\//, '').split('/');
    if (q.method === 'GET' && a[0] === 'asset' && a.length === 3) { const r = one('SELECT data FROM assets WHERE w=? AND h=?', a[1], a[2]); if (!r) throw bad(404, 'Модели нет'); const z = Buffer.from(r.data), gz = /gzip/.test(q.headers['accept-encoding'] || ''), b = gz ? z : await gunzip(z); s.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Length': b.length, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) }); return s.end(b); }
    if (q.method === 'GET' && a[0] === 'cover' && a.length === 2) { const r = one("SELECT cover FROM worlds WHERE id=? AND del=0", a[1]); if (!r?.cover) throw bad(404, 'Картинки нет'); const b = Buffer.from(r.cover); s.writeHead(200, { 'Content-Type': b[0] === 0xff ? 'image/jpeg' : 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }); return s.end(b); }
    const f = Object.hasOwn(H, q.method + ' ' + a[0]) && a.length === 1 ? H[q.method + ' ' + a[0]] : null; if (!f) throw bad(404, 'Такого адреса нет'); await f(q, s);
  } catch (e) {
    if (!q.complete) await new Promise(ok => { const t = setTimeout(ok, 5000), f = () => { clearTimeout(t); ok(); }; q.once('end', f); q.once('close', f); q.resume(); });
    if (!e.http) console.error('dom-net', q.method, q.url.split('?')[0], e); if (!s.headersSent) json(q, s, { error: e.http ? e.message : 'Ошибка сервера' }, e.http || 500).catch(() => {}); else s.end(); }
});
srv.keepAliveTimeout = 65000; srv.requestTimeout = 120000;
srv.listen(+process.env.DOM_NET_PORT || 0, '127.0.0.1', () => { const port = srv.address().port; if (process.send) process.send({ port }); else console.log('Онлайн-мир: http://127.0.0.1:' + port); });
process.on('message', m => { if (m && m.bye) setTimeout(() => stop(0), 300); if (m && m.dom != null) domPort = m.dom; }); if (process.send) process.on('disconnect', () => stop(0));
process.on('SIGTERM', () => stop(0)); process.on('SIGINT', () => stop(0)); process.on('unhandledRejection', e => console.error('dom-net: необработано', e));
