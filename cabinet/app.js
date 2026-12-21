/* РаДар · воронка и личный кабинет */
(function(){
const R=window.RCORE,D=window.RDATA,S=window.RSTORE,LS=S.LS;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const app=$('#app'),root=document.documentElement;
const t0=LS.get('radar-theme','');if(t0)root.dataset.theme=t0;
$('#th').onclick=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';LS.set('radar-theme',root.dataset.theme)};
const RW={'зеркало':92,'резонанс':86,'порождение':80,'буст':74,'полярность':70,'поле':58,'двойник':62};
const AC='#FFB21A';
let U=null,TAB='profile',F=LS.get('rc-funnel',{step:'form'}),VD=null,TQ=null,PQ={q:'',look:'',cat:''};

/* ---------- утилиты ---------- */
const today0=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const dayIdx=start=>Math.round((today0()-pd(start))/864e5);
const pct=x=>Math.round(x*100);
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2200)};
let svT=null;const save=()=>{clearTimeout(svT);svT=setTimeout(()=>{if(U)S.save(U).catch(e=>toast(e.message))},350)};
const mask=i=>i&&i.addEventListener('input',()=>{let v=i.value.replace(/\D/g,'').slice(0,8);if(v.length>4)v=v.slice(0,2)+'.'+v.slice(2,4)+'.'+v.slice(4);else if(v.length>2)v=v.slice(0,2)+'.'+v.slice(2);i.value=v});
const ini=n=>esc((String(n||'?').trim()[0]||'?').toUpperCase());
function confetti(){const c=document.createElement('div');c.className='conf';const col=[AC,'#7CE0B0','#FF7A9A','#9FB7FF','#E8A2FF'];for(let i=0;i<70;i++){const p=document.createElement('i');p.style.left=Math.random()*100+'vw';p.style.background=col[i%5];p.style.animationDelay=Math.random()*.5+'s';p.style.animationDuration=1.2+Math.random()+'s';c.appendChild(p)}document.body.appendChild(c);setTimeout(()=>c.remove(),2600)}

/* ---------- модель человека ---------- */
const calc=p=>R.rd(p.ds);
function score(u){const parts=[];
 if(u.quick&&u.quick.score!=null)parts.push([u.quick.score,1]);
 const a=u.ch&&u.ch.active;if(a){const m=Object.values(a.marks||{});const ok=m.filter(x=>x===1).length;if(m.length>=3)parts.push([ok/m.length,2])}
 const h=(u.ch&&u.ch.hist)||[];if(h.length)parts.push([h.reduce((s,x)=>s+x.pct,0)/h.length,1]);
 const tv=Object.values(u.tests||{});if(tv.length)parts.push([tv.reduce((s,x)=>s+x.p,0)/tv.length,1]);
 if(!parts.length)return null;return parts.reduce((s,[v,w])=>s+v*w,0)/parts.reduce((s,[,w])=>s+w,0)}
function person(u){const o=calc(u.profile);if(!o)return null;const a=D.archOf(o,u.profile.g),sc=score(u),st=D.stateOf(sc);return{o,a,sc,st,psy:D.psyName(a,st)}}
function skillsOf(u,P){const out=[];P.a.base.light.t.forEach(t=>out.push([t,0,'природный']));
 Object.entries(u.tests||{}).forEach(([id,r])=>(r.skills||[]).forEach((s,i)=>out.push([s,r.lvl,id])));return out}
function completeness(u){const p=u.profile;const f=[p.name,p.ds,p.city,p.about,p.avatar,(p.biz||[]).length,(p.cases||[]).length,(p.look||[]).length,p.tg||p.ig,Object.keys(u.tests||{}).length,u.ch&&(u.ch.active||(u.ch.hist||[]).length)];return f.filter(Boolean).length/f.length}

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

/* ---------- КАБИНЕТ ---------- */
const TABS=[['profile','Профиль'],['ch','Челленджи'],['facets','Грани'],['tests','Тесты'],['people','Люди']];
function head(P){const p=U.profile,sk=skillsOf(U,P),cp=completeness(U);
 return `<section class="ph fade"><div class="av"><div style="${p.avatar?`background-image:url('${esc(p.avatar)}')`:''}">${p.avatar?'':ini(p.name)}</div><label title="Загрузить фото">+<input type="file" accept="image/*" id="avf" hidden></label></div>
 <div><div class="row" style="gap:8px"><h1 style="font-size:clamp(26px,4vw,40px)">${esc(p.name)}</h1>${stBadge(P.st)}</div>
  <div class="mu" style="font-weight:700;margin-top:4px">${esc(P.a.sym)} ${esc(P.a.name)}${P.a.master?' · '+esc(P.a.masterName):''} · <span style="color:var(--fg)">${esc(P.psy)}</span>${p.city?' · '+esc(p.city):''}</div>
  <div class="chips" style="margin-top:10px">${sk.slice(0,7).map(s=>`<span class="skl">${esc(s[0])}${s[1]?` <i>${'●'.repeat(s[1])}</i>`:''}</span>`).join('')}</div></div>
 ${ring(cp,104,'профиль')}</section>`}
