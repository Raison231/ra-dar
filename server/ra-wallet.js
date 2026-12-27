/* РаДар · общий баланс аккаунта: энергия, ресурсы, состояние. Один на всю платформу: его пополняют игра «Ра» и остальные разделы.
   Ценность: 1 состояние = 3 ресурса = 9 энергии.
   W.get(uid) → {energy, resource, state}
   W.add(uid, w, kind, ref)   начислить один раз на пару uid + ref; повтор ничего не делает. Возвращает новый баланс или null
   W.spend(uid, w, kind, ref) списать всё или ничего; при нехватке бросает ошибку с полем short
   W.move(uid, w, kind)       изменения внутри игры, со знаком и без ref: их бывает много, в журнале они складываются в одну строку за час
   GET /api/wallet            баланс и последние записи журнала */
'use strict';
module.exports = function install({ db, route, json, userOf }) {
  db.exec(`CREATE TABLE IF NOT EXISTS wallet(uid INTEGER PRIMARY KEY, energy INTEGER NOT NULL DEFAULT 0, resource INTEGER NOT NULL DEFAULT 0, state INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS wallet_log(id INTEGER PRIMARY KEY, uid INTEGER, at INTEGER, kind TEXT, ref TEXT, e INTEGER, r INTEGER, s INTEGER, UNIQUE(uid, ref));
CREATE INDEX IF NOT EXISTS wallet_log_uid ON wallet_log(uid, id);`);
  const num = w => ['energy', 'resource', 'state'].map(k => { const v = Math.trunc(Number((w || {})[k]) || 0); if (Math.abs(v) > 1e6) throw new Error('wallet: слишком большое число'); return v; });
  const get = uid => { const r = db.prepare('SELECT energy, resource, state FROM wallet WHERE uid=?').get(uid); return r ? { energy: r.energy, resource: r.resource, state: r.state } : { energy: 0, resource: 0, state: 0 }; };
  const put = (uid, [e, r, s]) => db.prepare('INSERT INTO wallet(uid,energy,resource,state) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET energy=energy+excluded.energy, resource=resource+excluded.resource, state=state+excluded.state').run(uid, e, r, s);
  /* запись в журнал и сам баланс меняются вместе. SAVEPOINT, а не BEGIN: вызвать могут изнутри чужой транзакции */
  const atomic = fn => { db.exec('SAVEPOINT wallet'); try { const x = fn(); db.exec('RELEASE wallet'); return x; } catch (e) { db.exec('ROLLBACK TO wallet'); db.exec('RELEASE wallet'); throw e; } };
  const log = (uid, kind, ref, a) => Number(db.prepare('INSERT OR IGNORE INTO wallet_log(uid,at,kind,ref,e,r,s) VALUES(?,?,?,?,?,?,?)').run(uid, Date.now(), String(kind || ''), ref == null ? null : String(ref), ...a).changes);
  /* W.mult(uid) → {energy, resource, state}: множители карт усиления. Возвраты («back…») и подарки («gift…») не умножаются */
  const boost = (uid, a, kind) => { if (!W.mult || /^(back|gift)/.test(kind || '') || !a.some(v => v > 0)) return a; const m = W.mult(uid) || {}; return ['energy', 'resource', 'state'].map((k, i) => a[i] > 0 ? Math.round(a[i] * (Number(m[k]) || 1)) : a[i]); };
  function add(uid, w, kind, ref) { const a = boost(uid, num(w), kind); if (a.some(v => v < 0)) throw new Error('wallet.add: только плюс'); return atomic(() => { if (!log(uid, kind, ref, a)) return null; put(uid, a); return get(uid); }); }
  function need(uid, a) { const h = num(get(uid)), short = {}; ['energy', 'resource', 'state'].forEach((k, i) => { if (h[i] < a[i]) short[k] = a[i] - h[i]; }); if (Object.keys(short).length) throw Object.assign(new Error('Пока не хватает запасов'), { game: true, short }); }
  function spend(uid, w, kind, ref) { const a = num(w); if (a.some(v => v < 0)) throw new Error('wallet.spend: только плюс'); return atomic(() => { if (ref != null && db.prepare('SELECT 1 FROM wallet_log WHERE uid=? AND ref=?').get(uid, String(ref))) return null; need(uid, a); log(uid, kind, ref, a.map(v => -v)); put(uid, a.map(v => -v)); return get(uid); }); }
  function move(uid, w, kind) { const a = boost(uid, num(w), kind); if (!a.some(Boolean)) return get(uid); return atomic(() => { need(uid, a.map(v => -v)); const ref = `${kind}:${Math.floor(Date.now() / 36e5)}`; if (!log(uid, kind, ref, a)) db.prepare('UPDATE wallet_log SET e=e+?, r=r+?, s=s+?, at=? WHERE uid=? AND ref=?').run(...a, Date.now(), uid, ref); put(uid, a); return get(uid); }); }
  route('GET', '/api/wallet', (q, s) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); json(s, 200, { ...get(u.id), log: db.prepare('SELECT at,kind,ref,e,r,s FROM wallet_log WHERE uid=? ORDER BY at DESC LIMIT 40').all(u.id) }); });
  const W = { get, add, spend, move, mult: null, keepRun: null }; // keepRun(uid) → true, если щит сохранил серию ежедневных входов
  return W;
};
