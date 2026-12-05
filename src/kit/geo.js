// kit/geo.js — geometry helpers shared by every module (ported from menggu-steppe props.js / ger.js).
// Exports:
//   rnd(seed) → () => [0,1)            deterministic mulberry32 PRNG
//   canvasTex(w, h, draw(g, w, h), {repeat:[x,y]|number, srgb=true, aniso=8}) → CanvasTexture
//   G.{lathe, sph, cyl, box, cone, rod, plane, torus}   BufferGeometry factories (G.rod(a,b,ra,rb,seg) = tapered rod a→b)
//   TG(geo, x,y,z, rx,ry,rz, sx,sy,sz) → geo     scale → rotate (XYZ) → translate, in place (= menggu props.js T)
//   TM(x,y,z, rx,ry,rz, sx,sy,sz) → Matrix4        (= menggu ger.js T);  mul(a,b) → a·b
//   paint(geo, color, metal=0) → geo               strip to position+normal, rgba colour (alpha = 1 − metal)
//   mergePainted([[geo, color, metal], ...]) → geo
//   Batch: new Batch().add(geo, color, matrix?, uvRect?) … .mesh(material, cast, receive) → Mesh (vertex colours + uv; uvRect = [u0,v0,u1,v1] atlas region)
//   instanced(geo, mat, transforms[{x,y,z,ry,s|sx,sy,sz,rx,rz}], {colors[], castShadow, receiveShadow}) → InstancedMesh
//   scatter({center:{x,z}=0, r, n, minDist=0, mask(x,z)→bool, seed=1, sMin=0.8, sMax=1.2}) → [{x, z, ry, s}] (Poisson-ish, local to center)
//   noise2(x, z), fbm2(x, z, oct) — cheap value noise for masks
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rnd(seed = 1) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every kit-made texture (canvasTex, crowd palettes) with a sequence number: core's region loader frees the ones made during a
 *  region's create() when it unloads it (factories like feltWallTex() are not reachable from the scene once materials are merged). */
export const TEX_LOG = new Set(); let texSeq = 0;
export const texSeq0 = () => texSeq;
export function logTex(t) { t.userData.kitSeq = ++texSeq; TEX_LOG.add(t); return t; }
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = logTex(new THREE.CanvasTexture(c));
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = o.aniso ?? 8;
  if (o.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const r = Array.isArray(o.repeat) ? o.repeat : [o.repeat, o.repeat];
    t.repeat.set(r[0], r[1]);
  }
  return t;
}

const AY = new THREE.Vector3(0, 1, 0);
const V2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
export const G = {
  lathe: (pts, seg, ps = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(V2(pts), seg, ps, pl),
  sph: (r, seg, ...a) => new THREE.SphereGeometry(r, seg, Math.max(3, Math.round(seg * 0.6)), ...a),
  cyl: (rt, rb, h, seg, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  cone: (r, h, seg) => new THREE.ConeGeometry(r, h, seg),
  plane: (w, h, sw = 1, sh = 1) => new THREE.PlaneGeometry(w, h, sw, sh),
  torus: (r, tube, rs, ts, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, rs, ts, arc),
  rod: (a, b, ra, rb, seg) => {
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length();
    const g = new THREE.CylinderGeometry(rb, ra, l, seg, 1);
    g.translate(0, l / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AY, D.normalize()));
    return g.translate(A.x, A.y, A.z);
  },
};

const _m4 = new THREE.Matrix4(), _eu = new THREE.Euler();
export function TG(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  g.scale(sx, sy, sz);
  if (rx || ry || rz) g.applyMatrix4(_m4.makeRotationFromEuler(_eu.set(rx, ry, rz)));
  return g.translate(x, y, z);
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export function TM(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_eu.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
export const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);

export function paint(geo, color, metal = 0) {
  const g = geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, col = new Float32Array(n * 4);
  _c.set(color);
  for (let i = 0; i < n; i++) { col[i * 4] = _c.r; col[i * 4 + 1] = _c.g; col[i * 4 + 2] = _c.b; col[i * 4 + 3] = 1 - metal; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  return g;
}
export const mergePainted = (list) => mergeGeometries(list.map(([g, c, m]) => paint(g, c, m)), false);

export class Batch {
  constructor() { this.geos = []; }
  add(geo, color, m, reg) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (reg) {
      const uv = g.attributes.uv;
      for (let i = 0; i < n; i++) uv.setXY(i, reg[0] + uv.getX(i) * (reg[2] - reg[0]), reg[1] + uv.getY(i) * (reg[3] - reg[1]));
    }
    if (m) g.applyMatrix4(m);
    _c.set(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.clearGroups();
    this.geos.push(g);
    if (g !== geo) geo.dispose();
    return this;
  }
  get size() { return this.geos.length; }
  mesh(mat, cast = false, receive = true) {
    if (!this.geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(this.geos), mat);
    this.geos.forEach((g) => g.dispose()); this.geos = [];
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}

const _o = new THREE.Object3D();
export function instanced(geo, mat, transforms, o = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, transforms.length));
  transforms.forEach((t, i) => {
    _o.position.set(t.x || 0, t.y || 0, t.z || 0);
    _o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
    const s = t.s ?? 1; _o.scale.set(t.sx ?? s, t.sy ?? s, t.sz ?? s);
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    if (o.colors) mesh.setColorAt(i, _c.set(o.colors[i % o.colors.length]));
  });
  mesh.count = transforms.length;
  mesh.castShadow = !!o.castShadow; mesh.receiveShadow = o.receiveShadow ?? true;
  mesh.computeBoundingSphere();
  return mesh;
}

// value noise
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm2(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise2(x * f, y * f); f *= 2; a *= 0.5; } return s; }

// Poisson-ish scatter in a disc via a hash grid. Coordinates relative to center.
export function scatter({ center = { x: 0, z: 0 }, r = 10, n = 50, minDist = 0, mask = null, seed = 1, sMin = 0.8, sMax = 1.2, rMin = 0 } = {}) {
  const R = rnd(seed), out = [], cell = minDist > 0 ? minDist : 1, grid = new Map();
  const key = (x, z) => ((Math.floor(x / cell) + 4096) << 13) ^ (Math.floor(z / cell) + 4096);
  const ok = (x, z) => {
    if (minDist <= 0) return true;
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = grid.get(((cx + i + 4096) << 13) ^ (cz + j + 4096));
      if (l) for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 < minDist * minDist) return false;
    }
    return true;
  };
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(rMin * rMin / (r * r) + R() * (1 - rMin * rMin / (r * r))) * r;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (mask && !mask(x + center.x, z + center.z)) continue;
    if (!ok(x, z)) continue;
    const p = { x, z, ry: R() * Math.PI * 2, s: sMin + (sMax - sMin) * R() };
    out.push(p);
    if (minDist > 0) { const k = key(x, z); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
  }
  return out;
}
