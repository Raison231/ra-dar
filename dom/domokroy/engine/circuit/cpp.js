// Скетч Arduino (C++) → программа, которая живёт в модели. Тот же текст, что заливается в настоящую плату.
// Типы ведут себя как на плате: int на AVR 16 бит и переполняется, деление целых отбрасывает дробь, millis() без знака.
export class CppError extends Error { constructor(m, line) { super(m); this.line = line; } }

// ---------- препроцессор ----------
const strip = s => s.replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, q) => q || m.replace(/[^\n]/g, ' ').slice(0, m.includes('\n') ? undefined : 1));
export function preprocess(src, defs) {
  const raws = []; src = src.replace(/R"([^(\s]*)\(([\s\S]*?)\)\1"/g, (m, d, b) => { raws.push(b); return `"\u0001${raws.length - 1}\u0001"` + '\n'.repeat(b.split('\n').length - 1); });
  src = strip(src).replace(/\\\r?\n/g, ' ');
  const M = new Map(Object.entries(defs).map(([k, v]) => [k, { b: String(v) }])), inc = [], out = [], st = [];
  const expand = (s, hide = new Set()) => {
    let r = '', i = 0; const re = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_]\w*|[\s\S]/gy;
    while (i < s.length) {
      re.lastIndex = i; const t = re.exec(s)[0]; i += t.length;
      const d = /^[A-Za-z_]/.test(t) && !hide.has(t) && M.get(t);
      if (!d) { r += t; continue; }
      if (!d.a) { r += expand(d.b, new Set(hide).add(t)); continue; }
      let j = i; while (/\s/.test(s[j] || '')) j++;
      if (s[j] !== '(') { r += t; continue; }
      const args = ['']; let dep = 0, q = '';
      for (; j < s.length; j++) { const c = s[j]; if (q) { args[args.length - 1] += c; if (c === q && s[j - 1] !== '\\') q = ''; continue; } if (c === '"' || c === "'") { q = c; args[args.length - 1] += c; continue; } if (c === '(' && dep++ === 0) continue; if (c === ')' && --dep === 0) { j++; break; } if (c === ',' && dep === 1) { args.push(''); continue; } args[args.length - 1] += c; }
      i = j; const b = d.b.replace(/#?[A-Za-z_]\w*/g, w => { const str = w[0] === '#', k = d.a.indexOf(str ? w.slice(1) : w); return k < 0 ? w : str ? JSON.stringify((args[k] || '').trim()) : expand((args[k] || '').trim(), hide); }).replace(/\s*##\s*/g, '');
      r += expand(b, new Set(hide).add(t));
    }
    return r;
  };
  const cond = e => { e = e.replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (m, n) => M.has(n) ? '1' : '0'); e = expand(e).replace(/[A-Za-z_]\w*/g, '0').replace(/(\d)[uUlL]+/g, '$1'); try { return !!calc(e); } catch { return false; } };
  src.split(/\r?\n/).forEach(line => {
    const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(line), on = st.every(x => x.on);
    if (m) {
      const [, k, r] = m;
      if (k === 'ifdef') st.push({ on: on && M.has(r.trim()), done: M.has(r.trim()) }); else if (k === 'ifndef') st.push({ on: on && !M.has(r.trim()), done: !M.has(r.trim()) });
      else if (k === 'if') { const c = on && cond(r); st.push({ on: c, done: c }); }
      else if (k === 'elif') { const t = st[st.length - 1]; if (t) { const c = !t.done && cond(r); t.on = c; t.done = t.done || c; } }
      else if (k === 'else') { const t = st[st.length - 1]; if (t) { t.on = !t.done; t.done = true; } } else if (k === 'endif') st.pop();
      else if (on && k === 'include') { const f = /[<"]([^>"]+)[>"]/.exec(r); if (f) inc.push(f[1]); }
      else if (on && k === 'define') { const d = /^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(r); if (d) M.set(d[1], { a: d[2] ? d[3].split(',').map(x => x.trim()) : null, b: d[4].trim() }); }
      else if (on && k === 'undef') M.delete(r.trim());
      out.push(''); return;
    }
    out.push(on ? line : '');
  });
  // вызовы макросов бывают на несколько строк: разворачиваю весь текст, переводы строк сохраняются
  return { text: expand(out.join('\n')), inc, raws };
}
// маленький счётчик для #if
function calc(s) {
  const t = s.match(/0x[\da-f]+|\d+|&&|\|\||[=!<>]=|<<|>>|[-+*/%()!<>&|^~]/gi) || []; let i = 0;
  const L = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  const F = { '||': (a, b) => +(a || b), '&&': (a, b) => +(a && b), '|': (a, b) => a | b, '^': (a, b) => a ^ b, '&': (a, b) => a & b, '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b), '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b), '<<': (a, b) => a << b, '>>': (a, b) => a >> b, '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => Math.trunc(a / b), '%': (a, b) => a % b };
  const bin = l => { if (l === L.length) { const x = t[i++]; if (x === '(') { const v = bin(0); i++; return v; } if (x === '!') return +!bin(l); if (x === '-') return -bin(l); if (x === '~') return ~bin(l); return Number(x); } let a = bin(l + 1); while (L[l].includes(t[i])) { const o = t[i++]; a = F[o](a, bin(l + 1)); } return a; };
  return bin(0);
}

// ---------- слова ----------
function lex(s) {
  const re = /(\s+)|(0[xX][\da-fA-F]+[uUlL]*|0[bB][01]+[uUlL]*|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?[uUlLfF]*)|("(?:\\.|[^"\\\n])*")|('(?:\\.|[^'\\\n])+')|([A-Za-z_]\w*)|(<<=|>>=|\.\.\.|->|::|\+\+|--|<<|>>|[-+*\/%&|^=!<>]=|&&|\|\||[-+*\/%&|^=!<>~?:;,.(){}\[\]])|(.)/gy;
  const T = []; let m, line = 1;
  while ((m = re.exec(s))) {
    const v = m[0];
    if (m[1]) { for (const c of v) if (c === '\n') line++; continue; }
    if (m[7]) throw new CppError(`непонятный знак «${v}»`, line);
    T.push({ k: m[2] ? 'n' : m[3] ? 's' : m[4] ? 'c' : m[5] ? 'w' : 'o', v, line });
  }
  T.push({ k: 'e', v: '<конец>', line }); return T;
}

// ---------- типы ----------
const I = (b, s, x) => ({ k: 'i', b, s, ...x }), X = { k: 'x' }, V = { k: 'v' }, B = { k: 'b' }, S = { k: 's' }, F4 = { k: 'f' }, F8 = { k: 'd' }, CH = I(8, 1, { ch: 1 });
const ptr = to => ({ k: 'p', to }), LIT = { k: 'p', to: CH, lit: 1 };
function baseTypes(avr) {
  const int = I(avr ? 16 : 32, 1), u = I(avr ? 16 : 32, 0);
  return { void: V, bool: B, boolean: B, char: CH, byte: I(8, 0), uint8_t: I(8, 0), int8_t: I(8, 1), int: int, uint16_t: I(16, 0), int16_t: I(16, 1), word: I(avr ? 16 : 32, 0), uint32_t: I(32, 0), int32_t: I(32, 1), uint64_t: I(64, 0), int64_t: I(64, 1), size_t: u, ssize_t: int, float: F4, double: avr ? F4 : F8, String: S, auto: X, unsigned: u, signed: int, long: I(32, 1), short: I(16, 1), time_t: I(32, 1), uint_fast8_t: I(8, 0), uint_least8_t: I(8, 0), esp_err_t: I(32, 1), gpio_num_t: I(32, 1), TaskHandle_t: X, QueueHandle_t: X, SemaphoreHandle_t: X, TickType_t: I(32, 0), BaseType_t: I(32, 1), StringView: S, std__string: S, uint: u, __FlashStringHelper: CH, volatile: null };
}
const WORDS = new Set('unsigned signed long short int char float double bool void'.split(' '));
const QUAL = new Set('const volatile static inline constexpr register extern PROGMEM IRAM_ATTR virtual explicit mutable RTC_DATA_ATTR ICACHE_RAM_ATTR typename DRAM_ATTR EXT_RAM_ATTR'.split(' '));

