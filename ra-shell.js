/* РаДар · единая оболочка платформы.
   Одна шапка и одна нижняя панель на всех страницах, один аккаунт (ra-user), вход/регистрация из любого места.
   RAShell(active, {bar}) — рисует шапку в #nav (или вставляет сама), active: home|tests|people|cab|me|ra|matrix.
   RAShell.auth(mode, done) — окно входа/регистрации. RAShell.need(fn) — выполнить fn, если вошёл, иначе попросить войти. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  try { const t = localStorage.getItem('ra-theme') || localStorage.getItem('radar-theme'); if (t && !document.documentElement.dataset.only) document.documentElement.dataset.theme = JSON.parse(t); } catch (e) {}
  const MIRROR = /github\.io$/.test(location.hostname);
  const HREF = { home: './', tests: 'tests', people: 'people', cab: MIRROR ? 'https://ra-dar.club/cabinet' : 'cabinet', me: 'account', ra: 'ra', matrix: 'matrix' }, KLICH = MIRROR ? 'https://ra-dar.club/lichnost' : 'lichnost', KARTY = MIRROR ? 'https://ra-dar.club/karty' : 'karty', ZAP = MIRROR ? 'https://ra-dar.club/zapasy' : 'zapasy', BUYS = MIRROR ? 'https://ra-dar.club/pokupki' : 'pokupki';
  const HERE = (document.currentScript || {}).src || '';
  const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-opacity=".3"/><circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-opacity=".3"/><g><animateTransform attributeName="transform" type="rotate" from="0 20 20" to="360 20 20" dur="6s" repeatCount="indefinite"/><path d="M20 20L20 2A18 18 0 0 1 35.6 11z" fill="currentColor" opacity=".9"/></g><circle cx="20" cy="20" r="3" fill="currentColor"/></svg>';
  const I = {
    home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    tests: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><circle cx="16.5" cy="16.5" r="3.5"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.6.1 4.6 1.8 5.3 4.6"/>',
    cab: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l5.5-5.5"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'
  };
  const ico = (k, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const CSS = `
.rs-h{position:sticky;top:0;z-index:40;font-family:Manrope,system-ui,-apple-system,sans-serif;color:#F4F1EB;background:rgba(14,13,17,.82);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-bottom:1px solid rgba(244,241,235,.08)}
:root[data-theme=light] .rs-h{color:#121116;background:rgba(245,242,236,.85);border-color:rgba(18,17,22,.1)}
.rs-w{max-width:1240px;margin:0 auto;padding:env(safe-area-inset-top) 16px 0;display:flex;align-items:center;gap:6px;min-height:60px}
.rs-lg{display:flex;align-items:center;gap:9px;font:800 18px/1 Manrope,system-ui;letter-spacing:-.03em;color:inherit;text-decoration:none;margin-right:10px}.rs-lg svg{width:26px;height:26px}
.rs-l{font:700 14px/1 Manrope,system-ui;color:inherit;opacity:.6;text-decoration:none;padding:10px 9px;white-space:nowrap;border-radius:999px;transition:opacity .2s,background .2s}.rs-l:hover{opacity:1}.rs-l.on{opacity:1;background:rgba(128,128,128,.14)}
.rs-sp{flex:1}#rsTools{display:flex;gap:6px}#rsTools .ib{width:40px;height:40px;border-radius:50%;border:1px solid rgba(128,128,128,.28);background:none;color:inherit;display:grid;place-items:center;cursor:pointer}
.rs-ib{position:relative;width:40px;height:40px;border-radius:50%;border:1px solid rgba(128,128,128,.28);background:none;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}.rs-ib b{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#FF4B3E;color:#fff;font:800 11px/18px system-ui;padding:0 5px;text-align:center}
.rs-wal{position:relative;display:flex;gap:9px;align-items:center;min-height:40px;padding:0 13px;border-radius:99px;border:1px solid rgba(128,128,128,.28);color:inherit;text-decoration:none;font:700 13px "JetBrains Mono",ui-monospace,monospace;letter-spacing:-.05em;white-space:nowrap}.rs-wal:empty{display:none}.rs-wal span{display:flex;gap:4px;align-items:center}.rs-wal svg,.rs-got svg{width:15px;height:15px;flex:none}.rs-wal.gift:after{content:"";position:absolute;top:-2px;right:4px;width:10px;height:10px;border-radius:50%;background:#FFB21A;box-shadow:0 0 12px #FFB21A}
@media(max-width:420px){.rs-wal{gap:6px;padding:0 9px;font-size:11.5px}.rs-wal span{gap:2px}.rs-wal svg{width:12px;height:12px}}
.rs-wq{display:grid;place-items:center;width:30px;height:40px;margin-left:-37px;margin-right:1px;padding:0;border:0;background:none;color:inherit;cursor:pointer;position:relative}.rs-wq i{display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:rgba(128,128,128,.26);font:800 11px/1 Manrope,system-ui;opacity:.85;transition:background .2s,color .2s}.rs-wq:hover i,.rs-wq:focus-visible i{background:#FFB21A;color:#0E0D11;opacity:1}.rs-wal{padding-right:37px}.rs-wal:empty+.rs-wq{display:none}
@media(max-width:420px){.rs-wal{padding-right:28px}.rs-wq{width:28px;margin-left:-34px;margin-right:6px}.rs-wq i{width:16px;height:16px;font-size:10px}}
.rs-n.big{padding:16px;background:radial-gradient(120% 120% at 0 0,rgba(255,178,26,.12),transparent 60%),rgba(244,241,235,.04)}.rs-n.big b{font-size:16.5px}.rs-n.big span{opacity:.78;font-size:14.5px;line-height:1.5;margin-top:6px}.rs-n u{display:inline-block;text-decoration:none;font:800 13.5px Manrope,system-ui;margin:12px 0 4px;padding:10px 15px;border-radius:99px;background:#F4F1EB;color:#0E0D11}
.rs-got{position:fixed;left:50%;top:calc(72px + env(safe-area-inset-top));transform:translate(-50%,-24px) scale(.94);opacity:0;z-index:140;pointer-events:none;max-width:min(92vw,420px);padding:12px 18px;border-radius:22px;text-decoration:none;color:#F4F1EB;background:rgba(18,16,20,.93);border:1px solid rgba(255,178,26,.45);box-shadow:0 20px 60px rgba(0,0,0,.5);font-family:Manrope,system-ui;transition:transform .5s cubic-bezier(.2,1.2,.3,1),opacity .35s}.rs-got.on{opacity:1;transform:translateX(-50%);pointer-events:auto}.rs-got b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rs-got div{display:flex;gap:14px;margin-top:5px;font:700 14px "JetBrains Mono",ui-monospace,monospace;letter-spacing:-.04em}.rs-got span{display:flex;gap:4px;align-items:center}
.rs-av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;overflow:hidden;font:800 15px Manrope,system-ui;color:#0E0D11;background:linear-gradient(140deg,#F4F1EB,#C9C2B6);border:0;cursor:pointer;padding:0;flex:none}.rs-av img{width:100%;height:100%;object-fit:cover}
.rs-in{font:800 14px Manrope,system-ui;min-height:40px;padding:0 16px;border-radius:999px;border:0;background:#F4F1EB;color:#0E0D11;cursor:pointer;white-space:nowrap}:root[data-theme=light] .rs-in{background:#121116;color:#F5F2EC}
.rs-in.g{background:none;color:inherit;border:1px solid rgba(128,128,128,.3)}
.rs-b{display:none}
@media(min-width:1331px) and (max-width:1420px){.rs-w>.rs-l{padding:10px 6px;font-size:13.5px;flex:none}}@media(max-width:1330px){.rs-w>.rs-l:nth-of-type(n+8):not(.on):not(:last-of-type){display:none}}@media(max-width:1020px){.rs-w>.rs-l:nth-of-type(n+7):not(.on){display:none}}@media(max-width:760px){.rs-w>.rs-l.rs-l.rs-l{display:none!important}
 .rs-b{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:0;right:0;bottom:0;z-index:40;font-family:Manrope,system-ui,sans-serif;color:#F4F1EB;background:rgba(14,13,17,.9);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border-top:1px solid rgba(244,241,235,.08);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
 :root[data-theme=light] .rs-b{color:#121116;background:rgba(245,242,236,.92);border-color:rgba(18,17,22,.1)}
 .rs-b a{display:flex;flex-direction:column;align-items:center;gap:3px;font:700 10.5px/1 Manrope,system-ui;color:inherit;opacity:.5;text-decoration:none;padding:5px 0}.rs-b a.on{opacity:1}.rs-b a.on svg{transform:translateY(-1px)}
 .rs-b .rs-av{width:24px;height:24px;font-size:11px}.rs-b a.on .rs-av{box-shadow:0 0 0 2px currentColor}
 body.rs-pad{padding-bottom:calc(70px + env(safe-area-inset-bottom))}}
.rs-sh{position:fixed;inset:0;z-index:120;background:rgba(0,0,0,.6);backdrop-filter:blur(5px);display:flex;align-items:flex-end;justify-content:center;font-family:Manrope,system-ui,sans-serif;animation:rsF .2s}
.rs-p{width:min(460px,100%);max-height:92vh;max-height:92dvh;overflow:auto;overscroll-behavior:contain;background:#141217;color:#F4F1EB;border:1px solid rgba(244,241,235,.1);border-bottom:0;border-radius:28px 28px 0 0;padding:22px 20px calc(24px + env(safe-area-inset-bottom));animation:rsU .32s cubic-bezier(.2,.8,.2,1)}
@media(min-width:720px){.rs-sh{align-items:center}.rs-p{border-radius:28px;border-bottom:1px solid rgba(244,241,235,.1)}}
@keyframes rsU{from{transform:translateY(40px);opacity:0}}@keyframes rsF{from{opacity:0}}
.rs-in-s{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:0 14px 0 11px;font-size:13.5px;letter-spacing:-.01em;transition:background .2s,border-color .2s}.rs-in-s:hover{border-color:rgba(232,194,122,.7);background:rgba(232,194,122,.08)}.rs-in-s svg{opacity:.75}
.rs-au{position:fixed;inset:0;z-index:125;display:grid;place-items:center;overflow:auto;font-family:Manrope,system-ui,sans-serif;color:#F4F1EB;background:radial-gradient(120% 80% at 50% 0%,#221a12 0%,#0E0D11 55%,#09080B 100%);animation:rsF .35s;padding:max(18px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom))}
.rs-au .bgv{position:fixed;inset:0;pointer-events:none;overflow:hidden}.rs-au .bgv svg{position:absolute;left:50%;top:50%;width:min(1100px,190vw);height:auto;transform:translate(-50%,-50%);opacity:.55}
.rs-au .orb{transform-origin:500px 500px;animation:auR 60s linear infinite}.rs-au .orb.b{animation-duration:90s;animation-direction:reverse}.rs-au .orb.c{animation-duration:38s}
@keyframes auR{to{transform:rotate(360deg)}}
.rs-au .dg{position:absolute;font:800 15px Manrope,system-ui;color:rgba(232,194,122,.35);animation:auD 9s ease-in-out infinite}@keyframes auD{0%,100%{transform:translateY(0);opacity:.15}50%{transform:translateY(-26px);opacity:.6}}
.rs-ac{position:relative;width:min(430px,100%);padding:26px 22px 22px;border-radius:30px;background:linear-gradient(180deg,rgba(28,24,30,.78),rgba(18,16,21,.86));border:1px solid rgba(244,241,235,.1);box-shadow:0 40px 120px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.05);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);animation:auIn .6s cubic-bezier(.2,.9,.2,1)}
@keyframes auIn{from{opacity:0;transform:translateY(30px) scale(.97)}}
.rs-ac .x{position:absolute;right:14px;top:14px;width:38px;height:38px;border-radius:50%;border:1px solid rgba(244,241,235,.14);background:rgba(0,0,0,.2);color:inherit;cursor:pointer;font-size:15px}
.rs-ac .mark{width:64px;height:64px;margin:0 auto 12px;display:block}.rs-ac .mark .sw{transform-origin:32px 32px;animation:auR 4s linear infinite}
.rs-ac h2{text-align:center;font:800 28px/1.05 Manrope,system-ui;letter-spacing:-.04em;margin:0 0 6px}.rs-ac .sub{text-align:center;margin:0 0 16px;color:rgba(244,241,235,.6);font-size:14.5px;line-height:1.45}
.rs-ac .seg{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:999px;background:rgba(244,241,235,.06);margin:0 0 14px}.rs-ac .seg i{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:999px;background:#F4F1EB;transition:transform .35s cubic-bezier(.3,1.3,.5,1)}.rs-ac .seg.r i{transform:translateX(100%)}
.rs-ac .seg button{position:relative;z-index:1;min-height:42px;border:0;background:none;color:rgba(244,241,235,.6);font:800 14px Manrope,system-ui;cursor:pointer;transition:color .3s}.rs-ac .seg button.on{color:#0E0D11}
.rs-ac form>*{animation:auF .45s both}.rs-ac form>*:nth-child(2){animation-delay:.05s}.rs-ac form>*:nth-child(3){animation-delay:.1s}.rs-ac form>*:nth-child(4){animation-delay:.15s}.rs-ac form>*:nth-child(5){animation-delay:.2s}.rs-ac form>*:nth-child(6){animation-delay:.25s}
@keyframes auF{from{opacity:0;transform:translateY(10px)}}
.rs-fl{position:relative;display:block;margin:0 0 10px}.rs-fl input{width:100%;box-sizing:border-box;height:58px;border-radius:18px;border:1px solid rgba(244,241,235,.12);background:rgba(244,241,235,.04);color:#F4F1EB;font:600 16px Manrope,system-ui;padding:20px 16px 6px;outline:0;transition:border-color .2s,background .2s,box-shadow .2s}
.rs-fl span{position:absolute;left:17px;top:19px;font:600 15px Manrope,system-ui;color:rgba(244,241,235,.45);pointer-events:none;transition:all .2s}
.rs-fl input:focus{border-color:rgba(232,194,122,.75);background:rgba(232,194,122,.05);box-shadow:0 0 0 4px rgba(232,194,122,.1)}
.rs-fl input:focus+span,.rs-fl input:not(:placeholder-shown)+span{top:9px;font-size:11.5px;font-weight:800;letter-spacing:.04em;color:rgba(232,194,122,.9)}
.rs-fl .eye{position:absolute;right:8px;top:9px;width:40px;height:40px;border:0;background:none;color:rgba(244,241,235,.5);cursor:pointer;border-radius:12px}
.rs-ac .more{margin:2px 0 6px}.rs-ac .more summary{list-style:none;cursor:pointer;font:700 13.5px Manrope,system-ui;color:rgba(244,241,235,.55);padding:6px 2px}.rs-ac .more summary::-webkit-details-marker{display:none}.rs-ac .more[open] summary{color:rgba(232,194,122,.9)}
.rs-ac .rs-go{position:relative;overflow:hidden;height:56px;background:linear-gradient(120deg,#F4F1EB,#E8C27A);font-size:16px;box-shadow:0 12px 30px rgba(232,194,122,.18)}.rs-ac .rs-go:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,255,255,.55) 50%,transparent 70%);transform:translateX(-100%);animation:auS 3.2s 1s infinite}@keyframes auS{40%,100%{transform:translateX(100%)}}
.rs-ac .rs-go.ld{color:transparent}.rs-ac .rs-go.ld:before{content:"";position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;border-radius:50%;border:3px solid rgba(14,13,17,.25);border-top-color:#0E0D11;animation:auR .8s linear infinite}
.rs-ac .lgl{margin:10px 0 0;text-align:center;font-size:12.5px;line-height:1.45;color:rgba(244,241,235,.6)}.rs-ac .lgl a{text-decoration:underline}
.rs-ac .gain{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:16px 0 0}.rs-ac .gain div{padding:10px 8px;border-radius:14px;background:rgba(244,241,235,.04);border:1px solid rgba(244,241,235,.07);text-align:center;font:700 11.5px/1.3 Manrope,system-ui;color:rgba(244,241,235,.65)}.rs-ac .gain b{display:block;font-size:17px;color:#E8C27A;margin-bottom:3px}
.rs-ac .ok{text-align:center;padding:30px 0 10px}.rs-ac .ok svg{width:92px;height:92px}.rs-ac .ok circle{stroke-dasharray:280;stroke-dashoffset:280;animation:auK .7s forwards}.rs-ac .ok path{stroke-dasharray:60;stroke-dashoffset:60;animation:auK .4s .55s forwards}@keyframes auK{to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.rs-au *{animation:none!important}}

.rs-p h2{font:800 30px/1.05 Manrope,system-ui;letter-spacing:-.04em;margin:6px 0 6px}.rs-p p{margin:0 0 12px;color:rgba(244,241,235,.6);font-size:14.5px}
.rs-k{font:800 11px/1 Manrope,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:rgba(244,241,235,.55)}
.rs-x{float:right;width:36px;height:36px;border-radius:50%;border:1px solid rgba(244,241,235,.15);background:none;color:inherit;cursor:pointer;font-size:15px}
.rs-seg{display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:16px;background:rgba(244,241,235,.05);margin:14px 0 6px}.rs-seg button{min-height:42px;border:0;border-radius:12px;background:none;color:rgba(244,241,235,.6);font:800 14px Manrope,system-ui,sans-serif;cursor:pointer}.rs-seg button.on{background:#F4F1EB;color:#0E0D11}
.rs-f{display:block;margin:10px 0}.rs-f span{display:block;font:700 12.5px Manrope,system-ui,sans-serif;color:rgba(244,241,235,.55);margin-bottom:5px}.rs-f input{width:100%;box-sizing:border-box;min-height:52px;border-radius:16px;border:1px solid rgba(244,241,235,.12);background:rgba(244,241,235,.04);color:#F4F1EB;font:600 16px Manrope,system-ui;padding:0 16px;outline:0}.rs-f input:focus{border-color:rgba(244,241,235,.45)}
.rs-ck{display:flex;gap:10px;align-items:center;font-size:14px;margin:12px 0;color:rgba(244,241,235,.8)}.rs-ck input{width:20px;height:20px;accent-color:#E8C27A}
.rs-go{width:100%;min-height:54px;border-radius:999px;border:0;background:#F4F1EB;color:#0E0D11;font:800 16px Manrope,system-ui,sans-serif;cursor:pointer;margin-top:6px}.rs-go:disabled{opacity:.5}
.rs-lnk{display:block;margin:12px auto 0;background:none;border:0;color:rgba(244,241,235,.6);font:700 14px Manrope,system-ui,sans-serif;text-decoration:underline;cursor:pointer}
.rs-er{color:#FF6A55;font:700 13.5px Manrope,system-ui,sans-serif;min-height:1.3em;margin-top:4px}
.rs-m{position:fixed;right:max(12px,calc((100vw - 1180px)/2));top:calc(66px + env(safe-area-inset-top));width:320px;max-width:calc(100vw - 24px);background:rgba(20,18,23,.96);color:#F4F1EB;border:1px solid rgba(255,178,26,.18);border-radius:24px;padding:10px;box-shadow:0 30px 80px rgba(0,0,0,.55);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);z-index:121;transform-origin:top right;animation:rsMi .28s cubic-bezier(.2,.9,.2,1);font-family:Manrope,system-ui,sans-serif}
/* меню целиком помещается в экран: список листается, «Выйти» всегда видно внизу */
.rs-m{display:flex;flex-direction:column;max-height:calc(100vh - 78px - env(safe-area-inset-top) - env(safe-area-inset-bottom));max-height:calc(100dvh - 78px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow:hidden}.rs-ms{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;border-radius:18px}.rs-m>.rs-mf{flex:none}
@media(max-height:480px){.rs-m{display:block;overflow-y:auto;overscroll-behavior:contain}.rs-ms{overflow:visible}}
.rs-mf.nth .th{display:none!important}@media(max-width:560px){.rs-w:has(#rsTools) .rs-wal,.rs-w:has(#rsTools) .rs-wq{display:none}}
.rs-m.out{animation:rsMo .18s forwards}@keyframes rsMi{from{opacity:0;transform:translateY(-8px) scale(.96)}}@keyframes rsMo{to{opacity:0;transform:translateY(-6px) scale(.97)}}
.rs-m svg{width:20px;height:20px;flex:none;transition:transform .25s}
.rs-mh{display:flex;gap:12px;align-items:center;padding:10px;border-radius:18px;text-decoration:none;color:inherit;background:radial-gradient(120% 140% at 0% 0%,rgba(255,178,26,.16),transparent 60%);transition:background .2s}.rs-mh:hover{background:radial-gradient(120% 140% at 0% 0%,rgba(255,178,26,.26),transparent 60%)}
.rs-mh .rs-av{box-shadow:0 0 0 2px #FFB21A,0 0 0 4px rgba(255,178,26,.25)}.rs-mh b{display:block;font-size:16px}.rs-mh small{color:rgba(244,241,235,.55)}.rs-mh>div{flex:1;min-width:0}.rs-mgo{opacity:.5}.rs-mh:hover .rs-mgo svg{transform:translateX(3px)}
.rs-mq{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0}.rs-mq a{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:rgba(244,241,235,.04);border:1px solid rgba(244,241,235,.06);color:inherit;text-decoration:none;font:800 13.5px Manrope,system-ui;transition:all .22s}
.rs-mq a svg{color:#FFB21A}.rs-mq a:hover{background:rgba(255,178,26,.1);border-color:rgba(255,178,26,.35);transform:translateY(-2px)}.rs-mq a:hover svg{transform:scale(1.12)}
.rs-by{display:flex;align-items:center;gap:12px;margin:8px 0;padding:12px;border-radius:16px;text-decoration:none;color:inherit;background:rgba(255,178,26,.1);border:1px solid rgba(255,178,26,.35);transition:background .2s}.rs-by:hover{background:rgba(255,178,26,.18)}.rs-by svg{color:#FFB21A}.rs-by b{display:block;font-size:15px}.rs-by small{opacity:.65;font-size:13px}.rs-by small.w{opacity:1;font-weight:800;color:#FFB21A}:root[data-theme=light] .rs-by svg,:root[data-theme=light] .rs-by small.w{color:#8A5A00}
.rs-ml a,.rs-mf button{position:relative;display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;border-radius:14px;border:0;background:none;color:inherit;font:700 14.5px Manrope,system-ui,sans-serif;text-decoration:none;cursor:pointer;text-align:left;transition:background .2s,padding .2s}
.rs-ml a svg,.rs-mf svg{opacity:.75}.rs-ml a:hover,.rs-mf button:hover{background:rgba(244,241,235,.06);padding-left:16px}.rs-ml a:hover svg{opacity:1;color:#FFB21A}
.rs-mf{border-top:1px solid rgba(244,241,235,.08);margin-top:6px;padding-top:6px}
.rs-mf .th i{position:relative;width:20px;height:20px;display:block}.rs-mf .th i svg{position:absolute;inset:0;transition:transform .4s,opacity .3s}.rs-mf .th i svg:last-child{opacity:0;transform:rotate(-90deg) scale(.5)}.rs-mf .th.l i svg:first-child{opacity:0;transform:rotate(90deg) scale(.5)}.rs-mf .th.l i svg:last-child{opacity:1;transform:none}
.rs-mf .th em{margin-left:auto;width:36px;height:22px;border-radius:999px;background:rgba(244,241,235,.15);position:relative;transition:background .3s}.rs-mf .th em:after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#F4F1EB;transition:transform .3s cubic-bezier(.3,1.4,.5,1)}.rs-mf .th.l em{background:#FFB21A}.rs-mf .th.l em:after{transform:translateX(14px)}
:root[data-theme=light] .rs-m{background:rgba(250,248,243,.97);color:#121116;border-color:rgba(18,17,22,.1)}:root[data-theme=light] .rs-mq a{background:rgba(18,17,22,.04);border-color:rgba(18,17,22,.06)}:root[data-theme=light] .rs-mh small{color:rgba(18,17,22,.55)}:root[data-theme=light] .rs-ml a:hover,:root[data-theme=light] .rs-mf button:hover{background:rgba(18,17,22,.05)}
.rs-side{display:none}
@media(min-width:1200px){body.rs-hs{padding-left:76px;transition:padding-left .4s cubic-bezier(.2,.9,.2,1)}body.rs-hs.rs-so{padding-left:264px}
body.rs-hs .rs-side{display:block;position:fixed;left:0;top:0;bottom:0;width:76px;z-index:90;padding:calc(76px + env(safe-area-inset-top)) 10px 20px;background:rgba(10,9,12,.72);border-right:1px solid rgba(244,241,235,.07);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);overflow-y:auto;overflow-x:hidden;scrollbar-width:none;transition:width .4s cubic-bezier(.2,.9,.2,1);font-family:Manrope,system-ui,sans-serif;color:#F4F1EB}
body.rs-hs.rs-so .rs-side{width:264px}.rs-side::-webkit-scrollbar{display:none}
.rs-side nav{display:grid;gap:14px}.rs-sg{display:grid;gap:2px}.rs-sg small{font:800 10px Manrope,system-ui;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,241,235,.38);padding:0 10px 4px;white-space:nowrap;opacity:0;height:0;overflow:hidden;transition:opacity .3s}
.rs-so .rs-sg small{opacity:1;height:auto}
.rs-side a{position:relative;display:flex;align-items:center;gap:12px;padding:7px;border-radius:16px;text-decoration:none;color:inherit;transition:background .2s}
.rs-side a:hover{background:color-mix(in srgb,var(--pc) 10%,transparent)}.rs-side a.on{background:color-mix(in srgb,var(--pc) 16%,transparent)}.rs-side a.on:before{content:"";position:absolute;left:-10px;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:var(--pc)}
.rs-side svg.si{width:42px;height:42px;flex:none;padding:5px;border-radius:13px;background:rgba(244,241,235,.04);transition:transform .25s}.rs-side a:hover svg.si{transform:scale(1.08)}
.rs-side a span{min-width:0;opacity:0;transform:translateX(-8px);transition:opacity .25s,transform .3s;white-space:nowrap}.rs-so .rs-side a span{opacity:1;transform:none;transition-delay:.08s}
.rs-side a b{display:block;font-size:14px}.rs-side a em{display:block;font-style:normal;font-size:12px;color:rgba(244,241,235,.5);overflow:hidden;text-overflow:ellipsis}
.rs-sb{position:absolute;top:calc(18px + 58px);right:10px;width:30px;height:30px;border-radius:50%;border:1px solid rgba(244,241,235,.14);background:#141217;color:#F4F1EB;display:grid;place-items:center;cursor:pointer;z-index:2;transition:transform .4s}.rs-sb svg{width:16px;height:16px}
body.rs-hs:not(.rs-so) .rs-sb{transform:rotate(180deg);right:23px}body.rs-hs:not(.rs-so) .rs-side nav{margin-top:30px}body.rs-hs.rs-so .rs-side nav{margin-top:30px}
:root[data-theme=light] body.rs-hs .rs-side{background:rgba(250,248,243,.85);color:#121116;border-color:rgba(18,17,22,.08)}:root[data-theme=light] .rs-side a em{color:rgba(18,17,22,.55)}:root[data-theme=light] .rs-sg small{color:rgba(18,17,22,.4)}:root[data-theme=light] .rs-sb{background:#fff;color:#121116}}
.rs-n{display:block;padding:12px 14px;border-radius:16px;background:rgba(244,241,235,.04);border:1px solid rgba(244,241,235,.07);margin:8px 0;color:inherit;text-decoration:none}.rs-n i{font-style:normal;font:800 10px system-ui;background:#FF4B3E;color:#fff;padding:2px 6px;border-radius:6px;margin-right:6px}.rs-n span,.rs-n small{display:block;opacity:.62;font-size:13px;margin-top:2px}
.rs-st{display:inline-flex;align-items:center;gap:5px;font:800 11px/1 system-ui,sans-serif;padding:5px 9px;border-radius:999px;color:var(--sc);background:color-mix(in srgb,var(--sc) 14%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sc) 45%,transparent);white-space:nowrap}`;
  const css = () => { if (document.getElementById('rs-css')) return; const s = document.createElement('style'); s.id = 'rs-css'; s.textContent = CSS; document.head.append(s); };
  const avIn = u => u && u.avatar && u.avatar !== 'cab' ? `<img src="${esc(u.avatar)}" alt="">` : esc(((u && (u.name || u.login)) || '?')[0].toUpperCase());
  const ava = (u, s) => `<span class="rs-av" style="${s ? `width:${s}px;height:${s}px;font-size:${s * .38}px` : ''}">${u && u.avatar && u.avatar !== 'cab' ? `<img src="${esc(u.avatar)}" alt="">` : esc(((u && (u.name || u.login)) || '?')[0].toUpperCase())}</span>`;
  const sheet = html => { css(); const d = document.createElement('div'); d.className = 'rs-sh'; d.innerHTML = `<div class="rs-p">${html}</div>`; document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('.rs-x')) d.remove(); }); return d; };

  /* чистый адрес без .html в строке браузера */
  try { if (/\.html$/.test(location.pathname) && !/\/index\.html$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname.replace(/\.html$/, '') + location.search + location.hash); else if (/\/index\.html$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname.replace(/index\.html$/, '') + location.search + location.hash); } catch (e) {}
  let ACTIVE = '', OPTS = {};
  function RAShell(active, opts) {
    css(); ACTIVE = active || ''; OPTS = opts || {};
    let el = document.getElementById('nav'); if (!el) { el = document.createElement('header'); el.id = 'nav'; document.body.prepend(el); }
    const s = RA.session(), u = s && s.user, A = k => ACTIVE === k ? 'on' : '';
    el.className = 'rs-h'; el.innerHTML = `<div class="rs-w"><a class="rs-lg" href="${HREF.home}">${LOGO}РаДар</a>
      <a class="rs-l ${A('tests')}" href="${HREF.tests}">Тесты</a><a class="rs-l ${A('people')}" href="${HREF.people}">Люди</a><a class="rs-l ${A('cab')}" href="${HREF.cab}">Кабинет</a><a class="rs-l ${A('igra')}" href="${MIRROR ? 'https://ra-dar.club/igra' : 'igra'}">Игры Ра</a><a class="rs-l ${A('karty')}" href="${KARTY}">Возможности</a><a class="rs-l ${A('ra')}" href="${HREF.ra}">Александр Ра</a><a class="rs-l ${A('key')}" href="${MIRROR ? 'https://ra-dar.club/key' : 'key'}">Ключ</a><a class="rs-l ${A('ask')}" href="${MIRROR ? 'https://ra-dar.club/ask' : 'ask'}">Вопросы</a><a class="rs-l ${A('biz')}" href="${MIRROR ? 'https://ra-dar.club/biz' : 'biz'}">Бизнес</a><a class="rs-l ${A('razrabotka')}" href="${MIRROR ? 'https://ra-dar.club/razrabotka' : 'razrabotka'}">Разработка</a><a class="rs-l ${A('club')}" href="${MIRROR ? 'https://ra-dar.club/club' : 'club'}" style="color:#E8C27A">Клуб</a>
      <span class="rs-sp"></span>${u && ACTIVE !== 'igra' ? `<a class="rs-wal" id="rsWal" href="${KARTY}" aria-label="Баланс и возможности"></a><button class="rs-wq" id="rsWq" aria-label="Что это за баллы"><i>?</i></button>` : ''}<button class="rs-ib" id="rsBell" aria-label="Уведомления">${ico('bell', 19)}</button>
      ${u ? `<button class="rs-av" id="rsMe" aria-label="Меню профиля">${avIn(u)}</button>` : `<button class="rs-in g rs-in-s" data-auth="login" aria-label="Войти">${ico('key', 16)}<span>Войти</span></button>`}</div>`;
    el.querySelectorAll('[data-auth]').forEach(b => b.onclick = () => RAShell.auth(b.dataset.auth));
    const me = el.querySelector('#rsMe'); if (me) me.onclick = menu;
    el.querySelector('#rsBell').onclick = openBell; const wq = el.querySelector('#rsWq'); if (wq) wq.onclick = () => RAShell.points();
    const tools = document.getElementById('rsTools'); if (tools) el.querySelector('.rs-w').insertBefore(tools, el.querySelector('#rsBell'));
    if (OPTS.bar !== false) {
      let b = document.getElementById('rsBar'); if (!b) { b = document.createElement('nav'); b.id = 'rsBar'; b.className = 'rs-b'; document.body.append(b); }
      b.innerHTML = `<a class="${A('home')}" href="${HREF.home}">${ico('home')}Главная</a><a class="${A('tests')}" href="${HREF.tests}">${ico('tests')}Тесты</a><a class="${A('people')}" href="${HREF.people}">${ico('people')}Люди</a><a class="${A('cab')}" href="${HREF.cab}">${ico('cab')}Кабинет</a>
        <a class="${A('me')}" href="${HREF.me}">${u ? ava(u) : ico('people')}${u ? 'Профиль' : 'Войти'}</a>`;
      document.body.classList.add('rs-pad');
    }
    countBell(); if (ACTIVE !== 'igra') RAWAL.pull();
    if (u && !u.login && !RAShell._fix) { RAShell._fix = 1; RA.profile().then(() => RAShell(ACTIVE, OPTS)); }
  }

  /* общий баланс: энергия, ресурсы, состояние. Один на всю платформу, тратится на карты «Возможности» (/karty).
     RAWAL.pull() зачтёт ежедневный вход и новые дела, обновит шапку и покажет, что пришло */
  const WC = [['energy', '#FFB21A', '<circle cx="12" cy="12" r="5" fill="#FFB21A" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'], ['resource', '#7FE0DA', '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" fill="#7FE0DA" fill-opacity=".35"/>'], ['state', '#C9A6FF', '<circle cx="12" cy="12" r="4" fill="#C9A6FF" stroke="none"/><circle cx="12" cy="12" r="9"/>']];
  const wi = x => `<svg viewBox="0 0 24 24" fill="none" stroke="${x[1]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${x[2]}</svg>`, short = n => n >= 1e5 ? Math.floor(n / 1e3) + 'к' : n >= 1e4 ? (n / 1e3).toFixed(1).replace('.', ',') + 'к' : String(n), wsum = w => WC.filter(x => w[x[0]]).map(x => `<span>${wi(x)}+${w[x[0]]}</span>`).join('');
  const RAWAL = window.RAWAL = {
    me: null, run: 0,
    set(m) { RAWAL.me = m; try { sessionStorage.setItem('ra-wal', JSON.stringify({ at: Date.now(), w: m.w, week: m.week, tok: RA.tok().slice(0, 8) })); } catch (e) {} RAWAL.draw(m); },
    draw(m) { RAWAL.w = m.w; const el = document.getElementById('rsWal'); if (el) { el.innerHTML = WC.map(x => `<span>${wi(x)}${short(m.w[x[0]])}</span>`).join(''); el.classList.toggle('gift', m.week <= Date.now()); el.title = m.week <= Date.now() ? 'Тебя ждёт дар недели' : 'Твой баланс'; } },
    async pull(force) {
      if (!RA.tok()) return null; let c; try { c = JSON.parse(sessionStorage.getItem('ra-wal') || 'null'); } catch (e) {}
      if (c && c.tok === RA.tok().slice(0, 8)) { RAWAL.draw(c); if (!force && Date.now() - c.at < 45e3) return null; }
      const u = (RA.session() || {}).user || {}, key = 'ra-day', today = u.login + new Date().toDateString(); let day = null, d; try { d = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
      if (!d || d.k !== today) try { const h = await RA.u('GET', '/api/game/hero?tz=' + -new Date().getTimezoneOffset()), f = (h.fx || []).filter(x => x.k === 'day').pop(); d = { k: today, run: (h.day || {}).run || 0 }; if (f && h.day && Date.now() - h.day.at < 6e4) day = { t: `День ${f.run} подряд`, w: { energy: f.e, resource: f.r, state: f.s } }; localStorage.setItem(key, JSON.stringify(d)); } catch (e) {}
      RAWAL.run = (d && d.run) || 0;
      try { const m = await RA.u('GET', '/api/vozm/me'); RAWAL.set(m); if (m.got.some(x => x.k === 'hello')) countBell(); RAWAL.toast([...(day ? [day] : []), ...m.got]); return m; } catch (e) { return null; }
    },
    toast(L) {
      if (!L.length) return; const w = {}; L.forEach(x => WC.forEach(([k]) => w[k] = (w[k] || 0) + (x.w[k] || 0))); const o = document.querySelector('.rs-got'); if (o) o.remove();
      const el = document.createElement('a'); el.className = 'rs-got'; el.href = KARTY; el.setAttribute('role', 'status'); el.innerHTML = `<b>${esc(L.length === 1 ? L[0].t : L[0].t + ' и ещё ' + (L.length - 1))}</b><div>${wsum(w)}</div>`; document.body.append(el); setTimeout(() => el.classList.add('on'), 60); setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 500); }, 5200);
    }
  };
  RAShell.href = HREF; RAShell.ava = ava; RAShell.ico = ico;


  /* левая панель на широких экранах: разделы платформы по порядку, раскрывается с описаниями */
  function side(u) {
    if (OPTS.side === false) return;
    let el = document.getElementById('rsSide');
    const W = () => innerWidth >= 1200;
    if (!el) { el = document.createElement('aside'); el.id = 'rsSide'; el.className = 'rs-side'; document.body.append(el); addEventListener('resize', () => document.body.classList.toggle('rs-hs', W())); }
    let open; try { open = JSON.parse(localStorage.getItem('ra-side') || 'null'); } catch (e) {} if (open == null) open = innerWidth >= 1440;
    const ext = h => MIRROR ? 'https://ra-dar.club/' + h : h, C = HREF.cab;
    const G = [['Начать', [['home', 'Главная', 'Карта системы и твой путь', HREF.home, 'home'], ['reading', 'Разбор по дате', 'Матрица, персонаж, 3 уровня', ext('reading'), 'reading'], ['rentgen', 'Рентген Ра', '10 вопросов · 12 граней', ext('rentgen?go=1'), 'rentgen'], ['key', 'Ключ к человеку', 'Как говорить с другими', ext('key'), 'key'], ['ask', 'Вопросы жизни', 'Любой вопрос с 8 сторон', ext('ask'), 'ask'], ['biz', 'Бизнес-разбор', '12 граней бизнеса', ext('biz'), 'biz'], ['team', 'Разбор команды', 'Роли, пары, трение', ext('team'), 'team']]],
      ['Инструменты', [['matrix', 'Матрица', 'Числа и 12 граней', HREF.matrix, 'matrix'], ['compat', 'Совместимость', 'Две даты — тип союза', ext('compat'), 'compat'], ['scan', 'Считывание лица', 'Эмоции камерой', ext('scan/'), 'scan'], ['tracker', 'Трекер 21 день', 'Привычки по дням', ext('tracker'), 'tracker'], ['tests', 'Все тесты', 'Шесть глав после Рентгена', HREF.tests, 'tests'], ['lichnost', 'Карта личности', 'Растёт с каждым тестом', KLICH, 'lichnost'], ['igra', 'Игры Ра', 'Одному или в команде', ext('igra'), 'igra'], ['karty', 'Возможности', '108 карт за накопленное', ext('karty'), 'karty'], ['zapasy', 'Запасы', 'Пакеты и боксы', ext('zapasy'), 'zapasy'], ['galereya', 'Галерея', 'Картины Александра', ext('galereya'), 'galereya']]],
      ['Люди', [['people', 'Связи', 'Мэтчинг по коду', HREF.people, 'people'], ['system', 'Александр Ра', 'Автор системы', HREF.ra, 'ra'], ['club', 'Клуб РаДар', 'Полная версия', ext('club'), 'club']]],
      ['Для бизнеса', [['market', 'Маркетплейс', 'Услуги и бизнесы людей', ext('market'), 'market'], ['razrabotka', 'Разработка', 'Сайты, приложения, игры', ext('razrabotka'), 'razrabotka']]]];
    if (u) G.push(['Мой РаДар', [['pokupki', 'Мои покупки', 'Стадия каждой покупки', BUYS, 'pokupki'], ['cab', 'Профиль', 'Витрина и дерево связей', C + '?tab=profile', 'cab'], ['products', 'Бизнес', 'Услуги и кейсы', C + '?tab=biz', 'biz'], ['tracker', 'Челленджи', '3 · 7 · 21 день', C + '?tab=ch', 'ch']]]);
    const pth = location.pathname + location.search, act = /\/market/.test(pth) ? 'market' : /\/razrabotka/.test(pth) ? 'razrabotka' : /\/lichnost/.test(pth) ? 'lichnost' : /\/pokupki/.test(pth) ? 'pokupki' : /\/galereya/.test(pth) ? 'galereya' : /\/zapasy/.test(pth) ? 'zapasy' : /\/karty/.test(pth) ? 'karty' : /\/igra/.test(pth) ? 'igra' : /rentgen/.test(pth) ? 'rentgen' : /reading|m=film/.test(pth) ? 'reading' : /\/key/.test(pth) ? 'key' : /club/.test(pth) ? 'club' : /compat|m=compat/.test(pth) ? 'compat' : /tracker|m=tracker/.test(pth) ? 'tracker' : /scan/.test(pth) ? 'scan' : /matrix|m=matrix/.test(pth) ? 'matrix' : /tab=biz/.test(pth) ? 'biz' : /tab=ch/.test(pth) ? 'ch' : /cabinet/.test(pth) ? 'cab' : (ACTIVE === 'home' || /\/$|index/.test(location.pathname)) && !ACTIVE.match(/tests|people|ra/) ? 'home' : ACTIVE;
    const art = (id, c) => window.raModArt ? raModArt(id, c, 'si') : `<svg class="si" viewBox="0 0 120 120"><circle cx="60" cy="60" r="34" fill="none" stroke="${c}" stroke-width="6"/></svg>`;
    const col = id => (window.raModule && raModule(id) && raModule(id).c) || '#FFB21A';
    el.innerHTML = `<button class="rs-sb" id="rsSb" aria-label="Свернуть меню"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button>
      <nav>${G.map(([g, L]) => `<div class="rs-sg"><small>${g}</small>${L.map(x => `<a href="${x[3]}" class="${act === x[4] ? 'on' : ''}" style="--pc:${col(x[0])}" title="${x[1]}">${art(x[0], col(x[0]))}<span><b>${x[1]}</b><em>${x[2]}</em></span></a>`).join('')}</div>`).join('')}</nav>`;
    const set = o => { open = o; document.body.classList.toggle('rs-so', o); try { localStorage.setItem('ra-side', JSON.stringify(o)); } catch (e) {} };
    document.body.classList.toggle('rs-hs', W()); set(open);
    el.querySelector('#rsSb').onclick = () => set(!open);
    if (!window.raModArt && !side._w) { side._w = 1; setTimeout(() => { side._w = 0; if (window.raModArt) side(u); }, 700); }
  }

  /* меню профиля */
  function menu(e) {
    e.stopPropagation(); const old = document.querySelector('.rs-m'); if (old) { old.classList.add('out'); return setTimeout(() => old.remove(), 180); }
    const u = RA.session().user, m = document.createElement('div'); m.className = 'rs-m'; m.setAttribute('role', 'menu');
    const C = HREF.cab, I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const IC = {
      prof: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
      biz: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
      read: '<path d="M4 5h16v14H4z"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
      link: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.6 10.7l6.8-3.4M8.6 13.3l6.8 3.4"/>',
      bag: '<path d="M5 8h14l1 12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>',
      card: '<rect x="4" y="5" width="10" height="15" rx="2.5"/><path d="M10 5l1-1.6a1.5 1.5 0 0 1 2-.5l6.200 3.600a2 2 0 0 1 .7 2.700L14 18"/><circle cx="9" cy="12.500" r="2"/>',
      box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
      cab: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
      test: '<ellipse cx="12" cy="12" rx="9" ry="5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
      key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2"/>',
      club: '<path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z"/><path d="M4 20h16"/>',
      ask: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>',
      consult: '<circle cx="8.5" cy="12" r="5.5"/><circle cx="15.5" cy="12" r="5.5"/>',
      biz: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>',
      team: '<circle cx="12" cy="6" r="2.5"/><circle cx="5" cy="17" r="2.5"/><circle cx="19" cy="17" r="2.5"/><path d="M10.5 8l-4 7M13.5 8l4 7M7.5 17h9"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
      author: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
      code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14"/>',
      phone: '<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M12 7v6M9 10.500l3 3 3-3"/>',
      out: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>'
    };
    const light = document.documentElement.dataset.theme === 'light';
    m.innerHTML = `<div class="rs-ms"><a class="rs-mh" href="${C}?tab=profile">${ava(u, 52)}<div><b>${esc(u.name || u.login)}</b><small>@${esc(u.login)}</small></div><span class="rs-mgo">${I('<path d="M9 6l6 6-6 6"/>')}</span></a>
      <div class="rs-mq">${[['prof', 'Мой профиль', 'profile'], ['biz', 'Бизнес', 'biz'], ['read', 'Разборы', 'profile#log'], ['link', 'Связи', 'links']].map(x => `<a href="${C}?tab=${x[2]}" class="q">${I(IC[x[0]])}<span>${x[1]}</span></a>`).join('')}</div>
      <a class="rs-by" href="${BUYS}">${I(IC.bag)}<span><b>Мои покупки</b><small id="rsByN">Карты, картины, запасы, курсы</small></span></a>
      <div class="rs-ml">${[['cab', 'Кабинет', C], ['test', 'Тесты', HREF.tests], ['team', 'Игры Ра', MIRROR ? 'https://ra-dar.club/igra' : 'igra'], ['card', 'Возможности', KARTY], ['biz', 'Маркетплейс', MIRROR ? 'https://ra-dar.club/market' : 'market'], ['box', 'Пополнить запасы', ZAP], ['key', 'Ключ к человеку', MIRROR ? 'https://ra-dar.club/key' : 'key'], ['ask', 'Вопросы жизни', MIRROR ? 'https://ra-dar.club/ask' : 'ask'], ['biz', 'Бизнес-разбор', MIRROR ? 'https://ra-dar.club/biz' : 'biz'], ['team', 'Разбор команды', MIRROR ? 'https://ra-dar.club/team' : 'team'], ['code', 'Разработка для бизнеса', MIRROR ? 'https://ra-dar.club/razrabotka' : 'razrabotka'], ['consult', 'Консультация Ра', MIRROR ? 'https://ra-dar.club/consult' : 'consult'], ['author', 'Об Александре Ра', MIRROR ? 'https://ra-dar.club/author' : 'author'], ['club', 'Клуб RaDar Pro', MIRROR ? 'https://ra-dar.club/club' : 'club']].map(x => `<a href="${x[2]}">${I(IC[x[0]])}<span>${x[1]}</span></a>`).join('')}</div></div>
      <div class="rs-mf${document.documentElement.dataset.only ? ' nth' : ''}">${window.RAApp && !RAApp.on ? `<button id="rsApp">${I(IC.phone)}<span>Поставить на экран</span></button>` : ''}<button id="rsTh" class="th ${light ? 'l' : ''}"><i>${I(IC.moon)}${I(IC.sun)}</i><span>${light ? 'Светлая тема' : 'Тёмная тема'}</span><em></em></button><button id="rsOut">${I(IC.out)}<span>Выйти из аккаунта</span></button></div>`;
    document.body.append(m); RAShell.buys().then(n => { const e = m.querySelector('#rsByN'); if (e && n.todo) { e.textContent = 'Ждут твоего шага: ' + n.todo; e.classList.add('w'); } else if (e && n.live) e.textContent = 'В работе: ' + n.live; });
    m.querySelector('#rsTh').onclick = ev => { ev.stopPropagation(); const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('ra-theme', JSON.stringify(r.dataset.theme)); localStorage.setItem('radar-theme', JSON.stringify(r.dataset.theme)); } catch (x) {} const b = ev.currentTarget, L = r.dataset.theme === 'light'; b.classList.toggle('l', L); b.querySelector('span').textContent = L ? 'Светлая тема' : 'Тёмная тема'; };
    const ap = m.querySelector('#rsApp'); if (ap) ap.onclick = () => { m.remove(); RAApp.open(); };
    m.querySelector('#rsOut').onclick = async ev => { ev.currentTarget.disabled = true; const bye = RA.logout(); try { localStorage.removeItem('rc-cache'); localStorage.removeItem('rc-session'); } catch (x) {} await Promise.race([bye, new Promise(r => setTimeout(r, 1500))]); location.reload(); };
    const close = () => { m.classList.add('out'); setTimeout(() => m.remove(), 180); };
    setTimeout(() => document.addEventListener('click', function f(ev) { if (!m.contains(ev.target)) { close(); document.removeEventListener('click', f); } }), 0);
    m.addEventListener('keydown', ev => { if (ev.key === 'Escape') close(); });
  }

  /* уведомления: личные (лайки, подписки) + новое на платформе */
  let NOTES = { unread: 0, items: [] }, NEWS = [], CABN = { unread: 0, items: [] };
  async function countBell() {
    const b = document.getElementById('rsBell'); if (!b) return;
    try { NEWS = RA.myNews(JSON.parse(localStorage.getItem('ra-news') || '[]')); } catch (e) {}
    const draw = () => { const n = NEWS.filter(x => x.id > RA.newsSeen()).length + (NOTES.unread || 0) + (CABN.unread || 0); b.innerHTML = ico('bell', 19) + (n ? `<b>${n > 99 ? '99+' : n}</b>` : ''); };
    draw(); NEWS = RA.myNews(await RA.news()); if (RA.tok()) { try { NOTES = await RA.u('GET', '/api/me/notes'); } catch (e) {} try { CABN = await RA.u('GET', '/api/cab/notifs'); } catch (e) {} } draw();
  }
  const CTA = RAShell.noteCta = { hello: x => x.link === 'tests' ? 'Перейти к тестам' : 'Пройти Рентген', points: () => 'Подробнее о баллах' };
  function openBell() {
    const seen = RA.newsSeen(), d = (t) => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    const mine = RA.tok() ? `<div class="rs-k" style="margin-top:6px">Тебе</div>${NOTES.items.length ? NOTES.items.slice(0, 20).map(x => `<a class="rs-n${CTA[x.kind] ? ' big' : ''}" data-k="${esc(x.kind)}" href="${esc(x.link || '#')}">${x.read ? '' : '<i>NEW</i>'}<b>${esc(x.text)}</b>${x.body ? `<span>${esc(x.body)}</span>` : ''}${CTA[x.kind] ? `<u>${CTA[x.kind](x)}</u>` : ''}<small>${d(x.at)}</small></a>`).join('') : '<p>Здесь появятся лайки, подписки и ответы.</p>'}` : '';
    const cab = RA.tok() && CABN.items.length ? `<div class="rs-k" style="margin-top:14px">Сообщения и заявки</div>${CABN.items.slice(0, 10).map(x => `<a class="rs-n" href="${HREF.cab}">${x.read ? '' : '<i>NEW</i>'}<b>${esc(x.name || x.from || 'Сообщение')}</b><span>${esc(x.text || '')}</span><small>${d(x.at)}</small></a>`).join('')}` : '';
    const sh = sheet(`<button class="rs-x" aria-label="Закрыть">✕</button><h2>Уведомления</h2>${mine}${cab}<div class="rs-k" style="margin-top:14px">Новое на РаДаре</div>${NEWS.length ? NEWS.map(x => `<a class="rs-n" href="${esc(x.link || '#')}">${x.id > seen ? '<i>NEW</i>' : ''}<b>${esc(x.title)}</b><span>${esc(x.text || '')}</span><small>${d(x.at)}</small></a>`).join('') : '<p>Пока тихо. Здесь появятся новые тесты и функции.</p>'}`);
    sh.querySelectorAll('[data-k=points]').forEach(a => a.onclick = e => { e.preventDefault(); sh.remove(); RAShell.points(); });
    if (NEWS[0]) RA.markNews(NEWS[0].id); if (NOTES.unread) { RA.u('POST', '/api/me/notes/read').catch(() => {}); NOTES.unread = 0; NOTES.items.forEach(x => x.read = true); }
    countBell();
  }

  /* вход и регистрация — одно окно для всей платформы */
  RAShell.auth = function (mode = 'login', done, opt) {
    css(); opt = opt || {};
    const me0 = RA.me() || {}, mine = RA.mine().length;
    const d = document.createElement('div'); d.className = 'rs-au';
    const dg = Array.from({ length: 14 }, (_, i) => `<span class="dg" style="left:${(i * 37 + 7) % 96}%;top:${(i * 53 + 11) % 92}%;animation-delay:${-i * .7}s">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33, 0, 5][i]}</span>`).join('');
    const ring = (r, n, cls, c) => `<g class="orb ${cls}"><circle cx="500" cy="500" r="${r}" fill="none" stroke="${c}" stroke-opacity=".35" stroke-dasharray="2 9"/>${Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return `<circle cx="${500 + r * Math.cos(a)}" cy="${500 + r * Math.sin(a)}" r="${i % 3 ? 2.2 : 4}" fill="${c}" fill-opacity="${i % 3 ? .5 : .9}"/>`; }).join('')}</g>`;
    d.innerHTML = `<div class="bgv"><svg viewBox="0 0 1000 1000">${ring(210, 12, 'a', '#E8C27A')}${ring(320, 18, 'b', '#FF6A55')}${ring(440, 24, 'c', '#9be7ff')}<polygon points="500,330 650,500 500,670 350,500" fill="none" stroke="#E8C27A" stroke-opacity=".18"/></svg>${dg}</div><div class="rs-ac" role="dialog" aria-modal="true"></div>`;
    document.body.append(d); document.documentElement.style.overflow = 'hidden';
    const close = () => { d.remove(); document.documentElement.style.overflow = ''; };
    d.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    const p = d.querySelector('.rs-ac');
    const mark = `<svg class="mark" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="29" stroke="#E8C27A" stroke-opacity=".3"/><g class="sw"><path d="M32 3a29 29 0 0 1 29 29" stroke="#E8C27A" stroke-width="2.4" stroke-linecap="round"/></g><polygon points="32,15 47,32 32,49 17,32" stroke="#F4F1EB" stroke-width="1.6"/><circle cx="32" cy="32" r="4" fill="#FF6A55"/></svg>`;
    const fl = (id, label, type, ac, extra) => `<label class="rs-fl"><input id="${id}" type="${type || 'text'}" placeholder=" " autocomplete="${ac || 'off'}" ${extra || ''}><span>${label}</span>${type === 'password' ? `<button type="button" class="eye" aria-label="Показать пароль">${ico('eye', 18)}</button>` : ''}</label>`;
    const draw = () => {
      const reg = mode === 'reg';
      p.innerHTML = `<button class="x" aria-label="Закрыть">✕</button>${mark}
       <h2>${opt.title || (reg ? 'Создай профиль' : 'С возвращением')}</h2>
       <p class="sub">${opt.sub || (reg ? (mine ? `Твои пройденные тесты (${mine}) и разборы сразу лягут в профиль.` : 'Один профиль для всех разборов, тестов и связей. Всё сохранится.') : 'Войди — и продолжим с того места, где остановились.')}</p>
       <div class="seg ${reg ? 'r' : ''}"><i></i><button type="button" class="${reg ? '' : 'on'}" data-m="login">Вход</button><button type="button" class="${reg ? 'on' : ''}" data-m="reg">Регистрация</button></div>
       <form id="rsF" novalidate>${reg ? fl('rsN', 'Как тебя зовут', 'text', 'name', `value="${esc(me0.name || '')}" required`) : ''}
        ${fl('rsL', reg ? 'Логин — латиница, цифры, _ .' : 'Логин или почта', 'text', 'username', 'autocapitalize="off" autocorrect="off" spellcheck="false" required')}
        ${fl('rsP', reg ? 'Пароль — от 6 символов' : 'Пароль', 'password', reg ? 'new-password' : 'current-password', 'required minlength="6"')}
        ${reg ? `<details class="more"><summary>＋ Почта и восстановление пароля</summary>${fl('rsE', 'Почта (необязательно)', 'email', 'email')}${fl('rsW', 'Контрольное слово для восстановления')}</details><label class="rs-ck"><input type="checkbox" id="rsFo" checked> Подписаться на Александра Ра</label>` : ''}
        <div class="rs-er" id="rsEr"></div><button class="rs-go" id="rsGo">${reg ? 'Создать профиль' : 'Войти'}</button>${reg ? `<p class="lgl">Создавая профиль, ты принимаешь <a href="${MIRROR ? 'https://ra-dar.club/' : '/'}oferta" target="_blank">оферту</a> и <a href="${MIRROR ? 'https://ra-dar.club/' : '/'}privacy" target="_blank">политику конфиденциальности</a></p>` : ''}${reg ? '' : '<button type="button" class="rs-lnk" id="rsFg">Забыли пароль?</button>'}</form>
       ${reg ? '<div class="gain"><div><b>3</b>уровня разбора</div><div><b>13</b>тестов</div><div><b>∞</b>история в профиле</div></div>' : ''}`;
      p.querySelector('.x').onclick = close;
      p.querySelectorAll('.eye').forEach(b => b.onclick = () => { const i = b.parentNode.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; });
      const fg = p.querySelector('#rsFg'); if (fg) fg.onclick = () => { close(); RAShell.recover(p.querySelector('#rsL').value.trim()); };
      p.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { if (mode === b.dataset.m) return; const L = p.querySelector('#rsL').value; mode = b.dataset.m; draw(); p.querySelector('#rsL').value = L; });
      p.querySelector('#rsF').onsubmit = async e => {
        e.preventDefault(); const go = p.querySelector('#rsGo'), er = p.querySelector('#rsEr'); er.textContent = '';
        const L = p.querySelector('#rsL').value.trim(), P = p.querySelector('#rsP').value, N = reg && p.querySelector('#rsN').value.trim();
        if (reg && !N) { er.textContent = 'Напиши, как тебя зовут'; return; } if (!L) { er.textContent = 'Нужен логин'; return; } if (P.length < 6) { er.textContent = 'Пароль — минимум 6 символов'; return; }
        go.disabled = true; go.classList.add('ld');
        try {
          const data = { login: L, password: P };
          if (reg) Object.assign(data, { name: N, email: p.querySelector('#rsE').value.trim(), contact: me0.contact || '', followRa: p.querySelector('#rsFo').checked });
          const u = await RA.auth(reg ? 'register' : 'login', data);
          const w = reg && p.querySelector('#rsW').value.trim(); if (w) await RA.u('PUT', '/api/me/secret', { password: data.password, word: w }).catch(() => {});
          try { localStorage.setItem('rc-token', RA.tok()); } catch (x) {}
          if (window.RALOG) await RALOG.sync();
          try { dispatchEvent(new CustomEvent('ra-auth', { detail: Object.assign({}, u, { mode: reg ? 'register' : 'login' }) })); } catch (x) {}
          p.innerHTML = `<div class="ok"><svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="44" stroke="#E8C27A" stroke-width="4"/><path d="M31 51l13 13 26-28" stroke="#F4F1EB" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg><h2 style="margin-top:14px">${reg ? 'Профиль создан' : 'Ты вошёл'}</h2><p class="sub">Единый аккаунт РаДар: разборы, тесты и связи теперь в одном профиле.</p></div>`;
          setTimeout(() => { close(); if (done) { done(u); RAShell(ACTIVE, OPTS); } else location.reload(); }, 1100);
        } catch (x) { er.textContent = x.status ? x.message : 'Сервер недоступен, попробуй чуть позже'; go.disabled = false; go.classList.remove('ld'); }
      };
      setTimeout(() => { const f = p.querySelector('input'); if (f && matchMedia('(min-width:720px)').matches) f.focus(); }, 80);
    };
    draw();
  };
  /* восстановление доступа: сам по контрольному слову или заявкой Александру */
  RAShell.recover = function (login0 = '') {
    const d = sheet(''), p = d.querySelector('.rs-p'); let mode = 'word';
    const draw = () => {
      p.innerHTML = `<button class="rs-x" aria-label="Закрыть">✕</button><div class="rs-k">Восстановление доступа</div><h2>Забыли пароль?</h2>
       <p>Пароли хранятся только в зашифрованном виде — их нельзя «прислать». Задай новый по контрольному слову или попроси Александра выдать временный.</p>
       <div class="rs-seg"><button type="button" class="${mode === 'word' ? 'on' : ''}" data-m="word">Контрольное слово</button><button type="button" class="${mode === 'ask' ? 'on' : ''}" data-m="ask">Через Александра</button></div>
       <form id="rsR"><label class="rs-f"><span>Логин или почта</span><input id="rL" value="${esc(login0)}" autocapitalize="off" autocomplete="username" required></label>
       ${mode === 'word' ? `<label class="rs-f"><span>Контрольное слово</span><input id="rW" autocomplete="off" required></label><label class="rs-f"><span>Новый пароль</span><input id="rP" type="password" autocomplete="new-password" minlength="6" required></label>`
        : `<label class="rs-f"><span>Куда прислать новый пароль: Telegram, WhatsApp или почта</span><input id="rC" placeholder="@username, +995… или почта" required></label>`}
       <div class="rs-er" id="rEr"></div><button class="rs-go" id="rGo">${mode === 'word' ? 'Задать новый пароль' : 'Отправить заявку'}</button></form>`;
      p.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { login0 = p.querySelector('#rL').value; mode = b.dataset.m; draw(); });
      p.querySelector('#rsR').onsubmit = async e => { e.preventDefault(); const er = p.querySelector('#rEr'), go = p.querySelector('#rGo'); er.textContent = ''; go.disabled = true; const login = p.querySelector('#rL').value.trim();
        try {
          if (mode === 'word') { const pw = p.querySelector('#rP').value; await RA.call('POST', '/api/auth/recover', { login, word: p.querySelector('#rW').value, password: pw }); await RA.auth('login', { login, password: pw }); d.remove(); raToast('Пароль изменён, ты вошёл'); setTimeout(() => location.reload(), 700); }
          else { await RA.call('POST', '/api/auth/recover-request', { login, contact: p.querySelector('#rC').value.trim() }); p.innerHTML = `<button class="rs-x" aria-label="Закрыть">✕</button><h2>Заявка отправлена</h2><p>Александр выдаст временный пароль и пришлёт его туда, куда ты указал. После входа смени пароль и задай контрольное слово в настройках профиля.</p><button class="rs-go rs-x" style="float:none">Понятно</button>`; }
        } catch (x) { er.textContent = x.status ? x.message : 'Сервер недоступен, попробуй позже'; go.disabled = false; } };
    };
    draw();
  };
  /* окно «Что это за баллы»: грузится по первому нажатию, вместе с каталогом, откуда берёт настоящие числа начислений */
  const load = (f, ok) => ok() ? Promise.resolve() : new Promise((y, n) => { const s = document.createElement('script'), v = HERE.split('?')[1]; s.src = new URL(f + (v ? '?' + v : ''), HERE || location.href).href; s.onload = y; s.onerror = () => { s.remove(); n(new Error(f)); }; document.head.append(s); });
  RAShell.points = async k => { try { await Promise.all([load('ra-bally.js', () => window.RABALLY), load('server/ra-vozm-cards.js', () => window.RAVOZM)]); RABALLY({ sheet, k, WC, wi, KARTY, HREF, w: RAWAL.w }); } catch (e) { raToast('Не загрузилось. Попробуй ещё раз'); } };
  /* сколько покупок ждут шага человека (todo) и сколько в работе (live) */
  RAShell.buys = async () => { try { return await RA.u('GET', '/api/buys/n'); } catch (e) { return { todo: 0, live: 0 }; } };
  RAShell.need = fn => { if (RA.tok()) return fn(); RAShell.auth('reg', () => { fn(); RAShell(ACTIVE, OPTS); }); };

  window.RAShell = RAShell;
  window.raToast = m => { let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.style.cssText = 'position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#F4F1EB;color:#0E0D11;padding:11px 18px;border-radius:14px;font:700 14px Manrope,system-ui;z-index:130;transition:opacity .3s;opacity:0;max-width:92vw;pointer-events:none'; document.body.append(t); } t.textContent = m; t.style.opacity = 1; clearTimeout(t._t); t._t = setTimeout(() => t.style.opacity = 0, 2600); };
  window.raEsc = esc;
  /* карточка теста для сетки */
  window.raTestCard = (p, pub) => {
    const n = (pub && pub.packCounts && pub.packCounts[p.id]) || 0, live = pub && pub.state && pub.state.live && pub.state.live.on && pub.state.live.pack === p.id, tags = [];
    if (live) tags.push(['В эфире', '#FF4B3E']); if (p.st && RA.PST[p.st] && p.st !== 'new') tags.push(RA.PST[p.st]); if (RA.isNew(p)) tags.push(['NEW', '#FF6A55']);
    const qn = (p.id === 'rentgen' && !(p.q || []).length) ? 10 : Math.min(10, (p.q || []).length);
    return `<a class="tc" href="test?p=${esc(p.id)}" style="--pc:${esc(p.c || '#E8C27A')}"><div class="tags">${tags.map(t => `<span class="pst" style="--pc:${t[1]}">${t[0]}</span>`).join('')}</div><span class="em">${esc(p.em || '✦')}</span><h3>${esc(p.n)}</h3><p>${esc(p.d || '')}</p>
     <div class="ft">${p.au !== false ? '<span class="by"><span class="ava au" style="width:22px;height:22px"><span style="font-size:8px">Ра</span></span>Создал <b>Александр Ра</b><span class="ck">✓</span></span>' : ''}<span class="sp"></span><span class="mu num" style="font-size:12px">${qn} вопр.${n ? ' · ' + n + ' прошли' : ''}</span></div></a>`;
  };
  /* строка человека — одна и та же во всех списках */
  window.raUserRow = (u, o = {}) => `<div class="rs-u" data-login="${esc(u.login)}"><a href="u?l=${esc(u.login)}" class="rs-ul">${ava(u, 50)}<span class="rs-ut"><b>${esc(u.name || u.login)}${o.me && o.me === u.login ? ' <em>· это ты</em>' : ''}</b><small>@${esc(u.login)}${u.city ? ' · ' + esc(u.city) : ''}${u.arch ? ' · ' + esc(u.arch) : ''}</small>${u.status && RA.STATUS[u.status] ? `<span style="margin-top:4px">${RA.badge(u.status)}</span>` : ''}</span></a>${o.me && o.me !== u.login ? `<button class="rs-fb${u.iFollow ? ' on' : ''}" data-f="${esc(u.login)}">${u.iFollow ? 'Вы подписаны' : 'Подписаться'}</button>` : ''}</div>`;
  /* кнопки подписки внутри контейнера */
  window.raBindFollow = root => root.querySelectorAll('[data-f]').forEach(b => b.onclick = e => { e.preventDefault(); RAShell.need(async () => { const on = b.classList.contains('on'); try { await RA.u('POST', '/api/me/follow2', { login: b.dataset.f, off: on }); b.classList.toggle('on', !on); b.textContent = on ? 'Подписаться' : 'Вы подписаны'; } catch (x) { raToast(x.message || 'Не получилось'); } }); });
  const css2 = document.createElement('style'); css2.textContent = `.rs-u{display:flex;gap:12px;align-items:center;padding:12px;border-radius:20px;border:1px solid var(--ln,rgba(128,128,128,.18));background:var(--cd,rgba(128,128,128,.04))}.rs-ul{display:flex;gap:12px;align-items:center;flex:1;min-width:0;color:inherit;text-decoration:none}.rs-ut{display:flex;flex-direction:column;min-width:0}.rs-ut b{font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rs-ut em{font-style:normal;opacity:.55;font-weight:600}.rs-ut small{opacity:.6;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rs-fb{flex:none;min-height:36px;padding:0 14px;border-radius:999px;border:0;background:var(--fg,#F4F1EB);color:var(--bg,#0E0D11);font:800 13px Manrope,system-ui;cursor:pointer}.rs-fb.on{background:none;color:inherit;border:1px solid rgba(128,128,128,.35)}`; document.head.append(css2);
})();
