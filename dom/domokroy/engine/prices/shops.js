// Магазины, куда ведут кнопки «Купить». Поставщиков рядом с человеком даёт раздел «Производства», здесь только онлайн-витрины.
// q: поиск по магазину ({q} запрос), cat: страницы разделов по видам из suppliers/data/cats.json. s: язык запроса, ok: адрес проверен 01.01.2027
import { CODES } from './codes.js';
const BUILD = ['lumber', 'glulam', 'panels', 'concrete', 'cement', 'aggregate', 'rebar', 'block', 'metal', 'fasteners', 'insulation', 'roof', 'membrane', 'facade', 'windows', 'doors', 'gypsum', 'paint', 'tile', 'stone', 'floor', 'stairs', 'plumbing', 'bath', 'heating', 'hvac', 'electric', 'light', 'garden', 'kitchen', 'sauna', 'solar', 'pool'], HOME = ['furniture', 'kitchen', 'light', 'textile', 'appliances', 'decor', 'bath', 'garden', 'play', 'heating', 'sauna', 'plants', 'pool'];
const GG = 'https://gorgia.ge/ka/', DM = 'https://www.domino.com.ge/en/products-en/', XT = 'https://extra.ge/catalog/';
export const SHOPS = [
  { id: 'gorgia', n: 'Gorgia', c: 'ge', s: 'ka', cats: [...BUILD], q: GG + '?dispatch=products.search&q={q}&search_performed=Y', ok: 1, cat: { lumber: GG + 'mshenebloba/sakarkase-sayalibe-agchurviloba-da-xis-masala/', panels: GG + 'mshenebloba/samsheneblo-da-tabashir-muyaos-fila/', gypsum: GG + 'mshenebloba/samsheneblo-da-tabashir-muyaos-fila/', insulation: GG + 'mshenebloba/saizolacio-masalebi/', membrane: GG + 'mshenebloba/saizolacio-masalebi/', roof: GG + 'mshenebloba/saxuravebi-da-fasadis-sistemebi/', facade: GG + 'mshenebloba/saxuravebi-da-fasadis-sistemebi/', light: GG + 'ganateba/' } },
  { id: 'domino', n: 'Domino', c: 'ge', s: 'ka', cats: [...BUILD], q: 'https://www.domino.com.ge/?dispatch=products.search&q={q}&search_performed=Y', cat: { panels: DM + 'building-materials-en/roofing-and-isolation-en/wood-products-en/osb-en/', lumber: DM + 'building-materials-en/', block: DM + 'building-materials-en/', floor: DM + 'floor-coverings-en/laminate-flooring-en/laminate-en/', kitchen: DM + 'furniture-en/kitchen-furniture-en/' } },
  { id: 'extra', n: 'Extra.ge', c: 'ge', s: 'ka', cats: [...HOME], cat: { furniture: XT + 'aveji/9', garden: XT + 'gare-aveji/1049' }, word: { დივანი: XT + 'divani/1338', მაგიდა: XT + 'magida/1337', სკამი: XT + 'skam-magida/1997' }, ok: 1 },
  { id: 'lemana', n: 'Лемана ПРО', c: 'ru', cats: [...BUILD, 'furniture', 'textile', 'decor', 'plants'], q: 'https://lemanapro.ru/search/?q={q}', cat: {} },
  { id: 'vseinstr', n: 'ВсеИнструменты', c: 'ru', cats: ['lumber', 'panels', 'fasteners', 'insulation', 'membrane', 'electric', 'plumbing', 'heating', 'hvac', 'light', 'garden', 'paint', 'bath', 'pool', 'metal'], q: 'https://www.vseinstrumenti.ru/search/?what={q}', ok: 1 },
  { id: 'petrovich', n: 'Петрович', c: 'ru', cats: BUILD.filter(c => !['garden', 'light', 'kitchen', 'sauna', 'solar', 'pool'].includes(c)), q: 'https://petrovich.ru/search/?q={q}' },
  { id: 'yamarket', n: 'Яндекс Маркет', c: 'ru', cats: [...HOME, 'electric', 'fasteners', 'plumbing'], q: 'https://market.yandex.ru/search?text={q}' },
  { id: 'hoff', n: 'Hoff', c: 'ru', cats: ['furniture', 'textile', 'decor'], q: 'https://hoff.ru/search/?search={q}' },
  { id: 'ozon', n: 'Ozon', c: 'ru', cats: [...HOME], q: 'https://www.ozon.ru/search/?text={q}' },
  { id: 'oma', n: 'ОМА', c: 'by', cats: [...BUILD, 'plants'], q: 'https://www.oma.by/search/?q={q}' },
  { id: 'mile', n: 'Mile', c: 'by', cats: [...BUILD, 'furniture', 'textile', 'decor'], q: 'https://mile.by/search/?q={q}' },
  { id: 'vek21', n: '21vek.by', c: 'by', cats: [...HOME, 'electric', 'plumbing'], q: 'https://www.21vek.by/search/?term={q}' },
  { id: 'aliexpress', n: 'AliExpress', c: '*', cats: ['light', 'decor', 'textile', 'play', 'electric', 'hvac', 'auto', 'appliances'], q: 'https://www.aliexpress.com/wholesale?SearchText={q}', ok: 1 },
  { id: 'google', n: 'Найти в Google', c: '*', cats: '*', q: 'https://www.google.com/search?q={q}' },
];
export const COUNTRIES = [['ge', 'Грузия'], ['ru', 'Россия'], ['by', 'Беларусь']], CN = { ge: 'в Грузии', ru: 'в России', by: 'в Беларуси' };
// Грузинские слова для поиска в магазинах Грузии
const KA = [[/диван|кушетк/, 'დივანი'], [/кроват|тахт/, 'საწოლი'], [/кресл/, 'სავარძელი'], [/стол/, 'მაგიდა'], [/стул|табурет/, 'სკამი'], [/шкаф|гардероб/, 'კარადა'], [/стеллаж|полк/, 'თარო'], [/комод/, 'კომოდი'], [/зеркал/, 'სარკე'], [/ковёр|ковер|шкур/, 'ხალიჩა'], [/штор/, 'ფარდა'], [/люстр/, 'ჭაღი'], [/подвес|торшер|ламп|свет|бра|спот/, 'სანათი'], [/холодильник/, 'მაცივარი'], [/стиральн/, 'სარეცხი მანქანა'], [/телевизор/, 'ტელევიზორი'], [/кухн/, 'სამზარეულო'], [/унитаз/, 'უნიტაზი'], [/душ/, 'შხაპი'], [/раковин/, 'ნიჟარა'], [/ванн/, 'აბაზანა'], [/камин/, 'ბუხარი'],
  [/осп|osb/, 'OSB'], [/фанер/, 'ფანერა'], [/гипсокартон/, 'თაბაშირ-მუყაო'], [/бетон/, 'ბეტონი'], [/арматур/, 'არმატურა'], [/газобетон|блок/, 'ბლოკი'], [/вата|утепл|пенополист|pir/, 'იზოლაცია'], [/ламинат/, 'ლამინატი'], [/плитк|керамогранит/, 'ფილა'], [/двер/, 'კარი'], [/окно|стеклопакет|панорам/, 'ფანჯარა'], [/краск/, 'საღებავი'], [/цемент/, 'ცემენტი'], [/доск|брус|планкен/, 'ხის მასალა'], [/кабел/, 'კაბელი'], [/розетк/, 'როზეტი'], [/труб/, 'მილი'], [/кондицион/, 'კონდიციონერი']];
