// region-man (W2) — 满族 · snowy north-east forest village (PLAN §5.1; research/man/world.json is the spec).
// Manchu house with the free-standing chimney (落地烟囱), 索伦杆, falconer with a white 海东青, 骑射 rider, 珍珠球 court,
// 单鼓 dancers with waist bells, a 颁金节 gathering with saqima / 粘豆包, snowy pine-birch-larch forest, rime trees by the
// half-frozen river and a scaled 盛京-style palace-roof silhouette across the river. No markers; everything tappable.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REGIONS } from '../contracts.js';
import { Batch, G, TG, TM, rnd, scatter } from '../kit/geo.js';
import * as BL from './man/build.js';
import { ANIMS, POSES, palm, danguTwist, bellsGeometry, bowGeometry, arrowGeometry, buildFalcon, poseFalcon } from './man/anims.js';
export { createTroupe } from './man/troupe.js';

const L = REGIONS.man;
const RIVER = L.features[1].pts;
const TAU = Math.PI * 2;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function distSeg(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; let t = l ? ((px - ax) * dx + (pz - az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
export function distPoly(x, z, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
/** forest mask shared with the far proxy */
export function forestOK(x, z, rClear = 39) {
  // keep the travel-menu views (homeView pos / posP → target) and the river banks open
  if (distSeg(x, z, -74, 70, -14, 4) < 10) return false;
  return Math.hypot(x + 4, z - 6) > rClear && distPoly(x, z, RIVER) > 8.5 && Math.hypot(x - 34, z + 58) > 19 && distPoly(x, z, L.roadIn) > 6 && Math.hypot(x, z) < 82;
}
export const SPOTS = {
  home: { x: -30, z: 12, w: 12, d: 6 },
  houses: [{ x: 4, z: -15, w: 10, d: 5.5, roof: 'tile', seed: 7 }, { x: -15, z: -17, w: 9.5, d: 5.5, roof: 'thatch', seed: 9 }],
  palace: [34, -58], target: [32.5, -6], court: [20, 18], dancers: [6, 14], couple: [-8, 6], falconer: [-12, -2], food: [-18, 20.2],
  pole: [-22.5, 14], arch: [[-25.6, 27.2], [-18.6, 25.4]],
};

export async function create(ctx) {
  const { kit, hl } = ctx;
  const phone = ctx.MOBILE, hi = ctx.HIGH && !phone;
  const group = new THREE.Group(); group.name = 'man';
  const detail = new THREE.Group(); detail.name = 'man-detail'; group.add(detail); group.userData.detail = detail;
  const vc = kit.mat.vc(0.85), winMat = kit.mat.night(kit.mat.vc(0.6), { emissive: '#ffb35c', k: 1.7 });
  const hotspots = [], anchors = [], updaters = [];
  const anchor = (key, x, y, z, radius = 3, view) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.name = 'anchor:' + key; group.add(o); hotspots.push({ key, target: o, radius, view }); anchors.push(o); return o; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // invisible tap proxies (material.visible = false → no draw call, still raycast)
  const ghostMat = new THREE.MeshBasicMaterial({ visible: false });
  const ghostBox = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghostMat); m.position.set(x, y, z); m.name = 'man-tapbox'; return m; };

  // ------------------------------------------------------------ home (三间房, 落地烟囱, yard)
  const S = new Batch(), Wn = new Batch(), HB = new Batch(), CB = new Batch(), PB = new Batch();
  const H0 = SPOTS.home, hy = hl(H0.x, H0.z);
  const home = BL.house(HB, Wn, { ...H0, wM: TM(H0.x, hy, H0.z), x: 0, z: 0, y: 0, roof: 'thatch', hang: true, seed: 3 }); // built at the origin, mesh placed at the spot
  const smokeAt = BL.chimney(CB, home.M, home.chimneyAt[0], home.ridgeY, -H0.w / 2);
  const homeMesh = HB.mesh(vc, true, true); homeMesh.position.set(H0.x, hy, H0.z); homeMesh.name = 'man-home'; homeMesh.userData.hotspot = 'minju';
  const chimMesh = CB.mesh(vc, true, true); chimMesh.position.copy(homeMesh.position); chimMesh.name = 'man-chimney'; chimMesh.userData.hotspot = 'yancong';
  group.add(homeMesh, chimMesh);
  hotspots.push({ key: 'minju', target: homeMesh, offset: V(0, 3, 0), radius: 8, view: [0.15, 0.35, 1] });
  hotspots.push({ key: 'yancong', target: chimMesh, offset: V(home.chimneyAt[0], 3, 0), radius: 3.5, view: [-0.6, 0.3, 1] });
  const smokeLocal = smokeAt.clone().add(homeMesh.position);
  await ctx.idle();

  // other village houses (part of the static batch; tapped via anchors)
  for (const h of SPOTS.houses) {
    const y = hl(h.x, h.z), r = BL.house(S, Wn, { ...h, y, hang: false });
    BL.chimney(S, r.M, r.chimneyAt[0], r.ridgeY, -h.w / 2);
    anchor('minju', h.x, y + 2.5, h.z, 6, [0.1, 0.4, 1]);
  }
  await ctx.idle();

  // yard: stake fence (gate gap on the stand→home sight line; ≤ 1 m), mounting stone, crocks, woodpile
  BL.fence(S, [[[-41, 20], [-33, 20]], [[-27.5, 17.7], [-20.5, 13.3]], [[-20.5, 13.3], [-20.5, 4]], [[-20.5, 4], [-41, 4]], [[-41, 4], [-41, 20]]], hl);
  BL.mountingStone(S, TM(-34.6, hl(-34.6, 21.1), 21.1, 0, 0, 0));
  BL.crock(S, TM(-35.6, hl(-35.6, 16.7), 16.7), 1);
  BL.crock(S, TM(-36.6, hl(-36.6, 17.2), 17.2, 0, 1, 0), 0.8);
  const scA = anchor('suancai', -36, hy + 0.8, 17, 1.6, [0.4, 0.5, 1]);
  scA.add(ghostBox(2.2, 1.4, 1.6, 0, -0.2, 0)); // the crocks are static batch (no card): an invisible tap box over them
  BL.woodpile(S, TM(-22.3, hl(-22.3, 8.5), 8.5, 0, Math.PI / 2, 0), 2.6);
  // 索伦杆 in the SE of the yard (own mesh)
  const [px, pz] = SPOTS.pole;
  BL.suolungan(PB, null);
  const poleMesh = PB.mesh(vc, true, true); poleMesh.position.set(px, hl(px, pz), pz); poleMesh.userData.hotspot = 'suolungan'; poleMesh.name = 'man-suolungan';
  group.add(poleMesh);
  hotspots.push({ key: 'suolungan', target: poleMesh, offset: V(0, 3.4, 0), radius: 3.6, view: [0.5, 0.25, 1] });

  // festival frame (lanterns for 颁金节), archery target, pearl-ball court
  const beamY = BL.lanternFrame(S, SPOTS.arch[0], SPOTS.arch[1], hl);
  const [tx, tz] = SPOTS.target;
  BL.archeryTarget(S, TM(tx, hl(tx, tz), tz));
  const [cx, cz] = SPOTS.court, cy = hl(cx, cz);
  BL.court(S, TM(cx, cy, cz));
  anchor('zhenzhuqiu', cx, cy + 1, cz, 8, [0, 0.55, 1]);
  await ctx.idle();

  // ------------------------------------------------------------ palace silhouette across the river
  const PalB = new Batch(); BL.palace(PalB, phone ? 2 : 3);
  const palMesh = PalB.mesh(vc, hi, true); palMesh.name = 'man-palace'; palMesh.userData.hotspot = 'palace';
  palMesh.position.set(SPOTS.palace[0], hl(SPOTS.palace[0], SPOTS.palace[1]) - 0.1, SPOTS.palace[1]); palMesh.scale.setScalar(1.25);
  group.add(palMesh);
  hotspots.push({ key: 'palace', target: palMesh, offset: V(0, 5, -3), radius: 12, view: [-0.3, 0.35, 1] });

  const sMesh = S.mesh(vc, false, true); sMesh.name = 'man-static'; group.add(sMesh);
  const wMesh = Wn.mesh(winMat, false, false); wMesh.name = 'man-windows'; wMesh.userData.hotspot = 'minju'; group.add(wMesh);
  await ctx.idle();

  // ------------------------------------------------------------ food table + festival lanterns (own objects)
  const FB = new Batch(), steamAt = BL.foodTable(FB);
  const [fx, fz] = SPOTS.food;
  const foodMesh = FB.mesh(vc, false, true); foodMesh.name = 'man-food'; foodMesh.userData.hotspot = 'saqima';
  foodMesh.position.set(fx, hl(fx, fz), fz); foodMesh.rotation.y = -0.54;
  group.add(foodMesh);
  hotspots.push({ key: 'saqima', target: foodMesh, offset: V(0, 0.9, 0), radius: 1.6, view: [0.2, 0.6, 1] });
  if (!phone) { const steam = kit.fx.steam({ count: 18 }); steam.points.position.copy(steamAt).applyAxisAngle(V(0, 1, 0), -0.54).add(foodMesh.position);
    detail.add(steam.points); updaters.push((t) => steam.update(t)); }

  const lanGeo = kit.props.lantern('red-round'), nL = 5;
  const lanterns = new THREE.InstancedMesh(lanGeo, kit.props.lanternMat(), nL);
  { const [a, c] = SPOTS.arch, o = new THREE.Object3D();
    for (let i = 0; i < nL; i++) { const u = (i + 0.5) / nL; o.position.set(a[0] + (c[0] - a[0]) * u, beamY - 0.02 - 0.18 * Math.sin(u * Math.PI), a[1] + (c[1] - a[1]) * u); o.rotation.set(0, i, 0); o.scale.setScalar(1.15); o.updateMatrix(); lanterns.setMatrixAt(i, o.matrix); } }
  lanterns.computeBoundingSphere(); lanterns.name = 'man-lanterns'; lanterns.userData.hotspot = 'banjin';
  group.add(lanterns);
  hotspots.push({ key: 'banjin', target: lanterns, offset: V(-22.1, beamY - 0.6, 26.3), radius: 5, view: [0.3, 0.2, 1] });

  // smoke from the home chimney (+ the other houses on desktop)
  const smk = (pos, n) => { const s = kit.fx.smoke({ count: n, color: '#dcdad6', rise: 8, spread: 1.6, size: 2.0, life: 7.5, opacity: 0.3, wind: [0.5, 0.25] }); s.points.position.copy(pos); detail.add(s.points); updaters.push((t) => s.update(t)); };
  smk(smokeLocal, phone ? 22 : 40);
  { const h = SPOTS.houses[0]; if (phone && h) { const r = h.w / 2 + 1.75; smk(V(h.x - r, hl(h.x, h.z) + 0.45 + 2.7 + h.d * 0.36 + 1.3, h.z), 14); } } // phones: a second chimney smokes too
  if (!phone) for (const h of SPOTS.houses) { const r = h.w / 2 + 1.75; smk(V(h.x - r, hl(h.x, h.z) + 0.45 + 2.7 + h.d * 0.36 + 1.3, h.z), 26); }
  await ctx.idle();

  // ------------------------------------------------------------ forest ring, rime trees, drifts
  const treeSet = (kind, pts, colors) => {
    const T = kit.cover.createTrees({ kind, points: pts, heightAt: hl, low: phone, colors, seed: pts.length });
    T.mesh.userData.hotspot = 'forest'; T.mesh.castShadow = hi; T.mesh.name = 'man-trees-' + kind; group.add(T.mesh); return T;
  };
  const nP = phone ? 44 : 130, nB = phone ? 16 : 40, nX = phone ? 14 : 44;
  const pines = scatter({ r: 82, n: nP, minDist: phone ? 6 : 4.2, mask: (x, z) => forestOK(x, z), seed: 11, sMin: 0.8, sMax: 1.25 });
  const birchPts = [];
  for (let i = 0; i < 400 && birchPts.length < nB; i++) { // frosted rime birches along both river banks
    const R = rnd(100 + i), sg = Math.floor(R() * (RIVER.length - 1)), u = R(), side = R() < 0.5 ? -1 : 1;
    const [ax, az] = RIVER[sg], [bx, bz] = RIVER[sg + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    const x = ax + dx * u - (dz / l) * side * (7 + R() * 4), z = az + dz * u + (dx / l) * side * (7 + R() * 4);
    if (distPoly(x, z, RIVER) < 6.5 || Math.hypot(x - 34, z + 58) < 18 || distSeg(x, z, -62, 56, 34, -55) < 9 || Math.hypot(x, z) > 80 || birchPts.some((p) => Math.hypot(p.x - x, p.z - z) < 3.2)) continue;
    birchPts.push({ x, z, s: 0.8 + R() * 0.4 });
  }
  for (const [x, z] of [[-40, -6], [-44, 2], [14, -24], [-26, -22], [26, -16]]) birchPts.push({ x, z, s: 0.95 });
  const larches = scatter({ r: 82, n: nX, minDist: 6, mask: (x, z) => forestOK(x, z, 42), seed: 23, sMin: 0.85, sMax: 1.2 });
  const trees = [treeSet('pine-snow', pines), treeSet('birch-rime', birchPts), treeSet('larch', larches, { top: '#66704E', bottom: '#38402F' })];
  hotspots.push({ key: 'forest', target: trees[0].mesh, offset: V(-52, hl(-52, -12) + 6, -12), radius: 16, view: [0.6, 0.35, 1] });
  trees[0].mesh.add(ghostBox(3.4, 3.4, 3.4, -52, hl(-52, -12) + 6, -12)); // the forest centre is air between trunks
  await ctx.idle();

  const drifts = [];
  { const R = rnd(31);
    const push = (x, z, sx, sy, sz, ry) => drifts.push({ x, y: hl(x, z) - 0.05, z, sx, sy, sz, ry });
    push(-30, 8.2, 6.5, 0.7, 1.6, 0); push(4, -18.6, 5.5, 0.6, 1.4, 0); push(-15, -20.6, 5, 0.6, 1.4, 0);
    for (let i = 0; i < (phone ? 30 : 48); i++) {
      const a = R() * TAU, r = 30 + R() * 34, x = -4 + Math.cos(a) * r, z = 6 + Math.sin(a) * r;
      if (distPoly(x, z, RIVER) < 7 || distPoly(x, z, L.roadIn) < 4 || Math.hypot(x - 34, z + 58) < 17 || distSeg(x, z, -74, 70, -14, 4) < 9) continue;
      push(x, z, 1.5 + R() * 3, 0.18 + R() * 0.3, 1.2 + R() * 2.2, R() * TAU);
    } }
  const driftGeo = G.sph(1, phone ? 10 : 14, 0, TAU, 0, Math.PI / 2);
  const driftMesh = kit.geo.instanced(driftGeo, kit.mat.std('#F4F6F8', 0.95), drifts, { colors: ['#F4F6F8', '#E4ECF6', '#F7F8FA', '#D6E2F0'], receiveShadow: true } /* cool blue-shadowed snow */);
  driftMesh.name = 'man-drifts'; driftMesh.userData.hotspot = 'forest'; group.add(driftMesh); // snowfield → the snowy-forest card

  const applyTier = (tr) => { const k = tr === 0 ? 0.75 : 1; trees.forEach((T) => T.setCount(Math.round(T.count * k))); };
  ctx.onTier(applyTier); applyTier(ctx.tier);
  await ctx.idle();

  // ------------------------------------------------------------ people
  const { createCrowd } = kit.crowd;
  // ONE kit crowd for every villager (单鼓 dancers · 颁金节 gathering · 珍珠球 players · clothing couple): 1 draw call, not 3
  const nD = phone ? 4 : 6, [dx, dz] = SPOTS.dancers;
  // 颁金节 gathering + 珍珠球 players
  const fest = phone ? [['f', 0, 'clap'], ['m', 0, 'wave'], ['f', 1, 'dance'], ['m', 2, 'clap']] : [['f', 0, 'clap'], ['m', 0, 'wave'], ['f', 1, 'dance'], ['m', 2, 'clap'], ['f', 2, 'circle'], ['m', 1, 'idle'], ['f', 0, 'circle']];
  // court-local positions: team A (variant 0) passes west half → catcher A in the east scoring zone; defender B with shell paddles
  const sport = [
    { k: 'A1', sex: 'm', v: 0, at: [-3.2, -1.4], anim: 'pass', ph: 0 }, { k: 'A2', sex: 'm', v: 0, at: [0.6, 1.5], anim: 'pass', ph: -1.25 },
    { k: 'CA', sex: 'm', v: 0, at: [6.8, 0.2], anim: 'catch', ph: 0 }, { k: 'DB', sex: 'm', v: 1, at: [4.6, -0.2], anim: 'block', ph: 0 },
    { k: 'B1', sex: 'm', v: 1, at: [2.4, -1.6], anim: 'pass', ph: -0.6 }, { k: 'B2', sex: 'f', v: 1, at: [-1.0, 2.3], anim: 'pass', ph: -1.9 },
  ];
  if (!phone) sport.push({ k: 'A3', sex: 'f', v: 0, at: [-5.0, 1.8], anim: 'pass', ph: -0.3 }, { k: 'CB', sex: 'm', v: 1, at: [-6.8, -0.2], anim: 'catch', ph: 0.7 },
    { k: 'DA', sex: 'm', v: 0, at: [-4.6, 0.3], anim: 'block', ph: 0.4 }, { k: 'B3', sex: 'm', v: 1, at: [-1.8, -2.4], anim: 'pass', ph: -2.1 });
  const vMembers = [...fest.map(([sex, v]) => ({ id: 'man', sex, variant: v })), ...sport.map((s) => ({ id: 'man', sex: s.sex, variant: s.v }))];
  const V0 = nD, C0 = nD + vMembers.length;
  const people = createCrowd({
    members: [...Array.from({ length: nD }, (_, i) => ({ id: 'man', sex: i % 2 ? 'f' : 'm', variant: i % 3, item: 'drum' })), ...vMembers, { id: 'man', sex: 'm', variant: 0 }, { id: 'man', sex: 'f', variant: 0 }],
    anims: { dangu: ANIMS.dangu, pass: ANIMS.pass, catch: ANIMS.catch, block: ANIMS.block }, seed: 5, seg: phone ? 4 : undefined,
  });
  people.mesh.name = 'man-people'; detail.add(people.mesh);
  people.mesh.userData.hotspotFor = (i) => (i < nD ? 'dangu' : i < V0 + fest.length ? 'banjin' : i < C0 ? 'zhenzhuqiu' : 'qipao');
  const dancers = { set: (i, q) => people.set(i, q), update: (t) => people.update(t) };
  const village = { set: (i, q) => people.set(V0 + i, q), update() {} }, couple = { set: (i, q) => people.set(C0 + i, q), update() {} };
  // hotspot / compare anchors (an anchor, not the crowd mesh: a target mesh would override hotspotFor, and a compare shell of an
  // instanced crowd would draw its bind-pose union at the region origin)
  const dAnchor = new THREE.Object3D(), qAnchor = new THREE.Object3D(); dAnchor.name = 'man-dangu-anchor'; qAnchor.name = 'man-qipao-anchor'; detail.add(dAnchor, qAnchor);
  for (let i = 0; i < nD; i++) dancers.set(i, { anim: 'dangu', phase: 0, speed: 1, amp: 1, scale: 1 });
  const bells = new THREE.InstancedMesh(bellsGeometry(phone ? 9 : 14), kit.mat.vc(0.45, 0.55), nD);
  bells.name = 'man-bells'; bells.userData.hotspot = 'dangu'; bells.frustumCulled = false; detail.add(bells);
  const dy = hl(dx, dz);
  { // a stool with an 八角鼓 in the middle of the dancers' circle (also makes the circle's centre tappable)
    const stool = kit.geo.mergePainted([[TG(G.cyl(0.24, 0.27, 0.45, 8), 0, 0.225, 0), '#7A3A26'], [TG(G.cyl(0.26, 0.26, 0.04, 8), 0, 0.46, 0), '#B8231C']]);
    const inst = kit.props.instrument('bajiaogu'); inst.rotateX(-Math.PI / 2 + 0.25); inst.translate(0, 0.54, 0);
    const m = kit.props.asMesh(mergeGeometries([stool, inst], false)); stool.dispose(); inst.dispose();
    m.position.set(dx, dy, dz); m.name = 'man-bajiaogu'; m.userData.hotspot = 'dangu'; detail.add(m);
  }
  hotspots.push({ key: 'dangu', target: dAnchor, offset: V(dx, dy + 1.2, dz), radius: 3.2, view: [-0.2, 0.35, 1] });
  const _o = new THREE.Object3D();
  const placeDancers = (t) => {
    const bt = t * 2, c4 = bt % 4, bar = Math.floor(bt / 4), u = 0.075;
    const prog = (bar * 2 + (c4 < 3 ? c4 : 3 - (c4 - 3))) * u; // three small steps forward, one back
    const tw = danguTwist(bt);
    for (let i = 0; i < nD; i++) {
      const th = (i / nD) * TAU + prog, x = dx + Math.sin(th) * 2.3, z = dz + Math.cos(th) * 2.3;
      const spin = (Math.floor(bar / 2) % 3 === i % 3) && bar % 2 === 1 ? TAU * sstep(0, 4, c4) : 0; // 回旋步
      const h = Math.atan2(Math.cos(th), -Math.sin(th)) + 0.7 + spin, y = hl(x, z);
      dancers.set(i, { x, y, z, heading: h });
      const hipY = 0.98 - 0.05 - 0.035 * Math.abs(Math.sin(bt * Math.PI)), yaw = 0.34 * tw;
      _o.position.set(x + Math.sin(h + Math.PI / 2) * 0.04 * tw, y + hipY - 0.04, z + Math.cos(h + Math.PI / 2) * 0.04 * tw);
      _o.rotation.set(0.0, h + yaw * 1.25, 0.12 * tw, 'YXZ'); _o.scale.setScalar(1); _o.updateMatrix(); bells.setMatrixAt(i, _o.matrix);
    }
    bells.instanceMatrix.needsUpdate = true;
  };
  updaters.push((t) => { placeDancers(t); dancers.update(t); });

  // villagers: 颁金节 gathering + 珍珠球 players (members in the shared crowd above)
  const C = V(cx, cy, cz), courtW = (x, z) => [cx + x, cz + z];
  const fc = V(-20.2, 0, 29.4);
  fest.forEach(([, , anim], i) => {
    const a = -1.1 + (i / Math.max(1, fest.length - 1)) * 2.4, r = 2.2 + (i % 2) * 0.7, x = fc.x + Math.sin(a) * r, z = fc.z + Math.cos(a) * r;
    village.set(i, { x, y: hl(x, z), z, heading: Math.atan2(-22.1 - x, 25.8 - z) + (anim === 'circle' ? 1.2 : 0), anim, phase: i * 1.3, speed: 1 });
  });
  anchor('banjin', fc.x, hl(fc.x, fc.z) + 1.1, fc.z, 3.5, [0.2, 0.35, 1]); // anchors, not the crowd mesh: a target mesh would override hotspotFor
  const sportPos = {};
  sport.forEach((s, j) => {
    const i = fest.length + j, [x, z] = courtW(...s.at), look = { A1: [0.6, 1.5], A2: [3.7, 0.8], B1: [0.6, 1.5], B2: [0.6, 1.5], A3: [-3.2, -1.4], B3: [-3.2, -1.4] }[s.k];
    const face = look ? Math.atan2(look[0] - s.at[0], look[1] - s.at[1]) : (s.at[0] > 0 ? -Math.PI / 2 : Math.PI / 2);
    village.set(i, { x, y: hl(x, z), z, heading: face, anim: s.anim, phase: s.ph, speed: 1, scale: 1 });
    sportPos[s.k] = { x, z, h: face };
  });

  // 珍珠球 props: the pearl, the catcher's hand net, the defender's shell paddles (own object = sport compare target)
  const SB = new Batch(), sportGroup = new THREE.Group(); sportGroup.position.copy(C); sportGroup.name = 'man-sport'; sportGroup.userData.hotspot = 'zhenzhuqiu';
  const toLocal = (k, P) => { const s = sportPos[k], c = Math.cos(s.h), sn = Math.sin(s.h); return V(s.x - cx + P.x * c + P.z * sn, hl(s.x, s.z) - cy + P.y, s.z - cz - P.x * sn + P.z * c); };
  const netAt = {};
  for (const k of ['CA', 'CB']) {
    if (!sportPos[k]) continue;
    const hL = palm(POSES.catch, 'L'), hR = palm(POSES.catch, 'R'), mid = hL.clone().add(hR).multiplyScalar(0.5);
    const a = toLocal(k, mid), hoop = toLocal(k, mid.clone().add(V(0, 0.75, 0.45)));
    SB.add(G.rod(a.toArray(), hoop.toArray(), 0.015, 0.015, 4), '#7a5532');
    SB.add(TG(G.torus(0.24, 0.015, 4, 14), hoop.x, hoop.y + 0.02, hoop.z, Math.PI / 2 - 0.5, sportPos[k].h, 0), '#5a4a3a');
    SB.add(TG(G.cone(0.23, 0.38, 10), hoop.x, hoop.y - 0.17, hoop.z, Math.PI, 0, 0), '#e8e2d4');
    netAt[k] = hoop;
  }
  for (const k of ['DB', 'DA']) {
    if (!sportPos[k]) continue;
    for (const side of ['L', 'R']) {
      const p = toLocal(k, palm(POSES.block, side));
      SB.add(TG(G.sph(0.17, 8, 0, TAU, 0, Math.PI / 2), p.x, p.y + 0.04, p.z, Math.PI / 2, sportPos[k].h, 0, 1, 1, 0.45), '#D9CDB2');
    }
  }
  const sportProps = SB.mesh(vc, false, false); sportProps.userData.hotspot = 'zhenzhuqiu'; sportGroup.add(sportProps);
  const ball = new THREE.Mesh(G.sph(0.11, 10), kit.mat.std('#FBFAF6', 0.35)); ball.userData.hotspot = 'zhenzhuqiu'; sportGroup.add(ball);
  detail.add(sportGroup);
  const handOf = (k) => { const s = sportPos[k]; const P = k[0] === 'C' ? netAt[k].clone() : toLocal(k, V(-0.15, 1.45, 0.25)); return P; };
  const FLIGHTS = [['A1', 'A2', 1.2], ['A2', 'A1', 1.2], ['A1', 'A2', 1.2], ['A2', 'CA', 2.2], ['CA', 'A2', 2.6], ['A2', 'A1', 1.2]];
  const fl = FLIGHTS.map(([a, b, hgt]) => [handOf(a), handOf(b), hgt]);
  updaters.push((t) => {
    const k = ((t % 7.5) + 7.5) % 7.5, i = Math.min(5, Math.floor(k / 1.25)), u = (k - i * 1.25) / 1.25, [a, b, hgt] = fl[i];
    ball.position.lerpVectors(a, b, u); ball.position.y += 4 * hgt * u * (1 - u);
  });

  // clothing couple (own crowd = clothing compare target): 长袍马褂 + 旗头
  const [qx, qz] = SPOTS.couple;
  couple.set(0, { x: qx - 0.45, y: hl(qx - 0.45, qz), z: qz, heading: -0.75, anim: 'idle', phase: 0.3 });
  couple.set(1, { x: qx + 0.45, y: hl(qx + 0.45, qz + 0.3), z: qz + 0.3, heading: -0.95, anim: 'idle', phase: 2.1 });
  hotspots.push({ key: 'qipao', target: qAnchor, offset: V(qx, hl(qx, qz) + 1.1, qz), radius: 1.6, view: [-0.6, 0.25, 1] });
  await ctx.idle();

  // ------------------------------------------------------------ falconer + 海东青 (hero rig + skinned falcon)
  const { buildPerson, pose } = kit.human;
  const [kx, kz] = SPOTS.falconer, kh = 0.62, ky = hl(kx, kz);
  const falconer = buildPerson('man', { sex: 'm', variant: 1, castShadow: true });
  falconer.mesh.position.set(kx, ky, kz); falconer.mesh.rotation.y = kh; falconer.mesh.userData.hotspot = 'haidongqing'; falconer.mesh.name = 'man-falconer';
  detail.add(falconer.mesh);
  const falcon = buildFalcon(1); falcon.mesh.userData.hotspot = 'haidongqing'; falcon.mesh.name = 'man-falcon'; falcon.mesh.castShadow = true;
  detail.add(falcon.mesh);
  hotspots.push({ key: 'haidongqing', target: falconer.mesh, offset: V(0, 1.5, 0), radius: 1.6, view: [0.4, 0.2, 1] });
  hotspots.push({ key: 'haidongqing', target: falcon.mesh, offset: V(0, 0.2, 0), radius: 1.2, view: [0.4, 0.2, 1] });
  const poseFalconer = (t) => {
    pose(falconer.B, 'idle', t, { amp: 0.6 });
    falconer.B.armL.rotation.set(-0.5, 0, 0.2); falconer.B.elbowL.rotation.set(-1.3, 0.1, 0); falconer.B.handL.rotation.set(0, 0, 0.1);
    falconer.B.head.rotation.y = 0.35 + 0.25 * Math.sin(t * 0.3); falconer.B.neck.rotation.y = 0.15;
  };
  poseFalconer(0); falconer.mesh.updateMatrixWorld(true); group.updateMatrixWorld(true);
  const glove = new THREE.Vector3(); falconer.hands.L.getWorldPosition(glove); group.worldToLocal(glove); glove.y += 0.03;
  // flight loop over the clearing (local coords), returning to the glove
  const fwd = V(Math.sin(kh), 0, Math.cos(kh)), ly = hl(-4, 6) + 13, loop = [];
  loop.push(glove.clone(), glove.clone().addScaledVector(fwd, 3).add(V(0, 2.2, 0)));
  for (let i = 0; i <= 8; i++) { const a = -0.6 + (i / 8) * TAU * 0.95; loop.push(V(-2 + Math.sin(a) * 15, ly + Math.sin(i * 1.7) * 1.5, 8 + Math.cos(a) * 13)); }
  loop.push(glove.clone().addScaledVector(fwd, 4).add(V(1.5, 3, 0)), glove.clone().addScaledVector(fwd, 1.2).add(V(0, 0.6, 0)), glove.clone());
  const curve = new THREE.CatmullRomCurve3(loop, false, 'centripetal');
  const FC = 26, FLY = [16, 26], _tg = new THREE.Vector3();
  updaters.push((t) => {
    poseFalconer(t);
    const k = ((t % FC) + FC) % FC;
    if (k < FLY[0]) {
      const rouse = sstep(6, 6.4, k) * (1 - sstep(7.4, 7.9, k));
      falcon.mesh.position.copy(glove); falcon.mesh.rotation.set(0, kh + 1.2 + 0.3 * Math.sin(t * 0.4), 0);
      poseFalcon(falcon, { fold: 1 - 0.75 * rouse, flap: rouse * 0.5 * Math.sin(t * 18), pitch: -0.7, look: 0.5 * Math.sin(t * 0.7), tail: 0.1 });
    } else {
      const r = (k - FLY[0]) / (FLY[1] - FLY[0]);
      const uu = Math.min(0.999, Math.max(0.001, r * r * (3 - 2 * r) * 0.35 + r * 0.65));
      curve.getPointAt(uu, falcon.mesh.position); curve.getTangentAt(uu, _tg);
      const edge = Math.min(r, 1 - r) / 0.12, fold = Math.max(0, 1 - Math.min(1, edge * 3)) * 0.6;
      const flapA = (r < 0.18 || r > 0.84) ? 0.75 : (Math.sin(t * 0.9) > 0.3 ? 0.45 : 0.05);
      falcon.mesh.rotation.set(0, Math.atan2(_tg.x, _tg.z), 0);
      poseFalcon(falcon, { fold, flap: flapA * Math.sin(t * (r < 0.18 || r > 0.84 ? 19 : 14)) + 0.12, pitch: -Math.asin(Math.max(-1, Math.min(1, _tg.y))) * 0.8 - (r > 0.9 ? 0.6 * sstep(0.9, 1, r) : 0), look: 0, tail: 0.05 });
    }
  });
  await ctx.idle();

  // ------------------------------------------------------------ 骑射: mounted archer cantering past the target on the east field
  const { buildHorse, COATS, poseHorse, attachRider, poseRider, RIDE, WALK, CANTER } = kit.horse;
  const H = buildHorse({ ...COATS.chestnut, blanket: '#1E2F66', trim: '#D9A441', saddle: '#7A1F2B', castShadow: true });
  const rider = buildPerson('man', { sex: 'm', variant: 2, castShadow: true });
  attachRider(H, rider);
  H.group.name = 'man-archer'; H.group.userData.hotspot = 'qishe'; detail.add(H.group);
  const bow = new THREE.Mesh(bowGeometry(), vc); bow.rotation.set(0, 0, Math.PI / 2); rider.hands.L.add(bow);
  const arrow = new THREE.Mesh(arrowGeometry(), vc); arrow.userData.hotspot = 'qishe'; arrow.visible = false; if (!phone) detail.add(arrow); // phones: no arrow (draw-call budget)
  hotspots.push({ key: 'qishe', target: H.group, offset: V(0, 1.5, 0), radius: 2.4, view: [-1, 0.3, 0.3] });
  anchor('qishe', tx, hl(tx, tz) + 1.4, tz, 3, [-1, 0.3, 0.2]);
  // path: east straight x = 26 heading south (canter, target on the rider's left), west straight x = 18 heading north (walk)
  const path = [], seg = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25); for (let i = 0; i < n; i++) path.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]); };
  const arc = (ox, oz, r, a0, a1) => { const n = Math.ceil((Math.abs(a1 - a0) * r) / 0.25); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; path.push([ox + Math.cos(a) * r, oz + Math.sin(a) * r]); } };
  seg(26, -20, 26, 6); arc(22, 6, 4, 0, Math.PI); seg(18, 6, 18, -20); arc(22, -20, 4, Math.PI, TAU);
  const vAt = (x, z) => (x > 25 && z > -18 && z < 4 ? 4.8 : x < 19 && z < 4 && z > -18 ? 1.5 : 2.4);
  const np = path.length, tab = new Float32Array(np * 5); // x, z, heading, time, stride phase
  { let tt = 0, ph = 0, vs = vAt(...path[0]);
    for (let i = 0; i < np; i++) {
      const [x, z] = path[i], [x2, z2] = path[(i + 1) % np];
      vs += (vAt(x, z) - vs) * 0.06; // smooth speed changes over ~4 m
      tab.set([x, z, Math.atan2(x2 - x, z2 - z), tt, ph], i * 5);
      const ds = Math.hypot(x2 - x, z2 - z); tt += ds / vs; ph += ds / (1.6 + 1.4 * sstep(1.8, 4.2, vs));
    }
    tab.T = tt; }
  const look = (t) => { // binary search the time table
    const T = tab.T, k = ((t % T) + T) % T; let lo = 0, hi2 = np - 1;
    while (lo < hi2) { const m = (lo + hi2 + 1) >> 1; if (tab[m * 5 + 3] <= k) lo = m; else hi2 = m - 1; }
    const j = (lo + 1) % np, t0 = tab[lo * 5 + 3], t1 = j ? tab[j * 5 + 3] : T, f = t1 > t0 ? (k - t0) / (t1 - t0) : 0;
    const L0 = lo * 5, L1 = j * 5, dh = Math.atan2(Math.sin(tab[L1 + 2] - tab[L0 + 2]), Math.cos(tab[L1 + 2] - tab[L0 + 2]));
    return { x: tab[L0] + (tab[L1] - tab[L0]) * f, z: tab[L0 + 1] + (tab[L1 + 1] - tab[L0 + 1]) * f, h: tab[L0 + 2] + dh * f,
      ph: tab[L0 + 4] + ((j ? tab[L1 + 4] : tab[L0 + 4] + 0.1) - tab[L0 + 4]) * f, v: t1 > t0 ? Math.hypot(tab[L1] - tab[L0], tab[L1 + 1] - tab[L0 + 1]) / (t1 - t0) : 2 };
  };
  const { ik2 } = kit.rig, _a = new THREE.Vector3(), _b = new THREE.Vector3(), tgt = V(tx - 0.1, hl(tx, tz) + 1.45, tz);
  const relZ = tz, _hand = new THREE.Vector3();
  let arrowT0 = -1;
  updaters.push((t) => {
    const s = look(t), fast = s.v > 3.2;
    H.group.position.set(s.x, hl(s.x, s.z), s.z); H.group.rotation.y = s.h - Math.PI / 2;
    poseHorse(H, s.ph, fast ? CANTER : WALK, t, 1, 0.3);
    const onEast = s.x > 25.5;
    const draw = onEast ? sstep(relZ - 9, relZ - 4, s.z) * (1 - sstep(relZ + 0.5, relZ + 4, s.z)) : 0;
    const base = fast ? RIDE.canter : RIDE.walk;
    poseRider(H, rider.B, draw > 0.01 ? { ...base, lean: base.lean * (1 - 0.6 * draw), right: _a.set(0.08, 0.58 + 0.05 * draw, -0.05 - 0.1 * draw), look: -0.9 * draw, twist: -0.7 * draw } : base);
    if (draw > 0.01) { // bow arm out to the left (horse −z), raised ~30°
      const body = H.B.body;
      ik2(rider.B.armL, rider.B.elbowL, rider.B.handL, body.localToWorld(_a.set(0.15 + 0.1 * draw, 0.55 + 0.35 * draw, -0.35 - 0.4 * draw)), body.localToWorld(_b.set(-0.2, 0.3, -0.9)));
    }
    // arrow: released abreast of the target, flies 0.35 s, stays in the target until the next approach
    const T = tab.T, lap = Math.floor(t / T);
    if (onEast && s.z > relZ && arrowT0 < lap * T) { arrowT0 = t; rider.hands.L.getWorldPosition(_hand); group.worldToLocal(_hand); arrow.userData.from = _hand.clone(); }
    if (arrowT0 >= 0 && arrow.userData.from) {
      const u = Math.min(1, (t - arrowT0) / 0.35), from = arrow.userData.from;
      arrow.visible = t - arrowT0 < T * 0.6;
      arrow.position.lerpVectors(from, tgt, u); arrow.position.y += 0.4 * u * (1 - u);
      _b.copy(tgt).sub(from).normalize(); arrow.quaternion.setFromUnitVectors(_a.set(0, 0, 1), _b);
      if (u >= 1) arrow.position.copy(tgt).addScaledVector(_b, -0.6);
    }
  });

  // ------------------------------------------------------------ compare targets (each its own small object)
  const compareTargets = {
    home: { target: homeMesh, offset: V(0, 4, 0), radius: 8 },
    food: { target: foodMesh, offset: V(0, 1.0, 0), radius: 1.4 },
    clothing: { target: qAnchor, offset: V(qx, hl(qx, qz) + 1.1, qz), radius: 1.5 },
    music: { target: dAnchor, offset: V(dx, dy + 1.4, dz), radius: 3.2 },
    festival: { target: lanterns, offset: V(-22.1, beamY - 0.5, 26.3), radius: 4.5 },
    sport: { target: sportGroup, offset: V(0, 1.1, 0), radius: 6 },
  };

  for (const u0 of [0]) for (const f of updaters) f(u0);
  return {
    group, hotspots, compareTargets,
    update(time, dt, night, view) {
      if (view && view.lod === 1) return; // detail hidden
      for (const f of updaters) f(time);
    },
    dispose() {
      people.dispose(); ghostMat.dispose();
      group.traverse((o) => { if (o.geometry && !(o.name || '').startsWith('man-trees')) o.geometry.dispose(); }); // kit materials + tree geometries are shared caches
    },
  };
}

