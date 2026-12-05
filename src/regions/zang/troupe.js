// region-zang: 锅庄 troupe for the 盛典 (research `performance`): two dungchen (长号) players lead — each ~3 m horn carried level,
// bell end on a helper's shoulder (desktop) or on a light stand (phone, ≤ 6 performers) — then dancers in chuba, men in front,
// women behind, forming a CIRCLE moving CLOCKWISE. Phase A (first 40 % of perform) slow step-step-touch with a knee bounce and
// swinging sleeves; phase B double tempo: men stamp/kick and raise both arms high and outward (雄鹰展翅) flicking sleeves, women
// chest slightly in, arms lower, smaller steps; everyone turns to the centre on accents; white khata in hands.
// Pose is a pure function of the TroupeState times (crowd clock = s.tc, phase = −MUSIC_T0 → bars line up with the beat grid).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CEREMONY } from '../../contracts.js';

const ACC = 'float acc = smoothstep(0.72, 0.84, fract(t / 4.0)) * (1.0 - smoothstep(0.93, 1.0, fract(t / 4.0)));';
/** Custom crowd anims (GLSL bodies). Also used by the region's own 锅庄 circle. */
export const ANIMS = {
  guozhuang_slow: `
    float w = t * TAU * 0.5, s = sin(w), b = abs(sin(t * PI));
    float st = fract(t * 0.5);
    float l1 = sin(clamp(st / 0.33, 0.0, 1.0) * PI), l2 = sin(clamp((st - 0.33) / 0.33, 0.0, 1.0) * PI), l3 = sin(clamp((st - 0.66) / 0.34, 0.0, 1.0) * PI);
    p.hips = vec3(0.03 * s * amp, -0.045 * b * amp, 0.0);
    p.e[J_HIPS] = vec3(0.0, 0.16 * s * amp, 0.0);
    p.e[J_SPINE] = vec3(0.06, -0.06 * s * amp, 0.07 * s * amp);
    p.e[J_HEAD] = vec3(0.04, -0.12 * s * amp, -0.05 * s * amp);
    float sw = sin(w + 0.6);
    p.e[J_ARM_L] = vec3(-0.25 - 0.45 * sw * amp, 0.0, 0.32);
    p.e[J_ARM_R] = vec3(-0.25 - 0.45 * sw * amp, 0.0, -0.32);
    p.e[J_ELBOW_L] = vec3(-0.35 - 0.2 * max(0.0, sw) * amp, 0.0, 0.0);
    p.e[J_ELBOW_R] = vec3(-0.35 - 0.2 * max(0.0, sw) * amp, 0.0, 0.0);
    p.e[J_HAND_L] = vec3(0.0, 0.0, 0.3 * sw * amp);
    p.e[J_HAND_R] = vec3(0.0, 0.0, -0.3 * sw * amp);
    p.e[J_THIGH_L] = vec3(-(0.3 * l1 + 0.35 * l3) * amp, 0.0, 0.05);
    p.e[J_KNEE_L] = vec3((0.45 * l1 + 0.05 * l3 + 0.15 * b) * amp, 0.0, 0.0);
    p.e[J_FOOT_L] = vec3(0.25 * l3 * amp, 0.0, 0.0);
    p.e[J_THIGH_R] = vec3(-0.3 * l2 * amp, 0.0, -0.05);
    p.e[J_KNEE_R] = vec3((0.45 * l2 + 0.15 * b) * amp, 0.0, 0.0);`,
  guozhuang_fast_m: `
    float w = t * TAU, s = sin(w);
    float side = step(0.5, fract(t * 0.5));
    float k = max(0.0, s), stamp = pow(max(0.0, -s), 3.0);
    ${ACC}
    float wing = 0.5 + 0.5 * sin(w * 0.5);
    p.hips = vec3(0.0, (-0.07 * stamp - 0.02) * amp, 0.0);
    p.e[J_HIPS] = vec3(0.0, -1.5708 * acc + 0.14 * s * amp, 0.0);
    p.e[J_SPINE] = vec3(-0.05, 0.0, 0.05 * s * amp);
    p.e[J_HEAD] = vec3(-0.12, 0.0, 0.0);
    float up = (0.95 + 0.95 * wing) * amp;
    p.e[J_ARM_L] = vec3(-0.2, 0.0, 0.45 + up);
    p.e[J_ARM_R] = vec3(-0.2, 0.0, -0.45 - up);
    p.e[J_ELBOW_L] = vec3(-0.2 - 0.35 * k, 0.0, 0.0);
    p.e[J_ELBOW_R] = vec3(-0.2 - 0.35 * k, 0.0, 0.0);
    p.e[J_HAND_L] = vec3(0.0, 0.0, 0.6 * sin(w * 2.0) * amp);
    p.e[J_HAND_R] = vec3(0.0, 0.0, -0.6 * sin(w * 2.0) * amp);
    float kl = k * (1.0 - side), kr = k * side;
    p.e[J_THIGH_L] = vec3(-0.85 * kl * amp, 0.0, 0.06);
    p.e[J_KNEE_L] = vec3((1.6 * kl * (1.0 - kl) + 0.25 * stamp) * amp, 0.0, 0.0);
    p.e[J_FOOT_L] = vec3(-0.3 * kl * amp, 0.0, 0.0);
    p.e[J_THIGH_R] = vec3(-0.85 * kr * amp, 0.0, -0.06);
    p.e[J_KNEE_R] = vec3((1.6 * kr * (1.0 - kr) + 0.25 * stamp) * amp, 0.0, 0.0);
    p.e[J_FOOT_R] = vec3(-0.3 * kr * amp, 0.0, 0.0);`,
  guozhuang_fast_f: `
    float w = t * TAU, s = sin(w), b = abs(sin(w));
    ${ACC}
    p.hips = vec3(0.02 * s * amp, -0.04 * b * amp, 0.0);
    p.e[J_HIPS] = vec3(0.0, -1.5708 * acc + 0.12 * s * amp, 0.0);
    p.e[J_SPINE] = vec3(0.1, 0.0, 0.04 * s * amp);
    p.e[J_CHEST] = vec3(0.1, 0.0, 0.0);
    p.e[J_HEAD] = vec3(0.05, -0.1 * s * amp, 0.0);
    float sw = sin(w + 0.5);
    p.e[J_ARM_L] = vec3(-0.2 - 0.35 * sw * amp, 0.0, 0.32 + 0.2 * max(0.0, sw) * amp);
    p.e[J_ARM_R] = vec3(-0.2 + 0.35 * sw * amp, 0.0, -0.32 - 0.2 * max(0.0, -sw) * amp);
    p.e[J_ELBOW_L] = vec3(-0.3, 0.0, 0.0);
    p.e[J_ELBOW_R] = vec3(-0.3, 0.0, 0.0);
    p.e[J_HAND_L] = vec3(0.0, 0.0, 0.4 * sin(w * 2.0) * amp);
    p.e[J_HAND_R] = vec3(0.0, 0.0, -0.4 * sin(w * 2.0) * amp);
    p.e[J_THIGH_L] = vec3(-0.25 * max(0.0, s) * amp, 0.0, 0.04);
    p.e[J_KNEE_L] = vec3((0.35 * max(0.0, s) + 0.1 * b) * amp, 0.0, 0.0);
    p.e[J_THIGH_R] = vec3(-0.25 * max(0.0, -s) * amp, 0.0, -0.04);
    p.e[J_KNEE_R] = vec3((0.35 * max(0.0, -s) + 0.1 * b) * amp, 0.0, 0.0);`,
  // dungchen player: both hands hold the mouthpiece at the lips; amp > 0 → slow walking legs
  dungchen: `
    float w = t * TAU * 0.55, s = sin(w), c = cos(w), br = sin(t * 0.8);
    p.hips = vec3(0.0, (0.015 * abs(c) - 0.008) * amp, 0.0);
    p.e[J_HIPS] = vec3(0.0, 0.05 * s * amp, 0.0);
    p.e[J_SPINE] = vec3(-0.04 + 0.02 * br, 0.0, 0.0);
    p.e[J_HEAD] = vec3(0.05, 0.0, 0.0);
    p.e[J_ARM_L] = vec3(-1.2, -0.35, 0.1);  p.e[J_ELBOW_L] = vec3(-1.05, 0.0, 0.0);
    p.e[J_ARM_R] = vec3(-1.1, 0.4, -0.08);  p.e[J_ELBOW_R] = vec3(-1.25, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-0.3 * s * amp, 0.0, 0.0); p.e[J_THIGH_R] = vec3(0.3 * s * amp, 0.0, 0.0);
    p.e[J_KNEE_L] = vec3((0.06 + 0.45 * max(0.0, c)) * amp, 0.0, 0.0); p.e[J_KNEE_R] = vec3((0.06 + 0.45 * max(0.0, -c)) * amp, 0.0, 0.0);`,
  // helper: the horn's bell rests on the right shoulder, right hand steadies it
  dungchen_helper: `
    float w = t * TAU * 0.55, s = sin(w), c = cos(w);
    p.hips = vec3(0.0, (0.015 * abs(c) - 0.008) * amp, 0.0);
    p.e[J_SPINE] = vec3(0.02, 0.0, 0.04);
    p.e[J_HEAD] = vec3(0.0, 0.25, 0.0);
    p.e[J_ARM_R] = vec3(-0.55, 0.0, -1.35);  p.e[J_ELBOW_R] = vec3(-2.1, 0.0, 0.0);
    p.e[J_ARM_L] = vec3(0.1 * s * amp, 0.0, 0.12); p.e[J_ELBOW_L] = vec3(-0.2, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-0.3 * s * amp, 0.0, 0.0); p.e[J_THIGH_R] = vec3(0.3 * s * amp, 0.0, 0.0);
    p.e[J_KNEE_L] = vec3((0.06 + 0.45 * max(0.0, c)) * amp, 0.0, 0.0); p.e[J_KNEE_R] = vec3((0.06 + 0.45 * max(0.0, -c)) * amp, 0.0, 0.0);`,
  // 押加 neck tug-of-war: on all fours, pulling forward
  yajia: `
    float pull = 0.5 + 0.5 * sin(t * 1.1);
    p.hips = vec3(0.0, -0.5 - 0.03 * pull, -0.05 * pull);
    p.e[J_HIPS] = vec3(1.2 + 0.08 * pull, 0.0, 0.0);
    p.e[J_SPINE] = vec3(0.12, 0.0, 0.0);
    p.e[J_NECK] = vec3(-0.35, 0.0, 0.0);
    p.e[J_HEAD] = vec3(-0.75, 0.0, 0.0);
    p.e[J_ARM_L] = vec3(-1.3 + 0.12 * pull, 0.0, 0.18); p.e[J_ELBOW_L] = vec3(-0.15, 0.0, 0.0);
    p.e[J_ARM_R] = vec3(-1.3 - 0.12 * pull, 0.0, -0.18); p.e[J_ELBOW_R] = vec3(-0.15, 0.0, 0.0);
    p.e[J_THIGH_L] = vec3(-1.05 - 0.1 * pull, 0.0, 0.12); p.e[J_KNEE_L] = vec3(1.55, 0.0, 0.0); p.e[J_FOOT_L] = vec3(0.6, 0.0, 0.0);
    p.e[J_THIGH_R] = vec3(-1.05 + 0.1 * pull, 0.0, -0.12); p.e[J_KNEE_R] = vec3(1.55, 0.0, 0.0); p.e[J_FOOT_R] = vec3(0.6, 0.0, 0.0);`,
};

