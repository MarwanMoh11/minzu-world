// region-hui — building generators (region-local coords, metres; +x east, −z north). All emit into an Arch (arch.js).
// Research/hui landscape: Chinese-style mosque on an E–W axis (wooden 牌楼 gate EAST, prayer hall WEST), octagonal pavilion
// standing in for a minaret (邦克楼, small golden crescent finial as architecture only), grey-brick courtyard houses with low
// grey-tile roofs, a 拉面 shop with an open front and a plain green sign WITHOUT text. No interiors, no text anywhere.
import * as THREE from 'three';
import { Arch, T, COL, rect, ngon, rod } from './arch.js';

const PI = Math.PI;
const TM = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const S = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
export const FACE = { S: 0, E: PI / 2, N: PI, W: -PI / 2 };

/** lowest terrain height under a rotated footprint (+ centre) */
export function baseY(hl, x, z, w, d, ry = 0) {
  let m = hl(x, z); const c = Math.cos(ry), s = Math.sin(ry);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = a * w / 2, lz = b * d / 2; m = Math.min(m, hl(x + lx * c + lz * s, z - lx * s + lz * c)); }
  return m - 0.04;
}

// gable roof over a rect (ridge along local x), eave at y, rise h
function gable(A, cx, cz, hx, hz, y, h, col, o = {}) {
  const B = rect(cx, cz, hx, hz), z0 = cz + (o.ridgeDz || 0);
  A.roof(B, [[cx - hx, z0], [cx + hx, z0], [cx + hx, z0], [cx - hx, z0]], y, h, { skip: [1, 3], col, segU: 2, segV: 3, lift: o.lift || 0, ts: 1.2, under: o.under || COL.timberD });
  A.box(cx, y + h - 0.06, z0, hx * 2 + 0.1, 0.2, 0.22, o.ridgeCol || COL.ridge, 0, 1); // ridge
}
function gableEnds(A, x0, x1, zA, zB, zR, y, h, col, tile) {
  for (const x of [x0, x1]) A.tri([x, y, zA], [x, y, zB], [x, y + h * 0.92, zR], col, tile, [[0, 0], [Math.abs(zB - zA) / 1.2, 0], [Math.abs(zR - zA) / 1.2, h / 1.2]], [x === x0 ? -1 : 1, 0, 0]);
}
function lattice(A, x, y, z, w, h, nx, nz, glow = true) { // a lattice window/door panel facing (nx, nz), centred at x,z
  const tx = -nz, tz = nx, ox = nx * 0.04, oz = nz * 0.04;
  A.quad([x - tx * w / 2 + ox, y, z - tz * w / 2 + oz], [x + tx * w / 2 + ox, y, z + tz * w / 2 + oz], [x + tx * w / 2 + ox, y + h, z + tz * w / 2 + oz], [x - tx * w / 2 + ox, y + h, z - tz * w / 2 + oz],
    '#ffffff', glow ? T.GLOW : T.LATTICE, [[0, 0], [1, 0], [1, 1], [0, 1]], [nx, 0, nz]);
}

/**
 * Courtyard house (NW-China type): main hall at the back, optional side wing (single-slope roof), brick or rammed-earth
 * courtyard walls, a small roofed gate (or an open low wall for the hero home). Local frame: front (lane side) = +z.
 * o: { x, z, w, d, face, wall, wallTile, roof, frontH, gateX, open, wing, porch, window, R }
 */
