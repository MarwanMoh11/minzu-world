// kit/cover.js — instanced ground cover and trees with wind (menggu-steppe world.js shaders, generalised).
// All factories place instances in the CALLER's space (pass a local center + heightAt = ctx.hl for region-local groups)
// and return { mesh, meshes, count, setCount(n) } — setCount shrinks InstancedMesh.count (use on tier drops).
//   createGrass({center:{x,z}, r, count, colors:[base, tip], height:[min,max], mask(x,z)→bool, heightAt(x,z), seed, rMin})
//   createFlowers({center, r, count, colors:[[...species hexes], ...], height, mask, heightAt, seed})
//   createRocks({center, r, count, colors, height:[min,max] (size), mask, heightAt, seed, castShadow})
//   createTrees({kind, points:[{x, z, s, ry}], heightAt, far=false, low=false, colors})  kinds: poplar willow pine birch larch
//      pine-snow birch-rime fruit shrub. One InstancedMesh (merged trunk+crown, vertex colours, wind sway) per call = 1 draw call
//      (+1 shadow if mesh.castShadow). Near ≤ 400 tris/tree (low ≈ half), far:true = ≤ 40 tris silhouette for far proxies.
//   TREE_KINDS, treeGeometry(kind, {far, low}) → BufferGeometry (colour attribute; for your own Batch/instancing)
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, fbm2, noise2 } from './geo.js';
import { U, std } from './mat.js';

const _o = new THREE.Object3D(), _c = new THREE.Color();

