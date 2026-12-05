// kit/tex.js — cached canvas textures per culture + common materials (all procedural; RepeatWrapping, sRGB).
//   get(name, size=512) → CanvasTexture (cached per name+size; never dispose a cached one, clone() to change repeat)
//   NAMES: ikat, doppa, meander, knot, cloud, han-lattice, han-tile, han-plaster, hui-brick, hui-carved, zang-whitewash, zang-trim,
//          zang-window, man-lattice, man-paper, thatch, snow, birch, wood, rammed-earth, adobe, carpet, felt
//   draw(name, g, w, h) — draw into your own canvas (for atlases)
// Phones: ask for ≤ 512 (PLAN §3 rule 7); 1024 max on desktop.
import { canvasTex, rnd } from './geo.js';

const BLUE = '#1F4E8C', GOLD = '#D9A441', RED = '#B8332B', CREAM = '#efe6d3', NAVY = '#0E2140';
export function meander(g, x0, y0, s, n, color, lw) {
  const P = [[0, 1], [0, 0], [1, 0], [1, 0.75], [0.25, 0.75], [0.25, 0.25], [0.75, 0.25], [0.75, 0.5], [0.5, 0.5]];
  g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'miter'; g.lineCap = 'butt'; g.beginPath();
  for (let k = 0; k < n; k++) { const ox = x0 + k * s * 1.25; P.forEach(([px, py], i) => { const X = ox + px * s, Y = y0 + py * s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.moveTo(ox - lw / 2, y0 + s); g.lineTo(ox + 1.25 * s + lw / 2, y0 + s); }
  g.stroke();
}
export function knot(g, cx, cy, s, color, lw) {
  g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4); g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  const o = [-3, -1, 1, 3].map((v) => (v * s) / 8), e = s / 2, r = s / 8; g.beginPath();
  for (const v of o) { g.moveTo(-e, v); g.lineTo(e, v); g.moveTo(v, -e); g.lineTo(v, e); }
  g.stroke();
  for (const [a, b] of [[0, 1], [2, 3]]) { const m = (o[a] + o[b]) / 2; for (const sg of [-1, 1]) { g.beginPath(); g.arc(sg * e, m, r, sg > 0 ? -Math.PI / 2 : Math.PI / 2, sg > 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(m, sg * e, r, sg > 0 ? Math.PI : 0, sg > 0 ? Math.PI * 2 : Math.PI); g.stroke(); } }
  g.restore();
}
export function cloud(g, x, y, s, color, lw) {
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y, s, Math.PI * 0.9, Math.PI * 2.6); g.stroke();
  g.beginPath(); g.arc(x + s * 1.6, y + s * 0.3, s * 0.7, Math.PI * 1.1, Math.PI * 2.8); g.stroke();
  g.beginPath(); g.arc(x - s * 1.5, y + s * 0.35, s * 0.6, Math.PI * 0.3, Math.PI * 1.9); g.stroke();
  g.beginPath(); g.moveTo(x - s * 2.4, y + s); g.lineTo(x + s * 2.6, y + s); g.stroke();
}
function speckle(g, w, h, n, R, a = 0.07, rgb = [90, 80, 60]) {
  for (let i = 0; i < n; i++) { const v = R() * 80 | 0; g.fillStyle = `rgba(${rgb[0] + v},${rgb[1] + v},${rgb[2] + v},${R() * a})`; g.fillRect(R() * w, R() * h, 2 + R() * 5 * w / 512, 1 + R() * 3 * w / 512); }
}
function bricks(g, w, h, rows, cols, base, mortar, R, jit = 18) {
  g.fillStyle = mortar; g.fillRect(0, 0, w, h);
  const bh = h / rows, bw = w / cols, m = Math.max(1, w / 256);
  for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), v = (R() - 0.5) * jit;
    const [br, bg, bb] = base; g.fillStyle = `rgb(${br + v | 0},${bg + v | 0},${bb + v | 0})`;
    g.fillRect(x + m, r * bh + m, bw - 2 * m, bh - 2 * m);
  }
}

