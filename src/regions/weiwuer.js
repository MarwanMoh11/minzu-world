// region-weiwuer (W2) — 维吾尔族 desert oasis: Id Kah-type mosque (gate faces east), 阿以旺 house with a grape trellis,
// bazaar along the road in, tonur with naan, dutar under a trellis, 赛乃姆 + dap in the plaza (古尔邦节), 达瓦孜 high wire,
// 晾房 raisin houses, karez well heads, vineyards and poplar windbreaks. Research: research/weiwuer/world.json (+ NOTES.md).
// Draw calls (lod 0, phone): town 1 + houses 1 + night windows 1 + vines 1 + home 1 + tonur 1 + clothing 1 + music 3 +
// festival 3 + dawaz 1 + trees 3 + crowd 1 + grass 1 + smoke 1 + strips 1 ≈ 21. Hotspots on landmarks merged into the town
// batch use invisible pick proxies (material.visible = false → no draw call).
import * as THREE from 'three';
import { G, TM, rnd, Batch } from '../kit/geo.js';
import { P, SB, surfaceMaterial } from './weiwuer/arch.js';
import { C, mosque, ayiwang, townHouse, stall, clothingStall, tonur, dawaz, liangfang, karez, vineField, vineCanopy, vineTexture, SOLID } from './weiwuer/build.js';
import { ANIMS, createTroupe as makeTroupe } from './weiwuer/troupe.js';

const PROXY = new THREE.MeshBasicMaterial({ visible: false });
const proxy = (x, y, z, w, h, d, ry = 0, key = null) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), PROXY);
  m.position.set(x, y + h / 2, z); m.rotation.y = ry;
  if (key) m.userData.hotspot = key;
  return m;
};

// town fabric: [x, z, w, d, h, ry, twoStorey]
const HOUSES = [[22, -22, 9, 7, 3.4, 0.05, true], [10, -27, 8, 7, 3.2, 0], [24, -11.5, 6, 7, 3.6, 0], [4, -40, 8, 6, 3.2, 0.1], [30, -24, 7, 7, 3.2, 0.1],
  [24, 24, 8, 7, 3.4, 0], [12, 22, 7, 6, 3.2, 0.05, true], [4, 32, 8, 6, 3.4, 0], [-22, 2, 7, 7, 3.2, 0], [-31, -3, 6, 8, 3.6, 0.1, true],
  [-25, 13, 6, 6, 3.0, 0], [32, 24, 7, 6, 3.2, 0], [16, -36, 8, 6, 3.0, 0], [38, -20, 7, 5, 3.0, 0], [-36, 10, 6, 6, 3.2, -0.1]];
const ROAD_A = [36, 14], ROAD_B = [8, 4];
const RD = (() => { const dx = ROAD_B[0] - ROAD_A[0], dz = ROAD_B[1] - ROAD_A[1], L = Math.hypot(dx, dz); return { x: dx / L, z: dz / L, L }; })();
const RN = { x: -RD.z, z: RD.x };              // perpendicular (north side of the road is −RN? see below)
const NORTH = RN.z < 0 ? RN : { x: -RN.x, z: -RN.z };
const roadPt = (s, off) => [ROAD_A[0] + RD.x * s + NORTH.x * off, ROAD_A[1] + RD.z * s + NORTH.z * off];
const FEST = [-2.5, -4.5];                      // dance circle centre (festival anchor −4, −6)
const DAWAZ_BASE = [-30, 28], DAWAZ_FOOT = [-14, 44];
const L1 = [-42, 40, 9, 5, 4.2, 0.3], L2 = [-52, 24, 7, 4.5, 3.8, -0.5];

