// features/traffic.js — TRAFFIC (W4): travel and trade on the six roads between the market and the regions.
// Caravans walk the ROADS polylines (contracts) in both directions: at each end (market edge r ≈ 34 m, region border + 5 m) a group
// stops, rests, turns round on the spot, changes lane and walks back, so nothing ever pops in or clips into a region or the market.
// Three static trade scenes sit beside the roads at the market edge (unloading camels, 茶马互市 hand-over, a hitching-post rest).
// Cards: content/traffic.js (namespace 'traffic'); one hotspot proxy per card follows its group (tour + framing), the instanced meshes
// map each instance to its group's card via userData.hotspotFor.
//
// Cost (PLAN §3.1): 4 InstancedMeshes = 4 draw calls (+4 shadow on desktop tier 2): animals · people · packs · vehicles.
//   Every mesh is one fixed topology "morphed" per kind in the vertex shader: per-kind vertex positions/normals/colours/pivots live in a
//   float DataTexture (texelFetch by gl_VertexID), so camels, horses, yaks, mules, donkeys and oxen share one call and one triangle count
//   (~250 tris/animal, ~160/person, ~70/pack, ~240/vehicle). Gaits are vertex-animated (legs swing about their hip pivot from a per-instance
//   gait cycle). Only groups within range and inside the view frustum are written (nearest first; phone cap 7 groups at tier 0, 10 at
//   tier 1, ≤ 14k tris); others only advance one scalar. No per-frame allocation. `?notraffic` disables the layer.
import * as THREE from 'three';
import { ROADS, REGIONS, MARKET, LOD, TIERS } from '../contracts.js';
import { COSTUMES } from '../kit/costumes.js';
import { CARDS } from '../content/traffic.js';

const NS = 'traffic';
const LANE = 1.3;                 // m: lane centre from the road centreline (keep right)
const MARKET_END_R = 34;          // m from the market centre: turn-round point (outside stalls r ≤ 26, market R 30)
const REGION_END_PAD = 5;         // m outside a region's border radius R
const RANGE = { phone: 200, desk: 360 };
const CAPS = { 0: { groups: 7, tris: 14000 }, 1: { groups: 10, tris: 14000 }, 2: { groups: 99, tris: 40000 } };

// ---------------------------------------------------------------- morph-mesh builder
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color();
function xf(t = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
  _e.set(r[0], r[1], r[2], 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_v.set(t[0], t[1], t[2]), _q.clone(), _s.set(s[0], s[1], s[2]));
}
/** prims: [{ name, g (indexed geometry), part, pivot:[x,y,z] (prim-local) }]
 *  kinds: [{ <primName>: { t, s, r, c, pv? (absolute pivot) } }] — a prim missing from a kind collapses to a point. */
function buildMorph(prims, kinds) {
  let nv = 0, ni = 0;
  for (const p of prims) { nv += p.g.attributes.position.count; ni += p.g.index.count; }
  const K = kinds.length, W = nv, H = K * 4;
  const tex = new Float32Array(W * H * 4);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), part = new Float32Array(nv);
  const idx = new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const p of prims) {
    const gp = p.g.attributes.position, gn = p.g.attributes.normal, n = gp.count, ia = p.g.index.array;
    for (let i = 0; i < ia.length; i++) idx[io++] = ia[i] + vo;
    for (let k = 0; k < K; k++) {
      const sp = kinds[k][p.name];
      const m = sp ? xf(sp.t, sp.s, sp.r) : new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
      _n.getNormalMatrix(m);
      _c.set(sp && sp.c ? sp.c : '#808080');
      const pv = sp && sp.pv ? _s.set(sp.pv[0], sp.pv[1], sp.pv[2]) : _s.set(p.pivot[0], p.pivot[1], p.pivot[2]).applyMatrix4(m);
      const pvx = pv.x, pvy = pv.y, pvz = pv.z;
      for (let i = 0; i < n; i++) {
        const v = vo + i;
        _v.fromBufferAttribute(gp, i).applyMatrix4(m);
        let o = ((k * 4) * W + v) * 4; tex[o] = _v.x; tex[o + 1] = _v.y; tex[o + 2] = _v.z; tex[o + 3] = 1;
        if (k === 0) { pos[v * 3] = _v.x; pos[v * 3 + 1] = _v.y; pos[v * 3 + 2] = _v.z; }
        _v.fromBufferAttribute(gn, i).applyMatrix3(_n).normalize();
        o = ((k * 4 + 1) * W + v) * 4; tex[o] = _v.x; tex[o + 1] = _v.y; tex[o + 2] = _v.z;
        if (k === 0) { nor[v * 3] = _v.x; nor[v * 3 + 1] = _v.y; nor[v * 3 + 2] = _v.z; col[v * 3] = _c.r; col[v * 3 + 1] = _c.g; col[v * 3 + 2] = _c.b; }
        o = ((k * 4 + 2) * W + v) * 4; tex[o] = _c.r; tex[o + 1] = _c.g; tex[o + 2] = _c.b;
        o = ((k * 4 + 3) * W + v) * 4; tex[o] = pvx; tex[o + 1] = pvy; tex[o + 2] = pvz;
      }
    }
    for (let i = 0; i < n; i++) part[vo + i] = p.part;
    vo += n;
    p.g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const dt = new THREE.DataTexture(tex, W, H, THREE.RGBAFormat, THREE.FloatType);
  dt.magFilter = dt.minFilter = THREE.NearestFilter; dt.generateMipmaps = false; dt.needsUpdate = true;
  return { g, tex: dt, tris: ni / 3 };
}

