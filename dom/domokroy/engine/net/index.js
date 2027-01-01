// Онлайн-мир: вход, общие объекты, игроки, машины. Один и тот же объект net работает с сервером и без него (join('local')).
// Договор для соседей: update-2027/online.md. Здесь нет ни three.js, ни страницы.
import { clean, hashOf, rid, merge, tidy, Track, box } from './util.js';

const P = () => globalThis.DOMP, on = () => !!P()?.on, ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* приватное окно */ } } };
const guest = () => { let g = ls.get('dom.net.g'); if (!g) ls.set('dom.net.g', g = rid(28)); return g; };
const api = (m, p, b) => P().call(m, '/net/' + p, b), isLocal = id => id === 'local' || String(id).startsWith('local:'), now = () => performance.now();
const fail = (m, code) => Object.assign(new Error(m), { code });
export const guestName = v => v === undefined ? ls.get('dom.net.name') || '' : ls.set('dom.net.name', v);

/* ---------- список миров ---------- */
const lw = w => ({ id: w.id, name: w.name, local: true, role: 'owner', online: 0, access: 'private', upd: w.upd, cover: w.cover || '', meta: w.meta });
export const worlds = {
  get on() { return on(); },
  async local() { return (await box.all('worlds')).filter(w => w.list !== 0).map(lw).sort((a, b) => b.upd - a.upd); },
  async list() { const local = await worlds.local(); if (!on()) return { me: null, mine: [], recent: [], open: [], local }; const r = await api('GET', 'worlds'), full = w => ({ ...w, cover: w.cover && P().api + w.cover }); return { ...r, mine: r.mine.map(full), recent: r.recent.map(full), open: r.open.map(full), local }; },
  /* local: true или нет сервера: мир только в этом браузере */
  async create({ name, meta = {}, objects = [], local, access, join, edit } = {}) {
    if (!local && on()) return api('POST', 'worlds', { act: 'create', name, meta, objects, access, join, edit });
    const id = 'local:' + rid(8); await box.set('worlds', id, { id, name: name || 'Мой мир', meta, objects: objects.map(o => ({ ...o, id: o.id || rid(7), by: 'me' })), upd: Date.now() }); return lw(await box.get('worlds', id));
  },
  async remove(id) { if (isLocal(id)) return box.del('worlds', id); return api('POST', 'worlds', { act: 'remove', id }); },
  async copy(id, name) { if (isLocal(id)) { const w = await box.get('worlds', id); return this.create({ ...w, name: name || w.name + ', копия', local: true }); } return api('POST', 'worlds', { act: 'copy', id, name }); },
  peek: (id, key) => api('POST', 'peek', { id, key, gt: guest() }),
  set: (id, f) => api('POST', 'worlds', { ...f, act: 'set', id }), members: id => api('POST', 'worlds', { act: 'members', id }).then(r => r.list), role: (id, uid, role) => api('POST', 'worlds', { act: 'role', id, uid, role }),
  versions: id => api('POST', 'worlds', { act: 'versions', id }).then(r => r.list), restore: (id, at) => api('POST', 'worlds', { act: 'restore', id, at }),
  async cover(id, cover) { if (isLocal(id)) { const w = await box.get('worlds', id); if (w) await box.set('worlds', id, { ...w, cover }); return; } return api('POST', 'worlds', { act: 'cover', id, cover }); },
  /* одиночный мир → общий: вместе с рецептами */
  async publish(id, opt = {}) { const w = await box.get('worlds', id); if (!w) throw fail('Такого мира нет'); const r = await api('POST', 'worlds', { act: 'create', name: w.name, ...opt, meta: w.meta, objects: w.objects }), n = await join(r.id); try { const t = JSON.stringify(w.objects) + JSON.stringify(w.meta); for (const h of new Set(t.match(/\bh[0-9a-f]{24}\b/g) || [])) { const a = await box.get('assets', h); if (a) await n.asset(a); } } finally { n.close(); } return r; },
  all: () => api('GET', 'all'),
};
export function parseLink(h = location.hash) { const m = /^#?mir-(local(?::[\w-]+)?|[\w-]+)(?:\.([\w-]+))?/.exec(decodeURIComponent(h)); return m ? { id: m[1], key: m[2] || '' } : { id: '', key: '' }; }
export const linkOf = w => `${location.href.split('#')[0]}#mir-${w.id}${w.access === 'private' && w.key ? '.' + w.key : ''}`;

/* ---------- общее для обоих видов ---------- */
const RANK = { guest: 1, builder: 2, helper: 3, owner: 4 }, SYS = ['id', 'by', 'byName', 'at'];
class Net {
  constructor() { Object.assign(this, { objects: new Map(), players: new Map(), meta: {}, world: {}, me: {}, chat: [], status: 'on', hz: 8, _h: new Map(), _u: [], _seats: new Map(), _rv: new Map(), _hold: new Map(), _ac: new Map(), _g: null, _ride: null }); }
  on(n, f) { let s = this._h.get(n); if (!s) this._h.set(n, s = new Set()); s.add(f); return () => s.delete(f); }
  emit(n, d, x) { for (const f of [...this._h.get(n) || []]) try { f(d, x); } catch (e) { console.error(e); } }
  _status(s, t = '') { if (this.status === s && !t) return; this.status = s; this.emit('status', s, t); }
  can(k, id) { const r = RANK[this.me.role] || 0; if (k === 'build') return r >= 2; if (k === 'meta') return r >= 3; if (k === 'manage') return r >= 4; if (k === 'edit') { const o = this.objects.get(id); return !!o && (r >= 3 || (r === 2 && (o.by === this.me.uid || (this.world.edit === 'all' && !o.lock)))); } return false; }

  /* изменения */
  put(o) { const id = o.id || rid(7), old = this.objects.get(id), n = { ...o, id, by: old?.by || this.me.uid, byName: old?.byName || this.me.name, at: Date.now() }; for (const k in n) if (n[k] === undefined) delete n[k]; this._mark(old ? ['put', old] : ['del', id]); this._set(id, n, old, this.me.id); this._op('put', id, n); return id; }
  patch(id, f) { const old = this.objects.get(id); if (!old) return false; f = { ...f }; for (const k of SYS) delete f[k]; const back = {}; for (const k in f) { if (f[k] === undefined) f[k] = null; back[k] = old[k] ?? null; } this._mark(['patch', id, back]); this._set(id, merge(old, f), old, this.me.id); this._op('patch', id, f); return true; }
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
  act(k, d = null) { this.emit('act', { id: this.me.id, k, d, me: true }); this._act?.(k, d); }
  async getAsset(h) { let p = this._ac.get(h); if (!p) { p = this._get(h); this._ac.set(h, p); p.catch(() => this._ac.delete(h)); if (this._ac.size > 300) this._ac.delete(this._ac.keys().next().value); } return p; }
}

/* ---------- без сервера ---------- */
class Local extends Net {
  constructor(id, w) { super(); this.w = w; this.world = { id, name: w.name, owner: { uid: 'me', login: '', name: 'Я' }, access: 'private', join: 'builder', edit: 'all', local: true }; this.me = { id: 'me', uid: 'me', name: P()?.user?.name || guestName() || 'Я', color: '#2E86AB', role: 'owner', guest: false }; this.meta = w.meta || {}; this._all(w.objects || []); this._bye = () => this._save(); addEventListener('pagehide', this._bye); }
  _op() { clearTimeout(this.t); this.t = setTimeout(() => this._save(), 800); }
  async _save() { clearTimeout(this.t); this.t = null; const o = await box.get('worlds', this.world.id); await box.set('worlds', this.world.id, { ...this.w, cover: o?.cover || this.w.cover, id: this.world.id, meta: this.meta, objects: [...this.objects.values()], upd: Date.now() }); }
  move(s) { this.me.s = merge(this.me.s || {}, s); } at() { return null; } doing(d) { this.me.doing = d; }
  say(t) { const m = { id: 'me', name: this.me.name, color: this.me.color, t, at: Date.now() }; this.chat.push(m); this.emit('chat', m); }
  async sit(id, seat = 0) { const o = this.objects.get(id); if (!o || !(seat < (o.seats || 0))) return false; this._stop(); this._seat(id, { [seat]: 'me' }); return true; }
  leave() { if (this._stop()) this._op(); } async hold(id) { return this.objects.has(id); } free() {}
  async asset(r) { const c = clean(r), h = await hashOf(JSON.stringify(c)); if (!await box.get('assets', h)) await box.set('assets', h, c); return h; }
  async _get(h) { const a = await box.get('assets', h); if (!a) throw fail('Модели нет'); return a; }
  close() { if (this.t) this._save(); removeEventListener('pagehide', this._bye); }
}

/* ---------- с сервером ---------- */
class Remote extends Net {
  constructor(id, o) { super(); this.id = id; this.o = o; this.q = 0; this.pend = new Map(); this.out = []; this.x = []; this.wait = new Map(); this.A = []; this.C = []; this.T = new Map(); this.last = 0; this.dead = false; this.hc = new Map(); this._bye = e => { if (e.persisted) return; this.close(); }; addEventListener('pagehide', this._bye); }
  async enter(again) {
    const r = await api('POST', 'join', { id: this.id, key: this.o.key, name: this.o.name || guestName(), gt: guest(), old: this.sid, pid: this.me.id });
    this.sid = r.sid; this.me = { ...this.me, ...r.me }; this._load(r); this.chat = r.chat; if (again) { this.x = []; for (const [k, f] of this.wait) f(false); this.wait.clear(); this._resend(); if (this.ld) this.D = this.ld; this.S = this.ls; this.emit('reset'); this.emit('role', this.me); } this.live(); return this;
  }
  _load(r) {
    this.n = r.n; this.world = { ...r.world, local: false }; this.meta = r.meta; this._all(r.objects); this.hz = r.hz; this._people(r.players); this._rides(r.rides); this._hold = new Map(Object.entries(r.holds || {}));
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
    if (m.bye) return this._end(m.bye); if (m.reset) return this._fresh(); if (m.pl) { this._people(m.pl); this.up = true; this._status('on'); this.pump(); }
    for (const x of m.o || []) { if (x[0] <= this.n) continue; this.n = x[0]; this._apply(x); } if (m.pl) { this._rides(m.rides); this._hold = new Map(Object.entries(m.holds || {})); }
    const t = now(), g = 1000 / this.hz; for (const id in m.m || {}) { const p = this.players.get(id); if (p) { p.s = m.m[id]; this._trk(id).push(p.s, t, g); } } for (const id in m.v || {}) if (this.seats(id)[0] !== this.me.id) this._pose(id, m.v[id]); for (const e of m.e || []) this._ev(e); if (m.n > this.n) this.n = m.n;
  }
  async _fresh() { const sid = this.sid; for (let i = 0; i < 5 && !this.dead && sid === this.sid; i++) try { const r = await this._post('snap', {}); this._load(r); this.chat = r.chat; this.pend.clear(); this._resend(); this.up = true; this._status('on'); this.emit('reset'); return; } catch (e) { if (e.code === 410) return this._again(); await new Promise(f => setTimeout(f, 1000 * (i + 1))); } }
  _apply([, k, a, b, c, d]) {
    if (k === 'meta') { const q = c; if (b === this.me.id && q) return; this.meta = merge(this.meta, a); return this.emit('meta', this.meta, a); }
    const id = k === 'put' ? a.id : a, by = k === 'patch' ? c : b, q = k === 'patch' ? d : c, pe = this.pend.get(id), mine = by === this.me.id && q > 0;
    if (mine) { if (pe && pe.q <= q) this.pend.delete(id); if (k === 'put' && !(pe && pe.q > q)) { const o = this.objects.get(id); if (o) Object.assign(o, { by: a.by, byName: a.byName, at: a.at }); } return; }
    if (k === 'del') { this.pend.delete(id); return this._rm(id, by); } if (pe && !pe.f) return; const old = this.objects.get(id);
    if (k === 'put') { const n = pe && old ? { ...a, ...Object.fromEntries([...pe.f].map(x => [x, old[x]])) } : a; for (const x in n) if (n[x] === undefined) delete n[x]; return this._set(id, n, old, by); } if (!old) return; const f = { ...b }; if (pe) for (const x of pe.f) delete f[x]; if (Object.keys(f).length) this._set(id, merge(old, f), old, by);
  }
  _ev([k, a, b, c]) {
    if (k === 'join') { if (a.id !== this.me.id && !this.players.has(a.id)) { this.players.set(a.id, a); this.emit('join', a); } } else if (k === 'leave') this._left(a, b); else if (k === 'away') { const p = this.players.get(a); if (p) { p.away = b; this.emit('away', p); } }
    else if (k === 'doing') { const p = this.players.get(a); if (p) { p.doing = b; this.emit('doing', p); } } else if (k === 'act') { if (a !== this.me.id) this.emit('act', { id: a, k: b, d: c, me: false }); } else if (k === 'chat') { this.chat.push(a); if (this.chat.length > 60) this.chat.shift(); this.emit('chat', a); }
    else if (k === 'seats') { const me = this.seatOf(); this._seat(a, b); if (me?.id === a && !Object.values(b).includes(this.me.id)) this._ride = null; } else if (k === 'hold') { b == null ? this._hold.delete(a) : this._hold.set(a, b); this.emit('hold', { id: a, by: b }); }
    else if (k === 'role') { const p = a === this.me.id ? this.me : this.players.get(a); if (p) { p.role = b; this.emit('role', p); } } else if (k === 'world') { Object.assign(this.world, a); this.emit('world', this.world); } else if (k === 'reset') this._fresh();
  }

  /* вверх: короткие посылки, одна за другой */
  async _post(p, b) { let r; try { r = await fetch(P().api + '/api/dom/net/' + p, { method: 'POST', body: JSON.stringify({ sid: this.sid, ...b }), signal: AbortSignal.timeout(15000) }); } catch { throw fail('Нет связи с сервером', 0); } const j = await r.json().catch(() => ({})); if (!r.ok) throw fail(j.error || 'Сервер не ответил', r.status); return j; }
  _op(k, id, d) { const q = ++this.q, L = this.out.findLast(o => o[1] === id && k !== 'meta' && o[0] !== 'meta'); const pe = this.pend.get(id);
    if (k === 'patch' && L && (L[0] === 'patch' || L[0] === 'put')) { L[2] = L[0] === 'put' ? merge(L[2], d) : { ...L[2], ...d }; L[3] = q; } else if (k === 'use' && L?.[0] === 'use') { L[2] = { ...L[2], ...d }; L[3] = q; } else { if (L && (k === 'put' || k === 'del') && L[0] !== 'use') this.out.splice(this.out.indexOf(L), 1); this.out.push([k, id, d, q]); }
    if (k !== 'meta') this.pend.set(id, { q, f: k === 'put' || k === 'del' || (pe && !pe.f) ? null : new Set([...pe?.f || [], ...Object.keys(d)]) }); this.pump(); }
  move(s) { s = this.cur = merge(this.cur || {}, s); if (!s.p) return; const t = tidy(s), j = JSON.stringify(t); if (j === this.sj) return; this.sj = j; this.me.s = s; if (now() - (this.mt || 0) > 400) t.z = 1; this.mt = now(); if (this.S?.z) t.z = 1; this.S = this.ls = t; this.pump(); }
  at(id) { const t = this.T.get(id); return t ? t.at(now(), 1000 / this.hz) : this.players.get(id)?.s || null; }
  doing(d) { const j = JSON.stringify(d); if (j === this.dj) return; this.dj = j; this.me.doing = d; this.D = this.ld = d; this.emit('doing', this.me); this.pump(); }
  _act(k, d) { if (this.A.length < 10) this.A.push([k, d]); this.pump(); } say(t) { t = String(t).trim().slice(0, 300); if (t) { this.C.push(t); this.pump(); } } _sendV() { const z = now() - (this.vt || 0) > 400 || this.V?.z; this.vt = now(); this.V = z ? { ...this._ride, z: 1 } : this._ride; this.pump(); }
  _ask(k, id, a) { return new Promise(ok => { const r = String(++this.q); this.wait.set(r, ok); this.x.push([r, k, id, a]); this.pump(); }); }
  async sit(id, seat = 0) { if (!this.objects.has(id)) return false; const ok = await this._ask('sit', id, seat); if (ok) { const was = this.seatOf(); if (was && was.id !== id) this._stop(); const s = { ...this.seats(id) }; for (const k in s) if (s[k] === this.me.id) delete s[k]; s[seat] = this.me.id; if (seat !== 0) this._ride = null; this._seat(id, s); } return ok; }
  leave() { const v = this._ride; if (!this._stop()) return; this.V = null; if (v) this.LV = v; this._ask('stand'); }
  hold(id) { this._hold.set(id, this.me.id); return this._ask('hold', id).then(ok => { if (!ok && this._hold.get(id) === this.me.id) this._hold.delete(id); return ok; }); } free(id) { if (this._hold.get(id) === this.me.id) this._hold.delete(id); this._ask('free', id); }
  /* движение идёт отдельно от правок и не ждёт прошлого ответа: иначе при долгой дороге до сервера шаги становятся редкими */
  _go() {
    if (this.dead || this.ing || this.gt || !(this.S || this.V)) return; const w = (this.gl || 0) + 1000 / this.hz - now(); if (w > 0 || this.fly > 3) { this.gt = setTimeout(() => { this.gt = 0; this._go(); }, Math.max(w, 30)); return; }
    this.gl = now(); this.fly = (this.fly || 0) + 1; this._post('in', this._pose1({})).then(r => { this.hz = r.hz || this.hz; }, e => { if (e.code === 410) this._again(); }).finally(() => { this.fly--; this._go(); });
  }
  _pose1(b) { const t0 = Math.round(now()); if (this.S) b.s = { ...this.S, t0 }; if (this.V) b.v = { ...this.V, t0 }; this.S = this.V = null; return b; }
  pump() {
    this._go(); if (this.busy || this.dead || this.ing || this.pt) return; if (!(this.D !== undefined || this.out.length || this.x.length || this.A.length || this.C.length)) return;
    const w = this.last + 1000 / this.hz - now(); if (w > 0) { this.pt = setTimeout(() => { this.pt = 0; this.pump(); }, w); return; } this._send();
  }
  async _send() {
    this.busy = true; this.last = now(); const out = this.out, x = this.x, D = this.D, A = this.A, C = this.C, b = {}; this.out = []; this.x = []; this.A = []; this.C = []; this.D = undefined;
    const LV = this.LV; if (x.length && LV) b.v = { ...LV, t0: Math.round(now()) }; if (out.length) b.o = out.map(o => o[0] === 'put' ? [o[0], o[1], { ...o[2], by: undefined, byName: undefined, at: undefined }, o[3]] : o); if (x.length) b.x = x; if (D !== undefined) b.d = D; if (A.length) b.a = A; if (C.length) b.c = C;
    /* большую правку делим: сервер и nginx берут не больше 2 МБ за раз */
    if (b.o && b.o.length > 300) { this.out = out.slice(300); b.o = b.o.slice(0, 300); }
    try { const r = await this._post('in', b); this.hz = r.hz || this.hz; if (b.v && this.LV === LV) this.LV = null; for (const e of r.rej || []) this._rej(e); for (const k in r.res || {}) { this.wait.get(k)?.(r.res[k]); this.wait.delete(k); } }
    catch (e) { const keep = out.length > 300 && this.out.length ? out.slice(0, 300) : out; if (e.code === 400 || e.code === 413) { this.emit('deny', { id: '', why: e.message }); for (const [r] of x) { this.wait.get(r)?.(false); this.wait.delete(r); } this._fresh(); }
      else { const newer = new Set(this.out.filter(o => o[0] === 'put' || o[0] === 'del').map(o => o[1])); this.out = [...keep.filter(o => !newer.has(o[1])), ...this.out]; this.x = [...x, ...this.x]; this.C = [...C, ...this.C]; if (this.D === undefined) this.D = D; this.busy = false; if (e.code === 410) return this._again(); this.pt = setTimeout(() => { this.pt = 0; this.pump(); }, e.code === 429 ? 1000 : 1500); return; } }
    this.busy = false; this.pump();
  }
  _rej(e) { if (e.meta) { this.meta = e.meta; this.emit('meta', this.meta, {}); return this.emit('deny', { id: '', why: e.why }); } const pe = this.pend.get(e.id); if (pe && pe.q > e.q) return this.emit('deny', e); this.pend.delete(e.id); const old = this.objects.get(e.id); if (e.obj) this._set(e.id, e.obj, old, e.obj.by); else this._rm(e.id, ''); this.emit('deny', { id: e.id, why: e.why }); }

  async asset(r) {
    const s = JSON.stringify(clean(r)), h = await hashOf(s); if (this.hc.has(h)) return this.hc.get(h);
    const p = (async () => { const gz = typeof CompressionStream !== 'undefined', body = gz ? await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).blob() : s; for (let i = 0; ; i++) { let a; try { a = await fetch(P().api + '/api/dom/net/asset', { method: 'POST', body, headers: { Authorization: 'Bearer ' + this.sid, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) } }); } catch { a = null; } const j = a ? await a.json().catch(() => ({})) : {}; if (a?.ok) { this._ac.set(j.h, Promise.resolve(JSON.parse(s))); return j.h; } if (a && a.status < 500 && a.status !== 410 || i > 3) throw fail(j.error || 'Модель не отправилась', a?.status); await new Promise(f => setTimeout(f, 800 * (i + 1))); } })();
    this.hc.set(h, p); p.catch(() => this.hc.delete(h)); return p;
  }
  async _get(h) { let r; try { r = await fetch(`${P().api}/api/dom/net/asset/${this.id}/${h}`); } catch { throw fail('Нет связи с сервером'); } if (!r.ok) throw fail('Модели нет', r.status); return r.json(); }
  _clear() { clearTimeout(this.rt); clearTimeout(this.pt); clearTimeout(this.gt); this.run = null; this.ctl?.abort(); removeEventListener('pagehide', this._bye); for (const f of this.wait.values()) f(false); this.wait.clear(); }
  close() { if (this.dead) return; this.dead = true; try { navigator.sendBeacon(P().api + '/api/dom/net/leave', JSON.stringify({ sid: this.sid, ...(this.out.length ? { o: this.out } : {}), ...(this._ride ? { v: this._ride } : {}) })); } catch { /* сервер сам заметит уход */ } this._clear(); this.status = 'off'; }
}

/* ---------- вход ---------- */
export async function join(id, o = {}) {
  if (isLocal(id)) { const w = await box.get('worlds', id) || { id, name: o.title || 'Мой мир', meta: o.meta || {}, objects: o.objects || [], list: o.list ?? (id === 'local' ? 1 : 0) }; return new Local(id, w); }
  if (!on()) throw fail('Общие миры работают на сайте ra-dar.club/dom/'); return new Remote(id, o).enter();
}
