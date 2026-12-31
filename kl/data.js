/* РаДар · карта личности: данные. Результаты лежат в браузере и в аккаунте, карта собирается из обоих.
   RAKD.add(result) · RAKD.load() → с сервера · RAKD.map() → готовая карта RAKL.build · RAKD.setDs(дата) · RAKD.save(карта) */
(function () {
  'use strict';
  const LSg = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, LSs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const me = () => (((window.RA && RA.session()) || {}).user || {}).login || '', DS = /^(\d{2})\.(\d{2})\.(\d{4})$/;
  const okDs = v => { const m = DS.exec(v || ''); if (!m) return false; const d = new Date(+m[3], m[2] - 1, +m[1]); return d.getMonth() === m[2] - 1 && +m[3] > 1900 && d < new Date(); };
  /* записи другого человека с этого же телефона в карту не попадают */
  const local = () => LSg('ra-karta', []).filter(x => !x.who || x.who === me());
  const srv = () => { const s = LSg('ra-karta-srv', null); return s && s.who === me() && me() ? s : null; };
  const slim = r => ({ pack: r.pack, packTitle: r.packTitle, at: r.at || Date.now(), arch: r.arch, free: r.free, mode: r.mode, v: r.v, charge: r.charge, answers: (r.answers || []).map(a => ({ q: a.q, pick: a.pick, text: String(a.text || '').slice(0, 400), charge: a.charge, w: a.w })) });
  const K = {
    okDs, me,
    add(r) { const a = LSg('ra-karta', []); a.push({ who: me(), ...slim(r) }); const keep = {}; a.forEach(x => (keep[x.who + '|' + x.pack] = keep[x.who + '|' + x.pack] || []).push(x)); LSs('ra-karta', Object.values(keep).flatMap(L => L.slice(-2)).slice(-60)); },
    results() { const s = srv(), a = [...((s && s.res) || []), ...local()], out = []; a.forEach(x => { if (!out.some(y => y.pack === x.pack && Math.abs((y.at || 0) - (x.at || 0)) < 6e5)) out.push(x); }); return out; },
    ds() { const s = srv(), c = LSg('rc-cache', null), own = LSg('ra-karta-ds', null); return [s && s.ds, own && (!own.who || own.who === me()) && own.ds, me() && c && c.profile && c.profile.ds].find(okDs) || ''; },
    setDs(v) { if (!okDs(v)) return false; LSs('ra-karta-ds', { who: me(), ds: v }); const s = srv(); if (s) { s.ds = v; LSs('ra-karta-srv', s); } if (me()) RA.u('POST', '/api/karta/me', { ds: v }).catch(() => {}); return true; },
    async load() { if (!window.RA || !RA.tok()) return null; try { const j = await RA.u('GET', '/api/karta/me'); LSs('ra-karta-srv', { who: me() || j.login, ...j }); return j; } catch (e) { return null; } },
    info: () => srv() || {},
    packs: () => RA.packs(LSg('ra-pub', null)),
    ids() { return RAKARTA.order(K.packs().filter(p => !RAKARTA.BASE.includes(p.id)).map(p => ({ id: p.id }))).filter(id => id === RAKARTA.FIRST || K.packs().some(p => p.id === id)); },
    map(res) { const s = RA.session(), nm = (s && s.user && s.user.name) || (RA.me() || {}).name || ''; return RAKL.build({ name: nm, ds: K.ds(), code: window.RACODE && RACODE.code, facetOf: window.RACODE && RACODE.FACET_OF, res: res || K.results(), packs: K.packs(), ids: K.ids(), passed: window.RAT ? [...RAT.state().passed] : [] }); },
    /* снимок карты уходит в аккаунт: его видит Александр. Завершение сервер проверяет сам по результатам */
    async save(B) { if (!RA.tok() || !B.open) return null; const key = me() + ':' + B.open + ':' + K.ds() + ':' + K.results().length; if (LSg('ra-karta-sent', '') === key) return null; const sv = srv(), has = new Set(((sv && sv.res) || []).map(x => x.pack)), res = Object.values(RAKARTA.latest(local().filter(x => !has.has(x.pack)))); try { const j = await RA.u('POST', '/api/karta/me', { res, ds: K.ds(), open: B.open, total: B.total, brief: RAKL.brief(B, K.ds()), mods: B.mods.filter(m => m.open).map(m => ({ id: m.id, k: m.name, t: m.t, s: m.s })) }); LSs('ra-karta-sent', key); if (j.done_at) { const s = srv(); if (s) { s.done_at = j.done_at; LSs('ra-karta-srv', s); } } if (j.fresh && window.RAWAL) RAWAL.pull(true); return j; } catch (e) { return null; } },
    seen: () => new Set(LSg('ra-karta-seen', [])), see(id) { const s = K.seen(); if (s.has(id)) return; s.add(id); LSs('ra-karta-seen', [...s]); }
  };
  window.RAKD = K;
})();
