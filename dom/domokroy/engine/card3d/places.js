// Места для 3D-карточек. pano: круговой снимок настоящего места из «Домов» и «Тест-драйва» (картинки в card3d/l/), room: комната, spot: стоянка из «Техники».
// Ключи мест техники совпадают с engine/drive/places.js и ui/cars/spots.js, участки домов: 'l-' + P.site.loc
// sun: куда смотреть на солнце, sc и sp его цвет и сила, sky, gr, amb рассеянный свет, h высота глаз на снимке, R половина карты земли, м
export const PLACES = {
  'autumn': {"n":"Осенний лес","t":"pano","f":"d-autumn","sun":[-0.915,0.259,0.31],"sc":16768174,"sp":3.5,"sky":12175585,"gr":8612148,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'beach': {"n":"Берег у Батуми","t":"pano","f":"d-beach","sun":[-0.973,0.208,0.096],"sc":16764828,"sp":3.33,"sky":12109534,"gr":11508341,"amb":0.7,"exp":1,"night":0,"h":1.7,"R":12},
  'blacksea': {"n":"Чёрное море","t":"pano","f":"d-blacksea","water":1,"sun":[0.845,0.454,0.283],"sc":16771530,"sp":3.56,"sky":12110052,"gr":1465970,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'canyon': {"n":"Красный каньон","t":"pano","f":"d-canyon","sun":[-0.851,0.423,0.31],"sc":16771014,"sp":3.55,"sky":12110051,"gr":10246196,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'dunes': {"n":"Дюны","t":"pano","f":"d-dunes","sun":[-0.889,0.375,0.264],"sc":16770239,"sp":3.54,"sky":12110051,"gr":12359527,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'forest': {"n":"Лес Боржоми","t":"pano","f":"d-forest","sun":[0.795,0.559,-0.236],"sc":16773336,"sp":3.6,"sky":12044518,"gr":5267501,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'gareji': {"n":"Степь Гареджи","t":"pano","f":"d-gareji","sun":[0.891,0.454,-0.023],"sc":16771530,"sp":3.56,"sky":12110052,"gr":10127190,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'gudauri': {"n":"Гудаури, снежный перевал","t":"pano","f":"d-gudauri","sun":[0.267,0.292,-0.918],"sc":16768691,"sp":3.51,"sky":12110050,"gr":13554133,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'ice': {"n":"Замёрзшее озеро","t":"pano","f":"d-ice","sun":[0.704,0.156,0.693],"sc":16761222,"sp":3.17,"sky":12109275,"gr":13094610,"amb":0.69,"exp":1,"night":0,"h":1.7,"R":12},
  'kazbegi': {"n":"Казбек, альпийский луг","t":"pano","f":"d-kazbegi","sun":[-0.841,0.5,-0.207],"sc":16772304,"sp":3.58,"sky":12110053,"gr":7108926,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'lagoon': {"n":"Лагуна","t":"pano","f":"d-lagoon","water":1,"sun":[0.77,0.616,0.169],"sc":16773595,"sp":3.61,"sky":12044518,"gr":1674902,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'lake': {"n":"Горное озеро","t":"pano","f":"d-lake","water":1,"sun":[-0.871,0.407,-0.274],"sc":16770755,"sp":3.54,"sky":12110051,"gr":1666165,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'lava': {"n":"Лавовое поле","t":"pano","f":"d-lava","sun":[-0.975,0.208,-0.073],"sc":16764828,"sp":2.93,"sky":12372189,"gr":3289135,"amb":0.88,"exp":1,"night":0,"h":1.7,"R":12},
  'mud': {"n":"Колея после дождя","t":"pano","f":"d-mud","sun":[-0.874,0.407,0.265],"sc":16770755,"sp":1.42,"sky":13291994,"gr":5134636,"amb":0.89,"exp":1,"night":0,"h":1.7,"R":12},
  'river': {"n":"Русло горной реки","t":"pano","f":"d-river","sun":[0.786,0.616,0.058],"sc":16773595,"sp":3.61,"sky":12044518,"gr":6450238,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'salt': {"n":"Солончак","t":"pano","f":"d-salt","sun":[-0.963,0.242,0.116],"sc":16767144,"sp":3.44,"sky":12110048,"gr":13355457,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'serpantin': {"n":"Горный серпантин","t":"pano","f":"d-serpantin","sun":[-0.042,0.358,-0.933],"sc":16769981,"sp":3.53,"sky":12110051,"gr":7107911,"amb":0.71,"exp":1,"night":0,"h":1.7,"R":12},
  'sunset': {"n":"Закат на море","t":"pano","f":"d-sunset","water":1,"sun":[0.946,0.07,0.316],"sc":16755044,"sp":2.5,"sky":12042451,"gr":2579564,"amb":0.66,"exp":1.02,"night":0,"h":1.7,"R":12},
  'track': {"n":"Ночная трасса","t":"pano","f":"d-track","sun":[-0.794,0.559,0.239],"sc":11190527,"sp":0.83,"sky":11777205,"gr":4082731,"amb":0.15,"exp":1.23,"night":1,"h":1.7,"R":12},
  'l-adjara': {"n":"Горная Аджария","t":"pano","f":"l-adjara","sun":[-0.091,0.664,-0.742],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-batumi': {"n":"Батуми, участок у моря","t":"pano","f":"l-batumi","sun":[0.123,0.506,-0.854],"sc":16772047,"sp":3.18,"sky":12505059,"gr":7170893,"amb":0.97,"exp":1.02,"night":0,"h":4,"R":26},
  'l-borjomi': {"n":"Лес Боржоми, участок","t":"pano","f":"l-borjomi","sun":[0.003,0.664,-0.748],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-cliff': {"n":"Над морем","t":"pano","f":"l-cliff","sun":[0.281,0.506,-0.815],"sc":16772047,"sp":3.18,"sky":12505059,"gr":7170893,"amb":0.97,"exp":1.02,"night":0,"h":4,"R":26},
  'l-flat': {"n":"Ровный участок","t":"pano","f":"l-flat","sun":[0.603,0.664,0.442],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-gareji': {"n":"Степь Гареджи, участок","t":"pano","f":"l-gareji","sun":[0.25,0.539,-0.804],"sc":16772819,"sp":3.19,"sky":12373989,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-gudauri': {"n":"Гудаури, участок","t":"pano","f":"l-gudauri","sun":[0.979,0.158,-0.131],"sc":16761739,"sp":2.76,"sky":13485768,"gr":12174544,"amb":1.04,"exp":1.06,"night":0,"h":4,"R":26},
  'l-kakheti': {"n":"Кахетия","t":"pano","f":"l-kakheti","sun":[-0.757,0.539,0.368],"sc":16772819,"sp":3.19,"sky":12373989,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-kazbegi': {"n":"Степанцминда","t":"pano","f":"l-kazbegi","sun":[0.304,0.664,-0.683],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-lake': {"n":"Горное озеро, участок","t":"pano","f":"l-lake","sun":[0.442,0.664,-0.603],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-river': {"n":"Ущелье с рекой","t":"pano","f":"l-river","sun":[-0.228,0.664,-0.712],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-svaneti': {"n":"Сванетия","t":"pano","f":"l-svaneti","sun":[0.547,0.664,-0.51],"sc":16773594,"sp":3.21,"sky":12242919,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'l-tbilisi': {"n":"Холмы у Тбилиси","t":"pano","f":"l-tbilisi","sun":[0.135,0.523,-0.842],"sc":16772305,"sp":3.18,"sky":12439524,"gr":7170893,"amb":0.96,"exp":1.02,"night":0,"h":4,"R":26},
  'okno': { n: 'Светлая комната', t: 'room', wall: 0xece4d6, floor: 'planks', fc: 0xc9a06f, rug: 0xe2d5c0, view: 'l-batumi', sun: [.62, .62, .48] },
  'zelen': { n: 'Зелёная комната', t: 'room', wall: 0x9db096, floor: 'planks', fc: 0xb98d5d, rug: 0xe8e3d2, view: 'l-adjara', sun: [.62, .62, .48] },
  'terrakota': { n: 'Терракота', t: 'room', wall: 0xcb8163, floor: 'plaster', fc: 0xdca285, rug: 0xf0d8c2, view: 'l-gareji', sun: [.62, .62, .48] },
  'loft': { n: 'Лофт', t: 'room', wall: 0xa9644c, floor: 'concrete', fc: 0x9a9893, rug: 0x3b4145, view: 'l-tbilisi', brick: 1, sun: [.62, .62, .48] },
  'detskaya': { n: 'Детская', t: 'room', wall: 0xbfd9df, floor: 'planks', fc: 0xdcbb8b, rug: 0xf0c27a, view: 'l-lake', sun: [.62, .62, .48] },
  'masterskaya': { n: 'Мастерская', t: 'room', wall: 0xc49a66, floor: 'concrete', fc: 0x8f8d87, view: 'l-borjomi', sun: [.62, .62, .48] },
  'terrasa': { n: 'Терраса у моря', t: 'pano', f: 'l-batumi', deck: 1 },
  'sad': { n: 'Сад', t: 'pano', f: 'l-kakheti', deck: 2 },
};
for (const k of ['terrasa', 'sad']) PLACES[k] = { ...PLACES[PLACES[k].f], ...PLACES[k] };
// Стоянки техники из ui/cars/spots.js: гаражи, паркинг, двор, причалы. Здесь они с приставкой «s-», потому что «loft» есть и у предметов
for (const [k, n, w] of [['garage', 'Домашний гараж'], ['loft', 'Лофт-мастерская'], ['parking', 'Подземный паркинг'], ['show', 'Тёмный шоурум'], ['yard', 'Двор у дома'], ['carport', 'Навес в саду'], ['roof', 'Крыша с видом на город'], ['pit', 'Боксы у трассы'], ['night', 'Ночная улица'], ['pier', 'Деревянный пирс', 1], ['marina', 'Марина на закате', 1], ['slip', 'Песчаный берег'], ['boathouse', 'Лодочный ангар']]) PLACES['s-' + k] = { n, t: 'spot', f: 's-' + k, spot: k, ...(w ? { water: 1 } : {}) };
// Имя места в разделе → ключ здесь ('' если такого нет)
export const resolve = (kind, p) => !p ? '' : kind === 'cars' && PLACES['s-' + p] ? 's-' + p : PLACES[p] ? p : '';
// Своё место машины назначает ветка техники; если файла нет, место выберется по типу
export const homeFor = c => import('../../ui/cars/spots.js').then(m => m.homeOf(c || {})).catch(() => '');
const CAR = { super: ['serpantin', 'track', 'beach', 'salt'], buggy: ['dunes', 'kazbegi', 'canyon', 'beach', 'gareji'], quad: ['forest', 'river'], tadpole: ['serpantin', 'salt'], trike: ['autumn', 'gareji'], moto: ['serpantin', 'canyon', 'autumn', 'forest'], jet: ['lagoon', 'blacksea', 'lake'], jetcar: ['lagoon', 'sunset'], jetboat: ['lake', 'lagoon', 'blacksea'] };
const ITEM = { 'Столы': 'okno', 'Сиденья': 'zelen', 'Хранение': 'okno', 'Спальня': 'zelen', 'Свет': 'terrakota', 'Сад': 'sad', 'Питомцам': 'okno', 'Декор': 'terrakota', 'Кухня': 'okno', 'Рабочее место': 'loft', 'Детям': 'detskaya' };
const hash = s => { let h = 7; for (const c of String(s)) h = h * 31 + c.charCodeAt(0) >>> 0; return h; };
// Фоны раздела «Предметы» (ui/predmet/fon.js) → места карточки
const FON = { okno: 'okno', zelen: 'zelen', terrakota: 'terrakota', loft: 'loft', detskaya: 'detskaya', masterskaya: 'masterskaya', studio: 'okno', grafit: 'loft', stol: 'okno', dvor: 'sad', more: 'terrasa', gory: 'sad', vecher: 'sad' };
// Место по умолчанию. cat: раздел предмета, head: сведения из модели (вид машины, участок дома)
export function placeFor(kind, id, data, head = {}) {
  const own = resolve(kind, data?.place ?? head.place) || kind === 'cars' && resolve(kind, head.home); if (own) return own;
  if (kind === 'house' || kind === 'build') { const l = 'l-' + (head.loc || data?.site?.loc || 'flat'); return PLACES[l] ? l : 'l-flat'; }
  if (kind === 'cars') { const l = CAR[data?.type || head.type] || CAR.buggy; return l[hash(id || head.name || '') % l.length]; }
  const m = head.b ? Math.max(...[0, 1, 2].map(k => head.b[1][k] - head.b[0][k])) : 1; if (kind === 'mesh') return m > 3 ? 'l-flat' : 'okno'; return FON[data?.bg ?? head.bg] || (m > 2.6 ? 'sad' : ITEM[head.cat]) || ['okno', 'zelen', 'terrakota'][hash(id || head.name) % 3];
}
// Ракурс: азимут от переда (+Z) к правому краю, высота взгляда, градусы
export const VIEW = { house: [34, 5.5], build: [34, 5.5], cars: [38, 7], items: [32, 14], mesh: [32, 14] };
