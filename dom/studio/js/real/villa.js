// Дома для скалы: настоящие детали с размерами, фазами сборки и порядком. Ось дома вдоль Z, фасад при z=0 смотрит на +Z.
import * as T from 'three';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const STEPS=['Опоры','Платформа','Каркас','Кровля и стены','Остекление','Терраса'];
// Брус вдоль X с метрической развёрткой: рисунок дерева всегда идёт по длине
export function bar(l,h,w,u0=0,v0=0){const g=new T.BoxGeometry(l,h,w),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));if(nx>.5)u.setXY(i,z*.3+u0,y+v0);else if(ny>.5)u.setXY(i,x/2+u0,z+v0);else u.setXY(i,x/2+u0,y+v0)}return g}
class Kit{constructor(){this.parts=[];this.extra=[];this.s=1}
  r(){this.s=(this.s*16807)%2147483647;return this.s/2147483647}
  add(name,g,m,ph,dims,pos,o={}){const q={name,geo:g,mat:m,ph,dims:dims.map(x=>Math.round(x*1000)).sort((a,b)=>b-a),pos,out:o.out||pos.clone(),shade:this.r(),glow:o.glow||0,noshadow:o.noshadow};(o.extra?this.extra:this.parts).push(q);return q}
  // брус между двумя точками, h по высоте сечения, w по ширине
  beam(name,a,b,h,w,m,ph,o={}){const d=b.clone().sub(a),l=d.length(),g=o.round?rod(l,h/2):bar(l,h,w,this.r(),this.r()),x=d.clone().normalize(),up=o.up||(Math.abs(x.y)>.97?V(0,0,1):V(0,1,0)),z=V().crossVectors(x,up).normalize(),y=V().crossVectors(z,x),M=new T.Matrix4().makeBasis(x,y,z);g.applyMatrix4(M);return this.add(name,g,m,ph,[l,h,w],a.clone().add(b).multiplyScalar(.5),o)}
  box(name,x,y,z,sx,sy,sz,m,ph,o={}){let g;if(sx>=sz)g=bar(sx,sy,sz,this.r(),this.r());else{g=bar(sz,sy,sx,this.r(),this.r());g.rotateY(Math.PI/2)}return this.add(name,g,m,ph,[sx,sy,sz],V(x,y,z),o)}
}
const rod=(l,r)=>{const g=new T.CylinderGeometry(r,r,l,14);g.rotateZ(-Math.PI/2);const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i)*l/2,u.getX(i)*r*6);return g};
function finish(k,meta){const P=k.parts;P.sort((a,b)=>a.ph-b.ph||(a.ordk??0)-(b.ordk??0));const c={};P.forEach((q,i)=>{q.id=i;q.ord=i/P.length;c[q.ph]=(c[q.ph]||0)+1});
  // порядок внутри фазы: каждая фаза получает свой отрезок
  const cnt={};P.forEach(q=>{const j=cnt[q.ph]=(cnt[q.ph]||0)+1;q.loc=(j-1)/c[q.ph]});
  const m=new Map();for(const q of P){const key=q.name+'|'+q.dims.join('×');m.set(key,(m.get(key)||0)+1)}
  return{...meta,parts:P,extra:k.extra,counts:c,list:[...m].map(([a,n])=>({name:a.split('|')[0],dims:a.split('|')[1],n}))}}
const panel=(l,w,ribs=2)=>{ // лист фальцевой кровли: полотно и рёбра
  const a=[bar(l,.018,w)];for(const s of[-1,1]){const r=bar(l,.055,.022);r.translate(0,.035,s*(w/2-.012));a.push(r)}return mergeGeometries(a)};
