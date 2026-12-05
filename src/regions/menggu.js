// region-menggu (W2): the menggu-steppe world ported as the Mongol region (PLAN §12).
// Scene assembly = menggu main.js (ger + explode, distant gers, naadam horses, archer, 马头琴, ovoo/哈达, sheep) + plug-ins
// people / fauna / camp + steppe cover — no camera / UI / hotspot DOM (core does that). Local coords: ger at (0,0), door +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setCtx, heightAt, LOW } from './menggu/local.js';
import { createGer, collapseStatic, bakeSkinned, bakeStatic, getAtlas } from './menggu/ger.js';
import { createHorses } from './menggu/horses.js';
import { createOvoo, createArcher, createMatouqin, createSheep, mergePainted, G, T, extraUpdaters } from './menggu/props.js';
import { createGrass, createFlowers, createRocks, createWorn } from './menggu/steppe.js';
import * as people from './menggu/people.js';
import * as fauna from './menggu/fauna.js';
import * as camp from './menggu/camp.js';
export { createTroupe } from './menggu/troupe.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// distant camp: r 70–80, clear of the race track, camel loop, ovoo hill, lake, roadIn and cart track
const CAMP = [[62, -36, -0.5], [28, -71, 0.3], [-71, 22, 1.2], [70, -10, 0.2], [-47, 58, 0.6]];

/** The distant camp as ONE draw call: felt walls/roofs + red caps/doors, vertex colours, warm felt glow at night. */
function distantCamp(ctx, n) {
  const parts = [];
  for (const [x, z, ry] of CAMP.slice(0, n)) {
    const y = ctx.hl(x, z) - 0.1;
    const c = Math.cos(ry), s = Math.sin(ry);
    parts.push([T(G.cyl(4, 4, 1.7, 24, true), x, y + 0.85, z), '#ece4d2'],
      [T(G.cyl(0.8, 4.3, 1.45, 24, true), x, y + 2.42, z), '#f2ecdf'],
      [T(G.cyl(0.8, 0.8, 0.12, 12), x, y + 3.2, z), '#b8452b'],
      [T(G.box(1.0, 1.4, 0.1), x + s * 4.02, y + 0.7, z + c * 4.02, 0, ry, 0), '#a8322a']);
    for (const h of [0.55, 1.25]) parts.push([T(G.cyl(4.03, 4.03, 0.05, 24, true), x, y + h, z), '#8a7a62']);
  }
  const mat = ctx.kit.mat.night(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { emissive: '#ffa24a', k: 0.45 });
  const mesh = new THREE.Mesh(mergePainted(parts), mat);
  mesh.name = 'distant-gers'; mesh.userData.hotspot = 'ger'; mesh.receiveShadow = true;
  return mesh;
}

