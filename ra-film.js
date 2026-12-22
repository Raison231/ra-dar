/* РаДар · разбор-фильм по дате рождения на авторской модели.
   Работает на главной (движок матрицы RAENG из index.html): приветствие → как считается код →
   живая сборка матрицы РаДар (спираль даты, шестиугольник, расчёт и сила цифр) → каждый блок распаковки
   на весь экран → персонаж кода → уровень 2 (пятая энергия, MIGI) → уровень 3 (тизер) → финал.
   Автопроигрывание по модулям, прогресс-сторис внизу, свободная прокрутка. RAFilm.start(дата, имя). */
(function () {
  const AC = '#FFB21A';
  const CSS = `
html[data-film]{scroll-snap-type:y mandatory}
#film{position:relative}
#film .sc{position:relative;min-height:100svh;scroll-snap-align:start;display:flex;align-items:center;justify-content:center;padding:calc(80px + env(safe-area-inset-top)) 18px calc(118px + env(safe-area-inset-bottom));overflow:hidden;isolation:isolate}
#film .sc.tall{align-items:flex-start}
#film .in{position:relative;z-index:2;width:min(1100px,100%);display:grid;gap:16px}
#film .glow{position:absolute;inset:-20%;z-index:0;background:radial-gradient(45% 40% at 70% 35%,rgba(255,178,26,.16),transparent 70%),radial-gradient(40% 40% at 15% 85%,rgba(255,178,26,.07),transparent 70%);opacity:0;transition:opacity 1.4s}
#film .sc.on .glow{opacity:1}
#film .fk{font:800 11.5px/1.2 var(--ui);letter-spacing:.16em;text-transform:uppercase;color:${AC}}
#film .a{opacity:0;transform:translateY(26px);filter:blur(6px);transition:opacity .9s cubic-bezier(.2,.9,.2,1),transform .9s cubic-bezier(.2,.9,.2,1),filter .9s}
#film .sc.on .a{opacity:1;transform:none;filter:none}
#film .sc.on .d1{transition-delay:.15s}#film .sc.on .d2{transition-delay:.35s}#film .sc.on .d3{transition-delay:.6s}#film .sc.on .d4{transition-delay:.85s}#film .sc.on .d5{transition-delay:1.1s}
#film .t1{font-size:clamp(36px,6.6vw,76px);line-height:1}#film .t2{font-size:clamp(26px,4.4vw,46px);line-height:1.05}
#film .lead{font-size:clamp(17px,2vw,20px);color:var(--mu);max-width:56ch;margin:0}
#film .center{text-align:center;justify-items:center}
#film .dt{display:flex;gap:min(6px,1vw);flex-wrap:nowrap;justify-content:center;font:700 min(92px,8.4vw)/1 var(--num)}
#film .dt span{display:inline-grid;place-items:center;width:1.05em;height:1.3em;border-radius:.18em;background:rgba(255,178,26,.06);border:1px solid rgba(255,178,26,.3);color:${AC};opacity:0;transform:translateY(-40px) rotateX(70deg);transition:all .7s cubic-bezier(.3,1.4,.5,1)}
#film .dt span.p{width:.4em;background:none;border:0}#film .sc.on .dt span{opacity:1;transform:none}
#film .sum{font:700 clamp(18px,3.6vw,32px)/1.6 var(--num);text-align:center;color:var(--mu)}#film .sum b{color:${AC}}
#film .chain{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;font:700 clamp(22px,4vw,34px) var(--num)}
#film .chain b{display:inline-grid;place-items:center;min-width:1.9em;height:1.9em;padding:0 .35em;border-radius:14px;border:1px solid rgba(255,178,26,.5);background:rgba(255,178,26,.1);color:${AC};box-shadow:0 0 24px rgba(255,178,26,.25)}#film .chain i{font-style:normal;opacity:.4}
#film .mx{margin:0;width:100%;max-width:1100px}
#film .mxw{display:grid;gap:10px;width:100%}
#film .mxs .mx svg{max-height:calc(100svh - 270px);width:auto;max-width:100%;margin:0 auto}
@media(max-width:719px){#film .sc.mxs{padding-left:6px;padding-right:6px;padding-top:calc(70px + env(safe-area-inset-top))}#film .mxs .mx{border-radius:24px;padding:6px}#film .mxs .t2{font-size:22px}#film .mxs .mxw{gap:6px}}
#film .bk{opacity:1;transform:none;border-radius:28px;padding:clamp(16px,3vw,28px);background:radial-gradient(700px 300px at 85% 0%,rgba(255,178,26,.08),transparent 70%),var(--bg)}
#film .bk .ic{font:800 15px var(--num)!important}
#film .sc .bk>*{opacity:0;transform:translateY(16px);transition:opacity .7s,transform .7s}
#film .sc.on .bk>*{opacity:1;transform:none}
${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `#film .sc.on .bk>*:nth-child(${i}){transition-delay:${(i * .18).toFixed(2)}s}`).join('')}
#film .sc.on .bk svg.viz>*{animation:fvz .8s both}
${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => `#film .sc.on .bk svg.viz>*:nth-child(${i}){animation-delay:${(.3 + i * .09).toFixed(2)}s}`).join('')}
@keyframes fvz{from{opacity:0;transform:translateY(8px)}}
#film .pers{display:grid;grid-template-columns:auto minmax(0,1fr);gap:22px;align-items:center}@media(max-width:620px){#film .pers{grid-template-columns:minmax(0,1fr)}}
#film .emb{width:clamp(140px,30vw,210px);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;position:relative;background:radial-gradient(circle,rgba(255,178,26,.28),transparent 70%);font:700 clamp(54px,10vw,84px)/1 var(--num);color:${AC}}
#film .emb:before,#film .emb:after{content:"";position:absolute;inset:0;border-radius:50%;border:1px dashed rgba(255,178,26,.6);animation:frot 30s linear infinite}#film .emb:after{inset:14%;border-style:solid;opacity:.4;animation-duration:18s;animation-direction:reverse}
@keyframes frot{to{transform:rotate(360deg)}}
#film .cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}@media(max-width:760px){#film .cards{grid-template-columns:minmax(0,1fr)}}
#film .card{padding:16px;border-radius:20px;border:1px solid var(--ln);background:var(--cd)}#film .card h4{margin:0 0 8px;font:800 12px/1 var(--ui);letter-spacing:.12em;text-transform:uppercase;color:${AC}}#film .card p{margin:0;font-size:15px}
#film .dbl{display:grid;gap:8px}#film .dbl>div{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:start;padding:12px 14px;border-radius:16px;border:1px solid var(--ln)}#film .dbl>div>b{font:700 22px/1.2 var(--num);color:${AC}}#film .dbl strong{display:block;font-size:15px}#film .dbl span{font-size:14.5px;color:var(--mu)}
#film .lock .veil{position:absolute;inset:0;z-index:3;display:grid;place-items:center;padding:20px;background:linear-gradient(180deg,rgba(7,8,10,.25),rgba(7,8,10,.88) 55%);border-radius:24px}
#film .lock .tb{filter:blur(7px);pointer-events:none;user-select:none;max-height:70svh;overflow:hidden}
#film .vc{max-width:440px;text-align:center;display:grid;gap:12px;justify-items:center}#film .vc svg{width:64px;height:64px}
#film .unl{animation:funl 1.2s cubic-bezier(.2,.9,.2,1)}@keyframes funl{from{filter:blur(10px);opacity:.3}}
#film .lv{display:inline-flex;gap:6px;align-items:center;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,178,26,.55);font:800 12px var(--ui);letter-spacing:.06em;color:${AC}}
#film .five{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;align-items:center;padding:20px;border-radius:26px;border:1px solid rgba(255,178,26,.45);background:radial-gradient(90% 120% at 0% 0%,rgba(255,178,26,.14),transparent 70%)}@media(max-width:620px){#film .five{grid-template-columns:minmax(0,1fr)}}
#film .tail{display:flex;gap:8px;flex-wrap:wrap}#film .tail span{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font:700 18px var(--num);border:1px solid rgba(255,178,26,.45);color:${AC}}
#film .grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(max-width:700px){#film .grid2{grid-template-columns:minmax(0,1fr)}}
#film .sph{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:8px}#film .sph div{padding:12px 14px;border-radius:16px;border:1px solid var(--ln);font-size:14.5px}#film .sph b{display:block;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:${AC};margin-bottom:4px}
#film .pay{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}@media(max-width:700px){#film .pay{grid-template-columns:minmax(0,1fr)}}
#film .pay div{display:flex;gap:12px;align-items:flex-start;padding:13px 14px;border-radius:16px;border:1px solid var(--ln);background:var(--cd);font-size:14.5px}
#film .pay i{font-style:normal;flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:rgba(255,178,26,.14);color:${AC};font:800 13px var(--num)}#film .pay b{display:block;font-size:15px;margin-bottom:2px}
#film .price{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:18px;border-radius:24px;border:1px solid rgba(255,178,26,.55);background:linear-gradient(110deg,rgba(255,178,26,.12),transparent 70%)}
#film .btns{display:flex;gap:10px;flex-wrap:wrap}
#film .saved{display:inline-flex;gap:8px;align-items:center;padding:8px 14px;border-radius:999px;background:rgba(142,227,180,.1);border:1px solid rgba(142,227,180,.4);color:#8EE3B4;font-weight:800;font-size:14px}
#film .next{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}@media(max-width:760px){#film .next{grid-template-columns:minmax(0,1fr)}}
#film .next a{display:flex;gap:12px;align-items:center;padding:14px;border-radius:20px;border:1px solid var(--ln);text-decoration:none;background:var(--cd)}#film .next a svg{width:54px;height:54px;flex:none}#film .next b{display:block}#film .next span{font-size:13px;color:var(--mu)}
#film .hint2{font-size:13.5px;color:var(--mu)}
#fctl{position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:45;display:flex;flex-direction:column;gap:8px;width:min(560px,calc(100% - 20px));padding:10px 12px;border-radius:22px;background:rgba(14,13,17,.86);border:1px solid rgba(255,178,26,.22);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);font-family:var(--ui);color:#F1EEE6}
#fctl .segs{display:flex;gap:3px}#fctl .segs i{flex:1;height:4px;border-radius:3px;background:rgba(241,238,230,.16);overflow:hidden;cursor:pointer;position:relative}#fctl .segs i b{position:absolute;inset:0;width:0;background:${AC};border-radius:3px}#fctl .segs i.done b{width:100%}
#fctl .ctr{display:flex;align-items:center;gap:4px}#fctl .lbl{flex:1;font:700 13px/1.2 var(--ui);color:rgba(241,238,230,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fctl .lbl b{color:#F1EEE6}
#fctl button{min-height:36px;padding:0 10px;border-radius:999px;border:0;background:none;color:inherit;font:800 13px var(--ui);cursor:pointer;display:inline-flex;gap:6px;align-items:center}#fctl button.on{background:${AC};color:#07080A}
#fbar{position:fixed;left:0;top:0;height:3px;z-index:60;background:linear-gradient(90deg,#FF6A55,${AC});width:0;transition:width .4s}
@media(prefers-reduced-motion:reduce){#film .a,#film .bk>*{transition:none!important;opacity:1!important;transform:none!important;filter:none!important}}`;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sumD = n => String(n).split('').reduce((a, c) => a + (+c || 0), 0);
  const dr = n => { n = Math.abs(n); if (!n) return 0; return n % 9 || 9; };
  const chainFull = n => { const a = [n]; while (a[a.length - 1] > 9) a.push(sumD(a[a.length - 1])); return a; };
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const SPH = { money: 'Деньги', love: 'Любовь', work: 'Дело', body: 'Тело', growth: 'Рост' };
  const authed = () => !!(window.RA && RA.tok && RA.tok());
  const $ = s => document.querySelector(s);
  const valid = ds => { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(ds || ''); return m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12 && +m[3] > 1900 && +m[3] <= new Date().getFullYear(); };

  /* код рождения + числа целого (MIGI · Код резонанса) */
  function model(ds) {
    const R = window.RACODE, E = R.E, c = R.code(ds), m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(ds), digits = (m[1] + m[2] + m[3]).split('').map(Number);
    const P = c.pos.map(p => Object.assign({}, p, { ch: chainFull(p.v), fin: [11, 22, 33].includes(p.v) ? p.v : dr(p.v), red: dr(p.v) }));
    const raw = P.map(p => p.v), W = raw.reduce((a, b) => a + b, 0), WC = chainFull(W), v5 = dr(W);
    const BR = Math.abs(raw[3] - raw[0]) || 9, BC = chainFull(BR), bridge = dr(BR);
    const main = new Set(P.map(p => p.red)), dg = new Set([...P.flatMap(p => p.ch), ...WC].filter(x => x > 9).flatMap(x => String(x).split('').map(Number)));
    const hidden = [...dg].filter(x => !main.has(x)).sort(), quiet = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(x => !dg.has(x) && !main.has(x));
    const type = [3, 6, 9].includes(P[2].red) ? 'axis' : 'ring';
    let t = P[2].red; const tail = []; for (let i = 0; i < 6; i++) { tail.push(t); t = dr(t * 2); }
    const cyc = { '1-4-7': 0, '2-5-8': 0, '3-6-9': 0 }; P.forEach(p => { cyc[[1, 4, 7].includes(p.red) ? '1-4-7' : [2, 5, 8].includes(p.red) ? '2-5-8' : '3-6-9']++; });
    return { ds, digits, P, W, WC, v5, BR, BC, bridge, hidden, quiet, type, tail, cyc, dbl: P.filter(p => p.v > 9), persona: P[2].arch, c, E };
  }
  const lockSvg = `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="30" stroke="${AC}" stroke-opacity=".35" stroke-dasharray="3 6"><animateTransform attributeName="transform" type="rotate" from="0 32 32" to="360 32 32" dur="12s" repeatCount="indefinite"/></circle><rect x="20" y="29" width="24" height="18" rx="5" stroke="${AC}" stroke-width="2.4"/><path d="M25 29v-5a7 7 0 0 1 14 0v5" stroke="${AC}" stroke-width="2.4"/><circle cx="32" cy="38" r="2.5" fill="${AC}"/></svg>`;

  function extBody(M) {
    const E = M.E, e5 = E[M.v5], eb = E[M.bridge], core = M.P[3];
    const tl = { axis: ['Осевой код', 'держатель канала: реализация стоит на оси 3 · 6 · 9 — ты собираешь людей и смыслы вокруг себя.'], ring: ['Кольцевой код', 'разгонщик: реализация ходит по кольцу 1-2-4-8-7-5 — ты растёшь через движение и смену циклов.'] }[M.type];
    const cy = Object.entries(M.cyc).sort((a, b) => b[1] - a[1])[0], CYN = { '1-4-7': 'создание → структура → чистая энергия: ты превращаешь импульс в систему', '2-5-8': 'контакт → суть → материя: из встречи у тебя рождается результат', '3-6-9': 'поток → сердце → источник: ты проводник смыслов' };
    return `<div class="lv">уровень 2 · расширенный разбор</div>
      <h2 class="t1" style="margin:12px 0 4px">Пятая энергия и числа целого</h2><p class="lead">Четыре числа — это части. Сложенные целиком, они дают пятое — частоту, которую ты излучаешь, когда включён полностью.</p>
      <div class="five" style="margin-top:16px"><div class="emb" style="width:150px">${M.v5}</div><div style="display:grid;gap:8px">
        <div class="fk">5-е число · после сути · куда ты растёшь</div>
        <div class="chain" style="font-size:22px;justify-content:flex-start">${M.P.map(p => `<b>${p.v}</b>`).join('<i>+</i>')}<i>=</i>${M.WC.map((x, j) => `<b>${x}</b>${j < M.WC.length - 1 ? '<i>→</i>' : ''}`).join('')}</div>
        <h3 class="t2">${esc(e5.noun)} · ${esc(e5.el)}</h3>
        <p style="margin:0">Это энергия следующего уровня: ${esc(e5.ess)}. Когда суть (${core.fin}) прожита, жизнь начинает просить большего — ${esc(e5.gift)}. Так тебя чувствуют люди ещё до слов.</p>
        <p style="margin:0;color:var(--mu)">Тень витка: ${esc(e5.shadow)}. Вопрос витка: «${esc(e5.q[0])}»</p></div></div>
      <div class="grid2" style="margin-top:12px">
        <div class="card"><h4>мост · от себя к миссии</h4><p><b style="font:700 20px var(--num)">${M.P[3].v} − ${M.P[0].v} = ${M.BC.join(' → ')}</b><br>Чтобы из «${esc(M.P[0].arch.name)}» дойти до «${esc(core.arch.name)}», нужна энергия ${M.bridge}: ${esc(eb.ess)}. Главный навык жизни — ${esc(eb.gift)}.</p></div>
        <div class="card"><h4>тип кода</h4><p><b>${tl[0]}</b> — ${tl[1]}</p><div class="tail" style="margin-top:10px">${M.tail.map(x => `<span>${x}</span>`).join('')}</div><p style="font-size:13px;margin-top:6px;color:var(--mu)">Хвост спирали: шесть витков роста от числа реализации.</p></div>
        <div class="card"><h4>скрытые цифры · помощники</h4><p>${M.hidden.length ? `<b>${M.hidden.join(' · ')}</b> — их нет в коде, но они живут в суммах: ${M.hidden.map(d => esc(E[d].noun.toLowerCase())).join(', ')}. Включаются в процессе, а не на поверхности.` : 'Все цифры проводников уже есть в коде — система замкнута сама на себя.'}</p></div>
        <div class="card"><h4>тихие цифры · зоны обучения</h4><p>${M.quiet.length ? `<b>${M.quiet.join(' · ')}</b> — нет нигде: ${M.quiet.map(d => esc(E[d].noun.toLowerCase())).join(', ')}. Эти энергии легче «одолжить» у людей, у которых они в ядре, — ищи их в «Связях».` : 'Во всей системе звучат все десять цифр — редкая полнота.'}</p></div>
      </div>
      <div class="card" style="margin-top:10px"><h4>цикл кода</h4><p><b>${cy[0]}</b> (${cy[1]} из 4) — ${CYN[cy[0]]}.</p></div>
      <div style="margin-top:10px"><div class="fk" style="margin-bottom:8px">сферы по сути</div><div class="sph">${Object.keys(SPH).map(k => `<div><b>${SPH[k]}</b>${esc(core.arch.sph[k])}</div>`).join('')}</div></div>`;
  }
  const extHTML = M => authed() ? `<div class="tb">${extBody(M)}</div>` : `<div class="lock" style="position:relative"><div class="tb">${extBody(M)}</div><div class="veil"><div class="vc">${lockSvg}<div class="lv">уровень 2 · бесплатно после входа</div><h2 class="t2">Пятая энергия и числа целого</h2><p style="margin:0;color:var(--mu)">Число целого, мост к миссии, тип кода и хвост спирали, скрытые помощники и зоны обучения. Разбор сохранится в профиле.</p><button class="btn pri" data-login>Войти и открыть</button><p class="hint2" style="margin:0">Нет аккаунта? Регистрация — 20 секунд.</p></div></div></div>`;
  function paidHTML(M) {
    const items = [['Двойные и тройные числа', `полная цепочка каждой позиции (${M.P.map(p => p.ch.join('→')).join(' · ')}) — что даёт каждый фильтр`], ['Взаимосвязи 4 чисел', '6 пар: где числа поддерживают друг друга, а где конфликт и самосаботаж'], ['Карта денег', 'каналы дохода по коду: на чём ты зарабатываешь легко, а где сливаешь'], ['Карта отношений', 'какие коды тебе подходят — с подбором людей из «Связей»'], ['Личный год и 12 месяцев', 'прогноз по циклам: когда запускать, когда закрывать'], ['Хвост спирали по годам', 'шесть витков роста и где ты сейчас'], ['Кармические и мастер-числа', 'что значат 13, 14, 16, 19 и 11 · 22 · 33 именно в твоих позициях'], ['Мост к миссии · практика', 'пошаговые действия на 21 день под твой мост'], ['Код × Рентген', 'врождённые тормоза против выученных — что твоё, а что чужое'], ['Код × лицо', 'считывание по лицу сверяется с кодом: где маска, где ты'], ['Совместимость с командой', 'код команды как одного человека: роли и слабые места'], ['Голосовой разбор от Александра Ра', 'личный разбор и ответы на вопросы']];
    return `<div class="fk a">уровень 4 · с Александром Ра</div><h2 class="t1 a d1">Что ещё скрыто в твоей дате</h2>
      <p class="lead a d2">Три уровня — это карта. Четвёртый — живой маршрут с Александром Ра: что делать с каждым числом в деньгах, любви и деле, по месяцам.</p>
      <div class="pay a d3">${items.map((x, i) => `<div><i>${String(i + 1).padStart(2, '0')}</i><span><b>${esc(x[0])}</b>${esc(x[1])}</span></div>`).join('')}</div>
      <div class="price a d4"><div style="flex:1 1 240px"><b style="font-size:18px">Полный разбор кода ${esc(M.c.str)}</b><br><span style="color:var(--mu)">Письменный разбор + голосовой комментарий. Или всё сразу в Клубе РаДар.</span></div><a class="btn pri" href="https://t.me/radar_cena" target="_blank" rel="noopener">Хочу полный разбор</a><a class="btn" href="club">Клуб РаДар</a></div>`;
  }
  function endHTML(M) {
    const nx = [['rentgen', `rentgen?go=1&ds=${encodeURIComponent(M.ds)}`, 'Рентген с кодом', 'Проверь, где тормоза твои, а где выученные'], ['key', 'key', 'Ключ к человеку', 'Как говорить с партнёром, клиентом, начальником'], ['cab', 'cabinet', 'Дерево профиля', 'Силы, тени и инсайты в одной карте']];
    const nextH = `<div class="next a d3">${nx.map(x => { const m = (window.raModule && raModule(x[0])) || { c: AC }; return `<a href="${x[1]}">${window.raModArt ? raModArt(x[0], m.c) : ''}<div><b>${x[2]}</b><span>${x[3]}</span></div></a>`; }).join('')}</div>`;
    if (authed()) return `<div class="fk a" style="color:#8EE3B4">финал</div><h2 class="t1 a d1">Разбор сохранён в профиль</h2><div class="a d2"><span class="saved">✓ Единый аккаунт РаДар · ${esc(M.ds)}</span></div><p class="lead a d2">Каждый тест и расчёт дополняют профиль: в кабинете растёт дерево взаимосвязей — силы, тени, навыки и инсайты.</p>${nextH}<div class="btns a d4"><button class="btn" data-again>Смотреть сначала</button><a class="btn" href="./">На главную</a></div>`;
    return `<div class="fk a">финал</div><h2 class="t1 a d1">Сохрани разбор и получи больше</h2><p class="lead a d2">Войди — разбор ляжет в профиль, откроется второй уровень с пятой энергией, а профиль начнёт расти с каждым тестом.</p><div class="btns a d2"><button class="btn pri" data-login>Войти и сохранить</button><a class="btn" href="./">На главную</a></div>${nextH}`;
  }

  function scenes(M, o, NM) {
    const L = [], P = M.P, sA = P[1].v, ENG = window.RAENG;
    L.push({ id: 'open', t: 'Приветствие', h: `<div class="in center"><h1 class="t1 a">${NM ? 'Привет, ' + esc(NM) + '.' : 'Добро пожаловать.'}</h1><div class="fk a d1">вот твоя дата рождения</div>
      <div class="dt">${M.ds.split('').map((ch, i) => ch === '.' ? '<span class="p">.</span>' : `<span style="transition-delay:${(.3 + i * .08).toFixed(2)}s">${ch}</span>`).join('')}</div>
      <h2 class="t2 a d4" style="max-width:22ch">Сейчас РаДар разложит её на авторскую модель: матрицу, четыре числа, шестиугольник и силу цифр.</h2>
      <p class="lead a d5">Модули идут сами. Листай вверх и вниз когда хочешь — прогресс внизу.</p></div>` });
    L.push({ id: 'sum', t: 'Как считается код', h: `<div class="in center"><div class="fk a">как считается код</div>
      <p class="sum a d1">${M.digits.map(d => `<b>${d}</b>`).join(' + ')} = <b>${sA}</b></p>
      <p class="lead a d2">Сознание — число дня (${o.r2[0]}). Действие — сумма всех цифр даты (${o.r2[1]}). Реализация — сознание + действие (${o.r2[2]}). Суть — всё вместе: ${o.T} → ${o.tI} → ${o.top}.</p>
      <div class="chain a d3">${[o.L, o.R, o.B, o.top].map((x, i) => `<b>${x}</b>${i < 3 ? '<i>·</i>' : ''}`).join('')}</div>
      <p class="hint2 a d4">сознание · действие · реализация · суть</p></div>` });
    L.push({ id: 'matrix', t: 'Матрица РаДар', cls: 'mxs', h: `<div class="in"><div class="mxw"><div class="fk a">авторская модель · матрица РаДар</div><h2 class="t2 a d1">${NM ? esc(NM) + ', твоя' : 'Твоя'} матрица строится</h2><div class="mx a d2" data-mx></div></div></div>` });
    const B = ENG.blocksOf(o, NM);
    B.forEach((b, i) => {
      L.push({ id: 'b' + i, t: b[1].split(' · ')[0], cls: 'tall', h: `<div class="in"><div class="bk"><div class="hd"><span class="ic">${String(i + 1).padStart(2, '0')}</span><div><small>${esc(b[1])}</small><b>${esc(b[2])}</b></div></div>${b[3]}</div></div>` });
      if (/^суть/.test(b[1])) L.push(persona(M));
    });
    if (!L.some(x => x.id === 'persona')) L.splice(3 + 5, 0, persona(M));
    if (window.RADEEP) {
      const D = RADEEP.mods(M, o); L.push({ id: 'l2', t: 'Уровень 2 · это 10% тебя', h: RADEEP.introHTML(D.length) });
      D.forEach((m, i) => L.push({ id: 'd' + i, t: 'Озарение ' + (i + 1) + ' · ' + m.k.split(' · ')[0], cls: 'tall', h: `<div class="in" data-l2="${i}">${RADEEP.modHTML(m, D.length, !authed() && i >= 2)}</div>` }));
      DEEP = D;
      const D3 = RADEEP.mods3(M, o, NM); DEEP3 = D3; L.push({ id: 'l3', t: 'Уровень 3 · вне времени', h: RADEEP.intro3(D3.length) });
      D3.forEach((m, i) => L.push({ id: 'v' + i, t: 'Вне времени ' + (i + 1) + ' · ' + m.k.split(' · ')[0], cls: 'tall', h: `<div class="in" data-l3="${i}">${RADEEP.mod3HTML(m, D3.length, !authed() && i >= 1)}</div>` }));
    } else L.push({ id: 'ext', t: 'Уровень 2 · пятая энергия', cls: 'tall', h: `<div class="in"><div id="fext">${extHTML(M)}</div></div>` });
    L.push({ id: 'paid', t: 'Уровень 4 · полный разбор', cls: 'tall', h: `<div class="in">${paidHTML(M)}</div>` });
    L.push({ id: 'end', t: 'Финал', h: `<div class="in" id="fend">${endHTML(M)}</div>` });
    return L;
  }
  function persona(M) {
    const A = M.persona;
    return { id: 'persona', t: 'Твой персонаж', h: `<div class="in"><div class="fk a">твой персонаж · число реализации ${M.P[2].v} и двойные числа кода</div>
      <div class="pers"><div class="emb a d1">${M.P[2].v}</div><div style="display:grid;gap:12px"><h2 class="t1 a d2">${esc(A.name)}</h2><p class="lead a d3">${esc(A.ess)}</p>
      <p class="a d3" style="margin:0">Стихия: <b>${esc(A.el)}</b>${A.master ? ' · мастер-число' : ''}. ${M.dbl.length ? `В твоём коде ${M.dbl.length === 1 ? 'одно двойное число' : M.dbl.length + ' двойных числа'} — у персонажа есть второй слой.` : 'Двойных чисел нет — энергия чистая и прямая.'}</p></div></div>
      <div class="cards a d4"><div class="card"><h4>сильные стороны</h4><p>${esc(A.strengths.slice(0, 3).join(' · '))}</p></div><div class="card"><h4>тени</h4><p>${esc(A.shadows.slice(0, 2).join(' · '))}</p></div><div class="card"><h4>суперсила</h4><p>${esc(cap(A.sup))}</p></div></div>
      ${M.dbl.length ? `<div class="dbl a d5">${M.dbl.map(p => `<div><b>${p.v}</b><div><strong>${esc(p.arch.name)} · ${esc(p.n.toLowerCase())}</strong><span>${esc(p.arch.ess.split('. ')[0])}.</span></div></div>`).join('')}</div>` : ''}</div>` };
  }

  /* ---------- плеер ---------- */
  let DEEP3 = [], DEEP = [], LIST = [], cur = 0, M = null, O = null, NM = '', DS = '', io = null, playing = false, t0 = 0, dur = 8000, raf = 0, seen = new Set(), mxDur = 0, built = false;
  const film = () => $('#film');
  function shell() {
    if (!$('#film-css')) { const s = document.createElement('style'); s.id = 'film-css'; s.textContent = CSS + (window.RADEEP ? RADEEP.CSS : ''); document.head.append(s); }
    if (!$('#film')) { const m = document.createElement('main'); m.id = 'film'; const nav = $('#nav'); nav && nav.nextSibling ? document.body.insertBefore(m, nav.nextSibling) : document.body.prepend(m); }
    if (!$('#fbar')) { const b = document.createElement('div'); b.id = 'fbar'; document.body.append(b); }
    if (!$('#fctl')) {
      const c = document.createElement('div'); c.id = 'fctl';
      c.innerHTML = `<div class="segs" id="fsegs"></div><div class="ctr"><span class="lbl" id="flbl"></span><button id="fPrev" aria-label="Назад"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button><button id="fPlay"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg><span>Дальше сами</span></button><button id="fNext" aria-label="Дальше"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
      document.body.append(c);
      $('#fPlay').onclick = () => { if (playing) pause(); else { if (cur >= LIST.length - 1) goTo(0); play(); } };
      $('#fPrev').onclick = () => goTo(cur - 1); $('#fNext').onclick = () => goTo(cur + 1);
      addEventListener('keydown', e => { if (!LIST.length || e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(cur + 1); } if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(cur - 1); } });
      addEventListener('touchstart', e => { if (playing && !e.target.closest('#fctl')) pause(); }, { passive: true });
      addEventListener('wheel', () => { if (playing) pause(); }, { passive: true });
    }
  }
  const goTo = i => { i = Math.max(0, Math.min(LIST.length - 1, i)); const s = film().children[i]; if (s) s.scrollIntoView({ behavior: 'smooth' }); };
  const durOf = i => { const s = film().children[i], id = LIST[i] && LIST[i].id; if (id === 'matrix') return Math.max(8000, (mxDur || 5000) + 3500); const w = s ? (s.innerText || '').split(/\s+/).length : 40; return Math.max(6500, Math.min(18000, 2500 + w * 160)); };
  function paint() {
    const S = $('#fsegs').children; for (let i = 0; i < S.length; i++) { S[i].classList.toggle('done', seen.has(i) && i !== cur); S[i].firstChild.style.width = i === cur ? (playing ? Math.min(100, (performance.now() - t0) / dur * 100) : (seen.has(i) ? 100 : 0)) + '%' : ''; }
    $('#flbl').innerHTML = `<b>Модуль ${cur + 1} из ${LIST.length}</b> · ${esc(LIST[cur] && LIST[cur].t || '')}`;
    $('#fbar').style.width = ((cur + 1) / LIST.length * 100) + '%';
  }
  function tick() { if (!playing) return; if (performance.now() - t0 >= dur) { seen.add(cur); if (cur >= LIST.length - 1) { pause(); return; } goTo(cur + 1); t0 = performance.now(); dur = durOf(cur + 1); } paint(); raf = requestAnimationFrame(tick); }
  function setBtn() { const b = $('#fPlay'); b.classList.toggle('on', playing); b.querySelector('span').textContent = playing ? 'Пауза' : 'Дальше сами'; b.querySelector('svg').innerHTML = playing ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>'; }
  function play() { playing = true; t0 = performance.now(); dur = durOf(cur); setBtn(); cancelAnimationFrame(raf); tick(); }
  function pause() { playing = false; cancelAnimationFrame(raf); setBtn(); paint(); }
  function enter(i) {
    const s = film().children[i]; if (!s) return; s.classList.add('on'); cur = i; seen.add(i);
    if (LIST[i].id === 'matrix' && !built) { built = true; const box = s.querySelector('[data-mx]'); setTimeout(() => { try { mxDur = window.RAENG.buildMatrix(box, O, NM) || 0; } catch (e) { console.error(e); } if (playing && cur === i) { t0 = performance.now(); dur = durOf(i); } }, 500); }
    if (playing) { t0 = performance.now(); dur = durOf(i); } paint();
  }
  function observe() {
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting || (e.intersectionRatio < .45 && e.intersectionRect.height < innerHeight * .45)) return; enter(+e.target.dataset.i); }), { threshold: [0, .1, .25, .45, .6] });
    film().querySelectorAll('.sc').forEach(s => io.observe(s));
  }
  function bind() {
    film().querySelectorAll('[data-login]').forEach(b => b.onclick = () => { pause(); RAShell.auth('reg', unlock, { title: 'Открой второй уровень', sub: 'Разбор ляжет в профиль, а пятая энергия и числа целого откроются сразу.' }); });
    film().querySelectorAll('[data-again]').forEach(b => b.onclick = () => goTo(0));
    const tt = film().querySelector('#toTrack'); if (tt) tt.onclick = () => window.RAENG.toTrack(O, NM);
  }
  function unlock() {
    const x = $('#fext'); if (x) { x.innerHTML = extHTML(M); x.classList.add('unl'); }
    film().querySelectorAll('[data-l3]').forEach(el => { const i = +el.dataset.l3; el.innerHTML = RADEEP.mod3HTML(DEEP3[i], DEEP3.length, false); el.classList.add('unl'); });
    film().querySelectorAll('[data-l2]').forEach(el => { const i = +el.dataset.l2; el.innerHTML = RADEEP.modHTML(DEEP[i], DEEP.length, false); el.classList.add('unl'); });
    const e = $('#fend'); if (e) e.innerHTML = endHTML(M);
    if (window.RALOG) RALOG.sync(); bind(); goTo(Math.max(0, LIST.findIndex(s => s.id === 'ext' || s.id === 'd2')));
  }
  function start(ds, nm, fromHome) {
    if (!valid(ds) || !window.RAENG || !window.RACODE) { location.href = './?m=film&d=' + encodeURIComponent(ds || '') + (nm ? '&n=' + encodeURIComponent(nm) : ''); return; }
    DS = ds; NM = (nm || '').trim(); O = window.RAENG.rd(ds); M = model(ds); built = false; mxDur = 0; seen = new Set(); cur = 0;
    document.documentElement.setAttribute('data-film', '1'); shell();
    try { history[fromHome ? 'pushState' : 'replaceState'](null, '', location.pathname.replace(/(index\.html|reading|matrix|compat|tracker)?$/, '') + 'reading?d=' + encodeURIComponent(DS) + (NM ? '&n=' + encodeURIComponent(NM) : '')); } catch (e) {}
    LIST = scenes(M, O, NM);
    film().innerHTML = LIST.map((s, i) => `<section class="sc ${s.cls || ''}" id="fs-${s.id}" data-i="${i}"><div class="glow"></div>${s.h}</section>`).join('');
    $('#fsegs').innerHTML = LIST.map((s, i) => `<i data-i="${i}" title="${esc(s.t)}"><b></b></i>`).join('');
    $('#fsegs').querySelectorAll('i').forEach(x => x.onclick = () => { pause(); goTo(+x.dataset.i); });
    document.title = (NM ? NM + ' · ' : '') + 'Матрица ' + DS + ' · РаДар';
    window.scrollTo(0, 0); bind(); observe(); requestAnimationFrame(() => enter(0));
    setTimeout(() => { if (!playing && cur === 0) play(); }, 2600);
    try { localStorage.setItem('radar-last', JSON.stringify({ d: DS, n: NM })); } catch (e) {}
    if (window.RALOG) RALOG.add({ k: 'reading', key: 'reading:' + DS, t: 'Разбор по дате · ' + DS + (NM ? ' · ' + NM : ''), ds: DS, sum: M.persona.name + ' · код ' + M.c.str, tags: [...M.persona.strengths.slice(0, 3), ...M.persona.shadows.slice(0, 2)] });
  }
  addEventListener('popstate', () => { if (document.documentElement.hasAttribute('data-film') && !/reading/.test(location.pathname)) location.reload(); });
  addEventListener('ra-auth', () => { if (LIST.length) { const x = $('#fext'); if (x) x.innerHTML = extHTML(M); film().querySelectorAll('[data-l3]').forEach(el => { const i = +el.dataset.l3; el.innerHTML = RADEEP.mod3HTML(DEEP3[i], DEEP3.length, false); }); film().querySelectorAll('[data-l2]').forEach(el => { const i = +el.dataset.l2; el.innerHTML = RADEEP.modHTML(DEEP[i], DEEP.length, false); }); const e = $('#fend'); if (e) e.innerHTML = endHTML(M); bind(); } });
  window.RAFilm = { start };

  /* прямой заход /reading?d=… (через ?m=film) */
  function boot() {
    if (!document.documentElement.hasAttribute('data-film')) return;
    const q = new URLSearchParams(location.search), ds = (q.get('d') || '').trim(), nm = (q.get('n') || '').trim();
    if (!window.RAENG) return setTimeout(boot, 50);
    if (valid(ds)) { start(ds, nm); return; }
    /* без даты: экран входа в стиле главной */
    shell(); $('#fctl').hidden = true; $('#fctl').style.display = 'none';
    film().innerHTML = `<section class="sc on"><div class="glow"></div><div class="in center" style="max-width:620px"><div class="fk a">разбор по дате рождения · бесплатно</div><h1 class="t1 a d1">Твоя матрица РаДар — как фильм</h1><p class="lead a d2">Введи имя и дату — РаДар разложит её на авторскую модель: матрицу, четыре числа, шестиугольник, силу цифр и твоего персонажа.</p>
      <form class="qf a d3" id="ff" style="width:100%"><input id="ffn" placeholder="Твоё имя" style="font-family:var(--ui)" value="${esc(nm)}"><input id="ffd" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" maxlength="10"><button class="btn pri" style="flex:1 1 100%">Запустить разбор →</button></form><p class="err" id="ffe"></p></div></section>`;
    const d = $('#ffd'); d.oninput = () => { let v = d.value.replace(/\D/g, '').slice(0, 8); d.value = v.length > 4 ? v.slice(0, 2) + '.' + v.slice(2, 4) + '.' + v.slice(4) : v.length > 2 ? v.slice(0, 2) + '.' + v.slice(2) : v; };
    $('#ff').onsubmit = e => { e.preventDefault(); if (!valid(d.value.trim())) { $('#ffe').textContent = 'Нужна дата в формате ДД.ММ.ГГГГ'; return; } $('#fctl').hidden = false; $('#fctl').style.display = ''; if (window.raFilmGo) raFilmGo(d.value.trim(), $('#ffn').value.trim()); else start(d.value.trim(), $('#ffn').value.trim()); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
