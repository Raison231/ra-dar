// «Первый вечер»: места, дома, порядок стройки, вещи и слова дедушки Отара. Чистые данные, без DOM.
import { newProject, LOC_CITY, CITIES } from '../catalog.js';
export const PLACES = [
  { id: 'batumi', n: 'У моря', sub: 'Батуми', h: ['seab', 'barn', 'panor'], say: 'Море. Хорошо. Утром будет солёное полотенце и чайка-вымогатель.' },
  { id: 'kazbegi', n: 'Под горой', sub: 'Казбек', h: ['kazbar', 'towerh', 'aframe'], say: 'Гора смотрит на тебя, ты смотришь на гору. Кто первый моргнёт, тот и строит.' },
  { id: 'lake', n: 'У озера', sub: 'Горное озеро', h: ['lakeh', 'okta', 'aframe'], say: 'У озера тихо. Ты впервые услышишь, как громко ты думаешь.' },
  { id: 'borjomi', n: 'В лесу', sub: 'Боржоми', h: ['borj', 'octa2', 'hobbit'], say: 'В лесу главное договориться с ёлками. Они тут раньше нас.' },
  { id: 'kakheti', n: 'В долине', sub: 'Кахетия', h: ['strawh', 'barn', 'winery'], say: 'Кахетия. Значит, гости уедут не сегодня. И не завтра.' },
  { id: 'gareji', n: 'В степи', sub: 'Гареджи', h: ['gareh', 'dome', 'safari'], say: 'Степь. Соседей нет, зато звёзды приходят каждый вечер.' },
];
export const placeOf = id => PLACES.find(p => p.id === id) || PLACES[0];
export const ROOF = [['', 'Как есть'], ['shake', 'Дранка'], ['metal', 'Металл'], ['sod', 'Трава']];
export const TINT = [['', 'Как есть'], [3, 'Светлый'], [1, 'Графит'], [5, 'Оливковый']];
const own = m => ['house', 'plan', 'ngon', 'dome', 'zome'].includes(m.fam);
// Дом первого вечера: шаблон на выбранном месте, с выбранным видом
export function first({ place, house, roof = '', tint = '' }) {
  const P = newProject(house), c = LOC_CITY[place]; P.site = { ...(P.site || {}), loc: place, light: 'gold' }; delete P.site.slope; delete P.site.dir; if (CITIES[c]) { P.city = c; P.snow = CITIES[c].snow; P.wind = CITIES[c].wind; }
  for (const m of P.mods) if (own(m)) { if (roof && m.p.roof) m.p.roof = roof; if (tint !== '') { m.p.tint = tint; if (m.p.wall && m.p.clad === 'none' && !['log', 'lafet', 'glulam', 'timber', 'straw', 'tent', 'tuff', 'shellst'].includes(m.p.wall)) m.p.clad = 'vert'; } }
  P.name = `Первый дом: ${P.name}`; return P;
}
// Стройка по шагам: to это последний этап STAGES из engine/build.js
export const STEPS = [
  { to: 2, q: 'Колышки стоят, земля ждёт. С чего начнём?', ok: 'С фундамента', no: 'Со стен, чтобы скорее увидеть дом', yes: 'Правильно. Дом, как человек: сначала встань на ноги.', bad: 'Стены ты увидишь. Минуты две, пока они не уедут в землю. Подумай ещё.' },
  { to: 5, q: 'Ноги есть. Что теперь?', ok: 'Каркас и стены', no: 'Обои, я уже выбрал рисунок', yes: 'Вот. Теперь видно, где ты будешь спорить из-за дивана.', bad: 'Обои на воздух не клеятся. Я пробовал в семьдесят девятом.' },
  { to: 7, q: 'Смотри, тучка идёт. Что успеем?', ok: 'Крышу', no: 'Чистовой пол', yes: 'Успели. Кот уже под крышей, он всегда первый узнаёт погоду.', bad: 'Пол под дождём станет лодкой. Сначала накрой.' },
  { to: 9, q: 'Сверху сухо. Дальше?', ok: 'Утепление и окна', no: 'Диван и чай', yes: 'Слышишь? Ветер остался снаружи. Это и есть дом.', bad: 'Чай остынет раньше, чем ты сядешь. Закрой стены.' },
  { to: 11, q: 'Остался один шаг.', ok: 'Фасад и чистовая отделка', no: 'Ещё один фундамент, про запас', yes: 'Красавец. Дом тоже ничего.', bad: 'Второй фундамент пригодится второму дому. А этому пора одеться.' },
];
// Лавка: искры учебные, зарабатываются только внутри истории
export const GOODS = [
  { ref: 'tpl:cars:kub', n: 'Машинка «Куб»', pr: 7, car: 1 }, { ref: 'tpl:cars:duna', n: 'Багги «Дюна»', pr: 8, car: 1 }, { ref: 'tpl:cars:kvadro', n: 'Квадроцикл', pr: 6, car: 1 },
  { ref: 'tpl:items:kostrovaya', n: 'Костровая чаша', pr: 3 }, { ref: 'tpl:items:kacheli', n: 'Качели', pr: 4 }, { ref: 'tpl:items:bench', n: 'Скамейка', pr: 2 }, { ref: 'tpl:items:piknik', n: 'Стол для пикника', pr: 3 }, { ref: 'tpl:items:shezlong', n: 'Шезлонг', pr: 3 }, { ref: 'tpl:items:skvorechnik', n: 'Скворечник', pr: 1 }, { ref: 'tpl:items:fonar', n: 'Фонарь', pr: 1 },
];
export const START = 6;