export function house(A, hl, o) {
  const ry = FACE[o.face] ?? 0, y0 = baseY(hl, o.x, o.z, o.w, o.d, ry);
  const hw = o.w / 2, hd = o.d / 2, wall = o.wall || COL.brick, wt = o.wallTile ?? T.BRICK, roof = o.roof || COL.tile;
  const H = o.hallH || 3.0, fh = o.frontH ?? 2.4, R = o.R || Math.random, y = 0.25;
  A.push(TM(o.x, y0, o.z, ry));
  A.box(0, -0.7, 0, o.w + 0.12, 0.95, o.d + 0.12, COL.stone, T.PAVE, 1.2, { top: false });            // plinth
  // main hall
  const hd2 = Math.min(4.6, o.d * 0.45), zc = -hd + hd2 / 2, zf = -hd + hd2, porch = o.porch || 0;
  A.box(0, y, zc, o.w, H, hd2, wall, wt, 1.2, { top: false });
  const nDoor = o.w > 9 ? 2 : 1;
  for (let i = 0; i < nDoor; i++) lattice(A, (nDoor === 1 ? 0 : (i - 0.5) * o.w * 0.42), y + 0.05, zf, 1.1, 2.25, 0, 1);
  for (const sx of [-1, 1]) lattice(A, sx * o.w * 0.33, y + 1.0, zf, Math.min(1.6, o.w * 0.14), 1.15, 0, 1);
  A.box(0, y + H - 0.32, zf + 0.06, o.w, 0.32, 0.14, COL.timber, T.WOOD, 1);                            // lintel band
  if (porch) {
    for (let i = 0; i <= 3; i++) { const px = -hw + 0.5 + i * (o.w - 1) / 3; A.geo(new THREE.CylinderGeometry(0.13, 0.15, H, 8), COL.timber, T.WOOD, TM(px, y + H / 2, zf + porch)); A.box(px, y - 0.05, zf + porch, 0.45, 0.2, 0.45, COL.stone, 0); }
    A.box(0, y + H - 0.35, zf + porch, o.w - 0.6, 0.35, 0.22, COL.teal, 0, 1);
    A.box(0, y - 0.02, zf + porch / 2, o.w, 0.22, porch + 0.4, COL.stone, T.PAVE, 1.2);
  }
  const ov = 0.45, rise = 1.15 + (o.w > 10 ? 0.25 : 0);
  gable(A, 0, (-hd - ov + zf + 0.6 + porch) / 2, hw + ov, (zf + 0.6 + porch + hd + ov) / 2, y + H, rise, roof, { ridgeDz: zc - (-hd - ov + zf + 0.6 + porch) / 2, lift: o.lift || 0.06 });
  gableEnds(A, -hw, hw, -hd, zf, zc, y + H, rise, wall, wt);
  // side wing (+x side) with a single-slope roof draining into the courtyard
  const zw0 = zf, zw1 = hd - 0.4, wl = zw1 - zw0, wx = hw - 1.6, wh = 2.6;
  if (o.wing && wl > 2) {
    A.box(wx, y, (zw0 + zw1) / 2, 3.2, wh, wl, wall, wt, 1.2, { top: false });
    lattice(A, hw - 3.2, y + 0.9, (zw0 + zw1) / 2, Math.min(1.5, wl * 0.4), 1.2, -1, 0);
    const xo = hw + 0.25, xi = hw - 3.7, yo = y + wh + 0.75, yi = y + wh - 0.05;
    A.quad([xo, yo, zw0 - 0.1], [xo, yo, zw1 + 0.3], [xi, yi, zw1 + 0.3], [xi, yi, zw0 - 0.1], roof, T.TILE, [[0, 0], [wl / 1.2, 0], [wl / 1.2, 3.2], [0, 3.2]], [-0.3, 1, 0]);
    A.quad([xo, yo - 0.14, zw0 - 0.1], [xo, yo - 0.14, zw1 + 0.3], [xi, yi - 0.14, zw1 + 0.3], [xi, yi - 0.14, zw0 - 0.1], COL.timberD, T.WOOD, undefined, [0.3, -1, 0]);
    for (const zz of [zw0, zw1]) A.quad([hw, y + wh, zz], [hw - 3.2, y + wh, zz], [hw - 3.2, y + wh + 0.05, zz], [hw, y + wh + 0.68, zz], wall, wt, undefined, [0, 0, zz === zw1 ? 1 : -1]);
    if (o.window) lattice(A, wx, y + 1.35, hd, 1.0, 0.75, 0, 1);
  }
  // courtyard walls: left side + front (with a gate gap)
  const sideLen = hd - zf;
  A.box(-hw + 0.2, y, (zf + hd) / 2, 0.4, fh, sideLen, wall, wt, 1.2);
  if (!o.wing) A.box(hw - 0.2, y, (zf + hd) / 2, 0.4, fh, sideLen, wall, wt, 1.2);
  const gx = o.gateX ?? -hw + 1.8, gw = o.open ? 2.4 : 1.7, wr = o.wing ? hw - 3.2 : hw;
  const segs = [[-hw, gx - gw / 2], [gx + gw / 2, wr]];
  for (const [a, b] of segs) if (b - a > 0.05) {
    A.box((a + b) / 2, y, hd - 0.2, b - a, fh, 0.4, wall, wt, 1.2);
    A.box((a + b) / 2, y + fh, hd - 0.2, b - a + 0.06, 0.16, 0.56, roof, 0, 1);                        // coping
  }
  if (!o.open) {
    for (const sx of [-1, 1]) A.box(gx + sx * (gw / 2 + 0.22), y, hd - 0.2, 0.44, fh + 0.55, 0.6, wall, wt, 1.2);
    A.box(gx, y, hd - 0.38, gw, 2.15, 0.08, COL.door, T.WOOD, 0.5);                                       // closed door leaves
    A.box(gx, y + 2.15, hd - 0.3, gw + 0.2, fh + 0.55 - 2.15, 0.3, COL.timber, T.WOOD, 1);
    gable(A, gx, hd - 0.2, gw / 2 + 0.75, 0.75, y + fh + 0.55, 0.55, roof, { lift: 0.12 });
  } else {
    for (const sx of [-1, 1]) A.box(gx + sx * (gw / 2 + 0.2), y, hd - 0.2, 0.4, fh + 0.35, 0.5, wall, wt, 1.2);
  }
  // courtyard paving
  A.quad([-hw + 0.4, y + 0.03, zf + (porch ? porch + 0.2 : 0)], [-hw + 0.4, y + 0.03, hd - 0.4], [wr - 0.05, y + 0.03, hd - 0.4], [wr - 0.05, y + 0.03, zf + (porch ? porch + 0.2 : 0)], COL.pave, T.PAVE, [[0, 0], [0, o.d / 1.2], [o.w / 1.2, o.d / 1.2], [o.w / 1.2, 0]], [0, 1, 0]);
  A.pop();
  return y0;
}

