/* node --test server/test/ra-dice.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), D = require('../../game/dice.js');
const ro = Array.from({ length: 6 }, (_, i) => 10 - i * 1.4 - .03), F = { ro, h: ro.map((_, r) => r * .7 + .185), core: 1.52 }, R = .7;
test('кубик не проваливается в клетки, ложится на грань и не выкатывается за поле', () => {
  let slips = 0; for (let i = 0; i < 40; i++) { const t = D.plan(F, R, [i * .618 % 1, (i * .377 + .1) % 1]); assert.ok(t); if (t.slip) { slips++; assert.notEqual(t.slip.f, t.face); }
    for (const f of t.frames) for (const v of D.VERT) { const q = D.rot(f.slice(3), v.map(x => x * R)), d = Math.hypot(f[0] + q[0], f[2] + q[2]), k = ro.filter(x => x >= d).length - 1; if (k >= 0 && d > F.core) assert.ok(Math.min(F.h[k] - f[1] - q[1], ro[k] - d) < .09, 'кубик внутри клетки'); }
    const e = t.frames[t.frames.length - 1], low = Math.min(...D.N.map(n => D.rot(e.slice(3), n)[1])); assert.ok(low < -.998); assert.ok(Math.hypot(e[0], e[2]) < 10.1); }
  assert.ok(slips >= 6, 'скатывается с края: ' + slips);
});
test('кубик облетает фигуры', () => { for (let i = 0; i < 12; i++) assert.ok(D.plan(F, R, [i / 12, .7], [[6, 3], [-4, 5]])); });
