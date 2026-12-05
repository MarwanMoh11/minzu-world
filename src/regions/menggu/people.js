// People plug-in: 搏克 wrestlers with spectators, a herder with a 套马杆 riding round the flock,
// and it ticks the seated 马头琴 player built in props.js. Contract: export create(ctx) -> { group, update, hotspots }.
import * as THREE from 'three';
import { bakeSkinned, fuseRider } from './ger.js';
import { buildHuman, ik2, setWorldQuat, rigMat, rigMaterial, G, T, mergePainted, scarfMaterial, extraUpdaters, SIDE_KEYS, basisQuat } from './props.js';
import { buildHorse, poseHorse, poseRider, attachRider, CANTER } from './horses.js';

const TAU = Math.PI * 2, sstep = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const Y = new THREE.Vector3(0, 1, 0);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function create(ctx) {
  const { heightAt, MOBILE } = ctx;
  const group = new THREE.Group();
  group.name = 'people';
  const seg = MOBILE ? 6 : 11;
  const hotspots = [];
  const V = () => new THREE.Vector3();

  // =====================================================================
  // 搏克 ring
  // =====================================================================
  const C = new THREE.Vector3(-16, 0, 18); C.y = heightAt(C.x, C.z);
  const ring = new THREE.Group(); ring.position.copy(C); ring.userData.hotspot = 'boke'; group.add(ring);
  {
    // trampled earth disc, draped on the terrain
    const disc = new THREE.CircleGeometry(4.2, MOBILE ? 28 : 48, 0, TAU); disc.rotateX(-Math.PI / 2);
    const p = disc.attributes.position, col = new Float32Array(p.count * 4), cc = new THREE.Color('#8f7a52');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) / 4.2;
      p.setY(i, heightAt(C.x + x, C.z + z) - C.y + 0.035);
      col.set([cc.r, cc.g, cc.b, 0.75 * (1 - sstep(r, 0.6, 1.0))], i * 4);
    }
    disc.deleteAttribute('uv'); disc.setAttribute('color', new THREE.BufferAttribute(col, 4)); disc.computeVertexNormals();
    const dm = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    dm.receiveShadow = true; dm.renderOrder = -1; ring.add(dm);
    if (!MOBILE) for (const [a, col2] of [[2.3, '#1F4E8C'], [2.9, '#B8332B']]) {
      const x = Math.cos(a) * 4.6, z = Math.sin(a) * 4.6, y = heightAt(C.x + x, C.z + z) - C.y;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 3.2, 5), new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.9 }));
      pole.position.set(x, y + 1.6, z); pole.castShadow = true; ring.add(pole);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, -0.5, 0), scarfMaterial(col2));
      f.position.set(x, y + 3.15, z); f.scale.set(0.5, 1.1, 1); f.rotation.y = a; ring.add(f);
    }
  }
  // wrestlers
  const mkW = (o) => {
    const R = buildHuman({ outfit: 'wrestler', hat: 'none', seg, ...o });
    const mesh = R.skinned(rigMat, 4.5); mesh.boundingSphere.center.set(0, 1, 0);
    mesh.castShadow = true; ring.add(mesh);
    const W = { R, B: R.B, mesh, x: 0, z: 0, yaw: 0, h: 0.86, lean: 0.4, pitch: 0, roll: 0, legFK: null, armFK: null, hand: {}, pole: {}, feet: [] };
    for (const [k, sx] of SIDE_KEYS) { W.hand[k] = V(); W.pole[k] = V(); W.feet.push({ k, sx, pos: V(), from: V(), to: V(), s: 1 }); }
    return W;
  };
  const WA = mkW({ s: 1.03, girth: 1.28, jangga: true, mustache: true, colors: { vest: '#3e2414', stud: '#e8e4da', pants: '#f1ece0', patch: '#1F4E8C', patch2: '#B8332B', sash: '#B8332B', boots: '#2a1a10', bootTrim: '#D9A441', skin: '#ad7650' } });
  const WB = mkW({ s: 1.0, girth: 1.2, colors: { vest: '#6b4226', stud: '#d9c17a', pants: '#dde6ee', patch: '#B8332B', patch2: '#D9A441', sash: '#1F4E8C', boots: '#3a2214', bootTrim: '#1F4E8C', skin: '#b9845a' } });
  WA.partner = WB; WB.partner = WA;
  const TH0 = 0.4;
  const placeAt = (W, th, r) => { W.x = Math.cos(th) * r; W.z = Math.sin(th) * r; };
  placeAt(WA, TH0, 0.85); placeAt(WB, TH0 + Math.PI, 0.85);
  WA.yaw = Math.atan2(WB.x - WA.x, WB.z - WA.z); WB.yaw = wrapA(WA.yaw + Math.PI);
  const footHome = (W, f, out) => {
    const c = Math.cos(W.yaw), s = Math.sin(W.yaw), wx = f.sx * 0.19, fz = f.sx * 0.04;
    return out.set(W.x + c * wx + s * fz, 0.085, W.z - s * wx + c * fz);
  };
  for (const W of [WA, WB]) for (const f of W.feet) { footHome(W, f, f.pos); f.from.copy(f.pos); f.to.copy(f.pos); }
  const tv = V(), tv2 = V(), tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion();
  function stepFeet(W, dt, lift, dur, thresh) {
    let busy = W.feet.some((f) => f.s < 1);
    if (!busy) {
      let best = null, bd = thresh;
      for (const f of W.feet) { const d = footHome(W, f, tv).distanceTo(f.pos); if (d > bd) { bd = d; best = f; } }
      if (best) { best.from.copy(best.pos); footHome(W, best, best.to); best.to.addScaledVector(tv2.subVectors(best.to, best.from), 0.25); best.to.y = 0.085; best.s = 0; }
    }
    for (const f of W.feet) if (f.s < 1) {
      f.s = Math.min(1, f.s + dt / dur);
      const e = f.s * f.s * (3 - 2 * f.s);
      f.pos.lerpVectors(f.from, f.to, e); f.pos.y = 0.085 + lift * Math.sin(Math.PI * f.s);
    }
  }
  const fwd = (W, out) => out.set(Math.sin(W.yaw), 0, Math.cos(W.yaw));
  function poseW(W, t, dt, mode) {
    const B = W.B, sm = 1 - Math.exp(-dt * 9);
    B.hips.position.set(W.x, W.h, W.z);
    B.hips.rotation.set(W.lean * 0.22 + W.pitch, W.yaw, W.roll, 'YXZ');
    B.spine.rotation.set(W.lean * 0.42, 0, 0); B.chest.rotation.set(W.lean * 0.3, 0, 0);
    B.neck.rotation.set(-W.lean * 0.45, 0, 0); B.head.rotation.set(-W.lean * 0.25 + (mode.nod || 0), mode.look || 0, 0);
    W.mesh.updateWorldMatrix(true, false); ring.updateWorldMatrix(true, false);
    // legs
    if (W.legFK) for (const [k] of SIDE_KEYS) { B['thigh' + k].rotation.set(W.legFK[0], 0, 0); B['knee' + k].rotation.set(W.legFK[1], 0, 0); B['foot' + k].rotation.set(0.3, 0, 0); }
    else for (const f of W.feet) {
      const F = fwd(W, tv2);
      ik2(B['thigh' + f.k], B['knee' + f.k], B['foot' + f.k], ring.localToWorld(tv.copy(f.pos)),
        ring.localToWorld(tv2.set(W.x + F.x * 1.2 + Math.cos(W.yaw) * f.sx * 0.5, 0.6, W.z + F.z * 1.2 - Math.sin(W.yaw) * f.sx * 0.5)), true);
      setWorldQuat(B['foot' + f.k], tq.setFromAxisAngle(Y, W.yaw + f.sx * 0.2).premultiply(ring.getWorldQuaternion(tq2)));
    }
    // arms
    if (W.armFK) { for (const [k, sx] of SIDE_KEYS) { B['arm' + k].rotation.set(W.armFK[0], 0, sx * W.armFK[1]); B['elbow' + k].rotation.set(-W.armFK[2], 0, 0); } return; }
    for (const [k, sx] of SIDE_KEYS) {
      const sh = B['arm' + k].getWorldPosition(V()), F = fwd(W, V()).applyQuaternion(ring.getWorldQuaternion(tq)), S = new THREE.Vector3(Math.cos(W.yaw), 0, -Math.sin(W.yaw)).applyQuaternion(tq).multiplyScalar(sx);
      let tgt, pole;
      if (mode.arms === 'grip') {
        const P = W.partner, side = k === 'L' ? 'R' : 'L';
        tgt = P.B['arm' + side].getWorldPosition(V()).addScaledVector(fwd(P, V()).applyQuaternion(tq), -0.07).add(tv.set(0, 0.05, 0));
        pole = sh.clone().addScaledVector(S, 0.6).add(tv.set(0, -0.5, 0));
      } else if (mode.arms === 'wings') {
        const flap = Math.sin(t * 3.4 + (k === 'L' ? 0 : 0.25));
        tgt = sh.clone().addScaledVector(S, 0.5).addScaledVector(F, 0.06).add(tv.set(0, 0.12 + 0.2 * flap, 0));
        pole = sh.clone().addScaledVector(S, 0.3).add(tv.set(0, -0.6, 0)).addScaledVector(F, -0.3);
      } else if (mode.arms === 'rest') {
        tgt = sh.clone().addScaledVector(S, 0.12).addScaledVector(F, 0.05).add(tv.set(0, -0.5, 0));
        pole = sh.clone().addScaledVector(S, 0.3).addScaledVector(F, -0.5);
      } else { // guard / feint
        const fe = 0.06 * Math.sin(t * 2.3 + sx * 1.7);
        tgt = sh.clone().addScaledVector(F, 0.38 + fe).addScaledVector(S, -0.05).add(tv.set(0, -0.12 + fe, 0));
        pole = sh.clone().addScaledVector(S, 0.6).add(tv.set(0, -0.5, 0));
      }
      if (W.hand[k].lengthSq() === 0) W.hand[k].copy(tgt), W.pole[k].copy(pole);
      W.hand[k].lerp(tgt, sm); W.pole[k].lerp(pole, sm);
      ik2(B['arm' + k], B['elbow' + k], B['hand' + k], W.hand[k], W.pole[k]);
    }
  }
  // choreography (A = champion with the 江嘎 collar)
  const CYC = 24;
  const thr = { Bs: V(), As: V(), dir: V(), done: -1 };
  const ease = (k) => k * k * (3 - 2 * k);
  const approach = (W, tx, tz, k) => { W.x += (tx - W.x) * k; W.z += (tz - W.z) * k; };
  const turnTo = (W, yaw, k) => { W.yaw += wrapA(yaw - W.yaw) * k; };
  const face = (W, P) => Math.atan2(P.x - W.x, P.z - W.z);
  function walk(W, tx, tz, speed, dt) {
    const dx = tx - W.x, dz = tz - W.z, d = Math.hypot(dx, dz);
    if (d < 0.02) return true;
    const st = Math.min(d, speed * dt); W.x += (dx / d) * st; W.z += (dz / d) * st;
    if (d > 0.25) turnTo(W, Math.atan2(dx, dz), 1 - Math.exp(-dt * 5));
    return false;
  }
  const anchor = new THREE.Object3D(); ring.add(anchor);
  let cycN = -1;
  function updateBoke(t, dt) {
    const tau = t % CYC, n = Math.floor(t / CYC), k = 1 - Math.exp(-dt * 3), kf = 1 - Math.exp(-dt * 6);
    if (n !== cycN) { cycN = n; thr.done = -1; }
    let mA = { arms: 'guard' }, mB = { arms: 'guard' };
    WA.legFK = WB.legFK = WA.armFK = WB.armFK = null; WA.pitch = WB.pitch = WA.roll = WB.roll = 0;
    let liftA = 0.07, liftB = 0.07, durA = 0.3, durB = 0.3;
    if (tau < 6.2) {
      // circling, then closing in
      const th = TH0 + 0.5 * Math.min(tau, 5) + Math.sin(tau * 1.3) * 0.08, r = lerp(0.85, 0.37, sstep(tau, 5, 6.2));
      approach(WA, Math.cos(th) * r, Math.sin(th) * r, kf); approach(WB, Math.cos(th + Math.PI) * r, Math.sin(th + Math.PI) * r, kf);
      turnTo(WA, face(WA, WB), kf); turnTo(WB, face(WB, WA), kf);
      const l = lerp(0.45, 0.85, sstep(tau, 5, 6.2)); WA.lean += (l - WA.lean) * k; WB.lean += (l - WB.lean) * k;
      WA.h += (0.86 - WA.h) * k; WB.h += (0.86 - WB.h) * k;
      if (tau > 5.2) mA = mB = { arms: 'grip' };
    } else if (tau < 11) {
      // grapple: push, pull, turn
      const s = tau - 6.2, th = TH0 + 2.5 + 0.35 * s + 0.25 * Math.sin(s * 1.7), push = 0.14 * Math.sin(s * 1.25) + 0.06 * Math.sin(s * 3.1);
      const mx = Math.cos(th) * push, mz = Math.sin(th) * push, r = 0.37 + 0.03 * Math.sin(s * 2.2);
      approach(WA, mx + Math.cos(th) * r, mz + Math.sin(th) * r, kf); approach(WB, mx - Math.cos(th) * r, mz - Math.sin(th) * r, kf);
      turnTo(WA, face(WA, WB) + 0.15 * Math.sin(s * 1.9), kf); turnTo(WB, face(WB, WA) - 0.15 * Math.sin(s * 1.6), kf);
      WA.lean = 0.85 + 0.08 * Math.sin(s * 2.1); WB.lean = 0.85 - 0.08 * Math.sin(s * 2.1 + 0.5);
      WA.h = 0.84 + 0.03 * Math.sin(s * 1.4); WB.h = 0.84 - 0.03 * Math.sin(s * 1.4);
      mA = mB = { arms: 'grip', nod: 0.2 };
      durA = durB = 0.24;
    } else if (tau < 13.5) {
      // the throw: A turns in and tips B over onto his back
      if (thr.done !== cycN) { thr.done = cycN; thr.Bs.set(WB.x, WB.h, WB.z); thr.As.set(WA.x, WA.h, WA.z); thr.dir.set(WB.x - WA.x, 0, WB.z - WA.z).normalize(); thr.yawB = WB.yaw; thr.yawA = WA.yaw; }
      const f = clamp((tau - 11) / 1.1, 0, 1), d = thr.dir;
      const land = V().copy(thr.Bs).addScaledVector(d, 0.85).add(tv.set(-d.z, 0, d.x).multiplyScalar(0.35));
      WB.x = lerp(thr.Bs.x, land.x, ease(f)); WB.z = lerp(thr.Bs.z, land.z, ease(f));
      WB.h = f < 0.3 ? lerp(thr.Bs.y, 0.93, sstep(f, 0, 0.3)) : lerp(0.93, 0.17, ((f - 0.3) / 0.7) ** 1.6);
      WB.lean = lerp(0.85, 0, sstep(f, 0, 0.3)); WB.pitch = -Math.PI / 2 * sstep(f, 0.2, 1); WB.roll = 0.35 * Math.sin(Math.PI * f);
      WB.yaw = thr.yawB + 0.5 * sstep(f, 0, 1);
      WB.legFK = [-1.1 * Math.sin(Math.PI * sstep(f, 0.1, 1)) - 0.45 * sstep(f, 0.6, 1), 1.2 * sstep(f, 0.3, 1)];
      WB.armFK = [-0.5 - 0.4 * f, 0.4 + 0.5 * Math.sin(Math.PI * f), 0.5];
      const fa = clamp((tau - 11) / 1.3, 0, 1);
      approach(WA, thr.As.x + d.x * 0.45 * ease(fa), thr.As.z + d.z * 0.45 * ease(fa), kf);
      turnTo(WA, thr.yawA + 0.9 * Math.sin(Math.PI * Math.min(1, fa * 1.3)), kf);
      WA.lean = lerp(0.85, 1.1, sstep(fa, 0, 0.5)) - 1.0 * sstep(tau, 12.3, 13.4); WA.h = lerp(0.84, 0.78, sstep(fa, 0, 0.5)) + 0.18 * sstep(tau, 12.3, 13.4);
      mA = { arms: tau < 11.9 ? 'grip' : 'rest', nod: 0.2 }; mB = { arms: 'rest' };
    } else {
      // A: 鹰舞 eagle dance; B: gets up, then both return to their marks
      const s = tau - 13.5;
      if (s < 6) {
        const a0 = Math.atan2(WA.z, WA.x), th = a0 + dt * 0.55, r = lerp(Math.hypot(WA.x, WA.z), 1.6, k);
        WA.x = Math.cos(th) * r; WA.z = Math.sin(th) * r;
        turnTo(WA, Math.atan2(-Math.sin(th), Math.cos(th)) + 0.4 * Math.sin(s * 1.1), kf);
        WA.lean += (0.32 - WA.lean) * k; WA.h = 0.95 + 0.04 * Math.sin(t * 6.8);
        mA = { arms: 'wings', look: 0.3 * Math.sin(s * 0.9) }; liftA = 0.22; durA = 0.42;
      } else {
        const home = walk(WA, Math.cos(TH0) * 0.85, Math.sin(TH0) * 0.85, 0.9, dt);
        if (home) turnTo(WA, face(WA, WB), kf);
        WA.lean += ((home ? 0.45 : 0.15) - WA.lean) * k; WA.h += ((home ? 0.86 : 0.96) - WA.h) * k;
        mA = { arms: s < 7.5 ? 'wings' : home ? 'guard' : 'rest' };
      }
      if (s < 0.8) { WB.h = 0.17; WB.pitch = -Math.PI / 2; WB.legFK = [-0.45, 1.2]; WB.armFK = [-0.3, 0.4, 0.5]; mB = { arms: 'rest' }; }
      else if (s < 1.6) { const g = sstep(s, 0.8, 1.6); WB.h = lerp(0.17, 0.22, g); WB.pitch = lerp(-Math.PI / 2, -0.25, g); WB.legFK = [lerp(-0.45, -1.45, g), lerp(1.2, 2.0, g)]; WB.armFK = [lerp(-0.3, 0.2, g), 0.3, lerp(0.5, 0.3, g)]; mB = { arms: 'rest' }; if (s > 1.55) for (const f of WB.feet) { f.s = 1; f.pos.set(WB.x + Math.sin(WB.yaw) * 0.35 + Math.cos(WB.yaw) * f.sx * 0.17, 0.085, WB.z + Math.cos(WB.yaw) * 0.35 - Math.sin(WB.yaw) * f.sx * 0.17); } }
      else if (s < 2.8) {
        const g = sstep(s, 1.6, 2.8);
        if (!thr.rise || thr.rise !== cycN) { thr.rise = cycN; thr.Rs = V().set(WB.x, 0, WB.z); }
        WB.x = thr.Rs.x + Math.sin(WB.yaw) * 0.3 * g; WB.z = thr.Rs.z + Math.cos(WB.yaw) * 0.3 * g;
        WB.h = lerp(0.3, 0.95, g); WB.pitch = 0; WB.lean = lerp(1.3, 0.2, g); mB = { arms: 'rest', nod: 0.3 };
      } else {
        const home = s > 4.5 && walk(WB, Math.cos(TH0 + Math.PI) * 0.85, Math.sin(TH0 + Math.PI) * 0.85, 0.8, dt);
        if (s <= 4.5 || home) turnTo(WB, face(WB, WA), k);
        WB.lean += ((home ? 0.45 : 0.2) - WB.lean) * k; WB.h += ((home ? 0.86 : 0.95) - WB.h) * k;
        mB = { arms: home ? 'guard' : 'rest', nod: s < 4.5 ? 0.25 : 0 };
      }
    }
    if (!WA.legFK) stepFeet(WA, dt, liftA, durA, 0.12);
    if (!WB.legFK) stepFeet(WB, dt, liftB, durB, 0.12);
    else for (const f of WB.feet) { f.s = 1; }
    poseW(WA, t, dt, mA); poseW(WB, t, dt, mB);
    anchor.position.set((WA.x + WB.x) / 2, 0, (WA.z + WB.z) / 2);
  }
  hotspots.push({ key: 'boke', target: anchor, offset: new THREE.Vector3(0, 2.5, 0) });

  // spectators: seated cross-legged, baked into ONE static mesh
  {
    const looks = [['#1F4E8C', '#D9A441', 'cone', '#B8332B'], ['#2f6b5a', '#D9A441', 'fur', '#1F4E8C'], ['#8c2a22', '#1F4E8C', 'cone', '#16284a'],
      ['#6b3a8c', '#D9A441', 'fur', '#B8332B'], ['#c08a2e', '#1F4E8C', 'cone', '#1F4E8C'], ['#3a5f8c', '#B8332B', 'none', '#B8332B']];
    const n = MOBILE ? 2 : 6, geos = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const [deel, trim, hat, hatC] = looks[i % looks.length];
      const R = buildHuman({ seg: MOBILE ? 5 : 8, hat, colors: { deel, trim, sash: trim, hat: hatC, ribbon: '#B8332B', hatTrim: '#3a2a1e' }, mustache: i % 2 === 0, s: 0.96 + (i % 3) * 0.03 });
      const B = R.B;
      B.hips.position.set(0, 0.2, 0); B.hips.rotation.set(-0.12, 0, 0); B.spine.rotation.set(0.18, 0, 0); B.chest.rotation.set(0.06, 0, 0);
      B.head.rotation.set(0.05, (i % 3 - 1) * 0.25, 0); B.hips.updateWorldMatrix(true, true);
      for (const [k, sx] of SIDE_KEYS) {
        ik2(B['thigh' + k], B['knee' + k], B['foot' + k], tv.set(-sx * 0.12, 0.07, 0.3), tv2.set(sx * 0.8, 0.3, 0.3), true);
        setWorldQuat(B['foot' + k], q.setFromAxisAngle(Y, -sx * 1.2));
      }
      for (const [k, sx] of SIDE_KEYS) {
        const kn = B['knee' + k].getWorldPosition(V()).add(tv.set(-sx * 0.03, 0.06, 0.04));
        ik2(B['arm' + k], B['elbow' + k], B['hand' + k], kn, tv2.set(sx * 0.7, 0.4, -0.4));
      }
      const geo = R.bake();
      const a = 1.9 + i * (MOBILE ? 0.9 : 0.5), r = 5.0 + (i % 2) * 0.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
      q.setFromAxisAngle(Y, Math.atan2(-x, -z));
      geo.applyMatrix4(m.compose(tv.set(x, heightAt(C.x + x, C.z + z) - C.y, z), q, sc));
      geos.push(geo);
      // felt mat
      geos.push(mergePainted([[T(G.cyl(0.42, 0.42, 0.02, 12), x, heightAt(C.x + x, C.z + z) - C.y + 0.01, z), i % 2 ? '#7a2a22' : '#1F4E8C']]));
    }
    const sp = new THREE.Mesh(mergeAll(geos), rigMat);
    sp.castShadow = !MOBILE; sp.receiveShadow = true; ring.add(sp);
  }

  // =====================================================================
  // herder with 套马杆 riding round the flock
  // =====================================================================
  const HG = new THREE.Group(); HG.userData.hotspot = 'urga'; group.add(HG);
  const H = buildHorse({ coat: '#b08a5a', mane: '#3a2a1a', muzzle: '#4a3524', sock: '#e8e0d0', blanket: '#1F4E8C', saddle: '#8c2a1c', stirrupY: -0.32, seg: MOBILE ? 6 : 10 });
  H.mesh.castShadow = !MOBILE; HG.add(H.mesh);
  const HP = buildHuman({ outfit: 'deel', hat: 'cone', seg, mustache: true, colors: { deel: '#c08a2e', trim: '#1F4E8C', sash: '#B8332B', hat: '#1F4E8C', ribbon: '#B8332B', hatTrim: '#2a1d15', skin: '#a8714a' } });
  const hpm = HP.skinned(rigMat, 2.6); hpm.boundingSphere.center.set(0, 1.4, 0); hpm.castShadow = !MOBILE; HG.add(hpm);
  attachRider(H, HP, 0.42);
  const PL = 4.8, bend = { value: 0 };
  const poleGeo = (() => {
    const loop = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; loop.push(new THREE.Vector3(0.03 * Math.sin(2 * a), PL - 0.27 + 0.27 * Math.cos(a), 0.0 + 0.27 * Math.sin(a) + 0.02)); }
    return mergePainted([
      [T(G.cyl(0.011, 0.021, PL, 6), 0, PL / 2, 0), '#a07c4c'],
      [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), MOBILE ? 20 : 36, 0.007, 4, true), '#ddd2bc'],
      [T(G.cyl(0.005, 0.005, PL - 1.2, 4), 0.016, 1.2 + (PL - 1.2) / 2, 0), '#ddd2bc'],
      [T(G.cyl(0.024, 0.024, 0.1, 6), 0, 1.0, 0), '#B8332B'],
    ]);
  })();
  const pole = new THREE.Mesh(poleGeo, rigMaterial({ key: 'urga', uniforms: { uBend: bend }, decl: 'uniform float uBend;', body: 'float pk = position.y / 4.8; transformed.x += uBend * pk * pk;' }));
  pole.castShadow = !MOBILE; pole.frustumCulled = false; H.B.body.add(pole);
  const FLOCK = new THREE.Vector2(15, -17);
  let hth = -1.2, hph = 0, riderFrozen = false;
  const D = V(), grip = V(), down = V();
  function updateHerder(t, dt) {
    hth += dt * 0.3;
    const x = FLOCK.x + 13 * Math.cos(hth), z = FLOCK.y + 10 * Math.sin(hth);
    const dx = -13 * Math.sin(hth), dz = 10 * Math.cos(hth), sp = Math.hypot(dx, dz) * 0.3;
    HG.position.set(x, heightAt(x, z), z); HG.rotation.y = Math.atan2(-dz, dx);
    hph += dt * sp / 2.3;
    poseHorse(H, hph, CANTER, t, 0.8, 3.1);
    const f = hph % 1;
    // pole: carried forward-up on the right, swaying with the canter
    const el = 0.62 + 0.06 * Math.sin(TAU * f) + 0.05 * Math.sin(t * 0.4), yw = 0.3 + 0.12 * Math.sin(t * 0.55);
    D.set(Math.cos(el) * Math.cos(yw), Math.sin(el), Math.cos(el) * Math.sin(yw));
    grip.set(0.28, 0.78 - 0.035 * Math.cos(TAU * (f - 0.88)), 0.3);
    pole.position.copy(grip).addScaledVector(D, -1.0);
    down.set(0, -1, 0).addScaledVector(D, D.y);
    pole.quaternion.copy(basisQuat(down, D));
    bend.value = 0.28 + 0.22 * Math.sin(TAU * f - 1.3);
    if (!riderFrozen) poseRider(H, HP.B, { y: 0.44 - CANTER.bob * Math.cos(TAU * (f - 0.88)) * 0.6, lean: 0.22 + 0.04 * Math.sin(TAU * f), stirrup: [0.05, 0.3], rein: [0.38, 0.62, 0.12], right: grip.clone().addScaledVector(D, -0.06), spine: 0.05, look: -0.35 + 0.25 * Math.sin(t * 0.3), twist: -0.15 });
  }
  hotspots.push({ key: 'urga', target: HG, offset: new THREE.Vector3(0, 3.3, 0) });

  function update(time, dt, night) {
    dt = Math.min(dt || 0.016, 0.1);
    updateBoke(time, dt);
    updateHerder(time, dt);
    for (const u of extraUpdaters) u(time);
  }
  update(0, 0.016, 0);
  // phones: ≤ 3 animated hero rigs (the two 搏克 wrestlers + the archer) — the herder rides on as a posed static mesh
  if (MOBILE) { if (!fuseRider(H.mesh, hpm, H.B.body)) bakeSkinned(hpm, H.B.body); HP.B.hips.removeFromParent(); riderFrozen = true; }
  return { group, update, hotspots };
}

function mergeAll(geos) {
  // BufferGeometryUtils via props (already imported there) — keep a local tiny merge to avoid another import
  let n = 0, ni = 0;
  for (const g of geos) { n += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 4);
    const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx[oi + i] = ix[i] + o;
    o += c; oi += ix.length;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('color', new THREE.BufferAttribute(col, 4));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  m.computeBoundingSphere();
  return m;
}
