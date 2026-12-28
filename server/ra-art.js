/* РаДар · «Галерея»: картины Александра Ра (страница /galereya, раздел «Галерея» в кабинете). Общие правила: ra-art-core.js
   GET  /api/art                      витрина: опубликованные и проданные картины, свои интерьеры Александра
   GET  /api/art/f/:id                снимок; <id>-s миниатюра. Имя случайное, содержимое под ним не меняется
   GET  /api/art/me                   заказы человека, баланс, его карты на картины
   POST /api/art/order {id, by, sum, card, contact, country, city, msg, agree, mix}   by: money бронь до оплаты · pts сразу за запасы
   POST /api/art/order/:id            отменить неоплаченный заказ
   POST /api/art/got/:id              человек получил картину, заказ завершён
   POST /api/art/ask/:id              человек пошёл обсуждать картину с Александром (только счётчик и сигнал в кабинет)
   GET  /api/admin/art · POST /api/admin/art · PUT /api/admin/art/:id · DELETE /api/admin/art/:id
   POST /api/admin/art/file?w=&h=     тело: сам снимок jpeg, png или webp до 1,9 МБ · POST /api/admin/art/file?of=<id> миниатюра к нему
   POST /api/admin/art/rooms {n, file, q, s} · DELETE /api/admin/art/rooms/:id
   PATCH /api/admin/art/orders/:id {status, reply, track}
   Заказ: new ждёт оплаты, картина за человеком до till → paid оплачен → sent отправлен → done получен; no отклонён, off отменён, late бронь истекла, back возврат */
