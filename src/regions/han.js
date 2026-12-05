// region-han (W2): 汉族 — Jiangnan water town on a canal cross (white walls, dark tiles, balconies over the water, lanterns),
// a single-span stone arch bridge, an octagonal pagoda on its hill, the 四合院 home landmark (N–S axis, 垂花门), a festive
// square (锣鼓 band, lion pair, 糖葫芦, dumpling table), tai chi under the willows, boats with boatmen, rice terraces with a
// farmer and a water buffalo. Spec: research/han/world.json (landscape, home, clothing, performance) + briefs/w2-han.md.
import * as THREE from 'three';
import { G, TG, TM, mul, Batch, rnd, paint } from '../kit/geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as HB from './han/build.js';
import { DECOR } from '../content/han.js';
export { createTroupe } from './han/troupe.js';

const { C, UV } = HB;

// ---------------------------------------------------------------- polylines
function mkPoly(pts) { const P = []; let s = 0; pts.forEach(([x, z], i) => { if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); P.push([x, z, s]); }); P.L = s; return P; }
const _pt = { x: 0, z: 0, tx: 1, tz: 0 };
function at(P, s, o = _pt) {
  s = Math.max(0, Math.min(P.L, s));
  let i = 0; while (i < P.length - 2 && P[i + 1][2] < s) i++;
  const [ax, az, as] = P[i], [bx, bz, bs] = P[i + 1], l = bs - as || 1, t = (s - as) / l;
  o.x = ax + (bx - ax) * t; o.z = az + (bz - az) * t; o.tx = (bx - ax) / l; o.tz = (bz - az) / l;
  return o;
}
function sWhere(P, f, v) { let best = 0, bd = 1e9; for (let s = 0; s <= P.L; s += 0.25) { const d = Math.abs(f(at(P, s)) - v); if (d < bd) { bd = d; best = s; } } return best; }
function segDist(x, z, P) { let b = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); b = Math.min(b, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return b; }
const mod = (a, n) => ((a % n) + n) % n;

// ---------------------------------------------------------------- shared layout (create + createFar)
function layout(ctx) {
  const L = ctx.layout, canals = L.features.filter((f) => f.type === 'canal');
  const MP = mkPoly(canals[0].pts), BP = mkPoly(canals[1].pts), RP = mkPoly(L.roadIn);
  const sBr = sWhere(MP, (p) => p.x, -11), br = { ...at(MP, sBr) };
  const bAxis = [-br.tz, br.tx];                                   // perpendicular to the canal (points south)
  const bridge = { x: br.x, z: br.z, ry: Math.atan2(-bAxis[1], bAxis[0]), ax: bAxis, half: 9.6 };
  const sc = L.standCam, hm = L.home, anchors = ['food', 'music', 'festival', 'sport'].map((k) => L.compare[k]);
  const ok = (h) => {
    const c = Math.cos(h.ry), s = Math.sin(h.ry);
    for (const [lx, lz] of [[-h.w / 2, -h.d / 2], [h.w / 2, -h.d / 2], [h.w / 2, h.d / 2], [-h.w / 2, h.d / 2], [0, 0]]) {
      const x = h.x + lx * c + lz * s, z = h.z - lx * s + lz * c;
      if (segDist(x, z, RP) < 2.7) return false;
      if (segDist(x, z, MP) < 3.9 || segDist(x, z, BP) < 3.4) return false;
      const bu = (x - bridge.x) * bAxis[0] + (z - bridge.z) * bAxis[1], bv = (x - bridge.x) * bAxis[1] - (z - bridge.z) * bAxis[0];
      if (Math.abs(bu) < 11 && Math.abs(bv) < 2.6) return false;
      if (segDist(x, z, [[sc[0], sc[2]], [hm[0], hm[2]]]) < 2.5) return false;
      for (const a of anchors) if (Math.hypot(x - a[0], z - a[2]) < 3.6) return false;
      if (Math.hypot(x - 12, z - 14) < 7.5) return false;
      if (Math.hypot(x, z) > 70) return false;
    }
    return true;
  };
  const houses = [], R = rnd(23);
  const row = (P, s0, s1, side, off, type, o = {}) => {
    let s = s0;
    while (s < s1) {
      const w = 4.3 + R() * 2.2; if (s + w > s1) break;
      const m = at(P, s + w / 2), d = type === 'water' ? 5.6 + R() * 1.2 : 5.2 + R() * 1.4, nx = -m.tz, nz = m.tx, k = off + d / 2;
      const h = { x: m.x + nx * side * k, z: m.z + nz * side * k, ry: Math.atan2(-nx * side, -nz * side), w, d, type,
        n: o.n ?? (R() < 0.78 ? 2 : 1), gable: R() < (o.step ?? 0.5) ? 'step' : 'plain', couplet: R() < (o.couplet ?? 0.35), seed: 1 + houses.length * 7 };
      if (ok(h)) houses.push(h);
      s += w + 0.3 + R() * 1.0;
    }
  };
  const sx = (P, x) => sWhere(P, (p) => p.x, x), sz = (P, z) => sWhere(P, (p) => p.z, z);
  row(MP, sx(MP, -36), sx(MP, -15), 1, 7.4, 'street', { couplet: 0.5 });           // south bank west: street along the water
  row(RP, sx(RP, -33), sx(RP, -14), -1, 3.4, 'street', { couplet: 0.5 });          // north side of the road (faces road + canal)
  row(MP, sx(MP, 7), sx(MP, 42), -1, 4.0, 'water', { step: 0.6 });                 // north bank east: houses right on the water
  row(MP, sx(MP, 22), sx(MP, 42), 1, 7.4, 'street');                               // south bank east
  row(BP, sz(BP, -36), sz(BP, -17), 1, 3.5, 'water', { step: 0.6 });               // branch canal, west bank on the water
  row(BP, sz(BP, -36), sz(BP, -16), -1, 6.6, 'street');                            // branch canal, east bank street
  for (const [x, z, w, n] of [[7.6, 23.6, 5.2, 1], [13.3, 24, 5.6, 2], [19.1, 23.7, 5.2, 1]]) {
    const h = { x, z, ry: Math.PI, w, d: 5.6, type: 'street', n, gable: 'plain', couplet: true, seed: 300 + x };
    if (ok(h)) houses.push(h);
  }
  return { MP, BP, RP, bridge, houses, sx, sz };
}

