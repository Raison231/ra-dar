// Понимание просьб агентом без нейросети: переходы, проекты, выделение, вид, слои, вопросы, нажатия. Чистые функции, без страницы.
// split(text) → ['часть', …]; read(text, env) → [{ a, args, n }]. a: id действия из ui/agent/tools.js. Что не узнано, уходит в app.edit целиком.
import { norm, same } from '../say.js'; import { view } from '../plan-say/view.js';

// Разделы: маршрут, имя, другие слова. Слова сравниваются по началам, порядок важен только при равном счёте
export const PLACES = [
  ['dom', 'Дом', ['дома', 'домик', 'конструктор домов', 'главная']], ['rayon', 'Район', ['несколько домов', 'посёлок', 'деревня']], ['referens', 'По картинке или голосу', ['дом по фото', 'дом по картинке', 'по картинке']],
  ['konstruktor', 'Конструктор', ['дом по плану', 'план дома']], ['sloi', 'Слои и климат', ['слои', 'климат', 'пирог стены', 'состав стены', 'утепление слои']], ['detali', 'Детали', ['детали дома', 'спецификация', 'список деталей']], ['seti', 'Инженерия', ['сети', 'вода и канализация', 'водопровод', 'отопление', 'инженерные сети']],
  ['sborka', 'Сборка', ['сборка дома', 'этапы стройки']], ['chertezhi', 'Чертежи', ['чертеж', 'альбом чертежей']], ['raskroy', 'Раскрой', ['карта раскроя', 'распил']], ['smeta', 'Смета', ['смета дома', 'расходы', 'бюджет']], ['raschety', 'Расчёты', ['расчет', 'нагрузки', 'теплопотери', 'прочность']], ['paket', 'Пакет и сервисы', ['пакет для лесопилки', 'файлы дома', 'лесопилка', 'экспорт', 'скачать файлы']],
  ['postroyki', 'Постройки', ['каталог построек', 'каталог бань', 'бани и сауны', 'хозпостройки']], ['obust', 'Обустройство', ['мебель', 'интерьер', 'обстановка', 'расстановка мебели']], ['obust-stili', 'Шаблоны интерьера', ['стили интерьера', 'стили мебели']], ['obust-spisok', 'Закупка мебели', ['смета мебели', 'список мебели']], ['uchastok', 'Участок', ['сад', 'двор', 'ландшафт', 'территория']], ['veshchi', 'Мои вещи', ['библиотека', 'мои модели']], ['syomka', 'Съёмка', ['ролики', 'ролик', 'видео', 'снять ролик']], ['proekt', 'Страница проекта', ['страница для покупателя', 'страница продажи', 'лендинг проекта']],
  ['predmet', 'Предметы', ['предмет', 'создать предмет', 'каталог предметов', 'шаблоны предметов']], ['predmet-scena', 'Сцена предметов', ['сцена']], ['predmet-konstruktor', 'Конструктор предмета', []], ['predmet-sborka', 'Сборка предмета', []], ['predmet-test', 'Испытания', ['испытать предмет', 'проверка нагрузкой', 'испытание']], ['predmet-chertezhi', 'Чертежи предмета', []], ['predmet-raskroy', 'Раскрой предмета', []], ['predmet-fajly', 'Файлы предмета', []],
  ['cars', 'Гараж', ['техника', 'машины', 'мои машины', 'мигифабрик']], ['cars-konstruktor', 'Конструктор техники', ['конструктор машины', 'конструктор машин']], ['cars-salon', 'Салон', ['салон машины', 'внутри машины']], ['cars-voda', 'Водная техника', ['гидроциклы', 'лодки', 'водный транспорт']], ['cars-sborka', 'Сборка техники', ['сборка машины']], ['cars-drive', 'Тест-драйв', ['тест драйв', 'покататься', 'прокатиться', 'поехать', 'поездка']], ['cars-detali', 'Детали техники', ['детали машины']], ['cars-raschety', 'Расчёты техники', ['расчеты машины', 'прочность рамы']], ['cars-elektrika', 'Электрика', ['проводка', 'схема проводки', 'провода']], ['cars-chertezhi', 'Чертежи техники', ['чертежи машины']], ['cars-smeta', 'Закупка и смета', ['закупка', 'что купить', 'смета машины']], ['cars-fajly', 'Файлы техники', ['файлы машины', 'файлы для печати']],
  ['achivki', 'Ачивки', ['достижения', 'награды']], ['@projects', 'Мои проекты', ['проекты', 'список проектов', 'мои дома']], ['@market', 'Маркетплейс', ['маркет', 'магазин']], ['@cabinet', 'Личный кабинет', ['кабинет', 'аккаунт', 'профиль']], ['@kupit', 'Каталог продажи', ['каталог домов на продажу', 'купить дом']], ['@styk', 'Стык', []], ['@studio', 'Студия роликов', ['студия']]
];
// «детали», «смета», «сборка» ведут в раздел того, что сейчас открыто
const TWIN = { konstruktor: 1, sborka: 1, chertezhi: 1, raskroy: 1, smeta: 1, raschety: 1, detali: 1, paket: 1 }, TW = { cars: { paket: 'cars-fajly', raskroy: 'cars-chertezhi' }, predmet: { paket: 'predmet-fajly', detali: 'predmet-konstruktor', raschety: 'predmet-test', smeta: 'predmet-raskroy' } };
export const here = (id, area) => TWIN[id] && (area === 'cars' || area === 'predmet') ? TW[area][id] || area + '-' + id : id;

