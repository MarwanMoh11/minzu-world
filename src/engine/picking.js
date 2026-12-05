// core: forgiving picking (PLAN §6, menggu pickAt/pickNear generalised): widening rings, stray hit → nearest hotspot ≤ 9 m,
// target subtree / userData.hotspot / InstancedMesh.userData.hotspotFor, namespacing local key → '<ns>.<key>',
// tap detection (camera.js drag threshold, < 600 ms, single finger), double-tap on empty ground → 'groundtap2', and the shimmer.
import * as THREE from 'three';
import { PICK, MARKET_ID } from '../contracts.js';
import { isDrag } from './camera.js';

/** Double-tap window on empty ground (tests widen it: swiftshader delivers events late). */
export const DBL = { ms: 350, px: 40 };

export function createPicking({ camera, canvas, MOBILE, regions, onTap, canTap }) {
  const ray = new THREE.Raycaster(); ray.far = PICK.rayFar;
  const roots = new Map();   // Object3D root → { ns, regionId }
  const targets = new Map(); // Object3D → hotspot
  const byRegion = new Map(); // regionId → [hotspots]
  const all = new Set();     // live hotspots
  const RINGS = MOBILE ? PICK.rings.phone : PICK.rings.desk;
  const wv = new THREE.Vector3(), ndc = new THREE.Vector2(), box = new THREE.Box3();

  const full = (ns, key) => (key.includes('.') ? key : `${ns}.${key}`);
  function hotspotPos(h, v) {
    if (h.offset) { h.target.updateWorldMatrix(true, false); return h.target.localToWorld(v.copy(h.offset)); }
    return h.target.getWorldPosition(v);
  }

  function addRegion(id, inst) {
    const ns = inst.group.userData.ns || id;
    roots.set(inst.group, { ns, regionId: id });
    const list = [];
    inst.group.updateMatrixWorld(true);
    for (const h of inst.hotspots || []) {
      if (!h || !h.target || !h.target.isObject3D || !h.key) { console.warn(`[picking] ${id}: hotspot skipped`, h && h.key); continue; }
      let off = h.offset && h.offset.isVector3 ? h.offset.clone() : null;
      if (!off) { // default: bounding-box centre in target-local coords (a group's origin may sit far from its children)
        box.setFromObject(h.target);
        if (!box.isEmpty()) off = h.target.worldToLocal(box.getCenter(new THREE.Vector3()));
      }
      const hs = { id: full(ns, h.key), target: h.target, offset: off, radius: h.radius, view: h.view, regionId: id };
      targets.set(h.target, hs); all.add(hs); list.push(hs);
    }
    byRegion.set(id, list);
  }
  function removeRegion(id) {
    for (const [root, m] of roots) if (m.regionId === id) roots.delete(root);
    for (const hs of byRegion.get(id) || []) { targets.delete(hs.target); all.delete(hs); }
    byRegion.delete(id);
  }
  /** Features: make an object (and its subtree) open `cardId` when tapped. */
  function add(obj, cardId, opts = {}) {
    let off = opts.offset || null;
    if (!off) { obj.updateWorldMatrix(true, true); box.setFromObject(obj); if (!box.isEmpty()) off = obj.worldToLocal(box.getCenter(new THREE.Vector3())); }
    const hs = { id: cardId, target: obj, offset: off, radius: opts.radius, view: opts.view, regionId: null, feature: true, far: opts.far || null };
    roots.set(obj, { ns: cardId.split('.')[0], regionId: null });
    targets.set(obj, hs); all.add(hs);
    return hs;
  }
  function remove(obj) { const hs = targets.get(obj); roots.delete(obj); targets.delete(obj); if (hs) all.delete(hs); }

  function liveRoots() {
    const out = [];
    for (const [root, m] of roots) {
      if (m.regionId && !regions.isShown(m.regionId)) continue;
      let vis = true; for (let o = root; o; o = o.parent) if (!o.visible) { vis = false; break; }
      if (vis) out.push(root);
    }
    return out;
  }
  const visible = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function liveHotspots() { return [...all].filter((h) => (!h.regionId || regions.isShown(h.regionId)) && visible(h.target)); }

  /** Exact pick at screen (x, y) px. → { id, h, hit } */
  function pickAt(x, y, rootsList = liveRoots()) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(rootsList, true);
    const hit = hits.find((r) => !r.object.isPoints && !r.object.isSprite && !r.object.isLine && r.object.visible);
    if (!hit) return { id: null, h: null, hit: null };
    let key = null, h = null, ns = null;
    for (let o = hit.object; o; o = o.parent) {
      if (!key && !h) {
        if (targets.has(o)) { h = targets.get(o); key = h.id; }
        else if (o.isInstancedMesh && o.userData.hotspotFor && hit.instanceId != null) { try { key = o.userData.hotspotFor(hit.instanceId) || null; } catch (e) { key = null; } }
        if (!key && o.userData.hotspot) key = o.userData.hotspot;
      }
      if (roots.has(o)) { ns = roots.get(o).ns; break; }
    }
    if (key && !h) key = full(ns || MARKET_ID, key);
    if (key && !h) h = [...all].find((s) => s.id === key) || null;
    return { id: key, h, hit };
  }
  /** Forgiving pick: rings of samples around the tap, then the nearest hotspot ≤ strayRadius to a card-less hit. */
  function pickNear(x, y) {
    const rl = liveRoots();
    let stray = null;
    for (const r of RINGS) {
      const n = r ? PICK.samplesPerRing : 1;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const res = pickAt(x + Math.cos(a) * r, y + Math.sin(a) * r, rl);
        if (res.id) return res;
        if (res.hit && !stray) stray = res.hit;
      }
    }
    if (stray) {
      let best = null, bd = PICK.strayRadius;
      for (const h of liveHotspots()) { const d = hotspotPos(h, wv).distanceTo(stray.point); if (d < bd) { bd = d; best = h; } }
      if (best) return { id: best.id, h: best, hit: stray };
    }
    return { id: null, h: null, hit: null };
  }

  // ---------------------------------------------------------------- shimmer (tap on empty ground, no card open)
  const layer = document.getElementById('hotspots');
  function shimmer() {
    const cands = [];
    for (const h of liveHotspots()) {
      hotspotPos(h, wv);
      const d = wv.distanceTo(camera.position);
      if (d > PICK.shimmer.maxDist) continue;
      wv.project(camera);
      if (wv.z > 1 || Math.abs(wv.x) > 0.96 || Math.abs(wv.y) > 0.96) continue;
      cands.push({ d, x: ((wv.x + 1) / 2) * innerWidth, y: ((1 - wv.y) / 2) * innerHeight });
    }
    cands.sort((a, b) => a.d - b.d);
    cands.slice(0, PICK.shimmer.max).forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'shim';
      el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
      el.style.animationDelay = `${i * 60}ms`;
      layer.appendChild(el);
      setTimeout(() => el.remove(), PICK.shimmer.ms + i * 60 + 100);
    });
    return cands.length;
  }

  // ---------------------------------------------------------------- tap detection
  // tap = never moved further than the camera's drag threshold (camera.js DRAG_PX: 10 px touch / 6 px mouse, measured as the
  // max distance from the down point), < PICK.tapMs, and no second finger joined (a pinch is never a tap). Two empty-ground
  // taps within 350 ms / 40 px → 'groundtap2' on the canvas (camera.js flies in) instead of a second shimmer.
  let down = null, lastEmpty = null;
  const fingers = new Set(); // active pointer ids (a primary pointer starts afresh, so a lost pointerup can never wedge taps)
  canvas.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) fingers.clear();
    fingers.add(e.pointerId);
    if (e.isPrimary && fingers.size === 1) down = { x: e.clientX, y: e.clientY, t: e.timeStamp, type: e.pointerType, moved: 0, multi: false };
    else if (down) down.multi = true;
  });
  canvas.addEventListener('pointermove', (e) => { if (down && e.isPrimary) down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y)); });
  canvas.addEventListener('pointerup', (e) => {
    fingers.delete(e.pointerId);
    if (!down || !e.isPrimary) return;
    const d = down; down = null;
    const moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    if (d.multi || isDrag(moved, d.type) || e.timeStamp - d.t > PICK.tapMs) return; // a drag / pinch, not a tap
    if (canTap && !canTap()) return;
    const res = pickNear(e.clientX, e.clientY);
    if (!res.id) {
      const l = lastEmpty;
      if (l && e.timeStamp - l.t < DBL.ms && Math.hypot(e.clientX - l.x, e.clientY - l.y) < DBL.px) {
        lastEmpty = null;
        canvas.dispatchEvent(new CustomEvent('groundtap2', { detail: { x: e.clientX, y: e.clientY } }));
        return;
      }
      lastEmpty = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    } else lastEmpty = null;
    onTap(res, e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); down = null; });

  return {
    addRegion, removeRegion, add, remove, pickAt: (x, y) => pickAt(x, y), pickNear, shimmer, hotspotPos,
    hotspots: liveHotspots,
    /** Hotspot for a card id: a live region hotspot beats a hidden one, and any region hotspot beats a feature/far-proxy one. */
    find: (id) => {
      let best = null, bs = -1;
      for (const h of all) {
        if (h.id !== id) continue;
        const sc = h.regionId ? (regions.isShown(h.regionId) ? 3 : 2) : h.far ? 0 : 1;
        if (sc > bs) { bs = sc; best = h; }
      }
      return best;
    },
  };
}
