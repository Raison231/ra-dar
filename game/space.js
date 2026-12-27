/* Игра «Ра» · космос: небо, галактика под полем, планеты семи центров, солнце, стекло клеток и свечение.
   Всё нарисовано шейдерами, без картинок. RASpace.* вызывает board.js. */
(function () {
  'use strict';
  const T = window.THREE, TAU = Math.PI * 2;
  const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;
  const quad = new T.PlaneGeometry(2, 2), QV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', qCam = new T.Camera();
  /* один раз считаем тяжёлую картинку на видеокарте и дальше берём её как текстуру */
  function bake(R, w, h, frag) {
    const rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false }), s = new T.Scene(), m = new T.ShaderMaterial({ vertexShader: QV, fragmentShader: NOISE + 'varying vec2 u;' + frag, depthTest: false }); s.add(new T.Mesh(quad, m)); R.setRenderTarget(rt); R.render(s, qCam); R.setRenderTarget(null); m.dispose(); return rt.texture;
  }
  const glowTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.5)'); g.addColorStop(.5, 'rgba(255,255,255,.11)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); t = new T.CanvasTexture(c); return t; }; })();

  /* отражения для стекла и металла: тёмная комната с тёплым, холодным и лиловым светом */
  function env(R) {
    const s = new T.Scene(), add = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new T.Mesh(new T.SphereGeometry(30, 32, 16), new T.MeshBasicMaterial({ color: '#0B0912', side: T.BackSide })));
    add('#FFE2B0', 7, 9, 12, 7, 9, 5); add('#8EA2FF', 5, -12, 7, -9, 5, 14); add('#C58BFF', 3, 12, 2, -10, 4, 10); add('#FFFFFF', 4, -4, 14, 9, 10, 1.2); add('#FFB45A', 3, 0, -10, 6, 12, 3); add('#6EE0FF', 2.4, -14, -2, 6, 3, 9);
    const p = new T.PMREMGenerator(R), t = p.fromScene(s, .03).texture; p.dispose(); return t;
  }

  /* ---------- небо, галактика, планеты ---------- */
  function sky(R, S, lite) {
    const g = new T.Group(), U = { t: { value: 0 }, px: { value: 1 } }; S.add(g);
    const eq = bake(R, lite ? 2048 : 4096, lite ? 1024 : 2048, `void main(){float a=u.x*6.28318,b=(u.y-.5)*3.14159;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));
vec3 w=d*2.2+vec3(fbm(d*2.1),fbm(d*2.1+5.),fbm(d*2.1+9.))*1.5;float n=fbm(w),m=fbm(w*1.9+4.),band=exp(-pow(dot(d,normalize(vec3(.35,.8,.45))),2.)*9.);
vec3 c=vec3(.0012,.0013,.0026);c+=vec3(.10,.045,.17)*pow(n,4.6)*1.5;c+=vec3(.20,.10,.03)*pow(m,4.4)*band*2.2;c+=vec3(.02,.07,.13)*pow(fbm(w*1.3+12.),5.)*1.8;c*=1.-smoothstep(.45,.75,fbm(d*5.+20.))*band*.75;
gl_FragColor=vec4(c,1.);}`); eq.mapping = T.EquirectangularReflectionMapping; S.background = eq;
    /* звёзды мерцают, у каждой свой цвет и ритм */
    { const n = lite ? 1500 : 3400, p = [], c = [], s = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963 + Math.sin(i * 12.9) * .8, d = 120; p.push(Math.cos(a) * r * d, y * d, Math.sin(a) * r * d); const w = Math.pow((i * .618034) % 1, 5); s.push(.9 + w * 4.4); const k = .35 + w * 1.4; c.push(...(i % 9 === 0 ? [k, k * .72, k * .42] : i % 7 === 0 ? [k * .6, k * .75, k] : [k, k * .97, k * .93])); }
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); b.setAttribute('s', new T.Float32BufferAttribute(s, 1));
      const m = new T.Points(b, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float s;attribute vec3 color;uniform float t,px;varying vec3 c;void main(){c=color*(.72+.28*sin(t*(.6+fract(s*7.)*1.8)+position.x));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=s*px;}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.0,d),1.);}' })); m.frustumCulled = false; g.add(m); }

    /* галактика: поле стоит в её ядре. Газ запечён один раз, звёзды крутятся тем быстрее, чем ближе к центру */
    const gal = new T.Group(); gal.position.y = -13; gal.rotation.set(.13, 0, -.09); g.add(gal);
    const gas = bake(R, 1024, 1024, `void main(){vec2 p=(u-.5)*2.;float r=length(p),a=atan(p.y,p.x),l=log(r+.02)*3.4;float arm=pow(.5+.5*cos(2.*(a+l)),2.4)+.55*pow(.5+.5*cos(3.*(a+l*1.15)+1.),4.);vec3 q=vec3(p*5.+vec2(cos(l),sin(l))*.6,2.);float n=fbm(q+fbm(q*1.7)*1.6),d=arm*n*exp(-r*2.5)*smoothstep(1.,.62,r);
vec3 c=mix(vec3(1.,.62,.24),vec3(.42,.28,.95),smoothstep(.08,.5,r));c=mix(c,vec3(.16,.45,.95),smoothstep(.5,.95,r));c*=pow(d,1.5)*.42;c*=1.-.7*smoothstep(.5,.72,fbm(q*2.+7.));c+=vec3(1.,.7,.35)*exp(-r*r*70.)*.07;gl_FragColor=vec4(c,1.);}`);
    const gm = new T.Mesh(new T.PlaneGeometry(150, 150), new T.MeshBasicMaterial({ map: gas, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); gm.rotation.x = -Math.PI / 2; gal.add(gm);
    { const n = lite ? 4200 : 11000, p = [], c = [], s = []; const A = new T.Color('#FFC477'), B = new T.Color('#9A7BFF'), D = new T.Color('#69B8FF'), C = new T.Color(); let z = 7; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const r = 5 + Math.pow(rnd(), 1.5) * 66, arm = i % 5 < 3 ? (i % 2) * Math.PI : i * .7, a = arm - Math.log(r / 75 + .02) * 3.4 + (rnd() - .5) * (1.1 - r / 130) * 1.1; p.push(r, a, (rnd() - .5) * (r < 20 ? 3 : 2)); const k = r / 71; C.copy(A).lerp(B, Math.min(1, k * 2.2)).lerp(D, Math.max(0, k * 1.8 - .8)).multiplyScalar(.25 + Math.pow(rnd(), 6) * 2.4); c.push(C.r, C.g, C.b); s.push(1 + Math.pow(rnd(), 8) * 4); }
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); b.setAttribute('s', new T.Float32BufferAttribute(s, 1));
      const m = new T.Points(b, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float s;attribute vec3 color;uniform float t,px;varying vec3 c;void main(){float r=position.x,a=position.y+t*.055/sqrt(r*.12);vec4 v=modelViewMatrix*vec4(cos(a)*r,position.z,-sin(a)*r,1.);c=color;gl_Position=projectionMatrix*v;gl_PointSize=max(1.,s*px*34./-v.z);}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.0,d),1.);}' })); m.frustumCulled = false; gal.add(m); }

    /* семь планет: по одной на каждый центр */
    const PL = [], PV = 'varying vec3 n,w,l;void main(){n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;l=position;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
    [['#FF4B3E', 1.5, 21, .5, -5.5, 3], ['#FF9A3C', 2.5, 27.5, 2.2, -9, 9], ['#FFD34E', 1.15, 19.5, 3.7, -4.5, 5], ['#4FD68A', 1.9, 25, 5.05, -7, 4], ['#4FB7FF', 3.3, 35, 1.32, -12, 7], ['#7A6BFF', 1.35, 23, 4.35, -6, 5], ['#D79BFF', 2.2, 31, .02, -10, 6]].forEach(([c, r, d, a, y, f], i) => {
      const o = new T.Group(), u = { c: { value: new T.Color(c) }, t: U.t, f: { value: f }, k: { value: i * 3.7 } };
      const b = new T.Mesh(new T.SphereGeometry(r, 48, 32), new T.ShaderMaterial({ uniforms: u, vertexShader: PV, fragmentShader: NOISE + `varying vec3 n,w,l;uniform vec3 c;uniform float t,f,k;void main(){vec3 q=normalize(l);float a=t*.03;q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;float m=n3(q*3.+k)+.5*n3(q*7.+k),s=.5+.5*sin(q.y*f+m*3.2);vec3 col=mix(c*.16,c*.95,s*s)+vec3(1.,.9,.75)*pow(n3(q*5.+k+9.),5.)*.5;
vec3 L=normalize(vec3(0.,3.,0.)-w),V=normalize(cameraPosition-w);float df=smoothstep(-.18,1.,dot(n,L)),fr=pow(1.-max(0.,dot(n,V)),3.);gl_FragColor=vec4(col*df*1.15+c*.02+c*fr*(.2+df*1.3),1.);}` })); o.add(b);
      const at = new T.Mesh(new T.SphereGeometry(r * 1.2, 40, 24), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, vertexShader: PV, fragmentShader: 'varying vec3 n,w,l;uniform vec3 c;void main(){vec3 V=normalize(cameraPosition-w),L=normalize(vec3(0.,3.,0.)-w);float k=pow(max(0.,-dot(n,V))*1.75,3.2);gl_FragColor=vec4(c*k*.42*(.25+max(0.,dot(n,L)+.4)),1.);}' })); o.add(at);
      if (i === 1 || i === 6) { const q = new T.Mesh(new T.RingGeometry(r * 1.45, r * 2.3, 96, 1), new T.ShaderMaterial({ uniforms: { c: u.c, r: { value: r } }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 c;uniform float r;void main(){float d=(length(p)/r-1.45)/.85;float b=.35+.65*sin(d*40.)*sin(d*17.+1.);gl_FragColor=vec4(mix(c,vec3(1.,.9,.75),.45)*.8,smoothstep(0.,.08,d)*smoothstep(1.,.8,d)*(.25+.45*b*b));}' })); q.rotation.set(1.15, .35, 0); o.add(q); }
      g.add(o); PL.push({ o, d, a, y, v: .035 / Math.sqrt(d / 20) });
      const e = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 200 }, (_, j) => new T.Vector3(Math.cos(j / 200 * TAU) * d, y, Math.sin(j / 200 * TAU) * d))), new T.LineBasicMaterial({ color: c, transparent: true, opacity: .13, depthWrite: false })); g.add(e);
    });
    /* пояс камней вокруг поля */
    const NR = lite ? 70 : 170, rock = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: '#4A3E4C', roughness: .75, metalness: .45, flatShading: true }), NR), RK = Array.from({ length: NR }, (_, i) => ({ a: i * 2.399963, r: 14 + (i * .618 % 1) * 3.4, y: -2.6 + Math.sin(i * 7.7) * .9, s: .05 + Math.pow(i * .7548 % 1, 3) * .3, q: new T.Quaternion().setFromEuler(new T.Euler(i, i * 2, i * 3)) })), M = new T.Matrix4(), V = new T.Vector3(), Sc = new T.Vector3(), Qu = new T.Quaternion(), ax = new T.Vector3(.3, 1, .2).normalize(); rock.frustumCulled = false; g.add(rock);
    return { g, U, step(t) { U.t.value = t; gm.rotation.z = t * .009; PL.forEach(p => { const a = p.a + t * p.v; p.o.position.set(Math.cos(a) * p.d, p.y, -Math.sin(a) * p.d); });
      for (let i = 0; i < NR; i++) { const k = RK[i], a = k.a + t * .02 * (15 / k.r); Qu.setFromAxisAngle(ax, t * .2 + i).multiply(k.q); M.compose(V.set(Math.cos(a) * k.r, k.y + Math.sin(t * .4 + i) * .08, Math.sin(a) * k.r), Qu, Sc.setScalar(k.s)); rock.setMatrixAt(i, M); } rock.instanceMatrix.needsUpdate = true; } };
  }

  /* ---------- клетка: тёмное стекло с тонкой светящейся кромкой. Луч радара идёт прямо по стеклу ---------- */
  function tile(col, ro, ri, ha, U) {
    const u = { rO: { value: ro }, rI: { value: ri }, hA: { value: ha }, cC: { value: new T.Color(col) }, op: { value: 1 }, hot: { value: 0 }, sw: U.sw, tm: U.tm, bl: U.bl };
    const m = new T.MeshPhysicalMaterial({ metalness: .55, roughness: .3, clearcoat: .55, clearcoatRoughness: .45, envMapIntensity: .75 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA;varying vec3 lP;varying float vA;varying vec3 lN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlP=position;vA=aA;lN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lP;varying float vA;varying vec3 lN;uniform float rO,rI,hA,op,hot,sw,tm,bl;uniform vec3 cC;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float r=length(lP.xz),a=-atan(lP.z,lP.x),d=min(min(rO-r,r-rI),(hA-abs(a))*r),w=fwidth(d)*1.1,top=step(.5,lN.y);
float ln=1.-smoothstep(.018,.018+w,d),gl=exp(-max(d,0.)*7.),s=mod(vA+a-sw,6.2831853);
float scan=exp(-s*2.6)*.16+exp(-s*30.)*.2,wave=exp(-pow(r-mod(tm*1.1,19.),2.)*1.6)*.12;
float in_=(r-rI)/(rO-rI);vec3 e=cC*(ln*(.26+op*.55+hot*.45)+gl*(.03+op*.13+hot*.12)+in_*in_*(.012+op*.05));
totalEmissiveRadiance+=(e+cC*(scan+wave)*(.35+op*.65)*(.5+gl)+vec3(1.,.85,.6)*exp(-s*42.)*.07)*top*bl+cC*(1.-top)*.05*op*bl;}`); };
    m.userData.u = u; return m;
  }

  /* ---------- солнце Ра ---------- */
  function sun() {
    const g = new T.Group(), u = { t: { value: 0 }, k: { value: 1 } };
    const core = new T.Mesh(new T.SphereGeometry(.78, 56, 40), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 n,l,v;void main(){l=position;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: NOISE + 'varying vec3 n,l,v;uniform float t,k;void main(){vec3 q=normalize(l)*2.6;float a=fbm(q+vec3(0.,t*.16,0.)+fbm(q*1.6-t*.1)*1.4),f=1.-max(0.,dot(n,v));vec3 c=mix(vec3(.75,.2,.02),vec3(1.,.66,.2),smoothstep(.25,.6,a));c=mix(c,vec3(1.,.95,.75),smoothstep(.55,.85,a));gl_FragColor=vec4((c*1.25+vec3(1.,.5,.12)*pow(f,2.2)*1.7)*k,1.);}' })); g.add(core);
    const ray = document.createElement('canvas'); ray.width = ray.height = 512; const x = ray.getContext('2d'); x.translate(256, 256); for (let i = 0; i < 26; i++) { x.save(); x.rotate(i / 26 * TAU); const L = i % 2 ? 150 : 246, q = x.createLinearGradient(60, 0, L, 0); q.addColorStop(0, `rgba(255,205,120,${i % 2 ? .4 : .75})`); q.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(50, -(i % 2 ? 2 : 3.4)); x.lineTo(L, 0); x.lineTo(50, i % 2 ? 2 : 3.4); x.fill(); x.restore(); }
    const rt = new T.CanvasTexture(ray), rays = new T.Sprite(new T.SpriteMaterial({ map: rt, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .9 })); rays.scale.setScalar(5.4); const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#FF9E35', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .75 })); g.add(halo, rays);
    const gold = new T.MeshStandardMaterial({ color: '#F0C070', metalness: 1, roughness: .22, emissive: '#7A4A10', emissiveIntensity: .5 }), gy = [1.12, 1.27, 1.42].map((r, i) => { const m = new T.Mesh(new T.TorusGeometry(r, .013 + i * .003, 10, 120), gold); g.add(m); const b = new T.Mesh(new T.SphereGeometry(.05, 14, 10), new T.MeshBasicMaterial({ color: '#FFE9BD' })); b.position.x = r; m.add(b); return m; });
    return { g, step(t, k) { u.t.value = t; core.scale.setScalar(Math.max(.001, k)); halo.scale.setScalar((6.6 + Math.sin(t * 1.1) * .3) * (.35 + k * .65)); rays.material.rotation = t * .06; rays.material.opacity = .8 * k; gy.forEach((m, i) => { m.rotation.set(t * (.23 + i * .07) + i, t * (.31 - i * .09), i * 1.1); m.scale.setScalar(Math.max(.001, k)); }); } };
  }
  /* столб света через центр: от ядра галактики вверх */
  function shaft() {
    const u = { t: { value: 0 }, k: { value: 1 } }, m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 40, 1, true), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u_;varying vec3 n,v;void main(){u_=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u_;varying vec3 n,v;uniform float t,k;void main(){float f=pow(abs(dot(n,v)),3.);float s=.7+.3*sin(u_.y*30.-t*2.+sin(u_.x*18.)*1.);gl_FragColor=vec4(mix(vec3(1.,.55,.2),vec3(.75,.6,1.),u_.y)*f*s*smoothstep(0.,.25,u_.y)*smoothstep(1.,.3,u_.y)*.17*k,1.);}' })); m.renderOrder = 1; return { m, u };
  }

  /* ---------- свечение: яркие места размываются в двух размерах и складываются с кадром ---------- */
  function post(R, lite) {
    const mk = o => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o }), main = mk({ depthBuffer: true, samples: lite ? 2 : 4 }), A = [mk(), mk()], B = [mk(), mk()], C = [mk(), mk()], s = new T.Scene(), q = new T.Mesh(quad); q.frustumCulled = false; s.add(q);
    const mat = (f, u, o) => new T.ShaderMaterial({ vertexShader: QV, fragmentShader: 'varying vec2 u;' + f, uniforms: u, depthTest: false, depthWrite: false, ...o });
    const pick = mat('uniform sampler2D a;uniform vec2 d;void main(){vec3 c=(texture2D(a,u+d).rgb+texture2D(a,u-d).rgb+texture2D(a,u+vec2(d.x,-d.y)).rgb+texture2D(a,u+vec2(-d.x,d.y)).rgb)*.25;c=min(c,vec3(6.));float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.42,1.05,m),1.);}', { a: { value: null }, d: { value: new T.Vector2() } });
    const blur = mat('uniform sampler2D a;uniform vec2 d;void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+d*1.385).rgb+texture2D(a,u-d*1.385).rgb)*.316;c+=(texture2D(a,u+d*3.231).rgb+texture2D(a,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { a: { value: null }, d: { value: new T.Vector2() } });
    const fin = mat('uniform sampler2D a,b,c,e;uniform float k,t;void main(){vec3 x=texture2D(a,u).rgb;x+=(texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.5+texture2D(e,u).rgb*.55)*k;vec2 p=u-.5;x*=1.-dot(p,p)*.75;x=x*(1.+x*.09)/(1.+x*.42);gl_FragColor=vec4(x,1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(fract(sin(dot(u*917.,vec2(12.98,78.2))+t)*43758.5)-.5)*.012;}', { a: { value: null }, b: { value: null }, c: { value: null }, e: { value: null }, k: { value: 1 }, t: { value: 0 } });
    const run = (m, to) => { q.material = m; R.setRenderTarget(to); R.render(s, qCam); }, soft = (P, n) => { for (let i = 0; i < n; i++) { blur.uniforms.a.value = P[0].texture; blur.uniforms.d.value.set(1 / P[0].width, 0); run(blur, P[1]); blur.uniforms.a.value = P[1].texture; blur.uniforms.d.value.set(0, 1 / P[0].height); run(blur, P[0]); } }, down = (a, P) => { blur.uniforms.a.value = a.texture; blur.uniforms.d.value.set(.7 / a.width, .7 / a.height); run(blur, P[0]); };
    return { size(w, h) { main.setSize(w, h); [[A, 3], [B, 8], [C, 20]].forEach(([P, k]) => P.forEach(x => x.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)))); },
      render(S, cam, t) { R.setRenderTarget(main); R.render(S, cam); pick.uniforms.a.value = main.texture; pick.uniforms.d.value.set(1 / main.width, 1 / main.height); run(pick, A[0]); soft(A, 1); down(A[0], B); soft(B, 2); down(B[0], C); soft(C, 2); Object.assign(fin.uniforms, { a: { value: main.texture }, b: { value: A[0].texture }, c: { value: B[0].texture }, e: { value: C[0].texture } }); fin.uniforms.t.value = t % 10; run(fin, null); },
      dispose() { [main, ...A, ...B, ...C].forEach(x => x.dispose()); } };
  }
  /* край фигуры светится своим цветом */
  function rim(m, col, k = .9, p = 2.6) { const u = { rc: { value: new T.Color(col).multiplyScalar(k) } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rc;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\ntotalEmissiveRadiance+=rc*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),${p.toFixed(1)});`); }; m.customProgramCacheKey = () => 'rim' + p; return m; }
  window.RASpace = { env, sky, tile, sun, shaft, post, rim, glowTex };
})();