const STOP = new Set('мне нам пожалуйста давай ну ка вот это этот эту эти раздел разделе страницу страница вкладку вкладка экран режим в во на к ко с со у и а из для по до за мой мою мое мои моя наш там тут здесь теперь сейчас потом просто можешь можно хочу нужно надо бы где какой какая какие весь всю все всё его ее её их самый самую чтобы покажи открой открыть'.split(' '));
export const toks = s => norm(s).replace(/[^a-zа-я0-9.\- ]/g, ' ').split(/[\s-]+/).filter(Boolean), key = s => toks(s).filter(w => !STOP.has(w));
// Насколько фраза q похожа на имя: 0…1, доля слов запроса, что нашлись, с поправкой на лишние слова имени
export function like(q, name) { const a = Array.isArray(q) ? q : key(q), b = key(name); if (!a.length || !b.length) return 0; let n = 0; const used = new Set(); for (const w of a) { const i = b.findIndex((x, j) => !used.has(j) && (x === w || same(x, w))); if (i >= 0) { used.add(i); n++; } } return Math.min(1, n / a.length * (.7 + .2 * n / b.length + (used.has(0) ? .1 : 0))); }
export function best(q, list, name = x => x.n) { const a = Array.isArray(q) ? q : key(q); return list.map(x => ({ x, k: Math.max(0, ...[].concat(name(x)).map(s => like(a, s))) })).filter(o => o.k > 0).sort((p, r) => r.k - p.k); }
export function place(text, area) { const q = key(text); if (!q.length || q.length > 5) return null; const ex = toks(text).join(' '), t = PLACES.filter(p => [p[1], ...p[2]].some(n => toks(n).join(' ') === ex)).map(x => ({ x, k: 1 }))[0] || best(q, PLACES, p => [p[1], ...p[2]])[0]; return t && t.k >= .74 ? { id: here(t.x[0], area), n: t.x[1], k: t.k } : null; }

