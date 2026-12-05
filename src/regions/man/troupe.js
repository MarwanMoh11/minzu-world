// region-man troupe (盛典 procession): 骑射与单鼓舞 — research/man/world.json `performance`.
// Two mounted archers walk side by side, bows half-drawn and raised 30°, draw-and-hold every 4 beats (no arrows fired);
// behind them single-drum dancers (drum in the left hand, stick in the right, waist bells crashing on beats 2 and 4):
// line → circle in perform; ring/finale: archers hold at the arc ends, drummers circle. Folk dance only.
// Pose = pure function of the TroupeState times (seekable). Phone: 2 archers + 4 dancers, 4 draw calls (horses 2, crowd 1, bows 1).
import * as THREE from 'three';
import { ANIMS, POSES, palm, danguTwist, bellsGeometry, bowGeometry } from './anims.js';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function createTroupe(ctx, opts = {}) {
  const { kit } = ctx, phone = ctx.MOBILE;
  const nD = Math.max(2, Math.min(phone ? 4 : 8, (opts.members || (phone ? 6 : 10)) - 2)), N = nD + 2;
  const group = new THREE.Group(); group.name = 'man-troupe';
  const seg = phone ? 5 : 8;
  const { buildHorse, COATS, poseHorse, WALK } = kit.horse;
  const horses = [
    buildHorse({ ...COATS.grey, blanket: '#1E2F66', trim: '#D9A441', saddle: '#7A1F2B', seg, castShadow: !phone }),
    buildHorse({ ...COATS.chestnut, blanket: '#1E2F66', trim: '#D9A441', saddle: '#7A1F2B', seg, castShadow: !phone }),
  ];
  horses.forEach((H) => group.add(H.group));
  const members = [{ id: 'man', sex: 'm', variant: 0 }, { id: 'man', sex: 'm', variant: 2 }];
  for (let i = 0; i < nD; i++) members.push({ id: 'man', sex: i % 2 ? 'f' : 'm', variant: (i + 1) % 3, item: 'drum' });
  const crowd = kit.crowd.createCrowd({ members, anims: { dangu: ANIMS.dangu, archer: ANIMS.archer }, seed: opts.seed || 1, seg: phone ? 4 : undefined });
  crowd.mesh.frustumCulled = false; group.add(crowd.mesh);
  for (let i = 0; i < N; i++) crowd.set(i, { anim: i < 2 ? 'archer' : 'dangu', phase: -10, speed: 1, amp: 1, scale: 1 }); // t = tc − MUSIC_T0 → beat grid
  // bows: static in the rider's frame (left arm of the archer pose is constant)
  const bows = new THREE.InstancedMesh(bowGeometry(), kit.mat.vc(0.6), 2); bows.frustumCulled = false; group.add(bows);
  const hand = palm(POSES.archer, 'L'), sh = new THREE.Vector3(0.2, 1.44, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.86);
  const aim = hand.clone().sub(sh).normalize(), xA = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), aim).normalize(), yA = new THREE.Vector3().crossVectors(aim, xA);
  const BOW = new THREE.Matrix4().makeBasis(xA, yA, aim).setPosition(hand).multiply(new THREE.Matrix4().makeRotationZ(0.25));
  const bells = phone ? null : new THREE.InstancedMesh(bellsGeometry(12), kit.mat.vc(0.45, 0.55), nD);
  if (bells) { bells.frustumCulled = false; group.add(bells); }

  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _o = new THREE.Object3D();
  const line = (i) => [((i % 2) - 0.5) * 1.5, 0.4 - Math.floor(i / 2) * 1.3];
  const circleAt = (i, prog, r = 2.0) => { const a = (i / nD) * TAU + prog; return [Math.sin(a) * r, -0.6 + Math.cos(a) * r, a]; };
  const arcPos = (b, r) => [Math.sin(b) * r, -Math.cos(b) * r];
  const faceC = (x, z) => Math.atan2(-x, -z);

  function setHorse(k, x, z, h, ph, amp, tc, drawT) {
    const H = horses[k];
    H.group.position.set(x, 0, z); H.group.rotation.y = h - Math.PI / 2;
    poseHorse(H, ph, WALK, tc, amp, k * 1.7);
    const y = H.B.body.position.y + 0.47 - 0.98;
    crowd.set(k, { x, y, z, heading: h });
    _m.makeTranslation(x, y, z).multiply(_r.makeRotationY(h)).multiply(BOW);
    bows.setMatrixAt(k, _m);
    void drawT;
  }
  function setDancer(j, x, z, h, bt, amp) {
    crowd.set(2 + j, { x, y: 0, z, heading: h, amp });
    if (!bells) return;
    const tw = danguTwist(bt) * amp, hipY = 0.98 - 0.05 - 0.035 * Math.abs(Math.sin(bt * Math.PI)) * amp;
    _o.position.set(x, hipY - 0.04, z); _o.rotation.set(0, h + 0.42 * tw, 0.12 * tw, 'YXZ'); _o.updateMatrix(); bells.setMatrixAt(j, _o.matrix);
  }

  function update(s) {
    const tc = s.tc, bt = (tc - 10) * 2, c4 = ((bt % 4) + 4) % 4, bar = Math.floor(bt / 4);
    const prog = (bar * 2 + (c4 < 3 ? c4 : 3 - (c4 - 3))) * 0.09; // three small steps forward, one back
    const spinOf = (j) => ((bar + j) % 3 === 0 ? TAU * ss(0, 4, c4) : 0); // 回旋步
    const T = s.T, ph = s.phase;
    if (ph === 'enter' || ph === 'perform') {
      const p = ph === 'perform' ? s.t : 0; // perform time 0..6
      // archers: walk forward side by side, then fan out to the flanks facing the centre
      const k = ss(0, 2.2, p);
      for (let a = 0; a < 2; a++) {
        const sx = a ? 1 : -1, x = lerp(sx * 1.1, sx * 3.1, k), z = lerp(2.6, 0.6, k), h = lerpAng(0, -sx * Math.PI / 2, k);
        setHorse(a, x, z, h, tc * 0.9, ph === 'enter' ? 1 : 1 - 0.85 * ss(1.6, 2.6, p), tc);
      }
      const m = ss(0, 1.5, p);
      for (let j = 0; j < nD; j++) {
        const [lx, lz] = line(j), [cx, cz, a] = circleAt(j, prog);
        const x = lerp(lx, cx, m), z = lerp(lz, cz, m), h = lerpAng(0, Math.atan2(Math.cos(a), -Math.sin(a)) + 0.7 + spinOf(j), m);
        setDancer(j, x, z, h, bt, 1);
      }
    } else {
      const arc = s.arc || { r: 11, a0: 0, a1: 0.9, spin: 0 }, sp = arc.spin || 0;
      const k = ph === 'toRing' ? ss(0, 2, s.t) : 1;
      const amp = ph === 'toRing' ? 1 : ph === 'close' ? 0.45 : 0.55 + 0.45 * (s.intensity ?? 0.35);
      for (let a = 0; a < 2; a++) {
        const sx = a ? 1 : -1, b = (a ? arc.a1 : arc.a0) + sp + (a ? -0.06 : 0.06), [ax, az] = arcPos(b, arc.r);
        const x0 = sx * 3.1, z0 = 0.6, x = lerp(x0, ax, k), z = lerp(z0, az, k);
        const walkH = Math.atan2(ax - x0, az - z0), h = ph === 'toRing' ? lerpAng(walkH, faceC(ax, az), ss(1.3, 2, s.t)) : faceC(x, z);
        setHorse(a, x, z, h, tc * 0.9, ph === 'toRing' ? 1 - 0.8 * ss(1.5, 2, s.t) : 0.15, tc);
      }
      for (let j = 0; j < nD; j++) {
        const [cx, cz] = circleAt(j, prog), b = arc.a0 + (arc.a1 - arc.a0) * ((j + 1) / (nD + 1)) + sp;
        let [ax, az] = arcPos(b, arc.r - 0.4);
        // drummers circle on their spot (small loop) — bigger in the finale
        const la = (tc - 10) * 1.6 + j * 1.3, lr = ph === 'toRing' ? 0 : 0.35 + 0.35 * (s.intensity ?? 0.35);
        ax += Math.sin(la) * lr; az += Math.cos(la) * lr;
        const x = lerp(cx, ax, k), z = lerp(cz, az, k);
        const h = ph === 'toRing' && k < 1 ? Math.atan2(ax - cx, az - cz) : faceC(x, z) + 0.5 * Math.sin(la) + spinOf(j);
        setDancer(j, x, z, h, bt, amp);
      }
    }
    bows.instanceMatrix.needsUpdate = true; if (bells) bells.instanceMatrix.needsUpdate = true;
    crowd.update(tc);
    void T;
  }
  update({ phase: 'enter', t: 0, T: -2, tc: 60, beat: { n: 0, f: 0, bar: 0 }, intensity: 0.35, arc: { r: 11, a0: 0, a1: 1, spin: 0 } });
  return {
    group, footprint: { w: 4.6, d: 7.6 }, members: N, update,
    dispose() { crowd.dispose(); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); },
  };
}
