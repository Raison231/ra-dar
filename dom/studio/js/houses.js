// Движок домов: любой дом = список деталей с реальными размерами, фазой сборки и материалом.
import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const MATS={
  pine:{n:'Сосна, доска',c:'#d9b27c',r:.8},beam:{n:'Брус',c:'#c89a5e',r:.8},log:{n:'Бревно',c:'#b98249',r:.75},larch:{n:'Лиственница',c:'#8f5a34',r:.75},
  osb:{n:'ОСП, плита',c:'#cfa873',r:.9},glass:{n:'Стеклопакет',c:'#9cc9dc',r:.08,o:.45},dark:{n:'Металл',c:'#33383a',r:.45,m:.4},
  ply:{n:'Фанера',c:'#dfbd88',r:.8},concrete:{n:'Бетон',c:'#b7b8b4',r:.95},block:{n:'Газоблок',c:'#dcdcd6',r:.95},canvas:{n:'Тент',c:'#ece6d8',r:.95},wool:{n:'Утеплитель',c:'#e6cf8c',r:1},door:{n:'Дверь',c:'#24414d',r:.6}};
export const PHASES=['Основание','Каркас','Стены','Кровля','Проёмы','Отделка'];
export const TYPES={
  dome:{n:'Купол',W:7,L:7,H:3.5},aframe:{n:'Треугольный A-frame',W:6,L:8,H:6.2},log:{n:'Дом из бревна',W:7,L:8,H:2.7},frame:{n:'Каркасный дом',W:6,L:9,H:2.7},
  barrel:{n:'Дом-бочка',W:4,L:7,H:3.4},concrete:{n:'Бетонный дом',W:8,L:10,H:3},yurt:{n:'Юрта-шатёр',W:7,L:7,H:2},hex:{n:'Соты из модулей',W:4,L:4,H:2.7}};
export const DOME_SHAPES={round:'Полусфера',high:'Высокий',flat:'Пологий',oval:'Овальный'};
export const OPENS={portal:'Портал с дверью',panorama:'Панорама',round:'Круглый вход'};

export function defaults(type='dome'){const t=TYPES[type];return{type,W:t.W,L:t.L,H:t.H,shape:'round',freq:2,open:'portal',sky:true,skin:'full',ply:18,depth:150,wins:2,wood:'natural',roof:'#3b4246',deck:true}}
export const WOODS={natural:'Светлая сосна',amber:'Тёплая лиственница',black:'Чёрное масло',white:'Белёная'};
const TINT={natural:null,amber:'#a9683a',black:'#37332f',white:'#e3dccd'};