/** 蒙古奶茶 table by the campfire: low painted table, brick-tea kettle, bowls (one merged mesh, ≤ 4 meshes rule). */
function teaTable(ctx) {
  const g = new THREE.Group(); g.name = 'naicha';
  const x = -6.4, z = 11.6; g.position.set(x, ctx.hl(x, z), z); g.rotation.y = 0.5;
  const parts = [
    [T(G.box(0.95, 0.06, 0.62), 0, 0.36, 0), '#9a3424'],
    [T(G.box(0.86, 0.02, 0.53), 0, 0.395, 0), '#c24a2c'],
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push([T(G.box(0.07, 0.34, 0.07), sx * 0.4, 0.17, sz * 0.25), '#7a2a1c']);
  parts.push([T(G.box(0.9, 0.035, 0.035), 0, 0.31, 0.29), '#D9A441'], [T(G.box(0.9, 0.035, 0.035), 0, 0.31, -0.29), '#D9A441']);
  // copper kettle (dombo-style) with spout + lid knob
  parts.push([T(G.cyl(0.11, 0.13, 0.24, 12), -0.22, 0.53, 0.02), '#b8733a', 0.6], [T(G.cyl(0.07, 0.11, 0.05, 12), -0.22, 0.675, 0.02), '#c98a4a', 0.6],
    [T(G.sph(0.025, 6), -0.22, 0.71, 0.02), '#D9A441', 0.7], [T(G.cyl(0.015, 0.025, 0.2, 6), -0.06, 0.58, 0.02, 0, 0, -0.9), '#b8733a', 0.6]);
  // bowls of milk tea + a plate of 奶豆腐 curds
  for (const [bx, bz] of [[0.12, 0.14], [0.3, -0.1], [0.08, -0.16]]) {
    parts.push([T(G.cyl(0.07, 0.045, 0.05, 12), bx, 0.43, bz), '#f4f1ea'], [T(G.cyl(0.062, 0.062, 0.005, 12), bx, 0.452, bz), '#d8c3a0']);
  }
  parts.push([T(G.cyl(0.12, 0.1, 0.02, 12), 0.3, 0.415, 0.14), '#2f6fc4']);
  for (let i = 0; i < 4; i++) parts.push([T(G.box(0.05, 0.03, 0.05), 0.27 + (i % 2) * 0.06, 0.44, 0.11 + (i >> 1) * 0.06), '#efe6cf']);
  // felt cushions either side
  parts.push([T(G.cyl(0.24, 0.26, 0.08, 12), 0, 0.04, 0.62), '#1F4E8C'], [T(G.cyl(0.24, 0.26, 0.08, 12), 0, 0.04, -0.62), '#B8332B']);
  const mesh = new THREE.Mesh(mergePainted(parts), ctx.kit.mat.rig());
  mesh.castShadow = !LOW; mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

/** A woman in a 蒙古袍 by the ger (clothing theme): kit hero rig, slow idle. */
function deelWoman(ctx) {
  const P = ctx.kit.human.buildPerson('menggu', { sex: 'f', seg: LOW ? 6 : 9, castShadow: !LOW });
  const g = new THREE.Group(); g.name = 'deel';
  const x = 5.4, z = 1.9; g.position.set(x, ctx.hl(x, z), z); g.rotation.y = 0.55;
  g.add(P.mesh);
  return { group: g, P };
}

export async function create(ctx) {
  setCtx(ctx);
  const { kit } = ctx;
  kit.mat.setUniforms && kit.mat.setUniforms(ctx.U);
  const MOB = !!ctx.MOBILE, HIGH = !!ctx.HIGH;
  const group = new THREE.Group(); group.name = 'menggu';
  const detail = new THREE.Group(); detail.name = 'menggu-detail';
  group.add(detail); group.userData.detail = detail;
  const y0 = ctx.hl(0, 0);
  const hotspots = [];
  const updaters = [];
  let lod = 0, cardPoll = 0;

  // ---------- ground cover ----------
  extraUpdaters.length = 0;   // module-level list: drop tickers of a previously disposed instance
  // phones build the tier-1 cover and show a share of it by tier (tier 0 = struggling phone: ~60 %)
  const grass = createGrass(MOB ? 9000 : 30000, MOB ? 46 : 76);
  const rocks = createRocks(MOB ? 40 : 110);
  group.add(grass, createWorn(), rocks);
  const flowers = createFlowers(MOB ? 900 : 3000, MOB ? 48 : 72);
  detail.add(flowers);
  grass.userData.lod1Hide = rocks.userData.lod1Hide = true;
  const full = { g: grass.count, f: flowers.count, r: rocks.count };
  const coverK = (t) => MOB ? (t >= 1 ? [1, 1, 1] : [0.6, 0.5, 0]) : t >= 2 ? [1, 1, 1] : t === 1 ? [0.6, 0.6, 1] : [0.35, 0.35, 0.6];
  const setCover = (t) => { const [kg, kf, kr] = coverK(t); grass.count = Math.floor(full.g * kg); flowers.count = Math.floor(full.f * kf); rocks.count = Math.floor(full.r * kr); rocks.userData.off = !rocks.count; rocks.visible = !rocks.userData.off && lod === 0; };
  setCover(ctx.tier ?? (MOB ? 0 : 2));
  await ctx.idle();

  // ---------- ger + explode ----------
  const ger = createGer();
  ger.root.position.y = y0 + 0.04;
  ger.root.name = 'ger';
  group.add(ger.root);
  ger.root.traverse((o) => { if (o.isPointLight) { o.visible = false; o.intensity = 0; } });   // no extra lights (PLAN §3 rule 5)
  let explode = 0, explodeT = 0;
  hotspots.push({ key: 'ger', target: ger.root, offset: V(0, 2.2, 0), radius: 6.5, view: [0.62, 0.42, 0.78] });
  const farCamp = distantCamp(ctx, MOB ? 3 : 5);
  group.add(farCamp);
  await ctx.idle();

  // ---------- naadam horses ----------
  const horses = createHorses(MOB ? 2 : 5);   // phones: 2 racers (each a skinned draw call)
  group.add(horses.group);
  if (MOB) {
    horses.update(0.016, 0); horses.freezeRiders();   // jockeys fused into their horses (1 call each, no rider rig)
    horses.group.children.slice(1).forEach((o) => { if (!o.isPoints) o.userData.lod1Hide = true; });   // lod 1 (phone tris): lead rider only
  }
  const lead = horses.group.children[0];
  hotspots.push({ key: 'naadam', target: lead, offset: V(0, 1.7, 0), radius: 5.5 });
  await ctx.idle();

  // ---------- ovoo + 哈达, archer, 马头琴, sheep ----------
  const ovoo = createOvoo();
  group.add(ovoo.group);
  hotspots.push({ key: 'ovoo', target: ovoo.group, offset: V(0, 2.0, 0), radius: 6, view: [0.3, 0.35, 1] });
  const hadag = new THREE.Object3D(); hadag.position.set(0, 5.6, 0); ovoo.group.add(hadag);
  hotspots.push({ key: 'hadag', target: hadag, radius: 3.2, view: [0.3, 0.1, 1] });
  const archerPos = V(7, 0, -1); archerPos.y = ctx.hl(7, -1);
  const archer = createArcher(archerPos);
  archer.group.userData.hotspot = 'archery';
  group.add(archer.group);
  hotspots.push({ key: 'archery', target: archer.group, offset: V(0, 1.3, 0), radius: 3.2, view: [0.4, 0.3, 1] });
  const mtqPos = V(2.1, 0, 5.4); mtqPos.y = ctx.hl(2.1, 5.4) + 0.05;   // rug clear of the region disc's polygon offset
  const mtq = createMatouqin(mtqPos);
  mtq.group.rotation.y = 0.5;
  group.add(mtq.group);
  if (MOB) {   // phones: the player sits mid-stroke as a posed static mesh (rig cap 3: archer + two wrestlers animate)
    mtq.update(2.2);
    const i = extraUpdaters.indexOf(mtq.update); if (i >= 0) extraUpdaters.splice(i, 1);
    freezeRigs(mtq.group);
  }
  archer.group.userData.lod1Hide = mtq.group.userData.lod1Hide = true;
  hotspots.push({ key: 'matouqin', target: mtq.group, offset: V(0, 0.9, 0), radius: 1.9, view: [0.5, 0.35, 1] });
  const sheep = createSheep(new THREE.Vector2(15, -17), MOB ? 18 : 40);
  sheep.group.userData.hotspot = 'urga';
  detail.add(sheep.group);
  const woman = deelWoman(ctx);
  detail.add(woman.group);
  if (MOB) { ctx.kit.human.pose(woman.P.B, 'idle', 0, { ph: 1.3 }); freezeRigs(woman.group); woman.frozen = true; }
  hotspots.push({ key: 'deel', target: woman.group, offset: V(0, 1.0, 0), radius: 1.6, view: [0.35, 0.25, 1] });
  const table = teaTable(ctx);
  detail.add(table);
  hotspots.push({ key: 'naicha', target: table, offset: V(0, 0.45, 0), radius: 1.3, view: [0.4, 0.6, 1] });
  await ctx.idle();

  // ---------- plug-ins (menggu-steppe Promise.allSettled pattern: one failing never breaks the region) ----------
  const pctx = { THREE, scene: group, camera: ctx.camera, renderer: ctx.renderer, heightAt, U: ctx.U, HIGH, MOBILE: MOB };
  const plugins = [];
  for (const [name, mod, toDetail] of [['people', people, true], ['fauna', fauna, false], ['camp', camp, true]]) {
    try {
      const r = mod.create(pctx);
      if (!r || !r.group) continue;
      (toDetail ? detail : group).add(r.group);
      if (name === 'camp' && r.update) autoCollapse(r.group, (t) => r.update(t, 0.1, 0));
      plugins.push({ name, r, ok: true });
      for (const h of r.hotspots || []) hotspots.push({ key: h.key, target: h.target, offset: h.offset, radius: FRAME_R[h.key] });
    } catch (err) { console.warn(`[menggu] ${name} create failed`, err); }
    await ctx.idle();
  }
  // phones: the 搏克 ring's trampled-earth disc (vertex-alpha, like the worn ground) rides in the worn mesh (−1 draw call)
  if (MOB) {
    const worn = group.children.find((o) => o.name === 'worn');
    let disc = null;
    detail.traverse((o) => { if (!disc && o.isMesh && o.renderOrder === -1 && o.material.transparent && o.geometry.attributes.color?.itemSize === 4) disc = o; });
    if (worn && disc) {
      group.updateMatrixWorld(true);
      const g = disc.geometry.clone().applyMatrix4(new THREE.Matrix4().copy(worn.matrixWorld).invert().multiply(disc.matrixWorld));
      const mg = mergeGeometries([worn.geometry, g], false);
      if (mg) { worn.geometry.dispose(); worn.geometry = mg; disc.removeFromParent(); disc.geometry.dispose(); disc.material.dispose(); }
      g.dispose();
    }
  }
  // invisible pick proxies (material.visible = false → no draw call) for hotspots whose target has no mesh of its own
  // (哈达 on the ovoo, campfire, 勒勒车 anchors) and the 搏克 ring ground (its disc rides in the worn mesh on phones)
  const PROXY = new THREE.MeshBasicMaterial({ visible: false });
  const pickProxy = (key, geo, y) => { const h = hotspots.find((q) => q.key === key); if (!h) return; const m = new THREE.Mesh(geo, PROXY); m.position.y = y; m.userData.hotspot = key; m.name = `pick-${key}`; h.target.add(m); };
  pickProxy('hadag', new THREE.SphereGeometry(1.1, 6, 4), 0);
  pickProxy('campfire', new THREE.CylinderGeometry(1.3, 1.3, 3.2, 8), 1.6);   // tall: the card frames the fire 2 m up
  pickProxy('lele', new THREE.CylinderGeometry(1.7, 1.7, 2.6, 8), 1.3);
  pickProxy('boke', new THREE.CylinderGeometry(4.0, 4.0, 0.3, 12), 0.15);
  // no extra lights on phones; one at most on desktop (the campfire)
  group.traverse((o) => { if (o.isPointLight && (MOB || !o.parent || o.parent === ger.root)) { o.visible = false; o.intensity = 0; } });

  // shadows only on the ger + people (brief §4): everything else stops casting
  const faunaG = plugins.find((p) => p.name === 'fauna');
  const inFauna = (o) => { for (let p = o; p; p = p.parent) if (faunaG && p === faunaG.r.group) return true; return false; };
  group.traverse((o) => {
    if (!o.castShadow) return;
    let keep = o.isSkinnedMesh && !inFauna(o);
    for (let p = o; p && !keep; p = p.parent) if (p === ger.root) keep = true;
    if (!keep) o.castShadow = false;
  });

  // ---------- compare targets (contract anchors) ----------
  const fire = hotspots.find((h) => h.key === 'campfire');
  const boke = hotspots.find((h) => h.key === 'boke');
  const compareTargets = {
    home: { target: ger.root, offset: V(0, 2.4, 0), radius: 6.5 },
    food: { target: table, offset: V(0, 0.45, 0), radius: 1.4 },
    clothing: { target: woman.group, offset: V(0, 1.0, 0), radius: 1.6 },
    music: { target: mtq.group, offset: V(0, 0.9, 0), radius: 1.9 },
    festival: { target: lead, offset: V(0, 1.7, 0), radius: 5.5 },
    sport: boke ? { target: boke.target, offset: boke.offset, radius: 3.4 } : { target: ger.root, radius: 6 },
  };
  void fire;

  // runtime tier changes: thin / restore the cover instead of rebuilding; shadow casters only from tier 1 up
  const casters = []; group.traverse((o) => { if (o.castShadow) casters.push(o); });
  const setTier = (t) => { setCover(t); for (const o of casters) o.castShadow = t >= 1; };
  setTier(ctx.tier ?? (MOB ? 0 : 2));
  if (ctx.onTier) ctx.onTier(setTier);
  // lod 1: everything marked lod1Hide (grass, rocks, eagles, gazelles, caravan) + the ger's small parts
  const lod1Hide = []; group.traverse((o) => { if (o.userData.lod1Hide) lod1Hide.push(o); });

  function update(time, dt, night, view) {
    dt = Math.min(dt || 0.016, 0.1);
    if (view && view.lod !== lod) {
      lod = view.lod; detail.visible = lod === 0;
      for (const o of lod1Hide) o.visible = lod === 0 && !o.userData.off;
      ger.setLod(lod);
    }
    // closing the ger card reassembles an opened ger (core marks an open card with body.card-open)
    if (explodeT && (cardPoll -= dt) < 0) { cardPoll = 0.25; if (!document.body.classList.contains('card-open')) explodeT = 0; }
    if (explode !== explodeT) {
      explode = THREE.MathUtils.clamp(explode + Math.sign(explodeT - explode) * dt / 1.8, 0, 1);
      ger.setOpen(ease(explode));
    }
    ger.update(time, night);
    if (MOB) flowers.visible = night < 0.5;   // phones: flowers vanish in the dark anyway
    horses.update(dt, night);
    if (lod === 0) {
      archer.update(time);
      sheep.update(time);
      if (!woman.frozen) ctx.kit.human.pose(woman.P.B, 'idle', time, { ph: 1.3 });
    }
    for (const p of plugins) {
      if (!p.ok || !p.r.update || (lod && p.name !== 'fauna')) continue;
      try { p.r.update(time, dt, night); } catch (err) { p.ok = false; console.warn(`[menggu] ${p.name} update failed`, err); }
    }
  }

  function onAction(act) {
    if (act === 'explode') explodeT = explodeT ? 0 : 1;
  }

  return {
    group, update, hotspots, compareTargets, onAction,
    dispose() { /* core frees GPU resources of the subtree */ },
  };
}

/** bake every SkinnedMesh under `root` in its current pose (collect first: baking re-parents) */
function freezeRigs(root) { const l = []; root.traverse((o) => { if (o.isSkinnedMesh) l.push(o); }); l.forEach((o) => bakeSkinned(o)); }

/** Collapse the static parts of a plug-in group: run its update at two times, keep whatever moved / toggled
 *  (and its subtree) or uses a custom vertex shader; merge the rest per material (collapseStatic). */
function autoCollapse(root, step) {
  const snap = () => { const m = new Map(); root.traverse((o) => m.set(o, o.matrix.toArray().join(',') + o.visible)); return m; };
  root.updateMatrixWorld(true);
  step(0.5); root.traverse((o) => o.updateMatrix()); const a = snap();
  step(7.3); root.traverse((o) => o.updateMatrix()); const b = snap();
  step(13.1); root.traverse((o) => o.updateMatrix()); const c = snap();
  const keep = new Set();
  root.traverse((o) => {
    if (a.get(o) !== b.get(o) || b.get(o) !== c.get(o)) keep.add(o);
    const m = o.material;
    if (m && (m.isShaderMaterial || m.isPointsMaterial || m.transparent || (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile))) keep.add(o);
  });
  if (LOW) bakeStatic(root, keep, { atlas: getAtlas() });   // phones: wood/metal/flat + atlas parts → 2 meshes
  collapseStatic(root, keep);
}

// framing radii per plug-in subject (menggu FRAME_R)
const FRAME_R = { boke: 3.4, campfire: 2.6, lele: 2.6, urga: 3.2, camel: 3.2, eagle: 2.4 };

export { createFar } from './menggu/far.js';
