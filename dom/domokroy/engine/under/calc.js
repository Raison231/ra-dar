// Расчёт под землёй: давление грунта и воды, плиты и стены, всплытие, котлован, воздух, вода, энергия, запасы.
// Чистые функции, предварительный подбор. Подходы: Еврокод 2 (полоса 1 м), Еврокод 7 (всплытие UPL 1,0/0,9), Еврокод 8 (жёсткие стены, прил. E).
// Воздух: швейцарские требования к убежищам, 6 м³/ч свежего и 3 м³/ч через фильтр на человека. Вода: ДБН В.2.2-5:2023, 2 л питьевой и 4 л технической в день.
import { CITIES } from '../catalog.js';
import { SOILS, LOADS, UROOM } from './reg.js';
const GW = 10, FCK = 30, FYD = 435, RC = 25, up = (v, s) => Math.ceil(v / s - 1e-9) * s, cl = (v, a, b) => Math.max(a, Math.min(b, v));

// Условия участка: что задал человек, остальное по городу
export function ground(P = {}) {
  const u = P.under || {}, c = CITIES[P.city] || {}, loc = P.site?.loc, hill = ['adjara', 'borjomi', 'river', 'svaneti', 'kazbegi', 'gudauri', 'cliff'].includes(loc), bat = P.city === 'bat' && !hill, soil = SOILS[u.soil] ? u.soil : bat || ['batumi', 'lake'].includes(loc) ? 'gravel' : hill ? 'rock' : 'loam';
  const gw = Number.isFinite(u.gw) ? cl(u.gw, 0, 30000) : bat || loc === 'batumi' ? 3000 : loc === 'lake' || loc === 'river' ? 2500 : hill ? 12000 : 5000, load = LOADS[u.load] ? u.load : 'garden', A = c.A ?? (c.cur === 'GEL' ? .17 : 0);
  return { soil, S: SOILS[soil], gw, hw: Math.max(0, gw - 1000), load, q: LOADS[load].q, A, bat, own: { soil: !!SOILS[u.soil], gw: Number.isFinite(u.gw) }, Tg: bat || P.city === 'bat' ? 15 : c.cur === 'GEL' ? 12 : 8, key: [soil, gw, load, A].join() };
}
// Арматура на метр: диаметр и шаг по требуемой площади, мм²/м
export function bars(As) { for (const [d, s] of [[10, 200], [12, 200], [12, 150], [14, 200], [14, 150], [16, 200], [16, 150], [20, 200], [20, 150], [20, 125], [25, 150], [25, 125], [25, 100], [28, 100], [32, 100]]) { const a = Math.PI * d * d / 4 * 1000 / s; if (a >= As) return { d, s, a }; } return { d: 32, s: 75, a: 10723, over: 1 }; }
// Плита или стена полосой 1 м: наименьшая толщина, при которой хватает сжатой зоны, среза без хомутов и жёсткости
function strip(f, L, t0, { max = 1400, blast = 0, fix = 0 } = {}) {
  for (let t = t0; ; t += 50) {
    const d = t - 62, { M, V, n } = f(t), fck = FCK, mu = M * 1e6 / (1000 * d * d * fck), k = Math.min(2, 1 + Math.sqrt(200 / d)), z = d * Math.min(.95, .5 + Math.sqrt(Math.max(.01, .25 - mu / 1.134))), As = Math.max(M * 1e6 / (z * FYD * (blast ? 1.15 : 1)), .0015 * 1000 * d, .5 * .003 * 1000 * t), b = bars(As), rho = Math.min(.02, b.a / (1000 * d)), vr = Math.max(.12 * k * (100 * rho * fck) ** (1 / 3), .035 * k ** 1.5 * Math.sqrt(fck)) * d * (blast ? 1.25 : 1), v = Math.max(0, V - n * d / 1000), ok = mu <= .12 && v <= vr && L / d <= 26 && !b.over;
    if (ok || t >= max || fix) return { t, d, M, V: v, Vr: vr, As, b, mu, ld: L / d, u: Math.max(mu / .12, v / vr, L / d / 26), ok };
  }
}
export const MINT = { none: [250, 250, 300], fallout: [300, 300, 300], blast: [350, 300, 350] };
// Расчётный пролёт перекрытия: меньшая сторона самой широкой комнаты, дальше 6,6 м встают колонны
export function spans(p) { const R = p.rooms?.length ? p.rooms : [{ w: p.W, d: p.L }]; let s = 0; for (const r of R) s = Math.max(s, Math.min(r.w, r.d)); const cols = s > 6600, k = cols ? Math.ceil(s / 6000) : 1; return { raw: s, span: Math.max(2000, s / k), cols, k }; }

