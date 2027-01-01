// Разбор просьбы на русском без нейросети: «клиренс 250, корпус чёрный матовый, колею не трогай» → какие поля и на что изменить.
// Поля: { k, n, type: num|enum|bool|color, v, min, max, step, unit, list: [[id, имя, [слова]]], syn, up, down, main }
export const COLORS = { красн: '#d8371c', алый: '#e3242b', бордов: '#7a1f2b', оранжев: '#ff6b00', желт: '#f2b705', золот: '#c9a227', зелен: '#1f6f5c', салатов: '#9acd32', оливков: '#8a9a5b', хаки: '#6b6b3a', голуб: '#6fb7e0', син: '#1d4ed8', бирюзов: '#0e7c9a', фиолетов: '#6d28d9', розов: '#e76f9b', бел: '#f4f1ea', черн: '#111517', сер: '#7c8a93', серебр: '#b9bfc3', графит: '#3a3f41', беж: '#d9c7a3', коричнев: '#6b4a2f' };
const UP = ['больше', 'увелич', 'прибав', 'добавь', 'подним', 'повыс', 'побольше', 'выше', 'шире', 'длиннее', 'толще'], DOWN = ['меньше', 'уменьш', 'убав', 'опуст', 'пониз', 'поменьше', 'сниз', 'ниже', 'уже', 'короче', 'тоньше'];
const OFF = ['убери', 'убрать', 'удали', 'удалить', 'сними', 'снять', 'выключи', 'отключи', 'без', 'не нужен', 'не нужна', 'не нужно', 'не нужны', 'нет'], ON = ['добавь', 'добавить', 'поставь', 'поставить', 'включи', 'включить', 'нужен', 'нужна', 'нужно', 'нужны', 'хочу', 'с', 'со', 'верни'];
const KEEP = ['не трогай', 'не трогать', 'не меняй', 'не менять', 'оставь', 'оставить', 'кроме'];
const STOP = new Set('а и в во на до из от по к у о об за для с со же ли бы мне нам его ее их это этот эта эти то так тут там тоже также еще и или чтобы чтоб как что все всю весь вся всё сделай сделать сделаем сделайте поменяй поменять измени изменить поставь поставить хочу давай можно пожалуйста нужно нужен нужна нужны будет был была стал стала стали пусть просто ну вот типа короче теперь потом затем сейчас немного чуть слегка намного сильно гораздо очень максимум максимально минимум минимально цвет цвета цветом цвете размер размером материал материала равно станет выбери выбрать возьми замени заменить смени сменить перекрась покрась покрасить крась установи установить другой другую другие мм см м метр метра метров миллиметров сантиметров градусов процентов раза раз ровно примерно около себе мой моя мою мои у меня дом дома доме подвинь сдвинь передвинь перемести'.split(' '));
const NUM = { ноль: 0, один: 1, одна: 1, одно: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, двести: 200, триста: 300, четыреста: 400, пятьсот: 500, шестьсот: 600, семьсот: 700, восемьсот: 800, девятьсот: 900 };
const ORD = { первый: 1, одноэтажн: 1, двухэтажн: 2, трехэтажн: 3 };

