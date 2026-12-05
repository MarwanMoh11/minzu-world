// kit/crowd.js — a mixed crowd (all six cultures, both sexes, items) as ONE InstancedMesh, posed in the vertex shader.
// createCrowd({ members:[{id, sex, variant, item?, scale?}], anims:{name: glslBody}, maxCount, castShadow=false, seed=1, seg })
//   → { mesh, count, members, set(i, {x, y, z, heading, anim, phase, speed, amp}), setVisibleCount(n), update(time), dispose(),
//       memberOf(i) → members[i], anim(name) → index, ANIM_NAMES }
//   • heading: radians about +y, 0 = facing +z. anim: name (built-in or custom). phase: seconds added to time. speed: time scale. amp: 0..1+.
//   • set() only changes the fields given. Positions are in the mesh's local space (put mesh in your region group).
//   • Picking: mesh.userData.hotspotFor is yours to set, e.g. mesh.userData.hotspotFor = (i) => crowd.memberOf(i).id + '.clothing'.
//   • update(time) once per frame (time in s). For seekable troupes pass the troupe clock: pose = f(time·speed + phase) only.
// Built-in anims: idle walk run clap cheer sit play carry wave heart bow dance circle (+ gongshou khata hand-chest-bow), from human.ANIMS,
// so crowd people pose exactly like buildPerson() rigs posed with human.pose().
// Custom anims (per crowd): anims: { sway: `GLSL body` } — the body of
//     void anim_sway(float t, float ph, float amp, inout Pose p) { <body> }
//   Pose: p.hips (vec3, metres offset of the hips from standing) · p.e[17] (vec3 XYZ eulers, radians, bone-local) indexed by
//   J_HIPS 0, J_SPINE 1, J_CHEST 2, J_NECK 3, J_HEAD 4, J_ARM_L 5, J_ELBOW_L 6, J_HAND_L 7, J_ARM_R 8, J_ELBOW_R 9, J_HAND_R 10,
//   J_THIGH_L 11, J_KNEE_L 12, J_FOOT_L 13, J_THIGH_R 14, J_KNEE_R 15, J_FOOT_R 16. p starts at rest (arms 0.1 rad out). TAU, PI defined.
//   Conventions: arm/thigh x− = swing forward, armL z+ / armR z− = raise sideways, elbow x− bends, knee x+ bends, spine/head x+ = bow.
//   Example (documented & used in kit-gallery):  anims: { sway: 'float s = sin(t*TAU*0.5); p.e[J_HIPS].y = 0.3*s*amp;
//            p.e[J_ARM_L].z = 0.6 + 0.4*s; p.e[J_ARM_R].z = -0.6 + 0.4*s; p.e[J_HEAD].z = -0.1*s;' }
// Items (member.item): drum, dutar, khata, pole, fan, sleeve, bowl, basket, bundle (cloth bundle held in front: use anim 'carry').
// Cost: 1 draw call (+1 shadow if castShadow). Triangles per person ≈ the union body (see crowd.trisPerPerson).
import * as THREE from 'three';
import { G, TG, rnd, logTex } from './geo.js';
import { Rig } from './rig.js';
import { buildBody, skeleton, JOINTS, PARENT, ANIMS, animGLSL, ROBE, LOW } from './human.js';
import { COSTUMES, ROLES, resolveCostume } from './costumes.js';
import { U, PATTERN_GLSL } from './mat.js';

export const ITEMS = ['drum', 'dutar', 'khata', 'pole', 'fan', 'sleeve', 'bowl', 'basket', 'bundle'];
const BUILTIN = ['idle', 'walk', 'run', 'clap', 'cheer', 'sit', 'play', 'carry', 'wave', 'heart', 'bow', 'dance', 'circle', 'gongshou', 'khata', 'hand-chest-bow'];
const PIECES = new Set(['robe', 'wrap', 'round', 'openFront', 'sash', 'sleevesBroad', 'sleevesLong', 'cuffHoof', 'vest', 'magua', 'apron', 'braids', 'tibBraids', 'bun',
  'beard', 'mustache', 'necklace', 'earrings', 'platform', 'boots', 'shoes', 'doppa', 'coneHat', 'furHat', 'scarf', 'gaitou', 'whiteCap', 'tibHat', 'manHat', 'qitou', 'hanCap']);

