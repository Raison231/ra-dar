// Предметы меняет нейросеть целиком: поля у каждого свои. Общее поле передаёт просьбу в штатную правку раздела.
import * as PF from '../predmet.js';
const $ = s => document.querySelector('#items ' + s), S = () => PF.state?.() || {}, wait = ms => new Promise(r => setTimeout(r, ms));
async function done() { for (let i = 0; i < 1200 && S().job; i++) await wait(250); }
const note = () => ($('.pf-say')?.textContent || '').trim(), sample = () => window.__app?.sample;
export default {
  what: 'предмет', hints: ['Сделай выше на 5 сантиметров', 'Добавь полку снизу', 'Замени фанеру на дуб'], start: ['Стол для ноутбука 120 на 60 с полкой', 'Полка для обуви на 6 пар', 'Табурет из фанеры'],
  on: () => true, ready: () => !!S().P, name: () => S().P?.data?.name || 'предмет', sample, fields: () => [], wants: () => true, needs: true,
  async more(text) { if (!$('#pfe')) { location.hash = 'predmet-konstruktor'; await wait(200); } const f = $('#pfe'), b = $('[data-a=words]'), was = JSON.stringify(S().P?.data); if (!f || !b || b.disabled) return { done: false, text: 'Сейчас изменить нельзя: предмет ещё считается.' }; f.value = text; b.click(); await wait(60); await done(); return { done: JSON.stringify(S().P?.data) !== was, text: note() }; },
  async create(text) { if (!$('#pfw')) { PF.newProject(); await wait(250); } const f = $('#pfw'), b = $('#pfgo'); if (!f || !b) throw Error('раздел «Создать» не открылся'); f.value = text; f.dispatchEvent(new Event('input')); b.click(); await wait(60); await done(); return note() || 'Предмет готов.'; }
};
