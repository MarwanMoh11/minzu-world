// core: AudioHub (PLAN §11). One AudioContext created on the first gesture, resumed on pointerdown/touchend/click (iOS-safe), master → compressor → out,
// buses beds / ambience / music / ceremony, sound OFF by default, procedural biome beds, region ambiences, music slot.
const BED_KINDS = ['wind', 'water', 'cold', 'crowd'];
// which bed each biome feeds (weights from biomeAt at the camera)
const BED_OF = { steppe: { wind: 1 }, plateau: { wind: 1 }, oasis: { wind: 0.7 }, watertown: { water: 1 }, snowforest: { cold: 1 }, market: { crowd: 1 }, loess: { crowd: 0.6, wind: 0.4 }, wild: { wind: 0.6 } };

export function createAudio() {
  const hub = {
    ctx: null, unlocked: false, muted: true, music: null,
    _bus: {}, _cbs: [], _amb: new Map(), _beds: null,
  };
  let master = null;

  hub.bus = (name) => (hub._bus[name] || (master ? hub._bus.master : null));
  hub.onUnlock = (cb) => { if (hub.unlocked) cb(hub.ctx); else hub._cbs.push(cb); };

  const silent = (ctx) => { try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* ignore */ } };
  const kick = (ctx) => { if (ctx.state !== 'running') { silent(ctx); try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } } };
  hub.running = () => !!(hub.ctx && hub.ctx.state === 'running');
  /** cb() once the context is actually running (iOS: after a touchend/click gesture), immediately if it already is. */
  hub.whenRunning = (cb) => {
    if (hub.running()) { cb(hub.ctx); return; }
    const arm = (ctx) => { const go = () => { if (ctx.state !== 'running') return; ctx.removeEventListener('statechange', go); cb(ctx); }; ctx.addEventListener('statechange', go); };
    if (hub.ctx) arm(hub.ctx); else hub.onUnlock(arm);
  };

  // iOS Safari only unlocks Web Audio inside touchend / click (not pointerdown/touchstart): try on all of them, every time
  // until the context runs (it can also be suspended/interrupted later, e.g. after the page was in the background).
  hub.unlock = () => {
    if (hub.unlocked) { kick(hub.ctx); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    hub.ctx = ctx;
    kick(ctx);                                                     // silent 1-sample buffer + resume() inside the gesture
    master = ctx.createGain(); master.gain.value = hub.muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    hub._bus.master = master;
    for (const n of ['beds', 'ambience', 'music', 'ceremony']) { const g = ctx.createGain(); g.gain.value = n === 'beds' ? 0.55 : 1; g.connect(master); hub._bus[n] = g; }
    hub.unlocked = true;
    // biome noise beds (wind/water/cold/crowd) are off: the user asked for soft music only (makeBeds kept for reference)
    hub._beds = null;
    for (const [id, a] of hub._amb) startAmb(id, a);
    const cbs = hub._cbs; hub._cbs = [];
    for (const cb of cbs) { try { cb(ctx); } catch (e) { console.warn('[audio] onUnlock callback failed', e); } }
  };
  for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, hub.unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hub.unlocked) kick(hub.ctx); });

  hub.setMuted = (on) => {
    hub.muted = on;
    if (master) master.gain.setTargetAtTime(on ? 0 : 1, hub.ctx.currentTime, 0.25);
  };

  /** factory(hub) → { output: AudioNode, update?(level), stop?(), music?: boolean } — crossfaded by distance (see update). */
  hub.registerAmbience = (id, factory) => {
    const a = { factory, inst: null, gain: null, music: false };
    hub._amb.set(id, a);
    if (hub.unlocked) startAmb(id, a);
  };
  function startAmb(id, a) {
    try {
      a.gain = hub.ctx.createGain(); a.gain.gain.value = 0; a.gain.connect(hub._bus.ambience);
      a.inst = a.factory(hub) || null;
      if (a.inst && a.inst.output) a.inst.output.connect(a.gain);
      a.music = !!(a.inst && a.inst.music);
    } catch (e) { console.warn(`[audio] ambience ${id} failed`, e); a.inst = null; }
  }

  /** per ~0.2 s from main: biome weights at the camera + region proximity levels {id: 0..1}. */
  let tick = 0;
  hub.update = (dt, biomeW, biomeOf, levels) => {
    if (!hub.unlocked || hub.muted) return;

    const t = hub.ctx.currentTime, want = { wind: 0, water: 0, cold: 0, crowd: 0 };
    for (const id in biomeW) { const m = BED_OF[biomeOf(id)] || BED_OF.wild; for (const k in m) want[k] += m[k] * biomeW[id]; }
    if (hub._beds) for (const k of BED_KINDS) hub._beds[k].gain.setTargetAtTime(Math.min(1, want[k]) * 0.5, t, 0.6);
    for (const [id, a] of hub._amb) {
      const lv = levels[id] || 0;
      if (a.gain) a.gain.gain.setTargetAtTime(lv, t, 0.5);
      if (a.inst && a.inst.update) { try { a.inst.update(lv); } catch (e) { /* keep going */ } }
    }
    // a region with its own music ambience (menggu) covers the area: no extra phrases on top of it
    let covered = false;
    for (const [id, a] of hub._amb) if (a.music && (levels[id] || 0) > 0.3) covered = true;
    if (!covered && hub.music && hub.music.ambient) for (const id in levels) {
      const a = hub._amb.get(id);
      if (a && a.music) continue;
      try { hub.music.ambient(id, levels[id]); } catch (e) { /* stub-safe */ }
    }
  };
  return hub;
}

function noiseBuffer(ctx, sec, brown) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return b;
}
function makeBeds(ctx, out) {
  const beds = {};
  const src = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
  const lfo = (target, f, depth, base) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = depth; o.connect(g).connect(target); target.value = base; o.start(); };
  const brown = noiseBuffer(ctx, 4, true), white = noiseBuffer(ctx, 3, false);
  // wind: brown noise, low-pass swept slowly
  { const s = src(brown), f = ctx.createBiquadFilter(); f.type = 'lowpass'; lfo(f.frequency, 0.07, 260, 420);
    const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(out); beds.wind = g; }
  // water: band-passed white noise with a gentle swell
  { const s = src(white), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; lfo(f.frequency, 0.13, 300, 900);
    const g = ctx.createGain(); g.gain.value = 0; const sw = ctx.createGain(); lfo(sw.gain, 0.2, 0.25, 0.6); s.connect(f).connect(sw).connect(g).connect(out); beds.water = g; }
  // cold wind: thinner, higher, whistling
  { const s = src(white), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; lfo(f.frequency, 0.05, 500, 1400);
    const g = ctx.createGain(); g.gain.value = 0; const v = ctx.createGain(); v.gain.value = 0.6; s.connect(f).connect(v).connect(g).connect(out); beds.cold = g; }
  // crowd murmur: band-passed brown noise with syllable-rate amplitude flutter
  { const s = src(brown), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 1.2;
    const am = ctx.createGain(); lfo(am.gain, 3.1, 0.25, 0.7); const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(am).connect(g).connect(out); beds.crowd = g; }
  return beds;
}
