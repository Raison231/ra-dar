/* node --test server/test/ra-game.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const G = require('../ra-game-core'), CARDS = require('../ra-game-cards');
const seat = (id, ds = '25.03.1991') => ({ id, name: id, hero: 'Герой ' + id, g: 'm', ds, request: 'Хочу понять, куда двигаться дальше' });
const mk = (n = 1, path = 'short') => { const g = G.create({ code: 'T', mode: n > 1 ? 'team' : 'solo', path, host: 'p0', now: 0 }); for (let i = 0; i < n; i++) G.addPlayer(g, seat('p' + i)); G.start(g, 0); return g; };

test('поле: 108 клеток, все виды карточек на месте', () => {
  assert.equal(G.RINGS.reduce((a, b) => a + b), 108);
  const g = mk(), c = {}; g.board.flat().forEach(k => c[k] = (c[k] || 0) + 1);
  for (const k in G.KIND) assert.ok(c[k] >= 2, k + ' ' + c[k]);
  assert.ok(Object.keys(c).every(k => k === 'aw' || c[k] < c.aw));
});
test('колоды: id не повторяются, для каждого круга хватает карточек', () => {
  assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length);
  assert.ok(CARDS.every(c => c.t && G.KIND[c.k] && c.r >= 1 && c.r <= 7)); assert.ok(CARDS.filter(c => c.k === 'aw' && c.r === 7).length >= 3);
});
test('код по дате совпадает с системой РаДар', () => { assert.deepEqual(G.code('25.03.1991'), { L: 7, R: 3 }); assert.equal(G.code('31.02.1990'), null); assert.equal(G.code('01.01.2999'), null); });
test('кубик равномерный: 13 граней', () => {
  const g = { n: 0 }, c = Array(13).fill(0), N = 26000; for (let i = 0; i < N; i++) c[Math.floor(G.rnd(g, 'жест') * 13)]++;
  const e = N / 13, chi = c.reduce((s, x) => s + (x - e) ** 2 / e, 0); assert.ok(chi < 40, 'chi2=' + chi);
});
test('ответ по сути: фразы проходят, отписки нет', () => {
  for (const s of ['Я буду вести дневник', 'Поговорить с мамой', 'боюсь остаться один', 'Не знаю, зачем я держусь за эту работу, но страшно уйти', 'Ничего не делать целый день и просто гулять']) assert.ok(G.weigh(s).ok, s);
  for (const s of ['', '-', '—', 'не знаю', 'Не понял', 'хз', 'ничего не пришло мне в голову', 'фывафыва олдж', 'ааааааааа ааааа', 'да', 'ывпрл кгншщ', 'не знаю что ответить']) assert.ok(!G.weigh(s).ok, s);
  assert.ok(!G.weigh('Я буду вести дневник', ['я буду вести дневник']).ok);
});
test('партия на шестерых доходит до конца, пропуск не засчитывается', () => {
  const g = mk(6); let now = 0, i = 0;
  while (g.phase !== 'done' && i++ < 9000) { now += 9000; G.tick(g, now); const p = G.active(g);
    if (g.phase === 'roll') { if (G.canUp(g, p)) G.act(g, p.id, { t: 'up' }, now, CARDS); else if (g.ping && i % 3 === 0 && p.ring < 6) G.act(g, p.id, { t: 'ping', id: g.ping.id }, now, CARDS); else G.act(g, p.id, { t: 'roll', e: i }, now, CARDS); }
    else if (g.phase === 'dir') G.act(g, p.id, { t: 'dir', d: i % 2 ? 1 : -1 }, now, CARDS);
    else { const b = p.got.slice(); if (i % 5 === 0) { G.act(g, p.id, { t: 'skip' }, now, CARDS); assert.deepEqual(p.got, b); } else G.act(g, p.id, { t: 'answer', text: `Завтра я сделаю шаг ${'абвгдежзик'[i % 10]}о номер ${i} и скажу о нём другу ${'мнопрстуфх'[(i / 10 | 0) % 10]}а` + i }, now, CARDS); }
    if (g.phase === 'card') assert.ok(CARDS.find(c => c.id === g.card.id)); JSON.parse(JSON.stringify(g)); }
  assert.equal(g.phase, 'done'); for (const p of g.players) { assert.ok(p.done); G.NEED.short.forEach((n, r) => assert.ok(p.got[r] >= n)); const s = G.summary(g, p.id); assert.ok(s.plan.length && s.answers >= 25); }
});
test('ходить не в свой ход и прыгать на закрытый круг нельзя', () => { const g = mk(2); assert.throws(() => G.act(g, 'p1', { t: 'roll' }, 1, CARDS), /другой игрок/); assert.throws(() => G.act(g, 'p0', { t: 'up' }, 1, CARDS), /закрыт/); });
test('полный путь: 62, 43, 37, 29, 19, 9 и 3', () => assert.deepEqual(G.NEED.full, [62, 43, 37, 29, 19, 9, 3]));

test('API: комната, вход, ход, приватность', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-')), port = 18000 + process.pid % 2000, B = `http://127.0.0.1:${port}`;
  const srv = spawn(process.execPath, ['--no-warnings', path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: path.join(dir, 't.db'), ADMIN_PASS: 'x12345' }, stdio: 'ignore' }); t.after(() => { srv.kill(); });
  for (let i = 0; i < 50; i++) { try { await fetch(B + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  const call = async (m, p, b, tok) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token;
  const a = await reg('anna'), b = await reg('boris'), c = await reg('carl'), S = seat('x');
  assert.equal((await call('POST', '/api/game/rooms', S)).s, 401);
  assert.equal((await call('POST', '/api/game/rooms', { ...S, ds: '99.99.9999' }, a)).s, 409);
  const code = (await call('POST', '/api/game/rooms', S, a)).j.code, R = '/api/game/rooms/' + code; assert.match(code, /^[A-Z0-9]{5}$/);
  assert.equal((await call('POST', R + '/join', { ...S, hero: 'Боря' }, b)).s, 200);
  assert.equal((await call('POST', R + '/poll', {}, c)).s, 403);
  assert.equal((await call('POST', R + '/start', {}, b)).s, 403); assert.equal((await call('POST', R + '/start', {}, a)).s, 200);
  const st = (await call('POST', R + '/poll', {}, b)).j; assert.equal(st.g.phase, 'roll'); assert.ok(!JSON.stringify(st).includes('25.03.1991'));
  assert.equal((await call('POST', R + '/act', { t: 'roll' }, b)).s, 409);
  assert.equal((await call('POST', R + '/act', { t: 'roll', e: 400 }, a)).j.g.phase, 'dir'); assert.equal((await call('POST', R + '/act', { t: 'dir', d: 1 }, a)).j.g.phase, 'card');
  await call('POST', R + '/msg', { text: 'привет' }, a); const p2 = (await call('POST', R + '/poll', { v: 0 }, b)).j; assert.equal(p2.msgs[0].text, 'привет'); assert.ok(p2.g.card.id);
  await call('POST', R + '/signal', { to: 'boris', data: { ice: 1 } }, a); assert.equal((await call('POST', R + '/poll', { v: p2.v }, b)).j.signals.length, 1);
  /* голос через сервер: пакет получает только тот, кто его попросил, чужой в комнату не попадает */
  const raw = (p, tok, o = {}) => fetch(B + R + p, { ...o, headers: { Authorization: 'Bearer ' + tok } }); assert.equal((await raw('/ear', c)).status, 403); assert.equal((await raw('/say', c, { method: 'POST', body: Buffer.from([1]) })).status, 403);
  const stop = new AbortController(), ear = await raw('/ear', b, { signal: stop.signal }), rd = ear.body.getReader(); assert.equal((await rd.read()).value.length, 2);
  assert.equal((await (await raw('/say', a, { method: 'POST', body: Buffer.from([9, 8, 7]) })).json()).to, 0); await call('POST', R + '/poll', { voice: true, need: ['anna'] }, b);
  assert.equal((await (await raw('/say', a, { method: 'POST', body: Buffer.from([9, 8, 7]) })).json()).to, 1); assert.deepEqual([...(await rd.read()).value], [0, 8, 4, ...Buffer.from('anna'), 9, 8, 7]);
  assert.equal((await raw('/say', a, { method: 'POST', body: Buffer.alloc(17e3) })).status, 413); stop.abort();
  assert.equal((await call('GET', '/api/game/rooms', null, b)).j.mine.length, 1); assert.equal((await call('GET', '/api/game/rooms', null, c)).j.open.length, 0);
});

test('порядковый номер события не путается с числом на кубике', () => {
  const g = G.create({ code: 'Q', mode: 'solo', path: 'short', host: 'a', now: 0 }); G.addPlayer(g, { id: 'a', name: 'А', hero: 'А', g: 'm', ds: '25.03.1991', request: 'Хочу понять, чего я боюсь' }); G.start(g, 0);
  G.act(g, 'a', { t: 'roll', e: '1' }, 1, CARDS); const r = g.ev.find(e => e.t === 'roll'); assert.equal(r.n, g.die); assert.deepEqual(g.ev.map(e => e.q), g.ev.map((_, i) => i + 1)); assert.equal(g.en, g.ev.length);
});
