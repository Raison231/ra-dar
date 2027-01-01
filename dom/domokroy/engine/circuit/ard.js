// Среда Arduino для модели: типы, строки, время, выводы. Железо даёт sim.js через hw.
export const avrDefs = { ARDUINO: 10819, __AVR__: 1, ARDUINO_ARCH_AVR: 1, F_CPU: 16000000 };
export const espDefs = { ARDUINO: 10819, ESP32: 1, ARDUINO_ARCH_ESP32: 1, CONFIG_IDF_TARGET_ESP32: 1, ESP_ARDUINO_VERSION_MAJOR: 3, ESP_ARDUINO_VERSION: 196608, ESP_ARDUINO_VERSION_VAL: '(a)' };

export class Ptr {
  constructor(a, i) { this.a = a; this.i = i | 0; }
  add(n) { return new Ptr(this.a, this.i + n); }
  get(k) { const v = this.a[this.i + k]; return v === undefined ? 0 : v; }
  put(k, v) { const j = this.i + k; if (j < 0 || j >= this.a.length && ArrayBuffer.isView(this.a)) { Ptr.bad?.(j, this.a.length); return v; } return this.a[j] = v; }
  get length() { return this.a.length - this.i; }
}
export class Ref {
  constructor(g, s, t) { this.g = g; this.s = s; this.ta = t; }
  get(k) { return k ? 0 : this.g(); } put(k, v) { if (!k) this.s(v); return v; } add(n) { return n ? new Ptr([0], 0) : this; }
}
const TD = new TextDecoder(), TE = new TextEncoder();
export const bytes = s => TE.encode(s);
// C-строка любого вида → строка JS
export const cstr = x => {
  if (x === null || x === undefined) return ''; if (typeof x === 'string') return x; if (x instanceof Ch) return String.fromCharCode(x.v & 255);
  let a = x, i = 0; if (x instanceof Ptr) { a = x.a; i = x.i; } if (typeof a === 'number') return String(a);
  if (a && a.length !== undefined) { let e = i; while (e < a.length && a[e]) e++; return TD.decode(Uint8Array.from(Array.prototype.slice.call(a, i, e))); } return String(x);
};
export class Ch { constructor(v) { this.v = v; } valueOf() { return this.v; } }
export class Fl { constructor(v) { this.v = Number(v); } valueOf() { return this.v; } }
const fix = (x, n) => { x = Number(x); if (Number.isNaN(x)) return 'nan'; if (!Number.isFinite(x)) return 'inf'; if (Math.abs(x) > 4294967040) return 'ovf'; return x.toFixed(Math.max(0, n)).replace(/^-(0(\.0*)?)$/, '-$1'); };
const num = (x, b = 10) => { x = Math.trunc(Number(x)); return b === 10 ? String(x) : (x < 0 ? x >>> 0 : x).toString(b).toUpperCase(); };
export const text = (x, b) => x instanceof Fl ? fix(x.v, b ?? 2) : x instanceof Ch ? String.fromCharCode(x.v & 255) : typeof x === 'number' || typeof x === 'boolean' ? b ? num(+x, b) : String(+x) : x && x.toText ? x.toText() : cstr(x);
const rt = s => String(s).replace(/^[\s\0]+|[\s\0]+$/g, '');
export const Str = {
  c: cstr, fix, num: (x, b) => num(x, b), any: text, length: s => bytes(s).length, size: s => bytes(s).length, charAt: (s, i) => s.charCodeAt(i) || 0, at: (s, i) => s.charCodeAt(i) || 0,
  indexOf: (s, x, f = 0) => s.indexOf(typeof x === 'number' ? String.fromCharCode(x) : cstr(x), f), find: (s, x, f = 0) => s.indexOf(cstr(x), f), lastIndexOf: (s, x) => s.lastIndexOf(typeof x === 'number' ? String.fromCharCode(x) : cstr(x)),
  substring: (s, a, b) => s.slice(Math.max(0, a), b === undefined ? undefined : Math.max(a, b)), substr: (s, a, n) => s.substr(a, n), toInt: s => parseInt(s, 10) || 0, toFloat: s => Math.fround(parseFloat(s) || 0), toDouble: s => parseFloat(s) || 0,
  equals: (s, t) => s === cstr(t), equalsIgnoreCase: (s, t) => s.toLowerCase() === cstr(t).toLowerCase(), startsWith: (s, t) => s.startsWith(cstr(t)), endsWith: (s, t) => s.endsWith(cstr(t)), compareTo: (s, t) => s < t ? -1 : s > t ? 1 : 0, isEmpty: s => !s, empty: s => !s, c_str: s => s,
  toCharArray: (s, b, n) => { const d = bytes(s), p = b instanceof Ptr ? b : new Ptr(b, 0), m = Math.min(d.length, (n ?? d.length + 1) - 1); for (let i = 0; i < m; i++) p.put(i, d[i]); p.put(m, 0); }, getBytes: (s, b, n) => Str.toCharArray(s, b, n),
  trim: rt, replace: (s, a, b) => s.split(cstr(a)).join(cstr(b)), toLowerCase: s => s.toLowerCase(), toUpperCase: s => s.toUpperCase(), remove: (s, i, n) => s.slice(0, i) + (n === undefined ? '' : s.slice(i + n)), setCharAt: (s, i, c) => i < s.length ? s.slice(0, i) + String.fromCharCode(c & 255) + s.slice(i + 1) : s, concat: (s, t) => s + text(t), append: (s, t) => s + text(t), push_back: (s, t) => s + text(t), reserve: s => s, clear: () => '',
};
export function fmt(f, a, avr) {
  let i = 0; return cstr(f).replace(/%([-+ 0#]*)(\*|\d+)?(?:\.(\d+|\*))?(?:hh|h|ll|l|z|j|t)?([diuxXofFeEgcspn%])/g, (m, fl, w, p, c) => {
    if (c === '%') return '%'; if (w === '*') w = Number(a[i++]); if (p === '*') p = Number(a[i++]); const x = a[i++]; let s;
    if (c === 'd' || c === 'i') s = String(Math.trunc(Number(x))); else if (c === 'u') { const v = Math.trunc(Number(x)); s = String(v < 0 ? v >>> 0 : v); } else if (c === 'x' || c === 'X' || c === 'o') { const v = Math.trunc(Number(x)); s = (v < 0 ? v >>> 0 : v).toString(c === 'o' ? 8 : 16); if (c === 'X') s = s.toUpperCase(); }
    else if (c === 'c') s = String.fromCharCode(Number(x)); else if (c === 's') { s = cstr(x); if (p !== undefined) s = s.slice(0, +p); } else if (c === 'p') s = '0x3ffb'; else s = avr ? '?' : c === 'g' ? String(Number(x)) : c === 'e' || c === 'E' ? Number(x).toExponential(p ?? 6) : Number(x).toFixed(p ?? 6);
    if (fl.includes('+') && 'dif'.includes(c) && Number(x) >= 0) s = '+' + s; w = +w || 0;
    return fl.includes('-') ? s.padEnd(w) : fl.includes('0') && c !== 's' ? (s[0] === '-' ? '-' + s.slice(1).padStart(w - 1, '0') : s.padStart(w, '0')) : s.padStart(w);
  });
}
// то, что получает программа вместе с $T
export const helpers = () => [Ptr, Ref, Str, Ch, Fl, s => { const b = bytes(s), a = new Int8Array(b.length + 1); a.set(b); return new Ptr(a, 0); }, p => p instanceof Ptr ? p.a[p.i] : p instanceof Ref ? p.g() : p === null ? die('обращение по нулевому указателю') : p,
  (s, n) => { const b = bytes(s), a = new Int8Array(n || b.length + 1); a.set(b.subarray(0, a.length)); return a; }, (a, v) => { for (let i = 0; i < v.length && i < a.length; i++) a[i] = v[i]; return a; }, (a, n, z) => { while (a.length < n) a.push(z()); return a; }, (o, v) => Object.assign(o, v),
  x => ArrayBuffer.isView(x) ? x.slice() : Array.isArray(x) ? x.map(q => q && q.$copy ? q.$copy() : q) : x && x.$copy ? x.$copy() : x, x => typeof x === 'string' ? [...bytes(x)] : x instanceof Ptr ? x.a : x.a || x, {}];
export const die = m => { throw Object.assign(new Error(m), { run: 1 }); };

// Ядро: T.u — время платы в мкс, T.tc — до какого времени посчитана цепь. yield = «досчитай цепь до T.u»
export class Rt {
  constructor(bd, hw) {
    Object.assign(this, { bd, hw, u: 0, tc: 0, h: 300, dirty: 0, obj: {}, warns: new Map(), rs: 12345, ints: new Map(), tasks: [], avr: bd.avr });
    this.vref = null; this.ares = bd.adc; this.pres = 255; this.f = this.fns(); this.reg = this.regs();
  }
  note(k, m) { if (!this.warns.has(k)) { this.warns.set(k, m); this.hw.note?.(k, m); } }
  ix(a, i, l) { if (i >= 0 && i < a.length) return i; if (a.length === undefined) return i; this.note('ix' + l, `строка ${l}: обращение к элементу ${i}, а в массиве их ${a.length}. На плате это портит чужую память`); return a.length ? Math.min(Math.max(0, i), a.length - 1) : 0; }
  at(a, i) { return a && a.$at ? a.$at(i) : a instanceof Ptr ? a.get(i) : a[i]; } atput(a, i, v) { if (a && a.$put) a.$put(i, v); else if (a instanceof Ptr) a.put(i, v); else a[i] = v; return v; }
  div(a, b) { if (!b) { this.note('div', 'деление целого на ноль'); if (!this.avr) die('деление на ноль: ESP32 перезагрузится'); return -1; } return Math.trunc(a / b); }
  mod(a, b) { if (!b) { this.note('div', 'деление целого на ноль'); return a; } return a % b + 0; }
  sh(o, a, n, b, s) { if (n < 0 || n >= b) return o === '>>' && s && a < 0 ? -1 : 0; if (b === 64) return o === '<<' ? a * 2 ** n : Math.floor(a / 2 ** n); if (o === '>>') return s ? a >> n : a >>> n; const r = a << n; return b === 16 ? s ? r << 16 >> 16 : r & 65535 : s ? r | 0 : r >>> 0; }
  b64(o, a, b) { const x = BigInt.asUintN(64, BigInt(Math.trunc(a))), y = BigInt.asUintN(64, BigInt(Math.trunc(b))); return Number(o === '&' ? x & y : o === '|' ? x | y : x ^ y); }
  shl(o, v) { if (o.print) o.print(v); return o; } opset(o, a, b) { return a.$op ? a.$op(o, b) : a; } ok(x) { return x === null || x === undefined ? false : x.$ok ? x.$ok() : typeof x === 'object' ? true : !!x; } n(p) { return p ? 1 : 0; } post(v, f) { f(v); return v; }
  pd(a, b) { const i = p => p instanceof Ptr ? p.i : 0; return i(a) - i(b); }
  pc(o, a, b) { if (a instanceof Ptr && b instanceof Ptr) { const d = a.a === b.a ? a.i - b.i : 1; return o === '==' ? d === 0 : o === '!=' ? d !== 0 : o === '<' ? d < 0 : o === '>' ? d > 0 : o === '<=' ? d <= 0 : d >= 0; } if (a === 0) a = null; if (b === 0) b = null; return o === '==' ? a === b : o === '!=' ? a !== b : false; }
  view(p, A) { if (p instanceof Ref) { const t = globalThis[p.ta || 'Uint8Array'].of(p.g()); const u = new A(t.buffer, 0, Math.floor(t.byteLength / A.BYTES_PER_ELEMENT)); return new Ptr(new Proxy(u, { get: (o, k) => k === 'length' ? o.length : typeof k === 'string' && /^\d+$/.test(k) ? (t[0] = p.g(), o[k]) : o[k], set: (o, k, v) => { t[0] = p.g(); o[k] = v; p.s(t[0]); return true; } }), 0); } if (p instanceof Ptr && ArrayBuffer.isView(p.a)) { const s = p.a.byteOffset + p.i * p.a.BYTES_PER_ELEMENT; return new Ptr(new A(p.a.buffer, s, Math.floor((p.a.byteLength - p.i * p.a.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT)), 0); } return p; }
  szof(a, n) { return (a.length ?? 1) * n; }
  make(n, a, targs) { const C = this.lib.classes[n].C; return new C(this, a, targs); }
  stat(n) { const [c, f] = n.split('::'); const C = this.lib.classes[c]?.C; if (C && C[f] !== undefined) return C[f]; this.note('stat' + n, `константа ${n} модели не знакома, взят ноль`); return 0; }
  *g(x) { return x && typeof x === 'object' && typeof x.next === 'function' ? yield* x : x; }
  *call(f, a) { if (!f) die('вызов функции по пустому указателю'); const r = f(...a); return r && typeof r === 'object' && typeof r.next === 'function' ? yield* r : r; }
  // досчитать цепь до своего времени
  *sync(tol) { if (this.dirty || this.u >= this.lim || tol !== undefined && this.u > this.tc + tol) yield; }
  *wait(us) { this.u += us; yield; }
  rnd() { this.rs = Math.imul(this.rs, 1103515245) + 12345 | 0; return (this.rs >>> 1) / 0x80000000; }
  regs() { // порты AVR напрямую
    const T = this, o = {}; if (!this.avr) return o; const P = { D: [0, 8], B: [8, 6], C: [14, 6] };
    for (const [l, [b, n]] of Object.entries(P)) {
      Object.defineProperty(o, 'DDR' + l, { get: () => T['_d' + l] || 0, set: v => { T['_d' + l] = v; for (let i = 0; i < n; i++) T.hw.mode(b + i, v >> i & 1 ? 1 : 0); T.u += .125; } });
      Object.defineProperty(o, 'PORT' + l, { get: () => T['_p' + l] || 0, set: v => { const c = (T['_p' + l] || 0) ^ v; T['_p' + l] = v; for (let i = 0; i < n; i++) if (c >> i & 1) T.hw.out(b + i, v >> i & 1); T.u += .125; T.dirty = 1; } });
      Object.defineProperty(o, 'PIN' + l, { get: () => { let v = 0; for (let i = 0; i < n; i++) if (T.hw.read(b + i)) v |= 1 << i; return v; }, set: v => { o['PORT' + l] = (T['_p' + l] || 0) ^ v; } });
    }
    for (const r of ['TCCR0A', 'TCCR0B', 'TCCR1A', 'TCCR1B', 'TCCR2A', 'TCCR2B', 'OCR0A', 'OCR0B', 'OCR1A', 'OCR1B', 'OCR2A', 'OCR2B', 'TIMSK0', 'TIMSK1', 'TIMSK2', 'TCNT0', 'TCNT1', 'TCNT2', 'ICR1', 'ADMUX', 'ADCSRA', 'ADCSRB', 'ADC', 'SREG', 'MCUCR', 'WDTCSR', 'PRR', 'SMCR', 'EIMSK', 'EICRA', 'PCICR', 'PCMSK0', 'PCMSK1', 'PCMSK2', 'GIFR', 'GIMSK', 'PCMSK']) { let v = 0; Object.defineProperty(o, r, { get: () => v, set: x => { v = x; if (r === 'ADCSRA') { T.arU = 13 * 2 ** Math.max(1, x & 7) / 16 + 2; return; } T.note('reg', `код настраивает регистр ${r} напрямую: таймеры и прерывания через регистры модель не повторяет`); } }); }
    return o;
  }
  fns() {
    const T = this, hw = this.hw, A = this.avr, pin = p => hw.pin(Number(p));
    const C = A ? { dw: 3.6, dr: 3.4, ar: 106, aw: 6, mi: 1.8, us: 3.6, pm: 4.5 } : { dw: .12, dr: .1, ar: 45, aw: 1.2, mi: .3, us: .3, pm: 3 };
    const M = Math, f32 = A ? M.fround : x => x;
    return {
      pinMode(p, m) { T.u += C.pm; hw.mode(pin(p), m); T.dirty = 1; },
      *digitalWrite(p, v) { p = pin(p); T.u += C.dw; if (hw.same(p, v ? 1 : 0)) return; yield* T.sync(5); hw.out(p, v ? 1 : 0); T.dirty = 1; },
      *digitalRead(p) { T.u += C.dr; yield* T.sync(); return hw.read(pin(p)); },
      *digitalToggle(p) { p = pin(p); yield* T.sync(5); hw.out(p, hw.same(p, 1) ? 0 : 1); T.dirty = 1; },
      *analogRead(p) { T.u += T.arU || C.ar; yield* T.sync(); let n = Number(p); if (A && n < 14 && T.bd.a0) n += T.bd.a0; return hw.adc(pin(n), T.ares, T.vref); },
      *analogReadMilliVolts(p) { T.u += C.ar; yield* T.sync(); return M.round(hw.adc(pin(p), 12, null) / 4095 * 3300); },
      *analogWrite(p, d) { p = pin(p); T.u += C.aw; if (hw.samePwm(p, d / T.pres)) return; yield* T.sync(5); hw.pwm(p, M.min(1, M.max(0, d / T.pres)), T.pf || T.bd.pwmHz(p)); T.dirty = 1; },
      analogWriteFrequency(a, b) { T.pf = Number(b ?? a); }, analogWriteFreq(a) { T.pf = Number(a); }, analogWriteRange(a) { T.pres = Number(a); }, analogWriteResolution(a, b) { T.pres = 2 ** (b ?? a) - 1; }, analogReadResolution(n) { T.ares = n; }, analogSetAttenuation() {}, analogSetPinAttenuation() {}, analogSetWidth(n) { T.ares = n; },
      analogReference(m) { T.vref = m === 3 || m === 'INTERNAL' ? 1.1 : m === 0 ? 'AREF' : null; },
      // ESP32: LEDC старой и новой версии
      ledcSetup(ch, f, r) { (T.lc ||= {})[ch] = { f, r }; return f; }, *ledcAttachPin(p, ch) { (T.lp ||= {})[ch] = pin(p); hw.mode(pin(p), 1); }, *ledcAttach(p, f, r) { (T.ln ||= {})[pin(p)] = { f, r }; hw.mode(pin(p), 1); return 1; }, *ledcAttachChannel(p, f, r) { (T.ln ||= {})[pin(p)] = { f, r }; hw.mode(pin(p), 1); return 1; }, ledcDetachPin() {}, ledcDetach() {},
      *ledcWrite(c, d) { let p, k; if (T.ln?.[pin(c)]) { p = pin(c); k = T.ln[p]; } else { p = T.lp?.[c]; k = T.lc?.[c]; } T.u += 2; if (p === undefined || !k) return 0; const q = M.min(1, d / (2 ** k.r - 1)); if (hw.samePwm(p, q)) return 1; yield* T.sync(5); hw.pwm(p, q, k.f); T.dirty = 1; return 1; },
      *ledcWriteTone(c, f) { let p = T.ln?.[pin(c)] ? pin(c) : T.lp?.[c]; if (p === undefined) return 0; yield* T.sync(5); hw.pwm(p, f ? .5 : 0, f || 1000); T.dirty = 1; return f; },
      *tone(p, f, ms) { T.u += A ? 20 : 3; yield* T.sync(5); hw.pwm(pin(p), .5, M.max(31, f), ms ? T.u + ms * 1000 : 0); T.dirty = 1; }, *noTone(p) { T.u += 5; yield* T.sync(5); hw.pwm(pin(p), 0, 1000); T.dirty = 1; },
      *delay(ms) { T.u += M.max(0, ms) * 1000; yield; }, *delayMicroseconds(us) { T.u += M.max(0, us); yield* T.sync(); }, *yield() { T.u += 2; yield; },
      millis() { T.u += C.mi; return M.floor(T.u / 1000) >>> 0; }, micros() { T.u += C.us; return A ? (M.floor(T.u / 4) * 4) >>> 0 : M.floor(T.u) >>> 0; },
      *pulseIn(p, v, to = 1000000) { return yield* hw.pulse(pin(p), v ? 1 : 0, Number(to)); }, *pulseInLong(p, v, to = 1000000) { return yield* hw.pulse(pin(p), v ? 1 : 0, Number(to)); },
      *shiftOut(d, c, o, v) { for (let i = 0; i < 8; i++) { const b = (o ? v >> (7 - i) : v >> i) & 1; yield* T.f.digitalWrite(d, b); yield* T.f.digitalWrite(c, 1); yield* T.f.digitalWrite(c, 0); } }, *shiftIn(d, c, o) { let v = 0; for (let i = 0; i < 8; i++) { yield* T.f.digitalWrite(c, 1); const b = yield* T.f.digitalRead(d); v |= b << (o ? 7 - i : i); yield* T.f.digitalWrite(c, 0); } return v; },
      attachInterrupt(n, f, m) { const p = A && T.bd.irq ? T.bd.irq[Number(n)] ?? -1 : pin(n); if (p < 0) return T.note('irq', `вывод не умеет внешние прерывания (attachInterrupt ${n})`); T.ints.set(p, { f, m }); hw.watch(p); }, attachInterruptArg(n, f, a, m) { T.ints.set(pin(n), { f: () => f(a), m }); hw.watch(pin(n)); }, detachInterrupt(n) { T.ints.delete(A && T.bd.irq ? T.bd.irq[n] : pin(n)); },
      digitalPinToInterrupt(p) { if (!A) return Number(p); const i = (T.bd.irq || []).indexOf(Number(p)); if (i < 0) T.note('irq', `на выводе ${p} нет внешнего прерывания`); return i; }, interrupts() {}, noInterrupts() {}, sei() {}, cli() {}, portENTER_CRITICAL() {}, portEXIT_CRITICAL() {}, portENTER_CRITICAL_ISR() {}, portEXIT_CRITICAL_ISR() {},
      min: (a, b) => b < a ? b : a, max: (a, b) => b > a ? b : a, abs: a => a < 0 ? -a : a, labs: a => a < 0 ? -a : a, llabs: a => a < 0 ? -a : a, constrain: (x, a, b) => x < a ? a : x > b ? b : x, sq: x => x * x, round: x => x >= 0 ? M.trunc(Number(x) + .5) : M.trunc(Number(x) - .5),
      map: (x, a, b, c, d) => { x = M.trunc(x); a = M.trunc(a); b = M.trunc(b); c = M.trunc(c); d = M.trunc(d); if (a === b) { T.note('map', 'map() с нулевым диапазоном'); return -1; } const k = M.imul(x - a, d - c); return M.trunc(k / (b - a)) + c | 0; },
      sin: x => f32(M.sin(x)), cos: x => f32(M.cos(x)), tan: x => f32(M.tan(x)), asin: x => f32(M.asin(x)), acos: x => f32(M.acos(x)), atan: x => f32(M.atan(x)), atan2: (a, b) => f32(M.atan2(a, b)), sqrt: x => f32(M.sqrt(x)), pow: (a, b) => f32(M.pow(a, b)), exp: x => f32(M.exp(x)), log: x => f32(M.log(x)), log10: x => f32(M.log10(x)), floor: x => M.floor(x), ceil: x => M.ceil(x), fabs: x => M.abs(x), fmod: (a, b) => a % b, lround: x => M.round(x), trunc: x => M.trunc(x), hypot: (a, b) => M.hypot(a, b), cbrt: x => M.cbrt(x), sinf: x => f32(M.sin(x)), cosf: x => f32(M.cos(x)), sqrtf: x => f32(M.sqrt(x)), powf: (a, b) => f32(M.pow(a, b)), fabsf: x => M.abs(x), fmin: M.min, fmax: M.max, radians: x => f32(x * M.PI / 180), degrees: x => f32(x * 180 / M.PI), isnan: x => Number.isNaN(Number(x)), isinf: x => !Number.isFinite(Number(x)) && !Number.isNaN(Number(x)), isfinite: x => Number.isFinite(Number(x)),
      random: (a, b) => { if (b === undefined) { b = a; a = 0; } return b <= a ? a : a + M.floor(T.rnd() * (b - a)); }, randomSeed: s => { T.rs = Number(s) | 0 || 1; }, esp_random: () => M.floor(T.rnd() * 4294967296) >>> 0, rand: () => M.floor(T.rnd() * 32768), srand: s => { T.rs = s | 0; }, random8: (a, b) => b === undefined ? M.floor(T.rnd() * (a || 256)) : a + M.floor(T.rnd() * (b - a)), random16: (a, b) => b === undefined ? M.floor(T.rnd() * (a || 65536)) : a + M.floor(T.rnd() * (b - a)),
      bitRead: (v, b) => v >>> b & 1, bit: b => 2 ** b, lowByte: v => v & 255, highByte: v => v >> 8 & 255, bitSet: (v, b) => v | 1 << b, bitClear: (v, b) => v & ~(1 << b), makeWord: (h, l) => (h << 8 | l) & 65535, _BV: b => 1 << b, digitalPinToBitMask: p => 1,
      isDigit: c => c >= 48 && c <= 57, isdigit: c => c >= 48 && c <= 57, isAlpha: c => /[A-Za-z]/.test(String.fromCharCode(c)), isalpha: c => /[A-Za-z]/.test(String.fromCharCode(c)), isAlphaNumeric: c => /[A-Za-z0-9]/.test(String.fromCharCode(c)), isalnum: c => /[A-Za-z0-9]/.test(String.fromCharCode(c)), isSpace: c => c === 32 || c >= 9 && c <= 13, isspace: c => c === 32 || c >= 9 && c <= 13, isPrintable: c => c > 31 && c < 127, isUpperCase: c => c > 64 && c < 91, isLowerCase: c => c > 96 && c < 123, toupper: c => c > 96 && c < 123 ? c - 32 : c, tolower: c => c > 64 && c < 91 ? c + 32 : c, toUpperCase: c => c > 96 && c < 123 ? c - 32 : c, toLowerCase: c => c > 64 && c < 91 ? c + 32 : c,
      strlen: s => bytes(cstr(s)).length, strcmp: (a, b) => { a = cstr(a); b = cstr(b); return a < b ? -1 : a > b ? 1 : 0; }, strncmp: (a, b, n) => { a = cstr(a).slice(0, n); b = cstr(b).slice(0, n); return a < b ? -1 : a > b ? 1 : 0; }, strcasecmp: (a, b) => cstr(a).toLowerCase() === cstr(b).toLowerCase() ? 0 : 1, atoi: s => parseInt(cstr(s), 10) || 0, atol: s => parseInt(cstr(s), 10) || 0, atof: s => parseFloat(cstr(s)) || 0, strtol: (s, e, b) => parseInt(cstr(s), b || 10) || 0, strtoul: (s, e, b) => parseInt(cstr(s), b || 10) || 0,
      strstr: (a, b) => { const s = cstr(a), i = s.indexOf(cstr(b)); return i < 0 ? null : a instanceof Ptr ? a.add(i) : s.slice(i); }, strchr: (a, c) => { const s = cstr(a), i = s.indexOf(String.fromCharCode(c)); return i < 0 ? null : a instanceof Ptr ? a.add(i) : a && a.length !== undefined && typeof a !== 'string' ? new Ptr(a, i) : s.slice(i); },
      strcpy: (d, s) => T.puts(d, cstr(s)), strncpy: (d, s, n) => T.puts(d, cstr(s).slice(0, n), n), strlcpy: (d, s, n) => (T.puts(d, cstr(s).slice(0, n - 1)), cstr(s).length), strcat: (d, s) => T.puts(d, cstr(d) + cstr(s)), strncat: (d, s, n) => T.puts(d, cstr(d) + cstr(s).slice(0, n)), strcpy_P: (d, s) => T.puts(d, cstr(s)), strcmp_P: (a, b) => cstr(a) === cstr(b) ? 0 : 1, strlen_P: s => cstr(s).length,
      sprintf: (d, f, ...a) => { const s = fmt(f, a, A); T.puts(d, s); return s.length; }, snprintf: (d, n, f, ...a) => { const s = fmt(f, a, A); T.puts(d, s.slice(0, Math.max(0, n - 1))); return s.length; }, sprintf_P: (d, f, ...a) => { const s = fmt(f, a, A); T.puts(d, s); return s.length; }, snprintf_P: (d, n, f, ...a) => { const s = fmt(f, a, A); T.puts(d, s.slice(0, n - 1)); return s.length; },
      dtostrf: (v, w, p, d) => { const s = Number(v).toFixed(p); T.puts(d, w < 0 ? s.padEnd(-w) : s.padStart(w)); return d; }, itoa: (v, d, b) => { T.puts(d, num(v, b).toLowerCase()); return d; }, ltoa: (v, d, b) => { T.puts(d, num(v, b).toLowerCase()); return d; }, utoa: (v, d, b) => { T.puts(d, num(v, b).toLowerCase()); return d; },
      sscanf: (s, f, ...o) => { let t = cstr(s), n = 0; for (const p of cstr(f).match(/%[*\d]*l?[dufxcsi]|\s+|[^%\s]+/g) || []) { if (/^\s+$/.test(p)) { t = t.trimStart(); continue; } if (p[0] !== '%') { if (!t.startsWith(p)) return n; t = t.slice(p.length); continue; } const k = p.slice(-1), m = (k === 'f' ? /^\s*[-+]?\d*\.?\d+/ : k === 'x' ? /^\s*[\da-fA-F]+/ : k === 's' ? /^\s*\S+/ : k === 'c' ? /^[\s\S]/ : /^\s*[-+]?\d+/).exec(t); if (!m) return n; t = t.slice(m[0].length); const q = o[n++]; if (k === 's') T.puts(q, m[0].trim()); else q.put(0, k === 'c' ? m[0].charCodeAt(0) : k === 'x' ? parseInt(m[0], 16) : Number(m[0])); } return n; },
      memset: (d, v, n) => { const p = d instanceof Ptr ? d : new Ptr(d.a || d, 0), b = p.a.BYTES_PER_ELEMENT || 1; for (let i = 0; i < n / b && p.i + i < p.a.length; i++) if (typeof p.a[p.i + i] !== 'object') p.a[p.i + i] = v; return d; }, memcpy: (d, s, n) => { const p = d instanceof Ptr ? d : d.a ? d : new Ptr(d, 0), q = s instanceof Ptr ? s : typeof s === 'string' ? new Ptr(bytes(s), 0) : new Ptr(s, 0), b = p.a?.BYTES_PER_ELEMENT || 1; for (let i = 0; i < n / b; i++) p.put(i, q.get(i)); return d; }, memcmp: (a, b, n) => { const p = a instanceof Ptr ? a : new Ptr(a, 0), q = b instanceof Ptr ? b : new Ptr(b, 0); for (let i = 0; i < n; i++) { const d = p.get(i) - q.get(i); if (d) return d; } return 0; }, memcpy_P: (d, s, n) => T.f.memcpy(d, s, n), memmove: (d, s, n) => T.f.memcpy(d, s, n),
      pgm_read_byte: p => p.get ? p.get(0) & 255 : 0, pgm_read_byte_near: p => p.get(0) & 255, pgm_read_word: p => p.get(0), pgm_read_word_near: p => p.get(0), pgm_read_dword: p => p.get(0), pgm_read_float: p => p.get(0), pgm_read_ptr: p => p.get(0), malloc: n => new Ptr(new Uint8Array(n), 0), free() {},
      touchRead: p => hw.touch(pin(p)), *temperatureRead() { return hw.chipT(); }, *hallRead() { return 0; },
      *esp_deep_sleep_start() { hw.sleep(T.wake || 0); for (;;) yield; }, *esp_light_sleep_start() { hw.idle(T.wake || 1e6); T.u += T.wake || 1e6; yield; hw.idle(0); }, esp_sleep_enable_timer_wakeup(us) { T.wake = Number(us); }, esp_sleep_enable_ext0_wakeup(p, l) { hw.wakeOn?.(pin(p), l); }, esp_sleep_enable_ext1_wakeup() {}, esp_sleep_enable_touchpad_wakeup() {}, esp_sleep_get_wakeup_cause: () => 0, esp_deep_sleep(us) { T.wake = Number(us); return T.f.esp_deep_sleep_start(); },
      xTaskCreate(f, n, s, a) { T.tasks.push({ f, a, n: cstr(n) }); return 1; }, xTaskCreatePinnedToCore(f, n, s, a) { T.tasks.push({ f, a, n: cstr(n) }); return 1; }, *vTaskDelay(t) { T.u += t * 1000; yield; }, pdMS_TO_TICKS: x => x, vTaskDelete() {}, xTaskGetTickCount: () => M.floor(T.u / 1000), xSemaphoreCreateMutex: () => ({}), xSemaphoreTake: () => 1, xSemaphoreGive: () => 1, xPortGetCoreID: () => 1,
      configTime() { T.ntp = 1; }, configTzTime() { T.ntp = 1; }, setenv() {}, tzset() {}, set_sleep_mode() {}, sleep_mode() {}, sleep_enable() {}, sleep_disable() {}, sleep_cpu() {}, wdt_enable() {}, wdt_disable() {}, wdt_reset() {}, esp_task_wdt_init() {}, esp_task_wdt_reset() {}, esp_task_wdt_add() {}, power_adc_disable() {}, setCpuFrequencyMhz() { return 1; }, getCpuFrequencyMhz: () => 240, psramFound: () => 0, log_i() {}, log_e() {}, btStop() {}, esp_restart() { die('плата перезагружена командой кода'); }, esp_read_mac() {}, neopixelWrite() {}, assert() {}, swap() {},
      time: () => 1798800000 + M.floor(T.u / 1e6), analogReadTemp: () => hw.chipT(),
    };
  }
  puts(d, s, n) { const b = bytes(s), p = d instanceof Ptr ? d : new Ptr(d, 0); if (p.a && p.i + b.length + 1 > p.a.length) { this.note('buf', `строка «${s.slice(0, 20)}» длиннее буфера (${p.a.length} байт): на плате испортит память`); } for (let i = 0; i < b.length && p.i + i < p.a.length; i++) p.a[p.i + i] = b[i]; for (let i = b.length; i < Math.max(b.length + 1, n || 0) && p.i + i < p.a.length; i++) p.a[p.i + i] = 0; return d; }
}
Ptr.bad = null;

// Типы результатов и цена вызова; g: функция ждёт
export const FN = (() => {
  const o = {}, put = (t, s, x) => s.split(' ').forEach(n => o[n] = { ...(o[n] || {}), t, ...x });
  put('void', 'pinMode analogWriteFrequency analogWriteFreq analogWriteRange analogWriteResolution analogReadResolution analogSetAttenuation analogSetPinAttenuation analogSetWidth analogReference ledcDetachPin ledcDetach attachInterrupt attachInterruptArg detachInterrupt interrupts noInterrupts sei cli portENTER_CRITICAL portEXIT_CRITICAL portENTER_CRITICAL_ISR portEXIT_CRITICAL_ISR randomSeed srand memset free esp_sleep_enable_timer_wakeup esp_sleep_enable_ext0_wakeup esp_sleep_enable_ext1_wakeup esp_sleep_enable_touchpad_wakeup vTaskDelete configTime configTzTime setenv tzset set_sleep_mode sleep_mode sleep_enable sleep_disable sleep_cpu wdt_enable wdt_disable wdt_reset esp_task_wdt_init esp_task_wdt_reset esp_task_wdt_add power_adc_disable log_i log_e btStop esp_restart esp_read_mac neopixelWrite assert swap');
  put('void', 'digitalWrite digitalToggle analogWrite ledcAttachPin tone noTone delay delayMicroseconds yield shiftOut esp_deep_sleep_start esp_light_sleep_start esp_deep_sleep vTaskDelay', { g: 1 });
  put('int', 'digitalRead analogRead analogReadMilliVolts ledcAttach ledcAttachChannel ledcWrite ledcWriteTone hallRead', { g: 1 }); put('float', 'temperatureRead', { g: 1 }); put('ulong', 'pulseIn pulseInLong', { g: 1 }); put('byte', 'shiftIn', { g: 1 });
  put('ulong', 'millis micros esp_random xTaskGetTickCount'); put('int', 'digitalPinToInterrupt rand strcmp strncmp strcasecmp strcmp_P memcmp sprintf snprintf sprintf_P snprintf_P sscanf atoi touchRead esp_sleep_get_wakeup_cause xTaskCreate xTaskCreatePinnedToCore xSemaphoreTake xSemaphoreGive xPortGetCoreID setCpuFrequencyMhz getCpuFrequencyMhz psramFound ledcSetup pdMS_TO_TICKS digitalPinToBitMask toupper tolower toUpperCase toLowerCase');
  put('long', 'map random atol strtol lround time', { cy: 700 }); put('ulong', 'strtoul bit'); put('size_t', 'strlen strlen_P strlcpy'); put('float', 'sin cos tan asin acos atan atan2 sqrt pow exp log log10 floor ceil fabs fmod trunc hypot cbrt sinf cosf sqrtf powf fabsf fmin fmax radians degrees pgm_read_float analogReadTemp', { cy: 1950 }); put('double', 'atof', { cy: 800 }); put('long', 'round', { cy: 300 });
  put('bool', 'isnan isinf isfinite isDigit isdigit isAlpha isalpha isAlphaNumeric isalnum isSpace isspace isPrintable isUpperCase isLowerCase'); put('byte', 'bitRead lowByte highByte pgm_read_byte pgm_read_byte_near random8'); put('long', 'bitSet bitClear'); put('word', 'makeWord pgm_read_word pgm_read_word_near random16'); put('int', '_BV'); put('ulong', 'pgm_read_dword'); put('x', 'pgm_read_ptr malloc memcpy memcpy_P memmove strstr strchr strcpy strncpy strcat strncat strcpy_P dtostrf itoa ltoa utoa xSemaphoreCreateMutex min max abs constrain sq');
  return o;
})();
export const CONST = { HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, INPUT_PULLDOWN: 3, OUTPUT_OPEN_DRAIN: 4, CHANGE: 1, FALLING: 2, RISING: 3, MSBFIRST: 1, LSBFIRST: 0, DEC: 10, HEX: 16, OCT: 8, BIN: 2, PI: 3.1415926535897932, M_PI: 3.1415926535897932, HALF_PI: 1.5707963267948966, TWO_PI: 6.283185307179586, DEG_TO_RAD: 0.017453292519943295, RAD_TO_DEG: 57.29577951308232, EULER: 2.718281828459045, INTERNAL: 3, DEFAULT: 1, EXTERNAL: 0, NAN: NaN, INFINITY: Infinity, INT_MAX: 2147483647, UINT8_MAX: 255, UINT16_MAX: 65535, INT16_MAX: 32767, INT32_MAX: 2147483647, UINT32_MAX: 4294967295, ULONG_MAX: 4294967295, LONG_MAX: 2147483647, RAND_MAX: 32767, FLT_MAX: 3.4e38, ADC_11db: 3, ADC_0db: 0, ADC_6db: 2, ADC_2_5db: 1, SERIAL_8N1: 6, portTICK_PERIOD_MS: 1, portMAX_DELAY: 4294967295, pdTRUE: 1, pdFALSE: 0, pdPASS: 1, portMUX_INITIALIZER_UNLOCKED: 0, ESP_SLEEP_WAKEUP_TIMER: 4, ESP_SLEEP_WAKEUP_EXT0: 2, GPIO_NUM_0: 0, SLEEP_MODE_PWR_DOWN: 2, WDTO_8S: 9, WDTO_15MS: 0, WDTO_1S: 6, ESP_OK: 0, ...Object.fromEntries(Array.from({ length: 49 }, (_, i) => ['GPIO_NUM_' + i, i])) };
