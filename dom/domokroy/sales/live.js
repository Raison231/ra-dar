// Оживляет страницу покупателя: 3D с разборкой, план по этажам, выбор комплектации, заявка. live(корень, f, o) → { free }
import { money, prices, FILM } from './facts.js';
const SKIN = { house: ['clad', 'skin', 'insul', 'inner', 'cover', 'roof', 'finish'], cars: ['body'] };
export function live(root, f, o = {}) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)], T = o.prices || prices(f, o.sale?.markup ?? f.markup), ac = new AbortController(), on = (e, t, fn, x) => e?.addEventListener(t, fn, { signal: ac.signal, ...x }); let V, box, look = 'out', dead = false, slot = $('[data-slot=hero]'), ex = 0, prog = 1000;
  const pick = () => T.find(t => t.id === $('[name=sl-tier]:checked')?.value) || T.at(-1), ev = (n, v) => { try { if (!o.demo) window.DOMP?.ev?.(n, v); } catch { /* без аналитики */ } };
  // ---------- 3D ----------
  const plain = () => look !== 'site';
  let ST, flat = true, zoom = 1; const inBuild = () => slot.dataset.slot === 'build';
  function dress() { if (!V) return; if (plain()) ST.bare(V, f.kind, inBuild() || ex > .01); else ST.scene(V); V.sh.visible = plain(); V.layers(f.kind === 'cars' ? new Set(['man', ...(look === 'frame' ? SKIN.cars : [])]) : new Set(look === 'frame' ? SKIN[f.kind] || [] : [])); slot.classList.toggle('scene', !plain()); V.dirty = 1; }
  async function model() { const w = plain(); if (f.kind === 'house' && w !== flat) { flat = w; V.set(await f.make(w)); V.u.uT.value = V.want; } }
  async function start() {
    if (V || dead || !f.make) return; try {
      ST = await import('./stage.js'); const b = await f.make(true); if (dead) return; box = document.createElement('div'); box.className = 'sl-3d'; slot.append(box); const C = f.kind === 'cars' ? (await import('../ui/cars/view.js')).CarView : (await import('../ui/view3d.js')).View;
      V = new C(box); V.c.enableZoom = false; V.c.enablePan = false; V.r.domElement.style.touchAction = 'pan-y'; V.sh = ST.shadow(); V.s.add(V.sh); V.set(b); frame(); dress(); new ResizeObserver(() => { if (box.clientWidth && Math.abs(box.clientWidth / box.clientHeight - asp) > .03) frame(); }).observe(box); requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.add('on'); const i = $('[data-slot=hero] img'); if (i) { i.style.transition = 'opacity .5s'; i.style.opacity = 0; } })); setEx(ex);
    } catch (e) { console.warn('3D не открылось, остаётся картинка:', e?.message || e); $('.sl-stage .sl-pull')?.setAttribute('hidden', ''); $('.sl-stage .sl-seg')?.setAttribute('hidden', ''); }
  }
  let asp = 1; function frame() { asp = box.clientWidth / box.clientHeight; zoom = 1; if (plain()) ST.frame(V, f.kind, { under: inBuild() }); else V.fit(); setEx(ex); }
  // при разборке камера отъезжает, чтобы детали не уходили за край
  function setEx(v) { ex = v; if (!V) return; const z = 1 + v * (f.kind === 'cars' ? .55 : .75), t = V.c.target; if (plain()) { V.cam.position.sub(t).multiplyScalar(z / zoom).add(t); zoom = z; V.c.update(); } V.explode(v * (f.kind === 'cars' ? 1 : .6), 1); if (f.kind !== 'cars') V.sh.position.y = .001 - v * .72; dress(); }
  // ход стройки идёт по номеру детали: у этапа s.e доля деталей, которые к его концу уже стоят
  function setProg(v, touch, exact) { prog = v; const t = v / 1000; $$('.sl-steps li').forEach((l, i) => l.classList.toggle('on', (i ? f.steps[i - 1].e : 0) < t - 1e-6 || t > .999)); if (V && f.kind === 'house') { if (touch && ex) { setEx(0); const r = $('#sl-ex'); if (r) r.value = 0; } V.u.uK.value = exact ? 9000 : 60; V.play(t > .995 ? 1.06 : t + 1e-4); } }
  // одна сцена на всю страницу: переезжает в тот блок, который на экране
  const io = new IntersectionObserver(es => { for (const e of es) e.target._r = e.isIntersecting ? e.intersectionRatio : 0; const best = $$('.sl-slot').sort((a, b) => (b._r || 0) - (a._r || 0))[0]; if (best?._r > .3) { start(); if (best !== slot && box) move(best); } }, { threshold: [0, .15, .35, .6, .9] });
  function move(to) { const was = slot, im = document.createElement('img'); try { im.src = V.r.domElement.toDataURL('image/webp', .85); im.alt = ''; was.querySelectorAll('img').forEach(i => i.remove()); was.prepend(im); } catch { /* без кадра */ } was.classList.remove('scene'); to.querySelectorAll('img').forEach(i => i.remove()); to.append(box); slot = to; if (to.dataset.slot === 'build') { look = 'out'; seg(); setEx(0); const r = $('#sl-ex'); if (r) r.value = 0; setProg(prog); } else { V.u.uK.value = 22; V.play(2); } V.size(); model().then(() => { frame(); dress(); }); }
  const seg = () => $$('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === look));
  const go = () => { $$('.sl-slot').forEach(s => io.observe(s)); }; if (f.make) { 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 300); } else { $('.sl-stage .sl-pull')?.setAttribute('hidden', ''); $('.sl-stage .sl-seg')?.setAttribute('hidden', ''); }
  if (f.steps.length) setProg(1000);
  // ---------- управление ----------
  on(root, 'click', e => {
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); $('#' + g.dataset.go)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); if (g.dataset.go === 'zayavka') setTimeout(() => $('[name=contact]')?.focus({ preventScroll: true }), 700); return; }
    const l = e.target.closest('[data-look]'); if (l) { look = l.dataset.look; seg(); start(); if (V) model().then(() => { frame(); dress(); }); return; }
    const fl = e.target.closest('[data-floor]'); if (fl) { $$('[data-floor]').forEach(b => b.setAttribute('aria-pressed', b === fl)); $$('.sl-fl').forEach(d => d.hidden = d.dataset.f !== fl.dataset.floor); return; }
    const st = e.target.closest('[data-st]'); if (st) { const v = f.steps.find(s => s.k === +st.dataset.st).e * 1000; $('#sl-bx').value = v; setProg(v, 1, 1); }
  });
  // Ролик грузится только по нажатию: вторая 3D-сцена телефону заранее не нужна
  let pl = null; on($('[data-film]'), 'click', async e => {
    const b = e.currentTarget, h = b.parentNode, t = pick(); b.disabled = true; h.classList.add('wait'); ev('sale:film', f.kind); try {
      const [{ mountFilm }, P] = await Promise.all([import('../ui/film/index.js'), typeof o.project === 'function' ? o.project() : o.project]); if (dead) return; pl = mountFilm(h, { kind: f.kind, P, film: o.film?.film, tpl: FILM[f.kind].tpl, controls: true, muted: true, facts: { name: o.sale?.title || f.name, price: money(t.price, f.cur) } }); b.hidden = true; pl.play();
    } catch (x) { console.warn('Ролик не открылся:', x?.message || x); h.closest('.sl-fs').hidden = true; } });
  on(root, 'input', e => { if (e.target.id === 'sl-ex') { start(); setEx(e.target.value / 100); } if (e.target.id === 'sl-bx') setProg(+e.target.value, 1); });
  on(root, 'change', e => { if (e.target.name !== 'sl-tier') return; const t = pick(), s = money(t.price, f.cur); $('.sl-sum span').textContent = t.n; $('.sl-sum b').textContent = s; $('.sl-bar b').textContent = s; $('.sl-bar span').textContent = t.n; ev('sale:tier', t.id); });
  // «Другие проекты» тоже крутятся, если карточки уже собраны
  let more = null; if ($('.sl-roll [data-card3d]')) import('../ui/card3d/index.js').then(m => { if (!dead) more = m.watch($('.sl-roll')); }).catch(() => {});
  const bar = $('.sl-bar'), ord = $('.sl-order'), seen = new Set(), ob = new IntersectionObserver(es => { for (const e of es) seen[e.isIntersecting ? 'add' : 'delete'](e.target); bar.classList.toggle('off', !!seen.size); }, { threshold: .05 }), cta = $('.sl-cta .btn'); if (bar && ord) for (const x of [ord, cta]) if (x) ob.observe(x);
  // ---------- заявка ----------
  const pay = $('.sl-form') && !o.demo && o.item && !o.work ? window.DOMP?.coinField?.({ price: +pick().price || 0, cur: f.cur, item: o.item }) : null; if (pay) { $('.sl-form .sl-er').before(pay.el); on(root, 'change', e => { if (e.target.name === 'sl-tier') pay.set({ price: +pick().price || 0 }); }); }
  on($('.sl-form'), 'submit', async e => {
    e.preventDefault(); const q = e.currentTarget, er = $('.sl-er'), b = q.querySelector('.btn'), c = q.contact.value.trim(); er.textContent = ''; if (c.replace(/\s/g, '').length < 5) { er.textContent = 'Напишите телефон, Telegram или почту: без них вам не смогут ответить.'; q.contact.focus(); return; }
    if (o.demo) { er.textContent = 'Это предпросмотр: на опубликованной странице заявка уйдёт продавцу.'; return; }
    const t = pick(), text = [q.where?.value.trim() && 'Участок: ' + q.where.value.trim(), q.text.value.trim()].filter(Boolean).join('\n'); b.disabled = true; b.textContent = 'Отправляю'; try {
      if (!window.DOMP?.lead) throw new Error('Заявки пока не принимаются. Попробуйте чуть позже.'); await window.DOMP.lead({ item: o.item || f.kind + ':' + f.preset, title: `${o.sale?.title || f.name}, ${t.n.toLowerCase()}`, name: q.name.value.trim(), contact: c, text, price: Math.round(+t.price) || 0, work: o.work, page: o.page, site: q.site.value, ...pay?.value() });
      const d = document.createElement('div'); d.className = 'sl-done'; d.tabIndex = -1; d.innerHTML = '<h3>Заявка отправлена</h3><p></p>'; d.querySelector('p').textContent = `Продавец свяжется с вами: ${c}.`; q.replaceWith(d); d.focus();
    } catch (x) { er.textContent = x?.message || 'Не отправилось. Проверьте интернет и попробуйте ещё раз.'; b.disabled = false; b.textContent = 'Отправить заявку'; }
  });
  return { get view() { return V; }, free() { dead = true; more?.(); pl?.dispose(); ac.abort(); io.disconnect(); ob.disconnect(); try { V?.r.dispose(); V?.r.forceContextLoss?.(); } catch { /* сцена уже закрыта */ } box?.remove(); } };
}
