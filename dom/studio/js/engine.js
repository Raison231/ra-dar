// Рендер ролика: кадр в момент t полностью определяется проектом, поэтому превью и экспорт совпадают.
import * as T from 'three';
import {build,MATS,PHASES,TYPES} from './houses.js';
import {real,drawReal} from './real/scene.js';
export {real};

export const FORMATS={'9:16':[1080,1920],'4:5':[1080,1350],'1:1':[1080,1080],'16:9':[1920,1080]};
export const SHOTS={real:'Реалистичная сцена, движок 2.1',hero:'Дом в кадре',sketch:'Эскиз → модель',params:'Ввод параметров',cad:'Модель собирается',joint:'Узел крупно, лупа',nest:'Раскладка на листы',build:'Сборка',explode:'Разбор на детали',drawing:'Чертёж',spec:'Спецификация',saw:'Раскрой на лесопилке',variants:'Перебор вариантов',media:'Своё фото или видео',title:'Титр'};
export const CAMS={orbit:'Облёт',push:'Наезд',pull:'Отъезд',crane:'Кран вверх',low:'Низкая точка',top:'Сверху',still:'Статика',fly:'Пролёт рядом'};
export const MOODS={day:'День',sunset:'Закат',night:'Ночь',snow:'Зима',clean:'Студия'};
export const TRANS={cut:'Склейка',flash:'Вспышка',whip:'Рывок',zoom:'Зум'};
export const LAYOUTS={split:'Экран + спикер снизу',full:'На весь кадр',pip:'Спикер в круге'};
export const CAPS={karaoke:'Цветное слово',pill:'Слово в плашке',big:'Крупно по центру',plate:'Плашка',none:'Без субтитров'};
export const FONTS={'Unbounded':800,'Onest':800,'Oswald':700,'Russo One':400};
const ENV={day:{s:['#5fa6d8','#cfe6ee'],g:'#7f9a5b',f:'#cfe3e6',sun:'#fff3da',i:3,hemi:1.5,p:[8,14,9],tree:'#3f6240'},
  sunset:{s:['#4b5a94','#f4a27a'],g:'#93a86c',f:'#e9a886',sun:'#ffb46b',i:3.4,hemi:1,p:[-12,5,8],tree:'#3a4a3d'},
  night:{s:['#070d22','#26365f'],g:'#26332f',f:'#1c2948',sun:'#9db8ff',i:1.1,hemi:.55,p:[-7,12,6],tree:'#14211f',lit:1},
  snow:{s:['#a9bccb','#eef3f5'],g:'#eef2f4',f:'#e6edf0',sun:'#fff',i:2.2,hemi:1.7,p:[9,10,7],tree:'#5c7873'},
  clean:{s:['#dfe5e8','#f7f8f8'],g:'#eceeee',f:'#f3f5f5',sun:'#fff',i:2.4,hemi:1.9,p:[7,13,8]}};
export const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x),out=x=>x<=0?0:x>=1?1:1-(1-x)**3,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const rnd=s=>{let a=s*7919+13;return()=>((a=(a*1103515245+12345)&0x7fffffff)/0x7fffffff)};
const W3={деталей:['деталь','детали'],листов:['лист','листа'],заготовок:['заготовка','заготовки'],метров:['метр','метра'],метра:['метр','метра','метров']};
export const fill=(s,h)=>{const st=h?.stats;return String(s||'').replace(/\{(\w+)\}/g,(m,k)=>({n:0,parts:st?.parts,kinds:st?.kinds,area:st?.area,wood:String(st?.wood).replace('.',','),boards:st?.boards,waste:st?.waste,sheets:st?.sheets.length,struts:st?.struts,hubs:st?.hubs,diam:String(h?.p.W).replace('.',','),len:String(h?.p.L).replace('.',','),ply:h?.p.ply,name:TYPES[h?.p.type]?.n.toLowerCase(),types:Object.keys(TYPES).length}[k]??m)).replace(/(\d+)(,\d+)? (деталей|листов|заготовок|метров|метра)(?![а-яё])/g,(m,n,f,w)=>n+(f||'')+' '+(f&&/^метр/.test(w)?'метра':plural(n,W3[w][0],W3[w][1],W3[w][2]||w)))};

export function sceneDur(sc,voice){return Math.max(+sc.dur||3,voice?voice.dur+.45:0)}
export function timeline(P,voices={}){let t=0;const a=P.scenes.map(sc=>{const d=sceneDur(sc,voices[sc.id]),r={sc,t0:t,d};t+=d;return r});a.total=t;return a}

