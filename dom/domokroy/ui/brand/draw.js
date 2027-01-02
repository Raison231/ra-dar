// Рисунок вывески: логотип слева, название и подпись справа, всё вписано в щит любых пропорций
export const FONTS = [['Ровный', '800', 'Onest, "Segoe UI", system-ui, sans-serif'], ['Классика', '700', 'Georgia, "Times New Roman", serif'], ['Узкий', '700', '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Impact, sans-serif'], ['Печатный', '700', '"Courier New", Menlo, monospace']];
export const LOOKS = [['#17211c', '#ffffff'], ['#ffffff', '#17211c'], ['#d8401f', '#ffffff'], ['#f2c230', '#1d1a10'], ['#14532d', '#f4f1e4'], ['#1d3f8f', '#ffffff'], ['#f6efe2', '#7a2e17'], ['#f6c9d3', '#5b1530']];
let cx = null; const meas = () => (cx ||= document.createElement('canvas').getContext('2d')), font = (b, px, w) => `${w || FONTS[b.look.f]?.[1] || 700} ${px}px ${(FONTS[b.look.f] || FONTS[0])[2]}`;
const wide = (b, t, px, w) => { const c = meas(); c.font = font(b, px, w); return c.measureText(t).width; };
// Ширина к высоте, при которой содержимое заполняет щит
export function ratioOf(b) { const lg = b.im ? Math.max(.5, Math.min(2.6, b.im.naturalWidth / b.im.naturalHeight || 1)) : 0; const t = b.name ? Math.max(wide(b, b.name, 100) / 100 * (b.sub ? .5 : .62), b.sub ? wide(b, b.sub, 100, 600) / 100 * .2 : 0) : 0; return Math.max(.8, Math.min(6, lg * .74 + t + (lg && t ? .2 : 0) + .34)); }
export function draw(b, ratio, H = 256, cv = document.createElement('canvas')) {
  const W = Math.min(1536, Math.round(H * ratio)); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.fillStyle = b.look.bg; c.fillRect(0, 0, W, H); const pad = Math.min(W, H) * .13, ih = H - pad * 2, iw = W - pad * 2;
  let lw = 0, lh = 0; if (b.im) { const a = b.im.naturalWidth / b.im.naturalHeight || 1, mw = b.name ? iw * .45 : iw; lh = ih; lw = lh * a; if (lw > mw) { lw = mw; lh = lw / a; } }
  // высокий щит: логотип сверху, название под ним
  const tall = b.im && b.name && ratio < 1.35; if (tall) { const a = b.im.naturalWidth / b.im.naturalHeight || 1; lh = ih * .6; lw = lh * a; if (lw > iw) { lw = iw; lh = lw / a; } }
  const gap = b.im && b.name ? H * .09 : 0, tw = tall ? iw : iw - lw - gap, th = tall ? ih - lh - gap : ih; let px = 0, ps = 0, w = 0, L = b.name ? [b.name] : [];
  if (b.name) { const fit = (t, h) => Math.min(h, tw / (wide(b, t, 100) / 100 || 1)); px = fit(b.name, th * (b.sub ? .58 : .78)); const ws = b.name.split(' '); if (ws.length > 1) { let best = null; for (let i = 1; i < ws.length; i++) { const q = [ws.slice(0, i).join(' '), ws.slice(i).join(' ')], z = Math.min(...q.map(t => fit(t, th * (b.sub ? .36 : .46)))); if (!best || z > best[0]) best = [z, q]; } if (best[0] > px * 1.12) [px, L] = best; } w = Math.max(...L.map(t => wide(b, t, px))); if (b.sub) { ps = Math.min(px * .42, th * .22, tw / (wide(b, b.sub, 100, 600) / 100 || 1)); w = Math.max(w, wide(b, b.sub, ps, 600)); } }
  const full = tall ? lw : lw + gap + w, x0 = (W - full) / 2; if (b.im) { c.imageSmoothingQuality = 'high'; c.drawImage(b.im, x0, tall ? pad : (H - lh) / 2, lw, lh); }
  if (b.name) { c.fillStyle = b.look.fg; c.textBaseline = 'middle'; c.textAlign = b.im && !tall ? 'left' : 'center'; const X = b.im && !tall ? x0 + lw + gap : W / 2, sum = px * L.length * 1.02 + (ps ? ps * 1.35 : 0); let y = (tall ? pad + lh + gap + th / 2 : H / 2) - sum / 2; c.font = font(b, px); for (const t of L) { c.fillText(t, X, y + px * .54); y += px * 1.02; } if (ps) { c.globalAlpha = .82; c.font = font(b, ps, 600); c.fillText(b.sub, X, y + ps * .8); c.globalAlpha = 1; } }
  return cv;
}
