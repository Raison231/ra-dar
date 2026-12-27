/* node --test server/test/ra-game.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const G = require('../ra-game-core'), CARDS = require('../ra-game-cards');
const seat = (id, ds = '25.03.1991') => ({ id, name: id, hero: 'Герой ' + id, g: 'm', ds, request: 'Хочу понять, куда двигаться дальше' });
const mk = (n = 1, path = 'short') => { const g = G.create({ code: 'T', mode: n > 1 ? 'team' : 'solo', path, host: 'p0', now: 0 }); for (let i = 0; i < n; i++) G.addPlayer(g, seat('p' + i)); G.start(g, 0); return g; };

test('поле: 108 клеток, все виды карточек на месте', () => {
  assert.equal(G.RINGS.reduce((a, b) => a + b), 108);
  const g = mk(), c = {}; g.board.flat().forEach(k => c[k] = (c[k] || 0) + 1);
  for (const k in G.KIND) if (G.KIND[k].w) assert.ok(c[k] >= 2, k + ' ' + c[k]);
  assert.ok(!c.ra); assert.ok(Object.keys(c).every(k => k === 'aw' || c[k] < c.aw));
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
    if (g.phase === 'card') assert.ok(g.card.k === 'ra' ? g.card.game >= 0 && g.card.game < G.GAMES : CARDS.find(c => c.id === g.card.id)); JSON.parse(JSON.stringify(g)); }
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
  const raw = (p, tok, o = {}) => fetch(B + R + p, { ...o, headers: { Authorization: 'Bearer ' + tok } }); assert.equal((await raw('/ear', c.slice(1))).status, 401); assert.equal((await raw('/say', c, { method: 'POST', body: Buffer.from([1]) })).status, 403);
  const stop = new AbortController(), ear = await raw('/ear', b, { signal: stop.signal }), rd = ear.body.getReader(); assert.equal((await rd.read()).value.length, 2);
  assert.equal((await (await raw('/say', a, { method: 'POST', body: Buffer.from([9, 8, 7]) })).json()).to, 0); await call('POST', R + '/poll', { voice: true, need: ['anna'] }, b);
  assert.equal((await (await raw('/say', a, { method: 'POST', body: Buffer.from([9, 8, 7]) })).json()).to, 1); assert.deepEqual([...(await rd.read()).value], [0, 8, 4, ...Buffer.from('anna'), 9, 8, 7]);
  assert.equal((await raw('/say', a, { method: 'POST', body: Buffer.alloc(17e3) })).status, 413); stop.abort();
  /* герой растёт на сервере, запасы лежат в общем кошельке */
  const h1 = (await call('GET', '/api/game/hero?tz=240', null, a)).j, wl = (await call('GET', '/api/wallet', null, a)).j; assert.ok(h1.c.xp > 0); assert.equal(h1.day.run, 1); assert.deepEqual([h1.w.e, h1.w.r, h1.w.s], [wl.energy, wl.resource, wl.state]); assert.ok(wl.log.length > 0);
  assert.equal((await call('POST', '/api/game/hero', { t: 'tree', id: 'eye' }, a)).s, h1.sp ? 200 : 409); assert.equal((await call('GET', '/api/game/hero', null, null)).s, 401);
  const h2 = (await call('POST', '/api/game/hero', { t: 'deeds', list: [{ t: 'answer', ok: true, solo: true, g: 'L1', k: 'aw', w: 1e9, role: 'fin' }, { t: 'lit', solo: true, g: 'L1' }] }, a)).j; assert.ok(h2.c.xp > h1.c.xp && h2.c.xp < h1.c.xp + 300); assert.ok(!h2.c.lit);
  assert.equal((await call('GET', '/api/game/rooms', null, b)).j.mine.length, 1); assert.equal((await call('GET', '/api/game/rooms', null, c)).j.open.length, 0);
});