export class Engine{
  constructor(canvas){
    this.cv=canvas;this.x=canvas.getContext('2d');this.gl=document.createElement('canvas');
    this.r=new T.WebGLRenderer({canvas:this.gl,antialias:true,preserveDrawingBuffer:true,alpha:true});
    this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFShadowMap;this.r.toneMapping=T.ACESFilmicToneMapping;this.r.toneMappingExposure=1.05;
    this.cache=new Map();this.models=new Map();this.media=new Map();
    const s=this.scene=new T.Scene();this.cam=new T.PerspectiveCamera(34,1,.1,400);this.ortho=new T.OrthographicCamera(-1,1,1,-1,.1,200);
    this.sun=new T.DirectionalLight('#fff',3);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.5,far:60});this.sun.shadow.bias=-.0006;this.sun.shadow.normalBias=.03;
    this.hemi=new T.HemisphereLight('#fff','#7a7a68',1.4);this.lamp=new T.PointLight('#ffc27a',0,14,1.6);
    this.ground=new T.Mesh(new T.CircleGeometry(160,48).rotateX(-Math.PI/2),new T.MeshStandardMaterial({roughness:1}));this.ground.receiveShadow=true;this.ground.position.y=-.76;
    this.grid=new T.GridHelper(40,40,'#55617f','#3f4961');this.grid.position.y=-.75;
    const R=rnd(5),n=130;this.trees=new T.InstancedMesh(new T.ConeGeometry(1,3.4,7),new T.MeshStandardMaterial({roughness:1,flatShading:true}),n*2);const m=new T.Matrix4();
    for(let i=0;i<n;i++){const a=R()*6.283,d=38+R()**.8*60,h=1.3+R()*1.7,x=Math.sin(a)*d,z=Math.cos(a)*d;for(let k=0;k<2;k++){m.makeScale(h*(k?.72:1),h,h*(k?.72:1));m.setPosition(x,-.7+h*(1.6+k*1.35),z);this.trees.setMatrixAt(i*2+k,m)}}
    this.trees.castShadow=false;s.add(this.sun,this.sun.target,this.hemi,this.lamp,this.ground,this.grid,this.trees);
    this.sky=document.createElement('canvas');this.sky.width=4;this.sky.height=256;this.skyT=new T.CanvasTexture(this.sky);this.skyT.colorSpace=T.SRGBColorSpace;
    this.paper=new T.MeshBasicMaterial({color:'#fff',polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,side:T.DoubleSide});
    this.ink=new T.LineBasicMaterial({color:'#14234a'});this.inkD=new T.LineBasicMaterial({color:'#151a26'});
  }
  size(w,h){if(this.cv.width===w&&this.cv.height===h)return;this.cv.width=w;this.cv.height=h;this.gls=0}
  glSize(w,h){const k=w+'x'+h;if(this.gls!==k){this.r.setSize(w,h,false);this.gls=k}}
  house(p){
    const key=JSON.stringify(p);let h=this.cache.get(key);if(h){this.cache.delete(key);this.cache.set(key,h);return h}
    h=p.model&&this.models.get(p.model)?this.fromModel(p.model):build(p);h.g=new T.Group();h.mats={};
    const mat=k=>h.mats[k]??=(()=>{const m=k==='roof'?{c:h.p.roof,r:.55,m:.25}:MATS[k];const wood=['pine','log','larch'].includes(k);
      return new T.MeshStandardMaterial({color:wood&&h.tint?h.tint:m.c,roughness:m.r,metalness:m.m||0,side:T.DoubleSide,transparent:!!m.o,opacity:m.o||1,emissive:k==='glass'?'#ffb861':'#000',emissiveIntensity:0,vertexColors:false})})();
    for(const q of h.parts){const ms=new T.Mesh(q.geo,q.material||mat(q.mat));if(!q.material&&['pine','log','larch','beam','block'].includes(q.mat)){const v=(q.id*37%11)/11-.5,k=q.mat+'~'+(q.id*37%4);ms.material=h.mats[k]??=(()=>{const c=mat(q.mat).clone();c.color.offsetHSL(0,0,v*.05);return c})()}
      ms.position.copy(q.pos);if(q.quat)ms.quaternion.copy(q.quat);ms.castShadow=q.mat!=='glass';ms.receiveShadow=true;q.mesh=ms;q.m0=ms.material;h.g.add(ms)}
    this.cache.set(key,h);if(this.cache.size>14){const [k,o]=this.cache.entries().next().value;this.scene.remove(o.g);for(const q of o.parts){q.geo.dispose();q.edge?.geometry.dispose()}for(const m of Object.values(o.mats))m.dispose();this.cache.delete(k)}
    return h}
  fromModel(id){const src=this.models.get(id).parts,box=new T.Box3();const parts=src.map((q,i)=>({...q,id:i,ph:Math.min(5,Math.floor(i/src.length*6)),ord:i/src.length}));
    for(const q of parts){q.geo.computeBoundingBox();box.union(q.geo.boundingBox.clone().translate(q.pos))}const c=box.getCenter(new T.Vector3());for(const q of parts)q.out=q.pos.clone().sub(c);
    const list=parts.map(q=>({name:q.name,mat:'—',dims:q.dims,n:1,vol:0,ph:q.ph,kind:'unit'})),size=box.getSize(new T.Vector3());
    return{p:{type:'model',roof:'#444',...{model:id}},parts,box,center:c,size,tint:null,stats:{parts:parts.length,kinds:list.length,area:Math.round(size.x*size.z),wood:0,list,cuts:[],boards:0,waste:0,sheets:[],struts:0,hubs:0}}}
  // GLB из любой программы: каждый меш становится деталью
  addModel(id,root,name){root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root),s=box.getSize(new T.Vector3()),k=8/Math.max(s.x,s.y,s.z),c=box.getCenter(new T.Vector3());const parts=[];
    root.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-c.x,-box.min.y,-c.z).scale(k,k,k);g.computeBoundingBox();const p=g.boundingBox.getCenter(new T.Vector3()),d=g.boundingBox.getSize(new T.Vector3());g.translate(-p.x,-p.y,-p.z);
      parts.push({name:o.name||'Деталь',geo:g,pos:p,mat:'model',material:Array.isArray(o.material)?o.material[0]:o.material,dims:d.toArray().map(x=>Math.round(x/k*1000)).sort((a,b)=>b-a),kind:'unit',vol:0})});
    if(!parts.length)throw new Error('В модели нет геометрии');parts.sort((a,b)=>a.pos.y-b.pos.y);this.models.set(id,{parts:parts.slice(0,1500),name})}
  pose(h,{ex=0,bu=1,mode='real',upto=99}={}){
    for(const q of h.parts){const m=q.mesh;m.visible=true;let k=1;
      if(bu<1){const a=q.ord*.88;k=cl((bu-a)/.1);m.visible=k>0}
      if(q.ph>upto)m.visible=false;
      const e=ex*(1+q.ph*.05),d=(1-out(k));m.position.copy(q.pos).addScaledVector(q.out,e);if(d>0){m.position.y+=d*2.6;m.position.x+=q.out.x*d*.35;m.position.z+=q.out.z*d*.35}
      const line=mode!=='real';if(line&&!q.edge){q.edge=new T.LineSegments(new T.EdgesGeometry(q.geo,28),this.ink);m.add(q.edge)}if(q.edge){q.edge.visible=line;q.edge.material=mode==='cad'?this.inkD:this.ink}
      m.material=mode==='paper'?this.paper:mode==='cad'?(q.cad??=this.cadMat(q)):q.m0}}
  cadMat(q){const c={0:'#7d879b',1:'#c9ccd2',2:'#a9b2c4',3:'#77829c',4:'#7fb9d6',5:'#b9a98c'}[q.ph];return(this.cads??={})[q.ph]??=new T.MeshLambertMaterial({color:c,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})}
  env(k,mode='real'){const e=ENV[k]||ENV.day,x=this.sky.getContext('2d'),g=x.createLinearGradient(0,0,0,256),real=mode==='real';
    const s=mode==='cad'?['#262c3d','#3a4459']:mode==='paper'?['#fff','#fff']:e.s;g.addColorStop(0,s[0]);g.addColorStop(.62,s[1]);g.addColorStop(1,s[1]);x.fillStyle=g;x.fillRect(0,0,4,256);this.skyT.needsUpdate=true;
    this.scene.background=mode==='paper'?null:this.skyT;this.scene.fog=real?new T.Fog(e.f,34,120):null;this.ground.visible=real;this.grid.visible=mode==='cad';this.trees.visible=real&&!!e.tree;
    this.ground.material.color.set(e.g);if(e.tree)this.trees.material.color.set(e.tree);this.sun.color.set(e.sun);this.sun.intensity=real?e.i:2;this.sun.position.set(...e.p);this.hemi.intensity=real?e.hemi:2.2;this.lamp.intensity=real&&e.lit?55:0;this.lamp.position.set(0,1.8,0);this.lit=real&&e.lit?1.1:0;
    this.r.toneMapping=real?T.ACESFilmicToneMapping:T.NoToneMapping}
  camera(h,cam,k,w,H,{shift=.09,zoom=1,ex=0,a=.6}={}){
    const c=this.cam,asp=w/H;c.aspect=asp;c.fov=asp<.8?50:asp<1?40:30;const v=c.fov*Math.PI/360,hf=Math.atan(Math.tan(v)*asp),R=Math.hypot(h.size.x,h.size.y,h.size.z)/2*(1+ex*.75)*.92;
    let d=R/Math.sin(Math.min(v,hf))/zoom,el=.3,az=a,ty=h.center.y;const e=ease(k);
    if(cam==='orbit')az=a+(k-.5)*1.5;if(cam==='push'){d*=1.25-.42*e;az=a+.12*k}if(cam==='pull'){d*=.72+.42*e;az=a-.15*k}if(cam==='crane'){el=.1+.62*e;az=a+.35*k}
    if(cam==='low'){el=.04;d*=.88;az=a-.35+.5*k}if(cam==='top'){el=1.2;az=a+.6*k}if(cam==='fly'){d*=.62;az=a-1+1.7*e;el=.14+.12*Math.sin(k*3)}
    c.position.set(h.center.x+Math.sin(az)*Math.cos(el)*d,Math.max(-.2,ty+Math.sin(el)*d),h.center.z+Math.cos(az)*Math.cos(el)*d);c.lookAt(h.center.x,ty,h.center.z);
    c.setViewOffset(w,H,0,H*shift,w,H);c.near=.1;c.far=400;c.updateProjectionMatrix();return c}
  shoot(h,cam,w,H){this.glSize(w,H);for(const o of this.cache.values())if(o.g.parent&&o!==h)this.scene.remove(o.g);if(!h.g.parent)this.scene.add(h.g);
    for(const [k,m] of Object.entries(h.mats))if(k==='glass')m.emissiveIntensity=this.lit;this.r.setClearColor('#fff',1);this.r.render(this.scene,cam);return this.gl}

  // у сцен движка 2.0 свои дома, поэтому метки {parts} и {area} берутся из них
  houseOf(P,sc){const h=this.house({...P.house,...(sc?.house||{})});if(sc?.type!=='real'||!/\{/.test(sc.voice+sc.text+(sc.big||'')+(sc.bigText||'')))return h;const q=real.stats(sc.rh);return{...h,stats:{...h.stats,parts:q.parts,area:q.area,kinds:q.list.length}}}
  frame(P,t,voices={}){
    const [w,H]=FORMATS[P.format]||FORMATS['9:16'],s=P.res||1;this.size(Math.round(w*s/2)*2,Math.round(H*s/2)*2);
    const x=this.x,W=this.cv.width,h=this.cv.height;this.W=W;this.H=h;this.u=Math.min(W,h)/1080;this.P=P;
    const tl=timeline(P,voices);let i=tl.findIndex(r=>t<r.t0+r.d);if(i<0)i=tl.length-1;if(i<0){x.fillStyle='#17357e';x.fillRect(0,0,W,h);return}
    this.now=t;this.voi=voices;const {sc,t0,d}=tl[i],lt=cl(t-t0,0,d),k=lt/d,hs=this.houseOf(P,sc);
    x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.filter='none';
    const vert=h>W,split=P.layout==='split'&&sc.full!==true,sp=this.pic(P.speaker,t),FW=W,FH=h;
    this.split0=split;if(split){if(vert)this.H=Math.round(h*.665/2)*2;else this.W=Math.round(W*.68/2)*2;x.save();x.beginPath();x.rect(0,0,this.W,this.H);x.clip()}
    const w1=this.W,h1=this.H,tr=i?sc.trans||'cut':'cut',q=cl(lt/.28),base=x.getTransform();
    if(q<1&&tr==='whip'){const o=1-out(q),z=1+o*.5;x.translate(w1/2+o*w1*.14,h1/2);x.transform(z,0,o*-.06,z,0,0);x.translate(-w1/2,-h1/2)}
    if(q<1&&tr==='zoom'){const z=1+(1-out(q))*.5;x.translate(w1/2,h1/2);x.scale(z,z);x.translate(-w1/2,-h1/2)}
    (this['s_'+sc.type]||this.s_hero).call(this,sc,k,lt,d,hs,P);
    x.setTransform(base);
    if(q<1&&tr==='flash'){x.fillStyle='rgba(255,255,255,'+(1-q)*.95+')';x.fillRect(0,0,w1,h1)}
    if(sc.big)this.bigNum(fill(sc.big,hs),fill(sc.bigText,hs),lt);
    if(sc.type!=='title')this.hook(fill(sc.text,hs),lt,sc);
    if(split){x.restore();const px=vert?0:w1,py=vert?h1:0,pw=vert?FW:FW-w1,ph=vert?FH-h1:FH;x.save();x.beginPath();x.rect(px,py,pw,ph);x.clip();
      if(sp){const a=sp.videoWidth||sp.width,b=sp.videoHeight||sp.height,z=Math.max(pw/a,ph/b);x.drawImage(sp,px+(pw-a*z)/2,py+(ph-b*z)*.35,a*z,b*z)}
      else{const o=this.house({...P.house,skin:'full'});this.env('sunset');this.pose(o);this.shoot(o,this.camera(o,'orbit',t/tl.total,pw,ph,{shift:0,a:.35,zoom:1.12}),pw,ph);x.drawImage(this.gl,px,py)}x.restore()}
    else if(P.layout==='pip'&&sp){const r=150*this.u,cx=W-r-46*this.u,cy=vert?h*.52:h-r-60*this.u,a=sp.videoWidth||sp.width,b=sp.videoHeight||sp.height,z=2*r/Math.min(a,b);x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.drawImage(sp,cx-a*z/2,cy-b*z/2,a*z,b*z);x.restore();x.strokeStyle=P.accent;x.lineWidth=8*this.u;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke()}
    this.split=split&&vert;this.caption(fill(sc.voice,hs),lt,voices[sc.id]?.dur||Math.max(.8,d-.35),P.caps);this.W=FW;this.H=FH;
    if(P.bar!==false){x.fillStyle='rgba(255,255,255,.35)';x.fillRect(0,0,W,8*this.u);x.fillStyle=P.accent;x.fillRect(0,0,W*t/tl.total,8*this.u)}
    if(P.brand){x.font=`600 ${26*this.u}px Onest,sans-serif`;x.textAlign='right';x.fillStyle='rgba(255,255,255,.85)';x.shadowColor='rgba(0,0,0,.5)';x.shadowBlur=8*this.u;x.fillText(P.brand,W-40*this.u,58*this.u);x.shadowBlur=0}
    return i}
  draw(src=this.gl,x=0,y=0,w=this.W,h=this.H){this.x.drawImage(src,x,y,w,h)}
  s_real(sc,k,lt,d){drawReal(this,sc,k,lt,d,this.now,this.voi[sc.id])}
  s_hero(sc,k,lt,d,h){this.env(sc.mood);this.pose(h);this.draw(this.shoot(h,this.camera(h,sc.cam||'orbit',k,this.W,this.H),this.W,this.H))}
  s_build(sc,k,lt,d,h){this.env(sc.mood);const b=cl(k*1.14);this.pose(h,{bu:b>=1?1:b});this.draw(this.shoot(h,this.camera(h,sc.cam||'orbit',k,this.W,this.H),this.W,this.H));
    const n=h.parts.filter(q=>q.mesh.visible).length,ph=b<1?h.parts[Math.min(h.parts.length-1,n)]?.ph:5;this.tag(b>=1?'Дом собран':PHASES[ph]||'',n+' из '+h.parts.length+' деталей',lt)}
  s_explode(sc,k,lt,d,h){this.env(sc.mood||'clean');const e=ease(cl(k*2.2))*(1-ease(cl((k-.86)/.14))*.0),ex=.95*e;this.pose(h,{ex});const c=this.camera(h,sc.cam||'orbit',k,this.W,this.H,{ex:e});this.draw(this.shoot(h,c,this.W,this.H));
    const seen=new Set(),list=h.parts.filter(q=>q.ph&&!seen.has(q.name)&&seen.add(q.name)).slice(0,5),u=this.u,x=this.x,a=cl((k-.35)/.12);if(a<=0)return;
    const pts=list.map(q=>{const v=q.mesh.position.clone().project(c);return{q,X:(v.x+1)/2*this.W,Y:(1-v.y)/2*this.H}}).sort((a,b)=>a.Y-b.Y);let y=0;x.globalAlpha=a;x.font=`600 ${30*u}px Onest,sans-serif`;
    const ys=[this.H*.2,this.H*.2];pts.forEach((p,i)=>{const left=p.X<this.W/2,Y=ys[+left]=Math.max(ys[+left]+70*u,Math.min(p.Y,this.H*.62)),n=h.parts.filter(q=>q.name===p.q.name).length,s=clip(x,p.q.name,this.W*.36)+' × '+n,_=p.q.name+' × '+n,w=x.measureText(s).width+36*u,X=left?36*u:this.W-36*u-w;
      x.strokeStyle=x.fillStyle=this.P.accent;x.lineWidth=3*u;x.beginPath();x.moveTo(p.X,p.Y);x.lineTo(left?X+w:X,Y);x.stroke();x.beginPath();x.arc(p.X,p.Y,7*u,0,7);x.fill();x.fillStyle='#fff';rr(x,X,Y-28*u,w,56*u,10*u);x.fill();x.fillStyle='#15202b';x.textAlign='left';x.textBaseline='middle';x.fillText(s,X+18*u,Y+1)});x.globalAlpha=1;x.textBaseline='alphabetic'}
  s_sketch(sc,k,lt,d,h){const x=this.x,W=this.W,H=this.H,u=this.u,cam=()=>this.camera(h,'push',k*.7,W,H),e=ease(cl((k-.38)/.42)),pic=this.pic(sc.media,lt);
    if(pic){x.fillStyle='#111';x.fillRect(0,0,W,H);this.cover(pic,1+k*.06)}else{this.env('day','paper');this.pose(h,{mode:'paper'});this.shoot(h,cam(),W,H);x.fillStyle='#f3f1ea';x.fillRect(0,0,W,H);x.globalCompositeOperation='multiply';const r=ease(cl(k/.3));x.save();x.beginPath();x.rect(0,H*(1-r),W,H*r);x.clip();this.draw();x.restore();x.globalCompositeOperation='source-over'}
    if(e>0){this.env(sc.mood||'day');this.pose(h);this.shoot(h,cam(),W,H);x.save();x.beginPath();x.rect(0,0,W*e,H);x.clip();this.draw();x.restore();if(e<1){x.fillStyle=this.P.accent;x.fillRect(W*e-4*u,0,8*u,H)}}
    this.tag(e<.5?(pic?'Референс':'Эскиз'):'3D-модель','',lt)}
  s_cad(sc,k,lt,d,h){const x=this.x,W=this.W,H=this.H,u=this.u,wide=W>H,top=(wide?84:150)*u,bot=(wide?90:120)*u,b=cl(k*1.15);this.env('day','cad');this.pose(h,{mode:'cad',bu:b>=1?1:b});
    const c=this.camera(h,sc.cam||'orbit',k,W,H,{shift:sc.big?-.03:.04,zoom:1.02});this.draw(this.shoot(h,c,W,H));if(!sc.big){
    x.fillStyle='#22304f';x.fillRect(0,0,W,top);x.fillStyle='#fff';x.textAlign='left';x.font=`600 ${30*u}px Onest,sans-serif`;x.textBaseline='middle';x.fillText((TYPES[h.p.type]?.n||'Модель')+' · сборка',36*u,top-42*u);x.textBaseline='alphabetic';
    const tools=5,tw=54*u;for(let i=0;i<tools;i++){const X=W-36*u-(tools-i)*(tw+10*u),Y=top-70*u;x.fillStyle=i===Math.floor(lt*1.6)%tools?this.P.accent:'#3a4a70';rr(x,X,Y,tw,tw,9*u);x.fill();x.strokeStyle='#fff';x.lineWidth=3*u;x.beginPath();const cx=X+tw/2,cy=Y+tw/2,r=13*u;[()=>x.rect(cx-r,cy-r,2*r,2*r),()=>x.arc(cx,cy,r,0,7),()=>{x.moveTo(cx-r,cy+r);x.lineTo(cx,cy-r);x.lineTo(cx+r,cy+r);x.closePath()},()=>{x.moveTo(cx-r,cy);x.lineTo(cx+r,cy);x.moveTo(cx,cy-r);x.lineTo(cx,cy+r)},()=>{x.moveTo(cx-r,cy+r);x.lineTo(cx+r,cy-r)}][i]();x.stroke()}
    const vis=h.parts.filter(q=>q.mesh.visible),bw=300*u,rows=PHASES.map((n,i)=>[n,vis.filter(q=>q.ph===i).length]).filter(r=>r[1]);x.font=`500 ${25*u}px Onest,sans-serif`;
    x.fillStyle='rgba(255,255,255,.92)';rr(x,24*u,top+24*u,bw,(rows.length*46+26)*u,12*u);x.fill();rows.forEach(([n,c],i)=>{const y=top+(66+i*46)*u;x.fillStyle=['#9aa7bd','#e4b978','#b7c4e4','#8795b5','#6fc0e2','#d6c3a5'][PHASES.indexOf(n)];x.fillRect(44*u,y-20*u,22*u,22*u);x.fillStyle='#1b2742';x.textAlign='left';x.fillText(n,78*u,y);x.textAlign='right';x.fillText(c,24*u+bw-20*u,y)})}
    x.fillStyle='#22304f';x.fillRect(0,H-bot,W,bot);const n=Math.floor((W-60*u)/(34*u));for(let i=0;i<n;i++){x.fillStyle=i/n<b?(i%4?'#8ea2d6':'#e4b978'):'#3a4a70';rr(x,30*u+i*34*u,H-bot+28*u,26*u,26*u,5*u);x.fill()}
    if(b>=1){const a=cl((k-.87)/.08),pr=v=>{v.project(c);return[(v.x+1)/2*W,(1-v.y)/2*H]},B=h.box,dim=(p,q,s)=>{const[a1,b1]=pr(p),[a2,b2]=pr(q);x.strokeStyle=x.fillStyle='#d5303a';x.lineWidth=3*u;x.beginPath();x.moveTo(a1,b1);x.lineTo(a1+(a2-a1)*a,b1+(b2-b1)*a);x.stroke();if(a>.9){x.font=`700 ${30*u}px Onest,sans-serif`;const w=x.measureText(s).width+24*u;x.fillStyle='#d5303a';rr(x,(a1+a2)/2-w/2,(b1+b2)/2-24*u,w,48*u,8*u);x.fill();x.fillStyle='#fff';x.textAlign='center';x.fillText(s,(a1+a2)/2,(b1+b2)/2+11*u)}};
      dim(new T.Vector3(B.min.x,-.7,B.max.z),new T.Vector3(B.max.x,-.7,B.max.z),Math.round(h.size.x*1000)+' мм');dim(new T.Vector3(B.max.x,-.7,B.max.z),new T.Vector3(B.max.x,B.max.y,B.max.z),Math.round((B.max.y+.75)*1000)+' мм')}}
  views(h,view,w,H){const c=this.ortho,s=h.size,m=1.12,[a,b]=view==='top'?[s.x,s.z]:view==='side'?[s.z,s.y]:[s.x,s.y],k=Math.max(a/w,b/H)*m;c.left=-w*k/2;c.right=w*k/2;c.top=H*k/2;c.bottom=-H*k/2;c.near=.1;c.far=100;c.up.set(0,view==='top'?0:1,view==='top'?-1:0);
    const p=h.center.clone();if(view==='top')p.y+=40;else if(view==='side')p.x+=40;else p.z+=40;c.position.copy(p);c.lookAt(h.center);c.updateProjectionMatrix();this.env('day','paper');this.pose(h,{mode:'paper'});this.shoot(h,c,Math.round(w),Math.round(H));return{k,a:a/k,b:b/k}}
  sheet(title,h,r){const x=this.x,W=this.W,H=this.H,u=this.u;x.fillStyle='#cfd6e4';x.fillRect(0,0,W,H);const m=36*u,cap=this.P.caps==='none'?.0:.0;x.fillStyle='#fff';x.shadowColor='rgba(20,35,74,.3)';x.shadowBlur=30*u;const Hh=H>W&&!this.split0&&this.P.caps!=='none'?H*.745:H;x.fillRect(m,m*1.6,W-2*m,Hh-m*3.2);x.shadowBlur=0;x.strokeStyle='#14234a';x.lineWidth=3*u;x.strokeRect(m*1.6,m*2.2,W-m*3.2,Hh-m*4.4);
    x.fillStyle='#14234a';x.textAlign='left';x.font=`700 ${40*u}px Onest,sans-serif`;return{x0:m*1.6,y0:m*2.2,w:W-m*3.2,h:Hh-m*4.4,cap}}
  s_drawing(sc,k,lt,d,h){const S=this.sheet('',h),x=this.x,u=this.u,wide=this.W>this.H,all=[['front','Фасад',h.size.x,h.size.y],['side','Боковой вид',h.size.z,h.size.y],['top','План сверху',h.size.x,h.size.z]];
    const hh=wide?S.h-120*u:(S.h-140*u)/3.0,ww=wide?S.w/3:S.w;all.forEach(([v,n,a,b],i)=>{const e=ease(cl((k*4.2-i)/1));if(e<=0)return;const X=S.x0+(wide?i*ww:0),Y=S.y0+(wide?20*u:i*hh+10*u),pw=ww-190*u,ph=hh-110*u,g=this.views(h,v,pw,ph),L=X+110*u,Tp=Y+58*u;
      x.save();x.beginPath();x.rect(L,Tp,pw*e,ph);x.clip();x.globalCompositeOperation='multiply';this.draw(this.gl,L,Tp,pw,ph);x.restore();x.fillStyle='#14234a';x.font=`600 ${28*u}px Onest,sans-serif`;x.textAlign='left';x.fillText(n,X+28*u,Y+40*u);
      if(e>=1){const cx=L+pw/2,cy=Tp+ph/2,by=cy+g.b/2+26*u,lx=cx-g.a/2-28*u;x.strokeStyle=x.fillStyle='#d5303a';x.lineWidth=2.5*u;line(x,cx-g.a/2,by,cx+g.a/2,by,u);line(x,lx,cy-g.b/2,lx,cy+g.b/2,u);x.font=`600 ${26*u}px Onest,sans-serif`;x.textAlign='center';lab(x,Math.round(a*1000)+'',cx,by,u);x.save();x.translate(lx,cy);x.rotate(-Math.PI/2);lab(x,Math.round(b*1000)+'',0,0,u);x.restore()}});
    const y=S.y0+S.h-92*u;x.strokeStyle='#14234a';x.lineWidth=3*u;x.strokeRect(S.x0,y,S.w,92*u);x.fillStyle='#14234a';x.textAlign='left';x.font=`600 ${28*u}px Onest,sans-serif`;x.fillText((TYPES[h.p.type]?.n||'Модель')+', '+h.stats.area+' м²',S.x0+24*u,y+56*u);x.textAlign='right';x.fillText('Лист 1 · размеры в мм',S.x0+S.w-24*u,y+56*u)}
  s_spec(sc,k,lt,d,h){const S=this.sheet('',h),x=this.x,u=this.u,wide=this.W>this.H,top=wide?S.h*.9:S.h*.33,pw=wide?S.w*.38:S.w-40*u;this.env('clean');const e=.55+.25*Math.sin(k*2);this.pose(h,{ex:e});this.shoot(h,this.camera(h,'orbit',k,Math.round(pw),Math.round(top),{ex:e,shift:0,zoom:1.15}),Math.round(pw),Math.round(top));this.draw(this.gl,S.x0+20*u,S.y0+20*u,pw,top);
    const X=wide?S.x0+pw+50*u:S.x0+28*u,Y=wide?S.y0+70*u:S.y0+top+88*u,w=wide?S.w-pw-80*u:S.w-56*u,rows=[...h.stats.list].sort((a,b)=>b.n-a.n).slice(0,wide?11:Math.floor((S.y0+S.h-Y-110*u)/(70*u)-1));x.fillStyle='#14234a';x.textAlign='left';x.font=`700 ${40*u}px Onest,sans-serif`;x.fillText('Спецификация',X,Y);x.textAlign='right';const n=Math.round(h.stats.parts*ease(cl(k*1.4)));x.fillStyle='#d5303a';x.fillText(n+' дет.',X+w,Y);
    rows.forEach((r,i)=>{const a=cl(k*1.5*rows.length-i);if(a<=0)return;const y=Y+(76+i*70)*u;x.globalAlpha=a;x.strokeStyle='#c9d1e2';x.lineWidth=2*u;x.beginPath();x.moveTo(X,y+22*u);x.lineTo(X+w*a,y+22*u);x.stroke();x.fillStyle='#14234a';x.textAlign='left';x.font=`600 ${27*u}px Onest,sans-serif`;x.fillText(clip(x,r.name,w*.47),X,y);x.font=`500 ${26*u}px Onest,sans-serif`;x.fillStyle='#4a5878';x.fillText(r.dims.join('×'),X+w*.5,y);x.textAlign='right';x.fillStyle='#14234a';x.font=`700 ${28*u}px Onest,sans-serif`;x.fillText(r.n+' шт',X+w,y);x.globalAlpha=1})}
  s_saw(sc,k,lt,d,h){const x=this.x,W=this.W,H=this.H,u=this.u,c=[...h.stats.cuts].sort((a,b)=>vr(b)-vr(a))[0];x.fillStyle='#2b3a35';x.fillRect(0,0,W,H);
    if(!c){this.tag('Раскрой','для этой модели нет линейных деталей',1);return}
    const wide=W>H,n=wide?7:this.split0?6:8,bars=c.bars.slice(0,n),m=50*u,L=W-2*m,y0=wide?170*u:H*(sc.text?.24:.16),rh=(wide?92:104)*u,tot=bars.length,p=k*1.12*tot;x.fillStyle='#fff';x.textAlign='left';x.font=`700 ${38*u}px Onest,sans-serif`;x.fillText(clip(x,c.sec+' мм',L*.6),m,y0-44*u);x.textAlign='right';x.font=`500 ${30*u}px Onest,sans-serif`;x.fillText(c.bars.length+' заготовок по 6 м',m+L,y0-44*u);
    bars.forEach((b,i)=>{const y=y0+i*rh,done=cl(p-i);let X=m;x.fillStyle='#d6a869';x.fillRect(m,y,L,rh*.68);x.strokeStyle='rgba(110,66,24,.25)';x.lineWidth=2*u;for(let g=1;g<4;g++){x.beginPath();x.moveTo(m,y+rh*.17*g);x.bezierCurveTo(m+L*.3,y+rh*.17*g+6*u*Math.sin(i+g),m+L*.6,y+rh*.17*g-7*u,m+L,y+rh*.17*g);x.stroke()}
      const bl=m+L*done;b.cuts.forEach((cu,j)=>{const w=cu/c.stock*L;if(X+w<=bl+2){x.fillStyle=['#f1cf97','#e7bd7c'][j%2];x.fillRect(X,y,w-3*u,rh*.68);x.fillStyle='#4a2d12';x.textAlign='center';x.font=`700 ${27*u}px Onest,sans-serif`;const s=String(Math.round(cu));if(x.measureText(s).width<w-8*u)x.fillText(s,X+w/2,y+rh*.44)}X+=w+5/c.stock*L});
      if(done>=1&&m+L-X>8*u){x.fillStyle='rgba(30,40,36,.72)';x.fillRect(X,y,m+L-X,rh*.68)}
      if(done>0&&done<1){const r=58*u,cy=y+rh*.34;x.save();x.translate(bl,cy);x.rotate(lt*26);x.fillStyle='#e9eef0';x.beginPath();for(let q=0;q<48;q++){const a=q/48*6.283,R=q%2?r:r*.87;x.lineTo(Math.cos(a)*R,Math.sin(a)*R)}x.fill();x.fillStyle='#7c8a8e';x.beginPath();x.arc(0,0,r*.28,0,7);x.fill();x.restore();const R=rnd(Math.floor(lt*30));x.fillStyle='#ffd48a';for(let q=0;q<22;q++)x.fillRect(bl-R()*150*u,cy+R()*130*u-20*u,5*u,5*u)}});
    this.tag('Остаток материала '+h.stats.waste+'%','пропил 5 мм учтён',lt,y0+tot*rh+20*u)}
  bigNum(n,b,lt){const x=this.x,u=this.u,m=String(n).match(/^(\D*)(\d+)(.*)$/),v=m?m[1]+Math.round(m[2]*out(cl(lt/.9)))+m[3]:n,y=this.H*.17,a=out(cl(lt/.25));x.globalAlpha=a;x.textAlign='center';x.lineJoin='round';x.strokeStyle='rgba(10,14,26,.9)';x.fillStyle=this.P.hi||'#ffc72e';x.font=`${FONTS[this.P.font]||800} ${170*u}px "${this.P.font}",sans-serif`;x.lineWidth=20*u;x.strokeText(v,this.W/2,y);x.fillText(v,this.W/2,y);if(b){x.font=`700 ${46*u}px Onest,sans-serif`;x.lineWidth=10*u;x.strokeText(b,this.W/2,y+66*u);x.fillStyle='#fff';x.fillText(b,this.W/2,y+66*u)}x.globalAlpha=1}
  cursor(X,Y,click){const x=this.x,u=this.u*1.5;x.save();x.translate(X,Y);x.scale(u*(click?.85:1),u*(click?.85:1));x.fillStyle='#fff';x.strokeStyle='#111';x.lineWidth=2.5;x.beginPath();x.moveTo(0,0);x.lineTo(0,30);x.lineTo(7,24);x.lineTo(12,35);x.lineTo(17,33);x.lineTo(12,22);x.lineTo(21,21);x.closePath();x.fill();x.stroke();x.restore()}
  // окно параметров: поля заполняются по очереди, затем нажимается «Построить»
  s_params(sc,k,lt,d,h){const x=this.x,W=this.W,H=this.H,u=this.u,p=h.p,mm=v=>Math.round(v*1000)+' мм',dome=p.type==='dome',round=dome||p.type==='yurt';x.fillStyle='#2a3142';x.fillRect(0,0,W,H);
    const F=[[round?'Диаметр':'Ширина',mm(p.W)],dome?['Частота',p.freq+'V']:round?['Высота стен',mm(p.H)]:['Длина',mm(p.L)],dome?['Толщина фанеры',p.ply+' мм']:['Высота',mm(p.H)]],
      rows=[['h','Сборка'],['','Что строить',TYPES[p.type]?.n||'Модель'],['','Спецификация',p.skin==='frame'?'только каркас':'весь дом'],['h','Форма'],['f',...F[0]],['f',...F[1]],...(dome?[['','Глубина каркаса',p.depth+' мм']]:[['','Окон на стену',p.wins+'']]),['h','Материал'],['f',...F[2]],['','Отделка',{natural:'сосна',amber:'лиственница',black:'чёрное масло',white:'белёная'}[p.wood]||'']];
    const hook=sc.text?H*.2:H*.06,pw=Math.min(W*.86,900*u),X=(W-pw)/2,rh=Math.min(76*u,(H*(this.P.layout==='split'?.8:.62)-hook)/(rows.length+2)),z=rh*.44,Y=hook;x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=40*u;x.fillStyle='#3a4358';rr(x,X,Y,pw,rh*(rows.length+1.9),14*u);x.fill();x.shadowBlur=0;x.textBaseline='middle';
    let f=0,ring;const step=.26,fk=k/step;rows.forEach((r,i)=>{const y=Y+rh*(i+.75);if(r[0]==='h'){x.font=`700 ${z}px Onest,sans-serif`;x.fillStyle='#fff';x.textAlign='left';x.beginPath();x.moveTo(X+26*u,y-6*u);x.lineTo(X+42*u,y-6*u);x.lineTo(X+34*u,y+7*u);x.fill();x.fillText(r[1],X+56*u,y);return}
      const on=r[0]==='f',j=on?f++:-1;x.font=`500 ${z}px Onest,sans-serif`;x.fillStyle='#d7dcea';x.textAlign='left';x.fillText(r[1],X+30*u,y);const bx=X+pw*.47,bw=pw*.5;x.fillStyle='#262d3e';x.fillRect(bx,y-rh*.38,bw,rh*.76);let v=r[2];if(on)v=v.slice(0,Math.round(v.length*cl((fk-j)/.45)));x.fillStyle='#fff';x.fillText(clip(x,v,bw-30*u),bx+16*u,y);if(on&&Math.floor(fk)===j)ring=[X+14*u,y-rh*.46,pw-28*u,rh*.92]});
    const by=Y+rh*(rows.length+1.05),bx=X+pw-440*u,press=fk>=3,done=cl((fk-3.25)/.45);x.fillStyle=press?this.P.accent:'#4a5570';rr(x,bx,by-rh*.42,220*u,rh*.84,8*u);x.fill();x.fillStyle='#fff';x.textAlign='center';x.font=`700 ${z}px Onest,sans-serif`;x.fillText(done>0&&done<1?Math.round(done*h.stats.parts)+' / '+h.stats.parts:'Построить',bx+110*u,by);x.fillStyle='#cbd2e2';x.font=`500 ${z}px Onest,sans-serif`;x.fillText('Отмена',X+pw-120*u,by);x.textBaseline='alphabetic';
    if(press)ring=[bx-8*u,by-rh*.5,236*u,rh];if(ring){x.strokeStyle=this.P.hi||'#ffc72e';x.lineWidth=6*u;rr(x,...ring,14*u);x.stroke();const g=cl((fk%1)/.25);this.cursor(ring[0]+ring[2]*(.8-.1*ease(g)),ring[1]+ring[3]*.6+60*u*(1-ease(g)),press&&fk<3.2)}}
  // узел: настоящая пластина с пазами, догбонами и маркировкой
  hub(h){if(this.hubG)return this.hubG;const g=this.hubG=new T.Group(),n=6,R=1.65,s=new T.Shape();for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;s[i?'lineTo':'moveTo'](Math.cos(a)*R,Math.sin(a)*R)}s.closePath();
    const c=new T.Path();c.absarc(0,0,.09,0,6.283,true);s.holes.push(c);const L=.62,w=.18,q=.034;for(let i=0;i<n;i++){const a=i*Math.PI/3,o=.98,P=(x,y)=>[Math.cos(a)*(o+x)-Math.sin(a)*y,Math.sin(a)*(o+x)+Math.cos(a)*y],H=new T.Path(),l=L/2,b=w/2,pts=[];
        const arc=(cx,cy,a0)=>{for(let j=0;j<=8;j++){const t=a0+j/8*Math.PI*1.5;pts.push(P(cx+Math.cos(t)*q,cy+Math.sin(t)*q))}};arc(l,b,-Math.PI/2);arc(-l,b,0);arc(-l,-b,Math.PI/2);arc(l,-b,Math.PI);pts.forEach((p,j)=>H[j?'lineTo':'moveTo'](...p));H.closePath();s.holes.push(H)}
    const mat=new T.MeshStandardMaterial({color:'#dcbc8b',roughness:.85}),strut=new T.MeshStandardMaterial({color:'#c99f66',roughness:.85});const pl=new T.Mesh(new T.ExtrudeGeometry(s,{depth:.18,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:10}).rotateX(-Math.PI/2),mat);pl.castShadow=pl.receiveShadow=true;g.add(pl);
    this.dog=new T.Vector3(Math.cos(Math.PI/3)*(.98+.31)-Math.sin(Math.PI/3)*(-.09),.2,-(Math.sin(Math.PI/3)*(.98+.31)+Math.cos(Math.PI/3)*(-.09)));
    for(let i=0;i<n;i++){const m=new T.Mesh(new T.BoxGeometry(3.4,1.5,.17),strut);const a=i*Math.PI/3;m.position.set(Math.cos(a)*2.45,-.78,-Math.sin(a)*2.45);m.rotation.y=a;m.castShadow=m.receiveShadow=true;g.add(m)}
    const t=document.createElement('canvas');t.width=t.height=1024;const x=t.getContext('2d');x.fillStyle='#4a3113';x.textAlign='center';x.textBaseline='middle';x.translate(512,512);const S=512/1.65;['A','B','B','A','B','B'].forEach((q,i)=>{const a=-i*Math.PI/3-.27;x.save();x.translate(Math.cos(a)*1.36*S,Math.sin(a)*1.36*S);x.rotate(a+Math.PI/2);x.font='600 66px Onest,sans-serif';x.fillText(q,0,0);x.restore()});x.font='600 74px Onest,sans-serif';x.save();x.rotate(-.5);x.fillText('H6a',0,95);x.restore();
    const tx=new T.CanvasTexture(t);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;const lb=new T.Mesh(new T.PlaneGeometry(3.3,3.3).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tx,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));lb.position.y=.2;g.add(lb);return g}
  solo(g,cam,W,H,bg='cad'){this.env('clean','cad');this.grid.visible=false;this.glSize(W,H);for(const o of this.cache.values())if(o.g.parent)this.scene.remove(o.g);this.sun.intensity=2.6;this.hemi.intensity=1.5;this.scene.add(g);this.r.render(this.scene,cam);this.scene.remove(g)}
  s_joint(sc,k,lt,d,h){const g=this.hub(h),W=this.W,H=this.H,u=this.u,x=this.x,c=this.cam,e=ease(cl(k*1.6)),a=.5+.5*k,D=(W<H?9.5:7.6)*(1.5-.5*e);c.clearViewOffset();c.aspect=W/H;c.fov=34;c.position.set(Math.sin(a)*D*.45,D*.78,Math.cos(a)*D*.45);c.lookAt(0,-.1,.15);c.updateProjectionMatrix();this.solo(g,c,W,H);this.draw();
    const z=out(cl((k-.38)/.12));if(z>0&&sc.loupe!==false){const v=this.dog.clone().project(c),X=(v.x+1)/2*W,Y=(1-v.y)/2*H,r=44*u,R=150*u*z,lx=X>W/2?W*.27:W*.73,ly=H*.24,hi=this.P.hi||'#ffc72e';x.strokeStyle=hi;x.lineWidth=5*u;x.beginPath();x.arc(X,Y,r,0,7);x.stroke();const n=Math.atan2(ly-Y,lx-X);x.beginPath();x.moveTo(X+Math.cos(n)*r,Y+Math.sin(n)*r);x.lineTo(lx-Math.cos(n)*R,ly-Math.sin(n)*R);x.stroke();x.save();x.beginPath();x.arc(lx,ly,R,0,7);x.clip();x.drawImage(this.gl,X-r,Y-r,2*r,2*r,lx-R,ly-R,2*R,2*R);x.restore();x.lineWidth=8*u;x.beginPath();x.arc(lx,ly,R,0,7);x.stroke()}}
  s_nest(sc,k,lt,d,h){const S=h.stats.sheets,x=this.x,W=this.W,H=this.H,u=this.u;if(!S.length){x.fillStyle='#2a3142';x.fillRect(0,0,W,H);this.tag('Листовых деталей нет','выберите каркас купола или соты',1);return}
    const n=Math.min(S.length,10),cols=W>H?Math.min(3,n):n>4?2:1,rows=Math.ceil(n/cols);if(!h.ng){const g=h.ng=new T.Group(),all=S.slice(0,n).flatMap((s,i)=>s.map(q=>({...q,i}))),box=all.filter(q=>!q.oct),oc=all.filter(q=>q.oct),mk=(geo,L)=>{if(!L.length)return;const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:'#dcbc8b',roughness:.85}),L.length),M=new T.Matrix4(),col=new T.Color();L.forEach((q,j)=>{const cx=(q.i%cols-(cols-1)/2)*2.75,cz=(Math.floor(q.i/cols)-(rows-1)/2)*1.5;M.makeScale(q.w/1000,.05,q.h/1000);M.setPosition(cx-1.22+(q.x+q.w/2)/1000,.03,cz-.61+(q.y+q.h/2)/1000);m.setMatrixAt(j,M);m.setColorAt(j,col.set(['#e2c493','#d3ac74','#caa46f'][j%3]))});m.castShadow=true;g.add(m)};
      mk(new T.BoxGeometry(1,1,1),box);mk(new T.CylinderGeometry(.54,.54,1,8).rotateY(Math.PI/8),oc);const e=[];for(let i=0;i<n;i++){const cx=(i%cols-(cols-1)/2)*2.75,cz=(Math.floor(i/cols)-(rows-1)/2)*1.5,m=new T.Mesh(new T.BoxGeometry(2.44,.02,1.22),new T.MeshStandardMaterial({color:'#46536f'}));m.position.set(cx,0,cz);m.receiveShadow=true;const l=new T.LineSegments(new T.EdgesGeometry(m.geometry),new T.LineBasicMaterial({color:'#6fc3ff'}));m.add(l);g.add(m)}}
    const g=h.ng;for(const m of g.children)if(m.isInstancedMesh)m.count=Math.max(1,Math.round(m.instanceMatrix.count*ease(cl(k*2.4))));const c=this.cam,ww=cols*2.75,hh=rows*1.5;c.clearViewOffset();c.aspect=W/H;c.fov=34;c.updateProjectionMatrix();const v=Math.tan(17*Math.PI/180),D=Math.max(ww/2/(v*W/H),hh/2/v)*1.12*(1-.34*ease(cl((k-.6)/.4))),a=-.25+.4*k;c.position.set(Math.sin(a)*D*.42,D*.88,Math.cos(a)*D*.42);c.lookAt(0,0,.15);this.solo(g,c,W,H);this.draw();
    if(!sc.text&&!sc.big)this.tag(S.length+' '+plural(S.length,'лист','листа','листов')+' 2440×1220','отступ 10 мм, зазор 10 мм',lt,H*.06)}
  s_variants(sc,k,lt,d,h,P){const ks=(sc.list?.length?sc.list:Object.keys(TYPES)),i=Math.min(ks.length-1,Math.floor(k*ks.length)),f=k*ks.length-i,t=TYPES[ks[i]]||TYPES.dome,o=this.house({...P.house,model:null,type:ks[i]in TYPES?ks[i]:'dome',W:t.W,L:t.L,H:t.H});this.env(sc.mood);this.pose(o);const c=this.camera(o,'orbit',k,this.W,this.H,{zoom:.9+.12*out(cl(f*4))});this.draw(this.shoot(o,c,this.W,this.H));this.tag(t.n,o.stats.parts+' деталей · '+o.stats.area+' м²',9)}
  s_media(sc,k,lt,d,h){const p=this.pic(sc.media,lt),x=this.x;x.fillStyle='#17357e';x.fillRect(0,0,this.W,this.H);if(p)this.cover(p,1+.08*k);else{x.fillStyle='#fff';x.textAlign='center';x.font=`600 ${40*this.u}px Onest,sans-serif`;wrap(x,sc.shot||'Добавьте сюда фото или видео',this.W*.72).forEach((s,i)=>x.fillText(s,this.W/2,this.H*.44+i*54*this.u))}}
  s_title(sc,k,lt,d,h,P){const x=this.x,W=this.W,H=this.H,u=this.u,p=this.pic(sc.media,lt);if(p)this.cover(p,1+.06*k);else this.s_hero({...sc,cam:sc.cam||'pull'},k,lt,d,h);x.fillStyle='rgba(10,20,45,.5)';x.fillRect(0,0,W,H);let z=104*u;const s=fill(sc.text,h);let L;do{x.font=`${FONTS[P.font]||800} ${z}px "${P.font}",sans-serif`;L=wrap(x,s,W-120*u);z*=.93}while((L.length>4||L.some(l=>x.measureText(l).width>W-110*u))&&z>30*u);z/=.93;
    x.textAlign='center';x.fillStyle='#fff';L.forEach((l,i)=>{const a=out(cl((lt-i*.12)/.35));x.globalAlpha=a;x.fillText(l,W/2,H*.42+(i-(L.length-1)/2)*z*1.14+(1-a)*50*u)});x.globalAlpha=1;
    if(sc.cta){const a=out(cl((lt-.5)/.35));x.font=`700 ${40*u}px Onest,sans-serif`;const w=Math.min(W-80*u,x.measureText(sc.cta).width+90*u),y=H*.42+L.length*z*.62+70*u;x.globalAlpha=a;x.fillStyle=P.accent;rr(x,W/2-w/2,y,w,96*u,48*u);x.fill();x.fillStyle='#fff';x.fillText(clip(x,sc.cta,w-50*u),W/2,y+62*u);x.globalAlpha=1;const g=ease(cl((lt-.9)/.5));if(g>0)this.cursor(W/2+w*.3+(1-g)*160*u,y+58*u+(1-g)*200*u,lt>1.45&&lt<1.65)}}
  tag(a,b,lt,y){const x=this.x,u=this.u,k=out(cl(lt/.3));if(!a)return;x.globalAlpha=k;x.font=`700 ${36*u}px Onest,sans-serif`;const w1=x.measureText(a).width;x.font=`500 ${28*u}px Onest,sans-serif`;const w2=b?x.measureText(b).width:0,w=Math.max(w1,w2)+56*u,h=(b?112:72)*u;y??=this.H*(this.W>this.H?.72:.615);const X=(this.W-w)/2;x.fillStyle='#fff';rr(x,X,y,w,h,14*u);x.fill();x.fillStyle='#14234a';x.textAlign='center';x.font=`700 ${36*u}px Onest,sans-serif`;x.fillText(a,this.W/2,y+48*u);if(b){x.font=`500 ${28*u}px Onest,sans-serif`;x.fillStyle='#4a5878';x.fillText(b,this.W/2,y+90*u)}x.globalAlpha=1}
  hook(s,lt,sc){if(!s)return;const x=this.x,P=this.P,u=this.u,W=this.W,sheet=['drawing','spec','cad'].includes(sc.type);let z=(W>this.H?62:74)*u,L;do{x.font=`${FONTS[P.font]||800} ${z}px "${P.font}",sans-serif`;L=wrap(x,s,W-150*u);z*=.93}while((L.length>3||L.some(l=>x.measureText(l).width>W-140*u))&&z>26*u);z/=.93;
    const a=out(cl(lt/.25)),y0=this.H*(W>this.H?.13:sheet?.115:.12);x.textAlign='center';x.globalAlpha=a;L.forEach((l,i)=>{const w=x.measureText(l).width+44*u,y=y0+i*z*1.32;x.fillStyle=P.accent;rr(x,W/2-w/2,y-z*.95,w,z*1.3,12*u);x.fill();x.fillStyle='#fff';x.fillText(l,W/2,y)});x.globalAlpha=1}
  caption(s,lt,dur,mode){if(!s||mode==='none')return;const x=this.x,u=this.u,W=this.W,P=this.P,ws=s.split(/\s+/).filter(Boolean),len=ws.map(w=>w.length+2+(/[.!?…]$/.test(w)?5:/[,;:—-]$/.test(w)?2:0)),sum=len.reduce((a,b)=>a+b,0);let acc=0;const T0=ws.map((w,i)=>{const t=acc/sum*dur;acc+=len[i];return t});let cur=0;while(cur<ws.length-1&&T0[cur+1]<=lt)cur++;
    const max=mode==='big'?14:26,groups=[];let g=[],n=0;ws.forEach((w,i)=>{if(g.length&&(n+w.length>max||/[.!?…]$/.test(ws[i-1]))){groups.push(g);g=[];n=0}g.push(i);n+=w.length+1});groups.push(g);g=groups.find(g=>g.includes(cur));
    const z=(mode==='big'?84:58)*u,f=`${FONTS[P.font]||800} ${z}px "${P.font}",sans-serif`;x.font=f;x.textAlign='left';const sp=x.measureText(' ').width,lines=[[]];let w=0;for(const i of g){const c=x.measureText(up(ws[i])).width;if(w&&w+c>W-150*u){lines.push([]);w=0}lines.at(-1).push([i,c]);w+=c+sp}
    let y=this.H*(this.split?.905:W>this.H?.86:.775)-(this.split?(lines.length-1)*z*1.28:0);lines.forEach((l,r)=>{const tw=l.reduce((a,b)=>a+b[1]+sp,-sp);let X=(W-tw)/2;const Y=y+r*z*1.28;if(mode==='plate'){x.fillStyle='rgba(12,20,40,.82)';rr(x,X-26*u,Y-z*.98,tw+52*u,z*1.32,12*u);x.fill()}
      for(const [i,c] of l){const on=i===cur;if(mode!=='plate'){x.lineJoin='round';x.strokeStyle='rgba(10,16,32,.92)';x.lineWidth=z*.2;x.strokeText(up(ws[i]),X,Y)}if(mode==='pill'&&on){x.fillStyle=P.accent;rr(x,X-10*u,Y-z*.88,c+20*u,z*1.16,10*u);x.fill()}x.fillStyle=on&&(mode==='big'||mode==='karaoke'||mode==='plate')?(P.hi||'#ffc72e'):on&&mode==='pill'?'#fff':'#fff';x.fillText(up(ws[i]),X,Y);X+=c+sp}});
    function up(s){return mode==='big'?s.toUpperCase():s}}
  pic(id,lt){const m=id&&this.media.get(id);if(!m)return;if(m.video){m.want=m.video.duration?lt%m.video.duration:0;return m.video.readyState>=2?m.video:null}return m.img}
  cover(p,z=1){const pw=p.videoWidth||p.width,ph=p.videoHeight||p.height,k=Math.max(this.W/pw,this.H/ph)*z;this.x.drawImage(p,(this.W-pw*k)/2,(this.H-ph*k)/2,pw*k,ph*k)}
}
const vr=c=>new Set(c.bars.slice(0,8).flatMap(b=>b.cuts.map(Math.round))).size+Math.min(8,c.bars.length);
function rr(x,a,b,w,h,r){x.beginPath();x.roundRect(a,b,Math.max(0,w),h,r)}
function clip(x,s,w){if(x.measureText(s).width<=w)return s;while(s&&x.measureText(s+'…').width>w)s=s.slice(0,-1);return s+'…'}
function wrap(x,s,w){const L=[''];for(const q of s.split(/\s+/)){const t=(L.at(-1)+' '+q).trim();if(L.at(-1)&&x.measureText(t).width>w)L.push(q);else L[L.length-1]=t}return L}
function line(x,a,b,c,d,u){x.beginPath();x.moveTo(a,b);x.lineTo(c,d);const v=a===c;for(const[p,q]of[[a,b],[c,d]]){x.moveTo(p-(v?10*u:0),q-(v?0:10*u));x.lineTo(p+(v?10*u:0),q+(v?0:10*u))}x.stroke()}
function lab(x,s,a,b,u){const w=x.measureText(s).width+14*u;const f=x.fillStyle;x.fillStyle='#fff';x.fillRect(a-w/2,b-17*u,w,34*u);x.fillStyle=f;x.fillText(s,a,b+9*u)}
export const plural=(n,a,b,c)=>n%10===1&&n%100!==11?a:n%10>1&&n%10<5&&(n%100<10||n%100>20)?b:c;
