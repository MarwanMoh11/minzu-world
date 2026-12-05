// region-menggu ceremony troupe: 搏克 wrestlers' eagle dance (鹰舞) + a 马头琴 player and a long-song singer.
// All performers are menggu-steppe buildHuman rigs merged into ONE SkinnedMesh (one skeleton, 1 draw call).
// Pose = pure function of the TroupeState times (seekable): uses s.tc / s.t only, never accumulated dt.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setCtx, LOW } from './local.js';
import { buildHuman, rigMat } from './props.js';
import { instrument } from '../../kit/props.js';

const TAU = Math.PI * 2;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WRESTLER_COLS = [
  { vest: '#3e2414', pants: '#f1ece0', sash: '#B8332B', patch: '#1F4E8C', patch2: '#B8332B', bootTrim: '#D9A441' },
  { vest: '#7a1f1a', pants: '#f1ece0', sash: '#1F4E8C', patch: '#D9A441', patch2: '#1F4E8C', bootTrim: '#B8332B' },
  { vest: '#1c2f55', pants: '#efe6d3', sash: '#D9A441', patch: '#B8332B', patch2: '#D9A441', bootTrim: '#D9A441' },
  { vest: '#4a2a14', pants: '#f4efe4', sash: '#2f7a4a', patch: '#1F4E8C', patch2: '#D9A441', bootTrim: '#B8332B' },
];

/** Build several rigs into one SkinnedMesh. people: [{ R, extras:[{bone, geo, matrix}] }] → { mesh, B:[bone maps] } */
function mergeRigs(people, mat) {
  const geos = [], bones = [], inv = [], Bs = [], roots = [];
  const m4 = new THREE.Matrix4();
  for (const { R, extras = [] } of people) {
    const off = bones.length;
    const g = R.geometry(true);
    const si = g.attributes.skinIndex;
    for (let i = 0; i < si.count; i++) si.setX(i, si.getX(i) + off);
    geos.push(g);
    for (const e of extras) {
      const eg = e.geo.clone().applyMatrix4(R.charMatrix(R.B[e.bone], m4).clone().multiply(e.matrix));
      for (const k of Object.keys(eg.attributes)) if (!['position', 'normal', 'color'].includes(k)) eg.deleteAttribute(k);
      const n = eg.attributes.position.count, s4 = new Uint16Array(n * 4), w4 = new Float32Array(n * 4), bi = off + R.bones.indexOf(R.B[e.bone]);
      for (let i = 0; i < n; i++) { s4[i * 4] = bi; w4[i * 4] = 1; }
      eg.setAttribute('skinIndex', new THREE.BufferAttribute(s4, 4)); eg.setAttribute('skinWeight', new THREE.BufferAttribute(w4, 4));
      if (!eg.index) eg.setIndex([...Array(n).keys()]);
      geos.push(eg);
    }
    for (const b of R.bones) { bones.push(b); inv.push(R.charMatrix(b, new THREE.Matrix4()).invert()); }
    Bs.push(R.B); roots.push(...R.bones.filter((b) => !b.parent));
  }
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geos, false), mat);
  for (const r of roots) mesh.add(r);
  mesh.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  mesh.frustumCulled = false;
  return { mesh, Bs };
}

