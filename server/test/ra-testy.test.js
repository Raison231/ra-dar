/* node --test server/test/ra-testy.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');

test('конструктор тестов: черновики, сила граней, чужие правки, новости, Рентген', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: path.join(dir, 't.db'), ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
  for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 50)); } }
  assert.equal((await call('GET', '/api/admin/packs')).s, 401); assert.equal((await call('PUT', '/api/admin/packs/x', { n: 'x' })).s, 401);
  const adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token, put = (id, b) => call('PUT', '/api/admin/packs/' + id, b, adm), mine = async id => (await call('GET', '/api/admin/packs', null, adm)).j.find(p => p.id === id), pub = async id => (await call('GET', '/api/public')).j.packs.find(p => p.id === id), news = async () => (await call('GET', '/api/news')).j.filter(x => x.pack);
  const q = [{ t: 'Вопрос?', host: 'Подсказка', fu: 'Уточни', g: 'mask', o: [['Да', { fail: .55, bad: 1, aim: 'x' }], ['Нет', { fail: -.3 }], ['', {}]] }, { t: '  ' }, 'Строка?|Хост|А~fail:.5'];

  /* черновик: на сайт не попадает ни текст, ни новость */
  const r = await put('pnew', { n: 'Тайна', q, notify: true, hidden: true, art: 'money', c: '#123456', base: 0 }); assert.equal(r.s, 200);
  assert.deepEqual(await pub('pnew'), { id: 'pnew', hidden: true }); assert.equal((await news()).length, 0);
  const m = await mine('pnew'); assert.equal(m.q.length, 2); assert.deepEqual(m.q[0], { t: 'Вопрос?', host: 'Подсказка', fu: 'Уточни', g: 'mask', o: [['Да', { fail: .55 }], ['Нет', { fail: -.3 }]] }); assert.equal(m.art, 'money');

  /* старая версия не затирает новую, публикация черновика — это «Новый тест» */
  assert.equal((await put('pnew', { n: 'Чужая', q, base: 1 })).s, 409); assert.equal((await mine('pnew')).n, 'Тайна');
  const r2 = await put('pnew', { n: 'Тайна', q, notify: true, hidden: false, base: r.j.updated }); assert.equal(r2.s, 200); assert.equal((await pub('pnew')).n, 'Тайна'); assert.match((await news())[0].title, /^Новый тест/);
  await put('pnew', { n: 'Тайна', q, notify: true }); assert.match((await news())[0].title, /^Обновлён тест/);
  assert.equal((await put('pnew', { n: ' ', q })).s, 400);

  /* Рентген спрятать нельзя, правка встроенного теста не делает его «новым» */
  await put('rentgen', { n: 'Рентген', q: [], hidden: true }); assert.equal((await pub('rentgen')).hidden, false); assert.equal((await pub('rentgen')).created, 0);

  await call('DELETE', '/api/admin/packs/pnew', null, adm); assert.equal(await pub('pnew'), undefined); assert.equal((await news()).filter(x => x.pack === 'pnew').length, 0);
});
