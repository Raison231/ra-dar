// Онлайн-мир на экране: вход и список миров, кто рядом и чем занят, чат, приглашение, роли. Договор: update-2027/online.md
import { worlds, join, linkOf, guestName, parseLink } from '../../engine/net/index.js';
import { openSheet } from '../shell.js';
import { Crowd } from './crowd.js';
import { css } from './css.js';
export { Crowd, parseLink, linkOf, worlds, join };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), D = () => window.DOMP, $ = (s, r = document) => r.querySelector(s);
const style = () => { if ($('#nw-css')) return; const s = document.createElement('style'); s.id = 'nw-css'; s.textContent = css; document.head.append(s); };
const ROLE = { owner: 'Хозяин', helper: 'Помощник', builder: 'Строитель', guest: 'Гость' }, plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
const ago = t => { const d = (Date.now() - t) / 6e4; return d < 2 ? 'только что' : d < 60 ? plural(Math.round(d), 'минуту', 'минуты', 'минут') + ' назад' : d < 1440 ? plural(Math.round(d / 60), 'час', 'часа', 'часов') + ' назад' : new Date(t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }); };
const SITE = 'https://ra-dar.club/dom/domokroy/#mir';

/* ---------- экран «Миры» ---------- */
export function openWorlds({ onEnter, onClose } = {}) {
  style(); const el = document.createElement('div'); el.className = 'nw'; el.innerHTML = '<div class="nw-in"><div class="nw-h"><h1>Миры</h1></div><p>Загружаю…</p></div>'; document.body.append(el); let L = null, places = [], pl = '', tpl = 'village', acc = 'link', busy = false, gone = false;
  const close = () => { if (gone) return; gone = true; el.remove(); removeEventListener('keydown', key); removeEventListener('domp-auth', load); }, key = e => { if (e.key === 'Escape' && onClose && !$('dialog[open]')) { close(); onClose(); } }; addEventListener('keydown', key); addEventListener('domp-auth', load);
  const enter = (id, k = '') => { close(); onEnter?.(id, k); }, err = m => { const p = $('.nw-e', el); if (p) { p.textContent = m; p.scrollIntoView({ block: 'nearest' }); } };
  const pic = w => w.cover || places.find(p => p.id === (w.place || w.meta?.place))?.pic || '', bg = u => u ? ` style="background-image:url('${esc(u)}')"` : '';
  const card = (w, own) => `<div class="nw-c"><button data-go="${esc(w.id)}"><span class="pic"${bg(pic(w))}></span><span class="tx"><b>${esc(w.name)}</b><small>${w.local ? 'Только на этом устройстве' : own ? (w.access === 'open' ? 'Виден всем' : w.access === 'link' ? 'По ссылке' : 'По приглашению') : esc(w.owner.name)}, ${ago(w.upd)}</small></span></button>${w.online ? `<span class="on">${plural(w.online, 'человек', 'человека', 'человек')} внутри</span>` : ''}${own ? `<button class="dots" data-more="${esc(w.id)}" aria-label="Действия с миром «${esc(w.name)}»">⋯</button>` : ''}</div>`;
  const sec = (h, l, own) => l?.length ? `<section><h2>${h}</h2><div class="nw-g">${l.map(w => card(w, own)).join('')}</div></section>` : '';
  const pr = (v, c) => `aria-pressed="${v === c}"`;
  function draw() {
    const on = worlds.on, me = L.me, last = $('.nw-i', el)?.value, mine = [...L.mine, ...L.local];
    el.innerHTML = `<div class="nw-in"><div class="nw-h"><h1>Миры</h1>${onClose ? '<button class="nw-b" data-x>Закрыть</button>' : ''}</div>
    ${!on ? `<p>Здесь мир хранится только на этом устройстве. Строить вместе с друзьями можно на сайте: <a href="${SITE}" target="_blank" rel="noopener">ra-dar.club</a>.</p>` : !me ? `<div class="nw-r"><p>Войдите, чтобы создать общий мир и позвать друзей. По ссылке друга можно зайти и без аккаунта.</p><button class="nw-b go" data-login>Войти</button></div>` : ''}
    ${sec('Мои миры', mine, 1)}${sec('Где я был', L.recent)}${sec('Открытые миры', L.open.filter(w => !mine.some(m => m.id === w.id)))}
    <section><h2>Новый мир</h2><div style="display:grid;gap:16px">${places.length ? `<div class="nw-p" role="group" aria-label="Место">${places.map(p => `<button data-pl="${esc(p.id)}" ${pr(p.id, pl)}><i${bg(p.pic)}></i><b>${esc(p.n)}</b></button>`).join('')}</div>` : ''}
    <div class="nw-s" role="group" aria-label="Что уже стоит">${[['village', 'Деревня'], ['town', 'Город'], ['farm', 'Ферма'], ['empty', 'Пустая земля']].map(([k, n]) => `<button data-tpl="${k}" ${pr(k, tpl)}>${n}</button>`).join('')}</div>
    <input class="nw-i" maxlength="60" placeholder="Название мира" aria-label="Название мира">
    ${on && me ? `<div class="nw-s" role="group" aria-label="Кто может войти">${[['link', 'Друзья по ссылке'], ['open', 'Все желающие'], ['private', 'Только по приглашению'], ['local', 'Играю один']].map(([k, n]) => `<button data-acc="${k}" ${pr(k, acc)}>${n}</button>`).join('')}</div>` : ''}
    <div class="nw-r"><button class="nw-b go" data-new>${on && me && acc !== 'local' ? 'Создать мир' : 'Играть одному'}</button></div><p class="nw-e" role="alert"></p>${on && me ? `<p>Администраторы платформы могут зайти в любой общий мир. <a href="${esc(D().root)}cabinet/#policy">Что мы храним</a></p>` : ''}</div></section></div>`; if (last) $('.nw-i', el).value = last;
  }
  async function load() { if (!places.length) try { places = (await import('../../engine/world/places.js')).PLACES; pl = places[0]?.id || ''; } catch { /* мир ещё не подключён */ } try { L = await worlds.list(); } catch (e) { L = { me: null, mine: [], recent: [], open: [], local: await worlds.local() }; if (!gone) { draw(); err(e.message); } return; } if (!gone) draw(); }
  async function make(btn) {
    if (busy) return; busy = true; btn.disabled = true; btn.textContent = 'Создаю…'; const name = $('.nw-i', el).value.trim();
    try { let f = { meta: { v: 1, place: pl }, objects: [] }; try { f = await (await import('../../engine/world/places.js')).fresh({ place: pl, tpl, seed: 1 + Math.floor(Math.random() * 1e6) }); } catch (e) { console.error(e); } const solo = !worlds.on || !L.me || acc === 'local', w = await worlds.create({ name: name || places.find(p => p.id === pl)?.n || 'Мой мир', ...f, local: solo, access: acc }); enter(w.id); }
    catch (e) { busy = false; draw(); err(e.message); }
  }
  function more(id) {
    const w = [...L.mine, ...L.local].find(x => x.id === id), s = openSheet(`<div class="nh-s"><h2>${esc(w.name)}</h2><div class="nw-r">${w.local && worlds.on && L.me ? '<button class="nw-b go" data-a="pub">Сделать общим</button>' : ''}${w.local ? '' : '<button class="nw-b" data-a="link">Скопировать ссылку</button>'}<button class="nw-b" data-a="copy">Сделать копию</button><button class="nw-b" data-a="del">Удалить</button></div><p class="nw-e" role="alert"></p></div>`, { label: w.name }); let sure = false;
    s.body.onclick = async e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; try { if (a === 'link') { await copy(linkOf(w)); b.textContent = 'Ссылка скопирована'; return; } if (a === 'del' && !sure) { sure = true; b.textContent = 'Точно удалить мир'; return; } b.disabled = true; if (a === 'del') await worlds.remove(id); if (a === 'copy') await worlds.copy(id, w.name + ', копия'); if (a === 'pub') await worlds.publish(id); s.close(); load(); } catch (x) { b.disabled = false; $('.nw-e', s.body).textContent = x.message; } };
  }
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !L) return; const d = b.dataset; if (d.go) enter(d.go); else if (d.more) more(d.more); else if ('x' in d) { close(); onClose(); } else if ('login' in d) D().goLogin('login'); else if ('new' in d) make(b); else for (const [k, set] of [['pl', v => pl = v], ['tpl', v => tpl = v], ['acc', v => acc = v]]) if (k in d) { set(d[k]); const x = $('.nw-p', el)?.scrollLeft; draw(); if (x) $('.nw-p', el).scrollLeft = x; } });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.nw-i')) make($('[data-new]', el)); }); load(); return { close };
}
const copy = async t => { try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; ($('dialog[open]') || document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); } };

