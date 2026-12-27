/* Игра «Ра» · фигурки: 9 чисел сознания × 2. Парящие хранители в складчатых мантиях, с сердцем-огнём в ладонях.
   Нимб несёт столько длинных лучей, каково число сознания; огней у ног столько, каково число действия. */
(function () {
  'use strict';
  const T = window.THREE, X = window.RASpace, ART = window.RA_ART, TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  /* поверхность из функции точки: ткань, накидка, волосы */
  function cloth(nu, nv, fn, colA, colB) {
    const p = [], c = [], ix = [], C = new T.Color(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = fn(i / nu, j / nv); p.push(...v); C.copy(colA).lerp(colB, ss(0, 1, j / nv)); c.push(C.r, C.g, C.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const curve = (P, t) => { for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i]; return mix(x, y, ss(a, b, t)); } return P[P.length - 1][1]; };
  function symbol(L, mat) {
    const g = new T.Group(), add = (geo, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }, tube = (pts, r, closed) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), 80, r, 8, closed)), ext = (s, d) => add(new T.ExtrudeGeometry(s, { depth: d, bevelSize: .014, bevelThickness: .018, bevelSegments: 2, curveSegments: 20 }), 0, 0, -d / 2);
    if (L === 1) { add(new T.OctahedronGeometry(.13, 0), 0, .06).scale.y = 1.7; add(new T.CylinderGeometry(.012, .012, .3, 8), 0, -.2); }
    else if (L === 2) { add(new T.SphereGeometry(.085, 24, 16), -.13); add(new T.SphereGeometry(.085, 24, 16), .13); add(new T.TorusGeometry(.2, .012, 8, 60)).rotation.x = 1.2; }
    else if (L === 3) for (let k = 0; k < 3; k++) tube(Array.from({ length: 17 }, (_, i) => new T.Vector3((i / 16 - .5) * .56, Math.sin(i / 16 * TAU * 1.5 + k * .5) * .09 + (k - 1) * .06, Math.cos(i / 16 * TAU + k) * .05)), .014);
    else if (L === 4) [[-.09, -.08, 0], [.09, -.08, 0], [0, .08, 0]].forEach(([x, y, z]) => { add(new T.BoxGeometry(.13, .13, .13), x, y, z).rotation.y = .6; });
    else if (L === 5) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .085 : .23; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); ext(s, .05); }
    else if (L === 6) { const s = new T.Shape(); s.moveTo(0, -.2); s.bezierCurveTo(-.32, .04, -.19, .26, 0, .1); s.bezierCurveTo(.19, .26, .32, .04, 0, -.2); ext(s, .08); }
    else if (L === 7) { const s = new T.Shape(); s.moveTo(0, .28); s.bezierCurveTo(.04, .12, .19, .06, .15, -.09); s.bezierCurveTo(.12, -.22, -.12, -.22, -.15, -.09); s.bezierCurveTo(-.17, .02, -.06, .06, 0, .28); ext(s, .06); }
    else if (L === 8) tube(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, k = 1 / (1 + Math.sin(a) ** 2); return new T.Vector3(.29 * Math.cos(a) * k, .33 * Math.sin(a) * Math.cos(a) * k, Math.sin(a) * .04); }), .024, true);
    else { add(new T.SphereGeometry(.08, 24, 16)); add(new T.TorusGeometry(.18, .011, 8, 60)); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(new T.SphereGeometry(.022, 12, 8), Math.cos(a) * .25, Math.sin(a) * .25); } }
    return g;
  }
  /* рост героя. Каждый уровень добавляет искру у ног, каждые девять уровней новая часть облика: лепестки, кристаллы, крылья, орбиты, свет */
  function grown(g, orb, halo, lv, col, look, hy) {
    const t = Math.floor(lv / 9), n = lv % 9, c = new T.Color(look || col), hot = new T.MeshBasicMaterial({ color: c.clone().lerp(new T.Color('#fff'), .35) }), soft = o => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), gold = X.rim(new T.MeshStandardMaterial({ color: '#F2C679', metalness: 1, roughness: .2 }), '#FFCB7A', .25);
    const add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }, ring = (p, r, w, y, m) => { const o = add(p, new T.TorusGeometry(r, w, 6, 90), m, 0, y); o.rotation.x = Math.PI / 2; return o; }, each = (k, f) => { for (let i = 0; i < k; i++) f(i, i / k * TAU); };
    each(n, (i, a) => add(orb, new T.OctahedronGeometry(.022, 0), hot, Math.cos(a) * .47, .1, Math.sin(a) * .47));
    if (t > 0) each(9, (i, a) => { const o = add(g, new T.ConeGeometry(.055, .2, 4), gold, Math.cos(a) * .53, .05, Math.sin(a) * .53); o.rotation.set(0, -a, -Math.PI / 2); o.scale.z = .35; });
    if (t > 1) ring(g, .66, .006, .06, hot);
    if (t > 2) each(3, (i, a) => { const o = add(orb, new T.OctahedronGeometry(.045, 0), hot, Math.cos(a) * .62, .78 + i * .13, Math.sin(a) * .62); o.scale.y = 1.9; });
    if (t > 3) { add(halo, new T.TorusGeometry(.44, .005, 6, 90), gold); each(12, (i, a) => { const o = add(halo, new T.ConeGeometry(.012, .09, 4), hot, Math.cos(a) * .49, Math.sin(a) * .49); o.rotation.z = a - Math.PI / 2; }); }
    if (t > 4) { const k = t > 7 ? 9 : 5, len = t > 7 ? .95 : .62; [-1, 1].forEach(s => each(k, i => { const q = i / (k - 1), a = .1 + q * 1.15, l = len * (1 - q * .35), p = [[s * .1, 1.12 - q * .2, -.14], [s * (.1 + Math.cos(a) * l * .55), 1.12 - q * .2 + Math.sin(a) * l * .7, -.26], [s * (.12 + Math.cos(a - .35) * l), 1.08 - q * .28 + Math.sin(a - .35) * l, -.3]].map(v => new T.Vector3(...v)); add(g, new T.TubeGeometry(new T.CatmullRomCurve3(p), 20, .009 - q * .003, 5), hot); const sh = new T.Shape(); sh.moveTo(p[0].x, p[0].y); sh.quadraticCurveTo(p[1].x, p[1].y + .06, p[2].x, p[2].y); sh.quadraticCurveTo(p[1].x, p[1].y - .1, p[0].x, p[0].y); add(g, new T.ShapeGeometry(sh, 10), soft(.26), 0, 0, -.27 - i * .004); })); }
    if (t > 5) { const o = ring(orb, .74, .005, .95, hot); o.rotation.x = 1.25; add(orb, new T.SphereGeometry(.035, 14, 10), hot, .74, .95, 0); }
    if (t > 6) each(7, i => { const a = (i - 3) * .36, o = add(g, new T.ConeGeometry(.014, .11 + (i === 3 ? .07 : 0), 4), gold, Math.sin(a) * .13, hy + .15, Math.cos(a) * .12); o.rotation.z = -a * .4; });
    if (t > 8) { const o = ring(orb, .84, .005, .95, gold); o.rotation.x = 1.9; }
    if (t > 9) add(g, new T.CylinderGeometry(.34, .5, 2.7, 40, 1, true), soft(.1), 0, 1.35);
    if (t > 10) each(27, i => { const a = i * 2.399963, y = .2 + (i * .618 % 1) * 1.9; add(orb, new T.SphereGeometry(.012 + (i % 3) * .005, 8, 6), hot, Math.cos(a) * .9, y, Math.sin(a) * .9); });
    if (t > 11) { add(halo, new T.TorusGeometry(.62, .008, 6, 120), hot); each(36, (i, a) => { const l = i % 3 ? .07 : .17, o = add(halo, new T.ConeGeometry(.012, l, 4), i % 3 ? gold : hot, Math.cos(a) * (.64 + l / 2), Math.sin(a) * (.64 + l / 2)); o.rotation.z = a - Math.PI / 2; }); }
    if (t > 1 || look) { const s = new T.Sprite(new T.SpriteMaterial({ map: X.glowTex(), color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: look ? .42 : .22 })); s.scale.set(2.2, 2.8, 1); s.position.set(0, 1, -.45); g.add(s); }
  }
  function figure(L, sex, R, rimC, lv, look) {
    const g = new T.Group(), f = sex === 'f', col = new T.Color(ART.HERO[L][1]), deep = col.clone().multiplyScalar(.2).lerp(new T.Color('#120C1C'), .35), mid = col.clone().multiplyScalar(.62), rc = new T.Color(rimC || '#E8C27A');
    const silk = X.rim(new T.MeshPhysicalMaterial({ vertexColors: true, metalness: .3, roughness: .42, clearcoat: .35, clearcoatRoughness: .4, side: T.DoubleSide }), col, .55), gold = X.rim(new T.MeshStandardMaterial({ color: '#F2C679', metalness: 1, roughness: .2 }), '#FFCB7A', .25), pearl = X.rim(new T.MeshPhysicalMaterial({ color: '#E9D3BE', roughness: .42, metalness: .05, clearcoat: .5, clearcoatRoughness: .3 }), '#FFE2C4', .35), hairM = X.rim(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, metalness: .35, side: T.DoubleSide }), col, .4), lit = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .75, roughness: .3, metalness: .2 }), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    /* основание: стеклянный диск и кольцо цвета игрока */
    add(new T.CylinderGeometry(.42, .46, .05, 64), new T.MeshPhysicalMaterial({ color: '#15101E', metalness: .8, roughness: .2, clearcoat: 1 }), 0, .025); add(new T.TorusGeometry(.445, .016, 10, 90), new T.MeshBasicMaterial({ color: rc.clone().multiplyScalar(1.35) }), 0, .05).rotation.x = Math.PI / 2;
    /* мантия */
    const n = 5 + L, P = f ? [[0, .4], [.16, .3], [.42, .175], [.6, .105], [.72, .13], [.86, .165], [.95, .1], [1, .048]] : [[0, .34], [.2, .27], [.45, .2], [.6, .165], [.78, .215], [.88, .23], [.95, .12], [1, .055]];
    add(cloth(120, 46, (u, v) => { const a = u * TAU, am = (f ? .15 : .1) * Math.pow(1 - Math.min(1, v / .72), 1.3), tw = f ? 1.1 : .35, r = curve(P, v) * (1 + am * Math.cos(n * a + v * tw * 3)), tr = f ? .16 * Math.pow(1 - v, 3) * Math.max(0, -Math.sin(a)) : 0; return [Math.cos(a) * r, .1 + v * 1.12 - Math.pow(1 - v, 6) * .02 * Math.cos(n * a), Math.sin(a) * r * .9 - tr]; }, mid, deep), silk);
    /* пояс и орнамент */
    const by = f ? .77 : .79, br = f ? .112 : .172; const belt = add(new T.TorusGeometry(br, .014, 10, 70), gold, 0, by); belt.rotation.x = Math.PI / 2; belt.scale.y = .9; add(new T.OctahedronGeometry(.036, 0), lit, 0, by, br * .92).scale.y = 1.4;
    add(new T.TubeGeometry(new T.CatmullRomCurve3([[0, by - .02, br * .95], [.012, by - .2, f ? .17 : .2], [-.008, by - .42, f ? .235 : .25], [.01, .16, f ? .345 : .31]].map(v => new T.Vector3(...v))), 40, .008, 6), gold);
    /* накидка или вуаль за спиной */
    add(cloth(60, 40, (u, v) => { const a = Math.PI + (u - .5) * (f ? 2.5 : 3.3), w = mix(f ? .17 : .27, f ? .5 : .52, Math.pow(v, 1.4)), fo = .055 * v * Math.cos(u * (n + 5) * TAU * .5), y = mix(f ? 1.27 : 1.17, .13, v), b = (f ? .03 : 0) + .1 * v; return [Math.sin(a) * (w + fo) * (f ? .82 : 1), y - Math.pow(v, 8) * .03 * Math.cos(u * 18), Math.cos(a) * (w + fo) * .85 - b]; }, col.clone().multiplyScalar(.75), deep), silk);
    if (!f) { const c = add(cloth(48, 8, (u, v) => { const a = -Math.PI / 2 + (u - .5) * -4.3 + Math.PI, r = mix(.13, .235, v); return [Math.cos(a) * r, 1.15 + v * .17 * (1 + .25 * Math.sin(a) * -1), Math.sin(a) * r * .95 * -1 * -1 - .02]; }, deep, mid), silk); c.rotation.y = Math.PI; [-1, 1].forEach(s => { const m = add(new T.SphereGeometry(.105, 24, 14, 0, TAU, 0, 1.45), gold, s * .215, 1.03, 0); m.scale.set(1, .75, .95); m.rotation.z = -s * .55; }); }
    /* руки сходятся у сердца и держат огонь */
    [-1, 1].forEach(s => { const c = new T.CatmullRomCurve3([[s * (f ? .135 : .2), 1.05, 0], [s * (f ? .235 : .3), .9, .04], [s * .2, .83, .17], [s * .06, .895, .26]].map(v => new T.Vector3(...v))), N = 26, pt = i => c.getPoint(i / N); const A = Array.from({ length: N + 1 }, (_, i) => pt(i)), fr = c.computeFrenetFrames(N, false);
      add(cloth(18, N, (u, v) => { const i = Math.round(v * N), a = u * TAU, r = v < .72 ? .056 - v * .012 : mix(.047, .078, (v - .72) / .28), q = A[i], N1 = fr.normals[i], B1 = fr.binormals[i]; return [q.x + (N1.x * Math.cos(a) + B1.x * Math.sin(a)) * r, q.y + (N1.y * Math.cos(a) + B1.y * Math.sin(a)) * r - (v > .8 ? (v - .8) * .12 : 0), q.z + (N1.z * Math.cos(a) + B1.z * Math.sin(a)) * r]; }, deep, col.clone().multiplyScalar(.7)), silk); const h = add(new T.SphereGeometry(.036, 18, 12), pearl, s * .045, .9, .275); h.scale.set(.8, .6, 1.25); });
    const heart = new T.Group(); heart.position.set(0, .97, .29); heart.add(new T.Mesh(new T.SphereGeometry(.052, 24, 16), new T.MeshBasicMaterial({ color: col.clone().lerp(new T.Color('#fff'), .55).multiplyScalar(1.5) }))); const hg = new T.Sprite(new T.SpriteMaterial({ map: X.glowTex(), color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .9 })); hg.scale.setScalar(.5); heart.add(hg); g.add(heart);
    /* голова: спокойное лицо с закрытыми глазами */
    add(new T.CylinderGeometry(.042, .052, .14, 20), pearl, 0, 1.24, 0); const hy = 1.4, head = add(new T.SphereGeometry(.132, 40, 30), pearl, 0, hy, .012); head.scale.set(.9, 1.14, .95); const jaw = add(new T.SphereGeometry(.084, 28, 20), pearl, 0, hy - .078, .038); jaw.scale.set(.88, .8, .9);
    const dark = new T.MeshBasicMaterial({ color: '#3A2430' }); [-1, 1].forEach(s => { const e = add(new T.TorusGeometry(.024, .0042, 6, 20, Math.PI * .82), dark, s * .046, hy + .012, .127); e.rotation.set(0, s * .33, Math.PI * 1.09); const b = add(new T.TorusGeometry(.036, .0035, 6, 20, Math.PI * .5), dark, s * .048, hy + .02, .124); b.rotation.set(0, s * .33, Math.PI * .25); });
    const nose = add(new T.ConeGeometry(.011, .052, 12), pearl, 0, hy - .012, .141); nose.rotation.x = -.18; const lip = add(new T.SphereGeometry(.018, 14, 8), new T.MeshStandardMaterial({ color: '#B0605A', roughness: .5 }), 0, hy - .062, .118); lip.scale.set(1.05, .33, .5); add(new T.SphereGeometry(.0085, 10, 8), gold, 0, hy + .066, .13);
    /* волосы */
    const ha = new T.Color('#1B1218').lerp(col, .1), hb = new T.Color('#3A2431').lerp(col, .3);
    if (f) { add(cloth(56, 40, (u, v) => { const a = Math.PI + (u - .5) * (4.15 - v * 1.1), st = 1 + .035 * Math.cos(u * 60); if (v < .3) { const t = v / .3 * 1.45, r = Math.sin(t) * .15 * st; return [Math.sin(a) * r, hy + .012 + Math.cos(t) * .172, Math.cos(a) * r * 1.02 - .008]; } const k = (v - .3) / .7, r = (.149 + .035 * Math.sin(k * 3.2) - k * .05) * st; return [Math.sin(a) * r * (1 + k * .1), hy + .03 - k * .56, Math.cos(a) * r - .01 - .09 * k]; }, ha, hb), hairM); }
    else { add(cloth(56, 20, (u, v) => { const a = u * TAU, fr = Math.max(0, Math.cos(a)), t = v * (1.95 - fr * .95), r = Math.sin(t) * (.146 + .006 * Math.cos(a * 22)); return [Math.sin(a) * r * .98, hy + .02 + Math.cos(t) * .162, Math.cos(a) * r * 1.03 - .006]; }, ha, hb), hairM); }
    /* венец и нимб */
    const cr = add(new T.TorusGeometry(.137, .0075, 8, 70), gold, 0, hy + .088, -.002); cr.rotation.x = Math.PI / 2 - .16; const halo = new T.Group(); halo.position.set(0, hy + .02, -.15); halo.add(new T.Mesh(new T.TorusGeometry(.25, .0075, 8, 90), gold), new T.Mesh(new T.TorusGeometry(.285, .0035, 8, 90), gold)); for (let i = 0; i < L * 3; i++) { const a = i / (L * 3) * TAU + Math.PI / 2, big = i % 3 === 0, l = big ? .15 : .055, m = new T.Mesh(new T.ConeGeometry(big ? .014 : .007, l, 4), big ? lit : gold); m.position.set(Math.cos(a) * (.295 + l / 2), Math.sin(a) * (.295 + l / 2), 0); m.rotation.z = a - Math.PI / 2; halo.add(m); } const hs = new T.Sprite(new T.SpriteMaterial({ map: X.glowTex(), color: col, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .4 })); hs.scale.setScalar(1.15); hs.position.z = -.05; halo.add(hs); g.add(halo);
    const s = symbol(L, lit); s.position.y = 2.06; g.add(s);
    const orb = new T.Group(), om = new T.MeshBasicMaterial({ color: '#FFE3A8' }); for (let i = 0; i < R; i++) { const a = i / R * TAU, m = new T.Mesh(new T.SphereGeometry(.024, 12, 10), om); m.position.set(Math.cos(a) * .55, .13, Math.sin(a) * .55); orb.add(m); } const ol = new T.Mesh(new T.TorusGeometry(.55, .003, 6, 90), new T.MeshBasicMaterial({ color: rc, transparent: true, opacity: .6 })); ol.rotation.x = Math.PI / 2; ol.position.y = .13; orb.add(ol); g.add(orb); if (lv || look) grown(g, orb, halo, lv || 0, ART.HERO[L][1], look, hy);
    g.userData = { spin: s, orb, halo, heart, hg }; return g;
  }
  /* портрет: снимок фигурки, снятый один раз */
  const SHOT = {}; let PR = null;
  function portrait(L, sex, R, lv, look) {
    const key = L + sex + R + (lv ? '-' + lv : '') + (look || ''); if (SHOT[key]) return SHOT[key];
    try {
      if (!PR) { const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(500, 600, false); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; const s = new T.Scene(), c = new T.PerspectiveCamera(30, 500 / 600, .1, 50); c.position.set(.75, 1.5, 4.5); c.lookAt(0, 1.13, 0); s.environment = X.env(r); const k = new T.DirectionalLight('#FFE8C4', 2.6); k.position.set(2, 4, 4); const b = new T.DirectionalLight('#9AA8FF', 3); b.position.set(-3, 3, -3); s.add(k, b); PR = { r, s, c }; }
      const f = figure(L, sex, R || 3, '', lv, look); f.rotation.y = .1; PR.s.add(f); PR.r.render(PR.s, PR.c); SHOT[key] = PR.r.domElement.toDataURL('image/png'); PR.s.remove(f); return SHOT[key];
    } catch (e) { console.warn(e); return ''; }
  }
  window.RAHero = { figure, portrait };
})();
