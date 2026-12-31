/* Стык: геометрический движок. Чистые функции без DOM, единицы: мм, Н, МПа.
   Принцип: каждая деталь — плоский контур с толщиной, поэтому один проект печатается, фрезеруется и режется лазером.
   Стержень (пластина на ребре) имеет шипы на концах; два диска узла надеваются на шипы вдоль оси узла и стягиваются болтом. */
(function(root){
const earcut=root.earcut||(typeof require!=='undefined'&&require('./earcut.js'));
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]),nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const V={add,sub,mul,dot,cross,len,nrm};
const TAU=Math.PI*2;

/* ---------- материалы и режимы ---------- */
const PRESETS={
 pla:{group:'print',name:'PLA, 3D-печать',t:4,h:15,disc:4,clr:.2,wall:2,bolt:3,cutter:0,stockS:[256,256],stockD:[256,256],margin:6,gap:2,size:270,rho:1.24,E:3000,sig:20,fill:.62,engrave:.4,top:1,snow:0},
 petg:{group:'print',name:'PETG, 3D-печать',t:4,h:15,disc:4,clr:.25,wall:2.2,bolt:3,cutter:0,stockS:[256,256],stockD:[256,256],margin:6,gap:2,size:270,rho:1.27,E:1900,sig:16,fill:.62,engrave:.4,top:1,snow:0},
 plylaser:{group:'wood',name:'Фанера 4 мм, лазер',t:4,h:22,disc:4,clr:.08,wall:3.5,bolt:4,cutter:0,stockS:[600,400],stockD:[600,400],margin:5,gap:2,size:600,rho:.68,E:7000,sig:10,fill:1,engrave:0,top:2,snow:0},
 plycnc:{group:'wood',name:'Фанера 24/18 мм, ЧПУ',t:24,h:130,disc:18,clr:.3,wall:16,bolt:12,cutter:6,stockS:[2440,1220],stockD:[2440,1220],margin:12,gap:10,size:4000,rho:.68,E:7000,sig:10,fill:1,engrave:0,top:100,snow:1.5},
 board:{group:'wood',name:'Доска 45×245, мастерская',t:45,h:120,disc:21,clr:.8,wall:22,bolt:16,cutter:8,stockS:[6000,245],stockD:[2440,1220],margin:3,gap:8,size:6000,rho:.5,E:10000,sig:11,fill:1,engrave:0,top:100,snow:1.5},
 steel:{group:'metal',name:'Сталь 10/8 мм, лазер',t:10,h:60,disc:8,clr:.2,wall:10,bolt:12,cutter:0,stockS:[2500,1250],stockD:[2500,1250],margin:10,gap:8,size:4000,rho:7.85,E:206000,sig:150,fill:1,engrave:0,top:100,snow:1.5},
 alu:{group:'metal',name:'Алюминий 12/10 мм, фрезер',t:12,h:80,disc:10,clr:.2,wall:9,bolt:10,cutter:4,stockS:[3000,1500],stockD:[3000,1500],margin:10,gap:8,size:4000,rho:2.7,E:70000,sig:90,fill:1,engrave:0,top:100,snow:1.5}
};

/* ---------- генераторы форм: граф из узлов, рёбер и граней ---------- */
function icosphere(f){
 const a=Math.atan(.5),P=[[0,0,1]];
 for(let i=0;i<5;i++)P.push([Math.cos(a)*Math.cos(i*TAU/5),Math.cos(a)*Math.sin(i*TAU/5),Math.sin(a)]);
 for(let i=0;i<5;i++)P.push([Math.cos(a)*Math.cos((i+.5)*TAU/5),Math.cos(a)*Math.sin((i+.5)*TAU/5),-Math.sin(a)]);
 P.push([0,0,-1]);
 const F=[];for(let i=0;i<5;i++){const j=(i+1)%5;F.push([0,1+i,1+j],[1+i,6+i,1+j],[1+j,6+i,6+j],[11,6+j,6+i])}
 const N=[],map=new Map(),T=[];
 const id=p=>{p=nrm(p);const k=p.map(x=>Math.round(x*1e5)).join();if(!map.has(k)){map.set(k,N.length);N.push(p)}return map.get(k)};
 for(const[A,B,C]of F){const g=(i,j)=>id(add(P[A],add(mul(sub(P[B],P[A]),i/f),mul(sub(P[C],P[A]),j/f))));
  for(let i=0;i<f;i++)for(let j=0;j<f-i;j++){T.push([g(i,j),g(i+1,j),g(i,j+1)]);if(i+j<f-1)T.push([g(i+1,j),g(i+1,j+1),g(i,j+1)])}}
 return{N,T}
}
function compact(N,T,E){
 const used=new Set();T.forEach(t=>t.forEach(i=>used.add(i)));(E||[]).forEach(e=>e.forEach(i=>used.add(i)));
 const m=new Map(),nodes=[];[...used].sort((a,b)=>a-b).forEach(i=>{m.set(i,nodes.length);nodes.push({p:N[i].slice()})});
 const es=new Set(),edges=[];const ae=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;if(a!==b&&!es.has(k)){es.add(k);edges.push([Math.min(a,b),Math.max(a,b)])}};
 const faces=T.map(t=>{const f=t.map(i=>m.get(i));ae(f[0],f[1]);ae(f[1],f[2]);ae(f[2],f[0]);return{v:f,kind:'open'}});
 (E||[]).forEach(e=>ae(m.get(e[0]),m.get(e[1])));
 return{nodes,edges,faces}
}
function gridSurface(nu,nv,fn,opt={}){
 const N=[],T=[],w=opt.closed?nu:nu+1,id=(i,j)=>j*w+(opt.closed?((i%nu)+nu)%nu:i);
 for(let j=0;j<=nv;j++)for(let i=0;i<w;i++)N.push(fn(i,j));
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
  const alt=opt.closed?j%2===1:(i+j)%2===1;if(alt)T.push([a,b,c],[a,c,d]);else T.push([a,b,d],[b,c,d])}
 return{N,T,id}
}
const FORMS={
 geo:{name:'Геосфера',kind:'radial'},
 aframe:{name:'Треугольный дом',kind:'frame'},barn:{name:'Дом с двускатной крышей',kind:'frame'},yurt:{name:'Юрта',kind:'frame'},
 vault:{name:'Арочный свод',kind:'frame'},hypar:{name:'Навес-парус',kind:'frame'},tower:{name:'Башня-гиперболоид',kind:'frame'}
};
const FDEF={form:'geo',freq:2,cut:.65,sx:1,sy:1,sz:1,petals:5,petalAmp:0,sharp:0,lean:0,twist:0,rough:0,legs:0,seg:3,bays:3,rise:1,ring:false};
const SHAPES=[
 {id:'reel',name:'Купол из ролика',tag:'геодезика',size:{print:310},p:{form:'geo',freq:2,cut:.3,legs:.95,ring:true}},
 {id:'half',name:'Полусфера 3V',tag:'геодезика',p:{form:'geo',freq:3,cut:.58,ring:true}},
 {id:'drop',name:'Капля',tag:'природа',p:{form:'geo',freq:3,cut:.75,sharp:.8,sz:1.05,ring:true}},
 {id:'pumpkin',name:'Тыква',tag:'природа',p:{form:'geo',freq:4,cut:.62,petals:5,petalAmp:.1,sz:.85,ring:true}},
 {id:'shell',name:'Ракушка',tag:'природа',p:{form:'geo',freq:3,cut:.6,lean:.55,sharp:.3,sx:1.25,ring:true}},
 {id:'cocoon',name:'Кокон',tag:'природа',p:{form:'geo',freq:3,cut:.62,sx:1.75,ring:true}},
 {id:'pebble',name:'Галька',tag:'природа',p:{form:'geo',freq:3,cut:.62,sx:1.35,sz:.72,rough:.09,ring:true}},
 {id:'bud',name:'Бутон',tag:'природа',p:{form:'geo',freq:3,cut:.72,sharp:.45,petals:5,petalAmp:.08,twist:.5,sz:1.1,ring:true}},
 {id:'aframe',name:'Треугольный дом',tag:'дом',p:{form:'aframe',bays:3,seg:2,rise:1.05,ring:true}},
 {id:'barn',name:'Дом с крышей',tag:'дом',p:{form:'barn',bays:3,seg:2,rise:1,ring:true}},
 {id:'yurt',name:'Юрта',tag:'дом',p:{form:'yurt',seg:8,rise:1,ring:true}},
 {id:'vault',name:'Арочный свод',tag:'дом',p:{form:'vault',bays:4,seg:6,rise:1,ring:true}},
 {id:'hypar',name:'Навес-парус',tag:'павильон',p:{form:'hypar',seg:4,rise:.45,ring:true}},
 {id:'tower',name:'Башня',tag:'павильон',p:{form:'tower',seg:10,bays:5,rise:1.3,twist:.6,ring:true}}
];
function generate(q){
 const p={...FDEF,...q};let g;
 if(p.form==='geo'){
  const{N,T}=icosphere(Math.round(p.freq));
  const zc=1-2*p.cut,keep=N.map(v=>v[2]>=zc-1e-6);
  let F=T.filter(t=>t.every(i=>keep[i]));if(!F.length)F=T;
  g=compact(N,F);const full=compact(N,T);let di=0;const used=[...new Set(F.flat())].sort((a,b)=>a-b);
  const bend=n=>{let[x,y,z]=n.p;const fi=Math.atan2(y,x),rr=Math.hypot(x,y),up=Math.max(z,0);
   let k=1+p.petalAmp*Math.cos(p.petals*fi+p.twist*z*2)*(rr*rr);
   k+=p.rough*(Math.sin(3.1*x+1.3)*Math.cos(2.7*y+.4)+.6*Math.sin(2.3*z+2.1*x));
   x*=k;y*=k;z*=k;
   if(p.sharp){const s=1-p.sharp*.42*up*up;x*=s;y*=s;z+=p.sharp*.55*up*up*up}
   x+=p.lean*.6*up*up;
   n.p=[x*p.sx,y*p.sy,z*p.sz]};
  // нормали берём с целой поверхности до среза, поэтому крайние узлы такие же, как внутренние
  const plain=!p.petalAmp&&!p.rough&&!p.sharp&&!p.lean&&p.sx===p.sy&&p.sy===p.sz;const dir=full.nodes.map(n=>n.p.slice());full.nodes.forEach(bend);
  const nn=plain?dir:faceNormals(full.nodes.map(n=>n.p),full.faces);const allUsed=[...new Set(T.flat())].sort((a,b)=>a-b),pos=new Map(allUsed.map((v,i)=>[v,i]));
  g.nodes.forEach((n,i)=>{bend(n);n.n=nn[pos.get(used[i])]});
  if(p.cut<.99){ // почти ровный нижний край выравниваем в одну плоскость
   const cnt=new Map();g.faces.forEach(f=>f.v.forEach((a,k)=>{const b=f.v[(k+1)%3],s=a<b?a+'_'+b:b+'_'+a;cnt.set(s,(cnt.get(s)||0)+1)}));
   const B=new Set();cnt.forEach((c,s)=>{if(c===1)s.split('_').forEach(i=>B.add(+i))});
   const zs=[...B].map(i=>g.nodes[i].p[2]),lo=Math.min(...zs);B.forEach(i=>{if(g.nodes[i].p[2]-lo<.17*p.sz&&!p.legs)g.nodes[i].p[2]=lo});
   if(p.legs>0){ // ножки: каждая опора держит два соседних крайних узла
    const c=[...B].reduce((s,i)=>add(s,mul(g.nodes[i].p,1/B.size)),[0,0,0]),L=[...B].sort((a,b)=>{const A=g.nodes[a].p,C=g.nodes[b].p;return Math.atan2(A[1]-c[1],A[0]-c[0])-Math.atan2(C[1]-c[1],C[0]-c[0])});
    for(let k=0;k<L.length;k+=2){const a=L[k],b=L[(k+1)%L.length],m=mul(add(g.nodes[a].p,g.nodes[b].p),.5),o=nrm([m[0]-c[0],m[1]-c[1],0]),f=g.nodes.length;g.nodes.push({p:[m[0]+o[0]*.12*p.legs,m[1]+o[1]*.12*p.legs,lo-p.legs]});g.edges.push([a,f].sort((x,y)=>x-y),[b,f].sort((x,y)=>x-y));g.faces.push({v:[a,f,b],kind:'open'})}}}
 }else{
  const S=Math.max(1,Math.round(p.seg)),B=Math.max(1,Math.round(p.bays));let N,T,E=[];
  if(p.form==='aframe'||p.form==='barn'){
   const prof=[];const hw=.5,H=p.rise;
   if(p.form==='aframe'){for(let i=0;i<=S;i++)prof.push([-hw+hw*i/S,H*i/S]);for(let i=1;i<=S;i++)prof.push([hw*i/S,H-H*i/S])}
   else{const w=.55*H,r=.95*H;for(let i=0;i<=S;i++)prof.push([-hw,w*i/S]);prof.push([0,r]);for(let i=0;i<=S;i++)prof.push([hw,w-w*i/S])}
   const m=prof.length-1,L=.42*B;
   const s=gridSurface(m,B,(i,j)=>[L*(j/B-.5),prof[i][0],prof[i][1]]);N=s.N;T=s.T.map(t=>[t[0],t[2],t[1]]);
   // торцы: средняя стойка от пола и веер к контуру
   for(const j of[0,B]){const c=N.length;N.push([L*(j/B-.5),0,0]);for(let i=0;i<m;i++){const a=s.id(i,j),b=s.id(i+1,j);T.push(j?[c,b,a]:[c,a,b])}}
  }else if(p.form==='yurt'){
   const n=Math.max(5,S),w=.42*p.rise,r=.5;
   const s=gridSurface(n,1,(i,j)=>[r*Math.cos((i+j*.5)*TAU/n),r*Math.sin((i+j*.5)*TAU/n),w*j],{closed:true});N=s.N;T=s.T;
   const R=[],k=n%2?n:n/2;for(let i=0;i<k;i++)R.push(N.push([.24*Math.cos((i*n/k+.5)*TAU/n),.24*Math.sin((i*n/k+.5)*TAU/n),w+.2*p.rise])-1);
   if(k===n)for(let i=0;i<n;i++){const a=s.id(i,1),b=s.id(i+1,1),c=R[i],d=R[(i+1)%n];T.push([a,b,c],[b,d,c])}
   else for(let i=0;i<k;i++){const a=s.id(2*i,1),b=s.id(2*i+1,1),c=s.id(2*i+2,1);T.push([a,b,R[i]],[b,R[(i+1)%k],R[i]],[b,c,R[(i+1)%k]])}
   const top=N.push([0,0,w+.29*p.rise])-1;for(let i=0;i<k;i++)T.push([R[i],R[(i+1)%k],top]);
  }else if(p.form==='vault'){
   const m=Math.max(3,S),L=.36*B;const s=gridSurface(m,B,(i,j)=>{const a=Math.PI*(1-i/m);return[L*(j/B-.5),.5*Math.cos(a),.5*p.rise*Math.sin(a)]});N=s.N;T=s.T.map(t=>[t[0],t[2],t[1]]);
  }else if(p.form==='hypar'){
   const m=Math.max(2,S);const s=gridSurface(m,m,(i,j)=>{const u=i/m*2-1,v=j/m*2-1;return[(u-v)*.36,(u+v)*.36,.62+p.rise*.62*(-u*v)-(Math.abs(u*v)===1&&u*v>0?.0:0)]});N=s.N;T=s.T;
  }else{
   const n=Math.max(6,S);const s=gridSurface(n,B,(i,j)=>{const v=j/B*2-1,r=.5*Math.sqrt((.36+.64*v*v))*(1-.12*j/B);const a=(i+j*.5)*TAU/n+p.twist*.0;return[r*Math.cos(a),r*Math.sin(a),p.rise*j/B]},{closed:true});N=s.N;T=s.T;
  }
  g=compact(N,T,E)
 }
 let z0=Infinity,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(const n of g.nodes){z0=Math.min(z0,n.p[2]);x0=Math.min(x0,n.p[0]);x1=Math.max(x1,n.p[0]);y0=Math.min(y0,n.p[1]);y1=Math.max(y1,n.p[1])}
 const W=Math.max(x1-x0,y1-y0);
 for(const n of g.nodes)n.p=[(n.p[0]-(x0+x1)/2)/W,(n.p[1]-(y0+y1)/2)/W,(n.p[2]-z0)/W];
 if(!p.ring){const b=g.nodes.map(n=>n.p[2]<1e-4);const cut=e=>b[e[0]]&&b[e[1]];
  g.edges=g.edges.filter(e=>!cut(e));g.faces=g.faces.filter(f=>f.v.filter(i=>b[i]).length<2)}
 return g
}
function faceNormals(P,F){ // вклад каждой плоскости ограничен, чтобы диагонали стен не перекашивали узел
 const C=P.map(()=>[]);for(const f of F){const m=nrm(cross(sub(P[f.v[1]],P[f.v[0]]),sub(P[f.v[2]],P[f.v[0]])));f.v.forEach((i,k)=>{const u=nrm(sub(P[f.v[(k+1)%3]],P[i])),v=nrm(sub(P[f.v[(k+2)%3]],P[i])),a=Math.acos(Math.max(-1,Math.min(1,dot(u,v))));const c=C[i].find(c=>dot(c.m,m)>.9995);if(c)c.a+=a;else C[i].push({m,a})})}
 return C.map(c=>{const s=c.reduce((s,x)=>add(s,mul(x.m,Math.min(x.a,1.05))),[0,0,0]);return len(s)<1e-6?null:nrm(s)})}
