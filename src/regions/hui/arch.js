// region-hui — architecture builder. Every building of the quarter is emitted into an `Arch` (positions, normals, metre-UVs,
// vertex colours, tile id) and becomes ONE mesh with ONE shared material: a canvas atlas (plain, grey brick, roof tile,
// lattice, carved brick, wood, paving, plaster) sampled with fract()+textureGrad so UVs can repeat inside an atlas cell.
// Tile ids ≥ 8 = same cell + night glow (windows / lattice doors light up with U.night). Low-end phones: one program,
// a 512×256 atlas, flat-shaded low-poly shapes; each landmark = 1 draw call.
import * as THREE from 'three';
import { canvasTex, rnd } from '../../kit/geo.js';

export const T = { PLAIN: 0, BRICK: 1, TILE: 2, LATTICE: 3, CARVED: 4, WOOD: 5, PAVE: 6, PLASTER: 7, GLOW: 11 };
export const COL = {
  // wave 4: warmer grey brick (Ningxia 青砖 reads warm in low sun) and a clearer green glaze on the mosque tiles (research/hui: grey brick + grey tile)
  brick: '#948d84', brickD: '#7b746c', earth: '#b8996e', plaster: '#ddd3c1',
  tile: '#646a70', glaze: '#4f8a6c', glazeD: '#3d6e57', ridge: '#36443f',
  timber: '#7A3B2E', timberD: '#4f2a20', door: '#6a3024', paper: '#efe0bb',
  teal: '#2f6a63', blue: '#2d4f7a', gold: '#D9A441', stone: '#a9a69c', pave: '#c3beb2', sand: '#D8C08E', white: '#F5F3EE',
};

const _c = new THREE.Color(), _p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _n = new THREE.Vector3(), _h = new THREE.Vector3();
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3();

