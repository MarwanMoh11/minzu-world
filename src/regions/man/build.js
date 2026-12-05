// region-man: static geometry builders (houses, free-standing chimney, fence, 索伦杆, palace silhouette, yard props).
// Everything goes into kit Batches (vertex colours) in REGION-LOCAL coords. Research: research/man/world.json home/landscape notes.
import * as THREE from 'three';
import { G, TG, TM, mul, rnd } from '../../kit/geo.js';

export const COL = {
  snow: '#F4F6F8', snowB: '#E4EBF2', shadow: '#B9C6D6', thatch: '#C9A15A', thatchD: '#A9813E', lattice: '#9E2B25', post: '#6E2A22',
  wall: '#CDB89A', wallG: '#A9A49B', stone: '#8C8A85', stoneL: '#B5B1A8', brick: '#8E8A84', brickD: '#5E5A56', tile: '#4E5258',
  paper: '#F2E7CC', paperLine: '#B8966A', door: '#7A3A26', wood: '#6B5A48', woodL: '#8A7356', woodD: '#4A3C2E',
  corn: '#E3A92E', corn2: '#D98E2A', garlic: '#EEE9DE', chili: '#B8231C', gold: '#D9A441', yellow: '#E2B23E', green: '#2E7A4E', red: '#9E2B25',
  plat: '#D9D4C8', crock: '#4A3226', crockG: '#6A4632', court: '#E9E4D8', line: '#1E2F66',
};

/** add a part: geometry already transformed in object-local space, then placed by the object matrix M */
const put = (b, geo, col, M) => b.add(geo, col, M);

// ---------------------------------------------------------------- Manchu house (faces south = local +z)
/**
 * @param o {x,z,y,w,d,ry,roof:'thatch'|'tile',wall, hang:boolean, seed}
 * @param b  opaque Batch   @param win  window-paper Batch (night emissive)
 * @returns {{ridgeY:number, M:THREE.Matrix4, chimneyAt:[number,number]}} chimneyAt = local (x,z) of the west-gable chimney
 */
