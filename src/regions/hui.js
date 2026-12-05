// region-hui (W2) — 回族 quarter (回坊) north of the market: a Chinese-style mosque on an E–W axis (牌楼 gate east, prayer hall
// west, octagonal 邦克楼 pavilion in the courtyard), a lane of grey-brick courtyard houses, a 拉面 shop, the home courtyard with
// 盖碗茶 + 馓子, 开斋节 greetings and 油香 at the mosque gate, 花儿 + 口弦 on a bench, 掼牛 on a sandy field, a wetland pond
// and irrigated strips to the east. Research: research/hui/world.json (landscape, home, clothing, sport, music) + NOTES.md.
// Budget (phone, lod 0): ≈ 23 draw calls — every building is ONE mesh on one shared atlas material (hui/arch.js).
import * as THREE from 'three';
import { Arch, T, COL, archMaterial, archMesh, rect } from './hui/arch.js';
import * as BL from './hui/buildings.js';
import { SING, CHAQUAN, noodleStrands, cookAnimator, wrestlerAnimator, kouxianAnimator, createHuiTroupe } from './hui/people.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// ---------------------------------------------------------------- layout (region-local metres)
const HOUSES = [
  { x: 2.6, z: 26, w: 8, d: 7, face: 'E', window: true, tree: true },
  { x: 1.5, z: 34.4, w: 7.8, d: 7, face: 'E', wall: COL.earth, wallTile: T.PLASTER },
  { x: 3.5, z: 9, w: 9, d: 7, face: 'E', window: true, tree: true },
  { x: 17.5, z: 33, w: 8, d: 7, face: 'W', window: true, tree: true },
  { x: 17.5, z: -7.5, w: 10, d: 7, face: 'W', window: true },
  { x: 0, z: -30, w: 9, d: 8, face: 'S', tree: true },
  { x: -13, z: -30, w: 9, d: 8, face: 'S', wall: COL.earth, wallTile: T.PLASTER },
  { x: 14, z: -26, w: 8, d: 7, face: 'W', tree: true },
  { x: -26, z: -30, w: 8, d: 7, face: 'S' },
  { x: -22, z: 11, w: 9, d: 7, face: 'N', tree: true, window: true },
  { x: -10.5, z: 11, w: 9, d: 7, face: 'N', wall: COL.earth, wallTile: T.PLASTER },
  { x: -9, z: 24.5, w: 8, d: 7, face: 'E', tree: true },
  { x: -37.5, z: -4, w: 8, d: 6.5, face: 'E', wall: COL.earth, wallTile: T.PLASTER },
  { x: -36, z: 12, w: 7, d: 6.5, face: 'E' },
];
const HOME = { x: 23.25, z: 18, w: 14, d: 11.5, face: 'W', frontH: 0.9, open: true, gateX: 0, wing: true, porch: 1.1, hallH: 3.3, lift: 0.1 };
const RING = [-22, 32], POND = [32, -6];
// footprints for cover masks (x0, z0, x1, z1)
function footprints() {
  const F = [[-28.6, -20.2, 9.6, 4.2], [14.4, 1, 22.6, 10.6], [17, 10.4, 29.6, 25.6]];
  for (const h of HOUSES) { const ew = h.face === 'E' || h.face === 'W'; const hx = (ew ? h.d : h.w) / 2 + 0.8, hz = (ew ? h.w : h.d) / 2 + 0.8; F.push([h.x - hx, h.z - hz, h.x + hx, h.z + hz]); }
  return F;
}
const inF = (F, x, z) => F.some((f) => x > f[0] && x < f[2] && z > f[1] && z < f[3]);

