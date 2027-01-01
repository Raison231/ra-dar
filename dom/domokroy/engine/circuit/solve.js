// Решатель цепей: узловые потенциалы, разреженное исключение с постоянным порядком, Ньютон для диодов и транзисторов.
// Узел 0 общий. Все источники с внутренним сопротивлением, поэтому матрица всегда решается без перестановок.
export const VT = 0.02585, GMIN = 1e-9;

// Предел шага напряжения на p-n переходе, чтобы экспонента не улетала
function lim(v, old, vt, vc) {
  if (v > vc && Math.abs(v - old) > 2 * vt) {
    if (old > 0) { const a = 1 + (v - old) / vt; return a > 0 ? old + vt * Math.log(a) : vc; }
    return vt * Math.log(Math.max(v / vt, 1e-9));
  }
  return v;
}

export class Solver {
  constructor() { this.n = 1; this.els = []; this.ready = false; this.t = 0; this.names = ['0']; }
  node(name) { this.names.push(name || ''); this.ready = false; return this.n++; }
  add(e) { this.els.push(e); this.ready = false; return e; }
  // ---- элементы ----
  res(a, b, r) { return this.add({ k: 'r', a, b, g: 1 / Math.max(r, 1e-4), i: 0, lin: 1, nn: [a, b], st(S) { S.G(a, b, this.g); }, up(S) { this.i = this.g * (S.v[a] - S.v[b]); } }); }
  // источник тока из a в b через элемент
  isrc(a, b, I) { return this.add({ k: 'i', a, b, i: I, lin: 1, nn: [a, b], st(S) { S.I(a, b, this.i); } }); }
  // источник ЭДС v с сопротивлением r: плюс на a. iMax: предел отдачи, sink 0: ток внутрь не принимает
  // m: 0 источник, 1 упёрся в предел тока, 2 заперт обратным напряжением, 3 отключён
  vsrc(a, b, v, r, o = {}) {
    return this.add({ k: 'v', a, b, v, r: Math.max(r, 1e-4), iMax: o.iMax ?? 1e9, sink: o.sink ?? 1, on: 1, i: 0, lin: 0, nn: [a, b], m: 0, x: 0,
      at(x) { // ток и наклон при запасе напряжения x
        const r = this.r; let i, g; if (this.sink) { i = x / r; g = 1 / r; } else { const w = 0.006, q = x / w; if (q > 30) { i = x / r; g = 1 / r; } else { const E = Math.exp(q); i = w / r * Math.log1p(E); g = E / (1 + E) / r; } }
        if (i > this.iMax) { const k = this.iMax * 0.1 / Math.max(this.v, 1); i = this.iMax + k * (x - this.iMax * r); g = k; this.m = 1; } else this.m = i < 1e-4 && !this.sink ? 2 : 0; return [i, g]; },
      st(S) {
        if (!this.on) { S.G(a, b, 1e-7); this.m = 3; return; }
        const x = this.v - S.v[a] + S.v[b]; let e = x; if (!this.sink) { const f = Math.max(-0.11, Math.min(this.x, 0.03) - 0.018); if (x < f) { e = f; if (f > -0.11) S.more = 1; } this.x = e; }
        const [i, g] = this.at(e); S.G(a, b, g); S.I(b, a, i - g * e + g * this.v); this._i = i; this._g = g; this._e = e;
      },
      up(S) { const u = S.v[a] - S.v[b]; this.i = this.on ? this._i + this._g * (this.v - u - this._e) : -u * 1e-7; } });
  }
  cap(a, b, C, v0 = 0) {
    return this.add({ k: 'c', a, b, C, u: v0, i: 0, lin: 1, nn: [a, b],
      st(S) { const h = S.h; if (!h) { S.G(a, b, 1e3); S.I(b, a, 1e3 * this.u); return; } const tr = S.trap, g = (tr ? 2 : 1) * this.C / h; S.G(a, b, g); S.I(b, a, g * this.u + (tr ? this.i : 0)); },
      up(S) { const u = S.v[a] - S.v[b], h = S.h; if (!h) { this.i = 0; return; } const g = (S.trap ? 2 : 1) * this.C / h; this.i = g * (u - this.u) - (S.trap ? this.i : 0); this.du = u - this.u; this.u = u; } });
  }
  // катушка с сопротивлением r и ЭДС e (мотор). Ls: во сколько раз умножена индуктивность при сжатой ШИМ
  ind(a, b, L, r, i0 = 0) {
    return this.add({ k: 'l', a, b, L, r, e: 0, Ls: 1, i: i0, lin: 1, nn: [a, b],
      st(S) { const q = S.h ? this.L * this.Ls / S.h : 0, g = 1 / Math.max(this.r + q, 1e-4); S.G(a, b, g); S.I(a, b, g * (q * this.i - this.e)); },
      up(S) { const q = S.h ? this.L * this.Ls / S.h : 0; this.i = (S.v[a] - S.v[b] - this.e + q * this.i) / Math.max(this.r + q, 1e-4); } });
  }
  // диод: vf при токе if, сопротивление rs; vz: напряжение пробоя (стабилитрон)
  diode(a, b, { vf = 0.7, i = 0.01, n = 1.8, rs = 0, vz = 0 } = {}) {
    if (vz) vz = Math.max(vz - 0.72, 0.1); // на изломе кривая добавляет около 0,7 В
    const vt = n * VT, Is = i / (Math.exp(Math.min((vf - rs * i) / vt, 200)) - 1), vc = vt * Math.log(vt / (Math.SQRT2 * Is));
    let m = a; if (rs > 1e-3) { m = this.node('~'); this.res(a, m, rs); }
    return this.add({ k: 'd', a, b, m, i: 0, u: 0, lin: 0, nn: [m, b], x: 0, off: 0,
      st(S) {
        if (this.off) { S.G(m, b, 1e-9); return; }
        let u = S.v[m] - S.v[b];
        if (vz && u < -vz + 0.3) { let z = lim(-(u + vz), -(this.x + vz), vt, vc); u = -(z + vz); }
        else u = lim(u, this.x, vt, vc);
        if (u !== S.v[m] - S.v[b]) S.more = 1;
        this.x = u;
        const E = Math.exp(Math.min(u / vt, 300)); let g = Is * E / vt + 1e-9, i = Is * (E - 1) + 1e-9 * u;
        if (vz) { const Z = Math.exp(Math.min(-(u + vz) / vt, 300)); g += Is * Z / vt; i -= Is * Z; }
        S.G(m, b, g); S.I(m, b, i - g * u);
        this.i = i;
      }, up(S) { this.u = S.v[a] - S.v[b]; } });
  }
  // биполярный транзистор, Эберс — Молл; p=-1 для PNP
  bjt(c, b, e, { hfe = 150, is = 1e-14, p = 1, br = 4 } = {}) {
    const vc = VT * Math.log(VT / (Math.SQRT2 * is));
    return this.add({ k: 'q', c, b, e, ic: 0, ib: 0, lin: 0, nn: [c, b, e], x: 0, y: 0, off: 0,
      st(S) {
        if (this.off) { S.G(c, e, 1e-9); S.G(b, e, 1e-9); return; }
        const v = S.v; let be = p * (v[b] - v[e]), bc = p * (v[b] - v[c]); const b0 = be, c0 = bc;
        be = lim(be, this.x, VT, vc); bc = lim(bc, this.y, VT, vc); if (be !== b0 || bc !== c0) S.more = 1; this.x = be; this.y = bc;
        const E = Math.exp(Math.min(be / VT, 200)), C = Math.exp(Math.min(bc / VT, 200));
        const gf = is * E / VT, gr = is * C / VT, If = is * (E - 1), Ir = is * (C - 1);
        const ic = If - Ir - Ir / br, ib = If / hfe + Ir / br;
        // производные по be и bc
        const gpi = gf / hfe + 1e-10, gmu = gr / br + 1e-10;
        S.G(b, e, gpi); S.I(b, e, p * (If / hfe - gpi * be)); S.G(b, c, gmu); S.I(b, c, p * (Ir / br - gmu * bc));
        S.gm(c, e, b, e, gf); S.gm(c, e, b, c, -gr); S.I(c, e, p * (If - Ir - gf * be + gr * bc));
        this.ic = p * ic; this.ib = p * ib;
      }, up() {} });
  }
  // полевой транзистор: сопротивление rds при vgs, порог vth, диод внутри. p=-1 для P-канала
  mos(d, g, s, { rds = 0.05, vgs = 10, vth = 2, p = 1, vz = 0 } = {}) {
    const K = 1 / (rds * Math.max(vgs - vth, 0.1));
    if (p > 0) this.body = this.diode(s, d, { vf: 0.8, i: 1, n: 1.3, vz }); else this.body = this.diode(d, s, { vf: 0.8, i: 1, n: 1.3, vz });
    const body = this.body;
    return this.add({ k: 'm', d, g, s, i: 0, lin: 0, nn: [d, g, s], body, x: 0, y: 0, off: 0, sh: 0,
      st(S) {
        if (this.sh) { S.G(d, s, 1 / 0.05); S.G(g, s, 1 / 50); return; }
        if (this.off) { S.G(d, s, 1e-9); return; }
        const v = S.v; let D = d, Q = s, ds = p * (v[d] - v[s]); if (ds < 0) { D = s; Q = d; ds = -ds; }
        let gs = p * (v[g] - v[Q]); const ov = gs - vth;
        let i = 0, gm = 0, go = 1e-9;
        if (ov > 0) { if (ds < ov) { i = K * (ov * ds - ds * ds / 2); gm = K * ds; go = K * (ov - ds) + 1e-9; } else { i = K * ov * ov / 2 * (1 + 0.002 * (ds - ov)); gm = K * ov; go = K * ov * ov / 2 * 0.002 + 1e-9; } }
        S.G(D, Q, go); S.gm(D, Q, g, Q, gm); S.I(D, Q, p * (i - go * ds - gm * gs));
        this.i = i * (D === d ? 1 : -1) * p;
      }, up() {} });
  }
  // управляемый выход: напряжение fn(v) относительно ref, выходное сопротивление r
  // ограничитель: пока напряжение внутри [b-lo… hi+…], тока нет; дальше проводимость 1/r
  clamp(p, hi, lo, r = 60, d = 0.5) {
    return this.add({ k: 'z', lin: 0, nn: [p, hi, lo], i: 0, st(S) { const v = S.v; this.w = 0; const g = 1 / r; if (hi && v[p] > v[hi] + d) { S.G(p, hi, g); S.I(hi, p, g * d); this.w = 1; } else if (v[p] < v[lo] - d) { S.G(p, lo, g); S.I(p, lo, g * d); this.w = -1; } else { if (hi) S.G(p, hi, 1e-10); S.G(p, lo, 1e-10); } },
      up(S) { this.i = this.w > 0 ? (S.v[p] - S.v[hi] - d) / r : this.w < 0 ? (S.v[p] - S.v[lo] + d) / r : 0; } });
  }
  // нелинейность общего вида: cur(u) → [i, di/du]
  func(a, b, cur) { return this.add({ k: 'f', a, b, i: 0, lin: 0, nn: [a, b], st(S) { const u = S.v[a] - S.v[b], [i, g] = cur(u); S.G(a, b, g); S.I(a, b, i - g * u); this.i = i; }, up(S) { this.i = cur(S.v[a] - S.v[b])[0]; } }); }

