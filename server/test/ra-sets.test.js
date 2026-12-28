/* node --test server/test/ra-sets.test.js · созвучия: наборы картин */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const G = require('../ra-art-core');

test('цена набора: сумма, проценты по картинам, своя цена, цена по запросу', () => {
  const M = { 1: { mode: 'fix', usd: 300 }, 2: { mode: 'gift', min: 100 }, 3: { mode: 'ask' } }, f = id => M[id], P = (items, usd) => G.setPrice({ items: items.map(([id, pct]) => ({ id, pct })), usd }, f);
  let p = P([[1], [2]]); assert.equal(p.full, 400); assert.equal(p.usd, 400); assert.equal(p.pct, 0); p = P([[1, 20], [2]]); assert.equal(p.usd, 340); assert.equal(p.pct, 15); assert.equal(p.parts[0].usd, 240); p = P([[1, 20], [2]], 280); assert.equal(p.usd, 280); assert.equal(p.pct, 30); assert.equal(p.sum, 340);
  p = P([[1], [3]]); assert.ok(p.ask); assert.equal(p.usd, 0); p = P([[1], [3]], 900); assert.ok(!p.ask); assert.equal(p.usd, 900); assert.equal(p.pct, 0); assert.equal(P([[1]], 500).pct, 0);
});
test('развеска: картины не перекрываются, зазор соблюдён, группа по центру и внутри стены', () => {
  const Z = [[120, 90], [80, 115], [70, 70], [40, 30], [30, 40], [60, 90], [50, 50]].map(([w, h]) => ({ w, h }));
  for (const way of Object.keys(G.WAYS)) for (let n = 1; n <= Z.length; n++) for (const gap of [2, 8, 20]) {
    const z = Z.slice(0, n), p = G.arrange(way, z, gap), b = G.boxOf(p, z); assert.equal(p.length, n); assert.ok(p.every(o => Number.isFinite(o.x) && Number.isFinite(o.y))); assert.ok(Math.abs(b.x0 + b.x1) < 1e-6 && Math.abs(b.y0 + b.y1) < 1e-6);
    p.forEach((a, i) => p.forEach((c, j) => { if (j > i) assert.ok(Math.abs(a.x - c.x) >= (z[i].w + z[j].w) / 2 + gap - .02 || Math.abs(a.y - c.y) >= (z[i].h + z[j].h) / 2 + gap - .02, `${way} ${n} ${gap}`); })); assert.ok(!G.cross(p, z));
  }
  const r = G.byId.utro, w = G.plane(r), z = [{ w: 60, h: 50 }, { w: 40, h: 50 }], s = G.settle(r, [{ x: 900, y: 500 }, { x: 960, y: 500 }], z), b = G.boxOf(s.p, z); assert.ok(s.ok); assert.ok(b.x1 + w.at[0] <= w.s[0] + .01 && b.y1 + w.at[1] <= w.s[1] + .01); assert.ok(!G.settle(r, [{ x: 0, y: 0 }], [{ w: 900, h: 20 }]).ok);
});

