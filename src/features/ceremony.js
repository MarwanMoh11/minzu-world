// 盛典 · المهرجان الكبير — the director (PLAN §10). Ceremony agent, W2.
// createCeremony(app) → { start(msg|null), stop(), seek(t), dockPress(), active, state() → {t, phase, slot, at, id}, update(time, dt), onAction }
// Everything on screen is a pure function of ceremony time tc = (performance.now() − perfT0) / 1000 (troupes, fireworks, camera,
// glow, banners, countdown) so a late joiner or seek(t) lands on the right frame. perfT0 is derived from the server-time `at`
// through sync.serverNow(). Music is scheduled on the AudioContext clock mapped with getOutputTimestamp().
// Also keeps core's ?troupe=<id> preview loop and adds ?ceremony=local&t=<s>.
import * as THREE from 'three';
import { REGION_ORDER, REGIONS, CEREMONY, MARKET, PALETTE } from '../contracts.js';
import { boxTroupe } from '../regions/stub.js';
import * as kit from '../kit/index.js';
import { createSync } from './sync.js';
import { createFireworks } from './fireworks.js';
import { STR } from '../content/ceremony.js';

const RAD = Math.PI / 180;
const ss = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const [F0, F1] = CEREMONY.FINALE;
const TOTAL = CEREMONY.TOTAL;
const ACC = Object.fromEntries(REGION_ORDER.map((id) => [id, PALETTE[id].accent]));
const GOLD = '#D9A441';

