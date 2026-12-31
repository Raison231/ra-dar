/* РаДар · «Возможности»: 108 карт, которые открывают за накопленные энергию, ресурсы и состояние (кошелёк: ra-wallet.js).
   GET  /api/vozm                     витрина: карты с правками Александра, сколько осталось в этом месяце
   GET  /api/vozm/me                  баланс, свои карты, усиления, дар недели. Заодно начисляет за новые дела на платформе (поле got)
   POST /api/vozm/open   {id, mix}    открыть карту; mix: недостающее переплавить из других запасов
   POST /api/vozm/mine/:id {t, …}     t=pick {pick} выбрать продукт · t=ask {contact, ans, pick} заявка Александру, ans ответы на поля карты (ra-claim.js); пока он не ответил, заявку можно дополнить · t=back вернуть неиспользованную
   POST /api/vozm/week   {i}          дар недели: одна из трёх закрытых сфер
   POST /api/vozm/change {from, to, n} переплавить запасы
   GET  /api/admin/vozm · PATCH /api/admin/vozm/claims/:id {status, reply} · PUT /api/admin/vozm/cards/:id · POST /api/admin/vozm/give
   Состояние карты: open открыта → ask ждёт Александра → yes подтверждена → done исполнена; no отклонена, back возвращена (в обоих случаях запасы вернулись) */
