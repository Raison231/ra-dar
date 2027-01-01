// Дороги на экране: одно полотно на участок 64×64 м. Края, разметка, бордюры и стыки покрытий рисует шейдер по расстоянию до края.
import * as T from '../../lib/three.module.min.js';
import { USE, grain } from '../world/ground.js';
import { tileMesh, TL } from '../../engine/roads/mesh.js';
import { attach, KINDS, SF } from '../../engine/roads/index.js';
import { Sides } from './sides.js';
const HOLE = `{vec2 hq=(vP-uHc.xy)*uHc.z;if(hq.x>0.&&hq.y>0.&&hq.x<1.&&hq.y<1.&&texture2D(uH,hq).r>.5)discard;}if(uCut>.5&&mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.)>.5)discard;`;
// Оформление дорог и покрытий таблицами: шейдер один на все виды
const lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, table = (w, R) => { const d = new Float32Array(w * R.length * 4); R.forEach((r, y) => r.forEach((v, x) => d.set(v, (y * w + x) * 4))); const t = new T.DataTexture(d, w, R.length, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; };
const NO = [0, 0, 0, -1], looks = () => { const R = [[[0, 0, 0, 0], NO, NO, NO, NO]]; for (const k of Object.values(KINDS)) for (const m of [1, 0]) { const L = m ? k.L || [] : [], B = k.B || [], q = i => L[i] ? [L[i][0], L[i][1], L[i][2], L[i][3]] : NO, c = k.curb; R.push([[m ? k.st : 0, k.arr && m ? 1 : 0, k.bay && m ? 1 : 0, k.w > 25 ? .16 : .055], q(0), q(1), q(2), q(3), B[0] ? [B[0][0], B[0][1], B[0][3], 1] : [0, 0, 0, 0], B[0] ? [...lin(B[0][2]), 1] : [0, 0, 0, 0], [k.mt || 0, k.gm || 0, k.strip || 0, 0], [k.vg || 0, k.bk || 0, k.wp || 0, k.wc ? 1 : 0], [...lin(k.wc || '#ffffff'), 0], c ? [...lin(c[0]), c[2]] : [0, 0, 0, 0], c ? [...lin(c[1]), 1] : [0, 0, 0, 0]]); } return table(12, R); };
const stuff = () => table(3, Object.values(SF).map(m => [[m.p ?? 0, m.s?.[0] || 0, m.s?.[1] || 0, m.j || 0], [...lin(m.a || '#ffffff'), m.sh ?? 1], [...lin(m.b || '#ffffff'), m.w || 0]])); let TL_, TS_;
const LIB = `
vec2 gP,gR;float gl=0.;vec3 gc=vec3(0.);
float ln(float d,float w){float a=fwidth(d)+.004;return smoothstep(w+a,w-a*.3,abs(d));}
float h2(vec2 q){return fract(sin(dot(q,vec2(12.99,78.23)))*437.5);}
vec3 slab(vec2 p,vec2 s,float g,float sh,vec2 a){vec2 q=p/s;q.x+=sh*.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5)*s;a+=.002;vec2 e=smoothstep(s*.5-g-a,s*.5-g+a,f);return vec3(max(e.x,e.y)*clamp(1.-max(a.x,a.y)*6.,.15,1.),h2(floor(q)),0.);}
vec2 jn(float d,float g,float a,vec2 id){return vec2(smoothstep(g+a,g-a,d)*clamp(1.-a*6.,.15,1.),h2(id));}
vec3 lc(float i){return i<.5?vec3(.72,.72,.69):i<1.5?vec3(.78,.5,.06):i<2.5?vec3(.08,.2,.6):i<3.5?vec3(.6,.04,.03):i<4.5?vec3(.1,.8,1.):vec3(1.,.15,.6);}
float dsh(float k,float S){return k<.5?1.:k<1.5?step(fract(S/7.),.45):k<2.5?step(fract(S/3.),.5):step(fract(S/12.),.34);}
vec3 hm(float id,vec2 p,vec2 rc,float hw,vec3 n1,vec3 n2,vec3 n3,float nr){
 int y=int(id+.5);vec4 m=texelFetch(uM,ivec2(0,y),0);vec4 A=texelFetch(uM,ivec2(1,y),0),B=texelFetch(uM,ivec2(2,y),0);float t=m.x,a=max(gP.x,gP.y);vec2 s=m.yz;
 if(t<.5){vec3 c=vec3(.082,.085,.09)*(.8+.35*n1.r)*(.9+.25*n2.r)+nr*.06*(n3.b-.45);c*=A.rgb;if(s.x>.5){c*=s.y;float k=abs(texture2D(dt,p*.041).g-.5),k2=abs(texture2D(dt,p*.13+.3).r-.52);c*=1.-.4*nr*max(smoothstep(.016,.004,k),smoothstep(.02,.006,k2)*step(.5,n1.g));vec2 q=floor(p/vec2(3.7,2.9)),f=fract(p/vec2(3.7,2.9));float h=h2(q);if(h>.91&&f.x>.15&&f.x<.15+h*.7&&f.y>.2&&f.y<.75)c*=.72;}return c;}
 if(t<1.5){vec3 k=slab(p,s,m.w,A.w,gP);return mix(A.rgb,B.rgb,k.y)*(.84+.3*n2.r)*(1.-.5*k.x);}
 if(t<2.5){vec2 q=p/s.y,i=floor(q),f=q-i;float k=mod(i.x-i.y,4.);vec2 l=f,z=vec2(2.,1.);if(k<1.5){l.x+=step(.5,k);i.x-=step(.5,k);}else{z=vec2(1.,2.);float u=step(k,2.5);l.y+=u;i.y-=u;}vec2 e=min(l,z-l)*s.y;vec2 j=jn(min(e.x,e.y),m.w,a,i+z*.37);return mix(A.rgb,B.rgb,j.y)*(.84+.3*n2.r)*(1.-.5*j.x);}
 if(t<3.5){if(B.w>0.)p+=(texture2D(dt,p*.31).rg-.5)*B.w*3.;vec2 q=p/s.x,r=vec2(1.,1.732),u=mod(q,r)-r*.5,v=mod(q-r*.5,r)-r*.5,g=dot(u,u)<dot(v,v)?u:v;vec2 b=abs(g);float d=(.5-max(dot(b,vec2(.5,.866)),b.x))*s.x;vec2 j=jn(d,m.w,a,floor((q-g)*7.+.5));return mix(A.rgb,B.rgb,j.y)*(.82+.34*n2.r)*(1.-.55*j.x);}
 if(t<4.5){float R=s.x;vec2 q=p/vec2(R,R*.5);float j=floor(q.y),o=mod(j,2.)*.5;vec2 c=vec2(floor(q.x-o)+.5+o,j),l=p-c*vec2(R,R*.5);float d=length(l);if(d>R*.5){j-=1.;o=mod(j,2.)*.5;c=vec2(floor(q.x-o)+.5+o,j);l=p-c*vec2(R,R*.5);d=length(l);}float r=d/s.y,ri=floor(r),an=atan(l.x,max(l.y,1e-4))*(ri+.5),e=min(min(fract(r),1.-fract(r)),min(fract(an),1.-fract(an)))*s.y;vec2 k=jn(e,m.w,a,c*3.1+vec2(ri,floor(an)));return mix(A.rgb,B.rgb,k.y)*(.84+.3*n2.r)*(1.-.5*k.x);}
 if(t<5.5){vec3 k=slab(rc,s,m.w,s.y>9.?0.:0.,gR);vec3 c=mix(A.rgb,B.rgb,k.y)*(.84+.3*n2.r);if(s.y>9.)c*=.9+.2*texture2D(dt,rc.yx*vec2(.12,2.3)).r;return c*(1.-.62*k.x);}
 if(t<6.5){float h=clamp(rc.y/hw*.5+.5,0.,1.)*6.999;float i=floor(h);vec3 c=i<1.?vec3(.66,.05,.05):i<2.?vec3(.8,.25,.03):i<3.?vec3(.82,.6,.05):i<4.?vec3(.1,.45,.1):i<5.?vec3(.05,.4,.62):i<6.?vec3(.06,.13,.5):vec3(.28,.07,.45);return c*(.85+.25*n2.r);}
 if(t<7.5){float k=abs(texture2D(dt,p*.05).g-.5);rgh=.12;return mix(A.rgb,B.rgb,n1.r)*(.9+.15*n2.r)+.25*smoothstep(.014,.002,k);}
 if(t<8.5)return mix(A.rgb,B.rgb,n2.r)*(.9+.2*nr*(n3.b-.4));
 if(t<9.5){vec2 q=floor(p/s);vec3 k=slab(p,s,m.w,0.,gP);rgh=.45;return mix(A.rgb,B.rgb,mod(q.x+q.y,2.))*(.92+.14*n2.r)*(1.-.35*k.x);}
 if(t<10.5){vec2 f=abs(fract(rc/s)-.5)*s,q=s*.5-f;float d=min(q.x,q.y),w=gR.x+gR.y;float g=smoothstep(.03+w,.0,d)+.25*exp(-d*9.);gc+=B.rgb*g*.55;rgh=.35;return A.rgb*(.9+.3*n2.r);}
 {vec3 c=mix(A.rgb,B.rgb,smoothstep(.3,.75,n1.r));vec2 q=p*3.,i=floor(q);float h=h2(i);vec2 f=fract(q)-.5-(vec2(h2(i+7.),h2(i+3.))-.5)*.6;float g=step(.72,h)*smoothstep(.05+h*.12,.0,length(f));gc+=mix(vec3(.6,.75,1.),vec3(1.,.85,.6),h2(i+1.))*g*.9+c*.25;rgh=.4;return c;}
}`;
function mat(p) {
  const C = h => new T.Color(h), m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), u = { dt: { value: grain() }, uL: { value: TL_ ||= looks() }, uM: { value: TS_ ||= stuff() }, uDirt: { value: C(p.col.rock).lerp(C(0x94704a), .62) }, uGrass: { value: C(p.col.off) }, uSandC: { value: C(p.col.sand ?? 0xd8bd8c) }, uH: USE.uH, uHc: USE.uHc, uCut: USE.uCut, uSnow: USE.uSnow, uWet: USE.uWet };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a0,a1,a2,a3,a4;attribute vec2 a5;varying vec4 v0,v1,v2,v3,v4;varying vec2 v5;varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nv0=a0;v1=a1;v2=a2;v3=a3;v4=a4;v5=a5;vP=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 v0,v1,v2,v3,v4;varying vec2 v5;varying vec2 vP;uniform sampler2D dt,uH;uniform highp sampler2D uL,uM;uniform vec4 uHc;uniform float uCut,uSnow,uWet;uniform vec3 uDirt,uGrass,uSandC;float rgh;${LIB}
#define LK(i) texelFetch(uL,ivec2(i,ky),0)`).replace('#include <color_fragment>', `#include <color_fragment>
${HOLE}
float fd=length(vViewPosition),nr=smoothstep(60.,5.,fd);vec3 n1=texture2D(dt,vP*.027).rgb,n2=texture2D(dt,vP*.19).rgb,n3=texture2D(dt,vP*.93).rgb;
float De=v0.x,Dh=v0.y,Da=v0.z,u=v1.x,au=abs(v1.x),S=v1.y,J=v1.z,Ds=v1.w,hw=v2.x,ed=v2.z,zb=v2.w,vU=v5.y;gP=fwidth(vP);gR=fwidth(vec2(S,u));vec3 c,gs=uGrass*(.62+.5*n3.g)*(.8+.4*n2.r);rgh=.92;
if(vU>.5){ // тротуар, разделительная и бордюрный камень
 int ky=int((vU>2.5?v2.y:v4.y)+.5);vec4 w=LK(8);float md=LK(7).x;float k=vU>2.5?smoothstep(-.17,-.15,v4.x):vU>1.5?1.:smoothstep(.17,.15,Da);
 vec3 t=w.z>.5||vU>2.5?slab(vP,vec2(.9,.6),.006,1.,gP):slab(vP,vec2(.6,.3),.006,1.,gP);c=(w.w>.5?LK(9).rgb*.95:vec3(.3,.29,.268))*(.86+.2*t.y)*(1.-.45*t.x);c*=.9+.2*n2.r;
 if(vU>2.5){if(md<1.5)c=gs;}
 else if(vU<1.5){float far=smoothstep(2.6,3.,J);if(w.x>.05){float g=smoothstep(.02,-.02,abs(Da-.15-w.x*.5)-w.x*.5)*far;c=mix(c,gs,g);k=max(k,smoothstep(.02,.0,abs(Da-.2-w.x)-.05)*far);}
  if(w.y>.5){float b=smoothstep(.02,-.02,abs(Da-1.15)-.75)*far;c=mix(c,vec3(.33,.07,.045)*(.9+.25*n2.r),b);float l=max(ln(Da-.45,.04),ln(Da-1.85,.04));c=mix(c,vec3(.7),l*far*.9);}}
 vec3 q=slab(vec2(S,0.),vec2(1.,9.),.008,0.,gR);c=mix(c,vec3(.37,.362,.345)*(.9+.2*n3.g),k);void(q);}
else{
 int ky=int(v2.y+.5);vec4 k0=LK(0),k7=LK(7);float st=k0.x,ns=(n2.r*.6+n3.r*.4),rag=(ns-.5);
 if(Da>0.&&Da+(ns-.5)*1.1>.34)discard;if(Da>.75)discard;
 // рыхлое: грунт, гравий, песок
 vec3 dr=uDirt*(.72+.5*n1.r)*(.85+.3*n2.g),gv=vec3(.23,.215,.19)*(.45+1.1*n3.b*nr+.55*(1.-nr)+.2*n2.r),sd=uSandC*(.82+.3*n2.r);float sv=v3.w;
 vec3 so=sv<.5?mix(dr,gv,smoothstep(.15,.35,sv+(ns-.5)*.2)):mix(gv,sd,smoothstep(.65,.85,sv+(ns-.5)*.2));so*=vec3(v4.zw,v5.x);
 float free=smoothstep(.5,3.,J)*step(.2,Dh)*step(au,8.5),rut=exp(-pow((au-hw*.42)/.28,2.));so*=1.-.24*rut*free*(.7+.6*n2.b);
 so=mix(so,gs*1.2,clamp(free*smoothstep(.42,.1,au/hw+(ns-.5)*.5-max(0.,k7.y-.5)*.16)*k7.y,0.,.95));
 // твёрдое
 vec2 rc=ky>0?vec2(S,u):vP;vec3 as=hm(v3.y,vP,rc,hw,n1,n2,n3,nr);if(abs(v3.y-v3.z)>.5){vec3 g0=gc;float r0=rgh;gc=vec3(0.);rgh=.92;vec3 b=hm(v3.z,vP,rc,hw,n1,n2,n3,nr);float w=smoothstep(.49,.51,v3.x);as=mix(as,b,w);gc=mix(g0,gc,w);rgh=mix(r0,rgh,w);}
 as*=1.+.16*exp(-pow((au-hw*.5)/.55,2.))*step(.5,st)*smoothstep(-.3,1.5,J);as*=1.-.25*smoothstep(-.5,0.,Dh);
 if(k7.z>.5)as=mix(as,gs,smoothstep(.02,-.02,au-.42+(ns-.5)*.2)*smoothstep(1.,2.,J));
 float hard=smoothstep(.03,-.03,Dh+rag*.09*step(Ds,2.)+rag*.05),op=smoothstep(.55,.75,J),in1=step(Dh,-.02);
 float gap0=mod(floor(abs(zb)+.5),2.)>.5?4.3:.6;vec4 b0=LK(5);if(b0.w>.5){float e=hw-au,a=gR.y+.01,g=smoothstep(b0.x-a,b0.x+a,e)*smoothstep(b0.y+a,b0.y-a,e);if(b0.z>.5)g*=step(0.,-u);as=mix(as,LK(6).rgb*(.8+.4*n2.r),g*smoothstep(gap0,gap0+.3,J)*.92);}
 // грязь, которую вынесли колёса
 as=mix(as,dr*vec3(v4.zw,v5.x),smoothstep(1.6,-1.2,Ds+(ns-.5)*2.6)*.42*smoothstep(-5.,0.,Dh)*step(sv,.9));
 c=mix(Da>-.02&&Dh<.9?mix(so,gv*.8,.5*step(Dh,Da+.02)):so,as,hard);float rh=min(rgh,.86);rgh=mix(.97,rh,hard);gc*=hard;
 // разметка
 float z=abs(zb),hz=step(.5,mod(floor(z+.5),2.))*step(.5,z),gap=hz>.5?step(4.3,J):1.,wr=hard*(.72+.28*smoothstep(.25,.5,n2.r+.3*n3.r));
 for(int i=1;i<5;i++){vec4 L=LK(i);if(L.w<-.5)break;float l=ln((L.x+L.y==0.?u:au)-L.x*hw-L.y,k0.w)*dsh(L.z,S)*op*gap*in1;vec3 q=lc(L.w);if(L.w>3.5){gc+=q*l*1.1*hard;gc+=q*.16*exp(-abs(au-L.x*hw-L.y)*5.)*op*hard;}c=mix(c,q,l*wr*.9);}
 float mk=0.;if(st>.5&&st<2.6&&z>.5){float J2=hz>.5?4.6:.9;if(hz>.5)mk=max(mk,step(fract(au/1.+.25),.5)*smoothstep(.85,.9,J)*smoothstep(3.75,3.7,J)*step(au,hw-.45));if(z>1.5)mk=max(mk,step(J2,J)*step(J,J2+.38)*step(.15,-u*sign(zb))*step(au,hw-.4));}
 if(k0.y>.5){vec2 q=vec2(abs(au-hw*.5),mod(S,24.)-12.);mk=max(mk,(step(q.x,.09)*step(-1.7,q.y)*step(q.y,.5)+step(.4,q.y)*step(q.x,(1.7-q.y)*.34)*step(q.y,1.7))*step(7.,J));}
 if(k0.z>.5)mk=max(mk,step(hw-2.25,au)*smoothstep(.055+gR.x,.045-gR.x*.3,abs(fract(S/6.)-.5)*6.)*step(4.5,J)*in1);
 if(ed>.5)mk=max(mk,ln(De+.26,.05)*step(Dh,.02));
 c=mix(c,vec3(.72,.72,.69),mk*wr*.9);
 vec4 kb=LK(11);if(kb.w>.5&&De>-.6&&Dh<0.){vec4 ka=LK(10);c=mix(ka.rgb,kb.rgb,step(.5,fract(S/ka.w)))*(.85+.25*n2.r);}
}
c=mix(c,vec3(.82,.86,.9),uSnow*.6*smoothstep(.3,.7,n1.r+.15*n2.r));c*=1.-.35*uWet;diffuseColor.rgb=c;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gc;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(rgh,.2,uWet*smoothstep(.35,.62,texture2D(dt,vP*.027).r));').replace('void(q);', ''); };
  m.customProgramCacheKey = () => 'roads2'; return m;
}
const paint = () => { const m = new T.MeshStandardMaterial({ color: 0xd9d9d4, roughness: .8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uH: USE.uH, uHc: USE.uHc, uCut: USE.uCut }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;uniform sampler2D uH;uniform vec4 uHc;uniform float uCut;').replace('#include <color_fragment>', '#include <color_fragment>\n' + HOLE); }; m.customProgramCacheKey = () => 'roads-paint'; return m; };
export class View {
  constructor(ground) { // земля с дорогами всегда подробная, иначе вдали полотно уходит под траву
    this.G = ground; this.L = ground.land; this.m = mat(this.L.p); this.pm = paint(); this.M = new Map(); attach(this.L); this.sd = new Sides(ground);
    const pc = ground.piece.bind(ground), dr = ground.dirty.bind(ground), up = ground.update.bind(ground), ds = ground.dispose.bind(ground);
    ground.piece = (i, j, n) => { if (n >= 32 || !this.L.net.tiles.has(i + ',' + j)) return pc(i, j, n); const o = pc(i, j, 32); o.userData.n = n; return o; };
    ground.dirty = D => { for (const [k, t] of this.M) { const [i, j] = k.split(',').map(Number); if (D.some(b => b.f && b[2] > i * TL - 3 && b[0] < (i + 1) * TL + 3 && b[3] > j * TL - 3 && b[1] < (j + 1) * TL + 3)) t.h = -1; } dr(D); this.full = 0; };
    ground.update = (x, z, all) => { up(x, z, all); this.update(x, z, all); }; ground.dispose = () => { this.dispose(); ds(); };
  }
  sync() { this.full = 0; }
  update(x, z, all) {
    const N = this.L.net, a = Math.floor(x / 16), b = Math.floor(z / 16); if (a !== this.a || b !== this.b) { this.a = a; this.b = b; this.full = 0; } if (this.full) return; const R = this.G.R * TL, Q = []; for (const t of N.tiles.values()) { const d = Math.hypot((t.i + .5) * TL - x, (t.j + .5) * TL - z); if (d > R + 20) continue; const m = this.M.get(t.k); if (!m || m.h !== t.h) Q.push([d, t]); }
    for (const [k, m] of this.M) { const t = N.tiles.get(k); if (!t || Math.hypot((t.i + .5) * TL - x, (t.j + .5) * TL - z) > R + 90) { this.drop(m); this.M.delete(k); } } Q.sort((p, q) => p[0] - q[0]); const t0 = performance.now(); let n = 0; for (const [, t] of Q) { if (!all && n && performance.now() - t0 > 7) return; n++; const o = this.M.get(t.k); if (o) this.drop(o); this.M.set(t.k, this.make(t)); } this.full = this.sd.update(all) ? 1 : 0;
  }
  make(t) {
    const q = tileMesh(this.L.net, this.L.h0, t.i, t.j), m = { h: t.h }; if (!q) return m; const g = new T.BufferGeometry(), n = q.pos.length / 3, ib = new T.InterleavedBuffer(new Float32Array(q.at), q.n), x0 = t.i * TL, z0 = t.j * TL; void [x0, z0]; g.setAttribute('position', new T.Float32BufferAttribute(q.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.nor, 3)); for (let i = 0; i < 5; i++) g.setAttribute('a' + i, new T.InterleavedBufferAttribute(ib, 4, i * 4)); g.setAttribute('a5', new T.InterleavedBufferAttribute(ib, 2, 20)); g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(q.idx, 1) : new T.Uint16BufferAttribute(q.idx, 1)); g.computeBoundingSphere(); const o = m.o = new T.Mesh(g, this.m); o.receiveShadow = true; o.matrixAutoUpdate = false; this.G.roads.add(o);
    if (q.pi.length) { const p = new T.BufferGeometry(); p.setAttribute('position', new T.Float32BufferAttribute(q.pp, 3)); p.setAttribute('normal', new T.Float32BufferAttribute(q.pp.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); p.setIndex(q.pi); p.computeBoundingSphere(); m.p = new T.Mesh(p, this.pm); m.p.receiveShadow = true; m.p.matrixAutoUpdate = false; this.G.roads.add(m.p); } return m;
  }
  drop(m) { for (const o of [m.o, m.p]) if (o) { o.geometry.dispose(); o.removeFromParent(); } }
  dispose() { for (const m of this.M.values()) this.drop(m); this.M.clear(); this.sd.dispose(); this.m.dispose(); this.pm.dispose(); }
}