function windMaterial(flower, tree) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: tree ? THREE.FrontSide : THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uWind; varying float vH;${flower ? '\nattribute float aHead;' : ''}${tree ? '\nattribute float aSway;' : ''}`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelMatrix * mvPosition;
        vec2 wp = mvPosition.xz;
        float wave = sin(wp.x * 0.11 + uTime * 1.7) * 0.5 + sin(wp.x * 0.05 + wp.y * 0.17 + uTime * 2.6) * 0.3
                   + sin(wp.y * 0.09 - uTime * 0.9) * 0.35 + sin(wp.x * 1.3 + wp.y * 1.1 + uTime * 5.0) * 0.08;
        ${tree ? `
        float hh = aSway; vH = 0.0;
        float bend = (0.25 + 0.3 * wave) * uWind * hh * hh;
        mvPosition.x += bend * 0.9; mvPosition.z += bend * 0.4;` : `
        float hh = position.y; vH = hh;
        float sc = length(instanceMatrix[1].xyz);
        float bend = (0.3 + 0.38 * wave) * uWind * hh * hh * sc${flower ? ' * 0.8' : ''};
        mvPosition.x += bend * 0.9; mvPosition.z += bend * 0.4; mvPosition.y -= bend * bend * 0.35;`}
        mvPosition = viewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    if (flower) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `
        vColor = vec3(color.rgb);
        #ifdef USE_INSTANCING_COLOR
          vColor = mix(color.rgb, color.rgb * instanceColor.rgb, aHead);
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight; varying float vH;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${flower ? 'totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.8, 0.9, vH) * (0.12 + 0.06 * uNight);' : ''}`);
    if (!tree) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => 'kitwind' + (flower ? 'f' : '') + (tree ? 't' : '');
  return mat;
}
const MATS = {};
const windMat = (k, f, t) => MATS[k] || (MATS[k] = windMaterial(f, t));

function placer(o, n, place) {
  const R = rnd(o.seed ?? 7), cx = o.center?.x ?? 0, cz = o.center?.z ?? 0, r = o.r ?? 20, rMin = o.rMin ?? 0;
  let i = 0, guard = 0;
  while (i < n && guard++ < n * 40) {
    const a = R() * Math.PI * 2, d = Math.sqrt(rMin * rMin + R() * (r * r - rMin * rMin));
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (o.mask && !o.mask(x, z)) continue;
    if (place(i, x, z, R) === false) continue;
    i++;
  }
  return i;
}
const wrap = (mesh, n) => { mesh.count = n; mesh.computeBoundingSphere(); return { mesh, meshes: [mesh], count: n, setCount: (k) => { mesh.count = Math.min(n, Math.max(0, k | 0)); } }; };

export function createGrass(o = {}) {
  const hs = [0, 0.3, 0.62], W = 0.032, P = [], C = [], N = [], I = [];
  const base = new THREE.Color(o.colors?.[0] || '#34461a'), tip = new THREE.Color(o.colors?.[1] || '#cdbf72'), c = new THREE.Color();
  hs.forEach((h) => { const w = W * (1 - h * 0.75); c.copy(base).lerp(tip, Math.pow(h, 1.2)); P.push(-w, h, 0, w, h, 0); C.push(c.r, c.g, c.b, c.r, c.g, c.b); N.push(0, 1, 0, 0, 1, 0); });
  P.push(0, 1, 0); C.push(tip.r, tip.g, tip.b); N.push(0, 1, 0);
  for (let s = 0; s < hs.length - 1; s++) { const a = s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const t = (hs.length - 1) * 2; I.push(t, t + 1, t + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setIndex(I);
  const count = o.count ?? 2000, [h0, h1] = o.height || [0.28, 0.73];
  const mesh = new THREE.InstancedMesh(geo, windMat('grass', false, false), count);
  const n = placer(o, count, (i, x, z, R) => {
    const patch = 0.5 + 0.5 * fbm2(x * 0.12, z * 0.12);
    _o.position.set(x, (o.heightAt ? o.heightAt(x, z) : 0) - 0.02, z);
    _o.rotation.set((R() - 0.5) * 0.35, R() * Math.PI, (R() - 0.5) * 0.35);
    _o.scale.set(0.7 + R() * 0.7, (h0 + R() * (h1 - h0)) * (0.6 + patch * 0.8), 1);
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    const v = 0.78 + R() * 0.4; mesh.setColorAt(i, _c.setRGB(v * (0.95 + patch * 0.15), v, v * (0.85 + R() * 0.2)));
  });
  mesh.receiveShadow = true;
  return wrap(mesh, n);
}

export function createFlowers(o = {}) {
  const P = [], C = [], N = [], H = [], I = [];
  const stem = new THREE.Color('#4d5e22'), heart = new THREE.Color('#e0b23a');
  P.push(-0.012, 0, 0, 0.012, 0, 0, 0, 0.88, 0);
  for (let k = 0; k < 3; k++) { C.push(stem.r, stem.g, stem.b); N.push(0, 1, 0); H.push(0); }
  I.push(0, 1, 2);
  const cy = 0.9, tilt = 0.45, v = (x, y, z) => [x, cy + y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
  P.push(...v(0, 0.02, 0)); C.push(heart.r, heart.g, heart.b); N.push(0, 1, 0); H.push(0);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, rr = k % 2 ? 0.075 : 0.12; P.push(...v(Math.cos(a) * rr, -0.012 * (k % 2 ? 0 : 1), Math.sin(a) * rr)); C.push(1, 1, 1); N.push(0, 1, 0); H.push(1); }
  for (let k = 0; k < 8; k++) I.push(3, 4 + k, 4 + ((k + 1) % 8));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('aHead', new THREE.Float32BufferAttribute(H, 1)); geo.setIndex(I);
  const SPECIES = o.colors || [['#a77be0', '#b98ae8', '#9468d0'], ['#f0c93a', '#e6b52c', '#f6dc6a'], ['#f4f0e6', '#ece6f2', '#fff8e8'], ['#d2482a', '#e0602e']];
  const count = o.count ?? 600, [s0, s1] = o.height || [0.6, 0.95];
  const mesh = new THREE.InstancedMesh(geo, windMat('flower', true, false), count);
  const n = placer(o, count, (i, x, z, R) => {
    const patch = fbm2(x * 0.05 + 31, z * 0.05 - 7);
    if (patch < 0.0 + R() * 0.22) return false;
    const sp = Math.floor((fbm2(x * 0.025 - 50, z * 0.025 + 20) * 0.5 + 0.5) * SPECIES.length * 0.999 + (R() < 0.2 ? R() * 2 : 0)) % SPECIES.length;
    _o.position.set(x, (o.heightAt ? o.heightAt(x, z) : 0) - 0.02, z);
    _o.rotation.set((R() - 0.5) * 0.3, R() * Math.PI * 2, (R() - 0.5) * 0.3);
    const s = s0 + R() * (s1 - s0); _o.scale.set(s, s, s);
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    const pal = SPECIES[sp]; mesh.setColorAt(i, _c.set(pal[Math.floor(R() * pal.length)]).multiplyScalar(0.9 + R() * 0.2));
  });
  mesh.receiveShadow = true;
  return wrap(mesh, n);
}

export function createRocks(o = {}) {
  const geo = new THREE.IcosahedronGeometry(1, o.low ? 0 : 1), p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.28 * noise2(v.x * 1.7 + 3, v.y * 1.7 + v.z * 1.3) + 0.12 * noise2(v.z * 3.1, v.x * 3.3 - v.y);
    v.multiplyScalar(k); if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const m = MATS.rock || (MATS.rock = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true }));
  const count = o.count ?? 60, TINTS = o.colors || ['#8d877c', '#77736b', '#9a917f', '#6c6a64', '#8f8a70'], [z0, z1] = o.height || [0.18, 1.2];
  const mesh = new THREE.InstancedMesh(geo, m, count);
  const n = placer(o, count, (i, x, z, R) => {
    const big = R() < 0.18, s = big ? z1 * (0.6 + R() * 0.4) : z0 + R() * (z1 - z0) * 0.4;
    _o.position.set(x, (o.heightAt ? o.heightAt(x, z) : 0) - s * 0.25, z);
    _o.rotation.set(R() * 0.5, R() * Math.PI * 2, R() * 0.5);
    _o.scale.set(s * (0.8 + R() * 0.6), s * (0.45 + R() * 0.35), s * (0.8 + R() * 0.5));
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    mesh.setColorAt(i, _c.set(TINTS[Math.floor(R() * TINTS.length)]));
  });
  mesh.castShadow = !!o.castShadow; mesh.receiveShadow = true;
  return wrap(mesh, n);
}

// ---------------------------------------------------------------- trees
export const TREE_KINDS = ['poplar', 'willow', 'pine', 'birch', 'larch', 'pine-snow', 'birch-rime', 'fruit', 'shrub'];
const TREE_H = { poplar: 14, willow: 8, pine: 13, birch: 11, larch: 14, 'pine-snow': 12, 'birch-rime': 10, fruit: 5, shrub: 1.4 };
function blob(r, detail, seed, sx = 1, sy = 1, sz = 1, k = 0.3) {
  const g0 = new THREE.IcosahedronGeometry(r, detail); g0.deleteAttribute('uv'); g0.deleteAttribute('normal');
  const g = mergeVertices(g0), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const f = 1 + k * noise2(v.x * 2.3 + seed, v.y * 2.1 + v.z * 1.9 - seed) + k * 0.5 * noise2(v.z * 5.1 - seed, v.x * 4.7 + v.y * 3.3); p.setXYZ(i, v.x * r * f * sx, v.y * r * f * sy, v.z * r * f * sz); }
  return g;
}
// vertex colours: vertical gradient × inner-crown occlusion × jitter
function colorize(g, top, bottom, y0, y1, jitter = 0.08, seed = 1, ao = 0) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), a = new THREE.Color(bottom), b = new THREE.Color(top), R = rnd(seed), p = g.attributes.position;
  g.computeBoundingBox(); const bb = g.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, rr = Math.max(1e-3, (bb.max.x - bb.min.x) / 2);
  for (let i = 0; i < n; i++) {
    const k = THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1), rad = Math.min(1, Math.hypot(p.getX(i) - cx, p.getZ(i) - cz) / rr);
    _c.copy(a).lerp(b, k).multiplyScalar((1 - jitter + R() * jitter * 2) * (1 - ao + ao * rad));
    c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const trunk = (h, r0, r1, col, seg = 6, bands = null) => {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, bands ? 8 : 2, true).translate(0, h / 2, 0); g.deleteAttribute('uv');
  colorize(g, col, new THREE.Color(col).multiplyScalar(0.7).getStyle(), 0, h, 0.05);
  if (bands) { const p = g.attributes.position, c = g.attributes.color; _c.set(bands); for (let i = 0; i < p.count; i++) if (noise2(p.getY(i) * 3.1, Math.atan2(p.getX(i), p.getZ(i)) * 1.3) > 0.25) c.setXYZ(i, _c.r, _c.g, _c.b); }
  return g;
};
// a jagged cone tier for conifers (rim droops and wobbles)
function tier(r, h, seg, seed) {
  const g = new THREE.ConeGeometry(r, h, seg, 2, false); g.deleteAttribute('uv');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z) / r, a = Math.atan2(z, x);
    const w = 1 + 0.16 * Math.sin(a * 5 + seed) + 0.1 * noise2(a * 2 + seed, y);
    p.setXYZ(i, x * w, y - d * d * 0.35 * h * (0.6 + 0.4 * Math.sin(a * 3 + seed)), z * w);
  }
  return g;
}
const ni = (g) => g;
export function treeGeometry(kind, o = {}) {
  const far = !!o.far, low = !!o.low, d = low ? 1 : 2, parts = [];
  const C = (k, d0) => (o.colors && o.colors[k]) || d0;
  const add = (g) => { g = ni(g); if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal'); parts.push(g); return g; };
  if (far) { // ≤ 40 tris silhouettes
    const H = TREE_H[kind] || 8, narrow = kind === 'poplar' ? 0.16 : kind === 'pine' || kind === 'larch' || kind === 'pine-snow' ? 0.3 : kind === 'shrub' ? 0.7 : 0.42;
    const conical = ['pine', 'larch', 'pine-snow'].includes(kind);
    if (conical) { // two stacked tiers (28 tris) read as a spruce, not a teepee
      const snow = kind === 'pine-snow', dark = snow ? '#2b4437' : kind === 'pine' ? '#1f3424' : '#3e5428';
      colorize(add(new THREE.ConeGeometry(H * narrow, H * 0.56, 7).translate(0, H * 0.36, 0)), snow ? '#7d909a' : kind === 'pine' ? '#2e4a32' : '#5e7a36', dark, H * 0.08, H * 0.64, 0.05);
      colorize(add(new THREE.ConeGeometry(H * narrow * 0.66, H * 0.5, 7).translate(0, H * 0.73, 0)), snow ? '#c8d6e2' : kind === 'pine' ? '#355438' : '#6a843c', dark, H * 0.48, H * 0.98, 0.05);
    } else {
      // rounded, tapering lathe crown (6 × 3 = 36 tris) instead of a diamond octahedron
      const pr = [[0, 0.16], [1, 0.4], [0.72, 0.7], [0, 1]].map(([r, y]) => new THREE.Vector2(r * H * narrow * 1.05, H * (0.14 + y * 0.84)));
      const g = mergeVertices(new THREE.LatheGeometry(pr, 6).deleteAttribute('normal').deleteAttribute('uv'));
      const top = kind === 'birch-rime' ? '#e4ecf4' : kind === 'birch' ? '#a3b462' : '#6a8440';
      colorize(add(g), top, '#2f3e26', 0, H, 0.05);
    }
  } else if (kind === 'poplar') { // 新疆杨: tall narrow column
    // 4 stacked, offset, tapering clusters (not one smooth spindle); same tris as before (low: 4 × 20, desk: 4 × 80)
    add(trunk(6.5, 0.22, 0.09, '#a6a696', 6));
    [[0, 5.7, 1.25, 1.9], [0.3, 8.1, 1.15, 2.0], [0.25, 10.5, 0.92, 1.75], [0.12, 12.5, 0.6, 1.25]].forEach(([ox, y, r, sy], i) =>
      colorize(add(blob(1, low ? 0 : 1, 1.3 + i * 2.1, r, sy, r, 0.24).translate(ox * Math.cos(i * 2.4), y, ox * Math.sin(i * 2.4))), C('top', '#7f9a48'), C('bottom', '#3c5826'), 4.5, 13.6, 0.1, 2 + i, 0.45));
  } else if (kind === 'willow') { // Jiangnan willow: soft sage crown + drooping lobes (no lampshade skirt)
    add(trunk(3.1, 0.34, 0.2, '#5a4a38', 7));
    colorize(add(blob(1, low ? 0 : 1, 2, 2.6, 1.3, 2.6, 0.3).translate(0, 5.4, 0)), C('top', '#86a668'), C('bottom', '#3e5c35'), 3.8, 6.9, 0.1, 3, 0.4);
    if (low) colorize(add(blob(1, 0, 6, 1.8, 1.0, 1.8, 0.3).translate(0.5, 6.3, -0.3)), C('top', '#86a668'), C('bottom', '#4a6a3e'), 4.8, 7.4, 0.1, 6, 0.3);
    const nl = low ? 4 : 5;
    for (let i = 0; i < nl; i++) {
      const a = (i / nl) * Math.PI * 2 + 0.4, rr = 2.0 + 0.3 * Math.sin(i * 2.7);
      colorize(add(blob(1, 0, 30 + i, 0.95, 1.9 + 0.25 * Math.cos(i * 1.9), 0.95, 0.22).translate(Math.cos(a) * rr, 3.7 - 0.2 * (i % 2), Math.sin(a) * rr)), C('top', '#7a9c5c'), C('bottom', '#3e5c35'), 1.8, 5.6, 0.12, 31 + i, 0.2);
    }
  } else if (kind === 'pine' || kind === 'pine-snow') {
    add(trunk(4, 0.28, 0.14, '#5a3e2a', 6));
    const snow = kind === 'pine-snow', n = low ? 3 : 4, seg = low ? 7 : 10;
    for (let i = 0; i < n; i++) {
      const r = 3.0 - i * (2.2 / n), y = 2.6 + i * (8 / n);
      colorize(add(tier(r, 3.8 - i * 0.35, seg, i * 1.7).translate(0, y + 1.7, 0)), C('top', '#3c5c3a'), C('bottom', '#18301f'), y, y + 3.6, 0.1, 5 + i, 0.5);
      if (snow) colorize(add(tier(r * 0.8, 1.5, seg, i * 1.7).translate(0, y + 2.75, 0)), '#f6f8fa', '#d6e0ea', y + 2, y + 3.4, 0.03);
    }
  } else if (kind === 'birch' || kind === 'birch-rime') { // light, asymmetric faceted clusters on a white trunk
    const rime = kind === 'birch-rime';
    add(trunk(6.5, rime ? 0.2 : 0.16, 0.08, '#ece8e0', 6, '#2a2622'));
    const nb = low ? 4 : 6;
    for (let i = 0; i < nb; i++) {
      const a = i * 2.4, r = 0.95 + 0.25 * Math.sin(i * 1.7), off = 0.55 + 0.4 * (i % 2);
      colorize(add(blob(1, 0, 7 + i, 1.3 * r, 0.85 * r, 1.15 * r, 0.3).translate(Math.cos(a) * off, 5.9 + i * (low ? 1.2 : 0.8), Math.sin(a) * off)),
        rime ? '#edf4fc' : C('top', '#a9bd62'), rime ? '#b6cade' : C('bottom', '#5a7a36'), 5, 10, 0.1, 9 + i, 0.3);
    }
  } else if (kind === 'larch') {
    add(trunk(4, 0.25, 0.1, '#5a3e2a', 6));
    const n = low ? 3 : 4;
    for (let i = 0; i < n; i++) { const r = 2.6 - i * (2 / n), y = 3 + i * (8 / n); colorize(add(tier(r, 4.2, low ? 7 : 9, i * 2.3).translate(0, y + 2, 0)), C('top', '#a4bc5e'), C('bottom', '#4a6a32'), y, y + 4, 0.1, 13 + i, 0.4); }
  } else if (kind === 'fruit') {
    add(trunk(1.8, 0.16, 0.09, '#5a4232', 6));
    colorize(add(blob(1, d, 11, 2.0, 1.5, 2.0, 0.28).translate(0, 3.2, 0)), C('top', '#86a64e'), C('bottom', '#46662a'), 1.8, 4.8, 0.1, 17, 0.4);
    if (!low) { for (let i = 0; i < 4; i++) colorize(add(blob(0.3, 0, 3 + i).translate(Math.cos(i * 1.6) * 1.8, 3.4 + Math.sin(i * 3) * 0.6, Math.sin(i * 1.6) * 1.8)), C('blossom', '#f2d6dc'), C('blossom', '#f2d6dc'), 0, 1, 0.05); }
  } else { // shrub
    for (let i = 0; i < (low ? 2 : 3); i++) colorize(add(blob(0.6, 1, 20 + i, 1, 0.75, 1, 0.3).translate(Math.cos(i * 2.1) * 0.45, 0.45, Math.sin(i * 2.1) * 0.45)), C('top', '#6e8a40'), C('bottom', '#3e5426'), 0, 1.2, 0.1, 21 + i, 0.3);
  }
  const g = mergeGeometries(parts, false);
  g.computeVertexNormals();
  const H = TREE_H[kind] || 8, p = g.attributes.position, sw = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) sw[i] = Math.max(0, p.getY(i) / H) * (kind === 'shrub' ? 0.25 : 0.45) * Math.sqrt(H / 8);
  g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
  return g;
}
const TREE_GEO = new Map();
export function createTrees(o = {}) {
  const kind = TREE_KINDS.includes(o.kind) ? o.kind : 'poplar', key = `${kind}|${!!o.far}|${!!o.low}|${JSON.stringify(o.colors || '')}`;
  if (!TREE_GEO.has(key)) TREE_GEO.set(key, treeGeometry(kind, o));
  const pts = o.points || [], mesh = new THREE.InstancedMesh(TREE_GEO.get(key), windMat('tree', false, true), Math.max(1, pts.length));
  const R = rnd(o.seed ?? 3);
  pts.forEach((t, i) => {
    _o.position.set(t.x, (o.heightAt ? o.heightAt(t.x, t.z) : 0) - 0.15, t.z);
    _o.rotation.set(0, t.ry ?? R() * Math.PI * 2, 0); const s = t.s ?? 1; _o.scale.set(s, s * (0.9 + R() * 0.2), s);
    _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix);
    mesh.setColorAt(i, _c.setRGB(1, 1, 1).multiplyScalar(0.88 + R() * 0.24));
  });
  mesh.castShadow = !o.far && !!o.castShadow; mesh.receiveShadow = !o.far;
  return wrap(mesh, pts.length);
}
export const rockMaterial = () => MATS.rock || std('#888888');
