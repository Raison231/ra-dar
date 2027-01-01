// Материалы сцены обустройства. Все рисунки считаются прямо на видеокарте: картинок нет, поэтому резко вблизи и ничего не грузится.
import * as T from '../../lib/three.module.min.js';
import { MATS } from '../../engine/interior/mats.js';

const KN = ['plain', 'wood', 'fabric', 'boucle', 'velvet', 'leather', 'sheer', 'rattan', 'metal', 'marble', 'stone', 'terraz', 'glass', 'mirror', 'screen', 'glow', 'water', 'leaf', 'rugber', 'rugkil', 'jute', 'pile', 'stripe', 'rugabs', 'cow'];
export const kindNo = k => Math.max(0, KN.indexOf(k));

const LIB = `
float ha(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 ha2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}
float li(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
vec3 woodC(vec3 c,vec2 q,float s,float a){q+=vec2(s*1.37,s*3.71);float n=fbm(vec2(q.x*.8,q.y*7.)+s),r=.5+.5*sin(n*16.+q.y*46.),g=vn(vec2(q.x*5.,q.y*90.)),f=vn(vec2(q.x*16.,q.y*520.)),k=clamp(1.-a*160.,0.,1.);return c*(.83+.17*r*r+mix(.07,.13*g+.11*f*k,clamp(1.-a*50.,0.,1.)))*(.95+.1*ha(vec2(s,3.)));}
vec3 voro(vec2 p){vec2 n=floor(p),f=fract(p),id=n;float a=9.,b=9.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(i,j),o=ha2(n+g);float d=length(g+o*.8+.1-f);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return vec3(b-a,a,ha(id+3.));}
float veins(vec2 p){vec2 w=vec2(fbm(p*1.3),fbm(p*1.3+7.7))*1.9;float a=abs(fbm(p*.9+w)*2.-.96),b=abs(fbm(p*2.3+w*1.6+4.)*2.-.95);return max(1.-smoothstep(0.,.13,a),.55*(1.-smoothstep(0.,.06,b)));}
float chips(vec2 p,out float id){vec3 v=voro(p);id=v.z;return smoothstep(.10,.18,v.x)*step(.28,v.z);}
`;

