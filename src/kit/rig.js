// kit/rig.js — rigid-part skinning rig + IK helpers (ported unchanged from menggu-steppe props.js).
// Exports: Rig, ik2, setWorldQuat, basisQuat, track, SIDE_KEYS
//   new Rig(scale) · .bone(name, parent, x, y, z) · .add(bone, geo, color, metal=0, pat=0, tag=null)
//   .geometry(skin) (merged, painted; attribute aPat = costume pattern id, see mat.PAT) · .skinned(material=mat.rig(), radius) → SkinnedMesh
//   .bake() → static BufferGeometry in the current pose · .charMatrix(bone, out)
//   Every part keeps {b, geo, color, metal, pat, tag} in .parts (the crowd builder reads tags).
// Extension vs menggu: `pat` per part (fragment-shader costume patterns), `tag` passthrough.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './geo.js';
import { rig as rigMat } from './mat.js';

export const SIDE_KEYS = [['L', 1], ['R', -1]];
const _m4 = new THREE.Matrix4();
const AX = new THREE.Vector3(1, 0, 0);
const sstep = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;

export class Rig {
  constructor(s = 1) { this.s = s; this.bones = []; this.B = {}; this.parts = []; }
  bone(name, parent, x, y, z) {
    const b = new THREE.Bone(); b.name = name; b.position.set(x * this.s, y * this.s, z * this.s);
    if (parent) this.B[parent].add(b);
    this.bones.push(b); this.B[name] = b; return b;
  }
  add(bone, geo, color, metal = 0, pat = 0, tag = null) {
    if (this.s !== 1) geo.scale(this.s, this.s, this.s);
    this.parts.push({ b: this.B[bone], geo, color, metal, pat, tag });
  }
  charMatrix(b, out) {
    b.updateMatrix(); out.copy(b.matrix);
    for (let p = b.parent; p && this.B[p.name] === p; p = p.parent) { p.updateMatrix(); out.premultiply(p.matrix); }
    return out;
  }
  geometry(skin) {
    const idx = new Map(this.bones.map((b, i) => [b, i]));
    const list = this.parts.map(({ b, geo, color, metal, pat }) => {
      const g = paint(geo.clone(), color, metal).applyMatrix4(this.charMatrix(b, _m4));
      const n = g.attributes.position.count;
      g.setAttribute('aPat', new THREE.BufferAttribute(new Float32Array(n).fill(pat || 0), 1));
      if (skin) {
        const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), bi = idx.get(b);
        for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      }
      return g;
    });
    return mergeGeometries(list, false);
  }
  skinned(mat = rigMat(), radius = 1.4) {
    const geo = this.geometry(true);
    const inv = this.bones.map((b) => this.charMatrix(b, new THREE.Matrix4()).invert());
    const mesh = new THREE.SkinnedMesh(geo, mat);
    for (const b of this.bones) if (!b.parent) mesh.add(b);
    mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), radius);
    return mesh;
  }
  bake() { return this.geometry(false); }
}

// two-bone IK (world space). Elbows bend forward-in, knees (knee=true) bend back.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _e = new THREE.Vector3(), _f = new THREE.Vector3(), _g = new THREE.Vector3(), _h = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _mb = new THREE.Matrix4();
export function ik2(upper, lower, end, target, pole, knee = false) {
  const l1 = lower.position.length(), l2 = end.position.length();
  upper.updateWorldMatrix(true, false);
  const S = _a.setFromMatrixPosition(upper.matrixWorld);
  const dir = _b.subVectors(target, S); let d = dir.length();
  if (d < 1e-5) return;
  dir.divideScalar(d);
  d = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const n = _c.subVectors(pole, S); n.addScaledVector(dir, -n.dot(dir));
  if (n.lengthSq() < 1e-10) n.set(0, 0, 1).addScaledVector(dir, -dir.z);
  n.normalize();
  const u = _d.copy(dir).multiplyScalar(a).addScaledVector(n, h).divideScalar(l1);
  const f = _e.copy(dir).multiplyScalar(d - a).addScaledVector(n, -h).divideScalar(l2);
  const z = _f.copy(f).addScaledVector(u, -f.dot(u));
  if (z.lengthSq() < 1e-8) z.copy(n).negate();
  z.normalize(); if (knee) z.negate();
  const y = _g.copy(u).negate(), x = _h.crossVectors(y, z);
  _q1.setFromRotationMatrix(_mb.makeBasis(x, y, z));
  upper.parent.getWorldQuaternion(_q2);
  upper.quaternion.copy(_q2.invert().multiply(_q1));
  lower.quaternion.setFromAxisAngle(AX, (knee ? 1 : -1) * Math.acos(clamp(u.dot(f), -1, 1)));
}
export function setWorldQuat(bone, q) { bone.parent.getWorldQuaternion(_q2); bone.quaternion.copy(_q2.invert().multiply(q)); }
export function basisQuat(xDir, upHint, out = new THREE.Quaternion()) {
  const x = _a.copy(xDir).normalize(), y = _b.copy(upHint).addScaledVector(x, -upHint.dot(x)).normalize(), z = _c.crossVectors(x, y);
  return out.setFromRotationMatrix(_mb.makeBasis(x, y, z));
}
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return v0 + (v1 - v0) * sstep(t, t0, t1); }
  return keys[keys.length - 1][1];
}