function cleanGraph(g){ // выбрасывает узлы без стержней и грани с пропавшими рёбрами
 const has=new Set(g.edges.map(e=>e[0]<e[1]?e[0]+'_'+e[1]:e[1]+'_'+e[0])),k=(a,b)=>a<b?a+'_'+b:b+'_'+a;
 const F=g.faces.filter(f=>has.has(k(f.v[0],f.v[1]))&&has.has(k(f.v[1],f.v[2]))&&has.has(k(f.v[2],f.v[0])));
 const u=new Set();g.edges.forEach(e=>{u.add(e[0]);u.add(e[1])});const m=new Map(),nodes=[];
 g.nodes.forEach((n,i)=>{if(u.has(i)){m.set(i,nodes.length);nodes.push(n)}});
 return{nodes,edges:g.edges.map(e=>e.map(i=>m.get(i)).sort((a,b)=>a-b)),faces:F.map(f=>({...f,v:f.v.map(i=>m.get(i))}))}
}

/* ---------- 2D ---------- */
const area2=P=>{let s=0;for(let i=0,n=P.length;i<n;i++){const a=P[i],b=P[(i+1)%n];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
function hull(P){P=P.map(p=>[Math.round(p[0]*1e6)/1e6,Math.round(p[1]*1e6)/1e6]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const h=[];for(let k=0;k<2;k++){const s=h.length;for(const p of P){while(h.length>=s+2&&c(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();P.reverse()}return h}
function simplify(P,eps=1e-3){let q=P.filter((p,i)=>{const b=P[(i+1)%P.length];return Math.hypot(p[0]-b[0],p[1]-b[1])>eps});
 let ch=true;while(ch&&q.length>3){ch=false;for(let i=0;i<q.length;i++){const a=q[(i+q.length-1)%q.length],b=q[i],c=q[(i+1)%q.length];const l=Math.hypot(c[0]-a[0],c[1]-a[1])||1;
  if(Math.abs((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))/l<eps){q.splice(i,1);ch=true;break}}}return q}
function offsetConvex(P,d){const n=P.length,L=[];for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l;L.push([nx,ny,nx*a[0]+ny*a[1]+d])}
 const R=[];for(let i=0;i<n;i++){const u=L[(i+n-1)%n],v=L[i],D=u[0]*v[1]-u[1]*v[0];if(Math.abs(D)<1e-6)R.push([P[i][0]+v[0]*d,P[i][1]+v[1]*d]);else R.push([(u[2]*v[1]-u[1]*v[2])/D,(u[0]*v[2]-u[2]*v[0])/D])}return R}
function clipHalf(P,a,b,c){const R=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],u=a*p[0]+b*p[1]-c,v=a*q[0]+b*q[1]-c;if(u>=0)R.push(p);if(u*v<0){const t=u/(u-v);R.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}return R}
const circle=(x,y,r,n)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*TAU/n),y+r*Math.sin(i*TAU/n)]);
/* разгрузка внутренних углов под круглую фрезу: дуга проходит через вершину угла */
function dogbone(P,r,concave){if(!r)return P;const n=P.length,R=[];
 for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n];const la=Math.hypot(a[0]-b[0],a[1]-b[1]),lc=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const u=[(a[0]-b[0])/la,(a[1]-b[1])/la],v=[(c[0]-b[0])/lc,(c[1]-b[1])/lc],cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  const half=Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1])))/2,k=2*r*Math.cos(half);
  if((concave?cr>=0:cr<=0)||half>1.2||k>la*.48||k>lc*.48){R.push(b);continue}
  let w=[u[0]+v[0],u[1]+v[1]];const lw=Math.hypot(...w);w=[w[0]/lw,w[1]/lw];
  const cx=b[0]+w[0]*r,cy=b[1]+w[1]*r,p1=[b[0]+u[0]*k,b[1]+u[1]*k],p2=[b[0]+v[0]*k,b[1]+v[1]*k];
  const am=Math.atan2(b[1]-cy,b[0]-cx);let d1=Math.atan2(p1[1]-cy,p1[0]-cx)-am,d2=Math.atan2(p2[1]-cy,p2[0]-cx)-am;
  const wr=x=>Math.atan2(Math.sin(x),Math.cos(x));d1=wr(d1);d2=wr(d2);
  for(let s=0;s<=5;s++)R.push([cx+r*Math.cos(am+d1*(1-s/5)),cy+r*Math.sin(am+d1*(1-s/5))]);
  for(let s=1;s<=5;s++)R.push([cx+r*Math.cos(am+d2*s/5),cy+r*Math.sin(am+d2*s/5)])}
 return selfX(R)?P:R}
