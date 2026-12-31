/* РаДар · воронка и личный кабинет v2: связи, комнаты, челленджи, профиль-витрина */
(function(){
const R=window.RCORE,D=window.RDATA,S=window.RSTORE,LS=S.LS,M=window.RMATCH,IC=window.RICON;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const app=$('#app'),root=document.documentElement;
const t0=LS.get('radar-theme','');if(t0)root.dataset.theme=t0;
$('#th').onclick=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';LS.set('radar-theme',root.dataset.theme)};
const RW=M.RW;
const AC='#FFB21A';
const QS=new URLSearchParams(location.search);
let U=null,TAB=LS.get('rc-tab','profile'),F=LS.get('rc-funnel',{step:'form'}),TQ=null,CFG={ra:{on:false}},BUYN=null;
const CLEAN=[];const cleanup=()=>{while(CLEAN.length)try{CLEAN.pop()()}catch(e){}};

/* ---------- утилиты ---------- */
const today0=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const dayIdx=start=>Math.round((today0()-pd(start))/864e5);
const pct=x=>Math.round(x*100);
const fmtD=d=>d.toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
const ago=t=>{const s=(Date.now()-t)/1000;return s<60?'только что':s<3600?Math.floor(s/60)+' мин':s<86400?Math.floor(s/3600)+' ч':new Date(t).toLocaleDateString('ru-RU')};
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2400)};
let svT=null;const save=()=>{clearTimeout(svT);svT=setTimeout(()=>{if(U)S.save(U).catch(e=>toast(e.message))},400)};
const mask=i=>i&&i.addEventListener('input',()=>{let v=i.value.replace(/\D/g,'').slice(0,8);if(v.length>4)v=v.slice(0,2)+'.'+v.slice(2,4)+'.'+v.slice(4);else if(v.length>2)v=v.slice(0,2)+'.'+v.slice(2);i.value=v});
const ini=n=>esc((String(n||'?').trim()[0]||'?').toUpperCase());
const url=l=>/^https?:\/\//i.test(l)?l:'https://'+l;
function confetti(){const c=document.createElement('div');c.className='conf';const col=[AC,'#7CE0B0','#FF7A9A','#9FB7FF','#E8A2FF'];for(let i=0;i<70;i++){const p=document.createElement('i');p.style.left=Math.random()*100+'vw';p.style.background=col[i%5];p.style.animationDelay=Math.random()*.5+'s';p.style.animationDuration=1.2+Math.random()+'s';c.appendChild(p)}document.body.appendChild(c);setTimeout(()=>c.remove(),2600)}
function modal(html,cls){const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="${cls||''}" role="dialog" aria-modal="true"><button class="mx" aria-label="Закрыть">×</button>${html}</div>`;document.body.appendChild(m);
 const close=()=>{m.remove();document.removeEventListener('keydown',k);(m._onclose||(()=>{}))()};const k=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',k);
 m.addEventListener('click',e=>{if(e.target===m||e.target.classList.contains('mx')||e.target.hasAttribute('data-x'))close()});m.close=close;return m}

/* ---------- модель человека ---------- */
const numOf=p=>{if(!p)return null;if(p.ds){const o=R.rd(p.ds);if(o)return o}const c=p.code;if(!c||!c.L)return null;return{...c,d:String(c.day||c.L).padStart(2,'0'),v:[c.L,c.R,c.B,c.top],master:c.master||[],hidden:true}};
const calc=p=>numOf(p);
function chArr(u){const ch=u.ch||{};return ch.act||(ch.active?[ch.active]:[])}
function score(u){const parts=[];
 if(u.quick&&u.quick.score!=null)parts.push([u.quick.score,1]);
 chArr(u).forEach(a=>{const m=Object.values(a.marks||{});const ok=m.filter(x=>x===1).length;if(m.length>=3)parts.push([ok/m.length,2])});
 const h=(u.ch&&u.ch.hist)||[];if(h.length)parts.push([h.reduce((s,x)=>s+x.pct,0)/h.length,1]);
 const tv=Object.values(u.tests||{});if(tv.length)parts.push([tv.reduce((s,x)=>s+x.p,0)/tv.length,1]);
 if(!parts.length)return null;return parts.reduce((s,[v,w])=>s+v*w,0)/parts.reduce((s,[,w])=>s+w,0)}
function person(u){const o=calc(u.profile);if(!o)return null;const a=D.archOf(o,u.profile.g),sc=score(u),st=D.stateOf(sc);return{o,a,sc,st,psy:D.psyName(a,st)}}
function skillsOf(u,P){const out=[];P.a.base.light.t.forEach(t=>out.push([t,0,'природный']));
 Object.entries(u.tests||{}).forEach(([id,r])=>(r.skills||[]).forEach((s,i)=>out.push([s,r.lvl,id])));return out}
const CPF=[['Имя',p=>p.name],['Дата рождения',p=>p.ds],['Город',p=>p.city],['Рассказ о себе',p=>(p.about||'').length>40],['Фото',p=>p.avatar],['Чем занимаешься',p=>p.headline],['Бизнес',p=>(p.biz||[]).length],['Услуги в бизнесе',p=>(p.biz||[]).some(b=>(b.services||[]).length)],['Кейсы',p=>(p.cases||[]).length],['Кого ищешь',p=>(p.look||[]).length],['Контакт',p=>p.tg||p.ig],['Что можешь дать',p=>p.offer]];
function completeness(u){const p=u.profile;let n=CPF.filter(([,f])=>f(p)).length;if(Object.keys(u.tests||{}).length)n++;if(chArr(u).length||(u.ch&&(u.ch.hist||[]).length))n++;return n/(CPF.length+2)}
/* ---------- визуал: орбита РаДар ---------- */
function orb(o,a,st){const c=200,HR=128,pos=[['top',-90,o.top,'суть'],['lt',210,o.L,'сознание'],['rt',-30,o.R,'действие'],['bot',90,o.B,'реализация']];
 const hexPts=[-90,-30,30,90,150,210].map(g=>{const r=g*Math.PI/180;return[c+Math.cos(r)*HR,c+Math.sin(r)*HR]});
 const col=st==='light'?'#7CE0B0':st==='shadow'?'#FF6B5A':AC;
 let s=`<defs><radialGradient id="og" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${AC}" stop-opacity=".28"/><stop offset="1" stop-color="${AC}" stop-opacity="0"/></radialGradient><linearGradient id="sg" x1="0" x2="1"><stop offset="0" stop-color="${AC}" stop-opacity="0"/><stop offset="1" stop-color="${AC}" stop-opacity=".55"/></linearGradient></defs>`;
 s+=`<circle cx="200" cy="200" r="190" fill="url(#og)"/>`;[190,150,110,70].forEach(r=>s+=`<circle cx="200" cy="200" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".12"/>`);
 for(let k=0;k<36;k++){const g=k*10*Math.PI/180;s+=`<path d="M${200+Math.cos(g)*184} ${200+Math.sin(g)*184}L${200+Math.cos(g)*(k%3?190:178)} ${200+Math.sin(g)*(k%3?190:178)}" stroke="currentColor" stroke-opacity=".3"/>`}
 s+=`<g class="sweep"><path d="M200 200L200 10A190 190 0 0 1 334 66Z" fill="url(#sg)" opacity=".55"/><path d="M200 200L334 66" stroke="${AC}" stroke-width="2"/></g>`;
 s+=`<polygon points="${hexPts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${AC}" stroke-opacity=".5" stroke-width="1.5"/>`;
 s+=`<path d="M${hexPts[5].join(' ')}L200 200L${hexPts[1].join(' ')}M200 200L${hexPts[0].join(' ')}M200 200L${hexPts[3].join(' ')}" fill="none" stroke="currentColor" stroke-opacity=".18"/>`;
 pos.forEach(([k,g,v,l],i)=>{const r=g*Math.PI/180,x=c+Math.cos(r)*HR,y=c+Math.sin(r)*HR;s+=`<g class="pop" style="animation-delay:${.25+i*.18}s;transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="27" fill="var(--bg)" stroke="${AC}" stroke-width="2"/><text x="${x}" y="${y+1}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono,ui-monospace,monospace" font-weight="800" font-size="24" fill="currentColor">${v}</text><text x="${x}" y="${y+(k==='top'?-40:42)}" text-anchor="middle" font-family="Manrope,system-ui,sans-serif" font-weight="700" font-size="12" fill="currentColor" fill-opacity=".6">${l}</text></g>`});
 s+=`<g class="pulse"><circle cx="200" cy="200" r="46" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-width="2"/></g><text x="200" y="202" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono,ui-monospace,monospace" font-weight="800" font-size="40" fill="${col}">${esc(a.master||a.sym)}</text>`;
 return `<div class="orb"><svg viewBox="0 0 400 400" role="img" aria-label="Матрица: сознание ${o.L}, действие ${o.R}, реализация ${o.B}, суть ${o.top}">${s}</svg></div>`}
function ring(p,size,label){const r=size/2-8,C=2*Math.PI*r;return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}: ${pct(p)}%"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="8"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${AC}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}" transform="rotate(-90 ${size/2} ${size/2})" style="transition:stroke-dashoffset 1.2s"/><text x="50%" y="48%" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono,ui-monospace,monospace" font-weight="800" font-size="${size/4.6}" fill="currentColor">${pct(p)}%</text><text x="50%" y="70%" text-anchor="middle" font-family="Manrope,system-ui,sans-serif" font-weight="700" font-size="10" fill="currentColor" fill-opacity=".55">${esc(label)}</text></svg>`}
const stBadge=st=>{const x=D.STATES.find(s=>s[0]===st);return `<span class="st ${st}">${x[2]} ${x[1]}</span>`};

/* ---------- ВОРОНКА ---------- */
function setF(p){Object.assign(F,p);LS.set('rc-funnel',F);render()}
function vForm(){const last=LS.get('radar-last',null),qd=new URLSearchParams(location.search).get('d');
 const ds=F.ds||qd||(last&&last.d)||'',nm=F.name||(last&&last.n)||'';
 app.innerHTML=`<section class="hero fade">
 <div><div class="k">Бесплатный разбор · 1 минута</div><h1 style="margin:12px 0 16px">Узнай свой <em>архетип</em> по дате рождения</h1>
 <p class="mu" style="font-size:18px;max-width:44ch">Четыре числа РаДар, твой персонаж из ${D.TOTAL.types} психотипов, роль, суперсила и ловушка. Потом — личный кабинет, челленджи и люди твоего кода.</p>
 <form id="ff" class="card" style="margin-top:22px" novalidate>
  <label class="f" for="fn">Имя</label><input id="fn" autocomplete="given-name" placeholder="Как тебя зовут" value="${esc(nm)}">
  <label class="f" for="fd">Дата рождения</label><input id="fd" class="num" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" value="${esc(ds)}">
  <label class="f">Персонаж</label><div class="seg" role="radiogroup"><button type="button" data-g="m" class="${F.g!=='f'?'on':''}">Мужской</button><button type="button" data-g="f" class="${F.g==='f'?'on':''}">Женский</button></div>
  <p class="err" id="fe"></p><button class="btn pri" style="width:100%;margin-top:4px">Получить разбор →</button>
  <p class="mu" style="font-size:13px;margin:12px 0 0;text-align:center">Уже есть аккаунт? <a href="#" data-act="login">Войти</a></p>
 </form></div>
 <div class="deco">${orb(R.rd('21.12.1990'),{sym:'◎',master:null},'flow')}</div></section>`;
 mask($('#fd'));let g=F.g||'m';
 app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{g=b.dataset.g;app.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',x===b))});
 $('#ff').onsubmit=e=>{e.preventDefault();const name=$('#fn').value.trim(),d=$('#fd').value.trim();
  if(!name){$('#fe').textContent='Напиши имя';return}if(!R.rd(d)){$('#fe').textContent='Дата в формате ДД.ММ.ГГГГ, например 07.04.1992';return}
  LS.set('radar-last',{d,n:name});setF({step:'reading',name,ds:d,g,quick:null,qa:[],qi:0});scrollTo(0,0)}}
const QUICK=[['Сколько у тебя энергии на этой неделе?',[['почти ноль',0],['хватает на базу',.5],['бьёт через край',1]]],['Начатые дела ты обычно…',[['бросаю на середине',0],['довожу половину',.5],['довожу до конца',1]]],['Люди вокруг тебя сейчас…',[['скорее забирают силы',0],['по-разному',.5],['заряжают и поддерживают',1]]]];
function vReading(){const p={name:F.name,ds:F.ds,g:F.g},o=calc(p),a=D.archOf(o,p.g),qs=F.quick&&F.quick.score,st=D.stateOf(qs),src=a.ms||a.base;
 const role=R.ROLE20[o.R]||['',''],sup=R.SUP17[o.L]||['',''];
 const qi=F.qi||0,qdone=F.quick&&F.quick.score!=null;
 app.innerHTML=`<div class="steps"><i class="on"></i><i class="on"></i><i class="${qdone?'on':''}"></i><i></i></div>
 <section class="hero fade"><div>${orb(o,a,st)}</div>
 <div class="ar"><div class="row"><span class="sym">${esc(a.sym)}</span><span class="sp"></span>${stBadge(st)}</div>
  <div class="k" style="margin-top:10px">${esc(F.name)}, твой архетип</div>
  <h2>${esc(a.name)}</h2>${a.master?`<div class="chip ac">мастер-число ${a.master} · ${esc(a.masterName)}</div>`:''}
  <p style="margin:12px 0 0"><b>${esc(src[st][a.g])}</b> — ${esc(src[st].d.charAt(0).toLowerCase()+src[st].d.slice(1))}</p>
  <div class="n4"><div><b>${o.L}</b><span>сознание</span></div><div><b>${o.R}</b><span>действие</span></div><div><b>${o.B}</b><span>реализация</span></div><div><b>${o.top}</b><span>суть</span></div></div>
  <div class="row"><span class="chip">роль: ${esc(role[0])}</span><span class="chip">суперсила: ${esc(sup[0])}</span></div>
  ${window.RACODE&&RACODE.code(p.ds)?`<div class="ins"><b>Архетип рождения:</b> ${esc(RACODE.code(p.ds).main.name)} · код ${RACODE.code(p.ds).str}. ${esc(RACODE.daily(RACODE.code(p.ds).pos[0].v).insight)}</div>`:''}
 </div></section>
 <section style="margin-top:26px" class="g2 fade">${R.POS.map((ps,i)=>`<div class="card blk"><div class="k">${ps[0]} · ${o.v[i]} · ${esc(R.NM(o.v[i]))}</div><h3 style="margin-top:6px">${esc(ps[1])}</h3><p>${esc(R.DP[o.v[i]][i])}</p></div>`).join('')}</section>
 <section class="g3 fade" style="margin-top:14px">
  <div class="card blk"><div class="k">Роль в команде</div><h3 style="margin-top:6px">${esc(role[0])}</h3><p>${esc(role[1])}</p></div>
  <div class="card blk"><div class="k">Суперсила</div><h3 style="margin-top:6px">${esc(sup[0])}</h3><p>${esc(sup[1])}</p></div>
  <div class="card blk"><div class="k">Ловушка</div><h3 style="margin-top:6px">Тень числа ${o.L}</h3><p>${esc(R.TRAP19[o.L]||src.shadow.d)}</p></div>
 </section>
 <div class="ins fade"><b>Инсайт:</b> твоя реализация ${o.B} рождается, когда сознание ${o.L} и действие ${o.R} работают вместе. ${esc(R.AFF19[o.top]?'Формула дня: «'+R.AFF19[o.top]+'»':'')}</div>
 <section class="card fade" style="margin-top:22px" id="qz">${qdone?`<div class="k">Состояние сейчас</div><h3 style="font-size:24px;margin:6px 0">${esc(src[st][a.g])} ${stBadge(st)}</h3><p class="mu" style="margin:0">Состояние живое: челленджи и тесты в кабинете будут его двигать — от тени к свету.</p>`
  :`<div class="k">Мини-тест · ${qi+1} из 3 · уточняет твоё состояние</div><h3 style="font-size:24px;margin-top:8px">${esc(QUICK[qi][0])}</h3><div class="qopt">${QUICK[qi][1].map((x,i)=>`<button data-q="${i}">${esc(x[0])}</button>`).join('')}</div>`}</section>
 <section class="lock card fade" style="margin-top:22px"><div class="blur g3">${D.FACETS.slice(0,6).map(f=>`<div class="facet"><div class="k">${f[0]}</div><p>${esc(R.F18[o.L][f[1]])}</p></div>`).join('')}</div>
  <div class="ov"><div><div class="k">Профессиональный разбор</div><h2 style="font-size:clamp(26px,4vw,40px);margin:8px 0">+12 граней, челленджи и люди твоего кода</h2>
  <p class="mu" style="max-width:46ch;margin:0 auto 16px">Чтобы получить полный разбор, создай аккаунт — нужен только логин и пароль. Профиль заполнится сам по твоему разбору.</p>
  <button class="btn pri" data-act="reg">Создать аккаунт →</button></div></div></section>
 <p class="row" style="margin-top:16px"><button class="btn sm" data-act="again">← Другая дата</button></p>`;
 app.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const ans=[...(F.qa||[]),QUICK[qi][1][+b.dataset.q][1]];
  if(ans.length<3)setF({qa:ans,qi:qi+1});else setF({qa:ans,qi:0,quick:{answers:ans,score:ans.reduce((s,x)=>s+x,0)/3}})})}
