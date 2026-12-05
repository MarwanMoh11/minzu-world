// region-zang (W2): 藏族 high plateau — white monastery on its hill, 白塔 with mani cairns, 经幡 over the gate pass and down the
// hill, 碉房 village (home), yak herd by the turquoise lake, black yak-hair tent with tsampa + butter tea, 锅庄 circle with a
// 扎木聂 player, 押加 pair, 藏历新年 table with people offering 哈达. Research: research/zang/world.json (+ NOTES.md).
// Draw calls (phone, lod 0): ~23 · lod 1 (detail hidden): 8. Materials: vc, window night, yak, crowd, rig, strips, cover ×3, smoke.
import * as THREE from 'three';
import { Batch, G, TM } from '../kit/geo.js';
import { C, monastery, house, stupa, cairn, rope, tent, foodSet, losarSet, fbox } from './zang/build.js';
import { createHerd } from './zang/yak.js';
import { ANIMS, createTroupe as buildTroupe } from './zang/troupe.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FLAG5 = ['#1F4E8C', '#f4f2ee', '#B8332B', '#2E7D4F', '#E8B90C']; // blue, white, red, green, yellow (research landscape)

/** Road corridor (roadIn) distance, for masks. */
function roadDist(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** Gate-pass geometry: road centre point near the festival anchor, road direction (gate → town) and its normal. */
function gatePass(layout) {
  const [A, B] = layout.roadIn, [fx, , fz] = layout.compare.festival;
  const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l], n = [-d[1], d[0]];
  const along = (fx - A[0]) * d[0] + (fz - A[1]) * d[1];
  const c = [A[0] + d[0] * along, A[1] + d[1] * along];
  const at = (a, b) => [c[0] + d[0] * a + n[0] * b, c[1] + d[1] * a + n[1] * b]; // a along the road (towards town), b to the side
  if (n[1] < 0) { n[0] = -n[0]; n[1] = -n[1]; } // +b = the side away from the village (south-east of the road)
  return { c, d, n, at };
}

