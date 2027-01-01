/* Телефон онлайн-мира: контакты, переписка, звонки. Живёт внутри процесса dom-net.js. Договор: update-2027/telefon.md.
   Писать и звонить друг другу могут только те, кто добавил друг друга. Звук звонка ведёт dom-voice.js (канал c:<звонок>), разговоры не записываются. */
'use strict';
module.exports = function (C) {
  const { SID, ROOMS, H, db, run, one, all, tx, bad, line, rnd, num, limited, guard, need, body, json, signal, whoOf, tokOf, guestOf, may, ipOf } = C, crypto = require('node:crypto');
  const L = { text: 500, keep: 300, page: 40, friends: 200, met: 60, near: 25, ring: 30e3, gap: 45e3, old: 180 * 864e5 }, now = () => Date.now();
  db.exec(`CREATE TABLE IF NOT EXISTS ph_u(uid TEXT PRIMARY KEY, num TEXT UNIQUE, name TEXT, dnd INTEGER DEFAULT 0, at INTEGER) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS ph_c(uid TEXT, who TEXT, st TEXT, at INTEGER, PRIMARY KEY(uid,who)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ph_cw ON ph_c(who);
CREATE TABLE IF NOT EXISTS ph_met(uid TEXT, who TEXT, name TEXT, wn TEXT, at INTEGER, talk INTEGER DEFAULT 0, PRIMARY KEY(uid,who)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ph_metw ON ph_met(who);
CREATE TABLE IF NOT EXISTS ph_m(id INTEGER PRIMARY KEY AUTOINCREMENT, k TEXT, f TEXT, t TEXT, x TEXT, at INTEGER);
CREATE INDEX IF NOT EXISTS ph_mk ON ph_m(k, id);
CREATE TABLE IF NOT EXISTS ph_r(uid TEXT, k TEXT, seen INTEGER DEFAULT 0, cut INTEGER DEFAULT 0, PRIMARY KEY(uid,k)) WITHOUT ROWID;`);
  const CALLS = new Map(), dirty = new Set(), MET = new Map(), CHAT = new Map(); let tm = 0;
  const text = s => String(s ?? '').slice(0, L.text * 4).toWellFormed().replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, L.text);
  const key = (a, b) => a < b ? a + '|' + b : b + '|' + a, live = uid => [...SID.values()].filter(p => p.uid === uid && !p.gone), push = (uid, m) => { for (const p of live(uid)) if (p.ph) { (p.gq ||= []).push(['~ph', m]); if (p.gq.length > 200) p.gq.shift(); signal(p); } };
  const st = (u, w) => one('SELECT st FROM ph_c WHERE uid=? AND who=?', u, w)?.st || '', set = (u, w, s) => run('INSERT INTO ph_c VALUES(?,?,?,?) ON CONFLICT(uid,who) DO UPDATE SET st=excluded.st, at=excluded.at', u, w, s, now()), pals = (a, b) => st(a, b) === 'on' && st(b, a) === 'on';
  const okU = x => typeof x === 'string' && /^[ug]\w{1,20}$/.test(x), nameOf = uid => one('SELECT name FROM ph_u WHERE uid=?', uid)?.name || 'Игрок';
  /* под чужим именем (hide 'rank' с as) человек для телефона «не в игре»: иначе по uid или имени друзья узнали бы, кто это */
  const off = p => p.hide === 'ghost' || !!p.as, real = u => u.as && u.R && one('SELECT name FROM members WHERE w=? AND uid=?', u.R.id, u.uid)?.name || (u.as ? 'Игрок' : u.name);
  /* свой номер: выдаётся один раз и навсегда */
  function card(u) { let r = one('SELECT num,name,dnd FROM ph_u WHERE uid=?', u.uid); if (!r) { let n; do n = String(crypto.randomInt(100000, 1000000)); while (one('SELECT 1 FROM ph_u WHERE num=?', n)); run('INSERT INTO ph_u VALUES(?,?,?,0,?)', u.uid, n, real(u), now()); r = { num: n, name: real(u), dnd: 0 }; } else if (r.name !== u.name && !u.hide) { run('UPDATE ph_u SET name=? WHERE uid=?', u.name, u.uid); around(u.uid); } return r; }
  const open = (p, u) => p.R.w.access !== 'private' || !!C.roleIn(p.R.w, { uid: u }, '');
  const where = (w, u) => { const P = live(w).filter(x => !off(x)), p = P.find(x => x.R === u.R) || P[0]; return !p ? { on: 0 } : { on: 1, ...(p.R === u.R ? { pid: p.id, color: p.color } : p.hide ? {} : { wn: p.R.w.name, ...(open(p, u.uid) ? { wid: p.R.id } : {}) }) }; };
  function view(u) {
    const me = card(u), list = [], ask = [], sent = [], block = [];
    for (const c of all('SELECT c.who,c.st,c.at,n.name FROM ph_c c LEFT JOIN ph_u n ON n.uid=c.who WHERE c.uid=? ORDER BY c.at DESC', u.uid)) {
      const o = { uid: c.who, name: c.name || 'Игрок' }; if (c.st === 'in') ask.push(o); else if (c.st === 'sent') sent.push(o); else if (c.st === 'block') block.push(o); else if (c.st === 'on') { const k = key(u.uid, c.who), r = one('SELECT seen,cut FROM ph_r WHERE uid=? AND k=?', u.uid, k) || { seen: 0, cut: 0 }, m = one('SELECT id,f,t,x,at FROM ph_m WHERE k=? AND id>? ORDER BY id DESC LIMIT 1', k, r.cut); list.push({ ...o, ...where(c.who, u), at: m?.at || c.at, last: m ? msg(m, u.uid) : null, n: one('SELECT COUNT(*) n FROM ph_m WHERE k=? AND id>? AND f<>?', k, Math.max(r.seen, r.cut), u.uid).n }); }
    }
    const has = new Set([...list, ...ask, ...sent, ...block].map(x => x.uid)), met = all('SELECT who uid,name,wn,at,talk FROM ph_met WHERE uid=? ORDER BY at DESC LIMIT ?', u.uid, L.met).filter(x => !has.has(x.uid));
    const c = callOf(u.uid); return { num: me.num, dnd: me.dnd, list, ask, sent, block, met, call: c ? shown(c, u.uid) : null };
  }
  const msg = (m, me) => ({ id: m.id, me: m.f === me ? 1 : 0, t: m.t, at: m.at, ...(m.x ? { x: JSON.parse(m.x) } : {}) });
  const touch = uid => { dirty.add(uid); tm ||= setTimeout(() => { tm = 0; const D = [...dirty]; dirty.clear(); for (const uid of D) for (const p of live(uid)) if (p.ph) try { (p.gq ||= []).push(['~ph', { k: 'st', s: view(p) }]); signal(p); } catch (e) { console.error('dom-phone', e.message); } }, 250); };
  /* у кого этот человек в контактах: им надо показать, что он вошёл, вышел или сменил мир */
  const around = uid => { for (const c of all("SELECT uid FROM ph_c WHERE who=? AND st='on'", uid)) if (live(c.uid).length) touch(c.uid); };

  /* ---------- переписка ---------- */
  function write(f, to, t, x) {
    const k = key(f, to), at = now(), id = Number(run('INSERT INTO ph_m(k,f,t,x,at) VALUES(?,?,?,?,?)', k, f, t, x ? JSON.stringify(x) : null, at).lastInsertRowid), m = { id, f, t, x: x ? JSON.stringify(x) : null, at };
    const o = one('SELECT id FROM ph_m WHERE k=? ORDER BY id DESC LIMIT 1 OFFSET ?', k, L.keep); if (o) run('DELETE FROM ph_m WHERE k=? AND id<=?', k, o.id);
    push(f, { k: 'm', w: to, m: msg(m, f) }); push(to, { k: 'm', w: f, name: nameOf(f), m: msg(m, to) }); return msg(m, f);
  }
  const friend = (u, w) => { if (!okU(w) || st(u.uid, w) !== 'on') throw bad(403, 'Сначала добавьте этого человека в контакты'); if (st(w, u.uid) !== 'on') throw bad(403, 'Этот человек больше не принимает ваши сообщения'); return w; };
  const mark = (u, k, f) => run(`INSERT INTO ph_r(uid,k,${f[0]}) VALUES(?,?,?) ON CONFLICT(uid,k) DO UPDATE SET ${f[0]}=MAX(${f[0]},excluded.${f[0]})`, u, k, f[1]);

  /* ---------- звонки ---------- */
  const callOf = uid => [...CALLS.values()].find(c => !c.end && (c.a === uid || c.b === uid)), other = (c, uid) => c.a === uid ? c.b : c.a, shown = (c, uid) => ({ id: c.id, uid: other(c, uid), name: nameOf(other(c, uid)), st: c.on ? 'on' : 'ring', out: c.a === uid ? 1 : 0, s: c.on ? Math.round((now() - c.on) / 1000) : 0 });
  function end(c, why) { if (c.end) return; c.end = now(); const s = c.on ? Math.round((c.end - c.on) / 1000) : 0; if (pals(c.a, c.b)) write(c.a, c.b, '', { c: c.on ? 'ok' : why === 'no' ? 'no' : 'miss', s }); for (const u of [c.a, c.b]) push(u, { k: 'end', id: c.id, why }); }
  C.callOf = uid => { const c = callOf(uid); return c && (c.on || c.a === uid) ? c.id : ''; }; // кого пускать в канал звонка: звонящего сразу, второго после ответа

  const A = {
    hello(u) { if (u.R) u.ph = 1; return view(u); },
    dnd(u, b) { card(u); run('UPDATE ph_u SET dnd=? WHERE uid=?', b.on ? 1 : 0, u.uid); return {}; },
    /* добавить: того, кто рядом, кого встречал, кто просился сам, или по номеру */
    add(u, b) {
      let w = b.to; card(u); guard('pha' + u.uid, 40); if (b.num != null) { guard('phn' + ipOf(C.req), 30); const n = String(b.num).replace(/\D/g, ''), r = n.length === 6 && one('SELECT uid FROM ph_u WHERE num=?', n); if (!r) throw bad(404, 'Такого номера нет. Проверьте цифры.'); w = r.uid; }
      else if (!okU(w) || !(one('SELECT 1 FROM ph_met WHERE uid=? AND who=?', u.uid, w) || st(u.uid, w) || (u.R && live(w).some(p => p.R === u.R && !p.hide)))) throw bad(404, 'Этого человека сейчас нельзя добавить');
      if (w === u.uid) throw bad(400, 'Это ваш номер'); const mine = st(u.uid, w), his = st(w, u.uid), name = nameOf(w); if (mine === 'on' && his === 'on') return { st: 'on', name }; if (all("SELECT 1 FROM ph_c WHERE uid=? AND st IN ('on','sent')", u.uid).length >= L.friends) throw bad(400, `В контактах может быть до ${L.friends} человек`);
      if (his === 'sent' || his === 'on') { tx(() => { set(u.uid, w, 'on'); set(w, u.uid, 'on'); }); push(w, { k: 'pal', uid: u.uid, name: nameOf(u.uid) }); touch(w); touch(u.uid); return { st: 'on', name }; }
      if (mine === 'sent' && his === 'in') return { st: 'sent', name };
      tx(() => { set(u.uid, w, 'sent'); if (his !== 'block' && his !== 'no') set(w, u.uid, 'in'); }); if (!his) { for (const p of live(w)) if (!one('SELECT 1 FROM ph_u WHERE uid=?', w)) card(p); push(w, { k: 'ask', uid: u.uid, name: nameOf(u.uid) }); touch(w); } touch(u.uid); return { st: 'sent', name };
    },
    no(u, b) { if (okU(b.to) && st(u.uid, b.to) === 'in') set(u.uid, b.to, 'no'); touch(u.uid); return {}; },
    del(u, b) { const w = b.to; if (!okU(w)) return {}; const c = callOf(u.uid); if (c && other(c, u.uid) === w) end(c, 'bye'); tx(() => { run('DELETE FROM ph_c WHERE uid=? AND who=?', u.uid, w); if (['on', 'in', 'no'].includes(st(w, u.uid))) run('DELETE FROM ph_c WHERE uid=? AND who=?', w, u.uid); wipe(key(u.uid, w)); }); touch(u.uid); touch(w); return {}; },
    block(u, b) { const w = b.to; if (!okU(w) || w === u.uid) return {}; if (b.on === false) { if (st(u.uid, w) === 'block') run('DELETE FROM ph_c WHERE uid=? AND who=?', u.uid, w); } else { const c = callOf(u.uid); if (c && other(c, u.uid) === w) end(c, 'bye'); tx(() => { set(u.uid, w, 'block'); if (['on', 'in', 'no'].includes(st(w, u.uid))) run('DELETE FROM ph_c WHERE uid=? AND who=?', w, u.uid); wipe(key(u.uid, w)); run('DELETE FROM ph_met WHERE uid=? AND who=?', w, u.uid); }); } touch(u.uid); touch(w); return {}; },
    log(u, b) { const w = friend(u, b.to), k = key(u.uid, w), r = one('SELECT cut FROM ph_r WHERE uid=? AND k=?', u.uid, k)?.cut || 0, M = all('SELECT id,f,t,x,at FROM ph_m WHERE k=? AND id>? AND id<? ORDER BY id DESC LIMIT ?', k, r, num(b.before) ? b.before : 9e15, L.page).reverse(); return { list: M.map(m => msg(m, u.uid)), more: M.length === L.page, seen: one('SELECT seen FROM ph_r WHERE uid=? AND k=?', w, k)?.seen || 0 }; },
    msg(u, b) { const w = friend(u, b.to), t = text(b.t); let x = null; if (limited('phm' + u.uid, 30, 60000)) throw bad(429, 'Слишком много сообщений подряд, подождите минуту');
      if (Array.isArray(b.p) && b.p.length === 3 && b.p.every(num) && u.R) x = { p: b.p.map(v => Math.round(v * 10) / 10), w: u.R.id, wn: u.R.w.name, ...(u.R.w.access === 'private' && may(u, 'invite') ? { key: u.R.w.key } : {}) }; if (!t && !x) throw bad(400, 'Напишите сообщение'); return write(u.uid, w, t, x); },
    read(u, b) { if (!okU(b.to) || !num(b.id)) return {}; const k = key(u.uid, b.to), id = Math.min(b.id, one('SELECT MAX(id) n FROM ph_m WHERE k=?', k).n || 0); mark(u.uid, k, ['seen', id]); push(b.to, { k: 'r', w: u.uid, id }); return {}; },
    clear(u, b) { if (!okU(b.to)) return {}; const k = key(u.uid, b.to), id = one('SELECT MAX(id) n FROM ph_m WHERE k=?', k).n || 0; mark(u.uid, k, ['cut', id]); const R = all('SELECT cut FROM ph_r WHERE k=?', k); if (R.length > 1) run('DELETE FROM ph_m WHERE k=? AND id<=?', k, Math.min(...R.map(r => r.cut))); touch(u.uid); return {}; },

    call(u, b) {
      if (!u.R) throw bad(400, 'Звонить друзьям можно из общего мира'); if (off(u)) throw bad(403, 'Пока вы скрыты, звонить нельзя'); const w = friend(u, b.to); if (limited('phc' + u.uid, 12, 60000)) throw bad(429, 'Слишком много звонков, подождите минуту'); if (callOf(u.uid)) throw bad(400, 'Вы уже разговариваете'); const P = live(w).filter(p => p.ph && !off(p)), name = nameOf(w);
      if (!P.length) { write(u.uid, w, '', { c: 'miss', s: 0 }); throw bad(409, `${name} сейчас не в игре. Увидит пропущенный звонок, когда войдёт.`); } if (callOf(w)) throw bad(409, `${name} сейчас разговаривает`);
      if (one('SELECT dnd FROM ph_u WHERE uid=?', w)?.dnd) { write(u.uid, w, '', { c: 'miss', s: 0 }); throw bad(409, `${name} просит не беспокоить. Напишите сообщение.`); }
      const c = { id: rnd(8), a: u.uid, b: w, t: now(), on: 0, lost: new Map() }; CALLS.set(c.id, c); push(w, { k: 'ring', id: c.id, uid: u.uid, name: nameOf(u.uid) }); return shown(c, u.uid);
    },
    yes(u, b) { const c = CALLS.get(b.id); if (!c || c.end || c.b !== u.uid || c.on) throw bad(404, 'Звонок уже закончился'); if (off(u)) throw bad(403, 'Пока вы скрыты, звонить нельзя'); c.on = now(); for (const x of [c.a, c.b]) push(x, { k: 'call', c: shown(c, x), sid: x === c.b ? u.id : undefined }); return shown(c, u.uid); },
    bye(u, b) { const c = CALLS.get(b.id); if (c && !c.end && (c.a === u.uid || c.b === u.uid)) end(c, c.on ? 'bye' : c.b === u.uid ? 'no' : 'miss'); return {}; },
  };
  const wipe = k => { run('DELETE FROM ph_m WHERE k=?', k); run('DELETE FROM ph_r WHERE k=?', k); };

  H['POST phone'] = async (q, s) => { const b = await body(q, 2e4); let u; if (b.sid) u = need(b); else { const a = await whoOf(tokOf(q)); if (a) C.adopt?.(b.gt, a); u = a || guestOf(b.gt, b.name); if (!u) throw bad(401, 'Войдите в аккаунт'); } if (limited('ph' + u.uid, 240, 60000)) throw bad(429, 'Слишком часто'); const f = typeof b.a === 'string' && Object.hasOwn(A, b.a) ? A[b.a] : null; if (!f) throw bad(400, 'Такого действия нет'); C.req = q; json(q, s, f(u, b) || {}); };

  /* ---------- кого встретил: постояли рядом, поговорили голосом или в общем чате ---------- */
  function meet(a, b, talk) {
    const k = key(a.uid, b.uid), t = now(), o = MET.get(k); if (o && t - o.t < 3e5 && (o.talk || !talk)) return; MET.set(k, { t, talk: talk || !!o?.talk }); if (MET.size > 5000) MET.delete(MET.keys().next().value);
    for (const [x, y] of [[a, b], [b, a]]) { if (st(x.uid, y.uid) === 'block' || st(y.uid, x.uid) === 'block') continue; const was = one('SELECT 1 FROM ph_met WHERE uid=? AND who=?', x.uid, y.uid); run('INSERT INTO ph_met VALUES(?,?,?,?,?,?) ON CONFLICT(uid,who) DO UPDATE SET name=excluded.name, wn=excluded.wn, at=excluded.at, talk=MAX(talk,excluded.talk)', x.uid, y.uid, y.name, a.R.w.name, t, talk ? 1 : 0); if (!was) { run('DELETE FROM ph_met WHERE uid=? AND who NOT IN (SELECT who FROM ph_met WHERE uid=? ORDER BY at DESC LIMIT ?)', x.uid, x.uid, L.met); if (x.ph) touch(x.uid); } }
  }
  const iv = setInterval(() => { try {
    const t = now(); for (const R of ROOMS.values()) {
      const P = [...R.P.values()].filter(p => !p.gone && !p.hide), since = CHAT.get(R) ?? t; CHAT.set(R, t); const said = new Set(R.chat.filter(m => m.at > since).map(m => m.uid));
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.uid === b.uid) continue; const A = a.s?.p, B = b.s?.p, talk = said.has(a.uid) || said.has(b.uid) || !!a.vo?.ch && a.vo.ch === b.vo?.ch && !a.vo.ch.endsWith(':near'); if (talk || A && B && (A[0] - B[0]) ** 2 + (A[2] - B[2]) ** 2 < L.near ** 2) meet(a, b, talk); } }
    for (const R of CHAT.keys()) if (ROOMS.get(R.id) !== R) CHAT.delete(R);
    for (const c of CALLS.values()) { if (c.end) { if (t - c.end > 5000) { C.outCh?.('c:' + c.id); CALLS.delete(c.id); } continue; } if (!c.on) { if (t - c.t > L.ring || !live(c.a).length) end(c, 'miss'); continue; }
      const S = C.inCh?.('c:' + c.id); if (S) for (const u of [c.a, c.b]) if (S.includes(u)) c.lost.delete(u); else if (!c.lost.has(u)) c.lost.set(u, t); else if (t - c.lost.get(u) > L.gap) { end(c, 'lost'); break; } } // переходит в другой мир или пропала связь: ждём
  } catch (e) { console.error('dom-phone', e.message); } }, 2000); iv.unref?.();
  const old = () => { try { run('DELETE FROM ph_m WHERE at<?', now() - L.old); run('DELETE FROM ph_met WHERE at<?', now() - 60 * 864e5); } catch (e) { console.error('dom-phone', e.message); } }; setTimeout(old, 9000).unref?.(); setInterval(old, 864e5).unref?.();

  return {
    came(p) { around(p.uid); }, drop(p) { around(p.uid); },
    /* гость вошёл в аккаунт: контакты и переписка идут за ним */
    adopt(g, u) {
      if (!one('SELECT 1 FROM ph_u WHERE uid=?', g) && !one('SELECT 1 FROM ph_met WHERE uid=? OR who=?', g, g)) return; const n = u.uid, c = callOf(g); if (c) end(c, 'bye');
      tx(() => { const me = one('SELECT 1 FROM ph_u WHERE uid=?', n); if (me) run('DELETE FROM ph_u WHERE uid=?', g); else run('UPDATE ph_u SET uid=?, name=? WHERE uid=?', n, u.name, g);
        for (const r of all('SELECT who FROM ph_c WHERE uid=? UNION SELECT uid FROM ph_c WHERE who=?', g, g).map(r => r.who)) { const a = key(g, r), b = key(n, r); if (r === n || st(n, r) || st(r, n)) { wipe(a); continue; } run('UPDATE ph_m SET k=? WHERE k=?', b, a); run('UPDATE ph_m SET f=? WHERE k=? AND f=?', n, b, g); run('UPDATE OR REPLACE ph_r SET k=?, uid=CASE uid WHEN ? THEN ? ELSE uid END WHERE k=?', b, g, n, a); run('UPDATE ph_c SET uid=? WHERE uid=? AND who=?', n, g, r); run('UPDATE ph_c SET who=? WHERE who=? AND uid=?', n, g, r); }
        run('DELETE FROM ph_c WHERE uid=? OR who=?', g, g); run('UPDATE OR IGNORE ph_met SET uid=? WHERE uid=? AND who<>?', n, g, n); run('UPDATE OR IGNORE ph_met SET who=? WHERE who=? AND uid<>?', n, g, n); run('DELETE FROM ph_met WHERE uid=? OR who=?', g, g); }); around(n);
    },
    gone(u) { const W = all('SELECT who FROM ph_c WHERE uid=? UNION SELECT uid FROM ph_c WHERE who=?', u, u).map(r => r.who), c = callOf(u); if (c) c.end = now(); tx(() => { for (const w of W) wipe(key(u, w)); run('DELETE FROM ph_c WHERE uid=? OR who=?', u, u); run('DELETE FROM ph_met WHERE uid=? OR who=?', u, u); run('DELETE FROM ph_u WHERE uid=?', u); run('DELETE FROM ph_r WHERE uid=?', u); }); for (const w of W) touch(w); },
    stat: () => ({ calls: [...CALLS.values()].filter(c => c.on && !c.end).length }),
  };
};
