// core: shared uniforms, the one height field (PLAN §2.1), terrain meshes + splat + biome shader (§2.2),
// merged water + ice, wild cover between regions, outer mountain ring.
import * as THREE from 'three';
import { REGIONS, MARKET, ROADS, WORLD, ALL_IDS } from '../contracts.js';

// ---------------------------------------------------------------- shared uniforms (menggu-steppe U, extended)
const nv = (a) => new THREE.Vector3(...a).normalize();
export const U = {
  time: { value: 0 },
  night: { value: 0 },
  wind: { value: 1 },
  grassGlow: { value: new THREE.Color(0, 0, 0) },
  zenith: { value: new THREE.Color('#3a5e94') },
  horizon: { value: new THREE.Color('#eeaa6c') },
  sunCol: { value: new THREE.Color('#ffb35c') },
  sunDir: { value: nv(WORLD.sunDir) },
  moonDir: { value: nv(WORLD.moonDir) },
  flash: { value: new THREE.Color(0, 0, 0) },
  // tier-0 contact shadows (engine/ground.js): two region masks sampled by the terrain shader (0 draw calls). (cx, cz, half-extent, strength)
  csA: { value: new THREE.Vector4(0, 0, 1, 0) }, csB: { value: new THREE.Vector4(0, 0, 1, 0) },
  csATex: { value: null }, csBTex: { value: null },
};

// ---------------------------------------------------------------- noise (menggu world.js)
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123; return s - Math.floor(s); }
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
export function fbm(x, y, o = 4) {
  let v = 0, a = 0.5;
  for (let i = 0; i < o; i++) { v += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
  return v;
}
function ridged(x, y, o = 4) {
  let v = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) { const r = 1 - Math.abs(noise(x, y)); v += a * r * r; n += a; x = x * 2.07 + 5.3; y = y * 2.07 + 1.9; a *= 0.5; }
  return v / n;
}
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- regions table
const BIOME_IDS = ['oasis', 'steppe', 'watertown', 'loess', 'plateau', 'snowforest', 'market'];
const RG = ALL_IDS.map((id) => {
  const L = id === 'market' ? MARKET : REGIONS[id];
  return { id, L, cx: L.center[0], cz: L.center[1], R: L.R, blend: L.blend, level: L.level, biome: L.biome };
});
const RELIEF = {
  steppe: (lx, lz, r) => (fbm(lx * 0.011, lz * 0.011) * 7 + fbm(lx * 0.045 + 40, lz * 0.045)) * (0.1 + 0.9 * ss(9, 40, r)),
  oasis: () => 0,
  watertown: (lx, lz) => fbm(lx * 0.03, lz * 0.03) * 0.3,
  loess: (lx, lz) => fbm(lx * 0.02 + 3, lz * 0.02) * 1.5,
  plateau: (lx, lz) => fbm(lx * 0.018 + 7, lz * 0.018) * 3,
  snowforest: (lx, lz, r) => (fbm(lx * 0.025 + 11, lz * 0.025) * 4 + 1.2) * ss(30, 55, r),
  market: () => 0,
};
const wild = (x, z) => fbm(x * 0.012 + 50, z * 0.012 - 20) * 2.5;

/** Inverse-square-distance blend of region levels (market included). */
export function levelField(x, z) {
  let s = 0, w = 0;
  for (const g of RG) {
    const d = Math.hypot(x - g.cx, z - g.cz) - g.R;
    const k = 1 / Math.max(1, d) ** 2;
    s += k * g.level; w += k;
  }
  return s / w;
}

// ---------------------------------------------------------------- outer mountain ring (r > 400), bearing-dependent
const OUTER = [ // bearing deg (clockwise from north), amplitude m, snow?, forest?
  [0, 40, 0, 0], [45, 60, 0, 1], [90, 35, 0, 0.6], [135, 35, 0, 0.5], [180, 40, 0, 0],
  [225, 190, 1, 0], [270, 150, 1, 0], [312, 150, 1, 0], [340, 60, 0, 0],
];
function outerProfile(b) { // → [amp, snow, forest]
  let a = 0, s = 0, f = 0, w = 0;
  for (const [ob, oa, os, of] of OUTER) {
    let d = Math.abs(b - ob); d = Math.min(d, 360 - d);
    const k = Math.exp(-(d * d) / (2 * 16 * 16));
    a += k * oa; s += k * os; f += k * of; w += k;
  }
  return [a / w, s / w, f / w];
}
const _op = [0, 0, 0];
function outerAt(x, z, r) {
  const b = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
  const [amp, snow, forest] = outerProfile(b);
  _op[0] = amp * ss(WORLD.outer.r0, WORLD.outer.r0 + 360, r) * (0.45 + 0.75 * ridged(x * 0.0065, z * 0.0065));
  _op[1] = snow > 0.25 ? amp * 0.5 + 10 : 1e4; _op[2] = forest;
  return _op;
}

// ---------------------------------------------------------------- features → world coords
const ADD = [], FLAT = [], WET = [], LAKES = [], CANALS = [], RIVERS = [], PADDIES = [], RIDGES = [], PEAKS = [];
function segInfo(x, z, P) { // nearest distance + arc length along polyline P ([[x,z,s]...])
  let best = 1e9, bs = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az, as] = P[i], [bx, bz, bs1] = P[i + 1];
    const ex = bx - ax, ez = bz - az, el = ex * ex + ez * ez;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / el));
    const d = Math.hypot(x - ax - ex * t, z - az - ez * t);
    if (d < best) { best = d; bs = mix(as, bs1, t); }
  }
  _si.d = best; _si.s = bs; return _si;
}
const _si = { d: 0, s: 0 };
function poly(pts, cx, cz) {
  let s = 0;
  return pts.map((p, i) => {
    if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    return [p[0] + cx, p[1] + cz, s];
  });
}
function bbox(P, pad) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [x, z] of P) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0 - pad, z0 - pad, x1 + pad, z1 + pad];
}
const inBox = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];
const rectLocal = (f, x, z) => { const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0), dx = x - f.wx, dz = z - f.wz; return [dx * c - dz * s, dx * s + dz * c]; };

