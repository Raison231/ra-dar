/* РаДар · установка ярлыком на главный экран. Подключается в <head> каждой страницы.
   RAApp.open() — окно с шагами под телефон человека. RAApp.on — уже открыто как приложение.
   ?install=1 в адресе сразу открывает это окно. data-app="pult" — кабинет Александра, у него свой ярлык (app/pult.webmanifest). */
(function () {
  if (window.RAApp) return;
  const me = document.currentScript, PULT = !!me && me.dataset.app === 'pult', ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), droid = /Android/.test(ua);
  const inapp = /Barcelona|Instagram|Threads|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|VKAndroidApp|VKClient|Line\//i.test(ua) || (ios && !/Safari\//.test(ua)) || (droid && /; wv\)/.test(ua));
  const on = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  /* одна тема на все страницы (ra-theme = radar-theme) и строка состояния телефона в цвет шапки.
     data-only="dark" на <html>: страница всегда тёмная (игра), выбор человека при этом не меняется */
  const root = document.documentElement, TH = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : ''; } catch (e) { return ''; } };
  if (!PULT) root.dataset.theme = root.dataset.only || TH('ra-theme') || TH('radar-theme') || 'dark';
  const hex = c => { const m = String(c).match(/[\d.]+/g); return m && m.length >= 3 && !(m.length > 3 && +m[3] === 0) ? '#' + m.slice(0, 3).map(x => Math.round(+x).toString(16).padStart(2, '0')).join('') : ''; };
  function bar() {
    const light = root.dataset.theme === 'light', nav = document.getElementById('nav'), b = document.body; let c = light ? '#F5F2EC' : '#0E0D11';
    if (document.querySelector('.rs-au')) c = '#0E0D11'; else if (b && !(nav && nav.offsetHeight)) c = hex(getComputedStyle(b).backgroundColor) || c;
    let m = document.querySelector('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); }
    if (m.content !== c) m.content = c;
  }
  new MutationObserver(() => { if (!PULT && !root.dataset.only) { const t = JSON.stringify(root.dataset.theme || 'dark'); try { localStorage.setItem('ra-theme', t); localStorage.setItem('radar-theme', t); } catch (e) {} } bar(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('DOMContentLoaded', () => { bar(); new MutationObserver(bar).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class'] }); });
  addEventListener('load', bar);
  { const s = document.createElement('style'); s.textContent = 'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}body{overflow-x:clip}@media(max-width:360px){h1,h2,h3{overflow-wrap:break-word;-webkit-hyphens:auto;hyphens:auto}}@media(orientation:landscape){body{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}}'; document.head.append(s); }

  const NAME = PULT ? 'Кабинет Ра' : 'РаДар', LINK = 'https://ra-dar.club/' + (PULT ? 'ra-pult-x7q2m' : '') + '?install=1';
  let ask = null, box = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if (box) draw(); });
  addEventListener('appinstalled', () => { ask = null; if (box) done(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

  const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SHARE = I('<path d="M12 15V3M8 6.500L12 3l4 3.500"/><path d="M7 10H5v11h14V10h-2"/>'), PLUS = I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>'), OK = I('<path d="M5 12.500l4.500 4.500L19 7"/>'),
    DOTS = I('<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>'), DOTSV = I('<circle cx="12" cy="5" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="12" cy="19" r="1.300"/>'), LINKI = I('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>');
  const CSS = `.rap{position:fixed;inset:0;z-index:190;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.62);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);font:500 15px/1.45 Manrope,system-ui,sans-serif;color:#F4F1EB}
.rap *{box-sizing:border-box}.rap-p{position:relative;outline:0;width:min(460px,100%);max-height:92vh;max-height:92dvh;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:#141217;border:1px solid rgba(244,241,235,.1);border-bottom:0;border-radius:28px 28px 0 0;padding:24px 20px calc(22px + env(safe-area-inset-bottom));animation:rapU .3s cubic-bezier(.2,.8,.2,1)}
@media(min-width:720px){.rap{align-items:center}.rap-p{border-radius:28px;border-bottom:1px solid rgba(244,241,235,.1)}}@keyframes rapU{from{transform:translateY(36px);opacity:0}}
.rap-h{display:flex;align-items:center;gap:14px;padding-right:44px;margin-bottom:16px}.rap-h img{width:60px;height:60px;border-radius:15px;flex:none}.rap-h h2{font:800 23px/1.12 Manrope,system-ui,sans-serif;letter-spacing:-.03em;margin:0}
.rap-x{position:absolute;right:16px;top:16px;width:40px;height:40px;border-radius:50%;border:1px solid rgba(244,241,235,.15);background:none;color:inherit;font-size:15px;cursor:pointer}
.rap p{margin:0 0 14px;color:rgba(244,241,235,.7)}.rap ol{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}.rap li{display:flex;gap:12px;align-items:center;padding:12px;border-radius:16px;background:rgba(244,241,235,.05);border:1px solid rgba(244,241,235,.07)}
.rap li i{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:rgba(244,241,235,.08)}.rap li svg{width:22px;height:22px}.rap li b{font-weight:800}
.rap-b{display:block;width:100%;min-height:54px;margin-top:4px;border:0;border-radius:99px;background:#F4F1EB;color:#0E0D11;font:800 16px Manrope,system-ui,sans-serif;cursor:pointer}.rap-b.g{background:none;color:inherit;border:1px solid rgba(244,241,235,.2)}
.rap .rap-s{margin:14px 0 0;font-size:13.5px;color:rgba(244,241,235,.6)}.rap input{width:100%;height:48px;margin-top:10px;padding:0 14px;border-radius:14px;border:1px solid rgba(244,241,235,.2);background:none;color:inherit;font:600 16px system-ui}
.rap-c{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:14px;border-radius:22px;border:1px solid rgba(128,128,128,.28);background:rgba(128,128,128,.09);color:inherit;font:500 14px/1.4 Manrope,system-ui,sans-serif;cursor:pointer}.rap-c img{width:52px;height:52px;border-radius:13px;flex:none}.rap-c b{display:block;font-size:16px;font-weight:800}.rap-c span span{opacity:.68}
@media(prefers-reduced-motion:reduce){.rap-p{animation:none}}`;
  const css = () => { if (document.getElementById('rap-css')) return; const s = document.createElement('style'); s.id = 'rap-css'; s.textContent = CSS; document.head.append(s); };
  const ICON = '/app/' + (PULT ? 'pult' : 'radar') + '-192.png';
  const steps = L => `<ol>${L.map(x => `<li><i>${x[0]}</i><span>${x[1]}</span></li>`).join('')}</ol>`;
  const COPY = g => `<button class="rap-b${g ? ' g' : ''}" data-copy>Скопировать ссылку</button>`;
  const ONCE = '<p class="rap-s">Когда откроешь ярлык в первый раз, войди со своим логином и паролем. Дальше вход сохранится.</p>';

  function body() {
    if (on) return `<p>Ты уже в приложении: ${NAME} открыт с ярлыка.</p>`;
    if (ask) return `<p>Ярлык появится на устройстве и будет открывать ${NAME} сразу, без вкладок и адресной строки.</p><button class="rap-b" data-go>Установить</button>`;
    if (inapp) return `<p>Сейчас сайт открыт внутри другого приложения, отсюда ярлык не ставится. Открой его в ${ios ? 'Safari' : 'Chrome'}:</p>` + steps([[LINKI, 'Скопируй ссылку кнопкой ниже'], [I('<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>'), `Открой <b>${ios ? 'Safari' : 'Chrome'}</b> и вставь её в адресную строку`], [PLUS, 'Там появятся шаги, как поставить ярлык']]) + COPY();
    if (ios) return steps([[SHARE, 'Нажми <b>«Поделиться»</b>. Если значка не видно, сначала нажми <b>•••</b> рядом с адресом'], [PLUS, 'Прокрути список и выбери <b>«На экран „Домой“»</b>. Если есть переключатель «Открывать как веб-приложение», оставь его включённым'], [OK, 'Нажми <b>«Добавить»</b> справа вверху']]) + ONCE + '<p class="rap-s">Нет такого пункта? Скопируй ссылку и открой её в Safari.</p><div style="height:10px"></div>' + COPY(1);
    if (droid) return steps([[DOTSV, 'Открой меню браузера: <b>три точки</b> справа вверху'], [PLUS, 'Выбери <b>«Добавить на главный экран»</b> или <b>«Установить приложение»</b>'], [OK, 'Подтверди установку']]) + '<p class="rap-s">Нет такого пункта? Скопируй ссылку и открой её в Chrome.</p><div style="height:10px"></div>' + COPY(1);
    return steps([[I('<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18.500h2"/>'), '<b>На телефон:</b> открой эту ссылку на нём, шаги появятся сами'], [DOTS, '<b>Chrome или Edge на компьютере:</b> значок установки в конце адресной строки'], [SHARE, '<b>Safari на Mac:</b> меню «Файл», затем «Добавить в Dock»']]) + COPY(1);
  }
  function draw() {
    box.innerHTML = `<div class="rap-p" role="dialog" aria-modal="true" aria-label="Ярлык на экран"><button class="rap-x" aria-label="Закрыть">✕</button><div class="rap-h"><img src="${ICON}" alt=""><h2>${NAME} на главном экране</h2></div>${body()}</div>`;
    const go = box.querySelector('[data-go]'), cp = box.querySelector('[data-copy]');
    if (go) go.onclick = async () => { const a = ask; ask = null; try { await a.prompt(); const r = await a.userChoice; if (r && r.outcome === 'accepted') return done(); } catch (e) {} if (box) draw(); };
    if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(LINK); cp.textContent = 'Ссылка скопирована'; } catch (e) { if (!box.querySelector('input')) { const f = document.createElement('input'); f.readOnly = true; f.value = LINK; f.setAttribute('aria-label', 'Ссылка'); cp.after(f); f.focus(); f.select(); } } };
    box.firstChild.tabIndex = -1; box.firstChild.focus({ preventScroll: true });
  }
  function done() { if (!box) return; box.querySelector('.rap-p').innerHTML = `<button class="rap-x" aria-label="Закрыть">✕</button><div class="rap-h"><img src="${ICON}" alt=""><h2>Готово</h2></div><p style="margin:0">Ярлык «${NAME}» появится на экране через несколько секунд.</p>`; }
  const esc = e => { if (e.key === 'Escape') close(); };
  function close() { if (box) box.remove(); box = null; removeEventListener('keydown', esc); }
  function open() { css(); close(); box = document.createElement('div'); box.className = 'rap'; box.onclick = e => { if (e.target === box || e.target.closest('.rap-x')) close(); }; document.body.append(box); addEventListener('keydown', esc); draw(); }
  window.RAApp = { open, close, on, inapp, ios };

  addEventListener('DOMContentLoaded', () => {
    /* блок на главной: здесь его видят и те, кто ещё не вошёл */
    const f = !PULT && !on && (ios || droid) && /^\/(index\.html)?$/.test(location.pathname) && document.querySelector('body>footer');
    if (f) { css(); const w = document.createElement('div'); w.className = 'w'; w.style.marginTop = '40px'; w.innerHTML = `<button class="rap-c"><img src="${ICON}" alt="" loading="lazy"><span><b>РаДар на экране телефона</b><span>Поставь ярлык и открывай как приложение</span></span></button>`; w.firstChild.onclick = open; f.before(w); }
    const q = new URLSearchParams(location.search);
    if (q.has('install')) { q.delete('install'); const s = q.toString(); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash); if (!on) open(); }
  });
})();
