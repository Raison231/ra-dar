// Готовые настоящие места. pack: рельеф лежит рядом и работает без сети; остальные грузятся с карты
import { setFar, okGeo, fit, makeGeo } from './real.js';
export const PLACES = [
  { id: 'kazbegi', n: 'Степанцминда', d: 'Под Казбеком, 1875 м', hd: 265, pack: 1 }, { id: 'mestia', n: 'Местиа, Сванетия', d: 'Склон над долиной, 1490 м', hd: 200, pack: 1 }, { id: 'ushguli', n: 'Ушгули', d: 'Луг перед Шхарой, 2080 м', hd: 40, pack: 1 },
  { id: 'gudauri', n: 'Гудаури', d: 'Горнолыжный склон, 2240 м', hd: 190, pack: 1 }, { id: 'mahinjauri', n: 'Махинджаури', d: 'Холм с видом на море у Батуми', hd: 290, pack: 1 }, { id: 'adjara', n: 'Горная Аджария', d: 'Зелёный склон, 1120 м', hd: 250, pack: 1 },
  { id: 'polyana', n: 'Красная Поляна', d: 'Склон над посёлком, 590 м', hd: 180, pack: 1 }, { id: 'chemal', n: 'Чемал, Алтай', d: 'Над Катунью, 470 м', hd: 270, pack: 1 }, { id: 'grindelwald', n: 'Гриндельвальд', d: 'Альпы, вид на Эйгер', hd: 170, pack: 1 },
  { id: 'sighnaghi', n: 'Сигнахи', d: 'Над Алазанской долиной', hd: 45, lng: 45.92476, lat: 41.62384 }, { id: 'bakuriani', n: 'Бакуриани', d: 'Хвойные склоны, 1700 м', hd: 180, lng: 43.5352, lat: 41.7445 }, { id: 'tskneti', n: 'Цхнети, Тбилиси', d: 'Холм над городом', hd: 60, lng: 44.6935, lat: 41.6905 },
];
const dec = (s, k, alt) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return Float32Array.from(new Int16Array(u.buffer), v => v / k + alt); };
// Поле участка готового места вместе с дальними горами
export async function packed(id) { const p = PLACES.find(q => q.id === id), m = (await import(`./packs/${id}.js`)).default, g = fit({ v: 1, lng: m.lng, lat: m.lat, hd: p.hd, alt: m.alt, n: m.n, st: m.st, g: m.g, name: p.n, pk: id }); setFar(g, m.far.map(([n, st, s, k]) => ({ n, st, H: dec(s, k, m.alt) }))); return g; }
export { okGeo, makeGeo };
