// 民族 · ستة شعوب — boot, frame loop, App (contracts typedef), URL params, window.__dbg / __ready.
// Boot order: renderer → world/sky → regions (far proxies) → features → intro.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MARKET, WORLD, ALL_IDS, TIERS, DPR } from './contracts.js';
import { applyI18n } from './i18n.js';
import { U, heightAt, biomeAt, createWorld, createBlobs } from './engine/world.js';
import { createSky, installGrade } from './engine/sky.js';
import { createPerf } from './engine/perf.js';
import { createAudio } from './engine/audio.js';
import { createCameraRig } from './engine/camera.js';
import { createRegions } from './engine/regions.js';
import { createPicking } from './engine/picking.js';
import { createUI } from './engine/ui.js';

applyI18n(document);
installGrade(); // before any shader compiles
const params = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560 || params.get('q') === 'low';
const HIGH = !MOBILE;
const $ = (s) => document.querySelector(s);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const solo = params.get('solo');
const troupeId = params.get('troupe');
const extra = solo === 'stub' || troupeId === 'stub' ? ['stub'] : [];

// ---------------------------------------------------------------- renderer / scene / camera
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !HIGH, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = HIGH ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, WORLD.cameraFar);
const isPortrait = () => innerHeight > innerWidth;

let composer = null, bloom = null;
const perf = createPerf({ renderer, params, MOBILE, HIGH, onDpr: () => resize() });

// ---------------------------------------------------------------- world + sky
const world = createWorld({ MOBILE, HIGH });
scene.add(world.group);
const sky = createSky({ scene, renderer, MOBILE, HIGH, tier: perf.tier });
sky.init(params.has('night') ? 1 : 0);
// tier 0 has no shadow map → soft blob shadows under people / riders / heroes (1 draw call; regions register their rigs + crowds)
const blobs = createBlobs(MOBILE ? 128 : 96);
scene.add(blobs.mesh); blobs.setOn(perf.tier === TIERS.LOW);

// ---------------------------------------------------------------- App
const loopFns = new Set();
const app = {
  THREE, scene, camera, renderer, params, MOBILE, HIGH, U, heightAt, biomeAt,
  tier: () => perf.tier,
  blobs,
  world: {
    setNight: (n, d) => { sky.setNight(n, d); app.ui && app.ui.syncTime(); }, night: () => sky.night(),
    flash: (c, k) => sky.flash(c, k), setFogMul: (k) => sky.setFogMul(k), setOverview: (on) => sky.setOverview(on),
  },
  audio: createAudio(),
  loop: { add: (fn) => loopFns.add(fn), remove: (fn) => loopFns.delete(fn) },
  features: {},
};
app.ui = createUI(app);
app.cam = createCameraRig({ camera, canvas, heightAt, MOBILE, layout: app.ui.layout, cardDims: app.ui.cardDims, regions: () => app.regions });
app.controls = app.cam.controls;
app.regions = await createRegions(app, { solo, extra });
app.picking = createPicking({
  camera, canvas, MOBILE, regions: app.regions,
  canTap: () => app.ui.mode() !== 'intro',
  onTap: ({ id, h }) => {
    if (id) { app.ui.openCard(id, { h }); return; }
    if (app.ui.current()) app.ui.closeCard();
    else if (app.ui.menuOpen()) app.ui.closeMenu();
    else app.picking.shimmer();
  },
});
app.cam.onFlightStart((id) => app.regions.ensure(id));
// far proxies (built lazily by regions.warm) are tappable too: they open the region's home card
app.regions.onFar = (id, g) => {
  const C = app.regions.content(id).CARDS;
  if (id !== 'market' && id !== 'stub' && C && C.home) app.picking.add(g, `${id}.home`, { radius: 14, far: id });
};
world.setTier(perf.tier);
perf.onTier((t) => {
  app.regions.setTier(t); world.setTier(t); sky.setShadows(t > TIERS.LOW); blobs.setOn(t === TIERS.LOW);
  if (t < TIERS.HIGH && composer) { composer.dispose(); composer = null; bloom = null; sky.setBloom(null); }
});

// ---------------------------------------------------------------- features (stubs in W1; never break the dock)
{
  const names = ['ceremony', 'traveller', 'compare', 'music', 'tour', 'traffic'];
  const mods = await Promise.allSettled(names.map((n) => import(`./features/${n}.js`)));
  const make = { ceremony: 'createCeremony', traveller: 'createTraveller', compare: 'createCompare', tour: 'createTour', traffic: 'createTraffic' };
  if (mods[3].status === 'fulfilled') { try { app.features.music = mods[3].value.createMusic(app.audio, app); } catch (e) { console.warn('[main] createMusic failed', e); } }
  names.forEach((n, i) => {
    if (!make[n]) return; // music: createMusic above
    let f = null;
    if (mods[i].status === 'fulfilled') { try { f = mods[i].value[make[n]](app); } catch (e) { console.warn(`[main] ${make[n]} failed`, e); } }
    else console.warn(`[main] features/${n}.js failed`, mods[i].reason);
    app.features[n] = f || { active: false, start() {}, stop() {}, open() {}, close() {}, dockPress() {}, state: () => ({}) };
  });
}