/* Вход по номеру или ссылке: спросит имя у гостя, объяснит, если мир закрыт. → net или null, если человек передумал */
export async function enterWorld(id, key = '', opt = {}) {
  if (!id || id.startsWith('local')) return join(id || 'local', opt); style(); if (worlds.on && (D()?.user || guestName())) try { return await join(id, { key }); } catch (e) { return gate(id, key, e.message); } return gate(id, key);
}
let gateEnd = null;
function gate(id, key, msg = '') {
  return new Promise(ok => {
    gateEnd?.(null); const el = document.createElement('div'); el.className = 'nw'; document.body.append(el); let gone = false; const moved = () => { if (parseLink().id !== id) end(null); }, end = v => { if (gone) return v?.close?.(); gone = true; gateEnd = null; removeEventListener('hashchange', moved); el.remove(); ok(v); }; gateEnd = end; if (parseLink().id === id) addEventListener('hashchange', moved);
    const show = (w, m) => { el.innerHTML = `<form class="nw-one"><h1>${w ? esc(w.name) : 'Вход в мир'}</h1>${w ? `<p>Хозяин мира: ${esc(w.owner.name)}. ${w.online ? `Сейчас внутри ${plural(w.online, 'человек', 'человека', 'человек')}.` : 'Сейчас внутри никого.'}</p>` : ''}${!worlds.on ? `<p>Общие миры работают на сайте <a href="${SITE}-${esc(id)}">ra-dar.club</a>.</p>` : w ? `${D()?.user ? '' : `<label class="nw-l">Как вас зовут<input class="nw-i" maxlength="24" autocomplete="nickname" value="${esc(guestName())}"></label>`}<button class="nw-b go">Войти в мир</button>${D()?.user ? '' : '<button type="button" class="nw-b" data-login>У меня есть аккаунт</button>'}${w.access === 'open' ? '' : '<p class="nh-t">Игроки этого мира соединяются напрямую, чтобы видеть друг друга без задержки. Их устройства видят сетевые адреса друг друга.</p>'}` : ''}<p class="nw-e" role="alert">${esc(m)}</p><button type="button" class="nw-b" data-x>${w ? 'Не сейчас' : 'К списку миров'}</button></form>`; $('.nw-i', el)?.focus(); };
    show(null, msg); if (worlds.on && !/закрыт|удалили/.test(msg)) worlds.peek(id, key).then(w => show(w, msg), e => show(null, e.message));
    el.addEventListener('click', e => { if (e.target.closest('[data-x]')) end(null); if (e.target.closest('[data-login]')) D().goLogin('login'); });
    el.addEventListener('submit', async e => { e.preventDefault(); const i = $('.nw-i', el), n = i?.value.trim(), b = $('.go', el), E = $('.nw-e', el); if (i && !n) { E.textContent = 'Напишите имя, его увидят другие.'; return i.focus(); } if (i) guestName(n); b.disabled = true; b.textContent = 'Вхожу…'; try { end(await join(id, { key })); } catch (x) { b.disabled = false; b.textContent = 'Войти в мир'; E.textContent = x.message; } });
  });
}