export async function create(ctx) {
  const { kit, hl, MOBILE } = ctx;
  const group = new THREE.Group(); group.name = 'weiwuer';
  const detail = new THREE.Group(); detail.name = 'weiwuer-detail';
  group.add(detail); group.userData.detail = detail;
  const surf = surfaceMaterial();
  const nightMat = kit.mat.night(kit.mat.vc(0.55), { emissive: '#ffb35c', k: 1.5 });
  const folMat = kit.mat.foliage({ vertexColors: true, sway: 0.3, map: vineTexture(), alphaTest: 0.45 });
  const cast = ctx.tier >= 1;
  const R = rnd(17);
  const TB = new SB(), NB = new SB(), VB = new SB(), OB = new SB();
  const disposables = [];

  // ---------------------------------------------------------------- hero: mosque
  mosque(TB, NB, hl);
  await ctx.idle();

  // ---------------------------------------------------------------- home: 阿以旺 house (own mesh = compare target)
  const HB = new SB();
  ayiwang(HB, NB, VB, hl);
  const home = HB.mesh(surf, cast, true); home.name = 'weiwuer-home';
  group.add(home);
  for (const h of HOUSES) townHouse(OB, NB, hl, h, R);
  await ctx.idle();

  // ---------------------------------------------------------------- bazaar along the road in
  const kinds = ['fruit', 'melon', 'naan', 'carpet', 'copper', 'fruit'];
  const stalls = [];
  const headN = Math.atan2(-NORTH.x, -NORTH.z), headS = Math.atan2(NORTH.x, NORTH.z);
  [6, 10, 14, 18, 22, 26].forEach((s, i) => stalls.push({ s, side: 1, kind: kinds[i] }));
  [6, 10, 14, 18, 26].forEach((s, i) => stalls.push({ s, side: -1, kind: kinds[(i + 3) % kinds.length] }));
  for (const st of stalls) {
    const [x, z] = roadPt(st.s, st.side * 4.4); st.x = x; st.z = z; st.h = st.side > 0 ? headN : headS;
    stall(TB, NB, TM(x, hl(x, z), z, 0, st.h, 0), st.kind, R);
  }
  // clothing stall (compare 'clothing'): south side at s = 22
  const CBb = new SB(), CNb = new SB(); clothingStall(CBb, CNb, R);
  const [cx, cz] = roadPt(22, -4.4);
  const clothing = new THREE.Group(); clothing.position.set(cx, hl(cx, cz), cz); clothing.rotation.y = headS; clothing.name = 'weiwuer-clothing';
  clothing.add(CBb.mesh(surf, cast, true), CNb.mesh(nightMat, false, false));
  group.add(clothing);
  await ctx.idle();

  // ---------------------------------------------------------------- tonur (compare 'food')
  const FBb = new SB(), FNb = new SB(); tonur(FBb, FNb);
  const food = new THREE.Group(); food.name = 'weiwuer-food';
  const TX = 3.5, TZ = 8.5; food.position.set(TX, hl(TX, TZ), TZ); food.rotation.y = 0.4;
  food.add(FBb.mesh(surf, cast, true));
  const emb = FNb.mesh(nightMat, false, false); if (emb) food.add(emb);
  group.add(food);
  const smoke = kit.fx.smoke({ count: MOBILE ? 14 : 28, rise: 4.5, spread: 0.5, size: 1.1, life: 4.5, opacity: 0.22, seed: 4 });
  smoke.points.position.set(TX, hl(TX, TZ) + 1.45, TZ); detail.add(smoke.points); disposables.push(smoke.points);

  // ---------------------------------------------------------------- music: dutar player on a supa under a grape trellis
  const MX = 16, MZ = -8, MR = 0.6, my = hl(MX, MZ);
  const MBb = new SB();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) MBb.add(G.cyl(0.07, 0.08, 2.6, 6), C.wood, P.WOOD, TM(sx * 1.7, 1.3, sz * 1.5));
  for (const sz of [-1, 1]) MBb.add(G.box(3.7, 0.09, 0.09), C.woodD, P.WOOD, TM(0, 2.6, sz * 1.5));
  for (let i = 0; i < 6; i++) MBb.add(G.box(0.06, 0.06, 3.3), C.woodD, P.WOOD, TM(-1.75 + i * 0.7, 2.68, 0));
  MBb.box(0, 0, -0.2, 3.0, 0.46, 1.8, C.adobeD, P.ADOBE);
  MBb.box(0, 0.46, -0.2, 2.9, 0.05, 1.7, C.carpet, P.CARPET);
  MBb.add(G.cyl(0.15, 0.15, 2.6, 8), C.teal, P.CARPET, TM(0, 0.66, -0.95, 0, 0, Math.PI / 2));
  MBb.add(G.cyl(0.08, 0.1, 0.12, 8), C.copper, P.GOLD, TM(1.1, 0.57, -0.5));
  const music = new THREE.Group(); music.name = 'weiwuer-music';
  music.position.set(MX, my, MZ); music.rotation.y = MR;
  music.add(MBb.mesh(surf, cast, true));
  const dutarMan = kit.human.buildPerson('weiwuer', { sex: 'm', variant: 0, castShadow: cast });
  dutarMan.mesh.position.set(0.2, 0, 0.55); music.add(dutarMan.mesh);
  const dutar = kit.props.asMesh(kit.props.instrument('dutar'));
  const dz = new THREE.Vector3(0.42, 0.55, 0).normalize(), dyv = new THREE.Vector3(0, 0, 1), dxv = new THREE.Vector3().crossVectors(dyv, dz);
  dutar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dxv, dyv, dz)); dutar.position.set(-0.08, -0.06, 0.2);
  dutarMan.B.chest.add(dutar);
  group.add(music);
  vineCanopy(VB, MX - 2.1, MX + 2.1, MZ - 2.0, MZ + 2.0, my + 2.72, 7);
  await ctx.idle();

  // ---------------------------------------------------------------- festival (古尔邦节): dais with a dap player, dancers, bunting
  const QX = -6.0, QZ = -7.6, QR = 0.85, qy = hl(QX, QZ);
  const QBb = new SB();
  QBb.box(0, 0, 0, 2.8, 0.3, 1.8, C.wood, P.WOOD);
  QBb.box(0, 0.3, 0, 2.7, 0.04, 1.7, C.carpet, P.CARPET);
  QBb.add(G.cyl(0.22, 0.26, 0.36, 8), C.wood, P.WOOD, TM(0.55, 0.48, 0.12));
  QBb.add(G.cyl(0.27, 0.27, 0.1, 10), C.teal, P.CARPET, TM(0.55, 0.71, 0.12));
  QBb.add(G.cyl(0.16, 0.16, 2.4, 8), C.red, P.CARPET, TM(0, 0.5, -0.7, 0, 0, Math.PI / 2));
  const festival = new THREE.Group(); festival.name = 'weiwuer-festival';
  festival.position.set(QX, qy, QZ); festival.rotation.y = QR;
  festival.add(QBb.mesh(surf, cast, true));
  const dapMan = kit.human.buildPerson('weiwuer', { sex: 'm', variant: 2, castShadow: cast });
  dapMan.mesh.position.set(0.55, 0.32, 0.38); festival.add(dapMan.mesh);
  const dap = kit.props.asMesh(kit.props.instrument('dap'));
  dap.rotation.set(0, 0, Math.PI / 2); dap.position.set(0.02, -0.05, 0.1); dapMan.hands.L.add(dap);
  group.add(festival);
  // bunting poles over the dance circle
  const BP = [[-9, -0.5], [3.5, -10]];
  for (const [x, z] of BP) { TB.add(G.cyl(0.07, 0.09, 4.6, 6), C.woodD, P.WOOD, TM(x, hl(x, z) + 2.3, z)); TB.add(G.sph(0.12, 6), C.gold, P.GOLD, TM(x, hl(x, z) + 4.65, z)); }
  await ctx.idle();

  // ---------------------------------------------------------------- 达瓦孜 (compare 'sport')
  const DBb = new SB();
  const rope = dawaz(DBb, hl, DAWAZ_BASE, DAWAZ_FOOT);
  const sport = DBb.mesh(surf, cast, true); sport.name = 'weiwuer-dawaz';
  group.add(sport);
  // streamers: pole top + gate beam + bunting over the plaza (one instanced mesh)
  const anchors = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; anchors.push({ x: rope.top[0] + Math.cos(a) * 0.5, y: rope.top[1] + 0.05, z: rope.top[2] + Math.sin(a) * 0.5, ry: a }); }
  const gp = new THREE.Vector3(), gq = new THREE.Quaternion(), gs = new THREE.Vector3(); rope.gateM.decompose(gp, gq, gs);
  const gry = new THREE.Euler().setFromQuaternion(gq).y;
  for (let i = 0; i < 9; i++) { const u = -2.0 + i * 0.5; anchors.push({ x: gp.x + Math.sin(gry) * u, y: gp.y + 3.8, z: gp.z + Math.cos(gry) * u, ry: gry }); }
  const b0 = [BP[0][0], hl(...BP[0]) + 4.4, BP[0][1]], b1 = [BP[1][0], hl(...BP[1]) + 4.4, BP[1][1]];
  const bry = Math.atan2(b1[0] - b0[0], b1[2] - b0[2]);
  for (const a of kit.fx.ropeAnchors(b0, b1, MOBILE ? 12 : 18, 0.7)) anchors.push({ x: a[0] ?? a.x, y: a[1] ?? a.y, z: a[2] ?? a.z, ry: bry });
  const strips = kit.fx.clothStrips({ anchors, colors: [C.red, '#E8B90C', '#1F8A8A', '#F1E9D8', '#C8102E'], length: 0.55, width: 0.3, seed: 5 });
  detail.add(strips.mesh); disposables.push(strips.mesh);

  // ---------------------------------------------------------------- outskirts: raisin houses, karez, vineyards, lane trellis, pomegranates
  liangfang(TB, hl, ...L1); liangfang(TB, hl, ...L2);
  karez(TB, hl, [-65, -45], [-45, -25], 6);
  vineField(TB, VB, hl, 22, 40, 14, MOBILE ? 6 : 8, 0.2, 3);
  vineField(TB, VB, hl, 40, -32, 14, MOBILE ? 5 : 7, -0.3, 4);
  vineField(TB, VB, hl, 14, -47, 12, MOBILE ? 4 : 6, 0, 5);
  vineField(TB, VB, hl, -50, 4, 12, MOBILE ? 5 : 7, 1.4, 6);
  // grape-trellis lane south of the plaza
  const ly = hl(1, 20);
  for (let z = 13; z <= 27.01; z += 2.8) for (const x of [-1, 3]) TB.add(G.cyl(0.07, 0.08, 2.8, 6), C.wood, P.WOOD, TM(x, hl(x, z) + 1.4, z));
  for (let z = 13; z <= 27.01; z += 1.4) TB.add(G.box(4.3, 0.07, 0.07), C.woodD, P.WOOD, TM(1, ly + 2.82, z));
  vineCanopy(VB, -1.4, 3.4, 12.6, 27.4, ly + 2.9, 11);
  // pomegranate basket under the trees by the pool
  const pby = hl(-15.5, 10.2);
  TB.add(G.cyl(0.36, 0.28, 0.32, 10), '#B08A4E', P.WOOD, TM(-15.5, pby + 0.16, 10.2));
  const RP = rnd(23);
  for (let i = 0; i < 9; i++) TB.add(G.sph(0.09, 6), C.pom, 0, TM(-15.5 + (RP() - 0.5) * 0.4, pby + 0.36 + RP() * 0.08, 10.2 + (RP() - 0.5) * 0.4));
  TB.add(G.sph(0.09, 6, 0, Math.PI * 2, 0, Math.PI / 2), C.pom, 0, TM(-15.0, pby + 0.02, 10.8, Math.PI / 2, 0, 0));
  TB.add(G.cyl(0.085, 0.085, 0.01, 8), '#C21A3A', 0, TM(-15.0, pby + 0.03, 10.8));
  await ctx.idle();

  // ---------------------------------------------------------------- batches → meshes
  const town = TB.mesh(surf, cast, true); town.name = 'weiwuer-town'; group.add(town);
  const houses = OB.mesh(surf, cast, true); houses.name = 'weiwuer-houses'; houses.userData.hotspot = 'ayiwang'; group.add(houses);
  const lights = NB.mesh(nightMat, false, false); if (lights) { lights.name = 'weiwuer-lights'; group.add(lights); }
  const vines = VB.mesh(folMat, !MOBILE, true); vines.name = 'weiwuer-vines'; vines.userData.hotspot = 'grape'; group.add(vines);
  await ctx.idle();

  // ---------------------------------------------------------------- trees + ground cover
  const nearRoad = (x, z, w) => { // distance to the gate road (gate → (36,14)) and its outward extension
    const ax = 36, az = 14, bx = 80, bz = 34.3, dx = bx - ax, dz2 = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz2) / (dx * dx + dz2 * dz2)));
    return Math.hypot(x - ax - dx * t, z - az - dz2 * t) < w;
  };
  // keep the travel-menu cameras (homeView pos / posP) out of the crowns, with a view cone towards the town
  const HV = ctx.layout.homeView, camClear = (x, z) => [HV.pos, HV.posP].some((p) => p && (Math.hypot(x - p[0], z - p[2]) < 11
    || ((x - p[0]) * (HV.tgt[0] - p[0]) + (z - p[2]) * (HV.tgt[2] - p[2]) > 0 && Math.hypot(x - p[0], z - p[2]) < 24 && Math.abs((x - p[0]) * (HV.tgt[2] - p[2]) - (z - p[2]) * (HV.tgt[0] - p[0])) / Math.hypot(HV.tgt[0] - p[0], HV.tgt[2] - p[2]) < 9)));
  const nearKarez = (x, z) => { const t = Math.max(0, Math.min(1, ((x + 65) * 20 + (z + 45) * 20) / 800)); return Math.hypot(x + 65 - 20 * t, z + 45 - 20 * t) < 5.5; }; // gap in the windbreak where the karez line runs out
  const pts = [], RT = rnd(5), step = MOBILE ? 6.5 : 4.6;
  for (const r of [57.5, 62]) {
    const n = Math.round((Math.PI * 2 * r) / step);
    for (let i = 0; i < n; i++) {
      const a = ((i + (r > 60 ? 0.5 : 0)) / n) * Math.PI * 2, rr = r + (RT() - 0.5) * 1.6;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (nearRoad(x, z, 6) || Math.hypot(x - L2[0], z - L2[1]) < 10 || Math.hypot(x - L1[0], z - L1[1]) < 10 || nearKarez(x, z) || camClear(x, z)) continue;
      pts.push({ x, z, s: 0.95 + RT() * 0.35 });
    }
  }
  for (let s = 4; s < 34; s += MOBILE ? 8 : 5.5) for (const off of [-5.2, 5.2]) { // poplars lining the road from the gate
    const px = 36 + 0.907 * s - 0.42 * off, pz = 14 + 0.42 * s + 0.907 * off;
    if (px > 45.5 && !camClear(px, pz)) pts.push({ x: px, z: pz, s: 0.85 + RT() * 0.25 });
  }
  // golden-ratio order: tier caps (setCount keeps the first n) thin the windbreak evenly instead of cutting an arc out of it
  pts.forEach((p, i) => { p.k = (i * 0.618034) % 1; }); pts.sort((a, b) => a.k - b.k);
  const poplars = kit.cover.createTrees({ kind: 'poplar', points: pts, heightAt: hl, low: MOBILE, castShadow: !MOBILE, seed: 9 });
  poplars.mesh.userData.hotspot = 'home'; group.add(poplars.mesh);
  const FRUIT = [[-29, -21.5, 'mosque'], [-21, -21.5, 'mosque'], [-25, -30.5, 'mosque'], [-17, -30.5, 'mosque'],
    [-14, 11, 'pomegranate'], [-17.5, 13.5, 'pomegranate'], [27, -2.5, 'ayiwang'], [6, -17, 'ayiwang'], [-15, -6, 'ayiwang'], [17, 27, 'ayiwang'],
    [-25, -21.5, 'mosque'], [-17, -21.5, 'mosque'], [-29, -30.5, 'mosque'], [-21, -30.5, 'mosque'], [-25, 21, 'ayiwang'], [10, 30, 'ayiwang']];
  const fr = MOBILE ? FRUIT.slice(0, 10) : FRUIT;
  const fruit = kit.cover.createTrees({ kind: 'fruit', points: fr.map(([x, z, k]) => ({ x, z, s: k === 'pomegranate' ? 0.75 : 0.95 + RT() * 0.2 })), heightAt: hl, low: MOBILE, castShadow: !MOBILE, seed: 12 });
  fruit.mesh.userData.hotspotFor = (i) => (fr[i] ? fr[i][2] : 'ayiwang'); group.add(fruit.mesh);
  for (const [x, z] of fr.filter((f) => f[2] === 'pomegranate')) for (let i = 0; i < 12; i++) { // red fruit on the crown surface
    const a = i * 2.4, e = -0.15 + (i % 4) * 0.22, cy = hl(x, z) + 2.55, rr = 1.32;
    VB.add(G.sph(0.11, 5), C.pom, SOLID, TM(x + Math.cos(a) * Math.cos(e) * rr, cy + Math.sin(e) * rr * 0.7, z + Math.sin(a) * Math.cos(e) * rr));
  }
  const pomFruit = VB.mesh(folMat, false, false); if (pomFruit) { pomFruit.userData.hotspot = 'pomegranate'; detail.add(pomFruit); }
  const willows = kit.cover.createTrees({ kind: 'willow', points: [{ x: -14.5, z: 24, s: 0.9 }, { x: -6, z: 29.5, s: 0.8 }], heightAt: hl, low: MOBILE, seed: 14 });
  willows.mesh.userData.hotspot = 'karez'; group.add(willows.mesh);
  const GK0 = MOBILE ? 0.45 : 0.6;   // tier-0 grass share (phones: −1.3k tris, PERF-REGIONS-A)
  const grassN = Math.round((MOBILE ? 1800 : 6000) * (ctx.tier === 0 ? GK0 : 1));
  const grass = kit.cover.createGrass({
    center: { x: -14, z: -4 }, r: 38, count: grassN, colors: ['#3f5a22', '#b9b46a'], height: [0.35, 0.8], heightAt: hl, seed: 21,
    mask: (x, z) => { const dp = Math.hypot(x + 8, z - 22); if (dp > 6.3 && dp < 9.5) return true; return x > -30.5 && x < -13.5 && z > -39.5 && z < -12.5 && Math.abs(z + 26) > 1.9; },
  });
  detail.add(grass.mesh);
  await ctx.idle();

  // ---------------------------------------------------------------- people (one crowd, single culture)
  const roles = []; // {key, kind, ...} in priority order (tier drops cut from the end)
  const add = (n, o) => { for (let i = 0; i < n; i++) roles.push({ ...o, i }); };
  add(MOBILE ? 4 : 6, { kind: 'dancer', key: 'qurban' });
  add(1, { kind: 'baker', key: 'naan' });
  add(1, { kind: 'walker', key: 'dawaz', item: 'pole' });
  add(1, { kind: 'festDutar', key: 'qurban', item: 'dutar' });
  add(MOBILE ? 2 : 6, { kind: 'seller', key: 'bazaar' });
  add(MOBILE ? 2 : 7, { kind: 'shopper', key: 'bazaar' });
  add(1, { kind: 'homeSit', key: 'ayiwang' });
  add(MOBILE ? 2 : 4, { kind: 'clap', key: 'qurban' });
  add(MOBILE ? 1 : 4, { kind: 'browse', key: 'bazaar', item: 'basket' });
  add(MOBILE ? 1 : 4, { kind: 'fan', key: 'dawaz' });
  if (!MOBILE) { add(2, { kind: 'elder', key: 'mosque' }); add(1, { kind: 'listener', key: 'dutar' }); add(2, { kind: 'farmer', key: 'grape', item: 'basket' }); }
  const members = roles.map((r, k) => ({ id: 'weiwuer', sex: (r.kind === 'dancer' ? r.i % 2 : (k * 7) % 3 === 0) ? 'f' : 'm', variant: k % 3, item: r.item }));
  members.forEach((m, k) => { const r = roles[k]; if (['walker', 'festDutar', 'baker', 'elder', 'farmer'].includes(r.kind)) m.sex = 'm'; if (r.kind === 'homeSit') m.sex = 'f'; });
  const crowd = kit.crowd.createCrowd({ members, anims: ANIMS, seed: 31, castShadow: false, seg: MOBILE ? 4 : undefined });
  crowd.mesh.userData.hotspotFor = (i) => (roles[i] ? roles[i].key : 'bazaar');
  detail.add(crowd.mesh);
  const mv = []; // moving members: { i, fn(time) → set() }
  const W = (x, z) => hl(x, z);
  const sellerSlots = stalls.slice(0, 6), browseSlots = stalls.slice(5);
  const counts = {};
  roles.forEach((r, i) => {
    const n = (counts[r.kind] = (counts[r.kind] || 0) + 1) - 1;
    const set = (x, z, heading, anim, o = {}) => crowd.set(i, { x, y: o.y ?? W(x, z), z, heading, anim, phase: o.phase ?? i * 1.37, speed: o.speed ?? 1, amp: o.amp ?? 1 });
    if (r.kind === 'dancer') {
      const tot = roles.filter((q) => q.kind === 'dancer').length;
      mv.push({ i, fn: (t) => { const a = (n / tot) * Math.PI * 2 + t * 0.32, x = FEST[0] + Math.cos(a) * 2.5, z = FEST[1] + Math.sin(a) * 2.5;
        crowd.set(i, { x, y: W(x, z), z, heading: Math.atan2(-Math.sin(a), Math.cos(a)) }); } });
      set(FEST[0], FEST[1], 0, n % 2 ? 'sanam_walk' : 'sanam_walk', { phase: 0, speed: 1 });
    } else if (r.kind === 'baker') set(TX - 1.35, TZ - 0.35, Math.atan2(1.35, 0.35), 'bake', { phase: 0.3 });
    else if (r.kind === 'walker') {
      const [bx, by, bz] = rope.bot, [tx, ty, tz] = rope.top, up = Math.atan2(tx - bx, tz - bz);
      mv.push({ i, fn: (t) => { const c = Math.cos((t * Math.PI * 2) / 64), u = 0.14 + 0.6 * (0.5 - 0.5 * c), goingUp = Math.sin((t * Math.PI * 2) / 64) > 0;
        crowd.set(i, { x: bx + (tx - bx) * u, y: by + (ty - by) * u + 0.02, z: bz + (tz - bz) * u, heading: goingUp ? up : up + Math.PI }); } });
      set(bx, bz, up, 'balance', { y: by, speed: 0.8 });
    } else if (r.kind === 'festDutar') {
      const lx = -0.8, lz = 0.35, x = QX + lx * Math.cos(QR) + lz * Math.sin(QR), z = QZ - lx * Math.sin(QR) + lz * Math.cos(QR);
      set(x, z, QR, 'play', { y: qy + 0.32 });
    } else if (r.kind === 'seller') {
      const st = sellerSlots[n % sellerSlots.length], x = st.x - Math.sin(st.h) * 1.0, z = st.z - Math.cos(st.h) * 1.0;
      set(x, z, st.h, n % 3 === 2 ? 'carry' : 'idle', { amp: n % 3 === 2 ? 0 : 1 });
    } else if (r.kind === 'shopper') {
      const lane = n % 2 ? 1.1 : -1.1, v = 0.75 + (n % 3) * 0.12, L = RD.L - 4, ph = n * 7.3;
      mv.push({ i, fn: (t) => { const q = ((t * v + ph) % (2 * L)), fwd = q < L, s = 2 + (fwd ? q : 2 * L - q);
        const [x, z] = roadPt(s, lane * (fwd ? 1 : -1)); crowd.set(i, { x, y: W(x, z), z, heading: Math.atan2(RD.x, RD.z) + (fwd ? 0 : Math.PI) }); } });
      set(ROAD_A[0], ROAD_A[1], 0, 'walk', { speed: 0.85 });
    } else if (r.kind === 'browse') {
      const st = browseSlots[n % browseSlots.length], x = st.x + Math.sin(st.h) * 1.15, z = st.z + Math.cos(st.h) * 1.15;
      set(x, z, st.h + Math.PI, 'carry', { amp: 0 });
    } else if (r.kind === 'homeSit') set(47.6, -5.1, 0, 'sit', { y: hl(40, -4) + 0.03 });
    else if (r.kind === 'clap') {
      const a = [10, 60, 110, 290][n % 4] * Math.PI / 180, x = FEST[0] + Math.cos(a) * 5.2, z = FEST[1] + Math.sin(a) * 5.2;
      set(x, z, Math.atan2(FEST[0] - x, FEST[1] - z), 'clap');
    } else if (r.kind === 'fan') {
      const P2 = [[-10.5, 46.5], [-12, 48.8], [-15.5, 48.8], [-9.5, 43.6]][n % 4], tx = -22, tz = 36;
      set(P2[0], P2[1], Math.atan2(tx - P2[0], tz - P2[1]), n % 2 ? 'wave' : 'cheer', { amp: 0.6 });
    } else if (r.kind === 'elder') set(-23.5 + n * 1.1, -17.35, Math.PI, 'sit');
    else if (r.kind === 'listener') {
      const lx = -0.75, lz = 0.5, x = MX + lx * Math.cos(MR) + lz * Math.sin(MR), z = MZ - lx * Math.sin(MR) + lz * Math.cos(MR);
      set(x, z, MR + 0.5, 'sit', { y: my + 0.0 });
    } else if (r.kind === 'farmer') {
      const off = (n ? 1.2 : -2.4) + 0, ry = 0.2, cr = Math.cos(ry), sr = Math.sin(ry);
      mv.push({ i, fn: (t) => { const u = Math.sin(t * 0.06 + n * 2) * 5.5, x = 22 + cr * u + sr * off, z = 40 - sr * u + cr * off;
        crowd.set(i, { x, y: W(x, z), z, heading: Math.atan2(cr, -sr) + (Math.cos(t * 0.06 + n * 2) > 0 ? 0 : Math.PI) }); } });
      set(22, 40, 0, 'carry', { speed: 0.7, amp: 0.7 });
    }
  });
  mv.forEach((m) => m.fn(0));
  await ctx.idle();

  // ---------------------------------------------------------------- pick proxies (invisible) + hotspot targets
  const proxies = new THREE.Group(); proxies.name = 'weiwuer-proxies'; group.add(proxies);
  const gy = hl(-10, -26);
  const mosqueT = new THREE.Group(); mosqueT.add(proxy(-10.4, gy, -26, 8.4, 19.5, 21.5), proxy(-24, gy, -26, 35, 6.8, 30)); proxies.add(mosqueT);
  const bazaarT = new THREE.Group(); proxies.add(bazaarT);
  const bzr = Math.atan2(-RD.z, RD.x);
  const rowProxy = (s0, s1, side, tgt) => { const s = (s0 + s1) / 2, [x, z] = roadPt(s, side * 5.3); const m = proxy(x, hl(x, z), z, s1 - s0, 2.9, 3.4, bzr, tgt ? null : 'bazaar'); (tgt || proxies).add(m); };
  rowProxy(3.6, 28.2, 1, bazaarT); rowProxy(3.6, 20.4, -1); rowProxy(23.6, 28.2, -1);
  const grapeT = proxy(1, ly, 20, 5, 3.3, 15); proxies.add(grapeT);
  const karezT = proxy(-55, hl(-55, -35), -35, 30, 1.6, 4.5, -Math.PI / 4); proxies.add(karezT);
  const lfT = proxy(L1[0], hl(L1[0], L1[1]), L1[1], L1[2] + 0.4, L1[4] + 0.3, L1[3] + 0.4, L1[5]); proxies.add(lfT);
  proxies.add(proxy(L2[0], hl(L2[0], L2[1]), L2[1], L2[2] + 0.4, L2[4] + 0.3, L2[3] + 0.4, L2[5], 'liangfang'));
  const pomT = proxy(-15.8, hl(-15.8, 11.8), 11.8, 6, 3.6, 5); proxies.add(pomT);
  const oasisT = proxy(53, hl(53, 30), 30, 10, 9, 8, -0.4); proxies.add(oasisT);
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const hotspots = [
    { key: 'ayiwang', target: home, offset: v3(40.5, hl(40, -4) + 2.4, -4), radius: 7, view: [0.15, 0.5, 1] },
    { key: 'naan', target: food, offset: v3(0.4, 0.8, 0.2), radius: 2.2, view: [-0.5, 0.55, -0.85] },
    { key: 'atlas', target: clothing, offset: v3(0, 1.2, -0.6), radius: 2.4, view: [NORTH.x, 0.95, NORTH.z] },
    { key: 'dutar', target: music, offset: v3(0, 1.0, 0.2), radius: 2.6, view: [0.56, 0.45, 0.83] },
    { key: 'qurban', target: festival, offset: v3(0, 1.0, 2.4), radius: 5, view: [0.75, 0.5, 0.65] },
    { key: 'dawaz', target: sport, offset: v3(-22, hl(-22, 36) + 6.5, 36), radius: 9, view: [1, 0.35, 0.3] },
    { key: 'mosque', target: mosqueT, offset: v3(-10, gy + 8, -26), radius: 13, view: [1, 0.32, 0.12] },
    { key: 'bazaar', target: bazaarT, radius: 8, view: [0.35, 0.65, 1] },
    { key: 'grape', target: grapeT, radius: 4.5, view: [-0.2, 0.6, 1] },
    { key: 'karez', target: karezT, radius: 7, view: [0.3, 0.9, 0.75] },
    { key: 'liangfang', target: lfT, radius: 4.5, view: [0.2, 0.55, -1] },
    { key: 'pomegranate', target: pomT, radius: 3.2, view: [0.6, 0.45, 0.8] },
    { key: 'home', target: oasisT, radius: 10, view: [0.8, 0.55, 0.35] },
  ];
  const compareTargets = {
    home: { target: home, offset: v3(40.5, hl(40, -4) + 2.4, -4), radius: 9 }, food: { target: food, radius: 2.2 }, clothing: { target: clothing, radius: 2.4 },
    music: { target: music, radius: 2.6 }, festival: { target: festival, radius: 4 }, sport: { target: sport, offset: v3(-26, hl(-26, 32) + 7, 32), radius: 10 },
  };

  // ---------------------------------------------------------------- tier changes
  const nCrowd = members.length;
  const applyTier = (t) => {
    crowd.setVisibleCount(t === 0 && MOBILE ? Math.min(nCrowd, 12) : nCrowd);
    poplars.setCount(t === 0 && MOBILE ? Math.round(pts.length * 0.62) : pts.length);
    grass.setCount(Math.round(grassN * (t === 0 ? GK0 : 1) / (ctx.tier === 0 ? GK0 : 1)));
  };
  ctx.onTier(applyTier);
  applyTier(ctx.tier); // phones boot at tier 0 (PLAN §3.1): apply the caps now, not only on a later tier change

  // ---------------------------------------------------------------- update
  const hsDut = dutarMan.B.spine.position.y / 0.1, hsDap = dapMan.B.spine.position.y / 0.1;
  const seat = (B, hs) => {
    B.hips.position.set(0, (0.98 - 0.5) * hs, -0.05 * hs); B.hips.rotation.set(0, 0, 0);
    B.thighL.rotation.set(-1.5, 0, 0.1); B.thighR.rotation.set(-1.5, 0, -0.1); B.kneeL.rotation.set(1.45, 0, 0); B.kneeR.rotation.set(1.45, 0, 0);
    B.footL.rotation.set(0.05, 0, 0); B.footR.rotation.set(0.05, 0, 0);
  };
  function update(time, dt, night, view) {
    if (view && view.lod === 1) return;
    crowd.update(time);
    for (const m of mv) m.fn(time);
    smoke.update(time); strips.update(time);
    if (!view || view.camDist < 140) {
      kit.human.pose(dutarMan.B, 'play', time, { amp: 1 }); seat(dutarMan.B, hsDut);
      const B = dapMan.B, Bt = time * 2, hit = Math.pow(1 - (Bt - Math.floor(Bt)), 3);
      kit.human.pose(B, 'idle', time); seat(B, hsDap);
      B.armL.rotation.set(-1.25, -0.2, 0.55); B.elbowL.rotation.set(-1.35, 0, 0); B.handL.rotation.set(0, 0, 0);
      B.armR.rotation.set(-0.95, 0.35, -0.25); B.elbowR.rotation.set(-1.2 - 0.35 * hit, 0, 0); B.handR.rotation.set(0.5 * hit, 0, 0);
      B.head.rotation.set(0.06 * hit - 0.04, 0.3, 0);
    }
  }
  update(0, 0, 0, null);

  return {
    group, update, hotspots, compareTargets,
    dispose() {
      crowd.dispose();
      for (const p of disposables) { if (p.material && !p.material.userData?.shared && p !== strips.mesh) p.material.dispose(); }
      group.traverse((o) => { if (o.geometry && o !== crowd.mesh) o.geometry.dispose(); });
      dutarMan.mesh.skeleton?.dispose(); dapMan.mesh.skeleton?.dispose();
      group.removeFromParent();
    },
  };
}