// ---------------------------------------------------------------- post (desktop tier 2 only)
if (perf.tier === TIERS.HIGH) {
  const rt = new THREE.WebGLRenderTarget(innerWidth * perf.pr, innerHeight * perf.pr, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.55, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  sky.setBloom(bloom);
}

// ---------------------------------------------------------------- start pose
function poseOf(id) {
  if (!id || id === 'market') {
    const hv = MARKET.homeView, p = isPortrait() && hv.posP ? hv.posP : hv.pos;
    return { pos: V(p[0], p[1] + heightAt(p[0], p[2]), p[2]), tgt: V(hv.tgt[0], hv.tgt[1] + heightAt(hv.tgt[0], hv.tgt[2]), hv.tgt[2]) };
  }
  return app.cam.regionView(id);
}
const startId = solo || (ALL_IDS.includes(params.get('region')) ? params.get('region') : null);
const home = poseOf(startId);
camera.position.copy(home.pos); app.controls.target.copy(home.tgt);

// ---------------------------------------------------------------- frame loop
const clock = new THREE.Clock();
let time = 0, audioTick = 0, lastActive = performance.now(), lastRender = 0, wasIdle = false;
const dtMax = params.has('test') ? 0.6 : 0.05;
// idle throttling (PLAN §3.1): nothing moved for 2 s (no input, flight, follow, feature run) → render at 30 fps
const poke = () => { lastActive = performance.now(); };
for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, poke, { passive: true, capture: true });
const lastPos = new THREE.Vector3(), lastQuat = new THREE.Quaternion();
const FEATS = ['ceremony', 'traveller', 'compare'];
function busy() {
  const f = app.features;
  return app.cam.flying || app.cam.inIntro || (f.ceremony && f.ceremony.active) || (f.traveller && f.traveller.active) || (f.compare && f.compare.active) || (f.tour && f.tour.active && !f.tour.paused);
}
function frame() {
  const now = performance.now();
  const idle = !params.has('test') && now - lastActive > DPR.idleAfterSec * 1000;
  if (idle !== wasIdle) { wasIdle = idle; perf.pauseProbe(idle); }
  if (idle && now - lastRender < 1000 / DPR.idleFps - 4) return;
  lastRender = now;
  const dt = Math.min(clock.getDelta(), dtMax);
  time += dt;
  U.time.value = time;
  perf.begin();
  app.cam.update(dt);
  sky.update(dt, camera, app.controls.target);
  const n = U.night.value;
  app.regions.update(time, dt, n);
  for (const k of FEATS) {
    const f = app.features[k];
    if (f && f.update) { try { f.update(time, dt); } catch (e) { console.warn(`[main] ${k}.update failed`, e); f.update = null; } }
  }
  for (const fn of loopFns) { try { fn(time, dt); } catch (e) { console.warn('[main] loop fn failed', e); loopFns.delete(fn); } }
  blobs.update(camera);
  // W4: one world soundtrack (features/music.js), nothing switches with the camera's region any more
  if (app.audio.unlocked && !app.audio.muted && (audioTick -= dt) <= 0) { audioTick = 0.5; app.audio.update(dt); }
  if (composer && perf.tier === TIERS.HIGH) composer.render(); else renderer.render(scene, camera);
  perf.end(dt);
  if (busy() || camera.position.distanceToSquared(lastPos) > 1e-6 || Math.abs(camera.quaternion.dot(lastQuat)) < 0.999999) poke();
  lastPos.copy(camera.position); lastQuat.copy(camera.quaternion);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  camera.fov = isPortrait() ? 58 : 45;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) { composer.setPixelRatio(perf.pr); composer.setSize(w, h); }
  sky.starMat.uniforms.uPR.value = perf.pr;
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));
resize();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) renderer.setAnimationLoop(null);
  else { clock.getDelta(); renderer.setAnimationLoop(frame); }
});
// iOS Safari: block page pinch-zoom (OrbitControls still gets the touches on the canvas)
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// ---------------------------------------------------------------- debug
perf.setHudExtra(() => app.regions.summary() + `  mode ${app.ui.mode()}`);
if (params.has('debug')) {
  window.__dbg = {
    app, renderer, scene, camera, controls: app.controls,
    openCard: (id) => app.ui.openCard(id), closeCard: () => app.ui.closeCard(),
    pickAt: (x, y) => app.picking.pickAt(x, y), pickNear: (x, y) => app.picking.pickNear(x, y),
    hotspots: () => app.picking.hotspots().map((h) => ({ id: h.id, region: h.regionId, pos: app.picking.hotspotPos(h, V(0, 0, 0)).toArray().map((v) => +v.toFixed(2)) })),
    regions: { state: () => app.regions.state(), ensure: (id) => app.regions.ensure(id) },
    flyToRegion: (id, o) => app.cam.flyToRegion(id, o), setNight: (n, d) => app.world.setNight(n, d),
    perf: () => perf.perf(),
    get ceremony() { return app.features.ceremony; }, get traveller() { return app.features.traveller; }, get compare() { return app.features.compare; }, get tour() { return app.features.tour; },
  };
}

// ---------------------------------------------------------------- start
renderer.compile(scene, camera);
renderer.setAnimationLoop(frame);
const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);
await fontsReady;
function endIntro() {
  $('#title').classList.add('show', 'docked');
  $('#skip').classList.add('gone');
  // a feature (ceremony via ?ceremony / sync start, traveller…) may already own the screen: never re-show the dock over it
  if (app.ui.mode() === 'intro') app.ui.setMode('explore');
  if (app.ui.mode() === 'explore') { app.ui.setDock(true); app.ui.hint(12000); }
  perf.startProbe();
}
$('#loader').classList.add('gone');
window.__ready = true;
if (params.has('skip') || startId) { app.cam.finishIntro(); endIntro(); }
else {
  $('#skip').addEventListener('click', () => app.cam.finishIntro());
  setTimeout(() => $('#title').classList.add('show'), 900);
  app.cam.startIntro(MOBILE ? WORLD.intro.durMobile : WORLD.intro.dur, home).then(endIntro);
}
// region modules + far proxies: imported after the first interactive frame, nearest first (PLAN §3.1)
requestAnimationFrame(() => app.regions.warm());