export function build(p){
  p={...defaults(p?.type in TYPES?p.type:'dome'),...p};
  p.W=clamp(p.W,2.4,16);p.L=clamp(p.L,2.4,20);p.H=clamp(p.H,2,9);
  const parts=[];
  const add=(name,geo,pos,mat,ph,dims,kind)=>{parts.push({name,geo,pos,mat,ph,dims:dims.map(d=>Math.round(d*1000)),kind,vol:0});return parts.at(-1)};
  const beam=(name,a,b,w,h,mat='beam',ph=1,round)=>{
    const d=b.clone().sub(a),l=d.length();if(l<.05)return;
    const g=round?new T.CylinderGeometry(w/2,w/2,l,12).rotateX(Math.PI/2):new T.BoxGeometry(w,h,l);
    const m=new T.Matrix4(),up=Math.abs(d.y/l)>.98?V(0,0,1):V(0,1,0);
    m.lookAt(b,a,up);g.applyMatrix4(m);
    const q=add(name,g,a.clone().add(b).multiplyScalar(.5),mat,ph,[l,w,h],'linear');q.vol=round?Math.PI*w*w/4*l:l*w*h;return q};
  const box=(name,x,y,z,sx,sy,sz,mat,ph,kind='sheet')=>{const q=add(name,new T.BoxGeometry(sx,sy,sz),V(x,y,z),mat,ph,[sx,sy,sz].sort((a,b)=>b-a),kind);q.vol=sx*sy*sz;return q};
  // выпуклый многоугольник с толщиной
  const plate=(name,pts,t,mat,ph,inset=0)=>{
    const c=pts.reduce((a,v)=>a.add(v),V(0,0,0)).multiplyScalar(1/pts.length);
    const n=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
    const q=pts.map(v=>{const d=v.clone().sub(c),l=d.length();return d.multiplyScalar(Math.max(.05,1-inset/l))});
    const P=[],N=q.length,push=(a,b,c)=>P.push(...a.toArray(),...b.toArray(),...c.toArray());
    const A=q.map(v=>v.clone().addScaledVector(n,t/2)),B=q.map(v=>v.clone().addScaledVector(n,-t/2));
    for(let i=1;i<N-1;i++){push(A[0],A[i],A[i+1]);push(B[0],B[i+1],B[i])}
    for(let i=0;i<N;i++){const j=(i+1)%N;push(A[i],B[i],B[j]);push(A[i],B[j],A[j])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();
    const u=q[1].clone().sub(q[0]).normalize(),v=n.clone().cross(u);let a=[9,-9],b=[9,-9],ar=0;
    for(const w of q){const x=w.dot(u),y=w.dot(v);a=[Math.min(a[0],x),Math.max(a[1],x)];b=[Math.min(b[0],y),Math.max(b[1],y)]}
    for(let i=1;i<N-1;i++)ar+=q[i].clone().sub(q[0]).cross(q[i+1].clone().sub(q[0])).length()/2;
    const r=add(name,g,c,mat,ph,[Math.max(a[1]-a[0],b[1]-b[0]),Math.min(a[1]-a[0],b[1]-b[0]),t],'sheet');r.vol=ar*t;r.area=ar;return r};
  const cut=(a,b,holes)=>{let s=[[a,b]];for(const [x,y] of holes)s=s.flatMap(([m,n])=>y<=m||x>=n?[[m,n]]:[[m,x],[y,n]].filter(([i,j])=>j-i>.08));return s};
  const {W,L,H}=p,w2=W/2,l2=L/2;
  const deck=(x,z,front=1.6)=>{ // сваи, лаги, доска
    for(const sx of[-1,0,1])for(const sz of[-1,0,1])beam('Свая винтовая',V(sx*(x-.3),-.75,sz*(z-.3)),V(sx*(x-.3),-.2,sz*(z-.3)),.108,.108,'dark',0,true);
    const n=Math.max(3,Math.round(x*2/.9));for(let i=0;i<=n;i++)beam('Лага пола',V(-x+i*2*x/n,-.12,-z),V(-x+i*2*x/n,-.12,z),.05,.15,'beam',0);
    const m=Math.round((2*z)/.4);for(let i=0;i<m;i++)box('Настил пола',0,-.022,-z+(i+.5)*2*z/m,2*x,.04,2*z/m-.008,'pine',0,'linear');
    if(p.deck&&front){const k=Math.round(front/.2);for(let i=0;i<k;i++)box('Террасная доска',0,-.03,z+(i+.5)*front/k,2*x,.036,front/k-.012,'larch',5,'linear');
      for(const s of[-1,1])beam('Столб террасы',V(s*(x-.1),-.75,z+front-.1),V(s*(x-.1),-.05,z+front-.1),.1,.1,'larch',5)}};
  // четыре стены прямоугольного дома: at(s) точка вдоль стены
  const walls=(off=0)=>[
    {n:'front',len:W,at:(s,y,o=0)=>V(-w2+s,y,l2+off+o),dir:'x'},{n:'back',len:W,at:(s,y,o=0)=>V(w2-s,y,-l2-off-o),dir:'x'},
    {n:'left',len:L,at:(s,y,o=0)=>V(-w2-off-o,y,-l2+s),dir:'z'},{n:'right',len:L,at:(s,y,o=0)=>V(w2+off+o,y,l2-s),dir:'z'}];
  const holesOf=w=>{const h=[];
    if(w.n==='front'){const c=w.len/2;if(p.open==='panorama')h.push([c-w.len*.34,c+w.len*.34,.05,2.25,'g']);else{h.push([c-.5,c+.5,0,2.1,'d']);if(w.len>5)h.push([.8,c-1.1,.8,2.1,'g'],[c+1.1,w.len-.8,.8,2.1,'g'])}}
    else if(w.n!=='back'){const n=clamp(p.wins|0,0,4);for(let i=0;i<n;i++){const c=w.len*(i+1)/(n+1);h.push([c-.55,c+.55,.85,2.1,'g'])}}
    return h.filter(a=>a[1]-a[0]>.3)};
  const fill=(w,t=.06)=>{for(const [a,b,c,d,k] of holesOf(w)){
    const m=(b-a)>2?Math.ceil((b-a)/1.4):1;
    for(let i=0;i<m;i++){const s=a+(b-a)*(i+.5)/m,q=w.at(s,(c+d)/2),l=(b-a)/m-.06;
      w.dir==='x'?box(k==='d'?'Дверь входная':'Окно',q.x,q.y,q.z,l,d-c-.06,t,k==='d'?'door':'glass',4):box('Окно',q.x,q.y,q.z,t,d-c-.06,l,'glass',4)}
    for(const [u,v] of [[[a,c],[b,c]],[[a,d],[b,d]],[[a,c],[a,d]],[[b,c],[b,d]]])beam('Обсада проёма',w.at(...u),w.at(...v),.06,.16,'dark',4)}};
  const gable=(y0,rise,over,roofMat)=>{ // двускатная кровля, конёк вдоль z
    const sl=Math.hypot(w2,rise),n=Math.round((L+over*2)/.62);
    for(let i=0;i<=n;i++){const z=-l2-over+i*(L+2*over)/n;for(const s of[-1,1])beam('Стропило',V(s*(w2+over*.8),y0-rise*over*.8/w2+.08,z),V(0,y0+rise+.08,z),.05,.18,'beam',3)}
    beam('Коньковый прогон',V(0,y0+rise-.05,-l2-over),V(0,y0+rise-.05,l2+over),.1,.2,'beam',3);
    const k=Math.max(3,Math.round((L+2*over)/1.1)),e=over*.8,ye=y0-rise*e/w2;
    for(const s of[-1,1])for(let i=0;i<k;i++){const a=-l2-over+i*(L+2*over)/k,b=a+(L+2*over)/k-.01,q=[V(0,y0+rise+.22,a),V(s*(w2+e),ye+.22,a),V(s*(w2+e),ye+.22,b),V(0,y0+rise+.22,b)];plate('Лист кровли',s>0?q.reverse():q,.03,'roof',3)}};
  const gableFill=(y0,rise,mat,t=.04,ph=2)=>{const n=Math.round(W/.2);for(const z of[-l2,l2])for(let i=0;i<n;i++){const x=-w2+(i+.5)*W/n,h=rise*(1-Math.abs(x)/w2);if(h>.08)box('Доска фронтона',x,y0+h/2,z,W/n-.008,h,t,mat,ph,'linear')}};

  if(p.type==='dome'){
    const f=p.freq>=4?4:2,R=w2,sy={round:1,high:1.4,flat:.72,oval:1}[p.shape]||1,sx=p.shape==='oval'?1.35:1;
    const bare=p.skin==='frame',HR=.165,pt0=p.ply/1000,dp=p.depth/1000;if(!bare)deck(R*sx+.15,R+.15);
    const ico=new T.IcosahedronGeometry(1,f-1),a=ico.attributes.position,phi=(1+Math.sqrt(5))/2;
    const rot=new T.Quaternion().setFromUnitVectors(V(-1,phi,0).normalize(),V(0,1,0)),spin=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/10);
    const pt=i=>{const v=V().fromBufferAttribute(a,i).normalize().applyQuaternion(rot).applyQuaternion(spin);if(Math.abs(v.y)<.03)v.y=0;return v};
    const key=v=>v.toArray().map(x=>Math.round(x*50)).join(),E=new Map(),hubs=new Map();
    const S=v=>V(v.x*R*sx,v.y*R*sy,v.z*R);
    for(let i=0;i<a.count;i+=3){const t=[pt(i),pt(i+1),pt(i+2)],c=t[0].clone().add(t[1]).add(t[2]).multiplyScalar(1/3);if(c.y<.02)continue;
      const front=c.z>.62&&Math.abs(c.x)<.42,low=c.y<.52;
      for(let k=0;k<3;k++){const u=t[k],v=t[(k+1)%3],id=[key(u),key(v)].sort().join('|');E.set(id,[u,v]);hubs.set(key(u),u)}
      if(bare)continue;const glass=(p.sky&&c.y>.86)||(p.open==='panorama'&&c.z>.35&&c.y<.8);
      if(front&&low&&p.open!=='panorama')continue;
      plate(glass?'Стеклопакет треугольный':'Панель треугольная',t.map(v=>S(v).multiplyScalar(1.012)),.05,glass?'glass':(p.wood==='natural'?'pine':'larch'),glass?4:2,.055)}
    if(bare){ // фанерный каркас как в ролике: рёбра + по две пластины на узел
      const lens=[...new Set([...E.values()].map(([u,v])=>Math.round(S(u).distanceTo(S(v))*1000)))].sort((a,b)=>a-b),deg=new Map(),L1=[];for(const l of lens)if(!L1.some(x=>Math.abs(x-l)<4))L1.push(l);
      for(const [u,v] of E.values()){const a=S(u),b=S(v),l=a.distanceTo(b)*1000,t=String.fromCharCode(65+L1.findIndex(x=>Math.abs(x-l)<4)),d=b.clone().sub(a).normalize(),n=a.clone().add(b).normalize(),q=beam('Ребро '+t,a.clone().addScaledVector(d,HR*.35),b.clone().addScaledVector(d,-HR*.35),pt0,dp,'ply',1);
        if(q){q.geo.dispose();const z=d,y=n.clone().addScaledVector(z,-n.dot(z)).normalize(),x=y.clone().cross(z),l2=a.distanceTo(b)-HR*.7;q.geo=new T.BoxGeometry(pt0,dp,l2).applyMatrix4(new T.Matrix4().makeBasis(x,y,z))}
        for(const w of[key(u),key(v)])deg.set(w,(deg.get(w)||'')+t)}
      for(const [k,u] of hubs){const c=S(u),n=c.clone().normalize(),x=(Math.abs(n.y)>.95?V(1,0,0):V(0,1,0)).cross(n).normalize(),y=n.clone().cross(x);
        for(const s of[1,-1]){const o=c.clone().addScaledVector(n,s*(dp/2+pt0/2)),P=[];for(let i=0;i<8;i++){const g=(i+.5)*Math.PI/4;P.push(o.clone().addScaledVector(x,Math.cos(g)*HR).addScaledVector(y,Math.sin(g)*HR))}const q=plate('Пластина узла H'+deg.get(k).length,P,pt0,'ply',1);q.hub=true}}
    }else for(const [u,v] of E.values())beam('Ребро купола',S(u),S(v),.06,.12,'beam',1);
    if(!bare)for(const u of hubs.values()){const q=S(u);box('Узел-коннектор',q.x,q.y,q.z,.16,.16,.16,'dark',1,'unit')}
    if(!bare&&p.open!=='panorama'){const z=R*1.02,h=Math.min(2.2,R*sy*.75);
      if(p.open==='round'){for(let i=0;i<14;i++){const g=i/14*Math.PI*2,g2=(i+1)/14*Math.PI*2,r=h/2+.12;beam('Сегмент круглого портала',V(Math.cos(g)*r,h/2+Math.sin(g)*r,z),V(Math.cos(g2)*r,h/2+Math.sin(g2)*r,z),.35,.1,'larch',4)}
        const c=[];for(let i=0;i<14;i++){const g=i/14*Math.PI*2;c.push(V(Math.cos(g)*h/2,h/2+Math.sin(g)*h/2,z-.05))}plate('Дверь круглая',c,.06,'door',4)}
      else{box('Дверь входная',0,h/2,z+.05,.95,h-.05,.07,'door',4);for(const s of[-1,1]){box('Стойка портала',s*.62,h/2,z-.2,.12,h+.1,.9,'larch',4);box('Боковое остекление',s*.98,h*.42,z-.22,.55,h*.8,.05,'glass',4)}box('Козырёк портала',0,h+.1,z-.15,1.5,.1,1.1,'larch',4)}}
  }else if(p.type==='aframe'){
    deck(w2,l2);const n=Math.round(L/.95);
    for(let i=0;i<=n;i++){const z=-l2+i*L/n;for(const s of[-1,1])beam('Стропильная нога',V(s*w2,0,z),V(0,H,z),.075,.2,'beam',1);beam('Ригель',V(-w2*.55,H*.45,z),V(w2*.55,H*.45,z),.05,.18,'beam',1)}
    const sl=Math.hypot(w2,H),m=Math.round(sl/.32);
    for(const s of[-1,1]){const nx=H/sl*s,ny=w2/sl;
      for(let i=0;i<m;i++){const a=i/m,b=(i+1)/m-.004,P=(k,z,o)=>V(s*w2*(1-k)+nx*o,H*k+ny*o,z);const q=[P(a,-l2-.1,.13),P(a,l2+.1,.13),P(b,l2+.1,.13),P(b,-l2-.1,.13)];const sky=p.sky&&s>0;plate('Доска обшивки',s>0?q.reverse():q,.028,'pine',2)}
      const k=Math.round(L/1.1);for(let i=0;i<k;i++){const a=-l2-.15+i*(L+.3)/k,b=a+(L+.3)/k-.012,P=(k,z)=>V(s*w2*(1-k)*1.03+nx*.19,H*k*1.01+ny*.19,z),q=[P(0,a),P(0,b),P(1,b),P(1,a)];plate('Лист кровли',s>0?q.reverse():q,.03,'roof',3)}}
    const xw=y=>w2*(1-y/H)-.12,ys=[.05,2.25,H*.62,H-.35];
    for(let r=0;r<3;r++)for(const s of[-1,1]){const a=ys[r],b=ys[r+1]-.05;if(b<=a)continue;const x0=r===0&&p.open!=='panorama'?.55:.03;if(xw(b)<x0+.05){plate('Стеклопакет фасадный',[V(s*x0,a,l2),V(s*xw(a),a,l2),V(s*x0,b,l2)],.05,'glass',4,.03);continue}plate('Стеклопакет фасадный',[V(s*x0,a,l2),V(s*xw(a),a,l2),V(s*xw(b),b,l2),V(s*x0,b,l2)],.05,'glass',4,.03)}
    if(p.open!=='panorama')box('Дверь входная',0,1.1,l2,1,2.15,.07,'door',4);
    const c=Math.round(W/.2);for(let i=0;i<c;i++){const x=-w2+(i+.5)*W/c,h=H*(1-Math.abs(x)/w2)-.05;if(h>.1)box('Доска задней стены',x,h/2,-l2,W/c-.008,h,.03,'pine',2,'linear')}
  }else if(p.type==='log'){
    deck(w2,l2);const d=.24,n=Math.round(H/(d*.9)),st=H/n;
    for(const [i,w] of walls().entries())for(let k=0;k<n;k++){const odd=i<2?0:st/2,y=st/2+k*st+odd;const hs=holesOf(w).filter(h=>y>h[2]&&y<h[3]).map(h=>[h[0]-.03,h[1]+.03]);
      for(const [a,b] of cut(-.35,w.len+.35,hs))beam('Бревно венца',w.at(a,y),w.at(b,y),d,d,'log',2,true)}
    walls().forEach(w=>fill(w));const rise=w2*.75;gableFill(H,rise,'pine');gable(H+.1,rise,.6);
  }else if(p.type==='frame'){
    deck(w2,l2);for(const w of walls()){const hs=holesOf(w);
      beam('Нижняя обвязка',w.at(0,.025),w.at(w.len,.025),.15,.05,'beam',1);beam('Верхняя обвязка',w.at(0,H-.025),w.at(w.len,H-.025),.15,.05,'beam',1);
      const n=Math.round(w.len/.6);for(let i=0;i<=n;i++){const s=i*w.len/n,h=hs.filter(h=>s>h[0]&&s<h[1]).map(h=>[h[2]-.05,h[3]+.05]);for(const [a,b] of cut(.05,H-.05,h))beam('Стойка каркаса',w.at(s,a),w.at(s,b),.05,.15,'beam',1)}
      for(const h of hs)beam('Перемычка',w.at(h[0]-.05,h[3]+.09),w.at(h[1]+.05,h[3]+.09),.15,.15,'beam',1);
      const m=Math.round(w.len/.15),t=.024;for(let i=0;i<m;i++){const s=(i+.5)*w.len/m,h=hs.filter(h=>s>h[0]-.02&&s<h[1]+.02).map(h=>[h[2]-.02,h[3]+.02]);
        for(const [a,b] of cut(-.05,H,h)){const q=w.at(s,(a+b)/2,.1);w.dir==='x'?box('Планкен фасада',q.x,q.y,q.z,w.len/m-.012,b-a,t,'larch',2,'linear'):box('Планкен фасада',q.x,q.y,q.z,t,b-a,w.len/m-.012,'larch',2,'linear')}}
      fill(w,.05)}
    const rise=w2*.85;gableFill(H,rise,'larch');gable(H,rise,.35);
  }else if(p.type==='barrel'){
    const R=w2,yc=Math.min(R*.72,H-R),a0=-Math.asin(clamp(yc/R,0,.95)),span=Math.PI-2*a0;deck(R*.8,l2,p.deck?1.4:0);
    const A=(k,r)=>{const g=a0+span*k;return[Math.cos(g)*r,yc+Math.sin(g)*r]};
    const ribs=Math.max(3,Math.round(L/1.4));for(let i=0;i<=ribs;i++){const z=-l2+.1+i*(L-.2)/ribs;for(let k=0;k<12;k++){const a=A(k/12,R-.08),b=A((k+1)/12,R-.08);beam('Сегмент шпангоута',V(a[0],a[1],z),V(b[0],b[1],z),.08,.12,'beam',1)}}
    const n=Math.round(span*R/.16);for(let i=0;i<n;i++){const g=a0+span*(i+.5)/n,q=box('Клёпка корпуса',0,0,0,.045,span*R/n-.004,L,'larch',2,'linear');q.geo.rotateZ(g);q.pos.set(Math.cos(g)*R,yc+Math.sin(g)*R,0)}
    const m=Math.round(span*R*.55/.55);for(let i=0;i<m;i++){const g0=Math.PI/2-.95+1.9*i/m,g1=g0+1.9/m-.01,P=(g,z)=>V(Math.cos(g)*(R+.06),yc+Math.sin(g)*(R+.06),z);plate('Лист кровли',[P(g0,l2),P(g0,-l2),P(g1,-l2),P(g1,l2)],.02,'roof',3)}
    for(const z of[-l2+.05,l2-.05]){const c=Math.round(W/.16);for(let i=0;i<c;i++){const x=-R+(i+.5)*W/c,h=Math.sqrt(Math.max(0,R*R-x*x)),y0=Math.max(0,yc-h),y1=yc+h-.06;const hole=z>0?(p.open==='panorama'?Math.abs(x)<R*.72:Math.abs(x)<.52):false;for(const [a,b] of cut(y0,y1,hole?[[0,2.05]]:[]))if(b-a>.1)box('Доска торца',x,(a+b)/2,z,W/c-.006,b-a,.045,'pine',2,'linear')}}
    if(p.open==='panorama')for(const s of[-1,0,1])box('Стеклопакет торца',s*R*.48,1.03,l2-.05,R*.46,2,.05,'glass',4);else box('Дверь входная',0,1.03,l2-.05,1,2.02,.06,'door',4);
    beam('Стяжной обруч',V(-R*.8,.02,l2*.6),V(R*.8,.02,l2*.6),.04,.04,'dark',5);beam('Стяжной обруч',V(-R*.8,.02,-l2*.6),V(R*.8,.02,-l2*.6),.04,.04,'dark',5);
  }else if(p.type==='concrete'){
    box('Фундаментная плита',0,-.3,0,W+.6,.3,L+.6,'concrete',0,'unit');const bh=.25,bl=.6,t=.3;
    for(const w of walls()){const hs=holesOf(w),n=Math.round(H/bh);for(let k=0;k<n;k++){const y=(k+.5)*H/n;const h=hs.filter(h=>y>h[2]-.02&&y<h[3]+.02).map(h=>[h[0],h[1]]);const from=w.dir==='x'?-t/2:t/2,to=w.dir==='x'?w.len+t/2:w.len-t/2;
        for(const [a,b] of cut(from,to,h)){let s=a;const first=(k%2)?bl/2:bl;let e=a+first;while(s<b-.02){const E=Math.min(e,b),q=w.at((s+E)/2,y);w.dir==='x'?box('Блок стеновой',q.x,q.y-.15,q.z,E-s-.008,H/n-.008,t,'block',2,'unit'):box('Блок стеновой',q.x,q.y-.15,q.z,t,H/n-.008,E-s-.008,'block',2,'unit');s=E;e=s+bl}}}
      for(const h of hs)beam('Перемычка бетонная',w.at(h[0]-.2,h[3]-.02),w.at(h[1]+.2,h[3]-.02),t+.02,.2,'concrete',2);fill(w,.08)}
    const n=Math.round(L/1.2);for(let i=0;i<n;i++)box('Плита перекрытия',0,H-.03,-l2+(i+.5)*L/n+.25,W+.9,.22,L/n+(.9/n)-.02,'concrete',3,'unit');
    for(const w of walls(.38))beam('Парапет',w.at(-.38,H+.2),w.at(w.len+.38,H+.2),.12,.26,'dark',3);
    const c=Math.round(W*.28/.09);for(let i=0;i<c;i++)box('Рейка фасадная',-w2+.1+i*.09,H/2-.2,l2+.22,.045,H-.1,.05,'larch',5,'linear');
  }else if(p.type==='yurt'){
    const R=w2,n=24,top=H+R*.55,rc=.75;deck(R+.1,R+.1);const q=(i,r,y)=>V(Math.sin((i+.5)/n*Math.PI*2)*r,y,Math.cos((i+.5)/n*Math.PI*2)*r);
    const door=i=>i===n-1||(p.open==='panorama'&&(i===0||i===n-2));
    for(let i=0;i<n;i++){if(!door(i)){for(let k=0;k<2;k++){beam('Решётка стены',q(i+k*.5,R,0),q(i+k*.5+.5,R,H),.03,.05,'pine',1);beam('Решётка стены',q(i+k*.5+.5,R,0),q(i+k*.5,R,H),.03,.05,'pine',1)}}
      beam('Обвязка верхняя',q(i,R,H),q(i+1,R,H),.08,.08,'beam',1);beam('Жердь купола',q(i,R,H),q(i,rc,top),.05,.07,'beam',1);beam('Кольцо шанырака',q(i,rc,top),q(i+1,rc,top),.12,.12,'larch',1);
      if(!door(i))plate('Полотно стены',[q(i,R+.06,0),q(i+1,R+.06,0),q(i+1,R+.06,H),q(i,R+.06,H)],.02,'canvas',2);
      else if(p.open==='panorama')plate('Окно мягкое',[q(i,R+.06,0),q(i+1,R+.06,0),q(i+1,R+.06,H),q(i,R+.06,H)],.02,'glass',4);
      plate('Полотно кровли',[q(i,R+.25,H-.02),q(i+1,R+.25,H-.02),q(i+1,rc,top+.08),q(i,rc,top+.08)],.02,'canvas',3)}
    const c=[];for(let i=0;i<n;i+=2)c.push(q(i,rc,top+.14));plate('Фонарь светопрозрачный',c,.03,'glass',4);
    if(p.open!=='panorama'){box('Дверь входная',0,H*.48,R+.05,.95,H*.95,.07,'door',4)}
  }else if(p.type==='hex'){
    const R=W/2,ap=R*Math.cos(Math.PI/6),C=[[0,0],[-1.5*R,ap],[1.5*R,ap]].map(([x,z])=>[x*1.01,-z*1.01]);
    C.forEach(([cx,cz],m)=>{const q=(i,y,r=R)=>V(cx+Math.cos(i*Math.PI/3)*r,y,cz+Math.sin(i*Math.PI/3)*r);
      const hexa=(y,r)=>[5,4,3,2,1,0].map(i=>q(i,y,r));for(let i=0;i<6;i++)beam('Опора модуля',q(i,-.75,R*.85),q(i,-.2,R*.85),.108,.108,'dark',0,true);
      plate('Пол модуля',hexa(-.1),.2,'osb',0);
      for(let i=0;i<6;i++){beam('Стойка угловая',q(i,0),q(i,H),.12,.12,'beam',1);const shared=(m===0&&(i===3||i===5))||(m===1&&i===0)||(m===2&&i===2);
        beam('Обвязка модуля',q(i,H),q(i+1,H),.12,.12,'beam',1);if(shared)continue;
        const a=q(i,.02,R*.99),b=q(i+1,.02,R*.99),up=V(0,H-.1,0),front=i===1;
        if(front&&(m===0?p.open!=='panorama':false)){const u=b.clone().sub(a),P=(k,y)=>a.clone().addScaledVector(u,k).setY(y);plate('Дверь входная',[P(.27,.03),P(.73,.03),P(.73,2.1),P(.27,2.1)],.07,'door',4);plate('Панель стены',[P(0,.03),P(.26,.03),P(.26,H-.08),P(0,H-.08)],.12,'larch',2);plate('Панель стены',[P(.74,.03),P(1,.03),P(1,H-.08),P(.74,H-.08)],.12,'larch',2);plate('Панель стены',[P(.27,2.13),P(.73,2.13),P(.73,H-.08),P(.27,H-.08)],.12,'larch',2)}
        else plate(front||i===2?'Стеклопакет модуля':'Панель стены',[a,b,b.clone().add(up),a.clone().add(up)],front||i===2?.06:.12,front||i===2?'glass':'larch',front||i===2?4:2,.05)}
      plate('Крыша модуля',hexa(H+.18,R*1.1),.22,'roof',3);if(p.sky)plate('Зенитный фонарь',hexa(H+.32,R*.35),.06,'glass',4)});
    if(p.deck)for(let i=0;i<10;i++)box('Террасная доска',0,-.05,ap+.15+i*.16,W*.9,.036,.148,'larch',5,'linear');
  }
  // порядок сборки: фаза, затем высота, затем обход по кругу
  const bb=new T.Box3();for(const q of parts){q.geo.computeBoundingBox();bb.union(q.geo.boundingBox.clone().translate(q.pos))}
  const c=bb.getCenter(V(0,0,0));
  parts.sort((a,b)=>a.ph-b.ph||Math.round((a.pos.y-b.pos.y)*3)||Math.atan2(a.pos.x,a.pos.z)-Math.atan2(b.pos.x,b.pos.z));
  parts.forEach((q,i)=>{q.id=i;q.ord=i/parts.length;q.out=V(q.pos.x-c.x,(q.pos.y-c.y)*.9+(q.ph===3?1.1:q.ph===0?-1.1:0),q.pos.z-c.z)});
  return{p,parts,box:bb,center:c,size:bb.getSize(V(0,0,0)),stats:stats(p,parts),tint:TINT[p.wood]};
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,+v||a));

