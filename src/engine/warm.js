// core (PERF): hitch-free first draws. Anything new (a region, a far proxy, the core world) is drawn once, hidden, into a
// 1×1 scissor of the real framebuffer before it is ever shown: same renderer, lights, fog, shadow state, render target and MSAA
// as the main pass, so the shader program is compiled, linked AND first-used (uniform lookups, Metal pipeline), its buffers and
// textures uploaded. renderer.compile()/compileAsync() only enqueue the link; on iOS WebKit (ANGLE-Metal, no parallel link)
// the stall would still land on the first visible frame.
// Time-sliced: per frame a small budget (3 ms phones) and at most ONE new shader link (a new material whose program is
// already cached costs ~nothing and goes on). Every program ever linked is pinned (never released), so a region that is
// disposed and rebuilt later costs no relink at all. The pass runs before perf.begin(), so its draws never count against
// the frame's budget. While a warm draw runs, every top-level scene child that has nothing to draw in it is hidden, so the
// draw doesn't walk the whole scene graph.
// Lights inside a region (desktop 蒙古: the camp fire) change every lit shader's key while that region is shown: a job can
// draw with such a light root switched on ({ lights }), so those variants are linked in advance too.
import * as THREE from 'three';

const LAYER = 31;
const MAX_PINNED = 220;
const _vp = new THREE.Vector4();

