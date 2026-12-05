// market.js — the central square (集市): six peoples trading, eating and making music together; ceremony stage (PLAN §7).
// Static square → market/build.js (1 merged vertex-colour mesh + props + lanterns + flags), people → market/people.js (1 crowd).
// Phone ≈ 6–7 draw calls; ceremony mode adds none. Cards: market's own (jishi, hezou, jianzi, tongzhuo) + the six regions'
// food / music / clothing cards (resolved from their content modules' COMPARE entries at create time).
import * as THREE from 'three';
import { REGION_ORDER } from '../contracts.js';
import { buildStatic, buildFar, STALL_R, STALL_OFF, STALL_S, BAND, TABLES, TABLE_R, KIDS, ELDERS } from './market/build.js';
import { buildPeople } from './market/people.js';
import { polar, placeM, LANES } from './market/util.js';

async function loadCards() {
  const res = await Promise.allSettled(REGION_ORDER.map((id) => import(`../content/${id}.js`)));
  const C = {};
  REGION_ORDER.forEach((id, i) => { C[id] = res[i].status === 'fulfilled' ? res[i].value : {}; });
  return (id, theme) => {
    const c = C[id] || {}, k = c.COMPARE && c.COMPARE[theme] && c.COMPARE[theme].card;
    return `${id}.${k && c.CARDS && c.CARDS[k] ? k : 'home'}`;
  };
}

export async function create(ctx) {
  const { kit, MOBILE } = ctx;
  const group = new THREE.Group(); group.name = 'market';
  const detail = new THREE.Group(); detail.name = 'market-detail';
  group.userData.detail = detail;
  const cardOf = await loadCards();

  const S = buildStatic(ctx);
  S.staticMesh.castShadow = !MOBILE;
  S.lanterns.userData.hotspot = 'jishi';
  S.flags.userData.hotspot = 'jishi';
  group.add(S.staticMesh, S.mosaic, S.lanterns);
  await ctx.idle();

  const people = buildPeople(ctx, cardOf);
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const props = people.instGeos.length ? new THREE.Mesh(mergeGeometries([S.propsMesh.geometry, ...people.instGeos], false), S.propsMesh.material) : S.propsMesh;
  if (props !== S.propsMesh) { S.propsMesh.geometry.dispose(); people.instGeos.forEach((g) => g.dispose()); props.name = 'market-props'; props.receiveShadow = true; }
  group.add(...people.crowd.meshes, props);
  detail.add(S.flags, people.shuttle);
  group.add(detail);
  await ctx.idle();

  // steam over the Han steamer and the Hui noodle pot (desktop only)
  const steams = [];
  if (!MOBILE) for (const [x, y, z] of S.steamAt) { const s = kit.fx.steam({ count: 14, size: 0.45, rise: 1.1 }); s.points.position.set(x, y, z); detail.add(s.points); steams.push(s); }

  // ---------------------------------------------------------------- hotspot proxies (invisible: no draw call, still raycast)
  const ghost = new THREE.MeshBasicMaterial({ visible: false });
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const hotspots = [];
  const proxy = (name, geo, M) => { const m = new THREE.Mesh(geo, ghost); m.name = name; m.applyMatrix4(M); group.add(m); return m; };
  const viewFrom = (b, up = 0.55) => { const [x, z] = polar(b, 1); return [-x, up, -z]; };
  for (const { id, b } of LANES) {
    const p = proxy(`stall-${id}`, new THREE.BoxGeometry(4.5, 3.1, 3.1).translate(0, 1.55, 0.1), placeM(b + STALL_OFF, STALL_R, 0, 0, STALL_S));
    hotspots.push({ key: cardOf(id, 'food'), target: p, offset: v(0, 1.2, 0.6), radius: 3.4, view: viewFrom(b + STALL_OFF) });
  }
  const band = proxy('band', new THREE.BoxGeometry(10.8, 0.5, 3.0).translate(0, 0.25, 0), placeM(BAND.b, BAND.r));
  hotspots.push({ key: 'hezou', target: band, offset: v(0, 1.3, 0), radius: 6.5, view: viewFrom(BAND.b, 0.4) });
  TABLES.forEach((T, i) => {
    const p = proxy(`table-${i}`, new THREE.BoxGeometry(2.3, 0.9, 2.3).translate(0, 0.45, 0), placeM(T.b, TABLE_R, 0, Math.PI / 4));
    hotspots.push({ key: 'tongzhuo', target: p, offset: v(0, 0.9, 0), radius: 2.6, view: viewFrom(T.b, 0.7) });
  });
  const kidsP = proxy('kids', new THREE.CylinderGeometry(2.1, 2.1, 1.3, 10).translate(0, 0.65, 0), placeM(KIDS.b, KIDS.r));
  hotspots.push({ key: 'jianzi', target: kidsP, offset: v(0, 0.8, 0), radius: 2.8, view: viewFrom(KIDS.b, 0.6) });
  const bench = proxy('bench', new THREE.BoxGeometry(2.7, 0.5, 1.6).translate(0, 0.25, 0.35), placeM(ELDERS.b, ELDERS.r));
  hotspots.push({ key: 'jishi', target: bench, offset: v(0, 1.0, 0.3), radius: 3, view: viewFrom(ELDERS.b, 0.6) });
  const square = new THREE.Object3D(); square.name = 'market-square'; group.add(square);
  // the plaza centre itself is tappable for 集市 (a low invisible drum over the mosaic medallion): before, a centre tap fell through
  // the (non-pickable) floor onto the band platform / a stroller behind it. Low (0.6 m) so it never shadows the band or people.
  const centre = proxy('market-centre', new THREE.CylinderGeometry(4.5, 4.5, 0.6, 12).translate(0, 0.3, 0), new THREE.Matrix4());
  centre.userData.hotspot = 'jishi';
  hotspots.push({ key: 'jishi', target: square, offset: v(0, 0.4, 0), radius: 22, view: [0, 0.8, 1] });

  ctx.onTier((t) => people.setTier(t));

  return {
    group, hotspots, compareTargets: {},
    update(time, dt, night, view) {
      detail.visible = !view || view.lod === 0;
      people.update(time);
      for (const s of steams) s.update(time);
    },
    setCeremony(on, t) { people.setCeremony(!!on, t); },
    people, // debug / tests
    dispose() {
      people.crowd.dispose();
      group.traverse((o) => { if (o.geometry && !people.crowd.meshes.includes(o)) o.geometry.dispose(); });
      ghost.dispose();
    },
  };
}

export function createFar(ctx) {
  const group = new THREE.Group(); group.name = 'market-far-group';
  group.add(buildFar(ctx));
  return { group };
}