// ---------------------------------------------------------------- the mosque compound (walls, prayer hall, side halls, courtyard)
export const MOSQUE = { x0: -28, x1: 8, z0: -19.5, z1: 3.5, gateZ: -8, gateW: 4, hallX: -21.05, pav: [-4, -8] };
export function mosque(A, hl) {
  const M = MOSQUE, y0 = hl(-10, -8) - 0.04, wh = 3.0, t = 0.5;
  A.push(TM(0, y0, 0));
  // compound walls (grey brick, grey-green tile coping); east wall split for the gate passage
  const wallSeg = (x, z, w, d) => { A.box(x, 0, z, w, wh, d, COL.brick, T.BRICK, 1.2); A.box(x, wh, z, w + 0.2, 0.2, d + 0.2, COL.glaze, T.TILE, 1.2); A.box(x, wh + 0.2, z, w * 0.98, 0.14, d * 0.6, COL.ridge, 0, 1); };
  wallSeg((M.x0 + M.x1) / 2, M.z0, M.x1 - M.x0, t);
  wallSeg((M.x0 + M.x1) / 2, M.z1, M.x1 - M.x0, t);
  wallSeg(M.x0, (M.z0 + M.z1) / 2, t, M.z1 - M.z0);
  const g0 = M.gateZ - M.gateW / 2, g1 = M.gateZ + M.gateW / 2;
  wallSeg(M.x1, (M.z0 + g0) / 2, t, g0 - M.z0);
  wallSeg(M.x1, (g1 + M.z1) / 2, t, M.z1 - g1);
  // courtyard paving + axis path
  A.quad([-13.6, 0.05, -14.8], [-13.6, 0.05, -1.2], [7.7, 0.05, -1.2], [7.7, 0.05, -14.8], COL.pave, T.PAVE, [[0, 0], [0, 11], [17.8, 11], [17.8, 0]], [0, 1, 0]);
  A.quad([-13.6, 0.07, -9.3], [-13.6, 0.07, -6.7], [7.9, 0.07, -6.7], [7.9, 0.07, -9.3], '#d6d1c6', T.PAVE, [[0, 0], [0, 2], [16, 2], [16, 0]], [0, 1, 0]);
  // prayer hall (west end, facing east): stone platform, brick walls, lattice doors behind a timber porch, double eaves
  const hx = M.hallX, hz = -8;
  A.box(-20.5, 0, hz, 14, 1.1, 16, COL.stone, T.PAVE, 1.2);
  for (let s = 0; s < 3; s++) A.box(-13.2 + s * 0.42, 0, hz, 0.42, 1.1 - (s + 1) * 0.33, 4.4, COL.stone, T.PAVE, 1);
  const py = 1.1, H = 4.4;
  A.box(-22, py, hz, 9, H, 13, COL.brick, T.BRICK, 1.2, { top: false });
  for (let i = 0; i < 5; i++) lattice(A, -17.5, py + 0.1, -14.5 + 1.3 + i * 2.6, 2.3, 3.4, 1, 0);
  A.box(-17.45, py + 3.5, hz, 0.1, H - 3.5, 13, COL.timber, T.WOOD, 1);
  for (let i = 0; i <= 5; i++) { const cz = -14.5 + i * 2.6; A.geo(new THREE.CylinderGeometry(0.2, 0.23, H, 10), COL.timber, T.WOOD, TM(-15.6, py + H / 2, cz)); A.box(-15.6, py - 0.02, cz, 0.6, 0.22, 0.6, COL.stone, 0); }
  A.box(-15.6, py + H - 0.5, hz, 0.3, 0.5, 13.2, COL.teal, 0, 1); A.box(-15.6, py + H - 0.62, hz, 0.32, 0.12, 13.2, COL.gold, 0, 1);
  A.box(-15.6, py + H - 0.8, hz, 0.28, 0.18, 13.2, COL.blue, 0, 1);
  const y1 = py + H;
  A.roof(rect(hx, hz, 6.35, 7.45), rect(hx, hz, 4.9, 6.0), y1, 0.95, { col: COL.glaze, lift: 0.35, flare: 0.05, segU: 4, segV: 2, under: COL.teal, fascia: COL.timberD });
  A.box(hx, y1 + 0.75, hz, 9.6, 1.3, 11.8, COL.timber, T.WOOD, 1, { top: false });
  A.box(hx, y1 + 1.75, hz, 9.7, 0.3, 11.9, COL.teal, 0, 1, { top: false });
  const y2 = y1 + 2.0;
  A.roof(rect(hx, hz, 6.0, 7.6), [[hx, hz + 3.7], [hx, hz + 3.7], [hx, hz - 3.7], [hx, hz - 3.7]], y2, 3.3, { col: COL.glaze, lift: 0.6, flare: 0.07, segU: 5, segV: 5, under: COL.teal, hips: true, hipCol: COL.glazeD, hipR: 0.09 });
  A.box(hx, y2 + 3.2, hz, 0.42, 0.5, 7.8, COL.glazeD, 0, 1);
  for (const sz of [-1, 1]) A.geo(new THREE.BoxGeometry(0.4, 0.95, 0.55), COL.glazeD, 0, S(hx, y2 + 3.75, hz + sz * 3.85, 1, 1, 1, sz * 0.25, 0, 0));
  A.geo(new THREE.LatheGeometry([[0, 0], [0.32, 0.05], [0.22, 0.35], [0.3, 0.6], [0.12, 0.9], [0.05, 1.25], [0, 1.3]].map((p) => new THREE.Vector2(p[0], p[1])), 8), COL.gold, 0, TM(hx, y2 + 3.5, hz));
  // side halls (north + south of the courtyard), lattice fronts facing the courtyard
  for (const [zc, nz] of [[-16.8, 1], [0.8, -1]]) {
    A.box(-5.5, 0, zc, 13, 0.45, 4.2, COL.stone, T.PAVE, 1.2);
    A.box(-5.5, 0.45, zc, 12.4, 3.0, 3.6, COL.brick, T.BRICK, 1.2, { top: false });
    for (let i = 0; i < 4; i++) lattice(A, -10.8 + i * 3.55, 0.6, zc + nz * 1.8, 1.9, 2.5, 0, nz);
    A.roof(rect(-5.5, zc, 7.0, 2.55), [[-10.2, zc], [-0.8, zc], [-0.8, zc], [-10.2, zc]], 3.45, 1.5, { col: COL.glaze, lift: 0.3, flare: 0.04, segU: 3, segV: 3, under: COL.teal });
    A.box(-5.5, 4.9, zc, 9.6, 0.22, 0.26, COL.glazeD, 0, 1);
  }
  A.pop();
}

