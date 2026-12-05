// core: detail tiers, frame cadence, DPR, renderer.info accounting over ALL passes (shadow + post), ?debug HUD, perf().
// PERF-IOS (owner: "no hitches, no popping, for every user"): ONE quality profile per session.
//  - Structure (tier → shadows, counts, post) is chosen at boot and held: phones run the tier-0 look for the whole session
//    (no shadow map; contact masks + blobs), desktop starts at tier 2. A tier change relinks every lit shader, so it never
//    happens in view: a desktop drop is only queued, and applied at the next natural cut (flight start, card open, intro end).
//  - Only resolution adapts, in small steps, also only at cuts, with hysteresis (≥ 5 s over budget to step down, ≥ 10 s
//    clean to step up), frozen after 3 reversals. Busy frames (prewarm / region builds) and the OS 30 fps cap (iOS Low Power
//    Mode: intervals at 33 ms while the CPU is idle) are never read as overload.
//  - Cadence: 60 fps target (a 90/120 Hz screen renders every other vsync). A device that can't hold 60 even at the lowest
//    DPR switches to a clean 30 at a cut (no wandering 40–55).
//  - The profile is remembered (localStorage) so the next visit starts at the right DPR / cadence from the first frame.
import { DPR, TIERS } from '../contracts.js';

const KEY = 'mz.perf.v2';
const STEP = 0.15;

