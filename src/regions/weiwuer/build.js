// region-weiwuer: static geometry builders (local region coords, y from hl). Each builder adds to pattern batches (arch.SB).
import * as THREE from 'three';
import { G, TG, TM, mul, rnd, canvasTex } from '../../kit/geo.js';
import { P, SB, archSlab, archPanel, archFrame, finial } from './arch.js';

export const C = {
  adobe: '#C8A27C', adobeD: '#B08A63', adobeL: '#D6B48C', roofMud: '#B8946C', sand: '#D9BC8A', brickY: '#DDB15A', brickM: '#CFA661',
  plaster: '#EFE8DA', green: '#2F7F55', teal: '#2F8F8B', wood: '#8A5A32', woodD: '#5E3B20', ochreDoor: '#C98F35', blue: '#2D5FA3',
  carpet: '#A8322D', pane: '#3a2c1e', copper: '#B87333', vine: '#4F7F2A', vineD: '#3E6A22', grapeP: '#5B2A4E', grapeG: '#9AAE4A',
  pom: '#B3122E', melon: '#C9C27A', naan: '#C8893E', naanC: '#E9C98F', doppa: '#1B3A28', red: '#B3122E', gold: '#D9A441',
};
const PI = Math.PI;

// ---------------------------------------------------------------- mosque (Id Kah type, unnamed), gate faces EAST
export function mosque(sb, nb, hl) {
  const gz = -26, y0 = hl(-10, gz), fx = -6.5;          // facade plane x
  const F = (x, y, z, ry = 0) => TM(x, y0 + y, z, 0, ry, 0);
  const RY = PI / 2;                                      // shape u → −z, extrusion → +x
  // front screen with the tall pointed-arch niche (niche depth 2.6 m)
  sb.add(archSlab(16, 14, 3.0, 7.2, 2.6), C.brickY, P.BRICK, F(fx - 2.6, 0, gz, RY));
  // gate body behind the screen + back of the niche
  sb.box(-11.6, y0, gz, 5.0, 13.2, 16, C.brickM, P.BRICK);
  // white plaster trims: arch frame, alfiz (rectangular frame), top band; green tile line
  sb.add(archFrame(3.0, 7.2, 0.38, 0.1), C.plaster, P.PLASTER, F(fx, 0, gz, RY));
  for (const s of [-1, 1]) sb.box(fx + 0.05, y0, gz + s * 4.15, 0.12, 12.5, 0.38, C.plaster, P.PLASTER);
  sb.box(fx + 0.05, y0 + 12.15, gz, 0.12, 0.38, 8.68, C.plaster, P.PLASTER);
  sb.box(fx + 0.06, y0 + 13.35, gz, 0.14, 0.32, 16.1, C.green, P.TILE);
  sb.box(fx - 1.3, y0 + 13.95, gz, 2.7, 0.12, 16.1, C.plaster, P.PLASTER);
  // merlons along the top
  for (let i = 0; i < 17; i++) sb.box(fx - 0.3, y0 + 14.0, gz - 7.6 + i * 0.95, 0.45, 0.55, 0.45, C.brickY, P.BRICK);
  // blind niches on the side piers (white frame + shadowed inner panel)
  for (const s of [-1, 1]) for (const u of [5.3, 7.0]) for (const [v, hs, a] of [[0.9, 2.0, 0.62], [4.6, 1.7, 0.62], [8.6, 1.5, 0.62]]) {
    sb.add(archPanel(a, hs, 0.06), C.plaster, P.PLASTER, F(fx, v, gz + s * u, RY));
    sb.add(archPanel(a - 0.14, hs - 0.1, 0.09), '#9C7A3E', P.BRICK, F(fx, v + 0.02, gz + s * u, RY));
  }
  // the niche back: green double door with a small pointed top, lattice window above, hanging lamp (night)
  const nx = fx - 2.58;
  sb.box(nx + 0.05, y0, gz, 0.12, 3.6, 2.6, C.plaster, P.PLASTER);
  sb.box(nx + 0.12, y0, gz, 0.1, 3.3, 2.2, C.green, P.WOOD);
  sb.add(archPanel(1.1, 0.0, 0.1, 1.3), C.green, P.WOOD, F(nx + 0.1, 3.3, gz, RY));
  for (const s of [-1, 1]) for (let r = 0; r < 4; r++) sb.box(nx + 0.2, y0 + 0.45 + r * 0.72, gz + s * 0.55, 0.05, 0.5, 0.75, '#25694A', P.WOOD);
  sb.box(nx + 0.12, y0 + 5.4, gz, 0.1, 1.9, 2.4, C.woodD, P.WOOD);
  for (let i = 0; i < 5; i++) sb.box(nx + 0.18, y0 + 5.45 + i * 0.42, gz, 0.04, 0.06, 2.3, C.plaster, P.PLASTER);
  for (let i = 0; i < 6; i++) sb.box(nx + 0.18, y0 + 5.45, gz - 1.05 + i * 0.42, 0.04, 1.85, 0.06, C.plaster, P.PLASTER);
  nb.add(G.sph(0.22, 8), '#ffd9a0', 0, TM(nx + 1.0, y0 + 4.9, gz));
  sb.add(G.cyl(0.01, 0.01, 2.0, 3), C.woodD, P.NONE, TM(nx + 1.0, y0 + 6.1, gz));
  // minarets at both ends (unequal: south 18 m, north 16.5 m)
  for (const [z, h] of [[gz + 9.1, 18], [gz - 9.1, 16.5]]) minaret(sb, nb, fx - 1.4, y0, z, h);
  // dome behind the gate
  sb.box(-16.5, y0, gz, 6.2, 10.2, 6.2, C.brickM, P.BRICK);
  sb.add(G.cyl(3.0, 3.0, 1.5, 20), C.plaster, P.PLASTER, TM(-16.5, y0 + 10.95, gz));
  sb.add(G.lathe([[3.15, 0], [3.1, 0.9], [2.75, 2.0], [2.0, 2.95], [1.0, 3.55], [0.12, 3.85], [0, 3.86]], 20), C.green, P.TILE, TM(-16.5, y0 + 11.7, gz));
  finial(sb, -16.5, y0 + 15.5, gz, 1.5, PI / 2);
  // compound walls (gate building + minarets close the east side)
  const wall = (x, z, w, d) => { sb.box(x, y0 - 0.4, z, w, 3.8, d, C.brickM, P.BRICK); sb.box(x, y0 + 3.4, z, w + 0.12, 0.18, d + 0.12, C.plaster, P.PLASTER); };
  wall(-24.5, -40.5, 33.5, 0.5); wall(-24.5, -11.5, 33.5, 0.5); wall(-41.2, -26, 0.5, 29.5);
  wall(-8.0, -38.2, 0.5, 4.6); wall(-8.0, -13.8, 0.5, 4.6);
  // prayer hall at the west end: closed back block, wooden colonnade porch facing east (no interior)
  sb.box(-39.2, y0, -26, 4.2, 6.6, 24, C.plaster, P.PLASTER);
  sb.box(-36.0, y0, -26, 8.6, 0.45, 24.4, C.brickM, P.BRICK);
  sb.box(-34.5, y0 + 5.7, -26, 5.6, 0.4, 24.6, C.roofMud, P.ADOBE);
  sb.box(-32.0, y0 + 5.25, -26, 0.35, 0.45, 24.6, C.teal, P.WOOD);
  sb.box(-32.0, y0 + 6.1, -26, 0.2, 0.35, 24.6, C.plaster, P.PLASTER);
  for (let i = 0; i < 11; i++) {
    const z = -37 + i * 2.2;
    sb.add(G.cyl(0.13, 0.15, 4.8, 8), C.teal, P.WOOD, TM(-32.0, y0 + 0.45 + 2.4, z));
    sb.box(-32.0, y0 + 4.9, z, 0.42, 0.35, 0.42, C.gold, P.WOOD);
    sb.box(-32.0, y0 + 0.45, z, 0.38, 0.25, 0.38, C.plaster, P.PLASTER);
  }
  for (let i = 0; i < 5; i++) { const z = -34 + i * 4; sb.box(-37.05, y0 + 0.45, z, 0.1, 2.6, 1.3, C.woodD, P.WOOD); sb.box(-37.0, y0 + 0.5, z, 0.06, 2.4, 0.06, C.gold, P.WOOD); }
  for (let i = 0; i < 6; i++) sb.box(-37.05, y0 + 3.6, -36 + i * 4, 0.08, 1.1, 1.0, C.green, P.TILE);
  // courtyard path (brick pavers) from the gate to the porch, low tree-pit curbs
  sb.box(-21.5, y0 - 0.02, gz, 21, 0.08, 3.0, '#D8C39A', P.BRICK);
  // bench in the courtyard shade (two elders sit here)
  sb.box(-23, y0, -17.6, 2.4, 0.46, 0.55, C.wood, P.WOOD);
  return { y0, gz };
}

