/* РаДар · маркетплейс возможностей (страница /market): люди размещают свои бизнесы и услуги, РаДар берёт комиссию с выполненного заказа.
   Бизнес: wait на проверке у Александра → live в потоке связей · no вернули с ответом · off хозяин снял · ban снял Александр. Правки одобренного бизнеса ждут проверки в next, старый вид остаётся на сайте.
   Услуги добавляет хозяин одобренного бизнеса, они публикуются сразу; Александр может снять любую (ban).
   Заказ: new → offer продавец назвал сумму → work покупатель согласен → done выполнен; no отказ продавца, off отмена, stop не состоялся.
   Деньги идут от покупателя продавцу напрямую. Комиссия начисляется продавцу при done (fee_st due) → ask он сообщил о переводе → paid Александр подтвердил; free без комиссии.
   Долг старше days дней: услуги продавца не видны и не заказываются, пока он не сообщит о переводе.
   GET  /api/mk                витрина · GET /api/mk/f/:id снимок · GET /api/mk/me всё моё
   POST /api/mk/file?w=&h=     тело: сжатый снимок
   POST /api/mk/biz · PUT /api/mk/biz/:id {…|status:'off'|'live'} · DELETE /api/mk/biz/:id
   POST /api/mk/items {bid,…} · PUT /api/mk/items/:id · DELETE /api/mk/items/:id
   POST /api/mk/orders {item|biz, msg, when, contact, agree, seen} · POST /api/mk/orders/:id {act, sum, reply, text}
   POST /api/mk/pay {cur}      продавец сообщает, что перевёл комиссию
   GET  /api/admin/mk · PUT /api/admin/mk/cfg · PATCH /api/admin/mk/{biz|items|orders|pays}/:id */