// per-mesh pose GLSL (body of kitPose(inout vec3 P, inout vec3 N, vec3 pv, float part)); iA = (cycle, amp, kind, pose)
const ROT = /* glsl */`
vec3 tRotX(vec3 p, vec3 c, float a) { vec3 q = p - c; float s = sin(a), k = cos(a); return c + vec3(q.x, q.y * k - q.z * s, q.y * s + q.z * k); }
vec3 tRotZ(vec3 p, vec3 c, float a) { vec3 q = p - c; float s = sin(a), k = cos(a); return c + vec3(q.x * k - q.y * s, q.x * s + q.y * k, q.z); }
vec3 nRotX(vec3 n, float a) { float s = sin(a), k = cos(a); return vec3(n.x, n.y * k - n.z * s, n.y * s + n.z * k); }
vec3 nRotZ(vec3 n, float a) { float s = sin(a), k = cos(a); return vec3(n.x * k - n.y * s, n.x * s + n.y * k, n.z); }`;
const POSE = {
  // parts: 0 body · 1 neck · 2 head · 3 FL · 4 FR · 5 BL · 6 BR · 7 hump · 8 tail · 9 horns/ears · 10 hair skirt
  animal: /* glsl */`
    float ph = iA.x * 6.2832, amp = iA.y, kneel = step(0.5, iA.w);
    if (part > 2.5 && part < 6.5) {
      float o = (part < 3.5 || part > 5.5) ? 0.0 : 3.1416;
      float a = sin(ph + o) * 0.42 * amp;
      P = tRotX(P, pv, a); N = nRotX(N, a);
      P = mix(P, pv + (P - pv) * vec3(1.0, 0.3, 1.0), kneel);
    } else {
      P.y += abs(sin(ph)) * 0.05 * amp;
      if (part > 0.5 && part < 2.5 || part > 8.5 && part < 9.5) { float a = sin(ph * 2.0) * 0.05 * amp + (1.0 - amp) * 0.12 * sin(uKT * 0.4 + iA.z * 3.0); P = tRotX(P, pv, a); N = nRotX(N, a); }
      if (part > 7.5 && part < 8.5) { float a = sin(uKT * 1.7 + iA.x * 9.0) * 0.22; P = tRotZ(P, pv, a); N = nRotZ(N, a); }
    }
    P.y -= kneel * 0.85;`,
  // parts: 0 torso · 1 head · 2 hat · 3 armL · 4 armR · 5 legL · 6 legR · 7 sash ; pose 0 walk · 1 ride · 2 stand · 3 pole · 4 give · 5 sit
  person: /* glsl */`
    float ph = iA.x * 6.2832, amp = iA.y, pose = iA.w;
    bool L = part > 4.5 && part < 5.5 || part > 2.5 && part < 3.5;
    if (part > 4.5 && part < 6.5) {
      float a = 0.0, z = 0.0;
      if (pose < 0.5 || pose > 2.5 && pose < 4.5) a = sin(ph + (L ? 0.0 : 3.1416)) * 0.5 * amp;
      else if (pose < 1.5) { a = -0.55; z = L ? 0.5 : -0.5; }
      else if (pose > 4.5) a = -1.45;
      P = tRotX(P, pv, a); N = nRotX(N, a); P = tRotZ(P, pv, z); N = nRotZ(N, z);
    } else if (part > 2.5 && part < 4.5) {
      float a = 0.0;
      if (pose < 0.5) a = sin(ph + (L ? 3.1416 : 0.0)) * 0.4 * amp;
      else if (pose < 1.5) a = -0.75;
      else if (pose < 2.5) a = 0.05 * sin(uKT * 0.8 + iA.x);
      else if (pose < 3.5) a = L ? sin(ph + 3.1416) * 0.4 * amp : -2.5;
      else if (pose < 4.5) a = -1.15 + 0.08 * sin(uKT * 1.3);
      else a = L ? -0.4 : -0.9;
      P = tRotX(P, pv, a); N = nRotX(N, a);
    }
    if (pose < 0.5 || pose > 2.5 && pose < 3.5) P.y += abs(sin(ph * 2.0)) * 0.03 * amp;
    if (pose > 4.5) P.y -= 0.45;`,
  // parts: 0 static · 1 swinging basket (pivot = hook)
  pack: /* glsl */`
    if (part > 0.5) { float a = sin(iA.x * 12.566) * 0.12 * iA.y; P = tRotX(P, pv, a); N = nRotX(N, a); }`,
  // parts: 0 static · 1 wheel (iA.x = wheel angle, rad)
  vehicle: /* glsl */`
    if (part > 0.5) { P = tRotX(P, pv, iA.x); N = nRotX(N, iA.x); }`,
};

function morphMaterial(tex, body, key, depth) {
  const U = { uK: { value: tex }, uKT: TIME };
  const head = /* glsl */`
uniform highp sampler2D uK; uniform float uKT;
attribute float aPart; attribute vec4 iA; attribute vec3 iT;
${ROT}
void kitMorph(out vec3 P, out vec3 N, out vec3 C) {
  int K = int(iA.z + 0.5) * 4, v = gl_VertexID;
  P = texelFetch(uK, ivec2(v, K), 0).xyz; N = texelFetch(uK, ivec2(v, K + 1), 0).xyz;
  C = texelFetch(uK, ivec2(v, K + 2), 0).rgb * iT; vec3 pv = texelFetch(uK, ivec2(v, K + 3), 0).xyz; float part = aPart;
  ${body}
}`;
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head);
    if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 kP, kN, kC; kitMorph(kP, kN, kC);\nvec3 transformed = kP;');
    else s.vertexShader = s.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\nvec3 kP, kN, kC; kitMorph(kP, kN, kC); vColor = kC;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = kN;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = kP;');
  };
  m.customProgramCacheKey = () => key + (depth ? '-d' : '');
  return m;
}
const TIME = { value: 0 };

// ---------------------------------------------------------------- geometry: prims + kinds
const box = () => new THREE.BoxGeometry(1, 1, 1);
const sph = (w, h) => new THREE.SphereGeometry(0.5, w, h);
const cyl = (n, open = false, rt = 0.5, rb = 0.5) => new THREE.CylinderGeometry(rt, rb, 1, n, 1, open);
const cone = (n) => new THREE.ConeGeometry(0.5, 1, n, 1);
const TOP = [0, 0.5, 0], MID = [0, 0, 0];

