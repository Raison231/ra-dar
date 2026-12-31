/* РаДар · «Заявки»: всё, с чем люди обращаются к Александру, в одном месте. Кто бы ни прислал заявку (карта, заказ, картина, покупка, форма, кнопка «Написать»),
   она ложится в кабинет Ра, приходит уведомлением на выбранные аккаунты сайта и личным сообщением от бота в Telegram.
   Для модулей: IB.send({kind, ref, u, name, contact, title, text, tab, quiet}) · ref один и тот же → запись обновится, а не задвоится · IB.close(ref, status) заявка решена
   POST /api/inbox/say {text, via, page, tok}   человек открыл чат с Александром с готовым текстом: копия текста сюда
   GET  /api/admin/inbox · PATCH /api/admin/inbox/:id {status}
   PUT  /api/admin/inbox/bot {token}   подключить бота, пустой token отключает
   POST /api/admin/inbox/link          одноразовая ссылка: кто откроет её в Telegram и нажмёт «Старт», тот получает заявки
   DELETE /api/admin/inbox/chats/:id · POST /api/admin/inbox/test · PUT /api/admin/inbox/accs {login, off}
   Токен бота лежит в kv inbox (или в TG_BOT_TOKEN) и наружу не отдаётся. Состояние заявки: new → seen прочитана → done решена */
