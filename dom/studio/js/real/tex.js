// Процедурные материалы: шум, рельеф, шероховатость. Ничего не скачивается, всё считается при запуске.
import * as T from 'three';
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const h2=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1442695041)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
// Бесшовный шум с периодом p
export const vn=(x,y,p,s=0,py=p)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),w=(a,m)=>((a%m)+m)%m,a=w(i,p),b=w(i+1,p),c=w(j,py),d=w(j+1,py);return mix(mix(h2(a,c,s),h2(b,c,s),u),mix(h2(a,d,s),h2(b,d,s),u),v)};
export const fbm=(x,y,p,o=5,s=0,py=p)=>{let a=.5,r=0,n=0;for(let i=0;i<o;i++){r+=a*vn(x,y,p,s+i,py);n+=a;a*=.5;x*=2;y*=2;p*=2;py*=2}return r/n};
const v3=(x,y,z,s)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=x-i,g=y-j,h=z-k,u=f*f*(3-2*f),v=g*g*(3-2*g),w=h*h*(3-2*h),q=(a,b,c)=>h2(a+c*57,b+c*131,s+c);return mix(mix(mix(q(i,j,k),q(i+1,j,k),u),mix(q(i,j+1,k),q(i+1,j+1,k),u),v),mix(mix(q(i,j,k+1),q(i+1,j,k+1),u),mix(q(i,j+1,k+1),q(i+1,j+1,k+1),u),v),w)};
export const n3=(x,y,z,o=4,s=3)=>{let a=.5,r=0,n=0;for(let i=0;i<o;i++){r+=a*v3(x,y,z,s+i);n+=a;a*=.5;x*=2.03;y*=2.03;z*=2.03}return r/n};
const dt=(d,w,h,rep=true,aniso=8)=>{const t=new T.DataTexture(d,w,h,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;return t};
export function noiseTex(n=512){const d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n,i=(y*n+x)*4;d[i]=255*cl(fbm(u*4,v*4,4,7,1)*1.5-.25);d[i+1]=255*cl(fbm(u*8,v*8,8,6,20)*1.5-.25);const r=fbm(u*6,v*6,6,6,40);d[i+2]=255*cl(1-Math.abs(r-.5)*5);d[i+3]=255*h2(x,y,7)}return dt(d,n,n)}
// f(u,v) возвращает [высота, r, g, b, шероховатость]; цвет это множитель вокруг .5
export function pbr(w,h,f,bump=2){const H=new Float32Array(w*h),a=new Uint8Array(w*h*4),b=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,r=f(x/w,y/h);H[i]=r[0];a[i*4]=255*cl(r[1]);a[i*4+1]=255*cl(r[2]);a[i*4+2]=255*cl(r[3]);a[i*4+3]=255*cl(r[4])}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,dx=(H[y*w+(x+1)%w]-H[y*w+(x+w-1)%w])*bump,dy=(H[((y+1)%h)*w+x]-H[((y+h-1)%h)*w+x])*bump,l=1/Math.hypot(dx,dy,1);b[i*4]=127.5+127.5*-dx*l;b[i*4+1]=127.5+127.5*-dy*l;b[i*4+2]=127.5+127.5*l;b[i*4+3]=255*cl(H[i])}
  return{map:dt(a,w,h),normalMap:dt(b,w,h)}}
export function textures(){const g=(v,k=1)=>[v,v*k,v*k*k];return{
  wood:()=>pbr(512,256,(u,v)=>{const w=fbm(u*2,v*3,2,3,5,3),r=fbm(u*3,v*48+w*3,3,4,9,48),k=vn(u*2,v*4,2,60,4),kn=k>.93?(k-.93)*9:0,f=vn(u*30,v*180,30,11,180);const h=r*.7+f*.3-kn*.3,c=.36+r*.24+f*.05-kn*.3;return[h,c*1.02,c*.98,c*.92,.62+r*.25]},1.6),
  metal:()=>pbr(256,256,(u,v)=>{const s=fbm(u*2,v*24,2,4,3,24),d=fbm(u*8,v*8,8,4,13),c=.44+s*.08+d*.06;return[s*.2+d*.12,c,c,c*1.02,.3+d*.3]},.8),
  stone:()=>pbr(512,512,(u,v)=>{const R=5,row=Math.floor(v*R),o=(row%2)*.5+row*.13,C=3,x=((u*C+o)%C+C)%C,col=Math.floor(x),fx=x-col,fy=v*R-row,e=fbm(u*16,v*16,16,3,31)*.05,d=Math.min(fx,1-fx)*1.66,dd=Math.min(d,Math.min(fy,1-fy))-e*.6,j=ss(.012,.055,dd),id=h2(col,row,5),n=fbm(u*12,v*12,12,6,8),p=ss(.62,.8,fbm(u*24,v*24,24,3,77));const c=(.34+id*.2+n*.18-p*.08)*mix(.42,1,j);return[j*.75+n*.22-p*.1,c*1.0,c*.985,c*.96,.55+n*.35]},3.2),
  concrete:()=>pbr(256,256,(u,v)=>{const n=fbm(u*5,v*5,5,6,4),p=vn(u*40,v*40,40,9)>.93?.25:0,c=.42+n*.16-p*.3;return[n*.4-p,c,c,c*.985,.75+n*.15]},1.4),
  fabric:()=>pbr(256,256,(u,v)=>{const a=Math.sin(u*Math.PI*96)*.5+.5,b=Math.sin(v*Math.PI*96)*.5+.5,n=fbm(u*6,v*6,6,4,2),k=(Math.floor(u*48)+Math.floor(v*48))%2?a:b;const c=.42+k*.08+n*.08;return[k*.5+n*.8,c,c,c,.85]},.9),
  coat:()=>pbr(512,512,(u,v)=>{const w=fbm(u*3+fbm(u*4,v*4,4,3,8)*1.2,v*4,3,4,6,4),r=1-Math.abs(w-.5)*4,n=vn(u*120,v*120,120,3);const c=.43+w*.12+n*.02;return[cl(r)*.7+n*.05,c,c,c,.42+w*.2]},3),
  skin:()=>pbr(256,256,(u,v)=>{const n=vn(u*70,v*70,70,1),m=fbm(u*5,v*5,5,4,2),c=.46+m*.08;return[n*.5+m*.3,c*1.03,c*.97,c*.95,.42+m*.2+n*.1]},.5),
  hair:()=>pbr(256,256,(u,v)=>{const n=fbm(u*70,v*5+vn(u*8,v*4,8,2,4)*2,70,3,1,5),c=.25+n*.5;return[n,c,c,c,.6+n*.2]},3),
  knit:()=>pbr(256,256,(u,v)=>{const a=Math.abs(Math.sin(u*Math.PI*24)),b=Math.abs(Math.sin(v*Math.PI*30+(a>.5?.6:0))),h=a*.7+b*.3,c=.3+h*.24;return[h,c,c,c,.95]},3),
  roof:()=>pbr(256,256,(u,v)=>{const n=fbm(u*3,v*3,3,5,71),s=fbm(u*30,v*2,30,3,41,2),c=.42+n*.12+s*.06;return[n*.15+s*.05,c,c,c*1.03,.34+n*.25]},.9),
  leaf:()=>pbr(64,64,(u,v)=>{const m=Math.abs(v-.5),c=.42+.16*(1-m*2)+.05*Math.sin((u*20+m*8)*3);return[1-m,c,c,c,.5]},1)}}