export const toKa = s => { const t = String(s).toLowerCase(); return KA.find(([r]) => r.test(t))?.[1] || null; };
// ---------- партнёрская ссылка ----------
const HOST = { 'aliexpress.com': 'aliexpress', 'market.yandex.ru': 'yamarket', 'lemanapro.ru': 'lemana', 'vseinstrumenti.ru': 'vseinstr', 'petrovich.ru': 'petrovich', 'hoff.ru': 'hoff', 'askona.ru': 'askona', 'ozon.ru': 'ozon', '21vek.by': 'vek21', 'mile.by': 'mile' };
export const shopOf = url => { try { const h = new URL(url).hostname; return HOST[Object.keys(HOST).find(k => h === k || h.endsWith('.' + k))] || null; } catch { return null; } };
export function refUrl(url, codes = CODES) {
  const id = shopOf(url), c = id && String(codes[id] || '').trim(); if (!c) return { url, ref: false, id };
  if (/^[?&]/.test(c)) return { url: url + (url.includes('?') ? '&' : '?') + c.slice(1), ref: true, id };
  return /^https:\/\//.test(c) && c.includes('{url}') ? { url: c.replace('{url}', encodeURIComponent(url)), ref: true, id } : { url, ref: false, id };
}
// Куда идти за вещью: до четырёх магазинов страны и общий поиск. cats: виды, text: запрос по-русски
export function shopLinks({ cats = [], text, c = 'ge', city = '' }, codes) {
  const ka = toKa(text), out = []; for (const s of SHOPS) {
    if (s.c !== c && s.c !== '*' || s.cats !== '*' && !cats.some(k => s.cats.includes(k))) continue; if (s.id === 'aliexpress' && out.length > 2 && !['light', 'decor', 'auto'].includes(cats[0])) continue;
    const w = s.s === 'ka' ? ka : text, page = ka && s.word?.[ka], key = cats.find(k => s.cat?.[k]); let url = page || (key && s.cat[key]) || (w && s.q ? s.q.replace('{q}', encodeURIComponent(w)) : null); if (!url) continue;
    if (s.id === 'google') url = s.q.replace('{q}', encodeURIComponent(`${text} купить${city ? ' ' + city : ''}`)); out.push({ ...refUrl(url, codes), id: s.id, n: s.n });
  } const g = out.pop(); return [...out.slice(0, 4), ...(g ? [g] : [])];
}
