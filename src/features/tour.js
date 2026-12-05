// features/tour.js — 导览 · جولة (wave 4, TOUR). A guided tour of every hotspot: six cultures in PLAN order, then 集市,
// then 路上 (traffic feature hotspots, only when content/traffic.js is registered). Per stop: fly (cam.flyToRegion on a
// chapter change, cam.focus via ui.openCard) → open the card → read (6–10 s by text length; music cards wait for
// music.onCultureEnd or 20 s) → next. `?tourfast` = 0.5 s per stop (tests), `?tour` = start right after the intro.
// Regions: current + next stop's region pinned (≤ 2 pins, PLAN §15.10), the next one pre-warmed with regions.ensure.
// Any tap/drag in the world or closing the card pauses; another mode (ceremony, traveller, compare) stops it.
// Camera: public rig API only (flyToRegion, home, focus through ui.openCard). No per-frame allocations.
import { REGIONS, REGION_ORDER, MARKET, MARKET_ID, PALETTE } from '../contracts.js';
import { STR } from '../i18n.js';

const READ_MIN = 6, READ_MAX = 10, MUSIC_MAX = 20, FAST = 0.5, ENSURE_MAX = 20000;
const SKIP_KEYS = { market: { stub1: 1, stub2: 1 } }; // contract-proof stub region cards, not part of the world
const TRAFFIC = 'traffic';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const short = (zh) => (zh && zh.length > 1 && zh.endsWith('族') ? zh.slice(0, -1) : zh);
const ICON = {
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5v14" stroke-width="2.2" stroke-linecap="round"/><path d="M19 5.5v13L8.5 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M18 5v14" stroke-width="2.2" stroke-linecap="round"/><path d="M5 5.5v13L15.5 12z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15L19.5 12z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke-width="2.2" stroke-linecap="round"/></svg>',
};

