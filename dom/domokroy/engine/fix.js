// Автоисправление: меняет параметры по одному шагу, пока предварительная проверка не пройдёт, и говорит, что именно поменял.
import { build } from './build.js';
import { checks } from './checks.js';
import { WALLS, FAMS } from './catalog.js';
const next = (l, v, dir = 1) => { const s = [...l].sort((a, b) => dir * (a - b)); return s.find(x => dir * (x - v) > 1e-6); };
const STEP = {
  raf(p) { if ('poles' in p) { if ((p.raf || 95) < 145) { p.raf = 145; return 'жерди крыши 45×145'; } if (p.poles < 72) { p.poles += 8; return `жердей ${p.poles}`; } return; } const s = next([600, 500, 450, 400], p.step, -1); if (p.step > 600) { p.step = 600; return 'шаг стропил 600 мм'; } if ((p.raf || 195) < 245 && p.step <= 450) { p.raf = 245; return 'стропила 45×245 вместо 45×195'; } if (s) { p.step = s; return `шаг стропил и стоек ${s} мм`; } if ((p.raf || 195) < 245) { p.raf = 245; return 'стропила 45×245'; } if (p.step > 300) { p.step = 300; return 'шаг стропил 300 мм'; } },
  head(p) { const f = m => m; void f; if (p.H < 3600) { p.H += 100; return `высота этажа ${p.H} мм`; } },
  D(p) { const o = WALLS[p.wall]?.opts, d = o && next(o, p.D); if (d) { p.D = d; return `толщина стены ${d} мм`; } if (p.step > 400) { p.step = 400; return 'шаг стоек 400 мм'; } },
  sec(p) { const s = p.sec || [45, 145]; if (p.bare && !p.boards) return; if (s[1] < 195) { p.sec = [45, 195]; return 'рёбра 45×195'; } if ((p.freq || 9) < 4) { p.freq++; return `частота купола ${p.freq}V`; } },
  shear(p) { if (WALLS[p.wall]?.fam !== 'wood' && WALLS[p.wall]?.fam !== 'tent' && WALLS[p.wall]?.fam !== 'panel' && WALLS[p.wall]?.fam !== 'light' && (p.steel || 0) >= 3) return; if ((p.steel || 0) < 4) { p.steel = (p.steel || 0) + 1; return `стальные рамы в торцах: ${p.steel}`; } },
  base(p) { if (p.found === 'strip' && (p.fw || 400) < 800) { p.fw = (p.fw || 400) + 100; return `ширина ленты ${p.fw} мм`; } },
  joist(p) { if ((p.jst || 400) > 300) { p.jst = 300; return 'балки через 300 мм'; } if ((p.jh || 195) < 245) { p.jh = 245; return 'балки 45×245'; } },
  pile(p) { const s = next([2200, 1800, 1500, 1200], p.pst || 2200, -1); if (s) { p.pst = s; return `сваи через ${s} мм`; } },
};
export function autofix(project) {
  const P = structuredClone(project), log = new Map(), dead = new Set(); let left = [];
  for (let i = 0; i < 40; i++) {
    const b = build(P), bad = checks(P, b).list.filter(q => q.u > 1); left = bad; const q = bad.find(q => STEP[q.key] && !dead.has(q.mi + q.key)); if (!q) break;
    const m = P.mods[q.mi], before = JSON.stringify(m.p), t = STEP[q.key](m.p); if (!t || JSON.stringify(m.p) === before) { dead.add(q.mi + q.key); continue; } log.set(q.mi + q.key + t.replace(/\d+/g, ''), (P.mods.length > 1 ? (m.name || FAMS[m.fam].n) + ': ' : '') + t);
  }
  return { project: P, done: [...log.values()], left: left.map(q => q.name) };
}
// Что изменилось между двумя сборками: по видам деталей
export function diff(a, b, name) {
  const M = new Map(), put = (l, k) => { for (const g of l) { const n = g.kind === 'item' && !g.ex.main ? g.name.replace(/\s\d[\d×.,]*( мм)?$/, '') : g.name, q = M.get(n) || { n, a: 0, b: 0, sa: new Map(), sb: new Map() }; q[k] += g.n; q['s' + k].set(g.sig, g.n); M.set(n, q); } };
  put(a, 'a'); put(b, 'b'); const out = []; void name;
  for (const q of M.values()) { let re = 0; for (const [s, n] of q.sb) re += Math.max(0, n - (q.sa.get(s) || 0)); const d = q.b - q.a; if (!d && !re) continue; out.push({ n: q.n, d, re: d > 0 ? Math.max(0, re - d) : re, b: q.b }); }
  return out.sort((x, y) => Math.abs(y.d) + y.re * .5 - Math.abs(x.d) - x.re * .5);
}