// animals (face +z, ground y = 0)
const ANIMAL_PRIMS = [
  { name: 'body', g: sph(8, 5), part: 0, pivot: MID }, { name: 'neck', g: cyl(5, true), part: 1, pivot: MID },
  { name: 'head', g: box(), part: 2, pivot: MID },
  { name: 'FL', g: box(), part: 3, pivot: TOP }, { name: 'FR', g: box(), part: 4, pivot: TOP },
  { name: 'BL', g: box(), part: 5, pivot: TOP }, { name: 'BR', g: box(), part: 6, pivot: TOP },
  { name: 'humpA', g: sph(6, 4), part: 7, pivot: MID }, { name: 'humpB', g: sph(6, 4), part: 7, pivot: MID },
  { name: 'tail', g: box(), part: 8, pivot: TOP },
  { name: 'hornL', g: cone(4), part: 9, pivot: MID }, { name: 'hornR', g: cone(4), part: 9, pivot: MID },
  { name: 'skirt', g: cyl(7, true, 0.42, 0.5), part: 10, pivot: MID },
];
/** One quadruped spec. o: body [y, w, h, len], hip, leg (width), legX, legZ, neck {t,s,r}, head {t,s,r}, col, … */
function quad(o) {
  const [by, bw, bh, bl] = o.body, c = o.col, lc = o.legCol || c, hc = o.headCol || c;
  const k = {
    body: { t: [0, by, 0], s: [bw, bh, bl], c },
    neck: { t: o.neck.t, s: o.neck.s, r: o.neck.r, c: hc, pv: o.nb },
    head: { t: o.head.t, s: o.head.s, r: o.head.r || [0, 0, 0], c: hc, pv: o.nb },
    tail: { t: [0, o.tailY, -bl * 0.48], s: [o.tailW || 0.08, o.tailL, o.tailW || 0.08], r: [-0.3, 0, 0], c: o.tailCol || lc },
  };
  for (const [nm, sx, sz] of [['FL', 1, 1], ['FR', -1, 1], ['BL', 1, -1], ['BR', -1, -1]]) {
    k[nm] = { t: [sx * o.legX, o.hip / 2, sz * o.legZ], s: [o.leg, o.hip, o.leg * 1.1], c: lc };
  }
  if (o.humps) { k.humpA = { t: o.humps[0].t, s: o.humps[0].s, c }; if (o.humps[1]) k.humpB = { t: o.humps[1].t, s: o.humps[1].s, c }; }
  if (o.horns) { const h = o.horns; k.hornL = { t: [h.x, h.y, h.z], s: h.s, r: [h.rx || 0, 0, -h.rz], c: h.c, pv: o.nb }; k.hornR = { t: [-h.x, h.y, h.z], s: h.s, r: [h.rx || 0, 0, h.rz], c: h.c, pv: o.nb }; }
  if (o.skirt) k.skirt = { t: [0, o.skirt[0], 0], s: [o.skirt[1], o.skirt[2], o.skirt[3]], c: o.skirtCol || c };
  return k;
}
const HORSE = (col, legCol) => quad({
  body: [1.15, 0.5, 0.62, 1.45], hip: 1.0, leg: 0.12, legX: 0.15, legZ: 0.5, col, legCol, headCol: col, tailCol: legCol || '#1c1410', tailY: 1.28, tailL: 0.7, tailW: 0.11,
  nb: [0, 1.3, 0.6], neck: { t: [0, 1.5, 0.78], s: [0.2, 0.72, 0.34], r: [0.55, 0, 0] }, head: { t: [0, 1.78, 1.08], s: [0.18, 0.22, 0.52], r: [0.55, 0, 0] },
  horns: { x: 0.06, y: 2.0, z: 0.95, s: [0.06, 0.14, 0.06], rz: 0.15, c: col }, skirt: [1.62, 0.07, 0.42, 0.55], skirtCol: legCol || '#1c1410', // mane
});
// kind index order matters (iA.z)
const ANIMALS = {
  camel: {
    k: 0, saddle: 1.98, half: 0.88, stride: 2.6, spec: quad({
      body: [1.55, 0.86, 0.82, 1.75], hip: 1.36, leg: 0.17, legX: 0.25, legZ: 0.58, col: '#b48c5c', headCol: '#a8804f', tailY: 1.55, tailL: 0.5,
      nb: [0, 1.62, 0.78], neck: { t: [0, 1.82, 1.12], s: [0.26, 0.82, 0.3], r: [0.75, 0, 0] }, head: { t: [0, 2.12, 1.5], s: [0.22, 0.24, 0.52], r: [0.2, 0, 0] },
      humps: [{ t: [0, 2.0, 0.42], s: [0.5, 0.62, 0.5] }, { t: [0, 2.0, -0.4], s: [0.52, 0.6, 0.52] }],
      horns: { x: 0.07, y: 2.28, z: 1.36, s: [0.05, 0.1, 0.05], rz: 0.3, c: '#8a6440' }, skirt: [1.62, 0.3, 0.5, 0.3], skirtCol: '#8e6a42', // shaggy neck beard
    }),
  },
  horse: { k: 1, saddle: 1.44, half: 0.72, stride: 2.2, spec: HORSE('#6b4026', '#2a1c14') },
  horseD: { k: 2, saddle: 1.44, half: 0.72, stride: 2.2, spec: HORSE('#2c2422', '#1a1412') },
  horseG: { k: 3, saddle: 1.44, half: 0.72, stride: 2.2, spec: HORSE('#bdb4a6', '#7a7268') },
  yak: {
    k: 4, saddle: 1.5, half: 0.78, stride: 1.6, spec: quad({
      body: [1.05, 0.74, 0.84, 1.55], hip: 0.78, leg: 0.16, legX: 0.22, legZ: 0.5, col: '#221a17', headCol: '#2a201b', tailY: 1.2, tailL: 0.62, tailW: 0.14,
      nb: [0, 1.05, 0.7], neck: { t: [0, 1.1, 0.82], s: [0.42, 0.42, 0.4], r: [1.2, 0, 0] }, head: { t: [0, 0.95, 1.05], s: [0.32, 0.34, 0.44], r: [0.35, 0, 0] },
      humps: [{ t: [0, 1.42, 0.38], s: [0.6, 0.42, 0.62] }],
      horns: { x: 0.18, y: 1.17, z: 1.02, s: [0.08, 0.38, 0.08], rz: 0.95, c: '#d8cfbf' }, skirt: [0.72, 0.8, 0.52, 1.42], skirtCol: '#1a1412',
    }),
  },
  mule: {
    k: 5, saddle: 1.33, half: 0.64, stride: 1.8, spec: quad({
      body: [1.05, 0.48, 0.56, 1.3], hip: 0.92, leg: 0.11, legX: 0.14, legZ: 0.45, col: '#4e3626', legCol: '#3a281c', tailY: 1.16, tailL: 0.6,
      nb: [0, 1.18, 0.55], neck: { t: [0, 1.36, 0.72], s: [0.19, 0.62, 0.3], r: [0.6, 0, 0] }, head: { t: [0, 1.6, 0.98], s: [0.19, 0.22, 0.5], r: [0.6, 0, 0] },
      horns: { x: 0.07, y: 1.86, z: 0.86, s: [0.07, 0.3, 0.05], rz: 0.25, c: '#4e3626' },
    }),
  },
  donkey: {
    k: 6, saddle: 1.1, half: 0.52, stride: 1.4, spec: quad({
      body: [0.86, 0.42, 0.48, 1.05], hip: 0.74, leg: 0.1, legX: 0.12, legZ: 0.36, col: '#8c837a', legCol: '#6a625a', headCol: '#958c83', tailY: 0.96, tailL: 0.5,
      nb: [0, 0.98, 0.45], neck: { t: [0, 1.12, 0.58], s: [0.17, 0.5, 0.26], r: [0.6, 0, 0] }, head: { t: [0, 1.32, 0.8], s: [0.18, 0.2, 0.44], r: [0.6, 0, 0] },
      horns: { x: 0.07, y: 1.58, z: 0.7, s: [0.07, 0.32, 0.05], rz: 0.25, c: '#7a7168' },
    }),
  },
  ox: {
    k: 7, saddle: 1.5, half: 0.82, stride: 1.7, spec: quad({
      body: [1.12, 0.74, 0.8, 1.62], hip: 0.86, leg: 0.16, legX: 0.22, legZ: 0.52, col: '#6e4a2e', legCol: '#5a3a24', tailY: 1.3, tailL: 0.75, tailW: 0.06,
      nb: [0, 1.2, 0.74], neck: { t: [0, 1.2, 0.9], s: [0.42, 0.44, 0.42], r: [1.1, 0, 0] }, head: { t: [0, 1.1, 1.15], s: [0.32, 0.34, 0.46], r: [0.5, 0, 0] },
      horns: { x: 0.17, y: 1.36, z: 1.1, s: [0.07, 0.3, 0.07], rz: 0.85, rx: 0.5, c: '#d6ccb8' }, humps: [{ t: [0, 1.45, 0.5], s: [0.5, 0.3, 0.5] }],
    }),
  },
};

