/* РаДар · разбор-фильм по дате рождения на авторской модели.
   Работает на главной (движок матрицы RAENG из index.html): приветствие → как считается код →
   живая сборка матрицы РаДар (спираль даты, шестиугольник, расчёт и сила цифр) → каждый блок распаковки
   на весь экран → персонаж кода → уровень 2 (пятая энергия, MIGI) → уровень 3 (тизер) → финал.
   Автопроигрывание по модулям, прогресс-сторис внизу, свободная прокрутка. RAFilm.start(дата, имя). */
(function () {
  const AC = '#FFB21A';
  const CSS = `
html[data-film]{scroll-snap-type:y proximity;overscroll-behavior-y:none}
#film{position:relative}
#film .sc{position:relative;min-height:100svh;scroll-snap-align:start;display:flex;align-items:center;justify-content:center;padding:calc(80px + env(safe-area-inset-top)) 18px calc(118px + env(safe-area-inset-bottom));overflow:hidden;isolation:isolate}
#film .sc.tall{align-items:flex-start;scroll-snap-align:none}
#film .sc.lk{display:none}
#film .osv{width:clamp(96px,22vw,140px);height:auto;filter:drop-shadow(0 0 24px rgba(255,178,26,.35))}
#film .sw{position:absolute;left:50%;bottom:calc(104px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:3;display:flex;flex-direction:column;align-items:center;gap:2px;font:800 10.5px/1.2 var(--ui);letter-spacing:.14em;text-transform:uppercase;color:rgba(241,238,230,.5);cursor:pointer;opacity:0;transition:opacity .6s 1.4s;text-align:center;max-width:80vw}
#film .sc.on .sw{opacity:1}#film .sw em{display:block;font-style:normal;letter-spacing:0;text-transform:none;font-size:12.5px;color:rgba(241,238,230,.75);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80vw}
#film .sw svg{animation:fsw 1.6s ease-in-out infinite;color:${AC}}@keyframes fsw{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(7px);opacity:1}}
#film .in>.sw{position:relative;left:auto;bottom:auto;transform:none;margin:22px auto 0;padding:14px 0 4px;width:min(560px,100%);max-width:none}#film .sc.tall .in>.sw{margin-top:34px;padding-top:18px;border-top:1px dashed rgba(255,178,26,.25)}
#film .sc.tall .in{padding-bottom:4px}
#film .chc{gap:14px}#film .chc .t1{max-width:16ch}
#film .wv{position:relative;width:132px;height:132px;display:grid;place-items:center}#film .wv svg{position:absolute;inset:0;width:100%;height:100%}#film .wv b{font:800 32px/1 var(--num);color:${AC};margin-top:-14px}#film .wv small{position:absolute;bottom:34px;font:700 10px var(--ui);letter-spacing:.12em;text-transform:uppercase;color:var(--mu)}
#film .wvc{stroke-dashoffset:330;transition:stroke-dashoffset 2.2s cubic-bezier(.2,.9,.2,1) .4s}#film .sc.on .wvc{stroke-dashoffset:0}
#film .chl{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:720px}#film .chl span{display:inline-flex;align-items:center;gap:8px;padding:8px 13px 8px 8px;border-radius:999px;background:rgba(241,238,230,.05);border:1px solid rgba(241,238,230,.12);font:700 13.5px var(--ui)}#film .chl i{font-style:normal;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:rgba(255,178,26,.14);color:${AC};font:800 11px var(--num)}
#film .bk>*{opacity:0;transform:translateY(18px) scale(.985);transition:opacity .7s,transform .8s cubic-bezier(.2,.9,.2,1)}#film .sc.on .bk>*{opacity:1;transform:none}
${Array.from({length:10},(_,i)=>`#film .sc.on .bk>*:nth-child(${i+1}){transition-delay:${(.1+i*.14).toFixed(2)}s}`).join('')}
#film .ra4{display:grid;gap:10px}#film .ra4 .msg{padding:14px 16px;border-radius:16px;background:rgba(241,238,230,.05);border:1px solid rgba(241,238,230,.12);font:500 14px/1.5 var(--ui);white-space:pre-wrap;color:rgba(241,238,230,.85)}
#film .ra4 .btn svg{flex:none}
#fctl .snd{width:36px;padding:0;justify-content:center;opacity:.75}
#fres{position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);z-index:46;display:flex;gap:8px;align-items:center;padding:8px 8px 8px 14px;border-radius:999px;background:rgba(14,13,17,.92);border:1px solid rgba(255,178,26,.3);font:700 13px var(--ui);white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.4)}#fres button{border:0;border-radius:999px;padding:7px 12px;font:800 12.5px var(--ui);cursor:pointer;background:${AC};color:#07080A}#fres button+button{background:none;color:var(--mu)}
@media(max-width:640px){#film .sc{padding:calc(68px + env(safe-area-inset-top)) 14px calc(150px + env(safe-area-inset-bottom))}#film .sc.tall{padding-bottom:calc(112px + env(safe-area-inset-bottom))}#film .t1{font-size:clamp(30px,9vw,44px)}#film .chl span{font-size:12.5px}}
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
#film .sum{font:700 clamp(14px,3.9vw,32px)/1.6 var(--num);text-align:center;color:var(--mu);white-space:nowrap}#film .sw em::first-letter{text-transform:uppercase}#film .sum b{color:${AC}}
#film .chain{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;font:700 clamp(22px,4vw,34px) var(--num)}
#film .chain b{display:inline-grid;place-items:center;min-width:1.9em;height:1.9em;padding:0 .35em;border-radius:14px;border:1px solid rgba(255,178,26,.5);background:rgba(255,178,26,.1);color:${AC};box-shadow:0 0 24px rgba(255,178,26,.25)}#film .chain i{font-style:normal;opacity:.4}
#film .mx{margin:0;width:100%;max-width:1100px}
#film .mxw{display:grid;gap:10px;width:100%}
#film .mxs .mx svg{max-height:calc(100dvh - 390px);width:auto;max-width:100%;margin:0 auto}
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
#fctl .segs{display:flex;gap:3px}#fctl .segs i{flex:1;height:4px;border-radius:3px;background:rgba(241,238,230,.16);overflow:hidden;cursor:pointer;position:relative}#fctl .segs i b{position:absolute;inset:0;width:0;background:${AC};border-radius:3px}#fctl .segs i.done b{width:100%}#fctl .segs i.cp{flex:0 0 7px;background:rgba(255,178,26,.35)}#fctl .segs i.lk{opacity:.35}
#fctl .ctr{display:flex;align-items:center;gap:4px}#fctl .lbl{flex:1;font:700 13px/1.2 var(--ui);color:rgba(241,238,230,.6);overflow:hidden}#fctl .lbl b{display:block;color:#F1EEE6;font-size:11.5px;opacity:.6;white-space:nowrap}#fctl .lbl span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:#F1EEE6}
#ffade{position:fixed;left:0;right:0;bottom:0;height:calc(136px + env(safe-area-inset-bottom));z-index:43;pointer-events:none;background:linear-gradient(180deg,transparent,rgba(7,8,10,.92) 42%,#07080A 70%)}
@media(max-width:640px){#fctl .ctr{gap:0}#fctl .lbl{font-size:12.5px;line-height:1.25;padding-right:4px}#fctl button{padding:0 9px}#fctl .lg0{display:none}}@media(min-width:641px){#fctl .sm0{display:none}}
#fctl button{min-height:36px;padding:0 10px;border-radius:999px;border:0;background:none;color:inherit;font:800 13px var(--ui);cursor:pointer;display:inline-flex;gap:6px;align-items:center}#fctl button.on{background:${AC};color:#07080A}
#fbar{position:fixed;left:0;top:0;height:3px;z-index:60;background:linear-gradient(90deg,#FF6A55,${AC});width:0;transition:width .4s}
@media(prefers-reduced-motion:reduce){#film .a,#film .bk>*{transition:none!important;opacity:1!important;transform:none!important;filter:none!important}}
/* ===== постраничный режим: один модуль = один экран ===== */
html[data-film]{scroll-snap-type:none!important;overflow:hidden;height:100%;overscroll-behavior:none}
html[data-film] body{overflow:hidden;height:100%;overscroll-behavior:none}
#film{position:fixed;left:0;right:0;top:0;height:100vh;height:100dvh;z-index:30;overflow:hidden;background:#07080A;touch-action:pan-y}
#film .sc{position:absolute;inset:0;min-height:0;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:none;
  padding:calc(84px + env(safe-area-inset-top)) 18px calc(132px + env(safe-area-inset-bottom));
  visibility:hidden;opacity:0;transform:translate3d(0,9%,0) scale(.96);transition:opacity .55s ease,transform .75s cubic-bezier(.2,.9,.2,1),visibility 0s linear .75s;pointer-events:none}
#film .sc::-webkit-scrollbar{display:none}
#film .sc.up{transform:translate3d(0,-9%,0) scale(.96)}
#film .sc.cur{visibility:visible;opacity:1;transform:none;pointer-events:auto;transition:opacity .6s ease .12s,transform .85s cubic-bezier(.2,.9,.2,1) .08s,visibility 0s}
#film .sc.notr{transition:none!important}
#film .sc>.in{margin-top:auto;margin-bottom:auto;flex:none;position:relative;z-index:1}
#film .sc.tall{align-items:center}#film .sc>.in{margin-left:auto;margin-right:auto}@media(min-width:900px){#film .sc{padding-left:40px;padding-right:40px}#film .in{width:min(1180px,100%)}#film .bk{padding:clamp(24px,3vw,40px)}#film .bk:has(>svg.viz){display:grid;grid-template-columns:minmax(340px,1.15fr) minmax(0,1fr);column-gap:clamp(24px,3vw,48px);row-gap:12px;align-items:start}#film .bk:has(>svg.viz)>*{grid-column:2;margin-top:0}#film .bk:has(>svg.viz)>.hd{grid-column:1/-1}#film .bk:has(>svg.viz)>svg.viz{grid-column:1;grid-row:2/span 12;align-self:center;width:100%;max-height:calc(100dvh - 330px)}}
#film .glow{position:absolute;inset:0}
#film .sc.lk{display:flex}
#fedge{position:fixed;left:50%;bottom:calc(112px + env(safe-area-inset-bottom));transform:translate(-50%,20px);z-index:44;padding:9px 16px;border-radius:999px;background:rgba(255,178,26,.14);border:1px solid rgba(255,178,26,.4);color:#FFB21A;font:800 12px var(--ui,Manrope,sans-serif);letter-spacing:.08em;text-transform:uppercase;opacity:0;pointer-events:none;transition:opacity .3s,transform .3s}
#fedge.on{opacity:1;transform:translate(-50%,0)}
#fflash{position:fixed;inset:0;z-index:29;pointer-events:none;background:radial-gradient(60% 50% at 50% 55%,rgba(255,178,26,.22),transparent 70%);opacity:0}
#fflash.go{animation:ffl 1.1s ease-out}@keyframes ffl{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
@media(max-width:640px){#film .mxs .sw{display:none}#film .in>.sw{margin-top:12px;padding-top:6px}#film .sc{padding:calc(74px + env(safe-area-inset-top)) 14px calc(128px + env(safe-area-inset-bottom))}#film .sc.tall{padding-bottom:calc(128px + env(safe-area-inset-bottom))}}
`;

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
        <p style="margin:0">Это энергия следующего уровня: ${esc(e5.ess)}. Когда суть (${core.fin}) прожита, жизнь начинает просить большего — ${esc(e5.can)}. Так тебя чувствуют люди ещё до слов.</p>
        <p style="margin:0;color:var(--mu)">Тень витка: ${esc(e5.shadow)}. Вопрос витка: «${esc(e5.q[0])}»</p></div></div>
      <div class="grid2" style="margin-top:12px">
        <div class="card"><h4>мост · от себя к миссии</h4><p><b style="font:700 20px var(--num)">${M.P[3].v} − ${M.P[0].v} = ${M.BC.join(' → ')}</b><br>Чтобы от роли «${esc(M.P[0].arch.name)}» дойти до роли «${esc(core.arch.name)}», нужна энергия ${M.bridge}: ${esc(eb.ess)}. Главный навык жизни — ${esc(eb.can)}.</p></div>
        <div class="card"><h4>тип кода</h4><p><b>${tl[0]}</b> — ${tl[1]}</p><div class="tail" style="margin-top:10px">${M.tail.map(x => `<span>${x}</span>`).join('')}</div><p style="font-size:13px;margin-top:6px;color:var(--mu)">Хвост спирали: шесть витков роста от числа реализации.</p></div>
        <div class="card"><h4>скрытые цифры · помощники</h4><p>${M.hidden.length ? `<b>${M.hidden.join(' · ')}</b> — их нет в коде, но они живут в суммах: ${M.hidden.map(d => esc(E[d].noun.toLowerCase())).join(', ')}. Включаются в процессе, а не на поверхности.` : 'Все цифры проводников уже есть в коде — система замкнута сама на себя.'}</p></div>
        <div class="card"><h4>тихие цифры · зоны обучения</h4><p>${M.quiet.length ? `<b>${M.quiet.join(' · ')}</b> — нет нигде: ${M.quiet.map(d => esc(E[d].noun.toLowerCase())).join(', ')}. Эти энергии легче «одолжить» у людей, у которых они в ядре, — ищи их в «Связях».` : 'Во всей системе звучат все десять цифр — редкая полнота.'}</p></div>
      </div>
      <div class="card" style="margin-top:10px"><h4>цикл кода</h4><p><b>${cy[0]}</b> (${cy[1]} из 4) — ${CYN[cy[0]]}.</p></div>
      <div style="margin-top:10px"><div class="fk" style="margin-bottom:8px">сферы по сути</div><div class="sph">${Object.keys(SPH).map(k => `<div><b>${SPH[k]}</b>${esc(core.arch.sph[k])}</div>`).join('')}</div></div>`;
  }
  const extHTML = M => authed() ? `<div class="tb">${extBody(M)}</div>` : `<div class="lock" style="position:relative"><div class="tb">${extBody(M)}</div><div class="veil"><div class="vc">${lockSvg}<div class="lv">уровень 2 · бесплатно после входа</div><h2 class="t2">Пятая энергия и числа целого</h2><p style="margin:0;color:var(--mu)">Число целого, мост к миссии, тип кода и хвост спирали, скрытые помощники и зоны обучения. Разбор сохранится в профиле.</p><button class="btn pri" data-login>Войти и открыть</button><p class="hint2" style="margin:0">Нет аккаунта? Регистрация — 20 секунд.</p></div></div></div>`;
  let CONTACT = { tg: 'iphonra', wa: '375445457757' };
  const myName = () => { try { const u = JSON.parse(localStorage.getItem('ra-user') || 'null'); return (u && (u.name || (u.user && u.user.name) || u.login)) || NM; } catch (e) { return NM; } };
  function raMsg(M, cnt) {
    cnt = cnt || LIST.filter(x => !x.card).length;
    const nm = myName(), P = M.P;
    return `Приветствую, Александр!${nm ? ' Меня зовут ' + nm + '.' : ''}
Я прошёл бесплатный разбор по вашей системе РаДар на ra-dar.club — раскрыто 66,7%: три уровня и ${(n => n + ' ' + (n % 100 > 10 && n % 100 < 20 ? 'модулей' : n % 10 === 1 ? 'модуль' : n % 10 > 1 && n % 10 < 5 ? 'модуля' : 'модулей'))(cnt)}.

Дата рождения: ${M.ds}
Мой код: ${M.c.str}
Числа: сознание ${P[0].v}, действие ${P[1].v}, реализация ${P[2].v}, суть ${P[3].v}
Персонаж: ${M.persona.name}

Хотел бы узнать о полноценном глобальном разборе и записаться на личную консультацию.`;
  }
  function paidHTML(M, cnt) {
    const items = [['Двойные и тройные числа', `полная цепочка каждой позиции (${M.P.map(p => p.ch.join('→')).join(' · ')}) — что даёт каждый фильтр`], ['Взаимосвязи 4 чисел', '6 пар: где числа поддерживают друг друга, а где конфликт и самосаботаж'], ['Карта денег', 'каналы дохода по коду: на чём ты зарабатываешь легко, а где сливаешь'], ['Карта отношений', 'какие коды тебе подходят — с подбором людей из «Связей»'], ['Личный год и 12 месяцев', 'прогноз по циклам: когда запускать, когда закрывать'], ['Живая консультация', 'ответы Александра Ра на твои вопросы — голосом, лично']];
    const msg = raMsg(M, cnt), tx = encodeURIComponent(msg), tg = CONTACT.tg || 'iphonra';
    const tgSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M21.5 3.6 2.9 10.8c-1.3.5-1.3 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.2-15c.3-1.3-.5-1.9-1.6-1.4zM8.6 13.4l9.6-6.1c.5-.3.9-.1.5.2l-8.2 7.4-.3 3.4-1.6-4.9z"/></svg>';
    const waSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2z"/></svg>';
    return `<div class="fk a">уровень 4 · с Александром Ра</div><h2 class="t1 a d1">Последняя треть — лично с автором</h2>
      <p class="lead a d2">Три волны — это карта. Четвёртая — живой маршрут с Александром Ра: что делать с каждым числом в деньгах, любви и деле, по месяцам.</p>
      <div class="pay a d3">${items.map((x, i) => `<div><i>${String(i + 1).padStart(2, '0')}</i><span><b>${esc(x[0])}</b>${esc(x[1])}</span></div>`).join('')}</div>
      <div class="ra4 a d4"><div class="fk">сообщение уже готово — просто отправь</div><div class="msg">${esc(msg)}</div>
        <div class="btns"><a class="btn pri" data-ra="tg" href="https://t.me/${esc(tg)}?text=${tx}" target="_blank" rel="noopener">${tgSvg} Написать в Telegram</a>${CONTACT.wa ? `<a class="btn pri" data-ra="wa" style="background:#25D366;border-color:#25D366" href="https://wa.me/${esc(CONTACT.wa)}?text=${tx}" target="_blank" rel="noopener">${waSvg} Написать в WhatsApp</a>` : ''}<button class="btn" data-copy>Скопировать текст</button><a class="btn" href="club">Клуб РаДар</a></div></div>`;
  }
  function endHTML(M) {
    const nx = [['rentgen', `rentgen?go=1&ds=${encodeURIComponent(M.ds)}`, 'Рентген с кодом', 'Проверь, где тормоза твои, а где выученные'], ['key', 'key', 'Ключ к человеку', 'Как говорить с партнёром, клиентом, начальником'], ['ask', 'ask', 'Вопросы жизни', 'Твой вопрос — с 8 сторон по системе Ра'], ['cab', 'cabinet', 'Дерево профиля', 'Силы, тени и инсайты в одной карте']];
    const nextH = `<div class="next a d3">${nx.map(x => { const m = (window.raModule && raModule(x[0])) || { c: AC }; return `<a href="${x[1]}">${window.raModArt ? raModArt(x[0], m.c) : ''}<div><b>${x[2]}</b><span>${x[3]}</span></div></a>`; }).join('')}</div>`;
    if (authed()) return `<div class="fk a" style="color:#8EE3B4">финал</div><h2 class="t1 a d1">Разбор сохранён в профиль</h2><div class="a d2"><span class="saved">✓ Единый аккаунт РаДар · ${esc(M.ds)}</span></div><p class="lead a d2">Каждый тест и расчёт дополняют профиль: в кабинете растёт дерево взаимосвязей — силы, тени, навыки и инсайты.</p>${nextH}<div class="btns a d4"><button class="btn" data-again>Смотреть сначала</button><a class="btn" href="./">На главную</a></div>${window.raClubBox ? raClubBox('reading') : ''}`;
    return `<div class="fk a">финал</div><h2 class="t1 a d1">Сохрани разбор и получи больше</h2><p class="lead a d2">Войди — разбор ляжет в профиль, откроется второй уровень с пятой энергией, а профиль начнёт расти с каждым тестом.</p><div class="btns a d2"><button class="btn pri" data-login>Войти и сохранить</button><a class="btn" href="./">На главную</a></div>${nextH}${window.raClubBox ? raClubBox('reading') : ''}`;
  }

  /* сцены разбиты на главы: глава открывается карточкой, после 1-й волны — вход в аккаунт */
  const OPEN_SVG = `<svg class="osv a" viewBox="0 0 160 160" fill="none"><circle cx="80" cy="80" r="74" stroke="${AC}" stroke-opacity=".25" stroke-dasharray="2 7"><animateTransform attributeName="transform" type="rotate" from="0 80 80" to="360 80 80" dur="30s" repeatCount="indefinite"/></circle><polygon points="80,22 130,80 80,138 30,80" stroke="${AC}" stroke-width="1.6" stroke-dasharray="240" stroke-dashoffset="240"><animate attributeName="stroke-dashoffset" from="240" to="0" dur="2.4s" fill="freeze"/></polygon>${[[80, 22], [130, 80], [80, 138], [30, 80]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" fill="#0B0A0D" stroke="${AC}" stroke-width="2"><animate attributeName="r" values="0;7" dur=".5s" begin="${(.4 + i * .45).toFixed(2)}s" fill="freeze"/></circle>`).join('')}<circle cx="80" cy="80" r="22" fill="${AC}" fill-opacity=".14" stroke="${AC}"><animate attributeName="r" values="18;24;18" dur="3s" repeatCount="indefinite"/></circle><path d="M80 80L80 6A74 74 0 0 1 132 28Z" fill="${AC}" fill-opacity=".12"><animateTransform attributeName="transform" type="rotate" from="0 80 80" to="360 80 80" dur="5s" repeatCount="indefinite"/></path></svg>`;
  function scenes(M, o, NM) {
    const L = [], P = M.P, sA = P[1].v, ENG = window.RAENG;
    let ch = 0; const push = x => L.push(Object.assign({ ch }, x)), chap = (title, sub, extra) => { ch++; L.push(Object.assign({ id: 'ch' + ch, ch, card: true, t: title, sub }, extra || {})); };
    push({ id: 'open', t: 'Приветствие', h: `<div class="in center">${OPEN_SVG}<h1 class="t1 a d1">${NM ? 'Привет, ' + esc(NM) + '.' : 'Добро пожаловать.'}</h1>
      <div class="dt">${M.ds.split('').map((c, i) => c === '.' ? '<span class="p">.</span>' : `<span style="transition-delay:${(.5 + i * .08).toFixed(2)}s">${c}</span>`).join('')}</div>
      <p class="lead a d4">РаДар раскладывает твою дату по авторскому методу Александра Ра. Сначала — матрица.</p></div>` });
    push({ id: 'matrix', t: 'Матрица РаДар', cls: 'mxs', h: `<div class="in"><div class="mxw"><div class="fk a">авторская модель · матрица РаДар</div><h2 class="t2 a d1">${NM ? esc(NM) + ', твоя' : 'Твоя'} матрица строится</h2><div class="mx a d2" data-mx></div></div></div>` });
    push({ id: 'sum', t: 'Как считается код', h: `<div class="in center"><div class="fk a">как считается код</div>
      <p class="sum a d1">${M.digits.map(d => `<b>${d}</b>`).join(' + ')} = <b>${sA}</b></p>
      <p class="lead a d2">Сознание — число дня (${o.r2[0]}). Действие — сумма всех цифр даты (${o.r2[1]}). Реализация — сознание + действие (${o.r2[2]}). Суть — всё вместе: ${o.T} → ${o.tI} → ${o.top}.</p>
      <div class="chain a d3">${[o.L, o.R, o.B, o.top].map((x, i) => `<b>${x}</b>${i < 3 ? '<i>·</i>' : ''}`).join('')}</div>
      <p class="hint2 a d4">сознание · действие · реализация · суть</p></div>` });
    const B = ENG.blocksOf(o, NM), blk = (b, i) => push({ id: 'b' + i, t: b[1].split(' · ')[0], cls: 'tall', h: `<div class="in"><div class="bk"><div class="hd"><span class="ic">${String(i + 1).padStart(2, '0')}</span><div><small>${esc(b[1])}</small><b>${esc(b[2])}</b></div></div>${b[3]}</div></div>` });
    B.slice(0, 2).forEach(blk);
    if (B.length > 2) { chap('Как ты устроен', 'Твои четыре числа и мастер-числа: какой ты внутри, как действуешь, во что воплощаешься и зачем пришёл.'); B.slice(2, 7).forEach((b, i) => { blk(b, i + 2); if (/^суть/.test(b[1])) push(persona(M)); }); }
    if (B.length > 7) { chap('Деньги, дело и отношения', 'Шестиугольник, сила цифр, деньги, роль, отношения, энергия и твой год — где твоя сила работает в жизни.'); B.slice(7).forEach((b, i) => { blk(b, i + 7); if (/^суть/.test(b[1])) push(persona(M)); }); }
    if (!L.some(x => x.id === 'persona')) push(persona(M));
    if (window.RADEEP) {
      const D = RADEEP.mods(M, o), D3 = RADEEP.mods3(M, o, NM); DEEP = D; DEEP3 = D3;
      chap('Уровень 2 · глубина', 'Бесплатный разбор пройден. Дальше — 15 озарений: скрытая пятая сила, мост к миссии, твоё окно во времени, деньги, любовь и дерево навыков.', { gate: true, wave: 10 });
      const g2 = [['Скрытые силы', [0, 1, 2, 3]], ['Время и витки жизни', [4, 5]], ['Сила и слабые места', [6, 7, 8, 9]], ['Применение в жизни', [10, 11, 12, 13, 14]]];
      g2.forEach(([t, ix], gi) => { if (gi) chap(t, ix.map(i => D[i] && D[i].k.split(' · ')[0]).filter(Boolean).join(' · ')); ix.forEach(i => { if (D[i]) push({ id: 'd' + i, t: 'Озарение ' + (i + 1) + ' · ' + D[i].k.split(' · ')[0], cls: 'tall', h: `<div class="in" data-l2="${i}">${RADEEP.modHTML(D[i], D.length, false)}</div>` }); }); });
      chap('Уровень 3 · вне времени', 'Ты прошёл 15 озарений. Дальше — углы, о которых не говорят: код имени, планета дня рождения, поворотные годы, антикод, часы силы.', { wave: 33 });
      const n3 = D3.length, g3 = [['Новые углы', [0, 1, 2, 3]], ['Тело, ритм и время', [4, 5, 6]], ['Связь с инструментами', [7, 8, 9, 10]]];
      g3.forEach(([t, ix], gi) => { const real = ix.filter(i => i < n3); if (!real.length) return; if (gi) chap(t, real.map(i => D3[i].k.split(' · ')[0]).join(' · ')); real.forEach(i => push({ id: 'v' + i, t: 'Вне времени ' + (i + 1) + ' · ' + D3[i].k.split(' · ')[0], cls: 'tall', h: `<div class="in" data-l3="${i}">${RADEEP.mod3HTML(D3[i], n3, false)}</div>` })); });
    }
    chap('Уровень 4 · с Александром Ра', 'Три волны позади. Последняя треть — живой разбор с автором системы, лично.', { wave: 66.7 });
    push({ id: 'paid', t: 'Записаться к Александру', cls: 'tall', h: `<div class="in" id="fpaid">${paidHTML(M, L.filter(x => !x.card).length + 2)}</div>` });
    push({ id: 'end', t: 'Финал', cls: 'tall', h: `<div class="in" id="fend">${endHTML(M)}</div>` });
    /* карточки глав */
    L.forEach((x, i) => { if (!x.card) return; const items = L.filter(y => y.ch === x.ch && !y.card), more = items.slice(0, 7);
      x.h = `<div class="in center chc">${x.wave ? `<div class="wv a"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke="rgba(241,238,230,.12)" stroke-width="8" fill="none"/><circle cx="60" cy="60" r="52" stroke="${AC}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${(326.7 * x.wave / 100).toFixed(1)} 400" transform="rotate(-90 60 60)" class="wvc"/></svg><b>${String(x.wave).replace('.', ',')}%</b><small>раскрыто</small></div>` : ''}
        <div class="fk a d1">глава ${x.ch + 1}</div><h2 class="t1 a d2">${x.wave === 10 ? 'Всё, что ты видел, — это 10% тебя.' : x.wave === 33 ? 'И это всего лишь 33%.' : x.wave === 66.7 ? 'Ты раскрыт на 66,7%.' : esc(x.t)}</h2>
        <p class="lead a d3">${esc(x.sub || '')}</p>
        ${more.length ? `<div class="chl a d4">${more.map((y, k) => `<span><i>${k + 1}</i>${esc(y.t.replace(/^(Озарение|Вне времени) \d+ · /, ''))}</span>`).join('')}${items.length > more.length ? `<span><i>+</i>ещё ${items.length - more.length}</span>` : ''}</div>` : ''}
        <div class="btns a d5" style="justify-content:center"><button class="btn pri" data-open="${x.ch}">${x.gate && !authed() ? 'Войти и продолжить' : 'Открыть ' + items.length + ' ' + (items.length === 1 ? 'модуль' : items.length < 5 ? 'модуля' : 'модулей')} →</button></div>
        ${x.gate && !authed() ? '<p class="hint2 a d5">Бесплатно, 20 секунд. Разбор продолжится с этого места и сохранится в профиль.</p>' : ''}</div>`; });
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
      c.innerHTML = `<div class="segs" id="fsegs"></div><div class="ctr"><span class="lbl" id="flbl"></span><button class="snd" id="fSnd" aria-label="Звук"></button><button id="fPrev" aria-label="Назад"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button><button id="fPlay"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg><span class="lg0">Дальше сами</span><span class="sm0">Авто</span></button><button id="fNext" aria-label="Дальше"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
      const fd = document.createElement('div'); fd.id = 'ffade'; document.body.append(fd, c);
      $('#fPlay').onclick = () => { if (playing) pause(); else { if (cur >= LIST.length - 1) goTo(0); play(); } };
      const sb = () => { $('#fSnd').innerHTML = MUTE ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6"/></svg>' : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>'; }; sb();
      $('#fSnd').onclick = () => { MUTE = !MUTE; try { localStorage.setItem('ra-film-snd', MUTE ? '0' : '1'); } catch (e) {} sb(); music(!MUTE); if (!MUTE) snd('in'); };
      $('#fPrev').onclick = () => goTo(cur - 1); $('#fNext').onclick = () => goTo(cur + 1);
      addEventListener('keydown', e => { if (!LIST.length || e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(cur + 1); } if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(cur - 1); } });
      addEventListener('touchstart', e => { if (playing && !e.target.closest('#fctl')) pause(); }, { passive: true });
      addEventListener('wheel', () => { if (playing) pause(); }, { passive: true });
    }
  }
  let busy = 0;
  function show(i, dir, from) {
    const S = film().children, nx = S[i], pv = S[from]; if (!nx) return;
    if (pv && pv !== nx) { pv.classList.remove('cur', 'on'); pv.classList.toggle('up', dir > 0); }
    nx.classList.add('notr'); nx.classList.toggle('up', dir < 0); nx.scrollTop = 0; void nx.offsetWidth; nx.classList.remove('notr', 'up'); nx.classList.add('cur');
    const fl = $('#fflash'); if (fl) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    setTimeout(() => { if (nx.classList.contains('cur')) enter(i); }, 140);
  }
  const goTo = i => { i = Math.max(0, Math.min(LIST.length - 1, i)); if (i === cur && film().children[i].classList.contains('cur')) return; const s = film().children[i]; if (!s) return; if (locked(i)) { askGate(); return; } if (busy) return; busy = 1; setTimeout(() => busy = 0, 700); const d = i > cur ? 1 : -1, from = cur; cur = i; show(i, d, from); };
  const gateIdx = () => LIST.findIndex(x => x.gate);
  const locked = i => { const g = gateIdx(); return !authed() && g >= 0 && i > g; };
  const durOf = i => { const s = film().children[i], x = LIST[i] || {}; if (x.id === 'open') return 4200; if (x.id === 'matrix') return Math.max(8000, (mxDur || 5000) + 3500); if (x.card) return 7000; const w = s ? (s.innerText || '').split(/\s+/).length : 40; return Math.max(6500, Math.min(22000, 2500 + w * 170)); };
  function paint() {
    const S = $('#fsegs').children; for (let i = 0; i < S.length; i++) { S[i].classList.toggle('done', seen.has(i) && i !== cur); S[i].classList.toggle('lk', locked(i)); S[i].firstChild.style.width = i === cur ? (playing ? Math.min(100, (performance.now() - t0) / dur * 100) : (seen.has(i) ? 100 : 0)) + '%' : ''; }
    const x = LIST[cur] || {}, mods = LIST.filter(y => !y.card), n = mods.indexOf(x) + 1;
    $('#flbl').innerHTML = x.card ? `<b>Глава ${x.ch + 1}</b><span>${esc(x.t)}</span>` : `<b>Модуль ${n} из ${mods.length}</b><span>${esc(cap(String(x.t || '').replace(/^(Озарение|Вне времени) \d+ · /, '')))}</span>`;
    $('#fbar').style.width = ((cur + 1) / LIST.length * 100) + '%';
  }
  function tick() { if (!playing) return; if (performance.now() - t0 >= dur) { seen.add(cur); if (cur >= LIST.length - 1 || locked(cur + 1)) { pause(); return; } goTo(cur + 1); t0 = performance.now(); dur = durOf(cur + 1); } paint(); raf = requestAnimationFrame(tick); }
  function setBtn() { const b = $('#fPlay'); b.classList.toggle('on', playing); b.querySelector('.lg0').textContent = playing ? 'Пауза' : 'Дальше сами'; b.querySelector('.sm0').textContent = playing ? 'Пауза' : 'Авто'; b.querySelector('svg').innerHTML = playing ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>'; }
  function play() { playing = true; t0 = performance.now(); dur = durOf(cur); setBtn(); cancelAnimationFrame(raf); tick(); }
  function pause() { playing = false; cancelAnimationFrame(raf); setBtn(); paint(); }
  /* фоновая музыка: генеративный эмбиент, заранее рендерится в WAV-петлю и играет через <audio> —
     так она звучит и на iPhone (Web Audio там молчит в беззвучном режиме и без жеста) */
  const SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  let MEL = null, MURL = '', MREN = null, MWANT = false;
  function renderLoop() {
    if (MREN) return MREN;
    MREN = (async () => {
      const SR = 22050, LEN = 34, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return '';
      const ac = new OAC(1, SR * (LEN + 6), SR), g = ac.createGain(); g.gain.value = .55; g.connect(ac.destination);
      const rl = SR * 4, rb = ac.createBuffer(1, rl, SR), rd = rb.getChannelData(0); for (let i = 0; i < rl; i++) rd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.8);
      const cv = ac.createConvolver(); cv.buffer = rb; const wet = ac.createGain(); wet.gain.value = .8; cv.connect(wet); wet.connect(g);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = .7; lp.connect(g); lp.connect(cv);
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 1 / LEN; lg.gain.value = 280; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      [[55, 'triangle', .22, 0], [82.4, 'sine', .14, 5], [110, 'sine', .1, -6]].forEach(([hz, ty, v, dt]) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = ty; o.frequency.value = hz; o.detune.value = dt; og.gain.value = v; o.connect(og); og.connect(lp); o.start(0); });
      const CH = [[220, 261.6, 329.6, 493.9], [174.6, 220, 261.6, 392], [196, 246.9, 293.7, 440], [164.8, 207.7, 246.9, 392]];
      CH.forEach((c, ci) => { const t = ci * 8.5; c.forEach(hz => { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = hz; o.detune.value = (Math.random() - .5) * 10; og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.05, t + 4); og.gain.linearRampToValueAtTime(0, t + 12); o.connect(og); og.connect(lp); o.start(t); o.stop(t + 12.5); });
        [1.8, 5.6].forEach(dt => { const o = ac.createOscillator(), og = ac.createGain(), tb = t + dt; o.type = 'sine'; o.frequency.value = c[(ci + Math.round(dt)) % 4] * 2; og.gain.setValueAtTime(0, tb); og.gain.linearRampToValueAtTime(.028, tb + .015); og.gain.exponentialRampToValueAtTime(.0001, tb + 4.5); o.connect(og); og.connect(cv); o.start(tb); o.stop(tb + 5); }); });
      const buf = await ac.startRendering(), d = buf.getChannelData(0), N = SR * LEN, out = new Float32Array(N);
      for (let i = 0; i < N; i++) out[i] = d[i] + (i < d.length - N ? d[i + N] : 0); /* хвост заворачиваем в начало — шов петли не слышен */
      const ab = new ArrayBuffer(44 + N * 2), v = new DataView(ab), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + N * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, N * 2, true);
      for (let i = 0; i < N; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, out[i] * .9)) * 32767, true);
      MURL = URL.createObjectURL(new Blob([ab], { type: 'audio/wav' })); return MURL;
    })().catch(() => '');
    return MREN;
  }
  function music(on) {
    MWANT = !!on && !MUTE;
    try {
      if (!MEL) { MEL = new Audio(); MEL.loop = true; MEL.preload = 'auto'; MEL.setAttribute('playsinline', ''); MEL.volume = .55; }
      if (!MWANT) { MEL.pause(); return; }
      if (MURL) { if (MEL.src !== MURL) MEL.src = MURL; MEL.play().catch(() => {}); return; }
      if (!MEL.src) { MEL.src = SILENT; MEL.play().catch(() => {}); } /* разблокировка элемента в жесте */
      renderLoop().then(u => { if (!u || !MWANT) return; MEL.src = u; MEL.play().catch(() => {}); });
    } catch (e) {}
  }
  const MUS = null;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (MEL) MEL.pause(); if (AU) AU.suspend(); } else if (LIST.length) { if (MWANT && MEL) MEL.play().catch(() => {}); if (AU) AU.resume(); } });
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, () => { if (!LIST.length || MUTE) return; if (!MEL || MEL.paused) music(true); if (AU && AU.state === 'suspended') AU.resume(); }, { passive: true }));
  /* звук: тихие синтезированные «вдохи» при смене модуля, без файлов */
  let AU = null, MUTE = false; try { MUTE = localStorage.getItem('ra-film-snd') === '0'; } catch (e) {}
  function snd(kind) {
    if (MUTE) return; try {
      AU = AU || new (window.AudioContext || window.webkitAudioContext)(); if (AU.state === 'suspended') AU.resume();
      const t = AU.currentTime, g = AU.createGain(), f = AU.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(kind === 'chap' ? 900 : 1600, t); g.connect(AU.destination); f.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(kind === 'chap' ? .06 : .03, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'chap' ? 2.2 : 1.1));
      (kind === 'chap' ? [220, 330, 440, 660] : kind === 'go' ? [392, 588] : [523, 784]).forEach((hz, k) => { const o = AU.createOscillator(); o.type = k ? 'sine' : 'triangle'; o.frequency.setValueAtTime(hz, t + k * .07); o.connect(f); o.start(t + k * .07); o.stop(t + 2.4); });
    } catch (e) {}
  }
  /* прогресс: кто докуда дошёл — для кабинета Александра */
  let maxI = 0, pT = 0, CONTACTED = '';
  const anonId = () => { try { let a = localStorage.getItem('ra-anon'); if (!a) { a = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('ra-anon', a); } return a; } catch (e) { return ''; } };
  function track(now) {
    try { localStorage.setItem('ra-film-pos', JSON.stringify({ d: DS, i: cur, at: Date.now() })); } catch (e) {}
    if (pT && !now) return; clearTimeout(pT); pT = setTimeout(() => { pT = 0; if (!window.RA || !RA.base) return; const mods = LIST.filter(y => !y.card), sv = [...seen].filter(i => LIST[i] && !LIST[i].card).length, x = LIST[maxI] || {};
      const lvl = maxI > LIST.findIndex(y => y.wave === 66.7) ? 4 : maxI > LIST.findIndex(y => y.wave === 33) ? 3 : maxI > gateIdx() ? 2 : 1;
      fetch(RA.base + '/api/cab/progress', { method: 'POST', keepalive: true, headers: Object.assign({ 'Content-Type': 'application/json' }, authed() ? { Authorization: 'Bearer ' + RA.tok() } : {}), body: JSON.stringify({ ds: DS, name: NM, anon: anonId(), code: M.c.str, seen: sv, max: mods.indexOf(x) + 1 || sv, total: mods.length, lvl, info: { persona: M.persona.name, P: M.P.map(p => p.v), last: x.t || '', ch: x.ch || 0, contact: CONTACTED || undefined } }) }).catch(() => {}); }, now ? 0 : 2000);
  }
  function enter(i) {
    const s = film().children[i]; if (!s) return; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); cur = i; seen.add(i); if (i > maxI) maxI = i;
    if (i) snd(LIST[i].card ? 'chap' : 'in');
    if (LIST[i].id === 'matrix') { built = true; const box = s.querySelector('[data-mx]'); box.innerHTML = ''; setTimeout(() => { try { mxDur = window.RAENG.buildMatrix(box, O, NM) || 0; const sv = box.querySelector('svg'), vb = sv && sv.viewBox && sv.viewBox.baseVal; if (vb && vb.height > vb.width) sv.setAttribute('viewBox', '0 90 ' + vb.width + ' 800'); } catch (e) { console.error(e); } if (playing && cur === i) { t0 = performance.now(); dur = durOf(i); } }, 450); }
    if (playing) { t0 = performance.now(); dur = durOf(i); } paint(); track();
  }
  /* жесты: внутри модуля — обычная прокрутка; у края — свайп/колесо переключает модуль */
  function observe() {
    const F = film(); if (F._g) return; F._g = 1;
    const curS = () => F.children[cur], atEnd = s => s.scrollTop + s.clientHeight >= s.scrollHeight - 3, atTop = s => s.scrollTop <= 2;
    let y0 = 0, x0 = 0, e0 = 0, t0g = 0, tt = 0, acc = 0, lastW = 0, edgeAt = 0;
    const hint = (on, txt) => { let h = $('#fedge'); if (!h) { h = document.createElement('div'); h.id = 'fedge'; document.body.append(h); } if (txt) h.textContent = txt; h.classList.toggle('on', on); };
    F.addEventListener('touchstart', e => { const s = curS(); if (!s) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; tt = Date.now(); e0 = (atEnd(s) ? 1 : 0) | (atTop(s) ? 2 : 0); }, { passive: true });
    F.addEventListener('touchmove', e => { const dy = y0 - e.touches[0].clientY; if ((e0 & 1) && dy > 30) hint(true, cur < LIST.length - 1 ? (locked(cur + 1) ? 'Дальше — после входа' : 'Отпусти — следующий модуль') : 'Это финал'); else hint(false); }, { passive: true });
    F.addEventListener('touchend', e => { hint(false); const t = e.changedTouches[0], dy = y0 - t.clientY, dx = Math.abs(t.clientX - x0); if (dx > Math.abs(dy) || e.target.closest('a,button,input')) return; const fast = Date.now() - tt < 600;
      if (dy > 55 && (e0 & 1) && (fast || dy > 110)) goTo(cur + 1); else if (dy < -55 && (e0 & 2) && (fast || dy < -110)) goTo(cur - 1); }, { passive: true });
    F.addEventListener('wheel', e => { const s = curS(); if (!s || busy) return; const now = Date.now(); if (now - lastW > 220) acc = 0; lastW = now;
      const d = e.deltaY; if (d > 0 && atEnd(s)) { if (!edgeAt) edgeAt = now; if (now - edgeAt > 120) acc += d; } else if (d < 0 && atTop(s)) { if (!edgeAt) edgeAt = now; if (now - edgeAt > 120) acc += d; } else { acc = 0; edgeAt = 0; }
      if (acc > 160) { acc = 0; edgeAt = 0; goTo(cur + 1); } else if (acc < -160) { acc = 0; edgeAt = 0; goTo(cur - 1); } }, { passive: true });
  }
  function askGate() { pause(); const g = gateIdx(); RAShell.auth('reg', unlock, { title: 'Продолжи разбор', sub: 'Бесплатный уровень пройден. Войди — откроются ещё ' + LIST.filter((x, i) => i > g && !x.card).length + ' модулей, разбор продолжится с этого места и сохранится в профиль.' }); }
  function swipeHints() {
    film().querySelectorAll('.sc').forEach((s, i) => { s.querySelectorAll('.sw').forEach(x => x.remove()); const n = LIST[i + 1]; if (!n || LIST[i].card) return;
      const w = document.createElement('div'); w.className = 'sw'; w.innerHTML = locked(i + 1) ? `<span>дальше — после входа</span>` : `<span>${n.card ? 'свайпни · новая глава' : 'свайпни · следующий модуль'}</span><em>${esc(n.t)}</em><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>`;
      w.onclick = () => goTo(i + 1); (s.querySelector(':scope>.in') || s).append(w); });
  }
  function bind() {
    film().querySelectorAll('[data-login]').forEach(b => b.onclick = () => { pause(); RAShell.auth('reg', unlock, { title: 'Сохрани разбор', sub: 'Разбор ляжет в профиль, а все уровни откроются сразу.' }); });
    film().querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const i = LIST.findIndex(x => x.card && x.ch === +b.dataset.open); if (LIST[i].gate && !authed()) askGate(); else goTo(i + 1); });
    film().querySelectorAll('[data-again]').forEach(b => b.onclick = () => goTo(0));
    film().querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { try { navigator.clipboard.writeText(raMsg(M)); b.textContent = 'Скопировано ✓'; } catch (e) {} });
    film().querySelectorAll('[data-ra]').forEach(b => b.addEventListener('click', () => { if (window.RALOG) RALOG.add({ k: 'ra-contact', key: 'ra-contact:' + DS, t: 'Запрос на полный разбор · ' + b.dataset.ra, ds: DS }); CONTACTED = b.dataset.ra; track(true); }));
    const tt = film().querySelector('#toTrack'); if (tt) tt.onclick = () => window.RAENG.toTrack(O, NM);
    swipeHints();
  }
  function refresh() {
    const g = gateIdx(); film().querySelectorAll('.sc').forEach((s, i) => s.classList.toggle('lk', locked(i)));
    LIST.forEach((x, i) => { if (x.card) { const s = film().children[i], tmp = scenes(M, O, NM)[i]; if (s && tmp) { const on = s.classList.contains('on'); s.innerHTML = '<div class="glow"></div>' + tmp.h; } } });
    const e = $('#fend'); if (e) e.innerHTML = endHTML(M); const pd = $('#fpaid'); if (pd) pd.innerHTML = paidHTML(M);
    bind(); paint(); return g;
  }
  function unlock() { const g = refresh(); if (window.RALOG) RALOG.sync(); track(true); setTimeout(() => goTo(g + 1), 250); }
  function start(ds, nm, fromHome) {
    if (!valid(ds) || !window.RAENG || !window.RACODE) { location.href = './?m=film&d=' + encodeURIComponent(ds || '') + (nm ? '&n=' + encodeURIComponent(nm) : ''); return; }
    DS = ds; NM = (nm || '').trim(); O = window.RAENG.rd(ds); M = model(ds); built = false; mxDur = 0; seen = new Set(); cur = 0; maxI = 0;
    document.documentElement.setAttribute('data-film', '1'); shell();
    try { history[fromHome ? 'pushState' : 'replaceState'](null, '', location.pathname.replace(/(index\.html|reading|matrix|compat|tracker)?$/, '') + 'reading?d=' + encodeURIComponent(DS) + (NM ? '&n=' + encodeURIComponent(NM) : '')); } catch (e) {}
    LIST = scenes(M, O, NM);
    film().innerHTML = LIST.map((s, i) => `<section class="sc ${s.cls || ''}${s.card ? ' chs' : ''}${locked(i) ? ' lk' : ''}" id="fs-${s.id}" data-i="${i}"><div class="glow"></div>${s.h}</section>`).join('');
    $('#fsegs').innerHTML = LIST.map((s, i) => `<i data-i="${i}" class="${s.card ? 'cp' : ''}" title="${esc(s.t)}"><b></b></i>`).join('');
    $('#fsegs').querySelectorAll('i').forEach(x => x.onclick = () => { pause(); goTo(+x.dataset.i); });
    document.title = (NM ? NM + ' · ' : '') + 'Разбор ' + DS + ' · РаДар';
    window.scrollTo(0, 0); if (!$('#fflash')) { const fl = document.createElement('div'); fl.id = 'fflash'; document.body.append(fl); } bind(); observe(); cur = 0; requestAnimationFrame(() => { film().children[0].classList.add('cur'); enter(0); }); music(true); setTimeout(renderLoop, 50);
    snd('chap');
    setTimeout(() => { if (!playing && cur === 0) play(); }, 600);
    try { localStorage.setItem('radar-last', JSON.stringify({ d: DS, n: NM })); } catch (e) {}
    /* продолжить с того же места */
    try { const p = JSON.parse(localStorage.getItem('ra-film-pos') || 'null'); if (p && p.d === DS && p.i > 2 && p.i < LIST.length && !locked(p.i) && Date.now() - p.at < 30 * 864e5) { const r = document.createElement('div'); r.id = 'fres'; r.innerHTML = `<span>Ты остановился на модуле ${p.i + 1}</span><button>Продолжить</button><button aria-label="Закрыть">✕</button>`; document.body.append(r); const bs = r.querySelectorAll('button'); bs[0].onclick = () => { r.remove(); pause(); goTo(p.i); }; bs[1].onclick = () => r.remove(); setTimeout(() => r.remove(), 12000); } } catch (e) {}
    if (window.RA && RA.call) RA.call('GET', '/api/cab/config', null, null, 5000).then(c => { if (c && c.contact) { CONTACT = { tg: c.contact.tg || CONTACT.tg, wa: c.contact.wa || CONTACT.wa }; const pd = $('#fpaid'); if (pd) { pd.innerHTML = paidHTML(M); bind(); } } }).catch(() => {});
    if (window.RALOG) RALOG.add({ k: 'reading', key: 'reading:' + DS, t: 'Разбор по дате · ' + DS + (NM ? ' · ' + NM : ''), ds: DS, nm: NM || '', code: M.c.str, sum: M.persona.name + ' · код ' + M.c.str, tags: [...M.persona.strengths.slice(0, 3), ...M.persona.shadows.slice(0, 2)] });
  }
  addEventListener('popstate', () => { if (document.documentElement.hasAttribute('data-film') && !/reading/.test(location.pathname)) location.reload(); });
  addEventListener('ra-auth', () => { if (LIST.length) refresh(); });
  addEventListener('beforeunload', () => { if (LIST.length) track(true); });
  window.RAFilm = { start, model, get audio() { return MEL; } };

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
