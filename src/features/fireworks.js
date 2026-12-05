// 盛典 fireworks (PLAN §10.2). Ceremony agent, W2.
// ONE additive THREE.Points (1 draw call) holding every particle of the whole show, built once per run from `seed`.
// The vertex shader evaluates each particle as a pure function of ceremony time uTime → seek works at any t, no per-frame CPU work.
// Kinds: 0 emblem point (burst → shape → hold → fade + sag) · 1 falling seed · 2 ballistic willow / ring star · 3 rising rocket trail.
// Emblem shapes are sampled from Path2D-style canvas silhouettes (edges weighted) in the culture colours of CEREMONY.EMBLEMS.
import * as THREE from 'three';
import { CEREMONY, REGION_ORDER } from '../contracts.js';

const FW = CEREMONY.FIREWORK;
// sky stage (world): emblems face +z (the audience / ceremony camera)
export const SKY = { c: [0, 46, -48], half: 15, finaleY: 50, finaleZ: -62 };

// ---------------------------------------------------------------- deterministic rng
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- silhouettes (200 × 200 canvas, y down; part = fill index 1..4)
// Each painter gets (g, part(i)) where part(i) sets the fill/stroke to part i.
const mirrorX = (g, fn) => { g.save(); g.translate(200, 0); g.scale(-1, 1); fn(); g.restore(); };
const PAINT = {
  // Uyghur: pomegranate with a crown calyx, two leaves, ruby seeds that drop
  pomegranate(g, P) {
    P(1); g.beginPath(); g.arc(100, 118, 58, 0, Math.PI * 2); g.fill();
    P(2); g.beginPath(); g.moveTo(74, 70); g.lineTo(70, 34); g.lineTo(84, 50); g.lineTo(91, 22); g.lineTo(100, 46); g.lineTo(109, 22);
    g.lineTo(116, 50); g.lineTo(130, 34); g.lineTo(126, 70); g.closePath(); g.fill();
    P(3); for (const s of [1, -1]) { g.save(); g.translate(100 + s * 34, 52); g.rotate(s * -0.75); g.beginPath(); g.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    P(4); for (const [x, y] of [[84, 132], [100, 140], [116, 132], [92, 152], [108, 152], [100, 122], [100, 166]]) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
  },
  // Mongol: eagle soaring, broad wings with spread primaries, wedge tail, head turned
  eagle(g, P) {
    const wing = () => {
      g.beginPath(); g.moveTo(106, 84); g.bezierCurveTo(128, 70, 158, 60, 176, 56);
      g.lineTo(198, 60); g.lineTo(182, 68); g.lineTo(198, 74); g.lineTo(181, 79); g.lineTo(195, 88); g.lineTo(178, 89);
      g.lineTo(188, 100); g.lineTo(171, 97); g.lineTo(176, 110); g.lineTo(160, 103);
      g.bezierCurveTo(146, 114, 126, 118, 106, 114); g.closePath(); g.fill();
    };
    P(1); wing(); mirrorX(g, wing);
    g.beginPath(); g.ellipse(100, 102, 12, 30, 0, 0, Math.PI * 2); g.fill();
    P(2); g.beginPath(); g.moveTo(90, 128); g.lineTo(110, 128); g.lineTo(122, 170); g.lineTo(100, 176); g.lineTo(78, 170); g.closePath(); g.fill();
    g.beginPath(); g.arc(102, 66, 11, 0, Math.PI * 2); g.fill();
    P(3); g.beginPath(); g.moveTo(111, 62); g.quadraticCurveTo(124, 64, 120, 74); g.lineTo(111, 70); g.closePath(); g.fill();
  },
  // Han: S-curved dragon with legs and antlers chasing a flaming pearl
  dragon(g, P) {
    const B = [[44, 84], [86, 40], [112, 150], [150, 104], [168, 82], [186, 96], [194, 132]];
    const pt = (u) => { const seg = u < 0.5 ? 0 : 1, v = seg ? (u - 0.5) * 2 : u * 2, a = seg ? 3 : 0, q = (k) => B[a + k];
      const w = 1 - v; return [0, 1].map((c) => w * w * w * q(0)[c] + 3 * w * w * v * q(1)[c] + 3 * w * v * v * q(2)[c] + v * v * v * q(3)[c]); };
    P(1); for (let i = 0; i <= 90; i++) { const u = i / 90, [x, y] = pt(u); g.beginPath(); g.arc(x, y, 10.5 * (1 - 0.82 * u) + 1.2, 0, Math.PI * 2); g.fill(); }
    // head + snout
    g.beginPath(); g.ellipse(36, 82, 15, 11, -0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(26, 76); g.lineTo(6, 84); g.lineTo(10, 92); g.lineTo(30, 92); g.closePath(); g.fill();
    // antlers
    g.lineWidth = 3.4; g.lineCap = 'round';
    for (const [x0, dx] of [[40, 0], [48, 6]]) { g.beginPath(); g.moveTo(x0, 72); g.quadraticCurveTo(x0 + 10 + dx, 58, x0 + 22 + dx, 52); g.moveTo(x0 + 12 + dx, 60); g.lineTo(x0 + 12 + dx, 50); g.stroke(); }
    // dorsal fringe + legs + whiskers (vermilion)
    P(2);
    for (let i = 1; i < 14; i++) {
      const u = i / 14, [x, y] = pt(u), [x2, y2] = pt(Math.min(1, u + 0.01)), tx = x2 - x, ty = y2 - y, l = Math.hypot(tx, ty) || 1;
      const nx = ty / l, ny = -tx / l, r = 10.5 * (1 - 0.82 * u) + 1.2;
      g.beginPath(); g.moveTo(x + nx * r - tx / l * 4, y + ny * r - ty / l * 4); g.lineTo(x + nx * (r + 9 * (1 - 0.6 * u)), y + ny * (r + 9 * (1 - 0.6 * u))); g.lineTo(x + nx * r + tx / l * 4, y + ny * r + ty / l * 4); g.fill();
    }
    g.lineWidth = 3; g.lineCap = 'round';
    for (const u of [0.16, 0.3, 0.62, 0.76]) {
      const [x, y] = pt(u), [x2, y2] = pt(u + 0.01), tx = x2 - x, ty = y2 - y, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, r = 10.5 * (1 - 0.82 * u);
      const fx = x + nx * (r + 12) - tx / l * 6, fy = y + ny * (r + 12) - ty / l * 6;
      g.beginPath(); g.moveTo(x + nx * r, y + ny * r); g.lineTo(fx, fy); g.stroke();
      for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx - tx / l * 5 + s * 3, fy - ty / l * 5 + nx * 3 + s * 2); g.stroke(); }
    }
    g.lineWidth = 2; g.beginPath(); g.moveTo(10, 86); g.bezierCurveTo(0, 70, 12, 58, 4, 44); g.moveTo(12, 90); g.bezierCurveTo(4, 104, 18, 112, 8, 124); g.stroke();
    // tail flame
    g.beginPath(); g.moveTo(194, 132); g.lineTo(184, 150); g.lineTo(196, 144); g.lineTo(198, 160); g.lineTo(200, 136); g.closePath(); g.fill();
    // pearl with flames
    P(3); g.beginPath(); g.arc(30, 32, 11, 0, Math.PI * 2); g.fill();
    P(2); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.beginPath(); g.moveTo(30 + Math.cos(a - 0.25) * 13, 32 + Math.sin(a - 0.25) * 13); g.quadraticCurveTo(30 + Math.cos(a) * 26, 32 + Math.sin(a) * 26, 30 + Math.cos(a + 0.5) * 21, 32 + Math.sin(a + 0.5) * 21); g.lineTo(30 + Math.cos(a + 0.25) * 13, 32 + Math.sin(a + 0.25) * 13); g.fill(); }
  },
  // Hui: an eight-petal flower in green and gold, inner petals, a centre, stem with two leaves
  flower(g, P) {
    const petal = (r0, r1, w) => { g.beginPath(); g.moveTo(0, -r0); g.quadraticCurveTo(w, -(r0 + r1) / 2, 0, -r1); g.quadraticCurveTo(-w, -(r0 + r1) / 2, 0, -r0); g.fill(); };
    P(3); g.save(); g.translate(100, 132); g.fillRect(-2.5, 0, 5, 66); g.restore();
    for (const s of [1, -1]) { g.save(); g.translate(100 + s * 16, 172); g.rotate(s * 0.6); g.beginPath(); g.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.save(); g.translate(100, 84);
    P(1); for (let k = 0; k < 8; k++) { g.save(); g.rotate(k / 8 * Math.PI * 2); petal(14, 70, 24); g.restore(); }
    P(2); for (let k = 0; k < 8; k++) { g.save(); g.rotate((k + 0.5) / 8 * Math.PI * 2); petal(10, 40, 13); g.restore(); }
    P(4); g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
    g.restore();
  },
  // Tibetan: yak in side view, facing left — hump, low head, up-curved horns, long hair skirt, bushy tail
  yak(g, P) {
    P(1); g.beginPath(); g.moveTo(152, 72);
    g.bezierCurveTo(124, 66, 100, 46, 80, 48); g.bezierCurveTo(66, 50, 58, 62, 52, 76); g.lineTo(36, 94);
    g.bezierCurveTo(24, 102, 22, 116, 30, 120); g.lineTo(46, 118); g.lineTo(58, 106); g.lineTo(64, 126);
    g.lineTo(158, 126); g.bezierCurveTo(168, 110, 166, 82, 152, 72); g.closePath(); g.fill();
    for (const x of [70, 86, 132, 146]) g.fillRect(x, 126, 8, 46);
    P(3); g.beginPath(); g.moveTo(60, 116);
    for (let x = 60; x < 160; x += 6) { g.lineTo(x + 3, 150 + ((x / 6) % 2 ? 5 : 0)); g.lineTo(x + 6, 124); }
    g.lineTo(160, 116); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(160, 80); g.quadraticCurveTo(176, 100, 170, 136); g.lineTo(178, 150); g.lineTo(162, 140); g.quadraticCurveTo(164, 104, 154, 86); g.closePath(); g.fill();
    P(2); g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(44, 88); g.quadraticCurveTo(26, 84, 28, 62); g.stroke();
    g.beginPath(); g.moveTo(52, 82); g.quadraticCurveTo(40, 72, 46, 56); g.stroke();
  },
  // Manchu: white gyrfalcon in flight seen from below — long pointed swept wings, slim body, long tail
  gyrfalcon(g, P) {
    const wing = () => { g.beginPath(); g.moveTo(106, 84); g.bezierCurveTo(126, 72, 146, 62, 160, 64); g.quadraticCurveTo(180, 76, 199, 106);
      g.quadraticCurveTo(166, 98, 142, 106); g.bezierCurveTo(126, 112, 112, 112, 106, 108); g.closePath(); g.fill(); };
    P(1); wing(); mirrorX(g, wing);
    g.beginPath(); g.ellipse(100, 98, 9, 32, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(100, 64, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(93, 124); g.lineTo(107, 124); g.lineTo(114, 170); g.lineTo(100, 174); g.lineTo(86, 170); g.closePath(); g.fill();
    P(2); for (const [x, y] of [[132, 92], [150, 90], [166, 92], [68, 92], [50, 90], [34, 92], [100, 140], [100, 156]]) { g.beginPath(); g.ellipse(x, y, 5, 1.8, 0, 0, Math.PI * 2); g.fill(); }
    P(3); g.beginPath(); g.moveTo(96, 55); g.lineTo(104, 55); g.lineTo(100, 48); g.closePath(); g.fill();
    g.beginPath(); g.arc(94, 128, 3.5, 0, Math.PI * 2); g.arc(106, 128, 3.5, 0, Math.PI * 2); g.fill();
  },
};
// part → colour index into EMBLEMS[id].colors (or a literal), and kind (1 = falling seed)
const PARTS = {
  pomegranate: { 1: 0, 2: 1, 3: 2, 4: '#FF3355', seeds: 4 },
  eagle: { 1: 0, 2: 1, 3: 2 },
  dragon: { 1: 1, 2: 0, 3: '#FFF3D6' },
  flower: { 1: 0, 2: 1, 3: 0, 4: 2 },
  yak: { 1: 0, 2: 1, 3: 2 },
  gyrfalcon: { 1: 0, 2: '#8FA7E0', 3: 2 },
};

const _shapeCache = new Map();
/** → Float32Array [x, y, part] × n, x/y in −1..1 (y up); edges ≈ 55 %. */
function sampleShape(key, n, rng) {
  const ck = key + ':' + n;
  if (_shapeCache.has(ck)) return _shapeCache.get(ck);
  const S = 200, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const P = (i) => { const c = `rgb(${i * 50},0,0)`; g.fillStyle = c; g.strokeStyle = c; };
  PAINT[key](g, P);
  const d = g.getImageData(0, 0, S, S).data;
  const partAt = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : (d[(y * S + x) * 4 + 3] > 140 ? Math.max(1, Math.round(d[(y * S + x) * 4] / 50)) : 0));
  const fill = [], edge = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const p = partAt(x, y); if (!p) continue;
    const e = partAt(x - 2, y) !== p || partAt(x + 2, y) !== p || partAt(x, y - 2) !== p || partAt(x, y + 2) !== p;
    (e ? edge : fill).push(x, y, p);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const src = (rng() < 0.55 && edge.length) || !fill.length ? edge : fill;
    const j = Math.floor(rng() * (src.length / 3)) * 3;
    out[i * 3] = (src[j] + rng() - 100) / 100; out[i * 3 + 1] = -(src[j + 1] + rng() - 100) / 100; out[i * 3 + 2] = src[j + 2];
  }
  _shapeCache.set(ck, out);
  return out;
}

