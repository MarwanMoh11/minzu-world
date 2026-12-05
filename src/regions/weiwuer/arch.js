// region-weiwuer helpers: one patterned vertex-colour material for every static building (1 draw call per batch) and
// geometry builders for the oasis town. Pattern id travels in uv.x (Batch uvRect [p,0,p,0]); the fragment shader draws
// brick / adobe / ikat / carpet / lattice (with real holes) / plaster / glazed tile / wood / gilt in world space.
import * as THREE from 'three';
import { G, TG, TM, mul, Batch } from '../../kit/geo.js';

export const P = { NONE: 0, ADOBE: 1, BRICK: 2, IKAT: 3, CARPET: 4, LATTICE: 5, PLASTER: 6, TILE: 7, WOOD: 8, GOLD: 9 };

const SURF_GLSL = /* glsl */`
varying vec3 vWP; varying vec3 vWN; varying float vPid;
float wwH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wwN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wwH(i), wwH(i + vec2(1.0, 0.0)), f.x), mix(wwH(i + vec2(0.0, 1.0)), wwH(i + vec2(1.0, 1.0)), f.x), f.y); }
vec2 wwUV(){ vec3 n = abs(vWN); if (n.y > 0.72) return vWP.xz; return vec2(n.x > n.z ? vWP.z : vWP.x, vWP.y); }
vec3 wwPal(float k){ return k < 1.0 ? vec3(0.578, 0.006, 0.027) : k < 2.0 ? vec3(0.807, 0.485, 0.004) : k < 3.0 ? vec3(0.013, 0.254, 0.254) : k < 4.0 ? vec3(0.880, 0.815, 0.690) : vec3(0.014, 0.014, 0.016); }
`;