function itemGeos(A) {
  const w = 5;
  // frame drum (dap) in the left hand, face sideways
  A('handL', TG(G.cyl(0.2, 0.2, 0.05, 12, true), 0.02, -0.12, 0.1, 0, 0, Math.PI / 2), '#b07a3e', 0, 0, 'item:drum');
  A('handL', TG(G.cyl(0.195, 0.195, 0.004, 12), 0.04, -0.12, 0.1, 0, 0, Math.PI / 2), '#e8d6ae', 0, 0, 'item:drum');
  // dutar against the chest: bowl at the right hip, long neck up to the left shoulder
  A('chest', TG(G.sph(0.11, 7), -0.08, -0.05, 0.2, 0, 0, 0.9, 1, 0.75, 0.6), '#8a4e22', 0, 0, 'item:dutar');
  A('chest', G.rod([-0.03, 0.0, 0.22], [0.34, 0.5, 0.2], 0.016, 0.012, 4), '#5a321a', 0, 0, 'item:dutar');
  // khata: white scarf draped over both hands
  for (const k of ['L', 'R']) A('hand' + k, TG(G.box(0.12, 0.5, 0.008), 0, -0.3, 0.05), '#f6f4ee', 0, 0, 'item:khata');
  // pole (held in the fist; vertical when the forearm is forward)
  A('handR', G.rod([0, -0.08, -1.1], [0, -0.08, 1.2], 0.018, 0.018, w), '#7a5532', 0, 0, 'item:pole');
  // fan
  A('handR', TG(new THREE.CircleGeometry(0.2, 8, 0, Math.PI), 0, -0.08, 0.08, 0, Math.PI / 2, 0), '#c8272d', 0, 0, 'item:fan');
  // long water sleeves (水袖)
  for (const k of ['L', 'R']) A('hand' + k, TG(G.cyl(0.07, 0.11, 0.6, 6, true), 0, -0.36, 0), '#f6f4ee', 0, 0, 'item:sleeve');
  // bowl in the left palm
  A('handL', TG(G.lathe([[0, -0.03], [0.06, -0.025], [0.075, 0.02], [0.07, 0.025]], 8), 0, -0.09, 0.07, Math.PI / 2, 0, 0), '#f1ece0', 0, 0, 'item:bowl');
  // basket hanging from the right hand
  A('handR', TG(G.cyl(0.14, 0.1, 0.14, 8, true), 0, -0.3, 0), '#b08a4e', 0, 0, 'item:basket');
  A('handR', TG(G.torus(0.13, 0.008, 3, 8, Math.PI), 0, -0.23, 0, 0, Math.PI / 2, 0), '#8a6a3a', 0, 0, 'item:basket');
  // cloth bundle of goods (包袱) carried in front with both hands ('carry' anim): indigo cloth, knot on top
  A('handL', TG(G.box(0.3, 0.2, 0.22), -0.13, -0.05, 0.1, 0, 0.1, 0), '#2e4a7a', 0, 0, 'item:bundle');
  A('handL', TG(G.box(0.1, 0.07, 0.08), -0.13, 0.08, 0.1), '#d9c49a', 0, 0, 'item:bundle');
}

const GROUPS = ['body', 'sole', ...PIECES, ...ITEMS.map((i) => 'item:' + i)];
const gIdx = Object.fromEntries(GROUPS.map((g, i) => [g, i]));