test('порядковый номер события не путается с числом на кубике', () => {
  const g = G.create({ code: 'Q', mode: 'solo', path: 'short', host: 'a', now: 0 }); G.addPlayer(g, { id: 'a', name: 'А', hero: 'А', g: 'm', ds: '25.03.1991', request: 'Хочу понять, чего я боюсь' }); G.start(g, 0);
  G.act(g, 'a', { t: 'roll', e: '1' }, 1, CARDS); const r = g.ev.find(e => e.t === 'roll'); assert.equal(r.n, g.die); assert.deepEqual(g.ev.map(e => e.q), g.ev.map((_, i) => i + 1)); assert.equal(g.en, g.ev.length);
});

const net = (n = 2) => { const g = G.create({ code: 'N', mode: 'team', path: 'short', host: 'p0', now: 0 }); g.net = g.watch = 1; for (let i = 0; i < n; i++) G.addPlayer(g, seat('p' + i)); G.start(g, 0); return g; };
const run = (g, from, to, still) => { for (let t = from; t <= to; t += 1000) G.tick(g, t, still); };
test('песочные часы: 33 секунды, потом ход переходит дальше, карточку можно дописать', () => {
  const g = net(); run(g, 1000, 30e3); assert.equal(G.active(g).id, 'p0'); assert.equal(g.dls, 33e3); run(g, 31e3, 40e3); assert.equal(G.active(g).id, 'p1'); assert.ok(g.ev.some(e => e.t === 'late'));
  G.act(g, 'p1', { t: 'roll' }, 41e3, CARDS); G.act(g, 'p1', { t: 'dir', d: 1 }, 42e3, CARDS); assert.equal(g.phase, 'card'); assert.equal(g.dls, 66e3 * G.span(g.card)); run(g, 43e3, 43e3 + g.dls + 11e3); const p = g.players[1];
  assert.equal(G.active(g).id, 'p0'); assert.ok(p.late); assert.equal(p.got[0], 0); G.act(g, 'p1', { t: 'extra', k: 'late', c: p.late.id, q: 'Вопрос', text: 'Теперь я знаю ответ' }, 2e5, CARDS); assert.equal(p.late, null); assert.equal(p.ex.length, 1); assert.equal(p.got[0], 0);
});
test('песочные часы не идут в одиночку, когда рядом никого и пока комната закрыта', () => {
  const s = mk(); run(s, 1000, 3e5); assert.ok(!s.dl); const g = net(); run(g, 1000, 3e5, true); assert.ok(!g.dl); assert.equal(G.active(g).id, 'p0');
  const h = net(); run(h, 1000, 5000); G.tick(h, 9e6); assert.equal(G.active(h).id, 'p0'); assert.equal(h.dl, 9e6 + h.dls);
});
test('алгоритм из нескольких вопросов получает больше времени', () => { assert.equal(G.span({ id: 'al3', k: 'al', q: ['а', 'б'] }), 4); assert.equal(G.span({ id: 'aw1', k: 'aw', q: [] }), 1); });
test('звезда достаётся первому, свой ответ на чужую карточку не двигает круг', () => {
  const g = net(); g.starAt = 5000; run(g, 1000, 6000); assert.ok(g.star); const id = g.star.id; G.act(g, 'p1', { t: 'star', id }, 6500, CARDS); assert.throws(() => G.act(g, 'p0', { t: 'star', id }, 6600, CARDS), /поймали/); assert.ok(g.ev.find(e => e.t === 'star').n >= 0);
  G.act(g, 'p1', { t: 'extra', k: 'side', c: 'aw1', q: 'Вопрос', text: 'Мне тоже важно это понять' }, 7000, CARDS); assert.deepEqual(g.players[1].got, [0, 0, 0, 0, 0, 0, 0]); assert.equal(G.summary(g, 'p1').extra.length, 1); assert.throws(() => G.act(g, 'p1', { t: 'extra', k: 'zzz', q: 'а' }, 7000, CARDS));
});
test('зритель входит в идущую игру, только если согласны все на связи', () => {
  const g = net(), u = { ...seat('w'), name: 'Зритель' }; G.ask(g, u, 1000); assert.throws(() => G.ask(g, u, 1000), /уже отправлена/); assert.ok(!JSON.stringify(g).includes('25.03.1991')); G.vote(g, 'p0', 'w', true, ['p0', 'p1']); assert.equal(g.players.length, 2); G.vote(g, 'p1', 'w', true, ['p0', 'p1']); assert.equal(g.players.length, 3); assert.equal(g.players[2].ring, 0);
  G.ask(g, seat('z'), 1000); G.vote(g, 'p1', 'z', false, ['p0', 'p1', 'w']); assert.equal(g.players.length, 3); assert.equal(g.asks.length, 0); assert.throws(() => G.vote(g, 'z', 'z', true, []), /закончилось/);
});
test('старая партия без новых полей живёт дальше', () => { const g = net(); for (const k of ['star', 'starN', 'asks', 'dl', 'dls', 'dlk', 'starAt']) delete g[k]; g.starN = 0; run(g, 1000, 2e5); G.act(g, G.active(g).id, { t: 'roll' }, 2e5, CARDS); assert.ok(G.summary(g, 'p0')); });
test('API: зритель смотрит, но не ходит; старую партию посторонний не видит; стена', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-')), port = 20100 + process.pid % 2000, B = `http://127.0.0.1:${port}`, db = path.join(dir, 't.db'); let srv; t.after(() => srv.kill());
  const up = async () => { srv = spawn(process.execPath, ['--no-warnings', path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: db, ADMIN_PASS: 'x12345' }, stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { await fetch(B + '/api/health'); break; } catch (e) { await new Promise(r => setTimeout(r, 100)); } } }; await up();
  const call = async (m, p, b, tok) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json() }; };
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, a = await reg('anna'), w = await reg('wera'), S = seat('x'), code = (await call('POST', '/api/game/rooms', S, a)).j.code, R = '/api/game/rooms/' + code;
  assert.equal((await call('POST', R + '/poll', {}, w)).s, 403); await call('POST', R + '/start', {}, a); await call('POST', R + '/poll', {}, a); const p = (await call('POST', R + '/poll', {}, w)).j; assert.equal(p.g.phase, 'roll'); assert.ok(p.members.find(m => m.id === 'wera').w);
  assert.equal((await call('POST', R + '/act', { t: 'roll' }, w)).s, 403); assert.equal((await call('POST', R + '/vote', { id: 'wera', yes: true }, w)).s, 403); assert.equal((await call('POST', R + '/ask', S, w)).s, 200); assert.equal((await call('POST', R + '/vote', { id: 'wera', yes: true }, a)).j.g.players.length, 2); assert.equal((await call('GET', '/api/game/rooms', null, w)).j.mine.length, 1); assert.equal((await call('POST', R + '/act', { t: 'extra', k: 'ask', q: 'Что важно?', text: 'Быть здесь' }, w)).s, 200);
  srv.kill(); await new Promise(r => srv.on('exit', r)); const { DatabaseSync } = require('node:sqlite'), d = new DatabaseSync(db); d.exec("UPDATE game_rooms SET state=json_remove(state,'$.watch','$.net')"); d.close(); await up(); const z = await reg('zoya'); assert.equal((await call('POST', R + '/poll', {}, z)).s, 403); assert.equal((await call('POST', R + '/poll', {}, a)).s, 200);
  const image = 'data:image/jpeg;base64,' + 'A'.repeat(400); assert.equal((await call('POST', '/api/game/wall', { image: 'data:text/html;base64,AAAA', text: '' }, a)).s, 400); const id = (await call('POST', '/api/game/wall', { image, text: 'Мой путь' }, a)).j.id; assert.equal((await call('GET', '/api/game/wall/anna')).j[0].text, 'Мой путь');
  await call('DELETE', '/api/game/wall/' + id, null, z); assert.equal((await call('GET', '/api/game/wall/anna')).j.length, 1); await call('DELETE', '/api/game/wall/' + id, null, a); assert.equal((await call('GET', '/api/game/wall/anna')).j.length, 0);
});