function minaret(sb, nb, x, y0, z, h) {
  sb.box(x, y0, z, 2.6, 2.4, 2.6, C.brickM, P.BRICK);
  sb.box(x, y0 + 2.4, z, 2.75, 0.25, 2.75, C.plaster, P.PLASTER);
  const sh = h - 5.2;
  sb.add(G.lathe([[1.05, 0], [0.98, sh * 0.5], [0.86, sh]], 14), C.brickY, P.BRICK, TM(x, y0 + 2.6, z));
  for (const f of [0.28, 0.55, 0.82]) sb.add(G.cyl(1.07 - 0.2 * f, 1.07 - 0.2 * f, 0.28, 14), C.plaster, P.PLASTER, TM(x, y0 + 2.6 + sh * f, z));
  const yb = y0 + 2.6 + sh;
  sb.add(G.cyl(1.25, 0.95, 0.35, 14), C.plaster, P.PLASTER, TM(x, yb + 0.15, z));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; sb.add(G.cyl(0.07, 0.07, 1.4, 5), C.plaster, P.PLASTER, TM(x + Math.cos(a) * 0.72, yb + 1.0, z + Math.sin(a) * 0.72)); }
  nb.add(G.cyl(0.42, 0.42, 1.1, 8), '#ffd9a0', 0, TM(x, yb + 0.9, z));
  sb.add(G.cyl(0.98, 0.98, 0.18, 14), C.green, P.TILE, TM(x, yb + 1.78, z));
  sb.add(G.lathe([[0.9, 0], [0.85, 0.4], [0.55, 0.85], [0.15, 1.15], [0, 1.18]], 14), C.green, P.TILE, TM(x, yb + 1.86, z));
  finial(sb, x, yb + 2.95, z, 1.0, PI / 2);
}

