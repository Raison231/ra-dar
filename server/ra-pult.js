/* РаДар · кабинет Ра 1.5: главный экран, общая аналитика и аналитика каждого раздела, поиск, все покупки одного человека.
   Ничего своего не хранит: читает таблицы других модулей. Единственное своё поле: results.viewed, просмотрен ли тест Александром.
   Новый раздел = одна запись в SEC ниже. Она отдаёт строки {id, at, uid, who, what, st, …}, графики и закономерности соберутся сами.
   st: wait ждёт Александра · go в работе · ok завершено · no не состоялось · '' состояния нет
   GET  /api/admin/pult/home?tz=            сегодня, что ждёт ответа, лента событий
   GET  /api/admin/pult/an?days=&tz=        все разделы коротко и общие закономерности
   GET  /api/admin/pult/an/:id?days=&tz=    один раздел подробно
   GET  /api/admin/pult/find?q=             люди, тесты, заказы, заявки
   GET  /api/admin/pult/person/:uid         путь человека: всё, что он сделал и купил
   POST /api/admin/pult/seen {id | all}     тест просмотрен
   tz = сдвиг часового пояса смотрящего в минутах: сутки и часы считаем по его времени, а не по времени сервера */
'use strict';
const DAY = 864e5, CUR = { $: 'USD', '€': 'EUR', '₽': 'RUB' };
const obj = (s, d) => { try { return JSON.parse(s || '') ?? d; } catch (e) { return d; } };
const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
const DOW = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
/* цена покупки вне сайта записана словами: «330 $». Непонятную не угадываем */
const priceOf = s => { const m = String(s || '').replace(/[\s\u00a0\u202f]/g, '').match(/^(\d+(?:[.,]\d{1,2})?)([$€₽])$/); return m ? { [CUR[m[2]]]: +m[1].replace(',', '.') } : null; };
const addTo = (a, b) => { for (const k in b || {}) a[k] = Math.round(((a[k] || 0) + b[k]) * 100) / 100; return a; };
/* название в кавычках: внутренние «ёлочки» меняем на „лапки“ */
const Q = s => `«${String(s).replace(/«/g, '„').replace(/»/g, '“')}»`;
const KIND = t => /^(reading|matrix)$/.test(t) ? 'Разбор по дате' : /^team/.test(t) ? 'Разбор команды' : t === 'biz' ? 'Бизнес-разбор' : t === 'ask' ? 'Вопрос жизни' : t === 'key' ? 'Ключ к человеку' : t === 'compat' || t === 'pair' ? 'Совместимость' : t === 'ra-contact' || t === 'club' ? 'Обращение' : 'Другой разбор';
const IK = { card: 'Карты', shop: 'Заказы', art: 'Картины', buy: 'Оплаты', say: 'Сообщения', access: 'Доступ', map: 'Карта личности', mk: 'Маркетплейс', dev: 'Разработка' };

