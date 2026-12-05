// kit/mat.js — cached shared materials. Never clone a material per object; ask here.
// Exports:
//   setUniforms(U)          core calls once BEFORE the first render with its shared uniforms { time, night, wind, ... }.
//                           Until then the kit uses its own fallback U (also exported as `U`, the gallery ticks it).
//   vc(rough=0.75, metal=0)                   vertex-colour MeshStandardMaterial (Batch meshes), cached
//   rig(vert?)                                 menggu rigMat: vertex colours, alpha = 1 − metal, + costume patterns (aPat)
//                                              rig() is one shared instance; rig({key, uniforms, decl, body}) = variant with extra vertex code
//   std(color, rough=0.7, metal=0)            plain MeshStandardMaterial, cached by args
//   night(material, {emissive='#ffb35c'|'vertex', k=1.6}) → material copy whose emissive = colour × U.night × k (cached per source+args)
//   foliage({color, map, alphaTest=0.45, sway=1, vertexColors=true}) → wind-swayed (U.time/U.wind) double-sided Lambert, cached
//   dissolvable(material) → { material, uniforms: { uDissolve (0..1), uEdge (Color, gold), uInvert (0|1: 1 = appear instead of vanish) } }
//                           noise dissolve keyed on bind-pose position (both rigs of a cross-fade share the same noise)
//   cloth(color, {amp=1, glow=0.12}) → menggu scarfMaterial generalised: a strip hanging from y=0 to y=−1 flutters (cached)
//   PATTERN_GLSL / PAT    costume pattern ids used by the rig + crowd shaders (PAT.IKAT, PANGDEN, PINSTRIPE, FLORAL, MOTIF)
import * as THREE from 'three';

export const U = { time: { value: 0 }, night: { value: 0 }, wind: { value: 1 } };
export function setUniforms(ext) { for (const k of Object.keys(ext)) U[k] = ext[k]; }

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const lin = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

export const PAT = { NONE: 0, IKAT: 1, PANGDEN: 2, PINSTRIPE: 3, FLORAL: 4, MOTIF: 5, IKAT2: 6 };
// p = bind-pose character-space position (metres), base = linear colour
export const PATTERN_GLSL = /* glsl */`
float kitH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 kitPattern(vec3 base, vec3 p, float id) {
  if (id < 0.5) return base;
  float ang = atan(p.x, p.z);
  if (id < 1.5 || (id > 5.5 && id < 6.5)) {              // etles ikat: vertical flame stripes with blurred zigzag edges
    float y = p.y * 6.0;
    float u = ang * 7.0 / 3.14159;
    float s = u + (abs(fract(y + floor(u) * 0.37) - 0.5) - 0.25) * 0.5 + sin(p.y * 31.0 + floor(u)) * 0.05;
    float k = mod(floor(s), 5.0), e = fract(s);
    vec3 c0 = id < 1.5 ? ${lin('#E8B90C')} : ${lin('#C8102E')};
    vec3 c1 = id < 1.5 ? ${lin('#C8102E')} : ${lin('#1B7F5B')};
    vec3 c2 = ${lin('#1F1F1F')}, c3 = ${lin('#F1E9D8')};
    vec3 ca = k < 1.0 ? c0 : k < 2.0 ? base : k < 3.0 ? c1 : k < 4.0 ? c2 : c0;
    vec3 cb = k < 1.0 ? base : k < 2.0 ? c1 : k < 3.0 ? c2 : k < 4.0 ? c0 : c0;
    vec3 c = mix(ca, cb, smoothstep(0.82, 1.0, e));
    return mix(c, c3, smoothstep(0.42, 0.5, e) * (1.0 - smoothstep(0.5, 0.58, e)) * 0.55 * step(2.5, k));
  }
  if (id < 2.5) {                                         // 邦典 pangden: fine horizontal rainbow bands
    float k = mod(floor(p.y * 32.0), 7.0);
    vec3 c = k < 1.0 ? ${lin('#B8332B')} : k < 2.0 ? ${lin('#E8A33D')} : k < 3.0 ? ${lin('#2FA4B5')} : k < 4.0 ? ${lin('#1F4E8C')}
           : k < 5.0 ? ${lin('#2E7D4F')} : k < 6.0 ? ${lin('#F3EFE6')} : ${lin('#7A1F2B')};
    return c;
  }
  if (id < 3.5) {                                         // chapan pinstripe
    float l = step(0.86, fract(ang * 14.0));
    return mix(base, base * 1.8 + 0.02, l * 0.35);
  }
  // 4 floral (pink/cream sprigs) · 5 white motif (doppa almonds)
  vec2 q = vec2(ang * 5.0, p.y * 18.0);
  vec2 cell = floor(q), f = fract(q) - 0.5;
  float h = kitH(cell);
  f += (vec2(kitH(cell + 3.1), kitH(cell + 7.7)) - 0.5) * 0.3;
  float d = length(f * vec2(1.0, id < 4.5 ? 1.0 : 1.8));
  float dot1 = 1.0 - smoothstep(0.16, 0.22, d);
  vec3 mc = id < 4.5 ? (h < 0.5 ? ${lin('#E9A6B4')} : ${lin('#EDE3C8')}) : ${lin('#F2EEE4')};
  return mix(base, mc, dot1 * (id < 4.5 ? step(0.35, h) : 1.0));
}`;

