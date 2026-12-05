// market/build.js — the static square: mosaic, six culture stalls, band platform, shared tables, elders' bench, lantern ring + flags.
// Everything static merges into ONE vertex-colour mesh (+ one painted-props mesh for foods/metal, one instanced lantern mesh,
// one instanced flag-strip mesh). Hotspots are invisible proxy boxes (material.visible = false → no draw call, still raycast).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE, REGION_ORDER, REGIONS } from '../../contracts.js';
import { polar, placeM, faceCentre, LANES } from './util.js';

const ACC = Object.fromEntries(REGION_ORDER.map((id) => [id, PALETTE[id].accent]));
export const STALL_R = 22;            // stall centres (front edge ≈ 20.7, back ≈ 23.3)
export const STALL_OFF = 20;
export const STALL_S = 1.15;         // stall scale          // stall bearing = lane bearing + this (clockwise side of its own lane)
export const POST_R = 25;
export const BAND = { b: 356, r: 16.0, r0: 14.6, r1: 17.4, half: 19, y: 0.3, step: 6 };
export const TABLES = [{ b: 186, food: ['naan', 'milktea', 'youxiang', 'saqima', 'tanghulu'] }, { b: 126, food: ['saqima', 'milktea', 'naan', 'tsampa'] }, { b: 246, food: ['youxiang', 'tsampa', 'milktea', 'naan'] }];
export const TABLE_R = 22;
export const ELDERS = { b: 306, r: 22.6 };
export const KIDS = { b: 66, r: 21.6, rr: 1.25 };