export const F0=.38; // уровень пола
function piles(k,xs,zs,rock,m='steel'){for(const x of xs)for(const z of zs){const y=rock(x,z);k.beam('Свая стальная',V(x,Math.max(-9,Math.min(y,-.1))-.9,z),V(x,F0-.42,z),.16,.16,m,0,{round:1,out:V(0,-1.2,0)}).ordk=-z+x*.1;if(y<-1.2){const xr=x+1.9;k.beam('Подкос',V(xr,Math.max(rock(xr,z),-6.5)-.3,z),V(x-.1,F0-.5,z),.12,.12,m,0,{round:1,out:V(-1,-1,0)}).ordk=-z+x*.1+.5}}}
function deckAndRail(k,x0,x1,z0,z1,rail){const n=Math.round((x1-x0)/.145);for(let i=0;i<n;i++)k.box('Доска террасная',x0+(i+.5)*(x1-x0)/n,F0-.02,(z0+z1)/2,.138,.04,z1-z0,'deck',5,{out:V(-3,.4+i%3*.25,0)}).ordk=i;
  for(const [a,b] of rail){const d=b.clone().sub(a),l=d.length(),c=Math.max(1,Math.round(l/1.5));for(let i=0;i<=c;i++){const p=a.clone().addScaledVector(d,i/c);k.box('Стойка ограждения',p.x,F0+.55,p.z,.05,1.1,.05,'steel',5,{out:V(-3,1.2,0)}).ordk=40+i}
    for(let i=0;i<c;i++){const p=a.clone().addScaledVector(d,i/c),q=a.clone().addScaledVector(d,(i+1)/c),e=d.clone().normalize().multiplyScalar(.05);k.beam('Стекло ограждения',p.add(e).setY(F0+.55),q.sub(e).setY(F0+.55),.92,.012,'glassr',5,{out:V(-3.6,1,0),noshadow:1}).ordk=50+i}
    k.beam('Поручень',a.clone().setY(F0+1.12),b.clone().setY(F0+1.12),.045,.07,'timber',5,{out:V(-3,1.6,0)}).ordk=60}}
function furniture(k,o={}){const E={extra:1},b=(n,...a)=>k.box(n,...a,0,E),z=o.z??-3,F=F0;
  b('Ковёр',0,F+.02,z+.6,3,.02,2.3,'rug');b('Диван',-1.75,F+.22,z+.4,.85,.36,2.1,'sofa');b('Спинка',-2.1,F+.55,z+.4,.2,.5,2.1,'sofa');for(const s of[-.5,.5])b('Подушка',-1.7,F+.46,z+.4+s,.75,.14,.96,'sofa');b('Подушка малая',-1.85,F+.66,z+1.1,.16,.36,.4,'accent');
  b('Столик',0,F+.32,z+.6,.7,.05,1.1,'timber');for(const s of[-.4,.4])b('Ножка',0,F+.16,z+.6+s,.5,.3,.05,'steel');b('Книги',.05,F+.37,z+.4,.22,.05,.3,'accent');
  // печь с трубой
  k.add('Печь',new T.CylinderGeometry(.33,.36,1.05,28),'steel',0,[1,.6,.6],V(1.75,F+.55,z-.5),E);k.add('Огонь',new T.BoxGeometry(.34,.36,.02).rotateY(-.75),'fire',0,[.3,.3,.02],V(1.51,F+.6,z-.27),{...E,glow:1,noshadow:1});k.add('Труба',new T.CylinderGeometry(.08,.08,o.pipe||4.2,16),'steel',0,[4,.16,.16],V(1.75,F+1+(o.pipe||4.2)/2,z-.5),E);
  // кухня в глубине
  const kz=o.kz??-8.9;b('Кухня',0,F+.45,kz,2.6,.88,.6,'cab');b('Столешница',0,F+.91,kz,2.7,.05,.66,'stonet');b('Полка',0,F+1.6,kz-.15,2.1,.04,.28,'timber');for(let i=0;i<7;i++)b('Посуда',-.9+i*.3,F+1.7,kz-.15,.09,.12+.05*(i%3),.09,i%3?'plaster':'accent');
  b('Стол',.2,F+.74,kz+1.7,1.5,.05,.8,'timber');for(const s of[-.65,.65])b('Опора стола',.2+s,F+.36,kz+1.7,.06,.72,.6,'steel');for(const s of[-.45,.45])for(const t of[-1,1]){b('Стул',.2+s,F+.45,kz+1.7+t*.62,.42,.04,.42,'cab');b('Спинка стула',.2+s,F+.72,kz+1.7+t*.82,.42,.4,.03,'cab')}
  for(const [x,y,zz,l] of o.lamps||[[0,2.35,kz+1.7,.8],[-1.1,2.2,z+.4,2.2]]){k.add('Лампа',new T.SphereGeometry(.13,20,14),'bulb',0,[.2,.2,.2],V(x,F+y,zz),{...E,glow:1,noshadow:1});k.add('Шнур',new T.CylinderGeometry(.006,.006,l,6),'steel',0,[l,.01,.01],V(x,F+y+.1+l/2,zz),{...E,noshadow:1})}}
