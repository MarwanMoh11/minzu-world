// region-zang: procedural architecture + props (research/zang world.json `home`, `landscape`; brief w2-zang).
// Everything is written into kit Batches (vertex colours) by the caller; these helpers only add geometry.
// Local region coords (x east, z south), y from hl(x, z) (world height). Generic, respectful: no interiors, no sacred text.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, TG, TM, rnd } from '../../kit/geo.js';

export const C = {
  white: '#F3EFE6', white2: '#ebe4d6', stone: '#a39a8c', stoneDark: '#8d8578', grey: '#e4ddcd',
  maroon: '#7A1F2B', maroonDark: '#5b2620', gold: '#C9A227', goldDark: '#a8841c', black: '#1a1714', wood: '#4a2e1e',
  fire: '#4a3222', fire2: '#6b4a30', red: '#B8332B', blue: '#1F4E8C', turq: '#2FA4B5', saffron: '#E8A33D', pane: '#2a1810',
};

/** Box with its base at y = 0 whose top is inset by (ix, iz) — battered walls (or a trapezoid window frame). */
export function fbox(w, h, d, ix = 0, iz = ix) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.5) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * ix); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * iz); }
  g.computeVertexNormals();
  return g;
}

/** Local frame: origin (ox, oz), heading h (front = +v faces (sin h, cos h)). */
const _rl = new THREE.Matrix4(), _el = new THREE.Euler();
export function frame(ox, oz, h) {
  const c = Math.cos(h), s = Math.sin(h);
  return {
    h,
    x: (u, v) => ox + u * c + v * s,
    z: (u, v) => oz - u * s + v * c,
    // yaw last: T · Ry(h + ry) · R(rx, 0, rz) — local tilts stay in the building's own frame
    m: (u, y, v, ry = 0, rx = 0, rz = 0) => {
      const M = new THREE.Matrix4().makeRotationY(h + ry).setPosition(ox + u * c + v * s, y, oz - u * s + v * c);
      return rx || rz ? M.multiply(_rl.makeRotationFromEuler(_el.set(rx, 0, rz))) : M;
    },
  };
}
const span = (F, hl, u, v, w, d) => {
  let lo = Infinity, hi = -Infinity;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const y = hl(F.x(u + i * w * 0.5, v + j * d * 0.5), F.z(u + i * w * 0.5, v + j * d * 0.5)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return [lo, hi];
};

// ------------------------------------------------------------------ windows on a battered front face
function frontWindows(B, glow, F, b, o) {
  const H = b.top - b.bottom, iz = b.iz, R = o.R;
  const cols = Math.max(1, Math.floor((b.w - 2.2) / (o.pitch || 2.1))), rows = [];
  for (let y = b.frontGround + (o.y0 || 1.7); y < b.top - 1.9; y += o.dy || 2.3) rows.push(y);
  for (const y of rows) for (let k = 0; k < cols; k++) {
    if (o.skip && o.skip(k, cols, y)) continue;
    const u = b.u + (k - (cols - 1) / 2) * ((b.w - 2.2) / Math.max(1, cols - 1 || 1)) * (cols > 1 ? 1 : 0);
    const lean = iz * (y - b.bottom) / H, iu = b.ix * (y - b.bottom) / H;
    if (Math.abs(u - b.u) > b.w / 2 - iu - 0.8) continue;
    const v = b.v + b.d / 2 - lean;
    B.add(fbox(0.95, 1.2, 0.12, 0.11, 0), C.black, F.m(u, y - 0.6, v + 0.03));
    B.add(G.box(0.95, 0.14, 0.22), o.lintel || '#7a2a22', F.m(u, y + 0.68, v + 0.09));
    const lit = R() < (o.lit ?? 0.35);
    (lit && glow ? glow : B).add(G.box(0.5, 0.66, 0.06), C.pane, F.m(u, y - 0.02, v + 0.08));
  }
}

// ------------------------------------------------------------------ the white monastery (白色寺院) on the hill's NE slope
/**
 * B: Batch (body), glow: Batch (night windows) or null, hl: local height. o.lite → far proxy (massing + gold only).
 * Returns { flagTops: [[x,y,z]...] } (roof corners for prayer-flag lines running down the hill), F (frame).
 */
export function monastery(B, glow, hl, o = {}) {
  const lite = !!o.lite, R = rnd(11);
  const F = frame(o.x ?? -19.8, o.z ?? 22.7, o.h ?? 2.29);
  const specs = [
    // stepped retaining terraces: short segments so each one hugs its own bit of slope
    ...[-16.5, -5.5, 5.5, 16.5].map((u, i) => ({ id: 'A' + i, u, v: 9.5 - Math.abs(u) * 0.12, w: 12.2, d: 5, h: 1.1, col: C.white, terrace: 1 })),
    ...[-6.6, 6.6].map((u, i) => ({ id: 'T' + i, u, v: 13.8, w: 14, d: 3.2, h: 0.7, col: C.white, terrace: 1 })),
    { id: 'G', u: -21, v: 2, w: 7, d: 7, h: 6.5, col: C.white2 },
    { id: 'H', u: 21, v: 2, w: 7, d: 7, h: 6.5, col: C.white2 },
    { id: 'B', u: -13.5, v: 4, w: 11, d: 8, h: 8.5, col: C.white },
    { id: 'Cw', u: 13.5, v: 4, w: 11, d: 8, h: 8.5, col: C.white },
    { id: 'D', u: 0, v: 0, w: 22, d: 12, h: 13.5, col: C.white },
    { id: 'F', u: 0, v: -10.5, w: 18, d: 7, h: 11, col: C.white2 },
    { id: 'E', u: 0, v: -1.5, w: 10.5, d: 8.5, on: 'D', add: 6.2, col: C.maroon },
  ];
  const got = {};
  for (const s of specs) {
    const [lo, hi] = span(F, hl, s.u, s.v, s.w, s.d);
    const [flo] = span(F, hl, s.u, s.v + s.d / 2, s.w, 0.01);
    const bottom = s.on ? got[s.on].top - 0.3 : lo - 0.8;
    const top = s.on ? got[s.on].top + s.add : hi + s.h;
    const H = top - bottom, ix = Math.min(H * 0.055, s.w * 0.1), iz = Math.min(H * 0.055, s.d * 0.12);
    const b = { ...s, bottom, top, ix, iz, frontGround: s.on ? got[s.on].top : flo };
    got[s.id] = b;
    B.add(fbox(s.w, H, s.d, ix, iz), s.col, F.m(s.u, bottom, s.v));
    const wT = s.w - 2 * ix, dT = s.d - 2 * iz;
    if (!s.terrace) {
      // dark frieze band (penbu) under the roof line + light cornice
      B.add(G.box(wT + 0.12, lite ? 1.0 : 0.85, dT + 0.12), s.col === C.maroon ? '#4a1a18' : C.maroonDark, F.m(s.u, top - (lite ? 0.6 : 0.5), s.v));
      if (!lite) B.add(G.box(wT + 0.36, 0.16, dT + 0.36), C.white2, F.m(s.u, top + 0.02, s.v));
    } else if (!lite) {
      B.add(G.box(wT + 0.2, 0.25, dT + 0.2), C.white, F.m(s.u, top + 0.05, s.v));
    }
  }
  // zig-zag stairways on the front terrace (white stair walls)
  for (const [A, dir] of [[got.A0, 1], [got.A3, -1]]) {
    const u0 = A.u;
    const H = A.top - A.frontGround;
    if (H < 1.2) continue;
    for (let k = 0; k < 2; k++) {
      const y = A.frontGround + H * (0.3 + 0.4 * k), ang = (k % 2 ? -1 : 1) * dir * 0.32;
      B.add(G.box(6.5, 0.5, 0.45), C.white, F.m(u0 + dir * (k % 2 ? -0.6 : 0.6), y, A.v + A.d / 2 - A.iz * 0.5 + 0.2, 0, 0, ang));
    }
  }
  // gold roof pavilions on the maroon core (+ two smaller ones on the white palace) and gold cylinders on the corners
  const E = got.E, D = got.D;
  const pav = (u, v, y, s) => {
    B.add(G.box(s, s * 0.55, s), '#8a2a2a', F.m(u, y + s * 0.275, v));
    B.add(G.box(s * 1.38, 0.14, s * 1.38), C.goldDark, F.m(u, y + s * 0.55 + 0.07, v));
    B.add(TG(G.cone(s * 0.95, s * 0.55, 4), 0, 0, 0, 0, Math.PI / 4, 0), C.gold, F.m(u, y + s * 0.55 + 0.14 + s * 0.275, v));
    if (!lite) { B.add(G.cyl(0.07, 0.11, 0.55, 6), C.gold, F.m(u, y + s * 1.24 + 0.27, v)); B.add(G.sph(0.14, 6), C.gold, F.m(u, y + s * 1.24 + 0.6, v)); }
  };
  pav(0, E.v - 0.5, E.top, 4.4);
  pav(-3.9, E.v + 1.6, E.top, 2.4); pav(3.9, E.v + 1.6, E.top, 2.4);
  pav(-8.2, D.v - 3.4, D.top, 2.6); pav(8.2, D.v - 3.4, D.top, 2.6);
  const banner = (u, v, y) => { B.add(G.cyl(0.24, 0.28, 1.15, lite ? 5 : 7), C.gold, F.m(u, y + 0.58, v)); if (!lite) B.add(G.cone(0.2, 0.35, 6), C.gold, F.m(u, y + 1.32, v)); };
  for (const su of [-1, 1]) for (const sv of [-1, 1]) banner(su * (E.w / 2 - E.ix - 0.4), E.v + sv * (E.d / 2 - E.iz - 0.4), E.top);
  for (const su of [-1, 1]) banner(su * (D.w / 2 - D.ix - 0.4), D.v + D.d / 2 - D.iz - 0.4, D.top);
  if (!lite) {
    // windows: rows of black trapezoid frames on every front face
    for (const id of ['B', 'Cw', 'D', 'F', 'G', 'H']) frontWindows(B, glow, F, got[id], { R, lit: 0.28, skip: id === 'D' ? (k, n, y) => Math.abs(k - (n - 1) / 2) < 0.6 && y < D.frontGround + 4 : null });
    frontWindows(B, glow, F, { ...E, frontGround: E.bottom + 0.4 }, { R, lit: 0.45, y0: 1.9, lintel: '#3a1210' });
    // tall central door + steps of the white palace
    B.add(fbox(2.6, 3.8, 0.2, 0.3, 0), C.black, F.m(0, D.frontGround, D.v + D.d / 2 - 0.1));
    B.add(G.box(1.6, 3.0, 0.1), '#5a2a1a', F.m(0, D.frontGround + 1.5, D.v + D.d / 2 + 0.02));
  }
  const tops = [];
  for (const [id, su] of [['B', -1], ['Cw', 1], ['G', -1], ['H', 1]]) {
    const b = got[id];
    tops.push([F.x(b.u + su * (b.w / 2 - b.ix), b.v + b.d / 2 - b.iz), b.top + 0.1, F.z(b.u + su * (b.w / 2 - b.ix), b.v + b.d / 2 - b.iz)]);
  }
  return { F, got, flagTops: tops };
}

// ------------------------------------------------------------------ 碉房 house
/** House: box-shaped 2-storey, battered whitewashed walls, flat roof with firewood/dung parapet, black trapezoid windows,
 *  colourful pleated awnings, small flag poles at the roof corners. Returns { corners: [[x,y,z]] roof-corner pole tops }. */
export function house(B, glow, hl, o) {
  const { x, z, ry = 0, w = 10, d = 8, Ht = 6.6, lite = false, stone = false, band = false } = o;
  const F = frame(x, z, ry), R = rnd(o.seed ?? 3);
  const [lo, hi] = span(F, hl, 0, 0, w, d);
  const bottom = lo - 0.5, top = hi + Ht, H = top - bottom, ix = 0.34, iz = 0.3;
  B.add(fbox(w + 0.3, hi - bottom + 0.7, d + 0.3, 0.05), C.stoneDark, F.m(0, bottom, 0));
  B.add(fbox(w, H, d, ix, iz), stone ? C.stone : C.white, F.m(0, bottom, 0));
  const wT = w - 2 * ix, dT = d - 2 * iz;
  // firewood / dung parapet ring
  const ring = [[0, dT / 2 - 0.25, wT, 0.5], [0, -dT / 2 + 0.25, wT, 0.5], [wT / 2 - 0.25, 0, 0.5, dT - 1], [-wT / 2 + 0.25, 0, 0.5, dT - 1]];
  for (const [u, v, a, b] of ring) {
    B.add(G.box(a, 0.55, b), C.fire, F.m(u, top + 0.27, v));
    if (!lite) B.add(G.box(a + 0.02, 0.1, b + 0.02), C.fire2, F.m(u, top + 0.33, v));
  }
  if (band || stone) B.add(G.box(wT + 0.06, 0.32, dT + 0.06), band ? C.maroon : C.white, F.m(0, top - 0.34, 0));
  if (lite) return { corners: [] };
  B.add(G.box(wT - 0.6, 0.12, dT - 0.6), '#cfc6b4', F.m(0, top - 0.05, 0));
  // front: door on the ground floor, two small windows; upper floor three windows with awnings
  const fv = (y) => d / 2 - iz * (y - bottom) / H;
  const g1 = hi + 1.05, g2 = hi + 4.0;
  B.add(fbox(1.7, 2.35, 0.12, 0.2, 0), C.black, F.m(0, hi, fv(hi + 1) + 0.03));
  B.add(G.box(1.05, 1.95, 0.08), '#5a2a1a', F.m(0, hi + 0.98, fv(hi + 1) + 0.08));
  B.add(G.box(1.9, 0.16, 0.3), C.red, F.m(0, hi + 2.45, fv(hi + 2.4) + 0.12));
  // white cotton door curtain (门帘) with blue border bands and a blue auspicious-knot lozenge, red hem
  const cv = fv(hi + 1) + 0.15;
  B.add(G.box(1.12, 1.55, 0.03), '#f1ede4', F.m(0, hi + 1.2, cv));
  B.add(G.box(1.14, 0.13, 0.035), '#1F4E8C', F.m(0, hi + 1.92, cv + 0.005));
  B.add(G.box(0.32, 0.32, 0.035), '#1F4E8C', F.m(0, hi + 1.25, cv + 0.005).multiply(TM(0, 0, 0, 0, 0, Math.PI / 4)));
  B.add(G.box(1.14, 0.1, 0.035), '#B8332B', F.m(0, hi + 0.48, cv + 0.005));
  const win = (u, y, big, face = 0) => {
    const v = (face ? (w / 2 - ix * (y - bottom) / H) : fv(y)) + 0.03;
    const at = (uu, yy, vv) => face ? F.m(face * vv, yy, uu, face * Math.PI / 2) : F.m(uu, yy, vv);
    const fw = big ? 1.5 : 1.0, fh = big ? 1.55 : 1.05;
    B.add(fbox(fw, fh, 0.12, 0.17, 0), C.black, at(u, y - fh / 2, v));
    const lit = big && R() < 0.5;
    (lit && glow ? glow : B).add(G.box(fw * 0.5, fh * 0.55, 0.06), C.pane, at(u, y, v + 0.06));
    if (big) { // pleated awning: red / blue / white bands
      [C.red, C.blue, C.white].forEach((c, i) => B.add(G.box(fw + 0.2, 0.09, 0.32 - i * 0.05), c, at(u, y + fh / 2 + 0.18 - i * 0.09, v + 0.16)));
    }
  };
  win(-2.7, g1, false); win(2.7, g1, false);
  for (const u of [-2.8, 0, 2.8]) win(u, g2, true);
  for (const f of [-1, 1]) win(0, g2, true, f);
  // notched log ladder to the roof on one side
  B.add(G.rod([F.x(w / 2 + 0.9, -1.5), hi, F.z(w / 2 + 0.9, -1.5)], [F.x(w / 2 - 0.05, -1.5), top + 0.6, F.z(w / 2 - 0.05, -1.5)], 0.11, 0.09, 5), C.wood);
  const corners = [];
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const u = su * (wT / 2 - 0.25), v = sv * (dT / 2 - 0.25);
    B.add(G.cyl(0.035, 0.045, 1.9, 4), C.wood, F.m(u, top + 0.5 + 0.95, v));
    corners.push([F.x(u, v), top + 2.35, F.z(u, v)]);
  }
  return { corners, top, hi };
}