function patchRig(m, vert) {
  if (vert) m.userData.kitVert = vert;
  m.onBeforeCompile = (s) => {
    let vs = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPat; varying vec3 vPP; varying float vPat;' + (vert ? '\n' + vert.decl : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPP = position; vPat = aPat;' + (vert ? '\n' + vert.body : ''));
    if (vert) Object.assign(s.uniforms, vert.uniforms);
    s.vertexShader = vs;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPP; varying float vPat;\n' + PATTERN_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = kitPattern(diffuseColor.rgb, vPP, vPat);')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      float rigMetal = 1.0 - vColor.a;
      metalnessFactor = rigMetal * 0.75; roughnessFactor = mix(roughnessFactor, 0.32, rigMetal);`);
    if (m.userData.kitFrag) m.userData.kitFrag(s);
  };
  m.customProgramCacheKey = () => 'kitrig-' + (vert ? vert.key : '') + (m.userData.kitKey || '');
  return m;
}
export function rig(vert) {
  if (!vert) return cached('rig', () => patchRig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })));
  return cached('rig:' + vert.key, () => patchRig(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), vert));
}

export const vc = (rough = 0.75, metal = 0) => cached(`vc:${rough}:${metal}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }));
export const std = (color, rough = 0.7, metal = 0) => cached(`std:${color}:${rough}:${metal}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));

export function night(material, o = {}) {
  const em = o.emissive ?? '#ffb35c', k = o.k ?? 1.6;
  return cached(`night:${material.uuid}:${em}:${k}`, () => {
    const m = material.clone();
    const col = { value: new THREE.Color(em === 'vertex' ? '#ffffff' : em) };
    const prev = material.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      if (prev && prev !== THREE.Material.prototype.onBeforeCompile) prev.call(m, s, r);
      s.uniforms.uNight = U.night; s.uniforms.uNightCol = col;
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight; uniform vec3 uNightCol;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uNightCol * ${em === 'vertex' ? 'diffuseColor.rgb * ' : ''}uNight * ${k.toFixed(3)};`);
    };
    m.customProgramCacheKey = () => `night-${em}-${k}-${material.customProgramCacheKey ? material.customProgramCacheKey() : ''}`;
    return m;
  });
}

const WIND_GLSL = /* glsl */`
  vec4 kwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    kwp = instanceMatrix * kwp;
  #endif
  kwp = modelMatrix * kwp;
  float kh = max(0.0, position.y);
  float kw = sin(kwp.x * 0.21 + uTime * 1.3) * 0.6 + sin(kwp.z * 0.17 + uTime * 2.1) * 0.3 + sin((kwp.x + kwp.z) * 1.7 + uTime * 4.0) * 0.12;
  vec2 kd = vec2(0.9, 0.4) * kw * uWind * uSway * 0.035 * kh * kh;
  transformed.xz += kd;`;
