// 草原动物 — Bactrian camel caravan (双峰驼), circling steppe eagles (雄鹰) and a distant herd of Mongolian gazelles (黄羊).
// Plug-in module: export create(ctx) → { group, update(time, dt, night), hotspots }.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), AX = V(1, 0, 0), AZ = V(0, 0, 1);
const TAU = Math.PI * 2;
const g = (t, c, w) => Math.exp(-((t - c) * (t - c)) / (w * w));
// piecewise-linear profile: pl(t, [[t0, v0], [t1, v1], ...])
function pl(t, K) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const [a, va] = K[i - 1], [b, vb] = K[i]; return va + (vb - va) * ((t - a) / (b - a)); }
  return K[K.length - 1][1];
}
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const hn = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };

// ---------- tiny mesh builder: lofted tubes, ellipsoids and cones with vertex colours, skin weights or part ids ----------
class Builder {
  constructor() { this.P = []; this.C = []; this.SI = []; this.SW = []; this.X = []; this.I = []; this.n = 0; }
  v(p, c, b0 = 0, b1 = b0, w = 1, x = [0, 0, 0, 0]) {
    this.P.push(p.x, p.y, p.z); this.C.push(c.r, c.g, c.b);
    this.SI.push(b0, b1, 0, 0); this.SW.push(w, 1 - w, 0, 0); this.X.push(...x);
    return this.n++;
  }
  // pts: [[x,y,z]...]; radius(t) → [r1, r2] along (T×ref, then lateral); color(t, a, p) → Color; bone(t) → [b0, b1, w]
  tube(pts, o) {
    const { seg = 12, rad = 10, ref = UP, radius, color, bone = () => [0, 0, 1], shape, cap0 = true, cap1 = true, extra } = o;
    const curve = pts.getPointAt ? pts : new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
    const rows = [];
    const side = V(0, 0, 0), nrm = V(0, 0, 0), p = V(0, 0, 0);
    let c0, c1, T0, T1;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const c = curve.getPointAt(t), T = curve.getTangentAt(t);
      if (i === 0) { c0 = c.clone(); T0 = T.clone(); }
      if (i === seg) { c1 = c.clone(); T1 = T.clone(); }
      side.crossVectors(T, ref); if (side.lengthSq() < 1e-6) side.crossVectors(T, AZ); side.normalize();
      nrm.crossVectors(side, T).normalize();
      const [r1, r2] = radius(t);
      const [b0, b1, w] = bone(t);
      const row = [];
      for (let j = 0; j < rad; j++) {
        const a = (j / rad) * TAU;
        let ox = Math.cos(a) * r1, oy = Math.sin(a) * r2;
        if (shape) [ox, oy] = shape(t, a, ox, oy);
        p.copy(c).addScaledVector(side, ox).addScaledVector(nrm, oy);
        row.push(this.v(p, color(t, a, p), b0, b1, w, extra ? extra(t, p) : undefined));
      }
      rows.push(row);
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
      const a = rows[i][j], b = rows[i][(j + 1) % rad], c = rows[i + 1][j], d = rows[i + 1][(j + 1) % rad];
      this.I.push(a, c, b, b, c, d);
    }
    const cap = (row, cc, T, t, flip) => {
      const [b0, b1, w] = bone(t);
      const ci = this.v(cc.clone().addScaledVector(T, flip ? 0.02 : -0.02), color(t, 0, cc), b0, b1, w, extra ? extra(t, cc) : undefined);
      for (let j = 0; j < rad; j++) { const a = row[j], b = row[(j + 1) % rad]; if (flip) this.I.push(ci, b, a); else this.I.push(ci, a, b); }
    };
    if (cap0) cap(rows[0], c0, T0, 0, false);
    if (cap1) cap(rows[seg], c1, T1, 1, true);
    return curve;
  }
  ellipsoid(c, r, o) {
    const ax = o.axis || AZ;
    const a = V(c[0], c[1], c[2]).addScaledVector(ax, -r[2]), b = V(c[0], c[1], c[2]).addScaledVector(ax, r[2]);
    const curve = new THREE.LineCurve3(a, b);
    this.tube(curve, { seg: o.seg || 6, rad: o.rad || 8, ref: o.ref || (Math.abs(ax.y) > 0.9 ? AZ : UP), cap0: false, cap1: false, color: o.color, bone: o.bone, extra: o.extra,
      radius: (t) => { const k = Math.sqrt(Math.max(0, 1 - (2 * t - 1) * (2 * t - 1))); return [r[0] * k + 1e-4, r[1] * k + 1e-4]; } });
  }
  cone(base, dir, len, r, col, b0 = 0, b1 = b0, w = 1, rad = 5, x) {
    const d = dir.clone().normalize();
    const s = V(0, 0, 0).crossVectors(d, Math.abs(d.y) > 0.9 ? AX : UP).normalize(), n = V(0, 0, 0).crossVectors(s, d);
    const ring = [];
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * TAU;
      ring.push(this.v(base.clone().addScaledVector(s, Math.cos(a) * r).addScaledVector(n, Math.sin(a) * r), col, b0, b1, w, x));
    }
    const tip = this.v(base.clone().addScaledVector(d, len), col, b0, b1, w, x);
    for (let j = 0; j < rad; j++) this.I.push(ring[(j + 1) % rad], ring[j], tip);
  }
  geometry({ skin = false, extra = false } = {}) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    if (skin) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4));
    }
    if (extra) geo.setAttribute('aX', new THREE.Float32BufferAttribute(this.X, 4));
    geo.setIndex(this.I);
    geo.computeVertexNormals();
    return geo;
  }
}

