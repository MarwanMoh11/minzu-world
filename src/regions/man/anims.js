// region-man: custom crowd anims (GLSL bodies for kit crowd) + matching JS forward kinematics so props
// (bells, bows, nets, paddles) can be placed at the same hands/hips. Research: performance notes (ihchina 13002, 13845).
// Joint ids (kit crowd): J_HIPS 0, J_SPINE 1, J_CHEST 2, J_NECK 3, J_HEAD 4, J_ARM_L 5, J_ELBOW_L 6, J_HAND_L 7, J_ARM_R 8,
// J_ELBOW_R 9, J_HAND_R 10, J_THIGH_L 11, J_KNEE_L 12, J_FOOT_L 13, J_THIGH_R 14, J_KNEE_R 15, J_FOOT_R 16.
import * as THREE from 'three';
import { Rig } from '../../kit/rig.js';
import { G, TG } from '../../kit/geo.js';
import * as mat from '../../kit/mat.js';

const TAU = Math.PI * 2;

/** bell-swing twist for 单鼓 dancers: 4-beat period, hard reversals on beats 2 and 4 (bt = beats). Mirrors GLSL `tw`. */
export function danguTwist(bt) { const c = Math.cos((bt - 1) * Math.PI * 0.5); return Math.sign(c) * Math.pow(Math.abs(c), 0.6); }

