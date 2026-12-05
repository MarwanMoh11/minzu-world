// region-han: geometry builders (atlas, Jiangnan houses, 四合院 halls, arch bridge, pagoda, small props).
// All output is region-local; colours from research/han (world.json home / landscape notes, PALETTE.han).
import * as THREE from 'three';
import { G, TG, TM, mul, canvasTex, rnd, paint } from '../../kit/geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const C = {
  // whiter walls / darker tiles: stronger 粉墙黛瓦 contrast under the golden haze
  wall: '#F5F3EE', tile: '#2F3237', tileHi: '#555a62', wood: '#5A3825', woodL: '#7a5236', lantern: '#C8272D', red: '#A3262A',
  brick: '#7A7D80', sroof: '#4A4D52', stone: '#b9b4aa', stoneD: '#8e8a82', gold: '#D9A441', green: '#2E7D5B', blue: '#2B5C8A',
  paper: '#f4e3be', dark: '#2a221c', jade: '#5F8571',
};

// ---------------------------------------------------------------- atlas (4×4 cells)
const E = 3 / 1024;
const cell = (c, r, cw = 1, rh = 1) => [c / 4 + E, 1 - (r + rh) / 4 + E, (c + cw) / 4 - E, 1 - r / 4 - E];
export const UV = {
  plaster: cell(0, 0, 2, 2), tile: cell(2, 0, 2, 2), lattice: cell(0, 2), plank: cell(1, 2), stone: cell(2, 2), plain: cell(3, 2),
  brick: cell(0, 3, 2, 1), fu: cell(2, 3),
  coupletL: [0.75 + E, E, 0.8125 - E, 0.25 - E], coupletR: [0.8125 + E, E, 0.875 - E, 0.25 - E], banner: [0.875 + E, 0.1875 + E, 1 - E, 0.25 - E],
};
const FONT = '"Noto Serif SC","Songti SC","STSong","SimSun","Noto Sans SC","PingFang SC",serif';

export function atlasTexture(size, decor) {
  return canvasTex(size, size, (g, S) => {
    const k = S / 1024, R = rnd(7);
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x * k, y * k, w * k, h * k); };
    // plaster (0,0)-(512,512): white lime, damp stains rising from the base and streaks under the eaves
    rect(0, 0, 512, 512, '#f3f1ec');
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${120 + R() * 60},${120 + R() * 60},${110 + R() * 50},${0.03 + R() * 0.05})`; g.fillRect(R() * 512 * k, R() * 512 * k, (2 + R() * 10) * k, (2 + R() * 10) * k); }
    for (let x = 0; x < 512; x += 3) {
      const h = 70 + 90 * Math.abs(Math.sin(x * 0.031) * Math.cos(x * 0.013 + 1)) + R() * 30;
      const gr = g.createLinearGradient(0, 512 * k, 0, (512 - h) * k);
      gr.addColorStop(0, 'rgba(78,84,70,0.42)'); gr.addColorStop(0.5, 'rgba(96,100,86,0.16)'); gr.addColorStop(1, 'rgba(110,110,100,0)');
      g.fillStyle = gr; g.fillRect(x * k, (512 - h) * k, 3.2 * k, h * k);
    }
    for (let i = 0; i < 26; i++) {
      const x = R() * 512, l = 40 + R() * 200, w = 2 + R() * 7, gr = g.createLinearGradient(0, 0, 0, l * k);
      gr.addColorStop(0, 'rgba(70,74,66,0.22)'); gr.addColorStop(1, 'rgba(70,74,66,0)');
      g.fillStyle = gr; g.fillRect(x * k, 0, w * k, l * k);
    }
    for (let i = 0; i < 5; i++) { const x = R() * 440, y = 380 + R() * 90; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) rect(x + c * 18 + (r % 2) * 9, y + r * 8, 16, 6, 'rgba(120,122,124,0.55)'); }
    // tiles (512,0)-(1024,512): rows of semicircular tiles; v = 0 (canvas bottom) = eave with drip caps
    rect(512, 0, 512, 512, '#7d8187');
    const cols = 18, cw = 512 / cols;
    for (let c = 0; c < cols; c++) {
      const x0 = 512 + c * cw, gr = g.createLinearGradient(x0 * k, 0, (x0 + cw) * k, 0);
      gr.addColorStop(0, '#55585e'); gr.addColorStop(0.5, '#c3c6cb'); gr.addColorStop(1, '#55585e');
      g.fillStyle = gr; g.fillRect((x0 + cw * 0.12) * k, 0, cw * 0.76 * k, 492 * k);
      for (let y = 0; y < 492; y += 22) rect(x0 + cw * 0.12, y, cw * 0.76, 2, 'rgba(40,42,46,0.35)');
      g.fillStyle = '#4a4d52'; g.beginPath(); g.arc((x0 + cw / 2) * k, 500 * k, cw * 0.42 * k, 0, Math.PI * 2); g.fill();
    }
    // lattice (0,512)-(256,768): paper window behind a dark wooden lattice
    rect(0, 512, 256, 256, '#f2e6c8');
    g.strokeStyle = '#3e2718'; g.lineWidth = 6 * k;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * 32 * k, 512 * k); g.lineTo(i * 32 * k, 768 * k); g.moveTo(0, (512 + i * 32) * k); g.lineTo(256 * k, (512 + i * 32) * k); g.stroke(); }
    g.lineWidth = 16 * k; g.strokeRect(8 * k, 520 * k, 240 * k, 240 * k);
    // planks (256,512)-(512,768)
    for (let i = 0; i < 8; i++) { const v = 150 + R() * 40; rect(256 + i * 32, 512, 32, 256, `rgb(${v},${v * 0.78},${v * 0.6})`); rect(256 + i * 32, 512, 2, 256, 'rgba(30,20,12,0.6)'); }
    for (let i = 0; i < 60; i++) rect(256 + R() * 256, 512 + R() * 256, 1 + R() * 2, 20 + R() * 60, 'rgba(60,40,24,0.18)');
    // stone (512,512)-(768,768)
    stoneDraw(g, 512 * k, 512 * k, 256 * k, R);
    // plain (768,512)-(1024,768)
    rect(768, 512, 256, 256, '#ffffff');
    // grey brick (0,768)-(512,1024)
    rect(0, 768, 512, 256, '#a9aaa8');
    for (let r = 0; r < 16; r++) for (let c = -1; c < 11; c++) { const v = 118 + R() * 30; rect(c * 48 + (r % 2) * 24 + 1, 768 + r * 16 + 1, 46, 14, `rgb(${v},${v + 2},${v + 5})`); }
    // 福 square (512,768)-(768,1024): red paper, character turned 45° (the paper hangs as a diamond)
    rect(512, 768, 256, 256, '#c8272d'); rect(524, 780, 232, 232, '#b8202a');
    g.save(); g.translate(640 * k, 896 * k); g.rotate(Math.PI / 4);
    g.fillStyle = '#1d1210'; g.font = `bold ${150 * k}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(decor.fu, 0, 6 * k); g.restore();
    // couplets (768,768)-(1024,1024): two vertical lines + the horizontal banner
    rect(768, 768, 256, 256, '#c8272d');
    g.fillStyle = '#1d1210'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${50 * k}px ${FONT}`;
    for (let l = 0; l < 2; l++) [...decor.couplet[l]].slice(0, 4).forEach((ch, i) => g.fillText(ch, (800 + l * 64) * k, (800 + i * 64) * k));
    g.font = `bold ${26 * k}px ${FONT}`;
    [...decor.banner].slice(0, 4).forEach((ch, i) => g.fillText(ch, (912 + i * 32) * k, 800 * k));
  }, { aniso: 4 });
}
function stoneDraw(g, x0, y0, s, R) {
  g.fillStyle = '#7e7a73'; g.fillRect(x0, y0, s, s);
  let y = 0;
  while (y < s) {
    const h = s * (0.13 + R() * 0.08); let x = -R() * s * 0.2;
    while (x < s) { const w = s * (0.18 + R() * 0.2), v = 150 + R() * 45; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(x0 + x + 2, y0 + y + 2, w - 4, h - 4); x += w; }
    y += h;
  }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,58,52,${R() * 0.12})`; g.fillRect(x0 + R() * s, y0 + R() * s, 3, 3); }
}
/** Repeating stone texture for the bridge, embankments and paving (uv in metres × 0.5). */
export const stoneTexture = (size) => canvasTex(size, size, (g, S) => stoneDraw(g, 0, 0, S, rnd(11)), { repeat: 1, aniso: 4 });