const _unions = new Map();
const _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _p = new THREE.Vector3();
function unionGeometry(seg, need) {
  const R = new Rig(1); skeleton(R, 1);
  const boneJ = Object.fromEntries(JOINTS.map((j, i) => [j, i]));
  const parts = [];
  const A = (bone, geo, role, metal = 0, pat = 0, group = 'body', robeT = null) => {
    parts.push({ bone, geo, role, metal, pat, group, robeT });
  };
  buildBody(A, { seg, girth: 1, has: (p) => need.has(p), pat: { top: 7, robe: 7, sleeve: 7, over: 7, hat: 7 }, crowd: true });
  const all = [];
  itemGeos((...a) => all.push(a));
  for (const a of all) if (need.has(a[5])) A(...a);
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), geos = [];
  for (const p of parts) {
    const b = R.B[p.bone], g = p.geo.clone(); // keep the index: shared vertices run the (heavy) pose shader once, not per triangle corner
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(R.charMatrix(b, m4));
    const n = g.attributes.position.count, pos = g.attributes.position;
    const c = new Float32Array(n * 4), slot = new Float32Array(n), part = new Float32Array(n), grp = new Float32Array(n), tt = new Float32Array(n), pat = new Float32Array(n);
    const fixed = p.role[0] === '#';
    if (fixed) col.set(p.role); else col.setRGB(1, 1, 1);
    const ri = fixed ? -1 : ROLES.indexOf(p.role);
    for (let i = 0; i < n; i++) {
      c[i * 4] = col.r; c[i * 4 + 1] = col.g; c[i * 4 + 2] = col.b; c[i * 4 + 3] = 1 - p.metal;
      slot[i] = ri; part[i] = boneJ[p.bone]; grp[i] = gIdx[p.group] ?? 0;
      tt[i] = p.robeT ? p.robeT(pos.getY(i) - 0.98) : -1;
      pat[i] = p.pat === 7 ? 100 + ROLES.indexOf(p.role) : p.pat; // 100+role → per-instance pattern lookup (row of the palette alpha)
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    g.setAttribute('aSlot', new THREE.BufferAttribute(slot, 1));
    g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
    g.setAttribute('aGroup', new THREE.BufferAttribute(grp, 1));
    g.setAttribute('aT', new THREE.BufferAttribute(tt, 1));
    g.setAttribute('aPat', new THREE.BufferAttribute(pat, 1));
    geos.push(g);
  }
  // merge (indexed: ≈ 3–4× fewer vertices than the old non-indexed union for the same triangles)
  let total = 0, nIdx = 0;
  for (const g of geos) { total += g.attributes.position.count; nIdx += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 4], ['aSlot', 1], ['aPart', 1], ['aGroup', 1], ['aT', 1], ['aPat', 1]]) {
    const arr = new Float32Array(total * size); let o = 0;
    for (const g of geos) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const idx = total > 65535 ? new Uint32Array(nIdx) : new Uint16Array(nIdx);
  let io = 0, vo = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo; } else for (let i = 0; i < n; i++) idx[io++] = i + vo;
    vo += n;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 1.6);
  out.boundingBox = new THREE.Box3(new THREE.Vector3(-0.9, -0.1, -0.9), new THREE.Vector3(0.9, 2.3, 0.9));
  const bind = JOINTS.map((j) => new THREE.Vector3().setFromMatrixPosition(R.charMatrix(R.B[j], m4)));
  return { geo: out, bind, tris: nIdx / 3 };
}

