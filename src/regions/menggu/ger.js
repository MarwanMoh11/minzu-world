// Procedural Mongolian ger (蒙古包): 哈那 lattice, 乌尼 poles, 陶脑 crown, felt cover, south-facing door,
// furnished interior (stove, 巴根 pillars, altar, chests, beds, rugs, tea table) and exterior details
// (girth ropes, painted door, 苏力德 standard, 风马旗). Small parts are merged per material to keep draw calls low.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt } from './local.js';
import { smoke as fxSmoke } from '../../kit/fx.js';

import { LOW as MOBILE_DEV } from './local.js';
import { logTex } from '../../kit/geo.js';
export { MOBILE_DEV };

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = logTex(new THREE.CanvasTexture(c)); // logged → freed when the region unloads (core regions.js)
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// continuous 回纹 key pattern
export function meander(g, x0, y0, s, n, color, lw) {
  const P = [[0, 1], [0, 0], [1, 0], [1, 0.75], [0.25, 0.75], [0.25, 0.25], [0.75, 0.25], [0.75, 0.5], [0.5, 0.5]];
  g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'miter'; g.lineCap = 'butt';
  g.beginPath();
  for (let k = 0; k < n; k++) {
    const ox = x0 + k * s * 1.25;
    P.forEach(([px, py], i) => { const X = ox + px * s, Y = y0 + py * s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
    g.moveTo(ox - lw / 2, y0 + s); g.lineTo(ox + 1.25 * s + lw / 2, y0 + s);
  }
  g.stroke();
}

// 盘长 endless knot: an interlaced diagonal lattice closed by lobes
export function knot(g, cx, cy, s, color, lw) {
  g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4);
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  const o = [-3, -1, 1, 3].map((v) => (v * s) / 8), e = s / 2, r = s / 8;
  g.beginPath();
  for (const v of o) { g.moveTo(-e, v); g.lineTo(e, v); g.moveTo(v, -e); g.lineTo(v, e); }
  g.stroke();
  for (const [a, b] of [[0, 1], [2, 3]]) {
    const m = (o[a] + o[b]) / 2;
    for (const sgn of [-1, 1]) {
      g.beginPath(); g.arc(sgn * e, m, r, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke();
      g.beginPath(); g.arc(m, sgn * e, r, sgn > 0 ? Math.PI : 0, sgn > 0 ? Math.PI * 2 : Math.PI); g.stroke();
    }
  }
  g.restore();
}

// 祥云 cloud scroll
export function cloud(g, x, y, s, color, lw) {
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y, s, Math.PI * 0.9, Math.PI * 2.6); g.stroke();
  g.beginPath(); g.arc(x + s * 1.6, y + s * 0.3, s * 0.7, Math.PI * 1.1, Math.PI * 2.8); g.stroke();
  g.beginPath(); g.arc(x - s * 1.5, y + s * 0.35, s * 0.6, Math.PI * 0.3, Math.PI * 1.9); g.stroke();
  g.beginPath(); g.moveTo(x - s * 2.4, y + s); g.lineTo(x + s * 2.6, y + s); g.stroke();
}

function speckle(g, w, h, n, x0 = 0, y0 = 0) {
  for (let i = 0; i < n; i++) {
    const v = 90 + Math.random() * 80 | 0;
    g.fillStyle = `rgba(${v},${v - 10},${v - 30},${Math.random() * 0.07})`;
    g.fillRect(x0 + Math.random() * w, y0 + Math.random() * h, 2 + Math.random() * 5, 1 + Math.random() * 3);
  }
}

const BLUE = '#1F4E8C', GOLD = '#D9A441', RED = '#B8332B', CREAM = '#efe6d3', NAVY = '#0E2140';

export const feltWallTex = () => canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000);
  g.fillStyle = RED; g.fillRect(0, 6, w, 10);
  g.fillStyle = BLUE; g.fillRect(0, 16, w, 76);
  meander(g, 10, 28, 51.2, 16, GOLD, 6);
  g.fillStyle = RED; g.fillRect(0, 92, w, 6);
  g.fillStyle = BLUE; g.fillRect(0, h - 62, w, 40);
  g.fillStyle = GOLD;
  for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(32 + i * 64, h - 42, 9, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = RED; g.fillRect(0, h - 22, w, 5);
});

export const feltRoofTex = () => canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000);
  g.fillStyle = BLUE; g.fillRect(0, 0, w, 34);
  g.fillStyle = GOLD; g.fillRect(0, 34, w, 5);
  for (const x of [128, 384, 640, 896]) {
    g.fillStyle = BLUE; g.fillRect(x - 14, 34, 8, h); g.fillRect(x + 6, 34, 8, h);
    g.strokeStyle = BLUE; g.lineWidth = 7;
    g.beginPath(); g.arc(x - 64, 250, 24, Math.PI * 0.2, Math.PI * 1.9); g.stroke();
    g.beginPath(); g.arc(x + 64, 250, 24, Math.PI * 1.1, Math.PI * 2.8); g.stroke();
  }
  g.fillStyle = RED; g.fillRect(0, h - 104, w, 6);
  g.fillStyle = BLUE; g.fillRect(0, h - 98, w, 82);
  meander(g, 10, h - 84, 51.2, 16, GOLD, 6);
  g.fillStyle = RED; g.fillRect(0, h - 16, w, 10);
});

// painted double-door leaf: red ground, gold frame, 盘长 knot, 回纹 bands, cloud corners
const doorTex = () => canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#a92b22'; g.fillRect(0, 0, w, h);
  g.fillStyle = BLUE; g.fillRect(10, 10, w - 20, 62); g.fillRect(10, h - 72, w - 20, 62);
  meander(g, 18, 22, 32, 6, GOLD, 4);
  meander(g, 18, h - 60, 32, 6, GOLD, 4);
  g.strokeStyle = GOLD; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16);
  g.lineWidth = 3; g.strokeRect(26, 86, w - 52, h - 172);
  g.fillStyle = '#c23a2c'; g.fillRect(30, 90, w - 60, h - 180);
  knot(g, w / 2, h / 2, 104, GOLD, 7);
  g.fillStyle = BLUE; g.beginPath(); g.arc(w / 2, h / 2, 13, 0, Math.PI * 2); g.fill();
  for (const [x, y, sx, sy] of [[40, 104, 1, 1], [w - 40, 104, -1, 1], [40, h - 104, 1, -1], [w - 40, h - 104, -1, -1]]) {
    g.save(); g.translate(x, y); g.scale(sx, sy);
    g.strokeStyle = GOLD; g.lineWidth = 4;
    g.beginPath(); g.arc(14, 14, 12, Math.PI, Math.PI * 2.5); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(40, 0); g.moveTo(0, 0); g.lineTo(0, 40); g.stroke();
    g.restore();
  }
});

