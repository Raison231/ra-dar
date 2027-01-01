/* База платформы. Один и тот же код работает на SQLite (сразу, без установки) и на Postgres (после server/dom-pg-setup.sh).
   Рядом с dom.db лежит pg.json {url, module}: при первом запуске все данные переносятся в Postgres одной транзакцией и ставится метка pg.active.
   С меткой назад на SQLite не возвращаемся никогда: лучше подождать базу, чем писать в две. Старый dom.db остаётся на месте нетронутым. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), { AsyncLocalStorage } = require('node:async_hooks');
const als = new AsyncLocalStorage(), DB = module.exports = { kind: '', dir: '' };
const fix = v => typeof v === 'string' ? v.toWellFormed().replace(/\0/g, '') : typeof v === 'boolean' ? +v : v === undefined ? null : v;
let lite = null, pool = null;

/* ---------- SQLite: один поток записи, транзакция держит очередь ---------- */
const ST = new Map(), st = q => { let s = ST.get(q); if (!s) { if (ST.size > 500) ST.clear(); ST.set(q, s = lite.prepare(q)); } return s; };
let tail = Promise.resolve(); const lock = fn => { const r = tail.then(fn); tail = r.catch(() => {}); return r; };
const L = { all: (q, a) => st(q).all(...a), run: (q, a) => ({ changes: Number(st(q).run(...a).changes) }) };
/* ---------- Postgres ---------- */
const CONV = new Map(), conv = q => { let s = CONV.get(q); if (!s) { let i = 0; s = q.replace(/'[^']*'|\?/g, m => m === '?' ? '$' + ++i : m).replace(/\bMAX\((\w+),\s*([$\w]+)\)/g, 'GREATEST($1,$2)'); if (CONV.size > 500) CONV.clear(); CONV.set(q, s); } return s; };
const ask = (c, q, a) => c.query(conv(q), a);

const exec = async (q, a, kind) => { a = a.map(fix); const t = als.getStore(); if (pool) { const r = await ask(t ? t.c : pool, q, a); return kind === 'run' ? { changes: r.rowCount } : r.rows; } return t ? L[kind](q, a) : lock(() => L[kind](q, a)); };
DB.all = (q, ...a) => exec(q, a, 'all'); DB.one = async (q, ...a) => (await exec(q, a, 'all'))[0]; DB.run = (q, ...a) => exec(q, a, 'run');
const ddl = s => s.replace(/--.*$/gm, '').replace(/INTEGER PRIMARY KEY( AUTOINCREMENT)?/g, 'BIGSERIAL PRIMARY KEY').replace(/\bINTEGER\b/g, 'BIGINT').replace(/\bBLOB\b/g, 'BYTEA');
DB.exec = async s => { if (pool) await (als.getStore()?.c || pool).query(ddl(s)); else lite.exec(s); };
/* всё или ничего; вложенный вызов входит во внешнюю транзакцию */
DB.tx = async fn => {
  if (als.getStore()) return fn();
  if (!pool) return lock(() => als.run({}, async () => { lite.exec('BEGIN IMMEDIATE'); try { const r = await fn(); lite.exec('COMMIT'); return r; } catch (e) { lite.exec('ROLLBACK'); throw e; } }));
  for (let i = 0; ; i++) { const c = await pool.connect(); let bad; try { await c.query('BEGIN ISOLATION LEVEL SERIALIZABLE'); const r = await als.run({ c }, fn); await c.query('COMMIT'); return r; } catch (e) { bad = e; await c.query('ROLLBACK').catch(() => {}); } finally { c.release(); } if (!['40001', '40P01', '23505'].includes(bad.code) || i > 11) throw bad; await new Promise(r => setTimeout(r, Math.random() * 20 * (i + 1))); }
};

const openLite = f => { const { DatabaseSync } = require('node:sqlite'), d = new DatabaseSync(f); d.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000;'); return d; };
DB.open = async (file, schema) => {
  const dir = DB.dir = path.dirname(file); fs.mkdirSync(dir, { recursive: true }); const mark = path.join(dir, 'pg.active'), active = fs.existsSync(mark); let cfg = null; try { cfg = JSON.parse(fs.readFileSync(path.join(dir, 'pg.json'))); } catch (e) { if (active) throw new Error('нет pg.json, а данные уже в Postgres'); }
  if (cfg) try {
    const pg = require(cfg.module || 'pg'); pg.types.setTypeParser(20, Number); pg.types.setTypeParser(1700, Number); pool = new pg.Pool({ connectionString: cfg.url, max: 8, connectionTimeoutMillis: 5000, statement_timeout: 30000 }); pool.on('error', e => console.error('pg:', e.message)); await pool.query('SELECT 1');
    await DB.exec(schema); if (!active) { if (fs.existsSync(file)) await move(file, schema); fs.writeFileSync(mark, new Date().toISOString()); } DB.kind = 'postgres'; return;
  } catch (e) { if (active) throw e; console.error('dom: Postgres пока не подключён, работаем на SQLite:', e.message); await pool?.end().catch(() => {}); pool = null; }
  lite = openLite(file); lite.exec(schema); DB.kind = 'sqlite';
};
async function move(file, schema) {
  const src = openLite(file); src.exec(schema); const T = src.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(x => x.name), c = await pool.connect(); let n = 0;
  try { await c.query('BEGIN'); for (const t of T) { const cols = src.prepare(`PRAGMA table_info(${t})`).all(), N = cols.map(x => x.name), has = await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=current_schema() AND table_name=$1', [t]); if (!has.rowCount) throw new Error('нет таблицы ' + t); await c.query(`TRUNCATE ${t}`);
      for (const r of src.prepare(`SELECT * FROM ${t}`).iterate()) { await c.query({ name: 'm_' + t, text: `INSERT INTO ${t}(${N.join(',')}) VALUES(${N.map((_, i) => '$' + (i + 1)).join(',')})`, values: N.map(k => r[k] instanceof Uint8Array ? Buffer.from(r[k]) : cols.find(x => x.name === k).type === 'INTEGER' && typeof r[k] === 'number' ? Math.trunc(r[k]) : fix(r[k])) }); n++; }
      if (cols.some(x => x.name === 'id' && x.type === 'INTEGER' && x.pk)) await c.query(`SELECT setval(pg_get_serial_sequence('${t}','id'), GREATEST((SELECT COALESCE(MAX(id),0) FROM ${t}), ${T.includes('sqlite_sequence') ? 1 : Number(src.prepare("SELECT seq FROM sqlite_sequence WHERE name=?").get(t)?.seq || 0)}, 1))`);
      const a = src.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n, b = (await c.query(`SELECT COUNT(*) n FROM ${t}`)).rows[0].n; if (Number(a) !== Number(b)) throw new Error(`не сошлось число строк в ${t}: ${a} и ${b}`); }
    await c.query('COMMIT'); console.log('dom: перенесено в Postgres строк:', n); } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); src.close(); }
}
/* ежедневная копия SQLite рядом с базой, семь последних. У Postgres копию делает свой таймер (dom-pg-setup.sh) */
DB.backup = async () => { if (!lite) return; const d = path.join(DB.dir, 'backup'), f = path.join(d, `dom-${new Date().toISOString().slice(0, 10)}.db`); if (fs.existsSync(f)) return; fs.mkdirSync(d, { recursive: true }); const s = fs.statfsSync(d), size = fs.statSync(path.join(DB.dir, 'dom.db')).size; if (s.bavail * s.bsize < size * 3 + 1e9) return console.error('dom: для копии базы мало места'); await lock(() => lite.exec(`VACUUM INTO '${f.replace(/'/g, "''")}.tmp'`)); fs.renameSync(f + '.tmp', f); for (const x of fs.readdirSync(d).filter(x => /^dom-.*\.db$/.test(x)).sort().slice(0, -7)) fs.unlinkSync(path.join(d, x)); };
DB.close = async () => { await pool?.end(); lite?.close(); };
