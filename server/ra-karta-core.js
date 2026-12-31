/* РаДар · карта личности: правила, общие для сайта, кабинета Александра и сервера. Тексты лежат в kl/texts.js.
   После Рентгена тесты открываются главами: 3 (нужны любые 2) → 2 → 3 (любые 2) → 2 → 2 → 1. Уже пройденный тест открыт всегда.
   Карта собирается из 48 модулей: у каждого своё условие, поэтому после каждого теста открывается что-то новое.
   chapters(ids, passed) · modules(ids) · opened(mod, passed) · done(ids, passed) · latest(results) · merge(results, packs) */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.RAKARTA = f(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FIRST = 'rentgen', BASE = [FIRST, 'love', 'bound', 'fear', 'success', 'money', 'path', 'roots', 'lead', 'self', 'energy', 'emo', 'time'];
  const FK = ['fail', 'judge', 'shine', 'delay', 'blame', 'over', 'ctrl', 'worth', 'money', 'bound', 'past', 'aim'];
  const PLAN = [[3, 2], [2, 2], [3, 2], [2, 2], [2, 2], [1, 1]], CORE = PLAN.reduce((a, x) => a + x[0], 0);
  const has = (p, id) => p instanceof Set ? p.has(id) : p.includes(id), size = p => p instanceof Set ? p.size : new Set(p).size;
  /* список тестов по порядку: встроенные, затем добавленные Александром. custom: [{id, hidden}] в порядке появления */
  const order = custom => { const off = new Set((custom || []).filter(c => c.hidden).map(c => c.id)); return [...BASE, ...(custom || []).map(c => c.id).filter(id => !BASE.includes(id))].filter(id => !off.has(id)); };

  function chapters(ids, passed) {
    const L = ids.filter(x => x !== FIRST), C = []; let i = 0;
    for (const [n, need] of PLAN) { const part = L.slice(i, i + n); if (!part.length) break; C.push({ n: C.length + 1, ids: part, need: Math.min(need, part.length) }); i += n; }
    const more = L.slice(i), later = k => C.slice(k + 1).reduce((a, c) => a + c.ids.filter(x => has(passed, x)).length, 0);
    let open = size(passed) > 0;
    C.forEach((c, k) => {
      c.got = c.ids.filter(x => has(passed, x)).length; c.open = open; c.full = c.got === c.ids.length;
      /* тесты, пройденные до появления глав, идут в зачёт предыдущих: никто не откатывается назад */
      c.ok = open && c.got + later(k) >= c.need; c.left = Math.max(0, c.need - c.got - later(k)); open = c.ok;
    });
    /* тесты, которые Александр добавит сверх плана, открываются после первой главы и карту не задерживают */
    if (more.length) C.push({ n: C.length + 1, ids: more, need: 0, extra: true, got: more.filter(x => has(passed, x)).length, open: !!(C[0] && C[0].ok), ok: true, left: 0, full: more.every(x => has(passed, x)) });
    return C;
  }
  const chapterOf = (C, id) => C.find(c => c.ids.includes(id));
  const locked = (id, C, passed) => { if (id === FIRST || has(passed, id)) return false; const c = chapterOf(C, id); return c ? !c.open : !size(passed); };
  const main = ids => ids.filter(x => x !== FIRST).slice(0, CORE);
  const done = (ids, passed) => has(passed, FIRST) && main(ids).every(x => has(passed, x));

  const PAIRS = [['love', 'bound'], ['love', 'fear'], ['bound', 'fear'], ['fear', 'success'], ['success', 'money'], ['path', 'success'], ['roots', 'money'], ['roots', 'love'], ['lead', 'money'], ['self', 'money'], ['energy', 'self'], ['emo', 'energy'], ['time', 'success'], ['emo', 'time']];
  /* sec: core ядро, sph сферы, rel связи, law закономерности, skill навыки, whole целое */
  function modules(ids) {
    const M = [], add = (sec, id, need, x) => M.push(Object.assign({ n: 0, sec, id, need }, x)), S = main(ids), extra = ids.filter(x => x !== FIRST && !S.includes(x));
    ['now', 'radar', 'knot', 'rock', 'born'].forEach(id => add('core', id, { n: 1 }));
    S.forEach(t => add('sph', 's-' + t, { t: [t] }, { t })); extra.forEach(t => add('sph', 's-' + t, { t: [t] }, { t, extra: true }));
    PAIRS.forEach(([a, b]) => add('rel', `r-${a}-${b}`, { t: [a, b] }, { a, b }));
    [['echo', 2], ['faces', 3], ['charge', 4], ['loop', 4], ['words', 5], ['gain', 6], ['dispute', 7], ['course', 8]].forEach(([id, n]) => add('law', id, { n }));
    if (S.length < CORE) add('law', 'year', { n: 9 });
    [['skills', 9], ['ready', 10], ['grow', 11], ['power', 12]].forEach(([id, n]) => add('skill', id, { n }));
    ['formula', 'manual', 'point', 'route'].forEach(id => add('whole', id, { all: true }));
    M.forEach((m, i) => m.n = i + 1); return M;
  }
  const opened = (m, passed, ids) => m.need.all ? done(ids, passed) : m.need.t ? m.need.t.every(x => has(passed, x)) : size(passed) >= m.need.n;

  /* последний результат каждого теста; повторы остаются для динамики */
  const latest = R => { const m = {}; R.slice().sort((a, b) => a.at - b.at).forEach(r => { if (r.pack && Array.isArray(r.v) && r.v.length === 12) m[r.pack] = r; }); return m; };
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const parse = s => { if (typeof s !== 'string') return s || { t: '', o: [] }; const p = s.split('|'); return { t: p[0], o: p.slice(2).map(x => { const [tx, w] = x.split('~'), ww = {}; (w || '').split(',').filter(Boolean).forEach(kv => { const [k, v] = kv.split(':'); ww[k.trim()] = +v; }); return [tx, ww]; }).filter(o => o[0]) }; };
  /* насколько тест вообще измеряет каждую грань, от 0 до 1: грань, о которой не спрашивали, не считаем свободной */
  function weigh(pack, r) {
    const w = FK.map(() => 0), Q = pack && pack.id !== FIRST ? [...(pack.q || []), ...(pack.r || [])].map(parse) : [];
    Q.forEach(q => FK.forEach((k, i) => w[i] += Math.max(0, ...(q.o || []).map(o => (o[1] || {})[k] || 0))));
    const mx = Math.max(...w); return mx > 0 ? w.map(x => x / mx) : FK.map((_, i) => r && r.pack !== FIRST ? (r.v[i] > .04 ? 1 : 0) : 1);
  }
  function merge(results, packs) {
    const R = latest(results), P = Object.fromEntries((packs || []).map(p => [p.id, p])), ids = Object.keys(R).sort((a, b) => R[a].at - R[b].at), tests = {}, ev = {};
    FK.forEach(k => ev[k] = []);
    ids.forEach(id => {
      const r = R[id], p = P[id], w = weigh(p, r), top = FK.map((k, i) => [k, r.v[i], w[i]]).filter(x => x[2] >= .18).sort((a, b) => b[1] * (.5 + b[2] / 2) - a[1] * (.5 + a[2] / 2));
      const big = w.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, id === FIRST ? 12 : 5).filter(x => x[0] > 0), sw = big.reduce((a, x) => a + x[0], 0) || 1;
      const t = clamp(big.reduce((a, [x, i]) => a + x * r.v[i], 0) / sw, 0, 1);
      tests[id] = { id, r, w, t, free: 1 - t, top: top.map(x => x[0]), low: top.slice().sort((a, b) => a[1] - b[1]).map(x => x[0]) };
      const Q = {}; if (p) [...(p.q || []), ...(p.r || [])].map(parse).forEach(q => Q[q.t] = q);
      (r.answers || []).forEach((a, i) => { const o = a.w || ((Q[a.q] && (Q[a.q].o || []).find(x => x[0] === a.pick)) || [])[1]; if (!o) return; Object.entries(o).forEach(([k, x]) => { if (ev[k] && Math.abs(x) >= .3) ev[k].push({ id, i, q: a.q, a: a.pick, x: +x, c: +a.charge || 0, text: a.text || '' }); }); });
    });
    const facet = FK.map((k, i) => { let s = 0, w = 0; ids.forEach(id => { const x = tests[id].w[i]; if (x >= .18) { s += tests[id].r.v[i] * x; w += x; } }); return w ? s / w : null; });
    FK.forEach(k => ev[k].sort((a, b) => Math.abs(b.x) * (.6 + b.c) - Math.abs(a.x) * (.6 + a.c)));
    const known = FK.map((k, i) => [k, facet[i]]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
    return { ids, tests, ev, facet, known, top: known.map(x => x[0]), t: mean(known.map(x => x[1])), free: 1 - mean(known.map(x => x[1])) };
  }
  return { FIRST, BASE, FK, PLAN, CORE, PAIRS, order, chapters, chapterOf, locked, main, done, modules, opened, latest, merge, parse, mean, clamp };
});
