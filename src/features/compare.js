// features/compare.js — 对比 · مقارنة (PLAN §8). Journey agent (W2).
// Chip row (six THEME_LABELS) → overview camera over the whole world, one InstancedMesh of six additive light shafts
// (accent colours) at each region's compare[theme] anchor, strip of six mini-cards (canonical order). Tap a mini-card
// (or a shaft) → fly to the region, frame instance.compareTargets[theme], fresnel shell highlight 4 s, open its card.
// Switching chips retargets the shafts without moving the camera. ✕ / 对比 again → back to the saved pose.
import * as THREE from 'three';
import { REGIONS, REGION_ORDER, THEMES, THEME_LABELS, PALETTE, PICK } from '../contracts.js';
import { STR } from '../content/traveller.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const OVERVIEW = { portrait: [-5, 620, 330], wide: [-5, 430, 300], tgt: [-5, 0, -40] };
const SHAFT = { r: 7.5, h: 110 };
const HL_SEC = 4;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- shared shader bits
const SHAFT_VS = /* glsl */`
attribute float aDisc;
varying vec2 vUv; varying vec3 vC; varying float vPh; varying vec3 vN; varying vec3 vV; varying float vDisc;
void main() {
  vUv = uv; vDisc = aDisc;
#ifdef USE_INSTANCING_COLOR
  vC = instanceColor;
#else
  vC = vec3(1.0);
#endif
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vPh = instanceMatrix[3].x * 0.031 + instanceMatrix[3].z * 0.017;
  vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const SHAFT_FS = /* glsl */`
uniform float uTime; uniform float uK;
varying vec2 vUv; varying vec3 vC; varying float vPh; varying vec3 vN; varying vec3 vV; varying float vDisc;
void main() {
  float pulse = 0.8 + 0.2 * sin(uTime * 1.9 + vPh * 6.2831);
  float a, core;
  if (vDisc > 0.5) {
    float r = length(vUv - 0.5) * 2.0;
    core = pow(max(0.0, 1.0 - r), 2.0);
    a = pow(max(0.0, 1.0 - r), 1.2) * 0.8;
  } else {
    // seen from above (overview) the walls face away from the camera: keep a floor so the column always reads
    float face = abs(dot(normalize(vN), normalize(vV)));
    core = pow(face, 3.0);
    a = (0.38 + 0.62 * face) * pow(1.0 - vUv.y, 1.25) * smoothstep(0.0, 0.03, vUv.y);
  }
  // vC is the accent in sRGB (raw): bright accent body, warm white core (alpha-blended so it reads on bright sand and snow)
  vec3 c = mix(vC * 1.2 + 0.08, vec3(1.0, 0.97, 0.88), 0.25 + 0.45 * core);
  gl_FragColor = vec4(c, clamp(a * pulse * uK, 0.0, 0.92));
}`;
const SHELL_VS = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uPush;
varying vec3 vN; varying vec3 vV;
void main() {
  #include <beginnormal_vertex>
  vec3 pushN = dot(objectNormal, objectNormal) > 0.0 ? normalize(objectNormal) : vec3(0.0);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  transformed += pushN * uPush;
  #include <skinning_vertex>
  #include <project_vertex>
  vN = normalize(transformedNormal); vV = normalize(-mvPosition.xyz);
}`;
const SHELL_FS = /* glsl */`
uniform vec3 uColor; uniform float uK;
varying vec3 vN; varying vec3 vV;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), vV));
  f = f * f;
  gl_FragColor = vec4(uColor * (0.16 + 1.7 * f) * uK, 1.0);
}`;

