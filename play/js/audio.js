/* Crumbybara audio: effects are synthesised, music is recorded (see js/music).
 * Public: Sound.unlock/play/music/setMusic/setSfx/duck/suspend.
 * Sound._create({ctx}) builds an engine on an injected (offline) context, driven by _tick(); tests only. */
(function (root) {
  'use strict';

  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  // ---------- music ----------
  // Five arranged tracks played by recorded guitar, piano, bass and hand percussion. js/music/<id>.js holds each one and is only loaded when needed.
  // The file overlaps itself by half a second on each side, so jumping from (from + len) back to (from) is seamless.
  var SONGS = ['title', '0', '1', '2', '3'];

  // ---------- engine ----------
  var FADE = 0.45, SFX_CAP = 26, SFX_BIG_CAP = 56;
  var MUSIC_LEVEL = 0.24, SFX_LEVEL = 1;
  var PENTA = [0, 2, 4, 7, 9];
  function penta(i) { return 12 * Math.floor(i / 5) + PENTA[i % 5]; }

  function create(cfg) {
    cfg = cfg || {};
    var ctx = null, injected = !!cfg.ctx, timer = null, hidden = false, unlockAt = 0;
    var volM = 0.8, volS = 0.8, ducked = false, want = null, cur = null, players = [], voices = [];
    var nSfx = 0, made = 0, dropped = 0;
    var N = {}, noiseBuf, runs = {}, last = {}, bank = cfg.bank || {}, loading = {}, rand = rng(4242);

    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function biquad(type, f, q, to) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
    function glide(param, v, tc, at) { var t = at === undefined ? ctx.currentTime : at; param.cancelScheduledValues(t); param.setTargetAtTime(v, t, tc); }
    function curve(v) { return Math.pow(v, 1.5); }

    function build() {
      var sr = ctx.sampleRate, i, r = rng(99);
      // soft ceiling: straight line to 0.75, then bends, never above 0.95
      var shape = new Float32Array(2049);
      for (i = 0; i < 2049; i++) { var x = i / 1024 - 1, a = Math.abs(x); shape[i] = (x < 0 ? -1 : 1) * (a < 0.75 ? a : 0.75 + 0.2 * Math.tanh((a - 0.75) / 0.2)); }
      var clip = ctx.createWaveShaper(); clip.curve = shape; clip.connect(ctx.destination);
      N.trim = gain(0.72, clip); // undoes the compressor's built-in make-up gain
      var lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = 0.003; lim.release.value = 0.16;
      lim.connect(N.trim);
      N.master = gain(1, lim);
      N.sfx = gain(curve(volS) * SFX_LEVEL, N.master);
      N.music = gain(curve(volM) * MUSIC_LEVEL, N.master);
      N.dip = gain(1, N.music);
      N.lp = biquad('lowpass', ducked ? 600 : 16000, 0.5, N.dip);
      var len = Math.floor(sr * 1.5), ir = ctx.createBuffer(2, len, sr);
      for (var c = 0; c < 2; c++) {
        var d = ir.getChannelData(c), y = 0;
        for (i = 0; i < len; i++) { y += 0.35 * ((r() * 2 - 1) - y); d[i] = y * Math.pow(1 - i / len, 3.2); }
      }
      var rev2 = ctx.createConvolver(); rev2.buffer = ir;
      rev2.connect(N.sfx); N.air = gain(0.16, rev2);
      N.dry = gain(1, N.sfx); N.dry.connect(N.air);
      noiseBuf = ctx.createBuffer(1, sr, sr);
      var nd = noiseBuf.getChannelData(0);
      for (i = 0; i < sr; i++) nd[i] = r() * 2 - 1;
    }

    // --- voices. One entry per note; freed by the clock, so nothing depends on 'ended' events.
    function room(kind, big) {
      var ok = nSfx < (big ? SFX_BIG_CAP : SFX_CAP);
      if (!ok) dropped++;
      return ok;
    }
    function keep(kind, nodes, end) { voices.push({ k: kind, n: nodes, e: end }); made++; nSfx++; }
    function sweep(all) {
      var now = ctx.currentTime, out = [];
      for (var i = 0; i < voices.length; i++) {
        var v = voices[i];
        if (!all && v.e + 0.05 > now) { out.push(v); continue; }
        v.n.forEach(function (n) { n.disconnect(); });
        nSfx--;
      }
      voices = out;
    }
    // struck envelope: fast rise, exponential fall, clean zero
    function hit(p, t, a, d, v) {
      p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a);
      p.exponentialRampToValueAtTime(v * 0.004, t + a + d); p.linearRampToValueAtTime(0, t + a + d + 0.015);
    }
    function held(p, t, a, d, v, r) {
      a = Math.min(a, d * 0.6);
      p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.linearRampToValueAtTime(v * 0.8, t + d); p.linearRampToValueAtTime(0, t + d + r);
    }
    function osc(type, f, t, end, to) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end); return o; }

    // partials: [ratio, level, decay seconds, type]
    function struck(kind, to, t, f, v, partials) {
      var nodes = [], end = 0;
      partials.forEach(function (p) {
        if (f * p[0] > 9000) return;
        var g = gain(0, to); hit(g.gain, t, 0.004, p[2], v * p[1]);
        var e = t + p[2] + 0.03; end = Math.max(end, e);
        nodes.push(osc(p[3] || 'sine', f * p[0], t, e, g), g);
      });
      keep(kind, nodes, end);
    }
    function noise(kind, to, t, d, v, type, f, q, f2, a) {
      var g = gain(0, to), b = biquad(type, f, q, g), s = ctx.createBufferSource();
      if (f2) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); }
      s.buffer = noiseBuf; s.loop = true; s.connect(b); hit(g.gain, t, a || 0.003, d, v);
      s.start(t, rand() * 0.9); s.stop(t + d + (a || 0) + 0.03);
      keep(kind, [s, b, g], t + d + (a || 0) + 0.03);
    }

    // --- music players
    function Player(id, song) {
      this.id = id; this.dieAt = 0;
      this.out = gain(0, N.lp); glide(this.out.gain, 1, FADE);
      var s = this.src = ctx.createBufferSource();
      s.buffer = song.buf; s.loop = true; s.loopStart = song.from; s.loopEnd = song.from + song.len; s.connect(this.out);
      s.start(ctx.currentTime + 0.05, 0.5); this.nodes = [s, this.out];
    }
    Player.prototype.fade = function (tc) { glide(this.out.gain, 0, tc); this.dieAt = ctx.currentTime + tc * 9; try { this.src.stop(this.dieAt); } catch (e) { /* already stopped */ } };

    // Gets a track ready, then plays it if it is still the one wanted. No track (offline, blocked) just means no music.
    function fetchSong(id) {
      if (loading[id]) return; loading[id] = true;
      function fail(e) { loading[id] = false; if (cfg.onError) cfg.onError(e || new Error('music ' + id)); }
      function decode() {
        var d = root.CrumbyMusic && root.CrumbyMusic[id]; if (!d) return fail();
        var raw = atob(d.mp3), n = raw.length, a = new Uint8Array(n); while (n--) a[n] = raw.charCodeAt(n);
        delete root.CrumbyMusic[id];
        ctx.decodeAudioData(a.buffer, function (buf) { loading[id] = false; bank[id] = { buf: buf, from: d.from, len: d.len }; safe(applyMusic); }, fail);
      }
      if (root.CrumbyMusic && root.CrumbyMusic[id]) return safe(decode);
      var el = document.createElement('script'); el.src = 'js/music/' + id + '.js';
      el.onload = function () { el.remove(); safe(decode); }; el.onerror = function () { el.remove(); fail(); };
      document.head.appendChild(el);
    }

    function applyMusic() {
      if (!ctx) return;
      var id = want;
      if (cur && cur.id === id) return;
      if (cur) cur.fade(FADE);
      cur = null;
      // quick switching: anything already leaving goes away fast
      if (players.length > 2) players.slice(0, -1).forEach(function (p) { if (p.dieAt > ctx.currentTime + 0.4) p.fade(0.04); });
      if (id === null) return;
      if (!bank[id]) return fetchSong(id);
      cur = new Player(id, bank[id]); players.push(cur);
      if (!cfg.bank) SONGS.forEach(function (k) { if (k !== id) delete bank[k]; }); // decoded music is big: keep one
    }

    function tick() {
      if (!ctx) return;
      var now = ctx.currentTime;
      sweep(false);
      players = players.filter(function (p) {
        if (!p.dieAt || now < p.dieAt) return true;
        p.nodes.forEach(function (n) { n.disconnect(); });
        return false;
      });
    }

    // --- effects. b = big (may use the reserved voices)
    function tone(t, m, d, v, o) {
      o = o || {};
      if (!room('s', o.b)) return;
      var g = gain(0, N.dry), f = biquad('lowpass', o.lp || 3200, 0.4, g), h = hz(m), e = t + d + 0.06;
      if (o.hold) held(g.gain, t, 0.02, d - 0.05, v, 0.08); else hit(g.gain, t, o.a || 0.004, d, v);
      var s = osc(o.type || 'triangle', h, t, e, f);
      if (o.to !== undefined) s.frequency.exponentialRampToValueAtTime(hz(o.to), t + (o.in || d * 0.7));
      keep('s', [s, f, g], e);
    }
    function bell(t, m, d, v, b) { if (room('s', b)) struck('s', N.dry, t, hz(m), v, [[1, 1, d], [2, 0.18, d * 0.5], [2.76, 0.07, d * 0.25]]); }
    function puff(t, d, v, f, f2, type, q, a) { if (room('s')) noise('s', N.dry, t, d, v, type || 'bandpass', f, q || 0.8, f2, a); }
    function notes(t, list, gap, d, v, o) { list.forEach(function (m, i) { tone(t + i * gap, m, d, v, o); }); }
    function chordHit(t, list, d, v) { list.forEach(function (m) { tone(t, m, d, v, { b: 1, hold: 1, type: 'triangle', lp: 2200 }); }); }
    // counts quick repeats of one sound
    function run(name, t, win) { var r = runs[name]; r = runs[name] = r && t - r.t < win ? { t: t, n: r.n + 1 } : { t: t, n: 0 }; return r.n; }
    function dip(t, d) { N.dip.gain.cancelScheduledValues(t); N.dip.gain.setTargetAtTime(0.35, t, 0.05); N.dip.gain.setTargetAtTime(1, t + d, 0.4); }

    var GAP = { coin: 0.045, pay: 0.05, pick: 0.03, drop: 0.03, click: 0.03, ding: 0.12, splash: 0.08 };
    var FX = {
      pick: function (t, o, i) { var m = 67 + penta(i); tone(t, m, 0.12, 0.42, { to: m + 5, in: 0.05 }); },
      drop: function (t, o, i) { var m = 60 + penta(i); tone(t, m, 0.13, 0.45, { to: m - 5, in: 0.07 }); puff(t, 0.04, 0.16, 900); },
      coin: function (t) {
        var n = run('coin', t, 0.4), s = n < 8 ? n : 5 + [1, 0, 2][(n - 8) % 3], v = 0.36 * Math.max(0.5, 1 - n * 0.05);
        if (room('s')) struck('s', N.dry, t, hz(70 + penta(s)), v, [[1, 1, 0.2], [2, n > 5 ? 0.05 : 0.14, 0.07]]); tone(t, 58 + penta(s), 0.08, v * 0.5, { lp: 1500 });
      },
      pay: function (t) { var n = Math.min(run('pay', t, 0.3), 14); tone(t, 55 + penta(n) * 0.5, 0.09, 0.38, { lp: 1500 }); puff(t, 0.025, 0.08, 2200); },
      build: function (t) {
        dip(t, 1.1);
        [48, 55, 60].forEach(function (m, i) { tone(t + i * 0.07, m, 0.12, 0.34, { b: 1, type: 'sine' }); puff(t + i * 0.07, 0.05, 0.2, 700); });
        notes(t + 0.24, [67, 72, 76, 74, 79], 0.08, 0.3, 0.32, { b: 1 }); chordHit(t + 0.66, [60, 67, 76, 84], 0.6, 0.15); bell(t + 0.66, 91, 0.8, 0.12, 1);
      },
      hire: function (t) { notes(t, [64, 69, 68, 73], 0.1, 0.22, 0.38, { b: 1 }); bell(t + 0.4, 81, 0.5, 0.2, 1); },
      ding: function (t) { bell(t, 86, 0.7, 0.17); },
      serve: function (t) { tone(t, 69, 0.12, 0.4); tone(t + 0.07, 76, 0.2, 0.4); },
      happy: function (t) { tone(t, 72, 0.13, 0.36, { to: 77, in: 0.09 }); tone(t + 0.12, 76, 0.2, 0.36, { to: 83, in: 0.12 }); },
      sad: function (t) { tone(t, 64, 0.26, 0.42, { to: 61, lp: 1400 }); tone(t + 0.24, 59, 0.42, 0.42, { to: 55, lp: 1200 }); },
      vip: function (t) { notes(t, [71, 78, 75, 83], 0.075, 0.35, 0.3, { b: 1 }); bell(t + 0.3, 87, 0.8, 0.18, 1); },
      rush: function (t) { for (var i = 0; i < 6; i++) tone(t + i * 0.085, i % 2 ? 74 : 69, 0.1, 0.36, { b: 1 }); tone(t + 0.52, 81, 0.35, 0.36, { b: 1 }); },
      quest: function (t) { notes(t, [67, 74, 71], 0.11, 0.24, 0.36, { b: 1 }); chordHit(t + 0.34, [67, 71, 78], 0.4, 0.18); },
      zen: function (t) { [50, 57, 64, 69].forEach(function (m, i) { tone(t + i * 0.09, m, 1.8, 0.24, { b: 1, type: 'sine', a: 0.05 }); }); bell(t + 0.4, 81, 1.4, 0.13, 1); },
      splash: function (t) { puff(t, 0.4, 0.75, 1800, 420, 'bandpass', 0.7, 0.012); tone(t + 0.06, 62, 0.1, 0.24, { type: 'sine', to: 74 }); tone(t + 0.17, 67, 0.09, 0.2, { type: 'sine', to: 81 }); },
      duck: function (t) { tone(t, 74, 0.1, 0.32, { type: 'square', lp: 1500, to: 81, in: 0.05 }); tone(t + 0.12, 79, 0.15, 0.32, { type: 'square', lp: 1300, to: 70, in: 0.12 }); },
      honk: function (t) { [0, 0.2].forEach(function (d, i) { tone(t + d, 58 - i * 2, 0.14, 0.36, { type: 'square', lp: 1100, to: 53, in: 0.1 }); tone(t + d, 65 - i * 2, 0.12, 0.16, { type: 'square', lp: 1600, to: 60, in: 0.09 }); }); },
      snore: function (t) { tone(t, 50, 0.5, 0.3, { type: 'sine', to: 55, in: 0.4, a: 0.08 }); tone(t + 0.6, 62, 0.35, 0.2, { type: 'sine', to: 55, in: 0.3, a: 0.05 }); },
      click: function (t) { tone(t, 76, 0.05, 0.36, { type: 'sine' }); puff(t, 0.015, 0.1, 1800); },
      upgrade: function (t) { notes(t, [62, 66, 69, 73, 76], 0.06, 0.2, 0.34, { b: 1 }); chordHit(t + 0.32, [62, 69, 78], 0.4, 0.18); },
      deny: function (t) { tone(t, 55, 0.11, 0.42, { lp: 900 }); tone(t + 0.12, 52, 0.17, 0.42, { lp: 800 }); },
      win: function (t) {
        dip(t, 4.6);
        var q = 0.17;
        [[0, 67], [1, 71], [2, 74], [3, 72], [5, 76], [6, 74], [7, 79], [10, 78], [11, 76], [12, 81], [14, 79], [15, 74], [16, 83]].forEach(function (x, i) { tone(t + x[0] * q, x[1], i === 12 ? 1.4 : 0.34, 0.3, { b: 1 }); });
        [[0, [55, 62, 71]], [3, [48, 60, 67]], [7, [52, 59, 67]], [10, [57, 60, 69]], [12, [50, 57, 66]], [16, [43, 55, 62, 71]]].forEach(function (c, i) { chordHit(t + c[0] * q, c[1], i === 5 ? 1.5 : 0.42, 0.12); });
        [86, 91, 95, 98].forEach(function (m, i) { bell(t + (17 + i) * q, m, 0.9, 0.1, 1); });
        puff(t + 16 * q, 0.5, 0.12, 3500, 1200);
      }
    };

    function start() { if (!timer && !injected && !hidden && ctx) timer = setInterval(function () { safe(tick); }, 50); }
    function safe(fn) { try { return fn(); } catch (e) { if (cfg.onError) cfg.onError(e); } }
    function resume() { var p = ctx.resume && ctx.resume(); if (p && p.catch) p.catch(function () {}); }
    function level(v, old) { v = +v; return v >= 0 ? Math.min(1, v) : v < 0 ? 0 : old; }

    var api = {
      unlock: function () {
        safe(function () {
          if (!ctx) {
            var AC = root.AudioContext || root.webkitAudioContext;
            if (!injected && !AC) return;
            ctx = injected ? cfg.ctx : new AC();
            build(); applyMusic();
          }
          unlockAt = Date.now();
          if (!injected && !hidden && ctx.state !== 'running') resume();
          start();
        });
      },
      play: function (name, opts) {
        safe(function () {
          if (!ctx || hidden || !volS || !Object.prototype.hasOwnProperty.call(FX, name)) return;
          // a paused context would save these up and fire them all at once
          if (!injected && ctx.state !== 'running' && Date.now() - unlockAt > 800) return;
          var now = ctx.currentTime;
          if (last[name] !== undefined && now - last[name] < (GAP[name] || 0.06)) return;
          last[name] = now;
          var i = opts && +opts.i; i = i > 0 ? Math.min(14, Math.floor(i)) : 0;
          FX[name](now + 0.005, opts || {}, i);
        });
      },
      music: function (id) {
        safe(function () {
          if (id === null || id === undefined || id === false) want = null;
          else if (id === 'title') want = 'title';
          else { var n = Math.floor(+id); want = n >= 0 ? String(n % 4) : 'title'; }
          applyMusic();
        });
      },
      setMusic: function (v) { safe(function () { volM = level(v, volM); if (ctx) glide(N.music.gain, curve(volM) * MUSIC_LEVEL, 0.05); }); },
      setSfx: function (v) { safe(function () { volS = level(v, volS); if (ctx) glide(N.sfx.gain, curve(volS) * SFX_LEVEL, 0.03); }); },
      duck: function (on) { safe(function () { ducked = !!on; if (ctx) glide(N.lp.frequency, ducked ? 600 : 16000, 0.12); }); },
      suspend: function (on) {
        safe(function () {
          hidden = !!on;
          if (hidden) { if (timer) clearInterval(timer); timer = null; }
          if (!ctx || injected) return;
          if (hidden) { var p = ctx.suspend && ctx.suspend(); if (p && p.catch) p.catch(function () {}); } else { resume(); start(); }
        });
      },
      _create: create,
      _tick: function () { safe(tick); },
      _names: Object.keys(FX),
      _songs: SONGS,
      _stats: function () { return { sfx: nSfx, voices: voices.length, players: players.length, made: made, dropped: dropped }; }
    };
    return api;
  }

  root.Sound = create();
})(typeof window !== 'undefined' ? window : this);
