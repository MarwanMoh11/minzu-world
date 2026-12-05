// core: OrbitControls (PLAN §6), flights (menggu flyTo + arc + promise), region flights, generic focus framing
// (menggu focusPlugin generalised: hotspot view / outward-from-region-centre rule), card view-offset framing,
// trackLast for moving targets, lock, follow, ground + target clamps, the intro flight.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MARKET, WORLD } from '../contracts.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = THREE.MathUtils.clamp;

/**
 * @param {{camera, canvas, heightAt, MOBILE, layout:()=>string, cardDims:()=>{open:boolean,w:number,h:number}, regions:()=>Object}} o
 */
export function createCameraRig(o) {
  const { camera, canvas, heightAt, MOBILE } = o;
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.06, minDistance: 3, maxDistance: 220, maxPolarAngle: 1.45,
    enablePan: true, screenSpacePanning: false, panSpeed: MOBILE ? 0.8 : 1,
    rotateSpeed: MOBILE ? 0.5 : 0.6, zoomSpeed: MOBILE ? 1.2 : 1,
  });
  controls.enabled = false;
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

  function endFlight(ok) {
    if (!flight) return;
    const f = flight; flight = null;
    controls.enabled = !locked && !follow && !introState;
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
    controls.enabled = false;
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

  // ---------------------------------------------------------------- intro
  function startIntro(dur, endPose) {
    const f = WORLD.intro.from, end = endPose.pos.clone();
    const pts = [V(f[0], f[1], f[2]), V(f[0] * 0.66, f[1] * 0.55, f[2] * 0.6), V(end.x * 1.4 + 8, end.y + 22, end.z + 90), V(end.x * 1.1, end.y + 6, end.z + 24), end];
    pts.forEach((p, i) => { if (i < pts.length - 1) p.y = Math.max(p.y, heightAt(p.x, p.z) + 14); });
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    controls.enabled = false;
    camera.position.copy(pts[0]);
    return new Promise((resolve) => { introState = { t: 0, dur, curve, t0: V(-20, 14, -120), t1: endPose.tgt.clone(), resolve }; });
  }
  function finishIntro() {
    if (!introState) { camera.lookAt(controls.target); controls.enabled = !locked && !flight && !follow; controls.update(); return; }
    const s = introState; introState = null;
    s.curve.getPointAt(1, camera.position); controls.target.copy(s.t1);
    controls.enabled = !locked;
    s.resolve();
  }

  // ---------------------------------------------------------------- per frame
  function update(dt) {
    if (introState) {
      const s = introState; s.t += dt;
      const k = Math.min(1, s.t / s.dur), e = 1 - Math.pow(1 - k, 2.4);
      s.curve.getPointAt(e, camera.position);
      controls.target.lerpVectors(s.t0, s.t1, ease(Math.min(1, k * 1.15)));
      if (k >= 1) finishIntro();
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
    if (controls.enabled) controls.update();
    const gh = heightAt(camera.position.x, camera.position.z) + 1.2;
    if (camera.position.y < gh) camera.position.y = gh;
    if (!controls.enabled) camera.lookAt(controls.target); // intro / flight / follow / lock: OrbitControls.update() is not run
    tmp.set(controls.target.x, 0, controls.target.z);
    if (tmp.length() > 380) { tmp.setLength(380); controls.target.x = tmp.x; controls.target.z = tmp.z; }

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
    lock(on) { locked = !!on; controls.enabled = !locked && !flight && !follow && !introState; },
    setFollow(fn) { follow = fn || null; if (follow) { endFlight(false); track = null; } controls.enabled = !locked && !flight && !follow && !introState; },
    stopTrack() { track = null; },
    get flying() { return !!flight; },
    get inIntro() { return !!introState; },
  };
}
