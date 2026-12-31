/* РаДар · «Запасы»: пакеты и боксы за деньги (страница /zapasy). Каталог: ra-shop-cat.js, кошелёк: ra-wallet.js, карты: ra-vozm.js
   Начисляет только подтверждённая оплата: либо Александр нажал «Оплачено» в кабинете, либо пришёл подписанный вебхук Tribute. Кнопка на сайте создаёт лишь заказ.
   GET  /api/shop                    витрина: цены, что скрыто, живые шансы «Карты вслепую», реквизиты продавца
   GET  /api/shop/me                 заказы человека, его шансы и остаток лимитов
   POST /api/shop/order {item, n, contact, agree, adult}
   POST /api/shop/order/:id          отменить неоплаченный заказ
   POST /api/shop/open/:id           открыть оплаченную случайную покупку, по одной за раз
   POST /api/tribute/hook            вебхук Tribute (подпись HMAC-SHA256 ключом API в заголовке trbt-signature)
   GET  /api/admin/shop · POST /api/admin/shop/orders {login, item, n} · PATCH /api/admin/shop/orders/:id {status, reply}
   PUT  /api/admin/shop/items/:id {usd, off} · PUT /api/admin/shop/legal · PUT /api/admin/shop/tribute {key, on, links} · POST /api/admin/shop/tribute/sync
   PATCH /api/admin/shop/pays/:id {login} или {skip}   платёж Tribute, который не нашёл свой заказ
   Состояние заказа: new ждёт оплаты → paid оплачен и выдан; no отклонён, off отменён человеком, back деньги возвращены */