export function createCeremony(app) {
  const P = app.params, DEBUG = P.has('debug');
  const api = { active: false };
  const portrait = () => innerHeight > innerWidth;
  const members = app.MOBILE ? 6 : 12;

  let run = null;          // { id, at, seed, perfT0, tStart, local, done }
  let troupes = [];        // { id, k, S, bearing, tr, s (reused TroupeState), ok }
  let fw = null, buildGen = 0, linger = false;
  let skyOn = false, marketOn = false, bannerKey = '', nightStage = -1, lastTc = -1e9, glowK = -1, glowC = '', lastBar = -1, released = false;

  const sync = (() => { try { return createSync(app, { onStart: (m) => start(m), onStop: () => stop() }); } catch (e) { console.warn('[ceremony] sync unavailable', e); return null; } })();
  const serverNow = () => (sync ? sync.serverNow() : Date.now());
  let clockCheck = 0;
  let frozen = null;   // debug: freeze(t) pins the ceremony clock for deterministic screenshots
  const tcNow = () => (frozen != null ? frozen : run ? (performance.now() - run.perfT0) / 1000 : 0);

  // ---------------------------------------------------------------- troupes
  function fakeCtx(id) {
    const c = REGIONS[id] ? REGIONS[id].center : [0, 0];
    return { THREE, id, center: new THREE.Vector3(c[0], 0, c[1]), layout: REGIONS[id], heightAt: app.heightAt, hl: (x, z) => app.heightAt(c[0] + x, c[1] + z),
      U: app.U, MOBILE: app.MOBILE, HIGH: app.HIGH, tier: app.tier(), onTier() {}, kit, audio: app.audio, idle: () => Promise.resolve(), camera: app.camera, renderer: app.renderer };
  }
  async function makeTroupe(id, seed) {
    let tr = null;
    const ctx = (app.regions.ctx && app.regions.ctx(id)) || fakeCtx(id);
    try {
      const mod = await app.regions.loadModule(id);
      if (mod && mod.createTroupe) tr = mod.createTroupe(ctx, { seed, members });
      if (tr && !(tr.group && tr.update)) tr = null;
    } catch (e) { console.warn(`[ceremony] createTroupe ${id} failed — generic troupe`, e); tr = null; }
    if (!tr) { try { tr = crowdTroupe(ctx, id, { seed, members }); } catch (e) { console.warn('[ceremony] generic troupe failed', e); tr = boxTroupe(ctx, { members: 5 }); } }
    return tr;
  }
  function newState() {
    return { phase: 'enter', t: 0, T: 0, tc: 0, beat: { n: 0, f: 0, bar: 0 }, intensity: 0, arc: { r: MARKET.ringR, a0: 0, a1: 0, spin: 0 }, ground: app.heightAt, dt: 0 };
  }
  async function buildTroupes(seed) {
    const gen = ++buildGen;
    disposeTroupes();
    // import all six modules in parallel, then build in slot order (the first procession is ready first)
    await Promise.all(REGION_ORDER.map((id) => Promise.resolve().then(() => app.regions.loadModule(id)).catch(() => null)));
    for (const [k, id] of REGION_ORDER.entries()) {
      const tr = await makeTroupe(id, seed + k * 101);
      if (gen !== buildGen) { try { tr.dispose && tr.dispose(); } catch (e) { /* ignore */ } return; }
      tr.group.visible = false;
      app.scene.add(tr.group);
      if (app.regions.addBlobs) app.regions.addBlobs(tr.group);
      const b = (REGIONS[id] ? REGIONS[id].ring : k * 60) * RAD;
      troupes.push({ id, k, S: CEREMONY.SLOTS[k].S, bearing: b, tr, s: newState(), ok: true });
    }
  }
  function disposeTroupes() {
    for (const T of troupes) { app.scene.remove(T.tr.group); if (app.blobs) app.blobs.untrackTree(T.tr.group); try { T.tr.dispose && T.tr.dispose(); } catch (e) { /* ignore */ } }
    troupes = [];
  }

  /** TroupeState for troupe T at ceremony time tc (pure). Returns false while it has not entered yet. */
  function fillState(T, tc, dt) {
    const s = T.s, rel = tc - T.S, half = CEREMONY.ARC_HALF * RAD;
    if (rel < CEREMONY.ENTER[0]) return false;
    if (tc >= F1) { s.phase = 'close'; s.t = tc - F1; s.intensity = tc < TOTAL ? 0.6 : 0.3; }
    else if (tc >= F0) { s.phase = 'finale'; s.t = tc - F0; s.intensity = 1; }
    else if (rel < CEREMONY.ENTER[1]) { s.phase = 'enter'; s.t = rel - CEREMONY.ENTER[0]; s.intensity = 0.7; }
    else if (rel < CEREMONY.PERFORM[1]) { s.phase = 'perform'; s.t = rel - CEREMONY.PERFORM[0]; s.intensity = 0.85; }
    else if (rel < CEREMONY.TO_RING[1]) { s.phase = 'toRing'; s.t = rel - CEREMONY.TO_RING[0]; s.intensity = 0.5; }
    else { s.phase = 'ring'; s.t = rel - CEREMONY.TO_RING[1]; s.intensity = 0.35; }
    s.T = rel; s.tc = tc; s.dt = dt;
    const bt = (tc - CEREMONY.MUSIC_T0) / CEREMONY.BEAT, n = Math.floor(bt);
    s.beat.n = n; s.beat.f = bt - n; s.beat.bar = Math.floor(n / 4);
    s.arc.r = MARKET.ringR; s.arc.a0 = T.bearing - half; s.arc.a1 = T.bearing + half;
    s.arc.spin = tc < F0 ? 0 : tc < F1 ? CEREMONY.RING_SPIN * (tc - F0) : CEREMONY.RING_SPIN * (F1 - F0) + 0.02 * (tc - F1);
    return true;
  }
  /** Places the troupe group (pure): lane walk-in → centre spot (turning to face the audience) → centre (rotation 0) from toRing. */
  function placeGroup(T) {
    const g = T.tr.group, s = T.s, b = T.bearing;
    const walkH = Math.atan2(-Math.sin(b), Math.cos(b));
    let r = 0, h = 0;
    if (s.phase === 'enter') { r = 17 - (17 - 2.5) * ss(s.t / 4); h = walkH; }
    else if (s.phase === 'perform') {
      r = 2.5 * (1 - ss((s.t - 4) / 2));
      let d = -walkH; d = Math.atan2(Math.sin(d), Math.cos(d));      // shortest turn to heading 0 (facing the audience)
      h = walkH + d * ss(s.t / 1.2);
    }
    const x = Math.sin(b) * r, z = -Math.cos(b) * r;
    g.position.set(x, app.heightAt(x, z), z);
    g.rotation.set(0, h, 0);
  }

  // ---------------------------------------------------------------- camera (pure function of tc + the pose captured at start)
  const from = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  const cv = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  const kA = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() }, kB = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  const tmp = new THREE.Vector3();
  const bump = (t, a, b, c, d) => (t < a || t > d ? 0 : t < b ? ss((t - a) / (b - a)) : t <= c ? 1 : 1 - ss((t - c) / (d - c)));
  function skyWeight(tc) {
    let w = 0;
    for (const sl of CEREMONY.SLOTS) w = Math.max(w, bump(tc, sl.S + 4.2, sl.S + 5.1, sl.S + 7.6, sl.S + 8.8));
    return Math.max(w, bump(tc, 76.4, 77.8, 999, 1000));
  }
  function viewAt(tc, out) {
    const v = MARKET.ceremonyView, port = portrait(), p = port && v.posP ? v.posP : v.pos;
    kA.pos.set(p[0], p[1] + app.heightAt(p[0], p[2]), p[2]); kA.tgt.set(v.tgt[0], v.tgt[1] + app.heightAt(v.tgt[0], v.tgt[2]), v.tgt[2]);
    // finale pull-back for the ring
    const pull = ss((tc - F0) / 4);
    if (pull > 0) { tmp.subVectors(kA.pos, kA.tgt).multiplyScalar(1 + 0.22 * pull); kA.pos.copy(kA.tgt).add(tmp); }
    // sky key: dolly back + aim up so the emblem and the troupe share the frame
    if (port) { kB.pos.set(0, 15, 70); kB.tgt.set(0, 26.5, -40); } else { kB.pos.set(0, 13, 64); kB.tgt.set(0, 25.5, -40); }
    const w = skyWeight(tc);
    out.pos.lerpVectors(kA.pos, kB.pos, w); out.tgt.lerpVectors(kA.tgt, kB.tgt, w);
    // slow azimuth drift (±6°, 24 s period) around the target
    const az = 0.1 * Math.sin((2 * Math.PI * (tc - 10)) / 24) * (tc > 10 ? 1 : ss(tc / 10));
    tmp.subVectors(out.pos, out.tgt);
    const c = Math.cos(az), sn = Math.sin(az), x = tmp.x * c + tmp.z * sn, z = -tmp.x * sn + tmp.z * c;
    out.pos.set(out.tgt.x + x, out.pos.y, out.tgt.z + z);
    return out;
  }
  function follow() {
    if (!run) return null;
    const tc = tcNow();
    viewAt(tc, cv);
    const fs = run.tStart, fe = Math.max(fs + 2.5, Math.min(fs + 5, 10));
    const k = ss((tc - fs) / (fe - fs));
    if (k < 1) { cv.pos.lerpVectors(from.pos, cv.pos, k); cv.tgt.lerpVectors(from.tgt, cv.tgt, k); cv.pos.y += Math.sin(Math.PI * k) * Math.min(12, from.pos.distanceTo(cv.pos) * 0.15); }
    // core's follow path copies pos/tgt but does not re-aim the camera while controls are disabled → aim here
    app.camera.position.copy(cv.pos); app.camera.lookAt(cv.tgt);
    return cv;
  }
  // after 12 s the user may orbit: first touch on the canvas releases the scripted camera
  app.renderer.domElement.addEventListener('pointerdown', () => {
    if (run && !run.done && !released && tcNow() >= 12) { released = true; app.cam.setFollow(null); app.cam.lock(false); }
  }, { passive: true });

  // ---------------------------------------------------------------- audio
  function audioT0() {
    const ctx = app.audio.ctx, now = performance.now();
    let ct = ctx.currentTime, pt = now;
    try {
      const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0) { ct = ts.contextTime; pt = ts.performanceTime; }
      else ct -= ctx.outputLatency || ctx.baseLatency || 0;
    } catch (e) { /* fall back to currentTime */ }
    return ct + (run.perfT0 - pt) / 1000;
  }
  // music is (re)scheduled whenever its AudioContext anchor drifts from the director clock: a corrected clock offset moves
  // perfT0, and a context paused in the background (iOS) stalls currentTime. musicRun = id of the run the music belongs to.
  let musicRun = null, waitRun = null;
  function scheduleMusic() {
    const m = app.audio.music, ctx = app.audio.ctx;
    if (!run || run.done || !m || !ctx) return;
    if (ctx.state !== 'running') {
      musicRun = null;
      if (waitRun !== run.id) { waitRun = run.id; const id = run.id; app.audio.whenRunning(() => { waitRun = null; if (run && run.id === id && !run.done) scheduleMusic(); }); }
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* needs a gesture */ }
      return;
    }
    try { if (m.scheduleCeremony(audioT0(), Math.max(0, tcNow())) !== false) musicRun = run.id; } catch (e) { console.warn('[ceremony] music failed', e); }
  }
  function checkMusic() {
    const m = app.audio.music, ctx = app.audio.ctx;
    if (!run || run.done || !m || !ctx || ctx.state !== 'running' || tcNow() >= TOTAL - 1) return;
    if (musicRun !== run.id) { if (musicRun === null && waitRun === null && app.audio.unlocked && !app.audio.muted) scheduleMusic(); return; }
    if (typeof m.a0 === 'number' && Math.abs(audioT0() - m.a0) > 0.06) scheduleMusic();
  }
  function startAudio(runId) {
    const A = app.audio;
    musicRun = null; waitRun = null;
    const join = () => { if (A.muted) { A.setMuted(false); app.ui.syncSound && app.ui.syncSound(); } };
    if (A.running && A.running()) { join(); scheduleMusic(); return; }
    // not yet unlocked (or created by a pointerdown that iOS did not honour): ask for a tap; the overlay stays until it runs
    app.ui.overlay('tapToJoin', true);
    A.whenRunning(() => { if (run && run.id === runId && !run.done) { join(); app.ui.overlay('tapToJoin', false); scheduleMusic(); } });
    if (A.unlocked) A.unlock();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { clockCheck = 0; checkMusic(); } });
  app.audio.onUnlock((ctx) => ctx.addEventListener('statechange', () => { if (ctx.state === 'running') checkMusic(); }));

  // ---------------------------------------------------------------- start / stop / seek
  function start(msg) {
    if (msg && msg.type === 'stop') return stop();
    stopPreview();
    const now = serverNow();
    const local = !msg;
    const m = msg || { v: 1, type: 'start', id: 'local' + Math.random().toString(36).slice(2, 5), at: now + 3000 - 10000, seed: (Math.random() * 1e9) | 0 };
    const tStart = (now - m.at) / 1000;
    if (tStart > TOTAL - 1) return;
    if (run) teardown(true);
    run = { id: m.id, at: m.at, seed: m.seed | 0, perfT0: performance.now() + (m.at - now), tStart, local, done: false };
    // modes: pre-empt everything
    const F = app.features || {};
    try { if (F.compare && F.compare.active) F.compare.close(); } catch (e) { /* ignore */ }
    try { if (F.traveller && F.traveller.active) F.traveller.stop(); } catch (e) { /* ignore */ }
    app.ui.closeCard && app.ui.closeCard(false);
    app.ui.setMode('ceremony');
    setTimeout(() => { if (run && !run.done && app.ui.mode() === 'ceremony') app.ui.setDock(false); }, 0); // after any pending endIntro setDock(true)
    app.regions.setOverview(false);
    for (const id of REGION_ORDER) { try { app.regions.pin(id, false); } catch (e) { /* ignore */ } }
    from.pos.copy(app.camera.position); from.tgt.copy(app.controls.target);
    released = false; linger = false;
    app.cam.lock(true); app.cam.setFollow(follow);
    api.active = true;
    marketOn = false; bannerKey = ''; nightStage = -1; glowK = -1; lastBar = -1; lastTc = tStart;
    // fireworks (1 draw call) + troupes (async; procession order)
    try { fw = createFireworks(app, { seed: run.seed }); app.scene.add(fw.points); } catch (e) { console.warn('[ceremony] fireworks failed', e); fw = null; }
    buildTroupes(run.seed).catch((e) => console.warn('[ceremony] troupes failed', e));
    startAudio(run.id);
    return run;
  }
  function teardown(quick) {
    buildGen++;
    disposeTroupes();
    if (fw) { app.scene.remove(fw.points); fw.dispose(); fw = null; }
    try { app.audio.music && app.audio.music.stop(quick); } catch (e) { /* ignore */ }
    const mk = app.regions.market();
    if (marketOn && mk && mk.setCeremony) { try { mk.setCeremony(false); } catch (e) { /* ignore */ } }
    marketOn = false;
    app.ui.banner(null); app.ui.countdown(null); app.ui.glow(null, 0); app.ui.overlay('tapToJoin', false);
    document.body.classList.remove('cer-sky'); skyOn = false;
    app.cam.setFollow(null); app.cam.lock(false);
    api.active = false; linger = false;
  }
  function stop() {
    if (preview) { stopPreview(); if (app.ui.mode() === 'ceremony') app.ui.setMode('explore'); return; }
    if (!run && !linger) return;
    teardown(false);
    run = null;
    if (app.ui.mode() === 'ceremony') app.ui.setMode('explore');
  }
  /** Ends the show at 90 s: explore again, night stays, troupes keep a slow ring dance until the camera leaves the market. */
  function finish() {
    run.done = true; api.active = false; linger = true;
    if (fw) { app.scene.remove(fw.points); fw.dispose(); fw = null; }
    app.ui.banner(null); app.ui.countdown(null); app.ui.glow(null, 0); app.ui.overlay('tapToJoin', false);
    document.body.classList.remove('cer-sky'); skyOn = false;
    app.cam.setFollow(null); app.cam.lock(false);
    if (app.ui.mode() === 'ceremony') app.ui.setMode('explore');
  }
  /** a still-running accepted broadcast (after ✕ or for the host) → its start message, else null */
  function liveAccepted() {
    const a = sync && sync.accepted && sync.accepted();
    if (!a || !Number.isFinite(a.at) || serverNow() - a.at > (TOTAL - 1) * 1000) return null;
    return { v: 1, type: 'start', id: a.id, at: a.at, seed: a.seed | 0 };
  }
  function seek(t) {
    if (!run || run.done) { start({ v: 1, type: 'start', id: 'seek' + Math.random().toString(36).slice(2, 5), at: serverNow() - t * 1000, seed: 7 }); return; }
    run.perfT0 = performance.now() - t * 1000; run.at = serverNow() - t * 1000; run.local = true;
    bannerKey = '#'; nightStage = -1; lastBar = -1; lastTc = t;
    if (run.tStart > t) run.tStart = t - 3;
    if (app.audio.unlocked && app.audio.music) scheduleMusic();
  }

  // ---------------------------------------------------------------- per-frame (all derived from tc)
  const env = (x, a, d) => (x < 0 ? 0 : x < a ? x / a : Math.exp(-(x - a) / d));
  function glowAt(tc) {
    const G = CEREMONY.GLOW;
    if (tc < 0) return [GOLD, 0];
    if (tc < 10) return [GOLD, 0.05 * (0.4 + 0.6 * tc / 10) * env(tc - Math.floor(tc), G.attack, G.decay * 0.7)];
    const bt = (tc - CEREMONY.MUSIC_T0) / CEREMONY.BEAT, n = Math.floor(bt), x = (bt - n) * CEREMONY.BEAT;
    if (tc >= F0 && tc < F1) return [ACC[REGION_ORDER[((n % 6) + 6) % 6]], G.maxFinale * env(x, G.attack, G.decay)];
    if (tc >= F1) return [GOLD, tc < F1 + 3 ? 0.3 * env(tc - F1, G.attack, 1.2) : 0];
    if (tc < 12) return [GOLD, 0.2 * env(tc - 10, G.attack, 0.8)];
    const k = Math.min(5, Math.max(0, Math.floor((tc - 10) / 10)));
    const xb = (tc - CEREMONY.MUSIC_T0) % CEREMONY.BAR;
    return [ACC[REGION_ORDER[k]], G.maxProcession * env(xb, G.attack, G.decay)];
  }
  function bannerAt(tc) {
    if (tc >= 10 && tc < 12) return 'open';
    for (const [k, sl] of CEREMONY.SLOTS.entries()) if (tc >= sl.S + CEREMONY.BANNER[0] && tc < sl.S + CEREMONY.BANNER[1]) return 'slot' + k;
    if (tc >= F0 + 0.5 && tc < F0 + 5) return 'finale';
    if (tc >= F1 + 0.5 && tc < TOTAL) return 'thanks';
    return '';
  }
  function showBanner(key) {
    if (!key) { app.ui.banner(null); return; }
    if (key === 'open') { app.ui.banner({ lines: [STR.title, STR.open], color: GOLD }); return; }
    if (key === 'finale') { app.ui.banner({ lines: [STR.finale], color: GOLD }); return; }
    if (key === 'thanks') { app.ui.banner({ lines: [STR.thanks, STR.closing], color: GOLD }); return; }
    const id = REGION_ORDER[+key.slice(4)], R = REGIONS[id];
    let tr = null; try { const c = app.regions.content(id); tr = c && c.TROUPE; } catch (e) { tr = null; }
    app.ui.banner({ lines: tr ? [{ zh: R.zh, py: R.py, ar: R.ar }, tr] : [{ zh: R.zh, py: R.py, ar: R.ar }], color: ACC[id] });
  }

  api.update = (time, dt) => {
    if (preview) { updatePreview(dt); return; }
    if (!run) return;
    // late joiners / corrected clocks: perfT0 follows run.at − serverNow() (re-checked every 0.5 s for synced runs)
    if (!run.done && frozen == null && (clockCheck -= dt) <= 0) {
      clockCheck = 0.5;
      if (!run.local) {
        const want = performance.now() + (run.at - serverNow());
        if (Math.abs(want - run.perfT0) > 60) { run.perfT0 = want; bannerKey = '#'; nightStage = -1; lastBar = -1; }
      }
      checkMusic();
    }
    const tc = tcNow();
    if (!run.done && tc >= TOTAL) finish();
    // troupes (also during the linger after 90 s)
    for (const T of troupes) {
      if (!T.ok) continue;
      const on = fillState(T, tc, dt);
      T.tr.group.visible = on;
      if (!on) continue;
      placeGroup(T);
      try { T.tr.update(T.s); } catch (e) { console.warn(`[ceremony] troupe ${T.id} update failed`, e); T.ok = false; T.tr.group.visible = false; }
    }
    if (run.done) {
      // linger: dispose once the camera leaves the market
      if (Math.hypot(app.camera.position.x, app.camera.position.z) > 150 || app.ui.mode() !== 'explore') { teardown(false); run = null; }
      return;
    }
    if (tc < 0) { lastTc = tc; return; }   // scheduled ahead: mode + camera already prepared, nothing else yet
    // market crowd → spectators
    { const mk = app.regions.market(); if (mk && mk.setCeremony) { try { mk.setCeremony(true, tc); } catch (e) { /* ignore */ } marketOn = true; } } // every frame: clapping locked to the director clock
    // night: dims through the countdown, completes at the opening
    const ns = tc < 10 ? 0 : 1;
    if (ns !== nightStage) { nightStage = ns; if (ns === 0) app.world.setNight(0.55, Math.max(0.5, 10 - tc)); else app.world.setNight(1, tc < 11.5 ? 1.5 : 0.4); }
    // countdown digits 十…一 at t = 0..9
    app.ui.countdown(tc < 10 ? 10 - Math.floor(tc) : null);
    // banners
    const bk = bannerAt(tc);
    if (bk !== bannerKey) { bannerKey = bk; showBanner(bk); }
    // while the camera looks up at an emblem the banner steps aside (css/ceremony.css .cer-sky)
    const sky = tc < F0 && skyWeight(tc) > 0.5;
    if (sky !== skyOn) { skyOn = sky; document.body.classList.toggle('cer-sky', sky); }
    // glow (timeline clock, works muted)
    const [gc, gk] = glowAt(tc);
    if (Math.abs(gk - glowK) > 0.004 || gc !== glowC) { glowK = gk; glowC = gc; app.ui.glow(gc, gk); }
    // finale downbeats: a short vibration (Android), only after a user gesture
    if (tc >= F0 && tc < F1) {
      const bar = Math.floor((tc - CEREMONY.MUSIC_T0) / CEREMONY.BAR);
      if (bar !== lastBar) { lastBar = bar; try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(20); } catch (e) { /* ignore */ } }
    }
    // fireworks + sky flashes on bursts
    if (fw) {
      fw.update(tc, app.camera, app.renderer);
      for (const b of fw.bursts) if (lastTc < b.t && tc >= b.t && tc - b.t < 0.4) app.world.flash(b.color, 0.45);
    }
    lastTc = tc;
  };

  // ---------------------------------------------------------------- dock / host
  let suppress = 0;
  const btn = document.getElementById('btn-ceremony');
  if (sync && sync.isHost && btn) {
    const zh = btn.querySelector('.b-zh'), ar = btn.querySelector('.b-ar');
    const label = () => { if (zh) zh.textContent = STR.open.zh; if (ar) ar.textContent = STR.open.ar; };
    label(); setTimeout(label, 0); setTimeout(label, 1500);   // after core's i18n pass
    btn.classList.add('cer-host');
    // long-press (1 s) on the dock button or on ✕ = stop everywhere
    for (const el of [btn, document.getElementById('mode-x')]) {
      if (!el) continue;
      let lp = 0;
      el.addEventListener('pointerdown', () => { clearTimeout(lp); lp = setTimeout(() => { suppress = performance.now() + 800; sync.publishStop(); stop(); }, 1000); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => clearTimeout(lp));
    }
  }
  let sending = null;
  api.dockPress = async () => {
    if (sending || performance.now() < suppress) return;        // host double-press: one message, one id
    if (api.active) {
      // host, synced run: a short press never stops only the laptop (phones would play on) — stop everywhere = long-press
      if (sync && sync.isHost && run && !run.local) return;
      stop(); return;
    }
    const live = liveAccepted();
    if (live) { suppress = performance.now() + 1000; start(live); return; }   // ✕ during the live show → rejoin it, never a separate local run
    if (sync && sync.isHost) {
      const m = sync.makeStart();                                 // host and broadcast share this one message
      suppress = performance.now() + 1500;
      start(m);
      sending = sync.send(m).finally(() => { sending = null; });
      await sending;
    } else { suppress = performance.now() + 1000; start(null); }
  };
  api.start = (msg) => start(msg || null);
  api.stop = () => stop();
  api.seek = (t) => seek(t);
  api.sync = sync;
  api.state = () => {
    if (preview) return { t: (performance.now() / 1000 - preview.t0) % LOOP, phase: 'preview', slot: -1, at: 0, id: 'preview' };
    if (!run) return { t: 0, phase: 'idle', slot: -1, at: 0, id: null };
    const t = tcNow();
    let phase = 'wait', slot = -1;
    if (run.done) phase = 'after';
    else if (t >= F1) phase = 'close';
    else if (t >= F0) phase = 'finale';
    else if (t >= 12) { phase = 'procession'; slot = Math.min(5, Math.floor((t - 10) / 10)); }
    else if (t >= 10) phase = 'opening';
    else if (t >= 0) phase = 'countdown';
    return { t, phase, slot, at: run.at, id: run.id, troupes: troupes.length };
  };
  api.onAction = () => {};
  if (DEBUG) api.freeze = (t) => { frozen = t == null ? null : +t; if (frozen != null) { bannerKey = '#'; nightStage = -1; lastTc = frozen; } };

  // ---------------------------------------------------------------- ?troupe=<id> preview (core behaviour kept): loops
  // enter 4 → perform 6 → toRing 2 → ring 4 → finale 6 at the market centre, 120 BPM
  const PH = [['enter', 4], ['perform', 6], ['toRing', 2], ['ring', 4], ['finale', 6]];
  const LOOP = PH.reduce((a, p) => a + p[1], 0);
  let preview = null;
  async function startPreview(id) {
    stopPreview();
    const tr = await makeTroupe(id, 7);
    app.scene.add(tr.group);
    if (app.regions.addBlobs) app.regions.addBlobs(tr.group);
    const b = (REGIONS[id] ? REGIONS[id].ring : 86) * RAD;
    preview = { t0: performance.now() / 1000, T: { id, k: 0, S: 0, bearing: b, tr, s: newState(), ok: true } };
    api.active = true;
    const v = MARKET.ceremonyView, p = portrait() && v.posP ? v.posP : v.pos;
    app.cam.flyTo(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Vector3(v.tgt[0], v.tgt[1], v.tgt[2]), { dur: 2.5, raw: true });
  }
  function updatePreview(dt) {
    const T = preview.T, s = T.s, lt = ((performance.now() / 1000 - preview.t0) % LOOP + LOOP) % LOOP;
    let acc = 0; s.phase = 'finale'; s.t = 0;
    for (const [name, d] of PH) { if (lt < acc + d) { s.phase = name; s.t = lt - acc; break; } acc += d; }
    s.T = lt - 2; s.tc = lt + 10; s.dt = dt;
    const bt = lt / CEREMONY.BEAT, n = Math.floor(bt); s.beat.n = n; s.beat.f = bt - n; s.beat.bar = Math.floor(n / 4);
    s.intensity = { enter: 0.7, perform: 0.85, toRing: 0.5, ring: 0.35, finale: 1 }[s.phase];
    const half = CEREMONY.ARC_HALF * RAD;
    s.arc.r = MARKET.ringR; s.arc.a0 = T.bearing - half; s.arc.a1 = T.bearing + half; s.arc.spin = s.phase === 'finale' ? CEREMONY.RING_SPIN * s.t : 0;
    placeGroup(T);
    try { T.tr.update(s); } catch (e) { console.warn(`[ceremony] troupe ${T.id} update failed`, e); stopPreview(); }
  }
  function stopPreview() {
    if (!preview) return;
    app.scene.remove(preview.T.tr.group); if (app.blobs) app.blobs.untrackTree(preview.T.tr.group); try { preview.T.tr.dispose && preview.T.tr.dispose(); } catch (e) { /* ignore */ }
    preview = null; api.active = false;
  }
  const whenExplore = (fn) => {
    if (app.ui.mode() === 'explore') setTimeout(fn, 0);
    else { const off = app.ui.onMode((m) => { if (m === 'explore') { off && off(); setTimeout(fn, 0); } }); }
  };
  const pid = P.get('troupe');
  if (pid) whenExplore(() => startPreview(pid));
  // ?ceremony=local&t=<s>: run locally and seek
  if (P.get('ceremony') === 'local') {
    const t0 = Number(P.get('t')) || 0;
    whenExplore(() => { const now = serverNow(); start({ v: 1, type: 'start', id: 'urlrun', at: now - t0 * 1000 + (t0 ? 0 : 0), seed: 7 }); });
  }
  if (DEBUG) window.__cer = api;
  return api;
}

