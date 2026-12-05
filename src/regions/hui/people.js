// region-hui — people: custom crowd anims (花儿 singing, 查拳 4-beat loop), hero rigs (拉面 cook, 掼牛 wrestler, 口弦 player),
// the stretching noodle strands, and the ceremony troupe (查拳 + 花儿 call-and-response). All poses are pure functions of time.
import * as THREE from 'three';

// ---------------------------------------------------------------- GLSL anim bodies (kit crowd: void anim_<name>(float t, float ph, float amp, inout Pose p))
/** 花儿 singer: right hand cupped near the mouth/ear, left hand open and gesturing, head lifts on the long phrase-final note. */
export const SING = /* glsl */`
  float b = sin(t * 1.3); float ph6 = fract(t / 6.0);
  float hold = smoothstep(0.55, 0.75, ph6) * (1.0 - smoothstep(0.9, 1.0, ph6));
  p.hips.x = 0.015 * b * amp;
  p.e[J_SPINE].x = -0.04 - 0.05 * hold; p.e[J_CHEST].x = -0.03;
  p.e[J_HEAD].x = -0.1 - 0.16 * hold; p.e[J_HEAD].y = 0.12 * sin(t * 0.4) * amp; p.e[J_NECK].x = -0.05;
  p.e[J_ARM_R].x = -1.15; p.e[J_ARM_R].z = -0.5; p.e[J_ELBOW_R].x = -2.2; p.e[J_HAND_R].z = 0.45;
  p.e[J_ARM_L].x = -0.45 - 0.35 * hold - 0.12 * b * amp; p.e[J_ARM_L].z = 0.35 + 0.35 * hold; p.e[J_ELBOW_L].x = -0.55 + 0.25 * hold;
`;
/**
 * 查拳 loop on the 120 BPM grid (t = seconds since MUSIC_T0, 2 beats/s, 4-beat loop, all in unison):
 * 1 bow stance + straight punch (other fist at the hip) · 2 horse stance, fists at hips · 3 snap front kick (弹腿)
 * · 4 wide horizontal palm sweep + step. Every 4th loop beat 1 = a small jump with knee raise landing in horse stance.
 */
export const CHAQUAN = /* glsl */`
  float bt = t * 2.0; float q = mod(bt, 4.0); int k = int(floor(q)); int kp = (k + 3) % 4;
  float f = fract(q); float e = smoothstep(0.0, 0.3, f);
  float HY[4] = float[4](-0.11, -0.2, -0.01, -0.05);
  float SPY[4] = float[4](0.32, 0.0, 0.0, -0.12);
  float TLX[4] = float[4](-0.8, -0.95, 0.04, -0.35); float TLZ[4] = float[4](0.05, 0.5, 0.05, 0.12); float KLX[4] = float[4](0.85, 1.25, 0.05, 0.4);
  float TRX[4] = float[4](0.38, -0.95, -1.35, 0.15); float TRZ[4] = float[4](-0.05, -0.5, -0.03, -0.12); float KRX[4] = float[4](0.08, 1.25, 0.2, 0.12);
  float ALX[4] = float[4](0.35, 0.35, 0.35, -0.15); float ALZ[4] = float[4](0.15, 0.2, 0.15, 1.4); float ELX[4] = float[4](-1.75, -1.75, -1.75, -0.12);
  float ARX[4] = float[4](-1.5, 0.35, 0.35, -0.15); float ARZ[4] = float[4](-0.06, -0.2, -0.15, -1.4); float ERX[4] = float[4](-0.04, -1.75, -1.75, -0.12);
  float hy = mix(HY[kp], HY[k], e);
  vec3 tl = vec3(mix(TLX[kp], TLX[k], e), 0.0, mix(TLZ[kp], TLZ[k], e));
  vec3 tr = vec3(mix(TRX[kp], TRX[k], e), 0.0, mix(TRZ[kp], TRZ[k], e));
  float kl = mix(KLX[kp], KLX[k], e), kr = mix(KRX[kp], KRX[k], e);
  if (k == 2) kr = 1.25 * (1.0 - smoothstep(0.18, 0.4, f)) + 1.25 * smoothstep(0.62, 0.9, f);
  vec3 al = vec3(mix(ALX[kp], ALX[k], e), 0.0, mix(ALZ[kp], ALZ[k], e)), ar = vec3(mix(ARX[kp], ARX[k], e), 0.0, mix(ARZ[kp], ARZ[k], e));
  float el = mix(ELX[kp], ELX[k], e), er = mix(ERX[kp], ERX[k], e);
  if (k == 3) { float sw = smoothstep(0.1, 0.8, f); al.y = 0.9 - 0.9 * sw; ar.y = -0.9 + 0.9 * sw; }
  float sp = mix(SPY[kp], SPY[k], e);
  float jump = step(3.0, mod(floor(bt / 4.0), 4.0)) * (k == 0 ? 1.0 : 0.0);
  if (jump > 0.5) {
    float air = sin(3.14159 * clamp(f / 0.62, 0.0, 1.0)), land = smoothstep(0.62, 0.95, f);
    hy = 0.36 * air - 0.2 * land; sp = 0.0;
    tl = vec3(-0.5 * air - 0.95 * land, 0.0, 0.5 * land); kl = 0.9 * air + 1.25 * land;
    tr = vec3(-1.45 * air - 0.95 * land, 0.0, -0.5 * land); kr = 1.8 * air + 1.25 * land;
    ar = vec3(-1.2 * air + 0.35 * land, 0.0, -0.2); er = -0.4 * air - 1.75 * land; al = vec3(0.35, 0.0, 0.2); el = -1.75;
  }
  p.hips.y = hy * amp;
  p.e[J_SPINE].y = sp * amp; p.e[J_SPINE].x = 0.06; p.e[J_HEAD].y = -sp * 0.8; p.e[J_HEAD].x = -0.05;
  p.e[J_THIGH_L] = tl * amp; p.e[J_KNEE_L].x = kl * amp; p.e[J_FOOT_L].x = -0.3 * kl * amp;
  p.e[J_THIGH_R] = tr * amp; p.e[J_KNEE_R].x = kr * amp; p.e[J_FOOT_R].x = -0.3 * kr * amp;
  p.e[J_ARM_L] = al; p.e[J_ELBOW_L].x = el; p.e[J_ARM_R] = ar; p.e[J_ELBOW_R].x = er;
`;