// ---------- разбор ----------
class Parser {
  constructor(T, lib, avr) { this.T = T; this.i = 0; this.types = new Map(Object.entries(baseTypes(avr)).filter(x => x[1])); this.lib = lib; this.avr = avr; for (const n of Object.keys(lib.classes)) if (!this.types.has(n)) this.types.set(n, { k: 'L', name: n }); }
  get t() { return this.T[this.i]; }
  err(m, t = this.t) { throw new CppError(m, t.line); }
  is(v) { return this.t.v === v && this.t.k !== 's' && this.t.k !== 'c'; }
  eat(v) { if (this.is(v)) { this.i++; return true; } return false; }
  need(v) { if (!this.eat(v)) this.err(`ожидалось «${v}», а стоит «${this.t.v}»`); }
  id() { if (this.t.k !== 'w') this.err(`ожидалось имя, а стоит «${this.t.v}»`); return this.T[this.i++].v; }
  // похоже ли на начало типа
  isType(i = this.i) {
    const t = this.T[i]; if (t.k !== 'w') return false;
    if (QUAL.has(t.v) || WORDS.has(t.v) || t.v === 'struct' || t.v === 'enum' || t.v === 'class') return true;
    if (t.v === 'std' && this.T[i + 1].v === '::') return /^(string|vector|array|map|function|unique_ptr|deque|queue|initializer_list)$/.test(this.T[i + 2].v);
    return this.types.has(t.v) && this.T[i + 1].v !== '::' && !(this.T[i + 1].v === '(' && this.lib.fns?.[t.v] && this.lib.classes[t.v]);
  }
  type() {
    const q = {}; let w = [], ty = null, line = this.t.line;
    for (;;) {
      const t = this.t; if (t.k !== 'w') break;
      if (QUAL.has(t.v)) { q[t.v] = 1; this.i++; continue; }
      if ((t.v === 'struct' || t.v === 'enum' || t.v === 'class') && this.T[this.i + 1].k === 'w') { this.i++; continue; }
      if (WORDS.has(t.v) && !ty) { w.push(t.v); this.i++; continue; }
      if (ty || w.length) break;
      if (t.v === 'std') { this.i++; this.need('::'); const n = this.id(); if (n === 'string') { ty = S; continue; } ty = { k: 'L', name: n }; if (this.is('<')) ty = { ...ty, args: this.targs() }; continue; }
      if (this.types.has(t.v)) { ty = this.types.get(t.v); this.i++; if (this.is('<')) ty = { ...ty, args: this.targs() }; continue; }
      break;
    }
    if (!ty) {
      if (!w.length) { const n = this.t.v; this.err(/^[A-Z]/.test(n) ? `тип «${n}» не известен: библиотека с ним пока не моделируется` : `ожидался тип, а стоит «${n}»`); }
      const has = x => w.includes(x), un = has('unsigned'), n = w.filter(x => x === 'long').length;
      if (has('float')) ty = F4; else if (has('double')) ty = this.types.get('double'); else if (has('char')) ty = un ? I(8, 0) : has('signed') ? I(8, 1) : CH; else if (has('bool')) ty = B; else if (has('void')) ty = V; else if (n === 2) ty = I(64, un ? 0 : 1); else if (n) ty = I(32, un ? 0 : 1); else if (has('short')) ty = I(16, un ? 0 : 1); else ty = I(this.avr ? 16 : 32, un ? 0 : 1);
    }
    while (this.is('const') || this.is('volatile')) this.i++;
    return { ty, q, line };
  }
  targs() { this.need('<'); const r = []; while (!this.is('>') && !this.is('>>')) { if (this.isType()) { const t = this.type(); let ty = t.ty; while (this.eat('*')) ty = ptr(ty); if (this.eat('(')) { while (!this.eat(')')) this.i++; } r.push(ty); } else r.push(this.un()); if (!this.eat(',')) break; } if (this.is('>>')) { this.t.v = '>'; } else this.need('>'); return r; }
  stars(ty) { while (this.is('*') || this.is('const') || this.is('PROGMEM')) { if (this.eat('*')) ty = ptr(ty); else this.i++; } return ty; }
  // параметры функции
  params() {
    const r = []; this.need('('); if (this.is('void') && this.T[this.i + 1].v === ')') this.i++;
    while (!this.is(')')) {
      if (this.eat('...')) break; let { ty } = this.type(); ty = this.stars(ty); let ref = this.eat('&') || this.eat('&&'), n = '_';
      if (this.is('(')) { this.i++; this.eat('*'); n = this.t.k === 'w' ? this.id() : '_'; if (this.is('[')) { this.arr(ty); this.need(')'); } else { this.need(')'); this.params(); ty = { k: 'fn', ret: ty }; } }
      else if (this.t.k === 'w') n = this.id();
      if (this.is('[')) { const a = this.arr(ty); ty = ref ? a : ptr(a.of); ref = false; }
      const d = this.eat('=') ? this.assign() : null; r.push({ n, ty, ref: ref && !['L', 'c', 'x', 's', 'a'].includes(ty.k) || ref && ty.k === 's' && !0, d }); if (!this.eat(',')) break;
    }
    this.need(')'); return r;
  }
  arr(ty) { const d = []; while (this.eat('[')) { d.push(this.is(']') ? null : this.expr()); this.need(']'); } for (const n of d.reverse()) ty = { k: 'a', of: ty, n }; return ty; }
  // верхний уровень
  program() { const out = []; while (this.t.k !== 'e') { const d = this.top(); if (d) out.push(...(Array.isArray(d) ? d : [d])); } return out; }
  top(cls) {
    const line = this.t.line;
    if (this.eat(';')) return null;
    if (this.is('using') || this.is('typedef')) return this.typedef();
    if (this.is('namespace')) { this.i++; if (this.t.k === 'w') this.i++; this.need('{'); const r = []; while (!this.eat('}')) { const d = this.top(); if (d) r.push(...(Array.isArray(d) ? d : [d])); } return r; }
    if (this.is('extern') && this.T[this.i + 1].k === 's') { this.i += 2; if (this.eat('{')) { const r = []; while (!this.eat('}')) { const d = this.top(); if (d) r.push(...[].concat(d)); } return r; } return this.top(); }
    if (this.eat('template')) { this.need('<'); while (!this.eat('>')) { if (this.t.k === 'w' && !/^(typename|class|int|size_t|uint8_t|unsigned)$/.test(this.t.v)) this.types.set(this.t.v, { ...X, tp: 1 }); this.i++; } return this.top(cls); }
    while (this.is('static') && /^(enum|struct|class)$/.test(this.T[this.i + 1].v)) this.i++;
    if (this.is('enum')) { const e = this.enum_(); if (e) return e; }
    if ((this.is('struct') || this.is('class')) && (this.T[this.i + 1].v === '{' || /^[{:]$/.test(this.T[this.i + 2].v) || this.T[this.i + 2].v === ';')) return this.struct_();
    // конструктор или деструктор в классе
    if (cls && (this.is('~') || (this.t.v === cls && this.T[this.i + 1].v === '('))) { const dt = this.eat('~'); this.i++; return this.fn({ n: dt ? '~' : '@', ty: V, line }); }
    if (cls && this.is('explicit')) this.i++, this.top(cls);
    // Класс::Класс(…)
    if (this.t.k === 'w' && this.T[this.i + 1].v === '::' && (this.T[this.i + 2].v === this.t.v || this.T[this.i + 2].v === '~')) { const c = this.id(); this.i++; const dt = this.eat('~'); this.id(); return this.fn({ n: dt ? '~' : '@', ty: V, cls: c, line }); }
    const { ty, q } = this.type();
    if (this.eat(';')) return null;
    const list = [];
    for (;;) {
      let t = this.stars(ty); const ref = this.eat('&'); while (QUAL.has(this.t.v)) this.i++;
      if (this.is('(') && this.T[this.i + 1].v === '*') { this.i += 2; const n = this.id(); const a = this.is('[') ? this.arr(X) : null; this.need(')'); this.params(); const ft = { k: 'fn', ret: t }; list.push({ k: 'var', n, ty: a ? { k: 'a', of: ft, n: a.n } : ft, init: this.eat('=') ? this.init() : null, line, q }); if (this.eat(',')) continue; this.need(';'); break; }
      if (this.is('operator')) this.err('свои операторы классов пока не поддерживаются');
      let n = this.id(), cn = null; if (this.eat('::')) { cn = n; n = this.id(); }
      if (this.is('(') && this.isFn()) return this.fn({ n, ty: t, cls: cn, line, stat: q.static });
      list.push(this.varTail(n, t, line, q, ref, cn)); if (this.eat(',')) continue; this.need(';'); break;
    }
    return list;
  }
  isFn() { const a = this.T[this.i + 1]; if (a.v === ')') return true; if (a.k !== 'w') return false; if (!this.isType(this.i + 1)) return false; const b = this.T[this.i + 2]; return b.v !== '(' && b.v !== '.'; }
  varTail(n, t, line, q, ref, cls) {
    if (this.is('[')) t = this.arr(t); while (QUAL.has(this.t.v)) this.i++;
    let init = null, ctor = null; if (this.eat('=')) init = this.init(); else if (this.is('{')) init = this.init(); else if (this.eat('(')) ctor = this.args(')'); else if (this.is(':') && this.T[this.i + 1].k === 'n') { this.i++; t = { ...t, bits: Number(this.t.v) }; this.i++; }
    return { k: 'var', n, ty: t, init, ctor, line, q, ref, cls };
  }
  init() { if (this.is('{')) { const line = this.t.line; this.i++; const r = []; while (!this.is('}')) { let f = null; if (this.is('.') && this.T[this.i + 1].k === 'w') { this.i++; f = this.id(); this.need('='); } const e = this.init(); if (f) e.field = f; r.push(e); if (!this.eat(',')) break; } this.need('}'); return { k: 'list', a: r, line }; } return this.assign(); }
  args(end) { const r = []; while (!this.is(end)) { r.push(this.is('{') ? this.init() : this.assign()); if (!this.eat(',')) break; } this.need(end); return r; }
  fn(f) {
    f.k = 'fn'; f.ps = this.params(); while (this.is('const') || this.is('override') || this.is('noexcept') || this.is('IRAM_ATTR')) this.i++;
    if (this.eat(';')) return null; if (this.eat('=')) { this.i++; this.need(';'); return null; }
    f.ini = []; if (this.eat(':')) do { const n = this.id(), b = this.is('{') ? '}' : ')'; this.i++; f.ini.push({ n, a: this.args(b) }); } while (this.eat(','));
    f.body = this.block(); return f;
  }
  typedef() {
    if (this.eat('using')) { if (this.eat('namespace')) { while (!this.eat(';')) this.i++; return null; } const n = this.id(); this.need('='); let { ty } = this.type(); ty = this.stars(ty); if (this.is('(')) { this.i++; this.eat('*'); this.need(')'); this.params(); ty = { k: 'fn', ret: ty }; } this.types.set(n, ty); this.need(';'); return null; }
    this.need('typedef'); let d = null, ty;
    if (this.is('struct') && (this.T[this.i + 1].v === '{' || this.T[this.i + 2].v === '{')) { d = this.struct_(1); ty = { k: 'c', name: d.n }; } else if (this.is('enum')) { d = this.enum_(1); ty = I(this.avr ? 16 : 32, 1); } else ty = this.type().ty;
    ty = this.stars(ty); if (this.eat('(')) { this.need('*'); const n = this.id(); this.need(')'); this.params(); this.types.set(n, { k: 'fn', ret: ty }); } else { const n = this.id(); if (this.is('[')) ty = this.arr(ty); this.types.set(n, ty); } this.need(';'); return d;
  }
  enum_(td) {
    const line = this.t.line; this.i++; const sc = this.eat('class') || this.eat('struct'); let n = null; if (this.t.k === 'w') n = this.id();
    let ty = I(this.avr ? 16 : 32, 1); if (this.eat(':')) ty = this.type().ty; if (n) this.types.set(n, { ...ty, en: sc ? n : 0 });
    if (!this.is('{')) { if (this.eat(';')) return []; this.i--; return null; }
    this.need('{'); const a = []; while (!this.is('}')) { const x = this.id(); a.push([x, this.eat('=') ? this.cond() : null]); if (!this.eat(',')) break; } this.need('}');
    const r = { k: 'enum', n, sc, a, line, ty }; if (td) return r; const vs = [r]; while (!this.eat(';')) { const v = this.id(); vs.push(this.varTail(v, ty, line, {})); this.eat(','); } return vs;
  }
  struct_(td) {
    const line = this.t.line; this.i++; const n = this.t.k === 'w' ? this.id() : 'anon' + this.i; this.types.set(n, { k: 'c', name: n }); if (this.eat(';')) return null;
    let base = null; if (this.eat(':')) { while (/^(public|private|protected|virtual)$/.test(this.t.v)) this.i++; base = this.id(); while (this.eat(',')) { this.i++; } }
    this.need('{'); const m = [];
    while (!this.eat('}')) { if (/^(public|private|protected)$/.test(this.t.v) && this.T[this.i + 1].v === ':') { this.i += 2; continue; } const d = this.top(n); if (d) m.push(...(Array.isArray(d) ? d : [d])); }
    const r = { k: 'struct', n, base, m, line }; while (this.is('__attribute__')) { this.i++; let d = 0; do { if (this.is('(')) d++; if (this.is(')')) d--; this.i++; } while (d); }
    if (td) return r; const vs = [r]; while (!this.eat(';')) { let ty = this.stars({ k: 'c', name: n }); const v = this.id(); vs.push(this.varTail(v, ty, line, {})); this.eat(','); } return vs;
  }
  // операторы
  block() { const line = this.t.line; this.need('{'); const a = []; while (!this.is('}')) { if (this.t.k === 'e') this.err('не хватает закрывающей скобки «}»', { line }); const s = this.stmt(); if (s) a.push(s); } this.i++; return { k: 'block', a, line }; }
  stmt() {
    const t = this.t, line = t.line;
    if (this.is('{')) return this.block(); if (this.eat(';')) return null;
    if (t.k === 'w') switch (t.v) {
      case 'if': { this.i++; this.eat('constexpr'); this.need('('); const c = this.expr(); this.need(')'); const a = this.stmt(), b = this.eat('else') ? this.stmt() : null; return { k: 'if', c, a, b, line }; }
      case 'while': { this.i++; this.need('('); const c = this.expr(); this.need(')'); return { k: 'while', c, a: this.stmt(), line }; }
      case 'do': { this.i++; const a = this.stmt(); this.need('while'); this.need('('); const c = this.expr(); this.need(')'); this.need(';'); return { k: 'do', c, a, line }; }
      case 'for': {
        this.i++; this.need('('); let i = null;
        if (!this.eat(';')) { if (this.isType()) { const { ty } = this.type(); const t2 = this.stars(ty), ref = this.eat('&'), n = this.id(); if (this.eat(':')) { const o = this.expr(); this.need(')'); return { k: 'of', n, ty: t2, ref, o, a: this.stmt(), line }; } const l = [this.varTail(n, t2, line, {})]; while (this.eat(',')) { const p = this.stars(ty); l.push(this.varTail(this.id(), p, line, {})); } i = { k: 'decl', l }; } else i = { k: 'ex', e: this.expr(), line }; this.need(';'); }
        const c = this.is(';') ? null : this.expr(); this.need(';'); const u = this.is(')') ? null : this.expr(); this.need(')'); return { k: 'for', i, c, u, a: this.stmt(), line };
      }
      case 'switch': {
        this.i++; this.need('('); const c = this.expr(); this.need(')'); this.need('{'); const a = [];
        while (!this.eat('}')) { if (this.eat('case')) { const v = this.cond(); this.need(':'); a.push({ k: 'case', v }); } else if (this.is('default') ) { this.i++; this.need(':'); a.push({ k: 'case', v: null }); } else { const s = this.stmt(); if (s) a.push(s); } }
        return { k: 'switch', c, a, line };
      }
      case 'return': { this.i++; const e = this.is(';') ? null : this.is('{') ? this.init() : this.expr(); this.need(';'); return { k: 'return', e, line }; }
      case 'break': case 'continue': this.i++; this.need(';'); return { k: t.v, line };
      case 'goto': this.err('goto не поддерживается'); break;
      case 'delete': { this.i++; if (this.eat('[')) this.need(']'); const e = this.expr(); this.need(';'); return { k: 'ex', e, line }; }
      case 'struct': case 'class': case 'enum': case 'typedef': case 'using': { const d = this.top(); return d ? { k: 'loc', a: [].concat(d), line } : null; }
      case 'asm': case '__asm__': while (!this.eat(';')) this.i++; return null;
    }
    if (this.isType() && !(this.T[this.i + 1].v === '(' ) && !(this.T[this.i + 1].v === '.')) {
      const { ty, q } = this.type(), l = [];
      do { let t2 = this.stars(ty); const ref = this.eat('&'); if (this.is('(') && this.T[this.i + 1].v === '*') { this.i += 2; const n = this.id(); this.need(')'); this.params(); l.push({ k: 'var', n, ty: { k: 'fn', ret: t2 }, init: this.eat('=') ? this.init() : null, line, q }); continue; } l.push(this.varTail(this.id(), t2, line, q, ref)); } while (this.eat(','));
      this.need(';'); return { k: 'decl', l, line };
    }
    const e = this.expr(); this.need(';'); return { k: 'ex', e, line };
  }
  // выражения
  expr() { let a = this.assign(); while (this.is(',')) { const line = this.t.line; this.i++; a = { k: 'comma', a, b: this.assign(), line }; } return a; }
  assign() { const a = this.cond(), t = this.t; if (t.k === 'o' && /^(=|[-+*\/%&|^]=|<<=|>>=)$/.test(t.v)) { this.i++; const b = this.is('{') ? this.init() : this.assign(); return { k: 'set', o: t.v, a, b, line: t.line }; } return a; }
  cond() { const c = this.bin(0); if (this.is('?')) { const line = this.t.line; this.i++; const a = this.assign(); this.need(':'); const b = this.assign(); return { k: 'tern', c, a, b, line }; } return c; }
  bin(l) { const L = Parser.L; if (l === L.length) return this.un(); let a = this.bin(l + 1); while (this.t.k === 'o' && L[l].includes(this.t.v)) { const t = this.t; this.i++; a = { k: 'bin', o: t.v, a, b: this.bin(l + 1), line: t.line }; } return a; }
  un() {
    const t = this.t, line = t.line;
    if (t.k === 'o') {
      if (t.v === '++' || t.v === '--') { this.i++; return { k: 'inc', o: t.v, pre: 1, a: this.un(), line }; }
      if ('!~-+*&'.includes(t.v) && t.v.length === 1) { this.i++; return { k: 'un', o: t.v, a: this.un(), line }; }
      if (t.v === '(' && this.isType(this.i + 1) && (this.T[this.i + 2].v !== '(' || this.T[this.i + 3].v === '*')) { const s = this.i; this.i++; let { ty } = this.type(); ty = this.stars(ty); this.eat('&'); if (this.is('(')) { /* указатель на функцию */ let d = 0; do { if (this.is('(')) d++; if (this.is(')')) d--; this.i++; } while (d || this.is('(')); } if (this.eat(')')) { if (this.is('{')) return { k: 'mk', ty, a: [this.init()], line }; return { k: 'cast', ty, a: this.un(), line }; } this.i = s; }
    }
    if (t.v === 'sizeof' && t.k === 'w') { this.i++; if (this.is('(') && this.isType(this.i + 1)) { this.i++; let { ty } = this.type(); ty = this.stars(ty); if (this.is('[')) ty = this.arr(ty); this.need(')'); return { k: 'size', ty, line }; } const p = this.eat('('), e = p ? this.expr() : this.un(); if (p) this.need(')'); return { k: 'size', e, line }; }
    if (t.v === 'new' && t.k === 'w') { this.i++; let { ty } = this.type(); ty = this.stars(ty); if (this.is('[')) return { k: 'newa', ty: this.arr(ty), line }; let a = []; if (this.eat('(')) a = this.args(')'); else if (this.eat('{')) a = this.args('}'); return { k: 'new', ty, a, line }; }
    return this.post(this.prim());
  }
  prim() {
    const t = this.t, line = t.line; this.i++;
    if (t.k === 'n') { const s = t.v, h = /^0[xXbB]/.test(s), su = (h ? /[uUlL]+$/ : /[uUlLfF]+$/).exec(s)?.[0].toLowerCase() || '', b = su ? s.slice(0, -su.length) : s; if (!h && (/[.eE]/.test(b) || su.includes('f'))) return { k: 'num', v: Number(b), ty: su.includes('f') || this.avr ? F4 : F8, line }; let v = !h && /^0\d/.test(b) ? parseInt(b, 8) : Number(b); const m = this.avr ? 16 : 32, un = su.includes('u'), l2 = su.includes('ll'), l = su.includes('l'); let bits = l2 ? 64 : l ? 32 : m, sg = un ? 0 : 1; for (;;) { const mx = 2 ** (bits - sg); if (v < mx) break; if (sg && h && v < 2 ** bits) { sg = 0; break; } bits *= 2; if (bits > 64) break; } return { k: 'num', v, ty: I(bits, sg), line }; }
    if (t.k === 's') { let v = unesc(t.v.slice(1, -1)); while (this.t.k === 's') { v += unesc(this.t.v.slice(1, -1)); this.i++; } v = v.replace(/\u0001(\d+)\u0001/g, (m, n) => this.raws[n]); return { k: 'str', v, line }; }
    if (t.k === 'c') { const v = unesc(t.v.slice(1, -1)); return { k: 'num', v: v.charCodeAt(0), ty: CH, line }; }
    if (t.v === '(') { const e = this.expr(); this.need(')'); return e; }
    if (t.v === '[') { while (!this.eat(']')) this.i++; const ps = this.is('(') ? this.params() : []; if (this.eat('mutable')) ; let ret = X; if (this.eat('->')) ret = this.stars(this.type().ty); return { k: 'lam', ps, ret, body: this.block(), line }; }
    if (t.v === '{') { this.i--; return this.init(); }
    if (t.k === 'w') {
      if (t.v === 'true' || t.v === 'false') return { k: 'num', v: t.v === 'true' ? 1 : 0, ty: B, line }; if (t.v === 'nullptr' || t.v === 'NULL') return { k: 'null', line }; if (t.v === 'this') return { k: 'this', line };
      if (/_cast$/.test(t.v)) { this.need('<'); let { ty } = this.type(); ty = this.stars(ty); this.eat('&'); this.need('>'); this.need('('); const e = this.expr(); this.need(')'); return { k: 'cast', ty, a: e, line }; }
      this.i--; if (this.isType()) { const { ty } = this.type(); if (this.eat('(')) return { k: 'mk', ty, a: this.args(')'), line }; if (this.is('{')) return { k: 'mk', ty, a: [this.init()], brace: 1, line }; if (this.is('::')) { this.i++; return { k: 'name', n: this.id(), line }; } this.err(`после типа ожидалась скобка, а стоит «${this.t.v}»`); }
      let n = this.id(); while (this.eat('::')) n = n === 'std' ? this.id() : n + '::' + this.id(); return { k: 'name', n, line };
    }
    this.err(`неожиданное «${t.v}»`, t);
  }
  post(e) {
    for (;;) {
      const t = this.t, line = t.line; if (t.k !== 'o') return e;
      if (this.eat('(')) e = { k: 'call', f: e, a: this.args(')'), line }; else if (this.eat('[')) { const i = this.expr(); this.need(']'); e = { k: 'ix', a: e, i, line }; }
      else if (this.eat('.') || this.eat('->')) { if (this.is('~')) this.i++; e = { k: 'mem', a: e, n: this.id(), arrow: t.v === '->', line }; if (this.is('<') && this.isType(this.i + 1)) { this.targs(); } }
      else if (t.v === '++' || t.v === '--') { this.i++; e = { k: 'inc', o: t.v, a: e, line }; } else return e;
    }
  }
}
Parser.L = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
const unesc = s => s.replace(/\\(x[\da-fA-F]{1,2}|[0-7]{1,3}|u[\da-fA-F]{4}|.)/g, (m, c) => c[0] === 'x' ? String.fromCharCode(parseInt(c.slice(1), 16)) : c[0] === 'u' && c.length > 1 ? String.fromCharCode(parseInt(c.slice(1), 16)) : /^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : ({ n: '\n', r: '\r', t: '\t', b: '\b', a: '\x07', f: '\f', v: '\v', e: '\x1b' })[c] || c);

// ---------- выпуск кода ----------
// Цена операций в тактах AVR: оценка, сверена с настоящей прошивкой (test/avr.mjs)
const isI = t => t.k === 'i' || t.k === 'b', isN = t => isI(t) || t.k === 'f' || t.k === 'd' || t.k === 'x' || t.k === 'L', isF = t => t.k === 'f' || t.k === 'd';
const wrap = (c, t) => t.k === 'b' ? `(${c}?1:0)` : t.b === 8 ? t.s ? `(${c}<<24>>24)` : `(${c}&255)` : t.b === 16 ? t.s ? `(${c}<<16>>16)` : `(${c}&65535)` : t.b === 32 ? t.s ? `(${c}|0)` : `(${c}>>>0)` : `Math.trunc(${c})`;
const TA = t => t.k === 'b' ? 'Uint8Array' : t.k === 'f' ? 'Float32Array' : t.k === 'd' ? 'Float64Array' : t.k === 'i' ? t.b === 64 ? 'Float64Array' : (t.s ? 'Int' : 'Uint') + t.b + 'Array' : null;
const SMUT = new Set(['trim', 'replace', 'toLowerCase', 'toUpperCase', 'remove', 'setCharAt', 'concat', 'reserve', 'push_back', 'clear', 'append']);
const SRET = { toCharArray: 'void', getBytes: 'void', length: 'int', size: 'int', charAt: 'char', indexOf: 'int', lastIndexOf: 'int', substring: 'String', toInt: 'long', toFloat: 'float', toDouble: 'double', equals: 'bool', equalsIgnoreCase: 'bool', startsWith: 'bool', endsWith: 'bool', compareTo: 'int', isEmpty: 'bool', c_str: 'lit', at: 'char', empty: 'bool', substr: 'String', find: 'int' };
const PRN = /^(print|println|concat|String|drawString|drawCentreString|drawRightString|send|publish|setText)$/;

// методы библиотек, которые пишут ответ в переданную переменную
const REFM = /^(readMeasurement|getDataReady(Status|Flag)|get|getMotion6|getAcceleration|getRotation|getEvent|getRawData|getRGB|getHSV)$/;
class Gen {
  constructor(ast, P, lib, avr) { Object.assign(this, { ast, P, lib, avr, int: I(avr ? 16 : 32, 1), cls: new Map(), fns: new Map(), glob: new Map(), sc: [], hoist: [], cost: 0, uid: 0, warn: [] }); }
  err(m, n) { throw new CppError(m, n?.line); }
  ty(s) { return s === 'lit' ? LIT : s ? this.P.types.get(s) || { ulong: I(32, 0), x: X }[s] || X : X; }
  find(n) { for (let i = this.sc.length - 1; i >= 0; i--) if (this.sc[i].has(n)) return this.sc[i].get(n); return null; }
  def(n, ty, x = {}) { const v = { c: 'v_' + n, ty, ...x }; this.sc[this.sc.length - 1].set(n, v); return v; }
  run() {
    const top = this.ast, out = []; this.sc = [new Map()];
    for (const d of top) { if (d.k === 'struct') this.regS(d); if (d.k === 'fn') { if (d.cls) { const c = this.cls.get(d.cls); if (!c) this.err(`нет класса «${d.cls}»`, d); c.m.push(d); } else this.fns.set(d.n, this.fns.has(d.n) ? (this.fns.get(d.n).over ||= [this.fns.get(d.n)], this.fns.get(d.n).over.push(d), this.fns.get(d.n)) : d); } }
    // кто из функций может ждать: циклы, delay и всё, что их зовёт
    const all = [...top.filter(d => d.k === 'fn'), ...[...this.cls.values()].flatMap(c => c.m.filter(m => m.k === 'fn'))];
    const wait = new Set(['$fn']); this.wait = wait;
    const info = all.map(f => { const calls = new Set(); let w = f.n === 'setup' || f.n === 'loop'; (function walk(n) { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (n.k === 'while' || n.k === 'do' || n.k === 'for' || n.k === 'of') w = true; if (n.k === 'call') { if (n.f.k === 'name') calls.add(n.f.n.split('::').pop()); else if (n.f.k === 'mem') calls.add('.' + n.f.n); else w = true; } if (n.k === 'lam') return; for (const k in n) if (k !== 'ty' && k !== 'line') walk(n[k]); })(f.body); return { f, calls, w }; });
    const L = this.lib; for (let ch = true; ch;) { ch = false; for (const x of info) { const key = (x.f.cls || x.f.inCls ? '.' : '') + x.f.n; if (x.f.n === '@' || wait.has(x.f)) continue; if (x.w || [...x.calls].some(c => wait.has(c) || (c[0] === '.' ? L.gen.has(c.slice(1)) : L.fns[c]?.g || wait.has('.' + c)) || (!this.fns.has(c) && !L.fns[c] && c[0] !== '.' && ![...this.cls.values()].some(k => k.m.some(m => m.n === c))))) { wait.add(x.f); if (!wait.has(key)) { wait.add(key); } ch = true; } } }
    for (const x of info) { const key = (x.f.cls || x.f.inCls ? '.' : '') + x.f.n; if (wait.has(key)) wait.add(x.f); }
    for (const d of top) {
      if (d.k === 'enum') out.push(this.enum_(d)); else if (d.k === 'struct') out.push(this.struct_(d));
      else if (d.k === 'var') { if (d.cls) { out.push(`C_${d.cls}.v_${d.n}=${this.initV(d)};`); continue; } const dup = this.sc[0].get(d.n); if (d.q?.extern && !d.init) continue; const v = this.def(d.n, d.ty); this.cost = 0; const c = this.initV(d); v.ty = d.ty; if (!dup) this.glob.set(d.n, v); out.push(`let ${v.c}=${c};`); }
      else if (d.k === 'fn' && !d.cls) this.sc[0].has(d.n) || this.def(d.n, { k: 'fn', ret: d.ty, f: d });
    }
    const names = new Map(); for (const d of top) if (d.k === 'fn' && !d.cls) { const k = (names.get(d.n) || 0) + 1; names.set(d.n, k); d.js = 'v_' + d.n + (k > 1 ? '$' + k : ''); }
    for (const d of top) if (d.k === 'fn' && !d.cls) out.push(this.fn(d));
    const g = [...this.glob].filter(([, v]) => isN(v.ty) && v.ty.k !== 'L' || v.ty.k === 's').map(([n, v]) => `${JSON.stringify(n)}:{get v(){return ${v.c}},set v(q){${v.c}=q}}`);
    return `"use strict";${this.hoist.join('')}\n${out.join('\n')}\nreturn{setup:${this.fns.has('setup') ? 'v_setup' : 'null'},loop:${this.fns.has('loop') ? 'v_loop' : 'null'},vars:{${g.join(',')}}};`;
  }
  regS(d) { const c = { n: d.n, base: d.base, f: new Map(), m: [], d }; for (const m of d.m) { if (m.k === 'var') c.f.set(m.n, m); if (m.k === 'fn') { m.inCls = d.n; c.m.push(m); } if (m.k === 'struct') this.regS(m); } this.cls.set(d.n, c); return c; }
  enum_(d) { let prev = null; return d.a.map(([n, e], i) => { const nm = d.sc ? d.n + '::' + n : n, c = 'v_' + nm.replace(/::/g, '__'); this.sc[this.sc.length - 1].set(nm, { c, ty: d.sc ? { ...d.ty, en: d.n } : d.ty, k: 1 }); if (d.n && !d.sc) this.sc[this.sc.length - 1].set(d.n + '::' + n, { c, ty: d.ty, k: 1 }); const v = e ? this.ex(e).c : prev ? prev + '+1' : '0'; prev = c; return `const ${c}=${v};`; }).join(''); }
  member(cn, n) { for (let c = this.cls.get(cn); c; c = this.cls.get(c.base)) { if (c.f.has(n)) return { ty: c.f.get(n).ty, stat: c.f.get(n).q?.static, cn: c.n }; const m = c.m.find(x => x.n === n); if (m) return { fn: m, cn: c.n }; } return null; }
  struct_(d) {
    const c = this.cls.get(d.n) || this.regS(d), out = [];
    for (const m of d.m) { if (m.k === 'struct') out.push(this.struct_(m)); if (m.k === 'enum') out.push(this.enum_(m)); }
    const ext = d.base && this.cls.has(d.base) ? ` extends C_${d.base}` : ''; const sv = this.inC; this.inC = d.n; let s = `class C_${d.n}${ext}{constructor(...a){${ext ? 'super($NC);' : ''}`; const st = [];
    for (const m of c.f.values()) { const i = this.initV(m); if (m.q?.static) st.push(`C_${d.n}.v_${m.n}=${i};`); else s += `this.v_${m.n}=${i};`; }
    const ct = c.m.filter(m => m.n === '@'); s += ct.length ? `if(a[0]!==$NC)this.$init(...a);` : ''; s += '}';
    if (ct.length) { s += '$init(...a){'; ct.sort((a, b) => b.ps.length - a.ps.length); ct.forEach((f, i) => { const min = f.ps.filter(p => !p.d).length; s += `${ct.length > 1 && i < ct.length - 1 ? `if(a.length>=${min}&&a.length<=${f.ps.length})` : ''}{this.$c${i}(...a);return;}`; }); s += '}'; ct.forEach((f, i) => { s += this.method(f, `$c${i}`, d); }); }
    for (const m of c.m) if (m.n !== '@' && m.n !== '~') s += this.method(m, 'v_' + m.n, d);
    s += `$copy(){const o=Object.create(Object.getPrototypeOf(this));for(const k in this)o[k]=$cl(this[k]);return o}}`; this.inC = sv; return out.join('') + s + st.join('') ;
  }
  method(f, name, d) { this.sc.push(new Map()); const ps = this.ps(f); const ini = (f.ini || []).map(x => { const m = this.member(d.n, x.n); if (!m) { const b = x.n === d.base; return b ? `super.$init?.(${x.a.map(e => this.ex(e).c).join(',')});` : ''; } return `this.v_${x.n}=${m.ty.k === 'L' || m.ty.k === 'c' ? this.make(m.ty, x.a) : x.a.length ? this.to(this.ex(x.a[0]), m.ty) : 0};`; }).join(''); const g = f.n !== '@' && this.wait.has(f), o = this.cur; this.cur = { f, g }; const b = this.stmt(f.body); this.cur = o; this.sc.pop(); return `${f.stat ? 'static ' : ''}${g ? '*' : ''}${name}(${ps}){${ini}${b}}`; }
  ps(f) { return f.ps.map(p => { const v = this.def(p.n, p.ty, p.ref ? { ref: 1 } : {}); return v.c + (p.d ? '=' + this.to(this.ex(p.d), p.ty) : ''); }).join(','); }
  fn(f) { this.sc.push(new Map()); const ps = this.ps(f), g = this.wait.has(f); this.cur = { f, g }; const b = this.stmt(f.body); this.sc.pop(); return `function${g ? '*' : ''} ${f.js}(${ps})${b}`; }
  // начальное значение по типу
  zero(t) { if (isI(t) || isF(t)) return '0'; if (t.k === 's') return '""'; if (t.k === 'a') { if (t.n === null) return '[]'; const n = this.ex(t.n).c, A = TA(t.of); return A ? `new ${A}(${n})` : `Array.from({length:${n}},()=>${this.zero(t.of)})`; } if (t.k === 'c' || t.k === 'L') return this.make(t, []); return 'null'; }
  make(t, a) {
    if (t.k === 'c') return `new C_${t.name}(${a.map((e, i) => { const x = this.ex(e), ps = this.cls.get(t.name)?.m.filter(m => m.n === '@').find(m => m.ps.length >= a.length)?.ps[i]; return ps ? this.to(x, ps.ty) : x.c; }).join(',')})`;
    if (t.k === 'L') return `$T.make(${JSON.stringify(t.name)},[${a.map(e => this.arg(e, '')).join(',')}]${t.args ? ',' + JSON.stringify(t.args.map(x => x.k)) : ''})`;
    if (t.k === 's') return a.length ? this.str(a) : '""'; return a.length ? this.to(this.ex(a[0]), t) : this.zero(t);
  }
  str(a) { const x = this.ex(a[0]); if (a.length > 1) { const b = this.ex(a[1]).c; return isF(x.ty) ? `$S.fix(${x.c},${b})` : `$S.num(${x.c},${b})`; } return this.to(x, S); }
  initV(d) {
    const t = d.ty; if (d.ctor) return d.ctor.length || t.k === 'L' || t.k === 'c' ? this.make(t, d.ctor) : this.zero(t);
    if (!d.init) return this.zero(t); return this.initT(t, d.init, d);
  }
  initT(t, e, d) {
    if (e.k === 'list') {
      if (t.k === 'a') { const A = TA(t.of), els = e.a.map(x => this.initT(t.of, x)); if (t.n === null && d) d.ty = { ...t, cnt: els.length }; const n = t.n === null ? els.length : this.ex(t.n).c; return A ? t.n === null ? `${A}.of(${els.join(',')})` : `$fill(new ${A}(${n}),[${els.join(',')}])` : t.n === null ? `[${els.join(',')}]` : `$pad([${els.join(',')}],${n},()=>${this.zero(t.of)})`; }
      if (t.k === 'c') { const c = this.cls.get(t.name); if (c.m.some(m => m.n === '@')) return this.make(t, e.a); const fs = [...c.f.values()].filter(f => !f.q?.static); return `$set(new C_${t.name}(),{${e.a.map((x, i) => { const f = x.field ? c.f.get(x.field) : fs[i]; if (!f) this.err('лишнее значение в списке', e); return `v_${f.n}:${this.initT(f.ty, x)}`; }).join(',')}})`; }
      if (t.k === 'L') return this.make(t, e.a.length && t.name === 'vector' ? [e] : e.a); return e.a.length ? this.initT(t, e.a[0]) : this.zero(t);
    }
    if (t.k === 'a' && e.k === 'str') return `$cb(${JSON.stringify(e.v)},${t.n === null ? 0 : this.ex(t.n).c})`;
    const x = this.ex(e); if (t.k === 'x' && d) { d.ty = x.ty.lit ? LIT : x.ty; return x.c; }
    return this.to(x, t, 1);
  }
  // приведение типа
  to(x, t, copy) {
    const f = x.ty, c = x.c; if (t.k === 'x' || t.k === 'v') return c;
    if (t.k === 'b') return f.k === 'b' && !/[=<>!&|]/.test(c) ? c : `(${c}?1:0)`;
    if (t.k === 'i') { if (f.k === 'b') return `+(${c})`; if (f.k === 'i' && (f.b < t.b && (!f.s || t.s) || f.b === t.b && f.s === t.s)) return c; if (x.num !== undefined) { const v = Math.trunc(x.num), lo = t.s ? -(2 ** (t.b - 1)) : 0; if (v >= lo && v < lo + 2 ** t.b) return String(v); } if (f.k === 'p') return `$T.n(${c})`; return wrap(c, t); }
    if (t.k === 'f') return f.k === 'f' ? c : x.num !== undefined ? String(Math.fround(x.num)) : `Math.fround(${c})`; if (t.k === 'd') return f.k === 'b' ? `+(${c})` : c;
    if (t.k === 's') { if (f.k === 's' || f.lit) return c; if (f.ch) return `String.fromCharCode(${c}&255)`; if (f.k === 'p' || f.k === 'a') return `$S.c(${c})`; if (isF(f)) return `$S.fix(${c},2)`; if (isI(f)) return `String(+(${c}))`; return `$S.any(${c})`; }
    if (t.k === 'p') { if (f.lit && t.to.k === 'i') return t.lit ? c : `$p(${c})`; if (f.k === 'a') return `new $P(${c},0)`; if (f.k === 's') return `$p(${c})`; return x.num === 0 ? 'null' : c; }
    if (t.k === 'c') return copy && f.k === 'c' && !/^new /.test(c) ? `${c}.$copy()` : c;
    return c;
  }
  arg(e, name, cl) { if (REFM.test(name) && !/^Pref/.test(cl || '') && e.k !== 'list' && e.k !== 'num') { const x = this.ex(e); if (x.lv && isN(x.ty)) return `new $R(()=>${x.c},q=>{${x.c}=q})`; } if (e.k === 'list') return `[${e.a.map(x => this.arg(x, name)).join(',')}]`; const x = this.ex(e); if (PRN.test(name)) { if (x.ty.ch) return `new $Ch(${x.c})`; if (isF(x.ty)) return `new $Fl(${x.c})`; if (x.ty.k === 'b') return `+(${x.c})`; } return x.ty.k === 'b' ? `+(${x.c})` : x.c; }
  tick(n) { this.cost += n; }
  flush() { const c = this.cost; this.cost = 0; return c ? `$T.u+=${this.avr ? (c / 34).toFixed(3) : (c / 1400).toFixed(5)};` : ''; }
  // операторы
  stmt(s) {
    if (!s) return ';';
    switch (s.k) {
      case 'block': { this.sc.push(new Map()); let r = '{'; for (const x of s.a) r += this.stmt(x); this.sc.pop(); return r + '}'; }
      case 'loc': return s.a.map(d => d.k === 'struct' ? (this.regS(d), this.struct_(d)) : d.k === 'enum' ? this.enum_(d) : d.k === 'var' ? this.stmt({ k: 'decl', l: [d] }) : '').join('');
      case 'decl': { let r = ''; for (const d of s.l) { this.tick(3); if (d.q?.static) { const c = `s_${d.n}_${++this.uid}`; const i = this.initV(d); const lz = /v_|this|\$T/.test(i); this.hoist.push(lz ? `let ${c},${c}$;` : `let ${c}=${i};`); this.sc[this.sc.length - 1].set(d.n, { c, ty: d.ty }); if (lz) r += `if(!${c}$){${c}$=1;${c}=${i};}`; continue; } if (d.ref && d.init) { const x = this.ex(d.init); if (isN(x.ty) && x.ty.k !== 'L' || x.ty.k === 's') { const v = this.def(d.n, d.ty.k === 'x' ? x.ty : d.ty, { ref: 1 }); r += `const ${v.c}=${this.box(x)};`; continue; } const v = this.def(d.n, x.ty); r += `let ${v.c}=${x.c};`; continue; } const i = this.initV(d), v = this.def(d.n, d.ty); r += `let ${v.c}=${i};`; } return r + this.flush(); }
      case 'ex': { const x = this.ex(s.e), c = this.flush(); return c + x.c + ';'; }
      case 'if': { const c = this.cnd(s.c), t = (this.tick(3), this.flush()); return `${t}if(${c}){${this.stmt(s.a)}}${s.b ? `else{${this.stmt(s.b)}}` : ''}`; }
      case 'while': { const c = this.cnd(s.c); this.tick(4); const t = this.flush(); return `while(${c}){${t}if($T.u>=$T.h)yield;${this.stmt(s.a)}}`; }
      case 'do': { const b = this.stmt(s.a), c = this.cnd(s.c); this.tick(4); return `do{${this.flush()}if($T.u>=$T.h)yield;${b}}while(${c});`; }
      case 'for': { this.sc.push(new Map()); const i = s.i ? this.stmt(s.i) : '', c = s.c ? this.cnd(s.c) : '', u = s.u ? this.ex(s.u).c : ''; this.tick(4); const t = this.flush(), b = this.stmt(s.a); this.sc.pop(); return `{${i}for(;${c};${u}){${t}if($T.u>=$T.h)yield;${b}}}`; }
      case 'of': { this.sc.push(new Map()); const o = this.ex(s.o), el = o.ty.k === 'a' || o.ty.k === 'p' ? o.ty.of || o.ty.to : o.ty.k === 's' ? CH : X, t = s.ty.k === 'x' ? el : s.ty; if (s.ref && isN(el) && el.k !== 'L') { const v = this.def(s.n, t, { ref: 1 }); const b = this.stmt(s.a); this.sc.pop(); return `{const $a${++this.uid}=${o.c};for(let $i=0;$i<$a${this.uid}.length;$i++){const $k=$i,$q=$a${this.uid};const ${v.c}={get v(){return $q[$k]},set v(z){$q[$k]=z}};$T.u+=.5;if($T.u>=$T.h)yield;${b}}}`; } const v = this.def(s.n, t), b = this.stmt(s.a); this.sc.pop(); return `for(let ${v.c} of $it(${o.c})){$T.u+=.5;if($T.u>=$T.h)yield;${b}}`; }
      case 'switch': { const c = this.ex(s.c).c; this.tick(6); let r = `${this.flush()}switch(${c}){`; this.sc.push(new Map()); for (const x of s.a) r += x.k === 'case' ? x.v ? `case ${this.ex(x.v).c}:` : 'default:' : this.stmt(x); this.sc.pop(); return r + '}'; }
      case 'return': { if (!s.e) return this.flush() + 'return;'; const t = this.cur.f.ty, c = this.initT(t, s.e); return this.flush() + `return ${c};`; }
      case 'break': return 'break;'; case 'continue': return 'continue;';
    }
    this.err('оператор не поддерживается', s);
  }
  cnd(e) { const x = this.ex(e); return x.ty.k === 'L' ? `$T.ok(${x.c})` : x.c; }
  box(x) { return `{get v(){return ${x.c}},set v(q){${x.c}=q}}`; }
  // обычные арифметические преобразования
  common(a, b) { if (a.k === 'x' || a.k === 'L' || a.k === 'v') a = F8; if (b.k === 'x' || b.k === 'L' || b.k === 'v') b = F8; if (a.k === 'd' || b.k === 'd') return F8; if (a.k === 'f' || b.k === 'f') return F4; const m = this.int.b, p = t => t.k === 'b' || t.b < m ? this.int : t, A = p(a), C = p(b); return A.b === C.b ? I(A.b, A.s && C.s ? 1 : 0) : A.b > C.b ? I(A.b, A.s) : I(C.b, C.s); }
  arith(o, a, b, n) {
    if (a.ty.k === 's' || b.ty.k === 's') { if (o === '+') return { c: `(${this.to(a, S)}+${this.to(b, S)})`, ty: S }; if (/[=<>]/.test(o)) { const q = { '==': '===', '!=': '!==' }[o] || o; return { c: `(${this.to(a, S)}${q}${this.to(b, S)})`, ty: B }; } this.err(`действие «${o}» со строками невозможно`, n); }
    const pa = a.ty.k === 'p' || a.ty.k === 'a', pb = b.ty.k === 'p' || b.ty.k === 'a';
    if (pa || pb || a.c === 'null' || b.c === 'null' || a.ty.k === 'fn' || b.ty.k === 'fn') { if (o === '+' || o === '-') { if (pa && !pb) return { c: `${this.to(a, ptr(a.ty.to || a.ty.of))}.add(${o === '-' ? '-' : ''}(${b.c}))`, ty: ptr(a.ty.to || a.ty.of) }; if (pb && !pa) return { c: `${this.to(b, ptr(b.ty.to || b.ty.of))}.add(${a.c})`, ty: ptr(b.ty.to || b.ty.of) }; return { c: `$T.pd(${a.c},${b.c})`, ty: this.int }; } return { c: `$T.pc(${JSON.stringify(o)},${a.c},${b.c})`, ty: B }; }
    const t = this.common(a.ty, b.ty), A = `${this.to(a, t)}`, C = `${this.to(b, t)}`, L = isF(t), w = t.b > 16;
    this.tick(L ? o === '/' ? 500 : o === '*' ? 150 : 110 : o === '/' || o === '%' ? w ? 600 : 220 : o === '*' ? w ? 70 : 12 : w ? 6 : 3);
    switch (o) {
      case '==': return { c: `(${A}===${C})`, ty: B }; case '!=': return { c: `(${A}!==${C})`, ty: B }; case '<': case '>': case '<=': case '>=': return { c: `(${A} ${o} ${C})`, ty: B };
      case '+': case '-': return L ? { c: t.k === 'f' ? `Math.fround(${A}${o}${/^[-+]/.test(C) ? `(${C})` : C})` : `(${A}${o}${/^[-+]/.test(C) ? `(${C})` : C})`, ty: t } : { c: wrap(`(${A}${o}${/^[-+]/.test(C) ? `(${C})` : C})`, t), ty: t };
      case '*': return L ? { c: t.k === 'f' ? `Math.fround(${A}*${C})` : `(${A}*${C})`, ty: t } : { c: t.b === 32 ? t.s ? `Math.imul(${A},${C})` : `(Math.imul(${A},${C})>>>0)` : wrap(`(${A}*${C})`, t), ty: t };
      case '/': return L ? { c: t.k === 'f' ? `Math.fround(${A}/${C})` : `(${A}/${C})`, ty: t } : { c: `$T.div(${A},${C})`, ty: t };
      case '%': if (L) this.err('остаток «%» бывает только у целых чисел', n); return { c: `$T.mod(${A},${C})`, ty: t };
      case '&': case '|': case '^': return L && (isF(a.ty) || isF(b.ty)) ? this.err(`«${o}» с дробными числами невозможно`, n) : t.b === 64 ? { c: `$T.b64(${JSON.stringify(o)},${A},${C})`, ty: t } : L ? { c: `(${A} ${o} ${C})`, ty: this.int } : { c: wrap(`(${A} ${o} ${C})`, t), ty: t };
    }
    this.err(`действие «${o}» не поддерживается`, n);
  }
  lval(x, n) { if (!x.lv) this.err('сюда нельзя записать значение', n); return x; }
  setx(x, v) { return x.set ? x.set(v) : `(${x.c}=${v})`; }
  ex(e) {
    switch (e.k) {
      case 'num': return { c: e.v < 0 || Object.is(e.v, -0) ? `(${e.v})` : String(e.v), ty: e.ty, num: e.v };
      case 'str': return { c: JSON.stringify(e.v), ty: LIT }; case 'null': return { c: 'null', ty: ptr(V) }; case 'this': return { c: 'this', ty: this.inC ? ptr({ k: 'c', name: this.inC }) : X };
      case 'name': return this.name(e);
      case 'comma': { const a = this.ex(e.a), b = this.ex(e.b); return { c: `(${a.c},${b.c})`, ty: b.ty }; }
      case 'tern': { const c = this.cnd(e.c), a = this.ex(e.a), b = this.ex(e.b); this.tick(3); const t = a.ty.k === 's' || b.ty.k === 's' ? S : isN(a.ty) && isN(b.ty) ? a.ty.k === b.ty.k && a.ty.b === b.ty.b && a.ty.s === b.ty.s ? a.ty : this.common(a.ty, b.ty) : a.ty.k === 'p' && a.ty.lit && b.ty.k === 'p' ? b.ty : a.ty; return { c: `(${c}?${this.to(a, t)}:${this.to(b, t)})`, ty: t }; }
      case 'bin': {
        if (e.o === '&&' || e.o === '||') { const a = this.cnd(e.a), b = this.cnd(e.b); this.tick(3); return { c: `((${a})${e.o}(${b})?true:false)`, ty: B }; }
        const a = this.ex(e.a), b = this.ex(e.b);
        if (e.o === '<<' || e.o === '>>') { if (a.ty.k === 'L') return { c: `$T.shl(${a.c},${this.arg(e.b, 'print')})`, ty: a.ty }; const t = this.common(a.ty, this.int), t2 = a.ty.k === 'i' && a.ty.b >= this.int.b ? a.ty : this.int; this.tick(12); return { c: `$T.sh(${JSON.stringify(e.o)},${a.c},${b.c},${t2.b},${t2.s})`, ty: t2 }; }
        return this.arith(e.o, a, b, e);
      }
      case 'un': {
        if (e.o === '&') { if (e.a.k === 'ix') { const a = this.ex(e.a.a), i = this.ex(e.a.i).c; if (a.ty.k === 'a') return { c: `new $P(${a.c},${i})`, ty: ptr(a.ty.of) }; if (a.ty.k === 'p') return { c: `${a.c}.add(${i})`, ty: a.ty }; } const x = this.ex(e.a); if (x.ty.k === 'a') return { c: `new $P(${x.c},0)`, ty: ptr(x.ty.of) }; if (x.ty.k === 'fn') return x; if (x.ty.k === 'c' || x.ty.k === 'L') return { c: x.c, ty: ptr(x.ty) }; return { c: `new $R(()=>${x.c},q=>{${this.setx(x, 'q')}},${JSON.stringify(TA(x.ty))})`, ty: ptr(x.ty) }; }
        const a = this.ex(e.a);
        if (e.o === '*') { if (a.ty.k === 'a') return { c: `${a.c}[0]`, ty: a.ty.of, lv: 1 }; if (a.ty.k === 'p') { if (a.ty.to.k === 'c' || a.ty.to.k === 'L') return { c: `$o(${a.c})`, ty: a.ty.to, lv: 1 }; const p = this.to(a, a.ty); return { c: `${p}.get(0)`, ty: a.ty.to, lv: 1, set: v => `${p}.put(0,${v})` }; } return { c: `${a.c}.get(0)`, ty: X, lv: 1, set: v => `${a.c}.put(0,${v})` }; }
        this.tick(3); if (e.o === '!') return { c: `(!${a.ty.k === 'L' ? `$T.ok(${a.c})` : `(${a.c})`})`, ty: B }; if (e.o === '+') return a;
        const t = this.common(a.ty, this.int); if (e.o === '-') { if (a.num !== undefined) return { c: `(${-a.num})`, ty: t, num: -a.num }; return { c: isF(t) ? `(-(${a.c}))` : wrap(`(-(${a.c}))`, t), ty: t }; } return { c: wrap(`(~(${a.c}))`, t), ty: t };
      }
      case 'inc': { const x = this.lval(this.ex(e.a), e); this.tick(4); if (x.ty.k === 'p') { const o = e.o === '++' ? 1 : -1; return { c: e.pre ? this.setx(x, `${this.to(x, x.ty)}.add(${o})`) : `$T.post(${x.c},q=>${this.setx(x, `q.add(${o})`)})`, ty: x.ty }; } const o = e.o[0], n = this.to({ c: `(${x.c}${o}1)`, ty: { k: 'i', b: 64, s: 1 } }, x.ty.k === 'x' ? F8 : x.ty); if (e.pre) return { c: this.setx(x, n), ty: x.ty, lv: 1 }; const t = this.common(x.ty, this.int); return { c: `(${this.setx(x, n)},${this.to({ c: `(${x.c}${o === '+' ? '-' : '+'}1)`, ty: { k: 'i', b: 64, s: 1 } }, x.ty.k === 'x' ? F8 : x.ty)})`, ty: x.ty }; }
      case 'set': {
        const a = this.lval(this.ex(e.a), e); this.tick(4);
        if (e.o === '=') { if (a.ty.k === 'L') { return { c: this.setx(a, e.b.k === 'list' ? this.make(a.ty, e.b.a) : this.ex(e.b).c), ty: a.ty }; } return { c: this.setx(a, this.initT(a.ty, e.b)), ty: a.ty, lv: 1 }; }
        const o = e.o.slice(0, -1), b = this.ex(e.b); let r; if (o === '<<' || o === '>>') { const t2 = a.ty.b >= this.int.b ? a.ty : this.int; r = { c: `$T.sh(${JSON.stringify(o)},${a.c},${b.c},${t2.b},${t2.s})`, ty: t2 }; } else if (a.ty.k === 'L') return { c: `$T.opset(${JSON.stringify(o)},${a.c},${b.c})`, ty: a.ty }; else r = this.arith(o, a, b, e); return { c: this.setx(a, this.to(r, a.ty)), ty: a.ty, lv: 1 };
      }
      case 'cast': { const a = this.ex(e.a); if (e.ty.k === 'p') { if (isI(a.ty) && a.num === undefined) return { c: a.c, ty: e.ty }; if (a.ty.k === 'p' || a.ty.k === 'a') { const p = this.to(a, ptr(a.ty.to || a.ty.of)), A = TA(e.ty.to), f = a.ty.to || a.ty.of; if (a.ty.lit && e.ty.to.k === 'i' && e.ty.to.ch) return a; return A && !(f.k === 'i' && f.b === e.ty.to.b) ? { c: `$T.view(${p},${A})`, ty: e.ty } : { c: p, ty: e.ty }; } return { c: a.c, ty: e.ty }; } return { c: this.to(a, e.ty), ty: e.ty }; }
      case 'mk': return { c: e.a.length === 1 && e.a[0].k === 'list' ? this.initT(e.ty, e.a[0]) : this.make(e.ty, e.a), ty: e.ty };
      case 'new': return { c: this.make(e.ty, e.a), ty: ptr(e.ty) }; case 'newa': return { c: `new $P(${this.zero(e.ty)},0)`, ty: ptr(e.ty.of) };
      case 'size': { if (e.ty) return { c: this.size(e.ty), ty: I(this.int.b, 0) }; const x = this.ex(e.e); return { c: x.ty.k === 'a' ? `$T.szof(${x.c},${this.size(x.ty.of)})` : x.ty.lit ? `(${x.c}.length+1)` : this.size(x.ty), ty: I(this.int.b, 0) }; }
      case 'lam': { const sv = this.cost, cu = this.cur; this.cost = 0; this.cur = { f: { ty: e.ret }, g: 1 }; this.sc.push(new Map()); const p = this.ps(e), b = this.stmt(e.body); this.sc.pop(); this.cost = sv; this.cur = cu; return { c: this.inC ? `((self)=>function*(${p})${b}.bind(self))(this)`.replace(/function\*(.*)\.bind\(self\)\)\(this\)$/s, '(function*$1).bind(self))(this)') : `(function*(${p})${b})`, ty: { k: 'fn', ret: e.ret } }; }
      case 'ix': {
        const a = this.ex(e.a), i = this.ex(e.i); this.tick(5);
        if (a.ty.k === 's' || a.ty.lit) return { c: `$S.at(${a.c},${i.c})`, ty: CH, lv: a.lv, set: v => this.setx(a, `$S.setCharAt(${a.c},${i.c},${v})`) };
        if (a.ty.k === 'a') return { c: `${a.c}[$T.ix(${a.c},${i.c},${e.line || 0})]`, ty: a.ty.of, lv: 1 };
        if (a.ty.k === 'p') return { c: `${a.c}.get(${i.c})`, ty: a.ty.to, lv: 1, set: v => `${a.c}.put(${i.c},${v})` };
        return { c: `$T.at(${a.c},${i.c})`, ty: a.ty.args ? this.targ(a.ty) : X, lv: 1, set: v => `$T.atput(${a.c},${i.c},${v})` };
      }
      case 'mem': {
        const a = this.ex(e.a), t = e.arrow && a.ty.k === 'p' ? a.ty.to : a.ty, o = e.arrow && a.ty.k === 'p' && t.k === 'c' && a.c !== 'this' ? `$o(${a.c})` : a.c; this.tick(2);
        if (t.k === 'c') { const m = this.member(t.name, e.n); if (!m) this.err(`у «${t.name}» нет «${e.n}»`, e); return { c: `${o}.v_${e.n}`, ty: m.fn ? { k: 'fn', ret: m.fn.ty, f: m.fn } : m.ty, lv: 1 }; }
        return { c: `${o}.${e.n}`, ty: X, lv: 1 };
      }
      case 'call': return this.call(e);
      case 'list': return { c: `[${e.a.map(x => this.ex(x).c).join(',')}]`, ty: X };
    }
    this.err('выражение не поддерживается', e);
  }
  targ(t) { const a = t.args; return t.name === 'map' ? a[1] : a[0]; }
  size(t) { return t.k === 'b' ? '1' : t.k === 'i' ? String(t.b / 8) : t.k === 'f' ? '4' : t.k === 'd' ? '8' : t.k === 'p' || t.k === 'fn' ? this.avr ? '2' : '4' : t.k === 's' ? this.avr ? '6' : '16' : t.k === 'a' ? t.n ? `(${this.ex(t.n).c}*${this.size(t.of)})` : `(${t.cnt || 0}*${this.size(t.of)})` : t.k === 'c' ? '(' + ([...this.cls.get(t.name).f.values()].map(f => this.size(f.ty)).join('+') || '1') + ')' : '4'; }
  name(e) {
    const n = e.n, v = this.find(n); if (v) { this.tick(v.k ? 0 : 1 + (v.ty.b || 32) / 16); return v.ref ? { c: v.c + '.v', ty: v.ty, lv: 1 } : { c: v.ty.f && v.ty.f.js || v.c, ty: v.ty, lv: !v.k }; }
    if (this.inC) { const m = this.member(this.inC, n); if (m) return m.stat ? { c: `C_${m.cn}.v_${n}`, ty: m.ty, lv: 1 } : m.fn ? { c: `this.v_${n}.bind(this)`, ty: { k: 'fn', ret: m.fn.ty, f: m.fn, self: 1 } } : { c: 'this.v_' + n, ty: m.ty, lv: 1 }; }
    if (n.includes('::')) { const [c, f] = n.split('::'); if (this.cls.has(c)) { const m = this.member(c, f); if (m) return { c: `C_${c}.v_${f}`, ty: m.fn ? { k: 'fn', ret: m.fn.ty, f: m.fn } : m.ty, lv: 1 }; } const k = this.lib.consts[f] ?? this.lib.consts[n]; if (k !== undefined) return { c: JSON.stringify(k), ty: this.int, num: k }; return { c: `$T.stat(${JSON.stringify(n)})`, ty: X }; }
    const L = this.lib; if (n in L.consts) { const k = L.consts[n]; return { c: JSON.stringify(k), ty: typeof k === 'number' ? Number.isInteger(k) ? I(k > 32767 || !this.avr ? 32 : 16, 1) : F4 : LIT, num: typeof k === 'number' ? k : undefined }; }
    if (L.objs[n]) return { c: `$T.obj.${n}`, ty: { k: 'L', name: L.objs[n] }, lv: 1 }; if (L.regs?.has(n)) return { c: `$T.reg.${n}`, ty: I(8, 0), lv: 1 }; if (L.fns[n]) return { c: `$T.f.${n}`, ty: { k: 'fn', ret: this.ty(L.fns[n].t) } };
    this.err(`имя «${n}» нигде не объявлено`, e);
  }
  call(e) {
    const f = e.f; this.tick(8);
    if (f.k === 'name') {
      const n = f.n, v = this.find(n); let d = this.fns.get(n);
      if (d && !(v && v.ty.k === 'fn' && !v.ty.f)) { if (d.over) { const xs = e.a.map(a => this.ex(a).ty); d = d.over.filter(o => o.ps.length >= e.a.length && o.ps.filter(p => !p.d).length <= e.a.length).sort((a, b) => sc(b) - sc(a))[0] || d; function sc(o) { return xs.reduce((s, t, i) => s + (o.ps[i].ty.k === t.k ? 2 : isN(o.ps[i].ty) && isN(t) ? 1 : 0), 0); } } return this.ucall(d, d.js || 'v_' + n, e); }
      if (v) return { c: `(yield* $T.call(${v.ref ? v.c + '.v' : v.c},[${e.a.map(a => this.arg(a, '')).join(',')}]))`, ty: v.ty.ret || X };
      if (this.inC) { const m = this.member(this.inC, n); if (m?.fn) return this.ucall(m.fn, 'this.v_' + n, e); if (m) return { c: `(yield* $T.call(this.v_${n},[${e.a.map(a => this.ex(a).c).join(',')}]))`, ty: m.ty.ret || X }; }
      if (n.includes('::')) { const [c, k] = n.split('::'); const m = this.cls.has(c) && this.member(c, k); if (m?.fn) return this.ucall(m.fn, m.fn.stat ? `C_${c}.v_${k}` : `super.v_${k}`, e); }
      if (n === 'F' || n === 'PSTR' || n === 'FPSTR') return this.ex(e.a[0]);
      if (/^(min|max|abs|labs|llabs|constrain|sq|round)$/.test(n)) { const x = e.a.map(a => this.ex(a)); let t = x.map(a => a.ty).reduce((a, b) => this.common(a, b)); this.tick(isF(t) ? 120 : 8); if (n === 'round') return { c: `$T.f.round(${x[0].c})`, ty: I(32, 1) }; const c = `$T.f.${n}(${x.map(a => this.to(a, t)).join(',')})`; return { c: n === 'sq' && isI(t) ? wrap(c, t) : c, ty: t }; }
      const L = this.lib.fns[n]; if (!L) this.err(`функция «${n}» не найдена: её нет в скетче и в моделируемых библиотеках`, e);
      const a = e.a.map((q, i) => L.ps?.[i] ? this.to(this.ex(q), this.ty(L.ps[i])) : this.arg(q, /printf/.test(n) ? '' : n)); this.tick((L.cy || 0) * 2.1); return { c: L.g ? `(yield* $T.f.${n}(${a.join(',')}))` : `$T.f.${n}(${a.join(',')})`, ty: this.ty(L.t) };
    }
    if (f.k === 'mem') {
      const a = this.ex(f.a), t = f.arrow && a.ty.k === 'p' ? a.ty.to : a.ty;
      if (t.k === 's' || t.lit) { const x = e.a.map((q, i) => { const r = this.ex(q); return f.n === 'concat' || f.n === 'append' || f.n === 'push_back' || f.n === 'replace' || /equals|With|indexOf|IndexOf|compare|find/.test(f.n) && i === 0 ? this.to(r, S) : r.c; }); this.tick(60); if (SMUT.has(f.n)) { if (!a.lv) this.err(`.${f.n}() нужна переменная String`, e); return { c: this.setx(a, `$S.${f.n}(${[a.c, ...x].join(',')})`), ty: B }; } if (!SRET[f.n]) this.err(`у String нет «${f.n}»`, e); return { c: `$S.${f.n}(${[a.c, ...x].join(',')})`, ty: this.ty(SRET[f.n]) }; }
      if (t.k === 'c') { const m = this.member(t.name, f.n); if (!m) this.err(`у «${t.name}» нет «${f.n}»`, e); const o = f.arrow && a.c !== 'this' ? `$o(${a.c})` : a.c; if (m.fn) return this.ucall(m.fn, `${o}.v_${f.n}`, e); return { c: `(yield* $T.call(${o}.v_${f.n},[${e.a.map(q => this.ex(q).c).join(',')}]))`, ty: m.ty.ret || X }; }
      const L = this.lib.classes[t.name]?.ret?.[f.n]; const c = `${a.c}.${f.n}(${e.a.map(q => this.arg(q, f.n, t.name)).join(',')})`; this.tick(20);
      if (t.k === 'L' && !this.lib.has(t.name, f.n)) this.err(`у библиотеки ${t.name} пока не моделируется «${f.n}»`, e);
      const rt = t.args && /^(at|front|back)$/.test(f.n) ? this.targ(t) : this.ty(L);
      return { c: this.lib.gen.has(f.n) ? `(yield* $T.g(${c}))` : c, ty: rt, lv: 0 };
    }
    const x = this.ex(f); return { c: `(yield* $T.call(${x.c},[${e.a.map(a => this.ex(a).c).join(',')}]))`, ty: x.ty.ret || X };
  }
  ucall(d, c, e) {
    const min = d.ps.filter(p => !p.d).length; if (e.a.length < min || e.a.length > d.ps.length) this.err(`функции «${d.n}» нужно ${min === d.ps.length ? min : min + '–' + d.ps.length} знач., передано ${e.a.length}`, e);
    const a = e.a.map((q, i) => { const p = d.ps[i]; if (q.k === 'list') return this.initT(p.ty, q); const x = this.ex(q); if (p.ref) return x.lv ? this.box(x) : `{v:${this.to(x, p.ty)}}`; return this.to(x, p.ty, p.ty.k === 'c'); }).join(','); this.tick(10 + 4 * e.a.length);
    return { c: this.wait.has(d) ? `(yield* ${c}(${a}))` : `${c}(${a})`, ty: d.ty.tp ? (i => i < 0 ? d.ty : this.ex(e.a[i]).ty)(d.ps.findIndex(p => p.ty.tp)) : d.ty };
  }
}

