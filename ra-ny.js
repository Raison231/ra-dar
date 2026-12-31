/* РаДар · новогодняя тема: снег, который подсвечивает луч радара, шапочка на логотипе, снег на карточках тестов
   и модулей, гирлянда в полосе прогресса. Живёт с 31 декабря по 5 января по Тбилиси и выключается сама.
   Подключается из ra-track.js. Проверка вне срока: ?ny=1 включает, ?ny=0 выключает (до закрытия вкладки).
   Чтобы убрать совсем: удалить этот файл и блок «новогодняя тема» в начале ra-track.js. */
(function () {
  if (window.RANY) return;
  var END = Date.UTC(2027, 0, 5, 20), root = document.documentElement, forced = false;
  try { forced = sessionStorage.getItem('ra-ny') === '1'; } catch (e) {}
  var uri = function (s) { return 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")'; };
  var svg = function (w, h, b) { return uri('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + b + '</svg>'); };

  /* шапочка: коралл и слоновая кость РаДара */
  var HAT = svg(44, 36, '<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF8A70"/><stop offset="1" stop-color="#D93A2E"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#D9D4E2"/></linearGradient></defs>'
    + '<path d="M6 27C8 13 17 4 27 5c7 .7 11 6 12 13-3-3-6-4.500-9-4 3 4 4 8 4 13z" fill="url(#a)"/><path d="M30 14c-3 .4-5 1.600-6.500 3.500" stroke="#A8261D" stroke-opacity=".55" stroke-width="1.400" fill="none" stroke-linecap="round"/>'
    + '<path d="M3 28.500c0-3 2-4.500 4.500-4 2-1.800 5-1.800 7-.4 2-1.500 5-1.500 7 0 2-1.400 5-1.300 6.800.3 3-1 8.200-.6 8.200 3.600 0 3.800-3 5-5.500 4.400-2 1.500-5 1.500-7 .2-2 1.300-5 1.300-7 0-2 1.200-5 1-6.500-.4-3.500 1-7.500-.2-7.500-3.700z" fill="url(#b)"/><circle cx="39" cy="20" r="4.600" fill="url(#b)"/>');
  /* сугроб лежит НА кромке (для блоков, которые не обрезают край) */
  var DRIFT = function (c1, c2) { return svg(150, 16, '<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><path d="M0 11C10 10.500 14 6 24 5.200c8-.7 12 1.300 19 .3C52 4 57 .8 67 1c10 .2 14 4.600 23 5.300 7 .5 11-1.600 18-.9 10 1 16 5 42 5.600-20 .8-28 1-33 1.200-3 .2-4 2.600-7 2.600s-4-2.200-8-2.200c-10 0-12 .4-20 .4-4 0-5 3-8.500 3S69 12.800 64 12.700c-9-.2-16 .1-22 0-4 0-5 2-8 2s-4-2.100-8-2.200C16 12.200 8 11.600 0 11z" fill="url(#a)"/>'); };
  /* снег свисает ВНУТРЬ верхней кромки (для карточек с overflow:hidden) */
  var EAVE = function (c1, c2) { return svg(170, 15, '<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><path d="M0 0h170c-16 .6-24 2-32 3.400-5 .9-6 3.600-10 3.600s-5-2.400-10-2.200c-8 .3-10 3.700-17 4.200-5 .4-6 4.500-10.500 4.500S85 9.200 79 8.800c-8-.5-11-3-18-2.600-5 .3-6 4.300-10 4.300s-5-4-10-4.500C31 5 24 1.500 0 0z" fill="url(#a)"/>'); };
  /* тонкий ледяной узор: шесть лучей, как у матрицы РаДара */
  var arm = '<path d="M60 60V8M60 24l-9-8M60 24l9-8M60 38l-12-10M60 38l12-10"/>', FLAKE = function (c, o) { var s = ''; for (var i = 0; i < 6; i++) s += '<g transform="rotate(' + i * 60 + ' 60 60)">' + arm + '</g>'; return svg(120, 120, '<g fill="none" stroke="' + c + '" stroke-opacity="' + (o || 1) + '" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round">' + s + '<circle cx="60" cy="60" r="7"/><circle cx="60" cy="60" r="34" stroke-dasharray="1 6"/></g>'); };

  var G = ['#FFB21A', '#7FE0DA', '#CDBBFF', '#FF6A55'];
  var garland = function (sel, prop) { return G.map(function (c, i) { return 'html.ny ' + sel.replace('$', ':nth-child(4n+' + (i + 1) + ')') + '{' + prop + ':' + c + ';animation:nyTw 3.2s ease-in-out ' + (-i * .8) + 's infinite}'; }).join(''); };
  var CSS = ':root{--nyD:' + DRIFT('#FFFFFF', '#CFCBDD') + ';--nyE:' + EAVE('#FFFFFF', '#CFCBDD') + ';--nyF:' + FLAKE('#F4F1EB') + ';--nyG:' + FLAKE('#F4F1EB', .1) + '}'
    + ':root[data-theme=light]{--nyD:' + DRIFT('#FFFFFF', '#A9B4D0') + ';--nyE:' + EAVE('#E9EEFA', '#A9B4D0') + ';--nyF:' + FLAKE('#6E7FA8') + ';--nyG:' + FLAKE('#6E7FA8', .16) + '}'
    + '#nySnow{position:fixed;left:0;top:0;z-index:38;pointer-events:none;transition:opacity 1s}'
    /* логотип */
    + 'html.ny .rs-lg{position:relative}html.ny .rs-lg::after{content:"";position:absolute;left:-1px;top:50%;width:25px;height:20.500px;margin-top:-26px;background:' + HAT + ' center/contain no-repeat;transform:rotate(-13deg);transform-origin:40% 90%;pointer-events:none;animation:nyHat 7s ease-in-out infinite}'
    + '@keyframes nyHat{0%,86%,100%{transform:rotate(-13deg)}90%{transform:rotate(-19deg)}95%{transform:rotate(-10deg)}}@keyframes nyTw{0%,100%{opacity:1}50%{opacity:.55}}'
    /* тесты */
    + 'html.ny .tc::before{background:var(--nyE) 22px 0/150px 13px no-repeat,var(--nyG) calc(100% + 34px) calc(100% + 34px)/120px no-repeat,radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,var(--pc) 26%,transparent),transparent 60%)}'
    + 'html.ny .qcard::before{content:"";position:absolute;left:26px;top:0;width:170px;height:15px;background:var(--nyE) 0 0/100% 100% no-repeat;pointer-events:none}'
    + 'html.ny .qcard::after{content:"";position:absolute;right:-46px;bottom:-46px;width:150px;height:150px;background:var(--nyF) center/contain no-repeat;opacity:.09;pointer-events:none}'
    + garland('.prog i.d$', 'background')
    /* разбор по дате рождения */
    + 'html.ny #film .bk{position:relative}html.ny #film .bk::before{content:"";position:absolute;left:28px;top:-11px;width:150px;height:16px;background:var(--nyD) 0 0/100% 100% no-repeat;pointer-events:none}'
    + 'html.ny #film .dt span:not(.p){position:relative}html.ny #film .dt span:not(.p)::before{content:"";position:absolute;left:4%;right:4%;top:-.1em;height:.17em;background:var(--nyD) center/100% 100% no-repeat}'
    + 'html.ny #film .chc::before{content:"";position:absolute;left:50%;top:50%;width:min(560px,130vw);aspect-ratio:1;translate:-50% -50%;background:var(--nyF) center/contain no-repeat;opacity:.05;pointer-events:none;z-index:-1;animation:nyRot 120s linear infinite}@keyframes nyRot{to{transform:rotate(360deg)}}'
    + garland('#fctl .segs i.done$ b', 'background')
    + '@media(prefers-reduced-motion:reduce){html.ny .rs-lg::after,html.ny #film .chc::before,html.ny .prog i.d,html.ny #fctl .segs i b{animation:none!important}}';

  var st = document.createElement('style'); st.id = 'ny-css'; st.textContent = CSS; document.head.append(st); root.classList.add('ny');

  /* ---------- снег ---------- */
  var cv, raf = 0, tm = 0, off = [];
  var on = function (t, e, f) { t.addEventListener(e, f, { passive: true }); off.push(function () { t.removeEventListener(e, f); }); };
  function stop() { cancelAnimationFrame(raf); clearInterval(tm); off.forEach(function (f) { f(); }); off = []; if (cv) cv.remove(); cv = null; st.remove(); root.classList.remove('ny'); }
  window.RANY = { stop: stop };

  function snow() {
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* в игре своя тяжёлая 3D-сцена, на считывании нужна вся мощность камере */
    if (still || /\/(igra|scan)(\/|\.html|$)/.test(location.pathname)) return;
    cv = document.createElement('canvas'); cv.id = 'nySnow'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
    var x = cv.getContext('2d'); if (!x) return;
    var W = 0, H = 0, D = 1, L = [], last = 0, T = 0, hold = false;
    var light = function () { return root.dataset.theme === 'light'; };
    var sprite = function (c, big) { var s = document.createElement('canvas'), q = s.getContext('2d'), n = 48; s.width = s.height = n;
      if (big) { q.translate(24, 24); q.strokeStyle = c; q.lineWidth = 2.4; q.lineCap = 'round'; for (var i = 0; i < 6; i++) { q.rotate(Math.PI / 3); q.beginPath(); q.moveTo(0, 0); q.lineTo(0, -20); q.moveTo(0, -12); q.lineTo(-5, -17); q.moveTo(0, -12); q.lineTo(5, -17); q.stroke(); } }
      else { var g = q.createRadialGradient(24, 24, 0, 24, 24, 24); g.addColorStop(0, c); g.addColorStop(.35, c); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, n, n); } return s; };
    var S, SL = null, sprites = function () { var l = light(); if (SL === l) return; SL = l; S = [sprite(l ? '#8D9CC4' : '#FFFFFF'), sprite(l ? '#8D9CC4' : '#FFFFFF', 1), sprite('#FFB21A'), sprite('#FFB21A', 1)]; };
    var mk = function (any) { var z = Math.random(), big = Math.random() < .13; return { x: Math.random() * W, y: any ? Math.random() * H : -14, z: z, r: big ? 4.5 + z * 3.5 : 1.3 + z * 2.1, b: big ? 1 : 0, v: 13 + z * 27, a: (big ? .3 : .28) + z * .34, p: Math.random() * 6.3, w: .3 + Math.random() * .6, s: (Math.random() - .5) * .7 }; };
    var size = function () { var w = root.clientWidth || innerWidth, h = innerHeight; if (w === W && h <= H && H - h < 140) return; /* панель Safari прячется: холст не пересоздаём */
      var k = W ? w / W : 1; W = w; H = h; D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      L.forEach(function (f) { f.x *= k; }); var n = Math.round(Math.max(26, Math.min(80, W * H / 11500))); while (L.length < n) L.push(mk(true)); L.length = n; };
    var frame = function (t) { raf = requestAnimationFrame(frame); if (t - last < 30) return; var dt = Math.min(.06, (t - last) / 1000); last = t; T += dt;
      sprites(); x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H);
      /* луч: раз в 9 секунд проходит от логотипа по экрану, снежинки в нём вспыхивают янтарём */
      var beam = (T % 9) / 3.2 * 1.9 - .15, wind = Math.sin(T * .13) * 9;
      for (var i = 0; i < L.length; i++) { var f = L[i]; f.y += f.v * dt; f.x += (Math.sin(T * f.w + f.p) * 9 + wind * f.z) * dt; if (f.y > H + 12) { L[i] = mk(false); continue; } if (f.x < -12) f.x = W + 10; else if (f.x > W + 12) f.x = -10;
        var d = beam - Math.atan2(f.y - 30, Math.max(1, f.x - 28)), g = d > 0 && d < .5 ? 1 - d / .5 : 0, R = f.r * (1 + g * .35);
        for (var k = 0; k < 2; k++) { var al = k ? g * .9 : f.a * (1 - g * .7); if (al < .02) continue; x.globalAlpha = al; var im = S[f.b + k * 2]; if (f.b) { x.save(); x.translate(f.x, f.y); x.rotate(f.p + T * f.s); x.drawImage(im, -R, -R, R * 2, R * 2); x.restore(); } else x.drawImage(im, f.x - R, f.y - R, R * 2, R * 2); } } };
    var run = function () { cancelAnimationFrame(raf); if (cv && !document.hidden && !hold) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    size(); run(); on(window, 'resize', size); on(document, 'visibilitychange', run);
    /* тест с камерой: снег не мешает считыванию лица */
    tm = setInterval(function () { if (!forced && Date.now() >= END) return stop(); var h = !!document.getElementById('scr'); if (h !== hold) { hold = h; cv.style.opacity = h ? 0 : 1; run(); } }, 1000);
  }
  if (document.body) snow(); else addEventListener('DOMContentLoaded', snow);
})();