// ---------------------------------------------------------------- shaders
const VERT = /* glsl */`
  uniform float uTime, uScale;
  attribute vec4 aA;   // tBurst, kind, life, rnd
  attribute vec3 aP;   // burst centre (world)
  attribute vec3 aQ;   // shape offset (kinds 0/1) or initial velocity (kind 2)
  attribute vec3 aC;   // colour
  attribute vec4 aL;   // launchT, launch x, launch z, lag
  varying vec3 vC; varying float vA;
  void main() {
    float tb = aA.x, kind = aA.y, life = aA.z, r = aA.w;
    vec3 p = aP; float a = 0.0, size = 0.55;
    if (kind < 1.5) {
      float tau = uTime - tb;
      float hold = ${FW.hold.toFixed(2)}, fade = ${FW.fade.toFixed(2)};
      if (tau >= 0.0 && tau < hold + fade + 0.8 * kind) {
        float e = 1.0 - exp(-tau * 5.5);
        p = aP + aQ * (e * (1.0 + 0.05 * exp(-tau * 2.0) * sin(tau * 9.0 + r * 6.3)));
        float sag = max(0.0, tau - hold);
        if (kind > 0.5) { float f = max(0.0, tau - 0.9); p.y -= 2.4 * f * f; p.x += sin(r * 40.0) * f * 0.6; }
        else p.y -= 1.4 * sag * sag;
        a = min(1.0, tau / 0.12) * (1.0 - smoothstep(hold, hold + fade + 0.8 * kind, tau));
        a *= 0.72 + 0.28 * sin(uTime * 23.0 + r * 61.0);
        size = 0.5 + 0.2 * fract(r * 13.7);
      }
    } else if (kind < 2.5) {
      float tau = uTime - tb - aL.w;
      if (tau >= 0.0 && tau < life) {
        float k = 1.4;
        p = aP + aQ * (1.0 - exp(-k * tau)) / k;
        p.y -= 0.9 * tau * tau;
        a = min(1.0, tau / 0.08) * (1.0 - smoothstep(life * 0.45, life, tau)) * (1.0 - aL.w * 5.0);
        a *= 0.8 + 0.2 * sin(uTime * 31.0 + r * 70.0);
        size = 0.55 * (1.0 - aL.w * 3.0);
      }
    } else {
      float L = aL.x, dur = tb - L, tl = uTime - L - aL.w;
      if (tl >= 0.0 && tl < dur) {
        float u = tl / dur; u = 1.0 - (1.0 - u) * (1.0 - u);
        p = mix(vec3(aL.y, 2.0, aL.z), aP, u);
        p.x += sin(tl * 7.0 + r * 9.0) * 0.25;
        a = (1.0 - aL.w * 4.5) * (0.6 + 0.4 * sin(uTime * 40.0 + r * 30.0));
        size = 0.5 * (1.0 - aL.w * 2.5);
      }
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    if (a <= 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; }
    else gl_PointSize = clamp(size * uScale / max(1.0, -mv.z), 1.5, 48.0);
    vC = aC; vA = a;
  }`;
