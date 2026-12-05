// region-zang: the yak (牦牛, the Tibetan emblem) — one merged geometry, instanced herd, grazing head + tail swish in the
// vertex shader (U.time), per-instance coat colour via instanceColor on the tinted parts only (horns / hooves keep theirs).
// Shape from research emblem notes: massive shoulder hump, head held low, upcurved horns, long hair skirt to the knees, bushy tail.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, TG, rnd } from '../../kit/geo.js';
import { U } from '../../kit/mat.js';

const _c = new THREE.Color();
// part(geo, hex, tint 0..1 (1 = takes the coat colour), w: 0 body · 1 head · 2 tail · 3 neck (blends body → head by z))
function part(geo, hex, tint, w) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), at = new Float32Array(n), aw = new Float32Array(n);
  _c.set(hex);
  const p = g.attributes.position;
  for (let i = 0; i < n; i++) {
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; at[i] = tint;
    // neck blends into the head pivot; the tail is rigid
    aw[i] = w === 3 ? Math.min(1, Math.max(0, (p.getZ(i) - 0.95) / 0.45)) : w;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aTint', new THREE.BufferAttribute(at, 1));
  g.setAttribute('aW', new THREE.BufferAttribute(aw, 1));
  return g;
}

const jag = (g, k, seed) => { const p = g.attributes.position, R = rnd(seed); for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) + (R() - 0.5) * k); g.computeVertexNormals(); return g; };

/** Yak geometry, facing +z, hooves at y = 0, ~2.5 m long, hump ~1.6 m. low → fewer segments (phone). */
export function yakGeometry(low = false) {
  const s = low ? 7 : 10, L = [];
  const coat = '#ffffff', skirt = '#b8b8b8';
  L.push(part(TG(G.sph(0.5, s), 0, 1.0, 0, 0, 0, 0, 1.04, 1.12, 2.3), coat, 1, 0));            // torso
  L.push(part(TG(G.sph(0.5, s), 0, 1.26, 0.42, -0.15, 0, 0, 1.0, 0.86, 1.35), coat, 1, 0));     // shoulder hump
  L.push(part(jag(TG(G.cyl(0.5, 0.6, 0.56, s + 2, true), 0, 0.73, 0.02, 0, 0, 0, 1, 1, 2.05), 0.12, 3), skirt, 1, 0)); // hair skirt
  for (const [x, z] of [[-0.27, 0.7], [0.27, 0.7], [-0.27, -0.72], [0.27, -0.72]]) {
    L.push(part(G.rod([x, 0.08, z], [x * 0.95, 0.82, z * 0.95], 0.085, 0.11, 5), coat, 0.85, 0));
    L.push(part(TG(G.cyl(0.075, 0.085, 0.09, 5), x, 0.045, z), '#1a1816', 0, 0));                 // hooves
  }
  L.push(part(G.rod([0, 1.18, 0.9], [0, 0.98, 1.38], 0.34, 0.25, s - 2), coat, 1, 3));           // neck (blends to the head pivot)
  L.push(part(TG(G.sph(0.5, s - 2), 0, 0.86, 1.56, 0.55, 0, 0, 0.46, 0.52, 0.84), coat, 1, 1));   // head
  L.push(part(TG(G.sph(0.14, 6), 0, 0.66, 1.84, 0, 0, 0, 1.1, 0.9, 1), '#8f8577', 0.35, 1));       // muzzle (greyish)
  L.push(part(TG(G.sph(0.17, 6), 0, 1.02, 1.5, 0, 0, 0, 1.3, 0.8, 1), skirt, 1, 1));              // forelock
  for (const sx of [-1, 1]) {
    L.push(part(TG(G.box(0.16, 0.06, 0.09), sx * 0.27, 0.93, 1.47, 0, 0, sx * -0.4), coat, 1, 1)); // ears
    L.push(part(G.rod([sx * 0.15, 1.02, 1.46], [sx * 0.4, 1.08, 1.49], 0.05, 0.04, 5), '#d8ccb2', 0, 1)); // horns: out…
    L.push(part(G.rod([sx * 0.4, 1.08, 1.49], [sx * 0.47, 1.3, 1.42], 0.04, 0.026, 5), '#cfc2a6', 0, 1)); // …up…
    L.push(part(G.rod([sx * 0.47, 1.3, 1.42], [sx * 0.41, 1.43, 1.33], 0.026, 0.006, 4), '#3a3530', 0, 1)); // …dark tip curling in
  }
  L.push(part(G.rod([0, 1.18, -1.08], [0, 0.6, -1.24], 0.05, 0.05, 4), coat, 1, 2));             // tail
  L.push(part(TG(G.sph(0.15, 6), 0, 0.46, -1.27, 0, 0, 0, 0.9, 2.2, 0.9), skirt, 1, 2));         // bushy tuft
  const g = mergeGeometries(L, false);
  L.forEach((x) => x.dispose());
  g.computeBoundingSphere();
  return g;
}