/* ---------- поверх сцены ---------- */
export function mountNet(net, el, { toast } = {}) {
  style(); const ui = document.createElement('div'); ui.innerHTML = '<div class="nh-f" aria-live="polite"></div><div class="nh"></div><div class="nh-o" role="status" hidden></div>'; el.append(ui); const feed = $('.nh-f', ui), top = $('.nh', ui), st = $('.nh-o', ui), off = []; let sheet = null;
  const line = (who, t, ms = 7000) => { const p = document.createElement('p'); if (who) { const b = document.createElement('b'); b.textContent = who + ' '; p.append(b); } p.append(t); feed.append(p); while (feed.children.length > 4) feed.firstChild.remove(); setTimeout(() => { p.classList.add('out'); setTimeout(() => p.remove(), 500); }, ms); };
  const all = () => [net.me, ...net.players.values()], ini = p => esc([...p.name][0]?.toUpperCase() || '?');
  const bar = () => { const A = all(); top.innerHTML = net.world.local ? '' : `<button class="nh-w" aria-label="Кто в мире: ${A.length}">${A.slice(0, 5).map(p => `<i class="${p.away ? 'aw' : ''}" style="background:${esc(p.color)}">${ini(p)}</i>`).join('')}<span>${A.length}</span></button>${A.length < 2 ? '<button class="nh-a">Позвать друзей</button>' : ''}`; };
  const share = async b => { const u = linkOf(net.world), d = { title: net.world.name, text: `Заходи в мой мир «${net.world.name}»`, url: u }; if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } } await copy(u); if (b.isConnected) b.textContent = 'Ссылка скопирована'; (toast || (t => line('', t)))('Ссылка скопирована, отправьте её друзьям'); };
  const msgs = () => net.chat.map(m => `<p><b style="color:${esc(m.color)}">${esc(m.name)}</b> ${esc(m.t)}</p>`).join('') || '<p style="color:var(--mut)">Пока никто не писал.</p>';
  const sel = (k, v, L) => `<div class="nw-s" role="group">${L.map(([i, n]) => `<button data-set="${k}:${i}" aria-pressed="${i === v}">${n}</button>`).join('')}</div>`;
  const via = id => { const l = net.link(id); return !l ? '' : l.via === 'p2p' ? `связь напрямую, ${l.ms} мс` : `связь через сервер${l.ms ? `, ${l.ms} мс` : ''}`; };
  function people() {
    const own = net.can('manage'), help = net.can('meta'), w = net.world, rows = all().map(p => `<div class="nh-q"><i style="background:${esc(p.color)}">${ini(p)}</i><div><b>${esc(p.name)}${p === net.me ? ' (вы)' : ''}</b><small>${ROLE[p.role] || ''}${p.away ? ', не на связи' : p.doing?.t ? ', ' + esc(p.doing.t) : ''}</small>${p === net.me || p.away ? '' : `<small data-ms="${esc(p.id)}">${via(p.id)}</small>`}</div>${help && p !== net.me && p.role !== 'owner' && (own || p.role !== 'helper') ? `<select data-role="${esc(p.uid)}" aria-label="Роль: ${esc(p.name)}">${(own ? ['helper', 'builder', 'guest'] : ['builder', 'guest']).map(r => `<option value="${r}"${r === p.role ? ' selected' : ''}>${ROLE[r]}</option>`).join('')}<option value="ban">Закрыть вход</option></select>` : ''}</div>`).join('');
    return `<div class="nh-s"><h2>${esc(w.name)}</h2><button class="nw-b go" data-share>Позвать друзей</button><section><h3>Сейчас в мире</h3>${rows}${w.access === 'open' ? '<p class="nh-t">В мире для всех желающих связь идёт только через сервер.</p>' : net.players.size ? '<p class="nh-t">Чтобы видеть друг друга без задержки, игроки соединяются напрямую. При этом их устройства видят сетевые адреса друг друга.</p>' : ''}</section><section><h3>Чат</h3><div class="nh-m">${msgs()}</div><form class="nh-k" style="margin-top:10px"><input class="nw-i" maxlength="300" placeholder="Сообщение" aria-label="Сообщение"><button class="nw-b go">Отправить</button></form></section>${own ? `<section><h3>Кто может войти</h3>${sel('access', w.access, [['link', 'По ссылке'], ['open', 'Все желающие'], ['private', 'По приглашению']])}</section><section><h3>Гости по ссылке</h3>${sel('join', w.join, [['builder', 'Строят'], ['guest', 'Только смотрят']])}</section><section><h3>Чужие постройки</h3>${sel('edit', w.edit, [['all', 'Меняют все строители'], ['own', 'Меняет только автор']])}</section><section><button class="nw-b" data-ver>Вернуть прежний вид мира</button><div data-vers></div></section>` : ''}<p class="nw-e" role="alert"></p></div>`;
  }
  function open() {
    sheet = openSheet(people(), { label: 'Люди в мире', onClose: () => { sheet = null; clearInterval(tick); } }); const S = sheet, tick = setInterval(() => { for (const x of S.body.querySelectorAll('[data-ms]')) x.textContent = via(x.dataset.ms); }, 1000), B = S.body, bad = e => { const p = $('.nw-e', B); if (p) p.textContent = e.message; }, end = () => { const m = $('.nh-m', B); if (m) m.scrollTop = 1e6; }; end();
    const again = () => { if (sheet !== S) return; const t = $('.nh-k input', B), v = t?.value, f = document.activeElement === t; B.innerHTML = people(); end(); const n = $('.nh-k input', B); n.value = v || ''; if (f) n.focus(); }; S.again = again;
    B.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; if ('share' in b.dataset) return share(b); try { if (b.dataset.set) { const [k, v] = b.dataset.set.split(':'), r = await worlds.set(net.world.id, { [k]: v }); Object.assign(net.world, { access: r.access, join: r.join, edit: r.edit, key: r.key }); again(); }
      if ('ver' in b.dataset) { const l = await worlds.versions(net.world.id); $('[data-vers]', B).innerHTML = l.length ? l.map(v => `<div class="nh-q"><div><b>${new Date(v.at).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</b><small>${plural(v.n, 'предмет', 'предмета', 'предметов')}</small></div><button data-at="${v.at}">Вернуть</button></div>`).join('') : '<p style="margin-top:10px">Прежних версий пока нет. Они сохраняются сами, пока вы строите.</p>'; } if (b.dataset.at) { await worlds.restore(net.world.id, +b.dataset.at); S.close(); line('', 'Мир вернулся к прежнему виду'); } } catch (x) { bad(x); } });
    B.addEventListener('change', async e => { const u = e.target.dataset.role; if (u) try { await worlds.role(net.world.id, u, e.target.value); } catch (x) { bad(x); again(); } });
    B.addEventListener('submit', e => { e.preventDefault(); const i = $('input', e.target); net.say(i.value); i.value = ''; });
  }
  top.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.classList.contains('nh-a') ? share(b) : open(); });
  const re = () => { bar(); if (sheet && !/SELECT|INPUT/.test(document.activeElement?.tagName)) sheet.again(); }; off.push(net.on('join', p => { re(); line(p.name, 'теперь здесь'); }), net.on('leave', p => { re(); line(p.name, 'больше не в мире'); }), net.on('away', re), net.on('role', p => { re(); if (p === net.me) line('', 'Теперь вы ' + { owner: 'хозяин', helper: 'помощник', builder: 'строитель', guest: 'гость' }[p.role]); }), net.on('reset', re), net.on('world', re), net.on('doing', p => { if (p !== net.me && p.doing?.t) line(p.name, p.doing.t, 4000); if (sheet) re(); }),
    net.on('chat', m => { if (m.id !== net.me.id) line(m.name, m.t, 9000); if (sheet) sheet.again(); }), net.on('deny', e => line('', e.why)), net.on('status', (s, t) => { st.hidden = s === 'on'; st.textContent = s === 'off' ? t || 'Вы вышли из мира' : 'Связь пропала, возвращаю'; }));
  bar(); return { dispose() { for (const f of off) f(); sheet?.close(); ui.remove(); }, open, share, line };
}

