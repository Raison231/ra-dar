// Полоса телефона над страницей всегда того же цвета, что верх экрана: во всех режимах, листах, полном экране, в обеих темах и в установленном приложении.
const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.canvas.width = x.canvas.height = 1;
const rgba = c => { x.clearRect(0, 0, 1, 1); x.fillStyle = '#0000'; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; }, over = (a, b) => { const k = a[3] / 255; return [0, 1, 2].map(i => a[i] * k + b[i] * (1 - k)).concat(255); };
let now = '', id = 0, late = 0, sky = 0;
// Вверху 3D-сцена (тест-драйв, сборка на весь экран): берём цвет неба из кадра. Пусто, если кадр в этот миг не нарисован
function shot(v) { try { x.clearRect(0, 0, 1, 1); x.drawImage(v, v.width / 2, 2, 1, 1, 0, 0, 1, 1); const c = [...x.getImageData(0, 0, 1, 1).data]; return c[3] > 250 ? c : null; } catch { return null; } }
let last = null;
function top(dim = true) {
  const L = [], seen = new Set(), at = [innerWidth / 2, 2]; // слои сверху вниз до первого непрозрачного
  for (const e of document.elementsFromPoint(...at)) for (let n = e; n; n = n.parentElement) {
    if (seen.has(n)) continue; seen.add(n); const r = n.getBoundingClientRect(), inside = r.top <= at[1] && r.bottom > at[1]; let s = null;
    if (n.matches('dialog:modal') && !inside) s = dim && getComputedStyle(n, '::backdrop'); else if (inside) s = getComputedStyle(n); if (!s) continue;
    if (inside && n.localName === 'canvas') { clearTimeout(sky); sky = setTimeout(tint, 1200); const c = shot(n); if (c) { L.push(c); return L.reduceRight((b, a) => over(a, b)); } if (now && n === last) return null; last = n; }
    const c = rgba(s.backgroundColor); if (c[3] > 8) L.push(c); if (c[3] > 250) return L.reduceRight((b, a) => over(a, b));
  }
  return L.reduceRight((b, a) => over(a, b), rgba(getComputedStyle(document.body).backgroundColor));
}
// Safari 26 не читает theme-color: берёт цвет у закреплённого сверху элемента выше 10px и перечитывает, только когда такой появился заново
const ios = CSS.supports('-webkit-touch-callout', 'none') || /[?&]ios\b/.test(location.search); let tip = null, again = 0; if (ios) document.documentElement.classList.add('ios');
const hex = t => '#' + t.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function set() {
  const t = top(); if (!t) return; const c = hex(t); if (c === now && !again) return; now = c; again = 0;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.remove()); const m = document.createElement('meta'); m.name = 'theme-color'; m.content = c; document.head.append(m); // Safari замечает новый тег надёжнее, чем смену content
  document.documentElement.style.backgroundColor = c; if (ios) { tip?.remove(); tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true'); tip.style.backgroundColor = hex(top(false) || t); /* затемнение листа ляжет поверх само */ document.body.prepend(tip); }
}
export const tint = () => { cancelAnimationFrame(id); id = requestAnimationFrame(set); clearTimeout(late); late = setTimeout(set, 420); };
let busy = 0; const soft = () => { if (!busy) busy = setTimeout(() => { busy = 0; tint(); }, 80); };
new MutationObserver(soft).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class', 'data-full', 'data-theme'] });
for (const e of ['hashchange', 'resize']) addEventListener(e, tint); const fresh = () => { if (!document.hidden) { again = 1; tint(); } }; addEventListener('pageshow', fresh); document.addEventListener('visibilitychange', fresh); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', tint); tint();