/** Dungchen geometry (kit instrument, along +z from the mouthpiece, bell at z = 3) + optional light stand under the bell. */
export function hornGeometry(kit, stand) {
  const g = kit.props.instrument('dungchen');
  if (!stand) return g;
  const { G } = kit.geo;
  const s = kit.geo.mergePainted([
    [G.rod([-0.32, -1.32, 2.86], [0.02, -0.16, 2.86], 0.022, 0.018, 4), '#5a3a20', 0],
    [G.rod([0.32, -1.32, 2.86], [-0.02, -0.16, 2.86], 0.022, 0.018, 4), '#5a3a20', 0],
    [G.rod([-0.12, -0.2, 2.86], [0.12, -0.2, 2.86], 0.02, 0.02, 4), '#5a3a20', 0],
  ]);
  const out = mergeGeometries([g.index ? g : g, s.index ? s : s], false);
  g.dispose(); s.dispose();
  return out;
}

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerpAng = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };

export function createTroupe(ctx, opts = {}) {
  const { kit, MOBILE } = ctx;
  const n = Math.max(4, Math.min(16, opts.members ?? (MOBILE ? 6 : 12)));
  const helpers = n >= 10;
  const nD = n - 2 - (helpers ? 2 : 0), nM = Math.ceil(nD / 2);
  const members = [];
  members.push({ id: 'zang', sex: 'm', variant: 2 }, { id: 'zang', sex: 'm', variant: 2 });              // 0,1 horn players
  if (helpers) members.push({ id: 'zang', sex: 'm', variant: 1 }, { id: 'zang', sex: 'm', variant: 1 });  // 2,3 helpers
  const d0 = members.length;
  for (let j = 0; j < nD; j++) members.push({ id: 'zang', sex: j < nM ? 'm' : 'f', variant: j % 3, item: j < nM ? undefined : 'khata' }); // khata in the women's hands (men's arms go high)
  const crowd = kit.crowd.createCrowd({ members, anims: ANIMS, maxCount: members.length, seed: opts.seed ?? 5, castShadow: !MOBILE, seg: MOBILE ? 4 : undefined });
  const group = new THREE.Group(); group.name = 'troupe-zang';
  crowd.mesh.frustumCulled = false;
  group.add(crowd.mesh);
  const horns = new THREE.InstancedMesh(hornGeometry(kit, !helpers), kit.mat.rig(), 2);
  horns.frustumCulled = false; horns.castShadow = !MOBILE;
  group.add(horns);

  const A = { slow: crowd.anim('guozhuang_slow'), fm: crowd.anim('guozhuang_fast_m'), ff: crowd.anim('guozhuang_fast_f'), horn: crowd.anim('dungchen'), help: crowd.anim('dungchen_helper') };
  const ph = -CEREMONY.MUSIC_T0;
  const rc = helpers ? 2.9 : 2.0, hornL = 3.15;
  // column slots (enter): horn units in front, dancers 3 (desktop) / 2 (phone) abreast behind, men first
  const cols = nD > 6 ? 3 : 2, colSlot = (j) => [((j % cols) - (cols - 1) / 2) * (cols === 3 ? 1.1 : 1.2), -0.6 - Math.floor(j / cols) * 1.0];
  const playerCol = (i) => [(i ? 1 : -1) * 1.0, 0.6], playerCircle = (i) => [(i ? 1 : -1) * (helpers ? 0.7 : 0.6), -(rc + 0.75)];
  const dancerB = (j, t) => { // clockwise angle around the circle at perform time t (pure)
    const ta = Math.min(t, 2.4), tb = Math.max(0, t - 2.4);
    return (j / nD) * Math.PI * 2 + Math.PI + 0.3 * ta + 0.75 * tb;
  };
  const circlePos = (j, t) => { const b = dancerB(j, t); return [Math.sin(b) * rc, -Math.cos(b) * rc, Math.PI / 2 - b]; };
  const arcB = (s, f) => s.arc.a0 + (s.arc.a1 - s.arc.a0) * f + (s.arc.spin || 0);
  const _o = new THREE.Object3D();
  let lastAnim = [];

  function put(i, x, z, heading, anim, amp) {
    if (lastAnim[i] !== anim) { lastAnim[i] = anim; crowd.set(i, { anim, phase: ph, speed: 1 }); }
    crowd.set(i, { x, y: 0, z, heading, amp });
  }
  function hornUnit(i, x, z, heading, walkAmp) {
    put(i, x, z, heading, A.horn, walkAmp);
    const sx = Math.sin(heading), cz = Math.cos(heading);
    if (helpers) put(2 + i, x + sx * (hornL + 0.15), z + cz * (hornL + 0.15), heading, A.help, walkAmp);
    _o.position.set(x + sx * 0.34, 1.5, z + cz * 0.34);
    _o.rotation.set(helpers ? 0.03 : 0.085, heading, 0, 'YXZ');
    _o.updateMatrix(); horns.setMatrixAt(i, _o.matrix);
  }

  function update(s) {
    const T = s.T, ph_ = s.phase;
    const amp = 0.55 + 0.45 * Math.min(1, s.intensity ?? 1);
    if (ph_ === 'enter') {
      for (let i = 0; i < 2; i++) { const [x, z] = playerCol(i); hornUnit(i, x, z, 0, 1); }
      for (let j = 0; j < nD; j++) { const [x, z] = colSlot(j); put(d0 + j, x, z, 0, A.slow, 1); }
    } else if (ph_ === 'perform') {
      const t = s.t, e = sm(0, 1.5, t), fast = t >= 2.4;
      for (let i = 0; i < 2; i++) {
        const [x0, z0] = playerCol(i), [x1, z1] = playerCircle(i), sx = i ? 1 : -1;
        hornUnit(i, x0 + (x1 - x0) * e, z0 + (z1 - z0) * e, lerpAng(0, sx * Math.PI / 2, e), 1 - e);
      }
      for (let j = 0; j < nD; j++) {
        const [x0, z0] = colSlot(j), [x1, z1, h1] = circlePos(j, t);
        put(d0 + j, x0 + (x1 - x0) * e, z0 + (z1 - z0) * e, lerpAng(0, h1, e), fast ? (j < nM ? A.fm : A.ff) : A.slow, 1);
      }
    } else {
      // toRing / ring / finale / close: group sits at the market centre (rotation 0) → local = world offsets
      const r = s.arc.r, k = ph_ === 'toRing' ? sm(0, 2, s.t) : 1;
      const close = ph_ === 'close';
      for (let i = 0; i < 2; i++) {
        const b = arcB(s, i ? 0.97 : 0.03), x1 = Math.sin(b) * (r + 0.7), z1 = -Math.cos(b) * (r + 0.7), h1 = Math.PI - b; // facing outward, horn outward
        const [x0, z0] = playerCircle(i), h0 = (i ? 1 : -1) * Math.PI / 2;
        hornUnit(i, x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, lerpAng(h0, h1, k), k < 1 ? 1 : 0);
      }
      for (let j = 0; j < nD; j++) {
        const f = 0.12 + 0.76 * (j + 0.5) / nD, b = arcB(s, f), rr = r + (j % 2 ? 0.45 : -0.45);
        const sway = close ? 0 : 0.03 * Math.sin(s.tc * Math.PI * 0.5 + j);
        const x1 = Math.sin(b + sway) * rr, z1 = -Math.cos(b + sway) * rr, h1 = Math.PI / 2 - b;
        const [x0, z0, h0] = circlePos(j, 6);
        put(d0 + j, x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, lerpAng(h0, h1, k), close ? A.slow : (j < nM ? A.fm : A.ff), close ? 0.6 : amp);
      }
    }
    horns.instanceMatrix.needsUpdate = true;
    crowd.update(s.tc);
  }
  return {
    group, footprint: { w: 8.6, d: 7.8 }, members: members.length, update,
    dispose() { crowd.dispose(); horns.geometry.dispose(); group.removeFromParent(); },
  };
}
