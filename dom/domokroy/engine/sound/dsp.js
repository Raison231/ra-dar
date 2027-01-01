// Простые кирпичики звука: шум, фильтры, крупинки. Без страницы, одинаково считается в браузере и в node
export const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s = 1) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Фильтр: f число или функция времени, kind lp | bp | hp. Меняет массив на месте
export function filt(a, sr, kind, f, q = .7) { let lo = 0, bd = 0; const fn = typeof f === 'function', k = 1 / q; let g = 0, a1 = 0; const set = v => { g = Math.tan(Math.PI * Math.min(v, sr * .45) / sr); a1 = 1 / (1 + g * (g + k)); }; if (!fn) set(f); for (let i = 0; i < a.length; i++) { if (fn && i % 32 === 0) set(f(i / sr)); const v = a[i], h = (v - (k + g) * bd - lo) * a1, b = g * h + bd, l = g * b + lo; bd = g * h + b; lo = g * b + l; a[i] = kind === 'lp' ? l : kind === 'hp' ? h : b * k; } return a; }
// Огибающая: мягкий подъём at, спад tau
export const env = (t, at, tau) => t < 0 ? 0 : t < at ? .5 - .5 * Math.cos(Math.PI * t / at) : Math.exp(-(t - at) / tau);
// Полоса шума с огибающей прибавляется к out
export function puff(out, sr, R, { t = 0, at = .003, tau = .05, f = 1000, q = .7, v = .1, kind = 'bp', wob }) { const n = Math.min(out.length - (t * sr | 0), (at + tau * 7) * sr | 0); if (n < 2) return; const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = R() * 2 - 1; filt(a, sr, kind, f, q); const o = t * sr | 0; for (let i = 0; i < n; i++) { const s = i / sr; out[o + i] += a[i] * v * env(s, at, tau) * (wob ? wob(s) : 1); } }
// Тон со спадом: тело удара
export function tone(out, sr, { t = 0, f = 120, to = f, tau = .05, at = .002, v = .1 }) { const o = t * sr | 0, n = Math.min(out.length - o, (at + tau * 7) * sr | 0); let ph = 0; for (let i = 0; i < n; i++) { const s = i / sr; ph += 2 * Math.PI * (to + (f - to) * Math.exp(-s / (tau * .6))) / sr; out[o + i] += Math.sin(ph) * v * env(s, at, tau); } }
// Россыпь крупинок: песчинки, камешки, стебли
export function grains(out, sr, R, { t = 0, len = .12, n = 12, f = [1800, 4200], q = 3, tau = .005, v = .1 }) { for (let i = 0; i < n; i++) { const u = (R() + R()) / 2; puff(out, sr, R, { t: t + u * len, at: .0006, tau: tau * (.6 + R() * .9), f: mix(f[0], f[1], R()), q, v: v * (.25 + .75 * R() * R()) }); } }
export const peak = a => { let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); return m; };
// Громкость на слух: самое громкое окно 50 мс
export const loud = (a, sr) => { const w = sr * .05 | 0; let m = 0; for (let i = 0; i + w <= a.length; i += w >> 1) { let s = 0; for (let k = 0; k < w; k++) s += a[i + k] ** 2; m = Math.max(m, s / w); } return Math.sqrt(m); };
export function level(a, sr, v) { const k = v / (loud(a, sr) || 1), p = peak(a) * k, c = p > v * 6 ? v * 6 / p : 1; const n = Math.min(a.length, .012 * sr | 0); for (let i = 0; i < a.length; i++) a[i] *= k * c; for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; }