// ---------------------------------------------------------------- tiny mesh builder (flat normals, uv)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export class MB {
  constructor() { this.P = []; this.N = []; this.T = []; }
  tri(a, b, c, ta = [0, 0], tb = [1, 0], tc = [0, 1], hint) {
    let n = cross(sub(b, a), sub(c, a));
    if (hint && n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) { [b, c] = [c, b]; [tb, tc] = [tc, tb]; n = n.map((v) => -v); }
    const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    for (const [p, t] of [[a, ta], [b, tb], [c, tc]]) { this.P.push(...p); this.N.push(...n); this.T.push(...t); }
  }
  quad(a, b, c, d, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], hint) { this.tri(a, b, c, uv[0], uv[1], uv[2], hint); this.tri(a, c, d, uv[0], uv[2], uv[3], hint); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    return g;
  }
}

/** Curved tile roof, ridge along x at y = 0, slopes to z = ±D (sides: 1 front, −1 back); ends turn up by `up`. */
export function roofGeo({ L, D, rise, up = 0.3, nx = 6, ny = 3, th = 0.14, sides = [1, -1] }) {
  const mb = new MB();
  for (const sz of sides) {
    const V = (i, j, dy = 0) => { const x = -L / 2 + (L * i) / nx, s = j / ny, e = Math.abs((2 * x) / L); return [x, -rise * (1.25 * s - 0.25 * s * s) + up * e ** 3 * s ** 1.4 + dy, sz * s * D]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const uv = [[i / nx, 1 - j / ny], [(i + 1) / nx, 1 - j / ny], [(i + 1) / nx, 1 - (j + 1) / ny], [i / nx, 1 - (j + 1) / ny]];
      mb.quad(V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1), uv, [0, 1, 0]);
      mb.quad(V(i, j, -th), V(i + 1, j, -th), V(i + 1, j + 1, -th), V(i, j + 1, -th), uv, [0, -1, 0]);
    }
    const f = [[0, 0.02], [1, 0.02], [1, 0], [0, 0]];
    for (let i = 0; i < nx; i++) mb.quad(V(i, ny), V(i + 1, ny), V(i + 1, ny, -th), V(i, ny, -th), f, [0, 0, sz]);
    for (let j = 0; j < ny; j++) { mb.quad(V(0, j), V(0, j + 1), V(0, j + 1, -th), V(0, j, -th), f, [-1, 0, 0]); mb.quad(V(nx, j), V(nx, j + 1), V(nx, j + 1, -th), V(nx, j, -th), f, [1, 0, 0]); }
  }
  return mb.geo();
}
const roofY = (s, rise) => -rise * (1.25 * s - 0.25 * s * s);