// ---------------------------------------------------------------- 牌楼 gate (east end of the axis, facing the lane)
export function gate(A, hl) {
  const x = 8.75, z = MOSQUE.gateZ, y0 = hl(9, z) - 0.04;
  A.push(TM(0, y0, 0));
  const posts = [[-4.6, 4.3], [-2.05, 5.6], [2.05, 5.6], [4.6, 4.3]];
  for (const [dz, h] of posts) {
    A.geo(new THREE.CylinderGeometry(0.2, 0.22, h, 10), COL.timber, T.WOOD, TM(x, h / 2, z + dz));
    A.geo(new THREE.CylinderGeometry(0.34, 0.38, 0.5, 10), COL.stone, 0, TM(x, 0.25, z + dz));            // drum stones
  }
  // central bay: painted beams, brackets, a hip roof with upturned corners
  const beam = (dz0, dz1, y, h, c) => A.box(x, y, z + (dz0 + dz1) / 2, 0.32, h, dz1 - dz0, c, 0, 1);
  beam(-2.05, 2.05, 4.35, 0.42, COL.teal); beam(-2.05, 2.05, 4.77, 0.1, COL.gold); beam(-2.05, 2.05, 4.87, 0.36, COL.blue); beam(-2.05, 2.05, 5.23, 0.42, COL.timberD);
  for (let i = 0; i < 7; i++) A.box(x, 5.23, z - 1.8 + i * 0.6, 0.55, 0.36, 0.22, COL.teal, 0, 1);       // bracket sets (斗拱)
  A.roof(rect(x, z, 1.25, 3.05), [[x, z + 1.75], [x, z + 1.75], [x, z - 1.75], [x, z - 1.75]], 5.6, 1.45, { col: COL.glaze, lift: 0.5, flare: 0.08, segU: 4, segV: 4, under: COL.teal, hips: true, hipCol: COL.glazeD, hipR: 0.06 });
  A.box(x, 6.95, z, 0.3, 0.32, 3.7, COL.glazeD, 0, 1);
  for (const sz of [-1, 1]) A.geo(new THREE.BoxGeometry(0.28, 0.7, 0.36), COL.glazeD, 0, S(x, 7.3, z + sz * 1.85, 1, 1, 1, sz * 0.3, 0, 0));
  // side bays: lower beams + roofs
  for (const s of [-1, 1]) {
    const zc = z + s * 3.33;
    A.box(x, 3.45, zc, 0.3, 0.36, 2.55, COL.teal, 0, 1); A.box(x, 3.81, zc, 0.3, 0.08, 2.55, COL.gold, 0, 1); A.box(x, 3.89, zc, 0.3, 0.36, 2.55, COL.timberD, 0, 1);
    A.roof(rect(x, zc, 1.05, 1.75), [[x, zc + 0.75], [x, zc + 0.75], [x, zc - 0.75], [x, zc - 0.75]], 4.3, 1.05, { col: COL.glaze, lift: 0.38, flare: 0.08, segU: 3, segV: 3, under: COL.teal, hips: true, hipCol: COL.glazeD, hipR: 0.05 });
    A.box(x, 5.3, zc, 0.24, 0.24, 1.7, COL.glazeD, 0, 1);
  }
  A.box(x - 0.4, 0, z, 1.2, 0.14, 4.2, COL.stone, T.PAVE, 1);                                             // threshold
  A.pop();
}
/** carved-brick (砖雕) panels on the gate's side bays, facing the lane — its own mesh (card zhuandiao) */
export function carvedPanels(A, hl) {
  const z = MOSQUE.gateZ, y0 = hl(9, z) - 0.04, x = 8.27;
  A.push(TM(0, y0, 0));
  for (const s of [-1, 1]) {
    const zc = z + s * 3.33;
    A.quad([x, 0.6, zc - 1.0], [x, 0.6, zc + 1.0], [x, 2.85, zc + 1.0], [x, 2.85, zc - 1.0], '#bdbab2', T.CARVED, [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 0, 0]);
    A.box(x - 0.02, 0.45, zc, 0.12, 0.15, 2.2, COL.brickD, 0, 1); A.box(x - 0.02, 2.85, zc, 0.12, 0.15, 2.2, COL.brickD, 0, 1);
  }
  A.pop();
}