// ---------- shared pattern atlas (1024², canvas px regions) ----------
const AT = 1024;
export const REG = {
  chest: [0, 0, 512, 256], panel: [512, 0, 1024, 256], matt: [0, 256, 512, 512], rug: [512, 256, 1024, 512],
  pillar: [0, 512, 128, 1024], pole: [136, 512, 168, 1024], felt: [176, 512, 512, 1024], knot: [512, 512, 768, 768],
  wood: [768, 512, 1024, 768], saddle: [512, 768, 1024, 1024],
};
export const uvr = (k) => { const [x0, y0, x1, y1] = REG[k]; return [(x0 + 3) / AT, 1 - (y1 - 3) / AT, (x1 - 3) / AT, 1 - (y0 + 3) / AT]; };
let atlasTex = null;
export function getAtlas() {
  if (atlasTex) return atlasTex;
  atlasTex = canvasTex(AT, AT, (g) => {
    const clip = (k, fn) => { const [x0, y0, x1, y1] = REG[k]; g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.translate(x0, y0); fn(x1 - x0, y1 - y0); g.restore(); };
    clip('chest', (w, h) => {
      g.fillStyle = '#a3291f'; g.fillRect(0, 0, w, h);
      g.strokeStyle = GOLD; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = BLUE; g.fillRect(30, 30, w - 60, h - 60);
      g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(38, 38, w - 76, h - 76);
      knot(g, w / 2, h / 2, 120, GOLD, 7);
      cloud(g, 110, h / 2 - 8, 20, '#e8c26a', 5); cloud(g, w - 110, h / 2 - 8, 20, '#e8c26a', 5);
      g.fillStyle = GOLD;
      for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) { g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill(); }
    });
    clip('panel', (w, h) => {
      g.fillStyle = '#b8482a'; g.fillRect(0, 0, w, h);
      g.fillStyle = BLUE; g.fillRect(0, 0, w, 48); g.fillRect(0, h - 48, w, 48);
      meander(g, 6, 10, 28, 15, GOLD, 4); meander(g, 6, h - 38, 28, 15, GOLD, 4);
      g.fillStyle = '#2c6a5a'; g.fillRect(40, 66, w - 80, h - 132);
      for (let i = 0; i < 4; i++) cloud(g, 80 + i * 118, h / 2 - 6, 16, GOLD, 4);
    });
    clip('matt', (w, h) => {
      g.fillStyle = '#244f88'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500);
      g.fillStyle = CREAM; g.fillRect(14, 14, w - 28, 44); g.fillRect(14, h - 58, w - 28, 44);
      meander(g, 20, 22, 26, 15, '#b8332b', 4); meander(g, 20, h - 50, 26, 15, '#b8332b', 4);
      knot(g, w / 2, h / 2, 90, GOLD, 6);
      g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(24, 70, w - 48, h - 140);
    });
    clip('rug', (w, h) => {
      g.fillStyle = '#8c2620'; g.fillRect(0, 0, w, h);
      g.fillStyle = NAVY; g.fillRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#8c2620'; g.fillRect(48, 48, w - 96, h - 96);
      meander(g, 16, 18, 22, 18, GOLD, 4); meander(g, 16, h - 42, 22, 18, GOLD, 4);
      g.fillStyle = BLUE; g.beginPath(); g.ellipse(w / 2, h / 2, 90, 58, 0, 0, Math.PI * 2); g.fill();
      knot(g, w / 2, h / 2, 74, GOLD, 5);
      for (const x of [110, w - 110]) cloud(g, x, h / 2 - 6, 14, '#e8c26a', 4);
    });
    clip('pillar', (w, h) => {
      g.fillStyle = '#b13a26'; g.fillRect(0, 0, w, h);
      for (const y of [0, h - 70]) {
        g.fillStyle = GOLD; g.fillRect(0, y + 4, w, 10); g.fillStyle = BLUE; g.fillRect(0, y + 18, w, 36); g.fillStyle = '#2c7a5a'; g.fillRect(0, y + 56, w, 10);
      }
      g.fillStyle = BLUE; g.fillRect(14, 90, w - 28, h - 180);
      g.strokeStyle = GOLD; g.lineWidth = 6; g.beginPath();
      for (let y = 96; y < h - 96; y += 4) { const x = w / 2 + Math.sin(y * 0.035) * (w * 0.28); y === 96 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
      for (let y = 130; y < h - 120; y += 70) cloud(g, w / 2, y, 7, '#e8c26a', 3);
    });
    clip('pole', (w, h) => {
      g.fillStyle = '#c55a28'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(120,40,20,0.35)'; for (let y = 0; y < h; y += 9) g.fillRect(0, y, w, 2);
      for (const [y, c] of [[0, GOLD], [10, BLUE], [30, RED], [h - 46, RED], [h - 30, BLUE], [h - 12, GOLD]]) { g.fillStyle = c; g.fillRect(0, y, w, 14); }
    });
    clip('felt', (w, h) => {
      g.fillStyle = '#e8dcc4'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500);
      g.fillStyle = BLUE; g.fillRect(0, 0, w, 54); g.fillRect(0, h - 54, w, 54);
      meander(g, 8, 10, 30, 10, GOLD, 4); meander(g, 8, h - 44, 30, 10, GOLD, 4);
      g.strokeStyle = 'rgba(110,80,50,0.5)'; g.lineWidth = 3;
      for (let y = 90; y < h - 80; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = RED; g.fillRect(0, 60, w, 6); g.fillRect(0, h - 66, w, 6);
    });
    clip('knot', (w, h) => {
      g.fillStyle = '#8c2620'; g.fillRect(0, 0, w, h);
      g.fillStyle = NAVY; g.fillRect(12, 12, w - 24, h - 24);
      g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(22, 22, w - 44, h - 44);
      knot(g, w / 2, h / 2, 130, GOLD, 8);
    });
    clip('wood', (w, h) => {
      g.fillStyle = '#9a6a40'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${60 + Math.random() * 40},${35 + Math.random() * 20},20,${0.15 + Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 3; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 8 * Math.sin(i), w * 0.7, y - 6, w, y + 4); g.stroke(); }
    });
    clip('saddle', (w, h) => {
      g.fillStyle = BLUE; g.fillRect(0, 0, w, h);
      g.fillStyle = '#a3291f'; g.fillRect(24, 24, w - 48, h - 48);
      meander(g, 30, 4, 16, 22, GOLD, 3); meander(g, 30, h - 22, 16, 22, GOLD, 3);
      g.fillStyle = BLUE; g.fillRect(60, 60, w - 120, h - 120);
      knot(g, w / 2, h / 2, 80, GOLD, 5);
      for (const x of [130, w - 130]) cloud(g, x, h / 2 - 4, 13, '#e8c26a', 4);
    });
  });
  return atlasTex;
}

// ---------- geometry batching (one draw call per material) ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
export const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
export class Batch {
  constructor() { this.geos = []; }
  add(geo, color, m, reg) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (reg) {
      const r = uvr(reg), uv = g.attributes.uv;
      for (let i = 0; i < n; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1]));
    }
    if (m) g.applyMatrix4(m);
    _c.set(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.clearGroups();
    this.geos.push(g);
    geo.dispose();
    return this;
  }
  mesh(mat, cast = false, receive = true) {
    if (!this.geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(this.geos), mat);
    this.geos.forEach((g) => g.dispose()); this.geos = [];
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}
export const vcMat = (rough = 0.7, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, ...extra });
export const glowTex = (inner = 'rgba(255,255,255,1)') => canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});

// lathe helper: profile [[r, y], ...]
export const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

