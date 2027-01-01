// Окно «Движения и танцы»: картинки снимаются с вашего персонажа в его одежде. Клавиша H
import { win } from '../bag/win.js';
import { shot } from '../bag/shot.js';
import { GROUPS, EMOTES, emoteOf } from '../../engine/anim/emotes.js';
import { Rig } from './rig.js';
const KEY = 'dk.anim.tab', last = () => { try { return localStorage.getItem(KEY) || 'hi'; } catch { return 'hi'; } }, keep = g => { try { localStorage.setItem(KEY, g); } catch { /* память закрыта */ } };
const CSS = `@media(max-width:420px){.wn[data-win=anim] .wn-ts button{padding:0 11px}}.an-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;padding-top:2px}.an-g .wn-t i,.an-g .wn-t img{aspect-ratio:1}.an-h{min-height:22px;margin:0 0 10px!important}.mr .an-b svg{display:block;margin:auto}`;
// Снимок позы: вешаем позу на самого персонажа, клонируем и возвращаем назад
const pics = new Map(); let look = '';
function pic(W, id) {
  const m = W.walk.man, key = [W.walk.w.id, m.g.uuid, Object.values(W.wear?.fit || {}).map(v => v?.k || '').join()].join(); if (key !== look) { look = key; pics.clear(); } if (pics.has(id)) return pics.get(id);
  const e = emoteOf(id), N = ['body', 'head', 'al', 'fl', 'ar', 'fr', 'tl', 'sl', 'tr', 'sr'].map(k => k === 'body' ? m.body : m.J[k]).filter(Boolean), was = N.map(o => [o.quaternion.clone(), o.position.clone()]), sk = m.J.skirt, s0 = sk && [sk.rotation.x, sk.scale.z], grip = W.walk.grip, pose = m.pose; let g;
  try { if (grip) grip.visible = false; const r = new Rig(m, W.walk.w); const at = (e.x ?? .5) * (e.T || 1); m.pose({ k: 'stand', sp: 0, look: 0 }, 1, .016); r.play(id, { t: Math.max(0, at - .02) }); window.__beat = e.T ? window.__beat : at; r.ew = 1; for (let i = 0; i < 3; i++) { r.em.t = at; r.em.end = 0; m.pose({ k: 'stand', sp: 0, look: 0 }, 1, .0001); r.ew = 1; } g = m.g.clone(true); r.off(); } finally { delete window.__beat; m.pose = pose; N.forEach((o, i) => { o.quaternion.copy(was[i][0]); o.position.copy(was[i][1]); }); if (sk) { sk.rotation.x = s0[0]; sk.scale.z = s0[1]; } if (grip) grip.visible = true; }
  const rm = []; g.traverse(o => { if (o !== g && (!o.visible || o.isSprite)) rm.push(o); }); rm.forEach(o => o.removeFromParent()); g.visible = true; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); const p = shot(g, { size: 224, yaw: .42, tilt: .12, thick: 0 }); pics.set(id, p); return p;
}
export function open(W, A) {
  if (!document.getElementById('anCss')) { const s = document.createElement('style'); s.id = 'anCss'; s.textContent = CSS; document.head.append(s); }
  const tabs = GROUPS.map(([id, n]) => ({ id, n, mount: el => mount(el, id) })), near = () => [...W.net.players.values()].filter(p => !p.away).length; let w = null;
  function mount(el, g) {
    keep(g); const E = EMOTES.filter(e => e.g === g); el.innerHTML = `<p class="an-h">${g === 'pair' ? near() ? 'Подойдите к другу и выберите движение. Он увидит приглашение и ответит.' : 'Эти движения делают вдвоём. Позовите друга в мир.' : g === 'dance' ? 'Все, кто танцует рядом, двигаются в один такт.' : 'Можно просто сказать или написать: «помаши», «станцуй лезгинку».'}</p><div class="an-g">${E.map(e => `<button class="wn-t" data-e="${e.id}"><i data-p="${e.id}"></i><b>${e.n}</b></button>`).join('')}</div>`;
    let dead = false; (async () => { for (const e of E) { if (dead) return; try { const u = await pic(W, e.id), i = el.querySelector(`[data-p="${e.id}"]`); if (i && u) { const m = new Image(); m.alt = ''; m.src = u; i.replaceWith(m); } } catch (x) { console.warn('Картинка движения', e.id, x); } } })();
    el.onclick = q => { const id = q.target.closest('[data-e]')?.dataset.e; if (!id) return; const r = A.play(id); if (r?.ok === false) { el.querySelector('.an-h').textContent = r.text; return; } w?.close(); if (emoteOf(id).g === 'pair') W.toast(r.text); }; return { off() { dead = true; } };
  }
  return w = win({ id: 'anim', title: 'Движения', size: 'm', tabs, tab: last() });
}
