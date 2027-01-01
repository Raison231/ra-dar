// Измеритель: кадры, время, причины подвисаний, журнал. Браузер не говорит, насколько занят процессор телефона целиком,
// поэтому «расчёты» здесь это время нашей игры в каждом кадре, измеренное часами страницы.
const now = () => performance.now(), N = 900, KEY = 'mir.perf';
let spans = new Map(), notes = [], depth = [];
// Метка: что-то случилось и заняло ms (0: просто отметка)
export const mark = (name, ms = 0) => { const q = spans.get(name) || [0, 0]; q[0] += ms; q[1]++; spans.set(name, q); };
// Замерить кусок работы. Вложенное время считается только внутреннему куску
export function span(name, f) { const t = now(); depth.push(0); try { return f(); } finally { const d = now() - t, inner = depth.pop(); mark(name, d - inner); if (depth.length) depth[depth.length - 1] += d; } }
export const note = s => { notes.push(s); if (notes.length > 6) notes.shift(); };
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
export const journal = load;
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* нет хранилища */ } };
export class Meter {
  constructor(r) { this.r = r; this.gap = new Float32Array(N); this.js = new Float32Array(N); this.gp = 0; this.i = this.n = 0; this.last = 0; this.stalls = []; this.by = {}; this.hist = [0, 0, 0, 0, 0, 0]; this.t0 = Date.now(); this.sum = 0; this.cnt = 0; this.bad = 0; this.sleep = 2; this.prog = 0; this.tex = 0; this.info = { calls: 0, tris: 0 }; this.q = null; this.cap = 0;
    this.timer(); this.vis = () => { this.sleep = 3; if (document.hidden) this.save(); }; document.addEventListener('visibilitychange', this.vis); this.hide = () => this.save(); addEventListener('pagehide', this.hide); }
  // Время видеокарты: Chrome и Edge дают, Safari обычно нет
  timer() { const gl = this.r.getContext(), x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!x) return; this.gpu = { gl, x, q: null, w: [] }; }
  gpuOn() { const G = this.gpu; if (!G || G.q || G.w.length > 2 || (this.cnt & 7)) return; G.q = G.gl.createQuery(); G.gl.beginQuery(G.x.TIME_ELAPSED_EXT, G.q); }
  gpuOff() { const G = this.gpu; if (!G) return; if (G.q) { G.gl.endQuery(G.x.TIME_ELAPSED_EXT); G.w.push(G.q); G.q = null; } const q = G.w[0]; if (q && G.gl.getQueryParameter(q, G.gl.QUERY_RESULT_AVAILABLE)) { if (!G.gl.getParameter(G.x.GPU_DISJOINT_EXT)) { const v = G.gl.getQueryParameter(q, G.gl.QUERY_RESULT) / 1e6; if (v > 0) this.gp = this.gp ? this.gp + (v - this.gp) * .2 : v; } G.gl.deleteQuery(q); G.w.shift(); } }
  // Начало кадра: t время от браузера. Подвисание видно как длинный промежуток между кадрами
  begin(t) { const g = this.last ? t - this.last : 0; this.last = t; this.f0 = now(); if (!g) return; if (this.sleep > 0 || g > 4000) { this.sleep--; spans.clear(); this.pj = 0; return; }
    const i = this.i; this.gap[i] = g; this.js[i] = this.pj || 0; this.i = (i + 1) % N; this.n = Math.min(N, this.n + 1); this.sum += g; this.cnt++; this.hist[g < 18 ? 0 : g < 25 ? 1 : g < 34.5 ? 2 : g < 51 ? 3 : g < 101 ? 4 : 5]++; if (!(this.cnt & 31)) this.med = this.stat().p50;
    if (g > Math.max(50, (this.med || 17) * 2.3)) this.stall(g); spans.clear(); }
  stall(g) { const L = [...spans].filter(q => q[1][0] > 1).sort((a, b) => b[1][0] - a[1][0]), js = this.pj || 0, out = L.reduce((s, q) => s + q[1][0], 0), p = this.r.info.programs?.length || 0, sh = p > this.prog; let why; if (L[0] && L[0][1][0] > g * .3) why = L[0][0]; else if (sh) why = 'новые материалы'; else if (spans.has('появился дом или вещь') && js < g * .5) why = 'появился дом или вещь'; else if (js > g * .55) why = 'расчёты игры'; else if (this.gp > 13 || this.gp > g * .5) why = 'видеокарта'; else why = this.gp ? 'браузер занят другим' : 'видеокарта или сам телефон'; this.prog = p;
    const s = { t: Math.round((Date.now() - this.t0) / 100) / 10, ms: Math.round(g), js: Math.round(js), why, L: L.slice(0, 4).map(q => [q[0], Math.round(q[1][0])]) }; if (notes.length) s.n = notes.slice(-2); this.bad++; const b = this.by[why] ||= [0, 0, 0]; b[0]++; b[1] += s.ms; b[2] = Math.max(b[2], s.ms); this.stalls.push(s); if (this.stalls.length > 60) { let k = 0; for (let i = 1; i < 50; i++) if (this.stalls[i].ms < this.stalls[k].ms) k = i; this.stalls.splice(k, 1); } this.onstall?.(s); }
  end() { this.pj = now() - this.f0; const i = this.r.info; this.info.calls = i.render.calls; this.info.tris = i.render.triangles; if ((this.cnt & 15) === 0) this.prog = Math.max(this.prog, i.programs?.length || 0); }
  stat(k = this.n) { k = Math.min(k, this.n); if (!k) return { fps: 0, avg: 0, p50: 0, p95: 0, p99: 0, low: 0, js: 0 }; const a = new Float32Array(k); let s = 0, j = 0; for (let i = 0; i < k; i++) { const q = (this.i - 1 - i + N) % N; a[i] = this.gap[q]; s += a[i]; j += this.js[q]; } a.sort(); const p = v => a[Math.min(k - 1, k * v | 0)]; return { fps: 1000 * k / s, avg: s / k, p50: p(.5), p95: p(.95), p99: p(.99), low: 1000 / p(.99), js: j / k }; }
  // Средний кадр без самых длинных: разовая подгрузка не повод убавлять чёткость
  even(k = this.n) { k = Math.min(k, this.n); if (!k) return 0; const a = new Float32Array(k); for (let i = 0; i < k; i++) a[i] = this.gap[(this.i - 1 - i + N) % N]; a.sort(); const n = Math.max(1, Math.floor(k * .97)); let s = 0; for (let i = 0; i < n; i++) s += a[i]; return s / n; }
  // Запись об игре: ни имени, ни мира, ни места
  record(extra = {}) { const s = this.stat(); return { v: 1, at: new Date(this.t0).toISOString().slice(0, 16), min: Math.round(this.sum / 6000) / 10, fr: this.cnt, fps: +(this.cnt * 1000 / (this.sum || 1)).toFixed(1), p50: +s.p50.toFixed(1), p95: +s.p95.toFixed(1), p99: +s.p99.toFixed(1), js: +s.js.toFixed(1), ...(this.gp ? { gpu_ms: +this.gp.toFixed(1) } : {}), calls: this.info.calls, tris: this.info.tris, hist: this.hist, bad: this.bad, by: this.by, stalls: this.stalls.slice(-36), top: this.top?.() || [], ...this.dev, ...this.set?.(), ...extra }; }
  save() { if (this.cnt < 200) return; try { const L = load().filter(q => q.id !== this.t0); L.push({ id: this.t0, ...this.record() }); localStorage.setItem(KEY, JSON.stringify(L.slice(-10))); } catch { /* места нет */ } }
  off() { this.save(); document.removeEventListener('visibilitychange', this.vis); removeEventListener('pagehide', this.hide); const G = this.gpu; if (G?.q) try { G.gl.endQuery(G.x.TIME_ELAPSED_EXT); } catch { /* закрыто */ } }
}