// ---------- poses (bone eulers; conventions: arm/thigh x− forward, armL z+ / armR z− out, knee x+ bends, spine x+ leans) ----------
function rest(B, h0) {
  B.hips.position.set(0, h0, 0); B.hips.rotation.set(0, 0, 0);
  for (const k of ['spine', 'chest', 'neck', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'thighL', 'thighR', 'kneeL', 'kneeR', 'footL', 'footR']) if (B[k]) B[k].rotation.set(0, 0, 0);
}
/** eagle dance: slow high steps, arms spread and flapping like wings, leaning forward. ph in beats. */
function eagle(B, h0, t, ph, amp) {
  const s = (t * 0.5 + ph) * TAU;                      // one step per beat pair (120 BPM → 1 step/s)
  const L = Math.max(0, Math.sin(s)), Rr = Math.max(0, -Math.sin(s));
  const flap = Math.sin(s * 2 + 0.6);
  B.hips.position.y = h0 - 0.04 * amp - 0.03 * Math.abs(Math.sin(s));
  B.hips.rotation.set(0, 0.12 * Math.sin(s) * amp, 0.05 * Math.sin(s));
  B.spine.rotation.x = 0.22 * amp; B.chest.rotation.x = 0.16 * amp; B.head.rotation.x = -0.28 * amp;
  B.thighL.rotation.x = -1.05 * L * amp; B.kneeL.rotation.x = 1.25 * L * amp; B.footL.rotation.x = -0.35 * L;
  B.thighR.rotation.x = -1.05 * Rr * amp; B.kneeR.rotation.x = 1.25 * Rr * amp; B.footR.rotation.x = -0.35 * Rr;
  const up = (1.25 + 0.3 * flap) * amp;
  B.armL.rotation.set(0.15, 0, up); B.armR.rotation.set(0.15, 0, -up);
  B.elbowL.rotation.set(0, 0, -0.25 * flap * amp); B.elbowR.rotation.set(0, 0, 0.25 * flap * amp);
  B.handL.rotation.set(0, 0, -0.3 * flap); B.handR.rotation.set(0, 0, 0.3 * flap);
}
/** 搏克 grapple: deep forward lean, hands on the partner's shoulders, slow shifting. */
function grapple(B, h0, t, ph) {
  const s = (t * 0.35 + ph) * TAU, w = Math.sin(s);
  B.hips.position.y = h0 - 0.12; B.hips.rotation.set(0, 0.1 * w, 0);
  B.spine.rotation.x = 0.55; B.chest.rotation.x = 0.25 + 0.05 * w; B.head.rotation.x = -0.35;
  B.thighL.rotation.x = -0.45 - 0.15 * w; B.kneeL.rotation.x = 0.55 + 0.1 * w;
  B.thighR.rotation.x = 0.3 + 0.15 * w; B.kneeR.rotation.x = 0.35;
  B.armL.rotation.set(-1.45 - 0.08 * w, 0, 0.2); B.armR.rotation.set(-1.45 + 0.08 * w, 0, -0.2);
  B.elbowL.rotation.set(-0.35, 0, 0); B.elbowR.rotation.set(-0.35, 0, 0);
}
function walk(B, h0, t, ph, amp = 1) {
  const s = (t * 0.5 + ph) * TAU, w = Math.sin(s);
  B.hips.position.y = h0 - 0.02 * Math.abs(Math.cos(s));
  B.thighL.rotation.x = -0.4 * w * amp; B.thighR.rotation.x = 0.4 * w * amp;
  B.kneeL.rotation.x = 0.45 * Math.max(0, -w) * amp + 0.08; B.kneeR.rotation.x = 0.45 * Math.max(0, w) * amp + 0.08;
}
function player(B, h0, t, ph, moving) {
  if (moving) walk(B, h0, t, ph, 0.7);
  const bow = Math.sin((t * 0.25 + ph) * TAU);
  B.spine.rotation.x = 0.05; B.head.rotation.set(0.12, 0.25, 0);
  B.armL.rotation.set(-0.55, 0, 0.12); B.elbowL.rotation.set(-1.5, 0, 0);       // left hand on the neck
  B.armR.rotation.set(-0.35, 0, -0.35 - 0.25 * bow); B.elbowR.rotation.set(-1.35, 0, 0.2 * bow);   // bowing arm
}
function singer(B, h0, t, ph, moving) {
  if (moving) walk(B, h0, t, ph, 0.7);
  const sw = Math.sin((t * 0.125 + ph) * TAU);
  B.spine.rotation.x = -0.05; B.head.rotation.set(-0.18, 0, 0);
  B.armR.rotation.set(-0.9, 0, -0.55 - 0.15 * sw); B.elbowR.rotation.set(-0.35, 0, 0);   // open arm, long-song gesture
  B.armL.rotation.set(-0.55, 0, 0.1); B.elbowL.rotation.set(-1.55, 0, 0);               // hand at the chest
}

