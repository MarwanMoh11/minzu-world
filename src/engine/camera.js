// core: free camera (W4: custom map-style touch + mouse controller, replaces OrbitControls), flights (menggu flyTo + arc +
// promise), region flights, generic focus framing (menggu focusPlugin generalised: hotspot view / outward-from-region-centre
// rule), card view-offset framing, trackLast for moving targets, lock, follow, ground + target clamps, the intro fly-through.
//
// Gestures (phones; desktop shares the feel): one finger / left mouse = drag the land (the ground point under the finger stays
// under it); two fingers = pinch-zoom toward their midpoint + twist to rotate + pan, or (both moving up/down together) tilt;
// right/middle mouse or ctrl/shift/alt + left = rotate & tilt; wheel = zoom toward the cursor; double-tap on empty ground (from
// picking.js, event 'groundtap2') = fly in. Inertia + damping, never roll, soft world/zoom edges. No raycasts against meshes:
// the ground is found analytically with heightAt (only at gesture start), moves use a horizontal plane.
import * as THREE from 'three';
import { MARKET } from '../contracts.js';
import { createIntro } from './intro.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = THREE.MathUtils.clamp;

/** A press that moved further than this (px, max distance from the down point) is a drag, not a tap (shared with picking.js). */
export const DRAG_PX = { touch: 10, mouse: 6 };
/** A lift this long (ms) after the last pointer move is a rest: no glide (tests widen it: swiftshader delivers input late). */
export const GLIDE = { restMs: 120 };
export const isDrag = (moved, pointerType) => moved > (pointerType === 'mouse' ? DRAG_PX.mouse : DRAG_PX.touch);

const RSOFT = 380, RHARD = 410;   // target radius: soft edge (rubber band) / hard stop
const TAU = { pan: 3.2, rot: 4.5, zoom: 6 }; // inertia decay rates (1/s)

/**
 * @param {{camera, canvas, heightAt, MOBILE, layout:()=>string, cardDims:()=>{open:boolean,w:number,h:number}, regions:()=>Object}} o
 */
