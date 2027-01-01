// Материалы техники: металл, пластик, краска с рисунком, провода. Один набор на сцену.
import * as T from '../../lib/three.module.min.js';
export const MAT = {
  frame: [0x2b3034, .38, .55], cast: [0x9aa1a5, .42, .75], alu: [0xc3c9cc, .34, .85], steel: [0x858c91, .35, .9], chrome: [0xe4e8ea, .12, 1], dark: [0x23282b, .55, .35], black: [0x15181a, .72, .1], rubber: [0x1b1c1d, .92, 0], rim: [0xb9bfc3, .25, .85], disc: [0x9da3a6, .3, .95], red: [0xb8200f, .4, .1], blue: [0x1f5fbf, .5, .1], orange: [0xf07818, .5, .05], green: [0x1c6b45, .55, .1], rust: [0x8c7a6b, .42, .8], chain: [0x6d6a62, .45, .85], seat: [0x24272a, .8, 0], seat2: [0x9b2f1d, .75, 0], light: [0xffffff, .15, 0], screen: [0x9fe0ff, .3, 0], grille: [0x0e1112, .75, .1], man: [0xd9d3c6, .9, 0],
  caliper: [0xb8200f, .4, .15], spring: [0xd63a16, .4, .2], copper: [0xc77742, .35, .9], copper2: [0x8f7f78, .4, .8], gear: [0xb7a77c, .3, .9], liner: [0xa7b2b8, .3, .8], white: [0xf0eee8, .35, 0], hose: [0x17191a, .8, 0], braid: [0xb9c0c4, .38, .8], clear: [0xe8ddb2, .3, 0], amber: [0xff9a1f, .3, 0], zinc: [0xc9c7b4, .4, .85], ti: [0xa39d97, .36, .8], cfrp: [0x1a1c1e, .25, .25], gold: [0xc9a14a, .28, .9], soft: [0x3a4145, .88, 0], suede: [0x1d2022, .96, 0], wood: [0x7a4526, .38, .05], amb: [0x7fd4ff, .4, 0], ui: [0xf2fbff, .5, 0], deck: [0xeceae2, .42, 0], teak: [0xb78a55, .7, 0], foam: [0x2b3c44, .95, 0]
};
import { FIN, PATS, TINTS } from '../../engine/cars/design.js';
const GL = `
float h1(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1)*.3+vn(p*4.3)*.15;}
float st(float e,float v){float w=fwidth(v)+1e-4;return smoothstep(e-w,e+w,v);}
float pat(vec3 p,vec3 a,vec3 b){vec3 q=(p-a)/(b-a);
#if PT==1
return st(.045,abs(p.x)-.035+.0)*0.+ (1.-st(.05,abs(abs(p.x)-.095)));
#elif PT==2
float x=abs(p.x);return (1.-st(.12,x))+(1.-st(.012,abs(x-.165)));
#elif PT==3
return 1.-st(.46+.12*sin(q.z*3.1),q.y);
#elif PT==4
float d=1.-q.z+.12*(fb(p*7.)-.5);return smoothstep(.45,.95,d);
#elif PT==5
float s=p.z*2.6+abs(p.y-.5)*2.6;return st(.72,fract(s))*st(.25,q.z)*(1.-st(.8,q.z));
#elif PT==6
return st(.5,fb(p*5.)+(.55-q.z)*.45-(q.y-.4)*.25);
#elif PT==7
return st(.52,fb(p*3.4+7.));
#elif PT==8
float v=fb(p*2.6)*13.;return 1.-st(.13,abs(fract(v)-.5));
#elif PT==9
vec2 u=vec2(p.z,p.y+abs(p.x)*.6)*9.;vec2 r=vec2(1.,1.732),h=r*.5,A=mod(u,r)-h,B=mod(u-h,r)-h,g=dot(A,A)<dot(B,B)?A:B;g=abs(g);float e=max(dot(g,vec2(.5,.866)),g.x);return st(.5*(1.-smoothstep(.1,.85,q.z)*.9),.5-e+.02)*0.+(1.-st(.5*(1.-q.z)*.95+.02,e));
#else
return 0.;
#endif
}`;
const PN = Object.keys(PATS);
export class Mats {
  constructor() { this.m = {}; }
  // цвет узла по проекту
  col(k, c) { return { frame: c.fcol, rim: c.rcol, caliper: c.ccol, seat: c.scol, seat2: c.scol2, soft: c.icol, amb: c.amb, spring: c.spcol }[k]; }
  id(k, c, box) { if (k === 'paint') return ['paint', c.paint, c.fin, c.pat, c.pc2, box && c.pat && c.pat !== 'none' ? box.flat().map(v => Math.round(v / 50)).join() : ''].join('|'); if (k === 'trim' || k === 'accent') return k + c.trim + (k === 'accent' ? c.paint : ''); if (k === 'glass') return 'glass' + (c.tint || ''); return k + (this.col(k, c) || ''); }
  get(k, c, box) {
    const id = this.id(k, c, box); if (this.m[id]) return this.m[id]; let m; if (k === 'paint') { const f = FIN[c.fin] || FIN.gloss; m = new T.MeshPhysicalMaterial({ color: c.paint, roughness: f[1], metalness: f[2], clearcoat: f[3], clearcoatRoughness: .05, ...(c.fin === 'pearl' ? { iridescence: .75, iridescenceIOR: 1.6 } : {}) }); const n = PN.indexOf(c.pat); if (n > 0 && box) { const u = { pA: { value: new T.Vector3(...box[0]).multiplyScalar(.001) }, pB: { value: new T.Vector3(...box[1]).multiplyScalar(.001) }, pC: { value: new T.Color(c.pc2 || '#ffffff') } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n#define PT ${n}\nvarying vec3 vOb;uniform vec3 pA,pB,pC;${GL}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,pC,clamp(pat(vOb,pA,pB),0.,1.));'); }; m.customProgramCacheKey = () => 'pt' + n; } }
    else if (k === 'trim') m = new T.MeshStandardMaterial({ color: c.trim, roughness: .5, metalness: .15 }); else if (k === 'accent') m = new T.MeshStandardMaterial({ color: c.trim === '#111517' ? c.paint : c.trim, roughness: .42, metalness: .2 });
    else if (k === 'glass' || k === 'glass2') { const t = (TINTS[c.tint] || TINTS.smoke).slice(1); m = new T.MeshPhysicalMaterial({ color: k === 'glass' ? t[0] : 0x22282c, roughness: .04, metalness: 0, transparent: true, opacity: k === 'glass' ? t[1] : .85, clearcoat: 1, side: T.DoubleSide, depthWrite: false }); }
    else if (k.startsWith('c:')) m = new T.MeshStandardMaterial({ color: k.slice(2), roughness: .55 });
    else { const q = MAT[k] || MAT.dark, cl = this.col(k, c); m = new T.MeshStandardMaterial({ color: cl || q[0], roughness: q[1], metalness: q[2] }); if (k === 'light') { m.emissive.set(0xfff3d6); m.emissiveIntensity = .9; } if (k === 'screen') { m.emissive.set(0x6fc6e8); m.emissiveIntensity = .5; } if (k === 'red') { m.emissive.set(0xa01505); m.emissiveIntensity = .35; } if (k === 'amb' || k === 'ui') { m.emissive.set(cl || q[0]); m.emissiveIntensity = k === 'amb' ? 1.6 : .9; } if (k === 'amber') { m.emissive.set(0xc05a00); m.emissiveIntensity = .3; } if (k === 'clear') { m.transparent = true; m.opacity = .8; } if (k === 'liner') { m.transparent = true; m.opacity = .28; m.depthWrite = false; } }
    return this.m[id] = m;
  }
  one(id, f) { return this.m[id] ||= f(); }
  ghost() { return this.one('ghost', () => new T.MeshPhysicalMaterial({ color: 0xdfe9ee, roughness: .1, transparent: true, opacity: .17, depthWrite: false, clearcoat: 1 })); }
  // Силуэт ещё не поставленной детали: светится только край
  sil(dark) { return this.one('sil' + !!dark, () => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(dark ? 0x9fc4e8 : 0x3d5561) } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c,.035+.3*pow(f,2.4));}' })); }
  sel(k) { return this.one('sel' + k, () => new T.MeshStandardMaterial({ color: 0xff4a1c, roughness: .4, emissive: 0xc72a05, emissiveIntensity: .55, transparent: k.startsWith('glass'), opacity: k.startsWith('glass') ? .6 : 1 })); }
  heat(v) { const q = Math.round(Math.min(1.2, v) * 20); return this.one('heat' + q, () => new T.MeshStandardMaterial({ color: new T.Color().setHSL(Math.max(0, .58 - q / 20 * .58), .85, .48), roughness: .5 })); }
  clear() { for (const k in this.m) if (/^(paint|trim|accent|glass|frame#|rim#|caliper#|seat#|seat2#|soft#|amb#|spring#)/.test(k)) { this.m[k].dispose(); delete this.m[k]; } }
  dispose() { for (const k in this.m) this.m[k].dispose(); this.m = {}; }
}