export function createTroupe(ctx, opts = {}) {
  setCtx(ctx);
  const phone = !!ctx.MOBILE || LOW;
  const nW = Math.max(2, Math.min(phone ? 4 : 6, (opts.members || (phone ? 6 : 8)) - 2));
  const seg = phone ? 5 : 7;
  const people = [];
  for (let i = 0; i < nW; i++) {
    const R = buildHuman({ s: 1.0 + (i % 3) * 0.02, girth: 1.2, seg, outfit: 'wrestler', hat: 'none', jangga: i === 0, mustache: i % 2 === 0, fingers: false,
      colors: { ...WRESTLER_COLS[i % 4], stud: '#e8e4da', boots: '#2a1a10', skin: ['#ad7650', '#b98257', '#a46f4a'][i % 3] } });
    people.push({ R, role: 'w' });
  }
  const mtq = instrument('morinkhuur');
  const P = buildHuman({ s: 1.0, seg, outfit: 'deel', hat: 'cone', fingers: false, colors: { deel: '#1F4E8C', trim: '#D9A441', sash: '#D9A441' } });
  people.push({ R: P, role: 'p', extras: [{ bone: 'chest', geo: mtq, matrix: new THREE.Matrix4().compose(new THREE.Vector3(0.04, -0.62, 0.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.3, 0.05)), new THREE.Vector3(1.1, 1.1, 1.1)) }] });
  const S = buildHuman({ s: 0.96, seg, outfit: 'deel', hat: 'fur', fingers: false, colors: { deel: '#B8332B', trim: '#D9A441', sash: '#1F4E8C', hat: '#1F4E8C' } });
  people.push({ R: S, role: 's' });

  const { mesh, Bs } = mergeRigs(people, rigMat);
  mesh.castShadow = !phone;
  const group = new THREE.Group(); group.name = 'troupe-menggu'; group.add(mesh);
  const n = people.length;
  const h0 = Bs.map((B) => B.hips.position.y);

  // formation slots (local metres, +z = walking direction)
  const rows = Math.ceil(nW / 2);
  const col = (i) => (i % 2 ? 0.85 : -0.85), row = (i) => (rows - 1) * 0.8 - Math.floor(i / 2) * 1.6;
  const enterPos = (i) => (people[i].role === 'w' ? [col(i), row(i)] : people[i].role === 'p' ? [-2.2, 0.4] : [2.2, 0.4]);
  // perform: pairs grapple at the centre, the rest eagle-step on a slow circle, musicians at the side
  const pairs = Math.min(2, Math.floor(nW / 2) - (nW >= 4 ? 0 : 0));
  function performPos(i, t) {
    const r = people[i].role;
    if (r === 'p') return [-3.4, 1.6, Math.PI * 0.75];
    if (r === 's') return [3.4, 1.6, -Math.PI * 0.75];
    const pi = Math.floor(i / 2);
    if (pi < pairs && nW > 2) {
      const cx = (pi - (pairs - 1) / 2) * 3.0, a = t * 0.35 + pi * 1.3, side = i % 2 ? 1 : -1;
      return [cx + Math.cos(a) * 0.48 * side, Math.sin(a) * 0.48 * side, -a + (side > 0 ? -Math.PI / 2 : Math.PI / 2)];
    }
    const k = i - pairs * 2, m = Math.max(1, nW - pairs * 2), a = (k / m) * TAU + t * 0.25;
    return [Math.sin(a) * 3.3, Math.cos(a) * 3.3 * 0.8, a + Math.PI / 2];
  }
  const arcPos = (i, s) => {
    const b = s.arc.a0 + (s.arc.a1 - s.arc.a0) * ((i + 0.5) / n) + (s.arc.spin || 0);
    return [Math.sin(b) * s.arc.r, -Math.cos(b) * s.arc.r, -b + Math.PI];
  };

  function update(s) {
    const t = s.tc || 0, amp = 0.75 + 0.35 * (s.intensity ?? 0.6);
    for (let i = 0; i < n; i++) {
      const B = Bs[i], role = people[i].role, ph = i * 0.37;
      rest(B, h0[i]);
      let x, z, yaw, act = 'eagle';
      if (s.phase === 'enter') {
        [x, z] = enterPos(i); yaw = 0;
        act = role === 'w' ? 'eagle' : 'walk';
      } else if (s.phase === 'perform') {
        [x, z, yaw] = performPos(i, s.t);
        const k = sm(0, 1.2, s.t), [ex, ez] = enterPos(i);
        x = ex + (x - ex) * k; z = ez + (z - ez) * k; yaw *= k;
        const pi = Math.floor(i / 2);
        act = role !== 'w' ? 'play' : (pi < pairs && nW > 2 && s.t > 1.0 ? 'grapple' : 'eagle');
      } else {
        const [ax, az, ay] = arcPos(i, s);
        if (s.phase === 'toRing') {
          const k = sm(0, 2, s.t), [px, pz, py] = performPos(i, 6);
          x = px + (ax - px) * k; z = pz + (az - pz) * k; yaw = py + (((ay - py + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
        } else { x = ax; z = az; yaw = ay; }
        act = role === 'w' ? 'eagle' : 'play';
        if (s.phase === 'close') act = role === 'w' ? 'bow' : 'play';
      }
      if (act === 'eagle') eagle(B, h0[i], t, ph, amp * (s.phase === 'ring' ? 0.8 : 1));
      else if (act === 'grapple') grapple(B, h0[i], t, ph);
      else if (act === 'walk') walk(B, h0[i], t, ph);
      else if (act === 'bow') { B.spine.rotation.x = 0.4 * sm(0, 1.5, s.t); B.armL.rotation.z = 0.15; B.armR.rotation.z = -0.15; }
      if (role === 'p') player(B, h0[i], t, ph, s.phase === 'enter');
      if (role === 's') singer(B, h0[i], t, ph, s.phase === 'enter');
      B.hips.position.x = x; B.hips.position.z = z; B.hips.rotation.y += yaw;
    }
  }
  update({ phase: 'enter', t: 0, T: -2, tc: 0, beat: { n: 0, f: 0, bar: 0 }, intensity: 0.6, arc: { r: 11, a0: 0, a1: 1, spin: 0 } });
  return {
    group, footprint: { w: 4.6, d: rows * 1.6 + 0.8 }, members: n, update,
    dispose() { mesh.geometry.dispose(); mesh.skeleton.dispose(); },
  };
}
