// Плата с программой: питание платы, выводы, таймеры, прерывания, перезапуск при просадке. Код скетча исполняет ard.js + libs.js.
import { Rt, helpers } from './ard.js';
import { compile, CppError } from './cpp.js';
import { library, extra } from './libs.js';
import { Heat } from './heat.js';
import { fA, fN } from './parts.js';
const I2CP = { avr: [18, 19], mega2560: [20, 21], esp32: [21, 22], 'esp32-c3': [8, 9], 'esp32-s3': [8, 9], esp8266: [4, 5], rp2: [4, 5] };
const ADDR = { oled: 0x3C, lcd: 0x27, bme280: 0x76, aht20: 0x38, scd41: 0x62, bh1750: 0x23, mpu6050: 0x68, rtc: 0x68, vl53l0x: 0x29, ina219: 0x40, max30102: 0x57, mlx90614: 0x5A, tcs34725: 0x29, apds9960: 0x39, as5600: 0x36 };
export const addrOf = q => q.p.addr ?? q.c.addr ?? ADDR[q.c.drv];
// Описание платы для среды Arduino
export function board(c) {
  const id = c.id, fam = c.fam || 'avr', avr = fam === 'avr', mega = id === 'mega2560', K = {}, n0 = mega ? 54 : 14;
  if (avr) { for (let i = 0; i < (mega ? 16 : 8); i++) K['A' + i] = n0 + i; K.LED_BUILTIN = 13; K.SDA = mega ? 20 : 18; K.SCL = mega ? 21 : 19; Object.assign(K, mega ? { SS: 53, MOSI: 51, MISO: 50, SCK: 52 } : { SS: 10, MOSI: 11, MISO: 12, SCK: 13 }); }
  else if (fam === 'esp8266') { [16, 5, 4, 0, 2, 14, 12, 13, 15].forEach((g, i) => K['D' + i] = g); Object.assign(K, { A0: 17, LED_BUILTIN: 2, SDA: 4, SCL: 5, SS: 15, MOSI: 13, MISO: 12, SCK: 14, RX: 3, TX: 1 }); }
  else if (fam === 'rp2') { for (let i = 0; i < 30; i++) K['GP' + i] = i; Object.assign(K, { A0: 26, A1: 27, A2: 28, LED_BUILTIN: 32, SDA: 4, SCL: 5, SS: 17, MOSI: 19, MISO: 16, SCK: 18 }); }
  else { for (let i = 0; i < 49; i++) { K['GPIO_NUM_' + i] = i; if (/s3|c3/.test(id)) K['D' + i] = i; } if (id === 'esp32') Object.assign(K, { A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35, A10: 4, A11: 0, A12: 2, A13: 15, A14: 13, A15: 12, A16: 14, A17: 27, A18: 25, A19: 26, VP: 36, VN: 39, T0: 4, T2: 2, T3: 15, T4: 13, T5: 12, T6: 14, T7: 27, T8: 33, T9: 32, LED_BUILTIN: 2, SDA: 21, SCL: 22, SS: 5, MOSI: 23, MISO: 19, SCK: 18, TX: 1, RX: 3, TX2: 17, RX2: 16, DAC1: 25, DAC2: 26 }); else Object.assign(K, { LED_BUILTIN: /c3/.test(id) ? 8 : 48, SDA: 8, SCL: 9, SS: 10, MOSI: 11, MISO: 13, SCK: 12, A0: /c3/.test(id) ? 0 : 1, A1: /c3/.test(id) ? 1 : 2, A2: /c3/.test(id) ? 2 : 3, A3: /c3/.test(id) ? 3 : 4 }); }
  const irq = mega ? [2, 3, 21, 20, 19, 18] : [2, 3], d = new Date(), M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()], z = x => String(x).padStart(2, '0');
  const pwmP = mega ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46] : [3, 5, 6, 9, 10, 11];
  return { id, fam, avr, mega, esp8266: fam === 'esp8266', pico: fam === 'rp2', adc: fam === 'esp32' ? 12 : 10, a0: n0, irq: avr ? irq : null, pwmOk: p => !avr || pwmP.includes(p), pwmHz: p => avr ? (mega ? p === 4 || p === 13 : p === 5 || p === 6) ? 976.56 : 490.2 : 1000, consts: K, defs: { __DATE__: `"${M} ${String(d.getDate()).padStart(2)} ${d.getFullYear()}"`, __TIME__: `"${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}"` }, i2c: I2CP[id] || I2CP[fam] || I2CP.avr };
}
const kb = { avr: [.3, .6], x: [.25, .75] };

