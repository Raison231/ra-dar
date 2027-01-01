// Договор с общим полем: ui/say.js. api отдаёт cars.js (sayApi)
import * as C from '../../engine/cars/catalog.js'; import { carFields, carPreset } from './cars-fields.js'; import * as CR from '../cars.js'; import { ask } from '../cars/ai.js'; import { parse } from '../../engine/say.js';
const api = () => CR.sayApi?.() || null;
export default {
  what: 'самодельная машина', hints: ['Клиренс 250, корпус чёрный матовый', 'Поставь мотор помощнее и добавь отбойник', 'Сделай шире на 10 сантиметров, цвет не трогай', 'Диски золотые, рама красная'], start: ['Багги на базе Жигулей, жёлтый, с запаской', 'Гидроцикл синий', 'Квадроцикл с лебёдкой, хаки'],
  on: () => !!api(), ready: () => !!api()?.P, name: () => api()?.P?.name || 'машина', sample: () => api()?.sample, fields: () => carFields(api().P),
  apply(set) { const a = api(), o = {}; for (const [k, v] of Object.entries(set)) o[k] = typeof v === 'boolean' ? +v : v; if (o.base && o.base !== 'none' && !o.eng && !C.BASE[o.base].eng?.includes(a.P.eng)) o.eng = C.BASE[o.base].eng[0]; if (o.bed) o.bed = +o.bed; a.change(o); },
  inGroup: g => ({ 'Рама': ['frame'], 'Колёса': ['wF', 'wR', 'rim'], 'Корпус': ['body'] })[g.firstElementChild?.textContent] || (g.firstElementChild?.textContent === C.ENG[api().P.eng]?.n ? ['eng'] : []),
  async create(text, photo) { const a = api(), s = a.sample; let c; if (s) c = { preset: null, ...await ask(s, { words: text, photo }) }; else { if (photo) throw Error('по фото машину собирает нейросеть, сейчас она не подключена. Опишите словами'); c = C.preset(carPreset(text)); const q = parse(text, carFields(c)).set; for (const k in q) c[k] = typeof q[k] === 'boolean' ? +q[k] : q[k]; } a.start(c); a.go('cars-konstruktor'); return s ? 'Новая машина собрана. Прежняя осталась в гараже.' : 'Взял ближайшую готовую машину и поправил по вашим словам. Прежняя осталась в гараже.'; }
};
