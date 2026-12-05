// kit/props.js — hand foods, instruments, lanterns as painted BufferGeometry (rgba colour, alpha = 1 − metal → use mat.rig()).
//   foodGeometry(key) / food(key) → Mesh (≤ 300 tris; origin = centre, metres): naan milktea tanghulu youxiang tsampa saqima
//   instrument(key) → BufferGeometry (real size; origin = where it is held): dutar dap morinkhuur suona gong drum dranyen dungchen
//        kouxian handdrum waistbells bajiaogu
//   lantern(kind) → BufferGeometry (attribute aGlow marks the glowing paper): 'red-round' (Ø 0.5 m), 'palace-hex' (0.75 m tall);
//        top hook at y = 0, body hangs below.  lanternMat() → shared material: paper glows with U.night (+ a little by day).
//   asMesh(geo, material = mat.rig()) → Mesh (castShadow off). FOODS, INSTRUMENTS, LANTERNS: key lists.
// Shapes/colours from research food_in_hand / music notes (see costumes.js header for sources).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, TG, paint, mergePainted, rnd } from './geo.js';
import { rig as rigMat, U } from './mat.js';

export const FOODS = ['naan', 'milktea', 'tanghulu', 'youxiang', 'tsampa', 'saqima'];
export const INSTRUMENTS = ['dutar', 'dap', 'morinkhuur', 'suona', 'gong', 'drum', 'dranyen', 'dungchen', 'kouxian', 'handdrum', 'waistbells', 'bajiaogu'];
export const LANTERNS = ['red-round', 'palace-hex'];
const P = (g, c, m = 0) => [g, c, m];
const lumpy = (g, k, seed) => { const p = g.attributes.position, R = rnd(seed); for (let i = 0; i < p.count; i++) { const f = 1 + (R() - 0.5) * k; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } g.computeVertexNormals(); return g; };

const FOOD = {
  naan: () => { // Ø 25 cm, thick golden rim, thin pale stamped centre
    const L = [P(G.lathe([[0, 0.006], [0.07, 0.006], [0.095, 0.014], [0.115, 0.022], [0.126, 0.012], [0.122, -0.006], [0, -0.006]].reverse(), 18), '#C8893E')];
    L.push(P(TG(G.cyl(0.085, 0.085, 0.002, 14), 0, 0.008, 0), '#E9C98F'));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6 + r * 5; k++) { const a = (k / (6 + r * 5)) * Math.PI * 2, d = 0.02 + r * 0.025; L.push(P(TG(G.box(0.006, 0.003, 0.006), Math.cos(a) * d, 0.0095, Math.sin(a) * d), '#9a6428')); }
    return L;
  },
  milktea: () => [P(G.lathe([[0, -0.03], [0.045, -0.03], [0.075, 0.0], [0.085, 0.022], [0.08, 0.022], [0.068, 0.0], [0.04, -0.022], [0, -0.022]].reverse(), 16), '#f4f1ea'),
    P(TG(G.cyl(0.0855, 0.0855, 0.006, 16, true), 0, 0.02, 0), '#1F4E8C'), P(TG(G.cyl(0.074, 0.074, 0.002, 16), 0, 0.012, 0), '#d9c7a0')],
  tanghulu: () => { const L = [P(TG(G.cyl(0.003, 0.003, 0.3, 4), 0, 0.0, 0), '#D9B77A')]; for (let i = 0; i < 6; i++) L.push(P(TG(G.sph(0.0135, 6), 0, 0.02 + i * 0.024, 0, 0, i, 0), '#B3121B', 0.25)); return L; },
  youxiang: () => [P(lumpy(TG(G.cyl(0.075, 0.072, 0.015, 14, false), 0, 0, 0), 0.08, 3), '#b8742e'),
    ...[0, 1, 2, 3].map((i) => P(TG(G.sph(0.022, 5), Math.cos(i * 1.7) * 0.035, 0.007, Math.sin(i * 1.7) * 0.035, 0, 0, 0, 1, 0.3, 1), '#e3b066'))],
  tsampa: () => [P(lumpy(TG(G.sph(0.04, 8), 0, 0, 0, 0, 0, 0, 1.15, 0.85, 0.95), 0.12, 5), '#C9A97A'), ...[0, 1, 2, 3, 4].map((i) => P(TG(G.sph(0.004, 3), Math.cos(i * 2.3) * 0.03, Math.sin(i * 1.3) * 0.02, Math.sin(i * 2.3) * 0.03 + 0.012), '#8a6a44'))],
  saqima: () => { const L = [P(TG(G.box(0.12, 0.002, 0.12), 0, -0.021, 0, 0, 0.3, 0), '#e9dcc0'), P(TG(G.box(0.08, 0.04, 0.08), 0, 0, 0), '#C98A3D')];
    for (let i = 0; i < 5; i++) L.push(P(TG(G.box(0.082, 0.005, 0.008), 0, -0.014 + i * 0.008, -0.03 + i * 0.015, 0, 0, 0), '#E2B36B')); return L; },
};
export const foodGeometry = (key) => mergePainted((FOOD[key] || FOOD.naan)());
export const food = (key) => { const m = asMesh(foodGeometry(key)); m.name = 'food:' + key; return m; };

