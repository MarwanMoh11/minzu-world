// kit/horse.js — rigged horses (ported from menggu-steppe horses.js) + a WALK gait, coat presets and buildPerson riders.
// Exports:
//   buildHorse({coat, mane, hoof, muzzle, sock, blanket, trim, saddle, stirrupY, seg, scale, castShadow}) → H = { mesh (SkinnedMesh), group, B, R, ... }
//   COATS: { bay, black, grey, chestnut, dun, white, palomino } → {coat, mane, sock?}   e.g. buildHorse({ ...COATS.grey })
//   poseHorse(H, ph, gait, t, amp=1, seed=0, strikes=null)  ph = stride phase (strides); gait = WALK | CANTER | GALLOP
//      (stride rates that look right: WALK ≈ 0.9/s, CANTER ≈ 1.6/s, GALLOP ≈ 2.1/s); strikes[] receives hoof-strike world positions
//   attachRider(H, P, y=0.47)  P = buildPerson(...) result (its mesh is added to H.group; hips re-parented to the horse body)
//   poseRider(H, P.B, {y, lean, stirrup:[x,z], rein:[x,y,z], right?, spine, look, twist, roll})
//   RIDE = { walk, canter, gallop } ready-made poseRider options
// Cost: horse 1 draw call (~1.6k tris seg 6 / 3k seg 10) + rider 1 call.
import * as THREE from 'three';
import { G, TG } from './geo.js';
import { Rig, ik2, setWorldQuat, SIDE_KEYS } from './rig.js';
import { rig as rigMat } from './mat.js';
import { SEG } from './human.js';