// ---------------------------------------------------------------- 邦克楼: three-storey octagonal pavilion in the courtyard
export function pavilion(A, hl, far = false) {
  const [px, pz] = MOSQUE.pav, y0 = hl(px, pz) - 0.04, n = 8, rot = PI / 8;
  A.push(TM(px, y0, pz));
  A.prism(0, 0, 0, 4.3, 1.0, n, COL.stone, T.PAVE, 1.2, { rot, cap: true, capTile: T.PAVE, capCol: COL.pave });
  const storeys = [[3.0, 4.0, 4.7, 2.3, 1.55], [2.25, 2.6, 3.7, 1.55, 1.25], [1.55, 2.1, 2.9, 0.08, 2.5]];
  let y = 1.0;
  storeys.forEach(([r, h, re, rt, rh], i) => {
    A.prism(0, y, 0, r, h, n, COL.timber, T.WOOD, 1, { rot });
    if (!far) {
      for (let k = 0; k < n; k++) {
        const a = rot + (k + 0.5) / n * PI * 2, cx = Math.cos(a) * r * 0.93, cz = Math.sin(a) * r * 0.93, w = 2 * r * Math.sin(PI / n) * 0.72;
        if (i === 0 && k === 0) A.quad([cx - Math.sin(a) * -w / 2 + Math.cos(a) * 0.08, y + 0.05, cz + Math.cos(a) * -w / 2 + Math.sin(a) * 0.08], [cx + Math.sin(a) * w / 2 + Math.cos(a) * 0.08, y + 0.05, cz - Math.cos(a) * w / 2 + Math.sin(a) * 0.08], [cx + Math.sin(a) * w / 2 + Math.cos(a) * 0.08, y + 2.6, cz - Math.cos(a) * w / 2 + Math.sin(a) * 0.08], [cx - Math.sin(a) * -w / 2 + Math.cos(a) * 0.08, y + 2.6, cz + Math.cos(a) * -w / 2 + Math.sin(a) * 0.08], COL.door, T.WOOD, undefined, [Math.cos(a), 0, Math.sin(a)]);
        else lattice(A, cx, y + h * 0.22, cz, w, h * 0.55, Math.cos(a), Math.sin(a), i > 0);
      }
      for (let k = 0; k < n; k++) { const a = rot + k / n * PI * 2; A.geo(new THREE.CylinderGeometry(0.11, 0.12, h, 6), COL.timberD, T.WOOD, TM(Math.cos(a) * (r + 0.05), y + h / 2, Math.sin(a) * (r + 0.05))); }
      A.prism(0, y + h - 0.42, 0, r + 0.12, 0.42, n, COL.teal, 0, 1, { rot });
      A.prism(0, y + h - 0.5, 0, r + 0.13, 0.08, n, COL.gold, 0, 1, { rot });
      if (i === 1) { A.prism(0, y, 0, r + 0.75, 0.9, n, COL.timberD, T.WOOD, 0.5, { rot }); A.prism(0, y - 0.15, 0, r + 0.8, 0.15, n, COL.timber, 0, 1, { rot, cap: true }); }
    }
    y += h;
    A.roof(ngon(0, 0, re, n, rot), ngon(0, 0, rt, n, rot), y - 0.05, rh, { col: COL.glaze, lift: i === 2 ? 0.45 : 0.6, flare: 0.07, segU: far ? 1 : 3, segV: far ? 2 : 3, under: COL.teal, hips: !far, hipCol: COL.glazeD, hipR: 0.06, ts: 1.1 });
    y += rh - 0.45;
  });
  // finial: gold stem + ball + small crescent (architecture only, not glowing)
  const fy = y + 0.4;
  A.geo(new THREE.CylinderGeometry(0.05, 0.09, 1.0, 6), COL.gold, 0, TM(0, fy + 0.1, 0));
  A.geo(new THREE.SphereGeometry(0.2, far ? 6 : 10, far ? 4 : 7), COL.gold, 0, TM(0, fy + 0.55, 0));
  if (!far) A.geo(new THREE.SphereGeometry(0.13, 8, 6), COL.gold, 0, TM(0, fy + 0.86, 0));
  A.geo(new THREE.TorusGeometry(0.34, 0.055, 5, far ? 8 : 16, PI * 1.25), COL.gold, 0, S(0, fy + 1.32, 0, 1, 1, 1, 0, PI / 2, PI * 0.875));
  A.pop();
  return y0 + fy + 1.7;
}