/* ---------- подключение к живому миру W (mir.md) ---------- */
export function world(W) {
  const net = W.net, ui = mountNet(net, W.el, { toast: W.toast }); if (net.world.local) return { off: () => ui.dispose() };
  const crowd = new Crowd(W.scene, net, { node: id => W.node(id), seat: (id, n, o) => W.seat?.(id, n, o), hold: h => W.items?.hold ? W.items.hold(h) : null }), name = o => o?.n ? `«${o.n}»` : ({ house: 'дом', car: 'технику', item: 'предмет', mesh: 'модель', prop: 'декор', line: 'дорожку', area: 'площадку', gate: 'ворота', land: 'рельеф', vox: 'блоки', cell: 'новую землю' }[o?.k] || 'предмет'); let quiet = 0;
  /* что я делаю: само из правок и посадки в машину, модули могут сказать точнее через net.doing */
  const say = (k, id, t) => { net.doing({ k, id, t }); clearTimeout(quiet); quiet = setTimeout(() => { const s = net.seatOf(); net.doing(s ? { k: 'ride', id: s.id, t: 'едет' } : null); }, 5000); };
  const off = [net.on('object', e => { if (!e.mine) return; const o = e.obj; if ('held' in o && o.held === net.me.id) return; if (!e.old) say('build', e.id, (o.k === 'cell' ? 'открывает ' : o.k === 'vox' || o.k === 'land' ? 'меняет ' : 'ставит ') + name(o)); else if (o.k === 'vox') say('build', e.id, 'строит из блоков'); else if (o.a !== e.old.a) say('edit', e.id, 'дорабатывает ' + name(o)); else if (o.p !== e.old.p && W.mode === 'god' && net.me.doing?.k !== 'ride') say('edit', e.id, 'двигает ' + name(o)); }), net.on('remove', e => { if (e.by === net.me.id) say('edit', e.id, 'убирает ' + name(e.old)); }),
    net.on('seats', () => { const s = net.seatOf(); if (s && net.me.doing?.id !== s.id) { clearTimeout(quiet); net.doing({ k: 'ride', id: s.id, t: (s.seat ? 'едет пассажиром, ' : 'за рулём, ') + name(net.objects.get(s.id)) }); } else if (!s && net.me.doing?.k === 'ride') net.doing(null); }),
    W.on('tick', dt => { const m = W.me, s = { p: m.p, r: m.r, h: m.h || 0, m: W.mode, w: m.who || null, c: null }; if (W.mode === 'god') { const a = W.aim(400); if (a) s.c = a.p; } net.move(s); crowd.tick(dt, W.camera); })];
  return { off() { clearTimeout(quiet); for (const f of off) f(); crowd.dispose(); ui.dispose(); }, crowd, ui };
}
