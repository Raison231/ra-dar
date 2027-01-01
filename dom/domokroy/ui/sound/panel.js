// Экран «Звук и музыка»: громкость каждой дорожки, что играет, другая мелодия
import { openSheet } from '../shell.js';
import { volume, setVolume } from './bus.js';
import { MOODS } from '../../engine/sound/music.js';
const ROW = [['all', 'Общая громкость'], ['music', 'Музыка'], ['amb', 'Природа'], ['motor', 'Моторы и дорога'], ['step', 'Шаги']], pc = v => v ? Math.round(v * 100) + ' %' : 'выключено';
const CSS = `.zv{display:grid;gap:14px}.zv h2{font-size:22px;margin:0}.zv label{display:grid;gap:4px}.zv label span{display:flex;justify-content:space-between;gap:12px;font-size:15px}.zv output{font-weight:700;white-space:nowrap}.zv input{width:100%;min-height:36px;margin:0;accent-color:var(--red)}.zv-n{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:0}`;
export function open(P) {
  if (!document.getElementById('zv-css')) { const s = document.createElement('style'); s.id = 'zv-css'; s.textContent = CSS; document.head.append(s); }
  const now = () => P.cur ? `Сейчас играет: ${MOODS[P.cur.mood].n.toLowerCase()}` : 'Сейчас пауза между мелодиями', sh = openSheet(`<div class="zv"><h2>Звук и музыка</h2><div class="zv-n"><span data-now role="status">${now()}</span><button type="button" class="btn" data-next>Другая мелодия</button></div>${ROW.map(([k, n]) => `<label><span>${n}<output>${pc(volume(k))}</output></span><input type="range" min="0" max="1" step=".05" value="${volume(k)}" data-k="${k}"></label>`).join('')}</div>`, { label: 'Звук и музыка', onClose: () => clearInterval(tm) }), b = sh.body, tm = setInterval(() => { const q = b.querySelector('[data-now]'); if (q && q.textContent !== now()) q.textContent = now(); }, 600);
  b.addEventListener('input', e => { const k = e.target.dataset?.k; if (!k) return; setVolume(k, +e.target.value); e.target.parentElement.querySelector('output').textContent = pc(+e.target.value); }); b.addEventListener('click', e => { if (e.target.closest('[data-next]')) P.skip(); }); return sh;
}