// ---------------------------------------------------------------- 阿以旺 house (home landmark) + east trellis yard
export function ayiwang(sb, nb, vb, hl) {
  const x0 = 31, x1 = 45, z0 = -11, z1 = 3, cx = 38, cz = -4, y0 = hl(40, -4), H = 3.3, T = 0.45;
  const w = x1 - x0, d = z1 - z0;
  sb.box(cx, y0 - 0.3, z1 - T / 2, w, H + 0.3, T, C.adobe, P.ADOBE);
  sb.box(cx, y0 - 0.3, z0 + T / 2, w, H + 0.3, T, C.adobe, P.ADOBE);
  sb.box(x0 + T / 2, y0 - 0.3, cz, T, H + 0.3, d, C.adobe, P.ADOBE);
  sb.box(x1 - T / 2, y0 - 0.3, cz, T, H + 0.3, d, C.adobe, P.ADOBE);
  sb.box(cx, y0 + H, cz, w + 0.3, 0.22, d + 0.3, C.roofMud, P.ADOBE);
  const parapet = (x, z, ww, dd, y) => sb.box(x, y, z, ww, 0.38, dd, C.adobeD, P.ADOBE);
  const y1 = y0 + H + 0.22;
  parapet(cx, z1 + 0.05, w + 0.3, 0.25, y1); parapet(cx, z0 - 0.05, w + 0.3, 0.25, y1); parapet(x0 - 0.05, cz, 0.25, d + 0.3, y1); parapet(x1 + 0.05, cz, 0.25, d + 0.3, y1);
  // raised central hall (阿以旺) with a clerestory ring of small wooden windows
  const hw = 6.4, yc = y1, hh = 1.25;
  for (const s of [-1, 1]) {
    sb.box(cx, yc, cz + s * (hw / 2 - 0.15), hw, hh, 0.3, C.adobeL, P.ADOBE);
    sb.box(cx + s * (hw / 2 - 0.15), yc, cz, 0.3, hh, hw, C.adobeL, P.ADOBE);
    for (let i = -1; i <= 1; i++) {
      const o = i * 1.75;
      sb.box(cx + o, yc + 0.22, cz + s * (hw / 2 + 0.02), 1.05, 0.78, 0.08, C.teal, P.WOOD);
      sb.box(cx + s * (hw / 2 + 0.02), yc + 0.22, cz + o, 0.08, 0.78, 1.05, C.teal, P.WOOD);
      nb.add(G.box(0.8, 0.56, 0.04), C.pane, 0, TM(cx + o, yc + 0.6, cz + s * (hw / 2 + 0.07)));
      nb.add(G.box(0.04, 0.56, 0.8), C.pane, 0, TM(cx + s * (hw / 2 + 0.07), yc + 0.6, cz + o));
      for (const k of [-0.2, 0.2]) {
        sb.box(cx + o + k, yc + 0.32, cz + s * (hw / 2 + 0.1), 0.04, 0.56, 0.03, C.woodD, P.WOOD);
        sb.box(cx + s * (hw / 2 + 0.1), yc + 0.32, cz + o + k, 0.03, 0.56, 0.04, C.woodD, P.WOOD);
      }
    }
  }
  sb.box(cx, yc + hh, cz, hw + 0.5, 0.22, hw + 0.5, C.roofMud, P.ADOBE);
  for (const s of [-1, 1]) { sb.box(cx, yc + hh + 0.22, cz + s * (hw / 2 + 0.15), hw + 0.5, 0.3, 0.2, C.adobeD, P.ADOBE); sb.box(cx + s * (hw / 2 + 0.15), yc + hh + 0.22, cz, 0.2, 0.3, hw + 0.5, C.adobeD, P.ADOBE); }
  // roof-beam ends (vigas) on the south and east fronts
  for (let x = x0 + 0.6; x < x1; x += 0.85) sb.box(x, y0 + H - 0.2, z1 + 0.12, 0.13, 0.13, 0.4, C.woodD, P.WOOD);
  for (let z = z0 + 0.6; z < z1; z += 0.85) sb.box(x1 + 0.12, y0 + H - 0.2, z, 0.4, 0.13, 0.13, C.woodD, P.WOOD);
  // carved double door (ochre) with geometric panels, frame and a small canopy
  const dx = 38, dz = z1 + 0.02;
  sb.box(dx, y0, dz, 1.9, 2.7, 0.12, C.woodD, P.WOOD);
  for (const s of [-1, 1]) {
    sb.box(dx + s * 0.39, y0 + 0.05, dz + 0.06, 0.74, 2.4, 0.06, C.ochreDoor, P.WOOD);
    for (let r = 0; r < 3; r++) {
      sb.box(dx + s * 0.39, y0 + 0.3 + r * 0.72, dz + 0.1, 0.5, 0.52, 0.04, '#B47A28', P.WOOD);
      sb.add(G.box(0.22, 0.22, 0.04), '#E0A848', P.WOOD, TM(dx + s * 0.39, y0 + 0.56 + r * 0.72, dz + 0.13, 0, 0, PI / 4));
    }
  }
  sb.box(dx, y0 + 2.75, dz + 0.3, 2.3, 0.12, 0.7, C.woodD, P.WOOD);
  sb.box(dx, y0 - 0.15, dz + 0.45, 2.0, 0.18, 0.7, C.adobeD, P.ADOBE);
  // two small outer windows with blue carved shutters (few windows on outer walls)
  for (const x of [34, 42.2]) {
    nb.add(G.box(0.62, 0.72, 0.04), C.pane, 0, TM(x, y0 + 1.75, z1 + 0.02));
    sb.box(x, y0 + 1.33, z1 + 0.05, 0.86, 0.1, 0.1, C.woodD, P.WOOD);
    sb.box(x, y0 + 2.15, z1 + 0.05, 0.86, 0.1, 0.1, C.woodD, P.WOOD);
    for (const s of [-1, 1]) { sb.box(x + s * 0.58, y0 + 1.38, z1 + 0.08, 0.32, 0.78, 0.05, C.blue, P.WOOD); sb.box(x + s * 0.58, y0 + 1.55, z1 + 0.12, 0.2, 0.42, 0.03, '#4C7CC0', P.WOOD); }
  }
  // roof life: clay jar, a rolled carpet, a ladder against the east wall
  sb.add(G.lathe([[0, 0], [0.22, 0.02], [0.3, 0.3], [0.22, 0.6], [0.14, 0.66], [0.16, 0.72]], 10), '#A0522D', P.NONE, TM(33, y1, -9.5));
  sb.add(G.cyl(0.16, 0.16, 1.6, 8), C.carpet, P.CARPET, TM(43.5, y1 + 0.16, -9.6, 0, 0, PI / 2));
  for (const s of [-1, 1]) sb.add(G.rod([x1 + 0.9, y0, -1 + s * 0.25], [x1 + 0.2, y0 + H + 0.8, -1 + s * 0.25], 0.04, 0.04, 4), C.wood, P.WOOD);
  for (let i = 1; i < 8; i++) { const k = i / 8; sb.add(G.box(0.05, 0.05, 0.55), C.wood, P.WOOD, TM(x1 + 0.9 - 0.7 * k, y0 + (H + 0.8) * k, -1)); }
  // trellis yard on the east (葡萄架): posts, beams, supa platform with carpet + bolsters, clay pots
  const tx0 = x1 + 0.6, tx1 = 50.6, th = 2.7;
  for (let x = tx0; x <= tx1 + 0.01; x += (tx1 - tx0) / 2) for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 4) sb.add(G.cyl(0.07, 0.08, th, 6), C.wood, P.WOOD, TM(x, y0 + th / 2, z));
  for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 4) sb.add(G.box(tx1 - tx0 + 0.3, 0.09, 0.09), C.woodD, P.WOOD, TM((tx0 + tx1) / 2, y0 + th, z));
  for (let x = tx0; x <= tx1 + 0.01; x += (tx1 - tx0) / 6) sb.add(G.box(0.06, 0.06, z1 - z0 + 0.3), C.woodD, P.WOOD, TM(x, y0 + th + 0.08, (z0 + z1) / 2));
  sb.box(48.1, y0, -6.5, 3.6, 0.45, 3.4, C.adobeD, P.ADOBE);
  sb.box(48.1, y0 + 0.45, -6.5, 3.5, 0.06, 3.3, C.carpet, P.CARPET);
  for (const [x, z, r] of [[49.6, -6.5, 0], [48.1, -8.05, PI / 2]]) sb.add(G.cyl(0.16, 0.16, 1.6, 8), r ? C.teal : C.red, P.CARPET, TM(x, y0 + 0.66, z, 0, r, PI / 2));
  for (let i = 0; i < 4; i++) sb.add(G.lathe([[0, 0], [0.16, 0.02], [0.22, 0.2], [0.15, 0.42], [0.17, 0.46]], 9), '#A0522D', P.NONE, TM(x1 + 0.35, y0, -10 + i * 0.7 + (i > 1 ? 7 : 0)));
  vineCanopy(vb, tx0 - 0.2, tx1 + 0.3, z0 - 0.3, z1 + 0.3, y0 + th + 0.1, 33);
  return { y0, cx: 40.5, cz: -4 };
}

