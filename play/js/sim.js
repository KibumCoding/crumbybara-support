// The game brain. No DOM, no three.js: it also runs in node for tests/sim.test.js.
const Sim = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const CELL = 0.5, SHELF_CAP = 12, GROW_CAP = 8, OUT_CAP = 8, IN_CAP = 8, SELL_R = 1.15;

  const newLevel = () => ({ bought: [], paid: {}, up: {}, ducks: [], pile: 0, rate: 0, done: false, visited: false });
  const newProfile = () => ({ v: 1, coins: 0, stars: 0, level: 0, up: {}, hats: ['toque'], hat: 'toque', levels: D.levels.map(newLevel), quest: null, questNo: 0, zen: 0, ended: false, stats: { served: 0, sold: 0, earned: 0, time: 0, bestQueue: 0, geese: 0, bestStreak: 0 }, music: 0.7, sfx: 0.8, t: 0,
    season: 0, sold: {}, visits: 0, daily: { day: '', n: [0, 0, 0], gift: false }, boost: 0, boostCd: 0 });

  // Accept anything that was in storage and return a safe profile.
  function repair(raw) {
    const p = newProfile(); if (!raw || typeof raw !== 'object' || raw.v !== 1) return p;
    const num = (x, d = 0) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : d);
    for (const k of ['coins', 'stars', 'questNo', 'zen', 't']) p[k] = num(raw[k]);
    p.coins = Math.floor(p.coins); p.stars = Math.floor(p.stars); p.zen = Math.min(1, p.zen);
    p.music = clamp(num(raw.music, 0.7), 0, 1); p.sfx = clamp(num(raw.sfx, 0.8), 0, 1); p.ended = !!raw.ended;
    for (const k in p.stats) p.stats[k] = num(raw.stats && raw.stats[k]);
    p.season = Math.min(999, Math.floor(num(raw.season))); p.visits = Math.floor(num(raw.visits)); p.boost = Math.min(BOOST, num(raw.boost)); p.boostCd = Math.min(BOOST_CD, num(raw.boostCd));
    for (const k in D.items) if (D.items[k].price && raw.sold && typeof raw.sold === 'object') { const v = Math.floor(num(raw.sold[k])); if (v) p.sold[k] = v; }
    const dy = raw.daily; if (dy && typeof dy === 'object' && /^\d{4}-\d\d-\d\d$/.test(dy.day)) p.daily = { day: dy.day, n: [0, 1, 2].map(i => Math.floor(num(dy.n && dy.n[i]))), gift: !!dy.gift };
    const ups = (src, scope) => { const o = {}; for (const u of D.upgrades) if (u.scope === scope && src) o[u.id] = Math.min(u.max, Math.floor(num(src[u.id]))); return o; };
    p.up = ups(raw.up, 'all');
    if (Array.isArray(raw.hats)) p.hats = [...new Set(['toque', ...raw.hats.filter(h => D.hats.some(x => x.id === h))])];
    if (p.hats.includes(raw.hat)) p.hat = raw.hat;
    D.levels.forEach((L, i) => {
      const r = raw.levels && raw.levels[i], o = p.levels[i]; if (!r) return;
      o.bought = L.pads.map(x => x[0]).filter(id => Array.isArray(r.bought) && r.bought.includes(id));
      for (const [id, cost] of L.pads) if (r.paid && !o.bought.includes(id)) { const v = Math.floor(num(r.paid[id])); if (v) o.paid[id] = Math.min(v, padCost(p, cost) - 1); }
      o.up = ups(r.up, 'shop'); o.ducks = Array.isArray(r.ducks) ? [0, 1, 2].filter(d => r.ducks.includes(d)) : [];
      o.pile = Math.floor(num(r.pile)); o.rate = num(r.rate); o.visited = !!r.visited; if (r.done === true) { o.bought = L.pads.map(x => x[0]); o.paid = {}; } o.done = o.bought.length === L.pads.length; // a finished shop stays finished when a new pad is added
    });
    const open = i => i === 0 || p.levels[i - 1].done;
    const want = Math.floor(num(raw.level)); p.level = D.levels[want] && open(want) ? want : 0;
    const q = raw.quest; if (q && ['sell', 'serve', 'earn', 'zen'].includes(q.kind) && num(q.goal) > 0) p.quest = { kind: q.kind, item: D.items[q.item] ? q.item : null, goal: q.goal, n: num(q.n), stars: num(q.stars, 1), coins: num(q.coins), level: num(q.level) };
    return p;
  }

  const up = id => D.upgrades.find(u => u.id === id);
  const upLevel = (p, id, lvl = p.level) => { const u = up(id); return (u.scope === 'all' ? p.up[id] : p.levels[lvl].up[id]) || 0; };
  const upVal = (p, id, lvl) => up(id).val(upLevel(p, id, lvl));
  const nice = n => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1)); return Math.round(n / k) * k; };
  const upCost = (p, id) => { const u = up(id), l = upLevel(p, id); return l >= u.max ? Infinity : nice(u.cost(l, D.shopScale[p.level]) * costMul(p)); };

  // ---- things that never run out: seasons, recipe mastery, daily goals, booster ----
  const BOOST = 180, BOOST_CD = 480, BOOST_STARS = 2;
  const priceMul = (p, s = p.season) => 1 + 0.5 * s, costMul = (p, s = p.season) => 1 + 0.35 * s;
  const padCost = (p, cost) => p.season ? nice(cost * costMul(p)) : cost;
  const need = l => l < 3 ? [10, 50, 200][l] : 1000 * Math.pow(4, l - 3); // sales that reach mastery level l + 1
  const mastery = (p, item) => { const n = p.sold[item] || 0; let l = 0; while (n >= need(l)) l++; return { level: l, n, goal: need(l), from: l ? need(l - 1) : 0 }; };
  const allDone = p => p.levels.every(l => l.done);
  function newSeason(p) {
    if (!allDone(p)) return null; p.season++; p.coins = 0; p.up = {}; p.level = 0; p.levels = D.levels.map(newLevel); p.quest = null; p.zen = 0; p.boost = 0; p.ended = false; p.stars += D.seasonStars;
    const hats = D.hats.filter(h => h.season && h.season <= p.season && !p.hats.includes(h.id)); for (const h of hats) p.hats.push(h.id); return { season: p.season, hats };
  }
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; };
  const dailyGoals = day => { // same three goals for everyone on the same date
    const pool = [...D.dailies], out = []; for (let i = 0; i < 3; i++) { const g = pool.splice(hash(day + i) % pool.length, 1)[0], goal = g.goals[hash(day + 'n' + i) % g.goals.length]; out.push({ kind: g.kind, goal, text: g.text(goal) }); } return out;
  };
  const event = day => { const d = day ? new Date(day + 'T12:00:00Z').getUTCDay() : -1; return D.events[d] || null; };
  function newDay(p, day) { if (!day || p.daily.day === day) return false; p.daily = { day, n: [0, 0, 0], gift: false }; return true; }
  // The gift grows over seven visits and then starts again. A missed day never costs anything.
  const giftOf = (p, k = p.visits % 7) => ({ n: k + 1, coins: nice(D.items[D.levels[p.level].st.find(s => s.kind === 'shelf').item].price * 8 * priceMul(p) * (1 + k * 0.5)), stars: [0, 0, 1, 0, 1, 0, 3][k] });
  function claimGift(p) { if (!p.daily.day || p.daily.gift) return null; const g = giftOf(p); p.daily.gift = true; p.visits++; p.coins += g.coins; p.stats.earned += g.coins; p.stars += g.stars; return g; }
  function startBoost(p) { if (p.boostCd > 0) return false; p.boost = BOOST; p.boostCd = BOOST_CD; return true; }

  const stock = s => s.kind === 'make' ? s.out : s.n; // finished goods waiting at a patch or an oven

  const HOT_OVEN = 7, HOT_CARRY = 8, HOT_SHELF = 14;
  class World {
    constructor(profile, emit = () => {}, rand = Math.random) {
      this.p = profile; this.i = profile.level; this.L = D.levels[this.i]; this.S = profile.levels[this.i]; this.emit = emit; this.rand = rand;
      this.input = { x: 0, y: 0 }; this.t = 0; this.stations = []; this.by = {}; this.customers = []; this.helpers = []; this.spawnT = 1; this.nextId = 1;
      this.zenLeft = 0; this.soak = 0; this.rush = 0; this.rushT = 110 + rand() * 50; this.vipT = 90 + rand() * 40; this.earnWin = 0; this.earnT = 0;
      this.fussT = 45; this.fussLast = ''; this.goose = null; this.parcel = null; this.streak = 0;
      if (!this.S.visited) { this.S.visited = true; profile.coins += Math.round(this.L.grant * costMul(profile)); }
      this.player = { kind: 'player', x: this.L.start[0], z: this.L.start[1], a: Math.PI, v: 0, carry: [], cool: 0, still: 0, hot: 0 }; this.bakes = 0;
      this.bin = { id: 'bin', kind: 'bin', x: this.L.bin[0], z: this.L.bin[1], w: 0.8, d: 0.8, solid: true };
      for (const id of [...this.L.built, ...this.S.bought]) this.addStation(id, true);
      this.buildNav(); this.newQuest(false);
      // Never strand a player who has no till and cannot afford one.
      if (!this.started()) { const need = this.L.pads.slice(0, this.L.pads.findIndex(d => d[0] === 'reg1') + 1).reduce((n, [id, c]) => n + (this.S.bought.includes(id) ? 0 : padCost(profile, c) - (this.S.paid[id] || 0)), 0); if (profile.coins < need) profile.coins = need; }
    }

    // ---- building the shop ----
    def(id) { return this.L.st.find(s => s.id === id); }
    addStation(id, quiet) {
      const d = this.def(id); if (!d || this.by[id]) return;
      const s = { ...d }; this.by[id] = s; this.stations.push(s);
      if (s.kind === 'grow') { s.n = quiet ? 4 : 3; s.t = 0; }
      if (s.kind === 'make') { s.inp = {}; for (const k in s.need) s.inp[k] = 0; s.out = 0; s.prog = 0; s.busy = false; s.hot = 0; s.gold = false; }
      if (s.kind === 'shelf') { s.n = 0; s.hot = 0; }
      if (s.kind === 'reg') { s.queue = []; s.pile = id === 'reg1' ? this.S.pile : 0; s.prog = 0; s.staff = false; }
      if (s.kind === 'cashier') this.by[s.reg] && (this.by[s.reg].staff = true);
      if (s.kind === 'helper') this.helpers.push({ kind: 'helper', id: this.nextId++, x: s.x, z: s.z, a: 0, v: 0, carry: [], cool: 0, job: null, path: null, idle: 0 });
      return s;
    }
    started() { return this.S.bought.includes('reg1'); }
    settled() { return this.i > 0 || this.S.bought.length >= 9; } // no surprises until the shop runs on its own
    pads() { // up to two open pads; the final goal shows only when everything else is built
      const first = this.L.pads.findIndex(d => d[0] === 'reg1') + 1, left = (this.started() ? this.L.pads : this.L.pads.slice(0, first)).filter(([id]) => !this.S.bought.includes(id)); // oven, shelf and till come first
      return left.filter(([id]) => id !== 'goal' || left.length === 1).slice(0, 2).map(([id, base]) => { const d = this.def(id), cost = padCost(this.p, base); return { id, cost, left: cost - (this.S.paid[id] || 0), x: d.x, z: d.z, kind: d.kind, item: d.item }; });
    }
    buyPad(id) { if (this.S.bought.includes(id)) return;
      delete this.S.paid[id]; this.S.bought.push(id); const s = this.addStation(id);
      this.buildNav(); this.repathAll(); this.emit('build', { s });
      if (s.solid) this.pushOut(this.player);
      if (id === 'goal') { this.S.done = true; if (this.i === D.levels.length - 1) { this.p.ended = true; this.emit('ending'); } else this.emit('unlock', { level: this.i + 1 }); }
    }

    // ---- navigation grid + A* ----
    buildNav() {
      const B = this.L.B, x0 = B.x0 - 6, x1 = B.x1 + 6, z0 = B.z0, z1 = B.z1 + 4.4;
      const W = Math.round((x1 - x0) / CELL), H = Math.round((z1 - z0) / CELL), g = new Uint8Array(W * H), R = 0.42;
      this.nav = { x0, z0, W, H, g };
      const solids = this.solids();
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL; let b = 0;
        if (z < B.z1 + 0.6 && (x < B.x0 + 0.4 || x > B.x1 - 0.4 || z < B.z0 + 0.5)) b = 1;
        if (z > B.z1 - 0.4 && z < B.z1 + 0.6 && (x < this.L.door[0] + 0.3 || x > this.L.door[1] - 0.3)) b = 1;
        if (!b) for (const s of solids) if (Math.abs(x - s.x) < s.w / 2 + R && Math.abs(z - s.z) < s.d / 2 + R) { b = 1; break; }
        g[j * W + i] = b;
      }
    }
    solids() { return this.stations.filter(s => s.solid).concat(this.bin); }
    cell(x, z) { const n = this.nav; return [clamp(Math.floor((x - n.x0) / CELL), 0, n.W - 1), clamp(Math.floor((z - n.z0) / CELL), 0, n.H - 1)]; }
    free(x, z) { const [i, j] = this.cell(x, z); return !this.nav.g[j * this.nav.W + i]; }
    nearestFree(x, z) {
      const n = this.nav, [ci, cj] = this.cell(x, z); if (!n.g[cj * n.W + ci]) return [ci, cj];
      for (let r = 1; r < 14; r++) { let best = null, bd = 1e9; for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= n.W || j >= n.H || n.g[j * n.W + i]) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = [i, j]; } } if (best) return best; }
      return [ci, cj];
    }
    clearLine(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (!this.free(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; }
    findPath(ax, az, bx, bz) {
      if (this.clearLine(ax, az, bx, bz)) return [[bx, bz]];
      const n = this.nav, W = n.W, H = n.H, [si, sj] = this.nearestFree(ax, az), [ei, ej] = this.nearestFree(bx, bz), S = sj * W + si, E = ej * W + ei;
      const pt = c => [n.x0 + (c % W + 0.5) * CELL, n.z0 + (Math.floor(c / W) + 0.5) * CELL];
      const G = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), hf = [], hc = [];
      const push = (f, c) => { let i = hf.length; hf.push(f); hc.push(c); while (i) { const q = (i - 1) >> 1; if (hf[q] <= f) break; hf[i] = hf[q]; hc[i] = hc[q]; i = q; } hf[i] = f; hc[i] = c; };
      const pop = () => { const r = hc[0], f = hf.pop(), c = hc.pop(), N = hf.length; if (N) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= N) break; if (k + 1 < N && hf[k + 1] < hf[k]) k++; if (hf[k] >= f) break; hf[i] = hf[k]; hc[i] = hc[k]; i = k; } hf[i] = f; hc[i] = c; } return r; };
      const h = (i, j) => { const a = Math.abs(i - ei), b = Math.abs(j - ej); return Math.max(a, b) + 0.414 * Math.min(a, b); };
      G[S] = 0; push(h(si, sj), S); let found = S === E;
      while (hf.length) {
        const c = pop(); if (done[c]) continue; done[c] = 1; if (c === E) { found = true; break; }
        const i = c % W, j = Math.floor(c / W);
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue;
          const k = b * W + a; if (n.g[k] || done[k]) continue; if (di && dj && (n.g[j * W + a] || n.g[b * W + i])) continue;
          const ng = G[c] + (di && dj ? 1.414 : 1); if (ng < G[k]) { G[k] = ng; from[k] = c; push(ng + h(a, b), k); }
        }
      }
      if (!found) return null;
      const raw = []; for (let c = E; c !== -1 && c !== S; c = from[c]) raw.push(pt(c)); raw.push(pt(S)); raw.reverse();
      if (this.free(bx, bz)) raw.push([bx, bz]);
      const out = []; let k = 0; while (k < raw.length - 1) { let m = raw.length - 1; while (m > k + 1 && !this.clearLine(raw[k][0], raw[k][1], raw[m][0], raw[m][1])) m--; out.push(raw[m]); k = m; }
      return out.length ? out : [raw[raw.length - 1]];
    }
    goTo(a, x, z) { a.tx = x; a.tz = z; a.path = this.findPath(a.x, a.z, x, z) || [[x, z]]; }
    repathAll() { for (const a of [...this.customers, ...this.helpers, ...(this.goose ? [this.goose] : [])]) if (a.path && a.path.length) this.goTo(a, a.tx, a.tz); for (const c of this.customers) if (c.state === 'shop') c.spot = null; for (const h of this.helpers) if (h.job) h.job.spot = null; }
    walk(a, dt, speed) { // true once arrived
      let left = speed * dt; const ox = a.x, oz = a.z;
      while (left > 0 && a.path && a.path.length) { const [x, z] = a.path[0], d = Math.hypot(x - a.x, z - a.z); if (d <= left) { a.x = x; a.z = z; left -= d; a.path.shift(); } else { a.x += (x - a.x) / d * left; a.z += (z - a.z) / d * left; left = 0; } }
      const dx = a.x - ox, dz = a.z - oz, m = Math.hypot(dx, dz); a.v = m / Math.max(dt, 1e-6); if (m > 1e-4) a.a = turn(a.a, Math.atan2(dx, dz), dt * 12);
      return !a.path || !a.path.length;
    }
    spots(s) { // walkable standing points around a solid station
      const out = [], o = 0.72; for (const t of [0, -0.9, 0.9]) { out.push([s.x + t, s.z + s.d / 2 + o], [s.x + t, s.z - s.d / 2 - o]); } out.push([s.x - s.w / 2 - o, s.z], [s.x + s.w / 2 + o, s.z]);
      return out.filter(([x, z]) => this.free(x, z));
    }
    spotFor(a, s, taken = []) {
      if (!s.solid) return [s.x + (this.rand() - 0.5) * 1.6, s.z + (this.rand() - 0.5) * 1.2];
      let best = null, bd = 1e9; for (const p of this.spots(s)) { let d = Math.hypot(p[0] - a.x, p[1] - a.z); if (taken.some(q => q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.6)) d += 100; if (d < bd) { bd = d; best = p; } }
      return best || [s.x, s.z + s.d / 2 + 0.72];
    }
    dist(a, s) { return Math.hypot(Math.max(0, Math.abs(a.x - s.x) - s.w / 2), Math.max(0, Math.abs(a.z - s.z) - s.d / 2)); }

    // ---- moving goods ----
    take(a, s, cap) {
      if (a.carry.length >= cap) return false;
      if (s.kind === 'grow' && s.n > 0) { s.n--; a.carry.push(s.item); this.emit('move', { item: s.item, from: s, slot: s.n, to: a, i: a.carry.length - 1, who: a.kind }); return true; }
      if (s.kind === 'make' && s.out > 0) { s.out--; a.carry.push(s.item); this.emit('move', { item: s.item, from: s, slot: s.out, to: a, i: a.carry.length - 1, who: a.kind }); if (a === this.player) this.fresh(s); return true; }
      return false;
    }
    // Hot from the oven: carry it to the shelf before it cools and it sells for half as much again. Only the baker can do this, helpers are too slow.
    fresh(s) {
      if (s.hot > 0) this.player.hot = HOT_CARRY;
      if (s.gold) { s.gold = false; const n = Math.round(this.price(s.item) * 6); this.earn(n); this.emit('gold', { s, n }); }
    }
    wants(s, item) { return s.kind === 'shelf' ? s.item === item && s.n < SHELF_CAP : s.kind === 'make' ? item in s.need && s.inp[item] < IN_CAP : false; }
    drop(a, s) {
      for (let i = a.carry.length - 1; i >= 0; i--) {
        const it = a.carry[i]; if (!this.wants(s, it)) continue;
        a.carry.splice(i, 1); if (a === this.player && s.kind === 'shelf' && a.hot > 0) { const was = s.hot > 0; s.hot = HOT_SHELF; if (!was) this.emit('hot', { s }); } const slot = s.kind === 'shelf' ? s.n++ : s.inp[it]++;
        this.emit('move', { item: it, from: a, slot: i, to: s, i: slot, who: a.kind }); return true;
      }
      return false;
    }
    price(item) { return D.items[item].price * upVal(this.p, 'price', this.i) * (1 + this.duckCount() * 0.03) * priceMul(this.p) * (1 + mastery(this.p, item).level * 0.05) * this.today('price'); }
    today(k) { const e = event(this.p.daily.day); return e && e.on === k ? e.x : 1; }
    duckCount() { return this.p.levels.reduce((n, l) => n + l.ducks.length, 0); }
    daily(kind, n) {
      const d = this.p.daily; if (!d.day) return; const gs = dailyGoals(d.day), i = gs.findIndex(g => g.kind === kind); if (i < 0 || d.n[i] >= gs[i].goal) return;
      d.n[i] = Math.min(gs[i].goal, d.n[i] + n); if (d.n[i] < gs[i].goal) return;
      const all = gs.every((g, k) => d.n[k] >= g.goal), stars = all ? 3 : 1; this.p.stars += stars; this.emit('daily', { text: gs[i].text, stars, all });
    }
    sell(item) { const a = mastery(this.p, item).level; this.p.sold[item] = (this.p.sold[item] || 0) + 1; const b = mastery(this.p, item).level; if (b > a) { this.p.stars += 1; this.emit('mastery', { item, level: b }); } }
    earn(n) { this.p.coins += n; this.p.stats.earned += n; this.quest('earn', n); }

    // ---- one tick ----
    step(dt) {
      this.t += dt; this.p.stats.time += dt;
      this.stepPlayer(dt); this.stepStations(dt); this.stepCustomers(dt); for (const h of this.helpers) this.stepHelper(h, dt); this.stepEvents(dt); this.stepFuss(dt);
      this.S.pile = this.stations.reduce((n, s) => n + (s.kind === 'reg' ? s.pile : 0), 0);
      this.earnT += dt; if (this.earnT >= 10) { const r = this.earnWin / this.earnT * 60; this.S.rate = this.S.rate ? this.S.rate * 0.85 + r * 0.15 : r; this.earnT = 0; this.earnWin = 0; }
    }

    pushOut(a) {
      const R = 0.45, B = this.L.B, X0 = B.x0 + 0.6, X1 = B.x1 - 0.6, Z0 = B.z0 + 0.7, Z1 = B.z1 - 0.7;
      for (let pass = 0; pass < 3; pass++) for (const s of this.solids()) {
        // no room to stand between a station and the wall: the station reaches the wall, so nobody gets wedged behind it
        let x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, z0 = s.z - s.d / 2, z1 = s.z + s.d / 2;
        if (x0 - R < X0) x0 = -99; if (x1 + R > X1) x1 = 99; if (z0 - R < Z0) z0 = -99; if (z1 + R > Z1) z1 = 99;
        if (a.x <= x0 - R || a.x >= x1 + R || a.z <= z0 - R || a.z >= z1 + R) continue;
        const cx = clamp(a.x, x0, x1), cz = clamp(a.z, z0, z1), ex = a.x - cx, ez = a.z - cz, l = Math.hypot(ex, ez);
        if (l > 1e-6) { if (l < R) { a.x = cx + ex / l * R; a.z = cz + ez / l * R; } continue; }
        const l0 = a.x - x0, l1 = x1 - a.x, l2 = a.z - z0, l3 = z1 - a.z, k = Math.min(l0, l1, l2, l3);
        if (k === l0) a.x = x0 - R; else if (k === l1) a.x = x1 + R; else if (k === l2) a.z = z0 - R; else a.z = z1 + R;
      }
      a.x = clamp(a.x, X0, X1); a.z = clamp(a.z, Z0, Z1);
    }
    carryCap() { return upVal(this.p, 'carry'); }
    speed() { return upVal(this.p, 'speed') * (this.zenLeft > 0 ? 1.35 : 1); }
    stepPlayer(dt) {
      const p = this.player; p.cool -= dt; p.hot = Math.max(0, p.hot - dt);
      if (this.soak > 0) { this.soak -= dt; p.v = 0; if (this.soak <= 0) { this.zenLeft = 20; p.x = this.soakFrom[0]; p.z = this.soakFrom[1]; this.pushOut(p); this.quest('zen', 1); this.emit('zen'); } return; }
      let { x, y } = this.input; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      const sp = this.speed(), ox = p.x, oz = p.z;
      p.x += x * sp * dt; p.z += y * sp * dt; this.pushOut(p);
      p.v = Math.hypot(p.x - ox, p.z - oz) / dt; if (m > 0.08) { p.a = turn(p.a, Math.atan2(x, y), dt * 14); p.still = 0; } else p.still += dt;
      if (p.cool <= 0 && this.interact(p)) p.cool = 0.07;
      if (p.still > 0.15) for (const pad of this.pads()) { const d = this.def(pad.id); if (Math.abs(p.x - d.x) < Math.max(1.1, d.w / 2) && Math.abs(p.z - d.z) < Math.max(1.1, d.d / 2)) {
        const amt = Math.min(Math.ceil(Math.max(pad.cost / 1.3, 25) * dt), Math.floor(this.p.coins), pad.left);
        if (amt > 0) { this.p.coins -= amt; this.S.paid[pad.id] = (this.S.paid[pad.id] || 0) + amt; this.emit('pay', { pad, amt }); if (amt >= pad.left) this.buyPad(pad.id); }
        else if (!this.broke || this.t - this.broke > 3) { this.broke = this.t; this.emit('broke', { pad }); }
        break;
      } }
      const tub = this.by.tub; if (tub && this.p.zen >= 1 && this.zenLeft <= 0 && this.dist(p, tub) < 0.75) { this.p.zen = 0; this.soak = 1.6; this.soakFrom = [p.x, p.z]; p.x = tub.x; p.z = tub.z; this.emit('soak'); }
      this.L.ducks.forEach((d, i) => { if (!this.S.ducks.includes(i) && this.S.bought.length >= d[2] && Math.hypot(p.x - d[0], p.z - d[1]) < 1.6) { this.S.ducks.push(i); this.emit('duck', { i }); } });
    }
    interact(p) {
      const cap = this.carryCap();
      for (const s of this.stations) {
        if (s.kind === 'shelf' && this.dist(p, s) < SELL_R && this.drop(p, s)) return true;
        if (s.kind === 'make' && this.dist(p, s) < SELL_R && (this.drop(p, s) || this.take(p, s, cap))) return true;
        if (s.kind === 'grow' && !(s.fed > 0) && D.feed[s.item] && this.dist(p, s) < 0.15 && p.carry.includes(D.feed[s.item])) { const i = p.carry.lastIndexOf(D.feed[s.item]), it = p.carry.splice(i, 1)[0]; s.fed = 30; this.emit('move', { item: it, from: p, slot: i, to: s, i: 0, who: 'player' }); this.emit('fed', { s }); return true; }
        if (s.kind === 'grow' && this.dist(p, s) < 0.15 && this.take(p, s, cap)) return true;
        if (s.kind === 'reg' && s.pile > 0 && this.dist(p, s) < 1.1) { const n = s.pile; s.pile = 0; this.earn(n); this.emit('cash', { s, n }); return true; }
      }
      if (p.carry.length && p.still > 0.35 && this.dist(p, this.bin) < 0.9) { const it = p.carry.pop(); this.emit('move', { item: it, from: p, slot: p.carry.length, to: this.bin, i: 0, who: 'player' }); return true; }
      return false;
    }

    stepStations(dt) {
      const k = upVal(this.p, 'oven', this.i) * this.today('oven');
      for (const s of this.stations) {
        if (s.hot > 0) s.hot = Math.max(0, s.hot - dt);
        if (s.kind === 'grow') { if (s.fed > 0) s.fed -= dt; if (s.n < GROW_CAP) { s.t += dt * k * (s.fed > 0 ? 3 : 1); const T = D.growTime[s.item]; if (s.t >= T) { s.t -= T; s.n++; } } else s.t = 0; s.grow01 = s.t / D.growTime[s.item]; }
        else if (s.kind === 'make') {
          if (!s.busy && s.out < OUT_CAP && Object.keys(s.need).every(i => s.inp[i] >= s.need[i])) { s.busy = true; s.prog = 0; for (const i in s.need) s.inp[i] -= s.need[i]; }
          if (s.busy && !(s.jam > 0)) { s.prog += dt * k / D.bakeTime[s.item]; if (s.prog >= 1) { s.busy = false; s.prog = 0; s.out++; s.hot = HOT_OVEN; this.bakes++; if (!s.gold && (this.bakes === 5 && !this.settled() || this.rand() < 0.04)) s.gold = true; this.emit('baked', { s }); } }
        } else if (s.kind === 'reg') this.stepReg(s, dt);
      }
    }
    manned(s) { return (s.staff && !(s.nap > 0)) || Math.hypot(this.player.x - (s.x - s.q[0] * 1.75), this.player.z - (s.z - s.q[1] * 1.75)) < 1.5; }
    queuePos(s, i) { const o = (s.q[0] ? s.w : s.d) / 2 + 0.85 + Math.min(i, 6) * 1.12; return [s.x + s.q[0] * o, s.z + s.q[1] * o]; }
    stepReg(s, dt) {
      const c = s.queue[0]; if (!c || !c.atSpot) { s.prog = 0; return; }
      if (!this.manned(s)) return;
      s.prog += dt / (0.3 + 0.16 * c.carry.length) * (s.staff && !(s.nap > 0) ? 0.8 : 1.25);
      if (s.prog < 1) return;
      s.prog = 0; s.queue.shift(); let pay = 0; for (const it of c.carry) pay += this.price(it); pay += c.hot || 0;
      const happy = c.waited < 14 || c.vip || c.hot > 0; if (happy) { pay *= 1.2 * this.tip(); this.streak++; this.p.stats.bestStreak = Math.max(this.p.stats.bestStreak, this.streak); if (this.streak % 10 === 0) this.emit('streak', { n: this.streak, c }); } else { if (this.streak >= 5) this.emit('streakEnd', { n: this.streak }); this.streak = 0; } if (this.zenLeft > 0) pay *= 2; if (c.vip) { pay *= 3; this.p.stars += 1; }
      pay = Math.round(pay); this.earnWin += pay; if (this.p.boost > 0) pay *= 2; s.pile += pay;
      this.p.stats.served++; this.p.stats.sold += c.carry.length; this.quest('serve', 1); for (const it of c.carry) { this.quest('sell', 1, it); this.sell(it); }
      this.daily('serve', 1); this.daily('sell', c.carry.length); if (c.vip) this.daily('vip', 1); else if (happy) this.daily('happy', 1);
      if (this.by.tub && this.zenLeft <= 0) { const was = this.p.zen; this.p.zen = Math.min(1, this.p.zen + this.today('zen') / 16); if (was < 1 && this.p.zen >= 1) this.emit('zenReady'); }
      this.emit('sale', { c, s, pay, happy }); this.leave(c); s.queue.forEach((q, i) => { q.atSpot = false; this.goTo(q, ...this.queuePos(s, i)); });
    }

    // ---- customers ----
    menu() { const has = it => this.stations.some(s => s.kind === 'grow' && s.item === it); return [...new Set(this.stations.filter(s => s.kind === 'shelf' && this.stations.some(m => m.kind === 'grow' ? m.item === s.item : m.kind === 'make' && m.item === s.item && Object.keys(m.need).every(has))).map(s => s.item))]; }
    sources(it) { return this.stations.filter(s => (s.kind === 'make' || s.kind === 'grow') && s.item === it); } // where a shelf's goods come from
    regs() { return this.stations.filter(s => s.kind === 'reg'); }
    spawn(vip) {
      const menu = this.menu(); if (!menu.length || !this.regs().length) return null;
      const B = this.L.B, side = this.rand() < 0.5 ? -1 : 1, z = B.z1 + 1.6 + this.rand() * 2, x = side < 0 ? B.x0 - 5 : B.x1 + 5;
      const pool = [...menu], list = [], kinds = vip ? Math.min(2, menu.length) : Math.min(menu.length, 1 + (this.rand() < 0.45 ? 1 : 0));
      for (let i = 0; i < kinds; i++) { const it = pool.splice(Math.floor(this.rand() * pool.length), 1)[0]; list.push({ item: it, n: vip ? 3 : 1 + Math.floor(this.rand() * (menu.length > 1 ? 3 : 2)) }); }
      const c = { kind: 'customer', id: this.nextId++, vip: !!vip, look: Math.floor(this.rand() * 1000), x, z, a: 0, v: 0, list, carry: [], state: 'shop', waited: 0, cool: 0, spot: null, path: null, left: vip ? 75 : 0 };
      this.customers.push(c); this.emit('spawn', { c }); return c;
    }
    shelvesFor(it) { return this.stations.filter(s => s.kind === 'shelf' && s.item === it); }
    leave(c) { c.state = 'leave'; const B = this.L.B; this.goTo(c, this.rand() < 0.5 ? B.x0 - 5 : B.x1 + 5, B.z1 + 2 + this.rand() * 1.6); }
    stepCustomers(dt) {
      const regs = this.regs(), queued = regs.reduce((n, r) => n + r.queue.length, 0); this.p.stats.bestQueue = Math.max(this.p.stats.bestQueue, queued);
      const shelves = this.stations.filter(s => s.kind === 'shelf').length, inShop = this.customers.filter(c => c.state !== 'leave').length;
      const cap = Math.min(24, 3 + shelves * 3 + (this.rush > 0 ? 4 : 0));
      this.spawnT -= dt; if (this.spawnT <= 0) { if (inShop < cap && queued < regs.length * 6) this.spawn(); const n = this.menu().length; this.spawnT = this.L.spawn / (0.7 + 0.42 * n) / upVal(this.p, 'ads', this.i) / this.today('ads') / (this.rush > 0 ? 2.4 : 1) * (0.7 + this.rand() * 0.6); }
      for (let k = this.customers.length - 1; k >= 0; k--) {
        const c = this.customers[k], sp = c.vip ? 3.2 : 3; c.cool -= dt;
        if (c.vip && c.state === 'shop') { c.left -= dt; if (c.left <= 0) { c.vip = false; c.wasVip = true; c.list = []; this.emit('vipLate', { c }); } }
        if (c.state === 'shop') {
          const w = c.list[0];
          if (!w) { if (c.carry.length) { const r = regs.slice().sort((a, b) => a.queue.length - b.queue.length)[0]; c.state = 'queue'; c.reg = r; if (c.vip && r.queue.length > 1) { r.queue.splice(1, 0, c); } else r.queue.push(c); r.queue.forEach((q, i) => { q.atSpot = q.atSpot && i === 0; this.goTo(q, ...this.queuePos(r, i)); }); this.emit('want', { c }); } else { this.emit('sad', { c }); this.leave(c); } continue; }
          if (!c.spot) { const opts = this.shelvesFor(w.item); c.shelf = opts.sort((a, b) => (b.n > 0) - (a.n > 0) || Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; c.spot = this.spotFor(c, c.shelf, this.customers.filter(o => o !== c && o.state === 'shop' && o.shelf === c.shelf).map(o => o.spot)); this.goTo(c, ...c.spot); }
          if (this.walk(c, dt, sp)) {
            c.a = turn(c.a, Math.atan2(c.shelf.x - c.x, c.shelf.z - c.z), dt * 10);
            if (c.cool <= 0) { if (c.shelf.n > 0) { c.shelf.n--; c.carry.push(w.item); if (c.shelf.hot > 0) c.hot = (c.hot || 0) + this.price(w.item) * 0.5; c.cool = 0.32; this.emit('move', { item: w.item, from: c.shelf, slot: c.shelf.n, to: c, i: c.carry.length - 1, who: 'customer' }); if (--w.n <= 0) { c.list.shift(); c.spot = null; } this.emit('want', { c }); }
              else { c.waited += dt; c.hold = (c.hold || 0) + dt; const other = this.shelvesFor(w.item).find(s => s !== c.shelf && s.n > 0); if (other) c.spot = null; else if (!c.vip && c.hold > (this.i ? 45 : 70)) { c.hold = 0; c.list.shift(); c.spot = null; this.emit('want', { c }); } } }
          }
        } else if (c.state === 'queue') { if (this.walk(c, dt, sp)) { c.atSpot = true; c.waited += dt; c.a = turn(c.a, Math.atan2(c.reg.x - c.x, c.reg.z - c.z), dt * 10); } else c.atSpot = false; }
        else if (this.walk(c, dt, sp * 1.15)) { this.customers.splice(k, 1); this.emit('gone', { c }); }
      }
    }

    // ---- helpers: pick the most useful errand, fetch, deliver ----
    pickJob(h) {
      let best = null, bs = 0.05; const cap = upVal(this.p, 'hcarry');
      const others = (to, item) => this.helpers.filter(o => o !== h && o.job && o.job.to === to && o.job.item === item).length;
      const held = h.carry[h.carry.length - 1];
      const consider = (from, to, item, score) => { score -= others(to, item) * 0.45; if (from) score -= Math.hypot(from.x - h.x, from.z - h.z) * 0.006; if (score > bs) { bs = score; best = { from, to, item, spot: null, phase: from ? 'get' : 'put', wait: 0 }; } };
      for (const s of this.stations) {
        if (s.kind === 'shelf') { const need = 1 - s.n / SHELF_CAP; if (held) { if (held === s.item && s.n < SHELF_CAP) consider(null, s, held, 5 + need); continue; } if (need < 0.15) continue; const m = this.sources(s.item).filter(m => stock(m) > 0).sort((a, b) => stock(b) - stock(a))[0]; if (m) consider(m, s, s.item, need * (0.5 + 0.7 * Math.min(1, stock(m) / Math.min(cap, 4)))); }
        if (s.kind === 'make') for (const it in s.need) { const need = 1 - s.inp[it] / IN_CAP; if (held) { if (held === it && s.inp[it] < IN_CAP) consider(null, s, it, 5 + need); continue; } if (need < 0.3) continue; const f = this.stations.filter(f => f.kind === 'grow' && f.item === it && f.n > 0).sort((a, b) => b.n - a.n)[0]; if (f) { const full = this.shelvesFor(s.item).reduce((n, q) => n + q.n, 0) / (SHELF_CAP * Math.max(1, this.shelvesFor(s.item).length)); consider(f, s, it, need * 0.85 * (1.1 - 0.5 * s.out / OUT_CAP - 0.35 * full)); } }
      }
      return best;
    }
    stepHelper(h, dt) {
      const cap = upVal(this.p, 'hcarry'), sp = upVal(this.p, 'hspeed') * this.today('help') * (h.pep > 0 ? 1.6 : 1); h.cool -= dt; if (h.nap > 0) { h.v = 0; return; }
      if (!h.job) { h.v = 0; h.idle -= dt; if (h.idle > 0) return; h.job = this.pickJob(h); if (!h.job) { h.idle = 0.5; if (h.carry.length && (h.stuck = (h.stuck || 0) + 1) > 12) { h.stuck = 0; h.carry.length = 0; this.emit('poof', { h }); } return; } h.stuck = 0; }
      const j = h.job, s = j.phase === 'get' ? j.from : j.to;
      if (!j.spot) { j.spot = this.spotFor(h, s, this.helpers.filter(o => o !== h && o.job).map(o => o.job.spot)); this.goTo(h, ...j.spot); }
      if (!this.walk(h, dt, sp)) return;
      if (s.solid) h.a = turn(h.a, Math.atan2(s.x - h.x, s.z - h.z), dt * 10);
      if (h.cool > 0) return; h.cool = 0.14;
      if (j.phase === 'get') {
        if (this.take(h, s, cap)) { j.wait = 0; return; }
        j.wait += 0.14; if (h.carry.length >= cap || j.wait > (h.carry.length ? 1.2 : 2.5)) { if (!h.carry.length) h.job = null; else { j.phase = 'put'; j.spot = null; j.wait = 0; } }
      } else if (this.drop(h, s)) j.wait = 0; else h.job = null;
    }

    // ---- little surprises: a nap, a goose, a stuck oven or a parcel about once a minute ----
    tip() { return 1 + Math.min(20, this.streak) * 0.02; } // happy visitors in a row, up to 40% more
    topPrice() { const m = this.menu(); return Math.max(...(m.length ? m : [this.L.st.find(s => s.kind === 'shelf').item]).map(i => this.price(i))); }
    staff() { return [...this.helpers, ...this.stations.filter(s => s.kind === 'cashier')]; }
    dozy() { return this.staff().filter(h => h.nap > 0); }
    fussList() {
      const n = this.S.bought.length, out = ['parcel'];
      if (n >= 5 && this.stations.some(s => s.kind === 'shelf' && s.n >= 3)) out.push('goose');
      if (this.staff().length && upVal(this.p, 'rest') > 0) out.push('nap');
      if ((this.i > 0 || n >= 9) && this.stations.some(s => s.kind === 'make' && s.busy)) out.push('jam');
      return out;
    }
    fuss(kind) {
      const any = l => l[Math.floor(this.rand() * l.length)], B = this.L.B;
      if (kind === 'nap') { const h = any(this.staff().filter(h => !(h.nap > 0))); if (!h) return false; h.nap = upVal(this.p, 'rest'); h.pep = 0; h.v = 0; if (h.kind === 'cashier') this.by[h.reg].nap = h.nap; this.emit('nap', { h }); }
      if (kind === 'jam') { const s = any(this.stations.filter(s => s.kind === 'make' && s.busy)); if (!s) return false; s.jam = 40; s.fix = 0; this.emit('jam', { s }); }
      if (kind === 'goose') { const x = this.rand() < 0.5 ? B.x0 - 5 : B.x1 + 5; this.goose = { kind: 'goose', id: 'goose', x, z: B.z1 + 2, a: 0, v: 0, carry: [], state: 'come', cool: 0, path: null, shelf: null }; this.emit('goose', { g: this.goose }); }
      if (kind === 'parcel') { let q = null; for (let k = 0; k < 40 && !q; k++) { const x = B.x0 + 1.5 + this.rand() * (B.x1 - B.x0 - 3), z = B.z0 + 1.5 + this.rand() * (B.z1 - B.z0 - 3); if (this.free(x, z) && Math.hypot(x - this.player.x, z - this.player.z) > 4 && this.findPath(this.player.x, this.player.z, x, z) && !this.stations.some(s => this.dist({ x, z }, s) < 0.3)) q = [x, z]; } if (!q) return false; this.parcel = { id: 'parcel', x: q[0], z: q[1], left: 40, t: 0 }; this.emit('parcel', { q: this.parcel }); }
      return true;
    }
    wake(h, by) { h.nap = 0; if (h.kind === 'cashier') this.by[h.reg].nap = 0; if (by) h.pep = 20; this.emit('wake', { h, by }); }
    stepFuss(dt) {
      const P = this.player;
      for (const h of this.staff()) { if (h.pep > 0) h.pep -= dt; if (h.nap > 0) { h.nap -= dt; if (h.kind === 'cashier') this.by[h.reg].nap = h.nap; if (Math.hypot(h.x - P.x, h.z - P.z) < (h.kind === 'cashier' ? 1.7 : 1.15)) this.wake(h, true); else if (h.nap <= 0) this.wake(h, false); } }
      for (const s of this.stations) if (s.jam > 0) { s.jam -= dt; if (this.dist(P, s) < SELL_R) s.fix += dt; if (s.fix >= 0.8 || s.jam <= 0) { const by = s.fix >= 0.8; s.jam = 0; s.fix = 0; if (by) { const n = Math.min(3, OUT_CAP - s.out); s.out += n; } this.emit('fixed', { s, by }); } }
      const q = this.parcel; if (q) { q.left -= dt; q.t += dt; if (Math.hypot(q.x - P.x, q.z - P.z) < 1.1) { this.parcel = null; const star = this.rand() < 0.2, n = star ? 0 : Math.round(this.topPrice() * (6 + this.rand() * 10)); if (star) this.p.stars++; else this.earn(n); this.emit('open', { q, n, star }); } else if (q.left <= 0) { this.parcel = null; this.emit('lost', { q }); } }
      if (this.goose) this.stepGoose(dt);
      if (!this.started() || !this.settled()) return;
      this.fussT -= dt; if (this.fussT > 0) return;
      if (this.goose || this.parcel || this.dozy().length || this.stations.some(s => s.jam > 0)) { this.fussT = 6; return; } // one thing at a time
      const l = this.fussList(), o = l.filter(k => k !== this.fussLast), k = (o.length ? o : l)[Math.floor(this.rand() * (o.length || l.length))]; if (this.fuss(k)) this.fussLast = k; this.fussT = 32 + this.rand() * 20;
    }
    stepGoose(dt) {
      const g = this.goose, P = this.player, out = () => { const B = this.L.B; this.goTo(g, g.x < (this.L.door[0] + this.L.door[1]) / 2 ? B.x0 - 5 : B.x1 + 5, B.z1 + 2.4); }; g.cool -= dt;
      if (g.state !== 'shoo' && Math.hypot(g.x - P.x, g.z - P.z) < 1.15) {
        const loot = g.carry.reduce((n, i) => n + this.price(i), 0), n = Math.round(loot * 3 + this.topPrice() * 3); this.p.stats.geese++; const star = this.p.stats.geese % 3 === 0; if (star) this.p.stars++;
        this.earn(n); this.daily('goose', 1); g.carry.length = 0; g.state = 'shoo'; out(); this.emit('caught', { g, n, star }); return;
      }
      if (g.state === 'come') {
        if (!g.shelf || !g.shelf.n) { const s = this.stations.filter(s => s.kind === 'shelf' && s.n > 0).sort((a, b) => b.n - a.n)[0]; if (!s) { g.state = 'flee'; out(); return; } g.shelf = s; g.path = null; }
        if (!g.path) this.goTo(g, ...this.spotFor(g, g.shelf));
        if (this.walk(g, dt, 3.4)) { g.a = turn(g.a, Math.atan2(g.shelf.x - g.x, g.shelf.z - g.z), dt * 12); if (g.cool <= 0) { g.cool = 0.6; g.shelf.n--; g.carry.push(g.shelf.item); this.emit('move', { item: g.shelf.item, from: g.shelf, slot: g.shelf.n, to: g, i: g.carry.length - 1, who: 'goose' }); if (g.carry.length >= 4) { g.state = 'flee'; out(); } } }
      } else if (this.walk(g, dt, g.state === 'shoo' ? 7.5 : 4)) { this.goose = null; if (g.state === 'flee' && g.carry.length) this.emit('stolen', { n: g.carry.length }); }
    }

    // ---- events, quests ----
    stepEvents(dt) {
      const p = this.p; if (p.boostCd > 0) p.boostCd = Math.max(0, p.boostCd - dt); if (p.boost > 0) { p.boost = Math.max(0, p.boost - dt); if (!p.boost) this.emit('boostEnd'); }
      if (this.zenLeft > 0) { this.zenLeft -= dt; if (this.zenLeft <= 0) { this.zenLeft = 0; this.emit('zenEnd'); } }
      const n = this.menu().length;
      if (this.rush > 0) { this.rush -= dt; if (this.rush <= 0) { this.rush = 0; this.emit('rushEnd'); } }
      else if (n >= 2 && this.settled() && this.regs().length) { this.rushT -= dt; if (this.rushT <= 0) { this.rushT = (150 + this.rand() * 60) / this.today('rush'); this.rush = 25; this.spawnT = 0; this.emit('rush'); } }
      if (n >= 2 && this.settled() && this.regs().length) { this.vipT -= dt; if (this.vipT <= 0) { this.vipT = (130 + this.rand() * 60) / this.today('vip'); const c = this.spawn(true); if (c) this.emit('vip', { c }); } }
    }
    vipLeft() { const c = this.customers.find(c => c.vip && c.state === 'shop'); return c ? c.left : 0; }
    newQuest(next) {
      const q = this.p.quest, menu = this.menu();
      if (q && !next && q.level === this.i) return;
      const no = this.p.questNo, pool = ['serve', ...(menu.length ? ['sell', 'sell', 'earn'] : []), ...(this.by.tub ? ['zen'] : [])];
      const kind = no === 0 ? 'serve' : pool[Math.floor(this.rand() * pool.length)], hard = 1 + Math.min(3, this.S.bought.length / 6);
      const base = this.L.st.find(s => s.kind === 'shelf').item, top = menu.length ? menu[menu.length - 1] : base, price = D.items[top].price;
      const o = { kind, item: null, n: 0, level: this.i, stars: 1, coins: 0, goal: 1 };
      if (kind === 'serve') o.goal = no === 0 ? 3 : Math.round(7 * hard); if (kind === 'sell') { o.item = menu[Math.floor(this.rand() * menu.length)]; o.goal = Math.round(7 * hard); } if (kind === 'earn') o.goal = nice(price * 14 * hard * priceMul(this.p));
      if (kind === 'zen') o.stars = 2; o.coins = nice(price * 5 * hard * priceMul(this.p)); this.p.quest = o;
    }
    questText() { const q = this.p.quest, m = n => n >= 1000 ? (n / 1000 >= 100 ? Math.round(n / 1000) : +(n / 1000).toFixed(1)) + 'K' : n; return { serve: `Serve ${q.goal} visitors`, sell: `Sell ${q.goal} ${q.item ? plural(D.items[q.item].name) : 'treats'}`, earn: `Earn ${m(q.goal)} coins`, zen: 'Take a hot tub break' }[q.kind]; }
    quest(kind, n, item) {
      const q = this.p.quest; if (!q || q.kind !== kind || (q.item && q.item !== item)) return;
      q.n += n; if (q.n < q.goal) return;
      const text = this.questText(); this.p.stars += q.stars; this.p.questNo++; this.p.quest = null; this.p.coins += q.coins; this.p.stats.earned += q.coins; this.newQuest(true); this.daily('quest', 1); this.emit('quest', { text, stars: q.stars, coins: q.coins });
    }

    // ---- what should the player do next? Drives the tutorial arrow and the test bot ----
    advise() {
      const p = this.player, cap = this.carryCap(), St = this.stations, pick = (l, f) => l.reduce((b, s) => (b === null || f(s) < f(b) ? s : b), null), near = s => Math.hypot(s.x - p.x, s.z - p.z);
      const to = (s, text, why) => ({ s, x: s.x, z: s.z, text, why });
      const pad = this.pads().find(q => q.left <= this.p.coins); const names = { make: 'an oven', shelf: 'a shelf', reg: 'the till', grow: 'a new patch', stand: 'a stand', cashier: 'a cashier', helper: 'a helper', tub: 'the hot tub', balloon: 'the balloon', statue: 'the golden statue' };
      if (this.goose && this.goose.state !== 'shoo' && this.goose.z < this.L.B.z1 + 1) return to(this.goose, 'Catch the cheeky goose!', 'goose');
      if (this.parcel) return to(this.parcel, 'A parcel! Go and open it', 'parcel');
      const doz = pick(this.dozy(), near); if (doz) return to(doz, 'Bump into the sleepy worker', 'nap');
      const jam = St.find(s => s.jam > 0); if (jam) return to(jam, 'Stand by the stuck oven to fix it', 'jam');
      if (pad) return to(this.def(pad.id), `Stand on the pad to buy ${names[pad.kind]}`, 'pad');
      const regs = this.regs(), cash = pick(regs.filter(r => r.pile > 0), near); if (cash && (cash.pile >= this.price(this.L.st.find(s => s.kind === 'shelf').item) * 3 || !p.carry.length)) return to(cash, 'Pick up your coins', 'cash');
      const manual = regs.find(r => !r.staff && r.queue.length && r.queue[0].atSpot);
      const till = manual && { s: manual, x: manual.x - manual.q[0] * 1.75, z: manual.z - manual.q[1] * 1.75, text: 'Stand behind the till to serve', why: 'till' };
      if (till && (manual.queue.length > 1 || this.manned(manual))) return till;
      if (this.p.zen >= 1 && this.by.tub && this.zenLeft <= 0) return to(this.by.tub, 'The tub is hot. Hop in!', 'tub');
      const src = St.find(s => (s.kind === 'make' ? s.out > 0 && this.dist(p, s) < SELL_R : s.kind === 'grow' && s.n > 0 && this.dist(p, s) < 0.15) && p.carry.length && p.carry.length < cap && p.carry[p.carry.length - 1] === s.item);
      if (src) return { ...to(src, 'Fill up your back', 'fill'), stay: true };
      if (p.carry.length) {
        const it = p.carry.find(i => D.items[i].price && this.shelvesFor(i).some(s => s.n < SHELF_CAP)); if (it) return to(pick(this.shelvesFor(it).filter(s => s.n < SHELF_CAP), s => s.n), `Put the ${plural(D.items[it].name)} on the shelf`, 'stock');
        for (const i of p.carry) { const m = pick(St.filter(s => s.kind === 'make' && i in s.need && s.inp[i] < IN_CAP), s => s.inp[i]); if (m) return to(m, `Carry the ${D.items[i].name.toLowerCase()} to the oven`, 'feed'); }
      }
      if (p.carry.length < cap) {
        const m = pick(St.filter(s => (s.kind === 'make' || s.kind === 'grow') && stock(s) > 0 && this.shelvesFor(s.item).some(q => q.n < SHELF_CAP - 2)), s => Math.min(...this.shelvesFor(s.item).map(q => q.n)) * 2 - stock(s)); if (m && (stock(m) >= 3 || !till)) return to(m, m.kind === 'grow' ? `Pick the ${plural(D.items[m.item].name)}` : `Collect the fresh ${plural(D.items[m.item].name)}`, 'collect');
        if (till) return till;
        let best = null, bn = 6; for (const m of St) if (m.kind === 'make') for (const i in m.need) { const f = pick(St.filter(s => s.kind === 'grow' && s.item === i), s => -s.n), k = m.inp[i] + m.out * 0.5; if (f && k < bn) { bn = k; best = to(f, `Gather ${D.items[i].name.toLowerCase()} from the patch`, 'gather'); } } if (best) return best;
      } else if (!till) return to(this.bin, 'Hands full? The compost bin takes extras', 'bin');
      return till || null;
    }
  }

  function turn(a, b, k) { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + clamp(d, -k, k); }
  const plural = n => { n = n[0].toLowerCase() + n.slice(1); return n === 'mochi' || n === 'hot cocoa' || n === 'berries' || n === 'eggs' ? n : /loaf$/.test(n) ? n.replace('loaf', 'loaves') : n + 's'; };
  const away = (p, secs) => { const s = Math.min(secs, 3 * 3600); if (!(s > 120)) return 0; let r = 0; p.levels.forEach((l, i) => { if (l.bought.includes('cash1') && l.bought.includes('help1')) r += l.rate * 0.2; }); return Math.floor(r * s / 60); };

  return { World, newProfile, repair, upVal, upLevel, upCost, nice, away, plural, SHELF_CAP, GROW_CAP, BOOST, BOOST_STARS, priceMul, costMul, padCost, mastery, allDone, newSeason, dailyGoals, event, newDay, giftOf, claimGift, startBoost };
})();
if (typeof module !== 'undefined') module.exports = Sim;
