// Графика и плавность «Мира»: настройки, измеритель, дальняя земля и лес. Договор: update-2027/grafika.md
// W.perf = { q, name, get(k), on(f), mark(имя, мс), span(имя, f), note(что), set(набор, свои), open() }
import { PRESETS, ORDER, tidy, guess } from '../../engine/perf/presets.js';
import { Meter, mark, span, note, journal } from './meter.js';
import { FarLand } from './far-land.js';
import { FarWood } from './far-wood.js';
import { things } from './things.js';
import { lod } from './lod.js';
import { cost } from './cost.js';
import { gpu } from './gpu.js';
import { one } from './one.js';
import { hud } from './hud.js';
import { toServer } from './send.js';
const KEY = 'mir.graf', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* нет хранилища */ } };
function device(r) { let gpu = ''; try { const gl = r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch { /* браузер скрыл */ } const u = navigator.userAgent, ua = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /YaBrowser/.test(u) ? 'Яндекс' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari/.test(u) ? 'Safari' : 'другой', os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Linux'; return { gpu: gpu.replace(/^ANGLE \((.*)\)$/, '$1').replace(/\s*(Direct3D|D3D|OpenGL|\(0x).*$/i, '').slice(0, 60), ua, os, phone: matchMedia('(pointer:coarse)').matches, dpr: Math.round((devicePixelRatio || 1) * 10) / 10, cores: navigator.hardwareConcurrency || 0 }; }
export function world(W) {
  const sc = W.sc, r = sc.renderer, G = sc.ground, off = [], L = new Set(), test = !!window.__px, dev = device(r), M = new Meter(r), q = {}; let st = read(), lvl = ORDER.includes(st.a) ? st.a : guess(dev), scale = 1, dead = false, fr = 0; r.debug.checkShaderErrors = false; M.dev = dev;
  const wrap = (o, k, name) => { const own = Object.hasOwn(o, k), f = o[k]; if (typeof f !== 'function') return; const g = o[k] = function (...a) { return span(name, () => f.apply(this, a)); }; off.push(() => { if (o[k] !== g) return; if (own) o[k] = f; else delete o[k]; }); };
  // ---------- дальняя земля и лес ----------
  const was = { R: G.R, ring: G.ring, dirty: G.dirty, update: G.update, at: sc.sky.at }; G.own = 1; const land = new FarLand(G); if (G.far) G.far.visible = false; G.ring = (x, z) => { G.fx = x; G.fz = z; }; const wood = new FarWood(sc);
  G.dirty = function (D) { was.dirty.call(this, D); land.dirty(D); wood.dirty(D); }; G.update = function (x, z, all) { was.update.call(this, x, z, all); span('дальняя земля', () => land.tick(x, z, all ? 1e9 : 2.5)); span('дальний лес', () => wood.tick(x, z, land.busy ? 1 : 2)); };
  // Воздух прозрачнее: в ясную погоду видно дальше. Дождь, снег и туман остаются собой
  const air = () => { const f = sc.scene.fog, wx = sc.net.meta.wx || 'clear'; if (!f || f.q0) return; f.q0 = [f.near, f.far]; const k = wx === 'clear' || wx === 'cloud' ? q.air : 1 + (q.air - 1) * .15; f.near *= Math.sqrt(k); f.far = Math.min(f.far * k, q.far * .97); }; sc.sky.at = function (...a) { const c = was.at.apply(this, a); if (c) air(); return c; };
  // ---------- применить ----------
  const px = () => { if (!test) { r.setPixelRatio(Math.min(devicePixelRatio || 1, q.res) * scale); sc.size(); } };
  // Большой экран не должен начинать с перегруза: сверх этого числа точек чёткость растёт сама, если видеокарта успевает
  const start = () => { const k = Math.min(devicePixelRatio || 1, q.res), c = (dev.phone ? 2.2e6 : q.res < 1 ? 1.3e6 : q.res < 1.5 ? 2e6 : q.res < 1.9 ? 2.8e6 : 3.8e6), w = sc.el.clientWidth * sc.el.clientHeight * k * k; return Math.max(.6, Math.min(1, Math.sqrt(c / (w || 1)))); };
  function apply() {
    const s = st.p === 'custom' ? tidy(st.q) : PRESETS[ORDER.includes(st.p) ? st.p : lvl].q, b = { ...q }; Object.assign(q, s); if (!q.dyn || b.res !== q.res) scale = q.dyn ? start() : 1; px(); M.cap = q.fps; G.R = q.near; G.wr = q.wood < 300 && q.near < 4 ? 1 : 2; G.tq = q.grass; G.full = 0; G.wk = ''; land.set(q.far, q.det); wood.R = q.wood; sc.camera.far = Math.max(9000, q.far * 1.15); sc.camera.updateProjectionMatrix(); if (G.sea) G.sea.scale.setScalar(Math.max(1, q.far / 3400)); const n = sc.fall.n; sc.fall.r.geometry.setDrawRange(0, Math.round(n * q.rain) * 2);
    const sun = sc.sky.sun; if (!test) { sun.castShadow = !!q.shade; if (q.shade && sun.shadow.mapSize.x !== q.shade) { sun.shadow.mapSize.set(q.shade, q.shade); sun.shadow.map?.dispose(); sun.shadow.map = null; } r.shadowMap.autoUpdate = q.shn < 2; r.shadowMap.needsUpdate = true; } const f = sc.scene.fog; if (f?.q0) { [f.near, f.far] = f.q0; f.q0 = null; air(); } sc.rp = 1; W.gen?.far?.mark?.(); for (const g of L) try { g(q); } catch (e) { console.warn('Графика:', e); }
  }
  // ---------- плавность сама ----------
  // Судим по среднему кадру, а не по обычному: перегруженная видеокарта чередует 16 и 130 мс. Если браузер даёт время видеокарты, верим ему
  let hold = 0, tries = 0, g0 = 0, good = 0, cap = 0; const care = () => { if (document.hidden || M.n < 100 || sc.t < 8) return; const s = M.stat(100), now = sc.t, avg = M.even(100), gp = M.gp, slow = avg > (cap ? cap * 1.25 : 20.5); if (test || now < hold) return;
    if (slow && (gp > 12 || !gp && s.js < avg * .6) && q.dyn && scale > .5) { if (tries >= 3 && avg > g0 * .93) { scale = Math.min(1, scale * 1.3); cap = avg; tries = 0; hold = now + 60; note('экран держит ' + Math.round(1000 / cap) + ' кадров'); return px(); } if (!tries) g0 = avg; tries++; scale = Math.max(.5, scale * (gp ? Math.max(.68, Math.min(.92, Math.sqrt(11.5 / gp))) : .85)); note('чёткость ' + Math.round(scale * 100) + ' %'); hold = now + 2.5; good = 0; M.gp = 0; return px(); }
    if (slow && avg > 27 && !cap && (st.p == null || st.p === 'auto')) { const i = ORDER.indexOf(lvl); if (i > 0) { lvl = ORDER[i - 1]; st.a = lvl; save(st); note('набор ' + PRESETS[lvl].n); hold = now + 12; tries = 0; return apply(); } }
    if (!slow) { tries = 0; if (scale < 1 && (!gp || gp < 10) && ++good > 6) { good = 0; scale = Math.min(1, scale * 1.06); hold = now + 4; px(); } } };
  // ---------- кадр ----------
  // Каждые 10 секунд один кадр считаем по вещам: видно, что именно нагружает видеокарту
  const GP = gpu(sc, { points: dev.phone ? 2 : 4, mark: n => mark(n) }); off.push(GP.off); let on = 0, lastT = 0, seen = 0; const rr = r.render; r.render = function (...a) { if (a[0] !== sc.scene) return rr.apply(this, a); if (!on) { GP.before(); try { return rr.apply(this, a); } finally { GP.after(); } } span('растения по дальности', () => api.lod?.tick()); span('далёкая техника', () => api.one?.tick()); span('новые материалы', GP.before); M.gpuOn(); const t = performance.now(); try { span('рисование', () => t - seen > 1e4 && sc.t > 3 ? (seen = t, api.cost.go(() => rr.apply(this, a))) : rr.apply(this, a)); } finally { M.gpuOff(); GP.after(); } }; off.push(() => { r.render = rr; });
  const api = W.perf = { q, get name() { return st.p === 'custom' ? 'custom' : ORDER.includes(st.p) ? st.p : 'auto'; }, get level() { return lvl; }, get scale() { return scale; }, get state() { return st; }, meter: M, dev, land, wood, gpu: GP, get: k => q[k], on: f => { L.add(f); return () => L.delete(f); }, mark, span, note, journal,
    // true: кадр пропускаем (предел кадров)
    begin(t) { if (dead) return false; if (q.fps && lastT && t - lastT < 1000 / q.fps - 3) return true; lastT = t; M.begin(t); on = 1; return false; },
    end() { on = 0; fr++; M.end(); const nr = W.mode === 'god' ? .5 : W.walk?.first === false ? .15 : .08; if (sc.camera.near !== nr && !(sc.camera.near < nr && W.mode === 'ride')) { sc.camera.near = nr; sc.camera.updateProjectionMatrix(); }  if (!test && q.shade && q.shn > 1 && fr % q.shn === 0) r.shadowMap.needsUpdate = true; if (fr % 120 === 0) care(); H.tick(); },
    set(p, own) { if (p === 'custom') st = { ...st, p, q: tidy(own || st.q || q, q) }; else st = { ...st, p: ORDER.includes(p) ? p : 'auto' }; cap = tries = hold = 0; save(st); apply(); }, setHud(v) { st.hud = v; save(st); H.mode(v); }, send: v => { st.send = v; save(st); },
    async open() { const m = await import('./panel.js'); return m.open(W); } };
  M.top = () => api.cost.top(8); M.set = () => ({ set: api.name === 'auto' ? 'auto:' + lvl : api.name, res: +(r.getPixelRatio()).toFixed(2), kind: W.net.world?.local ? 'один' : 'сервер', num: Math.round(sc.O.size / 50) * 50 });
  const H = hud(W, api); for (const [o, k, n] of [[sc, 'stream', 'подгрузка'], [sc.ground, 'update', 'земля рядом'], [sc.props, 'refresh', 'деревья и вещи'], [W, 'emit', 'модули игры'], [W.walk, 'tick', 'шаги и препятствия']]) if (o) wrap(o, k, n);
  const ob = W.on('built', () => mark('появился дом или вещь')); if (typeof ob === 'function') off.push(ob);
  off.push(things(sc)); const LO = api.lod = lod(sc, api); off.push(LO.off); const ON = api.one = one(sc, api); off.push(ON.off); api.cost = cost(sc); apply(); H.mode(st.hud || 0); const t0 = setInterval(() => { if (dead) return clearInterval(t0); if (sc.t > 2 && document.querySelector('.mr-ld.off')) { clearInterval(t0); GP.start(); } }, 200); off.push(() => clearInterval(t0)); if (window.DKW === W || !test) toServer(api, off);
  return api.mod = { off() { dead = true; M.off(); H.off(); G.dirty = was.dirty; G.update = was.update; delete G.dirty; delete G.update; delete G.ring; delete sc.sky.at; G.own = 0; G.R = was.R; G.wr = G.tq = undefined; G.full = 0; G.wk = ''; if (G.far) G.far.visible = true; land.off(); wood.off(); sc.rp = 1; for (const f of off.reverse()) f(); if (W.perf === api) delete W.perf; sc.light?.(true); } };
}
