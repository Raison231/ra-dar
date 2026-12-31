/* РаДар · Клуб RaDar Pro — единые данные и блок «что даёт клуб» для каждого инструмента */
(function () {
  const URL = 'https://t.me/tribute/app?startapp=st5w';
  window.RA_CLUB_URL = URL;
  const PRICES = [{ n: '1 месяц', p: '12 €', s: 'попробовать' }, { n: '3 месяца', p: '33 €', s: 'выгоднее на 8%', hl: 1 }, { n: 'Навсегда', p: '648 €', s: 'один платёж' }];
  const INCL = ['Анализ эмоций', 'Профайлинг', 'Физиогномика', 'Инсайты Александра', 'Эксклюзивные разборы', 'Прямые эфиры', 'Подкасты и аудио', 'Лучшие видео', 'Статьи и гайды', 'Чек-листы', 'Разборы известных личностей', 'Живые челленджи', 'Живое общение', 'Курс', 'Партнёрство с РаДар'];
  const PERK = {
    reading: ['Полная 4-я волна разбора: двойные и тройные числа каждой позиции', 'Личный год и прогноз на 12 месяцев', 'Разборы дат участников на прямых эфирах', 'Практики и чек-листы под твой код'],
    tests: ['Видео-разборы без ограничения «раз в 3 дня»', 'Закрытые тесты, которых нет на сайте', 'Профайлинг и анализ эмоций — как читать лицо и мимику', 'Разбор результатов на эфирах с Александром'],
    ask: ['Ответы Александра на вопросы участников', 'Эфиры по отношениям, деньгам и выбору', 'Практики, гайды и чек-листы к каждой теме', 'Живое общение с людьми, которые проходят то же'],
    biz: ['Бизнес-эфиры и разборы известных предпринимателей', 'Профайлинг партнёров, клиентов и кандидатов', 'Гайды по команде, партнёрству и переговорам', 'Живые челленджи для собственников'],
    team: ['Полный разбор каждого сотрудника по системе РаДар', 'Как проверять кандидатов до найма: профайлинг и дата', 'Разборы команд участников на эфирах', 'Гайды: роли, мотивация, конфликты'],
    key: ['Профайлинг и физиогномика: читать людей по лицу и поведению', 'Анализ эмоций и микромимики', 'Разборы известных личностей', 'Практики переговоров и общения'],
    compat: ['Разборы пар и совместимости на эфирах', 'Отношения: практики, гайды, чек-листы', 'Ответы Александра на вопросы о паре', 'Живое общение и челленджи'],
    consult: ['Вся база знаний Александра между консультациями', 'Прямые эфиры и ответы на вопросы', 'Практики, челленджи и курс', 'Живое общение участников']
  };
  const css = `.rclub{--cf:241,238,230;--cw:0,0,0;--ca:#FFB21A;--cn:#0E0D11;position:relative;overflow:hidden;margin-top:28px;padding:clamp(22px,4vw,38px);border-radius:28px;border:1px solid rgba(255,178,26,.35);background:radial-gradient(70% 90% at 0% 0%,rgba(255,178,26,.16),transparent 70%),radial-gradient(60% 80% at 100% 100%,rgba(201,166,255,.12),transparent 70%),rgba(var(--cf),.03);display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:24px;align-items:center;font-family:Manrope,system-ui,sans-serif;color:rgb(var(--cf));text-align:left}
@media(max-width:820px){.rclub{grid-template-columns:minmax(0,1fr)}}
.rclub .rk{font:800 11.5px/1.2 Manrope,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--ca)}
.rclub h3{font-size:clamp(24px,3.4vw,38px);line-height:1.05;letter-spacing:-.04em;margin:10px 0 12px;font-weight:800}
.rclub ul{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:7px}.rclub li{display:flex;gap:10px;font-size:15.5px;line-height:1.45}.rclub li:before{content:"✦";color:var(--ca);flex:none}
.rclub .ch{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 16px}.rclub .ch span{font:700 12px Manrope,sans-serif;padding:5px 10px;border-radius:999px;background:rgba(var(--cf),.06);color:rgba(var(--cf),.7)}
.rclub .pr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}.rclub .pr a{display:block;padding:12px;border-radius:16px;border:1px solid rgba(var(--cf),.12);background:rgba(var(--cw),.25);text-decoration:none;color:inherit;transition:transform .2s,border-color .2s}.rclub .pr a:hover{transform:translateY(-2px);border-color:#FFB21A}
.rclub .pr a.hl{border-color:#FFB21A;background:linear-gradient(160deg,rgba(255,178,26,.18),rgba(var(--cw),.2))}.rclub .pr small{display:block;font:700 11.5px Manrope,sans-serif;color:rgba(var(--cf),.6)}.rclub .pr b{display:block;font:700 22px/1.2 'JetBrains Mono',monospace;color:var(--ca);margin:2px 0}.rclub .pr em{font-style:normal;font-size:11.5px;color:rgba(var(--cf),.55)}
.rclub .bt{display:flex;flex-wrap:wrap;gap:8px}.rclub .bt a{display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 22px;border-radius:999px;font:800 15.5px Manrope,sans-serif;text-decoration:none;color:rgb(var(--cf));border:1px solid rgba(var(--cf),.14)}.rclub .bt a.p{background:#FFB21A;color:#07080A;border:0;box-shadow:0 14px 40px rgba(255,178,26,.25)}
:root[data-theme=light] .rclub{--cf:12,13,16;--cw:255,255,255;--ca:#8A5A00;--cn:#fff}
.rcart{align-self:center}.rclub svg{width:100%;max-width:420px;margin:0 auto;display:block}.rccap{text-align:center;font:800 12px Manrope,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:rgba(var(--cf),.6);margin-top:4px}
@media(max-width:520px){.rclub .pr b{font-size:18px}.rclub svg{width:118%;max-width:none;margin-left:-9%}}`;
  const SKILLS = ['Чтение людей', 'Интуиция', 'Уверенность', 'Отношения', 'Деньги', 'Влияние', 'Эмоции', 'Переговоры', 'Физиогномика', 'Самопонимание'];
  function art() {
    const N = SKILLS.length, cx = 210, cy = 210, rd = 118, L = 158;
    const pts = SKILLS.map((w, i) => { const a = i / N * Math.PI * 2 - Math.PI / 2, x = cx + Math.cos(a) * rd, y = cy + Math.sin(a) * rd, lx = cx + Math.cos(a) * L, ly = cy + Math.sin(a) * L, an = Math.abs(Math.cos(a)) < .25 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end', c = i % 3 === 2 ? '#C9A6FF' : '#FFB21A', b = (i * .45).toFixed(2);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${c}" stroke-opacity=".16"/><line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${c}" stroke-width="2" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"><animate attributeName="stroke-dashoffset" values="1;0;0;1" keyTimes="0;.25;.6;1" dur="4.5s" begin="${b}s" repeatCount="indefinite"/></line>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="var(--cn)" stroke="${c}" stroke-width="1.5"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" fill="${c}" font-family="JetBrains Mono,monospace" font-weight="700" font-size="12">${i + 1}</text>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="none" stroke="${c}"><animate attributeName="r" values="13;24;13" dur="4.5s" begin="${b}s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".8;0;0" dur="4.5s" begin="${b}s" repeatCount="indefinite"/></circle>
        <text x="${lx.toFixed(1)}" y="${(ly + 5).toFixed(1)}" text-anchor="${an}" fill="rgb(var(--cf))" font-family="Manrope,sans-serif" font-weight="800" font-size="17">${w}<animate attributeName="fill-opacity" values=".55;1;1;.55" keyTimes="0;.25;.6;1" dur="4.5s" begin="${b}s" repeatCount="indefinite"/></text>`; }).join('');
    return `<div class="rcart"><svg viewBox="-75 10 570 400" fill="none" role="img" aria-label="Что прокачаешь в клубе RaDar Pro"><defs><path id="rcTp" d="M${cx} ${cy} m-92 0 a92 92 0 1 1 184 0 a92 92 0 1 1 -184 0"/></defs>
      <circle cx="${cx}" cy="${cy}" r="${rd}" stroke="rgba(255,178,26,.2)" stroke-dasharray="2 7"><animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="60s" repeatCount="indefinite"/></circle>
      ${pts}
      <g><text fill="rgba(255,178,26,.65)" font-family="JetBrains Mono,monospace" font-weight="700" font-size="10.5" letter-spacing="3"><textPath href="#rcTp">КЛУБ RADAR PRO · 48 ЛЕТ ОПЫТА · БАЗА ЗНАНИЙ АЛЕКСАНДРА РА ·</textPath></text><animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="-360 ${cx} ${cy}" dur="40s" repeatCount="indefinite"/></g>
      <circle cx="${cx}" cy="${cy}" r="74" fill="rgba(255,178,26,.1)" stroke="#FFB21A"><animate attributeName="r" values="72;78;72" dur="4s" repeatCount="indefinite"/></circle>
      <path d="M${cx - 22} ${cy - 10}l-6-24 15 9 13-19 13 19 15-9-6 24z" fill="#FFB21A"/>
      <text x="${cx}" y="${cy + 18}" text-anchor="middle" fill="rgb(var(--cf))" font-family="Manrope,sans-serif" font-weight="800" font-size="21" letter-spacing="-.5">RaDar</text>
      <text x="${cx}" y="${cy + 40}" text-anchor="middle" fill="var(--ca)" font-family="JetBrains Mono,monospace" font-weight="700" font-size="16" letter-spacing="5">PRO</text></svg>
      <div class="rccap">10 навыков, которые прокачаешь в клубе</div></div>`;
  }
  window.RACLUB = { URL, PRICES, INCL, PERK };
  window.raClubBox = function (tool) {
    if (!document.getElementById('rclub-css')) { const s = document.createElement('style'); s.id = 'rclub-css'; s.textContent = css; document.head.append(s); }
    const P = PERK[tool] || PERK.reading;
    return `<div class="rclub"><div><div class="rk">Клуб RaDar Pro · база знаний Александра Ра</div><h3>В клубе этот инструмент раскрывается полностью</h3>
      <ul>${P.map(x => `<li>${x}</li>`).join('')}</ul>
      <div class="ch">${INCL.slice(0, 11).map(x => `<span>${x}</span>`).join('')}<span>и ещё ${INCL.length - 11}</span></div>
      <div class="pr">${PRICES.map(x => `<a href="${URL}" target="_blank" rel="noopener" class="${x.hl ? 'hl' : ''}"><small>${x.n}</small><b>${x.p}</b><em>${x.s}</em></a>`).join('')}</div>
      <div class="bt"><a class="p" href="${URL}" target="_blank" rel="noopener">Вступить в клуб →</a><a href="club">Что внутри клуба</a></div></div>${art()}</div>`;
  };
})();