for (const g of RG) {
  for (const f0 of g.L.features || []) {
    const f = { ...f0, g, wx: (f0.x || 0) + g.cx, wz: (f0.z || 0) + g.cz };
    switch (f.type) {
      case 'hill': f.br = f.sigma * 3.6; f.s2 = 2 * f.sigma * f.sigma; ADD.push(f); break;
      case 'dunes': f.br = f.r; f.mask = g.biome === 'oasis' ? 55 : 0; ADD.push(f); break;
      case 'ridge': f.P = poly(f.pts, g.cx, g.cz); f.L = f.P[f.P.length - 1][2]; f.box = bbox(f.P, f.w * 1.2); ADD.push(f); RIDGES.push(f); break;
      case 'peaks': f.br = f.r; ADD.push(f); PEAKS.push(f); break;
      case 'flat': f.br = f.r + (f.edge ?? 6); FLAT.push(f); break;
      case 'flatRect': f.br = Math.hypot(f.w, f.d) / 2 + (f.edge ?? 6); FLAT.push(f); break;
      case 'paddy': f.br = Math.hypot(f.w, f.d) / 2 + 4; FLAT.push(f); PADDIES.push(f); break;
      case 'lake': f.br = f.r * 1.4 + 14; f.depth = f.depth ?? 1.5; WET.push(f); LAKES.push(f); break;
      case 'canal': f.P = poly(f.pts, g.cx, g.cz); f.box = bbox(f.P, f.w + 2); WET.push(f); CANALS.push(f); break;
      case 'river': f.P = poly(f.pts, g.cx, g.cz); f.box = bbox(f.P, f.w / 2 + 8); WET.push(f); RIVERS.push(f); break;
      default: break;
    }
  }
}
const lakeR = (f, a) => f.r * (1 + (2.6 * Math.sin(3 * a + 1.1) + 1.6 * Math.sin(5 * a + 2.3) + 1.1 * Math.sin(2 * a + 0.4)) / 14 * 0.8);

// ---------------------------------------------------------------- height pipeline
function hBlend(x, z) {
  let sw = 0, sh = 0;
  for (const g of RG) {
    const dx = x - g.cx, dz = z - g.cz, d = Math.sqrt(dx * dx + dz * dz);
    if (d >= g.R + g.blend) continue;
    const w = 1 - ss(g.R, g.R + g.blend, d);
    sw += w; sh += w * (g.level + RELIEF[g.biome](dx, dz, d));
  }
  const w0 = Math.max(0, 1 - sw);
  if (w0 > 0) {
    let hw = levelField(x, z) + wild(x, z);
    const r = Math.hypot(x, z);
    if (r > WORLD.outer.r0) hw += outerAt(x, z, r)[0];
    sh += w0 * hw; sw += w0;
  }
  return sh / sw;
}
function hAdd(x, z, h) {
  for (const f of ADD) {
    if (f.type === 'ridge') {
      if (!inBox(f.box, x, z)) continue;
      const { d, s } = segInfo(x, z, f.P);
      const t = s / f.L;
      h += f.h * Math.exp(-((d / (f.w * 0.42)) ** 2)) * ss(0, 0.18, t) * ss(1, 0.82, t) * (0.7 + 0.45 * fbm(x * 0.03, z * 0.03));
      continue;
    }
    const dx = x - f.wx, dz = z - f.wz, dd = dx * dx + dz * dz;
    if (dd > f.br * f.br) continue;
    if (f.type === 'hill') h += f.h * Math.exp(-dd / f.s2);
    else if (f.type === 'dunes') {
      const d = Math.sqrt(dd), rc = Math.hypot(x - f.g.cx, z - f.g.cz);
      const m = (1 - ss(f.r * 0.6, f.r, d)) * (f.mask ? ss(f.mask, f.mask + 14, rc) : 1);
      if (m <= 0) continue;
      const u = (x * 0.8 + z * 0.6) / f.wavelength + 0.9 * fbm(x * 0.012, z * 0.012);
      const v = 1 - Math.abs(Math.sin(Math.PI * u));
      h += f.amp * m * (v ** 1.6 * 0.75 + 0.35 * (0.5 + 0.5 * fbm(x * 0.02 + 4, z * 0.02)));
    } else if (f.type === 'peaks') {
      const k = 1 - Math.sqrt(dd) / f.r;
      h += f.h * ss(0, 1, k) ** 1.15 * (0.4 + 0.75 * ridged(x * 0.009 + 2, z * 0.009));
    }
  }
  return h;
}
function hFlat(x, z, h) {
  for (const f of FLAT) {
    const dx = x - f.wx, dz = z - f.wz;
    if (dx * dx + dz * dz > f.br * f.br) continue;
    const lev = f.g.level + (f.dy || 0);
    if (f.type === 'flat') h = mix(h, lev, 1 - ss(f.r, f.r + (f.edge ?? 6), Math.hypot(dx, dz)));
    else {
      const [lx, lz] = rectLocal(f, x, z);
      const e = Math.hypot(Math.max(Math.abs(lx) - f.w / 2, 0), Math.max(Math.abs(lz) - f.d / 2, 0));
      if (f.type === 'flatRect') h = mix(h, lev, 1 - ss(0, f.edge ?? 6, e));
      else { // paddy terraces: step k rises along local z
        const k = Math.min(f.steps - 1, Math.max(0, Math.floor((lz + f.d / 2) / (f.d / f.steps))));
        h = mix(h, lev + k * f.stepH - 0.14, 1 - ss(0, 3.5, e));
      }
    }
  }
  return h;
}
let _wet = 0; // 0..1 how much (x,z) lies in a canal / river channel (roads do not fill channels)
function hWater(x, z, h) {
  _wet = 0;
  for (const f of LAKES) {
    const dx = x - f.wx, dz = z - f.wz, dd = dx * dx + dz * dz;
    if (dd > f.br * f.br) continue;
    const d = Math.sqrt(dd), R = lakeR(f, Math.atan2(dz, dx)), L = f.level;
    if (d < R) h = L - 0.12 - f.depth * (1 - (d / R) ** 2);
    else if (d < R + 2) h = L - 0.12 + 0.22 * ((d - R) / 2);
    else h = mix(Math.min(h, L + 0.1), h, ss(R + 2, R + 12, d));
  }
  for (const f of CANALS) {
    if (!inBox(f.box, x, z)) continue;
    const { d } = segInfo(x, z, f.P), hw = f.w / 2, bank = f.g.level;
    if (d < hw) { h = bank - f.depth; _wet = 1; } else if (d < hw + 0.3) { h = mix(bank - f.depth, bank, (d - hw) / 0.3); _wet = 1; } else if (d < hw + 3) h = mix(bank, h, ss(hw + 0.3, hw + 3, d));
  }
  for (const f of RIVERS) {
    if (!inBox(f.box, x, z)) continue;
    const { d } = segInfo(x, z, f.P), hw = f.w / 2, wl = f.g.level - 0.5;
    if (d < hw) { h = wl - 0.1 - f.depth * (1 - (d / hw) ** 2); _wet = 1; } else if (d < hw + 7) { h = mix(wl + 0.12, h, ss(hw, hw + 7, d)); _wet = Math.max(_wet, 1 - ss(hw, hw + 1.5, d)); }
  }
  return h;
}