// grape-vine leaf atlas (alpha-cut): [0, .5] leaf cluster · [.5, 1] leaves + a hanging bunch · top-right corner solid white
export const LEAF = [0.0, 0.0, 0.5, 1.0], GRAPE = [0.5, 0.0, 0.97, 1.0], SOLID = [0.978, 0.955, 0.995, 0.99];
let _vineTex = null;
export function vineTexture() {
  if (_vineTex) return _vineTex;
  _vineTex = canvasTex(256, 128, (g) => {
    const R = rnd(77), greens = ['#4F7F2A', '#5E8F33', '#3E6A22', '#6E9A3A', '#456F25'];
    const leaf = (x, y, r, rot, col) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col;
      g.beginPath(); g.arc(0, 0, r * 0.62, 0, Math.PI * 2); g.fill();
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.95; g.beginPath(); g.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.45, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(20,40,10,0.55)'; g.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.95; g.beginPath(); g.moveTo(0, r * 0.3); g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); g.stroke(); }
      g.restore();
    };
    for (let i = 0; i < 26; i++) leaf(14 + R() * 100, 14 + R() * 100, 13 + R() * 9, R() * 6.3, greens[i % 5]);
    // bunch: leaves on top, purple grapes hanging below
    for (let i = 0; i < 7; i++) leaf(140 + R() * 100, 10 + R() * 34, 12 + R() * 7, R() * 6.3, greens[i % 5]);
    for (let row = 0; row < 8; row++) {
      const n = Math.max(1, 6 - Math.floor(row * 0.7)), w = n * 10;
      for (let k = 0; k < n; k++) {
        const x = 190 - w / 2 + k * 10 + (row % 2) * 4 + (R() - 0.5) * 2, y = 48 + row * 9;
        const gr = g.createRadialGradient(x - 2, y - 2, 1, x, y, 6); gr.addColorStop(0, '#9a5a8a'); gr.addColorStop(1, '#4a1f40');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, 5.4, 0, Math.PI * 2); g.fill();
      }
    }
    g.strokeStyle = '#5a4020'; g.lineWidth = 2; g.beginPath(); g.moveTo(190, 30); g.lineTo(190, 48); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(248, 0, 8, 8);
  });
  return _vineTex;
}

