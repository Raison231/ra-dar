/* РаДар · дерево взаимосвязей профиля. Собирает код рождения, тесты и журнал разборов
   в одну живую карту: сильные стороны, тени, навыки, инсайты и архетипы — и связи между ними.
   RATree.build({name, ds, tests, log, rentgen}) → data · RATree.mount(el, data) */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BR = [
    { k: 'str', n: 'Сильные стороны', c: '#8EE3B4' },
    { k: 'sk', n: 'Навыки', c: '#9be7ff' },
    { k: 'ins', n: 'Инсайты', c: '#E8C27A' },
    { k: 'arc', n: 'Архетипы', c: '#CDBBFF' },
    { k: 'sh', n: 'Тени', c: '#FF6A55' }
  ];
  function build(o) {
    const B = {}; BR.forEach(b => B[b.k] = []); const seen = new Set(), links = [];
    const add = (k, t, src, g) => { if (!t) return -1; const key = k + ':' + String(t).toLowerCase(); if (seen.has(key)) { const it = B[k].find(x => x.t.toLowerCase() === String(t).toLowerCase()); if (it && src && !it.src.includes(src)) it.src.push(src); return B[k].indexOf(it); } seen.add(key); B[k].push({ t: String(t), src: src ? [src] : [], g }); return B[k].length - 1; };
    const RC = window.RACODE, c = RC && o.ds && RC.code(o.ds);
    if (c) {
      c.pos.forEach((p, i) => {
        const A = p.arch, g = 'pos' + i, src = p.n + ' · ' + p.v;
        add('arc', A.name, src, g);
        const s = A.strengths.slice(0, 2).map(t => add('str', t, src, g)), h = A.shadows.slice(0, 1).map(t => add('sh', t, src, g));
        s.forEach(a => h.forEach(b => links.push(['str', a, 'sh', b])));
        A.skills.slice(0, 1).forEach(t => add('sk', t, src, g));
      });
      const d = RC.daily(c.pos[3].v); add('ins', d.insight, 'инсайт дня'); add('ins', d.question, 'вопрос дня');
    }
    (o.tests || []).forEach(t => { (t.skills || []).forEach(s => add('sk', s, t.name)); if (t.arch) add('arc', t.arch, t.name); });
    (o.log || []).forEach(x => { if (x.k === 'test' && x.tags) x.tags.forEach(t => add('arc', t, x.t)); });
    (o.insights || []).forEach(t => add('ins', t, 'разборы'));
    BR.forEach(b => B[b.k] = B[b.k].slice(0, 9));
    return { name: o.name || 'Ты', B, links: links.filter(l => B[l[0]][l[1]] && B[l[2]][l[3]]), count: BR.reduce((s, b) => s + B[b.k].length, 0), sources: (o.log || []).length + (o.tests || []).length + (c ? 1 : 0) };
  }
  function svg(D, act) {
    const W = 600, H = 600, cx = 300, cy = 300, pos = {};
    let g = `<defs><radialGradient id="rtG"><stop offset="0" stop-color="#E8C27A" stop-opacity=".35"/><stop offset="1" stop-color="#E8C27A" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="120" fill="url(#rtG)"/>`;
    g += `<circle cx="${cx}" cy="${cy}" r="250" fill="none" stroke="#F4F1EB" stroke-opacity=".06" stroke-dasharray="2 8"><animateTransform attributeName="transform" type="rotate" from="0 300 300" to="360 300 300" dur="90s" repeatCount="indefinite"/></circle>`;
    BR.forEach((b, i) => {
      const a = -Math.PI / 2 + i / BR.length * Math.PI * 2, hx = cx + 130 * Math.cos(a), hy = cy + 130 * Math.sin(a), items = D.B[b.k], on = !act || act === b.k;
      const n = items.length;
      items.forEach((it, j) => {
        const sp = Math.min(1.05, .22 * Math.max(n - 1, 1)), aa = a + (n > 1 ? (j / (n - 1) - .5) * sp : 0), r = 215 + (j % 2) * 34, lx = cx + r * Math.cos(aa), ly = cy + r * Math.sin(aa);
        pos[b.k + j] = [lx, ly];
        g += `<path d="M${hx.toFixed(1)} ${hy.toFixed(1)} Q${(cx + 175 * Math.cos(aa)).toFixed(1)} ${(cy + 175 * Math.sin(aa)).toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)}" fill="none" stroke="${b.c}" stroke-opacity="${on ? .45 : .08}" stroke-width="1.4" class="rt-l" style="animation-delay:${(.3 + i * .12 + j * .05).toFixed(2)}s"/>`;
        g += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="${it.src.length > 1 ? 8 : 6}" fill="${b.c}" fill-opacity="${on ? .95 : .15}" class="rt-n" style="animation-delay:${(.6 + i * .12 + j * .05).toFixed(2)}s"><title>${esc(it.t)}</title></circle>`;
      });
      g += `<path d="M${cx} ${cy} L${hx.toFixed(1)} ${hy.toFixed(1)}" stroke="${b.c}" stroke-opacity="${on ? .7 : .15}" stroke-width="2.4" class="rt-l"/>`;
      g += `<g class="rt-h" data-k="${b.k}" style="cursor:pointer"><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="27" fill="#141217" stroke="${b.c}" stroke-width="${act === b.k ? 3 : 2}" stroke-opacity="${on ? 1 : .35}"/><text x="${hx.toFixed(1)}" y="${(hy + 7).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-weight="700" font-size="19" fill="${b.c}">${n}</text></g>`;
      const tx = hx, ty = hy + (Math.sin(a) < -.3 ? -38 : 44);
      g += `<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="12.5" letter-spacing=".8" paint-order="stroke" stroke="#0E0D11" stroke-width="4" fill="${b.c}" fill-opacity="${on ? .9 : .3}">${b.n.toUpperCase()}</text>`;
    });
    D.links.forEach(([k1, i1, k2, i2]) => { const p = pos[k1 + i1], q = pos[k2 + i2]; if (!p || !q) return; const on = !act || act === k1 || act === k2; g += `<path d="M${p[0].toFixed(1)} ${p[1].toFixed(1)} Q${cx} ${cy} ${q[0].toFixed(1)} ${q[1].toFixed(1)}" fill="none" stroke="#F4F1EB" stroke-opacity="${on ? .14 : .03}" stroke-dasharray="3 5"/>`; });
    g += `<circle cx="${cx}" cy="${cy}" r="44" fill="#E8C27A"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" font-family="Manrope,sans-serif" font-weight="800" font-size="17" fill="#0E0D11">${esc((D.name || 'Ты').slice(0, 9))}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="rt-svg" role="img" aria-label="Дерево взаимосвязей">${g}</svg>`;
  }
  const CSS = `.rt{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px;align-items:start}@media(max-width:820px){.rt{grid-template-columns:minmax(0,1fr)}}
.rt-svg{width:100%;height:auto;max-width:560px;display:block;margin:0 auto}.rt-l{stroke-dasharray:400;stroke-dashoffset:400;animation:rtD 1.6s forwards}.rt-n{opacity:0;animation:rtP .6s forwards}
@keyframes rtD{to{stroke-dashoffset:0}}@keyframes rtP{from{opacity:0}to{opacity:1}}
.rt-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.rt-tabs button{padding:7px 12px;border-radius:999px;border:1px solid rgba(244,241,235,.14);background:none;color:inherit;font:800 12.5px Manrope,system-ui;cursor:pointer}.rt-tabs button.on{background:var(--bc);color:#0E0D11;border-color:var(--bc)}
.rt-li{display:grid;gap:7px}.rt-li div{padding:10px 12px;border-radius:14px;border:1px solid rgba(244,241,235,.08);background:rgba(244,241,235,.03);position:relative;padding-left:46px;font-size:14.5px;animation:rtP .4s both}.rt-li div:before{content:"";position:absolute;left:11px;top:11px;width:24px;height:24px;border-radius:50%;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bc) 45%,transparent);background:radial-gradient(circle,var(--bc) 0 2.4px,transparent 3px),radial-gradient(circle,transparent 6.4px,color-mix(in srgb,var(--bc) 38%,transparent) 7px 7.6px,transparent 8.2px),conic-gradient(from 20deg,transparent 0 68%,color-mix(in srgb,var(--bc) 60%,transparent))}.rt-li small{display:block;color:rgba(244,241,235,.5);font-size:12px;margin-top:2px}
.rt-st{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:rgba(244,241,235,.6);margin-top:10px}.rt-st b{color:#F4F1EB;font:700 18px JetBrains Mono,monospace;margin-right:4px}`;
  function mount(el, D) {
    if (!document.getElementById('rt-css')) { const s = document.createElement('style'); s.id = 'rt-css'; s.textContent = CSS; document.head.append(s); }
    let act = null;
    const draw = () => {
      const show = act ? BR.filter(b => b.k === act) : BR;
      el.innerHTML = `<div class="rt"><div>${svg(D, act)}<div class="rt-st"><span><b>${D.count}</b>узлов</span><span><b>${D.links.length}</b>связей</span><span><b>${D.sources}</b>источников</span></div></div>
        <div><div class="rt-tabs"><button class="${act ? '' : 'on'}" style="--bc:#F4F1EB" data-k="">Все</button>${BR.map(b => `<button class="${act === b.k ? 'on' : ''}" style="--bc:${b.c}" data-k="${b.k}">${b.n} · ${D.B[b.k].length}</button>`).join('')}</div>
        <div class="rt-li">${show.map(b => D.B[b.k].slice(0, act ? 9 : 3).map((it, j) => `<div style="--bc:${b.c};animation-delay:${(j * .04).toFixed(2)}s">${esc(it.t)}<small>${esc(b.n)}${it.src.length ? ' · ' + esc(it.src.join(' · ')) : ''}</small></div>`).join('')).join('')}</div></div></div>`;
      el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k || null; act = b.classList.contains('rt-h') && act === k ? null : k; draw(); });
    };
    draw();
  }
  window.RATree = { build, mount, BR };
})();