export function house(b, win, o) {
  const { w, d } = o, H = 2.7, P = 0.45, top = P + H, rise = d * 0.36, ov = 0.55, R = rnd(o.seed || 3);
  const M = TM(o.x, o.y, o.z, 0, o.ry || 0, 0), MW = o.wM ? o.wM.clone().multiply(M) : M; // MW: window batch may live in another frame
  const wall = o.wall || COL.wall, tile = o.roof === 'tile';
  put(b, TG(G.box(w + 0.5, P, d + 0.5), 0, P / 2, 0), COL.stone, M);
  put(b, TG(G.box(w, H, d), 0, P + H / 2, 0), wall, M);
  const zf = d / 2;
  // exposed timber posts + lintel on the front
  for (const fx of [-0.5, -1 / 6, 1 / 6, 0.5]) put(b, TG(G.box(0.24, H, 0.14), fx * w, P + H / 2, zf + 0.04), COL.post, M);
  put(b, TG(G.box(w + 0.1, 0.24, 0.16), 0, top - 0.12, zf + 0.05), COL.post, M);
  // windows: three panes in each side bay; paper on the OUTSIDE of the red lattice (lattice shows through as darker lines)
  const bay = w / 3, pw = (bay - 0.55) / 3, ph = 1.3, sill = P + 0.85;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const cx = side * bay + (i - 1) * (pw + 0.08), cy = sill + ph / 2;
    put(b, TG(G.box(pw + 0.1, ph + 0.1, 0.06), cx, cy, zf + 0.03), COL.lattice, M);
    put(win, TG(G.box(pw - 0.02, ph - 0.02, 0.03), cx, cy, zf + 0.07), COL.paper, MW);
    for (let k = 1; k < 4; k++) put(b, TG(G.box(0.026, ph - 0.04, 0.012), cx - pw / 2 + (k * pw) / 4, cy, zf + 0.09), COL.paperLine, M);
    for (let k = 1; k < 4; k++) put(b, TG(G.box(pw - 0.04, 0.026, 0.012), cx, cy - ph / 2 + (k * ph) / 4, zf + 0.09), COL.paperLine, M);
    put(b, TG(G.box(pw + 0.2, 0.08, 0.16), cx, sill - 0.04, zf + 0.06), COL.post, M);
  }
  // door in the middle bay + paper transom
  put(b, TG(G.box(1.36, 2.3, 0.07), 0, P + 1.15, zf + 0.04), COL.lattice, M);
  put(b, TG(G.box(0.56, 1.95, 0.05), -0.29, P + 1.0, zf + 0.08), COL.door, M);
  put(b, TG(G.box(0.56, 1.95, 0.05), 0.29, P + 1.0, zf + 0.08), COL.door, M);
  put(win, TG(G.box(1.16, 0.28, 0.03), 0, P + 2.12, zf + 0.08), COL.paper, MW);
  // gables
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
  const gab = new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false });
  for (const sx of [-1, 1]) put(b, TG(gab.clone(), sx < 0 ? -w / 2 : w / 2 - 0.3, top, 0, 0, Math.PI / 2, 0), wall, M);
  gab.dispose();
  // roof slopes (thatch or tile) + snow
  const run = d / 2 + ov, ang = Math.atan2(rise, d / 2), L = run / Math.cos(ang), th = tile ? 0.2 : 0.34;
  for (const sz of [-1, 1]) {
    const cz = sz * run / 2, cy = top + rise - (run / 2) * Math.tan(ang);
    const rot = sz * ang; // slope down toward ±z
    const n = [0, Math.cos(ang), sz * Math.sin(ang)];
    put(b, TG(G.box(w + 1.1, th, L), 0, cy, cz, rot, 0, 0), tile ? COL.tile : COL.thatch, M);
    put(b, TG(G.box(w + 1.0, 0.2, L * 0.9), 0, cy + n[1] * (th / 2 + 0.08), cz + n[2] * (th / 2 + 0.08) - sz * 0.05, rot, 0, 0), COL.snow, M);
    if (!tile) put(b, TG(G.box(w + 1.12, 0.12, 0.3), 0, top - ov * Math.tan(ang) + 0.02, sz * (run - 0.12), rot, 0, 0), COL.thatchD, M);
  }
  put(b, TG(G.cyl(0.26, 0.26, w + 0.9, 8), 0, top + rise + 0.06, 0, 0, 0, Math.PI / 2), tile ? COL.tile : COL.thatch, M);
  put(b, TG(G.cyl(0.24, 0.27, w + 0.8, 8), 0, top + rise + 0.18, 0, 0, 0, Math.PI / 2, 1, 1, 0.85), COL.snow, M);
  // hung harvest under the front eaves (corn, garlic, chili)
  if (o.hang) {
    const ey = top - 0.15, ez = zf + 0.35;
    const strings = [[-w / 2 + 0.5, 'corn'], [-bay - 0.9, 'chili'], [-bay + 0.9, 'corn'], [bay - 0.9, 'garlic'], [bay + 0.9, 'corn'], [w / 2 - 0.5, 'chili']];
    for (const [sx, kind] of strings) {
      put(b, G.rod([sx, ey, ez], [sx, ey - 1.3, ez], 0.008, 0.008, 3), COL.woodD, M);
      for (let k = 0; k < 7; k++) {
        const y = ey - 0.18 - k * 0.17, jx = (R() - 0.5) * 0.08, a = k * 2.3;
        if (kind === 'corn') put(b, TG(G.sph(0.06, 5), sx + jx + Math.cos(a) * 0.05, y, ez + Math.sin(a) * 0.05, 0.2, 0, 0.3 * Math.cos(a), 1, 2.3, 1), k % 2 ? COL.corn : COL.corn2, M);
        else if (kind === 'garlic') put(b, TG(G.sph(0.05, 5), sx + jx + Math.cos(a) * 0.06, y, ez + Math.sin(a) * 0.05, 0, 0, 0, 1, 0.85, 1), COL.garlic, M);
        else put(b, TG(G.cone(0.03, 0.17, 4), sx + jx + Math.cos(a) * 0.05, y, ez + Math.sin(a) * 0.04, Math.PI, 0, 0.2 * Math.cos(a)), COL.chili, M);
      }
    }
  }
  return { ridgeY: top + rise, M, chimneyAt: [-(w / 2 + 1.75), 0] };
}

/** Free-standing square chimney (落地烟囱) at the west gable + its low flue. In the house's frame (M). Returns the smoke origin (house-local). */
export function chimney(b, M, hx, ridgeY, gableX) {
  const top = ridgeY + 1.0;
  put(b, TG(G.box(0.95, 1.3, 0.95), hx, 0.65, 0), COL.brick, M);
  put(b, TG(G.box(0.8, top - 1.3, 0.8), hx, 1.3 + (top - 1.3) / 2, 0), COL.brick, M);
  for (let y = 2.2; y < top - 0.5; y += 1.1) put(b, TG(G.box(0.83, 0.05, 0.83), hx, y, 0), COL.brickD, M);
  put(b, TG(G.box(0.98, 0.16, 0.98), hx, top + 0.08, 0), COL.brickD, M);
  put(b, TG(G.box(0.86, 0.12, 0.86), hx, top + 0.22, 0), COL.snow, M);
  const fl = gableX - hx - 0.4; // low flue joining the kang inside the house
  put(b, TG(G.box(fl, 0.6, 0.56), hx + 0.4 + fl / 2, 0.3, 0), COL.brick, M);
  put(b, TG(G.box(fl, 0.1, 0.6), hx + 0.4 + fl / 2, 0.64, 0), COL.snow, M);
  return new THREE.Vector3(hx, top + 0.3, 0).applyMatrix4(M);
}