export function aframe(rock){const k=new Kit(),W=3.7,H=7.3,L=10,F=F0,Y=F+H,tz=2.2,dx=-6.3;
  piles(k,[-5.6,-3.3,0,3.3],[-9.6,-6.6,-3.6,-.6,1.7],rock);
  for(const x of[-5.6,-3.3,0,3.3])k.box('Балка двутавровая',x,F-.33,(tz-L)/2,.16,.26,L+tz,'steel',1,{out:V(0,-.8,2)}).ordk=x;
  for(let i=0;i<=24;i++)k.box('Лага',(dx+W)/2,F-.13,-L+.05+i*(L+tz-.1)/24,W-dx,.16,.06,'timber',1,{out:V(-1.6,-.2,0)}).ordk=10+i;
  for(let i=0;i<34;i++)k.box('Доска пола',-W+.11+i*(2*W-.2)/33.4,F-.02,-L/2,.2,.04,L-.1,'floor',1,{out:V(0,.6+(i%3)*.3,0)}).ordk=50+i;
  const n=9,sl=Math.hypot(W,H),ux=V(W,-H,0).normalize(),nr=V(H,W,0).normalize();
  for(let i=0;i<n;i++){const z=-.12-i*(L-.24)/(n-1);for(const s of[-1,1])k.beam('Нога рамы',V(s*W,F,z),V(s*.03,Y,z),.24,.12,'glulam',2,{out:V(s*2.6,.8,0),up:V(0,0,1)}).ordk=i*4+(s>0?1:0);
    k.beam('Ригель',V(-W*(1-4.9/H)+.05,F+4.9,z),V(W*(1-4.9/H)-.05,F+4.9,z),.2,.1,'glulam',2,{out:V(0,2.4,0)}).ordk=i*4+2;k.box('Коньковая пластина',0,Y-.42,z+.07,.5,.4,.012,'steel',2,{out:V(0,3,0)}).ordk=i*4+3}
  for(const s of[-1,1])for(let j=0;j<6;j++){const t=.08+j*.17,p=V(s*W*(1-t),F+H*t,0).addScaledVector(V(s*nr.x,nr.y,0),.17);k.beam('Прогон',p.clone().setZ(-L),p.clone().setZ(0),.06,.12,'timber',2,{out:V(s*2,1.2,0),up:V(s*nr.x,nr.y,0)}).ordk=60+j}
  // скат: внутренняя обшивка, утеплитель, металл
  for(const s of[-1,1]){const nn=V(s*nr.x,nr.y,0),mid=V(s*W/2,F+H/2,0),dir=V(-s*W,H,0).normalize(),B=new T.Matrix4().makeBasis(dir,nn,V().crossVectors(dir,nn));
    const put=(name,g,m,off,z,l,w,h,o,ord)=>{g.applyMatrix4(B);const q=k.add(name,g,m,3,[l,w,h],mid.clone().addScaledVector(nn,off).addScaledVector(dir,off*.985).setZ(z),{out:nn.clone().multiplyScalar(o).add(V(0,0,0))});q.ordk=ord;return q};
    for(let i=0;i<20;i++)put('Доска внутренняя',bar(sl-.12,.025,.485,k.r(),k.r()),'pine',.135,-.25-i*.5,sl-.12,.48,.025,.7,i*.1+(s>0?.05:0));
    for(let i=0;i<8;i++)put('Плита утеплителя',bar(sl-.2,.14,1.22,k.r(),k.r()),'wool',.27,-.64-i*1.245,sl-.2,1.2,.14,1.7,10+i);
    for(let i=0;i<20;i++)put('Лист кровельный',panel(sl+.54,.515),'roof',.4,-.02-i*.515,sl+.54,.5,.05,2.9,20+i+(s>0?.5:0)).pos.addScaledVector(dir,.12)}
  {const q=.2,e=q*H/W,sh=new T.Shape([[0,.05],[q,.05-e],[q-.03,.03-e],[0,-.03],[-q+.03,.03-e],[-q,.05-e]].map(p=>new T.Vector2(...p))),g=new T.ExtrudeGeometry(sh,{depth:L+.5,bevelEnabled:false});g.translate(0,0,-(L+.5)/2);k.add('Конёк',g,'roof',3,[L+.5,.4,.03],V(0,Y+.93,-L/2),{out:V(0,3.6,0)}).ordk=50}
  // задний фронтон
  for(let i=0;i<24;i++){const x=-W+.16+i*(2*W-.3)/23,h=H*(1-Math.abs(x)/W)+.05;if(h>.25)k.beam('Доска фронтона',V(x,F,-L+.02),V(x,F+h,-L+.02),.03,.312,'clad',3,{out:V(0,.3,-2.4)}).ordk=60+i}
  // передний фронтон: стойки, ригели, стекло
  const fx=[-2.5,-1.25,0,1.25,2.5],hh=x=>H*(1-Math.abs(x)/W);
  for(const x of fx)k.beam('Стойка фасада',V(x,F,-.02),V(x,F+hh(x)-.12,-.02),.07,.14,'dark',4,{out:V(0,.2,1.6)}).ordk=x+3;
  for(const y of[2.45,4.6])k.beam('Импост',V(-W*(1-y/H)+.05,F+y,-.02),V(W*(1-y/H)-.05,F+y,-.02),.07,.12,'dark',4,{out:V(0,.4,1.8)}).ordk=8+y;
  const cols=[-W,...fx,W],rows=[0,2.45,4.6,H];for(let c=0;c<6;c++)for(let r=0;r<3;r++){const a=cols[c],b=cols[c+1],y0=rows[r],y1=rows[r+1],xl=y=>W*(1-y/H),pt=[];const poly=[[a,y0],[b,y0],[b,y1],[a,y1]];// отсечение скатами
      let P=poly;for(const s of[-1,1]){const f=p=>xl(p[1])-s*p[0]-.06,o=[];for(let i=0;i<P.length;i++){const A=P[i],B=P[(i+1)%P.length],fa=f(A),fb=f(B);if(fa>=0)o.push(A);if(fa*fb<0){const t=fa/(fa-fb);o.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t])}}P=o}if(P.length<3)continue;
      let ar=0,cx=0,cy=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];ar+=p[0]*q[1]-q[0]*p[1];cx+=p[0];cy+=p[1]});if(Math.abs(ar)/2<.12)continue;cx/=P.length;cy/=P.length;const s=new T.Shape(P.map(p=>new T.Vector2((p[0]-cx)*.985,(p[1]-cy)*.985)));const door=r===0&&(c===2||c===3);
      k.add(door?'Дверь раздвижная':'Стеклопакет',new T.ExtrudeGeometry(s,{depth:.03,bevelEnabled:false}),'glass',4,[Math.max(...P.map(p=>p[0]))-Math.min(...P.map(p=>p[0])),y1-y0,.03],V(cx,F+cy,door&&c===3?.05:-.03),{out:V(0,.2,2.6),noshadow:1}).ordk=20+r*6+c}
  k.box('Ручка',-.12,F+1.05,.06,.03,.5,.04,'steel',4,{out:V(0,0,2.8)}).ordk=60;
  // антресоль
  for(let i=0;i<5;i++)k.box('Балка антресоли',0,F+2.62,-9.6+i*1.2,W*1.22,.18,.1,'glulam',2,{out:V(0,1.6,0)}).ordk=70+i;for(let i=0;i<12;i++)k.box('Настил антресоли',-2.12+i*.385,F+2.74,-7.2,.38,.04,5.2,'floor',2,{out:V(0,2,0)}).ordk=80+i;
  const E={extra:1};furniture(k,{z:-2.7,kz:-9.3,pipe:5.4,lamps:[[.2,2.0,-7.6,.5],[-.95,2.7,-2.5,2.1],[-.2,3.4,-1.9,1.4]]});k.box('Кровать',0,F+3.02,-7.4,1.7,.32,2.1,'timber',0,E);k.box('Матрас',0,F+3.26,-7.4,1.62,.2,2.02,'linen',0,E);k.box('Плед',0,F+3.38,-6.95,1.66,.05,1.1,'accent',0,E);for(const s of[-.4,.4])k.box('Подушка',s,F+3.42,-8.1,.6,.14,.4,'linen',0,E);for(const x of[-1.9,-1.2,-.5,.2,.9,1.6])k.box('Балясина',x,F+3.2,-4.62,.04,.9,.04,'steel',0,E);k.box('Перила',0,F+3.66,-4.62,4,.05,.06,'timber',0,E);
  for(let i=0;i<9;i++)k.box('Ступень',2.05-i*.0,F+.28+i*.29,-3.2-i*.17,.7,.05,.24,'timber',0,E);
  deckAndRail(k,dx,-W-.06,-L,0,[[V(dx+.05,0,-L),V(dx+.05,0,tz-.05)],[V(dx+.05,0,-L+.03),V(-W-.3,0,-L+.03)]]);
  for(let i=0;i<15;i++)k.box('Доска террасная',(dx+W)/2,F-.02,.08+i*.145,W-dx,.04,.138,'deck',5,{out:V(-1,.5+i%3*.25,1.6)}).ordk=30+i;
  for(let i=0;i<2;i++)k.box('Ступень крыльца',.2,F-.14-i*.13,tz+.17+i*.3,3.4,.06,.32,'deck',5,{out:V(0,.3,2.4)}).ordk=80+i;
  k.beam('Дымоход',V(1.75,F+4.4,-3.2),V(1.75,F+7.5,-3.2),.24,.24,'steel',5,{round:1,out:V(1,3,0)}).ordk=90;
  return finish(k,{key:'aframe',name:'Дом-треугольник',size:[2*W,H,L],area:Math.round(2*W*L*.86+22),center:V(0,F+2.6,-4.6),door:V(-.6,F,.6),focus:V(0,3.2,-3)})}
