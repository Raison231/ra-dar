// Сводит ролик в один холст: кадр в момент t. Просмотр, карточка проекта и запись в файл идут через эту функцию.
import { Stage } from './stage.js'; import * as Ti from './titles.js'; import { when, textsAt, layout, FMT } from '../../engine/film/film.js'; import { facts, fill } from '../../engine/film/facts.js'; import { media } from './db.js';
const cv = (w = 2, h = 2) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, fitc = (c, w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
export class Engine {
  constructor(o = {}) { this.st = new Stage(o); this.cv = cv(); this.x = this.cv.getContext('2d', { alpha: false }); this.A = cv(); this.B = cv(); this.med = new Map(); this.opt = o; }
  async load(kind, P, x) { await Promise.all([this.st.load(kind, P), Ti.fonts()]); this.f = await facts(kind, P, this.st.B, x); return this; }
  // Подготовить всё, что грузится: миры для техники, свои видео и фото
  async ready(film) { await this.st.place(film.set); this.st.furn = film.furn; await this.st.furnish(film.furn !== 0); for (const c of film.clips) if (c.set?.k === 'road') await this.st.place(c.set); for (const c of film.clips) if (c.k === 'media') await this.medium(c); this.own = film; }
  async medium(c) { if (this.med.has(c.m)) return this.med.get(c.m); const r = await media.get(c.m).catch(() => null); let o = null; if (r) { const u = URL.createObjectURL(r.blob); if (r.blob.type.startsWith('image')) { const i = new Image(); i.src = u; await i.decode().catch(() => {}); o = { el: i, w: i.naturalWidth, h: i.naturalHeight, u }; } else { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u; await new Promise(y => { v.onloadeddata = v.onerror = y; setTimeout(y, 6000); }); o = { el: v, w: v.videoWidth, h: v.videoHeight, u, v: 1 }; } } this.med.set(c.m, o); return o; }
  // Для записи: дождаться точного кадра своего видео
  async seek(film, t) { const W = when(film, t); for (const q of [W, W.prev]) { const c = q?.q.c; if (c?.k !== 'media') continue; const m = await this.medium(c); if (!m?.v) continue; const s = Math.min((m.el.duration || 1e9) - .03, (c.in || 0) + q.s); if (Math.abs(m.el.currentTime - s) > .012) await new Promise(y => { const d = () => { m.el.removeEventListener('seeked', d); y(); }; m.el.addEventListener('seeked', d); m.el.currentTime = s; setTimeout(d, 1500); }); } }
  // Просмотр: своё видео играет само, подправляем, если разошлось
  live(film, t, on) { const W = when(film, t), use = new Set(); for (const q of [W, W.prev]) { const c = q?.q.c; if (c?.k !== 'media') continue; const m = this.med.get(c.m); if (!m?.v) continue; use.add(m); const s = (c.in || 0) + q.s; if (Math.abs(m.el.currentTime - s) > (on ? .25 : .03)) m.el.currentTime = s; if (on && m.el.paused) m.el.play().catch(() => {}); if (!on && !m.el.paused) m.el.pause(); } for (const m of this.med.values()) if (m?.v && !use.has(m) && !m.el.paused) m.el.pause(); }
  clip(film, q, u, s, w, h, o, x) { // один кусок на холст x
    const c = q.c, L = film.look, lk = { grade: c.look || L.g, grain: L.grain, vig: L.vig, bloom: L.bloom, dof: 0 }; let i = {};
    if (c.k === 'card') { const g = x.createLinearGradient(0, 0, w * .4, h); g.addColorStop(0, c.bg); g.addColorStop(1, c.bg2 || c.bg); x.fillStyle = g; x.fillRect(0, 0, w, h); return i; }
    if (c.k === 'media') { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const m = this.med.get(c.m); if (!m?.w) { x.fillStyle = '#fff9'; x.font = `500 ${w * .035}px Onest,sans-serif`; x.textAlign = 'center'; x.fillText(this.med.has(c.m) ? 'Файл остался на другом устройстве' : 'Загружаю файл…', w / 2, h / 2); return i; } const k = (c.fit === 'in' ? Math.min : Math.max)(w / m.w, h / m.h) * (c.img ? 1 + .09 * (c.kb || 0) * Math.min(1, u) : 1), W = m.w * k, H = m.h * k; x.drawImage(m.el, (w - W) / 2, (h - H) / 2, W, H); return i; }
    const fr = c.frame && Ti.frameBox(c.frame, w, h), W = fr ? Math.round(fr.w / 2) * 2 : w, H = fr ? Math.round(fr.h / 2) * 2 : h; i = this.st.frame(c, u, s, { w: W, h: H, set: film.set, look: lk, n: o.n || 1, sh: o.sh, no: q.i, t: q.t0 + s });
    if (fr) Ti.frame(x, c.frame, this.st.canvas, fr, w, h, L); else x.drawImage(this.st.canvas, 0, 0, w, h); const M = a => a && fr ? [fr.x + a[0], fr.y + a[1]] : a; if (fr) { i.dims?.forEach(d => { d.a = M(d.a); d.b = M(d.b); }); i.tags?.forEach(d => d.p = M(d.p)); }
    if (i.dims) Ti.dims(x, i.dims, w, h, L); if (i.tags) Ti.tags(x, i.tags, w, h, L); return i;
  }
  // t секунды ролика; w,h размер кадра; o: {n: выдержек на кадр, sh, clean: без подписей}
  draw(film, t, w, h, o = {}) {
    w = Math.round(w / 2) * 2; h = Math.round(h / 2) * 2; fitc(this.cv, w, h); const { x } = this, T = Math.max(0, Math.min(layout(film).total - 1e-4, t)), W = when(film, T); let i; this.st.furn = film.furn;
    if (W.prev && W.k < 1) { const a = fitc(this.A, w, h), b = fitc(this.B, w, h), hv = W.prev.q.c.k === 'shot' && W.q.c.k === 'shot' && this.st.heavy(W.prev.q.c.set || film.set, W.q.c.set || film.set), id = W.q.c.id + w; if (!hv || this.fz !== id || o.fresh) this.clip(film, W.prev.q, W.prev.u, hv ? W.prev.q.c.d : W.prev.s, w, h, o, a.getContext('2d')); this.fz = hv ? id : ''; i = this.clip(film, W.q, W.u, W.s, w, h, o, b.getContext('2d')); Ti.trans(x, W.tr.k, a, b, W.k, w, h); }
    else { this.fz = ''; i = this.clip(film, W.q, W.u, W.s, w, h, o, x); }
    if (film.look.bars) Ti.bars(x, w, h); this.info = i; if (!o.clean) for (const q of textsAt(film, T)) { if (o.hide && q.x.id === o.hide) continue; Ti.text(x, q.x, this.say(film, q.x, i), q.s, w, h, film.look); } return this.cv;
  }
  say(film, t, i = this.info || {}) { const f = this.f || {}, c = film.clips.find(c => c.id === t.c); let n = i.cnt; if (!n && /\{счёт\}/.test(t.text)) { const N = this.st.B.parts.length; n = [N, N]; } void c; return fill(t.text, { ...f, call: film.call || 'Соберите свой', brand: film.brand, room: i.room, count: n ? `${n[0].toLocaleString('ru-RU')} из ${n[1].toLocaleString('ru-RU')}` : null }); }
  size(film, k = 1) { const [, w, h] = FMT[film.fmt]; return [Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2]; }
  dispose() { for (const m of this.med.values()) if (m) { m.el.pause?.(); m.el.removeAttribute?.('src'); URL.revokeObjectURL(m.u); } this.med.clear(); this.st.dispose(); }
}
