// region-menggu far proxy: white gers, the ovoo cairn on its hill, the race-track tint — ONE vertex-colour mesh (1 draw call).
import * as THREE from 'three';
import { setCtx } from './local.js';
import { mergePainted, G, T } from './props.js';

const GERS = [[0, 0, 1.25], [62, -36, 1], [28, -71, 1], [-71, 22, 1], [70, -10, 1], [-47, 58, 1]];
const trackR = (a) => 44 + 5 * Math.sin(2 * a + 0.7) + 3 * Math.sin(3 * a + 2);

export function createFar(ctx) {
  setCtx(ctx);
  const parts = [];
  for (const [x, z, s] of GERS) {
    const y = ctx.hl(x, z) - 0.1;
    parts.push([T(G.cyl(4, 4, 1.7, 14, true), x, y + 0.85, z, 0, 0, 0, s), '#efe7d6'],
      [T(G.cyl(0.8, 4.3, 1.45, 14, true), x, y + 2.4, z, 0, 0, 0, s), '#f4eee2'],
      [T(G.cyl(0.8, 0.8, 0.14, 8), x, y + 3.15, z, 0, 0, 0, s), '#b8452b']);
  }
  const ox = -10, oz = -64, oy = ctx.hl(ox, oz) - 0.2;
  parts.push([T(G.cone(2.6, 2.6, 9), ox, oy + 1.2, oz), '#8d877c'], [T(G.cyl(0.08, 0.1, 5, 4), ox, oy + 4.6, oz), '#2f6fc4']);
  // track tint: a flat ribbon 3 m wide, hugging the ground
  const P = [], I = [], N = 72;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, r = trackR(a);
    for (const d of [-1.5, 1.5]) { const x = Math.cos(a) * (r + d), z = Math.sin(a) * (r + d); P.push(x, ctx.hl(x, z) + 0.12, z); }
    const k = i * 2, n = ((i + 1) % N) * 2;
    I.push(k, n, k + 1, k + 1, n, n + 1);
  }
  const ring = new THREE.BufferGeometry(); ring.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ring.setIndex(I); ring.computeVertexNormals();
  parts.push([ring, '#8a7650']);
  const mesh = new THREE.Mesh(mergePainted(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'menggu-far';
  const group = new THREE.Group(); group.add(mesh);
  return { group };
}