// ---------------------------------------------------------------- noodle strands between the cook's hands (CPU ribbons, ~500 verts)
export function noodleStrands(THREE_, mat) {
  const STR = 9, SEG = 12, W = 0.006, nv = STR * 2 * (SEG + 1) * 2;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = [];
  const off = []; for (let s = 0; s < STR; s++) off.push([Math.sin(s * 2.4) * 0.035, Math.cos(s * 1.7) * 0.03]);
  let v = 0;
  for (let s = 0; s < STR; s++) for (let r = 0; r < 2; r++) {
    for (let i = 0; i <= SEG; i++) {
      if (i < SEG) { const a = v + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      for (let j = 0; j < 2; j++) { const k = (v + i * 2 + j) * 3; if (r) { nor[k + 1] = 1; } else { nor[k + 2] = 1; } }
    }
    v += (SEG + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 1.6);
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'hui-noodles';
  const d = new THREE.Vector3(), perp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
  /** L, R in the mesh's parent space; sag in metres */
  function set(L, R, sag) {
    d.subVectors(R, L); perp.crossVectors(d, up).normalize();
    let w = 0;
    for (let s = 0; s < STR; s++) for (let r = 0; r < 2; r++) for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, bell = Math.sin(Math.PI * u);
      p.copy(L).addScaledVector(d, u); p.y += -sag * 4 * u * (1 - u) * (1 + s * 0.04) + off[s][1] * bell;
      p.addScaledVector(perp, off[s][0] * bell);
      for (let j = 0; j < 2; j++) {
        const sg = j ? 1 : -1, k = w * 3;
        if (r) { pos[k] = p.x + perp.x * W * sg; pos[k + 1] = p.y; pos[k + 2] = p.z + perp.z * W * sg; } else { pos[k] = p.x; pos[k + 1] = p.y + W * sg; pos[k + 2] = p.z; }
        w++;
      }
    }
    g.attributes.position.needsUpdate = true;
  }
  return { mesh, set };
}

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 拉面 cook: pulls the dough apart, swings, folds — 2.6 s cycle. root = Object3D the rig sits in (heading set by caller). */
export function cookAnimator(kit, P, root, noodles) {
  const { human, rig } = kit;
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), pl = new THREE.Vector3(), pr = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  return (time) => {
    human.pose(P.B, 'idle', time, { amp: 0.4 });
    const ph = (time / 2.6) % 1;
    const sep = ph < 0.42 ? 0.22 + 1.12 * sstep(0, 0.42, ph) : ph < 0.56 ? 1.34 : 1.34 - 1.12 * sstep(0.56, 1, ph);
    const lift = ph < 0.42 ? 0.1 * Math.sin(ph / 0.42 * Math.PI) : ph < 0.56 ? 0.06 * Math.sin((ph - 0.42) / 0.14 * Math.PI * 2) : -0.06 * Math.sin((ph - 0.56) / 0.44 * Math.PI);
    const sag = ph < 0.42 ? 0.05 : ph < 0.56 ? 0.04 + 0.03 * Math.sin((ph - 0.42) / 0.14 * Math.PI) : 0.05 + 0.32 * sstep(0.56, 0.95, ph);
    P.B.spine.rotation.x = 0.12; P.B.head.rotation.x = 0.28;
    root.localToWorld(tL.set(sep / 2, 1.2 + lift, 0.45)); root.localToWorld(tR.set(-sep / 2, 1.2 + lift, 0.45));
    root.localToWorld(pl.set(0.9, 0.8, -0.5)); root.localToWorld(pr.set(-0.9, 0.8, -0.5));
    rig.ik2(P.B.armL, P.B.elbowL, P.B.handL, tL, pl); rig.ik2(P.B.armR, P.B.elbowR, P.B.handR, tR, pr);
    if (noodles) { P.hands.L.getWorldPosition(a); P.hands.R.getWorldPosition(b); root.worldToLocal(a); root.worldToLocal(b); noodles.set(a, b, sag); }
  };
}

