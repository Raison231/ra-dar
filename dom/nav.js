// Меню «Все приложения» в шапке каждого приложения. На домене ссылки относительные, на claude.ai ведут на страницы артефактов.
{
  const me = document.currentScript, here = me.dataset.app, web = me.dataset.mode === 'claude';
  const A = 'https://claude.ai/artifact/', U = web ? { hub: A + 'ADr4fKiZ8mhpjDJmpitcap', domokroy: A + '3JRap7TM8gjJVRRQUpbAzd', styk: A + 'LkLyQUDRZaAX8vTMzsJ9AY', studio: A + '1LbGQnAYH7M36kvFTwdMRy' }
    : { hub: '../apps/', domokroy: '../domokroy/', styk: '../styk/', studio: '../studio/' };
  const L = [['hub', 'Все приложения', 'Общая главная'], ['domokroy', 'Домокрой', 'Дома, участки, предметы, техника'], ['styk', 'Стык', 'Сборные модели из деталей'], ['studio', 'Студия роликов', 'Видео о домах']];
  const css = document.createElement('style');
  css.textContent = `.apps{position:relative;flex:none;font:500 14px/1.3 system-ui,sans-serif}.apps summary{list-style:none;cursor:pointer;display:grid;place-items:center;width:40px;height:40px;border-radius:8px}.apps summary::-webkit-details-marker{display:none}.apps summary:hover{background:color-mix(in srgb,currentColor 10%,transparent)}.apps summary:focus-visible,.apps a:focus-visible{outline:2px solid currentColor;outline-offset:1px}.apps div{position:fixed;z-index:1000;width:min(290px,calc(100vw - 16px));padding:6px;border-radius:12px;background:light-dark(#fff,#20262b);color:light-dark(#17211d,#f0f2ee);box-shadow:0 10px 34px #0005}.apps a{display:block;padding:9px 12px;border-radius:8px;color:inherit;text-decoration:none}.apps a:hover,.apps a[aria-current]{background:color-mix(in srgb,currentColor 9%,transparent)}@media(max-width:480px){.apps summary{width:32px}#mode button{padding:0 7px!important}header #undo,header #redo{width:32px}}.apps small{display:block;font-weight:400;font-size:13px;opacity:.72}`;
  const d = document.createElement('details'); d.className = 'apps';
  d.innerHTML = '<summary aria-label="Все приложения" title="Все приложения"><svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z"/></svg></summary><div>' + L.map(([k, t, s]) => `<a href="${U[k]}"${k === here ? ' aria-current="page"' : ''}>${t}<small>${s}</small></a>`).join('') + '</div>';
  d.addEventListener('toggle', () => { if (!d.open) return; const r = d.getBoundingClientRect(), b = d.lastElementChild; b.style.top = r.bottom + 4 + 'px'; b.style.left = Math.max(8, Math.min(r.left, innerWidth - b.offsetWidth - 8)) + 'px'; });
  addEventListener('pointerdown', e => { if (!d.contains(e.target)) d.open = false; }); addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) { d.open = false; d.firstElementChild.focus(); } });
  document.head.append(css); document.querySelector('header,claude-header').prepend(d);
}
