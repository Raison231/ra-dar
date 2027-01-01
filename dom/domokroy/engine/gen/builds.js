// Здания, которые система придумала сама: вид дела × планировка × стиль × фасад × вывеска, доходные дома в три этажа, дома в новых красках.
// Адрес в мире 'tpl:genb:<id>': рецепт у всех игроков получается одинаковым, по сети едет только адрес. Без three.js.
import { makeBuilding, makeRooms } from '../outbuild/catalog.js';
import { newProject } from '../catalog.js';
import { tallDo } from '../tall.js';
import { BSIZE } from './bsizes.js';
// [id, название, группа, основа, настройки]
const B = (id, n, g, base, o = {}, d = '') => ({ id, n, g, base, o, d });
const flat = (id, n, o, d) => B(id, n, 'apart', 'flat', o, d), home = (id, n, pre, p, d) => B(id, n, 'home', 'pre:' + pre, p, d);
export const BUILDS = [
  // еда
  B('mayak', 'Кофейня «Маяк»', 'food', 'coffee', { variant: 'work', style: 'scandi', facade: 'wave', sign: 'МАЯК', obj: 'cup' }, 'Волна на фасаде, места с ноутбуком'),
  B('zerno', 'Кофе с собой «Зерно»', 'food', 'coffee', { variant: 'togo', style: 'loft', facade: 'loft', sign: 'ЗЕРНО', obj: 'cup' }, 'Маленькая, для угла улицы'),
  B('utro', 'Завтраки «Утро»', 'food', 'coffee', { variant: 'big', style: 'paris', facade: 'awning', sign: 'УТРО', obj: 'bread' }, 'Маркизы и кухня'),
  B('priliv', 'Рыбный ресторан «Прилив»', 'food', 'resto', { variant: 'bar', style: 'scandi', facade: 'wave', sign: 'ПРИЛИВ', terrace: 4500 }, 'Большая терраса к воде'),
  B('sad', 'Ресторан «Сад»', 'food', 'resto', { variant: 'small', style: 'green', facade: 'green', sign: 'САД', terrace: 4000 }, 'Живая стена и зелёная крыша'),
  B('dvor', 'Хинкальная «Двор»', 'food', 'khinkali', { variant: 'wine', style: 'georgian', facade: 'carved', sign: 'ДВОР' }, 'Резной фасад, винная комната'),
  B('pech', 'Пиццерия «Печь»', 'food', 'pizza', { variant: 'open', style: 'paris', facade: 'awning', sign: 'ПЕЧЬ', obj: 'pizza' }, 'Дровяная печь на виду'),
  B('kometa', 'Бургерная «Комета»', 'food', 'burger', { variant: 'kiosk', style: 'pop', facade: 'pop', sign: 'КОМЕТА', obj: 'burger' }, 'Яркий киоск'),
  B('volna', 'Суши «Волна»', 'food', 'sushi', { variant: 'bar', style: 'japan', facade: 'noren', sign: 'ВОЛНА', obj: 'roll' }, 'Фонари и рейки'),
  B('sneg', 'Джелато «Снег»', 'food', 'gelato', { variant: 'kiosk', style: 'retro', facade: 'diner', sign: 'СНЕГ', obj: 'cone' }, 'Киоск с рожком'),
  B('zakat', 'Бар «Закат»', 'food', 'barb', { variant: 'cocktail', style: 'neon', facade: 'lattice', sign: 'ЗАКАТ', obj: 'bottle' }, 'Светится вечером'),
  B('loza', 'Винотека «Лоза»', 'food', 'wineb', { variant: 'shop', style: 'georgian', facade: 'carved', sign: 'ЛОЗА', obj: 'bottle' }, 'Дегустации и магазин'),
  B('bulka', 'Пекарня «Булка»', 'food', 'bakery', { variant: 'cafe', style: 'scandi', facade: 'blade', sign: 'БУЛКА', obj: 'bread' }, 'Хлеб и столики'),
  // магазины и услуги
  B('stranica', 'Книжный «Страница»', 'shop', 'books', { variant: 'cafe', style: 'green', facade: 'green', sign: 'СТРАНИЦА', obj: 'book' }, 'Книги и кофе'),
  B('pion', 'Цветы «Пион»', 'shop', 'flowers', { variant: 'cafe', style: 'paris', facade: 'awning', sign: 'ПИОН', obj: 'flower' }, 'Цветы и столики'),
  B('nitka', 'Одежда «Нитка»', 'shop', 'boutique', { variant: 'show', style: 'scandi', facade: 'blade', sign: 'НИТКА' }, 'Шоурум и мастерская'),
  B('korzina', 'Продукты «Корзина»', 'shop', 'grocery', { variant: 'deli', style: 'pop', facade: 'pop', sign: 'КОРЗИНА' }, 'Магазин с кулинарией'),
  B('zabota', 'Клиника «Забота»', 'care', 'clinic', { variant: 'fam', style: 'scandi', facade: 'blade', sign: 'ЗАБОТА' }, 'Семейная клиника'),
  B('lokon', 'Салон «Локон»', 'care', 'beauty', { variant: 'hair', style: 'luxe', facade: 'brass', sign: 'ЛОКОН', obj: 'scissors' }, 'Латунные порталы'),
  B('sila', 'Зал «Сила»', 'care', 'fit', { variant: 'gym', style: 'loft', facade: 'loft', sign: 'СИЛА' }, 'Тренажёры и свет'),
  B('ulej', 'Коворкинг «Улей»', 'work', 'cowork', { variant: 'cafe', style: 'green', facade: 'wave', sign: 'УЛЕЙ' }, 'Рабочие места и кофе'),
  B('shkola', 'Школа «Росток»', 'work', 'school', { variant: 'art', style: 'pop', facade: 'pop', sign: 'РОСТОК', obj: 'book' }, 'Классы и мастерская'),
  B('detki', 'Детский клуб «Кит»', 'work', 'kidsc', { variant: 'edu', style: 'scandi', facade: 'wave', sign: 'КИТ' }, 'Занятия и игры'),
  B('risunok', 'Галерея «Штрих»', 'fun', 'gallery', { variant: 'cafe', style: 'neon', facade: 'lattice', sign: 'ШТРИХ', obj: 'gem' }, 'Кружево из света'),
  B('scena', 'Зал «Сцена»', 'fun', 'event', { variant: 'stage', style: 'loft', facade: 'loft', sign: 'СЦЕНА' }, 'Концерты и лекции'),
  B('piksel', 'Игровой зал «Пиксель»', 'fun', 'arcade', { variant: 'hall', style: 'neon', facade: 'neon', sign: 'ПИКСЕЛЬ' }, 'Автоматы и неон'),
  // ночлег
  B('briz', 'Отель «Бриз»', 'stay', 'hotel', { variant: 'six', style: 'scandi', facade: 'wave', sign: 'БРИЗ' }, 'Шесть номеров, волна на фасаде'),
  B('gora', 'Отель «Гора»', 'stay', 'hotel', { variant: 'six', style: 'georgian', facade: 'carved', sign: 'ГОРА' }, 'Камень и резьба'),
  B('nochleg', 'Хостел «Гамак»', 'stay', 'hostel', { variant: 'two', style: 'pop', facade: 'pop', sign: 'ГАМАК' }, 'Две спальни и кухня'),
  B('stoyanka', 'Мотель «Трасса»', 'stay', 'hotel', { variant: 'motel', style: 'retro', facade: 'diner', sign: 'ТРАССА' }, 'Номера с отдельным входом'),
  // три этажа
  flat('dohod1', 'Доходный дом, кирпич', { clad: 'clinker', tint: 0 }, 'Три этажа, квартиры с балконом'), flat('dohod2', 'Доходный дом, зелёный', { clad: 'plaster', tint: 5 }, 'Три этажа'),
  flat('dohod3', 'Доходный дом, белый', { clad: 'plaster', tint: 3 }, 'Три этажа, терраса на крыше'), flat('dohod4', 'Доходный дом, дерево', { clad: 'larchV' }, 'Три этажа, лиственница'),
  // дома в новых красках
  home('barnk', 'Барнхаус, кирпич', 'barn', { clad: 'clinker' }, 'Знакомая форма, новый фасад'), home('barnb', 'Барнхаус, белый', 'barn', { clad: 'plaster', tint: 3 }, 'Светлая штукатурка'),
  home('balkk', 'Дом с балконом, кирпич', 'balk', { clad: 'clinker' }, 'Для городской улицы'), home('balks', 'Дом с балконом, зелёный', 'balk', { clad: 'plaster', tint: 5 }, 'Оливковая штукатурка'),
  home('longc', 'Длинный дом, камень', 'long', { clad: 'stone' }, 'Камень до карниза'), home('mansk', 'Мансардный дом, кирпич', 'manst', { clad: 'clinker' }, 'Городской вид'),
  home('scanb', 'Скандинавский, белый', 'gscand', { clad: 'plaster', tint: 3 }, 'С пристроенным гаражом'), home('ecot', 'Экодом, тёмный', 'ecoh', { clad: 'fibre', tint: 1 }, 'Графитовый фасад'),
];
const by = new Map(BUILDS.map(b => [b.id, b])); export const buildOf = id => by.get(id);
const wrap = (n, mods) => ({ ...newProject('barn'), name: n, preset: undefined, site: undefined, mods });
const FLAT = [['live', 24], ['kitchen', 12], ['wc', 3], ['hall', 10], ['sleep', 14], ['sleep', 14], ['bathroom', 6], ['sleep', 13], ['bathroom', 5]];
export function recipe(id) {
  const b = by.get(id); if (!b) throw Error('Такого здания нет');
  if (b.base.startsWith('pre:')) { const P = newProject(b.base.slice(4)); for (const m of P.mods) if (m.fam === 'house' && m.p) Object.assign(m.p, b.o); return { ...P, name: b.n, preset: undefined, site: undefined }; }
  if (b.base === 'flat') { const r = makeRooms({ name: b.n, kind: 'house', floors: 2, form: 'flat', found: 'slab', H: 3000, rooms: FLAT.map(([u, area]) => ({ u, area })), ...b.o }); tallDo(r.mods[0], { floors: 3 }); return wrap(b.n, r.mods); }
  const r = makeBuilding(b.base, { ...b.o, name: b.n }); return wrap(b.n, r.mods);
}
export const sizeOf = id => BSIZE[id] || [10, 5, 12];
export const nameOf = id => by.get(id)?.n || 'Здание';