export class Mcu {
  constructor(sim, q, src) {
    Object.assign(this, { sim, q, src, nv: {}, pins: new Map(), run: [], ser: [], txt: '', on: 0, rfOn: 0, slp: 0, boots: 0, wait: 0, tk: 0 }); const S = sim.S, c = q.c, bd = this.bd = board(c), e = q.e, g = this.g = q.N('gnd')[0], P = c.pins, avr = bd.avr;
    const v5 = P.filter(p => p.k === 'vout' && p.v === 5), v3 = P.find(p => p.k === 'vout' && p.v < 4), V5 = this.V5 = v5.length ? q.pin(v5[v5.length - 1].id) : S.node('5V'), V3 = v3 ? q.pin(v3.id) : S.node('3V3'); this.vio = e.vio > 4 ? V5 : V3; this.Lin = { i: .002 }; this.L3 = { i: 0 };
    if (v5.length > 1) S.diode(q.pin(v5[0].id), V5, { vf: .3, i: .5, n: 1, rs: .1 });
    const usb = P.find(p => p.k === 'usb'); this.usbN = usb ? q.pin(usb.id) : S.node('usb'); if (avr) S.res(this.usbN, V5, .3); else S.diode(this.usbN, v5.length > 1 ? q.pin(v5[0].id) : V5, { vf: .32, i: .5, n: 1.05, rs: .12 });
    if (sim.usbPower) this.USB = S.vsrc(this.usbN, g, 5, .15, { iMax: .55, sink: 0 });
    // преобразователи на самой плате
    const vin = P.find(p => p.k === 'vin'); if (vin && avr) { this.VIN = q.pin(vin.id); this.R5 = S.vsrc(V5, g, 0, .1, { iMax: .9, sink: 0 }); this.Lv = { i: 0 }; this.draw(this.VIN, this.Lv); this.H5 = new Heat(55, 1.5, 125); }
    this.R3 = S.vsrc(V3, g, 0, .15, { iMax: avr ? .15 : e.pk > .3 ? .8 : .5, sink: 0 }); this.draw(V5, this.L3); this.dr3 = avr ? .2 : c.id === 'esp32' ? 1.05 : .3; this.core = { i: 0 }; this.draw(this.vio, this.core); this.H3 = new Heat(70, .6, 140);
    for (const p of P) if (p.k === 'io') { const n = this.num(p.gpio), u = { p, n, id: p.id, mode: 0, lv: 0, drive: 0, used: sim.used(q.id + '.' + p.id), s: 0, cs: 0, t: 0 }; if (u.used) { const m = u.m = q.pin(p.id); u.hi = S.res(this.vio, m, 1e9); u.lo = S.res(m, g, 1e9); u.pu = S.res(this.vio, m, 1e9); u.z = S.clamp(m, this.vio, g, 60, .45); } this.pins.set(n, u); }
    S.cap(V5, g, 1e-4); S.cap(V3, g, avr ? 1e-6 : 3e-5); S.res(V3, g, 5000); // ёмкости питания на самой плате
    this.vth = avr ? 2.9 : 2.75; this.sigs_ = this.near(); if (src) this.load(src);
  }
  draw(n, L) { const g = this.g; return this.sim.S.func(n, g, u => u <= 0 ? [u * 1e-6, 1e-6] : u < 1.5 ? [L.i * u / 1.5 + 1e-6 * u, L.i / 1.5 + 1e-6] : [L.i + 1e-6 * u, 1e-6]); }
  num(g) { return typeof g === 'number' ? g : this.bd.consts[g] ?? Number(String(g).replace(/\D/g, '')); }
  // какие детали сидят на каждом выводе, в том числе через резистор
  near() { const M = new Map(); for (const u of this.pins.values()) if (u.used) M.set(u.n, this.sim.reach(this.q.id + '.' + u.id)); return M; }
  load(src) { this.src = src; this.err = null; try { this.lib = library(this.bd, src); this.prog = compile(src, this.lib, { avr: this.bd.avr }); } catch (e) { this.err = { line: e.line, m: e.message }; this.prog = null; this.sim.fault(this.q, 'code', 'stop', `Код не собирается${e.line ? `, строка ${e.line}` : ''}`, e.message, e instanceof CppError || e.line ? 'Исправьте строку. Остальная схема при этом работает без программы' : 'Напишите об ошибке, скетч не разобран', 'calc'); } }
  // ---- запуск и сброс ----
  boot() {
    this.on = 1; this.boots++; this.slp = 0; this.rfOn = 0; this.run = []; for (const u of this.pins.values()) { u.mode = 0; u.pwm = null; u.lv = 0; this.drive(u); } if (!this.prog) return;
    const T = this.T = new Rt(this.bd, this), lib = this.lib, o = T.obj; T.lib = lib; T.u = T.tc = this.sim.t * 1e6 + (this.bd.avr ? 65e3 : 250e3); this.u0 = T.u; Object.assign(T.f, extra(T)); const C = this; T.uz = this.sim.t * 1e6;
    for (const n in lib.objs) Object.defineProperty(o, n, { configurable: 1, enumerable: 1, get() { const v = lib.classes[lib.objs[n]] ? new lib.classes[lib.objs[n]].C(T, []) : null; Object.defineProperty(o, n, { value: v, writable: 1 }); return v; } });
    // millis() считает от включения
    const off = T.u; for (const k of ['millis', 'micros']) { const f = T.f[k]; T.f[k] = () => { const r = T.u; T.u -= off; const v = f(); T.u += off; return v; }; }
    let pr; try { pr = this.prog.make(T, ...helpers()); } catch (e) { return this.crash(e); } this.vars = pr.vars;
    const main = function* () { if (pr.setup) { const r = pr.setup(); if (r?.next) yield* r; } T.ready = 1; for (;;) { const u = T.u; if (pr.loop) { const r = pr.loop(); if (r?.next) yield* r; } if (T.u - u < 20) T.u = u + 20; if (T.dirty || T.u >= T.lim) yield; } };
    this.run.push({ g: main(), u: T.u, n: 'loop' });
  }
  crash(e) {
    this.run = []; if (!e.run) { console.error(e); const sf = /access 'v_(\w+)' before init/.exec(e.message || ''); this.sim.fault(this.q, 'halt', 'stop', 'Программа остановилась', sf ? `Переменная ${sf[1]} берёт значение из самой себя: внутри блока объявлена новая с тем же именем, и на плате там окажется мусор.` : String(e.message || e), sf ? 'Дайте внутренней переменной другое имя' : 'Проверьте строку, на которой она встала', sf ? 'calc' : 'est'); this.on = 2; return; }
    this.sim.fault(this.q, 'crash', 'warn', 'Программа упала, плата перезапускается', e.message, 'Проверьте границы массивов, указатели и бесконечные циклы', 'calc'); this.on = 0; this.wait = .3;
  }
  // исполнить всё, что пора, до времени t
  pump() {
    const T = this.T, t = this.sim.t * 1e6, S = this; if (!T || this.on !== 1) return; while (T.tasks.length) { const k = T.tasks.shift(); this.run.push({ g: (function* () { const r = k.f(k.a); if (r?.next) yield* r; })(), u: t, n: k.n }); } const lim = Math.min(t + 1000, this.sim.soon() * 1e6);
    for (let n = 0; n < this.run.length; n++) { const k = this.run[n]; if (k.poll) { if (k.poll()) { k.poll = null; k.u = Math.max(t, k.u0); } else if (k.u > t + .01) continue; else k.poll = null; } let c = 0; while (k.u <= t + .01) { T.u = Math.max(k.u, t); T.tc = t; T.h = T.lim = lim; T.dirty = 0; T.cur = k; let r; try { r = k.g.next(); } catch (e) { return this.crash(e); } if (this.on !== 1) return; k.u = T.u; if (r.done) { this.run.splice(n--, 1); break; } if (k.poll || ++c > 400) { if (c > 400) k.u = t + 1; break; } } }
    return;
  }
  next() { let m = Infinity; if (this.on === 1) for (const k of this.run) if (k.u < m) m = k.u; m /= 1e6; for (const u of this.act || []) if (u.pwm.tn < m) m = u.pwm.tn; if (this.pk) m = Math.min(m, this.pk); return m; }
  // ---- выводы ----
  drive(u) {
    if (!u.used) return; const pw = this.on ? u.mode : 0, out = pw === 1 || pw === 4, hi = out && u.lv && pw !== 4, lo = out && !u.lv, r = this.bd.avr ? 26 : 33; const a = hi && !u.dead ? 1 / r : 1e-9, b = lo && !u.dead ? 1 / (r * .8) : 1e-9, p = (pw === 2 || this.on && !out && u.lv && this.bd.avr) ? 1 / (this.bd.avr ? 35e3 : 45e3) : 1e-9; if (u.hi.g !== a || u.lo.g !== b || u.pu.g !== p) { u.hi.g = a; u.lo.g = b; u.pu.g = p; this.sim.kick = 1; } const d = pw === 3 ? 1 / 45e3 : 1e-9; if (u.pd !== d && lo === false) { u.pd = d; u.lo.g = Math.max(u.lo.g, d); }
  }
  pin(n) { n = Number(n); return n; } u(p) { return this.pins.get(p) || this.ghost(p); }
  ghost(p) { let u = (this.gh ||= new Map()).get(p); if (!u) this.gh.set(p, u = { n: p, mode: 0, lv: 0, used: 0 }); return u; }
  mode(p, m) { const u = this.u(p); m = Number(m); if (u.p?.f?.includes('in') && (m === 1 || m > 1 && (this.sigs_.get(u.n) || []).some(q => ['button', 'switch', 'none'].includes(q.e.m)))) this.note('in' + p, m === 1 ? `вывод ${u.id} умеет только принимать сигнал, выходом он не станет` : `на выводе ${u.id} нет внутренней подтяжки, нужен внешний резистор 10 кОм`); if (u.p?.f?.includes('in') && m) m = 0; if (u.pwm && m !== 1) this.stopPwm(u); u.mode = m; u.set = 1; if (m === 2 && this.bd.avr) u.lv = 0; this.drive(u); }
  out(p, v) { const u = this.u(p); if (u.pwm) this.stopPwm(u); if (u.mode !== 1 && u.mode !== 4) { if (!u.set && u.used && this.sim.t - (u.early ??= this.sim.t) > .05) this.note('pm' + p, `digitalWrite на ${u.id} без pinMode(${u.id}, OUTPUT): ${this.bd.avr ? 'вывод даёт только слабый ток подтяжки' : 'вывод не работает'}`); if (!this.bd.avr) { u.lv = v; return; } } u.lv = v; u.w = 1; this.drive(u); }
  same(p, v) { const u = this.u(p); return !!u.w && !u.pwm && u.lv === v && u.mode === 1; }
  samePwm(p, d) { const u = this.u(p); return u.pwm ? Math.abs(u.pwm.d - d) < 1e-6 && !u.pwm.till && !u.pwm.us : d === 0 && u.w && !u.lv && u.mode === 1; }
  stopPwm(u) { u.pwm = null; this.act = this.act.filter(x => x !== u); for (const q of this.sigs_.get(u.n) || []) q.hzTrue = null; this.ls(); }
  pwm(p, d, f, till = 0) {
    const u = this.u(p); u.mode = 1; u.w = 1; if (d > 0 && d < 1 && !this.bd.pwmOk(p) && f < 1000 && !till && Math.abs(f - this.bd.pwmHz(p)) < 1) { this.note('pw' + p, `на выводе ${u.id || p} нет ШИМ: analogWrite даст только включено или выключено`); d = d >= .5 ? 1 : 0; }
    if (d <= 0 || d >= 1) { if (u.pwm) this.stopPwm(u); u.lv = d >= 1 ? 1 : 0; return this.drive(u); }
    const t = this.sim.t, fe = f > 1000 ? 500 : f, same = u.pwm && u.pwm.f === f; if (same) { u.pwm.d = d; u.pwm.till = till; return; }
    u.pwm = { d, f, fe, till, st: Math.floor(t * fe + 1e-9) / fe, tn: 0 }; const ph = (t - u.pwm.st) * fe; u.lv = ph < d ? 1 : 0; u.pwm.tn = u.pwm.st + (u.lv ? d : 1) / fe; (this.act ||= []).includes(u) || this.act.push(u); this.drive(u); this.ls(); for (const q of this.sigs_.get(u.n) || []) q.hzTrue = () => f;
  }
  servo(p, us) { const u = this.u(p); if (!us) { if (u.pwm) this.stopPwm(u); u.lv = 0; return this.drive(u); } if (u.pwm?.us) { u.pwm.us = us; u.pwm.d = us / 20000; return; } this.pwm(p, us / 20000, 50); u.pwm.us = us; u.pwm.st = this.sim.t; u.lv = 1; u.pwm.tn = this.sim.t + us / 1e6; this.drive(u); }
  ls() { let k = 1; for (const u of this.act || []) if (u.pwm) k = Math.max(k, u.pwm.f / u.pwm.fe); for (const e of this.sim.inds) e.Ls = k; }
  edges() { const t = this.sim.t; for (const u of this.act || []) { const w = u.pwm; if (w.till && t * 1e6 >= w.till) { this.stopPwm(u); u.lv = 0; this.drive(u); continue; } if (t < w.tn - 1e-9) continue; if (u.lv) { u.lv = 0; w.tn = w.st + 1 / w.fe; } else { w.st = w.tn; u.lv = 1; w.tn = w.st + w.d / w.fe; } this.drive(u); } }
  v(u) { return this.sim.S.v[u.m] - this.sim.S.v[this.g]; }
  read(p) { const u = this.u(p); if (!u.used) return u.mode === 1 ? u.lv : u.mode === 2 ? 1 : 0; const V = this.sim.S.v[this.vio] - this.sim.S.v[this.g], x = this.v(u) / Math.max(V, .5), [a, b] = this.bd.avr ? kb.avr : kb.x; return u.rd = x > b ? 1 : x < a ? 0 : u.rd || 0; }
  adc(p, bits, ref) {
    const u = this.u(p), N = 2 ** bits, r = this.sim.rnd() - .5; if (!u.used) { if (!/randomSeed\s*\(\s*analogRead/.test(this.src)) this.note('adf' + p, `analogRead: вывод ${u.id || p} ни к чему не подключён, покажет шум`); return Math.floor(N * (.3 + .2 * r)); } if (u.p && !u.p.f?.includes('adc')) { this.note('ad' + p, `вывод ${u.id} не умеет измерять напряжение`); return 0; } const V = this.v(u), fam = this.bd.fam;
    if (fam === 'esp32') { if (this.bd.id === 'esp32' && this.rfOn && [0, 2, 4, 12, 13, 14, 15, 25, 26, 27].includes(p)) { this.note('adc2', `analogRead на ${u.id} не работает при включённом Wi-Fi: возьмите вывод VP, VN или D32–D35`); return N - 1; } const x = (V - .08) / 3.12; return Math.max(0, Math.min(N - 1, Math.round(x * N + r * N / 400))); }
    const R = typeof ref === 'number' ? ref : fam === 'esp8266' ? 3.2 : this.sim.S.v[this.vio] - this.sim.S.v[this.g]; return Math.max(0, Math.min(N - 1, Math.floor(V / Math.max(R, .5) * N + r * .8)));
  }
  *pulse(p, l, to) { const T = this.T, t0 = T.u, S = this, wait = function* (v) { if (S.read(p) === v) return 1; T.cur.poll = () => S.read(p) === v; T.cur.u0 = T.u; T.u = t0 + to; yield; return S.read(p) === v; }; yield; if (!(yield* wait(l ? 0 : 1)) || !(yield* wait(l))) return 0; const a = T.u; if (!(yield* wait(l ? 0 : 1))) return 0; return Math.round(T.u - a); }
  watch(p) { const u = this.u(p); u.last = this.read(p); }
  ints() { const T = this.T; if (!T?.ints.size || this.on !== 1) return; for (const [p, k] of T.ints) { const u = this.u(p), v = this.read(p); if (v === u.last) continue; u.last = v; if (k.m === 1 || (v ? k.m === 3 : k.m === 2)) { const s = T.u, c = T.cur; T.u = this.sim.t * 1e6; try { const r = k.f(); if (r?.next) for (let i = 0; i < 1e5 && !r.next().done; i++); } catch (e) { return this.crash(e); } const d = T.u - this.sim.t * 1e6; T.u = s; T.cur = c; for (const r of this.run) if (r.u < this.sim.t * 1e6 + d && !r.poll) r.u += d; } } }
  // ---- связь с деталями ----
  i2c(a, drv) {
    const [d, c] = this.T.i2c || this.bd.i2c, D = this.sigs_.get(Number(d)) || [], K = this.sigs_.get(Number(c)) || []; let bad = 0; const L = this.sim.list.filter(q => addrOf(q) === a && q.c.pins.some(p => p.bus)); const ok = L.filter(q => D.some(x => x === q) && K.some(x => x === q) && this.onPin(q, d, 'sda') && this.onPin(q, c, 'scl'));
    if (ok.length > 1) this.sim.fault(ok[1], 'addr', 'stop', `Два модуля с одним адресом I2C 0x${a.toString(16)}`, `${ok[0].n} и ${ok[1].n} отвечают одновременно и мешают друг другу.`, 'Поменяйте адрес перемычкой на модуле или разведите по разным шинам', 'calc'); const q = ok.find(x => !drv || x.c.drv === drv); if (q) return q.alive?.() ? q : null;
    if (L[0] && !bad) this.note('i2c' + a, this.onPin(L[0], c, 'sda') ? `${L[0].n}: перепутаны SDA и SCL` : `${L[0].n} не отвечает: SDA и SCL должны идти на выводы ${d} и ${c}`); return null;
  }
  onPin(q, n, need) { const u = this.pins.get(Number(n)), p = q.c.pins.find(x => x.need === need); return u?.used && p && this.sim.top.same(q.id + '.' + p.id, this.q.id + '.' + u.id); }
  sigs(drv, pin) { const n = Number(pin); return (this.sigs_.get(n) || []).filter(q => (q.c.drv === drv || drv === 'irtx' && /irtx|irled/.test(q.c.id)) && (q.alive ? q.alive() : 1)); } sig(drv, pin) { return this.sigs(drv, pin)[0] || null; }
  find(drv) { return this.sim.list.find(q => q.c.drv === drv && (q.alive ? q.alive() : 1)) || null; } alive(q) { return q.alive ? q.alive() : !q.dead; }
  px(p, L) { for (const q of this.sigs_.get(p) || []) if (q.c.drv === 'pixels' && q.alive?.()) { q.see.px = L; q.see.glow = L.reduce((s, c) => Math.max(s, (c[0] + c[1] + c[2]) / 765), 0); } }
  uart(o) { if (!this.ser.includes(o)) this.ser.push(o); } tx(o, s) { if (o.n && !o.bt) return; this.txt = (this.txt + s).slice(-20000); this.sim.onSerial?.(this.q.id, s); } send(s) { for (const o of this.ser) if (!o.n || o.bt) { for (const b of new TextEncoder().encode(s)) o.inq.push(b); return; } }
  rf(on) { this.rfOn = on; this.pk = on ? this.sim.t + .05 : 0; this.peak = 0; } web(o) { this.site = o; } page(o, r) { this.last = r; } log(k, s) { (this.logs ||= []).push([k, s]); } radio(q, v) { this.sim.onRadio?.(q, v); } note(k, m) { this.sim.fault(this.q, 'c' + k, 'warn', 'В коде или соединениях: ' + m, m[0].toUpperCase() + m.slice(1) + '.', 'Поправьте код или вывод', 'calc'); }
  touch(p) { const q = (this.sigs_.get(p) || []).find(x => x.val('down')); return q ? 18 : 62; } chipT() { return this.sim.amb + 22 + (this.rfOn ? 12 : 0); } sleep(us) { this.slp = 2; this.on = 0; this.wait = us ? us / 1e6 : 1e12; for (const u of this.pins.values()) { u.pwm = null; this.drive(u); } this.act = []; } idle(us) { this.slp = us ? 1 : 0; } wakeOn(p, l) { this.wk = [p, l]; }
  // ---- железо каждый шаг ----
  post(h) {
    const S = this.sim.S, V = S.v, g = V[this.g], v5 = V[this.V5] - g, q = this.q, e = q.e, vio = V[this.vio] - g; q.v = vio; if (this.R5) { const vi = V[this.VIN] - g; this.R5.v = Math.max(0, Math.min(5, vi - 1.8)); this.Lv.i = Math.max(0, this.R5.i); this.p5 = Math.max(0, (vi - v5) * this.R5.i); if (vi > 20 && !this.burn) { this.burn = 1; this.sim.fault(q, 'vin', 'stop', `${q.n}: на VIN ${fN(vi)} В`, 'Плата держит на этом входе до 12 В, на пределе 20 В.', 'Поставьте понижающий преобразователь', 'calc', 1); } }
    this.R3.v = q.dead ? 0 : Math.max(0, Math.min(3.3, v5 - this.dr3)); this.L3.i = Math.max(0, this.R3.i); this.p3 = Math.max(0, (v5 - 3.3) * this.R3.i); if (this.USB) this.q.usb = this.USB.i;
    if (this.on === 0 && this.wait > 0) { this.wait -= h; if (this.slp === 2 && this.wk) { if (this.read(this.wk[0]) === (this.wk[1] ? 1 : 0)) this.wait = 0; } } const good = !q.dead && vio > this.vth; if (!good && this.on) { if (this.T && this.boots) { const n = (this.bo = (this.bo || 0) + 1); if (v5 > 1 || n > 1) this.sim.fault(q, 'brown', 'stop', 'Плата перезагружается: просело питание', `На плате ${fN(vio)} В, а нужно ${e.vio > 4 ? 'около 5' : '3,3'} В. Обычно это мотор, серво или Wi-Fi тянет ток из того же источника.`, 'Питайте силовую часть отдельно, добавьте конденсатор 470–1000 мкФ у платы, провода питания возьмите толще', 'calc'); } this.on = 0; this.wait = .02; this.run = []; this.act = []; for (const u of this.pins.values()) { u.pwm = null; this.drive(u); } } if (good && !this.on && this.wait <= 0) this.boot();
    const t = this.sim.t; if (this.pk && t >= this.pk) { this.peak = !this.peak; this.pk = t + (this.peak ? .0015 : .1); } this.core.i = q.dead ? 0 : !this.on ? this.slp === 2 ? this.bd.avr ? .006 : .0008 : .01 : this.slp ? .008 : this.rfOn ? this.peak ? e.pk : e.i : this.bd.avr ? e.i : e.i * .4; q.i = this.core.i; q.w = (this.p5 || 0) + this.p3 + vio * q.i * .7;
    for (const u of this.pins.values()) if (u.used) { const i = Math.abs(u.hi.i) + Math.abs(u.lo.i); u.s += i * h; u.cs += Math.abs(u.z.i) * h; if (u.z.w) u.vx = this.v(u); } if (this.act?.length) this.edges(); this.ints();
  }
  slow(h) {
    const q = this.q; let sum = 0; q.T = this.sim.amb + q.avg('w') * 35; if (this.H5) { const T = this.H5.step(this.p5 || 0, this.sim.amb, h); q.T = Math.max(q.T, T); if (T > 125) this.sim.fault(q, 'ldo', 'stop', `${q.n}: стабилизатор платы перегрелся`, `Он превращает в тепло ${fN(this.p5)} Вт: на VIN слишком много вольт для такого тока.`, 'Питайте плату через вход 5 В от понижающего модуля', 'est'); }
    for (const u of this.pins.values()) if (u.used) { const i = u.s / h, c = u.cs / h; u.s = u.cs = 0; u.i = i; sum += i; const mx = (q.e.ioMax || .02) * 1000, ab = this.bd.avr ? .04 : .04; if (u.dead) continue; u.t = i > ab ? u.t + h : 0; if (u.t > .05) { u.dead = 1; this.drive(u); this.sim.fault(q, 'io' + u.n, 'stop', `${q.n}: вывод ${u.id} сгорел`, `Через него ${fA(i)}, а предел 40 мА. Моторы, реле без модуля и светодиоды без резистора напрямую к плате не подключают.`, 'Поставьте транзистор или драйвер, к светодиоду резистор', 'calc'); this.sim.edge1 = 1; } else if ((u.tw = i * 1000 > mx * 1.1 ? (u.tw || 0) + 1 : 0) > 3) this.sim.fault(q, 'iow' + u.n, 'warn', `${q.n}: вывод ${u.id} перегружен`, `${fA(i)} при рекомендованных ${mx} мА.`, 'Увеличьте резистор или поставьте транзистор', 'calc'); if (c > .008 && (u.tc = (u.tc || 0) + 1) > 2) { this.sim.fault(q, 'lv' + u.n, 'stop', `${q.n}: на вывод ${u.id} пришло лишнее напряжение`, `${fN(u.vx || 0)} В при питании вывода ${fN(q.v)} В, через защиту вывода течёт ${fA(c)}.`, 'Поставьте делитель из двух резисторов или преобразователь уровней', 'calc'); } else if (c > .0008) this.sim.fault(q, 'lvw' + u.n, 'warn', `${q.n}: вывод ${u.id} получает больше, чем положено`, `${fN(u.vx || 0)} В, вывод рассчитан на ${fN(q.e.vio)} В. Часто работает, но срок службы не обещан.`, 'Поставьте делитель 1 кОм и 2 кОм', 'calc'); }
    if (sum > .2) this.sim.fault(q, 'iosum', 'stop', `${q.n}: все выводы вместе отдают ${fA(sum)}`, 'Предел для микросхемы 200 мА.', 'Питайте нагрузки через транзисторы', 'calc'); q.pins = sum;
  }
}