function vCab(){const P=person(U);if(!P){U.profile.ds='';setF({step:'form'});return}
 if(U.profile.arch!==P.a.name){U.profile.arch=P.a.name;save()}
 $('#tabsW').innerHTML=`<div class="w"><nav class="tabs" aria-label="Кабинет">${TABS.map(t=>`<button data-tab="${t[0]}" class="${TAB===t[0]?'on':''}">${t[1]}</button>`).join('')}</nav></div>`;
 $('#tabsW').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{TAB=b.dataset.tab;TQ=null;render();scrollTo({top:0})});
 app.innerHTML=head(P)+`<div id="tc" style="margin-top:22px"></div>`;
 $('#avf').onchange=e=>avatar(e.target.files[0]);
 ({profile:tProfile,ch:tCh,facets:tFacets,tests:tTests,people:tPeople})[TAB](P,$('#tc'))}
function avatar(file){if(!file)return;const img=new Image(),rd=new FileReader();rd.onload=()=>{img.onload=()=>{const c=document.createElement('canvas'),s=192;c.width=c.height=s;const g=c.getContext('2d'),m=Math.min(img.width,img.height);g.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,s,s);U.profile.avatar=c.toDataURL('image/jpeg',.82);save();render()};img.src=rd.result};rd.readAsDataURL(file)}

/* --- Профиль --- */
function bizCard(b,i,kind,edit){return `<div class="biz">${edit?`<button class="x" data-del="${kind}:${i}" aria-label="Удалить">×</button>`:''}${b.cat?`<div class="ct">${esc(b.cat)}</div>`:''}<h3 style="margin:4px 0 6px">${esc(b.name||b.title)}</h3><p class="mu" style="margin:0">${esc(b.desc)}</p>${b.link?`<a href="${esc(/^https?:/.test(b.link)?b.link:'https://'+b.link)}" target="_blank" rel="noopener nofollow" style="font-size:14px;font-weight:700;color:var(--acT);display:inline-block;margin-top:8px">${esc(b.link.replace(/^https?:\/\//,''))} ↗</a>`:''}</div>`}
function tProfile(P,el){const p=U.profile,o=P.o;
 el.innerHTML=`<div class="g2 fade" style="align-items:start">
 <div class="card"><div class="k">О себе</div>
  <label class="f" for="pn">Имя</label><input id="pn" value="${esc(p.name)}">
  <label class="f" for="ph">Чем занимаешься — одной строкой</label><input id="ph" value="${esc(p.headline)}" placeholder="Например: делаю сайты и AI-ботов">
  <label class="f" for="pc">Город</label><input id="pc" value="${esc(p.city)}" placeholder="Батуми">
  <label class="f" for="pa">Рассказ о себе</label><textarea id="pa">${esc(p.about)}</textarea>
  <div class="g2"><div><label class="f" for="pt">Telegram</label><input id="pt" value="${esc(p.tg)}" placeholder="@username"></div><div><label class="f" for="pi">Instagram</label><input id="pi" value="${esc(p.ig)}" placeholder="@username"></div></div>
  <label class="f" for="po">Что могу дать людям</label><input id="po" value="${esc(p.offer)}" placeholder="Например: сайты, нетворкинг, недвижимость в Батуми">
  <label class="f">Кого ищу</label><div class="chips">${D.LOOK.map(l=>`<button class="chip ${(p.look||[]).includes(l)?'on':''}" data-look="${l}">${l}</button>`).join('')}</div>
  <label class="row" style="margin-top:16px;font-weight:700;cursor:pointer"><input type="checkbox" id="pp" ${p.public!==false?'checked':''} style="width:22px;min-height:22px"> Показывать профиль в поиске людей</label>
 </div>
 <div style="display:grid;gap:14px">
  <div class="card"><div class="row"><div class="k">Бизнес и дела</div><span class="sp"></span><button class="btn sm" data-add="biz">+ Добавить</button></div>
   <div style="display:grid;gap:10px;margin-top:12px">${(p.biz||[]).map((b,i)=>bizCard(b,i,'biz',1)).join('')||'<p class="mu" style="margin:0">Добавь своё дело — барбершоп, студию, IT, услугу. Его увидят люди в поиске.</p>'}</div></div>
  <div class="card"><div class="row"><div class="k">Кейсы и проекты</div><span class="sp"></span><button class="btn sm" data-add="cases">+ Кейс</button></div>
   <div style="display:grid;gap:10px;margin-top:12px">${(p.cases||[]).map((b,i)=>bizCard(b,i,'cases',1)).join('')||'<p class="mu" style="margin:0">Покажи, что уже сделал: проект, результат, ссылка.</p>'}</div></div>
  <div class="card"><div class="k">Как тебя видят в поиске</div><div style="margin-top:12px">${peopleCard({profile:p,_me:1},P,100)}</div></div>
 </div></div>
 <div class="ins"><b>Инсайт профиля:</b> людям с действием ${o.R} проще продавать так: ${esc(R.SELL20[o.R]||'')}. Напиши это в строке «чем занимаешься».</div>`;
 const bind=(id,k)=>{const i=$('#'+id);i.oninput=()=>{p[k]=i.value;save()};i.onchange=()=>render()};
 [['pn','name'],['ph','headline'],['pc','city'],['pa','about'],['pt','tg'],['pi','ig'],['po','offer']].forEach(x=>bind(...x));
 $('#pp').onchange=e=>{p.public=e.target.checked;save();render()};
 el.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{const L=new Set(p.look||[]);L.has(b.dataset.look)?L.delete(b.dataset.look):L.add(b.dataset.look);p.look=[...L];save();render()});
 el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const [k,i]=b.dataset.del.split(':');p[k].splice(+i,1);save();render()});
 el.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addItem(b.dataset.add))}
