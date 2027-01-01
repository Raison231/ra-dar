// Офлайн для «Домокроя». Действует только в своей папке; чужие кэши и сервер не трогает.
const C = 'domokroy-1', STILL = /\.(webp|png|jpg|ttf|woff2?|glb|mp3)$|\/lib\//;
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'app.css', 'shell.css']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('domokroy-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const save = (q, r) => { if (r.ok && r.type === 'basic') { const k = r.clone(); caches.open(C).then(c => c.put(q, k)); } return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || q.headers.has('range') || !u.pathname.startsWith(new URL('../', registration.scope).pathname)) return;
  if (STILL.test(u.pathname)) e.respondWith(caches.match(q).then(m => { const n = fetch(q).then(r => save(q, r)); if (m) e.waitUntil(n.catch(() => {})); return m || n; })); // картинки и библиотеки: сначала с телефона
  else e.respondWith(fetch(q).then(r => save(q, r)).catch(async () => await caches.match(q, { ignoreSearch: true }) || (q.mode === 'navigate' && await caches.match('./')) || Response.error())); // код: сначала свежий
});
