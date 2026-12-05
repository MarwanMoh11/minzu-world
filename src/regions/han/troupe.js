// region-han troupe (盛典 procession): 舞龙舞狮 — research/han/world.json `performance` (exact):
// pearl-bearer walking backwards and weaving → dragon (head + sections + tail on poles; section i height
// 1.6 + 0.6·sin(2π·t/1.2 − 0.7·i), lateral sway with the same lag; one figure-8 + a dive in perform) → two southern lions
// (mirror eyes blink, mouth opens, bob on every beat, shake, crouch then rear) → drum cart + gong → firecracker string
// (smoke + red paper bits pulsing on the beats). Ring/finale: the dragon coils along the arc, lions bob at the arc end.
// Pose = pure function of the TroupeState times (seekable). Draw calls: crowd 1 + rig 1 (dragon body deformed along the
// pole-top spline in the vertex shader, dragon head, lions, pearl, cart = ONE mesh with rigid "bones") + smoke 1 (+ paper 1 desk).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, TG, paint } from '../../kit/geo.js';
import { CEREMONY } from '../../contracts.js';
import { lionParts } from './build.js';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// ---------------------------------------------------------------- crowd anims (t = troupe clock + phase)
const ANIMS = {
  // dragon pole dancer: bent-knee trot on the beat (2 steps/s), both hands on the pole, arms rise with the body wave
  dpole: `float w = sin(t*TAU/1.2); float st = sin(t*TAU); float lift = 0.5 + 0.5*w;
    p.hips.y = -0.13 + 0.05*abs(st)*amp; p.e[J_SPINE].x = 0.16 - 0.1*lift; p.e[J_HEAD].x = -0.25;
    p.e[J_THIGH_L].x = -0.35 + 0.45*st*amp; p.e[J_KNEE_L].x = 0.5 + 0.35*max(-st,0.0)*amp;
    p.e[J_THIGH_R].x = -0.35 - 0.45*st*amp; p.e[J_KNEE_R].x = 0.5 + 0.35*max(st,0.0)*amp;
    p.e[J_ARM_L].x = -1.45 - 1.05*lift; p.e[J_ARM_R].x = -1.35 - 1.05*lift; p.e[J_ARM_L].z = -0.18; p.e[J_ARM_R].z = 0.18;
    p.e[J_ELBOW_L].x = -0.55 + 0.35*lift; p.e[J_ELBOW_R].x = -0.6 + 0.35*lift; p.e[J_HIPS].y = 0.12*w*amp;`,
  // pearl-bearer: walking (backwards — mirrored by the heading), pole held forward-up in both hands, swaying
  pearl: `float st = sin(t*TAU); float w = sin(t*TAU*0.5);
    p.hips.y = -0.08 + 0.04*abs(st)*amp; p.e[J_SPINE].x = -0.08; p.e[J_SPINE].y = 0.25*w*amp; p.e[J_HEAD].x = -0.2;
    p.e[J_THIGH_L].x = -0.15 + 0.45*st*amp; p.e[J_KNEE_L].x = 0.3 + 0.4*max(-st,0.0)*amp;
    p.e[J_THIGH_R].x = -0.15 - 0.45*st*amp; p.e[J_KNEE_R].x = 0.3 + 0.4*max(st,0.0)*amp;
    p.e[J_ARM_L].x = -1.55 - 0.25*w; p.e[J_ARM_R].x = -1.25 - 0.25*w; p.e[J_ARM_L].z = -0.12; p.e[J_ARM_R].z = 0.12;
    p.e[J_ELBOW_L].x = -0.5; p.e[J_ELBOW_R].x = -0.7;`,
  drum: `float s = sin(t*TAU*1.0);
    p.e[J_SPINE].x = 0.12; p.hips.y = -0.03*abs(s);
    p.e[J_ARM_L].x = -0.75 - 0.5*max(s,0.0); p.e[J_ARM_R].x = -0.75 - 0.5*max(-s,0.0); p.e[J_ARM_L].z = 0.25; p.e[J_ARM_R].z = -0.25;
    p.e[J_ELBOW_L].x = -1.0 + 0.4*max(s,0.0); p.e[J_ELBOW_R].x = -1.0 + 0.4*max(-s,0.0);`,
  gong: `float c = fract(t*0.5); float hit = smoothstep(0.0, 0.12, c) * (1.0 - smoothstep(0.12, 0.6, c));
    p.e[J_ARM_L].x = -1.15; p.e[J_ARM_L].z = 0.25; p.e[J_ELBOW_L].x = -0.5;
    p.e[J_ARM_R].x = -0.5 - 0.7*hit; p.e[J_ARM_R].y = -0.4 + 0.6*hit; p.e[J_ELBOW_R].x = -0.9 + 0.5*hit; p.e[J_SPINE].y = 0.12*hit;`,
};

