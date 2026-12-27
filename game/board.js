/* Игра «Ра» · поле-радар на Three.js. Одна сцена для 2D и 3D: в 2D кольца ложатся в плоскость и камера смотрит сверху.
   RABoard(el, opts) → { setGame, intro, roll, hop, up, focus, choose, ping, view, portrait, pause } — методы с анимацией возвращают Promise. */
(function () {
  'use strict';
  const T = window.THREE, G = window.RA_GAME, ART = window.RA_ART, TAU = Math.PI * 2, PHI = G.PHI;
  const RO = i => 10 - i * 1.4, W = 1.24, MID = i => RO(i) - W / 2, H = .62; // внешний радиус, ширина, середина, подъём кольца
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 3), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ang = (ring, i) => Math.PI / 2 - (i + .5) / G.RINGS[ring] * TAU; // клетка 0 сверху, номера растут по часовой
  const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const glowTex = () => canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });

  /* ---------- кубик: 13 граней ----------
     Нормали граней стоят по спирали золотого угла, грани вырезаны касательными плоскостями. Поэтому все 13 почти равны. */
  function die13() {
    const N = [], ga = TAU * (1 - PHI); for (let k = 0; k < 13; k++) { const y = 1 - 2 * (k + .5) / 13, r = Math.sqrt(1 - y * y); N.push(new T.Vector3(Math.cos(k * ga) * r, y, Math.sin(k * ga) * r)); }
    const F = N.map(() => []), m = new T.Matrix3();
    for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) for (let k = j + 1; k < 13; k++) {
      m.set(...N[i].toArray(), ...N[j].toArray(), ...N[k].toArray()); if (Math.abs(m.determinant()) < 1e-6) continue; const p = new T.Vector3(1, 1, 1).applyMatrix3(m.clone().invert());
      if (N.every(n => n.dot(p) < 1 + 1e-6)) [i, j, k].forEach(f => F[f].push(p));
    }
    const g = new T.Group(), pos = [], edge = [], basis = [];
    const body = new T.MeshStandardMaterial({ color: '#241A10', metalness: .75, roughness: .28, emissive: '#3A2408', emissiveIntensity: .7, flatShading: true });
    F.forEach((P, f) => {
      const n = N[f], c = P.reduce((a, p) => a.add(p), new T.Vector3()).divideScalar(P.length), u = P[0].clone().sub(c).normalize(), v = n.clone().cross(u);
      P.sort((a, b) => Math.atan2(a.clone().sub(c).dot(v), a.clone().sub(c).dot(u)) - Math.atan2(b.clone().sub(c).dot(v), b.clone().sub(c).dot(u)));
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; pos.push(...c.toArray(), ...p.toArray(), ...q.toArray()); edge.push(...p.toArray(), ...q.toArray()); });
      const inr = Math.min(...P.map((p, i) => { const q = P[(i + 1) % P.length], d = q.clone().sub(p).normalize(), w = c.clone().sub(p); return w.sub(d.multiplyScalar(w.dot(d))).length(); }));
      const tex = canvasTex(128, 128, x => { x.fillStyle = '#FFE3A8'; x.font = '800 84px Manrope, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f + 1, 64, 68); if (f === 5 || f === 8) x.fillRect(42, 108, 44, 7); });
      const pl = new T.Mesh(new T.PlaneGeometry(inr * 1.75, inr * 1.75), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); pl.position.copy(c).addScaledVector(n, .012); pl.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u, v, n)); g.add(pl);
      basis.push(new T.Matrix4().makeBasis(u, v, n));
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); g.add(new T.Mesh(geo, body));
    const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(edge, 3)); g.add(new T.LineSegments(eg, new T.LineBasicMaterial({ color: '#E8C27A' })));
    g.userData.basis = basis; return g;
  }

  /* ---------- фигурки: 9 чисел × 2 ---------- */
  const lathe = (pts, mat) => new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 36), mat);
  function symbol(L, mat) {
    const g = new T.Group(), add = (geo, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }, tube = (pts, r, closed) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), 64, r, 8, closed));
    if (L === 1) { add(new T.ConeGeometry(.13, .3, 4), 0, .1); add(new T.CylinderGeometry(.035, .035, .3, 8), 0, -.16); }
    else if (L === 2) { add(new T.SphereGeometry(.11, 20, 14), -.17); add(new T.SphereGeometry(.11, 20, 14), .17); add(new T.CylinderGeometry(.03, .03, .3, 8)).rotation.z = Math.PI / 2; }
    else if (L === 3) tube(Array.from({ length: 17 }, (_, i) => new T.Vector3((i / 16 - .5) * .62, Math.sin(i / 16 * TAU * 1.5) * .12, 0)), .045);
    else if (L === 4) { [[-.1, -.1], [.1, -.1], [0, .1]].forEach(([x, y]) => add(new T.BoxGeometry(.17, .17, .17), x, y)); }
    else if (L === 5) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .1 : .25; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); add(new T.ExtrudeGeometry(s, { depth: .08, bevelSize: .015, bevelThickness: .02, bevelSegments: 1 }), 0, 0, -.04); }
    else if (L === 6) { const s = new T.Shape(); s.moveTo(0, -.22); s.bezierCurveTo(-.34, .04, -.2, .28, 0, .11); s.bezierCurveTo(.2, .28, .34, .04, 0, -.22); add(new T.ExtrudeGeometry(s, { depth: .1, bevelSize: .02, bevelThickness: .03, bevelSegments: 2 }), 0, 0, -.05); }
    else if (L === 7) { const s = new T.Shape(); s.moveTo(.06, .3); s.lineTo(-.17, -.02); s.lineTo(-.02, -.02); s.lineTo(-.07, -.3); s.lineTo(.17, .05); s.lineTo(.02, .05); s.closePath(); add(new T.ExtrudeGeometry(s, { depth: .08, bevelSize: .012, bevelThickness: .015, bevelSegments: 1 }), 0, 0, -.04); }
    else if (L === 8) tube(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, k = 1 / (1 + Math.sin(a) ** 2); return new T.Vector3(.32 * Math.cos(a) * k, .36 * Math.sin(a) * Math.cos(a) * k, Math.sin(a) * .04); }), .042, true);
    else { add(new T.SphereGeometry(.1, 20, 14)); add(new T.TorusGeometry(.23, .025, 8, 40)); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(new T.SphereGeometry(.03, 8, 6), Math.cos(a) * .31, Math.sin(a) * .31); } }
    return g;
  }
  function figure(L, sex, R, rim) {
    const g = new T.Group(), col = new T.Color(ART.HERO[L][1]), robe = new T.MeshStandardMaterial({ color: col.clone().multiplyScalar(.72), metalness: .25, roughness: .45, emissive: col, emissiveIntensity: .1 }), gold = new T.MeshStandardMaterial({ color: '#E8C27A', metalness: .85, roughness: .25 }), skin = new T.MeshStandardMaterial({ color: '#F0D9C0', roughness: .6 }), hair = new T.MeshStandardMaterial({ color: '#241A22', roughness: .75 }), lit = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .9, roughness: .3 });
    g.add(lathe([[0, 0], [.44, 0], [.46, .05], [.4, .1], [.4, .14], [0, .14]], new T.MeshStandardMaterial({ color: rim || '#17141C', metalness: .6, roughness: .35, emissive: rim || '#000', emissiveIntensity: .35 })));
    if (sex === 'f') { g.add(lathe([[0, .14], [.37, .14], [.33, .28], [.22, .55], [.125, .78], [.155, .92], [.17, 1.0], [.12, 1.1], [.055, 1.16], [.055, 1.24], [0, 1.24]], robe), lathe([[.13, .76], [.142, .78], [.13, .81]], gold)); const h = new T.Mesh(new T.SphereGeometry(.17, 24, 18), hair); h.position.set(0, 1.37, -.035); h.scale.set(1.02, 1.05, 1); const b = new T.Mesh(new T.CapsuleGeometry(.11, .3, 6, 14), hair); b.position.set(0, 1.18, -.12); b.scale.set(1.25, 1, .6); const bun = new T.Mesh(new T.SphereGeometry(.075, 16, 12), hair); bun.position.set(0, 1.56, -.04); g.add(h, b, bun); }
    else { g.add(lathe([[0, .14], [.3, .14], [.27, .3], [.21, .6], [.225, .86], [.27, 1.02], [.25, 1.1], [.12, 1.16], [.065, 1.18], [.065, 1.25], [0, 1.25]], robe), lathe([[.21, .6], [.226, .63], [.212, .67]], gold), lathe([[.255, 1.0], [.29, 1.05], [.265, 1.11]], gold)); const h = new T.Mesh(new T.SphereGeometry(.16, 24, 18, 0, TAU, 0, 1.5), hair); h.position.set(0, 1.375, -.02); h.rotation.x = -.3; h.scale.setScalar(1.05); g.add(h); }
    const arm = s => { const a = new T.Mesh(new T.CapsuleGeometry(.052, .34, 5, 12), robe); a.position.set(s * (sex === 'f' ? .19 : .27), .86, .06); a.rotation.set(-.25, 0, s * .2); const p = new T.Mesh(new T.SphereGeometry(.05, 12, 10), skin); p.position.set(s * (sex === 'f' ? .235 : .315), .65, .115); g.add(a, p); }; arm(1); arm(-1);
    const head = new T.Mesh(new T.SphereGeometry(.15, 28, 20), skin); head.position.set(0, 1.36, .015); g.add(head);
    const eye = new T.MeshBasicMaterial({ color: '#1A1218' }); [-1, 1].forEach(s => { const e = new T.Mesh(new T.SphereGeometry(.017, 8, 8), eye); e.position.set(s * .052, 1.375, .157); g.add(e); });
    const s = symbol(L, lit); s.position.y = 1.86; g.add(s);
    const orb = new T.Group(); for (let i = 0; i < R; i++) { const a = i / R * TAU, m = new T.Mesh(new T.SphereGeometry(.035, 8, 8), gold); m.position.set(Math.cos(a) * .54, .16, Math.sin(a) * .54); orb.add(m); } g.add(orb); // точек столько, каково число действия
    g.userData = { spin: s, orb }; return g;
  }
  /* портрет: отдельный кадр, снятый один раз и сохранённый картинкой */
  const SHOT = {}; let PR = null;
  function portrait(L, sex, R) {
    const key = L + sex; if (SHOT[key]) return SHOT[key];
    try {
      if (!PR) { const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(300, 360, false); const s = new T.Scene(), c = new T.PerspectiveCamera(30, 300 / 360, .1, 50); c.position.set(.6, 1.45, 4.35); c.lookAt(0, 1.1, 0); s.add(new T.HemisphereLight('#fff', '#5b4a6e', 2.2)); const k = new T.DirectionalLight('#FFE8C4', 3); k.position.set(2, 4, 4); const b = new T.DirectionalLight('#9AA8FF', 2.4); b.position.set(-3, 3, -3); s.add(k, b); PR = { r, s, c }; }
      const f = figure(L, sex, R || 3); PR.s.add(f); PR.r.render(PR.s, PR.c); SHOT[key] = PR.r.domElement.toDataURL('image/png'); PR.s.remove(f); return SHOT[key];
    } catch (e) { return ''; }
  }

  window.RABoard = function (el, opts = {}) {
    const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 800 ? 1.75 : 2)); R.setClearColor('#08070C'); el.append(R.domElement);
    const dom = R.domElement; dom.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:0'; dom.setAttribute('aria-hidden', 'true');
    const S = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 400), glow = glowTex(); S.fog = new T.FogExp2('#08070C', .006);
    S.add(new T.HemisphereLight('#EDE6FF', '#2A2030', 1.5)); const key = new T.DirectionalLight('#FFE9C8', 2.6); key.position.set(8, 18, 10); S.add(key); const back = new T.DirectionalLight('#7C8BFF', 1.6); back.position.set(-10, 8, -12); S.add(back); const sunL = new T.PointLight('#FFC76B', 60, 26, 1.7); sunL.position.y = 5; S.add(sunL);
    const world = new T.Group(); S.add(world);

    /* небо: звёзды по золотому углу и две туманности */
    { const n = 1600, p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = 70 + (i * 61.8 % 60); p.set([Math.cos(a) * r * d, y * d, Math.sin(a) * r * d], i * 3); const w = .35 + (i * PHI % 1) * .65; c.set(i % 7 ? [w, w * .95, w * .88] : [w, w * .72, w * .4], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); S.add(new T.Points(g, new T.PointsMaterial({ size: 1.9, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .85, fog: false })));
      [['#5B3A8E', -34, -22, -48, 70], ['#8E4A2A', 40, -30, -30, 64], ['#1E4A6E', 0, -44, 20, 80]].forEach(([col, x, y, z, s]) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glow, color: col, transparent: true, opacity: .32, depthWrite: false, fog: false, blending: T.AdditiveBlending })); m.position.set(x, y, z); m.scale.setScalar(s); S.add(m); }); }

    /* клетки */
    let mode = opts.view === '2d' ? 0 : 1, hf = mode, game = null, boardKey = '', built = 0;
    const Y = r => r * H * hf + .16, cell = (r, i, up = 0) => r === 6 ? new T.Vector3(0, Y(6) + .25 + up, 0) : new T.Vector3(Math.cos(ang(r, i)) * MID(r), Y(r) + up, -Math.sin(ang(r, i)) * MID(r));
    const sector = (r, gap = .045, dep = .16) => { const s = new T.Shape(), h = TAU / G.RINGS[r] / 2, a = h - gap / MID(r); s.absarc(0, 0, RO(r) - .04, -a, a, false); s.absarc(0, 0, RO(r) - W + .04, a, -a, true); s.closePath(); const g = dep ? new T.ExtrudeGeometry(s, { depth: dep, bevelSize: .025, bevelThickness: .025, bevelSegments: 1, curveSegments: 6 }) : new T.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); return g; };
    const rings = [], tint = G.CHAKRA.map(c => new T.Color(c.c)), base = [], M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V1 = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0), CL = new T.Color();
    for (let r = 0; r < 6; r++) {
      const n = G.RINGS[r], m = new T.InstancedMesh(sector(r), new T.MeshStandardMaterial({ metalness: .35, roughness: .42 }), n); m.frustumCulled = false; world.add(m);
      const e = new T.InstancedMesh(new T.BoxGeometry(.03, .02, 2 * Math.sin(TAU / n / 2 - .045 / MID(r)) * (RO(r) - .04)), new T.MeshBasicMaterial({ color: tint[r], transparent: true, opacity: .9 }), n); e.frustumCulled = false; world.add(e);
      rings.push({ m, e, seeds: Array.from({ length: n }, (_, i) => { const k = (i * PHI + r * .37) % 1, a = (i + r * 9) * 2.399963, d = 22 + k * 26; return new T.Vector3(Math.cos(a) * d, (k - .4) * 30, Math.sin(a) * d); }), open: 1 });
      base.push(Array.from({ length: n }, () => new T.Color('#1B1722').lerp(tint[r], .26)));
    }
    /* значки: общий атлас и одна геометрия на кольцо */
    const KS = Object.keys(G.KIND), atlas = canvasTex(KS.length * 128, 128, x => { x.strokeStyle = '#fff'; x.lineWidth = 1.9; x.lineCap = x.lineJoin = 'round'; KS.forEach((k, i) => { x.save(); x.translate(i * 128 + 10, 10); x.scale(4.5, 4.5); x.stroke(new Path2D(ART.ICON[k])); x.restore(); }); });
    const iconM = new T.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, depthWrite: false, opacity: 0 }); const icons = [];
    function buildIcons() {
      icons.splice(0).forEach(m => { world.remove(m); m.geometry.dispose(); });
      for (let r = 0; r < 6; r++) { const n = G.RINGS[r], s = Math.min(.42, MID(r) * TAU / n * .3), p = [], uv = [], c = [], ix = [];
        for (let i = 0; i < n; i++) { const a = ang(r, i), k = KS.indexOf(game.board[r][i]), o = new T.Color(G.KIND[KS[k]].c), cx = Math.cos(a) * MID(r), cz = -Math.sin(a) * MID(r), ux = Math.cos(a) * s, uz = -Math.sin(a) * s, rx = Math.sin(a) * s, rz = Math.cos(a) * s, b = i * 4;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => { p.push(cx + ux * y + rx * x, .012, cz + uz * y + rz * x); uv.push((k + (x + 1) / 2) / KS.length, (y + 1) / 2); c.push(o.r, o.g, o.b); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new T.Mesh(g, iconM); m.renderOrder = 2; world.add(m); icons.push(m); }
    }
    /* радарная сетка, луч и солнце в центре */
    const grid = new T.Group(); [10.35, 11.1].forEach((r, i) => { const l = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 160 }, (_, k) => new T.Vector3(Math.cos(k / 160 * TAU) * r, 0, Math.sin(k / 160 * TAU) * r))), new T.LineBasicMaterial({ color: '#E8C27A', transparent: true, opacity: i ? .22 : .5 })); grid.add(l); });
    { const p = []; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, l = i % 6 ? .18 : .45; p.push(Math.cos(a) * 10.45, 0, Math.sin(a) * 10.45, Math.cos(a) * (10.45 + l), 0, Math.sin(a) * (10.45 + l)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); grid.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#E8C27A', transparent: true, opacity: .5 }))); } world.add(grid);
    const beam = new T.Mesh(new T.CircleGeometry(11.1, 96), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float o;void main(){float a=atan(p.y,p.x)/6.28318;a=a<0.?a+1.:a;float k=pow(1.-a,9.)*step(a,.999);float r=length(p)/11.1;gl_FragColor=vec4(vec3(1.,.78,.42)*k*o*(.35+.65*r),1.);}' })); beam.rotation.x = -Math.PI / 2; beam.renderOrder = 3; world.add(beam);
    const sun = new T.Group(), core = new T.Mesh(new T.SphereGeometry(.72, 40, 28), new T.MeshBasicMaterial({ color: '#FFD27A' })), halo = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#FFB445', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(5.4); sun.add(core, halo);
    const ped = new T.Mesh(new T.CylinderGeometry(1.42, 1.5, .18, 60), new T.MeshStandardMaterial({ color: '#2A1F33', metalness: .5, roughness: .4 })); world.add(ped);
    const raysG = new T.Group(); for (let i = 0; i < 13; i++) { const s = new T.Mesh(new T.ConeGeometry(.075, .5, 4), new T.MeshBasicMaterial({ color: '#FFC765' })), a = i / 13 * TAU; s.position.set(Math.cos(a) * 1.13, 0, Math.sin(a) * 1.13); s.rotation.set(0, -a, -Math.PI / 2, 'YXZ'); raysG.add(s); } sun.add(raysG); world.add(sun);
    const colGeo = new T.CylinderGeometry(.55, .95, 1, 32, 1, true), column = new T.Mesh(colGeo, new T.MeshStandardMaterial({ color: '#1A1522', metalness: .4, roughness: .5, side: T.DoubleSide })); world.add(column);

    /* ---------- такт ---------- */
    const TW = new Set(); let now = 0, sweep = 0, dead = false, hold = false, last = 0;
    const tween = (ms, fn) => new Promise(ok => { const t = { a: now, d: calm ? Math.min(ms, 260) : ms, fn, ok }; TW.add(t); });
    /* камера: сферические координаты вокруг цели */
    const C = { th: -.5, ph: .72, d: 34, tx: 0, ty: 1, tz: 0 }, D = { ...C }, foc = { on: false, p: new T.Vector3(), z: .5 }; let user = { th: 0, zoom: 1, px: 0, pz: 0 }, w = 1, h = 1, idle = 0;
    const pad = { t: 0, b: 0, l: 0 }; // что занято кнопками: поле вписывается в остаток
    const fit = () => { const t = Math.tan(cam.fov * Math.PI / 360), asp = w / h, half = mode ? 11.6 : 11.9; return Math.max(half / t / asp, half * (mode ? .84 : 1) / t * h / Math.max(160, h - pad.t - pad.b)) * (mode ? .94 : 1); };
    function aim() {
      const f = fit() * user.zoom; D.ph = mode ? .74 : .0001; D.d = f; D.th = mode ? -.35 + user.th + idle : 0; D.tx = user.px; D.tz = user.pz; D.ty = mode ? 1.1 : 0;
      if (foc.on) { D.tx = foc.p.x * .82; D.tz = foc.p.z * .82; D.ty = mode ? foc.p.y * .8 + .3 : 0; D.d = f * foc.z; if (mode) D.ph = .86; }
    }
    function resize() { w = el.clientWidth || 1; h = el.clientHeight || 1; R.setSize(w, h, false); cam.aspect = w / h; cam.setViewOffset(w, h, -pad.l / 2, (pad.b - pad.t) / 2, w, h); }
    const ro = new ResizeObserver(resize); ro.observe(el); resize();

    /* ---------- игроки ---------- */
    const men = new Map(), RIM = ['#E8C27A', '#7CC7FF', '#FF8FB0', '#8EE3A0', '#C9A6FF', '#FFA05C'];
    const mates = p => { const a = game.players.filter(x => !x.done && x.ring === p.ring && x.pos === p.pos && !x.gate === !p.gate), i = a.findIndex(x => x.id === p.id); return a.length > 1 ? [Math.cos(i / a.length * TAU) * .34, Math.sin(i / a.length * TAU) * .34] : [0, 0]; };
    const gateP = () => { const a = ang(0, game.start); return new T.Vector3(Math.cos(a) * 11.9, .16, -Math.sin(a) * 11.9); };
    const spot = p => { const v = p.gate ? gateP() : cell(p.ring, p.pos), o = mates(p); v.x += o[0]; v.z += o[1]; return v; };
    function man(p, i) {
      let m = men.get(p.id); if (m) return m; const g = new T.Group(), fig = figure(p.L, p.g, p.R, RIM[i]); 
      const t = new T.TextureLoader().load(portrait(p.L, p.g, p.R)); t.colorSpace = T.SRGBColorSpace; t.repeat.set(.52, .433); t.offset.set(.235, .39);
      const tok = new T.Group(), d = new T.Mesh(new T.CircleGeometry(.62, 40), new T.MeshBasicMaterial({ color: RIM[i] })), f = new T.Mesh(new T.CircleGeometry(.55, 40), new T.MeshBasicMaterial({ color: '#2A2333' })), pic = new T.Mesh(new T.CircleGeometry(.55, 40), new T.MeshBasicMaterial({ map: t, transparent: true })); f.position.z = .01; pic.position.z = .02; tok.add(d, f, pic); tok.rotation.x = -Math.PI / 2; tok.position.y = .3; tok.children.forEach(x => { x.renderOrder = 6; x.material.depthTest = false; x.material.transparent = true; });
      const ring = new T.Mesh(new T.RingGeometry(.62, .74, 48), new T.MeshBasicMaterial({ color: RIM[i], transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; g.add(fig, tok, ring);
      m = { g, fig, tok, ring, move: false, i }; men.set(p.id, m); world.add(g); return m;
    }
    /* дорожка старта */
    const startG = new T.Group(); { const l = new T.Mesh(new T.BoxGeometry(1.7, .03, .09), new T.MeshBasicMaterial({ color: '#FFE3A8', transparent: true })); l.position.x = -1; const s = new T.Mesh(new T.CylinderGeometry(.5, .56, .14, 36), new T.MeshStandardMaterial({ color: '#E8C27A', metalness: .8, roughness: .3, emissive: '#6B4610' })), q = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#FFC765', transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false })); q.scale.setScalar(2.6); startG.add(l, s, q); } startG.visible = false; world.add(startG);

    /* подсветка клеток */
    const marks = []; const markGeo = {};
    function mark(r, i, col, o = {}) { markGeo[r] = markGeo[r] || sector(r, .03, 0); const m = new T.Mesh(markGeo[r], new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.y = ang(r, i); m.renderOrder = 4; world.add(m); const k = { m, r, i, ...o }; marks.push(k); return k; }
    const unmark = f => { for (let i = marks.length; i--;) if (!f || f(marks[i])) { world.remove(marks[i].m); marks[i].m.material.dispose(); marks.splice(i, 1); } };
    /* мост на внутренний круг */
    let bridge = null; const setBridge = p => { const k = p ? p.id + p.ring + '-' + p.pos : ''; if (bridge && bridge.k === k) return; if (bridge) { world.remove(bridge.m); bridge.m.geometry.dispose(); bridge = null; } if (!p) return;
      const a = cell(p.ring, p.pos), N = G.RINGS[p.ring + 1], b = cell(p.ring + 1, Math.min(N - 1, Math.floor((p.pos + .5) / G.RINGS[p.ring] * N))), mid = a.clone().lerp(b, .5); mid.y += 1 * hf + .1; const m = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 40, .07, 8), new T.MeshBasicMaterial({ color: tint[p.ring + 1], transparent: true, opacity: .95 })); m.renderOrder = 5; world.add(m); bridge = { m, k, hf }; };

    /* точка на радаре */
    const pg = new T.Group(), pd = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#FFF1CF', transparent: true, depthTest: false, blending: T.AdditiveBlending })), pr = [0, 1].map(() => new T.Mesh(new T.RingGeometry(.9, 1, 48), new T.MeshBasicMaterial({ color: '#FFD27A', transparent: true, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide }))), pb = new T.Mesh(new T.CylinderGeometry(.05, .16, 5, 12, 1, true), new T.MeshBasicMaterial({ color: '#FFD27A', transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending })); pr.forEach(x => { x.rotation.x = -Math.PI / 2; x.renderOrder = 7; }); pd.renderOrder = 8; pd.scale.setScalar(1.5); pb.position.y = 2.5; const hit = new T.Mesh(new T.SphereGeometry(1.15, 12, 8), new T.MeshBasicMaterial({ visible: false })); pg.add(pd, ...pr, pb, hit); pg.visible = false; world.add(pg);
    const die = die13(); die.scale.setScalar(1.05); die.visible = false; S.add(die); const dl = new T.PointLight('#FFD79A', 0, 9); S.add(dl);
    const sparks = []; const burst = (pos, col, n = 34) => { if (calm) return; const p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { p.set(pos.toArray(), i * 3); const a = i * 2.399963, y = .2 + (i * PHI % 1); v.push([Math.cos(a) * 3 * (1.2 - y * .6), y * 6, Math.sin(a) * 3 * (1.2 - y * .6)]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({ size: .3, map: glow, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); S.add(m); sparks.push({ m, v, t: 0 }); };

    function layTiles(k) { // k: 0 — клетки рассеяны по космосу, 1 — на местах
      for (let r = 0; r < 6; r++) { const g = rings[r], n = G.RINGS[r], ex = RO(r) - .05;
        for (let i = 0; i < n; i++) { const d = (r * .5 + i / n) / 3.6, t = k >= 1 ? 1 : out(clamp((k - d * .55) / .45, 0, 1)), a = ang(r, i), s = g.seeds[i]; Q.setFromAxisAngle(UP, a + (1 - t) * 5); V.set(s.x * (1 - t), Y(r) - .16 + s.y * (1 - t), s.z * (1 - t)); if (t < 1) { const c = Math.cos((1 - t) * 2.2), q = Math.sin((1 - t) * 2.2), x = V.x; V.x = x * c - V.z * q; V.z = x * q + V.z * c; } V1.setScalar(.2 + t * .8); M.compose(V, Q, V1); g.m.setMatrixAt(i, M);
          V.x += Math.cos(a) * ex * t; V.z -= Math.sin(a) * ex * t; V.y += .19; M.compose(V, Q, V1); g.e.setMatrixAt(i, M); }
        g.m.instanceMatrix.needsUpdate = g.e.instanceMatrix.needsUpdate = true; }
    }
    function paint() { // луч радара подсвечивает клетки, закрытые кольца приглушены
      for (let r = 0; r < 6; r++) { const g = rings[r], n = G.RINGS[r]; for (let i = 0; i < n; i++) { let d = (ang(r, i) - sweep) % TAU; if (d < 0) d += TAU; const l = Math.pow(1 - d / TAU, 10) * .5 * built; CL.copy(base[r][i]).multiplyScalar(.45 + g.open * .75); CL.r += tint[r].r * l; CL.g += tint[r].g * l; CL.b += tint[r].b * l; g.m.setColorAt(i, CL); } g.m.instanceColor.needsUpdate = true; g.e.material.opacity = .25 + g.open * .7; }
    }
    function frame(t) {
      if (dead) return; requestAnimationFrame(frame); if (hold || document.hidden) { last = t; return; }
      const dt = Math.min(.1, (t - last) / 1000 || .016); last = t; step(dt); R.render(S, cam);
    }
    function step(dt) {
      now += dt * 1000; for (const x of [...TW]) { const k = clamp((now - x.a) / x.d, 0, 1); x.fn(k); if (k >= 1) { TW.delete(x); x.ok(); } }
      if (Math.abs(hf - mode) > .002) { hf += (mode - hf) * Math.min(1, dt * 6); if (Math.abs(hf - mode) <= .002) hf = mode; if (built >= 1) layTiles(1); if (bridge) bridge.k = ''; }
      sweep -= dt * (calm ? .15 : .62); beam.rotation.z = sweep; beam.material.uniforms.o.value = .5 * built; beam.position.y = .25 + 2.2 * hf * .2; paint();
      grid.visible = built > .05; icons.forEach((m, r) => { m.position.y = Y(r) + .03; }); iconM.opacity = clamp((built - .82) / .18, 0, 1);
      const cy = 6 * H * hf; ped.position.y = cy + .1; column.scale.y = Math.max(.01, cy); column.position.y = cy / 2; column.visible = hf > .05; sun.position.y = cy + .95 * hf + .5; const pu = 1 + Math.sin(now / 900) * .035; core.scale.setScalar(pu * clamp(built * 1.5, .15, 1)); halo.scale.setScalar(5.4 * pu * (.4 + built * .6)); raysG.rotation.y = now / 4200; raysG.scale.setScalar(clamp(built * 2 - 1, .001, 1)); sunL.position.y = cy + 2.4;
      if (opts.idle && opts.idle()) idle += dt * .06;
      const k = Math.min(1, dt * (foc.on ? 2.6 : 3.2)); aim(); for (const q in C) C[q] += (D[q] - C[q]) * k; cam.up.set(mode && C.ph > .05 ? 0 : -Math.sin(C.th), mode && C.ph > .05 ? 1 : 0, mode && C.ph > .05 ? 0 : -Math.cos(C.th));
      cam.position.set(C.tx + Math.sin(C.th) * Math.sin(C.ph) * C.d, C.ty + Math.cos(C.ph) * C.d, C.tz + Math.cos(C.th) * Math.sin(C.ph) * C.d); cam.lookAt(C.tx, C.ty, C.tz);
      men.forEach((m, id) => { const p = game && game.players.find(x => x.id === id); if (!p) return; if (!m.move) { V.copy(spot(p)); m.g.position.lerp(V, Math.min(1, dt * 9)); } const me = game.phase !== 'lobby' && G.active(game) === p; m.ring.material.opacity = me ? .55 + Math.sin(now / 260) * .35 : 0; m.ring.scale.setScalar(me ? 1 + (now / 1300 % 1) * .35 : 1); m.fig.scale.setScalar(1.2 * Math.max(.001, hf)); m.fig.visible = hf > .03; const ts = 1 - hf; m.tok.visible = ts > .03; m.tok.scale.setScalar(Math.max(.001, ts) * (me ? 1.35 : 1.15)); m.fig.rotation.y = C.th * .85 + Math.sin(now / 2300 + m.i) * .12; m.fig.userData.spin.rotation.y = now / 1100; m.fig.userData.orb.rotation.y = -now / 2600; m.g.visible = built >= 1 && !p.done; });
      marks.forEach(x => { x.m.position.y = Y(x.r) + .05; x.m.material.opacity = .35 + .35 * (1 + Math.sin(now / 210)) / 2; });
      if (game && startG.visible) { const a = ang(0, game.start), g = gateP(); startG.position.copy(g); startG.rotation.y = a; }
      if (bridge) bridge.m.material.opacity = .65 + Math.sin(now / 240) * .3;
      if (pg.visible) { const f = now / 1100 % 1; pr.forEach((x, i) => { const q = (f + i * .5) % 1; x.scale.setScalar(.25 + q * 1.5); x.material.opacity = 1 - q; }); pd.scale.setScalar(1.3 + Math.sin(now / 130) * .25); pg.position.y = pg.userData.r * hf + .4; pb.visible = hf > .3; }
      for (let i = sparks.length; i--;) { const s = sparks[i], a = s.m.geometry.attributes.position; s.t += dt; s.v.forEach((v, j) => { v[1] -= 9 * dt; a.array[j * 3] += v[0] * dt; a.array[j * 3 + 1] += v[1] * dt; a.array[j * 3 + 2] += v[2] * dt; }); a.needsUpdate = true; s.m.material.opacity = 1 - s.t / 1.3; if (s.t > 1.3) { S.remove(s.m); s.m.geometry.dispose(); sparks.splice(i, 1); } }
    }

    /* ---------- управление ---------- */
    const pts = new Map(); let down = null, pinch = 0; const ray = new T.Raycaster(), M2 = new T.Vector2();
    dom.addEventListener('pointerdown', e => { if (opts.locked && opts.locked()) return; dom.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = pts.size === 1 ? [e.clientX, e.clientY] : null; pinch = 0; });
    dom.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) user.zoom = clamp(user.zoom * pinch / d, .3, 1.35); pinch = d; return; }
      if (mode) { user.th -= dx * .006; } else { const s = C.d * Math.tan(cam.fov * Math.PI / 360) * 2 / h; user.px = clamp(user.px - dx * s, -9, 9); user.pz = clamp(user.pz - dy * s, -9, 9); if (user.zoom > .95) { user.px *= .3; user.pz *= .3; } } });
    const up = e => { if (down && pts.has(e.pointerId) && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) { const b = dom.getBoundingClientRect(); M2.set((e.clientX - b.left) / w * 2 - 1, -(e.clientY - b.top) / h * 2 + 1); ray.setFromCamera(M2, cam); if (pg.visible && ray.intersectObject(hit).length) { opts.onPing && opts.onPing(); } else { const c = marks.filter(x => x.cb), r = ray.intersectObjects(c.map(x => x.m))[0]; if (r) c.find(x => x.m === r.object).cb(); } } pts.delete(e.pointerId); pinch = 0; };
    dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
    dom.addEventListener('wheel', e => { if (opts.locked && opts.locked()) return; e.preventDefault(); user.zoom = clamp(user.zoom * Math.exp(e.deltaY * .0011), .3, 1.35); }, { passive: false });

    layTiles(0); paint(); requestAnimationFrame(frame);
    const API = {
      portrait, RIM,
      /* мгновенно привести поле к состоянию партии */
      setGame(g) {
        game = g; const k = g.id + g.board.map(r => r.join('')).join(); if (k !== boardKey) { boardKey = k; buildIcons(); unmark(); }
        men.forEach((m, id) => { if (!g.players.some(p => p.id === id)) { world.remove(m.g); men.delete(id); } });
        g.players.forEach((p, i) => { const f = !men.has(p.id), m = man(p, i); m.move = false; if (f) m.g.position.copy(spot(p)); });
        startG.visible = built >= 1 && g.players.some(p => p.gate && !p.done); const top = Math.max(0, ...g.players.map(p => p.ring)); rings.forEach((x, r) => x.open = r <= top ? 1 : 0);
        const a = g.phase === 'roll' ? G.active(g) : null; setBridge(a && G.canUp(g, a) && a.ring < 6 ? a : null);
      },
      built: () => built >= 1, show() { built = 1; layTiles(1); if (game) API.setGame(game); },
      /* поле собирается из рассыпанных по космосу клеток */
      intro() { built = 0; layTiles(0); startG.visible = false; user = { th: 0, zoom: 1, px: 0, pz: 0 }; C.d = fit() * 2.1; C.th = -3.2; C.ph = mode ? 1.35 : .0001; return tween(4200, k => { built = k; layTiles(k); }).then(() => { built = 1; layTiles(1); burst(new T.Vector3(0, 6 * H * hf + 1, 0), '#FFD27A', 70); if (game) API.setGame(game); return tween(500, () => { }); }); },
      reset() { built = 0; layTiles(0); game = null; men.forEach(m => world.remove(m.g)); men.clear(); unmark(); setBridge(null); startG.visible = pg.visible = false; foc.on = false; boardKey = ''; icons.splice(0).forEach(m => world.remove(m)); },
      view(v) { if (v !== undefined) { mode = v === '2d' ? 0 : 1; user = { th: 0, zoom: 1, px: 0, pz: 0 }; } return mode ? '3d' : '2d'; },
      focus(p, z) { if (!p) { foc.on = false; return; } foc.on = true; foc.z = z || .55; foc.p.copy(spot(p)); },
      async roll(n, s) {
        const a = s[0] * TAU, from = new T.Vector3(Math.cos(a) * 15, 9, Math.sin(a) * 15), b = a + Math.PI + (s[1] - .5) * 1.6, rr = 2.6 + s[1] * 4.6, to = new T.Vector3(Math.cos(b) * rr * .7, 0, Math.sin(b) * rr * .7), ax = new T.Vector3(s[1] - .5, 1, s[0] - .5).normalize(), q0 = new T.Quaternion().setFromAxisAngle(ax, s[0] * 9), q1 = new T.Quaternion(), qs = new T.Quaternion(), f = new T.Matrix4(); let bounced = -1;
        foc.on = false; die.visible = true; die.scale.setScalar(1.05); const flr = () => (mode ? 2.1 : .4) + 1.3;
        const face = () => { const z = cam.position.clone().sub(die.position).normalize(), x = cam.up.clone().normalize().cross(z).normalize(), y = z.clone().cross(x); q1.setFromRotationMatrix(f.makeBasis(x, y, z).multiply(die.userData.basis[n - 1].clone().invert())); };
        await tween(2100, k => { const t = out(k), bn = Math.abs(Math.cos(k * Math.PI * 3.5)) * Math.pow(1 - k, 1.7); die.position.lerpVectors(from, to, t); die.position.y = flr() + bn * 8; const j = Math.floor(k * 3.5 + .5); if (j !== bounced) { bounced = j; if (j > 0 && j < 4) opts.onBounce && opts.onBounce(j); } qs.setFromAxisAngle(ax, (1 - t) * 26); die.quaternion.copy(q0).multiply(qs); face(); const m = clamp((k - .55) / .45, 0, 1); die.quaternion.slerp(q1, ease(m)); dl.position.copy(die.position); dl.position.y += 2; dl.intensity = 26; });
        burst(die.position, '#FFD27A', 26); await tween(850, k => { face(); die.quaternion.copy(q1); die.scale.setScalar(1.05 + Math.sin(k * Math.PI) * .28); }); tween(320, k => { die.scale.setScalar(1.05 * (1 - k) + .001); dl.intensity = 26 * (1 - k); if (k >= 1) die.visible = false; });
      },
      async hop(id, e) {
        const m = men.get(id); if (!m) return; const p = game.players.find(x => x.id === id), N = G.RINGS[e.ring], steps = e.n, path = [m.g.position.clone()]; if (m.gate !== false && steps >= 0) path.push(cell(e.ring, e.from)); m.gate = false; for (let i = 1; i <= steps; i++) path.push(cell(e.ring, (((e.from + e.dir * i) % N) + N) % N));
        if (path.length > 1 && path[0].distanceTo(path[1]) < .8) path.shift(); m.move = true; foc.on = true; foc.z = .58; const ms = clamp(2600 / Math.max(1, path.length), 170, 330);
        for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; foc.p.copy(b); await tween(ms, k => { m.g.position.lerpVectors(a, b, k); m.g.position.y += Math.sin(k * Math.PI) * .75; }); opts.onStep && opts.onStep(i); }
        burst(path[path.length - 1], G.KIND[game.board[e.ring][e.to]].c, 22); return tween(380, () => { });
      },
      async up(id, e) { const m = men.get(id); if (!m) return; const a = m.g.position.clone(), b = cell(e.ring, e.to); m.move = true; foc.on = true; foc.z = .6; setBridge(null); await tween(1500, k => { const t = ease(k); m.g.position.lerpVectors(a, b, t); m.g.position.y += Math.sin(t * Math.PI) * 2.4; foc.p.copy(m.g.position); }); burst(b, tint[e.ring], 60); return tween(500, () => { }); },
      /* две клетки на выбор направления */
      choose(list) { unmark(x => x.cb); (list || []).forEach(o => mark(o.ring, o.i, o.color, { cb: o.cb })); },
      ping(p) { pg.visible = !!p && built >= 1; if (!p) return; const r = p.k * 9.6, ring = clamp(Math.floor((10 - r) / 1.4), 0, 6); pg.position.set(Math.cos(p.a) * r, 0, Math.sin(p.a) * r); pg.userData.r = ring * H; },
      burst: (id, c) => { const m = men.get(id); if (m) burst(m.g.position, c || '#FFD27A', 50); },
      /* сколько пикселей сверху, снизу и слева занято кнопками и текстом */
      inset(t, b, l) { pad.t = t; pad.b = b; pad.l = l || 0; resize(); }, pause(v) { hold = v; }, step(ms) { for (let i = 0; i < ms / 40; i++) step(.04); R.render(S, cam); }, destroy() { dead = true; ro.disconnect(); R.dispose(); dom.remove(); }
    };
    return API;
  };
  window.RABoard.portrait = portrait;
})();
