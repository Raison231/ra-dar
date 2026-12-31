/* node --test server/test/ra-pult.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');

test('кабинет 1.5: сводка, разделы, поиск, путь человека, просмотренные тесты', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: path.join(dir, 't.db'), ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
  for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 50)); } }
  const P = '/api/admin/pult';
  for (const u of ['/home', '/an', '/an/tests', '/find?q=ра', '/person/1']) assert.equal((await call('GET', P + u)).s, 401, u);
  assert.equal((await call('POST', P + '/seen', { all: 1 })).s, 401);
  const adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token, get = async u => { const r = await call('GET', P + u, null, adm); assert.equal(r.s, 200, u); return r.j; };

  /* пустая база: ни один раздел не падает */
  await get('/home?tz=-240'); const secs = (await get('/an?days=30&tz=-240')).list; assert.ok(secs.length >= 13);
  for (const x of secs) await get(`/an/${x.id}?days=7&tz=-240`);
  assert.equal((await call('GET', P + '/an/constructor', null, adm)).s, 404);

  const { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(path.join(dir, 't.db')); t.after(() => db.close());
  const uid = Number(db.prepare("INSERT INTO users(login,name,salt,hash,at) VALUES('nino','Нино Проверка','s','h',?)").run(Date.now()).lastInsertRowid);
  const add = n => Number(db.prepare("INSERT INTO results(at,user_id,name,pack,pack_title,arch) VALUES(?,?,?,'money','Деньги','Маг')").run(Date.now(), uid, n).lastInsertRowid), a = add('Нино Проверка'); add('Нино Проверка');

  assert.ok(JSON.stringify((await get('/home')).feed).includes('Нино Проверка'));
  assert.ok(JSON.stringify(await get('/find?q=' + encodeURIComponent('нино'))).includes('Нино Проверка'), 'поиск без учёта регистра');
  assert.equal((await get('/person/' + uid)).rows.filter(x => x.s === 'tests').length, 2);
  assert.equal((await call('GET', '/api/admin/results?status=unseen', null, adm)).j.list.length, 2);
  assert.equal((await call('POST', P + '/seen', { id: a }, adm)).j.n, 1);
  assert.equal((await call('GET', '/api/admin/results?status=unseen', null, adm)).j.list.length, 1);
  assert.equal((await call('POST', P + '/seen', { all: 1 }, adm)).j.n, 0);
  assert.equal((await call('GET', `/api/admin/users/${uid}/full`, null, adm)).j.results.length, 2, 'в профиле видны тесты человека');
});