/**
 * One building into Batch B (+ glowing windows into W). Local frame: front = +z, origin on the ground at the centre.
 * o: {x,y,z,ry, w,d, n:1|2, type:'water'|'street'|'hall', gable:'step'|'plain', couplet, porch, bays, seed, wall?}
 * out: {lanterns:[[x,y,z]], doors:[...]}
 */
export function building(B, W, o, out) {
  const M = TM(o.x, o.y, o.z, 0, o.ry, 0), R = rnd(o.seed || 1);
  const add = (geo, col, reg, m) => B.add(geo, col, m ? mul(M, m) : M, reg);
  const win = (geo, col, m) => W.add(geo, col, m ? mul(M, m) : M, UV.lattice);
  const P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M).toArray();
  const hall = o.type === 'hall', fh = hall ? 3.6 : 3.0, n = o.n || 1, H = n * fh + 0.2, { w, d } = o;
  const porch = hall ? 1.1 : 0, wallCol = o.wall || (hall ? C.brick : C.wall), wallUV = hall ? UV.brick : UV.plaster;
  // plinth + walls
  add(TG(G.box(w + 0.16, 0.45, d + 0.16), 0, 0.02, 0), hall ? C.stone : C.stoneD, UV.stone);
  add(TG(G.box(w, H, d - porch), 0, H / 2, -porch / 2), wallCol, wallUV);
  // roof
  const ov = o.type === 'water' ? 1.15 : hall ? 1.25 : 0.8, D = d / 2 + ov, rise = D * (hall ? 0.5 : 0.56);
  const sw = d / 2 / D, ridge = H + 0.12 - roofY(sw, rise), stepped = o.gable === 'step';
  const L = stepped ? w - 0.05 : w + 0.5;
  add(roofGeo({ L, D, rise, up: stepped ? 0.05 : hall ? 0.22 : 0.32, nx: 5, ny: 3 }), hall ? C.sroof : C.tile, UV.tile, TM(0, ridge, 0));
  add(TG(G.box(L * 0.94, 0.26, 0.3), 0, ridge + 0.08, 0), C.tile, UV.plain);
  if (!stepped) for (const sx of [-1, 1]) add(TG(G.box(0.55, 0.12, 0.24), sx * (L * 0.47 + 0.12), ridge + 0.3, 0, 0, 0, sx * 0.55), C.tile, UV.plain);
  // gables
  const gh = ridge - H - 0.05;
  for (const sx of [-1, 1]) {
    const x = sx * w / 2;
    if (stepped) {
      const tiers = d > 6.5 ? 3 : 2;
      for (let t = 0; t < tiers; t++) {
        const zk = (d / 2 + 0.3) * (1 - t / tiers), top = H + (gh + 0.75) * ((t + 1) / tiers);
        add(TG(G.box(0.3, top - H + 0.1, 2 * zk), x, (top + H - 0.1) / 2, 0), wallCol, wallUV);
        add(TG(G.box(0.56, 0.16, 2 * zk + 0.26), x, top + 0.08, 0), C.tile, UV.plain);
        for (const sz of [-1, 1]) add(TG(G.box(0.5, 0.14, 0.42), x, top + 0.2, sz * (zk + 0.08), sz * 0.45, 0, 0), C.tile, UV.plain);
      }
    } else {
      const mb = new MB();
      mb.tri([x, H, -d / 2], [x, H, d / 2], [x, H + gh, 0], [0, 0], [1, 0], [0.5, 0.45], [sx, 0, 0]);
      add(mb.geo(), wallCol, wallUV);
    }
  }
  // fronts
  const fz = d / 2;
  if (hall) {
    const bays = o.bays || 3;
    win(TG(G.plane(w - 0.3, 2.7), 0, 1.6, fz - porch + 0.02), C.paper);
    for (let i = 0; i <= bays; i++) add(TG(G.cyl(0.13, 0.15, H - 0.05, 6), -w / 2 + 0.2 + ((w - 0.4) * i) / bays, (H - 0.05) / 2 + 0.2, fz - 0.25), C.red, UV.plain);
    for (let i = 0; i < bays; i++) add(TG(G.box((w - 0.4) / bays, 0.42, 0.26), -w / 2 + 0.2 + ((w - 0.4) * (i + 0.5)) / bays, H - 0.05, fz - 0.25), i % 2 ? C.green : C.blue, UV.plain);
    add(TG(G.box(w - 0.3, 0.12, 0.3), 0, H - 0.32, fz - 0.25), C.red, UV.plain);
    add(TG(G.box(w + 0.1, 0.12, porch + 0.2), 0, 0.3, fz - porch / 2), C.stone, UV.stone);
    out.lanterns.push(P(-w / 4, H - 0.4, fz - 0.4), P(w / 4, H - 0.4, fz - 0.4));
  } else {
    // ground floor: wooden board front with a door
    add(TG(G.box(w - 0.3, 2.55, 0.08), 0, 1.47, fz + 0.04), C.wood, UV.plank);
    add(TG(G.box(1.3, 2.15, 0.1), 0, 1.27, fz + 0.06), '#3a2416', UV.plank);
    if (o.couplet) {
      add(TG(G.plane(0.3, 1.3), -0.92, 1.45, fz + 0.1), '#ffffff', UV.coupletL);
      add(TG(G.plane(0.3, 1.3), 0.92, 1.45, fz + 0.1), '#ffffff', UV.coupletR);
      add(TG(G.plane(1.2, 0.3), 0, 2.55, fz + 0.1), '#ffffff', UV.banner);
      add(TG(G.plane(0.42, 0.42), 0, 1.55, fz + 0.12, 0, 0, Math.PI / 4), '#ffffff', UV.fu);
      out.doors.push(P(0, 1.4, fz + 0.4));
      { const o0 = P(0, 0, 0), o1 = P(0, 0, 1); (out.doorN || (out.doorN = [])).push([o1[0] - o0[0], 0, o1[2] - o0[2]]); }   // door facing (frames the chunlian card from the street)
    }
    if (n === 2) {
      if (o.type === 'water') { // balcony over the water
        add(TG(G.box(w - 0.4, 0.12, 0.95), 0, fh, fz + 0.47), C.wood, UV.plank);
        add(TG(G.box(w - 0.4, 0.78, 0.06), 0, fh + 0.45, fz + 0.92), C.woodL, UV.lattice);
        for (const sx of [-1, 1]) add(TG(G.box(0.12, H - fh, 0.12), sx * (w / 2 - 0.26), fh + (H - fh) / 2, fz + 0.9), C.wood, UV.plain);
      } else { // 腰檐: small pent roof over the ground floor
        add(roofGeo({ L: w + 0.2, D: 0.95, rise: 0.4, up: 0.12, nx: 3, ny: 1, th: 0.1, sides: [1] }), C.tile, UV.tile, TM(0, fh + 0.35, fz));
      }
      const nw = w > 5 ? 3 : 2, ww = (w - 0.8) / nw;
      for (let i = 0; i < nw; i++) win(TG(G.plane(ww - 0.18, 1.25), -w / 2 + 0.4 + ww * (i + 0.5), fh + 1.45, fz + 0.02), R() < 0.4 ? '#e7d3a8' : C.paper);
      win(TG(G.plane(1.0, 0.9), (R() - 0.5) * (w - 2), fh + 1.5, -d / 2 - 0.02, 0, Math.PI, 0), C.paper);
    } else {
      win(TG(G.plane(1.0, 0.9), (R() - 0.5) * (w - 2), 1.7, -d / 2 - 0.02, 0, Math.PI, 0), C.paper);
    }
    if (o.type === 'water' && o.steps !== false) { // stone steps down to the water, parallel to the wall
      const sx = R() < 0.5 ? -1 : 1, x0 = sx * (w / 2 - 1.1);
      add(TG(G.box(1.2, 0.2, 0.85), x0, -0.1, fz + 0.43), C.stone, UV.stone);
      for (let k = 1; k <= 3; k++) add(TG(G.box(0.42, 0.2, 0.85), x0 - sx * (0.55 + 0.42 * k), -0.1 - 0.2 * k, fz + 0.43), C.stone, UV.stone);
    }
    if (o.lanterns !== false) { const ly = n === 2 ? H - 0.15 : H - 0.1, lz = fz + (o.type === 'water' ? 0.7 : 0.45); out.lanterns.push(P(-w / 4, ly, lz), P(w / 4, ly, lz)); }
  }
}