let _mat = null;
/** Shared yak material: grazing head (pivot at the neck) + tail swish, per-instance phase from the instance position. */
export function yakMaterial() {
  if (_mat) return _mat;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; attribute float aTint; attribute float aW;
        mat3 yRotX(float a){ float c = cos(a), s = sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
        mat3 yRotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0.0, -s,c,0.0, 0.0,0.0,1.0); }
        void yakPose(inout vec3 p, inout vec3 n) {
          float ph = 0.0;
          #ifdef USE_INSTANCING
            ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
          #endif
          float f = fract(uTime / 14.0 + ph);
          float g = smoothstep(0.08, 0.24, f) * (1.0 - smoothstep(0.78, 0.94, f));     // head down to graze, up to look around
          float a = mix(-0.08, 0.78, g) + 0.04 * sin(uTime * 5.5 + ph * 20.0) * g + 0.05 * sin(uTime * 0.7 + ph * 9.0) * (1.0 - g);
          if (aW > 1.5) {                                                                // tail swish about its root
            vec3 o = vec3(0.0, 1.18, -1.08);
            mat3 R = yRotZ(0.22 * sin(uTime * 2.3 + ph * 31.0) * (0.6 + 0.4 * sin(uTime * 0.37 + ph * 5.0)));
            p = R * (p - o) + o; n = R * n;
          } else if (aW > 0.001) {                                                       // head + neck about the shoulder pivot
            vec3 o = vec3(0.0, 1.12, 0.95);
            mat3 R = yRotX(a * aW);
            p = R * (p - o) + o; n = R * n;
          }
        }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 yakP = position; yakPose(yakP, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = yakP;')
      .replace('#include <color_vertex>', `vColor = vec3(1.0); vColor *= color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor.rgb, aTint);
        #endif`);
  };
  m.customProgramCacheKey = () => 'zang-yak';
  return (_mat = m);
}

/** Coat colours (research trad-yak: mostly black / dark brown, some piebald-white). */
export const COATS = ['#1c1917', '#2a201a', '#171514', '#3a2a1f', '#231c18', '#d9d2c4', '#1c1917', '#4a3526'];

/** Instanced herd: points [{x, z, ry, s}] in local coords, heightAt(lx, lz) → y. */
export function createHerd(points, heightAt, o = {}) {
  const geo = yakGeometry(o.low);
  const mesh = new THREE.InstancedMesh(geo, yakMaterial(), Math.max(1, points.length));
  const d = new THREE.Object3D(), c = new THREE.Color();
  points.forEach((p, i) => {
    d.position.set(p.x, heightAt(p.x, p.z) - 0.04, p.z); d.rotation.set(0, p.ry, 0); d.scale.setScalar(p.s ?? 1);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, c.set(COATS[(p.coat ?? i) % COATS.length]));
  });
  mesh.count = points.length;
  mesh.computeBoundingSphere();
  mesh.castShadow = !!o.castShadow; mesh.receiveShadow = false;
  mesh.name = 'zang-yaks';
  return mesh;
}