export const norm = s => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/(\d)[,.](\d)/g, '$1.$2').replace(/(\d)\s+(?=\d{3}(\D|$))/g, '$1').replace(/(\d)(?=[а-яa-z°%])/g, '$1 ').replace(/[«»"'()!?:]/g, ' ').replace(/°/g, ' градусов ').replace(/%/g, ' процентов ').replace(/(темно|светло|ярко)[- ]+(?=[а-я])/g, '$1 ').replace(/(^|\s)на\s+(метр|сантиметр|процент|градус)(?=\s|$|,)/g, '$1на 1 $2');
// Одно слово в разных формах: общее начало почти до конца
const stem = w => w.replace(/(ыми|ими|ого|его|ому|ему|ый|ий|ой|ая|яя|ое|ее|ые|ие|ую|юю|ым|им|ых|их|ей)$/, '');
export function same(a, b) { if (a === b) return true; if (/\d/.test(a + b)) return false; const x = Math.min(a.length, b.length), y = Math.max(a.length, b.length); if (x < 3) return false; const sa = stem(a), sb = stem(b); if (sa.length > 2 && sa === sb) return true; let p = 0; while (p < x && a[p] === b[p]) p++; return p >= Math.max(3, x - 2, x * .7) && y - p <= (x < 5 ? 2 : 4); }
const begins = (w, l) => l.some(q => w === q || q.length > 3 && w.startsWith(q));
export const words = s => norm(s).replace(/[^a-zа-я0-9.\- ]/g, ' ').split(/\s+/).map(w => w.replace(/^[.-]+|[.-]+$/g, '')).filter(Boolean);
export function numbers(w) { // слова-числа в цифры: «двести пятьдесят» → 250, «полтора» → 1.5
  const out = []; for (let i = 0; i < w.length; i++) { let v = null, j = i, last = 1e9; while (j < w.length && w[j] in NUM && NUM[w[j]] < last && (v == null || last >= 20)) { v = (v || 0) + NUM[w[j]]; last = NUM[w[j]] >= 100 ? 100 : NUM[w[j]] >= 20 ? 20 : 1; j++; } if (v != null && /^тысяч/.test(w[j] || '')) { v *= 1000; j++; let r = 0; while (w[j] in NUM) r += NUM[w[j++]]; v += r; } if (v == null && /^тысяч/.test(w[i]) && !/^\d/.test(out.at(-1) || '')) { v = 1000; j = i + 1; } if (w[i] === 'полтора' || w[i] === 'полторы') { v = 1.5; j = i + 1; } if (v != null) { out.push(String(v)); i = j - 1; } else if (/^тысяч/.test(w[i])) out[out.length - 1] = String(out.at(-1) * 1000); else out.push(w[i]); } return out;
}
// Сколько слов фразы нашлось в просьбе; null, если не все
function hit(ph, w, used) { const at = []; for (const q of ph) { const i = w.findIndex((x, n) => !at.includes(n) && !used.has(n) && same(x, q)); if (i < 0) return null; at.push(i); } return at; }
const phrases = f => [f.n, ...(f.syn || [])].map(s => words(s).filter(x => !STOP.has(x) || x === 'крыша')).filter(p => p.length);
const unitK = (u, w) => { if (!w) return null; if (u === 'мм') return w === 'мм' || /^миллим/.test(w) ? 1 : w === 'см' || /^сантим/.test(w) ? 10 : w === 'м' || /^метр/.test(w) ? 1000 : null; if (u === 'м') return w === 'мм' ? .001 : w === 'см' ? .01 : w === 'м' || /^метр/.test(w) ? 1 : null; if (u === '°') return /^град/.test(w) ? 1 : null; if (u === '%') return /^проц/.test(w) ? 1 : null; return null; };
const round = (v, f) => { const s = f.step || 1, b = f.min ?? 0; return +(b + Math.round((v - b) / s) * s).toFixed(4); };
export const fit = (f, v) => Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, round(v, f)));

// Проверка значения: чужое и невозможное отбрасывается
export function coerce(f, v) {
  if (v == null) return null; if (f.type === 'num') { const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : +v; if (!Number.isFinite(n)) return null; const r = fit(f, n); return { v: r, note: Math.abs(r - n) > (f.step || 1) ? (r >= (f.max ?? Infinity) ? 'больше нельзя' : r <= (f.min ?? -Infinity) ? 'меньше нельзя' : '') : '' }; }
  if (f.type === 'bool') return { v: v === true || v === 1 || v === '1' || v === 'true' }; if (f.type === 'color') return /^#[\da-f]{6}$/i.test(v) ? { v: String(v).toLowerCase() } : null;
  const q = (f.list || []).find(x => String(x[0]) === String(v)); return q ? { v: q[0] } : null;
}
export const show = (f, v) => f.type === 'num' ? Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + (f.unit ? (f.unit === '°' ? '' : ' ') + f.unit : '') : f.type === 'bool' ? (v ? 'есть' : 'нет') : f.type === 'color' ? String(v) : String((f.list || []).find(x => String(x[0]) === String(v))?.[1] ?? v ?? 'нет');