export function createWarm({ renderer, scene, MOBILE, target = () => null }) {
  const cam = new THREE.PerspectiveCamera(); cam.layers.set(LAYER);
  const props = renderer.properties;
  const jobs = [];
  const pinned = new WeakSet();
  let pinnedN = 0, seenPrograms = 0;
  const budget = MOBILE ? 3 : 6;
  // boost: while the loader covers the screen, hitches are invisible → many links per frame, big budget
  let boost = false;

  // "cold" = may need a link: a material without a program whose shader signature hasn't been drawn yet. (A rebuilt region's
  // fresh material objects map to programs already linked + pinned: they batch freely.)
  const seenSig = new Set();
  const baseOBC = THREE.Material.prototype.onBeforeCompile;
  const sig = (o, m) => `${m.type}|${m.customProgramCacheKey ? m.customProgramCacheKey() : ''}|${m.vertexShader ? m.vertexShader.length + ':' + m.fragmentShader.length : ''}|` +
    `${!!m.map}${!!m.normalMap}${!!m.emissiveMap}${!!m.alphaMap}${!!m.roughnessMap}${!!m.aoMap}${!!m.envMap}|${m.vertexColors}${m.transparent}${m.side}${m.alphaTest > 0}${m.flatShading}${m.fog}${m.toneMapped}${m.premultipliedAlpha}${m.dithering}|` +
    `${!!o.isInstancedMesh}${!!o.isSkinnedMesh}${!!o.instanceColor}${!!o.geometry.attributes.color}${!!o.geometry.morphAttributes.position}|${m.onBeforeCompile !== baseOBC ? String(m.onBeforeCompile).length : 0}|${m.defines ? JSON.stringify(m.defines) : ''}`;
  const mats = (o) => (Array.isArray(o.material) ? o.material : [o.material]);
  const cold = (o) => { for (const m of mats(o)) if (m && !props.get(m).currentProgram && !seenSig.has(sig(o, m))) return true; return false; };
  const learn = (o) => { for (const m of mats(o)) if (m) seenSig.add(sig(o, m)); };

  /** Pin every program three has linked (usedTimes + 1 → never released when its last material is disposed). */
  function pinPrograms() {
    const list = renderer.info.programs;
    if (!list || list.length === seenPrograms) return;
    seenPrograms = list.length;
    for (const p of list) if (!pinned.has(p) && pinnedN < MAX_PINNED) { pinned.add(p); p.usedTimes++; pinnedN++; }
  }

  const isUnder = (o, root) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };
  /**
   * → Promise resolved once every drawable under root has been drawn once (root stays as hidden as it was).
   * opts.lights: an Object3D whose lights are switched on for these draws; opts.skip: a subtree left out; opts.front: jump the queue.
   */
  function warm(root, opts = {}) {
    return new Promise((resolve) => {
      const list = [];
      root.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material && !(opts.skip && isUnder(o, opts.skip))) list.push(o); });
      if (!list.length) { resolve(); return; }
      // first each distinct material once (they may need a link), then the rest (buffers / textures only)
      const seen = new Set(), first = [], rest = [];
      for (const o of list) { const k = Array.isArray(o.material) ? o.material.map((m) => m.uuid).join() : o.material.uuid; (seen.has(k) ? rest : first).push(o); seen.add(k); }
      const job = { root, list: first.concat(rest), i: 0, resolve, lights: opts.lights || null };
      if (opts.front) jobs.unshift(job); else jobs.push(job);
    });
  }

  const saved = [];
  function reveal(o) { // o and every hidden ancestor visible for one draw
    saved.push(o, o.visible, o.frustumCulled, o.layers.mask);
    o.visible = true;
    for (let p = o.parent; p && p !== scene; p = p.parent) if (!p.visible) { saved.push(p, false, p.frustumCulled, p.layers.mask); p.visible = true; }
  }
  function show(o) { reveal(o); o.frustumCulled = false; o.layers.enable(LAYER); } // drawn on the warm layer, never culled
  function restore() {
    for (let i = saved.length - 4; i >= 0; i -= 4) { const o = saved[i]; o.visible = saved[i + 1]; o.frustumCulled = saved[i + 2]; o.layers.mask = saved[i + 3]; }
    saved.length = 0;
  }
  const lights = [], tops = [], batch = [];
  function tagLights() {
    lights.length = 0;
    scene.traverse((o) => { if (o.isLight) { lights.push(o, o.layers.mask); o.layers.enable(LAYER); } });
  }
  function hideTops() { // top-level children that aren't lights: hidden for the warm draw (the batch's ancestors get revealed)
    tops.length = 0;
    for (const c of scene.children) if (!c.isLight && c.visible) { tops.push(c); c.visible = false; }
  }
  function showTops() { for (const c of tops) c.visible = true; tops.length = 0; }

  /** Per frame, before the main render. → true while work is queued (the frame is "busy" for the governor). */
  function step(camera) {
    pinPrograms();
    if (!jobs.length) return false;
    const t0 = performance.now();
    cam.copy(camera, false); cam.layers.set(LAYER);
    tagLights();
    const sc = renderer.getScissorTest(), rt = renderer.getRenderTarget(), vp = renderer.getViewport(_vp), sh = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(target());
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setViewport(0, 0, 1, 1);
    renderer.shadowMap.autoUpdate = renderer.shadowMap.enabled; // depth programs of casters warm too (desktop)
    const mwa = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; // the main pass updates matrices; a 1×1 draw doesn't need them fresh
    const B = boost ? 60 : budget, progs = renderer.info.programs, p0 = progs ? progs.length : 0;
    while (jobs.length && performance.now() - t0 < B) {
      const j = jobs[0];
      // one batch: up to 24 meshes whose materials already have a program, or one new material alone (it may need a link)
      hideTops();
      let n = 0; batch.length = 0;
      while (j.i < j.list.length && n < 24) {
        const o = j.list[j.i];
        if (!isUnder(o, scene)) { j.i++; continue; } // removed meanwhile
        const c = cold(o);
        if (c && n > 0) break;
        show(o); j.i++; n++; batch.push(o);
        if (c) break;
      }
      if (n) {
        if (j.lights && isUnder(j.lights, scene)) j.lights.traverse((o) => { if (o.isLight) reveal(o); });
        try { renderer.render(scene, cam); } catch (e) { console.warn('[warm] draw failed', e); }
        for (const o of batch) learn(o);
      }
      restore(); showTops();
      if (j.i >= j.list.length) { jobs.shift(); j.resolve(); }
      // a program was linked: that was this frame's one heavy item
      if (!boost && progs && progs.length > p0) break;
    }
    for (let i = 0; i < lights.length; i += 2) lights[i].layers.mask = lights[i + 1];
    renderer.shadowMap.autoUpdate = sh;
    scene.matrixWorldAutoUpdate = mwa;
    renderer.setScissorTest(sc); renderer.setViewport(vp); renderer.setRenderTarget(rt);
    pinPrograms();
    return true;
  }

  return { warm, step, busy: () => jobs.length > 0, queue: () => jobs.map((j) => `${j.root.name || j.root.type}${j.lights ? '+L' : ''} ${j.i}/${j.list.length}`), pinPrograms, setBoost(on) { boost = !!on; }, get pinned() { return pinnedN; } };
}