const TAU = Math.PI * 2;
const ND_ = new THREE.Vector3(Math.sin(0.72), Math.cos(0.72), 0); // neck axis (bind pose)
export const COATS = {
  bay: { coat: '#7a3f1d', mane: '#2a1a10' }, black: { coat: '#1d1a19', mane: '#0b0a0a', sock: '#e8e0d0' }, grey: { coat: '#d9d2c3', mane: '#bfb5a2' },
  chestnut: { coat: '#9a5a2a', mane: '#1c120c', sock: '#efe6d6' }, dun: { coat: '#c79a5b', mane: '#3a2616' }, white: { coat: '#ece7dc', mane: '#d8d0c0' },
  palomino: { coat: '#d4a65a', mane: '#f0e4c8' },
};
export const WALK = { off: { huL: 0.0, fuL: 0.25, huR: 0.5, fuR: 0.75 }, stance: 0.62, bob: 0.018, pitch: 0.015, amp: 0.55 };
export function buildHorse(o = {}) {
  const c = { coat: '#7a3f1d', mane: '#2a1a10', hoof: '#231a14', muzzle: null, sock: null, blanket: '#1F4E8C', trim: '#D9A441', saddle: '#8c2a1c', stirrupY: -0.14, ...o };
  const seg = o.seg ?? SEG, R = new Rig(o.scale ?? 1), A = (b, g, col, m) => R.add(b, g, col, m);
  const muzzle = c.muzzle || new THREE.Color(c.coat).multiplyScalar(0.55).getStyle();
  R.bone('root', null, 0, 0, 0); R.bone('body', 'root', 0, 1.02, 0);
  R.bone('neck', 'body', 0.5, 0.18, 0); R.bone('head', 'neck', 0.4, 0.45, 0);
  R.bone('maneA', 'neck', 0, 0, 0); R.bone('maneB', 'neck', 0, 0, 0);
  R.bone('tail0', 'body', -0.62, 0.2, 0); R.bone('tail1', 'tail0', -0.1, -0.12, 0); R.bone('tail2', 'tail1', -0.08, -0.22, 0);
  for (const [k, sz] of [['L', -1], ['R', 1]]) {
    R.bone('fu' + k, 'body', 0.4, -0.14, sz * 0.14); R.bone('fk' + k, 'fu' + k, 0, -0.4, 0); R.bone('ff' + k, 'fk' + k, 0, -0.3, 0);
    R.bone('hu' + k, 'body', -0.44, -0.06, sz * 0.14); R.bone('hk' + k, 'hu' + k, -0.1, -0.46, 0); R.bone('hf' + k, 'hk' + k, 0, -0.3, 0);
  }
  // barrel, hindquarters, shoulders, withers
  A('body', TG(G.lathe([[0, -0.66], [0.17, -0.63], [0.27, -0.5], [0.31, -0.3], [0.315, 0], [0.31, 0.22], [0.29, 0.4], [0.22, 0.55], [0, 0.62]], seg + 4), 0, 0, 0, 0, 0, -Math.PI / 2, 1, 1, 0.82), c.coat);
  A('body', TG(G.sph(0.29, seg + 2), -0.4, 0.06, 0, 0, 0, 0, 1.08, 1.02, 0.96), c.coat);
  A('body', TG(G.sph(0.26, seg + 2), 0.42, 0.03, 0, 0, 0, 0, 1.02, 1.1, 0.84), c.coat);
  A('body', TG(G.sph(0.12, seg), 0.3, 0.23, 0, 0, 0, 0, 1.7, 1, 0.75), c.coat);
  // neck + mane strands (two bones so they flutter)
  const nprof = [[0.21, -0.05], [0.19, 0.1], [0.15, 0.3], [0.12, 0.5], [0.11, 0.62], [0, 0.68]];
  A('neck', TG(G.lathe(nprof, seg + 2), 0, 0, 0, 0, 0, -0.72, 1.15, 1, 0.62), c.coat);
  const rN = (s) => { for (let i = 1; i < nprof.length; i++) if (s <= nprof[i][1]) return nprof[i - 1][0] + (nprof[i][0] - nprof[i - 1][0]) * (s - nprof[i - 1][1]) / (nprof[i][1] - nprof[i - 1][1]); return 0.1; };
  const back = new THREE.Vector3(-ND_.y, ND_.x, 0), m4 = new THREE.Matrix4();
  // mane: overlapping ribbons rooted on the crest, falling to the right and trailing back
  const NM = (seg <= 7 ? 7 : 14), side = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), wx = new THREE.Vector3(), wz = new THREE.Vector3();
  for (let i = 0; i < NM; i++) {
    const s = 0.03 + (i / (NM - 1)) * 0.6, len = 0.24 - i * 0.004 + (i % 3) * 0.025, w = (0.62 / NM) * 1.45;
    const g = new THREE.BoxGeometry(w, len, 0.008, 1, 2, 1);
    g.translate(0, len / 2, 0);
    const pz = g.attributes.position; // slight curl so the ribbon drapes over the crest
    for (let j = 0; j < pz.count; j++) { const v = pz.getY(j) / len; pz.setZ(j, pz.getZ(j) - 0.05 * v * v); pz.setX(j, pz.getX(j) * (1 - 0.45 * v)); }
    dir.copy(side).multiplyScalar(0.62).addScaledVector(back, 0.3 - 0.06 * (i % 2)).addScaledVector(ND_, -0.72).normalize();
    wx.copy(ND_).addScaledVector(dir, -ND_.dot(dir)).normalize(); wz.crossVectors(wx, dir);
    g.applyMatrix4(m4.makeBasis(wx, dir, wz));
    const P = ND_.clone().multiplyScalar(s).addScaledVector(back, rN(s) * 1.15 * 0.93);
    g.translate(P.x, P.y, P.z);
    A(i < NM / 2 ? 'maneA' : 'maneB', g, c.mane);
  }
  A('neck', TG(G.sph(0.06, seg), ...ND_.clone().multiplyScalar(0.33).addScaledVector(back, 0.15).toArray(), 0, 0, -0.72, 1.6, 0.7, 0.5), c.mane);
  // head
  const th = -2.306, dh = new THREE.Vector3(0.74, -0.67, 0), uh = new THREE.Vector3(0.67, 0.74, 0);
  const at = (a, b) => dh.clone().multiplyScalar(a).addScaledVector(uh, b);
  A('head', TG(G.lathe([[0, -0.05], [0.085, -0.02], [0.1, 0.07], [0.092, 0.18], [0.075, 0.32], [0.068, 0.42], [0.058, 0.5], [0, 0.535]], seg + 2), 0, 0, 0, 0, 0, th, 1.15, 1, 0.72), c.coat);
  A('head', TG(G.sph(0.095, seg), ...at(0.12, -0.045).toArray(), 0, 0, th, 1.1, 1, 0.75), c.coat);
  A('head', TG(G.sph(0.062, seg), ...at(0.46, 0).toArray(), 0, 0, th, 1.05, 0.9, 0.85), muzzle);
  for (const sz of [-1, 1]) {
    A('head', TG(G.sph(0.018, 6), ...at(0.12, 0.035).setZ(sz * 0.066).toArray()), '#0d0907');
    A('head', TG(G.cone(0.028, 0.11, 5), ...at(-0.02, 0.075).setZ(sz * 0.045).toArray(), sz * 0.15, 0, 0.5), c.coat);
    A('head', TG(G.sph(0.012, 5), ...at(0.5, 0.012).setZ(sz * 0.03).toArray()), '#0d0907');
  }
  A('head', TG(G.cyl(0.079, 0.079, 0.022, seg, true), ...at(0.36, 0).toArray(), 0, 0, th, 1.18, 1, 0.8), '#3a2418');
  A('head', TG(G.cyl(0.098, 0.098, 0.02, seg, true), ...at(0.05, 0.01).toArray(), 0, 0, th + 1.3, 1.1, 1, 0.8), c.blanket);
  A('head', TG(G.box(0.05, 0.14, 0.03), ...at(0.07, 0.085).toArray(), 0, 0, th), c.mane);
  A('head', TG(G.sph(0.025, 6), ...at(0.0, 0.11).toArray()), c.trim);
  // tail
  A('tail0', G.rod([0, 0, 0], [-0.1, -0.12, 0], 0.045, 0.04, seg), c.mane);
  A('tail1', TG(G.rod([0, 0, 0], [-0.08, -0.22, 0], 0.05, 0.075, seg), 0, 0, 0, 0, 0, 0, 1, 1, 0.7), c.mane);
  A('tail2', TG(G.rod([0, 0, 0], [-0.05, -0.3, 0], 0.075, 0.018, seg), 0, 0, 0, 0, 0, 0, 1, 1, 0.65), c.mane);
  // legs
  const ls = Math.max(5, seg - 2);
  for (const k of ['L', 'R']) {
    A('fu' + k, G.rod([0, 0.14, 0], [0, -0.4, 0], 0.09, 0.048, ls), c.coat);
    A('fk' + k, G.sph(0.05, ls), c.coat);
    A('fk' + k, G.rod([0, 0, 0], [0, -0.3, 0], 0.04, 0.034, ls), c.coat);
    A('hu' + k, TG(G.sph(0.15, seg), 0.02, -0.06, 0, 0, 0, 0, 1.12, 1.6, 0.78), c.coat);
    A('hu' + k, G.rod([0.0, -0.1, 0], [-0.1, -0.46, 0], 0.088, 0.05, ls), c.coat);
    A('hk' + k, G.sph(0.048, ls), c.coat);
    A('hk' + k, TG(G.sph(0.03, 5), -0.04, 0.02, 0), c.coat);
    A('hk' + k, G.rod([0, 0, 0], [0, -0.3, 0], 0.04, 0.034, ls), c.coat);
    for (const f of ['ff', 'hf']) {
      A(f + k, G.sph(0.045, ls), c.coat);
      A(f + k, G.rod([0, 0, 0], [0.04, -0.1, 0], 0.036, 0.042, ls), c.sock || c.coat);
      A(f + k, TG(G.cyl(0.047, 0.062, 0.08, ls), 0.045, -0.135, 0), c.hoof);
    }
  }
  // tack: blanket, saddle, stirrups
  const arc = (r, len, w) => TG(new THREE.CylinderGeometry(r, r, len, seg + 4, 1, true, -Math.PI / 2 - w, 2 * w), 0.05, 0, 0, 0, 0, -Math.PI / 2, 1, 1, 0.86);
  A('body', arc(0.333, 0.56, 1.2), c.trim);
  A('body', arc(0.337, 0.5, 1.1), c.blanket);
  A('body', TG(G.sph(0.15, seg), 0.04, 0.33, 0, 0, 0, 0, 1.4, 0.34, 1.0), c.saddle);
  A('body', TG(G.box(0.05, 0.12, 0.2), 0.21, 0.37, 0, 0, 0, -0.3), c.saddle);
  A('body', TG(G.box(0.05, 0.11, 0.22), -0.13, 0.37, 0, 0, 0, 0.35), c.saddle);
  A('body', TG(G.box(0.06, 0.02, 0.21), 0.235, 0.43, 0, 0, 0, -0.3), c.trim, 1);
  for (const sz of [-1, 1]) {
    A('body', G.rod([0.04, 0.3, sz * 0.27], [0.05, c.stirrupY + 0.02, sz * 0.31], 0.008, 0.008, 4), '#3a2418');
    A('body', TG(new THREE.TorusGeometry(0.04, 0.008, 4, 8), 0.05, c.stirrupY, sz * 0.31, Math.PI / 2, 0, 0), '#8a8580', 1);
  }
  const mesh = R.skinned(rigMat(), 1.9 * (o.scale ?? 1));
  mesh.boundingSphere.center.set(0, 1.1 * (o.scale ?? 1), 0);
  mesh.castShadow = o.castShadow ?? true;
  const group = new THREE.Group(); group.add(mesh);
  return { R, B: R.B, mesh, group, prev: {}, stirrupY: c.stirrupY, scale: o.scale ?? 1 };
}

