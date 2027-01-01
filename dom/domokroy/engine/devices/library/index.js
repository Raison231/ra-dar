// Библиотека «Приборов»: настоящие компоненты и готовые приборы. Договор: update-2027/pribory.md, как пополнять: library/README.md
import D from './drivers.js';
import parts from './parts.js';
import clocks from './devices/clocks.js';
import desk from './devices/desk.js';
import home from './devices/home.js';
import garden from './devices/garden.js';
import robots from './devices/robots.js';
import tools from './devices/tools.js';
import lab from './devices/lab.js';
import guard from './devices/guard.js';
import fun from './devices/fun.js';
import auto from './devices/auto.js';
import B from './bodies.js';
import builds from './builds.js';
export { parts, builds };
export const raw = [...clocks, ...desk, ...home, ...garden, ...robots, ...tools, ...lab, ...guard, ...fun, ...auto];
// Места плат внутри своего корпуса и коробки электроники посчитал assemble.mjs
const place = d => { const b = B[d.id]; if (!b) return d; const del = new Set(b.del || []), add = b.add || [], more = id => [id, ...add.filter(q => q.id === id + '_d' || q.id === id + '_k').map(q => q.id)];
  const body = { ...d.body, parts: [...d.body.parts.filter(p => !del.has(p.id)).map(p => b.edit?.[p.id] ? { ...p, ...b.edit[p.id] } : p), ...add], ...(b.case && { case: b.case }) };
  const moves = d.moves && d.moves.map(m => ({ ...m, parts: [...m.parts.flatMap(more), ...(b.mv?.[m.id] || [])] }));
  return { ...d, parts: [...d.parts.map(({ rot, ...p }) => b.at[p.id] ? { ...p, ...b.at[p.id] } : rot ? { ...p, rot } : p), ...(b.auto || [])], body, ...(moves && { moves }), own: { body, ...(moves && { moves }) } }; };
// Какими словами это просят вслух
const SAY = { 'chasy-strelki': 'стрелочные настенные', 'pomidor-kubik': 'помодоро таймер учёба', 'metronom': 'гитара такт', 'makropad': 'горячие клавиши кнопки компьютер', 'kalkulyator': 'считать инженерный', 'robot-glazki': 'питомец друг игрушка эмоции', 'ventilyator-stol': 'обдув жара', 'co2-monitor': 'углекислый углекислого газ духота датчик счётчик', 'podsvetka-monitor': 'лента rgb компьютер', 'protechka': 'потоп датчик кран', 'ochistitel': 'фильтр дым', 'shtory': 'жалюзи занавески', 'kormushka-kot': 'корм миска кошка', 'fontan-kot': 'кошка фонтан', 'musorka': 'мусор ведро мусорка', 'mylo': 'мыло антисептик', 'tabletki': 'таблетки пилюли', 'inkubator': 'цыплята яйца', 'uborka-robot': 'пылесос пол', 'poliv-gorshok': 'растения горшок', 'poliv-4zony': 'орошение капельный сад', 'teplica': 'парник помидоры', 'meteomachta': 'метеостанция флюгер', 'solnechny-treker': 'панель батарея', 'vorota': 'привод забор', 'bassein': 'насос', 'otpugivatel': 'пугало вороны', 'robot-bluetooth': 'телефон авто', 'robot-balans': 'сегвей гироскоп', 'ruka-4osi': 'роборука робо-рука', 'tank': 'вездеход шпион гусеницы', 'gazon-robot': 'газонокосилка косилка', 'benzopila': 'цепная распилить бревно дрова', 'drel': 'сверло саморез', 'pylesos-ruchnoi': 'автопылесос', 'graver': 'дремель', 'payalnik-t12': 'паять', 'blok-pitaniya': 'лабораторный напряжение ток', 'rezak-penoplast': 'резак нить', 'plotter': 'чертить', 'dalnomer': 'рулетка расстояние дальномер', 'trimmer': 'косить коса', 'van-de-graaf': 'статика искра', 'oscillograf': 'сигнал', 'sonar': 'локатор', 'pirometr': 'градусник', 'termostat-peltier': 'холодильник охладитель', 'pulsometr': 'сердце', 'zamok-palec': 'палец', 'signal-dvizhenie': 'сигнализация сирена', 'kamera-dver': 'видеоглазок домофон', 'gps-treker': 'навигатор спидометр', 'mp3-pleer': 'плеер колонка', 'pianino': 'синтезатор', 'zmeika': 'тетрис приставка', 'turel': 'пушка', 'mech': 'джедай', 'simon': 'саймон', 'velokompyuter': 'спидометр', 'lora-messendzher': 'рация', 'kopiya-pulta': 'универсальный', 'kater': 'катер корабль пульт', 'parktronik-garazh': 'парковка парктроник', 'nochnik': 'лампа светильник', 'lampa-nastroenie': 'ночник светильник', 'fonar-moschny': 'прожектор фонарик', 'opryskivatel': 'распылитель' };
const say = d => SAY[d.id] ? { ...d, tags: [...new Set([...d.tags, ...SAY[d.id].split(' ')])] } : d;
export const devices = raw.map(d => ({ ...say(place(d)), ...(builds[d.id] && { built: builds[d.id] }) }));
export const drivers = D;