const GLSL_HEAD = (anims, names) => /* glsl */`
#define J_HIPS 0
#define J_SPINE 1
#define J_CHEST 2
#define J_NECK 3
#define J_HEAD 4
#define J_ARM_L 5
#define J_ELBOW_L 6
#define J_HAND_L 7
#define J_ARM_R 8
#define J_ELBOW_R 9
#define J_HAND_R 10
#define J_THIGH_L 11
#define J_KNEE_L 12
#define J_FOOT_L 13
#define J_THIGH_R 14
#define J_KNEE_R 15
#define J_FOOT_R 16
#ifndef TAU
#define TAU 6.283185307
#endif
struct Pose { vec3 hips; vec3 e[17]; };
const int KPARENT[17] = int[17](${PARENT.join(', ')});
uniform vec3 uBind[17];
uniform float uCrowdTime;
uniform sampler2D uPal;
attribute float aSlot; attribute float aPart; attribute float aGroup; attribute float aT; attribute float aPat;
attribute vec2 aShow; attribute vec4 aAnim; attribute vec2 aRobe;
varying vec3 vPP; varying float vPat;
${names.map((n, i) => (i < BUILTIN.length ? animGLSL(n) : `void anim_${n}(float t, float ph, float amp, inout Pose p) {\n${anims[n]}\n}\n`)).join('')}
mat3 kEuler(vec3 e) {
  float a = cos(e.x), b = sin(e.x), c = cos(e.y), d = sin(e.y), ee = cos(e.z), f = sin(e.z);
  float ae = a * ee, af = a * f, be = b * ee, bf = b * f;
  return mat3(c * ee, af + be * d, bf - ae * d,  -c * f, ae - bf * d, be + af * d,  d, -b * c, a * c);
}
void kitCrowd(out vec3 kp, out vec3 kn) {
  // hidden costume piece → collapse
  float g = aGroup;
  float bits = g < 23.5 ? aShow.x : aShow.y;
  float gb = g < 23.5 ? g : g - 24.0;
  if (mod(floor(bits / exp2(gb)), 2.0) < 0.5) { kp = vec3(0.0, -50.0, 0.0); kn = vec3(0.0, 1.0, 0.0); return; }
  Pose P; P.hips = vec3(0.0);
  for (int i = 0; i < 17; i++) P.e[i] = vec3(0.0);
  P.e[5] = vec3(0.0, 0.0, 0.1); P.e[8] = vec3(0.0, 0.0, -0.1);
  int an = int(aAnim.x + 0.5);
  float t = uCrowdTime * aAnim.z + aAnim.y, ph = aAnim.y, amp = aAnim.w;
  ${names.map((n, i) => `${i ? 'else ' : ''}if (an == ${i}) anim_${n.replace(/-/g, '_')}(t, ph, amp, P);`).join('\n  ')}
  int k = int(aPart + 0.5);
  vec3 v = position - uBind[k], n = normal;
  // children (instance scale < 0.9): head (+ hat/hair) up to 1.28× so they read as children, not shrunken adults
  if (k == J_HEAD) v *= 1.0 + clamp((0.9 - length(instanceMatrix[0].xyz)) * 1.15, 0.0, 0.28);
  if (aT > -0.5) { // robe: shorten / flare per instance, swing with the legs
    float tc = min(aT, aRobe.x);
    float rr = (${ROBE.r0.toFixed(3)} + (aRobe.y - ${ROBE.r0.toFixed(3)}) * tc) / (${ROBE.r0.toFixed(3)} + (0.24 - ${ROBE.r0.toFixed(3)}) * aT);
    v.xz *= rr; v.y += ${ROBE.span.toFixed(3)} * (aT - tc);
    float sw = P.e[11].x - P.e[14].x;
    v.z *= 1.0 + abs(sw) * 0.45 * tc;
    float fw = max(0.0, -(P.e[11].x + P.e[14].x) * 0.5 - 0.25);
    v.z += fw * tc * 0.5 * (v.z > 0.0 ? 1.0 : 0.35); v.y += fw * tc * 0.25;
  }
  for (int i = 0; i < 7; i++) {
    mat3 R = kEuler(P.e[k]);
    v = R * v; n = R * n;
    int par = KPARENT[k];
    if (par < 0) { v += uBind[0] + P.hips; break; }
    v += uBind[k] - uBind[par];
    k = par;
  }
  kp = v; kn = n;
}`;

