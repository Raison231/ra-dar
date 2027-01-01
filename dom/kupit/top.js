// Цвет верхней полосы телефона = цвет шапки. Safari 15–18 читает meta theme-color, Safari 26 цвет закреплённого сверху элемента,
// и перечитывает их, только когда элемент вставлен заново. KTOP(цвет) сменить, KTOP() повторить текущий.
(() => {
  const root = document.documentElement; let tip, c = root.style.getPropertyValue('--h').trim();
  const html = () => { root.style.backgroundColor = scrollY < innerHeight ? c : ''; };
  window.KTOP = v => { if (v) { c = v; root.style.setProperty('--h', c); } html(); const m = document.createElement('meta'); m.name = 'theme-color'; m.content = c; document.querySelectorAll('meta[name=theme-color]').forEach(n => n.remove()); document.head.append(m); tip?.remove(); tip = document.createElement('div'); tip.className = 'ktip'; tip.setAttribute('aria-hidden', 'true'); tip.style.backgroundColor = c; document.body.prepend(tip); };
  KTOP(); addEventListener('pageshow', () => KTOP()); document.addEventListener('visibilitychange', () => document.hidden || KTOP()); addEventListener('scroll', html, { passive: true });
})();