function selfX(P){const n=P.length,o=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(!i&&j===n-1)continue;const a=P[i],b=P[i+1],c=P[j],d=P[(j+1)%n];if(o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0)return true}return false}
function segDist(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)}
function inside(p,P){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if(a[1]>p[1]!==b[1]>p[1]&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const holePts=(h,n=32)=>h.r?circle(h.c[0],h.c[1],h.r,n):h.pts;
function profArea(f){return Math.abs(area2(f.out))-f.holes.reduce((s,h)=>s+(h.r?Math.PI*h.r*h.r:Math.abs(area2(h.pts))),0)}
function bbox2(P){let a=[Infinity,Infinity,-Infinity,-Infinity];for(const p of P){a[0]=Math.min(a[0],p[0]);a[1]=Math.min(a[1],p[1]);a[2]=Math.max(a[2],p[0]);a[3]=Math.max(a[3],p[1])}return a}

/* ---------- маркировка: семисегментные знаки из непересекающихся прямоугольников ---------- */
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg',H:'bcefg',P:'abefg',L:'def',b:'cdefg',C:'adef',U:'bcdef',E:'adefg',A:'abcefg'};
function labelRects(txt,cx,cy,h,st){const w=h*.55,sp=h*.24,W=txt.length*w+(txt.length-1)*sp,R=[];const g=st*.35;
 [...txt].forEach((ch,i)=>{const x=cx-W/2+i*(w+sp),y=cy-h/2,m=h/2;const q=(a,b,c,d)=>R.push([[a,b],[c,b],[c,d],[a,d]]);
  for(const s of SEG[ch]||''){if(s==='a')q(x+st/2+g,y+h-st/2,x+w-st/2-g,y+h+st/2);if(s==='d')q(x+st/2+g,y-st/2,x+w-st/2-g,y+st/2);if(s==='g')q(x+st/2+g,y+m-st/2,x+w-st/2-g,y+m+st/2);
   if(s==='f')q(x-st/2,y+m+st/2+g,x+st/2,y+h-st/2-g+st*.7);if(s==='b')q(x+w-st/2,y+m+st/2+g,x+w+st/2,y+h-st/2-g+st*.7);if(s==='e')q(x-st/2,y+st/2+g-st*.7,x+st/2,y+m-st/2-g);if(s==='c')q(x+w-st/2,y+st/2+g-st*.7,x+w+st/2,y+m-st/2-g)}});
 return R}
function placeLabel(type,M){const f=type.prof,txt=type.label,bb=bbox2(f.out);let best=[0];const H=f.holes.map(h=>holePts(h,16));
 const at=(x,y)=>{const p=[x,y];if(!inside(p,f.out)||H.some(h=>inside(p,h)))return;let d=Infinity;for(const L of[f.out,...H])for(let i=0;i<L.length;i++)d=Math.min(d,segDist(p,L[i],L[(i+1)%L.length]));if(d>best[0]+1e-6)best=[d,x,y]};
 if(type.spot)at(...type.spot);if(!type.spot||best[0]<1){const n=type.kind==='hub'?18:24;for(let i=1;i<n;i++)for(let j=1;j<n;j++)at(bb[0]+(bb[2]-bb[0])*i/n,bb[1]+(bb[3]-bb[1])*j/n)}
 const k=txt.length*.55+(txt.length-1)*.24+.12;let h=Math.min(2*best[0]*.86/Math.hypot(1,k),M.group==='print'?7:60);const st=Math.max(h*.13,M.group==='print'?.5:0);
 type.marks=h<2.2?[]:labelRects(txt,best[1],best[2],h,st);if(type.tick)type.marks.push(type.tick)}

/* ---------- детали ---------- */
function dedupe(types,kind,cands,T,tol){ // cands: варианты одного и того же контура в разных системах координат
 for(const t of types){if(t.kind!==kind||Math.abs(t.T-T)>1e-6)continue;for(const c of cands){if(c.key.length!==t.key.length)continue;let ok=true;for(let i=0;i<c.key.length;i++)if(Math.abs(c.key[i]-t.key[i])>tol){ok=false;break}if(ok)return[t,c]}}
 const c=cands[0],t={kind,T,key:c.key,prof:c.prof,pieces:c.pieces,slots:c.slots,spot:c.spot,tick:c.tick,meta:c.meta||{},n:0};types.push(t);return[t,c]}
const world=(m,x,y,z)=>[m.o[0]+m.X[0]*x+m.Y[0]*y+m.W[0]*z,m.o[1]+m.X[1]*x+m.Y[1]*y+m.W[1]*z,m.o[2]+m.X[2]*x+m.Y[2]*y+m.W[2]*z];
const local=(m,p)=>{const d=sub(p,m.o);return[dot(d,m.X),dot(d,m.Y),dot(d,m.W)]};

function build(graph,M,items=[]){
 const S=M.size,issues=[],types=[],parts=[];const err=(text,ref)=>issues.push({level:'error',text,...ref}),warn=(text,ref)=>issues.push({level:'warn',text,...ref});
 const N=graph.nodes.map(n=>({p:mul(n.p,S),e:[]})),E=graph.edges.map(([i,j],k)=>{N[i].e.push(k);N[j].e.push(k);return{i,j}}),F=graph.faces;
 const tol=Math.max(.02,M.clr*.15),t=M.t,h=M.h,td=M.disc,c=M.clr,ca=Math.min(.1,c/2),rc=M.cutter/2;
 const zmin=Math.min(...N.map(n=>n.p[2]));N.forEach(n=>n.base=n.p[2]-zmin<S*1e-4);
 /* нормали узлов: по граням, затем минимизация скручивания стержней */
 const cen=mul(N.reduce((s,n)=>add(s,n.p),[0,0,0]),1/N.length);
 const fnm=faceNormals(N.map(n=>n.p),F);N.forEach((n,i)=>n.n0=graph.nodes[i].n||fnm[i]||[0,0,0]);
 N.forEach(n=>{if(len(n.n0)<1e-6){let r=sub(n.p,[cen[0],cen[1],zmin]);n.n0=len(r)<1e-6?[0,0,1]:r}n.n=n.n0=nrm(n.n0)});
 const plane=e=>{const A=N[e.i],B=N[e.j];e.d=nrm(sub(B.p,A.p));e.L=len(sub(B.p,A.p));let m=add(A.n,B.n);m=sub(m,mul(e.d,dot(m,e.d)));if(len(m)<.05){m=cross(e.d,[0,0,1]);if(len(m)<.05)m=[1,0,0];m=cross(m,e.d);m=len(m)<.05?[0,0,1]:m}e.m=nrm(m);e.q=cross(e.d,e.m)};
 for(let it=0;it<14;it++){E.forEach(plane);N.forEach(n=>{let l=.25,A=[[l,0,0],[0,l,0],[0,0,l]],b=mul(n.n0,l);for(const k of n.e){const q=E[k].q;for(let i=0;i<3;i++)for(let j=0;j<3;j++)A[i][j]+=q[i]*q[j]}
  const D=(a,b,c)=>dot(a,cross(b,c)),co=k=>[A[0][k],A[1][k],A[2][k]],x=co(0),y=co(1),z=co(2),dd=D(x,y,z);n.n=nrm([D(b,y,z)/dd,D(x,b,z)/dd,D(x,y,b)/dd])})}
 E.forEach(plane);
 /* раскладка каждого узла */
 let maxTwist=0,minAng=360;
 N.forEach((n,ni)=>{const n_=n.n;let ref=Math.abs(n_[2])>.9?[1,0,0]:[0,0,1];n.U=nrm(cross(ref,n_));n.V=cross(n_,n.U);
  n.arms=n.e.map(k=>{const e=E[k],s=e.i===ni?1:-1;const sn=dot(n_,e.q),cs=Math.sqrt(1-sn*sn);const d=nrm(sub(n_,mul(e.q,sn)));let r=cross(e.q,d);if(dot(r,e.d)*s<0)r=mul(r,-1);
   maxTwist=Math.max(maxTwist,Math.abs(Math.asin(sn))*180/Math.PI);
   const steep=Math.abs(dot(n_,e.d));if(steep>.955)err(`Стержень ${k+1} идёт почти вдоль оси узла ${ni+1}: диск его не удержит`,{node:ni,edge:k});
   const zt=(h/2+td)/cs+t/2*Math.abs(sn)/cs,zs=(h/2-ca-t/2*Math.abs(sn))/cs;
   return{k,s,sn,cs,d,r,zt,zs,ang:Math.atan2(dot(r,n.V),dot(r,n.U)),half:t/2*cs+zt*Math.abs(sn)+c}}).sort((a,b)=>a.ang-b.ang);
  let a=M.bolt/2+c+M.wall*.7+(rc?rc*.3:0)+.0;const m=n.arms.length;
  if(m>1)for(let i=0;i<m;i++){const u=n.arms[i],v=n.arms[(i+1)%m];let g=v.ang-u.ang;if(i===m-1)g+=TAU;if(m===2)g=Math.min(g,TAU-g);minAng=Math.min(minAng,g*180/Math.PI);if(g<Math.PI-.01){const s=Math.max(u.half,v.half)+rc*.3;a=Math.max(a,(M.wall/2+s*Math.cos(g/2))/Math.sin(g/2));if(g<.26)err(`У узла ${ni+1} два стержня под углом ${(g*180/Math.PI).toFixed(0)}°: между пазами нет материала`,{node:ni,edge:E[u.k].L>E[v.k].L?u.k:v.k})}}
  n.a=a;n.b=a+Math.max(t*1.4,M.wall*2);n.R=n.b+c+M.wall*1.15;n.g=Math.max(c*2,h*.03)});
 /* стержни */
 const pushPart=(type,m,ref)=>{type.n++;const p={type,m,...ref};parts.push(p);return p};
 const maxS=M.group==='print'?Math.hypot(M.stockS[0]-2*M.margin,M.stockS[1]-2*M.margin)-(h+2*td)*1.25:Math.max(M.stockS[0],M.stockS[1])-2*M.margin-td;
 E.forEach((e,k)=>{const A=N[e.i],B=N[e.j],ai=A.arms.find(x=>x.k===k),aj=B.arms.find(x=>x.k===k);
  const make=(P0,P1,a0,a1,H0,H1)=>{const X=nrm(sub(P1,P0)),Y=e.m,L=e.L;const f2=(a,H,off)=>(r,z)=>[off+dot(a.r,X)*r+dot(a.d,X)*z,dot(a.r,Y)*r+dot(a.d,Y)*z];
   const I=f2(a0,H0,0),J=f2(a1,H1,L),g0=H0.R+H0.g,g1=H1.R+H1.g,q=[I(H0.a,-a0.zt),I(H0.b,-a0.zt),I(H0.b,-a0.zs),I(g0,-a0.zs),J(g1,-a1.zs),J(H1.b,-a1.zs),J(H1.b,-a1.zt),J(H1.a,-a1.zt),J(H1.a,a1.zt),J(H1.b,a1.zt),J(H1.b,a1.zs),J(g1,a1.zs),I(g0,a1.zs*0+a0.zs),I(H0.b,a0.zs),I(H0.b,a0.zt),I(H0.a,a0.zt)];
   return{q,key:q.flat(),m:{o:sub(P0,mul(cross(X,Y),t/2)),X,Y,W:cross(X,Y)}}};
  const X0=e.d,c1=make(A.p,B.p,ai,aj,A,B),c2=make(B.p,A.p,aj,ai,B,A);const q=c1.q;
  const mid=[q[3],q[4],q[11],q[12]];const rI=p=>p[0]*dot(ai.r,X0)+p[1]*dot(ai.r,e.m),rJ=p=>(p[0]-e.L)*dot(aj.r,X0)+p[1]*dot(aj.r,e.m);const bad=q[4][0]-q[3][0]<h*.12||q[11][0]-q[12][0]<h*.12||q.slice(4,12).some(p=>rI(p)<A.R+A.g*.9)||[...q.slice(12),...q.slice(0,4)].some(p=>rJ(p)<B.R+B.g*.9);
  e.need=0;if(bad){err(`Стержень ${k+1} короче, чем нужно двум дискам: увеличьте модель или уменьшите сечение`,{edge:k,short:true});e.bad=true;return}
  if(M.quick)return;const pcs=x=>[[x[0],x[1],x[14],x[15]],[x[2],x[3],x[12],x[13]],[x[3],x[4],x[11],x[12]],[x[4],x[5],x[10],x[11]],[x[6],x[7],x[8],x[9]]];
  const lenCut=Math.max(...q.map(p=>p[0]))-Math.min(...q.map(p=>p[0]));e.cut=lenCut;
  if(lenCut<=maxS){for(const x of[c1,c2]){x.prof={out:simplify(dogbone(simplify(x.q),rc,true)),holes:[]};x.pieces=pcs(x.q);x.spot=[(x.q[3][0]+x.q[4][0])/2,(x.q[3][1]+x.q[12][1]+x.q[4][1]+x.q[11][1])/4]}
   const[ty,cc]=dedupe(types,'strut',[c1,c2],t,tol);e.type=ty;ty.meta.L=lenCut;pushPart(ty,cc.m,{edge:k,hubs:cc===c1?[e.i,e.j]:[e.j,e.i]});return}
  /* длинный стержень: делим и соединяем накладками с двух сторон */
  const x0=q[3][0],x1=q[4][0],xa=Math.max(q[3][0],q[12][0]),xb=Math.min(q[4][0],q[11][0]);let n=2;const ls=Math.min(h*2.2,(xb-xa)*.42),br=(M.bolt*.8)/2;
  while(n<12&&lenCut/n>maxS)n++;
  const lo=x=>q[3][1]+(q[4][1]-q[3][1])*(x-q[3][0])/(q[4][0]-q[3][0]),hi=x=>q[12][1]+(q[11][1]-q[12][1])*(x-q[12][0])/(q[11][0]-q[12][0]);
  const lx0=Math.min(...q.map(p=>p[0])),lx1=lx0+lenCut;const cuts=[];for(let i=1;i<n;i++)cuts.push(Math.max(xa+ls*.55,Math.min(xb-ls*.55,lx0+(lx1-lx0)*i/n)));
  if(ls<h*.8)err(`Стержень ${k+1}: негде поставить стык, длина между узлами мала`,{edge:k});
  const m=c1.m,hl=c/2;for(let i=0;i<n;i++){let P=i===0?[q[12],q[13],q[14],q[15],q[0],q[1],q[2],q[3]]:[[cuts[i-1]+hl,hi(cuts[i-1]+hl)],[cuts[i-1]+hl,lo(cuts[i-1]+hl)]];
   P=P.concat(i===n-1?[q[4],q[5],q[6],q[7],q[8],q[9],q[10],q[11]]:[[cuts[i]-hl,lo(cuts[i]-hl)],[cuts[i]-hl,hi(cuts[i]-hl)]]);
   const H=[];const ho=x=>{const y=(lo(x)+hi(x))/2;H.push({c:[x,y],r:br+c/2})};if(i>0){ho(cuts[i-1]+ls*.14);ho(cuts[i-1]+ls*.36)}if(i<n-1){ho(cuts[i]-ls*.36);ho(cuts[i]-ls*.14)}
   const L=i===0?[q[3],q[12]]:[P[1],P[0]],R=i===n-1?[q[4],q[11]]:[[cuts[i]-hl,lo(cuts[i]-hl)],[cuts[i]-hl,hi(cuts[i]-hl)]];const pc=[[L[0],R[0],R[1],L[1]]];if(i===0)pc.push(pcs(q)[0],pcs(q)[1]);if(i===n-1)pc.push(pcs(q)[3],pcs(q)[4]);
   const shift=P=>P.map(p=>[p[0]-lx0,p[1]]);
   const A1={prof:{out:simplify(dogbone(simplify(P),rc,true)),holes:H},pieces:pc,m,key:null,spot:[(L[0][0]+R[0][0])/2+(i%2?1:-1)*0,(L[0][1]+L[1][1]+R[0][1]+R[1][1])/4]};
   const org=P[0][0],mv=(p)=>[p[0]-org,p[1]];const A2={...A1,prof:{out:A1.prof.out.map(mv),holes:H.map(z=>({c:mv(z.c),r:z.r}))},pieces:pc.map(z=>z.map(mv)),spot:mv(A1.spot),m:{...m,o:add(m.o,mul(m.X,org))}};
   A2.key=P.map(mv).flat().concat(H.flatMap(z=>mv(z.c)));
   // тот же контур, если смотреть с другой стороны пластины
   const L2=[...P].reverse(),o2=L2[(P.length-(i===n-1?0:0))%P.length]||L2[0];const fl=p=>[-(p[0]-o2[0]),p[1]];
   const A3={prof:{out:[...A2.prof.out].reverse().map(p=>[-(p[0]+org-o2[0]),p[1]]),holes:H.map(z=>({c:fl(z.c),r:z.r}))},pieces:pc.map(z=>[...z].reverse().map(fl)),spot:fl(A1.spot),m:{o:add(add(m.o,mul(m.X,o2[0])),mul(m.W,t)),X:mul(m.X,-1),Y:m.Y,W:mul(m.W,-1)}};
   A3.key=(i===n-1?(()=>{const Z=P.slice();const a=Z.splice(0,2);const s=Z.concat();return[...s].reverse().concat([...a].reverse())})():[...P].reverse()).map(fl).flat().concat([...H].reverse().flatMap(z=>fl(z.c)));
   const[ty,cc]=dedupe(types,'strut',[A2,A3],t,tol);ty.meta.L=Math.max(ty.meta.L||0,R[0][0]-L[0][0]);ty.meta.split=true;if(!e.type)e.type=ty;pushPart(ty,cc.m,{edge:k,seg:i,hubs:[i===0?e.i:-1,i===n-1?e.j:-1]})}
  for(const cx of cuts){const y=(lo(cx)+hi(cx))/2,hh=(hi(cx)-lo(cx))*.72,sl=((lo(cx+1)+hi(cx+1))/2-y),ux=nrm([1,sl,0]);const X=nrm(add(mul(m.X,ux[0]),mul(m.Y,ux[1])));
   const out=[[-ls/2,-hh/2],[ls/2,-hh/2],[ls/2,hh/2],[-ls/2,hh/2]],hs=[-.36,-.14,.14,.36].map(f=>({c:[f*ls,0],r:br+c/2}));
   for(const s of[1,-1]){const W=mul(m.W,s),Xs=mul(X,s),o=world(m,cx,y,s>0?t:0);const[ty]=dedupe(types,'splice',[{key:[ls,hh],prof:{out,holes:hs},pieces:[out],spot:[0,0]}],td,tol);
    pushPart(ty,{o,X:Xs,Y:cross(W,Xs),W},{edge:k,splice:true})}e.splices=(e.splices||0)+1}
 });
 if(M.quick)return{issues,types,parts};
 /* уровень пола */
 let zg=zmin-(t/2+c+M.wall);for(const p of parts)if(p.type.kind==='strut')for(const v of p.type.prof.out)for(const z of[0,p.type.T])zg=Math.min(zg,world(p.m,v[0],v[1],z)[2]-c-M.wall*.7-rc*.4);
 N.forEach(n=>{if(n.base&&n.arms.length&&Math.abs(n.n[2])<.8)for(const q of[1,-1]){const gl=Math.hypot(n.n[0],n.n[1]);zg=Math.min(zg,n.p[2]+q*n.n[2]*h/2-td*Math.max(0,-q*n.n[2])-(M.bolt/2+c+M.wall)*gl)}});
 const floor=zg-td;
 /* диски узлов */
 N.forEach((n,ni)=>{if(!n.arms.length||n.arms.some(a=>E[a.k].bad))return;n.pegs=[];
  const tilt=n.n[2],down=n.base&&Math.abs(tilt)<.8;n.disc=[];
  for(const side of[1,-1]){const W=mul(n.n,side),o=add(n.p,mul(n.n,side*h/2)),arms=n.arms.map((a,i)=>({a,i,ang:Math.atan2(dot(a.r,mul(n.V,side)),dot(a.r,n.U))}));
   arms.sort((x,y)=>x.ang-y.ang);const V0=mul(n.V,side);
   const fr=th=>({o,X:add(mul(n.U,Math.cos(th)),mul(V0,Math.sin(th))),Y:add(mul(n.U,-Math.sin(th)),mul(V0,Math.cos(th))),W});
   const cands=arms.map((_,k0)=>{const m=fr(arms[k0].ang),ord=arms.map((_,i)=>arms[(i+k0)%arms.length]);
    const slots=ord.map(({a})=>{const e=E[a.k],P=[];for(const r of[n.a,n.b])for(const z of[(h/2)/a.cs-t/2*Math.abs(a.sn)/a.cs,a.zt])for(const w of[-t/2,t/2]){const p=add(add(n.p,mul(a.r,r)),add(mul(a.d,side*z),mul(e.q,w)));const l=local(m,p);P.push([l[0],l[1]])}return offsetConvex(simplify(hull(P),.004),c)});
    let out=circle(0,0,n.R,M.group==='print'?40:64),tab=null;
    if(down){const g=[dot(m.X,[0,0,1]),dot(m.Y,[0,0,1])],gl=Math.hypot(...g),v=[g[0]/gl,g[1]/gl],u=[v[1],-v[0]];const lim=Math.max((zg-o[2])/gl,(zg-o[2]-W[2]*td)/gl)+1e-9;
     out=clipHalf(out,v[0],v[1],Math.min(lim,-1e-3));const wd=Math.max(n.R*.5,t*1.5),bot=Math.max((floor-o[2])/gl,(floor-o[2]-W[2]*td)/gl);
     const cut=Math.min(lim,-1e-3);const pt=(a,b)=>[u[0]*a+v[0]*b,u[1]*a+v[1]*b];
     // при низком полу диск достраивается до него
     const mg=Math.max(1,rc*2.6);let P=out;if(cut<-n.R*.999||-cut>Math.sqrt(Math.max(0,n.R*n.R-(wd+mg)**2))){P=hull(circle(0,0,n.R,48).concat([pt(-wd-mg,cut),pt(wd+mg,cut)]));P=clipHalf(P,v[0],v[1],cut)}P=simplify(P);
     const on=P.map(p=>Math.abs(p[0]*v[0]+p[1]*v[1]-cut)<2e-3);const i1=P.findIndex((_,i)=>on[i]&&on[(i+1)%P.length]);
     if(i1>=0){const A=P[i1],s=(A[0]*u[0]+A[1]*u[1])<0?1:-1;const T=[pt(-s*wd,cut),pt(-s*wd,bot),pt(s*wd,bot),pt(s*wd,cut)];P=[...P.slice(0,i1+1),...T,...P.slice(i1+1)];tab={T}}
     out=P}
    const bh={c:[0,0],r:M.bolt/2+c};const rim=n.R-n.b-c;const tk=Math.max(.5,rim*.22);
    const key=[n.a,n.b,n.R,...ord.flatMap(({ang},i)=>{let g=ang-arms[k0].ang;if(g<-1e-9)g+=TAU;return[g*n.R]}),...slots.flatMap(s=>{const b=bbox2(s);return b}),slots.length*1e3,...(tab?tab.T.flat():[])];
    return{key,m,slots,tabT:tab&&tab.T,prof:{out:simplify(dogbone(simplify(out),rc,true)),holes:[bh,...slots.map(s=>({pts:dogbone(s,rc,false)}))]},pieces:null,tick:rim>1.2?[[n.b+c+rim*.25,-tk/2],[n.R-rim*.25,-tk/2],[n.R-rim*.25,tk/2],[n.b+c+rim*.25,tk/2]]:null,ord:ord.map(x=>x.a.k),disk:simplify(tab?hull(out.filter(p=>1)):out)}});
   const[ty,cc]=dedupe(types,'hub',cands,td,tol);if(!ty.disk){ty.disk=cc.disk;ty.tabT=cc.tabT;ty.R=n.R;ty.a=n.a;ty.b=n.b}
   const p=pushPart(ty,cc.m,{node:ni,side,ord:cc.ord});n.disc.push(p)}
  if(down){ // опорная пластина с пазами под язычки дисков
   const dir=nrm([n.n[0],n.n[1],0]),m={o:[n.p[0],n.p[1],floor],X:dir,Y:[-dir[1],dir[0],0],W:[0,0,1]},slots=n.disc.map(p=>{const P=[];for(const v of p.type.tabT)for(const z of[0,td]){const w=world(p.m,v[0],v[1],z);w[2]=Math.min(w[2],zg);P.push(local(m,w).slice(0,2))}return offsetConvex(simplify(hull(P),.004),c)});
   {const p=bbox2(slots[0]),q=bbox2(slots[1]),gap=Math.max(p[0],q[0])-Math.min(p[2],q[2]);if(gap<M.wall*.5){const u=simplify(hull(slots.flat()),.004);slots.length=0;slots.push(u)}} // язычки рядом: общий паз
   const b=bbox2(slots.flat()),mg=Math.max(M.wall*2,t),x0=b[0]-mg*1.6,x1=b[2]+mg*1.6,y0=b[1]-mg*1.3,y1=b[3]+mg*1.3,k=mg*.8,br=M.bolt/2+c,out=[[x0+k,y0],[x1-k,y0],[x1,y0+k],[x1,y1-k],[x1-k,y1],[x0+k,y1],[x0,y1-k],[x0,y0+k]];
   const cc={key:[...bbox2(slots[0]),...bbox2(slots[slots.length-1]),x0,x1,y0,y1],prof:{out,holes:slots.map(s=>({pts:dogbone(s,rc,false)}))},slots,pieces:[out],m,disk:out};
   const[ty]=dedupe(types,'base',[cc],td,tol);ty.disk=ty.disk||out;pushPart(ty,m,{node:ni,foot:true})}
 });
 /* панели, окна */
 F.forEach((f,fi)=>{if(!f.kind||f.kind==='open')return;const P=f.v.map(i=>N[i]);let fn=nrm(cross(sub(P[1].p,P[0].p),sub(P[2].p,P[0].p)));const out3=add(P[0].n,add(P[1].n,P[2].n));let v=f.v;if(dot(fn,out3)<0){fn=mul(fn,-1);v=[v[0],v[2],v[1]]}
  const Q=v.map(i=>N[i]),tp=Math.min(td,t),g=Math.max(c*2,M.gap*.1);let off=0;
  for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];const pt=parts.filter(p=>p.type.kind==='strut'&&E[p.edge]&&((E[p.edge].i===a&&E[p.edge].j===b)||(E[p.edge].i===b&&E[p.edge].j===a)));
   for(const s of pt)for(const pc of s.type.pieces.filter((_,i)=>s.type.pieces.length!==5||(i!==0&&i!==4)))for(const x of pc)for(const z of[0,s.type.T])off=Math.max(off,dot(sub(world(s.m,x[0],x[1],z),Q[0].p),fn))}
  off+=c;const X=nrm(sub(Q[1].p,Q[0].p)),Y=cross(fn,X),m={o:add(Q[0].p,mul(fn,off)),X,Y,W:fn};let poly=[[-9e5,-9e5],[9e5,-9e5],[9e5,9e5],[-9e5,9e5]];
  const cg=mul(add(Q[0].p,add(Q[1].p,Q[2].p)),1/3);
  for(let k=0;k<3;k++){const A=Q[k],B=Q[(k+1)%3],e=E.find(x=>(N[x.i]===A&&N[x.j]===B)||(N[x.i]===B&&N[x.j]===A));if(!e)return;let q=e.q;if(dot(sub(cg,A.p),q)<0)q=mul(q,-1);
   for(const z of[0,tp]){const o=world(m,0,0,z);poly=clipHalf(poly,dot(X,q),dot(Y,q),g-dot(sub(o,A.p),q))}
   let w=sub(cg,A.p);w=nrm(sub(w,mul(A.n,dot(w,A.n))));for(const z of[0,tp]){const o=world(m,0,0,z);poly=clipHalf(poly,dot(X,w),dot(Y,w),A.R+g-dot(sub(o,A.p),w))}}
  poly=simplify(poly);if(poly.length<3||area2(poly)<h*h*.5){warn(`Грань ${fi+1} мала для панели: диски занимают почти всё место`,{face:fi});return}
  const holes=[],fw=Math.max(M.wall*2.2,h*.35);if(f.kind==='window'){let w=poly;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;w=clipHalf(w,nx,ny,nx*a[0]+ny*a[1]+fw)}w=simplify(w);if(w.length>2&&area2(w)>fw*fw)holes.push({pts:dogbone(w,0,false)})}
  const cands=poly.map((_,k)=>{const o=poly[k],b=poly[(k+1)%poly.length],l=Math.hypot(b[0]-o[0],b[1]-o[1]),x=[(b[0]-o[0])/l,(b[1]-o[1])/l],tr=p=>[(p[0]-o[0])*x[0]+(p[1]-o[1])*x[1],-(p[0]-o[0])*x[1]+(p[1]-o[1])*x[0]],r=poly.map((_,i)=>tr(poly[(i+k)%poly.length]));
   const Xw=add(mul(X,x[0]),mul(Y,x[1]));return{key:r.flat().concat(holes.length),prof:{out:r,holes:holes.map(h=>({pts:h.pts.map(tr)}))},pieces:[r],m:{o:world(m,o[0],o[1],0),X:Xw,Y:cross(fn,Xw),W:fn}}});
  const[ty,cc]=dedupe(types,'panel',cands,tp,tol);ty.window=!!holes.length;pushPart(ty,cc.m,{face:fi})});
 /* предметы из библиотеки */
 items.forEach((it,ii)=>{const L=itemParts(it,M);if(!L)return;const a=(it.rot||0)*Math.PI/180,ca_=Math.cos(a),sa=Math.sin(a),R=v=>[v[0]*ca_-v[1]*sa,v[0]*sa+v[1]*ca_,v[2]];let base=[it.x*S,it.y*S,floor];
  for(const q of L){const key=q.prof?q.prof.out.flat():[q.mesh.length,ii];const[ty]=dedupe(types,'item',[{key,prof:q.prof,pieces:q.pieces,meta:{name:it.name}}],q.T,tol);if(q.mesh)ty.mesh=q.mesh;ty.meta.name=it.name;
   pushPart(ty,{o:add(base,R(q.m.o)),X:R(q.m.X),Y:R(q.m.Y),W:R(q.m.W)},{item:ii})}});
 /* обозначения */
 const pre={strut:'',hub:'H',base:'b',panel:'P',splice:'L',item:'C'},cnt={};const byL=types.filter(x=>x.kind==='strut').sort((a,b)=>a.meta.L-b.meta.L);byL.forEach((x,i)=>x.label=''+(i+1));
 types.forEach(x=>{if(x.kind!=='strut'){cnt[x.kind]=(cnt[x.kind]||0)+1;x.label=pre[x.kind]+cnt[x.kind]}if(x.prof){x.area=profArea(x.prof);x.vol=x.area*x.T;placeLabel(x,M)}else x.vol=meshVol(x.mesh)});
 const R={M,N,E,F,types,parts,issues,floor,zg,maxTwist,minAng,tol};verify(R);return R
}

