// market/util.js — small shared helpers for the market module (bearing maths, lanes, spec-anim compiler).
import * as THREE from 'three';
import { REGIONS, REGION_ORDER, MARKET } from '../../contracts.js';
import { JOINTS } from '../../kit/human.js';

export const D2R = Math.PI / 180;
/** bearing (deg, clockwise from north = −z) + radius → local [x, z] */
export const polar = (bDeg, r) => [Math.sin(bDeg * D2R) * r, -Math.cos(bDeg * D2R) * r];
/** crowd/Object3D heading (rad about +y, 0 = facing +z) that faces from (x,z) towards the centre */
export const faceCentre = (x, z) => Math.atan2(-x, -z);
/** bearing (deg 0..360) of a local point */
export const bearingOf = (x, z) => ((Math.atan2(x, -z) / D2R) + 360) % 360;
export const LANES = REGION_ORDER.map((id) => ({ id, b: REGIONS[id].ring }));
export const LANE_HALF = MARKET.laneW / 2;
/** perpendicular distance (m) from (x,z) to the nearest lane axis (only lanes on the same side of the centre count) */
export function laneDist(x, z) {
  let d = Infinity;
  for (const L of LANES) {
    const ux = Math.sin(L.b * D2R), uz = -Math.cos(L.b * D2R);
    const along = x * ux + z * uz;
    if (along < 0) continue;
    d = Math.min(d, Math.abs(x * uz - z * ux));
  }
  return d;
}
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const wrapDeg = (a) => ((a % 360) + 540) % 360 - 180; // → (−180, 180]

/** stall-local → market-local matrix: a thing at bearing b, radius r, its local +z facing the centre */
export function placeM(bDeg, r, y = 0, extraRy = 0, sc = 1) {
  const [x, z] = polar(bDeg, r);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, faceCentre(x, z) + extraRy, 0)), new THREE.Vector3(sc, sc, sc));
}

// ---------------------------------------------------------------- spec anims (same format as kit human.ANIMS)
// One spec drives both the crowd (GLSL custom anim) and a JS forward-kinematics pass that places static instruments in the hands.
const MATHJS = 'const {sin,cos,abs,min,max,PI,floor}=Math,TAU=PI*2,fract=(x)=>x-Math.floor(x),mod=(a,b)=>a-b*Math.floor(a/b),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k,smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};';
const REST = { armL: ['0', '0', '0.1'], armR: ['0', '0', '-0.1'] };
const toF = (e) => e.replace(/(?<![\w.])(\d+)(?![\w.])/g, '$1.0');
export function specJS(a) {
  let body = MATHJS + (a.v || []).map(([n, e]) => `const ${n}=${e};`).join('');
  body += `return {hips:[${(a.hips || ['0', '0', '0']).join(',')}],hipsR:[${(a.hipsR || ['0', '0', '0']).join(',')}],e:{`;
  body += JOINTS.slice(1).map((j) => `${j}:[${(a[j] || REST[j] || ['0', '0', '0']).join(',')}]`).join(',') + '}};';
  return new Function('t', 'amp', body);
}
export function specGLSL(a) {
  let s = '';
  for (const [n, e] of a.v || []) s += `float ${n} = ${toF(e)};\n`;
  if (a.hips) s += `p.hips = vec3(${a.hips.map(toF).join(', ')});\n`;
  if (a.hipsR) s += `p.e[0] = vec3(${a.hipsR.map(toF).join(', ')});\n`;
  JOINTS.slice(1).forEach((j, i) => { const v = a[j]; if (v) s += `p.e[${i + 1}] = vec3(${v.map(toF).join(', ')});\n`; });
  return s;
}
