/* РаДар · живой 3D-радар связей (canvas, без библиотек) */
(function(){
const TAU=Math.PI*2;
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0)/4294967295}
class Radar3D{
 constructor(cv,opt={}){this.cv=cv;this.g=cv.getContext('2d');this.opt=opt;this.nodes=new Map();this.yaw=.6;this.pitch=-.35;this.vy=0;this.vp=0;this.zoom=1;this.t=0;this.drag=null;this.hover=null;this.idle=0;this.cats=[];
  this.rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fit=()=>{const b=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);this.W=b.width;this.H=b.height;cv.width=this.W*d;cv.height=this.H*d;this.g.setTransform(d,0,0,d,0,0)};fit();this.ro=new ResizeObserver(fit);this.ro.observe(cv);
  const pt=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};const pts=new Map();
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,pt(e));this.drag={x:pt(e)[0],y:pt(e)[1],moved:0};this.idle=0});
  cv.addEventListener('pointermove',e=>{const p=pt(e);if(pts.size===2&&pts.has(e.pointerId)){const o=[...pts.entries()].find(([k])=>k!==e.pointerId)[1],old=pts.get(e.pointerId);const d0=Math.hypot(old[0]-o[0],old[1]-o[1]),d1=Math.hypot(p[0]-o[0],p[1]-o[1]);if(d0)this.zoom=Math.max(.6,Math.min(2.2,this.zoom*d1/d0));pts.set(e.pointerId,p);return}
   if(pts.has(e.pointerId))pts.set(e.pointerId,p);
   if(this.drag){const dx=p[0]-this.drag.x,dy=p[1]-this.drag.y;this.drag.moved+=Math.abs(dx)+Math.abs(dy);this.vy=dx*.006;this.vp=dy*.006;this.yaw+=this.vy;this.pitch=Math.max(-1.3,Math.min(1.3,this.pitch+this.vp));this.drag.x=p[0];this.drag.y=p[1];this.idle=0}
   else this.hover=this.pick(p[0],p[1])});
  const up=e=>{pts.delete(e.pointerId);if(this.drag&&this.drag.moved<6){const n=this.pick(...pt(e));if(n&&this.opt.onPick)this.opt.onPick(n.data)}this.drag=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>this.hover=null);
  cv.addEventListener('wheel',e=>{e.preventDefault();this.zoom=Math.max(.6,Math.min(2.2,this.zoom*(e.deltaY<0?1.08:.93)))},{passive:false});
  this.loop=this.loop.bind(this);this.raf=requestAnimationFrame(this.loop)}
 destroy(){cancelAnimationFrame(this.raf);this.ro.disconnect();this.dead=1}
 setCats(c){this.cats=c}
 /* p: {id,m(0..1),cat,color,label,init,data} */
 upsert(list){const now=this.t;const seen=new Set();list.forEach(p=>{seen.add(p.id);const ci=Math.max(0,this.cats.indexOf(p.cat));const h=hash(p.id);
   const lon=(this.cats.length?ci/this.cats.length*TAU:h*TAU)+(h-.5)*.7,lat=(hash(p.id+'y')-.5)*1.9,r=.32+.66*(1-p.m);
   const o=this.nodes.get(p.id);if(o){Object.assign(o,{p,lon,lat,r,data:p.data})}else this.nodes.set(p.id,{p,lon,lat,r,born:now,data:p.data})});
  for(const k of [...this.nodes.keys()])if(!seen.has(k))this.nodes.delete(k)}
 proj(x,y,z){const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
  let X=x*cy-z*sy,Z=x*sy+z*cy;let Y=y*cp-Z*sp;Z=y*sp+Z*cp;const R=Math.min(this.W,this.H)*.4*this.zoom,f=3.2/(3.2+Z);return[this.W/2+X*R*f,this.H/2+Y*R*f,Z,f]}
 pick(x,y){let best=null,bd=22;for(const n of this.nodes.values()){if(!n.s)continue;const d=Math.hypot(n.s[0]-x,n.s[1]-y);if(d<bd){bd=d;best=n}}return best}
 loop(ts){if(this.dead)return;const dt=Math.min(.05,(ts-(this.last||ts))/1000);this.last=ts;this.t+=dt;this.idle+=dt;
  if(!this.drag){this.yaw+=this.vy;this.vy*=.93;this.vp*=.9;if(this.idle>1.5&&!this.rm)this.yaw+=dt*.18}
  this.draw();this.raf=requestAnimationFrame(this.loop)}
 draw(){const g=this.g,W=this.W,H=this.H,t=this.t,ac='#FFB21A';if(!W)return;g.clearRect(0,0,W,H);
  const fg=getComputedStyle(document.documentElement).getPropertyValue('--fg').trim()||'#F1EEE6';
  const C=[W/2,H/2],Rs=Math.min(W,H)*.4*this.zoom;
  const glow=g.createRadialGradient(C[0],C[1],0,C[0],C[1],Rs*1.15);glow.addColorStop(0,'rgba(255,178,26,.16)');glow.addColorStop(1,'rgba(255,178,26,0)');g.fillStyle=glow;g.fillRect(0,0,W,H);
  /* сетка сферы */
  g.lineWidth=1;const line=(pts,a)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.strokeStyle=fg;g.globalAlpha=a;g.stroke();g.globalAlpha=1};
  for(let la=-60;la<=60;la+=30){const pts=[];for(let k=0;k<=64;k++){const lo=k/64*TAU,cl=Math.cos(la*Math.PI/180);pts.push(this.proj(Math.cos(lo)*cl,Math.sin(la*Math.PI/180),Math.sin(lo)*cl))}line(pts,la===0?.22:.08)}
  for(let k=0;k<12;k++){const lo=k/12*TAU,pts=[];for(let j=0;j<=40;j++){const la=-Math.PI/2+j/40*Math.PI;pts.push(this.proj(Math.cos(lo)*Math.cos(la),Math.sin(la),Math.sin(lo)*Math.cos(la)))}line(pts,.06)}
  [.33,.66].forEach(r=>{const pts=[];for(let k=0;k<=64;k++){const lo=k/64*TAU;pts.push(this.proj(Math.cos(lo)*r,0,Math.sin(lo)*r))}line(pts,.14)});
  /* подписи кластеров */
  g.font='700 11px Manrope,system-ui,sans-serif';g.textAlign='center';this.cats.forEach((c,i)=>{const lo=i/this.cats.length*TAU,p=this.proj(Math.cos(lo)*1.12,0,Math.sin(lo)*1.12);g.fillStyle=fg;g.globalAlpha=.18+.3*(1-(p[2]+1)/2);g.fillText(c,p[0],p[1]);g.globalAlpha=1});
  /* луч-развёртка: вращающаяся меридианная плоскость */
  const sw=(t*.9)%TAU,W2=.5,mer=lo=>{const a=[];for(let j=0;j<=30;j++){const la=-Math.PI/2+j/30*Math.PI;a.push(this.proj(Math.cos(lo)*Math.cos(la),Math.sin(la),Math.sin(lo)*Math.cos(la)))}return a};
  for(let k=0;k<8;k++){const a1=sw-k*W2/8,a2=sw-(k+1)*W2/8,p1=mer(a1),p2=mer(a2).reverse();g.beginPath();[...p1,...p2].forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fillStyle=`rgba(255,178,26,${.16*(1-k/8)})`;g.fill()}
  const sp=mer(sw);g.beginPath();sp.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.strokeStyle=ac;g.globalAlpha=.75;g.lineWidth=2;g.stroke();g.globalAlpha=1;g.lineWidth=1;
  /* узлы */
  const arr=[...this.nodes.values()].map(n=>{const cl=Math.cos(n.lat)*n.r;const x=Math.cos(n.lon)*cl,y=Math.sin(n.lat)*n.r,z=Math.sin(n.lon)*cl;n.s=this.proj(x,y,z);
   let d=((sw-n.lon)%TAU+TAU)%TAU;n.hit=d<.5;return n}).sort((a,b)=>b.s[2]-a.s[2]);
  arr.forEach(n=>{if(n.p.m>.74){g.beginPath();g.moveTo(C[0],C[1]);g.lineTo(n.s[0],n.s[1]);g.strokeStyle=n.p.color;g.globalAlpha=.18*n.s[3];g.setLineDash([3,5]);g.stroke();g.setLineDash([]);g.globalAlpha=1}});
  /* центр — ты */
  const pc=this.proj(0,0,0);g.beginPath();g.arc(pc[0],pc[1],16+2*Math.sin(t*3),0,TAU);g.fillStyle=ac;g.fill();g.fillStyle='#07080A';g.font='800 12px Manrope,system-ui';g.textBaseline='middle';g.fillText(this.opt.me||'ТЫ',pc[0],pc[1]+1);
  arr.forEach(n=>{const [x,y,z,f]=n.s,age=t-n.born,depth=.35+.65*(1-(z+1)/2),r=(4+n.p.m*7)*f*this.zoom;
   if(age<2.2){const q=age/2.2;g.beginPath();g.arc(x,y,r+q*40,0,TAU);g.strokeStyle=n.p.color;g.globalAlpha=(1-q)*.8;g.lineWidth=2;g.stroke();g.lineWidth=1;g.globalAlpha=1}
   const gl=g.createRadialGradient(x,y,0,x,y,r*3.2);gl.addColorStop(0,n.p.color);gl.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=(n.hit?.9:.45)*depth;g.fillStyle=gl;g.beginPath();g.arc(x,y,r*3.2,0,TAU);g.fill();
   g.globalAlpha=depth;g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=n.p.color;g.fill();g.globalAlpha=1;
   if(this.hover===n||(n.p.m>.8&&z<-.1)||n.hit){g.font='700 12px Manrope,system-ui';g.fillStyle=fg;g.globalAlpha=Math.min(1,depth+.2);g.textAlign='left';g.fillText(`${n.p.label} · ${Math.round(n.p.m*100)}%`,x+r+6,y);g.textAlign='center';g.globalAlpha=1}
   if(this.hover===n){g.beginPath();g.arc(x,y,r+6,0,TAU);g.strokeStyle=ac;g.lineWidth=2;g.stroke();g.lineWidth=1}});
  this.cv.style.cursor=this.hover?'pointer':(this.drag?'grabbing':'grab')}
}
window.Radar3D=Radar3D;
})();