/* ---------- проверка стыковки ---------- */
function verts(p,pc){const r=[];for(const v of pc){r.push(world(p.m,v[0],v[1],0),world(p.m,v[0],v[1],p.type.T))}return r}
function sat(p,a,q,b){ // глубина пересечения двух выпуклых призм, <=0 если не касаются
 const A=verts(p,a),B=verts(q,b),ax=[p.m.W,q.m.W];const ed=(m,P)=>P.map((v,i)=>{const w=P[(i+1)%P.length];return nrm(add(mul(m.X,w[0]-v[0]),mul(m.Y,w[1]-v[1])))});
 const ea=ed(p.m,a),eb=ed(q.m,b);ea.forEach(e=>ax.push(cross(e,p.m.W)));eb.forEach(e=>ax.push(cross(e,q.m.W)));
 let best=Infinity;const test=x=>{const l=len(x);if(l<1e-4)return true;let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;for(const v of A){const d=dot(v,x);if(d<a0)a0=d;if(d>a1)a1=d}for(const v of B){const d=dot(v,x);if(d<b0)b0=d;if(d>b1)b1=d}const o=Math.min(a1-b0,b1-a0)/l;if(o<best)best=o;return o>0};
 for(const x of ax)if(!test(x))return best;for(const u of[...ea,p.m.W])for(const v of[...eb,q.m.W])if(!test(cross(u,v)))return best;return best}