const memo = new Map();
// g0: земля над сооружением относительно нуля модуля, мм; link: отметка пола, с которого в него входят
export function design(p, G, g0 = 0) {
  const key = JSON.stringify([p.kind, p.W, p.L, p.H, p.D, p.n, p.cover, p.rooms, p.prot, p.use, p.fy ?? 0, p.toe || 0, p.ball || 0, p.path]) + G.key + g0, hit = memo.get(key); if (hit) return hit;
  const r = p.kind === 'pipe' || p.kind === 'tank' ? tube(p, G, g0) : p.kind === 'ramp' ? ramp(p, G, g0) : p.kind === 'tun' ? tun(p, G, g0) : box(p, G, g0); if (memo.size > 200) memo.clear(); memo.set(key, r); return r;
}
const C = (n, val, lim, unit, note, fix, o = {}) => ({ n, val, lim, unit, note, fix, u: lim ? val / lim : 0, ...o });
function box(p, G, g0) {
  const S = G.S, [r0, w0, b0] = MINT[p.prot] || MINT.none, bl = p.prot === 'blast' ? 100 : 0, n = Math.max(1, p.n || 1), H = p.H, W = p.W, L = p.L, sp = spans(p), sh = sp.span / 1000, ka = 1 - Math.sin(S.phi * Math.PI / 180), cov0 = p.cover;
  // перекрытие: грунт (мокрый, если вода выше), нагрузка сверху, собственный вес; отдельно ударная волна
  const soilW = c => { const dry = Math.min(c, G.hw) / 1000, wet = Math.max(0, c - G.hw) / 1000; return dry * S.g + wet * S.gs; }; let cover = cov0;
  const roofF = t => { const g = soilW(cover) + t / 1000 * RC + .5, q1 = 1.35 * g + 1.5 * G.q, q2 = bl ? g + bl : 0, q = Math.max(q1, q2), ln = sh + .15; return { M: q * ln * ln / (sp.cols ? 9 : 10), V: q * ln / 2, n: q, q }; };
  let roof = strip(roofF, sp.span, r0, { blast: bl });
  // пол не выше того, с которого входят
  let fy0 = g0 - cover - roof.t - H; if (p.fy != null && p.fy < fy0) { cover = g0 - roof.t - H - p.fy; roof = strip(roofF, sp.span, r0, { blast: bl }); cover = g0 - roof.t - H - p.fy; fy0 = p.fy; } fy0 = Math.round(fy0);
  const tm = Math.max(200, up(sp.span / 28, 20)), fl = Array.from({ length: n }, (_, i) => fy0 - i * (H + tm)), bot0 = fl[n - 1], dep = y => (g0 - y) / 1000;
  // стена: покой грунта, вода, нагрузка сверху, волна или сейсмика
  const press = z => { const zw = G.hw / 1000, zd = Math.min(z, zw), zu = Math.max(0, z - zw); return { e: ka * (S.g * zd + (S.gs - GW) * zu + G.q), w: GW * zu }; }, z1 = dep(bot0 + H), z2 = dep(bot0) + .15, a = press(z1), b = press(z2), Hs = (H + 200) / 1000, hT = dep(bot0), seis = G.A * 1.2 * S.g * hT, zS = G.hw / 1000 < z2, blw = bl * (zS ? 1 : .5);
  const wallF = () => { const q1 = [1.35 * a.e + 1.2 * a.w, 1.35 * b.e + 1.2 * b.w], ex = Math.max(seis, blw), q2 = [a.e + a.w + ex, b.e + b.w + ex], q = q1[0] + q1[1] > q2[0] + q2[1] ? q1 : q2, M = Math.min(...q) * Hs * Hs / 8 + Math.abs(q[1] - q[0]) * Hs * Hs / 15.6; return { M, V: Math.min(...q) * Hs / 2 + Math.abs(q[1] - q[0]) * Hs / 3, n: q[1], q: q[1] }; };
  const wall = strip(wallF, H, w0, { blast: bl }), tw = wall.t, Ao = (W + 2 * tw) * (L + 2 * tw) / 1e6, Ai = W * L / 1e6, per = 2 * (W + L + 4 * tw) / 1000, part = partLen(p) * .16 * H / 1e6;
  // вес и подошва
  const weight = (tb, toe) => { const At = (W + 2 * tw + 2 * toe) * (L + 2 * tw + 2 * toe) / 1e6, hw = (n * H + (n - 1) * tm) / 1000, conc = Ao * roof.t / 1000 + per * tw / 1000 * hw + Ai * tm / 1000 * (n - 1) + part * n + At * tb / 1000; return { At, conc, Gc: conc * RC }; };
  const baseF = t => { const g = weight(t, 0), N = g.Gc + Ao * (soilW(cover) + G.q) + Ai * n * 2.5, up1 = 1.35 * (N - Ao * t / 1000 * RC) / Ao, w = Math.max(0, dep(bot0) * 1000 + t - G.hw) / 1000 * GW, up2 = 1.2 * w - .9 * t / 1000 * RC, q = Math.max(up1, up2, bl ? N / Ao + bl * .5 : 0); return { M: q * (sh + .15) ** 2 / 10, V: q * sh / 2, n: q, q }; };
  let base = strip(baseF, sp.span, b0, { blast: bl });
  // всплытие: выпуск плиты с грунтом на нём, потом пригруз, потом анкеры
  const float = (tb, toe) => { const g = weight(tb, toe), bot = bot0 - tb, hs = Math.max(0, (g0 - bot) - G.hw) / 1000, V = (g.At * tb / 1000 + Ao * ((bot0 + H * n + tm * (n - 1) - bot0 + roof.t) / 1000)), Vs = hs <= 0 ? 0 : Math.min(V, Ao * hs), soilIn = c => { const d = Math.min(c, G.hw) / 1000, w = Math.max(0, c - G.hw) / 1000; return d * S.g + w * (S.gs - GW); }, D = g0 - bot0, Gs = Ao * soilIn(cover) + (g.At - Ao) * soilIn(D); return { U: Vs * GW, Gs: .9 * (g.Gc + Gs), G0: g.Gc, hs }; };
  let toe = p.toe || 0, ball = p.ball || 0, anch = 0, F = float(base.t + ball, toe); while (F.U > F.Gs && toe < 900) { toe += 300; F = float(base.t + ball, toe); } while (F.U > F.Gs && ball < 600) { ball += 100; F = float(base.t + ball, toe); } if (F.U > F.Gs) anch = Math.ceil((F.U - F.Gs) / 250);
  const tb = base.t + ball, w = weight(tb, toe), bot = bot0 - tb, D = (g0 - bot) / 1000, N = w.Gc + Ao * (soilW(cover) + G.q) + Ai * n * 2.5, pr = N / w.At;
  const steel = (roof.b.a * 2.6 * roof.t / roof.t * Ao + base.b.a * 2.6 * w.At + wall.b.a * 2.5 * per * (n * H / 1000) + tm / 1000 * 1000 * .0045 * 2 * Ai * (n - 1) * 1000) * 7850 / 1e6 * 1.35; // нахлёсты, стержни-фиксаторы, углы
  const ch = [
    C('Перекрытие', roof.u * 100, 100, '%', `${roof.t} мм, Ø${roof.b.d} через ${roof.b.s} мм, пролёт ${m1(sp.span)} м, ${roofF(roof.t).q.toFixed(0)} кПа`, 'уменьшите слой грунта или пролёт', { k: 'roof' }),
    C('Наружные стены', wall.u * 100, 100, '%', `${tw} мм, Ø${wall.b.d} через ${wall.b.s} мм, у пола ${wallF().q.toFixed(0)} кПа${seis > blw && seis > 0 ? ', учтена сейсмика' : ''}`, 'уменьшите глубину или высоту', { k: 'wall' }),
    C('Нижняя плита', base.u * 100, 100, '%', `${tb} мм, Ø${base.b.d} через ${base.b.s} мм${ball ? `, из них ${ball} мм пригруз` : ''}`, 'добавьте внутренние стены', { k: 'base' }),
    C('Всплытие', F.U, F.Gs + anch * 250, 'кН', F.U ? `вода поднимает ${F.U.toFixed(0)} кН, держит ${F.Gs.toFixed(0)} кН${toe ? `, выпуск плиты ${toe} мм` : ''}${anch ? `, анкеров ${anch}` : ''}` : 'плита выше расчётной воды', 'добавьте грунт сверху', { k: 'float' }),
    C('Давление на грунт', pr, S.R + S.g * D * .5, 'кПа', `${S.n.toLowerCase()}, подошва на ${D.toFixed(1)} м`, 'расширьте плиту', { k: 'soil' }),
  ];
  return { kind: 'box', fl, H, tr: roof.t, tw, tm, tb, toe, ball, anch, cover, sp, g0, bot, top: g0 - cover, D, Ao, Ai, per, conc: w.conc, steel, roof, wall, base, F, pr, checks: ch, pit: pit(G, W + 2 * tw + 2 * toe, L + 2 * tw + 2 * toe, D), shield: shield(roof.t, cover), press: [a, b], seis, bl };
}
export const partLen = p => { let s = 0; const R = p.rooms || []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.f !== b.f) continue; if (Math.abs(a.x + a.w - b.x) < 2 || Math.abs(b.x + b.w - a.x) < 2) s += Math.max(0, Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z)); if (Math.abs(a.z + a.d - b.z) < 2 || Math.abs(b.z + b.d - a.z) < 2) s += Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)); } return s / Math.max(1, p.n || 1); };
// Труба и резервуар: кольцо под землёй
function tube(p, G, g0) {
  const S = G.S, tank = p.kind === 'tank', steelT = !tank || p.m === 'corr', Ro = p.D / 2, cover = p.cover, yc = g0 - cover - Ro, bot = yc - Ro, D = (g0 - bot) / 1000, soil = cover / 1000 * S.g, bl = p.prot === 'blast' ? 100 : 0, q = 1.35 * soil + Math.max(1.5 * G.q, bl), N = q * Ro / 1000, t = tank ? p.m === 'utank' ? up(p.D * .012, 1) : 6 : Math.max(5, Math.ceil(N * 1.6 / 235 * 10) / 10 + 2), A = Math.PI * Ro * Ro / 1e6, len = p.W / 1000, hs = cl(((g0 - bot) - G.hw) / p.D, 0, 1), U = A * len * hs * GW, over = Math.min(G.hw, cover) / 1000 * S.g + Math.max(0, cover - G.hw) / 1000 * (S.gs - GW), own = tank ? len * p.D / 1000 * 3.1 * t / 1000 * (p.m === 'utank' ? 9.5 : 78) : Math.PI * p.D / 1000 * len * t / 1000 * 78 * 1.25 + len * 6, Gs0 = .9 * (own + over * p.D / 1000 * len), slab = U > Gs0 ? up((U - Gs0) / (.9 * (RC - (hs > 0 ? GW : 0)) * (p.D / 1000 + .6) * len) * 1000, 50) : 0, Gs = Gs0 + .9 * slab / 1000 * (RC - (hs > 0 ? GW : 0)) * (p.D / 1000 + .6) * len;
  const Ncap = t * 235 / 1.1 / 1.5, fy = tank ? bot : Math.round(yc - Ro * .68), ch = [C(tank ? 'Стенка' : 'Стальное кольцо', N, tank && p.m === 'utank' ? 400 : Ncap, 'кН/м', `${tank && p.m === 'utank' ? 'заводская ёмкость с рёбрами, толщину подтверждает завод' : `сталь ${t} мм, сжатие от грунта ${q.toFixed(0)} кПа`}`, 'уменьшите слой грунта', { k: 'wall' }), C('Всплытие', U, Math.max(Gs, .001), 'кН', U ? `пустая, вода поднимает ${U.toFixed(0)} кН${slab ? `, под ней плита ${slab} мм с лентами` : ''}` : 'выше расчётной воды', 'заглубите или добавьте плиту', { k: 'float' })];
  return { kind: p.kind, fl: [fy], H: tank ? p.D : Math.round(yc + Ro - fy - 260), yc, Ro, t, slab, cover, g0, bot: bot - slab, top: g0 - cover, D: D + slab / 1000, Ao: p.D * p.W / 1e6, Ai: tank ? 0 : p.W * p.L / 1e6, per: 2 * (p.W + p.D) / 1000, conc: slab / 1000 * (p.D / 1000 + .6) * len, steel: slab ? slab / 1000 * (p.D / 1000 + .6) * len * 80 : 0, checks: ch, F: { U, Gs }, pit: pit(G, p.W, p.D + 600, D + slab / 1000), shield: tank ? null : shield(0, cover), vol: tank ? A * len * .95 : 0 };
}
// Тоннель по ломаной: считается как длинный короб на самой глубокой отметке. path: [[x, z, y пола], …]
export const tunLen = p => p.path.reduce((s, q, i, a) => i ? s + Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) : 0, 0);
function tun(p, G, g0) { const y = Math.min(...p.path.map(q => q[2])), L = Math.round(tunLen(p)), cov = k => Math.max(100, g0 - y - p.H - k), mk = k => box({ ...p, W: L, L: p.w, n: 1, cover: cov(k), rooms: [{ f: -1, u: 'hall', x: 0, z: 0, w: L, d: p.w }], fy: undefined }, G, g0); let D = mk(250); D = mk(D.tr); return { ...D, kind: 'tun', fl: [y], len: L }; }
function ramp(p, G, g0) { const rise = (p.ge ?? g0) - p.fy, s = rise / Math.max(1000, p.L - 1500), D = (g0 - p.fy) / 1000 + .3, ka = 1 - Math.sin(G.S.phi * Math.PI / 180), h = Math.max(.3, D), M = 1.35 * ka * (G.S.g * h ** 3 / 6 + G.q * h * h / 2), t = up(Math.max(250, Math.sqrt(M * 1e6 / (1000 * .12 * FCK)) + 62), 50), d = t - 62, b = bars(Math.max(M * 1e6 / (.9 * d * FYD), .0015 * 1000 * d)); return { kind: 'ramp', fl: [p.fy], H: 0, slope: s, t, b, g0, bot: p.fy - 250, top: g0, cover: 0, D, Ao: p.W * p.L / 1e6, Ai: 0, per: 2 * (p.W + p.L) / 1000, conc: p.W * p.L / 1e6 * .22 + 2 * p.L / 1000 * t / 1000 * (h / 2 + .5), steel: (p.W * p.L / 1e6 * .22 + 2 * p.L / 1000 * t / 1000 * (h / 2 + .5)) * 95, checks: [C('Уклон пандуса', s * 100, 18, '%', `подъём ${m1(rise)} м на ${m1(p.L)} м, по краям плавные участки`, 'удлините пандус', { k: 'ramp' }), C('Подпорные стены', d ? M * 1e6 / (1000 * d * d * FCK * .12) * 100 : 0, 100, '%', `${t} мм, Ø${b.d} через ${b.s} мм у пола`, 'сделайте въезд короче', { k: 'wall' })], pit: pit(G, p.L, p.W + 800, D), F: { U: 0, Gs: 1 } }; }
const m1 = v => (v / 1000).toFixed(1).replace('.', ',');
// Котлован: откосы или ограждение, объём, приток воды и насосы
function pit(G, A, B, D) { const a = A / 1000 + 1.6, b = B / 1000 + 1.6, s = Math.max(0, D - G.gw / 1000 + .5), m = { rock: .2, clay: .6, loam: .75, weak: 1.5 }[G.soil] ?? 1, wall = s > .5 || D > 5, V = wall ? a * b * D : D / 3 * (a * b + (a + 2 * m * D) * (b + 2 * m * D) + Math.sqrt(a * b * (a + 2 * m * D) * (b + 2 * m * D))), r0 = Math.sqrt(a * b / Math.PI), R = Math.max(20, 3000 * s * Math.sqrt(G.S.k)), T = s + 8, Q = s > 0 ? Math.PI * G.S.k * (2 * T - s) * s / Math.log((R + r0) / r0) * 3600 : 0; return { V, wall, s, Q, slope: m, per: 2 * (a + b), D }; }
// Ослабление гамма-излучения осадков: бетон вдвое каждые 6,1 см, грунт каждые 9,1 см. Оценка сверху, без проёмов
function shield(t, c) { const n = t / 61 + c / 91; return { n, pf: Math.pow(2, Math.min(n, 20)) }; }

