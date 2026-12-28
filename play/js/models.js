// Crumbybara: every character, item and hat. All original shapes, built with Geo.
// Geometry is cached per model, so spawning many customers costs nothing.
const Models = (() => {
  const T = THREE, PI = Math.PI;
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const cache = {};
  const geom = (key, fn) => cache[key] || (cache[key] = (() => { const b = Geo.b(); fn(b); return b.geometry(); })());
  const mesh = (key, fn) => { const m = new T.Mesh(geom(key, fn), Geo.mat); m.castShadow = true; m.receiveShadow = true; return m; };
  const at = (parent, child, x = 0, y = 0, z = 0) => { child.position.set(x, y, z); parent.add(child); return child; };

  // ---------- extra primitives (cheaper or smoother than the kit's) ----------
  // Soft tube along +z. Sections: [z, yCentre, width, height, squareness top, squareness bottom].
  function loft(secs, seg = 14) {
    const P = [], I = [], n = secs.length;
    for (const [z, y, w, h, nt = 2.3, nb = nt] of secs) for (let j = 0; j < seg; j++) {
      const a = (j + 0.5) / seg * PI * 2, c = Math.cos(a), s = Math.sin(a), k = 2 / (s > 0 ? nt : nb);
      P.push(Math.sign(c) * Math.pow(Math.abs(c), k) * w / 2, y + Math.sign(s) * Math.pow(Math.abs(s), k) * h / 2, z);
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b = i * seg + (j + 1) % seg; I.push(a, b, a + seg, b, b + seg, a + seg);
    }
    const s0 = P.length / 3; P.push(0, secs[0][1], secs[0][0], 0, secs[n - 1][1], secs[n - 1][0]);
    for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; I.push(s0, k, j, s0 + 1, (n - 1) * seg + j, (n - 1) * seg + k); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  // One smooth loft split into coloured bands; ends[i] = section where band i stops.
  function bands(b, secs, seg, ends, colors, o) {
    const g = loft(secs, seg).toNonIndexed(), P = g.attributes.position.array, N = g.attributes.normal.array, k = seg * 18, all = (secs.length - 1) * k;
    colors.forEach((c, i) => {
      const from = i ? ends[i - 1] * k : 0, to = i === colors.length - 1 ? all + seg * 18 : ends[i] * k, h = new T.BufferGeometry();
      h.setAttribute('position', new T.BufferAttribute(P.slice(from, to), 3)); h.setAttribute('normal', new T.BufferAttribute(N.slice(from, to), 3)); b.add(h, c, o);
    });
  }
  // Soft box, 108 triangles.
  function soft(w, h, d, r = 0.05) {
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, nn = g.attributes.normal, v = new T.Vector3(), k = 0.42;
    for (let i = 0; i < p.count; i++) {
      const a = [p.getX(i), p.getY(i), p.getZ(i)], H = [w / 2, h / 2, d / 2];
      const edge = a.filter(t => Math.abs(t) > 0.9).length;
      const q = a.map((t, x) => Math.sign(t) * (Math.abs(t) > 0.9 ? H[x] - (edge > 1 ? r * k * (edge - 1) * 0.6 : 0) : H[x] - r));
      p.setXYZ(i, q[0], q[1], q[2]);
      v.set(...a.map(t => Math.abs(t) > 0.9 ? Math.sign(t) : 0)).normalize(); nn.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  const lathe = (pts, seg = 16) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  const caps = (r, len, seg = 8) => new T.CapsuleGeometry(r, len, 3, seg);
  const torus = (r, t, a = 6, b = 16, arc) => new T.TorusGeometry(r, t, a, b, arc);
  const tube = (pts, r, n = 10, m = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, m, false);
  // Flat star prism lying in x/z, soft top edge.
  function star(R, r, h, points = 5, top = 0.86) {
    const P = [], I = [], N = points * 2, ring = (k, y) => { for (let i = 0; i < N; i++) { const a = i / N * PI * 2, q = (i % 2 ? r : R) * k; P.push(Math.sin(a) * q, y, Math.cos(a) * q); } };
    ring(top, 0); ring(1, h * 0.25); ring(1, h * 0.75); ring(top, h); P.push(0, 0, 0, 0, h * 1.12, 0);
    for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N; I.push(a, b, a + N, b, b + N, a + N); }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; I.push(4 * N, j, i, 4 * N + 1, 3 * N + i, 3 * N + j); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
  }
  const leaf = (b, len, color, o) => b.ball(len / 2, color, Object.assign({ seg: 6, sx: 1, sy: 0.16, sz: 0.5 }, o));

  // ---------- items: [stack height, build] ----------
  const CRUST = '#e39a3f', CREAM = '#fff6e4', LEAF = '#4fae4c';
  const bundle = (b, xs, r, len, color, end, extra) => xs.forEach(([y, z], i) => {
    b.cyl(r, r, len, Array.isArray(color) ? color[i % color.length] : color, { y, z, rz: PI / 2, seg: 8 });
    for (const s of [-1, 1]) b.add(new T.CircleGeometry(r * 0.72, 7), end, { x: s * (len / 2 + 0.003), y, z, ry: s * PI / 2 });
    if (extra) extra(y, z, i);
  });
  const crust = (b, r, h, color) => { // fluted pie shell
    b.cyl(r, r * 0.78, h, color, { y: h / 2, seg: 16 });
    b.add(torus(r * 0.96, 0.04, 5, 16), color, { y: h, rx: PI / 2 });
  };
  const ITEMS = {
    wheat: [0.22, b => {
      [[0.06, -0.12], [0.06, 0], [0.06, 0.12], [0.15, -0.06], [0.15, 0.06]].forEach(([y, z], i) => {
        const spread = z * 1.25;
        b.cyl(0.022, 0.022, 0.3, '#e0b040', { x: -0.12, y, z, rz: PI / 2, seg: 5 });
        for (let k = 0; k < 4; k++) b.cone(0.07 - k * 0.008, 0.12, k % 2 ? '#ffd45c' : '#f2b631', { x: 0.05 + k * 0.062, y, z: z + (spread - z) * k * 0.5, rz: -PI / 2, seg: 6 });
      });
      b.add(soft(0.07, 0.22, 0.34, 0.06), '#e8574f', { x: -0.08, y: 0.108 });
    }],
    berry: [0.3, b => {
      b.add(soft(0.48, 0.17, 0.48, 0.05), '#5fc2b8', { y: 0.085 });
      b.add(soft(0.5, 0.045, 0.5, 0.02), '#e9fffb', { y: 0.165 });
      [[-0.12, -0.12, 0], [0.12, -0.12, 1], [-0.12, 0.12, 1], [0.12, 0.12, 0]].forEach(([x, z, blue]) => {
        if (blue) for (const k of [-1, 1]) b.ball(0.072, k > 0 ? '#4a5fd0' : '#6a4fc0', { x: x + k * 0.045, y: 0.225, z: z + k * 0.04, seg: 7 });
        else { b.cone(0.115, 0.23, '#ee3d5b', { x, y: 0.235, z, rx: 1.25, ry: x * 3, seg: 8 }); b.ball(0.1, '#ee3d5b', { x, y: 0.24, z: z - 0.05, seg: 7 }); b.cone(0.085, 0.05, LEAF, { x, y: 0.31, z: z - 0.11, rx: -0.6, seg: 5 }); }
      });
    }],
    egg: [0.28, b => {
      b.add(soft(0.5, 0.13, 0.5, 0.05), '#a99bc9', { y: 0.065 });
      [[-0.115, -0.115, '#fff3df'], [0.115, -0.115, '#f3c08f'], [-0.115, 0.115, '#f3c08f'], [0.115, 0.115, '#fff3df']].forEach(([x, z, c]) => b.ball(0.105, c, { x, y: 0.19, z, seg: 9, sx: 1, sy: 1.28, sz: 1 }));
    }],
    rice: [0.3, b => { // a wooden measure heaped with grain
      b.add(soft(0.48, 0.2, 0.48, 0.03), '#d89a5a', { y: 0.1 });
      b.add(soft(0.5, 0.05, 0.5, 0.02), '#b87840', { y: 0.05 });
      b.ball(0.215, '#fffdf6', { y: 0.19, seg: 12, sx: 1, sy: 0.55, sz: 1 });
      [[0.05, 0.3, 0.05, 0.4], [-0.09, 0.285, 0.03, 1.6], [0.02, 0.29, -0.1, 2.5], [0.13, 0.25, -0.05, 0.9], [-0.05, 0.27, 0.14, 2]].forEach(([x, y, z, ry]) => b.ball(0.034, '#eee2c6', { x, y, z, ry, seg: 5, sx: 1.5, sy: 0.7, sz: 0.7 }));
    }],
    yuzu: [0.36, b => {
      b.ball(0.24, '#ffcf1f', { y: 0.19, seg: 14, sx: 1.04, sy: 0.8, sz: 1.04 });
      b.cyl(0.05, 0.09, 0.05, '#f0b810', { y: 0.375, seg: 8 }); b.cyl(0.02, 0.025, 0.06, '#6f8a35', { y: 0.41, seg: 5 });
      leaf(b, 0.24, '#3f9d4a', { x: 0.12, y: 0.42, z: 0.03, rz: 0.15, ry: -0.3 });
    }],
    tea: [0.26, b => {
      b.cyl(0.26, 0.2, 0.13, '#d9a662', { y: 0.065, seg: 14 }); b.add(torus(0.25, 0.024, 5, 14), '#b47c3e', { y: 0.13, rx: PI / 2 });
      b.ball(0.2, '#3c8f45', { y: 0.12, seg: 8, sx: 1, sy: 0.45, sz: 1 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; leaf(b, 0.23, i % 2 ? '#58b551' : '#86cf5c', { x: Math.cos(a) * 0.12, y: 0.21, z: Math.sin(a) * 0.12, ry: -a, rz: 0.35 }); }
      leaf(b, 0.2, '#b4e36f', { x: 0.02, y: 0.27, rz: 0.9 }); leaf(b, 0.2, '#b4e36f', { x: -0.03, y: 0.27, rz: 2.2, ry: 0.5 });
    }],
    honey: [0.4, b => {
      b.add(lathe([[0, 0], [0.19, 0], [0.235, 0.05], [0.235, 0.22], [0.17, 0.3], [0, 0.3]], 14), '#ffa81c');
      b.cyl(0.19, 0.185, 0.07, '#fff3d6', { y: 0.32, seg: 14 }); b.cyl(0.15, 0.19, 0.05, '#e8574f', { y: 0.375, seg: 14 });
      b.add(soft(0.2, 0.13, 0.03, 0.02), '#fff6e4', { y: 0.14, z: 0.228 }); b.ball(0.045, '#e58a12', { y: 0.14, z: 0.245, seg: 6, sx: 1.2, sy: 0.9, sz: 0.3 });
    }],
    cocoa: [0.3, b => {
      const pod = loft([[-0.27, 0, 0.05, 0.05], [-0.2, 0, 0.2, 0.18], [-0.06, 0, 0.31, 0.28], [0.08, 0, 0.3, 0.27], [0.2, 0, 0.17, 0.16], [0.27, 0, 0.04, 0.04]], 10);
      b.add(pod, '#b5482a', { y: 0.14, ry: PI / 2 });
      for (const a of [-0.9, -0.3, 0.3, 0.9]) b.add(torus(0.21, 0.02, 4, 8, PI * 0.72), '#e2793a', { x: 0.005, y: 0.0 + Math.cos(a) * 0.045 + 0.02, z: Math.sin(a) * 0.09, rz: PI * 0.14, rx: a * 0.75, sx: 1.05, sy: 1.08, sz: 1 });
      b.cyl(0.025, 0.025, 0.07, '#7d5a30', { x: -0.27, y: 0.14, rz: PI / 2, seg: 5 });
      b.ball(0.06, '#6a3a24', { x: 0.16, y: 0.045, z: 0.2, seg: 6, sx: 1.3, sy: 0.8, sz: 0.9 }); b.ball(0.06, '#7d4830', { x: 0.03, y: 0.045, z: 0.21, seg: 6, sx: 1.3, sy: 0.8, sz: 0.9, ry: 0.6 });
    }],
    milk: [0.44, b => {
      b.add(lathe([[0, 0], [0.17, 0], [0.2, 0.03], [0.2, 0.22], [0.11, 0.33], [0.11, 0.38], [0, 0.38]], 14), '#ffffff');
      b.cyl(0.125, 0.125, 0.07, '#3f8fe0', { y: 0.4, seg: 12 }); b.cyl(0.206, 0.206, 0.1, '#7cc4f5', { y: 0.13, seg: 14 });
      b.ball(0.05, '#ffffff', { y: 0.13, z: 0.2, seg: 7, sx: 1, sy: 1, sz: 0.3 });
    }],
    cinnamon: [0.24, b => {
      bundle(b, [[0.065, -0.14], [0.065, 0], [0.065, 0.14], [0.175, -0.07], [0.175, 0.07]], 0.066, 0.5, ['#a9562a', '#c06a35', '#b25f2f'], '#6e3216');
      b.add(soft(0.07, 0.25, 0.42, 0.08), '#fff0cf', { y: 0.122 }); b.ball(0.05, '#e8574f', { y: 0.25, seg: 6, sx: 1, sy: 0.6, sz: 1 });
    }],
    sugar: [0.24, b => {
      bundle(b, [[0.07, -0.13], [0.07, 0.02], [0.07, 0.16], [0.18, -0.05], [0.18, 0.1]], 0.066, 0.5, ['#9ccf4a', '#b9dc5c', '#86bf45'], '#fff8d8',
        (y, z, i) => { for (const x of [-0.13 + i * 0.02, 0.1 + i * 0.02]) b.add(new T.CylinderGeometry(0.076, 0.076, 0.025, 7, 1, true), '#5f9a35', { x, y, z, rz: PI / 2 }); });
      leaf(b, 0.26, '#4fae4c', { x: -0.14, y: 0.26, z: 0.02, rz: -0.25, ry: 0.4 });
    }],
    coconut: [0.3, b => {
      b.add(lathe([[0, 0], [0.12, 0.01], [0.22, 0.09], [0.26, 0.2], [0.25, 0.27], [0.205, 0.275]], 16), '#8a5430');
      b.add(lathe([[0.245, 0.27], [0.19, 0.285], [0.15, 0.2], [0, 0.16]], 16), '#ffffff');
      b.cyl(0.155, 0.155, 0.01, '#cfeef0', { y: 0.215, seg: 14 });
    }],
    mango: [0.32, b => {
      const M = [[-0.25, 0.01, 0.08, 0.08], [-0.2, 0, 0.24, 0.2], [-0.12, 0, 0.345, 0.27], [-0.04, 0, 0.385, 0.3], [0.04, 0, 0.38, 0.3], [0.12, -0.005, 0.32, 0.25], [0.2, -0.02, 0.22, 0.18], [0.26, -0.03, 0.07, 0.06]];
      bands(b, M, 12, [2, 3, 5], ['#f4603a', '#fb8430', '#ffa326', '#ffb82c'], { y: 0.15, ry: PI / 2 });
      b.cyl(0.02, 0.025, 0.07, '#6d5a2a', { x: -0.25, y: 0.2, rz: 0.8, seg: 5 }); leaf(b, 0.26, LEAF, { x: -0.13, y: 0.32, z: -0.03, rz: 0.2, ry: 0.5 });
    }],
    starfruit: [0.24, b => {
      b.add(star(0.29, 0.15, 0.22, 5, 0.88), '#e9d61f'); b.add(star(0.2, 0.1, 0.02, 5, 0.95), '#fff48a', { y: 0.215 });
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.ball(0.022, '#8a6a20', { x: Math.sin(a) * 0.07, y: 0.243, z: Math.cos(a) * 0.07, seg: 5, sx: 0.7, sy: 0.5, sz: 1.3, ry: a }); }
    }],
    bread: [0.28, b => {
      b.add(loft([[-0.27, 0.1, 0.18, 0.14], [-0.22, 0.125, 0.32, 0.23, 2.2, 5], [-0.08, 0.14, 0.4, 0.28, 2.2, 5], [0.08, 0.14, 0.4, 0.28, 2.2, 5], [0.22, 0.125, 0.32, 0.23, 2.2, 5], [0.27, 0.1, 0.18, 0.14]], 14), '#e0903a', { ry: PI / 2 });
      for (const x of [-0.13, 0, 0.13]) b.ball(0.13, '#ffe0a0', { x, y: x ? 0.245 : 0.265, ry: 0.5, seg: 7, sx: 0.28, sy: 0.24, sz: 1 });
    }],
    tart: [0.28, b => {
      crust(b, 0.24, 0.13, '#eaa550'); b.cyl(0.215, 0.215, 0.03, '#fff0cc', { y: 0.14, seg: 14 });
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; b.ball(0.072, i % 2 ? '#5a55c9' : '#ee3d5b', { x: Math.cos(a) * 0.135, y: 0.195, z: Math.sin(a) * 0.135, seg: 7 }); }
      b.ball(0.08, '#ee3d5b', { y: 0.215, seg: 7 }); leaf(b, 0.13, LEAF, { x: 0.05, y: 0.29, rz: 0.4 });
    }],
    cupcake: [0.42, b => {
      b.add(lathe([[0, 0], [0.15, 0], [0.205, 0.17], [0, 0.17]], 12), '#4fb8ad');
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.add(new T.BoxGeometry(0.035, 0.165, 0.02), '#d8fff8', { x: Math.sin(a) * 0.182, y: 0.086, z: Math.cos(a) * 0.182, ry: a, rx: 0.3 }); }
      b.add(lathe([[0.2, 0.15], [0.25, 0.19], [0.24, 0.235], [0.18, 0.255], [0.19, 0.29], [0.165, 0.325], [0.105, 0.34], [0.1, 0.375], [0, 0.42]], 14), '#ff9fc0');
      b.ball(0.06, '#e8313f', { y: 0.43, seg: 8 });
    }],
    mochi: [0.26, b => {
      leaf(b, 0.56, '#4c9f4f', { y: 0.02, sy: 0.07, sz: 0.85, seg: 8 });
      [[-0.115, 0.08, '#ffb3cb'], [0.12, 0.08, '#fffaf0'], [0.0, -0.115, '#b7dd86']].forEach(([x, z, c]) => b.ball(0.13, c, { x, y: 0.125, z, seg: 11, sx: 1, sy: 0.84, sz: 1 }));
      b.ball(0.035, '#e8574f', { x: 0.12, y: 0.232, z: 0.08, seg: 6, sx: 1, sy: 0.4, sz: 1 });
    }],
    yuzucake: [0.3, b => {
      b.cyl(0.24, 0.24, 0.2, '#ffd873', { y: 0.1, seg: 16 }); b.cyl(0.243, 0.243, 0.035, CREAM, { y: 0.1, seg: 16 });
      b.add(lathe([[0.25, 0.17], [0.255, 0.21], [0.22, 0.235], [0, 0.24]], 16), '#fffdf2');
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.3; b.ball(0.036, '#fffdf2', { x: Math.cos(a) * 0.236, y: 0.16 - (i % 2) * 0.02, z: Math.sin(a) * 0.236, seg: 5, sx: 0.8, sy: 1.6, sz: 0.8 }); }
      b.cyl(0.14, 0.14, 0.035, '#f5b400', { y: 0.258, seg: 14 }); b.cyl(0.12, 0.12, 0.01, '#fff3a8', { y: 0.278, seg: 14 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.cone(0.05, 0.1, '#ffc928', { x: Math.cos(a) * 0.062, y: 0.281, z: Math.sin(a) * 0.062, rz: PI / 2, ry: -a, seg: 4, sx: 0.25, sy: 0.9, sz: 0.9 }); }
    }],
    matcha: [0.34, b => {
      b.cyl(0.175, 0.175, 0.5, '#7cb342', { y: 0.172, rx: PI / 2, seg: 18 });
      for (const s of [-1, 1]) {
        b.cyl(0.15, 0.15, 0.01, '#fffbea', { y: 0.172, z: s * 0.252, rx: PI / 2, seg: 16 });
        const pts = []; for (let i = 0; i <= 8; i++) { const a = i * 0.85, r = 0.02 + i * 0.0125; pts.push([Math.cos(a) * r, 0.172 + Math.sin(a) * r, s * 0.256]); }
        if (s > 0) b.add(tube(pts, 0.017, 18, 4), '#5f9a2e');
      }
      b.add(soft(0.12, 0.03, 0.46, 0.015), '#5f9a2e', { y: 0.345 });
      for (const z of [-0.14, 0, 0.14]) b.ball(0.045, '#fffbea', { y: 0.365, z, seg: 6, sx: 1, sy: 0.7, sz: 1 });
    }],
    castella: [0.26, b => {
      b.add(soft(0.52, 0.2, 0.36, 0.03), '#ffd25a', { y: 0.12 }); b.add(soft(0.53, 0.05, 0.37, 0.02), '#9a5222', { y: 0.225 }); b.add(soft(0.53, 0.035, 0.37, 0.015), '#c57a32', { y: 0.018 });
      b.cyl(0.1, 0.1, 0.02, '#ffb327', { y: 0.255, seg: 6 }); b.add(caps(0.028, 0.08, 6), '#ffb327', { x: 0.05, y: 0.19, z: 0.185 }); b.add(caps(0.028, 0.03, 6), '#ffb327', { x: -0.02, y: 0.21, z: 0.185 });
    }],
    hotcocoa: [0.33, b => {
      b.add(lathe([[0, 0], [0.16, 0], [0.19, 0.04], [0.2, 0.3], [0.17, 0.3], [0.165, 0.26]], 14), '#e8574f', { x: -0.03 });
      b.cyl(0.203, 0.2, 0.06, '#fff3dc', { x: -0.03, y: 0.15, seg: 14 }); b.cyl(0.17, 0.17, 0.01, '#5d3320', { x: -0.03, y: 0.27, seg: 14 });
      b.add(torus(0.085, 0.032, 5, 7, PI), '#e8574f', { x: 0.16, y: 0.16, rz: -PI / 2 });
      [[-0.09, 0.05, 0.3], [0.05, 0.04, 1], [-0.03, -0.07, 0.1]].forEach(([x, z, ry], i) => b.add(soft(0.105, 0.09, 0.105, 0.04), i === 1 ? '#ffd3e0' : '#ffffff', { x: x - 0.01, y: 0.31, z, ry }));
    }],
    cinnaroll: [0.25, b => {
      b.cyl(0.24, 0.23, 0.18, '#d98d45', { y: 0.09, seg: 18 }); b.cyl(0.225, 0.24, 0.03, '#8a4a22', { y: 0.19, seg: 18 });
      const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * PI * 4.4, r = 0.015 + i / 20 * 0.2; pts.push([Math.cos(a) * r, 0.2 + (1 - i / 20) * 0.035, Math.sin(a) * r]); }
      b.add(tube(pts, 0.032, 30, 5), '#f3b469');
      [[0.1, 0.12], [-0.14, 0.02], [0.03, -0.13], [0, 0.02]].forEach(([x, z], i) => b.ball(0.07, '#fffaf0', { x, y: 0.225 + (i === 3 ? 0.03 : 0), z, seg: 6, sx: 1.2, sy: 0.4, sz: 0.8, ry: i }));
    }],
    brownie: [0.26, b => {
      b.add(soft(0.46, 0.2, 0.46, 0.04), '#5a2f1d', { y: 0.1 }); b.add(soft(0.47, 0.045, 0.47, 0.02), '#7d4529', { y: 0.2 });
      for (const [x, l] of [[-0.13, 0.4], [0, 0.44], [0.13, 0.4]]) b.add(new T.CylinderGeometry(0.024, 0.024, l, 6), '#ffc2d4', { x, y: 0.222, rx: PI / 2, rz: 0.35 });
      [[-0.07, 0.1], [0.1, -0.08], [0.12, 0.14], [-0.14, -0.1]].forEach(([x, z], i) => b.add(new T.BoxGeometry(0.08, 0.07, 0.08), i % 2 ? '#3a1c10' : '#ffe9c4', { x, y: 0.24, z, ry: i }));
    }],
    cheesecake: [0.32, b => { // a fat slice, tip toward the viewer
      const wedge = (h, k) => { const s = new T.Shape(); s.moveTo(0, -0.27 * k); s.lineTo(0.23 * k, 0.18 * k); s.quadraticCurveTo(0, 0.31 * k, -0.23 * k, 0.18 * k); s.closePath(); return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); };
      const o = y => ({ y, rx: -PI / 2, ry: 0 });
      b.add(wedge(0.06, 1.03), '#c98242', o(0)); b.add(wedge(0.15, 1), '#fff1c4', o(0.06)); b.add(wedge(0.045, 1.04), '#ffffff', o(0.205));
      b.ball(0.085, '#ffffff', { y: 0.27, z: -0.1, seg: 9, sx: 1.2, sy: 0.7, sz: 1.2 }); b.ball(0.055, '#4e6fe0', { y: 0.34, z: -0.1, seg: 8 });
      b.ball(0.032, '#4e6fe0', { x: 0.03, y: 0.26, z: 0.07, seg: 6 }); b.ball(0.032, '#cfe6ff', { x: -0.03, y: 0.255, z: 0.01, seg: 6 });
    }],
    donut: [0.22, b => {
      b.add(torus(0.17, 0.095, 8, 16), '#e6a04c', { y: 0.095, rx: PI / 2 });
      b.add(torus(0.17, 0.1, 7, 16), '#8b6be0', { y: 0.122, rx: PI / 2, sx: 1, sy: 1, sz: 0.88 });
      for (let i = 0; i < 9; i++) { const a = i * 0.698, r = 0.17 + (i % 3 - 1) * 0.045; b.add(new T.BoxGeometry(0.055, 0.022, 0.022), ['#ffe066', '#ffffff', '#ff9fc0'][i % 3], { x: Math.cos(a) * r, y: 0.212 - Math.abs(i % 3 - 1) * 0.012, z: Math.sin(a) * r, ry: i * 1.3 }); }
    }],
    macaroon: [0.32, b => {
      b.cyl(0.235, 0.22, 0.09, '#5a2f1d', { y: 0.045, seg: 14 });
      const g = new T.IcosahedronGeometry(0.235, 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 61 + y * 47) * Math.cos(z * 53 + y * 31); p.setXYZ(i, x * k, y * k, z * k); }
      g.computeVertexNormals(); b.add(g, '#ffe3ae', { y: 0.17, sx: 1, sy: 0.72, sz: 1 });
      for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.03 + i * 0.017; b.add(new T.BoxGeometry(0.075, 0.02, 0.024), i % 3 ? '#ffffff' : '#f0a94e', { x: Math.cos(a) * r, y: 0.17 + Math.sqrt(1 - (r / 0.24) ** 2) * 0.175, z: Math.sin(a) * r, ry: i, rz: 0.3 }); }
    }],
    mangopie: [0.25, b => {
      crust(b, 0.245, 0.15, CRUST); b.cyl(0.215, 0.215, 0.03, '#ff9d1c', { y: 0.16, seg: 16 });
      for (const x of [-0.11, 0, 0.11]) { const l = x ? 0.36 : 0.44; b.add(new T.BoxGeometry(0.055, 0.03, l), '#f6c36c', { x, y: 0.185 }); b.add(new T.BoxGeometry(l, 0.03, 0.055), '#ffd287', { z: x, y: 0.2 }); }
      b.ball(0.05, '#ffcf3f', { y: 0.23, seg: 6, sx: 1, sy: 0.6, sz: 1 });
    }],
    starcake: [0.44, b => {
      b.cyl(0.25, 0.25, 0.17, '#4a4fb8', { y: 0.085, seg: 18 }); b.cyl(0.255, 0.255, 0.035, '#fff0cf', { y: 0.17, seg: 18 });
      b.cyl(0.17, 0.17, 0.13, '#7a66d8', { y: 0.245, seg: 16 }); b.cyl(0.175, 0.175, 0.03, '#fff0cf', { y: 0.315, seg: 16 });
      b.add(star(0.13, 0.06, 0.06, 5), '#ffcf2e', { y: 0.4, rx: 0.95, z: 0.03 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.26; b.ball(0.03, i % 2 ? '#ffe066' : '#ffffff', { x: Math.cos(a) * 0.245, y: 0.085 + (i % 3 - 1) * 0.025, z: Math.sin(a) * 0.245, seg: 5 }); }
    }],
    coin: [0.12, b => {
      b.cyl(0.25, 0.25, 0.1, '#f0a818', { y: 0.05, seg: 20 }); b.add(torus(0.215, 0.03, 5, 20), '#ffd23f', { y: 0.098, rx: PI / 2 }); b.cyl(0.2, 0.2, 0.01, '#ffc42b', { y: 0.103, seg: 18 });
      // embossed loaf
      b.ball(0.12, '#fff0a0', { y: 0.108, seg: 10, sx: 1, sy: 0.18, sz: 0.68 }); for (const x of [-0.045, 0.045]) b.add(new T.BoxGeometry(0.022, 0.012, 0.09), '#e39a14', { x, y: 0.128, ry: 0.4 });
    }],
  };
  const item = name => { const d = ITEMS[name]; if (!d) throw new Error('Models.item: ' + name); return geom('item_' + name, d[1]); };
  const itemH = name => (ITEMS[name] || [0.3])[0];

  // ---------- hats: origin = top of the head, head is about 0.5 wide ----------
  const HATS = {
    toque: b => {
      b.cyl(0.17, 0.165, 0.15, '#ffffff', { y: 0.06, seg: 18 }); b.cyl(0.174, 0.17, 0.045, '#e8574f', { y: 0.025, seg: 18 });
      b.ball(0.17, '#ffffff', { y: 0.21, seg: 12, sx: 1.1, sy: 0.8, sz: 1.1 });
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.3; b.ball(0.11, '#fffdf8', { x: Math.cos(a) * 0.13, y: 0.2, z: Math.sin(a) * 0.13, seg: 10 }); }
    },
    yuzu: b => {
      b.ball(0.18, '#ffcf1f', { y: 0.12, seg: 16, sx: 1.05, sy: 0.82, sz: 1.05 }); b.cyl(0.035, 0.06, 0.04, '#eeb30e', { y: 0.265, seg: 8 });
      b.cyl(0.015, 0.02, 0.06, '#6f8a35', { y: 0.29, seg: 5 }); leaf(b, 0.22, '#3f9d4a', { x: 0.11, y: 0.31, rz: 0.2, ry: -0.3, seg: 8 });
    },
    sprout: b => {
      b.ball(0.09, '#8a5a35', { y: 0, seg: 10, sx: 1.2, sy: 0.5, sz: 1.2 }); b.add(tube([[0, 0, 0], [0.01, 0.12, 0], [-0.01, 0.24, 0]], 0.022, 6, 6), '#79c44d');
      leaf(b, 0.27, '#5cbf4a', { x: 0.13, y: 0.29, rz: 0.4, seg: 10, sy: 0.18, sz: 0.62 }); leaf(b, 0.23, '#8fdc5f', { x: -0.12, y: 0.28, rz: -0.45, seg: 10, sy: 0.18, sz: 0.62 });
    },
    beret: b => {
      b.cyl(0.155, 0.15, 0.06, '#8f1f45', { y: 0.015, seg: 16 }); b.ball(0.235, '#d6336c', { x: 0.05, y: 0.085, seg: 16, rz: -0.18, sx: 1, sy: 0.4, sz: 1 });
      b.cyl(0.015, 0.02, 0.07, '#3f9d4a', { x: 0.06, y: 0.2, seg: 6 }); leaf(b, 0.13, LEAF, { x: 0.11, y: 0.2, rz: 0.1 }); leaf(b, 0.13, LEAF, { x: 0, y: 0.2, z: 0.03, rz: -0.2 });
      for (const [x, z] of [[0.13, 0.12], [-0.05, 0.13], [0.03, 0.19], [0.17, -0.03], [-0.07, -0.06]]) b.ball(0.016, '#ffe08a', { x, y: 0.165 - Math.hypot(x - 0.05, z) * 0.2, z, seg: 5 });
    },
    bow: b => {
      for (const s of [-1, 1]) {
        b.add(loft([[0, 0, 0.06, 0.08], [0.08, 0, 0.1, 0.18], [0.2, 0, 0.13, 0.29], [0.27, 0, 0.1, 0.25], [0.29, 0, 0.03, 0.14]], 12), '#ff5f8f', { y: 0.1, ry: s * PI / 2, rz: s * 0.12 });
        b.add(soft(0.09, 0.2, 0.04, 0.02), '#e23f74', { x: s * 0.07, y: 0.0, z: 0.05, rz: s * 0.5, rx: -0.5 });
      }
      b.ball(0.07, '#ffd0de', { y: 0.1, seg: 10 });
    },
    beanie: b => {
      b.add(lathe([[0.2, 0], [0.2, 0.08], [0.17, 0.17], [0.1, 0.24], [0, 0.265]], 18), '#38a89d');
      b.add(torus(0.195, 0.042, 7, 18), '#fff3dc', { y: 0.02, rx: PI / 2 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; b.ball(0.022, '#ffd66b', { x: Math.cos(a) * 0.192, y: 0.105, z: Math.sin(a) * 0.192, seg: 5 }); }
      b.ball(0.085, '#ffffff', { y: 0.3, seg: 10 });
    },
    sailor: b => {
      b.add(lathe([[0.16, -0.01], [0.2, 0.05], [0.215, 0.1], [0.19, 0.11], [0.15, 0.09]], 18), '#ffffff'); b.add(torus(0.185, 0.018, 5, 18), '#2f56a8', { y: 0.035, rx: PI / 2 });
      b.ball(0.16, '#fdfdff', { y: 0.085, seg: 14, sx: 1, sy: 0.65, sz: 1 });
      b.ball(0.035, '#e8574f', { y: 0.2, seg: 8 }); for (const s of [-1, 1]) b.add(soft(0.05, 0.16, 0.015, 0.007), '#2f56a8', { x: s * 0.035, y: -0.03, z: -0.2, rz: s * 0.2, rx: 0.2 });
    },
    donut: b => {
      b.add(torus(0.18, 0.06, 9, 22), '#e6a04c', { y: 0.2, rx: PI / 2 - 0.12 }); b.add(torus(0.18, 0.064, 9, 22), '#ff8fb5', { y: 0.217, rx: PI / 2 - 0.12, sx: 1, sy: 1, sz: 0.88 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; b.add(new T.BoxGeometry(0.045, 0.018, 0.018), ['#ffe066', '#ffffff', '#5fd0c5'][i % 3], { x: Math.cos(a) * 0.18, y: 0.276 - Math.sin(a) * 0.022, z: Math.sin(a) * 0.18, ry: i * 1.7 }); }
    },
    party: b => {
      const c = ['#ffcf3f', '#ff6f91', '#ffcf3f', '#4fb8ad'], R = y => 0.155 * (1 - y / 0.42);
      for (let i = 0; i < 4; i++) { const y0 = i * 0.095, y1 = i === 3 ? 0.41 : y0 + 0.095; b.cyl(R(y1), R(y0), y1 - y0, c[i], { y: (y0 + y1) / 2 - 0.01, seg: 16 }); }
      b.add(torus(0.15, 0.025, 6, 16), '#ffffff', { rx: PI / 2 }); b.ball(0.06, '#ffffff', { y: 0.41, seg: 9 });
    },
    crown: b => { // baked from golden crust, set with berries
      b.cyl(0.19, 0.175, 0.11, '#f0ab35', { y: 0.05, seg: 18 }); b.add(torus(0.18, 0.026, 6, 18), '#ffd35a', { y: 0, rx: PI / 2 });
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * PI * 2, x = Math.sin(a) * 0.18, z = Math.cos(a) * 0.18;
        b.cone(0.075, 0.15, '#f7bd45', { x, y: 0.15, z, ry: a, seg: 6, sx: 1, sy: 1, sz: 0.5 }); b.ball(0.036, '#fff0b0', { x, y: 0.235, z, seg: 7 });
        b.ball(0.032, i % 2 ? '#5a7be8' : '#e8313f', { x: x * 1.05, y: 0.06, z: z * 1.05, seg: 7 });
      }
    },
    straw: b => {
      b.add(lathe([[0.36, 0.0], [0.34, 0.03], [0.2, 0.035], [0.185, 0.14], [0.13, 0.2], [0, 0.215]], 24), '#f0cf7a'); b.add(torus(0.35, 0.016, 5, 26), '#d9ab4e', { y: 0.012, rx: PI / 2 });
      b.cyl(0.194, 0.204, 0.055, '#2f9d97', { y: 0.066, seg: 22 }); b.ball(0.04, '#ff8a5c', { x: 0.15, y: 0.08, z: 0.14, seg: 8 }); for (const a of [0, 1.26, 2.5, 3.8, 5]) b.ball(0.026, '#fff3dc', { x: 0.15 + Math.cos(a) * 0.042, y: 0.08 + Math.sin(a) * 0.042, z: 0.15, seg: 6 });
    },
    cake: b => {
      const T3 = [[0.2, 0.12, '#ffd9e4', 0], [0.145, 0.11, '#fff6e6', 0.12], [0.09, 0.1, '#a8e3da', 0.23]];
      for (const [r, hh, c, y] of T3) { b.cyl(r, r, hh, c, { y: y + hh / 2, seg: 20 }); const n = Math.round(r * 50); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; b.ball(0.024, '#ffffff', { x: Math.cos(a) * r, y: y + hh - 0.004, z: Math.sin(a) * r, seg: 6 }); } }
      b.ball(0.045, '#e8313f', { y: 0.36, seg: 10 }); b.cyl(0.007, 0.007, 0.06, '#5d8a35', { y: 0.42, seg: 5, rz: -0.25 });
    },
    garland: b => {
      b.add(torus(0.19, 0.03, 6, 22), '#5fae4c', { y: 0.03, rx: PI / 2 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.cos(a) * 0.195, z = Math.sin(a) * 0.195, c = ['#ff8fb5', '#ffffff', '#ffcf3f', '#b59cf0'][i % 4];
        for (let k = 0; k < 5; k++) { const t = k / 5 * PI * 2; b.ball(0.03, c, { x: x + Math.cos(t) * 0.036, y: 0.066, z: z + Math.sin(t) * 0.036, seg: 6, sx: 1, sy: 0.6, sz: 1 }); } b.ball(0.022, i % 4 === 2 ? '#c9662c' : '#ffb52e', { x, y: 0.085, z, seg: 6 }); }
    },
    croissant: b => {
      for (let i = -3; i <= 3; i++) { const a = i * 0.36, r = 0.105 - Math.abs(i) * 0.021; b.ball(r, i % 2 ? '#d98a35' : '#efab52', { x: Math.sin(a) * 0.23, y: 0.1, z: 0.17 - Math.cos(a) * 0.2, ry: -a, seg: 12, sx: 0.72, sy: 0.95, sz: 1.05 }); }
    },
    comet: b => {
      b.ball(0.12, '#ffe58a', { x: 0.06, y: 0.27, z: 0.03, seg: 12 }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; b.cone(0.05, 0.12, '#ffd040', { x: 0.06 + Math.cos(a) * 0.14, y: 0.27 + Math.sin(a) * 0.14, z: 0.03, rz: a - PI / 2, seg: 6 }); }
      for (let i = 0; i < 6; i++) b.ball(0.075 - i * 0.01, ['#8fdcf0', '#b59cf0', '#ff9fc4'][i % 3], { x: -0.05 - i * 0.055, y: 0.21 - i * 0.012 - i * i * 0.002, z: -0.02 - i * 0.022, seg: 8 });
      b.cyl(0.012, 0.012, 0.16, '#fff3dc', { x: 0.04, y: 0.08, seg: 5 });
    },
  };
  function hat(id) { const g = new T.Group(); if (HATS[id]) g.add(mesh('hat_' + id, HATS[id])); return g; }

  // ---------- the hero ----------
  const FUR = '#bb8350', FUR2 = '#d9a870', DARK = '#7a4a2b', INK = '#2c1a14';
  function capybara() {
    const group = new T.Group(), rig = at(group, new T.Group());
    const body = at(rig, mesh('capy_body', b => {
      // Barrel with a flat top; deep belly, round rump, no tail.
      b.add(loft([[-0.84, 0.5, 0.2, 0.2], [-0.81, 0.51, 0.44, 0.42, 2.4], [-0.72, 0.53, 0.64, 0.58, 2.8, 2.3], [-0.52, 0.54, 0.77, 0.66, 3.4, 2.3], [-0.2, 0.53, 0.8, 0.68, 3.6, 2.3], [0.1, 0.54, 0.74, 0.65, 3.2, 2.3], [0.3, 0.58, 0.58, 0.56, 2.6], [0.42, 0.62, 0.42, 0.42]], 20), FUR);
      b.ball(0.33, FUR2, { y: 0.41, z: -0.2, seg: 8, sx: 1.02, sy: 0.72, sz: 1.72 });
      for (const s of [-1, 1]) b.ball(0.21, FUR, { x: s * 0.25, y: 0.42, z: -0.54, seg: 8, sx: 0.75, sy: 1.1, sz: 1.1 });
      // neckerchief: collar, chest point, knot at the nape
      b.add(torus(0.3, 0.055, 5, 18), '#e8473f', { y: 0.57, z: 0.18, rx: -0.3, sx: 1.19, sy: 1.08, sz: 1.15 });
      const tri = new T.Shape(); tri.moveTo(-0.21, 0.02); tri.quadraticCurveTo(0, 0.09, 0.21, 0.02); tri.quadraticCurveTo(0.1, -0.12, 0, -0.27); tri.quadraticCurveTo(-0.1, -0.12, -0.21, 0.02);
      b.add(new T.ExtrudeGeometry(tri, { depth: 0.045, bevelEnabled: false, curveSegments: 4 }), '#e8473f', { y: 0.42, z: 0.38, rx: 0.3 });
      for (const [x, y] of [[-0.09, -0.02], [0.09, -0.02], [0, -0.05], [0, -0.16]]) b.ball(0.022, '#fff6e4', { x, y: 0.42 + y * 0.955 - 0.015, z: 0.425 + y * 0.295, seg: 5 });
      for (let i = 0; i < 9; i++) { const a = PI * (i * 0.125), x = Math.cos(a) * 0.405, y = Math.sin(a) * 0.372; b.ball(0.026, '#fff6e4', { x, y: 0.57 + y * 0.955, z: 0.18 - y * 0.295, seg: 5 }); }
      for (const k of [-1, 1]) b.cone(0.055, 0.13, '#e8473f', { x: k * 0.075, y: 0.945, z: 0.055, rz: k * 1.75, rx: 0.1, seg: 6, sx: 1, sy: 1, sz: 0.6 });
    }));
    const head = at(rig, new T.Group(), 0, 0.72, 0.32); head.scale.setScalar(1.12); body.scale.z = 0.94;
    const skull = at(head, mesh('capy_head', b => {
      // Long deep box of a head: nearly straight top line, blunt square muzzle.
      b.add(loft([[-0.2, 0.0, 0.3, 0.3], [-0.14, 0.04, 0.46, 0.44, 2.6], [0.0, 0.075, 0.56, 0.51, 3], [0.14, 0.07, 0.56, 0.5, 3.1], [0.28, 0.035, 0.5, 0.445, 3.3], [0.42, 0.015, 0.47, 0.41, 3.5], [0.52, 0.005, 0.44, 0.38, 3.4], [0.57, 0, 0.34, 0.29, 2.8]], 20), FUR);
      // darker muzzle cap wraps the front
      b.add(loft([[0.35, 0.03, 0.3, 0.3, 3], [0.4, 0.022, 0.484, 0.418, 3.6], [0.53, 0.01, 0.456, 0.392, 3.5], [0.588, 0.003, 0.36, 0.3, 3], [0.6, 0, 0.2, 0.16, 2.6]], 20), '#9a6238');
      b.add(soft(0.27, 0.13, 0.1, 0.05), '#4a2c20', { y: 0.128, z: 0.56, rx: -0.25 }); // nose pad
      for (const s of [-1, 1]) {
        b.ball(0.028, '#1d100c', { x: s * 0.07, y: 0.125, z: 0.612, seg: 7, sx: 0.8, sy: 1.25, sz: 0.5, rz: s * -0.4 });
        b.add(torus(0.05, 0.0115, 5, 8, PI * 0.9), '#4a2c20', { x: s * 0.05, y: -0.042, z: 0.6, rz: PI * 1.05, rx: 0.06 }); // calm little smile
        b.ball(0.07, '#f2937f', { x: s * 0.262, y: -0.02, z: 0.22, seg: 8, ry: s * 1.25, sx: 1, sy: 0.72, sz: 0.3 }); // blush
        // eye: big, set high and wide, angled outward and forward
        b.ball(0.08, INK, { x: s * 0.23, y: 0.165, z: 0.215, seg: 10 });
      }
      b.add(torus(0.026, 0.011, 4, 5, PI), '#4a2c20', { y: 0.028, z: 0.602, sx: 0.4, sy: 1.6, sz: 1 });
    }));
    const glint = at(head, mesh('capy_glint', b => { for (const s of [-1, 1]) b.ball(0.022, '#ffffff', { x: s * 0.27, y: 0.205, z: 0.274, seg: 6 }); }));
    const lids = [-1, 1].map(s => {
      const p = at(head, new T.Group(), s * 0.23, 0.165, 0.215); p.rotation.y = s * 0.7;
      return at(p, mesh('capy_lid', b => { b.add(new T.SphereGeometry(0.089, 12, 4, 0, PI * 2, 0, PI / 2), '#a8703f'); b.add(torus(0.083, 0.012, 3, 12), '#3a2118', { rx: PI / 2 }); }));
    });
    const ears = [-1, 1].map(s => {
      const e = at(head, mesh('capy_ear' + s, b => {
        b.ball(0.085, DARK, { y: 0.05, seg: 9, sx: 0.95, sy: 1, sz: 0.55, ry: s * 0.45 }); b.ball(0.055, '#e2a27c', { x: s * 0.016, y: 0.052, z: 0.03, seg: 7, sx: 0.95, sy: 1, sz: 0.4, ry: s * 0.45 });
      }), s * 0.215, 0.27, -0.045); e.rotation.z = -s * 0.32; return e;
    });
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => at(rig, mesh(f > 0 ? 'capy_legF' : 'capy_legB', b => {
      b.add(new T.CylinderGeometry(0.115, 0.09, 0.32, 10, 1, true), '#a4703f', { y: -0.13 });
      b.add(soft(0.2, 0.1, 0.25, 0.05), DARK, { y: -0.31, z: 0.035 });
      for (const x of [-0.055, 0, 0.055]) b.ball(0.026, '#4d2e1e', { x, y: -0.325, z: 0.155, seg: 4 });
    }), s * 0.225, 0.36, f > 0 ? 0.15 : -0.52));
    const back = at(rig, new T.Object3D(), 0, 0.865, -0.24);
    const hatA = at(head, new T.Object3D(), 0, 0.315, 0.03); hatA.rotation.x = 0.03;

    let t = 0, ph = 0, sp = 0, ld = 0, blink = 2, bt = 0, flick = 3, ft = 0, side = 0, lid = -0.5;
    function update(dt, speed01 = 0, load01 = 0, zen = 0) {
      dt = Math.min(dt, 0.1); t += dt; zen = +zen || 0;
      sp = damp(sp, speed01, 10, dt); ld = damp(ld, load01, 5, dt);
      ph += dt * (5 + 9 * sp) * (sp > 0.02 ? 1 : 0);
      const run = Math.min(1, sp * 1.4), sw = Math.sin(ph), breathe = Math.sin(t * (zen ? 1.5 : 2.2));
      legs.forEach((l, i) => { const p = ph + (i === 0 || i === 3 ? 0 : PI); l.rotation.x = Math.sin(p) * 0.62 * run; l.position.y = 0.36 + Math.max(0, Math.cos(p)) * 0.055 * run; });
      rig.position.y = Math.abs(Math.cos(ph)) * 0.055 * run * (1 - ld * 0.35);
      rig.rotation.x = Math.sin(ph * 2) * 0.018 * run; rig.rotation.z = sw * 0.028 * run;
      body.scale.set(1 + breathe * 0.008 * (1 - run) + ld * 0.02, 1 + breathe * 0.014 * (1 - run) - ld * 0.018, 0.94);
      back.position.y = 0.865 + breathe * 0.012 * (1 - run) - ld * 0.015;
      head.rotation.x = Math.sin(ph * 2 + 0.8) * 0.055 * run + breathe * 0.018 * (1 - run) + ld * 0.05 - (zen ? 0.07 : 0);
      head.rotation.y = Math.sin(t * 0.7) * 0.09 * (1 - run); head.rotation.z = zen ? Math.sin(t * 1.5) * 0.05 : 0;
      head.position.y = 0.72 + Math.sin(ph * 2 + 0.5) * 0.014 * run;
      // eyes: always half closed, shut when blissed out
      if ((blink -= dt) < 0) { blink = 2.2 + Math.random() * 3.5; bt = 0.2; }
      bt = Math.max(0, bt - dt);
      lid = damp(lid, bt > 0.06 ? 1.1 : zen ? 0.95 : -0.5, 28, dt); lids.forEach(l => { l.rotation.x = lid; }); glint.visible = lid < 0.1;
      if ((flick -= dt) < 0) { flick = 1.8 + Math.random() * 4; ft = 0.4; side = Math.random() < 0.5 ? 0 : 1; }
      ft = Math.max(0, ft - dt);
      ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = -s * (0.32 + (i === side ? Math.sin(ft * 32) * ft * 1.1 : 0)); e.rotation.x = -0.35 * run + Math.sin(ph * 2) * 0.08 * run; });
    }
    update(0.0001);
    return { group, back, hat: hatA, update };
  }

  // ---------- neighbours ----------
  const eyes = (b, x, y, z, r = 0.045) => { for (const s of [-1, 1]) { b.ball(r, INK, { x: s * x, y, z, seg: 8, sx: 0.85, sy: 1.15, sz: 0.6 }); b.ball(r * 0.34, '#ffffff', { x: s * x + r * 0.25, y: y + r * 0.45, z: z + r * 0.5, seg: 5 }); } };
  const blush = (b, x, y, z, c = '#ff9f9f') => { for (const s of [-1, 1]) b.ball(0.05, c, { x: s * x, y, z, seg: 6, ry: s * 0.75, sx: 1, sy: 0.65, sz: 0.3 }); };
  const smile = (b, y, z, w = 0.035) => { for (const s of [-1, 1]) b.add(torus(w, 0.009, 4, 6, PI), INK, { x: s * w, y, z, rz: PI }); };
  const triEar = (b, x, y, r, h, c, inner, tilt = 0.25) => { for (const s of [-1, 1]) { b.cone(r, h, c, { x: s * x, y, rz: -s * tilt, seg: 8, sx: 1, sy: 1, sz: 0.6 }); b.cone(r * 0.6, h * 0.7, inner, { x: s * x, y: y - h * 0.06, z: r * 0.32, rz: -s * tilt, seg: 6, sx: 1, sy: 1, sz: 0.5 }); } };
  const roundEar = (b, x, y, r, c, inner) => { for (const s of [-1, 1]) { b.ball(r, c, { x: s * x, y, z: -0.02, seg: 10, sx: 1, sy: 1, sz: 0.6 }); b.ball(r * 0.6, inner, { x: s * x, y, z: r * 0.38, seg: 8, sx: 1, sy: 1, sz: 0.4 }); } };
  const scarf = (b, c, y = 0.67) => { b.add(torus(0.17, 0.055, 6, 14), c, { y, rx: PI / 2 }); b.add(soft(0.1, 0.2, 0.05, 0.03), c, { x: 0.1, y: y - 0.12, z: 0.24, rz: 0.15, rx: -0.12 }); };
  // tail along -z that curls up; cols = colours from root to tip
  const tail = (b, path, cols) => { // path: [zBack, y, r] root to tip
    const n = path.length - 1, m = cols.length, secs = path.map(p => [-p[0], p[1], p[2] * 2, p[2] * 2]).reverse();
    bands(b, secs, 10, cols.map((_, i) => Math.round((i + 1) * n / m)), cols.slice().reverse());
  };
  const torso = (b, c, belly, w = 1, d = 1) => {
    b.ball(0.29, c, { y: 0.45, seg: 14, sx: 0.98 * w, sy: 1.1, sz: 0.9 * d });
    if (belly) b.ball(0.19, belly, { y: 0.42, z: 0.135 * d, seg: 14, sx: 0.95 * w, sy: 1.12, sz: 0.84 });
  };
  const round = (b, c, sx = 1.12, sy = 0.95, sz = 1) => b.ball(0.32, c, { y: 0.25, seg: 16, sx, sy, sz }); // head
  // c = arm/leg colour, p = paw/foot colour, tail pivot at the lower back
  const KINDS = {
    bunny: { c: '#fff4ea', p: '#ffffff', body: b => { torso(b, '#fff4ea'); b.add(lathe([[0.27, 0.24], [0.31, 0.32], [0.305, 0.46], [0.262, 0.62], [0.16, 0.72]], 14), '#7fb8ec', { sx: 1, sy: 1, sz: 0.95 }); b.ball(0.035, '#fff6e4', { y: 0.5, z: 0.28, seg: 6 }); b.ball(0.035, '#fff6e4', { y: 0.38, z: 0.295, seg: 6 }); b.ball(0.1, '#ffffff', { y: 0.27, z: -0.29, seg: 8 }); },
      head: b => { round(b, '#fff4ea', 1.08); for (const s of [-1, 1]) { b.add(caps(0.085, 0.3, 10), '#fff4ea', { x: s * 0.13, y: 0.7, z: -0.03, rz: -s * 0.16, sx: 1, sy: 1, sz: 0.6 }); b.add(caps(0.048, 0.24, 8), '#ff9fb8', { x: s * 0.13, y: 0.7, z: 0.01, rz: -s * 0.16, sx: 1, sy: 1, sz: 0.5 }); } eyes(b, 0.14, 0.28, 0.285, 0.05); blush(b, 0.225, 0.18, 0.24); b.ball(0.032, '#ff7f9f', { y: 0.215, z: 0.325, seg: 6, sx: 1.3, sy: 0.8, sz: 0.7 }); smile(b, 0.17, 0.318, 0.03); b.add(soft(0.05, 0.05, 0.02, 0.01), '#ffffff', { y: 0.125, z: 0.312 }); } },
    frog: { c: '#6cc04a', p: '#8fdc5f', body: b => { torso(b, '#6cc04a', '#f2f7c4', 1.12); b.add(torus(0.15, 0.03, 5, 12), '#ffb52e', { y: 0.68, rx: PI / 2 }); for (const s of [-1, 1]) b.cone(0.07, 0.13, '#ffb52e', { x: s * 0.075, y: 0.64, z: 0.24, rz: s * PI / 2, seg: 6, sx: 1, sy: 1, sz: 0.6 }); },
      head: b => { b.ball(0.32, '#6cc04a', { y: 0.2, seg: 16, sx: 1.32, sy: 0.74, sz: 1.02 }); b.ball(0.3, '#f2f7c4', { y: 0.13, z: 0.05, seg: 14, sx: 1.2, sy: 0.55, sz: 0.98 });
        for (const s of [-1, 1]) { b.ball(0.135, '#6cc04a', { x: s * 0.22, y: 0.42, z: 0.05, seg: 10 }); b.ball(0.105, '#ffffff', { x: s * 0.228, y: 0.435, z: 0.1, seg: 10 }); b.ball(0.062, INK, { x: s * 0.23, y: 0.44, z: 0.17, seg: 8 }); b.ball(0.02, '#ffffff', { x: s * 0.23 + 0.02, y: 0.468, z: 0.22, seg: 5 }); }
        b.add(torus(0.2, 0.013, 4, 12, PI * 0.8), '#2f6b2a', { y: 0.235, z: 0.268, rz: PI * 1.1, rx: 0.32, sx: 1, sy: 0.45, sz: 1 }); blush(b, 0.33, 0.17, 0.21); for (const s of [-1, 1]) b.ball(0.013, '#3f7d35', { x: s * 0.04, y: 0.275, z: 0.31, seg: 5 }); } },
    fox: { c: '#f07a2a', p: '#4a2c28', body: b => { torso(b, '#f07a2a', '#fff3e0'); scarf(b, '#3f9d8f'); }, tail: b => tail(b, [[-0.04, 0, 0.06], [0.1, 0, 0.12], [0.24, 0.05, 0.17], [0.36, 0.15, 0.17], [0.44, 0.28, 0.13], [0.49, 0.4, 0.07], [0.5, 0.45, 0.01]], ['#f07a2a', '#f07a2a', '#fff3e0']),
      head: b => { round(b, '#f07a2a', 1.12, 0.9); triEar(b, 0.22, 0.57, 0.13, 0.3, '#f07a2a', '#4a2c28', 0.2); for (const s of [-1, 1]) b.ball(0.17, '#fff3e0', { x: s * 0.17, y: 0.15, z: 0.13, seg: 10, sx: 1.15, sy: 0.72, sz: 1 }); b.add(loft([[0.2, 0.16, 0.24, 0.2], [0.34, 0.15, 0.14, 0.12], [0.44, 0.15, 0.06, 0.06]], 10), '#fff3e0'); b.ball(0.045, INK, { y: 0.17, z: 0.44, seg: 8 }); eyes(b, 0.15, 0.29, 0.27, 0.045); } },
    bear: { c: '#8a5636', p: '#6d4128', scale: 1.06, body: b => { torso(b, '#8a5636', '#d9a878', 1.16, 1.08); b.add(torus(0.19, 0.05, 6, 14), '#f5c03a', { y: 0.665, rx: PI / 2 }); }, head: b => { round(b, '#8a5636', 1.15, 0.98, 1); roundEar(b, 0.27, 0.51, 0.125, '#8a5636', '#d9a878'); b.ball(0.16, '#e4bd92', { y: 0.16, z: 0.24, seg: 12, sx: 1.12, sy: 0.82, sz: 0.85 }); b.ball(0.055, INK, { y: 0.225, z: 0.37, seg: 8, sx: 1.3, sy: 0.85, sz: 0.7 }); smile(b, 0.155, 0.372, 0.032); eyes(b, 0.155, 0.32, 0.275, 0.04); } },
    cat: { c: '#9d93bd', p: '#ffffff', body: b => { torso(b, '#9d93bd', '#ffffff'); b.add(torus(0.16, 0.035, 6, 14), '#e8473f', { y: 0.675, rx: PI / 2 }); b.ball(0.05, '#ffcf3f', { y: 0.64, z: 0.21, seg: 8 }); }, tail: b => tail(b, [[-0.03, 0, 0.05], [0.12, -0.03, 0.055], [0.24, 0.02, 0.058], [0.31, 0.13, 0.06], [0.33, 0.26, 0.06], [0.335, 0.38, 0.06], [0.34, 0.47, 0.05]].map((p, i) => [p[0] + i * 0.012, p[1], p[2]]), ['#9d93bd', '#74699c', '#9d93bd']),
      head: b => { round(b, '#9d93bd', 1.14, 0.9); triEar(b, 0.21, 0.53, 0.125, 0.21, '#9d93bd', '#ffb3c4', 0.28); b.ball(0.11, '#ffffff', { x: 0.065, y: 0.14, z: 0.24, seg: 8, sx: 1, sy: 0.75, sz: 0.8 }); b.ball(0.11, '#ffffff', { x: -0.065, y: 0.14, z: 0.24, seg: 8, sx: 1, sy: 0.75, sz: 0.8 }); b.ball(0.028, '#ff7f9f', { y: 0.2, z: 0.33, seg: 6, sx: 1.2, sy: 0.8, sz: 0.7 }); eyes(b, 0.155, 0.285, 0.275, 0.052);
        for (const x of [-0.085, 0, 0.085]) b.add(caps(0.02, x ? 0.08 : 0.12, 5), '#74699c', { x, y: x ? 0.455 : 0.464, z: 0.2, rx: -0.95, sx: 1, sy: 1, sz: 0.7 }); for (const s of [-1, 1]) for (const k of [0, 1]) b.cyl(0.008, 0.008, 0.2, '#ffffff', { x: s * 0.33, y: 0.17 - k * 0.055, z: 0.22, rz: PI / 2 + s * (0.12 - k * 0.24), seg: 4 }); } },
    panda: { c: '#33303a', p: '#33303a', body: b => { torso(b, '#ffffff', null, 1.12, 1.05); b.add(lathe([[0.334, 0.49], [0.318, 0.58], [0.265, 0.67], [0.1, 0.75]], 14), '#33303a', { sx: 1.03, sy: 1, sz: 0.95 }); b.ball(0.05, '#5cbf4a', { x: 0.0, y: 0.63, z: 0.24, seg: 6 }); leaf(b, 0.16, '#5cbf4a', { x: 0.09, y: 0.63, z: 0.25, rz: 0.4, rx: 1.2 }); leaf(b, 0.16, '#86d65c', { x: -0.09, y: 0.63, z: 0.25, rz: -0.4, rx: 1.2 }); },
      head: b => { round(b, '#ffffff', 1.18, 0.98); roundEar(b, 0.27, 0.51, 0.12, '#33303a', '#57525f'); for (const s of [-1, 1]) { b.ball(0.095, '#33303a', { x: s * 0.15, y: 0.265, z: 0.24, seg: 10, rz: s * 0.5, sx: 0.85, sy: 1.2, sz: 0.62 }); b.ball(0.036, '#ffffff', { x: s * 0.14, y: 0.285, z: 0.293, seg: 7 }); b.ball(0.025, '#17141c', { x: s * 0.137, y: 0.283, z: 0.32, seg: 6 }); } b.ball(0.045, '#33303a', { y: 0.19, z: 0.315, seg: 8, sx: 1.25, sy: 0.8, sz: 0.7 }); smile(b, 0.14, 0.308, 0.028); blush(b, 0.26, 0.14, 0.21); } },
    hedgehog: { c: '#f3cf9f', p: '#c98f5a', scale: 0.95, body: b => { torso(b, '#f3cf9f', '#fff0d6', 1.1); b.ball(0.33, '#6d4a3a', { y: 0.47, z: -0.09, seg: 12, sx: 1.05, sy: 1.02, sz: 0.88 }); spikes(b, 0, 0.47, -0.09, 0.32, 24, 0.13); },
      head: b => { round(b, '#f3cf9f', 1.06, 0.9, 0.98); b.ball(0.35, '#6d4a3a', { y: 0.31, z: -0.085, seg: 14, sx: 1.1, sy: 0.92, sz: 0.9 }); spikes(b, 0, 0.31, -0.085, 0.335, 28, 0.16); b.add(loft([[0.2, 0.17, 0.22, 0.2], [0.34, 0.17, 0.12, 0.11], [0.42, 0.18, 0.05, 0.05]], 10), '#f3cf9f'); b.ball(0.05, INK, { y: 0.19, z: 0.42, seg: 8 }); eyes(b, 0.13, 0.27, 0.275, 0.044); blush(b, 0.21, 0.16, 0.25); for (const s of [-1, 1]) b.ball(0.075, '#e0ac78', { x: s * 0.29, y: 0.36, z: 0.16, seg: 8, sx: 1, sy: 1, sz: 0.5 }); } },
    raccoon: { c: '#8d95a3', p: '#3b3a45', body: b => { torso(b, '#8d95a3', '#dfe3ea', 1.05); b.add(soft(0.36, 0.3, 0.17, 0.06), '#e88a3a', { y: 0.47, z: -0.29 }); b.add(soft(0.24, 0.13, 0.06, 0.03), '#f7b267', { y: 0.42, z: -0.385 }); for (const s of [-1, 1]) b.add(torus(0.19, 0.026, 5, 10, PI), '#e88a3a', { x: s * 0.17, y: 0.5, z: 0.02, ry: PI / 2, rx: 0, rz: 0, sx: 1.1, sy: 1, sz: 1 }); },
      tail: b => tail(b, [[-0.04, 0, 0.06], [0.1, -0.02, 0.1], [0.2, 0, 0.12], [0.29, 0.06, 0.13], [0.37, 0.14, 0.13], [0.43, 0.24, 0.115], [0.47, 0.34, 0.09], [0.49, 0.43, 0.03]], ['#8d95a3', '#3b3a45', '#aab1bd', '#3b3a45', '#aab1bd', '#3b3a45', '#3b3a45']),
      head: b => { round(b, '#8d95a3', 1.18, 0.9); roundEar(b, 0.25, 0.5, 0.105, '#3b3a45', '#dfe3ea'); for (const s of [-1, 1]) { b.ball(0.085, '#f4f6f9', { x: s * 0.15, y: 0.365, z: 0.235, seg: 8, rz: -s * 0.35, sx: 1.35, sy: 0.5, sz: 0.7 }); b.ball(0.12, '#f4f6f9', { x: s * 0.24, y: 0.15, z: 0.12, seg: 8, sx: 1, sy: 0.75, sz: 1 }); } for (const s of [-1, 1]) b.ball(0.13, '#3b3a45', { x: s * 0.16, y: 0.255, z: 0.215, seg: 10, rz: -s * 0.45, sx: 1.2, sy: 0.68, sz: 0.75 }); b.ball(0.13, '#f4f6f9', { y: 0.14, z: 0.24, seg: 10, sx: 1.1, sy: 0.7, sz: 1 }); b.ball(0.045, INK, { y: 0.185, z: 0.365, seg: 8, sx: 1.2, sy: 0.85, sz: 0.8 }); for (const s of [-1, 1]) { b.ball(0.036, '#ffffff', { x: s * 0.14, y: 0.27, z: 0.297, seg: 7 }); b.ball(0.026, '#17141c', { x: s * 0.137, y: 0.268, z: 0.32, seg: 6 }); } } },
    otter: { c: '#8b5a3c', p: '#6b412a', body: b => { b.ball(0.27, '#8b5a3c', { y: 0.46, seg: 14, sx: 0.95, sy: 1.18, sz: 0.88 });
        b.add(lathe([[0.285, 0.2], [0.29, 0.34], [0.272, 0.5], [0.255, 0.53]], 14), '#ffffff', { sx: 0.97, sy: 1, sz: 0.94 }); b.add(soft(0.3, 0.22, 0.06, 0.03), '#ffffff', { y: 0.57, z: 0.21, rx: -0.12 }); b.add(torus(0.264, 0.022, 5, 16), '#2fa396', { y: 0.45, rx: PI / 2, sx: 1, sy: 0.96, sz: 1 }); b.add(soft(0.2, 0.12, 0.04, 0.02), '#2fa396', { y: 0.33, z: 0.275 }); for (const s of [-1, 1]) b.ball(0.055, '#ffffff', { x: s * 0.06, y: 0.45, z: -0.26, seg: 7, sx: 1.2, sy: 0.8, sz: 0.5 }); },
      tail: b => tail(b, [[-0.04, 0.02, 0.09], [0.12, -0.05, 0.1], [0.28, -0.12, 0.085], [0.44, -0.16, 0.06], [0.56, -0.16, 0.02]], ['#7a4c31']),
      head: b => { b.ball(0.3, '#8b5a3c', { y: 0.24, seg: 16, sx: 1.12, sy: 0.92, sz: 0.98 }); for (const s of [-1, 1]) b.ball(0.06, '#6b412a', { x: s * 0.3, y: 0.38, z: 0.0, seg: 8, sx: 0.8, sy: 1, sz: 0.6 }); b.ball(0.24, '#f6dfc0', { y: 0.12, z: 0.1, seg: 12, sx: 1.12, sy: 0.65, sz: 0.88 }); b.ball(0.1, '#fff0d8', { x: 0.06, y: 0.15, z: 0.25, seg: 8, sx: 1, sy: 0.75, sz: 0.8 }); b.ball(0.1, '#fff0d8', { x: -0.06, y: 0.15, z: 0.25, seg: 8, sx: 1, sy: 0.75, sz: 0.8 }); b.ball(0.05, INK, { y: 0.215, z: 0.325, seg: 8, sx: 1.35, sy: 0.85, sz: 0.7 }); eyes(b, 0.145, 0.29, 0.255, 0.044);
        b.add(lathe([[0.2, 0.0], [0.21, 0.05], [0.16, 0.12], [0, 0.15]], 14), '#2fa396', { y: 0.445, z: -0.02 }); b.ball(0.03, '#fff0d8', { y: 0.6, z: -0.02, seg: 6 }); for (const s of [-1, 1]) b.cyl(0.007, 0.007, 0.16, '#fff0d8', { x: s * 0.25, y: 0.13, z: 0.27, rz: PI / 2 - s * 0.15, seg: 4 }); } },
    tortoise: { c: '#94b354', p: '#7c9a45', body: b => { torso(b, '#94b354', '#f0dfa2', 1); b.ball(0.38, '#a3683a', { y: 0.46, z: -0.13, seg: 16, sx: 1.02, sy: 1.04, sz: 0.78 }); b.add(torus(0.355, 0.05, 6, 18), '#e2b264', { y: 0.46, z: -0.06, sx: 1.03, sy: 1.05, sz: 1 });
        const P = (a, e) => { const x = Math.cos(a) * Math.sin(e), y = Math.sin(a) * Math.sin(e), z = -Math.cos(e); b.add(new T.CylinderGeometry(0.075, 0.115, 0.04, 6), '#c98a4b', { x: x * 0.385, y: 0.46 + y * 0.39, z: -0.13 + z * 0.292, rx: -PI / 2 + y * 0.85, ry: 0, rz: x * -0.9 }); }; P(0, 0); for (let i = 0; i < 6; i++) P(i / 6 * PI * 2 + PI / 6, 0.8);
        for (const s of [-1, 1]) b.cone(0.07, 0.12, '#e8473f', { x: s * 0.065, y: 0.63, z: 0.23, rz: s * PI / 2, seg: 6, sx: 1, sy: 1, sz: 0.6 }); },
      head: b => { b.cyl(0.11, 0.13, 0.24, '#94b354', { y: 0.05, seg: 10 }); b.ball(0.26, '#a6c463', { y: 0.29, z: 0.04, seg: 16, sx: 1.04, sy: 0.95, sz: 1.06 }); b.ball(0.16, '#bdd67c', { y: 0.21, z: 0.2, seg: 10, sx: 1.15, sy: 0.7, sz: 0.85 }); eyes(b, 0.135, 0.31, 0.255, 0.046); blush(b, 0.2, 0.22, 0.24); smile(b, 0.205, 0.335, 0.035);
        b.add(torus(0.245, 0.032, 5, 16), '#2c7f5e', { y: 0.41, z: 0.03, rx: PI / 2 - 0.08 }); b.add(new T.CylinderGeometry(0.255, 0.255, 0.028, 14, 1, false, -PI / 2, PI), '#4fd19b', { y: 0.43, z: 0.13, rx: 0, sx: 1, sy: 1, sz: 1.05 }); for (const s of [-1, 1]) b.add(torus(0.062, 0.011, 4, 12), '#5a4632', { x: s * 0.13, y: 0.305, z: 0.29 }); b.add(caps(0.01, 0.05, 4), '#5a4632', { y: 0.305, z: 0.3, rz: PI / 2 }); } },
  };
  // Fibonacci shell of cones over the back half of a ball.
  function spikes(b, cx, cy, cz, r, n, len) {
    const up = new T.Vector3(0, 1, 0), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    for (let i = 0; i < n * 2; i++) {
      const y = 1 - (i + 0.5) / n, a = i * 2.39996, k = Math.sqrt(1 - y * y); v.set(Math.cos(a) * k, y, Math.sin(a) * k);
      if (v.z > 0.2 || v.y < -0.75) continue;
      const p = v.clone(); v.z -= 0.35; v.normalize(); e.setFromQuaternion(q.setFromUnitVectors(up, v));
      b.cone(0.075, len, i % 3 ? '#8a6048' : '#c99a70', { x: cx + p.x * r, y: cy + p.y * r, z: cz + p.z * r, rx: e.x, ry: e.y, rz: e.z, seg: 5 });
    }
  }

  function heron() {
    const group = new T.Group(), rig = at(group, new T.Group()), G = '#7f9cc0', LEG = '#e0913a';
    at(rig, mesh('heron_body', b => {
      b.add(loft([[-0.5, 0.02, 0.08, 0.04], [-0.36, 0.02, 0.24, 0.18], [-0.12, 0, 0.42, 0.4], [0.08, 0.01, 0.42, 0.42], [0.22, 0.03, 0.28, 0.3], [0.28, 0.04, 0.12, 0.14]], 14), G, { y: 0.92, rx: -0.38 });
      b.ball(0.19, '#f4f6fb', { y: 0.92, z: 0.1, seg: 12, sx: 0.9, sy: 1.1, sz: 0.85 });
      b.cone(0.09, 0.3, '#46597a', { y: 0.74, z: -0.42, rx: -2.1, seg: 6, sx: 1.2, sy: 1, sz: 0.5 });
    }));
    const head = at(rig, new T.Group(), 0, 1.08, 0.12);
    head.add(mesh('heron_head', b => {
      b.add(tube([[0, -0.1, -0.02], [0, 0.08, 0.1], [0, 0.24, 0.05], [0, 0.4, -0.02], [0, 0.55, 0.02]], 0.068, 12, 9), '#f4f6fb');
      b.ball(0.15, '#f4f6fb', { y: 0.58, z: 0.05, seg: 14, sx: 1, sy: 0.92, sz: 1.12 }); b.ball(0.13, '#2f3b58', { y: 0.645, z: 0.0, seg: 10, sx: 1.08, sy: 0.62, sz: 1.25 });
      b.add(tube([[0, 0.65, -0.1], [0, 0.66, -0.24], [0, 0.58, -0.38]], 0.022, 6, 5), '#2f3b58'); b.add(tube([[0.03, 0.62, -0.1], [0.05, 0.58, -0.22], [0.05, 0.5, -0.31]], 0.018, 6, 5), '#2f3b58');
      b.cone(0.062, 0.42, '#f2a93a', { y: 0.55, z: 0.39, rx: PI / 2 + 0.08, seg: 8, sx: 0.85, sy: 1, sz: 1 }); eyes(b, 0.1, 0.6, 0.155, 0.036);
      b.add(torus(0.062, 0.014, 6, 16), '#ffc42b', { x: 0.108, y: 0.6, z: 0.168, ry: 0.55 }); b.add(tube([[0.17, 0.55, 0.15], [0.19, 0.38, 0.13], [0.12, 0.2, 0.13]], 0.008, 6, 4), '#ffc42b');
      b.add(torus(0.095, 0.05, 6, 14), '#b8325a', { y: 0.12, z: 0.09, rx: PI / 2 + 0.25 }); b.add(torus(0.085, 0.04, 6, 14), '#d6476f', { y: 0.19, z: 0.07, rx: PI / 2 + 0.1 }); b.add(soft(0.1, 0.27, 0.045, 0.02), '#b8325a', { x: -0.07, y: -0.03, z: 0.2, rz: -0.12, rx: -0.1 }); b.add(soft(0.105, 0.04, 0.05, 0.015), '#ffd7a0', { x: -0.083, y: -0.12, z: 0.212, rz: -0.12, rx: -0.1 });
    }));
    const wing = s => { const w = at(rig, mesh('heron_wing', b => { b.ball(0.2, '#64809f', { y: -0.17, z: -0.05, seg: 10, sx: 0.3, sy: 1.2, sz: 0.85 }); b.cone(0.1, 0.24, '#2f3b58', { y: -0.4, z: -0.09, rx: PI, seg: 6, sx: 0.4, sy: 1, sz: 1 }); }), s * 0.2, 1.05, 0); return w; };
    const leg = s => at(rig, mesh('heron_leg', b => { b.cyl(0.07, 0.035, 0.2, G, { y: -0.03, seg: 8 }); b.cyl(0.028, 0.028, 0.66, LEG, { y: -0.36, seg: 6 }); b.ball(0.042, LEG, { y: -0.34, seg: 6 }); for (const a of [-0.5, 0, 0.5]) b.add(caps(0.024, 0.14, 5), LEG, { x: Math.sin(a) * 0.08, y: -0.68, z: Math.cos(a) * 0.08, rx: PI / 2, rz: -a }); b.add(caps(0.022, 0.06, 5), LEG, { y: -0.68, z: -0.06, rx: PI / 2 }); }), s * 0.1, 0.7, -0.03);
    return rigged(group, rig, head, [wing(-1), wing(1)], [leg(-1), leg(1)], null, at(rig, new T.Object3D(), 0, 0.82, 0.46), { stride: 0.5, arm: -0.95, rest: 0.05, rate: 7, nod: 0.14 });
  }

  function goose() {
    const group = new T.Group(), rig = at(group, new T.Group()), W = '#fbf7ee', O = '#f28a2e';
    at(rig, mesh('goose_body', b => {
      b.add(loft([[-0.46, 0.5, 0.06, 0.05], [-0.34, 0.42, 0.3, 0.26], [-0.1, 0.36, 0.52, 0.46], [0.14, 0.37, 0.46, 0.44], [0.28, 0.42, 0.24, 0.26]], 14), W);
      b.add(torus(0.13, 0.04, 6, 14), '#3f6fb0', { y: 0.62, z: 0.22, rx: PI / 2 - 0.3 }); b.add(soft(0.12, 0.2, 0.05, 0.02), '#3f6fb0', { y: 0.5, z: 0.34, rx: -0.3 });
    }));
    const head = at(rig, mesh('goose_head', b => {
      b.add(tube([[0, 0, 0], [0, 0.18, 0.05], [0, 0.4, 0.03], [0, 0.52, 0.08]], 0.075, 12, 9), W); b.ball(0.13, W, { y: 0.55, z: 0.1, seg: 12, sx: 0.95, sy: 0.95, sz: 1.2 });
      b.cone(0.07, 0.24, O, { y: 0.52, z: 0.32, rx: PI / 2 + 0.06, seg: 8, sx: 1, sy: 1, sz: 0.7 }); eyes(b, 0.085, 0.59, 0.18, 0.032); for (const s of [-1, 1]) b.add(caps(0.013, 0.07, 5), INK, { x: s * 0.075, y: 0.65, z: 0.2, rz: PI / 2 + s * 0.5 });
    }), 0, 0.56, 0.2);
    const wing = s => at(rig, mesh('goose_wing', b => b.ball(0.24, '#e9e2d2', { y: -0.08, z: -0.08, seg: 10, sx: 0.28, sy: 0.75, sz: 1.25 })), s * 0.25, 0.52, 0);
    const leg = s => at(rig, mesh('goose_leg', b => { b.cyl(0.026, 0.026, 0.2, O, { y: -0.08, seg: 6 }); b.add(soft(0.17, 0.03, 0.2, 0.015), O, { y: -0.18, z: 0.05 }); }), s * 0.12, 0.2, 0);
    return rigged(group, rig, head, [wing(-1), wing(1)], [leg(-1), leg(1)], null, at(rig, new T.Object3D(), 0, 0.72, -0.12), { stride: 0.8, arm: -0.2, rest: 0.05, rate: 14, nod: 0.12 });
  }
  function parcel() {
    const g = new T.Group(); g.add(mesh('parcel', b => {
      b.add(soft(0.8, 0.6, 0.7, 0.06), '#ff8fa3', { y: 0.32 }); b.add(soft(0.86, 0.16, 0.76, 0.05), '#f2637c', { y: 0.62 }); b.add(soft(0.16, 0.72, 0.79, 0.02), '#ffe08a', { y: 0.36 }); b.add(soft(0.89, 0.72, 0.15, 0.02), '#ffe08a', { y: 0.36 });
      for (const s of [-1, 1]) { b.add(torus(0.13, 0.045, 6, 14), '#ffd24a', { x: s * 0.14, y: 0.8, rz: s * 0.5, ry: 0.35 * s }); } b.ball(0.07, '#ffb52e', { y: 0.74, seg: 8 });
    })); return g;
  }

  function animal(kind) {
    if (kind === 'goose') return goose();
    if (kind === 'heron') return heron();
    const k = KINDS[kind]; if (!k) throw new Error('Models.animal: ' + kind);
    const group = new T.Group(), size = at(group, new T.Group()), rig = at(size, new T.Group()); size.scale.setScalar(k.scale || 1);
    at(rig, mesh(kind + '_body', k.body));
    const head = at(rig, new T.Group(), 0, 0.69, 0.02); head.add(mesh(kind + '_head', k.head));
    const arms = [-1, 1].map(s => at(rig, mesh(kind + '_arm', b => { b.add(caps(0.072, 0.18), k.c, { y: -0.1 }); b.ball(0.078, k.p, { y: -0.225, seg: 8 }); }), s * 0.265, 0.6, 0.03));
    const legs = [-1, 1].map(s => at(rig, mesh(kind + '_leg', b => { b.cyl(0.1, 0.09, 0.18, k.c, { y: -0.07, seg: 10 }); b.ball(0.11, k.p, { y: -0.155, z: 0.045, seg: 10, sx: 0.95, sy: 0.6, sz: 1.35 }); }), s * 0.135, 0.22, 0));
    const tl = k.tail && at(rig, mesh(kind + '_tail', k.tail), 0, 0.3, -0.2);
    return rigged(group, rig, head, arms, legs, tl, at(rig, new T.Object3D(), 0, 0.34, 0.5), { stride: 0.75, arm: -1.3, rest: 0.3, rate: 11, nod: 0.05 });
  }

  function rigged(group, rig, head, arms, legs, tl, hands, o) {
    let t = Math.random() * 9, ph = 0, sp = 0, cr = 0;
    function update(dt, speed01 = 0, carrying = false) {
      dt = Math.min(dt, 0.1); t += dt; sp = damp(sp, speed01, 10, dt); cr = damp(cr, carrying ? 1 : 0, 12, dt);
      if (sp > 0.02) ph += dt * (o.rate * 0.45 + o.rate * 0.75 * sp);
      const run = Math.min(1, sp * 1.5), s = Math.sin(ph), br = Math.sin(t * 2.3) * (1 - run);
      legs[0].rotation.x = s * o.stride * run; legs[1].rotation.x = -s * o.stride * run;
      rig.position.y = Math.abs(Math.cos(ph)) * 0.05 * run; rig.rotation.z = s * 0.06 * run; rig.scale.y = 1 + br * 0.012;
      arms.forEach((a, i) => { const d = i ? 1 : -1; a.rotation.x = (d * s * 0.7 * run) * (1 - cr) + o.arm * cr; a.rotation.z = d * (o.rest + br * 0.04) * (1 - cr) - d * 0.12 * cr; });
      head.rotation.x = Math.sin(ph * 2) * o.nod * run + br * 0.02; head.rotation.y = Math.sin(t * 0.8) * 0.16 * (1 - run); head.rotation.z = -s * 0.04 * run + Math.sin(t * 0.55) * 0.05 * (1 - run);
      if (tl) { tl.rotation.y = Math.sin(t * 2.6) * 0.22 + s * 0.2 * run; tl.rotation.x = br * 0.05; }
    }
    update(0.0001);
    return { group, hands, update };
  }

  function duckling() {
    const group = new T.Group(), rig = at(group, new T.Group()), Y = '#ffd93b';
    at(rig, mesh('duck_body', b => {
      b.add(loft([[-0.2, 0.2, 0.05, 0.04], [-0.14, 0.16, 0.16, 0.14], [-0.03, 0.135, 0.25, 0.21], [0.08, 0.135, 0.22, 0.2], [0.15, 0.15, 0.1, 0.1]], 12), Y);
      for (const s of [-1, 1]) b.ball(0.075, '#f7bd22', { x: s * 0.12, y: 0.15, z: -0.02, seg: 8, sx: 0.4, sy: 0.75, sz: 1.2, rx: 0.25 });
    }));
    const head = at(rig, mesh('duck_head', b => {
      b.ball(0.115, Y, { y: 0.08, seg: 12 }); b.ball(0.055, '#ff8c2b', { y: 0.06, z: 0.12, seg: 8, sx: 1.1, sy: 0.5, sz: 1 }); eyes(b, 0.062, 0.1, 0.085, 0.022);
      b.add(tube([[0, 0.18, 0], [0.01, 0.23, -0.02], [0.03, 0.235, -0.05]], 0.014, 5, 5), Y); blush(b, 0.085, 0.055, 0.07);
    }), 0, 0.2, 0.09);
    const feet = [-1, 1].map(s => at(rig, mesh('duck_foot', b => { b.cyl(0.016, 0.016, 0.07, '#ff8c2b', { y: -0.025, seg: 5 }); b.add(soft(0.08, 0.02, 0.1, 0.01), '#ff8c2b', { y: -0.055, z: 0.02 }); }), s * 0.055, 0.066, 0));
    let t = Math.random() * 9, ph = 0, sp = 0;
    function update(dt, speed01 = 0) {
      dt = Math.min(dt, 0.1); t += dt; sp = damp(sp, speed01, 10, dt); if (sp > 0.02) ph += dt * (8 + 10 * sp);
      const run = Math.min(1, sp * 1.5), s = Math.sin(ph);
      rig.rotation.z = s * 0.17 * run; rig.position.y = Math.abs(s) * 0.03 * run; feet[0].rotation.x = s * 0.8 * run; feet[1].rotation.x = -s * 0.8 * run;
      head.rotation.y = Math.sin(t * 1.3) * 0.4 * (1 - run); head.rotation.x = Math.sin(t * 2.1) * 0.06; head.position.z = 0.09 + Math.cos(ph * 2) * 0.012 * run;
    }
    update(0.0001);
    return { group, update };
  }

  return { item, itemH, capybara, hat, parcel, animal, duckling, CUSTOMERS: ['bunny', 'frog', 'fox', 'bear', 'cat', 'panda', 'hedgehog', 'raccoon'], ITEM_KEYS: Object.keys(ITEMS), HAT_KEYS: Object.keys(HATS) };
})();