// people (feet at y = 0, face +z)
const PERSON_PRIMS = [
  { name: 'torso', g: cyl(6, false, 0.4, 0.5), part: 0, pivot: MID }, { name: 'head', g: sph(6, 4), part: 1, pivot: MID },
  { name: 'hatA', g: cyl(6), part: 2, pivot: MID }, { name: 'hatB', g: cone(8), part: 2, pivot: MID },
  { name: 'armL', g: box(), part: 3, pivot: TOP }, { name: 'armR', g: box(), part: 4, pivot: TOP },
  { name: 'legL', g: box(), part: 5, pivot: TOP }, { name: 'legR', g: box(), part: 6, pivot: TOP },
  { name: 'sash', g: cyl(6, true), part: 7, pivot: MID },
];
function person(id, o = {}) {
  const C = (COSTUMES[id] || COSTUMES.neutral).m.colors;
  const top = o.top || C.robe || C.top, len = o.len ?? 1; // len 1 = long robe to the shin, 0 = short tunic
  const hem = 0.85 - 0.5 * len, ty = (1.46 + hem) / 2, th = 1.46 - hem;
  const k = {
    torso: { t: [0, ty, 0], s: [0.46, th, 0.34], c: top },
    head: { t: [0, 1.6, 0], s: [0.22, 0.25, 0.23], c: C.skin },
    armL: { t: [0.25, 1.12, 0], s: [0.1, 0.62, 0.11], c: o.sleeve || top, pv: [0.25, 1.42, 0] },
    armR: { t: [-0.25, 1.12, 0], s: [0.1, 0.62, 0.11], c: o.sleeve || top, pv: [-0.25, 1.42, 0] },
    legL: { t: [0.1, 0.43, 0], s: [0.13, 0.86, 0.15], c: o.legs || C.legs, pv: [0.1, 0.86, 0] },
    legR: { t: [-0.1, 0.43, 0], s: [0.13, 0.86, 0.15], c: o.legs || C.legs, pv: [-0.1, 0.86, 0] },
    sash: { t: [0, 1.0, 0], s: [0.45, 0.08, 0.34], c: o.sash || C.sash },
  };
  Object.assign(k, o.hat);
  return k;
}
const PEOPLE = {
  weiwuer: { k: 0, spec: person('weiwuer', { hat: { hatA: { t: [0, 1.74, 0], s: [0.22, 0.1, 0.22], r: [0, 0.4, 0], c: '#173322' } } }) },                    // doppa
  menggu: { k: 1, spec: person('menggu', { hat: { hatA: { t: [0, 1.73, 0], s: [0.25, 0.09, 0.25], c: '#B8332B' }, hatB: { t: [0, 1.84, 0], s: [0.2, 0.16, 0.2], c: '#B8332B' } } }) },
  han: { k: 2, spec: person('han', { len: 0, top: '#3d4f6e', legs: '#2c2a28', sash: '#2c2a28', hat: { hatB: { t: [0, 1.8, 0], s: [0.66, 0.22, 0.66], c: '#c9a86a' } } }) }, // 斗笠
  hui: { k: 3, spec: person('hui', { len: 0.3, sash: '#1c1c20', hat: { hatA: { t: [0, 1.74, 0], s: [0.23, 0.1, 0.23], c: '#f6f5f0' } } }) },          // white cap
  zang: { k: 4, spec: person('zang', { hat: { hatA: { t: [0, 1.76, 0], s: [0.27, 0.15, 0.27], c: '#C9A227' }, hatB: { t: [0, 1.7, 0], s: [0.44, 0.06, 0.44], c: '#5a3a22' } } }) }, // fur hat
  man: { k: 5, spec: person('man', { top: '#1F2F5C', hat: { hatA: { t: [0, 1.75, 0], s: [0.25, 0.12, 0.25], c: '#2a2020' }, hatB: { t: [0, 1.83, 0], s: [0.08, 0.06, 0.08], c: '#c8272d' } } }) },
};

// packs (origin = top of the animal's back, or the walker's feet for the shoulder pole / ground stacks)
const PACK_PRIMS = [
  { name: 'boxL', g: box(), part: 0, pivot: MID }, { name: 'boxR', g: box(), part: 0, pivot: MID }, { name: 'boxT', g: box(), part: 0, pivot: MID },
  { name: 'pole', g: cyl(4), part: 0, pivot: MID },
  { name: 'baskA', g: cyl(6, false, 0.5, 0.42), part: 1, pivot: TOP }, { name: 'baskB', g: cyl(6, false, 0.5, 0.42), part: 1, pivot: TOP },
];
const PACKS = {
  bales: { k: 0, spec: { boxL: { t: [0.42, -0.22, 0], s: [0.3, 0.5, 0.62], c: '#9a2f2a' }, boxR: { t: [-0.42, -0.22, 0], s: [0.3, 0.5, 0.62], c: '#c98a3a' }, boxT: { t: [0, 0.1, 0], s: [0.52, 0.22, 0.48], c: '#d8c49a' } } },   // silk + cloth bales, dried-fruit sack
  tea: { k: 1, spec: { boxL: { t: [0.38, -0.16, 0], s: [0.24, 0.36, 0.5], c: '#7a5634' }, boxR: { t: [-0.38, -0.16, 0], s: [0.24, 0.36, 0.5], c: '#7a5634' }, boxT: { t: [0, 0.06, 0], s: [0.36, 0.1, 0.42], c: '#a07c4a' } } }, // brick tea in bamboo
  wool: { k: 2, spec: { boxL: { t: [0.4, -0.18, 0], s: [0.3, 0.42, 0.56], c: '#e2dacb' }, boxR: { t: [-0.4, -0.18, 0], s: [0.3, 0.42, 0.56], c: '#d6ccb9' }, boxT: { t: [0, 0.08, 0], s: [0.44, 0.16, 0.5], c: '#8a6a4a' } } },  // wool + hides
  pole: { k: 3, spec: { pole: { t: [-0.2, 1.46, 0], s: [0.035, 1.8, 0.035], r: [Math.PI / 2, 0, 0], c: '#a0804a' },
    baskA: { t: [-0.2, 0.62, 0.82], s: [0.42, 0.34, 0.42], c: '#b28c50', pv: [-0.2, 1.46, 0.82] }, baskB: { t: [-0.2, 0.62, -0.82], s: [0.42, 0.34, 0.42], c: '#b28c50', pv: [-0.2, 1.46, -0.82] },
    boxT: { t: [-0.2, 0.8, 0.82], s: [0.3, 0.04, 0.3], c: '#4f6a2e' }, boxL: { t: [-0.2, 0.8, -0.82], s: [0.3, 0.04, 0.3], c: '#4f6a2e' } } },              // 扁担 + two tea baskets
  uurga: { k: 4, spec: { pole: { t: [-0.32, 2.2, 1.3], s: [0.035, 4.2, 0.035], r: [0.95, 0, 0], c: '#b09060' } } },                                            // 套马杆 held by a rider
  post: { k: 5, spec: { pole: { t: [0, 0.65, 0], s: [0.12, 1.3, 0.12], c: '#6a4a2e' }, boxT: { t: [0, 1.15, 0], s: [0.9, 0.08, 0.08], c: '#6a4a2e' } } },          // hitching post
  stack: { k: 6, spec: { boxL: { t: [0.36, 0.26, 0], s: [0.6, 0.52, 0.8], c: '#9a2f2a' }, boxR: { t: [-0.36, 0.26, 0], s: [0.6, 0.52, 0.8], c: '#c98a3a' }, boxT: { t: [0, 0.72, 0.05], s: [0.62, 0.4, 0.7], c: '#d8c49a' } } },
  teastack: { k: 7, spec: { boxL: { t: [0.3, 0.2, 0], s: [0.5, 0.4, 0.6], c: '#7a5634' }, boxR: { t: [-0.3, 0.2, 0], s: [0.5, 0.4, 0.6], c: '#6c4a2c' }, boxT: { t: [0, 0.55, 0], s: [0.5, 0.3, 0.55], c: '#8a663e' } } },
};