export const GALLOP = { off: { huL: 0.0, huR: 0.12, fuL: 0.42, fuR: 0.52 }, stance: 0.3, bob: 0.05, pitch: 0.06, amp: 1 };
export const CANTER = { off: { huR: 0.0, huL: 0.28, fuR: 0.3, fuL: 0.56 }, stance: 0.4, bob: 0.035, pitch: 0.045, amp: 0.9 };
const HOOF = new THREE.Vector3();
// ph = stride phase (in strides). Returns list of hooves that just struck the ground (world positions in `out`).
export function poseHorse(H, ph, gait, t, amp = 1, seed = 0, strikes = null) {
  const B = H.B, f = ph - Math.floor(ph);
  amp *= gait.amp ?? 1;
  B.body.position.y = (1.0 + gait.bob * Math.cos(TAU * (f - 0.88)) * amp) * H.scale;
  B.body.rotation.z = gait.pitch * Math.sin(TAU * (f - 0.05)) * amp;
  B.neck.rotation.z = -0.05 - 0.12 * amp * Math.sin(TAU * (f - 0.35));
  B.head.rotation.set(0, 0.04 * Math.sin(t * 0.5 + seed), 0.07 * amp * Math.sin(TAU * (f - 0.5)) - 0.05);
  for (const key in gait.off) {
    const front = key[0] === 'f', k = key[2];
    const p = (f - gait.off[key] + 1) % 1, st = gait.stance;
    let a, k1 = 0, k2 = 0;
    if (p < st) { const s = p / st; a = (front ? 0.48 : 0.5) - s * (front ? 0.98 : 1.0); k2 = 0.3 * Math.sin(Math.PI * s); }
    else {
      const s = (p - st) / (1 - st), e = s * s * (3 - 2 * s), fo = Math.sin(Math.PI * Math.min(1, s * 1.2));
      a = (front ? -0.5 + 0.98 * e + 0.18 * Math.sin(Math.PI * s) : -0.5 + 1.0 * e);
      if (front) { k1 = -1.75 * fo; k2 = -0.9 * fo; } else { k1 = 1.2 * fo; k2 = -0.8 * fo; }
    }
    const pre = front ? 'f' : 'h';
    B[pre + 'u' + k].rotation.z = a * amp; B[pre + 'k' + k].rotation.z = k1 * amp; B[pre + 'f' + k].rotation.z = k2 * amp;
    if (strikes && H.prev[key] !== undefined && p < H.prev[key] && amp > 0.3) strikes.push(B[pre + 'f' + k].getWorldPosition(HOOF).clone());
    H.prev[key] = p;
  }
  B.tail0.rotation.z = -0.55 * amp + 0.1 * Math.sin(TAU * f) * amp;
  B.tail1.rotation.set(0.12 * Math.sin(t * 5.3 + seed), 0, -0.25 * amp + 0.2 * Math.sin(TAU * f - 1.2));
  B.tail2.rotation.set(0.2 * Math.sin(t * 6.1 + seed + 1), 0, -0.15 * amp + 0.28 * Math.sin(TAU * f - 2.2));
  B.maneA.quaternion.setFromAxisAngle(ND_, (0.15 + 0.22 * Math.sin(t * 8.5 + seed)) * amp);
  B.maneB.quaternion.setFromAxisAngle(ND_, (0.2 + 0.25 * Math.sin(t * 8.5 + seed - 1.4)) * amp);
}

