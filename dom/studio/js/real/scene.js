// Мост между студией и движком 2.0: свой рендерер, речь → губы, номера слоёв, подписи деталей.
import * as T from 'three';
import {World,LAYERS} from './world.js';
import {VNAMES,STEPS} from './villa.js';
import {RSHOTS,state} from './shots.js';
import {cl,ss} from './tex.js';
let W,R;const world=()=>{if(!W){R=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});W=new World(R)}return W};
export const real={get world(){return world()},shots:RSHOTS,names:VNAMES,layers:LAYERS,stats:k=>{const h=world().house(k);return{parts:h.parts.length,area:h.area,name:h.name,list:h.list}}};
// Огибающая голоса: 50 точек в секунду, один раз на запись
const env=v=>v.env??=(()=>{const n=Math.round(v.rate/50),a=new Float32Array(Math.ceil(v.pcm.length/n)+1);let mx=1e-4;for(let i=0;i<a.length;i++){let s=0;for(let k=i*n,e=Math.min(v.pcm.length,k+n);k<e;k++)s+=v.pcm[k]**2;a[i]=Math.sqrt(s/n);mx=Math.max(mx,a[i])}for(let i=0;i<a.length;i++)a[i]=Math.min(1,a[i]/mx*1.5);return a})();
const at=(a,t)=>{const x=t*50,i=Math.floor(x);return i<0||i>=a.length-1?0:a[i]+(a[i+1]-a[i])*(x-i)};
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,Math.max(0,w),h,r)};
export function drawReal(E,sc,k,lt,d,t,voice){const w=world(),x=E.x,cw=E.W,ch=E.H,u=E.u,sh=RSHOTS[sc.view]?sc.view:'dawn',ho=VNAMES[sc.rh]?sc.rh:'aframe',q=E.realScale||1;
  let m=0,a=0;const tv=lt-.12;if(voice){const e=env(voice);m=(at(e,tv-.02)+at(e,tv+.02))/2;for(let i=-6;i<=6;i++)a+=at(e,tv+i*.05)/13;a=cl(a*2)}
  const S=state(sh,{k,lt,d,t,a,m,house:ho,loc:sc.loc,season:sc.season,vfog:sc.vfog,n:cl(sc.layer??0,0,7)}),rw=Math.round(cw*q/2)*2,rh=Math.round(ch*q/2)*2;
  if(cw>ch){S.fov*=.62;S.shift=0}
  R.setSize(rw,rh,false);w.render(S,t,rw,rh);x.imageSmoothingQuality='high';x.drawImage(R.domElement,0,0,cw,ch);
  if(RSHOTS[sh].layer&&sc.num!==false)layer(E,sc.layer|0,k,lt);
  if(S.build!=null&&S.house&&S.build<5.99&&S.build>.02&&!sc.text&&sh!=='forms'){const h=w.house(S.house);step(E,h,STEPS[Math.min(5,S.build|0)],lt)}
  else if(S.house&&['form','skin'].includes(sh)&&S.build>=5.9)step(E,w.house(S.house),VNAMES[S.house],9,1);
  if(RSHOTS[sh].labels)labels(E,w,S,k,RSHOTS[sh].labels)}
function layer(E,n,k,lt){const x=E.x,W=E.W,u=E.u,L=LAYERS[n],m=70*u,g=9*u,y=E.H*(E.H>W?.115:.07),bw=(W-m*2-g*7)/8;for(let i=0;i<8;i++){x.fillStyle='rgba(255,255,255,.28)';rr(x,m+i*(bw+g),y,bw,9*u,5*u);x.fill();const f=i<n?1:i===n?ss(0,.55,lt):0;if(f>0){x.fillStyle=i===n?E.P.accent:'#fff';rr(x,m+i*(bw+g),y,bw*f,9*u,5*u);x.fill()}}
  const a=ss(0,.3,lt),yy=y+128*u;x.globalAlpha=a;x.textAlign='left';x.textBaseline='alphabetic';x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=18*u;x.fillStyle='#fff';x.font=`800 ${112*u}px Onest,sans-serif`;const N=String(n+1),nw=x.measureText(N).width;x.fillText(N,m,yy);x.shadowBlur=0;
  x.font=`700 ${46*u}px Onest,sans-serif`;const lw=x.measureText(L[0]).width;x.fillStyle=E.P.accent;rr(x,m+nw+26*u,yy-86*u,lw+44*u,64*u,32*u);x.fill();x.fillStyle='#fff';x.fillText(L[0],m+nw+48*u,yy-38*u);x.shadowBlur=12*u;x.font=`500 ${31*u}px Onest,sans-serif`;x.fillText(L[1],m+nw+30*u,yy+14*u);x.shadowBlur=0;x.globalAlpha=1}
