// Naadam race: rigged horses (one draw call each) with young jockeys, transverse-gallop leg phases,
// flowing mane and tail, hoof-strike dust. buildHorse / poseHorse / poseRider are reused by people.js.
import * as THREE from 'three';
import { heightAt } from './local.js';
import { bakeSkinned, fuseRider } from './ger.js';
import { Rig, G, T, buildHuman, ik2, setWorldQuat, rigMat, LOW, SEG, SIDE_KEYS } from './props.js';

const TAU = Math.PI * 2;
const ND_ = new THREE.Vector3(Math.sin(0.72), Math.cos(0.72), 0); // neck axis (bind pose)

export function buildHorse(o = {}) {
  const c = { coat: '#7a3f1d', mane: '#2a1a10', hoof: '#231a14', muzzle: null, sock: null, blanket: '#1F4E8C', trim: '#D9A441', saddle: '#8c2a1c', stirrupY: -0.14, ...o };
  const seg = o.seg ?? SEG, R = new Rig(), A = (b, g, col, m) => R.add(b, g, col, m);
  const muzzle = c.muzzle || new THREE.Color(c.coat).multiplyScalar(0.55).getStyle();
  R.bone('root', null, 0, 0, 0); R.bone('body', 'root', 0, 1.02, 0);
  R.bone('neck', 'body', 0.5, 0.18, 0); R.bone('head', 'neck', 0.4, 0.45, 0);
  R.bone('maneA', 'neck', 0, 0, 0); R.bone('maneB', 'neck', 0, 0, 0);
  R.bone('tail0', 'body', -0.62, 0.2, 0); R.bone('tail1', 'tail0', -0.1, -0.12, 0); R.bone('tail2', 'tail1', -0.08, -0.22, 0);
  for (const [k, sz] of [['L', -1], ['R', 1]]) {
    R.bone('fu' + k, 'body', 0.4, -0.14, sz * 0.14); R.bone('fk' + k, 'fu' + k, 0, -0.4, 0); R.bone('ff' + k, 'fk' + k, 0, -0.3, 0);
    R.bone('hu' + k, 'body', -0.44, -0.06, sz * 0.14); R.bone('hk' + k, 'hu' + k, -0.1, -0.46, 0); R.bone('hf' + k, 'hk' + k, 0, -0.3, 0);
  }
  // barrel, hindquarters, shoulders, withers
  A('body', T(G.lathe([[0, -0.66], [0.17, -0.63], [0.27, -0.5], [0.31, -0.3], [0.315, 0], [0.31, 0.22], [0.29, 0.4], [0.22, 0.55], [0, 0.62]], seg + 4), 0, 0, 0, 0, 0, -Math.PI / 2, 1, 1, 0.82), c.coat);
  A('body', T(G.sph(0.29, seg + 2), -0.4, 0.06, 0, 0, 0, 0, 1.08, 1.02, 0.96), c.coat);
  A('body', T(G.sph(0.26, seg + 2), 0.42, 0.03, 0, 0, 0, 0, 1.02, 1.1, 0.84), c.coat);
  A('body', T(G.sph(0.12, seg), 0.3, 0.23, 0, 0, 0, 0, 1.7, 1, 0.75), c.coat);
  // neck + mane strands (two bones so they flutter)
  const nprof = [[0.21, -0.05], [0.19, 0.1], [0.15, 0.3], [0.12, 0.5], [0.11, 0.62], [0, 0.68]];
  A('neck', T(G.lathe(nprof, seg + 2), 0, 0, 0, 0, 0, -0.72, 1.15, 1, 0.62), c.coat);
  const rN = (s) => { for (let i = 1; i < nprof.length; i++) if (s <= nprof[i][1]) return nprof[i - 1][0] + (nprof[i][0] - nprof[i - 1][0]) * (s - nprof[i - 1][1]) / (nprof[i][1] - nprof[i - 1][1]); return 0.1; };
  const back = new THREE.Vector3(-ND_.y, ND_.x, 0), m4 = new THREE.Matrix4();
  // mane: overlapping ribbons rooted on the crest, falling to the right and trailing back
  const NM = LOW ? 7 : 14, side = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), wx = new THREE.Vector3(), wz = new THREE.Vector3();
  for (let i = 0; i < NM; i++) {
    const s = 0.03 + (i / (NM - 1)) * 0.6, len = 0.24 - i * 0.004 + (i % 3) * 0.025, w = (0.62 / NM) * 1.45;
    const g = new THREE.BoxGeometry(w, len, 0.008, 1, 2, 1);
    g.translate(0, len / 2, 0);
    const pz = g.attributes.position; // slight curl so the ribbon drapes over the crest
    for (let j = 0; j < pz.count; j++) { const v = pz.getY(j) / len; pz.setZ(j, pz.getZ(j) - 0.05 * v * v); pz.setX(j, pz.getX(j) * (1 - 0.45 * v)); }
    dir.copy(side).multiplyScalar(0.62).addScaledVector(back, 0.3 - 0.06 * (i % 2)).addScaledVector(ND_, -0.72).normalize();
    wx.copy(ND_).addScaledVector(dir, -ND_.dot(dir)).normalize(); wz.crossVectors(wx, dir);
    g.applyMatrix4(m4.makeBasis(wx, dir, wz));
    const P = ND_.clone().multiplyScalar(s).addScaledVector(back, rN(s) * 1.15 * 0.93);
    g.translate(P.x, P.y, P.z);
    A(i < NM / 2 ? 'maneA' : 'maneB', g, c.mane);
  }
  A('neck', T(G.sph(0.06, seg), ...ND_.clone().multiplyScalar(0.33).addScaledVector(back, 0.15).toArray(), 0, 0, -0.72, 1.6, 0.7, 0.5), c.mane);
  // head
  const th = -2.306, dh = new THREE.Vector3(0.74, -0.67, 0), uh = new THREE.Vector3(0.67, 0.74, 0);
  const at = (a, b) => dh.clone().multiplyScalar(a).addScaledVector(uh, b);
  A('head', T(G.lathe([[0, -0.05], [0.085, -0.02], [0.1, 0.07], [0.092, 0.18], [0.075, 0.32], [0.068, 0.42], [0.058, 0.5], [0, 0.535]], seg + 2), 0, 0, 0, 0, 0, th, 1.15, 1, 0.72), c.coat);
  A('head', T(G.sph(0.095, seg), ...at(0.12, -0.045).toArray(), 0, 0, th, 1.1, 1, 0.75), c.coat);
  A('head', T(G.sph(0.062, seg), ...at(0.46, 0).toArray(), 0, 0, th, 1.05, 0.9, 0.85), muzzle);
  for (const sz of [-1, 1]) {
    A('head', T(G.sph(0.018, 6), ...at(0.12, 0.035).setZ(sz * 0.066).toArray()), '#0d0907');
    A('head', T(G.cone(0.028, 0.11, 5), ...at(-0.02, 0.075).setZ(sz * 0.045).toArray(), sz * 0.15, 0, 0.5), c.coat);
    A('head', T(G.sph(0.012, 5), ...at(0.5, 0.012).setZ(sz * 0.03).toArray()), '#0d0907');
  }
  A('head', T(G.cyl(0.079, 0.079, 0.022, seg, true), ...at(0.36, 0).toArray(), 0, 0, th, 1.18, 1, 0.8), '#3a2418');
  A('head', T(G.cyl(0.098, 0.098, 0.02, seg, true), ...at(0.05, 0.01).toArray(), 0, 0, th + 1.3, 1.1, 1, 0.8), c.blanket);
  A('head', T(G.box(0.05, 0.14, 0.03), ...at(0.07, 0.085).toArray(), 0, 0, th), c.mane);
  A('head', T(G.sph(0.025, 6), ...at(0.0, 0.11).toArray()), c.trim);
  // tail
  A('tail0', G.rod([0, 0, 0], [-0.1, -0.12, 0], 0.045, 0.04, seg), c.mane);
  A('tail1', T(G.rod([0, 0, 0], [-0.08, -0.22, 0], 0.05, 0.075, seg), 0, 0, 0, 0, 0, 0, 1, 1, 0.7), c.mane);
  A('tail2', T(G.rod([0, 0, 0], [-0.05, -0.3, 0], 0.075, 0.018, seg), 0, 0, 0, 0, 0, 0, 1, 1, 0.65), c.mane);
  // legs
  const ls = Math.max(5, seg - 2);
  for (const k of ['L', 'R']) {
    A('fu' + k, G.rod([0, 0.14, 0], [0, -0.4, 0], 0.09, 0.048, ls), c.coat);
    A('fk' + k, G.sph(0.05, ls), c.coat);
    A('fk' + k, G.rod([0, 0, 0], [0, -0.3, 0], 0.04, 0.034, ls), c.coat);
    A('hu' + k, T(G.sph(0.15, seg), 0.02, -0.06, 0, 0, 0, 0, 1.12, 1.6, 0.78), c.coat);
    A('hu' + k, G.rod([0.0, -0.1, 0], [-0.1, -0.46, 0], 0.088, 0.05, ls), c.coat);
    A('hk' + k, G.sph(0.048, ls), c.coat);
    A('hk' + k, T(G.sph(0.03, 5), -0.04, 0.02, 0), c.coat);
    A('hk' + k, G.rod([0, 0, 0], [0, -0.3, 0], 0.04, 0.034, ls), c.coat);
    for (const f of ['ff', 'hf']) {
      A(f + k, G.sph(0.045, ls), c.coat);
      A(f + k, G.rod([0, 0, 0], [0.04, -0.1, 0], 0.036, 0.042, ls), c.sock || c.coat);
      A(f + k, T(G.cyl(0.047, 0.062, 0.08, ls), 0.045, -0.135, 0), c.hoof);
    }
  }
  // tack: blanket, saddle, stirrups
  const arc = (r, len, w) => T(new THREE.CylinderGeometry(r, r, len, seg + 4, 1, true, -Math.PI / 2 - w, 2 * w), 0.05, 0, 0, 0, 0, -Math.PI / 2, 1, 1, 0.86);
  A('body', arc(0.333, 0.56, 1.2), c.trim);
  A('body', arc(0.337, 0.5, 1.1), c.blanket);
  A('body', T(G.sph(0.15, seg), 0.04, 0.33, 0, 0, 0, 0, 1.4, 0.34, 1.0), c.saddle);
  A('body', T(G.box(0.05, 0.12, 0.2), 0.21, 0.37, 0, 0, 0, -0.3), c.saddle);
  A('body', T(G.box(0.05, 0.11, 0.22), -0.13, 0.37, 0, 0, 0, 0.35), c.saddle);
  A('body', T(G.box(0.06, 0.02, 0.21), 0.235, 0.43, 0, 0, 0, -0.3), c.trim, 1);
  for (const sz of [-1, 1]) {
    A('body', G.rod([0.04, 0.3, sz * 0.27], [0.05, c.stirrupY + 0.02, sz * 0.31], 0.008, 0.008, 4), '#3a2418');
    A('body', T(new THREE.TorusGeometry(0.04, 0.008, 4, 8), 0.05, c.stirrupY, sz * 0.31, Math.PI / 2, 0, 0), '#8a8580', 1);
  }
  const mesh = R.skinned(rigMat, 1.9);
  mesh.boundingSphere.center.set(0, 1.1, 0);
  return { R, B: R.B, mesh, prev: {}, stirrupY: c.stirrupY };
}