// ------------------------------------------------------------------ 白塔 stupa (chorten)
export function stupa(B, hl, x, z, o = {}) {
  const lite = !!o.lite, y0 = hl(x, z) - 0.2, seg = lite ? 8 : 20;
  let y = y0;
  for (const [s, h] of [[5.4, 0.75], [4.5, 0.6], [3.7, 0.55]]) { B.add(fbox(s, h + (y === y0 ? 0.2 : 0), s, 0.05), C.white, TM(x, y, z)); y += h + (y === y0 ? 0.2 : 0); }
  if (!lite) B.add(G.box(3.0, 0.14, 3.0), C.maroonDark, TM(x, y - 0.1, z));
  B.add(G.lathe([[0, 0], [1.55, 0], [1.62, 0.22], [1.56, 0.7], [1.32, 1.45], [0.92, 1.95], [0.5, 2.12], [0, 2.14]], seg), C.white, TM(x, y, z));
  y += 2.05;
  B.add(G.box(1.15, 0.75, 1.15), C.white, TM(x, y, z));
  B.add(G.box(1.3, 0.16, 1.3), lite ? C.gold : C.maroonDark, TM(x, y + 0.72, z));
  y += 0.86;
  // spire of 13 rings tapering, gold
  const ring = [];
  for (let i = 0; i <= 13; i++) { const r = 0.5 - i * 0.026, yy = i * 0.19; ring.push([r, yy], [r - 0.06, yy + 0.1]); }
  ring.push([0, 13 * 0.19 + 0.12]);
  B.add(G.lathe(lite ? [[0.5, 0], [0.16, 2.6], [0, 2.62]] : ring, lite ? 6 : 12), C.gold, TM(x, y, z));
  y += 2.65;
  B.add(G.cyl(0.6, 0.5, 0.16, lite ? 6 : 12), C.gold, TM(x, y, z));
  if (!lite) {
    // sun-moon finial
    B.add(TG(G.torus(0.22, 0.05, 4, 10, Math.PI), 0, 0, 0, 0, 0, Math.PI), C.gold, TM(x, y + 0.42, z));
    B.add(G.sph(0.14, 8), C.gold, TM(x, y + 0.48, z));
    B.add(G.cone(0.05, 0.3, 5), C.gold, TM(x, y + 0.72, z));
  }
  return { top: [x, y + 0.6, z] };
}