export const ANIMS = {
  // 单鼓舞: drum held up in the left hand, thin stick strikes on every beat, hips twist so the waist bells crash on beats 2 and 4,
  // T-step shuffle (丁字步蹉步) knees. t = seconds; 120 BPM (beat 0.5 s).
  dangu: /* glsl */`
    float bt = t * 2.0;
    float c = cos((bt - 1.0) * PI * 0.5); float tw = sign(c) * pow(abs(c), 0.6);
    float hit = pow(max(0.0, cos(fract(bt) * TAU)), 6.0);
    float st = sin(bt * PI);
    p.hips = vec3(0.04 * tw * amp, -0.05 - 0.035 * abs(st) * amp, 0.0);
    p.e[J_HIPS] = vec3(0.0, 0.34 * tw * amp, 0.05 * tw * amp);
    p.e[J_SPINE] = vec3(0.06, -0.14 * tw * amp, 0.0);
    p.e[J_CHEST] = vec3(0.02, -0.08 * tw * amp, 0.0);
    p.e[J_HEAD] = vec3(0.08 * hit - 0.05, -0.12 * tw, 0.0);
    p.e[J_ARM_L] = vec3(-1.25, 0.0, 0.55);
    p.e[J_ELBOW_L] = vec3(-0.85, 0.0, 0.0);
    p.e[J_HAND_L] = vec3(0.0, 0.0, 0.25);
    p.e[J_ARM_R] = vec3(-1.05 + 0.3 * hit, 0.0, -0.3);
    p.e[J_ELBOW_R] = vec3(-1.55 + 0.75 * hit, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-0.12 - 0.22 * max(0.0, st) * amp, 0.0, 0.06);
    p.e[J_THIGH_R] = vec3(-0.12 - 0.22 * max(0.0, -st) * amp, 0.0, -0.06);
    p.e[J_KNEE_L] = vec3(0.22 + 0.3 * max(0.0, st) * amp, 0.0, 0.0);
    p.e[J_KNEE_R] = vec3(0.22 + 0.3 * max(0.0, -st) * amp, 0.0, 0.0);
    p.e[J_FOOT_L] = vec3(-0.1, 0.0, 0.0); p.e[J_FOOT_R] = vec3(-0.1, 0.0, 0.0);`,
  // mounted archer (seated on a horse): bow arm raised 30° to the left, string hand draws and holds every 4 beats (no arrow fired)
  archer: /* glsl */`
    float bt = t * 2.0; float c4 = mod(bt, 4.0);
    float dr = 0.5 + 0.5 * smoothstep(0.0, 0.9, c4) * (1.0 - smoothstep(3.0, 3.7, c4));
    p.hips = vec3(0.0);
    p.e[J_HIPS] = vec3(-0.06, 0.0, 0.0);
    p.e[J_SPINE] = vec3(0.04, 0.34, 0.0);
    p.e[J_CHEST] = vec3(0.0, 0.52, 0.0);
    p.e[J_NECK] = vec3(0.0, 0.25, 0.0); p.e[J_HEAD] = vec3(-0.05, 0.2, 0.0);
    p.e[J_ARM_L] = vec3(-2.09, 0.0, 0.08); p.e[J_ELBOW_L] = vec3(-0.05, 0.0, 0.0);
    p.e[J_ARM_R] = vec3(-2.0, 0.0, -0.15 * dr); p.e[J_ELBOW_R] = vec3(-1.1 - 1.2 * dr, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-1.15, 0.0, 0.45); p.e[J_THIGH_R] = vec3(-1.15, 0.0, -0.45);
    p.e[J_KNEE_L] = vec3(1.3, 0.0, 0.0); p.e[J_KNEE_R] = vec3(1.3, 0.0, 0.0);
    p.e[J_FOOT_L] = vec3(-0.2, 0.0, 0.0); p.e[J_FOOT_R] = vec3(-0.2, 0.0, 0.0);`,
  // 珍珠球 thrower: ready stance, one throw per 2.5 s cycle at k = 0 (phase chosen so the throw meets the ball)
  pass: /* glsl */`
    float k = fract(t / 2.5);
    float th = smoothstep(0.9, 0.985, k) + (1.0 - smoothstep(0.0, 0.12, k)) - 1.0;
    th = clamp(th, 0.0, 1.0);
    float rc = smoothstep(0.75, 0.95, k) * (1.0 - smoothstep(0.95, 1.0, k));
    float bob = sin(t * 3.1) * 0.5 + 0.5;
    p.hips = vec3(0.0, -0.09 - 0.02 * bob, 0.0);
    p.e[J_SPINE] = vec3(0.18 - 0.12 * th, 0.25 * rc - 0.2 * th, 0.0);
    p.e[J_ARM_R] = vec3(-0.55 - 1.7 * th - 0.6 * rc, 0.0, -0.25);
    p.e[J_ELBOW_R] = vec3(-1.1 + 0.8 * th, 0.0, 0.0);
    p.e[J_ARM_L] = vec3(-0.8 + 0.3 * th, 0.0, 0.3);
    p.e[J_ELBOW_L] = vec3(-0.7, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-0.35, 0.0, 0.12); p.e[J_THIGH_R] = vec3(-0.25, 0.0, -0.12);
    p.e[J_KNEE_L] = vec3(0.55, 0.0, 0.0); p.e[J_KNEE_R] = vec3(0.45, 0.0, 0.0);
    p.e[J_HEAD] = vec3(-0.1, 0.0, 0.0);`,
  // catcher in the scoring zone: both hands hold the hand net (抄网) up, small sways
  catch: /* glsl */`
    float s = sin(t * 1.9);
    p.hips = vec3(0.03 * s, -0.04, 0.0);
    p.e[J_SPINE] = vec3(-0.08, 0.1 * s, 0.0);
    p.e[J_ARM_L] = vec3(-2.2, 0.0, 0.18); p.e[J_ELBOW_L] = vec3(-0.3, 0.0, 0.0);
    p.e[J_ARM_R] = vec3(-2.2, 0.0, -0.18); p.e[J_ELBOW_R] = vec3(-0.3, 0.0, 0.0);
    p.e[J_KNEE_L] = vec3(0.2, 0.0, 0.0); p.e[J_KNEE_R] = vec3(0.2, 0.0, 0.0);
    p.e[J_HEAD] = vec3(-0.25, 0.0, 0.0);`,
  // defender with two shell paddles (蛤蚌): arms forward at chest height
  block: /* glsl */`
    float s = sin(t * 2.3);
    p.hips = vec3(0.05 * s, -0.12, 0.0);
    p.e[J_SPINE] = vec3(0.15, 0.0, 0.0);
    p.e[J_ARM_L] = vec3(-1.35, 0.0, 0.32); p.e[J_ELBOW_L] = vec3(-0.35, 0.0, 0.0);
    p.e[J_ARM_R] = vec3(-1.35, 0.0, -0.32); p.e[J_ELBOW_R] = vec3(-0.35, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-0.4, 0.0, 0.18); p.e[J_THIGH_R] = vec3(-0.4, 0.0, -0.18);
    p.e[J_KNEE_L] = vec3(0.65, 0.0, 0.0); p.e[J_KNEE_R] = vec3(0.65, 0.0, 0.0);`,
};