function addItem(kind){const biz=kind==='biz';const m=document.createElement('div');m.className='modal';
 m.innerHTML=`<div role="dialog" aria-modal="true" aria-label="${biz?'Новый бизнес':'Новый кейс'}"><h2 style="font-size:28px">${biz?'Твоё дело':'Кейс'}</h2>
 <label class="f" for="mn">${biz?'Название':'Что сделал'}</label><input id="mn" placeholder="${biz?'Например: Barber Black':'Например: сайт для ресторана ORTA'}">
 ${biz?`<label class="f" for="mc">Сфера</label><select id="mc">${D.BIZCAT.map(c=>`<option>${c}</option>`).join('')}</select>`:''}
 <label class="f" for="md">Описание</label><textarea id="md" placeholder="${biz?'Что делаешь, для кого, чем полезен':'Задача, результат, цифры'}"></textarea>
 <label class="f" for="ml">Ссылка</label><input id="ml" placeholder="сайт, Instagram или Telegram">
 <p class="err" id="me"></p><div class="row"><button class="btn" data-x>Отмена</button><span class="sp"></span><button class="btn pri" data-ok>Сохранить</button></div></div>`;
 document.body.appendChild(m);m.querySelector('#mn').focus();const close=()=>m.remove();
 m.onclick=e=>{if(e.target===m)close()};m.querySelector('[data-x]').onclick=close;
 m.querySelector('[data-ok]').onclick=()=>{const n=m.querySelector('#mn').value.trim();if(!n){m.querySelector('#me').textContent='Нужно название';return}
  const it={desc:m.querySelector('#md').value.trim(),link:m.querySelector('#ml').value.trim()};if(biz){it.name=n;it.cat=m.querySelector('#mc').value}else it.title=n;
  (U.profile[kind]=U.profile[kind]||[]).push(it);save();close();render();toast(biz?'Бизнес добавлен':'Кейс добавлен')}}

/* --- Челленджи --- */
function chStats(a){const len=a.len,di=Math.min(dayIdx(a.start),len-1),sp={};let ok=0,no=0,streak=0,byNum=[0,0];
 a.plan.forEach((day,d)=>day.forEach((id,i)=>{const t=D.TBY[id],m=a.marks[d+'-'+i];sp[t.s]=sp[t.s]||[0,0];if(d<=di)sp[t.s][1]++;if(m===1){ok++;sp[t.s][0]++}if(m===-1)no++;
  if(d<=di&&t.n.includes(a.L)){byNum[1]++;if(m===1)byNum[0]++}}));
 for(let d=di;d>=0;d--){const full=a.plan[d].every((_,i)=>a.marks[d+'-'+i]===1);if(full)streak++;else if(d!==di)break}
 const slots=(di+1)*3;return{ok,no,slots,di,streak,sp,byNum,p:slots?ok/slots:0,all:len*3}}
function patterns(a,st){const out=[],sp=Object.entries(st.sp).filter(([,v])=>v[1]>=2).map(([k,v])=>[k,v[0]/v[1]]).sort((x,y)=>y[1]-x[1]);
 if(sp.length>=2){out.push(`Лучше всего тебе даётся сфера <b>${D.SPH[sp[0][0]][0]}</b> (${pct(sp[0][1])}%). Это твой канал силы — начинай день с неё.`);
  const w=sp[sp.length-1];if(w[1]<.6)out.push(`Сфера <b>${D.SPH[w[0]][0]}</b> проседает (${pct(w[1])}%). Здесь живёт тень числа ${a.L} — маленький шаг в эту сторону даст больше всего.`)}
 if(st.byNum[1]>=2)out.push(`Задания, которые резонируют с твоим числом сознания ${a.L}, ты выполняешь на <b>${pct(st.byNum[0]/st.byNum[1])}%</b>.`);
 if(st.streak>=2)out.push(`Серия <b>${st.streak} дн.</b> подряд без пропусков. На 3-й день привычка закрепляется, на 7-й — становится ритмом, на 21-й — частью тебя.`);
 if(st.no>=3&&st.no>st.ok)out.push('Минусов больше плюсов — это честно и это данные. Сократи план до одного задания в день и вернись к трём через неделю.');
 if(!out.length)out.push('Отмечай задания плюсом или минусом — через пару дней здесь появятся закономерности по твоим сферам и числам.');return out}
