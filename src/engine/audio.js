// core: AudioHub (PLAN §11). One AudioContext created on the first gesture, resumed on pointerdown/touchend/click (iOS-safe),
// master → compressor → out, buses beds / ambience / music / ceremony, sound OFF by default.
// Wave 4 (AUDIO-ENGINE): no exploring sounds switch with the region any more. The biome noise beds, the region ambiences
// (registerAmbience is kept as a no-op for old callers) and music.ambient phrases are gone; one continuous soundtrack
// (features/music.js) plays on the `music` bus everywhere, ducks for culture clips and fades out for the ceremony.
export function createAudio() {
  const hub = {
    ctx: null, unlocked: false, muted: true, music: null,
    _bus: {}, _cbs: [], _muteCbs: [], _beds: null,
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
    const cbs = hub._cbs; hub._cbs = [];
    for (const cb of cbs) { try { cb(ctx); } catch (e) { console.warn('[audio] onUnlock callback failed', e); } }
  };
  for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, hub.unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hub.unlocked) kick(hub.ctx); });

  hub.setMuted = (on) => {
    hub.muted = on;
    if (master) master.gain.setTargetAtTime(on ? 0 : 1, hub.ctx.currentTime, 0.25);
    for (const cb of hub._muteCbs) { try { cb(on); } catch (e) { console.warn('[audio] onMute callback failed', e); } }
  };
  /** cb(muted) on every setMuted (called inside the gesture that turned sound on, so media elements may start there). */
  hub.onMute = (cb) => { hub._muteCbs.push(cb); };

  /** Region ambiences were removed in wave 4 (one world soundtrack instead); kept so old region code stays harmless. */
  hub.registerAmbience = () => {};

  /** per ~0.2 s from main while sound is on. */
  hub.update = (dt) => { if (hub.music && hub.music.update) { try { hub.music.update(dt); } catch (e) { /* stub-safe */ } } };
  return hub;
}
