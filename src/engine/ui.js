// core: cards (menggu openCard + actions routing + swipe-to-close + region chip), travel menu (mini SVG map + rows + night + home),
// dock wiring, hint, mode manager, banner, countdown, glow, overlays.
import { REGIONS, MARKET, MARKET_ID, REGION_ORDER, PALETTE, ROADS } from '../contracts.js';
import { STR } from '../i18n.js';

const $ = (s) => document.querySelector(s);
export const layoutName = () => (innerHeight <= 500 ? 'side' : innerWidth <= 720 ? 'sheet' : 'desk');

export function createUI(app) {
  const body = document.body, card = $('#card'), travel = $('#travel');
  let current = null, savedPose = null, cardW = 0, cardH = 0;
  let mode = 'intro';
  const modeCbs = new Set(), closeCbs = new Set();
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lay = (id) => (id === MARKET_ID ? MARKET : REGIONS[id]);

  function measure() { cardW = card.offsetWidth; cardH = card.offsetHeight; }
  const cardDims = () => ({ open: !!current, w: cardW, h: cardH });

  // ---------------------------------------------------------------- card
  function lookup(cardId) {
    const i = cardId.indexOf('.');
    if (i < 0) return null;
    const ns = cardId.slice(0, i), key = cardId.slice(i + 1);
    const C = app.regions.content(ns).CARDS;
    return C && C[key] ? { ns, key, c: C[key] } : null;
  }
  function openCard(cardId, opts = {}) {
    const f = lookup(cardId);
    if (!f) { console.warn('[ui] no card', cardId); return false; }
    const { ns, c } = f;
    closeMenu();
    if (!current) savedPose = { p: app.camera.position.clone(), t: app.controls.target.clone() };
    current = cardId;
    const L = lay(ns), chip = card.querySelector('.card-chip');
    chip.classList.toggle('none', !L);
    if (L) {
      chip.querySelector('.chip-zh').textContent = L.zh;
      chip.querySelector('.chip-ar').textContent = L.ar;
      card.style.setProperty('--accent', (PALETTE[ns] || PALETTE.market).accent);
    }
    card.querySelector('.card-ar-title').textContent = c.ar || '';
    card.querySelector('.card-zh').textContent = c.zh || '';
    card.querySelector('.card-py').textContent = c.py || '';
    card.querySelector('.card-szh').textContent = c.szh || '';
    card.querySelector('.card-spy').textContent = c.spy || '';
    card.querySelector('.card-sar').textContent = c.sar || '';
    card.querySelector('.card-body').scrollTop = 0;
    const act = card.querySelector('.card-actions');
    act.innerHTML = '';
    for (const a of c.actions || []) {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = `<span>${esc(a.zh)}</span><span dir="rtl" lang="ar">${esc(a.ar)}</span>`;
      b.addEventListener('click', () => runAction(ns, a.act, cardId));
      act.appendChild(b);
    }
    card.style.setProperty('--drag', '0px');
    card.classList.add('open'); card.setAttribute('aria-hidden', 'false');
    cultureMusic(cardId, c);
    body.classList.add('card-open');
    measure();
    $('#hint').classList.remove('on');
    if (opts.focus !== false) {
      let h = opts.h || app.picking.find(cardId);
      const regionNs = ns !== 'market' && app.regions.ids.includes(ns) ? ns : null;
      if (!h && regionNs && !app.regions.instance(regionNs)) h = { far: regionNs }; // region not built yet (e.g. a far proxy's own sub-hotspot)
      if (h && h.far) { // far proxy (or region not built yet): prefer the real hotspot, else fly in and frame it once built
        const real = app.picking.find(cardId);
        if (real && !real.far) h = real;
        else {
          app.cam.flyToRegion(h.far).then((ok) => {
            const r = ok && current === cardId ? app.picking.find(cardId) : null;
            if (r && !r.far) app.cam.focus(r.target, { radius: r.radius, view: r.view, offset: r.offset, center: app.regions.center(r.regionId) });
          });
          h = null;
        }
      }
      if (h) app.cam.focus(h.target, { radius: h.radius, view: h.view, offset: h.offset, center: h.regionId ? app.regions.center(h.regionId) : null });
    }
    return true;
  }
  // W4 (AUDIO-ENGINE): a card with theme 'music' plays that culture's music (features/music.js ducks the soundtrack) and
  // shows the "now playing" strip; any other card / closing stops it. A tap is a user gesture, so sound is turned on.
  function cultureMusic(cardId, c) {
    const mu = app.features.music;
    let el = card.querySelector('.play');
    if (!el) { el = document.createElement('div'); el.className = 'play'; el.hidden = true; card.querySelector('.card-actions').before(el); }
    if (!mu || !mu.playCulture || c.theme !== 'music') { el.hidden = true; if (mu && mu.cultureActive) mu.stopCulture(); return; }
    const go = () => {
      const A = app.audio, ua = navigator.userActivation;
      if (A.muted || !A.unlocked) {
        if (ua && !ua.isActive) return;                               // opened by code (tour, traveller), not a tap: leave sound off
        A.unlock(); A.setMuted(false); btnSound.classList.remove('pulse'); syncSound();
      }
      mu.playCulture(cardId).catch((e) => console.warn('[ui] culture music failed', e));
    };
    if (mu.bindStrip) mu.bindStrip(el, () => { if (current === cardId) go(); });
    el.hidden = false;
    go();
  }
  function runAction(ns, act, cardId) {
    try {
      if (ns === 'traveller' || ns === 'ceremony') { const ft = app.features[ns]; if (ft && ft.onAction) ft.onAction(act, cardId); }
      else { const inst = app.regions.instance(ns === MARKET_ID && app.regions.isShown('stub') ? 'stub' : ns); if (inst && inst.onAction) inst.onAction(act, cardId); }
    } catch (e) { console.warn('[ui] action failed', act, e); }
  }
  function closeCard(returnCam = true) {
    if (!current) return;
    card.classList.remove('open', 'dragging'); card.setAttribute('aria-hidden', 'true');
    card.style.setProperty('--drag', '0px');
    body.classList.remove('card-open');
    const was = current; current = null;
    { const mu = app.features.music, el = card.querySelector('.play'); if (mu && mu.cultureActive) mu.stopCulture(); if (el) el.hidden = true; }
    app.cam.stopTrack();
    if (returnCam && savedPose && mode === 'explore') app.cam.flyTo(savedPose.p, savedPose.t, { dur: 1.9, raw: true });
    savedPose = null;
    for (const cb of closeCbs) { try { cb(was); } catch (e) { console.warn(e); } }
  }
  card.querySelector('.card-x').addEventListener('click', () => closeCard());

  // swipe the sheet down (portrait) / the panel sideways (landscape) to close (menggu)
  function swipe(el, onClose, sideSign) {
    const sc = el.querySelector('.card-body, .tr-body');
    let s = null;
    el.addEventListener('touchstart', (e) => {
      const L = layoutName(); if (L === 'desk' || e.touches.length > 1) { s = null; return; }
      const t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, t: performance.now(), L, top: sc.scrollTop <= 0, grip: !sc.contains(e.target), on: false, d: 0 };
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!s) return;
      const t = e.touches[0], dx = (t.clientX - s.x) * sideSign, dy = t.clientY - s.y;
      const d = s.L === 'sheet' ? dy : dx, other = s.L === 'sheet' ? dx : dy;
      if (!s.on) {
        if (Math.abs(d) < 8 && Math.abs(other) < 8) return;
        if (d > 0 && Math.abs(d) > Math.abs(other) && (s.grip || s.top || s.L === 'side')) { s.on = true; el.classList.add('dragging'); } else { s = null; return; }
      }
      e.preventDefault();
      s.d = Math.max(0, d);
      el.style.setProperty('--drag', `${s.d}px`);
    }, { passive: false });
    const end = () => {
      if (!s) return;
      if (s.on) {
        el.classList.remove('dragging');
        const v = s.d / Math.max(1, performance.now() - s.t);
        if (s.d > 90 || v > 0.6) onClose(); else el.style.setProperty('--drag', '0px');
      }
      s = null;
    };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  swipe(card, () => closeCard(), 1);
  swipe(travel, () => closeMenu(), -1);

  // ---------------------------------------------------------------- travel menu
  const ROWS = [...REGION_ORDER, MARKET_ID];
  function buildMenu() {
    const svg = travel.querySelector('.tr-map');
    const X0 = -318, Z0 = -362, W = 636, H = 604;
    svg.setAttribute('viewBox', `${X0} ${Z0} ${W} ${H}`);
    let s = '';
    for (const id of REGION_ORDER) {
      const P = ROADS[id]; s += `<polyline class="rd" points="${P.map((p) => p.join(',')).join(' ')}"/>`;
    }
    for (const id of ROWS) {
      const L = lay(id), col = (PALETTE[id] || PALETTE.market).accent;
      s += `<circle class="rg" data-id="${id}" cx="${L.center[0]}" cy="${L.center[1]}" r="${L.R}" fill="${col}" fill-opacity=".55" stroke="${col}"/>`;
    }
    svg.innerHTML = s;
    const rows = travel.querySelector('.tr-rows');
    rows.innerHTML = '';
    for (const id of ROWS) {
      const L = lay(id), b = document.createElement('button');
      b.type = 'button'; b.className = 'tr-row'; b.dataset.id = id;
      b.innerHTML = `<i style="background:${(PALETTE[id] || PALETTE.market).accent}"></i><span class="zh">${esc(L.zh)}</span><span class="py">${esc(L.py)}</span><span class="ar" dir="rtl" lang="ar">${esc(L.ar)}</span>`;
      b.addEventListener('click', () => go(id));
      rows.appendChild(b);
    }
  }
  function go(id) {
    closeMenu(); closeCard(false);
    if (id === MARKET_ID) app.cam.home(); else app.cam.flyToRegion(id);
  }
  function currentRegion() {
    const t = app.controls.target; let best = MARKET_ID, bd = 1e9;
    for (const id of ROWS) { const L = lay(id), d = Math.hypot(t.x - L.center[0], t.z - L.center[1]) - L.R; if (d < bd) { bd = d; best = id; } }
    return best;
  }
  function openMenu() {
    closeCard(false);
    const cur = currentRegion();
    travel.querySelectorAll('.tr-row').forEach((r) => r.classList.toggle('cur', r.dataset.id === cur));
    travel.querySelectorAll('.rg').forEach((r) => r.classList.toggle('cur', r.dataset.id === cur));
    syncTime();
    travel.style.setProperty('--drag', '0px');
    travel.classList.add('open'); travel.setAttribute('aria-hidden', 'false');
    body.classList.add('menu-open'); $('#btn-map').classList.add('active');
  }
  function closeMenu() {
    if (!travel.classList.contains('open')) return;
    travel.classList.remove('open', 'dragging'); travel.setAttribute('aria-hidden', 'true');
    body.classList.remove('menu-open'); $('#btn-map').classList.remove('active');
  }
  travel.querySelector('.card-x').addEventListener('click', closeMenu);
  const btnTime = $('#btn-time');
  function syncTime() {
    const n = app.world.night() > 0.5;
    btnTime.classList.toggle('night', n);
    btnTime.querySelector('.b-zh').textContent = n ? STR.dusk.zh : STR.night.zh;
    btnTime.querySelector('.b-ar').textContent = n ? STR.dusk.ar : STR.night.ar;
  }
  btnTime.addEventListener('click', () => { app.world.setNight(app.world.night() > 0.5 ? 0 : 1); syncTime(); });
  $('#btn-home').addEventListener('click', () => { closeMenu(); closeCard(false); app.cam.home(); });
  buildMenu();

  // ---------------------------------------------------------------- dock
  const feat = (n) => app.features && app.features[n];
  const safe = (fn) => { try { fn(); } catch (e) { console.warn('[ui] dock action failed', e); } };
  $('#btn-map').addEventListener('click', () => (travel.classList.contains('open') ? closeMenu() : openMenu()));
  $('#btn-compare').addEventListener('click', () => safe(() => { const c = feat('compare'); if (!c) return; closeCard(false); closeMenu(); if (c.active) c.close(); else c.open(); }));
  $('#btn-traveller').addEventListener('click', () => safe(() => { const t = feat('traveller'); if (!t) return; closeCard(false); closeMenu(); if (t.active) t.stop(); else t.start(); }));
  $('#btn-ceremony').addEventListener('click', () => safe(() => { const c = feat('ceremony'); closeCard(false); closeMenu(); if (c && c.dockPress) c.dockPress(); }));
  $('#btn-tour').addEventListener('click', () => safe(() => { const t = feat('tour'); closeMenu(); if (t && t.dockPress) t.dockPress(); }));
  const btnSound = $('#btn-sound');
  btnSound.classList.add('pulse');
  btnSound.addEventListener('click', () => {
    btnSound.classList.remove('pulse');
    app.audio.unlock();
    app.audio.setMuted(!app.audio.muted);
    syncSound();
  });
  function syncSound() { const on = !app.audio.muted; btnSound.classList.toggle('active', on); btnSound.setAttribute('aria-pressed', String(on)); }

  // ---------------------------------------------------------------- modes
  function setMode(m) {
    if (m === mode) return;
    const prev = mode; mode = m;
    body.classList.remove(`mode-${prev}`); body.classList.add(`mode-${m}`);
    body.classList.toggle('mode-x', m !== 'explore' && m !== 'intro');
    for (const id of ['compare', 'traveller', 'ceremony', 'tour']) $(`#btn-${id}`).classList.toggle('active', m === id);
    if (m === 'ceremony') { closeCard(false); closeMenu(); setDock(false); } else if (prev === 'ceremony' && m === 'explore') setDock(true);
    for (const cb of [...modeCbs]) { try { cb(m, prev); } catch (e) { console.warn('[ui] onMode callback failed', e); } }
  }
  $('#mode-x').addEventListener('click', () => {
    const m = mode, f = feat(m);
    safe(() => { if (f) { if (f.stop) f.stop(); else if (f.close) f.close(); } });
    if (mode === m) setMode('explore');
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (current) closeCard(); else closeMenu(); } });

  let dockOn = false;
  function setDock(on) { dockOn = !!on; $('#dock').classList.toggle('on', dockOn && mode !== 'intro'); }

  // ---------------------------------------------------------------- banner / countdown / glow / overlays / hint
  const banEl = $('#banner'); let banTimer = 0;
  function banner(spec) {
    clearTimeout(banTimer);
    if (!spec) { banEl.classList.remove('on'); return; }
    banEl.style.setProperty('--bc', spec.color || '#D9A441');
    banEl.innerHTML = (spec.lines || []).map((l, i) => `${i === 1 ? '<div class="bar"></div>' : ''}<div class="bl">${l.zh ? `<div class="zh">${esc(l.zh)}</div>` : ''}${l.py ? `<div class="py">${esc(l.py)}</div>` : ''}${l.ar ? `<div class="ar" dir="rtl" lang="ar">${esc(l.ar)}</div>` : ''}</div>`).join('');
    void banEl.offsetWidth; banEl.classList.add('on');
    if (spec.ms) banTimer = setTimeout(() => banEl.classList.remove('on'), spec.ms);
  }
  const cdEl = $('#countdown'); let cdLast = null;
  function countdown(n) {
    if (n == null) { cdEl.classList.remove('on'); cdLast = null; return; }
    if (n === cdLast) return; cdLast = n;
    const zh = STR.digitsZh[n] || String(n), ar = STR.digitsAr[n] || String(n);
    cdEl.innerHTML = `<div class="zh">${esc(zh)}</div><div class="ar" dir="rtl" lang="ar">${esc(ar)}</div>`;
    cdEl.classList.add('on');
  }
  const glowEl = $('#glow');
  function glow(color, k) { if (color) glowEl.style.setProperty('--glow', color); glowEl.style.opacity = String(Math.max(0, Math.min(1, k || 0))); }
  function overlay(name, on) {
    let el = document.getElementById(`ov-${name}`);
    if (!el && name === 'tapToJoin') {
      el = document.createElement('div'); el.id = 'ov-tapToJoin'; el.className = 'ov-msg';
      el.innerHTML = `<span>${esc(STR.tapToJoin.zh)}</span><span dir="rtl" lang="ar">${esc(STR.tapToJoin.ar)}</span>`;
      // click (not pointerdown): iOS only unlocks audio in touchend/click. Stays up until the context really runs.
      el.addEventListener('click', () => {
        const A = app.audio; A.unlock(); A.setMuted(false); syncSound();
        if (A.whenRunning) A.whenRunning(() => overlay('tapToJoin', false)); else overlay('tapToJoin', false);
      });
      document.body.appendChild(el);
    }
    if (!el) return null;
    el.classList.toggle('on', !!on);
    if (el.classList.contains('ov-msg')) el.style.display = on ? '' : 'none';
    return el;
  }
  function hint(ms = 12000) { const h = $('#hint'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), ms); }

  // rotation / resize: the card and travel panels jump to their new layout (portrait sheet ↔ landscape side panel) instead of
  // sliding across the screen, which also left them outside the viewport for a moment on slow phones
  let rsT = 0;
  addEventListener('resize', () => {
    body.classList.add('resizing'); clearTimeout(rsT); rsT = setTimeout(() => body.classList.remove('resizing'), 400);
    if (current) measure();
  });

  return {
    openCard, closeCard, cardDims, layout: layoutName, hint, openMenu, closeMenu, syncSound, syncTime,
    onCardClose(cb) { closeCbs.add(cb); return () => closeCbs.delete(cb); },
    current: () => current,
    setMode, mode: () => mode, onMode(cb) { modeCbs.add(cb); return () => modeCbs.delete(cb); },
    banner, countdown, glow, overlay, setDock,
    menuOpen: () => travel.classList.contains('open'),
  };
}