const std = (color, rough = 0.7, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

export const R = 4, H = 1.7, RC = 0.8, HC = 3.05;

// ---------- floor: boards, hearth and rugs painted into one texture (canvas top = north/-z) ----------
function floorTex(lo) {
  return canvasTex(lo ? 512 : 1024, lo ? 512 : 1024, (g, w) => {
    const k = w / 8, X = (x) => w / 2 + x * k, Z = (z) => w / 2 + z * k;
    g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < w; y += k * 0.22) {
      g.fillStyle = `rgba(${40 + Math.random() * 30},${25 + Math.random() * 15},10,0.35)`; g.fillRect(0, y, w, 2);
      g.fillStyle = `rgba(255,220,170,${Math.random() * 0.06})`; g.fillRect(0, y + 3, w, k * 0.2 - 4);
    }
    const rug = (x, z, rw, rh, base, border, fn) => {
      const x0 = X(x - rw / 2), y0 = Z(z - rh / 2), W = rw * k, Hh = rh * k;
      g.fillStyle = border; g.fillRect(x0, y0, W, Hh);
      g.fillStyle = base; g.fillRect(x0 + k * 0.12, y0 + k * 0.12, W - k * 0.24, Hh - k * 0.24);
      fn && fn(x0, y0, W, Hh);
    };
    // north rug before the altar
    rug(0, -1.75, 2.8, 1.5, '#8c2620', NAVY, (x0, y0, W, Hh) => {
      meander(g, x0 + k * 0.16, y0 + k * 0.17, k * 0.12, Math.floor((W - k * 0.3) / (k * 0.15)), GOLD, k * 0.025);
      meander(g, x0 + k * 0.16, y0 + Hh - k * 0.3, k * 0.12, Math.floor((W - k * 0.3) / (k * 0.15)), GOLD, k * 0.025);
      knot(g, x0 + W / 2, y0 + Hh / 2, k * 0.6, GOLD, k * 0.035);
      cloud(g, x0 + W * 0.2, y0 + Hh / 2, k * 0.08, '#e8c26a', k * 0.025); cloud(g, x0 + W * 0.8, y0 + Hh / 2, k * 0.08, '#e8c26a', k * 0.025);
    });
    // side rugs in front of the beds
    for (const [sx, base] of [[-1, BLUE], [1, '#2c6a5a']]) {
      rug(sx * 2.25, 0.1, 1.1, 2.4, base, RED, (x0, y0, W, Hh) => {
        g.strokeStyle = GOLD; g.lineWidth = k * 0.03; g.strokeRect(x0 + k * 0.2, y0 + k * 0.2, W - k * 0.4, Hh - k * 0.4);
        for (let i = 0; i < 3; i++) knot(g, x0 + W / 2, y0 + Hh * (0.22 + i * 0.28), k * 0.4, GOLD, k * 0.028);
      });
    }
    // quilted felt 希日德格 mat at the door
    rug(0, 2.75, 1.7, 1.0, '#e9dcc0', '#7a3a22', (x0, y0, W, Hh) => {
      g.strokeStyle = '#7a3a22'; g.lineWidth = k * 0.02;
      for (const cx of [x0 + W * 0.3, x0 + W * 0.7]) for (let r = k * 0.06; r < k * 0.32; r += k * 0.07) { g.beginPath(); g.arc(cx, y0 + Hh / 2, r, 0, Math.PI * 2); g.stroke(); }
    });
    // hearth stone under the stove
    g.fillStyle = '#56504a'; g.fillRect(X(-0.55), Z(-0.5), k * 1.1, k * 1.0);
    g.strokeStyle = '#3c3733'; g.lineWidth = 3;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(X(-0.55 + i * 0.367), Z(-0.5)); g.lineTo(X(-0.55 + i * 0.367), Z(0.5)); g.stroke(); g.beginPath(); g.moveTo(X(-0.55), Z(-0.5 + i * 0.333)); g.lineTo(X(0.55), Z(-0.5 + i * 0.333)); g.stroke(); }
  });
}

