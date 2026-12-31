/* РаДар · счётчик посещений (своя аналитика, без Google и Яндекса).
   Просмотры, время и скролл, источники и UTM-метки, цели: инструменты, регистрация, клуб, консультация. */
/* новогодняя тема: с 31 декабря по 5 января включительно по Тбилиси, потом не грузится. Сам файл: ra-ny.js */
(function () {
  var q, n = Date.now();
  try { q = (location.search.match(/[?&]ny=([01])/) || [])[1]; if (q) sessionStorage.setItem('ra-ny', q); q = q || sessionStorage.getItem('ra-ny'); } catch (e) {}
  if (q === '0' || (q !== '1' && !(n >= Date.UTC(2026, 11, 30, 20) && n < Date.UTC(2027, 0, 5, 20)))) return;
  var s = document.createElement('script'); s.src = '/ra-ny.js?v=20261231a'; document.head.append(s);
})();
(function () {
  if (window.RATRACK || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !/[?&]track=1/.test(location.search)) return;
  if (navigator.webdriver) return;
  var LSg = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, LSs = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var SSg = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, SSs = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} };
  var rnd = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); };
  var base = LSg('ra-api') || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://127.0.0.1:8787' : 'https://api.ra-dar.club');
  var isnew = 0, vid = LSg('ra-vid'); if (!vid) { vid = rnd(); LSs('ra-vid', vid); isnew = 1; }
  var now = Date.now(), sid = SSg('ra-sid'), sl = +(SSg('ra-sl') || 0);
  if (!sid || now - sl > 30 * 6e4) { sid = rnd(); SSs('ra-sid', sid); }
  SSs('ra-sl', String(now));
  var tok = function () { try { var u = JSON.parse(LSg('ra-user') || 'null'); return (u && u.token) || ''; } catch (e) { return ''; } };
  var qs = new URLSearchParams(location.search), utm = {};
  ['source', 'medium', 'campaign', 'term'].forEach(function (k) { var v = qs.get('utm_' + k); if (v) utm[k] = v; });
  if (!utm.source && qs.get('ttclid')) { utm.source = 'tiktok'; utm.medium = 'cpc'; }
  if (!utm.source && qs.get('fbclid')) utm.source = 'facebook';
  if (!utm.source && qs.get('gclid')) { utm.source = 'google'; utm.medium = 'cpc'; }
  if (!utm.source && qs.get('yclid')) { utm.source = 'yandex'; utm.medium = 'cpc'; }
  if (utm.source) SSs('ra-utm', JSON.stringify(utm)); else { try { utm = JSON.parse(SSg('ra-utm') || '{}'); } catch (e) { utm = {}; } }
  var send = function (o, cb) {
    o.vid = vid; o.sid = sid; o.tok = tok(); SSs('ra-sl', String(Date.now()));
    var data = JSON.stringify(o);
    if (!cb && navigator.sendBeacon) { try { if (navigator.sendBeacon(base + '/api/t', new Blob([data], { type: 'text/plain' }))) return; } catch (e) {} }
    try { fetch(base + '/api/t', { method: 'POST', body: data, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).then(function (r) { return r.json(); }).then(function (j) { cb && cb(j); }).catch(function () {}); } catch (e) {}
  };
  var path = location.pathname.replace(/\.html$/, '') || '/';
  var hit = 0, t0 = Date.now(), act = 0, last = Date.now(), vis = document.visibilityState !== 'hidden', scr = 0;
  var ref = document.referrer; try { if (ref && new URL(ref).hostname === location.hostname) ref = ''; } catch (e) {}
  send({ t: 'pv', path: path, title: document.title.slice(0, 140), ref: ref, src: utm.source, med: utm.medium, camp: utm.campaign, term: utm.term, sw: screen.width, sh: screen.height, lang: navigator.language, tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''), isnew: isnew }, function (j) { hit = j && j.h || 0; });
  var tick = function () { if (vis) act += Date.now() - last; last = Date.now(); };
  var onScroll = function () { var h = document.documentElement, m = h.scrollHeight - innerHeight; var p = m > 0 ? Math.round(scrollY / m * 100) : 100; if (p > scr) scr = Math.min(100, p); };
  addEventListener('scroll', onScroll, { passive: true });
  var ping = function () { tick(); if (hit) send({ t: 'ping', h: hit, dur: act, scr: scr }); };
  setInterval(function () { if (vis) ping(); }, 15000);
  document.addEventListener('visibilitychange', function () { tick(); vis = document.visibilityState !== 'hidden'; if (!vis) ping(); });
  addEventListener('pagehide', ping);
  var ev = function (name, val) { send({ t: 'ev', name: String(name).slice(0, 60), path: path, val: val == null ? '' : String(val).slice(0, 200) }); };
  /* клики по важным ссылкам */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href],[data-join]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (a.hasAttribute('data-join') || /tribute/i.test(h)) return ev('club_click', path);
    if (/t\.me\/iphonra|tg:\/\/resolve\?domain=iphonra/i.test(h)) return ev('tg_click', path);
    if (/wa\.me|whatsapp/i.test(h)) return ev('wa_click', path);
    if (/tiktok\.com/i.test(h)) return ev('tiktok_click', path);
    if (/^https?:/i.test(h) && h.indexOf(location.hostname) < 0) return ev('outbound', h.replace(/^https?:\/\//, '').slice(0, 80));
  }, true);
  /* вход/регистрация */
  addEventListener('ra-auth', function (e) { var d = e.detail || {}; ev('auth:' + (d.mode === 'register' || d.reg || d.created ? 'register' : 'login'), d.login || (d.user && d.user.login) || ''); });
  /* инструменты: всё, что пишется в журнал разборов */
  var hook = function () { if (window.RALOG && RALOG.add && !RALOG.__t) { var o = RALOG.add; RALOG.add = function (x) { try { ev('tool:' + String((x && x.k) || 'other').split(/[:\-]/)[0], (x && x.t) || ''); } catch (e) {} return o.apply(this, arguments); }; RALOG.__t = 1; } };
  hook(); addEventListener('DOMContentLoaded', hook); setTimeout(hook, 1500);
  window.RATRACK = { ev: ev, vid: vid, sid: sid };
})();
