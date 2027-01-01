// Здания проекта. Здание = один или несколько модулей P.mods с общей меткой m.bld.
// Описание здания: P.blds[id] = { n, kind, out }. Договор: /mnt/project-files/update-2027/zdaniya.md
import { FAMS, newId, isSite } from './catalog.js';
import { poly, push, turn, cap } from './rayon.js';
import { toW, toL } from './links.js';

export const BKIND = { house: 'Дом', bath: 'Баня', guest: 'Гостевой дом', util: 'Хозпостройка', sport: 'Спорт', work: 'Мастерская', rest: 'Отдых', under: 'Под землёй' };
const USE = { bath: 'bath', work: 'work', shop: 'work' }, BODY = new Set(['gazebo', 'canopy', 'court', 'hall', 'under']);
const body = m => m.fam !== 'link' && (!isSite(m) || BODY.has(m.fam));
const D2R = Math.PI / 180, mid = L => cap(L).c, r10 = v => Math.round(v / 10) * 10, tidy = L => L.forEach(m => { m.x = r10(m.x); m.z = r10(m.z); m.rot = Math.round((m.rot || 0) + 360) % 360; });

// Какому зданию принадлежит каждый модуль. Старые проекты без меток: каждый дом сам по себе, дома виллы вместе
export function bldIds(P) {
  const ms = P.mods, by = new Map(ms.map(m => [m.id, m])), villa = P.preset === 'villa', L = villa ? ms.filter(m => m.fam === 'link') : [], own = m => { if (m.bld) return m.bld; if (m.on && by.has(m.on)) return m.id; if (villa && L.some(l => l.p.a === m.id || l.p.b === m.id) || villa && ['Бассейн', 'Ледяная купель'].includes(m.name)) return 'villa'; return body(m) ? m.id : null; };
  const ids = ms.map(m => m.fam === 'link' ? null : own(m));
  ms.forEach((m, i) => { if (m.fam !== 'link') return; if (m.bld) { ids[i] = m.bld; return; } const a = ids[ms.indexOf(by.get(m.p.a))], b = ids[ms.indexOf(by.get(m.p.b))]; if (a && a === b) ids[i] = a; });
  return ids;
}
// Список зданий: [{ id, n, kind, out, mods: [номера в P.mods], main, x, z, rot, w, l }]. Первым идёт главное
export function buildings(P) {
  const ids = bldIds(P), G = new Map(); ids.forEach((id, i) => id && (G.get(id) || G.set(id, []).get(id)).push(i));
  const size = L => L.reduce((s, m) => s + (isSite(m) || m.fam === 'link' ? 0 : (m.p.W || 2 * (m.p.R || 2500)) * (m.p.L || 2 * (m.p.R || 2500)) * (m.p.floors || 1)), 0);
  const out = [...G].map(([id, I]) => { I.sort((a, b) => lead(P.mods[b]) - lead(P.mods[a])); const L = I.map(i => P.mods[i]), m = L[0], d = P.blds?.[id] || {}, up = L.filter(q => q.fam !== 'link' && q.fam !== 'under'), W = up.length ? up : L.filter(q => q.fam !== 'link'), c = mid(W), Q = W.flatMap(q => poly(q)).map(q => toL({ x: c[0], z: c[1], rot: m.rot }, q)), e = k => { const v = Q.map(q => q[k]); return Math.round(Math.max(...v) - Math.min(...v)); };
    return { id, n: d.n || (id === 'villa' ? 'Вилла' : m.name) || FAMS[m.fam].n, kind: d.kind || m.kind || (m.fam === 'court' || m.fam === 'hall' ? 'sport' : isSite(m) ? 'rest' : USE[m.use] || 'house'), out: d.out || m.out || null, mods: I, x: Math.round(c[0]), z: Math.round(c[1]), rot: m.rot || 0, w: e(0), l: e(1), s: size(L) }; });
  const H = out.filter(b => b.kind === 'house' || b.kind === 'guest'), main = out.find(b => b.id === P.main) || (H.length ? H : out).reduce((a, b) => !a || b.s > a.s ? b : a, null); if (main) { main.main = true; const m = P.mods[main.mods[0]]; if (!m.name && !P.blds?.[main.id] && main.id !== 'villa' && P.name) main.n = P.name; }
  return out.sort((a, b) => !!b.main - !!a.main);
}
const lead = m => m.fam === 'link' ? -1 : isSite(m) ? 0 : (m.p.W || 2 * (m.p.R || 2500)) * (m.p.L || 2 * (m.p.R || 2500)) * (m.p.floors || 1);
export const findB = (P, id) => { const L = buildings(P); return L.find(b => b.id === id) || L.find(b => b.mods.some(i => P.mods[i].id === id)) || null; };
// Закрепить метку на модулях: нужно перед правкой старого проекта
export function tag(P, b) { const d = (P.blds ||= {})[b.id] ||= { n: b.n, kind: b.kind, ...(b.out ? { out: b.out } : {}) }; for (const i of b.mods) P.mods[i].bld = b.id; return d; }
const sunk = m => m.fam === 'under' && m.p.of && m.p.kind !== 'ramp'; // короб у дома не мешает тому, что стоит сверху
const LOOSE = ['path', 'link', 'zone', 'fence', 'pier', 'bridge', 'grove'];
const clash = (L, rest, g) => { const A = L.filter(m => m.fam !== 'link' && !m.on).map(m => poly(m, g)), B = rest.filter(m => !LOOSE.includes(m.fam) && !m.on && (!sunk(m) || L.some(q => q.fam === 'under'))).map(m => poly(m)); return A.some(a => B.some(b => push(a, b))); };
const shift = (L, dx, dz) => L.forEach(m => { m.x += dx; m.z += dz; });
// Ближайшее свободное место для группы модулей
export function spotB(ms, L, at, g = 2500) {
  const rest = ms.filter(m => !L.includes(m)), c = mid(L.filter(m => m.fam !== 'link')); shift(L, at[0] - c[0], at[1] - c[1]); let px = 0, pz = 0;
  for (let i = 0; i < 4000; i++) { const a = i * 2.399963, r = 700 * Math.sqrt(i) * (1 + i / 2000), x = Math.cos(a) * r, z = Math.sin(a) * r; shift(L, x - px, z - pz); px = x; pz = z; if (!clash(L, rest, g)) break; } tidy(L);
}
const aside = P => { const b = buildings(P).find(q => q.main); if (!b) return [0, 0]; const m = P.mods[b.mods[0]]; return toW({ x: b.x, z: b.z, rot: m.rot }, [b.w / 2 + 6000, 0]); };
// Добавить здание: { n, kind, out, mods } с координатами от центра здания. at: желаемое место [x, z], иначе рядом с главным
export function addB(P, { n, kind = 'house', out, mods }, { at, rot = 0, id = 'b' + newId() } = {}) {
  const L = renew(mods); if (rot) turn(L.filter(m => m.fam !== 'link'), rot * D2R, [0, 0], [0, 0]); for (const m of L) m.bld = id; spotB(P.mods, L, at || aside(P)); P.mods.push(...L); (P.blds ||= {})[id] = { n: String(n || BKIND[kind] || 'Здание').slice(0, 60), kind, ...(out ? { out } : {}) }; return id;
}
// Копия модулей с новыми id и исправленными ссылками между ними
function renew(mods) { const M = new Map(), L = structuredClone(mods); for (const m of L) { const o = m.id; m.id = newId(); if (o) M.set(o, m.id); delete m.auto; } for (const m of L) { for (const k of ['a', 'b', 'from', 'to', 'of']) if (M.has(m.p?.[k])) m.p[k] = M.get(m.p[k]); if (m.on) { if (M.has(m.on)) m.on = M.get(m.on); else delete m.on; } } return L; }
// Перенести и повернуть здание целиком. to: { x, z, rot } центр и угол главного модуля; free: 1 искать свободное место рядом
export function moveB(P, id, to = {}, { free = 0 } = {}) { const b = findB(P, id); if (!b) return null; const L = b.mods.map(i => P.mods[i]).filter(m => m.fam !== 'link' && !m.on), c = [b.x, b.z]; if (!L.length) return null; turn(L, ((to.rot ?? b.rot) - b.rot) * D2R, c, [to.x ?? c[0], to.z ?? c[1]]); if (free && clash(L, P.mods.filter(m => !b.mods.includes(P.mods.indexOf(m))), 600)) spotB(P.mods, L, [to.x ?? c[0], to.z ?? c[1]]); else tidy(L); return findB(P, b.id); }
export function copyB(P, id) { const b = findB(P, id); if (!b) return null; tag(P, b); const d = P.blds[b.id], base = d.n.replace(/ \d+$/, ''), N = new Set(buildings(P).map(q => q.n)); let k = 2; while (N.has(`${base} ${k}`)) k++; return addB(P, { ...d, n: `${base} ${k}`, mods: b.mods.map(i => P.mods[i]) }, { at: [b.x + b.w + 3000, b.z] }); }
// Удалить здание вместе с переходами и дорожками к нему. Последнее не удаляется
export function dropB(P, id) { const L = buildings(P), b = L.find(q => q.id === (findB(P, id)?.id)); if (!b || L.length < 2) return false; const gone = new Set(b.mods.map(i => P.mods[i].id)); P.mods = P.mods.filter(m => !gone.has(m.id) && !['a', 'b', 'from', 'to'].some(k => gone.has(m.p?.[k]))); for (const m of P.mods) if (m.on && gone.has(m.on)) { delete m.on; if (m.p.found === 'none') m.p.found = 'piles'; } if (P.blds) delete P.blds[b.id]; if (P.main === b.id) delete P.main; return true; }
// Расставить здания: arc полукругом, ring кругом, row в ряд, grid улицей в два ряда. Фасадами к центру. ids: какие здания, по умолчанию все
export function arrangeB(P, shape = 'arc', { ids, at, span = 180, gap = 4000, dir = 0 } = {}) {
  const A = buildings(P), S = (ids?.length ? ids.map(i => findB(P, i)).filter(Boolean) : A).filter((b, i, l) => l.findIndex(q => q.id === b.id) === i); if (S.length < 2) return false; const set = S.map(b => b.mods.map(i => P.mods[i]).filter(m => m.fam !== 'link' && !m.on)).map((L, i) => ({ L, b: S[i], r: cap(L).r }));
  const mv = new Set(set.flatMap(q => q.L)), rest = P.mods.filter(m => !mv.has(m) && !LOOSE.includes(m.fam) && !m.on), c0 = at || [S.reduce((s, b) => s + b.x, 0) / S.length, S.reduce((s, b) => s + b.z, 0) / S.length], n = set.length, put = (q, x, z, face) => { const c = mid(q.L); turn(q.L, (face - (q.L[0].rot || 0)) * D2R, c, [x, z]); };
  const lay = c => { if (shape === 'row' || shape === 'grid') { const rows = shape === 'grid' ? 2 : 1, X = Array(rows).fill(0); set.forEach((q, i) => { const k = i % rows; q.X = X[k] + q.b.w / 2; X[k] += q.b.w + gap; q.k = k; }); const d = Math.max(...set.map(q => q.b.l)) / 2 + 4000; set.forEach(q => { const u = [q.X - (X[q.k] - gap) / 2, rows === 1 ? 0 : q.k ? d : -d], v = toW({ x: c[0], z: c[1], rot: dir }, u); put(q, v[0], v[1], dir + (q.k ? 180 : 0)); }); return; }
    const full = shape === 'ring', a = full ? 360 : span, w = (q, R) => 2 * Math.asin(Math.min(.999, (q.r + gap / 2) / (R + q.r))) / D2R, sum = R => set.reduce((s, q) => s + w(q, R), 0) - (full ? 0 : (w(set[0], R) + w(set[n - 1], R)) / 2); let R = 7000; while (sum(R) > a && R < 90000) R += 500; const pad = (a - sum(R)) / (full ? n : Math.max(1, n - 1)); let t = dir + 180 - (full ? 0 : a / 2); set.forEach((q, i) => { if (i) t += w(set[i - 1], R) / 2 + pad + w(q, R) / 2; const k = t * D2R, D = R + q.r; put(q, c[0] + Math.sin(k) * D, c[1] + Math.cos(k) * D, t + 180); }); };
  for (let i = 0; i < 60; i++) { const a = i * 2.399963, d = 2500 * Math.sqrt(i); lay([c0[0] + Math.cos(a) * d, c0[1] + Math.sin(a) * d]); if (!clash([...mv], rest, 600)) break; } tidy([...mv]); return true;
}
// Поставить шаблон дома рядом, не трогая остальное. ms: модули шаблона (newProject(id).mods)
export const besideB = (P, ms, n, o) => { const k = structuredClone(ms).filter(m => m.fam !== 'path' && m.fam !== 'grove' && m.fam !== 'fence'), c = mid(k.filter(m => m.fam !== 'link')); shift(k, -c[0], -c[1]); return addB(P, { n, kind: k.some(m => m.use === 'bath') ? 'bath' : 'house', mods: k }, o); };
export const partsB = (B, b) => B.parts.filter(p => b.mods.includes(p.mod));
