/* Общие мелочи страниц платформы: шапка, подсказка, экранирование */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), num = n => Number(n || 0).toLocaleString('ru-RU');
  const pl = (n, a, b, c) => { n = Math.abs(n); const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; }, pts = n => num(n) + ' ' + pl(n, 'балл', 'балла', 'баллов');
  const day = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }), time = t => day(t) + ', ' + new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  let T; const toast = m => { document.querySelector('.toast')?.remove(); clearTimeout(T); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; (document.querySelector('dialog[open]') || document.body).append(d); T = setTimeout(() => d.remove(), 3500); };
  function bar(cur) { const b = document.querySelector('.bar') || document.body.insertAdjacentElement('afterbegin', Object.assign(document.createElement('header'), { className: 'bar' })), u = DOMP.user;
    b.innerHTML = `<div class="in"><a class="logo" href="../">Дом<i> под ключ</i></a><a href="../domokroy/">Создать</a><a href="../market/"${cur === 'market' ? ' aria-current="page"' : ''}>Маркет</a><a class="who" href="../cabinet/${u ? '' : '#login'}"${cur === 'cabinet' ? ' aria-current="page"' : ''}>${u ? pts(u.balance) : 'Войти'}</a></div>`; }
  /* диалог; onclose вызывается один раз */
  function dlg(html, small) { const d = document.createElement('dialog'); if (small) d.className = 's'; d.innerHTML = html; document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }); d.addEventListener('close', () => d.remove()); d.showModal(); return d; }
  const ask = (t, p, yes, extra = '') => new Promise(ok => { const d = dlg(`<form method="dialog" class="pad"><h2>${esc(t)}</h2><p>${esc(p)}</p>${extra}<div class="row"><button class="btn go" value="ok">${esc(yes)}</button><button type="button" class="btn" data-x>Отмена</button></div></form>`, 1); let v = null; d.querySelector('form').onsubmit = () => { v = Object.fromEntries(new FormData(d.querySelector('form'))); }; d.addEventListener('close', () => ok(v)); });
  const busy = async (b, fn) => { b.disabled = true; try { return await fn(); } catch (e) { toast(e.message); } finally { b.disabled = false; } };
  window.UI = { esc, num, pl, pts, day, time, toast, bar, dlg, ask, busy };
})();