/** Wall with a tile cap (siheyuan compound wall), from a to b ([x,z]) on ground y. */
export function capWall(B, a, b, y, h = 3.0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), M = TM((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, 0, ry, 0);
  B.add(TG(G.box(l, h, 0.45), 0, h / 2, 0), C.brick, mul(M, new THREE.Matrix4()), UV.brick);
  B.add(roofGeo({ L: l + 0.3, D: 0.45, rise: 0.22, up: 0.04, nx: 2, ny: 1, th: 0.08 }), C.sroof, mul(M, TM(0, h + 0.3, 0)), UV.tile);
}

/** 垂花门 inner gate: two front columns, hanging pillars, painted beams, small roof. Local front = +z. */
export function chuihuamen(B, x, y, z) {
  const M = TM(x, y, z);
  const add = (g, c, reg = UV.plain) => B.add(g, c, M, reg);
  for (const sx of [-1, 1]) {
    add(TG(G.cyl(0.13, 0.14, 3.1, 6), sx * 1.4, 1.75, -0.6), C.red);
    add(TG(G.cyl(0.11, 0.11, 0.8, 6), sx * 1.4, 2.9, 0.75), C.red);
    add(TG(G.sph(0.14, 6), sx * 1.4, 2.42, 0.75), C.gold);
  }
  add(TG(G.box(3.2, 0.36, 0.3), 0, 3.25, 0.75), C.blue); add(TG(G.box(3.2, 0.28, 0.3), 0, 2.95, 0.75), C.green);
  add(TG(G.box(3.2, 0.2, 0.3), 0, 3.25, -0.6), C.green); add(TG(G.box(2.6, 0.06, 0.32), 0, 3.08, 0.75), C.red);
  add(TG(G.box(2.4, 2.6, 0.12), 0, 1.5, -0.62), C.red, UV.plank);
  add(TG(G.box(3.6, 0.3, 2.0), 0, 0.15, 0), C.stone, UV.stone);
  B.add(roofGeo({ L: 3.9, D: 1.55, rise: 0.75, up: 0.3, nx: 4, ny: 2, th: 0.12 }), C.sroof, mul(M, TM(0, 4.25, 0.05)), UV.tile);
}

