// 敖包 ovoo with fluttering 哈达, an archer with 射箭 targets, a 马头琴, and a grazing flock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, heightAt, OVOO_POS } from './local.js';
import { collapseStatic, bakeStatic } from './ger.js';

const std = (color, rough = 0.7, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const shadow = (m) => { m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; };

// a cloth strip 1 unit long hanging from y=0 to y=-1; scale the mesh to size it
const scarfGeo = (() => { const g = new THREE.PlaneGeometry(1, 1, 1, 10); g.translate(0, -0.5, 0); return g; })();
export function scarfMaterial(color) {
  const m = std(color, 0.55, 0, { side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.12 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float tt = clamp(-position.y, 0.0, 1.0);
        #ifdef USE_INSTANCING
          mat4 phM = modelMatrix * instanceMatrix;
        #else
          mat4 phM = modelMatrix;
        #endif
        float ph = phM[3].x * 1.31 + phM[3].z * 0.73 + phM[3].y * 2.1;
        float gust = 0.75 + 0.25 * sin(uTime * 0.9 + ph);
        transformed.z += tt * tt * 0.8 * gust;
        transformed.y += tt * 0.5 * gust;
        transformed.z += sin(tt * 7.0 - uTime * 8.5 + ph) * 0.14 * tt;
        transformed.x += sin(tt * 5.0 - uTime * 6.0 + ph) * 0.25 * tt;`);
  };
  return m;
}

export function createOvoo() {
  const g = new THREE.Group();
  const base = new THREE.Vector3(OVOO_POS.x, heightAt(OVOO_POS.x, OVOO_POS.y) - 0.2, OVOO_POS.y);
  g.position.copy(base);
  g.userData.hotspot = 'ovoo';
  // stone cairn
  const N = LOW ? 120 : 190;   // phones: the inner stones never show
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), std('#ffffff', 0.95, 0, { flatShading: true }), N);
  const d = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const t = Math.pow(Math.random(), 1.4);
    const rad = (1 - t) * 3.0 * Math.sqrt(Math.random()) + 0.2;
    const a = Math.random() * Math.PI * 2;
    d.position.set(Math.cos(a) * rad, t * 2.4 + 0.2, Math.sin(a) * rad);
    const s = 0.28 + Math.random() * 0.38 * (1 - t * 0.5);
    d.scale.set(s * (0.8 + Math.random() * 0.5), s * (0.6 + Math.random() * 0.3), s);
    d.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    d.updateMatrix(); stones.setMatrixAt(i, d.matrix);
    const v = 0.32 + Math.random() * 0.3; c.setRGB(v * 1.05, v, v * 0.92); stones.setColorAt(i, c);
  }
  g.add(stones);
  // pole with willow branches
  const woodM = std('#6b4a2e', 0.9);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 6), woodM); pole.position.y = 2.6 + 0.6; g.add(pole);
  for (let i = 0; i < 16; i++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 2.2 + Math.random(), 4), woodM);
    const a = (i / 16) * Math.PI * 2;
    br.position.set(Math.cos(a) * 0.25, 4.6, Math.sin(a) * 0.25);
    br.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    g.add(br);
  }
  // 哈达 + rope flags: ONE instanced mesh (instance colours) instead of 77 meshes (minzu-world phone budget)
  const strips = [];
  const SC = ['#2f6fc4', '#6aa7e8', '#2f6fc4', '#eee6d6', '#D9A441'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    strips.push({ p: [Math.cos(a) * 0.22, 4.1 + Math.random() * 1.6, Math.sin(a) * 0.22], s: [0.2, 1.3 + Math.random() * 1.0, 1], ry: Math.PI / 2 + Math.random() * 0.6 - 0.3, c: SC[i % 5], hadag: true });
  }
  // radiating ropes with small flags
  const ropeM = std('#d8cdb8', 0.9);
  const top = new THREE.Vector3(0, 5.2, 0);
  const FC = ['#2f6fc4', '#2f6fc4', '#6aa7e8', '#eee6d6', '#2f6fc4', '#D9A441'];
  for (let r = 0; r < 7; r++) {
    const a = (r / 7) * Math.PI * 2 + 0.3;
    const end = new THREE.Vector3(Math.cos(a) * 8, 0, Math.sin(a) * 8);
    end.y = heightAt(base.x + end.x, base.z + end.z) - base.y + 0.5;
    const mid = top.clone().lerp(end, 0.5); mid.y -= 0.6;
    const curve = new THREE.QuadraticBezierCurve3(top, mid, end);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.015, 4), ropeM));
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1, 5), woodM); peg.position.copy(end).y -= 0.2; g.add(peg);
    for (let k = 1; k < 10; k++) {
      const p = curve.getPoint(k / 10.5);
      strips.push({ p: p.toArray(), s: [0.22, 0.36, 1], ry: Math.PI / 2 + (Math.random() - 0.5) * 0.4, c: FC[(k + r) % FC.length] });
    }
  }
  const stripMat = scarfMaterial('#ffffff'); stripMat.emissive.set('#1c1c1c');
  const hadagIM = new THREE.InstancedMesh(scarfGeo, stripMat, strips.length);
  const dd = new THREE.Object3D(), cc = new THREE.Color();
  strips.forEach((q, i) => { dd.position.fromArray(q.p); dd.scale.fromArray(q.s); dd.rotation.set(0, q.ry, 0); dd.updateMatrix(); hadagIM.setMatrixAt(i, dd.matrix); hadagIM.setColorAt(i, cc.set(q.c)); });
  hadagIM.userData.hotspotFor = (i) => (strips[i].hadag ? 'hadag' : 'ovoo');
  hadagIM.frustumCulled = false;
  g.add(hadagIM);
  shadow(g);
  hadagIM.castShadow = false;
  if (LOW) bakeStatic(g, new Set([hadagIM]));   // phones: cairn + poles + offerings → one vertex-colour mesh
  collapseStatic(g, new Set([hadagIM]));
  return { group: g, base };
}
// ======================================================================
// Character rig — rigid-part skinning. Every character is ONE SkinnedMesh
// (one draw call): primitive / lathe parts welded to bones, coloured per
// vertex; vertex alpha < 1 marks metal (gold fittings, silver studs).
// ======================================================================
export { LOW } from './local.js';
import { LOW } from './local.js';
export const SEG = LOW ? 7 : 12;
export const extraUpdaters = []; // animated props that main.js does not tick itself (people.js ticks them)
const SIDES = [['L', 1], ['R', -1]];
const _col = new THREE.Color(), _m4 = new THREE.Matrix4(), _eu = new THREE.Euler();
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
const sstep = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;

function patchRig(m, vert) {
  m.onBeforeCompile = (s) => {
    if (vert) {
      Object.assign(s.uniforms, vert.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vert.decl)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert.body);
    }
    s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      float rigMetal = 1.0 - vColor.a;
      metalnessFactor = rigMetal * 0.75; roughnessFactor = mix(roughnessFactor, 0.32, rigMetal);`);
  };
  m.customProgramCacheKey = () => 'rig-' + (vert ? vert.key : '');
  return m;
}
export const rigMat = patchRig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
export const rigMaterial = (vert) => patchRig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), vert);

