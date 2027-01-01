// Глаза и руки агента: что на экране можно нажать и как это сделать по-человечески, с видимым указателем.
import { like, key } from '../../engine/agent/parse.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], wait = ms => new Promise(r => setTimeout(r, ms));
const SEL = 'button,a[href],input,select,textarea,summary,[role=button],[data-detail]', OFF = '[data-agent=off],.keyd,#bar,.apps,#dom-agent,.lay-say,[inert]';
const clean = (s, n = 64) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
const seen = e => e.isConnected && (e.checkVisibility ? e.checkVisibility({ checkVisibilityCSS: true }) : e.offsetParent !== null) && e.getClientRects().length > 0;
export const top = () => { const d = $$('dialog[open]').filter(x => !x.matches('.lay-say')); return d.at(-1) || null; };
function label(e) {
  const own = e.getAttribute('aria-label'); if (own) return clean(own); if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) { const l = e.labels?.[0]; if (l) { const c = l.cloneNode(true); c.querySelectorAll('output,input,select,textarea').forEach(x => x.remove()); const t = clean(c.textContent); if (t) return t; } const r = e.closest('.row')?.querySelector('label,span'); return clean(r?.textContent || e.placeholder || e.title || e.name); }
  const b = e.querySelector('b'), sm = e.querySelector('small'); return clean(b && sm ? `${b.textContent}, ${sm.textContent}` : e.textContent || e.title || e.querySelector('img')?.alt);
}
// «Скачать», «Открыть», «×»: без соседнего текста непонятно, о чём кнопка
const DULL = /^(скачать|открыть|удалить|убрать|выбрать|изменить|подробнее|показать|добавить|поставить|взять|купить|ещё|да|нет|[×+−-])$/i;
function near(e, name) { for (let g = e.parentElement, i = 0; g && i < 3; g = g.parentElement, i++) { const b = g.querySelector('b,strong,h3,label'); if (b && !e.contains(b)) return clean(`${name}: ${b.textContent}`); } return name; }
const group = e => { for (let g = e.parentElement, i = 0; g && i < 6; g = g.parentElement, i++) { const h = [...g.children].find(c => /^H[1-3]$/.test(c.tagName) && !c.contains(e)); if (h) return clean(h.textContent, 40); } return e.closest('#dock,.mc-d,.pf-c,[data-sh=dock]') ? 'каталог' : e.closest('header') ? 'шапка' : ''; };
const kind = e => e.tagName === 'SELECT' ? 'список' : e.tagName === 'TEXTAREA' ? 'текст' : e.tagName === 'A' ? 'ссылка' : e.tagName !== 'INPUT' ? 'кнопка' : { range: 'ползунок', checkbox: 'галочка', color: 'цвет', number: 'число', radio: 'выбор', button: 'кнопка', submit: 'кнопка' }[e.type] || 'текст';
const ids = new Map(), sigs = new Map(); let n = 0;
// Всё, с чем можно работать на текущем экране. id держится за подпись и группу, поэтому переживает перерисовку
export function controls() {
  const d = top(), root = d ? [d] : [$('#main')], dup = new Map(), out = [];
  for (const r of root) if (r) for (const e of r.querySelectorAll(SEL)) {
    if (e.closest(OFF) || e.disabled || /^(password|file|hidden)$/.test(e.type) || !seen(e)) continue; let name = label(e); if (!name) continue; if (DULL.test(name)) name = near(e, name);
    const k = kind(e), g = group(e), s0 = [k, name, g].join('|'), i = dup.get(s0) || 0; dup.set(s0, i + 1); const sig = s0 + '|' + i; if (!ids.has(sig)) { ids.set(sig, 'k' + ++n); sigs.set('k' + n, sig); }
    out.push({ id: ids.get(sig), k, name, g, e, on: e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-current') === 'page', v: k === 'галочка' ? (e.checked ? 'да' : 'нет') : k === 'кнопка' || k === 'ссылка' ? '' : k === 'список' ? clean(e.selectedOptions[0]?.textContent, 40) : clean(e.value, 40), lim: k === 'ползунок' || k === 'число' ? [e.min, e.max].filter(Boolean).join('…') : '', opts: k === 'список' ? [...e.options].slice(0, 30).map(o => clean(o.textContent, 30)) : null });
  }
  return out;
}
export function describe(max = 110) { const L = controls(); return L.slice(0, max).map(c => `${c.id} ${c.k} «${c.name}»${c.v !== '' ? ' = ' + c.v : ''}${c.lim ? ` (${c.lim})` : ''}${c.opts ? ` [${c.opts.join('; ')}]` : ''}${c.on ? ' выбрано' : ''}${c.g ? ` · ${c.g}` : ''}`).join('\n') + (L.length > max ? `\n…и ещё ${L.length - max}, ищи через app.press по подписи` : ''); }
export function pickControl({ id, label: q }) { const L = controls(); if (id) { const c = L.find(x => x.id === id); if (c) return c; if (!q) q = sigs.get(id)?.split('|')[1]; } if (!q) return null; const a = key(q); return L.map(c => ({ c, k: like(a, c.name) + (c.name.toLowerCase() === String(q).toLowerCase() ? 1 : 0) })).filter(x => x.k >= .7).sort((x, y) => y.k - x.k)[0]?.c || null; }
// Нажатия, которые нельзя вернуть кнопкой «Вернуть»
const RISK = /удали|опублик|отправи|заказать|оформи|оплат|купить|снять с публикации|выйти|стереть|убрать вс|очисти|сброси|черновик в notion|в notion/i;
export const risky = c => c.e.dataset.agent === 'ask' || c.e.matches('[data-delp],[data-del]') || RISK.test(c.name) || c.k === 'ссылка' && !/^#/.test(c.e.getAttribute('href') || '');
// Видимый текст экрана для ответа на вопросы
export function text(max = 3500) { const d = top(), r = d || [...document.querySelectorAll('#main>section,#main>aside')].filter(seen); return [].concat(r).map(e => e.innerText).join('\n').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, max); }

let cursor = null; export const setCursor = f => { cursor = f; };
export async function aim(e, name) { if (!e?.isConnected) return; const r0 = e.getBoundingClientRect(); if (r0.top < 60 || r0.bottom > innerHeight - 70 || r0.left < 0 || r0.right > innerWidth) { e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); await wait(60); } const r = e.getBoundingClientRect(); await cursor?.(r.left + r.width / 2, r.top + r.height / 2, name); }
export async function press(c) { await aim(c.e, c.name); let e = c.e; if (!e.isConnected) e = pickControl({ id: c.id })?.e; if (!e) return false; e.click(); await wait(220); return true; }
export async function put(c, v) {
  await aim(c.e, c.name); const e = c.e, fire = t => e.dispatchEvent(new Event(t, { bubbles: true })), proto = { SELECT: HTMLSelectElement, TEXTAREA: HTMLTextAreaElement }[e.tagName] || HTMLInputElement, set = x => Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, x);
  if (c.k === 'галочка') { const want = v === true || /^(да|true|1|вкл)/i.test(String(v)); if (e.checked !== want) e.click(); await wait(200); return want ? 'да' : 'нет'; }
  if (c.k === 'список') { const o = [...e.options].find(x => x.value === String(v)) || [...e.options].map(x => ({ x, k: like(String(v), x.textContent) })).filter(x => x.k >= .6).sort((a, b) => b.k - a.k)[0]?.x; if (!o) return null; set(o.value); fire('input'); fire('change'); await wait(220); return clean(o.textContent, 40); }
  if (c.k === 'ползунок' || c.k === 'число') { const x = parseFloat(String(v).replace(',', '.').replace(/\s/g, '')); if (!Number.isFinite(x)) return null; set(String(c.k === 'число' ? Math.min(e.max === '' ? 1e12 : +e.max, Math.max(e.min === '' ? -1e12 : +e.min, x)) : x)); }
  else if (c.k === 'кнопка' || c.k === 'ссылка') return null; else set(String(v).slice(0, 3000));
  fire('input'); const r = e.value; fire('change'); await wait(260); return r;
}