// roads: ROADS (world) + every region's roadIn (local); flattened to their own smoothed profile
const ROADLINES = [];
for (const id of Object.keys(ROADS)) ROADLINES.push({ id, P: poly(ROADS[id], 0, 0) });
for (const g of RG) if (g.L.roadIn) ROADLINES.push({ id: g.id + '-in', P: poly(g.L.roadIn, g.cx, g.cz) });
for (const r of ROADLINES) r.box = bbox(r.P, 7);

const preRoad = (x, z) => hFlat(x, z, hAdd(x, z, hBlend(x, z)));
// lake levels: menggu rule (0.35·mean + 0.65·min of the rim − 0.35), from the pre-water height
for (const f of LAKES) {
  let sum = 0, mn = 1e9;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, R = lakeR(f, a) + 3;
    const h = preRoad(f.wx + Math.cos(a) * R, f.wz + Math.sin(a) * R);
    sum += h; mn = Math.min(mn, h);
  }
  f.level = (sum / 40) * 0.35 + mn * 0.65 - 0.35;
}
for (const r of ROADLINES) {
  const L = r.P[r.P.length - 1][2], n = Math.max(2, Math.ceil(L / 3));
  const raw = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * L;
    let k = 0; while (k < r.P.length - 2 && r.P[k + 1][2] < s) k++;
    const [ax, az, as] = r.P[k], [bx, bz, bs] = r.P[k + 1], t = (s - as) / Math.max(1e-6, bs - as);
    raw.push(preRoad(mix(ax, bx, t), mix(az, bz, t)));
  }
  r.prof = raw.map((_, i) => { let a = 0, c = 0; for (let j = Math.max(0, i - 5); j <= Math.min(n, i + 5); j++) { a += raw[j]; c++; } return a / c; });
  r.prof[0] = raw[0]; r.prof[n] = raw[n];
  r.n = n; r.L = L;
}
let _rd = 1e9;
function hRoads(x, z, h) {
  _rd = 1e9;
  for (const r of ROADLINES) {
    if (!inBox(r.box, x, z)) continue;
    const { d, s } = segInfo(x, z, r.P);
    if (d < _rd) _rd = d;
    if (d > 6) continue;
    const fi = (s / r.L) * r.n, i = Math.min(r.n - 1, Math.floor(fi));
    const rh = mix(r.prof[i], r.prof[i + 1], fi - i);
    h = mix(h, rh, (1 - ss(2.5, 6, d)) * (1 - _wet));
  }
  return h;
}

/** World height at (x, z). ~1–2 µs. */
export function heightAt(x, z) { return hRoads(x, z, hWater(x, z, preRoad(x, z))); }
/** Distance (m) from (x,z) to the nearest road / roadIn centreline (≤ ~7 m accurate, else large). */
export function roadDistAt(x, z) { hRoads(x, z, 0); return _rd; }

/** Biome weights at (x, z): { id: dominant region id (or 'wild'), w: { <regionId>: w, wild: w } }. */
export function biomeAt(x, z) {
  const w = {}; let sw = 0, best = 'wild', bw = 0;
  for (const g of RG) {
    const d = Math.hypot(x - g.cx, z - g.cz);
    const k = d >= g.R + g.blend ? 0 : 1 - ss(g.R, g.R + g.blend, d);
    w[g.id] = k; sw += k;
    if (k > bw) { bw = k; best = g.id; }
  }
  w.wild = Math.max(0, 1 - sw);
  if (w.wild > bw) best = 'wild';
  return { id: best, w };
}
export const REGION_TABLE = RG;
export const BIOMES = BIOME_IDS;

// ---------------------------------------------------------------- per-vertex extras: ridge tags, snowline, forest tint
function vertexTag(x, z, out) {
  let red = 0, hel = 0, snow = 1e4, forest = 0;
  for (const f of RIDGES) {
    if (!inBox(f.box, x, z)) continue;
    const { d } = segInfo(x, z, f.P), k = Math.exp(-((d / (f.w * 0.5)) ** 2));
    if (f.tag === 'redrock') red = Math.max(red, k); else hel = Math.max(hel, k);
  }
  for (const f of PEAKS) if (Math.hypot(x - f.wx, z - f.wz) < f.r * 1.1) snow = Math.min(snow, f.g.level + f.snowline);
  const r = Math.hypot(x, z);
  if (r > WORLD.outer.r0 - 20) { const o = outerAt(x, z, r); snow = Math.min(snow, o[1]); forest = o[2] * ss(WORLD.outer.r0, WORLD.outer.r0 + 120, r); }
  out[0] = red; out[1] = hel; out[2] = snow; out[3] = forest;
}

// ---------------------------------------------------------------- terrain material (shared by base + discs)
const PALS = {
  oasis: ['#cfae7c', '#b8925f', '#8d8a4a'], steppe: ['#6c7c30', '#9a9540', '#c4a65c'], watertown: ['#55703a', '#6f8746', '#8b7d5e'],
  loess: ['#b99a68', '#a3825a', '#7f8a4c'], plateau: ['#8c8656', '#a8936a', '#62703f'], snowforest: ['#e6ebf0', '#cdd6e0', '#9aa894'],
  market: ['#b9a88a', '#a99772', '#8a8660'], wild: ['#7e8549', '#9c9157', '#68753c'],
};
const lin = (h) => new THREE.Color(h);
const GLSL_NOISE = /* glsl */`
  float th(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float tn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(th(i), th(i + vec2(1, 0)), u.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), u.x), u.y); }`;

