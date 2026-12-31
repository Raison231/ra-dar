/* РаДар · «Разработка» (страница /razrabotka): заявка на проект или вопрос разработчикам. Цены и виды бизнеса: ra-dev-cat.js
   POST /api/dev/ask {kind: 'order' | 'ask', niche, pack, text, name, contact} → {code}
   Заявка сразу попадает в общий раздел «Заявки» (ra-inbox.js), своей таблицы нет. Повтор того же текста вторую запись не создаёт */
'use strict';
const crypto = require('node:crypto'), D = require('./ra-dev-cat');
module.exports = function install({ route, json, body, clip, limited, ipOf, userOf, IB }) {
  route('GET', '/api/dev', (q, s) => json(s, 200, { ok: true })); // проверка снаружи, что раздел на сервере
  route('POST', '/api/dev/ask', async (q, s) => {
    if (limited(ipOf(q), 'dv', 12)) return json(s, 429, { error: 'Слишком много заявок подряд. Попробуй через 10 минут' });
    const b = await body(q, 2e4), u = userOf(q), kind = b.kind === 'ask' ? 'ask' : 'order', name = clip(b.name, 60).trim(), contact = clip(b.contact, 80).trim(), text = clip(b.text, 3000).trim();
    const bad = (k, error) => json(s, 400, { error, k });
    if (text.length < 5) return bad('text', kind === 'ask' ? 'Напиши свой вопрос' : 'Опиши задачу хотя бы парой слов');
    if (!name) return bad('name', 'Как к тебе обращаться?'); if (contact.length < 4) return bad('contact', 'Оставь контакт, чтобы мы ответили');
    const d = D.niche(b.niche), p = D.pick(b.pack), full = D.text({ kind, niche: b.niche, pack: b.pack, text });
    const ref = 'dev:' + crypto.createHash('sha1').update([u ? u.id : '', contact.toLowerCase(), full].join('|')).digest('hex').slice(0, 24);
    const id = IB.send({ kind: 'dev', ref, u, name, contact, title: (kind === 'ask' ? 'Вопрос разработчикам' : 'Разработка: ' + (p ? p.n : 'помочь выбрать')) + (d ? ` · ${d.n}` : ''), text: full });
    if (!id) return json(s, 500, { error: 'Заявка не сохранилась' }); json(s, 200, { code: 'РА-Р-' + String(id).padStart(4, '0') });
  });
};