// ---------------------------------------------------------------- 拉面 shop (open front facing the lane, plain green sign without text)
export const SHOP = { x0: 15, x1: 22, z0: 1.5, z1: 10, board: [17.55, 6], cook: [18.45, 6], pot: [21.1, 3.4] };
export function shop(A, hl) {
  const s = SHOP, y0 = baseY(hl, 18.5, 5.75, 7, 8.5), H = 3.4, cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
  A.push(TM(0, y0, 0));
  A.box(cx, -0.7, cz, 7.2, 0.95, 8.7, COL.stone, T.PAVE, 1.2, { top: false });
  A.quad([s.x0, 0.27, s.z0], [s.x0, 0.27, s.z1], [s.x1, 0.27, s.z1], [s.x1, 0.27, s.z0], '#b3aea2', T.PAVE, [[0, 0], [0, 7], [6, 7], [6, 0]], [0, 1, 0]);
  A.box(s.x1 - 0.2, 0.25, cz, 0.4, H, 8.5, COL.brick, T.BRICK, 1.2);
  for (const z of [s.z0 + 0.2, s.z1 - 0.2]) A.box(cx, 0.25, z, 7, H, 0.4, COL.brick, T.BRICK, 1.2);
  lattice(A, s.x1 - 0.42, 1.2, cz + 2.2, 1.4, 1.1, -1, 0);
  for (const z of [s.z0 + 0.25, cz, s.z1 - 0.25]) A.geo(new THREE.CylinderGeometry(0.14, 0.16, H, 8), COL.timber, T.WOOD, TM(s.x0 + 0.1, 0.25 + H / 2, z));
  A.box(s.x0 + 0.1, 0.25 + H - 0.38, cz, 0.3, 0.38, 8.6, COL.timber, T.WOOD, 1);
  A.box(s.x0 - 0.06, 0.25 + H + 0.05, cz, 0.12, 0.75, 4.6, '#1F7A4D', 0, 1);                                // green sign, no text
  A.box(s.x0 - 0.1, 0.25 + H + 0.05, cz, 0.1, 0.75, 4.75, COL.gold, 0, 1, { top: false });
  A.box(s.x0 - 0.13, 0.25 + H + 0.13, cz, 0.06, 0.59, 4.45, '#1F7A4D', 0, 1);
  A.roof(rect(cx, cz, 4.15, 4.7), [[cx, cz + 4.7], [cx, cz + 4.7], [cx, cz - 4.7], [cx, cz - 4.7]], 0.25 + H, 1.3, { skip: [0, 2], col: COL.tile, segU: 3, segV: 3, lift: 0.08, under: COL.timberD });
  for (const z of [s.z0, s.z1]) A.tri([s.x0 - 0.15, 0.25 + H, z], [s.x1 + 0.15, 0.25 + H, z], [cx, 0.25 + H + 1.2, z], COL.brick, T.BRICK, [[0, 0], [6, 0], [3, 1]], [0, 0, z === s.z1 ? 1 : -1]);
  A.box(cx, 0.25 + H + 1.22, cz, 0.22, 0.2, 9.5, COL.ridge, 0, 1);
  // counter + floured board + dough
  const [bx, bz] = s.board;
  A.box(bx, 0.27, bz, 0.85, 0.82, 2.3, COL.timber, T.WOOD, 0.6);
  A.box(bx, 1.09, bz, 0.95, 0.05, 2.4, '#efe9dc', 0, 1);
  A.geo(new THREE.SphereGeometry(0.17, 10, 7), '#f1e6c8', 0, S(bx, 1.16, bz + 0.7, 1.3, 0.55, 1.1));
  for (let i = 0; i < 5; i++) A.geo(new THREE.SphereGeometry(0.05, 6, 4), '#f4efe2', 0, S(bx + (i % 2 - 0.5) * 0.3, 1.14, bz - 0.4 - i * 0.12, 3, 0.25, 2));
  // stove with two pots
  const [sx, sz] = s.pot;
  A.box(sx, 0.27, sz + 0.6, 1.2, 0.85, 2.2, COL.brickD, T.BRICK, 1.2);
  for (const dz of [0, 1.15]) { A.geo(new THREE.CylinderGeometry(0.36, 0.3, 0.42, 14, 1, true), '#3a3a3c', 0, TM(sx, 1.33, sz + dz)); A.geo(new THREE.CircleGeometry(0.34, 14).rotateX(-PI / 2), dz ? '#c9a36a' : '#d8c9a8', 0, TM(sx, 1.46, sz + dz)); }
  // long table + bench + bowls of beef noodles (clear broth, white radish, red chili oil, green herbs, yellow noodles)
  const tz = 9.1;
  A.box(18.4, 0.27 + 0.72, tz, 5.0, 0.06, 0.72, COL.timber, T.WOOD, 0.6);
  for (const lx of [16.1, 20.7]) for (const lz of [-0.28, 0.28]) A.box(lx, 0.27, tz + lz, 0.07, 0.72, 0.07, COL.timberD, 0, 1);
  A.box(18.4, 0.27 + 0.42, tz - 0.78, 5.0, 0.05, 0.32, COL.timber, T.WOOD, 0.6);
  for (const lx of [16.2, 18.4, 20.6]) A.box(lx, 0.27, tz - 0.78, 0.07, 0.42, 0.25, COL.timberD, 0, 1);
  for (let i = 0; i < 5; i++) bowl(A, 16.5 + i * 0.95, 0.27 + 0.78, tz + (i % 2 ? 0.08 : -0.05));
  bowl(A, bx, 1.12, bz - 0.95, 1.1);
  A.pop();
  return y0;
}
function bowl(A, x, y, z, s = 1) {
  A.geo(new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.08, 0.02], [0.13, 0.08], [0.145, 0.1]].map((p) => new THREE.Vector2(p[0] * s, p[1] * s)), 10), '#f3f1ea', 0, TM(x, y, z));
  A.geo(new THREE.CircleGeometry(0.13 * s, 10).rotateX(-PI / 2), '#c7a45a', 0, TM(x, y + 0.085 * s, z));
  A.geo(new THREE.CircleGeometry(0.05 * s, 6).rotateX(-PI / 2), '#b8321f', 0, TM(x + 0.04 * s, y + 0.088 * s, z));
  A.geo(new THREE.CircleGeometry(0.035 * s, 5).rotateX(-PI / 2), '#4d8a32', 0, TM(x - 0.04 * s, y + 0.089 * s, z + 0.03 * s));
}