// ---------------------------------------------------------------- generic troupe (kit crowd in the culture's costumes)
// Used when a region's createTroupe is missing or throws. 1 draw call. Pose = f(state times) only.
const ITEMS = { weiwuer: ['drum', 'dutar'], menggu: [], han: ['fan', 'drum'], hui: [], zang: ['sleeve', 'khata'], man: ['drum'] };
function crowdTroupe(ctx, id, opts = {}) {
  const n = Math.max(4, Math.min(opts.members || 6, 12));
  const items = ITEMS[id] || [];
  const mem = [];
  for (let i = 0; i < n; i++) mem.push({ id, sex: i % 2 ? 'f' : 'm', variant: i % 3, item: items.length && i < items.length * 2 ? items[i % items.length] : undefined });
  const crowd = kit.crowd.createCrowd({ members: mem, maxCount: n, seed: opts.seed || 1, seg: 4 });
  crowd.mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(crowd.mesh);
  const o = { x: 0, y: 0, z: 0, heading: 0, anim: 'walk', phase: 0, speed: 1, amp: 1 };
  const col = (i) => ((i % 2) - 0.5) * 1.6, row = (i) => -Math.floor(i / 2) * 1.4 + (Math.ceil(n / 2) - 1) * 0.7;
  function update(s) {
    for (let i = 0; i < n; i++) {
      o.phase = i * 0.37; o.speed = 1; o.amp = s.intensity;
      if (s.phase === 'enter') { o.x = col(i); o.z = row(i); o.heading = 0; o.anim = 'walk'; }
      else if (s.phase === 'perform') {
        const a = (i / n) * Math.PI * 2 + s.t * 0.6; o.x = Math.sin(a) * 2.4; o.z = Math.cos(a) * 2.4; o.heading = a + Math.PI / 2; o.anim = i % 2 ? 'dance' : 'circle';
      } else {
        const b = s.arc.a0 + (s.arc.a1 - s.arc.a0) * ((i + 0.5) / n) + s.arc.spin;
        const ax = Math.sin(b) * s.arc.r, az = -Math.cos(b) * s.arc.r;
        if (s.phase === 'toRing') {
          const e = ss(s.t / 2), a = (i / n) * Math.PI * 2 + 3.6;
          o.x = Math.sin(a) * 2.4 + (ax - Math.sin(a) * 2.4) * e; o.z = Math.cos(a) * 2.4 + (az - Math.cos(a) * 2.4) * e; o.anim = 'walk';
          o.heading = Math.atan2(ax - Math.sin(a) * 2.4, az - Math.cos(a) * 2.4);
        } else { o.x = ax; o.z = az; o.heading = Math.atan2(-ax, -az); o.anim = s.phase === 'ring' ? 'clap' : 'dance'; }
      }
      o.y = 0;
      crowd.set(i, o);
    }
    crowd.update(s.tc);
  }
  return { group, footprint: { w: 3.2, d: Math.ceil(n / 2) * 1.4 }, members: n, update, dispose() { crowd.dispose(); } };
}