/** grape canopy over a trellis: overlapping leaf quads + hanging bunches (foliage batch, alpha-cut atlas). */
export function vineCanopy(vb, x0, x1, z0, z1, y, seed = 1) {
  const R = rnd(seed), area = (x1 - x0) * (z1 - z0), n = Math.round(area / 0.55);
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), s = 1.0 + R() * 0.5;
    vb.add(G.plane(s, s), R() < 0.5 ? '#ffffff' : '#d8e6c0', LEAF, TM(x, y + R() * 0.3, z, -PI / 2 + (R() - 0.5) * 0.5, R() * 6.3, (R() - 0.5) * 0.4));
  }
  for (let i = 0; i < n * 0.22; i++) {
    const x = x0 + 0.4 + R() * (x1 - x0 - 0.8), z = z0 + 0.4 + R() * (z1 - z0 - 0.8), ry = R() * 3;
    for (const k of [0, PI / 2]) vb.add(G.plane(0.55, 0.75), R() < 0.7 ? '#ffffff' : '#c9e09a', GRAPE, TM(x, y - 0.32, z, 0, ry + k, 0));
  }
}

// ---------------------------------------------------------------- simple flat-roof adobe houses (town fabric)
export function townHouse(sb, nb, hl, [x, z, w, d, h, ry = 0, two = false], R) {
  const y0 = Math.min(hl(x - w / 2, z - d / 2), hl(x + w / 2, z + d / 2), hl(x, z));
  const M = TM(x, y0, z, 0, ry, 0);
  sb.frame(M); nb.frame(M);
  const col = [C.adobe, C.adobeL, '#C49A72', '#CDA982', '#D2A070', '#BE9068'][Math.floor(R() * 6)];   // sun-baked earth, warmer spread
  sb.box(0, -0.4, 0, w, h + 0.4, d, col, P.ADOBE);
  sb.box(0, -0.4, 0, w + 0.05, 1.0, d + 0.05, C.adobeD, P.ADOBE);   // darker splash plinth: grounds the walls (cheap fake AO)
  sb.box(0, h, 0, w + 0.25, 0.2, d + 0.25, C.roofMud, P.ADOBE);
  for (const s of [-1, 1]) { sb.box(0, h + 0.2, s * (d / 2 + 0.05), w + 0.25, 0.32, 0.2, C.adobeD, P.ADOBE); sb.box(s * (w / 2 + 0.05), h + 0.2, 0, 0.2, 0.32, d + 0.25, C.adobeD, P.ADOBE); }
  for (let xx = -w / 2 + 0.5; xx < w / 2; xx += 0.9) sb.box(xx, h - 0.22, d / 2 + 0.15, 0.12, 0.12, 0.35, C.woodD, P.WOOD);
  // door (+z face) and one or two small windows
  const dc = [C.ochreDoor, C.blue, C.teal, C.green][Math.floor(R() * 4)];
  const dx = (R() - 0.5) * (w - 2.5);
  sb.box(dx, 0, d / 2 + 0.03, 1.2, 2.2, 0.1, C.woodD, P.WOOD);
  sb.box(dx, 0.04, d / 2 + 0.08, 1.0, 2.05, 0.06, dc, P.WOOD);
  for (const wx of [dx + 2.0, dx - 2.0]) if (Math.abs(wx) < w / 2 - 0.6 && R() < 0.8) {
    nb.add(G.box(0.55, 0.6, 0.04), C.pane, 0, TM(wx, 1.65, d / 2 + 0.03));
    sb.box(wx, 1.28, d / 2 + 0.06, 0.75, 0.08, 0.08, C.woodD, P.WOOD);
  }
  if (two) { // upper storey set back with a carved wooden balcony (Kashgar old-town look)
    sb.box(-w * 0.15, h + 0.2, -d * 0.12, w * 0.6, 2.8, d * 0.7, col, P.ADOBE);
    sb.box(-w * 0.15, h + 3.0, -d * 0.12, w * 0.6 + 0.25, 0.2, d * 0.7 + 0.25, C.roofMud, P.ADOBE);
    const bz = -d * 0.12 + d * 0.35;
    sb.box(-w * 0.15, h + 0.2, bz + 0.6, w * 0.6, 0.12, 1.2, C.wood, P.WOOD);
    for (let i = 0; i <= 6; i++) sb.box(-w * 0.15 - w * 0.3 + i * w * 0.1, h + 0.32, bz + 1.15, 0.08, 0.9, 0.08, C.teal, P.WOOD);
    sb.box(-w * 0.15, h + 1.2, bz + 1.15, w * 0.6, 0.08, 0.1, C.teal, P.WOOD);
    nb.add(G.box(0.9, 1.0, 0.04), C.pane, 0, TM(-w * 0.15, h + 1.6, bz + 0.03));
  }
  sb.frame(null); nb.frame(null);
}

