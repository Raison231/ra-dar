/* Голос, сквады и передача участков онлайн-мира. Живёт внутри процесса dom-net.js. Договор: update-2027/golos-chat.md.
   Звук чаще идёт между игроками напрямую, сервер только знакомит. Через сервер (POST say → POST ear) звук идёт в мирах для всех
   и там, где сеть не пускает напрямую. Ничего не записывается и не хранится. */
'use strict';
module.exports = function (C) {
  const { SID, ROOMS, H, db, run, one, all, tx, bad, line, rnd, num, limited, guard, rank, need, body, json, raw, worldOf, roleIn, op, store, soon, hist, signal, code, ipOf, LIM, areaOf } = C;
  const L = { squad: 8, rooms: 8, direct: 10, near: 45, talk: 5, one: 14e3, all: +process.env.DOM_VOICE_MAX || 2.5e6, pack: 963 };
  db.exec(`CREATE TABLE IF NOT EXISTS squads(id TEXT PRIMARY KEY, name TEXT, uid TEXT, code TEXT UNIQUE, at INTEGER);
CREATE TABLE IF NOT EXISTS squad_m(uid TEXT PRIMARY KEY, sq TEXT, name TEXT, land INTEGER DEFAULT 0, at INTEGER) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS squad_ms ON squad_m(sq);`);
  const CH = new Map(), INV = new Map(), GIVE = new Map(), dirtyW = new Set(), dirtyC = new Set(), dirtyS = new Set(), now = () => Date.now(); let tm = 0, sec = 0, used = 0;

  /* вниз: той же лентой, что и знакомство для прямой связи */
  const push = (p, m) => { if (p.gone) return; (p.gq ||= []).push(['~vo', m]); if (p.gq.length > 200) p.gq.shift(); signal(p); };
  const later = () => { tm ||= setTimeout(() => { tm = 0; try { flush(); } catch (e) { console.error('dom-voice', e); } }, 120); };
  const vo = p => p.vo ||= { vid: rnd(6), ch: '', muted: false, deaf: false, priv: false, need: new Set(), ear: null, got: 0, tk: L.one * 2, tt: now() };
  const live = uid => [...SID.values()].filter(p => p.uid === uid && !p.gone), hushed = p => !!p.R.hush?.has(p.uid) && !'sc'.includes(vo(p).ch[0] || '-');

  /* ---------- каналы ---------- */
  /* w:<мир>:all весь мир, w:<мир>:near рядом, w:<мир>:<комната>, s:<сквад> в любом мире */
  const spot = s => s?.m === 'god' && Array.isArray(s.c) && s.c.length === 3 && s.c.every(num) ? s.c : s?.p; // кто смотрит сверху, стоит там, куда смотрит
  const near = (a, b) => { const p = spot(a.s), q = spot(b.s); return !!p && !!q && (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < L.near ** 2; };
  const direct = ch => { const S = CH.get(ch); if (!S || S.size > L.direct) return false; if (ch[0] === 's' || ch[0] === 'c') return true; for (const p of S) return p.R.w.access !== 'open'; return false; };
  const both = (a, b) => direct(a.vo.ch) && !a.vo.priv && !b.vo.priv;
  function quit(p) { const v = p.vo; if (!v?.ch) return; const S = CH.get(v.ch); S?.delete(p); if (S && !S.size) CH.delete(v.ch); dirtyC.add(v.ch); v.ch = ''; v.need.clear(); if (v.ear) { const e = v.ear; v.ear = null; e.end(); } seen(p); }
  const seen = p => { dirtyW.add(p.R); const q = sqOf(p.uid); if (q) dirtyS.add(q); later(); };
  const short = ch => !ch ? '' : ch[0] === 's' ? 'squad' : ch[0] === 'c' ? 'call' : ch.split(':')[2];
  const roster = ch => { const S = CH.get(ch); if (!S) return; const list = [...S].map(p => ({ vid: p.vo.vid, pid: p.id, w: p.R.id, wn: p.R.w.name, uid: p.uid, name: p.name, color: p.color, muted: p.vo.muted, deaf: p.vo.deaf, priv: p.vo.priv, hush: hushed(p), need: [...p.vo.need] })), d = direct(ch); S.direct = d; for (const p of S) push(p, { k: 'ch', ch: short(ch), direct: d, list }); };
  const world = R => { const rooms = [...(R.rooms || new Map()).values()].map(r => ({ id: r.id, name: r.name, by: r.by })), who = [...R.P.values()].filter(p => p.vo?.ch).map(p => ({ vid: p.vo.vid, pid: p.id, uid: p.uid, name: p.name, color: p.color, ch: short(p.vo.ch), muted: p.vo.muted, hush: !!R.hush?.has(p.uid) })); for (const p of R.P.values()) if (p.vo) push(p, { k: 'world', rooms, who, hush: R.hush?.has(p.uid) ? 1 : 0 }); };
  function flush() { for (const q of dirtyS) tellSquad(q); dirtyS.clear(); for (const ch of dirtyC) roster(ch); dirtyC.clear(); for (const R of dirtyW) if (ROOMS.get(R.id) === R) world(R); dirtyW.clear(); }

  /* ---------- сквады ---------- */
  const sqOf = uid => one('SELECT sq FROM squad_m WHERE uid=?', uid)?.sq || '', squad = id => id ? one('SELECT * FROM squads WHERE id=?', id) : null, mates = id => all('SELECT uid,name,land FROM squad_m WHERE sq=? ORDER BY at,uid', id);
  const view = (q, M, u) => ({ id: q.id, name: q.name, code: q.code, owner: q.uid, list: M.map(m => { const P = live(m.uid).filter(x => x.hide !== 'ghost' || m.uid === u.uid), p = P.find(x => x.R === u.R) || P[0], w = p?.R.w; return { uid: m.uid, name: m.name, land: m.land, on: !!p, pid: p && p.R === u.R ? p.id : '', wn: w?.name || '', wid: w && p.R !== u.R && w.access !== 'private' ? w.id : w && p.R !== u.R && roleIn(w, u, '') ? w.id : '', ch: short(p?.vo?.ch) }; }) });
  function tellSquad(id) { const q = squad(id); if (!q) return; const M = mates(id); for (const m of M) for (const p of live(m.uid)) if (p.vo) push(p, { k: 'squad', s: view(q, M, p) }); }
  const fresh = (p, name) => { const id = rnd(8); tx(() => { run('INSERT INTO squads VALUES(?,?,?,?,?)', id, line(name, 30) || `Сквад: ${line(p.name, 20)}`, p.uid, code(), now()); run('INSERT INTO squad_m(uid,sq,name,at) VALUES(?,?,?,?)', p.uid, id, p.name, now()); }); return id; };
  function leave(uid) {
    const id = sqOf(uid); if (!id) return; tx(() => { run('DELETE FROM squad_m WHERE uid=?', uid); const M = mates(id), q = squad(id); if (!M.length) run('DELETE FROM squads WHERE id=?', id); else if (q.uid === uid) run('UPDATE squads SET uid=? WHERE id=?', M[0].uid, id); });
    for (const p of live(uid)) { if (p.vo?.ch === 's:' + id) { quit(p); push(p, { k: 'out' }); } if (p.vo) push(p, { k: 'squad', s: null }); } dirtyS.add(id); lands(); later();
  }
  function enter(p, id) { const q = squad(id); if (!q) throw bad(404, 'Такого сквада больше нет'); if (sqOf(p.uid) === id) return; if (mates(id).length >= L.squad) throw bad(400, `В скваде уже ${L.squad} человек`); leave(p.uid); run('INSERT INTO squad_m(uid,sq,name,at) VALUES(?,?,?,?)', p.uid, id, p.name, now()); for (const m of mates(id)) if (m.uid !== p.uid) for (const x of live(m.uid)) if (x.vo) push(x, { k: 'say', t: `${p.name} теперь в скваде` }); dirtyS.add(id); lands(); later(); }
  const mine = p => { const q = squad(sqOf(p.uid)); if (!q) throw bad(400, 'Вы не в скваде'); return q; }, head = p => { const q = mine(p); if (q.uid !== p.uid) throw bad(403, 'Это может только создатель сквада'); return q; };

  /* ---------- участки сквада ---------- */
  /* кого пускает хозяин: включил «строим вместе», значит все из его сквада. В поле sq лежат пущенные скваду, в with все вместе */
  const allow = uid => { const m = uid && one('SELECT sq,land FROM squad_m WHERE uid=?', uid); return m?.land ? mates(m.sq).map(x => x.uid).filter(x => x !== uid) : []; };
  const cellsOfR = R => [...R.objs.values()].filter(o => o.own && o.id.startsWith('c:'));
  function sync(R) {
    const A = new Map(); let hit = 0; for (const o of cellsOfR(R)) { let want = A.get(o.own); if (!want) A.set(o.own, want = allow(o.own)); const was = o.sq || [], hand = (o.with || []).filter(x => !was.includes(x)), sq = want.filter(x => !hand.includes(x)), w = [...hand, ...sq].slice(0, 20); if (JSON.stringify(w) === JSON.stringify(o.with || []) && JSON.stringify(sq) === JSON.stringify(was)) continue;
      const n = { ...o, with: w, sq }; if (!sq.length) delete n.sq; store(R, n); op(R, 'patch', o.id, { with: w, sq: sq.length ? sq : null }, '', 0); hit++; } if (hit) soon(R);
  }
  const lands = () => { for (const R of ROOMS.values()) sync(R); };
  /* после занятия, освобождения и ручного приглашения участка */
  const land = (R, id, k, u) => { const o = R.objs.get(id); if (k === 'share' && o?.own && o.with?.includes(u) && allow(o.own).includes(u) && !o.sq?.includes(u)) store(R, { ...o, sq: [...(o.sq || []), u] }); sync(R); };
  const held = (own, u) => allow(own).includes(u);
  const num9 = (R, uid, f = () => 1) => { let n = 0; for (const o of R.objs.values()) if (o.own === uid) n += f(o); return n; };

  /* ---------- действия ---------- */
  const A = {
    hello(p, b) { const v = vo(p); v.priv = !!b.priv; run('UPDATE squad_m SET name=? WHERE uid=? AND name<>?', p.name, p.uid, p.name); sync(p.R); const q = squad(sqOf(p.uid)); push(p, { k: 'squad', s: q ? view(q, mates(q.id), p) : null }); seen(p); return { vid: v.vid, near: L.near }; },
    join(p, b) { if (p.hide === 'ghost') throw bad(403, 'Пока вы невидимы, голос выключен');
      const v = vo(p); let ch; if (b.ch === 'squad') ch = 's:' + mine(p).id; else if (b.ch === 'call') { const c = C.callOf?.(p.uid); if (!c) throw bad(404, 'Звонок закончился'); ch = 'c:' + c; } else { const r = String(b.ch); if (r !== 'all' && r !== 'near' && !p.R.rooms?.has(r)) throw bad(404, 'Этой комнаты больше нет'); ch = `w:${p.R.id}:${r}`; }
      v.muted = !!b.muted; v.deaf = !!b.deaf; v.priv = !!b.priv; if (v.ch !== ch) { quit(p); if (typeof b.vid === 'string' && /^\w{6,12}$/.test(b.vid) && ![...SID.values()].some(x => x !== p && x.vo?.vid === b.vid)) v.vid = b.vid; v.ch = ch; let S = CH.get(ch); if (!S) CH.set(ch, S = new Set()); S.add(p); S.sp ||= new Map(); } dirtyC.add(ch); seen(p); return { vid: v.vid };
    },
    leave(p) { quit(p); return {}; },
    set(p, b) { const v = vo(p); for (const k of ['muted', 'deaf', 'priv']) if (k in b) v[k] = !!b[k]; if (Array.isArray(b.need)) v.need = new Set(b.need.slice(0, 16).filter(x => typeof x === 'string')); if (v.ch) { dirtyC.add(v.ch); if ('muted' in b) dirtyW.add(p.R); later(); } return {}; },
    sig(p, b) { const S = CH.get(vo(p).ch), q = S && [...S].find(x => x.vo.vid === b.to); if (!q || q === p || !both(p, q) || JSON.stringify(b.d ?? null).length > 12000 || limited('vs' + p.id, 900, 60000)) return {}; push(q, { k: 'sig', from: p.vo.vid, d: b.d }); return {}; },
    room(p, b) { const R = p.R, M = R.rooms ||= new Map(), name = line(b.name, 24); if (!name) throw bad(400, 'Назовите комнату'); if (M.size >= L.rooms) throw bad(400, `Можно держать до ${L.rooms} комнат`); guard('vr' + p.uid, 20); const id = 'r' + rnd(5); M.set(id, { id, name, by: p.uid, at: now() }); dirtyW.add(R); later(); return { id }; },
    unroom(p, b) { const r = p.R.rooms?.get(b.id); if (!r) return {}; if (r.by !== p.uid && rank(p) < 3) throw bad(403, 'Убрать комнату может тот, кто её создал'); shutRoom(p.R, r.id); return {}; },
    /* хозяин и помощник могут выключить голос человеку для всех в этом мире */
    hush(p, b) { if (rank(p) < 3) throw bad(403, 'Это могут хозяин и помощник'); const q = p.R.P.get(b.pid); if (!q || rank(q) >= rank(p)) throw bad(400, 'Этому человеку голос выключить нельзя'); const S = p.R.hush ||= new Set(); b.on ? S.add(q.uid) : S.delete(q.uid); if (q.vo?.ch) dirtyC.add(q.vo.ch); dirtyW.add(p.R); later(); return {}; },

    squad(p, b) { if (sqOf(p.uid)) throw bad(400, 'Вы уже в скваде'); guard('sq' + p.uid, 20); dirtyS.add(fresh(p, b.name)); later(); return {}; },
    code(p, b) { guard('sqc' + ipOf(C.req), 40); const c = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), q = c.length === 6 && one('SELECT id,name FROM squads WHERE code=?', c); if (!q) throw bad(404, 'Сквада с таким кодом нет'); enter(p, q.id); return { name: q.name }; },
    invite(p, b) { const q = p.R.P.get(b.pid); if (!q || q === p) throw bad(404, 'Этот человек уже вышел из мира'); if (limited('sqi' + p.uid, 20, 60000)) throw bad(429, 'Слишком много приглашений, подождите минуту'); let id = sqOf(p.uid); if (!id) { id = fresh(p, ''); dirtyS.add(id); later(); } if (sqOf(q.uid) === id) throw bad(400, `${q.name} уже в вашем скваде`); if (mates(id).length >= L.squad) throw bad(400, `В скваде уже ${L.squad} человек`);
      const k = rnd(9); INV.set(k, { sq: id, uid: q.uid, by: p.uid, t: now() + 18e4 }); push(q, { k: 'invite', id: k, uid: p.uid, name: p.name, sq: squad(id).name, was: squad(sqOf(q.uid))?.name || '' }); return { ok: 1 }; },
    yes(p, b) { const i = INV.get(b.id); if (!i || i.uid !== p.uid || now() > i.t) throw bad(404, 'Приглашение устарело, попросите новое'); INV.delete(b.id); enter(p, i.sq); return {}; },
    no(p, b) { const i = INV.get(b.id); if (i?.uid !== p.uid) return {}; INV.delete(b.id); for (const x of live(i.by)) if (x.vo) push(x, { k: 'say', t: `${p.name} пока не хочет в сквад` }); return {}; },
    out(p) { leave(p.uid); return {}; },
    kick(p, b) { const q = head(p); if (b.uid === p.uid || sqOf(b.uid) !== q.id) throw bad(400, 'Этого человека в скваде нет'); leave(b.uid); return {}; },
    name(p, b) { const q = head(p), n = line(b.name, 30); if (!n) throw bad(400, 'Назовите сквад'); run('UPDATE squads SET name=? WHERE id=?', n, q.id); dirtyS.add(q.id); later(); return {}; },
    newcode(p) { const q = head(p); run('UPDATE squads SET code=? WHERE id=?', code(), q.id); dirtyS.add(q.id); later(); return {}; },
    land(p, b) { const q = mine(p); run('UPDATE squad_m SET land=? WHERE uid=?', b.on ? 1 : 0, p.uid); dirtyS.add(q.id); lands(); later(); return {}; },

    /* передать участки: хозяин предлагает, получатель соглашается */
    give(p, b) { const R = p.R, q = R.P.get(b.pid), ids = (Array.isArray(b.cells) ? b.cells : []).slice(0, 40).filter(x => typeof x === 'string' && R.objs.get(x)?.own === p.uid); if (!q || q === p || q.uid === p.uid) throw bad(404, 'Этот человек уже вышел из мира'); if (!ids.length) throw bad(400, 'Это не ваши участки'); if (rank(q) < 2) throw bad(400, `${q.name} здесь гость и строить не может. Сначала дайте право строить.`); if (limited('vg' + p.uid, 10, 60000)) throw bad(429, 'Подождите минуту'); const k = rnd(9); GIVE.set(k, { R, ids, from: p.uid, name: p.name, to: q.uid, t: now() + 18e4 }); push(q, { k: 'give', id: k, name: p.name, n: ids.length }); return { ok: 1 }; },
    take(p, b) {
      const g = GIVE.get(b.id); if (!g || g.to !== p.uid || g.R !== p.R || now() > g.t) throw bad(404, 'Предложение устарело'); const R = g.R, ids = g.ids.filter(x => R.objs.get(x)?.own === g.from); if (rank(p) < 2) throw bad(403, 'Чтобы владеть участком, нужно право строить'); if (rank(p) < 3 && (areaOf ? num9(R, p.uid, areaOf) + ids.reduce((a, x) => a + areaOf(R.objs.get(x)), 0) > LIM.cells * 1024 : num9(R, p.uid) + ids.length > LIM.cells)) throw bad(400, `Можно держать до ${LIM.cells} участков. Сначала освободите лишние.`); GIVE.delete(b.id); if (!ids.length) throw bad(404, 'Участки уже не принадлежат тому, кто их предлагал');
      for (const id of ids) { const n = { ...R.objs.get(id), own: p.uid, ownName: p.name }; delete n.with; delete n.sq; store(R, n); op(R, 'patch', id, { own: p.uid, ownName: p.name, with: null, sq: null }, p.id, 0); } hist(R, p, 'give', `получает участки от игрока ${g.name}`); sync(R); soon(R); for (const x of live(g.from)) if (x.vo) push(x, { k: 'say', t: `${p.name} теперь хозяин участка` }); return { n: ids.length };
    },
    refuse(p, b) { const g = GIVE.get(b.id); if (g?.to !== p.uid) return {}; GIVE.delete(b.id); for (const x of live(g.from)) if (x.vo) push(x, { k: 'say', t: `${p.name} не берёт участок` }); return {}; },
  };
  const shutRoom = (R, id) => { R.rooms.delete(id); for (const p of [...(CH.get(`w:${R.id}:${id}`) || [])]) { quit(p); push(p, { k: 'out' }); } dirtyW.add(R); later(); };

  /* звонки телефона (dom-phone.js): кто в канале и закрыть канал */
  C.inCh = ch => [...(CH.get(ch) || [])].map(p => p.uid); C.outCh = ch => { for (const p of [...(CH.get(ch) || [])]) { quit(p); push(p, { k: 'out' }); } };

  /* ---------- адреса ---------- */
  H['POST voice'] = async (q, s) => { const b = await body(q, 4e4), p = need(b); if (limited('v' + p.id, 600, 30000)) throw bad(429, 'Слишком часто'); const f = typeof b.a === 'string' && Object.hasOwn(A, b.a) ? A[b.a] : null; if (!f) throw bad(400, 'Такого действия нет'); C.req = q; json(q, s, f(p, b) || {}); };
  H['POST ear'] = async (q, s) => {
    const p = need(await body(q)), v = vo(p); if (!v.ch) throw bad(400, 'Вы не в голосе'); if (v.ear) { const e = v.ear; v.ear = null; e.end(); }
    s.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' }); s.socket?.setNoDelay(true); s.write(Buffer.alloc(2)); v.ear = s; const ka = setInterval(() => s.write(Buffer.alloc(2)), 5000); s.on('error', () => {}); s.on('close', () => { clearInterval(ka); if (v.ear === s) v.ear = null; });
  };
  /* посылка: один или несколько кусков по 120 мс. Слышат только те, кто просил этот голос через сервер */
  H['POST say'] = async (q, s) => {
    const h = q.headers.authorization || '', p = SID.get(h.startsWith('Bearer ') ? h.slice(7) : ''); if (!p) throw bad(410, 'Вы вышли из мира'); const b = await raw(q, L.pack * 8), v = vo(p), S = CH.get(v.ch), t = now(); p.seen = t; if (!S || !b.length || b.length % L.pack) return json(q, s, { to: 0 });
    v.tk = Math.min(L.one * 2, v.tk + (t - v.tt) / 1000 * L.one); v.tt = t; if (v.tk < b.length) return json(q, s, { to: 0, why: 'rate' }); v.tk -= b.length; if (v.muted || hushed(p)) return json(q, s, { to: 0 });
    for (const [k, x] of S.sp) if (t - x > 1200) S.sp.delete(k); if (!S.sp.has(v.vid) && S.sp.size >= L.talk) return json(q, s, { to: 0, why: 'busy' }); S.sp.set(v.vid, t); if (t - sec > 1000) { sec = t; used = 0; }
    const id = Buffer.from(v.vid), f = Buffer.alloc(3 + id.length + b.length); f.writeUInt16BE(1 + id.length + b.length); f[2] = id.length; id.copy(f, 3); b.copy(f, 3 + id.length); let to = 0; const close = v.ch.endsWith(':near');
    for (const x of S) { const e = x !== p && !x.vo.deaf && x.vo.need.has(v.vid) && x.vo.ear; if (!e || e.writableLength > 48e3 || (close && !near(p, x))) continue; if ((used += f.length) > L.all) break; e.write(f); to++; } json(q, s, { to });
  };

  /* ---------- общий сервер платформы ---------- */
  /* открыт всем, хозяин платформа. Заполнился: рядом появляется ещё один, до четырёх */
  let tpl = null; try { tpl = require('./dom-common.js'); } catch { /* без него общего сервера нет */ }
  function common() {
    if (!tpl) return; const W = all("SELECT id,mx FROM worlds WHERE uid='sys' AND del=0"), busy = W.every(w => { const R = ROOMS.get(w.id); return R && R.P.size >= Math.min(w.mx || 16, LIM.players) - 1; }); if (W.length >= 4 || !busy) return; const n = W.length + 1, id = 'obshiy' + n, t = now(); if (one('SELECT 1 FROM worlds WHERE id=?', id)) return;
    tx(() => { run("INSERT INTO worlds(id,uid,login,uname,name,meta,access,jn,edit,key,at,upd,code,about,mx) VALUES(?,'sys','','Платформа',?,?,'open','builder','own',?,?,?,?,?,?)", id, n > 1 ? `Общий сервер ${n}` : 'Общий сервер', JSON.stringify(tpl.meta), rnd(9), t, t, code(), 'Сюда заходят все. Займите участок, стройте своё, собирайте сквад и говорите голосом.', LIM.players); for (const o of tpl.objects) run('INSERT INTO objs VALUES(?,?,?)', id, o.id, JSON.stringify({ ...o, by: 'sys', byName: 'Платформа', at: t })); });
  }
  try { common(); } catch (e) { console.error('dom-voice: общий сервер', e.message); }
  const iv = setInterval(() => {
    const t = now(); for (const M of [INV, GIVE]) for (const [k, x] of M) if (t > x.t) M.delete(k); try { common(); } catch (e) { console.error('dom-voice: общий сервер', e.message); }
    for (const R of ROOMS.values()) for (const r of R.rooms?.values() || []) { if (CH.get(`w:${R.id}:${r.id}`)?.size) r.at = t; else if (t - r.at > 6e5) { R.rooms.delete(r.id); dirtyW.add(R); later(); } }
    for (const [ch, S] of CH) if (S.direct !== undefined && S.direct !== direct(ch)) { dirtyC.add(ch); later(); } // мир открыли для всех: прямая связь выключается
  }, 3000); iv.unref?.();
  return {
    drop(p) { if (p.vo) { const on = p.vo.ch; quit(p); if (p.gone) p.vo = null; else if (on) push(p, { k: 'out' }); } const q = sqOf(p.uid); if (q) { dirtyS.add(q); later(); } },
    land, held, stat: () => ({ voice: [...CH.values()].reduce((n, S) => n + S.size, 0), relay: used }),
    /* гость вошёл в аккаунт: сквад идёт за ним */
    back(p) { run('UPDATE squad_m SET name=? WHERE uid=? AND name<>?', p.name, p.uid, p.name); if (p.vo?.ch) dirtyC.add(p.vo.ch); seen(p); },
    adopt(g, u) { const a = sqOf(g); if (!a) return; if (sqOf(u.uid)) return leave(g); tx(() => { run('UPDATE squad_m SET uid=?, name=? WHERE uid=?', u.uid, u.name, g); run('UPDATE squads SET uid=? WHERE uid=?', u.uid, g); }); dirtyS.add(a); lands(); later(); },
    gone(u) { leave(u); },
  };
};
