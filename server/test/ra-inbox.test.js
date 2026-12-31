/* node --test server/test/ra-inbox.test.js · Telegram здесь ненастоящий: локальный сервер вместо api.telegram.org */
'use strict';
const test = require('node:test'), assert = require('node:assert'), http = require('node:http'), { spawn } = require('node:child_process'), { DatabaseSync } = require('node:sqlite'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const V = require('../ra-vozm-cards'), C = require('../ra-claim');

test('у каждой карты с заявкой есть свои поля, у каждого продукта тоже', () => {
  for (const c of V.CARDS) if (c.kind === 'ra') { assert.ok(C.KEYS.includes(c.id), c.id); const f = C.fields(c.id); assert.ok(f.length, c.id); assert.equal(new Set(f.map(x => x.k)).size, f.length, c.id); }
  for (const k of C.KEYS) assert.ok(V.byId[k], k); for (const p in V.PRODUCTS) assert.ok(C.fields('course-s7', p).some(f => f.r), p);
  assert.equal(C.clean('meet-golos', null, { q: ' ' }).err.k, 'q'); assert.equal(C.clean('meet-golos', null, { q: 'Как?', ds: '31.02.1990' }).err.k, 'ds'); assert.deepEqual(C.clean('meet-golos', null, { q: 'Как?', evil: 1 }), { a: { q: 'Как?' }, err: null });
  const t = C.text({ card: 'meet-golos', name: 'Голосовое лично тебе', code: 'РА-1-1', ans: { q: 'Как мне быть?' }, who: 'Анна', login: 'anna', contact: '@anna' }); for (const x of ['Это Анна', 'Мой вопрос: Как мне быть?', '@anna', 'РА-1-1']) assert.ok(t.includes(x), x);
});

test('заявка доходит в кабинет, на аккаунт и в Telegram', async t => {
  const sent = []; let upd = [], fail = 0; const bot = http.createServer((q, s) => { let b = ''; q.on('data', c => b += c); q.on('end', () => { const m = q.url.split('/').pop(), d = JSON.parse(b || '{}'), ok = r => s.end(JSON.stringify({ ok: true, result: r }));
    if (!q.url.startsWith('/bot12345:')) { s.statusCode = 401; return s.end(JSON.stringify({ ok: false, error_code: 401, description: 'Unauthorized' })); } if (m === 'getMe') return ok({ username: 'radar_test_bot' });
    if (m === 'getUpdates') { const L = upd.filter(x => x.update_id >= (d.offset || 0)); return setTimeout(() => ok(L), 50); } if (m === 'sendMessage') { if (fail) { fail--; s.statusCode = 500; return s.end(JSON.stringify({ ok: false, error_code: 500, description: 'boom' })); } sent.push(d); return ok({}); } ok({}); }); }); await new Promise(r => bot.listen(0, '127.0.0.1', r)); t.after(() => { bot.closeAllConnections(); bot.close(); });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ib-')), port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`, file = path.join(dir, 't.db');
  const srv = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: port, DB: file, ADMIN_PASS: 'test-pass', TG_API: `http://127.0.0.1:${bot.address().port}` }, stdio: 'ignore' }); t.after(() => srv.kill());
  const call = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; }, until = async f => { for (let i = 0; i < 80; i++) { const x = await f(); if (x) return x; await new Promise(r => setTimeout(r, 50)); } assert.fail('не дождались'); };
  await until(() => fetch(base + '/api/health').then(() => 1, () => 0));
  const reg = async l => (await call('POST', '/api/auth/register', { login: l, password: 'secret1', name: l })).j.token, T = await reg('anna'), S = await reg('sasha'), adm = (await call('POST', '/api/admin/login', { login: 'ra', password: 'test-pass' })).j.token, box = async () => (await call('GET', '/api/admin/inbox', null, adm)).j;
  assert.equal((await call('GET', '/api/admin/inbox', null, T)).s, 401); assert.equal((await call('PUT', '/api/admin/inbox/bot', { token: 'x' }, adm)).s, 409); assert.equal((await call('PUT', '/api/admin/inbox/bot', { token: '99999:' + 'a'.repeat(35) }, adm)).s, 409);
  let r = await call('PUT', '/api/admin/inbox/bot', { token: '12345:' + 'a'.repeat(35) }, adm); assert.equal(r.j.bot, 'radar_test_bot'); assert.ok(!JSON.stringify(await box()).includes('aaaaaaa'));
  /* чужой «Старт» без ссылки получателем не станет */
  upd = [{ update_id: 1, message: { text: '/start abcdef', chat: { id: 666, type: 'private' }, from: { first_name: 'Чужой' } } }]; const url = (await call('POST', '/api/admin/inbox/link', {}, adm)).j.url, code = url.split('start=')[1];
  upd.push({ update_id: 2, message: { text: '/start ' + code, chat: { id: 77, type: 'private' }, from: { first_name: 'Александр', username: 'iphonra' } } }); const c = await until(async () => { const x = (await box()).cfg.chats; return x.length && x; }); assert.deepEqual(c, [{ id: '77', name: 'Александр (@iphonra)' }]);
  await until(() => sent.some(m => m.text.startsWith('Готово'))); // приветствие бота уходит уже после записи получателя
  assert.equal((await call('PUT', '/api/admin/inbox/accs', { login: '@sasha' }, adm)).j.accs[0].login, 'sasha'); sent.length = 0;

  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout=3000'); await call('GET', '/api/vozm/me', null, T); db.prepare("UPDATE wallet SET energy=9000, resource=9000, state=9000 WHERE uid=(SELECT id FROM users WHERE login='anna')").run();
  const id = (await call('POST', '/api/vozm/open', { id: 'meet-golos' }, T)).j.id, ask = x => call('POST', '/api/vozm/mine/' + id, { t: 'ask', contact: '@anna_tg', ...x }, T);
  r = await ask({ ans: {} }); assert.equal(r.s, 409); assert.equal(r.j.short, 'q'); r = await ask({ ans: { q: 'Как начать?' } }); assert.equal(r.s, 200); assert.equal(r.j.mine[0].ans.q, 'Как начать?');
  await until(() => sent.length === 1); assert.equal(sent[0].chat_id, '77'); for (const x of ['Голосовое лично тебе', 'Как начать?', '@anna_tg', '@anna на РаДаре']) assert.ok(sent[0].text.includes(x), x); assert.equal(sent[0].reply_markup.inline_keyboard[0][0].url, 'https://t.me/anna_tg');
  let b = await box(); assert.equal(b.list.length, 1); assert.equal(b.fresh, 1); assert.ok(b.list[0].text.includes('Как начать?')); assert.ok((await call('GET', '/api/me/notes', null, S)).j.items.some(n => n.kind === 'inbox' && n.link.endsWith('#inbox-' + b.list[0].id)));
  /* дополнил: запись одна, сообщение новое; ответ Александра закрывает её */
  await ask({ ans: { q: 'Как начать дело?' } }); await until(() => sent.length === 2); assert.ok(sent[1].text.startsWith('Заявка дополнена')); assert.equal((await box()).list.length, 1); await call('PATCH', '/api/admin/vozm/claims/' + id, { status: 'yes' }, adm); assert.equal((await box()).list[0].status, 'done'); assert.equal((await ask({ ans: { q: 'Ещё' } })).s, 409);

  /* кнопка «Написать»: своё уже пришло, пустое от гостя не копим, одинаковое не повторяем */
  const say = (x, tok) => call('POST', '/api/inbox/say', { via: 'tg', page: '/consult', tok, ...x }).then(r => r.j); assert.ok((await say({ text: 'Здравствуйте! Заказ РА-З-0001, как оплатить?' }, T)).own); assert.ok((await say({ text: 'Здравствуйте, Александр! Хочу узнать о картинах.' })).skip);
  const m = { text: 'Здравствуйте, Александр! Меня зовут Пётр. Хочу записаться: разбор пары.' }; await say(m); assert.ok((await say(m)).dup); b = await box(); assert.equal(b.list.length, 2); assert.equal(b.list[0].name, 'Пётр'); await until(() => sent.length === 3); await say({ text: 'Картина РА-К-0003, пришлите видео, пожалуйста' }, T); assert.equal((await box()).list.length, 3); await until(() => sent.length === 4);
  /* сбой Telegram: сообщение ждёт в очереди, заказ не страдает */
  fail = 1; r = await call('POST', '/api/buys', { product: 'consult', contact: '+375 29 111-22-33', note: 'Оплатил вчера' }, T); assert.equal(r.s, 200); await until(async () => (await box()).cfg.err); assert.equal((await box()).cfg.wait, 1); r = await call('POST', '/api/shop/order', { item: 'box-2', contact: '@anna_tg', agree: true }, T); assert.equal(r.s, 200); await until(() => sent.length === 5); assert.ok((await box()).list.some(x => x.kind === 'shop'));
  /* удалённый аккаунт больше не получает заявки, даже если его номер занял новый человек */
  await call('POST', '/api/me/delete', { password: 'secret1' }, S); const N = await reg('novyi'); await say({ text: 'Здравствуйте, Александр! Хочу обсудить личный разбор' }, T); assert.ok(!(await call('GET', '/api/me/notes', null, N)).j.items.some(n => n.kind === 'inbox')); assert.equal((await box()).cfg.accs.length, 0);
  r = await call('PUT', '/api/admin/inbox/bot', { token: '' }, adm); assert.equal(r.j.on, false); assert.equal(r.j.chats.length, 0);
});
