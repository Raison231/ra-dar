/* node --test server/test/ra-vozm.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const V = require('../ra-vozm-cards'), Z = { energy: 0, resource: 0, state: 0 };

test('каталог: 108 разных карт, у каждой цена, у процентных продукты', () => {
  assert.equal(V.CARDS.length, 108); assert.equal(new Set(V.CARDS.map(c => c.id)).size, 108); assert.equal(new Set(V.CARDS.map(c => c.n)).size, 108);
  for (const c of V.CARDS) { assert.ok(V.worth(c.price) > 0 && c.n && c.d && (c.t || c.pct), c.id); assert.ok(!/скидк/i.test(c.n + c.d + c.t), c.id); if (c.kind === 'pct') { assert.ok(c.on.length && c.on.every(p => V.PRODUCTS[p]), c.id); assert.ok(c.pct % 10 || c.pct === 100, c.id); } }
});
test('переплавка: хватает ровно тогда, когда правда хватает, и ничего не создаёт', () => {
  assert.deepEqual(V.cover({ energy: 40, resource: 0, state: 0 }, { ...Z, resource: 10 }), { energy: -40, resource: 10, state: 0 }); assert.equal(V.cover({ energy: 39, resource: 0, state: 0 }, { ...Z, resource: 10 }), null);
  for (let i = 0; i < 4000; i++) { const r = n => Math.floor(Math.random() * n), w = { energy: r(500), resource: r(200), state: r(60) }, p = { energy: r(300), resource: r(120), state: r(40) }, d = V.cover(w, p); if (!d) continue; for (const k in p) assert.ok(w[k] + d[k] >= p[k], JSON.stringify([w, p, d])); assert.ok(V.worth(d) <= 0); }
});

test('API: начисления, карта, заявка, ответ Александра, дар недели', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vz-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), B = await reg('boris'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token;
  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout=3000'); const rich = (l, e, r, s) => db.prepare('UPDATE wallet SET energy=?, resource=?, state=? WHERE uid=(SELECT id FROM users WHERE login=?)').run(e, r, s, l);
  const me = tok => call('GET', '/api/vozm/me', null, tok).then(r => r.j), open = (id, tok, x) => call('POST', '/api/vozm/open', { id, ...x }, tok);
  assert.equal((await call('GET', '/api/vozm')).j.cards.length, 108); assert.equal((await call('GET', '/api/vozm/me')).s, 401); assert.equal((await call('GET', '/api/admin/vozm', null, T)).s, 401);

  let N = (await call('GET', '/api/me/notes', null, T)).j; assert.deepEqual(N.items.map(x => x.kind), ['hello']); assert.match(N.items[0].text, /^anna, добро пожаловать/); assert.equal(N.items[0].link, 'rentgen?go=1');
  let m = await me(T); assert.deepEqual(m.got[0].w, { energy: 150, resource: 45, state: 10 }); assert.ok(m.w.energy >= 150); assert.equal((await me(T)).got.length, 0); let e0 = m.w.energy;
  N = (await call('GET', '/api/me/notes', null, T)).j; assert.equal(N.unread, 2); assert.deepEqual(N.items.map(x => x.kind), ['points', 'hello']); assert.match(N.items[0].body, /^Энергия \+150, ресурсы \+45, состояние \+10\./);
  await call('POST', '/api/results', { name: 'anna', pack: 'money', packTitle: 'Деньги', arch: 'Пилот', free: .5 }, T); m = await me(T); assert.equal(m.got[0].k, 'test'); assert.ok(m.w.energy >= e0 + 40);
  await call('POST', '/api/cab/log', { items: Array.from({ length: 60 }, (_, i) => ({ k: 'reading', key: 'reading:0' + (i % 9 + 1) + '.05.19' + (30 + i) })) }, T); m = await me(T); assert.equal(m.got.filter(x => x.k === 'read').length, 6); assert.equal((await me(T)).got.length, 0);

  assert.equal((await open('meet-uzhin', T)).s, 409); rich('anna', 9000, 9000, 9000);
  const pct = V.CARDS.find(c => c.kind === 'pct' && c.on.length > 1); let r = await open(pct.id, T); assert.equal(r.s, 200); assert.equal(r.j.w.energy, 9000 - pct.price.energy); const id = r.j.id;
  assert.equal((await open(pct.id, T)).s, 409); const act = (id, b, tok = T) => call('POST', '/api/vozm/mine/' + id, b, tok);
  assert.equal((await act(id, { t: 'back' }, B)).s, 409); assert.equal((await act(id, { t: 'pick', pick: 'нет такого' })).s, 409); assert.equal((await act(id, { t: 'ask', contact: '@anna' })).s, 409);
  assert.equal((await act(id, { t: 'pick', pick: pct.on[0] })).s, 200); assert.equal((await act(id, { t: 'ask', contact: '@anna', msg: 'Хочу начать' })).s, 200); assert.equal((await act(id, { t: 'back' })).s, 409);
  let a = (await call('GET', '/api/admin/vozm', null, adm)).j; assert.equal(a.claims[0].login, 'anna'); assert.equal(a.claims[0].pick, pct.on[0]);
  assert.equal((await call('PATCH', '/api/admin/vozm/claims/' + id, { status: 'no', reply: 'Набор закрыт' }, adm)).s, 200); assert.equal((await call('PATCH', '/api/admin/vozm/claims/' + id, { status: 'no' }, adm)).s, 409);
  m = await me(T); assert.equal(m.got[0].t, 'Контакт для связи'); assert.equal(m.w.energy, 9020); rich('anna', 9000, 9000, 9000); assert.match((await call('GET', '/api/me/notes', null, T)).j.items[0].text, /вернулось на баланс.*Набор закрыт/);
  r = await open('razb-razb15', T); await act(r.j.id, { t: 'back' }); assert.equal((await me(T)).w.resource, 9000);

  assert.equal((await open('meet-uzhin', T)).s, 200); await me(B); rich('boris', 9000, 9000, 9000); r = await open('meet-uzhin', B); assert.match(r.j.error, /разобрали/);
  assert.equal((await call('PUT', '/api/admin/vozm/cards/meet-uzhin', { price: { energy: 7, resource: 0, state: 0 }, limit: 2, n: 'Ужин' }, adm)).j.n, 'Ужин'); assert.equal((await open('meet-uzhin', B)).j.w.energy, 8993);
  assert.equal((await call('PUT', '/api/admin/vozm/cards/meet-uzhin', { price: Z }, adm)).s, 400);

  assert.equal((await open('force-z1', T)).s, 200); assert.match((await open('force-z1', T)).j.error, /уже в твоём/); assert.ok((await call('GET', '/api/me', null, T)).j.badges.includes('✦ Искра'));
  assert.ok((await open('force-svet', T)).j.boost.length); assert.equal((await open('force-svet', T)).s, 409); let was = (await me(T)).w.energy; await call('POST', '/api/results', { name: 'anna', pack: 'fear', arch: 'Пилот' }, T); assert.equal((await me(T)).w.energy, was + 80);
  assert.equal((await open('force-seria', T)).j.shield, true); assert.equal((await open('force-seria', T)).s, 409);

  rich('boris', 0, 0, 1000); assert.equal((await open('force-seria', B)).s, 409); r = await open('force-seria', B, { mix: true }); assert.equal(r.s, 200); assert.ok(r.j.w.state < 1000 && r.j.w.energy >= 0);
  assert.equal((await call('POST', '/api/vozm/change', { from: 'state', to: 'energy', n: 1 }, B)).s, 409); assert.equal((await call('POST', '/api/vozm/change', { from: 'energy', to: 'resource', n: 1e4 }, B)).s, 409); assert.equal((await call('POST', '/api/vozm/change', { from: 'energy', to: 'resource', n: -5 }, B)).s, 409);
  r = await call('POST', '/api/vozm/week', { i: 1 }, B); assert.equal(r.j.orbs.length, 3); assert.equal((await call('POST', '/api/vozm/week', { i: 1 }, B)).s, 409); assert.ok(r.j.week > Date.now() + 6 * 864e5);
  assert.equal((await call('POST', '/api/admin/vozm/give', { login: '@Boris', card: 'gift-konvert', text: 'Держи' }, adm)).s, 200); m = await me(B); const g = m.mine.find(x => x.card === 'gift-konvert'); assert.equal(g.gift, 'ra'); was = m.w.energy; await act(g.id, { t: 'back' }, B); assert.equal((await me(B)).w.energy, was);
  assert.equal((await call('POST', '/api/me/delete', { password: 'secret1' }, B)).s, 200); assert.equal(db.prepare("SELECT COUNT(*) n FROM vozm_open WHERE uid=(SELECT MAX(id)+1 FROM users)").get().n, 0); db.close();
});
