// Моды внутри мира: загружает и выгружает модули на ходу, прячет разделы каталога и кнопки. Договор: update-2027/mody.md
// Ставит W.mods: has(id), why(id), value, set(mods), on. Мир зовёт mods(W) до модулей, затем start(список модулей)
import { MODS, isOn, valueOf, modOf, diff } from '../../engine/mods/index.js';
const list = L => L.slice(0, L.length > 3 ? 2 : 3).map(n => `«${n}»`).join(', ') + (L.length > 3 ? ` и ещё ${L.length - 2}` : '');
export function mods(W) {
  const { net, el, tools: C, catalog: ct } = W, X = W.X, offs = [], live = new Map(), code = new Map(); let set = net.meta.mods || null, dead = false, chain = Promise.resolve(), paths = [], gates = new WeakSet();
  const staff = () => !!net.can('meta'), has = id => isOn(set, id, staff()), why = id => { const m = modOf(id); return !m ? '' : valueOf(set, id) === 2 ? `Мод «${m.n}» здесь доступен помощникам хозяина` : `Мод «${m.n}» на этом сервере выключен`; };
  const own = (k, v) => MODS.find(m => m[k]?.includes(v)) || null, shut = (k, v) => { const m = own(k, v); return m && !has(m.id) ? m : null; };
  const shutSrc = s => { const m = s && MODS.find(q => q.srcs?.some(p => s.startsWith(p))); return m && !has(m.id) ? m : null; };
  // ---------- каталог ----------
  const P = Object.getPrototypeOf(ct), pure = { road: 1, land: 1 };
  ct.secs = function () { return P.secs.call(this).filter(s => !shut('secs', s.id) || pure[s.id]).map(s => shut('secs', s.id) && X.secs.includes(s) ? { id: s.id, n: s.n } : s); };
  Object.defineProperty(ct, 'xs', { configurable: true, get() { return shut('secs', this.s) ? undefined : X.secs.find(x => x.id === this.s); } });
  // Поиск не показывает то, что лежит в закрытых подразделах
  const cut2 = q => { const i = q.indexOf(':'); return [q.slice(0, i), q.slice(i + 1)]; };
  const hid = function () { const no = new Set(), { q, s } = this, sub = { ...this.sub }; this.q = ''; for (const m of MODS) if (!has(m.id)) for (const k of m.subs || []) { const [a, b] = cut2(k); if (b === 'gen') continue; this.s = a; this.sub[a] = b; for (const x of P.list.call(this)) if (x.src) no.add(x.src); } Object.assign(this, { q, s, sub }); return no; };
  ct.list = function () { let L = P.list.call(this); if (this.q) { const no = hid.call(this); L = L.filter(x => !no.has(x.src)); } else if (this.s === 'road' && this.sub.road === 'road' && shut('secs', 'road')) L = L.filter(x => ['road', 'street', 'dirt', 'track'].includes(x.ln)); return L.filter(x => !shutSrc(x.src)); };
  ct.html = function () { const S = this.secs(); if (!S.some(s => s.id === this.s)) this.s = S[0].id; if (shut('subs', `${this.s}:${this.sub[this.s]}`)) this.sub[this.s] = this.s === 'home' ? 'house' : 'all'; if (this.s === 'road' && shut('secs', 'road') && !['road', 'path', 'fence', 'gate'].includes(this.sub.road)) this.sub.road = 'road'; if (this.s === 'land' && shut('secs', 'land')) delete this.landOn; let h = P.html.call(this); for (const m of MODS) if (!has(m.id)) for (const q of m.subs || []) { const [s, b] = cut2(q); if (s === this.s) h = h.replace(new RegExp(`<button data-sub="${b}"[^>]*>.*?</button>`), ''); } return h; };
  // ---------- инструменты: старая ячейка персонажа не обходит выключенный мод ----------
  const shutTool = t => t && (shut('tools', t.t) || (t.t === 'put' && (shut('kinds', t.o?.k) || shutSrc(t.o?.src)))), set0 = C.set; C.set = function (t) { const m = shutTool(t); if (m) { if (t.t !== 'redit' && t.t !== 'gedit') W.toast(why(m.id)); return set0.call(this, null); } return set0.call(this, t); };
  const dig0 = W.dig; W.dig = (h, q) => { if (has('bury')) return dig0(h, q); W.toast(why('bury')); return false; };
  // ---------- функции соседей, которые без мода молчат ----------
  function gate() { for (const m of MODS) for (const [k, F] of Object.entries(m.gate || {})) { const o = W[k]; if (!o || gates.has(o)) continue; gates.add(o); for (const [f, how] of Object.entries(F)) { const was = o[f]; if (typeof was === 'function') o[f] = function (...a) { if (has(m.id)) return was.apply(this, a); if (how === 'say') W.toast(why(m.id)); return false; }; } } }
  const st = document.createElement('style'); document.head.append(st); el.dataset.mods = Math.random().toString(36).slice(2, 8);
  const css = () => { st.textContent = MODS.filter(m => m.hide && !has(m.id)).map(m => m.hide.split(',').map(s => `.mr[data-mods="${el.dataset.mods}"] ${s.trim()}`).join(',') + '{display:none!important}').join(''); };
  // ---------- модули ----------
  const err = (p, e) => { if (!/Failed to fetch|import|404|Cannot find/i.test(e?.message)) console.error('Мир, модуль', p, e); };
  const want = p => { const m = own('plug', p); return !m || has(m.id); };
  async function drop(p) { const h = live.get(p); live.delete(p); if (W.ride?.me && p === '../ride/world.js') try { await W.ride.out(1); } catch (e) { err(p, e); } if (W.mode === 'ride' && p === '../ride/world.js') W.setMode('walk'); if (p === './edit.js') W.home?.close?.(); try { h?.off?.(); } catch (e) { console.error('Мир, модуль', p, e); } for (const k of own('plug', p)?.api || []) delete W[k]; }
  const get = p => { if (!code.has(p)) { const q = import(new URL(p, new URL('../world/', import.meta.url)).href); code.set(p, q); q.catch(() => code.delete(p)); } return code.get(p); };
  async function sync() { for (const p of [...paths].reverse()) if (live.has(p) && !want(p)) await drop(p); for (const p of paths) { if (dead) return; if (live.has(p) || !want(p)) continue; try { const m = await get(p); if (m.world && !dead && want(p)) live.set(p, await m.world(W) || {}); if (dead) return drop(p); } catch (e) { err(p, e); } gate(); } }
  const run = () => chain = chain.then(() => dead ? 0 : sync()).catch(e => console.error('Моды:', e));
  function apply() { css(); gate(); if (shutTool(C.t)) C.set(null); W.emit('mods', set); if (W.mode === 'god' || W.mode === 'walk') W.repaint?.(); return run(); }
  let role = staff(); const same = (a, b) => MODS.every(m => valueOf(a, m.id) === valueOf(b, m.id));
  const look = tell => { const was = set, now = net.meta.mods || null, r = staff(), ch = !same(was, now); set = now; if (!ch && r === role) return; role = r; if (ch && tell) { const d = diff(was, now); W.toast([d.on.length && `${d.on.length > 1 ? 'Включены моды' : 'Включён мод'} ${list(d.on)}`, d.off.length && `${d.off.length > 1 ? 'Выключены моды' : 'Выключен мод'} ${list(d.off)}`].filter(Boolean).join('. ') || 'Хозяин поменял, кому доступны моды'); } apply(); };
  offs.push(net.on('meta', () => look(1)), net.on('role', () => look(0)), net.on('reset', () => look(0))); css();
  const may = () => ['owner', 'helper'].includes(net.me.role) || !!net.can('manage');
  const api = W.mods = { has, why, get value() { return set; }, get ready() { return chain; }, get on() { return [...live.keys()]; }, can: may,
    set(m) { if (!may()) return false; const d = diff(set, m); net.setMeta({ mods: m || null }); const t = [d.on.length && 'включает моды: ' + d.on.join(', '), d.off.length && 'выключает моды: ' + d.off.join(', ')].filter(Boolean).join('; '); if (t) net.log?.(t.slice(0, 120)); return true; },
    // Заранее скачать нужное, пока мир строится
    warm(L) { for (const p of L) if (want(p)) get(p).catch(() => 0); },
    start(L) { paths = L; return run(); },
    off() { dead = true; for (const f of offs) f?.(); for (const p of [...live.keys()].reverse()) drop(p); st.remove(); } };
  return api;
}
