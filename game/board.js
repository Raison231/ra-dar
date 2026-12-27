/* Игра «Ра» · поле-радар на Three.js. Одна сцена для 2D и 3D: в 2D кольца ложатся в плоскость и камера смотрит сверху.
   RABoard(el, opts) → { setGame, intro, roll, hop, up, focus, choose, ping, view, portrait, pause } — методы с анимацией возвращают Promise. */
(function () {
  'use strict';
  const T = window.THREE, G = window.RA_GAME, ART = window.RA_ART, X = window.RASpace, { figure, portrait } = window.RAHero, TAU = Math.PI * 2, PHI = G.PHI, D13 = window.RADice;
  const RO = i => 10 - i * 1.4, W = 1.24, MID = i => RO(i) - W / 2, H = .7; // внешний радиус, ширина, середина, подъём кольца
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 3), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ang = (ring, i) => Math.PI / 2 - (i + .5) / G.RINGS[ring] * TAU; // клетка 0 сверху, номера растут по часовой
  const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

  /* ---------- кубик: 13 граней ----------
     Нормали граней стоят по спирали золотого угла, грани вырезаны касательными плоскостями. Поэтому все 13 почти равны. */
  function die13() {
    const N = [], ga = TAU * (1 - PHI); for (let k = 0; k < 13; k++) { const y = 1 - 2 * (k + .5) / 13, r = Math.sqrt(1 - y * y); N.push(new T.Vector3(Math.cos(k * ga) * r, y, Math.sin(k * ga) * r)); }
    const F = N.map(() => []), m = new T.Matrix3();
    for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) for (let k = j + 1; k < 13; k++) {
      m.set(...N[i].toArray(), ...N[j].toArray(), ...N[k].toArray()); if (Math.abs(m.determinant()) < 1e-6) continue; const p = new T.Vector3(1, 1, 1).applyMatrix3(m.clone().invert());
      if (N.every(n => n.dot(p) < 1 + 1e-6)) [i, j, k].forEach(f => F[f].push(p));
    }
    const g = new T.Group(), pos = [], edge = [], labels = [];
    const body = new T.MeshStandardMaterial({ color: '#2B1C40', metalness: .7, roughness: .22, emissive: '#5A2F86', emissiveIntensity: .42, flatShading: true });
    F.forEach((P, f) => {
      const n = N[f], c = P.reduce((a, p) => a.add(p), new T.Vector3()).divideScalar(P.length), u = P[0].clone().sub(c).normalize(), v = n.clone().cross(u);
      P.sort((a, b) => Math.atan2(a.clone().sub(c).dot(v), a.clone().sub(c).dot(u)) - Math.atan2(b.clone().sub(c).dot(v), b.clone().sub(c).dot(u)));
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; pos.push(...c.toArray(), ...p.toArray(), ...q.toArray()); edge.push(...p.toArray(), ...q.toArray()); });
      const inr = Math.min(...P.map((p, i) => { const q = P[(i + 1) % P.length], d = q.clone().sub(p).normalize(), w = c.clone().sub(p); return w.sub(d.multiplyScalar(w.dot(d))).length(); }));
      const tex = canvasTex(128, 128, x => { x.fillStyle = '#FFE3A8'; x.font = '800 84px Manrope, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(f + 1, 64, 68); if (f === 5 || f === 8) x.fillRect(42, 108, 44, 7); });
      const pl = new T.Mesh(new T.PlaneGeometry(inr * 2, inr * 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); pl.position.copy(c).addScaledVector(n, .012); pl.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u, v, n)); g.add(pl);
      labels.push({ pl, tex, q: pl.quaternion.clone() });
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); g.add(new T.Mesh(geo, body));
    const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.Float32BufferAttribute(edge, 3)); g.add(new T.LineSegments(eg, new T.LineBasicMaterial({ color: '#E8C27A' })));
    g.userData.labels = labels; return g;
  }

  window.RABoard = function (el, opts = {}) {
    const R = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }), lite = innerWidth < 800; const native = Math.min(devicePixelRatio || 1, lite ? 2.25 : 2); let dpr = native; R.setPixelRatio(dpr); R.setClearColor('#05060A'); el.append(R.domElement);
    const dom = R.domElement; dom.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:0'; dom.setAttribute('aria-hidden', 'true');
    const S = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 400), glow = X.glowTex(); let fx = X.post(R, lite); S.environment = X.env(R);
    const key = new T.DirectionalLight('#FFE9C8', 1.7); key.position.set(8, 18, 10); S.add(key); const back = new T.DirectionalLight('#7C8BFF', 1.5); back.position.set(-10, 8, -12); S.add(back); const sunL = new T.PointLight('#FFB45A', 11, 26, 1.8); sunL.position.y = 5; S.add(sunL);
    const world = new T.Group(); S.add(world);

    const SW = { sw: { value: 0 }, tm: { value: 0 }, bl: { value: 0 } }, space = X.sky(R, S, lite);

    /* клетки */
    let mode = opts.view === '2d' ? 0 : 1, hf = mode, game = null, boardKey = '', built = 0;
    const Y = r => r * H * hf + .16, cell = (r, i, up = 0) => r === 6 ? new T.Vector3(0, Y(6) + .25 + up, 0) : new T.Vector3(Math.cos(ang(r, i)) * MID(r), Y(r) + up, -Math.sin(ang(r, i)) * MID(r));
    const sector = (r, gap = .045, dep = .16) => { const s = new T.Shape(), h = TAU / G.RINGS[r] / 2, a = h - gap / MID(r); s.absarc(0, 0, RO(r) - .04, -a, a, false); s.absarc(0, 0, RO(r) - W + .04, a, -a, true); s.closePath(); const g = dep ? new T.ExtrudeGeometry(s, { depth: dep, bevelSize: .025, bevelThickness: .025, bevelSegments: 1, curveSegments: 6 }) : new T.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2); return g; };
    const rings = [], tint = G.CHAKRA.map(c => new T.Color(c.c)), base = [], M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V1 = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0), CL = new T.Color();
    for (let r = 0; r < 6; r++) {
      const n = G.RINGS[r], geo = sector(r), mat = X.tile(tint[r], RO(r) - .04, RO(r) - W + .04, TAU / n / 2 - .045 / MID(r), SW), m = new T.InstancedMesh(geo, mat, n); geo.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => ang(r, i))), 1)); m.frustumCulled = false; world.add(m);
      rings.push({ m, mat, seeds: Array.from({ length: n }, (_, i) => { const k = (i * PHI + r * .37) % 1, a = (i + r * 9) * 2.399963, d = 22 + k * 26; return new T.Vector3(Math.cos(a) * d, (k - .4) * 30, Math.sin(a) * d); }), open: 1 });
      base.push(Array.from({ length: n }, () => new T.Color('#0C0B14').lerp(tint[r], .1)));
    }
    /* значки: общий атлас и одна геометрия на кольцо */
    const KS = Object.keys(G.KIND), atlas = canvasTex(KS.length * 128, 128, x => { x.strokeStyle = '#fff'; x.lineWidth = 1.55; x.lineCap = x.lineJoin = 'round'; KS.forEach((k, i) => { x.save(); x.translate(i * 128 + 10, 10); x.scale(4.5, 4.5); x.stroke(new Path2D(ART.ICON[k])); x.restore(); }); });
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
    /* луч радара: тонкая риска и точка на шкале, сам свет скользит по стеклу клеток (space.tile) */
    const hand = new T.Group(); { const l = new T.Mesh(new T.PlaneGeometry(.85, .02), new T.MeshBasicMaterial({ color: '#FFD9A0', transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false })); l.rotation.x = -Math.PI / 2; l.position.x = 10.75; const d = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#FFC765', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .85 })); d.scale.setScalar(.7); d.position.x = 11.1; hand.add(l, d); } grid.add(hand);
    const ra = X.sun(), sun = ra.g, shaft = X.shaft(); world.add(sun, shaft.m);
    const ped = new T.Mesh(new T.CylinderGeometry(1.42, 1.5, .18, 60), new T.MeshPhysicalMaterial({ color: '#141020', metalness: .7, roughness: .25, clearcoat: 1 })); world.add(ped);
    { const l = new T.Mesh(new T.TorusGeometry(1.44, .018, 10, 90), new T.MeshBasicMaterial({ color: '#E9B8FF' })); l.rotation.x = Math.PI / 2; l.position.y = .1; ped.add(l); }

    /* ---------- такт ---------- */
    const TW = new Set(); let now = 0, sweep = 0, dead = false, hold = false, last = 0;
    const tween = (ms, fn) => new Promise(ok => { const t = { a: now, d: calm ? Math.min(ms, 260) : ms, fn, ok }; TW.add(t); });
    /* камера: сферические координаты вокруг цели */
    const C = { th: -.5, ph: .72, d: 34, tx: 0, ty: 1, tz: 0 }, D = { ...C }, foc = { on: false, p: new T.Vector3(), z: .5 }; let user = { th: 0, zoom: 1, px: 0, pz: 0 }, w = 1, h = 1, idle = 0;
    const pad = { t: 0, b: 0, l: 0 }; // что занято кнопками: поле вписывается в остаток
    const fit = () => { const t = Math.tan(cam.fov * Math.PI / 360), asp = (w + Math.min(0, pad.l)) / h, half = w < h ? 11.7 : mode ? 11.6 : 11.9; return Math.max(half / t / asp, half * (mode ? w < h ? .9 : .8 : 1) / t * h / Math.max(160, h - pad.t - pad.b)) * (mode ? .94 : 1); };
    /* узкий экран: поле само поворачивается так, чтобы тот, кто ходит, стоял ближе к нам и не уходил за край */
    let face = 0; const turn = () => {
      const p = w < h && game && game.phase !== 'lobby' && !(opts.idle && opts.idle()) && G.active(game), m = p && !p.done && men.get(p.id); if (!m || p.ring > 5) return face;
      const a = Math.atan2(m.g.position.x, m.g.position.z) + .35 + .4 - idle, d = Math.atan2(Math.sin(a - face), Math.cos(a - face)); return face += d;
    };
    function aim() {
      const f = fit() * user.zoom; D.ph = mode ? (w < h ? .66 : .86) + Math.sin(now / 9000) * .02 : .0001; D.d = f; D.th = mode ? -.35 + turn() + user.th + idle : 0; D.tx = user.px; D.tz = user.pz; D.ty = mode ? 1.1 : 0;
      if (foc.on) { D.tx = foc.p.x * .82; D.tz = foc.p.z * .82; D.ty = mode ? foc.p.y * .8 + .3 : 0; D.d = f * foc.z; if (mode) D.ph = foc.ph || 1.02; }
    }
    function resize() { w = el.clientWidth || 1; h = el.clientHeight || 1; R.setSize(w, h, false); fx.size(Math.round(w * dpr), Math.round(h * dpr)); space.U.px.value = dpr; cam.aspect = w / h; cam.setViewOffset(w, h, -pad.l / 2, (pad.b - pad.t) / 2, w, h); }
    const ro = new ResizeObserver(resize); ro.observe(el); resize();

    /* ---------- игроки ---------- */
    const men = new Map(), RIM = ['#E8C27A', '#7CC7FF', '#FF8FB0', '#8EE3A0', '#C9A6FF', '#FFA05C'];
    const mates = p => { const a = game.players.filter(x => !x.done && x.ring === p.ring && x.pos === p.pos && !x.gate === !p.gate), i = a.findIndex(x => x.id === p.id); return a.length > 1 ? [Math.cos(i / a.length * TAU) * .34, Math.sin(i / a.length * TAU) * .34] : [0, 0]; };
    const gateP = () => { const a = ang(0, game.start); return new T.Vector3(Math.cos(a) * 11.9, .16, -Math.sin(a) * 11.9); };
    const spot = p => { const v = p.gate ? gateP() : cell(p.ring, p.pos), o = mates(p); v.x += o[0]; v.z += o[1]; return v; };
    function man(p, i) {
      let m = men.get(p.id); const gk = (p.lv || 0) + (p.look || ''); if (m && m.gk === gk) return m; const g = m ? m.g : new T.Group(), old = m; if (m) while (g.children.length) g.remove(g.children[0]); const fig = figure(p.L, p.g, p.R, RIM[i], p.lv, p.look); // уровень вырос: фигурка меняет облик на месте 
      const t = new T.TextureLoader().load(portrait(p.L, p.g, p.R, p.lv, p.look)); t.colorSpace = T.SRGBColorSpace; t.repeat.set(.36, .3); t.offset.set(.32, .46);
      const tok = new T.Group(), d = new T.Mesh(new T.CircleGeometry(.62, 40), new T.MeshBasicMaterial({ color: RIM[i] })), f = new T.Mesh(new T.CircleGeometry(.55, 40), new T.MeshBasicMaterial({ color: '#2A2333' })), pic = new T.Mesh(new T.CircleGeometry(.55, 40), new T.MeshBasicMaterial({ map: t, transparent: true })); f.position.z = .01; pic.position.z = .02; tok.add(d, f, pic); tok.rotation.x = -Math.PI / 2; tok.position.y = .3; tok.children.forEach(x => { x.renderOrder = 6; x.material.depthTest = false; x.material.transparent = true; });
      const ring = new T.Mesh(new T.RingGeometry(.62, .74, 48), new T.MeshBasicMaterial({ color: RIM[i], transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; g.add(fig, tok, ring); const aura = new T.Sprite(new T.SpriteMaterial({ map: glow, color: RIM[i], transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); aura.position.y = 1; g.add(aura);
      m = { g, fig, tok, ring, aura, move: false, i, gk, gate: old ? old.gate : undefined }; men.set(p.id, m); if (!old) world.add(g); return m;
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
    const die = die13(); die.visible = false; S.add(die); const shade = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glow, color: '#000000', transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.renderOrder = 3; shade.visible = false; S.add(shade); const dl = new T.PointLight('#FFD79A', 0, 9); S.add(dl);
    const sparks = []; const burst = (pos, col, n = 34) => { if (calm) return; const p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { p.set(pos.toArray(), i * 3); const a = i * 2.399963, y = .2 + (i * PHI % 1); v.push([Math.cos(a) * 3 * (1.2 - y * .6), y * 6, Math.sin(a) * 3 * (1.2 - y * .6)]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({ size: .3, map: glow, color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); S.add(m); sparks.push({ m, v, t: 0 }); };

    function layTiles(k) { // k: 0 — клетки рассеяны по космосу, 1 — на местах
      for (let r = 0; r < 6; r++) { const g = rings[r], n = G.RINGS[r];
        for (let i = 0; i < n; i++) { const d = (r * .5 + i / n) / 3.6, t = k >= 1 ? 1 : out(clamp((k - d * .55) / .45, 0, 1)), a = ang(r, i), s = g.seeds[i]; Q.setFromAxisAngle(UP, a + (1 - t) * 5); V.set(s.x * (1 - t), Y(r) - .16 + s.y * (1 - t), s.z * (1 - t)); if (t < 1) { const c = Math.cos((1 - t) * 2.2), q = Math.sin((1 - t) * 2.2), x = V.x; V.x = x * c - V.z * q; V.z = x * q + V.z * c; } V1.setScalar(.2 + t * .8); M.compose(V, Q, V1); g.m.setMatrixAt(i, M);
}
        g.m.instanceMatrix.needsUpdate = true; }
    }
    function paint() { for (let r = 0; r < 6; r++) { const g = rings[r]; for (let i = 0; i < G.RINGS[r]; i++) g.m.setColorAt(i, base[r][i]); g.m.instanceColor.needsUpdate = true; } }
    /* Чёткость под устройство. Смотрим на медиану кадра, а не на отдельные рывки. 30 кадров в секунду это норма:
       так iPhone ограничивает страницу в режиме экономии заряда, видеокарта тут ни при чём.
       Если после снижения быстрее не стало, возвращаем чёткость и больше её не трогаем. */
    const draw = () => fx.render(S, cam, now / 1000), sharp = v => { dpr = v; R.setPixelRatio(v); resize(); };
    let win = [], sum = 0, trial = null, fixed = false, warm = 0, veil = 0;
    const tune = ms => {
      if (fixed || window.RA_GAME_HI || (warm += ms) < 2500) return; win.push(ms); sum += ms; if (win.length < 60 && (sum < 3500 || win.length < 8)) return;
      const med = win.sort((a, b) => a - b)[win.length >> 1]; win = []; sum = 0;
      if (trial && med > trial.med * .87) { sharp(trial.dpr); fixed = true; return; }
      trial = null; const lo = Math.min(native, med > 90 ? 1 : 1.5); if (med > 42 && dpr > lo) { trial = { med, dpr }; sharp(Math.max(lo, dpr * .8)); }
    };
    function frame(t) {
      if (dead) return; requestAnimationFrame(frame); if (hold || document.hidden) { last = t; return; }
      /* под открытой карточкой поле размыто: рисуем его реже, чтобы карточка и ввод шли плавно */
      if (opts.veiled && opts.veiled() && !TW.size) { if (++veil % 4) return; } else { if (last) tune(Math.min(400, t - last)); veil = 0; }
      const dt = Math.min(.1, (t - last) / 1000 || .016); last = t; step(dt); draw();
    }
    function step(dt) {
      now += dt * 1000; for (const x of [...TW]) { const k = clamp((now - x.a) / x.d, 0, 1); x.fn(k); if (k >= 1) { TW.delete(x); x.ok(); } }
      if (Math.abs(hf - mode) > .002) { hf += (mode - hf) * Math.min(1, dt * 6); if (Math.abs(hf - mode) <= .002) hf = mode; if (built >= 1) layTiles(1); if (bridge) bridge.k = ''; }
      sweep = (sweep - dt * (calm ? .06 : .24)) % TAU; SW.sw.value = sweep; SW.tm.value = now / 1000; SW.bl.value = clamp(built * 1.6 - .3, .12, 1); hand.rotation.y = sweep; space.step(now / 1000); rings.forEach((g, r) => { const u = g.mat.userData.u; u.op.value += (g.open - u.op.value) * Math.min(1, dt * 2); u.hot.value += ((g.hot || 0) - u.hot.value) * Math.min(1, dt * 2); });
      grid.visible = built > .05; icons.forEach((m, r) => { m.position.y = Y(r) + .03; }); iconM.opacity = clamp((built - .82) / .18, 0, 1);
      const cy = 6 * H * hf; ped.position.y = cy + .1; sun.position.y = cy + .95 * hf + .5; ra.step(now / 1000, clamp(built * 1.5, .1, 1)); sunL.position.y = cy + 2.4; shaft.u.t.value = now / 1000; shaft.u.k.value = built * hf; shaft.m.scale.set(.95, 34, .95); shaft.m.position.y = cy + 3; shaft.m.visible = hf > .05;
      if (opts.idle && opts.idle()) idle += dt * .06;
      const k = Math.min(1, dt * (foc.on ? 2.6 : 3.2)); aim(); for (const q in C) C[q] += (D[q] - C[q]) * k; cam.up.set(mode && C.ph > .05 ? 0 : -Math.sin(C.th), mode && C.ph > .05 ? 1 : 0, mode && C.ph > .05 ? 0 : -Math.cos(C.th));
      cam.position.set(C.tx + Math.sin(C.th) * Math.sin(C.ph) * C.d, C.ty + Math.cos(C.ph) * C.d, C.tz + Math.cos(C.th) * Math.sin(C.ph) * C.d); cam.lookAt(C.tx, C.ty, C.tz);
      key.position.set(Math.sin(C.th + 1.02) * 12.8, 18, Math.cos(C.th + 1.02) * 12.8); // свет идёт за камерой, иначе с некоторых сторон стекло слепит
      men.forEach((m, id) => { const p = game && game.players.find(x => x.id === id); if (!p) return; if (!m.move) { V.copy(spot(p)); m.g.position.lerp(V, Math.min(1, dt * 9)); } const me = game.phase !== 'lobby' && G.active(game) === p; m.ring.material.opacity = me ? .55 + Math.sin(now / 260) * .35 : 0; m.ring.scale.setScalar(me ? 1 + (now / 1300 % 1) * .35 : 1); m.fig.scale.setScalar(1.38 * Math.max(.001, hf)); m.fig.visible = hf > .03; const ts = 1 - hf; m.tok.visible = ts > .03; m.tok.scale.setScalar(Math.max(.001, ts) * (me ? 1.35 : 1.15)); m.fig.rotation.y = C.th * .85 + Math.sin(now / 2300 + m.i) * .12; m.fig.userData.spin.rotation.y = now / 1100; m.fig.userData.orb.rotation.y = -now / 2600; m.fig.position.y = .05 + Math.sin(now / 900 + m.i * 2) * .035; m.lv = (m.lv || 0) + ((m.talk || 0) - (m.lv || 0)) * Math.min(1, dt * 14); m.fig.userData.halo.scale.setScalar(1 + m.lv * .55); m.fig.userData.halo.rotation.z = now / 7000; m.fig.userData.hg.scale.setScalar(.5 + Math.sin(now / 420 + m.i) * .06 + m.lv * 1.5); m.aura.material.opacity = m.lv * .85; m.aura.scale.setScalar(1.4 + m.lv * 2.6); m.g.visible = built >= 1 && !p.done; });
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
        startG.visible = built >= 1 && g.players.some(p => p.gate && !p.done); const top = Math.max(0, ...g.players.map(p => p.ring)); const cur = g.phase === 'lobby' || g.phase === 'done' ? -1 : G.active(g).ring; rings.forEach((x, r) => { x.open = r <= top ? 1 : 0; x.hot = r === cur ? 1 : 0; });
        const a = g.phase === 'roll' ? G.active(g) : null; setBridge(a && G.canUp(g, a) && a.ring < 6 ? a : null);
      },
      built: () => built >= 1, show() { built = 1; layTiles(1); if (game) API.setGame(game); },
      /* поле собирается из рассыпанных по космосу клеток */
      intro() { built = 0; layTiles(0); startG.visible = false; user = { th: 0, zoom: 1, px: 0, pz: 0 }; C.d = fit() * 3.1; C.th = -3.2; C.ph = mode ? 1.35 : .0001; return tween(5200, k => { built = k; layTiles(k); }).then(() => { built = 1; layTiles(1); burst(new T.Vector3(0, 6 * H * hf + 1, 0), '#FFD27A', 70); if (game) API.setGame(game); return tween(500, () => { }); }); },
      reset() { built = 0; layTiles(0); game = null; men.forEach(m => world.remove(m.g)); men.clear(); unmark(); setBridge(null); startG.visible = pg.visible = false; foc.on = false; boardKey = ''; icons.splice(0).forEach(m => world.remove(m)); },
      view(v) { if (v !== undefined) { mode = v === '2d' ? 0 : 1; user = { th: 0, zoom: 1, px: 0, pz: 0 }; } return mode ? '3d' : '2d'; },
      focus(p, z) { if (!p) { foc.on = false; return; } foc.on = true; foc.z = z || .55; foc.p.copy(spot(p)); },
      /* бросок считает dice.js: настоящая физика на форме поля. Здесь только показ и подпись граней */
      async roll(n, s) {
        const F = mode ? { ro: Array.from({ length: 6 }, (_, r) => RO(r) - .03), h: Array.from({ length: 6 }, (_, r) => r * H + .185), core: 1.52 } : { ro: [RO(0) - .03], h: [.19], core: 1.52, flat: true }, SZ = .7;
        const men_ = game ? game.players.filter(p => !p.done).map(p => { const v = spot(p); return [v.x, v.z]; }) : [], t = D13.plan(F, SZ, s, men_, Math.atan2(Math.cos(C.th), Math.sin(C.th))); if (!t) return tween(600, () => { });
        const L = die.userData.labels, last = t.frames[t.frames.length - 1], Z = new T.Quaternion(last[3], last[4], last[5], last[6]); L.forEach((l, i) => { l.pl.material.map = L[i].tex; l.pl.material.color.set('#ffffff'); l.pl.quaternion.copy(l.q); }); L[t.face].pl.material.map = L[n - 1].tex; L[n - 1].pl.material.map = L[t.face].tex;
        /* верхнее число сразу повёрнуто так, чтобы в конце читалось с нашей стороны */
        { const nn = new T.Vector3(...D13.N[t.face]), up = new T.Vector3(-Math.sin(C.th), 0, -Math.cos(C.th)).applyQuaternion(Z.clone().invert()), y = up.addScaledVector(nn, -up.dot(nn)).normalize(), x = y.clone().cross(nn); L[t.face].pl.quaternion.setFromRotationMatrix(M.makeBasis(x, y, nn)); }
        die.visible = shade.visible = true; die.scale.setScalar(SZ); let hit = 0; const A = new T.Quaternion(), B_ = new T.Quaternion(), N1 = t.frames.length - 1, at = k => { const f = k * N1, a = t.frames[Math.floor(f)], b = t.frames[Math.min(N1, Math.floor(f) + 1)], m = f % 1; die.position.set(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m); die.quaternion.copy(A.set(a[3], a[4], a[5], a[6])).slerp(B_.set(b[3], b[4], b[5], b[6]), m); };
        foc.on = true; foc.z = .74; foc.p.set(0, 0, 0);
        await tween(t.time * 1000, k => { at(k); while (hit < t.hits.length && t.hits[hit][0] <= k * t.time) { opts.onBounce && opts.onBounce(t.hits[hit][1]); hit++; }
          const p = die.position, r = Math.hypot(p.x, p.z), g = D13.ground(F, r), d = p.y - g; foc.p.lerp(p, .09); foc.z += ((k > .45 ? .42 : .62) - foc.z) * .05; shade.position.set(p.x, g + .035, p.z); shade.scale.setScalar(1.5 + Math.max(0, d - SZ) * .5); shade.material.opacity = g < 0 ? 0 : .75 * clamp(1.5 - d * .3, .1, 1); dl.position.copy(p); dl.position.y += 2; dl.intensity = 13; });
        at(1); foc.p.copy(die.position); foc.z = .3; foc.ph = .22; opts.onDie && opts.onDie(); const w = L[t.face].pl.material.color; burst(die.position, '#FFD27A', 22);
        await tween(1050, k => { const g = 1 + Math.sin(Math.min(1, k * 1.4) * Math.PI) * 1.8; w.setRGB(g, g * .95, g * .8); const q = 1 - Math.min(1, k * 3) * .72; L.forEach((l, i) => i !== t.face && l.pl.material.color.setScalar(q)); });
        tween(420, k => { die.scale.setScalar(SZ * (1 - ease(k)) + .001); shade.material.opacity = .75 * (1 - k); dl.intensity = 13 * (1 - k); if (k >= 1) { die.visible = shade.visible = false; foc.ph = 0; w.set('#ffffff'); } }); return t.slip ? (t.slip.f === n - 1 ? t.face : t.slip.f) + 1 : 0; // число, с которого кубик скатился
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
      ping(p) { /* точка теперь летает по космосу, см. ui.js */ pg.visible = !!p && built >= 1; if (!p) return; const r = p.k * 9.6, ring = clamp(Math.floor((10 - r) / 1.4), 0, 6); pg.position.set(Math.cos(p.a) * r, 0, Math.sin(p.a) * r); pg.userData.r = ring * H; },
      burst: (id, c) => { const m = men.get(id); if (m) burst(m.g.position, c || '#FFD27A', 50); },
      /* сколько пикселей сверху, снизу и слева занято кнопками и текстом */
      talk(id, v) { const m = men.get(id); if (m) m.talk = v; }, inset(t, b, l) { pad.t = t; pad.b = b; pad.l = l || 0; resize(); }, pause(v) { hold = v; }, step(ms) { for (let i = 0; i < ms / 40; i++) step(.04); draw(); }, destroy() { dead = true; ro.disconnect(); R.dispose(); dom.remove(); }
    };
    return API;
  };
  window.RABoard.portrait = portrait;
})();
