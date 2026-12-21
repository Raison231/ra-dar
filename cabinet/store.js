/* РаДар · хранилище аккаунтов.
   Адрес API берётся из ra-api.js (api.ra-dar.club, на localhost — 127.0.0.1:8787, или ?api=…).
   Если сервер с модулем кабинета (server/cabinet-api.js) отвечает — аккаунты, профили и поиск людей идут через него.
   Иначе — локальный режим: аккаунт живёт в этом браузере. */
(function(){
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const API=((window.RA&&window.RA.base)||'').replace(/\/$/,'');
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashPw(pw,salt){
 if(crypto.subtle){const k=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:120000,hash:'SHA-256'},k,256))}
 let h=0;for(const c of salt+pw)h=(h*31+c.charCodeAt(0))|0;return 'w'+h; // запасной вариант для старых браузеров
}
const salt=()=>hex(crypto.getRandomValues(new Uint8Array(12)));
const normLogin=l=>String(l||'').trim().toLowerCase();

let remote=false;
/* Есть токен аккаунта — значит, работаем с сервером, даже если первая проверка не успела: сеть могла мигнуть.
   Раньше в такой момент кабинет падал в локальный режим и просил войти заново. */
async function probe(){if(!API)return false;if(tokOf()){remote=true;return true}
 for(let i=0;i<3;i++){try{const ctl=new AbortController();setTimeout(()=>ctl.abort(),5000);const r=await fetch(API+'/api/cab/health',{cache:'no-store',signal:ctl.signal});remote=r.ok;if(r.ok)return true}catch(e){remote=false}await new Promise(r=>setTimeout(r,600*(i+1)))}return remote}
const tokOf=()=>((LS.get('ra-user',null)||{}).token||'')||LS.get('rc-token','');
const setTok=(t,u)=>{LS.set('rc-token',t);const cur=LS.get('ra-user',null);if(!cur||cur.token!==t)LS.set('ra-user',{token:t,user:{login:u&&u.login,name:u&&u.profile&&u.profile.name}})};
async function call(path,method,body){const t=tokOf();const r=await fetch(API+path,{method:method||'GET',headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:body?JSON.stringify(body):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||('Ошибка сервера '+r.status)),{status:r.status});return j}

const Local={
 async register(login,pw,data){login=normLogin(login);const U=LS.get('rc-users',{});if(U[login])throw new Error('Такой логин уже занят');
  const s=salt();U[login]={salt:s,hash:await hashPw(pw,s),data:{...data,login,created:Date.now()}};LS.set('rc-users',U);LS.set('rc-session',login);return U[login].data},
 async login(login,pw){login=normLogin(login);const U=LS.get('rc-users',{}),u=U[login];if(!u||u.hash!==await hashPw(pw,u.salt))throw new Error('Неверный логин или пароль');LS.set('rc-session',login);return u.data},
 async me(){const l=LS.get('rc-session','');const u=LS.get('rc-users',{})[l];return u?u.data:null},
 async save(data){const U=LS.get('rc-users',{});if(!U[data.login])return;U[data.login].data=data;LS.set('rc-users',U)},
 async people(){const U=LS.get('rc-users',{});return Object.values(U).map(u=>u.data).filter(d=>d.profile&&d.profile.public!==false)},
 logout(){LS.del('rc-session')}
};
const Remote={
 async register(login,pw,data){const j=await call('/api/cab/register','POST',{login:normLogin(login),password:pw,data});setTok(j.token,j.user);return j.user},
 async login(login,pw){const j=await call('/api/cab/login','POST',{login:normLogin(login),password:pw});setTok(j.token,j.user);return j.user},
 async me(){if(!tokOf())return null;
  for(let i=0;i<3;i++){try{const u=(await call('/api/cab/me')).user;LS.set('rc-cache',u);return u}catch(e){
   if(e.status===401){const ru=LS.get('ra-user',null),rc=LS.get('rc-token','');if(rc&&ru&&ru.token&&rc!==ru.token){LS.del('rc-token');continue}LS.del('rc-token');LS.del('ra-user');LS.del('rc-cache');return null}
   await new Promise(r=>setTimeout(r,700*(i+1)))}}
  const c=LS.get('rc-cache',null);return c},
 async save(data){LS.set('rc-cache',data);await call('/api/cab/me','PUT',{data})},
 async people(q){return (await call('/api/cab/people?q='+encodeURIComponent(q||''))).people},
 logout(){call('/api/cab/logout','POST').catch(()=>{});LS.del('rc-token');LS.del('ra-user');LS.del('rc-cache')}
};
const B=()=>(remote&&!(LS.get('rc-session','')&&!tokOf()))?Remote:Local; // локальный аккаунт остаётся локальным до выхода
const Store={get remote(){return B()===Remote},probe,
 register:(...a)=>B().register(...a),login:(...a)=>B().login(...a),
 me:()=>B().me(),save:d=>B().save(d),people:q=>B().people(q),
 logout:()=>B().logout(),LS};
/* дополнительные API: диалоги, комнаты, навыки, публичные профили, настройки Ра */
const localMsgs=()=>LS.get('rc-msgs',[]);
Store.api={
 async user(login){if(B()===Remote||remote){try{return (await call('/api/cab/u/'+encodeURIComponent(login))).user}catch(e){}}const u=LS.get('rc-users',{})[String(login).toLowerCase()];return u?{login,profile:u.data.profile,tests:u.data.tests,endorse:{},ch:[]}:null},
 async threads(){if(B()===Remote)return (await call('/api/cab/msgs')).threads;const me=LS.get('rc-session','');const th=new Map();localMsgs().filter(m=>m.from===me||m.to===me).reverse().forEach(m=>{const o=m.from===me?m.to:m.from;if(!th.has(o))th.set(o,{login:o,name:m.name||o,last:{at:m.at,text:m.text,kind:m.kind,mine:m.from===me},unread:0})});return[...th.values()]},
 async thread(login){if(B()===Remote)return (await call('/api/cab/msgs/'+encodeURIComponent(login))).msgs;const me=LS.get('rc-session','');return localMsgs().filter(m=>(m.from===me&&m.to===login)||(m.to===me&&m.from===login)).map(m=>({...m,mine:m.from===me}))},
 async send(to,text,kind,meta,name){if(B()===Remote)return call('/api/cab/msgs','POST',{to,text,kind:kind||'text',meta:meta||{}});const a=localMsgs();a.push({id:Date.now(),at:Date.now(),from:LS.get('rc-session',''),to,name,text,kind:kind||'text',meta:meta||{}});LS.set('rc-msgs',a.slice(-500));return{id:Date.now()}},
 async notifs(){if(B()===Remote)return call('/api/cab/notifs');return{unread:0,items:[]}},
 async endorse(to,skill){if(B()===Remote)return call('/api/cab/endorse','POST',{to,skill});throw new Error('Подтверждать навыки можно, когда аккаунт на сервере')},
 async rooms(){if(B()===Remote)return (await call('/api/cab/rooms')).rooms;return null},
 async poll(id,body){return call('/api/cab/rooms/'+id+'/poll','POST',body)},
 async roomMsg(id,text){return call('/api/cab/rooms/'+id+'/msg','POST',{text})},
 async signal(id,to,data){return call('/api/cab/rooms/'+id+'/signal','POST',{to,data})},
 async config(){try{if(API){const r=await fetch(API+'/api/cab/config');if(r.ok)return r.json()}}catch(e){}return{ra:{on:false}}}
};
window.RSTORE=Store;
})();