export class Arch {
  constructor() { this.P = []; this.N = []; this.UV = []; this.C = []; this.TL = []; this.M = new THREE.Matrix4(); this.stack = []; this.NM = new THREE.Matrix3(); }
  push(m) { this.stack.push(this.M.clone()); this.M.multiply(m); this.NM.getNormalMatrix(this.M); return this; }
  pop() { this.M.copy(this.stack.pop()); this.NM.getNormalMatrix(this.M); return this; }
  get tris() { return this.P.length / 9; }
  _v(p, n, uv, col, tile) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.UV.push(uv[0], uv[1]); this.C.push(col.r, col.g, col.b); this.TL.push(tile); }
  /** quad a→b→c→d (local arrays [x,y,z]); hint = rough outward normal (local) → winding fixed to face it */
  quad(a, b, c, d, color, tile = 0, uv = Q01, hint = null) {
    const P = _p; P[0].fromArray(a).applyMatrix4(this.M); P[1].fromArray(b).applyMatrix4(this.M); P[2].fromArray(c).applyMatrix4(this.M); P[3].fromArray(d).applyMatrix4(this.M);
    _n.crossVectors(_e1.subVectors(P[1], P[0]), _e2.subVectors(P[2], P[0]));
    if (_n.lengthSq() < 1e-12) _n.crossVectors(_e1.subVectors(P[2], P[0]), _e2.subVectors(P[3], P[0]));
    _n.normalize();
    let flip = false;
    if (hint) { _h.fromArray(hint).applyMatrix3(this.NM); flip = _n.dot(_h) < 0; }
    if (flip) _n.negate();
    _c.set(color);
    const o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of o) this._v(P[i], _n, uv[i], _c, tile);
    return this;
  }
  tri(a, b, c, color, tile = 0, uv = T01, hint = null) { return this.quad(a, b, c, c, color, tile, [uv[0], uv[1], uv[2], uv[2]], hint); }
  /** axis box: centre x,z, bottom y; UVs in metres / ts. o.top/o.bottom (default top only), o.cols {top, side} */
  box(x, y, z, w, h, d, color, tile = 0, ts = 1, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const U = (a, b) => [[0, 0], [a / ts, 0], [a / ts, b / ts], [0, b / ts]];
    const sc = o.side || color;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], sc, tile, U(w, h), [0, 0, 1]);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], sc, tile, U(w, h), [0, 0, -1]);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], sc, tile, U(d, h), [1, 0, 0]);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], sc, tile, U(d, h), [-1, 0, 0]);
    if (o.top !== false) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.topCol || color, o.topTile ?? tile, U(w, d), [0, 1, 0]);
    if (o.bottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], color, tile, U(w, d), [0, -1, 0]);
    return this;
  }
  /** vertical n-gon prism sides (+ optional top cap); rot = angle of the first corner */
  prism(x, y, z, r, h, n, color, tile = 0, ts = 1, o = {}) {
    const rot = o.rot ?? Math.PI / n, side = 2 * r * Math.sin(Math.PI / n);
    for (let k = 0; k < n; k++) {
      const a0 = rot + (k / n) * Math.PI * 2, a1 = rot + ((k + 1) / n) * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r];
      const am = (a0 + a1) / 2;
      this.quad(p0, p1, [p1[0], y + h, p1[2]], [p0[0], y + h, p0[2]], color, tile, [[0, 0], [side / ts, 0], [side / ts, h / ts], [0, h / ts]], [Math.cos(am), 0, Math.sin(am)]);
    }
    if (o.cap) for (let k = 0; k < n; k++) {
      const a0 = rot + (k / n) * Math.PI * 2, a1 = rot + ((k + 1) / n) * Math.PI * 2;
      this.tri([x, y + h, z], [x + Math.cos(a0) * r, y + h, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y + h, z + Math.sin(a1) * r], o.capCol || color, o.capTile ?? tile, T01, [0, 1, 0]);
    }
    return this;
  }
  /** any BufferGeometry (kit G shapes), optional matrix; UVs kept (0..1) */
  geo(g, color, tile = 0, m = null) {
    const src = g.index ? g.toNonIndexed() : g;
    _m.copy(this.M); if (m) _m.multiply(m); _nm.getNormalMatrix(_m);
    const P = src.attributes.position, N = src.attributes.normal, UVa = src.attributes.uv;
    _c.set(color);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(_m); n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize();
      this._v(p, n, UVa ? [UVa.getX(i), UVa.getY(i)] : [0, 0], _c, tile);
    }
    if (src !== g) src.dispose(); g.dispose();
    return this;
  }
  /**
   * Chinese roof: loft from eave polygon B to top polygon Tp ([x,z] lists, same length, CCW or CW), base y, rise h.
   * Concave profile, corner lift/flare (upturned eaves), underside (timber colour), eave fascia, optional hip ridges.
   * o: { segU=4, segV=4, lift=0, flare=0, col, tile=T.TILE, ts=1.2, under=COL.timberD, fascia=COL.timberD, th=0.16, skip:[edge], hips:false, hipCol, hipR }
   */
  roof(B, Tp, y, h, o = {}) {
    const n = B.length, su = o.segU ?? 4, sv = o.segV ?? 4, lift = o.lift ?? 0, flare = o.flare ?? 0, ts = o.ts ?? 1.2, th = o.th ?? 0.16;
    const col = o.col || COL.tile, tile = o.tile ?? T.TILE, under = o.under || COL.timberD, fascia = o.fascia || under;
    let cx = 0, cz = 0; B.forEach((b) => { cx += b[0] / n; cz += b[1] / n; });
    const pt = (k, u, v, out) => {
      const k1 = (k + 1) % n, b0 = B[k], b1 = B[k1], t0 = Tp[k], t1 = Tp[k1];
      const bx = b0[0] + (b1[0] - b0[0]) * u, bz = b0[1] + (b1[1] - b0[1]) * u, tx = t0[0] + (t1[0] - t0[0]) * u, tz = t0[1] + (t1[1] - t0[1]) * u;
      const w = Math.pow(Math.abs(2 * u - 1), 3), e = (1 - v) * (1 - v), f = 1 + flare * e * w;
      let x = bx + (tx - bx) * v, z = bz + (tz - bz) * v;
      x = cx + (x - cx) * f; z = cz + (z - cz) * f;
      out[0] = x; out[1] = y + h * (0.28 * v + 0.72 * v * v) + lift * e * w; out[2] = z; return out;
    };
    const A = [0, 0, 0], Bv = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0];
    for (let k = 0; k < n; k++) {
      if (o.skip && o.skip.includes(k)) continue;
      const k1 = (k + 1) % n, el = Math.hypot(B[k1][0] - B[k][0], B[k1][1] - B[k][1]);
      const sl = Math.hypot(h, Math.hypot((B[k][0] + B[k1][0] - Tp[k][0] - Tp[k1][0]) / 2, (B[k][1] + B[k1][1] - Tp[k][1] - Tp[k1][1]) / 2));
      const mx = (B[k][0] + B[k1][0]) / 2 - cx, mz = (B[k][1] + B[k1][1]) / 2 - cz;
      for (let i = 0; i < su; i++) for (let j = 0; j < sv; j++) {
        const u0 = i / su, u1 = (i + 1) / su, v0 = j / sv, v1 = (j + 1) / sv;
        pt(k, u0, v0, A); pt(k, u1, v0, Bv); pt(k, u1, v1, C); pt(k, u0, v1, D);
        const uv = [[u0 * el / ts, v0 * sl / ts], [u1 * el / ts, v0 * sl / ts], [u1 * el / ts, v1 * sl / ts], [u0 * el / ts, v1 * sl / ts]];
        this.quad(A, Bv, C, D, col, tile, uv, [mx * 0.2, 1, mz * 0.2]);
        const a2 = [A[0], A[1] - th, A[2]], b2 = [Bv[0], Bv[1] - th, Bv[2]], c2 = [C[0], C[1] - th, C[2]], d2 = [D[0], D[1] - th, D[2]];
        if (j < 2 || o.fullUnder) this.quad(a2, b2, c2, d2, under, T.WOOD, Q01, [-mx * 0.1, -1, -mz * 0.1]);
        if (j === 0) this.quad(A, Bv, b2, a2, fascia, 0, Q01, [mx, 0, mz]);
      }
    }
    if (o.hips) {
      const P0 = [0, 0, 0], P1 = [0, 0, 0], r = o.hipR ?? 0.07;
      for (let k = 0; k < n; k++) for (let j = 0; j < sv; j++) {
        pt(k, 0, j / sv, P0); pt(k, 0, (j + 1) / sv, P1);
        P0[1] += r * 0.6; P1[1] += r * 0.6;
        this.geo(rod(P0, P1, r, r, 4), o.hipCol || COL.ridge, 0);
      }
    }
    return this;
  }
}
const Q01 = [[0, 0], [1, 0], [1, 1], [0, 1]], T01 = [[0, 0], [1, 0], [0.5, 1]];
const AY = new THREE.Vector3(0, 1, 0);
export function rod(a, b, ra, rb, seg) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length();
  const g = new THREE.CylinderGeometry(rb, ra, l, seg, 1, true); g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AY, D.normalize()));
  return g.translate(A.x, A.y, A.z);
}
export const rect = (cx, cz, hx, hz) => [[cx - hx, cz + hz], [cx + hx, cz + hz], [cx + hx, cz - hz], [cx - hx, cz - hz]];
export const ngon = (cx, cz, r, n, rot = Math.PI / n) => Array.from({ length: n }, (_, k) => [cx + Math.cos(rot + (k / n) * Math.PI * 2) * r, cz + Math.sin(rot + (k / n) * Math.PI * 2) * r]);