module.exports = function install({ db, A, json, body, clip }) {
  const has = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c);
  /* при первом запуске старые тесты считаем просмотренными, иначе новые утонут среди них */
  if (!has('results', 'viewed')) { db.exec('ALTER TABLE results ADD COLUMN viewed INTEGER DEFAULT 0'); db.prepare('UPDATE results SET viewed=1 WHERE at<?').run(Date.now() - 3 * DAY); }
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const stOf = (m, s) => m[s] || '', pts = p => { const x = obj(p, null); return x ? (+x.energy || 0) + 3 * (+x.resource || 0) + 9 * (+x.state || 0) : 0; };
  const CARD = { open: 'go', ask: 'wait', yes: 'go', done: 'ok', no: 'no', back: 'no' }, SHOP = { new: 'wait', paid: 'ok', no: 'no', off: 'no', back: 'no' }, ART = { new: 'wait', paid: 'go', sent: 'go', done: 'ok', no: 'no', off: 'no', late: 'no', back: 'no' }, BUY = { ask: 'wait', pay: 'go', on: 'go', done: 'ok', no: 'no' }, MK = { new: 'go', offer: 'go', work: 'go', done: 'ok', no: 'no', off: 'no', stop: 'no' }, IX = { new: 'wait', seen: 'go', done: 'ok' };
  const cards = from => all('SELECT v.*, u.name who FROM vozm_open v LEFT JOIN users u ON u.id=v.uid WHERE v.at>=?', from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who, what: r.name, st: stOf(CARD, r.status), gift: !!r.gift, pts: r.gift || CARD[r.status] === 'no' ? 0 : pts(r.price), tab: 'vozm' }));
  const buys = from => all("SELECT b.*, u.name who FROM buys b LEFT JOIN users u ON u.id=b.uid WHERE b.status<>'off' AND b.at>=?", from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who, what: r.name, st: stOf(BUY, r.status), money: ['on', 'done'].includes(r.status) ? priceOf(r.price) : null, tab: 'buys' }));
  const inbox = (from, k) => all(`SELECT * FROM inbox WHERE at>=?${k ? ' AND kind=?' : ''}`, ...(k ? [from, k] : [from])).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.name, what: k ? r.title : IK[r.kind] || 'Заявка', title: r.title, kind: r.kind, st: stOf(IX, r.status), end: r.status === 'done' ? r.upd : null, tab: 'inbox' }));
  const BOOK = /книг/i;

  /* g: sale продажи · man люди · ask обращения. sum: 0 не складывать в общее число продаж (строка уже посчитана в другом разделе) */
  const SEC = [
    { id: 'tests', n: 'Тесты', tab: 'tests', g: 'man', w: ['тест', 'теста', 'тестов'], rows: from => all('SELECT id,at,user_id uid,name who,COALESCE(NULLIF(pack_title,\'\'),pack) what,arch,free,contact,viewed FROM results WHERE at>=?', from).map(r => ({ ...r, st: '' })), total: () => one('SELECT COUNT(*) n FROM results').n, wait: () => one('SELECT COUNT(*) n FROM results WHERE viewed=0').n },
    { id: 'inbox', n: 'Заявки', tab: 'inbox', g: 'ask', w: ['заявка', 'заявки', 'заявок'], rows: from => inbox(from), wait: () => one("SELECT COUNT(*) n FROM inbox WHERE status='new'").n },
    { id: 'cards', n: 'Карты возможностей', tab: 'vozm', g: 'sale', w: ['карта', 'карты', 'карт'], rows: cards, wait: () => one("SELECT COUNT(*) n FROM vozm_open WHERE status='ask'").n },
    { id: 'shop', n: 'Пакеты и боксы', tab: 'shop', g: 'sale', w: ['заказ', 'заказа', 'заказов'], rows: from => all('SELECT s.*, u.name who FROM shop_orders s LEFT JOIN users u ON u.id=s.uid WHERE s.at>=?', from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who, what: r.name, st: stOf(SHOP, r.status), money: r.status === 'paid' && r.usd ? { USD: r.usd } : null, end: r.status === 'paid' ? r.upd : null, tab: 'shop' })), wait: () => one("SELECT COUNT(*) n FROM shop_orders WHERE status='new'").n + one("SELECT COUNT(*) n FROM shop_pays WHERE status='wait'").n },
    { id: 'art', n: 'Картины', tab: 'art', g: 'sale', w: ['заказ', 'заказа', 'заказов'], rows: from => all('SELECT o.*, u.name who FROM art_orders o LEFT JOIN users u ON u.id=o.uid WHERE o.at>=?', from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who, what: r.name, st: stOf(ART, r.status), money: r.usd && ['paid', 'sent', 'done'].includes(r.status) ? { USD: r.usd } : null, pts: ['paid', 'sent', 'done'].includes(r.status) ? pts(r.pts) : 0, tab: 'art' })), wait: () => one("SELECT COUNT(*) n FROM art_orders WHERE status='new' AND till>?", Date.now()).n + one("SELECT COUNT(*) n FROM art_orders WHERE status='paid'").n },
    { id: 'books', n: 'Книги', tab: 'vozm', g: 'sale', sum: 0, w: ['книга', 'книги', 'книг'], rows: from => [...cards(from), ...buys(from)].filter(r => BOOK.test(r.what || '')), wait: () => 0 },
    { id: 'buys', n: 'Курсы, консультации, клуб', tab: 'buys', g: 'sale', w: ['покупка', 'покупки', 'покупок'], rows: buys, wait: () => one("SELECT COUNT(*) n FROM buys WHERE status='ask'").n },
    { id: 'mk', n: 'Маркетплейс', tab: 'mk', g: 'sale', w: ['заказ', 'заказа', 'заказов'], rows: from => all('SELECT o.*, u.name who FROM mk_orders o LEFT JOIN users u ON u.id=o.uid WHERE o.at>=?', from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who, what: r.name || r.bname, st: r.issue ? 'wait' : stOf(MK, r.status), money: r.fee_st === 'paid' && r.fee ? { [r.cur]: r.fee } : null, tab: 'mk' })), wait: () => one("SELECT COUNT(*) n FROM mk_biz WHERE status='wait' OR IFNULL(next,'')<>''").n + one("SELECT COUNT(*) n FROM mk_pays WHERE status='ask'").n + one("SELECT COUNT(*) n FROM mk_orders WHERE IFNULL(issue,'')<>''").n },
    { id: 'dev', n: 'Разработка', tab: 'inbox', g: 'sale', w: ['заявка', 'заявки', 'заявок'], rows: from => inbox(from, 'dev'), wait: () => 0 },
    { id: 'map', n: 'Карты личности', tab: 'lich', g: 'man', w: ['карта', 'карты', 'карт'], rows: from => all('SELECT k.uid, k.at, k.total, k.done_at, u.name who FROM karta k LEFT JOIN users u ON u.id=k.uid WHERE k.at>=?', from).map(r => ({ id: r.uid, at: r.at, uid: r.uid, who: r.who, what: r.done_at ? 'Собрана целиком' : 'Собирается', st: r.done_at ? 'ok' : 'go', tab: 'lich' })) },
    { id: 'people', n: 'Аккаунты', tab: 'people', g: 'man', w: ['аккаунт', 'аккаунта', 'аккаунтов'], rows: from => all('SELECT id,at,id uid,name who,login,arch FROM users WHERE at>=?', from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who || r.login, what: r.arch || 'Без теста', st: '' })) },
    { id: 'fol', n: 'Подписчики', tab: 'followers', g: 'man', w: ['подписчик', 'подписчика', 'подписчиков'], rows: from => [...all("SELECT f.at, f.uid, u.name who FROM follows f JOIN users u ON u.id=f.uid WHERE f.target='ra' AND f.at>=?", from).map(r => ({ ...r, id: r.uid, what: 'С аккаунтом', st: '' })), ...all('SELECT id,at,name who,contact FROM followers WHERE at>=?', from).map(r => ({ ...r, uid: null, who: r.who || r.contact, what: 'Быстрая подписка', st: '' }))] },
    { id: 'reads', n: 'Разборы на сайте', tab: 'live', g: 'man', w: ['разбор', 'разбора', 'разборов'], rows: from => all("SELECT id,at,uid,name who,tool,title FROM live_acts WHERE at>=? AND tool NOT IN ('test','rentgen')", from).map(r => ({ id: r.id, at: r.at, uid: r.uid, who: r.who, what: KIND(r.tool), title: r.title, st: '' })) },
    { id: 'game', n: 'Игра «Ра»', tab: null, g: 'man', w: ['игрок', 'игрока', 'игроков'], rows: from => all('SELECT h.uid, h.at, h.lv, u.name who FROM game_hero h LEFT JOIN users u ON u.id=h.uid WHERE h.at>=?', from).map(r => ({ id: r.uid, at: r.at, uid: r.uid, who: r.who, what: 'Уровень ' + (r.lv || 1), st: '' })) }
  ];
  const by = Object.fromEntries(SEC.map(x => [x.id, x]));
  /* один сломанный раздел не должен ронять остальные */
  const rowsOf = (S, from) => { try { return S.rows(from).sort((a, b) => a.at - b.at); } catch (e) { console.error('pult', S.id, e.message); return []; } };
  const waitOf = S => { try { return S.wait ? S.wait() : 0; } catch (e) { console.error('pult wait', S.id, e.message); return 0; } };
  const qOf = q => { const p = new URL(q.url, 'http://x').searchParams, tz = Math.max(-840, Math.min(840, Math.trunc(+p.get('tz')) || 0)) * 6e4; return { p, tz, days: [7, 30, 90].includes(+p.get('days')) ? +p.get('days') : 30 }; };
  const day0 = tz => Math.floor((Date.now() + tz) / DAY) * DAY - tz;
  const span = (tz, days) => { const start = day0(tz) - (days - 1) * DAY; return { start, prev: start - days * DAY, idx: t => Math.floor((t - start) / DAY) }; };
  const count = (L, f) => { const m = new Map(); for (const x of L) { const k = f(x); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
  const money = L => L.reduce((a, x) => addTo(a, x.money), {}), med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
  const buyersOf = L => new Set(L.filter(x => x.uid && !x.gift && x.st !== 'no').map(x => x.uid));
  const hourText = h => h < 1 ? 'меньше чем за час' : h < 48 ? `за ${Math.round(h)} ${plural(Math.round(h), 'час', 'часа', 'часов')}` : `за ${Math.round(h / 24)} ${plural(Math.round(h / 24), 'день', 'дня', 'дней')}`;
  const heatOf = (L, tz) => { const m = Array.from({ length: 7 }, () => new Array(24).fill(0)); for (const x of L) { const d = new Date(x.at + tz); m[(d.getUTCDay() + 6) % 7][d.getUTCHours()]++; } return m; };

  /* ---------- закономерности. Каждая говорит, на скольких случаях стоит; мало данных = молчим ---------- */
  const growth = (n, was, days, w) => { if (Math.max(n, was) < 3) return null; const word = `${n} ${plural(n, ...w)}`, P = `за прошлые ${days} дней`; if (!was) return { k: 'up', t: `${word}, а ${P} не было ничего.` }; const d = Math.round((n - was) / was * 100); return d === 0 ? { k: 'flat', t: `${word}, ровно столько же, сколько ${P}.` } : { k: d > 0 ? 'up' : 'dn', t: `${word}, это на ${Math.abs(d)}% ${d > 0 ? 'больше' : 'меньше'}, чем ${P} (${was}).` }; };
  const peak = L => { const n = L.heat.flat().reduce((a, b) => a + b, 0); if (n < 12) return null; const D = L.heat.map(r => r.reduce((a, b) => a + b, 0)), H = Array.from({ length: 24 }, (_, h) => L.heat.reduce((a, r) => a + r[h], 0)); let b = [0, 0]; for (let h = 0; h < 24; h++) { const s = H[h] + H[(h + 1) % 24] + H[(h + 2) % 24]; if (s > b[0]) b = [s, h]; } const d = D.indexOf(Math.max(...D)); return { d, h: b[1], n: b[0], dn: D[d], all: n }; };
  /* что покупатели проходили чаще остальных ДО первой покупки. Сравниваем со всеми, у кого есть аккаунт и тест */
  function before(first) {
    if (first.size < 5) return []; const T = all('SELECT user_id uid, at, COALESCE(NULLIF(pack_title,\'\'),pack) p, arch FROM results WHERE user_id IS NOT NULL'), every = new Set(T.map(x => x.uid)), out = [];
    for (const [f, say] of [['p', (k, a, b) => `${a} из ${b} покупателей до первой покупки прошли тест ${Q(k)}. Зови в него тех, кто ещё думает.`], ['arch', (k, a, b) => `Чаще других покупают люди с архетипом ${Q(k)}: ${a} из ${b} покупателей.`]]) {
      const A1 = new Map(), B1 = new Map(); for (const x of T) { if (!x[f]) continue; (A1.get(x[f]) || A1.set(x[f], new Set()).get(x[f])).add(x.uid); if (first.has(x.uid) && x.at <= first.get(x.uid)) (B1.get(x[f]) || B1.set(x[f], new Set()).get(x[f])).add(x.uid); }
      const L = [...B1].map(([k, s]) => [k, s.size, s.size / first.size / (A1.get(k).size / every.size)]).filter(x => x[1] >= 3 && x[2] >= 1.3).sort((a, b) => b[1] * b[2] - a[1] * a[2]); if (L[0]) out.push({ k: 'idea', t: say(L[0][0], L[0][1], first.size) });
    } return out;
  }
  const firstBuy = L => { const m = new Map(); for (const x of L) if (x.uid && !x.gift && x.st !== 'no' && (!m.has(x.uid) || m.get(x.uid) > x.at)) m.set(x.uid, x.at); return m; };

  function insights(S, C, P, X, days) {
    const out = [], put = x => x && out.push(x), now = Date.now(), n = C.length;
    const late = X.open.filter(x => x.st === 'wait' && now - x.at > DAY).length; if (late) put({ k: 'warn', t: `${late} ${plural(late, 'ждёт', 'ждут', 'ждут')} твоего ответа дольше суток.`, go: S.tab });
    if (S.id === 'tests') { const u = waitOf(S); if (u) put({ k: 'warn', t: `${u} ${plural(u, 'тест ещё не просмотрен', 'теста ещё не просмотрены', 'тестов ещё не просмотрены')}.`, go: 'tests' }); }
    put(growth(n, P.length, days, S.w));
    const W = X.what, rise = W.filter(([, a, b]) => b && a - b >= 3 && a >= b * 2)[0], up = rise && P.length >= 5; if (!(up && rise === W[0]) && n >= 5 && W.length > 1 && W[0][1] / n >= .25) put({ k: 'idea', t: `Чаще всего: ${Q(W[0][0])}, ${W[0][1]} из ${n}.` });
    if (up) put({ k: 'up', t: `Набирает силу ${Q(rise[0])}: было ${rise[2]}, стало ${rise[1]}.` });
    const p = peak(X); if (p) put({ k: 'idea', t: `Чаще всего приходят с ${p.h}:00 до ${(p.h + 3) % 24}:00 (${p.n} из ${p.all}). Из дней недели заметнее всех ${DOW[p.d]} (${p.dn}).` });
    if (S.g === 'sale') {
      const c = count(C.filter(x => x.uid && !x.gift && x.st !== 'no'), x => x.uid), r = c.filter(x => x[1] > 1).length; if (c.length >= 5) put({ k: r / c.length >= .2 ? 'up' : 'flat', t: r ? `Возвращаются: ${r} из ${c.length} ${plural(c.length, 'покупателя', 'покупателей', 'покупателей')} взяли здесь больше одного раза.` : `Из ${c.length} покупателей никто пока не вернулся за второй покупкой.` });
      const cl = C.filter(x => x.st === 'ok' || x.st === 'no'), no = cl.filter(x => x.st === 'no').length; if (cl.length >= 5 && no / cl.length >= .3) put({ k: 'dn', t: `${no} из ${cl.length} закрытых не состоялись. Стоит написать этим людям и узнать, что остановило.`, go: S.tab });
      const g = C.filter(x => x.gift).length; if (g >= 3 && g < n) put({ k: 'flat', t: `Подарены или выпали из боксов: ${g} из ${n}.` });
      before(firstBuy(C)).forEach(put);
    }
    const sp = C.filter(x => x.end && x.end > x.at).map(x => (x.end - x.at) / 36e5); if (sp.length >= 4) put({ k: 'flat', t: `Обычно закрываются ${hourText(med(sp))}.` });
    if (S.id === 'tests') {
      const c = C.filter(x => x.contact).length, av = n ? c / n : 0, L = W.map(([k, a]) => [k, a, C.filter(x => x.what === k && x.contact).length]).filter(x => x[1] >= 5).sort((a, b) => b[2] / b[1] - a[2] / a[1]); if (n >= 10 && L.length > 1 && L[0][2] / L[0][1] >= av * 1.25 && L[0][2] >= 3) put({ k: 'idea', t: `После теста ${Q(L[0][0])} контакт оставляют чаще: ${L[0][2]} из ${L[0][1]}, а в среднем ${Math.round(av * 100)}%.` });
      const F = W.map(([k, a]) => [k, a, C.filter(x => x.what === k).reduce((s, x) => s + (x.free || 0), 0) / a]).filter(x => x[1] >= 5).sort((a, b) => a[2] - b[2]); if (F.length > 1) put({ k: 'idea', t: `Меньше всего свободы люди показывают в теме ${Q(F[0][0])}: в среднем ${Math.round(F[0][2] * 100)}%. Хорошая тема для эфира.` });
    }
    if (S.id === 'people' && n >= 5) { const t = C.filter(x => x.what !== 'Без теста').length; put({ k: t / n >= .6 ? 'up' : 'dn', t: `${t} из ${n} новых аккаунтов уже прошли хотя бы один тест.` }); }
    if (!n) { const l = one1(S); put({ k: 'flat', t: l ? `За ${days} дней ничего нового. Последний раз: ${Math.floor((now - l) / DAY)} ${plural(Math.floor((now - l) / DAY), 'день', 'дня', 'дней')} назад.` : 'Здесь пока ничего не было.' }); }
    return out;
  }
  const one1 = S => { const L = rowsOf(S, 0); return L.length ? L[L.length - 1].at : 0; };

  const deep = (S, tz, days) => {
    const T = span(tz, days), L = rowsOf(S, 0), C = L.filter(x => x.at >= T.start), P = L.filter(x => x.at >= T.prev && x.at < T.start), ser = new Array(days).fill(0), was = new Array(days).fill(0);
    C.forEach(x => { const i = T.idx(x.at); if (i >= 0 && i < days) ser[i]++; }); P.forEach(x => { const i = T.idx(x.at) + days; if (i >= 0 && i < days) was[i]++; });
    const pw = new Map(count(P, x => x.what)), what = count(C, x => x.what).map(([k, n]) => [k, n, pw.get(k) || 0]), open = L.filter(x => x.st === 'wait'), heat = heatOf(C, tz);
    const st = count(C, x => x.st), tops = count(C.filter(x => x.uid), x => x.uid).slice(0, 5).map(([uid, n]) => { const u = one('SELECT id, name, login FROM users WHERE id=?', uid); return u && { uid, name: u.name || u.login, login: u.login, n }; }).filter(Boolean);
    return { id: S.id, n: S.n, tab: S.tab, g: S.g, w: S.w, days, start: T.start, cur: C.length, prev: P.length, total: L.length, wait: waitOf(S), ser, was, what: what.slice(0, 12), more: Math.max(0, what.length - 12), st: Object.fromEntries(st), heat, tops, money: money(C), moneyWas: money(P), pts: C.reduce((a, x) => a + (x.pts || 0), 0), men: new Set(C.filter(x => x.uid).map(x => x.uid)).size,
      ...(S.id === 'tests' ? { withC: C.filter(x => x.contact).length, free: C.length ? C.reduce((a, x) => a + (x.free || 0), 0) / C.length : null } : {}), ins: insights(S, C, P, { what, open, heat }, days), last: C.slice(-6).reverse().map(x => ev(S, x)) };
  };
  const ev = (S, x) => ({ s: S.id, id: x.id, at: x.at, uid: x.uid || null, who: clip(x.who || 'Гость', 60), what: clip(x.title || x.what || '', 140), st: x.st, tab: x.tab || S.tab, ...(S.id === 'tests' ? { nw: !x.viewed, arch: x.arch, free: x.free } : {}), ...(x.money ? { money: x.money } : {}), ...(x.gift ? { gift: 1 } : {}) });

  A('GET', '/api/admin/pult/an/:id', (q, s, a, p) => { const S = Object.hasOwn(by, p.id) && by[p.id]; if (!S) return json(s, 404, { error: 'Такого раздела нет' }); const o = qOf(q); json(s, 200, deep(S, o.tz, o.days)); });
  A('GET', '/api/admin/pult/an', (q, s) => {
    const { tz, days } = qOf(q), T = span(tz, days), sale = [], saleWas = [], heatL = [];
    const list = SEC.map(S => { const L = rowsOf(S, 0), C = L.filter(x => x.at >= T.start), P = L.filter(x => x.at >= T.prev && x.at < T.start), k = Math.min(days, 14), ser = new Array(k).fill(0); C.forEach(x => ser[Math.min(k - 1, Math.floor(T.idx(x.at) * k / days))]++);
      if (S.g === 'sale' && S.sum !== 0) { sale.push(...C.map(x => ({ ...x, s: S.n }))); saleWas.push(...P); S._all = L; } if (S.id !== 'inbox' && S.sum !== 0) heatL.push(...C);
      return { id: S.id, n: S.n, tab: S.tab, g: S.g, w: S.w, cur: C.length, prev: P.length, total: L.length, wait: waitOf(S), ser, money: money(C) }; });
    const G = Object.fromEntries(list.map(x => [x.id, x])), real = sale.filter(x => !x.gift), good = real.filter(x => x.st !== 'no'), days14 = new Array(days).fill(0); real.forEach(x => { const i = T.idx(x.at); if (i >= 0 && i < days) days14[i]++; });
    const everS = SEC.filter(S => S._all).flatMap(S => S._all), first = firstBuy(everS); SEC.forEach(S => delete S._all);
    const ins = [], put = x => x && ins.push(x);
    const wait = list.filter(x => x.wait && x.id !== 'tests' && x.id !== 'inbox').sort((x, y) => y.wait - x.wait); if (wait[0]) put({ k: 'warn', t: `Ждут твоего решения: ${wait.map(x => `${x.n.toLowerCase()} ${x.wait}`).join(', ')}.`, go: wait[0].tab });
    put(growth(real.length, saleWas.filter(x => !x.gift).length, days, ['покупка', 'покупки', 'покупок']));
    const top = count(good, x => x.s); if (good.length >= 5 && top.length > 1) put({ k: 'idea', t: `Больше всего берут в разделе ${Q(top[0][0])}: ${top[0][1]} из ${good.length}.` });
    const rg = one('SELECT COUNT(*) n FROM users').n; if (rg >= 10 && first.size) put({ k: 'flat', t: `Покупали хотя бы раз ${first.size} из ${rg} людей с аккаунтом (${Math.max(1, Math.round(first.size / rg * 100))}%).` });
    const gap = [...first].map(([u, at]) => { const r = one('SELECT at FROM users WHERE id=?', u); return r ? (at - r.at) / 36e5 : -1; }).filter(x => x >= 0); if (gap.length >= 5) put({ k: 'idea', t: `От регистрации до первой покупки обычно проходит ${hourText(med(gap)).replace(/^меньше чем за час$/, 'меньше часа').replace(/^за /, '')}. В это время человеку важнее всего твоё сообщение.` });
    before(first).forEach(put);
    const p = peak({ heat: heatOf(heatL, tz) }); if (p) put({ k: 'idea', t: `Лучшее время для эфира и поста: ${DOW[p.d]}, с ${p.h}:00 до ${(p.h + 3) % 24}:00.` });
    /* люди с несколькими тестами и контактом, которые ещё ничего не брали: им есть что предложить */
    const warm = all("SELECT u.id uid, u.name, u.login, u.contact, COUNT(DISTINCT r.pack) n, MAX(r.at) at FROM users u JOIN results r ON r.user_id=u.id WHERE IFNULL(u.contact,'')<>'' GROUP BY u.id HAVING n>=3 ORDER BY at DESC LIMIT 200").filter(x => !first.has(x.uid)).slice(0, 8);
    json(s, 200, { days, start: T.start, list, sale: days14, sales: real.length, salesWas: saleWas.filter(x => !x.gift).length, money: money(sale), moneyWas: money(saleWas), men: G.people.cur, ins, warm });
  });

  A('GET', '/api/admin/pult/home', (q, s) => {
    const { tz } = qOf(q), d0 = day0(tz), y = Date.now() - DAY, from = d0 - 13 * DAY, feed = [], T = {}, W = {}, week = [], n = { t: 0, y: 0 };
    for (const S of SEC) {
      const L = rowsOf(S, from), k = [L.filter(x => x.at >= d0).length, L.filter(x => x.at >= d0 - DAY && x.at < y).length]; T[S.id] = k; W[S.id] = waitOf(S);
      if (S.g === 'sale' && S.sum !== 0) { const R = L.filter(x => !x.gift); week.push(...R.filter(x => x.at >= d0 - 6 * DAY)); n.t += R.filter(x => x.at >= d0).length; n.y += R.filter(x => x.at >= d0 - DAY && x.at < y).length; }
      /* заявка о заказе уже видна самим заказом, поэтому из заявок берём только сообщения и доступ */
      if (S.sum !== 0 && S.id !== 'game') feed.push(...(S.id === 'inbox' ? L.filter(x => ['say', 'access'].includes(x.kind)) : L).slice(-30).map(x => ev(S, x)));
    }
    json(s, 200, { today: T, buy: n, wait: W, week: { n: week.length, money: money(week) }, access: one('SELECT COUNT(*) n FROM recovery WHERE done=0').n, online: one('SELECT COUNT(*) n FROM users WHERE seen>=?', Date.now() - 6e5).n, feed: feed.sort((a, b) => b.at - a.at).slice(0, 60), names: Object.fromEntries(SEC.map(x => [x.id, x.n])) });
  });

  A('POST', '/api/admin/pult/seen', async (q, s) => { const b = await body(q, 1e3); if (b.all) run('UPDATE results SET viewed=1 WHERE viewed=0'); else run('UPDATE results SET viewed=1 WHERE id=?', Math.trunc(+b.id) || 0); json(s, 200, { n: one('SELECT COUNT(*) n FROM results WHERE viewed=0').n }); });

  /* SQLite не сводит регистр кириллицы, поэтому сравниваем сами */
  A('GET', '/api/admin/pult/find', (q, s) => {
    const f = clip(qOf(q).p.get('q'), 60).trim().toLowerCase().replace(/^@/, ''); if (f.length < 2) return json(s, 200, { people: [], rows: [] });
    const hit = (...a) => a.some(x => x && String(x).toLowerCase().includes(f));
    const people = all('SELECT id uid, name, login, contact, email, city, arch FROM users ORDER BY seen DESC').filter(u => hit(u.name, u.login, u.contact, u.email, u.city)).slice(0, 12).map(({ email, ...u }) => u);
    const rows = SEC.filter(S => S.sum !== 0 && !['people', 'fol', 'game', 'map', 'reads', 'dev'].includes(S.id)).flatMap(S => rowsOf(S, 0).filter(x => hit(x.who, x.what, x.title, x.contact, x.arch)).slice(-8).map(x => ev(S, x))).sort((a, b) => b.at - a.at).slice(0, 30);
    json(s, 200, { people, rows });
  });
  A('GET', '/api/admin/pult/person/:uid', (q, s, a, p) => {
    const uid = Math.trunc(+p.uid) || 0, rows = SEC.filter(S => S.sum !== 0 && !['people', 'inbox', 'dev', 'map'].includes(S.id)).flatMap(S => rowsOf(S, 0).filter(x => x.uid === uid).map(x => ({ ...ev(S, x), g: S.g, n: S.n }))).sort((x, y) => y.at - x.at), B = rows.filter(x => x.g === 'sale' && !x.gift && x.st !== 'no');
    let w = null; try { w = one('SELECT energy, resource, state FROM wallet WHERE uid=?', uid) || null; } catch (e) {}
    json(s, 200, { rows: rows.slice(0, 60), buys: B.length, money: money(B), w });
  });
};
