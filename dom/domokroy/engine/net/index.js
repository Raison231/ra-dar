// Онлайн-мир: вход, общие объекты, игроки, машины. Один и тот же объект net работает с сервером и без него (join('local')).
// Договор для соседей: update-2027/online.md. Здесь нет ни three.js, ни страницы.
import { clean, hashOf, rid, merge, tidy, Track, box } from './util.js';
import { Peers } from './peer.js';
import { cellsOf, cellsAt, diff } from './zones.js';

const P = () => globalThis.DOMP, on = () => !!P()?.on, ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* приватное окно */ } } };
const guest = () => { let g = ls.get('dom.net.g'); if (!g) ls.set('dom.net.g', g = rid(28)); return g; };
const api = (m, p, b) => P().call(m, '/net/' + p, b), isLocal = id => id === 'local' || String(id).startsWith('local:'), now = () => performance.now();
const fail = (m, code) => Object.assign(new Error(m), { code });
export const guestName = v => v === undefined ? ls.get('dom.net.name') || '' : ls.set('dom.net.name', v);

/* ---------- список миров ---------- */
const lw = w => ({ id: w.id, name: w.name, local: true, role: 'owner', online: 0, access: 'private', upd: w.upd, cover: w.cover || '', meta: w.meta, about: w.about || '', mods: w.meta?.mods ?? null, my: w.you?.at || w.upd || 0, time: Math.round((w.played || 0) / 60), n: w.objects?.length || 0, people: 1, who: [] });
export const worlds = {
  get on() { return on(); },
  async local() { return (await box.all('worlds')).filter(w => w.list !== 0).map(lw).sort((a, b) => b.upd - a.upd); },
  async list() { const local = await worlds.local(); if (!on()) return { me: null, mine: [], recent: [], open: [], local }; let r; try { r = await api('POST', 'list', { gt: guest() }); } catch (e) { if ((e.status || e.code) !== 404) throw e; r = await api('GET', 'worlds'); } const full = w => ({ ...w, cover: w.cover && P().api + w.cover }); return { ...r, mine: r.mine.map(full), recent: r.recent.map(full), open: r.open.map(full), local }; },
  /* local: true или нет сервера: мир только в этом браузере */
  async create({ name, meta = {}, objects = [], local, access, join, edit, about, max, roles, mods, motd } = {}) {
    if (!local && on()) return api('POST', 'worlds', { act: 'create', name, meta, objects, access, join, edit, about, max, roles, mods, motd });
    const id = 'local:' + rid(8); await box.set('worlds', id, { id, name: name || 'Мой мир', about: about || '', meta: mods ? { ...meta, mods } : meta, objects: objects.map(o => ({ ...o, id: o.id || rid(7), by: 'me' })), upd: Date.now() }); return lw(await box.get('worlds', id));
  },
  async remove(id) { if (isLocal(id)) return box.del('worlds', id); return api('POST', 'worlds', { act: 'remove', id }); },
  async copy(id, name) { if (isLocal(id)) { const w = await box.get('worlds', id); return this.create({ ...w, name: name || w.name + ', копия', local: true }); } return api('POST', 'worlds', { act: 'copy', id, name }); },
  peek: (id, key) => api('POST', 'peek', { id, key, gt: guest() }),
  set: async (id, f) => { if (isLocal(id)) { const w = await box.get('worlds', id); if (!w) throw fail('Такого мира нет'); for (const k of ['name', 'about']) if (f[k] !== undefined) w[k] = f[k]; if (f.mods !== undefined) w.meta = merge(w.meta || {}, { mods: f.mods }); await box.set('worlds', id, w); return lw(w); } return api('POST', 'worlds', { ...f, act: 'set', id }); }, members: id => api('POST', 'worlds', { act: 'members', id }).then(r => r.list), role: (id, uid, role) => api('POST', 'worlds', { act: 'role', id, uid, role }),
  /* вход по короткому коду: { id, key } */
  byCode: code => api('POST', 'code', { code }), find: async code => { const r = await api('POST', 'code', { code }); return { ...await worlds.peek(r.id, r.key), key: r.key }; },
  async log(id, { before } = {}) { if (isLocal(id)) { const L = (await box.get('worlds', id))?.hist || []; return { list: [...L].reverse().filter(x => !before || x.id < before) }; } return api('POST', 'worlds', { act: 'log', id, before, gt: guest() }); }, history: (id, o) => worlds.log(id, o).then(r => r.list), forget: id => api('POST', 'worlds', { act: 'forget', id, gt: guest() }),
  kick: (id, uid) => api('POST', 'worlds', { act: 'kick', id, uid }),
  versions: id => api('POST', 'worlds', { act: 'versions', id }).then(r => r.list), restore: (id, at) => api('POST', 'worlds', { act: 'restore', id, at }),
  async cover(id, cover) { if (isLocal(id)) { const w = await box.get('worlds', id); if (w) await box.set('worlds', id, { ...w, cover }); return; } return api('POST', 'worlds', { act: 'cover', id, cover }); },
  /* одиночный мир → общий: вместе с рецептами */
  async publish(id, opt = {}) { const w = await box.get('worlds', id); if (!w) throw fail('Такого мира нет'); const r = await api('POST', 'worlds', { act: 'create', name: w.name, ...opt, meta: w.meta, objects: w.objects }), n = await join(r.id); try { const t = JSON.stringify(w.objects) + JSON.stringify(w.meta); for (const h of new Set(t.match(/\bh[0-9a-f]{24}\b/g) || [])) { const a = await box.get('assets', h); if (a) await n.asset(a); } if (w.you?.f && Object.keys(w.you.f).length) { n.keep(w.you.f); await new Promise(f => setTimeout(f, 600)); } } finally { n.close(); } return r; },
  all: () => api('GET', 'all'),
};
export function parseLink(h = location.hash) { const m = /^#?mir-(local(?::[\w-]+)?|[\w-]+)(?:\.([\w-]+))?/.exec(decodeURIComponent(h)); return m ? { id: m[1], key: m[2] || '' } : { id: '', key: '' }; }
export const linkOf = w => `${location.href.split('#')[0]}#mir-${w.id}${w.access === 'private' && w.key ? '.' + w.key : ''}`;

/* ---------- общее для обоих видов ---------- */
const RANK = { guest: 1, builder: 2, helper: 3, owner: 4 }, SYS = ['id', 'by', 'byName', 'at'], CAN = ['build', 'edit', 'dig', 'meta', 'kick', 'invite'], HAS = { guest: [], builder: ['build', 'dig'], helper: CAN, owner: CAN };
const DIR = 'dom.net.direct', direct = () => { try { return localStorage.getItem(DIR) === '1'; } catch { return false; } };
const num = x => typeof x === 'number' && Number.isFinite(x), pose = s => s && typeof s === 'object' && Array.isArray(s.p) && s.p.length === 3 && s.p.every(num) && (s.r == null || num(s.r)) && (s.q == null || (Array.isArray(s.q) && s.q.length === 4 && s.q.every(num))) && num(s.t0);
const fold = (o, [k, , d]) => k === 'put' ? d : k === 'del' ? null : o && merge(o, d), same = (a, b) => { if (!a || !b) return a === b; const A = Object.keys(a).filter(k => a[k] !== undefined && !SYS.includes(k)), B = Object.keys(b).filter(k => b[k] !== undefined && !SYS.includes(k)); return A.length === B.length && A.every(k => a[k] === b[k] || JSON.stringify(a[k]) === JSON.stringify(b[k])); };
class Net {
  constructor() { Object.assign(this, { objects: new Map(), players: new Map(), meta: {}, world: {}, me: {}, chat: [], status: 'on', mine: null, hz: 8, _h: new Map(), _u: [], _seats: new Map(), _rv: new Map(), _hold: new Map(), _ac: new Map(), _g: null, _ride: null }); }
  on(n, f) { let s = this._h.get(n); if (!s) this._h.set(n, s = new Set()); s.add(f); return () => s.delete(f); }
  emit(n, d, x) { for (const f of [...this._h.get(n) || []]) try { f(d, x); } catch (e) { console.error(e); } }
  _status(s, t = '') { if (this.status === s && !t) return; this.status = s; this.emit('status', s, t); }
  /* права: у своих ролей сервера свой набор; слова те же, что проверяет сервер */
  _can(u, k) { return (u === this.me && u.can ? u.can : HAS[u.role] || this.world.roles?.find(r => r.id === u.role)?.can || []).includes(k); }
  _rk(u) { return RANK[u.role] || (['build', 'dig', 'edit'].some(k => this._can(u, k)) ? 2 : 1); }
  can(k, id) { if (k === 'manage') return this.me.role === 'owner'; if (k === 'edit' && id !== undefined) return this._may(this.me, this.objects.get(id)); return this._can(this.me, k); }
  roleOf(u) { const r = this.world.roles?.find(r => r.id === u.role); return { id: u.role, n: u.rn || r?.n || '', c: u.rc || r?.c || '' }; }
  /* набор модов сервера (null: обычный) */
  get mods() { return this.meta.mods ?? null; }
  _own(u, S) { let all = S.size > 0; for (const c of S) { const q = this.objects.get('c:' + c); if (q?.own && q.own !== u.uid && !q.with?.includes(u.uid)) return -1; if (q?.own !== u.uid) all = false; } return all ? 1 : 0; }
  _may(u, o, f) { const r = this._rk(u); if (!o || r < 2) return false; if (r >= 3 || this._can(u, 'edit')) return true; const z = this._own(u, cellsOf(o.id, o, this._at, f)); return z >= 0 && (z > 0 || o.by === u.uid || (this.world.edit === 'all' && !o.lock)); }
  /* районы */
  canAt(x, z, r = 0) { const k = this._rk(this.me); return k >= 3 || this._can(this.me, 'edit') || (k === 2 && this._own(this.me, cellsAt(x, z, r, this._at)) >= 0); }
  get _at() { return c => this.objects.get('c:' + c); }
  _zn(o) { const mine = o.own === this.me.uid; return { id: o.id, own: o.own, ownName: o.ownName || '', with: o.with || [], mine, can: mine || (o.with || []).includes(this.me.uid) || this._can(this.me, 'edit') }; }
  zone(x, z) { const o = this.objects.get(`c:${Math.floor(x / 64)},${Math.floor(z / 64)}`); return o?.own && cellsAt(x, z, 0, this._at).size ? this._zn(o) : null; }
  zones() { return [...this.objects.values()].filter(o => o.own && o.id.startsWith('c:')).map(o => this._zn(o)); }

  /* изменения */
  put(o) { const id = o.id || rid(7), old = this.objects.get(id); if (id.startsWith('c:')) o = { ...o, own: old?.own, ownName: old?.ownName, with: old?.with, sq: old?.sq, zf: old?.zf }; const n = { ...o, id, by: old?.by || this.me.uid, byName: old?.byName || this.me.name, at: Date.now() }; for (const k in n) if (n[k] === undefined) delete n[k]; this._mark(old ? ['put', old] : ['del', id]); this._set(id, n, old, this.me.id); this._op('put', id, n); return id; }
  patch(id, f) { const old = this.objects.get(id); if (!old) return false; f = { ...f }; for (const k of SYS) delete f[k]; if (id.startsWith('c:')) for (const k of ['own', 'ownName', 'with', 'sq', 'zf']) delete f[k]; const back = {}; for (const k in f) { if (f[k] === undefined) f[k] = null; back[k] = old[k] ?? null; } this._mark(['patch', id, back]); this._set(id, merge(old, f), old, this.me.id); this._op('patch', id, f); return true; }
  use(id, f) { const old = this.objects.get(id); if (!old) return false; this._set(id, merge(old, f), old, this.me.id); this._op('use', id, f); return true; }
  del(id) { const old = this.objects.get(id); if (!old) return false; this._mark(['put', old]); this._rm(id, this.me.id); this._op('del', id); return true; }
  setMeta(f) { this.meta = merge(this.meta, f); this.emit('meta', this.meta, f); this._op('meta', '', f); }
  /* несколько изменений одним шагом отмены */
  batch(fn) { if (this._g) return fn(); this._g = []; try { return fn(); } finally { const g = this._g; this._g = null; if (g.length) this._push(g); } }
  _push(g) { this._u.push(g); if (this._u.length > 50) this._u.shift(); }
  _mark(x) { if (this._un) return; if (this._g) return void this._g.push(x); const L = this._u.at(-1), t = now(); if (x[0] === 'patch' && L?.length === 1 && L[0][0] === 'patch' && L[0][1] === x[1] && t - L.t < 700 && Object.keys(x[2]).every(k => k in L[0][2])) { L.t = t; return; } const g = [x]; g.t = t; this._push(g); }
  undo() { const g = this._u.pop(); if (!g) return false; this._un = true; try { for (const [k, a, b] of g.reverse()) { if (k === 'put') this.put(a); else if (k === 'del') this.del(a); else this.patch(a, b); } } finally { this._un = false; } return true; }
  _set(id, obj, old, by) { this.objects.set(id, obj); this.emit('object', { id, obj, old, by, mine: by === this.me.id }); }
  _rm(id, by) { const old = this.objects.get(id); if (!old) return; this.objects.delete(id); this._hold.delete(id); this.emit('remove', { id, old, by }); }
  _all(list) { this.objects.clear(); for (const o of list) this.objects.set(o.id, o); }

  /* машины */
  seats(id) { return this._seats.get(id) || {}; }
  seatOf(pid = this.me.id) { for (const [id, s] of this._seats) for (const k in s) if (s[k] === pid) return { id, seat: +k }; return null; }
  ride(id) { const s = this.seats(id); if (s[0] === this.me.id) return this._ride; const t = this._rv.get(id); return s[0] != null && t ? t.at(now(), 1000 / this.hz) : null; }
  drive(s) { if (this.seatOf()?.seat !== 0) return false; this._ride = tidy(s); this._sendV?.(); return true; }
  _seat(id, s) { if (Object.keys(s).length) this._seats.set(id, s); else this._seats.delete(id); if (s[0] == null) this._rv.delete(id); this.emit('seats', { id, seats: s }); }
  _stop() { const s = this.seatOf(); if (!s) return null; const v = s.seat === 0 && this._ride, o = this.objects.get(s.id); this._ride = null; const n = { ...this.seats(s.id) }; delete n[s.seat]; if (v && o) { const f = { p: v.p }; if (v.r != null) f.r = v.r; if (v.q) f.q = v.q; this._set(s.id, { ...o, ...f }, o, this.me.id); } this._seat(s.id, n); return s; }
  holder(id) { const p = this._hold.get(id); return p == null ? null : p === this.me.id ? this.me : this.players.get(p) || null; }
  /* своё в этом мире, идёт за аккаунтом: net.keep({ slots: [...] }), читать net.mine?.f.slots */
  keep(f) { const m = this.mine ||= { f: {} }; m.f = merge(m.f || {}, f); this.emit('mine', m); this._keep(f); }
  act(k, d = null) { this.emit('act', { id: this.me.id, k, d, me: true }); this._act?.(k, d); }
  async getAsset(h) { let p = this._ac.get(h); if (!p) { p = this._get(h); this._ac.set(h, p); p.catch(() => this._ac.delete(h)); if (this._ac.size > 300) this._ac.delete(this._ac.keys().next().value); } return p; }
}

/* ---------- без сервера ---------- */
class Local extends Net {
  constructor(id, w) { super(); this.w = w; this.world = { id, name: w.name, owner: { uid: 'me', login: '', name: 'Я' }, access: 'private', join: 'builder', edit: 'all', local: true, roles: [] }; this.me = { id: 'me', uid: 'me', name: P()?.user?.name || guestName() || 'Я', color: '#2E86AB', role: 'owner', guest: false }; this.meta = w.meta || {}; this.mine = w.you ? { ...w.you, time: Math.round((w.played || 0) / 60) } : null; this.pt = now(); this.iv = setInterval(() => { if (this.mv) this._save(); }, 10000); this._all((w.objects || []).map(o => o.held ? { ...o, held: 'me' } : o)); this._bye = () => this._save(); addEventListener('pagehide', this._bye); }
  _op(k, id, o) { if (k === 'put' && ['house', 'car'].includes(o?.k) && !this._un) this.log(`ставит ${o.n ? `«${o.n}»` : o.k === 'car' ? 'технику' : 'дом'}`); clearTimeout(this.t); this.t = setTimeout(() => this._save(), 800); }
  _keep() { this._op(); } log(t) { const L = this.w.hist ||= [], a = L.at(-1); if (a && a.t === t && Date.now() - a.at < 6e5) { a.n++; a.at = Date.now(); } else L.push({ id: (a?.id || 0) + 1, at: Date.now(), uid: 'me', name: this.me.name, k: 'log', t, n: 1 }); if (L.length > 200) L.shift(); }
  async _save() { clearTimeout(this.t); this.t = null; this.mv = false; const s = this.me.s, t = now(); this.w.played = (this.w.played || 0) + Math.round((t - this.pt) / 1000); this.pt = t; this.w.you = { ...(this.mine || { f: {} }), ...(s?.p ? { p: s.p, r: s.r || 0, m: s.m, w: s.w } : {}), ride: this.seatOf(), at: Date.now() }; const o = await box.get('worlds', this.world.id); await box.set('worlds', this.world.id, { ...this.w, cover: o?.cover || this.w.cover, id: this.world.id, meta: this.meta, objects: [...this.objects.values()], upd: Date.now() }); }
  move(s) { this.me.s = merge(this.me.s || {}, s); this.mv = true; } at() { return null; } doing(d) { this.me.doing = d; }
  say(t) { const m = { id: 'me', name: this.me.name, color: this.me.color, t, at: Date.now() }; this.chat.push(m); this.emit('chat', m); }
  async sit(id, seat = 0) { const o = this.objects.get(id); if (!o || !(seat < (o.seats || 0))) return false; this._stop(); this._seat(id, { [seat]: 'me' }); return true; }
  leave() { if (this._stop()) this._op(); } async hold(id) { return this.objects.has(id); } free() {} link() { return null; } async hide() { return 'В одиночном мире вас и так никто не видит'; } direct() { return false; }
  async claim(i, j, zf) { const id = `c:${i},${j}`, o = this.objects.get(id) || { id, k: 'cell', p: [i * 64, 0, j * 64], by: 'me' }; this._set(id, { ...o, own: 'me', ownName: this.me.name, zf: zf || undefined }, this.objects.get(id), 'me'); this._op(); return true; }
  async unclaim(i, j) { const id = `c:${i},${j}`, o = this.objects.get(id); if (!o) return false; const { own, ownName, with: w, zf, dn, dd, col, ...n } = o; void [own, ownName, w, zf, dn, dd, col]; this._set(id, n, o, 'me'); this._op(); return true; } async share() { return true; }
  async asset(r) { const c = clean(r), h = await hashOf(JSON.stringify(c)); if (!await box.get('assets', h)) await box.set('assets', h, c); return h; }
  async _get(h) { const a = await box.get('assets', h); if (!a) throw fail('Модели нет'); return a; }
  close() { clearInterval(this.iv); if (this.t || this.mv) this._save(); removeEventListener('pagehide', this._bye); }
}

/* ---------- с сервером ---------- */
/* перезагрузили страницу: сервер узнаёт ту же вкладку и сразу освобождает прежнее место, чтобы вернуть человека туда же */
const tab = { get(id) { try { const [w, sid] = (sessionStorage.getItem('dom.net.tab') || '').split(' '); return w === id ? sid : undefined; } catch { return undefined; } }, set(id, sid) { try { sessionStorage.setItem('dom.net.tab', id + ' ' + sid); } catch { /* нет хранилища */ } } };
class Remote extends Net {
  constructor(id, o) { super(); this.id = id; this.o = o; this.q = 0; this.pend = new Map(); this.out = []; this.x = []; this.wait = new Map(); this.A = []; this.C = []; this.T = new Map(); this.last = 0; this.dead = false; this.hc = new Map(); this.sh = new Map(); this.pq = new Map(); this.late = new Map(); this.lg = []; this.n0 = 0; this.seen = new Set(); this.G = []; this.fo = []; this.ms = 0; this.net2 = new Peers(this, (to, d) => { this.G.push([to, d]); this.pump(); }, (id, m) => this._near(id, m)); this.st2 = setInterval(() => this._stale(), 1000); this._bye = e => { if (e.persisted) return; this.close(); }; addEventListener('pagehide', this._bye); }
  async enter(again) {
    const r = await api('POST', 'join', { id: this.id, key: this.o.key, name: this.o.name || guestName(), gt: guest(), old: this.sid || tab.get(this.id), pid: this.me.id, again: again ? 1 : 0, dir: direct() ? 1 : 0 });
    this.sid = r.sid; tab.set(this.id, r.sid); this.me = { ...this.me, ...r.me }; this._load(r); this.chat = r.chat; if (!again) this.mine = r.mine || null; if (again) { this.x = []; for (const [k, f] of this.wait) f(false); this.wait.clear(); this._resend(); if (this.ld) this.D = this.ld; this.S = this.ls; this.emit('reset'); this.emit('role', this.me); } this.live(); return this;
  }
  _load(r) {
    this.sh.clear(); this.late.clear(); this.lg = []; this.n = this.n0 = r.n; this.world = { ...r.world, local: false }; this.meta = r.meta; this._all(r.objects); this.hz = r.hz; this._people(r.players); this._rides(r.rides); this._hold = new Map(Object.entries(r.holds || {}));
  }
  _resend() { /* своё неотправленное кладём поверх свежего мира */ for (const [k, id, d] of this.out) { const o = this.objects.get(id); if (k === 'put') this.objects.set(id, d); else if (k === 'del') this.objects.delete(id); else if (k === 'meta') this.meta = merge(this.meta, d); else if (o) this.objects.set(id, merge(o, d)); } }
  _people(l) { const ids = new Set(l.map(p => p.id)); for (const id of [...this.players.keys()]) if (!ids.has(id)) this._left(id); for (const p of l) if (p.id !== this.me.id) { const o = this.players.get(p.id); if (o) Object.assign(o, p); else { this.players.set(p.id, p); if (this.up) this.emit('join', p); } if (p.s) this._trk(p.id).push(p.s, now(), 1000 / this.hz); } }
  _left(id, why) { const p = this.players.get(id); this.players.delete(id); this.T.delete(id); if (p) this.emit('leave', p, why); }
  _trk(id) { let t = this.T.get(id); if (!t) this.T.set(id, t = new Track()); return t; }
  _rides(r = {}) { const had = [...this._seats.keys()]; for (const id in r) { this._seat(id, r[id].seats); if (r[id].s) this._pose(id, r[id].s); } for (const id of had) if (!(id in r)) this._seat(id, {}); if (!this.seatOf()) this._ride = null; }
  _pose(id, s) { let t = this._rv.get(id); if (!t) this._rv.set(id, t = new Track()); t.push(s, now(), 1000 / this.hz); }

  /* вниз: поток строк */
  async live() {
    if (this.dead) return; const my = this.run = {}, c = this.ctl = new AbortController(); let beat = now(), got = false; const once = this.once, dog = setInterval(() => { const t = now() - beat; if (!got && !once && t > 7000) { this.once = true; c.abort(); } else if (t > 30000) c.abort(); }, 1000);
    try {
      const r = await fetch(P().api + '/api/dom/net/live', { method: 'POST', body: JSON.stringify({ sid: this.sid, n: this.n, ...(once ? { once: 1 } : {}) }), signal: c.signal }); if (r.status === 410) { clearInterval(dog); return this._again(); } if (!r.ok || !r.body) throw 0;
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; this.try = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; if (this.run !== my) return; beat = now(); got = true; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1); if (s) { this._in(JSON.parse(s)); if (this.dead) return; } } }
    } catch { /* связь пропала: ниже пробуем снова */ } finally { clearInterval(dog); }
    if (this.dead || this.run !== my) return; if (this.once && (got || !once)) return this.live(); this.up = false; this._status('lost', 'Связь пропала, возвращаю'); this._retry(() => this.live());
  }
  _retry(f) { clearTimeout(this.rt); this.try = (this.try || 0) + 1; this.rt = setTimeout(f, Math.min(10000, 300 * 2 ** this.try) * (.7 + Math.random() * .6)); }
  async _again() { if (this.dead || this.ing) return; this.ing = true; this.run = null; this.up = false; this._status('lost', 'Связь пропала, возвращаю'); try { await this.enter(true); this.ing = false; this.pump(); } catch (e) { this.ing = false; if ([401, 403, 404].includes(e.status || e.code)) return this._end(e.message); this._retry(() => this._again()); } }
  _end(why) { if (this.dead) return; this.dead = true; this._clear(); this._status('off', why); }
  _in(m) {
    if (m.bye) return this._end(m.bye); if (m.reset) return this._fresh(); if (m.g) return void (m.g[0] === '~vo' ? this.emit('voice', m.g[1]) : m.g[0] === '~ph' ? this.emit('phone', m.g[1]) : m.g[0] === '~me' ? this._self(m.g[1]) : this.net2.signalIn(m.g[0], m.g[1])); if (m.pl) { this._people(m.pl); this.up = true; this._status('on'); this.pump(); }
    for (const x of m.o || []) { if (x[0] <= this.n) continue; this.n = x[0]; this.lg.push(x); x.t = now(); this._apply(x); const L = x[1] === 'put' && this.late.get(x[2].id); if (L) { this.late.delete(x[2].id); for (const [k, d] of L) this._redo(x[2].id, k, d); } } if (m.pl) { this._rides(m.rides); this._hold = new Map(Object.entries(m.holds || {})); }
    const t = now(), g = 1000 / this.hz; for (const id in m.m || {}) { const p = this.players.get(id); if (p) { p.s = m.m[id]; this._trk(id).push(p.s, t, g); } } for (const id in m.v || {}) if (this.seats(id)[0] !== this.me.id) this._pose(id, m.v[id]); for (const e of m.e || []) this._ev(e); if (m.n > this.n) this.n = m.n;
  }
  async _fresh() { const sid = this.sid; for (let i = 0; i < 5 && !this.dead && sid === this.sid; i++) try { const r = await this._post('snap', {}); this._load(r); this.chat = r.chat; this.pend.clear(); this._resend(); this.up = true; this._status('on'); this.emit('reset'); return; } catch (e) { if (e.code === 410) return this._again(); await new Promise(f => setTimeout(f, 1000 * (i + 1))); } }
  _apply([, k, a, b, c, d]) { if (k === 'patch' && b) this.emit('sure', { id: a, f: b, by: c }); // порядок сервера, свои изменения тоже
    if (k === 'meta') { const q = c; if (b === this.me.id && q) return; this.meta = merge(this.meta, a); return this.emit('meta', this.meta, a); }
    const id = k === 'put' ? a.id : a, by = k === 'patch' ? c : b, q = k === 'patch' ? d : c, pe = this.pend.get(id), mine = by === this.me.id && q > 0;
    if (mine) { if (pe && pe.q <= q) this.pend.delete(id); if (k === 'put' && !(pe && pe.q > q)) { const o = this.objects.get(id); if (o) Object.assign(o, { by: a.by, byName: a.byName, at: a.at }); } const sh = this.sh.get(id); if (sh) sh.base = fold(sh.base, [k, id, k === 'put' ? a : k === 'patch' ? b : null]) || null; return; }
    if (q > 0) this.pq.set(by, Math.max(q, this.pq.get(by) || 0)); const sh = this.sh.get(id), f = k === 'put' ? a : k === 'patch' ? b : null;
    if (sh) { sh.base = fold(sh.base, [k, id, f]) || null; sh.ops = sh.ops.filter(o => !(o[4] === by && q > 0 && o[3] <= q)); if (!sh.ops.length) this.sh.delete(id); return this._show(id, sh.ops.reduce(fold, sh.base), by); }
    if (k === 'del') { this.pend.delete(id); return this._rm(id, by); } const old = this.objects.get(id); if (k === 'patch' && !old) return; this._show(id, fold(old, [k, id, f]), by, k === 'put');
  }
  /* показать новое состояние объекта, не трогая своё неподтверждённое */
  _show(id, n, by, force) { const old = this.objects.get(id), pe = this.pend.get(id); if (!n) { if (pe) return; return this._rm(id, by); } if (pe && !pe.f) return; if (pe && old) { n = { ...n }; for (const x of pe.f) if (old[x] === undefined) delete n[x]; else n[x] = old[x]; } for (const x in n) if (n[x] === undefined) delete n[x]; if (!force && same(old, n)) { Object.assign(old, { by: n.by, byName: n.byName, at: n.at }); return; } this._set(id, n, old, by); }
  /* пришло напрямую от игрока: сразу показываем, сервер подтвердит следом */
  _near(pid, m) {
    const P = this.players.get(pid); if (!P) return; const t = now(), g = 1000 / this.hz; if (pose(m.s) && JSON.stringify(m.s).length < 1500) { const s = clean(m.s); P.s = s; this._trk(pid).push(s, t, g); } if (Array.isArray(m.v) && pose(m.v[1]) && JSON.stringify(m.v[1]).length < 1500 && this.seats(m.v[0])[0] === pid) this._pose(m.v[0], clean(m.v[1]));
    if (Array.isArray(m.a) && typeof m.a[0] === 'string' && num(m.a[2]) && JSON.stringify(m.a).length < 1200) this._seen(pid, m.a[2]) || this.emit('act', { id: pid, k: m.a[0].slice(0, 30), d: clean(m.a[1] ?? null), me: false });
    for (const o of Array.isArray(m.o) ? m.o.slice(0, 200) : []) { if (!Array.isArray(o) || typeof o[1] !== 'string' || !num(o[3]) || o[3] <= (this.pq.get(pid) || 0)) continue; const [k, id] = o, cur = this.objects.get(id), d = k === 'del' ? null : o[2] && typeof o[2] === 'object' && !Array.isArray(o[2]) ? clean(o[2]) : 0; if (d === 0 || !this._trust(P, k, id, d, cur)) continue; if (k === 'put') Object.assign(d, { id, by: cur?.by || P.uid, byName: cur?.byName || P.name, at: Date.now() }); else if (d) for (const x of SYS) delete d[x]; let sh = this.sh.get(id); if (!sh) this.sh.set(id, sh = { base: cur || null, ops: [] }); const last = sh.ops.at(-1); if (last && last[4] === pid && last[0] === 'patch' && k !== 'put' && k !== 'del') { last[2] = { ...last[2], ...d }; last[3] = o[3]; } else sh.ops.push([k === 'use' ? 'patch' : k, id, d, o[3], pid]); sh.t = t; this._show(id, fold(cur, [k === 'use' ? 'patch' : k, id, d]), pid); }
  }
  _trust(P, k, id, d, cur) { if (k === 'use') return !!cur && Object.keys(d).every(x => /^u_[\w-]{1,24}$/.test(x) || cur.use?.includes(x)); if (this._rk(P) < 2 || id.startsWith('c:') && ('own' in (d || {}) || 'zf' in (d || {}))) return false; const f = diff(id, k, d, cur); if (k === 'put') return (!cur || this._may(P, cur, f)) && this._may(P, { ...d, id, by: P.uid }, f); if (!cur || !this._may(P, cur, f)) return false; return k === 'del' || (k === 'patch' && this._may(P, { ...merge(cur, d), id, by: P.uid }, f)); }
  _seen(pid, n) { const k = pid + ':' + n; if (this.seen.has(k)) return true; this.seen.add(k); if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value); return false; }
  /* сервер так и не подтвердил: возвращаем, как у него */
  _stale() { const t = now(); while (this.lg.length && t - this.lg[0].t > 20000) this.lg.shift(); for (const [id, sh] of this.sh) if (t - sh.t > 6000) { this.sh.delete(id); if (this.late.delete(id)) this.pend.delete(id); this._show(id, sh.base, ''); } }
  /* напрямую: правки до 30 раз в секунду, повторные по одному объекту склеены */
  _fastOp(k, id, d, q) { if (!this.net2.n) return; const L = this.fo.findLast(o => o[1] === id); if (L && k === L[0] && (k === 'patch' || k === 'use')) { L[2] = { ...L[2], ...d }; L[3] = q; } else this.fo.push([k, id, d, q]); this.ft ||= setTimeout(() => { this.ft = 0; const A = this.fo; this.fo = []; let b = [], n = 0; for (const o of A) { const l = JSON.stringify(o).length; if (l > 20000) continue; if (n + l > 40000 || b.length > 150) { this.net2.send({ o: b }); b = []; n = 0; } b.push(o); n += l; } if (b.length) this.net2.send({ o: b }); }, 30); }
  _fast() { const N = this.net2, k = N.n; if (!k || !(this.F || this.FV)) { this.F = this.FV = null; return; } const w = (this.fl || 0) + 1000 / (k < 5 ? 30 : k < 8 ? 20 : 14) - now(); if (w > 1) { this.fgt ||= setTimeout(() => { this.fgt = 0; this._fast(); }, w); return; } this.fl = now(); const t0 = Math.round(this.fl), m = {}; if (this.F) m.s = { ...this.F, t0 }; const id = this.FV && this.seatOf()?.id; if (id) m.v = [id, { ...this.FV, t0 }]; this.F = this.FV = null; N.send(m, 1); }
  /* прямая связь: в мирах по ссылке всегда, в открытых только между теми, кто сам её включил (видны сетевые адреса) */
  p2p(id) { if (this.me.hide === 'ghost') return false; return this.world.access !== 'open' || (direct() && !!this.players.get(id)?.dir); }
  direct(on) { if (on !== undefined && !!on !== direct()) { try { localStorage.setItem(DIR, on ? '1' : '0'); } catch { /* нет хранилища */ } this._ask('dir', '', on ? 1 : 0); } return direct(); }
  /* хозяин: '' виден как есть, 'rank' обычный строитель (можно под другим именем), 'ghost' невидимка; ответ true или причина */
  async hide(k = '', name = '') { const r = await this._ask('hide', k, name); return r === false ? 'Нет связи с сервером' : r; }
  link(id) { const ms = this.net2.ms(id); return ms !== null ? { via: 'p2p', ms } : { via: 'server', ms: Math.round(this.ms) }; }
  async _cell(k, i, j, a) { const r = await this._ask(k, `c:${i},${j}`, a); return r === false ? 'Нет связи с сервером' : r; }
  claim(i, j, zf) { return this._cell('claim', i, j, zf); } unclaim(i, j) { return this._cell('unclaim', i, j); } share(i, j, uid, on = true) { return this._cell('share', i, j, [uid, on ? 1 : 0]); }
  _self(f) { const { key, code, ...me } = f; Object.assign(this.me, { rn: undefined, rc: undefined }, me); Object.assign(this.world, { key, code }); if (me.hide === 'ghost') this.net2.reset(); this.emit('role', this.me); }
  _ev([k, a, b, c, n]) {
    if (k === 'join') { if (a.id !== this.me.id && !this.players.has(a.id)) { this.players.set(a.id, a); this.emit('join', a); } } else if (k === 'leave') this._left(a, b); else if (k === 'away') { const p = this.players.get(a); if (p) { p.away = b; this.emit('away', p); } }
    else if (k === 'doing') { const p = this.players.get(a); if (p) { p.doing = b; this.emit('doing', p); } } else if (k === 'act') { if (a !== this.me.id && !(n && this._seen(a, n))) this.emit('act', { id: a, k: b, d: c, me: false }); } else if (k === 'chat') { this.chat.push(a); if (this.chat.length > 60) this.chat.shift(); this.emit('chat', a); }
    else if (k === 'seats') { const me = this.seatOf(); this._seat(a, b); if (me?.id === a && !Object.values(b).includes(this.me.id)) this._ride = null; } else if (k === 'hold') { b == null ? this._hold.delete(a) : this._hold.set(a, b); this.emit('hold', { id: a, by: b }); }
    else if (k === 'role') { const own = a === this.me.id; if (own && this.me.can) return; const p = own ? this.me : this.players.get(a); if (p) { Object.assign(p, { role: b, rn: c?.rn, rc: c?.rc }); this.emit('role', p); } } else if (k === 'dir') { const p = this.players.get(a); if (p) p.dir = b; } else if (k === 'world') { Object.assign(this.world, a); this.emit('world', this.world); } else if (k === 'reset') this._fresh();
  }

  /* вверх: короткие посылки, одна за другой */
  /* голос и сквады: ui/voice, договор golos-chat.md */
  voice(a, d) { return this._post('voice', { a, ...d }); } phone(a, d) { return this._post('phone', { a, ...d }); }
  async _post(p, b) { let r; try { r = await fetch(P().api + '/api/dom/net/' + p, { method: 'POST', body: JSON.stringify({ sid: this.sid, ...b }), signal: AbortSignal.timeout(15000) }); } catch { throw fail('Нет связи с сервером', 0); } const j = await r.json().catch(() => ({})); if (!r.ok) throw fail(j.error || 'Сервер не ответил', r.status); return j; }
  _op(k, id, d) { const q = ++this.q, L = this.out.findLast(o => o[1] === id && k !== 'meta' && o[0] !== 'meta'); const pe = this.pend.get(id);
    if (k === 'patch' && L && (L[0] === 'patch' || L[0] === 'put')) { L[2] = L[0] === 'put' ? merge(L[2], d) : { ...L[2], ...d }; L[3] = q; } else if (k === 'use' && L?.[0] === 'use') { L[2] = { ...L[2], ...d }; L[3] = q; } else { if (L && (k === 'put' || k === 'del') && L[0] !== 'use') this.out.splice(this.out.indexOf(L), 1); this.out.push([k, id, d, q]); }
    if (k !== 'meta') this.pend.set(id, { q, f: k === 'put' || k === 'del' || (pe && !pe.f) ? null : new Set([...pe?.f || [], ...Object.keys(d)]) }); if (k !== 'meta') this._fastOp(k, id, d, q); this.pump(); }
  /* движение: z тронулся, e остановился; одна и та же посылка уходит напрямую часто и на сервер реже */
  _flow(c, t, S, F) { const j = JSON.stringify(t), w = this[c] ||= {}, T = now(); if (j === w.j) { if (w.on && T - w.t > 45) { w.on = false; this[S] = { ...t, e: 1, ...(this[S]?.z ? { z: 1 } : {}) }; this[F] = { ...t, e: 1, ...(this[F]?.z ? { z: 1 } : {}) }; } else return; } else { const z = !w.on || T - w.t > 400; w.on = true; w.j = j; w.t = T; this[S] = z || this[S]?.z ? { ...t, z: 1 } : { ...t }; this[F] = z || this[F]?.z ? { ...t, z: 1 } : { ...t }; } this._fast(); this.pump(); }
  move(s) { s = this.cur = merge(this.cur || {}, s); if (!s.p) return; this.me.s = s; this.ls = tidy(s); this._flow('wm', this.ls, 'S', 'F'); }
  at(id) { const t = this.T.get(id); return t ? t.at(now(), 1000 / this.hz) : this.players.get(id)?.s || null; }
  doing(d) { const j = JSON.stringify(d); if (j === this.dj) return; this.dj = j; this.me.doing = d; this.D = this.ld = d; this.emit('doing', this.me); this.pump(); }
  _keep(f) { this.K = { ...this.K, ...f }; this.pump(); } log(t) { (this.L ||= []).push(String(t)); this.pump(); }
  _act(k, d) { const n = ++this.q; this.net2.send({ a: [k, d, n] }); if (this.A.length < 10) this.A.push([k, d, n]); this.pump(); } say(t) { t = String(t).trim().slice(0, 300); if (t) { this.C.push(t); this.pump(); } } _sendV() { this._flow('wv', this._ride, 'V', 'FV'); }
  _ask(k, id, a) { return new Promise(ok => { const r = String(++this.q); this.wait.set(r, ok); this.x.push([r, k, id, a]); this.pump(); }); }
  async sit(id, seat = 0) { if (!this.objects.has(id)) return false; const ok = await this._ask('sit', id, seat); if (ok) { const was = this.seatOf(); if (was && was.id !== id) this._stop(); const s = { ...this.seats(id) }; for (const k in s) if (s[k] === this.me.id) delete s[k]; s[seat] = this.me.id; if (seat !== 0) this._ride = null; this._seat(id, s); } return ok; }
  leave() { const v = this._ride; if (!this._stop()) return; this.V = null; if (v) this.LV = v; this._ask('stand'); }
  hold(id) { this._hold.set(id, this.me.id); return this._ask('hold', id).then(ok => { if (!ok && this._hold.get(id) === this.me.id) this._hold.delete(id); return ok; }); } free(id) { if (this._hold.get(id) === this.me.id) this._hold.delete(id); this._ask('free', id); }
  /* движение идёт отдельно от правок и не ждёт прошлого ответа: иначе при долгой дороге до сервера шаги становятся редкими */
  _go() {
    if (this.dead || this.ing || this.gt || !(this.S || this.V)) return; const w = (this.gl || 0) + 1000 / (this.net2.full ? 2 : this.hz) - now(); if (w > 0 || this.fly > (this.talk ? 1 : 3)) { this.gt = setTimeout(() => { this.gt = 0; this._go(); }, Math.max(w, 10)); return; }
    const T = this.gl = now(); this.fly = (this.fly || 0) + 1; this._post('in', this._pose1({})).then(r => { const d = now() - T; this.ms = this.ms ? this.ms * .8 + d * .2 : d; this.hz = r.hz || this.hz; }, e => { if (e.code === 410) this._again(); }).finally(() => { this.fly--; this._go(); });
  }
  _pose1(b) { const t0 = Math.round(now()); if (this.S) b.s = { ...this.S, t0 }; if (this.V) b.v = { ...this.V, t0 }; this.S = this.V = null; return b; }
  pump() {
    this._go(); if (this.busy || this.dead || this.ing || this.pt) return; if (!(this.D !== undefined || this.out.length || this.x.length || this.A.length || this.C.length || this.G.length || this.K || this.L)) return;
    const w = this.last + (this.G.length ? 20 : 1000 / this.hz) - now(); if (w > 0) { this.pt = setTimeout(() => { this.pt = 0; this.pump(); }, w); return; } this._send();
  }
  async _send() {
    this.busy = true; this.last = now(); const out = this.out, x = this.x, D = this.D, A = this.A, C = this.C, G = this.G.splice(0, 20), b = {}, K = this.K, LL = this.L; this.K = this.L = null; if (K) b.k = K; if (LL) b.l = LL; if (G.length) b.g = G; this.out = []; this.x = []; this.A = []; this.C = []; this.D = undefined;
    const LV = this.LV; if (x.length && LV) b.v = { ...LV, t0: Math.round(now()) }; if (out.length) b.o = out.map(o => o[0] === 'put' ? [o[0], o[1], { ...o[2], by: undefined, byName: undefined, at: undefined }, o[3]] : o); if (x.length) b.x = x; if (D !== undefined) b.d = D; if (A.length) b.a = A; if (C.length) b.c = C;
    /* большую правку делим: сервер и nginx берут не больше 2 МБ за раз */
    if (b.o && b.o.length > 300) { this.out = out.slice(300); b.o = b.o.slice(0, 300); }
    try { const r = await this._post('in', b); this.hz = r.hz || this.hz; if (r.kerr) this.emit('deny', { id: '', why: 'Слишком много своих данных в этом мире' }); if (b.v && this.LV === LV) this.LV = null; for (const e of [...r.rej || [], ...r.gone || []]) this._rej(e, out); for (const k in r.res || {}) { this.wait.get(k)?.(r.res[k]); this.wait.delete(k); } }
    catch (e) { const keep = out.length > 300 && this.out.length ? out.slice(0, 300) : out; if (e.code === 400 || e.code === 413) { this.emit('deny', { id: '', why: e.message }); for (const [r] of x) { this.wait.get(r)?.(false); this.wait.delete(r); } this._fresh(); }
      else { const newer = new Set(this.out.filter(o => o[0] === 'put' || o[0] === 'del').map(o => o[1])); this.out = [...keep.filter(o => !newer.has(o[1])), ...this.out]; this.x = [...x, ...this.x]; this.C = [...C, ...this.C]; if (K) this.K = { ...K, ...this.K }; if (LL) this.L = [...LL, ...this.L || []]; this.G = [...G, ...this.G].slice(-60); if (this.D === undefined) this.D = D; this.busy = false; if (e.code === 410) return this._again(); this.pt = setTimeout(() => { this.pt = 0; this.pump(); }, e.code === 429 ? 1000 : 1500); return; } }
    this.busy = false; this.pump();
  }
  _redo(id, k, d) { const o = this.objects.get(id); if (k === 'del') { if (!o) this._op('del', id); return; } if (!o) return; const f = {}; for (const x in d) f[x] = o[x] ?? null; this._op(k, id, f); }
  _rej(e, L = []) { if (e.meta) { this.meta = e.meta; this.emit('meta', this.meta, {}); return this.emit('deny', { id: '', why: e.why }); }
    /* правда сервера: что он ответил плюс то, что после этого уже пришло потоком */
    const id = e.id, pe = this.pend.get(id), sh = this.sh.get(id), op = L.find(o => o[1] === id && o[3] === e.q), k = op?.[0]; if (e.n < this.n0) return e.why && this.emit('deny', { id, why: e.why }); let t = e.obj || null; for (const x of this.lg) if (x[0] > e.n && (x[1] === 'put' ? x[2].id : x[2]) === id) t = fold(t, [x[1], id, x[1] === 'put' ? x[2] : x[3]]);
    /* предмет мы увидели напрямую раньше сервера: повторяем правку, когда он туда дойдёт */
    if (!e.obj && e.n !== undefined && (k === 'use' || k === 'patch' || k === 'del')) { if (t) return this._redo(id, k, op[2]); if (sh && !sh.base && sh.ops.length) { const a = this.late.get(id) || []; a.push([k, op[2]]); return void this.late.set(id, a); } }
    if (pe && pe.q > e.q) return e.why && this.emit('deny', e); this.pend.delete(id); if (!e.why) return; if (sh) { sh.base = t; t = sh.ops.reduce(fold, t); } if (t) this._set(id, t, this.objects.get(id), t.by); else this._rm(id, ''); this.emit('deny', { id, why: e.why }); }

  async asset(r) {
    const s = JSON.stringify(clean(r)), h = await hashOf(s); if (this.hc.has(h)) return this.hc.get(h);
    const p = (async () => { const gz = typeof CompressionStream !== 'undefined', body = gz ? await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).blob() : s; for (let i = 0; ; i++) { let a; try { a = await fetch(P().api + '/api/dom/net/asset', { method: 'POST', body, headers: { Authorization: 'Bearer ' + this.sid, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) } }); } catch { a = null; } const j = a ? await a.json().catch(() => ({})) : {}; if (a?.ok) { this._ac.set(j.h, Promise.resolve(JSON.parse(s))); return j.h; } if (a && a.status < 500 && a.status !== 410 || i > 3) throw fail(j.error || 'Модель не отправилась', a?.status); await new Promise(f => setTimeout(f, 800 * (i + 1))); } })();
    this.hc.set(h, p); p.catch(() => this.hc.delete(h)); return p;
  }
  async _get(h) { let r; try { r = await fetch(`${P().api}/api/dom/net/asset/${this.id}/${h}`); } catch { throw fail('Нет связи с сервером'); } if (!r.ok) throw fail('Модели нет', r.status); return r.json(); }
  _clear() { clearTimeout(this.rt); clearTimeout(this.pt); clearTimeout(this.gt); clearTimeout(this.ft); clearTimeout(this.fgt); clearInterval(this.st2); this.net2.close(); this.run = null; this.ctl?.abort(); removeEventListener('pagehide', this._bye); for (const f of this.wait.values()) f(false); this.wait.clear(); }
  close() { if (this.dead) return; this.dead = true; try { navigator.sendBeacon(P().api + '/api/dom/net/leave', JSON.stringify({ sid: this.sid, ...(this.out.length ? { o: this.out } : {}), ...(this.K ? { k: this.K } : {}), ...(this.S ? { s: { ...this.S, t0: Math.round(now()) } } : {}), ...(this._ride ? { v: this._ride } : {}) })); } catch { /* сервер сам заметит уход */ } this._clear(); this.status = 'off'; }
}

/* ---------- вход ---------- */
export async function join(id, o = {}) {
  if (isLocal(id)) { const w = await box.get('worlds', id) || { id, name: o.title || 'Мой мир', meta: o.meta || {}, objects: o.objects || [], list: o.list ?? (id === 'local' ? 1 : 0) }; return new Local(id, w); }
  if (!on()) throw fail('Общие миры работают на сайте ra-dar.club/dom/'); return new Remote(id, o).enter();
}