// ---------------------------------------------------------------- geometry: parts carry aB (bone, −1 = dragon spline) + aS
function part(geo, bone, s = 0) {
  const n = geo.attributes.position.count;
  geo.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(n).fill(bone), 1));
  geo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(n).fill(s), 1));
  return geo;
}
const P = (g, c, bone, s) => part(paint(g, c), bone, s);

/** Dragon body: tube along s ∈ [0, nP−1] (x/y = cross-section, z = along-tangent offset), scales + belly fringe + dorsal fins + tail. */
function dragonBody(nP, low) {
  const out = [], rad = low ? 7 : 10, per = low ? 4 : 7, rings = (nP - 1) * per + 1;
  const pos = [], nrm = [], col = [], idx = [], c = new THREE.Color(), GREEN = new THREE.Color('#2f8a4e'), GREEN2 = new THREE.Color('#3fa85c');
  const GOLD = new THREE.Color('#e0b040'), GOLD2 = new THREE.Color('#c99227'), CREAM = new THREE.Color('#f3e3b0');
  const S = [];
  for (let j = 0; j < rings; j++) {
    const s = j / per, u = s / (nP - 1), r = 0.34 * (1 - 0.62 * u * u) * (j === 0 ? 0.9 : 1);
    for (let k = 0; k <= rad; k++) {
      const th = (k / rad) * TAU, cy = Math.cos(th), sx = Math.sin(th);
      pos.push(sx * r, cy * r * 0.92, 0); nrm.push(sx, cy, 0); S.push(s);
      if (cy > 0.35) c.copy((j + k) % 2 ? GREEN : GREEN2); else if (cy > -0.45) c.copy((j + k) % 2 ? GOLD : GOLD2); else c.copy(CREAM);
      col.push(c.r, c.g, c.b, 1);
    }
  }
  for (let j = 0; j < rings - 1; j++) for (let k = 0; k < rad; k++) {
    const a = j * (rad + 1) + k, b = a + rad + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const tube = new THREE.BufferGeometry();
  tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tube.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  tube.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  tube.setIndex(idx);
  tube.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(S.length).fill(-1), 1));
  tube.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  out.push(tube);
  // belly fringe (red ribbon) + gold dorsal fins, one per half section
  const step = low ? 1 : 0.5;
  for (let s = 0.25; s < nP - 1; s += step) {
    const u = s / (nP - 1), r = 0.34 * (1 - 0.62 * u * u);
    out.push(P(TG(G.box(0.02, 0.24, step * 0.95), 0, -r - 0.08, 0), '#c8272d', -1, s));
    out.push(P(TG(G.cone(0.07, 0.22, 4), 0, r + 0.06, 0.04, 0.5, 0, 0), '#f0c24a', -1, s));
  }
  // tail fin (beyond the last point, along +tangent)
  for (const sy of [-1, 1]) out.push(P(TG(G.cone(0.16, 0.7, 4), 0, sy * 0.12, 0.35, Math.PI / 2, 0, sy * 0.4, 1, 1, 0.35), sy > 0 ? '#e0b040' : '#c8272d', -1, nP - 1));
  return out;
}

