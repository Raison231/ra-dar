// Картинки одежды и живая примерка. Один WebGL на всё: рисуем и переносим в обычный canvas. Картинки считаются по одной за кадр.
import * as T from '../../lib/three.module.min.js';
import { figure, whoOf } from '../walk/people.js';
import { dress } from './dress.js';
import { cutOf, read, readFit, make } from '../../engine/wear/cuts.js';
// Куда смотреть: [приближение, высота 0..1, поворот]
export const VIEW = { all: [1, .53, .45], head: [2.9, .93, .5], face: [3.6, .92, .4], neck: [3, .81, .35], top: [1.9, .64, .4], outer: [1.75, .62, .4], hands: [2.3, .47, .5], legs: [1.75, .27, .4], feet: [3, .09, .7], back: [1.35, .6, 2.7] };
const FULL = new Set(['dress', 'gown', 'sara', 'suit']), TALL = new Set(['coat', 'lab', 'rain', 'fur', 'mantle', 'chokha', 'cape', 'royal', 'maxi']);
let st = null, idle = 0, job = 0; const C = new Map(), Q = [], wait = new Map();
function stage() {
  clearTimeout(idle); idle = setTimeout(free, 30000); if (st) return st; const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); r.setPixelRatio(1); r.setSize(900, 900, false);  r.toneMapping = T.ACESFilmicToneMapping; const s = new T.Scene(), k = new T.DirectionalLight(0xfff3e2, 2.4); k.position.set(-2, 4, 4); s.add(new T.HemisphereLight(0xffffff, 0xb9a890, 2.2), k); r.setScissorTest(true); return st = { r, s, cam: new T.PerspectiveCamera(20, 1, .05, 40) };
}
export function free() { clearTimeout(idle); if (!st || Q.length) return; st.r.dispose(); st.r.forceContextLoss(); st = null; }
// Нарисовать фигуру f в canvas cv (его размер в точках). v: [приближение, высота, поворот]
export function paint(f, w, cv, v) { const S = stage(), W = cv.width, H = cv.height, big = Math.max(W, H, S.n || 900); if (big > (S.n || 900)) { S.n = big; S.r.setSize(big, big, false); } const h = w.h / 1000, [z, y, r] = v, D = (w.cat ? .62 : h * 1.28) / 2 / Math.tan(Math.PI / 18) / z / Math.min(1, W / H * 1.9), c = S.cam; f.g.rotation.y = r; S.s.add(f.g); c.aspect = W / H; c.position.set(0, h * y + .03 * D, D); c.lookAt(0, h * y, 0); c.updateProjectionMatrix(); S.r.setViewport(0, 0, W, H); S.r.setScissor(0, 0, W, H); S.r.setClearColor(0, 0); S.r.clear(); S.r.render(S.s, c); S.s.remove(f.g); const x = cv.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(S.r.domElement, 0, (S.n || 900) - H, W, H, 0, 0, W, H); }
export const drop = f => f?.g.traverse(o => o.isMesh && o.geometry.dispose());
const settle = f => { for (let i = 0; i < 24; i++) f.pose({ k: 'stand' }, .2 + i * .02, .02); };
function shoot(k) {
  let w, fit, v; if (k[0] === '~') { const i = k.indexOf('@'); w = whoOf(k.slice(i + 1)); fit = readFit(k.slice(0, i)); v = VIEW.all; } else { const q = read(k); if (!q) return ''; const s = cutOf(q.k).slot; w = { ...whoOf('nika'), id: 'doll' }; fit = { b: { s: 'd8d2c8', h: '', t: 'no', d: '0' }, [s]: q }; if (s !== 'top' && s !== 'outer') fit.top = make('long', { c: ['cfcabf'] }); if (s === 'outer') fit.top = make('long', { c: ['c9c4ba'] }); if (s !== 'legs' && !(s === 'top' && cutOf(q.k).full)) fit.legs = make('pants', { c: ['b9b4aa'] }); v = FULL.has(q.k) ? VIEW.all : TALL.has(q.k) ? [1, .5, VIEW[s][2]] : VIEW[s]; if (q.k === 'phones' || q.k === 'pump') v = [2.6, .9, .5]; }
  if (!fit) return ''; const f = dress(figure(w), w, fit), c = document.createElement('canvas'); c.width = 168; c.height = 200; settle(f); paint(f, w, c, v); drop(f); return c.toDataURL('image/webp', .86);
}
function run() { job = 0; const t0 = performance.now(); while (Q.length && performance.now() - t0 < 9) { const k = Q.shift(), ok = wait.get(k); wait.delete(k); let u = ''; try { u = shoot(k); } catch (e) { console.warn('Одежда, картинка', k, e.message); } C.set(k, u); ok?.r(u); } if (Q.length) job = setTimeout(run, 16); }
// Картинка вещи по коду или образа «~…»; одинаковые считаются один раз. → Promise<data:…>
export function pic(code, who = 'nika') { const k = code[0] === '~' ? code + '@' + who : code; if (C.has(k)) return Promise.resolve(C.get(k)); let w = wait.get(k); if (!w) { w = {}; w.p = new Promise(r => { w.r = r; }); wait.set(k, w); Q.push(k); job ||= setTimeout(run, 0); } return w.p; }
export const have = (code, who = 'nika') => C.get(code[0] === '~' ? code + '@' + who : code) || '';
// Картинки внутри el: <img data-wp="код"> заполняются, когда плитка видна
export function fill(el, who) { const I = [...el.querySelectorAll('img[data-wp]')]; if (!I.length) return; const go = i => { const c = i.dataset.wp; delete i.dataset.wp; i.removeAttribute('data-wp'); pic(c, who).then(u => { if (u) i.src = u; }); }; if (!window.IntersectionObserver) return I.forEach(go); const o = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { o.unobserve(e.target); go(e.target); } }, { rootMargin: '160px' }); I.forEach(i => o.observe(i)); }
// Плитка: готовая картинка сразу, иначе пустая до показа
export const img = (code, who) => { const u = have(code, who); return u ? `<img src="${u}" alt="">` : `<img data-wp="${String(code).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)}" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="">`; };
// Живая примерка в canvas
export class Mirror {
  constructor(cv) { this.cv = cv; this.yaw = .4; this.v = [1, .53]; this.c = [1, .53]; this.t = 0; this.turn = 0; let d = null; cv.style.touchAction = 'none'; cv.addEventListener('pointerdown', e => { d = { x: e.clientX, id: e.pointerId }; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (!d || d.id !== e.pointerId) return; this.yaw += (e.clientX - d.x) * .012; d.x = e.clientX; this.turn = 0; }); const u = () => { d = null; }; cv.addEventListener('pointerup', u); cv.addEventListener('pointercancel', u); for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, e => e.stopPropagation(), { passive: true }); this.last = performance.now(); const go = t => { if (this.dead) return; this.raf = requestAnimationFrame(go); if (!document.hidden) this.frame(Math.min(.05, (t - this.last) / 1000)); this.last = t; }; this.raf = requestAnimationFrame(go); }
  set(who, fit) { const w = whoOf(who); if (!this.f || this.w !== w) { drop(this.f); this.f = figure(w); this.w = w; this.sp = 0; } dress(this.f, w, fit); }
  look(slot) { const v = VIEW[slot] || VIEW.all, k = slot && slot !== 'all' ? Math.min(v[0], 2.1) : 1; this.v = [k, k > 1 ? v[1] : .53]; if (slot === 'back') this.turn = 2.7; else if (Math.cos(this.yaw) < .1) this.turn = .4; }
  frame(dt) { if (!this.f) return; const b = this.cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1, 1800 / Math.max(1, b.width, b.height)), W = Math.round(b.width * k), H = Math.round(b.height * k); /* одно уменьшение на обе стороны: иначе фигуру сплющит */ if (!W || !H) return; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.t += dt; if (this.turn) { const d = Math.atan2(Math.sin(this.turn - this.yaw), Math.cos(this.turn - this.yaw)); this.yaw += d * Math.min(1, dt * 7); if (Math.abs(d) < .02) this.turn = 0; } for (let i = 0; i < 2; i++) this.c[i] += (this.v[i] - this.c[i]) * Math.min(1, dt * 8); this.f.pose({ k: 'stand' }, this.t, dt); paint(this.f, this.w, this.cv, [...this.c, this.yaw]); }
  close() { this.dead = true; cancelAnimationFrame(this.raf); drop(this.f); this.f = null; }
}