export function buildStatic(ctx) {
  const { kit } = ctx;
  const { G, TG, TM, Batch, paint, mergePainted } = kit.geo;
  const S = new Batch();            // static vertex-colour geometry
  const P = [];                     // painted (rgba) props → kit rig material
  const L = [];                     // lantern hooks (market-local)
  const steamAt = [];               // steam emitters (market-local)
  const v3 = new THREE.Vector3();
  const lo = !!ctx.MOBILE;
  const mk = (M) => ({
    lo,
    A: (geo, color) => S.add(geo, color, M),
    F: (geo) => P.push(geo.applyMatrix4(M)),
    Fp: (geo, color, metal = 0) => P.push(paint(geo, color, metal).applyMatrix4(M)),
    food: (key, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => P.push(kit.props.foodGeometry(key).applyMatrix4(TM(x, y, z, rx, ry, rz, s)).applyMatrix4(M)),
    lantern: (x, y, z) => { v3.set(x, y, z).applyMatrix4(M); L.push([v3.x, v3.y, v3.z]); },
    steam: (x, y, z) => { v3.set(x, y, z).applyMatrix4(M); steamAt.push([v3.x, v3.y, v3.z]); },
  });
  const I = new THREE.Matrix4();

  // ---------------------------------------------------------------- mosaic (stage stays empty: only flat stone rings)
  const MZ = new Batch();
  {
    const A = (geo, color) => MZ.add(geo, color);
    const ring = (r0, r1, col, y = 0.05, segs = 96, t0 = 0, tl = Math.PI * 2) => A(new THREE.RingGeometry(r0, r1, segs, 1, t0, tl).rotateX(-Math.PI / 2).translate(0, y, 0), col);
    ring(13.7, 14.25, '#d9ceb4');
    ring(14.25, 14.4, '#9c8a6a');
    // six-colour ring at r 11 (finale ring): each culture's 60° segment centred on its own lane bearing
    for (const { id, b } of LANES) ring(10.6, 11.4, ACC[id], 0.056, 24, ((60 - b) * Math.PI) / 180, Math.PI / 3);
    ring(10.45, 10.6, '#D9A441', 0.054); ring(11.4, 11.55, '#D9A441', 0.054);
    ring(7.3, 7.55, '#a8977a');
    ring(2.7, 3.05, '#d9ceb4');
    for (let k = 0; k < 12; k++) A(new THREE.CircleGeometry(2.7, 2, (k * Math.PI) / 6, Math.PI / 6).rotateX(-Math.PI / 2).translate(0, 0.05, 0), k % 2 ? '#c9b48c' : '#a8936c');
    A(new THREE.CircleGeometry(0.7, 16).rotateX(-Math.PI / 2).translate(0, 0.056, 0), '#D9A441');
    for (let k = 0; k < 24; k++) { // radial joints between the rings
      const a = (k / 24) * Math.PI * 2;
      for (const [r0, r1] of [[3.05, 7.3], [7.55, 10.45], [11.55, 13.7]]) A(TG(G.box(0.05, 0.004, r1 - r0), Math.sin(a) * (r0 + r1) / 2, 0.052, -Math.cos(a) * (r0 + r1) / 2, 0, -a, 0), '#a39373');
    }
  }

  // ---------------------------------------------------------------- band platform (north, between the Hui and Mongol lanes)
  {
    const { A } = mk(I);
    const sector = (r0, r1, half, depth, col, y) => {
      const t0 = ((90 - BAND.b - half) * Math.PI) / 180, t1 = ((90 - BAND.b + half) * Math.PI) / 180;
      const sh = new THREE.Shape();
      sh.absarc(0, 0, r1, t0, t1, false); sh.absarc(0, 0, r0, t1, t0, true);
      A(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, y, 0), col);
    };
    sector(BAND.r0, BAND.r1, BAND.half, BAND.y, '#6e4a2c', 0);
    sector(BAND.r0 + 0.25, BAND.r1 - 0.25, BAND.half - 1.5, 0.02, '#D9A441', BAND.y);
    sector(BAND.r0 + 0.4, BAND.r1 - 0.4, BAND.half - 2.2, 0.03, '#8e2a26', BAND.y);
    // Mongol musician's stool (index 1)
    const [sx, sz] = polar(BAND.b - 2.5 * BAND.step + BAND.step, BAND.r);
    A(TG(G.cyl(0.17, 0.19, 0.45, 8), sx, BAND.y + 0.225, sz), '#5a3825');
  }

  // ---------------------------------------------------------------- six stalls
  const stallM = {};
  for (const { id, b } of LANES) {
    const M = placeM(b + STALL_OFF, STALL_R, 0, 0, STALL_S);
    stallM[id] = M;
    const k = mk(M);
    STALL[id](k, G, TG, TM);
    // market clutter behind the stall: crates and grain sacks
    if (!lo) for (const [x, z, r] of [[-2.3, -1.2, 0.2], [2.35, -0.9, -0.3]]) { k.A(TG(G.box(0.5, 0.36, 0.4), x, 0.18, z, 0, r, 0), '#8a6a42'); k.A(TG(G.box(0.42, 0.3, 0.34), x + 0.05, 0.51, z, 0, r + 0.3, 0), '#9a7a4e'); }
    if (!lo) for (const [x, z] of [[-1.6, -1.65], [1.2, -1.7]]) k.A(TG(G.sph(0.24, 7), x, 0.26, z, 0, x, 0, 1, 1.2, 0.85), '#c8b48a');
  }

  // ---------------------------------------------------------------- shared tables, elders' bench
  for (const T of TABLES) {
    const M = placeM(T.b, TABLE_R, 0, Math.PI / 4);
    const { A, food, Fp } = mk(M);
    A(TG(G.box(1.1, 0.05, 1.1), 0, 0.74, 0), '#7a4a2a');
    for (const [x, z] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) A(TG(G.box(0.06, 0.72, 0.06), x, 0.36, z), '#5a3218');
    for (const [x, z] of [[0, 0.88], [0, -0.88], [0.88, 0], [-0.88, 0]]) A(TG(G.cyl(0.17, 0.19, 0.45, 8), x, 0.225, z), '#8a5a32');
    const spots = [[-0.25, 0.22], [0.25, -0.22], [0.25, 0.22], [-0.25, -0.22], [0, 0]];
    T.food.slice(0, lo ? 2 : 9).forEach((k, i) => {
      const [x, z] = spots[i];
      if (k === 'naan' || k === 'youxiang' || k === 'saqima') Fp(TG(G.cyl(0.15, 0.13, 0.015, 12), x, 0.775, z), '#f1ece0');
      if (k === 'tanghulu') food(k, x, 0.79, z, 0, 0.5, Math.PI / 2);
      else food(k, x, k === 'milktea' ? 0.8 : 0.79, z, 0, i);
    });
  }
  {
    const M = placeM(ELDERS.b, ELDERS.r);
    const { A, food, Fp } = mk(M);
    A(TG(G.box(2.5, 0.07, 0.45), 0, 0.44, 0), '#7a4a2a');
    for (const x of [-1.1, 0, 1.1]) A(TG(G.box(0.08, 0.42, 0.38), x, 0.21, 0), '#5a3218');
    A(TG(G.box(0.9, 0.05, 0.5), 0, 0.4, 0.75), '#7a4a2a');
    for (const x of [-0.35, 0.35]) A(TG(G.box(0.06, 0.38, 0.4), x, 0.19, 0.75), '#5a3218');
    food('milktea', -0.2, 0.455, 0.7); food('milktea', 0.15, 0.455, 0.8);
    Fp(TG(G.lathe([[0, 0], [0.08, 0.01], [0.1, 0.08], [0.07, 0.15], [0.02, 0.17], [0, 0.18]], 10), 0.3, 0.425, 0.65), '#b0703a', 0.8);
  }

  // ---------------------------------------------------------------- lantern ring (posts at r 25, never in a lane) + six-colour flag strings
  const posts = [];
  for (const { b } of LANES) for (const o of [15, 30, 45]) posts.push(b + o);
  const flagAnchors = [], flagCols = [];
  {
    const { A } = mk(I);
    const ACCS = REGION_ORDER.map((id) => ACC[id]);
    const hook = (bd) => { const [x, z] = polar(bd, POST_R - 0.55); return [x, 2.98, z]; };
    posts.forEach((bd, i) => {
      const [x, z] = polar(bd, POST_R), ry = faceCentre(x, z);
      A(TG(G.box(0.15, 3.3, 0.15), x, 1.65, z, 0, ry, 0), '#5a3825');
      A(TG(G.box(0.24, 0.12, 0.24), x, 3.33, z, 0, ry, 0), '#3a2414');
      A(TG(G.box(0.26, 0.3, 0.26), x, 0.15, z, 0, ry, 0), '#a89a80');
      const [hx, , hz] = hook(bd);
      A(TG(G.box(0.07, 0.07, 0.66), (x + hx) / 2, 3.06, (z + hz) / 2, 0, ry, 0), '#3a2414');
      L.push(hook(bd));
      // string to the next post of the same sector
      if (i % 3 !== 2) {
        const [x2, z2] = polar(posts[i + 1], POST_R);
        const a = [x, 3.18, z], c = [x2, 3.18, z2];
        const pts = kit.fx.ropeAnchors(a, c, 9, 0.45);
        const chain = [a, ...pts.map((p) => [p.x, p.y + 0.01, p.z]), c];
        for (let k = 0; k < chain.length - 1; k++) A(G.rod(chain[k], chain[k + 1], 0.008, 0.008, 3), '#4a3a28');
        pts.forEach((p, k) => { flagAnchors.push(p); flagCols.push(ACCS[(k + Math.floor(i / 3)) % 6]); });
      }
    });
  }

  // ---------------------------------------------------------------- meshes
  const staticMesh = S.mesh(kit.mat.vc(0.82), true, true);
  // mosaic: own mesh + polygon offset so it always wins over core's (also offset) paving disc at grazing angles
  const mosaic = MZ.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }), false, true);
  mosaic.name = 'market-mosaic'; mosaic.raycast = () => {};
  staticMesh.name = 'market-static';
  staticMesh.raycast = () => {}; // taps resolve through proxies / crowd / lanterns (the floor stays "empty ground" → shimmer)
  const propsMesh = new THREE.Mesh(mergeGeometries(P, false), kit.mat.rig());
  P.forEach((g) => g.dispose());
  propsMesh.name = 'market-props'; propsMesh.castShadow = false; propsMesh.receiveShadow = true;
  const lgeo = lo ? lowLantern(kit) : kit.props.lantern('red-round');
  const lanterns = kit.geo.instanced(lgeo, kit.props.lanternMat(), L.map(([x, y, z]) => ({ x, y, z, s: 0.9 })), { receiveShadow: false });
  lanterns.name = 'market-lanterns';
  const flags = kit.fx.clothStrips({ anchors: flagAnchors, colors: flagCols, width: 0.22, length: 0.42, seed: 7 });
  flags.mesh.name = 'market-flags';
  return { staticMesh, mosaic, propsMesh, lanterns, flags: flags.mesh, steamAt, stallM };
}

