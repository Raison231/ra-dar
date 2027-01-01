// Собирает копию базы для приложения: node engine/suppliers/make.mjs [папка с json]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const src = process.argv[2] || '/mnt/project-files/suppliers/data', out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const rd = (f, d) => { const p = path.join(src, f); if (!fs.existsSync(p)) { console.log('нет файла', f); return d; } return JSON.parse(fs.readFileSync(p, 'utf8')); };
const s = rd('suppliers.json', { items: [] }), p = rd('prices.json', { items: [] }), c = rd('cats.json', { items: [] }), r = rd('partners.json', { items: [] }), fx = rd('fx.json', null);
const ids = new Set(), K = new Set(c.items.map(q => q.id)), bad = [], web = u => !u || /^https?:\/\//.test(u), places = [];
for (const q of s.items) {
  if (!q.id || !q.name || !['ge', 'ru', 'by'].includes(q.c)) { bad.push(`${q.id || q.name}: нет id, имени или страны`); continue; }
  if (ids.has(q.id)) { bad.push(q.id + ': повтор'); continue; } ids.add(q.id);
  for (const k of q.cats || []) if (!K.has(k)) bad.push(`${q.id}: неизвестный вид ${k}`);
  if (!web(q.site) || Object.values(q.links || {}).some(u => !web(u))) bad.push(q.id + ': ссылка без http');
  if (q.lat != null && !(q.lat > 38 && q.lat < 82 && q.lng > 19 && q.lng <= 180)) { bad.push(`${q.id}: точка вне трёх стран ${q.lat}, ${q.lng}`); q.lat = q.lng = null; }
  places.push(q);
}
for (const q of p.items) if (q.place && !ids.has(q.place)) bad.push(`цена ${q.id}: нет магазина ${q.place}`);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'base.js'), '// Собрано make.mjs из suppliers/data, руками не править\nexport default ' + JSON.stringify({ at: s.at || '', places, prices: p.items, cats: c.items, partners: r.items, fx }) + ';\n');
console.log(`мест ${places.length}, цен ${p.items.length}, видов ${c.items.length}, партнёров ${r.items.length}`); if (bad.length) console.log('Проверить:\n  ' + bad.slice(0, 40).join('\n  '));