'use strict';
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path'), G = require('./ra-art-core'), S = require('./ra-shop-cat'), V = require('./ra-vozm-cards');
const HOUR = 36e5, KEEP = "('new','paid','sent','done')", K3 = ['energy', 'resource', 'state'], FMAX = 1.9e6;
module.exports = function install({ db, dir, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS, W, VZ }) {
  db.exec(`CREATE TABLE IF NOT EXISTS art_items(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, upd INTEGER, pos INTEGER, status TEXT DEFAULT 'draft', data TEXT, asks INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS art_files(id TEXT PRIMARY KEY, at INTEGER, mime TEXT, w INTEGER, h INTEGER, small INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS art_orders(id INTEGER PRIMARY KEY AUTOINCREMENT, item INTEGER, uid INTEGER, login TEXT, name TEXT, by TEXT, usd REAL, full REAL, pts TEXT, card INTEGER, cardn TEXT, at INTEGER, upd INTEGER, till INTEGER, status TEXT, contact TEXT, place TEXT, msg TEXT, reply TEXT, track TEXT, docs TEXT);
CREATE INDEX IF NOT EXISTS art_orders_item ON art_orders(item, status);
CREATE INDEX IF NOT EXISTS art_orders_uid ON art_orders(uid, id);`);
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { console.error('art dir', e.message); } // без папки не загрузятся снимки, но сервер должен жить
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const no = (m, x) => Object.assign(new Error(m), { game: true, ...x }), obj = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const atomic = fn => { db.exec('SAVEPOINT art'); try { const x = fn(); db.exec('RELEASE art'); return x; } catch (e) { db.exec('ROLLBACK TO art'); db.exec('RELEASE art'); throw e; } };
  const note = (uid, text) => { try { if (uid) run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', uid, Date.now(), 'art', null, clip(text, 300), 'pokupki'); } catch (e) { console.error('art note', e.message); } };

  /* ---------- снимки: файлы рядом с базой ---------- */
  const FID = /^[a-f0-9]{24}(-s)?$/, MIME = b => b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF ? 'image/jpeg' : b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b.toString('latin1', 0, 8) === '\x89PNG\r\n\x1a\n' ? 'image/png' : '';
  const raw = q => new Promise((ok, bad) => { let n = 0; const ch = []; q.on('data', c => { n += c.length; if (n > FMAX) { bad(Object.assign(new Error('too big'), { code: 413 })); q.destroy(); } else ch.push(c); }); q.on('end', () => ok(Buffer.concat(ch))); q.on('error', bad); });
  const file = id => typeof id === 'string' && /^[a-f0-9]{24}$/.test(id) ? one('SELECT * FROM art_files WHERE id=?', id) : null;
  route('GET', '/api/art/f/:id', (q, s, a, p) => {
    const m = FID.test(p.id) && file(p.id.slice(0, 24)); if (!m) return json(s, 404, { error: 'нет' }); const f = path.join(dir, p.id.endsWith('-s') && m.small ? p.id : m.id);
    if (q.headers['if-none-match'] === `"${p.id}"`) { s.writeHead(304); return s.end(); }
    const st = fs.createReadStream(f); st.on('error', () => { if (!s.headersSent) json(s, 404, { error: 'нет' }); else s.destroy(); });
    st.on('open', () => { s.writeHead(200, { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=31536000, immutable', ETag: `"${p.id}"`, 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin' }); st.pipe(s); });
  });

  /* ---------- картины ---------- */
  const rooms = () => kvGet('artrooms', []) || [], roomOf = id => G.byId[id] || rooms().find(r => r.id === id);
  const rate = () => { const E = kvGet('shop', {}) || {}; return G.rateOf(S.L.map(x => ({ ...x, ...(E[x.id] || {}) }))); };
  const item = r => r && { id: r.id, at: r.at, upd: r.upd, pos: r.pos, status: r.status, asks: r.asks, ...obj(r.data, {}) }, get = id => item(one('SELECT * FROM art_items WHERE id=?', Math.trunc(+id) || 0));
  const base = x => x.mode === 'fix' ? x.usd : x.mode === 'gift' ? x.min : 0, pts = (x, r = rate()) => x.pts && x.mode !== 'ask' ? G.ptsOf(base(x), r, x.ptsv) : null;
  /* бронь истекает сама: картина снова свободна, карта возвращается человеку */
  function sweep() {
    for (const r of all("SELECT * FROM art_orders WHERE status='new' AND till<?", Date.now())) atomic(() => { if (!run("UPDATE art_orders SET status='late', upd=? WHERE id=? AND status='new'", Date.now(), r.id).changes) return; free(r); note(r.uid, `Бронь картины «${r.name}» закончилась. Если она тебе нужна, напиши Александру или оформи заказ снова`); });
  }
  const busy = id => all(`SELECT status, till FROM art_orders WHERE item=? AND status IN ${KEEP}`, id), qty = x => x.kind === 'print' ? Math.max(1, x.qty || 1) : 1;
  function state(x) { if (x.status === 'sold') return { st: 'sold', left: 0 }; const L = busy(x.id), left = Math.max(0, qty(x) - L.length); if (left) return { st: 'free', left }; const h = L.filter(o => o.status === 'new'); return h.length ? { st: 'held', left: 0, till: Math.min(...h.map(o => o.till)) } : { st: 'sold', left: 0 }; }
  const view = (x, r) => ({ id: x.id, code: G.code(x.id), title: x.title, year: x.year, tech: x.tech, w: x.w, h: x.h, d: x.d, kind: x.kind, qty: qty(x), frame: x.frame, sign: !!x.sign, story: x.story, ship: x.ship, mode: x.mode, usd: x.mode === 'fix' ? x.usd : null, min: x.mode === 'gift' ? x.min : null, pts: pts(x, r), pay: x.mode === 'fix' && !!x.pay, main: x.main, tone: x.tone, photos: x.photos || [], rooms: (x.rooms || []).filter(o => roomOf(o.id)), at: x.at, ...state(x) });
  const list = () => all("SELECT * FROM art_items WHERE status IN ('live','sold') ORDER BY pos DESC, id DESC LIMIT 400").map(item);
  route('GET', '/api/art', (q, s) => { sweep(); const r = rate(), L = list().map(x => view(x, r)), used = new Set(L.flatMap(x => x.rooms.map(o => o.id))); json(s, 200, { items: L, rooms: rooms().filter(x => used.has(x.id)), now: Date.now() }); });

  /* ---------- покупатель ---------- */
  const order = r => ({ id: r.id, code: 'РА-Г-' + String(r.id).padStart(4, '0'), item: r.item, name: r.name, by: r.by, usd: r.usd, full: r.full, pts: obj(r.pts, null), cardn: r.cardn, at: r.at, upd: r.upd, till: r.till, status: r.status, contact: r.contact, place: r.place, msg: r.msg, reply: r.reply, track: r.track });
  const me = u => ({ orders: all('SELECT * FROM art_orders WHERE uid=? ORDER BY id DESC LIMIT 60', u.id).map(r => { const x = get(r.item); return { ...order(r), main: x ? x.main : '', w: x && x.w, h: x && x.h, pay: r.status === 'new' && x && x.pay && r.usd === x.usd ? x.pay : '' }; }), w: W.get(u.id), cards: VZ.paint(u.id), contact: u.contact || '', login: u.login, now: Date.now() });
  const guard = fn => async (q, s, a, p) => { try { return await fn(q, s, a, p); } catch (e) { if (e.game) return json(s, 409, { error: e.message, short: e.short }); throw e; } };
  const U = (m, p, fn) => route(m, p, guard(async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); return fn(q, s, u, pr); })), Z = (m, p, fn) => A(m, p, guard(fn));
  U('GET', '/api/art/me', (q, s, u) => { sweep(); json(s, 200, me(u)); });
  const free = r => { if (r.card) VZ.settle(r.card, false); };

  U('POST', '/api/art/order', async (q, s, u) => {
    if (limited(ipOf(q), 'ao', 40)) return json(s, 429, { error: 'Слишком часто. Подожди немного' });
    const b = await body(q, 8e3); sweep(); const x = get(b.id); if (!x || x.status !== 'live') throw no('Этой картины сейчас нет в продаже'); if (x.mode === 'ask') throw no('Цену этой картины Александр называет лично. Напиши ему');
    if (b.agree !== true) throw no('Прими условия оферты, чтобы продолжить'); const contact = clip(b.contact, 80).trim(), country = clip(b.country, 60).trim(), city = clip(b.city, 80).trim(), msg = clip(b.msg, 600).trim();
    if (contact.length < 3) throw no('Оставь контакт, чтобы Александр мог ответить'); if (country.length < 2 || city.length < 2) throw no('Укажи страну и город, чтобы посчитать доставку');
    if (one("SELECT 1 FROM art_orders WHERE item=? AND uid=? AND status='new'", x.id, u.id)) throw no('Эта картина уже забронирована за тобой. Посмотри в своих заказах');
    const z = state(x); if (z.st !== 'free') throw no(z.st === 'held' ? 'Картину только что забронировали. Если оплаты не будет, она снова появится здесь' : 'Эта картина уже продана');
    const docs = JSON.stringify({ v: S.DOCS, at: Date.now() }), place = country + ', ' + city, put = (o, st, till) => Number(run('INSERT INTO art_orders(item,uid,login,name,by,usd,full,pts,card,cardn,at,upd,till,status,contact,place,msg,docs) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', x.id, u.id, u.login, x.title, o.by, o.usd ?? null, o.full ?? null, o.pts ? JSON.stringify(o.pts) : null, o.card || null, o.cardn || null, Date.now(), Date.now(), till, st, contact, place, msg, docs).lastInsertRowid);
    let id;
    if (b.by === 'pts') {
      const p = pts(x); if (!p) throw no('Эту картину за запасы взять нельзя');
      /* цена могла измениться, пока страница была открыта: списываем только ту, которую человек видел */
      if (G.worth(p) !== Math.trunc(+b.seen)) throw no('Цена в запасах обновилась. Открой картину заново');
      id = atomic(() => { const w = W.get(u.id); if (b.mix && K3.some(k => w[k] < p[k])) { const d = V.cover(w, p); if (d) W.move(u.id, d, 'back-change'); } const id = put({ by: 'pts', pts: p }, 'paid', null); W.spend(u.id, p, 'art', 'art:' + id); return id; });
    } else {
      if (one("SELECT COUNT(*) n FROM art_orders WHERE uid=? AND status='new'", u.id).n >= 2) throw no('У тебя уже две неоплаченные брони. Сначала заверши или отмени одну из них');
      const was = one("SELECT status, till, upd FROM art_orders WHERE item=? AND uid=? AND status IN ('late','off') ORDER BY id DESC LIMIT 1", x.id, u.id); // бронь нельзя продлевать бесконечно, отменяя её и оформляя снова
      if (was && was.status === 'late' && was.upd > Date.now() - 24 * HOUR) throw no('Твоя прошлая бронь закончилась недавно. Напиши Александру, и он придержит картину');
      const till = was && was.status === 'off' && was.till > Date.now() ? was.till : Date.now() + G.HOLD * HOUR;
      let full = x.usd; if (x.mode === 'gift') { full = Math.round(+b.sum * 100) / 100; if (!(full >= x.min)) throw no(`Взнос за эту картину начинается от ${x.min} $`); if (full > 1e6) throw no('Проверь сумму взноса'); } else if (+b.seen !== x.usd) throw no('Цена обновилась. Открой картину заново');
      const card = b.card ? VZ.paint(u.id).find(c => c.id === +b.card) : null; if (b.card && (!card || x.mode !== 'fix')) throw no('Эту карту здесь применить нельзя');
      id = atomic(() => { const usd = card ? Math.round(full * (100 - card.pct)) / 100 : full, id = put({ by: 'money', usd, full, card: card && card.id, cardn: card && `${card.name}: Александр берёт на себя ${card.pct}%` }, 'new', till); if (card && !VZ.take(u.id, card.id, `Картина «${x.title}», заказ галереи`, contact)) throw no('Эту карту уже использовали'); return id; });
    }
    if (!u.contact) run('UPDATE users SET contact=? WHERE id=?', contact, u.id); const o = one('SELECT * FROM art_orders WHERE id=?', id);
    emit(SUBS.admin, 'art', { t: o.by === 'pts' ? 'pts' : 'new', id, name: u.name || u.login, login: u.login, item: x.title, usd: o.usd }); json(s, 200, { id, ...me({ ...u, contact: u.contact || contact }) });
  });
  U('POST', '/api/art/order/:id', (q, s, u, p) => { const r = one("SELECT * FROM art_orders WHERE id=? AND uid=? AND status='new'", +p.id, u.id); if (!r) throw no('Этот заказ уже нельзя отменить'); atomic(() => { run("UPDATE art_orders SET status='off', upd=? WHERE id=?", Date.now(), r.id); free(r); }); emit(SUBS.admin, 'art', { t: 'off', item: r.name, login: u.login }); json(s, 200, me(u)); });
  U('POST', '/api/art/got/:id', (q, s, u, p) => { const r = one("SELECT * FROM art_orders WHERE id=? AND uid=? AND status='sent'", +p.id, u.id); if (!r) throw no('Этот заказ ещё не в пути'); run("UPDATE art_orders SET status='done', upd=? WHERE id=?", Date.now(), r.id); emit(SUBS.admin, 'art', { t: 'got', item: r.name, login: u.login }); json(s, 200, me(u)); });
  route('POST', '/api/art/ask/:id', (q, s, a, p) => { const x = get(p.id); if (!x || x.status !== 'live' || limited(ipOf(q), 'aa' + p.id + ':', 1, 6 * HOUR) || limited(ipOf(q), 'aq', 20)) return json(s, 200, { ok: true }); run('UPDATE art_items SET asks=asks+1 WHERE id=?', x.id); const u = userOf(q); emit(SUBS.admin, 'art', { t: 'ask', item: x.title, login: u ? u.login : '' }); json(s, 200, { ok: true }); });

  /* ---------- кабинет Александра ---------- */
  const num = (v, max, d = 1) => { const n = Math.round(+v * 10 ** d) / 10 ** d; return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; }, str = (v, n) => clip(v, n).trim();
  const full = x => ({ ...x, code: G.code(x.id), qty: qty(x), lacks: G.lacks(x), price: pts(x), state: state(x) });
  Z('GET', '/api/admin/art', (q, s) => { sweep(); json(s, 200, {
    items: all('SELECT * FROM art_items ORDER BY pos DESC, id DESC').map(r => full(item(r))), rooms: rooms(), rate: rate(),
    orders: all("SELECT o.*, u.name uname FROM art_orders o LEFT JOIN users u ON u.id=o.uid ORDER BY (o.status IN ('new','paid')) DESC, o.upd DESC LIMIT 300").map(r => ({ ...order(r), login: r.login, user: r.uname || r.login, main: (get(r.item) || {}).main || '' })),
    sum: one("SELECT COALESCE(SUM(usd),0) s, COUNT(*) n FROM art_orders WHERE status IN ('paid','sent','done')") }); });
  Z('POST', '/api/admin/art/file', async (q, s) => {
    const u = new URL(q.url, 'http://x').searchParams, of = u.get('of'), m = of && file(of); if (of && !m) throw no('Снимок не найден'); const b = await raw(q), mime = MIME(b); if (!mime) throw no('Подойдёт фото JPEG, PNG или WebP');
    if (m) { if (mime !== m.mime) throw no('Миниатюра должна быть того же формата'); fs.writeFileSync(path.join(dir, m.id + '-s'), b); run('UPDATE art_files SET small=1 WHERE id=?', m.id); return json(s, 200, { id: m.id }); }
    const id = crypto.randomBytes(12).toString('hex'); fs.writeFileSync(path.join(dir, id), b); run('INSERT INTO art_files(id,at,mime,w,h) VALUES(?,?,?,?,?)', id, Date.now(), mime, num(u.get('w'), 2e4, 0), num(u.get('h'), 2e4, 0)); json(s, 200, { id });
  });
  const okPay = u => /^https:\/\/[^\s"'<>]+$/.test(u);
  function edit(x, b) {
    const o = Object.fromEntries(Object.entries(x).filter(([k]) => !['id', 'at', 'upd', 'pos', 'status', 'asks'].includes(k)));
    for (const [k, n] of [['title', 80], ['year', 12], ['tech', 80], ['story', 3000], ['ship', 300]]) if (b[k] != null) o[k] = str(b[k], n); for (const k of ['w', 'h', 'd']) if (b[k] != null) o[k] = num(b[k], 1500);
    for (const [k, L] of [['kind', ['orig', 'print']], ['frame', Object.keys(G.FRAMES)], ['mode', Object.keys(G.MODES)]]) if (L.includes(b[k])) o[k] = b[k]; for (const k of ['usd', 'min']) if (b[k] != null) o[k] = num(b[k], 1e6, 2);
    if (b.qty != null) o.qty = Math.max(1, Math.min(9999, Math.trunc(+b.qty) || 1)); if (b.ptsv != null) o.ptsv = num(b.ptsv, G.PMAX, 0); for (const k of ['pts', 'sign']) if (b[k] != null) o[k] = !!b[k];
    if (b.pay != null) { o.pay = str(b.pay, 400); if (o.pay && !okPay(o.pay)) throw no('Ссылка на оплату должна начинаться с https://'); }
    for (const k of ['main', 'src']) if (b[k] != null) { if (b[k] && !file(b[k])) throw no('Снимок не найден. Загрузи его ещё раз'); o[k] = b[k]; } if (b.quad != null) { if (!G.okQuad(b.quad)) throw no('Проверь углы рамки'); o.quad = b.quad; } if (/^#[0-9a-f]{6}$/i.test(b.tone)) o.tone = b.tone;
    if (Array.isArray(b.photos)) o.photos = b.photos.slice(0, 12).filter(p => p && file(p.id)).map(p => ({ id: p.id, live: !!p.live, cap: str(p.cap, 80), r: num(p.r, 10, 3) || 1 }));
    if (Array.isArray(b.rooms)) o.rooms = b.rooms.slice(0, 12).filter(r => r && roomOf(r.id)).map(r => ({ id: r.id, x: Math.max(-1e3, Math.min(1e3, Math.round(+r.x || 0))), y: Math.max(-1e3, Math.min(1e3, Math.round(+r.y || 0))) }));
    return o;
  }
  Z('POST', '/api/admin/art', async (q, s) => { const b = await body(q, 4e4), t = Date.now(), d = edit({ kind: 'orig', frame: 'none', mode: 'fix', photos: [], rooms: [] }, b), id = Number(run("INSERT INTO art_items(at,upd,pos,status,data) VALUES(?,?,?,'draft',?)", t, t, t, JSON.stringify(d)).lastInsertRowid); json(s, 200, full(get(id))); });
  Z('PUT', '/api/admin/art/:id', async (q, s, a, p) => {
    const b = await body(q, 4e4), x = get(p.id); if (!x) throw no('Картина не найдена'); const d = edit(x, b), st = ['draft', 'live', 'sold'].includes(b.status) ? b.status : x.status;
    if (st !== 'draft') { const L = G.lacks(d); if (L.length) throw no('Чтобы опубликовать, добавь: ' + L.join(', ')); if (d.pts && d.mode !== 'ask' && !G.ptsOf(base(d), rate(), d.ptsv)) throw no('Такая цена в запасы не помещается. Выключи покупку за запасы'); }
    run('UPDATE art_items SET data=?, status=?, upd=?, pos=? WHERE id=?', JSON.stringify(d), st, Date.now(), b.top ? Date.now() : x.pos, x.id); json(s, 200, full(get(x.id)));
  });
  Z('DELETE', '/api/admin/art/:id', (q, s, a, p) => { const x = get(p.id); if (!x) throw no('Картина не найдена'); if (one('SELECT 1 FROM art_orders WHERE item=?', x.id)) throw no('По этой картине есть заказы. Сними её с сайта, и её никто не увидит'); run('DELETE FROM art_items WHERE id=?', x.id); drop([x.main, x.src, ...(x.photos || []).map(f => f.id)]); json(s, 200, { ok: true }); });
  /* снимок удаляем, только если он больше нигде не нужен */
  function drop(ids) { for (const id of ids) { if (!file(id) || one('SELECT 1 FROM art_items WHERE data LIKE ?', `%${id}%`) || rooms().some(r => r.file === id)) continue; run('DELETE FROM art_files WHERE id=?', id); for (const f of [id, id + '-s']) try { fs.unlinkSync(path.join(dir, f)); } catch (e) {} } }
  Z('POST', '/api/admin/art/rooms', async (q, s) => { const b = await body(q, 4e3), L = rooms(), f = file(b.file); if (!f) throw no('Сначала загрузи фото интерьера'); if (L.length >= 60) throw no('В библиотеке уже 60 своих интерьеров'); if (!G.okQuad(b.q)) throw no('Проверь углы прямоугольника на стене'); const sz = [num((b.s || [])[0], 2e3), num((b.s || [])[1], 2e3)]; if (!sz[0] || !sz[1]) throw no('Укажи ширину и высоту прямоугольника в сантиметрах'); const r = { id: 'my' + crypto.randomBytes(4).toString('hex'), n: str(b.n, 40) || 'Свой интерьер', file: f.id, r: f.w && f.h ? f.w / f.h : 1.5, q: b.q, s: sz }; kvSet('artrooms', [...L, r]); json(s, 200, r); });
  Z('DELETE', '/api/admin/art/rooms/:id', (q, s, a, p) => { const L = rooms(), r = L.find(x => x.id === p.id); if (!r) throw no('Интерьер не найден'); kvSet('artrooms', L.filter(x => x !== r)); drop([r.file]); json(s, 200, { ok: true }); });
  const STEP = { paid: ['new', 'late'], no: ['new'], sent: ['paid'], done: ['paid', 'sent'], back: ['paid', 'sent', 'done'], hold: ['new'] };
  Z('PATCH', '/api/admin/art/orders/:id', async (q, s, a, p) => {
    const b = await body(q, 4e3), r = one('SELECT * FROM art_orders WHERE id=?', +p.id); if (!r) throw no('Заказа нет'); if (!STEP[b.status] || !STEP[b.status].includes(r.status)) throw no('Заказ уже в другом состоянии. Обнови страницу');
    const reply = str(b.reply, 400), track = str(b.track, 200), t = Date.now(), say = reply ? ' ' + reply : '';
    if (b.status === 'hold') { run('UPDATE art_orders SET till=?, upd=? WHERE id=?', Math.max(t, r.till) + G.HOLD * HOUR, t, r.id); note(r.uid, `Александр продлил бронь картины «${r.name}».${say}`); return json(s, 200, { ok: true }); }
    if (r.status === 'late') { const x = get(r.item); if (!x || state(x).st !== 'free') throw no('Картину уже занял другой человек'); }
    atomic(() => {
      if (!run('UPDATE art_orders SET status=?, upd=?, reply=COALESCE(NULLIF(?,\'\'),reply), track=COALESCE(NULLIF(?,\'\'),track) WHERE id=? AND status=?', b.status, t, reply, track, r.id, r.status).changes) throw no('Заказ уже изменился');
      if (b.status === 'no') free(r); if (b.status === 'paid' && r.card) VZ.settle(r.card, true);
      if (b.status === 'back') { free(r); if (r.by === 'pts' && r.uid) W.add(r.uid, obj(r.pts, {}), 'back-art', 'back-art:' + r.id); }
    });
    note(r.uid, { paid: `Оплата за картину «${r.name}» получена. Она твоя, Александр готовит её к отправке.`, no: `Заказ картины «${r.name}» закрыт.`, sent: `Картина «${r.name}» уже в пути.${track ? ' Отслеживание: ' + track : ''}`, done: `Картина «${r.name}» доставлена. Спасибо, что выбрал её!`, back: `Заказ картины «${r.name}» отменён, ${r.by === 'pts' ? 'запасы вернулись на баланс' : 'деньги возвращены'}.` }[b.status] + say); json(s, 200, { ok: true });
  });
  setInterval(() => { try { sweep(); } catch (e) { console.error('art sweep', e.message); } }, 6e5).unref();
};
