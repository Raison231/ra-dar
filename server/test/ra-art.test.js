/* node --test server/test/ra-art.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const G = require('../ra-art-core'), S = require('../ra-shop-cat');

test('перспектива: углы прямоугольника попадают в углы на снимке, обратная матрица возвращает назад', () => {
  const q = [[.2, .1], [.8, .2], [.75, .9], [.25, .7]], m = G.homo([120, 80], q), i = G.inv(m);
  [[0, 0], [120, 0], [120, 80], [0, 80]].forEach((p, k) => { const r = G.map(m, ...p); r.forEach((v, j) => assert.ok(Math.abs(v - q[k][j]) < 1e-9)); G.map(i, ...r).forEach((v, j) => assert.ok(Math.abs(v - p[j]) < 1e-6)); });
  assert.ok(G.okQuad(q)); assert.ok(!G.okQuad([q[0], q[2], q[1], q[3]])); assert.ok(!G.okQuad([[0, 0], [1, 0], [1, 1]]));
  for (const r of G.ROOMS) { const p = G.plane(r); assert.ok(G.okQuad(p.q), r.id); assert.ok(p.at[0] > 0 && p.at[0] < p.s[0] && p.at[1] > 0 && p.at[1] < p.s[1], r.id); assert.ok(G.fits(r, 90, 60, 'none'), r.id); assert.ok(!G.fits(r, 1000, 60, 'none')); }
});
test('цена в запасах никогда не дешевле, чем через самый выгодный бокс', () => {
  const rate = G.rateOf(S.L), box = Math.max(...S.L.filter(x => x.w).map(x => S.worth(x.w) / x.usd)); assert.equal(rate, box); for (const usd of [15, 99, 777, 5000]) assert.ok(G.worth(G.ptsOf(usd, rate)) >= usd * box); assert.equal(G.ptsOf(1e6, rate), null);
});

test('API: черновик, публикация, бронь одного экземпляра, запасы, карта, взнос, возврат', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'art-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass' }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': Buffer.isBuffer(b) ? 'image/jpeg' : 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? Buffer.isBuffer(b) ? b : JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), B = await reg('boris'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token;
  const jpg = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(900, 7)]), Z = (m, p, b) => call(m, '/api/admin/art' + p, b, adm), pub = async id => (await call('GET', '/api/art')).j.items.find(x => x.id === id);
  assert.equal((await call('GET', '/api/admin/art', null, T)).s, 401); assert.equal((await call('POST', '/api/admin/art/file', jpg, T)).s, 401); assert.equal((await Z('POST', '/file', Buffer.from('<script>alert(1)</script>'))).s, 409);
  const f = (await Z('POST', '/file?w=1200&h=900', jpg)).j.id, src = (await Z('POST', '/file?w=1200&h=900', jpg)).j.id; assert.equal((await Z('POST', '/file?of=' + f, jpg)).s, 200);
  let r = await fetch(`${base}/api/art/f/${f}-s`); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal((await r.arrayBuffer()).byteLength, 904); assert.equal((await fetch(base + '/api/art/f/..%2ft.db')).status, 404); assert.equal((await fetch(base + '/api/art/f/' + 'a'.repeat(24))).status, 404);

  /* черновик не виден, неполную картину опубликовать нельзя */
  r = await Z('POST', '', { title: 'Рассвет', main: f, src, quad: [[.1, .1], [.9, .1], [.9, .9], [.1, .9]] }); const id = r.j.id; assert.equal(r.j.status, 'draft'); assert.equal(await pub(id), undefined);
  assert.equal((await Z('PUT', '/' + id, { status: 'live' })).s, 409); assert.equal((await Z('PUT', '/' + id, { quad: [[0, 0], [1, 1], [1, 0], [0, 1]] })).s, 409); assert.equal((await Z('PUT', '/' + id, { pay: 'javascript:alert(1)' })).s, 409);
  r = await Z('PUT', '/' + id, { status: 'live', w: 90, h: 60, mode: 'fix', usd: 50, pts: true, rooms: [{ id: 'utro', x: 5, y: 0 }, { id: 'nope' }] }); assert.equal(r.s, 200);
  let x = await pub(id); assert.equal(x.st, 'free'); assert.deepEqual(x.rooms, [{ id: 'utro', x: 5, y: 0 }]); assert.equal(JSON.stringify(x).includes(src), false, 'исходное фото наружу не уходит');

  /* бронь: второй человек опоздал */
  const ok = { agree: true, contact: '@anna_tg', country: 'Грузия', city: 'Тбилиси', by: 'money' }, ord = (id, b, tok = T) => call('POST', '/api/art/order', { id, ...ok, ...b }, tok), adm1 = (id, status, b) => Z('PATCH', '/orders/' + id, { status, ...b });
  assert.equal((await ord(id, { seen: 49 })).s, 409); assert.equal((await ord(id, { seen: 50, agree: false })).s, 409); assert.equal((await ord(id, { seen: 50, city: '' })).s, 409);
  const two = await Promise.all([ord(id, { seen: 50 }), ord(id, { seen: 50 }, B)]); assert.deepEqual(two.map(x => x.s).sort(), [200, 409]); const win = two.findIndex(x => x.s === 200), WT = [T, B][win], LT = [B, T][win]; let o = two[win].j.id;
  assert.equal((await pub(id)).st, 'held'); assert.equal((await call('POST', '/api/art/order/' + o, null, LT)).s, 409); assert.equal((await call('POST', '/api/art/order/' + o, null, WT)).s, 200); assert.equal((await pub(id)).st, 'free');
  /* отменил и забронировал снова: срок прежний */
  const till0 = (await call('GET', '/api/art/me', null, WT)).j.orders[0].till; o = (await ord(id, { seen: 50 }, WT)).j.id; assert.equal((await call('GET', '/api/art/me', null, WT)).j.orders[0].till, till0);
  /* бронь истекла: картина свободна, сразу перебронировать нельзя, но Александр может принять запоздавшую оплату */
  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout=3000'); db.prepare('UPDATE art_orders SET till=1 WHERE id=?').run(o); assert.equal((await pub(id)).st, 'free'); assert.equal((await ord(id, { seen: 50 }, WT)).s, 409); assert.equal((await adm1(o, 'paid')).s, 200); assert.equal((await pub(id)).st, 'sold'); assert.equal((await ord(id, { seen: 50 }, LT)).s, 409);
  assert.equal((await adm1(o, 'sent', { track: 'RR123' })).s, 200); assert.equal((await call('GET', '/api/art/me', null, WT)).j.orders[0].track, 'RR123'); assert.equal((await adm1(o, 'no')).s, 409); assert.equal((await adm1(o, 'back')).s, 200); assert.equal((await pub(id)).st, 'free'); assert.equal((await Z('DELETE', '/' + id)).s, 409);

  /* за запасы: списывается ровно цена, при возврате приходит обратно один раз */
  x = await pub(id); const seen = G.worth(x.pts); assert.ok(seen >= 50 * 129); r = await ord(id, { by: 'pts', seen }); assert.equal(r.s, 409); assert.ok(r.j.short); assert.equal((await pub(id)).st, 'free');
  await call('POST', '/api/admin/vozm/give', { login: 'anna', w: { energy: 60000 } }, adm); const w0 = (await call('GET', '/api/art/me', null, T)).j.w; assert.equal((await ord(id, { by: 'pts', seen })).s, 409, 'без переплавки не хватает состояния'); assert.equal((await ord(id, { by: 'pts', seen: seen - 1, mix: true })).s, 409);
  r = await ord(id, { by: 'pts', seen, mix: true }); assert.equal(r.s, 200); assert.equal(r.j.orders[0].status, 'paid'); assert.ok(G.worth(w0) - G.worth(r.j.w) >= seen); const w1 = r.j.w; assert.equal((await adm1(r.j.id, 'back')).s, 200); assert.equal((await adm1(r.j.id, 'back')).s, 409); assert.equal(G.worth((await call('GET', '/api/art/me', null, T)).j.w) - G.worth(w1), seen);

  /* карта «Мазок: 13%» уменьшает цену и возвращается при отмене */
  await call('POST', '/api/admin/vozm/give', { login: 'anna', card: 'art-k13' }, adm); let m = (await call('GET', '/api/art/me', null, T)).j; assert.equal(m.cards.length, 1); assert.equal((await ord(id, { seen: 50, card: m.cards[0].id }, B)).s, 409);
  db.prepare("DELETE FROM art_orders WHERE status='late' OR status='back'").run(); r = await ord(id, { seen: 50, card: m.cards[0].id }); assert.equal(r.j.orders[0].usd, 43.5); assert.equal(r.j.cards.length, 0); await adm1(r.j.id, 'no'); m = (await call('GET', '/api/art/me', null, T)).j; assert.equal(m.cards.length, 1);
  r = await ord(id, { seen: 50, card: m.cards[0].id }); await adm1(r.j.id, 'paid'); assert.equal((await call('GET', '/api/vozm/me', null, T)).j.mine[0].status, 'done');

  /* свободный взнос, тираж, цена по запросу */
  const g = (await Z('POST', '', { title: 'Взнос', main: f, w: 30, h: 40, mode: 'gift', min: 20, kind: 'print', qty: 2 })).j.id; await Z('PUT', '/' + g, { status: 'live' }); assert.equal((await ord(g, { sum: 19 })).s, 409); assert.equal((await ord(g, { sum: 33.5 })).j.orders[0].usd, 33.5); assert.equal((await pub(g)).left, 1); assert.equal((await ord(g, { sum: 20 }, B)).s, 200); assert.equal((await pub(g)).st, 'held');
  const q = (await Z('POST', '', { title: 'Запрос', main: f, w: 30, h: 40, mode: 'ask' })).j.id; await Z('PUT', '/' + q, { status: 'live' }); assert.equal((await ord(q, { sum: 500 })).s, 409); await call('POST', '/api/art/ask/' + q); await call('POST', '/api/art/ask/' + q); assert.equal((await Z('GET', '')).j.items.find(x => x.id === q).asks, 1); assert.equal((await Z('DELETE', '/' + q)).s, 200); assert.equal((await fetch(`${base}/api/art/f/${f}`)).status, 200, 'снимок ещё нужен другим картинам');

  /* свой интерьер */
  assert.equal((await Z('POST', '/rooms', { n: 'Дом', file: src, q: [[.1, .1], [.9, .1], [.9, .9], [.1, .9]], s: [0, 10] })).s, 409); r = await Z('POST', '/rooms', { n: 'Дом', file: src, q: [[.1, .1], [.9, .2], [.9, .8], [.1, .9]], s: [200, 100] }); assert.equal(r.s, 200); await Z('PUT', '/' + id, { rooms: [{ id: r.j.id }] }); assert.equal((await call('GET', '/api/art')).j.rooms.length, 1); await Z('DELETE', '/rooms/' + r.j.id); assert.deepEqual((await pub(id)).rooms, []);
  /* удалённый аккаунт: заказ остаётся без человека */
  assert.equal((await call('POST', '/api/me/delete', { password: 'secret1' }, B)).s, 200); const left = db.prepare('SELECT * FROM art_orders WHERE item=? ORDER BY id DESC').get(g); assert.equal(left.uid, 0); assert.equal(left.contact, ''); assert.equal(left.place, ''); assert.equal(left.status, 'off'); db.close();
});
