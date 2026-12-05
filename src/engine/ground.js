// core (LOOKS): ground contact for a freshly built region, run once after create() (PLAN §15).
//  1. wall-base AO baked into vertex colours: near-vertical faces of static vertex-coloured meshes darken towards the ground
//     (0.62 at the foot → 1.0 at 0.9 m) — free at runtime, all tiers.
//  2. phones / tier 0 (no shadow map): a 256² contact-shadow mask per region — soft stamps at every wall foot, smeared away from
//     the sun by the height standing over it. The terrain shader samples it (U.csA / U.csB slots, 0 draw calls); strength 0 on
//     tier ≥ 1 (real shadows), faded at night.
import * as THREE from 'three';

const CELL = 1;            // m, contact / height grid
const MASK = 256;          // px
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** → { tex, cx, cz, E } contact mask (or null). group must already sit at its world position (centre y = 0). */
export async function groundRegion(group, { heightAt, extent, sunDir, U, contact, idle }) {
  group.updateMatrixWorld(true);
  const ox = group.position.x, oz = group.position.z;
  const E = Math.ceil(extent), N = Math.ceil((2 * E) / CELL);
  const hMax = new Float32Array(N * N), foot = new Uint8Array(N * N);
  const hc = new Map();
  const gh = (x, z) => { // cached ground height on a 0.5 m lattice (vertices cluster: few unique lookups)
    const k = Math.round(x * 2) * 100003 + Math.round(z * 2);
    let h = hc.get(k); if (h === undefined) { h = heightAt(Math.round(x * 2) / 2, Math.round(z * 2) / 2); hc.set(k, h); }
    return h;
  };
  const meshes = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry || o.userData.noGround) return;
    const g = o.geometry, col = g.attributes.color, pos = g.attributes.position, nor = g.attributes.normal;
    if (!col || !pos || !nor || g.userData.mzAo || pos.count > 400000) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (!ms.some((m) => m && m.vertexColors) || ms.some((m) => m && (m.transparent || m.isShaderMaterial))) return;
    meshes.push(o);
  });
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  let t0 = performance.now();
  for (const o of meshes) {
    const g = o.geometry; if (g.userData.mzAo) continue; // shared geometry: once
    g.userData.mzAo = true;
    const col = g.attributes.color, pos = g.attributes.position, nor = g.attributes.normal, cnt = pos.count;
    const mw = o.matrixWorld; nm.getNormalMatrix(mw);
    let touched = false;
    for (let i = 0; i < cnt; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mw);
      const gy = gh(v.x, v.z), h = v.y - gy;
      const ci = Math.floor((v.x - ox + E) / CELL), cj = Math.floor((v.z - oz + E) / CELL), inside = ci >= 0 && cj >= 0 && ci < N && cj < N;
      if (inside && h > -0.3 && h < 14) { const c = cj * N + ci; if (h > hMax[c]) hMax[c] = h; }
      if (h < -0.4 || h > 0.9) continue;
      n.fromBufferAttribute(nor, i).applyMatrix3(nm);
      const ny = Math.abs(n.y) / (n.length() || 1);
      if (ny > 0.6) continue;
      const k = 0.62 + 0.38 * ss(0, 0.9, h);
      col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
      touched = true;
      if (inside && h < 0.35) foot[cj * N + ci] = 1;
    }
    if (touched) col.needsUpdate = true;
    if (idle && performance.now() - t0 > 12) { await idle(); t0 = performance.now(); }
  }
  hc.clear();
  if (!contact) return null;

  // ---------------------------------------------------------------- mask: soft stamps at each wall foot, smeared down-sun
  const cv = document.createElement('canvas'); cv.width = cv.height = MASK;
  const c2 = cv.getContext('2d');
  c2.fillStyle = '#000'; c2.fillRect(0, 0, MASK, MASK);
  const ppm = MASK / (2 * E);
  const sd = new THREE.Vector2(-sunDir.x, -sunDir.z); sd.normalize();
  const cot = Math.sqrt(1 - sunDir.y * sunDir.y) / Math.max(0.2, sunDir.y);
  const R0 = 1.25 * ppm, stamp = document.createElement('canvas'), SR = Math.max(4, Math.ceil(R0 * 2));
  stamp.width = stamp.height = SR * 2;
  { const s2 = stamp.getContext('2d'), gr = s2.createRadialGradient(SR, SR, 0, SR, SR, SR);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    s2.fillStyle = gr; s2.fillRect(0, 0, SR * 2, SR * 2); }
  let feet = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i; if (!foot[c]) continue;
    feet++;
    let h = hMax[c]; for (let q = 1; q <= 2; q++) { if (i + q < N) h = Math.max(h, hMax[c + q]); if (j + q < N) h = Math.max(h, hMax[c + q * N]); }
    const L = Math.min(9, 0.55 * h * cot) + 0.6, steps = Math.max(1, Math.ceil(L / 1.1));
    const px = (i + 0.5) * CELL * ppm, pz = (j + 0.5) * CELL * ppm;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps, d = (0.35 + f * L) * ppm, a = 1 - 0.75 * f;
      c2.globalAlpha = a;
      const r = SR * (1 + 0.5 * f);
      c2.drawImage(stamp, px + sd.x * d - r, pz + sd.y * d - r, r * 2, r * 2);
    }
  }
  c2.globalAlpha = 1;
  if (!feet) return null;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return { tex, cx: ox, cz: oz, E };
}