function tCh(P,el){const ch=U.ch=U.ch||{active:null,hist:[]},a=ch.active;
 if(a&&dayIdx(a.start)>=a.len){const st=chStats(a);ch.hist.push({len:a.len,name:D.CH[a.len].name,start:a.start,pct:st.ok/st.all});ch.active=null;save();confetti();toast('Челлендж завершён!');return tCh(P,el)}
 const cards=[3,7,21].map(n=>{const c=D.CH[n],on=a&&a.len===n,done=(ch.hist||[]).filter(h=>h.len===n).length;
  return `<div class="chc ${on?'act':''}"><div class="row"><span class="big">${n}</span><span class="sp"></span>${on?'<span class="chip on">идёт</span>':done?`<span class="chip ac">пройден ×${done}</span>`:''}</div><h3 style="font-size:22px">${c.name}</h3><p class="mu" style="margin:0">${c.sub}</p><p style="margin:0;font-size:14px">${n*3} заданий под твои числа ${P.o.L}·${P.o.R}·${P.o.B}·${P.o.top}</p>
  <button class="btn ${on?'':'pri'} sm" data-join="${n}" ${on?'disabled':''}>${on?'Ты в челлендже':a?'Сменить на этот':'Вступить'}</button></div>`}).join('');
 if(!a){el.innerHTML=`<div class="fade"><div class="k">Челленджи РаДар</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 8px">Выбери свой ритм</h2><p class="mu" style="max-width:56ch;margin:0 0 18px">Каждый день — три задания из разных граней: тело, тишина, связи, добро, деньги, дело. Подобраны под твои числа. Отмечай <b style="color:var(--ok)">+</b> сделал или <b style="color:var(--no)">−</b> не сделал.</p><div class="g3">${cards}</div>${histHtml(ch)}</div>`;bindJoin(el,P);return}
 const st=chStats(a);if(VD==null||VD>st.di)VD=st.di;const d=VD,c=D.CH[a.len];
 const segs=[...Array(a.len)].map((_,k)=>{const n=a.plan[k].filter((_,i)=>a.marks[k+'-'+i]===1).length,m=a.plan[k].filter((_,i)=>a.marks[k+'-'+i]===-1).length;return{n,m,fut:k>st.di}});
 const R0=104,C0=130,seg=2*Math.PI/a.len;let arcs='';segs.forEach((s,k)=>{const a0=-Math.PI/2+k*seg+.03,a1=a0+seg-.06,col=s.fut?'currentColor':s.n===3?'#7CE0B0':s.n?AC:s.m?'#FF6B5A':'currentColor',op=s.fut?.08:s.n||s.m?1:.2,
  big=a1-a0>Math.PI?1:0,p=(r,g)=>`${C0+Math.cos(g)*r} ${C0+Math.sin(g)*r}`;arcs+=`<path d="M${p(R0,a0)}A${R0} ${R0} 0 ${big} 1 ${p(R0,a1)}" stroke="${col}" stroke-opacity="${op}" stroke-width="${k===d?22:16}" fill="none" style="cursor:pointer" data-day="${k}"><title>День ${k+1}</title></path>`});
 const insPool=D.INS[D.TBY[a.plan[d][1]].s]||D.INS.still,ins=insPool[(d+a.seed)%insPool.length];
 el.innerHTML=`<div class="fade">
 <div class="row" style="margin-bottom:14px"><div><div class="k">${c.name} · ${a.len} дней</div><h2 style="font-size:clamp(26px,4vw,40px);margin-top:4px">День ${d+1} · ${esc(c.themes[d])}</h2></div><span class="sp"></span><button class="btn sm" data-act="quit">Выйти из челленджа</button></div>
 <div class="dnav" role="tablist">${segs.map((s,k)=>`<button data-day="${k}" class="${k===d?'cur':''} ${s.fut?'fut':s.n===3?'full':s.n?'part':''}" ${s.fut?'disabled':''} aria-label="День ${k+1}">${k+1}<small>${s.fut?'':s.n+'/3'}</small></button>`).join('')}</div>
 <div class="day">
  <div class="card" style="display:grid;place-items:center;gap:10px"><svg viewBox="0 0 260 260" width="100%" style="max-width:300px" role="img" aria-label="Прогресс по дням">${arcs}<text x="130" y="118" text-anchor="middle" font-family="JetBrains Mono,ui-monospace,monospace" font-weight="800" font-size="46" fill="currentColor">${pct(st.p)}%</text><text x="130" y="150" text-anchor="middle" font-family="Manrope,system-ui,sans-serif" font-weight="700" font-size="12" fill="currentColor" fill-opacity=".6">выполнено · день ${st.di+1}/${a.len}</text></svg>
   <div class="chips" style="justify-content:center"><span class="chip"><i style="width:10px;height:10px;border-radius:3px;background:#7CE0B0;display:inline-block"></i>3/3</span><span class="chip"><i style="width:10px;height:10px;border-radius:3px;background:${AC};display:inline-block"></i>частично</span><span class="chip"><i style="width:10px;height:10px;border-radius:3px;background:#FF6B5A;display:inline-block"></i>пропуск</span></div></div>
  <div style="display:grid;gap:10px;align-content:start">${a.plan[d].map((id,i)=>{const t=D.TBY[id],m=a.marks[d+'-'+i],sp=D.SPH[t.s],res=t.n.includes(P.o.L);
   return `<div class="task ${m===1?'ok':m===-1?'no':''}"><i class="sd" style="background:${sp[1]}"></i><div><small>${sp[0]}${res?' · резонирует с твоим кодом':''}</small><p>${esc(t.t)}</p></div><div class="pm"><button class="p ${m===1?'on':''}" data-mk="${d}-${i}:1" aria-label="Сделал">+</button><button class="m ${m===-1?'on':''}" data-mk="${d}-${i}:-1" aria-label="Не сделал">−</button></div></div>`}).join('')}
   <div class="ins" style="margin-top:2px"><b>Инсайт дня:</b> ${esc(ins)}</div></div>
 </div>
 <div class="stats" style="margin-top:16px"><div><b>${st.ok}</b><span>плюсов</span></div><div><b>${st.no}</b><span>минусов</span></div><div><b>${st.streak}</b><span>дней подряд 3/3</span></div><div><b>${a.len-st.di-1}</b><span>дней до финиша</span></div></div>
 <div class="g2" style="margin-top:16px;align-items:start"><div class="card"><div class="k">Сферы</div><div style="margin-top:10px">${Object.entries(st.sp).sort((x,y)=>y[1][1]-x[1][1]).map(([k,v])=>`<div class="sb"><span>${D.SPH[k][0]}</span><div class="bar"><i style="width:${v[1]?pct(v[0]/v[1]):0}%;background:${D.SPH[k][1]}"></i></div><em>${v[0]}/${v[1]}</em></div>`).join('')}</div></div>
  <div class="card"><div class="k">Закономерности</div>${patterns({...a,L:P.o.L},st).map(x=>`<div class="ins">${x}</div>`).join('')}</div></div>
 <h3 style="font-size:22px;margin:28px 0 12px">Другие челленджи</h3><div class="g3">${cards}</div>${histHtml(ch)}</div>`;
 el.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{const k=+b.dataset.day;if(k<=st.di){VD=k;render()}}));
 el.querySelectorAll('[data-mk]').forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.mk.split(':');const cur=a.marks[k];if(cur===+v)delete a.marks[k];else a.marks[k]=+v;
  const dd=+k.split('-')[0];save();if(+v===1&&a.plan[dd].every((_,i)=>a.marks[dd+'-'+i]===1)){confetti();toast('День закрыт 3/3 ✦')}render()});
 el.querySelector('[data-act=quit]').onclick=()=>{if(confirm('Выйти из челленджа? Прогресс этого челленджа удалится.')){ch.active=null;VD=null;save();render()}};
 bindJoin(el,P)}
