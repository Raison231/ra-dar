// Механика на валу: какой момент просит нагрузка и какую инерцию добавляет. Всё на выходном валу (после редуктора), СИ.
export const G = 9.81, RPM = 60 / (2 * Math.PI), RHO = 1.2;
// Удельная работа резания дерева, Дж/см3 пропила (оценка по справочным диапазонам, зависит от заточки и влажности)
export const WOOD = { pine: 35, birch: 50, oak: 65, soft: 30 };
// → { J, tq(w, th, st) → момент сопротивления (знак: против вращения; силы тяжести со своим знаком), fr: сухое трение, see(w, th) }
export function loadOf(l, g = {}) {
  const k = l?.k; if (!l || !k || k === 'none') return { J: 0, fr: 0, tq: () => 0, see: () => ({}), n: 'без нагрузки' };
  if (k === 'fan') { const w = (l.rpm || 3000) / RPM, c = (l.w || 1) / w ** 3, d = l.d || .08; return { J: .02 * (l.kg || d * .25) * d * d, fr: 0, tq: x => c * x * Math.abs(x), n: 'вентилятор', see: x => ({ air: Math.abs(x) / w * (l.flow || 0), w: c * Math.abs(x) ** 3 }) }; }
  if (k === 'prop') { const D = l.d, cp = .045 * (l.pitch ? l.pitch / D / .5 : 1), ct = .11; return { J: (l.kg || D * .06) * D * D / 12, fr: 0, tq: x => { const n = x / (2 * Math.PI); return cp * RHO * n * Math.abs(n) * D ** 5 / (2 * Math.PI); }, n: 'винт', see: x => { const n = x / (2 * Math.PI); return { thrust: ct * RHO * n * n * D ** 4, g: ct * RHO * n * n * D ** 4 / G * 1000 }; } }; }
  if (k === 'wheel') { const r = l.r || .033, m = (l.kg || .5) / (l.n || 2), s = (l.slope || 0) * Math.PI / 180, grip = (l.mu || .7) * m * G * r * Math.cos(s); return { J: m * r * r + .02 * r * r, fr: m * G * r * (l.crr || .03) * Math.cos(s), grip, tq: () => m * G * r * Math.sin(s), n: 'колесо', see: (x, th) => ({ v: x * r, way: th * r }) }; }
  if (k === 'winch') { const r = l.r || .01, m = l.kg || .2; return { J: m * r * r, fr: 0, tq: () => m * G * r, n: 'лебёдка', see: (x, th) => ({ v: x * r, h: th * r }) }; }
  if (k === 'lever') { const a = l.len || .05, m = l.kg || .05; return { J: m * a * a, fr: 0, tq: (x, th) => m * G * a * Math.cos(th + (l.at || 0) * Math.PI / 180), n: 'рычаг', see: (x, th) => ({ deg: th * 180 / Math.PI }) }; }
  if (k === 'screw') { const p = (l.pitch || .002) / (2 * Math.PI), m = l.kg || 1; return { J: m * p * p + 1e-6, fr: m * G * p * (1 / (l.eff || .35) - 1) * .5, tq: () => l.flat ? 0 : m * G * p, n: 'винтовая передача', see: (x, th) => ({ v: x * p, h: th * p }) }; }
  if (k === 'pump') { const w = (l.rpm || 6000) / RPM, P = (l.flow || 1.5) / 60000 * 1000 * G * (l.head || 1) / (l.eff || .25), c = P / w ** 3; return { J: 2e-7, fr: 0, tq: x => c * x * Math.abs(x), n: 'насос', see: x => ({ lpm: Math.max(0, x / w) * (l.flow || 1.5) }) }; }
  if (k === 'saw') { const r = l.r || .018, kerf = (l.kerf || 6) / 10, e = WOOD[l.wood || 'pine'], F = l.press ?? 25; return { J: l.J || 4e-5, fr: .02 * r * 10, tq: x => l.cut ? F * .35 * r * Math.min(1, x / 50) : 0, n: 'пильная цепь', see: x => ({ chain: x * r, cm2s: l.cut ? F * .35 * x * r / e / kerf : 0 }) }; }
  return { J: l.J || 1e-5, fr: l.fr || 0, tq: () => l.tq || 0, n: 'маховик', see: () => ({}) };
}
// Коллекторный мотор из паспорта: что дано, из того и считается
export function dcOf(e) {
  const g = e.gear?.i || e.gear || 1, eff = e.gear?.eff || (g > 1 ? Math.max(.5, .97 ** Math.ceil(Math.log(g) / Math.log(4) + 1)) : 1), v = e.v || 6, i0 = e.i0 ?? .05;
  let R = e.r || (e.istall ? v / e.istall : 8), K;
  if (e.ke) K = e.ke; else if (e.kv) K = RPM / e.kv; else K = Math.max(1e-5, (v - i0 * R) / ((e.rpm || 200) * g / RPM));
  const stall = K * (v / R) * g * eff, est = e.nm && Math.abs(stall / e.nm - 1) > .6;
  // паспортный момент на упоре задаёт настоящий КПД редуктора
  const ef = e.nm && g > 1 ? Math.min(.98, Math.max(.15, e.nm / (K * (v / R) * g))) : eff;
  return { R, K, i0, g, eff: ef, L: e.l || R * 4e-4, J: e.J || Math.max(1e-9, .025 * K * K / R), stall: K * v / R * g * ef, free: (v - i0 * R) / K / g, est };
}
// Один шаг вала: w, th моторного вала. te электрический момент на моторном валу
export function spin(m, L, h) {
  const { g, eff } = m.d, wo = m.w / g, tg = L.tq(wo, m.th / g) / g, back = tg * m.w < 0, TL = back ? tg * eff : tg / eff, fr = m.d.K * m.d.i0 + L.fr / g / eff;
  const J = m.d.J + L.J / g / g / eff; let T = m.d.K * m.i - TL;
  if (m.w === 0 && Math.abs(T) <= fr) { m.stuck = 1; return; }
  const s = m.w ? Math.sign(m.w) : Math.sign(T), damp = m.d.K * m.d.K / m.d.R;
  let w = (m.w + h / J * (T + damp * m.w - s * fr)) / (1 + h * damp / J);
  if (m.w && Math.sign(w) !== Math.sign(m.w) && Math.abs(T) <= fr) w = 0;
  m.stuck = 0; m.th += (m.w + w) / 2 * h; m.w = w;
}
// Шаговый мотор: какой момент ещё держит на скорости шагов в секунду (падает из-за индуктивности обмоток)
export const pull = (hold, sps, V, e) => { const fc = V / (4 * (e.l || 3e-3) * (e.i || 1)); return hold * .7 / Math.sqrt(1 + (sps / fc) ** 2); };