export const GALLOP = { off: { huL: 0.0, huR: 0.12, fuL: 0.42, fuR: 0.52 }, stance: 0.3, bob: 0.05, pitch: 0.06 };
export const CANTER = { off: { huR: 0.0, huL: 0.28, fuR: 0.3, fuL: 0.56 }, stance: 0.4, bob: 0.035, pitch: 0.045 };
const HOOF = new THREE.Vector3();
// ph = stride phase (in strides). Returns list of hooves that just struck the ground (world positions in `out`).
export function poseHorse(H, ph, gait, t, amp = 1, seed = 0, strikes = null) {
  const B = H.B, f = ph - Math.floor(ph);
  B.body.position.y = 1.0 + gait.bob * Math.cos(TAU * (f - 0.88)) * amp;
  B.body.rotation.z = gait.pitch * Math.sin(TAU * (f - 0.05)) * amp;
  B.neck.rotation.z = -0.05 - 0.12 * amp * Math.sin(TAU * (f - 0.35));
  B.head.rotation.set(0, 0.04 * Math.sin(t * 0.5 + seed), 0.07 * amp * Math.sin(TAU * (f - 0.5)) - 0.05);
  for (const key in gait.off) {
    const front = key[0] === 'f', k = key[2];
    const p = (f - gait.off[key] + 1) % 1, st = gait.stance;
    let a, k1 = 0, k2 = 0;
    if (p < st) { const s = p / st; a = (front ? 0.48 : 0.5) - s * (front ? 0.98 : 1.0); k2 = 0.3 * Math.sin(Math.PI * s); }
    else {
      const s = (p - st) / (1 - st), e = s * s * (3 - 2 * s), fo = Math.sin(Math.PI * Math.min(1, s * 1.2));
      a = (front ? -0.5 + 0.98 * e + 0.18 * Math.sin(Math.PI * s) : -0.5 + 1.0 * e);
      if (front) { k1 = -1.75 * fo; k2 = -0.9 * fo; } else { k1 = 1.2 * fo; k2 = -0.8 * fo; }
    }
    const pre = front ? 'f' : 'h';
    B[pre + 'u' + k].rotation.z = a * amp; B[pre + 'k' + k].rotation.z = k1 * amp; B[pre + 'f' + k].rotation.z = k2 * amp;
    if (strikes && H.prev[key] !== undefined && p < H.prev[key] && amp > 0.3) strikes.push(B[pre + 'f' + k].getWorldPosition(HOOF).clone());
    H.prev[key] = p;
  }
  B.tail0.rotation.z = -0.55 * amp + 0.1 * Math.sin(TAU * f) * amp;
  B.tail1.rotation.set(0.12 * Math.sin(t * 5.3 + seed), 0, -0.25 * amp + 0.2 * Math.sin(TAU * f - 1.2));
  B.tail2.rotation.set(0.2 * Math.sin(t * 6.1 + seed + 1), 0, -0.15 * amp + 0.28 * Math.sin(TAU * f - 2.2));
  B.maneA.quaternion.setFromAxisAngle(ND_, (0.15 + 0.22 * Math.sin(t * 8.5 + seed)) * amp);
  B.maneB.quaternion.setFromAxisAngle(ND_, (0.2 + 0.25 * Math.sin(t * 8.5 + seed - 1.4)) * amp);
}