'use strict';
const crypto = require('node:crypto'), S = require('./ra-shop-cat'), V = require('./ra-vozm-cards');
const DAY = 864e5, LEGAL = ['seller', 'regno', 'address', 'email', 'phone', 'law', 'bank'];
module.exports = function install({ db, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, W, VZ, IB }) {
  db.exec(`CREATE TABLE IF NOT EXISTS shop_orders(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, login TEXT, item TEXT, name TEXT, n INTEGER, usd REAL, at INTEGER, upd INTEGER, status TEXT, via TEXT, contact TEXT, reply TEXT, docs TEXT, left INTEGER DEFAULT 0, got TEXT DEFAULT '[]');
CREATE INDEX IF NOT EXISTS shop_orders_uid ON shop_orders(uid, id);
CREATE INDEX IF NOT EXISTS shop_orders_st ON shop_orders(status, item);
CREATE TABLE IF NOT EXISTS shop_pays(id INTEGER PRIMARY KEY AUTOINCREMENT, purchase TEXT UNIQUE, at INTEGER, product TEXT, name TEXT, amount INTEGER, cur TEXT, tg TEXT, email TEXT, oid INTEGER, status TEXT);`);
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const no = m => Object.assign(new Error(m), { game: true }), obj = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const atomic = fn => { db.exec('SAVEPOINT shop'); try { const x = fn(); db.exec('RELEASE shop'); return x; } catch (e) { db.exec('ROLLBACK TO shop'); db.exec('RELEASE shop'); throw e; } };
  const note = (uid, text) => { try { if (uid) run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', uid, Date.now(), 'shop', null, clip(text, 300), 'pokupki'); } catch (e) { console.error('shop note', e.message); } };
  const code = id => 'РА-З-' + String(id).padStart(4, '0');

  /* ---------- витрина ---------- */
  const item = id => { const x = S.byId[id]; return x ? { ...x, ...((kvGet('shop', {}) || {})[id] || {}) } : null; };
  const trib = () => ({ on: false, links: {}, ...(kvGet('tribute', {}) || {}) }), key = () => process.env.TRIBUTE_KEY || trib().key || '';
  const link = id => { const T = trib(), l = T.on && key() && T.links[id]; return l && l.url ? l.url : ''; };
  const chances = uid => S.odds(VZ.pool(uid)).map(g => ({ id: g.id, p: g.p, cards: g.cards.map(c => c.id) }));
  const count = (uid, id, ms) => one("SELECT COALESCE(SUM(n),0) n FROM shop_orders WHERE uid=? AND item=? AND at>? AND status IN ('new','paid')", uid, id, Date.now() - ms).n;
  const room = uid => ({ spark: Math.max(0, S.LIMIT.spark[0] - count(uid, 'spark', DAY)), card: Math.max(0, S.LIMIT.card[0] - count(uid, 'card', 30 * DAY)) });
  const view = r => ({ id: r.id, code: code(r.id), item: r.item, name: r.name, n: r.n, usd: r.usd, at: r.at, upd: r.upd, status: r.status, contact: r.contact, reply: r.reply, left: r.left, got: obj(r.got, []), via: r.via, pay: r.status === 'new' && r.n === 1 ? link(r.item) : '' });
  const me = u => ({ w: W.get(u.id), orders: all('SELECT * FROM shop_orders WHERE uid=? ORDER BY id DESC LIMIT 60', u.id).map(view), room: room(u.id), odds: chances(u.id), contact: u.contact || '', login: u.login, now: Date.now() });

  const U = (m, p, fn) => route(m, p, async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); try { return await fn(q, s, u, pr); } catch (e) { if (e.game) return json(s, 409, { error: e.message }); throw e; } });
  const Z = (m, p, fn) => A(m, p, async (q, s, a, pr) => { try { return await fn(q, s, a, pr); } catch (e) { if (e.game) return json(s, 409, { error: e.message }); throw e; } });
  route('GET', '/api/shop', (q, s) => json(s, 200, { items: S.L.map(x => { const i = item(x.id); return { id: i.id, usd: i.usd, off: !!i.off, pay: !!link(i.id) }; }), odds: chances(0), legal: kvGet('legal', {}) || {} }));
  U('GET', '/api/shop/me', (q, s, u) => json(s, 200, me(u)));

  /* ---------- заказ ---------- */
  U('POST', '/api/shop/order', async (q, s, u) => {
    if (limited(ipOf(q), 'so', 40)) return json(s, 429, { error: 'Слишком часто. Подожди немного' });
    const b = await body(q, 4e3), x = item(String(b.item)); if (!x || x.off) throw no('Этого сейчас нет в продаже');
    const n = Math.trunc(+b.n) || 1, max = x.max || 9; if (n < 1 || n > max) throw no(`Можно взять от 1 до ${max}`);
    if (b.agree !== true) throw no('Прими условия оферты, чтобы продолжить'); if (x.rnd && b.adult !== true) throw no('Покупки со случайным содержимым доступны только с 18 лет');
    const contact = clip(b.contact, 80).trim(); if (contact.length < 3) throw no('Оставь контакт, чтобы Александр мог ответить');
    /* второй такой же неоплаченный заказ не заводим: обновляем прежний */
    const was = one("SELECT * FROM shop_orders WHERE uid=? AND item=? AND status='new' ORDER BY id DESC LIMIT 1", u.id, x.id);
    if (x.rnd && room(u.id)[x.rnd] + (was ? was.n : 0) < n) throw no(S.LIMIT[x.rnd][1]);
    if (!was && one("SELECT COUNT(*) n FROM shop_orders WHERE uid=? AND status='new'", u.id).n >= 9) throw no('Уже девять неоплаченных заказов. Сначала заверши или отмени их');
    const docs = JSON.stringify({ v: S.DOCS, at: Date.now(), adult: b.adult === true ? 1 : 0 }), usd = Math.round(x.usd * n * 100) / 100;
    const id = was ? was.id : Number(run("INSERT INTO shop_orders(uid,login,item,name,at,status) VALUES(?,?,?,?,?,'new')", u.id, u.login, x.id, x.n, Date.now()).lastInsertRowid);
    run('UPDATE shop_orders SET n=?, usd=?, contact=?, docs=?, at=?, upd=? WHERE id=?', n, usd, contact, docs, Date.now(), Date.now(), id);
    if (!u.contact) run('UPDATE users SET contact=? WHERE id=?', contact, u.id);
    IB.send({ kind: 'shop', ref: 'shop:' + id, u, contact, tab: 'shop', title: `Заказ «${x.n}»${n > 1 ? ' × ' + n : ''}, ${usd} $`, text: `${code(id)}. Ждёт оплаты.${x.d ? '\n' + x.d : ''}` });
    emit(SUBS.admin, 'shop', { t: 'new', id, name: u.name || u.login, login: u.login, item: x.n, n, usd, contact }); json(s, 200, { id, ...me({ ...u, contact: u.contact || contact }) });
  });
  U('POST', '/api/shop/order/:id', (q, s, u, p) => { if (!run("UPDATE shop_orders SET status='off', upd=? WHERE id=? AND uid=? AND status='new'", Date.now(), +p.id, u.id).changes) throw no('Этот заказ уже нельзя отменить'); IB.close('shop:' + +p.id); json(s, 200, me(u)); });

  /* ---------- выдача: ровно один раз на заказ ---------- */
  function grant(r, via) {
    IB.close('shop:' + r.id);
    const x = S.byId[r.item]; if (!x) throw no('Товара больше нет в каталоге');
    atomic(() => {
      if (!run("UPDATE shop_orders SET status='paid', via=?, upd=?, left=? WHERE id=? AND status='new'", via, Date.now(), x.rnd ? r.n : 0, r.id).changes) throw no('Заказ уже обработан');
      if (x.rnd) return; const w = Object.fromEntries(S.K3.map(k => [k, x.w[k] * r.n])), got = [];
      for (const p of x.plus || []) { if (p === 'svet') VZ.svet(r.uid, 7 * r.n); else if (!VZ.shield(r.uid)) { w.energy += 405; got.push({ k: 'shield405' }); continue; } got.push({ k: p }); } // щит уже есть: вместо него его цена энергией
      W.add(r.uid, w, 'gift-shop', 'shop:' + r.id); run('UPDATE shop_orders SET got=? WHERE id=?', JSON.stringify([{ k: 'w', w }, ...got]), r.id); // kind gift…: усиления покупку не удваивают
    });
    note(r.uid, x.rnd ? `Оплата прошла. «${r.name}» ждёт, когда ты её откроешь` : `Оплата прошла. ${r.name}${r.n > 1 ? ' × ' + r.n : ''}: всё уже на твоём балансе`);
    emit(SUBS.admin, 'shop', { t: 'paid', id: r.id, item: r.name, login: r.login, via });
  }
  const roll = L => { let x = crypto.randomInt(L.reduce((a, g) => a + g[0], 0)); for (const g of L) if ((x -= g[0]) < 0) return g[1]; };
  U('POST', '/api/shop/open/:id', (q, s, u, p) => {
    const r = one('SELECT * FROM shop_orders WHERE id=? AND uid=?', +p.id, u.id), x = r && S.byId[r.item]; if (!r || !x || !x.rnd || r.status !== 'paid' || r.left < 1) throw no('Здесь больше нечего открывать');
    const g = atomic(() => {
      const L = obj(r.got, []); let g;
      if (x.rnd === 'spark') { const i = roll(S.SPARK.map((t, i) => [t[0], i])), m = crypto.randomInt(4), w = S.sparkOf(i, m); g = { k: 'w', w, tier: S.SPARK[i][2] }; W.add(u.id, w, 'gift-shop', `shop:${r.id}:${L.length}`); }
      else { const O = S.odds(VZ.pool(u.id)).filter(t => t.p); if (!O.length) throw no('Все карты этого месяца уже разобраны. Открой первого числа или попроси Александра вернуть деньги'); const t = roll(O.map(t => [t.p, t])), c = t.cards[crypto.randomInt(t.cards.length)]; g = { k: 'card', card: c.id, name: c.n, group: t.id, open: VZ.put(u.id, c, S.BACK) }; }
      run('UPDATE shop_orders SET left=left-1, got=?, upd=? WHERE id=?', JSON.stringify([...L, g]), Date.now(), r.id); return g;
    });
    emit(SUBS.admin, 'shop', { t: 'open', id: r.id, item: r.name, login: u.login, got: g.name || '' }); json(s, 200, { got: g, ...me(u) });
  });
  /* деньги вернули: снимаем то, что ещё не потрачено, закрытое больше не откроется */
  function revoke(r, why) {
    atomic(() => {
      if (!run("UPDATE shop_orders SET status='back', left=0, reply=?, upd=? WHERE id=? AND status='paid'", why, Date.now(), r.id).changes) throw no('Вернуть можно только оплаченный заказ');
      const h = W.get(r.uid), t = { energy: 0, resource: 0, state: 0 }; for (const g of obj(r.got, [])) { if (g.k === 'w') S.K3.forEach(k => t[k] += g.w[k] || 0); if (g.k === 'card') VZ.drop(r.uid, g.open); }
      W.move(r.uid, Object.fromEntries(S.K3.map(k => [k, -Math.min(h[k], t[k])])), 'back-shop');
    });
    note(r.uid, `${r.name}: деньги возвращены, купленное снято с баланса.${why ? ' ' + why : ''}`);
  }

  /* ---------- Tribute ---------- */
  const raw = q => new Promise((ok, bad) => { let n = 0; const ch = []; q.on('data', c => { n += c.length; if (n > 1e5) { bad(Object.assign(new Error('too big'), { code: 413 })); q.destroy(); } else ch.push(c); }); q.on('end', () => ok(Buffer.concat(ch))); q.on('error', bad); });
  /* в документации не сказано, в каком виде пришла подпись, поэтому принимаем hex и base64 */
  const signed = (buf, sig) => { if (!sig || !key()) return false; const h = crypto.createHmac('sha256', key()).update(buf).digest(), t = String(sig).trim().replace(/^sha256=/i, ''), g = Buffer.from(t, /^[0-9a-f]{64}$/i.test(t) ? 'hex' : 'base64'); return g.length === h.length && crypto.timingSafeEqual(g, h); };
  const nick = s => String(s || '').trim().toLowerCase().replace(/^(https?:\/\/)?(t\.me|telegram\.me)\//, '').replace(/^@/, '').replace(/[/?].*$/, '');
  const itemOf = pid => Object.entries(trib().links).find(([, l]) => l.pid && String(l.pid) === String(pid));
  /* платёж ищет свой заказ по товару и Telegram-логину или почте. Нашёлся не ровно один человек: решает Александр */
  function match(P) {
    const l = itemOf(P.product); if (!l || (l[1].amount && (P.amount < l[1].amount || String(l[1].cur).toLowerCase() !== P.cur))) return null;
    const L = all("SELECT * FROM shop_orders WHERE status='new' AND item=? AND n=1 AND at>?", l[0], Date.now() - 7 * DAY).filter(r => { const c = nick(r.contact); return c && (c === nick(P.tg) || c === String(P.email || '').toLowerCase()); });
    return new Set(L.map(r => r.uid)).size === 1 ? L[0] : null;
  }
  route('POST', '/api/tribute/hook', async (q, s) => {
    if (!key()) return json(s, 503, { error: 'not configured' }); const buf = await raw(q); if (!signed(buf, q.headers['trbt-signature'])) return json(s, 401, { error: 'signature' });
    let e; try { e = JSON.parse(buf); } catch (x) { return json(s, 400, { error: 'json' }); } const p = e.payload || {}, pur = p.purchase_id == null ? '' : String(p.purchase_id);
    if (!pur) return json(s, 200, { ok: true }); const old = one('SELECT * FROM shop_pays WHERE purchase=?', pur);
    if (/^new_digital_product/.test(e.name)) {
      if (old && old.status !== 'wait') return json(s, 200, { ok: true });
      const P = { product: String(p.product_id), amount: Math.trunc(+p.amount) || 0, cur: String(p.currency || '').toLowerCase(), tg: clip(p.telegram_username || (old && old.tg), 80), email: clip(p.email || (old && old.email), 120) };
      const pid = old ? old.id : Number(run("INSERT INTO shop_pays(purchase,at,product,name,amount,cur,status) VALUES(?,?,?,?,?,?,'wait')", pur, Date.now(), P.product, clip(p.product_name, 120), P.amount, P.cur).lastInsertRowid);
      run('UPDATE shop_pays SET tg=?, email=? WHERE id=?', P.tg, P.email, pid);
      const r = match(P); if (r) { grant(r, 'tribute'); run("UPDATE shop_pays SET status='ok', oid=? WHERE id=?", r.id, pid); } else if (!old && itemOf(P.product)) emit(SUBS.admin, 'shop', { t: 'lost', item: clip(p.product_name, 120), login: P.tg || P.email });
    } else if (e.name === 'digital_product_refunded' && old && old.status !== 'back') {
      const r = old.oid && one('SELECT * FROM shop_orders WHERE id=?', old.oid); if (r && r.status === 'paid') revoke(r, ''); run("UPDATE shop_pays SET status='back' WHERE id=?", old.id);
    }
    json(s, 200, { ok: true });
  });

  /* ---------- кабинет Александра ---------- */
  const tribView = () => { const T = trib(), k = key(); return { on: !!T.on, key: k ? '…' + k.slice(-4) : '', env: !!process.env.TRIBUTE_KEY, links: T.links }; };
  Z('GET', '/api/admin/shop', (q, s) => json(s, 200, {
    orders: all("SELECT o.*, u.name uname FROM shop_orders o LEFT JOIN users u ON u.id=o.uid ORDER BY (o.status='new') DESC, o.upd DESC LIMIT 300").map(r => ({ ...view(r), login: r.login, user: r.uname || r.login })),
    pays: all("SELECT * FROM shop_pays WHERE status='wait' ORDER BY id DESC LIMIT 100").map(p => ({ ...p, item: (itemOf(p.product) || [])[0] || '' })).filter(p => p.item),
    items: S.L.map(x => { const i = item(x.id); return { id: x.id, usd: i.usd, off: !!i.off }; }), sum: one("SELECT COALESCE(SUM(usd),0) s, COUNT(*) n FROM shop_orders WHERE status='paid' AND upd>?", Date.now() - 30 * DAY), legal: kvGet('legal', {}) || {}, tribute: tribView() }));
  const uOf = l => { const u = one('SELECT * FROM users WHERE login=?', String(l || '').trim().toLowerCase().replace(/^@/, '')); if (!u) throw no('Такого логина нет'); return u; };
  const hand = (u, x, n) => one('SELECT * FROM shop_orders WHERE id=?', Number(run("INSERT INTO shop_orders(uid,login,item,name,n,usd,at,upd,status,contact) VALUES(?,?,?,?,?,?,?,?,'new',?)", u.id, u.login, x.id, x.n, n, Math.round(x.usd * n * 100) / 100, Date.now(), Date.now(), u.contact || '').lastInsertRowid));
  Z('POST', '/api/admin/shop/orders', async (q, s) => { const b = await body(q, 4e3), x = item(String(b.item)); if (!x) throw no('Выбери товар'); const u = uOf(b.login), n = Math.max(1, Math.min(x.max || 9, Math.trunc(+b.n) || 1)); grant(hand(u, x, n), 'ra'); json(s, 200, { ok: true }); });
  Z('PATCH', '/api/admin/shop/orders/:id', async (q, s, a, p) => {
    const b = await body(q, 4e3), r = one('SELECT * FROM shop_orders WHERE id=?', +p.id); if (!r || !r.uid) throw no('Заказа нет'); const reply = clip(b.reply, 300).trim();
    if (b.status === 'paid') { grant(r, 'ra'); if (reply) run('UPDATE shop_orders SET reply=? WHERE id=?', reply, r.id); }
    else if (b.status === 'no') { if (!run("UPDATE shop_orders SET status='no', reply=?, upd=? WHERE id=? AND status='new'", reply, Date.now(), r.id).changes) throw no('Заказ уже обработан'); IB.close('shop:' + r.id); note(r.uid, `${r.name}: заказ закрыт.${reply ? ' ' + reply : ''}`); }
    else if (b.status === 'back') revoke(r, reply); else throw no('Такого состояния нет'); json(s, 200, { ok: true });
  });
  Z('PUT', '/api/admin/shop/items/:id', async (q, s, a, p) => { const x = S.byId[p.id]; if (!x) throw no('Товара нет'); const b = await body(q, 2e3), E = { ...(kvGet('shop', {}) || {}) }, c = { ...(E[x.id] || {}) }; if (b.usd != null) { const v = Math.round(+b.usd * 100) / 100; if (!(v >= .5 && v <= 1e4)) throw no('Цена от 0,5 до 10 000 $'); c.usd = v; } if (b.off != null) c.off = !!b.off; E[x.id] = c; kvSet('shop', E); json(s, 200, { ok: true }); });
  Z('PUT', '/api/admin/shop/legal', async (q, s) => { const b = await body(q, 1e4), L = {}; for (const k of LEGAL) L[k] = clip(b[k], 400).trim(); kvSet('legal', L); json(s, 200, L); });
  const okUrl = u => /^https:\/\/(t\.me|telegram\.me|tribute\.tg|web\.tribute\.tg)\/\S+$/.test(u);
  Z('PUT', '/api/admin/shop/tribute', async (q, s) => {
    const b = await body(q, 3e4), T = trib(); if (typeof b.key === 'string') T.key = clip(b.key, 200).trim();
    for (const [id, v] of Object.entries(b.links || {})) { if (!S.byId[id]) continue; const url = clip(v && v.url, 300).trim(), pid = clip(v && v.pid, 40).trim(); if (!url && !pid) { delete T.links[id]; continue; } if (!okUrl(url)) throw no('Ссылка должна вести на Tribute'); if (!/^\d+$/.test(pid)) throw no('Укажи номер товара из Tribute, только цифры'); const o = T.links[id]; T.links = { ...T.links, [id]: o && String(o.pid) === pid ? { ...o, url } : { url, pid } }; }
    if (b.on != null) { if (b.on && !(T.key || process.env.TRIBUTE_KEY)) throw no('Сначала добавь ключ API'); if (b.on && !Object.keys(T.links).length) throw no('Сначала привяжи хотя бы один товар'); T.on = !!b.on; } kvSet('tribute', T); json(s, 200, tribView());
  });
  /* берём товары из Tribute и привязываем по названию. Случайные боксы сами не привязываются: их только вручную */
  Z('POST', '/api/admin/shop/tribute/sync', async (q, s) => {
    if (!key()) throw no('Сначала добавь ключ API'); let L = [];
    try { for (let page = 1; page < 6; page++) { const r = await fetch(`${process.env.TRIBUTE_API || 'https://tribute.tg/api/v1'}/products?type=digital&size=100&page=${page}`, { headers: { 'Api-Key': key() }, signal: AbortSignal.timeout(8000) }); if (r.status === 401) throw no('Tribute не принял ключ API'); if (!r.ok) throw no('Tribute ответил ошибкой ' + r.status); const j = await r.json(), rows = j.rows || []; L = L.concat(rows); if (rows.length < 100) break; } } catch (e) { throw e.game ? e : no('Не получилось связаться с Tribute. Попробуй ещё раз'); }
    const norm = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim(), T = trib(), done = [], miss = [], links = { ...T.links };
    for (const x of S.L) { if (x.rnd) continue; const i = item(x.id), p = L.find(p => norm(p.name) === norm(x.n)); if (!p) { miss.push({ n: x.n, why: 'нет товара с таким названием' }); continue; } if (p.status !== 'approved') { miss.push({ n: x.n, why: 'ещё не одобрен в Tribute' }); continue; } if (String(p.currency).toLowerCase() === 'usd' && p.amount !== Math.round(i.usd * 100)) { miss.push({ n: x.n, why: `цена в Tribute ${p.amount / 100} $, на сайте ${i.usd} $` }); continue; } const url = p.webLink || p.link; if (!okUrl(url)) { miss.push({ n: x.n, why: 'нет ссылки на оплату' }); continue; } links[x.id] = { pid: String(p.id), url, amount: p.amount, cur: String(p.currency).toLowerCase() }; done.push(x.n); }
    kvSet('tribute', { ...trib(), links }); json(s, 200, { done, miss, ...tribView() });
  });
  Z('PATCH', '/api/admin/shop/pays/:id', async (q, s, a, p) => {
    const b = await body(q, 2e3), P = one("SELECT * FROM shop_pays WHERE id=? AND status='wait'", +p.id); if (!P) throw no('Платёж уже разобран'); if (b.skip) { run("UPDATE shop_pays SET status='skip' WHERE id=?", P.id); return json(s, 200, { ok: true }); }
    const l = itemOf(P.product); if (!l) throw no('Этот товар Tribute не привязан к сайту'); const u = uOf(b.login), x = item(l[0]);
    atomic(() => { const r = one("SELECT * FROM shop_orders WHERE uid=? AND item=? AND n=1 AND status='new' ORDER BY id DESC LIMIT 1", u.id, x.id) || hand(u, x, 1); grant(r, 'tribute'); run("UPDATE shop_pays SET status='ok', oid=? WHERE id=?", r.id, P.id); }); json(s, 200, { ok: true });
  });
};