// ---------------------------------------------------------------- JS forward kinematics (static parts of the poses above)
const OFF = { hips: [0, 0.98, 0], spine: [0, 0.1, 0], chest: [0, 0.2, 0], armL: [0.2, 0.16, 0], armR: [-0.2, 0.16, 0], elbow: [0, -0.29, 0], hand: [0, -0.25, 0], palm: [0, -0.085, 0.035] };
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _t = new THREE.Matrix4();
const step = (M, off, e) => { M.multiply(_t.makeTranslation(off[0], off[1], off[2])); if (e) M.multiply(_m.makeRotationFromEuler(_e.set(e[0], e[1], e[2], 'XYZ'))); return M; };
/** palm position (character space, scale 1) for pose {hips:[3] offset, e:{hips,spine,chest,armL,elbowL,handL,...}} and side 'L'|'R' */
export function palm(P, side, out = new THREE.Vector3()) {
  const e = P.e, M = new THREE.Matrix4();
  M.makeTranslation(OFF.hips[0] + (P.hips?.[0] || 0), OFF.hips[1] + (P.hips?.[1] || 0), OFF.hips[2] + (P.hips?.[2] || 0));
  M.multiply(_m.makeRotationFromEuler(_e.set(...(e.hips || [0, 0, 0]), 'XYZ')));
  step(M, OFF.spine, e.spine); step(M, OFF.chest, e.chest);
  step(M, side === 'L' ? OFF.armL : OFF.armR, e['arm' + side] || [0, 0, side === 'L' ? 0.1 : -0.1]);
  step(M, OFF.elbow, e['elbow' + side]); step(M, OFF.hand, e['hand' + side]); step(M, OFF.palm, null);
  return out.setFromMatrixPosition(M);
}
/** static poses (same numbers as the GLSL above, motion terms at rest) */
export const POSES = {
  archer: { hips: [0, 0, 0], e: { hips: [-0.06, 0, 0], spine: [0.04, 0.34, 0], chest: [0, 0.52, 0], armL: [-2.09, 0, 0.08], elbowL: [-0.05, 0, 0] } },
  catch: { hips: [0, -0.04, 0], e: { spine: [-0.08, 0, 0], armL: [-2.2, 0, 0.18], elbowL: [-0.3, 0, 0], armR: [-2.2, 0, -0.18], elbowR: [-0.3, 0, 0] } },
  block: { hips: [0, -0.12, 0], e: { spine: [0.15, 0, 0], armL: [-1.35, 0, 0.32], elbowL: [-0.35, 0, 0], armR: [-1.35, 0, -0.32], elbowR: [-0.35, 0, 0] } },
};