// Рисунки отделки: p в метрах вдоль поверхности, A и B два цвета; out: цвет, высота для рельефа
const FIN = `
vec3 finish(int k,vec2 p,vec3 A,vec3 B,float a,inout float h,inout float ro){
 if(k==1){vec2 q=vec2(p.x,p.y/.145);float row=floor(q.y),x=(q.x+ha(vec2(row,2.))*1.9)/1.9,s=floor(x)*7.+row*1.7,fy=fract(q.y)*.145,fx=fract(x)*1.9;float g=max(li(min(fy,.145-fy),.0011,a),li(min(fx,1.9-fx),.0011,a));vec3 c=woodC(mix(A,B,ha(vec2(s,1.))*.55),p,s,a);h=-g*.0016;return mix(c,c*.42,g*.8);}
 if(k==2){vec2 q=mat2(.7071,.7071,-.7071,.7071)*p/.09;vec2 i=floor(q),f=q-i;float m=mod(i.x-i.y,10.);vec2 l;float s;if(m<5.){l=vec2(m+f.x,f.y);s=i.y*3.1+floor((i.x-i.y)/10.)*17.;}else{float u=mod(i.y-i.x-1.,10.);l=vec2(u+f.y,f.x);s=i.x*5.3+floor((i.y-i.x-1.)/10.)*23.+.5;}vec2 e=min(l,vec2(5.,1.)-l)*.09;float g=max(li(e.x,.0009,a),li(e.y,.0009,a));vec3 c=woodC(mix(A,B,ha(vec2(s,4.))*.6),l*.09,s,a)*(m<5.?1.05:.95);h=-g*.0012;return mix(c,c*.45,g*.75);}
 if(k==3){float n=fbm(p*3.1);h=0.;return mix(A,B,smoothstep(.25,.75,n))*(.985+.03*vn(p*70.)*clamp(1.-a*40.,0.,1.));}
 if(k==4){vec2 q=p/.6,f=fract(q),e=min(f,1.-f)*.6;float g=li(min(e.x,e.y),.0016,a);h=-g*.0015;return mix(A*(.95+.07*fbm(p*4.+ha(floor(q))*9.)),B,g);}
 if(k==5){vec2 q=p/.3,i=floor(q),f=fract(q),e=min(f,1.-f)*.3;float g=li(min(e.x,e.y),.004,a),s=ha(i);h=-g*.003+fbm(p*14.)*.0012;return mix(mix(A,B,s*.55)*(.84+.3*fbm(p*9.+s*9.)),vec3(.62,.55,.47),g*.8);}
 if(k==6){vec2 r=vec2(1.,1.7320508),q=p/.16,u=mod(q,r)-r*.5,v=mod(q-r*.5,r)-r*.5,w=dot(u,u)<dot(v,v)?u:v,id=q-w;vec2 t=abs(w);float d=(.5-max(dot(t,vec2(.5,.8660254)),t.x))*.16,g=li(d,.0016,a);h=-g*.0015;return mix(A*(.94+.1*ha(floor(id*3.+.5))),B,g);}
 if(k==7){vec2 q=p/.026,i=floor(q),f=fract(q),e=min(f,1.-f)*.026;float g=li(min(e.x,e.y),.0011,a),z=clamp(1.-a*30.,.25,1.);h=-g*.001;return mix(A*(1.+(ha(i)-.5)*.75*z),B,g*z);}
 if(k==8){vec2 q=p/.4,i=floor(q),f=fract(q),e=min(f,1.-f)*.4;float g=li(min(e.x,e.y),.0009,a);vec3 c=mod(i.x+i.y,2.)<.5?A:B;float v=veins(p*1.7+i*3.1);h=0.;return mix(mix(c,mix(vec3(.6),c,.45),v*.45),vec3(.45),g*.5);}
 if(k==9){vec2 q=p/vec2(1.2,1.2),i=floor(q),f=fract(q),e=min(f,1.-f)*1.2;float v=veins(p*.85+i*5.7),g=li(min(e.x,e.y),.0008,a);h=0.;return mix(mix(A*(.97+.05*fbm(p*2.)),B,v*.62),B,g*.5);}
 if(k==10){float d1,d2;float c1=chips(p*44.,d1),c2=chips(p*21.+5.,d2);vec3 c=A;c=mix(c,mix(B,vec3(.33,.31,.3),step(.72,d1)),c1*.8*clamp(1.-a*18.,0.,1.));c=mix(c,mix(B*1.15,vec3(.86,.8,.72),step(.6,d2)),c2*.85);h=0.;return c;}
 if(k==11){float n=vn(p*420.)*clamp(1.-a*220.,0.,1.),m=vn(p*60.);h=n*.0012;return mix(A,B,.5*n+.35*m);}
 if(k==12){vec2 q=p*vec2(2.6,3.5)+vec2(fbm(p*2.)*.5);vec3 v=voro(q);float g=1.-smoothstep(.05,.1+a*3.,v.x);h=(1.-g)*.012*(.6+.4*v.z)+fbm(p*17.)*.003;return mix(mix(A,B,v.z*.75)*(.78+.42*fbm(p*9.+v.z*7.)),B*.72,g);}
 if(k==13){float n=fbm(p*1.7+fbm(p*2.9)*1.5),m=fbm(p*vec2(9.,13.));h=m*.0016;return mix(A,B,smoothstep(.3,.75,n*.75+m*.25));}
 if(k==14){vec2 q=vec2(p.x/.25,p.y/.075);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q),e=min(f,1.-f)*vec2(.25,.075);float g=1.-smoothstep(.0045,.0065+a,min(e.x,e.y)+(fbm(p*60.)-.5)*.002),s=ha(i);h=-g*.007+fbm(p*40.)*.0025;return mix(A*(.72+.5*s)*(.82+.34*fbm(p*30.+s*5.)),B*.86,g);}
 if(k==15){float f=fract(p.x/.042)*.042,g=smoothstep(.0275-a*.5,.0285+a*.5,f)*(1.-smoothstep(.0405-a*.3,.042,f)),z=clamp(1.-a*26.,0.,1.);float s=floor(p.x/.042);h=-g*.012*z;return mix(woodC(A,vec2(p.y,p.x),s,a)*(.9+.2*smoothstep(0.,.006,f)),B,mix(.3,g,z));}
 if(k==16){vec2 q=p;float row=floor(q.y/.115),f=fract(q.y/.115)*.115,g=li(min(f,.115-f),.0022,a);h=-g*.005;return mix(woodC(mix(A,B,ha(vec2(row,5.))*.5),q,row,a),B*.5,g*.75);}
 if(k==17){float w=1.05,x=fract(p.x/w)*w,y=p.y;vec2 lo=vec2(.22,.84),hi=vec2(1.06,2.42),r=y<.95?lo:hi;float m=.085,d=min(min(x-m,w-m-x),min(y-r.x,r.y-y));float fr=smoothstep(-.001,.003,d)*(1.-smoothstep(.022,.026,d)),ra=(1.-smoothstep(.012,.016,abs(y-.95)))+(1.-smoothstep(.055,.058,y));h=max(fr*(.5+.5*sin(d*260.)),min(1.,ra))*.011;return mix(A,B,clamp(fr*.35+ra*.15,0.,1.));}
 if(k==18){vec2 q=vec2(p.x/.2,p.y/.068);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q),e=min(f,1.-f)*vec2(.2,.068);float g=li(min(e.x,e.y),.0016,a);h=min(min(e.x,e.y),.006)*.25;ro=mix(ro,.8,g);return mix(A*(.93+.12*ha(i)),B,g);}
 if(k==19){float f=fract(p.x/.16);h=0.;return mix(A,B,smoothstep(.5-a*3.,.5+a*3.,f)*(1.-smoothstep(1.-a*3.,1.,f)))*(.98+.04*vn(p*vec2(90.,900.)));}
 if(k==20){vec3 c=A;for(int j=0;j<3;j++){float fj=float(j);vec2 q=p*(2.6+fj*.7)+fj*3.7,i=floor(q),f=fract(q)-.5;float s=ha(i+fj*9.),t=(s-.5)*2.6+fj;vec2 o=(ha2(i+fj)-.5)*.3;f-=o;f=mat2(cos(t),sin(t),-sin(t),cos(t))*f;float y=f.y+.42,w=.17*sin(clamp(y/.84,0.,1.)*3.1416)*(1.-y*.35),e=a*3.;float in0=smoothstep(w+e,w-e,abs(f.x))*step(0.,y)*step(y,.84),v=li(f.x,.006,e)+.5*li(fract(y*7.-abs(f.x)*6.)-.5,.05,e*7.);c=mix(c,mix(B,A,fj*.28+.1)*(.8+.3*s),in0);c=mix(c,c*1.22,in0*v*.6);}h=0.;return c;}
 h=0.;return A;}
`;

