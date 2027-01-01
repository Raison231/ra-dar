// Крафт с нейросетью: берёт вещи со стола и придумывает одну новую. Без неё всё остальное работает как обычно. Слой: update-2027/neyroset.md
import { toAsset } from '../../engine/assets/format.js';
import { shortOf } from '../../engine/items/about.js';
import { gearOf } from '../../engine/items/index.js';
const sample = () => window.__app?.sample;
export const ready = () => !!sample() && (!window.domKey?.has || !!window.domKey.has());
const R = `\nЭто игровой предмет: его держат в руке и сразу используют. Перед предмета смотрит в +Z, размеры настоящие. Добавь в ответ "use": {"k": одно из shoot, throw, swing, saw, dig, light, sound, spray, fly, glide, eat, wave, "grip":[x,y,z] точка хвата, "v": скорость снаряда м/с, "ammo": одно из strela, kamen, porolon, voda, ogon, molniya, snezhok, yadro, arbuz, tort, "power": 1–16, "c": для spray water, fire, paint или foam, "s": для sound gitara, piano, baraban, truba, kolokol или gudok} и "why": одна фраза по-русски, что дала каждая вещь. До 30 деталей.
Предмет получается крафтом. Соедини вещи в одну новую: в ней видны черты каждой, а работает она неожиданно, но понятно из чего. Имя короткое, на русском, не повторяй имена исходных вещей через дефис.\nСоединяют: `;
const KIND = ['shoot', 'throw', 'swing', 'saw', 'dig', 'light', 'sound', 'spray', 'fly', 'glide', 'eat', 'wave'];
const num = (v, d, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d, from = (v, L, d) => L.includes(v) ? v : d;
export function useFrom(u = {}) {
  const k = from(u.k, KIND, 'throw'), o = { k, v: num(u.v, k === 'shoot' ? 30 : 10, 1, 90), power: num(u.power, 7, 1, 16), ammo: gearOf(u.ammo) ? u.ammo : 'porolon', c: from(u.c, ['water', 'fire', 'paint', 'foam'], 'water'), s: from(u.s, ['gitara', 'piano', 'baraban', 'truba', 'kolokol', 'gudok'], 'kolokol') };
  if (Array.isArray(u.grip) && u.grip.length === 3 && u.grip.every(Number.isFinite)) o.grip = u.grip; return o;
}
// L: записи рюкзака, have(e): сколько есть. Вещи не тратятся, пока ответа нет
export async function invent(L, have) {
  const [{ check }, { SPEC, TEXT }] = await Promise.all([import('../predmet/ai.js'), import('../predmet/prompt.js')]);
  const s = check(await sample().json(TEXT + SPEC + R + L.map(e => String(e.n).slice(0, 60)).join(' + '), { modelTier: 'complex', cache: false, tag: 'craft' })), use = useFrom(s.use), why = String(s.why || '').slice(0, 160), name = String(s.name || L.map(e => e.n).join(' и ')).slice(0, 48); delete s.why; s.use = use; s.name = name;
  return { id: 'ai', mix: 1, n: name, text: why || shortOf(use), need: L.map(e => ({ e, q: 1, n: e.n, have: have(e) })), ok: true, asset: toAsset('items', { items: [{ spec: s, name }], name }), out: { q: 1 } };
}