const INST = {
  dutar: () => [P(TG(G.sph(0.11, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, -Math.PI / 2, 0, 0, 1, 1.5, 0.75), '#8a4e22'), P(TG(G.cyl(0.11, 0.11, 0.004, 10), 0, 0, 0, 0, 0, 0, 1, 1, 1.5), '#c8955a'),
    P(G.rod([0, 0, 0.1], [0, 0, 1.15], 0.018, 0.013, 5), '#5a321a'), P(TG(G.box(0.03, 0.02, 0.12), 0, 0, 1.2), '#3a2010'),
    ...[-1, 1].map((s) => P(G.rod([s * 0.006, 0.012, -0.1], [s * 0.004, 0.02, 1.16], 0.001, 0.001, 3), '#e8dcc0', 0.6)),
    ...[-1, 1].map((s) => P(TG(G.cyl(0.006, 0.006, 0.06, 4), s * 0.03, 0, 1.2, 0, 0, Math.PI / 2), '#2a1a10'))],
  dap: () => [P(G.cyl(0.22, 0.22, 0.06, 18, true), '#b07a3e'), P(G.cyl(0.215, 0.215, 0.003, 18), '#e8d6ae'),
    ...Array.from({ length: 10 }, (_, i) => P(TG(G.torus(0.025, 0.004, 3, 6), Math.cos(i * 0.628) * 0.19, 0, Math.sin(i * 0.628) * 0.19, 0, i * 0.628, 0), '#c0b8a8', 1))],
  morinkhuur: () => [P(TG(G.box(0.26, 0.32, 0.09), 0, 0.16, 0, 0, 0, 0, 1, 1, 1), '#7a3e1c'), P(TG(G.box(0.2, 0.3, 0.005), 0, 0.16, 0.047), '#c8955a'),
    P(G.rod([0, 0.3, 0], [0, 1.0, 0], 0.022, 0.018, 5), '#5a2e14'), P(TG(G.box(0.06, 0.12, 0.08), 0, 1.06, 0.02, 0.3, 0, 0), '#5a2e14'), P(TG(G.cone(0.025, 0.08, 5), 0, 1.13, 0.07, 1.3, 0, 0), '#5a2e14'),
    ...[-1, 1].map((s) => P(G.rod([s * 0.012, 0.06, 0.05], [s * 0.008, 0.98, 0.025], 0.0015, 0.0015, 3), '#e8dcc0'))],
  suona: () => [P(G.rod([0, 0, 0], [0, 0.36, 0], 0.013, 0.022, 7), '#6a3a1a'), P(TG(G.lathe([[0.022, 0], [0.03, 0.03], [0.055, 0.07], [0.09, 0.095]], 12), 0, 0.34, 0), '#D9A441', 1),
    P(TG(G.cyl(0.004, 0.006, 0.05, 4), 0, -0.025, 0), '#c8b070', 1), ...[0, 1, 2, 3, 4, 5].map((i) => P(TG(G.sph(0.004, 3), 0, 0.06 + i * 0.045, 0.016), '#2a1a10'))],
  gong: () => [P(TG(G.cyl(0.2, 0.2, 0.02, 20), 0, 0, 0, Math.PI / 2, 0, 0), '#b8862e', 1), P(TG(G.torus(0.2, 0.012, 4, 20), 0, 0, 0), '#9a6a1e', 1),
    P(TG(G.sph(0.045, 8), 0, 0, 0.008, 0, 0, 0, 1, 1, 0.4), '#c89a3e', 1), P(TG(G.torus(0.03, 0.004, 3, 6), 0, 0.23, 0), '#B8332B')],
  drum: () => [P(G.lathe([[0.28, -0.3], [0.33, -0.15], [0.35, 0], [0.33, 0.15], [0.28, 0.3]], 16), '#a8231d'), P(TG(G.cyl(0.285, 0.285, 0.004, 16), 0, 0.3, 0), '#e8d6ae'), P(TG(G.cyl(0.285, 0.285, 0.004, 16), 0, -0.3, 0), '#e8d6ae'),
    ...Array.from({ length: 14 }, (_, i) => P(TG(G.sph(0.012, 3), Math.cos(i * 0.449) * 0.29, 0.26, Math.sin(i * 0.449) * 0.29), '#D9A441', 1))],
  dranyen: () => [P(TG(G.sph(0.1, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, -Math.PI / 2, 0, 0, 1, 1.2, 0.6), '#7A1F2B'), P(TG(G.cyl(0.1, 0.1, 0.004, 8), 0, 0, 0, 0, 0, 0, 1, 1, 1.2), '#e8d6ae'),
    P(G.rod([0, 0, 0.1], [0, 0, 0.78], 0.016, 0.013, 5), '#5a321a'), P(G.rod([0, 0, 0.78], [0, 0.06, 0.9], 0.016, 0.01, 5), '#2FA4B5'), P(TG(G.cone(0.02, 0.06, 5), 0, 0.09, 0.93, -0.6, 0, 0), '#2FA4B5')],
  dungchen: () => { const L = []; for (let i = 0; i < 3; i++) L.push(P(G.rod([0, 0, i], [0, 0, i + 1.0], 0.022 + i * 0.012, 0.03 + i * 0.012, 8), '#c8a050', 1), P(TG(G.torus(0.035 + i * 0.012, 0.008, 4, 8), 0, 0, i + 1.0), '#b8862e', 1));
    L.push(P(TG(G.lathe([[0.065, 0], [0.09, 0.08], [0.16, 0.18]], 12), 0, 0, 3.0, Math.PI / 2, 0, 0), '#c8a050', 1)); return L; },
  kouxian: () => [P(TG(G.torus(0.012, 0.0025, 4, 8, Math.PI * 1.4), 0, 0, 0), '#9a9590', 1), P(G.rod([-0.008, 0.005, 0], [-0.008, 0.09, 0], 0.002, 0.002, 3), '#9a9590', 1), P(G.rod([0.008, 0.005, 0], [0.008, 0.09, 0], 0.002, 0.002, 3), '#9a9590', 1), P(G.rod([0, 0, 0], [0, 0.1, 0], 0.0012, 0.001, 3), '#c8b070', 1)],
  handdrum: () => [P(TG(G.cyl(0.18, 0.18, 0.03, 16, true), 0, 0, 0, Math.PI / 2, 0, 0), '#7a4a22'), P(TG(G.cyl(0.175, 0.175, 0.003, 16), 0, 0, 0, Math.PI / 2, 0, 0), '#e8d6ae'),
    P(G.rod([0, -0.17, 0], [0, -0.32, 0], 0.012, 0.012, 5), '#5a3218'), P(TG(G.torus(0.02, 0.004, 3, 6), 0, -0.33, 0), '#c0b8a8', 1)],
  waistbells: () => { const L = [P(TG(G.torus(0.17, 0.02, 4, 14), 0, 0, 0, Math.PI / 2, 0, 0, 1, 0.85, 1), '#3a2a1e')];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; L.push(P(TG(G.cone(0.035, 0.12, 6), Math.cos(a) * 0.18, -0.07, Math.sin(a) * 0.15, Math.PI, 0, 0), '#b8a070', 1)); } return L; },
  bajiaogu: () => { const L = [P(TG(G.cyl(0.13, 0.13, 0.05, 8, true), 0, 0, 0, Math.PI / 2, Math.PI / 8, 0), '#5a2a14'), P(TG(G.cyl(0.125, 0.125, 0.003, 8), 0, 0, 0.0, Math.PI / 2, 0, Math.PI / 8), '#e8d6ae')];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; L.push(P(TG(G.cyl(0.012, 0.012, 0.004, 6), Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0, Math.PI / 2, 0, 0), '#c8a050', 1)); }
    L.push(P(G.rod([0, -0.13, 0], [0, -0.32, 0.02], 0.008, 0.003, 4), '#c8272d')); return L; },
};
export const instrument = (key) => mergePainted((INST[key] || INST.dap)());