test('API: набор только из опубликованных, одна бронь занимает все картины, продажа одной рушит набор', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'set-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': Buffer.isBuffer(b) ? 'image/jpeg' : 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? Buffer.isBuffer(b) ? b : JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), B = await reg('boris'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token;
  const jpg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(900, 7)]), Z = (m, p, b) => call(m, '/api/admin/art' + p, b, adm), shop = async () => (await call('GET', '/api/art')).j, f = (await Z('POST', '/file?w=1200&h=900', jpg)).j.id;
  const mk = async (title, usd, live = true, x = {}) => { const id = (await Z('POST', '', { title, main: f, w: 60, h: 40, mode: 'fix', usd, ...x })).j.id; if (live) assert.equal((await Z('PUT', '/' + id, { status: 'live' })).s, 200); return id; }, a = await mk('А', 300), b = await mk('Б', 100), c = await mk('В', 200), dr = await mk('Черновик', 50, false);
  assert.equal((await call('POST', '/api/admin/art/sets', {}, T)).s, 401);
  let r = await Z('POST', '/sets', { title: 'Тишина и огонь', items: [{ id: a, pct: 20 }, { id: b }, { id: dr }, { id: a }] }); assert.equal(r.s, 200); const id = r.j.id; assert.deepEqual(r.j.items, [{ id: a, pct: 20 }, { id: b, pct: 0 }]); assert.equal(r.j.cost.usd, 340); assert.equal((await shop()).sets.length, 0);
  assert.equal((await Z('PUT', '/sets/' + id, { status: 'live' })).s, 409, 'без интерьера нельзя'); r = await Z('PUT', '/sets/' + id, { status: 'live', pts: true, scenes: [{ id: 'utro', p: [{ id: a, x: -40, y: 0 }, { id: 999, x: 1, y: 1 }] }, { id: 'nope' }] }); assert.equal(r.s, 200); assert.deepEqual(r.j.scenes, [{ id: 'utro', p: [{ id: a, x: -40, y: 0 }, { id: b, x: 0, y: 0 }] }]);
  let z = (await shop()).sets[0]; assert.equal(z.usd, 340); assert.equal(z.full, 400); assert.equal(z.pct, 15); assert.equal(z.st, 'free'); assert.equal(z.parts[1].usd, 100); assert.ok(G.worth(z.pts) >= 340 * 129);

  const ok = { agree: true, contact: '@anna_tg', country: 'Грузия', city: 'Тбилиси', by: 'money' }, ord = (b, tok = T) => call('POST', '/api/art/order', { ...ok, ...b }, tok), st = (id, status) => Z('PATCH', '/orders/' + id, { status }), one = async i => (await shop()).items.find(x => x.id === i).st;
  assert.equal((await ord({ set: id, seen: 400 })).s, 409, 'чужая цена'); const two = await Promise.all([ord({ set: id, seen: 340 }), ord({ id: b, seen: 100 }, B)]); assert.deepEqual(two.map(x => x.s).sort(), [200, 409], 'набор и картина из него вместе не продаются');
  const o1 = two.find(x => x.s === 200).j; await call('POST', '/api/art/order/' + o1.id, null, two[0].s === 200 ? T : B); assert.equal((await shop()).sets[0].st, 'free');
  r = await ord({ set: id, seen: 340 }); assert.equal(r.s, 200); const o = r.j.id; assert.equal(r.j.orders[0].usd, 340); assert.equal(r.j.orders[0].full, 400); assert.equal(r.j.orders[0].pics.length, 2); assert.equal(await one(a), 'held'); assert.equal(await one(b), 'held'); assert.equal(await one(c), 'free'); assert.equal((await shop()).sets[0].st, 'held'); assert.equal((await ord({ id: a, seen: 300 }, B)).s, 409); assert.equal((await ord({ set: id, seen: 340 }, B)).s, 409);
  assert.equal((await st(o, 'paid')).s, 200); assert.equal(await one(b), 'sold'); assert.equal((await shop()).sets[0].st, 'sold'); assert.equal((await Z('DELETE', '/' + b)).s, 409, 'вторая картина набора тоже в заказе'); assert.equal((await Z('DELETE', '/sets/' + id)).s, 409); assert.equal((await st(o, 'back')).s, 200); assert.equal(await one(a), 'free');
  /* бронь набора истекла: запоздавшую оплату принять можно, только пока свободны все картины */
  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout=3000'); db.prepare("DELETE FROM art_orders").run(); r = await ord({ set: id, seen: 340 }); db.prepare('UPDATE art_orders SET till=1 WHERE id=?').run(r.j.id); assert.equal((await shop()).sets[0].st, 'free'); assert.equal((await ord({ id: b, seen: 100 })).s, 409, 'сразу перебронировать часть набора нельзя'); const ob = await ord({ id: b, seen: 100 }, B); assert.equal(ob.s, 200); assert.equal((await st(r.j.id, 'paid')).s, 409);
  /* картину из набора купили отдельно: набор уходит с витрины, в кабинете видно почему */
  await st(ob.j.id, 'paid'); assert.equal((await shop()).sets.length, 0); assert.equal((await Z('GET', '')).j.sets[0].state.st, 'part'); assert.equal((await ord({ set: id, seen: 340 }, B)).s, 409);
  /* замена проданной картины и своя цена */
  r = await Z('PUT', '/sets/' + id, { items: [{ id: a }, { id: c }], usd: 450 }); assert.equal(r.s, 200); z = (await shop()).sets[0]; assert.equal(z.usd, 450); assert.equal(z.pct, 10); assert.equal(z.st, 'free'); assert.equal((await ord({ set: id, seen: 450, card: 5 }, B)).s, 409);
  await call('POST', '/api/admin/vozm/give', { login: 'boris', w: { energy: 200000, resource: 99999, state: 99999 } }, adm); r = await ord({ set: id, by: 'pts', seen: G.worth(z.pts) }, B); assert.equal(r.s, 200); assert.equal(r.j.orders[0].status, 'paid'); assert.equal(await one(c), 'sold'); db.close();
});
