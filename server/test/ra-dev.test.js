/* node --test server/test/ra-dev.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const D = require('../ra-dev-cat');

test('каталог: цены растут, у каждого дела есть пример и настоящий уровень', () => {
  assert.deepEqual(D.PACKS.map(p => p.eur), [150, 660, 1560, 5300, 12000]);
  assert.equal(new Set(D.PICK.map(p => p.id)).size, D.PICK.length); assert.equal(new Set(D.NICHES.map(n => n.id)).size, D.NICHES.length);
  for (const n of D.NICHES) { assert.ok(D.PACKS.some(p => p.id === n.pack), n.id); assert.equal(n.demo.items.length, 3, n.id); assert.equal(n.demo.kind === 'slots', !!n.demo.times, n.id); }
  const t = D.text({ kind: 'order', niche: 'restoran', pack: 'site', text: 'Нужно меню' }); for (const x of ['Рестораны и кафе', 'Сайт с админкой', '660', 'Нужно меню']) assert.ok(t.includes(x), x);
});

test('заявка попадает в кабинет, повтор не двоится, пустое не проходит', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dv-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: path.join(dir, 't.db'), ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
  for (let i = 0; i < 100; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 50)); } }
  const v = { kind: 'order', niche: 'hotel', pack: 'platform', text: 'Нужен сайт отеля с бронью', name: 'Нино', contact: '@nino_hotel' };
  for (const k of ['text', 'name', 'contact']) { const r = await call('POST', '/api/dev/ask', { ...v, [k]: ' ' }); assert.equal(r.s, 400); assert.equal(r.j.k, k); }
  const a = await call('POST', '/api/dev/ask', v), b = await call('POST', '/api/dev/ask', v); assert.equal(a.s, 200); assert.match(a.j.code, /^РА-Р-\d{4}$/); assert.equal(a.j.code, b.j.code);
  await call('POST', '/api/dev/ask', { ...v, kind: 'ask', pack: 'evil', text: 'Сколько займёт работа?' });
  const adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token, L = (await call('GET', '/api/admin/inbox', null, adm)).j.list;
  assert.equal(L.length, 2); const o = L.find(x => x.title.startsWith('Разработка: Платформа')); assert.equal(o.kind, 'dev'); assert.equal(o.contact, '@nino_hotel'); assert.ok(o.text.includes('от 1\u2009560')); assert.ok(L.some(x => x.title.startsWith('Вопрос разработчикам')));
  /* тот же текст, открытый в Telegram, вторую запись не создаёт */
  assert.ok((await call('POST', '/api/inbox/say', { via: 'tg', page: '/razrabotka', text: `Здравствуйте! Меня зовут Нино. Моя заявка на разработку ${a.j.code}.` })).j.own);
});
