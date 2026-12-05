// kit/human.js — people: menggu buildHuman generalised to the six cultures' costumes, plus a pose library.
// Exports:
//   buildPerson(id, {sex='m', variant=0, seg, scale=1, castShadow=true}) → { mesh: SkinnedMesh (1 draw call), B: bones, rig: Rig,
//                hands: {L, R} (Object3D attach points at the palms; add props there), height (m), costume (resolved spec) }
//   pose(B, name, t, {ph=0, amp=1, speed=1}) — names: idle, walk, run, sit, play, clap, cheer, carry, wave, dance, circle,
//                greetings: heart (right palm on chest), bow, gongshou (拱手), khata (both hands offering a scarf), hand-chest-bow
//   copyPose(fromB, toB)  copy every bone's local transform (cross-dissolve two rigs sharing one pose)
//   JOINTS, ANIMS, animJS(name), animGLSL(name)  — one anim spec drives both hero rigs (JS) and crowd.js (GLSL), so they match
//   buildBody(A, o)  low-level: emits every costume piece through A(bone, geo, role|'#hex', metal, pat, group, robeT) (crowd.js uses it)
//   LOW, SEG  device defaults (phone → seg 5 ≈ 1.4k tris, desktop → seg 10 ≈ 2.8k tris)
// Bind pose: character faces +z, y up, feet at y = 0, hips at 0.98·s. Left = +x. Rotations are bone-local XYZ eulers:
//   arm/thigh x− = swing forward, armL z+ / armR z− = raise sideways, elbow x− = bend, knee x+ = bend, spine/chest/neck/head x+ = bow/nod.
import * as THREE from 'three';
import { G, TG } from './geo.js';
import { Rig, SIDE_KEYS } from './rig.js';
import { rig as rigMat, PAT } from './mat.js';
import { resolveCostume } from './costumes.js';

export const LOW = typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560);
export const SEG = LOW ? 5 : 10;
export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR', 'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const SIDES = SIDE_KEYS;
export const ROBE = { top: 0.08, span: 0.94, r0: 0.152 }; // robe: hips-local y from top down span·len, radius r0 → flare

export function skeleton(R, girth = 1) {
  const sw = 0.2 * Math.sqrt(girth);
  R.bone('hips', null, 0, 0.98, 0); R.bone('spine', 'hips', 0, 0.1, 0); R.bone('chest', 'spine', 0, 0.2, 0);
  R.bone('neck', 'chest', 0, 0.2, 0); R.bone('head', 'neck', 0, 0.08, 0);
  for (const [k, sx] of SIDES) { R.bone('arm' + k, 'chest', sx * sw, 0.16, 0); R.bone('elbow' + k, 'arm' + k, 0, -0.29, 0); R.bone('hand' + k, 'elbow' + k, 0, -0.25, 0); }
  for (const [k, sx] of SIDES) { R.bone('thigh' + k, 'hips', sx * 0.095, -0.03, 0); R.bone('knee' + k, 'thigh' + k, 0, -0.45, 0); R.bone('foot' + k, 'knee' + k, 0, -0.42, 0); }
}

