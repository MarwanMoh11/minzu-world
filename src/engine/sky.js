// core: menggu-steppe sky (gradient, sun, clouds, Milky Way, moon, shooting stars, starfield) + lights,
// per-biome atmosphere blending (PLAN §2.3), shared day/night (menggu applyNight), overview fog, flash.
import * as THREE from 'three';
import { WORLD } from '../contracts.js';
import { U, biomeAt, REGION_TABLE } from './world.js';

const NOISE = /* glsl */`
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
  float sq(float x) { return x * x; }
  float hs(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < OCT; i++) { v += a * vn(p); p = p * 2.02 + vec2(3.1, 1.7); a *= 0.5; } return v; }`;

const C = (h) => new THREE.Color(h);
// atmosphere per biome (day). fog = multiplier of WORLD.fog.day
const ATMO = { // warm key + cool sky fill (shadows go clean blue, not muddy brown); each biome its own sky / haze (PLAN §15)
  market: { zen: '#2f5f9e', hor: '#e8c89c', hs: '#b8c6da', hg: '#7d6242', sun: '#ffd8a6', fog: 1.0 },
  steppe: { zen: '#255fb0', hor: '#cfe0dc', hs: '#a8ccf0', hg: '#5e6b36', sun: '#ffdfae', fog: 0.65 },
  oasis: { zen: '#3a68a8', hor: '#efc088', hs: '#9ebce0', hg: '#7d6242', sun: '#ffd8a2', fog: 1.15 },
  watertown: { zen: '#4678a8', hor: '#d3e2d6', hs: '#b8d4dc', hg: '#4d6146', sun: '#ffe3bc', fog: 1.15 },
  loess: { zen: '#3c66a4', hor: '#ecc28e', hs: '#9ebce0', hg: '#7d6242', sun: '#ffdaa6', fog: 1.0 },
  plateau: { zen: '#1648a8', hor: '#b8d8f4', hs: '#9ec4f5', hg: '#6e634e', sun: '#fff0d6', fog: 0.35 },
  snowforest: { zen: '#3b6cb5', hor: '#dce8f6', hs: '#b5cff0', hg: '#7f93ad', sun: '#ffebd0', fog: 0.85 },
  wild: { zen: '#2f62a4', hor: '#e2d2b0', hs: '#a6c4e6', hg: '#6a5a38', sun: '#ffdcaa', fog: 0.9 },
};
for (const k in ATMO) for (const f of ['zen', 'hor', 'hs', 'hg', 'sun']) ATMO[k][f] = C(ATMO[k][f]);
const NIGHT = { zen: C('#02060f'), hor: C('#172a4f'), hs: C('#40609f'), hg: C('#0b0f1c'), sun: C('#b8d0ff'), fogMul: WORLD.fog.night / WORLD.fog.day, li: 1.75, hi: 0.7, exp: 1.12, bl: 0.75 }; // more moon, less flat fill
const SUNBASE = C('#ffd08a');
const KEYS = ['zen', 'hor', 'hs', 'hg', 'sun']; // hoisted: no per-frame array literals
// aerial perspective: by day distant land fades towards a cool blue-grey (not the orange horizon) and the haze is thinner
// → crisp golden hour with depth instead of an orange wash (PLAN §15.12)
const HAZE = C('#93abcc'), HAZE_K = 0.4, DAY_FOG_K = 0.5;
const DAYK = { li: 3.2, hi: 1.3, exp: 1.0, bl: 0.4 };

/** Global colour grade folded into the ACES tone-map function (no extra pass, a few ALU per pixel; also used by OutputPass
 *  on desktop): gentle saturation and a cool-shadow / warm-highlight split so golden-hour haze doesn't wash out (PLAN §15.12).
 *  Must run before the first shader compile. */
let graded = false;
export function installGrade() {
  if (graded) return; graded = true;
  const C0 = THREE.ShaderChunk.tonemapping_pars_fragment, head = 'vec3 ACESFilmicToneMapping( vec3 color ) {';
  if (!C0.includes(head)) { console.info('[sky] grade skipped (tone-map chunk changed)'); return; }
  THREE.ShaderChunk.tonemapping_pars_fragment = C0.replace(head, 'vec3 mzACES( vec3 color ) {') + /* glsl */`
vec3 ACESFilmicToneMapping( vec3 color ) {
  vec3 c = mzACES( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = max( mix( vec3( l ), c, 1.12 ), 0.0 );
  c *= mix( vec3( 0.93, 0.975, 1.08 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.02, 0.7, l ) );
  c = clamp( c, 0.0, 1.0 );
  return mix( c, c * c * ( 3.0 - 2.0 * c ), 0.1 ); // gentle S-curve: firmer midtones on phones (no post pass)
}`;
}

