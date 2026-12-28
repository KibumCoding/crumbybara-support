// Crumbybara: DOM overlay (HUD, title, menus, toasts, stick).
const UI = (() => {
  'use strict';
  const C = '#4a2a1c';
  const S = (inner, box = '0 0 32 32') => `<svg viewBox="${box}" aria-hidden="true" focusable="false" fill="none" stroke="${C}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const LOAF = '<path d="M20 86C10 60 24 34 62 30c26-3 48 0 62 8 4-12 14-20 30-20 20 0 34 10 36 26 2 14-6 22-20 23l-20 1c-2 8-2 14-4 20z" fill="#b9794a"/><path d="M22 84c-6-16-2-30 8-40 2 20 30 32 112 32l4 9z" fill="#9c6239" stroke="none"/><path d="M20 86C10 60 24 34 62 30c26-3 48 0 62 8 4-12 14-20 30-20 20 0 34 10 36 26 2 14-6 22-20 23l-20 1c-2 8-2 14-4 20z"/><path d="M136 25c-6-9 2-16 9-11 3 2 4 5 3 8" fill="#9c6239"/><path d="M155 37c4 3 9 3 12 0M183 38l2 4M176 57c5 0 9-2 11-5"/><path d="M40 86c0-7 16-7 18 0M122 86c0-7 18-7 20 0" fill="#9c6239"/>';
  // Static drawings only. No outside text ever goes through these strings.
  const I = {
    coin: S('<circle cx="16" cy="16" r="12.5" fill="#ffc94d"/><path d="M9 18c0-5 3-8 7-8s7 3 7 8c0 2-1 3-3 3h-8c-2 0-3-1-3-3z" fill="#fff0c4" stroke-width="1.8"/><path d="M13 14l1.500 2.500M17.500 13.500l1.500 2.500" stroke-width="1.800"/>'),
    star: S('<path d="M16 3.500c1.500 0 3 6.200 4.200 7.200s7.800.8 8.300 2.300-4.900 4.700-5.400 6.300 2 7.500.7 8.500-6.300-2.700-7.800-2.700-6.500 3.700-7.800 2.700 1.200-6.900.7-8.500S3 14.500 3.500 13s7.100-1.300 8.300-2.300S14.500 3.500 16 3.500z" fill="#ff9fae"/><path d="M13 15v.1M19 14.500v.1M16 19.500v.1" stroke-width="2.800"/>'),
    up: S('<path d="M5 25c-1.500-7 3-9 11-9s12.500 2 11 9c-.3 2-1.500 3-3.500 3h-15C6.500 28 5.300 27 5 25z" fill="#e6a154"/><path d="M16 13V4M11.500 8L16 3.500 20.500 8" stroke-width="3.200" stroke="#1c7a75"/><path d="M11 20.500l1.500 3M16 20l1.500 3.500M21 20.500l1.500 3" stroke-width="1.900"/>'),
    hat: S('<path d="M9 21c-6-1-6.500-9 0-9.500C10 5 22 5 23 11.500c6.500.5 6 8.500 0 9.500z" fill="#fff"/><path d="M9 20.500h14V27H9z" fill="#ff9fae"/><path d="M13.500 16v4M18.500 16v4" stroke-width="1.800"/>'),
    map: S('<path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3z" fill="#bfe6c4"/><path d="M12 5v19M20 8v19" stroke-width="1.700"/><path d="M16 21c-4-4.500-5-6-5-8.300a5 5 0 0110 0c0 2.300-1 3.800-5 8.300z" fill="#e2506a"/><circle cx="16" cy="12.700" r="1.300" fill="#fff" stroke="none"/>'),
    gear: S('<path d="M13.600 4h4.800l.8 3.500 2.300 1.300 3.400-1.100 2.400 4.200-2.600 2.400v3.400l2.600 2.400-2.400 4.200-3.400-1.100-2.300 1.300-.8 3.500h-4.800l-.8-3.500-2.300-1.300-3.400 1.100-2.400-4.200 2.600-2.400v-3.400l-2.600-2.400 2.400-4.200 3.400 1.100 2.300-1.300z" fill="#8fcdc7"/><circle cx="16" cy="16" r="4" fill="#fff0d2"/>'),
    x: S('<path d="M8 8l16 16M24 8L8 24" stroke-width="4"/>'),
    arrow: S('<path d="M5 16h21M17 7l9 9-9 9" stroke="#1c7a75" stroke-width="5"/>'),
    check: S('<path d="M6 17l7 7L26 9" stroke="#1c7a75" stroke-width="5"/>'),
    lock: S('<path d="M10 15v-4a6 6 0 0112 0v4" stroke="#fffaf0" stroke-width="6"/><path d="M10 15v-4a6 6 0 0112 0v4" stroke-width="2.800"/><rect x="6" y="14" width="20" height="14" rx="4" fill="#ffd25e"/><path d="M16 19.500v3.500" stroke-width="3"/>'),
    note: S('<path d="M12 24V7l14-3v17"/><ellipse cx="8.500" cy="24" rx="4" ry="3.200" fill="#ff9fae"/><ellipse cx="22.500" cy="21" rx="4" ry="3.200" fill="#ff9fae"/>'),
    sound: S('<path d="M4 12h6l7-6v20l-7-6H4z" fill="#ffd25e"/><path d="M21.500 12c2 2.500 2 5.500 0 8M25.500 8.500c4 4.500 4 10.500 0 15"/>'),
    goals: S('<rect x="5" y="6" width="22" height="22" rx="5" fill="#fff"/><path d="M5 13v-2a5 5 0 015-5h12a5 5 0 015 5v2z" fill="#e2506a"/><path d="M11 3.500v5M21 3.500v5" stroke-width="2.600"/><path d="M11 20.500l3.500 3.500 7-7" stroke-width="3" stroke="#1c7a75"/>'),
    heart: S('<path d="M16 27C5 19 3 14 5 9.500c2-4.500 8-4.500 11 0 3-4.500 9-4.500 11 0 2 4.500 0 9.500-11 17.500z" fill="#ff8fa0"/>'),
    u_rest: S('<circle cx="16" cy="18" r="9.500" fill="#ffc94d"/><path d="M16 12.500V18l4 2.500M6 8l4-3M26 8l-4-3M9 26l-2 3M23 26l2 3" stroke-width="2.600"/>'),
    boost: S('<circle cx="16" cy="16" r="12.500" fill="#ffc94d"/><path d="M7.500 13l5.500 7M13 13l-5.500 7M17.500 14.500c.3-3 6-3.200 6 0 0 2-5 3.500-6 5.500h6.300" stroke-width="2.600"/>'),
    video: S('<rect x="3.500" y="7" width="25" height="18" rx="4.500" fill="#fff"/><path d="M13 11.500v9l7.500-4.500z" fill="#e2506a"/>'),
    gift: S('<path d="M5 13h22v14H5z" fill="#ff9fae"/><path d="M3.500 9.500h25V14h-25z" fill="#e2506a"/><path d="M16 9.500V27" stroke-width="4" stroke="#ffe08a"/><path d="M16 9c-7 0-7-6-3.500-6S16 9 16 9s0-6 3.500-6S23 9 16 9z" fill="#ffe08a"/>'),
    quest: S('<path d="M7 5h18v23l-3-2-3 2-3-2-3 2-3-2-3 2z" fill="#fff0c4"/><path d="M11.500 11h9M11.500 15.500h9M11.500 20h5" stroke-width="2"/><circle cx="16" cy="5" r="2.500" fill="#e2506a"/>'),
    rush: S('<path d="M5 23c0-8 4-13 11-13s11 5 11 13z" fill="#ffd25e"/><path d="M3.500 23h25v4h-25z" fill="#fff0d2"/><path d="M16 10V6.500M13 6h6"/>'),
    vip: S('<circle cx="14" cy="14" r="8.500" fill="#fff"/><path d="M22 17c2 3 2 7-1 11" stroke-width="4.500"/><path d="M22 17c2 3 2 7-1 11" stroke="#ffd25e"/><path d="M10.500 12.500c.8-1.500 2-2.300 3.500-2.300" stroke="#65408c"/>'),
    tub: S('<path d="M3.500 15h25l-2.500 11.500c-.3 1-1 1.500-2 1.500H8c-1 0-1.700-.5-2-1.500z" fill="#c98b4e"/><path d="M12 15.500l1 12M20 15.500l-1 12" stroke-width="1.700"/><ellipse cx="16" cy="15" rx="12.500" ry="3.200" fill="#8fe0d6"/><circle cx="20.500" cy="13.500" r="2.300" fill="#ffd25e" stroke-width="1.700"/><path d="M9 9c-2-2 2-3 0-5.500M15.500 9c-2-2 2-3 0-5.500"/>'),
    stack: S('<path d="M5 28c-1-4 0-6 3-6h16c3 0 4 2 3 6z" fill="#b9794a"/><rect x="8" y="15.500" width="16" height="6.500" rx="3" fill="#ffd25e"/><rect x="9" y="9.500" width="14" height="6" rx="3" fill="#ff9fae"/><rect x="10" y="3.500" width="12" height="6" rx="3" fill="#ffd25e"/>'),
    duck: S('<path d="M5 19c3 2 5 0 8-1 0-2-1-3-1-5a6 6 0 0112 0c0 3-1 4 1 6 2 3 0 8-6 8h-6c-5 0-8-3-8-8z" fill="#ffd94f"/><path d="M24 12.500l4.500 1.500-4.500 2z" fill="#f08a3c" stroke-width="1.700"/><path d="M19.500 11.500v.1" stroke-width="3"/>'),
    u_carry: S('<path d="M3 28c-1-7 2-11 9-11h6c1-3 3-5 6-5 4 0 6 2 6 5.500 0 3-2 4.500-5 4.500-1 2-1 4-1 6z" fill="#b9794a"/><rect x="5" y="11" width="11" height="5.500" rx="2.500" fill="#ffd25e"/><rect x="6" y="5" width="9" height="5.500" rx="2.500" fill="#ff9fae"/>'),
    u_speed: S('<path d="M13 23c0-5 2.500-8 7-8s7 3 7 8-3 5-7 5-7 0-7-5z" fill="#b9794a"/><ellipse cx="13.500" cy="11.500" rx="2.500" ry="3.500" fill="#b9794a"/><ellipse cx="20" cy="8" rx="2.600" ry="3.700" fill="#b9794a"/><ellipse cx="26.500" cy="11.500" rx="2.500" ry="3.500" fill="#b9794a"/><path d="M3 9h4M4 17h5M3 25h5" stroke="#1c7a75" stroke-width="2.600"/>'),
    u_hcarry: S('<path d="M7 15c0-14 18-14 18 0"/><path d="M4 15h24l-2.500 11c-.3 1.300-1 2-2.500 2H9c-1.500 0-2.200-.7-2.500-2z" fill="#e6a154"/><path d="M5 20.500h22M12 15.500l1 12M20 15.500l-1 12" stroke-width="1.700"/>'),
    u_hspeed: S('<path d="M10 4h9v13c5 0 9 2 9 7H10z" fill="#e2506a"/><path d="M9 24h19.500v4H9z" fill="#fff0d2"/><path d="M10 9h9" stroke-width="1.900"/><path d="M3 13h4M3 19h4" stroke="#1c7a75" stroke-width="2.600"/>'),
    u_oven: S('<rect x="4" y="4" width="24" height="24" rx="5" fill="#8fcdc7"/><path d="M8.500 23v-4c0-9 15-9 15 0v4z" fill="#4a2a1c"/><path d="M16 22c-4 0-4-3-2-5 1 1 1.500 0 1.500-2 3 1.500 5 7 .5 7z" fill="#ffb23e" stroke="#ff7b45" stroke-width="1.400"/><path d="M9 8.500h.1M14 8.500h.1" stroke-width="3"/>'),
    u_price: S('<path d="M6 4h17l3 3v21H6z" fill="#fff"/><path d="M10 22h12M10 25h7" stroke-width="1.800"/><path d="M16 8l1.700 3.300 3.600.6-2.600 2.600.6 3.700-3.300-1.700-3.300 1.700.6-3.700-2.600-2.600 3.600-.6z" fill="#ffd25e" stroke-width="1.700"/>'),
    u_ads: S('<path d="M10 4v5M22 4v5M6 4h20"/><path d="M4 9h24v15H4z" fill="#ffd25e"/><path d="M10 19c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500z" fill="#e6a154" stroke-width="1.800"/>'),
    nap: S(LOAF + '<circle cx="164" cy="9" r="9" fill="#ffc22e"/><path d="M164 1c1-4 5-5 8-4-1 4-4 5-8 4z" fill="#4f9d55" stroke-width="1.800"/>', '0 -8 206 96').replace('stroke-width="2.2"', 'stroke-width="4.6"'),
  };
  const VIEWS = [
    '<path d="M0 0h100v100H0z" fill="#bfe8ee"/><path d="M0 48q30-14 60-4t40-2v58H0z" fill="#8cc968"/><ellipse cx="38" cy="80" rx="34" ry="12" fill="#5cb8c9"/><path d="M74 72V40" stroke="#7a4e37" stroke-width="6"/><path d="M50 50c0-34 48-34 48 0-4 8-6 0-9 8-4-8-8-8-11 0-4-8-8-6-12 2-4-10-10-2-16-10z" fill="#4f9d55"/><path d="M28 78c-2-6 8-7 10-2 6 0 6 6 2 6H30z" fill="#ffd94f"/>',
    '<path d="M0 0h100v100H0z" fill="#f7d7c8"/><path d="M12 100V8M26 100V0M84 100V4" stroke="#5aa36a" stroke-width="7"/><path d="M8 40h8M22 26h8M22 62h8M80 34h8M80 64h8" stroke="#d9efc4" stroke-width="3"/><path d="M0 72h100v28H0z" fill="#a9cf8a"/><ellipse cx="55" cy="78" rx="36" ry="13" fill="#8d7f78"/><ellipse cx="55" cy="76" rx="29" ry="9" fill="#7fdcd2"/><circle cx="66" cy="74" r="5" fill="#ffc22e"/><path d="M42 60c-6-6 6-10 0-17M56 58c-6-6 6-10 0-17" stroke="#fff" stroke-width="4"/>',
    '<path d="M0 0h100v100H0z" fill="#cfe0f5"/><path d="M-8 78L34 18l24 34 14-16 40 44z" fill="#8ea9cf"/><path d="M34 18l-15 22 9-4 7 7 7-6 7 3z" fill="#fff"/><path d="M0 74q50-12 100 0v26H0z" fill="#fff"/><path d="M76 34L60 60h8L54 82h44L84 60h8z" fill="#3f7f68"/><path d="M20 26v.1M50 14v.1M88 20v.1M10 56v.1M44 70v.1" stroke="#fff" stroke-width="5"/>',
    '<path d="M0 0h100v100H0z" fill="#3a3f7a"/><circle cx="72" cy="24" r="11" fill="#ffe3a8"/><path d="M18 14v.1M40 28v.1M50 10v.1M90 46v.1" stroke="#fff" stroke-width="4"/><path d="M0 66h100v34H0z" fill="#2f7d8c"/><path d="M64 74h18M58 84h30" stroke="#ffe3a8" stroke-width="4"/><path d="M20 70h38l-7 14H27z" fill="#e2506a"/><path d="M38 70V34l18 28H38" fill="#fff0d2" stroke="#fff0d2" stroke-width="3"/><path d="M0 40q50 18 100 0" stroke="#fff0d2" stroke-width="2"/><path d="M16 47v.1M84 47v.1" stroke="#ffb23e" stroke-width="11"/>',
  ].map(v => `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${v}</svg>`);

  const svg = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstChild; };
  const ic = n => svg(I[n] || I.star);
  // h('div.cls', {attrs}, ...children): strings always become text nodes
  function h(tag, attrs, ...kids) {
    const [t, ...cls] = tag.split('.'), e = document.createElement(t);
    if (cls.length) e.className = cls.join(' ');
    if (t === 'button') e.type = 'button';
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (k === 'on') e.addEventListener('click', v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
    return e;
  }
  const text = (n, v) => { v = String(v); if (n._t !== v) { n._t = v; n.textContent = v; } };
  const cls = (n, c, on) => { on = !!on; const k = '_c' + c; if (n[k] !== on) { n[k] = on; n.classList.toggle(c, on); } };
  const show = (n, on) => { if (n.hidden === !!on) n.hidden = !on; };
  const fill = (n, v) => { v = Math.max(0, Math.min(1, v || 0)).toFixed(3); if (n._f !== v) { n._f = v; n.style.transform = `scaleX(${v})`; } };
  const replay = (n, c) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };

  function money(n) {
    n = +n || 0;
    if (n < 0) return '-' + money(-n);
    if (n < 1000) return String(Math.floor(n));
    const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
    let i = 0, d = 1000;
    while (i < u.length - 1 && n >= d * 1000) { d *= 1000; i++; }
    const w = n / d, p = w >= 100 ? 1 : w >= 10 ? 10 : 100;
    return Math.floor(n / (d / p)) / p + u[i];
  }
  const span = s => { s = Math.max(0, Math.floor(s || 0)); const H = Math.floor(s / 3600), M = Math.floor(s / 60) % 60; return H ? `${H} h ${M} min` : M ? `${M} min` : `${s} s`; };
  const secs = s => { s = Math.ceil(s); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`; };

  let A = {}, root, hud, $ = {}, last = {}, veil, modal = null, waiting = [], titleEl, titleOn = false;
  const joystick = { x: 0, y: 0 };
  const icons = {};
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const act = (n, ...a) => (typeof A[n] === 'function' ? A[n](...a) : undefined);

  // ---------- HUD ----------
  function buildHud() {
    const bar = () => { const i = h('i'); return [h('div.bar', null, i), i]; };
    const [shopBar, shopFill] = bar(), [qBar, qFill] = bar(), [zBar, zFill] = bar();
    Object.assign($, { shopFill, qFill, zFill });
    $.coins = h('span.num', null, '0'); $.rate = h('small.num'); $.stars = h('span.num', null, '0');
    $.coinChip = h('div.chip.purse', { role: 'group', 'aria-label': 'Coins' }, ic('coin'), $.coins, $.rate);
    $.starChip = h('div.chip.purse', { role: 'group', 'aria-label': 'Cookie stars' }, ic('star'), $.stars);
    $.shopName = h('span'); $.built = h('span.num'); $.ducks = h('span.num');
    $.duckBox = h('span.ducks', { role: 'group', 'aria-label': 'Ducklings found' }, ic('duck'), $.ducks);
    $.shop = h('div.chip.shop', null, h('p', null, $.shopName, h('span.ducks', null, $.built, $.duckBox)), shopBar);
    $.qText = h('p'); $.qNum = h('span.num'); $.qStar = h('span.num'); $.qCoin = h('span.num');
    $.qStarBox = h('span', null, ic('star'), $.qStar); $.qCoinBox = h('span', null, ic('coin'), $.qCoin);
    $.quest = h('div.chip.quest', { role: 'group', 'aria-label': 'Order', hidden: true }, ic('quest'),
      h('div', null, $.qText, h('div.prog', null, qBar, $.qNum)), h('div.pay', null, $.qStarBox, $.qCoinBox));
    $.rush = h('span.num'); $.vip = h('span.num');
    $.rushBox = h('div.timer', { hidden: true }, ic('rush'), $.rush);
    $.boost = h('span.num'); $.boostBox = h('div.timer.boost', { hidden: true }, ic('boost'), $.boost); $.todo = h('span.badge.num', { hidden: true });
    $.streak = h('span.num'); $.streakBox = h('div.timer.streak', { hidden: true }, ic('heart'), $.streak);
    $.vipBox = h('div.timer.vip', { hidden: true }, ic('vip'), $.vip);
    $.toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
    $.badge = h('span.badge.num', { hidden: true });
    const nav = (k, icon, label, fn, extra) => $[k] = h('button.slice', { 'aria-label': label, 'aria-haspopup': 'dialog', on: fn }, ic(icon), h('span', { 'aria-hidden': 'true' }, label), extra);
    $.carry = h('span.num'); $.carryBox = h('div.chip.carry', { role: 'group', 'aria-label': 'On your back' }, ic('stack'), $.carry);
    $.zenText = h('p.num'); $.zen = h('div.chip.zen', { role: 'group', 'aria-label': 'Hot tub' }, ic('tub'), h('div', null, $.zenText, zBar));
    $.hint = h('div.hint', { hidden: true });
    hud = h('div.hud', { hidden: true },
      h('div.hud-top', null,
        h('div.hud-left', null, h('div.wallet', null, $.coinChip, $.starChip), $.shop),
        h('div.hud-mid', null, $.quest, h('div.timers', null, $.streakBox, $.boostBox, $.rushBox, $.vipBox), $.toasts)),
      h('nav.nav', { 'aria-label': 'Menus' },
        nav('nGoal', 'goals', 'Goals', openGoals, $.todo), nav('nUp', 'up', 'Upgrades', openUpgrades, $.badge), nav('nHat', 'hat', 'Hats', openHats), nav('nMap', 'map', 'Map', openMap), nav('nSet', 'gear', 'Settings', openSettings)),
      h('div.hud-bot', null, h('div.hud-bl', null, $.carryBox, $.zen), $.hint));
  }

  function sync(m) {
    if (!root || !m) return;
    const old = last; last = m;
    text($.coins, money(m.coins)); text($.stars, money(m.stars));
    if (old.stars != null && m.stars > old.stars) replay($.starChip, 'bump');
    show($.rate, false); if (m.rate >= 1) text($.rate, `+${money(m.rate)}/min`);
    text($.shopName, m.levelName || ''); text($.built, `${m.built || 0}/${m.total || 0}`);
    fill($.shopFill, m.total ? m.built / m.total : 0);
    const dk = Array.isArray(m.ducks) ? m.ducks.length : +m.ducks || 0;
    show($.duckBox, dk > 0); text($.ducks, dk);
    show($.shop, false); show($.starChip, !m.calm || m.stars >= 5); show($.nGoal, m.goals !== false); show($.nMap, m.map !== false);
    const q = m.quest; show($.quest, !!q && !m.calm);
    if (q) {
      if ($.qText._t !== q.text && $.qText._t != null) replay($.quest, 'pop');
      text($.qText, q.text); text($.qNum, `${money(Math.min(q.n || 0, q.goal))}/${money(q.goal)}`);
      fill($.qFill, q.goal ? q.n / q.goal : 0); cls($.quest, 'full', q.goal && q.n >= q.goal);
      show($.qStarBox, !!q.reward); text($.qStar, typeof q.reward === 'number' ? money(q.reward) : q.reward || '');
      show($.qCoinBox, q.coins > 0); text($.qCoin, money(q.coins));
    }
    show($.rushBox, m.rush > 0); if (m.rush > 0) text($.rush, `Rush ${secs(m.rush)}`);
    show($.vipBox, m.vip > 0); if (m.vip > 0) text($.vip, `Critic ${secs(m.vip)}`);
    show($.streakBox, m.streak >= 5 && !m.calm); if (m.streak >= 3) text($.streak, `${m.streak} happy, +${m.tip}%`);
    show($.boostBox, m.boost > 0); if (m.boost > 0) text($.boost, `Double ${secs(m.boost)}`);
    show($.todo, m.todo > 0); text($.todo, m.todo || 0); const gl = m.todo > 0 ? 'Goals, something is ready' : 'Goals'; if ($.nGoal._l !== gl) { $.nGoal._l = gl; $.nGoal.setAttribute('aria-label', gl); }
    show($.badge, m.affordable > 0); text($.badge, m.affordable > 9 ? '9+' : m.affordable || 0);
    const lab = m.affordable > 0 ? `Upgrades, ${m.affordable} ready to buy` : 'Upgrades';
    if ($.nUp._l !== lab) { $.nUp._l = lab; $.nUp.setAttribute('aria-label', lab); }
    const full = m.carryCap > 0 && m.carry >= m.carryCap;
    show($.carryBox, false); text($.carry, full ? `${m.carry}/${m.carryCap} full` : `${m.carry || 0}/${m.carryCap || 0}`); cls($.carryBox, 'full', full);
        const on = m.zenLeft > 0, ready = !on && m.zen >= 1; show($.zen, on || ready);
    if (on && !(old.zenLeft > 0)) $.zenMax = m.zenLeft;
    text($.zenText, on ? `So calm ${secs(m.zenLeft)}` : ready ? 'Tub is ready' : 'Hot tub');
    fill($.zFill, on ? m.zenLeft / ($.zenMax || m.zenLeft) : m.zen); cls($.zen, 'on', on); cls($.zen, 'ready', ready);
    if (($.hint._t || '') !== (m.hint || '')) { text($.hint, m.hint || ''); if (m.hint) replay($.hint, 'pop'); }
    show($.hint, !!m.hint);
    if (modal && modal.have) text(modal.have, money(last[modal.wallet]));
  }

  // ---------- modals ----------
  function openModal(o) {
    if (modal) { if (o.wait) { waiting.push(o); return; } closeModal(true); }
    stopStick();
    const id = 'dlg-title', from = document.activeElement;
    const body = h('div.body' + (o.card ? '.card' : ''));
    const have = o.wallet && h('span.num', null, money(last[o.wallet]));
    const panel = h('section.cr-panel.t-' + (o.tone || 'straw'), { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id, tabindex: '-1' },
      h('div.awning', { 'aria-hidden': 'true' }),
      h('div.head', null, h('h2', { id }, o.title), have && h('div.have', { role: 'group', 'aria-label': o.wallet === 'stars' ? 'Your cookie stars' : 'Your coins' }, ic(o.wallet === 'stars' ? 'star' : 'coin'), have),
        h('button.x', { 'aria-label': 'Close', on: () => closeModal() }, ic('x'))), body);
    if (o.width) panel.style.setProperty('--w', o.width + 'px');
    modal = { o, body, have, wallet: o.wallet, panel, from, step: 0 };
    veil.replaceChildren(panel); veil.hidden = false;
    hud.inert = true; titleEl.inert = true;
    draw();
    const first = o.card && body.querySelector('.btn');
    (first || panel).focus({ preventScroll: true });
    act('modal', true);
  }
  function draw(focusKey) {
    if (!modal) return;
    const a = document.activeElement, k = focusKey || (modal.body.contains(a) && a.dataset.k), top = modal.body.scrollTop;
    modal.body.replaceChildren(...modal.o.render());
    modal.body.scrollTop = top;
    if (k) { const n = [...modal.body.querySelectorAll('[data-k]')].find(e => e.dataset.k === k); (n || modal.panel).focus({ preventScroll: !focusKey }); }
  }
  function closeModal(swap) {
    if (!modal) return;
    const m = modal; modal = null;
    veil.hidden = true; veil.replaceChildren();
    hud.inert = false; titleEl.inert = false;
    if (m.from && m.from.isConnected && m.from !== document.body && m.from.focus) m.from.focus({ preventScroll: true });
    act('modal', false);
    if (m.o.done) m.o.done();
    if (!swap && !modal && waiting.length) openModal(waiting.shift());
    pump();
  }
  function trap(e) {
    if (held) { e.preventDefault(); e.stopPropagation(); return; }
    if (!modal) {
      if (titleOn && (e.key === 'Enter' || e.key === ' ') && !e.repeat && !titleEl.contains(document.activeElement)) { e.preventDefault(); e.stopPropagation(); start(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeModal(); return; }
    if (e.key === 'Tab') {
      const f = [...modal.panel.querySelectorAll('button, input')], i = f.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
    }
  }
  // spend from the shown wallet right away; the next sync() brings the true number
  const spend = (k, n) => { last = { ...last, [k]: Math.max(0, (last[k] || 0) - (n || 0)) }; if (modal && modal.have) text(modal.have, money(last[k])); };
  const nope = k => { const n = modal && [...modal.body.querySelectorAll('[data-k]')].find(e => e.dataset.k === k); if (n) replay(n, 'shake'); };
  const data = () => act('data') || {};

  function openUpgrades() {
    const row = u => {
      const max = u.level >= u.max;
      return h('div.up', null, ic('u_' + u.id),
        h('div', null, h('h4', null, u.name),
          h('div.pips', { role: 'img', 'aria-label': `Level ${u.level} of ${u.max}` }, Array.from({ length: u.max }, (_, i) => h(i < u.level ? 'i.on' : 'i'))),
          h('p.now', null, String(u.now)), !max && u.next != null && h('p.next', null, ic('arrow'), String(u.next))),
        h('button.btn', { 'data-k': u.id, 'aria-disabled': String(max || !u.can), 'aria-label': max ? `${u.name}, finished` : `Buy ${u.name} for ${money(u.cost)} coins`,
          on: () => { if (max) return; if (act('buy', u.id)) { spend('coins', u.cost); draw(); } else nope(u.id); } },
          max ? 'All done' : [ic('coin'), h('span.num', null, money(u.cost))]));
    };
    openModal({ title: 'Upgrades', wallet: 'coins', width: 860, render: () => {
      const ups = data().upgrades || [], all = ups.filter(u => u.scope !== 'shop'), shop = ups.filter(u => u.scope === 'shop');
      return [ups.some(u => u.locked) && h('p.note', null, 'Open your first till, then shop here.'), all.length && h('h3', null, 'Goes with you everywhere'), h('div.ups', null, all.map(row)),
        shop.length && h('h3', null, last.levelName ? `Only at ${last.levelName}` : 'Only at this bakery'), h('div.ups', null, shop.map(row))].filter(Boolean);
    } });
  }

  // Gift, today's bonus, daily goals, double pay, recipe levels and the next season.
  function openGoals() {
    const st = n => n > 0 && h('span.num', null, ic('star'), `+${n}`), bar = v => { const i = h('i'); fill(i, v); return h('div.bar', null, i); };
    openModal({ title: 'Goals', wallet: 'stars', tone: 'butter', width: 860, render: () => {
      const g = data().goals; if (!g) return []; const b = g.boost, n = g.next, sure = modal.step === 1, all = g.list.length && g.list.every(x => x.n >= x.goal);
      return [
        g.event && h('p.note', null, h('b', null, g.event.name + '. '), g.event.text + '.'),
        h('div.ups', null,
          h('div.up', null, ic('gift'), h('div', null, h('h4', null, `Daily gift, ${g.gift.taken ? 'opened' : `${g.gift.n} of 7`}`), g.gift.taken ? h('p.now', null, 'Come back tomorrow for the next one.') : h('p.win', null, h('span.num', null, ic('coin'), `+${money(g.gift.coins)}`), st(g.gift.stars))),
            h('button.btn', { 'data-k': 'gift', 'aria-disabled': g.gift.ready ? null : 'true', on: () => { if (!g.gift.ready) return; const r = act('gift'); if (r) draw(); else nope('gift'); } }, g.gift.taken ? [ic('check'), 'Opened'] : 'Open')),
          h('div.up.boosts', null, ic('boost'), h('div', null, h('h4', null, 'Double pay'), h('p.now', null, b.left > 0 ? `On for ${secs(b.left)} more` : b.wait > 0 ? `Ready again in ${secs(b.wait)}` : 'Every sale pays twice for 3 minutes')),
            h('div.pair', null, b.can && b.ad && h('button.btn', { 'data-k': 'boostad', 'aria-label': 'Watch an ad for double pay', on: () => act('watch', 'boost', 0, () => draw()) }, ic('video'), 'Watch ad'),
              h('button.btn', { 'data-k': 'boost', 'aria-label': `Double pay for ${b.stars} cookie stars`, 'aria-disabled': b.can && last.stars >= b.stars ? null : 'true', on: () => { if (b.can && act('boost')) { spend('stars', 0); draw(); } else nope('boost'); } }, ic('star'), h('span.num', null, String(b.stars)))))),
        h('h3', null, all ? 'Today, all done' : 'Today, a star each and 2 extra for all three'),
        h('div.tasks', null, g.list.map(x => h('div.task' + (x.n >= x.goal ? '.ok' : ''), null, x.n >= x.goal ? ic('check') : ic('star'), h('p', null, x.text), h('span.num', null, `${x.n}/${x.goal}`), bar(x.n / x.goal)))),
        h('h3', null, 'Next season'),
        sure ? h('div.sure', { role: 'group', 'aria-label': 'Confirm a new season' }, h('b', null, `Start season ${n.no}?`), h('p', null, 'You start again with an empty bakery at Willow Pond. Coins, upgrades and ducklings reset. Hats, stars and recipe levels stay.'),
            h('div.row', null, h('button.btn.plain', { 'data-k': 'stay', on: () => { modal.step = 0; draw('season'); } }, 'Not yet'), h('button.btn.red', { 'data-k': 'go', on: () => { closeModal(); act('season'); } }, 'Start fresh')))
          : h('div.season', null, h('div', null, h('p', null, n.can ? `Season ${n.no} is ready. ` : `Finish all ${n.total} bakeries to open season ${n.no}. ${n.done} done so far. `, `Treats sell for ${n.price}% more and building costs ${n.cost}% more than in season 1.`),
              h('p.win', null, st(n.stars), n.hats.map(x => h('span', null, ic('hat'), x)))),
            n.can ? h('button.btn.red', { 'data-k': 'season', on: () => { modal.step = 1; draw('stay'); } }, `Season ${n.no}`) : ''),
        g.recipes.length ? h('h3', null, 'Recipe levels, 5% more pay each') : '',
        h('div.recipes', null, g.recipes.map(r => h('div.recipe', null, icons[r.id] ? h('img', { src: icons[r.id], alt: '', draggable: 'false' }) : ic('stack'), h('div', null, h('h4', null, r.name), h('p.num', null, `Level ${r.level}, ${money(r.n)}/${money(r.goal)} sold`), bar((r.n - r.from) / (r.goal - r.from)))))),
      ].filter(Boolean);
    } });
  }

  function openHats() {
    openModal({ title: 'Hats', wallet: 'stars', tone: 'butter', width: 760, render: () => [h('div.hats', null, (data().hats || []).map(t => {
      const src = icons['hat_' + t.id], lock = !t.owned && t.season, can = !lock && (t.owned || (last.stars || 0) >= t.cost);
      return h(t.on ? 'div.hat.on' : 'div.hat', null,
        h('div.pic', null, src ? h('img', { src, alt: '', draggable: 'false' }) : ic('hat')), h('span', null, t.name),
        h('button.btn' + (t.owned ? '.teal' : ''), { 'data-k': t.id, 'aria-pressed': t.owned ? String(!!t.on) : null, 'aria-disabled': can ? null : 'true',
          'aria-label': t.on ? `Wearing ${t.name}` : t.owned ? `Wear ${t.name}` : lock ? `${t.name} comes with season ${t.season + 1}` : `Buy ${t.name} for ${t.cost} cookie stars`,
          on: () => { if (t.on) return; if (lock) return nope(t.id); if (act('wear', t.id)) { if (!t.owned) spend('stars', t.cost); draw(); } else nope(t.id); } },
          t.on ? [ic('check'), 'Wearing'] : t.owned ? 'Wear' : lock ? `Season ${t.season + 1}` : [ic('star'), h('span.num', null, String(t.cost))]));
    }))] });
  }

  function openMap() {
    openModal({ title: 'Pick a bakery', tone: 'teal', width: 860, render: () => {
      const L = data().levels || [];
      return [h('div.stops', null, L.map((v, n) => {
        const dk = Array.isArray(v.ducks) ? v.ducks.filter(Boolean).length : +v.ducks || 0, view = h('div.view', null, svg(VIEWS[v.i % VIEWS.length]));
        if (!v.open) view.append(Object.assign(h('div.lock'), {})), view.lastChild.append(ic('lock'));
        return h('div.stop' + (v.current ? '.here' : '') + (v.open ? '' : '.shut'), null, view, h('div', null,
          h('h4', null, v.name), h('p.blurb', null, v.blurb),
          v.open && h('div.meta', null, h('span.num', null, v.done && ic('check'), v.done ? 'All built' : `${v.built}/${v.total} built`), h('span.num', { role: 'group', 'aria-label': 'Ducklings found' }, ic('duck'), `${dk}/3`)),
          v.current ? h('p.state', null, 'You are here') : v.open ? h('button.btn.teal', { 'data-k': 'go' + v.i, 'aria-label': `Go to ${v.name}`, on: () => { closeModal(); act('travel', v.i); } }, 'Stroll over')
            : h('p.state', null, n ? `Finish ${L[n - 1].name} first` : 'Not open yet')));
      }))];
    } });
  }

  const statList = s => { s = s || {}; return h('dl.stats', null, [['Customers served', money(s.served)], ['Treats sold', money(s.sold)], ['Coins earned', money(s.earned)], ['Time baking', span(s.time)], ['Longest queue', money(s.bestQueue)], ['Best happy streak', money(s.bestStreak)], ['Geese caught', money(s.geese)]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd.num', null, v)))); };

  function openSettings() {
    const vol = (icon, label, key, fn, v0) => {
      const out = h('output.num'), r = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': `${label} volume`, 'data-k': key });
      const paint = () => { r.style.setProperty('--v', r.value + '%'); text(out, r.value === '0' ? 'Off' : r.value); };
      r.value = Math.round((v0 == null ? 1 : v0) * 100); paint();
      r.addEventListener('input', () => { paint(); act(fn, r.value / 100); });
      return h('div.vol', null, ic(icon), h('span', null, label), r, out);
    };
    openModal({ title: 'Settings', tone: 'cocoa', width: 560, render: () => {
      const d = data(), go = (s, k) => () => { modal.step = s; draw(k); };
      return [vol('note', 'Music', 'music', 'setMusic', d.music), vol('sound', 'Sounds', 'sfx', 'setSfx', d.sfx),
        h('h3', null, 'So far'), statList(d.stats),
        h('div.danger', null, modal.step ? h('div.sure', { role: 'group', 'aria-label': 'Confirm starting over' }, h('b', null, 'Erase everything?'), h('p', null, 'All bakeries, coins, hats and ducklings go. You cannot undo this.'),
          h('div.row', null, h('button.btn.plain', { 'data-k': 'keep', on: go(0, 'reset') }, 'Keep my bakery'), h('button.btn.red', { 'data-k': 'erase', on: () => { closeModal(); act('reset'); } }, 'Erase it all')))
          : h('button.btn.plain', { 'data-k': 'reset', on: go(1, 'keep') }, 'Start over'))];
    } });
  }

  function away(coins, minutes, cb, ad) {
    openModal({ title: 'Welcome back', tone: 'teal', width: 420, card: true, wait: true, done: cb, render: () => [
      h('p', null, `You were gone ${span((minutes || 0) * 60)}. The helpers kept baking. Nobody panicked.`),
      h('div.big.num', null, ic('coin'), money(coins)), h('div.row.mid', null, h('button.btn', { 'data-k': 'take', on: () => closeModal() }, 'Scoop it up'),
        ad && !modal.step && h('button.btn', { 'data-k': 'double', 'aria-label': 'Watch an ad to double it', on: () => act('watch', 'away', coins, ok => { if (ok) closeModal(); else if (modal) { modal.step = 1; draw('take'); } }) }, ic('video'), 'Watch ad, double it'))] });
  }
  function ending(stats, next) {
    openModal({ title: 'Every bakery is built', tone: 'straw', width: 560, card: true, wait: true, render: () => [
      h('div.art', null, ic('nap')), h('p', null, 'Four bakeries, one capybara, zero rushing. The town is full and so are you.'),
      statList(stats), h('div.row.mid', null, h('button.btn.red', { 'data-k': 'next', on: () => { closeModal(true); openGoals(); } }, `See season ${next}`), h('button.btn.plain', { 'data-k': 'stay', on: () => closeModal() }, 'Keep baking'))] });
  }

  // ---------- toasts, banner, floats ----------
  const queue = []; let live = 0;
  function toast(t) { queue.push(typeof t === 'string' ? { text: t } : t || {}); if (queue.length > 8) queue.shift(); pump(); }
  function pump() {
    while (root && queue.length && live < (innerWidth <= 700 || innerHeight <= 720 ? 1 : 2) && !modal && !titleOn && !(innerHeight <= 720 && $.banner && $.banner.isConnected)) {
      const t = queue.shift(), src = icons[t.icon]; live++;
      const n = h('div.toast' + (/^[a-z]+$/.test(t.kind || '') ? '.' + t.kind : ''), null,
        src ? h('img.ic', { src, alt: '' }) : (I[t.icon] || I[t.kind]) && Object.assign(h('div.ic'), {}), h('div', null, t.title && h('b', null, t.title), t.text && h('span', null, t.text)));
      const box = n.querySelector('div.ic'); if (box) box.append(ic(I[t.icon] ? t.icon : t.kind));
      $.toasts.append(n);
      setTimeout(() => { n.classList.add('out'); setTimeout(() => { n.remove(); live--; pump(); }, 220); }, queue.length > 2 ? 1700 : 3000);
    }
  }
  let held = false; // an ad has the screen: block every click and key
  function hold(on) { held = on; stopStick(); if ($.held) $.held.hidden = !on; }
  let banT = 0;
  function banner(txt, sub) {
    if (!root) return;
    clearTimeout(banT); if ($.banner) $.banner.remove();
    const n = $.banner = h('div.banner', { role: 'status' }, h('b', null, txt), sub && h('span', null, sub));
    root.insertBefore(n, veil); root.classList.add('has-banner');
    banT = setTimeout(() => { n.classList.add('out'); banT = setTimeout(() => { n.remove(); root.classList.remove('has-banner'); pump(); }, 320); }, 2400);
  }
  const pool = []; let pi = 0;
  function float(x, y, txt, kind) {
    if (!root) return;
    let n = pool[pi];
    if (!n) { n = pool[pi] = h('div.float', { 'aria-hidden': 'true' }); $.floats.append(n); }
    pi = (pi + 1) % 28;
    n.className = 'float' + (kind ? ' ' + kind : ''); text(n, txt);
    if (n._a) n._a.cancel();
    const at = (dy, s) => `translate(${Math.round(x)}px, ${Math.round(y + dy)}px) translate(-50%, -50%) scale(${s})`;
    n._a = n.animate(calm() ? [{ opacity: 1, transform: at(-20, 1) }, { opacity: 1, transform: at(-20, 1), offset: .7 }, { opacity: 0, transform: at(-20, 1) }]
      : [{ opacity: 0, transform: at(0, .5) }, { opacity: 1, transform: at(-22, 1.15), offset: .18 }, { opacity: 1, transform: at(-44, 1), offset: .65 }, { opacity: 0, transform: at(-64, .95) }], { duration: 950, easing: 'ease-out' });
  }

  // ---------- title ----------
  function buildTitle() {
    const tilt = [[-5, .02], [3, -.02], [-2, .03], [2, -.01], [-3, .02], [3, 0], [-2, .02], [3, -.01], [-3, .03], [5, 0]];
    const word = c => h('span.word.' + c, { 'aria-hidden': 'true' }, [...'Crumbybara'].map((ch, i) => h('span', { style: `--r:${tilt[i][0]}deg;--y:${tilt[i][1]}em` }, ch)));
    // The icing is an SVG fill: background-clip text drops whole letters in some Chromium builds.
    const front = word('front');
    [...front.children].forEach((n, i) => { const ch = n.textContent; n.innerHTML = `<i>${ch}</i><svg>${i ? '' : '<defs><linearGradient id="icing" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#ffe08a"/><stop offset=".5" stop-color="#ffc751"/><stop offset=".8" stop-color="#e98f3c"/></linearGradient><pattern id="glaze" width="1" height="1" patternContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#icing)"/><g fill="#fff8e2"><ellipse cx=".24" cy=".5" rx=".045" ry=".036"/><ellipse cx=".7" cy=".47" rx=".07" ry=".022"/><ellipse cx=".8" cy=".68" rx=".045" ry=".036"/><ellipse cx=".21" cy=".73" rx=".07" ry=".022"/></g></pattern></defs>'}<text y="0.93em">${ch}</text></svg>`; });
    $.play = h('button.play', { on: start }, 'Play');
    titleEl = h('div.title', { hidden: true }, h('h1.logo', { 'aria-label': 'Crumbybara' }, h('span.nap', { 'aria-hidden': 'true' }, ic('nap')), word('back'), front),
      h('div.start', null, $.play, h('p.how', null, matchMedia('(hover: none) and (pointer: coarse)').matches ? 'Drag anywhere to waddle about' : 'WASD, arrows or drag to waddle about')));
  }
  function start() { if (!titleOn) return; hideTitle(); act('play'); }
  function showTitle(hasSave) { titleOn = true; stopStick(); text($.play, hasSave ? 'Continue' : 'Play'); titleEl.hidden = false; hud.hidden = true; }
  function hideTitle() {
    if (titleEl.contains(document.activeElement)) document.activeElement.blur();
    titleOn = false; titleEl.hidden = true; hud.hidden = false; pump();
  }

  // ---------- floating stick ----------
  const R = 52; let pid = null, ox = 0, oy = 0, canvas;
  function stopStick() {
    if (pid != null && canvas) { try { canvas.releasePointerCapture(pid); } catch (e) { /* already gone */ } }
    pid = null; joystick.x = joystick.y = 0; if ($.stick) $.stick.hidden = true;
  }
  function bindStick() {
    canvas = document.getElementById('game'); if (!canvas) return;
    canvas.addEventListener('pointerdown', e => {
      if (pid != null || modal || titleOn || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      window.focus();
      pid = e.pointerId; ox = e.clientX; oy = e.clientY;
      try { canvas.setPointerCapture(pid); } catch (err) { /* synthetic pointer */ }
      $.stick.style.transform = `translate(${ox}px, ${oy}px)`; $.knob.style.transform = ''; $.stick.hidden = false;
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      if (e.pointerType === 'mouse' && e.buttons === 0) { stopStick(); return; }
      const dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
      const s = d < 6 ? 0 : k / R;
      joystick.x = dx * s; joystick.y = dy * s;
      $.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => { if (e.pointerId === pid) stopStick(); });
    window.addEventListener('blur', stopStick);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopStick(); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  function init(actions) {
    A = actions || {};
    if (root) return;
    buildHud(); buildTitle();
    $.floats = h('div'); $.knob = h('i'); $.stick = h('div.stick', { hidden: true, 'aria-hidden': 'true' }, $.knob);
    veil = h('div.veil', { hidden: true });
    let downOnVeil = false;
    veil.addEventListener('pointerdown', e => { downOnVeil = e.target === veil; });
    veil.addEventListener('click', e => { if (e.target === veil && downOnVeil) closeModal(); downOnVeil = false; });
    veil.addEventListener('keydown', e => e.stopPropagation()); // sliders keep their arrow keys
    root = h('div', { id: 'ui' }, $.stick, $.floats, hud, titleEl, veil, $.held = h('div.held', { hidden: true, role: 'status' }, 'One moment'));
    document.body.append(root);
    document.addEventListener('keydown', trap, true);
    for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
    bindStick();
  }

  return { init, sync, hold, toast, banner, float, away, ending, showTitle, hideTitle, joystick, money,
    get icons() { return icons; }, set icons(o) { Object.assign(icons, o); } };
})();
