// Дороги на экране: одно полотно на участок 64×64 м. Края, разметка, бордюры и стыки покрытий рисует шейдер по расстоянию до края.
import * as T from '../../lib/three.module.min.js';
import { USE, grain } from '../world/ground.js';
import { tileMesh, TL } from '../../engine/roads/mesh.js';
import { attach } from '../../engine/roads/index.js';
const HOLE = `{vec2 hq=(vP-uHc.xy)*uHc.z;if(hq.x>0.&&hq.y>0.&&hq.x<1.&&hq.y<1.&&texture2D(uH,hq).r>.5)discard;}if(uCut>.5&&mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.)>.5)discard;`;
function mat(p) {
  const C = h => new T.Color(h), m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), u = { dt: { value: grain() }, uDirt: { value: C(p.col.rock).lerp(C(0x94704a), .62) }, uGrass: { value: C(p.col.off) }, uSandC: { value: C(p.col.sand ?? 0xd8bd8c) }, uH: USE.uH, uHc: USE.uHc, uCut: USE.uCut, uSnow: USE.uSnow, uWet: USE.uWet };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a0,a1,a2,a3;attribute float up;varying vec4 v0,v1,v2,v3;varying float vU;varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nv0=a0;v1=a1;v2=a2;v3=a3;vU=up;vP=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 v0,v1,v2,v3;varying float vU;varying vec2 vP;uniform sampler2D dt,uH;uniform vec4 uHc;uniform float uCut,uSnow,uWet;uniform vec3 uDirt,uGrass,uSandC;float rgh;
float ln(float d,float w){float a=fwidth(d)+.004;return smoothstep(w+a,w-a*.3,abs(d));}
vec3 slab(vec2 p,vec2 s,float g,float sh){vec2 q=p/s;q.x+=sh*.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5)*s,a=fwidth(p)+.002;vec2 e=smoothstep(s*.5-g-a,s*.5-g+a,f);float h=fract(sin(dot(floor(q),vec2(12.99,78.23)))*437.5);return vec3(max(e.x,e.y)*clamp(1.-max(a.x,a.y)*6.,.15,1.),h,0.);}`).replace('#include <color_fragment>', `#include <color_fragment>
${HOLE}
float fd=length(vViewPosition),nr=smoothstep(60.,5.,fd);vec3 n1=texture2D(dt,vP*.027).rgb,n2=texture2D(dt,vP*.19).rgb,n3=texture2D(dt,vP*.93).rgb;
float De=v0.x,Dh=v0.y,Da=v0.z,W=v0.w,u=v1.x,au=abs(v1.x),S=v1.y,J=v1.z,Ds=v1.w,hw=v2.x,st=v2.y,ed=v2.z,zb=v2.w;vec3 c;rgh=.92;
if(vU>.5){ // тротуар и бордюрный камень
 vec3 t=slab(vP,vec2(.6,.3),.006,1.);c=vec3(.3,.29,.268)*(.86+.2*t.y)*(1.-.45*t.x);c*=.9+.2*n2.r;float k=vU>1.5?1.:smoothstep(.17,.15,Da);vec3 q=slab(vec2(S,0.),vec2(1.,9.),.008,0.);c=mix(c,vec3(.37,.362,.345)*(.9+.2*n3.g),k);}
