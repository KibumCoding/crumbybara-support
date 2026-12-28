// Game site adapter (CrazyGames SDK v3). With no SDK on the page every call is a safe no-op and no ad button shows.
const Ads = (() => {
  let sdk = null, ads = false, busy = false, rest = 0, live = null, hooks = { hold() {}, mute() {} };
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

  async function init(h) {
    hooks = h; const C = window.CrazyGames && window.CrazyGames.SDK; if (!C) return;
    try { await wait(C.init(), 6000); if (C.environment === 'disabled') return; sdk = C; ads = !!C.ad; } catch (e) { return; }
    const G = sdk.game; if (!G) return; safe(() => G.loadingStart());
    const set = s => hooks.mute('site', !!(s && s.muteAudio)); safe(() => set(G.settings)); safe(() => G.addSettingsChangeListener(set));
  }
  // The site keeps saves in its own store. Fall back to the browser when that is switched off.
  function store() {
    let local = null; try { local = window.localStorage; } catch (e) { /* private mode: play without saving */ }
    if (!sdk || !sdk.data) return local;
    try { sdk.data.getItem('probe'); } catch (e) { return local; }
    return { getItem: k => { const v = sdk.data.getItem(k); return v != null ? v : local ? safe(() => local.getItem(k)) : null; }, setItem: (k, v) => sdk.data.setItem(k, v), removeItem: k => { sdk.data.removeItem(k); if (local) safe(() => local.removeItem(k)); } };
  }
  // ok runs only after a finished ad. fail runs for no ad, a blocker, a cooldown or a stuck request.
  function request(type, ok, fail) {
    if (!ads || busy) return fail && fail();
    busy = true; let done = false, open = true, late = 0; hooks.hold(true);
    const free = () => { clearTimeout(late); hooks.mute('ad', false); if (open) { open = false; busy = false; hooks.hold(false); } };
    const end = (good) => { if (done) return; done = true; const was = open; free(); if (good) ok && ok(); else { if (type === 'rewarded') rest = Date.now() + 180000; if (was && fail) fail(); } };
    late = setTimeout(() => { rest = Date.now() + 180000; free(); if (fail) fail(); }, 20000);
    try { sdk.ad.requestAd(type, { adStarted: () => { clearTimeout(late); if (!done) { if (!open) { open = true; busy = true; hooks.hold(true); } hooks.mute('ad', true); } }, adFinished: () => end(true), adError: () => end(false) }); } catch (e) { end(false); }
  }
  return {
    init, store, get offer() { return ads && !busy && Date.now() > rest; }, get busy() { return busy; },
    rewarded: (ok, fail) => request('rewarded', ok, fail), pause: () => request('midgame'),
    loaded() { if (sdk && sdk.game) safe(() => sdk.game.loadingStop()); },
    playing(on) { if (!sdk || !sdk.game || on === live) return; live = on; safe(() => on ? sdk.game.gameplayStart() : sdk.game.gameplayStop()); },
  };
})();