/** Single-span semicircular stone arch bridge; local x = span axis, extrusion along z (width). */
export function bridgeGeometry({ span = 9.6, rIn = 3.6, water = -1.6, bank = -1.0, bed = -2.9, crown = 2.55, width = 3.0, hw = 4.05 }) {
  const steps = 13, half = span, flat = 1.1, rise = crown - bank, run = (half - flat) / steps;
  const s = new THREE.Shape();
  s.moveTo(-half, bank - 0.3); s.lineTo(-half, bank);
  for (let i = 0; i < steps; i++) { const x = -half + i * run, y = bank + ((i + 1) / steps) * rise; s.lineTo(x, y); s.lineTo(x + run, y); }
  s.lineTo(flat, crown);
  for (let i = steps - 1; i >= 0; i--) { const x = half - (i + 1) * run, y = bank + (i / steps) * rise; s.lineTo(x, bank + ((i + 1) / steps) * rise); s.lineTo(x + run, bank + ((i + 1) / steps) * rise); s.lineTo(x + run, y); }
  s.lineTo(half, bank - 0.3); s.lineTo(hw, bank - 0.3); s.lineTo(hw, bed); s.lineTo(rIn, bed); s.lineTo(rIn, water);
  s.absarc(0, water, rIn, 0, Math.PI, false);
  s.lineTo(-rIn, bed); s.lineTo(-hw, bed); s.lineTo(-hw, bank - 0.3); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 18 });
  body.translate(0, 0, -width / 2);
  // smooth parapets on both sides + the darker voussoir ring proud of each face
  const prof = (x) => { const a = Math.abs(x); return a < flat ? crown : bank + rise * Math.max(0, (half - a) / (half - flat)); };
  const ps = new THREE.Shape(), N = 24;
  for (let i = 0; i <= N; i++) { const x = -half + 0.3 + ((2 * half - 0.6) * i) / N; i ? ps.lineTo(x, prof(x) + 0.62) : ps.moveTo(x, prof(x) + 0.62); }
  for (let i = N; i >= 0; i--) { const x = -half + 0.3 + ((2 * half - 0.6) * i) / N; ps.lineTo(x, prof(x) - 0.25); }
  const par = new THREE.ExtrudeGeometry(ps, { depth: 0.22, bevelEnabled: false });
  const ring = new THREE.ExtrudeGeometry((() => { const r = new THREE.Shape(); r.absarc(0, water, rIn + 0.45, 0, Math.PI, false); r.lineTo(-rIn, water); r.absarc(0, water, rIn, Math.PI, 0, true); r.closePath(); return r; })(), { depth: width + 0.08, bevelEnabled: false, curveSegments: 18 });
  ring.translate(0, 0, -width / 2 - 0.04);
  const parts = [body, par.clone().translate(0, 0, width / 2 - 0.22), par.translate(0, 0, -width / 2), ring];
  const posts = [];
  for (const sz of [-1, 1]) for (const x of [-half + 0.35, -flat, flat, half - 0.35]) posts.push(TG(G.box(0.3, 0.95, 0.3), x, prof(x) + 0.45, sz * (width / 2 - 0.11)));
  const geos = [...parts, ...posts].map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; });
  const colOf = [C.stone, C.stone, C.stone, '#a39d92', ...posts.map(() => '#c4bfb4')];
  geos.forEach((g, i) => { const n = g.attributes.position.count, c = new THREE.Color(colOf[i]), a = new Float32Array(n * 3); for (let j = 0; j < n; j++) c.toArray(a, j * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); });
  const out = mergeGeometries(geos, false);
  const uv = out.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  return { geo: out, prof };
}

/** Box with world-scaled uv (stone repeat texture: 1 texture = 2 m). */
export function stoneBox(w, h, d) {
  const g = G.box(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] * 0.5, uv.getY(i) * dims[f][1] * 0.5); }
  return g;
}

/** 7-storey octagonal pagoda (white walls, red columns, grey up-turned eaves, gold finial). Origin = ground centre. */
export function pagoda(B) {
  const add = (g, c, reg = UV.plain) => B.add(g, c, null, reg);
  add(TG(G.cyl(5.4, 5.8, 1.4, 8), 0, 0.5, 0, 0, Math.PI / 8, 0), C.stone, UV.stone);
  add(TG(G.cyl(4.6, 4.9, 0.5, 8), 0, 1.45, 0, 0, Math.PI / 8, 0), C.stoneD, UV.stone);
  let y = 1.7;
  const lanterns = [];
  for (let k = 0; k < 7; k++) {
    const r = 3.5 - 0.33 * k, h = 3.1 - 0.15 * k;
    add(TG(G.cyl(r * 0.94, r, h, 8, true), 0, y + h / 2, 0, 0, Math.PI / 8, 0), C.wall, UV.plaster);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, cx = Math.sin(a) * r * 0.97, cz = Math.cos(a) * r * 0.97;
      add(TG(G.box(0.2, h, 0.2), cx, y + h / 2, cz, 0, a, 0), C.red);
      const fa = (i / 8) * Math.PI * 2, fr = r * 0.93;
      if (i % 2 === k % 2) add(TG(G.box(0.95, 1.45, 0.08), Math.sin(fa) * fr, y + 1.0, Math.cos(fa) * fr, 0, fa, 0), i % 4 === 0 ? '#2a1a12' : C.woodL, UV.lattice);
    }
    add(TG(G.cyl(r + 0.05, r + 0.05, 0.3, 8), 0, y + h - 0.1, 0, 0, Math.PI / 8, 0), C.red);
    const R0 = r + 1.25 - 0.05 * k, top = y + h + 0.85;
    const eave = G.lathe([[0.01, top + 0.02], [r * 0.9, top], [r + 0.3, y + h + 0.32], [R0 - 0.25, y + h + 0.04], [R0, y + h + 0.24], [R0 - 0.05, y + h - 0.1], [r * 0.95, y + h - 0.08]].map(([a, b]) => [a, b]), 8);
    // corner up-turn: lift the rim vertices near the 8 corners
    const p = eave.attributes.position;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), rr = Math.hypot(px, pz); if (rr > r + 0.6) p.setY(i, p.getY(i) + 0.22); }
    eave.rotateY(Math.PI / 8);
    add(eave, C.tileHi, UV.tile);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; lanterns.push([Math.sin(a) * (R0 - 0.2), y + h + 0.05, Math.cos(a) * (R0 - 0.2)]); }
    y += h + 0.62;
  }
  add(G.lathe([[0.01, y + 2.0], [1.0, y + 0.25], [1.75, y], [1.4, y - 0.1], [0.01, y - 0.1]], 8).rotateY(Math.PI / 8), C.tileHi, UV.tile);
  add(TG(G.cyl(0.07, 0.07, 3.0, 5), 0, y + 2.6, 0), C.gold, UV.plain);
  for (let i = 0; i < 5; i++) add(TG(G.torus(0.32 - i * 0.04, 0.06, 4, 10), 0, y + 2.1 + i * 0.32, 0, Math.PI / 2, 0, 0), C.gold, UV.plain);
  add(TG(G.sph(0.26, 8), 0, y + 4.1, 0), C.gold, UV.plain);
  return { height: y + 4.3, lanterns: lanterns.filter((_, i) => i % 2 === 0) };
}