// ---------------------------------------------------------------- bazaar stall (local: origin front-centre, +z = towards the road)
export function stall(sb, nb, M, kind, R, opt = {}) {
  sb.frame(M); nb.frame(M);
  const wood = C.wood;
  for (const s of [-1, 1]) { sb.add(G.cyl(0.06, 0.07, 2.55, 6), wood, P.WOOD, TM(s * 1.45, 1.27, 0.35)); sb.add(G.cyl(0.06, 0.07, 2.2, 6), wood, P.WOOD, TM(s * 1.45, 1.1, -2.0)); }
  sb.add(G.box(3.3, 0.05, 2.9), opt.awning || ['#C8102E', '#1F8A8A', '#E8B90C', '#7A1F2B'][Math.floor(R() * 4)], P.IKAT, TM(0, 2.42, -0.75, 0.13, 0, 0));
  sb.add(G.box(3.3, 0.34, 0.03), C.gold, P.IKAT, TM(0, 2.1, 0.68, 0.0, 0, 0));
  sb.box(0, 0, 0.0, 2.8, 0.82, 0.75, C.woodD, P.WOOD);
  sb.box(0, 0.08, 0.39, 2.7, 0.7, 0.03, C.carpet, P.CARPET);
  sb.box(0, 0, -2.08, 2.95, 2.0, 0.06, opt.back || '#E3D3B5', opt.back ? P.CARPET : P.PLASTER);
  nb.add(G.sph(0.12, 6), '#ffcf8a', 0, TM(0.9, 2.05, -0.2));
  const top = 0.82;
  if (kind === 'fruit') {
    for (const [cx, col] of [[-0.75, C.pom], [0.0, C.grapeP], [0.75, C.grapeG]]) {
      sb.box(cx, top, 0, 0.66, 0.06, 0.6, '#B08A4E', P.WOOD);
      for (let i = 0; i < 9; i++) {
        const lx = cx + ((i % 3) - 1) * 0.18, lz = (Math.floor(i / 3) - 1) * 0.16;
        if (col === C.pom) sb.add(G.sph(0.085, 6), col, 0, TM(lx, top + 0.14, lz));
        else sb.add(G.cone(0.08, 0.2, 5), col, 0, TM(lx, top + 0.16, lz, PI, 0, 0));
      }
      if (col === C.pom) for (let i = 0; i < 4; i++) sb.add(G.sph(0.085, 6), col, 0, TM(cx + (i % 2 - 0.5) * 0.18, top + 0.28, (Math.floor(i / 2) - 0.5) * 0.16));
    }
  } else if (kind === 'melon') {
    for (let i = 0; i < 7; i++) sb.add(G.sph(0.2, 8), i % 3 ? C.melon : '#8FA24A', 0, TM(-1.05 + i * 0.35, top + 0.17, (R() - 0.5) * 0.2, 0, R() * 3, 0, 1.25, 0.8, 0.8));
    for (let i = 0; i < 6; i++) sb.add(G.sph(0.22, 8), i % 2 ? C.melon : '#A9B25A', 0, TM(-1.2 + i * 0.48, 0.18, 0.95 + (R() - 0.5) * 0.3, 0, R() * 3, 0, 1.3, 0.8, 0.85));
  } else if (kind === 'naan') {
    for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) { const x = -1.0 + k * 0.66, y = top + 0.02 + i * 0.045; sb.add(G.cyl(0.21, 0.23, 0.04, 12), C.naan, 0, TM(x, y + 0.02, 0)); sb.add(G.cyl(0.13, 0.13, 0.012, 10), C.naanC, 0, TM(x, y + 0.045, 0)); }
  } else if (kind === 'carpet') {
    for (const [x, col] of [[-0.95, C.carpet], [0, '#7A1F2B'], [0.95, '#1F3F6A']]) sb.add(G.box(0.85, 1.6, 0.03), col, P.CARPET, TM(x, 1.15, -2.0));
    for (let i = 0; i < 3; i++) sb.add(G.cyl(0.13, 0.13, 2.4, 8), [C.carpet, '#8A2430', '#2D4E7A'][i], P.CARPET, TM(0, top + 0.13 + i * 0.22, -0.15 + (i === 1 ? 0.13 : 0), 0, 0, PI / 2));
  } else if (kind === 'copper') {
    for (let i = 0; i < 6; i++) sb.add(G.lathe([[0, 0], [0.14, 0.01], [0.2, 0.14], [0.12, 0.3], [0.06, 0.36], [0.1, 0.42]], 9), C.copper, P.GOLD, TM(-1.1 + i * 0.44, top, 0, 0, 0, 0, 0.9 + R() * 0.4));
    for (let i = 0; i < 5; i++) sb.add(G.cyl(0.2, 0.14, 0.12, 10), C.copper, P.GOLD, TM(-1.0 + i * 0.5, 1.6, -1.98, PI / 2, 0, 0));
  }
  // a fuller fruit market: two crates heaped with produce in front of the counter (≈ 40 tris each, merged into the town batch)
  if (kind !== 'carpet' && kind !== 'copper') for (const sx of [-1, 1]) {
    const heap = [C.pom, '#E8963A', C.grapeG, '#7A2E4A', C.melon][Math.floor(R() * 5)];
    sb.box(sx * 0.95, 0, 0.72, 0.52, 0.28, 0.4, '#9a7444', P.WOOD);
    sb.add(G.sph(0.24, 6, 0, Math.PI * 2, 0, Math.PI / 2), heap, 0, TM(sx * 0.95, 0.27, 0.72, 0, R() * 3, 0, 1, 0.55, 0.78));
  }
  sb.frame(null); nb.frame(null);
}

/** clothing stall (compare 'clothing' target): etles silk bolts hanging, doppa caps on the counter, a chapan on a rail. */
export function clothingStall(sb, nb, R) {
  stall(sb, nb, null, 'none', R, { awning: '#1F8A8A', back: '#7A1F2B' });
  const cols = ['#C8102E', '#E8B90C', '#1B7F5B', '#1F1F1F', '#C8102E', '#2D5FA3'];
  for (let i = 0; i < 6; i++) sb.add(G.box(0.4, 1.55, 0.02), cols[i], P.IKAT, TM(-1.15 + i * 0.46, 1.25, -1.7 + (i % 2) * 0.1));
  sb.add(G.cyl(0.025, 0.025, 2.9, 5), C.woodD, P.WOOD, TM(0, 2.05, -1.65, 0, 0, PI / 2));
  for (let i = 0; i < 8; i++) {
    const x = -1.05 + (i % 4) * 0.7, z = i < 4 ? 0.12 : -0.18, y = 0.82 + (i < 4 ? 0 : 0.12);
    const col = [C.doppa, '#141414', '#3A1420', C.doppa][i % 4];
    sb.add(G.cyl(0.11, 0.115, 0.08, 4), col, 0, TM(x, y + 0.04, z, 0, PI / 4, 0));
    sb.add(G.sph(0.105, 6), col, 0, TM(x, y + 0.08, z, 0, PI / 4, 0, 1, 0.45, 1));
    for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; sb.add(G.box(0.035, 0.035, 0.01), '#F2EEE4', 0, TM(x + Math.sin(a) * 0.075, y + 0.045, z + Math.cos(a) * 0.075, 0, a, 0)); }
  }
  // chapan on a side rail (dark with fine stripes)
  sb.add(G.cyl(0.25, 0.42, 1.25, 8), '#1d2333', P.NONE, TM(1.85, 1.15, -1.0));
  sb.add(G.box(0.95, 0.08, 0.08), C.woodD, P.WOOD, TM(1.85, 1.82, -1.0));
  sb.add(G.cyl(0.05, 0.05, 1.85, 5), C.wood, P.WOOD, TM(1.85, 0.92, -1.0));
}

