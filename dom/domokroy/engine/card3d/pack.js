// Лёгкий файл модели для карточки: сжатые координаты, общие вершины, цвет на вершину. Без three.js, работает в браузере и в Node.
// Группа: { mat:{…}, pos:Float32Array м, nor:Float32Array, col?:Uint8Array rgb } треугольниками. Файл: gzip( u32 длина заголовка, JSON, данные )
import { gzipSync, gunzipSync } from '../../lib/fflate.js';
const split = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), n = a.BYTES_PER_ELEMENT, o = new Uint8Array(b.length), c = b.length / n; for (let i = 0; i < c; i++) for (let k = 0; k < n; k++) o[k * c + i] = b[i * n + k]; return o; };
const join = (b, A) => { const n = A.BYTES_PER_ELEMENT, c = b.length / n, o = new Uint8Array(b.length); for (let i = 0; i < c; i++) for (let k = 0; k < n; k++) o[i * n + k] = b[k * c + i]; return new A(o.buffer); };
// Общие вершины и целые координаты. Возвращает то, что сразу идёт в видеокарту
export function weld(groups, box) {
  const o = box[0], s = Math.max(...[0, 1, 2].map(k => box[1][k] - o[k]), 1e-4) / 65535, out = [];
  for (const g of groups) { const n = g.pos.length / 3, M = new Map(), ix = new Uint32Array(n), P = [], N = [], C = g.col ? [] : null; let m = 0;
    for (let i = 0; i < n; i++) { const j = i * 3, x = Math.round((g.pos[j] - o[0]) / s), y = Math.round((g.pos[j + 1] - o[1]) / s), z = Math.round((g.pos[j + 2] - o[2]) / s), a = Math.round(g.nor[j] * 127), b = Math.round(g.nor[j + 1] * 127), c = Math.round(g.nor[j + 2] * 127), q = C ? g.col[j] << 16 | g.col[j + 1] << 8 | g.col[j + 2] : 0, k = `${x},${y},${z},${(a + 128) << 16 | (b + 128) << 8 | c + 128},${q}`; let v = M.get(k); if (v === undefined) { M.set(k, v = m++); P.push(x, y, z); N.push(a, b, c); if (C) C.push(g.col[j], g.col[j + 1], g.col[j + 2]); } ix[i] = v; }
    const idx = []; for (let i = 0; i < n; i += 3) if (ix[i] !== ix[i + 1] && ix[i + 1] !== ix[i + 2] && ix[i] !== ix[i + 2]) idx.push(ix[i], ix[i + 1], ix[i + 2]); if (!idx.length) continue;
    out.push({ mat: g.mat, pos: Uint16Array.from(P), nor: Int8Array.from(N), col: C && Uint8Array.from(C), idx: m < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx) }); }
  return { o, s, groups: out };
}
export function pack({ head, weld: w }) {
  const blobs = [], H = { ...head, v: 1, o: w.o, s: w.s, g: [] }; for (const g of w.groups) { const n = g.pos.length / 3, put = a => (blobs.push(a), a.length);
    const p = new Uint16Array(n * 3); for (let k = 0; k < 3; k++) for (let i = 0, q = 0; i < n; i++) { const v = g.pos[i * 3 + k]; p[k * n + i] = v - q; q = v; } put(split(p)); const N = new Int8Array(n * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) N[k * n + i] = g.nor[i * 3 + k]; put(new Uint8Array(N.buffer)); if (g.col) { const c = new Uint8Array(n * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) c[k * n + i] = g.col[i * 3 + k]; put(c); }
    const d = new Int32Array(g.idx.length); let q = 0; for (let i = 0; i < d.length; i++) { const v = g.idx[i] - q; d[i] = v << 1 ^ v >> 31; q = g.idx[i]; } put(split(d)); H.g.push([n, g.idx.length, g.col ? 1 : 0, g.mat]); }
  const h = new TextEncoder().encode(JSON.stringify(H)), L = blobs.reduce((s, b) => s + b.length, 0), o = new Uint8Array(4 + h.length + L); new DataView(o.buffer).setUint32(0, h.length, true); o.set(h, 4); let q = 4 + h.length; for (const b of blobs) { o.set(b, q); q += b.length; } return gzipSync(o, { level: 9 });
}
export function unpack(bytes) {
  const b = bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes, hl = new DataView(b.buffer, b.byteOffset).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))); let q = 4 + hl; const get = n => b.slice(q, q += n);
  const groups = H.g.map(([n, m, c, mat]) => { const p = join(get(n * 6), Uint16Array), pos = new Uint16Array(n * 3); for (let k = 0; k < 3; k++) for (let i = 0, v = 0; i < n; i++) pos[i * 3 + k] = v = v + p[k * n + i] & 65535; const a = new Int8Array(get(n * 3).buffer), nor = new Int8Array(n * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) nor[i * 3 + k] = a[k * n + i]; let col = null; if (c) { const e = get(n * 3); col = new Uint8Array(n * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) col[i * 3 + k] = e[k * n + i]; } const d = join(get(m * 4), Int32Array), idx = n < 65536 ? new Uint16Array(m) : new Uint32Array(m); let v = 0; for (let i = 0; i < m; i++) idx[i] = v += d[i] >>> 1 ^ -(d[i] & 1); return { mat, pos, nor, col, idx }; });
  const { g, o, s, ...head } = H; return { head, weld: { o, s, groups } };
}
