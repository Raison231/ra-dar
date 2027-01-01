// Чем можно пользоваться в доме и на участке: вид вещи → что с ней делают. Без three.js и страницы.
import { seatOf } from '../walk/nav.js';
// a: вид действия, def: состояние «как построено», on/off: подписи кнопки
const A = {}, put = (l, o) => l.split(' ').forEach(k => { A[k] = { ...A[k], ...o }; });
put('pend globe rattl linear ring spot floorl floorp tablel mush sconce neon fan lantern', { a: 'light', def: 1, on: 'Включить свет', off: 'Выключить свет' });
put('tv proj', { a: 'tv', def: 0, n: 4, on: 'Включить экран', next: 'Другой канал' });
put('pc oarc ogame oboard fkiosk', { a: 'tv', def: 0, n: 2, on: 'Включить экран', off: 'Выключить экран' });
put('vinyl speak fdj', { a: 'music', def: 0, on: 'Включить музыку', off: 'Выключить музыку' });
put('piano', { a: 'note', on: 'Играть' });
put('fpl stove hang bio firep hmang hwood candle', { a: 'fire', def: 1, on: 'Разжечь', off: 'Погасить' });
put('saunas okit hplita hgrill', { a: 'fire', def: 0, on: 'Разжечь', off: 'Погасить' });
put('shower vanity tub psink phand kit ice hot pooli bwashc', { a: 'water', def: 0, on: 'Включить воду', off: 'Закрыть воду' });
put('wc', { a: 'flush', on: 'Смыть' });
put('fridge pcold pfreez tcool', { a: 'open', in: 'food', def: 0, on: 'Открыть', off: 'Закрыть' });
put('ward olock mcab hall', { a: 'open', in: 'cloth', def: 0, on: 'Открыть', off: 'Закрыть' });
put('chest tall tvs', { a: 'open', in: 'box', def: 0, on: 'Открыть', off: 'Закрыть' });
put('curt roman', { a: 'curtain', def: 0, on: 'Открыть шторы', off: 'Закрыть шторы' });
put('washer cwash cdry hmix pmix hcombi pdish hboil hfry hbake hpizza csaw cdust ccomp cplot oprint ac massage fgrind pslice', { a: 'hum', def: 0, on: 'Запустить', off: 'Остановить' });
put('mirr mirrf bmirr tfit', { a: 'look', on: 'Сменить образ' });
put('punch', { a: 'punch', on: 'Ударить' });
put('bowl', { a: 'take', give: 'яблоко', on: 'Взять яблоко' }); put('tfruit', { a: 'take', give: 'арбуз', on: 'Взять арбуз' }); put('sburger', { a: 'take', give: 'бургер', on: 'Взять бургер' }); put('spizza', { a: 'take', give: 'пицца', on: 'Взять пиццу' }); put('scake fcase', { a: 'take', give: 'торт', on: 'Взять торт' }); put('fgel', { a: 'take', give: 'мороженое', on: 'Взять мороженое' }); put('fcoffee scups', { a: 'take', give: 'кофе', on: 'Налить кофе' });
const FOOD = ['яблоко', 'торт', 'бургер', 'мороженое', 'арбуз', 'пицца'];
// Места: сколько человек и где. В миллиметрах от середины, перед смотрит в +Z
const MORE = { fbench: 450, fbooth: 450, bchairh: 480, bbarbc: 480, bpedi: 480, bwashc: 450 }, BEDS = { mdent: 700, bcouch: 700, mexam: 700, bunk: 420, housebed: 420, yoga: 20, pool: 0 }, SETS = { ytable: { k: 'sit', h: 450, at: [[-550, 640, 180], [550, 640, 180], [-550, -640, 0], [550, -640, 0]] }, ydine: { k: 'sit', h: 460, at: [[-480, 820, 180], [480, 820, 180], [-480, -820, 0], [480, -820, 0]] }, ysofa: { k: 'sit', h: 420, at: [[-800, -700, 0], [0, -700, 0], [800, -700, 0]] }, ylounge: { k: 'lie', h: 380, at: [[-700, 0, 0], [700, 0, 0]] }, yfirepit: { k: 'sit', h: 430, at: [[0, 1700, 180], [0, -1700, 0], [1700, 0, -90], [-1700, 0, 90]] } };
const SWAY = new Set(['rock', 'swing', 'swingo', 'hammock']), WET = new Set(['tub', 'hot', 'ice']);
// Вещи участка под теми же именами
const YARD = { bench: 'bench', swing: 'swingo', swing2: 'swingo', hammock: 'hammock', egg: 'swing', firebowl: 'firep', bbq: 'okit', pizza: 'hwood', hottub: 'hot', shower: 'shower', hose: 'psink', table: 'ytable', dine: 'ydine', sofa: 'ysofa', lounge: 'ylounge', firepit: 'yfirepit' }, TPL = { stul: 'chair', taburet: 'stool', lavka: 'bench', krovat: 'bed', shkaf: 'ward', tumba: 'chest' };
put('yfirepit', { a: 'fire', def: 1, on: 'Разжечь', off: 'Погасить' });
export const yardType = t => YARD[t] || null, tplType = src => TPL[String(src || '').split(':')[2]] || null;
export const actOf = t => A[t] || null;
export const foodAt = n => FOOD[n % FOOD.length];
// Все места вещи: [{ k, h, x, z, r, sway, wet }] в её осях
export function seatsOf(it) {
  const X = SETS[it.t], tag = { sway: SWAY.has(it.t), wet: WET.has(it.t) }; if (X) return X.at.map(([x, z, r]) => ({ k: X.k, h: X.h, x, z, r, ...tag })); const q = seatOf(it) || (MORE[it.t] ? { k: 'sit', h: MORE[it.t] } : BEDS[it.t] ? { k: 'lie', h: BEDS[it.t] } : null); if (!q) return [];
  const [w, , d] = it.s; if (q.k === 'sit') { const n = ['wc', 'polok'].includes(it.t) ? Math.max(1, it.t === 'wc' ? 1 : Math.floor(w / 650)) : Math.max(1, Math.min(6, Math.floor((w - 200) / 560))), st = n > 1 ? (w - 360) / n : 0, z = ['sofa3', 'sofal', 'arm', 'osofa', 'chaise', 'fbench'].includes(it.t) ? d * .1 : it.t === 'polok' ? d * .25 : ['sofac', 'sofar'].includes(it.t) ? -d * .18 : 0; return Array.from({ length: n }, (_, i) => ({ k: 'sit', h: q.h, x: (i - (n - 1) / 2) * st, z, r: 0, ...tag })); }
  if (WET.has(it.t) && w > 1500 && d > 1500) return [[0, -d * .28, 0], [0, d * .28, 180], [-w * .28, 0, 90], [w * .28, 0, -90]].map(([x, z, r]) => ({ k: 'sit', h: q.h, x, z, r, ...tag })); const along = w > d * 1.3, r = along ? 90 : 0; return (!along && w > 1350 ? [-w * .23, w * .23] : [0]).map(x => ({ k: 'lie', h: q.h, x, z: 0, r, ...tag }));
}