export function attachRider(H, P, y = 0.47) {
  H.B.body.add(P.B.hips);
  P.B.hips.position.set(0, y, 0);
  P.B.hips.rotation.set(0, Math.PI / 2, 0, 'YXZ');
}
const _t = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// o: { y, lean, stirrup:[x,z], rein:[x,y,z], right: Vector3 (body-local) override for the right wrist }
export function poseRider(H, B, o) {
  const body = H.B.body;
  B.hips.position.set(0, o.y, 0); B.hips.rotation.set(o.lean, Math.PI / 2, o.roll || 0, 'YXZ');
  B.spine.rotation.set(o.spine ?? 0.15, 0, 0); B.chest.rotation.set(0.08, o.twist || 0, 0);
  B.neck.rotation.set(-o.lean * 0.55, o.look || 0, 0); B.head.rotation.set(-o.lean * 0.4, (o.look || 0) * 0.6, 0);
  body.updateWorldMatrix(true, false);
  for (const [k, sx] of SIDE_KEYS) {
    const sz = -sx; // rider left = horse -z
    ik2(B['thigh' + k], B['knee' + k], B['foot' + k], body.localToWorld(_t.set(o.stirrup[0], H.stirrupY + 0.06, sz * (o.stirrup[1]))), body.localToWorld(_p.set(0.8, 0.3, sz * 0.55)), true);
    setWorldQuat(B['foot' + k], _q.setFromAxisAngle(_t.set(0, 1, 0), Math.PI / 2 - sz * 0.25).premultiply(body.getWorldQuaternion(_q2)));
    const hand = k === 'R' && o.right ? _t.copy(o.right) : _t.set(o.rein[0], o.rein[1], sz * o.rein[2]);
    ik2(B['arm' + k], B['elbow' + k], B['hand' + k], body.localToWorld(hand), body.localToWorld(_p.set(-0.3, 0.2, sz * 0.7)));
  }
}

