// Ткань: один материал на всю одежду всех игроков. Узоры считает видеокарта, картинок нет.
import * as T from '../../lib/three.module.min.js';
const PAT = `
float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
float wf(vec2 p){return wn(p)*.55+wn(p*2.1+7.)*.3+wn(p*4.3+3.)*.15;}
float ws(float d,float w){float a=fwidth(d)+1e-5;return 1.-smoothstep(w-a,w+a,d);}
float wst(vec2 p,float n,float r){float a=atan(p.x,p.y),k=6.2831853/n;a=mod(a+k*.5,k)-k*.5;float q=cos(a)*length(p)+abs(sin(a))*length(p)*.72;return ws(q,r);}
vec2 wc(vec2 p,out vec2 id){id=floor(p);p-=id+.5;if(mod(id.y,2.)>.5){}return p;}
vec3 pat(int k,vec2 p,vec3 a,vec3 b){vec2 i,q;float d;
 if(k==1){d=abs(fract(p.y/.05)-.5);return mix(a,b,ws(d,.25));}
 if(k==2){d=abs(fract(p.x/.034)-.5);return mix(a,b,ws(d,.17));}
 if(k==3){q=p/.05;q=abs(fract(q)-.5)-.25;d=q.x*q.y;return mix(a,b,1.-smoothstep(-fwidth(d),fwidth(d),d));}
 if(k==4){q=abs(fract(p/.075)-.5);float x=ws(q.x,.2),y=ws(q.y,.2);vec2 t=abs(fract(p/.075+.5)-.5);float l=max(ws(t.x,.03),ws(t.y,.03));vec3 c=mix(a,b,(x+y)*.5);return mix(c,mix(b,vec3(1.),.62),l*.75);}
 if(k==5){q=p/.045;q.x+=mod(floor(q.y),2.)*.5;q=fract(q)-.5;return mix(a,b,ws(length(q),.22));}
 if(k==6){float n=wf(p*13.),m=wf(p*13.+31.);vec3 c=mix(a,a*.55,step(.52,n));c=mix(c,mix(a,vec3(.86,.8,.62),.6),step(.56,m));return mix(c,a*.25,step(.6,wf(p*15.+77.)));}
 if(k==7){q=p/.075;i=floor(q);q=fract(q)-.5-(vec2(wh(i),wh(i+9.))-.5)*.45;return mix(a,b,wst(q,5.,.13+.1*wh(i+3.)));}
 if(k==8){d=abs(fract(p.y/.055+abs(fract(p.x/.055)-.5)*.9)-.5);return mix(a,b,ws(d,.2));}
 if(k==9){return mix(b,a,smoothstep(-.12,.5,p.y));}
 if(k==10){float r=length(p-vec2(0.,.25))*22.,t=atan(p.x,p.y-.25);float s=sin(r+t*3.+wf(p*9.)*5.);vec3 c=mix(a,b,smoothstep(-.4,.4,s));return mix(c,vec3(1.,.97,.9),smoothstep(.55,.95,abs(sin(r*.5+t*2.+wf(p*7.)*4.)))*.65);}
 if(k==11){q=p/.04;q.x+=mod(floor(q.y),2.)*.5;i=floor(q);q=fract(q)-.5+(vec2(wh(i),wh(i+5.))-.5)*.35;float r=length(q*vec2(1.,1.25))+wn(q*6.+i)*.12-.06;vec3 c=mix(a,a*.62,ws(r,.2));return mix(c,mix(b,vec3(.08),.75),ws(abs(r-.27),.075)*step(.25,wn(q*4.+i*3.)));}
 if(k==12){float n=sin((p.x+p.y)*2600.)*.5+.5;float f=1.-clamp(fwidth(p.y)*900.,0.,1.);vec3 c=a*(.9+.22*wf(p*vec2(22.,7.)));return c*(1.-.14*n*f);}
 if(k==13){q=p/vec2(.016,.013);q.y+=abs(fract(q.x)-.5)*1.1;float f=1.-clamp(fwidth(q.y)*1.1,0.,1.),s=abs(fract(q.y)-.5)*2.,r=abs(fract(q.x)-.5)*2.;vec3 c=a;float h=mod(floor(p.y/.1),3.);c=mix(c,b,h<.5?0.:0.);return c*(1.-.34*f*(smoothstep(.55,1.,s)+smoothstep(.75,1.,r)*.6));}
 if(k==14){q=p/.06;q.x+=mod(floor(q.y),2.)*.5;q=(fract(q)-.5)*2.6;q.y-=.05;float x=abs(q.x);d=length(vec2(x,q.y-sqrt(x+.001)*.62));return mix(a,b,ws(d,.66));}
 if(k==15){q=p/.085;i=floor(q);q=fract(q)-.5-(vec2(wh(i),wh(i+9.))-.5)*.35;float t=atan(q.x,q.y)+wh(i)*6.,r=length(q);vec3 c=mix(a,mix(a,vec3(.16,.42,.2),.8),ws(abs(r-.33),.05)*step(.3,sin(t*2.)));vec3 f=mix(b,mix(b,vec3(1.,.55,.5),.55),step(.5,wh(i+2.)));c=mix(c,f,ws(r,.2+.07*cos(t*5.)));return mix(c,vec3(.95,.75,.25),ws(r,.07));}
 if(k==16){float n=wf(p*7.),m=wf(p*5.+20.);vec3 c=mix(vec3(.03,.03,.09),a*.75,smoothstep(.35,.75,n));c=mix(c,b,smoothstep(.55,.85,m)*.6);q=p/.022;i=floor(q);float s=wh(i);q=fract(q)-.5-(vec2(wh(i+4.),wh(i+8.))-.5)*.6;return c+ws(length(q),.05+.1*wh(i+1.))*step(.72,s);}
 if(k==17){float y=p.y+.12,n=wf(vec2(p.x*16.,p.y*9.))*.24+abs(fract(p.x/.07)-.5)*.16,t=n+.16-y;vec3 c=mix(a,vec3(.85,.16,.06),smoothstep(-.005,.005,t));c=mix(c,vec3(.97,.5,.08),smoothstep(.055,.065,t));return mix(c,vec3(1.,.86,.3),smoothstep(.12,.13,t));}
 if(k==18){float y=p.y/.13,r=fract(y)*.13,x=abs(fract(p.x/.05)-.5)*.05;vec3 c=a;c=mix(c,b,ws(abs(x+abs(r-.03)-.016),.004));c=mix(c,b,ws(x+abs(r-.03),.006));c=mix(c,b,max(ws(abs(r-.058),.0025),ws(abs(r-.002),.0025)));c=mix(c,mix(b,vec3(1.),.5),ws(abs(r-.09-abs(x-.012)*.8),.004));return mix(c,b,max(ws(abs(r-.115),.002),0.));}
 if(k==19){q=p/.07;q.x+=mod(floor(q.y),2.)*.5;q=fract(q)-.5;float t=atan(q.x,q.y),z=6.2831853/6.;t=mod(t+z*.5,z)-z*.5;vec2 u=length(q)*vec2(abs(sin(t)),cos(t));d=min(max(u.x,u.y-.3),max(abs(u.x-abs(u.y-.2)*.9+.03)+0.,abs(u.y-.235)-.05));return mix(a,b,ws(d,.03));}
 if(k==20){q=p/.03;q.x+=mod(floor(q.y),2.)*.5;q=fract(q);float r=length(q-vec2(.5,1.));return mix(a*.5,mix(a,b,.25*q.y),ws(r,.62))*(.8+.35*q.y);}
 if(k==21){float h=fract(p.y/.3);vec3 c=clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);return mix(vec3(1.),c,.78)*.92;}
 if(k==22){float n=sin((p.y+wf(p*vec2(7.,11.))*.1)*150.);return mix(a,b,smoothstep(.1,.25,n));}
 return a;}`;