export function createCrowd(o = {}) {
  const members = (o.members || []).map((m) => ({ ...m }));
  const maxCount = Math.max(o.maxCount || members.length, members.length, 1);
  const seg = o.seg ?? (LOW ? 5 : 7);
  // union of the pieces this crowd needs (members' costumes + items + o.cultures: extra culture ids you may setMember() to later)
  const need = new Set();
  const addC = (id) => { for (const sx of ['m', 'f']) { const c = COSTUMES[id] || COSTUMES.neutral; for (const v of c[sx].variants.keys()) resolveCostume(id, sx, v).pieces.forEach((p) => need.add(p)); } };
  for (const m of members) addC(COSTUMES[m.id] ? m.id : 'neutral');
  for (const id of o.cultures || []) addC(id);
  for (const m of members) if (m.item) need.add('item:' + m.item);
  for (const it of o.items || []) need.add('item:' + it);
  const ukey = seg + '|' + [...need].sort().join(',');
  if (!_unions.has(ukey)) _unions.set(ukey, unionGeometry(seg, need));
  const _union = _unions.get(ukey);
  const { geo, bind } = _union;
  const anims = o.anims || {};
  const names = [...BUILTIN, ...Object.keys(anims)];
  const animIdx = Object.fromEntries(names.map((n, i) => [n, i]));

  // per-instance data
  const show = new THREE.InstancedBufferAttribute(new Float32Array(maxCount * 2), 2);
  const anim = new THREE.InstancedBufferAttribute(new Float32Array(maxCount * 4), 4);
  const robe = new THREE.InstancedBufferAttribute(new Float32Array(maxCount * 2), 2);
  for (const a of [show, anim, robe]) a.setUsage(THREE.DynamicDrawUsage);
  const g = geo.clone();
  g.boundingSphere = geo.boundingSphere.clone(); g.boundingBox = geo.boundingBox.clone();
  g.setAttribute('aShow', show); g.setAttribute('aAnim', anim); g.setAttribute('aRobe', robe);
  const W = 16, pal = new Float32Array(W * maxCount * 4);
  const palTex = new THREE.DataTexture(pal, W, maxCount, THREE.RGBAFormat, THREE.FloatType);
  palTex.magFilter = palTex.minFilter = THREE.NearestFilter; palTex.needsUpdate = true; logTex(palTex);

  const uniforms = { uBind: { value: bind }, uCrowdTime: { value: 0 }, uPal: { value: palTex } };
  const head = GLSL_HEAD(anims, names);
  const patch = (s, full) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head);
    if (full) {
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 kitP, kitN; kitCrowd(kitP, kitN);\nvec3 objectNormal = kitN;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
        .replace('#include <begin_vertex>', 'vec3 transformed = kitP;')
        .replace('#include <color_vertex>', `vPP = position; vPat = aPat;
          vec4 kc = aSlot > -0.5 ? texelFetch(uPal, ivec2(int(aSlot + 0.5), gl_InstanceID), 0) : vec4(1.0);
          vColor = vec4(color.rgb * kc.rgb, color.a);
          if (aPat > 99.5) vPat = texelFetch(uPal, ivec2(int(aPat - 100.0 + 0.5), gl_InstanceID), 0).a * 10.0;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPP; varying float vPat;\n' + PATTERN_GLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = kitPattern(diffuseColor.rgb, vPP, floor(vPat + 0.5));\ndiffuseColor.rgb *= 0.74 + 0.26 * smoothstep(0.05, 1.05, vPP.y);') // contact shade: feet/hem darker, reads grounded at distance
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          float rigMetal = 1.0 - vColor.a; metalnessFactor = rigMetal * 0.75; roughnessFactor = mix(roughnessFactor, 0.32, rigMetal);`);
    } else {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 kitP, kitN; kitCrowd(kitP, kitN);\nvec3 transformed = kitP;');
    }
  };
  const key = 'kitcrowd-' + names.join(',') + Object.values(anims).join('').length;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  mat.onBeforeCompile = (s) => patch(s, true);
  mat.customProgramCacheKey = () => key;
  mat.userData.extraTextures = [palTex]; // shader-only uniform: lets core's region dispose (freeTree) find and free it
  const mesh = new THREE.InstancedMesh(g, mat, maxCount);
  mesh.castShadow = !!o.castShadow; mesh.receiveShadow = false;
  if (o.castShadow) {
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (s) => patch(s, false); dm.customProgramCacheKey = () => key + '-d';
    mesh.customDepthMaterial = dm;
  }

  // Picking: one slim upright capsule per visible person at its CURRENT position (the union geometry in bind pose carries every
  // costume variant's full-length robe/hat and items, so it was ~2× fatter than the person and stole taps meant for stalls behind).
  mesh.raycast = function (raycaster, hits) {
    _inv.copy(mesh.matrixWorld).invert(); _ray.copy(raycaster.ray).applyMatrix4(_inv);
    const ox = _ray.origin.x, oz = _ray.origin.z, dx = _ray.direction.x, dz = _ray.direction.z, a = dx * dx + dz * dz;
    if (a < 1e-9) return;
    for (let i = 0; i < mesh.count; i++) {
      const st = state[i]; if (!st) continue;
      const r = 0.27 * st.scale, h = 1.82 * st.scale, px = ox - st.x, pz = oz - st.z;
      const bq = px * dx + pz * dz, c = px * px + pz * pz - r * r, disc = bq * bq - a * c;
      if (disc < 0) continue;
      const sq = Math.sqrt(disc);
      for (const t of [(-bq - sq) / a, (-bq + sq) / a]) { // entry, then exit (ray starting inside the cylinder)
        if (t < 0) continue;
        _ray.at(t, _p); const yy = _p.y - st.y;
        if (yy < 0 || yy > h) continue;
        _p.applyMatrix4(mesh.matrixWorld);
        const d = raycaster.ray.origin.distanceTo(_p);
        if (d >= raycaster.near && d <= raycaster.far) hits.push({ distance: d, point: _p.clone(), object: mesh, instanceId: i, face: null });
        break;
      }
    }
  };

  const R = rnd(o.seed ?? 1), col = new THREE.Color(), state = [];
  const ROLE_PAT = ['top', 'sleeve', 'robe', 'over', 'hat'];
  function assign(i, m) {
    const C = resolveCostume(COSTUMES[m.id] ? m.id : 'neutral', m.sex, m.variant || 0);
    const pieces = new Set(C.pieces);
    let lo = 1, hi = 0; // bit 0 = body
    const on = (gname) => { const gi = gIdx[gname]; if (gi === undefined) return; if (gi < 24) lo += 2 ** gi; else hi += 2 ** (gi - 24); };
    for (const p of pieces) if (PIECES.has(p)) on(p);
    if (!pieces.has('platform')) on('sole');
    if (m.item && ITEMS.includes(m.item)) on('item:' + m.item);
    show.setXY(i, lo, hi);
    robe.setXY(i, pieces.has('robe') ? C.len : 0, C.flare);
    const jit = 0.94 + R() * 0.12;
    ROLES.forEach((role, ri) => {
      col.set(C.colors[role] || '#888888');
      if (role === 'skin') col.multiplyScalar(0.92 + R() * 0.16); else col.multiplyScalar(jit);
      const o4 = (i * W + ri) * 4;
      pal[o4] = col.r; pal[o4 + 1] = col.g; pal[o4 + 2] = col.b;
      pal[o4 + 3] = ROLE_PAT.includes(role) ? (C.pat[role] || 0) / 10 : 0;
    });
    const st = state[i] || (state[i] = { x: 0, y: 0, z: 0, heading: 0, anim: 0, phase: R() * 10, speed: 0.9 + R() * 0.2, amp: 1, scale: 1 });
    st.scale = (m.scale ?? 1) * C.s * (0.96 + R() * 0.08);
    write(i);
  }
  const _o = new THREE.Object3D();
  let dirtyBounds = true;
  function write(i) {
    const st = state[i];
    _o.position.set(st.x, st.y, st.z); _o.rotation.set(0, st.heading, 0); _o.scale.setScalar(st.scale);
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    anim.setXYZW(i, st.anim, st.phase, st.speed, st.amp);
    mesh.instanceMatrix.needsUpdate = true; anim.needsUpdate = true; dirtyBounds = true;
  }
  for (let i = 0; i < maxCount; i++) assign(i, members[i] || members[i % Math.max(1, members.length)] || { id: 'neutral', sex: 'm' });
  show.needsUpdate = robe.needsUpdate = true; palTex.needsUpdate = true;
  mesh.count = members.length;

  const api = {
    mesh, members, ANIM_NAMES: names, trisPerPerson: _union.tris,
    get count() { return mesh.count; },
    anim: (name) => animIdx[name] ?? 0,
    memberOf: (i) => members[i],
    set(i, p) {
      const st = state[i]; if (!st) return;
      for (const k of ['x', 'y', 'z', 'heading', 'phase', 'speed', 'amp']) if (p[k] !== undefined) st[k] = p[k];
      if (p.anim !== undefined) st.anim = typeof p.anim === 'number' ? p.anim : (animIdx[p.anim] ?? 0);
      if (p.scale !== undefined) st.scale = p.scale;
      write(i);
    },
    setMember(i, m) { members[i] = { ...m }; assign(i, members[i]); show.needsUpdate = robe.needsUpdate = true; palTex.needsUpdate = true; },
    setVisibleCount(n) { mesh.count = Math.max(0, Math.min(maxCount, n)); dirtyBounds = true; },
    update(time) {
      uniforms.uCrowdTime.value = time;
      if (dirtyBounds) { mesh.computeBoundingSphere(); dirtyBounds = false; }
    },
    dispose() { g.dispose(); mat.dispose(); palTex.dispose(); if (mesh.customDepthMaterial) mesh.customDepthMaterial.dispose(); mesh.removeFromParent(); },
  };
  return api;
}
export { U };
