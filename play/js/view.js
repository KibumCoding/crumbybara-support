// Everything you see: reads the sim, never changes it.
const View = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), dummy = new T.Object3D(), col = new T.Color();
  let ren, scene, cam, sun, hemi, w = null, level = null, world3 = null, root = null, player = null, hatId = '';
  let st = new Map(), pads = new Map(), people = new Map(), helpers = new Map(), ducks = [], arrow, chevron, bin = null, needs = new Map(), bars = new Map();
  const pools = {}, bubblePool = [], inst = {}, flights = [], parts = [], look = V(0, 0, 0); let pMesh, shake = 0, time = 0, zoom = 1, title = true, trail = [];
  const FONT = '"Nunito", "Arial Rounded MT Bold", system-ui, sans-serif', ITEM_CAP = 260, P_CAP = 320, YAW = 0.2, BIG = 1.3; // YAW: the camera looks a little from the side. BIG: goods on the player's back

  function init(canvas) {
    T.ColorManagement.enabled = true;
    ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(35, 1, 1, 160);
    hemi = new T.HemisphereLight('#fff', '#ccc', 1.7); sun = new T.DirectionalLight('#fff', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(hemi, sun, sun.target);
    for (const k of [...Object.keys(DATA.items), 'coin']) { const m = new T.InstancedMesh(Models.item(k), Geo.mat, k === 'coin' ? 260 : ITEM_CAP); m.castShadow = true; m.frustumCulled = false; m.count = 0; inst[k] = m; scene.add(m); }
    pMesh = new T.InstancedMesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshLambertMaterial({ emissive: '#222222' }), P_CAP); pMesh.frustumCulled = false; pMesh.count = 0; pMesh.setColorAt(0, col); scene.add(pMesh);
    const am = new T.MeshBasicMaterial({ color: '#ff5d6c' }); arrow = new T.Mesh(Geo.b().cone(0.42, 0.7, '#ffffff', { y: 0.35, rx: Math.PI }).cyl(0.16, 0.16, 0.5, '#ffffff', { y: 0.92 }).geometry(), am);
    chevron = new T.Mesh(Geo.b().cone(0.3, 0.55, '#ffffff', { rx: Math.PI / 2, sy: 1, sx: 1, sz: 1 }).geometry(), am); scene.add(arrow, chevron);
    player = Models.capybara(); scene.add(player.group);
    resize(); addEventListener('resize', resize);
  }
  let ratio = 2, short = false;
  function resize() { const W = innerWidth, H = innerHeight; ren.setPixelRatio(Math.min(devicePixelRatio || 1, ratio)); ren.setSize(W, H, false); cam.aspect = W / Math.max(1, H); short = H < 520 && cam.aspect > 1.2; zoom = cam.aspect < 0.8 ? 1.5 : cam.aspect < 1.2 ? 1.25 : short ? 0.85 : 1; cam.updateProjectionMatrix(); }
  // Slow machine: fewer pixels first, then smaller shadows.
  let slow = 0, frames = 0;
  function perf(ms) { frames++; if (frames < 90 || document.hidden) return; slow = ms > 26 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 70) { slow = 0; frames = 0; if (ratio > 1) { ratio = ratio > 1.5 ? 1.4 : 1; resize(); } else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } else if (ratio > 0.75) { ratio = 0.75; resize(); } } }

  function icons() { // photograph every item and hat once for the HUD and bubbles
    const c = document.createElement('canvas'); c.width = c.height = 128; const out = {}; let r;
    try { r = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return out; }
    const s = new T.Scene(), k = new T.PerspectiveCamera(24, 1, 0.1, 20), l = new T.DirectionalLight('#fff', 2.6); l.position.set(-1.5, 3, 2); s.add(new T.HemisphereLight('#fff', '#d8c8c0', 2), l);
    const shoot = (o, key) => { s.add(o); const b = new T.Box3().setFromObject(o), ce = b.getCenter(V(0, 0, 0)), R = Math.max(0.15, b.getSize(V(0, 0, 0)).length() / 2); k.position.copy(ce).add(V(0.35, 0.75, 1).normalize().multiplyScalar(R / Math.sin(0.205))); k.lookAt(ce); r.render(s, k); out[key] = c.toDataURL(); s.remove(o); };
    for (const n of [...Object.keys(DATA.items), 'coin']) { const m = new T.Mesh(Models.item(n), Geo.mat); if (n === 'coin') m.rotation.x = 0.9; shoot(m, n); }
    for (const h of DATA.hats) shoot(Models.hat(h.id), 'hat_' + h.id);
    r.dispose(); r.forceContextLoss(); return out;
  }
  const img = {}; function setIcons(o) { return Promise.all(Object.keys(o).map(k => new Promise(res => { const i = new Image(); i.onload = i.onerror = res; i.src = o[k]; img[k] = i; }))); }

  // ---- canvas sprites ----
  function board(W, H, plane) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const o = plane ? new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })) : new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    return { o, c, g: c.getContext('2d'), tex, key: '' };
  }
  const rr = (g, x, y, W, H, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, W, H, r) : g.rect(x, y, W, H); };
  function drawBubble(b, list, tone) {
    const key = tone + JSON.stringify(list); if (b.key === key) return; b.key = key; const g = b.g, W = b.c.width, H = b.c.height, n = Math.max(1, list.length), bw = 40 + n * 92; g.clearRect(0, 0, W, H);
    g.fillStyle = tone === 'vip' ? '#ffd35c' : tone === 'need' ? '#ffe9e4' : '#fffaf0'; g.strokeStyle = tone === 'need' ? '#f0705f' : '#6b4634'; g.lineWidth = 6; const x0 = (W - bw) / 2;
    g.beginPath(); g.moveTo(W / 2 - 16, 112); g.lineTo(W / 2, 140); g.lineTo(W / 2 + 16, 112); g.closePath(); g.fill(); g.stroke(); rr(g, x0, 6, bw, 110, 40); g.fill(); g.stroke(); g.fillRect(W / 2 - 13, 106, 26, 10);
    list.forEach((it, i) => {
      const x = x0 + 20 + i * 92;
      if (it.txt) { g.fillStyle = it.c || '#5a7bb5'; g.font = `900 58px ${FONT}`; g.textAlign = 'center'; g.fillText(it.txt, x + 46, 82); }
      else if (it.face) { g.strokeStyle = '#6b4634'; g.fillStyle = it.face === 'happy' ? '#ff8fa0' : '#8fb6d9'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); if (it.face === 'happy') { g.moveTo(x + 46, 92); g.bezierCurveTo(x - 12, 52, x + 20, 14, x + 46, 42); g.bezierCurveTo(x + 72, 14, x + 104, 52, x + 46, 92); g.fill(); } else { g.arc(x + 26, 48, 4, 0, 7); g.moveTo(x + 70, 48); g.arc(x + 66, 48, 4, 0, 7); g.moveTo(x + 30, 86); g.quadraticCurveTo(x + 46, 66, x + 62, 86); g.stroke(); } }
      else if (img[it.item] && img[it.item].width) { g.drawImage(img[it.item], x + 2, 14, 88, 88); if (it.n > 1) { g.font = `900 40px ${FONT}`; g.textAlign = 'right'; g.lineWidth = 9; g.strokeStyle = '#fffaf0'; g.strokeText(it.n, x + 92, 102); g.fillStyle = '#5a3828'; g.fillText(it.n, x + 92, 102); } }
    }); b.tex.needsUpdate = true;
  }
  function bubble() { return bubblePool.pop() || (() => { const b = board(256, 144); b.o.scale.set(1.6, 0.9, 1); b.o.center.set(0.5, 0); b.o.renderOrder = 10; return b; })(); }
  const PADNAME = { make: d => DATA.items[d.item].name, shelf: d => 'Shelf', reg: () => 'Till', grow: d => DATA.items[d.item].name, cashier: () => 'Cashier', helper: () => 'Helper', tub: () => 'Hot tub', balloon: () => 'Balloon', statue: () => 'Statue' };
  function drawPad(b, p) {
    const f = Math.round((1 - p.left / p.cost) * 100), key = p.left + '|' + p.id; if (b.key === key) return; b.key = key; const g = b.g; g.clearRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,.30)'; rr(g, 16, 16, 224, 224, 30); g.fill(); if (f > 0) { g.save(); g.clip(); g.fillStyle = 'rgba(120,214,160,.85)'; g.fillRect(0, 240 - 224 * f / 100, 256, 260); g.restore(); }
    g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; for (const [x, y, i, j] of [[16, 16, 1, 1], [240, 16, -1, 1], [16, 240, 1, -1], [240, 240, -1, -1]]) { g.beginPath(); g.moveTo(x + i * 54, y); g.lineTo(x, y); g.lineTo(x, y + j * 54); g.stroke(); }
    const it = img[PADPIC[p.kind]] || img[p.item]; if (it && it.width) { g.globalAlpha = 0.9; g.drawImage(it, 74, 26, 108, 108); g.globalAlpha = 1; } else { g.fillStyle = '#5a3828'; g.textAlign = 'center'; let fs = 44; const nm = PADNAME[p.kind](p); do { g.font = `900 ${fs}px ${FONT}`; fs -= 2; } while (g.measureText(nm).width > 190); g.fillText(nm, 128, 100); }
    const t = UI.money(p.left); g.font = `900 62px ${FONT}`; const tw = g.measureText(t).width, W = tw + 88; g.fillStyle = '#ffffff'; rr(g, 128 - W / 2, 140, W, 80, 26); g.fill(); g.fillStyle = '#4a3024'; g.textAlign = 'left'; g.fillText(t, 128 - W / 2 + 72, 202); if (img.coin && img.coin.width) g.drawImage(img.coin, 128 - W / 2 + 8, 148, 62, 62); b.tex.needsUpdate = true;
  }
  const PADPIC = {};
  // A small counter over each shelf, and MAX over a full back.
  const badges = new Map(); let maxB = null;
  function badge(s, y) {
    let b = badges.get(s.id); if (!b) { b = board(256, 96); b.o.scale.set(1.3, 0.49, 1); b.o.renderOrder = 7; root.add(b.o); badges.set(s.id, b); }
    b.o.position.set(s.x, y, s.z); const hot = s.hot > 0 && s.n > 0, key = s.n + '|' + s.item + hot; if (b.key === key) return; b.key = key; const g = b.g; g.clearRect(0, 0, 256, 96); g.fillStyle = hot ? '#ffb14a' : s.n ? '#ffffff' : '#ff6b5e'; rr(g, 6, 8, 244, 80, 38); g.fill();
    if (img[s.item] && img[s.item].width) g.drawImage(img[s.item], 14, 10, 76, 76); g.font = `900 50px ${FONT}`; g.textAlign = 'center'; g.fillStyle = s.n ? '#4a3024' : '#ffffff'; g.fillText(s.n + '/' + Sim.SHELF_CAP, 164, 66); b.tex.needsUpdate = true;
  }
  function maxTag(P, full) {
    if (!maxB) { maxB = board(256, 112); maxB.o.scale.set(1.35, 0.59, 1); maxB.o.renderOrder = 11; const g = maxB.g; g.font = `900 84px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#ffffff'; g.strokeText('MAX', 128, 84); g.fillStyle = '#f0503f'; g.fillText('MAX', 128, 84); maxB.tex.needsUpdate = true; scene.add(maxB.o); }
    maxB.o.visible = full && !title; if (full) { carryPos(P, P.carry.length, tmp); maxB.o.position.set(tmp.x, Math.max(tmp.y, 2) + 0.5 + Math.sin(time * 6) * 0.06, tmp.z); }
  }
  // Coins pile up on the floor by the till: about one for every treat sold.
  const PILE = 72;
  function cashPos(s, i, out) { const c = Math.floor(i / 8), q = s.q; out.set(s.x - q[0] * 0.75 - q[1] * 1.75, 0.06, s.z - q[0] * 1.85 - q[1] * 0.75); out.x += (c % 3 - 1) * 0.44; out.z += (Math.floor(c / 3) - 1) * 0.44; out.y += (i % 8) * 0.12; return out; }
  const pileN = s => s.pile > 0 ? Math.min(PILE, Math.ceil(s.pile / Math.max(1, w.price(level.st.find(q => q.kind === 'shelf').item)))) : 0;

  // ---- loading a bakery ----
  function drop(o) { o.parent && o.parent.remove(o); }
  function scrap(b) { drop(b.o); b.tex.dispose(); b.o.material.dispose(); if (!b.o.isSprite) b.o.geometry.dispose(); }
  function dispose(o) { o.traverse(x => { if (x.geometry && !x.isSprite) x.geometry.dispose(); }); }
  function setWorld(sim) {
    for (const p of people.values()) release(p); for (const h of helpers.values()) drop(h.m.group); for (const e of pads.values()) scrap(e.b); for (const b of [...needs.values(), ...badges.values()]) scrap(b); badges.clear(); for (const m of [st, pads, helpers, needs, bars, people]) m.clear(); if (root) { drop(root); dispose(root); }
    if (gooseV) { drop(gooseV.m.group); gooseV = null; } box = null; flights.length = parts.length = 0; w = sim; level = sim.L; const th = level.theme; root = new T.Group(); scene.add(root);
    scene.background = new T.Color(th.sky); scene.fog = new T.Fog(th.sky, 38, 88); hemi.color.set(th.amb); hemi.groundColor.set(th.ground).lerp(col.set('#ffffff'), 0.45); sun.color.set(th.sun); const night = th.fx === 'firefly'; hemi.intensity = night ? 2.1 : 1.75; sun.intensity = night ? 1.9 : 2.3;
    world3 = Stations.world(level); root.add(world3.group); bin = Stations.bin(); bin.position.set(level.bin[0], 0, level.bin[1]); bin.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(bin);
    for (const s of w.stations) addStation(s, false);
    ducks = level.ducks.map((d, i) => { const m = Models.duckling(); m.group.position.set(d[0], 0, d[1]); m.home = d; root.add(m.group); return m; }); trail = []; look.set(w.player.x, 0, w.player.z);
  }
  function addStation(s, pop) {
    const v = s.kind === 'cashier' ? null : Stations.build(s, level);
    const e = { s, v, pop: pop ? 0 : 1, fly: 0, flyIn: {} }; st.set(s.id, e);
    if (s.kind === 'cashier') { e.m = Models.animal('tortoise'); const r = level.st.find(q => q.id === s.reg); e.m.group.position.set(s.x, 0, s.z); e.m.group.rotation.y = Math.atan2(r.q[0], r.q[1]); root.add(e.m.group); return; }
    if (v) { v.group.position.set(s.x, 0, s.z); root.add(v.group); }
  }
  const at = (s, p, out) => out.set(s.x + p.x, p.y, s.z + p.z);
  function slotPos(ref, i, item, out) { // world position of slot i of any container
    if (ref === w.bin) return out.set(ref.x, 0.6, ref.z);
    if (ref.kind === 'player' || ref.kind === 'customer' || ref.kind === 'helper' || ref.kind === 'goose') return carryPos(ref, i, out);
    const e = st.get(ref.id), sl = e && e.v && e.v.slots; if (!sl) return out.set(ref.x, 0.5, ref.z);
    if (ref.kind === 'grow') return at(ref, sl.items[i % 8], out);
    if (ref.kind === 'shelf') return at(ref, sl.items[i % 12], out);
    if (ref.kind === 'make') { if (item === ref.item) { at(ref, sl.output, out); out.x += (i % 2 - 0.5) * 0.42; out.z += (Math.floor(i / 2) % 2 - 0.5) * 0.5; out.y += Math.floor(i / 4) * Models.itemH(item) * 0.8; return out; } at(ref, sl.inputs[item], out); out.y += i * Models.itemH(item) * 0.62; return out; }
    if (ref.kind === 'reg') return cashPos(ref, i, out);
    return out.set(ref.x, 0.5, ref.z);
  }
  const vis = a => (a.kind === 'player' ? playerV : a.kind === 'helper' ? helpers.get(a.id) : a.kind === 'goose' ? gooseV : people.get(a.id));
  let gooseV = null, box = null;
  const playerV = { base: V(0, 1, 0), lean: V(0, 0, 0), fly: 0 };
  function carryPos(a, i, out) { const e = vis(a); if (!e) return out.set(a.x, 1, a.z); let y = 0; const sc = a.kind === 'player' ? BIG : 0.9; for (let k = 0; k < i && k < a.carry.length; k++) y += Models.itemH(a.carry[k]) * sc; const b = y * y * 0.035; return out.set(e.base.x + e.lean.x * b, e.base.y + y, e.base.z + e.lean.z * b); }

  function put(item, p, rot, s) { const m = inst[item]; if (m.count >= m.instanceMatrix.count) return; dummy.position.copy(p); dummy.rotation.set(0, rot, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(m.count++, dummy.matrix); }
  function fly(item, from, to, slot, o = {}) { if (flights.length > 140) { return; } const e = to && (to.id && st.get(to.id) || vis(to)); const f = { item, a: from.clone(), to, slot, t: 0, d: o.d || 0.3, h: o.h || 1.1, e, s: o.s || 0.9, end: o.end, delay: o.delay || 0 }; if (e && !o.free) { if (to.kind === 'make') e.flyIn[item] = (e.flyIn[item] || 0) + 1; else e.fly++; f.count = true; } flights.push(f); }

  // ---- sim events ----
  function onMove(m) {
    if (!root) return; const from = V(0, 0, 0); slotPos(m.from, m.slot, m.item, from); bump(m.from.id, 0.7); bump(m.to.id, 1); if (m.to.kind === 'player') playerV.hit = 1; fly(m.item, from, m.to, m.i, { d: m.who === 'player' ? 0.24 : 0.3 });
  }
  function bump(id, k) { const e = st.get(id); if (e && e.v) { e.hit = 1; e.amp = k; } }
  function onBuild(s) { addStation(s, true); burst(s.x, 1, s.z, 26, ['#ffd35c', '#ff7d86', '#6fd0c0', '#ffffff'], 5); shake = 0.22; const p = pads.get(s.id); if (p) { scrap(p.b); pads.delete(s.id); } }
  function onCash(s, n) { const a = V(0, 0, 0); for (let i = 0; i < Math.min(26, 4 + n / Math.max(1, w.price(level.st.find(q => q.kind === 'shelf').item))); i++) { cashPos(s, i * 3 % PILE, a); fly('coin', a, w.player, 0, { d: 0.32, delay: i * 0.02, h: 1.7, s: 1.1, free: true }); } }
  let payT = 0; function onPay(p) { if (time - payT < 0.05) return; payT = time; fly('coin', playerV.base, null, 0, { d: 0.32, h: 1.2, end: V(p.x + (Math.random() - 0.5), 0.05, p.z + (Math.random() - 0.5)) }); }
  function burst(x, y, z, n, colors, sp = 4, o = {}) { for (let i = 0; i < n && parts.length < P_CAP; i++) { const a = Math.random() * 6.283, u = Math.random(); parts.push({ x, y, z, vx: Math.cos(a) * sp * u, vy: sp * (0.6 + Math.random() * 0.8), vz: Math.sin(a) * sp * u, g: o.g === undefined ? 12 : o.g, t: 0, d: o.d || 0.9, s: o.s || 0.16, c: colors[i % colors.length], grow: o.grow || 0 }); } }
  function face(c, f) { const p = people.get(c.id); if (p) { p.face = f; if (f === 'happy') p.hop = 1; } }
  function screen(x, y, z) { tmp.set(x, y, z).project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; }

  // ---- people ----
  function person(c) {
    const kind = c.vip || c.wasVip ? 'heron' : Models.CUSTOMERS[c.look % Models.CUSTOMERS.length], pool = pools[kind] = pools[kind] || [], m = pool.pop() || Models.animal(kind), b = bubble(); m.group.visible = true; scene.add(m.group); scene.add(b.o);
    const p = { m, kind, b, base: V(c.x, 1, c.z), lean: V(0, 0, 0), fly: 0, face: null }; people.set(c.id, p); return p;
  }
  function release(p) { drop(p.m.group); drop(p.b.o); pools[p.kind].push(p.m); bubblePool.push(p.b); }
  function pose(m, a, e, dt) { m.group.position.set(a.x, 0, a.z); m.group.rotation.y = a.a; }
  function base(e, node, a, dt) { node.updateWorldMatrix(true, false); node.getWorldPosition(e.base); const k = Math.min(1, dt * 7), f = Math.min(1.6, a.v * 0.3); e.lean.x += (-Math.sin(a.a) * f - e.lean.x) * k; e.lean.z += (-Math.cos(a.a) * f - e.lean.z) * k; }
  function stack(a, e, sc, rot) { const n = Math.max(0, a.carry.length - e.fly); for (let i = 0; i < n; i++) put(a.carry[i], carryPos(a, i, tmp), rot, i === n - 1 && e.hit > 0 ? sc * (1 + Math.sin(e.hit * Math.PI) * 0.3) : sc); }
  function steam(x, y, z) { burst(x, y, z, 1, ['#ffffff', '#fff0d8'], 0.7, { g: -1.6, d: 1, s: 0.2, grow: 1 }); }

  function frame(dt, real, hint) {
    time += real; const g = w; for (const k in inst) inst[k].count = 0; world3.update(real, time);
    // player
    const P = g.player, sit = g.soak > 0 && st.get('tub') && st.get('tub').v; if (hatId !== g.p.hat) { hatId = g.p.hat; player.hat.clear(); player.hat.add(Models.hat(hatId)); }
    pose(player, P); if (title) player.group.rotation.y = 0.5 + Math.sin(time * 0.4) * 0.25; if (sit) { const q = sit.slots.sit; player.group.position.set(g.by.tub.x + q.x, q.y, g.by.tub.z + q.z); player.group.rotation.y = 0; if (Math.random() < 0.4) burst(g.by.tub.x, 1, g.by.tub.z, 1, ['#ffffff', '#d8f4f2'], 2, { g: -1, d: 1, s: 0.3 }); }
    const cap = g.carryCap(); player.update(dt, Math.min(1, P.v / 6), P.carry.length / cap, g.zenLeft > 0); base(playerV, player.back, P, dt); playerV.hit = Math.max(0, (playerV.hit || 0) - real * 6); stack(P, playerV, BIG, P.a); if (P.hot > 0 && P.carry.length && Math.random() < real * 10) steam(playerV.base.x, playerV.base.y + 0.5, playerV.base.z); maxTag(P, P.carry.length >= cap);
    if (g.zenLeft > 0 && P.v > 1 && Math.random() < 0.5) burst(P.x, 0.3, P.z, 1, ['#ffd35c', '#ffb3c0', '#b8f0e6'], 1.2, { g: 1, d: 0.7, s: 0.2 });
    // ducklings follow in a line
    const L = trail[0]; if (!L || Math.hypot(L[0] - P.x, L[1] - P.z) > 0.18) { trail.unshift([P.x, P.z]); if (trail.length > 60) trail.pop(); }
    let di = 0; ducks.forEach((d, i) => { const got = g.S.ducks.includes(i), can = g.S.bought.length >= d.home[2]; d.group.visible = got || can; if (!d.group.visible) return; const o = d.group.position; let v = 0; if (got) { di++; const q = trail[Math.min(trail.length - 1, 5 + di * 4)] || [P.x, P.z]; const dx = q[0] - o.x, dz = q[1] - o.z, m = Math.hypot(dx, dz); if (m > 0.12) { const s = Math.min(m, dt * (3 + m * 3)); o.x += dx / m * s; o.z += dz / m * s; d.group.rotation.y = Math.atan2(dx, dz); v = 1; } } else { d.group.rotation.y = Math.sin(time * 0.7 + i) * 1.2; o.y = Math.abs(Math.sin(time * 5)) * 0.12; } if (got) o.y = 0; d.update(dt, v); });
    // stations
    for (const e of st.values()) {
      const s = e.s, v = e.v; if (e.pop < 1) { e.pop = Math.min(1, e.pop + real * 2.6); const k = e.pop, y = 1 + Math.sin(k * Math.PI * 2.4) * (1 - k) * 0.35; const o = v ? v.group : e.m && e.m.group; if (o) o.scale.set(k < 0.3 ? k / 0.3 : 2 - y, Math.max(0.02, k < 0.3 ? k / 0.3 : y), k < 0.3 ? k / 0.3 : 2 - y); }
      if (e.m) { const z = s.nap > 0; e.m.update(z ? 0 : dt, 0, false); e.m.group.rotation.z = z ? 0.16 : 0; snooze(s, z, 1.5); continue; } if (!v) continue;
      if (e.pop >= 1 && e.hit > 0) { e.hit = Math.max(0, e.hit - real * 5); const q = Math.sin(e.hit * Math.PI) * 0.055 * e.amp; v.group.scale.set(1 + q, 1 - q * 1.5, 1 + q); }
      if (s.kind === 'grow') { v.update(dt, s); for (let i = 0; i < Math.min(8, s.n - Math.min(e.fly, s.n)); i++) put(s.item, at(s, v.slots.items[i], tmp), i * 1.3, 1.15); if (s.n < 8 && s.grow01 > 0.15) put(s.item, at(s, v.slots.items[s.n], tmp), s.n * 1.3, 1.15 * s.grow01); const f = DATA.feed[s.item]; if (f) { need(s, !(s.fed > 0) && s.n < 5 && P.carry.includes(f) ? [{ item: f, n: 1 }] : null, 1.7); if (s.fed > 0 && Math.random() < real * 4) burst(s.x + Math.random() * 2 - 1, 0.7, s.z + Math.random() - 0.5, 1, ['#ff8fa0', '#ffd35c'], 1, { g: -1, d: 0.9, s: 0.17 }); } }
      else if (s.kind === 'shelf') { v.update(dt, s); const n = Math.max(0, s.n - e.fly); for (let i = 0; i < n; i++) put(s.item, at(s, v.slots.items[i], tmp), 0, 1.05); badge(s, 2.05); if (s.hot > 0 && s.n && Math.random() < real * 9) steam(s.x + (Math.random() - 0.5) * 2, 1.1, s.z); }
      else if (s.kind === 'make') {
        v.update(dt, { busy: s.busy, prog01: s.prog }); for (const it in s.inp) { const n = s.inp[it] - (e.flyIn[it] || 0); for (let i = 0; i < n; i++) put(it, slotPos(s, i, it, tmp), i * 0.5, 0.72); }
        for (let i = 0; i < s.out; i++) put(s.item, slotPos(s, i, s.item, tmp), 0, 1); if (s.out && s.hot > 0 && Math.random() < real * 7) { slotPos(s, 0, s.item, tmp); steam(tmp.x, tmp.y + 0.3, tmp.z); } if (s.gold && Math.random() < real * 12) burst(s.x + (Math.random() - 0.5) * 1.6, 1.4, s.z + 0.5, 1, ['#ffd35c', '#fff3c9'], 1.4, { g: -0.5, d: 0.8, s: 0.17 }); const miss = !s.busy && s.out < 8 ? Object.keys(s.need).filter(i => s.inp[i] < s.need[i]).map(i => ({ item: i, n: 1 })) : []; need(s, s.gold ? [{ txt: '\u2605', c: '#f0a500' }] : miss.length ? miss : null, 2.5); bar(s, v, s.jam > 0 ? Math.min(1, s.fix / 0.8) : s.busy ? s.prog : -1); if (s.jam > 0) { need(s, [{ txt: '!', c: '#d64536' }], 2.5); if (Math.random() < real * 14) burst(s.x + (Math.random() - 0.5) * 0.8, 1.9, s.z, 1, ['#6d6470', '#928894'], 1, { g: -2, d: 1.2, s: 0.34, grow: 1 }); }
        if (s.busy && !(s.jam > 0) && Math.random() < real * 3) burst(s.x, 2, s.z, 1, ['#ffffff'], 0.8, { g: -1.4, d: 1.3, s: 0.24, grow: 1 });
      } else if (s.kind === 'reg') { v.update(dt, s); const n = pileN(s); for (let i = 0; i < n; i++) put('coin', cashPos(s, i, tmp), i, 1); }
      else if (s.kind === 'tub') v.update(dt, { ready: g.p.zen >= 1 }); else v.update(dt, s);
    }
    // customers + helpers
    const seen = new Set(), asks = new Map(); for (const c of g.customers) { seen.add(c.id); const p = people.get(c.id) || person(c); pose(p.m, c); if (p.hop > 0) { p.hop = Math.max(0, p.hop - dt * 1.6); p.m.group.position.y = Math.abs(Math.sin(p.hop * Math.PI * 2)) * 0.4; } p.m.update(dt, Math.min(1, c.v / 3), c.carry.length > 0); base(p, p.m.hands, c, dt); stack(c, p, 0.9, c.a); const show = p.face ? [{ face: p.face }] : asking(c, asks) ? c.vip ? c.list : c.list.slice(0, 1) : null; p.b.o.visible = !!show && Math.abs(c.x) < level.B.x1 + 3; if (show) { drawBubble(p.b, show, c.vip ? 'vip' : ''); p.b.o.position.set(c.x, p.kind === 'heron' ? 2.25 : 1.62, c.z); } }
    for (const [id, p] of people) if (!seen.has(id)) { release(p); people.delete(id); }
    for (const h of g.helpers) { let e = helpers.get(h.id); if (!e) { e = { m: Models.animal('otter'), base: V(h.x, 1, h.z), lean: V(0, 0, 0), fly: 0 }; root.add(e.m.group); helpers.set(h.id, e); } pose(e.m, h); e.m.update(dt, Math.min(1, h.v / 3), h.carry.length > 0); base(e, e.m.hands, h, dt); stack(h, e, 0.9, h.a); const z = h.nap > 0; e.m.group.rotation.z = z ? 0.2 : 0; snooze(h, z, 1.6); if (h.pep > 0 && h.v > 1 && Math.random() < real * 14) burst(h.x, 0.25, h.z, 1, ['#ffd35c', '#ffffff'], 1, { g: 1, d: 0.5, s: 0.16 }); }
    const G = g.goose; if (G) { if (!gooseV) { gooseV = { m: Models.animal('goose'), base: V(G.x, 1, G.z), lean: V(0, 0, 0), fly: 0 }; root.add(gooseV.m.group); } pose(gooseV.m, G); gooseV.m.update(dt, Math.min(1, G.v / 4), G.state === 'shoo'); base(gooseV, gooseV.m.hands, G, dt); stack(G, gooseV, 0.7, G.a); if (G.state === 'shoo' && Math.random() < real * 16) burst(G.x, 0.8, G.z, 1, ['#ffffff'], 2, { g: 2, d: 0.9, s: 0.16 }); } else if (gooseV) { drop(gooseV.m.group); gooseV = null; }
    const Q = g.parcel; if (Q) { if (!box) { box = Models.parcel(); root.add(box); } const k = Math.min(1, Q.t * 2); box.position.set(Q.x, (1 - k) * (1 - k) * 7 + Math.abs(Math.sin(time * 3.2)) * 0.14, Q.z); box.rotation.y = Math.sin(time * 1.6) * 0.25; box.visible = Q.left > 6 || Math.sin(time * 14) > -0.3; } else if (box) { drop(box); box = null; }
    // flights
    for (let i = flights.length - 1; i >= 0; i--) { const f = flights[i]; if (f.delay > 0) { f.delay -= real; continue; } f.t += dt / f.d; if (f.t >= 1) { if (f.count) { if (f.to.kind === 'make') f.e.flyIn[f.item]--; else f.e.fly--; } flights.splice(i, 1); continue; } const b = f.end || slotPos(f.to, f.slot, f.item, tmp2), k = f.t; tmp.lerpVectors(f.a, b, k); tmp.y += Math.sin(k * Math.PI) * f.h; put(f.item, tmp, k * 6, f.s); }
    // pads
    const open = g.pads(), ids = new Set(open.map(p => p.id)); for (const p of open) { let e = pads.get(p.id); if (!e) { const b = board(256, 256, true); b.o.rotation.x = -Math.PI / 2; b.o.position.set(p.x, 0.045, p.z); b.o.renderOrder = 2; root.add(b.o); e = { b, k: 0 }; pads.set(p.id, e); } drawPad(e.b, p); e.k = Math.min(1, e.k + real * 3); const on = g.p.coins >= p.left ? 1 + Math.sin(time * 4) * 0.035 : 1; e.b.o.scale.setScalar(2.2 * e.k * on); } for (const [id, e] of pads) if (!ids.has(id)) { scrap(e.b); pads.delete(id); }
    // arrow
    arrow.visible = chevron.visible = false; if (hint && !title) { const d = Math.hypot(hint.x - P.x, hint.z - P.z), tall = hint.why === 'nap' ? 2.9 : hint.why === 'jam' ? 4 : hint.why === 'goose' ? 1.7 : hint.s && hint.s.solid && g.by[hint.s.id] ? 3.1 : 1.3; arrow.visible = true; arrow.position.set(hint.x, tall + Math.sin(time * 5) * 0.18, hint.z); arrow.rotation.y = time * 2; if (d > 5) { const a = Math.atan2(hint.x - P.x, hint.z - P.z); chevron.visible = true; chevron.position.set(P.x + Math.sin(a) * 1.9, 0.25, P.z + Math.cos(a) * 1.9); chevron.rotation.y = a; } }
    ambient(real); particles(real); for (const k in inst) { inst[k].instanceMatrix.needsUpdate = true; inst[k].visible = inst[k].count > 0; }
    camera(real); ren.render(scene, cam);
  }
  function snooze(a, on, y) { need(a, on ? [{ txt: 'Zz' }] : null, y); }
  function need(s, list, y) { let b = needs.get(s.id); if (!list) { if (b) b.o.visible = false; return; } if (!b) { b = board(256, 144); b.o.scale.set(1.45, 0.82, 1); b.o.center.set(0.5, 0); b.o.renderOrder = 8; root.add(b.o); needs.set(s.id, b); } b.o.visible = true; b.o.position.set(s.x, y + Math.sin(time * 3 + s.x) * 0.07, s.z); drawBubble(b, list, s.kind === 'make' ? 'need' : ''); }
  function bar(s, v, k) { let b = bars.get(s.id); if (k < 0) { if (b) b.visible = false; return; } if (!b) { b = new T.Group(); const mk = (c, o) => { const p = new T.Sprite(new T.SpriteMaterial({ color: c, depthTest: false })); p.renderOrder = o; return p; }; const A = mk('#6b4634', 6), B = mk('#6fd9a8', 7); A.scale.set(1.24, 0.26, 1); b.add(A, B); b.fill = B; root.add(b); bars.set(s.id, b); } b.visible = true; const q = v.slots.bar; b.position.set(s.x + q.x, q.y, s.z + q.z); const L = 1.12 * Math.max(0.02, k); b.fill.scale.set(L, 0.15, 1); b.fill.position.x = (L - 1.12) / 2; }

  function asking(c, asks) { if (c.state !== 'shop' || !c.list.length) return false; if (c.vip) return true; if (!c.shelf || c.path && c.path.length) return false; const n = asks.get(c.shelf) || 0; asks.set(c.shelf, n + 1); return n < 2; }
  const FX = { petal: ['#ffd0dc', '#fff3c9'], steam: ['#ffffff', '#fdeee6'], snow: ['#ffffff', '#e8f3ff'], firefly: ['#ffe98a', '#fff6c2'] }; let ambT = 0;
  function ambient(dt) { ambT -= dt; if (ambT > 0 || parts.length > 220 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; ambT = level.theme.fx === 'snow' ? 0.05 : 0.16; const f = level.theme.fx, x = look.x + (Math.random() - 0.5) * 30, z = look.z + (Math.random() - 0.5) * 22, up = f === 'steam' || f === 'firefly'; parts.push({ x, y: up ? 0.2 : 9, z, vx: 0.5, vy: up ? 0.7 : f === 'snow' ? -1.7 : -1.2, vz: 0.2, g: 0, t: 0, d: up ? 3.5 : 6, s: f === 'steam' ? 0.3 : f === 'firefly' ? 0.1 : 0.12, c: FX[f][Math.random() < 0.5 ? 0 : 1], sway: 1, grow: 0 }); }
  function particles(dt) { let n = 0; for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t >= p.d) { parts.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += (p.vx + (p.sway ? Math.sin(p.t * 2 + p.z) * 0.6 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.05 && p.g > 0) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } if (n >= P_CAP) continue; const k = p.t / p.d, s = p.s * (p.grow ? 0.6 + k : 1) * Math.min(1, (1 - k) * 3, k * 8 + 0.2); dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.t * 3, p.t * 2, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); pMesh.setMatrixAt(n, dummy.matrix); pMesh.setColorAt(n++, col.set(p.c)); } pMesh.count = n; pMesh.instanceMatrix.needsUpdate = true; if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true; }
  function camera(dt) {
    const P = w.player, B = level.B; shake = Math.max(0, shake - dt); let tx = P.x, tz = P.z + 0.4; if (title) { tx = P.x + Math.sin(time * 0.2) * 0.9; tz = P.z + 0.2; if (short) tx -= 2.4; } else { tz = Math.min(P.z - 0.6, B.z1 - 5.2); const mx = Math.max(0, (B.x1 - B.x0) / 2 - 8 * cam.aspect * zoom * 0.62); tx = T.MathUtils.clamp(tx, -mx - 1, mx + 1); }
    if (cam.aspect < 1) { tx = P.x + (title ? 0 : 0.9); if (!title) tz = Math.min(P.z - 0.8, B.z1 - 4); } const k = 1 - Math.exp(-dt * 6); look.x += (tx - look.x) * k; look.z += (tz - look.z) * k; const d = title ? 9 * zoom : 18.5 * zoom, h = title ? 0.3 : 0.92, s = shake * 0.35;
    const yaw = title ? 0 : YAW, r = Math.cos(h) * d; cam.position.set(look.x + Math.sin(yaw) * r + (Math.random() - 0.5) * s, Math.sin(h) * d + (Math.random() - 0.5) * s, look.z + Math.cos(yaw) * r); cam.lookAt(look.x, title ? 1.35 : 0.4, look.z); sun.position.set(look.x - 9, 24, look.z + 9); sun.target.position.set(look.x, 0, look.z);
  }
  const redraw = () => { for (const e of pads.values()) e.b.key = ''; for (const b of [...needs.values(), ...badges.values()]) b.key = ''; for (const b of bubblePool) b.key = ''; for (const e of people.values()) e.b.key = ''; };
  return { init, icons, setIcons, redraw, setWorld, frame, perf, onMove, onBuild, onCash, onPay, bump, burst, face, screen, yaw: YAW, set title(v) { title = v; }, get info() { return { calls: ren.info.render.calls, tris: ren.info.render.triangles, geos: ren.info.memory.geometries, tex: ren.info.memory.textures, ratio, parts: parts.length, flights: flights.length }; } };
})();