// ---------------------------------------------------------------- small hero props (own meshes for their cards)
export function teaSet(A, hl, x, z) { // low table with three 盖碗 (lid, bowl, saucer)
  const y0 = hl(x, z);
  A.push(TM(x, y0, z));
  A.box(0, 0.38, 0, 1.1, 0.06, 0.66, COL.timber, T.WOOD, 0.5);
  for (const [a, b] of [[-0.48, -0.26], [0.48, -0.26], [-0.48, 0.26], [0.48, 0.26]]) A.box(a, 0, b, 0.07, 0.38, 0.07, COL.timberD, 0, 1);
  for (let i = 0; i < 3; i++) {
    const gx = 0.05 + (i - 1) * 0.26, gz = 0.12 - (i % 2) * 0.16;
    A.geo(new THREE.CylinderGeometry(0.075, 0.06, 0.012, 10), '#f2f0e8', 0, TM(gx, 0.445, gz));
    A.geo(new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.04, 0.01], [0.055, 0.05], [0.058, 0.065]].map((p) => new THREE.Vector2(p[0], p[1])), 10), '#f4f2ea', 0, TM(gx, 0.45, gz));
    A.geo(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 10), '#2d5a8c', 0, TM(gx, 0.49, gz));
    A.geo(new THREE.SphereGeometry(0.056, 10, 4, 0, PI * 2, 0, PI / 2.6), '#f4f2ea', 0, S(gx, 0.497, gz, 1, 0.55, 1));
    A.geo(new THREE.SphereGeometry(0.012, 5, 3), '#f4f2ea', 0, TM(gx, 0.527, gz));
  }
  A.pop();
}
export function sanziPlate(A, hl, x, z) { // a plate of 馓子 (golden coils of fried dough threads)
  const y0 = hl(x, z);
  A.push(TM(x, y0, z));
  A.geo(new THREE.CylinderGeometry(0.15, 0.11, 0.025, 12), '#f2f0e8', 0, TM(0, 0.43, 0));
  for (let i = 0; i < 4; i++) A.geo(new THREE.TorusGeometry(0.075, 0.018, 4, 12), i % 2 ? '#d29a45' : '#c48836', 0, S(0, 0.47 + i * 0.022, 0, 1.3 - i * 0.1, 1, 0.75, PI / 2, i * 0.7, 0));
  A.pop();
}
export function youxiangTable(A, hl, x, z) { // table just outside the mosque gate with plates of 油香
  const y0 = hl(x, z);
  A.push(TM(x, y0, z));
  A.box(0, 0.74, 0, 0.85, 0.05, 1.5, COL.timber, T.WOOD, 0.5);
  A.box(0, 0.5, 0, 0.88, 0.26, 1.53, COL.white, 0, 1, { top: false });
  for (const [a, b] of [[-0.36, -0.68], [0.36, -0.68], [-0.36, 0.68], [0.36, 0.68]]) A.box(a, 0, b, 0.06, 0.74, 0.06, COL.timberD, 0, 1);
  for (const pz of [-0.38, 0.38]) {
    A.geo(new THREE.CylinderGeometry(0.2, 0.15, 0.03, 14), '#f2f0e8', 0, TM(0, 0.8, pz));
    for (let i = 0; i < 4; i++) {
      A.geo(new THREE.CylinderGeometry(0.075, 0.08, 0.022, 12), '#b97a33', 0, TM(Math.sin(i) * 0.02, 0.83 + i * 0.024, pz + Math.cos(i * 2) * 0.02));
      A.geo(new THREE.CircleGeometry(0.045, 8).rotateX(-PI / 2), '#d9a45c', 0, TM(Math.sin(i) * 0.02 + 0.015, 0.842 + i * 0.024, pz + Math.cos(i * 2) * 0.02));
    }
  }
  A.pop();
}