// Готовая программа: make($T, помощники) → { setup, loop, vars }
export function compile(src, lib, { avr = true, defs = {} } = {}) {
  const { text, inc, raws } = preprocess(src, { ...lib.defs, ...defs });
  const P = new Parser(lex(text), lib, avr); P.raws = raws; const ast = P.program(), G = new Gen(ast, P, lib, avr), js = G.run();
  if (!G.fns.has('setup') && !G.fns.has('loop')) throw new CppError('в скетче нет setup() и loop()');
  return { js, inc, make: toFn(['$T', '$P', '$R', '$S', '$Ch', '$Fl', '$p', '$o', '$cb', '$fill', '$pad', '$set', '$cl', '$it', '$NC'], js) };
}
// Страница может запрещать new Function: тогда тот же код ставится обычным встроенным скриптом
function toFn(args, body) {
  try { return new Function(...args, body); } catch (e) {
    if (e instanceof SyntaxError || typeof document === 'undefined') throw e;
    const k = '__dkc' + Math.random().toString(36).slice(2), s = document.createElement('script'); s.textContent = `window.${k}=function(${args}){${body}}`; document.head.append(s); s.remove(); const f = window[k]; delete window[k]; if (!f) throw new Error('страница не разрешает запускать код'); return f;
  }
}