// ---------- жизнь внутри ----------
const AHU = [40, 75, 150, 300, 600];
export function life(p, G, D) {
  const N = Math.max(0, p.people || 0), days = p.days || 0, R = p.rooms || [], A = R.reduce((s, r) => s + r.w * r.d / 1e6, 0) || (D.Ai || 0), V = A * D.H / 1000, own = p.prot !== 'none' && N > 0, cars = R.filter(r => r.u === 'garage').length * 1; 
  const need = own ? N * 6 : 0, ahu = own ? AHU.find(a => a >= need) || Math.ceil(need / 300) * 300 : 0, gar = cars ? Math.round(R.filter(r => r.u === 'garage').reduce((s, r) => s + r.w * r.d / 1e6, 0) * D.H / 1000 * 6) : 0, fresh = own ? need : Math.round(V * .7) + gar, still = own ? V * .85 * (.02 - .0005) / (.02 * N) : 0;
  const water = own ? { drink: N * 2 * days, tech: N * 4 * days } : null, tot = water ? water.drink + water.tech : 0, tanks = tot ? Math.ceil(tot * 1.1 / 1000) : 0, waste = own ? N * 6 * days : 0, food = own ? N * 2100 * days : 0;
  const w = own ? { 'Вентиляция и фильтры': ahu * .9 * 24, 'Свет': A * 2.5 * 10, 'Насос и очистка воды': 25 * 24, 'Холодильник': 900, 'Связь и датчики': 20 * 24, 'Осушение воздуха': N * 1.3 * 24 * .35 * 1000 / 24 } : {}, day = Object.values(w).reduce((s, v) => s + v, 0) / 1000, batt = own ? up(day * 2 / .9, 2.5) : 0, fuel = own ? Math.ceil(day * days * .4) : 0;
  const Q = N * 100 + day * 1000 / 24 * .7, sur = 2 * (D.Ao || A) + (D.per || 0) * D.H / 1000, T = own ? G.Tg + Q / (sur * 1.1) : 0, dry = own ? N * 1.3 : 0;
  const perA = N ? A / N : 0, perV = N ? V / N : 0;
  return { N, days, A, V, own, ahu, need, filt: N * 3, fresh, gar, cars, still, water, tot, tanks, waste, food, w, day, batt, fuel, T, dry, perA, perV, ok: !own || perA >= 1 && perV >= 2.5 };
}
// Что нужно подтвердить до стройки
export function needs(p, G, D, L) {
  const o = [['Геология участка', `Скважины не мельче ${Math.ceil((D.D || 3) + 5)} м и уровень воды в сезон дождей. Сейчас принято: ${G.S.n.toLowerCase()}, вода на ${m1(G.gw)} м.`], ['Инженер-конструктор', 'Узлы, швы, проёмы, продавливание у колонн, сейсмика и выпуск рабочих чертежей.']];
  if (D.pit?.s > 0) o.push(['Водопонижение и ограждение', `Котлован ниже воды на ${D.pit.s.toFixed(1)} м, приток около ${D.pit.Q.toFixed(0)} м³/ч. Нужен проект ограждения.`]);
  if (L.own) o.push(['Вентиляция и фильтры', 'Фильтры, клапаны и защитные двери только с паспортом завода. Герметичность проверяют испытанием на подпор.'], ['Газ и генератор', 'Генератор, двери между ним и людьми, датчики CO и CO₂ проверяет специалист. Без выхлопа наружу запускать нельзя.']);
  if (L.cars) o.push(['Пожарный инженер', 'Дымоудаление, датчики CO, противопожарная дверь в дом, ограничение для газовых машин.']);
  o.push(['Разрешение на строительство', 'Подземную часть согласуют вместе с домом. Класс сооружения и экспертизу уточните у архитектора в Грузии.']); return o;
}
