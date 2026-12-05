// core: detail tiers, adaptive DPR, renderer.info accounting over ALL passes (shadow + post), ?debug HUD, perf().
// PLAN §3.1: phones boot at tier 0 / DPR 1.0 and only climb after ≥ upAboveFps held upHoldSec (DPR first, then tier 1);
// drops at < downBelowFps. Desktop starts at tier 2.
import { DPR, TIERS } from '../contracts.js';

export function createPerf({ renderer, params, MOBILE, HIGH, onDpr }) {
  renderer.info.autoReset = false; // reset once per frame by begin() → counts include the shadow pass and post passes
  const devPR = window.devicePixelRatio || 1;
  const maxPR = MOBILE ? Math.min(devPR, DPR.phoneMax) : Math.min(devPR, DPR.deskMax);
  const minPR = Math.min(maxPR, MOBILE ? DPR.phoneMin : DPR.deskMin);
  const maxTier = MOBILE ? TIERS.MID : TIERS.HIGH;
  let pr = MOBILE ? Math.min(maxPR, DPR.phoneStart) : maxPR;
  let tier = MOBILE ? TIERS.phoneStart : TIERS.deskStart;
  const adapt = !params.has('noadapt');
  const tierCbs = [];
  let probing = false, acc = 0, frames = 0, fastFor = 0, fps = 60, fpsAcc = 0, fpsN = 0;
  const last = { calls: 0, tris: 0, points: 0, lines: 0, ms: 0 };
  let msAcc = 0, msN = 0;
  renderer.setPixelRatio(pr);

  function setPR(v) { pr = Math.round(v * 100) / 100; renderer.setPixelRatio(pr); onDpr && onDpr(pr); }
  function setTier(t) {
    if (t === tier) return; tier = t;
    for (const cb of tierCbs) { try { cb(t); } catch (e) { console.warn('[perf] onTier callback failed', e); } }
  }

  let hud = null, hudTick = 0, extra = null, t0 = 0;
  if (params.has('debug')) { hud = document.createElement('div'); hud.id = 'hud'; document.body.appendChild(hud); }

  return {
    get tier() { return tier; },
    get pr() { return pr; },
    onTier(cb) { tierCbs.push(cb); },
    setTier,
    startProbe() { probing = adapt; acc = 0; frames = 0; fastFor = 0; },
    /** Idle-throttled frames must not be read as "slow": main pauses the probe while idle. */
    pauseProbe(on) { if (on) { acc = 0; frames = 0; } probing = adapt && !on; },
    setHudExtra(fn) { extra = fn; },
    begin() { renderer.info.reset(); t0 = performance.now(); },
    end(dt) {
      const r = renderer.info.render;
      last.calls = r.calls; last.tris = r.triangles; last.points = r.points; last.lines = r.lines;
      msAcc += performance.now() - t0; msN++;
      fpsAcc += dt; fpsN++;
      if (fpsAcc >= 0.5) { fps = fpsN / fpsAcc; last.ms = msAcc / msN; fpsAcc = 0; fpsN = 0; msAcc = 0; msN = 0; }
      if (probing) {
        acc += dt; frames++;
        if (acc >= DPR.probeSec) {
          const f = frames / acc;
          if (f >= DPR.upAboveFps) fastFor += acc; else fastFor = 0;
          acc = 0; frames = 0;
          if (f < DPR.downBelowFps && pr > minPR + 1e-3) setPR(Math.max(minPR, pr - 0.25));
          else if (f < DPR.tierDownBelowFps && pr <= minPR + 1e-3 && tier > TIERS.LOW) setTier(tier - 1);
          else if (fastFor >= DPR.upHoldSec) {
            fastFor = 0;
            if (pr < maxPR - 1e-3) setPR(Math.min(maxPR, pr + 0.25));
            else if (tier < maxTier) setTier(tier + 1);
          }
        }
      }
      if (hud && (hudTick -= dt) <= 0) {
        hudTick = 0.25;
        const m = renderer.info.memory;
        hud.textContent = `fps ${fps.toFixed(0)}  ${last.ms.toFixed(1)} ms  calls ${last.calls}  tris ${(last.tris / 1000).toFixed(0)}k\nDPR ${pr}  tier ${tier}  geo ${m.geometries}  tex ${m.textures}` + (extra ? '\n' + extra() : '');
      }
    },
    /** Last frame's totals (all passes) + state. ms = CPU time of update+render (JS side). */
    perf() {
      const m = renderer.info.memory;
      return { calls: last.calls, tris: last.tris, points: last.points, lines: last.lines, ms: +last.ms.toFixed(2), fps: Math.round(fps), dpr: pr, tier, geometries: m.geometries, textures: m.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0 };
    },
  };
}