// ---------------------------------------------------------------- tonur (馕坑) with naan stacks (compare 'food' target)
export function tonur(sb, nb) {
  sb.cyl(0, 0, 0, 1.05, 1.18, 0.5, 14, C.adobeD, P.ADOBE);
  sb.add(G.lathe([[0.74, 0], [0.76, 0.22], [0.66, 0.55], [0.45, 0.82], [0.27, 0.93], [0.24, 0.9], [0.2, 0.7]], 16), '#D4B088', P.ADOBE, TM(0, 0.5, 0));
  sb.add(G.cyl(0.22, 0.22, 0.02, 12), '#2a1a10', 0, TM(0, 1.38, 0));
  nb.add(G.cyl(0.17, 0.17, 0.02, 10), '#ff8a3a', 0, TM(0, 1.39, 0));
  sb.add(G.torus(0.25, 0.04, 5, 14), '#B9936B', P.ADOBE, TM(0, 1.43, 0, PI / 2, 0, 0));
  // low table with stacked naan + a tray, a basket of naan, a water jug
  sb.box(1.55, 0, 0.35, 1.25, 0.68, 0.72, C.wood, P.WOOD);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) {
    const x = 1.25 + s * 0.6, y = 0.7 + i * 0.045;
    sb.add(G.cyl(0.2, 0.22, 0.04, 12), C.naan, 0, TM(x, y + 0.02, 0.35)); sb.add(G.cyl(0.12, 0.12, 0.012, 10), C.naanC, 0, TM(x, y + 0.045, 0.35));
  }
  sb.add(G.cyl(0.32, 0.25, 0.25, 10, true), '#B08A4E', P.WOOD, TM(-1.2, 0.13, 0.9));
  for (let i = 0; i < 3; i++) sb.add(G.cyl(0.2, 0.22, 0.04, 12), C.naan, 0, TM(-1.2, 0.2 + i * 0.05, 0.9, 0.2, 0, 0.1));
  sb.add(G.lathe([[0, 0], [0.12, 0.01], [0.16, 0.18], [0.08, 0.38], [0.05, 0.42], [0.07, 0.46]], 9), C.copper, P.GOLD, TM(-0.9, 0, -0.9));
}

// ---------------------------------------------------------------- 达瓦孜 rig (compare 'sport' target)
export function dawaz(sb, hl, base, foot) {
  const [px, pz] = base, [fx, fz] = foot, y0 = hl(px, pz), H = 14;
  // main pole: three joined trunks with lashed collars and red bands
  sb.add(G.rod([px, y0 - 0.5, pz], [px, y0 + 5.2, pz], 0.24, 0.2, 8), C.woodD, P.WOOD);
  sb.add(G.rod([px, y0 + 4.6, pz], [px, y0 + 10, pz], 0.19, 0.15, 8), C.woodD, P.WOOD);
  sb.add(G.rod([px, y0 + 9.4, pz], [px, y0 + H + 0.6, pz], 0.14, 0.1, 8), C.woodD, P.WOOD);
  for (const y of [4.9, 9.7]) { sb.add(G.cyl(0.26, 0.26, 0.6, 8), C.red, P.NONE, TM(px, y0 + y, pz)); sb.add(G.cyl(0.27, 0.27, 0.08, 8), C.gold, P.NONE, TM(px, y0 + y + 0.32, pz)); }
  sb.add(G.cyl(0.55, 0.55, 0.12, 10), C.wood, P.WOOD, TM(px, y0 + H, pz));
  sb.add(G.cone(0.2, 0.6, 8), C.gold, P.GOLD, TM(px, y0 + H + 0.9, pz));
  // main rope from the gate foot up to the top
  const top = [px, y0 + H - 0.1, pz], gy = hl(fx, fz), bot = [fx, gy + 0.4, fz];
  sb.rod(bot, top, 0.035, '#6b5a3e', P.NONE, 5);
  // pairs of crossed sub-poles holding the rope
  const dx = top[0] - bot[0], dz = top[2] - bot[2], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
  for (const u of [0.3, 0.58, 0.82]) {
    const x = bot[0] + dx * u, z = bot[2] + dz * u, y = bot[1] + (top[1] - bot[1]) * u, g = hl(x, z);
    for (const s of [-1, 1]) sb.rod([x + nx * s * 1.4, g - 0.3, z + nz * s * 1.4], [x - nx * s * 0.15, y + 0.25, z - nz * s * 0.15], 0.07, C.wood, P.WOOD, 5);
  }
  // guy ropes + stakes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.4, gx = px + Math.cos(a) * 9, gz = pz + Math.sin(a) * 9, g = hl(gx, gz);
    sb.rod([gx, g, gz], [px, y0 + H - 0.6, pz], 0.018, '#7d6b4e', P.NONE, 3);
    sb.add(G.cyl(0.06, 0.06, 0.6, 4), C.woodD, P.WOOD, TM(gx, g + 0.2, gz));
  }
  // decorated gate (牌楼) straddling the rope foot
  const gr = Math.atan2(nx, nz), M = TM(fx - dx / L * 1.2, gy, fz - dz / L * 1.2, 0, gr, 0);
  sb.frame(M);
  for (const s of [-1, 1]) { sb.add(G.cyl(0.13, 0.15, 4.2, 8), C.red, P.NONE, TM(0, 2.1, s * 1.7)); sb.add(G.cyl(0.18, 0.18, 0.3, 8), C.gold, P.NONE, TM(0, 0.15, s * 1.7)); }
  sb.add(G.box(0.35, 0.5, 4.3), C.teal, P.WOOD, TM(0, 4.05, 0));
  sb.add(G.box(0.4, 0.14, 4.6), C.gold, P.WOOD, TM(0, 4.35, 0));
  sb.add(G.box(0.06, 0.9, 3.2), C.red, P.IKAT, TM(0, 3.4, 0));
  sb.frame(null);
  return { top, bot, gateM: M };
}

