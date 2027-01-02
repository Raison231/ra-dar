/* РаДар · общий модуль тестов: визуализации состояний, открытие тестов и режимов, прогресс.
   Один источник для страниц: tests, test, rentgen, ra, account. Подключать после ra-api.js и ra-shell.js. */
(function () {
  const LSg = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, LSs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FIRST = 'rentgen', VIDEO_MAX = 2, VIDEO_GAP = 3 * 864e5;

  /* ---------- анимированные визуализации состояний ---------- */
  const W = (c, b) => `<svg viewBox="0 0 200 200" class="rat-art" style="--pc:${c}" aria-hidden="true"><defs><radialGradient id="g${c.slice(1)}"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><circle cx="100" cy="100" r="96" fill="url(#g${c.slice(1)})" opacity=".55"/>${b}</svg>`;
  const A = (attr, vals, dur, extra) => `<animate attributeName="${attr}" values="${vals}" dur="${dur}s" repeatCount="indefinite"${extra || ''}/>`;
  const R = (from, to, dur, cx = 100, cy = 100) => `<animateTransform attributeName="transform" type="rotate" from="${from} ${cx} ${cy}" to="${to} ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite"/>`;
  const ART = {
    rentgen: c => window.raModArt ? window.raModArt('rentgen', c, 'rat-art') : W(c, `<g fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"><ellipse cx="100" cy="46" rx="16" ry="19"/><path d="M100 66v76"/>${[0, 1, 2, 3, 4].map(i => `<path d="M100 ${80 + i * 13}c-${30 - i * 2} -4 -${38 - i * 3} 6 -${40 - i * 3} 14M100 ${80 + i * 13}c${30 - i * 2} -4 ${38 - i * 3} 6 ${40 - i * 3} 14"/>`).join('')}<path d="M78 150l22 14 22-14"/></g>
      <g>${[...Array(9)].map((_, i) => `<circle cx="${28 + i * 18}" cy="182" r="1.6" fill="currentColor" opacity=".35"/>`).join('')}</g>
      <g><rect x="18" y="0" width="164" height="16" fill="${c}" opacity=".22">${A('y', '18;168;18', 4)}</rect><rect x="18" y="0" width="164" height="2.5" fill="${c}">${A('y', '25;175;25', 4)}</rect></g>
      <circle cx="100" cy="104" r="5" fill="${c}">${A('r', '4;8;4', 1.6)}${A('opacity', '1;.4;1', 1.6)}</circle>`),
    love: c => W(c, `<g fill="none" stroke-width="3"><circle cx="82" cy="100" r="34" stroke="currentColor" stroke-opacity=".45">${A('cx', '74;86;74', 4)}</circle><circle cx="118" cy="100" r="34" stroke="${c}">${A('cx', '126;114;126', 4)}</circle></g>
      <g transform="translate(100 108)"><g><path d="M0 20s-26-15-26-33a13 13 0 0126-5 13 13 0 0126 5c0 18-26 33-26 33z" fill="${c}" fill-opacity=".85"/><animateTransform attributeName="transform" type="scale" values="1;1.14;1;1.07;1" dur="1.4s" repeatCount="indefinite"/></g></g>
      <path d="M14 160h50l8-14 12 26 10-20 8 8h84" fill="none" stroke="${c}" stroke-width="2.5" stroke-dasharray="190" stroke-dashoffset="190">${A('stroke-dashoffset', '190;0;-190', 3)}</path>`),
    bound: c => W(c, `<circle cx="100" cy="100" r="58" fill="none" stroke="${c}" stroke-width="3">${A('r', '54;62;54', 2.4)}${A('stroke-opacity', '1;.5;1', 2.4)}</circle><circle cx="100" cy="100" r="58" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="4 6">${R(0, 360, 20)}</circle>
      <circle cx="100" cy="100" r="16" fill="currentColor" fill-opacity=".8"/>${[0, 72, 144, 216, 288].map((g, i) => { const a = g * Math.PI / 180, x1 = 100 + Math.cos(a) * 96, y1 = 100 + Math.sin(a) * 96, x2 = 100 + Math.cos(a) * 66, y2 = 100 + Math.sin(a) * 66; return `<circle r="4" fill="currentColor" fill-opacity=".6"><animate attributeName="cx" values="${x1};${x2};${x1}" dur="${2 + i * .3}s" repeatCount="indefinite"/><animate attributeName="cy" values="${y1};${y2};${y1}" dur="${2 + i * .3}s" repeatCount="indefinite"/></circle>`; }).join('')}`),
    fear: c => W(c, `<circle cx="100" cy="96" r="46" fill="${c}" fill-opacity=".9"/><circle cx="100" cy="96" r="46" fill="#0b0a0e">${A('cx', '150;112;150', 6)}</circle>
      ${[0, 1, 2].map(i => `<circle cx="100" cy="96" r="50" fill="none" stroke="${c}" stroke-width="1.5">${A('r', '50;92', 3, ` begin="${i}s"`)}${A('stroke-opacity', '.6;0', 3, ` begin="${i}s"`)}</circle>`).join('')}
      <g fill="currentColor"><circle cx="86" cy="160" r="3">${A('opacity', '0;1;0', 4)}</circle><circle cx="114" cy="160" r="3">${A('opacity', '0;1;0', 4)}</circle></g>`),
    success: c => W(c, `<g fill="currentColor" fill-opacity=".25">${[0, 1, 2, 3, 4].map(i => `<rect x="${28 + i * 30}" y="${150 - i * 22}" width="22" height="${22 + i * 22}" rx="4">${A('fill-opacity', '.15;.6;.15', 2.5, ` begin="${i * .3}s"`)}</rect>`).join('')}</g>
      <path d="M30 150 L62 128 L92 108 L122 82 L170 34" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="200" stroke-dashoffset="200">${A('stroke-dashoffset', '200;0;0', 3)}</path><path d="M158 32h14v14" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>
      ${[0, 1, 2].map(i => `<path d="M${150 + i * 12} ${50 - i * 8}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="${c}">${A('opacity', '0;1;0', 1.5, ` begin="${i * .5}s"`)}</path>`).join('')}`),
    money: c => W(c, `<path id="lm${c.slice(1)}" d="M100 100c22-30 62-30 62 0s-40 30-62 0-62-30-62 0 40 30 62 0z" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="3"/>
      <circle r="9" fill="${c}"><animateMotion dur="3.6s" repeatCount="indefinite"><mpath href="#lm${c.slice(1)}"/></animateMotion></circle><circle r="5" fill="${c}" opacity=".5"><animateMotion dur="3.6s" begin=".25s" repeatCount="indefinite"><mpath href="#lm${c.slice(1)}"/></animateMotion></circle>
      ${[0, 1, 2].map(i => `<ellipse cx="100" cy="${164 - i * 9}" rx="22" ry="6" fill="${c}" fill-opacity="${.4 + i * .2}" stroke="${c}">${A('opacity', '0;1;1;0', 3, ` begin="${i * .4}s"`)}</ellipse>`).join('')}`),
    path: c => W(c, `<circle cx="100" cy="92" r="52" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-width="2.5"/>${[0, 90, 180, 270].map(g => `<path d="M100 44v8" stroke="currentColor" stroke-opacity=".5" stroke-width="3" transform="rotate(${g} 100 92)"/>`).join('')}
      <g><path d="M100 56l9 36-9 36-9-36z" fill="${c}"/><path d="M100 92l9 36h-18z" fill="currentColor" fill-opacity=".5"/><animateTransform attributeName="transform" type="rotate" values="-35 100 92;25 100 92;-10 100 92;12 100 92;0 100 92;-35 100 92" dur="5s" repeatCount="indefinite"/></g>
      <path d="M40 176c30-20 60 6 92-12s24-22 32-28" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="5 7">${A('stroke-dashoffset', '60;0', 2)}</path><path d="M166 124l3 7 7 2-7 3-3 7-3-7-7-3 7-2z" fill="${c}">${A('opacity', '.4;1;.4', 1.6)}</path>`),
    roots: c => W(c, `<path d="M100 120V60M100 86l-24-22M100 76l22-24M100 66l-12-20M100 96l28-16" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="4" stroke-linecap="round" stroke-dasharray="120" stroke-dashoffset="120">${A('stroke-dashoffset', '120;0;0;120', 6)}</path>
      ${[[76, 60], [124, 50], [88, 42], [130, 78], [100, 52]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="10" fill="${c}" fill-opacity=".7">${A('r', '0;10;10;0', 6, ` begin="${i * .15}s"`)}</circle>`).join('')}
      <path d="M100 120v24M100 128l-30 26M100 132l26 24M100 140l-12 34M100 140l14 30M80 146l-24 8M122 152l26 2" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="90">${A('stroke-dashoffset', '90;0;0;90', 6)}</path><path d="M40 120h120" stroke="currentColor" stroke-opacity=".3" stroke-width="2"/>`),
    lead: c => { const N = [[40, 60], [160, 56], [30, 140], [170, 140], [100, 176], [100, 28]]; return W(c, `${N.map(([x, y], i) => `<path d="M${x} ${y}L100 100" stroke="${c}" stroke-width="2" stroke-dasharray="4 5">${A('stroke-dashoffset', '18;0', 1 + i * .15)}</path><circle cx="${x}" cy="${y}" r="7" fill="currentColor" fill-opacity=".6">${A('fill-opacity', '.3;.9;.3', 2, ` begin="${i * .3}s"`)}</circle>`).join('')}
      <circle cx="100" cy="100" r="22" fill="${c}">${A('r', '20;25;20', 2)}</circle><path d="M88 106l-3-14 9 6 6-10 6 10 9-6-3 14z" fill="#0b0a0e"/>`); },
    self: c => W(c, `<g>${R(0, 360, 16)}<polygon points="100,30 150,80 100,170 50,80" fill="${c}" fill-opacity=".25" stroke="${c}" stroke-width="3"/><path d="M50 80h100M100 30l-20 50 20 90 20-90z" fill="none" stroke="${c}" stroke-width="2" stroke-opacity=".8"/></g>
      <circle cx="100" cy="90" r="30" fill="${c}" opacity=".2">${A('r', '24;40;24', 3)}${A('opacity', '.3;0;.3', 3)}</circle><path d="M134 46l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="currentColor">${A('opacity', '0;1;0', 2)}</path>`),
    energy: c => W(c, `<circle cx="100" cy="56" r="14" fill="none" stroke="currentColor" stroke-opacity=".6" stroke-width="3"/><path d="M100 72v46M76 90h48M100 118l-16 34M100 118l16 34" stroke="currentColor" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
      <path d="M10 100q15-30 30 0t30 0 30 0 30 0 30 0 30 0" fill="none" stroke="${c}" stroke-width="3">${A('d', 'M10 100q15-30 30 0t30 0 30 0 30 0 30 0 30 0;M10 100q15 30 30 0t30 0 30 0 30 0 30 0 30 0;M10 100q15-30 30 0t30 0 30 0 30 0 30 0 30 0', 1.6)}</path><circle cx="100" cy="96" r="10" fill="${c}">${A('r', '8;14;8', 1.2)}</circle>`),
    emo: c => W(c, `${[0, 1, 2, 3].map(i => `<circle cx="100" cy="100" r="10" fill="none" stroke="${c}" stroke-width="2.5">${A('r', '10;90', 4, ` begin="${i}s"`)}${A('stroke-opacity', '1;0', 4, ` begin="${i}s"`)}</circle>`).join('')}<circle cx="100" cy="40" r="6" fill="${c}">${A('cy', '20;96;96', 4)}${A('opacity', '1;1;0', 4)}</circle>`),
    time: c => W(c, `<circle cx="100" cy="100" r="80" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="3"/><path d="M100 20a80 80 0 0180 80" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round">${R(0, 360, 6)}</path>
      <path d="M72 50h56M72 150h56M76 50c0 30 48 34 48 50s-48 20-48 50M124 50c0 30-48 34-48 50s48 20 48 50" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="3"/>
      <path d="M86 140h28l-14-14z" fill="${c}">${A('opacity', '.5;1;.5', 3)}</path>${[0, 1, 2].map(i => `<circle cx="100" cy="104" r="2.5" fill="${c}">${A('cy', '100;136', 1.2, ` begin="${i * .4}s"`)}</circle>`).join('')}`)
  };
  const GEN = c => W(c, `${[30, 52, 74].map((r, i) => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="${8 + i * 4} ${10 + i * 3}">${R(i % 2 ? 360 : 0, i % 2 ? 0 : 360, 10 + i * 4)}</circle>`).join('')}<circle cx="100" cy="100" r="12" fill="${c}">${A('r', '10;15;10', 2)}</circle>`);
  const art = (p, cls) => `<span class="rat-wrap ${cls || ''}" style="color:var(--fg,#F4F1EB)">${(ART[p.art || p.id] || GEN)(p.c || '#E8C27A')}</span>`;

  /* ---------- режимы прохождения ---------- */
  const MODES = {
    text: { n: 'Текст', s: 'пишешь ответы', c: '#8FD3FF', base: 12,
      gets: ['12 граней и индекс свободы', 'Архетип и портрет из 8 черт', 'Слова-маркеры в твоих ответах', 'Главные тормоза и план на 7 дней'],
      how: 'Читаешь вопрос, выбираешь вариант и дописываешь своими словами. На iPhone удобно диктовать кнопкой 🎙 на клавиатуре.',
      art: c => W(c, `<rect x="30" y="50" width="140" height="100" rx="14" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="3"/>${[0, 1, 2].map(i => `<rect x="48" y="${72 + i * 22}" height="8" rx="4" fill="${c}" width="0">${A('width', `0;${[96, 70, 84][i]};${[96, 70, 84][i]};0`, 4, ` begin="${i * .6}s"`)}</rect>`).join('')}<rect x="48" y="132" width="3" height="14" fill="currentColor">${A('opacity', '1;0;1', 1)}</rect>`) },
    voice: { n: 'Голос', s: 'говоришь вслух', c: '#8EE3B4', base: 12, plus: 5,
      gets: ['Всё, что даёт текст', '+ темп речи и паузы', '+ слова-паразиты', '+ неуверенные формулировки', '+ развёрнутость и категоричность'],
      how: 'Говоришь — слова появляются на экране. Голос считывает то, что не видно в тексте: как быстро ты отвечаешь, где сбиваешься и чем заполняешь паузы.',
      art: c => W(c, `${[...Array(13)].map((_, i) => { const h = 20 + Math.abs(Math.sin(i * 1.3)) * 70; return `<rect x="${22 + i * 12.5}" y="${100 - h / 2}" width="7" height="${h}" rx="3.5" fill="${c}"><animate attributeName="height" values="${h};${h * .3};${h}" dur="${.8 + (i % 4) * .2}s" repeatCount="indefinite"/><animate attributeName="y" values="${100 - h / 2};${100 - h * .15};${100 - h / 2}" dur="${.8 + (i % 4) * .2}s" repeatCount="indefinite"/></rect>`; }).join('')}`) },
    video: { n: 'Видео', s: 'камера читает лицо', c: '#E8C27A', base: 12, plus: 24,
      gets: ['Всё, что дают текст и голос', '+ 478 точек лица в каждом кадре', '+ микроэмоции: радость, страх, удивление, напряжение', '+ искренность и уход взгляда на каждом вопросе', '+ пульс по лицу, моргание, асимметрия', '+ журнал реакций с точной секундой', '+ видео твоих ответов'],
      how: 'Камера считывает лицо прямо в браузере — видео никуда не отправляется. В конце получаешь разбор, где видно, на каком вопросе тело сказало правду раньше слов.',
      art: c => W(c, `<ellipse cx="100" cy="100" rx="48" ry="60" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/>${[[82, 86], [118, 86], [100, 106], [86, 128], [114, 128], [100, 132], [70, 100], [130, 100], [100, 64], [90, 150], [110, 150]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}">${A('opacity', '.2;1;.2', 1.5, ` begin="${i * .12}s"`)}</circle>`).join('')}
      <path d="M40 40h22M40 40v22M160 40h-22M160 40v22M40 160h22M40 160v-22M160 160h-22M160 160v-22" stroke="${c}" stroke-width="4" stroke-linecap="round"/><rect x="44" y="0" width="112" height="3" fill="${c}">${A('y', '46;154;46', 3)}</rect>`) }
  };

  /* ---------- прогресс и открытия ---------- */
  const local = () => LSg('ra-passed', []);
  let ST = LSg('ra-prog', null);
  const build = list => {
    const passed = new Set(list.map(x => x.pack)), vids = list.filter(x => x.mode === 'video' || x.mode === 'face').map(x => x.at).sort((a, b) => a - b);
    return { passed, list, videoUsed: vids.length, lastVideo: vids[vids.length - 1] || 0, at: Date.now() };
  };
  const state = () => { if (!ST) ST = build(local()); else if (!(ST.passed instanceof Set)) ST = build(ST.list || []); return ST; };
  async function refresh() {
    let list = local();
    try { if (window.RA && RA.tok()) { const r = await RA.u('GET', '/api/me/results'); list = list.concat((r || []).map(x => ({ pack: x.pack, mode: x.mode, at: x.at }))); } } catch (e) {}
    const seen = new Set(), uniq = list.filter(x => { const k = x.pack + x.mode + Math.round((x.at || 0) / 6e4); if (seen.has(k)) return false; seen.add(k); return true; });
    ST = build(uniq); LSs('ra-prog', { list: uniq }); document.dispatchEvent(new CustomEvent('rat:progress', { detail: ST })); return ST;
  }
  const mark = (pack, mode) => { const l = local(), x = { pack, mode, at: Date.now() }; l.push(x); LSs('ra-passed', l.slice(-200)); const all = (state().list || []).concat([x]); ST = build(all); LSs('ra-prog', { list: all }); };
  /* главы тестов: правила в server/ra-karta-core.js, список тестов берём с учётом добавленных Александром */
  const chapters = s => { s = s || state(); if (!window.RAKARTA || !window.RA) return null; const pub = LSg('ra-pub', null), P = RA.packs(pub), have = new Set(P.map(p => p.id)); return RAKARTA.chapters(RAKARTA.order(P.filter(p => !RAKARTA.BASE.includes(p.id)).map(p => ({ id: p.id }))).filter(id => have.has(id)), s.passed); };
  const onAir = id => { const st = (LSg('ra-pub', null) || {}).state; return !!(st && st.live && st.live.on && st.live.pack === id); };
  const isLocked = (p, s) => { s = s || state(); if (p.id === FIRST || s.passed.has(p.id)) return false; if (!s.passed.size) return true; if (onAir(p.id)) return false; const C = chapters(s); return C ? RAKARTA.locked(p.id, C, s.passed) : false; };
  const lockWhy = (p, s) => { s = s || state(); const C = chapters(s), c = C && RAKARTA.chapterOf(C, p.id); if (!s.passed.size || !c || c.n === 1) return 'Откроется после Рентгена'; if (c.extra) return 'Откроется после первой главы'; const b = C[c.n - 2]; return b.need === b.ids.length ? `Откроется после всей главы ${b.n}` : `Откроется после любых ${b.need} тестов главы ${b.n}`; };
  const video = s => { s = s || state();
    if (!s.passed.size) return { ok: false, why: 'Откроется после первого теста', left: VIDEO_MAX };
    const left = Math.max(0, VIDEO_MAX - s.videoUsed); if (!left) return { ok: false, why: 'Видео-разборы использованы · новые откроются у Александра', left: 0 };
    const wait = s.lastVideo ? s.lastVideo + VIDEO_GAP - Date.now() : 0;
    if (wait > 0) { const d = Math.ceil(wait / 864e5); return { ok: false, why: `Следующий видео-разбор через ${d} ${d === 1 ? 'день' : d < 5 ? 'дня' : 'дней'}`, left }; }
    return { ok: true, left, why: `Доступно видео-разборов: ${left} из ${VIDEO_MAX} · 1 раз в 3 дня` }; };
  const lockedCount = list => list.filter(p => p.id !== FIRST).length;

  /* сколько вопросов увидит человек: не больше 10 */
  const qn = p => p.id === FIRST && !(p.q || []).length ? 10 : Math.min(10, (p.q || []).length);

  /* общая карточка теста для всех страниц */
  const card = (p, pub) => {
    const s = state(), lock = isLocked(p, s), done = s.passed.has(p.id), n = (pub && pub.packCounts && pub.packCounts[p.id]) || 0, live = pub && pub.state && pub.state.live && pub.state.live.on && pub.state.live.pack === p.id, tags = [];
    if (live) tags.push(['В эфире', '#FF4B3E']); if (p.st && window.RA && RA.PST[p.st] && p.st !== 'new') tags.push(RA.PST[p.st]); if (window.RA && RA.isNew(p) && !lock) tags.push(['NEW', '#FF6A55']); if (done) tags.push(['✓ Пройден', '#8EE3B4']); if (p.id === FIRST && !s.passed.size) tags.push(['Старт', '#E8C27A']); if (lock) tags.push(['Закрыт', '#4A4652']);
    return `<a class="tc rat-tc${lock ? ' rat-lock' : ''}" href="test?p=${esc(p.id)}" style="--pc:${esc(p.c || '#E8C27A')}"><div class="tags">${tags.map(t => `<span class="pst" style="--pc:${t[1]}">${t[0]}</span>`).join('')}</div>${art(p, 'sm')}<h3>${esc(p.n)}</h3><p>${esc(p.d || '')}</p>
     <div class="ft">${lock ? `<span class="rat-lk"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>${lockWhy(p, s)}</span>` : p.au !== false ? '<span class="by"><span class="ava au" style="width:22px;height:22px"><span style="font-size:8px">Ра</span></span>Создал <b>Александр Ра</b><span class="ck">✓</span></span>' : ''}<span class="sp"></span><span class="mu num" style="font-size:12px">${qn(p)} вопр.${n ? ' · ' + n + ' прошли' : ''}</span></div></a>`;
  };
  if (!document.getElementById('rat-css')) { const st = document.createElement('style'); st.id = 'rat-css'; st.textContent = `
.rat-wrap{display:block;width:120px;height:120px}.rat-wrap.sm{width:84px;height:84px;margin:-4px 0 6px -6px}.rat-wrap.lg{width:min(380px,80vw);height:min(380px,80vw)}.rat-wrap.md{width:150px;height:150px}.rat-wrap>svg.rat-art{width:100%!important;height:100%!important;max-width:none!important;overflow:visible;display:block}
.rat-tc{position:relative}.rat-lock{filter:saturate(.25);opacity:.72}.rat-lock .rat-art{opacity:.55}.rat-lk{font-size:12px;font-weight:800;color:var(--mu)}
.rat-lk{display:inline-flex;align-items:center;gap:6px}.rat-lk svg{width:15px;height:15px;flex:none}
@media (prefers-reduced-motion:reduce){.rat-art *{animation:none!important}}`; document.head.appendChild(st); }
  const modeArt = (m, cls) => `<span class="rat-wrap ${cls || ''}" style="color:var(--fg,#F4F1EB)">${MODES[m].art(MODES[m].c)}</span>`;
  window.raTestCard = card;
  window.RAT = { FIRST, qn, art, modeArt, ART, MODES, state, refresh, mark, isLocked, lockWhy, chapters, video, lockedCount, card, VIDEO_MAX };
  if (window.RA) refresh();
})();
