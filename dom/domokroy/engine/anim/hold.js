// Как держат вещь и каким движением ею работают. Без three.js и страницы. Договор: /mnt/project-files/update-2027/dvizheniya.md
// Оси фигуры: +X влево, +Y вверх, +Z вперёд. Ноль посередине между плечами, единица это длина руки.
// R место правой кисти; d куда смотрит перед вещи (+Z), u куда её верх (+Y); two: где на вещи вторая рука, метры вдоль +Z (at: точка [x, y, z])
// b наклон корпуса [вперёд, поворот влево, набок]; fp [x, y, z, dx, dy, dz] вид из глаз; aim: вещь следует за взглядом
const H = (R, d, o = {}) => ({ R, d, ...o });
export const HOLDS = {
  shaft: H([-.36, -.47, .36], [-.1, .86, -.5], { fp: [.06, -.1, .02, .28, .9, .5], gait: .5 }),              // на плече
  ready: H([-.16, -.52, .5], [.35, .62, .7], { two: 1, b: [.1, -.12, 0], fp: [.06, -.1, .02, .28, .9, .5], gait: .3 }),
  blade: H([-.46, -.78, .24], [.06, .42, .9], { fp: [.02, -.06, .02, .3, .8, .62], gait: 1 }),
  guard: H([-.06, -.22, .5], [0, 0, 1], { fp: [.06, .02, .02, .12, 0, 1], gait: .2 }),
  gun: H([-.24, -.52, .6], [.12, -.3, .95], { fp: [0, 0, 0, .04, .03, 1], gait: .35 }),
  gun2: H([-.24, -.5, .46], [.4, -.22, .9], { two: 1, b: [.04, -.1, 0], fp: [0, 0, 0, .05, .03, 1], gait: .3 }),
  bow: H([-.42, -.72, .36], [.15, -.25, .96], { u: [.35, .9, .2], fp: [.02, 0, 0, .04, 0, 1], gait: .8 }),
  torch: H([-.36, -.16, .56], [0, -.12, 1], { fp: [0, .03, .02, .1, 0, 1], gait: .15 }),
  beam: H([-.34, -.3, .6], [0, 0, 1], { aim: 1, fp: [0, 0, 0, .06, .05, 1], gait: .2 }),
  high: H([-.26, .2, .5], [0, 0, 1], { fp: [.02, .06, 0, 0, 0, 1], gait: .1 }),
  cup: H([-.28, -.46, .56], [0, 0, 1], { fp: [0, 0, 0, 0, 0, 1], gait: .15 }),
  ball: H([-.38, -.62, .42], [0, 0, 1], { fp: [0, 0, 0, 0, 0, 1], gait: .6 }),
  big: H([-.26, -.42, .62], [0, 0, 1], { hug: 1, b: [-.06, 0, 0], fp: [.08, 0, 0, 0, 0, 1], gait: .15 }),
  guitar: H([-.12, -.52, .36], [.93, .3, -.12], { u: [-.12, .1, .99], two: .42, fp: [.12, -.05, .05, .8, .3, .5], gait: .2 }),
  drum: H([-.02, -.58, .42], [0, 0, 1], { fp: [.1, -.08, .03, 0, 0, 1], gait: .1 }),
  boom: H([-.34, .16, .12], [-1, 0, .05], { fp: [0, 0, 0, 0, 0, 1], gait: .1 }),
  spear: H([-.44, -.44, .22], [0, .16, 1], { fp: [0, 0, 0, .05, .08, 1], gait: .5 }),
  flag: H([-.3, -.36, .52], [0, -.1, 1], { two: 1, fp: [0, 0, 0, .1, -.1, 1], gait: .2 }),
  rod: H([-.26, -.5, .5], [.1, .5, .86], { fp: [0, 0, 0, .1, .35, .95], gait: .3 }),
  thing: H([-.34, -.56, .5], [0, 0, 1], { fp: [0, 0, 0, .08, 0, 1], gait: .4 }),
};
// Вещь → хват и движение. u = use из рецепта, size [x, y, z] в мм
const BY = {
  kirka: ['shaft', 'pick', -.17], lopata: ['shaft', 'shovel', -.33], nasyp: ['shaft', 'pat', -.33], topor: ['shaft', 'axe', -.15], molot: ['shaft', 'maul', -.1], bita: ['shaft', 'bat', -.09], palka: ['blade', 'sword'],
  mech: ['blade', 'sword'], svetmech: ['blade', 'sword'], skovoroda: ['blade', 'bonk'], shchit: ['guard', 'bash'],
  luk: ['bow', 'bow'], arbalet: ['gun2', 'rifle', .26], rogatka: ['cup', 'sling'], pushka: ['gun2', 'cannon', .2], salut: ['gun2', 'cannon', .16], trubka: ['ball', 'blow'], prashcha: ['ball', 'whirl'],
  kopyo: ['spear', 'spear'], tarelka: ['ball', 'frisbee'], bumerang: ['ball', 'frisbee'], podkova: ['ball', 'frisbee'], kolco2: ['ball', 'frisbee'], samolet: ['cup', 'dart'], drotik: ['cup', 'dart'],
  fakel: ['torch', 'lift'], svecha: ['cup', 'lift'], lampada: ['torch', 'lift'], fonarik: ['beam', 'lift'], kaskasvet: ['cup', 'lift'],
  gitara: ['guitar', 'strum', .42], baraban: ['drum', 'drum'], truba: ['cup', 'horn'], rupor: ['cup', 'horn'], kolokol: ['cup', 'bell'], kolonka: ['boom', 'lift'],
  benzopila: ['gun2', 'saw', .16], otboy: ['gun2', 'drill', .1], prohod: ['gun2', 'drill', .1], ognetush: ['big', 'spray'], leyka: ['ball', 'pour'], kist: ['cup', 'brush'], udochka: ['rod', 'cast'], truba2: ['cup', 'spy'], palochka: ['cup', 'wand'], metla: ['rod', 'lift'], flag: ['flag', 'flag', -.16], korona: ['cup', 'flagup'], semena: ['cup', 'sow'],
};
const KIND = { shoot: ['gun', 'pistol'], throw: ['ball', 'throw'], swing: ['blade', 'sword'], dig: ['shaft', 'shovel', -.25], drill: ['gun2', 'drill', .1], saw: ['gun2', 'saw', .15], light: ['torch', 'lift'], sound: ['cup', 'bell'], spray: ['gun', 'spray'], wind: ['gun', 'spray'], bubble: ['cup', 'blowup'], fly: ['cup', 'lift'], glide: ['high', 'lift'], hook: ['gun', 'pistol'], pull: ['rod', 'cast'], magic: ['cup', 'wand'], wonder: ['cup', 'wand'], grow: ['cup', 'sow'], zoom: ['cup', 'spy'], eat: ['cup', 'eat'], wave: ['cup', 'flagup'] };
export function gripOf(u = {}, size = [200, 200, 200]) {
  let g = BY[u.id] || KIND[u.k] || ['thing', 'lift']; const L = Math.max(...size);
  if (!BY[u.id]) { if (u.k === 'shoot' && (u.hold === 2 || size[2] > 620)) g = ['gun2', 'rifle', .2]; if (u.k === 'shoot' && u.str) g = ['bow', 'bow']; if (u.k === 'swing' && u.slow) g = ['shaft', 'maul', -.1]; if (u.k === 'swing' && u.chop) g = ['shaft', 'axe', -.15]; if (u.tool === 'pick') g = ['shaft', 'pick', -.17]; }
  if (['throw', 'sit', 'switch', 'bounce', 'target', 'text', undefined].includes(u.k) && !BY[u.id] && (Math.min(...[...size].sort((a, b) => b - a).slice(0, 2)) > 260 || L > 700) || u.big) g = ['big', 'heave'];
  return { hold: g[0], act: g[1], two: g[2] ?? null };
}