function pegGap(peg,pc,plate,slot){ // зазор шипа в пазу: сечение шипа слоем пластины против стенок паза
 const V=[];const n=pc.length,T=plate.type.T,L=(x,z)=>local(plate.m,world(peg.m,x[0],x[1],z)),E=[];
 for(let i=0;i<n;i++){const a0=L(pc[i],0),a1=L(pc[i],peg.type.T),b0=L(pc[(i+1)%n],0),b1=L(pc[(i+1)%n],peg.type.T);E.push([a0,a1],[a0,b0],[a1,b1])}
 for(const[a,b]of E){for(const v of[a,b])if(v[2]>=-1e-6&&v[2]<=T+1e-6)V.push(v);for(const z of[0,T])if((a[2]-z)*(b[2]-z)<0){const k=(z-a[2])/(b[2]-a[2]);V.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k])}}
 if(!V.length)return null;let g=Infinity;const s=area2(slot)>0?1:-1;for(let i=0;i<slot.length;i++){const a=slot[i],b=slot[(i+1)%slot.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;for(const v of V)g=Math.min(g,s*((b[0]-a[0])*(v[1]-a[1])-(b[1]-a[1])*(v[0]-a[0]))/l)}return g}
function verify(R){
 const{parts,issues,M}=R;let minGap=Infinity,maxGap=0,joints=0,pairs=0,hits=0;const bad=(text,ref)=>{hits++;if(hits<=12)issues.push({level:'error',text,...ref})};
 for(const p of parts){const P=p.type.prof?p.type.prof.out:null;if(!P){p.c=null;continue}const b=bbox2(P);p.c=world(p.m,(b[0]+b[2])/2,(b[1]+b[3])/2,p.type.T/2);p.r=Math.hypot(b[2]-b[0],b[3]-b[1],p.type.T)/2;p.pcs=p.type.pieces||[p.type.disk]}
 const bn=new Map();for(const p of parts)if(p.type.kind==='strut')(bn.get(p.edge)||bn.set(p.edge,[]).get(p.edge)).push(p);
 const near=(p,q)=>p.c&&q.c&&len(sub(p.c,q.c))<p.r+q.r;
 const own=new Set();parts.forEach((p,i)=>p.id=i);
 for(const h of parts)if(h.type.kind==='hub'){h.type.slots.forEach((s,i)=>{for(const st of bn.get(h.ord[i])||[]){const end=st.hubs.indexOf(h.node);if(end<0)continue;own.add(h.id+'_'+st.id);const pcs=st.type.pieces;const peg=pcs.length===5?pcs[end===0?0:4]:pcs[st.seg===0?1:2]; // целый стержень или крайний сегмент
    // у сегмента крупная деталь шипа — та, что входит в толщу диска
    let g=null;for(const pc of pcs){const x=pegGap(st,pc,h,s);if(pc===peg||(x!==null&&pcs.length!==5&&isPeg(st,pc,h)))g=g===null?x:Math.min(g,x)}
    joints++;if(g===null)bad(`Шип стержня ${st.type.label} не доходит до диска ${h.type.label}`,{node:h.node,edge:st.edge});else{minGap=Math.min(minGap,g);maxGap=Math.max(maxGap,g);if(g<M.clr*.5)bad(`Стержень ${st.type.label} цепляет стенку паза диска ${h.type.label}`,{node:h.node,edge:st.edge})}
    for(const pc of pcs){if(pc===peg||isPeg(st,pc,h))continue;pairs++;const o=sat(st,pc,h,h.type.disk);if(o>Math.max(.03,R.tol))bad(`Стержень ${st.type.label} врезается в диск ${h.type.label} на ${o.toFixed(2)} мм`,{node:h.node,edge:st.edge})}}})}
 for(const b of parts)if(b.type.kind==='base')parts.forEach(h=>{if(h.type.kind==='hub'&&h.node===b.node){own.add(h.id+'_'+b.id);const T=h.type.tabT;const g=Math.max(...b.type.slots.map(s=>pegGap(h,T,b,s)??-9));joints++;minGap=Math.min(minGap,g);if(g<M.clr*.4)bad(`Язычок диска ${h.type.label} не проходит в опору ${b.type.label}`,{node:b.node})}});
 const L=parts.filter(p=>p.c).sort((a,b)=>(a.c[0]-a.r)-(b.c[0]-b.r));let act=[];
 for(const p of L){act=act.filter(q=>q.c[0]+q.r>p.c[0]-p.r);for(const q of act){if(!near(p,q))continue;if(own.has(p.id+'_'+q.id)||own.has(q.id+'_'+p.id))continue;if(p.item!=null&&p.item===q.item)continue;
   pairs++;let o=-1;for(const a of p.pcs)for(const b of q.pcs){o=Math.max(o,sat(p,a,q,b));if(o>.05)break}if(o>Math.max(.03,R.tol))bad(`Детали ${p.type.label} и ${q.type.label} пересекаются на ${o.toFixed(2)} мм`,{edge:p.edge,node:p.node??q.node})}act.push(p)}
 let web=Infinity;for(const t of R.types)if(t.kind==='hub'||t.kind==='base'){let w=Infinity;const H=t.prof.holes.map(h=>holePts(h,20)),O=t.prof.out;H.forEach((h,i)=>{for(const p of h){if(!inside(p,O))w=-1;for(let k=0;k<O.length;k++)w=Math.min(w,segDist(p,O[k],O[(k+1)%O.length]));for(let j=0;j<H.length;j++)if(j!==i){if(inside(p,H[j]))w=-1;for(let k=0;k<H[j].length;k++)w=Math.min(w,segDist(p,H[j][k],H[j][(k+1)%H[j].length]))}}for(const p of O)for(let k=0;k<h.length;k++)w=Math.min(w,segDist(p,h[k],h[(k+1)%h.length]))});
  t.web=w;web=Math.min(web,w);if(w<M.wall*.3)issues.push({level:'error',text:w<0?`Пазы детали ${t.label} сливаются или выходят за край`:`Тонкая перемычка ${w.toFixed(1)} мм в детали ${t.label}`,type:t.label})}
 for(const t of R.types)if(t.prof){const st=stockFor(t,M);if(!fits(t,st,M))issues.push({level:'error',text:`Деталь ${t.label} не помещается на заготовку ${st.join('×')} мм`,type:t.label,fit:true})}
 if(hits>12)issues.push({level:'error',text:`И ещё ${hits-12} пересечений`});
 R.check={web:isFinite(web)?web:0,minGap:joints?minGap:0,maxGap,joints,pairs,hits,ok:!issues.some(i=>i.level==='error')}}