// ---------------------------------------------------------------- body + costume pieces
// A(bone, geo, role, metal=0, pat=0, group='body', robeT=null)  role = costume role name or a fixed '#hex'
// o: { seg, girth, has(piece)→bool, pat:{role:id}, len, flare, crowd:boolean }
export function buildBody(A, o) {
  const seg = o.seg, g = o.girth ?? 1, hs = Math.max(4, seg >> 1), has = o.has, P = (role) => (o.pat && o.pat[role]) || 0;
  const crowd = !!o.crowd, s6 = Math.max(5, seg - 2);
  // head & face
  A('head', TG(G.sph(0.1, seg + 2), 0, 0.1, -0.005, 0, 0, 0, 0.92, 1.08, 1.02), 'skin');
  A('head', TG(G.sph(0.075, seg), 0, 0.036, 0.024, 0, 0, 0, 0.97, 0.85, 1), 'skin');
  A('head', TG(G.sph(0.02, 5), 0, 0.084, 0.1, 0.3, 0, 0, 0.75, 1.45, 1), 'skin');
  const lite = crowd && seg <= 5; // crowd at phone seg: skip face micro-detail (unreadable at crowd distance)
  const sf = lite ? 4 : s6, rs = lite ? 3 : 4; // lite crowd: 4-sided feet, robe one facet leaner (≈ −70 tris/person)
  for (const [, sx] of SIDES) {
    A('head', lite ? TG(G.box(0.024, 0.011, 0.01), sx * 0.034, 0.112, 0.094) : TG(G.sph(0.013, 5), sx * 0.034, 0.112, 0.089, 0, 0, 0, 1.3, 0.5, 0.55), '#120d0b');
    A('head', TG(G.box(0.038, 0.008, 0.012), sx * 0.036, 0.131, 0.092, 0, 0, sx * -0.14), 'hair');
    if (!lite) A('head', TG(G.sph(0.024, 5), sx * 0.094, 0.098, 0, 0, 0, 0, 0.42, 1, 0.75), 'skin');
    if (!crowd) A('head', TG(G.sph(0.022, 5), sx * 0.05, 0.07, 0.078, 0, 0, 0, 1.0, 0.75, 0.6), 'skin');
  }
  if (!lite) A('head', TG(G.box(0.034, 0.006, 0.006), 0, 0.048, 0.096), '#7a3b2c');
  A('head', TG(new THREE.SphereGeometry(0.107, seg + 2, hs, 0, Math.PI * 2, 0, 1.32), 0, 0.105, -0.012, -0.45, 0, 0, 0.93, 1.07, 1.04), 'hair');
  A('neck', TG(G.cyl(0.047 * Math.sqrt(g), 0.053 * Math.sqrt(g), 0.15, seg), 0, 0.03, 0), 'skin');
  if (has('mustache')) A('head', TG(G.box(0.052, 0.01, 0.012), 0, 0.06, 0.098), 'hair', 0, 0, 'mustache');
  if (has('beard')) A('head', TG(G.sph(0.05, s6), 0, 0.025, 0.06, 0.3, 0, 0, 0.95, 0.75, 0.7), 'hair', 0, 0, 'beard');
  if (has('earrings')) for (const [, sx] of SIDES) A('head', TG(G.sph(0.011, 4), sx * 0.096, 0.062, 0.005), 'accent', 1, 0, 'earrings');

  // torso
  const prof = [[0, -0.13], [0.15, -0.13], [0.158, -0.03], [0.168, 0.06], [0.163, 0.13], [0.135, 0.18], [0.075, 0.205], [0, 0.21]];
  const RX = 1.06 * g, RZ = 0.8 * g;
  const rAt = (y) => { for (let i = 2; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  const surf = (th, y, k = 1.04) => [-Math.sin(th) * rAt(y) * RX * k, y, Math.cos(th) * rAt(y) * RZ * k];
  A('chest', TG(G.lathe(prof, seg + 2), 0, 0, 0, 0, 0, 0, RX, 1, RZ), 'top', 0, P('top'));
  A('spine', TG(G.lathe([[0, -0.14], [0.142, -0.14], [0.148, 0.0], [0.152, 0.12], [0, 0.2]], seg + 2), 0, 0, 0, 0, 0, 0, 1.08 * g, 1, 0.86 * g), 'top', 0, P('top'));
  A('hips', TG(G.lathe([[0, -0.1], [0.15, -0.09], [0.16, 0.02], [0, 0.1]], seg), 0, 0, 0, 0, 0, 0, 1.15 * g, 1, 0.9 * g), 'legs');
  const tube = (pts, r, role, group, k = 1.04) => A('chest', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([th, y]) => new THREE.Vector3(...surf(th, y, k)))), crowd ? 6 : 12, r, 4), role, 0, 0, group);
  if (has('wrap')) { // right-closing cross collar (交领右衽 / deel / chuba / 大襟)
    tube([[-0.5, 0.2], [0, 0.17], [0.45, 0.13], [0.9, 0.08], [1.3, 0.02], [1.6, -0.06], [1.72, -0.12]], 0.016, 'trim', 'wrap');
    A('chest', TG(G.cyl(0.064, 0.072, 0.05, seg, true), 0, 0.222, 0.006), 'trim', 0, 0, 'wrap');
  }
  if (has('round')) A('chest', TG(G.cyl(0.062, 0.07, 0.045, seg, true), 0, 0.222, 0.006), 'trim', 0, 0, 'round');
  if (has('openFront')) { // chapan: open front showing the white shirt
    A('chest', TG(G.box(0.1, 0.26, 0.01), 0, 0.07, 0.133 * g, -0.12, 0, 0, 1, 1, 1), 'shirt', 0, 0, 'openFront');
    for (const sx of [1, -1]) tube([[sx * 0.35, 0.205], [sx * 0.28, 0.12], [sx * 0.22, 0.0], [sx * 0.2, -0.12]], 0.012, 'trim', 'openFront', 1.06);
    A('chest', TG(G.cyl(0.062, 0.068, 0.04, seg, true), 0, 0.222, 0.006), 'shirt', 0, 0, 'openFront');
  }
  for (const k of ['vest', 'magua']) if (has(k)) {
    const lo = k === 'magua' ? -0.13 : -0.11;
    const gap = k === 'vest' ? 0.42 : 0.12;
    A('chest', TG(G.lathe(prof.filter(([, y]) => y > lo && y < 0.2).map(([r, y]) => [r * 1.07, y]), seg + 2, gap, Math.PI * 2 - gap * 2), 0, 0, 0, 0, 0, 0, RX, 1, RZ), 'over', 0, P('over'), k);
    if (k === 'vest') {
      A('spine', TG(G.lathe([[0.158, -0.1], [0.162, 0.0], [0.164, 0.1], [0.162, 0.21]], seg + 2, gap * 0.8, Math.PI * 2 - gap * 1.6), 0, 0, 0, 0, 0, 0, 1.08 * g, 1, 0.86 * g), 'over', 0, P('over'), k);
      for (const y of [0.0, 0.08, 0.16]) A('chest', TG(G.sph(0.009, 4), ...surf(0.0, y, 1.1)), '#f2efe6', 0, 0, k);
    }
    if (k === 'magua') {
      A('spine', TG(G.cyl(0.162, 0.158, 0.12, seg + 2, true), 0, 0.12, 0, 0, 0, 0, 1.08 * g, 1, 0.86 * g), 'over', 0, 0, k);
      for (const [kk] of SIDES) A('arm' + kk, G.lathe([[0.065, -0.2], [0.068, -0.1], [0.07, 0.0], [0, 0.07]], seg), 'over', 0, 0, k);
      A('chest', TG(G.cyl(0.066, 0.074, 0.03, seg, true), 0, 0.215, 0.006), 'trim', 0, 0, k);
    }
  }
  if (has('necklace')) {
    const n = crowd ? 7 : 12, cols = ['#E0583A', '#2FA4B5', '#E8A33D'];
    for (let i = 0; i < n; i++) { const a = -1.1 + (i / (n - 1)) * 2.2; A('chest', TG(G.sph(0.016, 4), Math.sin(a) * 0.1 * g, 0.2 - Math.cos(a) * 0.035, Math.cos(a) * 0.1 * g), cols[i % 3], 0, 0, 'necklace'); }
  }
  if (has('sash')) {
    A('spine', TG(G.cyl(0.154, 0.154, 0.09, seg + 2, true), 0, -0.07, 0, 0, 0, 0, 1.1 * g, 1, 0.9 * g), 'sash', 0, 0, 'sash');
    A('spine', TG(G.box(0.05, 0.22, 0.016), 0.155 * g, -0.18, 0.07, 0, 0, 0.12), 'sash', 0, 0, 'sash');
  }
  // robe (hips) — crowd builds it at full length with robeT so the shader can shorten it per instance
  if (has('robe') || has('apron')) {
    const len = crowd ? 1 : o.len, flare = crowd ? 0.24 : o.flare, ts = [0, 0.2, 0.42, 0.66, 1];
    const r = (t) => ROBE.r0 + (flare - ROBE.r0) * t, y = (t) => ROBE.top - ROBE.span * t;
    const rows = ts.map((t) => t * len);
    if (has('robe')) {
      const geo = G.lathe(rows.map((t) => [r(t), y(t)]).reverse(), seg + rs);
      TG(geo, 0, 0, 0, 0, 0, 0, 1.15 * g, 1, 0.95 * g);
      A('hips', geo, 'robe', 0, P('robe'), 'robe', (yy) => (ROBE.top - yy) / ROBE.span);
      const hem = G.cyl(r(len) + 0.004, r(len) + 0.002, 0.05, seg + rs, true);
      TG(hem, 0, y(len) + 0.025, 0, 0, 0, 0, 1.15 * g, 1, 0.95 * g);
      A('hips', hem, 'trim', 0, 0, 'robe', () => (crowd ? 1 : len));
    }
    if (has('apron')) {
      const ap = new THREE.CylinderGeometry(1, 1, 1, 5, 4, true, -0.75, 1.5);
      const p = ap.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = (0.5 - p.getY(i)) * len * 0.97 + 0.02; const rr = r(t) + 0.012; p.setXYZ(i, p.getX(i) * rr * 1.15 * g, y(t), p.getZ(i) * rr * 0.95 * g); }
      ap.computeVertexNormals();
      A('hips', ap, 'over', 0, PAT.PANGDEN, 'apron', (yy) => (ROBE.top - yy) / ROBE.span);
    }
  }
  // arms
  for (const [k, sx] of SIDES) {
    A('arm' + k, TG(G.sph(0.066, seg), 0, -0.015, 0), 'sleeve', 0, P('sleeve'));
    A('arm' + k, G.lathe([[0, -0.31], [0.05, -0.3], [0.055, -0.16], [0.06, -0.03], [0, 0.03]], seg), 'sleeve', 0, P('sleeve'));
    A('elbow' + k, G.lathe([[0, -0.25], [0.042, -0.24], [0.048, -0.12], [0.052, 0], [0, 0.03]], seg), 'sleeve', 0, P('sleeve'));
    A('elbow' + k, TG(G.cyl(0.056, 0.052, 0.04, seg, true), 0, -0.225, 0), 'trim');
    A('hand' + k, TG(G.sph(1, seg), 0, -0.072, 0.004, 0, 0, 0, 0.04, 0.08, 0.03), 'skin');
    if (!lite) A('hand' + k, TG(G.sph(1, 5), sx * -0.004, -0.045, 0.03, -0.5, 0, 0, 0.015, 0.034, 0.015), 'skin'); // thumb (sub-pixel in crowds)
    if (has('sleevesBroad')) { // wide hanging sleeves (hanfu)
      A('elbow' + k, TG(G.lathe([[0.15, -0.3], [0.15, -0.22], [0.12, -0.08], [0.07, 0.04]], seg + 2), 0, 0, -0.04, 0, 0, 0, 0.75, 1, 1.15), 'sleeve', 0, P('sleeve'), 'sleevesBroad');
      A('elbow' + k, TG(G.cyl(0.152, 0.152, 0.035, seg + 2, true), 0, -0.29, -0.04, 0, 0, 0, 0.75, 1, 1.15), 'trim', 0, 0, 'sleevesBroad');
    }
    if (has('sleevesLong')) A('elbow' + k, TG(G.cyl(0.06, 0.056, 0.17, seg, true), 0, -0.31, 0), 'trim', 0, 0, 'sleevesLong');
    if (has('cuffHoof')) A('hand' + k, TG(new THREE.CylinderGeometry(0.06, 0.075, 0.1, seg, 1, true, sx > 0 ? -0.3 : Math.PI - 0.3, Math.PI + 0.6), 0, -0.04, 0), 'trim', 0, 0, 'cuffHoof');
  }
  // legs
  for (const [k, sx] of SIDES) {
    A('thigh' + k, G.lathe([[0, -0.47], [0.07, -0.45], [0.08, -0.2], [0.088, 0.02], [0, 0.07]], seg), 'legs');
    if (has('boots')) {
      A('knee' + k, G.lathe([[0.052, -0.42], [0.056, -0.3], [0.062, -0.12], [0.068, 0.0], [0.069, 0.02]], seg), 'boots', 0, 0, 'boots');
      A('knee' + k, TG(G.cyl(0.072, 0.07, 0.035, seg, true), 0, 0.005, 0), 'accent', 0, 0, 'boots');
    }
    if (has('shoes') || has('platform')) A('knee' + k, G.lathe([[0.048, -0.42], [0.052, -0.3], [0.058, -0.12], [0.064, 0.0], [0.066, 0.02]], seg), 'legs', 0, 0, has('platform') && !crowd ? 'platform' : 'shoes');
    A('foot' + k, TG(G.cyl(0.054, 0.056, 0.09, sf), 0, -0.025, 0), 'boots');
    A('foot' + k, TG(G.sph(1, sf), 0, -0.04, 0.055, 0, 0, 0, 0.054, 0.045, 0.12), 'boots');
    if (has('platform')) A('foot' + k, TG(G.cyl(0.03, 0.045, 0.05, s6), 0, -0.065, 0.03, 0, 0, 0, 1, 1, 1.4), '#f2eee6', 0, 0, 'platform');
    else A('foot' + k, TG(G.box(0.095, 0.02, 0.24), 0, -0.07, 0.05), '#17100b', 0, 0, crowd ? 'sole' : 'body');
  }
  // hair pieces
  if (has('braids')) for (const sx of [1, -1]) A('chest', G.rod([sx * 0.045, 0.37, -0.085], [sx * 0.07, -0.12, -0.15], 0.02, 0.011, s6), 'hair', 0, 0, 'braids');
  if (has('tibBraids')) {
    const n = crowd ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * 0.14;
      A('chest', G.rod([x, 0.37, -0.09], [x * 1.5, -0.05, -0.16], 0.012, 0.008, 4), 'hair', 0, 0, 'tibBraids');
      A('chest', TG(G.sph(0.017, 4), x * 1.2, 0.17, -0.125), i % 2 ? '#2FA4B5' : '#E0583A', 0, 0, 'tibBraids');
    }
  }
  if (has('bun')) {
    A('head', TG(G.sph(0.052, s6), 0, 0.2, -0.075, 0, 0, 0, 1.1, 0.85, 1), 'hair', 0, 0, 'bun');
    A('head', G.rod([-0.09, 0.2, -0.06], [0.08, 0.23, -0.08], 0.005, 0.004, 4), 'accent', 1, 0, 'bun');
  }
  // hats
  if (has('doppa')) { // four-cornered: square base, rounded top
    A('head', TG(G.lathe([[0.112, 0.145], [0.116, 0.2], [0.1, 0.235], [0.05, 0.255], [0, 0.26]], 4), 0, 0, -0.008, 0, Math.PI / 4, 0, 1.1, 1, 1.1), 'hat', 0, P('hat'), 'doppa');
    A('head', TG(G.cyl(0.126, 0.124, 0.012, 4, true), 0, 0.15, -0.008, 0, Math.PI / 4, 0), '#f2eee4', 0, 0, 'doppa');
  }
  if (has('coneHat')) {
    A('head', TG(G.cyl(0.13, 0.112, 0.06, seg + 2, true), 0, 0.175, -0.005), 'hatTrim', 0, 0, 'coneHat');
    A('head', TG(G.lathe([[0.108, 0.15], [0.107, 0.2], [0.088, 0.26], [0.05, 0.305], [0, 0.325]], seg + 2), 0, 0, -0.005), 'hat', 0, 0, 'coneHat');
    A('head', TG(G.sph(0.02, 5), 0, 0.34, -0.005), '#D9A441', 1, 0, 'coneHat');
    for (const [, sx] of SIDES) A('head', TG(G.box(0.026, 0.28, 0.006), sx * 0.025, 0.05, -0.122, 0.16, 0, sx * 0.05), 'accent', 0, 0, 'coneHat');
  }
  if (has('furHat')) {
    A('head', TG(new THREE.TorusGeometry(0.104, 0.036, 5, seg + 2), 0, 0.165, -0.005, Math.PI / 2, 0, 0), 'hatTrim', 0, 0, 'furHat');
    A('head', TG(new THREE.SphereGeometry(0.1, seg + 2, hs, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.17, -0.005, 0, 0, 0, 1, 0.9, 1), 'hat', 0, 0, 'furHat');
    A('head', TG(G.sph(0.018, 5), 0, 0.27, -0.005), '#D9A441', 1, 0, 'furHat');
  }
  if (has('scarf')) { // headscarf tied at the nape
    A('head', TG(new THREE.SphereGeometry(0.114, seg + 2, hs, 0, Math.PI * 2, 0, 1.45), 0, 0.105, -0.014, -0.5, 0, 0, 0.95, 1.08, 1.06), 'hat', 0, 0, 'scarf');
    A('head', TG(G.sph(0.03, 5), 0, 0.04, -0.1), 'hat', 0, 0, 'scarf');
    A('head', TG(G.box(0.05, 0.12, 0.012), 0.01, -0.03, -0.11, 0.25, 0, 0.15), 'hat', 0, 0, 'scarf');
  }
  if (has('gaitou')) { // 盖头: covers hair, ears, neck, chest; face open
    A('head', TG(new THREE.SphereGeometry(0.118, seg + 2, hs + 1, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, 2.3), 0, 0.1, -0.006, 0, 0, 0, 0.95, 1.1, 1.05), 'hat', 0, 0, 'gaitou');
    A('head', TG(new THREE.SphereGeometry(0.119, seg + 2, 3, 0, Math.PI * 2, 0, 0.75), 0, 0.1, -0.006, 0, 0, 0, 0.95, 1.1, 1.05), 'hat', 0, 0, 'gaitou');
    A('chest', TG(G.lathe([[0.205, 0.04], [0.2, 0.12], [0.15, 0.2], [0.09, 0.27], [0.075, 0.35]], seg + 2), 0, 0, 0, 0, 0, 0, RX, 1, RZ * 1.05), 'hatTrim', 0, 0, 'gaitou');
  }
  if (has('whiteCap')) { // brimless round cap hugging the head
    A('head', TG(G.cyl(0.104, 0.108, 0.075, seg + 2, true), 0, 0.185, -0.01), 'hat', 0, 0, 'whiteCap');
    A('head', TG(G.cyl(0.104, 0.104, 0.004, seg + 2), 0, 0.223, -0.01), 'hat', 0, 0, 'whiteCap');
  }
  if (has('tibHat')) { // fur brim + brocade crown
    A('head', TG(G.lathe([[0.1, 0.15], [0.115, 0.2], [0.1, 0.27], [0.06, 0.3], [0, 0.305]], seg + 2), 0, 0, -0.01), 'hat', 0.4, 0, 'tibHat');
    A('head', TG(G.lathe([[0.11, 0.14], [0.15, 0.17], [0.15, 0.23], [0.125, 0.235], [0.112, 0.2]], seg + 2), 0, 0, -0.01, 0.08, 0, 0), 'hatTrim', 0, 0, 'tibHat');
  }
  if (has('manHat')) { // 暖帽: upturned black fur brim, dome, red tassel on top
    A('head', TG(G.lathe([[0.108, 0.14], [0.15, 0.16], [0.145, 0.215], [0.12, 0.21], [0.11, 0.18]], seg + 2), 0, 0, -0.008), 'hatTrim', 0, 0, 'manHat');
    A('head', TG(new THREE.SphereGeometry(0.11, seg + 2, hs, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.17, -0.008, 0, 0, 0, 1, 0.75, 1), 'hat', 0, 0, 'manHat');
    A('head', TG(G.cone(0.1, 0.07, seg + 2), 0, 0.255, -0.008, Math.PI, 0, 0), 'accent', 0, 0, 'manHat');
    A('head', TG(G.sph(0.018, 5), 0, 0.29, -0.008), '#D9A441', 1, 0, 'manHat');
  }
  if (has('qitou')) { // 旗头 / 大拉翅: flat black fan-shaped board with flowers
    A('head', TG(G.cyl(0.09, 0.105, 0.1, seg, true), 0, 0.2, -0.03, -0.15, 0, 0), 'hat', 0, 0, 'qitou');
    A('head', TG(G.box(0.34, 0.15, 0.025), 0, 0.31, -0.05, -0.18, 0, 0), 'hat', 0, 0, 'qitou');
    for (const sx of [1, -1]) {
      A('head', TG(G.sph(0.03, 5), sx * 0.11, 0.27, 0.0), 'accent', 0, 0, 'qitou');
      A('head', TG(G.sph(0.022, 4), sx * 0.06, 0.25, 0.02), '#f0d0dc', 0, 0, 'qitou');
    }
    A('head', G.rod([0.14, 0.25, -0.02], [0.15, 0.08, -0.02], 0.008, 0.004, 4), 'accent', 0, 0, 'qitou');
  }
  if (has('hanCap')) { // top-knot with a small crown
    A('head', TG(G.sph(0.045, s6), 0, 0.21, -0.03, 0, 0, 0, 1, 0.9, 1.1), 'hair', 0, 0, 'hanCap');
    A('head', TG(G.cyl(0.04, 0.05, 0.055, s6, true), 0, 0.235, -0.03), 'hat', 0, 0, 'hanCap');
    A('head', G.rod([-0.07, 0.24, -0.03], [0.07, 0.24, -0.03], 0.005, 0.005, 4), 'accent', 1, 0, 'hanCap');
  }
}

// ---------------------------------------------------------------- hero rigs
export function buildPerson(id, o = {}) {
  const sex = o.sex === 'f' ? 'f' : 'm', C = resolveCostume(id, sex, o.variant || 0);
  const s = (o.scale ?? 1) * C.s, R = new Rig(s), seg = o.seg ?? SEG, pieces = new Set(C.pieces);
  skeleton(R, C.girth);
  buildBody((bone, geo, role, metal = 0, pat = 0) => R.add(bone, geo, role[0] === '#' ? role : C.colors[role], metal, pat),
    { seg, girth: C.girth, has: (p) => pieces.has(p), pat: C.pat, len: C.len, flare: C.flare });
  const mesh = R.skinned(rigMat(), 1.4 * s);
  mesh.castShadow = o.castShadow ?? true;
  const hands = {};
  for (const [k, sx] of SIDES) { const h = new THREE.Object3D(); h.position.set(sx * -0.004, -0.085 * s, 0.035 * s); R.B['hand' + k].add(h); hands[k] = h; }
  pose(R.B, 'idle', 0);
  return { mesh, B: R.B, rig: R, hands, height: 1.78 * s, costume: C };
}

export function copyPose(a, b) {
  for (const k of Object.keys(a)) if (b[k]) { b[k].position.copy(a[k].position); b[k].quaternion.copy(a[k].quaternion); }
}

// ---------------------------------------------------------------- anim spec (shared JS + GLSL)
// Each anim: { v: [[name, expr], ...] locals, hips: [x,y,z] offset exprs, <joint>: [ex, ey, ez] exprs }. Unlisted joints → REST.
// Expressions use t (s, already × speed + phase), amp, and: sin cos abs min max clamp mix smoothstep fract PI TAU.
// Integer literals are allowed (converted to floats for GLSL).
const REST = { armL: ['0', '0', '0.1'], armR: ['0', '0', '-0.1'] };
export const ANIMS = {
  idle: {
    v: [['b', 'sin(t*1.7)'], ['w', 'sin(t*0.45)']],
    hips: ['0.012*w*amp', '0.004*b', '0'], spine: ['0.01*b*amp', '0', '0.012*w*amp'], chest: ['0.015*b*amp', '0', '0'],
    head: ['0.03*sin(t*0.37)*amp', '0.22*sin(t*0.23)*amp', '0'], neck: ['0', '0.1*sin(t*0.23)*amp', '0'],
    armL: ['0.04*w*amp', '0', '0.11+0.01*b'], armR: ['-0.04*w*amp', '0', '-0.11-0.01*b'], elbowL: ['-0.12', '0', '0'], elbowR: ['-0.12', '0', '0'],
    thighL: ['0', '0', '0.02*w*amp'], thighR: ['0', '0', '0.02*w*amp'],
  },
  walk: {
    v: [['w', 't*TAU*0.95'], ['s', 'sin(w)'], ['c', 'cos(w)']],
    // weight shifts over the stance leg (hips x), pelvis drops on the swing side (hipsR z) and the spine/head counter it
    hips: ['-0.017*c*amp', '0.025*abs(c)*amp-0.012*amp', '0'], hipsR: ['0', '0.09*s*amp', '-0.04*c*amp'],
    spine: ['0.03*amp', '-0.07*s*amp', '0.03*c*amp'], chest: ['0', '-0.04*s*amp', '0.012*c*amp'], head: ['-0.02', '0.06*s*amp', '-0.006*c*amp'],
    thighL: ['-0.42*s*amp', '0', '0'], thighR: ['0.42*s*amp', '0', '0'],
    kneeL: ['(0.08+0.62*max(0.0,c))*amp', '0', '0'], kneeR: ['(0.08+0.62*max(0.0,-c))*amp', '0', '0'],
    footL: ['(-0.15*max(0.0,c)+0.12*s)*amp', '0', '0'], footR: ['(-0.15*max(0.0,-c)-0.12*s)*amp', '0', '0'],
    armL: ['(0.34*s-0.05)*amp', '0', '0.1'], armR: ['(-0.34*s-0.05)*amp', '0', '-0.1'], elbowL: ['-0.25-0.2*max(0.0,-s)*amp', '0', '0'], elbowR: ['-0.25-0.2*max(0.0,s)*amp', '0', '0'],
  },
  run: {
    v: [['w', 't*TAU*1.45'], ['s', 'sin(w)'], ['c', 'cos(w)']],
    hips: ['0', '(0.05*abs(c)-0.06)*amp', '0'], hipsR: ['0', '0.12*s*amp', '0'],
    spine: ['0.2*amp', '-0.12*s*amp', '0'], chest: ['0.05', '-0.08*s*amp', '0'], head: ['-0.18*amp', '0.06*s*amp', '0'],
    thighL: ['(-0.75*s-0.15)*amp', '0', '0'], thighR: ['(0.75*s-0.15)*amp', '0', '0'],
    kneeL: ['(0.25+1.25*max(0.0,c))*amp', '0', '0'], kneeR: ['(0.25+1.25*max(0.0,-c))*amp', '0', '0'],
    footL: ['0.2*s*amp', '0', '0'], footR: ['-0.2*s*amp', '0', '0'],
    armL: ['0.7*s*amp', '0', '0.15'], armR: ['-0.7*s*amp', '0', '-0.15'], elbowL: ['-1.35', '0', '0'], elbowR: ['-1.35', '0', '0'],
  },
  sit: { // on a low stool / bench (seat ≈ 0.48 m)
    v: [['b', 'sin(t*1.5)']],
    hips: ['0', '-0.5', '-0.05'], spine: ['0.08+0.01*b', '0', '0'], chest: ['0.04', '0', '0'], head: ['0.05+0.03*sin(t*0.4)*amp', '0.25*sin(t*0.21)*amp', '0'],
    thighL: ['-1.5', '0', '0.08'], thighR: ['-1.5', '0', '-0.08'], kneeL: ['1.45', '0', '0'], kneeR: ['1.45', '0', '0'], footL: ['0.05', '0', '0'], footR: ['0.05', '0', '0'],
    armL: ['-0.55', '0', '0.12'], armR: ['-0.55', '0', '-0.12'], elbowL: ['-0.75', '0', '0'], elbowR: ['-0.75', '0', '0'],
  },
  play: { // a plucked lute / drum held at the chest: left hand on the neck, right hand strumming
    v: [['k', 'sin(t*TAU*2.0)'], ['b', 'sin(t*TAU*0.5)']],
    hips: ['0', '0', '0'], spine: ['0.06', '0.05*b*amp', '0'], head: ['0.18', '0.25+0.06*b*amp', '0.06'],
    armL: ['-0.95', '-0.3', '0.55'], elbowL: ['-0.9', '0', '0'], handL: ['0', '0', '-0.2'],
    armR: ['-0.35', '0.55', '-0.15'], elbowR: ['-1.45+0.16*k*amp', '0', '0'], handR: ['0.25*k*amp', '0', '0'],
    thighL: ['0', '0', '0.03'], thighR: ['0', '0', '-0.03'], kneeL: ['0.12*max(0.0,b)*amp', '0', '0'],
  },
  clap: {
    v: [['c', '0.5+0.5*cos(t*TAU*2.0)'], ['b', 'abs(sin(t*TAU*1.0))']],
    hips: ['0', '-0.015*b*amp', '0'], spine: ['0.03', '0', '0'], head: ['-0.05', '0.12*sin(t*0.5)', '0'],
    armL: ['-0.75', '-0.35', '-0.05+0.3*c*amp'], armR: ['-0.75', '0.35', '0.05-0.3*c*amp'], elbowL: ['-1.25', '0', '0'], elbowR: ['-1.25', '0', '0'],
    kneeL: ['0.08*b*amp', '0', '0'], kneeR: ['0.08*b*amp', '0', '0'],
  },
  cheer: {
    v: [['c', 'sin(t*TAU*1.6)'], ['b', 'abs(sin(t*TAU*0.8))']],
    hips: ['0', '0.05*b*amp', '0'], spine: ['-0.08', '0', '0'], head: ['-0.25', '0', '0'],
    armL: ['-2.7-0.15*c*amp', '0', '0.35'], armR: ['-2.7+0.15*c*amp', '0', '-0.35'], elbowL: ['-0.35-0.25*c*amp', '0', '0'], elbowR: ['-0.35+0.25*c*amp', '0', '0'],
  },
  carry: { // walking with both hands holding something in front (amp 0 → stands holding)
    v: [['w', 't*TAU*0.85'], ['s', 'sin(w)'], ['c', 'cos(w)']],
    hips: ['0', '(0.02*abs(c)-0.01)*amp', '0'], hipsR: ['0', '0.06*s*amp', '0'], spine: ['-0.04', '-0.05*s*amp', '0'],
    thighL: ['-0.36*s*amp', '0', '0'], thighR: ['0.36*s*amp', '0', '0'],
    kneeL: ['(0.06+0.55*max(0.0,c))*amp', '0', '0'], kneeR: ['(0.06+0.55*max(0.0,-c))*amp', '0', '0'],
    armL: ['-0.5', '-0.3', '0.0'], armR: ['-0.5', '0.3', '0.0'], elbowL: ['-1.1', '0', '0'], elbowR: ['-1.1', '0', '0'],
  },
  wave: {
    v: [['k', 'sin(t*TAU*1.6)']],
    spine: ['0', '-0.08', '0'], head: ['-0.04', '-0.1', '0'],
    armR: ['-0.25', '0', '-2.5'], elbowR: ['-0.55+0.35*k*amp', '0', '0'], armL: ['0', '0', '0.12'], elbowL: ['-0.15', '0', '0'],
  },
  heart: { // right palm on the chest, slight bow (Uyghur / Hui greeting)
    v: [['k', 'smoothstep(0.0,0.6,t)'], ['b', 'sin(t*1.7)']],
    spine: ['0.1*k', '0', '0'], chest: ['0.06*k+0.01*b', '0', '0'], neck: ['0.08*k', '0', '0'], head: ['0.12*k', '0', '0'],
    armR: ['-0.42*k', '0.75*k', '-0.12+0.02*k'], elbowR: ['-0.12-1.85*k', '0', '0'], handR: ['0', '0', '0.35*k'],
    armL: ['0', '0', '0.11'], elbowL: ['-0.12', '0', '0'],
  },
  bow: {
    loop: 4,
    v: [['k', 'smoothstep(0.0,0.7,t)*(1.0-smoothstep(2.2,3.0,t))']],
    spine: ['0.3*k', '0', '0'], chest: ['0.2*k', '0', '0'], neck: ['0.12*k', '0', '0'], head: ['0.15*k', '0', '0'],
    hips: ['0', '-0.01*k', '-0.04*k'],
    armL: ['-0.25*k', '0', '0.08'], armR: ['-0.25*k', '0', '-0.08'], elbowL: ['-0.2', '0', '0'], elbowR: ['-0.2', '0', '0'],
  },
  'hand-chest-bow': {
    loop: 4,
    v: [['k', 'smoothstep(0.0,0.6,t)'], ['d', 'smoothstep(0.5,1.2,t)*(1.0-smoothstep(2.2,2.9,t))']],
    spine: ['0.08*k+0.22*d', '0', '0'], chest: ['0.06*k+0.12*d', '0', '0'], neck: ['0.08*k', '0', '0'], head: ['0.12*k+0.1*d', '0', '0'],
    armR: ['-0.42*k', '0.75*k', '-0.12+0.02*k'], elbowR: ['-0.12-1.85*k', '0', '0'], handR: ['0', '0', '0.35*k'],
    armL: ['-0.1*d', '0', '0.1'], elbowL: ['-0.15', '0', '0'],
  },
  gongshou: { // 拱手: left hand wraps the right fist in front of the chest, small up-down
    v: [['k', 'smoothstep(0.0,0.6,t)'], ['u', 'sin(t*TAU*1.2)*smoothstep(0.6,1.0,t)']],
    spine: ['0.06*k+0.02*u', '0', '0'], head: ['0.1*k', '0', '0'],
    armL: ['(-0.62-0.06*u)*k', '-0.6*k', '0.1-0.08*k'], armR: ['(-0.62-0.06*u)*k', '0.6*k', '-0.1+0.08*k'],
    elbowL: ['-0.12-1.55*k', '0', '0'], elbowR: ['-0.12-1.55*k', '0', '0'],
  },
  khata: { // both hands forward at chest height, palms up, offering a white scarf, slight bow
    v: [['k', 'smoothstep(0.0,0.8,t)']],
    spine: ['0.16*k', '0', '0'], chest: ['0.06*k', '0', '0'], head: ['0.16*k', '0', '0'],
    armL: ['-0.85*k', '-0.12*k', '0.1'], armR: ['-0.85*k', '0.12*k', '-0.1'], elbowL: ['-0.12-0.5*k', '0', '0'], elbowR: ['-0.12-0.5*k', '0', '0'],
    handL: ['0', '-1.2*k', '0'], handR: ['0', '1.2*k', '0'],
  },
  dance: {
    v: [['w', 't*TAU*0.5'], ['s', 'sin(w)'], ['c', 'cos(w)'], ['b', 'abs(sin(w*2.0))']],
    hips: ['0.04*s*amp', '-0.03*b*amp', '0'], hipsR: ['0', '0.3*s*amp', '0'], spine: ['0', '-0.1*s*amp', '0.06*s*amp'], head: ['0', '-0.15*s*amp', '-0.08*s*amp'],
    armL: ['-0.3', '0', '0.6+0.9*(0.5+0.5*s)*amp'], armR: ['-0.3', '0', '-0.6-0.9*(0.5-0.5*s)*amp'], elbowL: ['-0.55', '0', '0'], elbowR: ['-0.55', '0', '0'],
    handL: ['0', '0', '0.4*c*amp'], handR: ['0', '0', '0.4*c*amp'],
    thighL: ['-0.25*max(0.0,s)*amp', '0', '0.06'], thighR: ['-0.25*max(0.0,-s)*amp', '0', '-0.06'], kneeL: ['0.1+0.4*max(0.0,s)*amp', '0', '0'], kneeR: ['0.1+0.4*max(0.0,-s)*amp', '0', '0'],
  },
  circle: { // ring dance: side-steps, arms out at shoulder height (linked), knees bounce on the beat
    v: [['w', 't*TAU*1.0'], ['s', 'sin(w)'], ['b', 'abs(sin(w))']],
    hips: ['0.05*s*amp', '-0.04*b*amp', '0'], spine: ['0.04', '0', '-0.04*s*amp'], head: ['0', '0.35', '0'],
    armL: ['-0.15', '0', '1.05+0.08*s*amp'], armR: ['-0.15', '0', '-1.05+0.08*s*amp'], elbowL: ['-0.35', '0', '0'], elbowR: ['-0.35', '0', '0'],
    thighL: ['0', '0', '(0.12+0.12*s)*amp'], thighR: ['0', '0', '(-0.12+0.12*s)*amp'], kneeL: ['0.25*b*amp', '0', '0'], kneeR: ['0.25*b*amp', '0', '0'],
  },
};

const MATHJS = 'const {sin,cos,abs,min,max,PI}=Math,TAU=PI*2,fract=(x)=>x-Math.floor(x),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k,smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};';
const jsCache = {};
/** compile an anim spec to fn(t, amp) → {hips:[3], hipsR:[3], e:{joint:[3]}} */
export function animJS(name) {
  if (jsCache[name]) return jsCache[name];
  const a = ANIMS[name] || ANIMS.idle;
  let body = MATHJS + (a.loop ? `t=((t%${a.loop})+${a.loop})%${a.loop};` : '') + (a.v || []).map(([n, e]) => `const ${n}=${e};`).join('');
  body += `return {hips:[${(a.hips || ['0', '0', '0']).join(',')}],hipsR:[${(a.hipsR || ['0', '0', '0']).join(',')}],e:{`;
  body += JOINTS.slice(1).map((j) => `${j}:[${(a[j] || REST[j] || ['0', '0', '0']).join(',')}]`).join(',') + '}};';
  return (jsCache[name] = new Function('t', 'amp', body));
}
const toF = (e) => e.replace(/(?<![\w.])(\d+)(?![\w.])/g, '$1.0');
/** GLSL source of `void anim_<name>(float t, float ph, float amp, inout Pose p)` for a built-in anim */
export function animGLSL(name) {
  const a = ANIMS[name], id = name.replace(/-/g, '_');
  let s = `void anim_${id}(float t, float ph, float amp, inout Pose p) {\n` + (a.loop ? `  t = mod(t, ${a.loop.toFixed(1)});\n` : '');
  for (const [n, e] of a.v || []) s += `  float ${n} = ${toF(e)};\n`;
  if (a.hips) s += `  p.hips = vec3(${a.hips.map(toF).join(', ')});\n`;
  if (a.hipsR) s += `  p.e[0] = vec3(${a.hipsR.map(toF).join(', ')});\n`;
  JOINTS.slice(1).forEach((j, i) => { const v = a[j] || REST[j]; if (v) s += `  p.e[${i + 1}] = vec3(${v.map(toF).join(', ')});\n`; });
  return s + '}\n';
}

/** pose a hero rig. t in seconds; o: {ph, amp, speed} (ph in seconds, like the crowd's phase) */
export function pose(B, name, t, o = {}) {
  const r = animJS(name)((t * (o.speed ?? 1)) + (o.ph || 0), o.amp ?? 1);
  const hs = B.spine.position.y / 0.1; // rig scale
  B.hips.position.set(r.hips[0] * hs, 0.98 * hs + r.hips[1] * hs, r.hips[2] * hs);
  B.hips.rotation.set(r.hipsR[0], r.hipsR[1], r.hipsR[2]);
  for (const j of JOINTS) if (j !== 'hips' && B[j]) { const e = r.e[j]; B[j].rotation.set(e[0], e[1], e[2]); }
}
