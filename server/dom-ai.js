/* Нейросеть для игроков: запросы к Claude по ключу платформы, учёт стоимости, пределы, заряды, выключатели. Договор: update-2027/neyroset.md.
   Ключ вводит администратор в admin/ai.html. Он лежит отдельным файлом рядом с базой (права 600), в копии базы не входит, наружу не отдаётся никогда, видны только последние 4 знака.
   Пользоваться можно только ключом API. Токены подписки Claude (sk-ant-oat) правила Anthropic для чужих приложений запрещают, поэтому сервер их не принимает. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), geo = require('./dom-geo');
/* $ за миллион токенов = микродоллары за токен. big: цена длинных запросов */
const MODELS = { 'claude-opus-5-6': { name: 'Opus 5.6, самый сильный', i: 4, o: 20 }, 'claude-sonnet-5-6': { name: 'Sonnet 5.6, вдвое дешевле', i: 2, o: 10 }, 'claude-haiku-5-5': { name: 'Haiku 5.5, самый дешёвый', i: .1, o: .5, big: [1e5, .5, 2.5] } };
const OTHER = { 'claude-opus-5-5': { i: 4, o: 20 }, 'claude-opus-5': { i: 5, o: 25 }, 'claude-opus-4-8': { i: 5, o: 25 }, 'claude-sonnet-5-5': { i: 2, o: 10 }, 'claude-sonnet-5': { i: 2, o: 10 } }, TOP = { i: 5, o: 25 };
/* деньги в центах, 0 значит без предела; markup в процентах сверху */
const CONF = { on: true, who: 'users', charge: false, sell: false, model: 'claude-opus-5-6', effort: 'medium', markup: 33, dayAll: 1000, monthAll: 10000, dayOne: 200, maxOut: 32000,
  packs: [{ id: 'small', name: 'Малый', n: 500, price: 500, cur: 'USD' }, { id: 'big', name: 'Большой', n: 1500, price: 1500, cur: 'USD' }] };
