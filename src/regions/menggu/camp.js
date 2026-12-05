// Camp life west of the main ger: 勒勒车 ox-carts, evening 篝火 campfire with sparks, a hitching line with
// idling saddled horses, milk churn and cans, a drying rack (风干肉 / 奶豆腐), a saddle on its stand and an argal pile.
// Plug-in module: export create(ctx) → { group, update(time, dt, night), hotspots }.
import { Batch, T, mul, vcMat, getAtlas, lathe, canvasTex } from './ger.js';

export function create(ctx) {
  const { THREE, scene, camera, renderer, heightAt, U, MOBILE } = ctx;
  const LO = !!MOBILE;
  const group = new THREE.Group();
  group.name = 'camp';
  const hy = (x, z) => heightAt(x, z);
  const UP = new THREE.Vector3(0, 1, 0);
  const seg = LO ? 7 : 12;

  const woodMat = vcMat(0.8);
  const metalMat = vcMat(0.4, 0.7);
  const atlasMat = vcMat(0.75, 0, { map: getAtlas(), side: THREE.DoubleSide });
  const flatMat = vcMat(0.8, 0, { flatShading: true });
  const W1 = '#6e4a2c', W2 = '#5a3b22', W3 = '#8a6040', IRON = '#2e2a27', SILVER = '#bdbab3', ROPE = '#5a4632';

  // stick between two points
  const stick = (b, a, c, r, color, s = 5) => {
    const dv = c.clone().sub(a);
    b.add(new THREE.CylinderGeometry(r, r, dv.length(), s), color,
      new THREE.Matrix4().compose(a.clone().lerp(c, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, dv.clone().normalize()), new THREE.Vector3(1, 1, 1)));
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const place = (x, z, yaw = 0) => T(x, hy(x, z), z, 0, yaw, 0);

  // ---------- 勒勒车 ox-carts ----------
  const wheel = (b, M) => {
    const r = 0.8;
    b.add(new THREE.TorusGeometry(r, 0.055, 5, LO ? 24 : 40), W2, M);
    b.add(new THREE.TorusGeometry(r - 0.08, 0.03, 4, LO ? 24 : 40), W1, M);
    b.add(new THREE.CylinderGeometry(0.13, 0.15, 0.38, seg), W2, mul(M, T(0, 0, 0, Math.PI / 2)));
    b.add(new THREE.CylinderGeometry(0.155, 0.155, 0.05, seg), IRON, mul(M, T(0, 0, 0.12, Math.PI / 2)));
    const ns = LO ? 12 : 16;
    for (let i = 0; i < ns; i++) b.add(new THREE.BoxGeometry(0.035, r - 0.14, 0.035), W3, mul(M, T(0, 0, 0, 0, 0, (i / ns) * Math.PI * 2 + 0.1)).multiply(T(0, (r - 0.14) / 2 + 0.1, 0)));
  };
  function cart(b, bA, x, z, yaw, covered) {
    const P = place(x, z, yaw);
    const axleY = 0.8, tilt = 0.12;
    for (const s of [-1, 1]) wheel(b, mul(P, T(0, axleY, s * 0.82)));
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), W2, mul(P, T(0, axleY, 0, Math.PI / 2)));
    const F = mul(P, T(0, axleY + 0.08, 0, 0, 0, -tilt)); // level frame tilted forward onto a prop
    const f = (geo, c, ...a) => b.add(geo, c, mul(F, T(...a)));
    for (const s of [-1, 1]) {
      const rail = new THREE.Vector3(-1.3, 0.04, s * 0.48), tip = new THREE.Vector3(2.85, 0.04, s * 0.3);
      stick({ add: (g, c, m) => b.add(g, c, mul(F, m)) }, rail, tip, 0.045, W1, 6);
      f(new THREE.BoxGeometry(2.2, 0.04, 0.04), W3, -0.2, 0.32, s * 0.5);
      for (let i = 0; i < 6; i++) f(new THREE.BoxGeometry(0.03, 0.3, 0.03), W3, -1.2 + i * 0.4, 0.18, s * 0.5);
    }
    for (let i = 0; i < 9; i++) f(new THREE.BoxGeometry(0.1, 0.03, 1.0), i % 2 ? W3 : W1, -1.22 + i * 0.26, 0.08, 0);
    f(new THREE.BoxGeometry(0.06, 0.06, 0.8), W2, 2.55, 0.02, 0); // yoke bar
    // forked prop under the shafts
    const tipW = new THREE.Vector3(2.5, 0.0, 0).applyMatrix4(F);
    const base = mul(P, T(0, 0, 0)).elements;
    stick(b, tipW.clone(), tipW.clone().setY(base[13]), 0.03, W2, 5);
    if (covered) {
      // felt-covered 篷车: arched canopy on wooden ribs, closed back
      const can = (geo, c, reg, ...a) => bA.add(geo, c, mul(F, T(...a)), reg);
      const cg = new THREE.CylinderGeometry(0.56, 0.56, 1.7, LO ? 8 : 14, 1, true, 0, Math.PI);
      can(cg, '#ffffff', 'felt', -0.35, 0.34, 0, 0, 0, Math.PI / 2);
      const back = new THREE.CircleGeometry(0.56, LO ? 8 : 14, 0, Math.PI);
      can(back, '#ffffff', 'felt', -1.2, 0.34, 0, 0, -Math.PI / 2, 0);
      for (let i = 0; i < 4; i++) f(new THREE.TorusGeometry(0.575, 0.022, 4, LO ? 8 : 14, Math.PI), W2, -1.1 + i * 0.5, 0.34, 0, 0, Math.PI / 2, 0);
      f(new THREE.BoxGeometry(1.75, 0.03, 0.03), '#2b4f8a', -0.35, 0.9, 0);
    } else {
      // water barrel lashed across the bed, plus a roped bundle
      f(new THREE.CylinderGeometry(0.36, 0.36, 0.95, seg), '#7a5030', -0.35, 0.47, 0, Math.PI / 2);
      for (const zz of [-0.36, 0, 0.36]) b.add(new THREE.TorusGeometry(0.365, 0.015, 3, seg + 4), IRON, mul(F, T(-0.35, 0.47, zz)));
      f(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 8), IRON, -0.35, 0.47, 0.48, Math.PI / 2);
      f(new THREE.BoxGeometry(0.7, 0.3, 0.6), '#a89a80', 0.75, 0.25, 0);
      f(new THREE.BoxGeometry(0.72, 0.02, 0.62), ROPE, 0.75, 0.25, 0);
    }
  }
  const cartGroup = new THREE.Group(); cartGroup.userData.hotspot = 'lele';
  const cartPos = [-8, -3];
  const cb = new Batch(), cbA = new Batch();
  const cartYaw = -3 * Math.PI / 4; // shafts point south-west, wheel discs face the default camera
  cart(cb, cbA, cartPos[0], cartPos[1], cartYaw, true);
  if (!LO) cart(cb, cbA, -11.0, -5.6, cartYaw + 0.15, false);
  cartGroup.add(cb.mesh(woodMat, !LO), cbA.mesh(atlasMat, !LO));
  const cartAnchor = new THREE.Object3D(); cartAnchor.position.set(cartPos[0], hy(cartPos[0], cartPos[1]), cartPos[1]);
  cartGroup.add(cartAnchor);
  group.add(cartGroup);

  // ---------- props (static, merged) ----------
  const pb = new Batch(), pm = LO ? pb : new Batch(), pa = new Batch(), pf = new Batch();
  // saddle builder (Mongolian wooden saddle: high pommel & cantle, silver plates, blanket)
  const saddle = (b, m, a, M) => {
    a.add(new THREE.BoxGeometry(0.72, 0.03, 0.52), '#ffffff', mul(M, T(0, -0.02, 0.18, 0.62)), 'saddle');
    a.add(new THREE.BoxGeometry(0.72, 0.03, 0.52), '#ffffff', mul(M, T(0, -0.02, -0.18, -0.62)), 'saddle');
    b.add(new THREE.BoxGeometry(0.5, 0.08, 0.3), '#8c2a20', mul(M, T(0, 0.06, 0)));
    b.add(new THREE.BoxGeometry(0.4, 0.06, 0.24), '#1F4E8C', mul(M, T(0, 0.12, 0)));
    for (const s of [-1, 1]) {
      // high arched pommel (front, +x) and cantle, red lacquer with silver plates
      b.add(new THREE.TorusGeometry(0.13, 0.035, 5, 10, Math.PI), '#a3291f', mul(M, T(s * 0.23, 0.08, 0, 0, Math.PI / 2, 0, 1, s > 0 ? 1.45 : 1.1, 1)));
      m.add(new THREE.SphereGeometry(0.035, 8, 6), SILVER, mul(M, T(s * 0.26, s > 0 ? 0.27 : 0.23, 0)));
      for (const zz of [-0.1, 0.1]) m.add(new THREE.SphereGeometry(0.02, 6, 4), SILVER, mul(M, T(s * 0.25, 0.17, zz)));
      m.add(new THREE.TorusGeometry(0.06, 0.012, 3, 8), SILVER, mul(M, T(0, -0.45, s * 0.3, 0, Math.PI / 2, 0)));
      b.add(new THREE.BoxGeometry(0.025, 0.4, 0.008), '#3a2418', mul(M, T(0, -0.22, s * 0.27, s * 0.12)));
    }
  };

  // saddle on a wooden stand
  {
    const M = place(-8.2, 7.4, 0.4);
    for (const s of [-1, 1]) {
      const a = mul(M, T(s * 0.4, 0, 0));
      stick({ add: (g, c, m) => pb.add(g, c, mul(a, m)) }, V(0, 0, -0.3), V(0, 0.82, 0), 0.03, W2);
      stick({ add: (g, c, m) => pb.add(g, c, mul(a, m)) }, V(0, 0, 0.3), V(0, 0.82, 0), 0.03, W2);
    }
    pb.add(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 6), W1, mul(M, T(0, 0.82, 0, 0, 0, Math.PI / 2)));
    saddle(pb, pm, pa, mul(M, T(0, 0.9, 0)));
  }

  // milk churn, milk cans, buckets by the ger's west wall
  {
    const M = place(-5.0, 2.4, 0.3);
    const at = (x, y, z, rx, ry, rz, s) => mul(M, T(x, y, z, rx, ry, rz, s));
    pb.add(lathe([[0, 0], [0.2, 0], [0.18, 0.92], [0.16, 0.92], [0, 0.9]], seg + 2), '#7a5030', at(0, 0, 0));
    for (const y of [0.12, 0.45, 0.8]) pm.add(new THREE.TorusGeometry(0.2 - y * 0.02, 0.012, 3, seg + 4), IRON, at(0, y, 0, Math.PI / 2));
    pb.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, seg), W2, at(0, 0.93, 0));
    pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 5), W3, at(0, 1.2, 0));
    pb.add(new THREE.BoxGeometry(0.16, 0.025, 0.025), W3, at(0, 1.55, 0));
    for (const [x, z] of LO ? [[0.5, 0.15]] : [[0.5, 0.15], [0.45, -0.35]]) {
      pm.add(lathe([[0, 0], [0.16, 0], [0.165, 0.42], [0.12, 0.5], [0.08, 0.53], [0.085, 0.6], [0, 0.6]], seg + 2), SILVER, at(x, 0, z));
    }
    pb.add(lathe([[0, 0], [0.14, 0], [0.17, 0.3], [0.155, 0.3], [0.13, 0.03], [0, 0.03]], seg + 2), '#8a5a34', at(-0.45, 0, 0.25));
    pm.add(new THREE.TorusGeometry(0.16, 0.008, 3, 12, Math.PI), IRON, at(-0.45, 0.3, 0.25, 0, 0.6, 0));
    pb.add(new THREE.CircleGeometry(0.13, 10), '#efe6d3', at(-0.45, 0.26, 0.25, -Math.PI / 2));
  }

  // drying rack: 风干肉 strips and 奶豆腐 curds on a board
  {
    const M = place(-12.3, 0.6, 1.2);
    const loc = { add: (g, c, m) => pb.add(g, c, mul(M, m)) };
    for (const s of [-1, 1]) { stick(loc, V(s * 1.0, 0, -0.45), V(s * 1.0, 1.7, 0), 0.035, W2); stick(loc, V(s * 1.0, 0, 0.45), V(s * 1.0, 1.7, 0), 0.035, W2); }
    pb.add(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 6), W1, mul(M, T(0, 1.7, 0, 0, 0, Math.PI / 2)));
    pb.add(new THREE.CylinderGeometry(0.02, 0.02, 2.1, 5), W1, mul(M, T(0, 1.15, 0.16, 0, 0, Math.PI / 2)));
    pb.add(new THREE.BoxGeometry(1.9, 0.03, 0.42), W3, mul(M, T(0, 0.8, 0)));
    const nStrip = LO ? 7 : 13;
    for (let i = 0; i < nStrip; i++) {
      const x = -0.9 + (i / (nStrip - 1)) * 1.8, l = 0.35 + ((i * 37) % 10) * 0.025;
      pb.add(new THREE.BoxGeometry(0.045, l, 0.012), i % 3 ? '#8e2e20' : '#a8432a', mul(M, T(x, 1.7 - l / 2 - 0.03, 0.035, 0.12, 0.5 * Math.sin(i * 2.3), 0.05 * Math.sin(i * 3.1))));
      pb.add(new THREE.BoxGeometry(0.05, 0.03, 0.07), '#e8dcc0', mul(M, T(x, 1.715, 0.0)));
    }
    const nCurd = LO ? 10 : 22;
    for (let i = 0; i < nCurd; i++) {
      const x = -0.85 + (i % 11) * 0.17, z = Math.floor(i / 11) * 0.18 - 0.08;
      pb.add(new THREE.BoxGeometry(0.11, 0.035, 0.08), i % 4 ? '#f2ead6' : '#e4d0a4', mul(M, T(x, 0.835, z, 0, i * 0.3, 0)));
    }
  }

  // argal (dried dung fuel) pile and a wicker carrying basket
  {
    const M = place(-6.6, 6.9, 0.2);
    const n = LO ? 14 : 32;
    for (let i = 0; i < n; i++) {
      const a = i * 2.399, r = Math.sqrt(i / n) * 0.55, y = 0.04 + (1 - r / 0.55) * 0.32 * Math.random();
      pf.add(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 6), i % 3 ? '#6b5233' : '#7d6340', mul(M, T(Math.cos(a) * r, y, Math.sin(a) * r, Math.random() * 0.6, a, Math.random() * 0.5)));
    }
    pb.add(lathe([[0, 0], [0.18, 0], [0.26, 0.55], [0.24, 0.55], [0.16, 0.03], [0, 0.03]], seg), '#a0814f', mul(M, T(0.85, 0, 0.3)));
    for (const y of [0.15, 0.3, 0.45]) pb.add(new THREE.TorusGeometry(0.2 + y * 0.12, 0.012, 3, seg + 2), '#7a5f36', mul(M, T(0.85, y, 0.3, Math.PI / 2)));
  }

  // hitching line (拴马绳) between two posts
  const hA = V(-8.6, 0, 3.0), hB = V(-11.4, 0, 6.2);
  hA.y = hy(hA.x, hA.z); hB.y = hy(hB.x, hB.z);
  for (const p of [hA, hB]) {
    pb.add(new THREE.CylinderGeometry(0.06, 0.075, 1.45, 7), W1, T(p.x, p.y + 0.72, p.z));
    pb.add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 7), '#3a2618', T(p.x, p.y + 1.25, p.z));
  }
  const tA = hA.clone().setY(hA.y + 1.25), tB = hB.clone().setY(hB.y + 1.25), tM = tA.clone().lerp(tB, 0.5); tM.y -= 0.1;
  stick(pb, tA, tM, 0.014, ROPE, 4); stick(pb, tM, tB, 0.014, ROPE, 4);
  if (!LO) for (let i = 0; i < 5; i++) { // blue 哈达 / ribbons tied on the line
    const p = tA.clone().lerp(tB, 0.15 + i * 0.17); p.y -= Math.sin(Math.PI * (0.15 + i * 0.17)) * 0.1 + 0.12;
    pb.add(new THREE.BoxGeometry(0.05, 0.22, 0.01), i % 2 ? '#6aa6d8' : '#e8e2d4', T(p.x, p.y, p.z, 0, -0.85, 0.1));
  }

  group.add(pb.mesh(woodMat, !LO), pa.mesh(atlasMat, !LO), pf.mesh(flatMat, false));
  if (!LO) group.add(pm.mesh(metalMat, true));

  // ---------- horses at the hitching line ----------
  const horseMat = vcMat(0.75, 0, { flatShading: true });
  const capsule = (r, l, s = LO ? 5 : 7) => new THREE.CapsuleGeometry(r, l, 2, s);
  function horse(coat, mane, saddled) {
    const g = new THREE.Group();
    const bb = new Batch(), nb = new Batch(), tb = new Batch(), ba = new Batch();
    bb.add(capsule(0.31, 0.85, LO ? 6 : 8), coat, T(0, 1.12, 0, 0, 0, Math.PI / 2, 1.05, 1, 0.88));
    bb.add(capsule(0.27, 0.2), coat, T(0.45, 1.15, 0));
    bb.add(capsule(0.27, 0.15), coat, T(-0.45, 1.16, 0));
    for (const [x, z, sw] of [[0.48, 0.15, 0.05], [0.48, -0.15, -0.03], [-0.48, 0.15, -0.06], [-0.48, -0.15, 0.08]]) {
      const hip = T(x, 1.0, z, 0, 0, sw);
      bb.add(capsule(x > 0 ? 0.075 : 0.09, 0.36, 6), coat, mul(hip, T(0, -0.24, 0)));
      bb.add(capsule(0.05, 0.36, 6), coat, mul(hip, T(0, -0.71, 0)));
      bb.add(new THREE.CylinderGeometry(0.06, 0.075, 0.08, 6), '#231a14', mul(hip, T(0, -0.94, 0)));
    }
    if (saddled) saddle(bb, bb, ba, T(0.05, 1.42, 0));
    else ba.add(new THREE.BoxGeometry(0.62, 0.025, 0.66), '#ffffff', T(0.05, 1.43, 0, 0, 0, 0, 1, 1, 1), 'rug');
    // neck + head (one part so it can dip as one)
    const neck = new THREE.Group(); neck.position.set(0.55, 1.28, 0); g.add(neck);
    nb.add(capsule(0.15, 0.52), coat, T(0.2, 0.25, 0, 0, 0, -0.72));
    nb.add(new THREE.BoxGeometry(0.07, 0.62, 0.05), mane, T(0.13, 0.33, 0, 0, 0, -0.72));
    const H = T(0.42, 0.52, 0);
    nb.add(capsule(0.11, 0.36), coat, mul(H, T(0.17, -0.06, 0, 0, 0, -2.05)));
    for (const z of [-0.05, 0.05]) nb.add(new THREE.ConeGeometry(0.035, 0.12, 4), coat, mul(H, T(-0.02, 0.12, z)));
    nb.add(new THREE.BoxGeometry(0.05, 0.1, 0.06), mane, mul(H, T(0.04, 0.08, 0)));
    nb.add(new THREE.TorusGeometry(0.1, 0.012, 3, 10), '#a3291f', mul(H, T(0.3, -0.16, 0, 0, Math.PI / 2, 0.5, 1, 0.8, 1)));
    nb.add(new THREE.TorusGeometry(0.115, 0.012, 3, 10), '#a3291f', mul(H, T(0.06, 0.0, 0, 0, Math.PI / 2, 1.0, 1, 1.15, 1)));
    const chin = new THREE.Object3D(); chin.position.set(0.42 + 0.3, 0.52 - 0.24, 0); neck.add(chin);
    const tail = new THREE.Group(); tail.position.set(-0.68, 1.27, 0); g.add(tail);
    tb.add(capsule(0.07, 0.55), mane, T(-0.12, -0.3, 0, 0, 0, -0.35));
    tb.add(capsule(0.05, 0.3), mane, T(-0.24, -0.62, 0, 0, 0, -0.15));
    const cast = !LO;
    g.add(bb.mesh(horseMat, cast)); neck.add(nb.mesh(horseMat, cast)); tail.add(tb.mesh(horseMat, cast));
    const am = ba.mesh(atlasMat, cast); if (am) g.add(am);
    return { g, neck, tail, chin };
  }
  const lineDir = tB.clone().sub(tA).setY(0).normalize();
  const perp = V(lineDir.z, 0, -lineDir.x); // points away from the ger side (toward -x/+z?)
  if (perp.x > 0) perp.negate();
  const horses = [];
  const hSpec = LO ? [[0.4, '#7a3f1d', '#2a1a10', true]] : [[0.32, '#7a3f1d', '#2a1a10', true], [0.72, '#d9d2c3', '#9c917f', false]];
  for (const [f, coat, mane, sad] of hSpec) {
    const h = horse(coat, mane, sad);
    const tie = tA.clone().lerp(tB, f); tie.y -= Math.sin(Math.PI * f) * 0.1;
    const pos = tie.clone().addScaledVector(perp, 1.6); pos.y = hy(pos.x, pos.z);
    h.g.position.copy(pos);
    h.g.rotation.y = Math.atan2(perp.z, -perp.x); // local +x (head) toward the line
    h.tie = tie; h.seed = horses.length * 3.7;
    group.add(h.g); horses.push(h);
  }
  // lead ropes (unit cylinders re-aimed every frame)
  const leadGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4); leadGeo.translate(0, 0.5, 0);
  const leads = new THREE.InstancedMesh(leadGeo, new THREE.MeshStandardMaterial({ color: ROPE, roughness: 0.9 }), horses.length);
  leads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leads.frustumCulled = false;
  group.add(leads);

  // ---------- 篝火 campfire ----------
  const fireGroup = new THREE.Group(); fireGroup.userData.hotspot = 'campfire';
  const FX = -4, FZ = 10, FY = hy(FX, FZ);
  fireGroup.position.set(FX, FY, FZ);
  const fb = new Batch();
  const nStones = LO ? 10 : 14;
  for (let i = 0; i < nStones; i++) {
    const a = (i / nStones) * Math.PI * 2, s = 0.11 + ((i * 7) % 5) * 0.017;
    fb.add(new THREE.DodecahedronGeometry(s, 0), ['#6e6a64', '#7f7a72', '#5c5853'][i % 3], T(Math.cos(a) * 0.78, s * 0.45, Math.sin(a) * 0.78, i, i * 1.3, 0, 1.25, 0.75, 1));
  }
  fb.add(new THREE.CircleGeometry(0.68, 14), '#26211d', T(0, 0.02, 0, -Math.PI / 2));
  const nLogs = LO ? 4 : 6;
  for (let i = 0; i < nLogs; i++) {
    const a = (i / nLogs) * Math.PI * 2 + 0.3;
    fb.add(new THREE.CylinderGeometry(0.05, 0.065, 0.85, 6), i % 2 ? '#3a2a1e' : '#2a1f17', T(Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2, 0, -a, 0).multiply(T(0, 0, 0, 0, 0, 0.62)));
  }
  // iron tripod with a hanging tea pot
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    stick(fb, V(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95), V(0, 1.65, 0), 0.016, IRON, 4);
  }
  stick(fb, V(0, 1.65, 0), V(0, 1.3, 0), 0.006, IRON, 3);
  fb.add(lathe([[0, 0], [0.12, 0.02], [0.17, 0.12], [0.16, 0.24], [0.11, 0.3], [0, 0.3]], seg), '#3a302a', T(0, 0.95, 0));
  fb.add(new THREE.TorusGeometry(0.13, 0.008, 3, 10, Math.PI), IRON, T(0, 1.23, 0));
  // log benches + felt cushions around the fire (kept off the door path to the east)
  for (const [a, l] of LO ? [[2.3, 1.6], [3.9, 1.4]] : [[2.3, 1.6], [3.4, 1.3], [4.6, 1.5], [1.2, 1.3]]) {
    const x = Math.cos(a) * 2.1, z = Math.sin(a) * 2.1, y = hy(FX + x, FZ + z) - FY;
    fb.add(new THREE.CylinderGeometry(0.12, 0.14, l, seg), W1, T(x, y + 0.13, z, 0, -a + Math.PI / 2, Math.PI / 2));
  }
  fireGroup.add(fb.mesh(woodMat, !LO));
  const fa = new Batch();
  for (const [a, sx] of LO ? [[2.3, 0.3]] : [[2.3, 0.3], [2.3, -0.4], [4.6, 0.2]]) {
    const x = Math.cos(a) * 2.1 + Math.sin(a) * sx, z = Math.sin(a) * 2.1 - Math.cos(a) * sx, y = hy(FX + x, FZ + z) - FY;
    fa.add(new THREE.BoxGeometry(0.4, 0.035, 0.3), '#ffffff', T(x, y + 0.27, z, 0, -a, 0), 'saddle');
  }
  fireGroup.add(fa.mesh(atlasMat, false));

  // embers
  const eb = new Batch();
  for (let i = 0; i < (LO ? 10 : 22); i++) {
    const a = i * 2.39, r = Math.sqrt((i + 0.5) / 22) * 0.5;
    eb.add(new THREE.DodecahedronGeometry(0.035 + (i % 3) * 0.015, 0), i % 2 ? '#ff6a1a' : '#ffa040', T(Math.cos(a) * r, 0.04, Math.sin(a) * r, i, i, i));
  }
  const emberMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  fireGroup.add(eb.mesh(emberMat, false, false));

  // flames: crossed vertical quads with a procedural fbm fire shader
  const flameU = { uTime: U.time, uInt: { value: 1 } };
  const flameMat = new THREE.ShaderMaterial({
    uniforms: flameU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying float vSeed; varying float vFace;
      void main(){ vUv = uv; vSeed = dot(normal, vec3(1.7, 0.0, 3.1));
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vFace = abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - wp.xyz)));
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uTime; uniform float uInt; varying vec2 vUv; varying float vSeed; varying float vFace;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * n2(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec2 uv = vUv; float t = uTime;
        float n = fbm(vec2(uv.x * 3.5 + vSeed * 7.0, uv.y * 2.6 - t * 2.4));
        float n2 = fbm(vec2(uv.x * 9.0 - vSeed * 3.0, uv.y * 7.0 - t * 4.2));
        float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * 0.7 * uv.y;
        float prof = 1.0 - abs(x) / max(0.02, (1.0 - uv.y) * 0.95);
        float f = prof - uv.y * 0.55 + (n - 0.5) * 1.1 * uv.y + (n2 - 0.5) * 0.35;
        f = smoothstep(0.02, 0.42, f) * smoothstep(0.0, 0.06, uv.y);
        vec3 col = mix(vec3(0.75, 0.08, 0.01), vec3(1.0, 0.42, 0.06), smoothstep(0.05, 0.5, f));
        col = mix(col, vec3(1.0, 0.78, 0.38), smoothstep(0.6, 1.0, f) * (1.0 - uv.y * 0.8));
        gl_FragColor = vec4(col * uInt, f * smoothstep(0.08, 0.55, vFace) * 0.9);
        #include <colorspace_fragment>
      }`,
  });
  const qb = [];
  const nQ = LO ? 3 : 5;
  for (let i = 0; i < nQ; i++) {
    const hh = i < 3 ? 1.0 : 0.7;
    const g = new THREE.PlaneGeometry(i < 3 ? 0.8 : 0.5, hh);
    g.translate(i < 3 ? 0 : 0.0, hh / 2 + 0.04, i < 3 ? 0.09 : -0.05); // planes offset off-axis so they don't stack into a beam
    g.rotateY(i < 3 ? (i / 3) * Math.PI : ((i - 3) / 2) * Math.PI + 0.5);
    qb.push(g);
  }
  const flames = new THREE.Mesh(mergeQuads(qb), flameMat);
  flames.renderOrder = 2;
  fireGroup.add(flames);

  // sparks: GPU-animated points
  const NSP = LO ? 26 : 70;
  const sg = new THREE.BufferGeometry();
  const seeds = new Float32Array(NSP * 3);
  for (let i = 0; i < NSP * 3; i++) seeds[i] = Math.random();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSP * 3), 3));
  sg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const sparkU = { uTime: U.time, uInt: { value: 1 }, uScale: { value: 800 } };
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: sparkU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform float uScale; uniform float uInt; attribute vec3 aSeed; varying float vA; varying float vL;
      void main(){
        float life = fract(uTime * (0.28 + aSeed.x * 0.35) + aSeed.y);
        float ang = aSeed.y * 6.2831 + uTime * (aSeed.x - 0.5);
        float r = 0.12 + life * (0.3 + aSeed.z * 0.7);
        vec3 p = vec3(cos(ang) * r + sin(uTime * 2.1 + aSeed.x * 30.0) * 0.18 * life + life * 0.6,
                      0.45 + life * (2.4 + aSeed.z * 2.6),
                      sin(ang) * r + cos(uTime * 1.7 + aSeed.z * 30.0) * 0.18 * life);
        vA = (1.0 - life) * smoothstep(0.0, 0.06, life) * uInt; vL = life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((0.03 + aSeed.x * 0.035) * uScale / -mv.z, 1.0, 14.0);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying float vL;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.01) discard;
        vec3 c = mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 0.3, 0.05), vL);
        gl_FragColor = vec4(c * a * 2.0, a);
        #include <colorspace_fragment>
      }`,
  });
  const sparks = new THREE.Points(sg, sparkMat);
  sparks.frustumCulled = false;
  fireGroup.add(sparks);

  // soft smoke column (desktop)
  let smokeMat = null;
  if (!LO) {
    const NSM = 16;
    const smg = new THREE.BufferGeometry();
    const ss = new Float32Array(NSM * 3); for (let i = 0; i < NSM * 3; i++) ss[i] = (i % 3 === 1) ? (Math.floor(i / 3) + Math.random() * 0.5) / NSM : Math.random();
    smg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSM * 3), 3));
    smg.setAttribute('aSeed', new THREE.BufferAttribute(ss, 3));
    smokeMat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uScale: sparkU.uScale, uNight: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime; uniform float uScale; attribute vec3 aSeed; varying float vA;
        void main(){ float life = fract(uTime * 0.09 + aSeed.y);
          vec3 p = vec3(life * life * 2.6 + sin(uTime * 0.7 + aSeed.x * 9.0) * 0.2, 1.4 + life * 5.0, -life * 0.8 + cos(uTime * 0.5 + aSeed.z * 9.0) * 0.2);
          vA = sin(3.14159 * life) * (1.0 - life * 0.5);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (0.5 + life * 2.2) * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uNight; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * 0.13; if (a < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.78, 0.75, 0.7), vec3(0.22, 0.2, 0.22), uNight), a);
          #include <colorspace_fragment>
        }`,
    });
    const smk = new THREE.Points(smg, smokeMat); smk.frustumCulled = false; smk.renderOrder = 3;
    fireGroup.add(smk);
  }

  // ground glow decal + point light
  const decalMat = new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }),
    color: '#ff8a3a', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: false,
  });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), decalMat);
  decal.rotation.x = -Math.PI / 2; decal.position.y = 0.07; decal.renderOrder = 1;
  fireGroup.add(decal);
  const light = new THREE.PointLight('#ff8a3c', 2, 18, 2);
  light.position.set(0, 0.9, 0);
  fireGroup.add(light);
  group.add(fireGroup);

  const fireAnchor = new THREE.Object3D(); fireGroup.add(fireAnchor);

  // ---------- per-frame ----------
  const tmp = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const sz = new THREE.Vector2();
  let leadsSet = 0;
  function update(time, dt, night) {
    const t = time;
    const fl = 0.84 + 0.09 * Math.sin(t * 13.1) + 0.05 * Math.sin(t * 27.3 + 1.3) + 0.04 * Math.sin(t * 7.7 + 0.4);
    light.intensity = (1.5 + 30 * night) * fl;
    decalMat.opacity = (0.12 + 0.65 * night) * fl;
    flameU.uInt.value = 0.75 + 0.25 * night;
    sparkU.uInt.value = 0.55 + 0.45 * night;
    if (LO) { sparks.visible = night > 0.2; decal.visible = false; }   // phones: no fire FX by day (draw calls)
    emberMat.color.setScalar(0.7 + 0.4 * fl);
    if (smokeMat) smokeMat.uniforms.uNight.value = night;
    renderer.getDrawingBufferSize(sz);
    sparkU.uScale.value = sz.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));

    // phones: the tethered horse holds one grazing pose → autoCollapse (menggu.js) merges neck + tail into the static batch (−2 draw calls)
    if (LO && leadsSet >= 3) return;
    if (LO) leadsSet++;
    horses.forEach((h, i) => {
      const s = h.seed, t = LO ? 2.0 : time;
      // slow head bob, with an occasional long dip toward the grass
      const cyc = (t * 0.07 + s * 0.13) % 1;
      const dip = cyc > 0.62 ? Math.sin(Math.PI * (cyc - 0.62) / 0.38) : 0;
      h.neck.rotation.z = Math.sin(t * 0.6 + s) * 0.06 - dip * dip * 0.75;
      h.neck.rotation.y = Math.sin(t * 0.23 + s) * 0.12;
      const sw = Math.max(0, Math.sin(t * 0.45 + s * 2.0));
      h.tail.rotation.y = Math.sin(t * 3.4 + s) * 0.45 * sw;
      h.tail.rotation.z = 0.05 * Math.sin(t * 1.3 + s);
      h.g.updateMatrixWorld();
      h.chin.getWorldPosition(tmp);
      dir.copy(h.tie).sub(group.position).sub(tmp);
      const len = dir.length();
      q.setFromUnitVectors(UP, dir.normalize());
      m4.compose(tmp, q, sc.set(1, len, 1));
      leads.setMatrixAt(i, m4);
    });
    leads.instanceMatrix.needsUpdate = true;
  }

  const hotspots = [
    { key: 'lele', target: cartAnchor, offset: new THREE.Vector3(0, 2.4, 0) },
    { key: 'campfire', target: fireAnchor, offset: new THREE.Vector3(0, 2.0, 0) },
  ];
  return { group, update, hotspots };

  function mergeQuads(list) { const b = new Batch(); list.forEach((g) => b.add(g, '#ffffff')); return b.mesh(null).geometry; }
}
