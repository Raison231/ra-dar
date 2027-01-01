// Язык поведения прибора: разбор строк, проверка и исполнение. Из того же разбора code.js пишет C++ и MicroPython.
import { part } from './registry.js';
import { sigOf, drvOf } from './drivers.js';
// ---------- разбор ----------
const RX = /\s*(?:(\d+\.?\d*|\.\d+)|'((?:[^'\\]|\\.)*)'|([A-Za-zА-Яа-яЁё_][\wА-Яа-яЁё]*(?:\.[A-Za-z_]\w*)?)|(&&|\|\||[<>=!]=|[-+*\/%<>!?:(),=]))/y;
function lex(s) { const o = []; RX.lastIndex = 0; while (RX.lastIndex < s.length) { const at = RX.lastIndex; if (!s.slice(at).trim()) break; const m = RX.exec(s); if (!m) throw Error(`не понимаю «${s.slice(at, at + 12)}»`); o.push(m[1] != null ? { t: 'n', v: +m[1], i: !m[1].includes('.') } : m[2] != null ? { t: 's', v: m[2].replace(/\\(.)/g, '$1') } : m[3] ? { t: 'id', v: m[3] } : { t: 'op', v: m[4] }); } return o; }
const BP = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
export const FN = { map: 5, limit: 3, abs: 1, min: 2, max: 2, round: 1, floor: 1, sqrt: 1, sin: 1, cos: 1, atan2: 2, random: 2, now: 0, int: 1, num: 1, str: 1, len: 1, cut: 3, pick: -1 };
class Rd {
  constructor(s) { this.s = s; this.T = lex(s); this.i = 0; }
  get p() { return this.T[this.i]; }
  is(v) { return this.p?.t === 'op' && this.p.v === v; }
  eat(v) { if (!this.is(v)) throw Error(`в «${this.s}» не хватает «${v}»`); this.i++; }
  args() { const a = []; this.eat('('); while (!this.is(')')) { a.push(this.ex()); if (this.is(',')) this.i++; else if (!this.is(')')) throw Error(`в «${this.s}» не хватает скобки`); } this.i++; return a; }
  ex() { const c = this.bin(0); if (!this.is('?')) return c; this.i++; const a = this.ex(); this.eat(':'); return { k: '?', c, a, b: this.ex() }; }
  bin(m) { let a = this.un(); while (this.p?.t === 'op' && BP[this.p.v] > m) { const o = this.T[this.i++].v; a = { k: 'b', o, a, b: this.bin(BP[o]) }; } return a; }
  un() { const q = this.T[this.i++]; if (!q) throw Error(`строка «${this.s}» оборвана`); if (q.t === 'n') return { k: 'n', v: q.v, i: q.i }; if (q.t === 's') return tpl(q.v); if (q.t === 'op') { if (q.v === '-' || q.v === '!') return { k: 'u', o: q.v, a: this.un() }; if (q.v === '(') { const e = this.ex(); this.eat(')'); return e; } throw Error(`лишний знак «${q.v}» в «${this.s}»`); }
    if (q.v.includes('.')) { const [id, sig] = q.v.split('.'); return { k: 'sig', id, sig }; } if (this.is('(')) return { k: 'f', n: q.v, a: this.args() }; if (q.v === 'true' || q.v === 'false') return { k: 'n', v: +(q.v === 'true'), i: true }; return { k: 'v', n: q.v }; }
}
// Строка с подстановками {выражение:знаков}
function tpl(s) { const P = []; let r = /\{([^{}]+?)(?::(\d))?\}/g, at = 0, m; while ((m = r.exec(s))) { if (m.index > at) P.push(s.slice(at, m.index)); P.push({ e: expr(m[1]), d: m[2] == null ? null : +m[2] }); at = m.index + m[0].length; } if (at < s.length) P.push(s.slice(at)); return P.some(x => typeof x === 'object') ? { k: 't', P } : { k: 's', v: s }; }
export function expr(s) { const r = new Rd(String(s)), e = r.ex(); if (r.p) throw Error(`лишнее в «${s}»`); return e; }
export function act(a) {
  if (Array.isArray(a)) return a.map(act); if (typeof a === 'object') { if (a.if != null) return { k: 'if', c: expr(a.if), a: (a.do || []).map(act), b: (a.else || []).map(act) }; if (a.for) return { k: 'for', v: a.for, from: expr(a.from ?? 0), to: expr(a.to), a: (a.do || []).map(act) }; throw Error('непонятное действие ' + JSON.stringify(a)); }
  const r = new Rd(a), q = r.T[r.i++]; if (q?.t !== 'id') throw Error(`действие «${a}» должно начинаться с имени`); let o;
  if (r.is('=')) { r.i++; const e = r.ex(); if (q.v.includes('.')) { const [id, sig] = q.v.split('.'); o = { k: 'set', id, sig, e }; } else o = { k: 'var', n: q.v, e }; }
  else if (r.is('(')) { const g = r.args(); if (q.v === 'wait') o = { k: 'wait', e: g[0] }; else if (q.v.includes('.')) { const [id, c] = q.v.split('.'); o = { k: 'call', id, c, a: g }; } else throw Error(`нет команды «${q.v}»`); } else throw Error(`в «${a}» нет ни «=», ни скобок`);
  if (r.p) throw Error(`лишнее в «${a}»`); return o;
}
export function walk(n, f) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => walk(x, f)); if (n.k) f(n); for (const k of ['a', 'b', 'c', 'e', 'P', 'from', 'to']) if (n[k] && typeof n[k] === 'object') walk(n[k], f); }
// Разобранная программа прибора + ошибки человеческим языком
const EDGE = new Set(['press', 'release', 'held']);
export function compile(dev) {
  const L = dev.logic, E = [], P = new Map(dev.parts.map(p => [p.id, p])), prog = { vars: { ...(L?.vars || {}) }, setup: [], rules: [], errors: E, reads: new Map(), uses: new Map(), calls: new Map(), dev, panel: L?.panel || [] }; if (!L) return Object.assign(prog, { none: 1, start: io => run(prog, io) });
  const safe = (f, w) => { try { return f(); } catch (e) { E.push(`${w}: ${e.message}`); return null; } };
  prog.setup = (L.setup || []).map((a, i) => safe(() => act(a), 'Запуск, строка ' + (i + 1))).filter(Boolean);
  prog.rules = (L.rules || []).map((r, i) => safe(() => ({ on: r.on != null ? expr(r.on) : null, if: r.if != null ? expr(r.if) : null, every: r.every != null ? expr(String(r.every)) : null, do: (r.do || []).map(act), else: (r.else || []).map(act) }), 'Правило ' + (i + 1))).filter(Boolean);
  const loc = new Set(), look = n => {
    if (n.k === 'for') loc.add(n.v); if (n.k === 'v' && !(n.n in prog.vars) && !loc.has(n.n)) { E.push(`Переменная «${n.n}» не объявлена в vars`); prog.vars[n.n] = 0; } if (n.k === 'var' && !(n.n in prog.vars) && !loc.has(n.n)) prog.vars[n.n] = n.e.k === 's' || n.e.k === 't' ? '' : 0;
    if (n.k === 'f' && !(n.n in FN)) E.push(`Нет функции «${n.n}»`); else if (n.k === 'f' && FN[n.n] >= 0 && n.a.length !== FN[n.n]) E.push(`У «${n.n}» должно быть значений: ${FN[n.n]}`);
    if (['sig', 'set', 'call'].includes(n.k)) { const p = P.get(n.id); if (!p) return void E.push(`Нет детали «${n.id}»`); const S = sigOf(p), d = drvOf(p); if (n.k === 'sig') { if (!S[n.sig] && !(d?.sets || []).includes(n.sig)) E.push(`У «${n.id}» (${part(p.t).n}) нет показания «${n.sig}»`); add(prog.reads, n.id, n.sig); } else if (n.k === 'set') { if (!(d?.sets || []).includes(n.sig)) E.push(`У «${n.id}» (${part(p.t).n}) нельзя задать «${n.sig}»`); add(prog.uses, n.id, n.sig); } else { if (!(d?.cmds || []).includes(n.c)) E.push(`У «${n.id}» (${part(p.t).n}) нет команды «${n.c}»`); add(prog.calls, n.id, n.c); } } };
  walk(prog.setup, n => n.k === 'for' && loc.add(n.v)); for (const r of prog.rules) walk([r.do, r.else], n => n.k === 'for' && loc.add(n.v)); walk(prog.setup, look); for (const r of prog.rules) for (const k of ['on', 'if', 'every', 'do', 'else']) walk(r[k], look); prog.locals = loc;
  prog.errors = [...new Set(E)]; prog.start = io => run(prog, io); return prog;
}
const add = (M, k, v) => M.has(k) ? M.get(k).add(v) : M.set(k, new Set([v]));
// ---------- исполнение ----------
const D = Math.PI / 180, num = v => { const n = typeof v === 'string' ? parseFloat(v) : +v; return Number.isFinite(n) ? n : 0; };
export const fmt = (v, d) => typeof v === 'string' ? v : d != null ? num(v).toFixed(d) : Number.isInteger(num(v)) ? String(num(v)) : String(Math.round(num(v) * 100) / 100);
const F = { map: (x, a, b, c, d) => c + (x - a) * (d - c) / (b - a || 1), limit: (x, a, b) => Math.min(b, Math.max(a, x)), abs: Math.abs, min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, int: Math.trunc, sqrt: x => Math.sqrt(Math.max(0, x)), sin: x => Math.sin(x * D), cos: x => Math.cos(x * D), atan2: (y, x) => Math.atan2(y, x) / D, random: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), num };
function run(P, io) {
  const V = { ...P.vars }, snap = new Map(), old = new Map(), kind = new Map(P.dev.parts.map(p => [p.id, drvOf(p)])), edge = P.rules.map(() => false), last = P.rules.map(() => -1e12); let gen = null, wake = 0, booted = false;
  // Показания снимаются один раз за проход. Нажатия считаются здесь: источнику хватает down, key, uid, code, got
  function read() { const t = io.now(); for (const [id, S] of P.reads) { const o = snap.get(id) || {}, d = kind.get(id), src = d?.edge; for (const s of S) if (!EDGE.has(s) || !src) o[s] = io.get(id, s) ?? 0; if (src && [...S].some(s => EDGE.has(s))) { const v = io.get(id, src) || 0, q = old.get(id) || { v: src === 'down' ? 0 : '', t }; if (v !== q.v) old.set(id, { v, t }); else if (!old.has(id)) old.set(id, q); o.press = +(!!v && v !== q.v); o.release = +(!v && !!q.v); o.held = v ? t - (v === q.v ? q.t : t) : 0; } snap.set(id, o); } }
  const ev = n => { switch (n.k) { case 'n': case 's': return n.v; case 't': return n.P.map(x => typeof x === 'string' ? x : fmt(ev(x.e), x.d)).join(''); case 'v': return V[n.n] ?? 0; case 'sig': return snap.get(n.id)?.[n.sig] ?? io.get(n.id, n.sig) ?? 0; case '?': return ev(n.c) ? ev(n.a) : ev(n.b); case 'u': return n.o === '-' ? -num(ev(n.a)) : +!ev(n.a);
    case 'f': { if (n.n === 'now') return io.now(); if (n.n === 'str') return fmt(ev(n.a[0])); if (n.n === 'len') return String(ev(n.a[0])).length; if (n.n === 'cut') return String(ev(n.a[0])).slice(num(ev(n.a[1])), num(ev(n.a[2]))); if (n.n === 'pick') { const i = Math.trunc(num(ev(n.a[0]))); return ev(n.a[1 + Math.min(n.a.length - 2, Math.max(0, i))]); } return F[n.n]?.(...n.a.map(a => num(ev(a)))) ?? 0; }
    case 'b': { if (n.o === '&&') return +!!(ev(n.a) && ev(n.b)); if (n.o === '||') return +!!(ev(n.a) || ev(n.b)); const a = ev(n.a), b = ev(n.b), st = typeof a === 'string' || typeof b === 'string'; switch (n.o) { case '+': return st ? fmt(a) + fmt(b) : a + b; case '-': return num(a) - num(b); case '*': return num(a) * num(b); case '/': return num(b) ? num(a) / num(b) : 0; case '%': return num(b) ? num(a) % num(b) : 0; case '==': return +(st ? fmt(a) === fmt(b) : a === b); case '!=': return +(st ? fmt(a) !== fmt(b) : a !== b); case '<': return +(num(a) < num(b)); case '>': return +(num(a) > num(b)); case '<=': return +(num(a) <= num(b)); case '>=': return +(num(a) >= num(b)); } } } return 0; };
  function* go(L) { for (const a of L) switch (a.k) { case 'var': V[a.n] = ev(a.e); break; case 'set': { const v = ev(a.e); io.set(a.id, a.sig, v); const o = snap.get(a.id); if (o && a.sig in o) o[a.sig] = v; break; } case 'call': io.call(a.id, a.c, a.a.map(ev)); break; case 'wait': yield Math.min(2000, num(ev(a.e))); break; case 'if': yield* go(ev(a.c) ? a.a : a.b); break; case 'for': { const b = num(ev(a.to)); for (let i = num(ev(a.from)), n = 0; i <= b && n < 2000; i++, n++) { V[a.v] = i; yield* go(a.a); } break; } } }
  function* pass() { if (!booted) { booted = true; yield* go(P.setup); read(); } for (let i = 0; i < P.rules.length; i++) { const r = P.rules[i], t = io.now(); if (r.every) { const e = Math.max(1, num(ev(r.every))); if (t - last[i] < e) continue; last[i] = t - last[i] < 2 * e ? last[i] + e : t; } if (r.on) { const v = !!ev(r.on), was = edge[i]; edge[i] = v; if (!v || was) continue; } if (r.if) yield* go(ev(r.if) ? r.do : r.else); else yield* go(r.do); } }
  return { vars: V, errors: P.errors, get waiting() { return io.now() < wake; }, reset() { Object.assign(V, P.vars); gen = null; wake = 0; booted = false; edge.fill(false); last.fill(-1e12); old.clear(); snap.clear(); }, tick() { if (io.now() < wake) return; if (!gen) { read(); gen = pass(); } const q = gen.next(); if (q.done) gen = null; else wake = io.now() + q.value; } };
}