const SYSTEM = 'Ты работаешь внутри игры-конструктора «Домокрой»: люди проектируют дома, технику, приборы, предметы, участки и миры и придумывают для них новое. Выполняй только просьбы, которые относятся к игре, проектированию, стройке и управлению этим приложением. Если просят о постороннем (написать сочинение, программу не для игры, переписку и тому подобное), не выполняй: когда просят JSON, верни {"error":"Помогаю только с игрой"}, иначе ответь одной фразой, что помогаешь только с игрой.';
const SCHEMA = `CREATE TABLE IF NOT EXISTS ai_log(id INTEGER PRIMARY KEY, uid INTEGER, at INTEGER, tag TEXT, model TEXT, tin INTEGER, tout INTEGER, cost INTEGER, price INTEGER, charge INTEGER, st TEXT, est INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS ai_log_at ON ai_log(at);
CREATE INDEX IF NOT EXISTS ai_log_u ON ai_log(uid, at);
CREATE TABLE IF NOT EXISTS ai_gift(id INTEGER PRIMARY KEY, uid INTEGER, at INTEGER, n INTEGER, note TEXT, by INTEGER);
CREATE INDEX IF NOT EXISTS ai_gift_u ON ai_gift(uid);
`;
const H4 = 4 * 36e5, dayStart = (n = Date.now()) => { const d = new Date(n + H4); d.setUTCHours(0, 0, 0, 0); return +d - H4; }, monthStart = (n = Date.now()) => { const d = new Date(n + H4); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(1); return +d - H4; };
const costOf = (m, i, o) => { const p = MODELS[m] || OTHER[m] || TOP; return p.big && i > p.big[0] ? i * p.big[1] + o * p.big[2] : i * p.i + o * p.o; };
/* каждая попытка считается по своей модели: после отказа отвечать может другая */
function costUsage(model, u) {
  const L = Array.isArray(u.iterations) && u.iterations.length ? u.iterations : [{ ...u, model }]; let cost = 0, tin = 0, tout = 0;
  for (const x of L) { const i = (x.input_tokens || 0) + 1.25 * (x.cache_creation_input_tokens || 0) + .1 * (x.cache_read_input_tokens || 0), o = x.output_tokens || 0; tin += Math.round(i); tout += o; cost += costOf(x.model || (x.type === 'fallback_message' ? '' : model), i, o); }
  return { cost: Math.ceil(cost), tin, tout };
}
module.exports = function ({ DB, one, all, run, kv, kvSet, U, G, A, json, body, bad, line, guard, ipOf, intOf, userOf }) {
  const FILE = path.join(DB.dir, 'ai-key.json'), DEV = !!process.env.DOM_DEV, API = DEV && process.env.DOM_AI_URL || 'https://api.anthropic.com', D = '/api/dom/admin/ai';
  let key = null, trouble = '', tAt = 0; try { key = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('dom-ai: ключ не прочитан', e.code || 'формат'); }
  const conf = async () => ({ ...CONF, ...(await kv('ai', {})) }), head = k => ({ 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2023-06-01' });
  const fly = new Map(); let seq = 0, tail = Promise.resolve(); const lock = fn => { const r = tail.then(fn); tail = r.catch(() => {}); return r; };
  const spent = async (t, uid) => (await one(`SELECT COALESCE(SUM(cost),0) n FROM ai_log WHERE at>=?${uid ? ' AND uid=?' : ''}`, ...(uid ? [t, uid] : [t]))).n;
  const balance = async uid => (await one('SELECT COALESCE(SUM(n),0) n FROM ai_gift WHERE uid=?', uid)).n - (await one('SELECT COALESCE(SUM(charge),0) n FROM ai_log WHERE uid=?', uid)).n;
  const country = q => { const ip = ipOf(q).replace(/^::ffff:/, ''); return DEV && /^(127\.|::1$)/.test(ip) || geo.ok(ip); };
  /* почему сейчас нельзя; пусто, если можно */
  const why = (q, u, c) => !key ? 'nokey' : !c.on ? 'off' : !country(q) ? 'country' : !u ? 'login' : c.who === 'admins' && u.role !== 'admin' ? 'admins' : trouble && Date.now() - tAt < 6e5 ? 'trouble' : '';
  const TEXT = { nokey: 'Нейросеть платформы ещё не подключена. Можно играть со своим ключом.', off: 'Нейросеть платформы сейчас выключена. Можно играть со своим ключом.', country: 'В вашей стране Claude недоступен. Всё остальное в игре работает.', login: 'Войдите в аккаунт, чтобы пользоваться нейросетью игры', admins: 'Нейросеть платформы пока открыта только администраторам', trouble: 'Нейросеть платформы сейчас не отвечает. Попробуйте позже или подключите свой ключ.' };

  G('GET', '/ai', async (q, s) => { const c = await conf(), u = await userOf(q), w = why(q, u, c), o = { ready: !w, why: w, text: TEXT[w] || '', model: 'Claude', charge: c.charge, sell: c.sell };
    if (u) { o.used = c.dayOne && u.role !== 'admin' ? Math.min(100, Math.round(await spent(dayStart(), u.id) / c.dayOne / 100)) : null; if (c.charge || c.sell) o.balance = await balance(u.id); } if (c.sell) o.packs = c.packs; json(s, 200, o); });

  U('POST', '/ai/ask', async (q, s, u) => {
    const c = await conf(), w = why(q, u, c); if (w) throw bad(403, TEXT[w], { code: 'off', why: w }); guard(u.id, 'ai', u.role === 'admin' ? 600 : 60, 36e5, 'Слишком много просьб подряд. Подождите немного.');
    const b = await body(q, 2e6), prompt = typeof b.prompt === 'string' ? b.prompt : '', tag = line(b.tag, 24).replace(/[^\w:-]/g, '') || 'other'; if (!prompt.trim()) throw bad(400, 'Пустая просьба'); if (prompt.length > 4e5) throw bad(413, 'Просьба слишком длинная');
    const im = (Array.isArray(b.images) ? b.images : []).slice(0, 8).map(x => { if (!['image/jpeg', 'image/png', 'image/webp'].includes(x?.type) || typeof x.data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(x.data)) throw bad(400, 'Картинка не подошла, нужна JPEG, PNG или WebP'); return { type: 'image', source: { type: 'base64', media_type: x.type, data: x.data } }; });
    const estIn = Math.ceil(prompt.length / 2) + 500 + im.length * 5000, adm = u.role === 'admin'; let maxOut = 0, id = 0;
    /* место под самый дорогой исход занимаем заранее: одновременные запросы не пройдут мимо предела */
    await lock(async () => {
      const d = dayStart(), caps = [[c.dayAll, await spent(d), 0, 'На сегодня запас нейросети на всех закончился. Завтра она вернётся, свой ключ работает и сейчас.'], [c.monthAll, await spent(monthStart()), 0, 'Запас нейросети на этот месяц закончился. Свой ключ работает и сейчас.'], ...(adm ? [] : [[c.dayOne, await spent(d, u.id), u.id, 'На сегодня ваш запас нейросети закончился. Завтра он вернётся, свой ключ работает и сейчас.']])];
      if (c.charge && !adm && await balance(u.id) < 1) throw bad(402, 'Заряды нейросети закончились', { code: 'charges' });
      if ([...fly.values()].filter(x => x.uid === u.id).length > 1 || fly.size > 11) throw bad(429, 'Нейросеть занята, попробуйте через минуту', { code: 'rate_limited' });
      maxOut = c.maxOut; const p = MODELS[c.model], out = p.big && estIn > p.big[0] ? p.big[2] : p.o, pin = costOf(c.model, estIn, 0);
      for (const [cap, was, who, msg] of caps) { if (!cap) continue; let left = cap * 1e4 - was - pin; for (const x of fly.values()) if (!who || x.uid === who) left -= x.worst; maxOut = Math.min(maxOut, Math.floor(left / out)); if (maxOut < 2000) throw bad(429, msg, { code: 'limit' }); }
      fly.set(id = ++seq, { uid: u.id, worst: pin + maxOut * out });
    });
    const ac = new AbortController(), t0 = Date.now(); let gone = false, out = '', stop = '', usage = null, model = c.model, started = false, fail = null, beat = null; const onClose = () => { if (!s.writableEnded) { gone = true; ac.abort(); } }; s.on('close', onClose);
    const send = o => { if (!gone) s.write('data: ' + JSON.stringify(o) + '\n\n'); };
    try {
      const k = key?.key; if (!k) throw bad(503, TEXT.nokey, { code: 'off' });
      s.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff' }); s.write(': ok\n\n'); beat = setInterval(() => { if (!gone) s.write(': \n\n'); }, 10000);
      const fb = !/haiku/.test(c.model), r = await fetch(API + '/v1/messages', { method: 'POST', signal: ac.signal, headers: { ...head(k), ...(fb ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) }, body: JSON.stringify({ model: c.model, max_tokens: maxOut, stream: true, system: SYSTEM, output_config: { effort: c.effort }, ...(fb ? { fallbacks: 'default' } : {}), messages: [{ role: 'user', content: [...im, { type: 'text', text: prompt }] }] }) });
      if (!r.ok) { const e = (await r.json().catch(() => null))?.error || {}, money = /credit balance|billing/i.test(e.message || ''); fail = r.status; console.error('dom-ai: ответ', r.status, e.type || ''); if (r.status === 401 || r.status === 403 || money) tAt = Date.now(), trouble = money ? 'На счёте API закончились деньги' : r.status === 401 ? 'Ключ больше не действует' : 'Anthropic не пускает этот ключ'; throw r.status === 429 || r.status === 529 ? bad(429, 'Нейросеть занята, попробуйте через минуту', { code: 'rate_limited' }) : trouble ? bad(503, TEXT.trouble, { code: 'off' }) : bad(502, 'Нейросеть не приняла просьбу. Попробуйте сказать иначе.', { code: 'api' }); }
      started = true; const dec = new TextDecoder(); let buf = '';
      for await (const ch of r.body) { buf += dec.decode(ch, { stream: true }); const l = buf.split('\n'); buf = l.pop();
        for (const x of l) { if (!x.startsWith('data:')) continue; const e = JSON.parse(x.slice(5)); if (e.type === 'error') throw e.error?.type === 'overloaded_error' ? bad(429, 'Нейросеть занята, попробуйте через минуту', { code: 'rate_limited' }) : bad(502, 'Нейросеть прервала ответ, попробуйте ещё раз', { code: 'api' });
          if (e.type === 'message_start') { model = e.message.model || model; usage = { ...e.message.usage }; } if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') { out += e.delta.text; send({ t: e.delta.text }); } if (e.type === 'message_delta') { stop = e.delta.stop_reason || stop; usage = { ...usage, ...e.usage, done: 1 }; } } }
      if (stop === 'refusal') throw bad(422, 'Нейросеть отказалась выполнять такую просьбу', { code: 'refused' }); if (stop === 'max_tokens') throw bad(422, 'Ответ получился слишком длинным, упростите просьбу', { code: 'invalid_json' }); if (!usage?.done) throw bad(502, 'Ответ оборвался, попробуйте ещё раз', { code: 'api' });
    } catch (e) { fail = fail || e.x?.code || 'net'; if (!gone) { if (!e.http) console.error('dom-ai:', e.name, e.cause?.code || e.message); const m = e.http ? { error: e.message, ...e.x } : { error: 'Нет связи с нейросетью, попробуйте ещё раз', code: 'network' }; if (s.headersSent) send(m); else json(s, e.http || 502, m); } }
    finally {
      clearInterval(beat); s.off('close', onClose);
      /* оборванный ответ: точных чисел нет, считаем по времени и тексту с запасом, но не больше разрешённого */
      let n = { cost: 0, tin: 0, tout: 0 }, est = 0, charge = 0, price = 0;
      if (started || (gone && !fail)) { if (usage?.done) n = costUsage(model, usage); else { est = 1; const i = usage?.input_tokens || estIn, o = Math.min(maxOut, Math.max(out.length / 2, (Date.now() - t0) / 1000 * 80)) | 0; n = { tin: i, tout: o, cost: Math.ceil(costOf(model, i, o)) }; } price = Math.ceil(n.cost * (100 + c.markup) / 100); if (c.charge && !adm) charge = Math.ceil(price / 1e4); }
      await lock(async () => { try { await run('INSERT INTO ai_log(uid,at,tag,model,tin,tout,cost,price,charge,st,est) VALUES(?,?,?,?,?,?,?,?,?,?,?)', u.id, t0, tag, model, n.tin, n.tout, n.cost, price, charge, gone ? 'stop' : fail ? String(fail) : 'ok', est); } catch (e) { console.error('dom-ai: учёт не записан', e.message); } finally { fly.delete(id); } });
      if (!fail && !gone) trouble = '';
      if (!gone && !s.writableEnded) { if (!fail) send({ done: 1, charge }); s.end(); }
    }
  });

  U('POST', '/ai/want', async (q, s, u) => { guard(u.id, 'aiwant', 5, 36e5); const c = await conf(), b = await body(q), p = c.sell && c.packs.find(x => x.id === b.pack); if (!p) throw bad(404, 'Такого пакета нет'); const contact = line(b.contact, 120); if (contact.length < 3) throw bad(400, 'Оставьте контакт, чтобы мы ответили');
    await run('INSERT INTO leads(at,wid,author,item,title,name,contact,text,price,page) VALUES(?,?,?,?,?,?,?,?,?,?)', Date.now(), null, null, 'ai:' + p.id, `Пакет нейросети «${p.name}», ${p.n} зарядов`, '@' + u.login, contact, `Цена ${p.price / 100} ${p.cur}. Начислить: админка, Нейросеть.`, null, 'neyroset'); json(s, 200, { ok: true }); });

  const keyView = () => key ? { set: true, end: key.key.slice(-4), at: key.at, by: key.by, trouble } : { set: false };
  A('GET', D, async (q, s) => { const now = Date.now(), d = dayStart(), m = monthStart(), S = async t => one("SELECT COUNT(*) n, COALESCE(SUM(cost),0) cost, COALESCE(SUM(price),0) price FROM ai_log WHERE at>=? AND st<>'off'", t), L = await all('SELECT at,cost,price FROM ai_log WHERE at>=?', d - 13 * 864e5), days = Array.from({ length: 14 }, (_, i) => ({ at: d - (13 - i) * 864e5, n: 0, cost: 0, price: 0 })); for (const x of L) { const k = days[Math.floor((x.at - days[0].at) / 864e5)]; if (k) { k.n++; k.cost += x.cost; k.price += x.price; } }
    json(s, 200, { key: keyView(), conf: await conf(), models: Object.entries(MODELS).map(([id, x]) => ({ id, name: x.name, i: x.i, o: x.o })), busy: fly.size, today: await S(d), month: await S(m), total: await S(0), days,
      tags: await all('SELECT tag k, COUNT(*) n, SUM(cost) cost FROM ai_log WHERE at>=? GROUP BY tag ORDER BY 3 DESC LIMIT 20', m), people: await all('SELECT l.uid, u.login, u.name, COUNT(*) n, SUM(l.cost) cost, SUM(l.price) price FROM ai_log l LEFT JOIN users u ON u.id=l.uid WHERE l.at>=? GROUP BY l.uid, u.login, u.name ORDER BY 5 DESC LIMIT 50', m),
      last: await all('SELECT l.at,l.tag,l.model,l.tin,l.tout,l.cost,l.price,l.charge,l.st,l.est,u.login FROM ai_log l LEFT JOIN users u ON u.id=l.uid ORDER BY l.id DESC LIMIT 30'), now }); });
  A('PUT', D, async (q, s) => { const b = await body(q), c = await conf(); for (const k of ['on', 'charge', 'sell']) if (typeof b[k] === 'boolean') c[k] = b[k]; if (['users', 'admins'].includes(b.who)) c.who = b.who; if (Object.hasOwn(MODELS, b.model)) c.model = b.model; if (['low', 'medium', 'high'].includes(b.effort)) c.effort = b.effort;
    for (const [k, hi] of [['markup', 1000], ['dayAll', 1e7], ['monthAll', 1e8], ['dayOne', 1e7]]) if (b[k] != null) c[k] = intOf(b[k], 0, hi, c[k]); if (b.maxOut != null) c.maxOut = intOf(b.maxOut, 4000, 64000, c.maxOut);
    if (Array.isArray(b.packs)) { const P = b.packs.slice(0, 6).map((p, i) => ({ id: 'p' + (i + 1), name: line(p.name, 40), n: intOf(p.n, 0, 1e7), price: intOf(p.price, 0, 1e8), cur: ['USD', 'GEL', 'RUB', 'BYN'].includes(p.cur) ? p.cur : 'USD' })); if (P.some(p => !p.name || !p.n || !p.price)) throw bad(400, 'У пакета нужны название, число зарядов и цена'); c.packs = P; } await kvSet('ai', c); json(s, 200, c); });
  A('PUT', D + '/key', async (q, s, a) => { guard(a.id, 'aikey', 10, 36e5); const b = await body(q), k = typeof b.key === 'string' ? b.key.trim() : '';
    if (/^sk-ant-oat/.test(k)) throw bad(400, 'Это токен подписки Claude. Для чужих приложений он запрещён, нужен ключ API из консоли Claude.'); if (/^sk-ant-admin/.test(k)) throw bad(400, 'Это административный ключ. Нужен обычный ключ API.'); if (!/^sk-ant-[\w-]{20,300}$/.test(k)) throw bad(400, 'Не похоже на ключ API. Он начинается с sk-ant-api');
    /* проверка бесплатная: спрашиваем список моделей, нейросеть не запускаем */
    let r; try { r = await fetch(API + '/v1/models?limit=1', { headers: head(k), signal: AbortSignal.timeout(15000) }); } catch { throw bad(502, 'Сервер не смог связаться с Claude. Ключ не сохранён, попробуйте ещё раз.'); } if (r.status === 401) throw bad(400, 'Claude не принял этот ключ. Проверьте, что скопировали его целиком.'); if (r.status === 403) throw bad(400, 'Claude не разрешает этому ключу работать с нашего сервера. Ключ не сохранён.'); if (!r.ok) throw bad(502, `Claude ответил ошибкой ${r.status}. Ключ не сохранён.`);
    const v = { key: k, at: Date.now(), by: a.login }, t = FILE + '.new'; fs.writeFileSync(t, JSON.stringify(v), { mode: 0o600 }); fs.chmodSync(t, 0o600); fs.renameSync(t, FILE); key = v; trouble = ''; json(s, 200, keyView()); });
  A('DELETE', D + '/key', async (q, s) => { fs.rmSync(FILE, { force: true }); key = null; trouble = ''; json(s, 200, keyView()); });
  A('POST', D + '/retry', async (q, s) => { trouble = ''; json(s, 200, keyView()); });
  A('POST', D + '/gift', async (q, s, a) => { const b = await body(q), u = await one('SELECT id,login FROM users WHERE login=?', line(b.login, 60).toLowerCase().replace(/^@/, '')), n = intOf(b.n, -1e7, 1e7); if (!u) throw bad(404, 'Человека с таким логином нет'); if (!n) throw bad(400, 'Укажите, сколько зарядов начислить'); await run('INSERT INTO ai_gift(uid,at,n,note,by) VALUES(?,?,?,?,?)', u.id, Date.now(), n, line(b.note, 120), a.id); json(s, 200, { login: u.login, balance: await balance(u.id) }); });
};
Object.assign(module.exports, { SCHEMA, costUsage, MODELS });
