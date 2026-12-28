/* node --test server/test/ra-buys.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');

test('API: сообщение о покупке, стадии от Александра, счётчики, чужое недоступно', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buys-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), B = await reg('boris'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token; assert.ok(T && B && adm);
  const mine = async (tok = T) => (await call('GET', '/api/buys/me', null, tok)).j, n = async (tok = T) => (await call('GET', '/api/buys/n', null, tok)).j, notes = async () => (await call('GET', '/api/me/notes', null, T)).j;

  assert.equal((await call('GET', '/api/buys/me')).s, 401); assert.equal((await call('GET', '/api/admin/buys', null, T)).s, 401); assert.deepEqual(await n(), { todo: 0, live: 0 });
  /* человек сообщает о покупке */
  for (const b of [{ product: 'nope', contact: '@anna' }, { product: '__proto__', contact: '@anna' }, { product: 'paint', contact: '@anna' }, { product: 'club', contact: '' }, { product: 'other', contact: '@anna', note: '' }]) assert.equal((await call('POST', '/api/buys', b, T)).s, 409);
  let r = await call('POST', '/api/buys', { product: 'full-1', contact: '@anna_tg', note: 'вчера через Tribute' }, T); assert.equal(r.s, 200); const id = r.j.orders[0].id; assert.equal(r.j.orders[0].status, 'ask'); assert.deepEqual(await n(), { todo: 0, live: 1 });
  assert.equal((await mine(B)).orders.length, 0); assert.equal((await call('POST', '/api/buys/' + id, null, B)).s, 409);
  /* Александр ведёт покупку по стадиям, опасные ссылки не проходят */
  const set = b => call('PATCH', '/api/admin/buys/' + id, b, adm); assert.equal((await set({ link: 'javascript:alert(1)' })).s, 409); assert.equal((await set({ link: 'https://x.ru/"onclick' })).s, 409); assert.equal((await set({ status: 'ask' })).s, 409); assert.equal((await set({ till: 'завтра' })).s, 409);
  assert.equal((await set({ status: 'pay', price: '330 $' })).s, 200); assert.deepEqual(await n(), { todo: 1, live: 1 });
  assert.equal((await set({ status: 'on', link: 'https://t.me/x', till: '2030-01-31', reply: 'Доступ открыт' })).s, 200); let o = (await mine()).orders[0]; assert.equal(o.link, 'https://t.me/x'); assert.equal(o.price, '330 $'); assert.equal(new Date(o.till + 108e5).toISOString().slice(0, 10), '2030-01-31'); assert.deepEqual(await n(), { todo: 0, live: 1 });
  assert.equal((await call('POST', '/api/buys/' + id, null, T)).s, 409, 'подтверждённую покупку человек не убирает');
  const c = (await notes()).items.filter(x => x.link === 'pokupki').length; assert.equal(c, 2); await set({ status: 'on', reply: 'Доступ открыт' }); assert.equal((await notes()).items.filter(x => x.link === 'pokupki').length, c, 'без изменений не беспокоим');
  await set({ status: 'done', till: null }); assert.equal((await mine()).orders[0].till, null); assert.deepEqual(await n(), { todo: 0, live: 0 });
  /* Александр добавляет покупку сам */
  const give = b => call('POST', '/api/admin/buys', b, adm); assert.equal((await give({ login: 'nobody', product: 'club' })).s, 409); assert.equal((await give({ login: 'anna', product: 'other' })).s, 409); assert.equal((await give({ login: '@Anna', product: 'consult' })).s, 200); o = (await mine()).orders[0]; assert.equal(o.name, 'Онлайн-консультация'); assert.equal(o.price, '150 $'); assert.equal(o.status, 'on');
  /* счётчики видят карты и заказы */
  await call('POST', '/api/admin/vozm/give', { login: 'anna', card: 'art-k13' }, adm); await call('POST', '/api/shop/order', { item: 'box-1', n: 1, contact: '@anna_tg', agree: true }, T); assert.deepEqual(await n(), { todo: 2, live: 3 });
  /* человек убирает своё сообщение, удаляет аккаунт */
  r = await call('POST', '/api/buys', { product: 'club', contact: '@anna_tg' }, T); assert.equal((await call('POST', '/api/buys/' + r.j.orders[0].id, null, T)).s, 200); assert.equal((await call('GET', '/api/admin/buys', null, adm)).j.orders.length, 2);
  assert.equal((await call('POST', '/api/me/delete', { password: 'secret1' }, T)).s, 200); const db = new DatabaseSync(file); assert.equal(db.prepare('SELECT COUNT(*) n FROM buys WHERE uid<>0 OR contact<>\'\' OR note<>\'\'').get().n, 0); db.close();
});

test('API: картину отмечает полученной только её покупатель и только из пути', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'got-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const a = (await call('POST', '/api/auth/register', { login: 'anna', password: 'secret1', name: 'a' })).j.token, b = (await call('POST', '/api/auth/register', { login: 'boris', password: 'secret1', name: 'b' })).j.token;
  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout=3000'); const uid = db.prepare("SELECT id FROM users WHERE login='anna'").get().id, id = Number(db.prepare("INSERT INTO art_orders(item,uid,login,name,by,usd,at,upd,status) VALUES(1,?,'anna','Рассвет','money',50,1,1,'paid')").run(uid).lastInsertRowid);
  assert.equal((await call('POST', '/api/art/got/' + id, null, a)).s, 409); db.prepare("UPDATE art_orders SET status='sent' WHERE id=?").run(id); db.close();
  assert.equal((await call('POST', '/api/art/got/' + id, null, b)).s, 409); const r = await call('POST', '/api/art/got/' + id, null, a); assert.equal(r.s, 200); assert.equal(r.j.orders[0].status, 'done');
});
