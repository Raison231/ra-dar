/* node --test server/test/ra-shop.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), http = require('node:http'), crypto = require('node:crypto'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const S = require('../ra-shop-cat'), V = require('../ra-vozm-cards');

test('каталог: содержимое соответствует цене и обещанной экономии', () => {
  assert.equal(new Set(S.L.map(x => x.n)).size, S.L.length);
  for (const x of S.L) if (x.w) { assert.ok(Math.abs(S.worth(x.w) - x.usd * 100 / (1 - x.save / 100)) <= 5, x.id); assert.equal(S.saved(x), x.save, x.id); }
  const box = S.L.filter(x => x.w).sort((a, b) => a.usd - b.usd); for (const a of box) for (const b of box) if (a.usd < b.usd) assert.ok(a.save <= b.save || a.kind !== b.kind, a.id + ' ' + b.id);
});
test('случайное: шансы дают 100, в среднем человек получает не меньше цены, но и не ломает баланс', () => {
  assert.equal(S.SPARK.reduce((a, x) => a + x[0], 0), 100); S.SPARK.forEach((t, i) => S.SMIX.forEach((_, m) => assert.equal(S.worth(S.sparkOf(i, m)), t[1])));
  const ev = S.SPARK.reduce((a, x) => a + x[0] * x[1] / 100, 0); assert.ok(ev >= 100 && ev <= 112, String(ev));
  const O = S.odds(V.CARDS); assert.equal(O.reduce((a, g) => a + g.p, 0), 100); const c = O.reduce((a, g) => a + g.p / 100 * g.cards.reduce((s, c) => s + V.worth(c.price), 0) / g.cards.length, 0); assert.ok(c >= 7700 && c <= 8500, String(c)); assert.equal(S.worth(S.BACK), 7700);
  const few = S.odds(V.CARDS.filter(c => c.v < 1000)); assert.equal(few.reduce((a, g) => a + g.p, 0), 100); assert.equal(few[3].p, 0); assert.equal(few[1].p, 50); assert.equal(S.odds([]).reduce((a, g) => a + g.p, 0), 0);
});

test('API: заказ, оплата, выдача, случайное, возврат, Tribute', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db'), KEY = 'k-test-1234';
  let rows = []; const tr = http.createServer((q, s) => { s.writeHead(q.headers['api-key'] === KEY ? 200 : 401, { 'Content-Type': 'application/json' }); s.end(JSON.stringify({ rows })); }); await new Promise(r => tr.listen(0, '127.0.0.1', r)); t.after(() => tr.close());
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass', TRIBUTE_API: 'http://127.0.0.1:' + tr.address().port }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok, h) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...h }, body: b ? typeof b === 'string' ? b : JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), B = await reg('boris'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token;
  const ok = { agree: true, adult: true, contact: '@anna_tg' }, order = (item, x, tok = T) => call('POST', '/api/shop/order', { item, ...ok, ...x }, tok), set = (id, status) => call('PATCH', '/api/admin/shop/orders/' + id, { status }, adm), bal = async (tok = T) => (await call('GET', '/api/shop/me', null, tok)).j.w, open = (id, tok = T) => call('POST', '/api/shop/open/' + id, null, tok);
  assert.equal((await call('GET', '/api/shop')).j.items.length, S.L.length); assert.equal((await call('GET', '/api/shop/me')).s, 401); assert.equal((await call('GET', '/api/admin/shop', null, T)).s, 401);

  /* сама кнопка ничего не начисляет */
  assert.equal((await order('box-2', { agree: false })).s, 409); assert.equal((await order('spark', { adult: false })).s, 409); assert.equal((await order('box-2', { n: 0.2 })).s, 200); assert.equal((await order('box-2', { n: -1 })).s, 409); assert.equal((await order('nope')).s, 409);
  let r = await order('box-2'), id = r.j.id; assert.equal(r.j.orders.length, 1); assert.deepEqual(await bal(), { energy: 0, resource: 0, state: 0 });
  assert.equal((await set(id, 'paid')).s, 200); assert.deepEqual(await bal(), S.byId['box-2'].w); assert.equal((await set(id, 'paid')).s, 409); assert.deepEqual(await bal(), S.byId['box-2'].w); assert.equal((await call('POST', '/api/shop/order/' + id, null, T)).s, 409);
  const vz = async (tok = T) => (await call('GET', '/api/vozm/me', null, tok)).j; let m = await vz(); assert.equal(m.shield, true);
  /* усиление не удваивает купленное, а две недели света складываются */
  let w0 = await bal(); r = await order('box-3', { n: 2 }); await set(r.j.id, 'paid'); let w1 = await bal(); assert.equal(w1.energy - w0.energy, S.byId['box-3'].w.energy * 2); m = await vz(); assert.ok(m.boost[0].till > Date.now() + 13.9 * 864e5);
  w0 = await bal(); r = await order('energy-1'); await set(r.j.id, 'paid'); assert.equal((await bal()).energy, w0.energy + 300);
  /* возврат снимает только то, что осталось */
  assert.equal((await set(r.j.id, 'back')).s, 200); assert.equal((await bal()).energy, w0.energy); assert.equal((await set(r.j.id, 'back')).s, 409);

  /* случайное */
  r = await order('spark', { n: 9 }); id = r.j.id; assert.equal((await open(id)).s, 409); assert.equal((await order('spark', { n: 9 })).s, 200); await set(id, 'paid'); assert.equal((await open(id, B)).s, 409); assert.equal((await order('spark')).s, 409);
  for (let i = 0; i < 9; i++) { w0 = await bal(); r = await open(id); assert.equal(r.s, 200); assert.equal(S.worth(r.j.w) - S.worth(w0), S.worth(r.j.got.w)); } assert.equal((await open(id)).s, 409);
  r = await order('card'); id = r.j.id; await set(id, 'paid'); r = await open(id); const g = r.j.got; assert.equal(V.byId[g.card].kind, 'ra'); m = await vz(); const c = m.mine.find(x => x.id === g.open); assert.equal(c.status, 'open');
  w0 = await bal(); assert.equal((await call('POST', '/api/vozm/mine/' + g.open, { t: 'back' }, T)).s, 200); assert.equal(S.worth(await bal()) - S.worth(w0), 7700);
  r = await order('card'); id = r.j.id; await set(id, 'paid'); r = await open(id); await set(id, 'back'); assert.equal((await vz()).mine.find(x => x.id === r.j.got.open).status, 'back');
  await call('PUT', '/api/admin/shop/items/card', { off: true }, adm); assert.equal((await order('card')).s, 409);

  /* Tribute */
  const hook = (e, k = KEY, enc = 'hex') => { const s = JSON.stringify(e); return call('POST', '/api/tribute/hook', s, null, { 'trbt-signature': crypto.createHmac('sha256', k).update(s).digest(enc) }); }, buy = (pur, tg, pid = 71, amount = 3300) => ({ name: 'new_digital_product', payload: { product_id: pid, product_name: 'Бокс', amount, currency: 'usd', purchase_id: pur, telegram_user_id: 5, telegram_username: tg } });
  assert.equal((await hook(buy(1, 'anna_tg'))).s, 503); assert.equal((await call('PUT', '/api/admin/shop/tribute', { on: true }, adm)).s, 409); assert.equal((await call('PUT', '/api/admin/shop/tribute', { key: KEY }, adm)).j.key, '…1234');
  rows = [{ id: 71, name: 'Бокс Зенит', status: 'approved', currency: 'usd', amount: 3300, webLink: 'https://web.tribute.tg/p/71', link: 'https://t.me/tribute/app?startapp=p71' }, { id: 72, name: 'Бокс «Затмение»', status: 'approved', currency: 'usd', amount: 100, webLink: 'https://web.tribute.tg/p/72' }, { id: 73, name: 'Искра', status: 'approved', currency: 'usd', amount: 100, webLink: 'https://web.tribute.tg/p/73' }];
  r = await call('POST', '/api/admin/shop/tribute/sync', {}, adm); assert.deepEqual(r.j.done, ['Бокс «Зенит»']); assert.ok(r.j.miss.some(x => /цена/.test(x.why))); assert.ok(!JSON.stringify(r.j).includes(KEY));
  assert.equal((await call('PUT', '/api/admin/shop/tribute', { links: { 'box-1': { url: 'https://evil.example/p/1', pid: '1' } } }, adm)).s, 409); assert.equal((await call('GET', '/api/shop')).j.items.find(x => x.id === 'box-2').pay, false);
  assert.equal((await call('PUT', '/api/admin/shop/tribute', { on: true }, adm)).s, 200); assert.equal((await call('GET', '/api/shop')).j.items.find(x => x.id === 'box-2').pay, true);
  r = await order('box-2', { contact: 'https://t.me/Anna_TG' }); assert.equal(r.j.orders[0].pay, 'https://web.tribute.tg/p/71'); w0 = await bal();
  assert.equal((await hook(buy(1, 'anna_tg'), 'wrong')).s, 401); await hook(buy(2, 'anna_tg', 71, 100)); assert.deepEqual(await bal(), w0); // чужая подпись и заниженная сумма не проходят
  assert.equal((await hook(buy(1, 'anna_tg'))).s, 200); w1 = await bal(); assert.equal(w1.state - w0.state, 176); await hook(buy(1, 'anna_tg'), KEY, 'base64'); assert.deepEqual(await bal(), w1); // повтор не начисляет второй раз
  await hook({ name: 'digital_product_refunded', payload: { purchase_id: 1 } }); assert.equal((await bal()).state, w0.state);
  await order('box-2', { contact: '@same' }); await order('box-2', { contact: '@same' }, B); await hook(buy(3, 'same')); let a = (await call('GET', '/api/admin/shop', null, adm)).j; assert.equal(a.pays.length, 2); assert.ok(!JSON.stringify(a).includes(KEY)); // два человека назвали один логин: решает Александр
  w0 = await bal(B); assert.equal((await call('PATCH', '/api/admin/shop/pays/' + a.pays[0].id, { login: '@boris' }, adm)).s, 200); assert.equal((await bal(B)).state - w0.state, 176); await call('PATCH', '/api/admin/shop/pays/' + a.pays[1].id, { skip: true }, adm); assert.equal((await call('GET', '/api/admin/shop', null, adm)).j.pays.length, 0);

  await call('PUT', '/api/admin/shop/legal', { seller: 'Продавец' }, adm); assert.equal((await call('GET', '/api/shop')).j.legal.seller, 'Продавец');
  assert.equal((await call('POST', '/api/me/delete', { password: 'secret1' }, B)).s, 200); const db = new DatabaseSync(file); assert.equal(db.prepare("SELECT COUNT(*) n FROM shop_orders WHERE login='boris'").get().n, 0); assert.ok(db.prepare("SELECT COUNT(*) n FROM shop_orders WHERE uid=0 AND status='paid'").get().n); db.close();
});