export function createCompare(app) {
  const { scene, camera, heightAt, params } = app;
  const portrait = () => innerHeight > innerWidth;

  // ---------------------------------------------------------------- light shafts: one InstancedMesh, 6 instances (1 draw call)
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0);
  const disc = new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2).translate(0, 0.012, 0);
  const geo = mergeTwo(cyl, disc);
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uK: { value: 0 } }, vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const shafts = new THREE.InstancedMesh(geo, shaftMat, REGION_ORDER.length);
  shafts.frustumCulled = false; shafts.renderOrder = 4; shafts.visible = false; shafts.name = 'compare-shafts';
  shafts.raycast = () => {};
  const col = new THREE.Color();
  REGION_ORDER.forEach((id, i) => shafts.setColorAt(i, col.set(PALETTE[id].accent).convertLinearToSRGB())); // raw sRGB for the shader
  scene.add(shafts);
  const anchors = REGION_ORDER.map(() => V());
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), sc = V(SHAFT.r, SHAFT.h, SHAFT.r);
  function anchorOf(id, theme, out) {
    const L = REGIONS[id], a = (L.compare && (L.compare[theme] || L.compare.home)) || L.home || [0, 0, 0];
    const x = L.center[0] + a[0], z = L.center[1] + a[2];
    return out.set(x, heightAt(x, z) + (a[1] || 0), z);
  }
  function placeShafts() {
    REGION_ORDER.forEach((id, i) => {
      anchorOf(id, theme, anchors[i]);
      const x = anchors[i].x, z = anchors[i].z;
      m4.compose(V(x, heightAt(x, z) - 1, z), q0, sc);
      shafts.setMatrixAt(i, m4);
    });
    shafts.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- DOM: chips, hint, mini-card strip
  const ov = document.getElementById('ov-compare') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'ov-compare', className: 'ov' });
  ov.innerHTML = `<div class="cmp-top"><div class="cmp-chips" role="tablist">${THEMES.map((t) => {
    const l = THEME_LABELS[t];
    return `<button type="button" class="cmp-chip" data-t="${t}" role="tab"><span class="cz">${esc(l.zh)}</span><span class="ca" dir="rtl" lang="ar">${esc(l.ar)}</span></button>`;
  }).join('')}</div><div class="cmp-hint"><span>${esc(STR.compareHint.zh)}</span><span dir="rtl" lang="ar">${esc(STR.compareHint.ar)}</span></div></div>
  <div class="cmp-strip"></div>`;
  const chipsEl = ov.querySelector('.cmp-chips'), strip = ov.querySelector('.cmp-strip'), hintEl = ov.querySelector('.cmp-hint');
  chipsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.cmp-chip'); if (!b) return;
    const t = b.dataset.t;
    if (stage !== 'overview') { setTheme(t); enterOverview(); } else setTheme(t);
  });
  strip.addEventListener('click', (e) => { const b = e.target.closest('.cmp-card'); if (b) select(b.dataset.id); });

  function buildStrip() {
    strip.innerHTML = REGION_ORDER.map((id) => {
      const L = REGIONS[id], C = (app.regions.content(id).COMPARE || {})[theme] || {};
      return `<button type="button" class="cmp-card" data-id="${id}" style="--c:${PALETTE[id].accent}">
        <span class="mc-head"><span class="mc-rz">${esc(L.zh)}</span><span class="mc-ra" dir="rtl" lang="ar">${esc(L.ar)}</span></span>
        <span class="mc-zh">${esc(C.zh || '')}</span><span class="mc-py">${esc(C.py || '')}</span><span class="mc-ar" dir="rtl" lang="ar">${esc(C.ar || '')}</span></button>`;
    }).join('');
    strip.scrollLeft = 0; strip.scrollTop = 0;
  }

  // ---------------------------------------------------------------- state
  let active = false, theme = THEMES[0], stage = 'off', saved = null, focusId = null, token = 0, hintTimer = 0;
  let shaftK = 0, returning = false;
  const dummy = new THREE.Object3D(); dummy.name = 'compare-anchor'; scene.add(dummy);

  function setTheme(t) {
    theme = THEMES.includes(t) ? t : THEMES[0];
    chipsEl.querySelectorAll('.cmp-chip').forEach((b) => { const on = b.dataset.t === theme; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    const cb = chipsEl.querySelector(`.cmp-chip[data-t="${theme}"]`);
    if (cb && cb.scrollIntoView) { try { cb.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch (e) { /* old browsers */ } }
    placeShafts(); buildStrip();
  }
  function overviewPose() {
    const p = portrait() ? OVERVIEW.portrait : OVERVIEW.wide, t = OVERVIEW.tgt;
    return { pos: V(p[0], p[1], p[2]), tgt: V(t[0], t[1], t[2]) };
  }
  function enterOverview(dur = 3) {
    token++;
    stage = 'overview'; focusId && app.regions.pin(focusId, false); focusId = null;
    clearHighlight();
    if (app.ui.current()) app.ui.closeCard(false);
    app.regions.setOverview(true);
    app.cam.lock(true);
    const { pos, tgt } = overviewPose();
    app.cam.flyTo(pos, tgt, { raw: true, dur, arc: 0 });
    shafts.visible = true;
    ov.classList.add('on', 'ovw'); ov.classList.remove('focus');
    clearTimeout(hintTimer); hintEl.classList.add('on'); hintTimer = setTimeout(() => hintEl.classList.remove('on'), 7000);
  }

  function open(t) {
    if (active) { setTheme(t || theme); if (stage !== 'overview') enterOverview(); return; }
    if (app.ui.current()) app.ui.closeCard(false);
    app.ui.closeMenu && app.ui.closeMenu();
    saved = { p: camera.position.clone(), t: app.controls.target.clone() };
    active = true;
    app.ui.setMode('compare');
    if (!active) return;
    document.body.classList.add('compare-on');
    setTheme(t || theme);
    enterOverview();
  }
  function teardown() {
    token++;
    active = false; stage = 'off';
    if (focusId) app.regions.pin(focusId, false); focusId = null;
    clearHighlight();
    shafts.visible = false; shaftK = 0; shaftMat.uniforms.uK.value = 0;
    ov.classList.remove('on', 'ovw', 'focus'); hintEl.classList.remove('on');
    document.body.classList.remove('compare-on');
    app.regions.setOverview(false);
    app.cam.lock(false);
  }
  function close() {
    if (!active) return;
    const s = saved;
    if (app.ui.current()) app.ui.closeCard(false);
    teardown();
    if (s) { returning = true; app.cam.flyTo(s.p, s.t, { raw: true, dur: 2.6, arc: 0 }).then(() => { returning = false; }); }
    saved = null;
    if (app.ui.mode() === 'compare') app.ui.setMode('explore');
  }
  app.ui.onMode((m) => { if (active && m !== 'compare') teardown(); });
  app.ui.onCardClose && app.ui.onCardClose((id) => {
    if (active && stage === 'focus' && id === cardIdFor(focusId)) setTimeout(() => { if (active && stage === 'focus') enterOverview(2.4); }, 0);
  });

  function cardIdFor(id) {
    if (!id) return null;
    const C = app.regions.content(id).CARDS || {}, E = (app.regions.content(id).COMPARE || {})[theme];
    let key = E && E.card && C[E.card] ? E.card : Object.keys(C).find((k) => C[k] && C[k].theme === theme);
    if (!key) key = C.home ? 'home' : Object.keys(C)[0];
    return key ? `${id}.${key}` : null;
  }

  async function select(id) {
    if (!active || !REGIONS[id]) return;
    const my = ++token;
    stage = 'flying'; focusId && focusId !== id && app.regions.pin(focusId, false); focusId = id;
    clearHighlight();
    if (app.ui.current()) app.ui.closeCard(false);
    ov.classList.remove('ovw'); ov.classList.add('focus'); hintEl.classList.remove('on');
    shafts.visible = false;
    app.regions.setOverview(false);
    app.regions.pin(id, true);
    const ensure = app.regions.ensure(id).catch(() => null);
    await Promise.all([app.cam.flyToRegion(id), Promise.race([ensure, wait(9000)])]);
    if (my !== token || !active) return;
    const inst = app.regions.instance(id);
    const ct = inst && inst.compareTargets && inst.compareTargets[theme];
    let target = ct && ct.target && ct.target.isObject3D ? ct.target : null;
    if (!target) { anchorOf(id, theme, dummy.position); dummy.updateMatrixWorld(true); target = dummy; }
    await app.cam.focus(target, { radius: (ct && ct.radius) || (target === dummy ? 5 : undefined), offset: ct && ct.offset, center: app.regions.center(id) });
    if (my !== token || !active) return;
    stage = 'focus';
    app.cam.lock(false);
    if (target !== dummy) highlight(target, PALETTE[id].accent);
    const cid = cardIdFor(id);
    if (cid) app.ui.openCard(cid, { focus: false });
  }

  // ---------------------------------------------------------------- fresnel highlight (additive shell clones, ≤ 4 meshes)
  let shells = [], hlT = -1;
  function highlight(obj, color) {
    clearHighlight();
    const meshes = [];
    obj.traverse((o) => { if (meshes.length < 4 && o.isMesh && o.visible && o.geometry && o.geometry.attributes.position) meshes.push(o); });
    for (const m of meshes) {
      const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const ws = m.getWorldScale(V()), sMax = Math.max(ws.x, ws.y, ws.z) || 1;
      const push = THREE.MathUtils.clamp(g.boundingSphere.radius * 0.025, 0.012 / sMax, 0.12 / sMax);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color).convertLinearToSRGB().lerp(new THREE.Color(1, 0.92, 0.7), 0.4) }, uK: { value: 0 }, uPush: { value: push } },
        vertexShader: SHELL_VS, fragmentShader: SHELL_FS,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      });
      let s;
      if (m.isSkinnedMesh) { s = new THREE.SkinnedMesh(g, mat); s.bind(m.skeleton, m.bindMatrix); s.bindMode = m.bindMode; }
      else if (m.isInstancedMesh) { s = new THREE.InstancedMesh(g, mat, m.count); s.instanceMatrix = m.instanceMatrix; }
      else s = new THREE.Mesh(g, mat);
      s.frustumCulled = false; s.renderOrder = 5; s.raycast = () => {}; s.name = 'compare-shell';
      m.add(s);
      shells.push(s);
    }
    hlT = 0;
  }
  function clearHighlight() {
    for (const s of shells) { if (s.parent) s.parent.remove(s); s.material.dispose(); }
    shells = []; hlT = -1;
  }

  // ---------------------------------------------------------------- taps in the overview: nearest shaft on screen (never open stray cards)
  let down = null;
  const canvas = app.renderer.domElement, sp = V();
  addEventListener('pointerdown', (e) => { if (active && e.isPrimary && e.target === canvas) down = { x: e.clientX, y: e.clientY, t: e.timeStamp, type: e.pointerType }; }, true);
  addEventListener('pointerup', (e) => {
    if (!active || stage === 'focus' || e.target !== canvas || !e.isPrimary) return;
    e.stopImmediatePropagation();
    const d = down; down = null;
    if (!d || stage !== 'overview') return;
    const touch = d.type !== 'mouse';
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > (touch ? PICK.tapMovePx.touch : PICK.tapMovePx.mouse) || e.timeStamp - d.t > PICK.tapMs) return;
    let best = null, bd = touch ? 64 : 48;
    REGION_ORDER.forEach((id, i) => {
      for (const h of [0, 30, 60]) {
        sp.copy(anchors[i]); sp.y += h; sp.project(camera);
        if (sp.z > 1) continue;
        const dd = Math.hypot((sp.x * 0.5 + 0.5) * innerWidth - e.clientX, (-sp.y * 0.5 + 0.5) * innerHeight - e.clientY);
        if (dd < bd) { bd = dd; best = id; }
      }
    });
    if (best) select(best);
  }, true);
  addEventListener('resize', () => { if (active && stage === 'overview') { const { pos, tgt } = overviewPose(); app.cam.flyTo(pos, tgt, { raw: true, dur: 0.8, arc: 0 }); } });

  // ---------------------------------------------------------------- per frame
  function update(time, dt) {
    // core flights run with the controls disabled and never re-aim the camera: aim it while compare drives it
    if ((active || returning) && !app.controls.enabled) camera.lookAt(app.controls.target);
    if (shafts.visible || shaftK > 0) {
      shaftK = Math.max(0, Math.min(1, shaftK + (shafts.visible ? dt / 1.2 : -dt / 0.4)));
      shaftMat.uniforms.uTime.value = time; shaftMat.uniforms.uK.value = shaftK;
    }
    if (hlT >= 0) {
      hlT += dt;
      const k = Math.min(1, hlT / 0.4) * (1 - Math.max(0, (hlT - (HL_SEC - 0.8)) / 0.8)) * (0.85 + 0.15 * Math.sin(hlT * 6));
      for (const s of shells) s.material.uniforms.uK.value = Math.max(0, k);
      if (hlT >= HL_SEC) clearHighlight();
    }
  }

  // ?mode=compare&theme=<t> opens it on load (after the intro)
  if (params.get('mode') === 'compare') {
    const t0 = params.get('theme');
    const go = () => setTimeout(() => open(THEMES.includes(t0) ? t0 : THEMES[0]), 300);
    if (app.ui.mode() === 'explore') go(); else { const off = app.ui.onMode((m) => { if (m === 'explore') { off(); go(); } }); }
  }

  return {
    get active() { return active; }, get theme() { return active ? theme : null; },
    open, close, update, select,
    state: () => ({ active, theme, stage, focus: focusId, highlight: shells.length }),
  };
}

/** merge the open cylinder and the ground disc into one geometry with an aDisc flag (keeps the shafts at 1 draw call) */
function mergeTwo(a, b) {
  const out = new THREE.BufferGeometry(), na = a.attributes.position.count, nb = b.attributes.position.count;
  const cat = (n, sz) => { const A = a.attributes[n].array, B = b.attributes[n].array, r = new Float32Array(A.length + B.length); r.set(A); r.set(B, A.length); return new THREE.BufferAttribute(r, sz); };
  out.setAttribute('position', cat('position', 3)); out.setAttribute('normal', cat('normal', 3)); out.setAttribute('uv', cat('uv', 2));
  const flag = new Float32Array(na + nb); flag.fill(1, na);
  out.setAttribute('aDisc', new THREE.BufferAttribute(flag, 1));
  const ia = a.index.array, ib = b.index.array, idx = new Uint32Array(ia.length + ib.length);
  idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na;
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