/* ---------- рост героя, способности, подсветки ---------- */
const HR = require('../ra-game-hero');
const duo = (reqA, reqB) => { const g = G.create({ code: 'HERO1', mode: 'team', path: 'short', host: 'a', now: 0 }); G.addPlayer(g, { id: 'a', hero: 'Анна', g: 'f', ds: '14.02.1990', request: reqA }); G.addPlayer(g, { id: 'b', hero: 'Борис', g: 'm', ds: '09.07.1985', request: reqB }); G.start(g, 1); return g; };
const toCard = (g, id, now = 5) => { G.act(g, id, { t: 'roll' }, now, CARDS); if (g.phase === 'dir') G.act(g, id, { t: 'dir', d: 1 }, now, CARDS); };
test('роль выбирается по запросу, у каждой три способности из трёх граней', () => {
  assert.equal(HR.roleOf('Хочу зарабатывать больше денег', 1), 'fin'); assert.equal(HR.roleOf('Хочу наладить отношения с мужем', 1), 'rel'); assert.equal(HR.roleOf('Прокачать силу воли', 1), 'lead'); assert.ok(HR.ROLES[HR.roleOf('что-то такое', 4)]);
  for (const r of Object.values(HR.ROLES)) { assert.equal(r.ab.length, 3); assert.equal(new Set(r.ab.map(x => x.f)).size, 3, r.n); assert.equal(r.q.length, 5); }
  assert.equal(HR.ACH.length, 108); assert.equal(new Set(HR.ACH.map(x => x.id)).size, 108);
});
test('передать карточку: отвечает другой, очередь идёт от передавшего', () => {
  const g = duo('Прокачать силу воли и лидерство', 'Хочу больше денег от своего дела'), a = g.players[0], b = g.players[1]; assert.equal(a.role, 'lead'); toCard(g, 'a');
  G.act(g, 'a', { t: 'ab', i: 0, to: 'b' }, 6, CARDS); assert.equal(G.active(g).id, 'b'); assert.throws(() => G.act(g, 'a', { t: 'answer', text: 'я отвечаю за другого' }, 7, CARDS)); G.act(g, 'b', { t: 'answer', text: 'Я беру эту карточку и отвечаю честно' }, 8, CARDS);
  assert.ok(b.got[0] >= 1); assert.equal(a.got[0], 0); assert.equal(G.active(g).id, 'b', 'после передачи ходит следующий за Анной'); assert.throws(() => G.act(g, 'a', { t: 'ab', i: 0, to: 'b' }, 9, CARDS), /Вернётся/);
});
test('вопрос другому приходит в любой момент, ответ возвращается спросившему', () => {
  const g = duo('Прокачать силу воли и лидерство', 'Хочу больше денег от своего дела'); g.players[1].ab = [0, 0, 0]; G.act(g, 'a', { t: 'roll' }, 5, CARDS); g.players[0].ab = [0, 0, 0]; G.act(g, 'a', { t: 'ab', i: 1, to: 'b', q: 'Чего ты избегаешь?' }, 6, CARDS);
  const x = g.players[1].inbox[0]; assert.equal(x.q, 'Чего ты избегаешь?'); G.act(g, 'b', { t: 'extra', k: 'gift', c: x.id, q: x.q, text: 'Избегаю разговора с братом' }, 7, CARDS); assert.equal(g.players[1].inbox.length, 0); assert.ok(g.ev.some(e => e.t === 'told' && e.p === 'a')); assert.throws(() => G.act(g, 'b', { t: 'extra', k: 'gift', c: x.id, q: x.q, text: 'ещё раз отвечаю' }, 8, CARDS));
});
test('подсветка: право возвращается через несколько ответов, решает адресат', () => {
  const g = duo('Хочу понять свои границы', 'Хочу больше денег'), a = g.players[0]; a.la = 0; G.act(g, 'a', { t: 'light', to: 'b', q: 'карточка', a: 'ответ', text: 'Ты сказал это с улыбкой' }, 5, CARDS); assert.ok(G.lamp(g, a) >= 5 && G.lamp(g, a) <= 10); assert.throws(() => G.act(g, 'a', { t: 'light', to: 'b', text: 'и ещё' }, 6, CARDS), /через/);
  const id = g.lights[0].id; assert.throws(() => G.act(g, 'a', { t: 'lit', id, yes: true }, 7, CARDS)); G.act(g, 'b', { t: 'lit', id, yes: true }, 7, CARDS); assert.equal(G.summary(g, 'b').lights[0].by, 'Анна'); assert.equal(G.summary(g, 'b').lights[0].yes, true);
});
test('щит превращает тень в ресурс, своё число выпадает по заказу', () => {
  const g = duo('Боюсь выступать, страх сцены', 'Хочу больше денег'), a = g.players[0]; a.ab = [0, 0, 0]; G.act(g, 'a', { t: 'ab', i: 0 }, 5, CARDS); assert.equal(a.sh, 1); g.phase = 'dir'; g.die = G.shadowOf(a.R); G.act(g, 'a', { t: 'dir', d: 1 }, 6, CARDS); assert.equal(g.card.k, 're'); assert.equal(a.sh, 0);
  const h = duo('Хочу поднять самооценку', 'Хочу больше денег'); h.players[0].ab = [0, 0, 0]; G.act(h, 'a', { t: 'ab', i: 1 }, 5, CARDS); G.act(h, 'a', { t: 'roll' }, 6, CARDS); assert.equal(h.die, h.players[0].R);
});
test('уровни: цена неровная, ворота держат опыт, пока не выполнено условие', () => {
  const P = HR.fresh(0), now = Date.UTC(2027, 0, 5, 9); assert.ok(HR.cost(13) < HR.cost(11)); HR.day(P, now); P.xp = 5e5; HR.xp(P, 1, '', now); assert.equal(P.lv, 6); assert.equal(HR.gate(P).ok, false); P.c.own = 3; HR.xp(P, 1, '', now); assert.equal(P.lv, 12);
});
test('ежедневный вход: один раз в день, серия, пропуск и защита', () => {
  const D = 864e5, t = Date.UTC(2027, 0, 5, 9), P = HR.fresh(t); assert.equal(HR.day(P, t), true); assert.equal(HR.day(P, t + 36e5), false); HR.day(P, t + D); assert.equal(P.day.run, 2); P.ice = 1; HR.day(P, t + 3 * D); assert.equal(P.day.run, 3); assert.equal(P.ice, 0); HR.day(P, t + 5 * D, () => true); assert.equal(P.day.run, 4); HR.day(P, t + 7 * D); assert.equal(P.day.run, 1);
});
test('дерево и траты: без баллов и запасов нельзя', () => {
  const P = HR.fresh(0), now = Date.UTC(2027, 0, 5, 9); assert.throws(() => HR.learn(P, 'eye', now)); P.sp = 3; HR.learn(P, 'eye', now); HR.learn(P, 'eye', now); assert.equal(P.sp, 0); assert.equal(HR.mods(P).ping, 5000); assert.throws(() => HR.buy(P, 'ping', 'x', now), /не хватает/); P.w.e = 100; const p1 = HR.price(P, HR.SHOP[0], 'x').e; HR.buy(P, 'ping', 'x', now); assert.ok(HR.price(P, HR.SHOP[0], 'x').e > p1);
});