export async function create(ctx) {
  const { kit, hl, MOBILE, U } = ctx;
  const desk = !MOBILE, low = ctx.tier === 0;
  const group = new THREE.Group(); group.name = 'region-hui';
  const detail = new THREE.Group(); detail.name = 'hui-detail'; group.add(detail); group.userData.detail = detail;
  const mat = archMaterial(U, MOBILE);
  const own = [];   // geometries/materials we created (shared kit caches excluded)
  const mesh = (fn, name, cast = true, parent = group) => { const A = new Arch(); fn(A); const m = archMesh(A, mat, name, cast); parent.add(m); own.push(m.geometry); return m; };

  // ---- architecture (one mesh each)
  const mosqueM = mesh((A) => BL.mosque(A, hl), 'hui-mosque');
  const gateM = mesh((A) => BL.gate(A, hl), 'hui-gate');
  const pavM = mesh((A) => BL.pavilion(A, hl), 'hui-bangke');
  await ctx.idle();
  const panelsM = mesh((A) => BL.carvedPanels(A, hl), 'hui-zhuandiao', false, detail);
  let homeY = 0;
  const homeM = mesh((A) => { homeY = BL.house(A, hl, HOME); }, 'hui-home');
  let shopY = 0;
  const shopM = mesh((A) => { shopY = BL.shop(A, hl); }, 'hui-lamian');
  await ctx.idle();
  const R = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(17);
  const yardTrees = [];
  const townM = mesh((A) => {
    for (const h of HOUSES) {
      BL.house(A, hl, { ...h, R });
      if (h.tree) { // courtyard tree position (house-local (-0.8, courtyard centre z))
        const ry = BL.FACE[h.face], hd = h.d / 2, zf = -hd + Math.min(4.6, h.d * 0.45), lz = (zf + hd) / 2, lx = -0.8;
        yardTrees.push({ x: h.x + lx * Math.cos(ry) + lz * Math.sin(ry), z: h.z - lx * Math.sin(ry) + lz * Math.cos(ry), s: 0.75 + R() * 0.2 });
      }
    }
    // benches (music square), the home elder's stool
    const bench = (x, z, len, alongX) => { const y = hl(x, z); A.box(x, y + 0.4, z, alongX ? len : 0.42, 0.07, alongX ? 0.42 : len, COL.timber, T.WOOD, 0.6); for (const s of [-1, 1]) A.box(x + (alongX ? s * len * 0.4 : 0), y, z + (alongX ? 0 : s * len * 0.4), alongX ? 0.08 : 0.36, 0.4, alongX ? 0.36 : 0.08, COL.timberD, 0, 1); };
    bench(-24.75, 20, 1.7, false); bench(-25, 23.3, 1.8, true);
    A.box(21.7, homeY + 0.28, 15.0, 0.38, 0.45, 0.38, COL.timber, T.WOOD, 0.5);
    // sandy 掼牛 field with a low wooden fence
    const [rx, rz] = RING, ry0 = hl(rx, rz);
    for (let k = 0; k < 28; k++) {
      const a0 = k / 28 * PI * 2, a1 = (k + 1) / 28 * PI * 2;
      const p = (a, r) => [rx + Math.cos(a) * r, hl(rx + Math.cos(a) * r, rz + Math.sin(a) * r) + 0.14, rz + Math.sin(a) * r];
      A.quad(p(a0, 0.01), p(a0, 6.2), p(a1, 6.2), p(a1, 0.01), COL.sand, T.PLASTER, [[0, 0], [0, 5], [1, 5], [1, 0]], [0, 1, 0]);
    }
    for (let k = 0; k < 18; k++) {
      if (k === 13) continue; // opening toward the quarter
      const a0 = k / 18 * PI * 2, a1 = (k + 1) / 18 * PI * 2, r = 7.2;
      const x0 = rx + Math.cos(a0) * r, z0 = rz + Math.sin(a0) * r, x1 = rx + Math.cos(a1) * r, z1 = rz + Math.sin(a1) * r;
      const y0 = hl(x0, z0), y1 = hl(x1, z1);
      A.box(x0, y0 - 0.1, z0, 0.12, 1.05, 0.12, COL.timberD, T.WOOD, 1);
      A.geo(BL_rod([x0, y0 + 0.82, z0], [x1, y1 + 0.82, z1], 0.035), COL.timber, T.WOOD);
      A.geo(BL_rod([x0, y0 + 0.45, z0], [x1, y1 + 0.45, z1], 0.03), COL.timber, T.WOOD);
    }
    void ry0;
  }, 'hui-town');
  townM.userData.hotspot = 'home';
  // irrigated field strips east of the quarter (Yellow-River plain) — card ningxia
  const fieldsM = mesh((A) => {
    const strip = (x0, x1, z0, z1, col) => {
      const nx = Math.max(1, Math.round((x1 - x0) / 3)), nz = Math.max(1, Math.round((z1 - z0) / 3));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const xa = x0 + (x1 - x0) * i / nx, xb = x0 + (x1 - x0) * (i + 1) / nx, za = z0 + (z1 - z0) * j / nz, zb = z0 + (z1 - z0) * (j + 1) / nz;
        const P = (x, z) => [x, hl(x, z) + 0.06, z];
        A.quad(P(xa, za), P(xa, zb), P(xb, zb), P(xb, za), col, T.PLASTER, [[0, 0], [0, 1], [1, 1], [1, 0]], [0, 1, 0]);
      }
    };
    const cols = ['#5f7d2e', '#7c9238', '#4f6e2a', '#a49a52'];
    for (let k = 0; k < 6; k++) { const z0 = 6 + k * 3.3; strip(31, Math.min(44, Math.sqrt(46 * 46 - (z0 + 3) ** 2)), z0, z0 + 2.9, cols[k % 4]); }
    for (let k = 0; k < 5; k++) { const z0 = -32 + k * 3.3; strip(28, Math.min(42, Math.sqrt(46 * 46 - z0 * z0)), z0, z0 + 2.9, cols[(k + 1) % 4]); }
  }, 'hui-fields', false);
  fieldsM.userData.hotspot = 'ningxia';
  await ctx.idle();

  // ---- small hero props (own meshes, in detail)
  const teaM = mesh((A) => BL.teaSet(A, () => homeY + 0.28, 22.45, 15.6), 'hui-gaiwan', false, detail);
  const sanziM = mesh((A) => BL.sanziPlate(A, () => homeY + 0.28 - 0.0, 22.05, 15.45), 'hui-sanzi', false, detail);
  const youM = mesh((A) => BL.youxiangTable(A, hl, 12.25, -4.4), 'hui-youxiang', false, detail);
  const bullRoot = new THREE.Group(); bullRoot.name = 'hui-guanniu';
  bullRoot.position.set(RING[0] - 0.6, hl(RING[0], RING[1]), RING[1] - 0.3); bullRoot.rotation.y = 0.35;
  let horns = null;
  const bullM = mesh((A) => { horns = BL.bull(A); }, 'hui-bull', true, bullRoot);
  detail.add(bullRoot);

  // ---- trees (one instanced mesh per kind)
  const lowTrees = MOBILE;
  const poplarPts = [];
  for (let z = -34; z <= 30; z += MOBILE ? 5 : 3.5) if (Math.abs(z - POND[1]) > 9 && !(z > 9 && z < 27)) poplarPts.push({ x: 29.2 + Math.sin(z) * 0.3, z, s: 0.9 + ((z * 7.3) % 1 + 1) % 1 * 0.3 });
  for (const [x, z] of [[4.6, 40.5], [13.8, 39.5], [-31.5, -14], [-32, -20], [-31, 2], [-18, -38], [-5, -38.5], [24, -30], [-40.5, 4]]) poplarPts.push({ x, z, s: 1.0 });
  const willowPts = [[25.8, -11.5], [26.6, -0.5], [38.3, -12.5], [38.7, 0.5], [-28, 18.2], [-31.5, 26.5], [5, -22.5]].map(([x, z]) => ({ x, z, s: 1.05 }));
  const fruitPts = [[3.6, -12.8], [3.6, -3.2], [-12, -12.6], [-12, -3.4], [19.2, 13.2], ...yardTrees.map((t) => [t.x, t.z])].map(([x, z], i) => ({ x, z, s: i < 4 ? 1.1 : 0.85 }));
  const trees = [['poplar', poplarPts], ['willow', willowPts], ['fruit', fruitPts]].map(([kind, points]) => {
    const t = kit.cover.createTrees({ kind, points, heightAt: hl, low: lowTrees, castShadow: desk });
    t.mesh.name = 'hui-trees-' + kind; t.mesh.userData.hotspot = kind === 'fruit' ? 'home' : 'ningxia'; group.add(t.mesh); return t;
  });
  await ctx.idle();

  // ---- ground cover: dry loess grass on the outskirts, reeds round the pond
  const F = footprints();
  const grass = kit.cover.createGrass({
    center: { x: 0, z: 0 }, r: 46, rMin: 18, count: MOBILE ? (low ? 900 : 1500) : 5000, colors: ['#6f6a3c', '#cdbb7c'], height: [0.25, 0.6], heightAt: hl, seed: 21,
    mask: (x, z) => !inF(F, x, z) && Math.abs(x - 10) > 3.5 && Math.hypot(x - POND[0], z - POND[1]) > 8 && Math.hypot(x - RING[0], z - RING[1]) > 7.6 && !(x > 27.5 && ((z > 5.5 && z < 26) || (z > -32.5 && z < -15))),
  });
  grass.mesh.name = 'hui-grass'; detail.add(grass.mesh);
  const reeds = kit.cover.createGrass({ center: { x: POND[0], z: POND[1] }, r: 9.2, rMin: 6.4, count: MOBILE ? 260 : 700, colors: ['#4e5a28', '#b9a764'], height: [1.0, 1.9], heightAt: hl, seed: 23 });
  reeds.mesh.name = 'hui-reeds'; detail.add(reeds.mesh);
  ctx.onTier((t) => { grass.setCount(Math.round(grass.count * (t === 0 ? 0.6 : 1))); });

  // ---- people: one crowd (hui costumes) + three hero rigs
  const M = [];   // { m: member, pos:[x,z], h, anim, ph, key, phone, y?, walk? }
  const add = (sex, variant, x, z, h, anim, key, o = {}) => M.push({ m: { id: 'hui', sex, variant, scale: o.scale }, x, z, h, anim, key, ph: o.ph ?? M.length * 0.7, phone: o.phone ?? true, y: o.y, walk: o.walk, amp: o.amp });
  // 开斋节 greetings at the gate (hand on heart; men with men, women with women)
  add('m', 0, 11.4, -9.5, 0, 'heart', 'kaizhai'); add('m', 1, 11.4, -8.15, PI, 'heart', 'kaizhai', { ph: 2.1 });
  add('f', 1, 12.9, -11.7, 0.1, 'heart', 'kaizhai', { phone: desk }); add('f', 2, 13.0, -10.4, PI + 0.1, 'heart', 'kaizhai', { phone: desk, ph: 1.3 });
  // 油香 handed out just outside the gate
  add('f', 0, 13.05, -4.4, -PI / 2, 'idle', 'youxiang'); add('m', 2, 11.35, -4.5, PI / 2, 'carry', 'youxiang', { amp: 0 });
  // noodle shop customers on the bench
  for (const [x, ph] of [[16.5, 0], [18.25, 1.7], [19.95, 3.1]]) add(x === 18.25 ? 'f' : 'm', x === 19.95 ? 1 : 0, x, 8.33, 0, 'sit', 'lamian', { y: 'shop', phone: x !== 19.95 || desk, ph });
  // clothing pair chatting by the lane + children
  add('m', 0, 12.2, 26.4, faceTo(12.2, 26.4, 13.1, 25.6), 'idle', 'fushi'); add('f', 0, 13.1, 25.6, faceTo(13.1, 25.6, 12.2, 26.4), 'idle', 'fushi', { ph: 4 });
  add('m', 0, 14.9, 23.2, -2.2, 'wave', 'fushi', { scale: 0.62 }); add('f', 0, 15.6, 24.1, -2.6, 'clap', 'fushi', { scale: 0.6, phone: desk });
  // lane walkers (ping-pong along the lane)
  add('m', 2, 9.3, 0, 0, 'walk', 'fushi', { walk: [-12, 36, 1.15, 0] }); add('f', 2, 10.8, 0, 0, 'walk', 'fushi', { walk: [36, -12, 1.0, 0.35] });
  add('m', 1, 9.6, 0, 0, 'walk', 'fushi', { walk: [2, 31, 0.9, 0.62], phone: desk }); add('f', 1, 10.5, 0, 0, 'walk', 'fushi', { walk: [-10, 14, 0.85, 0.15], phone: desk });
  // home: elder at the tea table, a woman serving
  add('m', 1, 21.7, 15.0, faceTo(21.7, 15.0, 22.45, 15.6), 'sit', 'gaiwan', { y: 'home' }); add('f', 2, 23.6, 16.9, faceTo(23.6, 16.9, 22.4, 15.8), 'carry', 'gaiwan', { y: 'home', amp: 0, phone: desk });
  // 花儿 singer facing the 口弦 player + listeners
  add('m', 2, -22.7, 20.5, -PI / 2, 'sing', 'huaer'); add('f', 0, -25.3, 23.05, faceTo(-25.3, 23, -23.6, 20.3), 'sit', 'huaer', { phone: desk }); add('f', 1, -24.5, 23.05, faceTo(-24.5, 23, -23.6, 20.3), 'sit', 'huaer');
  // 掼牛 onlookers
  for (const [a, an, sx, v] of [[200, 'cheer', 'm', 0], [235, 'clap', 'f', 1], [300, 'idle', 'm', 1], [340, 'clap', 'm', 2], [25, 'cheer', 'm', 0], [160, 'idle', 'f', 2]]) {
    const r = 8.2, x = RING[0] + Math.cos(a * PI / 180) * r, z = RING[1] + Math.sin(a * PI / 180) * r;
    add(sx, v, x, z, faceTo(x, z, RING[0], RING[1]), an, 'guanniu', { phone: a < 320 && a > 190 || a === 25 });
  }
  // two youths practising 查拳 near the field; a man crossing the mosque courtyard
  add('m', 0, -14.2, 33.2, PI * 0.85, 'chaquan', 'chaquan', { ph: 0 }); add('m', 2, -12.4, 33.6, PI * 0.85, 'chaquan', 'chaquan', { ph: 0, phone: desk });
  add('m', 1, 0, -2.6, PI / 2, 'walk', 'mosque', { walk: null, phone: desk, xwalk: true });
  const list = M.filter((p) => p.phone);
  const crowd = kit.crowd.createCrowd({ members: list.map((p) => p.m), anims: { sing: SING, chaquan: CHAQUAN }, seed: 31, castShadow: desk, seg: MOBILE ? 4 : undefined }); // phones: lite seg-4 bodies (heroes carry the close-up detail)
  crowd.mesh.name = 'hui-crowd';
  crowd.mesh.userData.hotspotFor = (i) => (list[i] ? list[i].key : 'fushi');
  detail.add(crowd.mesh);
  const yOf = (p, x, z) => (p.y === 'shop' ? shopY + 0.27 : p.y === 'home' ? homeY + 0.28 : hl(x, z));
  const walkers = [];
  list.forEach((p, i) => {
    crowd.set(i, { x: p.x, y: yOf(p, p.x, p.z), z: p.z, heading: p.h, anim: p.anim, phase: p.ph, amp: p.amp ?? 1 });
    if (p.walk) walkers.push({ i, x: p.x, z0: p.walk[0], z1: p.walk[1], v: p.walk[2], ph: p.walk[3], ax: 'z' });
    if (p.m && p === M[M.length - 1] && desk) walkers.push({ i, z: p.z, z0: -12, z1: 6, v: 0.8, ph: 0.2, ax: 'x' });
  });
  const clothingMark = new THREE.Object3D(); clothingMark.position.set(12.65, hl(12.65, 26) + 0.9, 26); clothingMark.name = 'hui-fushi'; detail.add(clothingMark);

  // hero rigs (≤ 3 on phones)
  const rigs = [];
  const person = (sex, variant, name) => { const P = kit.human.buildPerson('hui', { sex, variant, castShadow: desk }); P.mesh.name = name; own.push(P.mesh.geometry); return P; };
  // 拉面 cook + noodle strands
  const cookRoot = new THREE.Group(); cookRoot.name = 'hui-cook'; cookRoot.userData.hotspot = 'lamian';
  cookRoot.position.set(BL.SHOP.cook[0], shopY + 0.27, BL.SHOP.cook[1]); cookRoot.rotation.y = -PI / 2;
  const cook = person('m', 0, 'hui-cook-rig'); cookRoot.add(cook.mesh);
  const noodleMat = new THREE.MeshStandardMaterial({ color: '#efd9a2', roughness: 0.55, side: THREE.DoubleSide }); own.push(noodleMat);
  const noodles = noodleStrands(THREE, noodleMat); cookRoot.add(noodles.mesh); own.push(noodles.mesh.geometry);
  detail.add(cookRoot);
  rigs.push(cookAnimator(kit, cook, cookRoot, noodles));
  // 掼牛 wrestler gripping the horns
  const wr = person('m', 2, 'hui-wrestler');
  const wRoot = new THREE.Group(); wRoot.position.set(2.12, 0, 0.12); wRoot.rotation.y = -PI / 2; wRoot.add(wr.mesh); bullRoot.add(wRoot);
  const hornL = new THREE.Object3D(), hornR = new THREE.Object3D(); hornL.position.copy(horns.L); hornR.position.copy(horns.R); bullRoot.add(hornL, hornR);
  rigs.push(wrestlerAnimator(kit, wr, hornL, hornR));
  // 口弦 player on the bench
  const kRoot = new THREE.Group(); kRoot.name = 'hui-kouxian'; kRoot.userData.hotspot = 'huaer';
  kRoot.position.set(-24.75, hl(-24.75, 20), 20); kRoot.rotation.y = PI / 2;
  const kp = person('m', 1, 'hui-kouxian-rig'); kRoot.add(kp.mesh); detail.add(kRoot);
  if (desk) { const kx = kit.props.asMesh(kit.props.instrument('kouxian')); kx.rotation.set(0, 0, PI / 2); kp.hands.L.add(kx); own.push(kx.geometry); }
  rigs.push(kouxianAnimator(kit, kp));
  // tap proxies (invisible: no draw call, still raycast) round two small props, so the merged buildings behind them don't take the
  // tap now that crowd people pick by their slim body (they used to cover these props with their bloated bind-pose union)
  const ghost = new THREE.MeshBasicMaterial({ visible: false }); own.push(ghost);
  const tapBox = (parent, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); own.push(g); const m = new THREE.Mesh(g, ghost); m.position.set(x, y, z); parent.add(m); };
  tapBox(kRoot, 1.6, 1.5, 1.6, 0, 0.75, 0);                                     // 口弦 player on the bench → 花儿
  tapBox(youM, 2.4, 1.4, 1.6, 12.25, hl(12.25, -4.4) + 0.7, -4.4);              // 油香 table + the two people at it
  for (const s of [-1, 1]) tapBox(panelsM, 0.3, 2.4, 2.2, 8.35, hl(9, -8) + 1.7, -8 + s * 3.33); // the two 砖雕 panels (thin quads)
  reeds.mesh.userData.hotspot = 'ningxia'; // pond reeds: landscape card (were taptest misses)

  // steam over the noodle pots (one Points)
  const steam = kit.fx.steam({ count: MOBILE ? 14 : 24 });
  steam.points.position.set(BL.SHOP.pot[0], shopY + 1.5, BL.SHOP.pot[1] + 0.5); steam.points.name = 'hui-steam';
  detail.add(steam.points); own.push(steam.points.geometry, steam.points.material);

  // ---- hotspots + compare targets
  const gy = hl(9, -8), my = hl(-10, -8);
  const hotspots = [
    { key: 'home', target: homeM, offset: V(23.5, homeY + 2.4, 18), radius: 8, view: [-1, 0.42, 0.12] },
    { key: 'lamian', target: shopM, offset: V(17.8, shopY + 1.5, 6), radius: 4.6, view: [-1, 0.4, 0.25] },
    { key: 'lamian', target: cookRoot, offset: V(0, 1.2, 0), radius: 1.8, view: [-1, 0.35, 0.2] },
    { key: 'fushi', target: clothingMark, radius: 1.8, view: [-1, 0.3, 0.6] },
    { key: 'huaer', target: kRoot, offset: V(0.9, 1.0, 0), radius: 2.6, view: [0.3, 0.35, 1] },
    { key: 'kaizhai', target: gateM, offset: V(9.5, gy + 3, -8), radius: 6, view: [0.3, 0.5, 1] },
    { key: 'guanniu', target: bullRoot, offset: V(1.2, 1.1, 0), radius: 3.2, view: [0.4, 0.4, 1] },
    { key: 'mosque', target: mosqueM, offset: V(-18, my + 5, -8), radius: 14, view: [1, 0.6, 0.45] },
    { key: 'bangke', target: pavM, offset: V(-4, my + 8.5, -8), radius: 9.5, view: [1, 0.25, 0.55] },
    { key: 'zhuandiao', target: panelsM, offset: V(8.3, gy + 1.75, -8 + 3.33), radius: 2.2, view: [1, 0.15, 0.3] }, // north panel (the old centre was the open gate)
    { key: 'youxiang', target: youM, offset: V(12.25, hl(12.25, -4.4) + 0.85, -4.4), radius: 1.3, view: [-0.5, 0.55, 1] }, // from the lane (east side = behind the home's yard wall)
    { key: 'gaiwan', target: teaM, offset: V(22.45, homeY + 0.75, 15.6), radius: 1.0, view: [-1, 0.8, -0.2] },
    { key: 'sanzi', target: sanziM, offset: V(22.05, homeY + 0.78, 15.45), radius: 0.6, view: [-1, 0.9, -0.3] },
    { key: 'ningxia', target: fieldsM, offset: V(36, hl(36, 12), 12), radius: 12, view: [-0.6, 0.5, 1] },
  ];
  const compareTargets = {
    home: { target: homeM, offset: V(23.5, homeY + 2.4, 18), radius: 8 },
    food: { target: cookRoot, offset: V(0, 1.2, 0), radius: 2.4 },
    clothing: { target: clothingMark, radius: 1.8 },
    music: { target: kRoot, offset: V(0.9, 1.0, 0), radius: 2.6 },
    festival: { target: gateM, offset: V(9.5, gy + 3, -8), radius: 6 },
    sport: { target: bullRoot, offset: V(1.2, 1.1, 0), radius: 3.2 },
  };

  // ---- update
  const wv = new THREE.Vector3();
  function update(time, dt, night, view) {
    if (view && view.lod === 1) return;
    crowd.update(time);
    for (const w of walkers) {
      const len = Math.abs(w.z1 - w.z0), u = ((time * w.v / len + w.ph) % 2 + 2) % 2, fwd = u < 1, k = fwd ? u : 2 - u;
      const c = w.z0 + (w.z1 - w.z0) * k, dir = (w.z1 > w.z0) === fwd ? 1 : -1;
      if (w.ax === 'z') crowd.set(w.i, { z: c, y: hl(w.x, c), heading: dir > 0 ? 0 : PI });
      else crowd.set(w.i, { x: c, heading: dir > 0 ? PI / 2 : -PI / 2 });
    }
    const s = Math.sin(time * 2 * PI / 7);
    bullRoot.rotation.y = 0.35 + 0.07 * s; bullM.rotation.z = 0.025 * Math.sin(time * 2 * PI / 7 + 1); bullM.position.x = -0.04 * s;
    bullRoot.updateMatrixWorld(true);
    for (const r of rigs) r(time);
    steam.update(time);
    void wv;
  }

  return {
    group, update, hotspots, compareTargets,
    dispose() { crowd.dispose(); grass.mesh.geometry.dispose(); reeds.mesh.geometry.dispose(); for (const o of own) o.dispose(); },
  };
}
function BL_rod(a, b, r) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(); const g = new THREE.CylinderGeometry(r, r, l, 5, 1, true); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())); return g.translate(A.x, A.y, A.z); }

