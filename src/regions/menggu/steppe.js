// region-menggu: steppe ground cover ported from menggu-steppe world.js (wind grass, wildflowers, rocks, worn paths).
// Terrain + lake water are core's now (contracts features); this file only adds what grows/lies on it.
import * as THREE from 'three';
import { U, LOW, heightAt, noise, fbm, ss, LAKE } from './local.js';

const lakeR = (a) => LAKE.r + 1.8 * Math.sin(3 * a + 1.1) + 1.1 * Math.sin(5 * a + 2.3);
export function waterDist(x, z) { const dx = x - LAKE.x, dz = z - LAKE.z; return Math.hypot(dx, dz) - lakeR(Math.atan2(dz, dx)); }
const RMAX = 83;   // region R 85: keep cover inside

// ---------- worn paths (shared by the terrain shader and grass/flower thinning) ----------
const trackR = (a) => 44 + 5 * Math.sin(2 * a + 0.7) + 3 * Math.sin(3 * a + 2); // == horses.js trackRadius
const FOOT = [[-3.2, -3.6], [-6.2, -17], [-4.6, -31], [-8.4, -45], [-9.4, -56.5]]; // ger → ovoo footpath
const CART = [[4.5, 8.5], [13, 21], [27, 37], [50, 58], [56, 61.5]]; // cart track to the south-east
function segDist(x, z, P) {
  let best = 1e9;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1];
    const ex = bx - ax, ez = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    best = Math.min(best, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return best;
}
export function wornAt(x, z) {
  const r = Math.hypot(x, z);
  const track = 1 - ss(1.0, 2.4, Math.abs(r - trackR(Math.atan2(z, x))));
  const foot = 1 - ss(0.35, 0.9, segDist(x, z, FOOT));
  const cd = segDist(x, z, CART);
  const rut = (1 - ss(0.12, 0.32, Math.abs(cd - 0.8))) * ss(4, 9, r);
  return Math.max(track * 0.85, foot, rut * 0.9);
}

