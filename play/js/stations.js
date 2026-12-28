// Crumbybara: every station, the compost bin and the four worlds around them.
const Stations = (() => {
  const T = THREE, PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------- small kit on top of Geo ----------
  // Same calls as Geo.b(), but thin or small boxes use far fewer triangles.
  const chamfer = (w, h, d, r) => {
    r = Math.min(r === undefined ? 0.08 : r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, nn = g.attributes.normal, a = new T.Vector3(), c = new T.Vector3(), H = [w / 2, h / 2, d / 2], cl = T.MathUtils.clamp;
    const map = (t, k) => Math.sign(t) * (Math.abs(t) > 0.9 ? k : k - r);
    for (let i = 0; i < p.count; i++) {
      a.set(map(p.getX(i), H[0]), map(p.getY(i), H[1]), map(p.getZ(i), H[2])); c.set(cl(a.x, r - H[0], H[0] - r), cl(a.y, r - H[1], H[1] - r), cl(a.z, r - H[2], H[2] - r));
      a.sub(c); if (a.lengthSq() > 1e-9) a.normalize(); else a.set(nn.getX(i), nn.getY(i), nn.getZ(i)); nn.setXYZ(i, a.x, a.y, a.z); p.setXYZ(i, c.x + a.x * r, c.y + a.y * r, c.z + a.z * r);
    }
    return g;
  };
  const mk = () => {
    const b = Geo.b(), big = b.box;
    b.box = function (w, h, d, c, o = {}) { const m = Math.min(w, h, d); return m < 0.075 ? this.add(boxG, c, { ...o, s: 0, sx: w * (o.s || 1), sy: h * (o.s || 1), sz: d * (o.s || 1) }) : m > 0.4 && o.r > 0.13 ? big.call(this, w, h, d, c, o) : this.add(chamfer(w, h, d, o.r), c, o); };
    return b;
  };
  const planeG = new T.PlaneGeometry(1, 1), boxG = new T.BoxGeometry(1, 1, 1);
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true });
  const glassMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false });
  const puffMat = new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#777777', transparent: true, opacity: 0.75, depthWrite: false });
  const puffG = new T.SphereGeometry(0.2, 9, 7);
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const mix = (a, b, k) => '#' + new T.Color(a).lerp(new T.Color(b), k).getHexString();
  // cheap flat box (12 triangles)
  const slab = (b, w, h, d, c, o = {}) => b.add(boxG, c, { ...o, sx: w, sy: h, sz: d });
  // flat rectangle on the ground
  const quad = (b, x, z, w, d, y, c, ry = 0) => {
    if (!ry) return b.add(planeG, c, { x, y, z, rx: -PI / 2, sx: w, sy: d });
    const g = new T.PlaneGeometry(w, d); g.rotateX(-PI / 2); return b.add(g, c, { x, y, z, ry });
  };
  // big flat areas are cut into cells: one giant triangle loses depth precision and covers what lies on it
  const field = (b, x, z, w, d, y, c) => { const g = new T.PlaneGeometry(w, d, Math.ceil(w / 5), Math.ceil(d / 5)); g.rotateX(-PI / 2); return b.add(g, c, { x, y, z }); };
  const disc = (b, x, z, r, y, c, o = {}) => b.add(new T.CircleGeometry(r, o.seg || 20), c, { x, y, z, rx: -PI / 2, sx: o.sx || 1, sy: o.sz || 1 });
  const face = (b, x, y, z, r, c, seg = 18) => b.add(new T.CircleGeometry(r, seg), c, { x, y, z });
  // small plate lying flat on a ball (a = angle round, e = height angle)
  const plate = (b, w, h, d, c, y, z, r, sy, sz, a, e) => { const g = new T.BoxGeometry(w, h, d); g.rotateX(-e); return b.add(g, c, { x: Math.cos(a) * Math.cos(e) * r, y: y + Math.sin(e) * r * sy, z: z + Math.sin(a) * Math.cos(e) * r * sz, ry: PI / 2 - a }); };
  const starG = (R, r, h) => {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
    const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.translate(0, 0, -h / 2); return g;
  };
  // wobbly flat blob, used for ponds and grass patches
  const blob = (b, x, z, rx, rz, y, c, seed = 1) => {
    const n = 40, g = new T.CircleGeometry(1, n), p = g.attributes.position;
    for (let i = 1; i < p.count; i++) { const a = (i - 1) / n * PI * 2, k = 1 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2.3); p.setXY(i, Math.cos(a) * k, Math.sin(a) * k); }
    return b.add(g, c, { x, y, z, rx: -PI / 2, sx: rx, sy: rz });
  };

  const STYLE = {
    pond:   { wood: '#c98a4f', wood2: '#e9bd82', main: '#ff8f7a', alt: '#74c7b4', trim: '#fff4dd', dark: '#7d5232' },
    spring: { wood: '#7a4e35', wood2: '#c39a66', main: '#3f8f86', alt: '#f0a98f', trim: '#fbe9d2', dark: '#46302a' },
    snow:   { wood: '#8a5636', wood2: '#c68f5c', main: '#c9474f', alt: '#5b8fbd', trim: '#fffaf2', dark: '#553626' },
    harbor: { wood: '#5a4488', wood2: '#8d70bd', main: '#ec6f91', alt: '#2fb0a8', trim: '#ffe3a8', dark: '#352a5c' },
  };
  const TINT = {
    wheat: '#eebf4d', berry: '#e2477a', egg: '#fff0d8', rice: '#f6f2e2', yuzu: '#ffd23e', tea: '#6db04f', honey: '#f6a821', cocoa: '#8b4f2f', milk: '#f4f8ff', cinnamon: '#b5623a',
    sugar: '#a9d46a', coconut: '#8a5c3d', mango: '#ff9d3c', starfruit: '#ffe45c', bread: '#e6a04e', tart: '#e2477a', cupcake: '#ff9fc0', mochi: '#ffd3dd', yuzucake: '#ffd23e', matcha: '#86bd5b',
    castella: '#f0a93b', hotcocoa: '#8b4f2f', cinnaroll: '#c9753f', brownie: '#5b3322', cheesecake: '#fff0c2', donut: '#ff8fbe', macaroon: '#f4e3cb', mangopie: '#ff9d3c', starcake: '#8f7bff',
  };
  const wrap = (group, slots, update) => ({ group, slots, update: update || (() => {}) });

  // ================= GROW =================
  const tuft = (b, x, z, h, stalk, head, n, R) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2 + x * 3, tilt = 0.16, hx = x + Math.cos(a) * 0.09, hz = z + Math.sin(a) * 0.09, k = h * (0.85 + 0.25 * R());
      b.add(new T.CylinderGeometry(0.022, 0.03, k, 4, 1, true), stalk, { x: hx, y: k / 2, z: hz, rz: -Math.cos(a) * tilt, rx: Math.sin(a) * tilt });
      if (head) b.ball(0.085, head, { seg: 5, x: hx + Math.cos(a) * 0.09, y: k + 0.07, z: hz + Math.sin(a) * 0.09, sx: 0.85, sy: 1.9, sz: 0.85 });
    }
  };
  const smallTree = (b, x, z, h, r, trunk, leaf, fruit, fr = 0.1) => {
    b.cyl(0.07, 0.11, h, trunk, { seg: 7, x, y: h / 2, z });
    b.ball(r, leaf, { seg: 9, x, y: h + r * 0.5, z, sy: 0.85 }).ball(r * 0.68, mix(leaf, '#ffffff', 0.14), { seg: 8, x: x - r * 0.4, y: h + r * 0.8, z: z + r * 0.25, sy: 0.85 });
    if (fruit) for (let i = 0; i < 6; i++) { const a = i * 1.05 + x; b.ball(fr, fruit, { seg: 7, x: x + Math.cos(a) * r * 0.86, y: h + r * (0.45 + 0.35 * (i % 2)), z: z + Math.sin(a) * r * 0.86 }); }
  };
  const hen = (b, x, z, ry, c) => {
    const p = (f, s, y) => ({ x: x + Math.sin(ry) * f + Math.cos(ry) * s, y, z: z + Math.cos(ry) * f - Math.sin(ry) * s, ry });
    b.ball(0.27, c, { seg: 10, ...p(0, 0, 0.32), sy: 0.9, sz: 1.2 }).ball(0.16, c, { seg: 9, ...p(0.24, 0, 0.6) });
    { const g = new T.SphereGeometry(0.2, 8, 6); g.scale(0.45, 1.15, 0.7); g.rotateX(-0.6); b.add(g, mix(c, '#7a4a2a', 0.25), p(-0.32, 0, 0.5)); }
    b.cone(0.055, 0.13, '#ffab2e', { seg: 6, ...p(0.43, 0, 0.59), rx: PI / 2 });
    b.ball(0.065, '#e8433f', { seg: 6, ...p(0.2, 0, 0.77), sz: 1.7 }).ball(0.05, '#e8433f', { seg: 5, ...p(0.36, 0, 0.48) });
    for (const s of [-1, 1]) {
      b.ball(0.028, '#2b2230', { seg: 5, ...p(0.33, s * 0.1, 0.64) }).ball(0.15, mix(c, '#7a4a2a', 0.16), { seg: 7, ...p(-0.03, s * 0.21, 0.34), sx: 0.4, sz: 1.3 });
      b.add(new T.CylinderGeometry(0.022, 0.022, 0.14, 5), '#ffab2e', p(0.02, s * 0.1, 0.07));
    }
  };
  const grazer = (b, x, z, ry, goat) => {
    const c = goat ? '#e9dcc8' : '#fffaf2', d = goat ? '#b98c62' : '#5a4038', k = goat ? 0.8 : 1;
    const p = (f, s, y) => ({ x: x + (Math.sin(ry) * f + Math.cos(ry) * s) * k, y: y * k, z: z + (Math.cos(ry) * f - Math.sin(ry) * s) * k, ry, s: k });
    b.box(0.62, 0.56, 1.0, c, { r: 0.24, ...p(0, 0, 0.62) }).box(0.42, 0.4, 0.44, c, { r: 0.16, ...p(0.66, 0, 0.92) });
    b.box(0.36, 0.22, 0.2, goat ? c : '#f7b7a6', { r: 0.1, ...p(0.88, 0, 0.82) });
    for (const s of [-1, 1]) {
      for (const f of [-0.33, 0.33]) b.add(new T.CylinderGeometry(0.09, 0.08, 0.4, 7), f > 0 ? c : d, p(f, s * 0.19, 0.2));
      b.ball(0.035, '#2b2230', { seg: 6, ...p(0.88, s * 0.13, 0.98) });
      const e = p(0.6, s * 0.28, 1.0); b.add(new T.SphereGeometry(0.1, 7, 5), d, { ...e, sx: 1.5 * k, sy: 0.6 * k, sz: 0.8 * k });
      b.cone(0.05, goat ? 0.3 : 0.16, '#d8c39a', { seg: 6, ...p(goat ? 0.52 : 0.62, s * 0.13, goat ? 1.24 : 1.18), rx: goat ? -0.5 : 0 });
    }
    const patch = (f, s, y, r) => { const e = p(f, s, y); b.add(new T.SphereGeometry(r, 9, 7), d, { ...e, sx: 0.5 * k, sy: 0.8 * k, sz: 1.1 * k }); };
    if (goat) b.cone(0.07, 0.22, '#fffaf2', { seg: 6, ...p(0.84, 0, 0.64), rx: PI });
    else { patch(-0.12, 0.23, 0.72, 0.21); patch(0.2, -0.24, 0.66, 0.19); b.ball(0.2, d, { seg: 9, ...p(-0.2, -0.05, 0.86), s: 0, sx: k, sy: 0.32 * k, sz: 1.2 * k }); b.ball(0.13, '#f7b7a6', { seg: 7, ...p(-0.15, 0, 0.35) }); }
    b.ring(0.23, 0.035, goat ? '#4fa9a0' : '#e8433f', { seg: 12, ...p(0.5, 0, 0.82), rx: 0.5 }).ball(0.075, '#ffc93c', { seg: 7, ...p(0.72, 0, 0.66) });
  };

  const CROPS = {
    wheat(b, R) { for (const z of [-1.18, 0.02, 1.2]) for (let i = 0; i < 8; i++) tuft(b, -1.52 + i * 0.435, z, z > 1 ? 0.4 : 0.62, '#d9b04a', '#f4c650', 4, R); },
    berry(b) {
      for (const [x, z, k] of [[-1.35, -1.05, 1], [-0.45, -1.1, 0.9], [0.45, -1.05, 1], [1.35, -1.1, 0.95], [-1.45, 0.05, 0.75], [0, 0, 0.8], [1.45, 0.05, 0.75], [-0.9, 1.22, 0.55], [0.9, 1.22, 0.55]]) {
        b.ball(0.38 * k, '#4a9a50', { seg: 9, x, y: 0.28 * k, z, sy: 0.9 }).ball(0.25 * k, '#66b862', { seg: 8, x: x + 0.14 * k, y: 0.46 * k, z: z + 0.08 });
        for (let i = 0; i < 7; i++) { const a = i * 0.9 + x; b.ball(0.075, i % 3 ? '#e2477a' : '#ff7fa3', { seg: 6, x: x + Math.cos(a) * 0.34 * k, y: (0.28 + 0.22 * (i % 2)) * k, z: z + Math.sin(a) * 0.34 * k }); }
      }
    },
    egg(b) { hen(b, -1.25, 0.02, 0.6, '#fff6e6'); hen(b, 0.05, -0.1, -0.5, '#d98d55'); hen(b, 1.3, 0.05, -0.9, '#fff6e6'); hen(b, 0.7, -1.15, 0.3, '#8d6250'); },
    rice(b, R) { for (const z of [-1.1, 0.02, 1.12]) for (let i = 0; i < 8; i++) tuft(b, -1.4 + i * 0.4, z, z > 1 ? 0.36 : 0.55, '#6fbf52', i % 2 ? '#dfd27a' : '#a5d166', 4, R); },
    yuzu(b) { for (const x of [-1.25, 0, 1.25]) smallTree(b, x, -1.12, 0.42, 0.44, '#7a5238', '#3f9455', '#ffd23e', 0.12); for (const x of [-0.8, 0.8]) smallTree(b, x, 0.02, 0.25, 0.3, '#7a5238', '#4fa75f', '#ffd23e', 0.1); },
    tea(b) { for (const z of [-1.15, 0.0, 1.2]) { const r = z > 1 ? 0.18 : 0.27; for (let i = 0; i < 3; i++) { const x = -1.08 + i * 1.08; b.box(1.0, r * 1.9, r * 2, i % 2 ? '#549a43' : '#4a8f40', { r: r * 0.9, x, y: r * 0.95, z }); for (let j = 0; j < 5; j++) b.ball(0.075, '#a4dc6c', { seg: 5, x: x - 0.36 + j * 0.18, y: r * 1.9, z: z + (j % 2 ? 0.08 : -0.08), sy: 1.4 }); } } },
    honey(b) {
      for (const [x, c] of [[-1.2, '#ffd98a'], [0, '#f7b7a6'], [1.2, '#a9dccf']]) {
        for (const s of [-0.24, 0.24]) slab(b, 0.08, 0.16, 0.5, '#7a5238', { x: x + s, y: 0.08, z: -1.05 });
        b.box(0.7, 0.3, 0.6, c, { r: 0.05, x, y: 0.3, z: -1.05 }).box(0.66, 0.26, 0.56, mix(c, '#ffffff', 0.4), { r: 0.05, x, y: 0.58, z: -1.05 }).box(0.8, 0.1, 0.7, '#8c6a4a', { r: 0.04, x, y: 0.76, z: -1.05 });
        slab(b, 0.32, 0.06, 0.03, '#3a2720', { x, y: 0.24, z: -0.745 });
      }
      for (let i = 0; i < 16; i++) { const x = -1.6 + (i % 8) * 0.457, z = i < 8 ? 0.05 : 1.25, c = ['#ff8fb0', '#fff', '#a78bfa', '#ffb347'][i % 4]; b.add(new T.CylinderGeometry(0.02, 0.02, 0.22, 4), '#4f9d55', { x, y: 0.11, z }); b.ball(0.095, c, { seg: 7, x, y: 0.25, z, sy: 0.5 }).ball(0.045, '#ffd23e', { seg: 5, x, y: 0.29, z }); }
    },
    cocoa(b) { for (const [x, z, k] of [[-1.3, -1.1, 1], [-0.1, -1.15, 1.05], [1.2, -1.1, 0.95], [-0.7, 0.02, 0.7], [0.7, 0.02, 0.7]]) { smallTree(b, x, z, 0.55 * k, 0.42 * k, '#6b4630', '#3d8a5c'); for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; b.ball(0.095, i % 2 ? '#d9782f' : '#a8452c', { seg: 7, x: x + Math.cos(a) * 0.17, y: (0.24 + 0.1 * (i % 2)) * k + 0.05, z: z + Math.sin(a) * 0.17, sy: 1.6 }); b.ball(0.085, '#e58b38', { seg: 6, x: x + Math.cos(a) * 0.38 * k, y: 0.72 * k, z: z + Math.sin(a) * 0.38 * k, sy: 1.6 }); } } },
    milk(b, R, st) { if (st.id === 'milk2') { grazer(b, -0.95, -0.35, 0.7, true); grazer(b, 0.85, -0.5, -0.55, true); } else grazer(b, 0, -0.35, 0.75, false); },
    cinnamon(b) {
      for (const [x, z, k] of [[-1.3, -1.1, 1], [0, -1.15, 1.1], [1.3, -1.1, 1], [-0.75, 0, 0.75], [0.75, 0, 0.75]]) {
        for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.5, h = 0.7 * k; b.add(new T.CylinderGeometry(0.05, 0.065, h, 6), i % 2 ? '#b5623a' : '#cf7d4b', { x: x + Math.cos(a) * 0.12, y: h / 2, z: z + Math.sin(a) * 0.12, rz: -Math.cos(a) * 0.2, rx: Math.sin(a) * 0.2 }); b.ball(0.2 * k, i % 2 ? '#5f9e62' : '#d98a55', { seg: 7, x: x + Math.cos(a) * 0.24 * k, y: h + 0.1, z: z + Math.sin(a) * 0.24 * k, sy: 0.7 }); }
      }
      for (const x of [-1.2, 1.2]) for (let i = 0; i < 3; i++) b.add(new T.CylinderGeometry(0.06, 0.06, 0.5, 7), i ? '#b5623a' : '#d08150', { x: x, y: i === 2 ? 0.16 : 0.06, z: 1.2 + (i === 2 ? 0 : i ? 0.07 : -0.07), rz: PI / 2 });
    },
    sugar(b, R) {
      for (const z of [-1.15, 0.03]) for (let i = 0; i < 6; i++) {
        const x = -1.45 + i * 0.58, H = (z < 0 ? 0.95 : 0.6) * (0.9 + 0.2 * R());
        for (let j = 0; j < 2; j++) { const xx = x + (j ? 0.1 : -0.08), hh = H * (j ? 0.85 : 1); for (let k = 0; k < 3; k++) b.add(new T.CylinderGeometry(0.05, 0.06, hh / 3, 6), k % 2 ? '#b9d873' : '#8fbf5a', { x: xx, y: hh * (k + 0.5) / 3, z }); for (let l = 0; l < 3; l++) { const a = l * 2.1 + i; b.add(new T.ConeGeometry(0.07, 0.5, 4), '#58b06a', { x: xx + Math.cos(a) * 0.17, y: hh + 0.1, z: z + Math.sin(a) * 0.17, rz: -Math.cos(a) * 0.95, rx: Math.sin(a) * 0.95 }); } }
      }
    },
    coconut(b) {
      for (const [x, z, k] of [[-1.25, -1.05, 1], [0.05, -1.15, 1.12], [1.3, -1.05, 1], [0, 0.0, 0.62]]) {
        for (let i = 0; i < 3; i++) b.add(new T.CylinderGeometry(0.08, 0.11, 0.34 * k, 7), i % 2 ? '#a57a56' : '#8d6546', { x: x + i * 0.03, y: 0.34 * k * (i + 0.5), z });
        const y = 1.03 * k; for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; b.add(new T.SphereGeometry(0.3 * k, 7, 5), i % 2 ? '#3fa37c' : '#56ba88', { x: x + 0.06 + Math.cos(a) * 0.32 * k, y: y - 0.02, z: z + Math.sin(a) * 0.32 * k, ry: -a, rz: -0.45, sy: 0.18, sz: 0.36 }); }
        for (let i = 0; i < 3; i++) b.ball(0.1, '#7a4c30', { seg: 7, x: x + 0.06 + Math.cos(i * 2.1 + 0.5) * 0.13, y: y - 0.13, z: z + Math.sin(i * 2.1 + 0.5) * 0.13 });
      }
      for (const x of [-1.2, 1.15]) b.ball(0.17, '#7a4c30', { seg: 8, x, y: 0.12, z: 1.2 }).ball(0.13, '#fff8ea', { seg: 8, x: x + 0.3, y: 0.08, z: 1.22, sy: 0.7 });
    },
    mango(b) { for (const [x, z, h, r] of [[-1.15, -1.05, 0.5, 0.5], [0.1, -1.15, 0.55, 0.5], [1.25, -1.05, 0.5, 0.48], [-0.6, 0.02, 0.24, 0.3], [0.75, 0.02, 0.24, 0.3]]) smallTree(b, x, z, h, r, '#6d4a3c', '#2f8f6c', '#ff9d3c', 0.12); },
    starfruit(b) {
      for (const x of [-1.5, 0, 1.5]) slab(b, 0.09, 1.15, 0.09, '#b99be0', { x, y: 0.57, z: -1.2 });
      for (const y of [0.6, 1.1]) slab(b, 3.2, 0.07, 0.07, '#b99be0', { x: 0, y, z: -1.2 });
      for (let i = 0; i < 9; i++) b.ball(0.24, i % 2 ? '#3d9f8a' : '#54b99b', { seg: 7, x: -1.4 + i * 0.35, y: 1.05 + 0.1 * (i % 3), z: -1.15, sy: 0.75 });
      for (let i = 0; i < 5; i++) b.ball(0.2, '#3d9f8a', { seg: 7, x: -1.4 + i * 0.7, y: 0.14, z: 0.02, sy: 0.8 });
      const s = starG(0.17, 0.08, 0.09); for (let i = 0; i < 7; i++) b.add(s, i % 2 ? '#ffe45c' : '#fff2a0', { x: -1.35 + i * 0.45, y: 0.72 + 0.2 * (i % 2), z: -0.98 });
    },
  };

  function grow(st, level) {
    const g = new T.Group(), R = rng(7 + st.id.length * 13 + st.item.length), it = st.item, snow = level.key === 'snow';
    const bed = mk(), soil = level.theme.soil, pasture = it === 'milk' || it === 'egg' || it === 'honey';
    const base = it === 'rice' ? '#7fc3d1' : pasture ? (snow ? '#a9cf8f' : mix(level.theme.ground, it === 'egg' ? '#f2d58a' : '#c9ec8a', 0.5)) : soil;
    const edge = it === 'rice' ? '#8a6f55' : pasture ? mix(base, '#4f7f3a', 0.25) : mix(soil, '#3a2015', 0.25);
    bed.box(3.6, 0.1, 3.0, edge, { r: 0.05, y: 0.0 }); quad(bed, 0, 0, 3.4, 2.8, 0.056, base);
    const zs = [-0.56, 0.62], xs = [-1.2, -0.4, 0.4, 1.2], items = [];
    for (const z of zs) for (const x of xs) items.push(V(x, it === 'egg' ? 0.12 : 0.1, z));
    if (!pasture && it !== 'rice') for (const z of [-1.15, 0.02, 1.2]) bed.box(3.3, 0.12, 0.34, mix(soil, '#ffffff', 0.12), { r: 0.06, y: 0.06, z });
    if (it === 'rice') for (let i = 0; i < 9; i++) quad(bed, -1.3 + (i * 0.77) % 2.7, -1 + (i * 0.53) % 2.1, 0.34, 0.04, 0.062, '#d3f0f4');
    if (it === 'egg') for (const p of items) bed.ring(0.23, 0.07, '#e8bd5a', { seg: 9, x: p.x, y: 0.08, z: p.z, rx: PI / 2 });
    if (it === 'milk') for (let i = 0; i < 12; i++) bed.cone(0.07, 0.2, i % 2 ? '#6fb35d' : '#8cc96c', { seg: 4, x: -1.6 + R() * 3.2, y: 0.12, z: i < 7 ? -1.35 + R() * 0.2 : 1.1 + R() * 0.25 });
    if (snow) for (let i = 0; i < 6; i++) bed.ball(0.3, '#ffffff', { seg: 8, x: (i % 2 ? 1.62 : -1.62), y: 0.02, z: -1.3 + (i >> 1) * 1.25, sy: 0.4, sx: 0.7 });
    g.add(bed.mesh({ cast: false }));
    const pb = mk(); CROPS[it](pb, R, st); const plants = pb.mesh(); plants.position.y = 0.05; g.add(plants);
    let bees = null, t = R() * 9;
    if (it === 'honey') {
      const q = mk(); for (let i = 0; i < 5; i++) { const a = i * 1.257, r = 0.8 + 0.25 * (i % 2), y = 0.9 + 0.18 * (i % 3); q.ball(0.09, '#ffc93c', { seg: 7, x: Math.cos(a) * r, y, z: Math.sin(a) * r * 0.8, sz: 1.2 }).ball(0.075, '#3a2720', { seg: 6, x: Math.cos(a) * r + 0.04, y, z: Math.sin(a) * r * 0.8 + 0.04 }).ball(0.07, '#ffffff', { seg: 5, x: Math.cos(a) * r, y: y + 0.1, z: Math.sin(a) * r * 0.8, sy: 0.3, sx: 1.6 }); }
      bees = q.mesh(); g.add(bees);
    }
    return wrap(g, { items }, (dt, s) => {
      t += dt; const k = (s && s.grow01) || 0;
      if (bees) { bees.rotation.y = t * 0.8; bees.position.y = Math.sin(t * 3) * 0.08; }
      else if (it === 'egg' || it === 'milk') { const h = Math.abs(Math.sin(t * (it === 'egg' ? 4 : 1.6))); plants.scale.y = 1 - 0.035 * h; plants.position.y = 0.05 + (it === 'egg' ? Math.max(0, k - 0.8) * 0.3 * h : 0); }
      else { plants.scale.y = 0.93 + 0.07 * k; plants.rotation.z = Math.sin(t * 1.3) * 0.008; plants.rotation.x = Math.sin(t * 1.7) * 0.01; }
    });
  }

  // ================= MAKE =================
  // Each machine draws into b (body) and g (glowing parts). Returns the moving part and where the puff leaves.
  const door = (b, g, y, z, r, frame) => { b.ring(r + 0.05, 0.07, frame, { x: 0, y, z }); face(g, 0, y, z + 0.012, r + 0.02, '#ffab3d'); face(g, 0, y - r * 0.25, z + 0.02, r * 0.6, '#ffe08a'); };
  const MACHINES = {
    'pond/oven1'(b, g) { // brick hearth
      b.box(1.5, 0.7, 1.55, '#d17f5a', { y: 0.35, r: 0.06 }).box(1.56, 0.12, 1.62, '#f3d9b0', { y: 0.72, r: 0.05 }).ball(0.74, '#e79a72', { y: 0.76, z: -0.08, seg: 16, sy: 1.05, sz: 0.93 });
      for (let row = 0; row < 4; row++) for (let i = 0, n = 11 - row * 2; i < n; i++) { const a = (i + (row % 2) / 2) / n * PI * 2, e = 0.16 + row * 0.3; plate(b, 0.27, 0.14, 0.05, (i * 5 + row) % 3 ? '#d57f58' : '#f3b18a', 0.76, -0.08, 0.735, 1.05, 0.93, a, e); }
      b.box(0.98, 0.72, 0.3, '#f3d9b0', { y: 1.02, z: 0.58, r: 0.14 }); door(b, g, 1.02, 0.74, 0.25, '#c96f4b');
      b.cyl(0.17, 0.2, 0.62, '#c96f4b', { x: 0.2, y: 1.72, z: -0.35 }).cyl(0.24, 0.24, 0.1, '#f3d9b0', { x: 0.2, y: 2.04, z: -0.35 });
      for (const [x, y] of [[-0.3, 0.16], [0, 0.16], [0.3, 0.16], [-0.15, 0.38], [0.15, 0.38]]) b.cyl(0.13, 0.13, 0.2, '#8d5a35', { seg: 9, x, y, z: 0.76, rx: PI / 2 }).cyl(0.09, 0.09, 0.21, '#e3b072', { seg: 9, x, y, z: 0.76, rx: PI / 2 });
      return { puff: V(0.2, 2.2, -0.35) };
    },
    'pond/oven2'(b, g) { // strawberry enamel range
      b.box(1.5, 1.15, 1.45, '#ea5570', { y: 0.68, r: 0.14 }).box(1.54, 0.1, 1.5, '#fff4dd', { y: 1.28, r: 0.05 }).box(1.3, 0.14, 1.25, '#6b4a45', { y: 0.07, r: 0.05 });
      b.box(1.1, 0.7, 0.1, '#fff4dd', { y: 0.62, z: 0.72, r: 0.05 }); g.box(0.84, 0.4, 0.04, '#ffab3d', { y: 0.6, z: 0.775, r: 0.02 }); b.cyl(0.035, 0.035, 0.8, '#d9dfe2', { seg: 8, y: 0.9, z: 0.82, rz: PI / 2 });
      for (const x of [-0.45, -0.15, 0.15, 0.45]) b.cyl(0.07, 0.07, 0.08, '#ffd46b', { seg: 10, x, y: 1.13, z: 0.74, rx: PI / 2 });
      b.cyl(0.42, 0.34, 0.14, '#d98d4a', { x: -0.22, y: 1.4, z: 0.12 }).cyl(0.35, 0.35, 0.05, '#d8325f', { x: -0.22, y: 1.47, z: 0.12 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.ball(0.08, i % 2 ? '#ff6f93' : '#c92752', { seg: 7, x: -0.22 + Math.cos(a) * 0.22, y: 1.51, z: 0.12 + Math.sin(a) * 0.22 }); } b.ball(0.12, '#fffaf0', { seg: 8, x: -0.22, y: 1.55, z: 0.12 });
      b.cyl(0.13, 0.13, 0.75, '#fff4dd', { x: 0.45, y: 1.65, z: -0.42 }).cone(0.24, 0.2, '#ea5570', { x: 0.45, y: 2.14, z: -0.42 });
      return { puff: V(0.45, 2.3, -0.42) };
    },
    'pond/oven3'(b, g) { // giant mint mixer
      b.box(1.4, 0.5, 1.5, '#fff4dd', { y: 0.25, r: 0.1 }).box(1.3, 0.12, 1.4, '#74c7b4', { y: 0.55, r: 0.06 }).box(0.6, 1.0, 0.5, '#74c7b4', { y: 1.05, z: -0.45, r: 0.16 });
      b.cyl(0.52, 0.34, 0.5, '#e6ecef', { y: 0.86, z: 0.2, seg: 20 }).ring(0.52, 0.045, '#ffffff', { y: 1.11, z: 0.2, rx: PI / 2 }).cyl(0.47, 0.47, 0.04, '#ffd0de', { y: 1.07, z: 0.2, seg: 20 });
      g.box(0.8, 0.12, 0.04, '#ffab3d', { y: 0.3, z: 0.755, r: 0.02 });
      const m = mk(); m.box(0.62, 0.46, 1.3, '#58b5a1', { y: 0.12, z: 0.35, r: 0.2 }).ring(0.235, 0.05, '#ffd46b', { y: 0.12, z: 0.86 }).ball(0.13, '#ff8f7a', { seg: 10, x: 0.34, y: 0.14, z: 0.2 }).cyl(0.06, 0.09, 0.42, '#c9d3d8', { seg: 8, y: -0.28, z: 0.65 }); for (const s of [-1, 1]) m.ball(0.14, '#dfe6ea', { seg: 8, x: s * 0.1, y: -0.45, z: 0.65, sx: 0.5 });
      return { mover: m, at: V(0, 1.6, -0.45), anim: (o, t, k) => { o.rotation.x = -0.12 + 0.1 * k * Math.sin(t * 9); o.position.x = 0.03 * k * Math.sin(t * 13); }, puff: V(0, 1.5, 0.3), pink: '#ffd9e4' };
    },
    'spring/oven1'(b, g) { // mochi mortar and mallet
      b.box(1.5, 0.3, 1.6, '#8f8a84', { y: 0.15, r: 0.1 }).cyl(0.62, 0.48, 0.75, '#a87345', { y: 0.65, z: 0.18, seg: 18 }).ring(0.56, 0.08, '#c39a66', { y: 1.03, z: 0.18, rx: PI / 2 }).cyl(0.52, 0.52, 0.06, '#8a5a35', { y: 0.98, z: 0.18 }).ball(0.44, '#fff3ee', { seg: 14, y: 1.0, z: 0.18, sy: 0.5 }).ring(0.56, 0.04, '#3f8f86', { y: 0.62, z: 0.18, rx: PI / 2 });
      for (const s of [-1, 1]) b.cyl(0.07, 0.09, 1.5, '#7a4e35', { seg: 8, x: s * 0.6, y: 1.0, z: -0.6 }); b.cyl(0.06, 0.06, 1.4, '#3f8f86', { seg: 8, y: 1.62, z: -0.6, rz: PI / 2 });
      for (const s of [-1, 1]) g.ball(0.13, '#ffbe6b', { seg: 9, x: s * 0.6, y: 1.86, z: -0.6, sy: 1.15 }); 
      const m = mk(); m.cyl(0.055, 0.055, 1.25, '#e3c08a', { seg: 8, z: 0.4, rx: PI / 2 }).cyl(0.19, 0.19, 0.62, '#c98a55', { y: -0.12, z: 0.82 }).cyl(0.2, 0.2, 0.1, '#f0a98f', { y: -0.4, z: 0.82 });
      return { mover: m, at: V(0, 1.62, -0.6), anim: (o, t, k) => { o.rotation.x = -0.35 + k * 0.42 * Math.max(-0.4, Math.sin(t * 6)); }, puff: V(0, 1.4, 0.2) };
    },
    'spring/oven2'(b, g) { // bamboo steamer tower
      b.box(1.5, 0.62, 1.5, '#6f665f', { y: 0.31, r: 0.12 }).box(1.4, 0.1, 1.4, '#9a8f86', { y: 0.66, r: 0.05 }); door(b, g, 0.33, 0.755, 0.17, '#4a4340');
      for (const y of [0.88, 1.2]) { b.cyl(0.63, 0.63, 0.29, '#d9ae6d', { y, seg: 22 }); for (const d of [-0.12, 0.12]) b.ring(0.63, 0.04, '#a87842', { y: y + d, rx: PI / 2, seg: 22 }); }
      const m = mk(); m.cyl(0.6, 0.66, 0.12, '#e8c587', { y: 0.06, seg: 22 }).ball(0.58, '#d9ae6d', { y: 0.1, sy: 0.32, seg: 16 }).ring(0.1, 0.035, '#7a4e35', { y: 0.33 }); for (let i = -2; i <= 2; i++) slab(m, 0.035, 0.05, 1.0 - Math.abs(i) * 0.12, '#a87842', { x: i * 0.2, y: 0.275 - Math.abs(i) * 0.03 }); m.ball(0.1, '#ffd23e', { seg: 8, x: 0.24, y: 0.3, z: 0.2 }).ball(0.09, '#ffe27a', { seg: 8, x: 0.4, y: 0.24, z: 0.1 });
      return { mover: m, at: V(0, 1.36, 0), anim: (o, t, k) => { o.position.y = 1.36 + 0.05 * k * Math.abs(Math.sin(t * 11)); o.rotation.z = 0.04 * k * Math.sin(t * 9); }, puff: V(-0.35, 1.7, 0.2) };
    },
    'spring/oven3'(b, g) { // tea mill
      b.box(1.45, 0.5, 1.45, '#7a4e35', { y: 0.25, r: 0.08 }).cyl(0.7, 0.72, 0.2, '#b9b3ab', { y: 0.6, seg: 22 }).ring(0.64, 0.06, '#d6d0c6', { y: 0.7, rx: PI / 2, seg: 24 }).cyl(0.58, 0.58, 0.04, '#9bce63', { y: 0.7, seg: 20 }).cyl(0.46, 0.46, 0.22, '#a39c93', { y: 0.82, seg: 20 });
      g.box(0.9, 0.12, 0.04, '#ffbe6b', { y: 0.26, z: 0.735, r: 0.02 }); b.box(0.26, 0.1, 0.2, '#d6d0c6', { y: 0.62, z: 0.74, r: 0.04 });
      const m = mk(); m.cyl(0.47, 0.47, 0.32, '#c7c1b8', { y: 0.16, seg: 20 }).cyl(0.3, 0.2, 0.1, '#8f8880', { y: 0.34 }).cyl(0.22, 0.22, 0.05, '#7fbf4d', { y: 0.385 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3; slab(m, 0.3, 0.03, 0.05, '#9a938a', { x: Math.cos(a) * 0.36, y: 0.325, z: Math.sin(a) * 0.36, ry: -a }); } m.cyl(0.05, 0.05, 0.55, '#7a4e35', { seg: 8, x: 0.52, y: 0.34, rz: 0.0 }).ball(0.09, '#f0a98f', { seg: 8, x: 0.52, y: 0.64 }).cyl(0.045, 0.045, 0.3, '#7a4e35', { seg: 7, x: 0.4, y: 0.18, rz: PI / 2 });
      return { mover: m, at: V(0, 0.94, 0), anim: (o, t, k, dt) => { o.rotation.y += dt * 3.2 * k; }, puff: V(0, 1.4, 0), pink: '#d8f0b4' };
    },
    'spring/oven4'(b, g) { // copper honey oven
      b.box(1.5, 0.95, 1.5, '#cf8250', { y: 0.55, r: 0.12 }).box(1.3, 0.14, 1.3, '#46302a', { y: 0.07, r: 0.05 }).box(1.54, 0.12, 1.54, '#f3c79a', { y: 1.04, r: 0.05 });
      b.box(1.12, 0.52, 0.08, '#7a4e35', { y: 0.55, z: 0.75, r: 0.04 }); for (const x of [-0.36, 0, 0.36]) g.box(0.27, 0.34, 0.04, '#ffab3d', { x, y: 0.55, z: 0.795, r: 0.02 });
      for (const s of [-1, 1]) b.cyl(0.05, 0.06, 0.4, '#7a4e35', { seg: 7, x: s * 0.36, y: 1.28, z: -0.3 }); 
      b.ball(0.46, '#f6a821', { y: 1.58, z: -0.25, sy: 0.88, seg: 14 }).cyl(0.26, 0.3, 0.12, '#fbe9d2', { y: 1.97, z: -0.25 }).ball(0.1, '#cf8250', { seg: 8, y: 2.08, z: -0.25 }).ring(0.47, 0.035, '#fbe9d2', { y: 1.58, z: -0.25, rx: PI / 2 }).cyl(0.05, 0.05, 0.34, '#fbe9d2', { seg: 8, y: 1.38, z: 0.24, rx: PI / 2 });
      b.box(0.8, 0.12, 0.42, '#fff0c2', { y: 1.15, z: 0.42, r: 0.04 }).box(0.8, 0.05, 0.42, '#a8602e', { y: 1.22, z: 0.42, r: 0.02 });
      const m = mk(); m.ball(0.075, '#ffc23c', { seg: 8, sy: 1.5 }); return { mover: m, at: V(0, 1.3, 0.42), anim: (o, t, k) => { const p = (t * 1.6) % 1; o.position.y = 1.4 - p * 0.18; o.scale.setScalar(k > 0.05 ? 0.5 + 0.6 * Math.min(1, p * 2) : 0.6); }, puff: V(-0.5, 1.3, -0.5) };
    },
    'snow/oven1'(b, g) { // cocoa cauldron
      b.box(1.5, 0.45, 1.5, '#8d8f99', { y: 0.22, r: 0.12 }).box(1.36, 0.1, 1.36, '#5d5f69', { y: 0.47, r: 0.04 }); door(b, g, 0.24, 0.755, 0.12, '#5d5f69');
      b.ball(0.68, '#c46a3c', { y: 0.92, sy: 0.75, seg: 18 }).cyl(0.62, 0.62, 0.16, '#c46a3c', { y: 1.28, seg: 22 }).ring(0.62, 0.075, '#e9a06c', { y: 1.37, rx: PI / 2, seg: 24 }).cyl(0.58, 0.58, 0.04, '#6b3a22', { y: 1.35, seg: 22 });
      for (const s of [-1, 1]) b.ring(0.14, 0.04, '#e9a06c', { x: s * 0.7, y: 1.12, ry: PI / 2, seg: 12 });
      const m = mk(); for (const [x, z] of [[0.3, 0.2], [-0.32, 0.12], [-0.05, 0.38], [0.1, -0.36]]) m.box(0.2, 0.14, 0.2, '#fffaf2', { x, y: 0.05, z, ry: x * 4, r: 0.05 }); m.ring(0.3, 0.03, '#93552f', { y: 0.01, rx: PI / 2, arc: 4, seg: 16 }).cyl(0.045, 0.045, 0.9, '#d9b27c', { seg: 8, x: -0.18, y: 0.42, z: -0.12, rz: 0.35 }).ball(0.08, '#c9474f', { seg: 8, x: -0.34, y: 0.86, z: -0.12 });
      return { mover: m, at: V(0, 1.37, 0), anim: (o, t, k, dt) => { o.rotation.y += dt * 2.6 * k; }, puff: V(0.1, 1.6, 0) };
    },
    'snow/oven2'(b, g) { // pot-belly stove with a swirl on top
      b.cyl(0.62, 0.72, 0.14, '#4a4f5c', { y: 0.12, seg: 20 }).ball(0.74, '#5b8fbd', { y: 0.72, sy: 0.85, seg: 18 }).cyl(0.66, 0.66, 0.12, '#4a4f5c', { y: 1.26, seg: 22 }).ring(0.735, 0.045, '#fffaf2', { y: 0.72, rx: PI / 2, seg: 24 }); door(b, g, 0.7, 0.76, 0.24, '#4a4f5c');
      b.cyl(0.12, 0.12, 0.75, '#4a4f5c', { y: 1.65, z: -0.42 }).cyl(0.19, 0.19, 0.08, '#fffaf2', { y: 2.02, z: -0.42 });
      const m = mk(); m.cyl(0.42, 0.4, 0.22, '#e6a866', { y: 0.11, seg: 20 }); for (let i = 0; i < 22; i++) { const a = i * 0.62, r = 0.36 - i * 0.015; m.ball(0.055, '#8f4a26', { seg: 5, x: Math.cos(a) * r, y: 0.225, z: Math.sin(a) * r, sy: 0.7 }); } for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; m.ball(0.12, '#fffaf2', { seg: 8, x: Math.cos(a) * 0.3, y: 0.23, z: Math.sin(a) * 0.3, sy: 0.35 }); }
      return { mover: m, at: V(0, 1.32, 0.15), anim: (o, t, k, dt) => { o.rotation.y -= dt * 1.8 * k; }, puff: V(0, 2.2, -0.42) };
    },
    'snow/oven3'(b, g) { // log cabin oven
      for (let i = 0; i < 4; i++) { const y = 0.16 + i * 0.27, c = i % 2 ? '#a5683f' : '#8a5636'; for (const s of [-1, 1]) b.cyl(0.14, 0.14, 1.5, c, { seg: 9, y, z: s * 0.6, rz: PI / 2 }).cyl(0.14, 0.14, 1.36, c, { seg: 9, x: s * 0.6, y: y, rx: PI / 2 }); }
      slab(b, 1.2, 1.1, 1.2, '#6a412a', { y: 0.55 }); b.box(0.86, 0.72, 0.12, '#c68f5c', { y: 0.55, z: 0.74, r: 0.04 }); g.box(0.62, 0.48, 0.05, '#ff9a3d', { y: 0.53, z: 0.79, r: 0.02 }); slab(b, 0.05, 0.48, 0.03, '#c68f5c', { y: 0.53, z: 0.825 }); slab(b, 0.62, 0.05, 0.03, '#c68f5c', { y: 0.53, z: 0.825 });
      for (const s of [-1, 1]) b.box(1.7, 0.13, 1.02, '#fffaf2', { y: 1.42, z: s * 0.42, rx: s * 0.62, r: 0.06 }).ball(0.12, '#ffffff', { seg: 7, x: s * 0.5, y: 1.14, z: 0.85 });
      b.cyl(0.07, 0.07, 1.7, '#ffffff', { seg: 8, y: 1.72, rz: PI / 2 }).box(0.3, 0.55, 0.3, '#c9474f', { x: 0.4, y: 1.78, z: -0.32, r: 0.03 }).box(0.38, 0.1, 0.38, '#ffffff', { x: 0.4, y: 2.06, z: -0.32, r: 0.04 }).box(0.42, 0.1, 0.36, '#4d2a1b', { x: -0.35, y: 1.52, z: 0.34, rx: 0.62, r: 0.03 });
      return { puff: V(0.4, 2.2, -0.32) };
    },
    'snow/oven4'(b, g) { // igloo chiller
      b.cyl(0.75, 0.75, 0.16, '#5b8fbd', { y: 0.08, seg: 22 }).ball(0.74, '#f4fbff', { y: 0.45, sy: 1.12, seg: 18 }).cyl(0.74, 0.74, 0.32, '#f4fbff', { y: 0.3, seg: 22 });
      for (const [y, r] of [[0.45, 0.745], [0.75, 0.695], [1.02, 0.55]]) b.ring(r, 0.022, '#a9cbe6', { y, rx: PI / 2, seg: 26 }); for (let i = 0; i < 14; i++) { const a = i / 7 * PI * 2 + (i > 6 ? 0.4 : 0), up = i > 6; slab(b, 0.03, 0.27, 0.03, '#a9cbe6', { x: Math.cos(a) * (up ? 0.63 : 0.725), y: up ? 0.89 : 0.6, z: Math.sin(a) * (up ? 0.63 : 0.725), rz: up ? Math.cos(a) * 0.45 : 0, rx: up ? -Math.sin(a) * 0.45 : 0 }); }
      b.cyl(0.4, 0.4, 0.42, '#dcedf9', { y: 0.45, z: 0.62, rx: PI / 2 }).ring(0.36, 0.07, '#5b8fbd', { y: 0.45, z: 0.83 }); face(g, 0, 0.45, 0.835, 0.34, '#8fe3ff'); face(g, 0, 0.45, 0.842, 0.18, '#dcfaff');
      const m = mk(); m.cyl(0.05, 0.05, 0.2, '#c9474f', { seg: 8, y: 0.05 }); for (let i = 0; i < 3; i++) m.pill(0.045, 0.52, '#9fd6f5', { y: 0.2, rx: PI / 2, ry: 0, rz: i * PI / 3 }); m.ball(0.1, '#ffffff', { seg: 8, y: 0.22 });
      return { mover: m, at: V(0, 1.28, 0), anim: (o, t, k, dt) => { o.rotation.y += dt * 4 * k; }, puff: V(0, 0.8, 0.9), cold: true };
    },
    'harbor/oven1'(b, g) { // donut fryer carousel
      b.cyl(0.74, 0.7, 0.78, '#ec6f91', { y: 0.41, seg: 24 }).ring(0.72, 0.07, '#ffe3a8', { y: 0.8, rx: PI / 2, seg: 26 }).cyl(0.68, 0.68, 0.04, '#f2b544', { y: 0.79, seg: 24 }).ring(0.735, 0.04, '#ffe3a8', { y: 0.16, rx: PI / 2, seg: 26 }).cyl(0.07, 0.07, 1.1, '#ffe3a8', { seg: 9, y: 1.2 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI + 0.17; g.ball(0.065, i % 2 ? '#fff0a8' : '#8ff0e0', { seg: 7, x: Math.cos(a) * 0.74, y: 0.5, z: Math.sin(a) * 0.74 }); }
      const m = mk(); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, x = Math.cos(a) * 0.44, z = Math.sin(a) * 0.44; m.ring(0.14, 0.075, i % 2 ? '#d98d4a' : '#f0b26c', { seg: 12, x, y: -0.88, z, rx: PI / 2 }); }
      m.cone(0.62, 0.36, '#2fb0a8', { y: 0.12, seg: 10 }).ring(0.6, 0.05, '#ffe3a8', { y: -0.05, rx: PI / 2, seg: 20 }).ring(0.24, 0.12, '#ff8fbe', { y: 0.45, seg: 16 }); for (let i = 0; i < 7; i++) m.ball(0.035, ['#fff', '#ffe45c', '#7fe0d4'][i % 3], { seg: 5, x: Math.cos(i * 0.9) * 0.24, y: 0.45 + Math.sin(i * 0.9) * 0.24, z: 0.12 });
      return { mover: m, at: V(0, 1.7, 0), anim: (o, t, k, dt) => { o.rotation.y += dt * (0.25 + 2 * k); }, puff: V(0.3, 1.1, 0.5) };
    },
    'harbor/oven2'(b, g) { // cracked coconut oven
      b.cyl(0.55, 0.72, 0.24, '#ffe3a8', { y: 0.12, seg: 18 }).ball(0.74, '#7a4c30', { y: 0.84, sy: 0.92, seg: 18 }); const R = rng(11); for (let i = 0; i < 26; i++) plate(b, 0.035, 0.2, 0.04, i % 2 ? '#a06f48' : '#5d3823', 0.84, 0, 0.735, 0.92, 1, R() * PI * 2, -0.5 + R() * 1.3);
      b.ring(0.42, 0.11, '#fff8ea', { y: 0.86, z: 0.68, seg: 22 }); face(g, 0, 0.86, 0.745, 0.36, '#ffab3d'); face(g, 0, 0.8, 0.755, 0.2, '#ffe9a0');
      const m = mk(); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; m.add(new T.SphereGeometry(0.38, 8, 5), i % 2 ? '#3fa37c' : '#5cc08f', { x: Math.cos(a) * 0.36, y: 0.02, z: Math.sin(a) * 0.36, ry: -a, rz: -0.38, sy: 0.16, sz: 0.36 }); } m.cyl(0.1, 0.12, 0.3, '#a57a56', { seg: 9, y: 0.12 }).cyl(0.13, 0.13, 0.07, '#ffe3a8', { seg: 9, y: 0.28 });
      return { mover: m, at: V(0, 1.55, 0), anim: (o, t, k) => { o.rotation.z = 0.05 * k * Math.sin(t * 8); o.scale.y = 1 + 0.2 * k * Math.sin(t * 6); }, puff: V(0, 1.95, 0) };
    },
    'harbor/oven3'(b, g) { // steamboat boiler
      for (const x of [-0.45, 0.45]) b.box(0.24, 0.42, 1.2, '#352a5c', { x, y: 0.21, r: 0.05 }); b.cyl(0.58, 0.58, 1.4, '#ff9d3c', { y: 0.85, rz: PI / 2, seg: 24 }); for (const x of [-0.68, 0, 0.68]) b.cyl(0.62, 0.62, 0.12, '#ffe3a8', { x, y: 0.85, rz: PI / 2, seg: 24 });
      for (const x of [-0.35, 0.35]) { const o = { x, y: 0.98, z: 0.565, rx: -0.22 }; b.ring(0.2, 0.05, '#ffe3a8', o); g.add(new T.CircleGeometry(0.19, 16), '#ffbe4d', { ...o, z: 0.585 }); }
      b.cyl(0.2, 0.22, 0.6, '#7a4fa3', { x: 0.35, y: 1.65, z: -0.1 }).cyl(0.215, 0.215, 0.14, '#ffe3a8', { x: 0.35, y: 1.78, z: -0.1 }).ring(0.2, 0.05, '#352a5c', { x: 0.35, y: 1.95, z: -0.1, rx: PI / 2 });
      const m = mk(); m.ring(0.26, 0.045, '#ec6f91', { seg: 18, rx: PI / 2 }); for (let i = 0; i < 3; i++) m.cyl(0.03, 0.03, 0.66, '#ffe3a8', { seg: 6, rx: PI / 2, rz: i * PI / 3 }); m.ball(0.07, '#ffe3a8', { seg: 7 }).cyl(0.04, 0.04, 0.24, '#ffe3a8', { seg: 7, y: -0.12 });
      return { mover: m, at: V(-0.32, 1.64, 0.02), anim: (o, t, k, dt) => { o.rotation.y += dt * 3 * k; }, puff: V(0.35, 2.15, -0.1) };
    },
    'harbor/oven4'(b, g) { // little observatory
      b.cyl(0.72, 0.76, 0.85, '#6a5bd0', { y: 0.43, seg: 24 }).ring(0.73, 0.06, '#ffe3a8', { y: 0.86, rx: PI / 2, seg: 26 }).ring(0.76, 0.05, '#ffe3a8', { y: 0.08, rx: PI / 2, seg: 26 }); door(b, g, 0.45, 0.735, 0.22, '#ffe3a8');
      const st = starG(0.09, 0.04, 0.03); for (const a of [0.75, 1.25, -0.75, -1.25]) g.add(st, '#fff0a8', { x: Math.sin(a) * 0.76, y: 0.5 + 0.1 * Math.cos(a * 5), z: Math.cos(a) * 0.76, ry: a });
      const m = mk(); m.add(new T.SphereGeometry(0.7, 20, 9, 0, PI * 2, 0, PI / 2), '#8f7bff', {}); for (const s of [-1, 1]) m.add(new T.TorusGeometry(0.705, 0.03, 6, 16, PI), '#ffe3a8', { ry: PI / 2, x: s * 0.13 }); m.cyl(0.13, 0.17, 0.75, '#ffe3a8', { y: 0.55, z: 0.42, rx: 0.75, seg: 14 }).cyl(0.18, 0.18, 0.1, '#ec6f91', { y: 0.8, z: 0.65, rx: 0.75, seg: 14 }).cyl(0.13, 0.13, 0.02, '#c5f7ff', { y: 0.842, z: 0.688, rx: 0.75 }).add(starG(0.27, 0.13, 0.12), '#ffe45c', { y: 0.95, z: -0.18, rx: -0.3 });
      return { mover: m, at: V(0, 0.88, 0), anim: (o, t, k) => { o.rotation.y = Math.sin(t * 0.9) * (0.1 + 0.7 * k); }, puff: V(0, 1.8, 0.1), pink: '#fff2a8' };
    },
  };

  function make(st, level) {
    const g = new T.Group(), S = STYLE[level.key], tb = mk();
    for (const s of [-1, 1]) {
      const x = s * 1.13, c = s < 0 ? S.wood : S.main;
      tb.box(0.68, 0.62, 1.5, c, { x, y: 0.4, r: 0.07 }).box(0.58, 0.12, 1.4, S.dark, { x, y: 0.06, r: 0.03 }).box(0.76, 0.1, 1.68, s < 0 ? S.wood2 : S.trim, { x, y: 0.745, r: 0.05 });
      quad(tb, x, 0, 0.6, 1.5, 0.799, s < 0 ? mix(S.wood2, '#ffffff', 0.4) : '#ffffff');
      for (const z of [-0.8, 0.8]) slab(tb, 0.74, 0.07, 0.05, s < 0 ? S.wood : S.main, { x, y: 0.82, z }); slab(tb, 0.05, 0.07, 1.6, s < 0 ? S.wood : S.main, { x: s * 1.48, y: 0.82 });
      if (s < 0) for (const z of [-0.36, 0.36]) { slab(tb, 0.5, 0.42, 0.02, S.wood2, { x: x, y: 0.42, z: 0.755 }); tb.ball(0.045, S.trim, { seg: 6, x, y: 0.5, z: 0.77 }); break; }
      else { tb.cyl(0.18, 0.18, 0.03, S.trim, { x, y: 0.42, z: 0.755, rx: PI / 2 }).cyl(0.125, 0.125, 0.04, TINT[st.item], { x, y: 0.42, z: 0.76, rx: PI / 2 }); }
    }
    if (level.key === 'snow') for (const [x, z] of [[-1.45, 0.72], [1.45, -0.72]]) tb.ball(0.15, '#ffffff', { seg: 8, x, y: 0.04, z, sy: 0.6, sx: 1.4 });
    g.add(tb.mesh());
    const bb = mk(), gb = mk(), M = (MACHINES[level.key + '/' + st.id] || MACHINES['pond/oven1'])(bb, gb);
    const body = new T.Group(); body.add(bb.mesh()); g.add(body);
    const gm = new T.MeshBasicMaterial({ vertexColors: true }), glow = gb.mesh({ mat: gm, cast: false, receive: false }); body.add(glow);
    let mv = null; if (M.mover) { mv = M.mover.mesh(); mv.position.copy(M.at); body.add(mv); }
    const pm = puffMat.clone(); if (M.pink) pm.color.set(M.pink); if (M.cold) pm.color.set('#dff5ff');
    const puffs = [0, 1].map(() => { const p = new T.Mesh(puffG, pm); p.visible = false; g.add(p); return p; });
    const names = Object.keys(st.need), inputs = {}, gap = names.length > 2 ? 0.52 : 0.68;
    names.forEach((n, i) => { inputs[n] = V(-1.13, 0.81, (i - (names.length - 1) / 2) * gap); });
    let t = Math.abs(st.x * 1.7 + st.z), k = 0;
    if (mv) M.anim(mv, 0, 0, 0);
    return wrap(g, { inputs, output: V(1.13, 0.81, 0), bar: V(0, 2.55, 0) }, (dt, s) => {
      const busy = !!(s && s.busy); t += dt; k += ((busy ? 1 : 0) - k) * Math.min(1, dt * 6);
      const f = 0.5 + k * (0.42 + 0.12 * Math.sin(t * 9)); gm.color.setRGB(f, f, f);
      const w = k * Math.sin(t * 10) * 0.018; body.scale.set(1 + w, 1 - w, 1 + w);
      if (mv) M.anim(mv, t, k, dt);
      for (let i = 0; i < 2; i++) { const p = puffs[i], a = (t * 0.7 + i * 0.5) % 1; p.visible = k > 0.1; if (p.visible) { p.position.set(M.puff.x + Math.sin(t + i * 2) * 0.08, M.puff.y + a * 0.9, M.puff.z); p.scale.setScalar(k * (0.35 + 1.1 * a) * (a > 0.75 ? (1 - a) * 4 : 1)); } }
    });
  }

  // ================= SHELF =================
  function shelf(st, level) {
    const g = new T.Group(), S = STYLE[level.key], c = TINT[st.item], b = mk(), key = level.key;
    b.box(2.6, 0.44, 1.1, S.wood, { y: 0.24, r: 0.07 }).box(2.5, 0.1, 1.02, S.dark, { y: 0.05, r: 0.03 });
    b.box(2.56, 0.1, 0.56, S.trim, { y: 0.49, z: 0.26, r: 0.04 }).box(2.56, 0.44, 0.5, S.wood2, { y: 0.67, z: -0.27, r: 0.05 }).box(2.56, 0.1, 0.52, S.trim, { y: 0.89, z: -0.27, r: 0.04 });
    // item coloured front with a badge
    slab(b, 2.36, 0.24, 0.02, c, { y: 0.26, z: 0.555 });
    b.cyl(0.19, 0.19, 0.04, S.trim, { y: 0.27, z: 0.565, rx: PI / 2 }).cyl(0.13, 0.13, 0.05, mix(c, '#000000', 0.18), { y: 0.27, z: 0.57, rx: PI / 2 });
    b.box(2.6, 0.62, 0.1, S.main, { y: 1.05, z: -0.53, r: 0.05 });
    if (key === 'pond') for (let i = 0; i < 7; i++) b.cyl(0.19, 0.19, 0.1, i % 2 ? S.trim : S.main, { seg: 16, x: -1.11 + i * 0.37, y: 1.36, z: -0.53, rx: PI / 2 });
    if (key === 'spring') { b.box(2.86, 0.09, 0.3, S.dark, { y: 1.42, z: -0.53, r: 0.04 }).box(2.6, 0.07, 0.2, S.main, { y: 1.5, z: -0.53, r: 0.03 }); for (let i = 0; i < 5; i++) slab(b, 0.42, 0.22, 0.03, i % 2 ? S.trim : c, { x: -0.96 + i * 0.48, y: 1.26, z: -0.47 }); }
    if (key === 'snow') { for (let i = 0; i < 8; i++) b.ball(0.2, '#ffffff', { seg: 9, x: -1.16 + i * 0.331, y: 1.37, z: -0.53, sy: 0.6 + 0.2 * (i % 2), sz: 0.65 }); }
    for (const s of [-1, 1]) b.box(0.07, 0.62, 0.07, S.dark, { x: s * 1.27, y: 0.8, z: 0.5, r: 0.02 }).ball(0.075, key === 'harbor' ? '#ffe45c' : S.main, { seg: 8, x: s * 1.27, y: 1.14, z: 0.5 });
    if (key === 'harbor') { const q = mk(); for (let i = 0; i < 11; i++) { const x = -1.2 + i * 0.24; q.ball(0.07, ['#ffe08a', '#ff9fc4', '#8ff0e0'][i % 3], { seg: 7, x, y: 1.42 - 0.05 * Math.sin(i / 10 * PI * 2 + 0.5), z: -0.5 }); } g.add(q.mesh({ mat: glowMat, cast: false, receive: false })); }
    g.add(b.mesh());
    const gl = mk(); for (const s of [-1, 1]) slab(gl, 0.02, 0.5, 0.96, '#e6fbff', { x: s * 1.28, y: 0.86, z: 0 }); slab(gl, 2.5, 0.14, 0.02, '#e6fbff', { y: 0.6, z: 0.53 });
    g.add(gl.mesh({ mat: glassMat, cast: false, receive: false }));
    const items = []; for (const [y, z] of [[0.55, 0.26], [0.95, -0.25]]) for (let i = 0; i < 6; i++) items.push(V(-1.05 + i * 0.42, y, z));
    return wrap(g, { items });
  }

  // ================= REGISTER =================
  function reg(st, level) {
    const g = new T.Group(), inner = new T.Group(), S = STYLE[level.key], b = mk(), W = st.q[0] ? st.d : st.w, D = st.q[0] ? st.w : st.d, th = Math.atan2(st.q[0], st.q[1]), key = level.key;
    // drawn with customers at +z, then turned
    b.box(W - 0.06, 0.8, D - 0.1, S.main, { y: 0.45, r: 0.1 }).box(W - 0.2, 0.12, D - 0.2, S.dark, { y: 0.06, r: 0.03 }).box(W, 0.12, D, S.wood2, { y: 0.9, r: 0.05 });
    const n = 5; for (let i = 0; i < n; i++) slab(b, (W - 0.3) / n - 0.05, 0.55, 0.03, i % 2 ? S.trim : mix(S.main, '#ffffff', 0.35), { x: (i - (n - 1) / 2) * (W - 0.3) / n, y: 0.44, z: D / 2 - 0.045 });
    if (key === 'snow') for (let i = 0; i < 5; i++) b.ball(0.13, '#ffffff', { seg: 7, x: (i - 2) * 0.44, y: 0.05, z: D / 2 - 0.05, sy: 0.6 });
    // till, keys towards the cashier (-z)
    const x = -W * 0.24;
    b.box(0.66, 0.24, 0.6, S.alt, { x, y: 1.07, z: -0.1, r: 0.07 }).box(0.6, 0.3, 0.3, S.alt, { x, y: 1.3, z: 0.04, r: 0.08 }).box(0.46, 0.2, 0.05, S.trim, { x, y: 1.56, z: 0.05, r: 0.04 }).cyl(0.035, 0.035, 0.14, S.dark, { seg: 6, x, y: 1.47, z: 0.05 });
    for (let i = 0; i < 6; i++) b.ball(0.05, ['#ffd46b', '#fff', S.main][i % 3], { seg: 6, x: x - 0.17 + (i % 3) * 0.17, y: 1.2, z: -0.2 - (i > 2 ? 0.12 : 0), sy: 0.6 });
    b.cyl(0.04, 0.04, 0.16, S.dark, { seg: 7, x: x + 0.38, y: 1.18, z: -0.05, rz: PI / 2 }).ball(0.075, '#ffc93c', { seg: 8, x: x + 0.47, y: 1.18, z: -0.05 });
    // coin badge facing customers
    b.cyl(0.13, 0.13, 0.04, '#ffc93c', { x, y: 1.3, z: 0.2, rx: PI / 2 }).cyl(0.08, 0.08, 0.05, '#ffe08a', { x, y: 1.3, z: 0.2, rx: PI / 2 });
    // cash tray and bell
    const cx = W * 0.23, cz = 0.05; b.box(0.8, 0.06, 0.72, S.dark, { x: cx, y: 0.98, z: cz, r: 0.03 }); quad(b, cx, cz, 0.66, 0.58, 1.013, S.trim);
    b.cyl(0.1, 0.12, 0.03, S.dark, { x: x + 0.12, y: 0.975, z: 0.4 }).ball(0.09, '#ffd46b', { seg: 9, x: x + 0.12, y: 1.0, z: 0.4, sy: 0.8 });
    const m = b.mesh(); inner.add(m); inner.rotation.y = th; g.add(inner);
    return wrap(g, { cash: V(cx, 1.02, cz).applyAxisAngle(V(0, 1, 0), th) });
  }

  // ================= TUB =================
  function tub(st, level) {
    const g = new T.Group(), S = STYLE[level.key], b = mk(), n = 22;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2; slab(b, 0.375, 0.78, 0.13, i % 2 ? S.wood2 : mix(S.wood2, S.wood, 0.45), { x: Math.sin(a) * 1.22, y: 0.39, z: Math.cos(a) * 1.22, ry: a }); }
    for (const y of [0.16, 0.58]) b.ring(1.295, 0.04, key2(level) ? '#ffe3a8' : '#8a8f98', { y, rx: PI / 2, seg: 32 }); b.ring(1.23, 0.095, S.wood, { y: 0.8, rx: PI / 2, seg: 32 });
    // step, towels, bucket on the rim, bamboo spout
    b.box(0.8, 0.26, 0.36, S.wood, { x: -0.75, y: 0.13, z: 1.2, ry: -0.55, r: 0.05 });
    b.box(0.44, 0.12, 0.3, S.main, { x: 0.93, y: 0.95, z: 0.82, ry: 0.85, r: 0.05 }).box(0.4, 0.1, 0.28, S.trim, { x: 0.93, y: 1.06, z: 0.82, ry: 0.85, r: 0.05 });
    b.cyl(0.075, 0.085, 1.35, '#7fae5a', { seg: 9, x: -0.75, y: 0.67, z: -1.12 }).ring(0.08, 0.025, '#5f8f44', { x: -0.75, y: 1.0, z: -1.12, rx: PI / 2, seg: 10 }).cyl(0.065, 0.065, 0.72, '#93c26a', { seg: 9, x: -0.6, y: 1.25, z: -0.86, rx: 1.35, ry: 0.5 });
    b.cyl(0.035, 0.05, 0.42, '#c9f3f7', { seg: 7, x: -0.47, y: 0.93, z: -0.56 });
    g.add(b.mesh());
    const wm = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#2a8f96', emissiveIntensity: 0.25 }), wb = mk(); disc(wb, 0, 0, 1.18, 0, '#6fd0d3', { seg: 28 });
    for (const [r, a0] of [[0.95, 0.3], [0.6, 2.6], [0.8, 4.4]]) wb.add(new T.RingGeometry(r - 0.025, r + 0.025, 14, 1, a0, 1.3), '#c9f7f5', { y: 0.008, rx: -PI / 2 });
    const water = wb.mesh({ mat: wm, cast: false }); water.position.y = 0.64; g.add(water);
    const fb = mk(); for (const [a, r] of [[0.5, 1.0], [1.9, 1.03], [2.9, 0.98], [3.9, 1.04], [5.5, 1.0]]) { const x = Math.cos(a) * r, z = Math.sin(a) * r; fb.ball(0.125, '#ffd23e', { seg: 9, x, y: 0.03, z, sy: 0.9 }).ball(0.04, '#5a9e4d', { seg: 5, x, y: 0.145, z, sx: 1.5 }); }
    const float = fb.mesh(); float.position.y = 0.66; g.add(float);
    const hm = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }), hb = mk(); hb.add(new T.RingGeometry(1.32, 1.75, 36), '#fff0a0', { y: 0.03, rx: -PI / 2 }).ring(1.23, 0.115, '#ffe98a', { y: 0.8, rx: PI / 2, seg: 32 });
    const halo = hb.mesh({ mat: hm, cast: false, receive: false }); g.add(halo);
    const bb = mk(); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.35 + 0.06 * i; bb.ball(0.05 + 0.02 * (i % 3), '#f2ffff', { seg: 6, x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r }); } const bub = bb.mesh({ cast: false }); g.add(bub);
    const pm = puffMat.clone(); pm.opacity = 0.4; const puffs = [0, 1, 2].map(() => { const p = new T.Mesh(puffG, pm); g.add(p); return p; });
    let t = 0, k = 0;
    return wrap(g, { sit: V(0, 0.22, 0) }, (dt, s) => {
      t += dt; k += (((s && s.ready) ? 1 : 0) - k) * Math.min(1, dt * 4);
      water.rotation.y = t * 0.12; float.rotation.y = -t * 0.08; float.position.y = 0.66 + Math.sin(t * 2) * 0.02; wm.emissiveIntensity = 0.25 + k * (0.45 + 0.2 * Math.sin(t * 4));
      hm.opacity = k * (0.55 + 0.25 * Math.sin(t * 4)); halo.visible = k > 0.02; const p = (t * (0.6 + k)) % 1; bub.visible = k > 0.05; bub.position.y = 0.54 + Math.sin(p * PI) * 0.13; bub.rotation.y = Math.floor(t * (0.6 + k)) * 1.7;
      for (let i = 0; i < 3; i++) { const a = (t * 0.35 + i / 3) % 1; puffs[i].position.set(Math.cos(i * 2.1 + 0.6) * 0.75, 0.8 + a * 1.1, Math.sin(i * 2.1 + 0.6) * 0.7); puffs[i].scale.setScalar(Math.sin(a * PI) * (0.9 + 0.7 * k) + 0.01); }
    });
  }
  const key2 = level => level.key === 'harbor';

  // ================= GOALS =================
  function balloon(st, level) {
    const g = new T.Group(), S = STYLE[level.key], fly = new T.Group(), b = mk(), pad = mk(); g.add(fly);
    pad.cyl(1.35, 1.4, 0.12, S.trim, { y: 0.03, seg: 28 }).cyl(1.15, 1.15, 0.04, S.main, { y: 0.1, seg: 28 }); for (const s of [-1, 1]) for (const z of [-1, 1]) pad.box(0.3, 0.3, 0.3, S.alt, { x: s * 0.92, y: 0.24, z: z * 0.92, r: 0.09 }).ring(0.07, 0.025, '#ffd46b', { x: s * 0.92, y: 0.43, z: z * 0.92, seg: 10 }); g.add(pad.mesh());
    // basket
    for (let i = 0; i < 4; i++) b.box(1.16 + i * 0.03, 0.2, 1.16 + i * 0.03, i % 2 ? '#d99e5c' : '#c08243', { y: 0.12 + i * 0.18, r: 0.08 });
    b.box(1.36, 0.13, 1.36, S.main, { y: 0.86, r: 0.06 }); slab(b, 1.08, 0.02, 1.08, '#6b4528', { y: 0.93 });
    for (const s of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.035, 0.035, 1.55, S.dark, { seg: 6, x: s * 0.62, y: 1.65, z: z * 0.62, rx: z * 0.05, rz: -s * 0.05 });
    b.ball(0.16, S.trim, { seg: 8, x: 0.3, y: 0.72, z: 0.72 }).ball(0.16, S.trim, { seg: 8, x: -0.3, y: 0.72, z: 0.72 }).cyl(0.16, 0.2, 0.3, '#8a8f98', { y: 1.75 });
    // bun envelope: golden crust, icing cap, a sugar pearl
    b.cyl(0.95, 0.62, 0.55, '#c9743a', { y: 2.62, seg: 28 }).ball(1.62, '#e6a04e', { y: 3.85, seg: 22, sy: 0.86 }).ring(1.52, 0.17, '#d48a3c', { y: 3.45, rx: PI / 2, seg: 24 });
    b.add(new T.SphereGeometry(1.65, 24, 8, 0, PI * 2, 0, 1.05), S.main, { y: 3.87, sy: 0.88 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, l = 0.2 + 0.14 * ((i * 7) % 3); b.ball(0.26, S.main, { seg: 6, x: Math.cos(a) * 1.42, y: 4.52 - l, z: Math.sin(a) * 1.42, sy: 1.4 }); }
    const R = rng(23); for (let i = 0; i < 24; i++) { const a = R() * PI * 2, e = 0.62 + R() * 0.75, c = ['#fff4dd', S.alt, '#ffe07a'][i % 3]; b.add(new T.CapsuleGeometry(0.05, 0.14, 1, 5), c, { x: Math.cos(a) * Math.cos(e) * 1.66, y: 3.87 + Math.sin(e) * 1.66 * 0.88, z: Math.sin(a) * Math.cos(e) * 1.66, ry: a, rz: PI / 2 - 0.4 }); }
    b.ball(0.42, '#fff4dd', { seg: 14, y: 5.42, sy: 0.7 }).ball(0.24, '#e2477a', { seg: 12, y: 5.78 }).cyl(0.02, 0.03, 0.2, '#4f9d55', { seg: 5, y: 6.05, rz: 0.2 });
    fly.add(b.mesh());
    const fb = mk(); fb.cone(0.15, 0.42, '#ffab3d', { y: 0.2, seg: 9 }).cone(0.08, 0.26, '#fff0a0', { y: 0.16, z: 0.08, seg: 8 }); const flame = fb.mesh({ mat: glowMat, cast: false, receive: false }); flame.position.y = 1.9; fly.add(flame);
    let t = 0; return wrap(g, {}, dt => { t += dt; fly.position.y = 0.16 + Math.sin(t * 1.1) * 0.06; fly.rotation.z = Math.sin(t * 0.8) * 0.018; fly.rotation.x = Math.cos(t * 0.6) * 0.012; flame.scale.y = 1 + 0.25 * Math.sin(t * 14); });
  }

  function statue(st, level) {
    const g = new T.Group(), S = STYLE[level.key], b = mk(), u = mk(), G = '#ffc52e', H = '#ffdd74', D = '#d99412';
    b.cyl(1.32, 1.4, 0.24, S.wood, { y: 0.12, seg: 8 }).cyl(1.1, 1.18, 0.2, S.trim, { y: 0.33, seg: 8 }).box(1.35, 0.75, 1.55, S.wood2, { y: 0.8, r: 0.08 }).box(1.55, 0.14, 1.75, S.trim, { y: 1.22, r: 0.05 }).box(0.8, 0.36, 0.06, G, { y: 0.8, z: 0.79, r: 0.03 }).add(starG(0.14, 0.06, 0.04), '#fff8dc', { y: 0.8, z: 0.84 });
    // seated golden capybara
    u.ball(0.6, G, { seg: 16, y: 1.8, z: -0.18, sy: 0.95, sz: 1.05 }).box(0.72, 0.85, 0.66, G, { y: 2.05, z: 0.1, rx: -0.2, r: 0.3 }).box(0.62, 0.56, 0.62, G, { y: 2.72, z: 0.22, r: 0.2 }).box(0.5, 0.42, 0.46, H, { y: 2.64, z: 0.58, r: 0.16 }).box(0.24, 0.1, 0.06, D, { y: 2.76, z: 0.81, r: 0.03 });
    for (const s of [-1, 1]) { u.ball(0.11, D, { seg: 9, x: s * 0.26, y: 3.0, z: 0.02, sz: 0.6 }).box(0.13, 0.035, 0.04, '#8a5608', { x: s * 0.23, y: 2.83, z: 0.53, r: 0.015 }).pill(0.11, 0.42, H, { x: s * 0.24, y: 1.62, z: 0.48 }).ball(0.14, G, { seg: 9, x: s * 0.24, y: 1.38, z: 0.56, sz: 1.3 }).ball(0.27, G, { seg: 10, x: s * 0.46, y: 1.5, z: 0.08, sy: 0.75, sz: 1.3 }); }
    // loaf balanced on the head
    u.box(0.86, 0.34, 0.46, '#f0a94e', { y: 3.2, z: 0.2, r: 0.16 }); for (const x of [-0.24, 0, 0.24]) u.box(0.07, 0.05, 0.38, '#fff0c2', { x, y: 3.37, z: 0.2, ry: 0.35, r: 0.02 });
    g.add(b.mesh(), u.mesh({ mat: new T.MeshLambertMaterial({ vertexColors: true, emissive: '#6b4300', emissiveIntensity: 0.8 }) }));
    const q = mk(), s4 = new T.OctahedronGeometry(0.09, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; q.add(s4, '#fff6b8', { sx: 0.8, sy: 1.7, sz: 0.8, x: Math.cos(a) * 1.15, y: 1.8 + 0.5 * (i % 3), z: Math.sin(a) * 1.15 }); } for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; q.ball(0.075, '#ffe08a', { seg: 7, x: Math.cos(a) * 1.25, y: 0.29, z: Math.sin(a) * 1.25 }); }
    const sp = q.mesh({ mat: glowMat, cast: false, receive: false }); g.add(sp); let t = 0;
    return wrap(g, {}, dt => { t += dt; sp.rotation.y = t * 0.35; });
  }

  function bin() {
    const g = new T.Group(), b = mk();
    b.cyl(0.36, 0.3, 0.62, '#4f9d6b', { y: 0.33, seg: 18 }); for (const y of [0.12, 0.52]) b.ring(0.335 + y * 0.05, 0.025, '#3b7d54', { y, rx: PI / 2, seg: 20 }); b.ring(0.36, 0.05, '#77c290', { y: 0.64, rx: PI / 2, seg: 20 }).cyl(0.33, 0.33, 0.03, '#5a3d2a', { y: 0.62 });
    for (const [x, z, c] of [[-0.14, 0.1, '#8cc968'], [0.12, 0.14, '#e8b35c'], [0.05, -0.14, '#d9654f'], [-0.12, -0.12, '#7a5238']]) b.ball(0.11, c, { seg: 8, x, y: 0.66, z, sy: 0.6 });
    b.ball(0.13, '#d8f2bd', { seg: 9, y: 0.34, z: 0.325, sx: 0.7, sy: 1.1, sz: 0.25, rz: -0.5 }).cyl(0.015, 0.015, 0.3, '#3b7d54', { seg: 5, y: 0.31, z: 0.355, rz: -0.5 }); for (const s of [-1, 1]) b.ring(0.09, 0.025, '#3b7d54', { seg: 10, x: s * 0.36, y: 0.45, ry: PI / 2 });
    g.add(b.mesh()); return g;
  }

  // ================= WORLD =================
  const PROP = {
    willow(b, x, z, k, R, c) {
      b.cyl(0.2 * k, 0.36 * k, 2.4 * k, '#8a6242', { seg: 8, x, y: 1.2 * k, z, rz: 0.06 }); b.ball(1.3 * k, c, { seg: 12, x, y: 2.75 * k, z, sy: 0.72 }).ball(0.85 * k, mix(c, '#e6ff9a', 0.25), { seg: 9, x: x - 0.3 * k, y: 3.2 * k, z: z + 0.25 * k, sy: 0.6 });
      // curtain of thin hanging branches, two rings, each tapering to a point
      for (let i = 0; i < 34; i++) { const out = i < 22, a = (out ? i / 22 : i / 12) * PI * 2 + R() * 0.2, l = (out ? 1.5 + R() * 0.7 : 1.3) * k, r = (out ? 1.28 : 0.95) * k, col = [mix(c, '#e6ff9a', 0.28), c, mix(c, '#1f5a40', 0.14)][i % 3]; b.add(new T.ConeGeometry(0.2 * k, l, 5), col, { x: x + Math.cos(a) * r, y: 2.75 * k - l / 2, z: z + Math.sin(a) * r, rx: PI }).ball(0.24 * k, col, { seg: 6, x: x + Math.cos(a) * r * 0.97, y: 2.8 * k, z: z + Math.sin(a) * r * 0.97 }); }
    },
    round(b, x, z, k, R, c) { b.cyl(0.13 * k, 0.2 * k, 1.1 * k, '#8a6242', { seg: 7, x, y: 0.55 * k, z }).ball(0.85 * k, c, { seg: 10, x, y: 1.6 * k, z }).ball(0.55 * k, mix(c, '#f2ffb0', 0.22), { seg: 8, x: x - 0.4 * k, y: 1.95 * k, z: z + 0.3 * k }).ball(0.5 * k, mix(c, '#1f5a40', 0.12), { seg: 8, x: x + 0.55 * k, y: 1.35 * k, z: z + 0.2 * k }); },
    blossom(b, x, z, k, R) { b.cyl(0.12 * k, 0.2 * k, 1.4 * k, '#7a4e3c', { seg: 7, x, y: 0.7 * k, z, rz: 0.12 }); for (const [dx, y, dz, r] of [[0, 1.9, 0, 0.8], [-0.7, 1.6, 0.2, 0.55], [0.7, 1.7, 0.1, 0.55], [0.1, 1.65, 0.65, 0.5]]) b.ball(r * k, R() > 0.5 ? '#ffb7c9' : '#ffcbd8', { seg: 9, x: x + dx * k, y: y * k, z: z + dz * k, sy: 0.8 }); },
    bamboo(b, x, z, k, R, c) {
      for (let i = 0; i < 6; i++) { const dx = (R() - 0.5) * 1.3 * k, dz = (R() - 0.5) * 1.1 * k, h = (3 + R() * 1.8) * k, t = (R() - 0.5) * 0.16, col = i % 2 ? '#8dbb58' : '#74a94e';
        b.add(new T.CylinderGeometry(0.065 * k, 0.085 * k, h, 6), col, { x: x + dx, y: h / 2, z: z + dz, rz: t }); for (let j = 1; j < 4; j++) b.add(new T.CylinderGeometry(0.1 * k, 0.1 * k, 0.06, 6), '#c4dd8c', { x: x + dx - Math.sin(t) * h * (j / 4 - 0.5), y: h * j / 4, z: z + dz });
        for (let j = 0; j < 5; j++) { const a = j * 1.26 + i, y = h * (0.66 + 0.09 * j); b.add(new T.ConeGeometry(0.15 * k, 0.85 * k, 4), j % 2 ? c : mix(c, '#d4f08a', 0.35), { x: x + dx - Math.sin(t) * h * (y / h - 0.5) + Math.cos(a) * 0.36 * k, y, z: z + dz + Math.sin(a) * 0.36 * k, rx: Math.sin(a) * 1.9, rz: -Math.cos(a) * 1.9 }); } }
    },
    pine(b, x, z, k, R, c) { b.cyl(0.13 * k, 0.18 * k, 0.6 * k, '#6d4a36', { seg: 6, x, y: 0.3 * k, z }); const ry = R() * 3; for (let i = 0; i < 3; i++) { const r = (1.0 - i * 0.25) * k, y = (1.0 + i * 0.75) * k; b.cone(r, 1.2 * k, i % 2 ? mix(c, '#7fc0a0', 0.18) : c, { seg: 9, x, y, z, ry }).cone(r * 0.68, 0.84 * k, '#fbfeff', { seg: 9, x, y: y + 0.215 * k, z, ry }); } },
    palm(b, x, z, k, R, c) {
      const L = (R() - 0.5) * 1.6, A = R() * 6; let px = x; for (let i = 0; i < 6; i++) { px = x + L * k * Math.pow(i / 6, 2); b.add(new T.CylinderGeometry(0.12 * k, 0.17 * k, 0.62 * k, 7), i % 2 ? '#8b6a63' : '#75564f', { x: px, y: (0.3 + i * 0.55) * k, z, rz: -L * i * 0.06 }); }
      const y = 3.5 * k; for (let i = 0; i < 9; i++) { const a = A + i / 9 * PI * 2, cc = i % 2 ? c : mix(c, '#8fe0b0', 0.25); b.add(new T.SphereGeometry(0.75 * k, 8, 5), cc, { x: px + Math.cos(a) * 0.62 * k, y: y + 0.08 * k, z: z + Math.sin(a) * 0.62 * k, ry: -a, rz: 0.05, sy: 0.1, sz: 0.3 }).add(new T.SphereGeometry(0.55 * k, 7, 5), cc, { x: px + Math.cos(a) * 1.42 * k, y: y - 0.26 * k, z: z + Math.sin(a) * 1.42 * k, ry: -a, rz: -0.8, sy: 0.11, sz: 0.38 }); }
      for (let i = 0; i < 3; i++) b.ball(0.16 * k, '#5a3a2c', { seg: 7, x: px + Math.cos(i * 2.1) * 0.2 * k, y: y - 0.2 * k, z: z + Math.sin(i * 2.1) * 0.2 * k });
    },
    bush(b, x, z, k, R, c, snow) { b.ball(0.45 * k, c, { seg: 8, x, y: 0.28 * k, z, sy: 0.8 }).ball(0.33 * k, mix(c, '#f2ffb0', 0.16), { seg: 7, x: x + 0.38 * k, y: 0.22 * k, z: z + 0.1 }); if (snow) b.ball(0.38 * k, '#ffffff', { seg: 8, x: x - 0.02, y: 0.42 * k, z, sy: 0.6 }); },
    rock(b, x, z, k, R, c) { b.add(new T.DodecahedronGeometry(0.5 * k, 0), c, { x, y: 0.18 * k, z, ry: R() * 6, rx: R(), sy: 0.7 }).add(new T.DodecahedronGeometry(0.28 * k, 0), mix(c, '#ffffff', 0.15), { x: x + 0.48 * k, y: 0.1 * k, z: z + 0.2 * k, ry: R() * 6 }); },
    flowers(b, x, z, k, R) { const cs = ['#ff8fb0', '#ffffff', '#ffd23e', '#b79bff', '#ff9f68']; for (let i = 0; i < 5; i++) { const dx = (R() - 0.5) * 1.1, dz = (R() - 0.5) * 0.8, h = 0.2 + R() * 0.2; b.add(new T.CylinderGeometry(0.02, 0.025, h, 4, 1, true), '#4f9d55', { x: x + dx, y: h / 2, z: z + dz }); b.ball(0.1, cs[Math.floor(R() * 5)], { seg: 6, x: x + dx, y: h, z: z + dz, sy: 0.6 }).ball(0.045, '#fff2a8', { seg: 5, x: x + dx, y: h + 0.05, z: z + dz }); } },
    grass(b, x, z, k, R, c) { for (let i = 0; i < 4; i++) b.add(new T.ConeGeometry(0.055, 0.3 + R() * 0.2, 4), c, { x: x + (R() - 0.5) * 0.4, y: 0.15, z: z + (R() - 0.5) * 0.3, rz: (R() - 0.5) * 0.6 }); },
    toro(b, gl, x, z, k) { b.cyl(0.32 * k, 0.4 * k, 0.2 * k, '#9b958e', { seg: 6, x, y: 0.1 * k, z }).cyl(0.13 * k, 0.17 * k, 0.75 * k, '#aca69e', { seg: 6, x, y: 0.55 * k, z }).cyl(0.36 * k, 0.26 * k, 0.14 * k, '#9b958e', { seg: 6, x, y: 0.98 * k, z }).cone(0.55 * k, 0.36 * k, '#8a847d', { seg: 6, x, y: 1.56 * k, z }).ball(0.1 * k, '#aca69e', { seg: 7, x, y: 1.78 * k, z }); gl.cyl(0.2 * k, 0.2 * k, 0.34 * k, '#ffd28a', { seg: 6, x, y: 1.21 * k, z }); },
    lamp(b, gl, x, z, k, c, post) { b.cyl(0.06 * k, 0.09 * k, 2.2 * k, post, { seg: 7, x, y: 1.1 * k, z }).cyl(0.045 * k, 0.045 * k, 0.7 * k, post, { seg: 6, x: x + 0.26 * k, y: 2.15 * k, z, rz: PI / 2 }).cyl(0.13 * k, 0.13 * k, 0.06, post, { seg: 9, x: x + 0.5 * k, y: 1.98 * k, z }).cyl(0.13 * k, 0.13 * k, 0.06, post, { seg: 9, x: x + 0.5 * k, y: 1.46 * k, z }); gl.ball(0.27 * k, c, { seg: 10, x: x + 0.5 * k, y: 1.72 * k, z, sy: 0.95 }); },
    house(b, gl, x, z, k, wall, roof, snow) {
      b.box(2.4 * k, 1.7 * k, 1.9 * k, wall, { x, y: 0.85 * k, z, r: 0.08 }); for (const s of [-1, 1]) b.box(2.8 * k, 0.18 * k, 1.5 * k, roof, { x, y: 2.05 * k, z: z + s * 0.58 * k, rx: s * 0.72, r: 0.06 }); 
      b.add(new T.CylinderGeometry(0.01, 1.1 * k, 0.85 * k, 4, 1), wall, { x, y: 2.05 * k, z, ry: PI / 4, sx: 1.5, sz: 1.15 });
      b.box(0.34 * k, 0.8 * k, 0.34 * k, mix(wall, '#6b3a2a', 0.5), { x: x + 0.75 * k, y: 2.5 * k, z: z - 0.3 * k, r: 0.03 }).box(0.5 * k, 0.95 * k, 0.08, mix(roof, '#000000', 0.25), { x, y: 0.5 * k, z: z + 0.96 * k, r: 0.03 });
      for (const s of [-1, 1]) { b.box(0.56 * k, 0.56 * k, 0.06, '#fff6e5', { x: x + s * 0.75 * k, y: 0.98 * k, z: z + 0.95 * k, r: 0.03 }); gl.box(0.42 * k, 0.42 * k, 0.05, '#ffdf8f', { x: x + s * 0.75 * k, y: 0.98 * k, z: z + 0.98 * k, r: 0.02 }); }
      if (snow) b.box(0.42 * k, 0.12 * k, 0.42 * k, '#ffffff', { x: x + 0.75 * k, y: 2.92 * k, z: z - 0.3 * k, r: 0.05 });
    },
    peak(b, x, z, r, h, c, seed) {
      const cone = (rad, hh, y, col, jag) => { const g = new T.ConeGeometry(rad, hh, 9, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), top = p.getY(i) > hh * 0.49, m = top ? 1 : 1 + 0.13 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 5 + seed * 2); p.setX(i, p.getX(i) * m); p.setZ(i, p.getZ(i) * m); if (jag && p.getY(i) < -hh * 0.49) p.setY(i, p.getY(i) - 0.16 * hh * (1 + Math.sin(a * 4 + seed))); } const f = g.toNonIndexed(); f.computeVertexNormals(); b.add(f, col, { x, y, z }); };
      cone(r, h, h / 2 - 0.05, c, false); cone(r * 0.56, h * 0.53, h * 0.755, '#fbfeff', true);
    },
    snowman(b, x, z, k) { b.ball(0.5 * k, '#ffffff', { seg: 12, x, y: 0.42 * k, z }).ball(0.36 * k, '#ffffff', { seg: 11, x, y: 1.05 * k, z }).ball(0.27 * k, '#ffffff', { seg: 10, x, y: 1.55 * k, z }).cone(0.05 * k, 0.28 * k, '#ff9340', { seg: 6, x, y: 1.55 * k, z: z + 0.36 * k, rx: PI / 2 }).ring(0.27 * k, 0.08 * k, '#c9474f', { x, y: 1.34 * k, z, rx: PI / 2, seg: 14 }).cyl(0.2 * k, 0.24 * k, 0.26 * k, '#5b8fbd', { x, y: 1.86 * k, z, seg: 12 }).ball(0.09 * k, '#ffffff', { seg: 7, x, y: 2.03 * k, z }); for (const s of [-1, 1]) b.ball(0.035 * k, '#2b2230', { seg: 5, x: x + s * 0.1 * k, y: 1.62 * k, z: z + 0.25 * k }).cyl(0.03 * k, 0.03 * k, 0.6 * k, '#6d4a36', { seg: 5, x: x + s * 0.55 * k, y: 1.2 * k, z, rz: -s * 1.0 }); for (const y of [0.95, 1.12]) b.ball(0.04 * k, '#2b2230', { seg: 5, x, y: y * k, z: z + 0.35 * k }); },
    crates(b, x, z, k, a, c) { b.box(0.7 * k, 0.6 * k, 0.7 * k, a, { x, y: 0.3 * k, z, r: 0.05 }).box(0.6 * k, 0.5 * k, 0.6 * k, c, { x: x + 0.72 * k, y: 0.25 * k, z: z + 0.1, ry: 0.3, r: 0.05 }).box(0.5 * k, 0.45 * k, 0.5 * k, c, { x: x + 0.1, y: 0.82 * k, z, ry: 0.4, r: 0.05 }).cyl(0.26 * k, 0.26 * k, 0.6 * k, a, { seg: 12, x: x - 0.68 * k, y: 0.3 * k, z: z + 0.15 }); },
  };
  // a small boat, drawn around its own origin so it can bob
  const boat = (b, gl, c, trim, sail) => {
    const h = new T.SphereGeometry(1, 16, 8, 0, PI * 2, PI / 2, PI / 2); b.add(h, c, { sx: 1.5, sy: 0.55, sz: 0.62, y: 0.42 }); b.add(new T.TorusGeometry(1, 0.06, 6, 24), trim, { y: 0.42, rx: PI / 2, sx: 1.5, sy: 0.62, sz: 1 }); b.add(new T.CircleGeometry(0.96, 22), mix(trim, '#6b4528', 0.55), { y: 0.38, rx: -PI / 2, sx: 1.5, sy: 0.62 });
    for (const x of [-0.6, 0.5]) slab(b, 0.24, 0.07, 1.05, trim, { x, y: 0.44 });
    if (sail) { b.cyl(0.04, 0.055, 2.7, '#8a6a58', { seg: 7, y: 1.6 }); const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(1.15, 0); s.quadraticCurveTo(0.75, 1.2, 0, 2.05); s.lineTo(0, 0); const sg = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }); b.add(sg, sail, { x: 0.08, y: 0.85, z: 0 }); const s2 = new T.Shape(); s2.moveTo(0, 0); s2.lineTo(-0.75, 0); s2.lineTo(0, 1.6); s2.lineTo(0, 0); b.add(new T.ExtrudeGeometry(s2, { depth: 0.05, bevelEnabled: false }), trim, { x: -0.08, y: 0.9 }); }
    if (gl) { b.cyl(0.03, 0.03, 0.5, '#8a6a58', { seg: 6, x: -1.1, y: 0.68 }); gl.ball(0.17, '#ffd68a', { seg: 9, x: -1.1, y: 0.95 }); }
  };

  function world(level) {
    const group = new T.Group(), th = level.theme, S = STYLE[level.key], key = level.key, B = level.B, R = rng(91 + level.name.length * 17);
    const I = { x0: level.inside.x0, x1: level.inside.x1, z0: level.inside.z0 === undefined ? B.z0 : level.inside.z0, z1: level.inside.z1 === undefined ? B.z1 : level.inside.z1 };
    const behind = level.inside.z0 !== undefined, W = B.x1 - B.x0, H = B.z1 - B.z0, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, FAR = 60;
    const flat = mk(), solid = mk(), decor = mk(), gl = mk(), rip = mk(), pool = mk(), movers = [], steam = [];
    const st0 = B.z1 + 0.6, st1 = B.z1 + 4.4, harbor = key === 'harbor', snow = key === 'snow';

    // ---- ground ----
    const waters = [];
    const ISL = { x0: B.x0 - 8.5, x1: B.x1 + 8.5, z0: B.z0 - 4.6, z1: st1 + 1.4 };
    if (harbor) {
      field(flat, cx, cz, W + FAR * 2, H + FAR * 2, -0.3, '#2f5f9e');
      solid.box(ISL.x1 - ISL.x0, 0.5, ISL.z1 - ISL.z0, '#6b6390', { x: (ISL.x0 + ISL.x1) / 2, y: -0.31, z: (ISL.z0 + ISL.z1) / 2, r: 0.12 });
      field(flat, (ISL.x0 + ISL.x1) / 2, (ISL.z0 + ISL.z1) / 2, ISL.x1 - ISL.x0 - 0.7, ISL.z1 - ISL.z0 - 0.7, -0.045, th.ground);
    } else field(flat, cx, cz, W + FAR * 2, H + FAR * 2, -0.075, th.ground);
    const inB = (x, z, m) => x > B.x0 - m && x < B.x1 + m && z > B.z0 - m && z < B.z1 + m;
    const wet = (x, z, m) => waters.some(w => { const a = (x - w.x) / (w.rx + m), c = (z - w.z) / (w.rz + m); return a * a + c * c < 1; });
    const taken = [];
    const free = (x, z, m) => !inB(x, z, m) && !(z > st0 - m * 0.5 && z < st1 + m * 0.5) && !wet(x, z, m) && !taken.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < (p[2] + m) ** 2) && (!harbor || (x > ISL.x0 + 0.6 && x < ISL.x1 - 0.6 && z > ISL.z0 + 0.6 && z < ISL.z1 - 0.4));
    // scatter n props into a rectangle, never touching the play area, street or water
    const scatter = (n, x0, x1, z0, z1, m, fn) => { for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (free(x, z, m)) { taken.push([x, z, m]); fn(x, z, 0.85 + R() * 0.35); i++; } } };
    const lake = (x, z, rx, rz, c, shore, y = 0) => { waters.push({ x, z, rx, rz }); blob(flat, x, z, rx + 0.7, rz + 0.6, -0.05, shore, x); blob(flat, x, z, rx, rz, -0.034, c, x); blob(flat, x, z, rx * 0.72, rz * 0.68, -0.015, mix(c, '#1f6f94', 0.18), x + 1); };
    const waves = (x, z, rx, rz, n, y, c) => { for (let i = 0; i < n; i++) { const a = R() * PI * 2, r = Math.sqrt(R()) * 0.85; rip.box(0.5 + R() * 0.6, 0.02, 0.07, c, { x: x + Math.cos(a) * r * rx, y, z: z + Math.sin(a) * r * rz, r: 0.01 }); } };
    const reserve = (x, z, m) => taken.push([x, z, m]);

    // ---- street ----
    const sL = B.x0 - FAR, sR = B.x1 + FAR, sz = (st0 + st1) / 2;
    field(flat, cx, sz, sR - sL, st1 - st0, -0.02, th.path);
    for (const z of [st0 + 0.09, st1 - 0.09]) field(flat, cx, z, sR - sL, 0.18, -0.004, mix(th.path, '#ffffff', 0.4));
    if (harbor) { for (let x = B.x0 - 26; x < B.x1 + 26; x += 0.9) quad(flat, x, sz, 0.05, st1 - st0 - 0.4, -0.006, mix(th.path, '#3a2d66', 0.35)); for (let x = ISL.x1 + 2; x < B.x1 + 30; x += 4) for (const s of [-1, 1]) for (const z of [st0 + 0.1, st1 - 0.1]) solid.cyl(0.14, 0.14, 0.75, '#5a4a7a', { seg: 7, x: cx + s * (x - cx), y: 0.0, z }); }
    else for (let i = 0; i < 90; i++) { const x = B.x0 - 14 + R() * (W + 28), z = st0 + 0.5 + R() * (st1 - st0 - 1); quad(flat, x, z, 0.45 + R() * 0.5, 0.3 + R() * 0.25, -0.012 + i * 0.0002, mix(th.path, i % 2 ? '#ffffff' : '#8a7458', i % 2 ? 0.28 : 0.14)); }

    // ---- bakery floor ----
    const fw = I.x1 - I.x0, fd = I.z1 - I.z0, fA = th.floorA, fB = th.floorB;
    field(flat, (I.x0 + I.x1) / 2, (I.z0 + I.z1) / 2 - 0.08, fw + 0.2, fd + 0.36, -0.014, mix(fB, '#8a5a35', 0.28));
    if (key === 'spring') { // tatami mats
      const n = Math.round(fw / 2.4), m = Math.round(fd / 2.2), w = fw / n, d = fd / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = I.x0 + (i + 0.5) * w, z = I.z0 + (j + 0.5) * d, v = (i + j) % 2; for (const s of [-1, 1]) { if (v) { quad(flat, x + s * w / 4, z, w / 2 - 0.05, d - 0.05, 0, s > 0 ? fA : fB); } else quad(flat, x, z + s * d / 4, w - 0.05, d / 2 - 0.05, 0, s > 0 ? fA : fB); } }
    } else if (snow) { // long boards
      const n = Math.round(fd / 0.72), d = fd / n; for (let j = 0; j < n; j++) { let x = I.x0; while (x < I.x1 - 0.01) { let w = 2.4 + R() * 2.4; if (I.x1 - x - w < 1) w = I.x1 - x; const q = R(); quad(flat, x + w / 2, I.z0 + (j + 0.5) * d, w - 0.045, d - 0.045, 0, mix(fA, fB, q * 1.2)); x += w; } }
    } else {
      const s = harbor ? 1.6 : 1.25, n = Math.round(fw / s), m = Math.round(fd / s), w = fw / n, d = fd / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = I.x0 + (i + 0.5) * w, z = I.z0 + (j + 0.5) * d; quad(flat, x, z, w - 0.04, d - 0.04, 0, (i + j) % 2 ? fA : fB); if (harbor && (i + j) % 2) quad(flat, x, z, w * 0.3, d * 0.3, 0.004, mix(fA, '#8f6fb8', 0.5), PI / 4); }
    }
    // stone lip where the floor meets a garden
    const lip = mix(S.trim, S.wood2, 0.25); if (I.x0 > B.x0) slab(flat, 0.24, 0.06, fd, lip, { x: I.x0, y: 0.0, z: (I.z0 + I.z1) / 2 }); if (I.x1 < B.x1) slab(flat, 0.24, 0.06, fd, lip, { x: I.x1, y: 0.0, z: (I.z0 + I.z1) / 2 }); if (behind) slab(flat, fw, 0.06, 0.24, lip, { x: (I.x0 + I.x1) / 2, y: 0.0, z: I.z0 });
    // garden paths and flat pebbles inside the play area
    const gardens = []; if (I.x0 > B.x0) gardens.push([B.x0, I.x0 - 0.15, B.z0, B.z1]); if (I.x1 < B.x1) gardens.push([I.x1 + 0.15, B.x1, B.z0, B.z1]); if (behind) gardens.push([B.x0, B.x1, B.z0, I.z0 - 0.15]);
    for (const q of gardens) { field(flat, (q[0] + q[1]) / 2, (q[2] + q[3]) / 2, q[1] - q[0], q[3] - q[2], -0.036, mix(th.ground, snow ? '#c3d8ee' : '#fff3a8', snow ? 0.35 : 0.2)); for (let i = 0; i < 46; i++) { const x = q[0] + 0.3 + R() * (q[1] - q[0] - 0.6), z = q[2] + 0.3 + R() * (q[3] - q[2] - 0.6); disc(flat, x, z, 0.09 + R() * 0.16, -0.028, i % 3 ? mix(th.ground, '#ffffff', 0.3) : th.path, { seg: 8 }); } }
    // doorway mat
    const dc = (level.door[0] + level.door[1]) / 2, dw = level.door[1] - level.door[0]; quad(flat, dc, B.z1 + 0.3, dw - 0.1, 0.62, 0.004, th.path); slab(flat, dw * 0.72, 0.03, 0.9, S.main, { x: dc, y: 0.012, z: B.z1 - 0.55 }); quad(flat, dc, B.z1 - 0.55, dw * 0.62, 0.62, 0.031, S.trim); quad(flat, dc, B.z1 - 0.55, dw * 0.55, 0.45, 0.035, S.main);

    // ---- edges: low hedge, fence or rail ----
    const edge = (x0, z0, x1, z1) => { // straight run between two points
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.2) return; const ry = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(L / (key === 'pond' ? 0.8 : 1.5))), at = i => [x0 + (x1 - x0) * i, z0 + (z1 - z0) * i];
      const [mx, mz] = at(0.5);
      if (key === 'pond') for (let i = 0; i < n; i++) { const [x, z] = at((i + 0.5) / n); solid.box(L / n + 0.06, 0.5, 0.4, i % 2 ? '#5aa855' : '#4f9d55', { x, y: 0.25, z, ry, r: 0.17 }); if (i % 2) solid.ball(0.08, i % 4 > 1 ? '#ffffff' : '#ff9fb8', { seg: 6, x: x + 0.08, y: 0.49, z: z + 0.07 }).ball(0.07, '#ffd66b', { seg: 6, x: x - 0.08, y: 0.49, z: z - 0.1 }); }
      else if (key === 'spring') { for (const y of [0.22, 0.5]) solid.add(new T.CylinderGeometry(0.065, 0.065, L, 7), '#c9b36a', { x: mx, y, z: mz, ry, rz: PI / 2 }); for (let i = 0; i <= n * 3; i++) { const [x, z] = at(i / (n * 3)); solid.add(new T.CylinderGeometry(0.06, 0.06, i % 3 ? 0.56 : 0.74, 7), i % 3 ? '#a9bf62' : '#7a4e35', { x, y: i % 3 ? 0.28 : 0.37, z }); } }
      else if (snow) { solid.add(new T.CylinderGeometry(0.13, 0.13, L, 8), '#8a5636', { x: mx, y: 0.32, z: mz, ry, rz: PI / 2 }); slab(solid, L, 0.09, 0.2, '#ffffff', { x: mx, y: 0.46, z: mz, ry }); for (let i = 0; i <= n; i++) { const [x, z] = at(i / n); solid.cyl(0.13, 0.15, 0.62, '#a5683f', { seg: 8, x, y: 0.31, z }).ball(0.18, '#ffffff', { seg: 8, x, y: 0.64, z, sy: 0.6 }); } }
      else { slab(solid, L, 0.09, 0.14, '#ffe3a8', { x: mx, y: 0.6, z: mz, ry }); slab(solid, L, 0.32, 0.1, S.wood, { x: mx, y: 0.24, z: mz, ry }); for (let i = 0; i <= n; i++) { const [x, z] = at(i / n); solid.box(0.18, 0.68, 0.18, S.wood2, { x, y: 0.34, z, r: 0.04 }); gl.ball(0.1, ['#ffe08a', '#ff9fc4', '#8ff0e0'][i % 3], { seg: 7, x, y: 0.76, z }); } }
    };
    const e = 0.3, X0 = B.x0 - e, X1 = B.x1 + e, Z0 = B.z0 - e, Z1 = B.z1 + e;
    edge(X0, Z1, level.door[0] - 0.12, Z1); edge(level.door[1] + 0.12, Z1, X1, Z1); edge(X0, Z0, X0, Z1); edge(X1, Z0, X1, Z1);
    if (behind) edge(X0, Z0, X1, Z0); else { edge(X0, Z0, I.x0 - 0.4, Z0); edge(I.x1 + 0.4, Z0, X1, Z0); }
    // door posts, outside the gap
    for (const x of [level.door[0] - 0.16, level.door[1] + 0.16]) { solid.box(0.32, 1.0, 0.32, S.main, { x, y: 0.5, z: Z1, r: 0.06 }).box(0.42, 0.1, 0.42, S.trim, { x, y: 1.03, z: Z1, r: 0.04 }); (harbor || key === 'spring' ? gl : solid).ball(0.19, harbor ? '#ffe08a' : key === 'spring' ? '#ffc98a' : snow ? '#ffffff' : '#e6a04e', { seg: 10, x, y: 1.24, z: Z1, sy: 0.9 }); }

    // ---- back wall ----
    if (!behind) {
      const wx = (I.x0 + I.x1) / 2, wz = B.z0 - 0.3, wall = th.wall, n = Math.round(fw / 2.9), w = fw / n;
      slab(solid, fw + 0.2, 1.8, 0.34, wall, { x: wx, y: 0.9, z: wz }); slab(solid, fw + 0.24, 0.34, 0.42, S.trim, { x: wx, y: 0.17, z: wz }); slab(solid, fw + 0.4, 0.14, 0.5, S.trim, { x: wx, y: 1.85, z: wz });
      for (let i = 0; i < n; i++) {
        const x = I.x0 + (i + 0.5) * w, f = wz + 0.18;
        if (key === 'pond') {
          for (let j = 0; j < 4; j++) slab(solid, w, 0.03, 0.02, mix(wall, '#a8402f', 0.3), { x, y: 0.5 + j * 0.33, z: f });
          solid.box(1.5, 0.95, 0.1, S.trim, { x, y: 1.05, z: f, r: 0.05 }); gl.box(1.26, 0.72, 0.05, '#d8f4fb', { x, y: 1.05, z: f + 0.05, r: 0.02 }); slab(solid, 0.07, 0.72, 0.04, S.trim, { x, y: 1.05, z: f + 0.08 }); slab(solid, 1.26, 0.07, 0.04, S.trim, { x, y: 1.05, z: f + 0.08 });
          for (let j = 0; j < 6; j++) solid.box(0.3, 0.06, 0.5, j % 2 ? S.trim : '#ff6f61', { x: x - 0.75 + j * 0.3, y: 1.66, z: f + 0.2, rx: 0.45, r: 0.03 }); solid.box(1.4, 0.18, 0.2, S.wood, { x, y: 0.5, z: f + 0.08, r: 0.04 }); for (let j = 0; j < 6; j++) solid.ball(0.11, ['#ff8fb0', '#ffd66b', '#ffffff'][j % 3], { seg: 7, x: x - 0.55 + j * 0.22, y: 0.63, z: f + 0.1 });
        } else if (key === 'spring') {
          if (i % 2) { solid.box(1.9, 1.2, 0.1, S.wood, { x, y: 1.0, z: f, r: 0.03 }); gl.box(1.72, 1.04, 0.05, '#fff0cf', { x, y: 1.0, z: f + 0.045, r: 0.02 }); for (let j = 1; j < 5; j++) slab(solid, 0.045, 1.04, 0.03, S.wood, { x: x - 0.86 + j * 0.344, y: 1.0, z: f + 0.08 }); for (const y of [0.74, 1.0, 1.26]) slab(solid, 1.72, 0.045, 0.03, S.wood, { x, y, z: f + 0.08 }); }
          else { for (let j = 0; j < 4; j++) slab(solid, 0.46, 0.86, 0.04, j % 2 ? '#f0a98f' : S.trim, { x: x - 0.72 + j * 0.48, y: 1.24, z: f + 0.06 }); solid.cyl(0.24, 0.24, 0.03, S.main, { x: x - 0.0, y: 1.2, z: f + 0.1, rx: PI / 2 }).cyl(0.045, 0.045, 2.1, S.dark, { seg: 7, x, y: 1.68, z: f + 0.07, rz: PI / 2 }); }
          for (const s of [-1, 1]) if (i === 0 || s > 0) { const px = x + s * w / 2; if (px < I.x1 - 0.2) solid.box(0.2, 1.8, 0.2, S.dark, { x: px, y: 0.9, z: f, r: 0.03 }); }
        } else {
          solid.ring(0.42, 0.1, S.trim, { x, y: 1.05, z: f + 0.02, seg: 22 }); face(gl, x, 1.05, f + 0.03, 0.4, i % 2 ? '#ffd98a' : '#9fe9f0', 20); slab(solid, 0.05, 0.8, 0.03, S.trim, { x, y: 1.05, z: f + 0.05 }); slab(solid, 0.8, 0.05, 0.03, S.trim, { x, y: 1.05, z: f + 0.05 });
          for (let j = 0; j < 7; j++) solid.box(w / 7, 0.07, 0.62, j % 2 ? '#ffe3a8' : (i % 2 ? '#ec6f91' : '#2fb0a8'), { x: x - w / 2 + (j + 0.5) * w / 7, y: 1.68, z: f + 0.26, rx: 0.4, r: 0.03 });
          solid.box(0.12, 1.5, 0.12, S.wood, { x: x - w / 2 + 0.06, y: 0.75, z: f + 0.04, r: 0.03 });
        }
      }
      if (key === 'spring') { solid.box(fw + 0.8, 0.12, 0.95, '#2f6f69', { x: wx, y: 1.98, z: wz, r: 0.05 }); for (let x = I.x0 - 0.2; x < I.x1 + 0.3; x += 0.42) solid.add(new T.CylinderGeometry(0.075, 0.075, 0.98, 7), '#4aa096', { x, y: 2.05, z: wz, rx: PI / 2 }); }
      // bunting along the top
      if (key !== 'spring') for (let i = 0, m = Math.round(fw / 0.62); i < m; i++) { const u = (i + 0.5) / m, x = I.x0 + u * fw, dip = 0.12 * Math.abs(Math.sin(u * n * PI)), c = key === 'pond' ? ['#74c7b4', '#ffd66b', '#ffffff', '#ff8fb0'][i % 4] : ['#ffe08a', '#ff9fc4', '#8ff0e0', '#b9a5ff'][i % 4]; if (harbor) gl.ball(0.11, c, { seg: 8, x, y: 2.08 - dip * 0.8, z: wz + 0.2 }); else solid.add(new T.CylinderGeometry(0.19, 0.0, 0.34, 3, 1), c, { x, y: 1.93 - dip, z: wz + 0.3, sz: 0.2 }); }
      if (harbor) for (let i = 0; i <= n; i++) solid.box(0.12, 0.34, 0.12, S.trim, { x: I.x0 + i * w, y: 2.02, z: wz, r: 0.03 });
    } else for (let i = 0; i <= 6; i++) { const x = B.x0 + i * W / 6; solid.cyl(0.09, 0.11, 1.35, '#6d4430', { seg: 8, x, y: 0.68, z: Z0 }).cone(0.3, 0.24, '#ffffff', { seg: 8, x, y: 1.66, z: Z0 }); gl.cyl(0.17, 0.14, 0.32, '#ffd28a', { seg: 8, x, y: 1.42, z: Z0 }); }

    // ---- scenery ----
    const L = [B.x0 - 13, B.x0 - 1.6], Rr = [B.x1 + 1.6, B.x1 + 13], back = B.z0;
    const near = harbor ? null : (n, m, fn) => { scatter(n, L[0], L[1], back - 4, B.z1 - 1, m, fn); scatter(n, Rr[0], Rr[1], back - 4, B.z1 - 1, m, fn); };
    const front = (n, fn) => scatter(n, B.x0 - 14, B.x1 + 14, st1 + 0.7, st1 + 6, 0.55, fn);
    if (!harbor) for (let i = 0; i < 60; i++) { const x = B.x0 - 25 + R() * (W + 50), z = back - 25 + R() * (H + 45); if (!inB(x, z, 2.5) && !(z > st0 - 2 && z < st1 + 2)) blob(flat, x, z, 1 + R() * 2, 0.8 + R() * 1.3, -0.07 + (i % 5) * 0.003, mix(th.ground, i % 2 ? '#ffffff' : (snow ? '#a9c6e6' : '#3f8f4f'), i % 2 ? 0.14 : 0.13), i); }

    if (th.decor === 'willow') {
      lake(-2, back - 8.2, 13, 5.2, '#7ccfe0', '#ecdca6'); lake(B.x0 - 8, 1.5, 4.4, 5.4, '#7ccfe0', '#ecdca6'); waves(-2, back - 8.2, 13, 5.2, 34, -0.005, '#d8f6fb'); waves(B.x0 - 8, 1.5, 4.4, 5.4, 14, -0.005, '#d8f6fb');
      const lily = (x, z, r) => { decor.add(new T.CylinderGeometry(r, r, 0.05, 16, 1, false, 0.3, 5.6), '#5fb564', { x, y: 0.01, z }); if (R() > 0.4) decor.ball(0.14, '#ffb3cc', { seg: 7, x, y: 0.1, z, sy: 0.7 }).ball(0.07, '#fff2a8', { seg: 6, x, y: 0.18, z }); };
      for (let i = 0; i < 24; i++) { const a = R() * 6.28, r = 0.35 + R() * 0.5; if (i < 16) lily(-2 + Math.cos(a) * r * 13, back - 8.2 + Math.sin(a) * r * 5.2, 0.26 + R() * 0.25); else lily(B.x0 - 8 + Math.cos(a) * r * 4.4, 1.5 + Math.sin(a) * r * 5.4, 0.26 + R() * 0.2); }
      // little jetty and reeds
      for (let i = 0; i < 7; i++) solid.box(1.5, 0.1, 0.4, i % 2 ? '#d9a869' : '#c99556', { x: 4, y: 0.16, z: back - 2.9 - i * 0.46, r: 0.03 }); for (const s of [-1, 1]) for (const z of [-3.2, -5.6]) solid.cyl(0.1, 0.1, 0.7, '#8a6242', { seg: 7, x: 4 + s * 0.7, y: 0.3, z: back + z });
      for (let i = 0; i < 22; i++) { const a = R() * 6.28, x = -2 + Math.cos(a) * 13.3, z = back - 8.2 + Math.sin(a) * 5.4; if (z > back - 1.2) continue; for (let j = 0; j < 4; j++) { const h = 0.7 + R() * 0.5, dx = (R() - 0.5) * 0.6; decor.add(new T.CylinderGeometry(0.02, 0.03, h, 4), '#6aa84f', { x: x + dx, y: h / 2, z: z + (R() - 0.5) * 0.3 }).ball(0.06, '#8a5a35', { seg: 5, x: x + dx, y: h, z: z, sy: 2.4 }); } }
      for (const [x, z, k] of [[B.x0 - 3.4, back - 3.2, 1.25], [B.x0 - 3.2, 8, 1.05], [12.6, back - 4.6, 1.3], [B.x1 + 3.6, 3, 1.15], [-15, back - 9.5, 1.3], [2, back - 15.4, 1.4], [B.x0 - 14, -3, 1.3], [B.x1 + 8.5, -5, 1.35], [-7, back - 15.6, 1.2]]) { reserve(x, z, 1.6 * k); PROP.willow(decor, x, z, k, R, mix(th.leaf, '#b9e06a', 0.35)); }
      reserve(B.x1 + 6.2, back - 5, 2.6); PROP.house(decor, gl, B.x1 + 6.2, back - 5, 1.25, '#fff0d2', '#e8745f'); reserve(B.x1 + 13, 2, 2.6); PROP.house(decor, gl, B.x1 + 13, 2, 1.2, '#dff2e8', '#5aa7a0'); reserve(8, back - 15, 2.6); PROP.house(decor, gl, 8.5, back - 15.5, 1.3, '#ffe3e3', '#c9793f');
      near(7, 1.1, (x, z, k) => PROP.round(decor, x, z, k * 1.1, R, '#6bb757')); scatter(26, B.x0 - 26, B.x1 + 26, back - 30, back - 14, 1.6, (x, z, k) => PROP.round(decor, x, z, k * 1.7, R, i2(R) ? '#6bb757' : '#58a860'));
      near(16, 0.5, (x, z, k) => PROP.flowers(decor, x, z, k, R)); near(10, 0.6, (x, z, k) => PROP.bush(decor, x, z, k, R, '#58a860')); near(16, 0.25, (x, z, k) => PROP.grass(decor, x, z, k, R, '#5fae4f'));
      front(20, (x, z, k) => PROP.flowers(decor, x, z, k, R)); front(9, (x, z, k) => PROP.bush(decor, x, z, k, R, '#58a860')); front(6, (x, z, k) => PROP.rock(decor, x, z, k * 0.8, R, '#b9b6a6')); front(18, (x, z, k) => PROP.grass(decor, x, z, k, R, '#5fae4f'));
      const bm = new T.Group(), bb = mk(); boat(bb, null, '#ff8f7a', '#fff4dd'); bm.add(bb.mesh()); bm.position.set(-5, -0.18, back - 7); bm.rotation.y = 0.5; movers.push(bm);
    }
    if (th.decor === 'bamboo') {
      lake(3, back - 6.6, 10.5, 3.9, '#74cfd2', '#a8a298'); lake(B.x0 - 7.6, 4, 4, 4.2, '#74cfd2', '#a8a298'); waves(3, back - 6.6, 10.5, 3.9, 24, -0.005, '#dcfbf8'); waves(B.x0 - 7.6, 4, 4, 4.2, 12, -0.005, '#dcfbf8');
      for (const [x, z, rx, rz, n] of [[3, back - 6.6, 11, 4.2, 34], [B.x0 - 7.6, 4, 4.3, 4.6, 20]]) for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + R() * 0.1; decor.add(new T.DodecahedronGeometry(0.4 + R() * 0.3, 0), i % 3 ? '#a09a92' : '#bab4aa', { x: x + Math.cos(a) * rx, y: 0.1, z: z + Math.sin(a) * rz, ry: R() * 6, rx: R(), sy: 0.65 }); }
      for (const [x, z] of [[1, back - 5.4], [6, back - 7.6], [-3, back - 7.4], [B.x0 - 7.8, 3], [B.x0 - 6.6, 5.4], [9, back - 5.6]]) steam.push([x, z]);
      // warm spring terraces
      for (let i = 0; i < 4; i++) decor.cyl(2.6 - i * 0.55, 2.8 - i * 0.55, 0.5, i % 2 ? '#b8b1a6' : '#a59e94', { seg: 12, x: 15.4, y: 0.25 + i * 0.5, z: back - 7.4 }).cyl(2.35 - i * 0.55, 2.35 - i * 0.55, 0.04, '#7fd8da', { seg: 14, x: 15.4, y: 0.5 + i * 0.5, z: back - 7.4 }); reserve(15.4, back - 7.4, 3); for (let i = 0; i < 3; i++) gl.box(0.5, 0.5, 0.06, '#c9f7f5', { x: 15.1 + i * 0.25, y: 0.72 + i * 0.5, z: back - 4.85 - i * 0.55, r: 0.03 });
      for (const [x, z] of [[-14.5, back - 2.2], [-6, back - 2.2], [12.4, back - 2.0], [B.x0 - 2.6, -2], [B.x0 - 2.6, 9], [B.x1 + 2.2, 6.4], [B.x1 + 2.2, -6.4]]) { reserve(x, z, 0.7); PROP.toro(decor, gl, x, z, 1.05); }
      const bam = (x, z, k) => PROP.bamboo(decor, x, z, k, R, th.leaf); for (const x of [-16.5, -12.4, -9.6]) for (const dz of [4, 7]) { reserve(x, back - dz, 1.0); bam(x + R(), back - dz, 1.05); } near(11, 1.05, bam); scatter(20, B.x0 - 22, B.x1 + 22, back - 17, back - 11.5, 1.2, (x, z, k) => bam(x, z, k * 1.3));
      near(3, 1.3, (x, z, k) => PROP.blossom(decor, x, z, k * 1.2, R)); near(9, 0.6, (x, z, k) => PROP.rock(decor, x, z, k, R, '#aaa49b')); near(10, 0.6, (x, z, k) => PROP.bush(decor, x, z, k, R, '#6dab6a')); near(12, 0.25, (x, z, k) => PROP.grass(decor, x, z, k, R, '#6fae62'));
      reserve(B.x1 + 8.5, back - 5, 2.8); PROP.house(decor, gl, B.x1 + 8.5, back - 5, 1.35, '#fbe9d2', '#3f6f78');
      for (const [x, z, r, h, c] of [[-24, back - 26, 13, 9, '#9fc48f'], [2, back - 31, 17, 12, '#8fbb9a'], [28, back - 27, 14, 10, '#a9cb93']]) decor.ball(1, c, { seg: 18, x, y: -0.5, z, sx: r, sy: h, sz: r * 0.6 });
      front(12, (x, z, k) => PROP.rock(decor, x, z, k * 0.9, R, '#aaa49b')); front(12, (x, z, k) => PROP.bush(decor, x, z, k, R, '#6dab6a')); front(8, (x, z, k) => PROP.flowers(decor, x, z, k, R)); front(18, (x, z, k) => PROP.grass(decor, x, z, k, R, '#6fae62'));
    }
    if (th.decor === 'pine') {
      lake(B.x1 + 7.6, 3, 4.6, 5, '#b9e4f7', '#ffffff'); lake(-4, back - 8, 6.5, 2.8, '#b9e4f7', '#ffffff'); for (const [x, z, n] of [[B.x1 + 7.6, 3, 8], [-4, back - 8, 8]]) for (let i = 0; i < n; i++) quad(flat, x + (R() - 0.5) * 6, z + (R() - 0.5) * 3, 0.9 + R(), 0.05, -0.008, '#ffffff', R() * 3);
      const PK = [[-30, -20, 9, 10], [-19, -25, 11, 14], [-6, -28, 12, 16], [9, -26, 11, 13], [21, -24, 10, 15], [33, -19, 9, 10], [-13, -17, 5.5, 6.5], [15, -16.5, 5.5, 6]]; PK.forEach(([x, z, r, h], i) => { reserve(x, back + z, r * 0.8); PROP.peak(decor, x, back + z, r, h, i % 2 ? '#8ea9cc' : '#7f9cc4', i * 1.7); });
      const pn = (x, z, k) => PROP.pine(decor, x, z, k * 1.15, R, th.leaf); for (const [x, z] of [[-16.6, -2.6], [-12, -3.6], [6, -3.4], [11.5, -2.8], [16.5, -3.8]]) { reserve(x, back + z, 1.1); pn(x, back + z, 1.15); } near(12, 1.0, pn); scatter(30, B.x0 - 20, B.x1 + 20, back - 15, back - 2.2, 1.15, pn);
      reserve(B.x0 - 5.4, back + 4, 3); PROP.house(decor, gl, B.x0 - 5.4, back + 4, 1.35, '#a5683f', '#ffffff', true); reserve(B.x1 + 6, back + 2.5, 3); PROP.house(decor, gl, B.x1 + 6, back + 2.5, 1.3, '#8a5636', '#ffffff', true);
      reserve(B.x0 - 2.6, 4.5, 0.9); PROP.snowman(decor, B.x0 - 2.6, 4.5, 1.1); reserve(B.x1 + 2.2, 8, 0.9); PROP.snowman(decor, B.x1 + 2.2, 7.6, 0.95); reserve(1.5, back - 3.4, 0.9); PROP.snowman(decor, 1.5, back - 3.4, 1.05);
      near(10, 0.6, (x, z, k) => PROP.rock(decor, x, z, k, R, '#a9b8cc')); near(9, 0.6, (x, z, k) => PROP.bush(decor, x, z, k, R, '#4f8f78', true)); const drift = (x, z, k) => decor.ball(0.9 * k, '#ffffff', { seg: 10, x, y: -0.05, z, sy: 0.32, sx: 1.4 }); near(12, 0.9, drift);
      front(16, (x, z, k) => decor.ball(0.8 * k, '#ffffff', { seg: 9, x, y: -0.05, z, sy: 0.35, sx: 1.4 })); front(12, (x, z, k) => PROP.bush(decor, x, z, k, R, '#4f8f78', true)); front(9, (x, z, k) => PROP.rock(decor, x, z, k * 0.8, R, '#a9b8cc')); front(7, (x, z) => { for (let i = 0; i < 5; i++) decor.ball(0.07, '#d8434e', { seg: 5, x: x + (R() - 0.5) * 0.5, y: 0.35 + R() * 0.2, z: z + (R() - 0.5) * 0.4 }).cyl(0.015, 0.02, 0.4, '#6d4a36', { seg: 4, x: x + (R() - 0.5) * 0.4, y: 0.2, z }); });
    }
    if (harbor) {
      waves(cx, back - 16, 34, 11, 70, -0.27, '#8fb6ee'); waves(cx, ISL.z1 + 7, 34, 6, 40, -0.27, '#8fb6ee'); waves(ISL.x0 - 9, cz, 8, 12, 22, -0.27, '#8fb6ee'); waves(ISL.x1 + 9, cz, 8, 12, 22, -0.27, '#8fb6ee');
      // moon path on the water
      for (let i = 0; i < 16; i++) rip.box(2.4 - i * 0.06 + R(), 0.02, 0.16, '#ffeeb8', { x: 12 + (R() - 0.5) * 1.2, y: -0.265, z: back - 7 - i * 1.4, r: 0.01 });
      const pal = (x, z, k) => PROP.palm(decor, x, z, k * 1.05, R, th.leaf); for (const [x, z] of [[B.x0 - 3, 8], [B.x0 - 4.4, 0.5], [B.x0 - 3, -7], [B.x1 + 3, 7], [B.x1 + 4.6, -1], [B.x1 + 3, -9], [-15.6, back - 2.4], [15.8, back - 2.6], [B.x0 - 6.6, 5], [B.x1 + 6.6, 3.6], [-0.5, back - 2.9]]) { reserve(x, z, 0.9); pal(x, z, 0.95 + R() * 0.25); }
      const LC = ['#ffc46b', '#ff8fa8', '#8ff0e0', '#ffe08a']; [[B.x0 - 1.7, 4], [B.x0 - 1.7, -3.5], [B.x1 + 1.5, 4.5], [B.x1 + 1.5, -5], [-9, back - 1.9], [-4, back - 1.9], [4, back - 1.9], [9.6, back - 1.9]].forEach(([x, z], i) => { reserve(x, z, 0.6); PROP.lamp(decor, gl, x, z, 1.1, LC[i % 4], '#352a5c'); disc(pool, x + 0.5, z, 1.7, 0.0, LC[i % 4]); });
      // market huts on the quay
      for (const [x, z, c, a] of [[B.x0 - 5.6, -4, '#ec6f91', '#ffe3a8'], [B.x1 + 5.6, 8, '#2fb0a8', '#ffe3a8'], [B.x1 + 5.8, -5, '#ffb347', '#fff4dd']]) { reserve(x, z, 1.7); decor.box(2.2, 0.8, 1.0, S.wood2, { x, y: 0.4, z, r: 0.06 }); for (const s of [-1, 1]) for (const q of [-1, 1]) decor.cyl(0.06, 0.06, 2.0, S.dark, { seg: 6, x: x + s * 1.05, y: 1.0, z: z + q * 0.55 }); for (let j = 0; j < 6; j++) decor.box(0.42, 0.09, 1.7, j % 2 ? a : c, { x: x - 1.05 + j * 0.42, y: 2.06, z, rx: 0.22, r: 0.04 }); gl.ball(0.17, '#ffd68a', { seg: 9, x: x - 0.75, y: 1.62, z: z + 0.7 }).ball(0.17, '#ffd68a', { seg: 9, x: x + 0.75, y: 1.62, z: z + 0.7 }); for (let j = 0; j < 5; j++) decor.ball(0.14, LC[j % 4], { seg: 7, x: x - 0.8 + j * 0.4, y: 0.88, z: z + 0.1 }); disc(pool, x, z + 1.2, 1.9, 0.0, '#ffc46b'); }
      scatter(7, ISL.x0, B.x0 - 1.4, back - 3.6, B.z1 - 1, 0.9, (x, z, k) => PROP.crates(decor, x, z, k, '#8a5f86', '#c98f6c')); scatter(7, B.x1 + 1.4, ISL.x1, back - 3.6, B.z1 - 1, 0.9, (x, z, k) => PROP.crates(decor, x, z, k, '#5a6fa8', '#c98f6c'));
      const small = (x, z, k) => (R() > 0.5 ? PROP.bush(decor, x, z, k, R, '#3f8f7d') : PROP.rock(decor, x, z, k * 0.8, R, '#7a76a6')); scatter(16, ISL.x0, B.x0 - 1.2, back - 3.8, B.z1 - 0.8, 0.5, small); scatter(16, B.x1 + 1.2, ISL.x1, back - 3.8, B.z1 - 0.8, 0.5, small); scatter(14, B.x0, B.x1, back - 4, back - 1.4, 0.5, small);
      // bollards and rope on both quays
      for (const z of [ISL.z1 - 0.45, ISL.z0 + 0.45]) for (let x = ISL.x0 + 1; x < ISL.x1; x += 3) { solid.cyl(0.16, 0.2, 0.5, '#ffe3a8', { seg: 10, x, y: 0.2, z }).ball(0.21, '#ec6f91', { seg: 9, x, y: 0.48, z, sy: 0.6 }); if (x + 3 < ISL.x1) solid.add(new T.TorusGeometry(1.6, 0.035, 5, 10, 1.95), '#c9b3e6', { x: x + 1.5, y: 1.35 + 0.3, z, rz: PI + (PI - 1.95) / 2 }); }
      // lighthouse on a rock
      decor.add(new T.DodecahedronGeometry(3, 0), '#6b6390', { x: -20, y: -0.9, z: back - 14, sy: 0.6 }); for (let i = 0; i < 5; i++) decor.cyl(1.0 - i * 0.12, 1.12 - i * 0.12, 1.2, i % 2 ? '#ec6f91' : '#fff4dd', { seg: 16, x: -20, y: 1.3 + i * 1.2, z: back - 14 }); gl.cyl(0.42, 0.42, 0.7, '#fff0a8', { seg: 12, x: -20, y: 7.1, z: back - 14 }); decor.cone(0.7, 0.7, '#7a4fa3', { x: -20, y: 7.8, z: back - 14 });
      // far shore with lit windows
      for (let i = 0; i < 9; i++) decor.ball(1, i % 2 ? '#3b4688' : '#454f96', { seg: 12, x: -46 + i * 11.5, y: -1, z: back - 40 - (i % 2) * 5, sx: 9, sy: 5 + (i * 7) % 4, sz: 4 }); for (let i = 0; i < 40; i++) gl.box(0.4, 0.4, 0.2, '#ffd98a', { x: -48 + R() * 96, y: 0.4 + R() * 1.6, z: back - 34.5 + R(), r: 0.05 });
      // floating lanterns
      const fl = new T.Group(), fb = mk(); for (let i = 0; i < 14; i++) { const x = -16 + R() * 32, z = i < 9 ? back - 6.2 - R() * 7 : ISL.z1 + 1.4 + R() * 3; fb.box(0.42, 0.34, 0.42, LC[i % 4], { x, y: 0.18, z, ry: R(), r: 0.08 }); } fl.add(fb.mesh({ mat: glowMat, cast: false, receive: false })); fl.position.y = -0.28; movers.push(fl);
      for (const [x, z, ry, c, sail] of [[-9, back - 8.4, 0.25, '#ec6f91', '#fff4dd'], [5, back - 9.6, -0.35, '#2fb0a8', '#ffe3a8'], [17.5, back - 7.6, 0.5, '#ffb347', '#d9ccff']]) { const m = new T.Group(), bb = mk(); boat(bb, null, c, '#ffe3a8', sail); const q = mk(); m.add(bb.mesh()); m.position.set(x, -0.5, z); m.rotation.y = ry; m.scale.setScalar(1.5); movers.push(m); }
      const rb = mk(), rm = new T.Group(); for (const [x, z, c] of [[-13, ISL.z1 + 2, '#2fb0a8'], [3, ISL.z1 + 2.4, '#ffb347'], [15, ISL.z1 + 2, '#ec6f91']]) { const q = mk(); boat(q, null, c, '#ffe3a8'); for (const p of q.parts) { p.m.premultiply(new T.Matrix4().makeTranslation(x, 0, z)); rb.parts.push(p); } } rm.add(rb.mesh()); rm.position.y = -0.52; movers.push(rm);
    }

    // ---- meshes ----
    group.add(flat.mesh({ cast: false }), solid.mesh(), decor.mesh());
    const glm = new T.MeshBasicMaterial({ vertexColors: true }); group.add(gl.mesh({ mat: glm, cast: false, receive: false }));
    let rm = null, rmat = null; if (rip.parts.length) { rmat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }); rm = rip.mesh({ mat: rmat, cast: false, receive: false }); group.add(rm); }
    if (pool.parts.length) { // light pools: bright centre, black (= invisible when added) rim
      const m = pool.mesh({ mat: new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.36, depthWrite: false, blending: T.AdditiveBlending, fog: false }), cast: false, receive: false }), c = m.geometry.attributes.color;
      for (let i = 0; i < c.count; i++) if (i % 3 !== 2) c.setXYZ(i, 0, 0, 0); group.add(m);
    }
    const base = movers.map(m => { group.add(m); return { y: m.position.y, r: m.rotation.y }; });
    const sm = puffMat.clone(); sm.opacity = 0.42; const puffs = steam.map(p => { const m = new T.Mesh(puffG, sm); m.position.set(p[0], 0.5, p[1]); group.add(m); return m; });
    return { group, update(dt, t) {
      if (rm) { rm.position.x = Math.sin(t * 0.5) * 0.35; rmat.opacity = 0.6 + 0.25 * Math.sin(t * 1.3); }
      const f = 0.95 + 0.05 * Math.sin(t * 2.1); glm.color.setRGB(f, f, f);
      movers.forEach((m, i) => { m.position.y = base[i].y + Math.sin(t * 1.1 + i * 1.7) * 0.05; m.rotation.z = m.children[0].material === glowMat ? 0 : Math.sin(t * 0.9 + i) * (harbor && i > 3 ? 0.004 : 0.03); });
      puffs.forEach((p, i) => { const a = (t * 0.16 + i * 0.31) % 1; p.position.y = 0.2 + a * 2.4; p.scale.setScalar(0.05 + Math.sin(a * PI) * 3); });
    } };
  }
  const i2 = R => R() > 0.5;

  const KINDS = { grow, make, shelf, reg, tub, balloon, statue };
  return { build: (st, level) => (KINDS[st.kind] ? KINDS[st.kind](st, level) : null), bin, world };
})();