export function createCameraRig(o) {
  const { camera, canvas, heightAt, MOBILE } = o;
  camera.up.set(0, 1, 0);
  canvas.style.touchAction = 'none';
  // OrbitControls-compatible surface: target / enabled / min-max / update() / 'start' + 'end' events
  const controls = Object.assign(new THREE.EventDispatcher(), {
    target: V(), enabled: false, minDistance: 3, maxDistance: 220, minPolarAngle: 0.12, maxPolarAngle: 1.45, enableDamping: true,
    update() { camera.lookAt(controls.target); return false; },
  });
  const EV_START = { type: 'start' }, EV_END = { type: 'end' }, EV_CHANGE = { type: 'change' };
  const isPortrait = () => innerHeight > innerWidth;
  const flightCbs = [];

  let flight = null, follow = null, locked = false, introState = null;
  let track = null; // { fn: () => Vector3, last: Vector3 }
  let shiftX = 0, shiftY = 0;
  const tmp = V(), tmp2 = V();

  /** Free part of the screen next to / above the card, as a distance multiplier (menggu frameScale). */
  function frameScale() {
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect, L = o.layout(), cd = o.cardDims();
    let fv = 1, fh = 1;
    if (L === 'sheet') fv = Math.max(0.3, (innerHeight - (cd.h || innerHeight * 0.55)) / innerHeight);
    else fh = Math.max(0.35, (innerWidth - (cd.w || 400) - 30) / innerWidth);
    return clamp(0.414 / Math.min(tv * fv, th * fh), 0.8, 2.3);
  }
  const canControl = () => !locked && !flight && !follow && !introState;

  function endFlight(ok) {
    if (!flight) return;
    const f = flight; flight = null;
    controls.enabled = canControl();
    f.resolve(ok);
  }
  controls.addEventListener('start', () => { endFlight(false); track = null; });

  /** flyTo(pos, tgt, {dur, raw, arc}) → Promise<boolean> (false if interrupted). */
  function flyTo(pos, tgt, opts = {}) {
    const { dur = 2.4, raw = false } = opts;
    endFlight(false);
    pos = pos.clone(); tgt = tgt.clone();
    if (!raw) pos = tgt.clone().add(pos.sub(tgt).multiplyScalar(frameScale()));
    const p0 = camera.position.clone(), dist = p0.distanceTo(pos);
    controls.enabled = false; stopMotion();
    return new Promise((resolve) => {
      flight = { p0, t0: controls.target.clone(), p1: pos, t1: tgt, t: 0, dur: Math.max(0.05, dur), arc: opts.arc != null ? opts.arc : dist * 0.12, resolve };
    });
  }

  function local(id, a) { const c = o.regions().center(id); return V(c.x + a[0], heightAt(c.x + a[0], c.z + a[a.length - 1]) + (a.length === 3 ? a[1] : 0), c.z + a[a.length - 1]); }
  function regionView(id, view = 'home') {
    const L = o.regions().layout(id);
    if (view === 'stand' && L.standCam) return { pos: local(id, L.standCam), tgt: local(id, L.home) };
    const hv = L.homeView;
    return { pos: local(id, isPortrait() && hv.posP ? hv.posP : hv.pos), tgt: local(id, hv.tgt) };
  }
  /** Arc flight to a region's homeView (posP in portrait) or its stand shot; preloads the region at flight start. */
  function flyToRegion(id, { view = 'home' } = {}) {
    const { pos, tgt } = regionView(id, view);
    const dist = camera.position.distanceTo(pos);
    for (const cb of flightCbs) { try { cb(id); } catch (e) { console.warn(e); } }
    track = null;
    return flyTo(pos, tgt, { raw: true, dur: clamp(2.5 + dist / 150, 3, 5.5), arc: Math.min(0.35 * dist, 160) });
  }

  const box = new THREE.Box3(), sph = new THREE.Sphere();
  /**
   * Frame an object for its card. opts: { radius, view (local dir [x,y,z]), offset (target-local Vector3), center (region centre Vector3) }.
   * Moving targets carry the camera (trackLast).
   */
  function focus(obj, opts = {}) {
    if (!obj) return Promise.resolve(false);
    obj.updateWorldMatrix(true, true);
    box.setFromObject(obj);
    let c, r;
    if (box.isEmpty()) { c = obj.getWorldPosition(V()); r = 2; } else { box.getBoundingSphere(sph); c = sph.center.clone(); r = sph.radius; }
    if (opts.offset) c = obj.localToWorld(opts.offset.clone());
    r = clamp(opts.radius || r, 0.6, 14);
    let dir;
    if (opts.view) { dir = V(...opts.view).normalize(); }
    else {
      dir = camera.position.clone().sub(c).setY(0);
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
      dir.normalize();
      const out = c.clone().sub(opts.center || V()).setY(0);
      if (out.lengthSq() > 1) dir.multiplyScalar(0.35).addScaledVector(out.normalize(), 0.65).normalize();
      dir.y = 0.32;
    }
    const d = clamp(r * 3.8, 6, 36) * frameScale();
    const hdir = V(dir.x, 0, dir.z); if (hdir.lengthSq() < 1e-6) hdir.set(0, 0, 1); hdir.normalize();
    const pos = c.clone().addScaledVector(hdir, d).add(V(0, d * dir.y, 0));
    pos.y = Math.max(pos.y, heightAt(pos.x, pos.z) + 1.4);
    const off = opts.offset ? opts.offset.clone() : null;
    const fn = off ? () => obj.localToWorld(tmp2.copy(off)) : () => { obj.getWorldPosition(tmp2); return tmp2; };
    track = { fn, last: fn().clone() };
    return flyTo(pos, c, { raw: true, dur: 2.2 });
  }

  function home() {
    const hv = MARKET.homeView, p = isPortrait() && hv.posP ? hv.posP : hv.pos;
    track = null;
    return flyTo(V(p[0], p[1] + heightAt(p[0], p[2]), p[2]), V(hv.tgt[0], hv.tgt[1] + heightAt(hv.tgt[0], hv.tgt[2]), hv.tgt[2]), { raw: true, dur: 2.4 });
  }

  // ================================================================ free camera (map-style controller)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const G = V(), A = V(), P = V(), D = V(), vPan = V(), zPivot = V(), wPivot = V();
  let vYaw = 0, vPitch = 0, vZoom = 0, wheelZ = 0, wheelOn = false;
  /** active pointers (≤ 2): { id, x, y, x0, y0, t0, type, rot, moved, drag } */
  const ptrs = [];
  let gest = 0, gestDirty = false, kind = 0, mode2 = 0, h0 = 0, interacting = false, regroundT = 0;
  let moveEv = 0, upEv = 0; // event times (ms) of the last real pointer move / the last lift: "rested before lifting" at any frame rate
  let pmx = 0, pmy = 0, ps = 0, pa = 0, s0 = 0;
  const st = [0, 0, 0, 0];
  let wasEnabled = false;

  function setRay(x, y) {
    camera.updateMatrixWorld();
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray;
  }
  /** Ray through screen (x, y) ∩ horizontal plane y = h (distance-capped so near-horizon drags stay sane). */
  function planeHit(x, y, h, out) {
    const r = setRay(x, y), ro = r.origin, rd = r.direction;
    const tMax = Math.max(60, 5 * camera.position.distanceTo(controls.target));
    let t = rd.y < -1e-4 ? (h - ro.y) / rd.y : tMax;
    if (!(t > 0) || t > tMax) t = tMax;
    out.copy(ro).addScaledVector(rd, t); out.y = h;
    return out;
  }
  /** Ray through screen (x, y) ∩ terrain (analytic march on heightAt + bisection); null if it misses (sky). */
  function groundHit(x, y, out) {
    const r = setRay(x, y), ro = r.origin, rd = r.direction;
    let t = 0;
    for (let i = 0; i < 180 && t < 1200; i++) {
      const nt = t + Math.max(0.6, t * 0.04);
      if (ro.y + rd.y * nt <= heightAt(ro.x + rd.x * nt, ro.z + rd.z * nt)) {
        let a = t, b = nt;
        for (let j = 0; j < 10; j++) { const m = (a + b) / 2; if (ro.y + rd.y * m <= heightAt(ro.x + rd.x * m, ro.z + rd.z * m)) b = m; else a = m; }
        return out.copy(ro).addScaledVector(rd, b);
      }
      t = nt;
    }
    return null;
  }
  function anchorAt(x, y, out) { // ground point under (x, y) or, for the sky, the plane at the target's height
    if (!groundHit(x, y, out)) planeHit(x, y, controls.target.y, out);
    return out.y;
  }

  function moveRig(dx, dz) { camera.position.x += dx; camera.position.z += dz; controls.target.x += dx; controls.target.z += dz; }
  /** Rubber band: the outward part of a move past the soft edge is damped to 0 at the hard edge. */
  function resist(d) {
    const t = controls.target, r = Math.hypot(t.x, t.z);
    if (r <= RSOFT) return d;
    const nx = t.x / r, nz = t.z / r, out = d.x * nx + d.z * nz;
    if (out > 0) { const k = clamp(1 - (r - RSOFT) / (RHARD - RSOFT), 0, 1); d.x -= nx * out * (1 - k); d.z -= nz * out * (1 - k); }
    return d;
  }
  /** Rotate the rig about the vertical axis through (px, pz) (+a = Object3D.rotateY sense). */
  function yawAbout(px, pz, a) {
    if (!a) return;
    const c = Math.cos(a), s = Math.sin(a);
    rotY(camera.position, px, pz, c, s); rotY(controls.target, px, pz, c, s);
  }
  function rotY(p, px, pz, c, s) { const x = p.x - px, z = p.z - pz; p.x = px + x * c + z * s; p.z = pz - x * s + z * c; }
  /** Change the polar angle (0 = straight down … maxPolar = near the horizon) about the target. */
  function pitchBy(dphi) {
    const t = controls.target;
    tmp.subVectors(camera.position, t);
    const r = tmp.length(); if (r < 1e-6) return;
    const phi = clamp(Math.acos(clamp(tmp.y / r, -1, 1)) + dphi, controls.minPolarAngle, controls.maxPolarAngle);
    const th = Math.atan2(tmp.x, tmp.z), sp = Math.sin(phi);
    camera.position.set(t.x + r * sp * Math.sin(th), t.y + r * Math.cos(phi), t.z + r * sp * Math.cos(th));
  }
  /** Scale the rig about a pivot (zoom toward that point), keeping the camera–target distance in soft bounds. */
  function zoomAbout(pv, f) {
    const d = camera.position.distanceTo(controls.target);
    if (d < 1e-6) return;
    f = clamp(d * f, controls.minDistance * 0.85, controls.maxDistance * 1.15) / d;
    camera.position.sub(pv).multiplyScalar(f).add(pv);
    controls.target.sub(pv).multiplyScalar(f).add(pv);
  }
  function stopMotion() { vPan.set(0, 0, 0); vYaw = 0; vPitch = 0; vZoom = 0; wheelZ = 0; }
  const smooth = (v, x, dt) => v + (x - v) * (1 - Math.exp(-dt * 18));
  const wrap = (a) => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);

  function begin() { if (!interacting) { interacting = true; controls.dispatchEvent(EV_START); } }
  function finish() { if (interacting) { interacting = false; controls.dispatchEvent(EV_END); } }

  // ---------------------------------------------------------------- pointer events (record only; work happens once per frame)
  const ptr = (id) => { for (const p of ptrs) if (p.id === id) return p; return null; };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && ptrs.length) ptrs.length = 0; // a primary pointer means nothing else is down: drop stale ones (lost pointerup)
    if (ptrs.length >= 2 || ptr(e.pointerId)) return;
    const rot = e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey);
    if (e.pointerType === 'mouse' && e.button > 2) return;
    ptrs.push({ id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, type: e.pointerType, rot, moved: 0, drag: false });
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointers */ }
    stopMotion(); // a new touch catches the glide (map behaviour)
    gestDirty = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr(e.pointerId); if (!p) return;
    if (p.x !== e.clientX || p.y !== e.clientY) moveEv = performance.now();
    p.x = e.clientX; p.y = e.clientY;
    p.moved = Math.max(p.moved, Math.hypot(p.x - p.x0, p.y - p.y0));
  });
  const up = (e) => {
    const i = ptrs.findIndex((p) => p.id === e.pointerId); if (i < 0) return;
    ptrs.splice(i, 1); upEv = performance.now();
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    gestDirty = true;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    if (!controls.enabled) return;
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    wheelZ += clamp(e.deltaY * k, -240, 240) * (e.ctrlKey ? 0.006 : 0.0016); // ctrl+wheel = trackpad pinch
    anchorAt(e.clientX, e.clientY, wPivot);
    wheelOn = true; begin();
  }, { passive: false });
  canvas.addEventListener('groundtap2', (e) => flyIn(e.detail.x, e.detail.y));

  /** Double-tap on empty ground: glide in toward that point. */
  function flyIn(x, y) {
    if (!controls.enabled || !groundHit(x, y, P)) return null;
    const d = camera.position.distanceTo(controls.target);
    const nd = clamp(d * 0.45, controls.minDistance + 5, controls.maxDistance);
    tmp.subVectors(camera.position, controls.target).normalize();
    const pos = P.clone().addScaledVector(tmp, nd);
    pos.y = Math.max(pos.y, heightAt(pos.x, pos.z) + 2);
    track = null;
    return flyTo(pos, P.clone(), { raw: true, dur: 1.3, arc: 0 });
  }

  function startGesture() {
    gestDirty = false; mode2 = 0; kind = 0;
    if (ptrs.length === 2) {
      const a = ptrs[0], b = ptrs[1];
      gest = 2; a.drag = b.drag = true;
      st[0] = a.x; st[1] = a.y; st[2] = b.x; st[3] = b.y;
      pmx = (a.x + b.x) / 2; pmy = (a.y + b.y) / 2; ps = s0 = Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)); pa = Math.atan2(b.y - a.y, b.x - a.x);
      h0 = anchorAt(pmx, pmy, A);
      begin();
    } else if (ptrs.length === 1) {
      gest = 1;
      const p = ptrs[0];
      if (p.drag) { kind = p.rot ? 2 : 1; pmx = p.x; pmy = p.y; if (kind === 1) h0 = anchorAt(p.x, p.y, G); } // finger left over from a pinch
    } else {
      gest = 0;
      if (upEv - moveEv > GLIDE.restMs) stopMotion(); // the finger rested before lifting: no glide
      finish();
    }
  }

  function step(dt) {
    if (dt <= 0) return;
    if (gestDirty) startGesture();
    if (gest === 1) {
      const p = ptrs[0];
      if (!p.drag && isDrag(p.moved, p.type)) { // the drag starts at the down point: the land under it follows the finger
        p.drag = true; kind = p.rot ? 2 : 1; begin();
        if (kind === 1) h0 = anchorAt(p.x0, p.y0, G); else { pmx = p.x0; pmy = p.y0; }
      }
      if (p.drag && kind === 1) {
        planeHit(p.x, p.y, h0, P);
        D.set(G.x - P.x, 0, G.z - P.z); resist(D);
        moveRig(D.x, D.z);
        vPan.x = smooth(vPan.x, D.x / dt, dt); vPan.z = smooth(vPan.z, D.z / dt, dt);
        regroundT = 0.6;
      } else if (p.drag && kind === 2) {
        const K = (2 * Math.PI) / innerHeight * 0.6, dx = p.x - pmx, dy = p.y - pmy; pmx = p.x; pmy = p.y;
        const t = controls.target;
        yawAbout(t.x, t.z, -dx * K); pitchBy(-dy * K);
        vYaw = smooth(vYaw, (-dx * K) / dt, dt); vPitch = smooth(vPitch, (-dy * K) / dt, dt);
      }
    } else if (gest === 2) {
      const a = ptrs[0], b = ptrs[1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, s = Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), an = Math.atan2(b.y - a.y, b.x - a.x);
      if (!mode2) {
        const d1x = a.x - st[0], d1y = a.y - st[1], d2x = b.x - st[2], d2y = b.y - st[3];
        if (Math.max(Math.hypot(d1x, d1y), Math.hypot(d2x, d2y)) > DRAG_PX.touch) {
          const tilt = d1y * d2y > 0 && Math.abs(d1y) > 1.4 * Math.abs(d1x) && Math.abs(d2y) > 1.4 * Math.abs(d2x) && Math.abs(s - s0) < 24 && Math.abs(b.y - a.y) < 0.8 * Math.abs(b.x - a.x);
          mode2 = tilt ? 2 : 1;
          if (tilt) { pmx = mx; pmy = my; }
        }
      }
      if (mode2 === 1) { // pan (midpoint anchored) + pinch about the anchor + twist about it
        planeHit(mx, my, h0, P);
        D.set(A.x - P.x, 0, A.z - P.z); resist(D); moveRig(D.x, D.z);
        const f = ps / s, da = wrap(an - pa);
        zoomAbout(A, f); yawAbout(A.x, A.z, da);
        vPan.x = smooth(vPan.x, D.x / dt, dt); vPan.z = smooth(vPan.z, D.z / dt, dt);
        vZoom = smooth(vZoom, Math.log(f) / dt, dt); vYaw = smooth(vYaw, da / dt, dt); zPivot.copy(A);
        regroundT = 0.6;
      } else if (mode2 === 2) { // both fingers up/down together: tilt
        const dy = my - pmy; pmy = my;
        const dphi = -dy * 0.0065;
        pitchBy(dphi);
        vPitch = smooth(vPitch, dphi / dt, dt);
      }
      ps = s; pa = an;
    } else { // inertia
      if (vPan.x || vPan.z) {
        D.set(vPan.x * dt, 0, vPan.z * dt); resist(D); moveRig(D.x, D.z);
        vPan.multiplyScalar(Math.exp(-dt * TAU.pan)); if (vPan.lengthSq() < 0.01) vPan.set(0, 0, 0);
        regroundT = 0.6;
      }
      if (vYaw) { const t = controls.target; yawAbout(t.x, t.z, vYaw * dt); vYaw *= Math.exp(-dt * TAU.rot); if (Math.abs(vYaw) < 1e-3) vYaw = 0; }
      if (vPitch) { pitchBy(vPitch * dt); vPitch *= Math.exp(-dt * TAU.rot); if (Math.abs(vPitch) < 1e-3) vPitch = 0; }
      if (vZoom) { zoomAbout(zPivot, Math.exp(vZoom * dt)); vZoom *= Math.exp(-dt * TAU.zoom); if (Math.abs(vZoom) < 1e-3) vZoom = 0; }
    }
    if (wheelOn) {
      const z = wheelZ * (1 - Math.exp(-dt * 14)); wheelZ -= z;
      zoomAbout(wPivot, Math.exp(z));
      if (Math.abs(wheelZ) < 1e-4) { wheelZ = 0; wheelOn = false; if (!ptrs.length) finish(); }
    }
    // soft edges: target back inside the world, distance back inside [min, max] once nobody holds it there
    const t = controls.target, r = Math.hypot(t.x, t.z), held = ptrs.length > 0;
    if (r > RSOFT && !(held && gest)) {
      const nr = RSOFT + (r - RSOFT) * Math.exp(-dt * 5);
      moveRig(t.x * (nr / r - 1), t.z * (nr / r - 1));
      const out = (vPan.x * t.x + vPan.z * t.z) / r; if (out > 0) { vPan.x -= (out * t.x) / r; vPan.z -= (out * t.z) / r; }
    }
    if (!(held && gest === 2) && !wheelOn) {
      const d = camera.position.distanceTo(t);
      const lim = d > controls.maxDistance ? controls.maxDistance : d < controls.minDistance ? controls.minDistance : 0;
      if (lim) { const nd = lim + (d - lim) * Math.exp(-dt * 6); camera.position.sub(t).multiplyScalar(nd / d).add(t); }
    }
    // the orbit pivot follows the land while panning (no underground pivot after crossing into the Tibetan plateau)
    if (regroundT > 0) {
      regroundT -= dt;
      const dy = (heightAt(t.x, t.z) + 1 - t.y) * (1 - Math.exp(-dt * 4));
      t.y += dy; camera.position.y += dy;
    }
    pitchBy(0); // polar clamp (also after flights / features hand the camera back)
    controls.dispatchEvent(EV_CHANGE);
  }

  // ---------------------------------------------------------------- intro (engine/intro.js)
  function startIntro(dur, endPose) {
    if (locked || follow) { controls.enabled = canControl(); return Promise.resolve(); } // a feature already owns the camera
    controls.enabled = false;
    return new Promise((resolve) => {
      const s = createIntro({
        camera, target: controls.target, heightAt, regions: o.regions, isPortrait, endPose, MOBILE,
        onHandover: (toPose) => { // «开始探索» tapped: glide down to the start pose, controls come back after it
          introState = null;
          flyTo(toPose.pos, toPose.tgt, { raw: true, dur: 2.2, arc: 0 });
          resolve();
        },
      });
      s.resolveSkip = resolve;
      introState = s;
    });
  }
  function finishIntro() {
    if (!introState) { camera.lookAt(controls.target); controls.enabled = canControl(); return; }
    const s = introState; introState = null;
    s.skip(); // camera to the end pose, captions and pins cleared
    controls.enabled = canControl();
    s.resolveSkip();
  }
  /** A feature took the camera during the intro (ceremony / traveller / compare): end it in place, no prompt. */
  function abortIntro() { if (!introState) return; const s = introState; introState = null; s.abort(); s.resolveSkip(); }

  // ---------------------------------------------------------------- per frame
  function update(dt) {
    if (introState && (locked || follow)) abortIntro();
    if (introState) {
      introState.update(dt);
    } else if (flight) {
      flight.t += dt;
      const k = ease(Math.min(1, flight.t / flight.dur));
      camera.position.lerpVectors(flight.p0, flight.p1, k);
      camera.position.y += Math.sin(Math.PI * k) * flight.arc;
      controls.target.lerpVectors(flight.t0, flight.t1, k);
      if (flight.t >= flight.dur) endFlight(true);
    } else if (follow) {
      try {
        const r = follow(dt);
        if (r && r.pos) camera.position.copy(r.pos);
        if (r && r.tgt) controls.target.copy(r.tgt);
      } catch (e) { console.warn('[camera] follow failed', e); follow = null; controls.enabled = !locked; }
    }
    if (track && !follow) {
      const p = track.fn();
      tmp.subVectors(p, track.last); track.last.copy(p);
      if (tmp.lengthSq() > 1e-8 && tmp.lengthSq() < 25) {
        if (flight) { flight.p1.add(tmp); flight.t1.add(tmp); } else { camera.position.add(tmp); controls.target.add(tmp); }
      }
    }
    if (controls.enabled) {
      if (!wasEnabled) { gestDirty = true; for (const p of ptrs) { p.x0 = p.x; p.y0 = p.y; p.moved = 0; p.drag = false; } } // fresh gesture after a flight
      step(dt);
    } else if (wasEnabled) { stopMotion(); finish(); gest = 0; }
    wasEnabled = controls.enabled;
    const gh = heightAt(camera.position.x, camera.position.z) + 1.2;
    if (camera.position.y < gh) camera.position.y = gh;
    camera.lookAt(controls.target); // never roll (up = +y)
    tmp.set(controls.target.x, 0, controls.target.z);
    const rmax = controls.enabled ? RHARD : RSOFT;
    if (tmp.length() > rmax) { tmp.setLength(rmax); controls.target.x = tmp.x; controls.target.z = tmp.z; }

    // keep the framed object centred in the free part of the screen (menggu view offset)
    const cd = o.cardDims(), L = o.layout();
    const wx = cd.open && L !== 'sheet' ? (cd.w + (L === 'desk' ? 28 : 10)) / 2 : 0;
    const wy = cd.open && L === 'sheet' ? cd.h / 2 : 0;
    const kk = 1 - Math.exp(-dt * 3.5);
    shiftX += (wx - shiftX) * kk; shiftY += (wy - shiftY) * kk;
    if (shiftX > 0.5 || shiftY > 0.5) camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight);
    else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  }

  return {
    controls, frameScale, flyTo, flyToRegion, regionView, focus, home, startIntro, finishIntro, update, isPortrait,
    onFlightStart(cb) { flightCbs.push(cb); },
    lock(on) { locked = !!on; if (locked) abortIntro(); controls.enabled = canControl(); },
    setFollow(fn) { follow = fn || null; if (follow) { abortIntro(); endFlight(false); track = null; } controls.enabled = canControl(); },
    stopTrack() { track = null; },
    /** Ground point under screen (x, y) px (analytic, heightAt) → Vector3 | null. */
    groundAt: (x, y) => { const v = V(); return groundHit(x, y, v) ? v : null; },
    flyIn,
    /** Intro progress for tests: { phase: 'fly'|'prompt', t, dur, leg } | null. */
    introInfo: () => (introState ? introState.info() : null),
    /** Tests: jump the intro flight to time t (s) → pose stats | null. */
    introSeek: (t) => (introState ? introState.seek(t) : null),
    get flying() { return !!flight; },
    get inIntro() { return !!introState; },
    get dragging() { return interacting; },
  };
}