export function createTour(app) {
  const { params } = app;
  const fast = params.has('tourfast');
  const T = STR.tour || {};
  const label = (k) => (T[k] ? `${T[k].zh} · ${T[k].ar}` : '');

  // ---------------------------------------------------------------- chapters + stops
  /** chapters: [{ id, zh, ar, color }]; stops: [{ id (cardId), ch (chapter id), rid (region to load or null), c (card) }] */
  let chapters = [], stops = [];
  function cardsOf(ns) { const C = app.regions.content(ns).CARDS; return C && typeof C === 'object' ? C : null; }
  function build() {
    chapters = []; stops = [];
    for (const id of [...REGION_ORDER, MARKET_ID]) {
      const C = cardsOf(id); if (!C) continue;
      const L = id === MARKET_ID ? MARKET : REGIONS[id];
      chapters.push({ id, zh: short(L.zh), ar: L.ar, color: (PALETTE[id] || PALETTE.market).accent });
      const keys = Object.keys(C).filter((k) => !(SKIP_KEYS[id] && SKIP_KEYS[id][k]));
      if (keys.includes('home')) keys.unshift(...keys.splice(keys.indexOf('home'), 1)); // the region's own card opens the chapter
      for (const k of keys) stops.push({ id: `${id}.${k}`, ch: id, rid: id, c: C[k] });
    }
    const TC = cardsOf(TRAFFIC); // registered only once the traffic feature + content exist (else: no chapter)
    if (TC && Object.keys(TC).length) {
      chapters.push({ id: TRAFFIC, zh: (T.road || {}).zh || '', ar: (T.road || {}).ar || '', color: '#C9B48A' });
      for (const k of Object.keys(TC)) stops.push({ id: `${TRAFFIC}.${k}`, ch: TRAFFIC, rid: null, c: TC[k] });
    }
  }
  /** Add live hotspots of a loaded region that no stop covers yet (e.g. market stalls opening region cards) to its chapter. */
  function reconcile(rid) {
    let have = null, at = -1;
    for (const h of app.picking.hotspots()) {
      if (h.regionId !== rid || h.feature) continue;
      if (!have) { have = new Set(); for (let i = 0; i < stops.length; i++) if (stops[i].ch === rid) { have.add(stops[i].id); at = i; } }
      if (have.has(h.id) || at < 0) continue;
      const ns = h.id.slice(0, h.id.indexOf('.')), C = cardsOf(ns), k = h.id.slice(ns.length + 1);
      if (!C || !C[k]) { noCard.add(h.id); continue; }
      stops.splice(++at, 0, { id: h.id, ch: rid, rid, c: C[k], hs: h });
      have.add(h.id);
      if (at <= idx) idx++;
      drawChips();
    }
  }

  // ---------------------------------------------------------------- DOM
  const bar = document.createElement('div');
  bar.id = 'tour-bar'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = `<i class="tb-time"></i><div class="tb-chips"></div>
    <div class="tb-row"><button type="button" class="tb-prev" aria-label="${esc(label('prev'))}">${ICON.prev}</button>
    <button type="button" class="tb-play" aria-label="${esc(label('pause'))}">${ICON.pause}</button>
    <button type="button" class="tb-next" aria-label="${esc(label('next'))}">${ICON.next}</button>
    <div class="tb-prog" aria-live="polite"><span class="tb-n">0</span><b>/</b><span class="tb-t">0</span></div>
    <button type="button" class="tb-x" aria-label="${esc(label('close'))}">${ICON.x}</button></div>`;
  document.body.appendChild(bar);
  const chipsEl = bar.querySelector('.tb-chips'), nEl = bar.querySelector('.tb-n'), tEl = bar.querySelector('.tb-t');
  const playEl = bar.querySelector('.tb-play'), timeEl = bar.querySelector('.tb-time');
  const on = (sel, fn) => bar.querySelector(sel).addEventListener('click', (e) => { e.stopPropagation(); fn(); });
  on('.tb-prev', () => go(Math.max(0, idx - 1)));
  on('.tb-next', () => (idx + 1 < stops.length ? go(idx + 1) : finish()));
  on('.tb-play', () => (paused ? resume() : pause()));
  on('.tb-x', () => stop());
  chipsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.tb-chip'); if (!b) return;
    e.stopPropagation();
    const i = stops.findIndex((s) => s.ch === b.dataset.ch); if (i >= 0) go(i);
  });
  function drawChips() {
    chipsEl.innerHTML = chapters.map((c) => `<button type="button" class="tb-chip" data-ch="${c.id}" style="--c:${c.color}" aria-label="${esc(`${c.zh} · ${c.ar}`)}"><i></i><span>${esc(c.zh)}</span></button>`).join('');
    lastCh = null; syncBar();
  }
  let lastCh = null, lastN = -1, lastTot = -1, lastPaused = null, lastFill = -1;
  function syncBar() {
    const s = stops[idx];
    if (idx + 1 !== lastN) { lastN = idx + 1; nEl.textContent = String(Math.max(1, lastN)); }
    if (stops.length !== lastTot) { lastTot = stops.length; tEl.textContent = String(lastTot); }
    if (paused !== lastPaused) {
      lastPaused = paused; playEl.innerHTML = paused ? ICON.play : ICON.pause;
      playEl.setAttribute('aria-label', label(paused ? 'play' : 'pause')); bar.classList.toggle('paused', paused);
    }
    const ch = s ? s.ch : null;
    if (ch !== lastCh) {
      lastCh = ch;
      for (const b of chipsEl.children) { const cur = b.dataset.ch === ch; b.classList.toggle('cur', cur); if (cur && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
  }
  function setFill(k) { const q = Math.round(clamp(k, 0, 1) * 200); if (q !== lastFill) { lastFill = q; timeEl.style.transform = `scaleX(${(q / 200).toFixed(3)})`; } }

  // the portrait card sheet sits on top of the bar (tour.css reads --tb-h)
  function measure() { if (active) document.body.style.setProperty('--tb-h', `${bar.offsetHeight}px`); }
  addEventListener('resize', measure);

  // ---------------------------------------------------------------- state
  let active = false, paused = false, idx = 0, seq = 0, phase = 'idle', t = 0, dwell = READ_MIN, musicStop = false;
  let moveAt = 0, selfClose = false, curRid = null, musicEnded = false, musicHooked = false;
  const visited = [], noCard = new Set(), pinned = new Set();
  const pin = (id, v) => { if (!id || id === TRAFFIC) return; app.regions.pin(id, v); if (v) pinned.add(id); else pinned.delete(id); };
  const music = () => app.features && app.features.music;
  function hookMusic() {
    const M = music();
    if (musicHooked || !M || typeof M.onCultureEnd !== 'function') return;
    musicHooked = true;
    // only this stop's own clip counts (go() stops the previous stop's clip, which also fires onCultureEnd)
    try { M.onCultureEnd((id) => { if (stops[idx] && id === stops[idx].id) musicEnded = true; }); } catch (e) { console.warn('[tour] onCultureEnd failed', e); }
  }
  const textLen = (c) => [...(c.szh || '')].length + [...(c.zh || '')].length;
  const readTime = (c) => (fast ? FAST : clamp(4 + textLen(c) * 0.12, READ_MIN, READ_MAX));
  const regionOf = (s) => (s && s.rid) || null;

  /** Pins: the stop's region + the next stop's region in another chapter (≤ 2). Pre-warms the next region. */
  function pinsFor(i) {
    const a = regionOf(stops[i]);
    let b = null;
    for (let j = i + 1; j < stops.length; j++) { const r = regionOf(stops[j]); if (r && r !== a) { b = r; break; } if (stops[j].ch !== stops[i].ch) break; }
    for (const p of [...pinned]) if (p !== a && p !== b) pin(p, false);
    if (a) pin(a, true);
    if (b && b !== MARKET_ID) { pin(b, true); app.regions.ensure(b).catch(() => {}); }
  }
  const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(r, ms))]);

  async function go(i) {
    if (!active || !stops.length) return;
    const tok = ++seq;
    idx = clamp(i, 0, stops.length - 1);
    phase = 'load'; t = 0; musicStop = false; musicEnded = false; setFill(0);
    if (paused) { paused = false; }
    syncBar();
    pinsFor(idx);
    const M = music();
    if (M && M.cultureActive && M.stopCulture) { try { M.stopCulture(); } catch (e) { console.warn('[tour] stopCulture failed', e); } }
    let s = stops[idx];
    const rid = regionOf(s);
    if (rid && !app.regions.instance(rid)) await withTimeout(app.regions.ensure(rid), ENSURE_MAX);
    if (tok !== seq || !active) return;
    if (rid) { reconcile(rid); s = stops[idx]; syncBar(); }
    const chapterChange = curRid !== s.ch;
    curRid = s.ch;
    const h = app.picking.find(s.id);
    const real = h && !h.far ? h : null;
    selfClose = true;
    try {
      if (!real) { // the region's own card (far-proxy card) or a card without a hotspot: region home view + card
        app.ui.openCard(s.id, { focus: false });
        if (chapterChange || s.id.endsWith('.home')) {
          if (rid === MARKET_ID) app.cam.home(); else if (rid) app.cam.flyToRegion(rid);
        }
      } else {
        if (chapterChange && real.regionId && real.regionId !== MARKET_ID && !nearRegion(real.regionId)) {
          app.ui.closeCard(false);
          await withTimeout(app.cam.flyToRegion(real.regionId), 9000);
          if (tok !== seq || !active) return;
        }
        app.ui.openCard(s.id, { h: real });
      }
    } finally { selfClose = false; }
    if (!visited.includes(s.id)) visited.push(s.id);
    phase = 'move'; moveAt = 0;
  }
  function nearRegion(id) {
    const c = app.regions.center(id), tg = app.controls.target, L = REGIONS[id];
    return Math.hypot(tg.x - c.x, tg.z - c.z) < (L ? L.R : 60) + 40;
  }

  function tick(time, dt) {
    if (!active || paused) return;
    if (phase === 'move') {
      moveAt += dt;
      if (app.cam.flying && moveAt < 12) return;
      phase = 'read'; t = 0;
      const s = stops[idx];
      dwell = readTime(s.c);
      musicStop = !fast && !!(s.c && s.c.theme === 'music');
      if (musicStop) hookMusic();
    } else if (phase === 'read') {
      t += dt;
      const M = music();
      if (!fast && !musicStop && t < 1.5 && M && M.cultureActive) { musicStop = true; musicEnded = false; hookMusic(); } // band cards without a theme
      let end = dwell;
      if (musicStop) {
        // wait for the clip (≤ 20 s); once it ended — or none started within 2 s (sound off) — fall back to reading time
        const playing = !!(M && M.cultureActive) && !musicEnded;
        end = !playing && (musicEnded || t > 2) ? dwell : MUSIC_MAX;
      }
      setFill(t / end);
      if (t >= end) { if (idx + 1 < stops.length) go(idx + 1); else finish(); }
    }
  }

  function pause() {
    if (!active || paused) return;
    paused = true; syncBar();
  }
  function resume() {
    if (!active || !paused) return;
    const s = stops[idx];
    if (!s || app.ui.current() !== s.id) { go(idx); return; } // the user wandered off: take them back to this stop
    paused = false; syncBar();
  }

  // ---------------------------------------------------------------- interaction: world taps/drags and card closes pause
  const canvas = app.renderer.domElement;
  addEventListener('pointerdown', (e) => { if (active && e.isPrimary && e.target === canvas) pause(); }, { capture: true, passive: true });
  canvas.addEventListener('wheel', () => { if (active) pause(); }, { passive: true });
  app.ui.onCardClose(() => { if (active && !selfClose) pause(); });
  app.ui.onMode((m) => { if (active && m !== 'tour') stop({ silent: true }); });

  // ---------------------------------------------------------------- lifecycle
  function start(fromIndex = 0) {
    if (active) return;
    build();
    if (!stops.length) return;
    app.ui.closeMenu();
    active = true; paused = false; curRid = null; visited.length = 0; noCard.clear();
    app.ui.setMode('tour');
    if (!active || app.ui.mode() !== 'tour') { active = false; return; } // a mode listener vetoed
    drawChips();
    bar.classList.add('on'); bar.setAttribute('aria-hidden', 'false');
    measure();
    document.getElementById('btn-tour')?.classList.add('active');
    app.loop.add(tick);
    go(typeof fromIndex === 'number' ? fromIndex : 0);
  }
  function stop(opts = {}) {
    if (!active) return;
    active = false; seq++; phase = 'idle'; paused = false;
    app.loop.remove(tick);
    for (const p of [...pinned]) pin(p, false);
    bar.classList.remove('on'); bar.setAttribute('aria-hidden', 'true');
    document.getElementById('btn-tour')?.classList.remove('active');
    if (!opts.silent) {
      selfClose = true; app.ui.closeCard(false); selfClose = false;
      if (app.ui.mode() === 'tour') app.ui.setMode('explore');
      if (opts.home) app.cam.home();
    }
  }
  function finish() {
    stop({ home: true });
    if (T.done) app.ui.banner({ lines: [{ zh: T.done.zh, ar: T.done.ar }], ms: 3500 });
  }

  if (params.has('tour')) {
    const go0 = () => setTimeout(() => start(), 300);
    if (app.ui.mode() === 'explore') go0(); else { const off = app.ui.onMode((m) => { if (m === 'explore') { off(); go0(); } }); }
  }

  return {
    get active() { return active; },
    get paused() { return paused; },
    start, stop: () => stop(), dockPress() { if (active) stop(); else start(); },
    pause, resume, next: () => (active && idx + 1 < stops.length ? go(idx + 1) : finish()), prev: () => active && go(Math.max(0, idx - 1)),
    /** {active, paused, idx, total, id, chapter, phase, visited:[cardIds], noCard:[hotspot ids without a card], chapters:[ids]} */
    state: () => ({ active, paused, idx, total: stops.length, id: stops[idx] ? stops[idx].id : null, chapter: stops[idx] ? stops[idx].ch : null, phase, visited: [...visited], noCard: [...noCard], chapters: chapters.map((c) => c.id), pins: [...pinned] }),
    /** tests: the stop list (card ids, in tour order; built on start) */
    stops: () => stops.map((s) => s.id),
    dispose() { stop({ silent: true }); bar.remove(); },
  };
}