export function createPerf({ renderer, params, MOBILE, HIGH, onDpr, prof = null }) {
  renderer.info.autoReset = false; // reset once per frame by begin() → counts include the shadow pass and post passes
  const devPR = window.devicePixelRatio || 1;
  const maxPR = MOBILE ? Math.min(devPR, DPR.phoneMax) : Math.min(devPR, DPR.deskMax);
  const minPR = Math.min(maxPR, MOBILE ? DPR.phoneMin : DPR.deskMin);
  const adapt = !params.has('noadapt');
  let saved = null;
  try { saved = adapt ? JSON.parse(localStorage.getItem(KEY) || 'null') : null; } catch (e) { saved = null; }
  if (saved && (saved.m !== MOBILE || !(saved.pr > 0))) saved = null;
  const clampPR = (v) => Math.round(Math.min(maxPR, Math.max(minPR, v)) * 100) / 100;
  let pr = saved ? clampPR(saved.pr) : MOBILE ? Math.min(maxPR, DPR.phoneStart) : maxPR;
  let cap = saved && saved.cap === 30 ? 30 : 60;
  let tier = MOBILE ? TIERS.LOW : TIERS.deskStart, pendingTier = null;
  const tierCbs = [];
  // evidence (seconds), gathered per window of non-busy frames; acted on only at cut()
  let probing = false, busy = false, winT = 0, winN = 0, winSlow = 0, winCap = 0, cpuAcc = 0, overFor = 0, goodFor = 0;
  let lastMove = 0, reversals = 0, frozen = false, cuts = 0;
  let fps = 60, fpsAcc = 0, fpsN = 0;
  const last = { calls: 0, tris: 0, points: 0, lines: 0, ms: 0 };
  let msAcc = 0, msN = 0, cpu = 0;
  renderer.setPixelRatio(pr);

  const save = () => { try { if (adapt) localStorage.setItem(KEY, JSON.stringify({ m: MOBILE, pr, cap })); } catch (e) { /* private mode */ } };
  function setPR(v) {
    v = clampPR(v); if (v === pr) return;
    if (prof) prof.event('pr', { from: pr, to: v });
    pr = v; renderer.setPixelRatio(pr); onDpr && onDpr(pr);
  }
  function setTier(t) {
    if (t === tier) return; tier = t; pendingTier = null;
    for (const cb of tierCbs) { try { cb(t); } catch (e) { console.warn('[perf] onTier callback failed', e); } }
  }
  function move(dir) { // dir −1 down, +1 up
    if (lastMove && dir !== lastMove && ++reversals >= 3) frozen = true;
    lastMove = dir;
  }

  /** Natural cut (camera flight starts, a card opens, the intro hands over): the only moment quality may change. */
  function cut() {
    cuts++;
    if (!adapt) return;
    if (pendingTier !== null) { setTier(pendingTier); overFor = goodFor = 0; return; }
    if (frozen && overFor < 20) return;
    if (overFor >= 5) {
      if (pr > minPR + 1e-3) { setPR(pr - STEP); move(-1); }
      else if (!MOBILE && tier > TIERS.LOW) setTier(tier - 1);
      else if (cap === 60) { cap = 30; if (prof) prof.event('cap', { to: 30 }); }
      overFor = goodFor = 0; save();
    } else if (cap === 60 && !frozen && goodFor >= (cuts <= 1 ? 4 : 10) && pr < maxPR - 1e-3) {
      setPR(pr + STEP); move(1); overFor = goodFor = 0; save();
    }
  }

  let hud = null, hudTick = 0, extra = null, t0 = 0;
  if (params.has('debug')) { hud = document.createElement('div'); hud.id = 'hud'; document.body.appendChild(hud); }

  return {
    get tier() { return tier; },
    get pr() { return pr; },
    /** target frame rate: 60, or a clean 30 on a device that can't hold 60 */
    get cap() { return cap; },
    onTier(cb) { tierCbs.push(cb); },
    setTier,
    cut,
    startProbe() { probing = adapt; winT = winN = winSlow = winCap = cpuAcc = 0; },
    /** Idle-throttled frames must not be read as "slow": main pauses the probe while idle. */
    pauseProbe(on) { winT = winN = winSlow = winCap = cpuAcc = 0; probing = adapt && !on; },
    /** this frame did deliberate background work (prewarm, region build): not evidence either way */
    setBusy(on) { busy = on; },
    setHudExtra(fn) { extra = fn; },
    begin() { renderer.info.reset(); t0 = performance.now(); },
    /** dt = rAF-timestamp interval of this rendered frame (s) */
    end(dt) {
      const r = renderer.info.render;
      last.calls = r.calls; last.tris = r.triangles; last.points = r.points; last.lines = r.lines;
      cpu = performance.now() - t0;
      msAcc += cpu; msN++;
      fpsAcc += dt; fpsN++;
      if (fpsAcc >= 0.5) { fps = fpsN / fpsAcc; last.ms = msAcc / msN; fpsAcc = 0; fpsN = 0; msAcc = 0; msN = 0; }
      const iv = dt * 1000, target = 1000 / cap;
      if (probing && !busy && iv < 250) {
        winT += dt; winN++; cpuAcc += cpu;
        if (iv > target * 1.25) winSlow++;
        if (cap === 60 && iv > 28 && iv < 38) winCap++;
        if (winT >= DPR.probeSec) {
          const slow = winSlow / winN, cpuMed = cpuAcc / winN;
          // iOS Low Power Mode / OS cap: steady 30 with an idle CPU → hold quality (degrading would not buy a single frame)
          const capped = winCap / winN > 0.8 && cpuMed < 8;
          if (capped) { overFor = goodFor = 0; }
          else if (slow > 0.2) { overFor += winT; goodFor = 0; if (!MOBILE && overFor >= 10 && pr <= minPR + 1e-3 && tier > TIERS.LOW) pendingTier = tier - 1; }
          else if (slow < 0.03) { goodFor += winT; overFor = 0; }
          winT = winN = winSlow = winCap = cpuAcc = 0;
        }
      }
      if (hud && (hudTick -= dt) <= 0) {
        hudTick = 0.25;
        const m = renderer.info.memory;
        hud.textContent = `fps ${fps.toFixed(0)}  ${last.ms.toFixed(1)} ms  calls ${last.calls}  tris ${(last.tris / 1000).toFixed(0)}k\nDPR ${pr}  tier ${tier}  cap ${cap}  geo ${m.geometries}  tex ${m.textures}  ev +${overFor.toFixed(0)}/-${goodFor.toFixed(0)}${frozen ? ' F' : ''}` + (extra ? '\n' + extra() : '');
      }
    },
    /** Last frame's totals (all passes) + state. ms = CPU time of update+render (JS side). */
    perf() {
      const m = renderer.info.memory;
      return { calls: last.calls, tris: last.tris, points: last.points, lines: last.lines, ms: +last.ms.toFixed(2), fps: Math.round(fps), dpr: pr, tier, cap, geometries: m.geometries, textures: m.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0 };
    },
  };
}
