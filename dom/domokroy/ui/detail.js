// Общая карточка детали для техники, домов, предметов и обстановки. Формат карточки: /mnt/project-files/update-2027/interface.md
import * as T from '../lib/three.module.min.js';
import { OrbitControls } from '../lib/OrbitControls.js';
import { openSheet } from './shell.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = u => /^(https?:\/\/|#)/.test(u) ? esc(u) : '#', nf = v => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const REG = {}; let open = null; // { ns, mark, card, sheet, list, trail, view }

let EXT = null; const ext = () => EXT ||= import('./prices/buy.js').then(m => m.enrich).catch(() => (n, k, c) => c); // цены и магазины в карточке: ui/prices/buy.js
export function registerDetails(ns, fn) { REG[ns] = async mark => { let c = await fn(mark); if (c && !c.title && c.name) c = adapt(c); try { return (await ext())(ns, mark, c); } catch (e) { console.warn(e); return c; } }; }
// Карточки домов и предметов приходят в формате engine/partcard.js, приводим к общему виду
function adapt(c) {
  const s = v => String(v ?? ''), m = c.mats || [], cur = m.find(q => q.cur);
  return { title: c.name, mark: c.mark, sub: c.group, qty: c.n, model: c.mesh, facts: c.size || [], more: c.props || [], warn: c.warn,
    calc: (c.calc || []).map(q => ({ name: q.n, value: q.lim != null && q.lim !== '' ? `${s(q.v)} из ${s(q.lim)}` : s(q.v), use: q.u, ok: q.ok, text: q.note })),
    materials: m.length ? { cur: cur?.id, list: m.map(q => ({ id: q.id, name: q.n, note: [q.sub, q.life, q.note].filter(Boolean).map(s).join(', '), kg: q.cur ? '' : q.dMass && s(q.dMass), price: q.price == null ? '' : s(q.price), ok: q.ok ?? (q.u > 1 ? -1 : q.u > .95 ? 0 : 1), look: q.color != null ? { color: q.color } : undefined })) } : null,
    onMaterial: id => c.onApply?.(c.apply(id)), options: c.options, onOption: c.onOption, joins: c.joins, make: c.make, buy: c.buy,
    files: (c.files || []).map(([name, id]) => ({ name, run: () => c.onFile?.(id) })),
    actions: [...(c.acts || []).map(([label, run]) => ({ label, run, close: 1 })), ...(c.where || []).map(([label, h]) => ({ label, close: 1, run: () => { location.hash = String(h).replace(/^#/, ''); } }))] };
}
export const hasDetails = ns => !!REG[ns];
export const closeDetail = () => open?.sheet.close();
export const refreshDetail = () => open && show(open.mark, { same: true });
export async function openDetail(ns, mark, { list = [] } = {}) {
  if (!REG[ns]) return false; const card = await REG[ns](mark); if (!card) return false;
  if (open && open.ns !== ns) open.sheet.close();
  if (!open) { const me = open = { ns, list, trail: [] }, sheet = me.sheet = openSheet('<div class="dt"></div>', { label: 'Деталь', cls: 'lay-d', onClose: () => { me.view?.stop(); if (open === me) open = null; } }); sheet.el.addEventListener('click', click); sheet.el.addEventListener('input', input); sheet.el.addEventListener('change', input); swipe(sheet.body); }
  else { open.trail = []; open.list = list; }
  paint(mark, card); return true;
}
async function show(mark, { same = false, back = false } = {}) {
  const o = open, card = await REG[o.ns](mark); if (open !== o) return; if (!card) return o.sheet.close();
  if (!same && !back) o.trail.push(o.mark); paint(mark, card, same);
}

// ---------- содержимое ----------
const sec = (t, h, o = '') => h ? `<section class="dt-s ${o}"><h3>${t}</h3>${h}</section>` : '';
const kv = l => `<dl class="dt-kv">${l.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const pick = (l, cur, a) => `<div class="dt-m" data-noswipe>${l.map(m => `<button ${a} data-v="${esc(m.id)}" aria-pressed="${String(m.id) === String(cur)}">${m.look?.color != null ? `<i style="background:#${(+m.look.color).toString(16).padStart(6, '0')}"></i>` : ''}<b>${esc(m.name)}</b>${m.note ? `<small>${esc(m.note)}</small>` : ''}<span>${[m.kg, m.price].filter(Boolean).map(esc).join(' · ')}</span>${m.ok === -1 ? '<em class="bad">не выдержит</em>' : m.ok === 0 ? '<em>на пределе</em>' : ''}</button>`).join('')}</div>`;
function option(o) {
  const a = `data-o="${esc(o.id)}"`, L = esc(o.label);
  if (o.type === 'range') return `<div class="row"><label>${L}<output>${nf(o.value)} ${esc(o.unit || '')}</output></label><input type="range" ${a} data-u="${esc(o.unit || '')}" min="${+o.min}" max="${+o.max}" step="${+o.step || 1}" value="${+o.value}" aria-label="${L}"></div>`;
  if (o.type === 'check') return `<label class="chk"><input type="checkbox" ${a} ${o.value ? 'checked' : ''}>${L}</label>`;
  if (o.type === 'color') return `<div class="row"><span>${L}</span><div class="seg">${(o.list || []).map(c => /^#[\da-f]{3,8}$/i.test(c) ? `<button class="sw" ${a} data-v="${c}" style="background:${c}" aria-label="Цвет ${c}" aria-pressed="${c === o.value}"></button>` : '').join('')}</div></div>`;
  if (o.type === 'pick') return `<div class="row"><span>${L}</span>${pick(o.list, o.value, a)}</div>`;
  return `<div class="row"><span>${L}</span><div class="seg">${o.list.map(([v, n]) => `<button ${a} data-v="${esc(v)}" aria-pressed="${String(v) === String(o.value)}">${esc(n)}</button>`).join('')}</div></div>`;
}
const calcRow = c => { const u = Math.max(0, +c.use || 0), k = c.ok === -1 ? 'bad' : c.ok === 0 ? 'q' : ''; return `<div class="dt-c ${k}"><b>${esc(c.name)}</b><em>${esc(c.value)}</em>${c.use != null ? `<i role="img" aria-label="${Math.round(u * 100)} % от предела"><u style="transform:scaleX(${Math.min(1, u)})"></u></i>` : ''}${c.text ? `<p>${esc(c.text)}</p>` : ''}</div>`; };
function html(c, i, n) {
  const f = c.facts || [], more = [...f.slice(6), ...(c.more || [])], mt = c.materials;
  return `<div class="dt-h"><div><h2>${esc(c.title)}</h2><p>${[c.mark, c.sub, c.qty > 1 && c.qty + ' шт.'].filter(Boolean).map(esc).join(' · ')}</p></div>${open.trail.length ? '<button class="btn" data-d="back">Назад</button>' : ''}${n > 1 ? `<div class="dt-n"><button class="ic" data-d="prev" aria-label="Предыдущая деталь" ${i ? '' : 'disabled'}><svg width="20" height="20" viewBox="0 0 20 20"><path d="M12.500 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.700"/></svg></button><button class="ic" data-d="next" aria-label="Следующая деталь" ${i < n - 1 ? '' : 'disabled'}><svg width="20" height="20" viewBox="0 0 20 20"><path d="M7.500 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.700"/></svg></button></div>` : ''}</div>
  ${c.warn ? `<p class="warn">${esc(c.warn)}</p>` : ''}${kv(f.slice(0, 6))}${more.length ? `<details class="more" data-key="dt-all"><summary>Все параметры<small>${more.length}</small></summary>${kv(more)}</details>` : ''}
  ${sec('Материал', mt?.list?.length ? pick(mt.list, mt.cur, 'data-mat') : '')}${sec('Настройка', (c.options || []).map(option).join(''))}
  ${sec('Проверка нагрузкой', (c.calc || []).map(calcRow).join(''))}${sec('Датчики', c.sensors?.length ? `<div class="dt-l">${c.sensors.map(s => `<div><b>${esc(s.name)}</b><em>${esc(s.value)}</em>${s.how ? `<small>${esc(s.how)}</small>` : ''}</div>`).join('')}</div>` : '')}
  ${sec('С чем соединяется', c.joins?.length ? `<div class="dt-l">${c.joins.map(j => `<button data-j="${esc(j.mark)}"><b>${esc(j.name)}</b><em>${esc(j.mark)}</em>${j.how ? `<small>${esc(j.how)}</small>` : ''}</button>`).join('')}</div>` : '')}
  ${sec('Как сделать', c.make?.length ? `<ol class="dt-o">${c.make.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '')}
  ${sec('Где взять', c.buy ? `<p><b>${esc(c.buy.price || '')}</b> ${esc(c.buy.note || '')}</p><div class="btns">${c.buy.open ? '<button class="btn go" data-buyopen>Где купить рядом</button>' : ''}${(c.buy.links || []).map(([n, u]) => `<a class="btn" href="${url(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('')}</div>` : '')}
  ${sec('Файлы', c.files?.length ? `<div class="btns">${c.files.map((q, k) => `<button class="btn" data-f="${k}">${esc(q.name)}</button>`).join('')}</div>` : '')}
  ${c.actions?.length ? `<div class="dt-a">${c.actions.map((q, k) => `<button class="btn ${q.main ? 'go' : ''}" data-act="${k}">${esc(q.label)}</button>`).join('')}</div>` : ''}`;
}
function paint(mark, card, same) {
  const o = open, was = same && new Map([...(o.card.facts || []), ...(o.card.more || [])]), i = o.list.indexOf(mark); o.mark = mark; o.card = card;
  let box = o.sheet.body.firstElementChild, v3 = box.querySelector('.dt-3'), tx = box.querySelector('.dt-t'); if (!tx) { box.innerHTML = '<div class="dt-3" data-noswipe></div><div class="dt-t"></div>'; [v3, tx] = box.children; }
  const y = o.sheet.body.scrollTop, mx = tx.querySelector('.dt-m')?.scrollLeft || 0, all = tx.querySelector('[data-key=dt-all]')?.open; tx.innerHTML = html(card, i, o.list.length); if (all) { const q = tx.querySelector('[data-key=dt-all]'); if (q) q.open = true; }
  if (same) { o.sheet.body.scrollTop = y; const m = tx.querySelector('.dt-m'); if (m) m.scrollLeft = mx; tx.querySelectorAll('.dt-kv>div').forEach(d => { const k = d.firstChild.textContent; if (was.has(k) && String(was.get(k)) !== d.lastChild.textContent) { d.classList.add('chg'); d.title = 'Было: ' + was.get(k); } }); }
  else o.sheet.body.scrollTop = 0;
  v3.hidden = !card.model; if (card.model) try { o.view ||= new PartView(v3); o.view.set(card, same); } catch (e) { console.warn('3D детали:', e); v3.hidden = true; }
}
const busy = async f => { const o = open; o.sheet.el.classList.add('busy'); await new Promise(r => setTimeout(r, 20)); try { await f(); if (open === o) await show(o.mark, { same: true }); } finally { o.sheet.el.classList.remove('busy'); } };
function go(d) { const o = open, n = o.list[o.list.indexOf(o.mark) + d]; if (n == null || o.list.indexOf(o.mark) < 0) return; o.trail = []; Promise.resolve(REG[o.ns](n)).then(c => { if (open !== o || !c) return; paint(n, c); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) o.sheet.body.firstElementChild.animate([{ transform: `translateX(${d * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); }); }
function click(e) {
  const b = e.target.closest('button'); if (!b || !open) return; const c = open.card, d = b.dataset;
  if ('buyopen' in d) return void c.buy.open(); if (d.d === 'back') return show(open.trail.pop(), { back: true }); if (d.d) return go(d.d === 'next' ? 1 : -1); if (d.j != null) return show(d.j);
  if ('mat' in d) { if (b.getAttribute('aria-pressed') !== 'true') busy(() => c.onMaterial?.(d.v)); return; } if (d.o != null) return busy(() => c.onOption?.(d.o, d.v));
  if (d.f != null) return void Promise.resolve(c.files[+d.f].run?.()).catch(console.error); if (d.act != null) { const a = c.actions[+d.act]; if (a.close) open.sheet.close(); a.run?.(); }
}
function input(e) { const t = e.target, d = t.dataset; if (d.o == null || !open) return; if (t.type === 'range') { t.closest('.row').querySelector('output').textContent = nf(t.value) + ' ' + d.u; if (e.type === 'change') busy(() => open.card.onOption?.(d.o, +t.value)); } else if (e.type === 'change') busy(() => open.card.onOption?.(d.o, t.checked)); }
function swipe(el) { let s = null; el.addEventListener('touchstart', e => { s = e.target.closest('[data-noswipe],input,.scroll') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true }); el.addEventListener('touchend', e => { if (!s || !open) return; const x = e.changedTouches[0].clientX - s[0], y = e.changedTouches[0].clientY - s[1]; s = null; if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.8) go(x < 0 ? 1 : -1); }); }

// ---------- 3D-модель детали ----------
function geom(m) { // нормали сглаживаются там, где угол меньше 38°
  const g = new T.BufferGeometry(); let pos, nor;
  if (m.pos) { pos = Float32Array.from(m.pos); nor = m.nor && Float32Array.from(m.nor); }
  else {
    const { v, f } = m, n = f.length / 3, at = new Map(), key = i => Math.round(v[i * 3] * 20) + ',' + Math.round(v[i * 3 + 1] * 20) + ',' + Math.round(v[i * 3 + 2] * 20), fn = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); pos = new Float32Array(n * 9); nor = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) { const q = [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]]; a.fromArray(v, q[0] * 3); b.fromArray(v, q[1] * 3).sub(a); c.fromArray(v, q[2] * 3).sub(a); const x = b.clone().cross(c); fn.push(x); for (const k of q) { const s = key(k); at.has(s) ? at.get(s).push(i) : at.set(s, [i]); } }
    for (let i = 0; i < n; i++) { const L = fn[i].length() || 1; for (let j = 0; j < 3; j++) { const k = f[i * 3 + j], s = a.set(0, 0, 0); for (const q of at.get(key(k))) if (fn[q].dot(fn[i]) > .79 * L * (fn[q].length() || 1)) s.add(fn[q]); s.normalize().toArray(nor, i * 9 + j * 3); for (let z = 0; z < 3; z++) pos[i * 9 + j * 3 + z] = v[k * 3 + z]; } }
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new T.BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g;
}
class PartView {
  constructor(el) {
    this.el = el; const r = this.r = new T.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.toneMapping = T.NeutralToneMapping; el.append(r.domElement); r.domElement.setAttribute('aria-label', 'Трёхмерная модель детали, её можно вращать');
    const s = this.s = new T.Scene(), room = new T.Scene(), box = (x, y, z, w, h, v) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); }; room.background = new T.Color(.55, .57, .58); box(0, 9, 0, 6, 12, 6); box(-9, 3, 3, 3, 9, 4); box(9, 4, -3, 3, 9, 3); const pm = new T.PMREMGenerator(r); s.environment = pm.fromScene(room, .04).texture; s.environmentIntensity = .75; pm.dispose();
    const k = new T.DirectionalLight(0xfff4e4, 1.8); k.position.set(3, 6, 4); s.add(k); this.cam = new T.PerspectiveCamera(30, 1, .01, 500); this.c = new OrbitControls(this.cam, r.domElement); this.c.enableDamping = true; this.c.enablePan = false; this.c.autoRotate = !matchMedia('(prefers-reduced-motion:reduce)').matches; this.c.autoRotateSpeed = 1.6; this.c.addEventListener('start', () => this.c.autoRotate = false);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el); const t0 = performance.now(), loop = now => { if (this.dead) return; this.id = requestAnimationFrame(loop); if (!el.clientWidth) return; this.move?.(this.o, (now - t0) / 1000); this.c.update(); r.render(s, this.cam); }; this.size(); loop(t0);
  }
  size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.r.render(this.s, this.cam); }
  set(card, keep) {
    if (this.o) { this.s.remove(this.o); if (this.own) this.o.traverse(m => { m.geometry?.dispose(); m.material?.dispose?.(); }); }
    let m = typeof card.model === 'function' ? card.model() : card.model; this.own = !m?.isObject3D; const lk = card.materials?.list?.find(q => String(q.id) === String(card.materials.cur))?.look;
    if (this.own) { const g = new T.Group(); for (const q of [m].flat()) { const l = lk && !q.keep ? { ...q, ...lk } : q; g.add(new T.Mesh(geom(q), new T.MeshStandardMaterial({ color: l.color ?? 0x9aa1a5, roughness: l.rough ?? .45, metalness: l.metal ?? .3, transparent: (l.opacity ?? 1) < 1, opacity: l.opacity ?? 1, side: T.DoubleSide }))); } g.scale.setScalar(.001); m = g; }
    const o = this.o = new T.Group(); o.add(m); const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), R = Math.max(.004, b.getSize(new T.Vector3()).length() / 2); m.position.sub(c); this.s.add(o); this.move = card.animate && ((_, t) => card.animate(m, t));
    if (!keep) { const d = R / Math.sin(this.cam.fov * Math.PI / 360) / Math.min(1, this.cam.aspect) * 1.12; this.cam.near = d / 100; this.cam.far = d * 20; this.cam.updateProjectionMatrix(); this.c.minDistance = R * 1.1; this.c.maxDistance = d * 3; this.c.target.set(0, 0, 0); this.cam.position.set(.75, .5, 1).normalize().multiplyScalar(d); }
  }
  stop() { this.dead = true; cancelAnimationFrame(this.id); this.ro.disconnect(); this.c.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
}

// ---------- строки списков: data-detail="режим:марка" ----------
const rowOf = e => { const r = e.target.closest?.('[data-detail]'); if (!r) return null; const own = e.target.closest('a,button,input,select,textarea,summary'); return own && own !== r && r.contains(own) ? null : r; };
function fromRow(r) { const q = r.dataset.detail, i = q.indexOf(':'), ns = q.slice(0, i), box = r.closest('[data-details]') || r.closest('tbody,ul,ol') || r.parentElement; return openDetail(ns, q.slice(i + 1), { list: [...new Set([...box.querySelectorAll('[data-detail]')].map(x => x.dataset.detail).filter(x => x.startsWith(ns + ':')).map(x => x.slice(i + 1)))] }); }
document.addEventListener('click', e => { const r = rowOf(e); if (r) fromRow(r); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-detail]:not(button,a)')) { e.preventDefault(); fromRow(e.target); } });
const focusable = () => document.querySelectorAll('[data-detail]:not(button,a,[tabindex])').forEach(r => { r.tabIndex = 0; if (!r.matches('tr')) r.setAttribute('role', 'button'); });
new MutationObserver(focusable).observe(document.querySelector('#main') || document.body, { childList: true, subtree: true }); focusable();