export async function create(ctx) {
  const { kit, hl, MOBILE, layout } = ctx;
  const HIGH = !MOBILE;
  const group = new THREE.Group(); group.name = 'zang';
  const detail = new THREE.Group(); detail.name = 'zang-detail';
  group.add(detail); group.userData.detail = detail;
  const vc = kit.mat.vc(0.86);
  const winMat = kit.mat.night(kit.mat.std('#2a1810', 0.8), { emissive: '#ffb35c', k: 1.6 });
  const glow = new Batch(), ropes = new Batch(), maniB = new Batch();
  const strips = [], stripsGate = [];
  const flagLine = (a, b, n, sag, list = strips) => { rope(ropes, a, b, sag); for (const p of kit.fx.ropeAnchors(a, b, n, sag)) { p.y -= 0.02; list.push(p); } };
  const hotspots = [], compareTargets = {};
  const disposables = [];

  // ---------------------------------------------------------------- hero: the white monastery
  const mB = new Batch();
  const mon = monastery(mB, glow, hl);
  const monMesh = mB.mesh(vc, true, true); monMesh.name = 'zang-monastery';
  group.add(monMesh);
  const F = mon.F, monC = V(F.x(0, 2), mon.got.D.top - 4, F.z(0, 2));
  hotspots.push({ key: 'monastery', target: monMesh, offset: monC, radius: 22, view: [Math.sin(F.h), 0.32, Math.cos(F.h)] });
  // prayer-flag lines from the roof corners down the hill (towards the market)
  const fl = mon.flagTops.slice(0, MOBILE ? 2 : 4);
  for (const [i, t] of fl.entries()) {
    const side = i % 2 ? 1 : -1, tx = t[0] + Math.sin(F.h) * 15 + Math.cos(F.h) * side * 2, tz = t[2] + Math.cos(F.h) * 15 - Math.sin(F.h) * side * 2;
    const gy = hl(tx, tz);
    ropes.add(G.cyl(0.06, 0.08, 3.6, 5), C.wood, TM(tx, gy + 1.8, tz));
    flagLine(t, [tx, gy + 3.5, tz], MOBILE ? 18 : 26, 1.4);
  }
  await ctx.idle();

  // ---------------------------------------------------------------- 碉房 village (home = the gate-side house at layout.home)
  const [hx, , hz] = layout.home;
  const hB = new Batch();
  const home = house(hB, glow, hl, { x: hx, z: hz, ry: 0, w: 10, d: 8, band: true, seed: 1 });
  for (const sx of [-1, 1]) { // low courtyard side walls + firewood stack (kept off the stand → home sight line)
    hB.add(fbox(0.55, 1.6, 5.2, 0.06, 0), C.white, TM(hx + sx * 5.1, hl(hx + sx * 5.1, hz + 6.6) - 0.3, hz + 6.6));
    hB.add(G.box(0.7, 0.18, 5.3), C.fire, TM(hx + sx * 5.1, hl(hx + sx * 5.1, hz + 6.6) + 1.32, hz + 6.6));
  }
  hB.add(G.box(2.2, 1.1, 0.9), C.fire2, TM(hx - 6.6, hl(hx - 6.6, hz - 1) + 0.5, hz - 1));
  const homeMesh = hB.mesh(vc, true, true); homeMesh.name = 'zang-home';
  group.add(homeMesh);
  hotspots.push({ key: 'home', target: homeMesh, offset: V(hx, home.hi + 3.5, hz), radius: 8, view: [0.15, 0.3, 1] });
  compareTargets.home = { target: homeMesh, offset: V(hx, home.hi + 3.5, hz), radius: 8 };
  const vB = new Batch();
  const HOUSES = [
    { x: 27.5, z: -51, ry: 0.22, w: 8.5, d: 7.5, seed: 2 },
    { x: 31, z: -64, ry: 0.08, w: 8, d: 7, stone: true, seed: 3 },
    { x: 51, z: -58.5, ry: -0.3, w: 7.5, d: 7, seed: 4 },
    { x: 22, z: -40.5, ry: 0.45, w: 7.5, d: 6.5, band: true, seed: 5 },
  ];
  const corners = [...home.corners];
  for (const h of HOUSES) corners.push(...house(vB, glow, hl, h).corners);
  const villMesh = vB.mesh(vc, HIGH, true); villMesh.name = 'zang-village'; villMesh.userData.hotspot = 'home';
  group.add(villMesh);
  for (const [i, c] of corners.entries()) for (let k = 0; k < 3; k++) strips.push({ x: c[0], y: c[1], z: c[2], ry: i * 1.3 + k * 2.1 });
  await ctx.idle();

  // ---------------------------------------------------------------- 白塔 stupa beside the road + mani cairns + flag strings
  const SX = 20, SZ = -4;
  const sB = new Batch();
  const st = stupa(sB, hl, SX, SZ);
  const stupaMesh = sB.mesh(vc, true, true); stupaMesh.name = 'zang-stupa';
  group.add(stupaMesh);
  hotspots.push({ key: 'baita', target: stupaMesh, offset: V(SX, hl(SX, SZ) + 4, SZ), radius: 6, view: [0.55, 0.3, -0.8] });
  const stupaFlags0 = strips.length;
  for (const [dx, dz] of [[5.8, 5.8], [-5.8, 5.8], [6.2, -5.4]]) {
    const x = SX + dx, z = SZ + dz, gy = hl(x, z);
    ropes.add(G.cyl(0.03, 0.03, 0.5, 3), C.wood, TM(x, gy + 0.2, z));
    flagLine([st.top[0], st.top[1] - 1.2, st.top[2]], [x, gy + 0.4, z], 14, 0.35);
  }
  const stupaFlags1 = strips.length;
  cairn(maniB, hl, SX + 6.4, SZ + 1.6, 0.9, 1);
  cairn(maniB, hl, SX - 5.9, SZ + 3.8, 0.75, 2);
  cairn(maniB, hl, 38, -22, 0.7, 3);
  // gate pass: two tall poles either side of the road, a flag line across it and down-lines to stakes, cairns at the feet
  const gp = gatePass(layout);
  const poles = [gp.at(-2, 5.2), gp.at(-2, -5.2)];
  const tops = poles.map(([x, z]) => [x, hl(x, z) + 7.0, z]);
  for (const [i, [x, z]] of poles.entries()) {
    const gy = hl(x, z);
    ropes.add(G.cyl(0.08, 0.12, 7.4, 6), '#5a4030', TM(x, gy + 3.5, z));
    ropes.add(G.cyl(0.2, 0.2, 0.6, 6), FLAG5[i * 2], TM(x, gy + 7.0, z));
    cairn(maniB, hl, x, z, 0.85, 7 + i);
    const s = i ? -1 : 1;
    for (const a of [-3.2, 3.2]) { const [sx, sz] = gp.at(-2 + a, s * 11); flagLine(tops[i], [sx, hl(sx, sz) + 0.3, sz], 11, 0.25, stripsGate); }
  }
  flagLine(tops[0], tops[1], 22, 1.0, stripsGate);
  const maniMesh = maniB.mesh(vc, false, true); maniMesh.name = 'zang-mani';
  detail.add(maniMesh);
  hotspots.push({ key: 'mani', target: maniMesh, offset: V(SX + 6.4, hl(SX + 6.4, SZ + 1.6) + 0.8, SZ + 1.6), radius: 2.5 });

  // flags: one InstancedMesh for all strings (wind via U.time / U.wind) + one for the gate pass
  const jing = new THREE.Group(); jing.name = 'zang-jingfan';
  const ropeMesh = ropes.mesh(vc, false, false); ropeMesh.userData.hotspot = 'jingfan';
  const flags = kit.fx.clothStrips({ anchors: [...stripsGate, ...strips], colors: FLAG5, width: 0.32, length: 0.43 });
  const g0 = stripsGate.length; // the strings running from the stupa's spire belong to the stupa card
  flags.mesh.userData.hotspotFor = (i) => (i >= g0 + stupaFlags0 && i < g0 + stupaFlags1 ? 'baita' : 'jingfan');
  jing.add(ropeMesh, flags.mesh);
  group.add(jing);
  const gc = gp.at(-2, 0);
  hotspots.push({ key: 'jingfan', target: jing, offset: V(gc[0], hl(gc[0], gc[1]) + 5, gc[1]), radius: 7, view: [0.6, 0.3, 0.75] });
  await ctx.idle();

  // ---------------------------------------------------------------- black yak-hair tent + 糌粑 / 酥油茶 (food anchor)
  const TX = 57.5, TZ = 20.5;
  const tB = new Batch();
  const tn = tent(tB, glow, hl, TX, TZ, 0.4);
  const tentMesh = tB.mesh(vc, true, true); tentMesh.name = 'zang-tent';
  group.add(tentMesh);
  hotspots.push({ key: 'tent', target: tentMesh, offset: V(TX, hl(TX, TZ) + 1.4, TZ), radius: 5, view: [-0.9, 0.35, 0.4] });
  const [fx, , fz] = layout.compare.food;
  const foodMesh = new THREE.Mesh(foodSet(kit.props.foodGeometry), kit.mat.rig());
  foodMesh.position.set(fx + 1, hl(fx + 1, fz - 0.5), fz - 0.5); foodMesh.rotation.y = 0.4 - Math.PI / 2; foodMesh.name = 'zang-food';
  foodMesh.userData.hotspot = 'zanba';
  detail.add(foodMesh);
  hotspots.push({ key: 'zanba', target: foodMesh, offset: V(0, 0.5, 0), radius: 1.6, view: [-0.6, 0.55, 0.6] });
  compareTargets.food = { target: foodMesh, offset: V(0, 0.5, 0), radius: 1.6 };
  const smoke = kit.fx.smoke({ count: MOBILE ? 12 : 26, rise: 5, spread: 0.7, size: 1.1, life: 6, opacity: 0.28 });
  smoke.points.position.set(...tn.smoke);
  detail.add(smoke.points);

  // ---------------------------------------------------------------- 藏历新年 table (festival) by the gate pass
  const lp = gp.at(1.5, 4.2);
  const losarMesh = new THREE.Mesh(losarSet(), kit.mat.rig());
  losarMesh.position.set(lp[0], hl(lp[0], lp[1]), lp[1]); losarMesh.rotation.y = Math.atan2(-gp.n[0], -gp.n[1]);
  losarMesh.name = 'zang-losar'; losarMesh.userData.hotspot = 'losar';
  detail.add(losarMesh);
  hotspots.push({ key: 'losar', target: losarMesh, offset: V(0, 0.7, 0), radius: 3.2 });
  compareTargets.festival = { target: losarMesh, offset: V(0, 0.7, 0), radius: 3.2 };

  // ---------------------------------------------------------------- 押加 (sport anchor): band + marker (moves with the tug) + ground lines
  const [yx, , yz] = layout.compare.sport;
  const yaj = new THREE.Group(); yaj.name = 'zang-yajia'; yaj.position.set(yx, hl(yx, yz), yz); yaj.userData.hotspot = 'yajia';
  const lB = new Batch();
  for (const x of [-0.95, 0, 0.95]) lB.add(G.box(0.07, 0.012, 2.4), '#f2efe6', TM(x, 0.02, 0));
  const lines = lB.mesh(vc, false, true);
  const bandB = new Batch();
  const curve = new THREE.CatmullRomCurve3([V(-1.82, 0.78, 0), V(-1.3, 0.42, 0), V(0, 0.3, 0), V(1.3, 0.42, 0), V(1.82, 0.78, 0)]);
  bandB.add(new THREE.TubeGeometry(curve, 24, 0.028, 4), '#c8272d');
  bandB.add(G.box(0.05, 0.3, 0.2), '#E8B90C', TM(0, 0.12, 0));
  const band = bandB.mesh(vc, false, false);
  yaj.add(lines, band);
  detail.add(yaj);
  hotspots.push({ key: 'yajia', target: yaj, offset: V(0, 0.5, 0), radius: 3, view: [0.3, 0.45, -1] });
  compareTargets.sport = { target: yaj, offset: V(0, 0.5, 0), radius: 3 };
  await ctx.idle();

  // ---------------------------------------------------------------- people: one crowd (all zang) + hero rigs
  const M = [];
  const add = (m) => { M.push({ id: 'zang', variant: 0, anim: 'idle', heading: 0, ...m }); return M.length - 1; };
  const [mx, , mz] = layout.compare.music;
  const GC = { x: mx + 0.5, z: mz + 2.5 }, GR = MOBILE ? 2.3 : 2.8, nDance = MOBILE ? 6 : 10;
  const dancers = [];
  for (let j = 0; j < nDance; j++) dancers.push(add({ sex: j < nDance / 2 ? 'm' : 'f', variant: j % 3, item: j < nDance / 2 ? undefined : 'khata', key: 'guozhuang' }));
  const ring = (a, r) => [GC.x + Math.sin(a) * r, GC.z - Math.cos(a) * r];
  for (const a of (MOBILE ? [2.6] : [2.4, 3.3, 4.3])) { const [x, z] = ring(a, GR + 1.9); add({ sex: a > 3 ? 'f' : 'm', variant: 1, anim: 'clap', x, z, heading: -a, key: 'guozhuang' }); }
  const yp = [add({ sex: 'm', variant: 1, anim: 'yajia', key: 'yajia' }), add({ sex: 'm', variant: 2, anim: 'yajia', key: 'yajia' })];
  for (const [i, [dx, dz]] of (MOBILE ? [[0, 2.4], [0.6, -2.5]] : [[-0.6, 2.4], [0.7, 2.6], [0.2, -2.5], [-1.2, -2.3]]).entries()) {
    add({ sex: i % 2 ? 'f' : 'm', variant: i % 3, anim: i % 2 ? 'clap' : 'cheer', x: yx + dx, z: yz + dz, heading: dz > 0 ? Math.PI : 0, key: 'yajia', phase: i * 0.7 });
  }
  const fa = gp.at(2.6, 5.6), fb = gp.at(0.6, 6.6), fc = gp.at(4.2, 4.8);
  const hAB = Math.atan2(fb[0] - fa[0], fb[1] - fa[1]);
  add({ sex: 'f', variant: 1, anim: 'khata', item: 'khata', x: fa[0], z: fa[1], heading: hAB, key: 'khata' });
  add({ sex: 'm', variant: 0, anim: 'khata', item: 'khata', x: fb[0], z: fb[1], heading: hAB + Math.PI, key: 'khata', phase: 0.4 });
  if (!MOBILE) add({ sex: 'm', variant: 2, anim: 'idle', item: 'khata', x: fc[0], z: fc[1], heading: Math.atan2(-gp.n[0], -gp.n[1]) + 0.5, key: 'losar' });
  const fp = foodMesh.position;
  add({ sex: 'f', variant: 2, anim: 'sit', item: 'bowl', x: fp.x - 0.2, z: fp.z + 1.0, heading: Math.PI + 0.2, key: 'zanba' });
  if (!MOBILE) add({ sex: 'm', variant: 1, anim: 'idle', item: 'bowl', x: fp.x - 1.3, z: fp.z - 0.6, heading: 1.2, key: 'zanba' });
  const walkers = [];
  for (let k = 0; k < (MOBILE ? 1 : 2); k++) walkers.push(add({ sex: k ? 'f' : 'm', variant: k + 1, anim: 'walk', key: 'baita', b0: k * 2.9 }));
  const PATH = [[30, -40], [20, -26], [8, -14], [-4, -4], [6, 6], [16, -8], [26, -20], [34, -32]];
  const plen = []; let ptot = 0;
  for (let i = 0; i < PATH.length; i++) { const a = PATH[i], b = PATH[(i + 1) % PATH.length]; plen.push(Math.hypot(b[0] - a[0], b[1] - a[1])); ptot += plen[i]; }
  const strollers = [];
  for (let k = 0; k < (MOBILE ? 1 : 2); k++) strollers.push(add({ sex: k ? 'm' : 'f', variant: k, anim: 'walk', key: 'zangpao', s0: k * ptot * 0.5 }));
  if (!MOBILE) add({ sex: 'm', variant: 1, anim: 'idle', x: 48.5, z: 9.5, heading: -0.8, key: 'yak' });

  const crowd = kit.crowd.createCrowd({ members: M.map((m) => ({ id: m.id, sex: m.sex, variant: m.variant, item: m.item })), anims: ANIMS, maxCount: M.length, seed: 9, seg: MOBILE ? 4 : undefined, castShadow: HIGH });
  crowd.mesh.name = 'zang-crowd';
  crowd.mesh.userData.hotspotFor = (i) => (M[i] ? M[i].key : 'zangpao');
  M.forEach((m, i) => crowd.set(i, { x: m.x ?? 0, y: hl(m.x ?? 0, m.z ?? 0), z: m.z ?? 0, heading: m.heading, anim: m.anim, phase: m.phase ?? i * 0.37, speed: 1 }));
  for (const i of dancers) crowd.set(i, { phase: 0, speed: 1 });
  for (const i of yp) crowd.set(i, { phase: 0 });
  detail.add(crowd.mesh);
  disposables.push(crowd);
  const gTarget = new THREE.Object3D(); gTarget.position.set(GC.x, hl(GC.x, GC.z) + 1, GC.z); detail.add(gTarget);
  hotspots.push({ key: 'guozhuang', target: gTarget, offset: V(0, 0, 0), radius: 4.5 });
  const khT = new THREE.Object3D(); khT.position.set(fa[0], hl(fa[0], fa[1]) + 1.2, fa[1]); detail.add(khT);
  hotspots.push({ key: 'khata', target: khT, radius: 2.4 });

  // hero rigs (≤ 3 on phones): 扎木聂 player by the circle, a woman and a man in chuba (clothing anchor)
  const heroes = [];
  const hero = (o) => {
    const p = kit.human.buildPerson('zang', { sex: o.sex, variant: o.variant, castShadow: HIGH });
    p.mesh.position.set(o.x, hl(o.x, o.z), o.z); p.mesh.rotation.y = o.heading; p.mesh.name = 'zang-hero-' + o.key;
    p.mesh.userData.hotspot = o.key;
    detail.add(p.mesh); heroes.push({ ...p, anim: o.anim, ph: o.ph || 0 });
    return p;
  };
  const [cx, , cz] = layout.compare.clothing;
  const pl = hero({ sex: 'm', variant: 0, x: mx + 2.5, z: mz - 0.8, heading: Math.atan2(GC.x - mx - 2.5, GC.z - mz + 0.8), anim: 'play', key: 'guozhuang' });
  const dr = kit.props.asMesh(kit.props.instrument('dranyen'));
  dr.position.set(-0.1, -0.24, 0.2); dr.quaternion.setFromUnitVectors(V(0, 0, 1), V(0.42, 0.6, 0.06).normalize());
  pl.B.chest.add(dr);
  const woman = hero({ sex: 'f', variant: 0, x: cx, z: cz, heading: 2.45, anim: 'idle', key: 'zangpao', ph: 1.3 });
  hero({ sex: 'm', variant: 0, x: cx + 1.15, z: cz + 0.75, heading: 2.3, anim: 'idle', key: 'zangpao', ph: 3.1 });
  hotspots.push({ key: 'zangpao', target: woman.mesh, offset: V(0, 1.1, 0), radius: 1.8 });
  hotspots.push({ key: 'guozhuang', target: pl.mesh, offset: V(0, 1.1, 0), radius: 3 });
  compareTargets.clothing = { target: woman.mesh, offset: V(0, 1.1, 0), radius: 1.6 };
  compareTargets.music = { target: pl.mesh, offset: V(0, 1.1, 0), radius: 2.2 };
  await ctx.idle();

  // ---------------------------------------------------------------- yak herd by the lake (emblem)
  const YAKS = [[40, 12, 0.4], [44.5, 7.5, 2.2], [47, 15.5, -1.0], [52, 9, 1.4], [58.5, 11.5, -2.4], [62, 4.5, 0.9],
    [60, 32, 2.8], [63, 39, -0.5], [55.5, 44, 1.9], [45, 3.5, -2.0]];
  const herdPts = YAKS.slice(0, MOBILE ? 8 : 10).map(([x, z, ry], i) => ({ x, z, ry, s: 0.92 + ((i * 37) % 10) / 60, coat: i }));
  const yaks = createHerd(herdPts, hl, { low: MOBILE, castShadow: HIGH });
  yaks.userData.hotspot = 'yak';
  detail.add(yaks);
  hotspots.push({ key: 'yak', target: yaks, offset: V(48, hl(48, 11) + 1, 11), radius: 9, view: [0.2, 0.45, -1] });

  // ---------------------------------------------------------------- ground: short pasture, flowers, rocks, lake shore stones, poplars
  const lake = layout.features.find((f) => f.type === 'lake');
  const level = layout.level;
  const ground = (x, z) => Math.hypot(x - lake.x, z - lake.z) > lake.r + 1.6 && roadDist(layout.roadIn, x, z) > 3.2
    && Math.hypot(x - F.x(0, 0), z - F.z(0, 0)) > 17 && Math.hypot(x - SX, z - SZ) > 3.6 && Math.hypot(x - TX, z - TZ) > 4;
  let hseed = 1;
  const rnd01 = () => { hseed = (hseed * 16807) % 2147483647; return hseed / 2147483647; };
  const grassMask = (x, z) => ground(x, z) && (hl(x, z) - level < 7 || rnd01() < 0.3);
  const nGrass = MOBILE ? 2600 : 9000;
  const grass = kit.cover.createGrass({ center: { x: 0, z: 0 }, r: 79, count: nGrass, colors: ['#566428', '#bdb06a'], height: [0.14, 0.42], mask: grassMask, heightAt: hl, seed: 21 });
  grass.mesh.userData.hotspot = 'yak'; // pasture taps → the yak card (were taptest misses)
  detail.add(grass.mesh);
  let flowers = null;
  if (!MOBILE) {
    flowers = kit.cover.createFlowers({ center: { x: 10, z: 0 }, r: 70, count: 520, colors: [['#f0c93a', '#e6b52c'], ['#a77be0', '#9468d0'], ['#f4f0e6', '#ece6f2']], height: [0.22, 0.36], mask: grassMask, heightAt: hl, seed: 23 });
    flowers.mesh.userData.hotspot = 'yak'; detail.add(flowers.mesh);
  }
  const rocks = kit.cover.createRocks({ center: { x: 0, z: 0 }, r: 78, count: MOBILE ? 30 : 64, colors: ['#9a8a70', '#8d877c', '#a89878', '#77736b'], height: [0.2, 1.3], heightAt: hl, seed: 25,
    mask: (x, z) => ground(x, z) && Math.hypot(x - 10, z + 10) > 24 && Math.hypot(x - hx, z - hz) > 14 });
  rocks.mesh.userData.hotspot = 'yak';
  detail.add(rocks.mesh);
  const shore = kit.cover.createRocks({ center: { x: lake.x, z: lake.z }, r: lake.r + 3, rMin: lake.r - 0.4, count: MOBILE ? 24 : 46, colors: ['#c9c2b4', '#a39a8c', '#e0dace', '#8d877c'], height: [0.12, 0.55], heightAt: hl, seed: 27 });
  shore.mesh.name = 'zang-lake-shore'; shore.mesh.userData.hotspot = 'lake';
  detail.add(shore.mesh);
  const lakeY = hl(lake.x + lake.r + 1, lake.z) - 0.6;
  // the water itself is core terrain (not pickable): an invisible disc (material.visible = false → no draw call) takes lake taps
  const lakePick = new THREE.Mesh(new THREE.CircleGeometry(lake.r, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
  lakePick.position.set(lake.x, lakeY + 0.45, lake.z); lakePick.name = 'zang-lake-pick'; lakePick.userData.hotspot = 'lake';
  detail.add(lakePick);
  hotspots.push({ key: 'lake', target: shore.mesh, offset: V(lake.x, lakeY, lake.z), radius: lake.r + 2, view: [-0.3, 0.55, -1] });
  const trees = kit.cover.createTrees({ kind: 'poplar', points: [[18, -50, 1], [19, -56.5, 0.9], [33.5, -71, 1.05], [44, -64.5, 0.95]].slice(0, MOBILE ? 3 : 4).map(([x, z, s], i) => ({ x, z, s, ry: i })), heightAt: hl, low: MOBILE });
  trees.mesh.userData.hotspot = 'home';
  detail.add(trees.mesh);

  // night windows (monastery + houses + tent door), one mesh
  const winMesh = glow.mesh(winMat, false, false); winMesh.name = 'zang-windows';
  group.add(winMesh);

  ctx.onTier((t) => {
    grass.setCount(t === 0 ? Math.round(nGrass * 0.6) : nGrass);
    if (flowers) flowers.mesh.visible = t > 0;
  });
  if (ctx.tier === 0) grass.setCount(Math.round(nGrass * 0.6));

  // ---------------------------------------------------------------- animation
  const CYC = 32, SLOW = 18, W1 = 0.12, W2 = 0.3, PER = SLOW * W1 + (CYC - SLOW) * W2;
  const aSlow = crowd.anim('guozhuang_slow'), aFm = crowd.anim('guozhuang_fast_m'), aFf = crowd.anim('guozhuang_fast_f');
  let lastFast = -1;
  const stupaR = 4.4, stupaW = 0.95 / 4.4;
  function update(time, dt, night, view) {
    if (view && view.lod !== 0) return;
    // 锅庄 circle: clockwise, slow then fast (32 s cycle)
    const k = Math.floor(time / CYC), tt = time - k * CYC, fast = tt >= SLOW ? 1 : 0;
    const rot = k * PER + (fast ? SLOW * W1 + (tt - SLOW) * W2 : tt * W1);
    for (let j = 0; j < dancers.length; j++) {
      const b = (j / dancers.length) * Math.PI * 2 + rot, [x, z] = ring(b, GR);
      crowd.set(dancers[j], { x, y: hl(x, z), z, heading: Math.PI / 2 - b });
    }
    if (fast !== lastFast) { lastFast = fast; for (let j = 0; j < dancers.length; j++) crowd.set(dancers[j], { anim: fast ? (j < dancers.length / 2 ? aFm : aFf) : aSlow }); }
    // stupa: clockwise circumambulation
    for (const i of walkers) {
      const b = M[i].b0 + time * stupaW, x = SX + Math.sin(b) * stupaR, z = SZ - Math.cos(b) * stupaR;
      crowd.set(i, { x, y: hl(x, z), z, heading: Math.PI / 2 - b });
    }
    // strollers on a loop through the plaza
    for (const i of strollers) {
      let s = (M[i].s0 + time * 1.05) % ptot, seg = 0;
      while (s > plen[seg]) { s -= plen[seg]; seg++; }
      const a = PATH[seg], b = PATH[(seg + 1) % PATH.length], f = s / plen[seg];
      const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      crowd.set(i, { x, y: hl(x, z), z, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) });
    }
    // 押加 tug
    const dx = 0.22 * Math.sin(time * 0.45) + 0.06 * Math.sin(time * 1.7);
    band.position.x = dx;
    crowd.set(yp[0], { x: yx - 1.2 + dx, y: yaj.position.y, z: yz, heading: -Math.PI / 2 });
    crowd.set(yp[1], { x: yx + 1.2 + dx, y: yaj.position.y, z: yz, heading: Math.PI / 2 });
    crowd.update(time);
    for (const h of heroes) kit.human.pose(h.B, h.anim, time + h.ph);
    smoke.update(time);
  }

  return {
    group, update, hotspots, compareTargets,
    dispose() { // materials are kit-cached (shared); the strip geometry is the kit's shared one
      for (const d of disposables) d.dispose();
      const keep = new Set([flags.mesh.geometry]);
      group.traverse((o) => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); });
    },
  };
}

// ---------------------------------------------------------------- far proxy: monastery massing (white + maroon + gold), stupa, village (1 call)
export function createFar(ctx) {
  const { kit, hl, layout } = ctx;
  const B = new Batch();
  monastery(B, null, hl, { lite: true });
  const [hx, , hz] = layout.home;
  house(B, null, hl, { x: hx, z: hz, ry: 0, w: 10, d: 8, lite: true, band: true });
  for (const h of [[27.5, -51, 0.22, 8.5, 7.5], [31, -64, 0.08, 8, 7], [51, -58.5, -0.3, 7.5, 7], [22, -40.5, 0.45, 7.5, 6.5]]) house(B, null, hl, { x: h[0], z: h[1], ry: h[2], w: h[3], d: h[4], lite: true });
  stupa(B, hl, 20, -4, { lite: true });
  const group = new THREE.Group(); group.name = 'zang-far';
  group.add(B.mesh(kit.mat.vc(0.86), false, false));
  return { group };
}

export function createTroupe(ctx, opts = {}) { return buildTroupe(ctx, opts); }
