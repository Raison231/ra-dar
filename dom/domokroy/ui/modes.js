// Дополнительные режимы открытого дома. Каждый живёт в своём файле и подключается одной строкой.
// Договор: /mnt/project-files/update-2027/podklyuchenie.md. on: 1 ставит владелец ui/app.js, когда режим проверен.
// stage: 1 режим работает прямо в сцене дома и рисует свою панель (#side) и полку (#dock)
// id маршрут (#id и #id-…), src модуль экрана, key поле проекта P[key], scene модуль, который добавляет объекты в сцену дома
export const MODES = [
  { id: 'pribory', n: 'Приборы', src: './devices/index.js', key: '_dev', stay: 1, on: 1 },
  { id: 'risovat', n: 'Нарисовать дом', src: './draw/index.js', key: '_draw', stage: 1, on: 1 },
  { id: 'obust', n: 'Обустройство', src: './interior.js', key: 'interior', on: 1 },
  { id: 'progulka', n: 'Прогулка', src: './walk/index.js', key: 'walk', stay: 1, on: 1 },
  { id: 'syuzhet', n: 'Сюжет', src: './story/index.js', key: '_story', stay: 1, on: 1 },
  { id: 'mir', n: 'Мир', src: './world/index.js', key: 'world', stay: 1, on: 1 },
  { id: 'veshchi', n: 'Мои вещи', src: './veshchi.js', key: 'things', stay: 1, scene: './assets/house.js', on: 1 },
  { id: 'uchastok', n: 'Участок', src: './yard/index.js', key: 'yard', stay: 1, stage: 1, scene: './yard/scene.js', on: 1 },
  { id: 'postroyki', n: 'Постройки', src: './outbuild/index.js', key: '_out', stage: 1, on: 1 },
  { id: 'podzemnoe', n: 'Под землёй', src: './under/index.js', key: '_under', stage: 1, on: 1 },
  { id: 'elektrika', n: 'Электрика', src: './seti/power.js', key: 'seti', stage: 1, on: 1 },
  { id: 'voda', n: 'Вода', src: './seti/water.js', key: 'seti', stage: 1, on: 1 },
  { id: 'ceny', n: 'Цены', src: './prices/index.js', key: 'ceny', stage: 1, on: 1 },
  { id: 'komplekt', n: 'Комплекты', src: './prices/kits.js', key: '_kit', on: 1 },
  { id: 'karta', n: 'Карта', src: './map/index.js', key: 'map', stay: 1, stage: 1, scene: './map/scene.js', on: 1 },
  { id: 'zavody', n: 'Производства', src: './suppliers/index.js', key: '_sup', stay: 1, on: 1 },
  { id: 'zakaz', n: 'На заказ', src: './fab/index.js', key: '_fab', stay: 1, on: 1 },
  { id: 'syomka', n: 'Съёмка', src: './film.js', key: 'films', stay: 1, on: 1 },
  { id: 'proekt', n: 'Страница проекта', src: './sales.js', key: 'sales', stay: 1, on: 1 },
];
// Поля проекта, у которых своя история: отмена в «Домах» их не откатывает
export const KEEP = MODES.map(m => m.key);
// stay: 1 остаётся при выборе другого дома на том же участке (обстановка уходит вместе со старым домом, отмена её вернёт)
export const stay = P => Object.fromEntries(MODES.filter(m => m.stay && P[m.key] !== undefined).map(m => [m.key, P[m.key]]));
const cache = new Map();
export const modeOf = h => MODES.find(m => m.on && (h === m.id || h.startsWith(m.id + '-')));
export const loaded = m => m && cache.get(m.src);
export async function load(m) { if (!cache.has(m.src)) cache.set(m.src, await import(m.src)); return cache.get(m.src); }
export const keep = (from, to) => { for (const k of KEEP) if (from[k] !== undefined) to[k] = from[k]; else delete to[k]; return to; };
// Слои сцены, которые видны и без открытия режима: грузятся, только если в проекте есть данные
let brand = 0;
export function scenes(V, P) { if (P.brands && !brand) { brand = 1; import('./brand/project.js').then(x => x.watch({ view: V })).catch(e => { brand = 0; console.error(e); }); } for (const m of MODES) if (m.on && m.scene && P[m.key] && !m.ready) { m.ready = 1; import(m.scene).then(x => V.overlay(m.key, x.default)).catch(e => { m.ready = 0; console.error(e); }); } }