const V2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
export const G = {
  lathe: (pts, seg, ps = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(V2(pts), seg, ps, pl),
  sph: (r, seg, ...a) => new THREE.SphereGeometry(r, seg, Math.max(3, Math.round(seg * 0.6)), ...a),
  cyl: (rt, rb, h, seg, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  cone: (r, h, seg) => new THREE.ConeGeometry(r, h, seg),
  // tapered rod from a to b (radius ra at a, rb at b)
  rod: (a, b, ra, rb, seg) => {
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length();
    const g = new THREE.CylinderGeometry(rb, ra, l, seg, 1);
    g.translate(0, l / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AY, D.normalize()));
    return g.translate(A.x, A.y, A.z);
  },
};
// scale -> rotate (XYZ euler) -> translate
export function T(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  g.scale(sx, sy, sz);
  if (rx || ry || rz) g.applyMatrix4(_m4.makeRotationFromEuler(_eu.set(rx, ry, rz)));
  return g.translate(x, y, z);
}
// strip to position+normal, add rgba colour (alpha = 1 - metal)
export function paint(geo, color, metal = 0) {
  const g = geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, col = new Float32Array(n * 4);
  _col.set(color);
  for (let i = 0; i < n; i++) { col[i * 4] = _col.r; col[i * 4 + 1] = _col.g; col[i * 4 + 2] = _col.b; col[i * 4 + 3] = 1 - metal; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}
export const mergePainted = (list) => mergeGeometries(list.map(([g, c, m]) => paint(g, c, m)), false);

export class Rig {
  constructor(s = 1) { this.s = s; this.bones = []; this.B = {}; this.parts = []; }
  bone(name, parent, x, y, z) {
    const b = new THREE.Bone(); b.name = name; b.position.set(x * this.s, y * this.s, z * this.s);
    if (parent) this.B[parent].add(b);
    this.bones.push(b); this.B[name] = b; return b;
  }
  add(bone, geo, color, metal = 0) { if (this.s !== 1) geo.scale(this.s, this.s, this.s); this.parts.push({ b: this.B[bone], geo, color, metal }); }
  charMatrix(b, out) {
    b.updateMatrix(); out.copy(b.matrix);
    for (let p = b.parent; p && this.B[p.name] === p; p = p.parent) { p.updateMatrix(); out.premultiply(p.matrix); }
    return out;
  }
  geometry(skin) {
    const idx = new Map(this.bones.map((b, i) => [b, i]));
    const list = this.parts.map(({ b, geo, color, metal }) => {
      const g = paint(geo.clone(), color, metal).applyMatrix4(this.charMatrix(b, _m4));
      if (skin) {
        const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), bi = idx.get(b);
        for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      }
      return g;
    });
    return mergeGeometries(list, false);
  }
  // one SkinnedMesh; call BEFORE posing (current pose = bind pose)
  skinned(mat = rigMat, radius = 1.4) {
    const geo = this.geometry(true);
    const inv = this.bones.map((b) => this.charMatrix(b, new THREE.Matrix4()).invert());
    const mesh = new THREE.SkinnedMesh(geo, mat);
    for (const b of this.bones) if (!b.parent) mesh.add(b);
    mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), radius);
    return mesh;
  }
  bake() { return this.geometry(false); } // static geometry in the current pose
}

// ---------- two-bone IK (world space). Elbows bend forward-in, knees (knee=true) bend back. ----------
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
// piecewise smooth interpolation through [time, value] keys (value: number)
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return v0 + (v1 - v0) * sstep(t, t0, t1); }
  return keys[keys.length - 1][1];
}

