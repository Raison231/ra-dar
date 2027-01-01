/* Мост РаДар → платформа «Дом». Запускает dom-server.js отдельным процессом и передаёт ему запросы /api/dom/.
   База своя (dom/dom.db рядом с базой РаДар). Падение «Дома» РаДар не задевает: процесс поднимется снова сам.
   Подключение: const DOM = require('./dom-link')(папка_данных); в начале обработчика: if (DOM.take(req, res)) return; */
'use strict';
const http = require('node:http'), path = require('node:path'), { fork } = require('node:child_process');
module.exports = function (dir) {
  let port = 0, fails = 0, t0 = 0;
  const say = (res, code, error) => { if (res.headersSent) return res.destroy(); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify({ error })); };
  function up() {
    t0 = Date.now(); let p; try { const env = { PATH: process.env.PATH, DOM_DB: path.join(dir, 'dom', 'dom.db') }; for (const k of ['DOM_ORIGINS', 'DOM_SETUP_HASH', 'DOM_DEV']) if (process.env[k]) env[k] = process.env[k]; p = fork(path.join(__dirname, 'dom-server.js'), [], { env, execArgv: ['--no-warnings', '--max-old-space-size=160'] }); } catch (e) { return console.error('dom: не запустился', e.message); }
    p.on('message', m => { if (m && m.port) port = m.port; }); p.on('error', e => console.error('dom:', e.message));
    p.on('exit', c => { port = 0; fails = Date.now() - t0 > 6e4 ? 0 : fails + 1; console.error('dom: процесс остановился, код', c); setTimeout(up, Math.min(6e4, 1000 * 2 ** fails)).unref(); });
  }
  up();
  return { take(req, res) {
    if (!req.url.startsWith('/api/dom/')) return false; if (!port) { say(res, 503, 'Сервер платформы запускается'); return true; }
    const r = http.request({ host: '127.0.0.1', port, method: req.method, path: req.url, headers: { ...req.headers, 'x-forwarded-for': req.headers['x-forwarded-for'] || req.socket.remoteAddress || '' } }, x => { res.writeHead(x.statusCode, x.headers); x.pipe(res); x.on('error', () => res.destroy()); });
    r.on('error', () => say(res, 502, 'Сервер платформы не ответил')); req.on('error', () => r.destroy()); res.on('close', () => r.destroy()); req.pipe(r); return true;
  } };
};