export function foliage(o = {}) {
  const key = `fol:${o.color || ''}:${o.map ? o.map.uuid : ''}:${o.alphaTest ?? 0.45}:${o.sway ?? 1}:${o.vertexColors ?? true}`;
  return cached(key, () => {
    const m = new THREE.MeshLambertMaterial({ color: o.color || '#ffffff', map: o.map || null, alphaTest: o.map ? (o.alphaTest ?? 0.45) : 0, side: THREE.DoubleSide, vertexColors: o.vertexColors ?? true });
    const sway = { value: o.sway ?? 1 };
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uSway = sway;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform float uSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WIND_GLSL);
    };
    m.customProgramCacheKey = () => 'kitfol';
    return m;
  });
}
export { WIND_GLSL };

export function dissolvable(material) {
  const uniforms = { uDissolve: { value: 0 }, uEdge: { value: new THREE.Color('#ffcf66') }, uInvert: { value: 0 } };
  const m = material.clone();
  m.userData = { ...material.userData };
  const prevFrag = material.userData.kitFrag;
  const frag = (s) => {
    if (prevFrag) prevFrag(s);
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `
      uniform float uDissolve; uniform vec3 uEdge; uniform float uInvert;
      float kdN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float a = kitH(i.xy + i.z*17.0), b = kitH(i.xy + vec2(1,0) + i.z*17.0), c = kitH(i.xy + vec2(0,1) + i.z*17.0), d = kitH(i.xy + vec2(1,1) + i.z*17.0);
        float a2 = kitH(i.xy + (i.z+1.0)*17.0), b2 = kitH(i.xy + vec2(1,0) + (i.z+1.0)*17.0), c2 = kitH(i.xy + vec2(0,1) + (i.z+1.0)*17.0), d2 = kitH(i.xy + vec2(1,1) + (i.z+1.0)*17.0);
        return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(a2,b2,f.x), mix(c2,d2,f.x), f.y), f.z); }
      void main() {`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float kdn = kdN(vPP * 14.0) * 0.65 + kdN(vPP * 37.0) * 0.35;
      float kdd = uInvert > 0.5 ? (1.0 - uDissolve) : uDissolve;
      float kdv = uInvert > 0.5 ? (1.0 - kdn) : kdn;
      if (kdv < kdd * 1.08 - 0.02) discard;
      float kde = 1.0 - smoothstep(0.0, 0.07, kdv - (kdd * 1.08 - 0.02));
      totalEmissiveRadiance += uEdge * kde * step(0.001, uDissolve) * step(uDissolve, 0.999) * 3.0;`);
  };
  m.userData.kitFrag = frag;
  m.userData.kitKey = (material.userData.kitKey || '') + '-dslv';
  // rig materials route kitFrag through patchRig; others get it directly
  if (!material.customProgramCacheKey || !material.customProgramCacheKey().startsWith('kitrig')) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPP;\nfloat kitH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }');
      frag(s);
    };
    m.customProgramCacheKey = () => 'kitdslv';
  } else {
    const vert = material.userData.kitVert;
    patchRig(m, vert);
  }
  return { material: m, uniforms };
}

export function cloth(color, o = {}) {
  const amp = o.amp ?? 1, glow = o.glow ?? 0.12;
  return cached(`cloth:${color}:${amp}:${glow}`, () => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, emissive: color, emissiveIntensity: glow });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
        .replace('#include <begin_vertex>', `
          vec3 transformed = position;
          float tt = clamp(-position.y, 0.0, 1.0);
          vec4 org = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float ph = org.x * 1.31 + org.z * 0.73 + org.y * 2.1;
          float gust = (0.75 + 0.25 * sin(uTime * 0.9 + ph)) * ${amp.toFixed(3)} * (0.5 + 0.5 * uWind);
          transformed.z += tt * tt * 0.8 * gust;
          transformed.y += tt * 0.5 * gust;
          transformed.z += sin(tt * 7.0 - uTime * 8.5 + ph) * 0.14 * tt;
          transformed.x += sin(tt * 5.0 - uTime * 6.0 + ph) * 0.25 * tt;`);
    };
    m.customProgramCacheKey = () => 'kitcloth-' + amp;
    return m;
  });
}