// Рисунки вещей: q и n в координатах вещи, ax ось рисунка и номер детали
const ITM = `
vec3 thing(int k,vec3 q,vec3 n,float axs,vec3 C,vec3 C2,float a,inout float h,inout float ro,inout vec3 em){
 float ax=mod(axs,4.),s=floor(axs/4.);vec3 m=abs(n);vec2 p=m.y>m.x&&m.y>m.z?q.xz:m.x>m.z?q.zy:q.xy;float z=clamp(1.-a*140.,0.,1.);h=0.;
 if(k==1){vec2 w=ax<.5?vec2(q.x,m.y>m.z?q.z:q.y):ax<1.5?vec2(q.y,m.x>m.z?q.z:q.x):vec2(q.z,m.y>m.x?q.x:q.y);return woodC(C,w,s,a);}
 if(k==2){vec2 w=p*620.;float t=sin(w.x)*sin(w.y)*z,f=fbm(p*9.);h=t*.0005;return C*(.93+.09*t+.1*f);}
 if(k==3){vec3 v=voro(p*95.);float d=smoothstep(.0,.75,v.y);h=-d*.0035*clamp(1.-a*50.,.0,1.);return C*(1.04-.24*d*clamp(1.-a*40.,.35,1.))*(.96+.08*fbm(p*6.));}
 if(k==4){float f=fbm(p*7.);return C*(.72+.5*f);}
 if(k==5){vec3 v=voro(p*130.);h=smoothstep(0.,.3,v.x)*.0005*z;ro+=.12*fbm(p*11.);return C*(.82+.3*fbm(p*5.))*(.94+.06*smoothstep(0.,.2,v.x));}
 if(k==6){return C*(.95+.05*sin(p.x*900.)*z);}
 if(k==7){vec2 w=p*110.;float c=mod(floor(w.x)+floor(w.y),2.);vec2 f=fract(w);float t=c<.5?sin(f.x*3.14):sin(f.y*3.14);h=t*.002*z;return C*mix(.82,.5+.55*t,z);}
 if(k==8){return C*(.95+.1*vn(vec2(p.x*900.,p.y*6.))*z);}
 if(k==9){return mix(C*(.97+.05*fbm(p*3.)),C2,veins(p*2.6+s)*.6);}
 if(k==10){float f=fbm(p*6.+s),g=vn(p*210.)*z;h=(f*.4+g*.3)*.002;return C*(.84+.22*f+.1*g);}
 if(k==11){float d;float c=chips(p*60.,d);return mix(C,mix(vec3(.62,.42,.31),vec3(.3,.31,.32),step(.7,d)),c*.85);}
 if(k==14){vec2 w=p*1.3;float f=fbm(w*1.6+2.);vec3 c=mix(vec3(.02,.08,.17),vec3(.85,.32,.18),smoothstep(.1,.75,w.y*.35+f*.75-.3));c=mix(c,vec3(.95,.75,.42),smoothstep(.62,.85,f));em=c*(m.y>.5?0.:.55);return C;}
 if(k==17){return C*(.72+.5*vn(p*26.+s*3.))*(.92+.16*ha(vec2(s,1.)));}
 if(k==18){vec2 w=p*vec2(1.,1.)*2.6;vec2 f=abs(fract(w)-.5);float d=abs(f.x+f.y-.5),l=1.-smoothstep(.018,.03+a*3.,d+(.5-vn(p*90.))*.02),n=vn(p*300.)*z;h=n*.003;return mix(C*(.9+.14*n),vec3(.13,.11,.1),l*.85);}
 if(k==19){float y=p.y*3.4,r=floor(y),f=fract(y)-.5,w=mod(r,3.);float x=p.x*5.;vec2 d=vec2(abs(fract(x+.5*w)-.5),abs(f));float st=floor((d.x+d.y)*11.)/11.;vec3 c=w<.5?C:w<1.5?vec3(.09,.12,.2):vec3(.55,.33,.1);vec3 e=w<.5?vec3(.82,.66,.38):w<1.5?C*1.3:vec3(.8,.74,.6);c=mix(c,e,step(st,.3));c=mix(c,w<.5?vec3(.08,.1,.16):C,step(st,.14));c=mix(c,vec3(.82,.72,.52),step(.465,abs(f)));float n=sin(p.y*1500.)*z;h=n*.0006;return c*(.9+.12*vn(p*140.)+.05*n);}
 if(k==20){vec2 w=p*85.;float t=(mod(floor(w.x)+floor(w.y),2.)<.5?sin(fract(w.x)*3.14):sin(fract(w.y)*3.14));h=t*.002*z;return C*mix(.82,.6+.45*t,z)*(.92+.16*fbm(p*8.));}
 if(k==21){float n2=vn(p*260.),f=fbm(p*4.);h=n2*.004*z;return C*(.78+.26*n2*z+.22*f);}
 if(k==22){float f=fract(p.y*5.),t=smoothstep(.62-a*6.,.62+a*6.,f)-smoothstep(1.-a*6.,1.,f);float n=vn(p*220.)*z;h=n*.001;return mix(C,vec3(.16,.19,.22),t*.85)*(.92+.12*n);}
 if(k==23){vec3 c=vec3(.83,.77,.66);for(int i=0;i<6;i++){float fi=float(i);vec2 o=(ha2(vec2(fi,7.))-.5)*vec2(2.4,1.7);float r=.18+.4*ha(vec2(fi,3.)),d=length((p-o)*vec2(1.,1.+.6*ha(vec2(fi,5.))))+.09*vn(p*5.+fi)-r;vec3 e=i<1?C:i<2?vec3(.13,.24,.21):i<3?vec3(.62,.2,.12):i<4?vec3(.15,.2,.33):i<5?vec3(.78,.6,.5):C*.7;c=mix(c,e,1.-smoothstep(0.,.006+a,d));}float n=vn(p*260.);h=n*.003*z;return c*(.86+.2*n*z);}
 if(k==24){float f=fbm(p*2.4+3.);return mix(C,vec3(.13,.08,.05),smoothstep(.5,.54,f))*(.9+.14*vn(p*vec2(160.,60.)));}
 return C*(.985+.03*vn(p*60.)*z);}
`;