// ---------------------------------------------------------------- yard
/** wooden stake fence along polyline segments [[x0,z0],[x1,z1]] (local), skipping nothing; heights ≤ 1 m */
export function fence(b, segs, hl, seed = 4) {
  const R = rnd(seed);
  for (const [[x0, z0], [x1, z1]] of segs) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), n = Math.max(2, Math.round(L / 0.3));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (dx * i) / n, z = z0 + (dz * i) / n, h = 0.88 + R() * 0.12;
      put(b, TG(G.box(0.07, h, 0.06), x, hl(x, z) + h / 2 - 0.05, z, 0, ry + (R() - 0.5) * 0.2, (R() - 0.5) * 0.06), R() < 0.5 ? COL.wood : COL.woodL);
    }
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = hl(mx, mz);
    for (const ry0 of [0.32, 0.7]) put(b, TG(G.box(L, 0.07, 0.05), mx, y + ry0, mz, 0, ry, 0), COL.woodD);
    put(b, TG(G.box(L, 0.04, 0.09), mx, y + 0.97, mz, 0, ry, 0), COL.snow);
  }
}

/** 索伦杆: tall wooden pole, tin bowl on top, stone base. Origin = foot. Returns BufferGeometry-ready Batch content. */
export function suolungan(b, M) {
  put(b, TG(G.cyl(0.32, 0.4, 0.35, 8), 0, 0.17, 0), COL.stone, M);
  put(b, TG(G.cyl(0.3, 0.3, 0.06, 8), 0, 0.37, 0), COL.snow, M);
  put(b, TG(G.cyl(0.06, 0.09, 6.2, 7), 0, 3.3, 0), COL.woodL, M);
  put(b, TG(G.lathe([[0.02, -0.06], [0.16, -0.05], [0.2, 0.04], [0.21, 0.06]], 10), 0, 6.45, 0), '#A8AEB4', M);
  put(b, TG(G.cyl(0.18, 0.2, 0.05, 10), 0, 6.48, 0), COL.snow, M);
}

/** pickling crock (酸菜缸) with a stone lid. Origin = foot. */
export function crock(b, M, s = 1) {
  put(b, TG(G.lathe([[0, 0], [0.3, 0.02], [0.42, 0.35], [0.4, 0.62], [0.3, 0.74], [0.3, 0.78]], 10), 0, 0, 0, 0, 0, 0, s, s, s), COL.crock, M);
  put(b, TG(G.torus(0.41, 0.02, 3, 12), 0, 0.42 * s, 0, Math.PI / 2, 0, 0, s, s, s), COL.crockG, M);
  put(b, TG(G.cyl(0.32, 0.32, 0.06, 10), 0, 0.81 * s, 0, 0, 0, 0, s, 1, s), '#7C7A76', M);
  put(b, TG(G.sph(0.2, 6), 0.02, 0.86 * s, 0, 0, 0, 0, 1, 0.55, 0.85), '#8C8A85', M);
  put(b, TG(G.sph(0.17, 6), 0.02, 0.92 * s, 0, 0, 0, 0, 1, 0.35, 0.85), COL.snow, M);
}

/** 上马石 mounting stone (two steps). Origin = foot, steps rise toward +x. */
export function mountingStone(b, M) {
  put(b, TG(G.box(1.0, 0.3, 0.55), 0, 0.15, 0), COL.stoneL, M);
  put(b, TG(G.box(0.5, 0.3, 0.55), 0.25, 0.45, 0), COL.stoneL, M);
  put(b, TG(G.box(0.48, 0.04, 0.5), 0.25, 0.62, 0), COL.snow, M);
}