// ------------------------------------------------------------------ mani-stone cairn
export function cairn(B, hl, x, z, size = 1, seed = 1) {
  const R = rnd(seed), y0 = hl(x, z) - 0.1, rock = new THREE.IcosahedronGeometry(1, 0);
  const cols = ['#8d877c', '#77736b', '#9a917f', '#ece6da', '#6c6a64', '#e8e1d2', '#a89a80'];
  let n = 0;
  for (let layer = 0; layer < 5; layer++) {
    const rr = (1.0 - layer * 0.18) * size, k = Math.max(1, 7 - layer * 1.5);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + R(), d = layer === 4 ? 0 : rr * (0.35 + R() * 0.4), s = (0.28 + R() * 0.12) * size;
      B.add(rock.clone(), cols[Math.floor(R() * cols.length)], TM(x + Math.cos(a) * d, y0 + layer * 0.3 * size + s * 0.3, z + Math.sin(a) * d, R(), R() * 3, R(), s * 1.2, s * 0.6, s));
      n++;
    }
  }
  rock.dispose();
  return { top: [x, y0 + 1.6 * size, z] };
}

// ------------------------------------------------------------------ ropes (thin rods along a sagging line)
export function rope(B, a, b, sag, n = 8, col = '#3a3028') {
  let p = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    B.add(G.rod(p, q, 0.014, 0.014, 3), col);
    p = q;
  }
}