function histHtml(ch){const h=ch.hist||[];return h.length?`<div class="card" style="margin-top:16px"><div class="k">Пройдено</div>${h.slice(-6).reverse().map(x=>`<div class="sb"><span>${x.len} дн.</span><div class="bar"><i style="width:${pct(x.pct)}%"></i></div><em>${pct(x.pct)}%</em></div>`).join('')}</div>`:''}
function bindJoin(el,P){el.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>{const n=+b.dataset.join;if(U.ch.active&&!confirm('Сменить челлендж? Текущий прогресс удалится.'))return;
 const seed=(Date.now()%100000)+n;U.ch.active={len:n,start:iso(today0()),seed,plan:D.buildPlan(P.o,n,seed),marks:{}};VD=0;save();render();toast(`Челлендж ${n} дней начался`)})}

/* --- Грани --- */
function tFacets(P,el){const o=P.o,py=R.persYear(o),y=R.YEAR[py],rec=R.REC[o.L]||{},biz=R.BIZ20[o.R]||[],src=P.a.ms||P.a.base;
 const num={L:o.L,R:o.R,B:o.B,top:o.top};
 el.innerHTML=`<div class="fade"><div class="k">Профессиональный разбор</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 18px">12 граней твоего кода</h2>
 <div class="g3">${D.FACETS.map(([n,i,k])=>`<div class="facet"><div class="k">${n} · ${num[k]}</div><p>${esc((R.F18[num[k]]||[])[i]||'')}</p></div>`).join('')}</div>
 <div class="g2" style="margin-top:16px">
  <div class="card blk"><div class="k">Психотип · три состояния</div>${D.STATES.map(s=>`<div style="margin-top:12px">${stBadge(s[0])} <b>${esc(src[s[0]][P.a.g])}</b>${s[0]===P.st?' <span class="mu">← сейчас</span>':''}<p style="margin:4px 0 0">${esc(src[s[0]].d)}</p></div>`).join('')}</div>
  <div class="card blk"><div class="k">Год ${new Date().getFullYear()} · личный год ${py}</div><h3 style="margin-top:6px">${esc(y[0])}</h3><p>${esc(y[1])}</p><div class="ins"><b>Чего избегать:</b> ${esc(y[2])}</div>
   <div class="k" style="margin-top:18px">Бизнес под твоё действие ${o.R}</div><h3 style="margin-top:6px">${esc(biz[0]||'')}</h3><p>Сила: ${esc(biz[1]||'')}. Как расти: ${esc(biz[2]||'')}. Риск: ${esc(biz[3]||'')}.</p>
   <div class="k" style="margin-top:18px">Где работать</div><p>${esc(R.WORK19[o.R]||'')}</p></div>
 </div>
 <div class="g2" style="margin-top:16px">${[['deep','Глубина'],['money','Деньги'],['love','Любовь'],['energy','Энергия'],['grow','Рост']].filter(x=>rec[x[0]]).map(([k,n])=>`<div class="card blk"><div class="k">${n} · сознание ${o.L}</div><p style="margin-top:6px;color:var(--fg)">${esc(rec[k])}</p></div>`).join('')}</div>
 <div class="ins"><b>Как с тобой говорить:</b> ${esc(R.TALK19[o.top]||'')}. <b>Что ты даёшь людям:</b> ${esc(R.GIVE19[o.L]||'')}.</div>
 <p class="row" style="margin-top:18px"><a class="btn" href="index.html#calc">Полная матрица на главной</a><a class="btn" href="https://t.me/radar_cena" target="_blank" rel="noopener">Личный разбор у Александра →</a></p></div>`}