  // ---- матрица ----
  build() {
    const n = this.n, N = n - 1, adj = Array.from({ length: N }, () => new Set());
    for (const e of this.els) for (const a of e.nn) for (const b of e.nn) if (a && b && a !== b) adj[a - 1].add(b - 1);
    const left = new Set(adj.keys()), ord = [], pat = [];
    while (left.size) {
      let k = -1, d = 1e9; for (const i of left) if (adj[i].size < d) { d = adj[i].size; k = i; }
      const nb = [...adj[k]]; for (const i of nb) { adj[i].delete(k); for (const j of nb) if (i !== j) adj[i].add(j); }
      ord.push(k); pat.push(nb); left.delete(k);
    }
    const at = this.at = new Int32Array(n * n).fill(-1); let m = 0;
    for (let i = 1; i < n; i++) at[i * n + i] = m++;
    ord.forEach((k, q) => { for (const j of pat[q]) { at[(k + 1) * n + j + 1] = m++; at[(j + 1) * n + k + 1] = m++; } });
    const P = [];
    ord.forEach((k, q) => { const nb = pat[q], K = k + 1; P.push(K, at[K * n + K], nb.length); for (const i of nb) { const I = i + 1; P.push(I, at[I * n + K], at[K * n + I]); } for (const i of nb) for (const j of nb) P.push(at[(i + 1) * n + j + 1]); });
    this.P = Int32Array.from(P); this.m = m; this.A = new Float64Array(m + 1); this.b = new Float64Array(n);
    const v = new Float64Array(n); if (this.v) v.set(this.v.subarray(0, Math.min(n, this.v.length))); this.v = v; this.w = new Float64Array(n); this.ready = true;
    this.back = new Int32Array(N); let p = 0; for (let q = 0; q < N; q++) { this.back[q] = p; const c = this.P[p + 2]; p += 3 + c * 3 + c * c; }
    this.L = this.els.filter(e => e.lin); this.NL = this.els.filter(e => !e.lin); this.A0 = new Float64Array(m + 1); this.b0 = new Float64Array(n);
  }
  G(a, b, g) { const n = this.n, A = this.A, t = this.at; if (a) A[t[a * n + a]] += g; if (b) A[t[b * n + b]] += g; if (a && b && a !== b) { A[t[a * n + b]] -= g; A[t[b * n + a]] -= g; } }
  // ток из a в b, управляемый напряжением c-d
  gm(a, b, c, d, g) { const n = this.n, A = this.A, t = this.at; if (a) { if (c) A[t[a * n + c]] += g; if (d) A[t[a * n + d]] -= g; } if (b) { if (c) A[t[b * n + c]] -= g; if (d) A[t[b * n + d]] += g; } }
  I(a, b, i) { if (a) this.b[a] -= i; if (b) this.b[b] += i; }
  // одно решение для шага h (0: установившийся режим), true если сошлось
  solve(h, trap = 0) {
    if (!this.ready) this.build();
    this.h = h; this.trap = trap; const { n, A, b, P, A0, b0 } = this, N = n - 1; let v = this.v;
    A.fill(0); b.fill(0); b[0] = 0;
    for (let i = 1; i < n; i++) A[this.at[i * n + i]] = GMIN;
    for (const e of this.L) e.st(this); A0.set(A); b0.set(b);
    const w = this.w; let ok = false, it = 0; const old = this._old || (this._old = []); old.length = 0;
    for (; it < 80; it++) {
      if (it) { A.set(A0); b.set(b0); }
      this.more = 0; for (const e of this.NL) e.st(this);
      let p = 0;
      for (let q = 0; q < N; q++) {
        const K = P[p], c = P[p + 2], d = 1 / A[P[p + 1]], bk = b[K]; let r = p + 3, s = r + c * 3; A[P[p + 1]] = d;
        for (let x = 0; x < c; x++) { const l = A[P[r + x * 3 + 1]] * d; if (l !== 0) { b[P[r + x * 3]] -= l * bk; for (let y = 0; y < c; y++) A[P[s + y]] -= l * A[P[r + y * 3 + 2]]; } s += c; }
        p = s;
      }
      let big = 0;
      for (let q = N - 1; q >= 0; q--) { p = this.back[q]; const K = P[p], c = P[p + 2]; let x = b[K]; for (let y = 0; y < c; y++) x -= A[P[p + 3 + y * 3 + 2]] * w[P[p + 3 + y * 3]]; x *= A[P[p + 1]]; const d = Math.abs(x - v[K]) - 1e-4 * Math.abs(x); if (d > big) big = d; w[K] = x; }
      const damp = it > 25 ? 0.5 : 1;
      if (damp === 1) { const q = v; v.set(w); } else for (let i = 1; i < n; i++) v[i] += damp * (w[i] - v[i]);
      if (!(big < 1e9)) { v.fill(0); continue; }
      if (!this.NL.length || (it && big < 2e-5 && !this.more)) { ok = true; it++; break; }
    }
    this.it = it; this.ok = ok; return ok;
  }
  commit() { for (const e of this.els) if (e.up) e.up(this); }
  step(h, trap) { const r = this.solve(h, trap); this.commit(); this.t += h; return r; }
}