// ------------------------------------------------------------------ black yak-hair nomad tent (牛毛帐篷)
export function tent(B, glow, hl, x, z, ry, o = {}) {
  const F = frame(x, z, ry), [lo, hi] = span(F, hl, 0, 0, 6.4, 5.2), y = lo - 0.05, lite = !!o.lite;
  const blk = '#1d1b19', blk2 = '#2a2623';
  B.add(fbox(6.4, hi - y + 1.0, 5.2, 0.25, 0.25), blk, F.m(0, y, 0));
  // two roof slopes up to a ridge with a smoke slit
  const rh = hi + 1.0, ridge = hi + 2.35;
  for (const s of [-1, 1]) {
    const ang = Math.atan2(ridge - rh, 2.2);
    B.add(G.box(6.3, 0.06, 2.75), blk2, F.m(0, (rh + ridge) / 2, s * 1.25, 0, s * ang));
  }
  // gables
  const tri = new THREE.Shape([new THREE.Vector2(-2.45, 0), new THREE.Vector2(2.45, 0), new THREE.Vector2(0.2, ridge - rh), new THREE.Vector2(-0.2, ridge - rh)]);
  for (const s of [-1, 1]) B.add(TG(new THREE.ShapeGeometry(tri), 0, 0, 0, 0, s * Math.PI / 2, 0), blk, F.m(s * 3.0, rh, 0));
  if (!lite) {
    // white appliqué trim bands along the eaves and the door
    for (const s of [-1, 1]) B.add(G.box(6.5, 0.12, 0.08), '#efe9de', F.m(0, rh - 0.12, s * 2.48));
    B.add(G.box(0.1, 1.0, 0.08), '#efe9de', F.m(-3.12, hi + 0.4, -0.75, Math.PI / 2));
    (glow || B).add(G.box(0.06, 1.2, 1.1), '#3a2414', F.m(-3.17, hi + 0.6, 0));            // door opening (warm at night)
    // poles + guy ropes to stakes
    for (const s of [-1, 1]) B.add(G.cyl(0.04, 0.05, 3.1, 4), C.wood, F.m(s * 2.8, hi + 1.5, 0));
    for (const su of [-1, 0, 1]) for (const sv of [-1, 1]) {
      const a = [F.x(su * 2.9, sv * 2.5), rh - 0.05, F.z(su * 2.9, sv * 2.5)], bu = su * 3.6, bv = sv * 4.6;
      const b = [F.x(bu, bv), hl(F.x(bu, bv), F.z(bu, bv)), F.z(bu, bv)];
      rope(B, a, b, 0.05, 2, '#2a221c');
      B.add(G.cyl(0.03, 0.03, 0.4, 3), C.wood, TM(b[0], b[1] + 0.1, b[2]));
    }
  }
  return { smoke: [F.x(0, 0), ridge + 0.1, F.z(0, 0)], F };
}