// ---------------------------------------------------------------- crowd animations (GLSL bodies, kit crowd Pose)
const ANIMS = {
  taiji: `float c = t*TAU/8.0; float s = sin(c), k = cos(c);
    p.hips.x = 0.1*s; p.hips.y = -0.1 - 0.03*k; p.e[J_HIPS].y = 0.2*s;
    p.e[J_THIGH_L].x = -0.35 + 0.15*s; p.e[J_KNEE_L].x = 0.5 + 0.12*s; p.e[J_THIGH_R].x = -0.15 - 0.15*s; p.e[J_KNEE_R].x = 0.42 - 0.12*s;
    p.e[J_THIGH_L].z = 0.1; p.e[J_THIGH_R].z = -0.1; p.e[J_SPINE].y = 0.2*s;
    p.e[J_ARM_L].x = -0.9 - 0.35*k; p.e[J_ARM_L].z = 0.3 + 0.25*s; p.e[J_ARM_R].x = -0.7 + 0.35*k; p.e[J_ARM_R].z = -0.3 + 0.25*s;
    p.e[J_ELBOW_L].x = -0.7 + 0.3*s; p.e[J_ELBOW_R].x = -0.7 - 0.3*s; p.e[J_HAND_L].x = -0.35; p.e[J_HAND_R].x = -0.35; p.e[J_HEAD].y = 0.18*s;`,
  scull: `float s = sin(t*TAU*0.45);
    p.e[J_SPINE].y = 0.3*s; p.e[J_SPINE].x = 0.12; p.hips.z = 0.06*s;
    p.e[J_ARM_L].x = -0.95 + 0.25*s; p.e[J_ARM_R].x = -0.95 - 0.25*s; p.e[J_ELBOW_L].x = -0.6; p.e[J_ELBOW_R].x = -0.6;
    p.e[J_ARM_L].z = 0.12; p.e[J_ARM_R].z = -0.12; p.e[J_THIGH_L].x = -0.28; p.e[J_KNEE_L].x = 0.3; p.e[J_THIGH_R].x = 0.22;`,
  knead: `float c = t*TAU*0.8; float s = sin(c), k = cos(c);
    p.e[J_SPINE].x = 0.22; p.e[J_HEAD].x = 0.3; p.e[J_ARM_L].x = -0.5 + 0.08*s; p.e[J_ARM_R].x = -0.5 - 0.08*s;
    p.e[J_ARM_L].z = 0.14 + 0.05*k; p.e[J_ARM_R].z = -0.14 + 0.05*k; p.e[J_ELBOW_L].x = -1.15; p.e[J_ELBOW_R].x = -1.15; p.e[J_HAND_L].x = -0.3; p.e[J_HAND_R].x = -0.3;`,
  drum: `float s = sin(t*TAU*1.0);
    p.e[J_SPINE].x = 0.12; p.hips.y = -0.03*abs(s);
    p.e[J_ARM_L].x = -0.75 - 0.5*max(s,0.0); p.e[J_ARM_R].x = -0.75 - 0.5*max(-s,0.0); p.e[J_ARM_L].z = 0.25; p.e[J_ARM_R].z = -0.25;
    p.e[J_ELBOW_L].x = -1.0 + 0.4*max(s,0.0); p.e[J_ELBOW_R].x = -1.0 + 0.4*max(-s,0.0);`,
  gong: `float c = fract(t*0.5); float hit = smoothstep(0.0, 0.12, c) * (1.0 - smoothstep(0.12, 0.6, c));
    p.e[J_ARM_L].x = -1.15; p.e[J_ARM_L].z = 0.25; p.e[J_ELBOW_L].x = -0.5;
    p.e[J_ARM_R].x = -0.5 - 0.7*hit; p.e[J_ARM_R].y = -0.4 + 0.6*hit; p.e[J_ELBOW_R].x = -0.9 + 0.5*hit; p.e[J_SPINE].y = 0.12*hit;`,
  suona: `float s = sin(t*TAU*0.5);
    p.e[J_ARM_L].x = -1.25; p.e[J_ARM_R].x = -1.1; p.e[J_ARM_L].z = -0.3; p.e[J_ARM_R].z = 0.3;
    p.e[J_ELBOW_L].x = -1.7; p.e[J_ELBOW_R].x = -1.55; p.e[J_SPINE].x = -0.08 + 0.05*s; p.e[J_HEAD].x = 0.1 + 0.04*s; p.hips.x = 0.02*s;`,
  plant: `float s = sin(t*TAU*0.35);
    p.e[J_SPINE].x = 0.75; p.e[J_CHEST].x = 0.25; p.e[J_HEAD].x = -0.45; p.hips.y = -0.1;
    p.e[J_THIGH_L].x = -0.35; p.e[J_KNEE_L].x = 0.35; p.e[J_THIGH_R].x = -0.1; p.e[J_KNEE_R].x = 0.2;
    p.e[J_ARM_R].x = -0.55 - 0.35*max(s,0.0); p.e[J_ELBOW_R].x = -0.3; p.e[J_ARM_L].x = -0.4; p.e[J_ELBOW_L].x = -0.8;`,
};

