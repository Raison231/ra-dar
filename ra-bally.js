/* РаДар · окно «Что это за баллы»: что такое энергия, ресурсы и состояние, откуда приходят и на что идут.
   Открывает RAShell.points(k): из шапки, из уведомления о первых баллах и со страницы /karty. k: какой запас показать первым.
   Числа начислений и обмена берёт из каталога server/ra-vozm-cards.js, поэтому они всегда совпадают с настоящими */
(function () {
  'use strict';
  const WHAT = {
    energy: ['Энергия', 'Твоё движение. Приходит чаще всего, почти за каждое действие: тест, разбор, вход каждый день.'],
    resource: ['Ресурсы', 'Твоя опора: люди, дело, опыт. Больше всего их дают связи, рассказ о бизнесе и разбор команды.'],
    state: ['Состояние', 'Твоя глубина. Самое редкое и ценное: приходит понемногу, когда проходишь разбор до конца и держишь челлендж.']
  };
  const CSS = `.rb p.ld{font-size:15.5px;line-height:1.5;color:rgba(244,241,235,.78)}.rb h3{font:800 17px/1.2 Manrope,system-ui;letter-spacing:-.02em;margin:22px 0 10px}
.rb .w{display:grid;grid-template-columns:40px minmax(0,1fr);gap:4px 12px;padding:14px;border-radius:20px;margin:8px 0;background:radial-gradient(90% 140% at 0 0,color-mix(in srgb,var(--c) 14%,transparent),transparent 65%),rgba(244,241,235,.035);animation:rbI .45s both}.rb .w svg{width:32px;height:32px;grid-row:span 2;align-self:center;justify-self:center}.rb .w b{display:flex;justify-content:space-between;gap:10px;font-size:16px}.rb .w em{font:700 16px "JetBrains Mono",ui-monospace,monospace;letter-spacing:-.05em;color:var(--c)}.rb .w span{font-size:14px;line-height:1.45;color:rgba(244,241,235,.68)}.rb .w.on{box-shadow:inset 0 0 0 1.5px var(--c)}
@keyframes rbI{from{opacity:0;transform:translateY(12px)}}
.rb .e{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;color:inherit;text-decoration:none;font-size:14.5px;font-weight:600;border-top:1px solid rgba(244,241,235,.08)}.rb .e:first-of-type{border:0}.rb .e div{display:flex;gap:9px;font:700 13px "JetBrains Mono",ui-monospace,monospace;letter-spacing:-.05em;white-space:nowrap}.rb .e div span{display:flex;gap:3px;align-items:center}.rb .e svg{width:13px;height:13px}
.rb ol{list-style:none;margin:0;padding:0;counter-reset:s}.rb li{counter-increment:s;display:grid;grid-template-columns:28px minmax(0,1fr);gap:12px;padding:7px 0;font-size:14.5px;line-height:1.45;color:rgba(244,241,235,.78)}.rb li:before{content:counter(s);display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:rgba(255,178,26,.16);color:#FFB21A;font:800 13px/1 Manrope,system-ui}
.rb .go{display:grid;gap:8px;margin-top:18px}.rb .go a{display:grid;place-items:center;min-height:52px;border-radius:99px;font:800 15.5px Manrope,system-ui;text-decoration:none;color:#F4F1EB;border:1px solid rgba(244,241,235,.2)}.rb .go a:first-child{background:#F4F1EB;color:#0E0D11;border:0}
@media(prefers-reduced-motion:reduce){.rb .w{animation:none}}`;
  window.RABALLY = function ({ sheet, k, WC, wi, KARTY, HREF, w }) {
    if (!document.getElementById('rb-css')) { const s = document.createElement('style'); s.id = 'rb-css'; s.textContent = CSS; document.head.append(s); }
    const old = document.querySelector('.rs-sh .rb'); if (old) old.closest('.rs-sh').remove();
    const V = RAVOZM, R = V.RATES['energy>resource'], num = n => Number(n).toLocaleString('ru-RU'), site = KARTY.replace(/karty$/, ''), to = h => h === 'tests' ? HREF.tests : site + h;
    const row = id => { const e = V.EARN[id]; return `<a class="e" href="${to(e[5])}">${e[4]}<div>${WC.map((x, i) => e[i] ? `<span>${wi(x)}+${e[i]}</span>` : '').join('')}</div></a>`; };
    const d = sheet(`<div class="rb"><button class="rs-x" aria-label="Закрыть">✕</button><div class="rs-k">Твой баланс</div><h2>Что это за баллы</h2>
      <p class="ld">Это след твоих дел на РаДаре. Ты узнаёшь себя, находишь людей, играешь, и баланс растёт. На него открываются карты: от голосового Александра до встречи с ним.</p>
      ${WC.map((x, i) => `<div class="w${k === x[0] ? ' on' : ''}" style="--c:${x[1]};animation-delay:${i * 70}ms">${wi(x)}<b>${WHAT[x[0]][0]}${w ? `<em>${num(w[x[0]])}</em>` : ''}</b><span>${WHAT[x[0]][1]}</span></div>`).join('')}
      <h3>Как их получить</h3>${['test', 'self', 'link', 'bizadd'].map(row).join('')}<a class="e" href="${site}igra">Сыграть партию «Ра»<div>за каждый ответ</div></a>
      <h3>Как ими пользоваться</h3><ol><li>Копи. Баланс всегда вверху страницы, он один на весь РаДар и на игру «Ра».</li><li>Открой карту в разделе «Возможности». На каждой написано, сколько нужно энергии, ресурсов и состояния.</li><li>Отправь заявку Александру прямо с карты. Если сейчас не сложится, всё вернётся на баланс.</li></ol>
      <p style="margin-top:10px">Чего-то не хватает? Запасы можно переплавить друг в друга: например, ${R[0]} энергии превращаются в ${R[1]} ресурс.</p>
      <div class="go"><a href="${KARTY}">Посмотреть карты</a><a href="${KARTY}#earn">Все способы накопить</a></div></div>`);
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Что это за баллы');
    const esc = e => { if (!d.isConnected) removeEventListener('keydown', esc); else if (e.key === 'Escape') { d.remove(); removeEventListener('keydown', esc); } }; addEventListener('keydown', esc);
    d.addEventListener('click', e => { if (e.target.closest('a')) setTimeout(() => d.remove(), 0); }); d.querySelector('.rs-x').focus({ preventScroll: true });
  };
})();