function isPeg(st,pc,h){let mx=-Infinity;for(const v of verts(st,pc))mx=Math.max(mx,local(h.m,v)[2]);return mx>h.type.T*.5&&mx<h.type.T*2.2&&(()=>{let f=0;for(const v of verts(st,pc)){const l=local(h.m,v);if(Math.hypot(l[0],l[1])<h.type.R)f++}return f===8})()}
const stockFor=(t,M)=>t.kind==='strut'?M.stockS:M.stockD;
function rot2(P,a){const c=Math.cos(a),s=Math.sin(a);return P.map(p=>[p[0]*c-p[1]*s,p[0]*s+p[1]*c])}
const ROTS=[0,90,180,270,45,135,30,60,20,70,38,52].map(d=>d*Math.PI/180);
function fits(t,st,M){return ROTS.some(a=>{const b=bbox2(rot2(t.prof.out,a));return b[2]-b[0]<=st[0]-2*M.margin+.01&&b[3]-b[1]<=st[1]-2*M.margin+.01})}

/* ---------- раскрой: растровая укладка настоящих контуров ---------- */
function nest(R){
 const M=R.M,groups=new Map();for(const t of R.types){if(!t.prof)continue;const st=stockFor(t,M),k=(M.group==='print'?'p':t.T+'')+'|'+st;(groups.get(k)||groups.set(k,{st,T:t.T,list:[]}).get(k)).list.push(t)}
 const sheets=[];for(const{st,T,list}of groups.values()){
  const W=st[0]-2*M.margin,H=st[1]-2*M.margin,cell=Math.max(W,H)/(Math.max(W,H)/Math.min(W,H)>6?900:330),cw=Math.floor(W/cell),chh=Math.floor(H/cell),ww=Math.ceil(cw/32)+1;
  const mask=(t,a)=>{const P=rot2(t.prof.out,a),b=bbox2(P),d=M.gap/2+cell*.71;const nx=Math.ceil((b[2]-b[0])/cell),ny=Math.ceil((b[3]-b[1])/cell);if(b[2]-b[0]>W+.01||b[3]-b[1]>H+.01)return null;const wx=Math.ceil((nx+1)/32),rows=[],cr=[];
   const Q=P.map(p=>[p[0]-b[0],p[1]-b[1]]);for(let y=0;y<Math.min(ny,chh);y++){const r=new Uint32Array(wx);for(let x=0;x<Math.min(nx,cw);x++){const c=[(x+.5)*cell,(y+.5)*cell];let hit=inside(c,Q);if(!hit)for(let i=0;i<Q.length;i++)if(segDist(c,Q[i],Q[(i+1)%Q.length])<d){hit=true;break}if(hit)r[x>>5]|=1<<(x&31)}rows.push(r)}
   return{a,rows,nx:Math.min(nx,cw),ny:Math.min(ny,chh),wx,off:[-b[0],-b[1]],w:nx,h:ny}};
  const jobs=[];for(const t of list){const m=ROTS.slice(0,4).map(a=>mask(t,a)).filter(Boolean);if(!m.length)ROTS.slice(4).forEach(a=>{const x=mask(t,a);if(x)m.push(x)});if(!m.length)continue;for(let i=0;i<t.n;i++)jobs.push({t,m})}
  jobs.sort((a,b)=>b.t.area-a.t.area);const open=[];
  const tryPut=(s,j)=>{let best=null;for(const m of j.m){const y1=chh-m.ny;for(let y=s.min.get(m)||0;y<=y1;y++){if(best&&y+m.ny>=best.sc)break;let f=-1;for(let x=0;x<=cw-m.nx;x++){const sh=x&31,wo=x>>5;let ok=true;for(let r=0;r<m.ny&&ok;r++){const G=s.g[y+r],B=m.rows[r];for(let k=0;k<m.wx;k++){const v=B[k];if(!v)continue;if((G[wo+k]&(v<<sh))||(sh&&(G[wo+k+1]&(v>>>(32-sh))))){ok=false;break}}}if(ok){f=x;break}}
     if(f>=0){const sc=y+m.ny;if(!best||sc<best.sc||(sc===best.sc&&f<best.x))best={m,x:f,y,sc};s.min.set(m,y);break}else s.min.set(m,y+1)}}
   if(!best)return false;const{m,x,y}=best,sh=x&31,wo=x>>5;for(let r=0;r<m.ny;r++)for(let k=0;k<m.wx;k++){const v=m.rows[r][k];s.g[y+r][wo+k]|=v<<sh;if(sh)s.g[y+r][wo+k+1]|=v>>>(32-sh)}
   s.items.push({t:j.t,a:m.a,x:M.margin+x*cell+m.off[0],y:M.margin+y*cell+m.off[1]});s.area+=j.t.area;return true};
  for(const j of jobs){if(open.some(s=>!s.full.has(j.t)&&(tryPut(s,j)||(s.full.add(j.t),false))))continue;const s={st,T,items:[],area:0,full:new Set(),min:new Map(),g:Array.from({length:chh},()=>new Uint32Array(ww+2))};open.push(s);tryPut(s,j)}
  open.forEach(s=>{delete s.g;delete s.min;delete s.full;s.use=s.area/(st[0]*st[1]);sheets.push(s)})}
 return sheets}