// phones: ~90-tri lantern with the kit lantern's aGlow attribute (kit lantern ≈ 640 tris)
function lowLantern(kit) {
  const { G, TG, paint } = kit.geo;
  const parts = [[TG(G.sph(0.25, 7), 0, -0.25, 0, 0, 0, 0, 1, 0.85, 1), '#c8272d', 1], [TG(G.cyl(0.09, 0.09, 0.05, 6), 0, -0.04, 0), '#D9A441', 0],
    [TG(G.cyl(0.09, 0.09, 0.05, 6), 0, -0.46, 0), '#D9A441', 0], [G.rod([0, -0.49, 0], [0, -0.72, 0], 0.03, 0.01, 4), '#c8272d', 0]];
  return mergeGeometries(parts.map(([g, c, glow]) => { const p = paint(g, c); p.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count).fill(glow), 1)); return p; }), false);
}

// ---------------------------------------------------------------- stall builders (stall-local: x across, +z = front towards the centre)
const posts4 = (A, G, TG, w, d, h, col, r = 0.065) => { for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d]]) A(TG(G.cyl(r, r * 1.15, h, 6), x, h / 2, z), col); };
const awning = (A, G, TG, cols, y0, y1, z0, z1, w = 4.3, n = 9) => { // sloped striped awning from back (z0, y0) to front (z1, y1)
  const len = Math.hypot(z1 - z0, y0 - y1), ang = Math.atan2(y0 - y1, z1 - z0), sw = w / n;
  for (let i = 0; i < n; i++) A(TG(G.box(sw, 0.035, len), -w / 2 + sw * (i + 0.5), (y0 + y1) / 2, (z0 + z1) / 2, ang, 0, 0), cols[i % cols.length]);
};
const STALL = {
  weiwuer({ A, food, lo }, G, TG) {
    posts4(A, G, TG, 1.95, 1.1, 2.6, '#1F8A8A', 0.07);
    for (const [x, z] of [[-1.95, -1.1], [1.95, -1.1], [-1.95, 1.1], [1.95, 1.1]]) { A(TG(G.box(0.2, 0.1, 0.2), x, 2.2, z), '#D9A441'); A(TG(G.box(0.18, 0.08, 0.18), x, 0.9, z), '#D9A441'); }
    A(TG(G.box(3.7, 0.86, 0.62), 0, 0.43, 0.82), '#8a5a32');
    for (const x of [-1.2, 0, 1.2]) { A(TG(G.box(1.0, 0.5, 0.02), x, 0.45, 1.14), '#D9A441'); A(TG(G.box(0.9, 0.42, 0.025), x, 0.45, 1.145), '#B3122E'); }
    A(TG(G.box(3.7, 0.05, 0.5), 0, 1.15, -0.95), '#7a4a2a');
    for (const x of [-1.6, 1.6]) A(TG(G.box(0.05, 1.15, 0.5), x, 0.575, -0.95), '#6a3a1e');
    awning(A, G, TG, ['#B3122E', '#f2ead8', '#1F8A8A', '#f2ead8'], 2.7, 2.2, -1.35, 1.8);
    for (let i = 0; i < 9; i++) A(TG(G.cone(0.21, 0.24, 3), -2.15 + 0.478 * (i + 0.5), 2.06, 1.82, Math.PI, Math.PI / 6, 0, 1, 1, 0.12), i % 2 ? '#1F8A8A' : '#B3122E');
    // naan: a stack on the counter + three standing on the back shelf
    for (let i = 0; i < (lo ? 4 : 7); i++) food('naan', -1.05, 0.88 + i * 0.03, 0.82, 0, i * 0.7, 0.03 * ((i % 3) - 1), 1.1);
    for (let i = 0; i < (lo ? 1 : 3); i++) food('naan', -1.0 + i * 0.32, 1.33, -1.05, Math.PI / 2 - 0.2, 0, 0, 1.05);
    // dried fruit trays: raisins (green, dark), apricots, walnuts
    [['#8f9a3e', 0.05], ['#4a1f2e', 0.55], ['#d98a3a', 1.05], ['#8a6a42', 1.5]].forEach(([c, x], i) => {
      A(TG(G.box(0.42, 0.05, 0.42), x, 0.885, 0.82 + (i % 2) * 0.02), '#6a3a1e');
      A(TG(G.sph(0.19, 9), x, 0.92, 0.82, 0, 0, 0, 1, 0.32, 1), c);
    });
    for (let i = 0; i < (lo ? 3 : 6); i++) A(TG(G.sph(0.06, lo ? 5 : 7), 0.6 + (i % 3) * 0.13, 1.23 + Math.floor(i / 3) * 0.08, -0.95 + (i % 2) * 0.05), '#a8202a'); // pomegranates
    // trade goods: folded bolts of 艾德莱斯 atlas silk on the shelf
    ['#C8102E', '#E8B90C', '#1B7F5B'].forEach((c, i) => { A(TG(G.box(0.4, 0.085, 0.4), 1.3, 1.22 + i * 0.09, -0.95, 0, i * 0.08, 0), c); A(TG(G.box(0.41, 0.02, 0.41), 1.3, 1.22 + i * 0.09, -0.95, 0, i * 0.08, 0), i === 1 ? '#C8102E' : '#f2ead8'); });
  },
  menggu({ A, Fp, food, lo }, G, TG) {
    posts4(A, G, TG, 2.0, 1.15, 2.5, '#5a3218', 0.06);
    A(TG(G.box(4.3, 0.1, 2.75), 0, 2.55, 0), '#efe6d3');
    for (const z of [-1.4, 1.4]) { A(TG(G.box(4.36, 0.26, 0.04), 0, 2.45, z), '#1F4E8C'); A(TG(G.box(4.36, 0.03, 0.045), 0, 2.4, z), '#D9A441'); }
    for (const x of [-2.16, 2.16]) A(TG(G.box(0.04, 0.26, 2.84), x, 2.45, 0), '#1F4E8C');
    for (let i = 0; i < 10; i++) A(TG(G.cyl(0.13, 0.13, 0.03, 8, false), -1.95 + i * 0.433, 2.3, 1.42, Math.PI / 2, 0, 0, 1, 1, 1), i % 2 ? '#B8332B' : '#1F4E8C');
    A(TG(G.box(3.7, 0.86, 0.62), 0, 0.43, 0.82), '#efe6d3');
    A(TG(G.box(3.72, 0.1, 0.64), 0, 0.06, 0.82), '#B8332B');
    A(TG(G.box(3.72, 0.12, 0.64), 0, 0.62, 0.82), '#1F4E8C');
    for (const y of [0.55, 0.69]) A(TG(G.box(3.73, 0.02, 0.645), 0, y, 0.82), '#D9A441');
    for (let i = 0; i < 9; i++) A(TG(G.box(0.12, 0.12, 0.02), -1.6 + i * 0.4, 0.32, 1.14, 0, 0, Math.PI / 4), '#1F4E8C');
    // brass milk-tea kettle + bowls of milk tea
    Fp(TG(G.lathe([[0, 0], [0.13, 0.01], [0.16, 0.1], [0.13, 0.22], [0.07, 0.27], [0.075, 0.3], [0, 0.31]], 12), -1.15, 0.86, 0.82), '#b8862e', 0.85);
    Fp(G.rod([-1.03, 0.98, 0.82], [-0.9, 1.15, 0.86], 0.022, 0.012, 5), '#b8862e', 0.85);
    Fp(TG(G.torus(0.12, 0.012, 4, 10, Math.PI), -1.15, 1.17, 0.82, 0, Math.PI / 2, 0), '#8a6420', 0.8);
    for (let i = 0; i < (lo ? 2 : 4); i++) food('milktea', -0.6 + i * 0.22, 0.89, 0.92 - (i % 2) * 0.12);
    // dairy: 奶豆腐 cubes on a board, 奶皮子 discs
    A(TG(G.box(0.72, 0.04, 0.36), 0.55, 0.88, 0.82), '#8a5a32');
    for (let i = 0; i < 8; i++) A(TG(G.box(0.08, 0.06, 0.08), 0.3 + (i % 4) * 0.16, 0.93, 0.74 + Math.floor(i / 4) * 0.16), '#f6f1e2');
    for (let i = 0; i < 4; i++) A(TG(G.cyl(0.11, 0.11, 0.018, 12), 1.35, 0.885 + i * 0.02, 0.82), i % 2 ? '#f0deb0' : '#ead2a0');
    A(TG(G.box(3.6, 0.05, 0.45), 0, 1.0, -1.0), '#7a4a2a');
    for (let i = 0; i < 3; i++) A(TG(G.cyl(0.14, 0.14, 0.7, lo ? 6 : 10), -0.9 + i * 0.32, 1.17, -1.0, 0, 0, Math.PI / 2, 1, 1, 1), i % 2 ? '#d8cdb4' : '#efe6d3'); // rolled felt
  },
  han({ A, food, lantern, steam, lo }, G, TG) {
    posts4(A, G, TG, 2.0, 1.1, 2.45, '#5A3825', 0.075);
    for (const s of [-1, 1]) A(TG(G.box(4.7, 0.09, 1.78), 0, 2.72, s * 0.8, s * 0.42, 0, 0), '#3B3E44');
    A(TG(G.box(4.8, 0.14, 0.16), 0, 3.07, 0), '#2a2c30');
    for (const x of [-2.4, 2.4]) A(TG(G.box(0.18, 0.12, 0.16), x, 3.13, 0, 0, 0, x > 0 ? 0.5 : -0.5), '#2a2c30');
    for (const z of [-1.1, 1.1]) A(TG(G.box(4.1, 0.14, 0.1), 0, 2.38, z), '#7a2a20');
    A(TG(G.box(3.7, 0.88, 0.62), 0, 0.44, 0.82), '#7a4a2a');
    A(TG(G.box(3.72, 0.22, 0.03), 0, 0.68, 1.14), '#C8272D');
    A(TG(G.box(3.72, 0.03, 0.035), 0, 0.56, 1.145), '#D9A441');
    lantern(-1.95, 2.33, 1.16); lantern(1.95, 2.33, 1.16);
    // 糖葫芦 rack: straw bundle on a pole bristling with skewers
    A(G.rod([1.55, 0, 1.35], [1.55, 1.75, 1.35], 0.035, 0.03, 6), '#8a6a42');
    A(TG(G.cyl(0.12, 0.15, 0.6, 9), 1.55, 1.55, 1.35), '#d9b77a');
    const nt = lo ? 5 : 14;
    for (let i = 0; i < nt; i++) {
      const a = (i / nt) * Math.PI * 2 + (i % 2) * 0.2, y = 1.35 + (i % 3) * 0.16;
      food('tanghulu', 1.55 + Math.cos(a) * 0.2, y + 0.06, 1.35 + Math.sin(a) * 0.2, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
    // bamboo steamer stack with 饺子 on the open top tier (no filling shown)
    for (let i = 0; i < 3; i++) { A(TG(G.cyl(0.23, 0.23, 0.1, 14), -0.95, 0.93 + i * 0.105, 0.82), '#c8a874'); A(TG(G.cyl(0.235, 0.235, 0.02, 14), -0.95, 0.88 + i * 0.105 + 0.005, 0.82), '#9a7a4a'); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; A(TG(G.sph(0.045, 7), -0.95 + Math.cos(a) * 0.12, 1.2, 0.82 + Math.sin(a) * 0.12, 0, a, 0, 1.5, 0.6, 0.85), '#f4efe4'); }
    A(TG(G.cyl(0.235, 0.235, 0.05, 14), -0.6, 1.12, 0.95, 0.9, 0, 0.3), '#c8a874');
    steam(-0.95, 1.25, 0.82);
    for (let i = 0; i < 5; i++) A(TG(G.lathe([[0, 0], [0.06, 0.005], [0.08, 0.06], [0.075, 0.065]], 10), 0.0 + i * 0.18, 0.88, 0.8), '#f1ece0'); // empty bowls
    A(TG(G.box(3.6, 0.05, 0.45), 0, 1.05, -1.0), '#6a3a1e');
    // trade goods on the back shelf: rolled silk bolts and paper-wrapped tea cakes
    ['#a8231d', '#2f6b4f', '#D9A441'].forEach((c, i) => A(TG(G.cyl(0.085, 0.085, 0.44, lo ? 6 : 8), -1.35 + i * 0.2, 1.165, -1.0, Math.PI / 2, 0, 0), c));
    for (let i = 0; i < 8; i++) A(TG(G.cyl(0.1, 0.1, 0.032, 10), 0.75 + Math.floor(i / 4) * 0.26, 1.092 + (i % 4) * 0.034, -1.0), i % 4 === 3 ? '#c8272d' : '#efe3c8');
  },
  hui({ A, Fp, food, steam, lo }, G, TG) {
    posts4(A, G, TG, 1.95, 1.1, 2.55, '#1F7A4D', 0.06);
    awning(A, G, TG, ['#1F7A4D'], 2.7, 2.25, -1.35, 1.75, 4.3, 3);
    A(TG(G.box(4.32, 0.2, 0.04), 0, 2.13, 1.76), '#F5F3EE'); A(TG(G.box(4.32, 0.04, 0.045), 0, 2.06, 1.765), '#D9A441');
    A(TG(G.box(3.7, 0.92, 0.66), 0, 0.46, 0.8), '#F5F3EE');
    A(TG(G.box(3.74, 0.05, 0.7), 0, 0.94, 0.8), '#d9d5cc');
    for (const y of [0.1, 0.84]) A(TG(G.box(3.72, 0.08, 0.68), 0, y, 0.8), '#1F7A4D');
    for (const x of [-1.2, 0, 1.2]) A(TG(G.box(0.55, 0.38, 0.02), x, 0.47, 1.135, 0, 0, 0), '#e5e0d4');
    // stove + noodle pot (steam) at the back
    A(TG(G.box(0.7, 0.8, 0.6), -1.3, 0.4, -0.65), '#5a5a58');
    Fp(TG(G.cyl(0.3, 0.27, 0.36, 14), -1.3, 0.98, -0.65), '#9a9a98', 0.9);
    A(TG(G.cyl(0.28, 0.28, 0.01, 14), -1.3, 1.14, -0.65), '#c8a060');
    steam(-1.3, 1.2, -0.65);
    // bowls of beef noodles: clear broth, white noodles, red chili oil, green herbs
    for (let i = 0; i < 4; i++) {
      const x = -0.55 + i * 0.34, z = 0.78 + (i % 2) * 0.12;
      A(TG(G.lathe([[0, 0], [0.06, 0.005], [0.1, 0.07], [0.105, 0.085], [0.095, 0.085]], 12), x, 0.965, z), '#f4f1ea');
      A(TG(G.cyl(0.093, 0.093, 0.01, 12), x, 1.04, z), '#d8b070');
      A(TG(G.cyl(0.06, 0.07, 0.012, 10), x, 1.047, z), '#f2e6c8');
      for (let k = 0; k < 3; k++) A(TG(G.cyl(0.022, 0.022, 0.006, 6), x + Math.cos(k * 2.1) * 0.05, 1.05, z + Math.sin(k * 2.1) * 0.05), k === 2 ? '#4a8a3a' : '#c0392b');
    }
    // 油香 on a plate
    A(TG(G.cyl(0.2, 0.17, 0.02, 14), 1.05, 0.975, 0.8), '#f1ece0');
    for (let i = 0; i < (lo ? 2 : 4); i++) food('youxiang', 1.05 + (i % 2) * 0.03, 1.0 + i * 0.018, 0.8, 0, i, 0.04);
    for (let i = 0; i < 6; i++) A(TG(G.cyl(0.1, 0.06, 0.07, 10), 0.4 + Math.floor(i / 3) * 0.3, 1.0 + (i % 3) * 0.06, -0.95), '#f4f1ea'); // stacked bowls
    A(TG(G.box(2.2, 0.05, 0.45), 0.6, 0.93, -0.95), '#d9d5cc');
    for (const x of [-0.45, 1.65]) A(TG(G.box(0.05, 0.93, 0.45), x, 0.465, -0.95), '#1F7A4D');
    // spices on the shelf: chili, cumin, Sichuan pepper (花椒) heaped in shallow trays
    ['#b0302a', '#c88a2a', '#6a3226'].forEach((c, i) => { const x = 1.0 + i * 0.25; A(TG(G.cyl(0.11, 0.1, 0.03, 10), x, 0.97, -0.95), '#8a5a32'); A(TG(G.cone(0.095, 0.09, 8), x, 1.03, -0.95), c); });
  },
  zang({ A, Fp, food }, G, TG) {
    // tent-cloth ridge roof
    const half = 1.55, ry = 2.85, ey = 2.0, len = Math.hypot(half, ry - ey), ang = Math.atan2(ry - ey, half);
    for (const s of [-1, 1]) {
      A(TG(G.box(4.5, 0.03, len), 0, (ry + ey) / 2, s * half / 2, s * ang, 0, 0), '#F3EFE6');
      A(TG(G.box(4.52, 0.32, 0.03), 0, ey - 0.12, s * (half + 0.02)), '#1E3A6E');
      A(TG(G.box(4.52, 0.07, 0.035), 0, ey - 0.06, s * (half + 0.025)), '#7A1F2B');
      for (let i = 0; i < 11; i++) A(TG(G.box(0.09, 0.09, 0.04), -2.0 + i * 0.4, ey - 0.2, s * (half + 0.03), 0, 0, Math.PI / 4), '#E8A33D');
    }
    for (const x of [-2.25, 2.25]) {
      A(TG(G.cyl(0.05, 0.06, ry, 6), x, ry / 2, 0), '#4a3020');
      for (const z of [-half, half]) A(TG(G.cyl(0.04, 0.05, ey, 6), x, ey / 2, z), '#4a3020');
      for (const r of [Math.PI / 2, -Math.PI / 2]) A(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-half, ey), new THREE.Vector2(half, ey), new THREE.Vector2(0, ry)])).rotateY(r).translate(x, 0, 0), '#ebe5d8');
    }
    A(TG(G.box(3.5, 0.8, 0.6), 0, 0.4, 0.8), '#7a5232');
    A(TG(G.box(3.2, 0.6, 0.02), 0, 0.42, 1.11), '#7A1F2B');
    for (const y of [0.17, 0.67]) A(TG(G.box(3.2, 0.05, 0.025), 0, y, 1.115), '#E8A33D');
    A(TG(G.box(3.0, 0.05, 0.025), 0, 0.42, 1.115), '#2FA4B5');
    // tsampa in wooden bowls, leather bags
    for (let i = 0; i < 3; i++) {
      const x = -1.2 + i * 0.36;
      A(TG(G.lathe([[0, 0], [0.07, 0.005], [0.11, 0.06], [0.115, 0.08], [0.105, 0.08]], 10), x, 0.8, 0.85), '#8a5a32');
      A(TG(G.sph(0.09, 8), x, 0.86, 0.85, 0, 0, 0, 1, 0.55, 1), '#C9A97A');
    }
    for (let i = 0; i < 2; i++) { A(TG(G.sph(0.17, 8), 0.5 + i * 0.4, 0.93, 0.78, 0, i, 0, 1, 0.8, 0.85), '#6a4a2a'); A(TG(G.cyl(0.04, 0.06, 0.08, 6), 0.5 + i * 0.4, 1.08, 0.78), '#5a3a1e'); }
    food('tsampa', 1.3, 0.86, 0.85);
    // 茶砖 brick tea (for butter tea; traded on the 茶马古道), stacked and tied with bamboo strips
    for (let i = 0; i < 4; i++) { const x = 0.0 + (i % 2) * 0.05, y = 0.84 + i * 0.075; A(TG(G.box(0.26, 0.07, 0.16), x, y, 0.88, 0, (i % 2) * 0.12, 0), '#4a2e1a'); A(TG(G.box(0.03, 0.072, 0.165), x, y, 0.88, 0, (i % 2) * 0.12, 0), '#c8a874'); }
    Fp(TG(G.lathe([[0, 0], [0.09, 0.01], [0.12, 0.1], [0.09, 0.2], [0.05, 0.23], [0.06, 0.26], [0, 0.27]], 12), 1.3, 0.8, 0.6), '#b0703a', 0.85);
    // butter-tea churn (wooden cylinder, brass bands, plunger)
    A(TG(G.cyl(0.1, 0.11, 0.95, 10), -1.95, 0.475, 1.05), '#9a6a3a');
    for (const y of [0.12, 0.47, 0.82]) Fp(TG(G.torus(0.108, 0.012, 4, 12), -1.95, y, 1.05, Math.PI / 2, 0, 0), '#c9a227', 0.9);
    A(G.rod([-1.95, 0.9, 1.05], [-1.95, 1.35, 1.05], 0.015, 0.015, 5), '#6a4a2a');
    A(TG(G.cyl(0.035, 0.035, 0.03, 6), -1.95, 1.36, 1.05), '#4a3020');
  },
  man({ A, food, lo }, G, TG) {
    posts4(A, G, TG, 2.0, 1.1, 2.45, '#6a3a22', 0.07);
    for (const s of [-1, 1]) A(TG(G.box(4.7, 0.2, 1.8), 0, 2.72, s * 0.8, s * 0.42, 0, 0), '#C9A15A');
    for (const s of [-1, 1]) A(TG(G.box(4.72, 0.05, 0.08), 0, 2.4, s * 1.62, s * 0.42, 0, 0), '#a88040');
    A(TG(G.box(4.8, 0.2, 0.24), 0, 3.08, 0), '#a88040');
    // red lattice side panels over paper
    for (const sx of [-2.02, 2.02]) {
      A(TG(G.box(0.03, 1.2, 1.3), sx, 1.75, -0.45), '#f1e6cf');
      for (let i = 0; i <= 5; i++) A(TG(G.box(0.05, 1.24, 0.03), sx, 1.75, -1.1 + i * 0.26), '#9E2B25');
      for (let i = 0; i <= 4; i++) A(TG(G.box(0.05, 0.03, 1.34), sx, 1.15 + i * 0.3, -0.45), '#9E2B25');
    }
    A(TG(G.box(3.7, 0.88, 0.62), 0, 0.44, 0.82), '#7a4a2a');
    for (let i = 0; i < 7; i++) A(TG(G.box(0.03, 0.6, 0.02), -1.5 + i * 0.5, 0.44, 1.14), '#9E2B25');
    A(TG(G.box(3.6, 0.03, 0.02), 0, 0.44, 1.14), '#9E2B25');
    // 萨其马 on a board, 粘豆包 in a bamboo steamer tray
    A(TG(G.box(0.7, 0.04, 0.42), -0.8, 0.9, 0.82), '#8a5a32');
    for (let i = 0; i < (lo ? 3 : 6); i++) food('saqima', -1.02 + (i % 3) * 0.22, 0.96, 0.72 + Math.floor(i / 3) * 0.2, 0, 0.1 * i);
    A(TG(G.cyl(0.27, 0.27, 0.08, 14), 0.55, 0.92, 0.82), '#c8a874');
    for (let i = 0; i < 8; i++) { const a = (i / 7) * Math.PI * 2, r = i === 7 ? 0 : 0.15; A(TG(G.sph(0.055, 8), 0.55 + Math.cos(a) * r, 0.99, 0.82 + Math.sin(a) * r, 0, 0, 0, 1, 0.72, 1), '#e2b64a'); }
    A(TG(G.box(3.6, 0.05, 0.45), 0, 1.0, -1.0), '#6a3a1e');
    for (let i = 0; i < 3; i++) A(TG(G.cyl(0.22, 0.22, 0.07, 12), -1.0 + i * 0.5, 1.06, -1.0), '#c8a874');
  },
};