function terrainMaterial(splatTex, ext, low, offset) {
  const bio = RG.map((g) => new THREE.Vector4(g.cx, g.cz, g.R, g.blend));
  const pal = []; RG.forEach((g) => PALS[g.biome].forEach((c) => pal.push(lin(c))));
  const wildPal = PALS.wild.map(lin);
  const Mat = low ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const mat = new Mat(low ? { vertexColors: true } : { roughness: 0.97, metalness: 0 });
  // NB region discs draw with polygonOffset(-1,-2): a region ground decal must sit ≥ ~5 cm above hl() (or carry its own offset) to show
  if (offset) { mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -2; }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBio: { value: bio }, uPal: { value: pal }, uWild: { value: wildPal }, uSplat: { value: splatTex }, uExt: { value: ext }, uNightT: U.night, uPlazaR: { value: MARKET.plazaR }, uCsA: U.csA, uCsB: U.csB, uCsTA: U.csATex, uCsTB: U.csBTex });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTag; attribute vec2 aAo; varying vec3 vWP; varying vec3 vWN; varying vec4 vTag; varying vec2 vAo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normal; vTag = aTag; vAo = aAo;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying highp vec3 vWP; varying vec3 vWN; varying vec4 vTag; varying vec2 vAo;
        uniform vec4 uBio[7]; uniform vec3 uPal[21]; uniform vec3 uWild[3]; uniform sampler2D uSplat; uniform float uExt; uniform float uNightT; uniform float uPlazaR;
        uniform vec4 uCsA, uCsB; uniform sampler2D uCsTA, uCsTB;
        ${GLSL_NOISE}`)
      .replace('void main() {', low ? 'void main() {\n  precision mediump float;' : 'void main() {')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.6, 0.3) * (uNightT * vAo.y * 0.17); // warm village-light pools at night`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          highp vec2 p = vWP.xz;
          float n1 = tn(p * 0.045), n2 = tn(p * 0.23 + 7.0), n3 = tn(p * 1.3 + 3.0);
          ${low ? `vec3 col = diffuseColor.rgb;` : `vec3 acc = vec3(0.0); float ws = 0.0;
          for (int i = 0; i < 7; i++) {
            vec4 b = uBio[i];
            float w = 1.0 - smoothstep(b.z, b.z + b.w, length(p - b.xy));
            if (w > 0.0) {
              vec3 c = mix(uPal[i * 3], uPal[i * 3 + 1], n1);
              c = mix(c, uPal[i * 3 + 2], smoothstep(0.55, 0.85, n2) * 0.6);
              acc += c * w; ws += w;
            }
          }
          float w0 = max(0.0, 1.0 - ws);
          vec3 wc = mix(mix(uWild[0], uWild[1], n1), uWild[2], smoothstep(0.5, 0.8, n2) * 0.55);
          vec3 col = (acc + wc * w0) / max(ws + w0, 1e-4);`}
          ${low ? 'col *= 0.88 + 0.22 * n3;' : 'col *= 0.84 + 0.2 * n3 + 0.1 * tn(p * 5.1);'}
          // outer forest band (NE / Jiangnan hills)
          col = mix(col, vec3(0.2, 0.29, 0.18) * (0.8 + 0.4 * n2), vTag.w * 0.85);
          // splat: R road/worn, G paving, B snow, A wet
          vec2 suv = p / (2.0 * uExt) + 0.5;
          vec4 sp = (suv.x > 0.0 && suv.x < 1.0 && suv.y > 0.0 && suv.y < 1.0) ? texture2D(uSplat, suv) : vec4(0.0);
          col = mix(col, col * vec3(0.62, 0.72, 0.55), sp.a * 0.55);
          vec3 road = vec3(0.56, 0.47, 0.35) * (0.82 + 0.3 * n3);
          col = mix(col, road, sp.r * smoothstep(0.15, 0.55, sp.r + (n3 - 0.5) * 0.3));
          highp vec2 tq = fract(p / 1.3); highp vec2 tid = floor(p / 1.3);
          float joint = smoothstep(0.0, 0.07, min(tq.x, tq.y)) * smoothstep(1.0, 0.93, max(tq.x, tq.y));
          vec3 pave = vec3(0.72, 0.63, 0.50) * (0.84 + 0.2 * th(tid)) * mix(0.72, 1.0, joint);
          float pv = max(sp.g * step(uPlazaR + 3.0, length(p)), 1.0 - smoothstep(uPlazaR - 0.25, uPlazaR + 0.15, length(p) + (n3 - 0.5) * 0.3));
          col = mix(col, pave, pv);
          col = mix(col, vec3(0.93, 0.95, 0.98) * (0.92 + 0.08 * n3), sp.b * smoothstep(0.2, 0.6, sp.b + (n2 - 0.5) * 0.4));
          // steep ground → rock; ridge tags (redrock striations / Helan grey-brown)
          float slope = 1.0 - clamp(vWN.y, 0.0, 1.0);
          float rock = smoothstep(0.22, 0.5, slope + (n2 - 0.5) * 0.12);
          col = mix(col, vec3(0.42, 0.40, 0.36) * (0.8 + 0.35 * n3), rock * 0.85);
          float stri = 0.5 + 0.5 * sin(vWP.y * 1.6 + n1 * 6.0);
          col = mix(col, mix(vec3(0.62, 0.27, 0.14), vec3(0.78, 0.40, 0.2), stri) * (0.85 + 0.25 * n3), smoothstep(0.08, 0.5, vTag.x));
          col = mix(col, mix(vec3(0.40, 0.37, 0.33), vec3(0.55, 0.49, 0.41), n2), smoothstep(0.1, 0.5, vTag.y) * (0.45 + 0.5 * rock));
          // altitude snow (peaks / outer ring)
          float sn = smoothstep(vTag.z - 8.0, vTag.z + 6.0, vWP.y + (n2 - 0.5) * 14.0) * (1.0 - rock * 0.45);
          col = mix(col, vec3(0.94, 0.96, 1.0), sn);
          // baked cavity AO (banks, road cuts, valley floors darker; crests a touch lighter) — per vertex, free
          col *= mix(vAo.x, 1.0, sn * 0.6);
          // tier-0 contact shadows (wall feet + short down-sun smear), cool tint, faded at night
          float cs = 0.0;
          if (uCsA.w > 0.0) { vec2 q = (p - uCsA.xy) / (2.0 * uCsA.z) + 0.5; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) cs = texture2D(uCsTA, vec2(q.x, 1.0 - q.y)).g * uCsA.w; }
          if (uCsB.w > 0.0) { vec2 q = (p - uCsB.xy) / (2.0 * uCsB.z) + 0.5; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) cs = max(cs, texture2D(uCsTB, vec2(q.x, 1.0 - q.y)).g * uCsB.w); }
          col *= mix(vec3(1.0), vec3(0.42, 0.48, 0.62), min(cs * 1.4, 1.0) * (1.0 - 0.7 * uNightT));
          diffuseColor.rgb = col;
        }`);
  };
  mat.customProgramCacheKey = () => 'mz-terrain-' + (low ? 1 : 0);
  return mat;
}

// ---------------------------------------------------------------- geometry builders
const _c = new THREE.Color(), _w = new THREE.Color();
let PALC = null;
function biomeColor(x, z, out) { // JS twin of the desktop per-fragment biome mix (phones: per vertex, no shader loop)
  if (!PALC) { PALC = {}; for (const k in PALS) PALC[k] = PALS[k].map(lin); }
  const n1 = noise(x * 0.045, z * 0.045) * 0.5 + 0.5, n2 = noise(x * 0.23 + 7, z * 0.23) * 0.5 + 0.5;
  let r = 0, g = 0, b = 0, ws = 0;
  const add = (P, w, k2) => { _c.copy(P[0]).lerp(P[1], n1).lerp(P[2], ss(0.55, 0.85, n2) * k2); r += _c.r * w; g += _c.g * w; b += _c.b * w; ws += w; };
  for (const gg of RG) { const d = Math.hypot(x - gg.cx, z - gg.cz); if (d < gg.R + gg.blend) add(PALC[gg.biome], 1 - ss(gg.R, gg.R + gg.blend, d), 0.6); }
  add(PALC.wild, Math.max(0, 1 - ws), 0.55);
  return out.setRGB(r / ws, g / ws, b / ws);
}
function finish(geo, P, low, H = null) {
  // finite-difference normals from heightAt (identical on base + discs → no seam) + tags + cavity AO (laplacian of the same samples)
  const n = P.count, N = new Float32Array(n * 3), T = new Float32Array(n * 4), A = new Float32Array(n * 2), tag = [0, 0, 0, 0], e = low ? 1.5 : 1.0;
  const Cc = low ? new Float32Array(n * 3) : null;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), z = P.getZ(i);
    const ha = heightAt(x - e, z), hb = heightAt(x + e, z), hc = heightAt(x, z - e), hd = heightAt(x, z + e);
    const hx = ha - hb, hz = hc - hd, lap = (ha + hb + hc + hd - 4 * (H ? H[i] : P.getY(i))) / (e * e);
    A[i * 2] = Math.min(1.04, Math.max(0.7, 1 - lap * 0.55));
    let lit = 1 - ss(MARKET.plazaR - 2, MARKET.plazaR + 16, Math.hypot(x, z)); // market lanterns
    for (const g of RG) if (g.id !== 'market') lit = Math.max(lit, 0.75 * (1 - ss(g.R * 0.15, g.R * 0.6, Math.hypot(x - g.cx, z - g.cz))));
    A[i * 2 + 1] = lit;
    const l = Math.hypot(hx, 2 * e, hz);
    N[i * 3] = hx / l; N[i * 3 + 1] = (2 * e) / l; N[i * 3 + 2] = hz / l;
    vertexTag(x, z, tag); T.set(tag, i * 4);
    if (Cc) { biomeColor(x, z, _w); Cc[i * 3] = _w.r; Cc[i * 3 + 1] = _w.g; Cc[i * 3 + 2] = _w.b; }
  }
  if (Cc) geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('aTag', new THREE.BufferAttribute(T, 4));
  geo.setAttribute('aAo', new THREE.BufferAttribute(A, 2));
  geo.computeBoundingSphere();
  return geo;
}
function baseGeometry(seg, low) {
  const geo = new THREE.PlaneGeometry(2, 2, seg, seg); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, E = WORLD.extent, H = new Float32Array(P.count), under = new Int8Array(P.count).fill(-1);
  const map = (u) => E * u * (0.22 + 0.78 * u * u);
  for (let i = 0; i < P.count; i++) {
    const x = map(P.getX(i)), z = map(P.getZ(i));
    let y = heightAt(x, z); H[i] = y;
    RG.forEach((g, gi) => { // sink under the region discs (discs render on top)
      const Rd = g.R + 0.6 * g.blend, d = Math.hypot(x - g.cx, z - g.cz);
      if (d < Rd) y -= 3 * (1 - ss(Rd - 8, Rd - 3, d));
      if (d < Rd - 10) under[i] = gi;
    });
    P.setXYZ(i, x, y, z);
  }
  // drop triangles fully hidden under one disc (~⅓ of the base grid sits under the content discs): fewer tris, less overdraw
  const src = geo.index.array, keep = [];
  for (let t = 0; t < src.length; t += 3) {
    const a = src[t], b = src[t + 1], c = src[t + 2];
    if (under[a] >= 0 && under[a] === under[b] && under[a] === under[c]) continue;
    keep.push(a, b, c);
  }
  geo.setIndex(keep);
  return finish(geo, P, low, H);
}
function discGeometry(g, K, S, low) {
  const Rd = g.R + 0.6 * g.blend, pos = [], idx = [];
  pos.push(g.cx, heightAt(g.cx, g.cz), g.cz);
  for (let k = 1; k <= K; k++) {
    const r = Rd * (k / K) ** 1.6;
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2, x = g.cx + Math.cos(a) * r, z = g.cz + Math.sin(a) * r;
      pos.push(x, heightAt(x, z), z);
    }
  }
  for (let j = 0; j < S; j++) idx.push(0, 1 + ((j + 1) % S), 1 + j);
  for (let k = 1; k < K; k++) for (let j = 0; j < S; j++) {
    const a = 1 + (k - 1) * S + j, b = 1 + (k - 1) * S + ((j + 1) % S), c = a + S, d = b + S;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return finish(geo, geo.attributes.position, low);
}

// ---------------------------------------------------------------- blob shadows (tier 0 has no shadow map)
/** One instanced soft dark disc per tracked thing (≤ max, nearest to the camera first come): 1 draw call total.
 *  track(obj, r, onGround)  → Object3D (a rig's root bone / hero / horse): blob under its world origin; onGround = obj sits on
 *                             the ground (else, e.g. a hip bone, only x/z are used and y just rejects riders / jumps)
 *  trackInstances(mesh, r)  → InstancedMesh (crowds): one blob per live instance (reads instanceMatrix translations)
 *  untrackTree(root)        → drop every source inside root (region dispose). update(camera) per frame; setOn(bool). */
export function createBlobs(max = 96) {
  const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNight: U.night }, transparent: true, depthWrite: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: /* glsl */`varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`precision mediump float; uniform float uNight; varying vec2 vQ;
      void main() { float d = dot(vQ, vQ); float a = (1.0 - smoothstep(0.08, 1.0, d)) * (1.0 - smoothstep(0.0, 1.0, d) * 0.35); gl_FragColor = vec4(0.04, 0.035, 0.05, a * mix(0.5, 0.26, uNight)); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'blob-shadows';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const src = [], seen = new Set(), arr = mesh.instanceMatrix.array, v = new THREE.Vector3(), cam = new THREE.Vector3(), sd = new THREE.Vector2();
  let on = true;
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const put = (x, y, z, r, useY) => {
    if (mesh.count >= max) return;
    const dx = x - cam.x, dz = z - cam.z; if (dx * dx + dz * dz > 4900) return; // ≤ 70 m
    const gy = heightAt(x, z); if (y - gy > (useY ? 1.2 : 1.7)) return;        // airborne / rider / tall stage: no blob
    if (!useY) y = gy;
    // ellipse stretched down-sun and nudged that way (reads as a short cast shadow, not a disc)
    const k = mesh.count++ * 16, a = r * 1.3, b = r * 0.85, ox = sd.x * r * 0.4, oz = sd.y * r * 0.4;
    arr[k] = sd.x * a; arr[k + 1] = 0; arr[k + 2] = sd.y * a; arr[k + 5] = 1; arr[k + 8] = -sd.y * b; arr[k + 9] = 0; arr[k + 10] = sd.x * b;
    arr[k + 12] = x + ox; arr[k + 13] = Math.max(gy, y) + 0.04; arr[k + 14] = z + oz; arr[k + 15] = 1;
  };
  return {
    mesh,
    track(obj, r = 0.45, onGround = true) { if (!obj || seen.has(obj)) return; seen.add(obj); src.push({ obj, r, inst: false, g: onGround }); },
    trackInstances(m, r = 0.42) { if (!m || seen.has(m)) return; seen.add(m); src.push({ obj: m, r, inst: true }); },
    untrackTree(root) {
      for (let i = src.length - 1; i >= 0; i--) { let p = src[i].obj; while (p && p !== root) p = p.parent; if (p) { seen.delete(src[i].obj); src.splice(i, 1); } }
    },
    setOn(b) { on = !!b; if (!on) mesh.visible = false; },
    get count() { return mesh.count; },
    update(camera) {
      mesh.count = 0;
      if (!on || !src.length) { mesh.visible = false; return; }
      cam.copy(camera.position);
      sd.set(-U.sunDir.value.x, -U.sunDir.value.z); if (sd.lengthSq() > 1e-6) sd.normalize();
      for (let i = 0; i < src.length; i++) {
        const s = src[i], o = s.obj;
        if (!shown(o)) continue;
        if (!s.inst) { v.setFromMatrixPosition(o.matrixWorld); put(v.x, v.y, v.z, s.r, s.g); continue; }
        const a = o.instanceMatrix.array, n = o.count;
        for (let j = 0; j < n; j++) {
          const q = j * 16, sc = Math.hypot(a[q], a[q + 1], a[q + 2]);
          if (sc < 1e-3) continue; // hidden member (scaled to 0)
          v.set(a[q + 12], a[q + 13], a[q + 14]).applyMatrix4(o.matrixWorld);
          put(v.x, v.y, v.z, s.r * sc, true);
        }
      }
      mesh.visible = mesh.count > 0; // no empty instanced draw call
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- splat bake (R road, G paving, B snow, A wet)
function bakeSplat(size, ext) {
  const data = new Uint8Array(size * size * 4), px = (2 * ext) / size;
  const put = (i, c, v) => { const k = i * 4 + c; data[k] = Math.max(data[k], Math.min(255, v * 255)); };
  const each = (x0, z0, x1, z1, fn) => {
    const i0 = Math.max(0, Math.floor((x0 + ext) / px)), i1 = Math.min(size - 1, Math.ceil((x1 + ext) / px));
    const j0 = Math.max(0, Math.floor((z0 + ext) / px)), j1 = Math.min(size - 1, Math.ceil((z1 + ext) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(-ext + (i + 0.5) * px, -ext + (j + 0.5) * px, j * size + i);
  };
  for (const r of ROADLINES) each(...r.box, (x, z, i) => {
    const { d } = segInfo(x, z, r.P);
    put(i, 0, 1 - ss(2.0, 3.4 + noise(x * 0.3, z * 0.3) * 0.6, d));
  });
  const pr = MARKET.plazaR;
  each(-pr - 2, -pr - 2, pr + 2, pr + 2, (x, z, i) => { const d = Math.hypot(x, z); put(i, 1, 1 - ss(pr - 0.6, pr + 0.4, d)); });
  for (const g of RG) if (g.biome === 'snowforest') {
    const Rr = g.R + g.blend;
    each(g.cx - Rr, g.cz - Rr, g.cx + Rr, g.cz + Rr, (x, z, i) => {
      const d = Math.hypot(x - g.cx, z - g.cz);
      put(i, 2, (1 - ss(g.R * 0.9, Rr, d)) * (0.75 + 0.25 * fbm(x * 0.05, z * 0.05)));
    });
  }
  for (const f of WET) {
    const b = f.box || [f.wx - f.br, f.wz - f.br, f.wx + f.br, f.wz + f.br];
    each(...b, (x, z, i) => {
      let d;
      if (f.type === 'lake') d = Math.hypot(x - f.wx, z - f.wz) - lakeR(f, Math.atan2(z - f.wz, x - f.wx));
      else d = segInfo(x, z, f.P).d - f.w / 2;
      put(i, 3, 1 - ss(0, 4 + 2 * noise(x * 0.2, z * 0.2), d));
    });
  }
  for (const f of PADDIES) each(f.wx - f.br, f.wz - f.br, f.wx + f.br, f.wz + f.br, (x, z, i) => {
    const [lx, lz] = rectLocal(f, x, z);
    const e = Math.hypot(Math.max(Math.abs(lx) - f.w / 2, 0), Math.max(Math.abs(lz) - f.d / 2, 0));
    put(i, 3, 1 - ss(0, 3, e));
  });
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- water + ice (merged)
function waterMeshes(low) {
  const P = [], A = [], F = [], I = [];
  const IP = [], IA = [], II = [];
  for (const f of LAKES) {
    const RING = low ? 6 : 9, SEG = low ? 40 : 64, b = P.length / 3;
    P.push(f.wx, f.level, f.wz); A.push(-9); F.push(0, 0);
    for (let k = 1; k <= RING; k++) for (let j = 0; j < SEG; j++) {
      const a = (j / SEG) * Math.PI * 2, R = lakeR(f, a), rr = k === RING ? R + 2 : R * (k / (RING - 1));
      P.push(f.wx + Math.cos(a) * Math.min(rr, R + 2), f.level, f.wz + Math.sin(a) * Math.min(rr, R + 2));
      A.push(k === RING ? 1 : (rr - R) / 2); F.push(0, 0);
    }
    for (let j = 0; j < SEG; j++) I.push(b, b + 1 + ((j + 1) % SEG), b + 1 + j);
    for (let k = 1; k < RING; k++) for (let j = 0; j < SEG; j++) {
      const a = b + 1 + (k - 1) * SEG + j, c2 = b + 1 + (k - 1) * SEG + ((j + 1) % SEG);
      I.push(a, c2, a + SEG, c2, c2 + SEG, a + SEG);
    }
  }
  const ribbon = (f, y, half, P_, A_, I_, F_, edge) => {
    const pts = []; // resample every 2 m
    for (let i = 0; i < f.P.length - 1; i++) {
      const [ax, az] = f.P[i], [bx, bz] = f.P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
      for (let k = 0; k < n; k++) pts.push([mix(ax, bx, k / n), mix(az, bz, k / n)]);
    }
    pts.push(f.P[f.P.length - 1]);
    const b = P_.length / 3;
    pts.forEach(([x, z], i) => {
      const [nx, nz] = pts[Math.min(pts.length - 1, i + 1)], [px_, pz_] = pts[Math.max(0, i - 1)];
      let tx = nx - px_, tz = nz - pz_; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      for (const o of [-half, 0, half]) {
        P_.push(x - tz * o, y, z + tx * o);
        A_.push(o === 0 ? -1 : edge);
        if (F_) F_.push(tx * 0.6, tz * 0.6);
      }
    });
    for (let r = 0; r < pts.length - 1; r++) for (let c = 0; c < 2; c++) {
      const a = b + r * 3 + c, d = a + 3;
      I_.push(a, a + 1, d, a + 1, d + 1, d);
    }
  };
  for (const f of CANALS) ribbon(f, f.g.level - 0.6, f.w / 2 + 0.05, P, A, I, F, 0);
  for (const f of RIVERS) {
    ribbon(f, f.g.level - 0.5, f.w / 2 + 1.2, P, A, I, F, 0.6);
    if (f.frozen) { f.iceAt = IP.length / 3; ribbon(f, f.g.level - 0.47, f.w / 2 + 0.6, IP, IA, II, null, f.frozen); }
  }
  for (const f of PADDIES) for (let k = 0; k < f.steps; k++) {
    const b = P.length / 3, z0 = -f.d / 2 + (k * f.d) / f.steps + 0.4, z1 = z0 + f.d / f.steps - 0.8, x0 = -f.w / 2 + 0.4, x1 = f.w / 2 - 0.4;
    const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0), y = f.g.level + k * f.stepH - 0.03;
    for (const [lx, lz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { P.push(f.wx + lx * c + lz * s, y, f.wz - lx * s + lz * c); A.push(-0.4); F.push(0, 0); }
    I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const out = {};
  if (I.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(A, 1));
    geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(F, 2));
    geo.setIndex(I); geo.computeBoundingSphere();
    out.water = new THREE.Mesh(geo, waterMaterial(low));
    out.water.renderOrder = 1; out.water.name = 'water';
  }
  if (II.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(IP, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(IA, 1));
    geo.setIndex(II); geo.computeBoundingSphere();
    out.ice = new THREE.Mesh(geo, iceMaterial());
    out.ice.renderOrder = 2; out.ice.name = 'ice';
  }
  return out;
}
function waterMaterial(low) { // menggu-steppe water shader
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    transparent: true, fog: true, defines: low ? { LOWQ: 1 } : {},
    vertexShader: /* glsl */`
      attribute float aEdge; attribute vec2 aFlow;
      varying vec3 vW; varying float vEdge; varying vec2 vFlow;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vEdge = aEdge; vFlow = aFlow;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZenith, uHorizon, uSunCol, uSunDir, uMoonDir;
      uniform float uNight, uTime;
      varying vec3 vW; varying float vEdge; varying vec2 vFlow;
      #include <fog_pars_fragment>
      ${GLSL_NOISE}
      float wave(vec2 p) {
        float t = uTime;
        #ifdef LOWQ
          return sin(p.x * 1.7 + t * 1.3) * 0.5 + sin(p.y * 2.3 - t * 1.1 + p.x * 0.6) * 0.35;
        #else
          vec2 q = p - vFlow * t * 0.9;
          return tn(q * 1.3 + vec2(t * 0.25, t * 0.11)) * 0.6 + tn(q * 2.9 - vec2(t * 0.31, -t * 0.2)) * 0.3 + tn(q * 6.3 + t * 0.4) * 0.12;
        #endif
      }
      vec3 skyAt(vec3 d, float day) {
        float y = max(d.y, 0.0);
        vec3 c = mix(uZenith, uHorizon, pow(1.0 - y, 4.0));
        float sd = max(dot(d, uSunDir), 0.0);
        c += uSunCol * (pow(sd, 5.0) * 0.6 + pow(sd, 40.0) * 1.0) * day;
        float md = max(dot(d, uMoonDir), 0.0);
        c += vec3(0.5, 0.58, 0.75) * pow(md, 12.0) * 0.12 * uNight;
        return c;
      }
      void main() {
        float day = 1.0 - uNight;
        vec2 p = vW.xz; float e = 0.06;
        float h0 = wave(p), hx = wave(p + vec2(e, 0.0)), hz = wave(p + vec2(0.0, e));
        #ifdef LOWQ
          float k = 0.1;
        #else
          float k = 0.22 * (1.0 + length(vFlow) * 0.6);
        #endif
        vec3 N = normalize(vec3(-(hx - h0) / e * k, 1.0, -(hz - h0) / e * k));
        vec3 V = normalize(cameraPosition - vW);
        float dist = length(cameraPosition - vW);
        N = normalize(mix(N, vec3(0.0, 1.0, 0.0), smoothstep(25.0, 160.0, dist) * 0.85));
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 deep = mix(vec3(0.02, 0.07, 0.085), vec3(0.003, 0.008, 0.018), uNight);
        vec3 col = mix(deep, skyAt(R, day), fres);
        col = mix(col, col * vec3(1.15, 1.05, 0.85) + vec3(0.03, 0.025, 0.01) * day, smoothstep(-0.6, 0.6, vEdge) * 0.35);
        float sd = max(dot(R, uSunDir), 0.0), md = max(dot(R, uMoonDir), 0.0);
        col += uSunCol * (pow(sd, 700.0) * 9.0 + pow(sd, 60.0) * 1.2) * day; // capped: no blown-out white pond slabs
        col += vec3(0.75, 0.82, 1.0) * (pow(md, 600.0) * 5.0 + pow(md, 70.0) * 0.22) * uNight;
        float alpha = 1.0 - smoothstep(0.0, 1.0, vEdge);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(mat.uniforms, { uZenith: U.zenith, uHorizon: U.horizon, uSunCol: U.sunCol, uSunDir: U.sunDir, uMoonDir: U.moonDir, uNight: U.night, uTime: U.time });
  return mat;
}
function iceMaterial() {
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    transparent: true, fog: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aEdge; varying vec3 vW; varying float vF;
      #include <fog_pars_vertex>
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vF = aEdge;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZenith, uHorizon, uSunDir; uniform float uNight;
      varying vec3 vW; varying float vF;
      #include <fog_pars_fragment>
      ${GLSL_NOISE}
      void main() {
        vec2 p = vW.xz;
        float n = tn(p * 0.05) * 0.7 + tn(p * 0.21) * 0.3;
        float frozen = max(vF, 0.0);
        float a = smoothstep(1.0 - frozen - 0.06, 1.0 - frozen + 0.06, n);
        if (a < 0.02) discard;
        float crack = smoothstep(0.03, 0.0, abs(tn(p * 0.8) - 0.5)) * 0.35;
        vec3 sky = mix(uZenith, uHorizon, 0.6);
        vec3 col = mix(vec3(0.80, 0.88, 0.94), vec3(0.93, 0.96, 1.0), tn(p * 2.3)) * (1.0 - crack);
        col = mix(col, sky, 0.18) * mix(1.0, 0.28, uNight);
        gl_FragColor = vec4(col, a * 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(mat.uniforms, { uZenith: U.zenith, uHorizon: U.horizon, uSunDir: U.sunDir, uNight: U.night });
  return mat;
}

// ---------------------------------------------------------------- wild cover: tussock clumps in the gaps (one InstancedMesh)
function wildCover(count, low) {
  const hs = low ? [0, 0.5] : [0, 0.3, 0.62], W = 0.045, P = [], C = [], N = [], I = [];
  const base = new THREE.Color('#3d4a1e'), tip = new THREE.Color('#cdbf72'), c = new THREE.Color();
  hs.forEach((h) => { const w = W * (1 - h * 0.75); c.copy(base).lerp(tip, h ** 1.2); P.push(-w, h, 0, w, h, 0); C.push(c.r, c.g, c.b, c.r, c.g, c.b); N.push(0, 1, 0, 0, 1, 0); });
  P.push(0, 1, 0); C.push(tip.r, tip.g, tip.b); N.push(0, 1, 0);
  for (let s = 0; s < hs.length - 1; s++) { const a = s * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const t = (hs.length - 1) * 2; I.push(t, t + 1, t + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setIndex(I);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uGlow = U.grassGlow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; varying float vH;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        float hh = position.y; vH = hh;
        vec2 wp = mvPosition.xz;
        float wave = sin(wp.x * 0.11 + uTime * 1.7) * 0.5 + sin(wp.x * 0.05 + wp.y * 0.17 + uTime * 2.6) * 0.3 + sin(wp.y * 0.09 - uTime * 0.9) * 0.35;
        float sc = length(instanceMatrix[1].xyz);
        float bend = (0.3 + 0.38 * wave) * uWind * hh * hh * sc;
        mvPosition.x += bend * 0.9; mvPosition.z += bend * 0.4; mvPosition.y -= bend * bend * 0.35;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow; varying float vH;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * vH * vH * vH;');
  };
  mat.customProgramCacheKey = () => 'mz-wild';
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const d = new THREE.Object3D(), col = new THREE.Color(), tint = new THREE.Color();
  const TINT = { oasis: '#c9b27a', steppe: '#b8b46a', watertown: '#8fb06a', loess: '#c2ad78', plateau: '#b8a870', snowforest: '#a89f80', market: '#b8a870', wild: '#b4b070' };
  let i = 0, guard = 0, cx = 0, cz = 0, left = 0;
  while (i < count && guard++ < count * 30) {
    if (left <= 0) { // new clump
      const a = Math.random() * Math.PI * 2, r = 30 + Math.sqrt(Math.random()) * 360;
      cx = Math.cos(a) * r; cz = Math.sin(a) * r; left = 25 + Math.floor(Math.random() * 40);
      const bw = biomeAt(cx, cz);
      let inside = false;
      for (const g of RG) if (Math.hypot(cx - g.cx, cz - g.cz) < g.R + g.blend * 0.25) inside = true;
      if (inside || bw.w[RG.find((g) => g.biome === 'snowforest').id] > 0.2) { left = 0; continue; }
      let best = 'wild', bv = 0; for (const g of RG) if (bw.w[g.id] > bv) { bv = bw.w[g.id]; best = g.biome; }
      tint.set(TINT[bv > 0.05 ? best : 'wild']);
    }
    left--;
    const rr = Math.sqrt(Math.random()) * 3.2, aa = Math.random() * Math.PI * 2;
    const x = cx + Math.cos(aa) * rr, z = cz + Math.sin(aa) * rr;
    if (roadDistAt(x, z) < 4) continue;
    const y = heightAt(x, z);
    if (y > 60) continue;
    d.position.set(x, y - 0.03, z);
    d.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * Math.PI, (Math.random() - 0.5) * 0.4);
    const h = 0.35 + Math.random() * 0.55;
    d.scale.set(0.8 + Math.random() * 0.8, h, 1);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    const v = 0.7 + Math.random() * 0.45;
    col.copy(tint).multiplyScalar(v); mesh.setColorAt(i, col);
    i++;
  }
  mesh.count = i; mesh.userData.full = i;
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'wild-cover';
  return mesh;
}

// ---------------------------------------------------------------- assembly
/** Builds every core world mesh. Returns { group, terrain:[meshes], water, ice, cover, setTier(t) }. */
export function createWorld({ MOBILE, HIGH }) {
  const low = !HIGH;
  const EXT = 512, splat = bakeSplat(HIGH ? 1024 : 512, EXT);
  const group = new THREE.Group(); group.name = 'world';
  const baseMat = terrainMaterial(splat, EXT, low, false), discMat = terrainMaterial(splat, EXT, low, true);
  const base = new THREE.Mesh(baseGeometry(HIGH ? 256 : 128, low), baseMat);
  base.receiveShadow = true; base.name = 'terrain-base';
  const terrain = [base];
  group.add(base);
  for (const g of RG) { // separate discs: per-disc frustum culling beats merging (measured: merged = +22k tris, ±0 calls)
    const m = new THREE.Mesh(discGeometry(g, HIGH ? 96 : 40, HIGH ? 192 : 80, low), discMat);
    m.receiveShadow = true; m.name = 'terrain-' + g.id; m.renderOrder = -1;
    terrain.push(m); group.add(m);
  }
  const { water, ice } = waterMeshes(low);
  if (water) group.add(water);
  if (ice) group.add(ice);
  const cover = wildCover(HIGH ? 30000 : 6000, low);
  group.add(cover);
  return {
    group, terrain, water, ice, cover, splat,
    setTier(t) { cover.count = Math.floor(cover.userData.full * (t === 0 ? 0.6 : 1)); },
  };
}
