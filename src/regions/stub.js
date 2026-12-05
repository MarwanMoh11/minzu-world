// core (W1): contract-proof region, loaded only with ?solo=stub or ?troupe=stub.
// Also exports the tiny helpers the W2 stub modules use until each region agent replaces its file.
// Plain three.js only (never depends on the kit).
import * as THREE from 'three';
import { THEMES, PALETTE, MARKET } from '../contracts.js';

/** Stub layout: centre (0,0) like the market, R 30, ring 86; the pavilion sits at the market's east edge. */
export const LAYOUT = {
  zh: MARKET.zh, py: MARKET.py, ar: MARKET.ar,
  center: [0, 0], R: 30, blend: 0, level: 0, biome: 'market', ring: 86,
  gate: [30, 0], roadIn: [[30, 0], [26, 0]],
  home: [26.5, 0, 9], stand: [20, 6], standCam: [12, 1.7, 2],
  homeView: { pos: [8, 7, 20], tgt: [24, 1.5, 7], posP: [6, 10, 26] },
  compare: { home: [26.5, 3, 9], food: [23, 1.2, 13], clothing: [22, 1.6, 5], music: [21, 1.6, 9], festival: [26.5, 4, 9], sport: [23, 1.6, 3] },
  features: [],
};

const accent = (id) => (PALETTE[id] || PALETTE.market).accent;

// ---------------------------------------------------------------- W2 stub helpers
/** Empty region with one plain box at `home` (hotspot 'home', all compare themes → the box). */
export function stubCreate(ctx) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: accent(ctx.id), roughness: 0.85 });
  const [hx, , hz] = ctx.layout.home;
  const box = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6), mat);
  box.position.set(hx, ctx.hl(hx, hz) + 2.5, hz);
  box.castShadow = true; box.receiveShadow = true;
  group.add(box);
  const compareTargets = {};
  for (const t of THEMES) compareTargets[t] = { target: box, radius: 5 };
  return {
    group, update() {}, compareTargets,
    hotspots: [{ key: 'home', target: box, radius: 5 }],
    dispose() { box.geometry.dispose(); mat.dispose(); },
  };
}

/** Far proxy: a single box at `home` (1 draw call). */
export function stubFar(ctx) {
  const group = new THREE.Group();
  const [hx, , hz] = ctx.layout.home;
  const m = new THREE.Mesh(new THREE.BoxGeometry(7, 6, 7), new THREE.MeshLambertMaterial({ color: accent(ctx.id) }));
  m.position.set(hx, ctx.hl(hx, hz) + 3, hz);
  group.add(m);
  return { group };
}

/**
 * Box troupe (one InstancedMesh). Pose is a pure function of the TroupeState (seekable).
 * Local frame: origin = formation centre, +z = walking direction. From toRing on the director keeps the group
 * at the market centre with rotation 0, so member positions are world offsets from the centre.
 */