/** 掼牛 bull (stylised, calm), facing +x, feet at y = 0. Horn tips (local) returned for the wrestler's hands. */
export function bull(A) {
  const c = '#5b3a26', cd = '#3d271b', horn = '#d8ccb0';
  const sph = (x, y, z, sx, sy, sz, col = c, rz = 0) => A.geo(new THREE.SphereGeometry(1, 12, 8), col, 0, S(x, y, z, sx, sy, sz, 0, 0, rz));
  sph(0, 1.16, 0, 1.12, 0.56, 0.5); sph(0.55, 1.32, 0, 0.62, 0.52, 0.47); sph(-0.72, 1.2, 0, 0.55, 0.5, 0.46);
  sph(1.08, 1.22, 0, 0.42, 0.36, 0.3, c, -0.5); sph(0.95, 0.88, 0, 0.32, 0.3, 0.16, cd, 0.3);   // neck + dewlap
  sph(1.45, 1.05, 0, 0.34, 0.22, 0.2, c, -0.7); sph(1.66, 0.84, 0, 0.15, 0.13, 0.15, '#2f221b');  // head + muzzle
  for (const s of [-1, 1]) {
    A.geo(rod([1.38, 1.24, s * 0.12], [1.42, 1.36, s * 0.34], 0.055, 0.04, 6), horn);
    A.geo(rod([1.42, 1.36, s * 0.34], [1.55, 1.48, s * 0.42], 0.04, 0.015, 6), horn);
    sph(1.3, 1.2, s * 0.2, 0.06, 0.1, 0.03, cd);                                                       // ears
    for (const fx of [0.72, -0.78]) {
      A.geo(rod([fx, 1.0, s * 0.24], [fx + 0.06, 0.12, s * 0.27], 0.12, 0.07, 7), c);
      A.geo(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 7), '#231a14', 0, TM(fx + 0.06, 0.06, s * 0.27));
    }
  }
  A.geo(rod([-1.18, 1.38, 0], [-1.3, 0.55, 0], 0.035, 0.025, 5), c); sph(-1.31, 0.48, 0, 0.06, 0.12, 0.06, cd);
  return { L: new THREE.Vector3(1.5, 1.44, 0.4), R: new THREE.Vector3(1.5, 1.44, -0.4) };
}