function step(E,h,name,lt,done){const x=E.x,u=E.u,W=E.W,m=70*u,y=E.H*(E.H>W?.125:.08),a=ss(0,.35,lt),n=done?h.parts.length:h.shown;x.globalAlpha=a;x.textAlign='left';x.textBaseline='alphabetic';x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=16*u;x.fillStyle='#fff';x.font=`800 ${88*u}px Onest,sans-serif`;x.fillText(n,m,y+62*u);const nw=x.measureText(n).width;x.shadowBlur=10*u;x.font=`500 ${30*u}px Onest,sans-serif`;x.fillText('из '+h.parts.length+' деталей',m+nw+20*u,y+60*u);x.shadowBlur=0;
  x.font=`700 ${40*u}px Onest,sans-serif`;const w=x.measureText(name).width;x.fillStyle=E.P.accent;rr(x,m,y+88*u,w+44*u,60*u,30*u);x.fill();x.fillStyle='#fff';x.fillText(name,m+22*u,y+132*u);x.globalAlpha=1}
const V=new T.Vector3();
function labels(E,w,S,k,mode){const h=w.house(S.house),x=E.x,u=E.u,W=E.W,H=E.H,a=ss(.28,.42,k);if(a<=0)return;const want=mode===2?(S.house==='dome'?['Панель кровельная','Ребро каркаса','Панель внутренняя']:['Лист кровельный','Плита утеплителя','Доска внутренняя']):null;const seen=new Map();
  for(const q of h.parts){if(want?!want.includes(q.name):/Свая|Подкос|Балка|Лага/.test(q.name))continue;V.copy(q.mesh.position);if(!q.geo.boundingBox)q.geo.computeBoundingBox();q.geo.boundingBox.getCenter(P2);V.add(P2);if(mode===2&&V.z<-3.5)continue;V.project(w.cam);if(V.z>1)continue;const X=(V.x+1)/2*W,Y=(1-V.y)/2*H;if(X<W*.06||X>W*.94||Y<H*.2||Y>H*.76)continue;const o=seen.get(q.name),s=-q.pos.z*.6+q.pos.x*.3+Math.abs(q.pos.y-3)*.2;if(!o||s<o.s)seen.set(q.name,{X,Y,s,n:(o?.n||0)})}
  const pr=want||['Лист кровельный','Плита утеплителя','Нога рамы','Стеклопакет','Доска внутренняя','Доска пола','Конёк','Ригель','Стекло треугольное','Панель кровельная','Ребро каркаса','Панель внутренняя','Колонна','Стропило'];let L=[...seen].map(([n,p])=>({...p,n,c:h.parts.filter(q=>q.name===n).length}));L.sort((p,q)=>(pr.indexOf(p.n)+99)%99-(pr.indexOf(q.n)+99)%99);L=L.slice(0,6).sort((p,q)=>p.Y-q.Y);
  x.globalAlpha=a;x.font=`600 ${29*u}px Onest,sans-serif`;x.textBaseline='middle';const ys=[H*.19,H*.19];L.forEach((p,i)=>{const left=mode===2?0:!/Стекл|пола|Рама/.test(p.n),s=p.n+(mode===2?'':' × '+p.c),ww=x.measureText(s).width+36*u,Y=ys[+left]=Math.max(ys[+left]+76*u,Math.min(p.Y-40*u,H*.66)),X=left?34*u:W-34*u-ww;x.strokeStyle='#fff';x.lineWidth=2.5*u;x.beginPath();x.moveTo(p.X,p.Y);x.lineTo(left?X+ww:X,Y);x.stroke();x.fillStyle=E.P.accent;x.beginPath();x.arc(p.X,p.Y,8*u,0,7);x.fill();x.fillStyle='rgba(14,18,28,.86)';rr(x,X,Y-29*u,ww,58*u,29*u);x.fill();x.fillStyle='#fff';x.textAlign='left';x.fillText(s,X+18*u,Y+1*u)});x.globalAlpha=1;x.textBaseline='alphabetic';}
const P2=new T.Vector3();
