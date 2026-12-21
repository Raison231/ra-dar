/* РаДар · уровень 2 разбора: 15 модулей-озарений по коду рождения.
   Каждый модуль: инсайт-заголовок → закономерность → как это выглядит в жизни → практика на 7 дней → навык.
   Опирается на RACODE (энергии 0–9) и расчёт РаДар (o из RAENG.rd). RADEEP.mods(M, o) → [модули]. */
(function () {
  const AC = '#FFB21A';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sumD = n => String(n).split('').reduce((a, c) => a + (+c || 0), 0);
  const dr = n => { n = Math.abs(n); if (!n) return 0; return n % 9 || 9; };
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const low = s => s ? s[0].toLowerCase() + s.slice(1) : s;

  /* практики и навыки по цифрам */
  const PR = {
    0: ['Пауза с намерением', ['10 минут тишины перед важным решением — без телефона и музыки', 'раз в неделю «обнуление»: вычеркни одно дело, которое тянешь из привычки', 'после паузы запиши первую мысль — это и есть ответ']],
    1: ['Инициатива', ['каждое утро один первый шаг до 10:00 — пока не включились сомнения', 'один раз в день заяви позицию вслух, первым', 'не начинай новое, пока не закрыл один старт до конца']],
    2: ['Глубокий контакт', ['один разговор в день без телефона и спешки', 'спроси близкого: «а что ты на самом деле чувствуешь?» — и дослушай', 'вечером запиши одну скрытую связь, которую заметил за день']],
    3: ['Сила слова', ['каждый день одна мысль на три строки — в заметки или канал', 'расскажи историю вместо объяснения хотя бы раз в день', '10 минут речи вслух на диктофон и одно прослушивание']],
    4: ['Система', ['одна задача в день — до конца, без переключений', 'опиши один повторяющийся процесс в пяти шагах', 'выпусти одну вещь на 80% — раньше, чем станет идеальной']],
    5: ['Связи', ['познакомь двух людей, которым это полезно', 'объясни сложное за минуту и проверь, поняли ли', 'одна новая встреча в неделю вне привычного круга']],
    6: ['Сердечное лидерство', ['спроси близкого «что тебе сейчас нужно?»', 'один раз в день скажи «нет» без оправданий', 'собери людей вокруг одного общего дела или ужина']],
    7: ['Управление энергией', ['30 минут движения перед главной задачей дня', 'один главный удар в день вместо десяти мелких', 'найди, где утекает энергия, и отрежь одну утечку']],
    8: ['Материализация', ['одно действие в день, которое приносит деньги или результат', 'делегируй одну задачу, которую держишь из контроля', 'каждый вечер — три цифры: доход, расход, часы на главное']],
    9: ['Видение', ['раз в день спроси себя «зачем это всё?» и запиши ответ', 'закрой одно незавершённое дело из прошлого', '15 минут в неделю на картину года: куда ты идёшь']]
  };
  const REL = (a, b) => a === b ? ['двойник', 'одна энергия звучит дважды — сила и тень удваиваются', '#FF6A55'] : a + b === 9 || a + b === 18 ? ['зеркало', 'числа дополняют друг друга до целого — внутри нет пустоты', '#8EE3B4'] : (a - b) % 3 === 0 ? ['резонанс', 'одна волна: энергии усиливают друг друга без усилий', AC] : Math.abs(a - b) === 1 ? ['соседи', 'плавный переход: одно легко перетекает в другое', '#9be7ff'] : ['трение', 'разные скорости — здесь рождается и конфликт, и рост', '#CDBBFF'];
  const CYC = { '1-4-7': ['создание → структура → чистая энергия', 'ты превращаешь импульс в систему, а систему — в топливо'], '2-5-8': ['контакт → суть → материя', 'из встречи у тебя рождается результат: твои деньги и дела идут через людей'], '3-6-9': ['поток → сердце → источник', 'ты проводник смыслов: через тебя идёт то, что больше тебя'] };
  const cycOf = d => [1, 4, 7].includes(d) ? '1-4-7' : [2, 5, 8].includes(d) ? '2-5-8' : '3-6-9';
  const YEAR = { 1: 'старт: время сеять и начинать новое', 2: 'связи: время союзов, терпения и партнёров', 3: 'выражение: время голоса, творчества и видимости', 4: 'фундамент: время строить систему и опору', 5: 'перемены: время движения, свободы и новых дверей', 6: 'сердце: время семьи, ответственности и заботы', 7: 'глубина: время учёбы, тишины и переосмысления', 8: 'урожай: время денег, власти и масштаба', 9: 'завершение: время закрыть циклы и отпустить лишнее' };

  /* ---------- визуализации ---------- */
  const P9 = (r, cx = 160, cy = 130) => [...Array(9)].map((_, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / 9; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  const T = (x, y, s, fs = 14, fill = 'currentColor', op = 1, fw = 700) => `<text x="${x}" y="${y}" font-size="${fs}" text-anchor="middle" dominant-baseline="middle" font-weight="${fw}" fill="${fill}" fill-opacity="${op}" font-family="JetBrains Mono,monospace">${s}</text>`;
  const svg = (w, h, b) => `<svg class="l2v" viewBox="0 0 ${w} ${h}" role="img">${b}</svg>`;
  function vRing(hi, chords, label, sub) {
    const p = P9(100); let s = `<circle cx="160" cy="130" r="100" fill="none" stroke="currentColor" stroke-opacity=".12"/>`;
    (chords || []).forEach(([a, b], i) => { const A = p[a - 1], B = p[b - 1]; if (!A || !B) return; s += `<line class="dw" style="transition-delay:${(.4 + i * .25).toFixed(2)}s" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="${AC}" stroke-width="2.4" stroke-opacity=".85"/>`; });
    p.forEach(([x, y], k) => { const d = k + 1, on = hi.includes(d); s += `<g class="pp" style="transition-delay:${(.2 + k * .07).toFixed(2)}s"><circle cx="${x}" cy="${y}" r="${on ? 17 : 13}" fill="${on ? AC : 'var(--bg)'}" stroke="${on ? AC : 'currentColor'}" stroke-opacity="${on ? 1 : .3}"/>${T(x, y + 1, d, on ? 15 : 12, on ? '#07080A' : 'currentColor', on ? 1 : .5, 800)}</g>`; });
    s += `<g class="pp" style="transition-delay:1.2s">${T(160, 124, label, 34, AC, 1, 800)}${sub ? `<text x="160" y="154" font-size="11" text-anchor="middle" fill="currentColor" fill-opacity=".55" font-family="Manrope" font-weight="700" letter-spacing="1">${sub}</text>` : ''}</g>`;
    return svg(320, 260, s);
  }
  function vPairs(v, rels) {
    const pt = [[160, 34], [286, 130], [160, 226], [34, 130]], nm = ['сознание', 'действие', 'реализация', 'суть']; let s = '';
    rels.forEach(([i, j, r], k) => { s += `<line class="dw" style="transition-delay:${(.3 + k * .2).toFixed(2)}s" x1="${pt[i][0]}" y1="${pt[i][1]}" x2="${pt[j][0]}" y2="${pt[j][1]}" stroke="${r[2]}" stroke-width="3" stroke-opacity=".8"/>`; });
    v.forEach((x, i) => { s += `<g class="pp" style="transition-delay:${(.1 + i * .15).toFixed(2)}s"><circle cx="${pt[i][0]}" cy="${pt[i][1]}" r="24" fill="var(--bg)" stroke="${AC}" stroke-width="2.4"/>${T(pt[i][0], pt[i][1] + 1, x, 20, AC, 1, 800)}<text x="${pt[i][0]}" y="${pt[i][1] + (i === 2 ? 40 : -36)}" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity=".55" font-family="Manrope" font-weight="800" letter-spacing="1">${nm[i].toUpperCase()}</text></g>`; });
    return svg(320, 262, s);
  }
  function vSpiral(tail) {
    let d = '', s = ''; const pts = tail.map((x, i) => { const a = i * 1.15 - 1.6, r = 22 + i * 17; return [160 + Math.cos(a) * r, 128 + Math.sin(a) * r]; });
    for (let t = 0; t <= 5.2; t += .08) { const a = t * 1.15 - 1.6, r = 22 + t * 17; d += (t ? 'L' : 'M') + (160 + Math.cos(a) * r).toFixed(1) + ' ' + (128 + Math.sin(a) * r).toFixed(1); }
    s += `<path class="dw" d="${d}" fill="none" stroke="${AC}" stroke-width="2" stroke-opacity=".6"/>`;
    pts.forEach(([x, y], i) => { s += `<g class="pp" style="transition-delay:${(.5 + i * .3).toFixed(2)}s"><circle cx="${x}" cy="${y}" r="${15 + i}" fill="${i ? 'var(--bg)' : AC}" stroke="${AC}"/>${T(x, y + 1, tail[i], 14, i ? AC : '#07080A', 1, 800)}</g>`; });
    return svg(320, 256, s);
  }
  function vTimeline(cur, label) {
    let s = ''; for (let k = 1; k <= 9; k++) { const x = 18 + (k - 1) * 32, on = k === cur, h = 30 + [.3, .45, .6, .55, .7, .6, .5, .95, .4][k - 1] * 110; s += `<g class="pp" style="transition-delay:${(.2 + k * .08).toFixed(2)}s"><rect x="${x}" y="${170 - h}" width="24" height="${h}" rx="7" fill="${on ? AC : 'currentColor'}" fill-opacity="${on ? 1 : .12}"/>${T(x + 12, 188, k, 12, on ? AC : 'currentColor', on ? 1 : .5, 800)}</g>`; }
    s += `<g class="pp" style="transition-delay:1.2s"><text x="${18 + (cur - 1) * 32 + 12}" y="${170 - (30 + [.3, .45, .6, .55, .7, .6, .5, .95, .4][cur - 1] * 110) - 12}" font-size="11" text-anchor="middle" fill="${AC}" font-family="Manrope" font-weight="800">${label}</text></g>`;
    return svg(320, 200, s);
  }
  function vGap(a, b) {
    let s = `<line x1="20" y1="90" x2="300" y2="90" stroke="currentColor" stroke-opacity=".15" stroke-width="2"/>`; const X = d => 20 + (d - 1) * 35;
    for (let d = 1; d <= 9; d++) s += `${T(X(d), 118, d, 12, 'currentColor', .45)}<circle cx="${X(d)}" cy="90" r="3" fill="currentColor" fill-opacity=".3"/>`;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    s += `<path class="dw" d="M${X(a)} 90 Q${(X(a) + X(b)) / 2} ${a === b ? 30 : 20} ${X(b)} 90" fill="none" stroke="${AC}" stroke-width="3"/>`;
    s += `<g class="pp" style="transition-delay:.2s"><circle cx="${X(a)}" cy="90" r="16" fill="var(--bg)" stroke="${AC}" stroke-width="2.4"/>${T(X(a), 91, a, 15, AC, 1, 800)}<text x="${X(a)}" y="62" font-size="10" text-anchor="middle" fill="currentColor" fill-opacity=".6" font-family="Manrope" font-weight="800">СЕЙЧАС</text></g>`;
    s += `<g class="pp" style="transition-delay:1.6s"><circle cx="${X(b)}" cy="90" r="18" fill="${AC}"/>${T(X(b), 91, b, 16, '#07080A', 1, 800)}<text x="${X(b)}" y="${a === b ? 62 : 145}" font-size="10" text-anchor="middle" fill="${AC}" font-family="Manrope" font-weight="800">МИССИЯ</text></g>`;
    return svg(320, 160, s);
  }
  function vSkills(sk) {
    let s = ''; sk.forEach(([n, lv], i) => { const y = 22 + i * 34; s += `<g class="pp" style="transition-delay:${(.2 + i * .15).toFixed(2)}s"><text x="8" y="${y + 5}" font-size="12.5" fill="currentColor" font-family="Manrope" font-weight="700">${esc(n)}</text>${[0, 1, 2, 3, 4].map(k => `<rect x="${172 + k * 28}" y="${y - 7}" width="22" height="14" rx="4" fill="${k < lv ? AC : 'currentColor'}" fill-opacity="${k < lv ? 1 : .12}"/>`).join('')}</g>`; });
    return svg(320, 22 + sk.length * 34, s);
  }
  function vSplit(a, b, la, lb) {
    return svg(320, 170, `<g class="pp" style="transition-delay:.2s"><circle cx="105" cy="85" r="62" fill="${AC}" fill-opacity=".14" stroke="${AC}" stroke-width="2"/>${T(105, 80, a, 38, AC, 1, 800)}<text x="105" y="112" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity=".6" font-family="Manrope" font-weight="800">${la}</text></g><g class="pp" style="transition-delay:.7s"><circle cx="215" cy="85" r="62" fill="#FF6A55" fill-opacity=".1" stroke="#FF6A55" stroke-width="2"/>${T(215, 80, b, 38, '#FF6A55', 1, 800)}<text x="215" y="112" font-size="10.5" text-anchor="middle" fill="currentColor" fill-opacity=".6" font-family="Manrope" font-weight="800">${lb}</text></g>`);
  }

  /* ---------- модули ---------- */
  function mods(M, o) {
    const E = M.E, P = M.P, r = P.map(p => p.red), [L, R, B, S] = r, A = i => E[i], out = [];
    const now = new Date(), py = dr(sumD(o.d) + sumD(o.mo) + sumD(now.getFullYear())), pm = dr(py + now.getMonth() + 1), pd = dr(pm + now.getDate());
    const age = now.getFullYear() - +o.y - ((now.getMonth() + 1 < +o.mo || (now.getMonth() + 1 === +o.mo && now.getDate() < +o.d)) ? 1 : 0), cyc9 = Math.floor(age / 9) + 1, inCyc = age % 9 + 1, cycE = dr(cyc9);
    const add = m => out.push(m);
    const life = d => [`В деле: ${A(d).sph.work}.`, `В деньгах: ${A(d).sph.money}.`, `В любви: ${A(d).sph.love}.`];

    const e5 = A(M.v5);
    add({ k: 'пятая энергия · число целого', head: `В тебе есть пятая сила — ${e5.noun}. Её не видно в дате, но её чувствуют все вокруг.`, pat: `Сложи все четыре полных числа: ${P.map(p => p.v).join(' + ')} = ${M.WC.join(' → ')}. Это частота, которую ты излучаешь, когда включён целиком: ${e5.ess}. Когда суть (${S}) прожита, жизнь начинает просить большего — ${e5.gift}.`, viz: vRing([M.v5, ...r], [[r[0] || 9, M.v5 || 9], [r[1] || 9, M.v5 || 9], [r[2] || 9, M.v5 || 9], [r[3] || 9, M.v5 || 9]], M.v5, 'ЧИСЛО ЦЕЛОГО'), life: life(M.v5), d: M.v5 });
    add({ k: 'мост · от себя к миссии', head: `Между тем, кто ты есть, и тем, зачем ты здесь, стоит один мост — энергия «${A(M.bridge).noun}».`, pat: `${P[3].v} − ${P[0].v} = ${M.BC.join(' → ')}. Чтобы из «${P[0].arch.name}» дойти до «${P[3].arch.name}», нужна энергия ${M.bridge}: ${A(M.bridge).ess}. Пока ты её избегаешь — миссия ощущается далёкой. Как только включаешь — всё начинает складываться само.`, viz: vGap(L || 9, S || 9), life: [`Мост включается, когда ты ${A(M.bridge).v2}.`, `Главный навык твоей жизни — ${A(M.bridge).gift}.`, `Тень моста: ${A(M.bridge).shadow} — сигнал, что ты свернул с пути.`], d: M.bridge });
    const rels = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) rels.push([i, j, REL(r[i] || 9, r[j] || 9)]);
    const cnt = {}; rels.forEach(x => cnt[x[2][0]] = (cnt[x[2][0]] || 0) + 1); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const fr = rels.find(x => x[2][0] === 'трение'), nmP = ['сознание', 'действие', 'реализация', 'суть'];
    add({ k: 'внутренний диалог · 6 связей', head: top[0] === 'трение' ? 'Внутри тебя спорят сильные части. Именно поэтому ты растёшь быстрее других.' : top[0] === 'резонанс' ? 'Твои числа звучат в одной волне — когда ты в своём, тебя невозможно остановить.' : top[0] === 'двойник' ? 'Одна энергия звучит в тебе дважды — это и суперсила, и главная ловушка.' : 'Твои числа дополняют друг друга — внутри тебя редкая цельность.', pat: `Четыре числа связаны шестью нитями. У тебя: ${Object.entries(cnt).map(([k, v]) => `${k} ×${v}`).join(', ')}. ${top[0][0].toUpperCase() + top[0].slice(1)} — ${rels.find(x => x[2][0] === top[0])[2][1]}.${fr ? ` Главное трение — между «${nmP[fr[0]]}» (${r[fr[0]]}) и «${nmP[fr[1]]}» (${r[fr[1]]}): там, где ты хочешь одного, а делаешь другое.` : ''}`, viz: vPairs(P.map(p => p.fin), rels), life: [`Когда «${nmP[0]}» и «${nmP[3]}» в согласии — ты на своём месте.`, fr ? `Когда устаёшь без причины — это спорят ${nmP[fr[0]]} и ${nmP[fr[1]]}.` : 'Усталость у тебя почти всегда внешняя: чужие задачи, чужой ритм.', 'Решения, принятые из резонанса, не требуют силы воли.'], d: fr ? r[fr[1]] : S });
    const cy = Object.entries(M.cyc).sort((a, b) => b[1] - a[1])[0];
    add({ k: 'двигатель кода · тип и спираль', head: M.type === 'axis' ? 'Ты — ось. Люди и события вращаются вокруг тебя, даже когда ты стоишь на месте.' : 'Ты — разгонщик. Твоя сила включается в движении, а в застое ты гаснешь.', pat: `Цикл ${cy[0]} (${cy[1]} из 4 чисел): ${CYC[cy[0]][0]} — ${CYC[cy[0]][1]}. Хвост спирали от числа реализации: ${M.tail.join(' → ')} — так твоя энергия раскручивается виток за витком.`, viz: vSpiral(M.tail), life: [M.type === 'axis' ? 'Тебе не нужно бегать за возможностями — стань точкой притяжения.' : 'Меняй среду, когда застрял: новое место запускает тебя заново.', `Каждый виток спирали — новый уровень: ${M.tail.slice(0, 3).map(x => A(x).noun.toLowerCase()).join(' → ')}…`, 'Чем чаще ты проходишь виток до конца, тем быстрее следующий.'], d: M.tail[1] });
    add({ k: 'тайминг · твоё окно сейчас', head: `Сейчас у тебя ${py}-й личный год: ${YEAR[py].split(':')[0]}. Действовать против него — как грести против течения.`, pat: `Личный год ${py} — ${YEAR[py]}. Личный месяц ${pm} — ${YEAR[pm].split(': ')[1]}. Личный день ${pd} — ${YEAR[pd].split(': ')[1]}. Это не прогноз, а ритм: каждый девятилетний цикл повторяет одну и ту же волну.`, viz: vTimeline(py, 'ты здесь'), life: [`Этот год про ${YEAR[py].split(': ')[1]}.`, `Этот месяц: ${YEAR[pm].split(': ')[1]}.`, `Сегодня: ${YEAR[pd].split(': ')[1]}.`], d: py });
    if (age > 0) add({ k: 'виток жизни · циклы по 9 лет', head: `Тебе ${age}. Ты на ${cyc9}-м витке жизни, ${inCyc}-й год из девяти — и этот виток учит тебя энергии ${cycE}.`, pat: `Жизнь идёт циклами по 9 лет. Каждый виток приносит свой урок: ${cyc9}-й — про ${A(cycE).ess}. Внутри витка ты на ${inCyc}-м году: ${YEAR[inCyc].split(': ')[1]}. Через ${9 - inCyc + 1} ${9 - inCyc + 1 === 1 ? 'год' : 'лет'} начнётся новый виток — то, что не закроешь сейчас, перейдёт с тобой.`, viz: vTimeline(inCyc, `${age} лет`), life: [`Урок витка: ${A(cycE).gift}.`, `Ловушка витка: ${A(cycE).shadow}.`, `К концу витка ты сможешь ${A(cycE).sup}.`], d: cycE });
    const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => [d, o.cnt[d] || 0]).sort((a, b) => b[1] - a[1]), loud = counts[0][0];
    add({ k: 'громкость · что звучит в тебе сильнее всего', head: `Цифра ${loud} звучит в твоём коде ${counts[0][1]} ${[2,3,4].includes(counts[0][1]) ? 'раза' : 'раз'}. Это голос, который ты слышишь громче всех — и иногда он заглушает остальные.`, pat: `${A(loud).noun}: ${A(loud).ess}. Когда энергии много, она работает как суперсила — ${A(loud).gift}. Но если её не тратить, она перегревается и уходит в тень: ${A(loud).shadow}.`, viz: vRing([loud], [], loud, `×${counts[0][1]} В КОДЕ`), life: [`Суперсила: ${A(loud).sup}.`, `Перегрев: ${A(loud).shadow}.`, 'Правило: громкую энергию тратят каждый день — иначе она тратит тебя.'], d: loud });
    const empty = counts.filter(x => !x[1]).map(x => x[0]);
    if (empty.length) add({ k: 'слепые зоны · пустые клетки', head: `В твоём коде нет ${empty.length === 1 ? 'цифры' : 'цифр'} ${empty.join(', ')}. Это не слабость — это место, куда в твою жизнь приходят нужные люди.`, pat: `Пустые клетки силы цифр — энергии, которые не даны от рождения: ${empty.map(d => A(d).noun.toLowerCase()).join(', ')}. Их не нужно ломать в себе — их «одалживают»: у партнёров, команды, друзей, у которых эти цифры в ядре. Твои самые сильные союзы часто закрывают именно эти клетки.`, viz: vRing(empty, [], empty.length, 'ЗОНЫ РОСТА'), life: empty.slice(0, 3).map(d => `Нет ${d}: тебе трудно ${low(A(d).gift.split(' и ')[0])} — ищи рядом того, кто ${A(d).v2}.`), d: empty[0] });
    if (M.hidden.length) add({ k: 'скрытые помощники', head: M.hidden.length === 1 ? `Цифра ${M.hidden[0]} спрятана в твоих суммах. Она включается только в процессе — поэтому ты сильнее, чем кажешься на старте.` : `Цифры ${M.hidden.join(', ')} спрятаны в твоих суммах. Они включаются только в процессе — поэтому ты сильнее, чем кажешься на старте.`, pat: `Их нет в итоговом коде, но через них проходит энергия, пока числа сворачиваются: ${M.hidden.map(d => `${d} — ${A(d).ess}`).join('; ')}. Люди замечают их у тебя не сразу — зато надолго.`, viz: vRing(M.hidden, [], M.hidden.length, 'ПОМОЩНИКА'), life: M.hidden.slice(0, 3).map(d => `${A(d).noun}: в нужный момент ты умеешь ${A(d).sup}.`), d: M.hidden[0] });
    const gap = Math.abs((S || 9) - (L || 9));
    add({ k: 'разрыв · кто ты сейчас и кем становишься', head: gap === 0 ? 'Твоё сознание и твоя миссия — одно число. Ты уже то, кем пришёл стать. Осталось перестать в этом сомневаться.' : `Между тем, кто ты внутри (${L}), и твоей миссией (${S}) — ${gap} ${gap < 5 ? 'шага' : 'шагов'}. Это расстояние и есть твой путь.`, pat: `Внутри ты — ${A(L).noun.toLowerCase()}: ${A(L).ess}. Миссия — ${A(S).noun.toLowerCase()}: ${A(S).ess}. ${gap === 0 ? 'Путь не вперёд, а вглубь.' : `Чем ближе ты к ${S}, тем меньше нужно усилий: жизнь сама подбрасывает ситуации, которые учат тебя ${low(A(S).gift)}.`}`, viz: vGap(L || 9, S || 9), life: [`Сейчас ты ${A(L).v2}.`, `Миссия просит: ${A(S).sup}.`, `Признак, что ты на пути: тебя всё чаще просят о том, что даёт ${S}.`], d: S });
    add({ k: 'формула успеха', head: `Твоя формула: ${A(L).v2} → ${A(R).v2} → ${A(B).v2}. Пропускаешь шаг — и результат не приходит.`, pat: `Сознание ${L} даёт состояние, действие ${R} — способ, реализация ${B} — результат. Когда ты сначала ${A(L).v2}, потом ${A(R).v2}, получается ${A(B).noun.toLowerCase()}: ${A(B).ess}. Большинство людей прыгают сразу к результату — поэтому выгорают.`, viz: vRing([L, R, B].filter(Boolean), [[L || 9, R || 9], [R || 9, B || 9]], `${L}→${R}→${B}`, 'ФОРМУЛА'), life: [`Шаг 1 — состояние: ${A(L).gift}.`, `Шаг 2 — действие: ${A(R).gift}.`, `Шаг 3 — результат: ${A(B).gift}.`], d: R });
    add({ k: 'денежная закономерность', head: `Деньги приходят к тебе не через «больше работать», а через энергию «${A(R).noun}» — так устроен твой канал.`, pat: `Действие ${R}: ${A(R).sph.money}. Реализация ${B}: ${A(B).sph.money}. Утечка денег у тебя происходит в одном месте — ${A(R).shadow}.`, viz: vSplit(R, B, 'КАНАЛ', 'РЕЗУЛЬТАТ'), life: [`Где зарабатывать: ${A(B).sph.work}.`, `Как продавать: через то, что даёт ${R} — ${A(R).gift}.`, `Стоп-сигнал: ${A(R).shadow}.`], d: R === 8 ? 8 : B });
    add({ k: 'любовная закономерность', head: `В отношениях ты ищешь снаружи энергию «${A(L).noun}» — а по-настоящему выбираешь того, кто ведёт тебя к «${A(S).noun}».`, pat: `Сознание ${L}: ${A(L).sph.love}. Суть ${S}: ${A(S).sph.love}. Повторяющийся сценарий: если рядом человек, который гасит твою ${L}, ты уходишь в тень — ${A(L).shadow}.`, viz: vSplit(L, S, 'ТЫ ВНУТРИ', 'ТВОЙ ПУТЬ'), life: [`Тебе нужен партнёр, рядом с которым ты ${A(L).v2}.`, `Тяжело с теми, кто требует обратного: ${A(L).shadow}.`, `Лучший союз — тот, где у партнёра есть твои пустые клетки.`], d: L });
    add({ k: 'утечка энергии', head: `Твоя энергия утекает не туда, куда ты думаешь. Главная утечка — ${low(A(L).shadow.split(',')[0])}.`, pat: `Сознание ${L} в тени: ${A(L).shadow}. Действие ${R} в тени: ${A(R).shadow}. Обе утечки включаются, когда ты живёшь чужим ритмом — чужие задачи, чужие ожидания, чужая скорость.`, viz: vSplit(L, R, 'УТЕЧКА 1', 'УТЕЧКА 2'), life: ['Если устал без нагрузки — это утечка, а не лень.', `Восстанавливает: ${A(L).sph.body}.`, `Заряжает: ${A(R).sph.body}.`], d: 7 });
    const sk = [...new Set([...A(L).skills, ...A(R).skills, ...A(B).skills, ...A(S).skills, ...A(M.v5).skills])].slice(0, 6).map((n, i) => [n, Math.max(1, 5 - i)]);
    add({ k: 'дерево навыков · что прокачивать', head: `У тебя ${sk.length} навыков, заложенных кодом. Два из них уже работают на автомате — остальные ждут, когда ты их включишь.`, pat: `Навыки из твоих чисел: ${sk.map(x => x[0]).join(', ')}. Природные (${sk.slice(0, 2).map(x => x[0]).join(', ')}) даются легко. Остальные — точки роста: прокачай их, и код раскроется на следующий уровень.`, viz: vSkills(sk), life: ['Природный навык качают объёмом — делай больше того, что и так получается.', 'Навык роста качают маленькими шагами каждый день.', 'Каждый пройденный тест в РаДаре добавляет навык в профиль.'], d: S });
    return out.map((m, i) => Object.assign(m, { n: i + 1, pr: PR[m.d] || PR[S] || PR[9] }));
  }

  const CSS = `#film .l2{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-areas:'tx vz' 'tx pc';gap:clamp(14px,3vw,36px) clamp(14px,3vw,36px);align-items:start}#film .l2 .tx{grid-area:tx}#film .l2 .vz{grid-area:vz}#film .l2 .pc{grid-area:pc}@media(max-width:820px){#film .l2{grid-template-columns:minmax(0,1fr);grid-template-areas:'vz' 'tx' 'pc'}#film .l2v{max-height:240px}}
#film .l2v{width:100%;height:auto;max-width:420px;display:block;margin:0 auto;color:#F1EEE6}
#film .l2v .dw{stroke-dasharray:700;stroke-dashoffset:700;transition:stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1)}#film .sc.on .l2v .dw{stroke-dashoffset:0}
#film .l2v .pp{opacity:0;transition:opacity .6s}#film .sc.on .l2v .pp{opacity:1}
#film .ah{font:800 clamp(24px,4vw,40px)/1.12 var(--ui);letter-spacing:-.035em;margin:8px 0 0}
#film .ah:before{content:"";display:block;width:46px;height:3px;border-radius:2px;background:${AC};margin-bottom:14px;box-shadow:0 0 18px ${AC}}
#film .pat{font-size:16.5px;line-height:1.55;color:var(--mu);margin:0}
#film .lfe{display:grid;gap:8px}#film .lfe div{padding:11px 14px;border-radius:14px;border:1px solid var(--ln);background:var(--cd);font-size:15px;border-left:3px solid ${AC}}
#film .prc{padding:16px;border-radius:20px;border:1px solid rgba(255,178,26,.45);background:linear-gradient(120deg,rgba(255,178,26,.12),transparent 70%)}
#film .prc h4{margin:0 0 8px;font:800 12px/1 var(--ui);letter-spacing:.12em;text-transform:uppercase;color:${AC}}#film .prc ol{margin:0;padding-left:20px;display:grid;gap:6px;font-size:15px}
#film .prc .sk{display:inline-flex;gap:8px;align-items:center;margin-top:12px;padding:6px 12px;border-radius:999px;background:${AC};color:#07080A;font:800 12.5px var(--ui)}
#film .meter{display:flex;gap:10px;align-items:center;font:800 12px var(--ui);color:var(--mu);letter-spacing:.06em;text-transform:uppercase}#film .meter i{flex:1;height:6px;border-radius:4px;background:rgba(241,238,230,.1);overflow:hidden;position:relative}#film .meter i b{position:absolute;inset:0;width:0;background:linear-gradient(90deg,#FF6A55,${AC});transition:width 1.6s cubic-bezier(.2,.9,.2,1) .6s;border-radius:4px}#film .sc.on .meter i b{width:var(--w)}#film .meter span{color:${AC}}
#film .l2lock{position:relative}#film .l2lock .blur{filter:blur(8px);pointer-events:none;user-select:none;max-height:460px;overflow:hidden}#film .l2lock .veil2{position:absolute;inset:0;display:grid;place-items:start center;text-align:center;padding:60px 16px 16px;background:linear-gradient(180deg,rgba(7,8,10,.35),rgba(7,8,10,.9) 40%)}#film .l2lock .veil2>div{display:grid;gap:10px;justify-items:center;max-width:380px}`;

  function meter(p) { return `<div class="meter a">раскрыто <i><b style="--w:${p}%"></b></i> <span>${p}%</span></div>`; }
  function modHTML(m, total, locked) {
    const pct = Math.min(85, 10 + m.n * Math.round(75 / total));
    const body = `<div class="l2"><div class="tx" style="display:grid;gap:14px"><p class="pat a d2">${esc(m.pat)}</p><div class="lfe a d3">${m.life.map(x => `<div>${esc(cap(x))}</div>`).join('')}</div></div>
      <div class="vz a d1">${m.viz}</div><div class="pc"><div class="prc a d4"><h4>практика на 7 дней</h4><ol>${m.pr[1].map(x => `<li>${esc(cap(x))}</li>`).join('')}</ol><span class="sk">навык +1 · ${esc(m.pr[0])}</span></div></div></div>`;
    return `${meter(pct)}<div class="fk a">озарение ${String(m.n).padStart(2, '0')} / ${total} · ${esc(m.k)}</div><h2 class="ah a d1">${esc(m.head)}</h2>
      ${locked ? `<div class="l2lock a d2"><div class="blur">${body}</div><div class="veil2"><div><b style="font-size:18px">Закономерность, жизнь и практика — после входа</b><span style="color:var(--mu);font-size:14.5px">Ещё ${total - 2} озарений уровня 2 откроются бесплатно, разбор сохранится в профиль.</span><button class="btn pri" data-login>Войти и открыть всё</button></div></div></div>` : body}`;
  }
  function introHTML(total) {
    return `<div class="in center" style="max-width:760px">${meter(10)}<div class="lv a d1">уровень 2 · глубина</div><h1 class="t1 a d2">Всё, что ты видел, — это 10% тебя.</h1>
      <p class="lead a d3">Дальше ${total} озарений: скрытая пятая энергия, мост к миссии, внутренний диалог чисел, твоё окно во времени, денежные и любовные закономерности, утечки энергии и дерево навыков. К каждому — практика на 7 дней.</p>
      <p class="hint2 a d4">Листай — и смотри, как растёт процент.</p></div>`;
  }
  window.RADEEP = { mods, modHTML, introHTML, CSS };
})();