// ---------------------------------------------------------------- create
export async function create(ctx) {
  const { kit, hl } = ctx, low = ctx.MOBILE || ctx.tier === 0, desk = !ctx.MOBILE && ctx.tier >= 2;
  const group = new THREE.Group(); group.name = 'han';
  const detail = new THREE.Group(); detail.name = 'han-detail'; group.add(detail); group.userData.detail = detail;
  const Lay = layout(ctx), { MP, BP, bridge } = Lay, L = ctx.layout;
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const y0 = hl(0, 0);

  // materials (≤ 12 in the region)
  const atlas = HB.atlasTexture(low ? 512 : 1024, DECOR);
  const townMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: 0.86 });
  const winMat = kit.mat.night(townMat, { emissive: 'vertex', k: 1.5 });
  const stoneTex = HB.stoneTexture(low ? 128 : 256);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.92 });
  const rigMat = kit.mat.rig();
  const own = [atlas, stoneTex, townMat, stoneMat];

  // ---------------- town houses
  const TB = new Batch(), TW = new Batch(), out = { lanterns: [], doors: [] };
  Lay.houses.forEach((h, i) => { HB.building(TB, TW, { ...h, y: hl(h.x, h.z) }, out); });
  await ctx.idle();
  // lantern ropes over the square (poles + ropes in the town batch)
  const ropes = [[[4.5, 9.5], [20.5, 11.5]], [[5, 17.5], [21, 18.5]]];
  for (const [a, b] of ropes) {
    for (const p of [a, b]) TB.add(G.rod([p[0], hl(...p), p[1]], [p[0], hl(...p) + 4.6, p[1]], 0.07, 0.06, 5), C.wood, null, UV.plank);
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    TB.add(TG(G.box(l, 0.03, 0.03), (a[0] + b[0]) / 2, y0 + 4.35, (a[1] + b[1]) / 2, 0, Math.atan2(-dz, dx), 0), '#3a2a1e', null, UV.plain);
    for (let k = 1; k < 6; k++) out.lanterns.push([a[0] + (dx * k) / 6, y0 + 4.33 - 0.25 * Math.sin((Math.PI * k) / 6), a[1] + (dz * k) / 6]);
  }
  const town = TB.mesh(townMat, !low, true); town.name = 'han-town'; town.userData.hotspot = 'shuixiang';
  const townWin = TW.mesh(winMat, false, false); townWin.name = 'han-windows'; townWin.userData.hotspot = 'shuixiang';
  group.add(town, townWin);
  await ctx.idle();

  // ---------------- stonework: embankments, street paving, the square (repeating stone)
  const SB = new Batch();
  const sbr = Lay.sx(MP, bridge.x);
  const bank = (P, s0, s1, side, hw, skip) => {
    for (let s = s0; s < s1; s += 2.5) {
      const l = Math.min(2.5, s1 - s); if (l < 0.3) break;
      const m = at(P, s + l / 2); if (skip && skip(m, s + l / 2)) continue;
      const nx = -m.tz, nz = m.tx, ry = Math.atan2(-m.tz, m.tx);
      SB.add(HB.stoneBox(l + 0.04, 0.24, 0.7), '#c9c3b6', TM(m.x + nx * side * (hw + 0.3), -0.9, m.z + nz * side * (hw + 0.3), 0, ry, 0));
      SB.add(HB.stoneBox(l + 0.04, 1.2, 0.32), '#a9a497', TM(m.x + nx * side * (hw - 0.1), -1.6, m.z + nz * side * (hw - 0.1), 0, ry, 0));
    }
  };
  const nearBridge = (m, s) => Math.abs(s - sbr) < 1.7;
  bank(MP, Lay.sx(MP, -46), Lay.sx(MP, 50), 1, 4, nearBridge);
  bank(MP, Lay.sx(MP, -46), Lay.sx(MP, 50), -1, 4, (m, s) => nearBridge(m, s) || (m.x > -4.2 && m.x < 6));
  bank(BP, Lay.sz(BP, -48), Lay.sz(BP, -8.2), 1, 3.5);
  bank(BP, Lay.sz(BP, -48), Lay.sz(BP, -8.2), -1, 3.5);
  const pave = (P, s0, s1, side, off, wid) => {
    for (let s = s0; s < s1; s += 2.5) { const l = Math.min(2.5, s1 - s), m = at(P, s + l / 2), nx = -m.tz, nz = m.tx, x = m.x + nx * side * off, z = m.z + nz * side * off; SB.add(HB.stoneBox(l + 0.05, 0.1, wid), '#b6b0a3', TM(x, hl(x, z) + 0.02, z, 0, Math.atan2(-m.tz, m.tx), 0)); }
  };
  pave(MP, Lay.sx(MP, -36), Lay.sx(MP, -14.5), 1, 5.95, 3.3);
  pave(BP, Lay.sz(BP, -37), Lay.sz(BP, -12), -1, 5.0, 3.0);
  SB.add(HB.stoneBox(17, 0.1, 13), '#bdb6a8', TM(12.5, y0 + 0.03, 14.2, 0, 0.05, 0));
  const stonework = SB.mesh(stoneMat, false, true); stonework.name = 'han-stone'; stonework.userData.hotspot = 'shuixiang';
  group.add(stonework);

  // ---------------- arch bridge (hotspot 'bridge')
  const bg = HB.bridgeGeometry({ span: bridge.half });
  const bridgeMesh = new THREE.Mesh(bg.geo, stoneMat); bridgeMesh.name = 'han-bridge';
  bridgeMesh.position.set(bridge.x, 0, bridge.z); bridgeMesh.rotation.y = bridge.ry; bridgeMesh.castShadow = !low; bridgeMesh.receiveShadow = true;
  group.add(bridgeMesh);
  await ctx.idle();

  // ---------------- pagoda on its hill (hotspot 'pagoda')
  const PB = new Batch(), pg = HB.pagoda(PB), pgY = hl(46, -42) - 0.4;
  const pagoda = PB.mesh(townMat, !low, false); pagoda.name = 'han-pagoda'; pagoda.position.set(46, pgY, -42);
  group.add(pagoda);
  for (const [x, y, z] of pg.lanterns) out.lanterns.push([46 + x, pgY + y, -42 + z]);
  await ctx.idle();

  // ---------------- 四合院 (home) — N–S axis, faces south, street gate at the SE corner
  const [hx, , hz] = L.home, hy = hl(hx, hz);
  const HBt = new Batch(), HW = new Batch(), hout = { lanterns: [], doors: [] };
  const hall = (x, z, ry, w, d, bays) => HB.building(HBt, HW, { x, z, y: hy, ry, w, d, n: 1, type: 'hall', gable: 'plain', bays, seed: 900 + x * 3 + z }, hout);
  hall(hx, hz - 8.6, 0, 12.6, 6.4, 3);                       // 正房 (north, widest, 3 bays)
  hall(hx - 9.0, hz - 9.4, 0, 4.2, 5.0, 1);                 // 耳房
  hall(hx + 9.0, hz - 9.4, 0, 4.2, 5.0, 1);
  hall(hx - 8.3, hz - 0.6, Math.PI / 2, 9.0, 4.8, 3);        // 西厢房 (faces east)
  hall(hx + 8.3, hz - 0.6, -Math.PI / 2, 9.0, 4.8, 3);       // 东厢房 (faces west)
  hall(hx - 2.0, hz + 10.3, Math.PI, 18.0, 4.6, 5);          // 倒座房 (south row, faces north)
  HB.chuihuamen(HBt, hx, hy, hz + 5.4);
  HB.capWall(HBt, [hx - 12, hz + 5.4], [hx - 1.7, hz + 5.4], hy, 2.6);
  HB.capWall(HBt, [hx + 1.7, hz + 5.4], [hx + 12, hz + 5.4], hy, 2.6);
  HB.capWall(HBt, [hx - 12.2, hz + 12.8], [hx - 12.2, hz - 13.2], hy);
  HB.capWall(HBt, [hx - 12.2, hz - 13.2], [hx + 12.2, hz - 13.2], hy);
  HB.capWall(HBt, [hx + 12.2, hz - 13.2], [hx + 12.2, hz + 12.8], hy);
  HB.capWall(HBt, [hx - 12.2, hz + 12.6], [hx - 11, hz + 12.6], hy);
  // street gate (SE corner): red double door under a small tiled roof, couplets + 福, two lanterns
  const gx = hx + 9.6, gz = hz + 12.6, GM = TM(gx, hy, gz);
  for (const sx of [-1, 1]) HBt.add(TG(G.box(0.5, 3.4, 2.4), sx * 1.55, 1.7, -0.6), C.brick, GM, UV.brick);
  HBt.add(TG(G.box(2.6, 0.6, 0.5), 0, 3.15, 0.2), C.brick, GM, UV.brick);
  HBt.add(TG(G.box(2.2, 2.6, 0.12), 0, 1.5, 0.15), C.red, GM, UV.plank);
  HBt.add(TG(G.box(0.04, 2.6, 0.14), 0, 1.5, 0.16), '#4a1210', GM, UV.plain);
  HBt.add(TG(G.box(2.9, 0.5, 0.6), 0, 0.12, 0.6), C.stone, GM, UV.stone);
  HBt.add(TG(G.plane(0.32, 1.5), -1.42, 1.65, 0.48), '#ffffff', GM, UV.coupletL);
  HBt.add(TG(G.plane(0.32, 1.5), 1.42, 1.65, 0.48), '#ffffff', GM, UV.coupletR);
  HBt.add(TG(G.plane(1.3, 0.32), 0, 2.98, 0.47), '#ffffff', GM, UV.banner);
  for (const sx of [-1, 1]) HBt.add(TG(G.plane(0.4, 0.4), sx * 0.55, 1.7, 0.23, 0, 0, Math.PI / 4), '#ffffff', GM, UV.fu);
  HBt.add(HB.roofGeo({ L: 4.0, D: 1.9, rise: 0.95, up: 0.28, nx: 4, ny: 2 }), C.sroof, mul(GM, TM(0, 4.4, -0.3)), UV.tile);
  hout.lanterns.push([gx - 1.0, hy + 3.3, gz + 0.9], [gx + 1.0, hy + 3.3, gz + 0.9], [hx - 1.4, hy + 3.35, hz + 6.4], [hx + 1.4, hy + 3.35, hz + 6.4]);
  HBt.add(HB.stoneBox(14.5, 0.08, 11.5), '#c4c1ba', TM(hx, hy + 0.02, hz - 0.6), UV.brick);
  HBt.add(TG(G.box(1.6, 0.1, 6.0), hx, hy + 0.07, hz - 0.6), '#d8d4cc', null, UV.stone);
  const homeMesh = HBt.mesh(townMat, !low, true), homeWin = HW.mesh(winMat, false, false);
  const home = new THREE.Group(); home.name = 'han-siheyuan'; home.add(homeMesh, homeWin);
  group.add(home);
  out.lanterns.push(...hout.lanterns);
  await ctx.idle();

  // ---------------- lanterns (instanced, glow at night)
  const lgeo = HB.lanternGeo(low), lanterns = new THREE.InstancedMesh(lgeo, kit.props.lanternMat(), out.lanterns.length);
  const _o = new THREE.Object3D(), LR = rnd(4);
  out.lanterns.forEach(([x, y, z], i) => { _o.position.set(x, y, z); _o.rotation.set(0, LR() * 6, 0); _o.scale.setScalar(0.95 + LR() * 0.25); _o.updateMatrix(); lanterns.setMatrixAt(i, _o.matrix); });
  lanterns.computeBoundingSphere(); lanterns.name = 'han-lanterns'; lanterns.userData.hotspot = 'lantern';
  group.add(lanterns);

  // ---------------- trees: willows on the banks, mulberry / fruit trees by the fields, the courtyard tree
  const wil = [], fruit = [];
  const R = rnd(31);
  for (let x = -34; x < -16; x += 6.5) { const m = at(MP, Lay.sx(MP, x)); wil.push({ x: m.x - m.tz * 4.9, z: m.z + m.tx * 4.9, s: 0.9 + R() * 0.25 }); }
  for (let z = -34; z < -16; z += 7) { const m = at(BP, Lay.sz(BP, z)); wil.push({ x: m.x + m.tz * 4.3, z: m.z - m.tx * 4.3, s: 0.85 + R() * 0.2 }); }
  for (const side of [-1, 1]) for (const [a, b] of [[-62, -42], [46, 66]]) for (let x = a; x < b; x += 5.5 + R() * 2) { const m = at(MP, Lay.sx(MP, x)); wil.push({ x: m.x - m.tz * side * (5.6 + R()), z: m.z + m.tx * side * (5.6 + R()), s: 0.9 + R() * 0.3 }); }
  wil.push({ x: 27.5, z: 25, s: 1.1 }, { x: 37, z: 22.5, s: 1.0 }, { x: 25, z: 20.5, s: 0.9 }, { x: 4, z: 19.5, s: 0.9 }, { x: 22.5, z: 9.5, s: 0.85 }, { x: -20, z: -14, s: 0.9 }, { x: 10, z: -46, s: 1 }, { x: -6, z: -48, s: 1 });
  for (const [x, z] of [[62, 34], [64, 44], [58, 56], [10, 62], [18, 66], [48, 66], [-8, 40], [-14, 32], [-22, 44], [34, -30], [58, -34], [56, -50], [36, -52], [40, -34], [-62, -40], [-58, -54], [-20, -60], [-14, -50], [60, 2], [-50, 24], [-40, 30]])
    if (Math.hypot(x, z) < 72) fruit.push({ x: x + (R() - 0.5) * 3, z: z + (R() - 0.5) * 3, s: 0.8 + R() * 0.4 });
  fruit.push({ x: hx + 2.5, z: hz - 1.8, s: 1.0 });
  const willows = kit.cover.createTrees({ kind: 'willow', points: wil, heightAt: hl, low, seed: 5 });   // phones keep every canal willow (instanced: tris only)
  const fruits = kit.cover.createTrees({ kind: 'fruit', points: fruit, heightAt: hl, low, seed: 9 });
  willows.mesh.userData.hotspot = 'shuixiang';
  { const [sx, , sz] = L.compare.sport; willows.mesh.userData.hotspotFor = (i) => (wil[i] && Math.hypot(wil[i].x - sx, wil[i].z - sz) < 7 ? 'taiji' : 'shuixiang'); }   // crowns over the tai chi group
  fruits.mesh.userData.hotspot = 'paddy';
  group.add(willows.mesh); detail.add(fruits.mesh);
  await ctx.idle();

  // ---------------- rice terraces (paddy feature): instanced row segments on the planted steps
  const pf = L.features.find((f) => f.type === 'paddy'), pc = Math.cos(pf.rot), ps = Math.sin(pf.rot);
  const toW = (lx, lz) => [pf.x + lx * pc + lz * ps, pf.z - lx * ps + lz * pc];
  const riceT = [], steps = low ? [1] : [0, 1, 2], rowGap = low ? 1.1 : 0.72, segL = low ? 2.0 : 1.6;
  for (const k of steps) {
    const z0 = -pf.d / 2 + (k * pf.d) / pf.steps + 0.9, z1 = -pf.d / 2 + ((k + 1) * pf.d) / pf.steps - 0.9;
    for (let lz = z0; lz < z1; lz += rowGap) for (let lx = -pf.w / 2 + 1.2; lx < pf.w / 2 - 1.2; lx += segL + 0.15) {
      const [x, z] = toW(lx, lz); if (Math.hypot(x, z) > 72) continue;
      riceT.push({ x, y: hl(x, z), z, ry: pf.rot + (R() - 0.5) * 0.06, s: 0.9 + R() * 0.2 });
    }
  }
  // young seedlings on the top step where the farmer works
  for (let lz = 11; lz < 18; lz += 1.0) for (let lx = -22; lx < -6; lx += 1.9) { const [x, z] = toW(lx, lz); riceT.push({ x, y: hl(x, z), z, ry: pf.rot, sx: 1, sy: 0.45, sz: 1 }); }
  // foreground plots under the travel-menu camera (homeView looked down on an empty lawn): rice rows split by a bund path,
  // same instanced mesh (no extra draw call); rows run across the view, clear of houses
  for (const hv of [L.homeView.posP, L.homeView.pos]) {
    const vx = L.homeView.tgt[0] - hv[0], vz = L.homeView.tgt[2] - hv[2], vl = Math.hypot(vx, vz), ux = vx / vl, uz = vz / vl, ry = Math.atan2(-ux, -uz);
    for (let d = 15; d < 29; d += rowGap) for (let lat = -7.5; lat < 7.5; lat += segL + 0.15) {
      if (Math.abs(lat + segL / 2) < 0.9) continue;
      const x = hv[0] + ux * d - uz * lat, z = hv[2] + uz * d + ux * lat;
      if (Math.hypot(x, z) > 72 || Lay.houses.some((h) => Math.hypot(x - h.x, z - h.z) < Math.max(h.w, h.d) / 2 + 1.2)) continue;
      if (riceT.some((q) => Math.abs(q.x - x) < 0.5 && Math.abs(q.z - z) < 0.5)) continue;
      riceT.push({ x, y: hl(x, z), z, ry: ry + (R() - 0.5) * 0.05, s: 0.9 + R() * 0.2 });
    }
  }
  const rice = kit.geo.instanced(HB.riceGeo(segL, low ? 6 : 5), kit.mat.foliage({ vertexColors: true }), riceT, { receiveShadow: false });
  rice.userData.hotspot = 'paddy'; rice.name = 'han-rice'; rice.frustumCulled = true;
  detail.add(rice);
  const [fx, fz] = toW(-12, 14.5), [bfx, bfz] = toW(-16.5, 16.2);
  const buffalo = new THREE.Mesh(HB.buffaloGeo(), rigMat); buffalo.position.set(bfx, hl(bfx, bfz), bfz); buffalo.rotation.y = pf.rot + 1.9; buffalo.name = 'han-buffalo';
  detail.add(buffalo);
  await ctx.idle();

  // ---------------- boats (instanced) with a focus object for the moving hotspot
  const BBt = new Batch(); HB.boatGeo(BBt);
  const boatGeo = BBt.mesh(townMat).geometry, nBoat = low ? 2 : 3;
  const boats = new THREE.InstancedMesh(boatGeo, townMat, nBoat + 1); boats.name = 'han-boats'; boats.userData.hotspot = 'boat'; boats.frustumCulled = false;
  boats.castShadow = false; boats.receiveShadow = true;
  const mb = at(BP, Lay.sz(BP, -27)); _o.position.set(mb.x + 1.6, -1.6, mb.z); _o.rotation.set(0, Math.atan2(mb.tx, mb.tz) + 0.05, 0); _o.scale.setScalar(1); _o.updateMatrix(); boats.setMatrixAt(nBoat, _o.matrix);
  const boatFocus = new THREE.Object3D(); boatFocus.name = 'han-boat-focus';
  detail.add(boats, boatFocus);
  const sA = Lay.sx(MP, -60), sB = Lay.sx(MP, 64), blen = sB - sA, lane = 1.35, Ltot = 2 * blen + 2 * Math.PI * lane;
  const bp = { x: 0, z: 0, dx: 0, dz: 1 }, _m = { x: 0, z: 0, tx: 1, tz: 0 };
  function boatPose(u) {
    u = mod(u, Ltot);
    if (u < blen) { at(MP, sA + u, _m); bp.x = _m.x - _m.tz * lane; bp.z = _m.z + _m.tx * lane; bp.dx = _m.tx; bp.dz = _m.tz; }
    else if (u < blen + Math.PI * lane) { const th = (u - blen) / lane; at(MP, sB, _m); const nx = -_m.tz, nz = _m.tx; bp.x = _m.x + nx * lane * Math.cos(th) + _m.tx * lane * Math.sin(th); bp.z = _m.z + nz * lane * Math.cos(th) + _m.tz * lane * Math.sin(th); bp.dx = -nx * Math.sin(th) + _m.tx * Math.cos(th); bp.dz = -nz * Math.sin(th) + _m.tz * Math.cos(th); }
    else if (u < 2 * blen + Math.PI * lane) { const v = u - blen - Math.PI * lane; at(MP, sB - v, _m); bp.x = _m.x + _m.tz * lane; bp.z = _m.z - _m.tx * lane; bp.dx = -_m.tx; bp.dz = -_m.tz; }
    else { const th = (u - 2 * blen - Math.PI * lane) / lane; at(MP, sA, _m); const nx = -_m.tz, nz = _m.tx; bp.x = _m.x - nx * lane * Math.cos(th) - _m.tx * lane * Math.sin(th); bp.z = _m.z - nz * lane * Math.cos(th) - _m.tz * lane * Math.sin(th); bp.dx = nx * Math.sin(th) - _m.tx * Math.cos(th); bp.dz = nz * Math.sin(th) - _m.tz * Math.cos(th); }
    return bp;
  }

  // ---------------- square props: band (music), dumpling table (food), 糖葫芦 stall, lion pair (festival)
  const [mx, , mz] = L.compare.music, bandRy = -0.5;
  const sGeo = [];
  const suona = (px, pz) => { sGeo.push(paint(G.rod([px, 1.47, pz + 0.16], [px, 1.16, pz + 0.5], 0.012, 0.02, 5), '#6a4a2a'), paint(TG(G.cone(0.085, 0.16, 8), px, 1.12, pz + 0.55, 2.4, 0, 0), '#d4a84a', 1)); };
  suona(1.95, 0.55);
  const band = new THREE.Mesh(mergeGeometries([HB.bandGeo(), ...sGeo], false), rigMat); band.name = 'han-band';
  band.position.set(mx, hl(mx, mz), mz); band.rotation.y = bandRy; detail.add(band);
  const bandW = (lx, lz) => { const c = Math.cos(bandRy), s = Math.sin(bandRy); return [mx + lx * c + lz * s, mz - lx * s + lz * c]; };
  const [ffx, , ffz] = L.compare.food;
  const table = new THREE.Mesh(HB.jiaoziTableGeo(), rigMat); table.position.set(ffx, hl(ffx, ffz), ffz); table.name = 'han-jiaozi'; detail.add(table);
  const stall = new THREE.Mesh(HB.tanghuluStallGeo(), rigMat); stall.position.set(1.0, hl(1, 12.8), 12.8); stall.name = 'han-tanghulu'; detail.add(stall);
  const lionGeo = (fur, trim) => { const p = HB.lionParts(fur, trim); return mergeGeometries([p.body, p.head.clone().translate(...p.headPos), ...p.legs], false); };
  const [lx0, , lz0] = L.compare.festival;
  const lions = new THREE.Group(); lions.name = 'han-lions';
  const lionA = new THREE.Mesh(lionGeo('#c8272d', '#D9A441'), rigMat), lionB = new THREE.Mesh(lionGeo('#e0a526', '#c8272d'), rigMat);
  lionA.position.set(lx0 - 1.6, hl(lx0, lz0), lz0 - 0.6); lionB.position.set(lx0 + 1.5, hl(lx0, lz0), lz0 + 0.9);
  lionA.rotation.y = -2.2; lionB.rotation.y = -2.5;
  lions.add(lionA, lionB); detail.add(lions);
  await ctx.idle();

  // ---------------- hanfu couple on the bridge crown (hero rigs; compare: clothing)
  const couple = new THREE.Group(); couple.name = 'han-couple';
  couple.position.set(bridge.x, 0, bridge.z); couple.rotation.y = bridge.ry;
  const seg = low ? 5 : 8;
  const man = kit.human.buildPerson('han', { sex: 'm', variant: 0, seg, castShadow: !low }), woman = kit.human.buildPerson('han', { sex: 'f', variant: 0, seg, castShadow: !low });
  man.mesh.position.set(-0.35, 2.55, -0.45); man.mesh.rotation.y = Math.PI * 0.82;
  woman.mesh.position.set(0.4, 2.55, -0.3); woman.mesh.rotation.y = -Math.PI * 0.86;
  couple.add(man.mesh, woman.mesh); detail.add(couple);

  // ---------------- people (one kit crowd, single culture + neutral; essential members first so phones keep them)
  const roles = [];
  const P = (key, m, o) => roles.push({ key, m: { id: 'han', ...m }, anim: 'idle', heading: 0, ...o });
  for (let i = 0; i < nBoat; i++) P('boat', { sex: 'm', variant: 1 }, { anim: 'scull', boat: i });
  P('jiaozi', { sex: 'f', variant: 1 }, { anim: 'knead', x: ffx - 0.45, z: ffz - 0.68, heading: 0 });
  P('jiaozi', { sex: 'm', variant: 1 }, { anim: 'knead', x: ffx + 0.5, z: ffz - 0.66, heading: 0 });
  P('tanghulu', { sex: 'm', variant: 0 }, { x: 1.6, z: 12.2, heading: -2.0 });
  for (const [lx, lz, anim, v] of [[-0.5, -0.8, 'drum', 2], [1.0, -0.9, 'gong', 0], [1.95, 0.4, 'suona', 2]]) { const [x, z] = bandW(lx, lz); P('luogu', { sex: 'm', variant: v }, { anim, x, z, heading: bandRy }); }
  P('paddy', { sex: 'm', variant: 1 }, { anim: 'plant', x: fx, z: fz, heading: pf.rot + 2.4 });
  const walkers = [
    [[-34, 0], [-16, 0], 'MP', 5.4], [[-38, -17], [-14, -6.6], 'road', 0], [[4.5, 8.5], [20, 18.5], 'sq', 0],
    [[-34, 0], [-16, 0], 'MP', 6.4], [[-36, 0], [-17, 0], 'BP', -5.0], [[-36, -16.2], [-16, -7.2], 'road', 0],
  ];
  const paths = walkers.map(([a, b, kind, off]) => {
    if (kind === 'MP') { const p = (x) => { const m = at(MP, Lay.sx(MP, x)); return [m.x - m.tz * off, m.z + m.tx * off]; }; return [p(a[0]), p(b[0])]; }
    if (kind === 'BP') { const p = (z) => { const m = at(BP, Lay.sz(BP, z)); return [m.x - m.tz * off, m.z + m.tx * off]; }; return [p(a[0]), p(b[0])]; }
    return [a, b];
  });
  const nWalk = low ? 3 : 6;
  for (let i = 0; i < nWalk; i++) P('hanfu', { sex: i % 2 ? 'm' : 'f', variant: i % 3 }, { anim: 'walk', path: paths[i], speed: 0.85, off: i * 7.3 });
  for (const [x, z] of [[13.2, 19.8], [20.5, 19.2], [21.5, 14.5]].slice(0, low ? 2 : 3)) P('chunjie', { sex: roles.length % 2 ? 'm' : 'f', variant: roles.length % 3 }, { anim: 'clap', x, z, heading: Math.atan2(lx0 - x, lz0 - z) });
  if (!low) for (const xx of [-30, -24]) { const m = at(MP, Lay.sx(MP, xx)); P('shuixiang', { sex: xx < -27 ? 'f' : 'm', variant: 2 }, { anim: 'sit', x: m.x - m.tz * 4.35, z: m.z + m.tx * 4.35, y: -0.78 - 0.48, heading: Math.atan2(m.tz, -m.tx) }); }
  const crowd = kit.crowd.createCrowd({ members: roles.map((r) => r.m), anims: ANIMS, seed: 12, seg: low ? 4 : 6 });
  crowd.mesh.name = 'han-people'; crowd.mesh.frustumCulled = false;
  crowd.mesh.userData.hotspotFor = (i) => (roles[i] ? roles[i].key : 'shuixiang');
  roles.forEach((r, i) => crowd.set(i, { x: r.x ?? 0, y: r.y ?? (r.x !== undefined ? hl(r.x, r.z) : 0), z: r.z ?? 0, heading: r.heading, anim: r.anim, speed: r.speed ?? 1 }));
  detail.add(crowd.mesh);
  // tai chi group under the willows (own crowd = sport compare target)
  const [tx, , tz] = L.compare.sport, nT = low ? 4 : 6, tMembers = [];
  for (let i = 0; i < nT; i++) tMembers.push({ id: i % 3 === 2 ? 'han' : 'neutral', sex: i % 2 ? 'f' : 'm', variant: 1 });
  const taiji = kit.crowd.createCrowd({ members: tMembers, anims: { taiji: ANIMS.taiji }, seed: 4, seg: low ? 4 : 6 });
  taiji.mesh.name = 'han-taiji'; taiji.mesh.userData.hotspotFor = () => 'taiji';
  for (let i = 0; i < nT; i++) { const x = tx - 2.4 + (i % 3) * 2.2, z = tz - 0.6 + Math.floor(i / 3) * 2.0; taiji.set(i, { x, y: hl(x, z), z, heading: -2.6, anim: 'taiji', phase: 0, speed: 1, amp: 1 }); }
  detail.add(taiji.mesh);
  await ctx.idle();

  // ---------------- focus objects for wide hotspots (framing centres)
  const focus = (name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); group.add(o); return o; };
  const fShui = focus('han-f-shuixiang', 2, y0 + 2.5, -3), fLan = focus('han-f-lantern', 12.5, y0 + 3.75, 10.5), fPad = focus('han-f-paddy', ...(() => { const [x, z] = toW(-10, 10); return [x, hl(x, z) + 1, z]; })());
  // chunlian: the couplet door with the most open street in front (the card camera must not sit inside the opposite house)
  let cI = 0, cBest = -1e9;
  // (the whole sight line 1.5–8 m out: houses and tree crowns, e.g. a canal willow right in front used to steal the tap)
  (out.doorN || []).forEach((n, i) => {
    const d = out.doors[i]; let clear = 1e9, own = null, od = 1e9;
    for (const h of Lay.houses) { const q = Math.hypot(d[0] - h.x, d[2] - h.z); if (q < od) { od = q; own = h; } } // the door's own house
    for (let k = 1.5; k <= 8; k += 1.3) {
      const fx = d[0] + n[0] * k, fz = d[2] + n[2] * k;
      for (const h of Lay.houses) if (h !== own) clear = Math.min(clear, Math.hypot(fx - h.x, fz - h.z) - Math.max(h.w, h.d) / 2);
      for (const tr of wil) clear = Math.min(clear, Math.hypot(fx - tr.x, fz - tr.z) - 2.8 * tr.s);
      for (const tr of fruit) clear = Math.min(clear, Math.hypot(fx - tr.x, fz - tr.z) - 2.2 * tr.s);
    }
    if (clear > cBest) { cBest = clear; cI = i; }
  });
  const fCou = focus('han-f-chunlian', ...(out.doors[cI] || [13.3, y0 + 1.4, 21.2]));

  // invisible pick proxies (material.visible = false → no draw call): the framing centres of these hotspots sit on gaps
  // (between the lions / tai chi players, between lanterns) or on the merged town (the couplet door), so a dead-centre tap
  // used to open 水乡
  const PROXY = new THREE.MeshBasicMaterial({ visible: false });
  const pick = (key, geo, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, PROXY); m.position.set(x, y, z); m.rotation.y = ry; m.userData.hotspot = key; m.name = `han-pick-${key}`; group.add(m); return m; };
  pick('chunjie', new THREE.CylinderGeometry(2.6, 2.6, 2.0, 10), lx0, hl(lx0, lz0) + 1.0, lz0);
  pick('taiji', new THREE.BoxGeometry(6.0, 2.0, 3.6), tx - 0.2, hl(tx, tz) + 1.0, tz + 0.4);   // players stand on an axis-aligned 3 × 2 grid
  for (const [a, b] of ropes) { const dx = b[0] - a[0], dz = b[1] - a[1]; pick('lantern', new THREE.BoxGeometry(Math.hypot(dx, dz) - 1.2, 0.9, 0.7), (a[0] + b[0]) / 2, y0 + 3.75, (a[1] + b[1]) / 2, Math.atan2(-dz, dx)); }
  pick('chunlian', new THREE.SphereGeometry(0.9, 8, 6), fCou.position.x, fCou.position.y, fCou.position.z);

  const hotspots = [
    { key: 'home', target: home, offset: v3(hx, hy + 3, hz - 1), radius: 14, view: [0.15, 0.55, 1] },
    { key: 'bridge', target: bridgeMesh, offset: v3(0, 0.5, 0), radius: 9, view: [0.2, 0.25, 1] },
    { key: 'pagoda', target: pagoda, offset: v3(0, pg.height * 0.5, 0), radius: pg.height * 0.6, view: [-1, 0.25, 0.6] },
    { key: 'hanfu', target: couple, offset: v3(0, 3.4, -0.4), radius: 1.8 },
    { key: 'jiaozi', target: table, offset: v3(0, 0.9, 0), radius: 1.6, view: [0, 0.6, 1] },
    { key: 'tanghulu', target: stall, offset: v3(0, 1.5, 0), radius: 1.4, view: [-0.6, 0.3, 1] },
    { key: 'luogu', target: band, offset: v3(0.6, 1.0, 0), radius: 2.4, view: [0, 0.4, 1] },
    { key: 'chunjie', target: lions, offset: v3(lx0, hl(lx0, lz0) + 1, lz0), radius: 3.4, view: [-0.2, 0.55, -1] },
    { key: 'taiji', target: taiji.mesh, offset: v3(tx, hl(tx, tz) + 1, tz + 0.4), radius: 3.6, view: [-0.8, 0.4, 0.6] },
    { key: 'boat', target: boatFocus, offset: v3(0, 0.6, 0), radius: 3.6 },
    { key: 'shuixiang', target: fShui, radius: 16, view: [-0.6, 0.55, 1] },
    { key: 'lantern', target: fLan, radius: 4 },
    { key: 'paddy', target: fPad, radius: 9, view: [-0.5, 0.5, -1] },
    { key: 'chunlian', target: fCou, radius: 2, ...(out.doorN ? { view: [out.doorN[cI][0], 0.35, out.doorN[cI][2]] } : {}) },
  ];
  const compareTargets = {
    home: { target: home, offset: v3(hx, hy + 3, hz - 1), radius: 14 },
    food: { target: table, offset: v3(0, 0.9, 0), radius: 1.6 },
    clothing: { target: couple, offset: v3(0, 3.4, -0.4), radius: 1.8 },
    music: { target: band, offset: v3(0.6, 1.0, 0), radius: 2.4 },
    festival: { target: lions, offset: v3(lx0, hl(lx0, lz0) + 1, lz0), radius: 3.4 },
    sport: { target: taiji.mesh, offset: v3(tx, hl(tx, tz) + 1, tz + 0.4), radius: 3.6 },
  };

  // ---------------- runtime tier drops
  ctx.onTier((t) => { if (t === 0) { crowd.setVisibleCount(Math.min(crowd.count, 14)); } });

  // ---------------- per-frame
  const lionY = [lionA.position.y, lionB.position.y], lionR = [lionA.rotation.y, lionB.rotation.y];
  function update(time, dt, night, view) {
    if (!detail.visible) return;
    crowd.update(time); taiji.update(time);
    // boats + boatmen
    for (let i = 0; i < nBoat; i++) {
      const p = boatPose(time * 1.05 + (i * Ltot) / nBoat), h = Math.atan2(p.dx, p.dz);
      _o.position.set(p.x, -1.6 + 0.03 * Math.sin(time * 1.3 + i), p.z); _o.rotation.set(0.01 * Math.sin(time * 0.9 + i), h, 0.015 * Math.sin(time * 1.1 + i)); _o.scale.setScalar(1); _o.updateMatrix();
      boats.setMatrixAt(i, _o.matrix);
      const bx = p.x - p.dx * 2.35, bz = p.z - p.dz * 2.35;
      crowd.set(i, { x: bx, y: -1.36, z: bz, heading: h });
      if (i === 0) boatFocus.position.set(p.x, -1.6, p.z);
    }
    boats.instanceMatrix.needsUpdate = true;
    // strollers (ping-pong along their paths)
    roles.forEach((r, i) => {
      if (!r.path) return;
      const [a, b] = r.path, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = mod(time * 1.1 + r.off, 2 * l), fwd = u < l, k = (fwd ? u : 2 * l - u) / l;
      const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
      crowd.set(i, { x, y: hl(x, z), z, heading: Math.atan2((b[0] - a[0]) * (fwd ? 1 : -1), (b[1] - a[1]) * (fwd ? 1 : -1)) });
    });
    // lions: bob on the beat (120 BPM), shake, rear up now and then
    [lionA, lionB].forEach((ln, i) => {
      const t = time + i * 0.9, beat = Math.abs(Math.sin(Math.PI * 2 * t)), cyc = mod(t, 7.5), rear = cyc < 1.6 ? Math.sin((cyc / 1.6) * Math.PI) : 0;
      ln.position.y = lionY[i] + 0.08 * beat + 0.25 * rear; ln.rotation.x = -0.32 * rear + 0.04 * beat; ln.rotation.y = lionR[i] + 0.3 * Math.sin(t * 1.4);
    });
    const buf = Math.sin(time * 0.4); buffalo.rotation.z = 0.01 * buf;
    if (view.camDist < 140) {
      kit.human.pose(man.B, 'idle', time, { ph: 0 }); kit.human.pose(woman.B, 'idle', time, { ph: 3.1 });
    }
  }

  return {
    group, update, hotspots, compareTargets,
    dispose() {
      crowd.dispose(); taiji.dispose();
      group.traverse((o) => { if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); });
      for (const m of [lanterns, boats, rice]) m.geometry.dispose();
      own.forEach((x) => x.dispose()); winMat.dispose();
    },
  };
}

