# minzu-world — build plan

Static Three.js r170 site (importmap, no bundler) on GitHub Pages: six regions + a central market in one world, the 盛典 live ceremony, the traveller, comparison mode. Mobile first. Source of truth for every shared number/name: **`src/contracts.js`** (lead-owned, read-only for agents). Rules: HANDOFF §3 (restated in `briefs/00-common.md`).

## 0. Key numbers

| | |
|---|---|
| World | ~700 m across (content), terrain ±1000 m, outer mountain ring r 400–900 |
| Regions (centre world x,z / R) | 维吾尔 (-225,-95)/75 · 蒙古 (45,-265)/85 · 汉 (205,95)/75 · 回 (-20,-110)/45 · 藏 (-190,150)/80 · 满 (215,-135)/70 · 集市 (0,0)/30 |
| Phone budget (LOW-END FIRST, see §3.1) | ≤ 90 draw calls (hard 120) incl. shadow pass, ≤ 250k tris, start DPR 1.0 (range 0.6–1.25), start tier 0 and climb only if fast |
| Desktop budget | ≤ 400 calls, ≤ 2M tris, DPR ≤ 1.5, bloom |
| Per full region | phone ≤ 25 calls / 70k tris (lod 0), ≤ 10 / 25k (lod 1); far proxy ≤ 2 / 3k |
| Ceremony | 90 s: countdown 0–10 · opening 10–12 · six processions S = 12 + 10k (Uyghur, Mongol, Han, Hui, Tibetan, Manchu) · finale ring 72–84 · close 84–90; 120 BPM grid from t = 10 |
| Sync | ntfy.sh SSE + POST, start scheduled at a whole server second ≥ 6 s ahead, clock offset from same-origin `Date` header, late joiners seek |

## 1. Done (world)