export function createGer() {
  const LO = MOBILE_DEV;
  const root = new THREE.Group();
  const paint = std('#b8452b', 0.5), gold = std(GOLD, 0.35, 0.65);
  const wood = std('#c98345', 0.7);
  const atlas = getAtlas();
  const wallTex = feltWallTex(), roofTex = feltRoofTex();
  wallTex.wrapS = roofTex.wrapS = THREE.RepeatWrapping;
  const feltWall = std('#ffffff', 1, 0, { map: wallTex, side: THREE.DoubleSide, emissive: '#ffa24a', emissiveMap: wallTex, emissiveIntensity: 0 });
  const feltRoof = std('#ffffff', 1, 0, { map: roofTex, side: THREE.DoubleSide, emissive: '#ffa24a', emissiveMap: roofTex, emissiveIntensity: 0 });
  const shadowy = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const y0 = heightAt(0, 0), gy = (x, z) => heightAt(x, z) - y0;

  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48), std('#ffffff', 0.95, 0, { map: floorTex(LO) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.03; floor.receiveShadow = true;
  root.add(floor);

  // 哈那 lattice wall
  const tilt = 0.62, N = 72;
  const slat = new THREE.BoxGeometry(0.035, (H / Math.cos(tilt)) * 0.97, 0.03);
  const lattice = new THREE.InstancedMesh(slat, wood, N * 2);
  const d = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.04;
    const aw = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(aw) < 0.2) continue;
    for (const s of [-1, 1]) {
      d.position.set(R * Math.sin(a), H / 2, R * Math.cos(a));
      d.rotation.set(0, 0, 0);
      d.lookAt(0, H / 2, 0);
      d.rotateZ(s * tilt);
      d.updateMatrix();
      lattice.setMatrixAt(k++, d.matrix);
    }
  }
  lattice.count = k;
  shadowy(lattice);
  root.add(lattice);
  for (const y of [0.06, H]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 6, 72), paint);
    ring.rotation.x = Math.PI / 2; ring.position.y = y; root.add(ring);
  }

  // 乌尼 roof poles: painted orange with banded ends (atlas strip)
  const NP = 64;
  const poleGeo = new THREE.CylinderGeometry(0.026, 0.034, 1, 5);
  poleGeo.translate(0, 0.5, 0);
  { const r = uvr('pole'), uv = poleGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1])); }
  const poleMat = std('#ffffff', 0.55, 0, { map: atlas });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, NP);
  const UP = new THREE.Vector3(0, 1, 0), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
  for (let i = 0; i < NP; i++) {
    const a = (i / NP) * Math.PI * 2;
    p0.set(R * Math.sin(a), H, R * Math.cos(a));
    p1.set(RC * Math.sin(a), HC, RC * Math.cos(a));
    const dir = p1.clone().sub(p0); const len = dir.length();
    d.position.copy(p0); d.scale.set(1, len, 1);
    d.quaternion.setFromUnitVectors(UP, dir.normalize());
    d.updateMatrix();
    poles.setMatrixAt(i, d.matrix);
  }
  shadowy(poles);
  root.add(poles);

  // 陶脑 crown
  const crown = new THREE.Group();
  crown.position.y = HC;
  const cr = new THREE.Mesh(new THREE.TorusGeometry(RC, 0.075, 8, 48), paint);
  cr.rotation.x = Math.PI / 2; crown.add(cr);
  const cr2 = new THREE.Mesh(new THREE.TorusGeometry(RC + 0.08, 0.025, 6, 48), gold);
  cr2.rotation.x = Math.PI / 2; crown.add(cr2);
  for (const ry of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(RC * 0.97, 0.03, 5, 20, Math.PI), ry % (Math.PI / 2) === 0 ? gold : paint);
    arc.rotation.y = ry; arc.scale.y = 0.55; crown.add(arc);
  }
  crown.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.add(crown);

  // ---------- interior (merged) ----------
  const bW = new Batch(), bM = LO ? bW : new Batch(), bA = new Batch(), bG = new Batch();
  const seg = LO ? 8 : 14;
  const IRON = '#2b2623', BRASS = '#c8913a', COPPER = '#b8673a', SILVER = '#c9c6c0';
  const polar = (a, r, y = 0) => T(r * Math.sin(a), y, r * Math.cos(a), 0, a, 0); // local +z faces outward

  // iron stove on legs, glowing grate, kettle, chimney through the 陶脑
  const sy = 0.2;
  bM.add(new THREE.BoxGeometry(0.62, 0.42, 0.52), IRON, T(0, sy + 0.21, 0));
  bM.add(new THREE.BoxGeometry(0.68, 0.035, 0.58), '#1d1a18', T(0, sy + 0.43, 0));
  for (const [x, z] of [[-0.27, -0.22], [0.27, -0.22], [-0.27, 0.22], [0.27, 0.22]]) bM.add(new THREE.CylinderGeometry(0.025, 0.03, sy, 5), IRON, T(x, sy / 2, z));
  bM.add(new THREE.BoxGeometry(0.34, 0.2, 0.02), '#3a332e', T(0, sy + 0.2, 0.265));
  bG.add(new THREE.PlaneGeometry(0.26, 0.12), '#ff7a26', T(0, sy + 0.2, 0.277));
  bG.add(new THREE.PlaneGeometry(0.2, 0.025), '#ffb347', T(0, sy + 0.36, 0.262));
  bM.add(lathe([[0, 0], [0.12, 0.01], [0.13, 0.08], [0.1, 0.16], [0.05, 0.19], [0.03, 0.22], [0, 0.22]], seg), COPPER, T(0.17, sy + 0.45, 0.12));
  bM.add(new THREE.CylinderGeometry(0.012, 0.02, 0.14, 5), COPPER, T(0.28, sy + 0.55, 0.12, 0, 0, -0.9));
  const chimY0 = sy + 0.44, chimY1 = HC + 0.95;
  bM.add(new THREE.CylinderGeometry(0.065, 0.065, chimY1 - chimY0, 10), IRON, T(0, (chimY0 + chimY1) / 2, -0.1));
  bM.add(new THREE.ConeGeometry(0.16, 0.12, 10), IRON, T(0, chimY1 + 0.14, -0.1));
  for (let i = 0; i < 3; i++) bM.add(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 3), IRON, T(Math.cos(i * 2.1) * 0.06, chimY1 + 0.05, -0.1 + Math.sin(i * 2.1) * 0.06));
  bM.add(new THREE.TorusGeometry(0.07, 0.012, 4, 12), '#4a3f38', T(0, HC - 0.2, -0.1, Math.PI / 2));

  // two decorated 巴根 pillars with gilded capitals
  for (const x of [-0.6, 0.6]) {
    bA.add(new THREE.CylinderGeometry(0.065, 0.075, HC - 0.2, seg), '#ffffff', T(x, (HC - 0.2) / 2 + 0.06, -0.12), 'pillar');
    bW.add(new THREE.BoxGeometry(0.2, 0.1, 0.2), '#2c4f7a', T(x, 0.08, -0.12));
    bW.add(new THREE.BoxGeometry(0.26, 0.12, 0.16), GOLD, T(x, HC - 0.12, -0.12));
    bW.add(new THREE.BoxGeometry(0.4, 0.06, 0.12), '#b13a26', T(x, HC - 0.03, -0.12));
  }

  // low tea table with copper milk-tea pot, bowls, dairy foods
  const tz = -1.55;
  bA.add(new THREE.BoxGeometry(0.95, 0.05, 0.56), '#ffffff', T(0, 0.33, tz), 'knot');
  bA.add(new THREE.BoxGeometry(0.88, 0.09, 0.5), '#ffffff', T(0, 0.27, tz), 'panel');
  for (const [x, z] of [[-0.42, -0.23], [0.42, -0.23], [-0.42, 0.23], [0.42, 0.23]]) bW.add(new THREE.BoxGeometry(0.05, 0.24, 0.05), '#a83a24', T(x, 0.12, tz + z));
  bM.add(lathe([[0, 0], [0.09, 0], [0.1, 0.03], [0.075, 0.12], [0.065, 0.24], [0.08, 0.3], [0.06, 0.33], [0, 0.34]], seg), COPPER, T(-0.22, 0.355, tz - 0.05));
  bM.add(new THREE.ConeGeometry(0.03, 0.04, 6), BRASS, T(-0.22, 0.71, tz - 0.05));
  bM.add(new THREE.CylinderGeometry(0.012, 0.022, 0.2, 5), COPPER, T(-0.11, 0.53, tz - 0.05, 0, 0, -0.75));
  bM.add(new THREE.TorusGeometry(0.07, 0.012, 4, 10, Math.PI), BRASS, T(-0.31, 0.53, tz - 0.05, 0, 0, Math.PI / 2));
  const bowls = LO ? [[0.08, 0.1], [0.3, -0.1]] : [[0.05, 0.14], [0.25, 0.15], [0.12, -0.12], [0.34, -0.1]];
  for (const [x, z] of bowls) {
    bW.add(lathe([[0, 0], [0.04, 0], [0.06, 0.04], [0.065, 0.06], [0.058, 0.06], [0.05, 0.035], [0, 0.03]], 10), '#7a4a2a', T(x, 0.355, tz + z));
    bM.add(new THREE.TorusGeometry(0.062, 0.006, 3, 12), SILVER, T(x, 0.414, tz + z, Math.PI / 2));
    bW.add(new THREE.CircleGeometry(0.055, 10), '#e6d3b0', T(x, 0.405, tz + z, -Math.PI / 2));
  }
  if (!LO) {
    bM.add(new THREE.CylinderGeometry(0.13, 0.11, 0.025, 14), SILVER, T(0.12, 0.37, tz + 0.02));
    for (let i = 0; i < 7; i++) bW.add(new THREE.BoxGeometry(0.05, 0.03, 0.035), i % 2 ? '#f3ead2' : '#e2c890', T(0.07 + (i % 3) * 0.05, 0.395 + Math.floor(i / 3) * 0.03, tz + 0.0 + ((i * 7) % 3) * 0.03, 0, i));
  }

  // altar at the north (back) wall: painted cabinet, framed image with blue 哈达, butter lamps
  const altarM = polar(Math.PI, R - 0.42);
  const am = (x, y, z, rx, ry, rz) => mul(altarM, T(x, y, z, rx, ry, rz));
  bA.add(new THREE.BoxGeometry(1.3, 0.72, 0.42), '#ffffff', am(0, 0.36, 0), 'chest');
  bW.add(new THREE.BoxGeometry(1.36, 0.04, 0.46), '#7a2a1e', am(0, 0.74, 0));
  bA.add(new THREE.BoxGeometry(0.46, 0.56, 0.04), '#ffffff', am(0, 1.06, 0.08, -0.12), 'knot');
  bW.add(new THREE.BoxGeometry(0.52, 0.62, 0.03), GOLD, am(0, 1.06, 0.1, -0.12));
  bW.add(new THREE.BoxGeometry(0.62, 0.05, 0.12), '#6aa6d8', am(0, 1.37, 0.04, -0.12));
  for (const x of [-0.31, 0.31]) bW.add(new THREE.BoxGeometry(0.1, 0.5, 0.012), '#7fb4e0', am(x, 1.12, -0.05, 0.05, 0, x > 0 ? 0.08 : -0.08));
  for (const x of LO ? [-0.42, 0.42] : [-0.48, -0.36, 0.36, 0.48]) {
    bM.add(lathe([[0, 0], [0.035, 0], [0.012, 0.03], [0.012, 0.07], [0.04, 0.09], [0.045, 0.12], [0, 0.11]], 8), BRASS, am(x, 0.76, -0.08));
    bG.add(new THREE.ConeGeometry(0.016, 0.06, 5), '#ffc26a', am(x, 0.91, -0.08));
  }
  if (!LO) for (const x of [-0.18, 0.18]) bM.add(lathe([[0, 0], [0.03, 0], [0.05, 0.04], [0, 0.03]], 8), SILVER, am(x, 0.76, -0.12));

  // painted chests flanking the altar, quilts stacked on one
  for (const a of [Math.PI - 0.62, Math.PI + 0.62]) {
    const cm = polar(a, R - 0.42);
    bA.add(new THREE.BoxGeometry(1.0, 0.58, 0.44), '#ffffff', mul(cm, T(0, 0.29, 0)), 'chest');
    bW.add(new THREE.BoxGeometry(1.04, 0.04, 0.48), '#7a2a1e', mul(cm, T(0, 0.6, 0)));
    if (a < Math.PI) ['#c23a2c', '#2b5f9e', '#d9a441', '#2c7a5a'].slice(0, LO ? 2 : 4).forEach((c, i) => bW.add(new THREE.BoxGeometry(0.8 - i * 0.04, 0.09, 0.38), c, mul(cm, T(0, 0.67 + i * 0.09, 0))));
  }

  // beds along the east and west walls
  for (const a of [Math.PI / 2 + 0.2, -Math.PI / 2 - 0.2]) {
    const bm = polar(a, R - 0.5);
    const B = (geo, c, x, y, z, reg, rx = 0, ry = 0, rz = 0) => (reg ? bA : bW).add(geo, c, mul(bm, T(x, y, z, rx, ry, rz)), reg);
    B(new THREE.BoxGeometry(1.9, 0.3, 0.78), '#ffffff', 0, 0.15, 0, 'panel');
    B(new THREE.BoxGeometry(1.86, 0.1, 0.74), '#ffffff', 0, 0.35, 0, 'matt');
    B(new THREE.BoxGeometry(1.94, 0.06, 0.12), '#a83a24', 0, 0.62, 0.36, null);
    const head = a > 0 ? -1 : 1; // pillows toward the north
    B(new THREE.BoxGeometry(0.3, 0.12, 0.5), '#e9dcc0', head * 0.72, 0.46, 0, null);
    if (!LO) {
      B(new THREE.BoxGeometry(0.28, 0.11, 0.46), '#c23a2c', head * 0.72, 0.56, 0, null);
      B(new THREE.BoxGeometry(0.5, 0.14, 0.7), '#ffffff', -head * 0.62, 0.47, 0, 'rug');
    }
  }

  if (!LO) {
    // east (kitchen) side by the door: cupboard and water bucket; west side: bow and quiver on the lattice
    const em = polar(0.95, R - 0.32);
    bA.add(new THREE.BoxGeometry(0.8, 1.0, 0.36), '#ffffff', mul(em, T(0, 0.5, 0)), 'chest');
    bW.add(new THREE.BoxGeometry(0.84, 0.04, 0.4), '#7a2a1e', mul(em, T(0, 1.02, 0)));
    bW.add(lathe([[0, 0], [0.16, 0], [0.19, 0.4], [0.17, 0.4], [0.15, 0.03], [0, 0.03]], 12), '#8a5a34', mul(polar(0.62, R - 0.4), T(0, 0, 0)));
    bM.add(new THREE.TorusGeometry(0.185, 0.008, 3, 14), IRON, mul(polar(0.62, R - 0.4), T(0, 0.3, 0, Math.PI / 2)));
    const wm = polar(-1.0, R - 0.14);
    bW.add(new THREE.TorusGeometry(0.55, 0.014, 4, 18, Math.PI * 0.8), '#5a3a22', mul(wm, T(0, 1.15, 0, 0, 0, Math.PI * 0.6)));
    bW.add(new THREE.CylinderGeometry(0.004, 0.004, 0.88, 3), '#d8cfb8', mul(wm, T(0.0, 1.28, 0.02, 0, 0, Math.PI / 2 - 0.3)));
    bA.add(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 8), '#ffffff', mul(polar(-1.22, R - 0.15), T(0, 1.0, 0, 0, 0, 0.2)), 'saddle');
  }

  // ---------- exterior ----------
  // 苏力德 Sulde standard + 风马旗 string, west of the door (camp side)
  const sx = -2.0, sz = 5.3, sY = gy(sx, sz);
  bW.add(new THREE.CylinderGeometry(0.34, 0.4, 0.42, LO ? 10 : 16), '#ece6da', T(sx, sY + 0.21, sz));
  bW.add(new THREE.CylinderGeometry(0.345, 0.345, 0.08, LO ? 10 : 16), BLUE, T(sx, sY + 0.34, sz));
  bW.add(new THREE.CylinderGeometry(0.03, 0.035, 3.0, 6), '#8a2a1e', T(sx, sY + 1.9, sz));
  bW.add(new THREE.ConeGeometry(0.2, 0.42, LO ? 10 : 16, 1, true), '#151210', T(sx, sY + 3.2, sz));
  bW.add(new THREE.ConeGeometry(0.13, 0.3, LO ? 8 : 12, 1, true), '#2a2420', T(sx, sY + 3.34, sz));
  bM.add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), BRASS, T(sx, sY + 3.42, sz));
  bM.add(new THREE.ConeGeometry(0.045, 0.42, 4), '#d8d4cc', T(sx, sY + 3.66, sz));
  for (const s of [-1, 1]) bM.add(new THREE.ConeGeometry(0.025, 0.2, 4), '#d8d4cc', T(sx + s * 0.07, sY + 3.55, sz, 0, 0, -s * 0.35));
  {
    const a0 = new THREE.Vector3(sx, sY + 2.45, sz), stake = new THREE.Vector3(-3.6, gy(-3.6, 7.0), 7.0);
    bW.add(new THREE.CylinderGeometry(0.025, 0.03, 1.3, 5), '#6a4a2a', T(stake.x, stake.y + 0.65, stake.z));
    const a1 = stake.clone().setY(stake.y + 1.25);
    const cols = ['#2b5fae', '#f4f1ea', '#c8322b', '#2f8a4a', '#e8b832'];
    const nF = LO ? 8 : 12;
    const dirv = a1.clone().sub(a0), len = dirv.length();
    const yaw = Math.atan2(-(a1.z - a0.z), a1.x - a0.x);
    bW.add(new THREE.CylinderGeometry(0.005, 0.005, len, 3), '#d8cfb8', (() => { const m = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromUnitVectors(UP, dirv.clone().normalize()); return m.compose(a0.clone().lerp(a1, 0.5).setY((a0.y + a1.y) / 2 - 0.08), q, new THREE.Vector3(1, 1, 1)); })());
    for (let i = 0; i < nF; i++) {
      const f = (i + 0.5) / nF, p = a0.clone().lerp(a1, f); p.y -= Math.sin(Math.PI * f) * 0.16 + 0.15;
      bW.add(new THREE.PlaneGeometry(0.2, 0.26), cols[i % 5], T(p.x, p.y, p.z, 0.08 * Math.sin(i * 1.7), yaw, 0.06 * Math.sin(i * 2.3)));
    }
  }

  const interiorMat = vcMat(0.72, 0, { side: THREE.DoubleSide });
  const atlasMat = vcMat(0.6, 0, { map: atlas });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  const interior = new THREE.Group();
  interior.add(bW.mesh(interiorMat, !LO), bA.mesh(atlasMat, !LO), bG.mesh(glowMat));
  if (!LO) interior.add(bM.mesh(vcMat(0.4, 0.7), true));
  root.add(interior);

  // lashing ropes: three girth bands round the wall + ropes down the roof (hidden while exploded)
  const bR = new Batch();
  const gapR = 0.19;
  for (const y of [0.42, 0.98, 1.5]) bR.add(new THREE.TorusGeometry(R + 0.095, 0.02, 4, LO ? 48 : 80, Math.PI * 2 - gapR * 2), '#3d2f22', T(0, y, 0, Math.PI / 2, 0, Math.PI / 2 + gapR));
  bR.add(new THREE.TorusGeometry(R + 0.36, 0.024, 4, LO ? 48 : 80), '#3d2f22', T(0, H - 0.1, 0, Math.PI / 2));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8 + 0.1;
    const q0 = new THREE.Vector3((RC + 0.12) * Math.sin(a), HC + 0.12, (RC + 0.12) * Math.cos(a));
    const q1 = new THREE.Vector3((R + 0.4) * Math.sin(a + 0.25), H - 0.06, (R + 0.4) * Math.cos(a + 0.25));
    const dv = q1.clone().sub(q0);
    bR.add(new THREE.CylinderGeometry(0.018, 0.018, dv.length(), 4), '#3d2f22', new THREE.Matrix4().compose(q0.clone().lerp(q1, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, dv.normalize()), new THREE.Vector3(1, 1, 1)));
  }
  const ropes = bR.mesh(vcMat(0.9), !LO);
  root.add(ropes);

  // felt walls in explodable pieces (door gap at a=0, i.e. facing south / +z)
  const gap = 0.2, nW = 8, wLen = (Math.PI * 2 - gap * 2) / nW;
  const wallPieces = [];
  for (let i = 0; i < nW; i++) {
    const pivot = new THREE.Group(); pivot.rotation.y = gap + wLen * (i + 0.5);
    const g = new THREE.CylinderGeometry(R + 0.07, R + 0.07, H + 0.05, 10, 1, true, -wLen / 2, wLen);
    g.translate(0, 0, -R);
    const m = shadowy(new THREE.Mesh(g, feltWall));
    m.position.set(0, H / 2, R);
    pivot.add(m); root.add(pivot); wallPieces.push(m);
  }
  const roofPieces = [];
  const nR = 8, rLen = (Math.PI * 2) / nR, rb = R + 0.34, rt = RC + 0.06, yb = H - 0.08, yt = HC + 0.07, rm = (rb + rt) / 2, ym = (yb + yt) / 2;
  for (let i = 0; i < nR; i++) {
    const pivot = new THREE.Group(); pivot.rotation.y = rLen * (i + 0.5) + 0.1;
    const g = new THREE.CylinderGeometry(rt, rb, yt - yb, 10, 1, true, -rLen / 2, rLen);
    g.translate(0, 0, -rm);
    const m = shadowy(new THREE.Mesh(g, feltRoof));
    m.position.set(0, ym, rm);
    pivot.add(m); root.add(pivot); roofPieces.push(m);
  }
  const over = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.07, R + 0.07, H - 1.52, 6, 1, true, -gap, gap * 2), feltWall);
  over.position.y = (H + 1.52) / 2; root.add(over);

  // painted double door in a carved frame
  const doorMat = std('#ffffff', 0.5, 0, { map: doorTex() });
  const frameMat = std('#ffffff', 0.55, 0, { map: atlas });
  const frame = new THREE.Group(); frame.position.z = R + 0.02;
  const fb = new Batch();
  for (const x of [-0.56, 0.56]) fb.add(new THREE.BoxGeometry(0.11, 1.55, 0.14), '#ffffff', T(x, 0.775, 0), 'pillar');
  fb.add(new THREE.BoxGeometry(1.3, 0.14, 0.16), '#ffffff', T(0, 1.52, 0), 'panel');
  fb.add(new THREE.BoxGeometry(1.25, 0.08, 0.2), '#ffffff', T(0, 0.04, 0), 'panel');
  const fm = fb.mesh(frameMat, true); frame.add(fm);
  const lt = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.03, 0.18), gold); lt.position.y = 1.605; frame.add(lt);
  const doors = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(s * 0.5, 0, 0);
    const leaf = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.42, 0.05), doorMat));
    leaf.position.set(-s * 0.25, 0.79, 0);
    if (s > 0) leaf.scale.x = -1;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 4, 12), gold);
    ring.position.set(-s * 0.44, 0.8, 0.035); if (!LO) leaf.add(ring);
    hinge.add(leaf); frame.add(hinge); doors.push({ hinge, s });
  }
  root.add(frame);

  // warm doorway glow + light spill on the ground (night)
  const doorGlowTex = canvasTex(64, 128, (g) => {
    const gr = g.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0.15)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    const gx = g.createLinearGradient(0, 0, 64, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0.6)'); gx.addColorStop(0.25, 'rgba(0,0,0,0)'); gx.addColorStop(0.75, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, 64, 128);
  });
  const doorGlowMat = new THREE.MeshBasicMaterial({ map: doorGlowTex, color: '#ff9a48', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.44), doorGlowMat);
  doorGlow.position.set(0, 0.8, R - 0.12); root.add(doorGlow);
  const spillTex = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 0, 4, 64, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(44, 0); g.lineTo(84, 0); g.lineTo(128, 128); g.lineTo(0, 128); g.closePath(); g.fill();
  });
  const spillMat = new THREE.MeshBasicMaterial({ map: spillTex, color: '#ffa04a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), spillMat);
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, gy(0, R + 1.6) + 0.06, R + 1.62); root.add(spill);
  // 陶脑 / chimney glow sprites
  const gt = glowTex();
  const toonoGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: '#ffb46a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  toonoGlow.position.set(0, HC + 0.3, 0); toonoGlow.scale.set(2.6, 1.6, 1); root.add(toonoGlow);
  const chimGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: '#ff8a3a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  chimGlow.position.set(0, chimY1 + 0.05, -0.1); chimGlow.scale.set(0.7, 0.7, 1); root.add(chimGlow);

  const inner = new THREE.PointLight('#ffae5c', 0, 14, 1.6);
  inner.position.set(0, 1.5, 0.4);
  root.add(inner);

  // chimney smoke (starts at the chimney cap, drifts downwind)
  const smokeTex = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const smoke = [];
  const nS = 0;   // one kit smoke Points system instead of 22 sprites (1 draw call)
  const smokePts = true ? fxSmoke({ count: LO ? 22 : 40, color: '#cfc6b8', rise: 5.5, spread: 0.6, size: 1.1, life: 8, opacity: 0.32, wind: [0.55, -0.22], seed: 9 }) : null;
  if (smokePts) { smokePts.points.position.set(0, HC + 1.0, -0.1); root.add(smokePts.points); }
  for (let i = 0; i < nS; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#cfc6b8', transparent: true, depthWrite: false, opacity: 0 }));
    sp.userData.ph = i / nS; root.add(sp); smoke.push(sp);
  }

  const anchors = {
    hana: new THREE.Vector3(R * Math.sin(2.2), 1.0, R * Math.cos(2.2)),
    uni: new THREE.Vector3(((R + RC) / 2) * Math.sin(-1.7), (H + HC) / 2, ((R + RC) / 2) * Math.cos(-1.7)),
    toono: new THREE.Vector3(0, HC + 0.35, 0),
    felt: roofPieces[3],
    door: new THREE.Vector3(0, 1.85, R + 0.3),
    stove: new THREE.Vector3(0, 0.75, 0),
  };

  root.userData.hotspot = 'ger';
  root.userData.interior = interior;
  let p = 0, nightNow = 0;
  const setDoors = () => doors.forEach(({ hinge, s }) => { hinge.rotation.y = -s * (p * 1.5 + (1 - p) * nightNow * 0.55); });
  function setOpen(v) {
    p = v;
    const e = v;
    wallPieces.forEach((m, i) => {
      const w = Math.min(1, Math.max(0, e * 1.3 - (i % 2) * 0.15));
      m.position.z = R + w * 2.6;
      m.position.y = H / 2 - w * 0.1;
      m.rotation.x = w * 0.55;
    });
    roofPieces.forEach((m, i) => {
      const w = Math.min(1, Math.max(0, e * 1.25 - (i % 3) * 0.1));
      m.position.y = ym + w * 3.3;
      m.position.z = rm + w * 1.9;
      m.rotation.x = -w * 0.3;
    });
    ropes.visible = e < 0.01;
    setDoors();
  }

  function update(t, night) {
    nightNow = night;
    const glow = night * 0.6;
    feltWall.emissiveIntensity = glow; feltRoof.emissiveIntensity = glow * 0.75;
    const fl = 0.88 + 0.07 * Math.sin(t * 11.3) + 0.05 * Math.sin(t * 23.7 + 1.1);
    inner.intensity = (night * 9 + p * 4 + 0.6) * fl;
    glowMat.color.setScalar(0.75 + 0.35 * fl);
    doorGlowMat.opacity = night * 0.32 * (1 - p) * fl;
    spillMat.opacity = night * 0.42 * fl;
    toonoGlow.material.opacity = night * 0.5 * (1 - p);
    chimGlow.material.opacity = night * 0.75 * fl;
    setDoors();
    smoke.forEach((sp) => {
      const f = (t * 0.07 + sp.userData.ph) % 1;
      sp.position.set(f * f * 3.2 + Math.sin(t + f * 9) * 0.15, HC + 1.05 + f * 5.5, -0.1 - f * 1.2);
      const s = 0.4 + f * 2.8; sp.scale.set(s, s, s);
      sp.material.opacity = Math.sin(Math.PI * Math.min(1, f * 1.4)) * 0.28 * (1 - p * 0.7);
      const warm = night * Math.max(0, 1 - f * 4) * 0.5;
      sp.material.color.setRGB(0.81 - night * 0.6 + warm, 0.78 - night * 0.6 + warm * 0.55, 0.72 - night * 0.55 + warm * 0.2);
    });
  }

  // draw-call diet (minzu-world phone budget): while closed, the 8+8 felt pieces show as two merged shells;
  // everything that never moves is merged per material.
  const shellOf = (pieces, mat) => {
    const gs = pieces.map((m) => { m.parent.updateMatrix(); m.updateMatrix(); return m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(m.parent.matrix, m.matrix)); });
    const sh = shadowy(new THREE.Mesh(mergeGeometries(gs, false), mat)); root.add(sh); return sh;
  };
  let wallShell = null, roofShell = null;
  const keep = new Set([...wallPieces.map((m) => m.parent), ...roofPieces.map((m) => m.parent), ...doors.map((d) => d.hinge), ropes, interior, over, floor]);
  setOpen(0);
  wallShell = shellOf([...wallPieces, over], feltWall); roofShell = shellOf(roofPieces, feltRoof);
  wallShell.name = 'wall-shell'; roofShell.name = 'roof-shell';
  keep.add(wallShell); keep.add(roofShell);
  // closed by day the wall-top ropes, lattice and poles are hidden under the felt anyway: bake all static parts
  // into one vertex-colour + one atlas mesh (phones: gold goes in too; desktop keeps its metallic gold)
  // phones: the interior batches also hold outside parts (chimney, flag line, post) — bake them in with the rest;
  // only the glow batch stays in `interior` (shown while open / at night)
  if (LO) for (const o of [...interior.children]) if (o.material !== glowMat) root.attach(o);
  const baked = bakeStatic(root, keep, { atlas, keepMetal: !LO, cast: !LO });
  collapseStatic(root, keep, LO);
  // phones: ropes ride in a second copy of the baked mesh (shown while closed) and the two door leaves show as one
  // mesh while shut by day → 3 draw calls fewer; the moving originals take over when the ger opens / doors swing at night
  let plainOpen = null, plainClosed = null, doorsShut = null;
  if (LO) {
    plainOpen = baked.find((m) => m.name === 'baked-plain');
    const rg = ropes.geometry.index ? ropes.geometry.toNonIndexed() : ropes.geometry;
    const cg = plainOpen && mergeGeometries([plainOpen.geometry, rg], false);
    if (cg) { plainClosed = new THREE.Mesh(cg, plainOpen.material); plainClosed.name = 'baked-plain-closed'; plainClosed.receiveShadow = true; root.add(plainClosed); }
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(frame.matrixWorld).invert(), dg = [];
    for (const { hinge } of doors) hinge.traverse((o) => { if (o.isMesh && o.material === doorMat) { const mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), g = o.geometry.clone().applyMatrix4(mw); if (mw.determinant() < 0) flipWinding(g); dg.push(g); } });
    const dm = dg.length === 2 && mergeGeometries(dg, false);
    if (dm) { doorsShut = new THREE.Mesh(dm, doorMat); doorsShut.name = 'doors-shut'; frame.add(doorsShut); }
  }
  const setShell = () => {
    const closed = p < 0.002;
    wallShell.visible = roofShell.visible = closed; over.visible = !closed;
    // phones: doors shut by day + closed felt → the glow batch inside cannot be seen (draw calls)
    // phones (integ budget pass): doors stay shut at night too — the door-glow quad carries the warm light, and the glow batch,
    // floor and two separate leaves (+3 draw calls) only show once the ger is opened from its card
    if (LO) interior.visible = !closed;
    if (LO) {
      const shut = closed;
      doorGlow.position.z = shut ? R + 0.07 : R - 0.12;   // shut: the warm glow sits on the closed leaves
      floor.visible = !shut;
      if (plainClosed) { plainClosed.visible = closed; plainOpen.visible = !closed; ropes.visible = false; }
      if (doorsShut) { doorsShut.visible = shut; for (const d of doors) d.hinge.visible = !shut; }
    }
    wallPieces.forEach((m) => { m.visible = !closed; }); roofPieces.forEach((m) => { m.visible = !closed; });
  };
  const setOpen0 = setOpen, update0 = update;
  const setOpenX = (v) => { setOpen0(v); setShell(); };
  const updateX = (t, night) => {
    update0(t, night); if (smokePts) smokePts.update(t); setShell();
    for (const m of [doorGlow, spill, toonoGlow, chimGlow]) m.visible = m.material.opacity > 0.005;   // zero-opacity glows cost draw calls
    if (LO) { spill.visible = toonoGlow.visible = chimGlow.visible = false; if (smokePts) smokePts.points.visible = !farLod && night < 0.5; }   // phones at night: door glow + felt glow carry it
  };
  setShell();
  // lod 1 (seen from beyond R + 30 m): only the felt shells + baked frame/crown read — hide the small parts
  const small = [ropes, frame, ...root.children.filter((o) => o.name === 'baked-atlas'), smokePts && smokePts.points].filter(Boolean);
  let farLod = false;
  const ropesVis = () => { ropes.visible = !farLod && p < 0.01 && !plainClosed; };
  const updateL = (t, night) => { updateX(t, night); if (farLod) { if (LO) interior.visible = false; floor.visible = false; for (const o of small) o.visible = false; } else ropesVis(); };
  const setLod = (l) => { farLod = l > 0; for (const o of small) o.visible = !farLod; floor.visible = !farLod; ropesVis(); setShell(); };
  return { root, setOpen: setOpenX, update: updateL, setLod, anchors, feltWall, feltRoof };
}

