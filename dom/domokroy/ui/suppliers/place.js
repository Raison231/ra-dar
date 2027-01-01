// Где человек: сам выбрал город, иначе город или точка открытого дома. Событие 'dk:city' на window.
import { nearTown, townBy } from '../../engine/suppliers/index.js';
import { CITIES } from '../../engine/catalog.js';
const KEY = 'dk.gorod'; let mem = null;
const own = () => { if (mem) return mem; try { const q = JSON.parse(localStorage.getItem(KEY)); return q?.lat && q.n ? mem = q : null; } catch { return null; } };
// Дом проекта: точка с карты точнее города
export function houseAt(P = window.__app?.P) { if (!P) return null; const g = P.site?.geo; if (g?.lat) { const t = nearTown(g.lat, g.lng); if (t) return { n: t.km < 15 ? t.n : `${g.name || 'Участок'}, ближе всего ${t.n}`, c: t.c, lat: g.lat, lng: g.lng }; } const t = townBy(CITIES[P.city]?.n); return t && { n: t.n, c: t.c, lat: t.lat, lng: t.lng }; }
export function here() { const a = own(); if (a) return { ...a, src: 'own' }; const h = houseAt(); return h ? { ...h, src: 'house' } : { n: 'Батуми', c: 'ge', lat: 41.64, lng: 41.63, src: 'none' }; }
// null возвращает к городу дома
export function setHere(t) { mem = t ? { n: t.n, c: t.c, lat: t.lat, lng: t.lng } : null; try { t ? localStorage.setItem(KEY, JSON.stringify(mem)) : localStorage.removeItem(KEY); } catch { /* без хранилища */ } window.dispatchEvent(new CustomEvent('dk:city', { detail: here() })); }
export const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { const { latitude: lat, longitude: lng } = p.coords, t = nearTown(lat, lng); t && t.km < 300 ? ok({ n: t.n, c: t.c, lat, lng }) : no(Error('Вы далеко от Грузии, России и Беларуси. Выберите город из списка')); }, e => no(Error(e.code === 1 ? 'Доступ к месту закрыт. Выберите город из списка' : 'Не получилось определить место. Выберите город из списка')), { timeout: 12000, maximumAge: 6e5 }) : no(Error('Этот браузер не сообщает место. Выберите город из списка')));