// ---------------------------------------------------------------- far proxy: pavilion + prayer-hall roofs + walls + lane roofs (1 mesh) + tree band (1)
export function createFar(ctx) {
  const { hl, kit, MOBILE } = ctx;
  const group = new THREE.Group(); group.name = 'hui-far';
  const A = new Arch();
  BL.pavilion(A, hl, true);
  const y0 = hl(-10, -8) - 0.04, M = BL.MOSQUE;
  A.push(new THREE.Matrix4().makeTranslation(0, y0, 0));
  A.box((M.x0 + M.x1) / 2, 0, (M.z0 + M.z1) / 2, M.x1 - M.x0, 3.0, M.z1 - M.z0, COL.brick, T.BRICK, 1.2, { topCol: COL.pave, topTile: T.PAVE });
  A.box(-20.5, 3.0, -8, 11, 3.2, 13, COL.brick, T.BRICK, 1.2, { top: false });
  A.roof(rect(-21.05, -8, 6.35, 7.45), rect(-21.05, -8, 4.9, 6.0), 5.5, 0.95, { col: COL.glaze, lift: 0.35, segU: 1, segV: 1, under: COL.teal });
  A.box(-21.05, 6.2, -8, 9.6, 1.4, 11.8, COL.timber, 0, 1, { top: false });
  A.roof(rect(-21.05, -8, 6.0, 7.6), [[-21.05, -4.3], [-21.05, -4.3], [-21.05, -11.7], [-21.05, -11.7]], 7.5, 3.3, { col: COL.glaze, lift: 0.6, segU: 2, segV: 2, under: COL.teal });
  A.roof(rect(8.75, -8, 1.25, 3.05), [[8.75, -6.25], [8.75, -6.25], [8.75, -9.75], [8.75, -9.75]], 5.6, 1.45, { col: COL.glaze, lift: 0.5, segU: 1, segV: 2, under: COL.teal });
  for (const [zc, nz] of [[-16.8, 1], [0.8, -1]]) { void nz; A.box(-5.5, 0, zc, 12.4, 3.45, 3.6, COL.brick, T.BRICK, 1.2, { top: false }); A.roof(rect(-5.5, zc, 7.0, 2.55), [[-10.2, zc], [-0.8, zc], [-0.8, zc], [-10.2, zc]], 3.45, 1.5, { col: COL.glaze, lift: 0.3, segU: 1, segV: 1, under: COL.teal }); }
  A.pop();
  // lane houses: massing + gable roofs
  for (const h of [...HOUSES, HOME]) {
    const ry = BL.FACE[h.face], yb = BL.baseY(hl, h.x, h.z, h.w, h.d, ry);
    A.push(new THREE.Matrix4().makeRotationY(ry).setPosition(h.x, yb, h.z));
    A.box(0, 0, 0, h.w, 2.6, h.d, h.wall || COL.brick, h.wallTile ?? T.BRICK, 1.2, { topCol: COL.pave, topTile: T.PAVE });
    const hd2 = Math.min(4.6, h.d * 0.45), zc = -h.d / 2 + hd2 / 2;
    A.box(0, 2.6, zc, h.w, 0.6, hd2, h.wall || COL.brick, h.wallTile ?? T.BRICK, 1.2, { top: false });
    A.roof(rect(0, zc, h.w / 2 + 0.4, hd2 / 2 + 0.6), [[-h.w / 2 - 0.4, zc], [h.w / 2 + 0.4, zc], [h.w / 2 + 0.4, zc], [-h.w / 2 - 0.4, zc]], 3.2, 1.2, { skip: [1, 3], col: COL.tile, segU: 1, segV: 1 });
    A.pop();
  }
  const m = archMesh(A, archMaterial(ctx.U, MOBILE), 'hui-far-mesh', false); m.receiveShadow = false;
  group.add(m);
  const pts = [];
  for (let z = -34; z <= 30; z += 5) if (Math.abs(z + 6) > 9 && !(z > 9 && z < 27)) pts.push({ x: 29.2, z, s: 1 });
  for (const [x, z] of [[3.6, -12.8], [3.6, -3.2], [-12, -12.6], [-12, -3.4], [25.8, -11.5], [38.3, -12.5], [-28, 18.2], [4.6, 40.5], [13.8, 39.5], [-31.5, -14], [-31, 2]]) pts.push({ x, z, s: 1 });
  const t = kit.cover.createTrees({ kind: 'poplar', points: pts, heightAt: hl, far: true });
  t.mesh.name = 'hui-far-trees'; group.add(t.mesh);
  group.userData.tris = A.tris;
  return { group };
}

export function createTroupe(ctx, opts = {}) { return createHuiTroupe(ctx, opts); }
