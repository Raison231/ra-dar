// Инструмент «Молоточек»: занять землю под район квадратом, кругом, полукругом или по точкам, убрать лишнее, вернуть шаг
import { X } from '../../engine/world/ext.js';
import { SHAPES, outline, stamp, join, free, count, unpack } from '../../engine/world/district.js';
import { ZF } from '../../engine/net/zones.js';
const KS = Object.keys(SHAPES), SZ = [4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96], r2 = v => Math.round(v / 2) * 2, m2 = n => Math.round(n).toLocaleString('ru-RU') + ' м²', ij = id => id.split(',').map(Number);
const S = { k: 'krug', i: 7, r: 0, cut: 0, pts: [] }; try { Object.assign(S, JSON.parse(localStorage.getItem('mir.molot')) || {}, { pts: [], cut: 0 }); } catch { /* память закрыта */ } if (!SHAPES[S.k]) S.k = 'krug'; if (!SZ[S.i]) S.i = 7;
const save = () => { try { localStorage.setItem('mir.molot', JSON.stringify({ k: S.k, i: S.i, r: S.r })); } catch { /* память закрыта */ } };
export const PIC = 'ui/world/molot.webp', TOOL = { t: 'molot', n: 'Молоточек', tk: 'molot', pic: PIC };
// Z: { mine() → Map 'i,j' → клетки, mark(), copy(новые участки) } от zone.js
export function hammer(W, Z) {
  const { net, sc, tools: C } = W; let busy = 0, hist = [], at = null, key = '', info = '';
  const wipe = () => { for (const o of [...C.g.children]) { C.g.remove(o); o.geometry?.dispose?.(); } key = ''; };
  const foreign = () => new Map(net.zones().filter(z => !z.mine).map(z => [z.id.slice(2), z.ownName || 'другой игрок']));
  const shape = p => { const R = SZ[S.i]; let x = r2(p[0]), z = r2(p[2]); if (S.k === 'kvadrat' && R === 32 && !(S.r % 2)) { const a = Math.floor(x / 64) * 64 + 32, b = Math.floor(z / 64) * 64 + 32; if (Math.abs(a - x) < 14 && Math.abs(b - z) < 14) { x = a; z = b; } } return outline({ k: S.k, x, z, R, r: S.r * Math.PI / 8 }); };
  const closed = P => [...P, P[0]], name = () => { if (C.t?.t !== 'molot') return; C.t.n = (S.cut ? 'Убираю' : 'Район') + (info ? ': ' + info : ''); const b = W.el.querySelector('.mr-card>b'); if (b) b.textContent = C.t.n; };
  function show(P, open) { wipe(); if (!P.length) return; const F = foreign(), M = P.length > 2 ? stamp(P) : new Map(), all = count(M) * 4, who = free(M, F), ok = M.size || P.length < 3, c = S.cut ? 0xff8a5c : !ok || who.length ? 0xffc14d : 0xffffff; if (P.length > 1) C.g.add(C.ribbon(open ? P : closed(P), .45, c)); if (S.k === 'tochki') for (const q of S.pts) C.g.add(C.ribbon([[q[0] - .7, q[1]], [q[0] + .7, q[1]]], 1.4, 0xe2401f)); info = all ? m2(count(M) * 4) : ''; name(); }
  // Меняет участки по очереди; не вышло на середине: возвращает как было
  async function apply(L, back) {
    const cur = new Map(net.zones().filter(z => z.mine).map(z => [z.id.slice(2), net.objects.get(z.id)?.zf || ''])), done = [], fresh = []; let why = '';
    for (const q of L) { const [i, j] = ij(q.id), had = cur.has(q.id) ? cur.get(q.id) : null; if (q.zf !== null && !sc.cells.has('c:' + q.id)) net.put({ id: 'c:' + q.id, k: 'cell', p: [i * 64, 0, j * 64], r: 0 }); const r = q.zf === null ? await net.unclaim(i, j) : await net.claim(i, j, q.zf); if (r !== true) { why = typeof r === 'string' ? r : 'Не получилось, попробуйте ещё раз'; break; } done.push({ id: q.id, zf: had }); if (had === null && q.zf !== null) fresh.push(q.id); }
    if (why && !back) { await apply(done.reverse(), 1); return why; } if (fresh.length) await Z.copy(fresh); return why || done.reverse();
  }
  async function run(P) {
    if (busy) return; const M = stamp(P), who = free(M, S.cut ? new Map() : foreign()); if (!M.size) return W.toast(who.length ? `Здесь район игрока ${who[0]}. Возьмите место рядом` : 'Слишком маленькое место'); const L = join(Z.mine(), M, S.cut); if (!L.length) return W.toast(S.cut ? 'Здесь нет вашей земли' : 'Это уже ваш район');
    busy = 1; try { const r = await apply(L); if (typeof r === 'string') return W.toast(r); hist.push(r); if (hist.length > 20) hist.shift(); W.toast(S.cut ? 'Земля снова общая' : who.length ? `Готово. Квадраты 64 на 64 м, где уже есть район игрока ${who[0]}, пропущены` : 'Это теперь ваш район'); Z.mark(); } finally { busy = 0; } wipe(); W.emit('tool', C.t);
  }
  async function back() { if (S.pts.length) { S.pts.pop(); show(S.pts.slice(), 1); W.emit('tool', C.t); return; } if (busy) return W.toast('Секунду, ещё сохраняю'); const L = hist.pop(); if (!L) return; busy = 1; try { const r = await apply(L, 1); W.toast(typeof r === 'string' ? r : 'Вернул как было'); Z.mark(); } finally { busy = 0; } W.emit('tool', C.t); }
  const finish = () => { const P = S.pts; if (P.length < 3) return W.toast('Отметьте хотя бы три точки'); S.pts = []; return run(P); };
  X.tools.molot = {
    hover(h) { if (!h || busy) return; at = h.p; const k = [r2(h.p[0]), r2(h.p[2]), S.k, S.i, S.r, S.cut, S.pts.length].join(); if (k === key) return; if (S.k === 'tochki') { show([...S.pts, [r2(h.p[0]), r2(h.p[2])]], S.pts.length < 2); } else show(shape(h.p)); key = k; },
    use(h) { if (!h || busy) return null; if (S.k !== 'tochki') { run(shape(h.p)); return null; } const q = [r2(h.p[0]), r2(h.p[2])], f = S.pts[0]; if (f && S.pts.length > 2 && Math.hypot(f[0] - q[0], f[1] - q[1]) < (W.mode === 'god' ? 6 : 3)) { finish(); return null; } const l = S.pts.at(-1); if (l && l[0] === q[0] && l[1] === q[1]) return null; if (S.pts.length < 60) S.pts.push(q); show(S.pts.slice(), S.pts.length < 3); W.emit('tool', C.t); return null; },
    turn() { S.r = (S.r + 1) % 16; save(); key = ''; if (at) this.hover({ p: at }); }, pop() { if (!S.pts.length && !hist.length) return false; back(); return true; }, clear() { S.pts = []; wipe(); info = ''; at = null; },
    tip: () => S.k === 'tochki' ? S.pts.length > 2 ? 'Нажмите на первую точку, чтобы замкнуть' : 'Ставьте точки по краю района' : S.cut ? 'Нажмите там, где земля больше не нужна' : 'Нажмите на землю, и это место станет вашим районом',
    card: () => { const wide = innerWidth > 620 && innerHeight > 520, t = S.k === 'tochki'; return [...(wide ? KS.map(k => ['k:' + k, k, SHAPES[k], S.k === k ? 'on' : '']) : [['k', S.k, SHAPES[S.k], 'on']]), ...(t ? S.pts.length > 2 ? [['end', 'ok', 'Готово', 'go']] : [] : [['less', 'minus', 'Меньше'], ['more', 'plus', 'Больше'], ...(S.k === 'krug' ? [] : [['turn', 'rot', 'Повернуть']])]), ['cut', S.cut ? 'plus' : 'erase', S.cut ? 'Добавлять' : 'Убирать'], ...(S.pts.length || hist.length ? [['back', 'undo', 'Вернуть']] : [])]; },
    act(a) { if (a === 'end') return finish(); if (a === 'back') return back(); if (a === 'turn') return this.turn(); if (a === 'k') S.k = KS[(KS.indexOf(S.k) + 1) % KS.length]; else if (a.startsWith('k:')) S.k = a.slice(2); else if (a === 'less') S.i = Math.max(0, S.i - 1); else if (a === 'more') S.i = Math.min(SZ.length - 1, S.i + 1); else if (a === 'cut') S.cut = S.cut ? 0 : 1; if (a[0] === 'k') S.pts = []; save(); key = ''; wipe(); if (at) this.hover({ p: at }); name(); W.emit('tool', C.t); },
  };
  const off = W.on('key', e => { if (C.t?.t !== 'molot') return; const a = { Minus: 'less', Equal: 'more', KeyL: 'k', KeyU: 'cut', Enter: S.pts.length > 2 ? 'end' : '' }[e.code]; if (!a) return; X.tools.molot.act(a); return true; });
  const take = () => { const t = { ...TOOL }; if (W.bag && W.mode === 'walk') W.bag.pick(t); else W.pick(t); };
  return { take, S, off() { off(); if (C.t?.t === 'molot') C.set(null); wipe(); delete X.tools.molot; } };
}
export const cellsOf = (L, objects) => new Map(L.map(z => { const f = objects.get(z.id)?.zf; return [z.id.slice(2), unpack(ZF.test(f) ? f : '')]; }));