'use strict';
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), M = require('./ra-market-core');
const DAY = 864e5, FMAX = 9e5, FID = /^[a-f0-9]{24}$/, FILES = 80; let DIR = '';
module.exports = function install({ db, dir, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, IB }) {
  DIR = dir; try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { console.error('market dir', e.message); }
  db.exec(`CREATE TABLE IF NOT EXISTS mk_biz(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, at INTEGER, upd INTEGER, ok_at INTEGER, status TEXT, data TEXT, next TEXT, reply TEXT, docs TEXT);
CREATE TABLE IF NOT EXISTS mk_items(id INTEGER PRIMARY KEY AUTOINCREMENT, bid INTEGER, uid INTEGER, at INTEGER, upd INTEGER, status TEXT, data TEXT, reply TEXT);
CREATE TABLE IF NOT EXISTS mk_files(id TEXT PRIMARY KEY, uid INTEGER, at INTEGER, mime TEXT, w INTEGER, h INTEGER);
CREATE TABLE IF NOT EXISTS mk_orders(id INTEGER PRIMARY KEY AUTOINCREMENT, bid INTEGER, item INTEGER, uid INTEGER, sid INTEGER, login TEXT, slogin TEXT, name TEXT, bname TEXT, cur TEXT, price TEXT, sum REAL, pct REAL, fee REAL, fee_st TEXT DEFAULT '', fee_at INTEGER, pay INTEGER, warn INTEGER DEFAULT 0, status TEXT, at INTEGER, upd INTEGER, contact TEXT, scontact TEXT, msg TEXT, due TEXT, reply TEXT, issue TEXT, docs TEXT);
CREATE TABLE IF NOT EXISTS mk_pays(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, login TEXT, cur TEXT, sum REAL, at INTEGER, upd INTEGER, status TEXT, reply TEXT);
CREATE INDEX IF NOT EXISTS mk_items_b ON mk_items(bid);
CREATE INDEX IF NOT EXISTS mk_orders_u ON mk_orders(uid, id);
CREATE INDEX IF NOT EXISTS mk_orders_s ON mk_orders(sid, id);`);
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a), add = (q, ...a) => Number(run(q, ...a).lastInsertRowid);
  const no = m => Object.assign(new Error(m), { game: true }), str = (v, n) => clip(v, n).trim(), obj = s => { try { return JSON.parse(s) || {}; } catch (e) { return {}; } }, now = () => Date.now();
  const atomic = fn => { db.exec('SAVEPOINT mk'); try { const x = fn(); db.exec('RELEASE mk'); return x; } catch (e) { db.exec('ROLLBACK TO mk'); db.exec('RELEASE mk'); throw e; } };
  const guard = fn => async (q, s, a, p) => { try { return await fn(q, s, a, p); } catch (e) { if (e.game) return json(s, 409, { error: e.message }); throw e; } };
  const U = (m, p, fn) => route(m, p, guard(async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); return fn(q, s, u, pr); })), Z = (m, p, fn) => A(m, p, guard(fn));
  const note = (uid, text, link) => { try { if (uid) run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', uid, now(), 'mk', null, clip(text, 300), link || 'market#my'); } catch (e) { console.error('market note', e.message); } };
  const cfg = () => ({ pct: M.PCT, days: M.DAYS, pay: '', ...(kvGet('market', {}) || {}) }), nameOf = u => u.name || u.login;

  /* ---------- снимки ---------- */
  const MIME = b => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF ? 'image/jpeg' : b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : '';
  const raw = q => new Promise((ok, bad) => { let n = 0; const ch = []; q.on('data', c => { n += c.length; if (n > FMAX) { bad(Object.assign(new Error('too big'), { code: 413 })); q.destroy(); } else ch.push(c); }); q.on('end', () => ok(Buffer.concat(ch))); q.on('error', bad); });
  const mine = (id, uid) => typeof id === 'string' && FID.test(id) && one('SELECT 1 FROM mk_files WHERE id=? AND uid=?', id, uid);
  route('GET', '/api/mk/f/:id', (q, s, a, p) => {
    const m = FID.test(p.id) && one('SELECT * FROM mk_files WHERE id=?', p.id); if (!m) return json(s, 404, { error: 'нет' });
    const st = fs.createReadStream(path.join(dir, m.id)); st.on('error', () => { if (!s.headersSent) json(s, 404, { error: 'нет' }); else s.destroy(); });
    st.on('open', () => { s.writeHead(200, { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin' }); st.pipe(s); });
  });
  U('POST', '/api/mk/file', async (q, s, u) => {
    if (limited(ipOf(q), 'mf', 60)) return json(s, 429, { error: 'Слишком часто. Подожди немного' }); if (one('SELECT COUNT(*) n FROM mk_files WHERE uid=?', u.id).n >= FILES) throw no('Слишком много фото. Убери лишние услуги, и завтра место освободится');
    const b = await raw(q), mime = MIME(b); if (!mime) throw no('Подойдёт фото JPEG или WebP'); const id = crypto.randomBytes(12).toString('hex'); fs.writeFileSync(path.join(dir, id), b); run('INSERT INTO mk_files(id,uid,at,mime) VALUES(?,?,?,?)', id, u.id, now(), mime); json(s, 200, { id });
  });

  /* ---------- бизнесы и услуги ---------- */
  const biz = r => r && { id: r.id, uid: r.uid, at: r.at, upd: r.upd, ok_at: r.ok_at, status: r.status, reply: r.reply || '', ...obj(r.data), next: r.next ? obj(r.next) : null }, getB = id => biz(one('SELECT * FROM mk_biz WHERE id=?', Math.trunc(+id) || 0));
  const item = r => r && { id: r.id, bid: r.bid, uid: r.uid, at: r.at, upd: r.upd, status: r.status, reply: r.reply || '', ...obj(r.data) }, getI = id => item(one('SELECT * FROM mk_items WHERE id=?', Math.trunc(+id) || 0));
  const late = (uid, c = cfg()) => !!one("SELECT 1 FROM mk_orders WHERE sid=? AND fee_st='due' AND fee_at<? LIMIT 1", uid, now() - c.days * DAY);
  const doneN = bid => one("SELECT COUNT(*) n FROM mk_orders WHERE bid=? AND status='done'", bid).n;
  const pubB = b => { const u = one('SELECT login, name FROM users WHERE id=?', b.uid) || {}; return { id: b.id, name: b.name, cat: b.cat, city: b.city, online: b.online, desc: b.desc, img: b.img, cur: b.cur, at: b.ok_at, login: u.login, owner: u.name || u.login, done: doneN(b.id) }; };
  const pubI = x => ({ id: x.id, bid: x.bid, title: x.title, desc: x.desc, mode: x.mode, sum: x.sum, cur: x.cur, term: x.term, img: x.img, at: x.at });
  route('GET', '/api/mk', (q, s) => {
    const c = cfg(), L = all("SELECT * FROM mk_biz WHERE status='live' ORDER BY ok_at DESC LIMIT 500").map(biz), stop = new Set([...new Set(L.map(b => b.uid))].filter(id => late(id, c))), B = L.filter(b => !stop.has(b.uid)).map(pubB), on = new Set(B.map(b => b.id));
    json(s, 200, { biz: B, items: all("SELECT * FROM mk_items WHERE status='live' ORDER BY id DESC LIMIT 2000").map(item).filter(x => on.has(x.bid)).map(pubI), pct: c.pct, days: c.days });
  });
  function bizData(b, u, was = {}) {
    const o = { name: str(b.name, 60), cat: M.byCat[b.cat] ? b.cat : '', city: str(b.city, 60), online: !!b.online, desc: str(b.desc, 900), link: str(b.link, 200), contact: str(b.contact, 80), cur: M.CUR[b.cur] ? b.cur : 'EUR', img: b.img ? String(b.img) : '' };
    if (o.name.length < 2) throw no('Напиши название бизнеса'); if (!o.cat) throw no('Выбери сферу'); if (o.desc.length < 40) throw no('Расскажи о деле чуть подробнее: что делаешь и для кого, от 40 символов'); if (!o.city && !o.online) throw no('Укажи город или отметь, что работаешь онлайн');
    if (o.contact.length < 3) throw no('Оставь контакт для заказов'); if (M.leak(o.name + ' ' + o.desc)) throw no('Убери контакты из описания. Покупатель увидит их, когда ты примешь заказ');
    if (o.link) { if (!/^https?:\/\//i.test(o.link)) o.link = 'https://' + o.link; if (!/^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(o.link)) throw no('Проверь ссылку на сайт или соцсеть'); }
    if (o.img && o.img !== was.img && !mine(o.img, u.id)) throw no('Фото не загрузилось. Добавь его ещё раз'); return o;
  }
  function itemData(b, u, z, was = {}) {
    const o = { title: str(b.title, 80), desc: str(b.desc, 900), mode: M.MODES[b.mode] ? b.mode : 'fix', sum: M.cents(b.sum) || 0, cur: z.cur, term: str(b.term, 40), img: b.img ? String(b.img) : '' };
    if (o.title.length < 3) throw no('Напиши название услуги'); if (o.mode !== 'ask' && !(o.sum > 0 && o.sum <= 1e7)) throw no('Укажи цену'); if (o.mode === 'ask') o.sum = 0; if (M.leak(o.title + ' ' + o.desc + ' ' + o.term)) throw no('Убери контакты из описания. Покупатель увидит их, когда ты примешь заказ');
    if (o.img && o.img !== was.img && !mine(o.img, u.id)) throw no('Фото не загрузилось. Добавь его ещё раз'); return o;
  }
  const ask = (id, u, d, edit) => { IB.send({ kind: 'mk', ref: 'mkb:' + id, u, contact: d.contact, tab: 'mk', title: `${edit ? 'Правки бизнеса' : 'Новый бизнес'} на проверку: ${d.name}`, text: [`${M.byCat[d.cat].n}${d.city ? ', ' + d.city : ''}${d.online ? ', онлайн' : ''}`, d.desc, d.link ? 'Ссылка: ' + d.link : ''].filter(Boolean).join('\n') }); emit(SUBS.admin, 'mk', { t: 'biz', name: d.name, login: u.login }); };
  const own = (id, u) => { const b = getB(id); if (!b || b.uid !== u.id) throw no('Бизнес не найден'); return b; }, open = "('new','offer','work')";
  const save = (b, d, st, next) => run('UPDATE mk_biz SET data=?, next=?, status=?, upd=? WHERE id=?', JSON.stringify(d), next ? JSON.stringify(next) : null, st, now(), b.id), dataOf = b => { const { id, uid, at, upd, ok_at, status, reply, next, ...d } = b; return d; };

  U('POST', '/api/mk/biz', async (q, s, u) => {
    if (limited(ipOf(q), 'mb', 20)) return json(s, 429, { error: 'Слишком часто. Подожди немного' }); const b = await body(q, 8e3), d = bizData(b, u); if (b.agree !== true) throw no('Прими правила маркетплейса, чтобы продолжить');
    if (one('SELECT COUNT(*) n FROM mk_biz WHERE uid=?', u.id).n >= M.BMAX) throw no(`Можно разместить до ${M.BMAX} бизнесов`);
    const id = add("INSERT INTO mk_biz(uid,at,upd,status,data,docs) VALUES(?,?,?,'wait',?,?)", u.id, now(), now(), JSON.stringify(d), JSON.stringify({ v: M.RULES, at: now(), pct: cfg().pct })); if (!u.contact) run('UPDATE users SET contact=? WHERE id=?', d.contact, u.id); ask(id, u, d); json(s, 200, { id, ...me(u) });
  });
  U('PUT', '/api/mk/biz/:id', async (q, s, u, p) => {
    if (limited(ipOf(q), 'mb', 40)) return json(s, 429, { error: 'Слишком часто. Подожди немного' }); const b = await body(q, 8e3), z = own(p.id, u); if (z.status === 'ban') throw no('Александр снял этот бизнес. Напиши ему, чтобы вернуть');
    if (b.status) { if (b.status === 'off' && z.status === 'live') run("UPDATE mk_biz SET status='off', upd=? WHERE id=?", now(), z.id); else if (b.status === 'live' && z.status === 'off') run("UPDATE mk_biz SET status='live', upd=? WHERE id=?", now(), z.id); else throw no('Сейчас это сделать нельзя'); return json(s, 200, me(u)); }
    const old = dataOf(z), d = bizData(b, u, { img: (z.next && z.next.img) === b.img ? b.img : z.img }); if (d.cur !== old.cur && one('SELECT 1 FROM mk_items WHERE bid=?', z.id)) throw no('Валюту можно менять, пока нет услуг');
    if (['wait', 'no'].includes(z.status)) { save(z, d, 'wait'); ask(z.id, u, d); }
    /* контакт и валюта посетителям не видны, их проверять не нужно */
    else { const live = { ...old, contact: d.contact, cur: d.cur }, same = ['name', 'cat', 'city', 'online', 'desc', 'link', 'img'].every(k => (d[k] || '') === (old[k] || '')); save(z, live, z.status, same ? null : d); if (same) IB.close('mkb:' + z.id); else ask(z.id, u, d, 1); }
    json(s, 200, me(u));
  });
  U('DELETE', '/api/mk/biz/:id', (q, s, u, p) => { const z = own(p.id, u); if (z.status === 'ban') throw no('Александр снял этот бизнес. Напиши ему'); if (one(`SELECT 1 FROM mk_orders WHERE bid=? AND status IN ${open}`, z.id)) throw no('По бизнесу есть заказы в работе. Сначала заверши их'); atomic(() => { run('DELETE FROM mk_items WHERE bid=?', z.id); run('DELETE FROM mk_biz WHERE id=?', z.id); }); IB.close('mkb:' + z.id); json(s, 200, me(u)); });
  const okBiz = z => { if (!['live', 'off'].includes(z.status)) throw no(z.status === 'wait' ? 'Услуги откроются, когда Александр одобрит бизнес' : 'Сначала бизнес должен пройти проверку'); return z; };
  U('POST', '/api/mk/items', async (q, s, u) => {
    if (limited(ipOf(q), 'mi', 60)) return json(s, 429, { error: 'Слишком часто. Подожди немного' }); const b = await body(q, 8e3), z = okBiz(own(b.bid, u)), d = itemData(b, u, z); if (one('SELECT COUNT(*) n FROM mk_items WHERE bid=?', z.id).n >= M.IMAX) throw no(`В одном бизнесе до ${M.IMAX} услуг`);
    add("INSERT INTO mk_items(bid,uid,at,upd,status,data) VALUES(?,?,?,?,'live',?)", z.id, u.id, now(), now(), JSON.stringify(d)); emit(SUBS.admin, 'mk', { t: 'item', name: d.title, login: u.login }); json(s, 200, me(u));
  });
  const ownI = (id, u) => { const x = getI(id); if (!x || x.uid !== u.id) throw no('Услуга не найдена'); if (x.status === 'ban') throw no('Александр снял эту услугу. Напиши ему, чтобы вернуть'); return x; };
  U('PUT', '/api/mk/items/:id', async (q, s, u, p) => {
    const b = await body(q, 8e3), x = ownI(p.id, u), z = okBiz(own(x.bid, u)); if (b.status) { if (!['live', 'off'].includes(b.status)) throw no('Такого состояния нет'); run('UPDATE mk_items SET status=?, upd=? WHERE id=?', b.status, now(), x.id); }
    else run('UPDATE mk_items SET data=?, upd=? WHERE id=?', JSON.stringify(itemData(b, u, z, x)), now(), x.id); json(s, 200, me(u));
  });
  U('DELETE', '/api/mk/items/:id', (q, s, u, p) => { run('DELETE FROM mk_items WHERE id=?', ownI(p.id, u).id); json(s, 200, me(u)); });

  /* ---------- заказы ---------- */
  const view = (r, sell) => { const on = ['work', 'done', 'stop'].includes(r.status), o = { id: r.id, code: M.code(r.id), bid: r.bid, item: r.item, name: r.name, bname: r.bname, cur: r.cur, price: r.price, sum: r.sum, status: r.status, at: r.at, upd: r.upd, msg: r.msg, due: r.due, reply: r.reply, issue: r.issue || '' }; return sell ? { ...o, who: r.uid ? r.login : '', contact: on ? r.contact : '', pct: r.pct, fee: r.fee, fee_st: r.fee_st, fee_at: r.fee_at } : { ...o, who: r.sid ? r.slogin : '', contact: on ? r.scontact : '' }; };
  const debt = uid => all("SELECT cur, SUM(fee) sum, COUNT(*) n, MIN(fee_at) at FROM mk_orders WHERE sid=? AND fee_st='due' GROUP BY cur", uid).map(r => ({ ...r, sum: M.cents(r.sum) }));
  function me(u) {
    const c = cfg(), id = u.id; return { biz: all('SELECT * FROM mk_biz WHERE uid=? ORDER BY id DESC', id).map(r => ({ ...biz(r), done: doneN(r.id) })), items: all('SELECT * FROM mk_items WHERE uid=? ORDER BY id DESC', id).map(item),
      sales: all('SELECT * FROM mk_orders WHERE sid=? ORDER BY id DESC LIMIT 200', id).map(r => view(r, 1)), orders: all('SELECT * FROM mk_orders WHERE uid=? ORDER BY id DESC LIMIT 200', id).map(r => view(r)), debt: debt(id), pays: all('SELECT id, cur, sum, at, upd, status, reply FROM mk_pays WHERE uid=? ORDER BY id DESC LIMIT 30', id), late: late(id, c), cfg: c, contact: (one('SELECT contact FROM users WHERE id=?', id) || {}).contact || '', city: u.city || '', login: u.login, now: now() };
  }
  U('GET', '/api/mk/me', (q, s, u) => json(s, 200, me(u)));
  U('POST', '/api/mk/orders', async (q, s, u) => {
    if (limited(ipOf(q), 'mo', 30)) return json(s, 429, { error: 'Слишком часто. Подожди немного' }); const b = await body(q, 8e3), x = b.item ? getI(b.item) : null; if (b.item && (!x || x.status !== 'live')) throw no('Этой услуги сейчас нет'); const z = getB(x ? x.bid : b.biz), c = cfg();
    if (!z || z.status !== 'live' || late(z.uid, c)) throw no('Этот бизнес сейчас не принимает заказы'); if (z.uid === u.id) throw no('Это твой бизнес'); if (b.agree !== true) throw no('Прими правила маркетплейса, чтобы продолжить');
    const msg = str(b.msg, 1500), contact = str(b.contact, 80), due = str(b.when, 60); if (msg.length < (x ? 3 : 10)) throw no('Опиши, что тебе нужно'); if (contact.length < 3) throw no('Оставь контакт для связи'); if (x && b.seen !== M.price(x)) throw no('Цена обновилась. Открой услугу заново');
    if (one("SELECT COUNT(*) n FROM mk_orders WHERE uid=? AND status='new'", u.id).n >= 10) throw no('У тебя уже 10 заказов без ответа. Дождись ответа или отмени лишние'); const v = one('SELECT login FROM users WHERE id=?', z.uid);
    const id = add("INSERT INTO mk_orders(bid,item,uid,sid,login,slogin,name,bname,cur,price,sum,pct,status,at,upd,contact,scontact,msg,due,docs) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'new',?,?,?,?,?,?,?)", z.id, x ? x.id : null, u.id, z.uid, u.login, v.login, x ? x.title : 'Своя задача', z.name, z.cur, x ? M.price(x) : 'По договорённости', x && x.mode === 'fix' ? x.sum : null, c.pct, now(), now(), contact, z.contact, msg, due, JSON.stringify({ v: M.RULES, at: now() }));
    if (!u.contact) run('UPDATE users SET contact=? WHERE id=?', contact, u.id); note(z.uid, `Новый заказ: ${x ? x.title : 'своя задача'}. ${nameOf(u)} ждёт ответа`, 'market#o' + id); emit(SUBS.admin, 'mk', { t: 'order', name: x ? x.title : z.name, login: u.login }); json(s, 200, { id, ...me(u) });
  });
  /* единственное место, где заказ меняет состояние: старое состояние проверяется в самом запросе */
  const move = (r, st, x = {}) => { const K = Object.keys(x); if (!run(`UPDATE mk_orders SET status=?, upd=?${K.map(k => `, ${k}=?`).join('')} WHERE id=? AND status=?`, st, now(), ...K.map(k => x[k]), r.id, r.status).changes) throw no('Заказ уже изменился. Обнови страницу'); };
  const finish = r => { const f = M.fee(r.sum || 0, r.pct); move(r, 'done', { fee: f, fee_st: f > 0 ? 'due' : 'free', fee_at: now() }); return f; };
  U('POST', '/api/mk/orders/:id', async (q, s, u, p) => {
    if (limited(ipOf(q), 'ma', 120)) return json(s, 429, { error: 'Слишком часто. Подожди немного' }); const b = await body(q, 6e3), r = one('SELECT * FROM mk_orders WHERE id=? AND (uid=? OR sid=?)', +p.id, u.id, u.id); if (!r) throw no('Заказ не найден');
    const sell = r.sid === u.id, L = 'market#o' + r.id, T = `«${r.name}»`, reply = str(b.reply, 600), bad = () => no('Заказ уже в другом состоянии. Обнови страницу'), need = (who, ...st) => { if (who !== sell || !st.includes(r.status)) throw bad(); };
    if (b.act === 'take') {
      need(true, 'new', 'offer'); const sum = M.cents(b.sum), z = getB(r.bid); if (!(sum > 0 && sum <= 1e7)) throw no('Укажи сумму заказа'); const it = r.item && getI(r.item), fix = r.status === 'new' && it && r.price === M.cash(sum, r.cur);
      move(r, fix ? 'work' : 'offer', { sum, reply, scontact: z ? z.contact : r.scontact }); note(r.uid, fix ? `${r.bname} берёт в работу ${T}. Контакт для связи уже в заказе` : `${r.bname} называет цену за ${T}: ${M.cash(sum, r.cur)}. Подтверди, чтобы начать`, L);
    } else if (b.act === 'deny') { need(true, 'new', 'offer'); move(r, 'no', { reply }); note(r.uid, `${r.bname} не берёт заказ ${T}.${reply ? ' ' + reply : ''}`, L); }
    else if (b.act === 'agree') { need(false, 'offer'); if (M.cents(b.sum) !== r.sum) throw no('Цена обновилась. Открой заказ заново'); move(r, 'work'); note(r.sid, `${nameOf(u)} соглашается на ${M.cash(r.sum, r.cur)}: ${T}. Контакт уже в заказе`, L); }
    else if (b.act === 'cancel') { need(false, 'new', 'offer'); move(r, 'off'); note(r.sid, `${nameOf(u)} отменяет заказ ${T}`, L); }
    else if (b.act === 'done') { if (r.status !== 'work') throw bad(); const f = finish(r); note(sell ? r.uid : r.sid, sell ? `${r.bname}: заказ ${T} выполнен. Если что-то не так, сообщи из заказа` : `${nameOf(u)} подтверждает, что заказ ${T} выполнен`, L); if (f) note(r.sid, `Комиссия РаДара за ${T}: ${M.cash(f, r.cur)}. Перевести нужно за ${cfg().days} дней`, 'market#my'); emit(SUBS.admin, 'mk', { t: 'done', name: r.name, login: u.login }); }
    else if (b.act === 'stop') { need(true, 'work'); move(r, 'stop', { reply: reply || r.reply }); note(r.uid, `${r.bname} отмечает, что заказ ${T} не состоялся. Если это не так, сообщи из заказа`, L); }
    else if (b.act === 'issue') { const text = str(b.text, 1000); if (!['work', 'done', 'stop'].includes(r.status)) throw bad(); if (text.length < 10) throw no('Опиши, что случилось'); run('UPDATE mk_orders SET issue=? WHERE id=?', `${sell ? 'Продавец' : 'Покупатель'}: ${text}`, r.id); IB.send({ kind: 'mk', ref: `mko:${r.id}:${sell ? 's' : 'b'}`, u, contact: sell ? r.scontact : r.contact, tab: 'mk', title: `Вопрос по заказу ${M.code(r.id)}: ${r.name}`, text: `${sell ? 'Пишет продавец' : 'Пишет покупатель'}. Бизнес: ${r.bname}. Сумма: ${r.sum ? M.cash(r.sum, r.cur) : 'не названа'}.\n${text}` }); }
    else throw no('Такого действия нет'); json(s, 200, me(u));
  });
  U('POST', '/api/mk/pay', async (q, s, u) => {
    const b = await body(q, 1e3), D = debt(u.id).find(x => x.cur === b.cur); if (!D) throw no('Комиссии к переводу нет'); let id;
    atomic(() => { id = add("INSERT INTO mk_pays(uid,login,cur,sum,at,upd,status) VALUES(?,?,?,?,?,?,'ask')", u.id, u.login, D.cur, D.sum, now(), now()); run("UPDATE mk_orders SET fee_st='ask', pay=? WHERE sid=? AND cur=? AND fee_st='due'", id, u.id, D.cur); });
    IB.send({ kind: 'mk', ref: 'mkp:' + id, u, tab: 'mk', title: `Комиссия маркетплейса: ${M.cash(D.sum, D.cur)}`, text: `Продавец сообщает о переводе за выполненные заказы (${D.n}). Проверь поступление и подтверди.` }); emit(SUBS.admin, 'mk', { t: 'pay', name: M.cash(D.sum, D.cur), login: u.login }); json(s, 200, me(u));
  });

  /* ---------- кабинет Александра ---------- */
  Z('GET', '/api/admin/mk', (q, s) => {
    const who = id => { const u = one('SELECT login, name, contact FROM users WHERE id=?', id); return u ? { login: u.login, owner: u.name || u.login } : { login: '', owner: 'аккаунт удалён' }; }, c = cfg();
    json(s, 200, { cfg: c, biz: all("SELECT * FROM mk_biz ORDER BY (status='wait' OR next IS NOT NULL) DESC, upd DESC LIMIT 500").map(r => ({ ...biz(r), ...who(r.uid), late: late(r.uid, c), done: doneN(r.id) })), items: all('SELECT * FROM mk_items ORDER BY id DESC LIMIT 1000').map(item),
      orders: all("SELECT * FROM mk_orders ORDER BY (COALESCE(issue,'')<>'') DESC, id DESC LIMIT 400").map(r => ({ ...view(r, 1), contact: r.contact, scontact: r.scontact, login: r.login, slogin: r.slogin })), pays: all("SELECT * FROM mk_pays ORDER BY (status='ask') DESC, id DESC LIMIT 200"),
      sums: all("SELECT cur, COUNT(*) n, SUM(sum) turn, SUM(CASE WHEN fee_st='paid' THEN fee ELSE 0 END) got, SUM(CASE WHEN fee_st IN ('due','ask') THEN fee ELSE 0 END) wait FROM mk_orders WHERE status='done' GROUP BY cur") });
  });
  Z('PUT', '/api/admin/mk/cfg', async (q, s) => { const b = await body(q, 4e3), pct = M.cents(b.pct), days = Math.trunc(+b.days); if (!(pct >= 0 && pct <= 50)) throw no('Комиссия от 0 до 50 процентов'); if (!(days >= 1 && days <= 90)) throw no('Срок от 1 до 90 дней'); kvSet('market', { pct, days, pay: str(b.pay, 600) }); json(s, 200, cfg()); });
  Z('PATCH', '/api/admin/mk/biz/:id', async (q, s, a, p) => {
    const b = await body(q, 4e3), z = getB(p.id), reply = str(b.reply, 600), say = reply ? ' ' + reply : ''; if (!z) throw no('Бизнеса нет');
    if (b.seen != null && +b.seen !== z.upd) throw no('Хозяин только что изменил бизнес. Обнови страницу и посмотри новую версию'); // одобряем ровно то, что было на экране
    if (b.status === 'live') { const first = !z.ok_at, d = z.next || dataOf(z), st = z.next && z.status === 'off' ? 'off' : 'live'; run('UPDATE mk_biz SET data=?, next=NULL, status=?, reply=?, upd=?, ok_at=COALESCE(ok_at,?) WHERE id=?', JSON.stringify(d), st, reply, now(), now(), z.id); note(z.uid, first ? `Бизнес «${d.name}» одобрен и уже в потоке связей. Добавь услуги, чтобы их можно было заказать.${say}` : `Бизнес «${d.name}»: изменения на сайте.${say}`); }
    else if (b.status === 'no') { if (reply.length < 3) throw no('Напиши, что нужно поправить'); if (z.next) run('UPDATE mk_biz SET next=NULL, reply=?, upd=? WHERE id=?', reply, now(), z.id); else if (z.status === 'wait') run("UPDATE mk_biz SET status='no', reply=?, upd=? WHERE id=?", reply, now(), z.id); else throw no('Этот бизнес уже проверен'); note(z.uid, `Бизнес «${z.name}» ${z.next ? 'остаётся в прежнем виде' : 'пока не опубликован'}.${say}`); }
    else if (b.status === 'ban') { run("UPDATE mk_biz SET status='ban', next=NULL, reply=?, upd=? WHERE id=?", reply, now(), z.id); note(z.uid, `Александр снял бизнес «${z.name}» с маркетплейса.${say}`); } else throw no('Такого состояния нет');
    IB.close('mkb:' + z.id); json(s, 200, { ok: true });
  });
  Z('PATCH', '/api/admin/mk/items/:id', async (q, s, a, p) => { const b = await body(q, 4e3), x = getI(p.id), reply = str(b.reply, 600); if (!x) throw no('Услуги нет'); if (!['live', 'ban'].includes(b.status)) throw no('Такого состояния нет'); run('UPDATE mk_items SET status=?, reply=?, upd=? WHERE id=?', b.status, reply, now(), x.id); note(x.uid, `Александр ${b.status === 'ban' ? 'снял услугу' : 'вернул на сайт услугу'} «${x.title}».${reply ? ' ' + reply : ''}`); json(s, 200, { ok: true }); });
  Z('PATCH', '/api/admin/mk/orders/:id', async (q, s, a, p) => {
    const b = await body(q, 4e3), r = one('SELECT * FROM mk_orders WHERE id=?', +p.id), L = 'market#o' + +p.id; if (!r) throw no('Заказа нет');
    if (b.act === 'done') { if (!['work', 'stop'].includes(r.status)) throw no('Этот заказ нельзя завершить'); const f = finish(r); note(r.sid, `Александр отметил заказ «${r.name}» выполненным.${f ? ` Комиссия: ${M.cash(f, r.cur)}` : ''}`, L); note(r.uid, `Александр отметил заказ «${r.name}» выполненным`, L); }
    else if (b.act === 'stop') { if (!['new', 'offer', 'work', 'done'].includes(r.status) || ['paid', 'ask'].includes(r.fee_st)) throw no('Этот заказ нельзя отменить'); move(r, 'stop', { fee: null, fee_st: '', fee_at: null }); for (const id of [r.uid, r.sid]) note(id, `Александр закрыл заказ «${r.name}» как несостоявшийся`, L); }
    else if (b.act === 'free') { if (r.fee_st !== 'due') throw no('Комиссии к переводу здесь нет'); run("UPDATE mk_orders SET fee_st='free' WHERE id=?", r.id); note(r.sid, `Александр снял комиссию за заказ «${r.name}»`, L); }
    else if (b.act === 'ok') run('UPDATE mk_orders SET issue=NULL WHERE id=?', r.id); else throw no('Такого действия нет');
    for (const k of ['s', 'b']) IB.close(`mko:${r.id}:${k}`); json(s, 200, { ok: true });
  });
  Z('PATCH', '/api/admin/mk/pays/:id', async (q, s, a, p) => {
    const b = await body(q, 4e3), r = one("SELECT * FROM mk_pays WHERE id=? AND status='ask'", +p.id), reply = str(b.reply, 600); if (!r) throw no('Этот перевод уже проверен'); if (!['ok', 'no'].includes(b.status)) throw no('Такого состояния нет');
    atomic(() => { run('UPDATE mk_pays SET status=?, reply=?, upd=? WHERE id=?', b.status, reply, now(), r.id); run("UPDATE mk_orders SET fee_st=? WHERE pay=? AND fee_st='ask'", b.status === 'ok' ? 'paid' : 'due', r.id); });
    note(r.uid, b.status === 'ok' ? `Комиссия ${M.cash(r.sum, r.cur)} получена. Спасибо!` : `Александр пока не нашёл перевод ${M.cash(r.sum, r.cur)}.${reply ? ' ' + reply : ' Напиши ему'}`); IB.close('mkp:' + r.id); json(s, 200, { ok: true });
  });

  /* ---------- раз в час: напоминания о комиссии и лишние снимки ---------- */
  function sweep() {
    const c = cfg(), t = now(), tell = (lvl, before, text) => { for (const r of all("SELECT sid, GROUP_CONCAT(id) ids FROM mk_orders WHERE fee_st='due' AND sid>0 AND warn<? AND fee_at<? GROUP BY sid", lvl, before)) { run(`UPDATE mk_orders SET warn=? WHERE id IN (${r.ids})`, lvl); note(r.sid, text); } };
    tell(2, t - c.days * DAY, 'Срок перевода комиссии прошёл, поэтому твои услуги на паузе. Переведи её, и они сразу вернутся'); if (c.days > 3) tell(1, t - (c.days - 3) * DAY, 'Через 3 дня заканчивается срок перевода комиссии РаДара');
    for (const f of all('SELECT id FROM mk_files WHERE at<?', t - DAY)) if (!one("SELECT 1 FROM mk_items WHERE json_extract(data,'$.img')=? UNION SELECT 1 FROM mk_biz WHERE json_extract(data,'$.img')=? OR json_extract(next,'$.img')=?", f.id, f.id, f.id)) unlink(db, f.id);
  }
  setInterval(() => { try { sweep(); } catch (e) { console.error('market sweep', e.message); } }, 36e5).unref();
  return { sweep };
};
const unlink = (db, id) => { db.prepare('DELETE FROM mk_files WHERE id=?').run(id); try { fs.unlinkSync(path.join(DIR, id)); } catch (e) {} };
/* человек удаляет аккаунт: бизнесы, услуги и фото уходят, заказы остаются для учёта без человека */
module.exports.forget = (db, uid) => {
  const run = (q, ...a) => db.prepare(q).run(...a); run('DELETE FROM mk_items WHERE uid=?', uid); run('DELETE FROM mk_biz WHERE uid=?', uid); for (const f of db.prepare('SELECT id FROM mk_files WHERE uid=?').all(uid)) unlink(db, f.id);
  run("UPDATE mk_orders SET status='off' WHERE (uid=? OR sid=?) AND status IN ('new','offer')", uid, uid); run("UPDATE mk_orders SET uid=0, login='', contact='', msg='' WHERE uid=?", uid); run("UPDATE mk_orders SET sid=0, slogin='', scontact='' WHERE sid=?", uid); run("UPDATE mk_pays SET uid=0, login='' WHERE uid=?", uid);
};
