// Рецепты станков. Без three.js и страницы. Формат общий с крафтом (engine/craft/list.js, update-2027/kraft.md), поэтому книга рецептов и карта взаимодействий берут LIST отсюда.
// Печь, дробилка и пресс знают ещё и рецепты крафта со своим at. Договор: update-2027/mehanizmy.md
import { LIST as CRAFT, read } from '../craft/list.js';
export const NEW = { fp: { n: 'Железный лист', c: 0xaab4bd }, bd: { n: 'Бриллиант', c: 0xdffaff }, eg: { n: 'Огранённый изумруд', c: 0x3cf08c }, // материалы, которые дают только станки
  ci: { n: 'Слиток меди', c: 0xd9793f }, fi: { n: 'Слиток железа', c: 0xc9ced3 }, si: { n: 'Сталь', c: 0x8b98a6 }, gi: { n: 'Слиток серебра', c: 0xeaf1f6 }, zi: { n: 'Слиток золота', c: 0xffc632 } }; // эти ведёт крафт, здесь запас на случай, если его модуля нет
// строка | пояснение | 1: неожиданное
const R = `
mxlm М b:gl×1+m:gm×1 b:lm×2 @furnace:8:only|Мох из пещер светится и внутри стекла|1
mxgl М b:sa×1 b:gl×1 @furnace:4:only|Песок плавится в стекло
mxst М b:cb×1 b:st×1 @furnace:3:only|Булыжник становится ровным камнем
mxug М b:lo×1 m:ug×1 @furnace:5:only|Бревно без воздуха превращается в уголь
mxem М m:fo×3 m:em×1 @crusher:10:only|Внутри древних костей иногда прячется камень|1
mxsl М m:am×1 m:sl×2 @crusher:5:only|Кристалл рассыпается белым порошком|1
mxsa М b:cb×1 b:sa×1 @crusher:3:only|Булыжник размалывается в песок
mxcb М b:st×1 b:cb×1 @crusher:2:only|Камень колется обратно в булыжник
mxsg М b:gl×1 b:sa×1 @crusher:2:only|Стекло можно вернуть в песок
mxze М b:br×1 m:ze×1 @crusher:2:only|Кирпич рассыпается в землю
mxdi М m:ug×16 m:di×1 @press:30:only|Уголь под огромным давлением становится алмазом|1
mxob М b:gl×4+m:ug×1 b:ob×1 @press:12:only|Вулканическое стекло без вулкана|1
mxma М b:st×2+m:sl×1 b:ma×2 @press:8:only|Камень с солью под давлением превращается в мрамор|1
mxfp М m:fi×1 m:fp×2 @press:4:only|Слиток раскатывается в два листа
mxbd М m:di×1 m:bd×1 @cutter:14:only|Огранка: 57 граней вручную не сделать
mxeg М m:em×1 m:eg×1 @cutter:10:only|Огранка делает камень ярче
mxvi М m:am×1+b:gl×2 b:vi×3 @cutter:8:only|Аметистовая крошка красит стекло|1`.trim().split('\n').map(l => l.split('|'));
export const LIST = R.map(q => read(q[0]));
const AT = ['furnace', 'crusher', 'press', 'cutter'], two = s => s.slice(2), note = new Map(R.map((q, i) => [LIST[i].id, q]));
// Вид для расчёта: in [[код, сколько]], out [код, сколько]; код из двух букв, у материалов и блоков они не совпадают
const flat = r => AT.includes(r.at) && [...r.need, r.out].every(q => /^[mb]:[a-z]{2}$/.test(q.id)) ? [{ id: r.id, at: r.at, in: r.need.map(q => [two(q.id), q.q]), out: [two(r.out.id), r.out.q], sec: r.sec, w: note.get(r.id)?.[1] || '', ...(note.get(r.id)?.[2] ? { wow: 1 } : {}) }] : [];
// Сам станок выбирает ценное. Кирпич и камень плавит, когда их положил человек или выбрал рецепт: иначе завод сжёг бы на них весь уголь
export const plain = r => r.at === 'furnace' && r.in.some(q => q[0] === 'ze' || q[0] === 'cb');
// Сложное раньше простого: сталь раньше слитка, стекло с солью раньше кирпича
export const RECIPES = [...CRAFT, ...LIST].flatMap(flat).sort((a, b) => plain(a) - plain(b) || b.in.length - a.in.length);
export const byAt = at => RECIPES.filter(r => r.at === at);
// Что можно сделать из вещи с этим кодом и где
export const uses = code => RECIPES.filter(r => r.in.some(q => q[0] === code));