// ---------------------------------------------------------------- atlas + material
let _atlas = null, _mat = null;
function drawAtlas(g, W, H) {
  const cw = W / 4, ch = H / 2, R = rnd(11);
  const cell = (id, fn) => { const x = (id % 4) * cw, y = H - (Math.floor(id / 4) + 1) * ch; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); fn(cw, ch); g.restore(); };
  const grey = (v) => { const k = Math.round(v * 255); return `rgb(${k},${k},${k})`; };
  const speck = (w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${a * R()})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } };
  cell(T.PLAIN, (w, h) => { g.fillStyle = grey(0.96); g.fillRect(0, 0, w, h); speck(w, h, w * 2, 0.06); });
  cell(T.BRICK, (w, h) => { // running bond: 5 bricks × 20 courses per tile
    g.fillStyle = grey(0.74); g.fillRect(0, 0, w, h);
    const rows = 20, cols = 5, bh = h / rows, bw = w / cols;
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
      const x = i * bw + (j % 2) * bw / 2; g.fillStyle = grey(0.86 + R() * 0.14); g.fillRect(x + 1, j * bh + 1, bw - 2, bh - 1.5);
    }
    speck(w, h, w * 3, 0.08);
  });
  cell(T.TILE, (w, h) => { // half-round channels running down the slope (v)
    g.fillStyle = grey(0.55); g.fillRect(0, 0, w, h);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x = i * w / n, gr = g.createLinearGradient(x, 0, x + w / n, 0);
      gr.addColorStop(0, grey(0.6)); gr.addColorStop(0.45, grey(1)); gr.addColorStop(1, grey(0.62));
      g.fillStyle = gr; g.fillRect(x + 1, 0, w / n - 2, h);
    }
    for (let j = 0; j < 6; j++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, j * h / 6, w, h / 60); }
    speck(w, h, w, 0.05);
  });
  cell(T.LATTICE, (w, h) => { // timber frame + paper panes with a square-and-diamond lattice
    g.fillStyle = '#efe0bb'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5a2c20'; g.lineWidth = w / 48;
    const nx = 4, ny = 6;
    for (let i = 0; i <= nx; i++) { g.beginPath(); g.moveTo(i * w / nx, 0); g.lineTo(i * w / nx, h); g.stroke(); }
    for (let j = 0; j <= ny; j++) { g.beginPath(); g.moveTo(0, j * h / ny); g.lineTo(w, j * h / ny); g.stroke(); }
    g.lineWidth = w / 90;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = (i + 0.5) * w / nx, y = (j + 0.5) * h / ny, a = w / nx / 2.3, b = h / ny / 2.3; g.beginPath(); g.moveTo(x - a, y); g.lineTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.closePath(); g.stroke(); }
    g.lineWidth = w / 14; g.strokeStyle = '#4a2219'; g.strokeRect(0, 0, w, h);
  });
  cell(T.CARVED, (w, h) => { // 砖雕 panel: framed six-petal flower with leaves (Linxia brick-carving motif)
    g.fillStyle = grey(0.84); g.fillRect(0, 0, w, h);
    g.strokeStyle = grey(0.56); g.lineWidth = w / 26; g.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
    g.lineWidth = w / 90; g.strokeRect(w * 0.13, h * 0.13, w * 0.74, h * 0.74);
    const cx = w / 2, cy = h / 2, r = w * 0.13;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.fillStyle = grey(0.66); g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 1.9, cy + Math.sin(a) * r * 1.9, r * 0.9, r * 0.32, a, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.fillStyle = grey(0.97); g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.78, r * 0.42, a, 0, Math.PI * 2); g.fill(); g.strokeStyle = grey(0.5); g.lineWidth = w / 160; g.stroke(); }
    g.fillStyle = grey(0.6); g.beginPath(); g.arc(cx, cy, r * 0.48, 0, Math.PI * 2); g.fill();
    speck(w, h, w * 2, 0.06);
  });
  cell(T.WOOD, (w, h) => { g.fillStyle = grey(0.82); g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + R() * 0.08})`; g.fillRect(R() * w, 0, 1 + R() * 2.5, h); } for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(i * w / 6, 0, 1.5, h); } });
  cell(T.PAVE, (w, h) => { g.fillStyle = grey(0.7); g.fillRect(0, 0, w, h); const n = 3; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = grey(0.86 + R() * 0.14); g.fillRect(i * w / n + 1.5, j * h / n + 1.5, w / n - 3, h / n - 3); } speck(w, h, w * 3, 0.08); });
  cell(T.PLASTER, (w, h) => { g.fillStyle = grey(0.95); g.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h, r = w * (0.08 + R() * 0.2), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(90,70,50,.12)'); gr.addColorStop(1, 'rgba(90,70,50,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.fillStyle = 'rgba(60,50,40,.18)'; g.fillRect(0, 0, w, h * 0.06); speck(w, h, w * 2, 0.06); });
}

/** Shared architecture material (one program for every building of the quarter). U = ctx.U (needs U.night). */
export function archMaterial(U, MOBILE) {
  if (_mat) return _mat;
  const S = MOBILE ? 512 : 1024;
  _atlas = canvasTex(S, S / 2, drawAtlas, { aniso: MOBILE ? 2 : 8 });
  _atlas.wrapS = _atlas.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: _atlas, roughness: 0.86, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTile; varying float vTile;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTile = aTile;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTile; uniform float uNight;')
      .replace('#include <map_fragment>', `float tid = floor(vTile + 0.5);
      #ifdef USE_MAP
        float cid = mod(tid, 8.0);
        vec2 cs = vec2(0.25, 0.5), cell = vec2(mod(cid, 4.0), floor(cid / 4.0));
        vec2 auv = (cell + 0.02 + 0.96 * fract(vMapUv)) * cs;
        diffuseColor *= textureGrad(map, auv, dFdx(vMapUv) * cs * 0.96, dFdy(vMapUv) * cs * 0.96);
      #endif`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.78, 0.5) * uNight * 2.2 * step(7.5, tid);');
  };
  m.customProgramCacheKey = () => 'hui-arch';
  _mat = m;
  return m;
}
export function disposeArch() { if (_mat) { _mat.dispose(); _mat = null; } if (_atlas) { _atlas.dispose(); _atlas = null; } }

/** Arch → Mesh (shared material). */
export function archMesh(A, mat, name, cast = false) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.UV, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.C, 3));
  g.setAttribute('aTile', new THREE.Float32BufferAttribute(A.TL, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true;
  return m;
}
