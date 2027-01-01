// Существа мира: кто это, где живёт, что любит, насколько опасен. Без three.js и страницы. Договор: update-2027/sushchestva.md
// mood  mir: первым не трогает и не дерётся; spit: спит, злится, если ударить; zlo: бросается сам
// h, r  рост и полуширина, м    v  шаг, м/с    run  бег    fly  на какой высоте летает    hp  сколько ударов держит
// likes коды материалов рюкзака, eat: любит любую еду    skill  чем помогает другом    loot  что остаётся после победы
// Коды навсегда: они лежат у игроков в списке друзей
export const KINDS = {
  krot: { n: 'Крот-рудокоп', a: 'крота', mood: 'mir', h: .8, r: .34, v: .8, run: 3.4, hp: 3, likes: ['ug', 'fe', 'cu'], like: 'уголь, железо и медь', skill: 'lead', voice: 190, gift: [['ug', 4], ['fe', 2], ['cu', 2], ['au', 1]], d: 'Роет ходы и чует клады' },
  grib: { n: 'Грибок', a: 'грибка', mood: 'mir', h: .75, r: .32, v: .6, run: 3, hp: 3, likes: ['gm', 'ze'], like: 'светящийся мох и землю', skill: 'light', voice: 520, gift: [['gm', 3], ['ug', 1]], d: 'Светит в темноте' },
  ush: { n: 'Ушан', a: 'ушана', mood: 'mir', h: .4, r: .3, v: 1.8, run: 5, fly: 1.7, hp: 2, likes: ['fo'], eat: 1, like: 'еду и окаменелости', skill: 'scout', voice: 980, gift: [['sl', 2], ['fo', 1]], d: 'Слышит опасность раньше всех' },
  hrust: { n: 'Хрусталик', a: 'хрусталика', mood: 'mir', h: .5, r: .36, v: .7, run: 3.2, hp: 4, likes: ['am', 'sl', 'ag'], like: 'соль, серебро и аметист', skill: 'light', voice: 760, gift: [['am', 1], ['sl', 3], ['em', 1]], d: 'Самоцветный ёж, светится' },
  lis: { n: 'Лис', a: 'лиса', mood: 'mir', h: .62, r: .3, v: 1.3, run: 5.2, hp: 3, likes: [], eat: 1, like: 'любую еду', skill: 'lead', voice: 430, gift: [['cu', 2], ['ag', 1]], d: 'По запаху находит зарытое' },
  zay: { n: 'Заяц', a: 'зайца', mood: 'mir', h: .55, r: .22, v: 1.5, run: 6, hop: 1, hp: 2, likes: ['gm', 'sl'], eat: 1, like: 'любую еду и соль', skill: 'gift', voice: 640, gift: [['sl', 3], ['gm', 2], ['cu', 2]], d: 'Чаще других приносит подарки' },
  fil: { n: 'Филин', a: 'филина', mood: 'mir', h: .62, r: .3, v: 1.6, run: 5, fly: 1.5, hp: 3, likes: ['ag'], eat: 1, like: 'еду и серебро', skill: 'scout', voice: 260, gift: [['ag', 2], ['fo', 2]], d: 'Видит ночью и предупреждает' },
  lesh: { n: 'Лешик', a: 'лешика', mood: 'mir', h: .95, r: .34, v: .8, run: 3.2, hp: 4, likes: ['ze', 'gm'], like: 'землю и светящийся мох', skill: 'grow', voice: 300, gift: [['gm', 2], ['cu', 1], ['em', 1]], d: 'Выращивает деревья' },
  ogon: { n: 'Огонёк', a: 'огонька', mood: 'mir', h: .5, r: .3, v: 1.1, run: 4, fly: 1.2, hp: 2, likes: ['gm', 'am'], like: 'светящийся мох и аметист', skill: 'lead', light: 1, voice: 880, gift: [['am', 1], ['gm', 2]], d: 'Светит и ведёт к кладам' },
  kap: { n: 'Капля', a: 'каплю', mood: 'zlo', h: .6, r: .38, v: .8, run: 2.9, hop: 1, hp: 3, likes: ['sl', 'gm'], like: 'соль и светящийся мох', skill: 'guard', weak: 'fire', voice: 340, gift: [['sl', 2], ['gm', 2]], loot: [['gm', 2], ['sl', 2]], d: 'Прыгает на обидчиков' },
  kam: { n: 'Каменюка', a: 'каменюку', mood: 'spit', h: 1.7, r: .7, v: .5, run: 2.1, hp: 8, dmg: 2, slow: 1, likes: ['fe', 'au', 'di'], like: 'железо, золото и алмазы', skill: 'guard', voice: 80, gift: [['fe', 3], ['cb', 4], ['au', 1]], loot: [['fe', 4], ['au', 2], ['cu', 3]], d: 'Каменный великан, встаёт за вас горой' },
  ugol: { n: 'Уголёк', a: 'уголька', mood: 'zlo', h: .55, r: .3, v: 1, run: 3.1, fly: .7, hp: 3, likes: ['ug'], like: 'уголь', skill: 'guard', weak: 'water', light: 1, voice: 600, gift: [['ug', 4], ['ob', 2]], loot: [['ug', 4], ['ob', 2]], d: 'Горячая голова, боится воды' },
  buka: { n: 'Бука', a: 'буку', mood: 'zlo', h: 1.15, r: .4, v: .9, run: 3, hp: 4, likes: ['gm', 'am', 'ug'], like: 'светящийся мох, аметист и уголь', skill: 'guard', weak: 'light', voice: 130, gift: [['ug', 3], ['am', 1]], loot: [['ug', 2], ['am', 1], ['ag', 1]], d: 'Выходит в темноте, не любит свет' },
};
export const IDS = Object.keys(KINDS), kind = k => Object.hasOwn(KINDS, k) ? KINDS[k] : null;
// Сколько сердец до дружбы и предел
export const FRIEND = 3, BEST = 6, MAXF = 8;
// Силы игрока: появляются только в драке и сами возвращаются
export const POWER = 5;
export const evil = K => K.mood === 'zlo', likes = (K, e) => !!e && (K.likes.includes(e.m) || !!K.eat && e.use?.k === 'eat');
// Сила удара: how из правил предметов (cut, hit, fire, water, shock, light, boom), power у меча около 7, у стрелы около 5
export const damage = (K, how, power = 4) => { let d = how === 'boom' ? 5 : how === 'hand' ? 1 : power >= 10 ? 3 : power >= 6 ? 2 : 1; if (['paint', 'wind', 'grow', 'magnet'].includes(how)) d = 0; if (how === 'water') d = K.weak === 'water' ? 3 : 0; if (K.weak === how) d = Math.max(3, d * 2); return d; };
