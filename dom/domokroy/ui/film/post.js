// Обработка кадра: глубина резкости, свечение, смаз движения, тон, цвет, плёнка, режим чертежа. Сцена рисуется в линейном свете, здесь становится картинкой.
import * as T from '../../lib/three.module.min.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const GR = { clean: [0, 1.04, 1.04], warm: [.16, 1.05, 1.08], cold: [-.16, 1.06, .96], film: [.07, .95, .88], drama: [.04, 1.2, .9], pastel: [.05, .86, .9], mono: [0, 1.14, 0], night: [-.1, 1.14, 1.25] };
const LIFT = { film: .035, pastel: .05 };
export class Post {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new T.Scene(); this.s.add(this.q); const U = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), M = (u, f) => new T.ShaderMaterial({ uniforms: U(u), vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    this.add = M({ a: null, k: 1 }, 'uniform sampler2D a;uniform float k;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(40.))*k,1.);}'); this.add.blending = T.CustomBlending; this.add.blendSrc = this.add.blendDst = T.OneFactor; this.add.transparent = true;
    this.hi = M({ a: null, ex: 1 }, 'uniform sampler2D a;uniform float ex;varying vec2 v;void main(){vec3 c=min(texture2D(a,v).rgb*ex,vec3(12.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.9,l),1.);}');
    this.bl = M({ a: null, d: new T.Vector2() }, 'uniform sampler2D a;uniform vec2 d;varying vec2 v;void main(){vec3 c=texture2D(a,v).rgb*.196;c+=(texture2D(a,v+d*1.41).rgb+texture2D(a,v-d*1.41).rgb)*.297;c+=(texture2D(a,v+d*3.29).rgb+texture2D(a,v-d*3.29).rgb)*.0945;c+=(texture2D(a,v+d*5.2).rgb+texture2D(a,v-d*5.2).rgb)*.0104;gl_FragColor=vec4(c,1.);}');
    this.fin = M({ a: null, z: null, b1: null, b2: null, px: new T.Vector2(), nf: new T.Vector2(), foc: 5, dof: 0, blo: .3, tm: 0, g: new T.Vector3(), lift: 0, vig: .2, grain: .1, sd: 0, dr: 0, asp: 1, dk: new T.Color(.085,.27,.45), fd: 1, mblur: new T.Vector2() }, `uniform sampler2D a,z,b1,b2;uniform vec2 px,nf,mblur;uniform float foc,dof,blo,lift,vig,grain,sd,dr,asp,fd;uniform int tm;uniform vec3 g,dk;varying vec2 v;
#include <common>
#include <tonemapping_pars_fragment>
float dz(vec2 u){float d=texture2D(z,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
float coc(float d){return clamp(dof*.022*abs(1.-foc/d)*(d<foc?1.5:1.),0.,.02);}
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}
void main(){
 vec3 c=texture2D(a,v).rgb;
 if(dof>.01){float d0=dz(v),c0=coc(d0);vec3 s=c;float w=1.,an=hs(v*971.)*6.28;for(int i=1;i<34;i++){float r=sqrt(float(i)/34.),t=float(i)*2.39996+an;vec2 o=vec2(cos(t),sin(t)*asp)*r*.02;float di=dz(v+o),ci=coc(di);ci=di>d0?min(ci,c0*1.6):ci;float m=smoothstep(r*.02-.0012,r*.02+.0012,ci);s+=min(texture2D(a,v+o).rgb,vec3(9.))*m;w+=m;}c=s/w;}
 c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.45)*blo;
 c=tm==1?NeutralToneMapping(c):ACESFilmicToneMapping(c);
 c=mix(pow(max(c,vec3(0.)),vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));
 if(dr>.001){float d=dz(v),e=0.,t=0.;for(int k=0;k<2;k++){vec2 q=k==0?vec2(px.x,0.):vec2(0.,px.y);q*=1.3;float l=dz(v-q),r=dz(v+q);e+=abs(1./l+1./r-2./d)*d;t+=abs(l-r)/d;}float ln=smoothstep(.0009,.006,e)*smoothstep(900.,200.,d);vec2 gp=v/px/(1./px.y/36.);vec2 gl=abs(fract(gp)-.5);float gd=smoothstep(.47,.5,max(gl.x,gl.y))*.09;vec3 bp=dk*(1.05-.35*length(v-.5))+gd+vec3(.9,.96,1.)*ln*.95;float wp=smoothstep(0.,.18,dr*1.18-(1.-v.y)*.0-(1.-v.x)*.0);c=mix(c,bp,clamp(dr,0.,1.)*wp);}
 float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,g.z);c=(c-.5)*g.y+.5;c.r+=g.x*.11*(.4+l);c.b-=g.x*.13*(.4+l);c=max(c,vec3(0.))*(1.-lift)+lift*vec3(1.,.97,.92);
 vec2 q=(v-.5)*vec2(min(1.,asp),min(1.,1./asp))*1.25;c*=1.-vig*smoothstep(.25,1.05,length(q)*1.25);
 c+=(hs(v*vec2(913.,1271.)+sd)-.5)*grain*.13*(1.-.5*l);gl_FragColor=vec4(c*fd,1.);}`);
  }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.free(); const R = (a, b, o = {}) => new T.WebGLRenderTarget(a, b, { type: T.HalfFloatType, ...o }); const d = new T.DepthTexture(w, h, T.UnsignedIntType);
    this.a = R(w, h, { samples: this.ms ?? 4, depthTexture: d }); this.b = R(w, h, { depthBuffer: false }); const q = Math.max(1, w >> 2), e = Math.max(1, h >> 2); this.h1 = R(q, e, { depthBuffer: false }); this.h2 = R(q, e, { depthBuffer: false }); this.l1 = R(Math.max(1, q >> 2), Math.max(1, e >> 2), { depthBuffer: false }); this.l2 = R(Math.max(1, q >> 2), Math.max(1, e >> 2), { depthBuffer: false });
  }
  free() { for (const k of ['a', 'b', 'h1', 'h2', 'l1', 'l2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.s, this.cam); }
  // draw(k): рисует сцену для доли выдержки k, n: сколько раз за кадр (смаз движения)
  render(scene, cam, o, n = 1, draw) {
    const { r } = this, ac = r.autoClear, tm = r.toneMapping; r.toneMapping = T.NoToneMapping; r.autoClear = true; let src = this.a; if (n > 1) { r.setRenderTarget(this.b); r.setClearColor(0, 1); r.clear(); }
    for (let i = 0; i < n; i++) { draw?.(i / n); r.setRenderTarget(this.a); r.render(scene, cam); if (n > 1) { r.autoClear = false; this.add.uniforms.a.value = this.a.texture; this.add.uniforms.k.value = 1 / n; this.pass(this.add, this.b); r.autoClear = true; src = this.b; } }
    const U = this.fin.uniforms, blo = o.bloom ?? .3; if (blo > .01) { this.hi.uniforms.a.value = src.texture; this.hi.uniforms.ex.value = r.toneMappingExposure; this.pass(this.hi, this.h1); const B = (x, y, t) => { const u = this.bl.uniforms; u.a.value = x.texture; u.d.value.set(1 / x.width, 0); this.pass(this.bl, y); u.a.value = y.texture; u.d.value.set(0, 1 / x.height); this.pass(this.bl, t || x); }; B(this.h1, this.h2); this.bl.uniforms.a.value = this.h1.texture; this.bl.uniforms.d.value.set(0, 0); this.pass(this.bl, this.l1); B(this.l1, this.l2); }
    const G = GR[o.grade] || GR.clean; U.a.value = src.texture; U.z.value = this.a.depthTexture; U.b1.value = this.h1.texture; U.b2.value = this.l1.texture; U.px.value.set(1 / this.w, 1 / this.h); U.nf.value.set(cam.near, cam.far); U.foc.value = o.focus || 5; U.dof.value = o.dof || 0; U.blo.value = blo > .01 ? blo : 0; U.tm.value = o.neutral ? 1 : 0; U.g.value.set(...G); U.lift.value = LIFT[o.grade] || 0; U.vig.value = o.vig ?? .2; U.grain.value = o.grain ?? .1; U.sd.value = (o.seed || 0) % 97; U.dr.value = o.draft || 0; U.asp.value = this.w / this.h;
    this.pass(this.fin, null); r.autoClear = ac; r.toneMapping = tm;
  }
  dispose() { this.free(); this.q.geometry.dispose(); for (const k of ['add', 'hi', 'bl', 'fin']) this[k].dispose(); }
}