/** stacked firewood under a little snow. Origin = foot; long axis x. */
export function woodpile(b, M, L = 2.4, seed = 6) {
  const R = rnd(seed);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - row; i++) {
    const y = 0.11 + row * 0.19, z = (i - (5 - row) / 2) * 0.21;
    put(b, TG(G.cyl(0.1, 0.1, L - R() * 0.2, 6), (R() - 0.5) * 0.1, y, z, 0, 0, Math.PI / 2), R() < 0.5 ? '#7A6248' : '#8E7556', M);
  }
  put(b, TG(G.box(L + 0.1, 0.1, 0.9), 0, 0.86, 0), COL.snow, M);
}

/** archery target on a wooden stand, face toward local −x. Origin = foot. */
export function archeryTarget(b, M) {
  for (const sz of [-1, 1]) put(b, G.rod([0.25, 0, sz * 0.5], [0.05, 1.9, sz * 0.15], 0.05, 0.04, 5), COL.woodD, M);
  put(b, G.rod([0.6, 0, 0], [0.1, 1.7, 0], 0.05, 0.04, 5), COL.woodD, M);
  const rings = [[0.62, '#D8C089'], [0.48, '#F2EEE4'], [0.34, '#1E2F66'], [0.2, '#B8231C'], [0.08, COL.gold]];
  rings.forEach(([r, c], i) => put(b, TG(G.cyl(r, r, 0.08, 16), -i * 0.012, 1.45, 0, 0, 0, Math.PI / 2), c, M));
  put(b, TG(G.box(0.1, 0.06, 1.1), 0.02, 2.1, 0, 0, 0, 0.1), COL.snow, M);
}

/** 珍珠球 court on packed snow, long axis x. Origin = centre (ground). */
export function court(b, M, L = 15, W = 7) {
  put(b, TG(G.box(L + 0.6, 0.04, W + 0.6), 0, 0.02, 0), COL.court, M);
  const ln = (x, z, lx, lz) => put(b, TG(G.box(lx, 0.012, lz), x, 0.045, z), COL.line, M);
  ln(0, -W / 2, L, 0.09); ln(0, W / 2, L, 0.09); ln(-L / 2, 0, 0.09, W); ln(L / 2, 0, 0.09, W); ln(0, 0, 0.09, W);
  for (const s of [-1, 1]) { ln(s * (L / 2 - 1.6), 0, 0.09, W); ln(s * (L / 2 - 3.2), 0, 0.09, W); }
}

/** food table for 颁金节: saqima on a plate + an iron steamer of yellow 粘豆包. Origin = foot; long axis x. Returns steam origin (local). */
export function foodTable(b) {
  const top = 0.78;
  for (const [x, z] of [[-0.75, -0.3], [0.75, -0.3], [-0.75, 0.3], [0.75, 0.3]]) b.add(TG(G.box(0.07, top, 0.07), x, top / 2, z), COL.woodD);
  b.add(TG(G.box(1.8, 0.06, 0.8), 0, top, 0), '#8A4A2E');
  b.add(TG(G.box(1.84, 0.02, 0.4), 0, top + 0.035, 0), '#B8231C');
  // saqima: amber blocks stacked on a white plate
  b.add(TG(G.cyl(0.24, 0.2, 0.03, 14), -0.45, top + 0.05, 0), '#F1ECE0');
  for (let l = 0; l < 2; l++) for (let i = 0; i < (l ? 4 : 9); i++) {
    const n = l ? 2 : 3, x = -0.45 + ((i % n) - (n - 1) / 2) * 0.105, z = (Math.floor(i / n) - (n - 1) / 2) * 0.105;
    b.add(TG(G.box(0.095, 0.06, 0.095), x, top + 0.095 + l * 0.062, z, 0, 0.1 * (i % 3), 0), l ? '#D99A48' : '#C98A3D');
  }
  // 粘豆包 in a round steamer on a small brazier
  b.add(TG(G.cyl(0.2, 0.17, 0.1, 10), 0.4, top + 0.08, 0), '#2E2A28');
  b.add(TG(G.cyl(0.3, 0.3, 0.14, 14, true), 0.4, top + 0.2, 0), '#A9814E');
  b.add(TG(G.cyl(0.29, 0.29, 0.02, 14), 0.4, top + 0.15, 0), '#C9A46A');
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI * 2, r = i ? 0.17 : 0; b.add(TG(G.sph(0.075, 7), 0.4 + Math.cos(a) * r, top + 0.2, Math.sin(a) * r, 0, 0, 0, 1, 0.75, 1), '#E8B640'); }
  // small bowls
  for (const x of [0.0, 0.75]) b.add(TG(G.lathe([[0, 0], [0.06, 0.005], [0.08, 0.05], [0.075, 0.055]], 9), x, top + 0.03, 0.22), '#F1ECE0');
  return new THREE.Vector3(0.4, top + 0.3, 0);
}