// subtle fur / felt grain in object space (desktop only)
function furMaterial(HIGH, rough = 0.95) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 });
  if (!HIGH) return m;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP;
      float fh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float fn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= 0.84 + 0.22 * fn(vOP * vec3(18.0, 7.0, 18.0)) + 0.1 * fn(vOP * 61.0);`);
  };
  return m;
}

// ======================================================================================
// Bactrian camel: one skinned mesh per camel (1 draw call), pacing gait
// ======================================================================================
const CB = { root: 0, neck: 1, head: 2, tail: 3, FLu: 4, FLl: 5, FRu: 6, FRl: 7, HLu: 8, HLl: 9, HRu: 10, HRl: 11 };
const CAMEL_BONES = [
  ['root', -1, [0, 1.5, 0]], ['neck', 0, [0, 1.74, 0.9]], ['head', 1, [0, 2.36, 1.88]], ['tail', 0, [0, 1.5, -1.24]],
  ['FLu', 0, [0.25, 1.32, 0.72]], ['FLl', 4, [0.25, 0.72, 0.75]], ['FRu', 0, [-0.25, 1.32, 0.72]], ['FRl', 6, [-0.25, 0.72, 0.75]],
  ['HLu', 0, [0.25, 1.36, -0.82]], ['HLl', 8, [0.25, 0.62, -0.95]], ['HRu', 0, [-0.25, 1.36, -0.82]], ['HRl', 10, [-0.25, 0.62, -0.95]],
];

function camelGeometry(load, LOWD) {
  const B = new Builder();
  const R = rnd(load === 'rider' ? 7 : 3);
  const K = (h) => new THREE.Color(h);
  const tan = K('#9f805c'), belly = K('#c7ab86'), shag = K('#5a4229'), shagL = K('#755a3b'), muzzle = K('#b7a184'), dark = K('#1b1410'), hoof = K('#4a3a2c');
  const tmp = new THREE.Color();
  const furC = (base, p, k = 0.12) => tmp.copy(base).multiplyScalar(1 - k + 2 * k * hn(p.x * 3.1, p.y * 2.3, p.z * 3.7)).clone();
  const S = LOWD ? 0.6 : 1;
  const sg = (n) => Math.max(3, Math.round(n * S));
  const hump = (t) => 0.5 * g(t, 0.33, 0.1) + 0.56 * g(t, 0.67, 0.095);

  // body: one loft from rump to chest with the two humps raised out of the back line
  const bodyCurve = B.tube([[0, 1.47, -1.3], [0, 1.5, -0.7], [0, 1.52, 0], [0, 1.58, 0.6], [0, 1.63, 1.06]], {
    seg: sg(34), rad: LOWD ? 10 : 16,
    radius: (t) => [pl(t, [[0, 0.1], [0.06, 0.3], [0.2, 0.4], [0.5, 0.43], [0.78, 0.44], [0.93, 0.36], [1, 0.14]]),
                    pl(t, [[0, 0.1], [0.06, 0.32], [0.2, 0.46], [0.5, 0.5], [0.78, 0.56], [0.93, 0.46], [1, 0.14]])],
    shape: (t, a, ox, oy) => {
      const s = Math.sin(a);
      if (s > 0) { const h = hump(t); oy += h * Math.pow(s, 3); ox *= 1 - 0.22 * h * s * s; }
      else oy *= 1 + 0.16 * g(t, 0.78, 0.16) - 0.1 * g(t, 0.36, 0.12);
      return [ox, oy];
    },
    color: (t, a, p) => {
      const s = Math.sin(a), h = hump(t);
      if (s > 0.55 && h > 0.18) return furC(shagL, p, 0.18);
      if (s < -0.45) return furC(belly, p);
      return furC(tan, p);
    },
  });
  // neck: the deep forward-down-and-up swoop, shaggy beard underneath
  const neckCurve = B.tube([[0, 1.76, 0.82], [0, 1.6, 1.34], [0, 1.8, 1.76], [0, 2.2, 1.9], [0, 2.38, 1.9]], {
    seg: sg(16), rad: LOWD ? 8 : 12, ref: AX,
    radius: (t) => [pl(t, [[0, 0.36], [0.3, 0.27], [0.7, 0.17], [1, 0.14]]), pl(t, [[0, 0.3], [0.4, 0.17], [1, 0.12]])],
    bone: (t) => (t < 0.2 ? [CB.root, CB.neck, 1 - t / 0.2] : t > 0.88 ? [CB.neck, CB.head, 1 - (t - 0.88) / 0.12] : [CB.neck, CB.neck, 1]),
    color: (t, a, p) => (Math.cos(a) < -0.3 && t < 0.75 ? furC(shag, p, 0.2) : furC(tan, p)),
  });
  // head
  B.tube([[0, 2.36, 1.82], [0, 2.43, 1.98], [0, 2.37, 2.2], [0, 2.25, 2.42]], {
    seg: sg(10), rad: LOWD ? 8 : 10, ref: AX,
    radius: (t) => [pl(t, [[0, 0.12], [0.25, 0.165], [0.6, 0.13], [0.9, 0.12], [1, 0.05]]), pl(t, [[0, 0.11], [0.3, 0.13], [0.6, 0.1], [0.9, 0.095], [1, 0.05]])],
    bone: () => [CB.head, CB.head, 1],
    color: (t, a, p) => (t > 0.62 ? furC(muzzle, p) : Math.cos(a) > 0.5 && t < 0.4 ? furC(shagL, p) : furC(tan, p)),
  });
  const hb = [CB.head, CB.head, 1];
  for (const sx of [1, -1]) {
    B.ellipsoid([sx * 0.112, 2.45, 2.08], [0.03, 0.026, 0.034], { seg: 4, rad: 6, color: () => dark, bone: () => hb });
    B.cone(V(sx * 0.075, 2.52, 1.9), V(sx * 0.5, 1, -0.6), 0.11, 0.035, tan, CB.head);
  }
  // nose peg (rope attaches here)
  B.tube([[-0.07, 2.27, 2.37], [0.07, 2.27, 2.37]], { seg: 1, rad: 4, radius: () => [0.008, 0.008], color: () => K('#d8c7a0'), bone: () => hb, ref: AZ });
  // tail with a dark tassel
  B.tube([[0, 1.5, -1.24], [0, 1.28, -1.33], [0, 0.98, -1.3]], { seg: 5, rad: 5, ref: AX, radius: (t) => [0.05 - 0.02 * t, 0.045 - 0.02 * t], color: () => tan, bone: () => [CB.tail, CB.tail, 1] });
  B.cone(V(0, 1.02, -1.3), V(0, -1, -0.1), 0.24, 0.05, shag, CB.tail);
  // legs: knobby knees, slim cannons, broad soft pads
  const legs = [];
  for (const [sx, front, ub, lb] of [[1, true, CB.FLu, CB.FLl], [-1, true, CB.FRu, CB.FRl], [1, false, CB.HLu, CB.HLl], [-1, false, CB.HRu, CB.HRl]]) {
    const pts = front
      ? [[sx * 0.25, 1.45, 0.72], [sx * 0.26, 1.05, 0.7], [sx * 0.25, 0.72, 0.75], [sx * 0.25, 0.36, 0.76], [sx * 0.25, 0.1, 0.77]]
      : [[sx * 0.24, 1.5, -0.82], [sx * 0.27, 1.0, -0.72], [sx * 0.25, 0.62, -0.95], [sx * 0.25, 0.32, -0.9], [sx * 0.25, 0.1, -0.88]];
    const kt = front ? 0.52 : 0.55;
    const curve = B.tube(pts, {
      seg: sg(14), rad: LOWD ? 6 : 8, ref: AZ, cap0: false,
      radius: (t) => {
        const r = front ? pl(t, [[0, 0.17], [0.25, 0.12], [0.45, 0.075], [0.52, 0.088], [0.6, 0.062], [0.88, 0.056], [0.94, 0.066], [1, 0.07]])
                        : pl(t, [[0, 0.21], [0.3, 0.13], [0.5, 0.08], [0.55, 0.085], [0.62, 0.06], [0.88, 0.055], [0.94, 0.066], [1, 0.07]]);
        return [r, r * (front ? 1.05 : 1.15)];
      },
      bone: (t) => (t < kt - 0.05 ? [ub, ub, 1] : t > kt + 0.05 ? [lb, lb, 1] : [ub, lb, 1 - (t - (kt - 0.05)) / 0.1]),
      color: (t, a, p) => (front && t < 0.3 ? furC(shag, p, 0.2) : t > 0.9 ? furC(K('#8a6a48'), p) : furC(tan, p)),
    });
    legs.push({ curve, sx, front, ub, lb });
    const fz = front ? 0.79 : -0.86;
    B.ellipsoid([sx * 0.25, 0.05, fz], [0.115, 0.05, 0.15], { seg: 4, rad: 8, color: () => hoof, bone: () => [lb, lb, 1] });
  }
  // shag: beard under the neck, mats on the hump tops, chaps on the forearms, a forelock
  const nT = V(0, 0, 0);
  const tufts = LOWD ? 0.45 : 1;
  const tc = () => tmp.copy(shag).lerp(shagL, R()).clone();
  for (let i = 0; i < 30 * tufts; i++) {
    const t = 0.08 + (i / (30 * tufts)) * 0.6, p = neckCurve.getPointAt(t);
    neckCurve.getTangentAt(t, nT);
    const down = V(0, 0, 0).crossVectors(nT, AX).normalize();
    const base = p.clone().addScaledVector(down, -pl(t, [[0, 0.3], [0.3, 0.22], [0.7, 0.14]]) * (0.7 + R() * 0.25)).add(V((R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.05));
    B.cone(base, V((R() - 0.5) * 0.3, -1, (R() - 0.5) * 0.3), 0.08 + R() * R() * 0.3 * (1.1 - t), 0.04 + R() * 0.02, tc(), t < 0.15 ? CB.root : CB.neck);
  }
  for (const ht of [0.33, 0.67]) for (let i = 0; i < 14 * tufts; i++) {
    const t = ht + (R() - 0.5) * 0.12, p = bodyCurve.getPointAt(t);
    const top = p.y + pl(t, [[0, 0.1], [0.06, 0.32], [0.2, 0.46], [0.5, 0.5], [0.78, 0.56], [0.93, 0.46], [1, 0.14]]) + hump(t) - 0.08;
    B.cone(V((R() - 0.5) * 0.2, top, p.z), V((R() - 0.5) * 1.4, 1, (R() - 0.5) * 0.9), 0.07 + R() * 0.09, 0.04, tc(), CB.root);
  }
  for (const L of legs) if (L.front) for (let i = 0; i < 12 * tufts; i++) {
    const t = 0.06 + R() * 0.26, p = L.curve.getPointAt(t);
    const a = (R() - 0.2) * Math.PI * 0.9;
    const off = V(L.sx * Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12 + 0.03);
    B.cone(p.clone().add(off), V(L.sx * 0.25 + off.x, -1, off.z * 2), 0.1 + R() * 0.1, 0.035, tc(), L.ub);
  }
  for (let i = 0; i < 5 * tufts; i++) B.cone(V((R() - 0.5) * 0.12, 2.52, 1.86 + R() * 0.12), V((R() - 0.5), 0.8, 0.6), 0.09, 0.04, shag, CB.head);

  // tack: saddle blanket between the humps (+ a rider or side packs)
  const drape = (z0, z1, colFn) => {
    const rows = 6, cols = LOWD ? 12 : 22, idx = [];
    for (let i = 0; i <= rows; i++) {
      const z = z0 + (z1 - z0) * (i / rows), t = (z + 1.3) / 2.36;
      const c = bodyCurve.getPointAt(Math.min(1, Math.max(0, t)));
      const rx = pl(t, [[0.2, 0.4], [0.5, 0.43], [0.78, 0.44]]) + 0.035, ry = pl(t, [[0.2, 0.46], [0.5, 0.5], [0.78, 0.56]]) + 0.035;
      const row = [];
      for (let j = 0; j <= cols; j++) {
        const a = -0.45 + (Math.PI + 0.9) * (j / cols);
        const s = Math.sin(a);
        let ox = -Math.cos(a) * rx, oy = s * ry;
        if (s > 0) { const h = hump(t); oy += h * Math.pow(s, 3); ox *= 1 - 0.22 * h * s * s; }
        row.push(B.v(V(ox, c.y + oy, z), colFn(i / rows, j / cols)));
      }
      idx.push(row);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = idx[i][j], b = idx[i][j + 1], c = idx[i + 1][j], d = idx[i + 1][j + 1];
      B.I.push(a, c, b, b, c, d);
    }
  };
  const red = K('#a52a24'), gold = K('#d9a441'), blue = K('#1f4e8c'), cream = K('#e6dcc4');
  drape(-0.36, 0.14, (u, v) => (v < 0.06 || v > 0.94 || u < 0.05 || u > 0.95 ? gold : Math.abs(v - 0.5) < 0.12 ? (load === 'rider' ? red : blue) : (load === 'rider' ? blue : red)));
  const rb = () => [CB.root, CB.root, 1];
  if (load === 'pack') {
    const felt = K('#d9ccb0'), rope = K('#6b4b2e');
    for (const sx of [1, -1]) {
      B.ellipsoid([sx * 0.56, 1.5, -0.12], [0.2, 0.3, 0.44], { seg: LOWD ? 5 : 8, rad: LOWD ? 7 : 10, bone: rb,
        color: (t) => ((t > 0.28 && t < 0.34) || (t > 0.66 && t < 0.72) ? rope : felt) });
    }
    B.ellipsoid([0, 2.1, -0.12], [0.13, 0.13, 0.5], { seg: 5, rad: 8, axis: AX, bone: rb, color: (t) => (t > 0.45 && t < 0.55 ? rope : cream) });
  } else {
    // rider in a blue deel, gold sash, red-topped hat, gutal boots
    const deel = K('#1f4e8c'), deelD = K('#173a69'), sash = K('#d9a441'), skin = K('#b27a52'), hat = K('#b8332b'), boot = K('#3b1f16');
    const rz = -0.12;
    B.tube([[0, 2.0, rz], [0, 2.32, rz + 0.02], [0, 2.66, rz + 0.05]], { seg: 6, rad: LOWD ? 8 : 10, bone: rb, ref: AX,
      radius: (t) => [pl(t, [[0, 0.18], [0.5, 0.15], [1, 0.11]]), pl(t, [[0, 0.21], [0.5, 0.17], [1, 0.13]])],
      color: (t) => (t > 0.32 && t < 0.42 ? sash : deel) });
    B.ellipsoid([0, 2.8, rz + 0.07], [0.095, 0.11, 0.1], { seg: 5, rad: 8, axis: UP, bone: rb, color: () => skin });
    B.ellipsoid([0, 2.88, rz + 0.07], [0.15, 0.025, 0.15], { seg: 3, rad: 10, axis: UP, bone: rb, color: () => sash });
    B.cone(V(0, 2.88, rz + 0.07), V(0, 1, -0.1), 0.17, 0.11, hat, CB.root, CB.root, 1, 8);
    for (const sx of [1, -1]) {
      // deel skirt over the flanks, legs and boots
      B.tube([[sx * 0.12, 2.06, rz], [sx * 0.36, 1.86, rz + 0.06], [sx * 0.45, 1.58, rz + 0.12]], { seg: 4, rad: 6, bone: rb, ref: AZ,
        radius: (t) => [0.1 - 0.025 * t, 0.12 - 0.02 * t], color: () => deelD });
      B.ellipsoid([sx * 0.47, 1.47, rz + 0.18], [0.06, 0.1, 0.11], { seg: 4, rad: 6, axis: UP, bone: rb, color: () => boot });
      B.tube([[sx * 0.17, 2.56, rz + 0.04], [sx * 0.2, 2.38, rz + 0.18], [sx * 0.1, 2.3, rz + 0.36]], { seg: 4, rad: 6, bone: rb,
        radius: () => [0.052, 0.052], color: () => deel });
      B.ellipsoid([sx * 0.09, 2.3, rz + 0.4], [0.035, 0.035, 0.04], { seg: 3, rad: 6, bone: rb, color: () => skin });
    }
  }
  return B.geometry({ skin: true });
}

function makeCamel(geo, mat, HIGH) {
  const bones = CAMEL_BONES.map(() => new THREE.Bone());
  CAMEL_BONES.forEach(([name, parent, p], i) => {
    const b = bones[i]; b.name = name;
    if (parent < 0) b.position.set(...p);
    else { const q = CAMEL_BONES[parent][2]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); bones[parent].add(b); }
  });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = HIGH;
  mesh.receiveShadow = HIGH;
  mesh.boundingSphere = new THREE.Sphere(V(0, 1.4, 0.3), 2.6);
  const group = new THREE.Group();
  group.add(mesh);
  group.rotation.order = 'YXZ';
  group.userData.hotspot = 'camel';
  const nose = new THREE.Object3D(); nose.position.set(0.08, 2.27 - 2.36, 2.37 - 1.88); bones[CB.head].add(nose);
  const tail = new THREE.Object3D(); tail.position.set(0, 1.82 - 1.5, -1.1); bones[CB.root].add(tail);
  const hand = new THREE.Object3D(); hand.position.set(0.09, 2.3 - 1.5, -0.12 + 0.42); bones[CB.root].add(hand);
  return { group, mesh, bones, nose, tail, hand };
}

// ======================================================================================
// Steppe eagle: skinned body + articulated wings with splayed primaries
// ======================================================================================
const EB = { root: 0, Ls: 1, Lw: 2, Rs: 3, Rw: 4, tail: 5 };
function eagleGeometry(LOWD) {
  const B = new Builder();
  const K = (h) => new THREE.Color(h);
  const body = K('#4b3322'), cov = K('#5e432b'), prim = K('#241912'), nape = K('#a17a48'), beak = K('#2a2a2a'), cere = K('#e0b432');
  B.tube([[0, 0, -0.36], [0, 0.01, -0.05], [0, 0.03, 0.22], [0, 0.05, 0.36]], { seg: LOWD ? 5 : 8, rad: LOWD ? 6 : 8, ref: UP,
    radius: (t) => [pl(t, [[0, 0.05], [0.4, 0.12], [0.75, 0.1], [1, 0.07]]), pl(t, [[0, 0.04], [0.4, 0.11], [0.75, 0.095], [1, 0.07]])],
    color: (t, a) => (t > 0.7 && Math.sin(a) > 0.2 ? nape : body) });
  B.ellipsoid([0, 0.06, 0.42], [0.065, 0.065, 0.085], { seg: 4, rad: 7, color: () => body });
  B.cone(V(0, 0.06, 0.48), V(0, -0.35, 1), 0.1, 0.035, cere, 0, 0, 1, 5);
  B.cone(V(0, 0.045, 0.55), V(0, -1, 0.5), 0.05, 0.018, beak, 0, 0, 1, 4);
  // tail fan
  const tb = (x, z) => B.v(V(x, 0, z), prim, EB.tail);
  const t0 = tb(-0.05, -0.3), t1 = tb(0.05, -0.3), t2 = tb(0.17, -0.72), t3 = tb(-0.17, -0.72), t4 = tb(0, -0.75);
  B.I.push(t0, t1, t4, t1, t2, t4, t0, t4, t3);
  // wings: inner (arm) panel bound shoulder→wrist, outer hand + 6 fingered primaries bound to the wrist
  for (const sx of [1, -1]) {
    const sb = sx > 0 ? EB.Ls : EB.Rs, wb = sx > 0 ? EB.Lw : EB.Rw;
    const span = [0.06, 0.3, 0.55, 0.78];
    const lead = (x) => 0.13 - 0.05 * x, trail = (x) => -0.3 + 0.05 * x;
    const idx = [];
    span.forEach((x, k) => {
      const w = k === 0 ? [sb, sb, 1] : k === 3 ? [wb, wb, 1] : [sb, wb, 1 - x / 0.78 * 0.6];
      const camber = 0.03 * Math.sin((k / 3) * Math.PI);
      idx.push([B.v(V(sx * x, 0.02 + camber, lead(x)), cov, ...w), B.v(V(sx * x, 0.04 + camber, (lead(x) + trail(x)) / 2), cov, ...w), B.v(V(sx * x, 0, trail(x)), prim, ...w)]);
    });
    // hand
    const hx = [1.02, 1.12];
    hx.forEach((x) => idx.push([B.v(V(sx * x, 0.01, 0.08 - (x - 0.78) * 0.3), prim, wb), B.v(V(sx * x, 0.02, -0.02 - (x - 0.78) * 0.2), prim, wb), B.v(V(sx * x, 0, -0.18 + (x - 0.78) * 0.15), prim, wb)]));
    for (let k = 0; k < idx.length - 1; k++) for (let j = 0; j < 2; j++) {
      const a = idx[k][j], b = idx[k][j + 1], c = idx[k + 1][j], d = idx[k + 1][j + 1];
      if (sx > 0) B.I.push(a, c, b, b, c, d); else B.I.push(a, b, c, b, d, c);
    }
    // fingered primaries
    const F = LOWD ? 4 : 6;
    for (let f = 0; f < F; f++) {
      const ang = -0.35 + (f / (F - 1)) * 0.9; // splay
      const bx = 1.1, bz = 0.04 - f * 0.045;
      const dir = V(Math.cos(ang) * sx, 0.02 * f, Math.sin(ang));
      const len = 0.46 - Math.abs(f - 2.5) * 0.035;
      const p0 = V(sx * bx, 0.01, bz), side = V(-dir.z, 0, dir.x * 1).normalize().multiplyScalar(0.038);
      const a = B.v(p0.clone().add(side), prim, wb), b = B.v(p0.clone().sub(side), prim, wb);
      const c = B.v(p0.clone().addScaledVector(dir, len).addScaledVector(side, 0.4), prim, wb), d = B.v(p0.clone().addScaledVector(dir, len * 1.06), prim, wb);
      if (sx > 0) B.I.push(a, b, c, b, d, c); else B.I.push(a, c, b, b, c, d);
    }
  }
  return B.geometry({ skin: true });
}
function makeEagle(geo, mat, scale) {
  const defs = [[-1, [0, 0, 0]], [0, [0.06, 0.02, 0.0]], [1, [0.78, 0.02, -0.05]], [0, [-0.06, 0.02, 0.0]], [3, [-0.78, 0.02, -0.05]], [0, [0, 0, -0.3]]];
  const bones = defs.map(() => new THREE.Bone());
  defs.forEach(([par, p], i) => {
    if (par < 0) bones[i].position.set(...p);
    else { const q = defs[par][1]; bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); bones[par].add(bones[i]); }
  });
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1.8);
  mesh.scale.setScalar(scale);
  const group = new THREE.Group();
  group.add(mesh);
  group.userData.hotspot = 'eagle';
  return { group, mesh, bones };
}

// ======================================================================================
// Mongolian gazelle herd: one InstancedMesh, legs/neck animated in the vertex shader
// ======================================================================================
function gazelleGeometry() {
  const B = new Builder();
  const K = (h) => new THREE.Color(h);
  const back = K('#c39463'), white = K('#efe6d4'), dark = K('#2b2018'), face = K('#d2ac80');
  const X = (part, side, piv) => () => [part, side, piv[1], piv[2]];
  B.tube([[0, 0.72, -0.46], [0, 0.75, 0], [0, 0.79, 0.38]], { seg: 6, rad: 8, extra: X(0, 0, [0, 0, 0]),
    radius: (t) => [pl(t, [[0, 0.08], [0.15, 0.14], [0.6, 0.15], [1, 0.11]]), pl(t, [[0, 0.09], [0.15, 0.17], [0.6, 0.19], [1, 0.15]])],
    color: (t, a) => (Math.sin(a) < -0.25 || t < 0.12 ? white : back) });
  const neckX = X(3, 0, [0, 0.82, 0.32]);
  B.tube([[0, 0.82, 0.3], [0, 1.0, 0.46], [0, 1.12, 0.52]], { seg: 4, rad: 6, ref: AX, extra: neckX,
    radius: (t) => [0.085 - 0.03 * t, 0.06 - 0.015 * t], color: (t, a) => (Math.cos(a) < -0.4 ? white : back) });
  B.tube([[0, 1.14, 0.49], [0, 1.13, 0.62], [0, 1.07, 0.74]], { seg: 4, rad: 6, ref: AX, extra: neckX,
    radius: (t) => [0.065 - 0.03 * t, 0.05 - 0.02 * t], color: () => face });
  for (const sx of [1, -1]) {
    B.cone(V(sx * 0.03, 1.19, 0.52), V(sx * 0.4, 1, -0.5), 0.09, 0.022, back, 0, 0, 1, 4, [3, 0, 0.82, 0.32]);
    B.cone(V(sx * 0.02, 1.2, 0.56), V(sx * 0.15, 1, -0.6), 0.16, 0.014, dark, 0, 0, 1, 4, [3, 0, 0.82, 0.32]);
  }
  for (const [sx, z, part] of [[1, 0.3, 1], [-1, 0.3, 1], [1, -0.36, 2], [-1, -0.36, 2]]) {
    B.tube([[sx * 0.075, 0.74, z], [sx * 0.078, 0.38, z + (part === 2 ? -0.06 : 0.01)], [sx * 0.075, 0.02, z]], { seg: 4, rad: 5, ref: AZ, cap0: false,
      extra: X(part, sx, [0, 0.74, z]), radius: (t) => { const r = pl(t, [[0, 0.05], [0.4, 0.028], [1, 0.02]]); return [r, r]; },
      color: (t) => (t > 0.85 ? dark : t < 0.3 ? back : face) });
  }
  B.cone(V(0, 0.76, -0.46), V(0, -0.4, -1), 0.08, 0.03, white, 0, 0, 1, 4, [0, 0, 0, 0]);
  return B.geometry({ extra: true });
}

// ======================================================================================
export function create(ctx) {
  const { scene, heightAt, U, HIGH, MOBILE } = ctx;
  const LOWD = !HIGH;
  const group = new THREE.Group();
  group.name = 'fauna';
  const hotspots = [];

  // ---------- caravan path: a closed loop at r ≈ 57–75, swinging wide around the ovoo and inside the lake shore ----------
  const OV = Math.atan2(-64, -10);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pathR = (a) => 61 + 3 * Math.sin(2 * a + 0.5) + 11 * Math.exp(-(wrap(a - OV) ** 2) / (2 * 0.2 * 0.2)) - 1.5 * Math.exp(-(wrap(a + 2.78) ** 2) / 0.05);
  const loopPts = [];
  for (let i = 0; i < 120; i++) { const a = (i / 120) * TAU; const r = pathR(a); loopPts.push(V(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const loop = new THREE.CatmullRomCurve3(loopPts, true, 'centripetal');
  const LOOP_LEN = loop.getLength();

  const nCamels = MOBILE ? 1 : 5;   // phones: one ridden camel (each camel is a skinned draw call)
  const SPACING = 4.6, SPEED = 0.85, STRIDE = 1.9;
  const camelMat = furMaterial(HIGH);
  const geoRider = camelGeometry('rider', LOWD), geoPack = camelGeometry('pack', LOWD);
  const tints = ['#ffffff', '#f2e6d6', '#ffffff', '#e7d9c6', '#fff4e8'];
  const camels = [];
  for (let i = 0; i < nCamels; i++) {
    const m = i === 0 ? camelMat : furMaterial(HIGH);
    m.color.set(tints[i % tints.length]);
    if (i === 2) m.color.multiplyScalar(0.82);
    const c = makeCamel(i === 0 ? geoRider : geoPack, m, HIGH);
    c.phase = i * 1.7;
    group.add(c.group);
    camels.push(c);
  }
  // start in the home-view background, walking toward the ovoo
  let sLead = (((-2.2 + TAU) % TAU) / TAU) * LOOP_LEN;
  hotspots.push({ key: 'camel', target: camels[Math.min(1, nCamels - 1)].group, offset: V(0, 3.1, 0) });

  // ropes: rein (rider's hand → lead nose) and nose → saddle of the camel ahead; one dynamic mesh
  const RS = 10, RR = 3, nRopes = nCamels;
  const ropeGeo = new THREE.BufferGeometry();
  const ropePos = new Float32Array(nRopes * (RS + 1) * RR * 3);
  const ropeIdx = [];
  for (let r = 0; r < nRopes; r++) for (let s = 0; s < RS; s++) for (let k = 0; k < RR; k++) {
    const b = r * (RS + 1) * RR, a0 = b + s * RR + k, a1 = b + s * RR + ((k + 1) % RR), c0 = a0 + RR, c1 = a1 + RR;
    ropeIdx.push(a0, c0, a1, a1, c0, c1);
  }
  const ropeNrm = new Float32Array(ropePos.length);
  ropeGeo.setAttribute('position', new THREE.BufferAttribute(ropePos, 3));
  ropeGeo.setAttribute('normal', new THREE.BufferAttribute(ropeNrm, 3));
  ropeGeo.setIndex(ropeIdx);
  const ropes = new THREE.Mesh(ropeGeo, new THREE.MeshLambertMaterial({ color: '#4a3524' }));
  ropes.frustumCulled = false;
  group.add(ropes);
  if (MOBILE) { ropes.visible = false; ropes.userData.off = true; }   // phones: 1.6 cm ropes at r ≈ 60 m are sub-pixel (−1 draw call)
  const ra = V(0, 0, 0), rb = V(0, 0, 0), rp = V(0, 0, 0), rq = V(0, 0, 0), rt = V(0, 0, 0), rs = V(0, 0, 0), rn = V(0, 0, 0);
  function setRope(r, a, b, sag) {
    let o = r * (RS + 1) * RR * 3;
    for (let s = 0; s <= RS; s++) {
      const u = s / RS;
      rp.lerpVectors(a, b, u); rp.y -= sag * 4 * u * (1 - u);
      const u2 = Math.min(1, u + 0.05), u1 = Math.max(0, u - 0.05);
      rq.lerpVectors(a, b, u2); rq.y -= sag * 4 * u2 * (1 - u2);
      rt.lerpVectors(a, b, u1); rt.y -= sag * 4 * u1 * (1 - u1);
      rt.subVectors(rq, rt).normalize();
      rs.crossVectors(rt, UP).normalize(); rn.crossVectors(rs, rt);
      for (let k = 0; k < RR; k++) {
        const an = (k / RR) * TAU, w = 0.016, ca = Math.cos(an), sa = Math.sin(an);
        const nx = rs.x * ca + rn.x * sa, ny = rs.y * ca + rn.y * sa, nz = rs.z * ca + rn.z * sa;
        ropeNrm[o] = nx; ropePos[o++] = rp.x + nx * w;
        ropeNrm[o] = ny; ropePos[o++] = rp.y + ny * w;
        ropeNrm[o] = nz; ropePos[o++] = rp.z + nz * w;
      }
    }
  }

  const cp = V(0, 0, 0), ct = V(0, 0, 0);
  function updateCamels(time, dt) {
    sLead = (sLead + SPEED * dt) % LOOP_LEN;
    for (let i = 0; i < camels.length; i++) {
      const c = camels[i];
      const s = (sLead - i * SPACING + LOOP_LEN * 4) % LOOP_LEN;
      const u = s / LOOP_LEN;
      loop.getPointAt(u, cp); loop.getTangentAt(u, ct);
      const yaw = Math.atan2(ct.x, ct.z);
      const fx = cp.x + ct.x * 0.8, fz = cp.z + ct.z * 0.8, bx = cp.x - ct.x * 0.85, bz = cp.z - ct.z * 0.85;
      const hF = heightAt(fx, fz), hB = heightAt(bx, bz);
      const ph = (s / STRIDE) * TAU;
      c.group.position.set(cp.x, (hF + hB) / 2 - 0.02, cp.z);
      c.group.rotation.set(-Math.atan2(hF - hB, 1.65), yaw, 0);
      const B = c.bones;
      // pacing: both legs on one side swing together → the famous side-to-side rocking
      const leg = (ub, lb, psi, A, Kk) => {
        B[ub].rotation.x = -A * Math.sin(psi);
        B[lb].rotation.x = Kk * Math.pow(Math.max(0, Math.cos(psi)), 1.6);
      };
      leg(CB.FLu, CB.FLl, ph, 0.36, 0.95);
      leg(CB.HLu, CB.HLl, ph - 0.45, 0.4, 0.75);
      leg(CB.FRu, CB.FRl, ph + Math.PI, 0.36, 0.95);
      leg(CB.HRu, CB.HRl, ph + Math.PI - 0.45, 0.4, 0.75);
      B[CB.root].position.y = 1.5 + 0.035 * Math.cos(2 * ph);
      B[CB.root].rotation.z = 0.055 * Math.sin(ph);
      B[CB.root].rotation.x = 0.015 * Math.sin(2 * ph + 0.8);
      B[CB.neck].rotation.x = 0.06 * Math.sin(2 * ph + 0.6);
      B[CB.neck].rotation.y = 0.12 * Math.sin(time * 0.21 + i * 1.9);
      B[CB.head].rotation.x = -0.05 * Math.sin(2 * ph + 0.6) + 0.04 * Math.sin(time * 0.37 + i);
      B[CB.tail].rotation.z = 0.22 * Math.sin(time * 1.15 + i * 2.1);
      B[CB.tail].rotation.x = 0.08;
      c.group.updateMatrixWorld(true);
    }
    if (MOBILE) return;   // phones: no ropes
    for (let i = 0; i < camels.length; i++) {
      const c = camels[i];
      c.nose.getWorldPosition(ra);
      if (i === 0) { c.hand.getWorldPosition(rb); setRope(0, ra, rb, 0.12); }
      else { camels[i - 1].tail.getWorldPosition(rb); setRope(i, ra, rb, 0.35); }
    }
    ropeGeo.attributes.position.needsUpdate = true;
    ropeGeo.attributes.normal.needsUpdate = true;
  }

  // ---------- eagles ----------
  const eagleMat = furMaterial(false, 0.85);
  eagleMat.side = THREE.DoubleSide;
  const eGeo = eagleGeometry(LOWD);
  const eagleDefs = [
    { c: V(-10, 0, -64), R: 21, y: 31, w: 1, ph: 0 },          // above the ovoo (hotspot)
    { c: V(6, 0, -8), R: 30, y: 38, w: -1, ph: 2.1 },          // high over the camp
    { c: V(-40, 0, -30), R: 26, y: 34, w: 1, ph: 4.0 },
  ].slice(0, MOBILE ? 1 : 3);   // phones: only the ovoo eagle (hotspot), −1 draw call
  const eagles = eagleDefs.map((d, i) => {
    const e = makeEagle(eGeo, eagleMat, 1.05);
    Object.assign(e, d, { nextFlap: 3 + i * 4, flapT: -1 });
    group.add(e.group);
    return e;
  });
  hotspots.push({ key: 'eagle', target: eagles[0].group, offset: V(0, 0.9, 0) });
  const fwd = V(0, 0, 0), inw = V(0, 0, 0), eu = V(0, 0, 0), ex = V(0, 0, 0), M = new THREE.Matrix4();
  function updateEagles(time, dt) {
    for (const e of eagles) {
      const v = 6.2, om = (v / e.R) * e.w;
      const a = e.ph + time * om;
      const wob = 1 + 0.08 * Math.sin(time * 0.11 + e.ph);
      const R = e.R * wob;
      const x = e.c.x + Math.cos(a) * R, z = e.c.z + Math.sin(a) * R;
      const y = e.y + 3 * Math.sin(time * 0.13 + e.ph) + (e.c.y || 0);
      e.group.position.set(x, y, z);
      fwd.set(-Math.sin(a) * e.w, 0.03 * Math.cos(time * 0.13 + e.ph), Math.cos(a) * e.w).normalize();
      inw.set(e.c.x - x, 0, e.c.z - z).normalize();
      const bank = 0.36;
      eu.copy(UP).multiplyScalar(Math.cos(bank)).addScaledVector(inw, Math.sin(bank)).normalize();
      ex.crossVectors(eu, fwd).normalize(); eu.crossVectors(fwd, ex);
      M.makeBasis(ex, eu, fwd); e.group.quaternion.setFromRotationMatrix(M);
      // glide most of the time, short bursts of deep wingbeats
      if (e.flapT < 0 && time > e.nextFlap) e.flapT = 0;
      let sh = 0.09 + 0.03 * Math.sin(time * 1.7 + e.ph), wr = -0.04 + 0.03 * Math.sin(time * 2.3 + e.ph);
      if (e.flapT >= 0) {
        e.flapT += dt;
        const n = 4, f = 2.1, T = n / f;
        const env = Math.sin(Math.PI * Math.min(1, e.flapT / T));
        const w = e.flapT * f * TAU;
        sh += env * 0.62 * Math.sin(w);
        wr += env * 0.42 * Math.sin(w - 0.9);
        e.bones[EB.root].position.y = -env * 0.06 * Math.sin(w);
        if (e.flapT > T) { e.flapT = -1; e.nextFlap = time + 7 + ((e.ph * 7.3 + time) % 7); }
      }
      e.bones[EB.Ls].rotation.z = sh; e.bones[EB.Lw].rotation.z = wr;
      e.bones[EB.Rs].rotation.z = -sh; e.bones[EB.Rw].rotation.z = -wr;
      e.bones[EB.tail].rotation.y = 0.12 * Math.sin(time * 0.5 + e.ph) * e.w;
    }
  }

  // ---------- gazelle herd beyond r = 100 to the south-east (graze, then a sudden dash) ----------
  const nGaz = MOBILE ? 7 : 14;
  const gGeo = gazelleGeometry();
  const anim = new Float32Array(nGaz * 3);
  const animAttr = new THREE.InstancedBufferAttribute(anim, 3);
  gGeo.setAttribute('aAnim', animAttr);
  const gMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  gMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aX; attribute vec3 aAnim; uniform float uTime;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float part = aX.x;
        vec3 piv = vec3(0.0, aX.z, aX.w);
        float ang = 0.0;
        if (part > 0.5 && part < 2.5) {
          float off = part < 1.5 ? 0.0 : 2.2;
          ang = aAnim.y * 0.85 * sin(uTime * 12.0 + aAnim.x + off) + (1.0 - aAnim.y) * 0.04 * sin(uTime * 0.8 + aAnim.x + aX.y);
        } else if (part > 2.5) {
          ang = aAnim.z * 1.55 - aAnim.y * 0.25 + 0.05 * sin(uTime * 3.0 + aAnim.x);
        }
        if (ang != 0.0) {
          vec3 q = transformed - piv; float cs = cos(ang), sn = sin(ang);
          q.yz = vec2(q.y * cs - q.z * sn, q.y * sn + q.z * cs);
          transformed = piv + q;
        }`);
  };
  const herd = new THREE.InstancedMesh(gGeo, gMat, nGaz);
  herd.frustumCulled = false;
  group.add(herd);
  const R2 = rnd(42);
  const gz = Array.from({ length: nGaz }, () => ({ ox: (R2() - 0.5) * 16, oz: (R2() - 0.5) * 12, ph: R2() * TAU, head: R2() * TAU, graze: R2(), run: 0, sc: 0.9 + R2() * 0.25 }));
  const H = { a: 0.3, dir: 1, mode: 'graze', t: 0, dur: 14 };
  const HR = 74, A0 = 0.05, A1 = 0.6;   // inside R 85, east of the camp (was r 124)
  const gd = new THREE.Object3D();
  function updateHerd(time, dt) {
    H.t += dt;
    if (H.t > H.dur) {
      H.t = 0;
      if (H.mode === 'graze') { H.mode = 'run'; H.dur = 6 + R2() * 3; if (H.a > A1 - 0.25) H.dir = -1; else if (H.a < A0 + 0.25) H.dir = 1; else if (R2() < 0.4) H.dir *= -1; }
      else { H.mode = 'graze'; H.dur = 18 + R2() * 16; }
    }
    const running = H.mode === 'run';
    const env = running ? Math.min(1, H.t / 0.8, (H.dur - H.t) / 1.2) : 0;
    H.a = Math.min(A1, Math.max(A0, H.a + ((env * 10.5) / HR) * H.dir * dt));
    const cx = Math.cos(H.a) * HR, cz = Math.sin(H.a) * HR;
    const tx = -Math.sin(H.a) * H.dir, tz = Math.cos(H.a) * H.dir;
    const runYaw = Math.atan2(tx, tz);
    gz.forEach((q, i) => {
      q.run += (env - q.run) * Math.min(1, dt * 3);
      if (!running) q.head += Math.sin(time * 0.15 + q.ph) * dt * 0.2;
      const k = q.run;
      const yaw = Math.atan2(Math.sin(runYaw) * k + Math.sin(q.head) * (1 - k), Math.cos(runYaw) * k + Math.cos(q.head) * (1 - k));
      const spread = 1 - 0.35 * k;
      const lx = q.ox * spread, lz = q.oz * spread;
      // offsets in the herd frame (lateral, along the run direction)
      const x = cx + tz * lx + tx * lz, z = cz - tx * lx + tz * lz;
      const bound = k * Math.abs(Math.sin(time * 6 + q.ph)) * 0.22;
      gd.position.set(x, heightAt(x, z) + bound, z);
      gd.rotation.set(0, yaw, 0);
      gd.scale.setScalar(q.sc);
      gd.updateMatrix();
      herd.setMatrixAt(i, gd.matrix);
      const grazing = (1 - k) * (Math.sin(time * 0.35 + q.ph * 3) > -0.45 ? 1 : 0);
      q.graze += (grazing - q.graze) * Math.min(1, dt * 1.5);
      anim[i * 3] = q.ph; anim[i * 3 + 1] = k; anim[i * 3 + 2] = q.graze;
    });
    herd.instanceMatrix.needsUpdate = true;
    animAttr.needsUpdate = true;
  }

  function update(time, dt) {
    dt = Math.min(dt || 0.016, 0.1);
    updateCamels(time, dt);
    updateEagles(time, dt);
    updateHerd(time, dt);
  }
  update(0, 0.016);
  // lod 1 (region seen from afar): eagles, gazelles, caravan + ropes are sub-pixel detail → hidden (menggu.js)
  for (const o of [herd, ropes, ...eagles.map((e) => e.group), ...camels.map((c) => c.group)]) o.userData.lod1Hide = true;
  return { group, update, hotspots };
}