/** Low-poly red lantern with aGlow (kit props.lanternMat). Hook at y = 0. */
export function lanternGeo(low = false) {
  // phones (×94 instances): 6-sided body with 5 rings, open caps, no string → ~70 tris instead of ~170
  const parts = low ? [
    [G.lathe([[0.04, -0.44], [0.19, -0.37], [0.235, -0.24], [0.17, -0.08], [0.04, -0.04]], 6), C.lantern, 0, 1],
    [TG(G.cyl(0.08, 0.08, 0.05, 6, true), 0, -0.04, 0), C.gold, 1, 0], [TG(G.cyl(0.08, 0.08, 0.05, 6, true), 0, -0.44, 0), C.gold, 1, 0],
    [G.rod([0, -0.46, 0], [0, -0.7, 0], 0.025, 0.01, 3), C.lantern, 0, 0],
  ] : [
    [G.lathe([[0.03, -0.44], [0.15, -0.4], [0.22, -0.3], [0.23, -0.22], [0.21, -0.12], [0.13, -0.05], [0.03, -0.04]], 8), C.lantern, 0, 1],
    [TG(G.cyl(0.08, 0.08, 0.05, 6), 0, -0.04, 0), C.gold, 1, 0], [TG(G.cyl(0.08, 0.08, 0.05, 6), 0, -0.44, 0), C.gold, 1, 0],
    [G.rod([0, -0.46, 0], [0, -0.7, 0], 0.025, 0.01, 4), C.lantern, 0, 0], [TG(G.cyl(0.006, 0.006, 0.1, 3), 0, 0.02, 0), '#2a1a10', 0, 0],
  ];
  const geos = parts.map(([g, c, m, glow]) => { const p = paint(g, c, m); p.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count).fill(glow), 1)); return p; });
  return mergeGeometries(geos, false);
}

/** Wooden canal boat with the black woven awning (乌篷) and a sculling oar. Origin = waterline centre, bow = +z. */
export function boatGeo(B) {
  const mb = new MB(), N = 9, hl = 3.3;
  const sec = (t) => { const e = Math.abs(t); return { w: 0.78 * Math.sqrt(Math.max(0, 1 - e ** 3.2)) + 0.03, yb: -0.32 + 0.3 * e ** 3, yt: 0.24 + 0.22 * e * e }; };
  for (let i = 0; i < N; i++) {
    const t0 = -1 + (2 * i) / N, t1 = -1 + (2 * (i + 1)) / N, a = sec(t0), b = sec(t1), z0 = t0 * hl, z1 = t1 * hl;
    for (const sx of [-1, 1]) {
      mb.quad([sx * a.w, a.yb, z0], [sx * b.w, b.yb, z1], [sx * b.w, b.yt, z1], [sx * a.w, a.yt, z0], [[i / N, 0], [(i + 1) / N, 0], [(i + 1) / N, 1], [i / N, 1]], [sx, 0, 0]);
      mb.quad([0, a.yb - 0.06, z0], [0, b.yb - 0.06, z1], [sx * b.w, b.yb, z1], [sx * a.w, a.yb, z0], undefined, [0, -1, 0]);
    }
    mb.quad([-a.w, a.yt - 0.12, z0], [a.w, a.yt - 0.12, z0], [b.w, b.yt - 0.12, z1], [-b.w, b.yt - 0.12, z1], undefined, [0, 1, 0]);
  }
  B.add(mb.geo(), C.woodL, null, UV.plank);
  const awn = new THREE.CylinderGeometry(0.74, 0.74, 2.3, 8, 1, true, -Math.PI / 2, Math.PI);
  B.add(TG(awn, 0, 0.2, -0.2, -Math.PI / 2, 0, 0), '#26241f', null, UV.lattice);
  B.add(TG(new THREE.CylinderGeometry(0.72, 0.72, 2.3, 8, 1, true, -Math.PI / 2, Math.PI), 0, 0.2, -0.2, -Math.PI / 2, 0, 0, 1, 1, 1).scale(-1, 1, 1), '#4a4339', null, UV.plain);
  B.add(G.rod([0.1, 1.15, -2.45], [0.35, -0.7, -4.3], 0.035, 0.03, 4), C.wood, null, UV.plain);
  B.add(TG(G.box(0.16, 0.03, 0.7), 0.37, -0.75, -4.4, 0.6, 0, 0), C.wood, null, UV.plank);
}

/** Southern lion costume (one lion = 2 dancers): returns parts {body, head, legs[4]} as painted (rgb) geometries.
 *  Origin on the ground between the dancers, facing +z. `fur` = main colour. */