// Общее состояние сцены для всех материалов
export const world = { uCut: { value: 1 }, uLow: { value: .9 }, uHigh: { value: 2.55 }, uTg: { value: new T.Vector3() }, uDir: { value: new T.Vector2(0, -1) }, uY: { value: 0 }, uRoom: { value: null }, uFin: { value: null }, uLit: { value: null }, uBox: { value: new T.Vector4(0, 0, 1, 1) }, uNight: { value: 0 }, uSel: { value: -1 }, uCapC: { value: new T.Color(0x3a3531) }, uDim: { value: .74 }, uWarm: { value: new T.Color(1, .74, .46) } };
const VS = s => s.replace('#include <common>', `#include <common>
varying vec3 vW;varying vec3 vO;varying vec3 vON;varying vec3 vWN;
#ifdef HOUSE
attribute float aF;varying float vF;
#else
attribute float aA;varying float vA;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
vO=position;vON=normal;vW=(modelMatrix*vec4(position,1.)).xyz;vWN=mat3(modelMatrix)*normal;
#ifdef HOUSE
vF=aF;
#else
vA=aA;
#endif`);
const HEAD = `#include <common>
varying vec3 vW;varying vec3 vO;varying vec3 vON;varying vec3 vWN;
uniform float uCut,uLow,uHigh,uY,uNight,uSel,uDim;uniform vec3 uTg,uCapC,uWarm;uniform vec2 uDir;uniform sampler2D uRoom,uFin,uLit;uniform vec4 uBox;
#ifdef HOUSE
varying float vF;uniform float uPaint;
#else
varying float vA;uniform int uK;uniform vec3 uC2;uniform float uCutIt,uEm,uRaw;
#endif
float gH,gRo;vec3 gEm;bool gCap;vec4 gL;
float limit(){float t=dot(vW.xz-uTg.xz,uDir);return mix(uLow,uHigh,smoothstep(-.9,1.5,t));}
vec2 uvR(vec2 p){return (p-uBox.xy)/uBox.zw;}
${LIB}`;
const AMB = `
{float dy=vW.y-uY;gL=(dy>-.35&&dy<4.2)?texture2D(uLit,uvR(vW.xz+normalize(vWN+1e-4).xz*.14)):vec4(0.,1.,1.,0.);float ao=mix(gL.g,1.,clamp(dy*.35,0.,.75)),day=mix(uDim,1.,gL.b);if(gL.a<.5)day=1.;
vec3 wt=gL.a>.5?mix(vec3(1.95,1.68,1.36),vec3(1.1),uNight*.75):vec3(1.);reflectedLight.indirectDiffuse*=ao*mix(day,1.,uNight*.3)*wt;reflectedLight.indirectSpecular*=mix(.45,1.,day)*ao;if(gL.a>.5)reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,vec3(1.06,1.,.92)*dot(reflectedLight.indirectSpecular,vec3(.3,.59,.11)),.75);
float up=mix(.55,1.,clamp(vWN.y*.5+.5,0.,1.)),fall=dy<2.?1.:mix(1.,.55,clamp(dy-2.,0.,1.));reflectedLight.indirectDiffuse+=diffuseColor.rgb*uWarm*gL.r*up*fall*mix(.16,1.6,uNight);}
`;
function body(house) { return s => s.replace('#include <common>', HEAD + (house ? FIN : ITM)).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
gH=0.;gEm=vec3(0.);gCap=false;
${house ? 'if(uCut>.5&&vW.y>vF+limit())discard;gCap=uCut>.5&&!gl_FrontFacing;' : 'if(uCut>.5&&uCutIt>.5&&vW.y>uY+limit())discard;'}`)
    .replace(house ? '#include <color_fragment>' : '#include <map_fragment>', house ? `#include <color_fragment>
gRo=roughness;{vec3 n=normalize(vWN);if(!gl_FrontFacing)n=-n;float dy=vW.y-vF;if(uCut>.5&&dy>max(.13,limit()-.14)&&!gCap&&vF<1e3){vec2 o=abs(n.y)>.7?vec2(0.):normalize(n.xz)*.05;if(texture2D(uRoom,uvR(vW.xz+o)).g>.5&&(abs(n.y)>.7||texture2D(uRoom,uvR(vW.xz+o*2.)).g>.5))gCap=dy>.4||abs(n.y)<.7;}if(uPaint>.5&&dy>-.09&&!gCap){int f=-1;if(n.y>.7&&dy<.12)f=0;else if(n.y<-.42&&dy>1.3)f=2;else if(abs(n.y)<.9&&dy>-.02)f=1;
if(f>=0){vec2 o=f==1?normalize(n.xz)*.13:f==2&&n.y>-.96?normalize(n.xz)*.1:vec2(0.);float r=floor(texture2D(uRoom,uvR(vW.xz+o)).r*255.+.5);if(r<.5&&f==1)r=floor(texture2D(uRoom,uvR(vW.xz+o*1.7)).r*255.+.5);
if(r>.5){vec2 c=vec2((r+.5)/256.,(float(f)*3.+.5)/9.),d=vec2(0.,1./9.);vec4 K=texture2D(uFin,c);int k=int(K.r+.5);
if(k>0){vec2 p=f==1?vec2(dot(vW.xz,normalize(vec2(-n.z,n.x))),dy):vW.xz;float a=max(fwidth(p.x),fwidth(p.y));gRo=K.g;diffuseColor.rgb=finish(k,p,texture2D(uFin,c+d).rgb,texture2D(uFin,c+d*2.).rgb,a,gH,gRo);}
if(f==0&&abs(r-uSel)<.5)gEm=vec3(.05,.035,.012)*(.7+.5*li(fract((vW.x+vW.z)*2.)-.5,.06,.02));}}}}` : `
{float a=max(length(fwidth(vO)),1e-6);gRo=roughness;diffuseColor.rgb=uRaw>.5?diffuseColor.rgb:thing(uK,vO,normalize(vON),vA,diffuseColor.rgb,uC2,a,gH,gRo,gEm);if(uEm>0.)gEm+=diffuseColor.rgb*uEm*mix(.75,1.,uNight);}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gRo,.03,1.);')
    .replace('#include <normal_fragment_maps>', `if(gH!=0.){vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1);vec3 g=sign(dt)*(dFdx(gH)*R1+dFdy(gH)*R2);float fd=clamp(1.-length(vViewPosition)/26.,0.,1.);normal=normalize(abs(dt)*normal+g*fd*1.1);}`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gEm;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + AMB)
    .replace('#include <opaque_fragment>', house ? '#include <opaque_fragment>\nif(gCap)gl_FragColor=vec4(uCapC*(1.+.05*uNight),1.);' : '#include <opaque_fragment>'); }

