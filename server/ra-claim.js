/* РаДар · заявка по карте «Возможностей»: какие поля нужны каждой карте и как из ответов собирается сообщение Александру.
   Один файл для сервера и страниц /karty и /pokupki, поэтому человек, кабинет и Telegram видят один и тот же текст.
   Поле: [вопрос, подсказка, вид, варианты]. Вид: line строка · text абзац · date дата рождения · pick выбор · ok согласие.
   Карта: список полей через пробел, * после имени значит «обязательно». «=» после имени меняет вопрос только для этой карты. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.RACLAIM = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const F = {
    q: ['Твой вопрос', 'Спроси своими словами. Чем точнее вопрос, тем точнее ответ', 'text'],
    q1: ['Первый вопрос', '', 'line'], q2: ['Второй вопрос', '', 'line'], q3: ['Третий вопрос', '', 'line'],
    ctx: ['Что важно знать о ситуации', 'Коротко: что происходит и что уже сделано', 'text'],
    about: ['О чём хочешь поговорить', 'Тема или вопрос, с которым приходишь', 'text'],
    goal: ['К какому результату хочешь прийти', 'Что должно измениться', 'text'],
    time: ['Когда тебе удобно', 'Дни, часы и часовой пояс', 'line'],
    day: ['Дата и время', 'Например: 14 января, до 15:00 по Минску', 'line'],
    city: ['Город', 'Где ты сейчас или где будешь', 'line'],
    place: ['Страна и город доставки', 'Точный адрес Александр спросит лично', 'line'],
    ds: ['Твоя дата рождения', 'ДД.ММ.ГГГГ', 'date'],
    ds2: ['Дата рождения второго человека', 'ДД.ММ.ГГГГ', 'date'],
    who: ['Имя второго человека', '', 'line'],
    ok2: ['Второй человек знает об этом и согласен', '', 'ok'],
    parent: ['Я родитель этого ребёнка', '', 'ok'],
    talk: ['Как удобнее', '', 'pick', ['Видео', 'Только голос']],
    reply: ['Как удобнее получить ответ', '', 'pick', ['Голосом', 'Текстом']],
    live: ['Как встретимся', '', 'pick', ['Онлайн', 'Вживую']],
    link: ['Ссылка', 'https://', 'line'],
    people: ['Кто в команде', 'Имя, дата рождения и роль каждого, по одному в строке', 'text'],
    me: ['Кто ты и чем занимаешься', 'Два или три предложения', 'text'],
    need: ['Кто тебе нужен и зачем', 'Профессия, город, задача', 'text'],
    size: ['Размер и место', 'Куда повесишь или поставишь, какой размер подойдёт', 'line'],
    taste: ['Что тебе откликается', 'Цвета, настроение, картины Александра, которые запомнились', 'text'],
    wish: ['Пожелание, если есть', '', 'text'],
    topic: ['Тема', '', 'line'],
    n: ['Сколько вас будет', 'От 3 до 8 человек', 'line'],
    exp: ['Что ты уже знаешь о системе РаДар', 'Можно коротко: ничего, тесты, консультация', 'line']
  };
  const DELIVERY = 'place* wish';
  const C = {
    'meet-cofe': 'about* city* time*', 'meet-uzhin': 'about* city* time* wish=Что ты любишь из еды и чего не ешь?', 'meet-rassvet': 'about=Какое решение хочешь принять?* city* time*',
    'meet-zvonok15': 'q* time* talk', 'meet-zvonok33': 'about* goal time* talk', 'meet-progulka': 'about* city* time*',
    'meet-golos': 'q* ctx ds', 'meet-vopros': 'q* ctx', 'meet-blic': 'q1* q2* q3* time* talk', 'meet-den': 'goal=Что хочешь увидеть и чему научиться?* me city* time*',
    'meet-reshenie': 'about=Какой выбор впереди?* day=Дата решения и удобное время звонка* ctx', 'meet-vtroem': 'who=Кто ещё будет на созвоне* about* time* talk ok2',
    'razb-razb15': 'ds* q time*', 'razb-foto': 'q=Что хочешь узнать о своём лице?* reply', 'razb-data': 'ds* q=На что обратить внимание',
    'razb-para': 'ds* who* ds2* q=Что хочешь понять о вашей паре?* time* ok2*', 'razb-rebenok': 'who=Имя ребёнка* ds2=Дата рождения ребёнка* q=Что сейчас не получается?* time* parent*',
    'razb-partner': 'ds* who=Имя партнёра* ds2=Дата рождения партнёра* about=Какое дело вас связывает* time*', 'razb-konflikt': 'ctx=Что произошло и кто что сказал?* q=Что хочешь понять?* reply',
    'razb-soc': 'link=Ссылка на страницу* goal=Какое впечатление хочешь производить*', 'razb-komanda': 'people* q=Что сейчас не ладится?* time*', 'razb-eksk': 'ds* about* goal live* time*',
    'razb-god': 'ds* q=Чего ждёшь от этого года reply', 'razb-partiya': 'day=Когда была эта партия* q=Что хочешь понять из партии',
    'live-efir': 'about=Тема или история для эфира* me time*', 'live-efrazb': 'ds* q* wish=О чём не говорить в эфире time*', 'live-perviy': 'q* who=Как назвать тебя в эфире', 'live-privet': 'topic=Кому привет* q=Текст привета, до двух предложений*',
    'live-tema': 'topic=Тема эфира* ctx=Почему она важна людям*', 'live-delo': 'me=О твоём проекте* link=Ссылка на проект goal=Что хочешь получить от аудитории* time*', 'live-soved': 'me* topic=О чём хочешь вести эфир* exp=Был ли опыт эфиров time*',
    'live-kulisy': 'q=Что интереснее всего увидеть time*', 'live-kartaef': 'q=О чём спросить карту* who=Как назвать тебя в эфире', 'live-duel': 'q1* q2* q3* time*', 'live-zapis': 'topic=Какой эфир: тема или дата* q=Что в нём для тебя главное',
    'live-posv': 'who=Кому посвятить эфир* ctx=Почему это важно*',
    'art-podarok': 'taste* size* place*', 'art-malaya': 'taste* size* place*', 'art-eskiz': 'taste=Что хочешь увидеть в наброске place*', 'art-pokodu': 'ds* taste* size* place*',
    'art-perv': 'taste*', 'art-otkr': 'q=Какие слова написать на открытке place*', 'art-imya': 'topic=Твоё название для картины ctx=Почему именно оно', 'art-master': 'q=О чём хочешь спросить художника time* talk',
    'course-modul': 'topic=Тема модуля* goal exp', 'course-netw': 'goal=Что хочешь изменить в своих связях?',
    'gift-random': 'wish=Что помогло бы тебя удивить place', 'gift-konvert': DELIVERY, 'gift-kniga': 'q=Что сейчас ищешь или о чём думаешь?* wish=Книги, которые тебя изменили place*', 'gift-tak': DELIVERY,
    'gift-dr': 'day=День рождения и удобное время* who=Как к тебе обращаться* wish=Что хочешь услышать', 'gift-drugu': 'who=Имя друга* ds2=Дата рождения друга* wish=Что передать от тебя ok2=Друг знает об этом и согласен*',
    'gift-istoria': DELIVERY, 'gift-dveri': 'wish=Что для тебя был бы лучший исход', 'gift-video': 'topic=Что нужно: поддержка, пинок или благословение* ctx=Что сейчас происходит*',
    'gift-ruka': 'ctx=О чём тебе важно прочитать* place*', 'gift-talisman': 'ds* wish place*', 'gift-bezpravil': 'wish=Чего точно не стоит делать city',
    'link-ruki': 'need* me*', 'link-rekom': 'need=Кому и для чего нужна рекомендация?* me* time=Когда удобно созвониться*', 'link-post': 'me* link=Ссылка на тебя goal=Кого хочешь привлечь*', 'link-storis': 'me=О тебе или твоём деле* link=Ссылка для истории* wish',
    'link-stol': 'me* need=Кого хочешь встретить за столом* city* time*', 'link-pokodup': 'ds* need=Для чего ищешь партнёра*', 'link-chat': 'me*', 'link-vstrecha': 'me city* time',
    'link-naparnik': 'goal=Что хочешь прокачать за 21 день* time=С какого дня начать*', 'link-prosba': 'q=Твоя просьба, до трёх предложений* city', 'link-krug': 'me=О проекте: что это и на какой он стадии* q=Какой вопрос разобрать* link time*', 'link-vidyat': 'goal=Какое впечатление хочешь производить* ctx=Кому ты обычно о себе рассказываешь',
    'force-klub1': 'goal=Что хочешь получить от клуба', 'force-klub3': 'goal=Что хочешь получить от клуба', 'force-klub8': 'goal=Что хочешь получить от клуба', 'force-ideya': 'q=Твоя идея* ctx=Что она даст людям*'
  };
  /* процентные карты: поля зависят от продукта, к которому человек её применяет */
  const P = {
    'full-1': 'goal* exp', 'full-2': 'goal* exp time', 'dara-1': 'goal* exp', 'dara-2': 'goal* exp time', 'pair-1': 'goal=Какие отношения хочешь понять* exp', 'pair-2': 'goal=Какие отношения хочешь понять* exp time', prof: 'goal=Для чего тебе профессия* exp* time', module: 'topic=Тема модуля* goal', net: 'goal*',
    letter: 'ds* q1* q2 q3', consult: 'ds* q* time* talk', coach: 'goal* ctx time*', mentor: 'goal* me* time', flow: 'n* city* time*', tak: 'place* goal=Для чего тебе карты', paint: 'taste=Какая картина откликается или что ищешь* size place*'
  };
  /* что ещё нужно сделать руками: подсказка в форме и последняя строка сообщения */
  const EXTRA = { 'razb-foto': ['Два фото, анфас и профиль, пришли Александру в чат сразу после заявки.', 'Два фото, анфас и профиль, пришлю следом в этот чат.'], 'link-vidyat': ['Голосовое о себе на минуту пришли Александру в чат сразу после заявки.', 'Голосовое о себе пришлю следом в этот чат.'], 'gift-konvert': ['Точный почтовый адрес Александр спросит лично.', ''] };
  const parse = s => s.split(/ (?=[a-z]+\d?(?:[=* ]|$))/).map(x => { const m = x.match(/^([a-z]+\d?)(?:=([^*]*))?(\*)?$/), f = F[m[1]]; return { k: m[1], t: m[2] || f[0], h: m[2] ? (f[2] === 'date' || f[2] === 'line' && /^(place|time|link|n)$/.test(m[1]) ? f[1] : '') : f[1], w: f[2], o: f[3], r: !!m[3] }; });
  const fields = (card, pick) => { const s = P[pick] || C[card]; return s ? parse(s) : pick || !card ? [] : parse(/^(art-k|course-s|work-)/.test(card) ? 'q' : 'q ctx'); };
  const goodDate = s => { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s); if (!m) return false; const d = new Date(Date.UTC(+m[3], m[2] - 1, +m[1])); return d.getUTCDate() === +m[1] && d.getUTCMonth() === m[2] - 1 && +m[3] > 1900 && d < Date.now(); };
  /* оставляем только поля этой карты. err: первое, чего не хватает */
  function clean(card, pick, ans) {
    const a = {}; let err = null; for (const f of fields(card, pick)) {
      let v = ans && ans[f.k]; v = f.w === 'ok' ? (v === true || v === 'Да' ? 'Да' : '') : String(v == null ? '' : v).slice(0, f.w === 'text' ? 1200 : 200).trim(); if (f.w === 'pick' && !f.o.includes(v)) v = '';
      const bad = f.w === 'date' && v && !goodDate(v); if (!err && (bad || (f.r && !v))) err = { k: f.k, m: bad ? `Проверь дату: «${f.t}»` : f.w === 'ok' ? `Отметь: «${f.t}»` : `Заполни поле «${f.t.replace(/[?]$/, '')}»` }; if (v) a[f.k] = v;
    } return { a, err };
  }
  /* ответы строками «вопрос: ответ» */
  const lines = (card, pick, a, say = t => t) => fields(card, pick).filter(f => a && a[f.k]).map(f => `${say(f.t)}${/[?]$/.test(f.t) ? '' : ':'} ${f.w === 'text' && a[f.k].length > 60 ? '\n' : ''}${a[f.k]}`.replace(/ \n/, '\n'));
  /* в сообщении говорит сам человек, поэтому «твой вопрос» становится «мой вопрос» */
  const ME = [['О тебе', 'Обо мне'], ['вашей', 'нашей'], ['вас', 'нас'], ['к тебе', 'ко мне'], ['Твой', 'Мой'], ['Твоя', 'Моя'], ['Твоё', 'Моё'], ['твоём', 'моём'], ['тебе', 'мне'], ['тебя', 'меня'], ['ты', 'я'], ['хочешь', 'хочу'], ['ждёшь', 'жду'], ['ищешь', 'ищу'], ['думаешь', 'думаю'], ['любишь', 'люблю'], ['ешь', 'ем'], ['знаешь', 'знаю'], ['рассказываешь', 'рассказываю'], ['занимаешься', 'занимаюсь'], ['повесишь', 'повешу'], ['поставишь', 'поставлю']];
  const mine = s => ME.reduce((t, [a, b]) => t.replace(new RegExp(`(^|[^а-яё])${a}(?![а-яё])`, 'g'), '$1' + b), s);
  /* o: {card, name (название карты), code, pick, prod, pct, ans, msg, who, login, contact, d} */
  function text(o) {
    const L = lines(o.card, o.pick, o.ans, mine), x = EXTRA[o.card];
    return [`Здравствуйте, Александр!${o.who ? ` Это ${o.who}.` : ''}`, `Хочу использовать карту «${o.name}», ${o.code}.${o.prod ? `\nПродукт: ${o.prod}${o.pct ? `, вы берёте на себя ${o.pct}%` : ''}.` : ''}`, L.length ? L.join('\n') : o.msg || '', x && x[1] || '', [o.contact ? `Ответить мне: ${o.contact}` : '', o.login ? `Мой логин на ra-dar.club: @${o.login}` : ''].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
  }
  return { fields, clean, lines, mine, text, hint: card => (EXTRA[card] || [''])[0], KEYS: Object.keys(C), PKEYS: Object.keys(P) };
});