function vAuth(mode){const reg=mode==='reg';
 app.innerHTML=`<div class="steps"><i class="on"></i><i class="on"></i><i class="on"></i><i class="${reg?'':'on'}"></i></div>
 <section class="fade" style="max-width:480px;margin:0 auto"><div class="seg"><button data-m="reg" class="${reg?'on':''}">Регистрация</button><button data-m="login" class="${reg?'':'on'}">Вход</button></div>
 <h1 style="font-size:clamp(32px,5vw,48px);margin:18px 0 8px">${reg?'Создай аккаунт':'С возвращением'}</h1>
 <p class="mu" style="margin:0 0 8px">${reg?(F.ds?`Разбор для ${esc(F.name)} (${esc(F.ds)}) уже готов — он ляжет в профиль.`:'Сначала сделаем бесплатный разбор — он заполнит профиль.'):'Логин и пароль от кабинета.'}</p>
 <form id="af" class="card" novalidate><label class="f" for="al">Логин</label><input id="al" autocomplete="username" autocapitalize="none" placeholder="латиницей, от 3 символов">
 <label class="f" for="ap">Пароль</label><input id="ap" type="password" autocomplete="${reg?'new-password':'current-password'}" placeholder="от 6 символов">
 ${reg?'<label class="f" for="ap2">Пароль ещё раз</label><input id="ap2" type="password" autocomplete="new-password">':''}
 <p class="err" id="ae"></p><button class="btn pri" style="width:100%">${reg?'Создать и открыть кабинет':'Войти'}</button></form>
 ${S.remote?'':`<p class="mu" style="font-size:13px;margin-top:12px">Аккаунт сохраняется в этом браузере. Когда подключим сервер, профили станут видны в поиске людей с любого устройства.</p>`}</section>`;
 app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.dataset.m==='reg'&&!F.ds){setF({step:'form'});return}setF({step:b.dataset.m})});
 $('#af').onsubmit=async e=>{e.preventDefault();const l=$('#al').value.trim(),p=$('#ap').value,er=$('#ae');er.textContent='';
  if(!/^[a-zA-Z0-9_.-]{3,32}$/.test(l)){er.textContent='Логин: латиница, цифры, точка, дефис — от 3 до 32 символов';return}
  if(p.length<6){er.textContent='Пароль — от 6 символов';return}
  try{if(reg){if(p!==$('#ap2').value){er.textContent='Пароли не совпадают';return}
    U=await S.register(l,p,newUser());}else U=await S.login(l,p);
   LS.set('rc-funnel',{step:'form'});F={step:'form'};TAB='profile';render();scrollTo(0,0);if(reg){confetti();toast('Кабинет создан — профиль уже заполнен')}}
  catch(err){er.textContent=err.message}}}
function newUser(){const o=calc(F),a=D.archOf(o,F.g),role=R.ROLE20[o.R]||[''];
 return{profile:{name:F.name,ds:F.ds,g:F.g||'m',city:'',about:`${a.name}${a.master?' · '+a.masterName:''}. ${R.DP[o.L][0]}`,headline:role[0],tg:'',ig:'',avatar:'',biz:[],cases:[],look:[],offer:'',public:true},
  quick:F.quick||null,ch:{active:null,hist:[]},tests:{}}}


/* ================= КАБИНЕТ ================= */
const TABS=[['profile','Профиль'],['biz','Бизнес'],['edit','О себе'],['links','Связи'],['rooms','Комнаты'],['ch','Челленджи'],['facets','Грани'],['tests','Тесты']];
const TABI={profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',biz:'<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',links:'<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.6 10.7l6.8-3.4M8.6 13.3l6.8 3.4"/>',rooms:'<path d="M4 5h16v11H8l-4 4z"/>',ch:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 13l2 2 4-4"/>',facets:'<polygon points="12,3 21,9 18,20 6,20 3,9"/>',tests:'<ellipse cx="12" cy="12" rx="9" ry="5"/><circle cx="12" cy="12" r="2"/>'};
{const qt=QS.get('tab');if(qt&&TABS.some(t=>t[0]===qt)){TAB=qt;LS.set('rc-tab',TAB)}}
const ICONS=['💼','💻','🏠','💈','🎨','📈','🍽️','✈️','🧠','💪','📚','🎬','🛠️','💎','🌿','🚀','📸','🎧'];
const COLORS=['#FFB21A','#FF7A9A','#7CE0B0','#9FB7FF','#E8A2FF','#FF9F6A','#7FD8FF','#F1EEE6'];
const PRIVK={city:'Город',about:'О себе',tg:'Telegram',ig:'Instagram',avatar:'Фото',biz:'Бизнес',cases:'Кейсы',headline:'Чем занимаешься',offer:'Что даю',look:'Кого ищу',ds:'Дата рождения'};
function migrate(){const ch=U.ch=U.ch||{};if(!ch.act){ch.act=ch.active?[{...ch.active,id:String(ch.active.len)}]:[]}delete ch.active;ch.hist=ch.hist||[];ch.act.forEach(a=>{if(!a.id)a.id=String(a.len)});U.links=U.links||{};U.profile.priv=U.profile.priv||{};U.seen=U.seen||{}}
function head(P){const p=U.profile,sk=skillsOf(U,P),cp=completeness(U);
 return `<section class="ph fade"><div class="av"><div style="${p.avatar?`background-image:url('${esc(p.avatar)}')`:''}">${p.avatar?'':ini(p.name)}</div><label title="Загрузить фото">+<input type="file" accept="image/*" id="avf" hidden></label></div>
 <div><div class="row" style="gap:8px"><h1 style="font-size:clamp(26px,4vw,40px)">${esc(p.name)}</h1>${stBadge(P.st)}${p.anon?'<span class="chip">анонимно</span>':''}</div>
  <div class="mu" style="font-weight:700;margin-top:4px">${esc(P.a.sym)} ${esc(P.a.name)}${P.a.master?' · '+esc(P.a.masterName):''} · <span style="color:var(--fg)">${esc(P.psy)}</span>${p.city?' · '+esc(p.city):''}</div>
  <div class="chips" style="margin-top:10px">${sk.slice(0,7).map(s=>`<span class="skl">${esc(s[0])}${s[1]?` <i>${'●'.repeat(s[1])}</i>`:''}</span>`).join('')}</div></div>
 ${ring(cp,104,'профиль')}</section>`}
function vCab(){const P=person(U);if(!P)return vNeedDs();migrate();
 if(U.profile.arch!==P.a.name){U.profile.arch=P.a.name;save()}
 if(!TABS.some(t=>t[0]===TAB))TAB='profile';
 $('#tabsW').innerHTML=`<div class="w"><nav class="tabs ctabs" aria-label="Кабинет">${TABS.map(t=>`<button data-tab="${t[0]}" class="${TAB===t[0]?'on':''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TABI[t[0]]||''}</svg><span>${t[1]}</span>${t[0]==='links'?'<span class="core">ядро</span>':''}${t[0]==='biz'&&!(U.profile.biz||[]).length?'<span class="core">+</span>':''}</button>${t[0]==='profile'?`<button data-buys><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l1 12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/></svg><span>Мои покупки</span></button>`:''}`).join('')}</nav></div>`;
 {const on=$('#tabsW .on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest',inline:'center'})}
 {const b=$('#tabsW').querySelector('[data-buys]'),put=n=>{if(n&&n.todo&&!b.querySelector('.badge'))b.insertAdjacentHTML('beforeend',`<i class="badge" style="font-style:normal">${n.todo}</i>`)};b.onclick=()=>{location.href='pokupki'};if(BUYN)put(BUYN);else if(window.RAShell&&RAShell.buys)RAShell.buys().then(n=>{BUYN=n;put(n)})}
 $('#tabsW').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{TAB=b.dataset.tab;LS.set('rc-tab',TAB);TQ=null;render();scrollTo({top:0})});
 app.innerHTML=(TAB==='profile'?'':head(P))+`<div id="tc" style="margin-top:${TAB==='profile'?0:22}px"></div>`;
 if($('#avf'))$('#avf').onchange=e=>avatar(e.target.files[0]);
 ({profile:tShow,biz:tBiz,edit:tProfile,links:tLinks,rooms:tRooms,ch:tCh,facets:tFacets,tests:tTests})[TAB](P,$('#tc'));if(TAB==='profile')addTree(P)}
/* профиль-витрина: как в соцсетях, личный и публичный режимы */
let PVMODE='me';
function tShow(P,el){const p=U.profile,cp=completeness(U),miss=CPF.filter(([,f])=>!f(p)).map(x=>x[0]);
 const data=PVMODE==='others'?{login:U.login,profile:visibleProfile(p),tests:U.tests,endorse:{},ch:chArr(U).map(a=>({len:a.len,ok:Object.values(a.marks||{}).filter(x=>x===1).length}))}:{login:U.login,profile:p,tests:U.tests,endorse:{},ch:chArr(U).map(a=>({len:a.len,ok:Object.values(a.marks||{}).filter(x=>x===1).length}))};
 el.innerHTML=`<div class="fade"><div class="pvbar"><div class="seg2 ${PVMODE==='others'?'r':''}"><i></i><button data-pm="me" class="${PVMODE==='me'?'on':''}">Мой профиль</button><button data-pm="others" class="${PVMODE==='others'?'on':''}">Как видят другие</button></div><span class="sp"></span>
  <button class="btn sm pri" id="sAddBiz">+ Бизнес</button><button class="btn sm" id="sAddCase">+ Кейс</button><button class="btn sm" id="sEdit">Редактировать</button><button class="btn sm" id="sQR">QR-визитка</button></div>
  <div id="pvBox">${pview(data,{self:true,actions:false,own:true})}</div>
  ${cp<1?`<div class="pvfill" style="margin-top:12px"><div>${ring(cp,64,'')}</div><div style="flex:1"><b>Профиль заполнен на ${pct(cp)}%</b><span class="mu">${miss.length?'Добавь: '+miss.slice(0,4).map(esc).join(', ')+'. Полный профиль открывает больше людей в Связях.':''}</span></div><button class="btn sm" id="sFill">Заполнить</button></div>`:''}
  ${PVMODE==='others'?`<div class="pvnote">Так тебя видят в поиске и при знакомстве. Скрытые поля — в «О себе».${p.anon?' Включён анонимный режим.':''}</div>`:''}
<div id="log"></div></div>`;
 el.querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>{PVMODE=b.dataset.pm;render()});
 $('#sAddBiz').onclick=()=>editBiz();$('#sAddCase').onclick=editCase;$('#sQR').onclick=cardModal;
 const goEdit=()=>{TAB='edit';LS.set('rc-tab',TAB);render();scrollTo({top:0})};$('#sEdit').onclick=goEdit;if($('#sFill'))$('#sFill').onclick=goEdit;
 bindPview($('#pvBox'),data,null);
 const av=$('#pvBox .pvav');if(av&&PVMODE==='me'){av.insertAdjacentHTML('beforeend','<label class="pvup" title="Сменить фото">+<input type="file" accept="image/*" id="avf" hidden></label>');$('#avf').onchange=e=>avatar(e.target.files[0])}
 if(location.hash==='#log')setTimeout(()=>{const t=document.querySelector('#rtLog');if(t){t.closest('details').open=true;t.scrollIntoView({behavior:'smooth'})}},600)}
/* бизнес и кейсы — отдельный раздел, на виду */
function tBiz(P,el){const p=U.profile,pv=p.priv||{},o=P.o;
 el.innerHTML=`<div class="fade"><div class="bizhero"><div style="flex:1 1 280px"><div class="k">Бизнес и услуги</div><h2 style="font-size:clamp(26px,3.6vw,38px);margin:6px 0">${(p.biz||[]).length?'Твоя витрина: '+p.biz.length+' '+((p.biz.length===1)?'бизнес':'бизнеса'):'Покажи, чем ты занимаешься'}</h2><p class="mu" style="margin:0">Бизнесы и услуги видны в твоём профиле и в поиске «Связей». Люди могут заказать услугу или оставить заявку прямо из профиля.${pv.biz?' Сейчас раздел скрыт от других.':''}</p></div>
  <div class="row"><button class="btn pri" id="addBiz">+ Добавить бизнес</button><button class="btn" id="addCase">+ Кейс</button></div></div>
  <div class="bizgrid">${(p.biz||[]).map((b,i)=>bizBlock(b,i,'edit')).join('')||`<button class="bizempty" id="addBiz2"><span>＋</span><b>Первый бизнес</b><small>Название, сфера, цвет, иконка, сильные стороны и услуги с ценами</small></button>`}</div>
  <div class="row" style="margin:26px 0 10px"><div class="k">Кейсы и проекты</div><span class="sp"></span><button class="btn sm" id="addCase2">+ Кейс</button></div>
  <div class="g2">${(p.cases||[]).map((c,i)=>`<div class="case"><button class="mxs" data-del="cases:${i}" aria-label="Удалить" style="float:right">×</button><b>${esc(c.title)}</b>${c.desc?`<p class="mu" style="margin:6px 0 0">${esc(c.desc)}</p>`:''}${c.link?`<a class="lnk" href="${esc(url(c.link))}" target="_blank" rel="noopener nofollow">${esc(c.link.replace(/^https?:\/\//,''))} ↗</a>`:''}</div>`).join('')||'<p class="mu" style="margin:0">Покажи, что уже сделал: проект, результат, ссылка.</p>'}</div>
  <div class="ins" style="margin-top:18px"><b>Инсайт:</b> людям с действием ${o.R} проще продавать так: ${esc(R.SELL20[o.R]||'')}.</div></div>`;
 [$('#addBiz'),$('#addBiz2')].forEach(b=>b&&(b.onclick=()=>editBiz()));[$('#addCase'),$('#addCase2')].forEach(b=>b&&(b.onclick=editCase));
 el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const [k,i]=b.dataset.del.split(':');if(!confirm('Удалить?'))return;p[k].splice(+i,1);save();render()});
 el.querySelectorAll('[data-ebiz]').forEach(b=>b.onclick=()=>editBiz(+b.dataset.ebiz))}
function addTree(P){const tc=$('#tc');if(!tc||!window.RATree)return;const box=document.createElement('section');box.className='card fade';box.style.cssText='margin-bottom:16px;padding:18px';
 box.innerHTML=`<div class="row" style="align-items:baseline;gap:10px;flex-wrap:wrap"><h2 style="font-size:24px;margin:0">Дерево взаимосвязей</h2><span class="mu" style="font-size:14px">растёт с каждым тестом и разбором</span><a class="btn sm" href="lichnost" style="margin-left:auto">Карта личности</a></div><div id="rtBox" style="margin-top:12px"></div><details style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">История разборов и тестов</summary><div id="rtLog" class="mu" style="margin-top:8px">Загружаю…</div></details>`;
 tc.append(box);
 const tests=Object.entries(U.tests||{}).map(([id,r])=>{const t=(D.TESTS||[]).find(x=>x.id===id)||{};return{name:t.name||t.n||id,skills:(r&&r.skills)||[],arch:r&&r.arch}});
 const draw=log=>{RATree.mount($('#rtBox'),RATree.build({name:(U.profile.name||'').split(' ')[0],ds:U.profile.ds,tests,log}));
  $('#rtLog').innerHTML=log.length?log.slice(0,30).map(x=>`<a href="${x.k==='reading'?'reading?d='+encodeURIComponent(x.ds||''):x.k==='matrix'?'matrix':x.k==='compat'?'compat':'tests'}" style="display:flex;gap:10px;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--ln);text-decoration:none;color:inherit"><span><b style="color:var(--fg)">${esc(x.t)}</b>${x.sum?`<br><small>${esc(x.sum)}</small>`:''}</span><small>${new Date(x.at).toLocaleDateString('ru')}</small></a>`).join(''):'Пока пусто. Начни с <a href="reading">разбора-фильма</a> или <a href="rentgen?go=1">Рентгена</a> — всё сохранится сюда.'};
 draw(window.RALOG?RALOG.local():[]);if(window.RALOG)RALOG.list().then(draw).catch(()=>{})}

