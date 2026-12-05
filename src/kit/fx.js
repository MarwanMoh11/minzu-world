// kit/fx.js — small effects, each one draw call, all driven by update(time).
//   smoke({count=40, color='#d8d2c8', rise=6, spread=1.2, size=1.6, life=6, opacity=0.35, wind=[0.6, 0.2]}) → { points, update(time) }
//        stateless GPU particles from the object's origin (put `points` where the chimney is). steam(o) = small fast white preset.
//   sparkle(parent, {max=400}) → { points, burst(pos: Vector3 (parent-local), color, n=40, speed=2.5), update(time) }  pooled, additive
//   halo(color='#ffb35c', size=1.2) → Sprite (additive soft glow; brightens with U.night) for lanterns / windows
//   clothStrips({anchors:[{x,y,z,ry?}|[x,y,z]], colors:[hex], length=0.5, width=0.25, amp=1}) → { mesh, update(time) }
//        instanced hanging strips (prayer flags, khata, banners) fluttering in U.time/U.wind; one InstancedMesh
//   ropeAnchors(a:[x,y,z], b:[x,y,z], n, sag=0.4) → anchors along a sagging rope (for clothStrips)
//   glowTex() → shared soft round sprite texture
import * as THREE from 'three';
import { canvasTex, rnd } from './geo.js';
import { U } from './mat.js';

let _glow = null;
export const glowTex = () => _glow || (_glow = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));