export function modern(rock){const k=new Kit(),F=F0,W=4.1,L=10.4,H=2.9,dx=-6.3,tz=2.2;
  piles(k,[-5.6,-3.3,0,3.6],[-10,-7,-4,-1,1.7],rock);
  for(const x of[-5.6,-3.3,0,3.6])k.box('Балка двутавровая',x,F-.33,(tz-L)/2,.16,.26,L+tz,'steel',1,{out:V(0,-.8,2)}).ordk=x;
  for(let i=0;i<=22;i++)k.box('Лага',(dx+W)/2,F-.13,-L+.05+i*(L+tz-.1)/22,W-dx,.16,.06,'timber',1,{out:V(-1.6,-.2,0)}).ordk=10+i;
  for(let i=0;i<20;i++)k.box('Доска пола',-W+.2+i*(2*W-.3)/19.4,F-.02,-L/2,.4,.04,L-.1,'floor',1,{out:V(0,.6+(i%3)*.3,0)}).ordk=50+i;
  const posts=[[-W+.1,-.1],[0,-.1],[W-.1,-.1],[-W+.1,-3.5],[W-.1,-3.5],[-W+.1,-7],[W-.1,-7],[-W+.1,-L+.1],[0,-L+.1],[W-.1,-L+.1]];
  posts.forEach(([x,z],i)=>k.beam('Колонна',V(x,F,z),V(x,F+H,z),.16,.16,'dark',2,{out:V(x*.4,.8,z*.1)}).ordk=i);
  for(const z of[-.1,-3.5,-7,-L+.1])k.beam('Балка перекрытия',V(-W-1,F+H+.14,z),V(W+.2,F+H+.14,z),.28,.14,'glulam',2,{out:V(0,1.8,0)}).ordk=20-z;
  for(let i=0;i<14;i++)k.box('Стропило',-W-.7+i*.7,F+H+.36,-L/2+.6,.08,.18,L+2,'glulam',2,{out:V(0,2.6,0)}).ordk=40+i;
  for(let i=0;i<16;i++)k.box('Подшивка',-W-.72+i*.6,F+H+.25,-L/2+.6,.58,.02,L+1.9,'pine',3,{out:V(0,1.2,0)}).ordk=i;
  for(let i=0;i<8;i++)k.box('Плита утеплителя',-W+.1+i*1.15,F+H+.55,-L/2+.6,1.12,.18,L+1.8,'wool',3,{out:V(0,3.2,0)}).ordk=20+i;
  for(let i=0;i<18;i++){const g=panel(L+2.1,.55);g.rotateY(Math.PI/2);k.add('Лист кровельный',g,'roof',3,[L+2.1,.55,.05],V(-W-.77+i*.545,F+H+.68,-L/2+.6),{out:V(0,4.2,0)}).ordk=30+i}
  k.box('Парапет',-.1,F+H+.5,1.62,2*W+1.8,.46,.06,'dark',3,{out:V(0,2,2)}).ordk=50;k.box('Парапет боковой',-W-1.05,F+H+.5,-L/2+.6,.06,.46,L+2.1,'dark',3,{out:V(-2,2,0)}).ordk=51;k.box('Парапет боковой',W+.85,F+H+.5,-L/2+.6,.06,.46,L+2.1,'dark',3,{out:V(2,2,0)}).ordk=52;
  for(let i=0;i<26;i++)k.beam('Доска стены',V(W-.02,F,-.3-i*.4),V(W-.02,F+H,-.3-i*.4),.404,.03,'clad',3,{out:V(2.6,.3,0),up:V(0,0,1)}).ordk=60+i;
  for(let i=0;i<20;i++)k.beam('Доска стены',V(-W+.2+i*.41,F,-L+.02),V(-W+.2+i*.41,F+H,-L+.02),.03,.414,'clad',3,{out:V(0,.3,-2.6)}).ordk=90+i;
  const pane=(a,b,o,ord)=>{k.beam('Стеклопакет',a.clone().setY(F+H/2),b.clone().setY(F+H/2),H-.1,.03,'glass',4,{out:o,noshadow:1}).ordk=ord;k.beam('Рама',a.clone().setY(F+.05),b.clone().setY(F+.05),.09,.09,'dark',4,{out:o}).ordk=ord;k.beam('Стойка фасада',a.clone().setY(F),a.clone().setY(F+H),.06,.1,'dark',4,{out:o}).ordk=ord};
  for(let i=0;i<6;i++)pane(V(-W+.15+i*1.32,0,-.05),V(-W+.15+(i+1)*1.32-.04,0,-.05),V(0,.2,2.6),i);for(let i=0;i<7;i++)pane(V(-W+.05,0,-.15-i*1.45),V(-W+.05,0,-.15-(i+1)*1.45+.04),V(-2.6,.2,0),10+i);
  furniture(k,{z:-3,kz:-9.6,pipe:2,lamps:[[.2,1.9,-7.9,.7],[-1.4,2.0,-2.6,.6],[1.2,2.1,-1.6,.5]]});
  deckAndRail(k,dx,-W-.06,-L,0,[[V(dx+.05,0,-L),V(dx+.05,0,tz-.05)],[V(dx+.05,0,-L+.03),V(-W-.3,0,-L+.03)]]);
  for(let i=0;i<15;i++)k.box('Доска террасная',(dx+W)/2,F-.02,.08+i*.145,W-dx,.04,.138,'deck',5,{out:V(-1,.5+i%3*.25,1.6)}).ordk=30+i;for(let i=0;i<2;i++)k.box('Ступень крыльца',.2,F-.14-i*.13,tz+.17+i*.3,3.4,.06,.32,'deck',5,{out:V(0,.3,2.4)}).ordk=80+i;
  return finish(k,{key:'modern',name:'Дом-терраса',size:[2*W,H+.8,L],area:Math.round(2*W*L+24),center:V(0,F+1.9,-4.6),focus:V(0,2.4,-3)})}
