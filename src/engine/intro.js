// core (W4 CAMERA): the opening fly-through. One continuous spline over the six cultures' centrepieces in PLAN order
// (维吾尔 → 蒙古 → 汉 → 回 → 藏 → 满), ending in an overview of the market; a soft screen-space caption names each culture
// (zh · pinyin · ar) as it passes — no marker in the world. At the end «开始探索 · ابدأ الاستكشاف» hands over control (by itself
// after AUTO_GO s, so a ceremony / feature waiting for explore mode is never blocked by an untouched phone).
// Phones: the culture being passed and the next one are pinned (≤ 2 pins) and the one after is pre-built hidden (ensure);
// if a region is still building as the camera arrives, the flight eases down (never stops) for up to 5 s.
// Everything is precomputed once (samples of position / look target / time); update() only interpolates (no allocation).
import * as THREE from 'three';
import { REGIONS, REGION_ORDER, PALETTE } from '../contracts.js';
import { STR } from '../i18n.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const N = 1400;          // path samples
const FLIGHT = 24;       // s at rate 1 (≈ 3.2 s per culture + approach + landing)
const CAP = [-1.5, 0.9];  // caption window around each pass (s): the approach, when the centrepiece fills the view
const PITCH = Math.tan(THREE.MathUtils.degToRad(40)); // gaze never steeper than 40° down (no staring at the ground when passing over)
const AUTO_GO = 20;      // s on the prompt without a tap → hand over anyway (a ceremony / feature waiting for explore mode)
const EXPLORE = STR.explore;

/**
 * @param {{camera, target:THREE.Vector3, heightAt, regions:()=>Object, isPortrait:()=>boolean, endPose:{pos,tgt}, MOBILE:boolean,
 *          onHandover:(pose)=>void}} o
 */