// ---------------------------------------------------------------- far proxy: mosque gate + minarets + dome, flat-roof massing, poplar band
export function createFar(ctx) {
  const { kit, hl, MOBILE } = ctx;
  const group = new THREE.Group(); group.name = 'weiwuer-far';
  const b = new Batch(), y0 = hl(-10, -26);
  b.add(G.box(3, 14, 16), C.brickY, TM(-8, y0 + 7, -26));
  b.add(G.box(0.2, 11, 6), '#8f6a30', TM(-6.45, y0 + 5.5, -26));
  b.add(G.box(6, 13, 16), C.brickM, TM(-12, y0 + 6.5, -26));
  for (const [z, h] of [[-16.9, 18], [-35.1, 16.5]]) { b.add(G.cyl(0.85, 1.05, h, 6), C.brickY, TM(-7.9, y0 + h / 2, z)); b.add(G.cone(0.95, 1.6, 6), C.green, TM(-7.9, y0 + h + 0.8, z)); }
  b.add(G.sph(3.1, 8, 0, Math.PI * 2, 0, Math.PI / 2), C.green, TM(-16.5, y0 + 11.6, -26));
  b.add(G.box(6, 11.5, 6), C.brickM, TM(-16.5, y0 + 5.8, -26));
  b.add(G.box(34, 3.4, 29), C.brickM, TM(-24.5, y0 + 1.5, -26));
  b.add(G.box(14, 3.6, 14), C.adobe, TM(38, hl(40, -4) + 1.8, -4)); b.add(G.box(6.4, 4.9, 6.4), C.adobeL, TM(38, hl(40, -4) + 2.45, -4));
  for (const [x, z, w, d, h, ry] of HOUSES) b.add(G.box(w, h + 0.6, d), C.adobe, TM(x, hl(x, z) + h / 2, z, 0, ry || 0, 0));
  for (const [x, z, w, d, h, ry] of [L1, L2]) b.add(G.box(w, h, d), '#B98A5C', TM(x, hl(x, z) + h / 2, z, 0, ry, 0));
  b.add(G.cyl(0.15, 0.2, 14, 4), C.woodD, TM(DAWAZ_BASE[0], hl(...DAWAZ_BASE) + 7, DAWAZ_BASE[1]));
  const mass = b.mesh(kit.mat.vc(0.9), false, false); group.add(mass);
  const pts = [], R = rnd(8), n = MOBILE ? 46 : 80;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 59 + (R() - 0.5) * 4, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - 58, z - 24.5) < 8) continue;
    pts.push({ x, z, s: 1.0 + R() * 0.3 });
  }
  const trees = kit.cover.createTrees({ kind: 'poplar', points: pts, heightAt: hl, far: true, seed: 3 });
  group.add(trees.mesh);
  return { group };
}

export function createTroupe(ctx, opts = {}) { return makeTroupe(ctx, opts); }