// ---------- the human ----------
// o: { s, girth, seg, outfit: 'deel'|'racer'|'wrestler', hat: 'cone'|'fur'|'cap'|'none', colors, mustache, quiver, jangga, fingers }
export function buildHuman(o = {}) {
  const seg = o.seg ?? SEG, g = o.girth ?? 1, R = new Rig(o.s ?? 1), fit = o.outfit ?? 'deel';
  const c = { skin: '#b07a52', hair: '#16100d', lip: '#7a3b2c', eye: '#120d0b', deel: '#1F4E8C', trim: '#D9A441', sash: '#D9A441', boots: '#2c1b12',
    bootTrim: '#B8332B', hat: '#B8332B', hatTrim: '#2a2320', pants: '#2b2b33', vest: '#5b3b22', stud: '#e4dfd4', patch: '#1F4E8C', patch2: '#B8332B', ribbon: '#B8332B', ...o.colors };
  const sw = 0.2 * Math.sqrt(g), A = (b, geo, col, m) => R.add(b, geo, col, m), hs = Math.max(4, seg >> 1);
  R.bone('hips', null, 0, 0.98, 0); R.bone('spine', 'hips', 0, 0.1, 0); R.bone('chest', 'spine', 0, 0.2, 0);
  R.bone('neck', 'chest', 0, 0.2, 0); R.bone('head', 'neck', 0, 0.08, 0);
  for (const [k, sx] of SIDES) {
    R.bone('arm' + k, 'chest', sx * sw, 0.16, 0); R.bone('elbow' + k, 'arm' + k, 0, -0.29, 0); R.bone('hand' + k, 'elbow' + k, 0, -0.25, 0);
    R.bone('thigh' + k, 'hips', sx * 0.095, -0.03, 0); R.bone('knee' + k, 'thigh' + k, 0, -0.45, 0); R.bone('foot' + k, 'knee' + k, 0, -0.42, 0);
  }
  // head & face
  A('head', T(G.sph(0.1, seg + 2), 0, 0.1, -0.005, 0, 0, 0, 0.92, 1.08, 1.02), c.skin);
  A('head', T(G.sph(0.075, seg), 0, 0.036, 0.024, 0, 0, 0, 0.97, 0.85, 1), c.skin);
  A('head', T(G.sph(0.02, 6), 0, 0.084, 0.1, 0.3, 0, 0, 0.75, 1.45, 1), c.skin);
  for (const [, sx] of SIDES) {
    A('head', T(G.sph(0.013, 6), sx * 0.034, 0.112, 0.089, 0, 0, 0, 1.3, 0.5, 0.55), c.eye);
    A('head', T(G.box(0.038, 0.008, 0.012), sx * 0.036, 0.131, 0.092, 0, 0, sx * -0.14), c.hair);
    A('head', T(G.sph(0.024, 6), sx * 0.094, 0.098, 0, 0, 0, 0, 0.42, 1, 0.75), c.skin);
    A('head', T(G.sph(0.022, 6), sx * 0.05, 0.07, 0.078, 0, 0, 0, 1.0, 0.75, 0.6), c.skin); // cheekbones
  }
  A('head', T(G.box(0.034, 0.006, 0.006), 0, 0.048, 0.096), c.lip);
  if (o.mustache) A('head', T(G.box(0.052, 0.01, 0.012), 0, 0.06, 0.098, 0, 0, 0), c.hair);
  A('head', T(new THREE.SphereGeometry(0.107, seg + 2, hs, 0, Math.PI * 2, 0, 1.32), 0, 0.105, -0.012, -0.45, 0, 0, 0.93, 1.07, 1.04), c.hair);
  A('neck', T(G.cyl(0.047 * Math.sqrt(g), 0.053 * Math.sqrt(g), 0.15, seg), 0, 0.03, 0), c.skin);
  // hats
  if (o.hat === 'cone') {
    A('head', T(G.cyl(0.13, 0.112, 0.06, seg + 2, true), 0, 0.175, -0.005), c.hatTrim);
    A('head', T(G.lathe([[0.108, 0.15], [0.107, 0.2], [0.088, 0.26], [0.05, 0.305], [0, 0.325]], seg + 2), 0, 0, -0.005), c.hat);
    A('head', T(G.lathe([[0, 0.255], [0.055, 0.265], [0.032, 0.318], [0, 0.332]], seg), 0, 0, -0.005), c.ribbon);
    A('head', T(G.sph(0.02, 6), 0, 0.34, -0.005), c.trim, 1);
    for (const [, sx] of SIDES) A('head', T(G.box(0.026, 0.28, 0.006), sx * 0.025, 0.05, -0.122, 0.16, 0, sx * 0.05), c.ribbon);
  } else if (o.hat === 'fur') {
    A('head', T(new THREE.TorusGeometry(0.104, 0.036, 6, seg + 2), 0, 0.165, -0.005, Math.PI / 2, 0, 0), c.hatTrim);
    A('head', T(new THREE.SphereGeometry(0.1, seg + 2, hs, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.17, -0.005, 0, 0, 0, 1, 0.9, 1), c.hat);
    A('head', T(G.lathe([[0, 0.235], [0.045, 0.245], [0.025, 0.285], [0, 0.29]], seg), 0, 0, -0.005), c.ribbon);
    A('head', T(G.sph(0.018, 6), 0, 0.3, -0.005), c.trim, 1);
  } else if (o.hat === 'cap') {
    A('head', T(new THREE.SphereGeometry(0.112, seg + 2, hs, 0, Math.PI * 2, 0, 1.45), 0, 0.105, -0.01, -0.3, 0, 0, 0.95, 1.08, 1.05), c.hat);
    A('head', T(G.cone(0.045, 0.1, seg), 0, 0.24, -0.04, -0.35, 0, 0), c.hat);
    A('head', T(G.sph(0.022, 6), 0, 0.29, -0.06), c.trim);
    A('head', T(G.cyl(0.113, 0.113, 0.028, seg + 2, true), 0, 0.13, -0.004, -0.3, 0, 0, 0.95, 1, 1.05), c.ribbon);
    A('head', T(G.box(0.03, 0.26, 0.006), 0, 0.04, -0.13, 0.35, 0, 0), c.ribbon);
  }
  // torso
  const prof = [[0, -0.13], [0.15, -0.13], [0.158, -0.03], [0.168, 0.06], [0.163, 0.13], [0.135, 0.18], [0.075, 0.205], [0, 0.21]];
  const RX = 1.06 * g, RZ = 0.8 * g;
  const rAt = (y) => { for (let i = 2; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  const surf = (th, y, k = 1.04) => [-Math.sin(th) * rAt(y) * RX * k, y, Math.cos(th) * rAt(y) * RZ * k];
  const torsoCol = fit === 'wrestler' ? c.skin : c.deel;
  A('chest', T(G.lathe(prof, seg + 2), 0, 0, 0, 0, 0, 0, RX, 1, RZ), torsoCol);
  A('spine', T(G.lathe([[0, -0.14], [0.142, -0.14], [0.148, 0.0], [0.152, 0.12], [0, 0.2]], seg + 2), 0, 0, 0, 0, 0, 0, 1.08 * g, 1, 0.86 * g), torsoCol);
  A('hips', T(G.lathe([[0, -0.1], [0.15, -0.09], [0.16, 0.02], [0, 0.1]], seg), 0, 0, 0, 0, 0, 0, 1.15 * g, 1, 0.9 * g), fit === 'deel' ? c.deel : c.pants);
  if (fit === 'wrestler') {
    for (const [, sx] of SIDES) A('chest', T(G.sph(0.07, seg), sx * 0.075 * g, 0.075, 0.098 * g, 0, 0, 0, 1.15, 0.8, 0.55), c.skin);
    A('chest', T(G.lathe(prof.map(([r, y]) => [r * 1.06, y]).filter(([, y]) => y > -0.11), seg + 2, 0.6, Math.PI * 2 - 1.2), 0, 0, 0, 0, 0, 0, RX, 1, RZ), c.vest);
    const step = LOW ? 0.62 : 0.34;
    for (const y of LOW ? [0.02, 0.12] : [-0.02, 0.05, 0.11, 0.16]) for (let th = 0.85; th < Math.PI * 2 - 0.85; th += step) A('chest', T(G.sph(0.011, 5), ...surf(th, y, 1.1)), c.stud, 1);
    A('spine', T(G.cyl(0.152, 0.152, 0.13, seg + 2), 0, -0.07, 0, 0, 0, 0, 1.1 * g, 1, 0.9 * g), c.sash);
    A('spine', T(G.box(0.06, 0.26, 0.02), 0.19 * g, -0.2, 0.06, 0, 0, 0.1), c.sash);
    if (o.jangga) {
      const jc = ['#B8332B', '#D9A441', '#1F4E8C', '#2f7a4a', '#F6F0E4', '#c0602a'];
      const N = LOW ? 10 : 16;
      for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; A('chest', T(G.sph(0.033, 6), Math.sin(a) * 0.125 * g, 0.19 + Math.cos(a) * 0.01, Math.cos(a) * 0.098 * g, 0, a, 0, 1.25, 0.8, 1.25), jc[i % jc.length]); }
      for (let i = 0; i < (LOW ? 4 : 7); i++) { const x = (i - 3) * 0.024; A('chest', T(G.rod([x, 0.17, 0.118 * g], [x * 1.3, 0.02, 0.135 * g], 0.012, 0.006, 5)), jc[(i + 2) % jc.length]); }
    }
  } else {
    // deel opening on the wearer's right, collar, buttons, sash
    const pts = [[0, 0.19], [0.45, 0.16], [0.9, 0.11], [1.3, 0.05], [1.6, -0.03], [1.72, -0.12]].map(([th, y]) => new THREE.Vector3(...surf(th, y)));
    A('chest', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.011, 4), c.trim);
    for (const [th, y] of [[0.7, 0.14], [1.4, 0.035], [1.68, -0.08]]) A('chest', T(G.sph(0.013, 6), ...surf(th, y, 1.09)), c.trim, 1);
    A('chest', T(G.cyl(0.062, 0.07, 0.055, seg, true), 0, 0.222, 0.006), c.trim);
    A('spine', T(G.cyl(0.152, 0.152, 0.1, seg + 2), 0, -0.06, 0, 0, 0, 0, 1.1 * g, 1, 0.9 * g), c.sash);
    A('spine', T(G.box(0.05, 0.24, 0.016), 0.155 * g, -0.18, 0.07, 0, 0, 0.12), c.sash);
    if (fit === 'deel') {
      // robe: 'long' = one bell skirt to mid-calf (standing); otherwise split skirts that follow the thighs (riding / seated)
      const skirt = o.robe === 'long' ? [[0.15, 0.08], [0.16, -0.02], [0.178, -0.15], [0.196, -0.3], [0.212, -0.45], [0.226, -0.6], [0.234, -0.69]]
        : [[0.15, 0.08], [0.163, -0.02], [0.19, -0.15], [0.215, -0.3], [0.235, -0.4]];
      const sy = skirt[skirt.length - 1][1], sr = skirt[skirt.length - 1][0];
      A('hips', T(G.lathe([...skirt].reverse(), seg + 4), 0, 0, 0, 0, 0, 0, 1.15 * g, 1, 0.95 * g), c.deel);
      A('hips', T(G.cyl(sr + 0.003, sr + 0.003, 0.04, seg + 4, true), 0, sy + 0.015, 0, 0, 0, 0, 1.15 * g, 1, 0.95 * g), c.trim);
    }
  }
  // arms
  for (const [k, sx] of SIDES) {
    const sleeve = fit === 'wrestler' ? c.skin : c.deel, m = fit === 'wrestler' ? 1.12 * g : 1;
    A('arm' + k, T(G.sph(0.066 * m, seg), 0, -0.015, 0), fit === 'wrestler' ? c.vest : sleeve);
    A('arm' + k, G.lathe([[0, -0.31], [0.05 * m, -0.3], [0.055 * m, -0.16], [0.06 * m, -0.03], [0, 0.03]], seg), sleeve);
    if (fit === 'wrestler') A('arm' + k, G.lathe([[0.07 * m, -0.15], [0.072 * m, -0.05], [0.07 * m, 0.03], [0, 0.07]], seg), c.vest);
    A('elbow' + k, G.lathe([[0, -0.25], [0.042 * m, -0.24], [0.048 * m, -0.12], [0.052 * m, 0], [0, 0.03]], seg), sleeve);
    if (fit !== 'wrestler') A('elbow' + k, T(G.cyl(0.058, 0.054, 0.05, seg, true), 0, -0.225, 0), c.trim);
    if (o.fingers && k === 'L') {
      A('hand' + k, T(G.sph(1, seg), 0, -0.05, 0, 0, 0, 0, 0.04, 0.055, 0.024), c.skin);
      for (let i = 0; i < 3; i++) {
        const f = R.bone('finger' + i, 'hand' + k, (i - 1) * 0.022, -0.095, 0);
        A(f.name, T(new THREE.CapsuleGeometry(0.009, 0.045, 2, 5), 0, -0.03, 0), c.skin);
      }
    } else A('hand' + k, T(G.sph(1, seg), 0, -0.072, 0.004, 0, 0, 0, 0.04, 0.08, 0.03), c.skin);
    A('hand' + k, T(G.sph(1, 6), sx * -0.004, -0.045, 0.03, -0.5, 0, 0, 0.015, 0.034, 0.015), c.skin);
  }
  // legs
  for (const [k, sx] of SIDES) {
    if (fit === 'deel' && o.robe === 'long') {
      A('thigh' + k, G.lathe([[0, -0.47], [0.07, -0.45], [0.08, -0.2], [0.088, 0.02], [0, 0.07]], seg), c.pants);
    } else if (fit === 'deel') {
      A('thigh' + k, T(G.lathe([[0, -0.6], [0.07, -0.585], [0.105, -0.55], [0.116, -0.5], [0.114, -0.38], [0.108, -0.12], [0.098, 0.06]], seg + 2), sx * 0.02, 0, 0.005, 0, 0, 0, 1.05 * g, 1, 1), c.deel);
      A('thigh' + k, T(G.cyl(0.119, 0.119, 0.03, seg + 2, true), sx * 0.02, -0.46, 0.005, 0, 0, 0, 1.05 * g, 1, 1), c.trim);
    } else if (fit === 'racer') {
      A('thigh' + k, G.lathe([[0, -0.47], [0.07, -0.45], [0.08, -0.2], [0.088, 0.02], [0, 0.07]], seg), c.pants);
    } else {
      A('thigh' + k, G.lathe([[0, -0.5], [0.13, -0.47], [0.162, -0.3], [0.15, -0.1], [0.12, 0.04], [0, 0.08]], seg + 2), c.pants);
      A('knee' + k, G.lathe([[0.085, -0.3], [0.112, -0.18], [0.125, -0.02], [0.11, 0.06]], seg + 2), c.pants);
      A('knee' + k, T(G.sph(1, seg), 0, -0.02, 0.1, -0.1, 0, 0, 0.075, 0.09, 0.035), c.patch);
      A('knee' + k, T(G.sph(1, seg), 0, -0.02, 0.122, -0.1, 0, 0, 0.042, 0.052, 0.022), c.patch2);
      A('thigh' + k, T(G.sph(1, seg), sx * 0.01, -0.22, 0.135, 0, 0, 0, 0.06, 0.09, 0.03), c.patch2);
    }
    const shaftTop = fit === 'wrestler' ? -0.2 : 0.02;
    A('knee' + k, G.lathe([[0.052, -0.42], [0.056, -0.3], [0.062, -0.12], [0.068, shaftTop - 0.02], [0.069, shaftTop]], seg), c.boots);
    A('knee' + k, T(G.cyl(0.072, 0.07, 0.04, seg, true), 0, shaftTop - 0.01, 0), c.bootTrim);
    A('foot' + k, T(G.cyl(0.056, 0.058, 0.1, seg), 0, -0.02, 0), c.boots);
    A('foot' + k, T(G.sph(1, seg), 0, -0.035, 0.055, 0, 0, 0, 0.056, 0.05, 0.125), c.boots);
    A('foot' + k, T(G.box(0.1, 0.022, 0.25), 0, -0.07, 0.05), '#17100b');
    A('foot' + k, T(G.cone(0.028, 0.085, 6), 0, -0.035, 0.175, 0.8, 0, 0), c.boots);
    A('foot' + k, T(G.box(0.006, 0.02, 0.12), sx * 0.054, -0.035, 0.06), c.bootTrim);
  }
  if (o.quiver) {
    const q = R.bone('quiver', 'hips', -0.215, -0.08, -0.06); q.rotation.set(-0.3, 0, 0.18);
    A('quiver', G.cyl(0.048, 0.042, 0.5, seg), '#6e3b1f');
    for (const y of [-0.2, 0.0, 0.2]) A('quiver', T(G.cyl(0.05, 0.05, 0.02, seg, true), 0, y, 0), c.trim, 1);
    for (let i = 0; i < (LOW ? 3 : 6); i++) {
      const x = ((i % 3) - 1) * 0.02, z = (i < 3 ? -1 : 1) * 0.013;
      A('quiver', T(G.cyl(0.004, 0.004, 0.12, 4), x, 0.3, z), '#cdb48a');
      A('quiver', T(G.box(0.004, 0.09, 0.022), x, 0.33, z, 0, (i * 1.1) % 3, 0), i % 2 ? '#B8332B' : '#efe6d3');
    }
    R.bone('quiverTop', 'quiver', 0, 0.36, 0);
  }
  return R;
}
export const SIDE_KEYS = SIDES;

// ---------- archer (射箭) ----------
const arrowGeo = () => mergePainted([
  [T(G.cyl(0.006, 0.006, 0.84, 5), 0.42, 0, 0, 0, 0, -Math.PI / 2), '#d8bf8f'],
  [T(G.cone(0.009, 0.055, 5), 0.865, 0, 0, 0, 0, -Math.PI / 2), '#3b3633', 1],
  [T(G.box(0.03, 0.012, 0.012), 0.012, 0, 0), '#2a1a10'],
  ...[0, 1, 2].map((i) => [T(G.box(0.14, 0.032, 0.002), 0.1, Math.cos(i * 2.094) * 0.014, Math.sin(i * 2.094) * 0.014, i * 2.094, 0, 0), i ? '#efe6d3' : '#B8332B']),
]);
// bow profile (bow-local: +x = back of the bow / towards target, y = along the limbs, string side is -x)
const BOW_HALF = [[0.018, 0], [-0.006, 0.12], [-0.046, 0.27], [-0.082, 0.41], [-0.097, 0.52], [-0.062, 0.612], [-0.008, 0.69], [0.034, 0.745]];
const BRACE = -0.19;
const bowFlex = (x, y, flex, out) => { const k = Math.min(1, Math.abs(y) / 0.56) ** 2; return out.set(x - flex * 0.15 * k, y - Math.sign(y) * flex * 0.045 * k, 0); };
function bowGeometry() {
  const pts = [...BOW_HALF.slice(1).reverse().map(([x, y]) => new THREE.Vector3(x, -y, 0)), ...BOW_HALF.map(([x, y]) => new THREE.Vector3(x, y, 0))];
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), LOW ? 36 : 72, 0.013, LOW ? 4 : 6);
  const p = tube.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1.9 - 1.0 * Math.min(1, Math.abs(p.getY(i)) / 0.74)));
  tube.computeVertexNormals();
  const g = paint(tube, '#ffffff');
  const col = g.attributes.color, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = Math.abs(p.getY(i)); let m = 0;
    if (y < 0.075) c.set('#4a2816'); else if (y < 0.1 || (y > 0.5 && y < 0.53)) { c.set('#D9A441'); m = 1; }
    else if (y > 0.53) c.set('#1c120c'); else if (y < 0.16) c.set('#B8332B'); else c.set('#6a1e14');
    col.setXYZW(i, c.r, c.g, c.b, 1 - m);
  }
  return mergeGeometries([g, paint(T(G.cyl(0.024, 0.024, 0.13, 8), 0.012, 0, 0), '#3a2012')], false);
}

