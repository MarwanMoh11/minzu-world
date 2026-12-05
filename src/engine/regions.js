// core: region registry + loader (PLAN §3, §3.1). Content modules (cards) load at boot; region modules + the kit are
// dynamic import()ed when first needed: warm() builds the far proxies after the first interactive frame (one module per
// idle slice), create() runs by distance with ctx.idle(); show/hide/dispose by LOD hysteresis + maxFull; full GPU dispose.
// Every module call is wrapped: a broken module keeps its far proxy (or nothing) and never breaks the site.
import * as THREE from 'three';
import { REGIONS, MARKET, MARKET_ID, ALL_IDS, LOD } from '../contracts.js';
import { LAYOUT as STUB_LAYOUT } from '../regions/stub.js';
import { groundRegion } from './ground.js';

const KIT = ['geo', 'rig', 'costumes', 'human', 'crowd', 'horse', 'cover', 'mat', 'tex', 'fx', 'props'];
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap', 'lightMap', 'specularMap', 'envMap'];

export async function createRegions(app, { solo = null, extra = [] } = {}) {
  const { scene, camera, renderer, heightAt, U, MOBILE, HIGH } = app;
  const ids = [...ALL_IDS, ...extra.filter((x) => !ALL_IDS.includes(x))];
  const layoutOf = (id) => (id === MARKET_ID ? MARKET : id === 'stub' ? STUB_LAYOUT : REGIONS[id]);
  const R = {};
  const contents = {};
  const tierCbs = {};

  // ---------------------------------------------------------------- kit (lazy, shared; never required for boot)
  const kit = {};
  let kitPromise = null;
  const loadKit = () => kitPromise || (kitPromise = Promise.allSettled(KIT.map((k) => import(`../kit/${k}.js`))).then((mods) => {
    mods.forEach((m, i) => { if (m.status === 'fulfilled') kit[KIT[i]] = m.value; });
    try { if (kit.mat && kit.mat.setUniforms) kit.mat.setUniforms(U); } catch (e) { console.warn('[regions] kit.mat.setUniforms failed', e); }
    return kit;
  }));

  // ---------------------------------------------------------------- content (small, at boot: cards must open anywhere)
  const contentIds = ids.filter((id) => id !== 'stub');
  const FEAT_CONTENT = ['traveller', 'ceremony', 'traffic']; // feature card namespaces (cards open anywhere)
  const [cont, feat] = await Promise.all([
    Promise.allSettled(contentIds.map((id) => import(`../content/${id}.js`))),
    Promise.allSettled(FEAT_CONTENT.map((id) => import(`../content/${id}.js`))),
  ]);
  contentIds.forEach((id, i) => {
    if (cont[i].status === 'fulfilled') contents[id] = cont[i].value; else { contents[id] = {}; console.warn(`[regions] content/${id}.js failed`, cont[i].reason); }
  });
  FEAT_CONTENT.forEach((id, i) => { contents[id] = feat[i].status === 'fulfilled' ? feat[i].value : {}; });
  if (ids.includes('stub')) contents.stub = contents.market;

  // frame-sliced idle: yields to the next frame once ~6 ms of work has been done in this one
  // phones: ≤ 4 ms per frame (Safari has no requestIdleCallback; the frame itself needs the rest of the 16.7 ms)
  const SLICE = MOBILE ? 4 : 6;
  let sliceStart = performance.now(), building = 0;
  const prof = window.__prof || null;
  const idle = () => {
    const t = performance.now();
    if (t - sliceStart < SLICE) return Promise.resolve();
    if (prof) prof.build(t - Math.max(sliceStart, prof.lastEnd));
    return new Promise((r) => requestAnimationFrame(() => { sliceStart = performance.now(); r(); }));
  };

  function makeCtx(id) {
    const L = layoutOf(id), c = new THREE.Vector3(L.center[0], 0, L.center[1]);
    tierCbs[id] = [];
    return {
      THREE, id, center: c, layout: L, heightAt, hl: (lx, lz) => heightAt(c.x + lx, c.z + lz), U, MOBILE, HIGH,
      tier: app.tier(), onTier: (cb) => tierCbs[id].push(cb), kit, ui: { onCardClose: (cb) => app.ui.onCardClose(cb) }, audio: app.audio, idle, camera, renderer,
    };
  }
  for (const id of ids) {
    const L = layoutOf(id);
    R[id] = {
      id, L, mod: null, modPromise: null, ctx: makeCtx(id), center: new THREE.Vector3(L.center[0], 0, L.center[1]),
      far: null, farTried: false, inst: null, state: 'none', promise: null,
      shown: false, pinned: false, hiddenAt: 0, wantUntil: 0, failed: null, dist: 1e9, want: false, forced: false,
    };
  }

  // ---------------------------------------------------------------- prewarm (engine/warm.js)
  // A region with lights of its own (desktop 蒙古: the camp fire) changes every lit shader's key while it is shown. Its light set
  // is kept as a hidden stand-in (same light types / count; three keys on counts only), and everything built — before or
  // after it — is also warmed under those lights, so showing it never relinks the visible world.
  const litProxies = new Map(); // region id → hidden Group of light clones
  async function warmAll(root, selfId = null) {
    if (!app.warm) return;
    await app.warm(root);
    for (const [lid, P] of litProxies) if (lid !== selfId) await app.warm(root, { lights: P });
  }
  async function warmRegion(id, g) {
    await warmAll(g, id);
    if (litProxies.has(id)) return;
    const ls = []; for (const c of g.children) c.traverseVisible((o) => { if (o.isLight) ls.push(o); }); // lights it really shows (phones: none)
    if (!ls.length) return;
    const P = new THREE.Group(); P.name = `lights-${id}`; P.visible = false;
    for (const l of ls) { const c = l.clone(false); c.intensity = 0; P.add(c); }
    scene.add(P); litProxies.set(id, P);
    if (app.warm) await app.warm(scene, { lights: P, skip: g });
  }

  /** Dynamic import of a region module (+ kit) on first need → module or null. */
  function loadModule(id) {
    const e = R[id];
    if (!e) return Promise.resolve(null);
    if (!e.modPromise) {
      e.modPromise = Promise.all([import(`../regions/${id}.js`), loadKit()]).then(([m]) => (e.mod = m)).catch((err) => {
        console.warn(`[regions] ${id}.js failed to load`, err); e.failed = 'import'; return null;
      });
    }
    return e.modPromise;
  }
  async function buildFar(id) {
    const e = R[id];
    if (e.farTried) return;
    e.farTried = true;
    const mod = await loadModule(id);
    if (!mod || !mod.createFar) return;
    try {
      const f = mod.createFar(e.ctx);
      if (f && f.group) {
        // hidden until drawn once off-screen (engine/warm.js), then shown: no shader link on a visible frame
        f.group.position.copy(e.center); f.group.name = `far-${id}`; f.group.visible = false;
        scene.add(f.group);
        await warmAll(f.group);
        f.group.visible = !e.shown; e.far = f;
        if (api.onFar) api.onFar(id, f.group);
      }
    } catch (err) { console.warn(`[regions] ${id}.createFar failed`, err); }
  }
  /** After the first interactive frame: import modules one by one (nearest first) and build far proxies. */
  async function warm() {
    const cp = camera.position;
    const order = ids.filter((id) => id !== 'stub' || solo === 'stub')
      .sort((a, b) => Math.hypot(cp.x - R[a].center.x, cp.z - R[a].center.z) - Math.hypot(cp.x - R[b].center.x, cp.z - R[b].center.z));
    for (const id of order) { await buildFar(id); await idle(); }
  }

  // ---------------------------------------------------------------- create / show / hide / dispose
  function load(id) {
    const e = R[id];
    if (!e || e.failed) return Promise.resolve(null);
    if (e.promise) return e.promise;
    e.state = 'loading'; building++;
    e.promise = (async () => {
      try {
        const mod = await loadModule(id);
        if (!mod) throw new Error('module unavailable');
        buildFar(id);
        e.ctx.tier = app.tier();
        const seq0 = kit.geo && kit.geo.texSeq0 ? kit.geo.texSeq0() : 0;
        const inst = await mod.create(e.ctx);
        e.texRange = [seq0, kit.geo && kit.geo.texSeq0 ? kit.geo.texSeq0() : 0];
        if (!inst || !inst.group) throw new Error('create() returned no group');
        inst.group.position.copy(e.center); inst.group.name = `region-${id}`;
        inst.group.visible = false; inst.group.userData.ns = id === 'stub' ? MARKET_ID : id;
        scene.add(inst.group);
        addBlobs(inst.group);
        try { // wall-base AO (all tiers) + tier-0 contact shadows (1 call), PLAN §15
          e.cs = await groundRegion(inst.group, { heightAt, extent: e.L.R + 8, sunDir: U.sunDir.value, contact: MOBILE || app.tier() === 0, idle });
          if (e.shown) useContact(e);
        } catch (err) { console.warn(`[regions] ${id} ground pass failed`, err); }
        // drawn once off-screen before it can be shown (time-sliced; the far proxy stays until then)
        await warmRegion(id, inst.group);
        e.inst = inst; e.state = 'ready'; e.hiddenAt = performance.now(); // a never-shown build still gets its full disposeAfter
        app.picking && app.picking.addRegion(id, inst);
        return inst;
      } catch (err) {
        console.warn(`[regions] ${id}.create failed`, err);
        e.failed = e.failed || 'create'; e.state = 'failed'; e.promise = null;
        return null;
      } finally { building--; }
    })();
    return e.promise;
  }
  /** Blob shadows (tier 0): every rig (by its skeleton's root bone) and every kit crowd of a region. */
  const crowdKey = (m) => m && m.customProgramCacheKey && /^kitcrowd/.test(m.customProgramCacheKey());
  const _bb = new THREE.Vector3();
  function addBlobs(root) {
    const B = app.blobs; if (!B) return;
    root.traverse((o) => {
      if (o.isSkinnedMesh && o.skeleton && o.skeleton.bones[0]) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        o.geometry.boundingBox.getSize(_bb);
        B.track(o.skeleton.bones[0], Math.min(1.6, Math.max(0.42, Math.max(_bb.x, _bb.z) * 0.5 * o.matrixWorld.getMaxScaleOnAxis())), false);
      } else if (o.isInstancedMesh && crowdKey(o.material)) B.trackInstances(o, 0.42);
    });
  }
  /** Contact-shadow mask slots sampled by the terrain shader: A = market, B = the region shown last (phones show one at a time). */
  const csSlot = { csA: null, csB: null };
  function useContact(e) {
    if (!e.cs) return;
    const k = e.id === MARKET_ID ? 'csA' : 'csB';
    U[k + 'Tex'].value = e.cs.tex; U[k].value.set(e.cs.cx, e.cs.cz, e.cs.E, app.tier() === 0 ? 1 : 0); csSlot[k] = e.id;
  }
  function dropContact(e) {
    for (const k in csSlot) if (csSlot[k] === e.id) { U[k].value.w = 0; U[k + 'Tex'].value = null; csSlot[k] = null; }
  }
  function setShown(e, on) {
    if (e.shown === on) return;
    e.shown = on;
    if (on) useContact(e); else dropContact(e);
    if (on && prof) prof.regionShown(e.id);
    if (e.inst) e.inst.group.visible = on;
    if (e.far) e.far.group.visible = !on;
    if (!on) e.hiddenAt = performance.now();
  }
  /** Full GPU release of a region subtree: geometries, materials, their textures (three re-uploads anything reused later). */
  function freeTree(root) {
    const mats = new Set(), texs = new Set();
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.isInstancedMesh || o.isSkinnedMesh) { try { o.dispose(); } catch (e) { /* ignore */ } }
      if (o.skeleton) { try { o.skeleton.dispose(); } catch (e) { /* ignore */ } } // bone DataTexture
      for (const dm of [o.customDepthMaterial, o.customDistanceMaterial]) if (dm) mats.add(dm);
      const m = o.material; if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((mm) => mats.add(mm));
    });
    for (const m of mats) {
      for (const k of TEX_KEYS) if (m[k] && m[k].isTexture) texs.add(m[k]);
      if (m.userData && m.userData.extraTextures) for (const t of m.userData.extraTextures) if (t && t.isTexture) texs.add(t);
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) texs.add(v); }
      m.dispose();
    }
    for (const t of texs) t.dispose();
  }
  function dispose(e) {
    if (!e.inst) return;
    try { e.inst.dispose && e.inst.dispose(); } catch (err) { console.warn(`[regions] ${e.id}.dispose failed`, err); }
    scene.remove(e.inst.group);
    if (app.blobs) app.blobs.untrackTree(e.inst.group);
    dropContact(e); if (e.cs) { e.cs.tex.dispose(); e.cs = null; }
    freeTree(e.inst.group);
    // kit textures made during this region's create() (merged-away materials, crowd palettes); disposing one another live module
    // still uses only frees GPU memory — three re-uploads it on next use
    if (e.texRange && kit.geo && kit.geo.TEX_LOG) for (const t of [...kit.geo.TEX_LOG]) { const q = t.userData.kitSeq; if (q > e.texRange[0] && q <= e.texRange[1]) { t.dispose(); kit.geo.TEX_LOG.delete(t); } }
    app.picking && app.picking.removeRegion(e.id);
    e.inst = null; e.promise = null; e.state = 'none'; e.shown = false;
    tierCbs[e.id].length = 0;
    if (e.far) e.far.group.visible = true;
  }

  // ---------------------------------------------------------------- per frame (no allocations)
  let overview = false;
  const camLocal = new THREE.Vector3();
  const view = { lod: 1, camDist: 0, camLocal };
  const near = (k) => (MOBILE ? LOD[k].phone : LOD[k].desk);
  const maxFull = MOBILE ? LOD.maxFull.phone : LOD.maxFull.desk;
  // PERF-IOS: alive (built) regions = the maxFull shown + ONE prefetched neighbour, nearest first. Before, every region within
  // preload range was built, and the ones the maxFull cap kept hidden were disposed at once and rebuilt the next frame — an
  // endless build / upload / dispose loop at the phone market home (汉 / 回 / 藏 all within 170 m, maxFull 1).
  const keep = maxFull + 1;
  const rank = (e) => { let r = 0; for (let i = 0; i < list.length; i++) { const o = list[i]; if (o !== e && o.id !== MARKET_ID && !o.failed && o.dist < e.dist) r++; } return r; };
  const list = ids.filter((id) => id !== 'stub' || solo === 'stub').map((id) => R[id]);
  const cand = [];
  const byDist = (a, b) => (a.forced ? -1e6 : 0) + a.dist - ((b.forced ? -1e6 : 0) + b.dist);

  function update(time, dt, night) {
    const cp = camera.position, now = performance.now(), high = cp.y > LOD.overviewAltitude || overview;
    cand.length = 0;
    let pinnedN = 0, alive = 0;
    for (let i = 0; i < list.length; i++) { const e = list[i]; e.dist = Math.hypot(cp.x - e.center.x, cp.z - e.center.z) - e.L.R; }
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (solo && e.id !== solo) { e.want = false; continue; }
      e.forced = !!(e.pinned || e.wantUntil > now || solo === e.id);
      if (e.id === MARKET_ID) e.want = e.dist < 200 - e.L.R;
      else e.want = e.forced || (e.shown ? e.dist < near('hide') : e.dist < near('show'));
      if (high && solo !== e.id) e.want = false;
      if ((e.forced || (e.dist < near('preload') && (e.id === MARKET_ID || rank(e) < keep))) && !e.inst && !e.promise && !e.failed) load(e.id);
      if (e.want && e.id !== MARKET_ID) { if (e.pinned) pinnedN++; else cand.push(e); }
      if (e.inst && e.id !== MARKET_ID) alive++;
    }
    cand.sort(byDist);
    for (let i = 0; i < cand.length; i++) if (i + pinnedN >= maxFull && solo !== cand[i].id) cand[i].want = false;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      setShown(e, !!(e.want && e.inst));
      if (e.inst && !e.shown && !e.forced && e.id !== MARKET_ID && now - e.hiddenAt > LOD.disposeAfter * 1000 && alive > keep && rank(e) >= keep) { dispose(e); alive--; }
    }
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.far && e.far.update && e.far.group.visible) { try { e.far.update(time, dt, night); } catch (err) { console.warn(`[regions] ${e.id} far update failed`, err); e.far.update = null; } }
      if (!e.inst || !e.shown) continue;
      camLocal.set(cp.x - e.center.x, cp.y, cp.z - e.center.z);
      view.lod = e.dist < LOD.near ? 0 : 1; view.camDist = Math.hypot(camLocal.x, camLocal.z);
      const det = e.inst.group.userData.detail;
      if (det && det.isObject3D) det.visible = view.lod === 0;
      try { e.inst.update && e.inst.update(time, dt, night, view); } catch (err) {
        console.warn(`[regions] ${e.id}.update failed — showing its far proxy`, err);
        e.failed = 'update'; dispose(e);
      }
    }
  }

  function setTier(t) {
    for (const k in csSlot) if (csSlot[k]) U[k].value.w = t === 0 ? 1 : 0;
    for (const id of ids) { R[id].ctx.tier = t; for (const cb of tierCbs[id] || []) { try { cb(t); } catch (err) { console.warn(`[regions] ${id} onTier failed`, err); } } }
  }

  const api = {
    ids, update, setTier, load, warm, loadModule, onFar: null,
    /** a region build is running (its frames are deliberate background work, not evidence for the governor) */
    building: () => building > 0,
    /** Dispose a full region now (tests / memory checks); it rebuilds on demand. */
    unload: (id) => { const e = R[id]; if (e && e.inst && !e.pinned && id !== MARKET_ID) { setShown(e, false); dispose(e); } },
    layout: layoutOf,
    center: (id) => (R[id] ? R[id].center.clone() : new THREE.Vector3()),
    toWorld: (id, lx, ly, lz) => { const c = R[id] ? R[id].center : new THREE.Vector3(); return new THREE.Vector3(c.x + lx, ly, c.z + lz); },
    /** Module if already imported (sync); use loadModule(id) to import on demand. */
    module: (id) => (R[id] ? R[id].mod : null),
    content: (id) => contents[id] || {},
    /** Tier-0 blob shadows for a feature's rigs / kit crowds (ceremony troupes, the traveller); undo with app.blobs.untrackTree(root). */
    addBlobs,
    instance: (id) => (R[id] ? R[id].inst : null),
    ctx: (id) => (R[id] ? R[id].ctx : null),
    /** Load (if needed) and keep it shown for 10 s (enough to fly in); → instance or null. */
    ensure: async (id) => { const e = R[id]; if (!e) return null; e.wantUntil = performance.now() + 10000; return load(id); },
    pin: (id, on) => { if (R[id]) { R[id].pinned = !!on; if (on) load(id); } },
    setOverview: (on) => { overview = !!on; app.world && app.world.setOverview && app.world.setOverview(on); },
    market: () => (R[MARKET_ID] ? R[MARKET_ID].inst : null),
    isShown: (id) => !!(R[id] && R[id].shown),
    far: (id) => (R[id] && R[id].far ? R[id].far.group : null),
    state: () => Object.fromEntries(ids.map((id) => { const e = R[id]; return [id, { state: e.state, shown: e.shown, far: !!(e.far && e.far.group.visible), module: !!e.mod, pinned: e.pinned, dist: Math.round(e.dist), failed: e.failed }]; })),
    summary: () => { let f = 0, n = 0; for (const id of ids) { if (R[id].shown) f++; if (R[id].far && R[id].far.group.visible) n++; } return `full ${f}  far ${n}`; },
  };
  return api;
}