// Купол: рёбра и панели на сфере, разбивка 3V
export function dome(rock){const k=new Kit(),F=F0,R=4.5,cz=-4.9,dx=-6.3,tz=2.2,L=10;
  piles(k,[-5.6,-3.3,0,3.3],[-9.6,-6.6,-3.6,-.6,1.7],rock);
  for(const x of[-5.6,-3.3,0,3.3])k.box('Балка двутавровая',x,F-.33,(tz-L)/2,.16,.26,L+tz,'steel',1,{out:V(0,-.8,2)}).ordk=x;for(let i=0;i<=22;i++)k.box('Лага',-1.1,F-.13,-L+.05+i*(L+tz-.1)/22,10.4,.16,.06,'timber',1,{out:V(-1.6,-.2,0)}).ordk=10+i;
  for(let i=0;i<72;i++)k.box('Доска террасная',dx+.07+i*.145,F-.02,(tz-L)/2,.138,.04,L+tz,'deck',1,{out:V(0,.5+i%3*.3,0)}).ordk=50+i;
  const ico=new T.IcosahedronGeometry(1,2),p=ico.attributes.position,rot=new T.Matrix4().makeRotationX(-.5536),vs=[],key=v=>v.toArray().map(x=>x.toFixed(3)).join(),ed=new Map(),hub=new Map();
  for(let i=0;i<p.count;i+=3){const t=[0,1,2].map(j=>V().fromBufferAttribute(p,i+j).applyMatrix4(rot).normalize());vs.push(t)}
  const O=V(0,F+.35,cz),S=v=>O.clone().add(V(v.x*R,v.y*R*1.02,v.z*R));let j=0;
  for(const t of vs){const c=t[0].clone().add(t[1]).add(t[2]).divideScalar(3);if(c.y<.02)continue;const front=c.z>.62&&c.y<.75,door=c.z>.86&&c.y<.4;for(let a=0;a<3;a++){const A=t[a],B=t[(a+1)%3],K=[key(A),key(B)].sort().join('|');if(!ed.has(K))ed.set(K,[A,B]);hub.set(key(A),A)}
    if(door)continue;const q=t.map(v=>S(v)),m=q[0].clone().add(q[1]).add(q[2]).divideScalar(3),n=V().subVectors(q[1],q[0]).cross(V().subVectors(q[2],q[0])).normalize(),mk=(off,sh,th)=>{const g=new T.BufferGeometry(),P=[],A=q.map(v=>v.clone().sub(m).multiplyScalar(sh).addScaledVector(n,off)),B=A.map(v=>v.clone().addScaledVector(n,th)),uv=[];const tri=(a,b,c)=>{for(const v of[a,b,c]){P.push(v.x,v.y,v.z);uv.push((v.x+v.z)*.5,v.y*.5)}};tri(B[0],B[1],B[2]);tri(A[2],A[1],A[0]);for(let e=0;e<3;e++){const f=(e+1)%3;tri(A[e],A[f],B[f]);tri(A[e],B[f],B[e])}g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g};
    const l=q[0].distanceTo(q[1]),o=n.clone().multiplyScalar(2.2);if(front)k.add('Стекло треугольное',mk(.02,.97,.03),'glass',4,[l,l*.87,.03],m,{out:o,noshadow:1}).ordk=j++;else{k.add('Панель внутренняя',mk(-.08,.985,.025),'pine',3,[l,l*.87,.025],m,{out:n.clone()}).ordk=j++;k.add('Панель кровельная',mk(.05,.985,.03),j%9===4?'copper':'roof',3,[l,l*.87,.03],m,{out:o}).ordk=200+c.y*50+j}}
  let e=0;for(const [A,B] of ed.values()){if(A.y<-.05||B.y<-.05)continue;const a=S(A),b=S(B);if((A.z+B.z)/2>.9&&(A.y+B.y)/2<.33&&A.y>.01&&B.y>.01)continue;const u=a.clone().add(b).multiplyScalar(.5).sub(O).normalize();k.beam('Ребро каркаса',a,b,.14,.06,'glulam',2,{up:u,out:u.clone().multiplyScalar(1.5)}).ordk=a.y+b.y+(e++)*.0001}
  for(const v of hub.values()){if(v.y<-.02)continue;const u=v.clone().normalize(),g=new T.CylinderGeometry(.13,.13,.05,6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),u));k.add('Узел',g,'steel',2,[.26,.26,.05],S(v).addScaledVector(u,.02),{out:u.clone().multiplyScalar(2.2)}).ordk=2*S(v).y+.01}
  furniture(k,{z:-4,kz:-8,pipe:3.1,lamps:[[.1,2.2,-5,1.6],[-1.3,2.4,-3.6,1.2]]});
  deckAndRail(k,dx,dx+.01,-L,0,[[V(dx+.05,0,-L),V(dx+.05,0,tz-.05)],[V(dx+.05,0,-L+.03),V(3.6,0,-L+.03)]]);for(let i=0;i<2;i++)k.box('Ступень крыльца',.2,F-.14-i*.13,tz+.17+i*.3,3.4,.06,.32,'deck',5,{out:V(0,.3,2.4)}).ordk=80+i;
  return finish(k,{key:'dome',name:'Купол',size:[2*R,R*1.1,2*R],area:Math.round(Math.PI*R*R),center:V(0,F+2.1,cz),focus:V(0,2.6,-3)})}
export const VILLAS={aframe,modern,dome};
export const VNAMES={aframe:'Дом-треугольник',modern:'Дом-терраса',dome:'Купол'};
