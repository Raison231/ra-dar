/* node --test server/test/ra-market.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), M = require('../ra-market-core');

test('правила: комиссия, цена, контакты в тексте', () => {
  assert.equal(M.fee(150, 10), 15); assert.equal(M.fee(33.33, 7.5), 2.5); assert.equal(M.price({ mode: 'from', sum: 1560, cur: 'EUR' }), 'от 1\u202f560\u00a0€'); assert.equal(M.price({ mode: 'ask' }), 'По договорённости');
  for (const s of ['пиши t.me/abc', 'мой @anna_tg', '+995 555 12 34 56', 'a@b.ru']) assert.ok(M.leak(s), s); for (const s of ['Сайт за 1 000 000', 'Работаем с 2015 года', 'Стрижка 25']) assert.ok(!M.leak(s), s);
});

test('API: проверка бизнеса, услуги, заказ, комиссия, пауза за долг', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: ['ignore', 'ignore', 'inherit'] }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, S = await reg('seller'), B = await reg('buyer'), X = await reg('other'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token;
  const ok = async (...a) => { const r = await call(...a); assert.equal(r.s, 200, JSON.stringify(r.j)); return r.j; }, bad = async (...a) => assert.equal((await call(...a)).s, 409, a[1] + JSON.stringify(a[2])), shop = async () => (await call('GET', '/api/mk')).j, inbox = async () => (await call('GET', '/api/admin/inbox', null, adm)).j.list.filter(x => x.kind === 'mk');
  assert.equal((await call('GET', '/api/mk/me')).s, 401); assert.equal((await call('GET', '/api/admin/mk', null, S)).s, 401);

  /* заявка: на сайте не видна до одобрения */
  const b = { name: 'Студия', cat: 'it', city: 'Батуми', desc: 'Делаем сайты и приложения для ресторанов и небольших команд.', contact: '@seller_tg', link: 'studio.ge', cur: 'EUR', agree: true };
  for (const x of [{ name: '' }, { cat: 'nope' }, { desc: 'мало' }, { desc: b.desc + ' Пиши @seller_tg' }, { link: 'javascript:alert(1)' }, { city: '' }, { agree: false }, { img: 'a'.repeat(24) }]) await bad('POST', '/api/mk/biz', { ...b, ...x }, S);
  let r = await ok('POST', '/api/mk/biz', b, S); const id = r.id, it = { bid: id, title: 'Сайт под ключ', mode: 'fix', sum: 150, desc: 'Одна страница' };
  assert.equal((await shop()).biz.length, 0); await bad('POST', '/api/mk/items', it, S); assert.equal((await inbox())[0].status, 'new');
  const rule = (x, tail = 'biz/' + id) => call('PATCH', '/api/admin/mk/' + tail, x, adm); assert.equal((await rule({ status: 'no' })).s, 409); assert.equal((await rule({ status: 'live', seen: 1 })).s, 409); await rule({ status: 'no', reply: 'Добавь примеры' }); assert.equal((await ok('GET', '/api/mk/me', null, S)).biz[0].reply, 'Добавь примеры');
  await ok('PUT', '/api/mk/biz/' + id, { ...b, desc: b.desc + ' Есть примеры.' }, S); assert.equal((await rule({ status: 'live' })).s, 200); assert.equal((await inbox())[0].status, 'done');
  let v = await shop(); assert.equal(v.biz.length, 1); assert.equal(v.biz[0].contact, undefined); assert.equal(v.biz[0].link, undefined, 'контакты до заказа не видны');
  /* правка одобренного бизнеса ждёт проверки, старый вид остаётся */
  await ok('PUT', '/api/mk/biz/' + id, { ...b, name: 'Новое имя' }, S); assert.equal((await shop()).biz[0].name, 'Студия'); await rule({ status: 'live' }); assert.equal((await shop()).biz[0].name, 'Новое имя'); await bad('PUT', '/api/mk/biz/' + id, b, X);

  /* услуга с точной ценой: продавец принимает, контакты открываются обоим */
  await bad('POST', '/api/mk/items', it, X); await bad('POST', '/api/mk/items', { ...it, sum: -5 }, S); const x = (await ok('POST', '/api/mk/items', it, S)).items[0].id, o = { item: x, msg: 'Нужен сайт кафе', contact: '@buyer_tg', agree: true, seen: M.price({ mode: 'fix', sum: 150, cur: 'EUR' }) };
  await bad('POST', '/api/mk/orders', o, S); await bad('POST', '/api/mk/orders', { ...o, seen: '100 €' }, B); r = await ok('POST', '/api/mk/orders', o, B); const n = r.id, act = (tok, b, i = n) => call('POST', '/api/mk/orders/' + i, b, tok); assert.equal(r.orders[0].contact, '');
  assert.equal((await ok('GET', '/api/mk/me', null, S)).sales[0].contact, ''); assert.equal((await act(X, { act: 'done' })).s, 409); assert.equal((await act(B, { act: 'take', sum: 150 })).s, 409); r = await act(S, { act: 'take', sum: 150 }); assert.equal(r.j.sales[0].status, 'work'); assert.equal(r.j.sales[0].contact, '@buyer_tg');
  assert.equal((await ok('GET', '/api/mk/me', null, B)).orders[0].contact, '@seller_tg'); assert.equal((await act(B, { act: 'done' })).s, 200); assert.equal((await act(S, { act: 'done' })).s, 409, 'дважды не начисляем');
  let me = await ok('GET', '/api/mk/me', null, S); assert.equal(me.debt[0].sum, 15); assert.equal(me.sales[0].fee_st, 'due'); assert.equal((await ok('GET', '/api/mk/me', null, B)).orders[0].fee, undefined);

  /* своя задача: цену называет продавец, работа начинается после согласия. Новая ставка старых заказов не касается */
  const q2 = (await ok('POST', '/api/mk/orders', { biz: id, msg: 'Нужно приложение для доставки', contact: '@buyer_tg', agree: true }, B)).id; await ok('PUT', '/api/admin/mk/cfg', { pct: 20, days: 14, pay: 'карта' }, adm); await act(S, { act: 'take', sum: 1000 }, q2); assert.deepEqual((await call('GET', '/api/buys/n', null, B)).j, { todo: 1, live: 1 });
  assert.equal((await act(B, { act: 'agree', sum: 900 }, q2)).s, 409); assert.equal((await act(B, { act: 'agree', sum: 1000 }, q2)).s, 200); await act(S, { act: 'stop' }, q2); await act(B, { act: 'issue', text: 'Услугу оказали, я заплатил' }, q2); assert.ok((await inbox()).some(x => /Вопрос по заказу/.test(x.title))); await rule({ act: 'done' }, 'orders/' + q2);
  me = await ok('GET', '/api/mk/me', null, S); assert.equal(me.debt[0].sum, 115); assert.equal(me.debt[0].n, 2);

  /* долг старше срока ставит витрину на паузу, сообщение о переводе её снимает */
  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout=3000'); db.prepare('UPDATE mk_orders SET fee_at=? WHERE id=?').run(Date.now() - 15 * 864e5, n); assert.equal((await shop()).biz.length, 0); await bad('POST', '/api/mk/orders', o, B);
  await bad('POST', '/api/mk/pay', { cur: 'USD' }, S); r = await ok('POST', '/api/mk/pay', { cur: 'EUR' }, S); assert.equal(r.debt.length, 0); assert.equal((await shop()).biz.length, 1); const pay = r.pays[0].id;
  await rule({ status: 'no' }, 'pays/' + pay); assert.equal((await shop()).biz.length, 0); const p2 = (await ok('POST', '/api/mk/pay', { cur: 'EUR' }, S)).pays[0].id; assert.equal((await rule({ status: 'ok' }, 'pays/' + p2)).s, 200); assert.equal((await rule({ status: 'ok' }, 'pays/' + p2)).s, 409);
  const A = (await call('GET', '/api/admin/mk', null, adm)).j; assert.equal(A.sums[0].got, 115); assert.equal(A.sums[0].wait, 0);

  /* снимок: чужой и поддельный не проходят */
  const up = async (buf, tok) => { const r = await fetch(base + '/api/mk/file', { method: 'POST', headers: { Authorization: 'Bearer ' + tok }, body: buf }); return { s: r.status, j: await r.json() }; }; assert.equal((await up(Buffer.from('<svg onload=1>'), S)).s, 409); const f = (await up(Buffer.from([0xFF, 0xD8, 0xFF, 1, 2]), X)).j.id; assert.equal((await fetch(base + '/api/mk/f/' + f)).headers.get('content-type'), 'image/jpeg'); await bad('PUT', '/api/mk/items/' + x, { ...it, img: f }, S);

  /* снятая услуга, снятый бизнес, удаление аккаунта */
  await rule({ status: 'ban' }, 'items/' + x); assert.equal((await shop()).items.length, 0); await bad('PUT', '/api/mk/items/' + x, { status: 'live' }, S); await rule({ status: 'ban', reply: 'Нарушение' }); assert.equal((await shop()).biz.length, 0); await bad('PUT', '/api/mk/biz/' + id, { status: 'live' }, S); await bad('DELETE', '/api/mk/biz/' + id, null, S);
  await ok('POST', '/api/me/delete', { password: 'secret1' }, S); await ok('POST', '/api/me/delete', { password: 'secret1' }, B); assert.equal(db.prepare('SELECT COUNT(*) n FROM mk_biz').get().n, 0); assert.equal(db.prepare("SELECT COUNT(*) n FROM mk_orders WHERE uid<>0 OR sid<>0 OR contact<>'' OR scontact<>''").get().n, 0); db.close();
});