'use strict';
const V = require('./ra-vozm-cards'), Q = require('./ra-claim');
const K3 = ['energy', 'resource', 'state'], WEEK = 7 * 864e5, LIVE = "('open','ask','yes')";
module.exports = function install({ db, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, W, GM, IB }) {
  db.exec(`CREATE TABLE IF NOT EXISTS vozm_open(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, card TEXT, at INTEGER, upd INTEGER, status TEXT, price TEXT, name TEXT, pct INTEGER, pick TEXT, contact TEXT, msg TEXT, reply TEXT, gift TEXT, till INTEGER);
CREATE INDEX IF NOT EXISTS vozm_open_uid ON vozm_open(uid, id);
CREATE INDEX IF NOT EXISTS vozm_open_card ON vozm_open(card, at);
CREATE TABLE IF NOT EXISTS vozm_state(uid INTEGER PRIMARY KEY, week INTEGER DEFAULT 0, shield INTEGER DEFAULT 0, boost TEXT DEFAULT '[]');`);
  try { db.exec('ALTER TABLE vozm_open ADD COLUMN ans TEXT'); } catch (e) {} // ответы на поля карты
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const no = (m, x) => Object.assign(new Error(m), { game: true, ...x }), obj = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const atomic = fn => { db.exec('SAVEPOINT vozm'); try { const x = fn(); db.exec('RELEASE vozm'); return x; } catch (e) { db.exec('ROLLBACK TO vozm'); db.exec('RELEASE vozm'); throw e; } };
  const note = (uid, text, link = 'pokupki') => { try { run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', uid, Date.now(), 'vozm', null, clip(text, 200), link); } catch (e) { console.error('vozm note', e.message); } };

  /* ---------- каталог с правками Александра ---------- */
  const edits = () => kvGet('vozm', {}) || {};
  const live = (c, E = edits()) => { const x = E[c.id]; return x ? { ...c, ...x } : c; };
  const cardOf = id => V.byId[id] && live(V.byId[id]);
  /* месяц лимита считаем по Москве */
  const month0 = () => { const d = new Date(Date.now() + 108e5); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 108e5; };
  const usedMap = () => Object.fromEntries(all("SELECT card, COUNT(*) n FROM vozm_open WHERE at>=? AND status NOT IN ('no','back') GROUP BY card", month0()).map(r => [r.card, r.n]));
  const used = id => one("SELECT COUNT(*) n FROM vozm_open WHERE card=? AND at>=? AND status NOT IN ('no','back')", id, month0()).n;
  const view = (c, u) => ({ id: c.id, n: c.n, d: c.d, t: c.t, price: c.price, pct: c.pct, off: !!c.off, left: c.limit ? Math.max(0, c.limit - (u[c.id] || 0)) : null });

  /* ---------- усиления, щит ---------- */
  const st = uid => one('SELECT * FROM vozm_state WHERE uid=?', uid) || { uid, week: 0, shield: 0, boost: '[]', fresh: true };
  const setSt = (uid, k, v) => run(`INSERT INTO vozm_state(uid,${k}) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET ${k}=excluded.${k}`, uid, v);
  const boosts = uid => obj(st(uid).boost, []).filter(b => b.till > Date.now());
  W.mult = uid => { const L = boosts(uid); return L.length ? { energy: L.some(b => b.e) ? 2 : 1, resource: L.some(b => b.r) ? 2 : 1, state: L.some(b => b.s) ? 2 : 1 } : null; };
  W.keepRun = uid => { if (!st(uid).shield) return false; setSt(uid, 'shield', 0); note(uid, 'Щит сработал: серия ежедневных входов сохранилась', 'karty'); return true; };

  /* ---------- начисления за дела на платформе ----------
     Ничего не ждём от страниц: смотрим, что уже лежит в базе, и начисляем за новое. У каждого дела своя метка, дважды за одно не начислим.
     Прошлые дела тоже засчитываются: в первый раз дневные пределы впятеро шире */
  function deeds(u) {
    const L = [], add = (kind, ref, t) => L.push([kind, ref, clip(t, 80)]); add('hello', 'hello', 'Добро пожаловать');
    const seen = new Set(), day2 = Date.now() - 2 * 864e5;
    for (const r of all('SELECT id, at, pack, pack_title t FROM results WHERE user_id=? ORDER BY id LIMIT 1000', u.id)) { const p = r.pack || 'rentgen'; if (!seen.has(p)) { seen.add(p); add('test', 'test:' + p, r.t || 'Тест'); } else if (r.at > day2) add('test2', 'test2:' + r.id, r.t || 'Тест ещё раз'); }
    for (const f of all("SELECT target FROM follows WHERE uid=? AND target<>? LIMIT 300", u.id, 'u:' + u.id)) add('follow', 'follow:' + f.target, 'Подписка на человека');
    const row = one('SELECT data FROM cab_profiles WHERE uid=?', u.id), d = row ? obj(row.data, {}) : {}, p = d.profile || {}, arr = x => Array.isArray(x) ? x : [], long = (s, n) => String(s || '').trim().length >= n;
    for (const [k, ok, t] of [['ds', p.ds, 'Дата рождения в профиле'], ['ava', p.avatar || u.avatar, 'Фото профиля'], ['about', long(p.about || u.bio, 20), 'Рассказ о себе'], ['city', p.city || u.city, 'Город'], ['head', long(p.headline, 5), 'Чем занимаешься'], ['offer', long(p.offer, 5), 'Чем ты полезен'], ['contact', p.tg || p.ig || u.contact, 'Контакт для связи']]) if (ok) add('prof', 'prof:' + k, t);
    arr(p.biz).slice(0, 3).forEach((b, i) => { if (long(b.name, 2) && long(b.desc, 20)) add('bizadd', 'bizadd:' + i, 'Бизнес «' + b.name + '»'); });
    arr(p.cases).slice(0, 5).forEach((b, i) => { if (long(b.title, 3) && long(b.desc, 20)) add('case', 'case:' + i, 'Кейс «' + b.title + '»'); });
    for (const [l, x] of Object.entries(d.links || {}).slice(0, 200)) if (x && !x.demo && l !== u.login && one('SELECT 1 FROM users WHERE login=?', l)) add('link', 'link:' + l, 'Связь: ' + (x.name || l));
    for (const k of Object.keys(d.tests || {}).slice(0, 60)) add('test', 'ctest:' + clip(k, 40), 'Тест в кабинете');
    const ch = d.ch && (d.ch.act || (d.ch.active ? [d.ch.active] : []));
    for (const a of arr(ch).slice(0, 8)) for (let i = 0; i < Math.min(40, +a.len || 0); i++) if ([0, 1, 2].every(j => (a.marks || {})[i + '-' + j] === 1)) add('ch', `ch:${clip(a.id, 30)}:${clip(a.start, 20)}:${i}`, 'День челленджа');
    const KIND = { reading: 'read', matrix: 'read', 'team-person': 'read', compat: 'pair', key: 'key', ask: 'ask', biz: 'biz', team: 'team' };
    for (const x of arr(d.log)) { const k = KIND[x.k]; if (!k) continue; const ds = x.ds || (String(x.key).match(/\d{2}\.\d{2}\.\d{4}/) || [''])[0]; if (k !== 'read') add(k, 'log:' + x.key, x.t); else if (ds) { if (ds === p.ds) add('self', 'self', 'Разбор себя'); else add('read', 'read:' + ds, 'Разбор другого человека'); } }
    try { for (const r of all('SELECT ds, name FROM radar_runs WHERE uid=? AND total>0 AND seen>=total*0.8 LIMIT 100', u.id)) add('deep', 'deep:' + r.ds, 'Разбор пройден до конца'); } catch (e) {}
    return L;
  }
  /* уведомление о первом начислении: сколько пришло и что это такое */
  function firstPoints(uid, got) { try {
    const sum = k => got.reduce((n, x) => n + (x.w[k] || 0), 0);
    run('INSERT INTO notes(uid,at,kind,from_uid,text,body,link) VALUES(?,?,?,?,?,?,?)', uid, Date.now(), 'points', null, 'Тебе начислены первые баллы',
      `Энергия +${sum('energy')}, ресурсы +${sum('resource')}, состояние +${sum('state')}. Баланс всегда виден вверху страницы. Он растёт, когда ты проходишь тесты, делаешь разборы, играешь и находишь людей. На баллы открываются карты «Возможности»: голосовое от Александра, личный разбор, картина или встреча.`, 'karty#bally');
  } catch (e) { console.error('vozm points', e.message); } }
  function scan(u) {
    const first = st(u.id).fresh, have = new Set(all('SELECT ref FROM wallet_log WHERE uid=? AND ref IS NOT NULL', u.id).map(r => r.ref)), today = {}, got = []; let worth = 0;
    const L = deeds(u).filter(x => !have.has(x[1])); if (!L.length) return got;
    for (const r of all('SELECT kind, COUNT(*) n FROM wallet_log WHERE uid=? AND at>? GROUP BY kind', u.id, Date.now() - 864e5)) today[r.kind] = r.n;
    atomic(() => { for (const [k, ref, t] of L) {
      const [energy, resource, state, cap] = V.EARN[k], kind = k === 'hello' ? 'gift-hello' : k; if ((today[kind] || 0) >= cap * (first ? 5 : 1)) continue;
      const was = W.get(u.id), now = W.add(u.id, { energy, resource, state }, kind, ref); if (!now) continue; today[kind] = (today[kind] || 0) + 1;
      const w = Object.fromEntries(K3.map(x => [x, now[x] - was[x]])); worth += V.worth(w); got.push({ k, t, w });
    } if (first) setSt(u.id, 'shield', 0); });
    if (got.some(x => x.k === 'hello')) firstPoints(u.id, got);
    if (worth && GM && GM.xp) try { GM.xp(u.id, Math.min(500, Math.round(worth / 8)), 'Дела на платформе'); } catch (e) { console.error('vozm xp', e.message); }
    return got;
  }

  /* ---------- карты человека ---------- */
  const code = id => 'РА-' + String(id * 7919 % 9973).padStart(4, '0') + '-' + id;
  const mine = r => ({ id: r.id, code: code(r.id), card: r.card, at: r.at, upd: r.upd, status: r.status, price: obj(r.price, {}), name: r.name, pct: r.pct, pick: r.pick, contact: r.contact, msg: r.msg, ans: obj(r.ans, null), reply: r.reply, gift: r.gift, till: r.till });
  const active = (uid, id) => one(`SELECT id FROM vozm_open WHERE uid=? AND card=? AND status IN ${LIVE}`, uid, id);
  const put = (uid, c, status, price, gift, till) => Number(run('INSERT INTO vozm_open(uid,card,at,upd,status,price,name,pct,gift,till) VALUES(?,?,?,?,?,?,?,?,?,?)', uid, c.id, Date.now(), Date.now(), status, JSON.stringify(price), c.n, c.pct || null, gift || null, till || null).lastInsertRowid);
  function boost(uid, card, x, days) { const till = Date.now() + days * 864e5; setSt(uid, 'boost', JSON.stringify([...boosts(uid), { card, e: x.e ? 1 : 0, r: x.r ? 1 : 0, s: x.s ? 1 : 0, till }])); return till; }
  /* карты, которые срабатывают сами */
  const badges = uid => obj((one('SELECT badges FROM users WHERE id=?', uid) || {}).badges, []);
  function check(u, c) {
    if (c.auto === 'boost' && boosts(u.id).some(b => b.card === c.id)) throw no('Это усиление уже действует. Открой карту снова, когда оно закончится');
    if (c.auto === 'badge' && badges(u.id).includes(c.badge)) throw no('Этот знак уже в твоём профиле');
    if (c.auto === 'shield' && st(u.id).shield) throw no('Щит уже у тебя. Он ждёт своего дня');
    if (c.auto === 'week' && st(u.id).week <= Date.now() - WEEK) throw no('Дар недели и так тебя ждёт. Сначала открой его');
  }
  function fire(u, c) {
    if (c.auto === 'boost') return boost(u.id, c.id, c, c.days);
    if (c.auto === 'badge') run('UPDATE users SET badges=? WHERE id=?', JSON.stringify([...badges(u.id), c.badge]), u.id);
    if (c.auto === 'shield') setSt(u.id, 'shield', 1); if (c.auto === 'week') setSt(u.id, 'week', 0);
    return null;
  }
  const dsOf = uid => { const r = one('SELECT data FROM cab_profiles WHERE uid=?', uid); return clip((r && obj(r.data, {}).profile || {}).ds, 10); };
  const me = (u, got) => { const s = st(u.id), M = usedMap(); return { w: W.get(u.id), got: got || [], mine: all('SELECT * FROM vozm_open WHERE uid=? ORDER BY id DESC LIMIT 200', u.id).map(mine), used: M, boost: boosts(u.id), shield: !!s.shield, week: s.week + WEEK, contact: u.contact || '', who: { name: u.name || '', login: u.login, ds: dsOf(u.id) }, now: Date.now() }; };

  const U = (m, p, fn) => route(m, p, async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); try { return await fn(q, s, u, pr); } catch (e) { if (e.game) return json(s, 409, { error: e.message, short: e.short }); throw e; } });
  route('GET', '/api/vozm', (q, s) => { const E = edits(), M = usedMap(); json(s, 200, { cards: V.CARDS.map(c => view(live(c, E), M)) }); });
  U('GET', '/api/vozm/me', (q, s, u) => { const got = scan(u); json(s, 200, me(u, got)); });
  U('POST', '/api/vozm/open', async (q, s, u) => {
    if (limited(ipOf(q), 'vo', 60)) return json(s, 429, { error: 'Слишком часто. Подожди немного' });
    const b = await body(q, 2e3), c = cardOf(String(b.id)); if (!c || c.off) throw no('Эта карта сейчас закрыта');
    if (active(u.id, c.id)) throw no('Эта карта уже у тебя. Сначала используй её'); check(u, c);
    if (c.limit && used(c.id) >= c.limit) throw no('В этом месяце эту карту уже разобрали. Первого числа она вернётся');
    const id = atomic(() => {
      const w = W.get(u.id); if (b.mix && K3.some(k => w[k] < c.price[k])) { const d = V.cover(w, c.price); if (d) W.move(u.id, d, 'back-change'); }
      const id = put(u.id, c, c.kind === 'auto' ? 'done' : 'open', c.price); W.spend(u.id, c.price, 'vozm', 'vozm:' + id); const till = c.kind === 'auto' ? fire(u, c) : null; if (till) run('UPDATE vozm_open SET till=? WHERE id=?', till, id); return id;
    });
    emit(SUBS.admin, 'vozm', { t: 'open', name: u.name || u.login, login: u.login, card: c.n }); json(s, 200, { id, ...me(u) });
  });
  const own = (u, p) => { const r = one('SELECT * FROM vozm_open WHERE id=? AND uid=?', +p.id, u.id); if (!r) throw no('Карта не найдена'); return r; };
  const refund = (r, why) => { const p = obj(r.price, {}); if (V.worth({ energy: 0, resource: 0, state: 0, ...p })) W.add(r.uid, p, 'back-' + why, 'back:' + r.id); };
  U('POST', '/api/vozm/mine/:id', async (q, s, u, p) => {
    if (limited(ipOf(q), 'vm', 120)) return json(s, 429, { error: 'Слишком часто. Подожди немного' });
    const b = await body(q, 1e4), r = own(u, p), c = cardOf(r.card) || {}; if (r.status !== 'open' && !(r.status === 'ask' && b.t === 'ask')) throw no('Заявка по этой карте уже отправлена');
    if (b.t === 'back') { atomic(() => { run("UPDATE vozm_open SET status='back', upd=? WHERE id=?", Date.now(), r.id); refund(r, 'self'); }); return json(s, 200, me(u)); }
    const need = c.kind === 'pct', pick = b.pick == null ? r.pick : String(b.pick); if (need && pick && !(c.on || []).includes(pick)) throw no('Эта карта к такому продукту не подходит');
    if (b.t === 'pick') { run('UPDATE vozm_open SET pick=?, upd=? WHERE id=?', pick || null, Date.now(), r.id); return json(s, 200, me(u)); }
    if (b.t !== 'ask') throw no('Неизвестное действие'); if (need && !pick) throw no('Выбери продукт, к которому применить карту');
    const contact = clip(b.contact, 80).trim(); if (contact.length < 3) throw no('Оставь контакт, чтобы Александр мог ответить');
    /* страница, открытая до обновления, присылает одну строку msg без ответов: принимаем и её */
    const x = b.ans && typeof b.ans === 'object' ? Q.clean(r.card, need ? pick : null, b.ans) : null; if (x && x.err) throw no(x.err.m, { short: x.err.k });
    const msg = x ? Q.lines(r.card, need ? pick : null, x.a, Q.mine).join('\n') : clip(b.msg, 1000).trim(), more = r.status === 'ask';
    run("UPDATE vozm_open SET status='ask', pick=?, contact=?, msg=?, ans=?, upd=? WHERE id=?", need ? pick : null, contact, msg, x ? JSON.stringify(x.a) : null, Date.now(), r.id);
    IB.send({ kind: 'card', ref: 'card:' + r.id, u, contact, tab: 'vozm', title: `Карта «${r.name}»${need ? ', ' + V.PRODUCTS[pick][0] : ''}`, text: [`${code(r.id)}. ${c.d || ''}${need ? `\nПродукт: ${V.PRODUCTS[pick][0]}, ты берёшь на себя ${r.pct}%` : ''}`, msg].filter(Boolean).join('\n\n') });
    if (!u.contact) run('UPDATE users SET contact=? WHERE id=?', contact, u.id);
    emit(SUBS.admin, 'vozm', { t: 'ask', more, id: r.id, name: u.name || u.login, login: u.login, card: r.name, contact }); json(s, 200, me({ ...u, contact }));
  });

  /* ---------- дар недели ----------
     Сервер заранее решает, что лежит во всех трёх сферах, и потом честно показывает две неоткрытые */
  const pick = L => { let x = Math.random() * L.reduce((a, b) => a + b[0], 0); for (const b of L) if ((x -= b[0]) < 0) return b[1]; return L[0][1]; };
  function orb(u) {
    const kind = pick([[44, 's'], [25, 'm'], [8, 'l'], [9, 'boost'], [5, st(u.id).shield ? 's' : 'shield'], [9, 'card']]), rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    if (kind === 'boost') return { k: 'boost', t: 'Сутки двойной энергии' }; if (kind === 'shield') return { k: 'shield', t: 'Щит серии' };
    if (kind === 'card') { const E = edits(), L = V.CARDS.filter(c => c.kind === 'ra' && c.v <= 180).map(c => live(c, E)).filter(c => !c.off && !active(u.id, c.id) && (!c.limit || used(c.id) < c.limit)); if (L.length) { const c = L[rnd(0, L.length - 1)]; return { k: 'card', id: c.id, t: 'Карта «' + c.n + '»' }; } }
    const z = kind === 'l' ? [500, 160, 40] : kind === 'm' ? [240, 70, 15] : [120, 30, 6], f = .8 + Math.random() * .4; return { k: 'w', w: { energy: Math.round(z[0] * f), resource: Math.round(z[1] * f), state: Math.round(z[2] * f) } };
  }
  U('POST', '/api/vozm/week', async (q, s, u) => {
    const b = await body(q, 1e3), i = [0, 1, 2].includes(+b.i) ? +b.i : 0, t = st(u.id); if (t.week > Date.now() - WEEK) throw no('Дар недели уже открыт. Новый придёт через семь дней');
    const orbs = [orb(u), orb(u), orb(u)], g = orbs[i];
    const open = atomic(() => { setSt(u.id, 'week', Date.now()); if (g.k === 'w') W.add(u.id, g.w, 'gift-week', 'week:' + Date.now()); else if (g.k === 'boost') boost(u.id, 'week', { e: 1 }, 1); else if (g.k === 'shield') setSt(u.id, 'shield', 1); else return put(u.id, cardOf(g.id), 'open', {}, 'week'); });
    json(s, 200, { i, orbs, open: open || null, ...me(u) });
  });

  /* ---------- переплавка запасов ---------- */
  U('POST', '/api/vozm/change', async (q, s, u) => {
    const b = await body(q, 1e3), r = V.RATES[b.from + '>' + b.to], n = Math.trunc(+b.n); if (!r || !(n > 0) || n > 1e5) throw no('Так переплавить нельзя');
    W.move(u.id, { [b.from]: -n * r[0], [b.to]: n * r[1] }, 'back-change'); json(s, 200, me(u));
  });

  /* ---------- пульт Александра ---------- */
  const ST = { ask: 'ждёт', yes: 'подтверждена', done: 'исполнена', no: 'отклонена' };
  A('GET', '/api/admin/vozm', (q, s) => {
    const E = edits(), M = usedMap();
    json(s, 200, { claims: all("SELECT o.*, u.login, u.name uname, u.contact ucontact FROM vozm_open o LEFT JOIN users u ON u.id=o.uid ORDER BY (o.status='ask') DESC, o.upd DESC LIMIT 300").map(r => ({ ...mine(r), login: r.login, user: r.uname || r.login, contact: r.contact || r.ucontact })), cards: V.CARDS.map(c => ({ ...live(c, E), edited: !!E[c.id], used: M[c.id] || 0 })) });
  });
  A('PATCH', '/api/admin/vozm/claims/:id', async (q, s, a, p) => {
    const b = await body(q, 4e3), r = one('SELECT * FROM vozm_open WHERE id=?', +p.id); if (!r) return json(s, 404, { error: 'Заявки нет' });
    if (!ST[b.status] || b.status === 'ask') return json(s, 400, { error: 'Такого состояния нет' }); if (!['open', 'ask', 'yes'].includes(r.status)) return json(s, 409, { error: 'Заявка уже закрыта' });
    const reply = clip(b.reply ?? r.reply, 600).trim();
    atomic(() => { run('UPDATE vozm_open SET status=?, reply=?, upd=? WHERE id=?', b.status, reply, Date.now(), r.id); if (b.status === 'no') refund(r, 'no'); }); IB.close('card:' + r.id);
    const paid = V.worth({ energy: 0, resource: 0, state: 0, ...obj(r.price, {}) });
    note(r.uid, `Карта «${r.name}»: ` + (b.status === 'yes' ? 'Александр подтвердил.' : b.status === 'done' ? 'исполнена.' : 'сейчас не получится.' + (paid ? ' Всё вернулось на баланс.' : '')) + (reply ? ' ' + reply : '')); json(s, 200, { ok: true });
  });
  A('PUT', '/api/admin/vozm/cards/:id', async (q, s, a, p) => {
    const c = V.byId[p.id]; if (!c) return json(s, 404, { error: 'Карты нет' }); const b = await body(q, 1e4), E = { ...edits() }; if (b.reset) { delete E[c.id]; kvSet('vozm', E); return json(s, 200, c); }
    const x = { ...(E[c.id] || {}) }, int = (v, max) => Math.max(0, Math.min(max, Math.trunc(+v) || 0));
    for (const [k, n] of [['n', 60], ['d', 400], ['t', 200]]) if (b[k] != null && clip(b[k], n).trim()) x[k] = clip(b[k], n).trim();
    if (b.price) { x.price = Object.fromEntries(K3.map(k => [k, int(b.price[k], 1e6)])); if (!V.worth(x.price)) return json(s, 400, { error: 'Цена не может быть нулевой' }); }
    if (b.limit != null) x.limit = int(b.limit, 9999); if (b.off != null) x.off = !!b.off; if (c.kind === 'pct' && b.pct != null) x.pct = Math.max(1, Math.min(100, int(b.pct, 100)));
    E[c.id] = x; kvSet('vozm', E); json(s, 200, live(c));
  });
  /* подарок лично от Александра: карта или запасы */
  A('POST', '/api/admin/vozm/give', async (q, s) => {
    const b = await body(q, 4e3), u = one('SELECT * FROM users WHERE login=?', String(b.login || '').trim().toLowerCase().replace(/^@/, '')); if (!u) return json(s, 404, { error: 'Такого логина нет' });
    const text = clip(b.text, 120).trim();
    if (b.card) { const c = cardOf(String(b.card)); if (!c || c.kind === 'auto') return json(s, 400, { error: 'Эту карту подарить нельзя' }); if (active(u.id, c.id)) return json(s, 409, { error: 'Такая карта у человека уже открыта' }); put(u.id, c, 'open', {}, 'ra'); note(u.id, `Александр дарит тебе карту «${c.n}». ` + text); }
    else { const w = Object.fromEntries(K3.map(k => [k, Math.max(0, Math.min(1e5, Math.trunc(+(b.w || {})[k]) || 0))])); if (!V.worth(w)) return json(s, 400, { error: 'Укажи, что подарить' }); W.add(u.id, w, 'gift-ra', 'ra:' + Date.now() + ':' + Math.random().toString(36).slice(2, 7)); note(u.id, 'Подарок от Александра уже на твоём балансе. ' + text, 'karty'); }
    json(s, 200, { ok: true });
  });

  /* для магазина запасов (ra-shop.js): карта из бокса, щит и неделя света поверх уже действующих */
  return {
    pool: uid => { const E = edits(), M = usedMap(); return V.CARDS.map(c => live(c, E)).filter(c => c.kind === 'ra' && !c.off && (!c.limit || (M[c.id] || 0) < c.limit) && !(uid && active(uid, c.id))).map(c => ({ ...c, v: V.worth(c.price) / 9 })); },
    put: (uid, c, price) => put(uid, c, 'open', price),
    drop: (uid, id) => Number(run("UPDATE vozm_open SET status='back', upd=? WHERE id=? AND uid=? AND status='open'", Date.now(), id, uid).changes),
    /* для галереи (ra-art.js): карты, где Александр берёт на себя часть цены картины. take применяет карту к заказу, settle закрывает её после оплаты или возвращает человеку */
    paint: uid => all("SELECT * FROM vozm_open WHERE uid=? AND status='open' AND pct>0", uid).filter(r => ((V.byId[r.card] || {}).on || []).includes('paint')).map(r => ({ id: r.id, name: r.name, pct: r.pct })),
    take: (uid, id, msg, contact) => Number(run("UPDATE vozm_open SET status='yes', pick='paint', msg=?, contact=?, upd=? WHERE id=? AND uid=? AND status='open'", clip(msg, 300), contact, Date.now(), id, uid).changes),
    settle: (id, ok) => Number(run(`UPDATE vozm_open SET status=?, upd=? WHERE id=? AND status IN ('yes','done')`, ok ? 'done' : 'open', Date.now(), id).changes),
    shield: uid => { if (st(uid).shield) return false; setSt(uid, 'shield', 1); return true; },
    svet: (uid, days) => { const L = boosts(uid), was = L.find(b => b.card === 'force-svet'), till = (was ? was.till : Date.now()) + days * 864e5; setSt(uid, 'boost', JSON.stringify([...L.filter(b => b !== was), { card: 'force-svet', e: 1, r: 1, s: 1, till }])); return till; }
  };
};
