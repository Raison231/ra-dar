// Живые движения в «Мире»: удары, стрельба, стройка, приветствия, танцы и всё, что делают вдвоём. Ставит W.anim. Договор: update-2027/dvizheniya.md
import * as T from '../../lib/three.module.min.js';
import { gripOf } from '../../engine/anim/hold.js';
import { ACTS, RUNS } from '../../engine/anim/acts.js';
import { emoteOf, wanted, tagOf, readTag } from '../../engine/anim/emotes.js';
import { useOf } from '../../engine/items/rules.js';
import { whoOf } from '../walk/people.js';
import { Crowd } from '../net/crowd.js';
import { play as snd } from '../items/sound.js';
import { Rig, clock } from './rig.js';
import { Eyes } from './eyes.js';
import { wake, beat, hush } from './beat.js';
const PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), ez = (d, k) => 1 - Math.exp(-d * k), nrm = a => Math.atan2(Math.sin(a), Math.cos(a)), far2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
// Что можно показать у друга по сообщению «anim:do»: чужие имена не принимаем
const DO = new Set(['round', 'place', 'pat', 'punch', 'paw', 'shovel', 'pick']), HURL = ['throw', 'heave', 'frisbee', 'dart', 'spear', 'sling', 'whirl'], RING = ['bell', 'horn', 'strum', 'drum'];
export function world(W) {
  const { net, walk } = W, offs = [], rigs = new Map(); let me = null, eyes = null, dead = false, em = null, n = 0, tool = null, toolKey = '', sent = 0, lostAt = -9, t = 0, ask = null, met = '', panel = null, drew = 0;
  const on = (o, k, f) => offs.push(o.on(k, f)), can3 = () => W.mode === 'walk', busy = () => !!em;

  /* ---------- вещь в руке ---------- */
  const gripFor = node => { const d = node.userData; if (d.gr) return d.gr; const a = d.item, u = a && useOf(a) || {}; return d.gr = { ...(d.block ? { hold: 'ball', act: 'place', two: null } : gripOf(u, a?.size)), u }; };
  function wear(rig, node, grip) {
    if (!node) { if (rig.key) { lostAt = t; rig.lastG = rig.gr; } rig.line = null; rig.hand(null); return; } if (rig.key === node) { rig.grip = grip; return; }
    const d = node.userData, g = gripFor(node), k = d.k || 1; rig.hand(node, g, k, grip); const line = node.children.find(o => o.isLine); rig.wide = d.item ? Math.min(.62, d.item.size[0] / 2000 * k / (rig.L || .6)) : .2;
    if (line) { const q = line.geometry.attributes.position, v = new T.Vector3(); rig.line = line; rig.nock = () => v.fromBufferAttribute(q, 1); } else rig.line = null;
  }
  // Удар предметом: сколько длится и когда достаёт. Зовёт ui/items/world.js
  function strike(u = {}) { const r = me; if (!r || r.cat || !r.gr) return null; halt(1); let a; if (u.whirl) { a = r.hit('sword', { spin: 1, slow: 1.35 }); tell('round'); } else a = r.hit(ACTS[r.gr.act] && !ACTS[r.gr.act].shot ? r.gr.act : 'sword', { slow: u.slow && !['maul', 'pick', 'axe'].includes(r.gr.act) ? 1.45 : 1 }); return a && { T: a.T, hit: a.T * a.a.hit }; }
  const tell = (k, d) => { const q = performance.now(); if (q - sent < 340) return; sent = q; net.act('anim:do', { k, ...d }); };
  const gest = (k, o) => { if (!me || me.cat) return; if (me.act && me.act.t < me.act.T * .6) return; halt(1); me.hit(k, o); tell(k); };
  function note(rig, k, d, mine) {
    const g = rig.gr || rig.lastG, a = g?.act; if (k === 'item:swing') { if (!mine && !rig.act?.spin) rig.hit(ACTS[a] && !ACTS[a].shot ? a : 'sword', { slow: g?.u?.slow && !['maul', 'pick', 'axe'].includes(a) ? 1.45 : 1 }); return; }
    if (k === 'item:shot') { rig.draw = 0; return rig.hit(ACTS[a]?.shot ? a : 'pistol'); } if (k === 'item:toss') { rig.draw = 0; return rig.hit(HURL.includes(a) ? a : 'throw'); }
    if (k === 'item:run') return rig.hold(d.on ? RUNS[a] ? a : null : null); if (k === 'item:sound') { const q = d.s === 'hrum' ? 'eat' : RING.includes(a) ? a : null; if (q) rig.hit(q); return; }
    if (k === 'item:fx') { const q = { magic: 'wand', pop: 'flagup', rope: a === 'cast' ? 'cast' : 'pistol' }[d.k]; if (q && g) rig.hit(q); return; } if (k === 'item:bub') { if (!rig.run) { rig.hold('blowup'); rig.bub = t + .9; } return; }
    if (k === 'item:fly' && d.p && g) { const p = mine ? walk.p : net.at(rig.id)?.p; if (p && far2(d.p, p) < 2.6 && (rig.key || t - lostAt < .5)) { rig.draw = 0; rig.hit(HURL.includes(a) ? a : g.hold === 'big' ? 'heave' : 'throw'); } }
  }
  on(net, 'act', ({ id, k, d, me: mine }) => { if (dead || typeof k !== 'string') return; d ||= {}; if (k === 'anim:do') { if (mine || !DO.has(d.k)) return; const r = rigs.get(id); if (r) d.k === 'round' ? r.hit('sword', { spin: 1, slow: 1.35 }) : r.hit(d.k); if (d.to === net.me.id && me && !em && can3()) { me.play('hurt'); snd('shlep', 1, .6); } return; } if (!k.startsWith('item:')) return; const r = mine ? me : rigs.get(id); if (r) { if (mine && em && k !== 'item:fx') halt(1); note(r, k, d, mine); } });

  /* ---------- свой персонаж ---------- */
  function own() { if (me?.f === walk.man && !me.dead) return; me?.off(); eyes?.off(); me = new Rig(walk.man, walk.w); eyes = new Eyes(walk.hh); if (em) me.play(em.id, { wait: em.wait }); }
  const P = Object.getPrototypeOf(walk), press0 = P.press, still = () => { const K = walk.keys; return !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].some(k => K.has(k)) && Math.hypot(...walk.j) < .12; };
  // Готовим следующий кадр: взгляд, поворот к цели, шаги навстречу другу
  function pre(dt) { const r = me, hot = r.act || r.run || r.draw > .05 || r.hot > .6; r.h = walk.pitch; const go = walk.sp > .25 && !still(); if (hot && !go && !em) walk.face = nrm(walk.face + nrm(walk.yaw - walk.face) * ez(dt, 16)); r.tw = go || hot ? cl(nrm(walk.yaw - walk.face), -1.15, 1.15) * (hot ? 1 : 0) : 0; r.st0 = em ? { look: 0 } : null; if (em) { if (!still() || walk.air && walk.vy > 1 || walk.swim) { if (!em.e.walk || em.pair || walk.air) halt(1); } if (em) partner(dt); } }
  const press1 = P.press = function (b) {
    if (this !== walk || dead) return press0.call(this, b); const q = this.C.t, held = W.items?.held; if (b === 1) return press0.call(this, b);
    if (b === 2) { if (this.aim(8)?.k === 'vox') gest('paw'); } else if (q?.t === 'dig') gest(tool ? tool.userData.gr?.act || 'shovel' : 'paw', { from: .16, slow: .8 }); else if (q) { if (!this.C.stroke) gest('place'); } else if (!held) { const h = this.aim(6, { soft: 1 }), f = foe(); if (f) { me?.hit('punch'); net.act('anim:do', { k: 'punch', to: f.id }); } else if (!h || h.k === 'wild') gest('punch'); }
    return press0.call(this, b);
  };
  const foe = () => { let b = null; for (const p of others(1.9)) if (Math.abs(nrm(Math.atan2(p.s.p[0] - walk.p[0], p.s.p[2] - walk.p[2]) - walk.yaw)) < .55 && !b) b = p; return b; };
  // Лопата или кирка появляется, когда выбрана раскопка без своего инструмента, кубик: когда ставят блоки
  async function tooling() {
    const q = can3() && !W.items?.held && !walk.w.cat ? walk.C.t : null, k = q?.t === 'dig' ? q.f === 'fill' ? 'nasyp' : q.f === 'tun' || q.f === 'room' ? 'kirka' : 'lopata' : q?.t === 'vox' && !q.del ? 'b' + walk.C.codeNow() : ''; if (k === toolKey) return; toolKey = k; const was = tool; tool = null; if (was) { if (walk.held === was) walk.hold(null); was.userData.free?.(); if (!W.items?.held) net.move({ hold: null }); } if (!k) return;
    try { let g; if (k[0] === 'b') { g = new T.Group(); const c = walk.C.S.vv.one(walk.C.codeNow()), s = new T.Group(); c.position.set(-.5, -.5, -.5); s.add(c); s.scale.setScalar(.2); s.position.y = -.04; g.add(s); g.userData = { block: 1, k: 1 }; } else { const [{ make }, { handNode }] = await Promise.all([import('../../engine/items/index.js'), import('../items/node.js')]), a = (await make({ lopata: 'лопата', nasyp: 'насыпная лопата', kirka: 'кирка' }[k]))?.asset; if (!a) return; g = await handNode(a); if (k === 'nasyp') g.userData.gr = { ...gripOf({ id: 'nasyp' }), u: {} }; } if (dead || toolKey !== k || W.items?.held) return g.userData.free?.(); tool = g; gripFor(g); walk.hold(g); if (k[0] !== 'b') net.move({ hold: 'g:' + k }); } catch (e) { console.warn('Инструмент в руке', e); }
  }
  function post(dt, tt) {
    t += dt; if (em && !can3()) halt(1); if (W.mode === 'walk') own(); if (W.mode === 'walk' && me) { const h = walk.held, r = me; if (h && h.userData.item === undefined && !h.userData.block) h.userData.item = null; wear(r, h, walk.first ? null : walk.grip); if (walk.grip) walk.grip.userData.grip = 1; const b = h?.userData.body; if (b) { b.rotation.set(0, 0, 0); b.position.set(0, 0, 0); }
      const a = W.items?.act, u = h && gripFor(h).u; r.draw = h && a?.down && (u.charge || u.k === 'throw' && !u.auto) ? Math.max(.02, a.charge || 0) : 0; const dr = r.draw > 0 ? 1 : 0; if (dr !== drew) { drew = dr; net.move({ ed: dr || null }); } if (r.bub && r.bub < t) { r.bub = 0; r.hold(null); }
      if (walk.first) { walk.man.pose({ k: walk.pose || 'stand', sp: walk.sp }, tt, dt); eyes.tick(r, h, walk.man, tt, walk.pose === 'walk'); } else { if (h) { h.position.set(0, 0, 0); h.quaternion.identity(); } eyes.hide(); r.commit(); } if (em && !em.wait && em.e.T) { em.t0 ||= performance.now(); if (performance.now() - em.t0 > em.e.T * 1000 + 250) halt(); } if (em && !r.em) done(); pre(dt); }
    tooling(); voices(dt); if ((post.n = (post.n || 0) + 1) % 8 === 0) calls();
  }

  /* ---------- друзья ---------- */
  const C0 = Crowd.prototype.tick, C1 = Crowd.prototype.tick = function (dt, cam) { if (this.net !== net || dead) return C0.call(this, dt, cam); for (const [id, m] of this.M) if (m.rg && m.rg.f !== m.fig) { m.rg.off(); m.rg = null; } C0.call(this, dt, cam); for (const [id, m] of this.M) friend(id, m, dt, cam); for (const id of rigs.keys()) if (!this.M.has(id)) { rigs.get(id).off(); rigs.delete(id); } };
  function friend(id, m, dt, cam) {
    if (!m.fig) return; let r = m.rg; if (!r) { r = m.rg = new Rig(m.fig, whoOf(m.who)); r.id = id; rigs.set(id, r); return; } const s = net.at(id); if (!s) return; const d = cam.position.distanceTo(m.g.position), node = m.held?.children[0]; if (m.held) m.held.userData.grip = 1; wear(r, node, m.held); r.pos = s.p; r.h = cl(s.h || 0, -1.5, 1.5); r.far = d > 45 || d > 20 && !node && !s.em && !r.act ? 1 : 0; r.draw = s.ed && node ? Math.min(1, (r.draw || .02) + dt * 1.6) : 0; if (r.line && node) { const k = node.userData, a = k.nock; if (a) k.pull?.(r.draw); } if (r.bub && r.bub < t) { r.bub = 0; r.hold(null); }
    const g = readTag(s.em), key = g ? s.em : ''; if (r.tag !== key) { r.tag = key; r.both = 0; if (g) { r.play(g.id, { wait: pairOf(g.id) }); } else r.stopEm(); } if (g?.to && !r.both) { const o = g.to === net.me.id ? em && em.to === id && em.id === g.id : (q => q && q.id === g.id && q.to === id)(readTag(net.at(g.to)?.em)); if (o && near2(s.p, g.to)) { r.both = 1; r.play(g.id); } } if (!r.far) r.commit();
  }
  const pairOf = id => emoteOf(id)?.g === 'pair', near2 = (p, id) => { const q = id === net.me.id ? walk.p : net.at(id)?.p; return q && far2(p, q) < 2; };
  function others(R) { const L = []; for (const p of net.players.values()) { if (p.id === net.me.id || p.away) continue; const s = net.at(p.id); if (!s?.p || s.m === 'god' || net.seatOf?.(p.id)) continue; const d = far2(s.p, walk.p); if (d < R && Math.abs(s.p[1] - walk.p[1]) < 2) L.push({ id: p.id, name: p.name, s, d }); } return L.sort((a, b) => a.d - b.d); }

  /* ---------- приветствия, танцы, трюки ---------- */
  const quit = v => v && ({ ok: false, text: v });
  function play(id, o = {}) {
    const e = emoteOf(id); if (!e || dead) return null; if (!e.g) { me?.play(id); return { ok: true, text: '', name: e.n }; } if (W.mode === 'ride') return quit('Сначала выйдите из машины.'); if (['sit', 'lie'].includes(net.me.s?.a)) return quit('Сначала встаньте.'); if (!can3()) W.setMode('walk'); if (walk.swim) return quit('В воде не получится, выйдите на берег.'); wake(); own(); panel?.close?.();
    const P2 = e.g === 'pair' ? o.to ? others(12).find(q => q.id === o.to) : others(7)[0] : null; if (e.g === 'pair' && !P2) return quit(`«${e.n}» делают вдвоём. Подойдите к другу и попробуйте ещё раз.`);
    const old = em; n++; em = { id, e, t: 0, on: 1, pair: !!P2, to: P2?.id || null, first: old ? old.first : walk.first }; if (!e.walk || P2) { walk.sp = 0; walk.keys.clear(); } if (em.first) { walk.view(false); } const yes = P2 && (q => q?.id === id && q.to === net.me.id)(readTag(P2.s.em)); em.guest = yes; em.wait = !!P2; em.name = P2?.name;
    const F = P2 ? P2 : e.g === 'hi' ? others(12)[0] : null; if (F) walk.face = Math.atan2(F.s.p[0] - walk.p[0], F.s.p[2] - walk.p[2]); else if (!e.walk || still()) walk.face = nrm(walk.yaw + PI); me.play(id, { wait: em.wait }); net.move({ em: tagOf(id, n, em.to) }); net.doing?.({ k: 'anim', t: e.g === 'dance' ? 'танцует' : e.n.toLowerCase() }); W.emit('anim', id); return { ok: true, name: e.n, text: P2 ? yes ? `${e.n} вместе с ${P2.name}` : `Ждём ответа: ${P2.name}` : e.n };
  }
  function done() { const q = em; em = null; if (!q) return; net.move({ em: null }); net.doing?.(null); if (q.first && can3()) walk.view(true); }
  function halt(fast) { if (!em) return; me?.stopEm(fast); done(); }
  // Вдвоём: второй подходит на нужное расстояние, оба начинают, когда видят ответ друг друга
  function partner(dt) {
    em.t += dt; if (!em.pair) return; const s = net.at(em.to), g = readTag(s?.em), yes = g?.id === em.id && g.to === net.me.id; if (!s?.p || far2(s.p, walk.p) > 14) return halt(); const a = Math.atan2(s.p[0] - walk.p[0], s.p[2] - walk.p[2]), d = far2(s.p, walk.p), D = em.e.d || 1;
    if (em.wait) { if (em.t > 16) { W.toast(`${em.name} не отвечает`); return halt(); } walk.face = nrm(walk.face + nrm(a - walk.face) * ez(dt, 9)); if (em.guest) { if (!yes && em.t > 1) return halt(); if (Math.abs(d - D) > .06 && em.t < 4) { glide(s.p[0] - Math.sin(a) * D, s.p[2] - Math.cos(a) * D, 3.2, dt); me.st0 = { k: 'walk', sp: 2.4, look: 0 }; return; } } if (yes && Math.abs(d - D) < .3) { em.wait = false; met = em.to + g.id + g.n; em.t = 0; me.play(em.id); em.cam = nrm(a + (nrm(walk.yaw - a) < 0 ? -1.15 : 1.15)); em.c = [(s.p[0] + walk.p[0]) / 2, (s.p[2] + walk.p[2]) / 2]; em.a = Math.atan2(walk.p[0] - em.c[0], walk.p[2] - em.c[1]); } return; }
    // Камера отъезжает вбок, чтобы было видно обоих
    if (em.t < .8 && !em.first) { walk.yaw = nrm(walk.yaw + nrm(em.cam - walk.yaw) * ez(dt, 6)); walk.pitch += (-.12 - walk.pitch) * ez(dt, 6); }
    if (!em.e.T && !yes && em.t > 1.2) return halt(); if (em.e.orbit) { const w = em.a + em.t * .85; glide(em.c[0] + Math.sin(w) * D / 2, em.c[1] + Math.cos(w) * D / 2, 2, dt); walk.face = nrm(w + PI); } else walk.face = nrm(walk.face + nrm(a - walk.face) * ez(dt, 9));
  }
  function glide(x, z, v, dt) { const dx = x - walk.p[0], dz = z - walk.p[2], d = Math.hypot(dx, dz), k = Math.min(1, v * dt / (d || 1)); if (d > .004) walk.step(dx * k, dz * k); }
  // Кто-то рядом протянул руку именно нам
  function calls() { let c = null; if (can3() && !em) for (const p of others(8)) { const g = readTag(p.s.em); if (g?.to === net.me.id && pairOf(g.id) && met !== p.id + g.id + g.n) { c = { ...g, p }; break; } } const k = c ? c.p.id + c.id + c.n : ''; if (k === (ask?.k || '')) return; ask?.off?.(); ask = null; if (!c) return; const go = () => { const r = play(c.id, { to: c.p.id }); if (r?.ok === false) W.toast(r.text); }; ask = { k, go, off: W.button({ id: '_anim', n: `${c.p.name}: ${emoteOf(c.id).n.toLowerCase()}. Ответить`, key: 'H', run: go }) }; W.toast(`${c.p.name} зовёт вас: ${emoteOf(c.id).n.toLowerCase()}`); snd('ochko', 0, .6); }
  // Хлопки, ладони и музыка
  function voices() { if (W.mute) return; let b = null, bd = 32; const f = (r, d) => { const e = r.em && !r.em.end && !r.em.wait && r.em.e; if (!e) { r.s0 = 0; return; } if (r.se !== r.em) { r.se = r.em; r.s0 = 0; } const x = r.em.t; if (e.snd && e.at != null && e.T) { const q = e.at * e.T; if (r.s0 < q && x >= q) snd(e.snd, d, .8); } if (e.clap && Math.floor(x * 11 / PI) !== Math.floor(r.s0 * 11 / PI)) snd('hlop', d, .22); r.s0 = x; if ((e.g === 'dance' || e.orbit) && d < bd) { bd = d; b = e.id; } }; if (me) f(me, 0); for (const r of rigs.values()) if (r.pos) f(r, far2(r.pos, walk.p)); beat(b, clock(), bd); }

  /* ---------- слова, меню, помощник ---------- */
  const wants = s => { const w = wanted(s); return !!w && (!w.stop || busy()); };
  function say(s) { const w = wanted(s); if (!w) return null; if (w.stop) { if (!em) return null; halt(); return { ok: true, text: 'Хорошо, стою.' }; } return play(w.id); }
  const show = () => import('./panel.js').then(m => { if (!dead) panel = m.open(W, API); }).catch(e => console.error('Движения', e));
  const off1 = W.on('key', e => { if (e.type === 'keyup' || e.repeat || e.code !== 'KeyH' || W.mode === 'ride' || e.ctrlKey || e.metaKey || e.target?.matches?.('input,textarea')) return false; if (ask) ask.go(); else if (em) halt(); else if (W.mods?.has?.('anim') !== false) show(); return true; }); offs.push(off1);
  // На маленьком экране боковые кнопки стоят в ряд: чуть сужаем, чтобы влезли все
  if (!document.getElementById('anBtn')) { const s = document.createElement('style'); s.id = 'anBtn'; s.textContent = '.mr .an-b svg{display:block;margin:auto}@media(max-height:700px) and (max-width:560px){.mr .mr-side{gap:4px;right:8px}.mr .mr-side .mr-b{width:min(44px,calc((100vw - 48px)/8))}}'; document.head.append(s); }
  const btn = document.createElement('button'); btn.className = 'mr-b mr-wo an-b'; btn.dataset.a = 'anim'; btn.title = 'Движения и танцы (H)'; btn.setAttribute('aria-label', 'Движения и танцы'); btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.500" r="2"/><path d="M4.500 5.500 9 9.500h5.500l4.500-5M9 9.500v5.500l-2.500 6M14.500 9.500 14 15l3.500 2-1 4.500M9 15h5"/></svg>'; btn.onclick = e => { e.stopPropagation(); ask ? ask.go() : em ? halt() : show(); }; for (const k of ['pointerdown', 'pointerup']) btn.addEventListener(k, e => e.stopPropagation()); (W.el.querySelector('.mr-side') || W.el).append(btn);
  const API = W.anim = { play, stop: halt, strike, wants, say, open: show, get now() { return em?.id || null; }, rig: (fig, who) => new Rig(fig, who), grip: gripOf, gest };
  let offT = W.on('tick', post); on(W, 'mods', () => { offT(); offT = W.on('tick', post); });
  API.off = () => { if (dead) return; halt(1); dead = true; offT(); for (const f of offs) f?.(); ask?.off?.(); panel?.close?.(); btn.remove(); if (P.press === press1) P.press = press0; if (Crowd.prototype.tick === C1) Crowd.prototype.tick = C0; if (tool) { if (walk.held === tool) walk.hold(null); tool.userData.free?.(); } const h = walk.held; if (h) { h.position.set(0, 0, 0); h.quaternion.identity(); } me?.off(); eyes?.off(); for (const r of rigs.values()) r.off(); rigs.clear(); hush(); delete W.anim; };
  if (['localhost', '127.0.0.1'].includes(location.hostname)) window.DKA = { API, get me() { return me; }, rigs, get em() { return em; } }; return API;
}