else{
 float ns=(n2.r*.6+n3.r*.4),rag=(ns-.5);
 if(Da>0.&&Da+(ns-.5)*1.1>.34)discard;if(Da>${(.75).toFixed(2)})discard;
 // рыхлое: грунт, гравий, песок
 vec3 dr=uDirt*(.72+.5*n1.r)*(.85+.3*n2.g),gv=vec3(.23,.215,.19)*(.45+1.1*n3.b*nr+.55*(1.-nr)+.2*n2.r),sd=uSandC*(.82+.3*n2.r);float sv=v3.w;
 vec3 so=sv<.5?mix(dr,gv,smoothstep(.15,.35,sv+(ns-.5)*.2)):mix(gv,sd,smoothstep(.65,.85,sv+(ns-.5)*.2));
 float free=smoothstep(.5,3.,J)*step(.2,Dh)*step(au,8.5),rut=exp(-pow((au-hw*.42)/.28,2.));so*=1.-.24*rut*free*(.7+.6*n2.b);
 so=mix(so,uGrass*(.75+.5*n3.g),free*smoothstep(.42,.1,au/hw+(ns-.5)*.5)*.5*step(sv,.3));
 // твёрдое
 vec3 as=vec3(.082,.085,.09)*(.8+.35*n1.r)*(.9+.25*n2.r)+nr*.06*(n3.b-.45);as*=1.+.16*exp(-pow((au-hw*.5)/.55,2.))*step(.5,st)*smoothstep(-.3,1.5,J);as*=1.-.25*smoothstep(-.5,0.,Dh);
 if(v3.x>.02){vec3 k1=slab(vP,vec2(3.),.012,0.),k2=slab(vP,vec2(.4,.2),.005,1.),k3=slab(vP+(n3.rg-.5)*.03,vec2(.19,.13),.014,1.);vec3 cn=vec3(.29,.28,.262)*(.85+.25*n2.r)*(1.-.5*k1.x)*(.95+.1*k1.y),pv=mix(vec3(.27,.225,.19),vec3(.34,.31,.275),k2.y)*(1.-.5*k2.x),cb=mix(vec3(.17,.165,.16),vec3(.31,.295,.275),k3.y)*(1.-.65*k3.x);vec3 o=v3.y>.5?cb:v3.z>.5?pv:cn;as=mix(as,o,smoothstep(.49,.51,v3.x));}
 float hard=smoothstep(.03,-.03,Dh+rag*.09*step(Ds,2.)+rag*.05);
 // грязь, которую вынесли колёса
 as=mix(as,dr,smoothstep(1.6,-1.2,Ds+(ns-.5)*2.6)*.42*smoothstep(-5.,0.,Dh)*step(v3.w,.9));
 c=mix(Da>-.02&&Dh<.9?mix(so,gv*.8,.5*step(Dh,Da+.02)):so,as,hard);rgh=mix(.97,.86,hard);
 // разметка
 float mk=0.,in1=step(Dh,-hw*.45),op=smoothstep(.55,.75,J),z=abs(zb),hz=step(.5,mod(floor(z+.5),2.))*step(.5,z);
 if(st>.5&&st<2.6){float gap=hz>.5?step(4.3,J):1.;
  if(st<1.5)mk=ln(u,.06)*step(fract(S/7.),.45)*op*in1*gap;
  else mk=max(max(ln(au-.14,.055),ln(au-hw*.5,.055)*step(fract(S/7.),.45)*step(Dh,-1.5))*op*gap*step(Dh,-1.5),mk);
  if(z>.5){float J2=hz>.5?4.6:.9;if(hz>.5)mk=max(mk,step(fract(au/1.+.25),.5)*smoothstep(.85,.9,J)*smoothstep(3.75,3.7,J)*step(au,hw-.45));if(z>1.5)mk=max(mk,step(J2,J)*step(J,J2+.38)*step(.15,-u*sign(zb))*step(au,hw-.4));}}
 if(ed>.5)mk=max(mk,ln(De+.26,.05)*step(Dh,.02));
 mk*=hard*(.72+.28*smoothstep(.25,.5,n2.r+.3*n3.r));c=mix(c,vec3(.72,.72,.69),mk*.9);
 if(st>2.5&&De>-.6&&Dh<0.)c=mix(vec3(.75),vec3(.55,.035,.025),step(.5,fract(S/3.)))*(.85+.25*n2.r);
}
c=mix(c,vec3(.82,.86,.9),uSnow*.6*smoothstep(.3,.7,n1.r+.15*n2.r));c*=1.-.35*uWet;diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(rgh,.2,uWet*smoothstep(.35,.62,texture2D(dt,vP*.027).r));'); };
  m.customProgramCacheKey = () => 'roads1'; return m;
}
const paint = () => { const m = new T.MeshStandardMaterial({ color: 0xd9d9d4, roughness: .8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uH: USE.uH, uHc: USE.uHc, uCut: USE.uCut }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;uniform sampler2D uH;uniform vec4 uHc;uniform float uCut;').replace('#include <color_fragment>', '#include <color_fragment>\n' + HOLE); }; m.customProgramCacheKey = () => 'roads-paint'; return m; };
export class View {
  constructor(ground) { // земля с дорогами всегда подробная, иначе вдали полотно уходит под траву
    this.G = ground; this.L = ground.land; this.m = mat(this.L.p); this.pm = paint(); this.M = new Map(); attach(this.L);
    const pc = ground.piece.bind(ground), dr = ground.dirty.bind(ground), up = ground.update.bind(ground), ds = ground.dispose.bind(ground);
    ground.piece = (i, j, n) => { if (n >= 32 || !this.L.net.tiles.has(i + ',' + j)) return pc(i, j, n); const o = pc(i, j, 32); o.userData.n = n; return o; };
    ground.dirty = D => { for (const [k, t] of this.M) { const [i, j] = k.split(',').map(Number); if (D.some(b => b.f && b[2] > i * TL - 3 && b[0] < (i + 1) * TL + 3 && b[3] > j * TL - 3 && b[1] < (j + 1) * TL + 3)) t.h = -1; } dr(D); this.full = 0; };
    ground.update = (x, z, all) => { up(x, z, all); this.update(x, z, all); }; ground.dispose = () => { this.dispose(); ds(); };
  }
  sync() { this.full = 0; }
  update(x, z, all) {
    const N = this.L.net, a = Math.floor(x / 16), b = Math.floor(z / 16); if (a !== this.a || b !== this.b) { this.a = a; this.b = b; this.full = 0; } if (this.full) return; const R = this.G.R * TL, Q = []; for (const t of N.tiles.values()) { const d = Math.hypot((t.i + .5) * TL - x, (t.j + .5) * TL - z); if (d > R + 20) continue; const m = this.M.get(t.k); if (!m || m.h !== t.h) Q.push([d, t]); }
    for (const [k, m] of this.M) { const t = N.tiles.get(k); if (!t || Math.hypot((t.i + .5) * TL - x, (t.j + .5) * TL - z) > R + 90) { this.drop(m); this.M.delete(k); } } Q.sort((p, q) => p[0] - q[0]); const t0 = performance.now(); let n = 0; for (const [, t] of Q) { if (!all && n && performance.now() - t0 > 7) return; n++; const o = this.M.get(t.k); if (o) this.drop(o); this.M.set(t.k, this.make(t)); } this.full = 1;
  }
  make(t) {
    const q = tileMesh(this.L.net, this.L.h0, t.i, t.j), m = { h: t.h }; if (!q) return m; const g = new T.BufferGeometry(), n = q.pos.length / 3, ib = new T.InterleavedBuffer(new Float32Array(q.at), q.n), x0 = t.i * TL, z0 = t.j * TL; void [x0, z0]; g.setAttribute('position', new T.Float32BufferAttribute(q.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.nor, 3)); for (let i = 0; i < 4; i++) g.setAttribute('a' + i, new T.InterleavedBufferAttribute(ib, 4, i * 4)); g.setAttribute('up', new T.InterleavedBufferAttribute(ib, 1, 16)); g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(q.idx, 1) : new T.Uint16BufferAttribute(q.idx, 1)); g.computeBoundingSphere(); const o = m.o = new T.Mesh(g, this.m); o.receiveShadow = true; o.matrixAutoUpdate = false; this.G.roads.add(o);
    if (q.pi.length) { const p = new T.BufferGeometry(); p.setAttribute('position', new T.Float32BufferAttribute(q.pp, 3)); p.setAttribute('normal', new T.Float32BufferAttribute(q.pp.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); p.setIndex(q.pi); p.computeBoundingSphere(); m.p = new T.Mesh(p, this.pm); m.p.receiveShadow = true; m.p.matrixAutoUpdate = false; this.G.roads.add(m.p); } return m;
  }
  drop(m) { for (const o of [m.o, m.p]) if (o) { o.geometry.dispose(); o.removeFromParent(); } }
  dispose() { for (const m of this.M.values()) this.drop(m); this.M.clear(); this.m.dispose(); this.pm.dispose(); }
}