// ---------------------------------------------------------------- far proxy (≤ 2 calls): pagoda + massing + bridge, willow band
export function createFar(ctx) {
  const { kit, hl } = ctx, Lay = layout(ctx), group = new THREE.Group(); group.name = 'han-far';
  const B = new Batch();
  for (const h of Lay.houses) {
    const y = hl(h.x, h.z), H = h.n * 3 + 0.2, M = TM(h.x, y, h.z, 0, h.ry, 0);
    B.add(TG(G.box(h.w, H, h.d), 0, H / 2, 0), C.wall, M);
    B.add(TG(G.cyl(0.01, h.d * 0.72, 1.6, 4, true), 0, H + 0.8, 0, 0, Math.PI / 4, 0, h.w / h.d / 1.05, 1, 1), C.tile, M);
  }
  const py = hl(46, -42);
  B.add(TG(G.cyl(5, 5.6, 1.6, 8), 46, py + 0.6, -42), C.stone);
  let y = py + 1.4;
  for (let k = 0; k < 7; k++) { const r = 3.5 - 0.33 * k, h = 3.1 - 0.15 * k; B.add(TG(G.cyl(r * 0.94, r, h, 8, true), 46, y + h / 2, -42), C.wall); B.add(TG(G.cone(r + 1.2, 0.9, 8), 46, y + h + 0.3, -42), C.tile); y += h + 0.62; }
  B.add(TG(G.cone(1.6, 2.4, 8), 46, y + 1.0, -42), C.tile); B.add(TG(G.cyl(0.08, 0.08, 3, 3), 46, y + 3.2, -42), C.gold);
  const [hx, , hz] = ctx.layout.home, hy = hl(hx, hz);
  B.add(TG(G.box(24, 3, 26), hx, hy + 1.5, hz), C.brick);
  B.add(TG(G.cyl(0.01, 9.5, 2.2, 4, true), hx, hy + 4.2, hz - 8.6, 0, Math.PI / 4, 0, 1.0, 1, 0.5), C.sroof);
  const br = Lay.bridge;
  B.add(TG(G.torus(4.1, 0.5, 4, 10, Math.PI), br.x, -1.6, br.z, 0, br.ry, 0), C.stone);
  const mesh = B.mesh(kit.mat.vc(0.9), false, false); mesh.name = 'han-far-massing';
  group.add(mesh);
  const pts = [], R = rnd(17);
  for (let x = -60; x < 64; x += 7) { const m = at(Lay.MP, Lay.sx(Lay.MP, x)); for (const sd of [-1, 1]) if (R() < 0.7) pts.push({ x: m.x - m.tz * sd * 6, z: m.z + m.tx * sd * 6, s: 1 }); }
  const band = kit.cover.createTrees({ kind: 'willow', far: true, points: pts, heightAt: hl, seed: 3 });
  group.add(band.mesh);
  return { group };
}