// ---------------------------------------------------------------- far proxy (≤ 2 calls, ≤ 3k tris): forest band, roofs + chimneys, palace
export function createFar(ctx) {
  const { hl, kit } = ctx;
  const b = new Batch(), w = new Batch(), R = rnd(77);
  let n = 0;
  for (let i = 0; i < 900 && n < 64; i++) {
    const a = R() * TAU, r = 40 + R() * 40, x = -4 + Math.cos(a) * r, z = 6 + Math.sin(a) * r;
    if (!forestOK(x, z, 40)) continue;
    const h = 9 + R() * 5, y = hl(x, z) - 0.3;
    b.add(TG(G.cone(h * 0.3, h * 0.85, 5), x, y + h * 0.47, z), R() < 0.3 ? '#3a4a3e' : '#2c3e32');
    b.add(TG(G.cone(h * 0.2, h * 0.38, 5), x, y + h * 0.78, z), '#E8EDF2');
    n++;
  }
  for (const h of [{ ...SPOTS.home, roof: 'thatch' }, ...SPOTS.houses]) {
    const y = hl(h.x, h.z), M = TM(h.x, y, h.z);
    b.add(TG(G.box(h.w, 3.1, h.d), 0, 1.55, 0), '#C2B092', M);
    const tri = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-h.d / 2 - 0.5, 0), new THREE.Vector2(h.d / 2 + 0.5, 0), new THREE.Vector2(0, h.d * 0.42)]), { depth: h.w + 0.8, bevelEnabled: false });
    b.add(TG(tri, -h.w / 2 - 0.4, 3.0, 0, 0, Math.PI / 2, 0), '#EEF2F6', M);
    b.add(TG(G.box(0.8, 3.15 + h.d * 0.36 + 1.2, 0.8), -(h.w / 2 + 1.75), (3.15 + h.d * 0.36 + 1.2) / 2, 0), '#8E8A84', M);
    w.add(TG(G.box(h.w * 0.8, 1.2, 0.05), 0, 1.9, h.d / 2 + 0.03), '#F2E7CC', M);
  }
  const [px, pz] = SPOTS.palace, py = hl(px, pz), M = TM(px, py, pz - 3);
  b.add(TG(G.cyl(6.4, 6.8, 1.3, 8), 0, 0.65, 0), '#D9D4C8', M);
  b.add(TG(G.cyl(3.7, 3.7, 3.4, 8), 0, 3.0, 0), '#9E2B25', M);
  b.add(TG(G.cone(5.6, 2.6, 8), 0, 5.8, 0), '#E2B23E', M);
  b.add(TG(G.cone(4.0, 3.4, 8), 0, 8.9, 0), '#E2B23E', M);
  const group = new THREE.Group();
  const m1 = b.mesh(kit.mat.vc(0.9), false, false); m1.name = 'man-far';
  const m2 = w.mesh(kit.mat.night(kit.mat.vc(0.6), { emissive: '#ffb35c', k: 1.7 }), false, false); m2.name = 'man-far-win';
  group.add(m1, m2);
  return { group };
}