/** Dragon head (bone), facing +z, origin at the neck. Big red-and-gold head, open mouth, whiskers, antlers, white mane. */
function dragonHead(b, low) {
  const o = [], A = (g, c) => o.push(P(g, c, b)), seg = low ? 7 : 10;
  A(TG(G.sph(0.42, seg), 0, 0.1, 0.32, 0, 0, 0, 1, 0.82, 1.25), '#c8272d');
  A(TG(G.box(0.5, 0.26, 0.55), 0, 0.02, 0.86), '#e0b040');
  A(TG(G.sph(0.15, 6), 0, 0.12, 1.12), '#c8272d');
  for (const sx of [-1, 1]) A(TG(G.sph(0.06, 5), sx * 0.09, 0.2, 1.22), '#1a1a1a');
  A(TG(G.box(0.46, 0.08, 0.55), 0, -0.3, 0.78, 0.38, 0, 0), '#c8272d');            // lower jaw, open
  A(TG(G.box(0.42, 0.14, 0.5), 0, -0.12, 0.8), '#5a0d10');                          // mouth
  A(TG(G.box(0.42, 0.05, 0.05), 0, -0.07, 1.08), '#f6f1e6');                        // teeth
  A(TG(G.box(0.38, 0.05, 0.05), 0, -0.36, 0.98, 0.38, 0, 0), '#f6f1e6');
  for (const sx of [-1, 1]) {
    A(TG(G.sph(0.11, 7), sx * 0.21, 0.34, 0.62), '#f6f4ee'); A(TG(G.sph(0.055, 5), sx * 0.23, 0.36, 0.71), '#141414');
    A(TG(G.box(0.22, 0.07, 0.12), sx * 0.21, 0.47, 0.6, 0, 0, sx * 0.25), '#f0c24a');
    A(G.rod([sx * 0.15, 0.42, 0.28], [sx * 0.34, 0.98, -0.12], 0.045, 0.025, 5), '#f0c24a');            // antlers
    A(G.rod([sx * 0.25, 0.72, 0.1], [sx * 0.46, 0.86, 0.12], 0.03, 0.015, 4), '#f0c24a');
    A(G.rod([sx * 0.2, 0.06, 1.02], [sx * 0.78, 0.16, 1.35], 0.022, 0.008, 4), '#f6f1e6');            // whiskers
    A(G.rod([sx * 0.22, 0.0, 0.95], [sx * 0.7, -0.22, 1.12], 0.02, 0.008, 4), '#f0c24a');
    A(TG(G.cone(0.12, 0.3, 4), sx * 0.36, 0.05, 0.5, 0, 0, sx * 1.2), '#f0c24a');                     // cheek fins
  }
  for (let i = 0; i < (low ? 5 : 9); i++) { const a = -1.1 + (2.2 * i) / (low ? 4 : 8); A(TG(G.cone(0.08, 0.42, 4), Math.sin(a) * 0.36, 0.12 + Math.cos(a) * 0.3, -0.02, -1.9, 0, -a * 0.6), '#f6f1e6'); }
  for (let i = 0; i < 5; i++) A(TG(G.cone(0.05, 0.3, 4), -0.16 + i * 0.08, -0.5, 0.86, Math.PI, 0, 0), '#f6f1e6'); // beard
  return o;
}

/** Lion (8 bones from b0): body, head, jaw, lids, legs FL FR RL RR. */
function lion(b0, fur, trim, low) {
  const L = lionParts(fur, trim), o = [];
  o.push(part(L.body, b0), part(L.head.clone().translate(...L.headPos), b0 + 1));
  const [hx, hy, hz] = L.headPos;
  o.push(P(TG(G.box(0.5, 0.09, 0.42), hx, hy - 0.3, hz + 0.22), fur, b0 + 2), P(TG(G.box(0.4, 0.045, 0.05), hx, hy - 0.25, hz + 0.42), '#f6f1e6', b0 + 2));
  for (const sx of [-1, 1]) o.push(P(TG(G.sph(0.14, low ? 6 : 8), hx + sx * 0.2, hy + 0.14, hz + 0.38), trim, b0 + 3));
  L.legs.forEach((g, i) => o.push(part(g, b0 + 4 + i)));
  return o;
}

/** Pearl on a 2 m pole (bone), held in front of the bearer, leaning towards the dragon (+z). */
function pearl(b, low) {
  return [
    P(G.rod([0, 1.05, 0.25], [0, 2.5, 0.95], 0.025, 0.02, 5), '#7a5532', b),
    P(TG(G.sph(0.27, low ? 8 : 12), 0, 2.66, 1.05), '#c8272d', b),
    P(TG(G.torus(0.275, 0.03, 4, low ? 10 : 14), 0, 2.66, 1.05, 0.5, 0, 0.3), '#f0c24a', b),
    P(TG(G.torus(0.275, 0.03, 4, low ? 10 : 14), 0, 2.66, 1.05, -0.6, 0.9, 0), '#f0c24a', b),
  ];
}