// Главная функция. → { set: {k: v}, notes: {k: строка}, rest: [непонятые слова], ask: [{ k, n, list }], keep: [k] }
export function parse(text, fields) {
  const set = {}, notes = {}, rest = [], ask = [], keep = new Set(), cur = f => f.k in set ? set[f.k] : f.v;
  const put = (f, v) => { const q = coerce(f, v); if (!q) return; set[f.k] = q.v; if (q.note) notes[f.k] = q.note; else delete notes[f.k]; };
  const parts = norm(text).replace(/\s(?=(?:не\s+(?:трога|меня)|оставь|кроме)[а-я]*)/g, ', ').split(/[;\n]|,(?!\d)|\.(?!\d)|\s(?:и|а|но|потом|затем|а также|плюс)\s/).map(s => s.trim()).filter(Boolean); let wait = [], prev = [];
  for (const part of parts) {
    const w = numbers(words(part)), used = new Set(), line = ' ' + w.join(' ') + ' ', has = l => l.some(q => line.includes(' ' + q + ' ')), mark = l => l.forEach(q => { const p = q.split(' '); for (let i = 0; i + p.length <= w.length; i++) if (p.every((x, j) => w[i + j] === x)) p.forEach((_, j) => used.add(i + j)); });
    // какие поля названы
    const cn = x => Object.keys(COLORS).find(c => c.length < 4 ? new RegExp(`^${c}(ий|яя|ее|ие|ый|ая|ое|ые|ую|юю|ым|им|ого|его|ой|ей|их|ых)$`).test(x) : x.startsWith(c)), cw = new Set(w.map((x, i) => cn(x) ? i : -1).filter(i => i >= 0));
    const found = []; for (const f of fields) { let best = null; for (const p of phrases(f)) { const at = hit(p, w, cw); if (at) { const ex = at.reduce((s, i, n) => s + (w[i] === p[n] ? 2 : 1), 0); if (!best || at.length > best.at.length || at.length === best.at.length && ex > best.ex) best = { f, at, ex }; } } if (best) found.push(best); }
    found.sort((a, b) => b.at.length - a.at.length || b.ex - a.ex); let got = []; const key = at => [...at].sort().join(); for (const q of found) { const k = key(q.at); if (q.at.some(i => used.has(i)) && !got.some(g => g.key === k && g.ex <= q.ex)) continue; q.at.forEach(i => used.add(i)); got.push({ ...q, key: k }); }
    if (has(KEEP)) { mark(KEEP); if (!got.length) { wait.forEach(f => keep.add(f.k)); wait = []; } got.forEach(g => keep.add(g.f.k)); w.forEach((x, i) => !used.has(i) && !STOP.has(x) && rest.push(x)); continue; }
    // «шире», «ниже»: слово само называет поле и направление
    let dir = 0; w.forEach((x, i) => { if (used.has(i)) return; for (const f of fields) { const d = begins(x, f.up || []) ? 1 : begins(x, f.down || []) ? -1 : 0; if (!d) continue; if (got.length && !got.some(g => g.f === f) && !got.some(g => g.word === i)) { if (got.every(g => g.f.type === 'num')) { dir = d; used.add(i); } continue; } dir = d; used.add(i); if (!got.some(g => g.f === f)) got.push({ f, at: [i], key: 'w' + i, word: i }); } });
    if (!dir) w.forEach((x, i) => { if (used.has(i) && !got.every(g => g.f.type === 'num')) return; if (begins(x, DOWN)) { dir = -1; used.add(i); } else if (begins(x, UP) && (x !== 'добавь' || w.some(q => /^[\d.]+$/.test(q)))) { dir = 1; used.add(i); } });
    // число и единица
    let num = null, unit = '', by = false; for (let i = 0; i < w.length; i++) { if (used.has(i) || !/^\d+(\.\d+)?$/.test(w[i])) continue; const one = fields.filter(f => f.type === 'num'), nums = (got.length ? got.map(g => g.f) : prev.length ? prev : one.length === 1 ? (prev = one) : []).filter(f => f.type === 'num'); if (!nums.length) break; num = +w[i]; unit = w[i + 1] || ''; used.add(i); if (/^(мм|см|м|милл|сант|метр|град|проц|раз)/.test(unit)) used.add(i + 1); else unit = ''; by = w[i - 1] === 'на' && dir !== 0; if (/^раз/.test(unit)) by = true; break; }
    if (w.includes('вдвое')) { num = 2; unit = 'раза'; by = true; used.add(w.indexOf('вдвое')); }
    const color = w.map((x, i) => [i, !used.has(i) && cn(x)]).filter(q => q[1]);
    // варианты из списков
    const pool = got.length ? got.map(g => g.f).filter(f => f.type === 'enum') : [], all = fields.filter(f => f.type === 'enum'), opts = []; for (const f of all) for (const it of f.list || []) { const names = [it[1], ...(it[2] || [])]; let b = null; for (const nm of names) { const p = words(nm).filter(x => !STOP.has(x)), full = hit(p, w, new Set([...used].filter(i => !got.some(g => g.at.includes(i))))); if (p.length && full) { const sc = 10 + full.length * 3 + full.filter((i, n) => w[i] === p[n]).length; if (!b || sc > b.sc) b = { sc, at: full }; } else { const at = p.filter(x => x.length > 3 || /\d\D*\d/.test(x)).map(x => w.findIndex((y, i) => !used.has(i) && same(y, x))).filter(i => i >= 0); if (at.length && (!b || at.length * 2 > b.sc)) b = { sc: at.length * 2, at }; } } if (b) opts.push({ f, it, ...b, sc: b.sc + (pool.includes(f) ? 6 : 0) }); }
    let done = false; const off = has(OFF), on = has(ON);
    // цвет
    if (color.length) { const cf = got.map(g => g.f).filter(f => f.type === 'color'), cw8 = wait.filter(f => f.type === 'color'), only = fields.filter(f => f.type === 'color'), t = cf.length || cw8.length ? [...cw8, ...cf] : prev.filter(f => f.type === 'color').length && !got.length ? prev.filter(f => f.type === 'color') : only.some(f => f.main) ? only.filter(f => f.main).slice(0, 1) : only.length === 1 ? only : []; if (t.length) { let hex = COLORS[color.at(-1)[1]]; if (w.some(x => /^темн/.test(x))) hex = shade(hex, .62); if (w.some(x => /^светл/.test(x))) hex = shade(hex, 1.35); w.forEach((x, i) => /^(темн|светл|ярк)/.test(x) && used.add(i)); color.forEach(q => used.add(q[0])); t.forEach(f => put(f, hex)); prev = t; done = true; } }
    // список
    for (;;) { const c = opts.filter(o => !(o.f.k in set && o.done) && !o.at.some(i => used.has(i) && !got.some(g => g.at.includes(i) && (g.f === o.f || g.f.type === 'color' && o.sc >= 13))) && !(off && o.it[0] !== 'none' && o.sc < 16)).sort((a, b) => b.sc - a.sc), b = c[0]; if (!b) break; const tie = c.filter(o => o.f === b.f && o.sc === b.sc && o.it !== b.it); if (tie.length && b.sc < 13) { ask.push({ k: b.f.k, n: b.f.n, list: [b, ...tie].slice(0, 6).map(o => [o.it[0], o.it[1]]) }); [b, ...tie].forEach(o => o.at.forEach(i => used.add(i))); opts.splice(0, opts.length, ...opts.filter(o => o.f !== b.f)); done = true; continue; } put(b.f, b.it[0]); b.at.forEach(i => used.add(i)); for (const nm of [b.it[1], ...(b.it[2] || [])]) hit(words(nm).filter(x => !STOP.has(x)), w, used)?.forEach(i => used.add(i)); prev = [b.f]; done = true; for (let i = opts.length; i--;) if (opts[i].f === b.f) opts.splice(i, 1); }
    // числа, галочки, «убери»
    const gf = got.map(g => g.f).filter(f => !(f.k in set) || f.type !== 'enum'), tn = (gf.length ? gf : num != null && !done ? prev : []).filter(f => f.type === 'num'), big = has(['намного', 'сильно', 'гораздо', 'очень']), small = has(['чуть', 'немного', 'слегка', 'чуть-чуть', 'немножко']), top = w.some(x => /^максим/.test(x)), low = w.some(x => /^миним/.test(x)) && num == null;
    for (const f of tn) {
      const c = +cur(f) || 0; let v = null;
      if (num != null) { let n = num, k = unitK(f.unit, unit); if (/^раз/.test(unit)) v = dir < 0 ? c / n : c * n; else if (/^проц/.test(unit) && f.unit !== '%') v = c * (1 + (dir || 1) * n / 100); else { if (k != null) n *= k; else if (f.unit === 'мм' && !unit && !by) { if (n < 30 && (f.max || 0) >= 1000) n *= 1000; else if (n < (f.min || 0) && n * 10 >= (f.min || 0) && n * 10 <= f.max) n *= 10; } v = by ? c + (dir || 1) * n : n; } }
      else if (top) v = f.max; else if (low) v = f.min; else if (off) v = f.min; else if (dir) { const s = Math.max(f.step || 1, Math.abs(c || (f.max - f.min) * .3) * (big ? .25 : small ? .05 : .1)); v = c + dir * s; if (fit(f, v) === c) v = c + dir * (f.step || 1); } else if (on && !c) v = f.min + (f.max - f.min) * .35;
      if (v != null) { put(f, v); done = true; }
    }
    for (const f of gf) { if (f.type === 'bool') { put(f, !off); done = true; } else if (f.type === 'enum' && off && f.list.some(x => x[0] === 'none')) { put(f, 'none'); done = true; } }
    if (off) mark(OFF); if (on) mark(ON);
    if (!done && got.length) { wait = [...wait, ...got.map(g => g.f)]; prev = wait; }
    else { if (done && wait.length && (dir || num != null)) for (const f of wait.filter(f => f.type === 'num' && !(f.k in set))) { const c = +cur(f) || 0; put(f, num != null ? by ? c + (dir || 1) * num * (unitK(f.unit, unit) || 1) : num * (unitK(f.unit, unit) || 1) : c * (1 + dir * .1)); } if (done && got.length) prev = got.map(g => g.f); if (done) wait = []; }
    w.forEach((x, i) => { if (!used.has(i) && !STOP.has(x) && !(done && /^[12]$/.test(x)) && !begins(x, ['намного', 'чуть', 'максим', 'миним'])) rest.push(x); });
  }
  for (const f of wait) if (!(f.k in set) && !keep.has(f.k)) rest.push(f.n.toLowerCase());
  for (const k of keep) { delete set[k]; delete notes[k]; } for (const f of fields) if (f.k in set && String(set[f.k]) === String(f.v) && !notes[f.k]) notes[f.k] = 'уже так';
  return { set, notes, rest, ask: ask.filter(a => !(a.k in set)), keep: [...keep] };
}
function shade(h, k) { return '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join(''); }

// Запрос к нейросети: те же поля, ответ только изменениями
export const prompt = (what, fields, text, { focus = '', hist = [], photo = false } = {}) => `Ты меняешь проект «${what}» по просьбе человека. Просьба часто надиктована, слова бывают распознаны с ошибками: пойми смысл. Верни ТОЛЬКО JSON:
{"set":{"ключ":значение},"why":"одно короткое предложение, что изменил","miss":"чего из просьбы нельзя сделать этими полями, иначе пусто"}
В set только то, что нужно изменить. Всё, о чём не просили, не трогай и не перечисляй. Если просят настроение или стиль, выбери 2–6 подходящих полей.${focus ? `\nЧеловек сейчас в подразделе «${focus}»: неясные слова относи к нему.` : ''}
Поля (ключ | название | сейчас | что можно):
${fields.map(f => `${f.k} | ${f.n} | ${f.v ?? 'нет'} | ${f.type === 'num' ? `число ${f.min}…${f.max}${f.unit ? ' ' + f.unit : ''}` : f.type === 'bool' ? 'true или false' : f.type === 'color' ? '#rrggbb' : f.list.map(x => `${x[0]} (${x[1]})`).join(', ')}`).join('\n')}${hist.length ? '\nПрошлые просьбы: ' + hist.slice(-4).map(h => `«${h}»`).join(', ') : ''}${photo ? '\nК просьбе приложено фото: перенеси с него то, что можно выразить полями.' : ''}
Просьба: «${text.slice(0, 2000)}»`;