export function stats(p,parts){
  const rows=new Map(),r5=x=>x<60?Math.round(x):Math.round(x/5)*5;
  for(const q of parts){const d=[r5(q.dims[0]),r5(q.dims[1]),r5(q.dims[2])],k=q.name+d.join();const o=rows.get(k)||{name:q.name,mat:q.mat==='roof'?'Кровельный лист':MATS[q.mat].n,dims:d,n:0,vol:0,kind:q.kind,ph:q.ph};o.n++;o.vol+=q.vol;rows.set(k,o)}
  const list=[...rows.values()].sort((a,b)=>a.ph-b.ph||b.n-a.n);
  const wood=parts.filter(q=>['pine','beam','log','larch','osb'].includes(q.mat));
  const area=p.type==='dome'?Math.PI*(p.W/2)**2*(p.shape==='oval'?1.35:1):p.type==='yurt'?Math.PI*(p.W/2)**2:p.type==='hex'?3*1.5*Math.sqrt(3)*(p.W/2)**2:p.type==='barrel'?p.W*.8*p.L:p.W*p.L;
  const cuts=nest(list),sheets=nestSheets(parts,p);
  return{sheets,struts:parts.filter(q=>/^Ребро/.test(q.name)).length,hubs:new Set(parts.filter(q=>q.hub).map(q=>q.id)).size/2,parts:parts.length,kinds:list.length,area:Math.round(area),wood:+wood.reduce((a,q)=>a+q.vol,0).toFixed(1),list,cuts,boards:cuts.reduce((a,c)=>a+c.bars.length,0),
    waste:Math.round(100*(1-cuts.reduce((a,c)=>a+c.used,0)/Math.max(1,cuts.reduce((a,c)=>a+c.bars.length*c.stock,0))))};
}
// раскрой линейных деталей из хлыста 6 м (длинные сращиваются), пропил 5 мм, first-fit decreasing
export function nest(list,stock=6000,kerf=5){
  const g=new Map();for(const r of list){if(r.kind!=='linear'||/Металл/.test(r.mat))continue;const k=r.mat+' '+Math.min(r.dims[1],r.dims[2])+'×'+Math.max(r.dims[1],r.dims[2]);const a=g.get(k)||[];
    for(let i=0;i<r.n;i++){let l=r.dims[0];while(l>stock){a.push(stock);l-=stock}if(l>20)a.push(l)}g.set(k,a)}
  return[...g].map(([sec,ls])=>{ls.sort((a,b)=>b-a);const bars=[];for(const l of ls){const b=bars.find(b=>b.free>=l+kerf||b.free===l);if(b){b.cuts.push(l);b.free-=l+kerf}else bars.push({cuts:[l],free:stock-l-kerf})}
    return{sec,stock,bars,pieces:ls.length,used:ls.reduce((a,b)=>a+b,0)}}).sort((a,b)=>b.pieces-a.pieces);
}