// vehicles (origin = axle centre on the ground; shafts point +z to the animal)
const VEH_PRIMS = [
  { name: 'wheelL', g: cyl(10), part: 1, pivot: MID }, { name: 'wheelR', g: cyl(10), part: 1, pivot: MID },
  { name: 'bed', g: box(), part: 0, pivot: MID }, { name: 'shaftL', g: box(), part: 0, pivot: MID }, { name: 'shaftR', g: box(), part: 0, pivot: MID },
  { name: 'cargoA', g: box(), part: 0, pivot: MID }, { name: 'cargoB', g: box(), part: 0, pivot: MID }, { name: 'cargoC', g: box(), part: 0, pivot: MID },
  { name: 'ballA', g: sph(6, 4), part: 0, pivot: MID }, { name: 'ballB', g: sph(6, 4), part: 0, pivot: MID },
  { name: 'runL', g: box(), part: 0, pivot: MID }, { name: 'runR', g: box(), part: 0, pivot: MID },
];
const ZW = [0, 0, Math.PI / 2];
function cart(o) {
  const { wr, bw, bl, by, sh, wood } = o, w = bw / 2 + 0.08;
  return {
    wheelL: { t: [w, wr, 0], s: [wr * 2, 0.08, wr * 2], r: ZW, c: o.wheel || '#5a3e26' }, wheelR: { t: [-w, wr, 0], s: [wr * 2, 0.08, wr * 2], r: ZW, c: o.wheel || '#5a3e26' },
    bed: { t: [0, by, 0], s: [bw, 0.1, bl], c: wood },
    shaftL: { t: [bw / 2 - 0.08, by + 0.05, bl / 2 + sh / 2], s: [0.06, 0.06, sh], r: [-0.12, 0, 0], c: wood },
    shaftR: { t: [-bw / 2 + 0.08, by + 0.05, bl / 2 + sh / 2], s: [0.06, 0.06, sh], r: [-0.12, 0, 0], c: wood },
    ...o.cargo,
  };
}
const VEHICLES = {
  hancart: { k: 0, wr: 0.55, front: 0.8, bedTop: 0.85, spec: cart({ wr: 0.55, bw: 1.2, bl: 1.6, by: 0.78, sh: 1.9, wood: '#7a5634', cargo: {
    cargoA: { t: [0.27, 1.05, 0.3], s: [0.5, 0.42, 0.75], c: '#a3302a' }, cargoB: { t: [-0.27, 1.05, 0.3], s: [0.5, 0.42, 0.75], c: '#d4a64a' },            // silk bales
    cargoC: { t: [0, 1.0, -0.45], s: [0.95, 0.34, 0.55], c: '#6e5030' } } }) },                                                                                // tea chests
  lele: { k: 1, wr: 0.8, front: 0.9, bedTop: 1.12, spec: cart({ wr: 0.8, bw: 1.0, bl: 1.8, by: 1.05, sh: 2.3, wood: '#8a6a44', wheel: '#6e5234', cargo: {
    cargoA: { t: [0, 1.32, 0.35], s: [0.85, 0.44, 0.8], c: '#e6dfcf' }, cargoB: { t: [0, 1.3, -0.45], s: [0.8, 0.38, 0.7], c: '#9a7a54' } } }) },          // felt + wool bundles
  sled: { k: 2, wr: 1, front: 0.9, bedTop: 0.38, spec: {
    bed: { t: [0, 0.3, 0], s: [1.05, 0.08, 1.8], c: '#8a6a44' },
    runL: { t: [0.46, 0.08, 0], s: [0.07, 0.12, 2.15], c: '#5a4028' }, runR: { t: [-0.46, 0.08, 0], s: [0.07, 0.12, 2.15], c: '#5a4028' },
    shaftL: { t: [0.42, 0.45, 1.85], s: [0.06, 0.06, 1.9], r: [-0.2, 0, 0], c: '#6a4a2e' }, shaftR: { t: [-0.42, 0.45, 1.85], s: [0.06, 0.06, 1.9], r: [-0.2, 0, 0], c: '#6a4a2e' },
    cargoA: { t: [0, 0.55, -0.35], s: [0.85, 0.42, 0.8], c: '#4a3222' }, cargoB: { t: [0.2, 0.42, 0.35], s: [0.3, 0.18, 0.3], c: '#a3302a' },               // sable furs, ginseng box
    ballA: { t: [-0.2, 0.52, 0.3], s: [0.4, 0.36, 0.5], c: '#6a4a32' } } },                                                                                  // fur bundle
  donkeycart: { k: 3, wr: 0.45, front: 0.65, bedTop: 0.7, spec: cart({ wr: 0.45, bw: 1.0, bl: 1.3, by: 0.62, sh: 1.5, wood: '#8a6a44', cargo: {
    ballA: { t: [0.2, 0.86, 0.2], s: [0.42, 0.36, 0.55], c: '#c8c060' }, ballB: { t: [-0.22, 0.86, -0.1], s: [0.42, 0.36, 0.55], c: '#b8b458' },           // 哈密瓜
    cargoA: { t: [0, 0.8, -0.45], s: [0.8, 0.26, 0.36], c: '#6a7a3a' } } }) },                                                                                // grapes basket
};

// ---------------------------------------------------------------- groups (culture → road)
// unit: a animal · r rider · pk pack (on the animal, or on a walker) · veh vehicle behind the animal · sit driver on the vehicle · w walker
const GROUPS = [
  { road: 'weiwuer', card: 'camel', v: 1.0, gap: 2.7, units: [{ w: 'weiwuer' }, { a: 'camel', pk: 'bales' }, { a: 'camel', pk: 'bales' }, { a: 'camel', pk: 'bales' }] },
  { road: 'weiwuer', card: 'donkey', v: 1.1, gap: 2, units: [{ a: 'donkey', veh: 'donkeycart', sit: 'weiwuer' }] },
  { road: 'menggu', card: 'riders', v: 1.7, gap: 2.6, jit: 0.5, units: [{ a: 'horse', r: 'menggu' }, { a: 'horseD', r: 'menggu' }, { a: 'horseG', r: 'menggu' }] },
  { road: 'menggu', card: 'herd', v: 1.5, gap: 1.9, jit: 1.5, centre: true, units: [{ a: 'horse' }, { a: 'horseG' }, { a: 'horseD' }, { a: 'horse' }, { a: 'horseG' }, { a: 'horseD', r: 'menggu', pk: 'uurga', rideOnly: true }] },
  { road: 'menggu', card: 'lele', v: 0.9, gap: 5.2, units: [{ w: 'menggu' }, { a: 'ox', veh: 'lele' }, { a: 'ox', veh: 'lele' }] },
  { road: 'han', card: 'cart', v: 0.9, gap: 2.2, units: [{ w: 'han' }, { a: 'ox', veh: 'hancart' }] },
  { road: 'han', card: 'porter', v: 1.1, gap: 2.4, units: [{ w: 'han', pk: 'pole', pose: 3 }, { w: 'han', pk: 'pole', pose: 3 }] },
  { road: 'hui', card: 'mules', v: 1.0, gap: 2.3, units: [{ w: 'hui' }, { a: 'mule', pk: 'wool' }, { a: 'mule', pk: 'tea' }, { a: 'mule', pk: 'wool' }] },
  { road: 'zang', card: 'yaks', v: 0.8, gap: 2.3, swap: true, units: [{ a: 'horse', r: 'zang' }, { a: 'yak', pk: 'tea' }, { a: 'yak', pk: 'tea' }, { a: 'yak', pk: 'tea' }, { a: 'yak', pk: 'tea' }] },
  { road: 'zang', card: 'mabang', v: 1.0, gap: 2.2, swap: true, units: [{ w: 'zang' }, { a: 'mule', pk: 'tea' }, { a: 'mule', pk: 'tea' }, { a: 'mule', pk: 'tea' }] },
  { road: 'man', card: 'sled', v: 1.2, gap: 2, range: [0.35, 1], units: [{ a: 'horseD', veh: 'sled', sit: 'man' }] },
  { road: 'man', card: 'manhorse', v: 1.6, gap: 2.6, jit: 0.3, units: [{ a: 'horse', r: 'man' }, { a: 'horseD', r: 'man' }] },
];
// static trade scenes at the market edge: anchor on the road (r from the market centre), lateral side; entities in the anchor frame
// (x = away from the road, z = along the road outwards, yaw relative to "along the road")
const SCENES = [
  { road: 'weiwuer', card: 'unload', r: 39, side: 1, ents: [
    { a: 'camel', x: 0.6, z: 2.4, yaw: 0.25, kneel: 1, pk: 'bales' }, { a: 'camel', x: 1.4, z: -1.2, yaw: -0.15, kneel: 1 },
    { pk: 'stack', x: 3.0, z: 1.0, yaw: 0.3 }, { p: 'weiwuer', x: 2.2, z: 2.6, yaw: -2.2, pose: 4 }, { p: 'han', x: 3.3, z: 3.6, yaw: 2.6, pose: 4 } ] },
  { road: 'zang', card: 'exchange', r: 39, side: 1, ents: [
    { a: 'horse', x: 0.8, z: 0.0, yaw: 0.1 }, { p: 'zang', x: 1.6, z: 1.6, yaw: 1.3, pose: 4 }, { p: 'han', x: 3.0, z: 1.8, yaw: -1.6, pose: 4 },
    { pk: 'teastack', x: 3.6, z: 0.4, yaw: 0.2 } ] },
  { road: 'menggu', card: 'rest', r: 38, side: -1, ents: [
    { pk: 'post', x: 1.8, z: 0, yaw: 0 }, { a: 'horse', x: 1.6, z: -1.2, yaw: Math.PI / 2 + 0.2 }, { a: 'horseG', x: 1.9, z: 1.1, yaw: Math.PI / 2 - 0.15 },
    { p: 'menggu', x: 3.6, z: 0.3, yaw: -Math.PI / 2, pose: 5 } ] },
];