/* --- Тесты --- */
function tTests(P,el){if(TQ){const t=D.TESTS.find(x=>x.id===TQ.id);
  if(TQ.i<t.q.length){const q=t.q[TQ.i];el.innerHTML=`<div class="card fade" style="max-width:640px"><div class="steps">${t.q.map((_,i)=>`<i class="${i<=TQ.i?'on':''}"></i>`).join('')}</div><div class="k">${t.ic} ${t.name} · ${TQ.i+1} из ${t.q.length}</div><h2 style="font-size:clamp(22px,3.4vw,32px);margin-top:8px">${esc(q[0])}</h2><div class="qopt">${q.slice(1).map((x,i)=>`<button data-a="${i}">${esc(x[0])}</button>`).join('')}</div><p><button class="btn sm" data-act="tq0">Отмена</button></p></div>`;
   el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{TQ.ans.push(q[1+ +b.dataset.a][1]);TQ.i++;render()});el.querySelector('[data-act=tq0]').onclick=()=>{TQ=null;render()};return}
  const r=D.testResult(t,TQ.ans);U.tests=U.tests||{};U.tests[t.id]={...r,at:Date.now()};TQ=null;save();confetti();
  el.innerHTML=`<div class="card fade" style="max-width:640px;text-align:center"><div class="k">${t.name} · результат</div><div style="margin:14px auto">${ring(r.p,150,'уровень')}</div><h2 style="font-size:30px">+${r.skills.length} ${r.skills.length===1?'навык':'навыка'} в карточку</h2><div class="chips" style="justify-content:center;margin:14px 0">${r.skills.map(s=>`<span class="skl">${esc(s)} <i>${'●'.repeat(r.lvl)}</i></span>`).join('')}</div><p class="mu">Навыки видны в профиле и участвуют в поиске людей: тебя найдут по ним, а ты — тех, кто дополняет.</p><button class="btn pri" data-act="tback">К тестам</button></div>`;
  el.querySelector('[data-act=tback]').onclick=()=>render();return}
 const rg=LS.get('rg-hist',[]),rgl=rg[rg.length-1];
 el.innerHTML=`<div class="fade"><div class="k">Тесты · прокачка карточки</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 8px">Проходи тесты — получай навыки</h2><p class="mu" style="max-width:56ch;margin:0 0 18px">Каждый тест — 6 вопросов. Результат добавляет навыки в профиль и двигает твоё состояние от тени к свету.</p>
 <div class="g3">${D.TESTS.map(t=>{const r=(U.tests||{})[t.id];return `<div class="chc ${r?'act':''}"><div class="row"><span class="big" style="font-size:44px">${t.ic}</span><span class="sp"></span>${r?`<span class="chip on">${pct(r.p)}%</span>`:''}</div><h3 style="font-size:22px">${t.name}</h3><div class="chips">${t.skill.map((s,i)=>`<span class="chip ${r&&i<r.lvl?'ac':''}">${s}</span>`).join('')}</div><button class="btn sm ${r?'':'pri'}" data-t="${t.id}">${r?'Пройти заново':'Пройти · 1 мин'}</button></div>`}).join('')}
  <div class="chc"><div class="row"><span class="big" style="font-size:44px">✚</span><span class="sp"></span>${(U.tests||{}).rentgen?'<span class="chip on">в карточке</span>':''}</div><h3 style="font-size:22px">Рентген Ра</h3><p class="mu" style="margin:0">10 вопросов Александра: страхи, самосаботаж, ответственность. Можно с камерой.</p>
   <div class="row"><a class="btn sm pri" href="rentgen.html">Пройти</a>${rgl?'<button class="btn sm" data-act="rg">Добавить результат</button>':''}</div></div></div></div>`;
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{TQ={id:b.dataset.t,i:0,ans:[]};render()});
 const rb=el.querySelector('[data-act=rg]');if(rb)rb.onclick=()=>{const p=Math.max(0,Math.min(1,rgl.free||0)),lvl=p>=.74?3:p>=.45?2:1;U.tests.rentgen={p,lvl,skills:['Осознанность','Ответственность','Внутренняя свобода'].slice(0,lvl),at:Date.now()};save();toast('Рентген добавлен в карточку');render()}}