export const trackRadius = (a) => 44 + 5 * Math.sin(2 * a + 0.7) + 3 * Math.sin(3 * a + 2);
export function trackPoint(a, lane, out) {
  const r = trackRadius(a);
  const x = r * Math.cos(a), z = r * Math.sin(a);
  const a2 = a + 0.002, r2 = trackRadius(a2);
  const dx = r2 * Math.cos(a2) - x, dz = r2 * Math.sin(a2) - z;
  const l = Math.hypot(dx, dz);
  const nx = dz / l, nz = -dx / l;
  out.set(x + nx * lane, 0, z + nz * lane);
  out.y = heightAt(out.x, out.z);
  return { dx: dx / l, dz: dz / l };
}

export function createHorses(count = 6) {
  const group = new THREE.Group();
  group.userData.hotspot = 'naadam';
  // coat, mane, shirt, sash/ribbon, cap, sock
  const looks = [
    ['#7a3f1d', '#2a1a10', '#1F4E8C', '#D9A441', '#B8332B', null],
    ['#1d1a19', '#0b0a0a', '#B8332B', '#D9A441', '#1F4E8C', '#e8e0d0'],
    ['#d9d2c3', '#bfb5a2', '#2f7a4a', '#B8332B', '#D9A441', null],
    ['#9a5a2a', '#1c120c', '#D9A441', '#1F4E8C', '#B8332B', '#efe6d6'],
    ['#8b8580', '#3a3633', '#6b3a8c', '#D9A441', '#1F4E8C', null],
    ['#c79a5b', '#3a2616', '#1F4E8C', '#B8332B', '#D9A441', null],
    ['#5a3520', '#1a100a', '#c0602a', '#1F4E8C', '#D9A441', '#e8e0d0'],
  ];
  const horses = [];
  for (let i = 0; i < count; i++) {
    const [coat, mane, shirt, sash, cap, sock] = looks[i % looks.length];
    const g = new THREE.Group();
    const H = buildHorse({ coat, mane, sock, blanket: sash, trim: '#D9A441', seg: LOW ? 6 : 10 });
    H.mesh.castShadow = true; g.add(H.mesh);
    const P = buildHuman({ s: 0.74, outfit: 'racer', hat: 'cap', seg: LOW ? 6 : 9, colors: { deel: shirt, pants: i % 2 ? '#F6F0E4' : '#2a3550', sash, hat: cap, ribbon: sash, trim: sash, bootTrim: cap, skin: '#b9825a' } });
    P.add('handR', G.rod([0, -0.09, 0.01], [0, -0.55, -0.12], 0.009, 0.005, 4), '#3a2418');
    const pm = P.skinned(rigMat, 2.2); pm.castShadow = !LOW; g.add(pm); H.pm = pm;
    pm.boundingSphere.center.set(0, 1.2, 0);
    attachRider(H, P);
    H.g = g; H.P = P;
    H.a0 = -i * 0.045 - (i % 2) * 0.02;
    H.lane = ((i % 3) - 1) * 1.6 + (i > 2 ? 0.8 : 0);
    H.f = 2.1 + (i % 3) * 0.1;
    H.seed = i * 1.7; H.ph = Math.random(); H.whip = 1 + Math.random() * 2; H.prevLane = H.lane;
    group.add(g); horses.push(H);
  }

  // dust
  const ND = LOW ? 360 : 700;
  const dpos = new Float32Array(ND * 3), dal = new Float32Array(ND), dsz = new Float32Array(ND);
  const vel = new Float32Array(ND * 3), life = new Float32Array(ND);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dg.setAttribute('aAlpha', new THREE.BufferAttribute(dal, 1));
  dg.setAttribute('aSize', new THREE.BufferAttribute(dsz, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#c9a774') }, uPR: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `attribute float aAlpha; attribute float aSize; uniform float uPR; varying float vA;
      void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uPR * 320.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vA; if (a < 0.003) discard; gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
      }`,
  });
  const dust = new THREE.Points(dg, dustMat);
  dust.frustumCulled = false;
  group.add(dust);
  dust.userData.lod1Hide = true;
  if (LOW) { dust.visible = false; dust.userData.off = true; }   // phones: no hoof dust (an always-drawn Points call + 3 buffer uploads a frame)   // hoof dust is sub-pixel from beyond R + 30 m (menggu.js hides it at lod 1)
  let di = 0;
  const emit = (p, dx, dz, n, up) => {
    for (let j = 0; j < n; j++) {
      const k = di++ % ND;
      dpos[k * 3] = p.x + (Math.random() - 0.5) * 0.3; dpos[k * 3 + 1] = p.y + 0.05; dpos[k * 3 + 2] = p.z + (Math.random() - 0.5) * 0.3;
      vel[k * 3] = -dx * (1 + Math.random()) + (Math.random() - 0.5) * 0.8 + 0.3;
      vel[k * 3 + 1] = up * (0.4 + Math.random() * 0.7);
      vel[k * 3 + 2] = -dz * (1 + Math.random()) + (Math.random() - 0.5) * 0.8;
      life[k] = 1;
    }
  };

  const tmp = new THREE.Vector3(), whipT = new THREE.Vector3(), strikes = [];
  let t = 0;
  function update(dt, night) {
    t += dt;
    const omega = 0.245;
    horses.forEach((h, i) => {
      const a = h.a0 + t * omega + 0.025 * Math.sin(t * 0.21 + h.seed) + 0.015 * Math.sin(t * 0.47 + h.seed * 2);
      const lane = h.lane + 0.55 * Math.sin(t * 0.37 + h.seed) + 0.25 * Math.sin(t * 0.93 + h.seed * 3);
      const { dx, dz } = trackPoint(a, lane, tmp);
      h.g.position.copy(tmp);
      const drift = dt > 0 ? (lane - h.prevLane) / dt / 10.5 : 0; h.prevLane = lane;
      h.g.rotation.y = Math.atan2(-dz, dx) - drift * 0.8;
      h.ph += dt * h.f;
      strikes.length = 0;
      poseHorse(h, h.ph, GALLOP, t, 1, h.seed, strikes);
      if (!LOW) for (const s of strikes) emit(s, dx, dz, 2, 1);
      // jockey: up in the stirrups, absorbing the bounce; whip every few seconds
      const f = h.ph % 1, bob = GALLOP.bob * Math.cos(TAU * (f - 0.88));
      h.whip -= dt;
      let right = null;
      if (h.whip < 0.6) {
        const w = 1 - Math.max(0, h.whip) / 0.6;
        const up = Math.sin(Math.min(1, w * 1.6) * Math.PI * 0.5), strike = THREE.MathUtils.smoothstep(w, 0.55, 0.8);
        right = whipT.set(0.2 - 0.45 * strike, 0.6 + 0.35 * up - 0.4 * strike, 0.25 + 0.08 * strike);
        right.lerp(tmp.set(0.4, 0.55, 0.1), THREE.MathUtils.smoothstep(w, 0.85, 1));
        if (h.whip < 0) h.whip = 1.6 + Math.random() * 2.8;
      }
      if (!h.frozen) poseRider(h, h.P.B, { y: 0.5 - bob * 0.85, lean: 0.95 + 0.06 * Math.sin(TAU * f + 1), stirrup: [0.06, 0.3], rein: [0.42, 0.55, 0.1], right, spine: 0.1, look: 0.05 * Math.sin(t * 0.7 + h.seed) });
    });
    if (LOW) return;
    for (let k = 0; k < ND; k++) {
      if (life[k] <= 0) { dal[k] = 0; continue; }
      life[k] -= dt * 0.55;
      dpos[k * 3] += vel[k * 3] * dt; dpos[k * 3 + 1] += vel[k * 3 + 1] * dt; dpos[k * 3 + 2] += vel[k * 3 + 2] * dt;
      vel[k * 3 + 1] *= 0.98; vel[k * 3] *= 0.985; vel[k * 3 + 2] *= 0.985;
      const l = Math.max(0, life[k]);
      dal[k] = Math.sin(Math.PI * l) * 0.34 * (1 - night * 0.6);
      dsz[k] = 0.5 + (1 - l) * 2.4;
    }
    dg.attributes.position.needsUpdate = true;
    dg.attributes.aAlpha.needsUpdate = true;
    dg.attributes.aSize.needsUpdate = true;
    dustMat.uniforms.uColor.value.setRGB(0.58 - night * 0.45, 0.42 - night * 0.3, 0.24 - night * 0.12);
  }

  function lead(out) { return out.copy(horses[0].g.position); }
  function heading(out) { const h = horses[0]; return out.set(Math.cos(h.g.rotation.y), 0, -Math.sin(h.g.rotation.y)); }
  /** phones: bake each jockey (posed by one update) onto its horse's body bone — riders still ride, no rig cost */
  function freezeRiders() {
    for (const h of horses) if (!h.frozen) { if (!fuseRider(h.mesh, h.pm, h.B.body)) bakeSkinned(h.pm, h.B.body); h.P.B.hips.removeFromParent(); h.frozen = true; }
  }
  return { group, update, lead, heading, dustMat, freezeRiders };
}
