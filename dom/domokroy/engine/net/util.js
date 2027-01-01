// Мелочи сети без страницы: очистка, ключ рецепта, сглаживание чужого движения. Договор: update-2027/online.md
const SWAP = { '<': '‹', '>': '›', '"': '″', "'": '’', '`': '’' }, BAD = new Set(['__proto__', 'constructor', 'prototype']);
// Так же строки чистит сервер: поэтому ключ рецепта одинаковый и здесь, и там
export const clean = v => { if (typeof v === 'string') return (v.toWellFormed?.() ?? v).replace(/[<>"'`]/g, c => SWAP[c]); if (typeof v === 'number') return Number.isFinite(v) ? v : 0; if (v === null || typeof v === 'boolean') return v; if (ArrayBuffer.isView(v)) v = Array.from(v); if (Array.isArray(v)) return v.map(clean); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) if (!BAD.has(k) && v[k] !== undefined) o[k.replace(/[<>"'`]/g, '')] = clean(v[k]); return o; } return null; };
export const hashOf = async s => 'h' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
export const rid = (n = 9) => { const A = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => A[x % 32]).join(''); };
export const merge = (o, f) => { const n = { ...o, ...f }; for (const k in f) if (n[k] === null) delete n[k]; return n; };
const r3 = x => Math.round(x * 1000) / 1000;
export const tidy = s => { const o = {}; for (const k in s) { const v = s[k]; if (v == null) continue; o[k] = typeof v === 'number' ? r3(v) : Array.isArray(v) ? v.map(x => typeof x === 'number' ? r3(x) : x) : v; } return o; };
const TAU = Math.PI * 2, ang = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; }, mix = (a, b, k) => a + (b - a) * k;
const quat = (a, b, k) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, q = a.map((x, i) => mix(x, b[i] * s, k)), l = Math.hypot(...q) || 1; return q.map(x => x / l); };

/* Плавное движение чужого игрока или машины. Показываем почти сейчас: чуть в прошлом между двумя пакетами, а если следующий ещё в пути,
   продолжаем движение по скорости. Поправка после нового пакета растворяется за доли секунды, без рывка.
   В пакете: t0 часы отправителя, z тронулся после остановки, e остановился */
export class Track {
  constructor() { this.b = []; this.off = null; this.iv = 0; this.jit = 0; this.d = 0; this.last = 0; this.er = null; }
  push(s, now, gap) {
    if (!Array.isArray(s?.p)) return; const t = typeof s.t0 === 'number' ? s.t0 : now, raw = now - t, L = this.b.at(-1); if (this.off === null || raw - this.off < -5000 || raw - this.off > 8000) { this.off = raw; this.b = []; this.d = 0; } else if (L && t <= L.t) { this.off = Math.min(this.off, raw); return; }
    const was = this.b.length ? this.at(now, gap) : null; this.off = Math.min(this.off + .15, raw); this.jit = Math.max(this.jit * .95, Math.min(400, raw - this.off));
    if (L && this.b.length) { const dt = t - L.t; if (s.z || L.s.e || dt > 1200) this.b.push({ t: t - Math.min(dt * .9, Math.max(25, Math.min(gap, this.iv || gap))), s: { ...L.s, z: 0, e: 0 } }); else this.iv = this.iv ? this.iv + (dt - this.iv) * .15 : dt; } this.b.push({ t, s }); if (this.b.length > 24) this.b.splice(0, this.b.length - 24);
    if (was) { this.er = null; const is = this.raw(now); if (is) { const e = was.p.map((x, i) => x - is.p[i]), r = typeof was.r === 'number' && typeof is.r === 'number' ? ang(0, was.r - is.r, 1) : 0; if (Math.hypot(...e) < 4) this.er = { p: e, r, t: now }; } }
  }
  raw(now) {
    const b = this.b; if (!b.length) return null; const t = now - this.off - this.d; let i = b.length - 1; while (i > 0 && b[i].t > t) i--; const A = b[i], C = b[i + 1]; if (t <= A.t) return A.s;
    if (!C) { const Z = b[i - 1], k = t - A.t, dt = Z && A.t - Z.t; if (!Z || A.s.e || dt > 400 || dt < 5 || k > 400) return A.s; const m = (k < 160 ? k : Math.max(0, 160 - (k - 160) * .66)) / dt, j = Math.hypot(A.s.p[0] - Z.s.p[0], A.s.p[1] - Z.s.p[1], A.s.p[2] - Z.s.p[2]); if (j / dt > .09) return A.s; const o = { ...A.s, p: A.s.p.map((x, n) => x + (x - Z.s.p[n]) * m) }; if (typeof A.s.r === 'number' && typeof Z.s.r === 'number') o.r = ang(Z.s.r, A.s.r, 1 + Math.min(m, 1.2)); return o; }
    const k = Math.min(1, (t - A.t) / (C.t - A.t)), a = A.s, c = C.s; if (Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1], a.p[2] - c.p[2]) > 25) return k < .5 ? a : c; // перенёсся
    const o = { ...c, p: a.p.map((x, j) => mix(x, c.p[j], k)) }; if (typeof a.r === 'number' && typeof c.r === 'number') o.r = ang(a.r, c.r, k); if (typeof a.h === 'number' && typeof c.h === 'number') o.h = mix(a.h, c.h, k); if (a.q && c.q) o.q = quat(a.q, c.q, k); if (a.c && c.c && a.c.length === c.c.length) o.c = a.c.map((x, j) => mix(x, c.c[j], k)); for (const f of ['v', 'st']) if (typeof a[f] === 'number' && typeof c[f] === 'number') o[f] = mix(a[f], c[f], k); return o;
  }
  at(now, gap) {
    if (!this.b.length) return null; const want = Math.min(700, Math.max(25, (this.iv || gap) * .95 + this.jit * .8 + 8)), el = Math.min(200, now - this.last); this.last = now; this.d = this.d ? this.d + Math.max(-el * .12, Math.min(el * .12, want - this.d)) : want; const o = this.raw(now), e = this.er; if (!e) return o; const k = Math.exp(-(now - e.t) / 90); if (k < .02) { this.er = null; return o; }
    const n = { ...o, p: o.p.map((x, i) => x + e.p[i] * k) }; if (typeof o.r === 'number') n.r = o.r + e.r * k; return n;
  }
}

/* Хранилище в браузере для одиночных миров: IndexedDB, а если её нет, память вкладки */
let dbp = null; const mem = { worlds: new Map(), assets: new Map() };
const open = () => dbp ||= new Promise(ok => { try { const r = indexedDB.open('domokroy.mir', 1); r.onupgradeneeded = () => { r.result.createObjectStore('worlds'); r.result.createObjectStore('assets'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
const go = async (s, m, f) => { const d = await open(); if (!d) return null; return new Promise((ok, no) => { const t = d.transaction(s, m), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const box = {
  async get(s, k) { const v = await go(s, 'readonly', o => o.get(k)).catch(() => null); return v ?? mem[s].get(k) ?? null; },
  async set(s, k, v) { mem[s].set(k, v); await go(s, 'readwrite', o => o.put(v, k)).catch(e => console.error('мир не записан', e)); if (await open()) mem[s].delete(k); },
  async del(s, k) { mem[s].delete(k); await go(s, 'readwrite', o => o.delete(k)).catch(() => {}); },
  async all(s) { const v = await go(s, 'readonly', o => o.getAll()).catch(() => null); return [...(v || []), ...mem[s].values()]; },
};
