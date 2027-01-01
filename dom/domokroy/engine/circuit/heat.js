// Нагрев одним узлом: мощность, тепловое сопротивление к воздуху, теплоёмкость. Оценка: без обдува и соседей.
export class Heat {
  constructor(rth, cth, max) { this.r = rth; this.c = cth; this.max = max; this.T = null; }
  step(P, amb, h) { if (this.T === null) this.T = amb; const k = Math.exp(-h / (this.r * this.c)), e = amb + P * this.r; this.T = e + (this.T - e) * k; return this.T; }
}