// ---------------------------------------------------------------- 晾房 raisin-drying house (open brick lattice walls)
export function liangfang(sb, hl, x, z, w, d, h, ry) {
  const y0 = Math.min(hl(x, z), hl(x + w / 2, z), hl(x - w / 2, z)) - 0.1;
  sb.frame(TM(x, y0, z, 0, ry, 0));
  const col = '#B98A5C';
  sb.box(0, -0.8, 0, w, 1.4, d, C.adobeD, P.ADOBE);
  for (const s of [-1, 1]) { sb.box(0, 0.6, s * (d / 2 - 0.15), w - 0.9, h - 1.0, 0.3, col, P.LATTICE); sb.box(s * (w / 2 - 0.15), 0.6, 0, 0.3, h - 1.0, d - 0.9, col, P.LATTICE); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) sb.box(sx * (w / 2 - 0.3), 0.6, sz * (d / 2 - 0.3), 0.62, h - 0.6, 0.62, '#A87C50', P.BRICK);
  sb.box(0, h - 0.4, 0, w + 0.1, 0.45, d + 0.1, '#A87C50', P.BRICK);
  sb.box(0, h + 0.05, 0, w + 0.2, 0.14, d + 0.2, C.roofMud, P.ADOBE);
  for (let i = -2; i <= 2; i++) sb.box(i * w / 6, 1.2, 0, 0.12, 0.9, d - 1.2, '#7D8A3A', P.NONE);
  for (let i = -2; i <= 2; i++) sb.box(i * w / 6, 2.4, 0, 0.12, 0.9, d - 1.2, '#8E8A3E', P.NONE);
  sb.frame(null);
}

// ---------------------------------------------------------------- 坎儿井 well-head mounds
export function karez(sb, hl, a, b, n) {
  const R = rnd(91);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, y = hl(x, z), s = 0.85 + R() * 0.35;
    sb.add(G.lathe([[1.9, -0.35], [1.4, 0.05], [0.95, 0.38], [0.55, 0.55], [0.34, 0.56], [0.3, 0.5]], 12), '#CDAE7E', P.ADOBE, TM(x, y, z, 0, R() * 3, 0, s, s, s));
    sb.add(G.cyl(0.3, 0.3, 0.02, 10), '#2a2018', 0, TM(x, y + 0.5 * s, z));
    if (i === n - 1) { // a wooden windlass on the nearest shaft
      for (const t of [-1, 1]) sb.add(G.cyl(0.05, 0.05, 1.3, 5), C.woodD, P.WOOD, TM(x + t * 0.55, y + 0.5 * s + 0.6, z));
      sb.add(G.cyl(0.07, 0.07, 1.25, 6), C.wood, P.WOOD, TM(x, y + 0.5 * s + 1.1, z, 0, 0, PI / 2));
    }
  }
}

// ---------------------------------------------------------------- irrigated vineyard field (rows of low trellised vines)
export function vineField(sb, vb, hl, cx, cz, len, rows, ry, seed) {
  const R = rnd(seed), cr = Math.cos(ry), sr = Math.sin(ry), gap = 2.4;
  for (let r = 0; r < rows; r++) {
    const off = (r - (rows - 1) / 2) * gap;
    for (let k = 0; k < 4; k++) {
      const u = (k - 1.5) * (len / 4);
      const x = cx + cr * u + sr * off, z = cz - sr * u + cr * off, y = hl(x, z);
      const g = new THREE.BoxGeometry(len / 4 + 0.3, 1.2, 0.85, 3, 2, 1), p = g.attributes.position;
      const hh = (a, b, c) => { const v = Math.sin(a * 12.99 + b * 78.23 + c * 37.72 + seed + r * 3.1 + k) * 43758.55; return v - Math.floor(v); };
      for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), q = hh(px, py, pz); p.setXYZ(i, px + (q - 0.5) * 0.25, py + (py > 0 ? (q - 0.3) * 0.35 : 0), pz * (py > 0 ? 1.0 + q * 0.4 : 0.6)); }
      g.computeVertexNormals();
      vb.add(g, R() < 0.5 ? '#ffffff' : '#cfe0b0', LEAF, TM(x, y + 0.75, z, 0, ry, 0));
    }
    for (const e of [-1, 1]) { const u = e * len / 2, x = cx + cr * u + sr * off, z = cz - sr * u + cr * off; sb.add(G.cyl(0.05, 0.06, 1.7, 4), C.woodD, P.WOOD, TM(x, hl(x, z) + 0.75, z)); }
  }
}