// ---------- wind shader shared by grass and wildflowers ----------
function windMaterial(flower) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.uniforms.uWind = U.wind;
    s.uniforms.uGlow = U.grassGlow;
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uWind; varying float vH;${flower ? '\nattribute float aHead;' : ''}`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        float hh = position.y; vH = hh;
        vec2 wp = mvPosition.xz;
        float wave = sin(wp.x * 0.11 + uTime * 1.7) * 0.5
                   + sin(wp.x * 0.05 + wp.y * 0.17 + uTime * 2.6) * 0.3
                   + sin(wp.y * 0.09 - uTime * 0.9) * 0.35
                   + sin(wp.x * 1.3 + wp.y * 1.1 + uTime * 5.0) * 0.08;
        float sc = length(instanceMatrix[1].xyz);
        float bend = (0.3 + 0.38 * wave) * uWind * hh * hh * sc${flower ? ' * 0.8' : ''};
        mvPosition.x += bend * 0.9; mvPosition.z += bend * 0.4; mvPosition.y -= bend * bend * 0.35;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    if (flower) {
      s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `
        vColor = vec3(color.rgb);
        #ifdef USE_INSTANCING_COLOR
          vColor = mix(color.rgb, color.rgb * instanceColor.rgb, aHead);
        #endif`);
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow; uniform float uNight; varying float vH;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${flower ? 'totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.8, 0.9, vH) * (0.12 + 0.06 * uNight);' : 'totalEmissiveRadiance += uGlow * vH * vH * vH;'}`);
  };
  return mat;
}

export function createGrass(count, radius) {
  // a tapered blade, 0..1 tall, normals pointing up for soft lawn-like shading
  const hs = LOW ? [0, 0.45] : [0, 0.3, 0.62];   // phones: 3-tri blades
  const W = LOW ? 0.05 : 0.032;   // phones: fewer, wider blades read as turf instead of sticks
  const P = [], C = [], N = [], I = [];
  const base = new THREE.Color("#2f4718"), tip = new THREE.Color("#b9bc6a"), c = new THREE.Color();
  hs.forEach((h) => {
    const w = W * (1 - h * 0.75);
    c.copy(base).lerp(tip, Math.pow(h, 1.2));
    P.push(-w, h, 0, w, h, 0);
    C.push(c.r, c.g, c.b, c.r, c.g, c.b);
    N.push(0, 1, 0, 0, 1, 0);
  });
  P.push(0, 1, 0); C.push(tip.r, tip.g, tip.b); N.push(0, 1, 0);
  for (let s = 0; s < hs.length - 1; s++) { const a = s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const t = (hs.length - 1) * 2; I.push(t, t + 1, t + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setIndex(I);

  const mesh = new THREE.InstancedMesh(geo, windMaterial(false), count);
  const d = new THREE.Object3D();
  const col = new THREE.Color();
  let i = 0, guard = 0;
  while (i < count) {
    const r = radius * Math.pow(Math.random(), 0.62);
    const a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) < 4.6) continue; // not inside the ger
    // thin out along the worn race track, footpath and cart ruts so the dirt reads
    if (guard++ < count * 3 && Math.random() < wornAt(x, z) * 0.9) continue;
    const patch = 0.5 + 0.5 * fbm(x * 0.12, z * 0.12);
    d.position.set(x, heightAt(x, z) - 0.02, z);
    d.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
    const h = (0.28 + Math.random() * 0.45) * (0.6 + patch * 0.8);
    d.scale.set(0.7 + Math.random() * 0.7, h, 1);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    const v = 0.78 + Math.random() * 0.4;
    col.setRGB(v * (0.95 + patch * 0.15), v, v * (0.85 + Math.random() * 0.2));
    mesh.setColorAt(i, col);
    i++;
  }
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- wildflowers: drifts of purple asters, yellow potentilla, white edelweiss and the odd red 山丹 lily ----------
export function createFlowers(count, radius) {
  const P = [], C = [], N = [], H = [], I = [];
  const stem = new THREE.Color('#4d5e22'), heart = new THREE.Color('#e0b23a');
  // stem: one thin tapered triangle
  P.push(-0.012, 0, 0, 0.012, 0, 0, 0, 0.88, 0);
  for (let k = 0; k < 3; k++) { C.push(stem.r, stem.g, stem.b); N.push(0, 1, 0); H.push(0); }
  I.push(0, 1, 2);
  // head: 4-petal star (8 rim verts) tilted toward the light
  const cy = 0.9, tilt = 0.45;
  const v = (x, y, z) => { const yy = y * Math.cos(tilt) - z * Math.sin(tilt), zz = y * Math.sin(tilt) + z * Math.cos(tilt); return [x, cy + yy, zz]; };
  P.push(...v(0, 0.02, 0)); C.push(heart.r, heart.g, heart.b); N.push(0, 1, 0); H.push(0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, rr = k % 2 ? 0.075 : 0.12;
    P.push(...v(Math.cos(a) * rr, -0.012 * (k % 2 ? 0 : 1), Math.sin(a) * rr));
    C.push(1, 1, 1); N.push(0, 1, 0); H.push(1);
  }
  for (let k = 0; k < 8; k++) I.push(3, 4 + k, 4 + ((k + 1) % 8));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('aHead', new THREE.Float32BufferAttribute(H, 1));
  geo.setIndex(I);
  const mesh = new THREE.InstancedMesh(geo, windMaterial(true), count);
  const SPECIES = [['#a77be0', '#b98ae8', '#9468d0'], ['#f0c93a', '#e6b52c', '#f6dc6a'], ['#f4f0e6', '#ece6f2', '#fff8e8'], ['#d2482a', '#e0602e']];
  const d = new THREE.Object3D(), c = new THREE.Color();
  let i = 0, guard = 0;
  while (i < count && guard++ < count * 40) {
    const r = 5.2 + (radius - 5.2) * Math.pow(Math.random(), 0.8);
    const a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const patch = fbm(x * 0.05 + 31, z * 0.05 - 7);
    if (patch < 0.14 + Math.random() * 0.22) continue;
    if (wornAt(x, z) > 0.2 || waterDist(x, z) < 2) continue;
    const sp = fbm(x * 0.025 - 50, z * 0.025 + 20);
    const k = Math.random() < 0.035 ? 3 : sp < -0.12 ? 0 : sp < 0.1 ? 1 : 2;
    const pick = Math.random() < 0.2 ? Math.floor(Math.random() * 3) : k; // a few strays in every drift
    d.position.set(x, heightAt(x, z) - 0.02, z);
    d.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.3);
    const s = (pick === 3 ? 0.85 : 0.6) + Math.random() * 0.35;
    d.scale.set(s * (pick === 3 ? 1.25 : 1), s, s * (pick === 3 ? 1.25 : 1));
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    const pal = SPECIES[pick];
    c.set(pal[Math.floor(Math.random() * pal.length)]).multiplyScalar(0.9 + Math.random() * 0.2);
    mesh.setColorAt(i, c);
    i++;
  }
  mesh.count = i;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- scattered granite boulders with lichen ----------
export function createRocks(count) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.28 * noise(v.x * 1.7 + 3, v.y * 1.7 + v.z * 1.3) + 0.12 * noise(v.z * 3.1, v.x * 3.3 - v.y);
    v.multiplyScalar(k); if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const d = new THREE.Object3D(), c = new THREE.Color();
  const TINTS = ['#8d877c', '#77736b', '#9a917f', '#6c6a64', '#8f8a70'];
  const avoid = [[0, 0, 16], [7, -1, 5], [18, -1, 8], [30, -1, 8], [15, -17, 12], [-16, 18, 9], [20, -22, 6], [-10, -64, 9], [-78, -30, 8], [72, -94, 8], [-28, -120, 8], [100, -36, 8], [-118, 34, 8]];
  let i = 0, guard = 0;
  while (i < count && guard++ < count * 60) {
    // clusters: a few seeds, rocks scattered around them
    const seed = Math.floor(Math.random() * 18);
    const sa = hash(seed, 1) * Math.PI * 2, sr = 22 + hash(seed, 2) * 56;
    const x = Math.cos(sa) * sr + (Math.random() - 0.5) * 18, z = Math.sin(sa) * sr + (Math.random() - 0.5) * 18;
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    if (wornAt(x, z) > 0.1 || waterDist(x, z) < 3) continue;
    const r = Math.hypot(x, z);
    if (Math.abs(r - trackR(Math.atan2(z, x))) < 7) continue;
    const big = Math.random() < 0.18;
    const s = (big ? 0.9 + Math.random() * 1.1 : 0.18 + Math.random() * 0.5) * (1 + ss(80, 180, r) * 0.8);
    d.position.set(x, heightAt(x, z) - s * 0.25, z);
    d.rotation.set(Math.random() * 0.5, Math.random() * Math.PI * 2, Math.random() * 0.5);
    d.scale.set(s * (0.8 + Math.random() * 0.6), s * (0.45 + Math.random() * 0.35), s * (0.8 + Math.random() * 0.5));
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    c.set(TINTS[Math.floor(Math.random() * TINTS.length)]);
    mesh.setColorAt(i, c);
    i++;
  }
  mesh.count = i;
  mesh.castShadow = !LOW;
  mesh.receiveShadow = true;
  return mesh;
}

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123; return s - Math.floor(s); }

// ---------- worn paths as one transparent ribbon mesh (the old terrain shader drew them; core's splat only knows roads) ----------
export function createWorn() {
  const P = [], C = [], I = [];
  const dirt = new THREE.Color('#7d6a48');
  // lateral offsets/alphas across a ribbon
  function ribbon(pts, prof, closed) {
    const n = pts.length, base = P.length / 3, m = prof.length;
    for (let i = 0; i < n; i++) {
      const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      for (const [off, al] of prof) {
        const x = pts[i][0] - tz * off, z = pts[i][1] + tx * off;
        const k = 0.8 + 0.35 * (0.5 + 0.5 * noise(x * 0.9, z * 0.9));
        P.push(x, heightAt(x, z) + 0.1, z);
        C.push(dirt.r * k, dirt.g * k, dirt.b * k, al * (0.75 + 0.25 * noise(x * 0.4 + 7, z * 0.4)));
      }
    }
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) for (let j = 0; j < m - 1; j++) {
      const a = base + i * m + j, b = base + ((i + 1) % n) * m + j;
      I.push(a, a + 1, b, a + 1, b + 1, b);   // CCW seen from above
    }
  }
  const ring = [];
  for (let i = 0; i < 220; i++) { const a = (i / 220) * Math.PI * 2, r = trackR(a); ring.push([Math.cos(a) * r, Math.sin(a) * r]); }
  ribbon(ring, [[-2.6, 0], [-1.1, 0.82], [1.1, 0.82], [2.6, 0]], true);
  const dense = (L, step) => { const o = []; for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1]; const k = Math.ceil(Math.hypot(bx - ax, bz - az) / step); for (let s = 0; s < k; s++) o.push([ax + (bx - ax) * s / k, az + (bz - az) * s / k]); } o.push(L[L.length - 1]); return o; };
  ribbon(dense(FOOT, 0.8), [[-0.95, 0], [-0.35, 0.9], [0.35, 0.9], [0.95, 0]], false);
  const cart = dense(CART, 1.0);
  ribbon(cart, [[-1.15, 0], [-0.8, 0.55], [-0.45, 0]], false);   // softer ruts: they read as brown smears under the home view
  ribbon(cart, [[0.45, 0], [0.8, 0.55], [1.15, 0]], false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
  // make sure the ribbon faces up (front side seen from above)
  const ay = P[I[0] * 3 + 1], v0 = new THREE.Vector3(P[I[0] * 3], 0, P[I[0] * 3 + 2]), v1 = new THREE.Vector3(P[I[1] * 3], 0, P[I[1] * 3 + 2]), v2 = new THREE.Vector3(P[I[2] * 3], 0, P[I[2] * 3 + 2]);
  void ay;
  const ny = (v1.z - v0.z) * (v2.x - v0.x) - (v1.x - v0.x) * (v2.z - v0.z);   // y of (v1-v0)×(v2-v0)
  if (ny < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  geo.setIndex(I); geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true; mesh.renderOrder = -1; mesh.name = 'worn';
  return mesh;
}