/** 掼牛 wrestler: braced stance, both hands on the horns (IK to the bull's horn tips), slow calm push. */
export function wrestlerAnimator(kit, P, hornL, hornR) {
  const { human, rig } = kit;
  const pl = new THREE.Vector3(), pr = new THREE.Vector3(), root = P.mesh.parent;
  return (time) => {
    human.pose(P.B, 'idle', time, { amp: 0.3 });
    const s = Math.sin(time * 2 * Math.PI / 7);
    const hs = P.B.spine.position.y / 0.1;
    P.B.hips.position.y -= 0.1 * hs;
    P.B.spine.rotation.x = 0.42 + 0.06 * s; P.B.chest.rotation.x = 0.12; P.B.head.rotation.x = -0.25;
    P.B.thighL.rotation.set(-0.55, 0, 0.12); P.B.kneeL.rotation.x = 0.55; P.B.footL.rotation.x = 0.05;
    P.B.thighR.rotation.set(0.42 + 0.05 * s, 0, -0.12); P.B.kneeR.rotation.x = 0.18; P.B.footR.rotation.x = -0.3;
    root.localToWorld(pl.set(0.8, 1.0, -0.4)); root.localToWorld(pr.set(-0.8, 1.0, -0.4));
    rig.ik2(P.B.armL, P.B.elbowL, P.B.handL, hornL.getWorldPosition(_hl), pl);
    rig.ik2(P.B.armR, P.B.elbowR, P.B.handR, hornR.getWorldPosition(_hr), pr);
  };
}
const _hl = new THREE.Vector3(), _hr = new THREE.Vector3();

/** 口弦 player seated on a bench: left hand holds the jaw harp at the lips, right hand flicks its tongue. */
export function kouxianAnimator(kit, P) {
  const { human } = kit;
  return (time) => {
    human.pose(P.B, 'sit', time, { amp: 0.5 });
    P.B.armL.rotation.set(-1.0, 0.25, 0.38); P.B.elbowL.rotation.set(-2.15, 0, 0); P.B.handL.rotation.set(0, 0, -0.4);
    P.B.armR.rotation.set(-0.95, -0.1, -0.2); P.B.elbowR.rotation.set(-1.75 + 0.07 * Math.sin(time * 17), 0, 0); P.B.handR.rotation.set(0.2 * Math.sin(time * 17 + 1), 0, 0);
    P.B.head.rotation.x = -0.05; P.B.spine.rotation.x = 0.1;
  };
}

// ---------------------------------------------------------------- ceremony troupe (查拳 + 花儿)
/**
 * Two files of martial artists 2 m apart + a man singer in front-left and a woman singer answering from the right.
 * One kit crowd mesh (1 draw call). Pose = f(TroupeState) only (seekable).
 */