let _surf = null;
/** the region's shared patterned material (vertex colours × procedural world-space detail). */
export function surfaceMaterial() {
  if (_surf) return _surf;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vPid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal); vPid = uv.x;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + SURF_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float pid = floor(vPid + 0.5);
        vec2 uv = wwUV();
        float aa = clamp(1.0 - length(fwidth(uv)) * 6.0, 0.0, 1.0);
        vec3 c = diffuseColor.rgb;
        if (pid < 0.5) { c *= 0.95 + 0.08 * wwN(uv * 2.0); }
        else if (pid < 1.5) { // adobe / mud plaster
          c *= 0.84 + 0.2 * wwN(uv * 0.8) + 0.07 * wwN(uv * 7.0) - 0.05 * wwN(vec2(uv.x * 0.6, uv.y * 9.0));
        } else if (pid < 2.5 || (pid > 4.5 && pid < 5.5)) { // brick (2) / open brick lattice (5)
          float bh = pid < 2.5 ? 0.085 : 0.16, bw = pid < 2.5 ? 0.26 : 0.32;
          float row = floor(uv.y / bh);
          float x = uv.x / bw + 0.5 * mod(row, 2.0);
          vec2 f = fract(vec2(x, uv.y / bh));
          float mortar = max(step(f.x, 0.07), step(f.y, 0.13));
          float tint = 0.88 + 0.22 * wwH(vec2(floor(x), row));
          if (pid > 4.5 && abs(vWN.y) < 0.5 && mod(floor(x), 2.0) < 0.5 && f.x > 0.07 && f.y > 0.13) discard;
          c = mix(c * (0.94 + 0.1 * wwN(uv * 3.0)), c * mix(tint, 1.22, mortar), aa);
        } else if (pid < 3.5) { // etles ikat stripes with blurred zigzag edges
          float u = (vWP.x + vWP.z) * 1.6;
          float s = u + (abs(fract(vWP.y * 2.2 + floor(u) * 0.37) - 0.5) - 0.25) * 0.6;
          float k = mod(floor(s), 5.0), e = fract(s);
          vec3 ca = k < 0.5 ? c : wwPal(k - 1.0), cb = k < 3.5 ? wwPal(k) : c;
          c = mix(ca, cb, smoothstep(0.8, 1.0, e) * aa);
        } else if (pid < 4.5) { // carpet: lozenge medallions + border lines
          vec2 q = uv * 1.7; vec2 f = fract(q) - 0.5;
          float d = abs(f.x) + abs(f.y);
          vec3 gold = vec3(0.72, 0.45, 0.08), navy = vec3(0.02, 0.04, 0.12), cream = vec3(0.8, 0.72, 0.55);
          vec3 cc = d < 0.13 ? navy : d < 0.24 ? gold : d < 0.29 ? cream : c;
          cc = mix(cc, navy, step(0.46, max(abs(f.x), abs(f.y))) * 0.8);
          c = mix(c, cc, aa * 0.9 + 0.1);
        } else if (pid < 6.5) { c *= 0.93 + 0.08 * wwN(uv * 2.5) + 0.03 * wwN(uv * 11.0); }
        else if (pid < 7.5) { c *= 0.9 + 0.14 * wwN(uv * 3.0); }
        else if (pid < 8.5) { c *= 0.82 + 0.2 * wwN(vec2(uv.x * 24.0, uv.y * 1.2)); }
        diffuseColor.rgb = c;
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { float pid = floor(vPid + 0.5); if (pid > 6.5 && pid < 7.5) roughnessFactor = 0.38; if (pid > 8.5) roughnessFactor = 0.32; }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if (floor(vPid + 0.5) > 8.5) metalnessFactor = 0.85;`);
  };
  m.customProgramCacheKey = () => 'weiwuer-surface';
  _surf = m;
  return m;
}

/** pattern batch: Batch with a pattern id per part and an optional base frame (Matrix4) for local building coords. */
export class SB {
  constructor() { this.b = new Batch(); this.M = null; }
  frame(M) { this.M = M; return this; }
  add(geo, color, pat = 0, m = null) {
    const mm = this.M ? (m ? mul(this.M, m) : this.M) : m;
    this.b.add(geo, color, mm, Array.isArray(pat) ? pat : [pat, 0, pat, 0]);
    return this;
  }
  /** box with its BOTTOM at y */
  box(x, y, z, w, h, d, color, pat = 0, ry = 0) { return this.add(G.box(w, h, d), color, pat, TM(x, y + h / 2, z, 0, ry, 0)); }
  cyl(x, y, z, rt, rb, h, seg, color, pat = 0) { return this.add(G.cyl(rt, rb, h, seg), color, pat, TM(x, y + h / 2, z)); }
  rod(a, b, r, color, pat = 0, seg = 5) { return this.add(G.rod(a, b, r, r, seg), color, pat); }
  get size() { return this.b.size; }
  mesh(mat, cast = false, receive = true) { return this.b.mesh(mat, cast, receive); }
}

// ---------------------------------------------------------------- shapes
/** pointed (two-centred) arch outline points, half-width a, spring height hs, centred at u = 0, from left foot to right foot. */
export function archPts(a, hs, k = 1.4, n = 10, cu = 0, v0 = 0) {
  const R = a * k, off = R - a, top = Math.sqrt(R * R - off * off), out = [[cu - a, v0], [cu - a, v0 + hs]];
  for (let i = 1; i <= n; i++) { const ang = Math.atan2(top, -off) * (i / n); out.push([cu + off - Math.cos(ang) * R, v0 + hs + Math.sin(ang) * R]); }
  for (let i = n - 1; i >= 1; i--) { const ang = Math.atan2(top, -off) * (i / n); out.push([cu - off + Math.cos(ang) * R, v0 + hs + Math.sin(ang) * R]); }
  out.push([cu + a, v0 + hs], [cu + a, v0]);
  return out;
}
const shapeOf = (pts) => new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
/** slab of width w × height h (u centred, v from 0) with a pointed-arch hole, extruded `depth` along +z of the shape. */
export function archSlab(w, h, a, hs, depth, k = 1.4) {
  const pts = [[-w / 2, 0], ...archPts(a, hs, k, 10).map(([u, v]) => [u, v]), [w / 2, 0], [w / 2, h], [-w / 2, h]];
  return new THREE.ExtrudeGeometry(shapeOf(pts), { depth, bevelEnabled: false, curveSegments: 1 });
}
/** flat pointed-arch panel (solid), extruded depth. */
export function archPanel(a, hs, depth, k = 1.4) { return new THREE.ExtrudeGeometry(shapeOf(archPts(a, hs, k, 6)), { depth, bevelEnabled: false }); }
/** pointed-arch frame (outline band of width bw). */
export function archFrame(a, hs, bw, depth, k = 1.4) {
  const pts = [...archPts(a + bw, hs, (a * k + bw) / (a + bw), 10), ...archPts(a, hs, k, 10).reverse()];
  return new THREE.ExtrudeGeometry(shapeOf(pts), { depth, bevelEnabled: false });
}
/** crescent finial on a short rod + 3 gilt balls, base at y=0. */
export function finial(sb, x, y, z, s = 1, ry = 0) {
  const M = TM(x, y, z, 0, ry, 0, s);
  sb.add(G.cyl(0.035, 0.05, 0.9, 5), '#d8b25a', P.GOLD, mul(M, TM(0, 0.45, 0)));
  for (const [yy, r] of [[0.25, 0.11], [0.5, 0.085], [0.7, 0.06]]) sb.add(G.sph(r, 7), '#d8b25a', P.GOLD, mul(M, TM(0, yy, 0)));
  sb.add(G.torus(0.2, 0.045, 5, 12, Math.PI * 1.45), '#e0bc62', P.GOLD, mul(M, TM(0, 1.08, 0, 0, 0, Math.PI * 0.775)));
}
