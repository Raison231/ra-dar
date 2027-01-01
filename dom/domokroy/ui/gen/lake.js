// Озёра на экране: вода по форме берега, плавание, утки на поверхности, контур в руках. Форма и дно: engine/gen/lake.js
import * as T from '../../lib/three.module.min.js';
import { AREAS } from '../../engine/yard/catalog.js';
import { ring, geo, level, inner, dist, lakeAt, lakeTidy, fromArea, around } from '../../engine/gen/lake.js';
const r2 = v => Math.round(v * 100) / 100, FLOAT = new Set(['ducks']), uT = { value: 0 };
// Сдвинуть берег по нормали: плюс наружу
function shift(L, d) { const n = L.length, out = []; for (let i = 0; i < n; i++) { const a = L[(i + n - 1) % n], b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out.push([L[i][0] + (b[1] - a[1]) / l * d, L[i][1] - (b[0] - a[0]) / l * d]); } return out; }
const turn = L => { let s = 0; for (let i = 0, j = L.length - 1; i < L.length; j = i++) s += L[j][0] * L[i][1] - L[i][0] * L[j][1]; return s > 0 ? L : [...L].reverse(); };
function water(p) { const a = new T.Color(p.col?.water || 0x2f7f92), m = new T.MeshStandardMaterial({ color: a.lerp(new T.Color(0x2f7468), .35), roughness: .09, transparent: true, depthWrite: false, vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;uniform float uT;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec2 q=vL.xz;float f=smoothstep(240.,8.,length(vViewPosition));vec2 w=vec2(sin(q.x*1.1+q.y*.6+uT*1.1)+.6*sin(q.x*2.7-q.y*1.9+uT*1.7)+.35*sin(q.y*6.1+q.x*3.3-uT*2.3),cos(q.y*1.3-q.x*.5+uT*.9)+.6*cos(q.y*2.9+q.x*1.7-uT*1.5)+.35*cos(q.x*5.7-q.y*4.1+uT*2.1));normal=normalize(normal+(viewMatrix*vec4(w.x*.035*f,0.,w.y*.035*f,0.)).xyz);}'); }; m.customProgramCacheKey = () => 'mir-lake'; return m; }
function mesh(o, mat) {
  const L = turn(ring(o)), y = geo(o).y, A = shift(L, 1.6), cen = Math.min(o.w, o.l) * (o.s || 1), B = shift(L, -Math.min(1.5, cen * .1)), P = [], C = [], I = [], put = (q, k, a) => { P.push(q[0] - o.p[0], 0, q[1] - o.p[2]); C.push(k, k, k, a); return P.length / 3 - 1; }, n = L.length;
  const a = A.map(q => put(q, 1.5, .45)), b = B.map(q => put(dist(L, q[0], q[1]) > 0 ? q : L[0], 1, .86)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(a[i], b[i], a[j], a[j], b[i], b[j]); } for (const t of T.ShapeUtils.triangulateShape(B.map(q => new T.Vector2(q[0], q[1])), [])) I.push(b[t[0]], b[t[2]], b[t[1]]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); const m = new T.Mesh(g, mat); m.position.set(o.p[0], y, o.p[2]); m.renderOrder = 1; m.receiveShadow = false; m.name = 'lake'; return m;
}
const keyOf = o => JSON.stringify([o.p, o.r, o.s, o.w, o.l, o.c, o.a0]);
// Вид объекта для мира: вызывается и до открытия модулей, поэтому состояние лежит на самой сцене
export const view = {
  set(S, o) { const M = S.lakes ||= new Map(), was = M.get(o.id), k = keyOf(o); if (was?.k === k) { was.o = o; return; } if (was) this.cut(S, o); S.lakeM ||= water(S.land.p); const m = mesh(o, S.lakeM); S.scene.add(m); M.set(o.id, { o, k, m }); },
  cut(S, o) { const v = S.lakes?.get(o.id); if (!v) return; v.m.removeFromParent(); v.m.geometry.dispose(); S.lakes.delete(o.id); }
};
// Озеро под этой точкой: уровень воды или null
export const waterAt = (S, x, z) => { let y = null; for (const v of S.lakes?.values() || []) { const l = level(v.o, x, z); if (l != null && (y == null || l > y)) y = l; } return y; };
export function lakes(W) {
  const { sc, net, tools: C } = W, offs = [], swap = (o, k, f) => { const was = o[k], own = Object.hasOwn(o, k), n = f(was.bind(o)); o[k] = n; offs.push(() => { if (o[k] === n) { if (own) o[k] = was; else delete o[k]; } }); }, at = (x, z) => waterAt(sc, x, z), sd = () => 1 + Math.floor(Math.random() * 9e5);
  swap(sc, 'stand1', f => (x, z, y, o, own) => { const r = f(x, z, y, o, own); if (!r || r.swim || r.on || !sc.lakes?.size) return r; const l = at(x, z); if (l == null || r.y >= l - .03) return r; return l - r.y > 1.25 ? { y: l - .1, water: true, swim: 1 } : { ...r, water: true }; });
  const up = o => { if (o.k !== 'prop' || o.pin || !FLOAT.has(o.t) || !sc.lakes?.size) return o; const l = at(o.p[0], o.p[2]); return l == null || l < sc.land.h(o.p[0], o.p[2]) ? o : { ...o, pin: 1, p: [o.p[0], l, o.p[2]] }; };
  swap(sc.props, 'refresh', f => (L, v) => f(L.map(up), v)); swap(sc, 'yOf', f => o => { const q = up(o); return q === o ? f(o) : q.p[1]; });
  offs.push(W.on('tick', dt => { uT.value = (uT.value + (+dt || .016)) % 1000; }));
  // ---------- в руках: пруд из каталога показывает берег, с каждым разом новый ----------
  const fresh = o => { const q = { ...o, x: sd() }; delete q.id; return fromArea({ ...q, id: 'x' }); }, strip = q => { const { id, a0, pin, size, by, byName, at: t, ...o } = q; void [id, a0, pin, size, by, byName, t]; return o; };
  swap(C, 'ghost', f => o => {
    const t = C.t; if (o.k === 'area' && o.t === 'pondl' && AREAS.pondl && !t.move) { o = t.o = strip(fresh(o)); t.keep = 1; t.pond = 1; } if (o.k !== 'lake') return f(o);
    const q = lakeTidy({ ...o, id: 'x', p: [0, 0, 0], r: 0 }); if (!q) return null; const g = C.gh = new T.Group(), L = turn(ring(q)), mm = new T.MeshBasicMaterial({ color: 0x3fa3c0, transparent: true, opacity: .55, depthTest: false, side: T.DoubleSide }), s = new T.Mesh(new T.ShapeGeometry(new T.Shape(L.map(p => new T.Vector2(p[0], -p[1])))).rotateX(-Math.PI / 2), mm); s.position.y = .12; s.renderOrder = 8; const e = new T.LineLoop(new T.BufferGeometry().setFromPoints(L.map(p => new T.Vector3(p[0], .16, p[1]))), new T.LineBasicMaterial({ color: 0xffffff, depthTest: false })); e.renderOrder = 9; g.add(s, e); g.visible = false; C.g.add(g); return null;
  });
  swap(C, 'commit', f => () => { const t = C.t, q = C.at; if (t?.t === 'put' && t.o?.k === 'lake' && q?.p) { const o = lakeTidy({ ...t.o, id: 'x', p: q.p, r: C.r }), H = ring(o).map(p => sc.land.h(...p)).sort((a, b) => a - b); q.p = [q.p[0], r2(H[Math.floor(H.length * .3)] - .1), q.p[2]]; } const id = f(); if (id && C.t === t && t?.pond) { t.o = strip(fresh(t.o)); C.again(); } return id; });
  // ---------- словами ----------
  // Озеро под место. { x, z, R, form, island, seed } → номер или null, если воде не поместиться
  function make(o = {}) { if (!net.can('build')) return null; const can = net.canAt ? (x, z, r) => net.canAt(x, z, r) : null, hit = (x, z, r) => { if (can && !can(x, z, r)) return false; for (const b of busy) if (Math.hypot(b[0] - x, b[1] - z) < b[2]) return false; return true; }, R = Math.max(5, Math.min(150, o.R || 26)), busy = []; for (const q of sc.O.values()) if (q.k === 'house' && q.p && Math.hypot(q.p[0] - o.x, q.p[2] - o.z) < R + 40) busy.push([q.p[0], q.p[2], Math.hypot(q.size[0], q.size[2]) / 2 * (q.s || 1) + 3]); else if (q.k === 'line' && q.pts) for (let i = 1; i < q.pts.length; i++) { const [a, b] = [q.pts[i - 1], q.pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1; for (let j = 0; j <= n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, z = a[1] + (b[1] - a[1]) * j / n; if (Math.hypot(x - o.x, z - o.z) < R + 12) busy.push([x, z, (q.w || 3) / 2 + 3.5]); } } const L = lakeAt(sc.land, { x: o.x, z: o.z, R, seed: o.seed || sd(), form: o.form, island: o.island, can: hit }); if (!L) return null; let id = null; net.batch(() => { C.cell([o.x, 0, o.z]); id = net.put(L); }); W.emit('placed', id); return id; }
  W.lake = { make, at, around: id => { const o = sc.lakes?.get(id)?.o; return o ? around(o, 4) : []; } }; W.waterAt = (x, z) => { const l = at(x, z), w = sc.land.p.water ?? null; return l == null ? w : w == null ? l : Math.max(l, w); };
  return { off() { for (const f of offs.reverse()) f?.(); delete W.lake; delete W.waterAt; } };
}
void inner;