// a simplified ger for the distant camp, sharing the glowing felt materials
export function createDistantGer(feltWall, feltRoof) {
  const g = new THREE.Group();
  const wall = new THREE.CylinderGeometry(R, R, H, 28, 1, true);
  const roof = new THREE.CylinderGeometry(RC, R + 0.3, HC - H + 0.1, 28, 1, true);
  for (const geo of [wall, roof]) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 8); }
  const w = new THREE.Mesh(wall, feltWall); w.position.y = H / 2;
  const r = new THREE.Mesh(roof, feltRoof); r.position.y = H + (HC - H) / 2 - 0.05;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, 0.12, 20), std('#b8452b'));
  cap.position.y = HC;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 0.1), std(RED, 0.5, 0, { emissive: '#ff8a3a', emissiveIntensity: 0 }));
  door.position.set(0, 0.7, R);
  g.add(w, r, cap, door);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.door = door;
  return g;
}

/** Merge every mesh under `root` that is not (inside) a `keep` object, per material + attribute layout, in root space. */
export function collapseStatic(root, keep, noShadowKey = false) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map(), victims = [];
  const visit = (o) => {
    if (keep.has(o)) return;
    if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.visible && !o.children.length) {
      const g = o.geometry, key = o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + !!g.index + '|' + (noShadowKey ? '' : o.castShadow + '' + o.receiveShadow);
      if (!groups.has(key)) groups.set(key, { mat: o.material, list: [], cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder });
      groups.get(key).list.push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
      victims.push(o);
    }
    for (const c of [...o.children]) visit(c);
  };
  for (const c of [...root.children]) visit(c);
  for (const gr of groups.values()) {
    if (gr.list.length < 2) { gr.skip = true; continue; }
    const geo = mergeGeometries(gr.list, false);
    if (!geo) { gr.skip = true; continue; }
    const m = new THREE.Mesh(geo, gr.mat); m.castShadow = gr.cast; m.receiveShadow = gr.recv; m.renderOrder = gr.order;
    root.add(m); gr.done = true;
  }
  for (const o of victims) {
    const g = o.geometry, key = o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + !!g.index + '|' + (noShadowKey ? '' : o.castShadow + '' + o.receiveShadow);
    if (groups.get(key).done) { o.parent.remove(o); g.dispose(); }
  }
}