// ---------------------------------------------------------------- far proxy (≤ 1 call, ~1k tris): stall roofs, lantern posts, plaza rim
export function buildFar(ctx) {
  const { G, TG, Batch } = ctx.kit.geo;
  const S = new Batch();
  const ROOF = { weiwuer: '#B3122E', menggu: '#efe6d3', han: '#3B3E44', hui: '#1F7A4D', zang: '#F3EFE6', man: '#C9A15A' };
  for (const { id, b } of LANES) {
    const M = placeM(b + STALL_OFF, STALL_R, 0, 0, STALL_S);
    S.add(TG(G.box(4.3, 0.5, 2.8), 0, 2.6, 0), ROOF[id], M);
    S.add(TG(G.box(3.7, 0.9, 0.6), 0, 0.45, 0.82), '#7a4a2a', M);
  }
  for (const { b } of LANES) for (const o of [15, 30, 45]) { const [x, z] = polar(b + o, POST_R); S.add(TG(G.box(0.3, 3.3, 0.3), x, 1.65, z), '#5a3825'); }
  S.add(new THREE.RingGeometry(23.6, 24.4, 48).rotateX(-Math.PI / 2).translate(0, 0.05, 0), '#d9ceb4');
  S.add(new THREE.RingGeometry(10.5, 11.5, 48).rotateX(-Math.PI / 2).translate(0, 0.05, 0), '#D9A441');
  const m = S.mesh(ctx.kit.mat.vc(0.85), false, false);
  m.name = 'market-far';
  return m;
}
export { REGIONS };