All of HANDOFF §2.3 working on 375×667, 390×844, 412×915, 844×390 and desktop: six regions at menggu-steppe richness, market with mixed crowd, every object tappable (no visible markers), cards (sheet/side/desk), travel menu, compare mode, traveller journey, ceremony synced on ≥ 3 simulated clients + one real ntfy.sh test, offline local ceremony, budgets met in `?q=low` on every region and during the finale, zero console errors, all visible text zh/pinyin/ar (language-QA'd).

## 2. World layout

Axes: +x east, −z north, metres. Region-local coords = world − centre (no rotation). Roughly geographic: Hui is the inner "north-central" quarter next to the market; five outer regions on a ring at 226–269 m. Gaps between regions ≥ 37 m (all filled by blend + wild terrain).

```
                    N (−z)
          menggu (45,-265) R85
   weiwuer          hui (-20,-110) R45         man (215,-135) R70
 (-225,-95) R75             market (0,0) R30
                                               han (205,95) R75
        zang (-190,150) R80
```

- **Market**: paved plaza r 24, empty stage r 14 (ceremony floor), finale ring r 11, stalls in r 17–24 with six 4.5 m entry lanes at each region's `ring` bearing (Uyghur 266°, Mongol 26°, Man 86°, Han 146°, Tibetan 206°, Hui 326° — evenly 60° apart, ≤ 31° from the true bearings). Roads (`ROADS`) start in those lanes and run to each region's `gate`; inside, `roadIn` continues to the region plaza.
- Per region `contracts.REGIONS[id]`: `gate` (border crossing), `home` (landmark), `stand`/`standCam` (traveller greeting shot with the home behind), `homeView` (travel-menu camera; `posP` portrait), `compare` anchors (six themes), `features` (terrain). Validated: gate→stand ≤ 30 m except Mongol (66 m — the journey glides it), home is 12–20 m behind `stand` within 5° of the camera axis.
- Elevations: market 0, Uyghur 0, Han −1 (lowland), Mongol 2, Hui 3, Manchu 4, Tibetan 14 (the road climbs ~6 %).

### 2.1 Terrain — one `heightAt(x, z)` (engine/world.js)
1. `levelField(p)` = inverse-square-distance blend of region levels (`k_i = 1/max(1, d_i − R_i)²`, market included) → smooth plateaus/slopes between regions.
2. `w_i = 1 − ss(R_i, R_i + blend_i, d_i)`; `w_0 = max(0, 1 − Σw_i)` (wild). `h = (Σ w_i·(level_i + relief_i(local)) + w_0·(levelField + wild(p))) / (Σ w_i + w_0)`.
3. Relief per biome (local coords, amplitude 0 at the region's `flat` pads): `steppe` = menggu-steppe `baseHeight` first terms (`fbm(x·0.011)·7 + fbm(x·0.045)·1`, × `0.1 + 0.9·ss(9, 40, r)`) without the far hills; `oasis` = flat, dunes outside r 55; `watertown` = ±0.3 m; `loess` = gentle 1.5 m; `plateau` = 3 m rolling; `snowforest` = 4 m hills outside the clearing; `market` = flat; `wild(p)` = 2.5 m fbm.
4. Features (contracts `Feature`), applied after the blend in this order: hill, dunes, ridge, peaks (add) → flat / flatRect / paddy (flatten to level + dy with `edge` smoothstep) → lake (menggu basin, level = 0.35·mean + 0.65·min of rim − 0.35), canal (vertical stone-bank channel, water 0.6 m under bank), river (soft banks, frozen 0..1) → roads (flatten to the road's own smoothed profile within 2.5 m, soft to 6 m).
5. Outer ring `r > 400`: bearing-dependent mountains (N steppe hills 40 m; NE forested 60 m; E/SE Jiangnan green hills 35 m; S 40 m; SW Himalaya 150–220 m snow; W/NW Tianshan 120–180 m snow over desert foothills; NNW loess 60 m), smooth in bearing.
6. Precompute per-feature world bounding circles; heightAt must cost < 2 µs average (it is called ~200k times at boot).

### 2.2 Terrain meshes
- **Base**: one grid ±1000 m, radial density `map(u) = 1000·u·(0.22 + 0.78u²)` (desktop 256², phone 160²). Vertices inside a region disc's inner radius are sunk 3 m.
- **Region discs**: one polar grid per region + market (radius R + 0.6·blend, rings `r_k = Rd·(k/K)^1.6`; desktop K 96 × 192 segs, phone 56 × 112), built at boot for all seven (terrain is never lazy), `polygonOffset(−1, −2)`. Same shader as the base so the overlap band is invisible.
- **Shader**: colour from world xz per fragment — biome weights (uniform arrays: centre, R, blend, 3 palette colours each), baked **splat** `DataTexture` (desktop 1024², phone 512² over ±512 m; R = road/worn, G = paving, B = snow, A = wet) + noise + slope rock + altitude snow (peaks `snowline`) + night tint (`U.night`). Red striations for `redrock`, grey-brown for `helan`.
- **Water**: all lakes/canals/rivers/paddies → one merged water mesh (menggu water shader: sky colours from `U.zenith/U.horizon`, ripples, fresnel) + one merged ice mesh. ≤ 2 calls.
- **Wild cover**: one instanced grass mesh in the gaps (desktop 30k, phone 6k blades), avoids roads (splat R) and region discs.

### 2.3 Sky & atmosphere (engine/sky.js)
menggu sky dome (radius 1400), stars, moon, cloud layer in-shader. Sun: `WORLD.sunDir` (golden afternoon, WNW). Atmosphere profile per biome, blended by `biomeAt(camera)`: horizon/zenith/fog colour + density + hemi colours (oasis warm haze, steppe menggu gold, watertown soft mist, loess warm, plateau deep-blue clear, snowforest cold white, market gold). Night (0..1) shared, 3.2 s transition (menggu `applyNight`). Overview mode → fog `WORLD.fog.overview`.

## 3. Rendering, LOD, perf

- **Detail tiers** (`TIERS`): 2 desktop (bloom, PCFSoft 2048 shadows), 1 phone (no post, PCF 1024 shadows within 40 m), 0 struggling phone (no shadows, cover × 0.6). `ctx.tier` at create, `ctx.onTier(cb)` for runtime drops (shrink `InstancedMesh.count`, hide `detail`).
- **Adaptive DPR** (`DPR`): probe every 2.5 s after the intro; < 42 fps → DPR −0.25 down to min; at min and < 30 fps → tier −1; > 58 fps → DPR +0.25 (max twice). `?noadapt` disables.
- **Region loader** (engine/regions.js), distances = camera ground distance to centre − R (`LOD`): all seven `createFar` built at boot (silhouettes, ≤ 3 calls each). `create` starts at `preload` (and at the start of any flight towards the region), `ctx.idle()` spreads it over frames; full shown < `show`, hidden > `hide` (far proxy shown instead); disposed after 45 s hidden when over `maxFull` (phone 2, desktop 4, nearest win). `view.lod` = 0 within R + 30, else 1 (region hides `group.userData.detail`). Camera altitude > 250 (overview) → all full regions hidden. Pinned regions (traveller/compare/ceremony) stay. Market is always full within 200 m, far beyond.
- **Draw-call/triangle budgets**: `contracts.BUDGET`. Count with `renderer.info.autoReset = false`, reset at frame start, so shadow + post passes are included.
- **Shared materials / instancing rules** (every agent):
  1. Static buildings of a region merge into ≤ 4 meshes (kit `Batch`: opaque vertex-colour, atlas-textured, alpha-cut foliage, night-emissive).
  2. Anything repeated ≥ 4× is one `InstancedMesh` per kind (trees, lanterns, flags, rice, stones, yaks, sheep…).
  3. People: crowds via kit `createCrowd` (one instanced, vertex-animated mesh per crowd); `SkinnedMesh` rigs only for ≤ 6 hero characters per region on phones (≤ 12 desktop).
  4. Materials from kit `mat.*` caches; ≤ 12 distinct materials per region; never clone a material per object.
  5. No extra lights on phones (hemi + sun only). Lanterns/windows = `mat.night()` emissive (+ desktop bloom); at most one PointLight per region on desktop.
  6. `castShadow` only on hero static meshes and hero characters near the camera; `receiveShadow` on ground-level merged meshes.
  7. Textures: canvas-generated, ≤ 1024² desktop / ≤ 512² phone, ≤ 8 MB per region; no image files > 256 KB, none needed.
  8. Every compare target and every hotspot target is its own small Object3D (≤ 4 meshes) — never part of a merged town mesh — so it can be framed and highlighted.


### 3.1 Low-end phones are the baseline (lead decision, binding)
Many in the audience have old/cheap phones (think 4-year-old Android, Mali-G52/Adreno 506 class, 3 GB RAM). Optimise for them first; desktop gets extras.
- **Start low, climb**: phones boot at tier 0 (no shadows, no post, cover × 0.6, crowd caps below) and DPR 1.0. After the intro, if the probe sees ≥ 55 fps for 5 s, raise DPR (max 1.25) and then tier 1. Drops still happen at < 40 fps. Desktop starts at tier 2.
- **Phone caps**: `maxFull` = 1 region + market; market crowd ≤ 30 members on tier 0 (≤ 45 tier 1), single-culture crowds where possible (mixed crowds ×2 tris: use kit `seg: 4`); ceremony troupes ≤ 6 performers on phones, fireworks ≤ 1200 live particles, ≤ 12 simultaneous audio voices; hero SkinnedMesh rigs ≤ 3 per region on phones.
- **Idle throttling**: when nothing moves on screen for 2 s (no input, no flight, no ceremony), render at 30 fps; when the tab is hidden, stop rendering. Saves battery/heat on phones.
- **Download**: region modules are dynamic `import()`ed when first needed (not at boot); boot payload (our code + content, excl. three.js CDN) ≤ 400 KB; no image/audio files (all procedural); first interactive frame ≤ 5 s on the throttled test.
- **Memory**: dispose geometry/materials/textures of unloaded regions; GPU textures ≤ 48 MB total on phones; no per-frame allocations in update loops (reuse vectors).
- **Shaders**: `mediump` where possible on phones; no per-pixel loops; terrain shader ≤ 4 texture fetches on tier 0.
- **Test gate**: `perf.mjs` also runs with CDP `Emulation.setCPUThrottlingRate {rate: 4}` at 360×640, DPR 2, `?q=low`; report calls/tris/frame-time. Nothing ships over the phone budget.

## 4. Files and owners

```
minzu-world/
  index.html  css/style.css  .nojekyll  time.txt            core (time.txt → ceremony)
  css/ceremony.css                                          ceremony   (core creates empty + links it)
  css/journey.css                                           journey    (core creates empty + links it)
  PLAN.md  briefs/*  src/contracts.js                       lead
  src/main.js  src/i18n.js                                  core
  src/engine/world.js sky.js camera.js regions.js picking.js ui.js perf.js audio.js    core
  src/kit/geo.js rig.js human.js costumes.js crowd.js horse.js cover.js mat.js tex.js fx.js props.js   kit
  kit-gallery.html                                          kit (dev page: every kit asset, all six costumes, crowd anims)
  src/regions/stub.js                                       core (contract proof; NOT loaded once a real module exists)
  src/regions/<id>.js + src/regions/<id>/**                 region-<id>   (core writes a stub <id>.js)
  src/content/<id>.js                                       region-<id>   (core writes a stub pre-filled from research)
  src/regions/market.js + src/regions/market/**  src/content/market.js        market (core stubs)
  src/features/ceremony.js sync.js fireworks.js music.js  src/content/ceremony.js   ceremony (core stubs ceremony.js, music.js, content)
  src/features/traveller.js compare.js  src/content/traveller.js              journey (core stubs all three)
Minzu/tools/world/ (outside the repo; playwright-core installed in Minzu/tools/node_modules)
  lib.mjs shots.mjs taptest.mjs perf.mjs with-lock.sh       core
  ntfy-mock.mjs ceremony-sync.mjs                           ceremony
  journey.mjs                                               journey
```
No file names starting with `_` (GitHub Pages/Jekyll; `.nojekyll` anyway). Screenshots go to `Minzu/.shots/world/<agent>/` (outside the repo).

## 5. Module contracts (full JSDoc in contracts.js)

### 5.1 Region module `src/regions/<id>.js`
```js
export async function create(ctx)        // → RegionInstance { group, update(time, dt, night, view), hotspots, compareTargets, onAction?, dispose? }
export function createFar(ctx)           // → { group, update? }   static silhouettes, ≤ BUDGET.far
export function createTroupe(ctx, opts)  // → Troupe (ceremony); pure function of TroupeState times
```
- Extends the menggu plug-in contract `create(ctx) → {group, update(time, dt, night), hotspots:[{key,target,offset}]}` with `view`, `compareTargets`, `createFar`, `createTroupe`. Troupes and far proxies are separate exports so the ceremony and the overview never force a full region build. Cards are static data in `content/<id>.js` (imported at boot), not returned by `create`.
- The loader places `group` at the region centre (y = 0); children use local x/z and `ctx.hl(lx, lz)` for y.
- `ctx` = `RegionCtx` (THREE, id, center, layout, heightAt, hl, U, MOBILE, HIGH, tier, onTier, kit, audio, idle, camera, renderer).
- Hotspot keys = `CARDS` keys of the region's content file. Pick mapping: `target` subtree, `userData.hotspot`, or `InstancedMesh.userData.hotspotFor(i)`; stray hits → nearest hotspot ≤ 9 m.
- A failing module never breaks the site: loader wraps import/create/update in try/catch (menggu `Promise.allSettled` pattern) and keeps the far proxy.

### 5.2 Content `src/content/<id>.js`
```js
export const CARDS = { key: { zh, py, ar, szh, spy, sar, theme?, actions?, src? } }   // ≥ 10 per region; one card per theme
export const COMPARE = { home: { zh, py, ar, card }, food, clothing, music, festival, sport } // mini-card line ≤ 12 chars
export const GREETING = { zh, py, ar, arMeaning, gesture }   // shown as zh + pinyin + Arabic only (no native script)
export const TRAVELLER = { food: { key, zh, py, ar } }     // key = kit props food key
export const TROUPE = { zh, py, ar }                          // ceremony banner second line
```
Card format = menggu content.js (title zh/py/ar; one sentence zh ≤ ~30 chars + pinyin + MSA, no trailing period in Arabic). Market: `CARDS`. Traveller/ceremony: `CARDS` + `STR` UI strings. **Every visible string lives in `src/i18n.js` or `src/content/*.js`** (so language QA can check one place).

### 5.3 Kit (`src/kit/*`, consumed via `ctx.kit` or direct import)
`geo` (canvasTex, G shapes, TG/TM transforms, Batch, paint, mergePainted, instanced, scatter, rnd) · `rig` (Rig, ik2, setWorldQuat, basisQuat, track) · `costumes` (`COSTUMES[id].m|f` from research clothing notes) · `human` (`buildPerson(id, {sex, variant, seg, scale})` → `{mesh, B, hands:{L,R}, height}`, `pose(B, name, t, o)` incl. greeting gestures heart/bow/gongshou/khata/wave/hand-chest-bow) · `crowd` (`createCrowd({members, anims, maxCount, seed})` → one InstancedMesh, GPU vertex animation, per-instance culture/costume/colour/anim/phase, built-in anims idle/walk/clap/cheer/sit/play/carry/wave/heart/bow/dance/circle, custom GLSL anims per crowd, `hotspotFor`) · `horse` (menggu buildHorse/poseHorse/attachRider/poseRider + WALK/CANTER/GALLOP) · `cover` (instanced grass/flowers/rocks/trees: poplar, willow, pine, birch, larch, snow/rime variants; wind; far-silhouette variant) · `mat` (cached vc/std/rig materials, `night()` emissive by `U.night`, `foliage()`, `dissolvable()`) · `tex` (canvas patterns per culture + brick/plaster/wood/thatch/tile/snow) · `fx` (smoke/steam Points, sparkle burst, cloth strips for prayer flags/khata/banners, lantern halos) · `props` (hand foods naan/milktea/tanghulu/youxiang/tsampa/saqima, small instruments dutar/dap/morinkhuur/suona/gong/dranyen/handdrum/kouxian, lanterns).

### 5.4 Features — core API `App` (contracts.js typedef)
- `createCeremony(app)` → `{ start(msg|null), stop(), seek(t), dockPress(), active, state() → {t, phase, slot}, update(time, dt) }`; `?troupe=<id>` preview loop must keep working.
- `createSync(app, {onStart, onStop})` → `{ isHost, publishStart() → Promise<msg>, publishStop(), status() → {connected, offsetMs, errMs, server, topic}, serverNow() }`
- `createMusic(audioHub)` → `{ ambient(id, level), scheduleCeremony(audioT0, fromT), stop(), voices }` (assigns `app.audio.music`).
- `createTraveller(app)` → `{ start(), stop(), active, state() }`; `createCompare(app)` → `{ open(theme?), close(), active, theme }`.
- Any feature may implement `onAction(act, cardId)`: core routes a card button to `features[<card namespace>].onAction` for feature cards (`traveller.*`, `ceremony.*`) and to `RegionInstance.onAction` for region cards. Content of `content/traveller.js` / `content/ceremony.js` is registered under the namespaces `traveller` / `ceremony`.
- Core stubs each with the same exports (no-ops) so the dock never breaks.

## 6. UI (engine/ui.js, picking.js, camera.js; port menggu main.js + style.css)

- **Layouts** (menggu breakpoints): `desk` floating card right; `sheet` (portrait phones, w ≤ 720) bottom sheet ≤ 58 % height, scrolls inside, swipe-down closes, never cut off (100dvh + safe-area); `side` (h ≤ 500) side panel, swipe-right closes. Camera view-offset keeps the object centred in the free area (menggu `setViewOffset` + `frameScale`). Card top: region chip (accent bar + region zh · ar).
- **No markers**: `#hotspots` DOM layer only for the **shimmer**: tap on empty ground (no card open) → soft gold sparkle (28 px radial, opacity ≤ 0.55, 1.4 s, no text) at up to 8 on-screen hotspots within 120 m. Tap on empty ground with a card open → close card. No ger part labels (the ger cutaway lists 哈那/乌尼/陶脑… inside the card).
- **Picking** (`PICK`): tap = moved < 12 px touch / 8 px mouse and < 600 ms; rings 0/16/32/48/64 px phone (0/12/24/36/48 desktop), 10 samples per ring; ignore Points/Sprites/Lines; stray hit → nearest hotspot ≤ 9 m; only pickables of loaded regions + market + features; `ray.far` 420.
- **Camera framing** on card open: bounding sphere (or hotspot `radius`), distance `clamp(r·3.8, 6, 36)·frameScale()`, approach = hotspot `view` if given, else 35 % current direction + 65 % outward from the region centre (menggu rule: never look through the big building); y ≥ heightAt + 1.4. Moving targets carry the camera (menggu `trackLast`).
- **Controls**: OrbitControls damping, min 3 / max 220 m, maxPolar 1.45, pan on (ground plane), target clamped to r ≤ 380 m, camera y ≥ heightAt + 1.2.
- **Intro**: loader («加载中 / جارٍ التحميل») → 8.5 s (phone 6 s) flight from `WORLD.intro.from` to `MARKET.homeView`; title 民族 / Mínzú / «ستة شعوب، عالم واحد» / «六个民族 · 一个世界»; skip button 跳过 · تخطٍّ. After the intro the hint line «轻触任何东西来探索 · 拖动旋转视角 / المس أي شيء لاستكشافه · اسحب لتدوير المشهد» for 12 s.
- **Dock** (5 buttons, zh + ar labels, ≥ 44 px): 地图 الخريطة (travel menu) · 对比 مقارنة (compare) · 旅人 المسافر (traveller) · 盛典 المهرجان (ceremony: host → «开幕 · الافتتاح» publishes; others → local preview) · 声音 الصوت. Night toggle (夜晚/黄昏) and 复位 live in the travel menu.
- **Travel menu**: sheet/side panel; mini SVG map with seven dots (UI, not in-world) + seven rows in canonical order (accent dot, zh, pinyin, ar) + market row. Tap → `flyToRegion`: arc flight `clamp(2.5 + dist/150, 3, 5.5)` s, apex 0.35·dist (≤ 160 m), destination preloaded at flight start; arrives at `homeView` (`posP` in portrait).
- **Modes**: intro → explore ⇄ compare | traveller | ceremony (ceremony start pre-empts everything; dock hidden; ✕ leaves locally).
- **Debug** `?debug`: HUD (fps, calls, tris, DPR, tier, regions full/far, geometries, textures) — dev only — and `window.__dbg = { app, renderer, scene, camera, controls, openCard, closeCard, pickAt, pickNear, hotspots(), regions:{state(), ensure()}, flyToRegion, setNight, perf(), ceremony, traveller, compare }`; `window.__ready` after load.
- **URL params**: `skip`, `night`, `q=low`, `noadapt`, `debug`, `test` (dt clamp 0.6), `solo=<id>` (only that region + far proxies, start at its homeView), `region=<id>`, `mode=compare&theme=<t>`, `journey`, `troupe=<id>`, `ceremony=local&t=<s>`, `host=<secret>`, `room=<topic>`, `ntfy=<base>`, and debug-only `hosthash=<hex>`, `clockskew=<ms>`.

## 7. Market (coexistence)
Plaza with mosaic floor (six-colour ring at r 11 = finale ring), six stalls (one per culture, each selling that culture's food: 馕/dried fruit, 奶茶 milk tea + dairy, 糖葫芦 + 饺子, 牛肉面 + 油香, 糌粑 + 酥油茶, 萨其马 + 粘豆包 — no alcohol, no pork shown), a joint band (dutar, 马头琴, 唢呐/drum, 口弦, 扎木聂, 单鼓) playing together, children playing 踢毽子 across cultures, families eating at shared tables, lantern ring that lights at night, one mixed crowd (phone 18, desktop 36) wandering lanes. Tap a person → their culture's clothing card; a stall → that culture's food card; band → market music card. `setCeremony(on)`: crowd → spectator ring r 16–21 facing the centre (clapping on beats), lanes kept clear, stall lanterns up.

## 8. Comparison mode (对比 · مقارنة)
Chip row (six `THEME_LABELS`) at top; tap → `regions.setOverview(true)`, camera rises over 3 s to the overview (portrait: (−5, 620, 330) → target (−5, 0, −40); landscape/desktop: (−5, 430, 300)), fog `overview`. For each region: a soft vertical light shaft (additive cylinder, accent colour, 90 m, gentle pulse) at the `compare[theme]` anchor + emissive pulse on the far proxy; strip of six mini-cards (canonical order, accent edge, zh / pinyin / ar from `COMPARE[theme]`; horizontal scroll on phones). Tap a mini-card → close overview, fly to the region (`ensure`), frame `compareTargets[theme]`, fresnel highlight (additive shell clones of its ≤ 4 meshes) for 4 s, open its card. Switching chips re-targets shafts without moving the camera. ✕ or 对比 again → back to the saved pose. ≤ 2 extra draw calls (6 shafts instanced).

## 9. The traveller (旅人 · المسافر)
Waits idle in the market at `MARKET.traveller` (tappable → traveller card with «出发 · انطلق» action). Journey = six legs in canonical order, ≈ 14.5 s each (≈ 90 s): **hop** 2 s (camera arc to just outside `gate`; traveller placed off-screen) → **cross** 4 s: walks 8 m through the gate; at the border line the **morph** runs 1.2 s: outfit cross-dissolve (two `buildPerson` rigs sharing the pose, `mat.dissolvable` noise edge in gold + 40 sparkles), food in hand swaps (shrink 0.3 s / pop 0.4 s, kit `props.food`), → **glide** 1.5 s (traveller and camera glide along `roadIn`, soft 0.3 s dip) to 8 m before `stand` → **approach** 4 s walk to `stand` with the camera at `standCam` so the region's **home is behind them** → **greet** 3 s: turns to camera, `GREETING.gesture`, speech bubble (zh large, pinyin, Arabic pronunciation + meaning; no native script). Tap = skip to next leg; ✕ ends. Default traveller: young man (open question). Pins the current + next region. ≤ 6 calls.

## 10. 盛典 · المهرجان الكبير (ceremony)

### 10.1 Timeline (seconds from server-time `at`)
| t | what |
|---|---|
| 0–10 | countdown 十…一 / ١٠…١ (big, one per second), camera flies to `MARKET.ceremonyView`, low drum heartbeat, sky dims; regions unpinned, market `setCeremony(true)` |
| 10–12 | «开幕» hit, night completes (`setNight(1, 1.5)`), lanterns up, banner «盛典 · المهرجان الكبير»; 120 BPM grid starts at 10 |
| S = 12, 22, 32, 42, 52, 62 | procession k (Uyghur, Mongol, Han, Hui, Tibetan, Manchu): enter S−2…S+2 from r 17 on its `ring` bearing (narrow column ≤ 5 m) → perform S+2…S+8 at the centre → to ring S+8…S+10 (arc = ring bearing ± 28° at r 11); banner S+0.5…S+8.5 (region zh / pinyin / ar + `TROUPE`); emblem firework launch S+4, burst S+5, hold 2.5, fade 1.5; that culture's music S−2…S+10, fading under the next |
| 72–84 | finale: ring dance, ring spins 0.05 rad/s; music layers enter at 72 + k (canonical order) on one drone/tempo, full from 77; 78 all six emblems burst together; 82 gold ring/willow finale; phones glow on every beat cycling the six accents |
| 84–90 | final chord, banner «谢谢 · شكرًا» + closing line (no slogans), world returns to explore at 90, stays night, troupes keep a slow ring dance until the market is left |

Glow: full-screen radial overlay, attack 40 ms / decay 320 ms, opacity ≤ 0.12 on processions' downbeats, ≤ 0.35 in the finale — driven by the timeline clock (works muted). Optional `navigator.vibrate(20)` on finale downbeats (Android).

### 10.2 Director (features/ceremony.js)
Pure function of `tc`: builds six troupes up front (`module.createTroupe`, fallback generic troupe from kit crowd if missing/failing), places/rotates groups along their lanes, feeds `TroupeState` (phase, t, T, tc, beat, intensity, arc, ground). Camera: `ceremonyView` with slow scripted drift per slot (lock user input until 12 s, then orbit allowed around the fixed target). Fireworks (features/fireworks.js): one Points system (additive, soft sprite, 1 draw call desktop+phone, max 6k particles phone / 20k desktop) + trail ribbons; emblem shapes = point targets sampled from Path2D silhouettes (pomegranate with calyx, eagle wings spread, S-curve dragon with pearl, 6/8-petal flower, yak side silhouette, gyrfalcon in flight), sky region above (0, 45–70, −25); `world.flash(color, k)` on bursts. Budget during ceremony: phone ≤ 100 calls (market ceremony mode 20 + troupes 6×6 + fireworks 3 + core 14 + shadows 10 + far proxies).

### 10.3 Sync protocol (features/sync.js; constants `SYNC`, message `CeremonyMsg`)
- **Clock**: sample `GET time.txt?_=<rand>` (`cache:'no-store'`) `TIME_SAMPLES` × every 170 ms; each gives `offset ∈ [D − t_recv, D + 1000 − t_send]` (D = `Date` header ms, 1 s resolution). Intersect intervals; if the interval contains 0 use 0 (device clock is fine), else its midpoint; if empty, median of midpoints. `serverNow() = Date.now() + offset`. Re-sample every 60 s while idle and right after a start arrives.
- **Subscribe** (everyone): `new EventSource(SERVER/TOPIC/sse?since=3m)`; parse `event.data` JSON, take `.message`, `JSON.parse` → `CeremonyMsg`; reconnect with `RETRY_MS` backoff; Wake Lock (`navigator.wakeLock`) while subscribed and visible.
- **Host** (`?host=<secret>`): dock 盛典 becomes «开幕 · الافتتاح»; status chip (connected ✓/✕, ± ms). Press → `at = ceil((serverNow + 6000)/1000)·1000`, POST `JSON.stringify({v:1, type:'start', id, at, sent, k, seed})` to `SERVER/TOPIC` (`text/plain`, no custom headers → no CORS preflight); host runs it locally from the same `at`. Long-press (1 s) → `stop`.
- **Accept**: `sha256hex(k) === HOST_HASH` (WebCrypto), `v === 1`, `serverNow − at ≤ ACCEPT_LATE_MS`, not a different id within `DEBOUNCE_MS`. Start: `localStart = at − offset`; if already past, `seek(serverNow − at)` (late joiner). Troupes/fireworks are pure functions of t; music schedules from the current bar.
- **Offline / no host**: dock 盛典 runs it locally (`at = now + 3 s`, countdown from 3). `?ceremony=local&t=<s>` for tests.
- **Risks**: ntfy.sh per-IP limits (a class behind one NAT may exceed the subscriber limit) → test with the real class network size before the talk; fallbacks: phones on mobile data, `?ntfy=` second server, local run on the projector. The secret is revealed in the first start message (acceptable for a classroom; rotate per deploy).

## 11. Audio
- engine/audio.js (core) **AudioHub** (wave 4, §16): one AudioContext unlocked on the first `pointerdown` (iOS safe), master → compressor → destination, buses `music` + `ceremony`; sound OFF by default (dock 声音 pulses). No beds/ambiences/phrases any more (`registerAmbience` is a no-op); `onMute(cb)`.
- features/music.js: one continuous soundtrack (`assets/audio/soundtrack.m4a`, original D pentatonic, 213 s loop, −20 LUFS, lazy-loaded, two elements crossfading at the seam). Culture music only on a `theme:'music'` card tap: real free-licensed clip from `assets/audio/culture/` (index.json + SOURCES.md, 来源 link on the now-playing strip), soundtrack ducked to 20 %; cards without a clip (回 花儿, 满 单鼓) play a 24 s procedural fallback labelled 示意. The ceremony keeps its procedural score (tonic D, 120 BPM, `getOutputTimestamp()` mapping).
- Ceremony with audio locked (no tap yet) → overlay «轻触开启声音 · المس لتشغيل الصوت»; tapping joins music at the current bar. The ceremony turns sound on (unless the user muted during it).

## 12. Mongol port (region-menggu)
Copy `menggu-steppe/js/{ger,horses,props,people,fauna,camp,audio}.js` into `src/regions/menggu/` (keep code and look), plus `steppe.js` (grass/flowers/rocks/worn paths/lake water copied from menggu `world.js`). Replace `import … from './world.js'` with `./local.js`, a live-binding shim (`export let heightAt; export function setCtx(ctx)` → `heightAt = ctx.hl`, `U = ctx.U`, `LOW = ctx.MOBILE`, `OVOO_POS`, `noise/fbm/ss`). `menggu.js` = the scene assembly from menggu `main.js` (ger + explode action, horses + naadam follow → generic `trackLast`, archer, 马头琴, ovoo/hadag, sheep, plug-ins people/fauna/camp) without camera/UI code. Layout changes: everything within R 85 — distant gers to r 55–80, camel path r 50–78, lake at (−66, −36) (core carves it), cart track trimmed at R; door still faces +z (towards the market). Hotspot keys = menggu card keys (ger, naadam, archery, matouqin, ovoo, hadag, boke, urga, lele, campfire, camel, eagle) + new theme cards (deel, milk tea…). Glow-ring hotspots and ger part labels are dropped (§6). Troupe: 搏克 wrestlers' eagle dance + 马头琴 player.

## 13. Agents and waves (briefs in `briefs/`)

| Wave | Agent (brief) | Owns | Calls budget | Port |
|---|---|---|---|---|
| 1 | core (`w1-core.md`) | index.html, css/style.css, .nojekyll, time.txt (until W2), src/main.js, src/i18n.js, src/engine/*, src/regions/stub.js, **all W2 stubs**, Minzu/tools/world/{lib,shots,taptest,perf}.mjs + with-lock.sh | 160 | 8201 |
| 1 | kit (`w1-kit.md`) | src/kit/*, kit-gallery.html | 150 | 8202 |
| 2 | region-weiwuer / -menggu / -han / -hui / -zang / -man (`w2-<id>.md`) | src/regions/<id>.js, src/regions/<id>/**, src/content/<id>.js | 120 (menggu 110) | 8211–8216 |
| 2 | market (`w2-market.md`) | src/regions/market.js, src/regions/market/**, src/content/market.js | 100 | 8217 |
| 2 | ceremony (`w2-ceremony.md`) | src/features/{ceremony,sync,fireworks,music}.js, src/content/ceremony.js, css/ceremony.css, time.txt, tools/world/{ntfy-mock,ceremony-sync}.mjs | 150 | 8218 (+8790) |
| 2 | journey = traveller + compare (`w2-journey.md`) | src/features/{traveller,compare}.js, src/content/traveller.js, css/journey.css, tools/world/journey.mjs | 110 | 8219 |
| 3 | integ (`w3-integ.md`) | everything except src/content/*, src/i18n.js, src/contracts.js | 150 | 8230 |
| 3 | langqa (`w3-langqa.md`, parallel with integ) | src/content/*, src/i18n.js (reports contracts.js fixes) | 60 | — |
| 3 | review (`w3-review.md`, fresh account, Opus xhigh) | read-only report | 80 | 8240 |

**Wave 1 → 2 gate** (lead checks): site boots with stubs on all viewports, `?solo=<id>` works, stub region proves create/far/troupe/hotspots/compare/picking/cards, `?troupe=stub` preview loops, kit-gallery shows six costumes ×2 sexes + crowd anims + horse + cover + props, budgets measured. **Stubs core must create for W2** (exact exports, harmless content): `src/regions/{weiwuer,menggu,han,hui,zang,man,market}.js`, `src/content/{weiwuer,menggu,han,hui,zang,man,market,ceremony,traveller}.js` (region stubs pre-filled with research `compare` + `greeting`), `src/features/{ceremony,music,traveller,compare}.js` (sync.js/fireworks.js are new files of the ceremony agent), `css/ceremony.css`, `css/journey.css`, `time.txt`.

Machine sharing: W2 runs nine agents; headless renders go through `tools/world/with-lock.sh` (two render slots, `mkdir` locks in `/tmp/minzu-render.{a,b}`), full test matrices only by integ.

## 14. Test plan (Minzu/tools/world, playwright-core 1.49.1 + system Chrome, `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`; software rendering ≈ 1 fps → wait 30 s+ after flights)
- **Viewports**: 375×667, 390×844, 412×915 (`isMobile`, `hasTouch`, DPR 2), 844×390 landscape, 1440×900 desktop. `shots.mjs <base> [--only id]`: market home, each region homeView, one card per region (sheet/side/desk never cut off), travel menu, compare(food), traveller greet frame, ceremony t = 5 / 17 / 47 / 79 (`?ceremony=local&t=`), night.
- **Tap test** `taptest.mjs <base> <id>`: per region (`?solo=<id>&noadapt&debug`), menggu taptest2 method (every mesh r 0.08–30 m, 40 px offset) → every miss cluster listed; target 0 misses outside cover/terrain.
- **Perf** `perf.mjs <base>`: `?q=low&noadapt&debug` and desktop at each homeView, overview, finale; asserts `BUDGET`; prints a table.
- **Ceremony sync** `ceremony-sync.mjs`: mock ntfy on 8790 + site; 1 host + 3 clients (one `clockskew=+1500`) + 1 late joiner at +25 s; host clicks 开幕; assert every client's `state().t` vs `(serverNow − at)/1000` within 0.15 s (late joiner 0.3 s), all reach finale, no errors. Lead: one manual run on real ntfy.sh with 2 phones + laptop.
- **Journey** `journey.mjs`: traveller start → 6 greetings reached, compare all six themes, screenshots on 390×844 + 844×390.
- Console: zero errors/warnings from our code on every run.

## 15. Lead decisions (2026-12-04) — binding for all agents
1. Traveller: young man (as planned).
2. Scripts: no Tibetan / Manchu / Mongolian script and no Latin anywhere. Arabic-script text is allowed: the Uyghur greeting may show ياخشىمۇسىز, the Hui greeting shows السلام عليكم with 色俩目. Every greeting bubble = zh (large) + pinyin + Arabic meaning + Arabic-letter pronunciation hint.
3. Manchu greeting: do NOT show 西赛云 (invented, removed from the deck by QA). Bubble: «满语问候：你好吗？» / «Mǎnyǔ wènhòu: Nǐ hǎo ma?» + Arabic «كيف حالك؟ (بلغة المانشو)» + pronunciation «سي سايْيُون».
4. ntfy.sh limits: accept §10.3 fallbacks. Ceremony agent adds: start scheduled 8 s ahead (not 6); on SSE failure retry with jittered backoff (2→4→8→15 s) and, after 2 failures, one-shot `GET <topic>/json?poll=1&since=2m` every 10 s ± 3 s jitter (stays within ntfy request limits); never show an error UI to audience phones (host chip only). Most phones are expected on mobile data.
5. Host secret in the start message: accepted (classroom-grade); lead rotates per deploy.
6. Emblems confirmed: Uyghur pomegranate (fruit/flower motif only; never the 石榴籽 unity slogan), Mongol eagle, Han dragon chasing a pearl, Hui green-and-gold flower, Tibetan yak, Manchu white gyrfalcon (no banner-colour rings).
7. Han compare food stays 饺子 (no filling shown).
8. Presenter names are NOT shown in the public world.
9. Mongol greeting + hand food: region-menggu verifies with sources (research/menggu has none for the greeting) and records them in its report.
10. Pinned regions (traveller current+next, compare, ceremony) are exempt from `LOD.maxFull`; at most 2 pins at once on phones.
11. Fonts: any pinyin/Latin text uses `'Noto Sans', 'Noto Sans SC', …` (Noto Sans SC misplaces ō/ī macrons); tone marks must be legible (the title «Mínzú» under 民族 is too small — integ enlarges it).
12. Look: the default golden-hour haze is too washed-out; regions may lower their fog multiplier; integ tunes the global look.
13. Core's content stubs (greetings, gestures, COMPARE/TRAVELLER/TROUPE fields) are guesses marked VERIFY — each W2 owner replaces them from research/<id>/world.json (menggu: verify the greeting with sources).
14. Core interface notes (from its report): `app.regions.module(id)` is null until `await app.regions.loadModule(id)`; far proxies are tappable and open `<id>.home`; `?region=`/`?solo=` skip the intro; `app.world` is assembled in main.js; extra APIs: `app.ui.{syncTime,menuOpen,current,openMenu,closeMenu}`, `app.cam.{regionView,stopTrack,flying}`, `app.regions.{loadModule,warm,isShown,far,onFar}`, `app.picking.{addRegion,find,hotspots}`. Call `kit.mat.setUniforms(U)` once before first render (kit report). Mixed-culture kit crowds cost ~2× tris — prefer single-culture crowds or `seg: 4`.
15. Dev server: core left one on port 8201 — each agent uses its own port from its brief; stagger headless Chrome with `tools/world/with-lock.sh`.

## 16. Lead decisions (2026-12-05, wave 4: user requests) — supersede earlier rules where they conflict
1. Sound: one continuous original soundtrack for the whole world (streamed AAC `assets/audio/soundtrack*.m4a`, loaded only after sound is on); no per-region switching, no noise beds or explore phrases. This replaces §3.1 "no audio files".
2. Culture music plays only when a music card is opened (tapping a culture's band/instrument): soundtrack ducks to ~20%, a real freely-licensed recording plays (`assets/audio/culture/`, attributions in its `SOURCES.md` and a «来源» link in the card), procedural fallback if missing.
3. Phones get a custom map-style touch camera (1-finger pan, pinch zoom, twist rotate, 2-finger tilt, double-tap fly-in).
4. Intro = fast continuous fly-through of the six centrepieces (~25 s, skippable) ending with «开始探索 · ابدأ الاستكشاف».
5. New dock button 导览 · جولة: guided tour of every hotspot, grouped by culture, auto-advancing.
6. Wave 4 brief and file ownership: `briefs/wave4.md`.

## 17. Lead decisions (2026-12-06, performance) — supersede §3.1 where they conflict
- One quality profile per session: phones stay tier 0 (no shadow map, blobs + contact masks); only DPR adapts, at natural cuts, with hysteresis (src/engine/perf.js). `DPR.upAboveFps/upHoldSec/tierDownBelowFps` in contracts.js are unused.
- Every region/proxy/core is drawn once off-screen before it can appear (src/engine/warm.js); the loader prewarms core, proxies and the intro's first cultures (cap 10 s phones / 8 s desk; lifts at once when a festival is running).
- Frame time from the rAF timestamp; steady 60 or clean 30. Probe: `?debug&prof`. Owner confirmed on iPhone 17 Pro Max: "Performance is perfect".