/** Phone draw-call diet: bake every static, untextured (or atlas-textured) mesh under `root` — InstancedMeshes
 *  expanded — into ONE vertex-colour mesh per texture (material colour baked into the vertex colours).
 *  Skips `keep` subtrees, skinned / transparent / custom-shader / emissive meshes and other textures.
 *  opts: { atlas, keepMetal (leave metalness > 0.3 materials alone), cast, rough } → the merged meshes. */
export function bakeStatic(root, keep, opts = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(), victims = [], M = new THREE.Matrix4(), IM = new THREE.Matrix4(), col = new THREE.Color();
  const ok = (m) => m && !Array.isArray(m) && (m.isMeshStandardMaterial || m.isMeshLambertMaterial) && !m.transparent && !m.isShaderMaterial
    && (!m.onBeforeCompile || m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile) && !m.emissiveMap
    && !(m.emissiveIntensity > 0 && m.emissive && m.emissive.getHex()) && (!m.map || m.map === opts.atlas) && !(opts.keepMetal && m.metalness > 0.3);
  const push = (key, src, mw, mat, cast, ic, o) => {
    const ni = src.index ? src.toNonIndexed() : src;
    if (!ni.attributes.normal) ni.computeVertexNormals();
    const n = ni.attributes.position.count, A = ni.attributes, vc = mat.vertexColors && A.color;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), c = new Float32Array(n * 3);
    col.copy(mat.color); if (ic) col.multiply(ic);
    for (let i = 0; i < n; i++) {   // fixed Float32 layout (handles interleaved / normalized sources) → merges never fail
      P[i * 3] = A.position.getX(i); P[i * 3 + 1] = A.position.getY(i); P[i * 3 + 2] = A.position.getZ(i);
      N[i * 3] = A.normal.getX(i); N[i * 3 + 1] = A.normal.getY(i); N[i * 3 + 2] = A.normal.getZ(i);
      if (A.uv) { UV[i * 2] = A.uv.getX(i); UV[i * 2 + 1] = A.uv.getY(i); }
      c[i * 3] = col.r * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = col.g * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = col.b * (vc ? vc.getZ(i) : 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.applyMatrix4(mw);
    if (mw.determinant() < 0) flipWinding(g);   // mirrored parts keep facing out
    if (mat.side === THREE.BackSide) { const ix = []; for (let i = 0; i < n; i += 3) ix.push(i, i + 2, i + 1); g.setIndex(ix); }
    if (!buckets.has(key)) buckets.set(key, { geos: [], cast: false, dbl: false, src: new Set() });
    const bk = buckets.get(key); bk.geos.push(g); bk.cast ||= cast; bk.dbl ||= mat.side === THREE.DoubleSide; bk.src.add(o);
  };
  const visit = (o) => {
    if (keep.has(o) || !o.visible) return;
    if (o.isMesh && !o.isSkinnedMesh && ok(o.material) && o.geometry.attributes.position) {
      const key = o.material.map ? 'atlas' : 'plain', base = M.multiplyMatrices(inv, o.matrixWorld).clone();
      const ic = o.instanceColor ? new THREE.Color() : null;
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, IM); if (ic) o.getColorAt(i, ic); push(key, o.geometry, base.clone().multiply(IM), o.material, o.castShadow, ic, o); }
      else push(key, o.geometry, base, o.material, o.castShadow, null, o);
    }
    for (const ch of [...o.children]) visit(ch);
  };
  for (const ch of [...root.children]) visit(ch);
  const out = [];
  for (const [key, bk] of buckets) {
    if (bk.geos.some((g) => g.index)) bk.geos.forEach((g, i) => { if (g.index) bk.geos[i] = g.toNonIndexed(); });
    const geo = mergeGeometries(bk.geos, false);
    bk.geos.forEach((g) => g.dispose());
    if (!geo) continue;   // sources stay in place
    victims.push(...bk.src);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.rough ?? 0.7, map: key === 'atlas' ? opts.atlas : null, side: bk.dbl ? THREE.DoubleSide : THREE.FrontSide });
    const m = new THREE.Mesh(geo, mat); m.name = 'baked-' + key;
    m.castShadow = !!opts.cast && bk.cast; m.receiveShadow = true;
    root.add(m); out.push(m);
  }
  for (const o of victims) o.removeFromParent();   // geometries may be shared: leave them to GC
  return out;
}