function withGlow(list, glowIdx) {
  const geos = list.map(([g, c, m], i) => { const pg = paint(g, c, m); pg.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(pg.attributes.position.count).fill(glowIdx.includes(i) ? 1 : 0), 1)); return pg; });
  return mergeGeometries(geos, false);
}
export function lantern(kind = 'red-round') {
  if (kind === 'palace-hex') {
    const L = [P(TG(G.cyl(0.2, 0.2, 0.42, 6, true), 0, -0.4, 0), '#c8272d'), P(TG(G.cyl(0.24, 0.2, 0.08, 6), 0, -0.16, 0), '#5A3825'), P(TG(G.cyl(0.2, 0.24, 0.08, 6), 0, -0.64, 0), '#5A3825'),
      P(TG(G.cone(0.14, 0.1, 6), 0, -0.07, 0), '#D9A441', 1), P(TG(G.cyl(0.004, 0.004, 0.1, 3), 0, -0.0, 0), '#3a2a1e')];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; L.push(P(TG(G.box(0.025, 0.46, 0.025), Math.sin(a) * 0.205, -0.4, Math.cos(a) * 0.205, 0, a, 0), '#5A3825'), P(G.rod([Math.sin(a) * 0.24, -0.66, Math.cos(a) * 0.24], [Math.sin(a) * 0.25, -0.86, Math.cos(a) * 0.25], 0.01, 0.004, 3), '#c8272d')); }
    return withGlow(L, [0]);
  }
  const L = [P(G.lathe([[0.04, -0.47], [0.17, -0.42], [0.25, -0.3], [0.26, -0.22], [0.24, -0.12], [0.15, -0.04], [0.04, -0.02]], 14), '#c8272d'),
    P(TG(G.cyl(0.09, 0.09, 0.04, 10), 0, -0.03, 0), '#D9A441', 1), P(TG(G.cyl(0.09, 0.09, 0.04, 10), 0, -0.47, 0), '#D9A441', 1),
    P(TG(G.cyl(0.004, 0.004, 0.04, 3), 0, 0, 0), '#3a2a1e'), P(G.rod([0, -0.49, 0], [0, -0.75, 0], 0.03, 0.012, 6), '#c8272d')];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; L.push(P(TG(G.torus(0.25, 0.004, 3, 10, Math.PI / 3), 0, -0.23, 0, 0, a, Math.PI / 2), '#a81e24')); }
  return withGlow(L, [0]);
}
let _lm = null;
export function lanternMat() {
  if (_lm) return _lm;
  _lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  _lm.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.8, 0.6) * vGlow * (0.3 + 3.2 * uNight);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat rigMetal = 1.0 - vColor.a; metalnessFactor = rigMetal * 0.75; roughnessFactor = mix(roughnessFactor, 0.32, rigMetal);');
  };
  _lm.customProgramCacheKey = () => 'kitlantern';
  return _lm;
}
export function asMesh(geo, material = rigMat()) { const m = new THREE.Mesh(geo, material); m.castShadow = false; return m; }
