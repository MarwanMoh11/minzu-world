// region-weiwuer: 赛乃姆 custom crowd anims (GLSL, kit/crowd.js Pose conventions) + the ceremony troupe.
// Moves from research performance notes: 三步一抬 (three smooth steps, 4th beat a small back-brush), right arm raised with
// circling wrist, left hand on the chest, 移颈 neck slides, 翻腕 wrist flips, 托帽式 / 拉裙式 poses, fast spins with sudden stops,
// kneel pose. Beat grid: B = t·2 (120 BPM) — crowds are updated with the ceremony clock and phase −MUSIC_T0 so beats align.
import { createCrowd } from '../../kit/crowd.js';
import { CEREMONY } from '../../contracts.js';

const LEGS = /* glsl */`
  float B = t * 2.0; float k = mod(floor(B), 8.0); float f = fract(B); float s = sin(f * PI) * amp;
  float j = mod(k, 4.0); float firstL = k < 4.0 ? 1.0 : 0.0;
  float useFirst = (j < 0.5 || (j > 1.5 && j < 2.5)) ? 1.0 : 0.0;
  float legL = useFirst > 0.5 ? firstL : 1.0 - firstL;
  float brush = j > 2.5 ? 1.0 : 0.0;
  float tx = brush > 0.5 ? 0.34 * s : -0.36 * s, kn = (brush > 0.5 ? 0.8 : 0.5) * s, fx = brush > 0.5 ? 0.4 * s : 0.0;
  p.e[J_THIGH_L].x = legL > 0.5 ? tx : 0.03; p.e[J_KNEE_L].x = legL > 0.5 ? kn : 0.06; p.e[J_FOOT_L].x = legL > 0.5 ? fx : 0.0;
  p.e[J_THIGH_R].x = legL > 0.5 ? 0.03 : tx; p.e[J_KNEE_R].x = legL > 0.5 ? 0.06 : kn; p.e[J_FOOT_R].x = legL > 0.5 ? 0.0 : fx;
  p.hips.y = -0.018 * abs(sin(B * TAU)) * amp - 0.008;
  p.e[J_HIPS].y = 0.07 * sin(B * PI * 0.5) * amp;
  p.e[J_SPINE].x = -0.04; p.e[J_CHEST].x = -0.05;
  float ns = sin(B * PI * 0.5) * smoothstep(0.2, 0.8, abs(sin(B * PI * 0.25)));
  p.e[J_NECK].z = 0.15 * ns * amp; p.e[J_HEAD].z = -0.15 * ns * amp; p.e[J_HEAD].x = -0.06;
`;
const CHEST_L = /* glsl */`
  p.e[J_ARM_L] = vec3(-0.42, -0.75, 0.1); p.e[J_ELBOW_L].x = -1.95; p.e[J_HAND_L].z = -0.35;
`;
export const ANIMS = {
  // walking / circling step: right arm raised, wrist circling; left palm on the chest
  sanam_walk: LEGS + CHEST_L + /* glsl */`
  p.e[J_ARM_R] = vec3(-0.25, 0.0, -2.3 - 0.08 * sin(B * PI) * amp); p.e[J_ELBOW_R].x = -0.5;
  p.e[J_HAND_R] = vec3(0.5 * sin(B * PI), 0.25 * cos(B * PI), 0.5 * cos(B * PI)) * amp;`,
  // facing a partner: 托帽式 (right hand by the cap), wrist flips, neck slides on every 2nd bar
  sanam_pair: /* glsl */`
  float B = t * 2.0; float w = sin(B * PI * 0.5);
  p.hips.y = -0.015 * abs(sin(B * TAU)) * amp; p.e[J_HIPS].y = 0.12 * w * amp;
  p.e[J_SPINE].x = -0.05; p.e[J_CHEST] = vec3(-0.05, 0.08 * w * amp, 0.0);
  float bar2 = step(0.5, fract(B / 8.0));
  float ns = sin(B * PI) * bar2;
  p.e[J_NECK].z = 0.18 * ns * amp; p.e[J_HEAD] = vec3(-0.06, 0.0, -0.18 * ns * amp);
  p.e[J_ARM_R] = vec3(-0.35, 0.0, -2.05); p.e[J_ELBOW_R].x = -1.75; p.e[J_HAND_R] = vec3(0.0, 0.9 * sin(B * PI) * amp, 0.3);
  p.e[J_ARM_L] = vec3(-0.6, 0.0, 0.75 + 0.15 * w * amp); p.e[J_ELBOW_L].x = -0.55; p.e[J_HAND_L] = vec3(0.0, 1.2 * sin(B * PI + 1.6) * amp, 0.0);
  p.e[J_THIGH_L] = vec3(-0.12 * max(0.0, w), 0.0, 0.05); p.e[J_KNEE_L].x = 0.1 + 0.2 * max(0.0, w);
  p.e[J_THIGH_R] = vec3(-0.12 * max(0.0, -w), 0.0, -0.05); p.e[J_KNEE_R].x = 0.1 + 0.2 * max(0.0, -w);`,
  // 拉裙式: right hand raised circling the wrist, left hand holds the skirt edge out
  sanam_skirt: /* glsl */`
  float B = t * 2.0; float w = sin(B * PI * 0.5);
  p.hips.y = -0.015 * abs(sin(B * TAU)) * amp; p.e[J_HIPS].y = -0.12 * w * amp;
  p.e[J_SPINE].x = -0.05; p.e[J_CHEST] = vec3(-0.05, -0.08 * w * amp, 0.0);
  float bar2 = step(0.5, fract(B / 8.0 + 0.25));
  float ns = sin(B * PI) * bar2;
  p.e[J_NECK].z = 0.18 * ns * amp; p.e[J_HEAD] = vec3(-0.06, 0.0, -0.18 * ns * amp);
  p.e[J_ARM_R] = vec3(-0.2, 0.0, -2.4); p.e[J_ELBOW_R].x = -0.6; p.e[J_HAND_R] = vec3(0.5 * sin(B * PI), 0.0, 0.5 * cos(B * PI)) * amp;
  p.e[J_ARM_L] = vec3(0.1, 0.0, 0.55); p.e[J_ELBOW_L].x = -0.25; p.e[J_HAND_L].z = -0.4;
  p.e[J_THIGH_L] = vec3(-0.12 * max(0.0, -w), 0.0, 0.05); p.e[J_KNEE_L].x = 0.1 + 0.2 * max(0.0, -w);
  p.e[J_THIGH_R] = vec3(-0.12 * max(0.0, w), 0.0, -0.05); p.e[J_KNEE_R].x = 0.1 + 0.2 * max(0.0, w);`,
  // spin: arms open overhead in a V, quick small steps (the turn itself is the instance heading)
  sanam_spin: /* glsl */`
  float B = t * 4.0; float s = sin(B * PI);
  p.e[J_SPINE].x = -0.06; p.e[J_HEAD].x = -0.1;
  p.e[J_ARM_L] = vec3(-0.1, 0.0, 2.2); p.e[J_ELBOW_L].x = -0.3; p.e[J_HAND_L].z = 0.5 * s;
  p.e[J_ARM_R] = vec3(-0.1, 0.0, -2.2); p.e[J_ELBOW_R].x = -0.3; p.e[J_HAND_R].z = 0.5 * s;
  p.e[J_THIGH_L].x = -0.18 * max(0.0, s) * amp; p.e[J_KNEE_L].x = 0.1 + 0.35 * max(0.0, s) * amp;
  p.e[J_THIGH_R].x = -0.18 * max(0.0, -s) * amp; p.e[J_KNEE_R].x = 0.1 + 0.35 * max(0.0, -s) * amp;`,
  // kneel on one knee, right hand overhead circling the wrist, left hand on the knee, neck slides
  sanam_kneel: /* glsl */`
  float B = t * 2.0;
  p.hips = vec3(0.0, -0.48, 0.0);
  p.e[J_THIGH_L] = vec3(-1.45, 0.0, 0.1); p.e[J_KNEE_L].x = 1.5; p.e[J_FOOT_L].x = 0.0;
  p.e[J_THIGH_R] = vec3(0.12, 0.0, -0.06); p.e[J_KNEE_R].x = 1.62; p.e[J_FOOT_R].x = 0.6;
  p.e[J_SPINE].x = -0.05;
  p.e[J_ARM_R] = vec3(-0.2, 0.0, -2.45); p.e[J_ELBOW_R].x = -0.4; p.e[J_HAND_R] = vec3(0.55 * sin(B * PI), 0.0, 0.55 * cos(B * PI)) * amp;
  p.e[J_ARM_L] = vec3(-0.75, 0.0, 0.1); p.e[J_ELBOW_L].x = -0.35;
  float ns = sin(B * PI);
  p.e[J_NECK].z = 0.2 * ns * amp; p.e[J_HEAD] = vec3(-0.08, 0.0, -0.2 * ns * amp);
  p.e[J_CHEST].y = 0.08 * sin(B * PI * 2.0) * amp;`,
  // dap player: drum raised in the left hand, right hand strikes on the beat (dum . tak dum)
  dap_play: /* glsl */`
  float B = t * 2.0; float hit = pow(1.0 - fract(B), 3.0);
  p.hips.y = -0.012 * abs(sin(B * PI)) * amp;
  p.e[J_ARM_L] = vec3(-1.25, -0.2, 0.55); p.e[J_ELBOW_L].x = -1.35; p.e[J_HAND_L] = vec3(0.0, 0.0, 0.0);
  p.e[J_ARM_R] = vec3(-0.95, 0.35, -0.25); p.e[J_ELBOW_R].x = -1.2 - 0.35 * hit * amp; p.e[J_HAND_R].x = 0.5 * hit * amp;
  p.e[J_HEAD] = vec3(0.06 * hit * amp - 0.04, 0.25, 0.0);
  p.e[J_KNEE_L].x = 0.1 * abs(sin(B * PI)) * amp; p.e[J_KNEE_R].x = 0.1 * abs(sin(B * PI + 1.57)) * amp;`,
  // baker reaching into the tonur and back
  bake: /* glsl */`
  float c = 0.5 - 0.5 * cos(t * TAU / 3.2); float k = smoothstep(0.2, 0.8, c);
  p.e[J_SPINE].x = 0.18 + 0.38 * k; p.e[J_CHEST].x = 0.1 + 0.15 * k; p.e[J_HEAD].x = 0.05 + 0.1 * k;
  p.hips = vec3(0.0, -0.06 * k, -0.08 * k);
  p.e[J_ARM_L] = vec3(-0.6 - 0.7 * k, 0.0, 0.15); p.e[J_ELBOW_L].x = -0.9 + 0.6 * k;
  p.e[J_ARM_R] = vec3(-0.6 - 0.75 * k, 0.0, -0.15); p.e[J_ELBOW_R].x = -0.9 + 0.65 * k;
  p.e[J_KNEE_L].x = 0.25 * k; p.e[J_KNEE_R].x = 0.25 * k; p.e[J_THIGH_L].x = -0.18 * k; p.e[J_THIGH_R].x = -0.18 * k;`,
  // 达瓦孜 walker: balance pole across both hands (item pole, hand turned 90°), slow careful steps, sway
  balance: /* glsl */`
  float w = sin(t * 1.7); float sw = sin(t * 0.9);
  p.e[J_SPINE].z = 0.05 * sw; p.e[J_CHEST].z = -0.03 * sw;
  p.e[J_ARM_R] = vec3(-0.45, 0.0, -0.02 + 0.05 * sw); p.e[J_ELBOW_R].x = -1.0; p.e[J_HAND_R] = vec3(0.0, 1.5708, 0.0);
  p.e[J_ARM_L] = vec3(-0.45, 0.0, 0.02 + 0.05 * sw); p.e[J_ELBOW_L].x = -1.0; p.e[J_HAND_L].y = -0.4;
  p.e[J_THIGH_L].x = -0.28 * w * amp; p.e[J_THIGH_R].x = 0.28 * w * amp;
  p.e[J_KNEE_L].x = 0.1 + 0.35 * max(0.0, w) * amp; p.e[J_KNEE_R].x = 0.1 + 0.35 * max(0.0, -w) * amp;
  p.e[J_FOOT_L].y = 0.5; p.e[J_FOOT_R].y = -0.5;`,
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Ceremony troupe: two files of 赛乃姆 dancers (men left in chapan + doppa, women right in etles) + dutar and dap players at the side.
 * Pose is a pure function of the TroupeState times (crowd clock = s.tc, beat-aligned) → seekable.
 */
export function createTroupe(ctx, opts = {}) {
  const n = Math.max(4, Math.min(14, opts.members || (ctx.MOBILE ? 6 : 10)));
  const nd = n - 2, nm = Math.ceil(nd / 2);
  const members = [];
  for (let i = 0; i < nd; i++) { const man = i % 2 === 0; members.push({ id: 'weiwuer', sex: man ? 'm' : 'f', variant: (i >> 1) % 3, role: man ? 'm' : 'f' }); }
  members.push({ id: 'weiwuer', sex: 'm', variant: 1, item: 'dutar', role: 'dutar' }, { id: 'weiwuer', sex: 'm', variant: 2, item: 'drum', role: 'dap' });
  const crowd = createCrowd({ members, anims: ANIMS, seed: (opts.seed || 7) + 11, castShadow: !ctx.MOBILE, seg: ctx.MOBILE ? 5 : undefined });
  crowd.mesh.frustumCulled = false;
  const group = new ctx.THREE.Group();
  group.add(crowd.mesh);
  const rows = Math.ceil(nd / 2);
  // formation slots (local, +z = walking direction; men on the left = +x)
  const slot = members.map((m, i) => {
    if (m.role === 'dutar') return { ex: 2.1, ez: 0.4, px: 3.3, pz: -0.4 };
    if (m.role === 'dap') return { ex: -2.1, ez: 0.4, px: -3.3, pz: -0.4 };
    const r = i >> 1, side = m.role === 'm' ? 1 : -1;
    const ez = (rows - 1) * 0.65 - r * 1.3, pz = (rows - 1) * 0.8 - r * 1.6;
    return { ex: side * 0.75, ez, px: side * 1.25, pz };
  });
  const order = [...members.keys()]; // ring order: interleave musicians in the middle of the arc
  order.sort((a, b) => (members[a].role.length > 2 ? 0.5 : a) - (members[b].role.length > 2 ? 0.5 : b));
  const ringIdx = new Array(n); order.forEach((m, k) => { ringIdx[m] = k; });
  const phase0 = -CEREMONY.MUSIC_T0;
  const anim = (m, kind) => (m.role === 'dutar' ? 'play' : m.role === 'dap' ? 'dap_play' : kind);
  const spinHeading = (t) => { // perform climax: 1.0 s double turn, 0.3 s sudden stop
    if (t < 3.5) return 0;
    const u = (t - 3.5) / 1.3, k = Math.floor(u), f = Math.min(1, ((u - k) * 1.3) / 1.0);
    return (k + f * f * (3 - 2 * f)) * Math.PI * 4;
  };
  function arcPos(i, s, spin = s.arc.spin || 0) {
    const b = s.arc.a0 + (s.arc.a1 - s.arc.a0) * ((ringIdx[i] + 0.5) / n) + spin;
    return [Math.sin(b) * s.arc.r, -Math.cos(b) * s.arc.r, b];
  }
  function update(s) {
    crowd.update(s.tc);
    const ph = s.phase;
    for (let i = 0; i < n; i++) {
      const m = members[i], sl = slot[i], P = { phase: phase0 + (m.role === 'f' ? 0 : 0), speed: 1, amp: 1, y: 0 };
      if (ph === 'enter') {
        P.x = sl.ex; P.z = sl.ez; P.heading = 0; P.anim = anim(m, 'sanam_walk'); P.amp = 0.9;
      } else if (ph === 'perform') {
        const k = smooth(0, 0.9, s.t);
        P.x = sl.ex + (sl.px - sl.ex) * k; P.z = sl.ez + (sl.pz - sl.ez) * k;
        const face = m.role === 'm' ? -Math.PI / 2 : m.role === 'f' ? Math.PI / 2 : (m.role === 'dutar' ? -0.6 : 0.6);
        P.heading = face * k;
        if (m.role === 'f') { P.anim = s.t < 3.5 ? 'sanam_skirt' : 'sanam_spin'; if (s.t >= 3.5) P.heading += spinHeading(s.t); }
        else if (m.role === 'm') P.anim = s.t < 3.5 ? 'sanam_pair' : 'sanam_kneel';
        else P.anim = anim(m);
      } else {
        const [ax, az, b] = arcPos(i, s);
        if (ph === 'toRing') {
          // from the perform spot (r ≈ 2.5 along the ring bearing, facing the centre) to the arc
          const bm = (s.arc.a0 + s.arc.a1) / 2, cb = Math.cos(bm), sb = Math.sin(bm);
          const cx = sb * 2.5 + sl.px * cb - sl.pz * sb, cz = -cb * 2.5 + sl.px * sb + sl.pz * cb;
          const e = smooth(0, 2, s.t);
          P.x = cx + (ax - cx) * e; P.z = cz + (az - cz) * e;
          P.heading = Math.atan2(ax - cx, az - cz) * (1 - e) + -b * e;
          P.anim = anim(m, 'sanam_walk');
        } else {
          P.x = ax; P.z = az;
          if (ph === 'finale') { P.heading = Math.PI / 2 - b; P.anim = anim(m, 'sanam_walk'); P.amp = 1; }
          else { P.heading = -b; P.anim = anim(m, ph === 'ring' ? 'sanam_pair' : 'sanam_walk'); P.amp = ph === 'close' ? 0.5 : 0.8; if (ph === 'ring' && m.role === 'f') P.anim = 'sanam_skirt'; }
        }
      }
      crowd.set(i, P);
    }
  }
  return {
    group, footprint: { w: 4.6, d: rows * 1.3 + 0.6 }, members: n, update,
    dispose() { crowd.dispose(); },
  };
}