export function createArcher(pos) {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.userData.hotspot = 'archery';
  const R = buildHuman({ colors: { deel: '#1F4E8C', trim: '#D9A441', sash: '#B8332B', hat: '#16284a', hatTrim: '#2a1d15', ribbon: '#B8332B' }, hat: 'cone', quiver: true, mustache: true, robe: 'long' });
  const body = R.skinned(rigMat, 1.6); body.castShadow = true;
  g.add(body);
  const B = R.B;
  // bow with limb flex in the vertex shader
  const flexU = { value: 0 };
  const bow = new THREE.Mesh(bowGeometry(), rigMaterial({ key: 'bow', uniforms: { uFlex: flexU }, decl: 'uniform float uFlex;',
    body: 'float bk = min(1.0, abs(position.y) / 0.56); bk *= bk; transformed.x -= uFlex * 0.15 * bk; transformed.y -= sign(position.y) * uFlex * 0.045 * bk;' }));
  bow.castShadow = true; g.add(bow);
  const sPos = new Float32Array(15), sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const string = new THREE.Line(sGeo, new THREE.LineBasicMaterial({ color: '#f3ead6' }));
  string.frustumCulled = false; bow.add(string);
  // arrows: slot 0 = in hand / nocked, 1..4 = flying / stuck
  const arrows = new THREE.InstancedMesh(arrowGeo(), rigMat, 5);
  arrows.castShadow = true; arrows.frustumCulled = false; g.add(arrows);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < 5; i++) arrows.setMatrixAt(i, ZERO);
  // faint flight streak so the arrow reads from the default camera distance (two crossed ribbons, sampled from the trajectory)
  const TN = 10, trPos = new Float32Array(TN * 4 * 3), trCol = new Float32Array(TN * 4 * 4), trIdx = [];
  for (let i = 0; i < TN - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o, b = a + 1, c2 = a + 4, d2 = a + 5; trIdx.push(a, b, c2, b, d2, c2); }
  const trGeo = new THREE.BufferGeometry();
  trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3)); trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 4)); trGeo.setIndex(trIdx);
  const trail = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }));
  trail.frustumCulled = false; trail.visible = false; g.add(trail);
  // 射箭 targets: rows of small leather cylinders (sur) — instanced
  const target = new THREE.Group(); target.position.set(18, heightAt(pos.x + 18, pos.z - 1) - pos.y, -1); g.add(target);
  const surs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, LOW ? 8 : 12), std('#ffffff', 0.8), 33);
  const d = new THREE.Object3D(); let si = 0;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 12 - row; i++) {
    d.position.set(0, 0.08 + row * 0.16, (i - (11 - row) / 2) * 0.23); d.updateMatrix(); surs.setMatrixAt(si, d.matrix);
    surs.setColorAt(si++, _col.set(row === 2 ? '#B8332B' : (i % 4 === 1 ? '#D9A441' : '#efe6d3')));
  }
  surs.castShadow = surs.receiveShadow = true; target.add(surs);
  for (const z of [-1.8, 1.8]) {
    const f = new THREE.Mesh(scarfGeo, scarfMaterial(z < 0 ? '#B8332B' : '#1F4E8C'));
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 4), std('#6b4a2e')); fp.position.set(0, 0.8, z); target.add(fp);
    f.position.set(0, 1.6, z); f.scale.set(0.35, 0.5, 1); target.add(f);
  }
  if (LOW) bakeStatic(target, new Set());   // phones: 33 sur + 2 poles → one mesh

  // ---- animation state ----
  const V = () => new THREE.Vector3();
  const ANCH = new THREE.Vector3(0.07, 1.535, 0.085);     // draw anchor at the jaw
  const GRAV = new THREE.Vector3(0, -9.8, 0), TF = 0.95;
  const aim = V(), Pt = V(), v0 = V(), grip = V(), bx = V(), up = V(), F = V(), pole = V(), tmp = V(), tmp2 = V(), sh = V();
  const qBow = new THREE.Quaternion(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), mtx = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  const fly = { on: false, t0: 0, p0: V(), v: V(), err: V(), slot: 1 };
  let c0 = -1, L = 9, tRel = 6, nextSlot = 1;
  const IDLE_GRIP = new THREE.Vector3(0.3, 0.98, 0.14), IDLE_X = new THREE.Vector3(0.35, -0.2, 0.9).normalize(), IDLE_UP = new THREE.Vector3(0.25, 1, -0.2);
  const NOCK_GRIP = new THREE.Vector3(0.48, 1.22, 0.26);
  const REST_R = new THREE.Vector3(-0.26, 0.93, 0.06), QUIV = V(), BRACE_P = V();
  function newCycle(t) {
    c0 = t; tRel = 5.7 + Math.random() * 0.9; L = tRel + 3.2 + Math.random() * 1.4;
    Pt.set(target.position.x - 0.1, target.position.y + 0.12 + Math.random() * 0.3, target.position.z + (Math.random() - 0.5) * 2.1);
    v0.subVectors(Pt, tmp.set(0.85, 1.62, 0.07)).divideScalar(TF).addScaledVector(GRAV, -0.5 * TF);
    aim.copy(v0).normalize();
  }
  const setArrow = (i, nock, dir) => { qA.setFromUnitVectors(AX, tmp2.copy(dir).normalize()); arrows.setMatrixAt(i, mtx.compose(nock, qA, one)); };
  const local = (b, out) => body.worldToLocal(b.getWorldPosition(out));

  function update(t) {
    if (c0 < 0 || t - c0 > L) newCycle(t);
    const tau = t - c0;
    body.updateWorldMatrix(true, false);
    // body: stance, breathing
    const breath = Math.sin(t * 1.7) * 0.012;
    const raise = track(tau, [[0, 0], [1.4, 0], [2.2, 0.4], [2.85, 0.4], [3.75, 1], [tRel + 1.25, 1], [tRel + 2.3, 0]]);
    const ra = sstep(raise, 0.4, 1);
    B.hips.position.set(0.02, 0.965 + breath * 0.3, 0); B.hips.rotation.set(0, 0.12 * ra, 0);
    B.spine.rotation.set(-0.03 * ra + breath, 0.06 * ra, 0.02 * ra);
    B.chest.rotation.set(-0.04 * ra - breath, 0.08 * ra, 0.03 * ra);
    for (const [k, sx] of SIDE_KEYS) {
      const foot = tmp.set(sx > 0 ? 0.22 : -0.16, 0.08, sx > 0 ? 0.07 : -0.05);
      ik2(B['thigh' + k], B['knee' + k], B['foot' + k], body.localToWorld(foot), body.localToWorld(tmp2.set(sx * 0.3, 0.6, 1.2)), true);
      setWorldQuat(B['foot' + k], qA.setFromAxisAngle(AY, sx > 0 ? 0.55 : 0.25).premultiply(body.getWorldQuaternion(qB)));
    }
    // bow pose: idle -> nocking -> aim
    if (raise < 0.4) { const k = raise / 0.4; grip.lerpVectors(IDLE_GRIP, NOCK_GRIP, k); bx.copy(IDLE_X).lerp(tmp.set(0.85, -0.45, 0.25), k).normalize(); up.copy(IDLE_UP).lerp(tmp.set(0.2, 0.5, -0.8), k); }
    else {
      const k = ra;
      grip.lerpVectors(NOCK_GRIP, tmp.copy(ANCH).addScaledVector(aim, 0.75), k);
      bx.set(0.85, -0.45, 0.25).normalize().lerp(aim, k).normalize(); up.set(0.2, 0.5, -0.8).lerp(tmp.set(-0.12, 1, 0.05), k);
    }
    basisQuat(bx, up, qBow);
    // left (bow) arm
    sh.set(0.185, 1.44, 0);
    ik2(B.armL, B.elbowL, B.handL, body.localToWorld(tmp.copy(grip).addScaledVector(bx, -0.075)), body.localToWorld(pole.set(0.6, 0.6, -1.2).lerp(tmp2.set(0.2, 0.2, -1.5), ra)));
    // the bow follows the actual fist
    local(B.handL, tmp); bow.position.copy(tmp).addScaledVector(bx, 0.075); bow.quaternion.copy(qBow);
    bow.updateMatrixWorld();
    const brace = body.worldToLocal(bow.localToWorld(BRACE_P.set(BRACE, 0, 0.012)));
    // right hand path
    QUIV.copy(local(B.quiverTop, tmp)).add(tmp2.set(0, 0.06, 0));
    const rel = tau - tRel;
    let drawn = 0, hold = 0, arrowIn = 0;
    if (tau < 0.8) F.copy(REST_R);
    else if (tau < 1.55) F.lerpVectors(REST_R, QUIV, sstep(tau, 0.8, 1.55));
    else if (tau < 1.8) F.copy(QUIV).y += sstep(tau, 1.55, 1.8) * 0.18, arrowIn = 1;
    else if (tau < 2.7) { F.lerpVectors(tmp.copy(QUIV).add(tmp2.set(0, 0.18, 0)), brace, sstep(tau, 1.8, 2.7)); arrowIn = 1; }
    else if (rel < 0) {
      drawn = track(tau, [[3.55, 0], [4.9, 1.0]]) + Math.sin(t * 9) * 0.004 * sstep(tau, 4.9, 5.2);
      F.lerpVectors(brace, ANCH, drawn); hold = 1; arrowIn = 2;
    } else {
      const kick = sstep(rel, 0, 0.12), back = sstep(rel, 1.25, 2.3);
      F.copy(ANCH).addScaledVector(aim, -0.17 * kick).add(tmp.set(0, 0.03 * kick, -0.07 * kick)).lerp(REST_R, back);
    }
    const wrist = tmp.copy(F).addScaledVector(aim, -0.075 * hold * ra);
    const rPole = tmp2.set(-0.5, -0.4, -0.6).lerp(V().copy(ANCH).addScaledVector(aim, -0.6).add(new THREE.Vector3(0, 0.12, -0.25)), hold * ra);
    ik2(B.armR, B.elbowR, B.handR, body.localToWorld(wrist), body.localToWorld(rPole));
    // head: look at the bow while nocking, at the target while aiming
    const look = track(tau, [[0, 0.45], [0.9, 0.45], [1.4, -0.5], [1.9, -0.5], [2.4, 0.6], [3.3, 1.3], [tRel + 1.4, 1.3], [tRel + 2.4, 0.45]]);
    const nod = track(tau, [[0, 0.05], [0.9, 0.05], [1.4, 0.45], [1.9, 0.4], [2.4, 0.35], [3.3, -0.02], [tRel + 1.4, -0.02], [tRel + 2.4, 0.05]]);
    B.neck.rotation.set(nod * 0.4, look * 0.35, 0); B.head.rotation.set(nod * 0.6, look * 0.65, -0.06 * ra);
    // string + flex
    let nockL;
    if (hold) nockL = bow.worldToLocal(body.localToWorld(tmp.copy(F)));
    else { const s = rel > 0 && rel < 0.6 ? Math.exp(-rel * 11) * Math.cos(rel * 70) * 0.07 : 0; nockL = tmp.set(BRACE + s, 0, 0); }
    const flex = Math.max(0, (BRACE - nockL.x) / 0.53);
    flexU.value = rel > 0 && rel < 0.6 ? -Math.exp(-rel * 11) * Math.sin(rel * 70) * 0.06 : flex;
    const [tx, ty] = BOW_HALF[7], [bx2, by2] = BOW_HALF[4];
    const tipU = bowFlex(tx, ty, flexU.value, tmp2), bridgeOff = Math.min(1, flex * 3);
    const pts = [[tipU.x, tipU.y]];
    const brU = bowFlex(bx2 - 0.012, by2, flexU.value, V());
    const lineX = tipU.x + (nockL.x - tipU.x) * ((tipU.y - brU.y) / (tipU.y - nockL.y));
    pts.push([brU.x + (lineX - brU.x) * bridgeOff, brU.y], [nockL.x, nockL.y], [brU.x + (lineX - brU.x) * bridgeOff, -brU.y], [tipU.x, -tipU.y]);
    pts.forEach(([x, y], i) => { sPos[i * 3] = x; sPos[i * 3 + 1] = y; sPos[i * 3 + 2] = i === 2 ? nockL.z : 0; });
    sGeo.attributes.position.needsUpdate = true;
    // arrow in hand / on the string
    if (arrowIn === 1) { const k = sstep(tau, 1.8, 2.6); setArrow(0, tmp.copy(F), tmp2.set(0.15, 1, 0.1).lerp(bx, k)); }
    else if (arrowIn === 2) { const n = tmp.copy(F); setArrow(0, n, tmp2.subVectors(bow.position, n).addScaledVector(up, 0.0)); }
    else arrows.setMatrixAt(0, ZERO);
    // release: launch the flying arrow
    if (rel >= 0 && !fly.on && fly.c !== c0) {
      fly.on = true; fly.c = c0; fly.t0 = t; fly.slot = nextSlot; nextSlot = nextSlot % 4 + 1;
      fly.p0.copy(ANCH).addScaledVector(aim, 0.85);
      const end = V().copy(fly.p0).addScaledVector(v0, TF).addScaledVector(GRAV, 0.5 * TF * TF);
      fly.err.subVectors(Pt, end);
    }
    const tt = fly.t0 ? t - fly.t0 : 99;
    trail.visible = tt < TF + 0.35;
    if (trail.visible) {
      const fade = 1 - sstep(tt, TF, TF + 0.35), head = Math.min(tt, TF), tail = clamp(tt - 0.2, 0, TF);
      for (let i = 0; i < TN; i++) {
        const k = i / (TN - 1), s = tail + (head - tail) * k;
        const p = tmp.copy(fly.p0).addScaledVector(v0, s).addScaledVector(GRAV, 0.5 * s * s).addScaledVector(fly.err, s / TF);
        const w = 0.004 + 0.012 * k, a = k * k * 0.5 * fade;
        const vel = tmp2.copy(v0).addScaledVector(GRAV, s).normalize(), side = sh.set(-vel.z, 0, vel.x).normalize();
        const ofs = [[0, w, 0], [0, -w, 0], [side.x * w, 0, side.z * w], [-side.x * w, 0, -side.z * w]];
        for (let j = 0; j < 4; j++) {
          const v = i * 4 + j; trPos.set([p.x + ofs[j][0], p.y + ofs[j][1], p.z + ofs[j][2]], v * 3); trCol.set([1, 0.97, 0.9, a], v * 4);
        }
      }
      trGeo.attributes.position.needsUpdate = trGeo.attributes.color.needsUpdate = true;
    }
    if (fly.on) {
      const s = Math.min(TF, t - fly.t0);
      const tip = tmp.copy(fly.p0).addScaledVector(v0, s).addScaledVector(GRAV, 0.5 * s * s).addScaledVector(fly.err, s / TF);
      const vel = tmp2.copy(v0).addScaledVector(GRAV, s).normalize();
      if (s >= TF) { tip.addScaledVector(vel, 0.12); fly.on = false; }
      setArrow(fly.slot, tip.addScaledVector(vel, -0.87), vel);
    }
    arrows.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group: g, update };
}

