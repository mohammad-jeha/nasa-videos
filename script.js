/* ============================================================
   My work in NASA International Schools – Jeddah

   1. The videos   one player, shared by the whole page. It sits on
                   whichever video you are looking at, so you never
                   hear two soundtracks at once.
   2. The paper    squares that draw the sound, plot a parabola,
                   and turn into pixels.
   3. Try it       a small piece of each lesson.
   ============================================================ */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 860px), (orientation: portrait) and (max-width: 1080px)');
  const touch = matchMedia('(hover: none)');
  const CELL = 32;

  /* volume: file 09 was recorded about 4 dB louder than the rest, so it plays a little softer */
  const VIDEOS = [
    { id: '01-volume-voyagers', title: 'Volume Voyagers', go: '#v01' },
    { id: '02-whos-next', title: 'Who’s next?', go: '#v02', wide: true },
    { id: '03-rain-stopped-the-bus', title: 'Rain stopped the bus. Not the learning.', go: '#v03', wide: true },
    { id: '04-math-race-qualifiers', title: 'Math Race: The Qualifiers', go: '#v04' },
    { id: '05-math-race-challengers', title: 'Math Race: The Challengers', go: '#v04' },
    { id: '06-math-race-final', title: 'Math Race: The Final', go: '#v04' },
    { id: '07-grade-8-coding-lab', title: 'Grade 8 Coding Lab', go: '#v07' },
    { id: '08-robotics-coding-club', title: 'Robotics & Coding Club', go: '#v08' },
    { id: '09-web-traffic-light', title: 'Web Traffic Light', go: '#v09', volume: .63 },
    { id: '10-hello-grade-6', title: 'Hi Grade 6!', go: '#v10' }
  ];
  const byId = Object.fromEntries(VIDEOS.map(v => [v.id, v]));
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /* ============================ 1. THE VIDEOS ============================ */

  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="m15 9.5 5 5m0-5-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  const root = document.createElement('div');
  root.className = 'player';
  root.innerHTML = `
    <video playsinline preload="auto"></video>
    <button class="ask" type="button" data-sound>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="waves" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>
      <span>${touch.matches ? 'Tap' : 'Click'} <i>anywhere </i>for sound</span>
    </button>
    <div class="bar">
      <button type="button" data-do="play"></button>
      <input class="seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Position in the video">
      <span class="time">0:00</span>
      <button type="button" data-do="mute"></button>
      <button type="button" data-do="full" aria-label="Full screen">${ICON.full}</button>
    </div>`;
  const video = $('video', root);
  const seek = $('.seek', root), time = $('.time', root);
  const btn = k => $(`[data-do="${k}"]`, root);
  const fab = $('.sound');

  const P = {
    id: null, dock: null, zone: null,
    want: true,        // the visitor wants sound (the default)
    blocked: false,    // the browser is holding the sound back until the first tap
    held: false,       // paused on purpose by the visitor
    resting: false,    // paused by us, because the video left the screen
    unlockedAt: 0, token: 0, places: {}
  };

  function paint() {
    const heard = P.want && !P.blocked, playing = !video.paused && !video.ended;
    root.classList.toggle('blocked', P.blocked && P.want);
    root.classList.toggle('playing', playing);
    btn('play').innerHTML = playing ? ICON.pause : ICON.play;
    btn('play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    btn('mute').innerHTML = heard ? ICON.on : ICON.off;
    btn('mute').setAttribute('aria-label', heard ? 'Turn sound off' : 'Turn sound on');
    fab.setAttribute('aria-pressed', heard);
    $('span', fab).textContent = heard ? 'Sound is on' : 'Sound is off';
  }

  /* Sound is tried first. If the browser refuses, the video still plays, silently, until the first tap or key. */
  async function play() {
    const mine = ++P.token;
    P.resting = false;
    video.muted = !P.want || P.blocked;
    try { await video.play(); }
    catch (err) {
      if (mine !== P.token || err.name !== 'NotAllowedError') return;
      if (!video.muted) {
        P.blocked = true;
        video.muted = true;
        try { await video.play(); } catch { /* a low-power phone: the first tap starts it */ }
      }
    }
    if (mine === P.token) paint();
  }

  function load(id, dock, zone, fresh = false) {
    if (P.id === id && P.dock === dock) { if (video.paused && !P.held) play(); return; }
    if (P.id) P.places[P.id] = video.ended ? 0 : video.currentTime;
    P.dock?.closest('[data-id]')?.classList.remove('live');
    root.classList.remove('on');
    dock.append(root);
    const host = dock.closest('[data-id]');
    host?.classList.add('live');
    host?.classList.remove('done');
    const same = P.id === id;
    Object.assign(P, { id, dock, zone, held: false });
    if (!same) {
      const from = fresh ? 0 : P.places[id] || 0;
      video.src = `assets/videos/${id}.mp4`;
      video.setAttribute('aria-label', byId[id].title);
      if (from > 1) video.addEventListener('loadedmetadata', () => { if (P.id === id && from < video.duration - 2) video.currentTime = from; }, { once: true });
    } else if (fresh || video.ended) video.currentTime = 0;
    video.volume = byId[id].volume ?? 1;
    if (same && video.readyState >= 2) root.classList.add('on');
    play();
  }

  function rest() {
    if (P.resting || video.paused) return;
    P.resting = true;
    P.token++;
    video.pause();
  }

  /* --- sound --- */
  function unlock() {
    if (!P.blocked || !P.want) return;
    P.blocked = false;
    P.unlockedAt = performance.now();
    video.muted = false;
    if (!P.held && !P.resting) play();
    paint();
  }
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    addEventListener(type, e => {
      if (type === 'keydown' && ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      unlock();
      $$('.loop').forEach(l => { if (l.paused && l.dataset.near === '1' && !calm.matches) l.play().catch(() => {}); });
    }, { capture: true, passive: true });
  }
  function toggleSound() {
    if (performance.now() - P.unlockedAt < 700) return;   // this same tap has just switched it on
    P.want = !P.want || P.blocked;
    P.blocked = false;
    video.muted = !P.want;
    if (P.want && video.paused && !P.held && !P.resting) play();
    paint();
  }
  $$('[data-sound]').concat($('.ask', root)).forEach(b => b.addEventListener('click', toggleSound));
  btn('mute').addEventListener('click', toggleSound);

  /* --- controls --- */
  let idle;
  function wake() { root.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => root.classList.add('idle'), 2600); }
  function toggle() { if (video.paused) { P.held = false; play(); } else { P.held = true; video.pause(); } }
  btn('play').addEventListener('click', () => { if (performance.now() - P.unlockedAt > 700) toggle(); });
  video.addEventListener('click', () => {
    if (performance.now() - P.unlockedAt < 700) return wake();
    if (touch.matches && root.classList.contains('idle')) return wake();
    toggle(); wake();
  });
  root.addEventListener('pointermove', wake, { passive: true });
  btn('full').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  });
  seek.addEventListener('input', () => { if (video.duration) video.currentTime = seek.value / 1000 * video.duration; });
  video.addEventListener('timeupdate', () => {
    const p = video.duration ? video.currentTime / video.duration : 0;
    seek.value = p * 1000; seek.style.setProperty('--p', `${p * 100}%`); time.textContent = clock(video.currentTime);
    seek.setAttribute('aria-valuetext', `${clock(video.currentTime)} of ${clock(video.duration || 0)}`);
  });
  video.addEventListener('playing', () => { root.classList.add('on'); paint(); wake(); });
  video.addEventListener('pause', paint);
  video.addEventListener('volumechange', paint);

  /* --- zones: the first page, then one zone for each chapter --- */
  const stage = $('.stage'), wall = $('.wall');
  const strips = $$('.strip');
  const hero = {
    name: 'hero', i: 0, ids: VIDEOS.map(v => v.id),
    get host() { return compact.matches ? stage : wall; },
    get dock() { return compact.matches ? $('.dock', stage) : $('.dock', strips[this.i]); }
  };
  const zones = $$('[data-zone]').map(el => {
    const frames = $$('.frame', el);
    return {
      name: el.id, el, frames, i: 0, ids: frames.map(f => f.dataset.id),
      get host() { return frames[this.i]; },
      get dock() { return $('.dock', frames[this.i]); }
    };
  });

  function openStrip(i, fresh) {
    hero.i = i;
    const strip = strips[i];
    strips.forEach((s, k) => s.classList.toggle('open', k === i));
    $$('.group').forEach(g => {
      if (g.contains(strip)) g.dataset.open = byId[hero.ids[i]].wide ? 'wide' : 'tall';
      else delete g.dataset.open;
    });
    stage.classList.toggle('landscape', !!byId[hero.ids[i]].wide);
    $('.stage-info').innerHTML = $('.strip-info', strip).innerHTML;
    $('.hero-foot a').hash = byId[hero.ids[i]].go;
    if (fresh !== null) load(hero.ids[i], hero.dock, hero, fresh);
  }
  strips.forEach((s, i) => $('.strip-hit', s).addEventListener('click', () => openStrip(i, false)));
  wall.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step || e.target.matches('input')) return;
    e.preventDefault();
    openStrip((hero.i + step + 10) % 10, false);
  });
  zones.forEach(z => z.frames.forEach((f, i) => $('.frame-hit', f).addEventListener('click', () => {
    z.i = i; load(f.dataset.id, $('.dock', f), z, f.classList.contains('done'));
  })));

  video.addEventListener('ended', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    P.places[P.id] = 0;
    if (P.zone === hero) return openStrip((hero.i + 1) % 10, true);
    const z = P.zone, frame = z.frames[z.i];
    frame.classList.add('done');
    if (sideBySide(z) && z.i < z.frames.length - 1) { z.i++; return load(z.ids[z.i], z.dock, z, true); }
    frame.classList.remove('live');
    root.classList.remove('on');
    root.remove();
    P.dock = null; P.id = null;
    paint(); tidyLoops();
  });

  const sideBySide = z => z.frames.length > 1 && Math.abs(z.frames[0].getBoundingClientRect().top - z.frames[1].getBoundingClientRect().top) < 4;
  function seen(el) {
    const r = el.getBoundingClientRect(), vh = innerHeight;
    const shown = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    return { part: r.height ? shown / Math.min(r.height, vh) : 0, off: Math.abs((r.top + r.bottom) / 2 - vh / 2) };
  }

  /* Which video is the visitor looking at? */
  function look() {
    if (document.fullscreenElement || document.hidden) return;
    const here = P.dock ? seen(P.zone === hero ? hero.host : P.dock.closest('.frame')) : { part: 0 };
    let best = null;
    const offer = (zone, i, host) => { const s = seen(host); if (s.part >= .55 && (!best || s.off < best.off)) best = { zone, i, off: s.off, host }; };
    offer(hero, hero.i, hero.host);
    for (const z of zones) {
      if (z.frames.length > 1 && !sideBySide(z)) z.frames.forEach((f, i) => offer(z, i, f));
      else offer(z, z.i, z.host);
    }
    if (!best || (P.dock && here.part >= .8 && best.zone === P.zone && best.i === P.zone.i)) {
      if (here.part >= .55) { if (P.resting) play(); }
      else if (here.part < .25) rest();
      return;
    }
    const z = best.zone;
    if (z !== hero && best.host.classList.contains('done')) { if (here.part < .25) rest(); return; }
    if (P.zone === z && P.dock && z.i === best.i) { if (P.resting) play(); return; }
    z.i = best.i;
    load(z.ids[z.i], z.dock, z);
    tidyLoops();
  }
  let looking;
  const lookSoon = () => { clearTimeout(looking); looking = setTimeout(look, 130); };
  addEventListener('scroll', lookSoon, { passive: true });
  addEventListener('resize', lookSoon);
  compact.addEventListener('change', () => { if (P.zone === hero) load(hero.ids[hero.i], hero.dock, hero); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else if (P.resting) look(); });

  /* the silent moving previews run only while they are on screen */
  const near = new IntersectionObserver(list => {
    for (const { target, isIntersecting } of list) target.dataset.near = isIntersecting ? '1' : '0';
    tidyLoops();
  }, { rootMargin: '120px' });
  function tidyLoops() {
    for (const l of $$('.loop')) {
      const covered = l.closest('.frame.live') && root.classList.contains('on');
      if (l.dataset.near === '1' && !covered && !calm.matches) { if (l.paused) l.play().catch(() => {}); }
      else if (!l.paused) l.pause();
    }
  }
  video.addEventListener('playing', tidyLoops);
  $$('.loop').forEach(l => { l.muted = true; near.observe(l); });

  /* ============================ 2. THE PAPER ============================ */

  function fit(canvas) {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    return { c, w: r.width, h: r.height, top: r.top, left: r.left };
  }

  /* the real soundtrack, measured in advance (assets/data/soundwaves.js) */
  const waves = window.SOUNDWAVES || {}, BANDS = 16;
  const level = new Float32Array(BANDS);
  function listen() {
    const data = waves[P.id], on = data && !video.paused;
    const at = Math.floor(video.currentTime * 12) * BANDS;
    let sum = 0;
    for (let b = 0; b < BANDS; b++) {
      const code = on ? data.charCodeAt(at + b) : NaN;
      const v = code >= 97 ? (code - 87) / 35 : code >= 48 ? (code - 48) / 35 : 0;
      level[b] += (v - level[b]) * (v > level[b] ? .55 : .16);
      sum += level[b];
    }
    return sum / BANDS;
  }
  const bandAt = x => { const p = x * (BANDS - 1), i = Math.floor(p), f = p - i; return level[i] * (1 - f) + level[Math.min(i + 1, BANDS - 1)] * f; };

  function drawEq(canvas) {
    const { c, w, h } = fit(canvas);
    c.clearRect(0, 0, w, h);
    if (h < 20) return;
    const n = BANDS, s = w / n, rows = Math.floor(h / s);
    for (let i = 0; i < n; i++) {
      const up = Math.round(level[i] * rows * .96);
      for (let r = 0; r < rows; r++) {
        c.fillStyle = r < up - 1 ? '#3f6bff' : r === up - 1 ? '#ffc527' : 'rgb(255 255 255 / .06)';
        c.fillRect(i * s + 1, h - (r + 1) * s + 1, s - 2, s - 2);
      }
    }
  }
  /* big bars on the page's own squares, beside the video being watched */
  function drawChart(zone) {
    const canvas = $('.chart', zone.el), frame = zone.frames[zone.i], dark = !!zone.el.closest('.ict');
    const y0 = frame.getBoundingClientRect().top - zone.el.getBoundingClientRect().top;
    canvas.style.cssText = `top:${y0}px;height:${frame.offsetHeight}px;bottom:auto`;
    const { c, w, h, top } = fit(canvas);
    c.clearRect(0, 0, w, h);
    const base = zone.el.closest('.subject').getBoundingClientRect().top;
    const words = $('.duo .words', zone.el)?.getBoundingClientRect(), toy = $('.duo .toy', zone.el)?.getBoundingClientRect();
    const oy = -((top - base) % CELL + CELL) % CELL;
    const cols = Math.ceil(w / CELL), rows = Math.floor((h - oy) / CELL);
    for (let x = 0; x < cols; x++) {
      const up = Math.round(bandAt((x + .5) / cols) * rows * .9);
      for (let r = 0; r < up; r++) {
        const px = x * CELL, py = oy + (rows - 1 - r) * CELL;
        /* keep the text beside the video easy to read */
        const quiet = words && px + CELL > words.left && px < words.right && py + top + CELL > words.top && py + top < toy.top;
        const tip = r === up - 1 && !quiet;
        c.globalAlpha = quiet ? (dark ? .28 : .5) : 1;
        if (dark) {
          c.fillStyle = tip ? '#ffc527' : '#26389c';
          c.beginPath(); c.arc(px + CELL / 2, py + CELL / 2, tip ? 7 : 6, 0, 7); c.fill();
        } else {
          c.fillStyle = tip ? '#ffdf86' : '#dce6ff';
          c.fillRect(px + 1, py + 1, CELL - 1, CELL - 1);
        }
      }
    }
    c.globalAlpha = 1;
  }
  const cells = $('.hero-cells'), warm = new Map();
  $('.hero').addEventListener('pointermove', e => {
    const r = cells.getBoundingClientRect();
    warm.set(`${Math.floor((e.clientX - r.left) / CELL)},${Math.floor((e.clientY - r.top) / CELL)}`, 1);
  }, { passive: true });
  function drawHero() {
    const { c, w, h, top } = fit(cells);
    c.clearRect(0, 0, w, h);
    const floor = Math.round((hero.host.getBoundingClientRect().top - top) / CELL), cols = Math.ceil(w / CELL);
    for (let x = 0; x < cols; x++) {
      const up = Math.round(bandAt((x + .5) / cols) * floor * .95);
      for (let r = 0; r < up; r++) {
        c.fillStyle = r === up - 1 ? 'rgb(255 255 255 / .2)' : 'rgb(255 255 255 / .075)';
        c.fillRect(x * CELL + 1, (floor - 1 - r) * CELL + 1, CELL - 1, CELL - 1);
      }
    }
    for (const [k, a] of warm) {
      const [x, y] = k.split(',');
      c.fillStyle = `rgb(255 197 39 / ${a * .55})`;
      c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 1, CELL - 1);
      a < .04 ? warm.delete(k) : warm.set(k, a * .9);
    }
  }

  /* a parabola that follows the pointer, plotted one square at a time */
  const plot = $('.plot'), plotCanvas = $('.plot-canvas'), equation = $('.plot-eq output');
  if (touch.matches) $('.plot-eq span').textContent = 'Drag across the grid. The parabola follows you.';
  const V = { h: 3, k: -3, a: .25, cells: new Map(), busy: 0 };
  let origin = { x: 0, y: 0 };
  plot.addEventListener('pointermove', e => {
    const r = plot.getBoundingClientRect();
    V.h = Math.round((e.clientX - r.left) / CELL - origin.x);
    V.k = Math.round(origin.y - (e.clientY - r.top) / CELL);
    V.busy = performance.now();
  }, { passive: true });
  function drawPlot(now) {
    const { c, w, h, top, left } = fit(plotCanvas);
    c.clearRect(0, 0, w, h);
    const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL), narrow = w < 900;
    origin = { x: Math.floor(cols * (narrow ? .5 : .72)), y: Math.floor(rows * (narrow ? .82 : .56)) };
    if (now - V.busy > 3500 && !calm.matches) {
      V.h = Math.round(Math.sin(now / 2600) * (narrow ? 3 : 6));
      V.k = Math.round(Math.cos(now / 3700) * (narrow ? 1 : 4));
    }
    const a = V.a = V.k > 0 ? -.25 : .25;
    const sign = n => n < 0 ? `+ ${-n}` : `− ${n}`;
    const text = `y = ${a < 0 ? '−' : ''}0.25${V.h ? `(x ${sign(V.h)})²` : 'x²'}${V.k ? (V.k > 0 ? ` + ${V.k}` : ` − ${-V.k}`) : ''}`;
    if (equation.textContent !== text) equation.textContent = text;
    const want = new Set();
    for (let x = -origin.x - 1; x < cols - origin.x; x++) {
      const f = t => a * (t - V.h) ** 2 + V.k;
      let lo = Math.round(Math.min(f(x - .5), f(x + .5))), hi = Math.round(Math.max(f(x - .5), f(x + .5)));
      if (a > 0 && hi > lo) lo++; else if (a < 0 && hi > lo) hi--;
      if (x === V.h) lo = hi = V.k;
      for (let y = Math.max(lo, -rows); y <= Math.min(hi, rows); y++) want.add(`${x + origin.x},${origin.y - y}`);
    }
    for (const k of want) V.cells.set(k, Math.min(1, (V.cells.get(k) || 0) + .2));
    const copy = [$('.plot h2'), $('.plot-copy > p'), ...$$('.plot-eq > *')].map(el => el.getBoundingClientRect());
    const vertex = `${V.h + origin.x},${origin.y - V.k}`;
    c.strokeStyle = '#8fa5e6'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, (origin.y + .5) * CELL); c.lineTo(w, (origin.y + .5) * CELL);
    c.moveTo((origin.x + .5) * CELL, 0); c.lineTo((origin.x + .5) * CELL, h); c.stroke();
    for (const [k, v] of V.cells) {
      const [x, y] = k.split(',').map(Number), px = x * CELL, py = y * CELL;
      const under = copy.some(r => px + left + CELL > r.left - 8 && px + left < r.right + 8 && py + top + CELL > r.top - 6 && py + top < r.bottom + 6);
      c.globalAlpha = v * (under ? .13 : 1);
      c.fillStyle = k === vertex ? '#ff4b37' : '#1747db';
      c.fillRect(px + 1, py + 1, CELL - 1, CELL - 1);
      if (!want.has(k)) v < .05 ? V.cells.delete(k) : V.cells.set(k, v * .86);
    }
    c.globalAlpha = 1;
  }

  /* squared paper becomes pixels */
  function drawDissolve() {
    const { c, w, h } = fit($('.dissolve'));
    const cols = Math.ceil(w / CELL), rows = Math.round(h / CELL);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#f3f6ff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d8e2fb';
    for (let x = 0; x <= cols; x++) c.fillRect(x * CELL, 0, 1, h);
    for (let y = 0; y <= rows; y++) c.fillRect(0, y * CELL, w, 1);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const p = (y + .6) / rows, t = p * p * (3 - 2 * p), r = rnd(), s = rnd();
      if (r > t * 1.06) continue;
      const spark = s < .05 && p < .85;
      c.fillStyle = spark ? (s < .025 ? '#1747db' : '#ffc527') : '#080f2e';
      c.fillRect(x * CELL, y * CELL, CELL + .5, CELL + .5);
      if (!spark) { c.fillStyle = '#1a2560'; c.beginPath(); c.arc(x * CELL + 16, y * CELL + 16, 2.4, 0, 7); c.fill(); }
    }
  }

  /* 5 × 5 letters, for the light wall and for the LEGO hub */
  const FONT = {};
  `A .##.|#..#|####|#..#|#..#
B ###.|#..#|###.|#..#|###.
C .###|#...|#...|#...|.###
D ###.|#..#|#..#|#..#|###.
E ####|#...|###.|#...|####
F ####|#...|###.|#...|#...
G .###|#...|#.##|#..#|.###
H #..#|#..#|####|#..#|#..#
I ###|.#.|.#.|.#.|###
J ..##|...#|...#|#..#|.##.
K #..#|#.#.|##..|#.#.|#..#
L #...|#...|#...|#...|####
M #...#|##.##|#.#.#|#...#|#...#
N #...#|##..#|#.#.#|#..##|#...#
O .##.|#..#|#..#|#..#|.##.
P ###.|#..#|###.|#...|#...
Q .##.|#..#|#..#|.##.|...#
R ###.|#..#|###.|#.#.|#..#
S .###|#...|.##.|...#|###.
T #####|..#..|..#..|..#..|..#..
U #..#|#..#|#..#|#..#|.##.
V #...#|#...#|.#.#.|.#.#.|..#..
W #...#|#...#|#.#.#|##.##|#...#
X #..#|#..#|.##.|#..#|#..#
Y #...#|.#.#.|..#..|..#..|..#..
Z ####|..#.|.#..|#...|####
0 .##.|#..#|#..#|#..#|.##.
1 .#.|##.|.#.|.#.|###
2 ###.|...#|.##.|#...|####
3 ###.|...#|.##.|...#|###.
4 ..##|.#.#|#..#|####|...#
5 ####|#...|###.|...#|###.
6 .##.|#...|###.|#..#|.##.
7 ####|...#|..#.|.#..|.#..
8 .##.|#..#|.##.|#..#|.##.
9 .##.|#..#|.###|...#|.##.
! #|#|#|.|#
? ###.|...#|.##.|....|.#..
. .|.|.|.|#
, ..|..|..|.#|#.
: .|#|.|#|.
' #|#|.|.|.
- ...|...|###|...|...
+ ...|.#.|###|.#.|...
= ...|###|...|###|...
( .#|#.|#.|#.|.#
) #.|.#|.#|.#|#.
& .#..|#.#.|.#..|#.#.|.#.#`.split('\n').forEach(l => { FONT[l[0]] = l.slice(2).split('|'); });
  function ticker(text) {            // one string per row, scrolling left
    const rows = ['', '', '', '', ''];
    for (const ch of text.toUpperCase()) {
      const g = ch === ' ' ? ['..', '..', '..', '..', '..'] : FONT[ch];
      if (g) g.forEach((r, i) => { rows[i] += r + '.'; });
    }
    return rows;
  }

  const leds = $('.leds'), sign = ticker('PYTHON + ROBOTS + ARDUINO + LEGO SPIKE + LIGHT + '), touchLed = new Map();
  $('.ict').addEventListener('pointermove', e => {
    const r = leds.getBoundingClientRect();
    if (e.clientY < r.bottom && e.clientY > r.top) {
      const x = Math.floor((e.clientX - r.left) / CELL), y = Math.floor((e.clientY - r.top) / CELL);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) touchLed.set(`${x + i},${y + j}`, i || j ? .5 : 1);
    }
  }, { passive: true });
  function drawLeds(now) {
    const { c, w, h } = fit(leds);
    c.clearRect(0, 0, w, h);
    const cols = Math.ceil(w / CELL), rows = Math.round(h / CELL), y0 = Math.floor((rows - 5) / 2), len = sign[0].length;
    const shift = calm.matches ? 0 : Math.floor(now / 150);
    for (let y = 0; y < 5; y++) for (let x = 0; x < cols; x++) {
      if (sign[y][(x + shift) % len] !== '#') continue;
      const px = x * CELL + 16, py = (y + y0) * CELL + 16;
      c.fillStyle = 'rgb(255 197 39 / .16)'; c.beginPath(); c.arc(px, py, 15.5, 0, 7); c.fill();
      c.fillStyle = '#ffc527'; c.beginPath(); c.arc(px, py, 10.5, 0, 7); c.fill();
    }
    for (const [k, a] of touchLed) {
      const [x, y] = k.split(',');
      c.fillStyle = `rgb(255 75 55 / ${a})`; c.beginPath(); c.arc(x * CELL + 16, y * CELL + 16, 10.5, 0, 7); c.fill();
      a < .05 ? touchLed.delete(k) : touchLed.set(k, a * .9);
    }
  }

  /* one clock for everything that moves, about 30 times a second, and only for what is on screen */
  const onScreen = new Set();
  const eyes = new IntersectionObserver(list => list.forEach(e => e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)), { rootMargin: '60px' });
  [$('.hero'), plot, leds].forEach(el => eyes.observe(el));
  let last = 0, lastZone = null;
  function tick(now) {
    requestAnimationFrame(tick);
    if (now - last < 31 || document.hidden) return;
    last = now;
    listen();
    fab.classList.toggle('small', !onScreen.has($('.hero')));
    if (onScreen.has($('.hero'))) {
      drawHero();
      const eq = compact.matches ? $('.eq', stage) : $('.eq', strips[hero.i]);
      if (eq?.offsetParent) drawEq(eq);
    }
    if (onScreen.has(plot)) drawPlot(now);
    if (onScreen.has(leds)) drawLeds(now);
    if (P.zone?.el) {
      if (lastZone && lastZone !== P.zone) { const k = $('.chart', lastZone.el); k.getContext('2d').clearRect(0, 0, k.width, k.height); }
      lastZone = P.zone; drawChart(P.zone);
    }
  }

  /* ============================ 3. TRY IT ============================ */

  const range = n => [...Array(n).keys()];
  /* Fisher–Yates: every order is equally likely, so the samples below are fair */
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }

  /* 1. unit cubes filling a box, layer by layer */
  (() => {
    const toy = $('#toy-cubes'), canvas = $('.cubes', toy), say = $('.answer', toy), size = {};
    const COLORS = ['#ff4b37', '#ffc527', '#15a862', '#2f66ff', '#9b3a95'];
    const shade = (hex, f) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).join(' ')})`;
    let shown = 0, raf;
    function draw() {
      const { c, w, h } = fit(canvas), { l, w: d, h: t } = size, cos = .866;
      const s = Math.min((w - 24) / ((l + d) * cos), (h - 24) / ((l + d) * .5 + t));
      const ox = w / 2 - (l - d) * cos * s / 2, oy = h / 2 - ((l + d) * .5 - t) * s / 2;
      const p = (x, y, z) => [ox + (x - y) * cos * s, oy + (x + y) * .5 * s - z * s];
      const face = (pts, fill) => { c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...p(...q))); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); };
      c.clearRect(0, 0, w, h); c.lineJoin = 'round';
      c.strokeStyle = '#9fb2ea'; c.lineWidth = 1.5;
      const line = (...q) => { c.beginPath(); q.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](...p(...v))); c.stroke(); };
      line([0, 0, t], [0, 0, 0], [l, 0, 0]); line([0, 0, 0], [0, d, 0]);
      c.strokeStyle = '#0b1540'; c.lineWidth = 1.25;
      let n = 0;
      for (let z = 0; z < t; z++) for (let x = 0; x < l; x++) for (let y = 0; y < d; y++) {
        if (n++ >= shown) continue;
        const k = COLORS[z];
        face([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], k);
        face([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], shade(k, .78));
        face([[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]], shade(k, .6));
      }
      c.strokeStyle = '#0b1540'; c.lineWidth = 2.5;
      line([0, 0, t], [l, 0, t], [l, 0, 0], [l, d, 0], [0, d, 0], [0, d, t], [0, 0, t]);
      line([l, 0, t], [l, d, t], [l, d, 0]); line([l, d, t], [0, d, t]);
    }
    function fill() {
      const total = size.l * size.w * size.h, t0 = performance.now(), span = calm.matches ? 0 : 350 + total * 14;
      cancelAnimationFrame(raf); shown = 0;
      say.innerHTML = `${size.l} × ${size.w} × ${size.h} = …`;
      (function step(now) {
        shown = span ? Math.min(total, Math.floor(((now || t0) - t0) / span * total)) : total;
        draw();
        if (shown < total) raf = requestAnimationFrame(step);
        else say.innerHTML = `${size.l} × ${size.w} × ${size.h} = <b>${total}</b> cube${total === 1 ? "" : "s"}`;
      })();
    }
    const inputs = $$('input', toy);
    const read = () => inputs.forEach(i => { size[i.dataset.k] = +i.value; $('output', i.parentNode).textContent = i.value; });
    inputs.forEach(i => i.addEventListener('input', () => { read(); fill(); }));
    read();
    new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { o.disconnect(); fill(); } }, { threshold: .4 }).observe(canvas);
    addEventListener('resize', draw);
  })();

  /* 2. the wheel */
  (() => {
    const toy = $('#toy-wheel'), wheel = $('.wheel', toy), hub = $('.wheel-hub', toy), say = $('.answer', toy), c = wheel.getContext('2d');
    const COLORS = ['#1747db', '#ffc527', '#cf2f1c', '#0b8a4e', '#8f2f87'], step = Math.PI / 5;
    let turn = 0;
    function draw() {
      c.clearRect(0, 0, 680, 680); c.save(); c.translate(340, 340);
      for (let i = 0; i < 10; i++) {
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 330, i * step, (i + 1) * step); c.closePath();
        c.fillStyle = COLORS[i % 5]; c.fill(); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
        c.save(); c.rotate((i + .5) * step); c.translate(242, 0); c.fillStyle = i % 5 === 1 ? '#0b1540' : '#fff';
        c.font = '900 82px Anybody, "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.rotate(Math.PI / 2); c.fillText(i + 1, 0, 4); c.restore();
      }
      c.beginPath(); c.arc(0, 0, 332, 0, 7); c.lineWidth = 12; c.strokeStyle = '#0b1540'; c.stroke(); c.restore();
    }
    draw(); document.fonts?.ready.then(draw);
    hub.addEventListener('click', () => {
      const i = Math.floor(Math.random() * 10), wobble = (Math.random() - .5) * 24;
      turn += 360 * 5 + ((-(i + .5) * 36 - turn) % 360 + 360) % 360 + wobble - (toy.wobble || 0);
      toy.wobble = wobble;
      wheel.style.transform = `rotate(${turn}deg)`;
      hub.disabled = true; say.textContent = 'Who’s next?';
      setTimeout(() => {
        hub.disabled = false;
        say.innerHTML = `Number ${i + 1}: ${VIDEOS[i].title} <br><a href="${VIDEOS[i].go}">Go and watch it</a>`;
      }, calm.matches ? 50 : 4250);
    });
  })();

  /* 3. parameter or statistic? */
  (() => {
    const toy = $('#toy-sample'), box = $('.people', toy), input = $('input', toy), out = $('output', toy), say = $('.answer', toy), canvas = $('.dotplot', toy);
    const yes = shuffle(range(100).map(i => i < 70)), results = [];
    box.innerHTML = '<i></i>'.repeat(100);
    const dots = $$('i', box);
    function draw() {
      const { c, w, h } = fit(canvas), base = h - 24, bins = range(21).map(() => 0), s = w / 21;
      results.forEach(r => bins[Math.round(r / 5)]++);
      const tall = Math.max(...bins, 1), step = Math.min(s - 2, (base - 6) / tall);
      c.clearRect(0, 0, w, h);
      c.fillStyle = '#ffe7a3'; c.fillRect(14 * s, 0, s, base);
      bins.forEach((n, b) => { for (let k = 0; k < n; k++) { c.fillStyle = '#1747db'; c.fillRect(b * s + 1.5, base - (k + 1) * step, s - 3, Math.max(1, step - 1.5)); } });
      c.fillStyle = '#0b1540'; c.fillRect(0, base, w, 2);
      c.font = '600 14px "Atkinson Hyperlegible Next", sans-serif'; c.textBaseline = 'bottom';
      [0, 25, 50, 70, 100].forEach(v => { c.textAlign = v === 0 ? 'left' : v === 100 ? 'right' : 'center'; c.fillText(v + '%', v === 0 ? 0 : v === 100 ? w : (v / 5 + .5) * s, h); });
    }
    function sample(n) {
      const who = shuffle(range(100)).slice(0, n), r = who.filter(i => yes[i]).length / n * 100;
      results.push(r);
      return { who, r: Math.round(r) };
    }
    $$('button', toy).forEach(b => b.addEventListener('click', () => {
      const n = +input.value, many = +b.dataset.n;
      let got; for (let i = 0; i < many; i++) got = sample(n);
      dots.forEach((d, i) => { d.className = got.who.includes(i) ? (yes[i] ? 'in yes' : 'in') : ''; });
      const mean = Math.round(results.reduce((a, v) => a + v, 0) / results.length);
      say.innerHTML = many === 1
        ? `This sample says <b>${got.r}%</b>. That is a statistic. The whole group is 70%, the parameter.`
        : `${results.length} samples so far. They land all over the place, yet their average is <b>${mean}%</b>.`;
      draw();
    }));
    input.addEventListener('input', () => { out.textContent = input.value; results.length = 0; dots.forEach(d => { d.className = ''; }); draw(); });
    draw(); document.fonts?.ready.then(draw); addEventListener('resize', draw);
  })();

  /* 4 to 6. the race */
  (() => {
    const toy = $('#toy-race'), q = $('.race-q', toy), a = $('.race-a', toy), bar = $('.race-clock i', toy), say = $('.answer', toy);
    const TIME = 20000;
    let right, score = 0, ends = 0, running = false, first = true, pause = 0;
    function ask() {
      let x = 2 + Math.floor(Math.random() * 11), y = 2 + Math.floor(Math.random() * 11), text;
      if (first) { x = 7; y = 8; }
      if (!first && Math.random() < .35) { text = `${x * y} ÷ ${y}`; right = x; } else { text = `${x} × ${y}`; right = x * y; }
      first = false;
      const near = [right + y, right - y, right + 1, right - 1, right + 10, right - 2, right + 2].filter(n => n > 0 && n !== right);
      const wrong = shuffle([...new Set(near)]).slice(0, 3);
      q.innerHTML = `${text} = <b>?</b>`;
      a.innerHTML = shuffle([right, ...wrong]).map(n => `<button type="button">${n}</button>`).join('');
    }
    function run(now) {
      if (!running) return;
      const left = Math.max(0, ends - now);
      bar.style.transform = `scaleX(${left / TIME})`;
      if (left) return requestAnimationFrame(run);
      running = false; pause = now + 900;
      say.innerHTML = `Time! You solved <b>${score}</b>. ${score >= 12 ? 'You belong in the final.' : score >= 6 ? 'You qualify for round 2.' : 'Warm-up done. Race again?'} Tap a right answer to restart.`;
      bar.style.transform = 'scaleX(1)'; score = 0;
    }
    a.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || performance.now() < pause) return;
      if (+b.textContent !== right) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
      if (!running) { running = true; score = 0; ends = performance.now() + TIME; requestAnimationFrame(run); }
      score++; say.innerHTML = `<b>${score}</b> solved. Keep going!`; ask();
    });
    ask();
  })();

  /* 7. if average >= 50 */
  (() => {
    const toy = $('#toy-python'), input = $('input', toy), con = $('.console', toy);
    function run() {
      const n = +input.value, pass = n >= 50;
      $('output', toy).textContent = n; $('.code b', toy).textContent = n;
      $$('[data-line]', toy).forEach(l => l.classList.toggle('run', (pass ? ['if', 'pass'] : ['else', 'fail']).includes(l.dataset.line)));
      con.textContent = pass ? 'Mashallah, you passed!' : 'Hard Luck, try again!';
      con.className = `console ${pass ? 'pass' : 'fail'}`;
    }
    input.addEventListener('input', run); run();
  })();

  /* 8. wait until sensor B sees black */
  (() => {
    const toy = $('#toy-robot'), mat = $('.mat', toy), bot = $('.bot', toy), tape = $('.tape', toy), eye = $('.eye', toy), go = $('.btn', toy), say = $('.answer', toy);
    const speed = $('[data-k="speed"]', toy), line = $('[data-k="line"]', toy);
    let x = 0, raf, before = null;
    const put = () => { bot.style.transform = `translateX(${x}px)`; };
    function reset() { cancelAnimationFrame(raf); x = 0; put(); eye.setAttribute('fill', '#ff4b37'); go.textContent = 'Start moving'; go.disabled = false; }
    speed.addEventListener('input', () => { $('output', speed.parentNode).textContent = `${speed.value}%`; reset(); });
    line.addEventListener('input', () => { tape.style.left = `${line.value}%`; before = null; reset(); });
    go.addEventListener('click', () => {
      if (x) reset();
      go.disabled = true; say.textContent = 'Moving. Sensor B is looking for black.';
      const stop = mat.clientWidth * line.value / 100 - 12 - 82, rate = mat.clientWidth * speed.value / 100 * .55, t0 = performance.now();
      (function step(now) {
        x = Math.min(stop, ((now || t0) - t0) / 1000 * rate); put();
        if (x < stop) { raf = requestAnimationFrame(step); return; }
        const t = (stop / rate).toFixed(1);
        eye.setAttribute('fill', '#1fd873'); go.disabled = false; go.textContent = 'Run it again';
        say.innerHTML = before && before !== t
          ? `Stopped in <b>${t}</b> seconds. New speed, new time, but exactly the same place.`
          : `Stopped on the line in <b>${t}</b> seconds. Now change the speed. Will it stop somewhere else?`;
        before = t;
      })();
    });
  })();

  /* 9. the traffic light */
  (() => {
    const toy = $('#toy-lights'), lamps = $$('.lights button', toy), say = $('.answer', toy);
    let timer;
    const set = on => lamps.forEach((b, i) => b.setAttribute('aria-pressed', !!on[i]));
    const stop = () => clearInterval(timer);
    lamps.forEach(b => b.addEventListener('click', () => {
      stop(); const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); say.textContent = `${b.textContent} is ${on ? 'on' : 'off'}.`;
    }));
    const SHOW = {
      on() { set([1, 1, 1]); say.textContent = 'All three are on.'; },
      off() { set([0, 0, 0]); say.textContent = 'All off.'; },
      cycle() {
        const steps = [[0, 0, 1, 'Green: go.'], [0, 1, 0, 'Yellow: get ready to stop.'], [1, 0, 0, 'Red: stop.']]; let i = 0;
        const next = () => { const s = steps[i++ % 3]; set(s); say.textContent = s[3]; };
        next(); timer = setInterval(next, 1300);
      },
      party() {
        let i = 0; say.textContent = 'Party mode!';
        const next = () => { set(i < 9 ? [i % 3 === 0, i % 3 === 1, i % 3 === 2] : i % 2 ? [1, 1, 1] : [0, 0, 0]); i = (i + 1) % 13; };
        next(); timer = setInterval(next, calm.matches ? 900 : 340);
      }
    };
    $$('[data-show]', toy).forEach(b => b.addEventListener('click', () => { stop(); SHOW[b.dataset.show](); }));
  })();

  /* 10. light_matrix.write() */
  (() => {
    const toy = $('#toy-matrix'), box = $('.matrix', toy), input = $('input', toy), say = $('.answer', toy);
    box.innerHTML = '<i></i>'.repeat(25);
    const px = $$('i', box);
    let rows, at = 0, seenIt = false;
    function write() {
      rows = ticker(`${input.value}   `); rows = rows.map(r => '.....' + r); at = 0;
      const odd = [...input.value.toUpperCase()].some(ch => ch !== ' ' && !FONT[ch]);
      say.textContent = odd ? 'This little hub only knows English letters and numbers.' : 'Try the name of your school.';
    }
    input.addEventListener('input', write); write();
    new IntersectionObserver(l => { seenIt = l[0].isIntersecting; }).observe(box);
    setInterval(() => {
      if (!seenIt || document.hidden) return;
      const len = rows[0].length;
      px.forEach((p, i) => p.classList.toggle('lit', rows[Math.floor(i / 5)][(at + i % 5) % len] === '#'));
      at = (at + 1) % len;
    }, 150);
  })();

  /* ============================ BEGIN ============================ */

  drawDissolve();
  addEventListener('resize', drawDissolve);
  openStrip(0, null);
  paint();
  look();
  requestAnimationFrame(tick);
})();
