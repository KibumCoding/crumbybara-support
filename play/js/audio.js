/* Crumbybara audio: everything is synthesised, all tunes are original.
 * Public: Sound.unlock/play/music/setMusic/setSfx/duck/suspend.
 * Sound._create({ctx}) builds an engine on an injected (offline) context, driven by _tick(); tests only. */
(function (root) {
  'use strict';

  // ---------- notation ----------
  var PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function pitchClass(s) { return PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0); }
  function midi(s) { return 12 * (parseInt(s.slice(-1), 10) + 1) + pitchClass(s); }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  var QUAL = {
    '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14], sus4: [0, 5, 7, 10], m7b5: [0, 3, 6, 10]
  };
  // chord name -> bass note (E2..D#3) and a close voicing inside A3..G#4
  function chord(name) {
    var n = name[1] === '#' || name[1] === 'b' ? 2 : 1;
    var r = (pitchClass(name) + 12) % 12, q = QUAL[name.slice(n)];
    var bass = 36 + r; if (bass < 40) bass += 12;
    var up = q.map(function (x) { var p = (r + x) % 12, m = 48 + p; return m < 57 ? m + 12 : m; });
    up.sort(function (a, b) { return a - b; });
    return { bass: bass, third: q[1], fifth: q[2], up: up };
  }

  // ---------- the five pieces ----------
  // Melody lengths are in eighth notes, '|' separates bars. Chords: one per bar, or two with a comma.
  // form: section, lead instrument, and layers (p pad, c comping, b bass, d drums).
  var PIECES = {
    title: {
      bpm: 72, beats: 4, swing: 0, style: 'title', leads: ['ep', 'flute'],
      sec: {
        A: ['Fmaj7 Em7b5,A7 Dm7 Cm7,F7 Bbmaj7 Bbm6 Am7,D7 Gm7,C7',
          'A4:3 C5:1 E5:2 D5:2 | Bb4:3 G4:1 A4:2 -:2 | F4:2 A4:2 C5:1 D5:3 | Eb5:3 D5:1 C5:2 A4:2 | D5:4 F5:2 E5:1 D5:1 | Db5:3 C5:1 Bb4:2 G4:2 | A4:2 C5:2 F#4:3 -:1 | G4:1 A4:1 Bb4:2 E5:2 -:2'],
        a: ['Fmaj7 Em7b5,A7 Dm7 Cm7,F7 Bbmaj7 Bbm6 Gm7,C7 Fmaj7',
          'A4:3 C5:1 E5:2 D5:2 | Bb4:3 G4:1 A4:2 -:2 | F4:2 A4:2 C5:1 D5:3 | Eb5:3 D5:1 C5:2 A4:2 | D5:4 F5:2 E5:1 D5:1 | Db5:3 C5:1 Bb4:2 G4:2 | Bb4:2 D5:2 E4:2 G4:2 | A4:5 -:3'],
        B: ['Bbmaj7 C7 Am7 Dm7 Gm7 C7 F6 A7',
          '-:1 D5:1 F5:1 A5:3 G5:2 | E5:4 -:1 G4:1 C5:2 | -:1 C5:1 E5:1 G5:3 E5:2 | F5:3 E5:1 D5:4 | -:1 Bb4:1 D5:1 F5:3 D5:2 | E5:2 C5:2 Bb4:2 G4:2 | A4:3 G4:1 F4:2 D5:2 | C#5:4 E4:2 -:2'],
        C: ['Dbmaj7 Bbm7 Fmaj7 Dm7 Dbmaj7 Ebmaj7 Gm7 C7',
          'Ab4:2 F5:6 | Db5:6 -:2 | A4:2 E5:6 | C5:4 -:4 | Ab4:2 C5:2 F5:4 | G5:3 D5:1 Bb4:4 | D5:2 Bb4:2 A4:2 G4:2 | E4:3 G4:1 C5:2 -:2']
      },
      form: [['A', 0, 'pc'], ['a', 0, 'pcb'], ['B', 1, 'pcb'], ['a', 0, 'pcbd'], ['C', 1, 'pb'], ['B', 1, 'pcbd'], ['a', 0, 'pcb']]
    },
    0: {
      bpm: 100, beats: 3, swing: 0, style: 'meadow', leads: ['pluck', 'flute'],
      sec: {
        A: ['G Cmaj7 Em7 D Am7 Cmaj7 D7 G',
          'B4:2 D5:1 B4:1 A4:2 | G4:3 E4:1 G4:2 | B4:1 A4:1 B4:2 E5:2 | D5:4 -:2 | C5:2 E5:1 C5:1 B4:2 | A4:1 G4:1 E4:4 | F#4:2 A4:1 C5:1 F#5:2 | D5:2 B4:2 -:2'],
        a: ['G Cmaj7 Em7 D Am7 Cmaj7 D7 Gadd9',
          'B4:2 D5:1 B4:1 A4:2 | G4:3 E4:1 G4:2 | B4:1 A4:1 B4:2 E5:2 | D5:4 -:2 | C5:2 E5:1 C5:1 B4:2 | A4:1 G4:1 E4:4 | F#4:1 G4:1 A4:2 C5:2 | B4:1 G4:4 -:1'],
        B: ['Cmaj7 Bm7 Am7 G Cmaj7 C#m7b5 D D7',
          'E5:3 G5:1 E5:2 | D5:3 F#5:1 D5:2 | C5:2 B4:1 A4:1 E5:2 | D5:5 -:1 | G5:2 E5:1 C5:1 G4:2 | B4:3 G4:1 E5:2 | A4:1 D5:1 F#5:3 E5:1 | D5:3 C5:1 A4:2'],
        C: ['Em Bm7 C G Em A7 Am7 D7',
          'E4:1 G4:1 B4:4 | -:2 A4:1 F#4:3 | E4:1 G4:1 C5:4 | -:2 B4:1 G4:3 | E4:1 B4:1 G5:4 | -:1 E5:1 C#5:2 A4:2 | C5:2 A4:1 G4:1 E4:2 | F#4:2 A4:2 -:2']
      },
      form: [['A', 0, 'pc'], ['a', 0, 'pcb'], ['B', 1, 'pcbd'], ['a', 0, 'pcbd'], ['C', 1, 'pb'], ['B', 0, 'pcb'], ['A', 1, 'pcbd'], ['a', 0, 'pcb']]
    },
    1: {
      bpm: 84, beats: 4, swing: 0, style: 'bamboo', leads: ['flute', 'koto'],
      sec: {
        A: ['Dadd9 Bm7 Gadd9 Asus4 Dadd9 F#m7 Gadd9 Asus4',
          'F#5:3 E5:1 B4:4 | D5:2 B4:1 A4:1 F#4:4 | A4:1 B4:1 D5:2 A5:3 F#5:1 | E5:6 -:2 | F#5:1 A5:2 F#5:1 E5:2 D5:2 | C#5:3 A4:1 E4:2 F#4:2 | B4:3 D5:1 B4:1 A4:3 | E4:2 A4:4 -:2'],
        a: ['Dadd9 Bm7 Gadd9 Asus4 Dadd9 F#m7 Gadd9 D6',
          'F#5:3 E5:1 B4:4 | D5:2 B4:1 A4:1 F#4:4 | A4:1 B4:1 D5:2 A5:3 F#5:1 | E5:6 -:2 | F#5:1 A5:2 F#5:1 E5:2 D5:2 | C#5:3 A4:1 E4:2 F#4:2 | B4:1 D5:1 E5:2 F#5:1 D5:3 | A4:2 D5:5 -:1'],
        B: ['Em7 F#m7 Gmaj7 A Em7 Bm7 Gmaj7 Asus4',
          '-:2 G4:1 B4:1 E5:4 | -:2 A4:1 C#5:1 F#5:4 | A5:2 B5:1 A5:1 F#5:2 D5:2 | E5:3 C#5:1 A4:4 | G5:2 E5:1 D5:1 B4:2 G4:2 | F#4:1 B4:1 D5:4 -:2 | B4:2 F#5:3 E5:1 D5:2 | E5:4 A4:2 -:2'],
        C: ['Gmaj7 Gmaj7 Bm7 Bm7 Em7 Asus4 Dadd9 D6',
          'B4:6 D5:2 | F#4:6 -:2 | D5:3 E5:1 F#5:4 | -:4 B4:4 | G4:2 B4:2 E5:3 D5:1 | D5:2 E5:4 -:2 | F#5:2 A4:6 | -:8']
      },
      form: [['A', 0, 'pc'], ['a', 0, 'pcbd'], ['B', 1, 'pcbd'], ['A', 0, 'pcb'], ['C', 1, 'pcb'], ['B', 0, 'pcbd'], ['a', 0, 'pcbd']]
    },
    2: {
      bpm: 104, beats: 4, swing: 0, style: 'snow', leads: ['bell', 'ep'],
      sec: {
        A: ['Emaj7 F#m7 Amaj7 B6 C#m7 G#m7 Amaj7 Bsus4',
          'G#5:1 B5:1 -:1 D#5:3 E5:2 | C#5:1 E5:1 -:1 A4:3 -:2 | G#5:1 C#6:1 -:1 E5:3 C#5:2 | D#5:4 F#5:2 -:2 | E5:1 G#5:1 -:1 C#5:3 B4:2 | D#5:1 F#5:1 -:1 B4:3 -:2 | C#5:2 E5:2 A5:2 G#5:2 | F#5:5 -:3'],
        a: ['Emaj7 F#m7 Amaj7 B6 C#m7 G#m7 Amaj7 Eadd9',
          'G#5:1 B5:1 -:1 D#5:3 E5:2 | C#5:1 E5:1 -:1 A4:3 -:2 | G#5:1 C#6:1 -:1 E5:3 C#5:2 | D#5:4 F#5:2 -:2 | E5:1 G#5:1 -:1 C#5:3 B4:2 | D#5:1 F#5:1 -:1 B4:3 -:2 | C#5:2 A5:2 G#5:1 E5:3 | E5:1 G#4:1 B4:4 -:2'],
        B: ['Amaj7 Am6 G#m7 C#m7 F#m7 B7 Emaj7 Cmaj7',
          'C#6:3 B5:1 G#5:2 E5:2 | C6:3 B5:1 F#5:2 E5:2 | D#5:2 F#5:2 B5:4 | G#5:3 E5:1 C#5:2 -:2 | A4:1 C#5:1 E5:1 F#5:3 A5:2 | D#5:2 F#5:1 A5:1 F#5:2 B4:2 | G#5:4 D#5:2 B4:2 | E5:3 G5:1 B4:4'],
        C: ['C#m7 Amaj7 Emaj7 B6 C#m7 F#7 Amaj7 B7',
          'E5:2 -:2 C#5:2 -:2 | G#4:4 -:4 | D#5:2 -:2 B4:2 -:2 | F#4:4 -:4 | G#5:2 -:2 E5:2 B4:2 | A#4:4 C#5:2 E5:2 | C#5:3 B4:1 A4:2 E5:2 | D#5:4 -:2 B4:2']
      },
      form: [['A', 0, 'p'], ['a', 0, 'pcb'], ['B', 0, 'pcbd'], ['a', 1, 'pcbd'], ['C', 0, 'pb'], ['B', 1, 'pcb'], ['A', 0, 'pcbd'], ['a', 0, 'pcb']]
    },
    3: {
      bpm: 108, beats: 4, swing: 0.11, style: 'harbour', leads: ['vibes', 'ep'],
      sec: {
        A: ['Cm7 Abmaj7 Fm7 G7 Cm7 Eb6 Abmaj7 Dm7b5,G7',
          '-:1 G4:1 C5:1 Eb5:2 D5:1 C5:2 | Eb5:1 G5:3 F5:1 Eb5:1 C5:2 | -:1 Ab4:1 C5:1 F5:2 Eb5:1 C5:2 | D5:1 B4:3 -:4 | -:1 C5:1 D5:1 Eb5:1 G5:2 Bb5:2 | G5:3 F5:1 Eb5:2 Bb4:2 | C5:1 Eb5:2 C5:1 Ab4:2 G4:2 | F4:1 Ab4:1 D5:2 B4:2 -:2'],
        a: ['Cm7 Abmaj7 Fm7 G7 Cm7 Eb6 Fm7,G7 Cm7',
          '-:1 G4:1 C5:1 Eb5:2 D5:1 C5:2 | Eb5:1 G5:3 F5:1 Eb5:1 C5:2 | -:1 Ab4:1 C5:1 F5:2 Eb5:1 C5:2 | D5:1 B4:3 -:4 | -:1 C5:1 D5:1 Eb5:1 G5:2 Bb5:2 | G5:3 F5:1 Eb5:2 Bb4:2 | C5:1 Ab4:2 F4:1 G4:2 B4:2 | C5:1 Eb5:1 C5:3 -:3'],
        B: ['Abmaj7 Bb7 Gm7 Cm7 Abmaj7 Bb7 Ebmaj7 G7',
          'C5:2 Eb5:1 G5:3 Eb5:2 | D5:1 F5:2 Ab5:1 F5:2 D5:2 | Bb4:2 D5:1 F5:3 D5:2 | Eb5:4 -:1 G4:1 C5:2 | Ab5:3 G5:1 Eb5:1 C5:3 | F5:3 Eb5:1 D5:1 Bb4:3 | G5:2 F5:1 Eb5:1 D5:2 Bb4:2 | B4:3 D5:1 F5:2 -:2'],
        C: ['Fm7 Cm7 Fm7 Cm7 Abmaj7 Gm7 Dm7b5 G7',
          'Ab4:1 -:1 C5:1 -:3 Eb5:2 | D5:1 C5:3 -:4 | Ab4:1 -:1 C5:1 -:3 F5:2 | Eb5:1 C5:3 -:4 | G5:1 -:1 Eb5:1 -:1 C5:2 Eb5:2 | D5:1 Bb4:3 -:1 G4:1 Bb4:2 | Ab4:2 C5:1 D5:1 F5:4 | D5:1 B4:1 G4:4 -:2']
      },
      form: [['A', 0, 'cb'], ['a', 0, 'cbd'], ['B', 1, 'pcbd'], ['a', 0, 'cbd'], ['C', 1, 'bd'], ['B', 0, 'pcbd'], ['A', 1, 'pcb'], ['a', 0, 'cbd']]
    }
  };

  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  // Accompaniment for one chord span. add(beat, instrument, midi, lengthBeats, velocity), beat relative to the bar.
  var STYLE = {
    title: function (add, ch, at, len, bar, on) {
      if (on.p) ch.up.forEach(function (m) { add(at, 'pad', m, len, 0.5); });
      if (on.b) { add(at, 'bass', ch.bass, Math.min(len, 2) * 0.95, 0.8); if (len > 2) add(at + 2.5, 'bass', ch.bass + ch.fifth, 1.4, 0.5); }
      if (on.c) for (var i = 0; i < len * 2; i++) if (i % 4 !== 0 || bar % 2) add(at + i / 2, 'softpluck', ch.up[[0, 2, 1, 3][i % 4] % ch.up.length] + (i % 8 > 4 ? 12 : 0), 0.9, 0.34);
      if (on.d) { add(at + 1, 'brush', 0, 0.2, 0.3); if (len > 2) add(at + 3, 'brush', 0, 0.2, 0.4); }
    },
    meadow: function (add, ch, at, len, bar, on) {
      if (on.p) ch.up.forEach(function (m) { add(at, 'pad', m, len, 0.45); });
      if (on.b) add(at, 'bass', bar % 2 && ch.fifth === 7 ? ch.bass + 7 : ch.bass, 1.8, 0.7);
      if (on.c) { add(at + 1, 'softpluck', ch.up[0], 1, 0.38); add(at + 1, 'softpluck', ch.up[2], 1, 0.3); add(at + 2, 'softpluck', ch.up[1], 1, 0.34); if (bar % 4 === 3) add(at + 2.5, 'softpluck', ch.up[2] + 12, 1, 0.25); }
      if (on.d) { add(at + 1, 'shaker', 0, 0.1, 0.3); add(at + 2, 'shaker', 0, 0.1, 0.2); }
    },
    bamboo: function (add, ch, at, len, bar, on) {
      if (on.p) ch.up.slice(0, 3).forEach(function (m) { add(at, 'pad', m, len, 0.5); });
      if (on.b) { add(at, 'bass', ch.bass, 2.6, 0.8); if (bar % 2) add(at + 3, 'bass', ch.bass + 7, 0.9, 0.45); }
      if (on.c) [[0.5, 0], [1, 1], [1.5, 2], [2.5, 1], [3.5, 2]].forEach(function (x, i) { if (i !== 4 || bar % 2) add(at + x[0], 'koto', ch.up[x[1]] + (i === 2 ? 12 : 0), 1.2, 0.3); });
      if (on.d) { add(at, 'tom', 45, 0.4, 0.4); add(at + 2.5, 'wood', 84, 0.1, 0.3); if (bar % 4 === 3) { add(at + 3, 'wood', 79, 0.1, 0.25); add(at + 3.5, 'wood', 84, 0.1, 0.2); } }
    },
    snow: function (add, ch, at, len, bar, on) {
      if (on.p) ch.up.forEach(function (m) { add(at, 'pad', m, len, 0.5); });
      if (on.b) { add(at, 'bass', ch.bass, 1.8, 0.7); add(at + 2, 'bass', ch.bass + 12, 1.4, 0.35); }
      if (on.c) for (var i = 1; i < 8; i += 2) add(at + i / 2, 'chime', ch.up[(i + bar) % ch.up.length] + 12, 1, 0.3);
      if (on.d) for (var j = 0; j < 4; j++) add(at + j, 'shaker', 0, 0.1, j % 2 ? 0.34 : 0.16);
    },
    harbour: function (add, ch, at, len, bar, on, next) {
      if (on.p) ch.up.forEach(function (m) { add(at, 'pad', m, len, 0.35); });
      if (on.b) {
        var goal = next.bass, walk = [0, ch.third === 5 ? 5 : ch.third, ch.fifth];
        for (var i = 0; i < len; i++) add(at + i, 'bass', i === len - 1 ? goal + (bar % 2 ? 1 : -1) : ch.bass + walk[i], 0.85, i % 2 ? 0.6 : 0.75);
      }
      if (on.c) {
        var hits = len < 3 ? [0.5] : bar % 2 ? [0.5, 2] : [1.5, 3.5];
        hits.forEach(function (h) { ch.up.forEach(function (m) { add(at + h, 'comp', m, 0.6, 0.26); }); });
      }
      if (on.d) for (var j = 0; j < len; j++) { add(at + j, 'brush', 0, 0.2, j % 2 ? 0.42 : 0.2); if (j % 2) add(at + j + 0.5, 'shaker', 0, 0.1, 0.18); }
    }
  };

  // Flatten a piece into time-sorted events. Second pass swaps the lead instruments and adds small echoes.
  function compile(p, pass) {
    var ev = [], rand = rng(71 + pass * 13), bar0 = 0, per = p.beats * 2;
    function sw(b) { var f = b - Math.floor(b); return Math.abs(f - 0.5) < 0.01 ? b + p.swing : b; }
    p.form.forEach(function (f, fi) {
      var s = p.sec[f[0]], lead = p.leads[(f[1] + pass) % 2], on = {};
      f[2].split('').forEach(function (k) { on[k] = true; });
      var spans = [];
      s[0].split(' ').forEach(function (c, bar) {
        var two = c.split(','), len = p.beats / two.length;
        two.forEach(function (n, i) { spans.push({ bar: bar, at: i * len, len: len, ch: chord(n) }); });
      });
      var bars = s[1].split('|');
      if (bars.length !== spans[spans.length - 1].bar + 1) throw new Error('bar count ' + f[0]);
      spans.forEach(function (sp, i) {
        STYLE[p.style](function (at, ins, m, len, v) {
          ev.push({ b: sw((bar0 + sp.bar) * p.beats + at), i: ins, m: m, d: len, v: v * (0.9 + rand() * 0.2), j: rand() * 0.012 });
        }, sp.ch, sp.at, sp.len, sp.bar, on, spans[(i + 1) % spans.length].ch);
      });
      bars.forEach(function (txt, bi) {
        var pos = 0;
        txt.trim().split(/\s+/).forEach(function (tok) {
          var x = tok.split(':'), len = +x[1], b = (bar0 + bi) * p.beats + pos / 2;
          if (x[0] !== '-') {
            var m = midi(x[0]);
            ev.push({ b: sw(b), i: lead, m: m, d: len / 2, v: (pos % 4 ? 0.8 : 0.95) * (0.94 + rand() * 0.12), j: rand() * 0.01, l: 1 });
            if (pass && len >= 4 && fi % 2) ev.push({ b: sw(b + 1.5), i: 'chime', m: m + 12, d: 0.8, v: 0.2, j: 0 });
          }
          pos += len;
        });
        if (pos !== per) throw new Error('bar length ' + p.style + ' ' + f[0] + (bi + 1) + ': ' + pos);
      });
      bar0 += bars.length;
    });
    ev.sort(function (a, b) { return a.b - b.b; });
    return { ev: ev, beats: bar0 * p.beats, bars: bar0 };
  }

  // ---------- engine ----------
  var LOOK = 0.35, FADE = 0.45, MUSIC_CAP = 48, SFX_CAP = 26, SFX_BIG_CAP = 56;
  var MUSIC_LEVEL = 0.24, SFX_LEVEL = 1;
  var PENTA = [0, 2, 4, 7, 9];
  function penta(i) { return 12 * Math.floor(i / 5) + PENTA[i % 5]; }

  function create(cfg) {
    cfg = cfg || {};
    var ctx = null, injected = !!cfg.ctx, timer = null, hidden = false, unlockAt = 0;
    var volM = 0.8, volS = 0.8, ducked = false, want = null, cur = null, players = [], voices = [];
    var nMusic = 0, nSfx = 0, made = 0, dropped = 0;
    var N = {}, noiseBuf, runs = {}, last = {}, compiled = {}, rand = rng(4242);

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
      var rev = ctx.createConvolver(); rev.buffer = ir;
      rev.connect(gain(0.5, N.dip)); N.lp.connect(rev);
      var rev2 = ctx.createConvolver(); rev2.buffer = ir;
      rev2.connect(N.sfx); N.air = gain(0.16, rev2);
      N.dry = gain(1, N.sfx); N.dry.connect(N.air);
      noiseBuf = ctx.createBuffer(1, sr, sr);
      var nd = noiseBuf.getChannelData(0);
      for (i = 0; i < sr; i++) nd[i] = r() * 2 - 1;
    }

    // --- voices. One entry per note; freed by the clock, so nothing depends on 'ended' events.
    function room(kind, big) {
      var ok = kind === 'm' ? nMusic < MUSIC_CAP : nSfx < (big ? SFX_BIG_CAP : SFX_CAP);
      if (!ok) dropped++;
      return ok;
    }
    function keep(kind, nodes, end) { voices.push({ k: kind, n: nodes, e: end }); made++; if (kind === 'm') nMusic++; else nSfx++; }
    function sweep(all) {
      var now = ctx.currentTime, out = [];
      for (var i = 0; i < voices.length; i++) {
        var v = voices[i];
        if (!all && v.e + 0.05 > now) { out.push(v); continue; }
        v.n.forEach(function (n) { n.disconnect(); });
        if (v.k === 'm') nMusic--; else nSfx--;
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

    // --- music instruments: (channel, time, midi, seconds, velocity)
    var INS = {
      pad: function (to, t, m, d, v) {
        var g = gain(0, to), f = biquad('lowpass', 900, 0.4, g), e = t + d + 0.75, h = hz(m);
        held(g.gain, t, 0.5, d, v * 0.075, 0.7);
        var a = osc('triangle', h, t, e, f), b = osc('sawtooth', h, t, e, f); a.detune.value = -5; b.detune.value = 6;
        keep('m', [a, b, f, g], e);
      },
      bass: function (to, t, m, d, v) {
        var g = gain(0, to), f = biquad('lowpass', 420, 0.6, g), e = t + d + 0.14, h = hz(m);
        held(g.gain, t, 0.015, d, v * 0.3, 0.12);
        keep('m', [osc('triangle', h, t, e, f), f, g], e);
      },
      pluck: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.3, [[1, 1, 0.9], [2, 0.16, 0.4], [5.8, 0.05, 0.07]]); },
      softpluck: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.3, [[1, 1, 0.75], [3, 0.08, 0.15]]); },
      koto: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.26, [[1, 0.8, 0.8, 'triangle'], [2, 0.3, 0.45], [4.02, 0.1, 0.12]]); },
      bell: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.2, [[1, 1, 1.5], [2.01, 0.22, 0.9], [2.76, 0.14, 0.5], [5.4, 0.04, 0.12]]); },
      chime: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.2, [[1, 1, 0.8], [2.76, 0.12, 0.25]]); },
      vibes: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.27, [[1, 1, 1.1], [4, 0.09, 0.3]]); },
      comp: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.22, [[1, 1, 0.5, 'triangle']]); },
      ep: function (to, t, m, d, v) {
        var h = hz(m), dur = Math.max(0.6, d * 1.15), e = t + dur + 0.05, g = gain(0, to), md = gain(0);
        hit(g.gain, t, 0.006, dur, v * 0.3); hit(md.gain, t, 0.002, dur * 0.6, h * 0.9 * v);
        var c = osc('sine', h, t, e, g); md.connect(c.frequency);
        keep('m', [c, osc('sine', h * 2, t, e, md), md, g], e);
      },
      flute: function (to, t, m, d, v) {
        var h = hz(m), g = gain(0, to), f = biquad('lowpass', 1900, 0.3, g), vib = gain(0), e = t + d + 0.14;
        held(g.gain, t, 0.07, d * 0.95, v * 0.17, 0.12);
        vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(h * 0.006, t + Math.max(0.3, d * 0.7));
        var o = osc('triangle', h, t, e, f); vib.connect(o.frequency);
        keep('m', [o, osc('sine', 4.8, t, e, vib), vib, f, g], e);
      },
      shaker: function (to, t, m, d, v) { noise('m', to, t, 0.05, v * 0.09, 'highpass', 6000, 0.5, 0, 0.012); },
      brush: function (to, t, m, d, v) { noise('m', to, t, 0.14, v * 0.12, 'bandpass', 2600, 0.6, 0, 0.015); },
      wood: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.2, [[1, 1, 0.06], [2.4, 0.3, 0.03]]); },
      tom: function (to, t, m, d, v) { struck('m', to, t, hz(m), v * 0.4, [[1, 1, 0.3]]); }
    };
    var SIDE = { softpluck: 'l', koto: 'l', chime: 'l', comp: 'l', shaker: 'r', brush: 'r', wood: 'r' };

    // --- music players
    function Player(id) {
      this.id = id; this.p = PIECES[id]; this.pass = 0; this.k = 0; this.spb = 60 / this.p.bpm;
      this.t0 = ctx.currentTime + 0.12; this.dieAt = 0;
      this.out = gain(0, N.lp); glide(this.out.gain, 1, FADE);
      this.c = gain(1, this.out); this.l = this.r = this.c; this.nodes = [this.out, this.c];
      if (ctx.createStereoPanner) {
        this.l = ctx.createStereoPanner(); this.l.pan.value = -0.3; this.l.connect(this.out);
        this.r = ctx.createStereoPanner(); this.r.pan.value = 0.35; this.r.connect(this.out);
        this.nodes.push(this.l, this.r);
      }
      this.load();
    }
    Player.prototype.load = function () {
      var key = this.id + ':' + (this.pass % 2);
      this.song = compiled[key] || (compiled[key] = compile(this.p, this.pass % 2));
    };
    Player.prototype.tick = function (now) {
      if (this.dieAt) return;
      for (var guard = 0; guard < 400; guard++) {
        if (this.k >= this.song.ev.length) { this.t0 += this.song.beats * this.spb; this.pass++; this.k = 0; this.load(); }
        var e = this.song.ev[this.k], t = this.t0 + e.b * this.spb;
        if (t > now + LOOK) return;
        if (t < now - 0.02) { this.t0 += now + 0.03 - t; t = now + 0.03; } // timer was late: slide the song, do not bunch notes
        this.k++;
        if (!e.l && !room('m')) continue;
        INS[e.i](this[SIDE[e.i] || 'c'], Math.max(now, t) + e.j, e.m, e.d * this.spb, e.v);
      }
    };
    Player.prototype.fade = function (tc) { glide(this.out.gain, 0, tc); this.dieAt = ctx.currentTime + tc * 9; };

    function applyMusic() {
      if (!ctx) return;
      var id = want;
      if (cur && cur.id === id) return;
      if (cur) cur.fade(FADE);
      cur = null;
      // quick switching: anything already leaving goes away fast
      if (players.length > 2) players.slice(0, -1).forEach(function (p) { if (p.dieAt > ctx.currentTime + 0.4) p.fade(0.04); });
      if (id !== null) { cur = new Player(id); players.push(cur); }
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
      if (cur) cur.tick(now);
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
      _songs: function () { return Object.keys(PIECES).map(function (k) { var c = compile(PIECES[k], 0); return { id: k, bars: c.bars, sec: c.beats * 60 / PIECES[k].bpm }; }); },
      _stats: function () { return { music: nMusic, sfx: nSfx, voices: voices.length, players: players.length, made: made, dropped: dropped }; }
    };
    return api;
  }

  root.Sound = create();
})(typeof window !== 'undefined' ? window : this);