const V = { go: /^(откро\S*|перейди|перейти|зайди|зайти|иди|вернись|верни меня|переключи\S*|запусти|включи)(?=\s|$)/, show: /^(покажи|показать|покаж\S*|посмотре\S*|посмотри|глянь)(?=\s|$)/, sel: /^(выдели|выделить|подсвети|подсветить|выбери|выбрать|отметь|укажи|найди|найти|где)(?=\s|$)/, press: /^(нажми|нажать|кликни|ткни|жми)(?=\s|$)/, make: /^(создай|создать|спроектируй|придумай|собери|построй|сделай|нов\S+)(?=\s|$)/ };
const ANY = [V.go, V.show, V.sel, V.press, /^(отмени|верни|назад|повтори|сними|скрой|собери|разбери|приблизь|отдали|поверни камеру|сколько|что ты|помощь|создай|построй|спроектируй|сделай|добавь|убери|удали|поменяй|поставь|измени|перекрась|покрась|увеличь|уменьши|расширь|продолжи|посади|посадить|включи|выключи|передвинь|подвинь|перенеси|расставь|обставь|замени|сохрани|скачай|закрой|выкопай|пристрой|подними|опусти|сузь|удлини|укороти|проверь|посчитай|рассчитай|прокрути|напиши|переименуй|назови)(?=\s|$)/];
const verb = s => ANY.some(r => r.test(s));
// Делим просьбу там, где начинается новое действие. Соседние правки остаются вместе: их понимает раздел, ему нужна вся фраза
export function split(text) {
  const raw = String(text).split(/\s*[,;.!?\n]+\s+|\s+(?:и|а)\s+(?:затем\s+|потом\s+)?(?=[а-яё]+)|\s+(?:затем|потом|после этого)\s+/i).map(s => s.trim().replace(/[.!?,;]+$/, '')).filter(Boolean), out = []; let at = 0;
  for (const s of raw) { const i = String(text).indexOf(s, at); at = i + s.length; const q = norm(s).replace(/^(?:ну|так|а|и|потом|затем|теперь|пожалуйста|давай)\s+/g, '').trim(), last = out.at(-1); if (!last || verb(q)) out.push({ q, s, i, e: at }); else { last.e = at; last.s = String(text).slice(last.i, at); last.q = norm(last.s).trim(); } }
  return out;
}
const KIND = [['car', /машин|багги|квадр|мотоцикл|трайк|трицикл|гидроцикл|суперкар|катер|лодк|аквабайк|тачк/], ['house', /дом|баня|баню|бани|вилл|коттедж|саун|беседк|гараж|купол|юрт|шале|барн|сруб|район|посел|здани|теннис|корт|сарай/], ['item', /стол|полк|шкаф|стул|табурет|кроват|тумб|предмет|ящик|скамь|лавк|подставк|стеллаж|лампа|кашпо/]];
export const kindOf = s => { const q = norm(s), h = KIND.map(([k, r]) => [k, q.search(r)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]); return h[0]?.[0] || null; };
const SIDE = [['front', /спереди|передн|фасад|фронт/], ['back', /сзади|задн|с тыла/], ['left', /слева|лев(ую|ая|ой|ый|ое)/], ['right', /справа|прав(ую|ая|ой|ый|ое)/], ['top', /сверху|верху|с высоты|план сверху/], ['fit', /целиком|полностью|со стороны|издал/]];
export const sideOf = q => SIDE.find(s => s[1].test(q))?.[0] || null;
const rest = (q, r) => q.replace(r, '').trim();
const wallish = /стен[аеуыо]|стенк/, NUMS = { первый: 0, первом: 0, первого: 0, второй: 1, втором: 1, второго: 1, третий: 2, третьем: 2, третьего: 2 }, floorOf = q => { const m = q.match(/(\d+|\S+)\s+этаж/); return m ? /^\d/.test(m[1]) ? +m[1] - 1 : NUMS[m[1]] ?? null : null; };