let M = null;
export function cloth() {
  if (M) return M; M = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0, side: T.DoubleSide, vertexColors: true });
  M.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cB;attribute vec4 wA;varying vec3 vB;varying vec4 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=cB;vW=wA;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;varying vec4 vW;' + PAT).replace('#include <color_fragment>', `vec3 wcol=pat(int(vW.x+.5),vW.zw,vColor.rgb,vB);int wfin=int(vW.y+.5);if(wfin==5)wcol*=.72+.5*wf(vW.zw*vec2(95.,40.));else if(wfin==0)wcol*=.96+.08*wn(vW.zw*190.);else if(wfin==1)wcol*=.93+.13*wn(vW.zw*70.);diffuseColor.rgb*=wcol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wfin==1?.42:wfin==2?.34:wfin==4?.36:wfin==6?.22:wfin==7?.62:.88;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=wfin==2?.55:0.;').replace('#include <emissivemap_fragment>', 'if(wfin==3)totalEmissiveRadiance+=wcol*.95;else if(int(vW.x+.5)==16)totalEmissiveRadiance+=wcol*.25;');
  }; M.customProgramCacheKey = () => 'dk-cloth-1'; return M;
}
// Рисунки и надписи: одна картинка на рисунок и цвет
const C = new Map(), P2 = Math.PI * 2;
const D = {
  star: (x, s) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? s * .42 : s; x.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } x.fill(); },
  heart: (x, s) => { x.beginPath(); x.moveTo(0, s * .9); x.bezierCurveTo(-s * 1.5, -s * .1, -s * .7, -s * 1.1, 0, -s * .4); x.bezierCurveTo(s * .7, -s * 1.1, s * 1.5, -s * .1, 0, s * .9); x.fill(); },
  bolt: (x, s) => poly(x, s, [.25, -1, -.6, .15, -.05, .15, -.3, 1, .62, -.2, .08, -.2, .45, -1]),
  skull: (x, s) => { dot(x, 0, -s * .15, s * .75); x.fillRect(-s * .4, s * .3, s * .8, s * .55); hole(x, () => { dot(x, -s * .3, -s * .1, s * .2); dot(x, s * .3, -s * .1, s * .2); poly(x, s, [0, .15, -.1, .35, .1, .35]); for (const a of [-.18, .02, .2]) x.fillRect(a * s, s * .58, s * .06, s * .3); }); },
  cat: (x, s) => { dot(x, 0, s * .1, s * .72); poly(x, s, [-.7, -.05, -.66, -.9, -.1, -.5]); poly(x, s, [.7, -.05, .66, -.9, .1, -.5]); hole(x, () => { dot(x, -s * .28, 0, s * .1); dot(x, s * .28, 0, s * .1); poly(x, s, [-.09, .22, .09, .22, 0, .34]); for (const a of [-1, 1]) for (const b of [.2, .36]) x.fillRect(a > 0 ? s * .3 : -s * .68, s * b, s * .38, s * .04); }); },
  bear: (x, s) => { dot(x, 0, s * .1, s * .75); dot(x, -s * .58, -s * .55, s * .28); dot(x, s * .58, -s * .55, s * .28); hole(x, () => { dot(x, -s * .28, 0, s * .1); dot(x, s * .28, 0, s * .1); x.beginPath(); x.ellipse(0, s * .36, s * .32, s * .24, 0, 0, P2); x.fill(); }); dot(x, 0, s * .28, s * .11); },
  sun: (x, s) => { dot(x, 0, 0, s * .5); for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * P2 / 12); poly(x, s, [-.11, -.6, .11, -.6, 0, -1]); x.restore(); } },
  moon: (x, s) => { dot(x, 0, 0, s * .9); hole(x, () => dot(x, s * .42, -s * .2, s * .75)); },
  mount: (x, s) => { poly(x, s, [-1, .75, -.25, -.75, .15, 0, .4, -.35, 1, .75]); hole(x, () => poly(x, s, [-.25, -.75, -.47, -.3, -.3, -.4, -.2, -.25, -.05, -.38])); },
  wave: (x, s) => { x.lineWidth = s * .2; x.lineCap = 'round'; for (const y of [-.45, 0, .45]) { x.beginPath(); for (let i = -20; i <= 20; i++) x.lineTo(i / 20 * s * .95, y * s + Math.sin(i / 20 * 9) * s * .15); x.stroke(); } },
  flower: (x, s) => { for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * P2 / 8); x.beginPath(); x.ellipse(0, -s * .6, s * .2, s * .38, 0, 0, P2); x.fill(); x.restore(); } hole(x, () => dot(x, 0, 0, s * .3)); dot(x, 0, 0, s * .2); },
  flame: (x, s) => { x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * .2, -s * .4, s * .8, -s * .1, s * .62, s * .5); x.bezierCurveTo(s * .5, s, -s * .5, s, -s * .62, s * .5); x.bezierCurveTo(-s * .75, 0, -s * .3, -s * .1, -s * .3, -s * .5); x.bezierCurveTo(-s * .1, -s * .4, 0, -s * .6, 0, -s); x.fill(); hole(x, () => { x.beginPath(); x.ellipse(0, s * .52, s * .22, s * .33, 0, 0, P2); x.fill(); }); },
  crown: (x, s) => { poly(x, s, [-.85, .6, -1, -.45, -.45, .05, 0, -.75, .45, .05, 1, -.45, .85, .6]); for (const [a, b] of [[-1, -.5], [0, -.82], [1, -.5]]) dot(x, a * s * .97, b * s, s * .13); },
  anchor: (x, s) => { x.lineWidth = s * .2; x.lineCap = 'round'; x.beginPath(); x.arc(0, -s * .7, s * .2, 0, P2); x.stroke(); x.beginPath(); x.moveTo(0, -s * .45); x.lineTo(0, s * .85); x.moveTo(-s * .4, -s * .2); x.lineTo(s * .4, -s * .2); x.stroke(); x.beginPath(); x.arc(0, s * .1, s * .76, .25, Math.PI - .25); x.stroke(); },
  note: (x, s) => { dot(x, -s * .45, s * .6, s * .28); dot(x, s * .5, s * .4, s * .28); x.fillRect(-s * .3, -s * .7, s * .13, s * 1.3); x.fillRect(s * .65, -s * .9, s * .13, s * 1.3); poly(x, s, [-.3, -.75, .78, -.98, .78, -.6, -.3, -.37]); },
  paw: (x, s) => { x.beginPath(); x.ellipse(0, s * .4, s * .5, s * .42, 0, 0, P2); x.fill(); for (const [a, b] of [[-.68, -.05], [-.26, -.5], [.26, -.5], [.68, -.05]]) { x.beginPath(); x.ellipse(a * s, b * s, s * .19, s * .27, a * .4, 0, P2); x.fill(); } },
  leaf: (x, s) => { x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * 1.1, -s * .3, s * .7, s * .6, 0, s * .7); x.bezierCurveTo(-s * .7, s * .6, -s * 1.1, -s * .3, 0, -s); x.fill(); x.fillRect(-s * .05, s * .5, s * .1, s * .5); hole(x, () => x.fillRect(-s * .035, -s * .6, s * .07, s * 1.2)); },
  rocket: (x, s) => { x.save(); x.rotate(.6); x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * .5, -s * .5, s * .4, s * .2, s * .3, s * .5); x.lineTo(-s * .3, s * .5); x.bezierCurveTo(-s * .4, s * .2, -s * .5, -s * .5, 0, -s); x.fill(); poly(x, s, [.3, .05, .7, .6, .28, .5]); poly(x, s, [-.3, .05, -.7, .6, -.28, .5]); poly(x, s, [-.18, .58, .18, .58, 0, 1]); hole(x, () => dot(x, 0, -s * .25, s * .17)); x.restore(); },
  smile: (x, s) => { dot(x, 0, 0, s * .9); hole(x, () => { dot(x, -s * .32, -s * .2, s * .13); dot(x, s * .32, -s * .2, s * .13); x.lineWidth = s * .13; x.lineCap = 'round'; x.beginPath(); x.arc(0, s * .05, s * .52, .35, Math.PI - .35); x.stroke(); }); },
  house: (x, s) => { poly(x, s, [-1, -.05, 0, -.9, 1, -.05]); x.fillRect(-s * .7, -s * .05, s * 1.4, s * .9); hole(x, () => { x.fillRect(-s * .17, s * .25, s * .34, s * .6); }); },
  grape: (x, s) => { for (const [a, b] of [[-.5, -.1], [0, -.1], [.5, -.1], [-.25, .28], [.25, .28], [0, .66]]) dot(x, a * s, b * s, s * .25); x.fillRect(-s * .05, -s * .75, s * .1, s * .5); poly(x, s, [0, -.55, .6, -.95, .5, -.45]); },
  gem: (x, s) => { poly(x, s, [-.55, -.7, .55, -.7, 1, -.2, 0, .9, -1, -.2]); hole(x, () => { x.lineWidth = s * .06; x.beginPath(); x.moveTo(-s, -s * .2); x.lineTo(s, -s * .2); x.moveTo(-s * .4, -s * .2); x.lineTo(0, s * .9); x.lineTo(s * .4, -s * .2); x.lineTo(0, -s * .7); x.lineTo(-s * .4, -s * .2); x.stroke(); }); },
  dino: (x, s) => { poly(x, s, [-1, .25, -.55, .1, -.3, -.2, .1, -.3, .2, -.9, .95, -.85, 1, -.5, .6, -.42, .5, .1, .3, .35, .32, .85, .08, .85, 0, .5, -.25, .5, -.3, .85, -.54, .85, -.5, .35]); for (let i = 0; i < 4; i++) poly(x, s, [-.55 + i * .2, .08 - i * .12, -.42 + i * .2, -.3 - i * .12, -.33 + i * .2, -.05 - i * .12]); hole(x, () => dot(x, s * .55, -s * .68, s * .07)); },
  eye: (x, s) => { x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * 1.05, s, 0); x.quadraticCurveTo(0, s * 1.05, -s, 0); x.fill(); hole(x, () => dot(x, 0, 0, s * .36)); dot(x, 0, 0, s * .2); },
};
const dot = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, P2); x.fill(); }, poly = (x, s, L) => { x.beginPath(); for (let i = 0; i < L.length; i += 2) x.lineTo(L[i] * s, L[i + 1] * s); x.closePath(); x.fill(); }, hole = (x, f) => { x.save(); x.globalCompositeOperation = 'destination-out'; f(); x.restore(); };
export function drawMark(x, e, col, W, H) { x.fillStyle = x.strokeStyle = col; x.save(); x.translate(W / 2, H / 2); if (e[0] === 'm') D[e.slice(1)]?.(x, Math.min(W, H) * .44); else { let t = e.slice(1), L = [t]; if (t.length > 8 && t.includes(' ')) { const m = t.length / 2, i = [...t].map((c, i) => c === ' ' ? i : -1).filter(i => i > 0).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]; L = [t.slice(0, i), t.slice(i + 1)]; } let s = H / L.length * .82; x.textAlign = 'center'; x.textBaseline = 'middle'; const F = () => x.font = `800 ${s}px Onest,system-ui,-apple-system,sans-serif`; F(); const w = Math.max(...L.map(q => x.measureText(q).width)); if (w > W * .96) { s *= W * .96 / w; F(); } L.forEach((q, i) => x.fillText(q, 0, (i - (L.length - 1) / 2) * s * 1.05)); } x.restore(); }
export function markMat(e, col) { const k = e + '|' + col; let m = C.get(k); if (m) return m; const t = e[0] === 't', c = document.createElement('canvas'); c.width = t ? 512 : 256; c.height = 256; drawMark(c.getContext('2d'), e, '#' + col, c.width, 256); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; m = new T.MeshStandardMaterial({ map: x, transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); C.set(k, m); if (C.size > 60) { const [a, b] = C.entries().next().value; C.delete(a); b.map.dispose(); b.dispose(); } return m; }