/** Drum cart (bone): two wheels, red drum, gong on a frame, bamboo pole with the firecracker string. Front = +z. */
function cart(b, low) {
  const o = [], A = (g, c) => o.push(P(g, c, b));
  A(TG(G.box(1.0, 0.08, 1.3), 0, 0.5, 0), '#6a4428');
  for (const sx of [-1, 1]) { A(TG(G.cyl(0.42, 0.42, 0.07, low ? 10 : 14), sx * 0.56, 0.42, 0, 0, 0, Math.PI / 2), '#4a2e1a'); A(TG(G.cyl(0.08, 0.08, 0.1, 6), sx * 0.56, 0.42, 0, 0, 0, Math.PI / 2), '#2a1a10'); }
  A(G.rod([0, 0.5, 0.65], [0, 0.35, 1.25], 0.03, 0.03, 4), '#6a4428');
  A(TG(G.cyl(0.42, 0.42, 0.55, low ? 12 : 16), 0, 0.85, -0.1), '#b8222a');                 // drum body
  A(TG(G.cyl(0.4, 0.4, 0.02, low ? 12 : 16), 0, 1.13, -0.1), '#e9d9b0');                  // skin
  for (const y of [0.6, 1.1]) A(TG(G.torus(0.42, 0.02, 3, low ? 12 : 16), 0, y, -0.1, Math.PI / 2, 0, 0), '#f0c24a');
  for (const sx of [-1, 1]) A(G.rod([sx * 0.42, 0.54, 0.5], [sx * 0.42, 1.75, 0.5], 0.03, 0.03, 4), '#6a4428');
  A(G.rod([-0.42, 1.72, 0.5], [0.42, 1.72, 0.5], 0.025, 0.025, 4), '#6a4428');
  A(TG(G.cyl(0.3, 0.3, 0.04, low ? 12 : 16), 0, 1.32, 0.5, Math.PI / 2, 0, 0), '#d4a84a');                      // gong
  A(TG(G.cyl(0.1, 0.1, 0.05, 8), 0, 1.32, 0.52, Math.PI / 2, 0, 0), '#b8862a');
  A(G.rod([-0.45, 0.54, -0.6], [-0.75, 2.5, -0.9], 0.025, 0.02, 4), '#9a8a4a');                                  // bamboo pole
  for (let i = 0; i < (low ? 8 : 14); i++) A(TG(G.cyl(0.035, 0.035, 0.11, 5), -0.75 + Math.sin(i * 1.7) * 0.02, 2.35 - i * 0.12, -0.9, 0, 0, 0.3 * (i % 2 ? 1 : -1)), '#d2262c');
  return o;
}

