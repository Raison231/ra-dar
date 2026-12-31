/* node --test server/test/ra-karta.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), K = require('../ra-karta-core');

test('главы: 3 (любые 2) → 2 → 3 (любые 2) → 2 → 2 → 1, пройденное не закрывается', () => {
  const ids = [...K.BASE, 'sasha'], open = p => K.chapters(ids, p).filter(c => c.open).length, C = K.chapters(ids, []);
  assert.deepEqual(C.map(c => [c.ids.length, c.need]), [[3, 2], [2, 2], [3, 2], [2, 2], [2, 2], [1, 1]]); assert.equal(open([]), 0);
  const p = ['rentgen'], c = C.map(x => x.ids), steps = [[c[0][0], 1], [c[0][2], 2], [c[1][0], 2], [c[1][1], 3], [c[2][1], 3], [c[2][0], 4], [c[3][0], 4], [c[3][1], 5], [c[4][0], 5], [c[4][1], 6]]; assert.equal(open(p), 1);
  steps.forEach(([id, n]) => { assert.equal(K.locked(id, K.chapters(ids, p), p), false, id); p.push(id); assert.equal(open(p), n, 'после ' + id); });
  /* человек прошёл тесты до появления глав: они открыты и засчитаны */
  const old = ['rentgen', c[4][0], c[3][1]], O = K.chapters(ids, old); assert.equal(K.locked(c[4][0], O, old), false); assert.equal(open(old), 5); assert.equal(K.locked(c[5][0], O, old), true);
  assert.equal(K.done(ids, p), false); assert.equal(K.done(ids, ids), true);
  /* новый тест сверх плана не ломает собранную карту */
  const more = [...ids, 'new1']; assert.equal(K.done(more, ids), true); assert.equal(K.chapters(more, ids).at(-1).extra, true);
});
test('карта: 48 модулей, новое открывается после каждого теста', () => {
  for (const ids of [K.BASE, [...K.BASE, 'sasha']]) { const M = K.modules(ids); assert.equal(M.length, 48); assert.equal(new Set(M.map(m => m.id)).size, 48); let was = 0; ids.forEach((_, i) => { const n = M.filter(m => K.opened(m, ids.slice(0, i + 1), ids)).length; assert.ok(n > was, 'тест ' + (i + 1)); was = n; }); assert.equal(was, 48); }
});

test('API: карта хранится, достижение одно, Александр видит всё, чужим закрыто', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karta-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  let ip = 1; const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.' + (ip = ip % 200 + 1), ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), B = await reg('boris'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token; assert.ok(T && B && adm);
  const me = async (tok = T) => (await call('GET', '/api/karta/me', null, tok)).j, save = b => call('POST', '/api/karta/me', { open: 5, total: 48, brief: 'итог', mods: [{ id: 'now', k: 'Сейчас', t: 'x', s: 'y' }], ...b }, T), R = (pack, x) => ({ name: 'anna', pack, packTitle: pack, arch: 'Пилот', free: .6, v: Array(12).fill(.4), charge: [.5], answers: [{ q: 'Вопрос', pick: 'Ответ', charge: .5, w: { fear: 1, fail: .8, '<b>': 1, over: 'x' } }], ...x });
  assert.equal((await call('GET', '/api/karta/me')).s, 401); assert.equal((await call('GET', '/api/admin/karta', null, T)).s, 401); assert.equal((await call('GET', '/api/admin/karta/1', null, T)).s, 401); assert.deepEqual((await me()).res, []);
  /* тест, пройденный до входа, переносится; неверная дата не сохраняется */
  assert.equal((await save({ ds: '31.02.1990', res: [R('rentgen', { at: 1.7e12, v: Array(12).fill(9) }), { pack: 'love', v: [1] }] })).s, 200); let m = await me(); assert.equal(m.ds, ''); assert.equal(m.res.length, 1); assert.equal(m.res[0].v[0], 1);
  await save({ ds: '09.03.1990' }); assert.equal((await me()).ds, '09.03.1990');
  assert.equal((await call('POST', '/api/results', R('rentgen', { role: 'host' }), T)).s, 200); assert.equal((await me()).res.length, 1, 'тест гостя ведущему не засчитан');
  for (const id of K.BASE.slice(1, -1)) assert.equal((await call('POST', '/api/results', R(id), T)).s, 200);
  m = await me(); assert.equal(m.res.length, 12); assert.deepEqual(m.res.find(x => x.pack === 'love').answers[0].w, { fear: 1, fail: .8 }); assert.equal((await save()).j.done_at, null, 'не хватает одного теста');
  await call('POST', '/api/results', R(K.BASE.at(-1)), T); const w0 = (await call('GET', '/api/wallet', null, T)).j; const f = (await save({ open: 48 })).j; assert.ok(f.fresh && f.done_at); const w1 = (await call('GET', '/api/wallet', null, T)).j; assert.ok(w1.energy >= w0.energy + 300);
  assert.equal((await save({ open: 48 })).j.fresh, false); assert.equal((await call('GET', '/api/wallet', null, T)).j.energy, w1.energy); assert.deepEqual((await call('GET', '/api/users/anna')).j.badges.filter(x => x === 'Целая карта').length, 1); assert.ok((await call('GET', '/api/me/notes', null, T)).j.items.some(x => x.link === 'lichnost'));
  assert.equal((await call('GET', '/api/admin/inbox', null, adm)).j.items?.filter(x => x.kind === 'map').length ?? 1, 1);
  /* кабинет Александра */
  await call('POST', '/api/results', R('rentgen'), B); const a = (await call('GET', '/api/admin/karta', null, adm)).j; assert.equal(a.people.length, 2); assert.equal(a.done, 1); assert.equal(a.step[0], 2); assert.equal(a.step.at(-1), 1); const p = a.people.find(x => x.login === 'anna'); assert.equal(p.n, p.of); assert.equal(p.ds, '09.03.1990');
  const one = (await call('GET', '/api/admin/karta/' + p.uid, null, adm)).j; assert.equal(one.res.length, 13); assert.equal(one.brief, 'итог'); assert.equal((await me(B)).res.length, 1);
  assert.equal((await call('POST', '/api/me/delete', { password: 'secret1' }, T)).s, 200); const db = new DatabaseSync(file); assert.equal(db.prepare('SELECT COUNT(*) n FROM karta WHERE uid=?').get(p.uid).n, 0); db.close();
});
