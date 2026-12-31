/* РаДар · «Мои покупки» (страница /pokupki). Карты, запасы и картины живут в своих модулях, страница берёт их оттуда.
   Здесь только то, чего сайт сам не видит: курсы, консультации, клуб и всё, что оформлено в Telegram или Tribute.
   GET  /api/buys/me                 покупки человека
   GET  /api/buys/n                  сколько покупок ждут его шага и сколько всего в работе: для меню и кабинета
   POST /api/buys {product, note, contact}   человек сообщает о своей покупке, Александр её подтверждает
   POST /api/buys/:id                убрать своё сообщение, пока Александр не ответил
   GET  /api/admin/buys · POST /api/admin/buys {login, product, …} · PATCH /api/admin/buys/:id {status, name, price, reply, link, till}
   Состояние: ask ждёт подтверждения → pay ждёт оплаты → on идёт или открыт доступ → done завершено; no не подтверждено, off человек убрал сам */
'use strict';
const { PRODUCTS } = require('./ra-vozm-cards');
const LIST = Object.fromEntries([...Object.entries(PRODUCTS).filter(([k]) => k !== 'paint').map(([k, p]) => [k, { n: p[0], price: p[1] ? `${p[1]} ${p[2]}` : '', kind: p[3] }]), ['club', { n: 'Клуб RaDar Pro', price: '', kind: 'club' }], ['other', { n: 'Другая покупка', price: '', kind: 'other' }]]);
const ST = ['ask', 'pay', 'on', 'done', 'no'], WAIT = 10;
module.exports = function install({ db, route, A, json, body, clip, limited, ipOf, userOf, emit, SUBS, IB }) {
  db.exec(`CREATE TABLE IF NOT EXISTS buys(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, login TEXT, product TEXT, name TEXT, price TEXT, at INTEGER, upd INTEGER, status TEXT, contact TEXT, note TEXT, reply TEXT, link TEXT, till INTEGER);
CREATE INDEX IF NOT EXISTS buys_uid ON buys(uid, id);`);
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const no = m => Object.assign(new Error(m), { game: true }), str = (v, n) => clip(v, n).trim();
  const tell = (uid, text) => { try { if (uid) run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', uid, Date.now(), 'buy', null, clip(text, 300), 'pokupki'); } catch (e) { console.error('buys note', e.message); } };
  const view = r => ({ id: r.id, code: 'РА-П-' + String(r.id).padStart(4, '0'), product: r.product, kind: (LIST[r.product] || LIST.other).kind, name: r.name, price: r.price, at: r.at, upd: r.upd, status: r.status, contact: r.contact, note: r.note, reply: r.reply, link: r.link, till: r.till });
  const me = u => ({ orders: all('SELECT * FROM buys WHERE uid=? ORDER BY id DESC LIMIT 100', u.id).map(view), contact: u.contact || '', login: u.login, now: Date.now() });
  const guard = fn => async (q, s, a, p) => { try { return await fn(q, s, a, p); } catch (e) { if (e.game) return json(s, 409, { error: e.message }); throw e; } };
  const U = (m, p, fn) => route(m, p, guard(async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); return fn(q, s, u, pr); })), Z = (m, p, fn) => A(m, p, guard(fn));

  U('GET', '/api/buys/me', (q, s, u) => json(s, 200, me(u)));
  /* todo: шаг за человеком (использовать карту, оплатить, открыть бокс). live: всё, что ещё не завершено */
  U('GET', '/api/buys/n', (q, s, u) => {
    const n = (sql, ...a) => one('SELECT COUNT(*) n FROM ' + sql, u.id, ...a).n, now = Date.now();
    json(s, 200, {
      todo: n("vozm_open WHERE uid=? AND status='open'") + n("shop_orders WHERE uid=? AND (status='new' OR left>0)") + n("art_orders WHERE uid=? AND status='new' AND till>?", now) + n("buys WHERE uid=? AND status='pay'") + n("mk_orders WHERE uid=? AND status='offer'"),
      live: n("vozm_open WHERE uid=? AND (status IN ('open','ask','yes') OR till>?)", now) + n("shop_orders WHERE uid=? AND (status='new' OR left>0)") + n("art_orders WHERE uid=? AND (status IN ('paid','sent') OR (status='new' AND till>?))", now) + n("buys WHERE uid=? AND status IN ('ask','pay','on')") + n("mk_orders WHERE uid=? AND status IN ('new','offer','work')")
    });
  });
  U('POST', '/api/buys', async (q, s, u) => {
    if (limited(ipOf(q), 'by', 20)) return json(s, 429, { error: 'Слишком часто. Подожди немного' });
    const b = await body(q, 4e3), k = String(b.product), p = Object.hasOwn(LIST, k) && LIST[k], note = str(b.note, 600), contact = str(b.contact, 80); if (!p) throw no('Выбери, что ты купил'); if (k === 'other' && note.length < 3) throw no('Напиши, что это за покупка');
    if (contact.length < 3) throw no('Оставь контакт, чтобы Александр нашёл твою оплату'); if (one("SELECT COUNT(*) n FROM buys WHERE uid=? AND status='ask'", u.id).n >= WAIT) throw no('Александр ещё не ответил на прошлые сообщения. Подожди немного');
    const id = Number(run("INSERT INTO buys(uid,login,product,name,price,at,upd,status,contact,note) VALUES(?,?,?,?,'',?,?,'ask',?,?)", u.id, u.login, k, p.n, Date.now(), Date.now(), contact, note).lastInsertRowid);
    IB.send({ kind: 'buy', ref: 'buy:' + id, u, contact, tab: 'buys', title: `Сообщение об оплате: ${p.n}`, text: `РА-П-${String(id).padStart(4, '0')}. Человек пишет, что уже оплатил. Проверь оплату и подтверди.${note ? '\n' + note : ''}` });
    if (!u.contact) run('UPDATE users SET contact=? WHERE id=?', contact, u.id); emit(SUBS.admin, 'buy', { name: u.name || u.login, login: u.login, item: p.n }); json(s, 200, me({ ...u, contact: u.contact || contact }));
  });
  U('POST', '/api/buys/:id', (q, s, u, p) => { if (!run("UPDATE buys SET status='off', upd=? WHERE id=? AND uid=? AND status='ask'", Date.now(), +p.id, u.id).changes) throw no('Эту покупку уже нельзя убрать'); IB.close('buy:' + +p.id); json(s, 200, me(u)); });

  /* ---------- кабинет Александра ---------- */
  const SAY = { pay: 'ждёт оплаты', on: 'всё готово, можно начинать', done: 'завершено', no: 'Александр не нашёл эту покупку' };
  /* поля, которые заполняет Александр. Ссылка только https: она станет кнопкой у человека */
  function fields(b) {
    const x = {}; for (const [k, n] of [['name', 120], ['price', 40], ['reply', 600]]) if (b[k] != null) x[k] = str(b[k], n); if (x.name === '') delete x.name;
    if (b.link != null) { x.link = str(b.link, 400); if (x.link && !/^https:\/\/[^\s"'<>]+$/.test(x.link)) throw no('Ссылка должна начинаться с https://'); }
    if (b.till !== undefined) { const t = b.till ? Date.parse(b.till + 'T23:59:59+03:00') : null; if (b.till && !(t > 0)) throw no('Проверь дату'); x.till = t; }
    if (b.status != null) { if (!ST.includes(b.status) || b.status === 'ask') throw no('Такого состояния нет'); x.status = b.status; } return x;
  }
  Z('GET', '/api/admin/buys', (q, s) => json(s, 200, { list: LIST, orders: all("SELECT b.*, u.name uname FROM buys b LEFT JOIN users u ON u.id=b.uid WHERE b.status<>'off' ORDER BY (b.status='ask') DESC, b.upd DESC LIMIT 300").map(r => ({ ...view(r), login: r.login, user: r.uname || r.login })) }));
  Z('POST', '/api/admin/buys', async (q, s) => {
    const b = await body(q, 6e3), k = String(b.product), p = Object.hasOwn(LIST, k) && LIST[k]; if (!p) throw no('Выбери продукт'); const u = one('SELECT * FROM users WHERE login=?', String(b.login || '').trim().toLowerCase().replace(/^@/, '')); if (!u) throw no('Такого логина нет');
    const x = { name: p.n, price: p.price, reply: '', link: '', till: null, status: 'on', ...fields(b) }; if (k === 'other' && x.name === p.n) throw no('Напиши название покупки');
    run('INSERT INTO buys(uid,login,product,name,price,at,upd,status,contact,note,reply,link,till) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', u.id, u.login, k, x.name, x.price, Date.now(), Date.now(), x.status, u.contact || '', '', x.reply, x.link, x.till);
    tell(u.id, `Новое в твоих покупках. ${x.name}: ${SAY[x.status]}.${x.reply ? ' ' + x.reply : ''}`); json(s, 200, { ok: true });
  });
  Z('PATCH', '/api/admin/buys/:id', async (q, s, a, p) => {
    const b = await body(q, 6e3), r = one("SELECT * FROM buys WHERE id=? AND status<>'off'", +p.id); if (!r || !r.uid) throw no('Покупки нет'); const x = fields(b), K = Object.keys(x).filter(k => (x[k] ?? '') !== (r[k] ?? '')); if (!K.length) return json(s, 200, { ok: true });
    run(`UPDATE buys SET ${K.map(k => k + '=?').join(', ')}, upd=? WHERE id=?`, ...K.map(k => x[k]), Date.now(), r.id); if (x.status) IB.close('buy:' + r.id); const n = { ...r, ...x };
    if (['status', 'reply', 'link', 'till'].some(k => K.includes(k))) tell(r.uid, `${n.name}: ${K.includes('status') ? SAY[n.status] : 'есть новости'}.${K.includes('reply') && n.reply ? ' ' + n.reply : ''}`); json(s, 200, { ok: true });
  });
};