/** Phones cap animated hero rigs at 3 (PHONE_CAPS.heroRigsPerRegion): freeze a posed SkinnedMesh into a static Mesh
 *  (current pose baked into the vertices) parented to `into` (default: its own parent), e.g. a rider onto the horse's
 *  body bone so it still rides along. Returns the static mesh; the skinned one is removed. */
export function bakeSkinned(sk, into = sk.parent) {
  let top = sk; while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  sk.skeleton.update();
  const g = sk.geometry.clone(), pos = g.attributes.position, v = new THREE.Vector3();
  const M = new THREE.Matrix4().copy(into.matrixWorld).invert().multiply(sk.matrixWorld);
  for (let i = 0; i < pos.count; i++) { sk.getVertexPosition(i, v); v.applyMatrix4(M); pos.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, sk.material);
  m.castShadow = sk.castShadow; m.receiveShadow = sk.receiveShadow; m.name = (sk.name || 'rig') + '-frozen';
  into.add(m); sk.removeFromParent();
  return m;
}

/** Phones: fuse a posed rider (SkinnedMesh) into its horse's SkinnedMesh, skinned rigidly to the horse's `bone`
 *  → horse + rider = ONE draw call and no rider rig to pose. Both must share material + attribute layout (Rig). */
export function fuseRider(horse, rider, bone) {
  let top = horse; while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  rider.skeleton.update(); horse.skeleton.update();
  const b = horse.skeleton.bones.indexOf(bone);
  if (b < 0) return false;
  const g = rider.geometry.clone(), pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { rider.getVertexPosition(i, v); v.applyMatrix4(rider.matrixWorld); pos.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  // skinned (attached mode) = inv(meshWorld) · boneWorld · boneInverse · v  ⇒  v = (boneWorld · boneInverse)⁻¹ · world
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, horse.skeleton.boneInverses[b]).invert());
  const n = pos.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const hg = horse.geometry;
  for (const k of Object.keys(g.attributes)) if (!hg.attributes[k]) g.deleteAttribute(k);
  for (const k of Object.keys(hg.attributes)) if (!g.attributes[k]) {
    const a = hg.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(new a.array.constructor(n * a.itemSize), a.itemSize, a.normalized));
  }
  for (const k of Object.keys(hg.attributes)) {   // matching array types (mergeGeometries requires it)
    const a = hg.attributes[k], c = g.attributes[k];
    if (c.array.constructor !== a.array.constructor) g.setAttribute(k, new THREE.BufferAttribute(new a.array.constructor(c.array), c.itemSize, a.normalized));
  }
  if (!!hg.index !== !!g.index) return false;
  const merged = mergeGeometries([hg, g], false);
  if (!merged) return false;
  horse.geometry = merged; hg.dispose(); g.dispose();
  const bs = horse.boundingSphere; if (bs) bs.radius = Math.max(bs.radius, 2.4);
  rider.removeFromParent();
  return true;
}

/** reverse triangle winding (mirrored transforms would otherwise be back-face culled once merged) */
export function flipWinding(g) {
  if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } g.index.needsUpdate = true; return g; }
  for (const k of Object.keys(g.attributes)) {
    const at = g.attributes[k], n = at.itemSize, a = at.array;
    for (let i = 0; i < at.count; i += 3) for (let j = 0; j < n; j++) { const t = a[(i + 1) * n + j]; a[(i + 1) * n + j] = a[(i + 2) * n + j]; a[(i + 2) * n + j] = t; }
    at.needsUpdate = true;
  }
  return g;
}