/** festival frame (two posts + beam) for the lantern line. a, b = [x,z] local post feet. */
export function lanternFrame(bt, a, c, hl, H = 4.9) {
  for (const [x, z] of [a, c]) {
    bt.add(TG(G.cyl(0.1, 0.12, H, 7), x, hl(x, z) + H / 2, z), COL.lattice);
    bt.add(TG(G.cyl(0.12, 0.12, 0.06, 7), x, hl(x, z) + H + 0.03, z), COL.snow);
  }
  const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, L = Math.hypot(c[0] - a[0], c[1] - a[1]), ry = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
  const y = Math.max(hl(...a), hl(...c)) + H - 0.25;
  bt.add(TG(G.box(L + 0.4, 0.16, 0.14), mx, y, mz, 0, ry, 0), COL.lattice);
  bt.add(TG(G.box(L + 0.4, 0.06, 0.16), mx, y + 0.11, mz, 0, ry, 0), COL.snow);
  return y - 0.08;
}

// ---------------------------------------------------------------- palace silhouette (盛京 / Mukden style, scaled)
/** octagonal double-eave hall + two splayed rows of small pavilions; yellow glazed roofs with green trim. Origin = pad centre (ground). */
export function palace(b, n = 3) {
  const hz = -3;
  const H = (geo) => TG(geo, 0, 0, hz);
  // platform with steps
  b.add(H(TG(G.cyl(6.4, 6.8, 1.3, 8), 0, 0.65, 0, 0, Math.PI / 8, 0)), COL.plat);
  b.add(H(TG(G.cyl(6.42, 6.42, 0.08, 8), 0, 1.34, 0, 0, Math.PI / 8, 0)), COL.snow);
  b.add(TG(G.box(3, 0.7, 2.2), 0, 0.35, hz + 7.2), COL.plat);
  const parts = [];
  const add = (geo, c) => parts.push([geo, c]);
  add(TG(G.cyl(3.7, 3.7, 3.4, 8), 0, 1.3 + 1.7, 0, 0, Math.PI / 8, 0), COL.red);
  add(TG(G.lathe([[5.6, 0], [4.9, 0.32], [4.1, 0.85], [3.5, 1.35]], 8), 0, 4.55, 0, 0, Math.PI / 8, 0), COL.yellow);
  add(TG(G.cyl(5.62, 5.62, 0.2, 8, true), 0, 4.6, 0, 0, Math.PI / 8, 0), COL.green);
  add(TG(G.cyl(2.7, 2.7, 1.7, 8), 0, 5.8 + 0.85, 0, 0, Math.PI / 8, 0), COL.red);
  add(TG(G.lathe([[4.0, 0], [3.3, 0.45], [2.2, 1.2], [1.0, 2.0], [0.2, 2.5], [0, 2.55]], 8), 0, 7.45, 0, 0, Math.PI / 8, 0), COL.yellow);
  add(TG(G.cyl(4.02, 4.02, 0.18, 8, true), 0, 7.5, 0, 0, Math.PI / 8, 0), COL.green);
  add(TG(G.sph(0.32, 8), 0, 10.1, 0), COL.gold);
  add(TG(G.cone(0.14, 0.9, 6), 0, 10.75, 0), COL.gold);
  add(TG(G.lathe([[3.9, 0.04], [3.2, 0.5], [2.6, 0.9]], 8), 0, 7.45, 0, 0, Math.PI / 8 + 0.2, 0), COL.snowB);
  for (const [g, c] of parts) b.add(H(g), c);
  // 十王亭-like pavilions in two splayed rows in front (south) of the hall
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const x = s * (5.2 + i * 1.3), z = hz + 4.5 + i * 3.4, M = TM(x, 0, z, 0, s * 0.18, 0);
    b.add(TG(G.box(2.6, 0.5, 2.6), 0, 0.25, 0), COL.plat, M);
    b.add(TG(G.box(2.0, 2.0, 2.0), 0, 1.5, 0), COL.red, M);
    b.add(TG(G.cone(2.15, 1.5, 4), 0, 3.25, 0, 0, Math.PI / 4, 0), COL.yellow, M);
    b.add(TG(G.cyl(1.53, 1.53, 0.14, 4, true), 0, 2.56, 0, 0, Math.PI / 4, 0), COL.green, M);
    b.add(TG(G.cone(1.1, 0.7, 4), 0, 3.66, 0, 0, Math.PI / 4, 0), COL.snowB, M);
  }
}

export { mul };