export function attachRider(H, P, y = 0.47) {
  if (P.mesh && H.group) { H.group.add(P.mesh); P.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 2.2); }
  H.B.body.add(P.B.hips);
  P.B.hips.position.set(0, y, 0);
  P.B.hips.rotation.set(0, Math.PI / 2, 0, 'YXZ');
}
const _t = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// o: { y, lean, stirrup:[x,z], rein:[x,y,z], right: Vector3 (body-local) override for the right wrist }
export function poseRider(H, B, o) {
  const body = H.B.body;
  B.hips.position.set(0, o.y, 0); B.hips.rotation.set(o.lean, Math.PI / 2, o.roll || 0, 'YXZ');
  B.spine.rotation.set(o.spine ?? 0.15, 0, 0); B.chest.rotation.set(0.08, o.twist || 0, 0);
  B.neck.rotation.set(-o.lean * 0.55, o.look || 0, 0); B.head.rotation.set(-o.lean * 0.4, (o.look || 0) * 0.6, 0);
  body.updateWorldMatrix(true, false);
  for (const [k, sx] of SIDE_KEYS) {
    const sz = -sx; // rider left = horse -z
    ik2(B['thigh' + k], B['knee' + k], B['foot' + k], body.localToWorld(_t.set(o.stirrup[0], H.stirrupY + 0.06, sz * (o.stirrup[1]))), body.localToWorld(_p.set(0.8, 0.3, sz * 0.55)), true);
    setWorldQuat(B['foot' + k], _q.setFromAxisAngle(_t.set(0, 1, 0), Math.PI / 2 - sz * 0.25).premultiply(body.getWorldQuaternion(_q2)));
    const hand = k === 'R' && o.right ? _t.copy(o.right) : _t.set(o.rein[0], o.rein[1], sz * o.rein[2]);
    ik2(B['arm' + k], B['elbow' + k], B['hand' + k], body.localToWorld(hand), body.localToWorld(_p.set(-0.3, 0.2, sz * 0.7)));
  }
}


export const RIDE = {
  walk: { y: 0.47, lean: 0.12, stirrup: [0.06, 0.27], rein: [0.42, 0.4, 0.12], spine: 0.05 },
  canter: { y: 0.49, lean: 0.4, stirrup: [0.06, 0.28], rein: [0.45, 0.5, 0.12], spine: 0.1 },
  gallop: { y: 0.5, lean: 0.95, stirrup: [0.06, 0.3], rein: [0.42, 0.55, 0.1], spine: 0.1 },
};
