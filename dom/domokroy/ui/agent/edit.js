// Правка модели словами без окна: берёт адаптер раздела (registerSay) и выполняет просьбу целиком.
import * as SAY from '../say.js'; import house from '../say/house.js'; import cars from '../say/cars.js'; import items from '../say/items.js';
import { kindOf } from '../../engine/agent/parse.js'; import { parse, prompt, coerce, show } from '../../engine/say.js';
import { FAMS } from '../../engine/catalog.js';
const MAIN = { dom: house, cars, predmet: items }, tab = () => location.hash.slice(1) || 'dom';
export const keyOf = (t = tab()) => t.startsWith('cars') ? 'cars' : t.startsWith('predmet') ? 'predmet' : /^(obust|uchastok|syomka|proekt|veshchi)/.exec(t)?.[0] || 'dom';
export const adapter = k => { const a = SAY.adapter?.(k) || MAIN[k]; try { return a && (!a.on || a.on()) ? a : null; } catch { return null; } };
const rows = (B, A, ks) => ks.map(k => { const a = B.get(k), b = A.get(k); return b && String(a?.v) !== String(b.v) ? { n: b.n, a: show(a || b, a?.v), b: show(b, b.v), c: b.type === 'color' ? b.v : null } : null; }).filter(Boolean);
// → { ok, text, rows?, focus?, ask?, confirm? }
export async function edit(text, { signal, say = () => {}, hist = [], sample, key = keyOf() } = {}) {
  const A = adapter(key); if (!A) return { ok: false, text: 'В этом разделе менять словами пока нечего.' };
  if (A.ready && !A.ready()) { if (!A.create) return { ok: false, text: 'Сначала откройте проект.' }; if (!kindOf(text)) return { ok: false, text: 'Сначала откройте проект: скажите «открой …» или «создай …».' }; say('Собираю новое'); return { ok: true, text: await A.create(text) }; }
  if (A.ask) { const p = await A.ask(text, { hist, signal, say, scope: null }); if (signal?.aborted) return { ok: false, text: 'Остановил.' }; if (p?.ask?.length && !p.steps?.length) return { ok: true, ask: p.ask[0], text: p.ask[0].q, pick: o => A.ask(text, { hist, signal, say, scope: null, pick: { q: p.ask[0].q, id: o[0], name: o[1] } }).then(q => exec(q)) }; if (p) return p.confirm ? { ok: true, confirm: p, text: p.text || 'Это большая правка, делаем', go: () => exec(p) } : exec(p); if (key === 'dom') return { ok: false, text: 'Не понял, что изменить в доме или на участке.' }; }
  // Пока раздел не умеет ask, постройку находим по имени и правим только её: сказали «баня», дом остаётся как был
  let F0 = null, bld = false; if (key === 'dom') { const st = building(text); if (st) { bld = true; const P = window.__app.P, big = mainOf(P), m = P.mods.find(m => m !== big && nameOf(m).includes(st)) || (nameOf(big).includes(st) ? big : null);
    if (/(добав|постав|построй|пристрой|ещ[её]|свяж|соедин)/i.test(text)) { text = text.replace(/поставь|построй|пристрой/i, 'добавь').replace(/(рядом|возле|около|недалеко|у|к)\s+(с|со|от)?\s*дом\S*/i, ''); if (!A.wants?.(text)) return { ok: false, text: 'Такую постройку пока не нашёл. Дом не трогал.' }; }
    else if (!m) return { ok: false, text: 'Такой постройки в проекте нет. Дом не трогал.' };
    else if (/убер|удал|снес/i.test(text)) { if (P.mods.length < 2) return { ok: false, text: 'Это единственная постройка в проекте, её можно удалить вместе с проектом.' }; window.__app.change(() => { P.mods = P.mods.filter(x => x !== m); }); return { ok: true, text: `Убрал: ${m.name || 'постройку'}.` }; }
    else { focusMod(m); F0 = () => (A.fields() || []).filter(f => f.k.startsWith('p.')); } } else if (/(^|\s)дом(а|у|е|ом)?(\s|$)/i.test(text)) focusMod(mainOf(window.__app.P)); }
  let lead = ''; const own = bld ? null : A.local?.(text); if (own) { if (own.err) return { ok: false, text: 'Не получилось: ' + own.err + '.' }; own.run(); lead = own.text; text = own.rest; if (!text.trim()) return { ok: true, text: lead + '.' }; }
  if (!F0 && A.more && (A.wants ? A.wants(text) : !(A.fields?.() || []).length)) { const had = key === 'dom' ? new Set(window.__app.P.mods.map(m => m.id)) : null, r = await A.more(text), fresh = had ? window.__app.P.mods.filter(m => !had.has(m.id)).map(m => m.id) : []; return typeof r === 'string' ? { ok: true, text: r } : { focus: had && fresh.length <= had.size ? fresh.slice(-1) : [], ok: !!r?.done || !!lead, text: [lead, r?.text].filter(Boolean).join('. ') || (r?.done ? 'Готово.' : 'Не понял, что изменить.') }; }
  let F = F0?.() || A.fields?.() || []; let r = parse(text, F); if ((r.rest.length || !Object.keys(r.set).length) && !F0 && A.retarget?.()) { const G = A.fields(), y = parse(text, G); if (Object.keys(y.set).length > Object.keys(r.set).length) { r = y; F = G; } else A.reset?.(); }
  const B = new Map(F.map(f => [f.k, f])); let set = r.set, miss = r.rest;
  if (miss.length && sample && F.length) { say('Вникаю в просьбу'); try { const j = await sample.json(prompt(A.what, F, text, { hist: hist.map(h => h.q || h) }), { modelTier: 'complex', cache: false, signal }); const s = {}; for (const [k, v] of Object.entries(j?.set || {})) { const c = B.get(k) && coerce(B.get(k), v); if (c) s[k] = c.v; } if (Object.keys(s).length || j?.miss) { set = s; miss = j.miss ? [String(j.miss).slice(0, 160)] : []; } } catch (e) { if (signal?.aborted) return { ok: !!lead, text: 'Остановил.' }; } }
  const ks = Object.keys(set).filter(k => String(B.get(k)?.v) !== String(set[k])); if (ks.length) A.apply(Object.fromEntries(ks.map(k => [k, set[k]])));
  const N = new Map(A.fields().map(f => [f.k, f])), R = rows(B, N, ks), t = [lead, R.map(q => `${q.n}: ${q.c ? 'готово' : q.b}`).join(', ')].filter(Boolean).join('. '); A.reset?.();
  const same0 = Object.keys(set).filter(k => !ks.includes(k)).map(k => B.get(k)?.n.toLowerCase()).filter(Boolean);
  if (!t) return Object.keys(set).length && !ks.length ? { ok: true, text: 'Так уже и есть, или больше здесь не позволяет конструкция.' } : { ok: false, text: ks.length ? 'Это не подошло к текущей сборке.' : 'Не понял, что изменить.' };
  return { ok: true, text: t + '.' + (same0.length ? ` Уже так: ${same0.join(', ')}.` : '') + (miss.length ? ` Не понял: ${miss.join(', ')}.` : ''), rows: R, miss: miss.length };
}
async function exec(p) {
  if (!p) return { ok: false, text: 'Не понял, что изменить.' }; const S = (p.steps || []).filter(s => !s.off), r = await p.run(S.map(s => s.id)), miss = [].concat(r?.miss || []).filter(Boolean), dot = s => String(s).replace(/\.$/, '');
  // «Готово» и «Поставил 1 постройку» мало говорят: добавляем, что именно
  const what = S.slice(0, 3).map(s => [s.n, s.sub && dot(s.sub)].filter(Boolean).join(': ')).join('; ') + (S.length > 3 ? ` и ещё ${S.length - 3}` : ''), t = [what && !r?.rows?.length ? what : '', dot(r?.text || p.text || 'Готово')].filter((x, n) => x && !(n && what && !r?.rows?.length)).join('. ');
  return { ok: !miss.length || !!(r.rows?.length || r.text), text: [t, miss.length && `Не вышло: ${miss.join(', ')}`].filter(Boolean).join('. ') + '.', rows: r?.rows, focus: r?.focus };
}
// Постройки на участке: имя, главная (самая большая), выбор нажатием той же кнопки, что и у приложения
const STEM = [['бан[яюиейь]', 'бан'], ['саун', 'саун'], ['гараж', 'гараж'], ['бесед', 'бесед'], ['сара[йяюе]', 'сара'], ['теплиц', 'теплиц'], ['хозблок', 'хозблок'], ['корт', 'корт'], ['мастерск', 'мастерск']].map(([r, s]) => [new RegExp(`(^|[^а-яё])${r}`, 'i'), s]);
const building = t => STEM.find(([r]) => r.test(t))?.[1] || '', nameOf = m => `${m.name || ''} ${FAMS[m.fam]?.n || ''}`.toLowerCase(), mainOf = P => P.mods.reduce((a, m) => (m.p?.W || 0) * (m.p?.L || 0) > (a.p?.W || 0) * (a.p?.L || 0) && FAMS[m.fam] && !/озер|пруд|дорож/.test(nameOf(m)) ? m : a, P.mods[0]);
function focusMod(m) { const i = window.__app.P.mods.indexOf(m); if (i < 0 || window.__app.act === i) return; const b = document.createElement('button'); b.hidden = true; b.dataset.mod = i; document.body.append(b); b.click(); b.remove(); }
