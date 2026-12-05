// market/people.js — ONE mixed kit crowd for the whole square: the joint band, children playing 踢毽子, elders on a bench,
// families at shared tables and wandering shoppers of all six cultures. Wandering is a pure function of time; the ceremony
// glide (2 s) and the beat-locked clapping are pure functions of the ceremony clock when it is given.
import * as THREE from 'three';
import { Rig } from '../../kit/rig.js';
import { skeleton } from '../../kit/human.js';
import { resolveCostume } from '../../kit/costumes.js';
import { REGION_ORDER, PHONE_CAPS } from '../../contracts.js';
import { polar, faceCentre, bearingOf, laneDist, LANES, LANE_HALF, specJS, specGLSL, ss, wrapDeg, D2R, placeM } from './util.js';
import { BAND, TABLES, TABLE_R, ELDERS, KIDS, STALL_R, STALL_OFF, STALL_S } from './build.js';

// ---------------------------------------------------------------- custom anims (bone-local XYZ eulers, kit conventions)
const SPECS = {
  mhq: { // 马头琴, seated: left hand high on the neck, right hand bowing
    v: [['k', 'sin(t*TAU*0.5)'], ['b', 'sin(t*0.9)']],
    hips: ['0', '-0.5', '-0.05'], spine: ['0.1', '0', '0'], chest: ['0.03', '0', '0'], head: ['0.12+0.03*b*amp', '0.15', '0.06'],
    thighL: ['-1.5', '0', '0.22'], thighR: ['-1.5', '0', '-0.22'], kneeL: ['1.45', '0', '-0.1'], kneeR: ['1.45', '0', '0.1'], footL: ['0.05', '0', '0'], footR: ['0.05', '0', '0'],
    armL: ['-1.0', '-0.3', '0.3'], elbowL: ['-1.25', '0', '0'], handL: ['0', '0', '-0.3'],
    armR: ['-0.55', '0.35+0.3*k*amp', '-0.3'], elbowR: ['-1.15-0.25*k*amp', '0', '0'], handR: ['0', '0', '0.2'],
  },
  sna: { // 唢呐, standing, both hands on the tube, head up
    v: [['b', 'sin(t*TAU*1.0)'], ['s', 'sin(t*TAU*0.25)']],
    spine: ['-0.04', '0.04*s*amp', '0'], chest: ['-0.03', '0', '0'], head: ['-0.18+0.04*b*amp', '0', '0'],
    armL: ['-0.8', '-0.35', '0.1'], elbowL: ['-1.35', '0', '0'], handL: ['0', '0', '0.2'],
    armR: ['-0.75', '0.35', '-0.1'], elbowR: ['-1.45', '0', '0'], handR: ['0', '0', '-0.2'],
    kneeL: ['0.06+0.05*abs(b)*amp', '0', '0'], kneeR: ['0.06', '0', '0'],
  },
  kxn: { // 口弦, standing: left hand holds the harp at the lips, right hand plucks
    v: [['k', 'sin(t*TAU*3.0)'], ['s', 'sin(t*0.7)']],
    head: ['0.02', '0.08*s*amp', '0'],
    armL: ['-1.0', '-0.6', '0.45'], elbowL: ['-2.2', '0', '0'], handL: ['0', '0', '0'],
    armR: ['-0.9', '0.6', '-0.3'], elbowR: ['-1.9+0.15*k*amp', '0', '0'], handR: ['0.2*k*amp', '0', '0'],
  },
  drn: { // 扎木聂, like kit 'play' without the body sway (the lute is a static mesh)
    v: [['k', 'sin(t*TAU*2.0)'], ['b', 'sin(t*TAU*0.5)']],
    spine: ['0.06', '0', '0'], head: ['0.18', '0.25+0.06*b*amp', '0.06'],
    armL: ['-0.95', '-0.3', '0.55'], elbowL: ['-0.9', '0', '0'], handL: ['0', '0', '-0.2'],
    armR: ['-0.35', '0.55', '-0.15'], elbowR: ['-1.45+0.16*k*amp', '0', '0'], handR: ['0.25*k*amp', '0', '0'],
    thighL: ['0', '0', '0.03'], thighR: ['0', '0', '-0.03'], kneeL: ['0.12*max(0.0,b)*amp', '0', '0'],
  },
  dgu: { // 单鼓: frame drum raised in the left hand, right hand beats
    v: [['k', 'max(0.0, sin(t*TAU*2.0))'], ['b', 'abs(sin(t*TAU*1.0))']],
    hips: ['0', '-0.02*b*amp', '0'], spine: ['0.04', '0', '0'], head: ['0.1', '0.25', '0'],
    armL: ['-1.1', '-0.5', '0.55'], elbowL: ['-0.9', '0', '0'],
    armR: ['-0.8-0.35*k*amp', '0.35', '-0.2'], elbowR: ['-1.2+0.5*k*amp', '0', '0'], handR: ['0.3*k*amp', '0', '0'],
    kneeL: ['0.1*b*amp', '0', '0'], kneeR: ['0.1*b*amp', '0', '0'],
  },
  kick: { // 踢毽子: inside-of-the-foot kick every 2.7 s (three children take turns), arms out for balance
    v: [['u', 'mod(t, 2.7)'], ['k', 'smoothstep(0.0, 0.17, u)*(1.0-smoothstep(0.2, 0.5, u))'], ['w', 'sin(t*TAU*1.2)']],
    hips: ['0', '-0.03*k+0.01*w', '0'], spine: ['0.05+0.12*k', '0', '0'], head: ['-0.2+0.55*k', '0', '0'],
    thighR: ['-0.5*k', '0.75*k', '-0.35*k'], kneeR: ['1.5*k', '0', '0'],
    thighL: ['0', '0', '0.04'], kneeL: ['0.12+0.1*k', '0', '0'],
    armL: ['-0.2', '0', '0.6+0.35*k'], armR: ['-0.2', '0', '-0.6-0.35*k'], elbowL: ['-0.4', '0', '0'], elbowR: ['-0.4', '0', '0'],
  },
  // ---- trade loops (4 s cycle; vendor 'sell' and buyer 'buy' share one clock so the goods change hands in step)
  sell: { // vendor: reaches back to the goods, then holds them out over the counter with both hands, nods
    v: [['u', 'mod(t, 4.0)'], ['r', 'smoothstep(0.9, 1.5, u)*(1.0-smoothstep(2.6, 3.2, u))'], ['g', 'smoothstep(0.0, 0.5, u)*(1.0-smoothstep(0.6, 1.0, u))']],
    spine: ['0.06+0.1*r+0.12*g', '0.25*g', '0'], chest: ['0.04*r', '0', '0'], head: ['0.12+0.1*r-0.05*g', '0.1*sin(t*0.6)', '0'],
    armL: ['-0.35-0.75*r-0.4*g', '-0.15', '0.15'], elbowL: ['-1.35+0.85*r', '0', '0'], handL: ['0', '0', '-0.3*r'],
    armR: ['-0.35-0.75*r-0.4*g', '0.15', '-0.15'], elbowR: ['-1.35+0.85*r', '0', '0'], handR: ['0', '0', '0.3*r'],
    kneeL: ['0.05', '0', '0'], kneeR: ['0.05', '0', '0'],
  },
  buy: { // buyer: points at the goods, then takes them in both hands and draws them in
    v: [['u', 'mod(t, 4.0)'], ['pt', 'smoothstep(0.0, 0.3, u)*(1.0-smoothstep(0.8, 1.1, u))'], ['r', 'smoothstep(1.3, 1.8, u)*(1.0-smoothstep(2.9, 3.5, u))']],
    spine: ['0.04+0.06*r', '0', '0'], head: ['0.18-0.08*pt', '0.12*sin(t*0.5)', '0'],
    armR: ['-0.25-1.0*pt-0.65*r', '0.1-0.05*pt', '-0.12'], elbowR: ['-0.3-0.1*pt-0.6*r', '0', '0'], handR: ['0', '0', '0.25*r'],
    armL: ['-0.1-0.75*r', '-0.15*r', '0.12'], elbowL: ['-0.2-0.75*r', '0', '0'], handL: ['0', '0', '-0.25*r'],
    thighL: ['0', '0', '0.03'], thighR: ['0', '0', '-0.03'], kneeL: ['0.06*pt', '0', '0'],
  },
  arrange: { // vendor bent over the counter, hands moving goods left and right
    v: [['a', 'sin(t*1.3)'], ['b', 'sin(t*1.3+1.2)']],
    spine: ['0.3', '0.1*a*amp', '0'], chest: ['0.12', '0', '0'], head: ['0.25', '0.15*a*amp', '0'],
    armL: ['-0.85-0.12*b*amp', '-0.1', '0.22+0.18*a*amp'], elbowL: ['-0.7', '0', '0'],
    armR: ['-0.85+0.12*a*amp', '0.1', '-0.22+0.18*b*amp'], elbowR: ['-0.7', '0', '0'],
    kneeL: ['0.08', '0', '0'], kneeR: ['0.08', '0', '0'],
  },
  weigh: { // 杆秤: right fist holds the steelyard's hanging cord up at eye level (static mesh placed by FK), eyes on the beam
    v: [['s', 'sin(t*0.8)']],
    spine: ['0.02', '0', '0'], head: ['-0.05+0.03*s*amp', '0.35', '0.05'],
    armR: ['-1.25', '0.3', '-0.32'], elbowR: ['-1.0', '0', '0'], handR: ['0', '0', '0'],
    armL: ['-0.55', '-0.35', '0.2'], elbowL: ['-1.5', '0', '0'], handL: ['0', '0', '-0.2'],
    kneeL: ['0.05+0.04*s*amp', '0', '0'], kneeR: ['0.05', '0', '0'],
  },
};
const KICK_P = 2.7, KICK_GAP = 0.9, KICK_PEAK = 0.18;
// one vendor per stall (stall-local x, z behind the counter; the stall's own culture) + cross-culture buyers in front
const TRADE = {
  weiwuer: { anim: 'weigh', sex: 'm', vx: 0.75, buyer: { id: 'han', sex: 'f', anim: 'buy' } },     // dried fruit weighed on a 杆秤
  menggu: { anim: 'sell', sex: 'f', vx: 0.2, buyer: { id: 'zang', sex: 'm', anim: 'buy' } },       // dairy / felt
  han: { anim: 'arrange', sex: 'm', vx: 0.45, buyer: { id: 'weiwuer', sex: 'm', anim: 'buy' } },   // silk, tea, 饺子
  hui: { anim: 'sell', sex: 'm', vx: 0.35, buyer: { id: 'menggu', sex: 'f', anim: 'buy' } },       // spices, 油香
  zang: { anim: 'sell', sex: 'f', vx: -0.4, buyer: { id: 'man', sex: 'm', anim: 'buy' } },         // tea bricks, tsampa
  man: { anim: 'arrange', sex: 'f', vx: 0.0, buyer: { id: 'hui', sex: 'm', anim: 'buy' } },        // 萨其马, 粘豆包
};
const BUYERS_PHONE = ['weiwuer', 'zang'];