/* ---------- сетка детали ---------- */
function mesh(type,engr=0){
 if(type.mesh)return type.mesh;const T=type.T,out=area2(type.prof.out)>0?type.prof.out:[...type.prof.out].reverse(),H=type.prof.holes.map(h=>{const p=holePts(h);return area2(p)<0?p:[...p].reverse()}),mk=engr&&type.marks?type.marks.map(r=>area2(r)<0?r:[...r].reverse()):[];
 const tri=[];const cap=(loops,z,up)=>{const f=[],hi=[];loops.forEach((l,i)=>{if(i)hi.push(f.length/2);l.forEach(p=>f.push(p[0],p[1]))});/* earcut выбрасывает точки на одной прямой и рвёт сетку: сдвигаем вход на доли микрона, координаты берём точные */let J,ix;const want=3*(f.length/2+2*hi.length-2),ar=loops.reduce((s,l)=>s+area2(l),0);
  for(let k=0;k<24;k++){const c=Math.cos(k*.7),q=Math.sin(k*.7);J=[];for(let i=0;i<f.length;i+=2){const x=f[i]+1e-4*Math.sin(i*12.9898+k),y=f[i+1]+1e-4*Math.sin(i*7.233+k*2);J.push(x*c-y*q,x*q+y*c)}
   ix=earcut(J,hi);if(ix.length!==want)continue;let s=0;for(let i=0;i<want;i+=3){const[a,b,d]=[ix[i],ix[i+1],ix[i+2]];s+=Math.abs((J[2*b]-J[2*a])*(J[2*d+1]-J[2*a+1])-(J[2*b+1]-J[2*a+1])*(J[2*d]-J[2*a]))/2}if(Math.abs(s-Math.abs(ar))<Math.abs(ar)*1e-4+.01)break}for(let i=0;i<ix.length;i+=3){const v=[ix[i],ix[i+1],ix[i+2]].map(k=>[f[2*k],f[2*k+1],z]);const[a,b,c]=[ix[i],ix[i+1],ix[i+2]],s=(J[2*b]-J[2*a])*(J[2*c+1]-J[2*a+1])-(J[2*b+1]-J[2*a+1])*(J[2*c]-J[2*a]);if((s>0)!==up)v.reverse();tri.push(v)}};
 const wall=(l,z0,z1)=>l.forEach((a,i)=>{const b=l[(i+1)%l.length];tri.push([[a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1]],[[a[0],a[1],z0],[b[0],b[1],z1],[a[0],a[1],z1]])});
 cap([out,...H],0,false);cap([out,...H,...mk],T,true);[out,...H].forEach(l=>wall(l,0,T));mk.forEach(l=>{wall(l,T-engr,T);cap([l],T-engr,true)});return tri}
function meshVol(m){let v=0;for(const t of m)v+=dot(t[0],cross(t[1],t[2]))/6;return Math.abs(v)}

/* ---------- библиотека предметов из пластин, стыкуются вполдерева ---------- */
const LIB=[{id:'tree',name:'Дерево',h:4.2},{id:'spruce',name:'Ель',h:5},{id:'bush',name:'Куст',h:1.1},{id:'person',name:'Человек',h:1.75},{id:'bench',name:'Скамья',h:.45},{id:'table',name:'Стол',h:.75},{id:'fire',name:'Очаг',h:.5}];
function crossPair(prof,t,c,H,yo){ // две одинаковые по силуэту пластины, прорези сверху и снизу
 const w=t/2+c,mid=H*.5;const xs=(P,lo,hi)=>P;const P=prof.map(p=>p.slice());
 const bot=P.findIndex((p,i)=>p[1]<1e-6&&P[(i+1)%P.length][1]<1e-6),top=P.findIndex(p=>Math.abs(p[1]-H)<1e-6&&Math.abs(p[0])<1e-6);
 const A=[...P.slice(0,bot+1),[-w,0],[-w,mid+c],[w,mid+c],[w,0],...P.slice(bot+1)];
 // сверху силуэт притупляется до плоской площадки шире прорези
 const slope=(()=>{const a=P[(top+P.length-1)%P.length],b=P[(top+1)%P.length];const y=x=>H-(H-a[1])*x/Math.max(1e-6,Math.abs(a[0])),y2=x=>H-(H-b[1])*x/Math.max(1e-6,Math.abs(b[0]));return[y(w),y2(w)]})();
 const B=[...P.slice(0,top),[w,slope[0]],[w,mid-c],[-w,mid-c],[-w,slope[1]],...P.slice(top+1)];return[A,B]}
function itemParts(it,M){const sc=M.size/((it.real||6)*1000),t=M.disc,c=M.clr;
 if(it.mesh)return[{mesh:it.mesh.map(f=>f.map(v=>mul(v,it.k||1))),T:0,m:{o:[0,0,0],X:[1,0,0],Y:[0,1,0],W:[0,0,1]}}];
 const flat=(P,k)=>{const b=bbox2(P);return P.map(p=>[(p[0]-(b[0]+b[2])/2)*k,(p[1]-b[1])*k])};
 if(it.pts){const P=flat(it.pts,it.k||1);return[{prof:{out:area2(P)>0?P:P.reverse(),holes:[]},T:t,pieces:[hull(P)],m:{o:[0,t/2,0],X:[1,0,0],Y:[0,0,1],W:[0,-1,0]}}]}
 const d=LIB.find(l=>l.id===it.id);if(!d)return null;const Q0=Math.max(...M.stockD)-2*M.margin-2,Q1=Math.min(...M.stockD)-2*M.margin-2,H=Math.max(Math.min(d.h*1000*sc*(it.k||1),Q0,Q1/.72),t*5);let P;const sym=R=>[...R.map(p=>[p[0]*H,p[1]*H]),[0,H],...[...R].reverse().map(p=>[-p[0]*H,p[1]*H])];
 if(it.id==='tree')P=sym([[.13,0],[.07,.05],[.05,.34],[.2,.42],[.31,.55],[.32,.7],[.25,.86],[.13,.97]]);
 else if(it.id==='spruce')P=sym([[.12,0],[.06,.04],[.05,.14],[.28,.16],[.15,.36],[.22,.38],[.11,.58],[.16,.6],[.07,.8],[.1,.82]]);
 else if(it.id==='bush')P=sym([[.35,0],[.55,.22],[.58,.5],[.42,.8],[.2,.95]]);
 else if(it.id==='fire')P=sym([[.5,0],[.5,.25],[.3,.35],[.36,.6],[.15,.8]]);
 else if(it.id==='person')P=null;
 const up=(o,X,W)=>({o,X,Y:[0,0,1],W});
 if(P){const[A,B]=crossPair(P,t,c,H);const pc=Q=>{const b=bbox2(Q);return[[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]]};
  return[{prof:{out:simplify(A),holes:[]},T:t,pieces:pc(A),m:up([0,t/2,0],[1,0,0],[0,-1,0])},{prof:{out:simplify(B),holes:[]},T:t,pieces:pc(B),m:up([-t/2,0,0],[0,1,0],[1,0,0])}]}
 if(it.id==='person'){const R=[[.06,0],[.075,.02],[.05,.06],[.075,.46],[.12,.5],[.15,.76],[.1,.83],[.035,.85],[.065,.9],[.05,.97]];const w=t/2+c,f=Math.max(.17*H,t*2.2),e=t;
   P=sym(R);const i=P.length;P=[[f*.5,0],...P.slice(0),[-f*.5,0]].map(p=>[p[0],p[1]]);P[0]=[f*.55,0];P.splice(1,1,[f*.55,H*.03]);P[P.length-1]=[-f*.55,0];P.splice(P.length-2,1,[-f*.55,H*.03]);
   const lap=Math.max(t*.9,H*.035);const A=simplify([[-f*.55,0],[-w,0],[-w,lap+c],[w,lap+c],[w,0],...P.slice(0,-1)]);const s=f*.75,B=[[-s,0],[s,0],[s,lap*2],[w,lap*2],[w,lap-c],[-w,lap-c],[-w,lap*2],[-s,lap*2]];
   return[{prof:{out:A,holes:[]},T:t,pieces:[hull(A)],m:up([0,t/2,0],[1,0,0],[0,-1,0])},{prof:{out:B,holes:[]},T:t,pieces:[hull(B)],m:up([-t/2,0,0],[0,1,0],[1,0,0])}]}
 /* скамья и стол: две опоры с шипами и столешница с пазами */
 const Lx=H*(it.id==='bench'?3:1.7),Ly=H*(it.id==='bench'?.8:1.1),pw=Ly*.4,hh=Math.max(H-t,t*2);
 const leg=[[-Ly*.42,0],[Ly*.42,0],[Ly*.42,hh],[pw/2,hh],[pw/2,hh+t],[-pw/2,hh+t],[-pw/2,hh],[-Ly*.42,hh]],xx=Lx*.32,sl=x=>[[x-t/2-c,-pw/2-c],[x+t/2+c,-pw/2-c],[x+t/2+c,pw/2+c],[x-t/2-c,pw/2+c]];
 const top=[[-Lx/2,-Ly/2],[Lx/2,-Ly/2],[Lx/2,Ly/2],[-Lx/2,Ly/2]];
 return[{prof:{out:top,holes:[{pts:sl(-xx)},{pts:sl(xx)}]},T:t,pieces:[top],m:{o:[0,0,hh],X:[1,0,0],Y:[0,1,0],W:[0,0,1]}},...[-xx,xx].map(x=>({prof:{out:leg,holes:[]},T:t,pieces:[[[-Ly*.42,0],[Ly*.42,0],[Ly*.42,hh],[-Ly*.42,hh]]],m:up([x-t/2,0,0],[0,1,0],[1,0,0])}))]}