// ---------- 马头琴 player: seated musician, bow sawing, left-hand fingers stopping the strings ----------
export function createMatouqin(pos) {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.userData.hotspot = 'matouqin';
  const R = buildHuman({ colors: { deel: '#8c2a22', trim: '#D9A441', sash: '#1F4E8C', hat: '#1F4E8C', hatTrim: '#5b4130', ribbon: '#B8332B' }, hat: 'fur', fingers: true, mustache: true });
  R.bone('base', null, 0, 0, 0); R.bone('inst', 'base', 0.02, 0.35, 0.3); R.bone('mbow', null, 0, 0, 0);
  const A = (b, geo, col, m) => R.add(b, geo, col, m), sg = SEG + 2;
  // felt rug + low stool
  A('base', T(G.cyl(0.95, 0.95, 0.014, sg + 6), 0, 0.008, 0.1), '#7a2a22');
  A('base', T(new THREE.TorusGeometry(0.88, 0.022, 4, sg + 6), 0, 0.016, 0.1, Math.PI / 2, 0, 0, 1, 1, 0.4), '#D9A441');
  A('base', T(G.box(0.5, 0.05, 0.36), 0, 0.4, -0.06), '#a63a25');
  A('base', T(G.box(0.52, 0.012, 0.38), 0, 0.428, -0.06), '#D9A441', 1);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.08], [0.2, 0.08]]) A('base', T(G.box(0.045, 0.38, 0.045), x, 0.19, z), '#7a2a1a');
  // the instrument (inst-local: bottom centre at origin, strings face +z)
  const inst = R.B.inst; inst.rotation.set(-0.26, 0, -0.2);
  const s2 = Math.SQRT2;
  A('inst', T(G.cyl(0.3 / s2, 0.36 / s2, 0.42, 4), 0, 0.21, 0, 0, Math.PI / 4, 0, 1, 1, 0.42), '#5c2a17');
  A('inst', T(G.box(0.29, 0.37, 0.006), 0, 0.21, 0.068), '#d8c49a');
  A('inst', T(G.cyl(0.055, 0.055, 0.004, sg), 0, 0.28, 0.072, Math.PI / 2, 0, 0), '#D9A441', 1);
  A('inst', T(G.box(0.045, 0.8, 0.036), 0, 0.8, 0), '#2b140c');
  A('inst', T(G.box(0.04, 0.72, 0.008), 0, 0.78, 0.021), '#1a0c07');
  A('inst', T(G.box(0.065, 0.2, 0.055), 0, 1.28, 0), '#5c2a17');
  for (const y of [1.24, 1.32]) A('inst', T(G.cyl(0.012, 0.012, 0.2, 6), 0, y, 0, 0, 0, Math.PI / 2), '#c7a46a');
  // carved horse head
  A('inst', T(G.cyl(0.032, 0.04, 0.12, sg), 0, 1.43, -0.005, -0.15, 0, 0), '#2f6b5a');
  A('inst', T(G.sph(1, sg), 0, 1.52, 0.035, 0.75, 0, 0, 0.034, 0.04, 0.075), '#2f6b5a');
  A('inst', T(G.sph(1, sg), 0, 1.485, 0.1, 0.4, 0, 0, 0.027, 0.03, 0.038), '#2f6b5a');
  for (const sx of [-1, 1]) { A('inst', T(G.cone(0.014, 0.055, 5), sx * 0.016, 1.575, 0.0, -0.3, 0, 0), '#2f6b5a'); A('inst', T(G.sph(0.007, 5), sx * 0.03, 1.535, 0.06), '#D9A441', 1); }
  A('inst', T(G.box(0.012, 0.14, 0.04), 0, 1.47, -0.035, -0.25, 0, 0), '#D9A441', 1);
  for (const x of [-0.009, 0.009]) A('inst', T(G.box(0.003, 0.98, 0.003), x, 0.7, 0.09), '#efe6d0');
  A('inst', T(G.box(0.07, 0.03, 0.018), 0, 0.22, 0.082), '#D9A441', 1);
  // bow: stick + hair (bow-local: frog at origin, along +x)
  A('mbow', T(G.cyl(0.006, 0.0045, 0.76, 5), 0.38, 0.03, 0, 0, 0, -Math.PI / 2), '#3b1d10');
  A('mbow', T(G.box(0.06, 0.03, 0.02), 0.02, 0.015, 0), '#1a0c07');
  A('mbow', T(G.box(0.72, 0.003, 0.012), 0.38, 0.0, 0), '#ece3cf');
  const body = R.skinned(rigMat, 1.5); body.castShadow = true; g.add(body);
  const B = R.B;
  const V = () => new THREE.Vector3();
  const tmp = V(), tmp2 = V(), S = V(), xd = V(), H = V(), q = new THREE.Quaternion(), qb = new THREE.Quaternion();
  let note = 0.5, noteT = 0, noteTarget = 0.5, finger = 0, phraseSeed = Math.random() * 10;
  function update(t) {
    body.updateWorldMatrix(true, false);
    const sway = Math.sin(t * 0.55 + phraseSeed) * 0.05, beat = Math.sin(t * 2.6);
    B.hips.position.set(0, 0.5, -0.07); B.hips.rotation.set(-0.06, 0.05, sway * 0.4);
    B.spine.rotation.set(0.1 + beat * 0.01, 0, sway * 0.5); B.chest.rotation.set(0.06, -0.08, sway * 0.3);
    B.neck.rotation.set(0.12, 0.25, 0.1 + sway); B.head.rotation.set(0.12 + beat * 0.03, 0.15, 0.08);
    for (const [k, sx] of SIDE_KEYS) {
      ik2(B['thigh' + k], B['knee' + k], B['foot' + k], body.localToWorld(tmp.set(sx * 0.25, 0.085, 0.4)), body.localToWorld(tmp2.set(sx * 0.6, 1.0, 1.5)), true);
      setWorldQuat(B['foot' + k], qb.setFromAxisAngle(AY, sx * 0.25).premultiply(body.getWorldQuaternion(q)));
    }
    // melody: left hand shifts along the neck, a finger presses
    if (t > noteT) { noteT = t + 0.32 + Math.random() * 0.55; noteTarget = 0.25 + Math.random() * 0.6; finger = (Math.random() * 3) | 0; }
    note += (noteTarget - note) * 0.18;
    B.inst.updateWorldMatrix(true, false);
    const nk = body.worldToLocal(B.inst.localToWorld(tmp.set(0, 0.62 + note * 0.42, 0.0)));
    ik2(B.armL, B.elbowL, B.handL, body.localToWorld(tmp2.copy(nk).add(H.set(0.085, -0.05, -0.02))), body.localToWorld(H.set(0.9, 0.5, 0.2)));
    setWorldQuat(B.handL, basisQuat(tmp.set(0, 1, -0.2), tmp2.set(0.2, -0.2, -1), q).premultiply(body.getWorldQuaternion(qb)));
    for (let i = 0; i < 3; i++) B['finger' + i].rotation.set(-(0.5 + (i === finger ? 0.9 : 0.25) + 0.08 * Math.sin(t * 12 + i)), 0, 0);
    // bow: hair crosses the strings at S, stroke alternates
    const stroke = 0.37 + 0.25 * Math.sin(t * (Math.PI / 1.5) + Math.sin(t * 0.7) * 0.6);
    S.copy(body.worldToLocal(B.inst.localToWorld(tmp.set(0, 0.42, 0.095))));
    xd.set(1, -0.06, -0.3).normalize();
    H.copy(S).addScaledVector(xd, -stroke).add(tmp.set(0, 0.0, 0.01));
    B.mbow.position.copy(H); B.mbow.quaternion.copy(basisQuat(xd, tmp.set(0, 1, 0.25), q));
    ik2(B.armR, B.elbowR, B.handR, body.localToWorld(tmp.copy(H).add(tmp2.set(-0.03, 0.02, -0.05))), body.localToWorld(tmp2.set(-0.9, -0.3, 0.1)));
  }
  update(0);
  extraUpdaters.push(update);
  return { group: g, update };
}

export function createSheep(center, n = 46) {
  const body = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std('#ece4d4', 1, 0, { flatShading: true }), n);
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), std('#2d2420', 0.8, 0, { flatShading: true }), n);
  const d = new THREE.Object3D();
  const sheep = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 9;
    sheep.push({ x: center.x + Math.cos(a) * r, z: center.y + Math.sin(a) * r * 0.7, yaw: Math.random() * 6.28, ph: Math.random() * 10 });
  }
  function update(t) {
    sheep.forEach((s, i) => {
      const y = heightAt(s.x, s.z);
      const graze = Math.max(0, Math.sin(t * 0.6 + s.ph));
      d.position.set(s.x, y + 0.42, s.z); d.rotation.set(0, s.yaw, 0); d.scale.set(0.55, 0.36, 0.32); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
      d.position.set(s.x + Math.cos(s.yaw) * 0.55, y + 0.5 - graze * 0.25, s.z - Math.sin(s.yaw) * 0.55);
      d.scale.set(0.16, 0.13, 0.12); d.updateMatrix(); head.setMatrixAt(i, d.matrix);
    });
    body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
  }
  update(0);
  body.castShadow = head.castShadow = true;
  const group = new THREE.Group(); group.add(body, head);
  return { group, update };
}