'use strict';
const crypto = require('node:crypto');
const API = process.env.TG_API || 'https://api.telegram.org', SITE = process.env.SITE || 'https://ra-dar.club', PULT = 'ra-pult-x7q2m';
const TRY = [0, 15e3, 6e4, 3e5, 18e5, 72e5, 216e5], LINK = 30 * 6e4;
module.exports = function install({ db, route, A, json, body, clip, limited, ipOf, userOf, kvGet, kvSet, emit, SUBS }) {
  db.exec(`CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, upd INTEGER, kind TEXT, ref TEXT, uid INTEGER, login TEXT, name TEXT, contact TEXT, title TEXT, text TEXT, tab TEXT, status TEXT DEFAULT 'new');
CREATE INDEX IF NOT EXISTS inbox_ref ON inbox(ref);
CREATE INDEX IF NOT EXISTS inbox_st ON inbox(status, upd);
CREATE TABLE IF NOT EXISTS inbox_out(id INTEGER PRIMARY KEY AUTOINCREMENT, iid INTEGER, chat TEXT, tries INTEGER DEFAULT 0, next INTEGER, again INTEGER DEFAULT 0);`);
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const no = m => Object.assign(new Error(m), { game: true }), Z = (m, p, fn) => A(m, p, async (q, s, a, pr) => { try { return await fn(q, s, a, pr); } catch (e) { if (e.game) return json(s, 409, { error: e.message }); throw e; } });
  /* настройки: {token, bot, chats: [{id, name}], accs: [[uid, когда создан аккаунт]], err}. Номер удалённого аккаунта может достаться новому человеку, поэтому сверяем и дату */
  const cfg = () => ({ token: '', bot: '', chats: [], accs: [], err: '', ...(kvGet('inbox', {}) || {}) }), save = x => { const c = { ...cfg(), ...x }; kvSet('inbox', c); return c; }, tokenOf = () => process.env.TG_BOT_TOKEN || cfg().token;

  const accs = () => cfg().accs.map(([id, at]) => one('SELECT id, at, login, name FROM users WHERE id=? AND at=?', id, at)).filter(Boolean);

  /* ---------- кто пишет ---------- */
  const who = u => { let p = {}; try { p = JSON.parse((one('SELECT data FROM cab_profiles WHERE uid=?', u.id) || {}).data || '{}').profile || {}; } catch (e) {} return { name: u.name || p.name || u.login, ds: clip(p.ds, 10), city: clip(p.city || u.city, 60), tg: clip(p.tg, 80) }; };
  const linkOf = c => { const s = String(c || '').trim(); if (/^\+?\d[\d\s()-]{6,}$/.test(s)) return 'https://wa.me/' + s.replace(/\D/g, ''); const m = s.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([a-zA-Z]\w{3,31})\/?$/) || s.match(/^@?([a-zA-Z]\w{3,31})$/); return m ? 'https://t.me/' + m[1] : ''; };

  /* ---------- заявка ---------- */
  function send(o) {
    try {
      const u = o.u || null, w = u ? who(u) : {}, now = Date.now(), v = { name: clip(o.name || w.name, 60), contact: clip(o.contact || (u && u.contact) || w.tg, 80), title: clip(o.title, 140), text: clip(o.text, 6000).trim(), tab: clip(o.tab, 20) };
      const was = o.ref ? one('SELECT * FROM inbox WHERE ref=? ORDER BY id DESC LIMIT 1', o.ref) : null; let id;
      if (was && was.text === v.text && was.title === v.title && was.contact === v.contact && was.status !== 'done') return was.id;
      if (was) { id = was.id; run("UPDATE inbox SET upd=?, name=?, contact=?, title=?, text=?, tab=?, status='new' WHERE id=?", now, v.name, v.contact, v.title, v.text, v.tab, id); }
      else id = Number(run("INSERT INTO inbox(at,upd,kind,ref,uid,login,name,contact,title,text,tab,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,'new')", now, now, clip(o.kind, 20), clip(o.ref, 60), u ? u.id : null, u ? u.login : '', v.name, v.contact, v.title, v.text, v.tab).lastInsertRowid);
      emit(SUBS.admin, 'inbox', { id, title: v.title, name: v.name, login: u ? u.login : '' });
      if (!o.quiet) {
        const c = cfg(); for (const a of accs()) run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', a.id, now, 'inbox', null, clip(`Заявка: ${v.title}. ${v.name || 'Гость'}${v.contact ? ', ' + v.contact : ''}`, 200), `${PULT}#inbox-${id}`);
        for (const t of c.chats) { run('DELETE FROM inbox_out WHERE iid=? AND chat=?', id, String(t.id)); run('INSERT INTO inbox_out(iid,chat,next,again) VALUES(?,?,?,?)', id, String(t.id), now, was ? 1 : 0); } setImmediate(flush);
      }
      return id;
    } catch (e) { console.error('inbox', e.message); return 0; } // заявка человека важнее уведомления: заказ не должен сорваться из-за него
  }
  const close = (ref, st = 'done') => { try { run('UPDATE inbox SET status=?, upd=? WHERE ref=? AND status<>?', st, Date.now(), ref, st); } catch (e) { console.error('inbox close', e.message); } };

  /* ---------- Telegram ---------- */
  async function tg(method, data, token = tokenOf(), ms = 12e3) {
    let r, j; try { r = await fetch(`${API}/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}), signal: AbortSignal.timeout(ms) }); j = await r.json(); } catch (e) { throw Object.assign(new Error('Сервер не может связаться с Telegram'), { net: true }); } // адрес с токеном в ошибку не попадает
    if (!j.ok) throw Object.assign(new Error(j.description || 'Ошибка Telegram'), { code: j.error_code, wait: j.parameters && j.parameters.retry_after }); return j.result;
  }
  function message(r, again) {
    const u = r.uid && one('SELECT * FROM users WHERE id=?', r.uid), w = u ? who(u) : {}, L = [`${again ? 'Заявка дополнена' : 'Новая заявка'}: ${r.title}`, [`От: ${r.name || 'гость'}${r.login ? ` (@${r.login} на РаДаре)` : ''}`, r.contact ? `Контакт: ${r.contact}` : 'Контакт не указан', w.ds ? `Дата рождения: ${w.ds}` : '', w.city ? `Город: ${w.city}` : ''].filter(Boolean).join('\n'), r.text];
    const l = linkOf(r.contact), kb = [[...(l ? [{ text: 'Ответить', url: l }] : []), { text: 'Открыть в кабинете', url: `${SITE}/${PULT}#inbox-${r.id}` }]];
    return { text: clip(L.filter(Boolean).join('\n\n'), 4000), link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: kb } };
  }
  let BUSY = false;
  async function flush() {
    if (BUSY || !tokenOf()) return; BUSY = true;
    try {
      for (const o of all('SELECT * FROM inbox_out WHERE next<=? ORDER BY id LIMIT 40', Date.now())) {
        const r = one('SELECT * FROM inbox WHERE id=?', o.iid); if (!r || !cfg().chats.some(c => String(c.id) === o.chat)) { run('DELETE FROM inbox_out WHERE id=?', o.id); continue; }
        try { await tg('sendMessage', { chat_id: o.chat, ...message(r, o.again) }); run('DELETE FROM inbox_out WHERE id=?', o.id); if (cfg().err) save({ err: '' }); }
        catch (e) {
          save({ err: e.code === 403 ? 'Один из получателей остановил бота. Подключи его заново' : e.message });
          if (e.code === 403 || e.code === 400 || o.tries + 1 >= TRY.length) run('DELETE FROM inbox_out WHERE id=?', o.id); else run('UPDATE inbox_out SET tries=tries+1, next=? WHERE id=?', Date.now() + Math.max((e.wait || 0) * 1e3, TRY[o.tries + 1]), o.id);
          if (e.net || e.code === 401 || e.code === 429) break;
        }
      }
    } finally { BUSY = false; }
  }
  setInterval(() => flush().catch(e => console.error('inbox flush', e.message)), 15e3).unref();

  /* подключение получателя: слушаем бота только пока жива одноразовая ссылка, всё остальное время он молчит */
  let CODE = null, POLL = false;
  async function listen() {
    if (POLL) return; POLL = true; let off = 0;
    try {
      while (CODE && CODE.till > Date.now()) {
        let L; try { L = await tg('getUpdates', { offset: off, timeout: 20, allowed_updates: ['message'] }, tokenOf(), 3e4); } catch (e) { save({ err: e.code === 409 ? 'Этот бот уже занят другой программой. Создай отдельного бота для заявок' : e.message }); if (e.code === 409 || e.code === 401) { CODE = null; break; } await new Promise(r => setTimeout(r, 3e3)); continue; }
        for (const x of L) {
          off = x.update_id + 1; const m = x.message, c = m && m.chat, k = m && String(m.text || '').match(/^\/start (\w+)$/); if (!k || !c || c.type !== 'private' || !CODE || k[1] !== CODE.code) continue;
          CODE = null; const name = clip([m.from.first_name, m.from.last_name].filter(Boolean).join(' ') + (m.from.username ? ` (@${m.from.username})` : ''), 80), C = cfg(); save({ chats: [...C.chats.filter(t => String(t.id) !== String(c.id)), { id: String(c.id), name }], err: '' }); emit(SUBS.admin, 'inbox', { t: 'chat', name });
          await tg('sendMessage', { chat_id: c.id, text: 'Готово. Сюда будут приходить заявки с ra-dar.club: карты, заказы, картины и сообщения людей.' }).catch(() => {}); await tg('getUpdates', { offset: off, timeout: 0 }).catch(() => {});
        }
      }
    } finally { POLL = false; }
  }

  /* ---------- человек открыл чат с готовым текстом ---------- */
  const OWN = /РА-(?:\d{4}-\d+|[ЗПГР]-\d+)/; // номера карт и заказов: такие заявки уже пришли сами
  route('POST', '/api/inbox/say', async (q, s) => {
    if (limited(ipOf(q), 'ib', 20)) return json(s, 429, { ok: false }); const b = await body(q, 3e4), tk = clip(b.tok, 80); if (tk) q.headers.authorization = 'Bearer ' + tk;
    const u = userOf(q), text = clip(b.text, 5000).trim(), via = b.via === 'wa' ? 'WhatsApp' : 'Telegram'; if (text.length < 20) return json(s, 200, { ok: true });
    if (OWN.test(text)) return json(s, 200, { ok: true, own: 1 });
    const name = (text.match(/(?:Меня зовут|Это) ([^\n.]{2,40})\./) || [])[1] || ''; if (!u && !name && text.length < 160) return json(s, 200, { ok: true, skip: 1 }); if (!u && limited(ipOf(q), 'ig', 5)) return json(s, 429, { ok: false }); // гость с общей фразой: ответить некому, пусть пишет сам
    const h = crypto.createHash('sha1').update((u ? 'u' + u.id : ipOf(q)) + '|' + text).digest('hex').slice(0, 24); if (one('SELECT 1 FROM inbox WHERE ref=? AND at>?', 'say:' + h, Date.now() - 864e5)) return json(s, 200, { ok: true, dup: 1 });
    send({ kind: 'say', ref: 'say:' + h, u, name, title: `Пишет тебе в ${via}`, text: `${text}\n\nЭто текст, с которым человек открыл ${via}. Сообщение придёт туда, если он нажал «Отправить».\nСтраница: ${clip(b.page, 80).replace(/[^\w/.-]/g, '') || '/'}` }); json(s, 200, { ok: true });
  });

  /* ---------- кабинет ---------- */
  const view = () => { const c = cfg(); return { bot: c.bot, on: !!tokenOf(), env: !!process.env.TG_BOT_TOKEN, err: c.err, chats: c.chats, wait: one('SELECT COUNT(*) n FROM inbox_out').n, accs: accs().map(a => ({ login: a.login, name: a.name })) }; };
  Z('GET', '/api/admin/inbox', (q, s) => json(s, 200, { list: all("SELECT * FROM inbox ORDER BY (status='done'), upd DESC LIMIT 300").map(r => { const u = r.uid && one('SELECT * FROM users WHERE id=?', r.uid), w = u ? who(u) : {}; return { ...r, ds: w.ds, city: w.city }; }), fresh: one("SELECT COUNT(*) n FROM inbox WHERE status='new'").n, cfg: view() }));
  Z('PATCH', '/api/admin/inbox/:id', async (q, s, a, p) => { const b = await body(q, 1e3); if (!['new', 'seen', 'done'].includes(b.status)) throw no('Такого состояния нет'); run('UPDATE inbox SET status=? WHERE id=?', b.status, +p.id); json(s, 200, { ok: true }); });
  Z('PUT', '/api/admin/inbox/bot', async (q, s) => {
    const b = await body(q, 1e3), t = String(b.token || '').trim(); if (!t) { CODE = null; run('DELETE FROM inbox_out'); save({ token: '', bot: '', chats: [], err: '' }); return json(s, 200, view()); }
    if (!/^\d{5,}:[\w-]{30,}$/.test(t)) throw no('Это не похоже на токен. Скопируй его целиком из сообщения @BotFather'); let me; try { me = await tg('getMe', {}, t); } catch (e) { throw no(e.code === 401 || e.code === 404 ? 'Telegram не узнал этот токен' : e.message); }
    const c = cfg(); save({ token: t, bot: me.username, err: '', chats: c.bot === me.username ? c.chats : [] }); json(s, 200, view());
  });
  Z('POST', '/api/admin/inbox/link', async (q, s) => { if (!tokenOf()) throw no('Сначала подключи бота'); let c = cfg(); if (!c.bot) { try { c = save({ bot: (await tg('getMe')).username }); } catch (e) { throw no(e.message); } } save({ err: '' }); CODE = { code: crypto.randomBytes(12).toString('hex'), till: Date.now() + LINK }; listen().catch(e => console.error('inbox listen', e.message)); json(s, 200, { url: `https://t.me/${c.bot}?start=${CODE.code}` }); });
  Z('DELETE', '/api/admin/inbox/chats/:id', (q, s, a, p) => { save({ chats: cfg().chats.filter(c => String(c.id) !== p.id) }); run('DELETE FROM inbox_out WHERE chat=?', p.id); json(s, 200, view()); });
  Z('POST', '/api/admin/inbox/test', async (q, s) => { const c = cfg(); if (!c.chats.length) throw no('Пока никто не подключён'); for (const t of c.chats) try { await tg('sendMessage', { chat_id: t.id, text: 'Проверка связи: заявки с ra-dar.club приходят сюда.' }); } catch (e) { throw no(`${t.name}: ${e.message}`); } save({ err: '' }); json(s, 200, { ok: true }); });
  Z('PUT', '/api/admin/inbox/accs', async (q, s) => { const b = await body(q, 1e3), u = one('SELECT id, at FROM users WHERE login=?', String(b.login || '').trim().toLowerCase().replace(/^@/, '')); if (!u) throw no('Такого логина нет'); save({ accs: [...accs().filter(a => a.id !== u.id).map(a => [a.id, a.at]), ...(b.off ? [] : [[u.id, u.at]])] }); json(s, 200, view()); });
  return { send, close };
};