export function houseMat(o, paint) { const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...o }); m.defines = { HOUSE: 1 }; const u = { uPaint: { value: paint ? 1 : 0 } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, world, u); s.vertexShader = VS(s.vertexShader); s.fragmentShader = body(1)(s.fragmentShader); }; m.customProgramCacheKey = () => 'ob-house'; return m; }
const C2 = { marble: 0x8d8a86, marbk: 0xcfc4ae };
const memo = new Map();
// Материал вещи. cut: вещь на стене или под потолком, прячется вместе со стеной
export function itemMat(id, cut = 0, raw = 0) {
  const key = id + cut + raw; if (memo.has(key)) return memo.get(key); const d = MATS[id] || MATS.white, k = d.k, gl = k === 'glass', two = gl || ['leaf', 'sheer', 'fabric', 'pile'].includes(k) || raw;
  const m = new T.MeshStandardMaterial({ color: raw ? 0xffffff : d.c, roughness: raw ? .7 : d.r, metalness: raw ? 0 : d.m, side: two ? T.DoubleSide : T.FrontSide, transparent: gl || k === 'sheer', opacity: gl ? .3 : k === 'sheer' ? .5 : 1, depthWrite: !(gl || k === 'sheer'), vertexColors: !!raw }); if (gl || k === 'mirror' || k === 'metal') m.envMapIntensity = k === 'mirror' ? 1.25 : 1.35;
  const u = { uK: { value: kindNo(k) }, uC2: { value: new T.Color(C2[id] ?? 0x8d8a86) }, uCutIt: { value: cut ? 1 : 0 }, uEm: { value: k === 'glow' ? id === 'glow' ? 1.25 : 1.9 : 0 }, uRaw: { value: raw ? 1 : 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, world, u); s.vertexShader = VS(s.vertexShader); s.fragmentShader = body(0)(s.fragmentShader); }; m.customProgramCacheKey = () => 'ob-item'; m.userData = { id, glass: gl || k === 'sheer', glow: k === 'glow' }; memo.set(key, m); return m;
}
// мягкая тень под вещью
export const shade = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: {}, vertexShader: 'attribute vec2 aH;varying vec2 v;varying vec2 h;void main(){v=position.xz;h=aH;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;varying vec2 h;void main(){vec2 d=abs(v)-h;float e=length(max(d,0.))+min(max(d.x,d.y),0.);float a=1.-smoothstep(-.1,.16,e);gl_FragColor=vec4(.06,.045,.04,a*a*.42);}' });