/* --- Люди --- */
const DEMO=[
 {name:'Анна',ds:'05.06.1994',g:'f',city:'Тбилиси',headline:'Дизайн интерьеров',biz:[{name:'Studio Forma',cat:'Дизайн',desc:'Интерьеры квартир под сдачу и для себя'}],look:['Клиентов','Партнёров'],offer:'дизайн, визуализация'},
 {name:'Давид',ds:'17.11.1988',g:'m',city:'Батуми',headline:'Барбершоп и школа барберов',biz:[{name:'Black Fade',cat:'Красота и барбершоп',desc:'Два барбершопа и обучение'}],look:['Инвестора','Команду'],offer:'бизнес в сфере услуг'},
 {name:'Мария',ds:'29.02.1992',g:'f',city:'Алматы',headline:'Психолог, коуч',biz:[{name:'Тишина внутри',cat:'Психология и коучинг',desc:'Сессии и групповые программы'}],look:['Клиентов','Друзей'],offer:'консультации, ретриты'},
 {name:'Тимур',ds:'08.08.1990',g:'m',city:'Дубай',headline:'Делаю сайты и AI-ботов',biz:[{name:'Nova Dev',cat:'IT и сайты',desc:'Сайты, CRM, Telegram-боты'}],look:['Проект','Партнёров'],offer:'разработка, автоматизация'},
 {name:'Лейла',ds:'21.03.1996',g:'f',city:'Батуми',headline:'Маркетинг и контент',biz:[{name:'Leila Media',cat:'Маркетинг',desc:'Reels, запуски, продвижение'}],look:['Клиентов','Наставника'],offer:'контент, SMM'},
 {name:'Артём',ds:'13.07.1985',g:'m',city:'Батуми',headline:'Недвижимость Аджарии',biz:[{name:'Adjara Estate',cat:'Недвижимость',desc:'Подбор и сопровождение сделок'}],look:['Партнёров','Инвестора'],offer:'недвижимость, сделки'}
].map(p=>({profile:{...p,public:true},_demo:1}));
function matchOf(me,other){const a=me.o,b=R.rd(other.profile.ds);if(!b)return 0;const rel=(x,y)=>RW[R.rel17(x,y)[0]]||60;
 const nums=(rel(a.L,b.L)+rel(a.top,b.top)+rel(a.R,b.R))/3,ml=new Set(U.profile.look||[]),ol=other.profile.look||[];
 const tags=ol.filter(x=>ml.has(x)).length*4+((U.profile.biz||[]).some(x=>(other.profile.biz||[]).some(y=>y.cat===x.cat))?4:0);
 return Math.min(99,Math.round(nums*.9+tags))}
function peopleCard(u,P,m){const p=u.profile,o=R.rd(p.ds),a=o?D.archOf(o,p.g):null;
 return `<div class="pc" ${u._me?'':`data-pi="${esc(u._i)}"`} tabindex="${u._me?-1:0}"><div class="top"><div class="mini" style="${p.avatar?`background-image:url('${esc(p.avatar)}')`:''}">${p.avatar?'':ini(p.name)}</div><div><b style="font-size:17px">${esc(p.name)}</b> ${u._demo?'<span class="demo">пример</span>':''}<div class="mu" style="font-size:13px;font-weight:700">${a?esc(a.sym+' '+a.name):''}${p.city?' · '+esc(p.city):''}</div></div>${u._me?'':`<div class="mt"><b>${m}%</b><small>совпадение</small></div>`}</div>
 ${p.headline?`<div style="font-weight:700">${esc(p.headline)}</div>`:''}<div class="chips">${(p.biz||[]).slice(0,2).map(b=>`<span class="chip ac">${esc(b.name)}</span>`).join('')}${(p.look||[]).slice(0,3).map(l=>`<span class="chip">ищет: ${esc(l)}</span>`).join('')}</div>
 ${o?`<div class="num mu" style="font-size:13px">${o.L} · ${o.R} · ${o.B} · ${o.top}</div>`:''}</div>`}
async function tPeople(P,el){el.innerHTML=`<div class="fade"><div class="k">Люди · нетворкинг по коду</div><h2 style="font-size:clamp(28px,4.4vw,48px);margin:6px 0 8px">Найди своих</h2><p class="mu" style="max-width:58ch;margin:0 0 16px">Совпадение считается по четырём числам РаДар, по тому, кого вы ищете, и по сферам бизнеса. Чем полнее профиль — тем точнее поиск.</p>
 <div class="row"><input id="sq" placeholder="Имя, город, бизнес, навык" value="${esc(PQ.q)}" style="flex:1 1 260px"><select id="scat" style="flex:0 1 220px"><option value="">Все сферы</option>${D.BIZCAT.map(c=>`<option ${PQ.cat===c?'selected':''}>${c}</option>`).join('')}</select></div>
 <div class="chips" style="margin:12px 0 16px"><button class="chip ${PQ.look?'':'on'}" data-pl="">Все</button>${D.LOOK.map(l=>`<button class="chip ${PQ.look===l?'on':''}" data-pl="${l}">Ищет: ${l}</button>`).join('')}</div>
 <div id="pl" class="g3"><p class="mu">Загружаю…</p></div></div>`;
 let list=[];try{list=(await S.people(PQ.q)).filter(u=>u.login!==U.login)}catch(e){toast(e.message)}
 if(!S.remote)list=list.concat(DEMO);
 const q=PQ.q.toLowerCase();list=list.map((u,i)=>({...u,_i:i,_m:matchOf(P,u)})).filter(u=>{const p=u.profile,hay=[p.name,p.city,p.headline,p.offer,p.about,...(p.biz||[]).map(b=>b.name+' '+b.cat+' '+b.desc)].join(' ').toLowerCase();
  return (!q||hay.includes(q))&&(!PQ.look||(p.look||[]).includes(PQ.look))&&(!PQ.cat||(p.biz||[]).some(b=>b.cat===PQ.cat))}).sort((a,b)=>b._m-a._m);
 const pl=$('#pl');pl.innerHTML=list.map(u=>peopleCard(u,P,u._m)).join('')||'<p class="mu">Никого не нашлось — попробуй убрать фильтр.</p>';
 const sq=$('#sq');let tm;sq.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{PQ.q=sq.value;render();const n=$('#sq');n.focus();n.setSelectionRange(n.value.length,n.value.length)},350)};
 $('#scat').onchange=e=>{PQ.cat=e.target.value;render()};
 el.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{PQ.look=b.dataset.pl;render()});
 pl.querySelectorAll('[data-pi]').forEach(c=>{const open=()=>openPerson(list.find(u=>String(u._i)===c.dataset.pi),P);c.onclick=open;c.onkeydown=e=>{if(e.key==='Enter')open()}})}
