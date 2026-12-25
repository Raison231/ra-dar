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
  const css = `.rclub{position:relative;overflow:hidden;margin-top:28px;padding:clamp(22px,4vw,38px);border-radius:28px;border:1px solid rgba(255,178,26,.35);background:radial-gradient(70% 90% at 0% 0%,rgba(255,178,26,.16),transparent 70%),radial-gradient(60% 80% at 100% 100%,rgba(201,166,255,.12),transparent 70%),rgba(241,238,230,.03);display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:24px;align-items:center;font-family:Manrope,system-ui,sans-serif;color:#F1EEE6;text-align:left}
@media(max-width:820px){.rclub{grid-template-columns:minmax(0,1fr)}}
.rclub .rk{font:800 11.5px/1.2 Manrope,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#FFB21A}
.rclub h3{font-size:clamp(24px,3.4vw,38px);line-height:1.05;letter-spacing:-.04em;margin:10px 0 12px;font-weight:800}
.rclub ul{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:7px}.rclub li{display:flex;gap:10px;font-size:15.5px;line-height:1.45}.rclub li:before{content:"✦";color:#FFB21A;flex:none}
.rclub .ch{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 16px}.rclub .ch span{font:700 12px Manrope,sans-serif;padding:5px 10px;border-radius:999px;background:rgba(241,238,230,.06);color:rgba(241,238,230,.7)}
.rclub .pr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 14px}.rclub .pr a{display:block;padding:12px;border-radius:16px;border:1px solid rgba(241,238,230,.12);background:rgba(0,0,0,.25);text-decoration:none;color:inherit;transition:transform .2s,border-color .2s}.rclub .pr a:hover{transform:translateY(-2px);border-color:#FFB21A}
.rclub .pr a.hl{border-color:#FFB21A;background:linear-gradient(160deg,rgba(255,178,26,.18),rgba(0,0,0,.2))}.rclub .pr small{display:block;font:700 11.5px Manrope,sans-serif;color:rgba(241,238,230,.6)}.rclub .pr b{display:block;font:700 22px/1.2 'JetBrains Mono',monospace;color:#FFB21A;margin:2px 0}.rclub .pr em{font-style:normal;font-size:11.5px;color:rgba(241,238,230,.55)}
.rclub .bt{display:flex;flex-wrap:wrap;gap:8px}.rclub .bt a{display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 22px;border-radius:999px;font:800 15.5px Manrope,sans-serif;text-decoration:none;color:#F1EEE6;border:1px solid rgba(241,238,230,.14)}.rclub .bt a.p{background:#FFB21A;color:#07080A;border:0;box-shadow:0 14px 40px rgba(255,178,26,.25)}
.rclub svg{width:100%;max-width:280px;margin:0 auto;display:block}
@media(max-width:520px){.rclub .pr b{font-size:18px}}`;
  function art() {
    return `<svg viewBox="0 0 240 240" fill="none"><circle cx="120" cy="120" r="108" stroke="rgba(255,178,26,.18)" stroke-dasharray="2 7"><animateTransform attributeName="transform" type="rotate" from="0 120 120" to="360 120 120" dur="50s" repeatCount="indefinite"/></circle>
      ${Array.from({ length: 15 }, (_, i) => { const a = i / 15 * Math.PI * 2, x = 120 + Math.cos(a) * 92, y = 120 + Math.sin(a) * 92; return `<line x1="120" y1="120" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#FFB21A" stroke-opacity=".18"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${i % 3 ? '#FFB21A' : '#C9A6FF'}"><animate attributeName="opacity" values=".2;1;.2" dur="3s" begin="${(i * .2).toFixed(1)}s" repeatCount="indefinite"/></circle>`; }).join('')}
      <circle cx="120" cy="120" r="46" fill="rgba(255,178,26,.12)" stroke="#FFB21A"><animate attributeName="r" values="44;50;44" dur="4s" repeatCount="indefinite"/></circle>
      <path d="M96 132l-6-26 16 10 14-20 14 20 16-10-6 26z" fill="#FFB21A"/><path d="M96 138h48" stroke="#FFB21A" stroke-width="3" stroke-linecap="round"/></svg>`;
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