export function createHuiTroupe(ctx, opts = {}) {
  const { kit, MOBILE } = ctx;
  const want = Math.max(4, Math.min(opts.members || (MOBILE ? 6 : 10), MOBILE ? 6 : 12));
  const files = Math.max(2, Math.min(8, (want - 2) & ~1)), rows = files / 2;
  const members = [], slots = [];
  for (let i = 0; i < files; i++) {
    members.push({ id: 'hui', sex: 'm', variant: i % 3 === 1 ? 2 : 0 });
    slots.push({ x: (i % 2 ? 1 : -1), z: ((rows - 1) / 2 - Math.floor(i / 2)) * 1.5, role: 'fist' });
  }
  members.push({ id: 'hui', sex: 'm', variant: 2 }); slots.push({ x: -2.2, z: (rows - 1) * 0.75 + 0.9, role: 'sing' });
  members.push({ id: 'hui', sex: 'f', variant: 0 }); slots.push({ x: 2.2, z: (rows - 1) * 0.75 + 0.2, role: 'sing', ph: 3 });
  const n = members.length;
  const crowd = kit.crowd.createCrowd({ members, anims: { chaquan: CHAQUAN, sing: SING }, seed: opts.seed ?? 7, seg: MOBILE ? 4 : 6, castShadow: !MOBILE });
  crowd.mesh.frustumCulled = false; crowd.mesh.name = 'hui-troupe';
  const group = new THREE.Group(); group.name = 'troupe-hui'; group.add(crowd.mesh);
  const A = { walk: crowd.anim('walk'), chaquan: crowd.anim('chaquan'), sing: crowd.anim('sing'), heart: crowd.anim('heart') };
  const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const lerpAng = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
  // arc order: singers at the two ends, fists in between
  const arcIdx = []; { let j = 1; for (let i = 0; i < n; i++) arcIdx[i] = slots[i].role === 'sing' ? (slots[i].x < 0 ? 0 : n - 1) : j++; }
  function update(s) {
    const t = s.tc - 10; // beat-aligned clock (MUSIC_T0)
    crowd.update(t);
    const mid = s.arc ? (s.arc.a0 + s.arc.a1) / 2 : 0, th = -mid, c = Math.cos(th), sn = Math.sin(th);
    const px = Math.sin(mid) * 2.5, pz = -Math.cos(mid) * 2.5;
    for (let i = 0; i < n; i++) {
      const sl = slots[i];
      const perfAnim = sl.role === 'sing' ? A.sing : A.chaquan, ph = sl.ph || 0;
      if (s.phase === 'enter') {
        crowd.set(i, { x: sl.x, y: 0, z: sl.z, heading: 0, anim: A.walk, phase: i * 0.13, speed: 1, amp: 1 });
      } else if (s.phase === 'perform') {
        crowd.set(i, { x: sl.x, y: 0, z: sl.z, heading: 0, anim: perfAnim, phase: ph, speed: 1, amp: Math.min(1, 0.3 + s.t / 1.2) });
      } else {
        const b = s.arc.a0 + (s.arc.a1 - s.arc.a0) * ((arcIdx[i] + 0.5) / n) + (s.arc.spin || 0);
        const ax = Math.sin(b) * s.arc.r, az = -Math.cos(b) * s.arc.r, ah = -b;
        if (s.phase === 'toRing') {
          const k = ss(s.t / 2), fx = px + sl.x * c + sl.z * sn, fz = pz - sl.x * sn + sl.z * c;
          crowd.set(i, { x: fx + (ax - fx) * k, y: 0, z: fz + (az - fz) * k, heading: lerpAng(th, ah, k), anim: k < 0.85 ? A.walk : perfAnim, phase: i * 0.13, speed: 1, amp: 1 });
        } else if (s.phase === 'close') {
          crowd.set(i, { x: ax, y: 0, z: az, heading: ah, anim: A.heart, phase: 0, speed: 1, amp: 1 });
        } else {
          crowd.set(i, { x: ax, y: 0, z: az, heading: ah, anim: perfAnim, phase: ph, speed: 1, amp: 0.75 + 0.25 * (s.intensity ?? 1) });
        }
      }
    }
  }
  update({ phase: 'enter', t: 0, T: -2, tc: 10, arc: { r: 11, a0: 0, a1: 0, spin: 0 }, intensity: 0.6 });
  return {
    group, members: n, footprint: { w: 5, d: rows * 1.5 + 1.5 }, update,
    dispose() { crowd.dispose(); },
  };
}