export function boxTroupe(ctx, opts = {}) {
  const n = opts.members || 5;
  const geo = new THREE.BoxGeometry(0.55, 1.7, 0.38); geo.translate(0, 0.85, 0);
  const mat = new THREE.MeshStandardMaterial({ color: accent(ctx.id), roughness: 0.7 });
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.frustumCulled = false; im.castShadow = true;
  const group = new THREE.Group(); group.add(im);
  const o = new THREE.Object3D();
  const col = (i) => ((i % 2) - 0.5) * 1.6, row = (i) => -Math.floor(i / 2) * 1.4 + (Math.ceil(n / 2) - 1) * 0.7;
  const circ = (i, t, r) => { const a = (i / n) * Math.PI * 2 + t * 0.9; return [Math.sin(a) * r, Math.cos(a) * r, a]; };
  const arcPos = (i, s) => {
    const b = s.arc.a0 + (s.arc.a1 - s.arc.a0) * ((i + 0.5) / n) + (s.arc.spin || 0);
    return [Math.sin(b) * s.arc.r, -Math.cos(b) * s.arc.r, b];
  };
  function update(s) {
    const f = s.beat ? s.beat.f : 0, hop = Math.abs(Math.sin(f * Math.PI));
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0, y = 0, ry = 0;
      if (s.phase === 'enter') { x = col(i); z = row(i); y = hop * 0.08; }
      else if (s.phase === 'perform') { const [cx, cz, a] = circ(i, s.t, 2.4); x = cx; z = cz; ry = a + Math.PI / 2; y = hop * 0.35 * (i % 2 ? 1 : 0.6); }
      else {
        const [ax, az, b] = arcPos(i, s);
        if (s.phase === 'toRing') { const k = Math.min(1, s.t / 2), e = k * k * (3 - 2 * k); const [cx, cz] = circ(i, 0, 2.4); x = cx + (ax - cx) * e; z = cz + (az - cz) * e; }
        else { x = ax; z = az; }
        ry = -b + Math.PI; // face the centre
        y = hop * (s.phase === 'finale' ? 0.3 : 0.1) * (s.intensity || 0.35);
      }
      o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  return { group, footprint: { w: 3.2, d: Math.ceil(n / 2) * 1.4 }, members: n, update, dispose() { geo.dispose(); mat.dispose(); } };
}

// ---------------------------------------------------------------- the stub region itself (id 'stub')
export async function create(ctx) {
  const group = new THREE.Group();
  const [hx, , hz] = LAYOUT.home;
  const y0 = ctx.hl(hx, hz);
  const wood = new THREE.MeshStandardMaterial({ color: '#7a3b2e', roughness: 0.8 });
  const roofM = new THREE.MeshStandardMaterial({ color: '#3b3e44', roughness: 0.7 });
  const cloth = new THREE.MeshStandardMaterial({ color: '#1F4E8C', roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: '#c99a76', roughness: 0.8 });

  // pavilion: 4 posts (one instanced mesh) + a pyramid roof
  const pav = new THREE.Group(); pav.position.set(hx, y0, hz); pav.name = 'stub-pavilion';
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.18, 3, 8).translate(0, 1.5, 0), wood, 4);
  [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([x, z], i) => posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.6, 4, 1).rotateY(Math.PI / 4).translate(0, 3.8, 0), roofM);
  posts.castShadow = roof.castShadow = true;
  pav.add(posts, roof);
  await ctx.idle();

  // three people (plain meshes), one hotspot for all of them via userData.hotspot
  const people = new THREE.Group(); people.userData.hotspot = 'market.stub2'; people.name = 'stub-people';
  const body = new THREE.CylinderGeometry(0.22, 0.3, 1.25, 10).translate(0, 0.62, 0);
  const head = new THREE.SphereGeometry(0.17, 12, 8).translate(0, 1.45, 0);
  const persons = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group();
    const lx = 21 + i * 1.1, lz = 3 + i * 2.2;
    p.position.set(lx, ctx.hl(lx, lz), lz); p.rotation.y = -1.2 + i * 0.3;
    p.add(new THREE.Mesh(body, cloth), new THREE.Mesh(head, skin));
    p.children.forEach((m) => { m.castShadow = true; });
    people.add(p); persons.push(p);
  }
  // a bowl on a stool (food) and a lantern under the roof (festival)
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.18, 12).translate(0, 0.7, 0), skin);
  bowl.position.set(23, ctx.hl(23, 13), 13);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshStandardMaterial({ color: '#c8272d', emissive: '#ff6a2a', emissiveIntensity: 0 }));
  lantern.position.set(0, 2.5, 0); pav.add(lantern);
  group.add(pav, people, bowl);

  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  return {
    group,
    update(time, dt, night) {
      lantern.material.emissiveIntensity = night * 2.2;
      persons.forEach((p, i) => { p.children[1].position.y = Math.sin(time * 2 + i) * 0.02; });
    },
    hotspots: [
      { key: 'market.stub1', target: pav, offset: v(0, 2.2, 0), radius: 4, view: [-1, 0.45, 0.4] },
      { key: 'market.stub2', target: people, radius: 2.6 },
    ],
    compareTargets: {
      home: { target: pav, radius: 4 }, food: { target: bowl, radius: 1 }, clothing: { target: persons[0], radius: 1.2 },
      music: { target: persons[1], radius: 1.2 }, festival: { target: lantern, radius: 1 }, sport: { target: persons[2], radius: 1.2 },
    },
    dispose() { group.traverse((o) => o.geometry && o.geometry.dispose()); },
  };
}

export function createFar(ctx) {
  const group = new THREE.Group();
  const [hx, , hz] = LAYOUT.home;
  const m = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.6, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: '#3b3e44' }));
  m.position.set(hx, ctx.hl(hx, hz) + 2.3, hz);
  group.add(m);
  return { group };
}

export function createTroupe(ctx, opts) { return boxTroupe(ctx, { ...opts, members: 6 }); }