// Одна часть → действие. env: { area, mode, projects: [{ id, n, kind }], parts: [{ id, n }], labels: ['подпись кнопки'] }
export function one(s, q, env) {
  let m; const P = env.projects || [], R = env.parts || [];
  if (env.area === 'dom') { const v = view(s); if (v) return { a: 'app.edit', args: { text: s } }; } // сети дома: «покажи проводку», «где септик»
  if (/^(отмени|отменить|отмена|назад|верни|вернуть|верни назад|верни как было|верни обратно|отмени последнее|шаг назад)$/.test(q)) return { a: 'app.undo', args: {} };
  if (/^(повтори|вперед|верни вперед|повторить)$/.test(q)) return { a: 'app.redo', args: {} };
  if (/^(что ты (умеешь|можешь)|помощь|помоги|что можно|какие команды)/.test(q)) return { a: 'app.help', args: {} };
  if (m = q.match(V.press)) return { a: 'app.press', args: { label: rest(s, /^\S+\s+(на\s+)?(кнопку\s+)?/i) } };
  if (/^сколько|^какая (цена|площадь|стоимость|масса)|^какой (вес|срок|расход)|^во сколько/.test(q)) return { a: 'app.facts', args: { q: s } };
  if (/(сними|убери|скрой) крышу$|^без крыши$/.test(q) && env.area === 'dom') return { a: 'app.layer', args: { k: 'roof', on: 1 } };
  if (/(верни|покажи|надень) крышу$/.test(q) && env.area === 'dom' && /^(верни|надень)/.test(q)) return { a: 'app.layer', args: { k: 'roof', on: 0 } };
  if (/(покажи|оставь|только) (только )?каркас|^каркас$/.test(q) && env.area === 'dom') return { a: 'app.layer', args: { k: 'skin', on: 1 } };
  if (/под земл|под грунт|под домом/.test(q) && /покаж|загл|посмотр/.test(q)) return { a: 'app.layer', args: { k: 'under', on: 1 } };
  if (/собери.*(по детал|с нуля|заново|на глазах)|(покажи|включи|запусти) (как )?(сборк|собира)|как (он|она|это|дом|машина) собира/.test(q)) return { a: 'app.assemble', args: {} };
  if (/^(приблизь|ближе|поближе)/.test(q)) return { a: 'app.look', args: { from: 'near' } }; if (/^(отдали|дальше|подальше)$/.test(q)) return { a: 'app.look', args: { from: 'far' } };
  if (m = s.match(/^(?:удали|сотри|удалить)\s+(?:проект|мой проект|файл проекта)\s*(.*)$/i)) return { a: 'app.delete', args: { name: m[1] } };
  if (m = s.match(/^(?:назови|переименуй)\s+(?:этот\s+|его\s+|её\s+|ее\s+|проект\s+|дом\s+|машину\s+|в\s+)*[«"]?(.+?)[»"]?$/i)) return { a: 'app.rename', args: { name: m[1] } };
  if (/^(скачай|сохрани|выгрузи)\s+\S/.test(q)) return { a: 'app.file', args: { q: s.replace(/^\S+\s+/, '') } };
  if (m = s.match(/^(?:открой|покажи|дай)\s+карточку\s+(.+)$/i)) return { a: 'app.detail', args: { q: m[1] } };
  const sh = V.show.test(q), sl = V.sel.test(q), go = V.go.test(q), t = rest(q, sh ? V.show : sl ? V.sel : V.go), tx = s.replace(/^\S+\s+/, '');
  if (sh || sl || go) {
    const pr = /^(мой |мою |мое )?(проект|дом|машину|машина|предмет|виллу)\s+\S/.test(t) || go || sl, pn = t.replace(/^(мой|мою|мое)?\s*(проект|файл)\s+/, ''), hit = P.length && best(pn, P)[0], pl = place(t, env.area);
    if (/^(последн\S+) (проект|дом|машин)/.test(t) && P.length) { const k = kindOf(t), x = P.filter(p => !k || p.kind === k)[0]; if (x) return { a: 'app.open', args: { id: x.id }, n: x.n }; }
    if (wallish.test(t) && env.area === 'dom' && !/материал|цвет/.test(t)) return { a: 'app.select', args: { wall: sideOf(t) || 'front', floor: floorOf(t) ?? undefined } };
    if (pl && !(pl.id === 'postroyki' && !go && !/построй|каталог/.test(t)) && !(hit && hit.k > pl.k && pr) && !(sl && /^найди|^где/.test(q) && R.length && best(t, R)[0]?.k > .9)) return { a: 'app.go', args: { to: pl.id }, n: pl.n };
    const sd = sideOf(t); if (sd && key(t).length <= 2 && !/окн|двер|колес|крыл/.test(t)) return { a: 'app.look', args: { from: sd } };
    const pt = best(t, R, p => p.names || p.n)[0]; if (pt && pt.k >= .7 && !(hit && hit.k > pt.k)) return { a: 'app.select', args: { id: pt.x.id }, n: pt.x.n };
    if (hit && hit.k >= .6) return { a: 'app.open', args: { id: hit.x.id }, n: hit.x.n };
    if (sh || sl) return { a: 'app.find', args: { q: tx } };
    if (go && key(t).length) return { a: 'app.press', args: { label: tx } };
  }
  const bare = key(q).length <= 3 && place(q, env.area); if (bare && bare.k >= .95) return { a: 'app.go', args: { to: bare.id }, n: bare.n };
  if (V.make.test(q)) { const k = kindOf(q); if (/^построй/.test(q) && k !== 'car' && k !== 'item' && env.area === 'dom' && !/с нуля|проект|(^|\s)(дом|вилл|коттедж)|внутри|в доме/.test(q)) return { a: 'app.edit', args: { text: s.replace(/^\S+/, 'Добавь') } }; if (/^(создай|создать|спроектируй|придумай|построй|нов)/.test(q) && k && !/рядом|на участк|возле|около|у дома|к дому|в дом/.test(q) || k === 'car' && /^собери/.test(q)) return { a: 'app.new', args: { kind: k, text: s } }; }
  return { a: 'app.edit', args: { text: s } };
}
export function read(text, env = {}) {
  const out = []; let area = env.area; for (const p of split(text)) {
    const r = one(p.s, p.q, { ...env, area }), last = out.at(-1); if (r.a === 'app.go' && !/^[@a]/.test(r.args.to)) area = r.args.to.startsWith('cars') ? 'cars' : r.args.to.startsWith('predmet') ? 'predmet' : 'dom';
    if (r.a === 'app.edit' && last?.a === 'app.edit') { last.e = p.e; last.args.text = String(text).slice(last.i, p.e); continue; } out.push({ ...r, i: p.i, e: p.e });
  }
  return out.map(({ i, e, ...r }) => r);
}