export function smoke(o = {}) {
  const n = o.count ?? 40, R = rnd(o.seed ?? 5), seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { seed[i * 4] = i / n; seed[i * 4 + 1] = R(); seed[i * 4 + 2] = R(); seed[i * 4 + 3] = R(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const uniforms = { uTime: { value: 0 }, uColor: { value: new THREE.Color(o.color || '#d8d2c8') }, uRise: { value: o.rise ?? 6 }, uSpread: { value: o.spread ?? 1.2 },
    uSize: { value: o.size ?? 1.6 }, uLife: { value: o.life ?? 6 }, uOp: { value: o.opacity ?? 0.35 }, uWindV: { value: new THREE.Vector2(...(o.wind || [0.6, 0.2])) },
    uNight: U.night, uMap: { value: glowTex() }, uPR: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fog: false,
    vertexShader: /* glsl */`attribute vec4 aSeed; uniform float uTime, uRise, uSpread, uSize, uLife, uPR; uniform vec2 uWindV; varying float vA;
      void main(){ float age = fract(uTime / uLife + aSeed.x);
        vec3 p = vec3((aSeed.y - 0.5) * 0.3, 0.0, (aSeed.z - 0.5) * 0.3);
        p.y += uRise * age; p.xz += uWindV * age * age * uRise * 0.5 + (vec2(aSeed.y, aSeed.z) - 0.5) * uSpread * age * 2.0;
        p.x += sin(uTime * 0.7 + aSeed.w * 6.28) * 0.3 * age;
        vA = smoothstep(0.0, 0.12, age) * (1.0 - age);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.4 + age * 1.6) * uPR * 300.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uOp, uNight; uniform sampler2D uMap; varying float vA;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA * uOp; if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * mix(1.0, 0.35, uNight), a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false; points.renderOrder = 2;
  return { points, uniforms, update(time) { uniforms.uTime.value = time; } };
}
export const steam = (o = {}) => smoke({ count: 18, color: '#f4f2ee', rise: 1.2, spread: 0.25, size: 0.5, life: 2.2, opacity: 0.4, wind: [0.15, 0.05], ...o });

export function sparkle(parent, o = {}) {
  const N = o.max ?? 400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), al = new Float32Array(N), vel = new Float32Array(N * 3), life = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aA', new THREE.BufferAttribute(al, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: glowTex() }, uPR: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: /* glsl */`attribute float aA; uniform float uPR; varying float vA; varying vec3 vC;
      void main(){ vA = aA; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = (0.08 + 0.12 * aA) * uPR * 600.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`uniform sampler2D uMap; varying float vA; varying vec3 vC;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * 1.6, a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.renderOrder = 3;
  if (parent) parent.add(points);
  let head = 0, last = null; const c = new THREE.Color(), R = rnd(o.seed ?? 9);
  return {
    points,
    burst(p, color = '#ffd27a', n = 40, speed = 2.5) {
      c.set(color);
      for (let k = 0; k < n; k++) {
        const i = head++ % N, th = R() * Math.PI * 2, ph = Math.acos(2 * R() - 1), s = speed * (0.4 + R() * 0.6);
        pos.set([p.x, p.y, p.z], i * 3);
        vel.set([Math.sin(ph) * Math.cos(th) * s, Math.abs(Math.cos(ph)) * s * 0.9 + 0.6, Math.sin(ph) * Math.sin(th) * s], i * 3);
        col.set([c.r, c.g, c.b], i * 3); life[i] = 1;
      }
    },
    update(time) {
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last)); last = time;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { al[i] = 0; continue; }
        life[i] -= dt * 0.9;
        vel[i * 3 + 1] -= 3.2 * dt;
        for (let j = 0; j < 3; j++) { vel[i * 3 + j] *= 1 - 1.5 * dt; pos[i * 3 + j] += vel[i * 3 + j] * dt; }
        al[i] = Math.max(0, life[i]) * (0.7 + 0.3 * Math.sin(time * 30 + i));
      }
      g.attributes.position.needsUpdate = g.attributes.aA.needsUpdate = g.attributes.color.needsUpdate = true;
    },
  };
}

const haloMats = new Map();
export function halo(color = '#ffb35c', size = 1.2) {
  if (!haloMats.has(color)) {
    const m = new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.8 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uNight = U.night;
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uNight;\nvoid main() {')
        .replace('#include <opaque_fragment>', 'diffuseColor.a *= mix(0.12, 1.0, uNight);\noutgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'kithalo';
    haloMats.set(color, m);
  }
  const s = new THREE.Sprite(haloMats.get(color)); s.scale.setScalar(size); s.renderOrder = 2;
  return s;
}

export function ropeAnchors(a, b, n, sag = 0.4) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), z: a[2] + (b[2] - a[2]) * t, ry: Math.atan2(b[0] - a[0], b[2] - a[2]) });
  }
  return out;
}

const stripGeo = (() => { const g = new THREE.PlaneGeometry(1, 1, 1, 6); g.translate(0, -0.5, 0); return g; })();
let stripMat = null;
export function clothStrips(o = {}) {
  if (!stripMat) {
    stripMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.0 });
    stripMat.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
        .replace('#include <begin_vertex>', `
          vec3 transformed = position;
          float tt = clamp(-position.y, 0.0, 1.0);
          vec4 org = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float ph = org.x * 1.31 + org.z * 0.73 + org.y * 2.1;
          float gust = (0.75 + 0.25 * sin(uTime * 0.9 + ph)) * (0.5 + 0.5 * uWind);
          transformed.z += tt * tt * 0.7 * gust;
          transformed.y += tt * 0.35 * gust;
          transformed.z += sin(tt * 7.0 - uTime * 8.5 + ph) * 0.12 * tt;
          transformed.x += sin(tt * 5.0 - uTime * 6.0 + ph) * 0.06 * tt;`);
    };
    stripMat.customProgramCacheKey = () => 'kitstrips';
  }
  const A = o.anchors || [], cols = o.colors || ['#1F4E8C', '#f4f2ee', '#B8332B', '#2E7D4F', '#E8B90C'];
  const mesh = new THREE.InstancedMesh(stripGeo, stripMat, Math.max(1, A.length));
  const d = new THREE.Object3D(), c = new THREE.Color(), R = rnd(o.seed ?? 2);
  A.forEach((a, i) => {
    const [x, y, z] = Array.isArray(a) ? a : [a.x, a.y, a.z];
    d.position.set(x, y, z); d.rotation.set(0, (Array.isArray(a) ? 0 : a.ry || 0) + Math.PI / 2 + (R() - 0.5) * 0.3, 0);
    d.scale.set(o.width ?? 0.25, (o.length ?? 0.5) * (0.9 + R() * 0.2), 1); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, c.set(cols[i % cols.length]));
  });
  mesh.count = A.length; mesh.computeBoundingSphere();
  return { mesh, update() {} };
}