function openPerson(u,P){const p=u.profile,o=R.rd(p.ds),a=D.archOf(o,p.g),rel=R.rel17(P.o.L,o.L),rt=R.REL23[rel[0]]||[];const m=document.createElement('div');m.className='modal';
 const tg=(p.tg||'').replace(/^@/,''),ig=(p.ig||'').replace(/^@/,'');
 m.innerHTML=`<div role="dialog" aria-modal="true" aria-label="Профиль ${esc(p.name)}"><div class="row"><div class="mini" style="width:64px;height:64px;border-radius:50%;border:2px solid var(--ac);display:grid;place-items:center;font:800 24px var(--ui);background:var(--bg2) center/cover;${p.avatar?`background-image:url('${esc(p.avatar)}')`:''}">${p.avatar?'':ini(p.name)}</div><div><h2 style="font-size:28px">${esc(p.name)} ${u._demo?'<span class="demo">пример</span>':''}</h2><div class="mu" style="font-weight:700">${esc(a.sym+' '+a.name)}${a.master?' · '+esc(a.masterName):''}${p.city?' · '+esc(p.city):''}</div></div><span class="sp"></span><div class="mt"><b>${u._m}%</b><small>совпадение</small></div></div>
 ${p.headline?`<p style="font-weight:800;font-size:18px;margin:14px 0 4px">${esc(p.headline)}</p>`:''}${p.about?`<p class="mu" style="margin:4px 0">${esc(p.about)}</p>`:''}
 <div class="n4">${['сознание','действие','реализация','суть'].map((n,i)=>`<div><b>${o.v[i]}</b><span>${n}</span></div>`).join('')}</div>
 <div class="ins"><b>Ваша связь — «${esc(rel[0])}»:</b> ${esc(rel[1])}. ${esc(rt[0]||'')}</div>
 ${(p.biz||[]).length?`<div class="k" style="margin-top:16px">Бизнес</div><div style="display:grid;gap:8px;margin-top:8px">${p.biz.map((b,i)=>bizCard(b,i,'biz',0)).join('')}</div>`:''}
 ${(p.cases||[]).length?`<div class="k" style="margin-top:16px">Кейсы</div><div style="display:grid;gap:8px;margin-top:8px">${p.cases.map((b,i)=>bizCard(b,i,'cases',0)).join('')}</div>`:''}
 ${(p.look||[]).length?`<div class="k" style="margin-top:16px">Ищет</div><div class="chips" style="margin-top:8px">${p.look.map(l=>`<span class="chip">${esc(l)}</span>`).join('')}</div>`:''}
 <div class="row" style="margin-top:18px">${tg?`<a class="btn pri" href="https://t.me/${esc(tg)}" target="_blank" rel="noopener">Написать в Telegram</a>`:''}${ig?`<a class="btn" href="https://instagram.com/${esc(ig)}" target="_blank" rel="noopener">Instagram</a>`:''}<span class="sp"></span><button class="btn" data-x>Закрыть</button></div></div>`;
 document.body.appendChild(m);m.onclick=e=>{if(e.target===m||e.target.hasAttribute('data-x'))m.remove()}}

/* ---------- роутинг ---------- */
function nav(){const r=$('#navR');r.innerHTML=U?`<button class="btn sm" id="lo">Выйти</button>`:`<button class="btn sm" id="li">Войти</button>`;
 if(U)$('#lo').onclick=()=>{S.logout();U=null;$('#tabsW').innerHTML='';F={step:'form'};render()};else $('#li').onclick=()=>setF({step:'login'})}
function render(){nav();if(U)return vCab();$('#tabsW').innerHTML='';
 if(F.step==='reading'&&R.rd(F.ds))vReading();else if(F.step==='reg'||F.step==='login')vAuth(F.step);else vForm();
 app.querySelectorAll('[data-act=reg]').forEach(b=>b.onclick=()=>setF({step:'reg'}));
 app.querySelectorAll('[data-act=login]').forEach(b=>b.onclick=e=>{e.preventDefault();setF({step:'login'})});
 app.querySelectorAll('[data-act=again]').forEach(b=>b.onclick=()=>setF({step:'form',quick:null,qa:[],qi:0}))}
(async()=>{await S.probe();U=await S.me();if(!U&&new URLSearchParams(location.search).get('d'))F={step:'form'};render()})();
window.RAPP={get user(){return U}};
})();