// band, left → right as seen from the south (canonical order); instrument = crowd item or a static mesh placed by FK
const BAND_P = [
  { id: 'weiwuer', sex: 'f', anim: 'play', item: 'dutar' },
  { id: 'menggu', sex: 'm', anim: 'mhq', inst: 'morinkhuur' },
  { id: 'han', sex: 'm', anim: 'sna', inst: 'suona' },
  { id: 'hui', sex: 'f', anim: 'kxn', inst: 'kouxian' },
  { id: 'zang', sex: 'm', anim: 'drn', inst: 'dranyen' },
  { id: 'man', sex: 'm', anim: 'dgu', item: 'drum' },
];
const TABLE_C = [['weiwuer', 'han', 'zang', 'hui'], ['menggu', 'man', 'weiwuer', 'han'], ['hui', 'zang', 'menggu', 'man']];

export function buildPeople(ctx, cardOf) {
  const { kit, MOBILE } = ctx;
  const R = kit.geo.rnd(23);
  const members = [], roles = [];
  const add = (m, role) => { members.push(m); roles.push(role); };

  // band on the platform, facing the stage centre
  BAND_P.forEach((p, i) => {
    const b = BAND.b + (i - 2.5) * BAND.step, [x, z] = polar(b, BAND.r);
    add({ id: p.id, sex: p.sex, variant: 0, item: p.item }, { kind: 'band', key: cardOf(p.id, 'music'), x, y: BAND.y, z, h: faceCentre(x, z), anim: p.anim, inst: p.inst, speed: 1, phase: i * 0.37 });
  });
  // children playing 踢毽子 in a small circle
  const [kcx, kcz] = polar(KIDS.b, KIDS.r);
  ['han', 'weiwuer', 'zang'].forEach((id, j) => {
    const a = (j / 3) * Math.PI * 2 + 0.4, x = kcx + Math.cos(a) * KIDS.rr, z = kcz + Math.sin(a) * KIDS.rr;
    add({ id, sex: j === 1 ? 'f' : 'm', variant: j, scale: 0.66 + j * 0.03 }, { kind: 'kid', key: 'jianzi', x, y: 0, z, h: Math.atan2(kcx - x, kcz - z), anim: 'kick', speed: 1, phase: -j * KICK_GAP });
  });
  // elders chatting on the bench
  const EM = placeM(ELDERS.b, ELDERS.r), v = new THREE.Vector3();
  const elderX = MOBILE ? [-0.45, 0.45] : [-0.8, 0, 0.8], eh = faceCentre(...polar(ELDERS.b, ELDERS.r));
  ['hui', 'menggu', 'man'].slice(0, elderX.length).forEach((id, j) => {
    v.set(elderX[j], 0, 0.02).applyMatrix4(EM);
    add({ id, sex: j === 1 ? 'f' : 'm', variant: 2, scale: 0.96 }, { kind: 'elder', key: 'jishi', /* elders on the bench = the bench's 集市 scene (they hid its hotspot) */ x: v.x, y: 0, z: v.z, h: eh + (j - 1) * 0.25, anim: 'sit', speed: 0.8, phase: j * 2.1, amp: 1.4 });
  });
  // families of different cultures at shared tables
  TABLES.slice(0, MOBILE ? 1 : 3).forEach((T, ti) => {
    const M = placeM(T.b, TABLE_R, 0, Math.PI / 4), c = new THREE.Vector3(0, 0, 0).applyMatrix4(M);
    [[0, 0.88], [0, -0.88], [0.88, 0], [-0.88, 0]].forEach(([lx, lz], k) => {
      v.set(lx, 0, lz).applyMatrix4(M);
      const id = TABLE_C[ti][k], kid = k === 3;
      add({ id, sex: (k + ti) % 2 ? 'f' : 'm', variant: (k + ti) % 3, scale: kid ? 0.74 : 1, item: k === 1 ? 'bowl' : undefined },
        { kind: 'table', key: 'tongzhuo', x: v.x, y: 0, z: v.z, h: Math.atan2(c.x - v.x, c.z - v.z), anim: 'sit', speed: 0.9, phase: k * 1.7 + ti, amp: 1.5 });
    });
  });
  // traders: a vendor behind every counter, buyers of other cultures at some stalls (static roles; one clock per stall pair)
  LANES.forEach(({ id, b }, si) => {
    const T = TRADE[id], SM = placeM(b + STALL_OFF, STALL_R, 0, 0, STALL_S), sh = faceCentre(...polar(b + STALL_OFF, STALL_R)), ph = si * 0.83;
    v.set(T.vx, 0, 0.02).applyMatrix4(SM);
    add({ id, sex: T.sex, variant: 0 }, { kind: 'vendor', key: cardOf(id, 'food'), x: v.x, y: 0, z: v.z, h: sh, anim: T.anim, speed: 1, phase: ph, amp: 1, stall: id });
    if (MOBILE && !BUYERS_PHONE.includes(id)) return;
    const B = T.buyer;
    v.set(T.vx + 0.15, 0, 1.92).applyMatrix4(SM);
    add({ id: B.id, sex: B.sex, variant: 1 + (si % 2), item: si % 2 ? 'basket' : undefined }, { kind: 'buyer', key: cardOf(B.id, 'clothing'), x: v.x, y: 0, z: v.z, h: sh + Math.PI - 0.12, anim: B.anim, speed: 1, phase: ph, amp: 1, stall: id });
  });
  const nStatic = members.length;
  // wanderers (+ chatting pairs at lane mouths)
  const nW = MOBILE ? 18 : 32, pairLanes = MOBILE ? ['weiwuer'] : ['weiwuer', 'han'];
  const W = [];
  for (let i = 0; i < nW; i++) {
    const id = REGION_ORDER[i % 6], sex = (i + Math.floor(i / 6)) % 2 ? 'f' : 'm';
    const kid = i % 7 === 3, elder = i % 9 === 5;
    const m = { id, sex, variant: Math.floor(R() * 4), scale: kid ? 0.68 + R() * 0.08 : elder ? 0.96 : 0.97 + R() * 0.07, item: i % 4 === 2 ? 'basket' : i % 5 === 1 && !kid ? 'bundle' : undefined };
    const w = { inner: R() < 0.62 };
    const pi = Math.floor(i / 2);
    if (pi < pairLanes.length) {
      const L = LANES.find((l) => l.id === pairLanes[pi]).b, b0 = L + 9.5 + (i % 2) * 2.3, [x, z] = polar(b0, 26.6), [ox, oz] = polar(L + 9.5 + ((i + 1) % 2) * 2.3, 26.6);
      Object.assign(w, { fixed: true, x, z, h: Math.atan2(ox - x, oz - z), r: 26.6, inner: false });
    } else {
      Object.assign(w, { r: w.inner ? 18.3 + R() * 1.3 : 26.0 + R() * 1.6, dir: R() < 0.5 ? 1 : -1, a0: R() * 360, v: kid ? 1.05 : 0.8 + R() * 0.3,
        Wd: 6 + R() * 7, St: 2 + R() * 3.5, off: R() * 40 });
    }
    w.speed = w.v ? w.v / 1.25 : 1;
    W.push(w);
    w.gait = m.item === 'bundle' ? 'carry' : 'walk'; // a cloth bundle of goods held in both hands
    add(m, { kind: 'walker', key: cardOf(id, 'clothing'), w, anim: w.fixed ? 'idle' : w.gait, phase: R() * 10, speed: w.speed });
  }

  const anims = Object.fromEntries(Object.entries(SPECS).map(([k, s]) => [k, specGLSL(s)]));
  // one kit crowd PER CULTURE (a mixed crowd carries every culture's costume pieces: ~2× tris, PLAN §15.14) behind one facade
  const parts = REGION_ORDER.map((cid) => ({ cid, idx: members.map((m, i) => (m.id === cid ? i : -1)).filter((i) => i >= 0) })).filter((p) => p.idx.length);
  const where = new Array(members.length);
  parts.forEach((p, pi) => {
    p.c = kit.crowd.createCrowd({ members: p.idx.map((i) => members[i]), anims, maxCount: p.idx.length, seed: 5 + pi, castShadow: false, seg: MOBILE ? 4 : 5 });
    p.c.mesh.name = 'market-crowd-' + p.cid;
    p.c.mesh.userData.hotspotFor = (li) => (roles[p.idx[li]] ? roles[p.idx[li]].key : null);
    p.idx.forEach((gi, li) => { where[gi] = [p.c, li]; });
  });
  let visN = members.length;
  const crowd = {
    meshes: parts.map((p) => p.c.mesh),
    get count() { return visN; },
    trisPerPerson: parts.map((p) => p.c.trisPerPerson),
    set(i, q) { const w = where[i]; if (w) w[0].set(w[1], q); },
    setVisibleCount(n) { visN = n; for (const p of parts) p.c.setVisibleCount(p.idx.filter((gi) => gi < n).length); },
    update(T) { for (const p of parts) p.c.update(T); },
    dispose() { for (const p of parts) p.c.dispose(); },
  };
  // tier 0 phones: 24 people (band 6, kids 3, elders 2, one table 4, 9 strollers) — under PHONE_CAPS.marketCrowd[0] = 30 because one
  // kit crowd member costs ≈ 1.4k tris even at seg 4 (24 → ≈ 33k of the market's phone triangle budget)
  // wave 4: + 6 vendors and 2 buyers (trade life) → 27 on tier 0 (4 strollers), partly paid for by the leaner lite crowd body (human.js)
  const caps = [Math.min(27, PHONE_CAPS.marketCrowd[0]), PHONE_CAPS.marketCrowd[1], 99];
  const setTier = (t) => crowd.setVisibleCount(Math.min(members.length, caps[Math.max(0, Math.min(2, t))]));
  setTier(ctx.tier);

  // static roles: place once (scale forced to the costume scale for band members so FK instruments line up)
  roles.forEach((r, i) => {
    if (r.kind === 'walker') return;
    const p = { x: r.x, y: r.y, z: r.z, heading: r.h, anim: r.anim, speed: r.speed ?? 1, phase: r.phase ?? 0, amp: r.amp ?? 1 };
    if (r.kind === 'band') p.scale = resolveCostume(members[i].id, members[i].sex, 0).s;
    crowd.set(i, p); r.cur = r.anim;
  });

  // ---------------------------------------------------------------- instruments for the band (static meshes in the posed hands)
  const instGeos = [];
  {
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), F = new THREE.Vector3();
    const basis = (pos, yAxis, fwd, zIsY = false) => {
      Y.copy(yAxis).normalize(); Z.copy(fwd).addScaledVector(Y, -fwd.dot(Y)).normalize(); X.crossVectors(Y, Z);
      const m = new THREE.Matrix4();
      if (zIsY) m.makeBasis(X.clone().negate(), Z, Y); else m.makeBasis(X, Y, Z); // zIsY: instrument's +z along yAxis, +y along fwd
      return m.setPosition(pos);
    };
    roles.forEach((r, i) => {
      if (r.kind !== 'band' || !r.inst) return;
      const C = resolveCostume(members[i].id, members[i].sex, 0);
      const rig = new Rig(1); skeleton(rig, 1);
      const B = rig.B, root = new THREE.Object3D(); root.add(B.hips);
      const e = specJS(SPECS[r.anim])(0, 1);
      B.hips.position.set(e.hips[0], 0.98 + e.hips[1], e.hips[2]); B.hips.rotation.set(...e.hipsR);
      for (const j of Object.keys(e.e)) if (B[j]) B[j].rotation.set(...e.e[j]);
      const hL = new THREE.Object3D(); hL.position.set(-0.004, -0.085, 0.035); B.handL.add(hL);
      const hR = new THREE.Object3D(); hR.position.set(0.004, -0.085, 0.035); B.handR.add(hR);
      root.position.set(r.x, r.y, r.z); root.rotation.y = r.h; root.scale.setScalar(C.s); root.updateMatrixWorld(true);
      const HL = hL.getWorldPosition(new THREE.Vector3()), HR = hR.getWorldPosition(new THREE.Vector3());
      F.set(Math.sin(r.h), 0, Math.cos(r.h));
      let M;
      if (r.inst === 'morinkhuur') {
        const base = root.localToWorld(new THREE.Vector3(0, 0.16, 0.34));
        const D = HL.clone().sub(base).normalize();
        M = basis(HL.clone().addScaledVector(D, -0.8), D, F);
      } else if (r.inst === 'suona') {
        const mouth = B.head.localToWorld(new THREE.Vector3(0, 0.07, 0.11));
        const D = F.clone().multiplyScalar(Math.cos(0.65)).add(new THREE.Vector3(0, -Math.sin(0.65), 0));
        M = basis(mouth.addScaledVector(D, 0.02), D, new THREE.Vector3(0, 1, 0));
      } else if (r.inst === 'kouxian') {
        M = basis(HL, new THREE.Vector3(0, 1, 0), F);
      } else if (r.inst === 'dranyen') {
        const bowl = B.chest.localToWorld(new THREE.Vector3(-0.08, -0.05, 0.2)), tip = B.chest.localToWorld(new THREE.Vector3(0.34, 0.5, 0.2));
        M = basis(bowl, tip.sub(bowl), F, true);
      }
      if (M) instGeos.push(kit.props.instrument(r.inst).applyMatrix4(M));
      r.debugHands = [HL.toArray(), HR.toArray()];
    });
    // 杆秤 steelyard in the weighing vendor's raised right fist: cord → beam (hook end towards the buyer's side), brass pan of
    // dried apricots on the short arm, iron 秤砣 on the long arm. Static: the 'weigh' anim keeps the arm still.
    roles.forEach((r, i) => {
      if (r.kind !== 'vendor' || r.anim !== 'weigh') return;
      const C = resolveCostume(members[i].id, members[i].sex, 0), sc = C.s;
      const rig = new Rig(1); skeleton(rig, 1);
      const B = rig.B, root = new THREE.Object3D(); root.add(B.hips);
      const e = specJS(SPECS.weigh)(0, 0);
      B.hips.position.set(e.hips[0], 0.98 + e.hips[1], e.hips[2]); B.hips.rotation.set(...e.hipsR);
      for (const j of Object.keys(e.e)) if (B[j]) B[j].rotation.set(...e.e[j]);
      const hR = new THREE.Object3D(); hR.position.set(0.004, -0.06, 0.035); B.handR.add(hR);
      root.position.set(r.x, r.y, r.z); root.rotation.y = r.h; root.scale.setScalar(sc); root.updateMatrixWorld(true);
      const HR = hR.getWorldPosition(new THREE.Vector3());
      const { G, TG, mergePainted } = kit.geo, k = 0.92;
      const g = mergePainted([
        [G.rod([0, 0, 0], [0, -0.13 * k, 0], 0.004, 0.004, 3), '#d9c49a', 0],                        // cord
        [G.rod([0.13 * k, -0.14 * k, 0], [-0.52 * k, -0.14 * k, 0], 0.011, 0.008, 5), '#8a5a2e', 0],   // wooden beam
        [G.rod([0.075 * k, -0.14 * k, 0], [0.075 * k, -0.355 * k, 0], 0.003, 0.003, 3), '#cbbf9a', 0],     // pan cord
        [TG(G.cyl(0.11, 0.08, 0.035, 10), 0.075 * k, -0.37 * k, 0), '#b8862e', 0.85],                     // brass pan
        [TG(G.sph(0.085, 7), 0.075 * k, -0.35 * k, 0, 0, 0, 0, 1, 0.35, 1), '#d98a3a', 0],                // apricots
        [G.rod([-0.36 * k, -0.14 * k, 0], [-0.36 * k, -0.22 * k, 0], 0.003, 0.003, 3), '#cbbf9a', 0],
        [TG(G.cyl(0.028, 0.034, 0.06, 6), -0.36 * k, -0.25 * k, 0), '#3a3a3c', 0.6],                      // 秤砣
      ]);
      const X = new THREE.Vector3(Math.cos(r.h), 0, -Math.sin(r.h)), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(Math.sin(r.h), 0, Math.cos(r.h));
      g.applyMatrix4(new THREE.Matrix4().makeBasis(X.negate(), Y, Z.negate()).setPosition(HR)); // short arm towards the vendor's right
      instGeos.push(g);
    });
  }

  // ---------------------------------------------------------------- shuttlecock (毽子)
  const shuttle = (() => {
    const { G, TG, mergePainted } = kit.geo;
    const g = mergePainted([[TG(G.cyl(0.018, 0.02, 0.014, 8), 0, 0, 0), '#B8332B', 0], [TG(G.cyl(0.006, 0.006, 0.05, 4), 0, 0.03, 0), '#c8c0a8', 0],
      ...[0, 1, 2, 3].map((k) => [TG(G.box(0.03, 0.07, 0.003), Math.cos(k * 1.57) * 0.012, 0.06, Math.sin(k * 1.57) * 0.012, 0, -k * 1.57, 0.25), ['#1F4E8C', '#D9A441', '#1F7A4D', '#f4f2ee'][k], 0])]);
    const m = new THREE.Mesh(g, kit.mat.rig()); m.name = 'market-jianzi'; m.userData.hotspot = 'jianzi';
    return m;
  })();
  const kids = roles.map((r, i) => (r.kind === 'kid' ? i : -1)).filter((i) => i >= 0);
  const footOf = (i, out) => { const r = roles[i]; return out.set(r.x + Math.sin(r.h) * 0.32, 0.42, r.z + Math.cos(r.h) * 0.32); };
  const fa = new THREE.Vector3(), fb = new THREE.Vector3();
  function shuttleAt(T) {
    const w = T - KICK_PEAK, u = ((w % KICK_P) + KICK_P) % KICK_P, j = Math.floor(u / KICK_GAP) % 3, f = (u - j * KICK_GAP) / KICK_GAP;
    footOf(kids[j], fa); footOf(kids[(j + 1) % 3], fb);
    shuttle.position.lerpVectors(fa, fb, f); shuttle.position.y += 4 * 1.5 * f * (1 - f);
    shuttle.rotation.set(0.3 * Math.sin(T * 3), T * 2, 0.3 * Math.cos(T * 2.3));
  }

  // ---------------------------------------------------------------- ceremony seats (spectator band r 16–21, never in a lane / on the band platform)
  function seatsFor(n) {
    const cand = [];
    for (const r of [17.3, 18.8]) {
      const step = 1.15 / r / D2R;
      for (let a = 0; a < 360; a += step) {
        const [x, z] = polar(a, r);
        if (laneDist(x, z) < LANE_HALF + 0.7) continue;
        if (Math.abs(wrapDeg(a - BAND.b)) < BAND.half + 2.5 && r < BAND.r1 + 0.8) continue;
        cand.push({ a, r });
      }
    }
    cand.sort((p, q) => p.a - q.a);
    const out = [];
    for (let k = 0; k < n; k++) out.push(cand[Math.floor(((k + 0.5) * cand.length) / n)]);
    return out;
  }
  // gaps between stall-band objects where an outer-ring walker can cut through to the inner band
  const GAPS = LANES.flatMap((L) => [L.b + 34, L.b + 51]);

  const tmp = { x: 0, z: 0, h: 0, walk: false };
  function wanderAt(w, t, out) {
    if (w.fixed) { out.x = w.x; out.z = w.z; out.h = w.h; out.walk = false; out.a = bearingOf(w.x, w.z); out.r = w.r; return out; }
    const per = w.Wd + w.St, u = t + w.off, c = Math.floor(u / per), m = u - c * per, walk = m < w.Wd;
    const s = w.v * (c * w.Wd + Math.min(m, w.Wd)), a = w.a0 + (w.dir * s) / w.r / D2R;
    const [x, z] = polar(a, w.r);
    out.x = x; out.z = z; out.walk = walk; out.a = a; out.r = w.r;
    const ar = a * D2R;
    out.h = walk ? Math.atan2(w.dir * Math.cos(ar), w.dir * Math.sin(ar)) : w.inner ? Math.atan2(x, z) : faceCentre(x, z);
    return out;
  }
  // polar polyline path from (a0,r0) to (a1,r1); outer starts route through the nearest gap
  function pathFor(a0, r0, a1, r1) {
    const P = [[a0, r0]];
    if (r0 > 23 && r1 < 23 || r1 > 23 && r0 < 23) {
      const ref = r0 > 23 ? a0 : a1;
      let g = GAPS[0], best = 1e9;
      for (const q of GAPS) { const d = Math.abs(wrapDeg(q - ref)); if (d < best) { best = d; g = q; } }
      if (r0 > 23) P.push([g, r0], [g, r1]); else P.push([a0, r0], [g, r0], [g, r1]);
    } else P.push([a0, r1]);
    P.push([a1, r1]);
    // unwrap angles for continuity
    for (let k = 1; k < P.length; k++) P[k][0] = P[k - 1][0] + wrapDeg(P[k][0] - P[k - 1][0]);
    const len = []; let tot = 0;
    for (let k = 1; k < P.length; k++) { const l = Math.abs(P[k][0] - P[k - 1][0]) * D2R * (P[k][1] + P[k - 1][1]) / 2 + Math.abs(P[k][1] - P[k - 1][1]); len.push(l); tot += l; }
    return { P, len, tot };
  }
  function along(path, k, out) {
    let d = k * path.tot, s = 0;
    for (; s < path.len.length - 1 && d > path.len[s]; s++) d -= path.len[s];
    const f = path.len[s] > 1e-6 ? Math.min(1, d / path.len[s]) : 1, A = path.P[s], Bq = path.P[s + 1];
    out.a = A[0] + (Bq[0] - A[0]) * f; out.r = A[1] + (Bq[1] - A[1]) * f;
    [out.x, out.z] = polar(out.a, out.r);
    return out;
  }

  // ---------------------------------------------------------------- ceremony state
  const walkers = roles.map((r, i) => (r.kind === 'walker' ? i : -1)).filter((i) => i >= 0);
  const cer = { on: false, mode: 'off', tAt: 0, t: null, first: null, since: 0, seat: new Map(), from: new Map() };
  let now = 0;
  const cur = new Map(); // i → last shown {a, r}
  function setCeremony(on, t) {
    if (on) {
      if (!cer.on) {
        cer.on = true; cer.since = now; cer.first = t ?? null; cer.from.clear(); cer.seat.clear();
        const vis = walkers.filter((i) => i < crowd.count);
        const seats = seatsFor(vis.length);
        const order = vis.map((i) => ({ i, a: ((cur.get(i) || { a: 0 }).a % 360 + 360) % 360 })).sort((p, q) => p.a - q.a);
        let bestO = 0, bestC = Infinity;
        for (let o = 0; o < seats.length; o++) { let c = 0; order.forEach((p, k) => { c += Math.abs(wrapDeg(seats[(k + o) % seats.length].a - p.a)); }); if (c < bestC) { bestC = c; bestO = o; } }
        order.forEach((p, k) => { cer.seat.set(p.i, seats[(k + bestO) % seats.length]); const c = cur.get(p.i) || { a: p.a, r: 19 }; cer.from.set(p.i, { a: c.a, r: c.r }); });
      }
      if (t !== undefined && t !== null) { cer.t = t; cer.tAt = now; if (cer.first === null) cer.first = t; }
    } else if (cer.on) {
      cer.on = false; cer.since = now; cer.t = null; cer.first = null;
      cer.from.clear(); for (const i of walkers) { const c = cur.get(i); if (c) cer.from.set(i, { a: c.a, r: c.r }); }
    }
  }
  const ceremonyTime = () => (cer.t !== null ? cer.t + (now - cer.tAt) : now - cer.since);
  const glideK = () => {
    if (cer.t !== null) { const s = cer.first !== null && cer.first < 2 ? cer.first : -2; return ss(s, s + 2, ceremonyTime()); }
    return ss(0, 2, now - cer.since);
  };

  const pa = {}, pb = {}, _wp = {};
  const traders = roles.map((r, i) => (r.kind === 'vendor' || r.kind === 'buyer' ? i : -1)).filter((i) => i >= 0);
  function update(time) {
    now = time;
    const T = cer.on && cer.t !== null ? ceremonyTime() : time;
    const onK = cer.on ? glideK() : 0, offK = !cer.on && cer.from.size ? ss(0, 2, time - cer.since) : 1;
    for (const i of walkers) {
      if (i >= crowd.count) continue;
      const r = roles[i], w = r.w;
      let x, z, h, anim, speed = r.speed, phase = r.phase, amp = 1;
      if (cer.on) {
        const seat = cer.seat.get(i), from = cer.from.get(i);
        if (!seat || !from) continue;
        if (onK >= 1) { [x, z] = polar(seat.a, seat.r); h = faceCentre(x, z); anim = 'clap'; speed = 1; phase = 0.25; amp = 0.75 + (i % 4) * 0.08; cur.set(i, { a: seat.a, r: seat.r }); }
        else {
          const path = r.cpath || (r.cpath = pathFor(from.a, from.r, seat.a, seat.r));
          along(path, onK, pa); along(path, Math.min(1, onK + 0.02), pb);
          x = pa.x; z = pa.z; h = Math.hypot(pb.x - pa.x, pb.z - pa.z) > 1e-4 ? Math.atan2(pb.x - pa.x, pb.z - pa.z) : faceCentre(x, z);
          anim = 'run'; speed = 1.2; cur.set(i, { a: pa.a, r: pa.r });
        }
      } else {
        r.cpath = null;
        wanderAt(w, time, tmp);
        if (offK < 1 && cer.from.has(i)) {
          const from = cer.from.get(i), path = pathFor(from.a, from.r, tmp.a, tmp.r);
          along(path, offK, pa); along(path, Math.min(1, offK + 0.02), pb);
          x = pa.x; z = pa.z; h = Math.atan2(pb.x - pa.x, pb.z - pa.z); anim = 'walk'; speed = 1.4; cur.set(i, { a: pa.a, r: pa.r });
        } else {
          if (offK >= 1) cer.from.delete(i);
          x = tmp.x; z = tmp.z; h = tmp.h; anim = tmp.walk ? 'walk' : 'idle'; cur.set(i, { a: tmp.a, r: tmp.r });
        }
      }
      if (anim === 'walk' && w.gait === 'carry') anim = 'carry';
      else if (anim === 'idle' && w.gait === 'carry') { anim = 'carry'; amp = 0; } // stands holding the bundle
      const p = _wp; p.x = x; p.z = z; p.heading = h; p.anim = p.speed = p.phase = p.amp = undefined;
      if (r.cur !== anim || r.curSpeed !== speed || r.curAmp !== amp) { p.anim = anim; p.speed = speed; p.phase = phase; p.amp = amp; r.cur = anim; r.curSpeed = speed; r.curAmp = amp; }
      crowd.set(i, p);
    }
    // children: play by day, clap for the ceremony
    for (const i of kids) {
      const r = roles[i], want = cer.on ? 'clap' : 'kick';
      if (r.cur !== want) { crowd.set(i, cer.on ? { anim: 'clap', speed: 1, phase: 0.25, heading: faceCentre(r.x, r.z) } : { anim: 'kick', speed: 1, phase: r.phase, heading: r.h }); r.cur = want; }
    }
    for (const i of traders) {
      if (i >= crowd.count) continue;
      const r = roles[i], want = cer.on ? 'clap' : r.anim;
      if (r.cur !== want) { crowd.set(i, cer.on ? { anim: 'clap', speed: 1, phase: 0.25, heading: faceCentre(r.x, r.z) } : { anim: r.anim, speed: 1, phase: r.phase, heading: r.h }); r.cur = want; }
    }
    shuttle.visible = !cer.on;
    if (shuttle.visible) shuttleAt(T);
    crowd.update(T);
  }

  return { crowd, roles, instGeos, shuttle, update, setCeremony, setTier, nStatic, ceremonyTime };
}