// ---------------------------------------------------------------- feature
export function createTraffic(app) {
  const { scene, camera, heightAt, MOBILE, HIGH, params } = app;
  if (params && params.has('notraffic')) return { active: false, update() {}, dispose() {}, stats: () => ({ off: true }) };

  // cards: the 'traffic' namespace is loaded by engine/regions.js with the other feature content (content/traffic.js)

  // ---------------------------------------------------------------- road tables (1 m steps, smoothed)
  const RT = {};
  for (const id of Object.keys(ROADS)) {
    const P = ROADS[id], raw = [];
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L));
      for (let j = 0; j < n; j++) raw.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]);
    }
    raw.push(P[P.length - 1].slice());
    const n = raw.length, X = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0; i < n; i++) { // moving average ±6 m (ends pinned)
      const w = Math.min(6, i, n - 1 - i); let sx = 0, sz = 0;
      for (let j = i - w; j <= i + w; j++) { sx += raw[j][0]; sz += raw[j][1]; }
      X[i] = sx / (2 * w + 1); Z[i] = sz / (2 * w + 1);
    }
    const TX = new Float32Array(n), TZ = new Float32Array(n), YC = new Float32Array(n), YR = new Float32Array(n), YL = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1;
      TX[i] = dx / l; TZ[i] = dz / l;
      const rx = -TZ[i], rz = TX[i];
      YC[i] = heightAt(X[i], Z[i]); YR[i] = heightAt(X[i] + rx * LANE, Z[i] + rz * LANE); YL[i] = heightAt(X[i] - rx * LANE, Z[i] - rz * LANE);
    }
    const R = REGIONS[id], cx = R.center[0], cz = R.center[1];
    let s0 = 0, s1 = n - 1;
    while (s0 < n - 1 && Math.hypot(X[s0] - MARKET.center[0], Z[s0] - MARKET.center[1]) < MARKET_END_R) s0++;
    while (s1 > s0 && Math.hypot(X[s1] - cx, Z[s1] - cz) < R.R + REGION_END_PAD) s1--;
    RT[id] = { n, X, Z, TX, TZ, YC, YR, YL, s0, s1 };
  }
  // sample a road at arc length s (m) with lateral offset lat (outward-right frame) → out {x, y, z, tx, tz, slope}
  const S = { x: 0, y: 0, z: 0, tx: 0, tz: 1, slope: 0 };
  function sample(T, s, lat) {
    s = Math.max(0, Math.min(T.n - 1.001, s));
    const i = Math.floor(s), f = s - i, j = i + 1;
    const tx = T.TX[i] + (T.TX[j] - T.TX[i]) * f, tz = T.TZ[i] + (T.TZ[j] - T.TZ[i]) * f;
    S.tx = tx; S.tz = tz;
    S.x = T.X[i] + (T.X[j] - T.X[i]) * f - tz * lat; S.z = T.Z[i] + (T.Z[j] - T.Z[i]) * f + tx * lat;
    const yc = T.YC[i] + (T.YC[j] - T.YC[i]) * f, ys = lat >= 0 ? T.YR[i] + (T.YR[j] - T.YR[i]) * f : T.YL[i] + (T.YL[j] - T.YL[i]) * f;
    S.y = yc + (ys - yc) * (Math.abs(lat) / LANE);
    S.slope = T.YC[j] - T.YC[i];
    return S;
  }

  // ---------------------------------------------------------------- meshes
  const root = new THREE.Group(); root.name = 'traffic';
  scene.add(root);
  const CARD_KEYS = Object.keys(CARDS);
  function makeMesh(name, prims, table, poseBody, cap, pickR, pickY) {
    const kinds = []; for (const v of Object.values(table)) kinds[v.k] = v.spec;
    const M = buildMorph(prims, kinds);
    const iA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), iT = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    iA.setUsage(THREE.DynamicDrawUsage); iT.setUsage(THREE.DynamicDrawUsage);
    M.g.setAttribute('iA', iA); M.g.setAttribute('iT', iT);
    M.g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
    const mat = morphMaterial(M.tex, poseBody, 'traffic-' + name, false);
    const mesh = new THREE.InstancedMesh(M.g, mat, cap);
    mesh.name = 'traffic-' + name; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (HIGH) { mesh.castShadow = true; mesh.customDepthMaterial = morphMaterial(M.tex, poseBody, 'traffic-' + name, true); }
    const slotCard = new Uint8Array(cap);
    mesh.userData.hotspotFor = (i) => CARD_KEYS[slotCard[i]];
    const sph = new THREE.Sphere(), hit = new THREE.Vector3(), arr = mesh.instanceMatrix.array;
    mesh.raycast = (raycaster, hits) => { // one sphere per live instance (cheap, forgiving; only runs on taps)
      for (let i = 0; i < mesh.count; i++) {
        const o = i * 16;
        sph.center.set(arr[o + 12] + arr[o + 4] * pickY, arr[o + 13] + arr[o + 5] * pickY, arr[o + 14] + arr[o + 6] * pickY).applyMatrix4(mesh.matrixWorld);
        sph.radius = pickR;
        if (raycaster.ray.intersectSphere(sph, hit)) {
          const d = raycaster.ray.origin.distanceTo(hit);
          if (d >= raycaster.near && d <= raycaster.far) hits.push({ distance: d, point: hit.clone(), object: mesh, instanceId: i, face: null });
        }
      }
    };
    root.add(mesh);
    return { mesh, iA: iA.array, iT: iT.array, attrA: iA, attrT: iT, slotCard, tex: M.tex, tris: M.tris, n: 0, cap };
  }
  const MA = makeMesh('animals', ANIMAL_PRIMS, ANIMALS, POSE.animal, 72, 1.3, 1.1);
  const MP = makeMesh('people', PERSON_PRIMS, PEOPLE, POSE.person, 48, 0.7, 1.0);
  const MK = makeMesh('packs', PACK_PRIMS, PACKS, POSE.pack, 48, 0.6, 0.2);
  const MV = makeMesh('vehicles', VEH_PRIMS, VEHICLES, POSE.vehicle, 12, 1.3, 0.8);
  const MESHES = [MA, MP, MK, MV];
  // tier 0 (no shadow map): sun-aligned blob shadows under walkers, animals and carts (riders / packs sit too high → skipped)
  if (app.blobs) { app.blobs.trackInstances(MA.mesh, 0.85); app.blobs.trackInstances(MP.mesh, 0.4); app.blobs.trackInstances(MV.mesh, 1.05); }

  // ---------------------------------------------------------------- group state
  const rnd = (() => { let s = 1234567; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const T4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const groups = GROUPS.map((G, gi) => {
    const T = RT[G.road], a = G.range ? G.range[0] : 0, b = G.range ? G.range[1] : 1;
    const s0 = T.s0 + (T.s1 - T.s0) * a, s1 = T.s0 + (T.s1 - T.s0) * b;
    let off = 0;
    const units = G.units.map((u, k) => {
      if (k) off += !u.w !== !G.units[k - 1].w ? 2.7 : G.gap; // walker ↔ animal: short lead rope
      const A = u.a ? ANIMALS[u.a] : null, V = u.veh ? VEHICLES[u.veh] : null;
      const vehT = V ? T4(0, 0, -(A.half + 0.45 + V.front)) : null;
      return {
        ...u, off, A, V, tint: 0.9 + rnd() * 0.18, ph: rnd(),
        jx: G.jit ? (rnd() * 2 - 1) * G.jit : 0, jw: rnd() * 6.28,
        riderT: u.r && A ? T4(0, A.saddle - 0.86, -0.05) : null,
        packT: u.pk && A && !u.rideOnly ? T4(0, A.saddle, 0) : null,
        vehT, sitT: V && u.sit ? T4(0, V.bedTop - 0.42, V.front - 0.4) : null,
        // per-unit gait counters
        cyc: rnd(), wheel: 0,
      };
    });
    if (off > s1 - s0 - 2) console.warn('[traffic] group longer than its road', G.card);
    const d = gi % 2 ? -1 : 1;
    // stagger: the two groups of a road start at different places, opposite directions
    const h = d > 0 ? s0 + off + (s1 - s0 - off) * (0.15 + 0.5 * rnd()) : s0 + (s1 - s0 - off) * (0.35 + 0.5 * rnd());
    const tris = units.reduce((t, u) => t + (u.A ? MA.tris : 0) + (u.r || u.w || u.sit ? MP.tris : 0) + (u.pk ? MK.tris : 0) + (u.V ? MV.tris : 0), 0);
    return { ...G, T, s0, s1, units, off, d, h, mode: 0, t: 0, turn: 0, rest: 0, ramp: 1, card: CARD_KEYS.indexOf(G.card), tris, dist: 0, on: false, cx: 0, cz: 0 };
  });

  // static scenes → cached instance records { mesh, matrix, kind, pose, tint, card }
  const scenes = SCENES.map((Sc) => {
    const T = RT[Sc.road];
    let s = T.s0; while (s < T.n - 1 && Math.hypot(T.X[s], T.Z[s]) < Sc.r) s++;
    const tx = T.TX[s], tz = T.TZ[s], rx = -tz * Sc.side, rz = tx * Sc.side, base = 4.2;
    const ax = T.X[s] + rx * base, az = T.Z[s] + rz * base, yaw0 = Math.atan2(tx, tz);
    const recs = [], card = CARD_KEYS.indexOf(Sc.card);
    let minX = 1e9, minZ = 1e9, maxX = -1e9, maxZ = -1e9;
    const put = (M, kind, x, z, yaw, pose, cyc, parent = null, local = null) => {
      const m = new THREE.Matrix4();
      if (parent) m.multiplyMatrices(parent, local);
      else { const wx = ax + rx * x + tx * z, wz = az + rz * x + tz * z; m.makeRotationY(yaw0 + yaw * Sc.side); m.setPosition(wx, heightAt(wx, wz), wz); minX = Math.min(minX, wx); maxX = Math.max(maxX, wx); minZ = Math.min(minZ, wz); maxZ = Math.max(maxZ, wz); }
      recs.push({ M, m, kind, pose, cyc, tint: 0.92 + rnd() * 0.14 });
      return m;
    };
    for (const e of Sc.ents) {
      if (e.a) { const A = ANIMALS[e.a], m = put(MA, A.k, e.x, e.z, e.yaw, e.kneel ? 1 : 0, rnd()); if (e.pk) put(MK, PACKS[e.pk].k, 0, 0, 0, 0, 0, m, T4(0, A.saddle - (e.kneel ? 0.85 : 0), 0)); }
      else if (e.p) put(MP, PEOPLE[e.p].k, e.x, e.z, e.yaw, e.pose || 2, rnd());
      else if (e.pk) put(MK, PACKS[e.pk].k, e.x, e.z, e.yaw, 0, 0);
    }
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    return { card, recs, cx, cz, cy: heightAt(cx, cz), tris: recs.reduce((t, r) => t + r.M.tris, 0), dist: 0, on: false };
  });

  // ---------------------------------------------------------------- hotspots: the root (overview card) + one proxy per card
  const roadsAt = sample(RT.zang, RT.zang.s0 + 8, 0);
  app.picking.add(root, `${NS}.roads`, { radius: 10, offset: new THREE.Vector3(roadsAt.x, roadsAt.y + 1.5, roadsAt.z) });
  const proxies = new Map();
  for (const g of groups) if (!proxies.has(g.card)) { const o = new THREE.Object3D(); o.name = 'traffic-hs-' + CARD_KEYS[g.card]; root.add(o); proxies.set(g.card, { o, g }); app.picking.add(o, `${NS}.${CARD_KEYS[g.card]}`, { radius: 5, offset: new THREE.Vector3(0, 0, 0) }); }
  const proxyList = [...proxies.values()];
  for (const sc of scenes) { const o = new THREE.Object3D(); o.name = 'traffic-hs-' + CARD_KEYS[sc.card]; o.position.set(sc.cx, sc.cy + 1, sc.cz); root.add(o); app.picking.add(o, `${NS}.${CARD_KEYS[sc.card]}`, { radius: 4, offset: new THREE.Vector3(0, 0, 0) }); }

  // ---------------------------------------------------------------- per-frame
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), sc1 = new THREE.Vector3(1, 1, 1);
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), bs = new THREE.Sphere();
  const order = new Int16Array(groups.length + scenes.length), dists = new Float32Array(groups.length + scenes.length);
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  let hidden = false, lastStats = { groups: 0, animals: 0, people: 0, packs: 0, vehicles: 0, tris: 0 };

  function emit(R, m, kind, cyc, amp, pose, tint, card) {
    if (R.n >= R.cap) return;
    const i = R.n++;
    m.toArray(R.mesh.instanceMatrix.array, i * 16);
    const a = R.iA, t = R.iT;
    a[i * 4] = cyc; a[i * 4 + 1] = amp; a[i * 4 + 2] = kind; a[i * 4 + 3] = pose;
    t[i * 3] = t[i * 3 + 1] = t[i * 3 + 2] = tint;
    R.slotCard[i] = card;
  }
  function place(m, x, y, z, yaw, pitch) { eul.set(pitch, yaw, 0, 'YXZ'); m.makeRotationFromEuler(eul); m.setPosition(x, y, z); return m; }

  function stepGroup(g, dt) {
    if (g.mode === 0) {
      g.ramp = Math.min(1, g.ramp + dt / 1.5);
      const v = g.v * smooth(g.ramp);
      g.h += g.d * v * dt; g.vel = v;
      const end = g.d > 0 ? g.s1 : g.s0;
      if ((g.d > 0 && g.h >= end) || (g.d < 0 && g.h <= end)) { g.h = end; g.mode = 1; g.t = 0; g.rest = 6 + rnd() * 9; g.vel = 0; }
    } else {
      g.t += dt; g.vel = 0;
      const tTurn = g.rest - 2.5; // last 2.5 s: turn round on the spot and change lane
      g.turn = g.t > tTurn ? smooth((g.t - tTurn) / 2.5) : 0;
      if (g.t >= g.rest) { // reverse: keep every unit's arc length, flip direction and offsets
        g.h -= g.d * g.off; g.d = -g.d;
        for (const u of g.units) u.off = g.off - u.off;
        g.units.reverse();
        g.mode = 0; g.turn = 0; g.ramp = 0;
      }
    }
  }
  function drawGroup(g, time) {
    const T = g.T, side = g.centre ? 0 : 1;
    const v = g.vel || 0;
    for (const u of g.units) {
      const s = g.h - g.d * u.off;
      // lane: keep right of the travel direction; during the turn slide to the other lane
      const latOld = g.d * LANE * side, lat = latOld + (-2 * latOld) * g.turn + u.jx + (u.jx ? Math.sin(time * 0.3 + u.jw) * 0.35 : 0);
      const p = sample(T, s, lat);
      const yaw = Math.atan2(p.tx, p.tz) + (g.d < 0 ? Math.PI : 0) + Math.PI * g.turn;
      const pitch = -Math.atan(p.slope) * g.d * (1 - 2 * g.turn);
      const amp = Math.min(1, v / Math.max(0.3, g.v)), card = g.card;
      if (u.A) {
        u.cyc += (v * DT) / u.A.stride;
        place(mA, p.x, p.y, p.z, yaw, pitch * 0.8);
        emit(MA, mA, u.A.k, u.cyc + u.ph, amp, 0, u.tint, card);
        if (u.riderT) { mB.multiplyMatrices(mA, u.riderT); emit(MP, mB, PEOPLE[u.r].k, u.cyc, amp, 1, u.tint, card); if (u.pk) { mB.multiplyMatrices(mA, u.riderT); emit(MK, mB, PACKS[u.pk].k, 0, 0, 0, 1, card); } }
        if (u.packT) { mB.multiplyMatrices(mA, u.packT); const k = g.swap && g.d < 0 && u.pk === 'tea' ? PACKS.wool.k : PACKS[u.pk].k; emit(MK, mB, k, 0, 0, 0, u.tint, card); }
        if (u.vehT) {
          u.wheel -= (v * DT) / u.V.wr;
          mB.multiplyMatrices(mA, u.vehT); emit(MV, mB, u.V.k, u.wheel, amp, 0, u.tint, card);
          if (u.sitT) { mB.multiplyMatrices(mB, u.sitT); emit(MP, mB, PEOPLE[u.sit].k, 0, 0, 5, u.tint, card); }
        }
      } else if (u.w) {
        u.cyc += (v * DT) / 1.45;
        place(mA, p.x, p.y, p.z, yaw, 0);
        const pose = v > 0.05 ? (u.pose || 0) : (u.pose === 3 ? 3 : 2);
        emit(MP, mA, PEOPLE[u.w].k, u.cyc + u.ph, amp, pose, u.tint, card);
        if (u.pk) emit(MK, mA, PACKS[u.pk].k, u.cyc + u.ph, amp, 0, 1, card);
      }
    }
  }
  let DT = 0, nc = 0, cRange = 0;
  function consider(i, x, y, z, r) { // insertion into the nearest-first candidate list (no allocation)
    const d = Math.hypot(x - camera.position.x, z - camera.position.z);
    if (d > cRange) return;
    bs.center.set(x, y + 1, z); bs.radius = r;
    if (!frustum.intersectsSphere(bs)) return;
    let j = nc++; while (j > 0 && dists[j - 1] > d) { dists[j] = dists[j - 1]; order[j] = order[j - 1]; j--; }
    dists[j] = d; order[j] = i;
  }
  function update(time, dt) {
    TIME.value = time; DT = dt;
    if (!api.freeze) for (let i = 0; i < groups.length; i++) stepGroup(groups[i], dt); // scalar stepping for all groups (cheap)
    const mode = app.ui && app.ui.mode ? app.ui.mode() : 'explore';
    const tier = app.tier ? app.tier() : (MOBILE ? TIERS.LOW : TIERS.HIGH);
    const phone = MOBILE || tier < TIERS.HIGH;
    const hide = mode === 'ceremony' || mode === 'intro' && MOBILE || (phone && camera.position.y > LOD.overviewAltitude);
    // proxies follow their group's lead unit
    for (let i = 0; i < proxyList.length; i++) { const { o, g } = proxyList[i], p = sample(g.T, g.h, g.centre ? 0 : g.d * LANE); o.position.set(p.x, p.y + 1.2, p.z); }
    for (const R of MESHES) R.n = 0;
    if (hide) { if (!hidden) { for (const R of MESHES) { R.mesh.count = 0; R.mesh.visible = false; } hidden = true; } lastStats.groups = 0; return; }
    hidden = false;
    // candidates: in range + in the frustum, nearest first
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv);
    cRange = phone ? RANGE.phone : RANGE.desk; nc = 0;
    for (let i = 0; i < groups.length; i++) { const g = groups[i], p = sample(g.T, g.h - g.d * g.off * 0.5, 0); consider(i, p.x, p.y, p.z, g.off * 0.5 + 5); }
    for (let i = 0; i < scenes.length; i++) { const s = scenes[i]; consider(groups.length + i, s.cx, s.cy, s.cz, 7); }
    const cap = CAPS[Math.min(2, Math.max(0, tier))] || CAPS[0];
    let tris = 0, ng = 0;
    for (let k = 0; k < nc && ng < cap.groups; k++) {
      const i = order[k], gi = i < groups.length ? groups[i] : null, sc = gi ? null : scenes[i - groups.length];
      const t = gi ? gi.tris : sc.tris;
      if (tris + t > cap.tris) continue;
      tris += t; ng++;
      if (gi) drawGroup(gi, time);
      else for (const r of sc.recs) emit(r.M, r.m, r.kind, r.cyc + (r.M === MP ? time * 0.15 : 0), 0, r.pose, r.tint, sc.card);
    }
    for (const R of MESHES) {
      R.mesh.count = R.n; R.mesh.visible = R.n > 0;
      if (R.n) { R.mesh.instanceMatrix.needsUpdate = true; R.attrA.needsUpdate = true; R.attrT.needsUpdate = true; }
    }
    lastStats.groups = ng; lastStats.tris = tris;
  }
  app.loop.add(update);

  const api = {
    active: false,
    freeze: false, // tests: hold every group in place
    update: null, // driven by app.loop
    stats() {
      return { ...lastStats, animals: MA.n, people: MP.n, packs: MK.n, vehicles: MV.n, trisPer: { animal: MA.tris, person: MP.tris, pack: MK.tris, vehicle: MV.tris },
        groups: lastStats.groups, all: groups.map((g) => ({ card: CARD_KEYS[g.card], road: g.road, d: g.d, h: +g.h.toFixed(1), s0: +g.s0.toFixed(1), s1: +g.s1.toFixed(1), mode: g.mode })) };
    },
    /** debug/test: where a card's group is now (world [x, y, z]) */
    where(card) { const k = CARD_KEYS.indexOf(card); const p = proxies.get(k); if (p) return p.o.position.toArray(); const sc = scenes.find((s) => s.card === k); return sc ? [sc.cx, sc.cy, sc.cz] : null; },
    dispose() {
      app.loop.remove(update);
      app.picking.remove(root);
      for (const { o } of proxies.values()) app.picking.remove(o);
      root.traverse((o) => { if (o.isObject3D && o.name.startsWith('traffic-hs-')) app.picking.remove(o); });
      if (app.blobs) app.blobs.untrackTree(root);
      for (const R of MESHES) { R.mesh.geometry.dispose(); R.mesh.material.dispose(); if (R.mesh.customDepthMaterial) R.mesh.customDepthMaterial.dispose(); R.tex.dispose(); R.mesh.dispose(); }
      root.removeFromParent();
    },
  };
  return api;
}