function avatar(file){if(!file)return;const img=new Image(),rd=new FileReader();rd.onload=()=>{img.onload=()=>{const c=document.createElement('canvas'),s=256;c.width=c.height=s;const g=c.getContext('2d'),m=Math.min(img.width,img.height);g.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,s,s);U.profile.avatar=c.toDataURL('image/jpeg',.82);save();render()};img.src=rd.result};rd.readAsDataURL(file)}

function vNeedDs(){$('#tabsW').innerHTML='';const p=U.profile=U.profile||{};
 app.innerHTML=`<section class="card fade" style="max-width:560px;margin:0 auto"><div class="k">Последний шаг</div><h2 style="font-size:34px;margin:8px 0">Добавь дату рождения</h2><p class="mu">По ней РаДар соберёт твой архетип, грани и совпадения с людьми.</p>
 <label class="f" for="nn">Имя</label><input id="nn" value="${esc(p.name||U.login||'')}"><label class="f" for="nd">Дата рождения</label><input id="nd" class="num" inputmode="numeric" placeholder="ДД.ММ.ГГГГ">
 <label class="f">Персонаж</label><div class="seg"><button type="button" data-g="m" class="on">Мужской</button><button type="button" data-g="f">Женский</button></div><p class="err" id="ne"></p><button class="btn pri" id="nok" style="width:100%">Открыть кабинет →</button></section>`;
 mask($('#nd'));let g='m';app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{g=b.dataset.g;app.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',x===b))});
 $('#nok').onclick=()=>{const d=$('#nd').value.trim(),o=R.rd(d);if(!o){$('#ne').textContent='Дата в формате ДД.ММ.ГГГГ';return}const a=D.archOf(o,g);
  Object.assign(p,{name:$('#nn').value.trim()||U.login,ds:d,g,about:p.about||`${a.name}${a.master?' · '+a.masterName:''}. ${R.DP[o.L][0]}`,headline:p.headline||(R.ROLE20[o.R]||[''])[0],public:p.public!==false});
  U.ch=U.ch||{act:[],hist:[]};U.tests=U.tests||{};S.save(U).then(()=>{render();confetti()}).catch(e=>$('#ne').textContent=e.message)}}

/* ---------- витрина бизнеса ---------- */
function bizBlock(b,i,mode){const col=b.color||AC,ic=b.icon||'💼';
 return `<div class="bz" style="--bc:${esc(col)}"><div class="bzc"><span class="bzi">${esc(ic)}</span><div><div class="ct">${esc(b.cat||'')}</div><h3>${esc(b.name)}</h3></div>${mode==='edit'?`<span class="sp"></span><button class="btn sm" data-ebiz="${i}">Изменить</button><button class="mxs" data-del="biz:${i}" aria-label="Удалить">×</button>`:''}</div>
 ${b.desc?`<p class="mu" style="margin:10px 0 0">${esc(b.desc)}</p>`:''}
 ${(b.strengths||[]).length?`<div class="chips" style="margin-top:10px">${b.strengths.map(s=>`<span class="chip" style="border-color:${esc(col)}">✦ ${esc(s)}</span>`).join('')}</div>`:''}
 ${(b.services||[]).length?`<div class="svc">${b.services.map((s,j)=>`<div class="sv"><div><b>${esc(s.name)}</b>${s.desc?`<small>${esc(s.desc)}</small>`:''}</div>${s.price?`<span class="pr">${esc(s.price)}</span>`:''}${mode==='view'?`<button class="btn sm pri" data-order="${i}:${j}">Заказать</button>`:''}</div>`).join('')}</div>`:''}
 <div class="row" style="margin-top:10px">${b.link?`<a href="${esc(url(b.link))}" target="_blank" rel="noopener nofollow" class="lnk">${esc(b.link.replace(/^https?:\/\//,''))} ↗</a>`:''}${mode==='edit'?`<a class="btn sm" href="market#${(MKT[(U||{}).login]||{})[b.name]?'my':'new-'+i}">${(MKT[(U||{}).login]||{})[b.name]?'На маркетплейсе':'Разместить на маркетплейсе'}</a>`:''}<span class="sp"></span>${mode==='view'&&!(b.services||[]).length?`<button class="btn sm pri" data-order="${i}:-1">Оставить заявку</button>`:''}</div></div>`}
function editBiz(i){const isNew=i==null,b=isNew?{name:'',cat:D.BIZCAT[0],desc:'',link:'',color:AC,icon:'💼',strengths:[],services:[]}:JSON.parse(JSON.stringify(U.profile.biz[i]));b.services=b.services||[];b.strengths=b.strengths||[];
 const m=modal(`<h2 style="font-size:28px">${isNew?'Новый бизнес':'Бизнес'}</h2><div id="bzPrev" style="margin:14px 0"></div>
 <label class="f">Название</label><input id="bn" value="${esc(b.name)}" placeholder="Например: MW company">
 <div class="g2"><div><label class="f">Сфера</label><select id="bc">${D.BIZCAT.map(c=>`<option ${c===b.cat?'selected':''}>${c}</option>`).join('')}</select></div><div><label class="f">Ссылка</label><input id="bl" value="${esc(b.link)}" placeholder="сайт, Instagram, Telegram"></div></div>
 <label class="f">Иконка</label><div class="chips" id="bi">${ICONS.map(x=>`<button class="chip ${x===b.icon?'on':''}" data-i="${x}" style="font-size:18px">${x}</button>`).join('')}</div>
 <label class="f">Цвет</label><div class="chips" id="bco">${COLORS.map(x=>`<button class="sw ${x===b.color?'on':''}" data-c="${x}" style="background:${x}" aria-label="Цвет"></button>`).join('')}</div>
 <label class="f">Описание</label><textarea id="bd" placeholder="Что делаешь, для кого, чем полезен">${esc(b.desc)}</textarea>
 <label class="f">Сильные стороны · через запятую</label><input id="bs" value="${esc(b.strengths.join(', '))}" placeholder="быстро, под ключ, гарантия">
 <label class="f">Услуги</label><div id="bsv"></div><button class="btn sm" id="bsa" style="margin-top:8px">+ Услуга</button>
 <p class="err" id="be"></p><div class="row" style="margin-top:6px"><button class="btn" data-x>Отмена</button><span class="sp"></span><button class="btn pri" id="bok">Сохранить</button></div>`,'wide');
 const q=s=>m.querySelector(s);
 const read=()=>{b.name=q('#bn').value.trim();b.cat=q('#bc').value;b.link=q('#bl').value.trim();b.desc=q('#bd').value.trim();b.strengths=q('#bs').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,6);
  b.services=[...m.querySelectorAll('.svr')].map(r=>({name:r.querySelector('.sn').value.trim(),price:r.querySelector('.sp2').value.trim(),desc:r.querySelector('.sd2').value.trim()})).filter(x=>x.name)};
 const svc=()=>{q('#bsv').innerHTML=b.services.map((s,j)=>`<div class="svr"><input class="sn" placeholder="Услуга" value="${esc(s.name)}"><input class="sp2" placeholder="Цена" value="${esc(s.price)}"><input class="sd2" placeholder="Коротко" value="${esc(s.desc)}"><button class="mxs" data-rs="${j}" aria-label="Удалить">×</button></div>`).join('');
  m.querySelectorAll('[data-rs]').forEach(x=>x.onclick=()=>{read();b.services.splice(+x.dataset.rs,1);svc();prev()});m.querySelectorAll('.svr input').forEach(x=>x.oninput=()=>{read();prev()})};
 const prev=()=>{q('#bzPrev').innerHTML=bizBlock({...b,name:b.name||'Название'},0,'preview')};
 svc();prev();['#bn','#bc','#bl','#bd','#bs'].forEach(s=>q(s).oninput=q(s).onchange=()=>{read();prev()});
 m.querySelectorAll('[data-i]').forEach(x=>x.onclick=()=>{b.icon=x.dataset.i;m.querySelectorAll('[data-i]').forEach(y=>y.classList.toggle('on',y===x));prev()});
 m.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{b.color=x.dataset.c;m.querySelectorAll('[data-c]').forEach(y=>y.classList.toggle('on',y===x));prev()});
 q('#bsa').onclick=()=>{read();b.services.push({name:'',price:'',desc:''});svc();prev();m.querySelector('.svr:last-child .sn').focus()};
 q('#bok').onclick=()=>{read();if(!b.name){q('#be').textContent='Нужно название';return}U.profile.biz=U.profile.biz||[];if(isNew)U.profile.biz.push(b);else U.profile.biz[i]=b;save();m.close();render();toast('Бизнес сохранён')}}
function editCase(){const m=modal(`<h2 style="font-size:28px">Кейс</h2><label class="f">Что сделал</label><input id="cn" placeholder="Сайт для ресторана ORTA"><label class="f">Результат</label><textarea id="cd" placeholder="Задача, результат, цифры"></textarea><label class="f">Ссылка</label><input id="cl"><p class="err" id="ce"></p><div class="row"><button class="btn" data-x>Отмена</button><span class="sp"></span><button class="btn pri" id="cok">Сохранить</button></div>`);
 m.querySelector('#cok').onclick=()=>{const t=m.querySelector('#cn').value.trim();if(!t){m.querySelector('#ce').textContent='Нужно название';return}(U.profile.cases=U.profile.cases||[]).push({title:t,desc:m.querySelector('#cd').value.trim(),link:m.querySelector('#cl').value.trim()});save();m.close();render();toast('Кейс добавлен')}}

/* ---------- публичный профиль: как видят другие ---------- */
function visibleProfile(p){const o={...p};const h=p.priv||{};Object.keys(PRIVK).forEach(k=>{if(h[k])delete o[k]});if(p.anon){o.name=(p.name||'?')[0]+'.';['tg','ig','avatar','about','city'].forEach(k=>delete o[k])}if(!o.ds&&p.ds)o.code=numOf(p);delete o.priv;return o}
function pview(u,opt={}){const p=u.profile,o=numOf(p),a=o?D.archOf(o,p.g):null,self=opt.self,cov=(p.biz&&p.biz[0]&&p.biz[0].color)||AC;
 const VP=opt.viewer;let mt='';
 if(VP&&o&&!self){const x=M.pair(VP.o,o,U&&U.profile,p);
  mt=`<div class="mtc"><div class="row" style="align-items:center;gap:16px">${ring(x.pct/100,96,'совпадение')}<div style="flex:1"><div class="k">Ваш союз</div><h3 style="font-size:24px;margin:4px 0">${esc(x.code)} · <span style="color:${x.type[1]}">${x.type[0]}</span></h3><p class="mu" style="margin:0">${esc(x.tone)}</p></div></div>
  <div class="ut">${Object.entries(M.TYPES).map(([k,t])=>`<div><span>${t[0]}</span><div class="bar"><i style="width:${x.s[k]}%;background:${t[1]}"></i></div><em>${x.s[k]}</em></div>`).join('')}</div>
  <div class="g2" style="margin-top:10px"><div class="ins" style="margin:0"><b>На чём строить:</b> ${esc(x.rt[0]||x.rel[1])}</div><div class="ins" style="margin:0"><b>Как вы спорите:</b> ты ${esc(x.argue[0]||'')}; он(а) ${esc(x.argue[1]||'')}</div></div></div>`}
 const sk=[...(a?a.base.light.t:[]),...Object.values(u.tests||{}).flatMap(t=>t.skills||[])];
 const en=u.endorse||{};
 const nb=(p.biz||[]).length,nc=(p.cases||[]).length,ns=new Set(sk).size,nt=Object.keys(u.tests||{}).length;
 return `<div class="pv pv2"><div class="pvc" style="--bc:${esc(cov)}"><i class="pvo"></i><i class="pvo b"></i>${o?`<div class="pvcode">${o.v.join(' · ')}</div>`:''}</div>
 <div class="pvb"><div class="pvtop"><div class="pvav" style="${p.avatar?`background-image:url('${esc(p.avatar)}')`:''}">${p.avatar?'':ini(p.name)}</div>
  <div class="pvst"><div><b>${nb}</b><span>бизнес</span></div><div><b>${nc}</b><span>кейсы</span></div><div><b>${ns}</b><span>навыки</span></div><div><b>${nt}</b><span>тесты</span></div></div></div>
 <div class="row" style="margin-top:12px"><h2 style="font-size:clamp(26px,4vw,38px)">${esc(p.name)}</h2>${a?`<span class="pvbadge" title="${esc(a.name)}">${esc(a.sym)}</span>`:''}${u._demo?'<span class="demo">пример</span>':''}${p.anon?'<span class="chip">анонимно</span>':''}</div>
 <div class="mu" style="font-weight:700;margin-top:4px">${a?esc(a.name)+(a.master?' · '+esc(a.masterName):''):''}${p.city?' · '+esc(p.city):''}</div>
 ${nb?`<div class="pvhl">${p.biz.map((b,i)=>`<a href="#pvbiz${i}" class="hl" style="--bc:${esc(b.color||AC)}"><span>${esc(b.icon||'💼')}</span><small>${esc((b.name||'').slice(0,12))}</small></a>`).join('')}</div>`:''}
 ${p.headline?`<p style="font-weight:800;font-size:20px;margin:12px 0 4px">${esc(p.headline)}</p>`:''}${p.about?`<p class="mu" style="margin:4px 0 0;white-space:pre-line">${esc(p.about)}</p>`:''}
 ${o?`<div class="n4" style="margin:14px 0">${['сознание','действие','реализация','суть'].map((n,i)=>`<div><b>${o.v[i]}</b><span>${n}</span></div>`).join('')}</div>`:''}
 ${mt}
 ${opt.actions!==false&&!self?`<div class="row" style="margin:14px 0"><button class="btn pri" data-act="write">Написать</button><button class="btn" data-act="savelink">${U&&U.links&&U.links[u.login]?'✓ В связях':'+ В связи'}</button><button class="btn" data-act="invite">Позвать в челлендж</button>${p.tg?`<a class="btn" href="https://t.me/${esc(p.tg.replace(/^@/,''))}" target="_blank" rel="noopener">Telegram</a>`:''}${p.ig?`<a class="btn" href="https://instagram.com/${esc(p.ig.replace(/^@/,''))}" target="_blank" rel="noopener">Instagram</a>`:''}</div>`:''}
 ${(p.biz||[]).length?`<div class="k" style="margin-top:22px">Бизнес и услуги</div><div class="bizgrid" style="margin-top:8px">${p.biz.map((b,i)=>`<div id="pvbiz${i}">${bizBlock(b,i,self?'preview':'view')}</div>`).join('')}</div>`:''}
 ${(p.cases||[]).length?`<div class="k" style="margin-top:18px">Кейсы</div><div class="g2" style="margin-top:8px">${p.cases.map(c=>`<div class="case"><b>${esc(c.title)}</b>${c.desc?`<p class="mu" style="margin:6px 0 0">${esc(c.desc)}</p>`:''}${c.link?`<a class="lnk" href="${esc(url(c.link))}" target="_blank" rel="noopener nofollow">${esc(c.link.replace(/^https?:\/\//,''))} ↗</a>`:''}</div>`).join('')}</div>`:''}
 ${sk.length?`<div class="k" style="margin-top:18px">Навыки${self?'':' · подтверди +1'}</div><div class="chips" style="margin-top:8px">${[...new Set(sk)].map(s=>`<button class="skl ${self||u._demo?'':'en'}" data-en="${esc(s)}">${esc(s)}${en[s]?` <i>+${en[s]}</i>`:''}</button>`).join('')}</div>`:''}
 ${(p.look||[]).length||p.offer?`<div class="g2" style="margin-top:18px">${(p.look||[]).length?`<div><div class="k">Ищет</div><div class="chips" style="margin-top:8px">${p.look.map(l=>`<span class="chip">${esc(l)}</span>`).join('')}</div></div>`:''}${p.offer?`<div><div class="k">Может дать</div><p style="margin:8px 0 0;font-weight:700">${esc(p.offer)}</p></div>`:''}</div>`:''}
 ${(u.ch||[]).length?`<div class="k" style="margin-top:18px">Сейчас в челленджах</div><div class="chips" style="margin-top:8px">${u.ch.map(c=>`<span class="chip ac">${c.len} дн. · ${c.ok} ✓</span>`).join('')}</div>`:''}
 </div></div>`}
function bindPview(root,u,m){
 root.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>{const [i,j]=b.dataset.order.split(':').map(Number);orderForm(u,u.profile.biz[i],j>=0?u.profile.biz[i].services[j]:null)});
 const q=s=>root.querySelector(s);
 if(q('[data-act=write]'))q('[data-act=write]').onclick=()=>{if(m)m.close();openChat(u.login,u.profile.name,u)};
 if(q('[data-act=savelink]'))q('[data-act=savelink]').onclick=e=>{if(!needLogin())return;if(U.links[u.login])delete U.links[u.login];else U.links[u.login]={st:'saved',at:Date.now(),name:u.profile.name,demo:!!u._demo};save();e.target.textContent=U.links[u.login]?'✓ В связях':'+ В связи';toast(U.links[u.login]?'Добавлен в твои связи':'Убран из связей')};
 if(q('[data-act=invite]'))q('[data-act=invite]').onclick=()=>inviteForm(u);
 root.querySelectorAll('.skl.en').forEach(b=>b.onclick=async()=>{if(!needLogin())return;try{const r=await S.api.endorse(u.login,b.dataset.en);u.endorse=r.endorse;b.innerHTML=esc(b.dataset.en)+(r.endorse[b.dataset.en]?` <i>+${r.endorse[b.dataset.en]}</i>`:'');toast(r.on?'Навык подтверждён':'Подтверждение снято')}catch(e){toast(e.message)}})}
function needLogin(){if(U)return true;toast('Сначала создай аккаунт — это 1 минута');setTimeout(()=>{location.href='cabinet'},900);return false}
function openPerson(u,P){const m=modal(pview(u,{viewer:P}),'wide pvm');bindPview(m,u,m)}
function orderForm(u,b,s){const mk=(MKT[u.login]||{})[b.name];if(mk){location.href='market#b'+mk;return}if(!needLogin())return;if(u._demo){toast('Это пример профиля — заявки уходят настоящим людям');return}
 const m=modal(`<div class="k">Заявка · ${esc(b.name)}</div><h2 style="font-size:28px;margin:6px 0">${esc(s?s.name:'Своя задача')}${s&&s.price?` · <span class="ac">${esc(s.price)}</span>`:''}</h2>
 <label class="f">Что нужно</label><textarea id="on" placeholder="Опиши задачу"></textarea><div class="g2"><div><label class="f">Срок</label><input id="ot" placeholder="к 15 января"></div><div><label class="f">Бюджет</label><input id="ob" placeholder="${esc(s&&s.price||'')}"></div></div>
 <p class="err" id="oe"></p><div class="row"><button class="btn" data-x>Отмена</button><span class="sp"></span><button class="btn pri" id="ook">Отправить заявку</button></div>`);
 m.querySelector('#ook').onclick=async()=>{const t=m.querySelector('#on').value.trim();if(!t){m.querySelector('#oe').textContent='Опиши, что нужно';return}
  const meta={biz:b.name,service:s?s.name:'',price:s?s.price:'',when:m.querySelector('#ot').value.trim(),budget:m.querySelector('#ob').value.trim()};
  try{await S.api.send(u.login,t,'order',meta,u.profile.name);U.links[u.login]=U.links[u.login]||{st:'wrote',at:Date.now(),name:u.profile.name};if(U.links[u.login].st==='saved')U.links[u.login].st='wrote';save();m.close();toast('Заявка отправлена — ответ придёт в диалоги');openChat(u.login,u.profile.name,u)}catch(e){m.querySelector('#oe').textContent=e.message}}}
function inviteForm(u){if(!needLogin())return;if(u._demo){toast('Это пример профиля');return}
 const m=modal(`<h2 style="font-size:28px">Челлендж вдвоём</h2><p class="mu">${esc(u.profile.name)} получит приглашение. Вы пройдёте одни и те же дни и будете видеть прогресс друг друга.</p><div style="display:grid;gap:8px;margin-top:12px">${['3','7','21'].map(id=>`<button class="qbtn" data-inv="${id}"><b>${chDefs()[id].len} дней · ${chDefs()[id].name}</b><small>${chDefs()[id].sub}</small></button>`).join('')}</div>`);
 m.querySelectorAll('[data-inv]').forEach(b=>b.onclick=async()=>{const d=chDefs()[b.dataset.inv];try{await S.api.send(u.login,`Зову тебя в челлендж «${d.name}» на ${d.len} дней — пройдём вместе?`,'invite',{id:b.dataset.inv,name:d.name,len:d.len},u.profile.name);m.close();toast('Приглашение отправлено')}catch(e){toast(e.message)}})}
function qrSvg(text,size){try{const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:Math.max(2,Math.floor(size/ (q.getModuleCount()+8))),margin:4,scalable:true})}catch(e){return''}}
function cardModal(){const link=location.origin+location.pathname.replace(/[^/]*$/,'')+'cabinet?u='+encodeURIComponent(U.login);const P=person(U);
 const m=modal(`<div class="vcard"><div class="row"><div class="pvav" style="width:72px;height:72px;margin:0;${U.profile.avatar&&!U.profile.anon?`background-image:url('${esc(U.profile.avatar)}')`:''}">${U.profile.avatar&&!U.profile.anon?'':ini(U.profile.name)}</div><div><h2 style="font-size:28px">${esc(visibleProfile(U.profile).name)}</h2><div class="mu" style="font-weight:700">${esc(P.a.sym+' '+P.a.name)}</div></div></div>
 ${U.profile.headline&&!U.profile.priv.headline?`<p style="font-weight:800;margin:12px 0 0">${esc(U.profile.headline)}</p>`:''}
 <div class="qr">${qrSvg(link,240)}</div><div class="mu" style="font-size:13px;text-align:center;word-break:break-all">${esc(link)}</div></div>
 <div class="row" style="margin-top:14px;justify-content:center"><button class="btn pri" id="vcCopy">Скопировать ссылку</button>${navigator.share?'<button class="btn" id="vcShare">Поделиться</button>':''}</div>`);
 m.querySelector('#vcCopy').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(link).then(()=>toast('Ссылка скопирована'))};
 const sh=m.querySelector('#vcShare');if(sh)sh.onclick=()=>navigator.share({title:'Мой профиль РаДар',url:link}).catch(()=>{})}
function asOthers(){const v={login:U.login,profile:visibleProfile(U.profile),tests:U.tests,endorse:{},ch:chArr(U).map(a=>({len:a.len,ok:Object.values(a.marks||{}).filter(x=>x===1).length}))};
 const m=modal(`<div class="k" style="text-align:center;margin-bottom:10px">👁 Так тебя видят другие</div>`+pview(v,{self:true,actions:false}),'wide pvm')}

/* ---------- вкладка Профиль ---------- */
function tProfile(P,el){const p=U.profile,o=P.o,pv=p.priv;const cp=completeness(U);const miss=CPF.filter(([,f])=>!f(p)).map(x=>x[0]);
 const lk=k=>`<button class="lk ${pv[k]?'on':''}" data-lock="${k}" title="${pv[k]?'Видно только тебе':'Видно всем'}">${pv[k]?'🔒 только я':'👁 все'}</button>`;
 el.innerHTML=`<div class="fade">
 <div class="card prow"><div><div class="k">Твоя витрина</div><h3 style="font-size:24px;margin-top:4px">Профиль заполнен на ${pct(cp)}%</h3><div class="bar" style="margin:10px 0"><i style="width:${pct(cp)}%"></i></div>
  <p class="mu" style="margin:0">${miss.length?'Добавь: '+miss.slice(0,4).map(esc).join(', ')+(miss.length>4?'…':'')+'. Чем полнее профиль — тем больше людей откроется в Связях.':'Всё заполнено — тебе открыты все совпадения и Резонанс дня.'}</p></div>
  <div class="row" style="align-content:flex-start"><button class="btn pri" id="asO">👁 Смотреть как другие</button><button class="btn" id="vc">Визитка и QR</button></div></div>
 <div class="card row" style="margin-top:14px;justify-content:space-between"><div><b>Анонимный режим</b><div class="mu" style="font-size:14px">В поиске видны только архетип, числа и первая буква имени. Ищи людей, не раскрываясь.</div></div><label class="tg"><input type="checkbox" id="anon" ${p.anon?'checked':''}><i></i></label></div>
 <div class="g2" style="align-items:start;margin-top:14px">
 <div class="card"><div class="k">О себе</div>
  <label class="f" for="pn">Имя</label><input id="pn" value="${esc(p.name)}">
  <label class="f" for="ph">Чем занимаешься — одной строкой ${lk('headline')}</label><input id="ph" value="${esc(p.headline)}" placeholder="Например: делаю сайты и AI-ботов">
  <label class="f" for="pc">Город ${lk('city')}</label><input id="pc" value="${esc(p.city)}" placeholder="Батуми">
  <label class="f" for="pa">Рассказ о себе ${lk('about')}</label><textarea id="pa">${esc(p.about)}</textarea>
  <div class="g2"><div><label class="f" for="pt">Telegram ${lk('tg')}</label><input id="pt" value="${esc(p.tg)}" placeholder="@username"></div><div><label class="f" for="pi">Instagram ${lk('ig')}</label><input id="pi" value="${esc(p.ig)}" placeholder="@username"></div></div>
  <label class="f" for="po">Что могу дать людям ${lk('offer')}</label><input id="po" value="${esc(p.offer)}" placeholder="Например: сайты, нетворкинг, недвижимость в Батуми">
  <label class="f">Кого ищу ${lk('look')}</label><div class="chips">${D.LOOK.map(l=>`<button class="chip ${(p.look||[]).includes(l)?'on':''}" data-look="${l}">${l}</button>`).join('')}</div>
  <label class="f">Фото и дата рождения</label><div class="row">${lk('avatar')}<span class="mu" style="font-size:13px">фото</span>${lk('ds')}<span class="mu" style="font-size:13px">дата (числа для мэтчинга видны всегда)</span></div>
  <label class="row" style="margin-top:16px;font-weight:700;cursor:pointer"><input type="checkbox" id="pp" ${p.public!==false?'checked':''} style="width:22px;min-height:22px"> Показывать профиль в Связях</label>
 </div>
 <div style="display:grid;gap:14px;align-content:start">
  <div class="card"><div class="k">Видимость разделов</div><p class="mu" style="margin:6px 0 12px;font-size:14px">Что видят люди в твоём профиле и в поиске.</p><div class="row" style="gap:8px">${lk('biz')}<span class="mu" style="font-size:13px">бизнес</span>${lk('cases')}<span class="mu" style="font-size:13px">кейсы</span></div></div>
  <div class="card"><div class="k">Бизнес и кейсы</div><p class="mu" style="margin:6px 0 12px;font-size:14px">${(p.biz||[]).length} бизнес · ${(p.cases||[]).length} кейсов</p><button class="btn sm pri" id="goBiz">Открыть раздел «Бизнес» →</button></div>
 </div> </div></div>
 <div class="ins"><b>Инсайт профиля:</b> людям с действием ${o.R} проще продавать так: ${esc(R.SELL20[o.R]||'')}. Напиши это в строке «чем занимаешься».</div></div>`;
 const bind=(id,k)=>{const i=$('#'+id);i.oninput=()=>{p[k]=i.value;save()};i.onchange=()=>render()};
 [['pn','name'],['ph','headline'],['pc','city'],['pa','about'],['pt','tg'],['pi','ig'],['po','offer']].forEach(x=>bind(...x));
 $('#pp').onchange=e=>{p.public=e.target.checked;save();render()};$('#anon').onchange=e=>{p.anon=e.target.checked;save();render();toast(p.anon?'Анонимный режим включён':'Профиль снова открыт')};
 $('#asO').onclick=()=>{PVMODE='others';TAB='profile';LS.set('rc-tab',TAB);render();scrollTo({top:0})};$('#vc').onclick=cardModal;$('#goBiz').onclick=()=>{TAB='biz';LS.set('rc-tab',TAB);render();scrollTo({top:0})};
 el.querySelectorAll('[data-lock]').forEach(b=>b.onclick=e=>{e.preventDefault();const k=b.dataset.lock;pv[k]=!pv[k];if(!pv[k])delete pv[k];save();render()});
 el.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{const L=new Set(p.look||[]);L.has(b.dataset.look)?L.delete(b.dataset.look):L.add(b.dataset.look);p.look=[...L];save();render()});
 el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const [k,i]=b.dataset.del.split(':');if(!confirm('Удалить?'))return;p[k].splice(+i,1);save();render()});
 el.querySelectorAll('[data-ebiz]').forEach(b=>b.onclick=()=>editBiz(+b.dataset.ebiz))}

/* ================= СВЯЗИ ================= */
const DEMO=[
 ['Анна','05.06.1994','f','Тбилиси','Дизайн интерьеров',['Studio Forma','Дизайн','🎨','#E8A2FF',[['Дизайн-проект квартиры','от 15 $/м²'],['Консультация','40 $']]],['Клиентов','Партнёров'],'дизайн, визуализация'],
 ['Давид','17.11.1988','m','Батуми','Барбершопы и школа барберов',['Black Fade','Красота и барбершоп','💈','#FF9F6A',[['Стрижка','25 ₾'],['Обучение барберингу','600 ₾']]],['Инвестора','Команду'],'бизнес в сфере услуг'],
 ['Мария','29.02.1992','f','Алматы','Психолог, коуч',['Тишина внутри','Психология и коучинг','🧠','#9FB7FF',[['Сессия','50 $'],['Групповая программа','150 $']]],['Клиентов','Друзей'],'консультации, ретриты'],
 ['Тимур','08.08.1990','m','Дубай','Сайты и AI-боты',['Nova Dev','IT и сайты','💻','#7FD8FF',[['Лендинг','от 500 $'],['Telegram-бот','от 300 $']]],['Проект','Партнёров'],'разработка, автоматизация'],
 ['Лейла','21.03.1996','f','Батуми','Маркетинг и контент',['Leila Media','Маркетинг','🎬','#FF7A9A',[['Reels под ключ','200 $/мес'],['Запуск','по задаче']]],['Клиентов','Наставника'],'контент, SMM'],
 ['Артём','13.07.1985','m','Батуми','Недвижимость Аджарии',['Adjara Estate','Недвижимость','🏠','#7CE0B0',[['Подбор квартиры','2%'],['Сопровождение сделки','по договору']]],['Партнёров','Инвестора'],'недвижимость, сделки'],
 ['Нино','02.09.1993','f','Тбилиси','Фотограф, travel-съёмки',['Nino Lens','Творчество','📸','#FFB21A',[['Фотосессия','120 $']]],['Клиентов','Друзей'],'съёмки, визуал'],
 ['Руслан','11.11.1987','m','Астана','Инвестиции и фонды',['North Capital','Финансы','📈','#FFD36A',[['Разбор портфеля','100 $']]],['Проект','Партнёров'],'инвестиции, стратегия'],
 ['Алина','24.12.1998','f','Москва','Йога и дыхание',['Prana Room','Здоровье и спорт','🌿','#7CE0B0',[['Групповое занятие','15 $'],['Ретрит','по запросу']]],['Друзей','Клиентов'],'практики, ретриты'],
 ['Гиорги','30.04.1991','m','Батуми','Ресторан и вино',['Qvevri House','Еда и рестораны','🍽️','#FF9F6A',[['Банкет','по меню'],['Дегустация','35 ₾']]],['Партнёров','Команду'],'гастрономия, события'],
 ['Ева','16.05.1995','f','Ереван','Продюсер онлайн-школ',['Edu Pro','Обучение','📚','#9FB7FF',[['Упаковка курса','от 800 $']]],['Наставника','Проект'],'запуски, методология'],
 ['Карим','07.10.1989','m','Стамбул','Туры и логистика',['Kara Tours','Туризм','✈️','#7FD8FF',[['Тур по Грузии','от 450 $']]],['Партнёров','Клиентов'],'туры, трансферы'],
 ['Софья','19.01.1997','f','Батуми','Музыка и диджеинг',['Sofi Sound','Творчество','🎧','#E8A2FF',[['DJ-сет','300 $']]],['Друзей','Проект'],'музыка, ивенты'],
 ['Марк','28.06.1984','m','Тбилиси','Производство мебели',['Woodline','Производство','🛠️','#FFB21A',[['Мебель на заказ','по проекту']]],['Клиентов','Инвестора'],'мебель, интерьер']
].map(([name,ds,g,city,headline,[bn,cat,icon,color,svc],look,offer],i)=>({login:'demo'+i,_demo:1,profile:{name,ds,g,city,headline,about:'',look,offer,biz:[{name:bn,cat,icon,color,desc:'',strengths:[],services:svc.map(([n,p])=>({name:n,price:p,desc:''}))}]},tests:{},endorse:{},ch:[]}));
let LK={q:'',type:'',cat:'',look:'',min:0,sort:'m',view:'all'},RAD=null,FEED=[],PEOPLE=[];
const normU=d=>d.profile&&d.profile.priv?{login:d.login,profile:visibleProfile(d.profile),tests:d.tests||{},endorse:d.endorse||{},ch:Array.isArray(d.ch)?d.ch:chArr(d).map(a=>({len:a.len,ok:Object.values(a.marks||{}).filter(x=>x===1).length}))}:{...d,ch:Array.isArray(d.ch)?d.ch:[]};
function personalDay(o){const t=new Date();return R.red(R.sum(o.d)+R.sum(o.mo||String(t.getMonth()+1))+R.sum(t.getDate())+R.sum(t.getMonth()+1)+R.sum(t.getFullYear()))||9}
function tLinks(P,el){const cp=completeness(U),limit=cp<.4?6:cp<.7?20:1e9;
 const pdn=personalDay(P.o);
 el.innerHTML=`<div class="fade">
 <div class="row" style="align-items:flex-end"><div><div class="k">Связи · нетворкинг по коду</div><h2 style="font-size:clamp(32px,5vw,56px);margin-top:6px">Найди своих</h2></div><span class="sp"></span><div class="live"><i></i>живой поиск · <b id="lnN">0</b> в сети</div></div>
 <div class="lgrid"><div class="rcard"><canvas id="r3" aria-label="3D-радар связей: крути пальцем или мышью"></canvas>
   <div class="rleg">${Object.values(M.TYPES).map(t=>`<span><i style="background:${t[1]}"></i>${t[0]}</span>`).join('')}</div><div class="rhint">крути · масштабируй · нажми на человека</div></div>
  <div style="display:grid;gap:14px;align-content:start">
   <div class="card rd"><div class="row"><span class="fi">${IC('energy')}</span><div><div class="k">Резонанс дня</div><h3 style="font-size:22px;margin-top:2px">Личный день ${pdn} · ${esc(R.NM(pdn))}</h3></div></div>
    <p style="margin:10px 0 0">${esc((R.HACK17[pdn]||[''])[0])}</p><div class="mu" style="font-size:14px;margin-top:6px">Формула дня: «${esc(R.AFF19[pdn]||'')}»</div>
    <div id="rdP" class="${cp<.7?'lockd':''}" style="margin-top:12px"></div>${cp<.7?`<div class="mu" style="font-size:13px;margin-top:8px">🔒 Люди дня откроются при профиле от 70% (сейчас ${pct(cp)}%)</div>`:''}</div>
   <div class="card"><div class="k">Лента поиска</div><div id="feed" class="feed"></div></div>
  </div></div>
 <div class="card gate" style="margin-top:14px"><div class="row"><b>Профиль ${pct(cp)}%</b><span class="sp"></span><span class="mu" style="font-size:14px">${cp<.4?'Открыто 6 совпадений · до 40% — 20':cp<.7?'Открыто 20 совпадений · от 70% — все и Резонанс дня':'Открыты все совпадения'}</span></div>
  <div class="bar" style="margin-top:8px"><i style="width:${pct(cp)}%"></i></div>${cp<.7?`<button class="btn sm" style="margin-top:10px" data-go="profile">Дополнить профиль →</button>`:''}</div>
 <div class="seg" style="margin-top:18px"><button data-v="all" class="${LK.view==='all'?'on':''}">Поиск</button><button data-v="mine" class="${LK.view==='mine'?'on':''}">Мои связи · ${Object.keys(U.links).length}</button><button data-v="chats" class="${LK.view==='chats'?'on':''}">Диалоги</button></div>
 <div id="lnBody" style="margin-top:14px"></div></div>`;
 el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{TAB=b.dataset.go;LS.set('rc-tab',TAB);render()});
 el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{LK.view=b.dataset.v;el.querySelectorAll('[data-v]').forEach(x=>x.classList.toggle('on',x===b));body()});
 const cats=D.BIZCAT;RAD=new Radar3D($('#r3'),{me:ini(U.profile.name),onPick:u=>openPerson(u,P)});RAD.setCats(cats);CLEAN.push(()=>{RAD&&RAD.destroy();RAD=null});
 const feed=$('#feed');const pushF=(html)=>{FEED.unshift({html,at:Date.now()});FEED=FEED.slice(0,9);feed.innerHTML=FEED.map(f=>`<div class="fe"><span>${f.html}</span><small>${ago(f.at)}</small></div>`).join('')};
 feed.innerHTML=FEED.map(f=>`<div class="fe"><span>${f.html}</span><small>${ago(f.at)}</small></div>`).join('')||'<div class="fe mu">Сканирую сеть…</div>';
 let shown=new Set();
 const compute=list=>list.map(d=>{const u=normU(d);const o=numOf(u.profile);if(!o)return null;u._p=M.pair(P.o,o,U.profile,u.profile);u._o=o;return u}).filter(Boolean);
 const filtered=()=>{const q=LK.q.toLowerCase();return PEOPLE.filter(u=>{const p=u.profile,hay=[p.name,p.city,p.headline,p.offer,p.about,...(p.biz||[]).map(b=>b.name+' '+b.cat+' '+(b.services||[]).map(s=>s.name).join(' ')),...Object.values(u.tests||{}).flatMap(t=>t.skills||[])].join(' ').toLowerCase();
  return(!q||hay.includes(q))&&(!LK.type||u._p.best===LK.type)&&(!LK.cat||(p.biz||[]).some(b=>b.cat===LK.cat))&&(!LK.look||(p.look||[]).includes(LK.look))&&u._p.pct>=LK.min}).sort((a,b)=>LK.sort==='m'?b._p.pct-a._p.pct:LK.sort==='new'?(b.updated||0)-(a.updated||0):(Object.keys(b.profile).length-Object.keys(a.profile).length))};
 const toRadar=list=>RAD&&RAD.upsert(list.filter(u=>shown.has(u.login)).map(u=>({id:u.login,m:u._p.pct/100,cat:(u.profile.biz&&u.profile.biz[0]&&u.profile.biz[0].cat)||'Другое',color:u._p.type[1],label:u.profile.name,data:u})));
 const card=(u,locked)=>`<div class="pc ${locked?'lockd':''}" data-pi="${esc(u.login)}" tabindex="0"><div class="top"><div class="mini" style="${u.profile.avatar?`background-image:url('${esc(u.profile.avatar)}')`:''};border-color:${u._p.type[1]}">${u.profile.avatar?'':ini(u.profile.name)}</div><div><b style="font-size:17px">${esc(u.profile.name)}</b> ${u._demo?'<span class="demo">пример</span>':''}<div class="mu" style="font-size:13px;font-weight:700">${esc(D.archOf(u._o,u.profile.g).sym+' '+D.archOf(u._o,u.profile.g).name)}${u.profile.city?' · '+esc(u.profile.city):''}</div></div><div class="mt"><b>${u._p.pct}%</b><small style="color:${u._p.type[1]}">${u._p.type[0]}</small></div></div>
  ${u.profile.headline?`<div style="font-weight:700">${esc(u.profile.headline)}</div>`:''}<div class="chips">${(u.profile.biz||[]).slice(0,2).map(b=>`<span class="chip" style="border-color:${esc(b.color||AC)}">${esc((b.icon||'')+' '+b.name)}</span>`).join('')}${(u.profile.look||[]).slice(0,2).map(l=>`<span class="chip">ищет: ${esc(l)}</span>`).join('')}</div>
  <div class="mu" style="font-size:13px">${esc(u._p.code)} · ${esc(u._p.rel[0])}</div></div>`;
 function body(){const b=$('#lnBody');if(!b)return;
  if(LK.view==='chats'){chatsView(b);return}
  if(LK.view==='mine'){const L=Object.entries(U.links);const ST=[['saved','Сохранён'],['wrote','Написал'],['met','Встретились'],['partner','Партнёры']];
   b.innerHTML=L.length?`<div class="kan">${ST.map(([k,n])=>`<div><div class="k">${n} · ${L.filter(([,v])=>v.st===k).length}</div>${L.filter(([,v])=>v.st===k).map(([lg,v])=>`<div class="kc"><b>${esc(v.name||lg)}</b>${v.demo?' <span class="demo">пример</span>':''}<div class="row" style="margin-top:8px">${ST.map(([s2,n2])=>s2!==k?`<button class="chip" data-mv="${esc(lg)}:${s2}">${n2}</button>`:'').join('')}<button class="chip" data-op="${esc(lg)}">Открыть</button></div></div>`).join('')}</div>`).join('')}</div>`:'<p class="mu">Сохраняй людей из поиска кнопкой «+ В связи» — здесь появится твоя воронка знакомств: сохранён → написал → встретились → партнёры.</p>';
   b.querySelectorAll('[data-mv]').forEach(x=>x.onclick=()=>{const [lg,s2]=x.dataset.mv.split(':');U.links[lg].st=s2;save();body()});
   b.querySelectorAll('[data-op]').forEach(x=>x.onclick=async()=>{const u=PEOPLE.find(p=>p.login===x.dataset.op)||(await S.api.user(x.dataset.op).then(d=>d&&compute([d])[0]));if(u)openPerson(u,P);else toast('Профиль недоступен')});return}
  const list=filtered(),vis=list.filter(u=>shown.has(u.login));
  b.innerHTML=`<div class="row"><input id="lq" placeholder="Имя, город, бизнес, услуга, навык" value="${esc(LK.q)}" style="flex:1 1 260px"><select id="lc" style="flex:0 1 200px"><option value="">Все сферы</option>${cats.map(c=>`<option ${LK.cat===c?'selected':''}>${c}</option>`).join('')}</select><select id="ls" style="flex:0 1 180px"><option value="m" ${LK.sort==='m'?'selected':''}>По совпадению</option><option value="new" ${LK.sort==='new'?'selected':''}>Новые</option><option value="full" ${LK.sort==='full'?'selected':''}>Полные профили</option></select></div>
  <div class="chips" style="margin:12px 0 6px"><button class="chip ${LK.type?'':'on'}" data-ty="">Любой союз</button>${Object.entries(M.TYPES).map(([k,t])=>`<button class="chip ${LK.type===k?'on':''}" data-ty="${k}" style="${LK.type===k?`background:${t[1]};border-color:${t[1]}`:''}">${t[0]}</button>`).join('')}</div>
  <div class="chips" style="margin-bottom:10px"><button class="chip ${LK.look?'':'on'}" data-lo="">Все цели</button>${D.LOOK.map(l=>`<button class="chip ${LK.look===l?'on':''}" data-lo="${l}">Ищет: ${l}</button>`).join('')}</div>
  <div class="row" style="margin-bottom:14px"><span class="mu" style="font-size:14px;font-weight:700">Совпадение от <b id="lmv">${LK.min}</b>%</span><input type="range" id="lm" min="0" max="90" step="5" value="${LK.min}" style="flex:0 1 240px;min-height:auto;padding:0"></div>
  <div class="g3">${vis.slice(0,limit).map(u=>card(u)).join('')}${vis.length>limit?vis.slice(limit,limit+3).map(u=>card(u,1)).join('')+`<div class="card" style="display:grid;place-items:center;text-align:center"><div><b>Ещё ${vis.length-limit} совпадений</b><p class="mu">Заполни профиль, чтобы открыть всех</p><button class="btn sm pri" data-go="profile">Дополнить</button></div></div>`:''}</div>
  ${!vis.length?`<p class="mu">${PEOPLE.length?'Никого с такими фильтрами — ослабь условия.':'Сканирую сеть…'}</p>`:''}`;
  const lq=$('#lq');let tm;lq.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{LK.q=lq.value;body();toRadar(filtered());const n=$('#lq');n.focus();n.setSelectionRange(n.value.length,n.value.length)},300)};
  $('#lc').onchange=e=>{LK.cat=e.target.value;body();toRadar(filtered())};$('#ls').onchange=e=>{LK.sort=e.target.value;body()};
  $('#lm').oninput=e=>{$('#lmv').textContent=e.target.value};$('#lm').onchange=e=>{LK.min=+e.target.value;body();toRadar(filtered())};
  b.querySelectorAll('[data-ty]').forEach(x=>x.onclick=()=>{LK.type=x.dataset.ty;body();toRadar(filtered())});
  b.querySelectorAll('[data-lo]').forEach(x=>x.onclick=()=>{LK.look=x.dataset.lo;body();toRadar(filtered())});
  b.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>{TAB='profile';LS.set('rc-tab',TAB);render()});
  b.querySelectorAll('.pc:not(.lockd)').forEach(c=>{const open=()=>openPerson(PEOPLE.find(u=>u.login===c.dataset.pi),P);c.onclick=open;c.onkeydown=e=>{if(e.key==='Enter')open()}})}
 const dayPeople=()=>{const d=$('#rdP');if(!d)return;const top=[...PEOPLE].sort((a,b)=>b._p.pct-a._p.pct).slice(0,3);d.innerHTML=top.length?`<div class="row">${top.map(u=>`<button class="dp" data-dp="${esc(u.login)}"><span class="mini" style="${u.profile.avatar?`background-image:url('${esc(u.profile.avatar)}')`:''};border-color:${u._p.type[1]}">${u.profile.avatar?'':ini(u.profile.name)}</span><b>${esc(u.profile.name)}</b><small>${u._p.pct}% · ${u._p.type[0]}</small></button>`).join('')}</div>`:'';
  if(completeness(U)>=.7)d.querySelectorAll('[data-dp]').forEach(x=>x.onclick=()=>openPerson(PEOPLE.find(u=>u.login===x.dataset.dp),P))};
 async function load(first){let list=[];try{list=await S.people('')}catch(e){}list=list.filter(u=>u.login!==U.login);const real=list.length;if(real<12)list=list.concat(DEMO);
  const prev=new Set(PEOPLE.map(u=>u.login));PEOPLE=compute(list);$('#lnN')&&($('#lnN').textContent=PEOPLE.length);
  const fresh=PEOPLE.filter(u=>!prev.has(u.login));
  if(first){if(real<12&&!FEED.some(f=>f.html.includes('примеры')))pushF('Сеть растёт — пока показываем <b>примеры</b> профилей рядом с настоящими людьми');
   const order=[...fresh].sort((a,b)=>b._p.pct-a._p.pct);let i=0;const iv=setInterval(()=>{if(i>=order.length){clearInterval(iv);return}const u=order[i++];shown.add(u.login);
    if(i<=6)pushF(`<b>${esc(u.profile.name)}</b> · ${u._p.pct}% · <span style="color:${u._p.type[1]}">${u._p.type[0]}</span>`);toRadar(filtered());if(i%3===0||i===order.length)body();dayPeople()},RAD&&RAD.rm?0:260);CLEAN.push(()=>clearInterval(iv))}
  else{fresh.forEach(u=>{shown.add(u.login);pushF(`Новый в сети: <b>${esc(u.profile.name)}</b> · ${u._p.pct}%`)});if(fresh.length){toRadar(filtered());body();dayPeople()}}
  PEOPLE.forEach(u=>{if(!first&&u._p.pct>=85&&!U.seen[u.login]){U.seen[u.login]=Date.now();NOTE.push({at:Date.now(),html:`Сильное совпадение: <b>${esc(u.profile.name)}</b> · ${u._p.pct}%`});save()}})}
 body();load(true);const iv2=setInterval(()=>load(false),20000);CLEAN.push(()=>clearInterval(iv2))}

/* ---------- диалоги ---------- */
async function chatsView(b){b.innerHTML='<p class="mu">Загружаю диалоги…</p>';let th=[];try{th=await S.api.threads()}catch(e){b.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}
 b.innerHTML=th.length?`<div class="thl">${th.map(t=>`<button class="th1" data-ch="${esc(t.login)}" data-nm="${esc(t.name||t.login)}"><span class="mini">${ini(t.name||t.login)}</span><div><b>${esc(t.name||t.login)}</b>${t.unread?` <span class="badge">${t.unread}</span>`:''}<small>${t.last.mine?'Ты: ':''}${t.last.kind==='order'?'📦 Заявка: ':t.last.kind==='invite'?'🔥 Челлендж: ':''}${esc(t.last.text.slice(0,90))}</small></div><small>${ago(t.last.at)}</small></button>`).join('')}</div>`:'<p class="mu">Пока нет диалогов. Напиши человеку из поиска или закажи услугу из его профиля.</p>';
 b.querySelectorAll('[data-ch]').forEach(x=>x.onclick=()=>openChat(x.dataset.ch,x.dataset.nm))}
/* бизнесы на маркетплейсе: {логин: {название: номер}}. Заказ такого бизнеса идёт через маркетплейс */
let MKT={};async function loadMkt(){try{const c=new AbortController();setTimeout(()=>c.abort(),2500);const r=await fetch(RA.base+'/api/mk',{signal:c.signal});if(r.ok)(await r.json()).biz.forEach(b=>{(MKT[b.login]=MKT[b.login]||{})[b.name]=b.id})}catch(e){}}
function openChat(login,name,u){if(!needLogin())return;if(u&&u._demo){toast('Это пример профиля — пиши настоящим людям');return}
 const m=modal(`<div class="row"><span class="mini">${ini(name)}</span><h2 style="font-size:24px">${esc(name||login)}</h2><span class="sp"></span><button class="btn sm" id="chP">Профиль</button></div><div class="chat" id="chL"><p class="mu">Загружаю…</p></div><form class="row" id="chF" style="margin-top:10px"><input id="chI" placeholder="Сообщение" autocomplete="off" style="flex:1"><button class="btn pri">→</button></form>`,'wide chm');
 const L=m.querySelector('#chL');let last=0;
 const draw=async()=>{let ms=[];try{ms=await S.api.thread(login)}catch(e){L.innerHTML=`<p class="err">${esc(e.message)}</p>`;return}const k=ms.length?ms[ms.length-1].id:0;if(k===last)return;last=k;const atB=L.scrollTop+L.clientHeight>L.scrollHeight-40;
  L.innerHTML=ms.map(x=>`<div class="msg ${x.mine?'me':''} ${x.kind}">${x.kind==='order'?`<div class="k">📦 Заявка${x.meta&&x.meta.biz?' · '+esc(x.meta.biz):''}</div>${x.meta&&x.meta.service?`<b>${esc(x.meta.service)}${x.meta.price?' · '+esc(x.meta.price):''}</b><br>`:''}`:x.kind==='invite'?'<div class="k">🔥 Челлендж вдвоём</div>':''}${esc(x.text)}${x.kind==='order'&&x.meta&&(x.meta.when||x.meta.budget)?`<small>${x.meta.when?'Срок: '+esc(x.meta.when)+' ':''}${x.meta.budget?'Бюджет: '+esc(x.meta.budget):''}</small>`:''}${x.kind==='invite'&&!x.mine?`<button class="btn sm pri" data-acc="${esc(x.meta.id)}">Принять</button>`:''}<small>${ago(x.at)}</small></div>`).join('')||'<p class="mu">Начни диалог — первое сообщение решает многое.</p>';
  L.querySelectorAll('[data-acc]').forEach(b=>b.onclick=async()=>{const id=b.dataset.acc;if(joinCh(id,login)){await S.api.send(login,'Принял(а) приглашение — стартуем челлендж вместе! 🔥','accept',{id},name);toast('Челлендж вдвоём начался');draw()}});
  if(atB||k)L.scrollTop=L.scrollHeight};
 draw();const iv=setInterval(draw,4000);m._onclose=()=>clearInterval(iv);
 m.querySelector('#chP').onclick=async()=>{const d=await S.api.user(login);if(d){m.close();const P=person(U);const u=normU(d);openPerson(u,P)}};
 m.querySelector('#chF').onsubmit=async e=>{e.preventDefault();const i=m.querySelector('#chI'),t=i.value.trim();if(!t)return;i.value='';try{await S.api.send(login,t,'text',{},name);if(U.links[login]&&U.links[login].st==='saved'){U.links[login].st='wrote';save()}last=-1;draw()}catch(er){toast(er.message)}};
 setTimeout(()=>m.querySelector('#chI').focus(),50)}

/* ---------- уведомления ---------- */
let NOTE=[],UNREAD=0;
let NLAST=0;async function pollNotifs(force){if(!U)return;if(!force&&Date.now()-NLAST<10000){const b=$('#bellN');if(b){const n=UNREAD+NOTE.filter(n=>!n.srv&&!n.read).length;b.textContent=n;b.style.display=n?'grid':'none'}return}NLAST=Date.now();try{const r=await S.api.notifs();UNREAD=r.unread||0;NOTE=NOTE.filter(n=>!n.srv).concat((r.items||[]).map(x=>({srv:1,at:x.at,read:x.read,login:x.from,name:x.name,html:`${x.kind==='order'?'📦 Заявка от':x.kind==='invite'?'🔥 Зовёт в челлендж':x.kind==='accept'?'✅ Принял(а) челлендж':'💬 Сообщение от'} <b>${esc(x.name)}</b>: ${esc(x.text)}`})))}catch(e){}
 const b=$('#bellN');if(b){const n=UNREAD+NOTE.filter(n=>!n.srv&&!n.read).length;b.textContent=n;b.style.display=n?'grid':'none'}}
function openNotifs(){const items=[...NOTE].sort((a,b)=>b.at-a.at);const chs=chArr(U).filter(a=>dayIdx(a.start)<a.len).map(a=>{const d=dayIdx(a.start),done=[0,1,2].filter(i=>a.marks[d+'-'+i]).length;return done<3?{at:Date.now(),html:`⏰ ${esc(chDefs()[a.id]?chDefs()[a.id].name:'Челлендж')}: сегодня отмечено ${done}/3`,tab:'ch'}:null}).filter(Boolean);
 const m=modal(`<h2 style="font-size:28px">Уведомления</h2><div class="nl">${[...chs,...items].map((n,i)=>`<button class="ni ${n.read===false||(!n.srv&&!n.read)?'new':''}" data-n="${i}">${n.html}<small>${ago(n.at)}</small></button>`).join('')||'<p class="mu">Пока тихо. Здесь будут заявки, сообщения, сильные совпадения и напоминания челленджей.</p>'}</div>`,'wide');
 const all=[...chs,...items];m.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const n=all[+b.dataset.n];m.close();if(n.tab){TAB=n.tab;LS.set('rc-tab',TAB);render()}else if(n.login)openChat(n.login,n.name)});
 NOTE.forEach(n=>{if(!n.srv)n.read=true});setTimeout(()=>pollNotifs(1),1500)}

/* ================= КОМНАТЫ: текст + голос ================= */
const ROOMI={biz:'💼',it:'💻',estate:'🏠',art:'🎬',radar:'◎',batumi:'🌊',travel:'✈️',ra:'🎙️'};
let ROOM=null;
async function tRooms(P,el){if(ROOM)return roomView(P,el,ROOM);
 el.innerHTML=`<div class="fade"><div class="row"><span class="fi big">${IC('room')}</span><div><div class="k">Комнаты · как Discord, только по коду</div><h2 style="font-size:clamp(30px,4.6vw,52px);margin-top:6px">Заходи и говори</h2></div></div><p class="mu" style="max-width:60ch">Тематические комнаты: пиши в чат или включай микрофон и разговаривай голосом с теми, кто сейчас внутри.</p><div class="g3" id="rl"><p class="mu">Загружаю комнаты…</p></div></div>`;
 let rooms=null;try{rooms=await S.api.rooms()}catch(e){}
 if(!rooms){$('#rl').innerHTML=`<div class="card" style="grid-column:1/-1"><b>Комнаты работают через сервер РаДар</b><p class="mu">Твой аккаунт сейчас сохранён только в этом браузере. Выйди и зарегистрируйся заново, когда сервер доступен — тогда откроются комнаты, диалоги и живой поиск людей.</p></div>`;return}
 const draw=r=>{$('#rl').innerHTML=r.map(x=>`<button class="room" data-room="${x.id}"><span class="ri">${ROOMI[x.id]||'#'}</span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small><div class="row" style="margin-top:8px"><span class="chip ${x.online?'ac':''}">● ${x.online} онлайн</span>${x.voice?`<span class="chip on">🎙 ${x.voice} в голосе</span>`:''}${x.last?`<span class="mu" style="font-size:12px">${ago(x.last)}</span>`:''}</div></button>`).join('');
  el.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{ROOM=b.dataset.room;render()})};
 draw(rooms);const iv=setInterval(async()=>{try{draw(await S.api.rooms())}catch(e){}},10000);CLEAN.push(()=>clearInterval(iv))}
function roomView(P,el,id){const RT={since:0,voice:false,muted:false,speaking:false,stream:null,pcs:new Map(),aud:new Map(),me:'',timer:null,an:null,dead:false,members:[]};
 el.innerHTML=`<div class="fade"><div class="row"><button class="btn sm" id="rBack">← Комнаты</button><h2 style="font-size:clamp(26px,4vw,40px)" id="rName">${ROOMI[id]||''} Комната</h2></div>
 <div class="rg"><div class="card" style="display:flex;flex-direction:column;min-height:520px"><div class="chat" id="rChat" style="flex:1"></div><form class="row" id="rF" style="margin-top:10px"><input id="rI" placeholder="Написать в комнату" autocomplete="off" style="flex:1" maxlength="1000"><button class="btn pri">→</button></form></div>
 <div class="card vc"><div class="k">Голосовой канал</div><div class="vbtns"><button class="btn pri" id="vJoin">🎙 Войти в голос</button><button class="btn" id="vMute" hidden>Выключить микрофон</button></div><div class="mu" style="font-size:13px" id="vNote">Браузер попросит доступ к микрофону. Голос идёт напрямую между участниками.</div><div id="vMem" class="vmem"></div></div></div></div>`;
 const q=s=>el.querySelector(s);
 S.api.rooms().then(rs=>{const r=(rs||[]).find(x=>x.id===id);if(r&&q('#rName'))q('#rName').textContent=(ROOMI[id]||'')+' '+r.name}).catch(()=>{});
 const chat=q('#rChat');chat.innerHTML='<p class="mu">Загружаю…</p>';let firstLoad=true;
 const addMsgs=ms=>{if(firstLoad){chat.innerHTML='';firstLoad=false}if(!ms.length&&!chat.children.length){chat.innerHTML='<p class="mu" id="rEmpty">Здесь пока тихо — начни разговор.</p>'}if(ms.length&&q('#rEmpty'))q('#rEmpty').remove();
  const atB=chat.scrollTop+chat.clientHeight>chat.scrollHeight-60;ms.forEach(x=>{const d=document.createElement('div');d.className='msg'+(x.login===RT.me?' me':'');d.innerHTML=`<div class="k">${esc(x.name||x.login)}</div>${esc(x.text)}<small>${ago(x.at)}</small>`;chat.appendChild(d)});if(atB)chat.scrollTop=chat.scrollHeight};
 const ICE={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}]};
 const peer=(login,init)=>{let pc=RT.pcs.get(login);if(pc)return pc;pc=new RTCPeerConnection(ICE);RT.pcs.set(login,pc);
  if(RT.stream)RT.stream.getTracks().forEach(t=>pc.addTrack(t,RT.stream));
  pc.onicecandidate=e=>{if(e.candidate)S.api.signal(id,login,{ice:e.candidate}).catch(()=>{})};
  pc.ontrack=e=>{let a=RT.aud.get(login);if(!a){a=new Audio();a.autoplay=true;RT.aud.set(login,a)}a.srcObject=e.streams[0];a.play().catch(()=>{})};
  pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(pc.connectionState))drop(login);drawMem()};
  if(init)(async()=>{const o=await pc.createOffer();await pc.setLocalDescription(o);S.api.signal(id,login,{sdp:pc.localDescription}).catch(()=>{})})();return pc};
 const drop=l=>{const pc=RT.pcs.get(l);if(pc)try{pc.close()}catch(e){}RT.pcs.delete(l);const a=RT.aud.get(l);if(a){a.srcObject=null;RT.aud.delete(l)}};
 const onSig=async s=>{if(!RT.voice)return;const d=s.data||{};try{if(d.sdp){if(d.sdp.type==='offer'){const pc=peer(s.from,false);await pc.setRemoteDescription(d.sdp);const a=await pc.createAnswer();await pc.setLocalDescription(a);S.api.signal(id,s.from,{sdp:pc.localDescription})}else{const pc=RT.pcs.get(s.from);if(pc)await pc.setRemoteDescription(d.sdp)}}
  else if(d.ice){const pc=RT.pcs.get(s.from);if(pc)await pc.addIceCandidate(d.ice)}}catch(e){}};
 const drawMem=()=>{const v=RT.members.filter(m=>m.voice),t=RT.members.filter(m=>!m.voice);q('#vMem')&&(q('#vMem').innerHTML=`${v.length?`<div class="k" style="margin-top:12px">В голосе · ${v.length}</div>`+v.map(m=>`<div class="vm ${m.speaking&&!m.muted?'sp':''}"><span class="mini">${ini(m.name||m.login)}</span><b>${esc(m.name||m.login)}${m.login===RT.me?' (ты)':''}</b>${m.muted?'<small>🔇</small>':'<small>🎙</small>'}${m.login!==RT.me&&RT.voice?`<small>${RT.pcs.get(m.login)?({connected:'на связи',connecting:'соединяю…',new:'соединяю…'}[RT.pcs.get(m.login).connectionState]||''):''}</small>`:''}</div>`).join(''):''}${t.length?`<div class="k" style="margin-top:12px">В комнате · ${t.length}</div>`+t.map(m=>`<div class="vm"><span class="mini">${ini(m.name||m.login)}</span><b>${esc(m.name||m.login)}${m.login===RT.me?' (ты)':''}</b></div>`).join(''):''}`)};
 const tick=async()=>{if(RT.dead)return;try{const r=await S.api.poll(id,{since:RT.since,voice:RT.voice,muted:RT.muted,speaking:RT.speaking});RT.me=r.me;addMsgs(r.msgs);if(r.msgs.length)RT.since=r.msgs[r.msgs.length-1].id;else if(firstLoad)addMsgs([]);
  RT.members=r.members;for(const s of r.signals)await onSig(s);
  if(RT.voice){const vm=r.members.filter(m=>m.voice&&m.login!==RT.me).map(m=>m.login);vm.forEach(l=>{if(!RT.pcs.has(l)&&RT.me<l)peer(l,true)});[...RT.pcs.keys()].forEach(l=>{if(!vm.includes(l))drop(l)})}
  drawMem()}catch(e){if(firstLoad){chat.innerHTML=`<p class="err">${esc(e.message)}</p>`}}RT.timer=setTimeout(tick,RT.voice?1200:2000)};
 tick();
 q('#rF').onsubmit=async e=>{e.preventDefault();const i=q('#rI'),t=i.value.trim();if(!t)return;i.value='';try{await S.api.roomMsg(id,t);clearTimeout(RT.timer);tick()}catch(er){toast(er.message)}};
 q('#vJoin').onclick=async()=>{if(RT.voice){leaveVoice();return}
  try{RT.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch(e){toast('Нет доступа к микрофону — разреши его в браузере');return}
  RT.voice=true;q('#vJoin').textContent='Выйти из голоса';q('#vJoin').classList.remove('pri');q('#vMute').hidden=false;q('#vNote').textContent='Ты в голосе. Говори — тебя слышат все, кто в канале.';
  try{const ac=new (window.AudioContext||window.webkitAudioContext)(),src=ac.createMediaStreamSource(RT.stream),an=ac.createAnalyser();an.fftSize=512;src.connect(an);const buf=new Uint8Array(an.fftSize);RT.an=ac;
   const lv=()=>{if(!RT.voice)return;an.getByteTimeDomainData(buf);let s=0;for(const v of buf)s+=(v-128)**2;RT.speaking=Math.sqrt(s/buf.length)>6;const me=RT.members.find(m=>m.login===RT.me);if(me){me.speaking=RT.speaking;drawMem()}setTimeout(lv,250)};lv()}catch(e){}
  clearTimeout(RT.timer);tick()};
 q('#vMute').onclick=()=>{RT.muted=!RT.muted;RT.stream&&RT.stream.getAudioTracks().forEach(t=>t.enabled=!RT.muted);q('#vMute').textContent=RT.muted?'Включить микрофон':'Выключить микрофон'};
 const leaveVoice=()=>{RT.voice=false;[...RT.pcs.keys()].forEach(drop);if(RT.stream)RT.stream.getTracks().forEach(t=>t.stop());RT.stream=null;try{RT.an&&RT.an.close()}catch(e){}
  if(q('#vJoin')){q('#vJoin').textContent='🎙 Войти в голос';q('#vJoin').classList.add('pri');q('#vMute').hidden=true;q('#vNote').textContent='Ты вышел из голоса.'}};
 q('#rBack').onclick=()=>{ROOM=null;render()};
 CLEAN.push(()=>{RT.dead=true;clearTimeout(RT.timer);leaveVoice();S.api.poll(id,{leave:true}).catch(()=>{})})}

/* ================= ЧЕЛЛЕНДЖИ ================= */
D.SPH.ra=['Задание Ра','#FFB21A'];
const taskOf=x=>typeof x==='string'?D.TBY[x]:x;
function nextFull(){const syn=29.530588853,ref=Date.UTC(2000,0,6,18,14)/864e5+syn/2,now=Date.now()/864e5;let k=Math.ceil((now-1-ref)/syn);return new Date((ref+k*syn)*864e5)}
function nextBday(ds){const m=/^(\d{2})\.(\d{2})/.exec(ds||'');if(!m)return null;const t=today0();let b=new Date(t.getFullYear(),+m[2]-1,+m[1]);if(b<t)b=new Date(t.getFullYear()+1,+m[2]-1,+m[1]);return b}
function chDefs(){const base={'3':{...D.CH[3],len:3},'7':{...D.CH[7],len:7},'21':{...D.CH[21],len:21}};
 const t=today0(),fm=nextFull(),fm0=new Date(fm.getFullYear(),fm.getMonth(),fm.getDate()),dFm=Math.round((fm0-t)/864e5);
 const bd=U&&nextBday(U.profile.ds),dBd=bd?Math.round((bd-t)/864e5):99;
 const d8=t.getDate()>=8&&t.getDate()<=10?0:Math.round((new Date(t.getFullYear(),t.getMonth()+(t.getDate()>10?1:0),8)-t)/864e5);
 const cyc=(n,pat)=>[...Array(n)].map((_,i)=>pat[i%pat.length]);
 const ra=CFG.ra||{};
 return{...base,
  ra:{name:ra.title||'Эксклюзив Александра Ра',sub:ra.desc||'Авторский челлендж Александра. Он включит его в нужный момент.',len:ra.days||7,custom:(ra.tasks||[]).length?ra.tasks:null,days:cyc(ra.days||7,[['still','body','bond']]),themes:[...Array(ra.days||7)].map((_,i)=>'День '+(i+1)+' с Ра'),
   open:!!ra.on,lockTxt:'Откроется, когда Александр Ра включит его',icon:'✦',excl:1},
  moon:{name:'Полнолуние',sub:'3 дня · отпустить, поделиться, наполниться',len:3,days:[['still','give','mind'],['still','bond','give'],['still','art','body']],themes:['Отпусти','Поделись','Наполнись'],open:dFm>=-1&&dFm<=1,lockTxt:'Откроется в полнолуние · '+fmtD(fm),icon:'◐'},
  bday:{name:'Код рождения',sub:'9 дней до дня рождения · подведи цикл',len:9,days:cyc(9,[['mind','still','give'],['bond','body','deed']]),themes:[...Array(9)].map((_,i)=>(9-i)+' дн. до дня рождения'),open:dBd>=0&&dBd<=9,lockTxt:bd?'Откроется за 9 дней до дня рождения · '+fmtD(new Date(bd-9*864e5)):'Нужна дата рождения',icon:'✧'},
  money:{name:'Денежный поток',sub:'8 дней · восьмёрка, материя и обмен',len:8,days:cyc(8,[['money','deed','give'],['money','body','bond']]),themes:[...Array(8)].map((_,i)=>'Поток · день '+(i+1)),open:d8===0,lockTxt:'Откроется 8-го числа · '+fmtD(new Date(t.getTime()+d8*864e5)),icon:'∞'}}}
function planFor(def,o,seed){if(def.custom)return[...Array(def.len)].map((_,d)=>[0,1,2].map(i=>({s:'ra',t:def.custom[(d*3+i)%def.custom.length],n:[]})));
 const rnd=D.seeded(seed),used=new Set(),mine=[o.L,o.R,o.B,o.top];
 return def.days.map(day=>day.map(sp=>{const pool=D.TASKS.filter(t=>t[1]===sp&&!used.has(t[0]));const sc=pool.map(t=>[t[3].reduce((s,n)=>s+(mine.includes(n)?(n===o.L?3:2):0),0)+rnd()*2.2,t]).sort((a,b)=>b[0]-a[0]);
  const pick=(sc[0]||[0,D.TASKS.find(t=>t[1]===sp)])[1];used.add(pick[0]);return pick[0]}))}
function joinCh(id,partner){const defs=chDefs(),d=defs[id];if(!d){toast('Челлендж недоступен');return false}const act=U.ch.act;
 if(act.some(a=>a.id===id)){if(partner){act.find(a=>a.id===id).partner=partner;save();return true}toast('Ты уже в этом челлендже');return false}
 if(act.length>=2){toast('Одновременно можно проходить 2 челленджа — заверши или выйди из одного');return false}
 const P=person(U),seed=(Date.now()%100000)+d.len;act.push({id,len:d.len,start:iso(today0()),seed,plan:planFor(d,P.o,seed),marks:{},partner:partner||null});EXP=act.length-1;save();render();toast(`«${d.name}» начался`);return true}
let EXP=0;const VDm={};
function chStats(a){const len=a.len,di=Math.min(dayIdx(a.start),len-1),sp={};let ok=0,no=0,streak=0,byNum=[0,0];const L=person(U).o.L;
 a.plan.forEach((day,d)=>day.forEach((x,i)=>{const t=taskOf(x)||{s:'still',n:[]},m=a.marks[d+'-'+i];sp[t.s]=sp[t.s]||[0,0];if(d<=di)sp[t.s][1]++;if(m===1){ok++;sp[t.s][0]++}if(m===-1)no++;
  if(d<=di&&(t.n||[]).includes(L)){byNum[1]++;if(m===1)byNum[0]++}}));
 for(let d=di;d>=0;d--){const full=a.plan[d].every((_,i)=>a.marks[d+'-'+i]===1);if(full)streak++;else if(d!==di)break}
 const slots=(di+1)*3;return{ok,no,slots,di,streak,sp,byNum,p:slots?ok/slots:0,all:len*3}}
function patterns(a,st,L){const out=[],sp=Object.entries(st.sp).filter(([,v])=>v[1]>=2).map(([k,v])=>[k,v[0]/v[1]]).sort((x,y)=>y[1]-x[1]);
 if(sp.length>=2){out.push(`Лучше всего тебе даётся сфера <b>${D.SPH[sp[0][0]][0]}</b> (${pct(sp[0][1])}%). Это твой канал силы — начинай день с неё.`);
  const w=sp[sp.length-1];if(w[1]<.6)out.push(`Сфера <b>${D.SPH[w[0]][0]}</b> проседает (${pct(w[1])}%). Здесь живёт тень числа ${L} — маленький шаг в эту сторону даст больше всего.`)}
 if(st.byNum[1]>=2)out.push(`Задания, которые резонируют с твоим числом сознания ${L}, ты выполняешь на <b>${pct(st.byNum[0]/st.byNum[1])}%</b>.`);
 if(st.streak>=2)out.push(`Серия <b>${st.streak} дн.</b> подряд без пропусков. На 3-й день привычка закрепляется, на 7-й — становится ритмом, на 21-й — частью тебя.`);
 if(st.no>=3&&st.no>st.ok)out.push('Минусов больше плюсов — это честно и это данные. Сократи план до одного задания в день и вернись к трём через неделю.');
 if(!out.length)out.push('Отмечай задания плюсом или минусом — через пару дней здесь появятся закономерности по твоим сферам и числам.');return out}
function tCh(P,el){const ch=U.ch,defs=chDefs();
 ch.act=ch.act.filter(a=>{if(dayIdx(a.start)>=a.len){const st=chStats(a);ch.hist.push({id:a.id,len:a.len,name:(defs[a.id]||{}).name||'Челлендж',start:a.start,pct:st.ok/st.all});confetti();toast('Челлендж завершён!');save();return false}return true});
 const mini=(a,i)=>{const d=defs[a.id]||{name:'Челлендж'},st=chStats(a),di=st.di,today=a.plan[di].filter((_,k)=>a.marks[di+'-'+k]===1).length;
  return `<button class="chmini" data-exp="${i}"><div class="row" style="gap:10px"><span class="cmi">${d.icon||a.len}</span><div style="text-align:left"><b>${esc(d.name)}</b>${a.partner?` <span class="chip ac">вдвоём</span>`:''}<small>День ${di+1} из ${a.len} · сегодня ${today}/3 · ${pct(st.p)}%</small></div><span class="sp"></span><span class="chev">▾</span></div>
   <div class="segs">${[...Array(a.len)].map((_,k)=>{const n=a.plan[k].filter((_,j)=>a.marks[k+'-'+j]===1).length,m=a.plan[k].filter((_,j)=>a.marks[k+'-'+j]===-1).length;return `<i class="${k>di?'f':n===3?'g':n?'a':m?'r':''} ${k===di?'c':''}"></i>`}).join('')}</div></button>`};
 const card=(id,locked)=>{const d=defs[id],on=ch.act.some(a=>a.id===id),done=ch.hist.filter(h=>(h.id||String(h.len))===id).length,full=ch.act.length>=2;
  return `<div class="chc ${on?'act':''} ${locked?'lck':''} ${d.excl?'excl':''}"><div class="row"><span class="big">${d.icon||d.len}</span><span class="sp"></span>${locked?'<span class="chip">🔒 закрыт</span>':on?'<span class="chip on">идёт</span>':done?`<span class="chip ac">пройден ×${done}</span>`:''}</div>
   <h3 style="font-size:22px">${esc(d.name)}</h3><p class="mu" style="margin:0">${esc(d.sub)}</p>
   ${locked?`<p style="margin:0;font-size:14px;font-weight:700">${esc(d.lockTxt)}</p>`:`<p style="margin:0;font-size:14px">${d.len*3} заданий под твои числа ${P.o.L}·${P.o.R}·${P.o.B}·${P.o.top}</p><button class="btn ${on||full?'':'pri'} sm" data-join="${id}" ${on||full?'disabled':''}>${on?'Ты в челлендже':full?'Уже 2 активных':'Вступить'}</button>`}</div>`};
 const lockedIds=['ra','moon','bday','money'];
 el.innerHTML=`<div class="fade"><div class="k">Челленджи РаДар · можно 2 одновременно</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 14px">${ch.act.length?'Твои челленджи':'Выбери свой ритм'}</h2>
  <div id="chA" style="display:grid;gap:12px">${ch.act.map((a,i)=>i===EXP?`<div class="card chx" id="chX"></div>`:mini(a,i)).join('')||`<p class="mu" style="max-width:56ch;margin:0">Каждый день — три задания из разных граней: тело, тишина, связи, добро, деньги, дело. Подобраны под твои числа. Отмечай <b style="color:var(--ok)">+</b> сделал или <b style="color:var(--no)">−</b> не сделал.</p>`}</div>
  <h3 style="font-size:22px;margin:28px 0 12px">Открытые</h3><div class="g3">${['3','7','21'].map(id=>card(id)).join('')}${lockedIds.filter(id=>defs[id].open).map(id=>card(id)).join('')}</div>
  ${lockedIds.some(id=>!defs[id].open)?`<h3 style="font-size:22px;margin:28px 0 12px">Скоро откроются</h3><div class="g4">${lockedIds.filter(id=>!defs[id].open).map(id=>card(id,1)).join('')}</div>`:''}
  ${ch.hist.length?`<div class="card" style="margin-top:16px"><div class="k">Пройдено</div>${ch.hist.slice(-8).reverse().map(x=>`<div class="sb"><span>${esc(x.name||x.len+' дн.')}</span><div class="bar"><i style="width:${pct(x.pct)}%"></i></div><em>${pct(x.pct)}%</em></div>`).join('')}</div>`:''}</div>`;
 el.querySelectorAll('[data-exp]').forEach(b=>b.onclick=()=>{EXP=+b.dataset.exp;render()});
 el.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>joinCh(b.dataset.join));
 if(ch.act[EXP])chFull(P,$('#chX'),ch.act[EXP],EXP,defs)}
function chFull(P,el,a,idx,defs){const st=chStats(a),c=defs[a.id]||{name:'Челлендж',themes:[]};let d=VDm[idx];if(d==null||d>st.di)d=VDm[idx]=st.di;
 const segs=[...Array(a.len)].map((_,k)=>{const n=a.plan[k].filter((_,i)=>a.marks[k+'-'+i]===1).length,m=a.plan[k].filter((_,i)=>a.marks[k+'-'+i]===-1).length;return{n,m,fut:k>st.di}});
 const R0=104,C0=130,seg=2*Math.PI/a.len;let arcs='';segs.forEach((s,k)=>{const a0=-Math.PI/2+k*seg+.03,a1=a0+seg-.06,col=s.fut?'currentColor':s.n===3?'#7CE0B0':s.n?AC:s.m?'#FF6B5A':'currentColor',op=s.fut?.08:s.n||s.m?1:.2,big=a1-a0>Math.PI?1:0,p=(r,g)=>`${C0+Math.cos(g)*r} ${C0+Math.sin(g)*r}`;
  arcs+=`<path d="M${p(R0,a0)}A${R0} ${R0} 0 ${big} 1 ${p(R0,a1)}" stroke="${col}" stroke-opacity="${op}" stroke-width="${k===d?22:16}" fill="none" style="cursor:pointer" data-day="${k}"><title>День ${k+1}</title></path>`});
 const t1=taskOf(a.plan[d][1])||{s:'still'},pool=D.INS[t1.s]||D.INS.still,ins=pool[(d+a.seed)%pool.length];
 el.innerHTML=`<div class="row" style="margin-bottom:12px"><div><div class="k">${esc(c.name)} · ${a.len} дней${a.partner?' · вдвоём':''}</div><h3 style="font-size:clamp(24px,3.6vw,34px);margin-top:4px">День ${d+1} · ${esc(c.themes[d]||'')}</h3></div><span class="sp"></span><button class="btn sm" data-act="fold">Свернуть ▴</button><button class="btn sm" data-act="quit">Выйти</button></div>
 ${a.partner?`<div class="ins" id="prt" style="margin:0 0 12px">Прогресс партнёра загружается…</div>`:''}
 <div class="dnav">${segs.map((s,k)=>`<button data-day="${k}" class="${k===d?'cur':''} ${s.fut?'fut':s.n===3?'full':s.n?'part':''}" ${s.fut?'disabled':''} aria-label="День ${k+1}">${k+1}<small>${s.fut?'':s.n+'/3'}</small></button>`).join('')}</div>
 <div class="day"><div style="display:grid;place-items:center;gap:10px"><svg viewBox="0 0 260 260" width="100%" style="max-width:280px" role="img" aria-label="Прогресс по дням">${arcs}<text x="130" y="118" text-anchor="middle" font-family="JetBrains Mono" font-weight="800" font-size="46" fill="currentColor">${pct(st.p)}%</text><text x="130" y="150" text-anchor="middle" font-family="Manrope" font-weight="700" font-size="12" fill="currentColor" fill-opacity=".6">выполнено · день ${st.di+1}/${a.len}</text></svg></div>
  <div style="display:grid;gap:10px;align-content:start">${a.plan[d].map((x,i)=>{const t=taskOf(x)||{s:'still',t:'—',n:[]},m=a.marks[d+'-'+i],sp=D.SPH[t.s]||D.SPH.still,res=(t.n||[]).includes(P.o.L);
   return `<div class="task ${m===1?'ok':m===-1?'no':''}"><i class="sd" style="background:${sp[1]}"></i><div><small>${sp[0]}${res?' · резонирует с твоим кодом':''}</small><p>${esc(t.t)}</p></div><div class="pm"><button class="p ${m===1?'on':''}" data-mk="${d}-${i}:1" aria-label="Сделал">+</button><button class="m ${m===-1?'on':''}" data-mk="${d}-${i}:-1" aria-label="Не сделал">−</button></div></div>`}).join('')}
   <div class="ins" style="margin-top:2px"><b>Инсайт дня:</b> ${esc(ins)}</div></div></div>
 <div class="stats" style="margin-top:16px"><div><b>${st.ok}</b><span>плюсов</span></div><div><b>${st.no}</b><span>минусов</span></div><div><b>${st.streak}</b><span>дней подряд 3/3</span></div><div><b>${a.len-st.di-1}</b><span>дней до финиша</span></div></div>
 <div class="g2" style="margin-top:16px;align-items:start"><div><div class="k">Сферы</div><div style="margin-top:10px">${Object.entries(st.sp).sort((x,y)=>y[1][1]-x[1][1]).map(([k,v])=>`<div class="sb"><span>${(D.SPH[k]||['—'])[0]}</span><div class="bar"><i style="width:${v[1]?pct(v[0]/v[1]):0}%;background:${(D.SPH[k]||['',AC])[1]}"></i></div><em>${v[0]}/${v[1]}</em></div>`).join('')}</div></div>
  <div><div class="k">Закономерности</div>${patterns(a,st,P.o.L).map(x=>`<div class="ins">${x}</div>`).join('')}</div></div>`;
 el.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{const k=+b.dataset.day;if(k<=st.di){VDm[idx]=k;render()}}));
 el.querySelectorAll('[data-mk]').forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.mk.split(':');const cur=a.marks[k];if(cur===+v)delete a.marks[k];else a.marks[k]=+v;
  const dd=+k.split('-')[0];save();if(+v===1&&a.plan[dd].every((_,i)=>a.marks[dd+'-'+i]===1)){confetti();toast('День закрыт 3/3 ✦')}render()});
 el.querySelector('[data-act=fold]').onclick=()=>{EXP=-1;render()};
 el.querySelector('[data-act=quit]').onclick=()=>{if(confirm('Выйти из челленджа? Его прогресс удалится.')){U.ch.act.splice(idx,1);EXP=0;save();render()}};
 if(a.partner)S.api.user(a.partner).then(u=>{const x=u&&(u.ch||[]).find(c=>c.len===a.len);const e=$('#prt');if(e)e.innerHTML=x?`<b>${esc(u.profile.name)}</b> в этом челлендже: ${x.ok} ✓ из ${a.len*3}. Ты: ${st.ok} ✓. ${x.ok>st.ok?'Догоняй! 🔥':'Ты впереди ✦'}`:`Партнёр ещё не начал — напомни ему в диалоге.`}).catch(()=>{})}

/* ================= ГРАНИ ================= */
let BCI=0;
function birthCode(ds){if(!window.RACODE)return'';const C=RACODE.code(ds);if(!C)return'';const p=C.pos[BCI]||C.pos[0],A=p.arch,Dy=RACODE.daily(p.v),SN={money:'Деньги',love:'Любовь',work:'Дело',body:'Тело',growth:'Рост'};
 return `<section class="bc fade"><div class="row"><div class="k">Код рождения · ${C.str}</div><span class="sp"></span><span class="chip ac">1 из ${RACODE.ALL.length} архетипов рождения</span></div>
 <div class="bcp">${C.pos.map((x,i)=>`<button data-bci="${i}" class="${i===BCI?'on':''}"><b class="n">${x.v}</b><b>${esc(x.arch.name)}</b><small>${esc(x.n)} · ${esc(x.h)}</small></button>`).join('')}</div>
 <div class="row" style="gap:14px;align-items:center"><span class="sy">${esc(A.sym)}</span><div><h2>${esc(A.name)}</h2><div class="mu" style="font-weight:700">${esc(p.n)} · число ${A.n}${A.chain.length>1?' · '+A.chain.join(' → '):''} · ${esc(A.el)}${A.master?' · мастер-число':''}</div></div></div>
 <p style="margin:12px 0 0;font-size:17px">${esc(A.d)}</p>
 <div class="g2" style="margin-top:12px"><div class="facet"><div class="k">Сильные стороны и навыки</div><div class="chips" style="margin-top:8px">${A.strengths.map(x=>`<span class="skl">${esc(x)}</span>`).join('')}</div></div><div class="facet"><div class="k">Тени</div><ul style="margin:8px 0 0;padding-left:18px">${A.shadows.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div>
 <div class="ins"><b>Суперсила:</b> ${esc(A.sup)}.</div>
 <div class="bsph">${Object.entries(A.sph).map(([k,t])=>`<div><b>${SN[k]}</b>${esc(t)}</div>`).join('')}</div>
 <div class="bday"><div class="ins" style="margin:0"><b>Инсайт дня · ${new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'})}:</b> ${esc(Dy.insight)}<div class="mu" style="margin-top:6px">Вопрос дня: ${esc(Dy.question)}</div></div><div class="ins" style="margin:0"><b>Фокус дня · ${esc(Dy.sphere)}:</b> ${esc(Dy.focus)}</div></div>
 <p class="row" style="margin-top:14px"><a class="btn sm pri" href="rentgen?pack=rentgen&go=1">Пройти Рентген с учётом кода →</a></p></section>`}
function tFacets(P,el){const o=P.o,py=R.persYear(o),y=R.YEAR[py],rec=R.REC[o.L]||{},biz=R.BIZ20[o.R]||[],src=P.a.ms||P.a.base;const num={L:o.L,R:o.R,B:o.B,top:o.top};
 const yr=[...Array(9)].map((_,k)=>{const on=k+1===py,h=30+[.3,.45,.6,.55,.7,.6,.5,.9,.4][k]*60;return `<div class="yb ${on?'on':''}" style="height:${h}px"><span>${k+1}</span></div>`}).join('');
 el.innerHTML=birthCode(U.profile.ds)+`<div class="fade"><div class="k">Профессиональный разбор</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 18px">12 граней твоего кода</h2>
 <div class="g3">${D.FACETS.map(([n,i,k],j)=>`<div class="facet fx" style="animation-delay:${j*40}ms"><div class="row" style="gap:12px;align-items:flex-start"><span class="fi">${IC(n)}</span><div style="flex:1"><div class="row"><div class="k">${n}</div><span class="sp"></span><span class="fnum">${num[k]}</span></div><p>${esc((R.F18[num[k]]||[])[i]||'')}</p></div></div></div>`).join('')}</div>
 <div class="g2" style="margin-top:16px">
  <div class="card blk"><div class="row"><span class="fi">${IC('psy')}</span><div class="k">Психотип · три состояния</div></div>
   <div class="stl">${D.STATES.map(s=>`<div class="sti ${s[0]===P.st?'cur':''}"><div class="row">${stBadge(s[0])}<b>${esc(src[s[0]][P.a.g])}</b>${s[0]===P.st?'<span class="mu" style="font-size:13px">← сейчас</span>':''}</div><p class="mu" style="margin:6px 0 0">${esc(src[s[0]].d)}</p></div>`).join('')}</div>
   <div class="mu" style="font-size:13px;margin-top:10px">Состояние двигают челленджи и тесты: от тени — через поток — к свету.</div></div>
  <div class="card blk"><div class="row"><span class="fi">${IC('year')}</span><div class="k">Год ${new Date().getFullYear()} · личный год ${py}</div></div><h3 style="margin-top:8px">${esc(y[0])}</h3><p>${esc(y[1])}</p>
   <div class="yrs">${yr}</div><div class="ins"><b>Чего избегать:</b> ${esc(y[2])}</div></div>
 </div>
 <div class="g2" style="margin-top:16px">
  <div class="card blk"><div class="row"><span class="fi">${IC('biz')}</span><div class="k">Бизнес под твоё действие ${o.R}</div></div><h3 style="margin-top:8px">${esc(biz[0]||'')}</h3>
   ${[['Сила',biz[1],'#7CE0B0'],['Как расти',biz[2],AC],['Риск',biz[3],'#FF6B5A']].map(([n,t,c])=>`<div class="bl" style="--c:${c}"><b>${n}</b><span>${esc(t||'')}</span></div>`).join('')}</div>
  <div class="card blk"><div class="row"><span class="fi">${IC('work')}</span><div class="k">Где работать и как продавать</div></div><p style="margin-top:8px;color:var(--fg)">${esc(R.WORK19[o.R]||'')}</p><div class="ins"><b>Продажи:</b> ${esc(R.SELL20[o.R]||'')}</div></div>
 </div>
 <div class="g2" style="margin-top:16px">${[['deep','Глубина'],['money','Деньги'],['love','Любовь'],['energy','Энергия'],['grow','Рост']].filter(x=>rec[x[0]]).map(([k,n])=>`<div class="card blk"><div class="row"><span class="fi">${IC(k)}</span><div class="k">${n} · сознание ${o.L}</div></div><p style="margin-top:8px;color:var(--fg)">${esc(rec[k])}</p></div>`).join('')}</div>
 <div class="ins"><b>Как с тобой говорить:</b> ${esc(R.TALK19[o.top]||'')}. <b>Что ты даёшь людям:</b> ${esc(R.GIVE19[o.L]||'')}.</div>
 <p class="row" style="margin-top:18px"><a class="btn" href="matrix">Полная матрица РаДар</a><a class="btn" href="https://t.me/iphonra?text=%D0%97%D0%B4%D1%80%D0%B0%D0%B2%D1%81%D1%82%D0%B2%D1%83%D0%B9%D1%82%D0%B5%2C%20%D0%90%D0%BB%D0%B5%D0%BA%D1%81%D0%B0%D0%BD%D0%B4%D1%80%21%20%D0%AF%20%D1%81%20%D1%81%D0%B0%D0%B9%D1%82%D0%B0%20ra-dar.club%20%E2%80%94%20%D1%85%D0%BE%D1%87%D1%83%20%D0%B7%D0%B0%D0%BF%D0%B8%D1%81%D0%B0%D1%82%D1%8C%D1%81%D1%8F%20%D0%BD%D0%B0%20%D0%BB%D0%B8%D1%87%D0%BD%D1%8B%D0%B9%20%D1%80%D0%B0%D0%B7%D0%B1%D0%BE%D1%80." target="_blank" rel="noopener">Личный разбор · Telegram →</a><a class="btn" href="https://wa.me/375445457757?text=%D0%97%D0%B4%D1%80%D0%B0%D0%B2%D1%81%D1%82%D0%B2%D1%83%D0%B9%D1%82%D0%B5%2C%20%D0%90%D0%BB%D0%B5%D0%BA%D1%81%D0%B0%D0%BD%D0%B4%D1%80%21%20%D0%AF%20%D1%81%20%D1%81%D0%B0%D0%B9%D1%82%D0%B0%20ra-dar.club%20%E2%80%94%20%D1%85%D0%BE%D1%87%D1%83%20%D0%B7%D0%B0%D0%BF%D0%B8%D1%81%D0%B0%D1%82%D1%8C%D1%81%D1%8F%20%D0%BD%D0%B0%20%D0%BB%D0%B8%D1%87%D0%BD%D1%8B%D0%B9%20%D1%80%D0%B0%D0%B7%D0%B1%D0%BE%D1%80." target="_blank" rel="noopener">WhatsApp →</a></p></div>`
 el.querySelectorAll('[data-bci]').forEach(b=>b.onclick=()=>{BCI=+b.dataset.bci;render()})}

/* ================= ТЕСТЫ ================= */
function tTests(P,el){if(TQ){const t=D.TESTS.find(x=>x.id===TQ.id);
  if(TQ.i<t.q.length){const q=t.q[TQ.i];el.innerHTML=`<div class="card fade" style="max-width:640px"><div class="steps">${t.q.map((_,i)=>`<i class="${i<=TQ.i?'on':''}"></i>`).join('')}</div><div class="k">${t.ic} ${t.name} · ${TQ.i+1} из ${t.q.length}</div><h2 style="font-size:clamp(22px,3.4vw,32px);margin-top:8px">${esc(q[0])}</h2><div class="qopt">${q.slice(1).map((x,i)=>`<button data-a="${i}">${esc(x[0])}</button>`).join('')}</div><p><button class="btn sm" data-act="tq0">Отмена</button></p></div>`;
   el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{TQ.ans.push(q[1+ +b.dataset.a][1]);TQ.i++;render()});el.querySelector('[data-act=tq0]').onclick=()=>{TQ=null;render()};return}
  const r=D.testResult(t,TQ.ans);U.tests=U.tests||{};U.tests[t.id]={...r,at:Date.now()};TQ=null;save();confetti();
  el.innerHTML=`<div class="card fade" style="max-width:640px;text-align:center"><div class="k">${t.name} · результат</div><div style="margin:14px auto">${ring(r.p,150,'уровень')}</div><h2 style="font-size:30px">+${r.skills.length} ${r.skills.length===1?'навык':'навыка'} в карточку</h2><div class="chips" style="justify-content:center;margin:14px 0">${r.skills.map(s=>`<span class="skl">${esc(s)} <i>${'●'.repeat(r.lvl)}</i></span>`).join('')}</div><p class="mu">Навыки видны в профиле и участвуют в поиске связей. Люди смогут подтвердить их +1.</p><button class="btn pri" data-act="tback">К тестам</button></div>`;
  el.querySelector('[data-act=tback]').onclick=()=>render();return}
 const rg=LS.get('rg-hist',[]),rgl=rg[rg.length-1];
 el.innerHTML=`<div class="fade"><div class="k">Тесты · прокачка карточки</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 8px">Проходи тесты — получай навыки</h2><p class="mu" style="max-width:56ch;margin:0 0 18px">Каждый тест — 6 вопросов. Результат добавляет навыки в профиль, усиливает мэтчинг и двигает состояние от тени к свету.</p>
 <div class="g3">${D.TESTS.map(t=>{const r=(U.tests||{})[t.id];return `<div class="chc ${r?'act':''}"><div class="row"><span class="big" style="font-size:44px">${t.ic}</span><span class="sp"></span>${r?`<span class="chip on">${pct(r.p)}%</span>`:''}</div><h3 style="font-size:22px">${t.name}</h3><div class="chips">${t.skill.map((s,i)=>`<span class="chip ${r&&i<r.lvl?'ac':''}">${s}</span>`).join('')}</div><button class="btn sm ${r?'':'pri'}" data-t="${t.id}">${r?'Пройти заново':'Пройти · 1 мин'}</button></div>`}).join('')}
  <div class="chc"><div class="row"><span class="big" style="font-size:44px">✚</span><span class="sp"></span>${(U.tests||{}).rentgen?'<span class="chip on">в карточке</span>':''}</div><h3 style="font-size:22px">Рентген Ра</h3><p class="mu" style="margin:0">10 вопросов Александра: страхи, самосаботаж, ответственность. Можно с камерой.</p>
   <div class="row"><a class="btn sm pri" href="rentgen">Пройти</a>${rgl?'<button class="btn sm" data-act="rg">Добавить результат</button>':''}</div></div></div></div>`;
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{TQ={id:b.dataset.t,i:0,ans:[]};render()});
 const rb=el.querySelector('[data-act=rg]');if(rb)rb.onclick=()=>{const p=Math.max(0,Math.min(1,rgl.free||0)),lvl=p>=.74?3:p>=.45?2:1;U.tests.rentgen={p,lvl,skills:['Осознанность','Ответственность','Внутренняя свобода'].slice(0,lvl),at:Date.now()};save();toast('Рентген добавлен в карточку');render()}}

/* ================= ПУБЛИЧНАЯ СТРАНИЦА ?u=логин ================= */
async function vPublic(login){$('#tabsW').innerHTML='';app.innerHTML='<p class="mu">Загружаю профиль…</p>';const d=await S.api.user(login);
 if(!d){app.innerHTML=`<div class="card"><h2>Профиль не найден</h2><p class="mu">Возможно, он скрыт. <a href="cabinet">Узнай свой архетип →</a></p></div>`;return}
 const u=normU(d),P=U?person(U):(F.ds&&R.rd(F.ds)?{o:R.rd(F.ds)}:null);
 app.innerHTML=`<div class="fade" style="max-width:860px;margin:0 auto">${pview(u,{viewer:P,self:U&&U.login===u.login})}${P?'':`<div class="card" style="margin-top:16px;text-align:center"><b>Узнай ваше совпадение по дате рождения</b><p class="mu">Бесплатный разбор за минуту — и ты увидишь, какой у вас союз.</p><a class="btn pri" href="cabinet">Узнать свой код →</a></div>`}</div>`;bindPview(app,u)}

/* ---------- роутинг ---------- */
function nav(){const r=$('#navR');r.innerHTML=U?`<button class="bell" id="bell" aria-label="Уведомления">🔔<span id="bellN" class="badge" style="display:none">0</span></button><button class="btn sm" id="lo">Выйти</button>`:`<button class="btn sm" id="li">Войти</button>`;
 if(U){$('#lo').onclick=()=>{cleanup();S.logout();U=null;$('#tabsW').innerHTML='';F={step:'form'};render()};$('#bell').onclick=openNotifs;pollNotifs()}else $('#li').onclick=()=>setF({step:'login'})}
function render(){cleanup();nav();const pu=QS.get('u');if(pu)return vPublic(pu);if(U)return vCab();$('#tabsW').innerHTML='';
 if(F.step==='reading'&&R.rd(F.ds))vReading();else if(F.step==='reg'||F.step==='login')vAuth(F.step);else vForm();
 app.querySelectorAll('[data-act=reg]').forEach(b=>b.onclick=()=>setF({step:'reg'}));
 app.querySelectorAll('[data-act=login]').forEach(b=>b.onclick=e=>{e.preventDefault();setF({step:'login'})});
 app.querySelectorAll('[data-act=again]').forEach(b=>b.onclick=()=>setF({step:'form',quick:null,qa:[],qi:0}))}
(async()=>{await S.probe();U=await S.me();CFG=await S.api.config();await loadMkt();if(!U&&QS.get('d'))F={step:'form'};render();if(U&&QS.get('chat')){const c=QS.get('chat');history.replaceState(null,'',location.pathname);openChat(c,c)}setInterval(()=>pollNotifs(1),30000)})();
window.RAPP={get user(){return U}};
})();