const DRAW = {
  ikat(g, w, h) { // etles: blurred-edge vertical flame stripes
    const cols = ['#E8B90C', '#C8102E', '#1B7F5B', '#1F1F1F', '#F1E9D8', '#C8102E'], n = 12, R = rnd(3);
    for (let i = 0; i < n; i++) for (let y = 0; y < h; y += 4) {
      const zig = Math.abs(((y / h) * 6 + i * 0.37) % 1 - 0.5) * (w / n) * 0.7 + (R() - 0.5) * 3;
      g.fillStyle = cols[i % cols.length]; g.fillRect(i * w / n + zig - 2, y, w / n + 4, 4);
    }
  },
  doppa(g, w, h) { // dark velvet with white almond (badam) motifs
    g.fillStyle = '#14261c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2eee4'; g.strokeStyle = '#f2eee4'; g.lineWidth = w / 170;
    for (let i = 0; i < 4; i++) { const cx = (i + 0.5) * w / 4, cy = h * 0.55; g.save(); g.translate(cx, cy); g.rotate(0.5);
      g.beginPath(); g.ellipse(0, 0, w / 22, h / 7, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(w / 40, -h / 10, w / 60, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.fillRect(0, h * 0.9, w, h * 0.04);
  },
  meander(g, w, h) { g.fillStyle = BLUE; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, h * 0.1, w, h * 0.04); g.fillRect(0, h * 0.86, w, h * 0.04); meander(g, w * 0.02, h * 0.3, h * 0.4, Math.ceil(w / (h * 0.5)), GOLD, h * 0.05); },
  knot(g, w, h) { g.fillStyle = RED; g.fillRect(0, 0, w, h); knot(g, w / 2, h / 2, Math.min(w, h) * 0.55, GOLD, Math.min(w, h) * 0.035); },
  cloud(g, w, h) { g.fillStyle = CREAM; g.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) cloud(g, (i + 0.5) * w / 3, h * 0.45, h * 0.12, BLUE, h * 0.025); },
  'han-lattice'(g, w, h) { // 冰裂 / 方格 window lattice over translucent paper
    g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5A3825'; g.lineWidth = w / 40;
    const n = 6; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / n); g.lineTo(w, i * h / n); g.stroke(); }
    g.lineWidth = w / 70; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2) { g.beginPath(); g.moveTo(i * w / n, (j + 0.5) * h / n); g.lineTo((i + 0.5) * w / n, j * h / n); g.lineTo((i + 1) * w / n, (j + 0.5) * h / n); g.lineTo((i + 0.5) * w / n, (j + 1) * h / n); g.closePath(); g.stroke(); }
    g.lineWidth = w / 20; g.strokeRect(0, 0, w, h);
  },
  'han-tile'(g, w, h) { // grey roof tiles: rows of half-round channels
    const R = rnd(4); g.fillStyle = '#3B3E44'; g.fillRect(0, 0, w, h);
    const n = 8; for (let i = 0; i < n; i++) { const x = i * w / n, gr = g.createLinearGradient(x, 0, x + w / n, 0); gr.addColorStop(0, '#2c2f34'); gr.addColorStop(0.5, '#5a5e66'); gr.addColorStop(1, '#2c2f34'); g.fillStyle = gr; g.fillRect(x + 1, 0, w / n - 2, h); }
    for (let j = 0; j < 8; j++) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, j * h / 8, w, h / 64); }
    speckle(g, w, h, 300, R, 0.08, [40, 40, 40]);
  },
  'han-plaster'(g, w, h) { // white plaster with damp stains rising from the base
    const R = rnd(5); g.fillStyle = '#F1EFE9'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { const x = R() * w, y = h * (0.6 + R() * 0.4), r = w * (0.05 + R() * 0.12), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(120,118,100,.22)'); gr.addColorStop(1, 'rgba(120,118,100,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const gr = g.createLinearGradient(0, h * 0.8, 0, h); gr.addColorStop(0, 'rgba(90,96,80,0)'); gr.addColorStop(1, 'rgba(90,96,80,.35)'); g.fillStyle = gr; g.fillRect(0, h * 0.8, w, h * 0.2);
    speckle(g, w, h, 500, R, 0.05);
  },
  'hui-brick'(g, w, h) { const R = rnd(6); bricks(g, w, h, 16, 6, [140, 140, 136], '#a9a8a0', R); speckle(g, w, h, 400, R, 0.06, [60, 60, 60]); },
  'hui-carved'(g, w, h) { // carved grey-brick floral panel (砖雕)
    g.fillStyle = '#8C8C88'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a6a66'; g.lineWidth = w / 30; g.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);
    const flower = (x, y, r) => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.fillStyle = '#a2a29c'; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, r * 0.35, a, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#5e5e5a'; g.lineWidth = w / 200; g.stroke(); } g.fillStyle = '#6e6e6a'; g.beginPath(); g.arc(x, y, r * 0.45, 0, Math.PI * 2); g.fill(); };
    flower(w / 2, h / 2, w * 0.1);
    g.strokeStyle = '#a2a29c'; g.lineWidth = w / 60; g.beginPath(); g.moveTo(w * 0.15, h * 0.8); g.bezierCurveTo(w * 0.3, h * 0.4, w * 0.4, h * 0.9, w * 0.5, h * 0.62); g.moveTo(w * 0.85, h * 0.8); g.bezierCurveTo(w * 0.7, h * 0.4, w * 0.6, h * 0.9, w * 0.5, h * 0.62); g.stroke();
    flower(w * 0.2, h * 0.3, w * 0.055); flower(w * 0.8, h * 0.3, w * 0.055);
  },
  'zang-whitewash'(g, w, h) { const R = rnd(7); g.fillStyle = '#F3EFE6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(200,190,170,${R() * 0.12})`; g.fillRect(0, R() * h, w, R() * h * 0.05); } speckle(g, w, h, 600, R, 0.05); },
  'zang-trim'(g, w, h) { // maroon trim band (bemkar) under the roof edge
    const R = rnd(8); g.fillStyle = '#7A1F2B'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(40,10,10,${R() * 0.25})`; g.fillRect(R() * w, R() * h, 2, 2); }
    g.fillStyle = '#C9A227'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((i + 0.5) * w / 6, h / 2, h * 0.13, 0, Math.PI * 2); g.fill(); }
  },
  'zang-window'(g, w, h) { // window with the black trapezoid frame
    g.fillStyle = '#F3EFE6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#151210'; g.beginPath(); g.moveTo(w * 0.22, h * 0.12); g.lineTo(w * 0.78, h * 0.12); g.lineTo(w * 0.95, h * 0.95); g.lineTo(w * 0.05, h * 0.95); g.closePath(); g.fill();
    g.fillStyle = '#7A1F2B'; g.fillRect(w * 0.28, h * 0.22, w * 0.44, h * 0.6);
    g.fillStyle = '#2a4a6a'; g.fillRect(w * 0.32, h * 0.27, w * 0.36, h * 0.5);
    g.strokeStyle = '#C9A227'; g.lineWidth = w / 60; g.beginPath(); g.moveTo(w / 2, h * 0.27); g.lineTo(w / 2, h * 0.77); g.moveTo(w * 0.32, h * 0.52); g.lineTo(w * 0.68, h * 0.52); g.stroke();
    g.fillStyle = '#B8332B'; g.fillRect(w * 0.2, h * 0.08, w * 0.6, h * 0.05); g.fillStyle = '#2FA4B5'; g.fillRect(w * 0.2, h * 0.04, w * 0.6, h * 0.04);
  },
  'man-lattice'(g, w, h) { // Manchu window lattice (red frames) over paper pasted outside
    g.fillStyle = '#efe4c8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9E2B25'; g.lineWidth = w / 36;
    const n = 5; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / n); g.lineTo(w, i * h / n); g.stroke(); }
    g.lineWidth = w / 80; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.strokeRect((i + 0.25) * w / n, (j + 0.25) * h / n, w / n / 2, h / n / 2); }
    g.lineWidth = w / 16; g.strokeRect(0, 0, w, h);
  },
  'man-paper'(g, w, h) { const R = rnd(9); g.fillStyle = '#efe4c8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.strokeStyle = `rgba(150,130,90,${R() * 0.15})`; g.lineWidth = 1; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 30, y + (R() - 0.5) * 30); g.stroke(); } },
  thatch(g, w, h) { const R = rnd(10); g.fillStyle = '#b08a4a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, l = h * (0.04 + R() * 0.08), v = 140 + R() * 80 | 0; g.strokeStyle = `rgba(${v},${v * 0.78 | 0},${v * 0.42 | 0},.8)`; g.lineWidth = 1 + R() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y + l); g.stroke(); } },
  snow(g, w, h) { const R = rnd(11); g.fillStyle = '#F4F6F8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(185,198,214,${R() * 0.25})`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * w / 90, 0, Math.PI * 2); g.fill(); } },
  birch(g, w, h) { const R = rnd(12); g.fillStyle = '#ece8e0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(30,26,22,${0.5 + R() * 0.4})`; g.fillRect(R() * w, R() * h, w * (0.05 + R() * 0.3), h * (0.006 + R() * 0.014)); } },
  wood(g, w, h) { const R = rnd(13); g.fillStyle = '#7a5532'; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { const y = R() * h, v = R() * 40 - 20; g.strokeStyle = `rgba(${90 + v | 0},${60 + v | 0},${34 + v | 0},.5)`; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += w / 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3); g.stroke(); } },
  'rammed-earth'(g, w, h) { const R = rnd(14); g.fillStyle = '#b89a72'; g.fillRect(0, 0, w, h); for (let j = 0; j < 10; j++) { g.fillStyle = `rgba(120,96,64,${0.15 + R() * 0.15})`; g.fillRect(0, j * h / 10, w, h / 40); } speckle(g, w, h, 900, R, 0.12); },
  adobe(g, w, h) { const R = rnd(15); g.fillStyle = '#C8A27A'; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = R() * w, y = R() * h, r = w * (0.05 + R() * 0.1), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(160,120,80,.25)'); gr.addColorStop(1, 'rgba(160,120,80,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } speckle(g, w, h, 700, R, 0.1); },
  carpet(g, w, h) { // Central-Asian style carpet: red field, border, medallion
    g.fillStyle = '#8c1c24'; g.fillRect(0, 0, w, h); g.strokeStyle = '#E8B90C'; g.lineWidth = w / 40; g.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
    g.strokeStyle = '#1F4E8C'; g.lineWidth = w / 60; g.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
    g.fillStyle = '#1F4E8C'; g.beginPath(); g.moveTo(w / 2, h * 0.2); g.lineTo(w * 0.75, h / 2); g.lineTo(w / 2, h * 0.8); g.lineTo(w * 0.25, h / 2); g.closePath(); g.fill();
    g.fillStyle = '#E8B90C'; g.beginPath(); g.moveTo(w / 2, h * 0.32); g.lineTo(w * 0.63, h / 2); g.lineTo(w / 2, h * 0.68); g.lineTo(w * 0.37, h / 2); g.closePath(); g.fill();
    g.fillStyle = '#efe6d3'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * (i % 2 ? 0.8 : 0.2), h * (i < 2 ? 0.2 : 0.8), w * 0.04, 0, Math.PI * 2); g.fill(); }
  },
  felt(g, w, h) { const R = rnd(16); g.fillStyle = CREAM; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, R, 0.08); g.fillStyle = NAVY; g.globalAlpha = 0.05; g.fillRect(0, 0, w, h); g.globalAlpha = 1; },
};
export const NAMES = Object.keys(DRAW);
export function draw(name, g, w, h) { (DRAW[name] || DRAW.felt)(g, w, h); }
const cache = new Map();
export function get(name, size = 512) {
  const k = name + '@' + size;
  if (!cache.has(k)) cache.set(k, canvasTex(size, size, (g, w, h) => draw(name, g, w, h), { repeat: 1 }));
  return cache.get(k);
}