const FRAG = /* glsl */`
  precision mediump float;
  varying vec3 vC; varying float vA;
  void main() {
    vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0;
    if (r2 > 1.0) discard;
    float core = exp(-r2 * 7.0), halo = (1.0 - r2) * (1.0 - r2);
    vec3 c = vC * (0.3 + 0.95 * halo) + vec3(1.0, 0.95, 0.85) * core * 0.4;
    gl_FragColor = vec4(c * vA, 1.0);
  }`;

// ---------------------------------------------------------------- build
/**
 * createFireworks(app, { seed, mobile }) → { points, update(tc, camera), bursts: [{t, color}], dispose() }
 * Everything is scheduled from CEREMONY: six emblems at S+5 (launch S+4), all six together at 78, gold ring/willow at 82 (+ crown at 84.5).
 */
export function createFireworks(app, { seed = 1, mobile = app.MOBILE } = {}) {
  const rng = mulberry(seed * 7919 + 17);
  const N = mobile
    ? { emblem: 880, trail: 10, fin: 185, finTrail: 6, ring: 120, willow: 70, crown: 90, copies: 3 }
    : { emblem: 2000, trail: 18, fin: 650, finTrail: 10, ring: 300, willow: 220, crown: 240, copies: 3 };
  const A = [], P3 = [], Q = [], C = [], L = [];
  const col = new THREE.Color();
  const push = (tb, kind, life, p, q, c, l) => { A.push(tb, kind, life, rng()); P3.push(p[0], p[1], p[2]); Q.push(q[0], q[1], q[2]); C.push(c.r, c.g, c.b); L.push(l[0], l[1], l[2], l[3]); };
  const bright = (hex) => { col.set(hex); const m = Math.max(col.r, col.g, col.b, 0.05); return col.clone().multiplyScalar(Math.min(1.6, 0.85 / m) * (mobile ? 1 : 0.8)); };
  const bursts = [];

  function emblem(id, tb, tl, center, half, n, nTrail) {
    const E = CEREMONY.EMBLEMS[id], key = E.key, parts = PARTS[key];
    const pts = sampleShape(key, n, rng);
    const lx = center[0] + (rng() - 0.5) * 10, lz = -14 - rng() * 6;
    for (let i = 0; i < n; i++) {
      const part = pts[i * 3 + 2], ci = parts[part] ?? 0, hex = typeof ci === 'number' ? E.colors[ci] : ci;
      const kind = parts.seeds === part ? 1 : 0;
      const q = [pts[i * 3] * half, pts[i * 3 + 1] * half, (rng() - 0.5) * 1.6];
      push(tb, kind, 0, center, q, bright(hex), [tl, lx, lz, 0]);
    }
    const tc = bright('#FFE2A8');
    for (let j = 0; j < nTrail; j++) push(tb, 3, 0, center, [0, 0, 0], tc, [tl, lx, lz, j * 0.035]);
    bursts.push({ t: tb, color: E.colors[0], id });
  }
  function ballistic(tb, tl, center, nRing, nWil, copies, hexes, speed) {
    const lx = center[0], lz = center[2] + 30;
    const pal = hexes.map(bright);
    for (let i = 0; i < nRing; i++) {
      const a = (i / nRing) * Math.PI * 2, v = [Math.cos(a) * speed, Math.sin(a) * speed, (rng() - 0.5) * 2];
      for (let c = 0; c < copies; c++) push(tb, 2, 3.6 + rng() * 0.8, center, v, pal[i % pal.length], [tl, lx, lz, c * 0.06]);
    }
    for (let i = 0; i < nWil; i++) {
      const u = rng() * 2 - 1, th = rng() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = speed * (0.45 + rng() * 0.4);
      const v = [s * Math.cos(th) * sp, u * sp * 0.7 + 2, s * Math.sin(th) * sp * 0.5];
      for (let c = 0; c < copies; c++) push(tb, 2, 4.4 + rng() * 1.2, center, v, pal[0], [tl, lx, lz, c * 0.07]);
    }
    for (let j = 0; j < 8; j++) push(tb, 3, 0, center, [0, 0, 0], bright('#FFE2A8'), [tl, lx, lz, j * 0.035]);
    bursts.push({ t: tb, color: hexes[0], id: 'gold' });
  }

  // six processions
  for (const s of CEREMONY.SLOTS) emblem(s.id, s.S + FW.burst, s.S + FW.launch, SKY.c, SKY.half, N.emblem, N.trail);
  // finale: all six together at 78 (an arc across the sky), launched at 77
  const [f78, f82] = CEREMONY.FINALE_FIREWORKS;
  REGION_ORDER.forEach((id, k) => {
    const x = ((k % 3) - 1) * 22, c = [x, SKY.finaleY + (k < 3 ? 11 : -11), SKY.finaleZ];   // 3 × 2 grid: fits portrait phones
    emblem(id, f78, f78 - 1, c, 9.5, N.fin, N.finTrail);
  });
  // 82: gold ring + willow; 84.5: a smaller crown on the final chord
  ballistic(f82, f82 - 1, [0, SKY.c[1] + 4, SKY.c[2] - 4], N.ring, N.willow, N.copies, ['#FFD27A', '#F6F0E4', '#D9A441'], 13);
  ballistic(84.5, 83.6, [0, SKY.c[1] - 6, SKY.c[2]], N.crown, 0, 2, REGION_ORDER.map((id) => CEREMONY.EMBLEMS[id].colors[0] === '#F4F6F8' ? '#FFFFFF' : CEREMONY.EMBLEMS[id].colors[0]), 9);
  bursts.sort((a, b) => a.t - b.t);

  const geo = new THREE.BufferGeometry();
  const n = A.length / 4;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
  geo.setAttribute('aP', new THREE.Float32BufferAttribute(P3, 3));
  geo.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3));
  geo.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
  geo.setAttribute('aL', new THREE.Float32BufferAttribute(L, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: -100 }, uScale: { value: 600 } },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 10;
  points.userData.noPick = true;

  const size = new THREE.Vector2();
  return {
    points, bursts, count: n,
    /** tc = ceremony time (s). Sets the clock uniform and the screen-space size scale (no allocations). */
    update(tc, camera, renderer) {
      mat.uniforms.uTime.value = tc;
      renderer.getDrawingBufferSize(size);
      mat.uniforms.uScale.value = size.y / (2 * Math.tan((camera.fov * Math.PI) / 360));
      points.visible = tc > 3 && tc < 92;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