// раскладка плоских деталей на листы 2440×1220 (MaxRects), отступ от края 10, зазор 10
export function nestSheets(parts,p,SW=2440,SH=1220,m=10,gap=10){
  const items=[],half={};for(const q of parts){if(q.kind!=='sheet'&&q.mat!=='ply')continue;if(/glass|roof|canvas|door|dark/.test(q.mat))continue;let [a,b]=[...q.dims].sort((x,y)=>y-x);const oct=!!q.hub,tri=/треуг/.test(q.name);if(tri){if(half[q.name]=!half[q.name])continue;a*=1.5}
    const na=Math.ceil(a/(SW-2*m)),nb=Math.ceil(b/(SH-2*m));if(b<30)continue;for(let i=0;i<na*nb;i++)items.push({w:a/na,h:b/nb,oct,tri,name:q.name})}
  items.sort((a,b)=>b.w*b.h-a.w*a.h||b.w-a.w);const sheets=[];
  const put=(s,it)=>{let best;for(const f of s.free)for(const r of[0,1]){const w=(r?it.h:it.w)+gap,h=(r?it.w:it.h)+gap;if(w<=f.w&&h<=f.h){const k=Math.min(f.w-w,f.h-h);if(!best||k<best.k)best={k,x:f.x,y:f.y,w,h,r}}}
    if(!best)return false;const b=best,nf=[];for(const f of s.free){if(b.x>=f.x+f.w||b.x+b.w<=f.x||b.y>=f.y+f.h||b.y+b.h<=f.y){nf.push(f);continue}
      if(b.x>f.x)nf.push({x:f.x,y:f.y,w:b.x-f.x,h:f.h});if(b.x+b.w<f.x+f.w)nf.push({x:b.x+b.w,y:f.y,w:f.x+f.w-b.x-b.w,h:f.h});if(b.y>f.y)nf.push({x:f.x,y:f.y,w:f.w,h:b.y-f.y});if(b.y+b.h<f.y+f.h)nf.push({x:f.x,y:b.y+b.h,w:f.w,h:f.y+f.h-b.y-b.h})}
    s.free=nf.filter((f,i)=>f.w>25&&f.h>25&&!nf.some((g,j)=>j!==i&&g.x<=f.x&&g.y<=f.y&&g.x+g.w>=f.x+f.w&&g.y+g.h>=f.y+f.h&&(j<i||g.w*g.h>f.w*f.h)));
    s.items.push({...it,x:b.x,y:b.y,w:b.w-gap,h:b.h-gap});return true};
  for(const it of items){if(!sheets.some(s=>put(s,it))){const s={free:[{x:m,y:m,w:SW-2*m+gap,h:SH-2*m+gap}],items:[]};if(put(s,it))sheets.push(s)}if(sheets.length>200)break}
  return sheets.map(s=>s.items);
}