/* ---------- прочность: пространственная рама, балочные элементы 12×12, ленточное разложение Холецкого ---------- */
function solve(R){
 const{N,E,M}=R,n=N.length;if(!E.length||!N.some(x=>x.base))return null;const nu=.33,G=M.E/2/(1+nu),rho=M.rho*1e-6*9.81*(M.group==='print'?M.fill:1);
 let ord=null,bw=1e9;for(const k of[0,1,2]){const o=N.map((_,i)=>i).sort((a,b)=>N[a].p[k]-N[b].p[k]),ps=[];o.forEach((v,i)=>ps[v]=i);const b=Math.max(...E.map(e=>Math.abs(ps[e.i]-ps[e.j])));if(b<bw){bw=b;ord=ps}}
 const D=n*6,B=(bw+1)*6;if(D*B>6e6)return null;const K=new Float64Array(D*B),f=new Float64Array(D);const at=(i,j,v)=>{if(j<=i)K[i*B+(i-j)]+=v};
 const hs=e=>M.h*.9,el=E.map((e,k)=>{const b=M.t,h=hs(e),L=e.L,A=b*h,Iz=b*h**3/12,Iy=h*b**3/12,J=h*b**3/3*(1-.63*b/h);return{e,L,A,Iz,Iy,J,h,b}});
 const ke=x=>{const{L,A,Iz,Iy,J}=x,EE=M.E,k=Array.from({length:12},()=>new Float64Array(12)),s=(i,j,v)=>{k[i][j]=v;k[j][i]=v};
  const a=EE*A/L,t=G*J/L,z=EE*Iz/L**3,y=EE*Iy/L**3;s(0,0,a);s(6,6,a);s(0,6,-a);s(3,3,t);s(9,9,t);s(3,9,-t);
  s(1,1,12*z);s(7,7,12*z);s(1,7,-12*z);s(1,5,6*z*L);s(1,11,6*z*L);s(5,7,-6*z*L);s(7,11,-6*z*L);s(5,5,4*z*L*L);s(11,11,4*z*L*L);s(5,11,2*z*L*L);
  s(2,2,12*y);s(8,8,12*y);s(2,8,-12*y);s(2,4,-6*y*L);s(2,10,-6*y*L);s(4,8,6*y*L);s(8,10,6*y*L);s(4,4,4*y*L*L);s(10,10,4*y*L*L);s(4,10,2*y*L*L);return k};
 for(const x of el){const r=[x.e.d,x.e.m,x.e.q],k=ke(x);x.k=k;const ix=[ord[x.e.i],ord[x.e.j]];
  for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let i=0;i<3;i++)for(let j=0;j<3;j++){let v=0;for(let p=0;p<3;p++)for(let q=0;q<3;q++)v+=r[p][i]*k[a*3+p][b*3+q]*r[q][j];const I=ix[a>>1]*6+(a&1)*3+i,Jj=ix[b>>1]*6+(b&1)*3+j;at(I,Jj,v)}
  const w=x.A*x.L*rho/2;f[ix[0]*6+2]-=w;f[ix[1]*6+2]-=w}
 const zt=Math.max(...N.map(q=>q.p[2])),top=N.map((q,i)=>i).filter(i=>zt-N[i].p[2]<M.size*.01);top.forEach(i=>f[ord[i]*6+2]-=M.top*9.81/top.length);
 let snow=0;for(const F of R.F){const[a,b,c]=F.v.map(i=>N[i].p),A=Math.abs(cross(sub(b,a),sub(c,a))[2])/2*M.snow*1e-3;snow+=A;F.v.forEach(i=>f[ord[i]*6+2]-=A/3)}
 let load=0;for(let i=2;i<D;i+=6)load-=f[i];
 N.forEach((q,i)=>{if(q.base)for(let k=0;k<3;k++)K[(ord[i]*6+k)*B]+=M.E*1e6});let mx=0;for(let i=0;i<D;i++)mx=Math.max(mx,K[i*B]);for(let i=0;i<D;i++)K[i*B]+=1e-9;
 for(let i=0;i<D;i++){const j0=Math.max(0,i-B+1);for(let j=j0;j<=i;j++){let s=K[i*B+i-j];const k0=Math.max(j0,j-B+1);for(let k=k0;k<j;k++)s-=K[i*B+i-k]*K[j*B+j-k];if(i===j){if(s<=1e-9)return null;K[i*B]=Math.sqrt(s)}else K[i*B+i-j]=s/K[j*B]}}
 const u=f.slice();for(let i=0;i<D;i++){let s=u[i];for(let j=Math.max(0,i-B+1);j<i;j++)s-=K[i*B+i-j]*u[j];u[i]=s/K[i*B]}for(let i=D-1;i>=0;i--){let s=u[i];for(let j=i+1;j<Math.min(D,i+B);j++)s-=K[j*B+j-i]*u[j];u[i]=s/K[i*B]}
 let disp=0;N.forEach((_,i)=>{const o=ord[i]*6;disp=Math.max(disp,Math.hypot(u[o],u[o+1],u[o+2]))});
 let util=0,why='',worst=-1;el.forEach((x,ki)=>{const r=[x.e.d,x.e.m,x.e.q],v=[];for(const i of[ord[x.e.i],ord[x.e.j]])for(const q of[0,3])for(let p=0;p<3;p++)v.push(r[p][0]*u[i*6+q]+r[p][1]*u[i*6+q+1]+r[p][2]*u[i*6+q+2]);
  const F=x.k.map(row=>row.reduce((s,a,i)=>s+a*v[i],0)),Nn=F[6],Mz=Math.max(Math.abs(F[5]),Math.abs(F[11])),My=Math.max(Math.abs(F[4]),Math.abs(F[10]));
  const s=(Math.abs(Nn)/x.A+Mz/(x.Iz/(x.h/2))+My/(x.Iy/(x.b/2)))/M.sig,Lp=Math.max(M.t*1.4,M.wall*2),pr=Math.abs(Nn)/(2*Lp*M.t)/(M.sig*.5),bu=Nn<0?-Nn/(Math.PI**2*M.E*x.Iy/x.L**2)*2:0;
  x.e.N=Nn;x.e.util=Math.max(s,pr,bu);if(x.e.util>util){util=x.e.util;worst=ki;why=util===s?'изгиб и сжатие стержня':util===pr?'срез шипа':'потеря устойчивости стержня'}});
 return{util,why,worst,disp,load:load/9.81,snow:snow/9.81}}

function stats(R,sheets){const M=R.M,vol=R.types.reduce((s,t)=>s+t.vol*t.n,0),mass=vol*1e-6*M.rho*M.fill;const hubs=R.N.filter(n=>n.disc).length,spl=R.E.reduce((s,e)=>s+(e.splices||0),0);
 const bl=M.h+2*M.disc+M.bolt*1.6,std=[6,8,10,12,16,20,25,30,35,40,45,50,60,70,80,90,100,110,120,130,140,150,160,180,200,220,240,260,280,300].find(x=>x>=bl)||Math.ceil(bl/20)*20;
 let z1=-Infinity;for(const p of R.parts)if(p.type.prof)for(const v of p.type.prof.out)z1=Math.max(z1,world(p.m,v[0],v[1],p.type.T)[2]);
 return{count:R.parts.length,types:R.types.length,mass,hours:M.group==='print'?mass*1000/29:0,sheets:sheets?sheets.length:0,hubs,bolt:`M${M.bolt}×${std}`,bolts:hubs,spBolts:spl*4,spBolt:`M${Math.round(M.bolt*.8)}`,height:z1-R.floor}}

/* подбор толщины: растёт по ряду, пока запас прочности и геометрия не сойдутся */
function fitSection(graph,M){const row=M.group==='print'?[2,2.4,3,3.5,4,5,6,8]:M.name.includes('Доска')?[40,45,50,60,75,100]:M.group==='wood'?[4,6,9,12,15,18,21,24,27,30,36,40]:[2,3,4,5,6,8,10,12,14,16,20];let last=null;
 for(const t of row){const m={...M,t,h:Math.max(M.h,t*2.5)},R=build(graph,m);if(R.issues.some(i=>i.short))break;const s=solve(R);last=m;if(s&&s.util<.7)return{ok:true,M:m,util:s.util}}return{ok:false,M:last||M}}
/* убирает стержни, из-за которых узел нельзя изготовить; размер и сечение не трогает */
function repair(graph,M){let g=JSON.parse(JSON.stringify(graph)),cut=0;for(let k=0;k<12;k++){const R=build(g,M),bad=new Set();const seen=new Set();for(const i of R.issues)if(i.level==='error'&&i.edge!=null&&!i.fit&&!seen.has(i.node)){bad.add(i.edge);if(i.node!=null)seen.add(i.node)}if(!bad.size)return{graph:g,cut,ok:R.check.ok};cut+=bad.size;const e=g.edges.filter((_,i)=>!bad.has(i));if(e.length<3)break;g=cleanGraph({...g,edges:e})}return{graph:g,cut,ok:false}}
/* наименьший размер, при котором все стержни длиннее двух дисков */
function fitSize(graph,M,items){const ok=s=>!build(graph,{...M,size:s,quick:true},[]).issues.some(i=>i.short);let hi=M.size;if(ok(hi))return hi;let lo=hi;for(let k=0;k<14&&!ok(hi);k++){lo=hi;hi*=1.3}for(let k=0;k<5;k++){const m=(lo+hi)/2;ok(m)?hi=m:lo=m}const st=hi>1500?50:10;return Math.ceil(hi/st)*st}
root.Styk={repair,fitSize,fitSection,V,PRESETS,FORMS,FDEF,SHAPES,LIB,generate,cleanGraph,build,nest,mesh,solve,stats,world,local,holePts,rot2,bbox2,area2,simplify,profArea,circle,TAU};
if(typeof module!=='undefined')module.exports=root.Styk;
})(typeof window!=='undefined'?window:globalThis);
