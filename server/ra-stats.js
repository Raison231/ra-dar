/* РаДар · своя веб-аналитика (как Яндекс Метрика + Google Analytics, но у себя).
   Сбор: POST /api/t  — просмотр страницы (pv), пинг времени/скролла (ping), событие (ev).
   Отчёт: GET /api/admin/metrics?from=&to=  — все сводки за период + сравнение с прошлым периодом.
   Никаких внешних сервисов: IP не храним, только солёный хэш на сутки. */
'use strict';
const crypto = require('node:crypto');
module.exports = function ({ db, route, A, json, body, clip, limited, ipOf, userOf }) {
  db.exec(`CREATE TABLE IF NOT EXISTS t_hits(id INTEGER PRIMARY KEY, at INTEGER, vid TEXT, sid TEXT, uid INTEGER, path TEXT, title TEXT, ref TEXT, rhost TEXT, ch TEXT, src TEXT, med TEXT, camp TEXT, term TEXT, dev TEXT, os TEXT, br TEXT, sw INTEGER, sh INTEGER, lang TEXT, tz TEXT, cc TEXT, ih TEXT, isnew INTEGER, dur INTEGER DEFAULT 0, scr INTEGER DEFAULT 0, last INTEGER);
CREATE INDEX IF NOT EXISTS t_hits_at ON t_hits(at);
CREATE INDEX IF NOT EXISTS t_hits_sid ON t_hits(sid);
CREATE TABLE IF NOT EXISTS t_ev(id INTEGER PRIMARY KEY, at INTEGER, vid TEXT, sid TEXT, uid INTEGER, name TEXT, path TEXT, val TEXT);
CREATE INDEX IF NOT EXISTS t_ev_at ON t_ev(at);`);

  const SALT = crypto.randomBytes(16).toString('hex');
  const ihash = ip => crypto.createHash('sha256').update(SALT + new Date().toISOString().slice(0, 10) + ip).digest('hex').slice(0, 16);
  const id = (s, n) => clip(String(s || '').replace(/[^\w-]/g, ''), n);

  function ua(s) {
    s = String(s || '');
    const bot = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|facebookexternalhit|telegrambot|whatsapp/i.test(s);
    const dev = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(s) ? 'Планшет' : /Mobi|iPhone|iPod|Android|Windows Phone/i.test(s) ? 'Смартфон' : 'Компьютер';
    const os = /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Windows/.test(s) ? 'Windows' : /Mac OS X|Macintosh/.test(s) ? 'macOS' : /CrOS/.test(s) ? 'ChromeOS' : /Linux/.test(s) ? 'Linux' : 'Другая';
    const br = /YaBrowser|Yowser/.test(s) ? 'Яндекс Браузер' : /Instagram/.test(s) ? 'Instagram (в приложении)' : /FBAN|FBAV/.test(s) ? 'Facebook (в приложении)' : /TikTok|musical_ly|BytedanceWebview/i.test(s) ? 'TikTok (в приложении)' : /Telegram/i.test(s) ? 'Telegram (в приложении)' : /OPR\/|Opera/.test(s) ? 'Opera' : /Edg\//.test(s) ? 'Edge' : /SamsungBrowser/.test(s) ? 'Samsung Internet' : /Firefox|FxiOS/.test(s) ? 'Firefox' : /CriOS|Chrome\//.test(s) ? 'Chrome' : /Safari/.test(s) ? 'Safari' : 'Другой';
    return { bot, dev, os, br };
  }
  const SEARCH = /(^|\.)(google|yandex|ya|bing|duckduckgo|yahoo|mail|rambler|baidu|ecosia|search\.brave)\./i;
  const SOCIAL = [[/tiktok/i, 'TikTok'], [/instagram|l\.instagram/i, 'Instagram'], [/(^|\.)t\.me$|telegram/i, 'Telegram'], [/whatsapp|wa\.me/i, 'WhatsApp'], [/youtube|youtu\.be/i, 'YouTube'], [/facebook|fb\.com|fb\.me/i, 'Facebook'], [/vk\.com|vk\.ru/i, 'ВКонтакте'], [/threads\.net|threads\.com/i, 'Threads'], [/twitter|x\.com|t\.co$/i, 'X / Twitter'], [/linkedin/i, 'LinkedIn'], [/pinterest/i, 'Pinterest'], [/ok\.ru/i, 'Одноклассники']];
  function channel(rhost, src, med, br) {
    const m = String(med || '').toLowerCase(), sr = String(src || '').toLowerCase();
    if (/cpc|ppc|paid|ads|cpm/.test(m)) return 'Реклама';
    if (sr || m) { if (/mail|email|newsletter/.test(m + sr)) return 'Рассылки'; for (const [re] of SOCIAL) if (re.test(sr)) return 'Соцсети'; return 'Метки UTM'; }
    if (/в приложении/.test(br) && !rhost) { return 'Соцсети'; }
    if (!rhost) return 'Прямые заходы';
    if (SEARCH.test(rhost)) return 'Поисковые системы';
    for (const [re] of SOCIAL) if (re.test(rhost)) return 'Соцсети';
    return 'Сайты-ссылки';
  }
  const socialName = (h, src, br) => { const x = (src || '') + ' ' + (h || '') + ' ' + (br || ''); for (const [re, n] of SOCIAL) if (re.test(x)) return n; return ''; };

  /* ---------- сбор ---------- */
  route('POST', '/api/t', async (q, s) => {
    const ip = ipOf(q); if (limited(ip, 't', 600, 6e5)) return json(s, 429, { ok: false });
    let b; try { b = await body(q, 6e3); } catch (e) { return json(s, 400, { ok: false }); }
    const now = Date.now(), vid = id(b.vid, 40), sid = id(b.sid, 40); if (!vid || !sid) return json(s, 400, { ok: false });
    const tk = clip(b.tok, 80), ses = tk ? db.prepare("SELECT uid FROM sessions WHERE token=? AND kind='user'").get(tk) : null, u = userOf(q), uid = u ? u.id : ses ? ses.uid : null;
    if (b.t === 'pv') {
      const a = ua(q.headers['user-agent']); if (a.bot) return json(s, 200, { ok: true, bot: 1 });
      let rhost = ''; const ref = clip(b.ref, 400); try { rhost = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch (e) {}
      if (/(^|\.)ra-dar\.club$|github\.io$/.test(rhost)) rhost = '';
      const src = clip(b.src, 80), med = clip(b.med, 60);
      const ch = channel(rhost, src, med, a.br);
      const cc = clip(q.headers['cf-ipcountry'] || '', 4);
      const r = db.prepare(`INSERT INTO t_hits(at,vid,sid,uid,path,title,ref,rhost,ch,src,med,camp,term,dev,os,br,sw,sh,lang,tz,cc,ih,isnew,last) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(now, vid, sid, uid, clip(b.path, 200), clip(b.title, 140), rhost ? ref : '', rhost, ch, src, med, clip(b.camp, 100), clip(b.term, 100), a.dev, a.os, a.br, Math.min(+b.sw || 0, 9999), Math.min(+b.sh || 0, 9999), clip(b.lang, 12), clip(b.tz, 48), cc, ihash(ip), b.isnew ? 1 : 0, now);
      if (uid) db.prepare('UPDATE t_hits SET uid=? WHERE vid=? AND uid IS NULL').run(uid, vid);
      return json(s, 200, { ok: true, h: Number(r.lastInsertRowid) });
    }
    if (b.t === 'ping') {
      const h = +b.h; if (h) db.prepare('UPDATE t_hits SET dur=MAX(dur,?), scr=MAX(scr,?), last=? WHERE id=? AND vid=?').run(Math.min(+b.dur || 0, 36e5), Math.min(+b.scr || 0, 100), now, h, vid);
      return json(s, 200, { ok: true });
    }
    if (b.t === 'ev') {
      const name = clip(String(b.name || '').replace(/[^\w:.-]/g, ''), 60); if (!name) return json(s, 400, { ok: false });
      db.prepare('INSERT INTO t_ev(at,vid,sid,uid,name,path,val) VALUES(?,?,?,?,?,?,?)').run(now, vid, sid, uid, name, clip(b.path, 200), clip(b.val, 200));
      if (uid) db.prepare('UPDATE t_hits SET uid=? WHERE vid=? AND uid IS NULL').run(uid, vid);
      return json(s, 200, { ok: true });
    }
    json(s, 400, { ok: false });
  });

  /* ---------- отчёт ---------- */
  const PAGE = { '/': 'Главная', '/razrabotka': 'Разработка', '/index': 'Главная', '/reading': 'Разбор по дате', '/team': 'Разбор команды', '/biz': 'Бизнес-разбор', '/ask': 'Вопросы жизни', '/key': 'Ключ', '/compat': 'Совместимость', '/consult': 'Консультация', '/club': 'Клуб RaDar Pro', '/author': 'Об авторе', '/rentgen': 'Рентген', '/test': 'Тест', '/tests': 'Тесты', '/cabinet': 'Кабинет', '/account': 'Аккаунт', '/ra': 'Профиль Ра', '/people': 'Люди', '/u': 'Профиль пользователя', '/live': 'Эфир', '/matrix': 'Матрица', '/tracker': 'Трекер', '/system': 'Система', '/products': 'Продукты', '/community': 'Сообщество', '/scan': 'Считывание' };
  const norm = p => { p = String(p || '/').split('?')[0].replace(/\.html$/, '').replace(/\/+$/, '') || '/'; return p.replace(/^\/(iskusstvo-tishiny\/radar|ra-dar)(?=\/|$)/, '') || '/'; };
  const pname = p => PAGE[p] || p;
  const GOALS = [['reading', 'Начал разбор по дате', n => /^tool:reading|^reading/.test(n)], ['test', 'Прошёл тест', n => /^tool:test|^test/.test(n)], ['tool', 'Использовал инструмент', n => /^tool:/.test(n)], ['register', 'Регистрация', n => n === 'auth:register'], ['login', 'Вход в аккаунт', n => n === 'auth:login'], ['club', 'Клик «Вступить в клуб»', n => n === 'club_click'], ['consult', 'Запись на консультацию', n => /^(tg_click|wa_click)$/.test(n)], ['tiktok', 'Переход в TikTok', n => n === 'tiktok_click']];

  function rangeReport(from, to, tzo) {
    const H = db.prepare('SELECT * FROM t_hits WHERE at>=? AND at<? ORDER BY at').all(from, to);
    const E = db.prepare('SELECT * FROM t_ev WHERE at>=? AND at<? ORDER BY at').all(from, to);
    const S = new Map();
    for (const h of H) { h.p = norm(h.path); let x = S.get(h.sid); if (!x) { x = { sid: h.sid, vid: h.vid, uid: h.uid, at: h.at, end: h.last || h.at, hits: [], ev: [], ch: h.ch, rhost: h.rhost, src: h.src, med: h.med, camp: h.camp, term: h.term, dev: h.dev, os: h.os, br: h.br, sw: h.sw, sh: h.sh, lang: h.lang, tz: h.tz, cc: h.cc, isnew: h.isnew, land: h.p }; S.set(h.sid, x); } x.hits.push(h); x.end = Math.max(x.end, h.last || h.at, h.at + (h.dur || 0)); if (h.uid) x.uid = h.uid; }
    for (const e of E) { const x = S.get(e.sid); if (x) { x.ev.push(e); if (e.uid) x.uid = e.uid; } }
    const sess = [...S.values()]; sess.forEach(x => { x.dur = Math.max(0, Math.round((x.end - x.at) / 1000)); x.exit = x.hits[x.hits.length - 1].p; x.bounce = x.hits.length === 1 && x.dur < 15 && !x.ev.length ? 1 : 0; x.goals = GOALS.filter(g => x.ev.some(e => g[2](e.name))).map(g => g[0]); });
    const V = new Set(H.map(h => h.vid)), NV = new Set(H.filter(h => h.isnew).map(h => h.vid));
    const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
    const totals = { visitors: V.size, newVisitors: NV.size, sessions: sess.length, pageviews: H.length, avgDur: sess.length ? Math.round(sum(sess, x => x.dur) / sess.length) : 0, bounce: sess.length ? Math.round(sum(sess, x => x.bounce) / sess.length * 1000) / 10 : 0, depth: sess.length ? Math.round(H.length / sess.length * 100) / 100 : 0, registrations: E.filter(e => e.name === 'auth:register').length, logins: E.filter(e => e.name === 'auth:login').length, clubClicks: E.filter(e => e.name === 'club_click').length, contacts: E.filter(e => /^(tg_click|wa_click)$/.test(e.name)).length, tools: E.filter(e => /^tool:/.test(e.name)).length, events: E.length };
    totals.conv = sess.length ? Math.round(sess.filter(x => x.goals.includes('register')).length / sess.length * 1000) / 10 : 0;
    return { H, E, sess, totals };
  }
  const group = (arr, key, extra) => { const m = new Map(); for (const x of arr) { const k = key(x); if (k == null || k === '') continue; let g = m.get(k); if (!g) { g = { k, n: 0, v: new Set(), dur: 0, bnc: 0, reg: 0, club: 0 }; m.set(k, g); } g.n++; g.v.add(x.vid); g.dur += x.dur || 0; g.bnc += x.bounce || 0; g.reg += x.goals && x.goals.includes('register') ? 1 : 0; g.club += x.goals && x.goals.includes('club') ? 1 : 0; if (extra) extra(g, x); } return [...m.values()].map(g => ({ k: g.k, sessions: g.n, visitors: g.v.size, avgDur: g.n ? Math.round(g.dur / g.n) : 0, bounce: g.n ? Math.round(g.bnc / g.n * 1000) / 10 : 0, reg: g.reg, club: g.club, x: g.x })).sort((a, b) => b.sessions - a.sessions); };

  A('GET', '/api/admin/metrics', (q, s) => {
    const u = new URL(q.url, 'http://x').searchParams, now = Date.now();
    const tzo = Math.max(-840, Math.min(840, +u.get('tzo') || 0)); // минуты, как getTimezoneOffset()
    const to = Math.min(+u.get('to') || now, now + 864e5), from = +u.get('from') || (to - 7 * 864e5), len = to - from;
    const cur = rangeReport(from, to, tzo), prev = rangeReport(from - len, from, tzo), { H, E, sess } = cur;
    const local = t => new Date(t - tzo * 6e4); // «местное» время админа через UTC-поля
    const dayKey = t => local(t).toISOString().slice(0, 10);
    const byHour = len <= 2 * 864e5;
    const series = []; { const step = byHour ? 36e5 : 864e5; const start = byHour ? Math.floor(from / 36e5) * 36e5 : (() => { const d = local(from); d.setUTCHours(0, 0, 0, 0); return +d + tzo * 6e4; })();
      for (let t = start; t < to; t += step) { const hs = H.filter(h => h.at >= t && h.at < t + step), ss = sess.filter(x => x.at >= t && x.at < t + step); series.push({ t, label: byHour ? String(local(t).getUTCHours()).padStart(2, '0') + ':00' : dayKey(t), pageviews: hs.length, visitors: new Set(hs.map(h => h.vid)).size, sessions: ss.length, reg: E.filter(e => e.name === 'auth:register' && e.at >= t && e.at < t + step).length }); if (series.length > 400) break; } }
    const heat = Array.from({ length: 7 }, () => new Array(24).fill(0)); sess.forEach(x => { const d = local(x.at); heat[(d.getUTCDay() + 6) % 7][d.getUTCHours()]++; });
    const pages = (() => { const m = new Map(); H.forEach(h => { let g = m.get(h.p); if (!g) { g = { k: h.p, name: pname(h.p), views: 0, v: new Set(), dur: 0, dn: 0, scr: 0, land: 0, exit: 0 }; m.set(h.p, g); } g.views++; g.v.add(h.vid); if (h.dur) { g.dur += h.dur; g.dn++; } g.scr += h.scr || 0; }); sess.forEach(x => { const a = m.get(x.land), b = m.get(x.exit); if (a) a.land++; if (b) b.exit++; }); return [...m.values()].map(g => ({ k: g.k, name: g.name, views: g.views, visitors: g.v.size, avgTime: g.dn ? Math.round(g.dur / g.dn / 1000) : 0, scroll: g.views ? Math.round(g.scr / g.views) : 0, land: g.land, exit: g.exit, exitRate: g.views ? Math.round(g.exit / g.views * 1000) / 10 : 0 })).sort((a, b) => b.views - a.views); })();
    const landing = group(sess, x => x.land).map(r => ({ ...r, name: pname(r.k) }));
    const channels = group(sess, x => x.ch);
    const refs = group(sess.filter(x => x.rhost), x => x.rhost);
    const social = group(sess, x => socialName(x.rhost, x.src, x.br) || null);
    const utm = group(sess.filter(x => x.src || x.camp), x => [x.src || '—', x.med || '—', x.camp || '—'].join(' / '));
    const devices = group(sess, x => x.dev), oss = group(sess, x => x.os), brs = group(sess, x => x.br);
    const screens = group(sess.filter(x => x.sw), x => x.sw + '×' + x.sh);
    const langs = group(sess, x => (x.lang || '').slice(0, 2).toLowerCase() || null);
    const tzs = group(sess, x => x.tz || null);
    const countries = group(sess, x => x.cc || tzCountry(x.tz) || null);
    const cities = group(sess, x => tzCity(x.tz) || null);
    const newret = [{ k: 'Новые', n: sess.filter(x => x.isnew).length }, { k: 'Вернувшиеся', n: sess.filter(x => !x.isnew).length }];
    const durB = [['0–10 с', 0, 10], ['10–30 с', 10, 30], ['30–60 с', 30, 60], ['1–3 мин', 60, 180], ['3–10 мин', 180, 600], ['10–30 мин', 600, 1800], ['30+ мин', 1800, 1e9]].map(([k, a, b]) => ({ k, n: sess.filter(x => x.dur >= a && x.dur < b).length }));
    const depB = [['1 стр.', 1, 2], ['2 стр.', 2, 3], ['3–4', 3, 5], ['5–9', 5, 10], ['10+', 10, 1e9]].map(([k, a, b]) => ({ k, n: sess.filter(x => x.hits.length >= a && x.hits.length < b).length }));
    const goals = GOALS.map(([k, n]) => { const ss = sess.filter(x => x.goals.includes(k)); return { k, name: n, sessions: ss.length, conv: sess.length ? Math.round(ss.length / sess.length * 1000) / 10 : 0, prev: prev.sess.filter(x => x.goals.includes(k)).length }; });
    const funnel = [['Зашли на сайт', x => true], ['Посмотрели 2+ страницы', x => x.hits.length >= 2], ['Запустили инструмент', x => x.goals.includes('tool') || x.goals.includes('reading')], ['Зарегистрировались / вошли', x => x.goals.includes('register') || x.goals.includes('login')], ['Нажали «Клуб» или «Консультация»', x => x.goals.includes('club') || x.goals.includes('consult')]].map(([k, f]) => ({ k, n: sess.filter(f).length }));
    const events = (() => { const m = new Map(); E.forEach(e => { let g = m.get(e.name); if (!g) { g = { k: e.name, n: 0, v: new Set() }; m.set(e.name, g); } g.n++; g.v.add(e.vid); }); return [...m.values()].map(g => ({ k: g.k, n: g.n, visitors: g.v.size })).sort((a, b) => b.n - a.n); })();
    const tools = (() => { const m = new Map(); E.filter(e => /^tool:/.test(e.name)).forEach(e => { const k = e.name.slice(5); m.set(k, (m.get(k) || 0) + 1); }); return [...m.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n); })();
    const uname = uid => { const r = uid && db.prepare('SELECT login, name, contact FROM users WHERE id=?').get(uid); return r || null; };
    const regs = E.filter(e => e.name === 'auth:register').map(e => { const x = sess.find(z => z.sid === e.sid) || {}; const un = uname(e.uid); return { at: e.at, login: un ? un.login : e.val, name: un ? un.name : '', contact: un ? un.contact : '', ch: x.ch || '—', src: x.rhost || x.src || '', land: pname(x.land || ''), dev: x.dev || '', os: x.os || '', pages: x.hits ? x.hits.length : 0 }; }).reverse().slice(0, 300);
    const visits = sess.slice().sort((a, b) => b.at - a.at).slice(0, 400).map(x => { const un = uname(x.uid); return { at: x.at, sid: x.sid.slice(0, 8), vid: x.vid.slice(0, 8), user: un ? (un.name || un.login) : '', login: un ? un.login : '', isnew: x.isnew, ch: x.ch, src: x.rhost || x.src || '', camp: x.camp || '', dev: x.dev, os: x.os, br: x.br, scr: x.sw ? x.sw + '×' + x.sh : '', lang: x.lang, tz: x.tz, cc: x.cc || tzCountry(x.tz) || '', dur: x.dur, trail: x.hits.map(h => ({ p: pname(h.p), t: Math.round((h.at - x.at) / 1000), d: Math.round((h.dur || 0) / 1000) })), ev: x.ev.map(e => ({ n: e.name, t: Math.round((e.at - x.at) / 1000), v: e.val })), goals: x.goals }; });
    const live = (() => { const t5 = now - 5 * 6e4, hs = db.prepare('SELECT * FROM t_hits WHERE last>=? OR at>=? ORDER BY at DESC').all(t5, t5); const m = new Map(); hs.forEach(h => { if (!m.has(h.vid)) m.set(h.vid, { vid: h.vid.slice(0, 6), p: pname(norm(h.path)), dev: h.dev, os: h.os, ch: h.ch, src: h.rhost || h.src, at: h.at, last: h.last }); }); return [...m.values()]; })();
    /* удержание: недельные когорты по первому визиту (последние 8 недель) */
    const cohorts = (() => { const w0 = now - 8 * 7 * 864e5, rows = db.prepare('SELECT vid, MIN(at) f FROM t_hits GROUP BY vid HAVING f>=?').all(w0), out = [];
      const wk = t => Math.floor((t - w0) / (7 * 864e5)); const act = new Map(); db.prepare('SELECT vid, at FROM t_hits WHERE at>=?').all(w0).forEach(r => { let st = act.get(r.vid); if (!st) { st = new Set(); act.set(r.vid, st); } st.add(wk(r.at)); });
      for (let w = 0; w < 8; w++) { const vs = rows.filter(r => wk(r.f) === w); const row = { w, start: w0 + w * 7 * 864e5, size: vs.length, ret: [] }; for (let k = 0; k < 8 - w; k++) row.ret.push(vs.length ? Math.round(vs.filter(r => act.get(r.vid).has(w + k)).length / vs.length * 1000) / 10 : 0); out.push(row); } return out; })();
    /* общие числа за всё время */
    const all = { visitors: db.prepare('SELECT COUNT(DISTINCT vid) n FROM t_hits').get().n, pageviews: db.prepare('SELECT COUNT(*) n FROM t_hits').get().n, users: (() => { try { return db.prepare('SELECT COUNT(*) n FROM users').get().n; } catch (e) { return 0; } })(), since: (db.prepare('SELECT MIN(at) m FROM t_hits').get() || {}).m || 0 };
    try { cur.totals.regUsers = db.prepare('SELECT COUNT(*) n FROM users WHERE at>=? AND at<?').get(from, to).n; prev.totals.regUsers = db.prepare('SELECT COUNT(*) n FROM users WHERE at>=? AND at<?').get(from - len, from).n; } catch (e) {}
    const newUsers = (() => { try { return db.prepare('SELECT id, at, login, name, contact, city FROM users WHERE at>=? AND at<? ORDER BY at DESC LIMIT 300').all(from, to).map(r => { const h = db.prepare('SELECT * FROM t_hits WHERE uid=? ORDER BY at LIMIT 1').get(r.id); return { ...r, ch: h ? h.ch : '', src: h ? (h.rhost || h.src || '') : '', land: h ? pname(norm(h.path)) : '', dev: h ? h.dev : '', os: h ? h.os : '' }; }); } catch (e) { return []; } })();
    json(s, 200, { newUsers, from, to, byHour, totals: cur.totals, prev: prev.totals, series, heat, pages, landing, channels, refs, social, utm, devices, oss, brs, screens, langs, tzs, countries, cities, newret, durB, depB, goals, funnel, events, tools, regs, visits, live, cohorts, all, at: now });
  });

  function tzCountry(tz) { const m = { 'Asia/Tbilisi': 'GE', 'Europe/Moscow': 'RU', 'Europe/Minsk': 'BY', 'Europe/Kiev': 'UA', 'Europe/Kyiv': 'UA', 'Asia/Almaty': 'KZ', 'Asia/Qostanay': 'KZ', 'Asia/Aqtobe': 'KZ', 'Asia/Aqtau': 'KZ', 'Asia/Atyrau': 'KZ', 'Asia/Oral': 'KZ', 'Asia/Qyzylorda': 'KZ', 'Asia/Tashkent': 'UZ', 'Asia/Samarkand': 'UZ', 'Asia/Bishkek': 'KG', 'Asia/Yerevan': 'AM', 'Asia/Baku': 'AZ', 'Europe/Istanbul': 'TR', 'Asia/Dubai': 'AE', 'Europe/Berlin': 'DE', 'Europe/Warsaw': 'PL', 'Europe/Vilnius': 'LT', 'Europe/Riga': 'LV', 'Europe/Tallinn': 'EE', 'Europe/London': 'GB', 'Europe/Paris': 'FR', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Prague': 'CZ', 'Europe/Belgrade': 'RS', 'Europe/Chisinau': 'MD', 'Asia/Jerusalem': 'IL', 'Asia/Bangkok': 'TH', 'Asia/Makassar': 'ID', 'Asia/Jakarta': 'ID', 'Asia/Dushanbe': 'TJ', 'Asia/Ashgabat': 'TM', 'Europe/Samara': 'RU', 'Europe/Volgograd': 'RU', 'Europe/Kaliningrad': 'RU', 'Asia/Yekaterinburg': 'RU', 'Asia/Omsk': 'RU', 'Asia/Novosibirsk': 'RU', 'Asia/Krasnoyarsk': 'RU', 'Asia/Irkutsk': 'RU', 'Asia/Vladivostok': 'RU', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Toronto': 'CA', 'Asia/Shanghai': 'CN', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Kolkata': 'IN', 'Europe/Athens': 'GR', 'Europe/Sofia': 'BG', 'Europe/Bucharest': 'RO', 'Europe/Helsinki': 'FI', 'Europe/Stockholm': 'SE', 'Europe/Amsterdam': 'NL', 'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH', 'Asia/Nicosia': 'CY', 'Europe/Lisbon': 'PT' }; return m[tz] || ''; }
  function tzCity(tz) { if (!tz || !tz.includes('/')) return ''; return tz.split('/').pop().replace(/_/g, ' '); }
};
