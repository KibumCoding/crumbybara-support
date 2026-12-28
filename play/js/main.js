// Glue: save file, input, game loop, sounds, menus.
(async () => {
  const KEY = 'crumbybara.save.v1', $ = id => document.getElementById(id);
  const mutes = new Set(), hushed = () => Sound.suspend(document.hidden || mutes.size > 0); let held = false;
  await Ads.init({ hold(v) { held = v; keys.clear(); UI.hold(v); hushed(); }, mute(k, v) { if (v) mutes.add(k); else mutes.delete(k); hushed(); } });
  const store = Ads.store();
  const read = () => { try { const s = store && store.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  const raw = read(); let p = Sim.repair(raw), hasSave = !!(raw && p.t > 0), w = null, playing = false, modal = false, wiping = false;
  function save() { if (!hasSave || wiping || !playing) return; p.t = Date.now(); try { store && store.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage full or blocked */ } }

  const snd = (n, o) => Sound.play(n, o), floatAt = (x, y, z, t, k) => { const s = View.screen(x, y, z); if (s[0] > -40 && s[0] < innerWidth + 40 && s[1] > 0 && s[1] < innerHeight) UI.float(s[0], s[1], t, k); };
  const quiet = () => !playing;
  let hush = {}; const often = (k, ms) => { const n = performance.now(); if (hush[k] && n - hush[k] < ms) return false; hush[k] = n; return true; };
  let hotTold = false;
  const on = {
    move(m) { View.onMove(m); if (m.who === 'player') snd(m.to === w.player ? 'pick' : 'drop', { i: m.i }); else if (m.who === 'customer' && often('cm', 120)) snd('serve'); },
    build({ s }) { View.onBuild(s); snd(s.kind === 'cashier' || s.kind === 'helper' ? 'hire' : 'build'); const T = { cashier: ['Cashier hired', 'Slow, steady, never drops a coin.'], helper: ['Helper hired', 'An otter in an apron. Say hi.'], tub: ['Hot tub open', 'Serve visitors to warm it up, then hop in.'], reg: ['New till', 'Two lines beat one.'] }[s.kind]; if (T && s.id !== 'reg1' && s.id !== 'cash1') UI.toast({ title: T[0], text: T[1], kind: 'build', icon: 'star' }); save(); },
    pay({ pad }) { View.onPay(pad); if (often('pay', 70)) snd('pay'); },
    broke({ pad }) { if (often('broke', 4000)) { snd('deny'); floatAt(pad.x, 1, pad.z, 'Need more coins', 'bad'); } },
    cash({ s, n }) { View.onCash(s, n); for (let i = 0; i < Math.min(8, 2 + Math.log2(n)); i++) setTimeout(snd, i * 45, 'coin'); floatAt(s.x, 1.8, s.z, '+' + UI.money(n), 'coin'); },
    hot({ s }) { snd('happy'); floatAt(s.x, 2.2, s.z, 'Hot! +50%', 'star'); View.burst(s.x, 1.5, s.z, 12, ['#ffb14a', '#ffe08a'], 3); if (!hotTold && w.i === 0 && !p.levels[0].done) { hotTold = true; UI.toast({ title: 'Hot goods sell for 50% more', text: 'Grab them while they steam, then run to the shelf.', kind: 'build', icon: s.item }); } },
    gold({ s, n }) { snd('upgrade'); for (let i = 0; i < 6; i++) setTimeout(snd, 120 + i * 45, 'coin'); View.burst(s.x, 1.5, s.z, 34, ['#ffd35c', '#fff3c9', '#ffb14a'], 6); floatAt(s.x, 2.6, s.z, 'Golden bake! +' + UI.money(n), 'star'); },
    baked({ s }) { View.bump(s.id, 1.6); if (s.gold) { snd('vip'); View.burst(s.x, 1.8, s.z, 18, ['#ffd35c', '#fff3c9'], 4); } if (often('ding', 260)) snd('ding'); },
    sale({ c, pay, happy }) { View.face(c, happy ? 'happy' : 'sad'); if (often('sale', 90)) snd(happy ? 'happy' : 'serve'); if (c.vip || c.wasVip) { floatAt(c.x, 2.4, c.z, '+' + UI.money(pay), 'star'); if (c.vip) { View.burst(c.x, 1.4, c.z, 24, ['#ffd35c', '#fff3c9'], 5); } } else if (often('sf', 350)) floatAt(c.x, 2, c.z, '+' + UI.money(pay), c.hot ? 'star' : 'coin'); },
    sad({ c }) { View.face(c, 'sad'); if (often('sad', 800)) snd('sad'); },
    vip() { snd('vip'); UI.toast({ title: 'A food critic is here', text: 'Fill the big order in time for triple pay.', kind: 'vip', icon: 'star' }); },
    vipLate({ c }) { View.face(c, 'sad'); snd('sad'); UI.toast({ title: 'The critic left', text: 'Another one will come. Breathe.', kind: 'vip' }); },
    fed({ s }) { snd('happy'); floatAt(s.x, 1.6, s.z, 'Yum! 3x speed', 'star'); },
    nap({ h }) { snd('snore'); floatAt(h.x, 2, h.z, 'Zzz', ''); },
    wake({ h, by }) { if (!by) return; snd('happy'); View.burst(h.x, 1.2, h.z, 12, ['#ffd35c', '#ffffff'], 4); floatAt(h.x, 2, h.z, h.kind === 'cashier' ? 'Awake!' : 'Turbo helper!', 'star'); },
    jam({ s }) { snd('deny'); floatAt(s.x, 2.4, s.z, 'Oven stuck', 'bad'); },
    fixed({ s, by }) { if (!by) return; snd('upgrade'); View.burst(s.x, 1.6, s.z, 16, ['#6fd0c0', '#ffd35c'], 4); floatAt(s.x, 2.2, s.z, 'Fixed! Fresh batch', 'star'); },
    goose() { snd('honk'); UI.toast({ title: 'Cheeky goose!', text: 'It wants your treats. Run into it.', kind: 'vip', icon: 'rush' }); },
    caught({ g, n, star }) { snd('honk'); snd('quest'); View.burst(g.x, 0.9, g.z, 26, ['#ffffff', '#f4ecd8'], 5, { g: 4, d: 1.3 }); floatAt(g.x, 1.8, g.z, '+' + UI.money(n), 'coin'); if (star) UI.toast({ title: 'Goose catcher', text: 'Every third goose drops a star.', kind: 'quest', icon: 'star' }); },
    stolen({ n }) { snd('honk'); UI.toast({ title: 'The goose got away', text: `It took ${n} ${n === 1 ? 'treat' : 'treats'}. Get it next time.`, kind: 'vip' }); },
    parcel({ q }) { snd('vip'); floatAt(q.x, 1.8, q.z, 'Parcel!', 'star'); },
    open({ q, n, star }) { snd('upgrade'); View.burst(q.x, 0.8, q.z, 30, ['#ff8fa3', '#ffe08a', '#ffffff', '#6fd0c0'], 6); floatAt(q.x, 1.8, q.z, star ? '+1 star' : '+' + UI.money(n), star ? 'star' : 'coin'); },
    streak({ n, c }) { snd('happy'); floatAt(c.x, 2.2, c.z, n + ' happy in a row', 'star'); },
    streakEnd() { if (often('strk', 3000)) snd('sad'); },
    rush() { snd('rush'); },
    zenReady() { snd('zen'); UI.toast({ title: 'The tub is hot', text: 'Hop in for double pay.', kind: 'zen' }); },
    soak() { snd('splash'); View.burst(w.by.tub.x, 1, w.by.tub.z, 22, ['#8fdcf0', '#ffffff'], 5); },
    zen() { snd('zen'); },
    duck({ i }) { snd('duck'); const n = w.S.ducks.length; View.burst(w.player.x, 1, w.player.z, 16, ['#ffd35c', '#ffffff'], 4); UI.toast({ title: n === 3 ? 'All 3 ducklings found' : `Duckling ${n} of 3`, text: 'It follows you now. Prices up 3%.', kind: 'duck' }); save(); },
    quest(q) { snd('quest'); if (!w.settled()) return; UI.toast({ title: 'Goal done', text: `+${q.stars} ${q.stars === 1 ? 'star' : 'stars'}, +${UI.money(q.coins)} coins`, kind: 'quest', icon: 'star' }); },
    daily({ text, stars, all }) { snd(all ? 'win' : 'quest'); if (!w.settled()) return; UI.toast({ title: all ? 'All daily goals done' : 'Daily goal done', text: `${text}. +${stars} ${stars === 1 ? 'star' : 'stars'}`, kind: 'quest', icon: 'star' }); },
    mastery({ item, level }) { snd('upgrade'); if (!w.settled()) return; UI.toast({ title: `${DATA.items[item].name}, level ${level}`, text: `Sells for ${level * 5}% more. +1 star`, kind: 'quest', icon: item }); },
    boostEnd() { UI.toast({ title: 'Double pay is over', text: 'Back to normal prices.', icon: 'boost', kind: 'boost' }); },
    unlock({ level }) { party(); snd('win'); UI.banner(DATA.levels[level].name + ' is open', 'Use the map to fly there'); save(); },
    ending() { party(); snd('win'); save(); setTimeout(() => { if (Sim.allDone(p)) UI.ending(p.stats, p.season + 2); }, 2600); },
    poof({ h }) { View.burst(h.x, 0.8, h.z, 8, ['#ffffff'], 2); },
  };
  function party() { const g = w.by.goal; for (let i = 0; i < 5; i++) setTimeout(() => View.burst(g.x + (Math.random() - 0.5) * 5, 3.5, g.z + (Math.random() - 0.5) * 3, 36, ['#ff7d86', '#ffd35c', '#6fd0c0', '#ffffff', '#b59cf0'], 6, { d: 1.6 }), i * 350); }

  function load(announce) {
    w = new Sim.World(p, (n, d) => { if (on[n]) on[n](d || {}); }); View.setWorld(w); const th = w.L.theme; document.documentElement.style.setProperty('--sky', th.sky);
    if (announce) { UI.banner(w.L.name, w.L.blurb); Sound.music(p.level); }
  }
  const totalOf = i => DATA.levels[i].pads.length, isOpen = i => i === 0 || p.levels[i - 1].done;
  const affordable = () => !w.started() ? 0 : DATA.upgrades.filter(u => Sim.upCost(p, u.id) <= p.coins).length;

  const actions = {
    play() { Sound.unlock(); snd('click'); Sound.setMusic(p.music); Sound.setSfx(p.sfx); const first = !hasSave; hasSave = true; if (first) p.t = Date.now(); playing = true; View.title = false; UI.hideTitle(); Sound.music(p.level); if (!first) back(); save(); sync(); },
    buy(id) { const c = Sim.upCost(p, id), u = DATA.upgrades.find(u => u.id === id); if (!u || !w.started() || !(c <= p.coins)) { snd('deny'); return false; } p.coins -= c; const t = u.scope === 'all' ? p.up : w.S.up; t[id] = (t[id] || 0) + 1; snd('upgrade'); View.burst(w.player.x, 1.2, w.player.z, 14, ['#6fd0c0', '#ffd35c'], 4); save(); sync(); return true; },
    wear(id) { const h = DATA.hats.find(h => h.id === id); if (!h) return false; if (!p.hats.includes(id)) { if (h.season || p.stars < h.cost) { snd('deny'); return false; } p.stars -= h.cost; p.hats.push(id); snd('upgrade'); } else snd('click'); p.hat = id; save(); sync(); return true; },
    travel(i) { if (!DATA.levels[i] || !isOpen(i)) { snd('deny'); return false; } if (i === p.level) return true; keepPiles(); p.level = i; load(true); snd('build'); save(); sync(); Ads.pause(); return true; },
    gift() { if (!w.started()) return null; const g = Sim.claimGift(p); if (!g) { snd('deny'); return null; } snd('coin'); snd('quest'); save(); sync(); return g; },
    boost() { if (p.stars < Sim.BOOST_STARS || !Sim.startBoost(p)) { snd('deny'); return false; } p.stars -= Sim.BOOST_STARS; snd('upgrade'); save(); sync(); return true; },
    // Watch an ad for a reward. then(true) only when the ad played to the end.
    watch(kind, coins, then) {
      Ads.rewarded(() => {
        if (kind === 'boost') { Sim.startBoost(p); UI.toast({ title: 'Double pay is on', text: 'Every sale pays twice for 3 minutes.', icon: 'boost', kind: 'boost' }); } else { p.coins += coins; p.stats.earned += coins; UI.toast({ title: 'Away pay doubled', text: `+${UI.money(coins)} coins`, icon: 'coin', kind: 'quest' }); }
        snd('upgrade'); save(); sync(); then(true);
      }, () => { UI.toast({ title: 'No ad to show right now', text: 'Nothing was lost. Try again in a few minutes.', icon: 'video', kind: 'boost' }); then(false); });
    },
    season() { keepPiles(); const r = Sim.newSeason(p); if (!r) { snd('deny'); return false; } load(false); Sound.music(p.level); snd('win'); UI.banner('Season ' + (r.season + 1), 'Fresh dough, better prices'); for (const x of r.hats) UI.toast({ title: 'New hat: ' + x.name, text: 'Find it in Hats.', icon: 'hat_' + x.id, kind: 'quest' }); save(); sync(); return true; },
    setMusic(v) { p.music = Math.min(1, Math.max(0, +v || 0)); Sound.setMusic(p.music); saveSoon(); },
    setSfx(v) { p.sfx = Math.min(1, Math.max(0, +v || 0)); Sound.setSfx(p.sfx); if (often('sl', 160)) snd('click'); saveSoon(); },
    reset() { const m = p.music, s = p.sfx; try { store && store.removeItem(KEY); } catch (e) { /* nothing saved */ } p = Sim.repair(null); Sim.newDay(p, dayKey()); p.music = m; p.sfx = s; load(true); hasSave = true; save(); sync(); return true; },
    modal(open) { modal = !!open; Sound.duck(modal); if (modal) snd('click'); keys.clear(); },
    data() {
      const gf = Sim.giftOf(p), ev = Sim.event(p.daily.day), left = Math.ceil(p.boost), goals = { season: p.season + 1, event: ev && { name: ev.name, text: ev.text },
        gift: { ...gf, ready: giftReady(), taken: p.daily.gift }, list: p.daily.day ? Sim.dailyGoals(p.daily.day).map((g, i) => ({ text: g.text, goal: g.goal, n: p.daily.n[i] })) : [],
        boost: { left, wait: Math.ceil(p.boostCd), stars: Sim.BOOST_STARS, can: w.started() && !(p.boostCd > 0), ad: Ads.offer },
        recipes: Object.keys(DATA.items).filter(k => p.sold[k]).map(k => ({ id: k, name: DATA.items[k].name, ...Sim.mastery(p, k) })),
        next: { can: Sim.allDone(p), done: p.levels.filter(l => l.done).length, total: p.levels.length, no: p.season + 2, price: Math.round((Sim.priceMul(p, p.season + 1) - 1) * 100), cost: Math.round((Sim.costMul(p, p.season + 1) - 1) * 100), stars: DATA.seasonStars, hats: DATA.hats.filter(h => h.season === p.season + 1).map(h => h.name) } };
      const dsc = (u, l) => u.desc(u.val(l)), lv = u => Sim.upLevel(p, u.id);
      return { goals, upgrades: DATA.upgrades.map(u => { const l = lv(u), c = Sim.upCost(p, u.id); return { id: u.id, name: u.name, scope: u.scope, level: l, max: u.max, now: dsc(u, l), next: l < u.max ? dsc(u, l + 1) : null, cost: c, can: w.started() && c <= p.coins, locked: !w.started() }; }),
        hats: DATA.hats.map(h => ({ id: h.id, name: h.name, cost: h.cost, season: h.season || 0, owned: p.hats.includes(h.id), on: p.hat === h.id })),
        levels: DATA.levels.map((L, i) => ({ i, name: L.name, blurb: L.blurb, open: isOpen(i), built: p.levels[i].bought.length, total: totalOf(i), done: p.levels[i].done, ducks: p.levels[i].ducks.length, current: i === p.level })), stats: p.stats, music: p.music, sfx: p.sfx, hasSave, theme: w ? w.L.theme : null };
    },
  };
  // Coins left on a till are banked when you leave town.
  function keepPiles() { for (const s of w.stations) if (s.pile > 0) { p.coins += s.pile; p.stats.earned += s.pile; s.pile = 0; } w.S.pile = 0; }
  // Paid at once, so closing the tab with the card open loses nothing.
  function back() { if (!playing) return; const secs = (Date.now() - p.t) / 1000; if (!(secs > 120)) return; const got = Sim.away(p, secs); if (got > 0) UI.away(got, Math.min(180, Math.round(secs / 60)), () => snd('coin'), Ads.offer); if (got > 0) { p.coins += got; p.stats.earned += got; } save(); sync(); }
  const dayKey = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const giftReady = () => w.started() && !!p.daily.day && !p.daily.gift;
  function checkDay() { const had = p.daily.day; if (Sim.newDay(p, dayKey()) && had && w.started()) { const e = Sim.event(p.daily.day); UI.toast({ title: e.name, text: 'New gift and goals are in.', icon: 'goals', kind: 'quest' }); } }
  let soon = 0; function saveSoon() { clearTimeout(soon); soon = setTimeout(save, 400); }

  // ---- input ----
  const keys = new Set(), MAP = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  addEventListener('keydown', e => { const k = MAP[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey || modal || held || !playing) return; keys.add(k); e.preventDefault(); });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys.delete(k); });
  addEventListener('blur', () => keys.clear());
  function input() { let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), y = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0); const m = Math.hypot(x, y); if (m > 0) { x /= m; y /= m; } else { x = UI.joystick.x; y = UI.joystick.y; } const c = Math.cos(View.yaw), s = Math.sin(View.yaw); w.input.x = x * c + y * s; w.input.y = y * c - x * s; } // up on the screen is up for the camera too

  for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { if (playing) return Sound.unlock(); Sound.unlock(); Sound.setMusic(p.music); Sound.setSfx(p.sfx); Sound.music('title'); });

  // ---- HUD ----
  let hint = null; const LOUD = ['goose', 'parcel', 'nap', 'jam', 'tub']; // the arrow teaches the first steps, then only points at surprises
  function sync() {
    hint = playing ? w.advise() : null; const calm = !w.settled(), teach = w.i === 0 && p.season === 0 && w.S.bought.length < 7 && p.stats.served < 12; if (hint && !teach && !LOUD.includes(hint.why) && !(hint.why === 'pad' && calm)) hint = null; if (hint && hint.stay) hint = null; const q = p.quest, cost = w.pads().find(d => d.left > 0);
    UI.sync({ coins: Math.floor(p.coins), stars: p.stars, rate: w.S.rate, level: p.level, levelName: w.L.name, built: w.S.bought.length, total: totalOf(p.level), tub: !!w.by.tub, zen: w.by.tub ? p.zen : 0, zenLeft: w.zenLeft, rush: w.rush, vip: w.vipLeft(), streak: w.streak, tip: Math.round((w.tip() - 1) * 100), boost: p.boost, todo: (giftReady() ? 1 : 0) + (Sim.allDone(p) ? 1 : 0),
      quest: q ? { text: w.questText(), n: Math.min(q.n, q.goal), goal: q.goal, reward: q.stars, coins: q.coins } : null, calm, goals: !calm || p.level > 0, map: p.level > 0 || p.levels[0].done, hint: hint ? hint.text : cost ? '' : Sim.allDone(p) ? `Season ${p.season + 2} is ready in Goals` : w.S.done && !(p.levels[p.level + 1] || {}).done ? 'All built here. The map has a new bakery' : '', carry: w.player.carry.length, carryCap: w.carryCap(), ducks: w.S.ducks.length, affordable: affordable() });
  }

  // ---- loop ----
  let speed = 1, last = 0, syncT = 0, saveT = 0, broken = 0;
  function tick(now) {
    requestAnimationFrame(tick); const ms = Math.min(1000, now - last || 16); last = now; const real = Math.min(0.1, ms / 1000);
    try {
      const run = playing && !modal && !held; Ads.playing(run); if (run) { input(); let t = real * speed; while (t > 0) { const h = Math.min(1 / 30, t); w.step(h); t -= h; } }
      View.frame(modal || held ? 0 : real, real, run ? hint : null); View.perf(ms);
      if ((syncT += real) > 0.1) { syncT = 0; if (playing) sync(); } if ((saveT += real) > 5) { saveT = 0; if (run) checkDay(); save(); }
    } catch (e) { if (!broken++) console.error(e); }
  }
  document.addEventListener('visibilitychange', () => { keys.clear(); if (document.hidden) save(); else back(); last = performance.now(); hushed(); });
  addEventListener('pagehide', save);
  addEventListener('storage', e => { if (e.key === KEY && e.newValue === null) wiping = true; });

  function sorry() { const d = document.createElement('div'); d.className = 'sorry'; d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;text-align:center;padding:24px;background:#fff3dc;color:#4a2a1c;font:800 20px/1.5 Nunito,system-ui,sans-serif;z-index:99'; d.textContent = 'This browser could not start 3D graphics. Turn on hardware acceleration, or try another browser.'; document.body.append(d); }
  function boot() {
    try { View.init($('game')); } catch (e) { console.error(e); return sorry(); }
    $('game').addEventListener('webglcontextlost', e => { e.preventDefault(); save(); sorry(); });
    UI.init(actions); load(false); UI.showTitle(hasSave); requestAnimationFrame(tick); Ads.loaded();
    const icons = View.icons(); UI.icons = icons; const fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('900 40px Nunito'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : null;
    Promise.all([View.setIcons(icons), fonts]).then(() => View.redraw());
  }
  boot();
  window.__game = { get w() { return w; }, get p() { return p; }, actions, save, sync, set speed(v) { speed = v; } }; // handle for tests/
})();