export function createSky({ scene, renderer, MOBILE, HIGH, tier }) {
  const low = !HIGH;
  const uniforms = { uZenith: U.zenith, uHorizon: U.horizon, uSunCol: U.sunCol, uSunDir: U.sunDir, uMoonDir: U.moonDir, uNight: U.night, uTime: U.time };
  const mat = new THREE.ShaderMaterial({
    // drawn LAST among opaques at the far plane (xyww): only pixels nothing else covered get the costly sky shader (no overdraw)
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true,
    defines: { OCT: low ? 4 : 5, LOWQ: low ? 1 : 0 },
    vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZenith, uHorizon, uSunCol, uSunDir, uMoonDir;
      uniform float uNight, uTime;
      varying vec3 vDir;
      ${NOISE}
      float segDist(vec3 p, vec3 a, vec3 b) { vec3 e = b - a; float t = clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0); return length(p - a - e * t); }
      void main() {
        vec3 d = normalize(vDir);
        float y = d.y, yy = max(y, 0.0), day = 1.0 - uNight;
        float sd = max(dot(d, uSunDir), 0.0), md = max(dot(d, uMoonDir), 0.0);
        float sunSide = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-5)), normalize(uSunDir.xz));
        vec3 col = mix(uZenith, uHorizon, pow(1.0 - yy, 3.2));
        col += vec3(1.0, 0.38, 0.1) * exp(-yy * 16.0) * pow(sunSide, 2.0) * 0.16 * day;
        float band = exp(-sq((yy - 0.13) * 6.5));
        col = mix(col, mix(vec3(0.36, 0.48, 0.56), vec3(1.0, 0.66, 0.34), pow(sunSide, 3.0)), band * 0.13 * day);
        float belt = exp(-sq((yy - 0.1) * 9.0)) * pow(1.0 - sunSide, 2.0);
        col = mix(col, vec3(0.66, 0.36, 0.42), belt * 0.17 * day);
        col = mix(col, vec3(0.26, 0.3, 0.44), exp(-yy * 28.0) * pow(1.0 - sunSide, 2.0) * 0.16 * day);
        col += uSunCol * (pow(sd, 4.0) * 0.45 + pow(sd, 24.0) * 0.75 + pow(sd, 320.0) * 2.2) * day;
        col = mix(col, col * vec3(0.82, 0.86, 1.08), (1.0 - sd) * 0.2 * day);
        float sunDisc = smoothstep(0.99935, 0.99965, sd);
        col += vec3(0.012, 0.03, 0.03) * exp(-yy * 14.0) * uNight;
        vec3 moonC = vec3(0.0);
        if (y > -0.03) {
          if (uNight > 0.01) {
            vec3 bn = normalize(vec3(0.76, -0.266, -0.594));
            vec3 ta = normalize(cross(bn, vec3(0.0, 1.0, 0.0))); vec3 tb = cross(bn, ta);
            float bd = dot(d, bn);
            vec2 bc = vec2(atan(dot(d, tb), dot(d, ta)), asin(clamp(bd, -1.0, 1.0)));
            vec2 buv = bc * 3.0;
            float n1 = fbm(buv * 2.0 + 7.0);
            float core = exp(-(1.0 - dot(d, normalize(vec3(-0.571, 0.168, -0.804)))) * 22.0);
            float mwBand = exp(-bd * bd * (20.0 - core * 9.0)) * (0.22 + n1 * 1.15) * (1.0 + core * 1.6);
            float rift = exp(-sq((bd - 0.012 + (n1 - 0.5) * 0.07) * 28.0)) * fbm(buv * 5.5 + 1.3);
            mwBand = max(mwBand - rift * 0.95 * (0.7 + core), 0.0);
            #if LOWQ == 1
              float grain = n1;
            #else
              float grain = fbm(buv * 14.0 + 3.0);
            #endif
            vec2 sc = bc * 330.0; vec2 ci = floor(sc), cf = fract(sc) - 0.5;
            float sh = hs(ci);
            float dust = step(0.84 - mwBand * 0.22, sh) * smoothstep(0.2, 0.0, length(cf - (vec2(hs(ci + 3.1), hs(ci + 7.7)) - 0.5) * 0.5)) * (0.5 + 0.5 * sin(uTime * (1.0 + sh * 3.0) + sh * 40.0));
            vec3 mw = mix(vec3(0.3, 0.38, 0.78), vec3(1.0, 0.84, 0.66), clamp(n1 * 0.8 + core * 0.6, 0.0, 1.0));
            col += uNight * (mw * mwBand * (0.2 + grain * 0.5) * 0.26 + vec3(0.8, 0.85, 1.0) * dust * min(mwBand, 1.2) * 0.55) * smoothstep(0.0, 0.07, yy);
            vec3 ma = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))); vec3 mb = cross(ma, uMoonDir);
            vec2 lc = vec2(dot(d, ma), dot(d, mb)) / 0.027;
            float disc = smoothstep(0.99955, 0.99972, md);
            float maria = smoothstep(0.42, 0.62, fbm(lc * 1.6 + 4.0));
            float limb = sqrt(max(1.0 - dot(lc, lc), 0.0));
            vec3 moon = vec3(1.7, 1.65, 1.5) * (1.0 - maria * 0.3) * (0.7 + 0.3 * limb);
            moonC = uNight * (disc * moon + pow(md, 900.0) * vec3(0.5, 0.55, 0.7));
            col += uNight * (pow(md, 60.0) * vec3(0.08, 0.1, 0.16) + pow(md, 8.0) * vec3(0.025, 0.04, 0.075));
            #if LOWQ == 0 // shooting stars: desktop only (smaller, faster-compiling phone sky)
            for (int k = 0; k < 2; k++) {
              float per = 6.5 + float(k) * 4.3, tt = uTime / per + float(k) * 0.37;
              float id = floor(tt), ph = fract(tt);
              float r1 = h21(vec2(id, float(k) * 7.1 + 0.5)), r2 = h21(vec2(id * 1.7 + 3.0, 1.3)), r3 = h21(vec2(id * 2.3, 9.1 + float(k)));
              float dur = 0.1 + 0.06 * r3, p = ph / dur;
              if (r1 < 0.6 && p < 1.0) {
                float a0 = r2 * 6.2832, e0 = 0.45 + 0.5 * r3;
                vec3 s0 = vec3(cos(a0) * cos(e0), sin(e0), sin(a0) * cos(e0));
                vec3 side = normalize(cross(s0, vec3(0.0, 1.0, 0.0)));
                vec3 dir = normalize(side * (r1 < 0.3 ? 1.0 : -1.0) - vec3(0.0, 0.55, 0.0));
                vec3 head = normalize(s0 + dir * 0.32 * p), tail = normalize(s0 + dir * 0.32 * max(p - 0.4, 0.0));
                float dist = segDist(d, tail, head);
                float along = clamp(dot(d - tail, head - tail) / max(dot(head - tail, head - tail), 1e-6), 0.0, 1.0);
                col += vec3(0.85, 0.92, 1.0) * (1.0 - smoothstep(0.0, 0.0016, dist)) * along * along * sin(3.14159 * p) * 2.6 * uNight * smoothstep(0.05, 0.2, yy);
              }
            }
            #endif
          }
          col += uSunCol * sunDisc * 14.0 * day;
          vec2 uv = d.xz / (yy + 0.1);
          vec2 q = uv * 0.85 + vec2(uTime * 0.006, uTime * 0.0025);
          #if LOWQ == 0
            q += (vec2(fbm(q * 0.5), fbm(q * 0.5 + 5.2)) - 0.5) * 0.7;
          #endif
          float cn = fbm(q);
          float cl = smoothstep(0.5, 0.8, cn) * smoothstep(0.02, 0.24, yy) * (1.0 - 0.55 * uNight);
          float cn2 = fbm(q + uSunDir.xz * 0.14);
          float lit = clamp((cn - cn2) * 5.0 + 0.55, 0.0, 1.0);
          vec3 shade = mix(vec3(0.52, 0.56, 0.66), vec3(0.64, 0.68, 0.78), yy);
          vec3 cloudDay = mix(shade, vec3(1.0, 0.92, 0.8) * 1.1, lit) * (0.75 + 0.4 * cn);
          cloudDay += uSunCol * pow(sd, 7.0) * (1.4 - cl) * 1.3;
          vec3 cloudNight = vec3(0.018, 0.026, 0.048) + vec3(0.07, 0.085, 0.12) * pow(md, 5.0) * lit;
          col = mix(col, mix(cloudDay, cloudNight, uNight), cl * 0.88);
          vec2 cu = mat2(0.8, -0.6, 0.6, 0.8) * (d.xz / (yy + 0.32));
          float ci2 = fbm(vec2(cu.x * 0.7, cu.y * 4.5) + vec2(uTime * 0.012, 0.0));
          float cir = smoothstep(0.52, 0.85, ci2) * smoothstep(0.1, 0.5, yy) * (1.0 - cl);
          vec3 cirC = mix(mix(vec3(0.94, 0.9, 0.92), vec3(1.0, 0.92, 0.8), sunSide) + uSunCol * pow(sd, 3.0) * 0.6, vec3(0.03, 0.04, 0.07), uNight);
          col = mix(col, cirC, cir * 0.45);
          col += moonC * (1.0 - cl * 0.55);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(WORLD.skyRadius, 48, 24), mat);
  dome.renderOrder = 1e6; dome.frustumCulled = false; dome.name = 'sky';

  // starfield (hidden by day → no draw call)
  const N = low ? 2800 : 5200, R = WORLD.skyRadius * 0.92;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N), tint = new Float32Array(N);
  const bn = new THREE.Vector3(0.76, -0.266, -0.594).normalize(), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    do { v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); if (i % 3 === 0) v.addScaledVector(bn, -v.dot(bn) * 0.85); } while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
    v.normalize(); if (v.y < 0.02) v.y = Math.abs(v.y) + 0.02;
    v.normalize().multiplyScalar(R); pos.set([v.x, v.y, v.z], i * 3);
    const r = Math.random(); size[i] = r > 0.988 ? 3.8 : r > 0.92 ? 2.3 : 1.0 + Math.random() * 0.9;
    phase[i] = Math.random() * 100; tint[i] = Math.random();
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  sg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  sg.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uNight: U.night, uTime: U.time, uPR: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSize, aPhase, aTint; uniform float uTime, uPR; varying float vTw; varying float vTint; varying float vY;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float f = 1.5 + fract(aPhase) * 3.5;
        vTw = 0.6 + 0.25 * sin(uTime * f + aPhase) + 0.15 * sin(uTime * f * 2.7 + aPhase * 1.3); vTint = aTint; vY = normalize(position).y;
        gl_PointSize = aSize * uPR * (0.85 + 0.3 * vTw); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uNight; varying float vTw; varying float vTint; varying float vY;
      void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a;
        vec3 c = mix(vec3(0.72, 0.8, 1.0), vec3(1.0, 0.88, 0.72), vTint);
        gl_FragColor = vec4(c * a * vTw * smoothstep(0.0, 0.14, vY) * smoothstep(0.55, 1.0, uNight) * 1.9, 1.0); }`,
  });
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false; stars.renderOrder = -9; stars.visible = false;

  const group = new THREE.Group(); group.name = 'sky-group';
  group.add(dome, stars);
  scene.add(group);

  // lights: hemi + sun (no extra lights on phones)
  const hemi = new THREE.HemisphereLight('#a6c2e4', '#7d6242', DAYK.hi);
  const sun = new THREE.DirectionalLight('#ffdcae', DAYK.li);
  const shadowR = HIGH ? 48 : 32;
  sun.castShadow = tier > 0;
  sun.shadow.mapSize.set(HIGH ? 2048 : 1024, HIGH ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -shadowR, right: shadowR, top: shadowR, bottom: -shadowR, near: 1, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.FogExp2('#e8cba2', WORLD.fog.day);

  // state
  let night = 0, nightTarget = 0, nightFrom = 0, nightDur = 3.2, nightT = 1;
  let fogMul = 1, overview = 0, overviewTarget = 0, bloom = null;
  const flash = new THREE.Color(0, 0, 0);
  const atmo = { zen: C('#2f5f9e'), hor: C('#e8cba2'), hs: C('#a6c2e4'), hg: C('#7d6242'), sun: C('#ffdcae'), fog: 1 };
  const want = { zen: C(0), hor: C(0), hs: C(0), hg: C(0), sun: C(0), fog: 1 };
  const lightDir = new THREE.Vector3();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function atmoTarget(x, z) {
    const b = biomeAt(x, z);
    for (const k of KEYS) want[k].setRGB(0, 0, 0);
    want.fog = 0; wsum = 0;
    for (const g of REGION_TABLE) addAtmo(ATMO[g.biome], b.w[g.id]);
    addAtmo(ATMO.wild, b.w.wild);
    for (const k of KEYS) want[k].multiplyScalar(1 / wsum);
    want.fog /= wsum;
  }
  let wsum = 0;
  function addAtmo(A, w) { if (w <= 0) return; for (const k of KEYS) { want[k].r += A[k].r * w; want[k].g += A[k].g * w; want[k].b += A[k].b * w; } want.fog += A.fog * w; wsum += w; }
  function apply() {
    const n = night;
    U.zenith.value.lerpColors(atmo.zen, NIGHT.zen, n);
    U.horizon.value.lerpColors(atmo.hor, NIGHT.hor, n);
    U.sunCol.value.copy(atmo.sun).lerp(SUNBASE, 0.5);
    scene.fog.color.copy(U.horizon.value).lerp(HAZE, HAZE_K * (1 - n));
    const dayFog = WORLD.fog.day * atmo.fog * fogMul * (DAY_FOG_K + (1 - DAY_FOG_K) * n);
    const fogD = dayFog * (1 + (NIGHT.fogMul - 1) * n);
    scene.fog.density = fogD + (WORLD.fog.overview - fogD) * overview;
    hemi.color.lerpColors(atmo.hs, NIGHT.hs, n).add(flash);
    hemi.groundColor.lerpColors(atmo.hg, NIGHT.hg, n);
    hemi.intensity = DAYK.hi + (NIGHT.hi - DAYK.hi) * n;
    sun.color.lerpColors(atmo.sun, NIGHT.sun, n);
    sun.intensity = (DAYK.li + (NIGHT.li - DAYK.li) * n) * (1 - Math.sin(Math.PI * n) * 0.6);
    lightDir.lerpVectors(U.sunDir.value, U.moonDir.value, n).normalize();
    U.night.value = n;
    U.grassGlow.value.set('#ffb15e').multiplyScalar(0.2 * (1 - n));
    U.flash.value.copy(flash);
    renderer.toneMappingExposure = DAYK.exp + (NIGHT.exp - DAYK.exp) * n;
    if (bloom) bloom.strength = DAYK.bl + (NIGHT.bl - DAYK.bl) * n;
    stars.visible = n > 0.5;
  }
  let atmoTick = 0;

  return {
    group, hemi, sun, starMat, uniforms,
    setBloom(b) { bloom = b; },
    /** n01 target, durSec transition (default 3.2 s, menggu). */
    setNight(n01, durSec = 3.2) { nightFrom = night; nightTarget = n01; nightDur = Math.max(0.001, durSec); nightT = 0; },
    night: () => nightTarget,
    nightValue: () => night,
    flash(color, k = 1) { flash.set(color).multiplyScalar(k); },
    setFogMul(k) { fogMul = k; },
    setOverview(on) { overviewTarget = on ? 1 : 0; },
    setShadows(on) { sun.castShadow = on; },
    /** per frame: camera + orbit target (world) */
    update(dt, camera, target) {
      if (nightT < 1) { nightT = Math.min(1, nightT + dt / nightDur); night = nightFrom + (nightTarget - nightFrom) * ease(nightT); }
      overview += (overviewTarget - overview) * (1 - Math.exp(-dt * 1.5));
      if ((atmoTick -= dt) <= 0) { atmoTick = 0.25; atmoTarget(camera.position.x * 0.4 + target.x * 0.6, camera.position.z * 0.4 + target.z * 0.6); }
      const k = 1 - Math.exp(-dt * 0.8);
      for (const f of KEYS) atmo[f].lerp(want[f], k);
      atmo.fog += (want.fog - atmo.fog) * k;
      flash.multiplyScalar(Math.exp(-dt * 3));
      apply();
      group.position.copy(camera.position);
      sun.target.position.set(target.x, target.y, target.z);
      sun.position.copy(sun.target.position).addScaledVector(lightDir, 160);
    },
    init(n) { night = nightTarget = n; nightT = 1; atmoTarget(0, 20); for (const f of KEYS) atmo[f].copy(want[f]); atmo.fog = want.fog; apply(); },
  };
}