export function lionParts(fur = '#c8272d', trim = '#D9A441') {
  const P = [];
  const body = [], head = [], legs = [[], [], [], []];
  const A = (arr, g, c) => arr.push(paint(g, c));
  // body: humped fur cloak from the head dancer's back to the tail dancer
  A(body, TG(G.sph(0.62, 10), 0, 1.0, -0.15, 0, 0, 0, 0.78, 0.6, 1.45), fur);
  for (let i = 0; i < 10; i++) A(body, TG(G.cone(0.1, 0.34, 4), Math.sin(i) * 0.5, 0.62, -0.95 + i * 0.2, Math.PI, 0, 0), i % 2 ? trim : '#f6f1e6');
  for (const sx of [-1, 1]) A(body, TG(G.box(0.05, 0.3, 1.9), sx * 0.47, 0.72, -0.15), '#f6f1e6');
  A(body, TG(G.cone(0.16, 0.5, 6), 0, 1.0, -1.25, -1.9, 0, 0), trim);
  // head: big round mask, mirror eyes, horn, open red mouth, white beard
  A(head, TG(G.sph(0.46, 10), 0, 0, 0, 0, 0, 0, 1.05, 0.9, 0.95), fur);
  A(head, TG(G.sph(0.4, 8), 0, -0.2, 0.18, 0, 0, 0, 1, 0.45, 0.9), '#8a1218');
  A(head, TG(G.box(0.6, 0.06, 0.4), 0, -0.36, 0.2), '#f6f1e6');
  for (const sx of [-1, 1]) { A(head, TG(G.sph(0.13, 8), sx * 0.2, 0.14, 0.38), '#f2f4f6'); A(head, TG(G.sph(0.07, 6), sx * 0.21, 0.15, 0.48), '#1a1a1a'); A(head, TG(G.box(0.24, 0.07, 0.08), sx * 0.2, 0.3, 0.38, 0, 0, sx * 0.2), trim); }
  A(head, TG(G.cone(0.08, 0.3, 6), 0, 0.5, 0.15, -0.4, 0, 0), trim);
  A(head, TG(G.sph(0.08, 6), 0, 0.06, 0.48), '#e8b84a');
  for (let i = 0; i < 7; i++) A(head, TG(G.cone(0.05, 0.3, 4), -0.24 + i * 0.08, -0.52, 0.3, Math.PI, 0, 0), '#f6f1e6');
  A(head, TG(G.torus(0.42, 0.06, 4, 12), 0, 0.02, 0.02, 0, 0, 0, 1.05, 0.9, 1), trim);
  // legs: trousers + shoes of the two dancers (front pair at z +0.55, rear pair at z −0.85)
  const leg = (arr, x, z, col) => { A(arr, G.rod([x, 0.08, z], [x, 0.95, z], 0.09, 0.11, 5), col); A(arr, TG(G.box(0.13, 0.08, 0.26), x, 0.04, z + 0.05), '#1a1a1a'); };
  leg(legs[0], -0.16, 0.55, trim); leg(legs[1], 0.16, 0.55, trim); leg(legs[2], -0.16, -0.85, trim); leg(legs[3], 0.16, -0.85, trim);
  const m = (arr) => mergeGeometries(arr, false);
  return { body: m(body), head: m(head), headPos: [0, 1.22, 0.72], legs: legs.map(m) };
}

