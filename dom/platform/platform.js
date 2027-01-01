/* Платформа: аккаунт, баллы, проекты в аккаунте, маркетплейс, аналитика. Подключать обычным скриптом после services.js и до скриптов приложения.
   Договор: /mnt/project-files/update-2027/platform-accounts.md. На claude.ai и без сервера ничего не ломает: DOMP.on === false. */
(function () {
  'use strict';
  if (window.DOMP) return;
  const L = localStorageSafe(), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), on = LOCAL || /(^|\.)ra-dar\.club$/.test(location.hostname);
  const API = LOCAL ? L.get('dom.api') || 'http://127.0.0.1:8790' : 'https://api.ra-dar.club', ROOT = new URL('../', document.currentScript.src).href, KEY = 'domokroy.v1';
  const RULES = 2; /* номер правил «Что мы храним»; растёт вместе с dom-server.js, когда меняется, кто что видит */
  function localStorageSafe() { return { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { /* закрыто */ } } }; }
  const J = (k, d) => { try { return JSON.parse(L.get(k)) ?? d; } catch { return d; } }, rnd = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  let ses = J('dom.s', null); if (ses && !(ses.token && ses.user)) ses = null;

  /* ---------- посетитель ---------- */
  let isnew = 0, vid = L.get('dom.vid'); if (!vid) { vid = rnd(); L.set('dom.vid', vid); isnew = 1; }
  const SS = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* закрыто */ } } };
  let sid = SS.get('dom.sid'); if (!sid || Date.now() - +(SS.get('dom.sl') || 0) > 18e5) { sid = rnd(); SS.set('dom.sid', sid); } SS.set('dom.sl', Date.now());

  async function call(method, path, data, { timeout = 15000, blob } = {}) {
    if (!on) throw Object.assign(new Error('Аккаунты работают на сайте ra-dar.club/dom'), { status: 0 });
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout), h = { 'X-Dom-Vid': vid, 'X-Dom-Sid': sid }; if (ses) h.Authorization = 'Bearer ' + ses.token;
    let b; if (data) { b = JSON.stringify(data); h['Content-Type'] = 'application/json'; if (b.length > 2e4 && window.CompressionStream) { b = await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); h['Content-Encoding'] = 'gzip'; } }
    let r; try { r = await fetch(API + '/api/dom' + path, { method, headers: h, body: b, signal: ctl.signal }); } catch { throw Object.assign(new Error('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.'), { status: 0 }); } finally { clearTimeout(t); }
    if (blob && r.ok) return r.blob(); const j = await r.json().catch(() => ({})); if (!r.ok) { if (r.status === 401 && ses && !path.startsWith('/auth')) setSes(null); throw Object.assign(new Error(j.error || 'Сервер ответил ошибкой ' + r.status), { status: r.status, x: j }); }
    if (ses && j && typeof j.balance === 'number' && j.balance !== ses.user.balance) { ses.user.balance = j.balance; L.set('dom.s', JSON.stringify(ses)); tell(); } return j;
  }
  const tell = () => dispatchEvent(new CustomEvent('domp-auth', { detail: DOMP.user }));
  function setSes(s) { ses = s; s ? L.set('dom.s', JSON.stringify(s)) : L.del('dom.s'); owner(); tell(); }

  /* ---------- проекты браузера принадлежат тому, кто вошёл: чужие не смешиваются ---------- */
  const mine = () => J(KEY, []).filter(p => p && p.id && p.data), put = l => L.set(KEY, JSON.stringify(l));
  function owner() {
    const was = L.get('dom.own') || '', now = ses ? String(ses.user.id) : ''; if (was === now) return;
    if (was) { L.set(KEY + '.u' + was, JSON.stringify(mine())); put(now ? J(KEY + '.u' + now, []) : J(KEY + '.guest', [])); } // вышли или сменили аккаунт
    else if (now) { const m = new Map(J(KEY + '.u' + now, []).map(p => [p.id, p])); for (const p of mine()) if (!m.has(p.id) || m.get(p.id).at < p.at) m.set(p.id, p); put([...m.values()]); } // гость вошёл: его проекты переходят в аккаунт
    L.set('dom.own', now);
  }
  if (on) owner();
  const buried = gone => { const g = new Map(gone.map(x => [x.id, x.at])), l = mine(), k = l.filter(p => !(g.get(p.id) >= (p.at || 0))); if (k.length !== l.length) put(k); };
  if (on && ses) buried(J('dom.gone', []));

  const kindOf = d => ['items', 'cars', 'interior'].includes(d && d.kind) ? d.kind : 'house';
  const projects = {
    list: async () => { const r = await call('GET', '/projects'); L.set('dom.gone', JSON.stringify(r.gone)); buried(r.gone); return r; },
    get: id => call('GET', '/projects/' + encodeURIComponent(id)), remove: async id => { await call('DELETE', '/projects/' + encodeURIComponent(id)); put(mine().filter(p => p.id !== id)); },
    save: (id, p) => call('PUT', '/projects/' + encodeURIComponent(id), { name: p.name, kind: p.kind || kindOf(p.data), at: p.at || Date.now(), data: p.data, cover: p.cover }, { timeout: 40000 }),
    cover: id => call('GET', '/projects/' + encodeURIComponent(id) + '/cover', null, { blob: true }),
    versions: async id => (await call('GET', '/projects/' + encodeURIComponent(id) + '/versions')).list, trash: async () => (await call('GET', '/trash')).list,
    async restore(id, v) { await call('POST', '/projects/' + encodeURIComponent(id) + '/restore', { v }); const p = await projects.get(id); L.set('dom.gone', JSON.stringify(J('dom.gone', []).filter(x => x.id !== id))); put([...mine().filter(x => x.id !== id), { id, name: p.name, at: p.at, data: p.data }]); return p; },
    /* отправить в аккаунт всё, что новее в этом браузере */
    async sync() { const r = await projects.list(), at = new Map(r.list.map(p => [p.id, p.at])); let sent = 0, left = 0; for (const p of mine()) if (!(at.get(p.id) >= (p.at || 0))) try { await projects.save(p.id, { name: p.name, at: p.at, data: p.data }); sent++; } catch (e) { left++; if (e.status === 0) throw e; } return { sent, left }; }
  };

  /* ---------- снимок сцены: самая большая картинка на экране, 960×720 ---------- */
  function shot() {
    let c = null, s = 0; document.querySelectorAll('canvas').forEach(x => { const r = x.getBoundingClientRect(), a = r.width * r.height; if (a > s && x.checkVisibility?.() !== false) { s = a; c = x; } }); if (!c || s < 2e4) return null;
    try { const o = document.createElement('canvas'), W = o.width = 960, H = o.height = 720, k = Math.max(W / c.width, H / c.height), g = o.getContext('2d'); g.drawImage(c, (W - c.width * k) / 2, (H - c.height * k) / 2, c.width * k, c.height * k);
      const d = g.getImageData(0, 0, W, H).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4 * 1511) { const v = d[i + 3] ? (d[i] + d[i + 1] + d[i + 2]) / 3 : 0; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo < 12) return null;
      let u = o.toDataURL('image/webp', .82); if (!u.startsWith('data:image/webp')) u = o.toDataURL('image/jpeg', .84); return u.length < 540000 ? u : o.toDataURL('image/jpeg', .6); } catch { return null; }
  }
  /* ---------- приложение хранит проекты через window.claude.use('db'): подставляем аккаунт ---------- */
  const SHOT = new Map(), LAST = new Map(); let warned = false;
  /* сначала уходит сам проект, снимок досылается следом: пока модель собирается по деталям (data-assembling), снимать рано */
  async function cover(id, v) { const t = Date.now(); while (document.documentElement.dataset.assembling && Date.now() - t < 20000) await new Promise(r => setTimeout(r, 300)); if (!ses || LAST.get(id) !== v.at) return SHOT.delete(id); const c = shot(); if (!c) return SHOT.delete(id); await projects.save(id, { name: v.name, at: v.at, data: JSON.parse(v.json), cover: c }).catch(() => SHOT.delete(id)); }
  const db = { collection: () => ({
    async get() { const r = await projects.list(), m = new Map(mine().map(p => [p.id, p])), docs = []; for (const p of r.list) { const l = m.get(p.id); try { const d = l && (l.at || 0) >= p.at ? l.data : (await projects.get(p.id)).data; docs.push({ id: p.id, data: () => ({ name: p.name, at: p.at, json: JSON.stringify(d) }) }); } catch { /* этот проект откроется в следующий раз */ } } return { docs }; },
    doc: id => ({
      async set(v) { LAST.set(id, v.at); const fresh = Date.now() - v.at < 6000 && Date.now() - (SHOT.get(id) || 0) > 20000; if (fresh) SHOT.set(id, Date.now());
        try { const r = await projects.save(id, { name: v.name, at: v.at, data: JSON.parse(v.json) }); if (fresh) setTimeout(cover, 1200, id, v); return r; } catch (e) { if (e.status === 402 && !warned) { warned = true; note(`${e.message}. Проект сохранён только в этом браузере, место добавляется в кабинете.`); } throw e; } },
      delete: () => projects.remove(id) }) }) };
  if (on) { const c = window.claude || (window.claude = { use: async () => null }), u = c.use.bind(c); c.use = async n => ses && n === 'db' ? db : ses && n === 'user' ? { id: async () => String(ses.user.id) } : u(n); }

  /* что не ушло в аккаунт (не было связи, закрыли вкладку), уходит само при следующем открытии и когда связь вернулась */
  const resend = () => { if (ses && mine().length) projects.sync().catch(() => {}); };
  if (on) { addEventListener('load', () => setTimeout(resend, 4000)); addEventListener('online', resend); }

  /* ---------- документы режимов, файлы, заявки ---------- */
  const abs = x => x && x.cover ? { ...x, cover: API + x.cover } : x, E = encodeURIComponent;
  const docs = kind => { const P = '/docs/' + E(kind); return { list: async () => (await call('GET', P)).list.map(abs), get: id => call('GET', P + '/' + E(id)), save: (id, d) => call('PUT', P + '/' + E(id), d, { timeout: 40000 }), remove: id => call('DELETE', P + '/' + E(id)) }; };
  const media = {
    async upload(blob, { name = blob.name || '', onProgress } = {}) {
      const { id, chunk } = await call('POST', '/media', { name, type: blob.type, size: blob.size }); let got = 0, bad = 0;
      for (;;) { let r; try { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 120000); try { r = await fetch(`${API}/api/dom/media/${id}?off=${got}`, { method: 'PUT', headers: { Authorization: 'Bearer ' + (ses ? ses.token : ''), 'Content-Type': 'application/octet-stream' }, body: blob.slice(got, got + chunk), signal: ctl.signal }); } finally { clearTimeout(t); } } catch { r = null; }
        const j = r && await r.json().catch(() => ({})); if (!r || r.status >= 500 || r.status === 409) { if (++bad > 5) throw new Error('Файл не загрузился: нет связи с сервером'); await new Promise(k => setTimeout(k, 800 * bad)); continue; }
        if (!r.ok) throw new Error(j.error || 'Файл не загрузился'); bad = 0; got = j.got; onProgress?.(got / blob.size); if (j.done) return { id: j.id, url: API + j.url, type: j.type, size: j.size }; } },
    list: async () => (await call('GET', '/media')).list.map(x => ({ ...x, url: API + x.url })), remove: id => call('DELETE', '/media/' + E(id))
  };

  /* готовые модели GLB для игры Weekend и карты; повтор с тем же src заменяет модель */
  const models = {
    async save({ glb, far, cover, ...d }) { const bin = x => x.type === 'model/gltf-binary' ? x : new Blob([x], { type: 'model/gltf-binary' }), fr = far ? (await media.upload(bin(far), { name: 'far.glb' })).id : undefined, f = glb.type === 'model/gltf-binary' ? glb : new Blob([glb], { type: 'model/gltf-binary' }), m = await media.upload(f, { name: (d.name || 'model') + '.glb', onProgress: d.onProgress }); delete d.onProgress; return call('POST', '/models', { ...d, media: m.id, far: fr, cover }, { timeout: 40000 }); },
    list: async () => (await call('GET', '/models')).list, lib: async () => (await call('GET', '/models/lib')).list, remove: id => call('DELETE', '/models/' + E(id))
  };
  /* единый аккаунт с Weekend: согласие человек даёт на сайте игры, state не даёт подсунуть чужой вход */
  const weekend = {
    start(next = '') { const state = Array.from(crypto.getRandomValues(new Uint8Array(18)), x => x.toString(16).padStart(2, '0')).join(''); L.set('dom.wk', JSON.stringify({ state, at: Date.now(), next })); location.href = (LOCAL && L.get('dom.wkpage') || 'https://weeekend.me/connect/dom') + '?state=' + state; },
    async back(code, state) { const s = J('dom.wk', null); L.del('dom.wk'); if (!s || s.state !== state || Date.now() - s.at > 18e5) throw new Error('Вход через Weekend начат в другом окне. Нажмите кнопку ещё раз.'); const r = await call('POST', '/wk/login', { code }); if (r.token) setSes({ token: r.token, user: r.user }); return { ...r, next: s.next }; },
    async finish(d) { const r = await call('POST', '/wk/finish', { ...d, rules: RULES }); if (r.token) setSes({ token: r.token, user: r.user }); return r; }, off: () => call('DELETE', '/wk/link')
  };

  /* ---------- маркетплейс ---------- */
  const fix = w => ({ ...w, cover: API + w.cover, glb: w.glb ? API + w.glb : null, ...(w.alt ? { alt: { ...w.alt, cover: API + w.alt.cover, glb: w.alt.glb ? API + w.alt.glb : null } } : {}), url: ROOT + 'market/#w' + w.id });
  const num = n => Number(n || 0).toLocaleString('ru-RU'), pl = (n, a) => { n = Math.abs(n); const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a[0] : d > 1 && d < 5 && (h < 12 || h > 14) ? a[1] : a[2]; };
  const K3 = k => k === 'interior' ? 'house' : k, KINDS = ['house', 'items', 'cars', 'interior'];
  /* лёгкая модель работы для лент, мира и игры: дольше 25 секунд не ждём */
  async function modelOf(kind, data, name) { try { const r = await Promise.race([import(ROOT + 'domokroy/engine/assets/export.js').then(m => m.exportModel(K3(kind), data, { name, levels: ['near'] })), new Promise(k => setTimeout(k, 25000))]); if (!r) return {}; const e = r.extras || {}; return { glb: new Blob([r.near.glb], { type: 'model/gltf-binary' }), model: { size: r.size, tris: r.near.tris, ride: e.ride, seats: e.seats, seat: e.seat } }; } catch { return {}; } }

  /* ---------- общий поток: бесплатные работы всех людей и платные, которые человек уже взял (valuta.md) ---------- */
  const thing = w => ({ id: w.id, name: w.title, kind: w.kind, cover: w.cover, glb: w.glb, size: w.size || null, tris: w.tris || null, ride: w.ride || null, seats: w.seats || null, seat: w.seat || null, author: w.author, rating: w.rating, price: w.price, mine: !!w.mine });
  const flow = {
    async list({ q, kind, offset, sort, limit } = {}) { const r = await DOMP.page({ free: 1, q, kind, offset, sort, limit }); return { list: r.list.map(thing), next: r.next }; },
    async use(id) { const r = await DOMP.take(id); return { id: r.id, kind: r.kind, name: r.title, author: r.author, data: r.data }; },
    async put(p) { if (!ses) throw new Error('Войдите в аккаунт, чтобы поделиться'); let cover = p.cover; if (!cover) cover = await import(ROOT + 'domokroy/ui/card3d/index.js').then(m => m.shot({ kind: K3(p.kind), data: p.data }, { w: 960, h: 720 })).catch(() => null) || shot(); return thing(await DOMP.publish({ id: p.id, title: String(p.name || '').trim().length < 3 ? 'Моя вещь' : p.name, kind: p.kind, data: p.data, descr: p.descr || '', price: 0, cover, ...(p.glb ? { glb: p.glb, model: p.model } : await modelOf(p.kind, p.data, p.name)) })); },
    off: id => call('POST', '/works/' + +id + '/off')
  };
  function flowPick({ kind = '', title = 'Общий поток', onPick } = {}) {
    if (!on) return note('Общий поток работает на сайте ra-dar.club/dom'); css(); const d = document.createElement('dialog'); d.className = 'domp domp-f'; d.setAttribute('aria-label', title); let q = '', next = 0, run = 0;
    d.innerHTML = `<div class="h"><h2>${esc(title)}</h2><button type="button" class="cl" aria-label="Закрыть">✕</button><input type="search" placeholder="Найти дом, машину, предмет" aria-label="Поиск"><div class="k">${[['', 'Всё'], ...KINDS.map(k => [k, DOMP.KINDS[k]])].map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join('')}</div></div><div class="g"></div><p class="er" role="alert"></p><button type="button" class="more" hidden>Показать ещё</button>`;
    const g = d.querySelector('.g'), er = d.querySelector('.er'), more = d.querySelector('.more'), $ = s => d.querySelector(s);
    const load = async add => { const my = ++run; er.textContent = ''; if (!add) { g.innerHTML = '<i></i><i></i><i></i><i></i>'; d.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === kind)); } try { const r = await flow.list({ q, kind, offset: add ? next : 0 }); if (my !== run) return; const h = r.list.map(w => `<button type="button" data-id="${w.id}"><img src="${esc(w.cover)}" alt="" loading="lazy"><b>${esc(w.name)}</b><small>${esc(w.author.name)}</small></button>`).join(''); if (add) g.insertAdjacentHTML('beforeend', h); else g.innerHTML = h || '<p>Здесь пока пусто. Опубликуйте свою работу, и она появится у всех.</p>'; next = r.next; more.hidden = !next; } catch (e) { if (my === run) { if (!add) g.innerHTML = ''; er.textContent = e.message; } } };
    let t; $('input').oninput = e => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); load(); }, 250); }; d.addEventListener('keydown', e => e.stopPropagation()); more.onclick = () => load(1); $('.cl').onclick = () => d.close(); d.onclose = () => d.remove();
    d.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; if ('k' in b.dataset) { kind = b.dataset.k; return load(); } if (!b.dataset.id || d.dataset.busy) return; d.dataset.busy = 1; b.style.opacity = .5; try { const x = await flow.use(b.dataset.id); d.close(); await onPick?.(x); } catch (x) { er.textContent = x.message; } finally { b.style.opacity = ''; delete d.dataset.busy; } });
    document.body.append(d); d.showModal(); load(); return d;
  }

  /* ---------- венцы: оплата части заказа. Считает и списывает сервер, здесь только показ ---------- */
  const SYM = { RUB: '₽', GEL: '₾', BYN: 'Br', USD: '$' }, codeOf = c => SYM[c] ? c : Object.keys(SYM).find(k => SYM[k] === c) || '';
  function coinField({ price = 0, cur, item = '', work } = {}) {
    const el = document.createElement('label'), box = document.createElement('input'), tx = document.createElement('span'); let c = null, v = null; el.hidden = true; el.style.cssText = 'display:flex;gap:10px;align-items:center;cursor:pointer'; box.type = 'checkbox'; box.style.cssText = 'width:20px;height:20px;min-height:20px;flex:none;margin:0'; el.append(box, tx);
    const draw = () => { const k = codeOf(cur), per = c && c.per[k], have = ses && ses.user.coins; v = null; if (per && have && price > 0 && !/^(page|work):/.test(item)) { const off = Math.min(Math.floor(Math.round(price) * Math.min(c.part, 100) / 100), Math.floor(have * per / 1e4)); if (off > 0) v = { off, coins: Math.ceil(off * 1e4 / per), cur: k }; } el.style.display = v ? 'flex' : 'none'; el.hidden = !v; if (v) tx.textContent = `Оплатить часть: минус ${num(v.off)} ${SYM[k]} за ${num(v.coins)} ${pl(v.coins, c.words)}. На счёте ${num(have)}.`; };
    el.style.display = 'none'; if (on && ses && !work) Promise.all([DOMP.info(), DOMP.me()]).then(([i]) => { c = i.coin || null; draw(); }).catch(() => {});
    return { el, set(o) { if ('price' in o) price = o.price; if ('cur' in o) cur = o.cur; if ('item' in o) item = o.item; draw(); }, value: () => v && box.checked ? { coins: v.coins, cur: v.cur } : {} };
  }
  const PAGE = { house: 'dom', items: 'predmet', cars: 'cars-konstruktor', interior: 'obust' };
  const DOMP = window.DOMP = {
    learnNotice: true, /* решение Maksim 01.01.2027; держать только вместе с текстом про обучение в окнах публикации и в «Что мы храним» */
    on, root: ROOT, api: API, call, projects, shot, KINDS: { house: 'Дома', items: 'Предметы', cars: 'Техника', interior: 'Обустройство' },
    get user() { return ses ? ses.user : null; },
    async info() { if (!on) return { on: false }; try { return await call('GET', '/info', null, { timeout: 7000 }); } catch { return { on: false }; } },
    async page(o = {}) { const q = new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '')), r = await call('GET', '/feed?' + q); return { ...r, list: r.list.map(fix) }; },
    async feed(o) { if (!on) return []; try { return (await DOMP.page(o)).list; } catch { return []; } },
    work: async id => fix(await call('GET', '/works/' + +id)), 
    /* glb: Blob объёмной модели для показа. Не загрузилась, работа публикуется с картинкой */
    async publish(p) { const up = async b => { try { return b instanceof Blob ? (await media.upload(b.type === 'model/gltf-binary' ? b : new Blob([b], { type: 'model/gltf-binary' }), { name: 'work.glb' })).id : undefined; } catch { return undefined; } }, d = { ...p }; d.glb = await up(p.glb); if (!d.glb) delete d.model; if (p.alt) d.alt = { ...p.alt, glb: await up(p.alt.glb) }; return fix(await call('POST', '/works', d, { timeout: 40000 })); },
    signals: async () => (await call('GET', '/signals')).list, BY: { engine: 'Движок', ai: 'Нейросеть' },
    take: (id, alt) => call('POST', '/works/' + +id + '/take' + (alt ? '?alt=1' : ''), null, { timeout: 40000 }),
    /* взять работу и открыть её в конструкторе своим новым проектом */
    async open(id, alt) { const w = await DOMP.take(id, alt), p = { id: 'w' + w.id + Date.now().toString(36), name: w.title, at: Date.now(), data: { ...w.data, name: w.title } }; if (w.kind === 'items' || w.kind === 'cars') p.data.kind = w.kind; if (!put([...mine(), p])) throw new Error('В браузере закончилось место для проектов. Удалите старые.'); location.href = ROOT + 'domokroy/#' + (PAGE[w.kind] || 'dom'); },
    flow, flowPick, modelOf, coinField, coins: () => call('GET', '/coins'), rules: () => call('POST', '/me/rules', { rules: RULES }),
    docs, media, models, weekend, openDoc: async (kind, login, id) => abs(await call('GET', `/open/${E(kind)}/${E(login)}/${E(id)}`)),
    lead: d => call('POST', '/leads', { page: location.pathname, ...d }), workData: async id => fix(await call('GET', '/works/' + +id + '/data', null, { timeout: 40000 })),
    async auth(kind, d) { const r = await call('POST', '/auth/' + kind, { ...d, rules: RULES }); if (r.token) setSes({ token: r.token, user: r.user }); return r.user || r; },
    async me() { if (!ses) return null; const m = await call('GET', '/me'), { log, ...u } = m; ses.user = u; L.set('dom.s', JSON.stringify(ses)); tell(); return m; },
    async logout() { let left = 0; try { left = (await projects.sync()).left; } catch { left = -1; } await call('POST', '/auth/logout').catch(() => {}); setSes(null); return left; },
    forget() { const id = ses && ses.user.id; setSes(null); L.del(KEY + '.u' + id); L.del('dom.gone'); },
    goLogin(k = 'login') { location.href = ROOT + 'cabinet/?next=' + encodeURIComponent(location.href.replace(ROOT, '')) + '#' + k; },
    ev, publishDialog
  };

  /* нейросеть игрока: выбор между нейросетью игры и своим ключом (neyroset.md) */
  if (on && !/\/dom\/admin\//.test(location.pathname)) { const s = document.createElement('script'); s.src = ROOT + 'platform/ai.js'; document.head.append(s); }

  /* ---------- окно публикации из приложения ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function css() { if (document.getElementById('domp-css')) return; const s = document.createElement('style'); s.id = 'domp-css'; s.textContent = `.domp{border:0;border-radius:18px;padding:0;width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;background:light-dark(#fff,#1f2824);color:light-dark(#17211d,#eef1ea);font:16px/1.45 Onest,system-ui,sans-serif;box-shadow:0 30px 80px #0007}.domp[open]{animation:dompI .35s cubic-bezier(.2,.9,.3,1)}@keyframes dompI{from{opacity:0;translate:0 24px}}.domp::backdrop{background:#0009}.domp form{display:grid;gap:14px;padding:20px}.domp h2{margin:0;font-size:23px;line-height:1.15}.domp p{margin:0}.domp img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;background:#8882}.domp label{display:grid;gap:5px;font-size:14px}.domp input,.domp textarea{width:100%;min-height:46px;padding:10px 12px;border:1px solid light-dark(#c9cec6,#46534c);border-radius:10px;background:none;color:inherit;font:16px/1.4 inherit;font-family:inherit}.domp .r{display:flex;gap:10px}.domp button{min-height:48px;padding:0 18px;border:0;border-radius:10px;font:600 16px Onest,system-ui,sans-serif;cursor:pointer;color:inherit;background:light-dark(#f0f0ea,#2b3631)}.domp button.go{flex:1;background:#cf3518;color:#fff}.domp button:disabled{opacity:.55}.domp .er{color:light-dark(#b52a10,#ff8a70)}.domp-n{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));translate:-50% 0;z-index:9999;max-width:min(440px,calc(100vw - 24px));padding:12px 16px;border-radius:12px;background:#17211d;color:#eef1ea;font:15px/1.4 Onest,system-ui,sans-serif;box-shadow:0 10px 30px #0006}.domp-f{width:min(760px,calc(100vw - 24px));height:min(820px,calc(100dvh - 24px))}.domp-f .h{position:sticky;top:0;z-index:2;display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;padding:18px 18px 12px;background:light-dark(#fff,#1f2824)}.domp-f .h input,.domp-f .k{grid-column:1/-1}.domp-f .k{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}.domp-f .k button{min-height:44px;flex:none;border-radius:99px;font-size:15px}.domp-f .k [aria-pressed=true]{background:light-dark(#17211d,#eef1ea);color:light-dark(#fff,#17211d)}.domp-f .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px 12px;padding:6px 18px 18px}.domp-f .g button{display:grid;gap:3px;padding:0;background:none;text-align:left;font-size:15px;align-content:start}.domp-f .g small{font-weight:400;font-size:14px;opacity:.7}.domp-f .g i{aspect-ratio:4/3;border-radius:12px;background:#8882}.domp-f .g p{grid-column:1/-1}.domp-f .er{padding:0 18px}.domp-f .more{margin:0 18px 18px}@media(prefers-reduced-motion:reduce){.domp[open]{animation:none}}`; document.head.append(s); }
  function note(t) { css(); const d = document.createElement('div'); d.className = 'domp-n'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 6000); }
  const here = () => { const h = location.hash.slice(1); return h.startsWith('cars') ? 'cars' : h.startsWith('predmet') ? 'items' : h.startsWith('obust') ? 'interior' : 'house'; };
  /* p: {id, title, kind, data, cover}; без него берём последний изменённый проект открытого режима */
  function publishDialog(p) {
    if (!on) return note('Маркетплейс работает на сайте ra-dar.club/dom'); if (!ses) return DOMP.goLogin('register');
    if (!p) { const k = here(), l = mine().filter(x => kindOf(x.data) === (k === 'interior' ? 'house' : k)).sort((a, b) => b.at - a.at)[0]; if (!l) return note('Сначала измените проект, чтобы он сохранился'); p = { id: l.id, title: l.name, kind: k, data: l.data }; }
    if (!p.by && window.DKV?.split) try { const r = window.DKV.split(p.data); p = { ...p, data: r.data }; } catch { /* лишнее уберёт сервер */ }
    css(); let cover = p.cover || shot(), own = false; const d = document.createElement('dialog'); d.className = 'domp'; d.setAttribute('aria-label', 'Публикация');
    d.innerHTML = `<form method="dialog"><h2>Показать в маркетплейсе</h2><img alt="Обложка работы" ${cover ? `src="${cover}"` : 'hidden'}><label>Другая картинка<input type="file" accept="image/*"></label><label>Название<input name="t" required minlength="3" maxlength="80" value="${esc(p.title)}"></label><label>Коротко о работе<textarea name="d" rows="3" maxlength="600"></textarea></label><label>Цена в баллах, 0 значит бесплатно<input name="p" type="number" inputmode="numeric" min="0" max="1000" value="0"></label>${p.alt ? `<label style="display:flex;align-items:center;gap:10px"><input name="two" type="checkbox" checked style="width:20px;min-height:20px">Показать оба варианта, «${DOMP.BY[p.by] || DOMP.BY.engine}» и «${DOMP.BY[p.alt.by] || DOMP.BY.ai}»</label>` : ''}<p>Работу увидят все. Другие смогут открыть копию, изменить её под себя и ставить в своих домах и мирах, ваш проект не поменяется.</p><p>На бесплатных работах учится движок: он берёт планировку и отделку, без имени и текста автора. Снимете работу, и она перестанет учить.</p><p class="er" role="alert"></p><div class="r"><button type="button" class="x">Отмена</button><button class="go">Опубликовать</button></div></form>`;
    const f = d.querySelector('form'), im = d.querySelector('img'), er = d.querySelector('.er'), go = d.querySelector('.go'); d.addEventListener('keydown', e => e.stopPropagation());
    d.querySelector('[type=file]').onchange = async e => { try { own = true; cover = await DOMP.shrink(e.target.files[0]); im.src = cover; im.hidden = false; } catch { er.textContent = 'Картинка не открылась, выберите другую'; } };
    /* обложка в красивом месте, если человек не выбрал свою */
    if (!p.cover) import(ROOT + 'domokroy/ui/card3d/index.js').then(m => m.shot({ kind: p.kind === 'interior' ? 'house' : p.kind, data: p.data }, { w: 960, h: 720 })).then(u => { if (!own && d.open && /^data:image\//.test(u) && u.length < 540000) { cover = u; im.src = u; im.hidden = false; } }).catch(() => {});
    d.querySelector('.x').onclick = () => d.close(); d.onclose = () => d.remove();
    f.onsubmit = async e => { e.preventDefault(); if (!cover) return er.textContent = 'Добавьте картинку работы'; go.disabled = true; er.textContent = ''; try { go.textContent = 'Готовлю 3D…'; const M = p.glb ? { glb: p.glb, model: p.model } : await modelOf(p.kind, p.data, p.title); go.textContent = 'Публикую…'; const w = await DOMP.publish({ ...M, id: p.id, title: f.t.value, descr: f.d.value, price: +f.p.value || 0, kind: p.kind, data: p.data, cover, ...(p.by ? { by: p.by, alt: f.two && !f.two.checked ? null : p.alt } : {}) }); f.innerHTML = `<h2>Работа в маркетплейсе</h2><img src="${cover}" alt=""><p>${esc(w.title)}</p><div class="r"><button class="x">Закрыть</button><a class="go" style="display:grid;place-items:center;flex:1;border-radius:10px;background:#cf3518;color:#fff;font-weight:600;text-decoration:none" href="${esc(w.url)}">Посмотреть</a></div>`; f.onsubmit = null; } catch (x) { er.textContent = x.message; go.disabled = false; go.textContent = 'Опубликовать'; } };
    document.body.append(d); d.showModal();
  }
  DOMP.shrink = async file => { const b = await createImageBitmap(file), c = document.createElement('canvas'), k = Math.max(960 / b.width, 720 / b.height); c.width = 960; c.height = 720; c.getContext('2d').drawImage(b, (960 - b.width * k) / 2, (720 - b.height * k) / 2, b.width * k, b.height * k); return c.toDataURL('image/jpeg', .84); };

  /* ---------- пункты в меню «Все приложения» ---------- */
  function menu() {
    const m = document.querySelector('.apps > div'); if (!m || !on || m.querySelector('.domp-m')) return; const u = ses && ses.user, d = document.createElement('div'); d.className = 'domp-m'; d.style.cssText = 'position:static;width:auto;padding:0;box-shadow:none;background:none';
    d.innerHTML = `<a href="${ROOT}cabinet/${u ? '' : '#register'}">${u ? esc(u.name) : 'Войти или создать аккаунт'}<small>${u ? u.balance + ' баллов, проекты и публикации' : 'Проекты на всех устройствах и стартовые баллы'}</small></a><a href="${ROOT}market/">Маркетплейс<small>Работы других людей</small></a>${/\/domokroy\//.test(location.pathname) ? '<a href="#" class="domp-p">Опубликовать проект<small>Показать его в маркетплейсе</small></a>' : ''}`; m.prepend(d);
    const p = d.querySelector('.domp-p'); if (p) p.onclick = e => { e.preventDefault(); e.stopPropagation(); p.closest('details').open = false; publishDialog(); };
  }
  if (on) { addEventListener('domp-auth', () => { document.querySelector('.domp-m')?.remove(); menu(); }); document.readyState === 'loading' ? addEventListener('DOMContentLoaded', menu) : menu(); addEventListener('load', menu); }

  /* ---------- аналитика ---------- */
  const track = on && !/\/dom\/admin\//.test(location.pathname) && !navigator.webdriver && (!LOCAL || /[?&]track=1/.test(location.search)), q = new URLSearchParams(location.search), utm = {};
  for (const k of ['source', 'medium', 'campaign', 'term']) if (q.get('utm_' + k)) utm[k] = q.get('utm_' + k);
  if (!utm.source) for (const [k, s, m] of [['ttclid', 'tiktok', 'cpc'], ['fbclid', 'facebook'], ['gclid', 'google', 'cpc'], ['yclid', 'yandex', 'cpc']]) if (q.get(k)) { utm.source = s; if (m) utm.medium = m; break; }
  if (q.get('ref')) SS.set('dom.ref', q.get('ref')); DOMP.ref = SS.get('dom.ref') || '';
  const path = location.pathname.replace(/\/index\.html$/, '/'), page = () => path;
  function send(o, cb) { if (!track) return; const b = JSON.stringify({ ...o, vid, sid, tok: ses ? ses.token : '' }); SS.set('dom.sl', Date.now()); if (!cb && navigator.sendBeacon?.(API + '/api/dom/t', new Blob([b], { type: 'text/plain' }))) return; fetch(API + '/api/dom/t', { method: 'POST', body: b, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).then(r => r.json()).then(j => cb && cb(j)).catch(() => {}); }
  function ev(name, val) { send({ t: 'ev', name: String(name).slice(0, 60), path: page(), val: val == null ? '' : String(val).slice(0, 200) }); }
  if (track) {
    let hit = 0, act = 0, last = Date.now(), vis = !document.hidden, scr = 0, ref = document.referrer; try { if (ref && new URL(ref).hostname === location.hostname) ref = ''; } catch { ref = ''; }
    const pv = () => send({ t: 'pv', path, title: document.title.slice(0, 140), ref, src: utm.source, med: utm.medium, camp: utm.campaign, term: utm.term, sw: screen.width, sh: screen.height, lang: navigator.language, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '', isnew }, j => { hit = j && j.h || 0; });
    document.readyState === 'loading' ? addEventListener('DOMContentLoaded', pv) : pv();
    const tick = () => { if (vis) act += Date.now() - last; last = Date.now(); }, ping = () => { tick(); if (hit) send({ t: 'ping', h: hit, dur: act, scr }); };
    addEventListener('scroll', () => { const m = document.documentElement.scrollHeight - innerHeight; scr = Math.max(scr, Math.min(100, m > 0 ? Math.round(scrollY / m * 100) : 100)); }, { passive: true });
    setInterval(() => { if (vis) ping(); }, 15000); document.addEventListener('visibilitychange', () => { tick(); vis = !document.hidden; if (!vis) ping(); }); addEventListener('pagehide', ping);
    document.addEventListener('click', e => { const a = e.target.closest?.('[data-ev]'); if (a) ev(a.dataset.ev, a.dataset.val); }, true);
    if (/\/domokroy\//.test(path)) { const tool = () => { const k = 'tool:' + here(); if (SS.get('dom.' + k) !== sid) { SS.set('dom.' + k, sid); ev(k); } }; addEventListener('hashchange', tool); addEventListener('DOMContentLoaded', () => setTimeout(tool, 1500)); }
  }
})();
