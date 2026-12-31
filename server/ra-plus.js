/* РаДар · стена Александра, восстановление доступа, полный профиль человека для Ра, аналитика из 12 разделов,
   расширение профиля пользователя (ссылки, «предлагаю / ищу», навыки).
   Подключается в server.js: require('./ra-plus')({ db, route, A, json, body, clip, limited, ipOf, userOf, pubUser, hashPw, checkPw, emit, SUBS, kvGet, IB }). */
'use strict';
const crypto = require('node:crypto');
module.exports = function install({ db, route, A, json, body, clip, limited, ipOf, userOf, pubUser, hashPw, checkPw, emit, SUBS, kvGet, IB }) {
  db.exec(`CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY, at INTEGER, kind TEXT, title TEXT, text TEXT, image TEXT, link TEXT, link_t TEXT, pinned INTEGER DEFAULT 0, views INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS post_likes(uid INTEGER, pid INTEGER, at INTEGER, PRIMARY KEY(uid, pid));
CREATE TABLE IF NOT EXISTS recovery(id INTEGER PRIMARY KEY, at INTEGER, uid INTEGER, login TEXT, contact TEXT, note TEXT, done INTEGER DEFAULT 0);`);
  for (const c of ['secret_salt TEXT', 'secret_hash TEXT', 'links TEXT', 'offer TEXT', 'seek TEXT', 'skills TEXT']) { try { db.exec('ALTER TABLE users ADD COLUMN ' + c); } catch (e) {} }

  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const J = (s, d) => { try { return JSON.parse(s || '') ?? d; } catch (e) { return d; } };
  const need = (q, s) => { const u = userOf(q); if (!u) { json(s, 401, { error: 'Нужен вход' }); return null; } return u; };
  const okUrl = u => /^https:\/\/[^\s<>"']{3,300}$/.test(String(u || ''));
  const okImg = v => v === '' || (typeof v === 'string' && v.length < 900000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v));

  /* ---------- расширенный профиль пользователя ---------- */
  const extra = u => ({ links: J(u.links, []), offer: u.offer || '', seek: u.seek || '', skills: J(u.skills, []), hasSecret: !!u.secret_hash });
  route('GET', '/api/me/extra', (q, s) => { const u = need(q, s); if (u) json(s, 200, extra(u)); });
  route('PUT', '/api/me/extra', async (q, s) => {
    const u = need(q, s); if (!u) return; const b = await body(q, 2e4);
    const links = Array.isArray(b.links) ? b.links.filter(l => l && okUrl(l.u)).slice(0, 8).map(l => ({ t: clip(l.t, 30), u: clip(l.u, 300) })) : J(u.links, []);
    const skills = Array.isArray(b.skills) ? b.skills.map(x => clip(x, 30).trim()).filter(Boolean).slice(0, 12) : J(u.skills, []);
    run('UPDATE users SET links=?, offer=?, seek=?, skills=? WHERE id=?', JSON.stringify(links), clip(b.offer ?? u.offer, 300), clip(b.seek ?? u.seek, 300), JSON.stringify(skills), u.id);
    json(s, 200, extra(one('SELECT * FROM users WHERE id=?', u.id)));
  });
  route('GET', '/api/u/:login/extra', (q, s, a, p) => { const u = one('SELECT * FROM users WHERE login=?', String(p.login).toLowerCase()); if (!u || u.private) return json(s, 200, { links: [], offer: '', seek: '', skills: [] }); const x = extra(u); delete x.hasSecret; json(s, 200, x); });

  /* ---------- восстановление доступа ---------- */
  // контрольное слово хранится только в виде хэша, как пароль
  const norm = w => String(w || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
  route('PUT', '/api/me/secret', async (q, s) => {
    const u = need(q, s); if (!u) return; const b = await body(q, 4e3);
    if (!checkPw(b.password || '', u)) return json(s, 400, { error: 'Пароль не подходит' });
    if (norm(b.word).length < 3) return json(s, 400, { error: 'Контрольное слово — минимум 3 буквы' });
    const h = hashPw(norm(b.word)); run('UPDATE users SET secret_salt=?, secret_hash=? WHERE id=?', h.salt, h.hash, u.id); json(s, 200, { ok: true });
  });
  route('POST', '/api/auth/recover', async (q, s) => {
    if (limited(ipOf(q), 'rec', 6, 36e5)) return json(s, 429, { error: 'Слишком много попыток. Попробуй через час или напиши Александру.' });
    const b = await body(q, 4e3), login = String(b.login || '').trim().toLowerCase().replace(/^@/, '');
    const u = one("SELECT * FROM users WHERE login=? OR (email<>'' AND lower(email)=?)", login, login);
    if (!u || !u.secret_hash || !checkPw(norm(b.word), { salt: u.secret_salt, hash: u.secret_hash })) return json(s, 400, { error: 'Логин или контрольное слово не подходят' });
    if (String(b.password || '').length < 6) return json(s, 400, { error: 'Новый пароль — минимум 6 символов' });
    const h = hashPw(b.password); run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, u.id); run("DELETE FROM sessions WHERE kind='user' AND uid=?", u.id);
    json(s, 200, { ok: true, login: u.login });
  });
  route('POST', '/api/auth/recover-request', async (q, s) => {
    if (limited(ipOf(q), 'rrq', 4, 36e5)) return json(s, 429, { error: 'Заявка уже отправлена. Александр свяжется с тобой.' });
    const b = await body(q, 4e3), login = String(b.login || '').trim().toLowerCase().replace(/^@/, '');
    const u = one("SELECT * FROM users WHERE login=? OR (email<>'' AND lower(email)=?)", login, login);
    const r = run('INSERT INTO recovery(at,uid,login,contact,note) VALUES(?,?,?,?,?)', Date.now(), u ? u.id : null, clip(login, 120), clip(b.contact, 120), clip(b.note, 300));
    IB.send({ kind: 'access', ref: 'access:' + r.lastInsertRowid, name: login, contact: clip(b.contact, 80), tab: 'access', title: 'Просит вернуть доступ в аккаунт', text: `Логин или почта: ${clip(login, 120) || 'не указан'}${u ? '' : ' (такого аккаунта нет)'}${b.note ? '\n' + clip(b.note, 300) : ''}` });
    emit(SUBS.admin, 'recovery', { id: Number(r.lastInsertRowid), login, found: !!u });
    json(s, 200, { ok: true }); // одинаковый ответ, чтобы нельзя было проверять, какие логины существуют
  });
  A('GET', '/api/admin/recovery', (q, s) => json(s, 200, all('SELECT r.*, u.name, u.email, u.contact ucontact FROM recovery r LEFT JOIN users u ON u.id=r.uid ORDER BY r.done, r.id DESC LIMIT 200')));
  A('POST', '/api/admin/recovery/:id/done', (q, s, a, p) => { run('UPDATE recovery SET done=1 WHERE id=?', +p.id); IB.close('access:' + +p.id); json(s, 200, { ok: true }); });
  A('POST', '/api/admin/users/:id/reset', (q, s, a, p) => {
    const u = one('SELECT * FROM users WHERE id=?', +p.id); if (!u) return json(s, 404, { error: 'нет' });
    const pw = crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8), h = hashPw(pw);
    run('UPDATE users SET salt=?, hash=? WHERE id=?', h.salt, h.hash, u.id); run("DELETE FROM sessions WHERE kind='user' AND uid=?", u.id); run('UPDATE recovery SET done=1 WHERE uid=?', u.id);
    json(s, 200, { password: pw, login: u.login, contact: u.contact, email: u.email });
  });

  /* ---------- стена Александра ---------- */
  const postOut = (r, me) => ({ id: r.id, at: r.at, kind: r.kind || 'post', title: r.title || '', text: r.text || '', image: r.image || '', link: r.link || '', linkT: r.link_t || '', pinned: !!r.pinned, views: r.views || 0,
    likes: one('SELECT COUNT(*) n FROM post_likes WHERE pid=?', r.id).n, iLike: !!(me && one('SELECT 1 FROM post_likes WHERE uid=? AND pid=?', me.id, r.id)) });
  route('GET', '/api/posts', (q, s) => {
    const me = userOf(q), rows = all('SELECT * FROM posts ORDER BY pinned DESC, id DESC LIMIT 60');
    if (rows.length) run(`UPDATE posts SET views=views+1 WHERE id IN (${rows.slice(0, 10).map(r => +r.id).join(',')})`);
    json(s, 200, rows.map(r => postOut(r, me)));
  });
  route('POST', '/api/posts/:id/like', async (q, s, a, p) => {
    const me = need(q, s); if (!me) return; if (limited(ipOf(q), 'pl', 120)) return json(s, 429, { error: 'Слишком часто' });
    const b = await body(q, 1e3); if (!one('SELECT 1 FROM posts WHERE id=?', +p.id)) return json(s, 404, { error: 'Пост удалён' });
    if (b.off) run('DELETE FROM post_likes WHERE uid=? AND pid=?', me.id, +p.id); else run('INSERT OR IGNORE INTO post_likes(uid,pid,at) VALUES(?,?,?)', me.id, +p.id, Date.now());
    json(s, 200, { on: !b.off, likes: one('SELECT COUNT(*) n FROM post_likes WHERE pid=?', +p.id).n });
  });
  const savePost = async (q, s, id) => {
    const b = await body(q, 1e6); if (!clip(b.text, 5000).trim() && !b.image) return json(s, 400, { error: 'Пустой пост' });
    if (b.image && !okImg(b.image)) return json(s, 400, { error: 'Картинка не подходит' }); if (b.link && !okUrl(b.link)) return json(s, 400, { error: 'Ссылка должна начинаться с https://' });
    const v = [clip(b.kind || 'post', 20), clip(b.title, 140), clip(b.text, 5000), b.image || '', clip(b.link, 300), clip(b.linkT, 40), b.pinned ? 1 : 0];
    if (id) run('UPDATE posts SET kind=?, title=?, text=?, image=?, link=?, link_t=?, pinned=? WHERE id=?', ...v, id);
    else { id = Number(run('INSERT INTO posts(kind,title,text,image,link,link_t,pinned,at) VALUES(?,?,?,?,?,?,?,?)', ...v, Date.now()).lastInsertRowid);
      if (b.notify) { const fl = all("SELECT uid FROM follows WHERE target='ra'"); const st = db.prepare('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)'); fl.forEach(f => { try { st.run(f.uid, Date.now(), 'post', null, 'Александр Ра: ' + clip(b.title || b.text, 120), 'ra#wall'); } catch (e) {} }); } }
    json(s, 200, postOut(one('SELECT * FROM posts WHERE id=?', id)));
  };
  A('POST', '/api/admin/posts', (q, s) => savePost(q, s, 0));
  A('PUT', '/api/admin/posts/:id', (q, s, a, p) => savePost(q, s, +p.id));
  A('DELETE', '/api/admin/posts/:id', (q, s, a, p) => { run('DELETE FROM posts WHERE id=?', +p.id); run('DELETE FROM post_likes WHERE pid=?', +p.id); json(s, 200, { ok: true }); });

  /* ---------- подписчики Александра: форма без аккаунта + аккаунты ---------- */
  A('GET', '/api/admin/ra-followers', (q, s) => {
    const acc = all("SELECT u.*, f.at fat FROM follows f JOIN users u ON u.id=f.uid WHERE f.target='ra' ORDER BY f.at DESC LIMIT 1000").map(u => ({ kind: 'account', at: u.fat, id: u.id, login: u.login, name: u.name, avatar: pubUser(u).avatar, contact: u.contact, status: u.status || '', arch: u.arch }));
    const quick = all('SELECT * FROM followers ORDER BY id DESC LIMIT 1000').map(f => ({ kind: 'quick', at: f.at, fid: f.id, name: f.name, contact: f.contact, source: f.source }));
    json(s, 200, [...acc, ...quick].sort((a, b) => b.at - a.at));
  });

  /* ---------- полный профиль человека для Ра ---------- */
  A('GET', '/api/admin/users/:id/full', (q, s, a, p) => {
    const u = one('SELECT * FROM users WHERE id=?', +p.id); if (!u) return json(s, 404, { error: 'нет' });
    const L = sql => all(sql, 'u:' + u.id).map(x => ({ id: x.id, login: x.login, name: x.name }));
    let cab = null; try { const r = one('SELECT data FROM cab_profiles WHERE uid=?', u.id); cab = r ? J(r.data, null) : null; } catch (e) {}
    let msgs = 0; try { msgs = one('SELECT COUNT(*) n FROM cab_msgs WHERE from_uid=? OR to_uid=?', u.id, u.id).n; } catch (e) {}
    json(s, 200, { ...pubUser(u), email: u.email, contact: u.contact, private: !!u.private, seen: u.seen, ...extra(u),
      results: all('SELECT id,at,pack_title,arch,free,top,mode FROM results WHERE user_id=? ORDER BY id DESC', u.id).map(r => ({ ...r, top: J(r.top, []) })),
      followers: L("SELECT u.id,u.login,u.name FROM follows f JOIN users u ON u.id=f.uid WHERE f.target=? ORDER BY f.at DESC"),
      following: all("SELECT u.id,u.login,u.name FROM follows f JOIN users u ON u.id=CAST(substr(f.target,3) AS INTEGER) WHERE f.uid=? AND f.target LIKE 'u:%'", u.id),
      followsRa: !!one("SELECT 1 FROM follows WHERE uid=? AND target='ra'", u.id),
      likesIn: one('SELECT COUNT(*) n FROM likes WHERE tid=?', u.id).n, likesOut: one('SELECT COUNT(*) n FROM likes WHERE uid=?', u.id).n,
      postLikes: one('SELECT COUNT(*) n FROM post_likes WHERE uid=?', u.id).n, msgs, sessions: one("SELECT COUNT(*) n FROM sessions WHERE kind='user' AND uid=?", u.id).n,
      views: one('SELECT COALESCE(SUM(n),0) n FROM views WHERE tid=?', u.id).n,
      cab: cab ? { profile: cab.profile ? { name: cab.profile.name, birth: cab.profile.birth || cab.profile.date || '', city: cab.profile.city, about: cab.profile.about || cab.profile.bio || '', avatar: cab.profile.avatar ? 1 : 0 } : null, businesses: (cab.biz || cab.businesses || []).length, challenges: (cab.ch && (cab.ch.act || [])).length || 0 } : null });
  });
  A('POST', '/api/admin/users/:id/logout', (q, s, a, p) => { run("DELETE FROM sessions WHERE kind='user' AND uid=?", +p.id); json(s, 200, { ok: true }); });

  /* ---------- аналитика: 12 разделов ---------- */
  A('GET', '/api/admin/analytics', (q, s) => {
    const days = Math.min(180, Math.max(7, +new URL(q.url, 'http://x').searchParams.get('days') || 30));
    const d0 = new Date(); d0.setHours(0, 0, 0, 0); const start = +d0 - (days - 1) * 864e5, idx = t => Math.floor((t - start) / 864e5);
    const series = () => new Array(days).fill(0), lab = Array.from({ length: days }, (_, i) => start + i * 864e5);
    const R = all('SELECT id, at, pack, pack_title, arch, free, top, mode, user_id, contact, data FROM results WHERE at>=?', start);
    const tests = series(), withC = series(); R.forEach(r => { const i = idx(r.at); if (i >= 0) { tests[i]++; if (r.contact) withC[i]++; } });
    const regs = series(); all('SELECT at FROM users WHERE at>=?', start).forEach(u => { const i = idx(u.at); if (i >= 0) regs[i]++; });
    const fol = series(); all("SELECT at FROM follows WHERE target='ra' AND at>=?", start).forEach(f => { const i = idx(f.at); if (i >= 0) fol[i]++; }); all('SELECT at FROM followers WHERE at>=?', start).forEach(f => { const i = idx(f.at); if (i >= 0) fol[i]++; });
    const folBase = one("SELECT COUNT(*) n FROM follows WHERE target='ra' AND at<?", start).n + one('SELECT COUNT(*) n FROM followers WHERE at<?', start).n; let acc = folBase; const folCum = fol.map(x => acc += x);
    const soc = { follows: series(), likes: series(), postLikes: series() };
    all("SELECT at FROM follows WHERE target LIKE 'u:%' AND at>=?", start).forEach(x => { const i = idx(x.at); if (i >= 0) soc.follows[i]++; });
    all('SELECT at FROM likes WHERE at>=?', start).forEach(x => { const i = idx(x.at); if (i >= 0) soc.likes[i]++; });
    all('SELECT at FROM post_likes WHERE at>=?', start).forEach(x => { const i = idx(x.at); if (i >= 0) soc.postLikes[i]++; });
    const cnt = (arr, f) => { const m = {}; arr.forEach(x => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const packs = {}; R.forEach(r => { const k = r.pack_title || r.pack; packs[k] = packs[k] || [0, 0]; packs[k][0]++; packs[k][1] += r.free || 0; });
    const heat = Array.from({ length: 7 }, () => new Array(24).fill(0)); const tz = +new URL(q.url, 'http://x').searchParams.get('tz') || 0; R.forEach(r => { const d = new Date(r.at + tz * 6e4); heat[(d.getUTCDay() + 6) % 7][d.getUTCHours()]++; }); // часы по времени смотрящего
    const hist = new Array(10).fill(0); R.forEach(r => { if (r.free != null) hist[Math.min(9, Math.floor(r.free * 10))]++; });
    const facets = new Array(12).fill(0); let fn = 0; R.slice(-800).forEach(r => { const v = J(r.data, {}).v; if (v && v.length === 12) { v.forEach((x, i) => facets[i] += x); fn++; } });
    const brakes = {}; R.forEach(r => J(r.top, []).forEach((t, i) => brakes[t] = (brakes[t] || 0) + (3 - Math.min(i, 2))));
    const users = one('SELECT COUNT(*) n FROM users').n, withTest = one('SELECT COUNT(DISTINCT user_id) n FROM results WHERE user_id IS NOT NULL').n, multi = one('SELECT COUNT(*) n FROM (SELECT user_id FROM results WHERE user_id IS NOT NULL GROUP BY user_id HAVING COUNT(*)>1)').n;
    const folRa = one("SELECT COUNT(*) n FROM follows WHERE target='ra'").n, total = one('SELECT COUNT(*) n FROM results').n, anon = one('SELECT COUNT(*) n FROM results WHERE user_id IS NULL').n;
    const social = one("SELECT COUNT(DISTINCT uid) n FROM follows WHERE target LIKE 'u:%'").n;
    const now = Date.now(), dau = one('SELECT COUNT(*) n FROM users WHERE seen>=?', now - 864e5).n, wau = one('SELECT COUNT(*) n FROM users WHERE seen>=?', now - 7 * 864e5).n, mau = one('SELECT COUNT(*) n FROM users WHERE seen>=?', now - 30 * 864e5).n;
    const topPeople = all("SELECT u.login, u.name, (SELECT COUNT(*) FROM follows f WHERE f.target='u:'||u.id) fo, (SELECT COUNT(*) FROM likes l WHERE l.tid=u.id) li, (SELECT COUNT(*) FROM results r WHERE r.user_id=u.id) te FROM users u ORDER BY fo*3+li+te DESC LIMIT 10");
    const posts = all('SELECT id, at, title, text, views, (SELECT COUNT(*) FROM post_likes pl WHERE pl.pid=posts.id) likes FROM posts ORDER BY id DESC LIMIT 10').map(p => ({ ...p, text: clip(p.title || p.text, 80) }));
    json(s, 200, { days, lab, totals: { total, users, folRa, anon, dau, wau, mau, posts: one('SELECT COUNT(*) n FROM posts').n, avgFree: one('SELECT AVG(free) f FROM results WHERE at>=?', start).f },
      tests, withC, regs, fol, folCum, soc, packs: Object.entries(packs).map(([k, v]) => [k, v[0], v[1] / v[0]]).sort((a, b) => b[1] - a[1]),
      arch: cnt(R, r => r.arch), modes: cnt(R, r => r.mode || 'simple'), heat, hist, facets: fn ? facets.map(x => x / fn) : null,
      brakes: Object.entries(brakes).sort((a, b) => b[1] - a[1]).slice(0, 12), funnel: [['Прошли тест', total], ['Создали аккаунт', users], ['Тест в аккаунте', withTest], ['Подписались на Ра', folRa], ['2+ теста', multi], ['Подписаны на людей', social]],
      topPeople, posts });
  });
};
