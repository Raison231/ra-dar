/* РаДар · служебный файл приложения. Ничего не кеширует: страницы и код всегда берутся с сайта, обновления видны сразу.
   Нужен, чтобы без интернета вместо белого экрана была понятная страница. */
const OFF = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>РаДар</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0E0D11;color:#F4F1EB;font:16px/1.5 Manrope,system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:28px;letter-spacing:-.03em;margin:0 0 8px}p{margin:0 0 22px;opacity:.65}button{min-height:52px;padding:0 26px;border:0;border-radius:99px;background:#F4F1EB;color:#0E0D11;font:800 16px system-ui}</style></head><body><div><h1>Нет интернета</h1><p>РаДар откроется, как только появится связь.</p><button onclick="location.reload()">Попробовать ещё раз</button></div><script>addEventListener('online',()=>location.reload())</script></body></html>`;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFF, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