// ---------------------------------------------------------------- the skinned material (rigid bones + spline body)
function rigMaterial(nB, nP) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
  const uB = { value: Array.from({ length: nB }, () => new THREE.Matrix4()) }, uP = { value: Array.from({ length: nP }, () => new THREE.Vector3()) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uB = uB; sh.uniforms.uP = uP;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aB; attribute float aS; uniform mat4 uB[${nB}]; uniform vec3 uP[${nP}];
        vec3 hanCR(vec3 a, vec3 b, vec3 c, vec3 d, float f) { float f2 = f*f, f3 = f2*f;
          return 0.5*((2.0*b) + (-a + c)*f + (2.0*a - 5.0*b + 4.0*c - d)*f2 + (-a + 3.0*b - 3.0*c + d)*f3); }
        vec3 hanCRd(vec3 a, vec3 b, vec3 c, vec3 d, float f) { float f2 = f*f;
          return 0.5*((-a + c) + 2.0*(2.0*a - 5.0*b + 4.0*c - d)*f + 3.0*(-a + 3.0*b - 3.0*c + d)*f2); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 hanPos;
        if (aB < -0.5) {
          float s = clamp(aS, 0.0, ${(nP - 1).toFixed(1)} - 0.001); int i = int(floor(s)); float f = s - float(i);
          vec3 a = uP[max(i - 1, 0)], b = uP[i], c = uP[min(i + 1, ${nP - 1})], d = uP[min(i + 2, ${nP - 1})];
          if (aS >= ${(nP - 1).toFixed(1)} - 0.001) f = 1.0;
          vec3 pc = hanCR(a, b, c, d, f), T = normalize(hanCRd(a, b, c, d, f) + vec3(0.0, 0.0, 1e-4));
          vec3 sd = normalize(cross(vec3(0.0, 1.0, 0.0), T)); vec3 up = cross(T, sd);
          hanPos = pc + sd*position.x + up*position.y + T*position.z;
          objectNormal = sd*objectNormal.x + up*objectNormal.y + T*objectNormal.z;
        } else {
          mat4 M = uB[int(aB + 0.5)];
          hanPos = (M * vec4(position, 1.0)).xyz; objectNormal = mat3(M) * objectNormal;
        }`)
      .replace('#include <begin_vertex>', 'vec3 transformed = hanPos;');
  };
  m.customProgramCacheKey = () => `han-troupe-${nB}-${nP}`;
  return { m, uB: uB.value, uP: uP.value };
}

// ---------------------------------------------------------------- createTroupe
export function createTroupe(ctx, opts = {}) {
  const { kit } = ctx, low = !!ctx.MOBILE;
  const nP = low ? 6 : 10, nPole = nP - 1, sp = low ? 1.0 : 0.62;          // control points (head … tail), poles on all but the tail
  const group = new THREE.Group(); group.name = 'han-troupe';
  // bones: lion A 0–7, lion B 8–15, dragon head 16, pearl 17, cart 18
  const BH = 16, BPRL = 17, BC = 18, nB = 19;
  const parts = [...dragonBody(nP, low), ...dragonHead(BH, low), ...lion(0, '#c8272d', '#D9A441', low), ...lion(8, '#e0a526', '#c8272d', low), ...pearl(BPRL, low), ...cart(BC, low)];
  // dragon poles: unit box per pole (y 0..1), stretched in the shader via a dedicated bone-less path → done on the CPU as bones
  // would cost nP more matrices; instead poles are thin spline parts hanging below each control point (aS = i, z = 0).
  for (let i = 0; i < nPole; i++) parts.push(P(TG(G.cyl(0.025, 0.025, 0.9, 4, true), 0, -0.73, 0), '#6a4428', -1, i));
  const geo = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const R = rigMaterial(nB, nP);
  const rig = new THREE.Mesh(geo, R.m); rig.frustumCulled = false; rig.castShadow = false; rig.name = 'han-troupe-rig';
  group.add(rig);

  // people: pearl-bearer + one dancer per pole (+ drummer and gong player on desktop)
  const members = [{ id: 'han', sex: 'm', variant: 0 }];
  for (let i = 0; i < nPole; i++) members.push({ id: 'han', sex: 'm', variant: 1 });
  const nMus = low ? 0 : 2;
  for (let i = 0; i < nMus; i++) members.push({ id: 'han', sex: 'm', variant: 2 });
  const crowd = kit.crowd.createCrowd({ members, anims: ANIMS, seed: opts.seed || 3, seg: low ? 4 : undefined });
  crowd.mesh.frustumCulled = false; crowd.mesh.name = 'han-troupe-people'; group.add(crowd.mesh);
  const T0 = -CEREMONY.MUSIC_T0;
  crowd.set(0, { anim: 'pearl', phase: T0, speed: 1, amp: 1 });
  for (let i = 0; i < nPole; i++) crowd.set(1 + i, { anim: 'dpole', phase: -0.7 * i * 1.2 / TAU, speed: 1, amp: 1 });
  for (let i = 0; i < nMus; i++) crowd.set(1 + nPole + i, { anim: i ? 'gong' : 'drum', phase: T0, speed: 1, amp: 1 });

  // firecrackers: white smoke + red paper bits at the foot of the string (pulse on the beats)
  const smoke = kit.fx.smoke({ count: low ? 24 : 40, color: '#efeae2', rise: 2.2, spread: 0.7, size: 0.9, life: 1.8, opacity: 0.45, wind: [0.2, 0.1], seed: 7 });
  const paper = low ? null : kit.fx.smoke({ count: 50, color: '#d8282e', rise: 1.6, spread: 2.2, size: 0.16, life: 1.3, opacity: 0.95, wind: [0, 0], seed: 9 });
  group.add(smoke.points); if (paper) group.add(paper.points);

  // ---------------------------------------------------------------- path for the dragon head (perform): lead-in + figure-8
  const rho = 1.6, zH = 2.9, path = [];
  {
    const pts = [[0, zH]], Cx1 = rho, Cx2 = -rho;
    for (let k = 1; k <= 64; k++) { const a = Math.PI - (k / 64) * TAU; pts.push([Cx1 + Math.cos(a) * rho, zH + Math.sin(a) * rho]); }     // right lobe (clockwise)
    for (let k = 1; k <= 64; k++) { const a = (k / 64) * TAU; pts.push([Cx2 + Math.cos(a) * rho, zH + Math.sin(a) * rho]); }             // left lobe (counter-clockwise)
    let s = 0; pts.forEach((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); path.push([p[0], p[1], s]); });
  }
  const L8 = path[path.length - 1][2];
  const _q = { x: 0, z: 0, tx: 0, tz: 1 };
  function pathAt(u) {                       // u < 0: straight lead-in along +z ending at (0, zH); then the figure-8 (looping)
    if (u <= 0) { _q.x = 0; _q.z = zH + u; _q.tx = 0; _q.tz = 1; return _q; }
    u %= L8; let i = 0; while (i < path.length - 2 && path[i + 1][2] < u) i++;
    const [ax, az, as] = path[i], [bx, bz, bs] = path[i + 1], l = bs - as || 1, t = (u - as) / l;
    _q.x = ax + (bx - ax) * t; _q.z = az + (bz - az) * t; _q.tx = (bx - ax) / l; _q.tz = (bz - az) / l; return _q;
  }

  // ---------------------------------------------------------------- formation (pure): fills F for a phase/time
  const mkF = () => ({ px: new Float32Array(nP), py: new Float32Array(nP), pz: new Float32Array(nP), pr: [0, 0, 0], ln: [[0, 0, 0], [0, 0, 0]], cart: [0, 0, 0] });
  const FA = mkF(), FB = mkF();
  const wave = (tc, i) => Math.sin((TAU * tc) / 1.2 - 0.7 * i);
  function dive(t, i) {                      // perform 4.0–5.6: heights drop to 0.8 m then surge, travelling down the body
    const u = t - 0.09 * i;
    return { k: ss(3.9, 4.4, u) * (1 - ss(4.6, 5.0, u)), surge: ss(4.6, 5.0, u) * (1 - ss(5.2, 5.8, u)) };
  }
  function perform(F, t, tc) {
    const uH = t < 0.3 ? 0 : (t - 0.3) * 3.0, sw = lerp(0.8, 0.3, ss(0, 1, t));
    for (let i = 0; i < nP; i++) {
      const q = pathAt(uH - i * sp), w = wave(tc, i), d = dive(t, i);
      F.px[i] = q.x + q.tz * sw * w; F.pz[i] = q.z - q.tx * sw * w;
      F.py[i] = lerp(lerp(1.6 + 0.6 * w, 0.8, d.k), 2.5 + 0.2 * w, d.surge);
    }
    const qh = pathAt(uH + 1.5);
    F.pr[0] = qh.x + 0.6 * Math.sin(tc * TAU * 0.5) * qh.tz; F.pr[1] = qh.z - 0.6 * Math.sin(tc * TAU * 0.5) * qh.tx; F.pr[2] = Math.atan2(-qh.tx, -qh.tz);
    const k = ss(0, 1.6, t);
    for (let j = 0; j < 2; j++) { const sx = j ? 1 : -1; F.ln[j][0] = sx * lerp(1.8, 2.9, k); F.ln[j][1] = lerp(-1.6, -2.0, k); F.ln[j][2] = sx * -0.25 * k; }
    F.cart[0] = 0; F.cart[1] = -3.5; F.cart[2] = 0;
  }
  function enter(F, tc) { perform(F, 0, tc); }
  function ringF(F, s, tc) {
    const arc = s.arc, sp2 = arc.spin || 0, r = arc.r, span = arc.a1 - arc.a0, coil = s.phase === 'finale' ? 0.55 : 0.3;
    const bAt = (f) => arc.a0 + span * f + sp2;
    const fHead = 0.86, dF = (sp * 1.05) / (r * span);
    for (let i = 0; i < nP; i++) {
      const b = bAt(fHead - i * dF), w = wave(tc, i), rr = r - 0.2 + coil * Math.sin((TAU * tc) / 2.4 - 0.9 * i);
      F.px[i] = Math.sin(b) * rr; F.pz[i] = -Math.cos(b) * rr; F.py[i] = 1.6 + 0.6 * w;
    }
    const bp = bAt(0.99), rp = r - 0.3 + 0.4 * Math.sin(tc * TAU * 0.5);
    F.pr[0] = Math.sin(bp) * rp; F.pr[1] = -Math.cos(bp) * rp; F.pr[2] = Math.atan2(F.px[0] - F.pr[0], F.pz[0] - F.pr[1]);
    for (let j = 0; j < 2; j++) { const b = bAt(0.06 + j * 0.15), rl = r - 0.4; F.ln[j][0] = Math.sin(b) * rl; F.ln[j][1] = -Math.cos(b) * rl; F.ln[j][2] = Math.atan2(-F.ln[j][0], -F.ln[j][1]); }
    const bc = bAt(0.5), rc = r + 1.7; F.cart[0] = Math.sin(bc) * rc; F.cart[1] = -Math.cos(bc) * rc; F.cart[2] = Math.atan2(-F.cart[0], -F.cart[1]);
  }
  function blend(F, A, B, k) {
    for (let i = 0; i < nP; i++) { F.px[i] = lerp(A.px[i], B.px[i], k); F.py[i] = lerp(A.py[i], B.py[i], k); F.pz[i] = lerp(A.pz[i], B.pz[i], k); }
    F.pr[0] = lerp(A.pr[0], B.pr[0], k); F.pr[1] = lerp(A.pr[1], B.pr[1], k); F.pr[2] = lerpAng(A.pr[2], B.pr[2], k);
    for (let j = 0; j < 2; j++) { F.ln[j][0] = lerp(A.ln[j][0], B.ln[j][0], k); F.ln[j][1] = lerp(A.ln[j][1], B.ln[j][1], k); F.ln[j][2] = lerpAng(A.ln[j][2], B.ln[j][2], k); }
    F.cart[0] = lerp(A.cart[0], B.cart[0], k); F.cart[1] = lerp(A.cart[1], B.cart[1], k); F.cart[2] = lerpAng(A.cart[2], B.cart[2], k);
  }

  // ---------------------------------------------------------------- bone matrices
  const _m = new THREE.Matrix4(), _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _sd = new THREE.Vector3(), _up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const base = (out, x, z, h) => out.makeRotationY(h).setPosition(x, 0, z);
  function poseLion(j, x, z, h, tc, walk, crouch, rear, s) {
    const b0 = j * 8, bt = (tc - CEREMONY.MUSIC_T0) / CEREMONY.BEAT, bf = bt - Math.floor(bt);
    const bob = Math.exp(-bf * 6) * (0.6 + 0.4 * (s.intensity ?? 0.5));                    // on every drum beat
    const shake = 0.35 * Math.sin(tc * TAU * 0.7 + j * 2) * (1 - rear), mouth = 0.12 + 0.38 * Math.max(0, Math.sin(tc * TAU * 1.0 + j));
    const bl = (tc * 0.37 + j * 0.41) % 1, blink = bl < 0.04 ? 1 : 0.06;
    const ky = 1 - 0.28 * crouch, Mb = base(_a, x, z, h);
    // body: lowered by the crouch, pitched up around the rear hips when rearing
    const th = -0.55 * rear;
    _m.copy(Mb).multiply(_b.makeTranslation(0, -0.27 * crouch + 0.05 * bob, 0)).multiply(_b.makeTranslation(0, 0.95, -0.85)).multiply(_b.makeRotationX(th)).multiply(_b.makeTranslation(0, -0.95, 0.85));
    R.uB[b0].copy(_m);
    const Mh = R.uB[b0 + 1].copy(_m).multiply(_b.makeTranslation(0, 1.22, 0.72)).multiply(_b.makeRotationY(shake)).multiply(_b.makeRotationX(-0.25 * bob + 0.2 * crouch - 0.2 * rear)).multiply(_b.makeTranslation(0, -1.22, -0.72));
    R.uB[b0 + 2].copy(Mh).multiply(_b.makeTranslation(0, 1.0, 0.67)).multiply(_b.makeRotationX(mouth)).multiply(_b.makeTranslation(0, -1.0, -0.67));
    R.uB[b0 + 3].copy(Mh).multiply(_b.makeTranslation(0, 1.36, 1.1)).multiply(_b.makeScale(1, blink, 1)).multiply(_b.makeTranslation(0, -1.36, -1.1));
    for (let l = 0; l < 4; l++) {
      const front = l < 2, sw = walk * 0.45 * Math.sin(tc * TAU + (l % 2 ? Math.PI : 0) + (front ? 0 : Math.PI)), lz = front ? 0.55 : -0.85;
      const M = R.uB[b0 + 4 + l];
      if (front) M.copy(Mb).multiply(_b.makeTranslation(0, 0.95, -0.85)).multiply(_b.makeRotationX(th)).multiply(_b.makeTranslation(0, -0.95, 0.85));
      else M.copy(Mb);
      M.multiply(_b.makeTranslation(0, 0.95 * ky, lz)).multiply(_b.makeRotationX(sw - (front ? 0.5 * rear : 0))).multiply(_b.makeScale(1, ky, 1)).multiply(_b.makeTranslation(0, -0.95, -lz));
    }
  }
  function apply(F, s, walkAmp, lionMode) {
    const tc = s.tc;
    for (let i = 0; i < nP; i++) R.uP[i].set(F.px[i], F.py[i], F.pz[i]);
    // dragon head: at point 0, facing away from point 1
    _f.set(F.px[0] - F.px[1], F.py[0] - F.py[1], F.pz[0] - F.pz[1]).normalize();
    _sd.crossVectors(Y, _f).normalize(); _up.crossVectors(_f, _sd);
    R.uB[BH].makeBasis(_sd, _up, _f).setPosition(F.px[0], F.py[0], F.pz[0]);
    // dancers under the poles (facing along the body towards the head), pearl-bearer, pearl
    for (let i = 0; i < nPole; i++) {
      const a = i ? i - 1 : 0, b = i ? i : 1, h = Math.atan2(F.px[a] - F.px[b], F.pz[a] - F.pz[b]);
      crowd.set(1 + i, { x: F.px[i] - Math.sin(h) * 0.38, y: 0, z: F.pz[i] - Math.cos(h) * 0.38, heading: h, amp: walkAmp });
    }
    crowd.set(0, { x: F.pr[0], y: 0, z: F.pr[1], heading: F.pr[2], amp: walkAmp });
    R.uB[BPRL].makeRotationY(F.pr[2]).setPosition(F.pr[0], 0.08 * Math.sin(tc * TAU), F.pr[1]);
    // cart + musicians
    base(R.uB[BC], F.cart[0], F.cart[1], F.cart[2]);
    const ch = F.cart[2], cs = Math.sin(ch), cc = Math.cos(ch);
    for (let i = 0; i < nMus; i++) {
      const lx = i ? 0 : 0, lz = i ? 1.05 : -0.85, x = F.cart[0] + lx * cc + lz * cs, z = F.cart[1] - lx * cs + lz * cc;
      crowd.set(1 + nPole + i, { x, y: 0, z, heading: ch + (i ? Math.PI : 0) });
    }
    _v.set(F.cart[0] + (-0.75 * cc - 0.9 * cs), 0.15, F.cart[1] + (0.75 * cs - 0.9 * cc));
    smoke.points.position.copy(_v); if (paper) paper.points.position.copy(_v);
    // lions
    for (let j = 0; j < 2; j++) poseLion(j, F.ln[j][0], F.ln[j][1], F.ln[j][2], tc, lionMode.walk, lionMode.crouch, lionMode.rear, s);
  }

  // ---------------------------------------------------------------- update (pure function of the state times)
  const lm = { walk: 0, crouch: 0, rear: 0 };
  function update(s) {
    const tc = s.tc, ph = s.phase;
    let walkAmp = 1;
    if (ph === 'enter') { enter(FA, tc); lm.walk = 1; lm.crouch = 0; lm.rear = 0; apply(FA, s, 1, lm); }
    else if (ph === 'perform') {
      perform(FA, s.t, tc);
      lm.walk = lerp(1, 0.3, ss(1.2, 1.8, s.t)); lm.crouch = ss(2.6, 3.2, s.t) * (1 - ss(3.6, 3.9, s.t)); lm.rear = ss(3.7, 4.2, s.t) * (1 - ss(4.8, 5.4, s.t));
      apply(FA, s, 1, lm);
    } else {
      ringF(FB, s, tc);
      if (ph === 'toRing') { perform(FA, 6, tc); blend(FA, FA, FB, ss(0, 2, s.t)); }
      else blend(FA, FB, FB, 0);
      walkAmp = ph === 'close' ? 0.45 : ph === 'toRing' ? 1 : 0.6 + 0.4 * (s.intensity ?? 0.35);
      const cyc = (tc % 6) / 6;
      lm.walk = ph === 'toRing' ? 1 : 0.3; lm.crouch = ph === 'finale' ? ss(0.5, 0.6, cyc) * (1 - ss(0.7, 0.75, cyc)) : 0; lm.rear = ph === 'finale' ? ss(0.75, 0.82, cyc) * (1 - ss(0.92, 1, cyc)) : 0;
      apply(FA, s, walkAmp, lm);
    }
    // firecrackers pop on the beats in perform and finale
    const on = ph === 'perform' || ph === 'finale' ? 1 : ph === 'enter' ? 0.35 : 0;
    const bf = (((tc - CEREMONY.MUSIC_T0) / CEREMONY.BEAT) % 1 + 1) % 1, pulse = 0.45 + 0.55 * Math.exp(-bf * 5);
    smoke.points.visible = on > 0; smoke.uniforms.uOp.value = 0.45 * on * pulse; smoke.update(tc);
    if (paper) { paper.points.visible = on > 0.5; paper.uniforms.uOp.value = 0.95 * pulse; paper.update(tc); }
    crowd.update(tc);
  }
  update({ phase: 'enter', t: 0, T: -2, tc: 10, beat: { n: 0, f: 0, bar: 0 }, intensity: 0.7, arc: { r: 11, a0: 0, a1: 1, spin: 0 } });
  return {
    group, footprint: { w: 4.6, d: 8.2 }, members: members.length + 4, update,
    dispose() { crowd.dispose(); geo.dispose(); R.m.dispose(); smoke.points.geometry.dispose(); smoke.points.material.dispose(); if (paper) { paper.points.geometry.dispose(); paper.points.material.dispose(); } },
  };
}
