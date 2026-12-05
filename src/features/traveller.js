// features/traveller.js — 旅人 · المسافر (PLAN §9). Journey agent (W2).
// One young man waits in the market (tap → card «出发»), then walks through the six homelands in canonical order.
// Per leg (14.5 s): hop 2 s → cross 4 s (morph 1.2 s at the border) → glide 1.5 s → approach 4 s → greet 3 s.
// Morph = two kit hero rigs sharing one pose (copyPose), kit `mat.dissolvable` gold-edged noise dissolve + 40 sparkles;
// the food in his hand shrinks (0.3 s) and the next culture's food pops (0.4 s). Tap = next leg; ✕ = end (back to market).
// Camera: one cam.setFollow() for the whole journey (hop arcs, gate shot, glide follow, stand shot from standCam).
import * as THREE from 'three';
import { REGIONS, REGION_ORDER, MARKET, PALETTE, PICK } from '../contracts.js';
import * as kit from '../kit/index.js';
import { STR } from '../content/traveller.js';

const SEX = 'm';                          // lead decision PLAN §15.1: a young man (switch here if the lead changes it)
const T_CROSS = 2, T_GLIDE = 6, T_APPROACH = 7.5, T_GREET = 11.5, T_END = 14.5;
const MORPH_AT = 3.4, MORPH = 1.2;        // morph centred on the border line (cross midpoint = 4 s)
const HOLD_MAX = 7000;                    // ms: hop waits for the region to finish loading at most this long
const FIN = 3.2;                          // s: closing banner after the last greeting
const HANDS_BUSY = { gongshou: 1, khata: 1 }; // gestures that need both hands → food tucked away while greeting

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const pop = (t) => { t = clamp01(t); return t <= 0 ? 0 : 1 + 0.25 * Math.sin(t * Math.PI) * (1 - t) * 2.2 - (1 - t) * (1 - t) * (1 - t); };
const lerpAngle = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createTraveller(app) {
  const { scene, camera, heightAt, params, MOBILE, HIGH } = app;
  const portrait = () => innerHeight > innerWidth;

  // ---------------------------------------------------------------- rigs (built lazily, cached; ≤ 2 visible)
  const T = new THREE.Group(); T.name = 'traveller';
  scene.add(T);
  const rigs = {};
  function rigFor(id) {
    if (rigs[id]) return rigs[id];
    const p = kit.human.buildPerson(id === 'neutral' ? 'neutral' : id, { sex: SEX, variant: 0, castShadow: HIGH });
    const d = kit.mat.dissolvable(p.mesh.material);
    p.mesh.material = d.material;
    p.mesh.frustumCulled = false;
    p.mesh.visible = false;
    T.add(p.mesh);
    if (app.regions.addBlobs) app.regions.addBlobs(p.mesh); // tier-0 blob shadow (rig cached for the session)
    const r = { id, p, u: d.uniforms, food: null, foodKey: null, khata: null };
    const tc = id !== 'neutral' && app.regions.content(id).TRAVELLER;
    const fk = tc && tc.food && tc.food.key;
    if (fk && kit.props.FOODS.includes(fk)) {
      r.food = kit.props.food(fk); r.foodKey = fk;
      r.food.scale.setScalar(0.001); r.food.visible = false;
      r.food.rotation.set(-0.3, 0, 0);
      p.hands.L.add(r.food);
    }
    return (rigs[id] = r);
  }
  function khataFor(r) {
    if (r.khata) return r.khata;
    const g = new THREE.PlaneGeometry(0.15, 1, 1, 8); g.translate(0, -0.5, 0);
    const m = new THREE.Mesh(g, kit.mat.cloth('#f4f1e8', { amp: 0.5, glow: 0.18 }));
    m.scale.set(1, 0.7, 1); m.rotation.set(0.25, 0, 0); m.visible = false;
    r.p.hands.R.add(m);
    return (r.khata = m);
  }
  const setDissolve = (r, d, invert) => { r.u.uDissolve.value = d; r.u.uInvert.value = invert ? 1 : 0; };
  let cur = rigFor('neutral'), nxt = null;
  cur.p.mesh.visible = true;

  const sparkle = kit.fx.sparkle(scene, { max: 120, seed: 21 });
  sparkle.points.visible = false;
  let sparkleUntil = 0;

  // idle spot in the market (contracts MARKET.traveller, local = world for the market at the origin)
  const MT = MARKET.traveller;
  const idlePos = V(MARKET.center[0] + MT[0], 0, MARKET.center[1] + MT[2]);
  idlePos.y = heightAt(idlePos.x, idlePos.z) + MT[1];
  const idleYaw = Math.atan2(MARKET.homeView.pos[0] - idlePos.x, MARKET.homeView.pos[2] - idlePos.z);
  T.position.copy(idlePos); T.rotation.y = idleYaw;
  T.updateMatrixWorld(true);
  app.picking.add(T, 'traveller.traveller', { radius: 1.3, offset: V(0, 1.0, 0) });

  // ---------------------------------------------------------------- DOM: speech bubble, journey bar, dip veil
  const ov = document.getElementById('ov-journey') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'ov-journey', className: 'ov' });
  ov.innerHTML = `
    <div class="jr-veil"></div>
    <div class="jr-bubble" aria-live="polite"><div class="jb-head"><i></i><span class="jb-rz"></span><b>·</b><span class="jb-ra" dir="rtl" lang="ar"></span></div>
      <div class="jb-zh"></div><div class="jb-py"></div><div class="jb-ar" dir="rtl" lang="ar"></div><div class="jb-pron" dir="rtl" lang="ar"></div><div class="jb-mean" dir="rtl" lang="ar"></div><span class="jb-tail"></span></div>
    <div class="jr-bar"><div class="jr-dots">${REGION_ORDER.map((id) => `<i style="--c:${PALETTE[id].accent}"></i>`).join('')}</div>
      <button type="button" class="jr-next"><span>${esc(STR.next.zh)}</span><span dir="rtl" lang="ar">${esc(STR.next.ar)}</span></button></div>`;
  const veil = ov.querySelector('.jr-veil'), bubble = ov.querySelector('.jr-bubble'), bar = ov.querySelector('.jr-bar');
  const dots = [...ov.querySelectorAll('.jr-dots i')];
  ov.querySelector('.jr-next').addEventListener('click', (e) => { e.stopPropagation(); skip(); });

  function fillBubble(id) {
    const G = app.regions.content(id).GREETING || {}, L = REGIONS[id];
    bubble.style.setProperty('--c', PALETTE[id].accent);
    bubble.querySelector('.jb-rz').textContent = L.zh;
    bubble.querySelector('.jb-ra').textContent = L.ar;
    const zh = bubble.querySelector('.jb-zh'); zh.textContent = G.zh || ''; zh.classList.toggle('long', [...(G.zh || '')].length > 6);
    bubble.querySelector('.jb-py').textContent = G.py || '';
    const set = (sel, txt) => { const el = bubble.querySelector(sel); el.textContent = txt || ''; el.style.display = txt ? '' : 'none'; };
    set('.jb-ar', G.ar);
    set('.jb-pron', G.arPron && G.arPron !== G.ar ? G.arPron : '');
    set('.jb-mean', G.arMeaning && G.arMeaning !== G.ar ? G.arMeaning : '');
  }
  const head = V(), ndc = V();
  function placeBubble() {
    head.copy(T.position); head.y += 1.95 * (cur.p.height / 1.78);
    ndc.copy(head).project(camera);
    const W = innerWidth, H = innerHeight, bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    const x = (ndc.x * 0.5 + 0.5) * W, y = (-ndc.y * 0.5 + 0.5) * H;
    const top0 = 68;
    const bottom0 = bar.offsetHeight + 110;
    let left, top, cls;
    if (W < 620 || H > W) { // portrait / narrow: above the head, else below it
      left = x - bw / 2; top = y - bh - 26; cls = 'above';
      if (top < top0) { top = y + 70; cls = 'below'; }
    } else { // landscape / desktop: beside the head (right if it fits)
      left = x + 46; top = y - bh * 0.55; cls = 'right';
      if (left + bw > W - 16) { left = x - 46 - bw; cls = 'left'; }
    }
    left = Math.max(12, Math.min(W - bw - 12, left));
    top = Math.max(top0, Math.min(H - bh - bottom0 * (H > 500 ? 1 : 0.55), top));
    bubble.className = `jr-bubble on ${cls}`;
    bubble.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    bubble.style.setProperty('--tx', `${Math.max(18, Math.min(bw - 18, x - left)).toFixed(1)}px`);
    bubble.style.setProperty('--ty', `${Math.max(18, Math.min(bh - 18, y - top)).toFixed(1)}px`);
  }

  // ---------------------------------------------------------------- tap interception (journey taps = next leg, never open cards)
  let down = null;
  const canvas = app.renderer.domElement;
  addEventListener('pointerdown', (e) => { if (active && e.isPrimary && e.target === canvas) down = { x: e.clientX, y: e.clientY, t: e.timeStamp, type: e.pointerType }; }, true);
  addEventListener('pointerup', (e) => {
    if (!active || e.target !== canvas || !e.isPrimary) return;
    e.stopImmediatePropagation();
    const d = down; down = null;
    if (!d) return;
    const lim = d.type === 'mouse' ? PICK.tapMovePx.mouse : PICK.tapMovePx.touch;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= lim && e.timeStamp - d.t <= PICK.tapMs) skip();
  }, true);

  // ---------------------------------------------------------------- journey state
  let active = false, leg = -1, t = 0, paused = false, fin = -1;
  let G = null;                 // per-leg geometry
  let loaded = false, holdT0 = 0, burstDone = false, greeted = [], walkT = 0, yaw = 0;
  const camPos = V(), camTgt = V(), desPos = V(), desTgt = V(), hopFromP = V(), hopFromT = V(), apFromP = V(), apFromT = V();
  let apFromSet = false, returning = false;
  const pinned = new Set();
  const pin = (id, on) => { if (!id) return; app.regions.pin(id, on); if (on) pinned.add(id); else pinned.delete(id); };

  const wpt = (id, lx, lz, dy = 0) => { const c = app.regions.center(id); const x = c.x + lx, z = c.z + lz; return V(x, heightAt(x, z) + dy, z); };
  // Rendered terrain height: the region's terrain disc can sit above heightAt where a road cuts through dunes/hills
  // (mesh resolution) — raycast it once per 0.5 m cell (cached; paths are pre-sampled at leg start).
  const ray = new THREE.Raycaster(), DOWN = V(0, -1, 0), O = V(), hcache = new Map();
  let terr = [];
  function setTerrain(id) { const w = scene.getObjectByName('world'); terr = w ? w.children.filter((o) => o.isMesh && o.name === 'terrain-' + id) : []; hcache.clear(); }
  function surf(x, z) {
    const key = Math.round(x * 2) * 100003 + Math.round(z * 2);
    let y = hcache.get(key);
    if (y === undefined) {
      const h = heightAt(x, z); y = h;
      if (terr.length) { ray.set(O.set(x, h + 40, z), DOWN); ray.far = 80; const hit = ray.intersectObjects(terr, false)[0]; if (hit) y = Math.max(h, hit.point.y); }
      if (hcache.size > 20000) hcache.clear();
      hcache.set(key, y);
    }
    return y;
  }
  const ground = (v) => { v.y = surf(v.x, v.z); return v; };
  function prewarm(a, b) { const n = Math.ceil(a.distanceTo(b) / 0.5); for (let i = 0; i <= n; i++) surf(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); }

  function geometry(id) {
    const L = REGIONS[id];
    setTerrain(id);
    const gate = wpt(id, L.gate[0], L.gate[1]);
    const road = L.roadIn.map((p) => wpt(id, p[0], p[1]));
    const dir = road[1].clone().sub(road[0]).setY(0).normalize();
    const crossA = ground(gate.clone().addScaledVector(dir, -4)), crossB = ground(gate.clone().addScaledVector(dir, 4));
    const stand = ground(wpt(id, L.stand[0], L.stand[1]));
    const home = wpt(id, L.home[0], L.home[2], L.home[1]);
    const scam = wpt(id, L.standCam[0], L.standCam[2], L.standCam[1]);
    // closest point on the road polyline to the stand
    let best = { d: 1e9, k: 1, q: road[road.length - 1].clone() };
    const ab = V(), ap = V(), q = V();
    for (let k = 1; k < road.length; k++) {
      ab.subVectors(road[k], road[k - 1]).setY(0); ap.subVectors(stand, road[k - 1]).setY(0);
      const u = clamp01(ap.dot(ab) / Math.max(1e-6, ab.lengthSq()));
      q.copy(road[k - 1]).addScaledVector(ab, u);
      const d = Math.hypot(q.x - stand.x, q.z - stand.z);
      if (d < best.d) best = { d, k, q: ground(q.clone()) };
    }
    let adir = best.q.clone().sub(stand).setY(0);
    if (adir.length() < 1.5) adir = crossB.clone().sub(stand).setY(0);
    adir.normalize();
    const apStart = ground(stand.clone().addScaledVector(adir, 8));
    const pts = [crossB];
    for (let k = 1; k < best.k; k++) if (road[k].distanceTo(crossB) > 3 && road[k].distanceTo(stand) > 10) pts.push(road[k]);
    if (best.d > 10 && best.q.distanceTo(pts[pts.length - 1]) > 3) pts.push(best.q);
    pts.push(apStart);
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    for (let i = 1; i < pts.length; i++) prewarm(pts[i - 1], pts[i]);
    prewarm(crossA, crossB); prewarm(apStart, stand);
    // gate shot: on the road just inside (the road corridor is kept clear), looking back at him walking in
    const side = V(dir.z, 0, -dir.x);
    ground(gate);
    const cc = gate.clone().addScaledVector(dir, portrait() ? 11 : 10).addScaledVector(side, 1.8);
    cc.y = Math.max(gate.y, surf(cc.x, cc.z)) + (portrait() ? 2.5 : 2.2);
    return { id, L, gate, dir, side, crossA, crossB, stand, home, scam, apStart, pts, lens, crossCam: cc, crossTgt: gate.clone().add(V(0, portrait() ? 1.5 : 1.15, 0)) };
  }
  function samplePath(s, out, tan) {
    const { pts, lens } = G, total = lens[lens.length - 1];
    const d = clamp01(s) * total;
    let i = 1; while (i < lens.length - 1 && lens[i] < d) i++;
    const k = clamp01((d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]));
    out.lerpVectors(pts[i - 1], pts[i], k); ground(out);
    tan.subVectors(pts[i], pts[i - 1]).setY(0).normalize();
  }

  function enterLeg(i) {
    leg = i; t = 0; burstDone = false; apFromSet = false; fin = -1;
    const id = REGION_ORDER[i];
    G = geometry(id);
    // pins: current + next only (≤ 2 on phones, PLAN §15.10)
    for (const p of [...pinned]) if (p !== id && p !== REGION_ORDER[i + 1]) pin(p, false);
    pin(id, true); if (REGION_ORDER[i + 1]) pin(REGION_ORDER[i + 1], true);
    loaded = !!app.regions.instance(id); holdT0 = performance.now();
    app.regions.ensure(id).then(() => { if (G && G.id === id) loaded = true; }, () => { loaded = true; });
    // rigs: whatever he wears now dissolves into this culture's costume at the border
    for (const r of Object.values(rigs)) if (r !== cur) { r.p.mesh.visible = false; if (r.food) r.food.visible = false; if (r.khata) r.khata.visible = false; }
    setDissolve(cur, 0, false); cur.p.mesh.visible = true;
    if (cur.food) { cur.food.visible = true; cur.food.scale.setScalar(1); }
    if (cur.khata) cur.khata.visible = false;
    nxt = rigFor(id);
    if (nxt === cur) nxt = null;
    // placed at the start of the crossing (camera is still flying in)
    T.position.copy(G.crossA); yaw = Math.atan2(G.dir.x, G.dir.z); T.rotation.y = yaw;
    hopFromP.copy(camPos); hopFromT.copy(camTgt);
    bubble.classList.remove('on');
    dots.forEach((d, k) => { d.classList.toggle('done', k < i); d.classList.toggle('cur', k === i); });
    const L = REGIONS[id];
    app.ui.banner({ lines: [{ zh: L.zh, py: L.py, ar: L.ar }], color: PALETTE[id].accent, ms: 2600 });
    fillBubble(id);
  }

  function finishMorph() {
    if (!nxt) return;
    cur.p.mesh.visible = false; setDissolve(cur, 0, false);
    if (cur.food) { cur.food.visible = false; cur.food.scale.setScalar(0.001); }
    cur = nxt; nxt = null;
    setDissolve(cur, 0, false); cur.p.mesh.visible = true;
    if (cur.food) { cur.food.visible = true; cur.food.scale.setScalar(1); }
  }

  function skip() {
    if (!active) return;
    if (fin >= 0) { stop(); return; }
    if (nxt && t < MORPH_AT + MORPH) finishMorph();
    if (leg + 1 < REGION_ORDER.length) enterLeg(leg + 1); else startFin();
  }
  function startFin() {
    fin = 0;
    bubble.classList.remove('on');
    dots.forEach((d) => { d.classList.add('done'); d.classList.remove('cur'); });
    app.ui.banner({ lines: [{ zh: STR.fin.zh, py: STR.fin.py, ar: STR.fin.ar }, { zh: STR.finSub.zh, py: STR.finSub.py, ar: STR.finSub.ar }], color: '#D9A441', ms: FIN * 1000 });
  }

  const follow = () => ({ pos: camPos, tgt: camTgt });
  // core's follow/flight path never re-aims the camera (controls disabled → no lookAt), so aim it here, after cam.update
  function aim() { camera.position.copy(camPos); camera.lookAt(camTgt); app.controls.target.copy(camTgt); }

  function start() {
    if (active) return;
    app.ui.closeCard(false); app.ui.closeMenu && app.ui.closeMenu();
    active = true; greeted = []; paused = false;
    camPos.copy(camera.position); camTgt.copy(app.controls.target);
    app.ui.setMode('traveller');
    if (!active) return; // a mode listener vetoed
    document.body.classList.add('journey-on');
    bar.classList.add('on'); T.visible = true;
    app.cam.setFollow(follow);
    enterLeg(0);
  }
  function stop(opts = {}) {
    if (!active) return;
    active = false; G = null; leg = -1; fin = -1;
    app.cam.setFollow(null);
    for (const p of [...pinned]) pin(p, false);
    bubble.classList.remove('on'); bar.classList.remove('on'); veil.style.opacity = '0';
    document.body.classList.remove('journey-on');
    app.ui.banner(null);
    // back to the market, in the neutral travelling robe
    for (const r of Object.values(rigs)) { r.p.mesh.visible = false; setDissolve(r, 0, false); if (r.food) r.food.visible = false; if (r.khata) r.khata.visible = false; }
    cur = rigFor('neutral'); nxt = null; cur.p.mesh.visible = true;
    T.position.copy(idlePos); T.rotation.y = yaw = idleYaw;
    sparkle.points.visible = false;
    if (!opts.silent) {
      returning = true; app.cam.home().then(() => { returning = false; });
      if (app.ui.mode() === 'traveller') app.ui.setMode('explore');
    }
  }
  app.ui.onMode((m) => { if (active && m !== 'traveller') stop({ silent: true }); });

  // ---------------------------------------------------------------- per frame
  const pos = V(), tan = V(), tmp = V();
  function update(time, dt) {
    if (!active) { if (returning && !app.controls.enabled) camera.lookAt(app.controls.target); idle(time); return; }
    if (sparkle.points.visible) { sparkle.update(time); if (time > sparkleUntil) sparkle.points.visible = false; }
    if (fin >= 0) {
      if (!paused) fin += dt;
      cur.p.mesh && kit.human.pose(cur.p.B, 'idle', time);
      if (fin > FIN) stop(); else aim();
      return;
    }
    if (!paused) {
      if (t < T_CROSS && t + dt >= T_CROSS && !loaded && performance.now() - holdT0 < HOLD_MAX) t = T_CROSS - 1e-4; // wait for the region
      else t += dt;
    }
    if (t >= T_END) { if (leg + 1 < REGION_ORDER.length) enterLeg(leg + 1); else { startFin(); return; } }
    const B = cur.p.B;
    let k = 1 - Math.exp(-dt * 5);
    veil.style.opacity = '0';

    if (t < T_CROSS) { // ---- hop: camera arcs to the gate shot; the traveller waits just outside
      const u = ease(clamp01(t / T_CROSS));
      const dist = hopFromP.distanceTo(G.crossCam);
      camPos.lerpVectors(hopFromP, G.crossCam, u); camPos.y += Math.sin(Math.PI * u) * Math.min(dist * 0.3, 120);
      camTgt.lerpVectors(hopFromT, G.crossTgt, u);
      T.position.copy(G.crossA); T.rotation.y = yaw;
      kit.human.pose(B, 'idle', time);
      k = 0;
    } else if (t < T_GLIDE) { // ---- cross: 8 m through the gate, morph at the border
      const u = (t - T_CROSS) / (T_GLIDE - T_CROSS);
      pos.lerpVectors(G.crossA, G.crossB, u); ground(pos);
      T.position.copy(pos); T.rotation.y = yaw = Math.atan2(G.dir.x, G.dir.z);
      walkT += dt * 1.5; kit.human.pose(B, 'walk', walkT);
      desPos.copy(G.crossCam); desTgt.copy(G.crossTgt).lerp(tmp.copy(pos).setY(pos.y + 1.15), 0.5);
      morph(time, t - MORPH_AT);
    } else if (t < T_APPROACH) { // ---- glide along the road in, soft dip in the middle
      if (nxt) finishMorph();
      const u = (t - T_GLIDE) / (T_APPROACH - T_GLIDE);
      samplePath(ease(u), pos, tan);
      T.position.copy(pos); yaw = lerpAngle(yaw, Math.atan2(tan.x, tan.z), 1 - Math.exp(-dt * 10)); T.rotation.y = yaw;
      walkT += dt * 1.6; kit.human.pose(B, 'walk', walkT);
      desPos.copy(pos).addScaledVector(tan, 7.5).addScaledVector(G.side, 1.5);
      desPos.y = Math.max(pos.y, surf(desPos.x, desPos.z)) + 2.6; desTgt.copy(pos).setY(pos.y + 1.25);
      k = 1 - Math.exp(-dt * 7);
      const dip = Math.sin(Math.PI * clamp01((t - (T_GLIDE + 0.6)) / 0.3));
      veil.style.opacity = (0.55 * dip).toFixed(3);
    } else if (t < T_GREET) { // ---- approach: walk to the stand; camera at standCam, home behind him
      if (!apFromSet) { apFromSet = true; apFromP.copy(camPos); apFromT.copy(camTgt); }
      const u = (t - T_APPROACH) / (T_GREET - T_APPROACH);
      pos.lerpVectors(G.apStart, G.stand, smooth(u * 1.08) * 0.97 + u * 0.03); ground(pos);
      tan.subVectors(G.stand, G.apStart).setY(0).normalize();
      T.position.copy(pos); yaw = lerpAngle(yaw, Math.atan2(tan.x, tan.z), 1 - Math.exp(-dt * 8)); T.rotation.y = yaw;
      walkT += dt * 1.5 * (u < 0.9 ? 1 : 0.4); kit.human.pose(B, 'walk', walkT, { amp: u < 0.92 ? 1 : Math.max(0, (1 - u) / 0.08) });
      const c = smooth((t - T_APPROACH) / 1.3);
      greetTgt(tmp, 0);
      camPos.lerpVectors(apFromP, G.scam, c); camTgt.lerpVectors(apFromT, tmp, c);
      k = 0;
    } else { // ---- greet: turn to the camera, gesture, speech bubble
      const g = t - T_GREET;
      const G2 = app.regions.content(G.id).GREETING || {};
      const toCam = Math.atan2(camera.position.x - T.position.x, camera.position.z - T.position.z);
      yaw = lerpAngle(yaw, toCam, 1 - Math.exp(-dt * 7)); T.rotation.y = yaw;
      T.position.copy(G.stand);
      const gest = G2.gesture && kit.human.ANIMS[G2.gesture] ? G2.gesture : 'wave';
      kit.human.pose(B, gest, Math.max(0, g - 0.35));
      if (cur.food) cur.food.scale.setScalar(HANDS_BUSY[gest] ? Math.max(0.001, 1 - smooth(g / 0.3)) : 1);
      if (gest === 'khata') { const kh = khataFor(cur); kh.visible = true; kh.scale.set(1, 0.7 * smooth((g - 0.3) / 0.5) + 0.001, 1); }
      greetTgt(tmp, smooth(g / 2.5));
      desPos.copy(G.scam).lerp(V(G.stand.x, G.stand.y + 1.7, G.stand.z), 0.3 * smooth(g / 2.5)); desTgt.copy(tmp);
      k = 1 - Math.exp(-dt * 4);
      if (g > 0.3) {
        if (!bubble.classList.contains('on')) { if (!greeted.includes(G.id)) greeted.push(G.id); }
        placeBubble();
      }
    }
    if (k > 0) { camPos.lerp(desPos, k); camTgt.lerp(desTgt, k); }
    aim();
  }

  // stand shot target: between the home (behind him) and his head; higher in portrait so he stands low in the frame
  // and the speech bubble fits above his head
  function greetTgt(out, k) {
    out.set(G.home.x, G.home.y + 2.5, G.home.z).lerp(V(G.stand.x, G.stand.y + 1.4, G.stand.z), 0.4 + 0.25 * k);
    if (portrait()) out.y += 0.9 + 0.3 * k;
    return out;
  }

  function morph(time, m) {
    if (!nxt) return;
    const u = m / MORPH;
    if (u < 0) { setDissolve(nxt, 0, true); nxt.p.mesh.visible = false; return; }
    if (!burstDone) {
      burstDone = true;
      tmp.copy(T.position); tmp.y += 1.1;
      sparkle.points.visible = true; sparkle.burst(tmp, '#ffd27a', 40, 2.6); sparkleUntil = time + 2.4;
    }
    nxt.p.mesh.visible = true;
    kit.human.copyPose(cur.p.B, nxt.p.B);
    const d = smooth(u);
    setDissolve(cur, d, false); setDissolve(nxt, d, true);
    // food: old shrinks over 0.3 s, new pops over 0.4 s at the end of the morph
    const ms = m;
    if (cur.food) { const s = Math.max(0.001, 1 - smooth(ms / 0.3)); cur.food.scale.setScalar(s); cur.food.visible = s > 0.002; }
    if (nxt.food) { const s = Math.max(0.001, pop((ms - (MORPH - 0.4)) / 0.4)); nxt.food.scale.setScalar(s); nxt.food.visible = ms > MORPH - 0.4; }
    if (u >= 1) finishMorph();
  }

  function idle(time) {
    const show = app.ui.mode() !== 'ceremony' && camera.position.distanceTo(idlePos) < 190;
    T.visible = show;
    if (!show) return;
    kit.human.pose(cur.p.B, 'idle', time);
    T.rotation.y = idleYaw + 0.45 * Math.sin(time * 0.11) * Math.sin(time * 0.037 + 1);
  }

  // ---------------------------------------------------------------- URL: ?journey starts it once the intro is over
  if (params.has('journey')) {
    const go = () => setTimeout(() => start(), 300);
    if (app.ui.mode() === 'explore') go(); else { const off = app.ui.onMode((m) => { if (m === 'explore') { off(); go(); } }); }
  }

  return {
    get active() { return active; },
    start, stop, update,
    onAction(act) { if (act === 'start') start(); },
    /** {active, leg, region, phase, t, greeted:[ids], greetings:n} */
    state() {
      const phase = !active ? 'idle' : fin >= 0 ? 'fin' : t < T_CROSS ? 'hop' : t < T_GLIDE ? (nxt && t >= MORPH_AT ? 'morph' : 'cross') : t < T_APPROACH ? 'glide' : t < T_GREET ? 'approach' : 'greet';
      return { active, leg, region: leg >= 0 ? REGION_ORDER[leg] : null, phase, t: +t.toFixed(2), loaded, greeted: [...greeted], greetings: greeted.length, rigs: Object.keys(rigs).length };
    },
    // test hooks (journey.mjs): jump to a leg / time, freeze time for screenshots
    goto(i, tt = 0) {
      if (!active) start();
      if (!active) return;
      fin = -1; nxt = null;
      cur = rigFor(i > 0 ? REGION_ORDER[i - 1] : 'neutral');
      enterLeg(i); t = tt;
      if (tt >= T_CROSS) { camPos.copy(G.crossCam); camTgt.copy(G.crossTgt); }
    },
    pause(on) { paused = !!on; },
  };
}
