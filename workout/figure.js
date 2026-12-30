// 3D coach: a jointed figure built from simple shapes, posed per exercise. Exposes window.Coach.
(() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), A = a => V(a[0], a[1], a[2]), Y = V(0, 1, 0), X = V(1, 0, 0);
  const dir = (...a) => V(...a).normalize();
  const UA = .29, FA = .30, TH = .44, SH = .43;
  const deg = d => d * Math.PI / 180;
  const mixDir = (a, b, t) => { // spherical interpolation
    const p = A(a).normalize(), q = A(b).normalize(), r = new THREE.Quaternion().setFromUnitVectors(p, q);
    return p.applyQuaternion(new THREE.Quaternion().slerp(r, t));
  };
  const key = (p, j, t) => !p.m ? mixDir(p.a[j], p.b[j], t) : t < .5 ? mixDir(p.a[j], p.m[j], t * 2) : mixDir(p.m[j], p.b[j], t * 2 - 1);
  const mix = (a, b, t) => A(a).lerp(A(b), t);
  const perp = (v, n) => v.clone().addScaledVector(n, -v.dot(n));
  const ik = (S, T, a, b, pole) => {
    const d = T.clone().sub(S); let L = Math.min(d.length(), a + b - .002); d.normalize();
    const c = (a * a + L * L - b * b) / (2 * a * L), s = Math.sqrt(Math.max(0, 1 - c * c));
    return S.clone().addScaledVector(d, a * c).addScaledVector(perp(pole, d).normalize(), a * s);
  };

  // ---- poses. a = start, b = far end. Arms: u/f = upper arm and forearm directions for the figure's left side (mirrored).
  const supine = g => { const r = deg(g), d = V(0, Math.sin(r), -Math.cos(r)), n = V(0, Math.cos(r), Math.sin(r));
    return { up: d, fwd: n, pel: V(0, .45, 0).addScaledVector(d, .06).addScaledVector(n, .125), feet: [.27, .08, .42], bench: { g } }; };
  const prone = g => { const r = deg(g), d = V(0, Math.sin(r), Math.cos(r)), n = V(0, Math.cos(r), -Math.sin(r));
    return { up: d, fwd: n.clone().negate(), pel: V(0, .45, 0).addScaledVector(d, .2).addScaledVector(n, .15), feet: [.3, .08, -.42], bench: { g, flip: 1 } }; };
  const stand = { up: Y, fwd: V(0, 0, 1), pel: V(0, .945, 0), feet: [.13, .08, .02] };
  const sit = { ...supine(78), feet: [.2, .08, .5] };
  const N = [0, 0, 1];
  const P = {
    bench: { ...supine(0), a: [[.1, 1, .06], [-.1, 1, -.03]], b: [[.8, -.18, .5], [.03, 1, -.03]], ax: [[1, 0, .1], [1, 0, .45]], cam: [62, 16] },
    incline: { ...supine(30), a: [[.1, 1, .1], [-.1, 1, 0]], b: [[.8, -.38, .32], [.03, 1, 0]], ax: [[1, 0, .1], [1, 0, .4]], cam: [62, 12] },
    fly: { ...supine(0), a: [[.12, 1, .05], [-.3, 1, -.05]], b: [[1, -.05, .12], [.86, .5, 0]], ax: [N, N], cam: [24, 26] },
    skull: { ...supine(0), a: [[-.02, 1, -.22], [-.08, 1, -.42]], b: [[-.02, 1, -.24], [-.08, -.3, -1]], ax: [N, N], bar: 1, cam: [70, 14] },
    pullover: { ...supine(0), a: [[-.3, 1, .02], [-.36, 1, -.22]], b: [[-.3, .42, -1], [-.36, .02, -1]], two: 1, cam: [75, 12] },
    ohtri: { up: Y, fwd: V(0, 0, 1), pel: V(0, .575, .08), feet: [.2, .08, .5], bench: { g: 0 }, a: [[-.24, 1, .06], [-.42, 1, -.1]], b: [[-.2, 1, .14], [-.5, -.75, -.9]], two: 1, cam: [68, 8] },
    ohp: { ...sit, a: [[.8, -.42, .4], [.05, 1, .06]], b: [[.28, 1, .08], [-.18, 1, 0]], ax: [[1, 0, -.1], [1, 0, 0]], cam: [28, 8] },
    row1: { up: dir(0, .2, .98), fwd: dir(0, -.98, .2), pel: V(0, .92, 0), row: 1, bench: { g: 0, x: .16, z: .42 }, a: [[.04, -1, .06], [.02, -1, .16]], b: [[.22, .3, -1], [.02, -1, .12]], ax: [N, N], cam: [-58, 14], sh: .035 },
    csrow: { ...prone(35), a: [[.1, -1, .04], [.0, -1, .16]], b: [[.5, .25, -1], [.02, -1, .1]], ax: [N, N], cam: [128, 20], sh: .035 },
    rear: { ...prone(35), a: [[.14, -1, .04], [-.12, -1, .2]], b: [[1, .1, .05], [1, -.04, .28]], ax: [N, N], cam: [150, 24], sh: .02 },
    ezrow: { up: dir(0, .62, .78), fwd: dir(0, -.78, .62), pel: V(0, .87, -.16), feet: [.15, .08, 0], a: [[.02, -1, .02], [-.02, -1, .12]], b: [[.34, .12, -1], [-.12, -1, .3]], ax: [N, N], bar: 1, cam: [66, 10], sh: .03 },
    ezcurl: { ...stand, a: [[.05, -1, -.02], [-.04, -1, .14]], b: [[.05, -1, .1], [-.05, .66, .74]], ax: [N, [0, .74, -.66]], bar: 1, cam: [48, 6] },
    revcurl: { ...stand, a: [[.05, -1, -.02], [-.04, -1, .14]], b: [[.05, -1, .08], [-.05, .4, .9]], ax: [N, [0, .9, -.4]], bar: 1, cam: [48, 6] },
    hammer: { ...stand, a: [[.14, -1, -.02], [.08, -1, .14]], b: [[.12, -1, .1], [.02, .62, .78]], ax: [N, [0, .78, -.62]], cam: [48, 6] },
    lateral: { ...stand, a: [[.17, -1, .04], [.1, -1, .2]], b: [[1, .02, .16], [1, -.03, .36]], ax: [N, N], cam: [22, 6] },
    roller: { ...stand, a: [[-.02, -.16, 1], [-.12, -.05, 1]], b: [[-.02, -.16, 1], [-.12, -.05, 1]], ax: [N, N], roll: 1, cam: [58, 6] },
    pushup: { push: .27, pole: [.8, .4, -.8], cam: [52, 5] },
    close: { push: .16, pole: [.25, .5, -1], cam: [58, 12] }
  };

  // warm-ups and stretches. m = middle keyframe, to = body position at the far end, help = where the free hand holds the working arm (right side)
  const st = { ...stand };
  Object.assign(P, {
    w_press: P.bench, w_inc: P.incline,
    w_ohp: { ...st, a: P.ohp.a, b: P.ohp.b, ax: P.ohp.ax, tall: 1, cam: [28, 6] },
    w_row: { ...P.ezrow, bar: 0, a: [[.05, -1, .02], [0, -1, .12]], b: [[.35, .12, -1], [0, -1, .25]] },
    w_march: { ...st, march: 1, a: [[.08, -1, -.5], [0, -.6, .8]], b: [[.08, -1, .5], [-.1, .35, 1]], cam: [50, 6] },
    w_raise: { ...st, a: [[.17, -1, .04], [.1, -1, .15]], m: [[1, .02, .1], [1, .02, .15]], b: [[.22, 1, 0], [.04, 1, .02]], tall: 1, cam: [22, 5] },
    w_open: { ...st, a: [[.02, -.05, 1], [-.1, 0, 1]], b: [[1, -.02, -.22], [1, 0, -.02]], cam: [35, 12], sh: .02 },
    w_rot: { ...st, a: [[.08, -1, .02], [-.5, 0, .85]], b: [[.08, -1, -.02], [.85, 0, .5]], cam: [140, 14] },
    w_hinge: { ...st, a: [[.65, -.75, -.25], [-.65, -.6, .3]], b: [[.65, -.03, -.79], [-.65, -.49, -.46]], to: { up: [0, .4, .92], fwd: [0, -.92, .4], pel: [0, .89, -.2] }, cam: [70, 8] },
    s_chest: { ...st, a: [[.12, -1, -.1], [-.1, -1, -.05]], b: [[-.1, -.85, -.55], [-.6, -.85, -.55]], cam: [128, 10] },
    s_cross: { ...st, a: [[.1, -1, .1], [0, -1, .2]], b: [[-.8, -.06, .62], [-.95, .02, .3]], oa: [[.1, -1, .1], [0, -1, .2]], help: [.06, [0, -.01, .055]], pole: [1, -1, .2], cam: [-42, 12] },
    s_tri: { ...st, a: [[.1, -1, .1], [0, -1, .2]], m: [[.15, 0, 1], [-.05, .4, 1]], b: [[-.12, 1, -.06], [-.5, -.8, -.5]], oa: [[.1, -1, .1], [0, -1, .2]], help: [.0, [0, .035, -.02]], pole: [0, .3, -1], tall: 1, cam: [150, 10] },
    s_lat: { ...st, a: [[.17, -1, .04], [.1, -1, .15]], m: [[1, .02, .1], [1, .02, .15]], b: [[-.35, 1, 0], [-.7, 1, .02]], oa: [[.65, -.75, -.25], [-.7, -.6, .25]], to: { up: [.42, 1, 0], fwd: [0, 0, 1], pel: [-.04, .94, 0] }, tall: 1, cam: [-28, 8] },
    s_child: { up: Y, fwd: V(0, 0, 1), pel: V(0, .27, -.15), kneel: 1, a: [[.1, -.8, .6], [0, -.75, .7]], b: [[.12, -.36, 1], [0, -.12, 1]], to: { up: [0, -.1, 1], fwd: [0, -1, -.1], pel: [0, .27, -.15] }, cam: [66, 14] },
    s_bi: { ...st, a: [[.1, -1, .1], [0, -1, .2]], b: [[-.22, -.05, 1], [-.28, 0, 1]], oa: [[.1, -1, .1], [0, -1, .2]], help: [.25, [0, -.03, .01]], pole: [1, -1, 0], cam: [48, 8] }
  });

  let scene, cam, ren, root, M = {}, parts = {}, cur, cv, az = 0, el = 0, taz = 0, tel = 0, ready = false;
  const mat = (c, r = .75, m = 0) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: r, metalness: m });
  const mesh = (g, m, p = root) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const lathe = rs => new THREE.LatheGeometry(rs.map(([y, r]) => new THREE.Vector2(r, y)), 24);
  const ball = new Map(), sph = () => ball.get(1) || ball.set(1, new THREE.SphereGeometry(1, 24, 18)).get(1);
  const put = (o, p, d) => { o.position.copy(p); if (d) o.quaternion.setFromUnitVectors(Y, d); };
  const basis = (o, x, y, z) => o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const box = (w, h, d, m, p) => mesh(new THREE.BoxGeometry(w, h, d), m, p);
  const cyl = (r, l, m, p, n = 24) => mesh(new THREE.CylinderGeometry(r, r, l, n), m, p);

  function torso() {
    const S = [[-.12, .1, .07, .08], [-.08, .15, .1, .12], [0, .16, .105, .12], [.1, .143, .1, .092], [.2, .148, .108, .092], [.3, .17, .118, .105], [.4, .182, .118, .11], [.46, .17, .095, .1], [.51, .115, .07, .08], [.55, .06, .055, .06], [.62, .053, .053, .055]];
    const n = 36, p = [], ix = [];
    S.forEach(([h, w, f, b], i) => { for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = v => Math.sign(v) * Math.abs(v) ** .85; p.push(k(c) * w, h, k(s) * (s > 0 ? f : b)); if (i && j) { const q = i * (n + 1) + j; ix.push(q, q - n - 2, q - 1, q, q - n - 1, q - n - 2); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }

  function buildBody() {
    const skin = M.skin, T = parts.torso = new THREE.Group(); root.add(T);
    const mus = (k, x, y, z, a, b, c, rz = 0) => [1, -1].forEach(s => { const o = mesh(sph(), M.mus[k], T); o.position.set(x * s, y, z); o.scale.set(a, b, c); o.rotation.z = rz * s; });
    const t = mesh(torso(), skin, T); t.material = skin; skin.side = THREE.DoubleSide;
    const hd = mesh(sph(), skin, T); hd.scale.set(.078, .108, .094); hd.position.set(0, .692, .018);
    const jaw = mesh(sph(), skin, T); jaw.scale.set(.058, .06, .065); jaw.position.set(0, .632, .035);
    const hair = mesh(sph(), M.black, T); hair.scale.set(.081, .085, .092); hair.position.set(0, .729, 0);
    mus('trap', .085, .475, -.022, .085, .035, .045, -.42);
    const sh = mesh(sph(), M.short, T); sh.scale.set(.172, .12, .132); sh.position.set(0, -.035, -.005);
    mus('pec', .082, .365, .082, .088, .066, .048, .12); mus('upec', .078, .43, .066, .084, .036, .04, .22);
    mus('lat', .118, .25, -.045, .056, .15, .066, -.16); mus('trap', .052, .39, -.082, .055, .115, .038, -.15); mus('low', .035, .13, -.078, .028, .12, .026);
    [.09, .165, .24].forEach(y => mus('core', .034, y, .088, .034, .036, .026));
    parts.side = [1, -1].map(s => {
      const o = { s };
      o.ua = mesh(lathe([[0, .001], [0, .044], [.1, .046], [.22, .037], [UA, .034]]), skin);
      o.fa = mesh(lathe([[0, .034], [.03, .04], [.08, .044], [.16, .035], [.24, .026], [.262, .001]]), M.mus.fore);
      o.el = mesh(sph(), skin); o.el.scale.setScalar(.036);
      o.hand = mesh(sph(), skin); o.hand.scale.set(.034, .042, .046);
      o.bi = mesh(sph(), M.mus.bi); o.tri = mesh(sph(), M.mus.tri);
      o.fd = mesh(sph(), M.mus.fdelt); o.sd = mesh(sph(), M.mus.sdelt); o.rd = mesh(sph(), M.mus.rdelt);
      o.th = mesh(lathe([[0, .001], [0, .085], [.1, .088], [.25, .072], [.4, .053], [TH, .05]]), skin);
      o.cuff = mesh(lathe([[-.04, .001], [-.02, .09], [.1, .098], [.24, .086], [.24, .074]]), M.short);
      o.kn = mesh(sph(), skin); o.kn.scale.setScalar(.053);
      o.sn = mesh(lathe([[0, .05], [.1, .058], [.2, .05], [.34, .033], [SH, .032]]), skin);
      o.ft = mesh(sph(), M.black); o.ft.scale.set(.046, .042, .125);
      return o;
    });
  }
  function plates(g, len, m) { // adjustable dumbbell along Y
    cyl(.012, len, M.black, g); cyl(.018, .13, m || M.steel, g);
    [1, -1].forEach(s => { [[.085, .087], [.116, .078]].forEach(([y, r]) => { const c = cyl(r, .027, M.plate, g, 36); c.position.y = s * y; }); const n = cyl(.023, .016, M.red, g, 8); n.position.y = s * .139; });
  }
  function buildGear() {
    const G = parts.gear = {}, mk = k => (G[k] = new THREE.Group(), root.add(G[k]), G[k]);
    [0, 1].forEach(i => { plates(mk('db' + i), .36); const r = mk('red' + i); cyl(.017, .12, M.red, r); [1, -1].forEach(s => { const h = cyl(.045, .055, M.red, r, 6); h.position.y = s * .075; }); });
    const e = mk('ez'), pts = []; for (let i = 0; i <= 60; i++) { const x = -.48 + i * .016; pts.push(V(x, 0, Math.abs(x) < .4 ? .024 * Math.cos(x / .4 * Math.PI * 2.5) : 0)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, .013, 10), M.black, e);
    [1, -1].forEach(s => { const g = new THREE.Group(); g.position.x = s * .53; e.add(g); plates(g, .36, M.black); const t = cyl(.027, .13, M.black, g); const c = cyl(.022, .035, M.red, e); c.rotation.z = Math.PI / 2; c.position.x = s * .475; });
    e.children.forEach(c => { if (c.isGroup) c.rotation.x = Math.PI / 2; });
    const r = mk('roll'); const bar = parts.rbar = new THREE.Group(); r.add(bar); const b = cyl(.017, .5, M.black, bar); b.rotation.z = Math.PI / 2;
    [1, -1].forEach(s => { const d = cyl(.05, .006, M.black, bar); d.rotation.z = Math.PI / 2; d.position.x = s * .024; const k = cyl(.007, .012, M.steel, bar, 8); k.rotation.z = Math.PI / 2; k.position.set(s * .03, .035, 0); });
    parts.strap = box(.034, 1, .004, M.black, r); parts.rw = new THREE.Group(); r.add(parts.rw);
    [[.1, 0], [.078, .03]].forEach(([q, y]) => { const c = cyl(q, .028, M.plate, parts.rw, 36); c.position.y = y; }); cyl(.026, .064, M.steel, parts.rw).position.y = .015; cyl(.006, .1, M.steel, parts.rw).position.y = .08;
    // bench: hinge at origin, y = pad top
    const B = mk('bench'), pad = (l, p) => { const g = new THREE.Group(); p.add(g); const m = box(.28, .06, l, M.pad, g); m.position.set(0, -.03, -l / 2); [.3, .62].forEach(f => { const q = box(.282, .062, l * .11, M.black, g); q.position.set(0, -.03, -l * f); }); const e = box(.24, .025, l - .06, M.black, g); e.position.set(0, -.07, -l / 2); return g; };
    parts.back = pad(.9, B); const seat = pad(.3, B); seat.rotation.y = Math.PI;
    const foot = z => { const f = cyl(.027, .44, M.black, B); f.rotation.z = Math.PI / 2; f.position.set(0, -.42, z); [1, -1].forEach(s => { const c = cyl(.032, .05, M.plate, B, 12); c.rotation.z = Math.PI / 2; c.position.set(s * .2, -.42, z); }); };
    foot(.24); foot(-.72);
    const beam = (a, b, w = .045) => { const d = b.clone().sub(a), m = box(w, d.length(), w, M.black, B); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.normalize()); return m; };
    beam(V(0, -.42, .24), V(0, -.08, .1)); beam(V(0, -.38, .22), V(0, -.42, -.72)); parts.strut = beam(V(0, 0, 0), V(0, 1, 0), .035);
    const knob = cyl(.022, .05, M.red, B, 10); knob.rotation.z = Math.PI / 2; knob.position.set(.05, -.2, .15);
  }

  function pose(t) {
    const p = P[cur.id], S = parts.side; let up, fwd, pel;
    if (p.push) {
      const sn = .36 - .255 * t, d = V(0, sn, Math.sqrt(1 - sn * sn)); up = d; fwd = V(0, -d.z, d.y); pel = V(0, .12, -1).addScaledVector(d, .87);
    } else if (p.to) { up = p.up.clone().lerp(A(p.to.up).normalize(), t).normalize(); fwd = perp(p.fwd.clone().lerp(A(p.to.fwd).normalize(), t), up).normalize(); pel = p.pel.clone().lerp(A(p.to.pel), t); }
    else { up = p.up; fwd = p.fwd; pel = p.pel; }
    const x = up.clone().cross(fwd).normalize();
    const T = parts.torso; T.position.copy(pel); basis(T, x, up, fwd);
    const hands = [], fd = []; let W; // W = working arm, which the free hand may hold
    [1, 0].forEach(i => { const o = S[i];
      const s = o.s, m = v => { v.x *= s; return v; };
      const work = !p.row || s < 0;
      const sh = pel.clone().addScaledVector(up, .445).addScaledVector(x, s * .188).addScaledVector(fwd, work ? -(p.sh || 0) * (t * 2 - 1) : 0);
      let E, H;
      if (p.push) { H = V(s * p.push, .05, .2); E = ik(sh, H, UA, FA, m(A(p.pole))); }
      else if (!work) { H = V(.2, .485, .5); E = ik(sh, H, UA, FA, V(.6, 0, -1)); }
      else if (p.oa && s > 0) {
        E = sh.clone().addScaledVector(A(p.oa[0]).normalize(), UA); H = E.clone().addScaledVector(A(p.oa[1]).normalize(), FA);
        if (p.help) { const T2 = W.E.clone().addScaledVector(W.f, p.help[0]).add(A(p.help[1])), k = Math.max(0, t * 1.6 - .6); H = H.lerp(T2, k); if (H.distanceTo(sh) > UA + FA) H.sub(sh).setLength(UA + FA - .003).add(sh); E = ik(sh, H, UA, FA, V(.3, -.3, -1).lerp(A(p.pole), k)); }
      }
      else { const k = p.march && s < 0 ? 1 - t : t; E = sh.clone().addScaledVector(m(key(p, 0, k)), UA); H = E.clone().addScaledVector(m(key(p, 1, k)), FA); }
      const u = E.clone().sub(sh).normalize(), f = H.clone().sub(E).normalize(); hands[i] = H; fd[i] = f; if (s < 0) W = { E, f };
      put(o.ua, sh, u); put(o.fa, E, f); put(o.el, E); put(o.hand, H, f);
      let b = perp(f, u); if (b.length() < .05) b = perp(fwd, u); b.normalize();
      const flex = Math.acos(Math.max(-1, Math.min(1, u.dot(f)))) / Math.PI, side = b.clone().cross(u);
      const setM = (q, off, along, r, l) => { q.position.copy(sh).addScaledVector(u, along).addScaledVector(b, off); basis(q, side, b.clone(), u.clone()); q.scale.set(r, r * .95, l); };
      setM(o.bi, .02, .165, .034 + flex * .012, .088 - flex * .014); setM(o.tri, -.021, .15, .038 + (1 - flex) * .006, .1);
      const fr = perp(fwd.clone().add(up), u).normalize(), out = perp(x.clone().multiplyScalar(s).add(up), u).normalize();
      const dl = (q, d, k) => { q.position.copy(sh).addScaledVector(u, .035).addScaledVector(d, k); q.quaternion.setFromUnitVectors(Y, u); q.scale.set(.042, .078, .042); };
      dl(o.fd, fr, .023); dl(o.sd, out, .025); dl(o.rd, fr.clone().negate(), .023);
      // legs
      const hip = pel.clone().addScaledVector(x, s * .088).addScaledVector(up, -.03); let K, An, toe = V(s * .18, -.05, 1).normalize();
      if (p.push) { An = hip.clone().addScaledVector(up, -.86); K = hip.clone().addScaledVector(up, -TH); toe = V(0, -1, .35).normalize(); }
      else if (p.row && s > 0) { K = hip.clone().add(V(.06, -.39, .06)); K.y = .5; An = K.clone().add(V(0, 0, -SH)); toe = V(0, -.35, -1).normalize(); }
      else if (p.kneel) { const dy = hip.y - .075; K = V(hip.x + s * .06, .075, hip.z + Math.sqrt(TH * TH - dy * dy - .0036)); An = V(K.x, .06, K.z - SH); toe = V(0, -.08, -1).normalize(); }
      else if (p.march) { const l = Math.max(0, s > 0 ? 1 - 2 * t : 2 * t - 1); An = V(.12 * s, .08 + .3 * l, .02 + .1 * l); K = ik(hip, An, TH, SH, V(s * .1, 0, 1)); }
      else { An = p.row ? V(-.2, .08, -.12) : V(p.feet[0] * s, p.feet[1], p.feet[2]); K = ik(hip, An, TH, SH, p.bench && p.bench.flip ? V(s * .4, 0, 1) : p.bench && !p.row ? V(s * .35, 1, .6) : V(s * .15, 0, 1)); }
      const td = K.clone().sub(hip).normalize(), sd = An.clone().sub(K).normalize();
      put(o.th, hip, td); put(o.cuff, hip, td); put(o.kn, K); put(o.sn, K, sd);
      o.ft.position.copy(An).addScaledVector(toe, .055).y -= p.push || p.kneel || (p.row && s > 0) ? 0 : .035; o.ft.quaternion.setFromUnitVectors(V(0, 0, 1), toe);
    });
    // gear
    const G = parts.gear, kind = EX[cur.id].gear, mid = hands[0].clone().add(hands[1]).multiplyScalar(.5);
    if (p.bar) { G.ez.position.copy(mid); const z = perp(mixDir(p.ax[0], p.ax[1], t), X).normalize(); if (cur.id === 'skull') z.copy(fd[0]).cross(X).setX(0).normalize(); basis(G.ez, X, z.clone().cross(X), z); }
    else if (p.roll) {
      G.roll.position.copy(mid); parts.rbar.rotation.x = -t * 26; const L = 1.02 - .84 * t; parts.strap.scale.y = L; parts.strap.position.set(0, -L / 2, .045); parts.rw.position.set(0, -L - .13, .045);
      S.forEach((o, i) => o.hand.rotateX(Math.sin(t * 26 + i * Math.PI) * .5));
    } else if (p.two) { const d = fd[0].clone().add(fd[1]).setX(0).normalize(); put(G.db0, mid.addScaledVector(d, .085), d); }
    else if (p.ax) S.forEach((o, i) => { if (p.row && i === 0) return; const d = mixDir(p.ax[0], p.ax[1], t); d.x *= o.s; put(G[(kind === 'red' ? 'red' : 'db') + i], hands[i], perp(d, fd[i]).normalize()); });
    EX[cur.id].main.forEach(m => M.mus[m].emissiveIntensity = .1 + .6 * t);
  }

  function select(id, flip) {
    cur = { id }; const p = P[id], G = parts.gear, k = EX[id].gear; root.scale.x = flip ? -1 : 1;
    Object.values(G).forEach(g => g.visible = false);
    if (p.bar) G.ez.visible = true; else if (p.roll) G.roll.visible = true; else if (p.two) G.db0.visible = true; else if (p.row) G.db1.visible = true;
    else if (p.ax) ['0', '1'].forEach(i => G[(k === 'red' ? 'red' : 'db') + i].visible = true);
    if (p.bench) {
      const b = p.bench, B = G.bench; B.visible = true; B.position.set(b.x || 0, .45, b.z || 0); B.rotation.y = b.flip ? Math.PI : 0; parts.back.rotation.x = deg(b.g);
      const r = deg(b.g), top = V(0, .5 * Math.sin(r) - .08 * Math.cos(r), -.5 * Math.cos(r) - .08 * Math.sin(r)), bot = V(0, -.4, b.g ? -.45 : -.66), d = top.clone().sub(bot);
      parts.strut.scale.y = d.length(); parts.strut.position.copy(bot).addScaledVector(d, .5); parts.strut.quaternion.setFromUnitVectors(Y, d.normalize());
    }
    Object.keys(M.mus).forEach(m => { M.mus[m].color.set(EX[id].main.includes(m) ? '#dd1f1a' : EX[id].help.includes(m) ? '#e8907b' : M.base).convertSRGBToLinear(); M.mus[m].emissive.set(EX[id].main.includes(m) ? '#5a0402' : '#000'); });
    view('def'); az = taz; el = tel;
  }
  function view(v) { const [a, e] = P[cur.id].cam; const f = v === 'def' ? (root.scale.x < 0 ? -a : a) : { side: 90, front: 8, back: 172 }[v]; taz = f; tel = v === 'def' ? e : 10; }
  function render(t) {
    pose(t); az += (taz - az) * .16; el += (tel - el) * .16;
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const pr = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) { ren.setPixelRatio(pr); ren.setSize(w, h, false); }
    const p = P[cur.id], low = p.push, floor = p.bench && cur.id !== 'ohp' && cur.id !== 'ohtri';
    const c = p.kneel ? V(0, .48, .25) : p.tall ? V(0, 1.05, .05) : low ? V(0, .38, -.35) : p.row ? V(.05, .68, .1) : floor ? V(0, .66, p.bench.flip ? .12 : -.2) : cur.id === 'ohp' || cur.id === 'ohtri' ? V(0, .84, .1) : V(0, .9, .1);
    c.x *= root.scale.x; c.y -= .1; const need = p.kneel ? [1.7, 1.2] : p.tall ? [1.7, 2.3] : low ? [2.1, 1.3] : floor || p.row ? [1.85, 1.6] : cur.id === 'ohp' || cur.id === 'ohtri' ? [1.5, 1.95] : [1.7, 1.9];
    cam.aspect = w / h; const k = Math.tan(deg(cam.fov / 2)), D = Math.max(need[1] / 2 / k, need[0] / 2 / k / cam.aspect) * 1.07 + .35, a = deg(az), e = deg(el);
    cam.position.set(c.x + D * Math.sin(a) * Math.cos(e), Math.max(.12, c.y + D * Math.sin(e)), c.z + D * Math.cos(a) * Math.cos(e)); cam.lookAt(c); cam.updateProjectionMatrix(); ren.render(scene, cam);
  }
  function init(canvas) {
    cv = canvas; ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); ren.outputEncoding = THREE.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 30); root = new THREE.Group(); scene.add(root);
    scene.add(new THREE.HemisphereLight('#fff7ea', '#6b6259', .8)); const L = new THREE.DirectionalLight('#fff', 1.15); L.position.set(2.2, 4, 2.4); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); Object.assign(L.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 9 }); L.shadow.bias = -.0006; L.shadow.normalBias = .02; scene.add(L);
    const L2 = new THREE.DirectionalLight('#fff', .35); L2.position.set(-3, 2, -3); scene.add(L2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: .28 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
    M.base = '#a9a39b'; M.skin = mat('#b4aea6'); M.black = mat('#1d1c1b', .6); M.plate = mat('#2b2a29', .85); M.short = mat('#34312e', .9); M.red = mat('#d6231c', .4); M.steel = mat('#8f8f8f', .35, .5); M.pad = mat('#6d6e72', .7);
    M.mus = {}; Object.keys(MUSCLES).forEach(k => M.mus[k] = mat(M.base, .7)); 
    buildBody(); buildGear();
    let d = null; cv.addEventListener('pointerdown', e => { d = [e.clientX, e.clientY, taz, tel]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (d) { taz = d[2] - (e.clientX - d[0]) * .5; az = taz; if (e.pointerType === 'mouse') { tel = Math.max(-2, Math.min(70, d[3] + (e.clientY - d[1]) * .3)); el = tel; } } });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => d = null)); ready = true;
  }
  window.Coach = { init, select, render, view, get ready() { return ready; } };
})();