// ---------------------------------------------------------------- props
/** belt of conical iron waist bells (腰铃), origin = belt centre, ring in the xz plane */
export function bellsGeometry(n = 12) {
  const parts = [];
  const ring = new THREE.TorusGeometry(0.17, 0.018, 4, 14); ring.rotateX(Math.PI / 2); parts.push([ring, '#3a2a1e']);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = Math.sin(a) * 0.19, z = Math.cos(a) * 0.17;
    parts.push([TG(G.cone(0.035, 0.15, 5), x, -0.09, z, Math.PI, 0, 0), i % 2 ? '#7d7a74' : '#9a958c']);
  }
  const g = new THREE.BufferGeometry();
  return mergeColored(parts, g);
}
/** Manchu bow (strongly recurved, long) — origin = grip, limbs along ±y, string toward −z (toward the archer) */
export function bowGeometry() {
  const parts = [];
  const lim = (s) => { const pts = []; for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push(new THREE.Vector3(0, s * u * 0.78, 0.14 * Math.sin(u * Math.PI * 0.85) - 0.05 * u * u * u * 3)); } return pts; };
  for (const s of [-1, 1]) parts.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lim(s)), 8, 0.016, 4), '#5a2e1a']);
  parts.push([TG(G.cyl(0.024, 0.024, 0.16, 5), 0, 0, 0), '#B8231C']);
  parts.push([G.rod([0, -0.78, -0.07], [0, 0.78, -0.07], 0.004, 0.004, 3), '#e8e0cc']);
  return mergeColored(parts, new THREE.BufferGeometry());
}
/** arrow, origin = nock, pointing +z */
export function arrowGeometry() {
  return mergeColored([[G.rod([0, 0, 0], [0, 0, 0.85], 0.008, 0.008, 3), '#8a6a3a'], [TG(G.cone(0.02, 0.07, 4), 0, 0, 0.88, Math.PI / 2, 0, 0), '#555'],
    [TG(G.box(0.002, 0.04, 0.12), 0, 0.012, 0.06), '#f2efe8'], [TG(G.box(0.002, 0.04, 0.12), 0, -0.012, 0.06, 0, 0, Math.PI / 2), '#f2efe8']], new THREE.BufferGeometry());
}
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function mergeColored(parts) {
  const c = new THREE.Color();
  const gs = parts.map(([g, col]) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    c.set(col); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  return mergeGeometries(gs, false);
}
export { mergeColored };

// ---------------------------------------------------------------- 海东青: white gyrfalcon (one SkinnedMesh)
/** faces +z, origin = feet. Bones: body, head, wingL/wingL2, wingR/wingR2, tail. Wings spread along ±x (left = +x). */
export function buildFalcon(scale = 1) {
  const R = new Rig(scale), W = '#F4F6F8', F = '#C9D0D8', D = '#6E7884', Y = '#E0B23A';
  R.bone('root', null, 0, 0, 0); R.bone('body', 'root', 0, 0.12, 0); R.bone('head', 'body', 0, 0.06, 0.2);
  R.bone('tail', 'body', 0, 0.0, -0.17);
  R.bone('wingL', 'body', 0.06, 0.04, 0.05); R.bone('wingL2', 'wingL', 0.3, 0, 0);
  R.bone('wingR', 'body', -0.06, 0.04, 0.05); R.bone('wingR2', 'wingR', -0.3, 0, 0);
  R.add('body', TG(G.lathe([[0, -0.2], [0.06, -0.16], [0.085, -0.05], [0.08, 0.06], [0.055, 0.15], [0, 0.2]], 8), 0, 0, 0, Math.PI / 2, 0, 0), W);
  R.add('body', TG(G.sph(0.06, 6), 0, -0.03, 0.06, 0, 0, 0, 1, 0.8, 1.2), F);
  R.add('head', TG(G.sph(0.052, 8), 0, 0, 0.005, 0, 0, 0, 0.88, 0.9, 1.15), W);
  R.add('head', TG(G.cone(0.022, 0.06, 5), 0, -0.012, 0.07, Math.PI / 2 + 0.5, 0, 0), '#3A3A40');
  R.add('head', TG(G.sph(0.016, 4), 0, -0.004, 0.05), Y);
  for (const s of [-1, 1]) R.add('head', TG(G.sph(0.012, 4), s * 0.035, 0.012, 0.035), '#1A1A1E');
  R.add('tail', TG(G.box(0.1, 0.012, 0.2), 0, 0, -0.1, 0, 0, 0, 1, 1, 1), W);
  R.add('tail', TG(G.box(0.08, 0.014, 0.05), 0, 0.001, -0.17), D);
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    // inner wing (broad), outer wing (pointed, dark-flecked tips)
    const sh = (pts) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(s * x, y))), { depth: 0.012, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -0.006).rotateX(Math.PI / 2);
    const gi = sh([[0, 0.06], [0.3, 0.04], [0.3, -0.1], [0, -0.13]]);
    const go = sh([[0, 0.04], [0.18, 0.0], [0.38, -0.11], [0.14, -0.14], [0, -0.1]]);
    R.add('wing' + k, gi, W); R.add('wing' + k + '2', go, W);
    for (let f = 0; f < 4; f++) R.add('wing' + k, TG(G.box(0.05, 0.016, 0.012), s * (0.06 + f * 0.065), 0.003, -0.02 - (f % 2) * 0.05), D); // dark flecks (white morph)
    R.add('wing' + k + '2', TG(G.box(0.12, 0.006, 0.03), s * 0.26, 0.002, 0.07), D);
    R.add('body', TG(G.cyl(0.008, 0.008, 0.08, 3), s * 0.025, -0.11, 0.02), Y);
  }
  const mesh = R.skinned(mat.rig(), 0.8 * scale);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.9 * scale);
  return { mesh, B: R.B };
}
/** pose the falcon. fold 0 = wings spread, 1 = folded on the back; flap = radians; pitch = body pitch (−1 ≈ upright perched) */
export function poseFalcon(F, { fold = 1, flap = 0, pitch = 0, look = 0, tail = 0 } = {}) {
  const B = F.B;
  B.body.rotation.set(pitch, 0, 0);
  B.head.rotation.set(-pitch * 0.8, look, 0);
  B.tail.rotation.set(-0.15 + tail - pitch * 0.2, 0, 0);
  const fy = fold * 1.45, f2 = fold * 0.12;
  B.wingL.rotation.set(0, fy, flap + fold * 0.25); B.wingR.rotation.set(0, -fy, -flap - fold * 0.25);
  B.wingL2.rotation.set(0, f2, flap * 0.6 * (1 - fold)); B.wingR2.rotation.set(0, -f2, -flap * 0.6 * (1 - fold));
}