export function createIntro(o) {
  const { camera, target, heightAt, endPose } = o;
  const ids = REGION_ORDER;
  const R = () => o.regions && o.regions();

  // ---------------------------------------------------------------- knots: start → pass_k (+ high mid points) → overview
  const endTgt = endPose.tgt.clone();
  const endPos = endPose.tgt.clone().add(endPose.pos.clone().sub(endPose.tgt).multiplyScalar(2.3)); endPos.y += 14;
  const start = V(70, 150, 190);
  const portrait = !!(o.isPortrait && o.isPortrait());
  const look = ids.map((id) => {
    const L = REGIONS[id], c = L.center, tg = (L.introPass || L.homeView).tgt, t = V(c[0] + tg[0], 0, c[1] + tg[2]);
    t.y = heightAt(t.x, t.z) + tg[1];
    return t;
  });
  // fly-by: each pass point sits beside its centrepiece, perpendicular to the direction of travel (previous → next look point),
  // on the side of the culture's own best view (homeView), so the path never crosses over a centrepiece and the gaze stays a
  // gentle ≈ 20–25° down; far and low enough that small camps (蒙古) stay in frame
  // hand-picked pose (REGIONS[id].introPass: centrepiece fully framed, gaze ≈ −12…−18°, clear foreground) when the layout has one
  const pass = ids.map((id, k) => {
    const L = REGIONS[id], hv = L.homeView, t = look[k], ip = L.introPass;
    if (ip) { const q = portrait && ip.posP ? ip.posP : ip.pos, c = L.center, p = V(c[0] + q[0], 0, c[1] + q[2]); p.y = heightAt(p.x, p.z) + q[1]; return p; }
    const a = k ? look[k - 1] : start, b = k < ids.length - 1 ? look[k + 1] : endTgt;
    let tx = b.x - a.x, tz = b.z - a.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    let hx = hv.pos[0] - hv.tgt[0], hz = hv.pos[2] - hv.tgt[2]; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
    let px = -tz, pz = tx; if (px * hx + pz * hz < 0) { px = -px; pz = -pz; }
    let dx = px + 0.35 * hx, dz = pz + 0.35 * hz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const D = clamp(hl * 1.5, 58, 85), p = V(t.x + dx * D, 0, t.z + dz * D);
    p.y = Math.max(heightAt(p.x, p.z), t.y) + 23;
    return p;
  });
  const maxGround = (a, b) => { let m = -1e9; for (let i = 0; i <= 10; i++) { const k = i / 10; m = Math.max(m, heightAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)); } return m; };
  const mid = (a, b) => { const m = a.clone().lerp(b, 0.5), d = Math.hypot(b.x - a.x, b.z - a.z); m.y = Math.max(Math.max(a.y, b.y) + clamp(0.15 * d, 25, 70), maxGround(a, b) + 45); return m; };
  const knots = [start], passKnot = [];
  for (let k = 0; k < pass.length; k++) {
    if (k > 0) knots.push(mid(pass[k - 1], pass[k]));
    const lead = REGIONS[ids[k]].introPass ? 16 : 0; // hand-picked pose: glide level through it (lead-in / lead-out knots), not mid-dive
    let fx = 0, fz = 0;
    if (lead) { const a = k ? pass[k - 1] : start, b = k < pass.length - 1 ? pass[k + 1] : endPos; fx = b.x - a.x; fz = b.z - a.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; }
    if (lead) knots.push(V(pass[k].x - fx * lead, pass[k].y + 1.5, pass[k].z - fz * lead));
    passKnot.push(knots.length); knots.push(pass[k]);
    if (lead) knots.push(V(pass[k].x + fx * lead, pass[k].y + 1.5, pass[k].z + fz * lead));
  }
  knots.push(mid(pass[pass.length - 1], endPos), endPos);
  const curve = new THREE.CatmullRomCurve3(knots, false, 'centripetal');

  // ---------------------------------------------------------------- samples: position, arc length
  const pos = new Float32Array(N * 3), lk = new Float32Array(N * 3), arc = new Float32Array(N), time = new Float32Array(N);
  const p = V();
  for (let i = 0; i < N; i++) {
    curve.getPoint(i / (N - 1), p);
    p.y = Math.max(p.y, heightAt(p.x, p.z) + 10);
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    arc[i] = i ? arc[i - 1] + Math.hypot(p.x - pos[i * 3 - 3], p.y - pos[i * 3 - 2], p.z - pos[i * 3 - 1]) : 0;
  }
  const S = arc[N - 1];
  // arc position of each pass = closest sample to its knot
  const sPass = passKnot.map((j, k) => {
    let best = 0, bd = 1e9;
    for (let i = 0; i < N; i++) { const d = Math.hypot(pos[i * 3] - pass[k].x, pos[i * 3 + 2] - pass[k].z); if (d < bd) { bd = d; best = i; } }
    return arc[best];
  });
  const sig = sPass.map((s, k) => clamp(0.3 * Math.min(k ? s - sPass[k - 1] : s, k < sPass.length - 1 ? sPass[k + 1] - s : S - s), 45, 110));
  const lastLeg = S - sPass[sPass.length - 1];

  // ---------------------------------------------------------------- look targets: the centrepiece near a pass, the way ahead between
  const wsum = new Float32Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = arc[i];
    while (j < N - 1 && arc[j] < s + 85) j++;
    const ax = pos[j * 3], az = pos[j * 3 + 2], ay = heightAt(ax, az) + 2;
    let w = 0, x = 0, y = 0, z = 0;
    for (let k = 0; k < look.length; k++) {
      const wk = Math.exp(-(((s - sPass[k] + 0.25 * sig[k]) / sig[k]) ** 2)); // centred a little before the pass: the gaze moves on as we fly over
      w += wk; x += wk * look[k].x; y += wk * look[k].y; z += wk * look[k].z;
    }
    const we = ss(S - 0.55 * lastLeg, S, s);
    const a = (0.15 * (1 - Math.min(1, w)) + 1.2 * Math.max(0, 1 - w - we)) * (1 - we); // at a pass the gaze rests on the centrepiece
    const tot = a + w + we * 4;
    lk[i * 3] = (a * ax + x + we * 4 * endTgt.x) / tot;
    lk[i * 3 + 1] = (a * ay + y + we * 4 * endTgt.y) / tot;
    lk[i * 3 + 2] = (a * az + z + we * 4 * endTgt.z) / tot;
    wsum[i] = Math.min(1, w);
  }
  // pitch limit: a look point too steeply below slides forward along the flight direction, just far enough for 40° down
  // (continuous: zero shift at the limit, so the gaze never flips when flying over a centrepiece)
  for (let i = 0; i < N; i++) {
    const a = i * 3, dx = lk[a] - pos[a], dy = lk[a + 1] - pos[a + 1], dz = lk[a + 2] - pos[a + 2];
    const nd = -dy / PITCH;
    if (dy >= 0 || dx * dx + dz * dz >= nd * nd) continue;
    const b = Math.min(i + 1, N - 1) * 3, c = Math.max(i - 1, 0) * 3;
    let fx = pos[b] - pos[c], fz = pos[b + 2] - pos[c + 2]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const hf = dx * fx + dz * fz, u = -hf + Math.sqrt(hf * hf - (dx * dx + dz * dz) + nd * nd);
    lk[a] += fx * u; lk[a + 2] += fz * u;
  }
  // two box-filter passes (±18 samples) so the gaze never snaps
  const tmpA = new Float32Array(N * 3);
  for (let pass2 = 0; pass2 < 2; pass2++) {
    tmpA.set(lk);
    for (let i = 1; i < N - 1; i++) {
      const r = Math.min(18, i, N - 1 - i);
      for (let c = 0; c < 3; c++) { let acc = 0; for (let q = -r; q <= r; q++) acc += tmpA[(i + q) * 3 + c]; lk[i * 3 + c] = acc / (2 * r + 1); }
    }
  }

  // ---------------------------------------------------------------- time: slower at each centrepiece, eased start and landing
  time[0] = 0;
  for (let i = 1; i < N; i++) {
    const s = arc[i], v = (1 - 0.7 * wsum[i]) * (0.25 + 0.75 * ss(0, 70, s)) * (0.12 + 0.88 * ss(0, 150, S - s));
    time[i] = time[i - 1] + (arc[i] - arc[i - 1]) / Math.max(0.05, v);
  }
  const k0 = FLIGHT / time[N - 1];
  for (let i = 0; i < N; i++) time[i] *= k0;
  const idxAt = (s) => { let i = 0; while (i < N - 1 && arc[i] < s) i++; return i; };
  const tPass = sPass.map((s) => time[idxAt(s)]);

  // ---------------------------------------------------------------- DOM: caption + prompt (css/intro.css)
  const cap = document.createElement('div'); cap.id = 'intro-cap'; cap.setAttribute('aria-live', 'polite');
  cap.innerHTML = '<div class="zh"></div><div class="bar"></div><div class="py"></div><div class="ar" dir="rtl" lang="ar"></div>';
  const go = document.createElement('button'); go.id = 'intro-go'; go.type = 'button';
  go.innerHTML = `<span class="zh"></span><span class="py"></span><span class="ar" dir="rtl" lang="ar"></span>`;
  go.querySelector('.zh').textContent = EXPLORE.zh; go.querySelector('.py').textContent = EXPLORE.py || ''; go.querySelector('.ar').textContent = EXPLORE.ar;
  document.body.append(cap, go);
  let capK = -1;
  function caption(k) {
    if (k === capK) return;
    capK = k;
    if (k < 0) { cap.classList.remove('on'); return; }
    const L = REGIONS[ids[k]];
    cap.querySelector('.zh').textContent = L.zh; cap.querySelector('.py').textContent = L.py; cap.querySelector('.ar').textContent = L.ar;
    cap.style.setProperty('--cap', (PALETTE[ids[k]] || {}).accent || '#D9A441');
    cap.classList.add('on'); // captions never follow each other directly (gap between passes): no forced reflow needed
  }

  // ---------------------------------------------------------------- region pins (≤ 2) + one-leg-ahead pre-build
  const pinned = new Set();
  let stage = -1;
  function setStage(k) {
    stage = k;
    const r = R(); if (!r) return;
    const want = new Set(k < ids.length ? [ids[k], ids[k + 1]].filter(Boolean) : []);
    for (const id of [...pinned]) if (!want.has(id)) { r.pin(id, false); pinned.delete(id); }
    for (const id of want) if (!pinned.has(id)) { r.pin(id, true); pinned.add(id); }
    if (ids[k + 2]) Promise.resolve(r.ensure(ids[k + 2])).catch(() => {});
  }
  setStage(0);

  // ---------------------------------------------------------------- run
  let phase = 'fly', t = 0, rate = 1, idx = 0, drift = 0, promptT = 0, titleDocked = false, ended = false;
  const stall = new Float32Array(ids.length);
  function place(tt) {
    while (idx < N - 2 && time[idx + 1] <= tt) idx++;
    while (idx > 0 && time[idx] > tt) idx--;
    const f = clamp((tt - time[idx]) / Math.max(1e-6, time[idx + 1] - time[idx]), 0, 1), a = idx * 3, b = a + 3;
    camera.position.set(pos[a] + (pos[b] - pos[a]) * f, pos[a + 1] + (pos[b + 1] - pos[a + 1]) * f, pos[a + 2] + (pos[b + 2] - pos[a + 2]) * f);
    target.set(lk[a] + (lk[b] - lk[a]) * f, lk[a + 1] + (lk[b + 1] - lk[a + 1]) * f, lk[a + 2] + (lk[b + 2] - lk[a + 2]) * f);
  }
  place(0);
  camera.lookAt(target);

  function cleanup() {
    if (ended) return; ended = true;
    const r = R();
    if (r) for (const id of pinned) r.pin(id, false);
    pinned.clear();
    cap.remove(); go.remove();
    const title = document.getElementById('title'); if (title) title.classList.add('docked');
  }
  function handover() {
    if (ended) return;
    cleanup();
    o.onHandover({ pos: endPose.pos.clone(), tgt: endPose.tgt.clone() });
  }
  go.addEventListener('click', handover);

  function update(dt) {
    if (ended) return;
    if (phase === 'fly') {
      // the culture ahead is not built yet (slow phone / network): ease down instead of passing its far proxy
      let k = 0; while (k < ids.length - 1 && tPass[k] < t - 0.3) k++;
      const r = R();
      const wait = r && t > tPass[k] - 1.5 && t < tPass[k] + 0.3 && !r.isShown(ids[k]) && stall[k] < 5;
      if (wait) stall[k] += dt;
      rate += ((wait ? 0.2 : 1) - rate) * (1 - Math.exp(-dt * 3));
      t = Math.min(FLIGHT, t + dt * rate);
      place(t);
      for (let q = stage + 1; q <= ids.length; q++) if (q === ids.length ? t > tPass[ids.length - 1] + 1.6 : t > tPass[q] - 1.7) setStage(q);
      let c = -1; for (let q = 0; q < ids.length; q++) if (t > tPass[q] + CAP[0] && t < tPass[q] + CAP[1]) c = q;
      caption(c);
      if (!titleDocked && t > tPass[0] - 1.8) { titleDocked = true; const el = document.getElementById('title'); if (el) el.classList.add('show', 'docked'); }
      if (t >= FLIGHT) {
        phase = 'prompt'; caption(-1); setStage(ids.length);
        const sk = document.getElementById('skip'); if (sk) sk.classList.add('gone');
        go.classList.add('on');
      }
    } else { // waiting for «开始探索»: a very slow drift around the market keeps the overview alive
      promptT += dt;
      if (promptT > AUTO_GO) { handover(); return; }
      drift = Math.min(1, drift + dt * 0.5);
      const a = 0.018 * dt * drift, c = Math.cos(a), s = Math.sin(a), x = camera.position.x - target.x, z = camera.position.z - target.z;
      camera.position.x = target.x + x * c + z * s; camera.position.z = target.z - x * s + z * c;
    }
  }

  return {
    update,
    /** Skip: jump to the hand-over pose (the start pose), no prompt. */
    skip() { cleanup(); camera.position.copy(endPose.pos); target.copy(endPose.tgt); camera.lookAt(target); },
    /** A feature took the camera: leave it where it is. */
    abort() { cleanup(); },
    /** Tests: jump the flight to time tt (s) and report the pose: camera clearance above ground, gaze pitch (deg, − = down). */
    seek(tt) {
      t = clamp(tt, 0, FLIGHT); place(t);
      const dx = target.x - camera.position.x, dy = target.y - camera.position.y, dz = target.z - camera.position.z;
      return { t, clear: +(camera.position.y - heightAt(camera.position.x, camera.position.z)).toFixed(1), pitch: +(Math.atan2(dy, Math.hypot(dx, dz)) * 57.3).toFixed(1), look: +Math.hypot(dx, dy, dz).toFixed(0) };
    },
    info: () => ({ phase, t: +t.toFixed(2), dur: FLIGHT, rate: +rate.toFixed(2), stage, caption: capK, passes: tPass.map((v) => +v.toFixed(2)), pins: [...pinned] }),
    resolveSkip: () => {},
  };
}