// ------------------------------------------------------------------ painted prop sets (mat.rig(): rgba colour, alpha = 1 − metal)
const P = (g, c, m = 0) => [g, c, m];
const bowl = (L, x, y, z, fill = '#E9DCC0', col = '#8a5a32') => {
  L.push(P(TG(G.lathe([[0, 0], [0.05, 0], [0.075, 0.05], [0.07, 0.055], [0.04, 0.012], [0, 0.012]], 10), x, y, z), col));
  L.push(P(TG(G.cyl(0.066, 0.066, 0.004, 10), x, y + 0.045, z), fill));
};
/** 糌粑配酥油茶: low painted table, wooden bowl with tsampa balls, tea bowls, tall butter-tea churn, kettle. Origin = table centre on the ground. */
export function foodSet(foodGeometry) {
  const L = [];
  L.push(P(TG(G.box(1.1, 0.42, 0.62), 0, 0.21, 0), '#9a3a22'));
  L.push(P(TG(G.box(1.14, 0.05, 0.66), 0, 0.44, 0), '#6a2a18'));
  for (const s of [-1, 1]) L.push(P(TG(G.box(0.32, 0.22, 0.01), s * 0.28, 0.22, 0.315), '#2FA4B5'), P(TG(G.box(0.18, 0.12, 0.012), s * 0.28, 0.22, 0.316), '#E8A33D'));
  L.push(P(TG(G.lathe([[0, 0], [0.12, 0], [0.18, 0.08], [0.17, 0.09], [0.1, 0.015], [0, 0.015]], 12), -0.2, 0.465, 0), '#6a3d1e'));
  const ts = foodGeometry('tsampa');
  for (const [dx, dz, r] of [[-0.24, 0.02, 0], [-0.15, -0.04, 1.3], [-0.2, 0.08, 2.6]]) { const g = ts.clone(); TG(g, dx, 0.56, dz, 0, r, 0); L.push([g, null]); }
  ts.dispose();
  bowl(L, 0.15, 0.465, 0.1); bowl(L, 0.33, 0.465, -0.08); bowl(L, 0.32, 0.465, 0.15);
  // butter-tea churn (dongmo): tall wooden cylinder with brass bands, plunger
  L.push(P(TG(G.cyl(0.11, 0.12, 0.95, 10), 0.78, 0.475, -0.05), '#7a4a26'));
  for (const yy of [0.12, 0.45, 0.8]) L.push(P(TG(G.cyl(0.125, 0.125, 0.04, 10), 0.78, yy, -0.05), '#c8a050', 1));
  L.push(P(G.rod([0.78, 0.9, -0.05], [0.78, 1.4, -0.05], 0.015, 0.015, 4), '#5a3a20'), P(TG(G.cyl(0.05, 0.05, 0.03, 6), 0.78, 1.4, -0.05), '#5a3a20'));
  // copper kettle
  L.push(P(TG(G.lathe([[0, 0], [0.1, 0], [0.12, 0.08], [0.09, 0.18], [0.05, 0.22], [0, 0.22]], 10), 0.05, 0.465, -0.16), '#b0603a', 1));
  L.push(P(G.rod([0.15, 0.55, -0.16], [0.25, 0.62, -0.16], 0.015, 0.01, 4), '#b0603a', 1));
  return mergeSet(L);
}
/** 藏历新年 table: 切玛 grain box (tsampa + barley halves, decorated sticks) and a plate of 卡赛 pastries. Origin = table centre on the ground. */
export function losarSet() {
  const L = [];
  L.push(P(TG(G.box(1.2, 0.5, 0.7), 0, 0.25, 0), '#7A1F2B'), P(TG(G.box(1.24, 0.05, 0.74), 0, 0.52, 0), '#4a1a18'));
  L.push(P(TG(G.box(0.9, 0.04, 0.02), 0, 0.3, 0.355), '#C9A227', 1));
  // qiema box: painted wooden box, two halves heaped with tsampa (beige) and barley (gold)
  L.push(P(TG(G.box(0.5, 0.16, 0.32), -0.22, 0.625, 0), '#B8332B'));
  L.push(P(TG(G.box(0.52, 0.03, 0.34), -0.22, 0.54, 0), '#2FA4B5'));
  L.push(P(TG(G.sph(0.11, 8), -0.33, 0.7, 0, 0, 0, 0, 1, 0.75, 1.3), '#e8dcc0'), P(TG(G.sph(0.11, 8), -0.11, 0.7, 0, 0, 0, 0, 1, 0.75, 1.3), '#d6a640'));
  const sc = ['#E8A33D', '#2FA4B5', '#B8332B', '#2E7D4F', '#f3efe6'];
  for (let i = 0; i < 5; i++) {
    const x = -0.36 + (i % 3) * 0.07 + (i > 2 ? 0.2 : 0), z = -0.05 + (i % 2) * 0.1;
    L.push(P(G.rod([x, 0.72, z], [x + (i - 2) * 0.02, 1.02, z], 0.008, 0.006, 3), '#e8dcc0'), P(TG(G.box(0.05, 0.08, 0.008), x + (i - 2) * 0.02, 0.98, z), sc[i]));
  }
  // khapse: twisted fried pastries stacked on a plate
  L.push(P(TG(G.cyl(0.2, 0.17, 0.03, 12), 0.3, 0.56, 0.02), '#f1ece0'));
  const R = rnd(4);
  for (let i = 0; i < 9; i++) L.push(P(TG(G.torus(0.05, 0.018, 4, 8), 0.3 + (R() - 0.5) * 0.18, 0.6 + Math.floor(i / 4) * 0.035, 0.02 + (R() - 0.5) * 0.16, Math.PI / 2 + (R() - 0.5) * 0.5, 0, R() * 3, 1.5, 1, 1), i % 3 ? '#c8893e' : '#a86a2a'));
  return mergeSet(L);
}
function mergeSet(L) {
  // entries with colour null are pre-painted (rgba) kit geometries
  const geos = L.map(([g, c, m]) => {
    if (c === null) return g.index ? g.toNonIndexed() : g;
    const n = g.toNonIndexed(); g.dispose();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    const cnt = n.attributes.position.count, col = new Float32Array(cnt * 4), cc = new THREE.Color(c);
    for (let i = 0; i < cnt; i++) { col[i * 4] = cc.r; col[i * 4 + 1] = cc.g; col[i * 4 + 2] = cc.b; col[i * 4 + 3] = 1 - (m || 0); }
    n.setAttribute('color', new THREE.BufferAttribute(col, 4));
    return n;
  });
  for (const g of geos) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  const out = mergeGeometriesSafe(geos);
  geos.forEach((g) => g.dispose());
  return out;
}
function mergeGeometriesSafe(geos) { return mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false); }
