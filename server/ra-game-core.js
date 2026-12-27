/* Игра «Ра» · правила. Чистая логика без ввода-вывода: одна и та же на сервере (комнаты) и в браузере (игра в одиночку и за одним экраном).
   Партия — обычный JSON. Все изменения идут через act() и tick(); каждое событие попадает в g.ev, по ним клиент рисует анимации.

   Поле: 108 клеток = 6 колец (34+26+19+14+9+5) и центр. Кольцо открывает следующее, когда набрано NEED ответов по сути. */
(function (root) {
  'use strict';
  const H = typeof module !== 'undefined' && module.exports ? require('./ra-game-hero') : root.RA_HERO;
  const PHI = (Math.sqrt(5) - 1) / 2; // 0.618…
  const RINGS = [34, 26, 19, 14, 9, 5, 1];
  const NEED = { full: [62, 43, 37, 29, 19, 9, 3], short: [8, 6, 5, 4, 3, 2, 3] };
  const FACES = 13, MAX_PLAYERS = 6;
  const CHAKRA = [
    { n: 'Опора', s: 'Муладхара', c: '#FF4B3E', d: 'зачем мне это на самом деле' },
    { n: 'Желание', s: 'Свадхистана', c: '#FF8A3D', d: 'чего я хочу и что чувствую' },
    { n: 'Сила', s: 'Манипура', c: '#FFC928', d: 'что я могу и где отдаю власть' },
    { n: 'Сердце', s: 'Анахата', c: '#4FD68A', d: 'кого и что я люблю' },
    { n: 'Голос', s: 'Вишудха', c: '#4DB8FF', d: 'какую правду я не говорю' },
    { n: 'Ясность', s: 'Аджна', c: '#7C7BFF', d: 'что я уже вижу' },
    { n: 'Ра', s: 'Сахасрара', c: '#D79BFF', d: 'кем я выхожу отсюда' }
  ];
  /* w — доля клеток на поле; q — вопросы для карточек, у которых нет своих */
  const KIND = {
    aw: { n: 'Осознание', w: 32, c: '#F4D58A', q: [] },
    si: { n: 'Ситуация', w: 14, c: '#9BE0C0', q: ['Когда с тобой было похожее? Что ты сделал?', 'Что в этой ситуации про твой запрос?', 'Как ты хочешь поступить, если это случится завтра?', 'Чему тебя учит такая ситуация?'] },
    pr: { n: 'Преграда', w: 14, c: '#FF8573', q: ['Где это проявляется в твоей жизни?', 'Как эта преграда мешает твоему запросу?', 'От чего тебя защищает эта преграда?', 'Что станет возможным, когда её не будет?'] },
    st: { n: 'Состояние', w: 11, c: '#8FC7FF', q: ['Узнаёшь ли ты здесь себя? В чём именно?', 'Как долго ты в этом состоянии и что его держит?', 'Какое состояние ты бы выбрал вместо этого?'] },
    re: { n: 'Ресурс', w: 12, c: '#7FE3A1', q: ['Где в твоей жизни уже есть этот ресурс?', 'Как он поможет тебе с запросом?', 'Как получить к нему доступ уже сегодня?'] },
    ac: { n: 'Действие', w: 10, c: '#FFB45C', q: ['Как и когда ты это сделаешь?', 'Что изменится после этого действия?', 'Какой свой шаг ты сделаешь в этом духе?'] },
    ne: { n: 'Новость', w: 7, c: '#E6A2FF', q: ['Представь, что это правда. Что ты сделаешь первым делом?', 'Что эта новость меняет в твоём запросе?', 'Какое чувство она вызвала и о чём оно?'] },
    al: { n: 'Алгоритм', w: 4, c: '#B7BEFF', q: ['Примени это к своему запросу.'] },
    im: { n: 'Образ', w: 4, c: '#FFC4DB', q: ['Что ты видишь?'] },
    ra: { n: 'Сигнал радара', w: 0, c: '#5CF2C0', q: [] } // на поле его нет: приходит только с точкой, пойманной в космосе
  };
  /* первый круг проверяет сам запрос, поэтому каждая карточка на нём привязана к нему */
  const HOOK = ['Зачем тебе то, о чём ты просишь?', 'Из-за чего этот запрос появился?', 'Почему это важно именно тебе?', 'Для чего это в твоей жизни сейчас?', 'Твой ли это запрос?', 'Что стоит за этим запросом на самом деле?', 'Хочется ли что-то в нём уточнить?', 'Что он говорит о тебе?'];

  /* ---------- числа ---------- */
  const sum = n => String(n).split('').reduce((a, b) => a + (+b || 0), 0);
  const red = n => { n = Math.abs(n); while (n > 9) n = sum(n); return n; };
  /* как в RCORE.rd: сознание — день рождения, действие — сумма всей даты */
  function code(ds) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(ds || ''); if (!m) return null;
    const d = +m[1], mo = +m[2], y = +m[3], t = new Date(y, mo - 1, d);
    if (y < 1900 || t > new Date() || t.getMonth() !== mo - 1 || t.getDate() !== d) return null;
    return { L: red(d), R: red(sum(m[1] + m[2] + m[3])) };
  }
  const shadowOf = R => (9 - R) || 13;
  const PERK = {
    1: { n: 'Второй бросок', d: 'Раз на круг можно отложить карточку и бросить кубик ещё раз.', when: 'card' },
    2: { n: 'Другая глубина', d: 'Раз на круг можно заменить карточку другой того же вида.', when: 'card' },
    3: { n: 'Зов радара', d: 'Раз на круг можно самому вызвать точку на радаре.', when: 'roll' }
  };
  const perkOf = L => PERK[(L - 1) % 3 + 1];

  /* ---------- случайность ----------
     Шаг золотого сечения x → x + φ⁻¹ (так растения раскладывают листья) поверх свежей случайности и жеста человека:
     как долго он держал кубик. Равномерность сохраняется, предсказать бросок нельзя. */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; };
  function rnd(g, gesture) {
    g.n = (g.n || 0) + 1;
    let e; try { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); e = a[0] / 4294967296; } catch (x) { e = Math.random(); }
    return (e + hash(gesture == null ? '' : gesture) / 4294967296 + g.n * PHI) % 1;
  }
  const pick = (g, a) => a[Math.floor(rnd(g) * a.length)];

  /* ---------- поле ---------- */
  function makeBoard(g) { // виды клеток чередуются равномерно, начало сдвигается от партии к партии
    const K = Object.keys(KIND).filter(k => KIND[k].w), W = K.reduce((s, k) => s + KIND[k].w, 0), acc = {}; K.forEach(k => acc[k] = rnd(g) * W);
    return RINGS.map((n, r) => r === 6 ? ['aw'] : Array.from({ length: n }, () => { let b = K[0]; K.forEach(k => { acc[k] += KIND[k].w; if (acc[k] > acc[b]) b = k; }); acc[b] -= W; return b; }));
  }
  /* ---------- песочные часы ----------
     Только в сетевой партии, где ждут другие: 33 секунды на бросок и на выбор стороны, 66 на каждый вопрос карточки.
     SPAN — сколько вопросов на самом деле внутри алгоритма; GAMES — сколько мини-игр у сигнала радара. */
  const TURN = 33e3, ASK = 66e3, GRACE = 2500, SPAN = { al1: 4, al2: 4, al3: 4, al4: 3, al5: 2, al6: 3, al7: 3, al8: 4, al9: 3, al10: 2, al11: 3, al12: 3, al13: 3, al14: 3 }, GAMES = 12, WATCH = 13;
  const span = c => c.k === 'ra' ? 2 : SPAN[c.id] || Math.min(4, Math.max(1, (c.q || []).length));
  const live = g => g.players.filter(p => !p.done && !p.away);
  function arm(g, now, still) { // still — рядом никого, кто ждал бы: часы не идут
    const on = g.net && !still && ['roll', 'dir', 'card'].includes(g.phase) && live(g).length > 1; if (!on) { const had = !!g.dl; g.dl = 0; g.dlk = ''; return had; }
    const p = active(g), k = [g.turn, g.phase, p.ring, p.log.length, g.phase === 'card' ? g.card.id : ''].join(); if (g.dlk === k && g.dl) return false;
    g.dlk = k; g.dls = g.phase === 'card' ? ASK * span(g.card) + ((p.mods || {}).clk || 0) + (p.R === 4 ? 11e3 : 0) : TURN; g.dl = now + g.dls + (g.phase === 'card' ? (g.card.why === 'ping' ? 2e3 : 7e3) : g.phase === 'dir' ? 4500 : 1500); return true; // запас на полёт кубика и фигурки
  }
  const fail = m => { throw Object.assign(new Error(m), { game: true }); };
  const emit = (g, t, d) => { g.ev.push({ ...d, t, q: ++g.en }); if (g.ev.length > 60) g.ev.splice(0, g.ev.length - 60); };
  const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);

  function create({ code: id, mode, path, host, now }) {
    const g = { id, mode: mode === 'team' ? 'team' : 'solo', path: NEED[path] ? path : 'full', host: host || '', at: now, v: 1, n: 0, en: 0, ev: [], phase: 'lobby', turn: 0, players: [], card: null, die: 0, ping: null, pingN: 0, star: null, starN: 0, asks: [] };
    g.board = makeBoard(g); g.start = Math.floor(rnd(g) * RINGS[0]); return g;
  }
  function addPlayer(g, p, mid) { // p.hx — что герой принёс из профиля: уровень, сияние, навыки; // mid — все игроки проголосовали за то, чтобы впустить его в идущую партию
    const c = p.ds ? code(p.ds) : p.L && p.R ? { L: p.L, R: p.R } : null; if (!c) fail('Проверь дату рождения: ДД.ММ.ГГГГ');
    const hero = clip(p.hero, 24), req = clip(p.request, 400);
    if (!hero) fail('Дай имя своему персонажу'); if (!weigh(req).ok) fail('Напиши запрос хотя бы одним предложением');
    const o = { id: p.id, name: clip(p.name, 40) || hero, hero, g: p.g === 'f' ? 'f' : 'm', L: c.L, R: c.R, request: req, reqs: [{ at: 0, text: req }], ring: 0, pos: g.start, gate: true, dir: 0, got: [0, 0, 0, 0, 0, 0, 0], turns: 0, perk: true, seen: [], log: [], done: false, away: false };
    fit(g, o, p.hx);
    const i = g.players.findIndex(x => x.id === p.id);
    if (i >= 0) { if (g.phase !== 'lobby') fail('Партия уже идёт'); g.players[i] = o; }
    else { if (g.phase !== 'lobby' && !mid) fail('Партия уже началась'); if (g.players.length >= MAX_PLAYERS) fail('В комнате уже 6 игроков'); g.players.push(o); }
    g.v++; return o;
  }
  /* роль, способности и право подсветить. Дописывается и тем, кто сел в партию до их появления */
  function fit(g, p, hx) {
    if (hx) { p.lv = hx.lv; p.look = hx.look; p.mods = hx.mods; } p.mods = p.mods || {};
    if (!p.role) { p.role = H.roleOf(p.request, p.R); p.ab = [0, 1, 2].map(i => p.turns + (p.mods.ready ? 0 : i)); p.la = (g.tt || 0) + 2 + Math.floor(rnd(g) * 3); p.inbox = []; }
    if (p.mods.perk && p.perk === true) p.perk = 1 + p.mods.perk; return p;
  }
  const best = (g, k) => g.players.reduce((m, p) => Math.max(m, !p.away && p.mods && p.mods[k] || 0), 0);
  function start(g, now) { if (g.phase !== 'lobby') fail('Партия уже идёт'); if (!g.players.length) fail('Нужен хотя бы один игрок'); g.phase = 'roll'; g.turn = 0; g.t0 = now; nextPing(g, now); emit(g, 'start', { cell: g.start }); g.v++; }

  /* ---------- точка на радаре ----------
     Паузы — как между каплями дождя (показательное распределение), место — по золотому углу 137,5°. */
  function nextPing(g, now) { g.pingAt = now + Math.min(150e3, 28e3 - Math.log(1 - rnd(g)) * 42e3) * (best(g, 'often') ? .7 : 1); }
  function showPing(g, now, extra) {
    const cur = g.players[g.turn], long = g.players.length === 1 && cur && perkOf(cur.L) === PERK[3]; g.pingN++;
    const a = (g.pingN + hash(g.id) % 97) * 2.399963, k = ((g.pingN * PHI) % 1);
    g.ping = { id: g.pingN, a: a % (Math.PI * 2), k: Math.sqrt(.06 + k * .9), at: now, until: now + (extra ? 13e3 : (long ? 10e3 : 8e3) + rnd(g) * 5e3) + best(g, 'ping') };
    emit(g, 'ping', { id: g.pingN }); g.v++;
  }
  /* Звезда с инсайтом: летит у всех сразу, достаётся тому, кто первым её коснулся. n указывает на текст, он выбирается на экране */
  const nextStar = (g, now) => { g.starAt = now + 24e3 + Math.min(80e3, -Math.log(1 - rnd(g)) * 34e3); };
  const showStar = (g, now) => { g.star = { id: ++g.starN, s: rnd(g), at: now, until: now + 21e3 + best(g, 'star') }; };
  function tick(g, now, still) {
    g.players.forEach(p => p.role || fit(g, p));
    if (g.phase === 'done' && g.asks && g.asks.length) { g.asks = []; g.v++; return true; }
    if (g.phase === 'lobby' || g.phase === 'done') return false;
    if (g.net) { const gone = now - (g.tk || 0) > 12e3; g.tk = now; if (gone && g.dl) { g.dl = now + g.dls; g.v++; return true; } } // комнату никто не открывал: время не идёт
    if (arm(g, now, still)) { g.v++; return true; }
    if (g.dl && now > g.dl + GRACE) { late(g, now); arm(g, now, still); g.v++; return true; }
    if (g.asks && g.asks.some(x => now > x.until)) { const x = g.asks.find(y => now > y.until); g.asks = g.asks.filter(y => y !== x); emit(g, 'asked', { id: x.id, name: x.name, ok: false, why: 'time' }); g.v++; return true; }
    if (!g.starAt) nextStar(g, now); if (g.star && now > g.star.until) { g.star = null; nextStar(g, now); g.v++; return true; }
    if (!g.star && now > g.starAt) { showStar(g, now); g.v++; return true; }
    if (g.ping && now > g.ping.until) { g.ping = null; nextPing(g, now); g.v++; return true; }
    if (!g.ping && g.phase === 'roll' && now > (g.pingAt || 0)) { showPing(g, now); return true; }
    return false;
  }

  /* ---------- карточки ---------- */
  function draw(g, p, kind, cards, why, now) {
    const ring = p.ring; let pool = cards.filter(c => c.k === kind && (ring === 6 ? c.r === 7 : c.r !== 7 || kind === 'si'));
    let fresh = pool.filter(c => !p.seen.includes(c.id)); if (!fresh.length) { const ids = new Set(pool.map(c => c.id)); p.seen = p.seen.filter(x => !ids.has(x)); fresh = pool; }
    const near = fresh.filter(c => c.r === ring + 1), c = pick(g, near.length ? near : fresh); p.seen.push(c.id);
    const qs = c.q && c.q.length ? c.q : KIND[kind].q.length ? [pick(g, KIND[kind].q)] : [];
    g.card = { id: c.id, k: kind, p: p.id, q: qs, hook: ring === 0 && kind !== 'al' ? pick(g, HOOK) : '', why: why || '', x2: why === 'power', at: now };
    g.phase = 'card'; emit(g, 'card', { p: p.id, id: c.id });
  }

  /* Сигнал радара: мини-игра вместо обычной карточки. Игры не повторяются, пока человек не встретит все */
  function signal(g, p, now) {
    p.games = (p.games || []).length >= GAMES ? [] : p.games || []; const n = pick(g, Array.from({ length: GAMES }, (_, i) => i).filter(i => !p.games.includes(i))); p.games.push(n);
    g.card = { id: 'ra' + n, k: 'ra', p: p.id, q: [], hook: '', why: 'ping', x2: false, at: now, game: n }; g.phase = 'card'; emit(g, 'card', { p: p.id, id: g.card.id });
  }

  /* Ответ засчитан, если это осмысленная фраза. В суть не лезем: важно, чтобы человек подумал и написал. */
  const EMPTY = /^(я\s+)?(не\s*знаю|незнаю|не\s*понял[аи]?|не\s*понимаю|хз|хуй\s*(его\s*)?знает|без\s*понятия|ничего(\s*не\s*(пришло|приходит).*)?|нет(\s*ответа)?|да|ок|окей|норм(ально)?|пропус(к|каю)|прочерк|потом|никак|не\s*скажу|сложно\s*сказать|затрудняюсь.*|даже\s*не\s*знаю|тест|test|asdf.*)(\s+(что|как)\s+(ответить|сказать|написать))?[\s.!?…)]*$/i;
  function weigh(text, prev) {
    const s = clip(text, 2000), low = s.toLowerCase().replace(/ё/g, 'е');
    const no = why => ({ ok: false, why });
    if (!/[a-zа-я0-9]/i.test(low)) return no('Пусто или прочерк');
    if (EMPTY.test(low)) return no('Это пока не ответ');
    const words = low.match(/[a-zа-я]+/g) || [], letters = words.join('');
    if (words.length < 2 || letters.length < 9) return no('Слишком коротко: напиши хотя бы одну фразу');
    const v = (letters.match(/[аеиоуыэюяaeiouy]/g) || []).length / letters.length;
    if (v < .22 || v > .72 || /(.)\1{3,}/.test(low) || /(йцук|фыва|ячсм|qwer|asdf|zxcv|олдж)/.test(letters) || words.some(w => w.length > 28)) return no('Похоже на случайный набор букв');
    if (words.length > 3 && new Set(words).size / words.length < .45) return no('Слова повторяются');
    if (prev && prev.some(x => x.toLowerCase().replace(/ё/g, 'е').trim() === low)) return no('Такой ответ уже был');
    return { ok: true, why: '' };
  }

  /* ---------- ход ---------- */
  const need = (g, p) => NEED[g.path][p.ring];
  const canUp = (g, p) => p.ring < 6 && p.got[p.ring] >= need(g, p);
  const active = g => g.players[g.turn];
  const target = (p, n, dir) => { const N = RINGS[p.ring], k = p.gate ? n - 1 : n; return (((p.pos + dir * k) % N) + N) % N; };
  function pass(g, now) {
    g.card = null; g.die = 0; const N = g.players.length;
    if (g.players.every(p => p.done || p.away)) { g.phase = 'done'; g.ping = null; emit(g, 'over', {}); return; }
    const b = g.base == null ? g.turn : g.base; g.base = null; // base: карточку или бросок передали другому, а очередь идёт от того, кто передал
    for (let i = 1; i <= N; i++) { const j = (b + i) % N; if (!g.players[j].done && !g.players[j].away) { g.turn = j; break; } }
    g.phase = 'roll'; g.v++;
  }
  function move(g, p, dir, cards, now) {
    const n = g.die, from = p.pos, gate = p.gate; p.pos = target(p, n, dir); p.gate = false; p.dir = dir;
    emit(g, 'move', { p: p.id, from, to: p.pos, dir, ring: p.ring, n: gate ? n - 1 : n });
    const power = n === p.R || p.R === 7 && n === 13, shade = !power && n === shadowOf(p.R), sh = shade && p.sh; if (sh) p.sh = 0; if (p.R === 5 && p.turns % 5 === 4) p.dir = 0;
    draw(g, p, sh ? 're' : shade ? 'pr' : g.board[p.ring][p.pos], cards, power ? 'power' : sh ? 'shield' : shade ? 'shadow' : '', now);
  }
  /* Время вышло: ход уходит дальше, а карточка остаётся у игрока, её можно дописать как дополнительную грань */
  function late(g, now) {
    const p = active(g); if (g.phase === 'card') { const c = g.card; p.late = { id: c.id, k: c.k, q: c.hook ? [...c.q, c.hook] : c.q, game: c.game }; p.log.push({ c: c.id, k: c.k, r: p.ring, q: p.late.q, a: '', ok: false, at: now, t: ++p.turns, w: 'late' }); }
    emit(g, 'late', { p: p.id, card: g.phase === 'card' }); pass(g, now);
  }
  /* Дополнительные грани: свой ответ на чужую карточку, пойманная звезда, мини-игра, вопрос. Счёт круга не меняют, в «Путь» и итог попадают */
  const EXTRA = ['side', 'star', 'game', 'ask', 'late', 'fin', 'role', 'gift', 'lvl'];
  function extra(g, p, a, now) {
    if (!EXTRA.includes(a.k)) fail('Неизвестная запись'); const q = clip(a.q, 300), s = clip(a.text, 1200); if (!q && !s) fail('Пусто'); p.ex = p.ex || []; if (p.ex.length > 299) fail('Дневник уже полон');
    p.ex.push({ k: a.k, c: clip(a.c, 12), q, a: s, r: p.ring, at: now }); if (a.k === 'late') p.late = null;
    if (a.k === 'gift') { const x = (p.inbox || []).find(y => y.id === a.c); if (!x) fail('На этот вопрос ты уже ответил'); p.inbox = p.inbox.filter(y => y !== x); p.ex[p.ex.length - 1].from = x.from; emit(g, 'told', { p: x.from, by: p.id, q: x.q, text: s.slice(0, 400) }); }
    const good = weigh(s).ok; if (a.k === 'side' && good) { p.sides = (p.sides || 0) + 1; if (p.R === 2 && p.sides % 3 === 0) point(g, p); const c = g.card; if (g.phase === 'card' && c.pair === p.id && c.id === a.c) { c.pair = ''; point(g, p); point(g, active(g)); emit(g, 'paired', { p: p.id, by: c.p }); } }
    emit(g, 'extra', { p: p.id, k: a.k }); g.v++; return g;
  }
  /* ответ в круг сверх хода. Центр так не пройти: там отвечают только сами */
  function point(g, p) { if (p.done || p.ring > 5) return false; const was = canUp(g, p); p.got[p.ring]++; if (!was && canUp(g, p)) emit(g, 'open', { p: p.id, ring: p.ring }); return true; }

  /* ---------- способности и траты ----------
     Одна и та же дверь для способностей роли, трат из запасов и даров. o: to — кому, q — свой текст вопроса */
  const WHEN = { hand: 'card', swap: 'card', kind: 'card', fear: 'card', x2: 'card', pair: 'card', again: 'card', give: 'roll', turn: 'roll', mine: 'roll', ping: 'roll' }, WHO = ['hand', 'give', 'ask', 'pair', 'gift'];
  function effect(g, p, e, o, now, cards) {
    const [k, arg] = e.split(':'), my = active(g) === p, w = WHEN[k]; if (w && (!my || g.phase !== w)) fail(w === 'card' ? 'Это работает, когда у тебя открыта карточка' : 'Это работает в твой ход, до броска');
    if (['hand', 'swap', 'kind', 'fear', 'x2', 'pair', 'again'].includes(k) && g.card.why === 'ping') fail('Сигнал радара так не изменить'); if (['hand', 'swap', 'kind', 'fear', 'mine', 'turn', 'ping', 'give'].includes(k) && p.ring === 6) fail('В центре это не работает');
    let t = null; if (WHO.includes(k)) { t = g.players.find(x => x.id === o.to); if (!t || t === p) fail('Выбери, кому'); if (t.away || t.done && k !== 'ask') fail('Этот игрок сейчас не в пути'); if (o.on && !o.on.includes(t.id)) fail('Этот игрок сейчас не на связи'); }
    if (k === 'hand' || k === 'give') { if (t.hit != null && (g.tt || 0) - t.hit < g.players.length) fail(`${t.hero} уже отвечал за других. Дай передышку`); if (k === 'hand' && t.ring === 6) fail('Игрок уже в центре'); t.hit = g.tt || 0; }
    const i = g.players.indexOf(p), N = g.players.length;
    switch (k) {
      case 'hand': g.base = i; g.turn = g.players.indexOf(t); Object.assign(g.card, { p: t.id, why: 'hand', by: p.id, at: now, x2: false, pair: '', again: false }); break;
      case 'give': g.base = (i + N - 1) % N; g.turn = g.players.indexOf(t); g.ping = null; nextPing(g, now); break;
      case 'ask': case 'self': { const x = t || p, q = clip(o.q, 220) || pick(g, H.ROLES[p.role].q); if ((x.inbox = x.inbox || []).length > 4) fail('У игрока уже пять вопросов без ответа'); g.qn = (g.qn || 0) + 1; x.inbox.push({ id: 'q' + g.qn, from: p.id, q, at: now }); break; }
      case 'pair': g.card.pair = t.id; break;
      case 'gift': if (t.ring === 6 || !point(g, t)) fail('Игрок уже в центре'); break;
      case 'swap': case 'kind': case 'fear': { const c = g.card, x2 = c.x2 || k === 'fear', kind = k === 'swap' ? c.k : k === 'fear' ? 'pr' : arg; draw(g, p, kind, cards, k === 'fear' ? 'fear' : c.why, now); Object.assign(g.card, { x2, again: c.again, by: c.by }); break; }
      case 'x2': if (g.card.x2) fail('Этот ответ уже считается за два'); g.card.x2 = true; break;
      case 'again': if (g.card.again) fail('Ещё один ход уже твой'); g.card.again = true; break;
      case 'shield': if (p.sh) fail('Щит уже с тобой'); p.sh = 1; break;
      case 'time': if (!g.dl) fail('Часы сейчас не идут'); g.dl += TURN; g.dls += TURN; break;
      case 'turn': if (!p.dir) fail('Направление ты и так сейчас выберешь'); p.dir = 0; break;
      case 'mine': if (p.fix) fail('Твоё число уже ждёт броска'); p.fix = 1; break;
      case 'ping': if (g.ping) fail('Сигнал уже летит'); showPing(g, now, true); break;
      case 'star': if (g.star) fail('Звезда уже летит'); showStar(g, now); break;
      case 'full': p.ab = p.ab.map(() => p.turns); break;
      case 'lamp': if ((g.tt || 0) >= p.la) fail('Подсветить можно уже сейчас'); p.la = g.tt || 0; break;
      default: fail('Неизвестное действие');
    }
  }
  const ready = (p, i) => Math.max(0, ((p.ab || [])[i] || 0) - p.turns);
  function ability(g, p, a, now, cards) {
    const i = +a.i, x = H.abil(p.role, i, g.players.filter(y => !y.away).length < 2); if (!x) fail('Такой способности нет'); if (p.done) fail('Ты уже в центре'); const n = ready(p, i); if (n) fail(`Вернётся через ${n} ${n === 1 ? 'твой ход' : n < 5 ? 'твоих хода' : 'твоих ходов'}`);
    const to = a.to; effect(g, p, x.e, a, now, cards); p.ab[i] = p.turns + Math.max(2, x.cd - (p.mods.cd || 0)); emit(g, 'ab', { p: p.id, i, e: x.e, n: x.n, to: WHO.includes(x.e) ? to : undefined }); g.v++; return g;
  }

  /* ---------- «Подсветить» ----------
     Слова одного игрока об ответе другого. Право возвращается через 7, 9 или 10 ответов партии: каждый раз по-разному. Принять подсветку решает тот, кому она адресована */
  const lamp = (g, p) => g.phase === 'done' ? 0 : Math.max(0, (p.la || 0) - (g.tt || 0));
  function light(g, p, a, now) {
    const t = g.players.find(x => x.id === a.to), s = clip(a.text, 400); if (!t) fail('Выбери, кого подсветить'); if (s.length < 3) fail('Напиши хотя бы пару слов'); const n = lamp(g, p); if (n) fail(`Подсветить можно через ${n} ${n === 1 ? 'ответ' : n < 5 ? 'ответа' : 'ответов'}`);
    g.lights = g.lights || []; if (g.lights.filter(x => x.from === p.id).length > 59) fail('В этой партии подсветок уже достаточно'); g.ln = (g.ln || 0) + 1; g.lights.push({ id: g.ln, from: p.id, to: t.id, q: clip(a.q, 240), a: clip(a.a, 300), text: s, at: now, yes: t === p ? true : null });
    p.la = (g.tt || 0) + Math.max(3, pick(g, [7, 9, 10]) - (p.mods.light || 0) - (p.R === 6 ? 2 : 0)); emit(g, 'light', { p: p.id, to: t.id, id: g.ln, text: s.slice(0, 200) }); g.v++; return g;
  }
  function lit(g, p, a) { const x = (g.lights || []).find(y => y.id === a.id && y.to === p.id); if (!x) fail('Такой подсветки нет'); if (x.yes != null) fail('Ты уже решил'); x.yes = !!a.yes; emit(g, 'lit', { p: p.id, from: x.from, id: x.id, yes: x.yes }); g.v++; return g; }
  /* ---------- зритель просится в игру ---------- */
  function ask(g, u, now) {
    if (g.phase === 'lobby' || g.phase === 'done') fail('Сейчас войти нельзя'); g.asks = g.asks || []; if (g.players.some(p => p.id === u.id)) fail('Ты уже в игре'); if (g.players.length >= MAX_PLAYERS) fail('В игре уже 6 человек'); if (g.asks.some(x => x.id === u.id)) fail('Просьба уже отправлена'); if (g.asks.length > 4) fail('Сейчас просятся другие. Попробуй через минуту');
    const c = code(u.ds); if (!c) fail('Проверь дату рождения: ДД.ММ.ГГГГ'); const hero = clip(u.hero, 24), request = clip(u.request, 400); if (!hero) fail('Дай имя своему персонажу'); if (!weigh(request).ok) fail('Напиши запрос хотя бы одним предложением');
    g.asks.push({ id: u.id, name: clip(u.name, 40), hero, g: u.g === 'f' ? 'f' : 'm', L: c.L, R: c.R, request, at: now, until: now + 120e3, yes: [] }); emit(g, 'ask', { id: u.id, name: clip(u.name, 40) }); g.v++; return g;
  }
  function vote(g, pid, id, yes, voters) { // voters — игроки, которые сейчас на связи: решают все они
    const x = (g.asks || []).find(y => y.id === id); if (!x) fail('Голосование уже закончилось'); if (!g.players.some(p => p.id === pid)) fail('Голосуют только игроки');
    if (!yes) { g.asks = g.asks.filter(y => y !== x); emit(g, 'asked', { id, name: x.name, ok: false }); g.v++; return g; }
    if (!x.yes.includes(pid)) x.yes.push(pid); if (voters.every(v => x.yes.includes(v))) { g.asks = g.asks.filter(y => y !== x); if (g.players.length >= MAX_PLAYERS) fail('В игре уже 6 человек'); addPlayer(g, x, true); emit(g, 'asked', { id, name: x.hero, ok: true }); } g.v++; return g;
  }
  function record(g, p, text, ok, now, raw) {
    const c = g.card; p.log.push({ n: c.why === 'ping' || c.by || p.ring === 6 ? undefined : g.die, s: raw || undefined, ms: c.at ? now - c.at : undefined, c: c.id, k: c.k, r: p.ring, q: c.hook ? [...c.q, c.hook] : c.q, a: text, ok, at: now, t: ++p.turns, w: c.why || undefined });
    g.tt = (g.tt || 0) + 1; const nth = p.log.filter(x => x.ok).length;
    if (ok) p.got[p.ring] += c.x2 || p.R === 1 && !p.got[p.ring] && p.ring < 6 || p.R === 8 && nth % 8 === 0 || p.R === 9 && c.why === 'shadow' ? 2 : 1;
    if (ok && p.R === 3 && !g.star && (text.match(/\S+/g) || []).length > 32) showStar(g, now);
    emit(g, 'answer', { p: p.id, id: c.id, ok, text: text.slice(0, 600) });
  }
  function act(g, pid, a, now, cards) {
    a = a || {}; const p = g.players.find(x => x.id === pid); if (!p) fail('Ты не в этой партии'); g.players.forEach(x => x.role || fit(g, x));
    if (a.t === 'request') { const s = clip(a.text, 400); if (!weigh(s).ok) fail('Напиши запрос хотя бы одним предложением'); if (s !== p.request) { p.request = s; p.reqs.push({ at: p.turns, ring: p.ring, text: s }); emit(g, 'request', { p: pid, text: s }); g.v++; } return g; }
    if (a.t === 'leave') { if (g.phase === 'lobby') { g.players = g.players.filter(x => x.id !== pid); g.v++; return g; } const mine = active(g) === p; p.away = true; if (mine) pass(g, now); g.v++; return g; }
    if (a.t === 'back') { p.away = false; if (g.phase === 'done' && !p.done) { g.phase = 'roll'; g.turn = g.players.indexOf(p); } g.v++; return g; }
    if (a.t === 'extra') { if (g.phase === 'lobby') fail('Партия ещё не началась'); return extra(g, p, a, now); }
    if (a.t === 'light' || a.t === 'lit') { if (g.phase === 'lobby') fail('Партия ещё не началась'); return a.t === 'light' ? light(g, p, a, now) : lit(g, p, a); }
    if (g.phase === 'lobby') fail('Партия ещё не началась'); if (g.phase === 'done') fail('Партия окончена');
    if (a.t === 'pass') { if (pid !== g.host) fail('Пропустить ход может только создатель комнаты'); emit(g, 'pass', { p: active(g).id }); pass(g, now); arm(g, now); return g; }
    if (a.t === 'star') { if (!g.star || g.star.id !== a.id) fail('Звезду уже поймали'); const n = g.star.id * 7 + hash(g.id + g.star.id) % 997; g.star = null; nextStar(g, now); emit(g, 'star', { p: pid, n }); g.v++; return g; }
    if (a.t === 'ab') { ability(g, p, a, now, cards); arm(g, now); return g; }
    if (active(g) !== p) fail('Сейчас ходит другой игрок');
    const perk = perkOf(p.L);
    switch (a.t) {
      case 'roll': {
        if (g.phase !== 'roll') fail('Сначала закончи карточку'); g.ping = null; nextPing(g, now);
        if (p.ring === 6) { draw(g, p, 'aw', cards, '', now); break; }
        g.die = p.fix ? p.R : 1 + Math.floor(rnd(g, a.e) * FACES); p.fix = 0; emit(g, 'roll', { p: pid, n: g.die, s: [rnd(g), rnd(g)] });
        if (!p.dir) g.phase = 'dir'; else move(g, p, p.dir, cards, now); break; }
      case 'dir': if (g.phase !== 'dir') fail('Направление уже выбрано'); if (a.d !== 1 && a.d !== -1) fail('Нет такого направления'); move(g, p, a.d, cards, now); break;
      case 'answer': case 'skip': {
        if (g.phase !== 'card') fail('Карточки нет'); const text = a.t === 'skip' ? '' : clip(a.text, 2000), raw = a.t === 'skip' ? '' : clip(a.raw, 2000), ok = a.t === 'answer' && weigh(raw || text, p.log.filter(x => x.ok).map(x => x.s || x.a)).ok, /* raw — только слова человека, без подписей полей */ bonus = g.card.why === 'ping' || g.card.again;
        const was = canUp(g, p); record(g, p, text, ok, now, raw !== text ? raw : '');
        if (!was && canUp(g, p)) emit(g, 'open', { p: pid, ring: p.ring });
        if (p.ring === 6 && p.got[6] >= NEED[g.path][6]) { p.done = true; p.endAt = now; emit(g, 'finish', { p: pid }); pass(g, now); break; }
        if (bonus) { g.card = null; g.die = 0; g.phase = 'roll'; } else pass(g, now); break; }
      case 'up': {
        if (g.phase !== 'roll' || !canUp(g, p)) fail('Следующий круг ещё закрыт'); const from = p.pos, a0 = (from + .5) / RINGS[p.ring];
        p.ring++; p.pos = Math.min(RINGS[p.ring] - 1, Math.floor(a0 * RINGS[p.ring])); p.dir = 0; p.gate = false; p.perk = 1 + (p.mods.perk || 0); emit(g, 'up', { p: pid, ring: p.ring, from, to: p.pos }); break; }
      case 'ping': {
        if (g.phase !== 'roll') fail('Точку можно поймать до броска'); if (!g.ping || g.ping.id !== a.id || now > g.ping.until + 1500) fail('Точка уже погасла');
        g.ping = null; nextPing(g, now); if (p.ring === 6) fail('В центре точек нет'); emit(g, 'catch', { p: pid }); signal(g, p, now); break; }
      case 'perk': {
        if (!p.perk) fail('На этом круге дар уже использован'); if (g.phase !== perk.when || p.ring === 6) fail('Сейчас дар не нужен'); if (perk === PERK[1] && (g.card.why === 'ping' || g.card.by)) fail('Эту карточку дал не кубик, её нельзя отложить'); p.perk = +p.perk - 1; emit(g, 'perk', { p: pid });
        if (perk === PERK[1]) { g.card = null; g.die = 1 + Math.floor(rnd(g, a.e) * FACES); emit(g, 'roll', { p: pid, n: g.die, s: [rnd(g), rnd(g)] }); g.phase = 'dir'; if (p.dir) move(g, p, p.dir, cards, now); }
        else if (perk === PERK[2]) draw(g, p, g.card.k, cards, g.card.why, now); else showPing(g, now, true); break; }
      default: fail('Неизвестное действие');
    }
    arm(g, now); g.v++; return g;
  }

  /* ---------- итог ----------
     Собирается только из слов самого игрока: вопросы уже не важны, важны ответы. */
  const THEME = [
    ['Отношения', /отношен|любов|любл|муж|жен[аеуы]|партн|девушк|парн|близост|ревно|расста|развод/g, 'Выбери одного близкого человека и скажи ему на этой неделе то, что ты написал здесь, но не говорил вслух.'],
    ['Деньги и дело', /деньг|денег|доход|зарплат|бизнес|клиент|продаж|работ|проект|карьер|начальник|долг/g, 'Выбери один денежный шаг из своих ответов и поставь ему дату и сумму. Остальные шаги подождут.'],
    ['Страх', /страх|страшн|боюсь|бояз|тревог|тревож|паник|опас/g, 'Возьми самый маленький из своих страхов и проверь его действием в ближайшие три дня. Большие подождут, пока у тебя появится опыт победы.'],
    ['Семья', /мам|пап|отец|отц|родител|сестр|брат|дет[ией]|ребен|ребён|сын|доч|семь/g, 'Отдели своё от семейного: выпиши три правила, которые достались тебе от родителей, и оставь только то, которое выбираешь сам.'],
    ['Тело и силы', /устал|устаю|сон|спать|сплю|здоров|тел[оау]|спорт|энерги|выгор|отдых|болит/g, 'Начни с тела: сон, движение, тишина. Пока сил мало, любой план будет казаться чужим.'],
    ['Самоценность', /недостоин|недостаточн|стыд|вин[аыу]|самозван|критик|сравнива|увер|ценност|принят|прин[яи]ть себя/g, 'Каждый вечер неделю записывай одно дело, за которое ты себе благодарен. Возвращай себе право на место, а не заслуживай его.'],
    ['Свобода и границы', /границ|свобод|«?нет»?\s|контрол|должен|должна|обязан|терпл|терпе|соглаша/g, 'Скажи одно честное «нет» на этой неделе. Реши заранее, кому и какими словами.'],
    ['Смысл', /смысл|предназнач|путь|зачем|мисси|душ[аи]|жизн/g, 'Не ищи один большой ответ. Каждый день неделю отмечай минуту, в которой ты был живым, и в конце найди, что их объединяет.'],
    ['Творчество', /творч|пис[аь]т|музык|рису|книг|блог|видео|создава|сцен/g, 'Покажи одну свою незаконченную работу одному человеку. Не идеальную, а настоящую.']
  ];
  const cut = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
  function summary(g, pid) {
    const p = g.players.find(x => x.id === pid); if (!p) return null;
    const ok = p.log.filter(x => x.ok), ex = p.ex || [], txt = [...ok.map(x => x.s || x.a), ...ex.map(x => x.a)].map(x => x.toLowerCase()).join(' \n ') + ' ' + p.request.toLowerCase();
    const best = (ks, n) => ok.filter(x => ks.includes(x.k)).map((x, i) => ({ ...x, s: Math.min(x.a.length, 220) + i * 6 })).sort((a, b) => b.s - a.s).slice(0, n).map(x => cut(x.a, 260));
    const themes = THEME.map(([n, re, tip]) => ({ n, tip, c: (txt.match(re) || []).length })).filter(x => x.c > 0).sort((a, b) => b.c - a.c).slice(0, 3);
    /* план: ответы на карточки действий, а если их мало — всё, где человек пишет о себе в будущем */
    const will = ok.filter(x => x.k !== 'ac' && /(^|[^а-яё])(буду|сделаю|начну|скажу|напишу|позвоню|перестану|попробую|схожу|запишусь|куплю|закрою|запущу|попрошу|выберу|решу|хочу начать|мой шаг)/i.test(x.a)).map(x => cut(x.a, 260));
    const plan = [...new Set([...best(['ac'], 4), ...will.reverse()])].slice(0, 5);
    const rings = CHAKRA.map((c, r) => { const a = p.log.filter(x => x.r === r), y = a.filter(x => x.ok); return { n: c.n, c: c.c, all: a.length, ok: y.length, len: y.length ? y.reduce((s, x) => s + x.a.length, 0) / y.length : 0, quote: y.length ? cut(y.slice().sort((a, b) => Math.min(b.a.length, 240) - Math.min(a.a.length, 240))[0].a, 240) : '' }; });
    const used = rings.filter(x => x.ok), deep = used.slice().sort((a, b) => b.len - a.len)[0] || null, shut = rings.filter(x => x.all > 1).sort((a, b) => a.ok / a.all - b.ok / b.all)[0];
    return { hero: p.hero, L: p.L, R: p.R, g: p.g, from: p.reqs[0].text, to: p.request, reqs: p.reqs, changed: p.reqs.length > 1, answers: ok.length, skips: p.log.length - ok.length, words: ok.reduce((s, x) => s + ((x.s || x.a).match(/\S+/g) || []).length, 0), mins: Math.max(1, Math.round(((p.endAt || g.t0 || 0) - (g.t0 || 0)) / 6e4)),
      role: p.role, lv: p.lv || 0, look: p.look || '', gid: g.id, pid, solo: g.players.length < 2, lights: (g.lights || []).filter(x => x.to === pid).map(x => ({ ...x, by: (g.players.find(y => y.id === x.from) || {}).hero || '' })), gave: (g.lights || []).filter(x => x.from === pid && x.to !== pid).length,
      extra: ex.filter(x => x.k !== 'fin').map(x => ({ k: x.k, q: cut(x.q, 200), a: cut(x.a, 260) })).slice(-40),
      themes, plan, resources: best(['re', 'st'], 3), barriers: best(['pr'], 3), insights: best(['aw', 'al', 'im', 'si', 'ne', 'ra'], 5), center: ok.filter(x => x.r === 6).map(x => cut(x.a, 400)), rings, deep, shut: shut && shut.ok < shut.all ? shut : null };
  }

  const API = { PHI, RINGS, NEED, FACES, MAX_PLAYERS, CHAKRA, KIND, HOOK, code, shadowOf, perkOf, create, addPlayer, start, tick, act, weigh, need, canUp, active, target, summary, rnd, ask, vote, effect, ready, lamp, point, fit, arm, span, SPAN, TURN, ASK, GAMES, WATCH };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.RA_GAME = API;
})(typeof window !== 'undefined' ? window : globalThis);