/** Rice clump row segment (thin blades), painted rgb; length along x. */
export function riceGeo(len = 1.6, clumps = 5, seed = 3) {
  const R = rnd(seed), mb = [];
  for (let c = 0; c < clumps; c++) {
    const cx = -len / 2 + (len * (c + 0.5)) / clumps;
    for (let b = 0; b < 5; b++) {
      const a = R() * Math.PI * 2, lean = 0.12 + R() * 0.2, h = 0.55 + R() * 0.3, bx = cx + (R() - 0.5) * 0.08, bz = (R() - 0.5) * 0.08;
      const g = new THREE.BufferGeometry();
      const tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean, px = -Math.sin(a) * 0.025, pz = Math.cos(a) * 0.025;
      g.setAttribute('position', new THREE.Float32BufferAttribute([bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, h, tz], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute([...new THREE.Color('#4f7a2c').toArray(), ...new THREE.Color('#4f7a2c').toArray(), ...new THREE.Color(R() < 0.5 ? '#9cbf4a' : '#86b040').toArray()], 3));
      mb.push(g);
    }
  }
  return mergeGeometries(mb, false);
}

/** Water buffalo, painted rgb; origin on the ground, facing +z. */
export function buffaloGeo() {
  const L = [], A = (g, c) => L.push(paint(g, c));
  const hide = '#3f3c39', horn = '#6a6158';
  A(TG(G.sph(0.6, 10), 0, 1.05, 0, 0, 0, 0, 0.78, 0.72, 1.45), hide);
  A(TG(G.sph(0.5, 8), 0, 1.15, 0.55, 0, 0, 0, 0.8, 0.85, 0.8), hide);
  A(TG(G.sph(0.25, 8), 0, 1.0, 1.25, 0.5, 0, 0, 0.8, 0.8, 1.3), hide);
  A(TG(G.sph(0.14, 6), 0, 0.88, 1.52, 0, 0, 0, 1, 0.8, 0.9), '#2a2826');
  for (const sx of [-1, 1]) {
    A(TG(G.torus(0.34, 0.05, 4, 10, Math.PI * 0.85), sx * 0.18, 1.25, 1.08, Math.PI / 2 - 0.2, 0, sx > 0 ? 0 : Math.PI), horn);
    for (const z of [0.55, -0.6]) A(G.rod([sx * 0.26, 0.85, z], [sx * 0.26, 0.0, z + 0.05], 0.1, 0.08, 6), hide);
  }
  A(G.rod([0, 1.1, -0.85], [0.03, 0.4, -1.0], 0.04, 0.02, 4), hide);
  return mergeGeometries(L, false);
}

/** 糖葫芦 straw target: pole + straw bundle + skewers of red sugared haws (research food_in_hand). Origin on ground. */
export function tanghuluStallGeo() {
  const L = [], A = (g, c, m = 0) => L.push(paint(g, c, m)), R = rnd(9);
  A(G.rod([0, 0, 0], [0, 2.0, 0], 0.03, 0.025, 5), '#8a6a3a');
  A(TG(G.cyl(0.2, 0.24, 0.62, 8), 0, 1.75, 0), '#d9b77a');
  A(TG(G.cone(0.2, 0.2, 8), 0, 2.16, 0), '#c9a76a');
  const ball = new THREE.IcosahedronGeometry(0.03, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + R() * 0.2, y = 1.52 + (i % 3) * 0.18, d = [Math.cos(a), 0.55, Math.sin(a)], l = Math.hypot(...d);
    const u = d.map((v) => v / l), s0 = [u[0] * 0.2, y, u[2] * 0.2];
    A(G.rod(s0, [s0[0] + u[0] * 0.34, y + u[1] * 0.34, s0[2] + u[2] * 0.34], 0.004, 0.004, 3), '#D9B77A');
    for (let b = 0; b < 5; b++) { const t = 0.1 + b * 0.055; A(ball.clone().translate(s0[0] + u[0] * t, y + u[1] * t, s0[2] + u[2] * t), '#B3121B', 0.35); }
  }
  return mergeGeometries(L, false);
}

/** Dumpling table: table, floured board, plates of 饺子 (closed crescents, no filling shown), bamboo steamers. */
export function jiaoziTableGeo() {
  const L = [], A = (g, c, m = 0) => L.push(paint(g, c, m));
  A(TG(G.box(1.7, 0.06, 0.85), 0, 0.78, 0), '#7a5236');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) A(TG(G.box(0.07, 0.76, 0.07), sx * 0.78, 0.38, sz * 0.36), '#5A3825');
  A(TG(G.box(0.7, 0.03, 0.45), -0.35, 0.825, 0), '#d8b98a'); A(TG(G.box(0.6, 0.004, 0.38), -0.35, 0.842, 0), '#f4efe4');
  A(TG(G.cyl(0.02, 0.02, 0.38, 6), -0.32, 0.86, 0.05, 0, 0, Math.PI / 2), '#c9a46a');
  const dump = (x, z, ry) => { A(TG(G.sph(0.04, 6), x, 0.0, z, 0, ry, 0, 1.25, 0.55, 0.7), '#f3ead8'); A(TG(G.torus(0.04, 0.009, 3, 8, Math.PI), x, 0.0, z, 0, ry, 0, 1.2, 1, 1), '#eee2cc'); };
  for (const [px, n] of [[0.35, 9], [0.72, 7]]) {
    A(TG(G.cyl(0.17, 0.13, 0.025, 12), px, 0.825, -0.12), '#f6f3ee');
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; L.push(paint(TG(G.sph(0.04, 6), px + Math.cos(a) * 0.09, 0.87, -0.12 + Math.sin(a) * 0.09, 0, -a, 0, 1.25, 0.55, 0.7), '#f3ead8')); }
  }
  for (let i = 0; i < 8; i++) { const x = -0.6 + (i % 4) * 0.1, z = -0.1 + Math.floor(i / 4) * 0.12; L.push(paint(TG(G.sph(0.04, 6), x, 0.865, z, 0, 0.2, 0, 1.25, 0.55, 0.7), '#f3ead8')); }
  for (let k = 0; k < 2; k++) A(TG(G.cyl(0.2, 0.2, 0.1, 10), 0.45, 0.86 + k * 0.1, 0.2), k ? '#c9a46a' : '#b8925a');
  A(TG(G.cyl(0.21, 0.2, 0.05, 10), 0.45, 1.08, 0.2), '#b8925a');
  void dump;
  return mergeGeometries(L, false);
}

/** 锣鼓 set: big drum on a stand, gong in a frame, cymbals, suona on a stool. Origin on the ground. */
export function bandGeo() {
  const L = [], A = (g, c, m = 0) => L.push(paint(g, c, m));
  // big drum (堂鼓) at (−0.5, 0, 0)
  A(TG(G.cyl(0.52, 0.52, 0.6, 14), -0.5, 0.95, 0), '#b3262a'); A(TG(G.cyl(0.5, 0.5, 0.62, 14), -0.5, 0.95, 0), '#efe2c4');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; for (const y of [0.68, 1.22]) A(TG(G.sph(0.025, 4), -0.5 + Math.cos(a) * 0.52, y, Math.sin(a) * 0.52), C.gold, 1); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; A(G.rod([-0.5 + Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [-0.5 + Math.cos(a) * 0.46, 0.7, Math.sin(a) * 0.46], 0.03, 0.03, 4), C.wood); }
  // gong in a frame at (1.0, 0, −0.2)
  for (const sx of [-1, 1]) A(G.rod([1.0 + sx * 0.5, 0, -0.2], [1.0 + sx * 0.5, 1.75, -0.2], 0.03, 0.03, 4), C.red);
  A(G.rod([0.45, 1.75, -0.2], [1.55, 1.75, -0.2], 0.03, 0.03, 4), C.red);
  A(TG(G.cyl(0.38, 0.38, 0.03, 16), 1.0, 1.15, -0.2, Math.PI / 2, 0, 0), '#c99a3a', 1);
  A(TG(G.cyl(0.12, 0.12, 0.05, 10), 1.0, 1.15, -0.2, Math.PI / 2, 0, 0), '#b2832a', 1);
  // cymbals on the stool
  A(TG(G.box(0.4, 0.45, 0.4), 0.1, 0.225, 0.9), C.wood);
  for (const dx of [-0.08, 0.1]) A(TG(G.cyl(0.14, 0.14, 0.02, 12), 0.1 + dx, 0.47, 0.9), '#d4a84a', 1);
  return mergeGeometries(L, false);
}
