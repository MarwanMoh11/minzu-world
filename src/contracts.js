// minzu-world — shared contracts. CONSTANTS + JSDoc TYPES ONLY (no feature code, no imports).
// Owner: the lead. Every agent READS this file; nobody else edits it. Need a change? Put it in your report.
// Units: metres. World axes: +x = east, -z = north, +y = up. Region-local coords = world - center (no rotation).
// Heights: every [x, dy, z] triple in REGIONS / MARKET (home, compare, homeView, standCam, traveller) uses dy = metres above
// heightAt at that x,z; `level` is absolute world y; Feature `h` is added height; WORLD.intro and PLAN camera spots are absolute.
// Visible strings here (zh / py / ar) follow HANDOFF §3: simplified Chinese + pinyin with tone marks + MSA Arabic.

export const VERSION = 1;

/** Canonical order, used everywhere (menu, processions, compare strip, traveller route). */
export const REGION_ORDER = ['weiwuer', 'menggu', 'han', 'hui', 'zang', 'man'];
export const MARKET_ID = 'market';
export const ALL_IDS = [...REGION_ORDER, MARKET_ID];

/** Compare themes, in chip order. */
export const THEMES = ['home', 'food', 'clothing', 'music', 'festival', 'sport'];
export const THEME_LABELS = {
  home: { zh: '民居', py: 'mínjū', ar: 'المسكن' },
  food: { zh: '美食', py: 'měishí', ar: 'الطعام' },
  clothing: { zh: '服饰', py: 'fúshì', ar: 'الأزياء' },
  music: { zh: '音乐', py: 'yīnyuè', ar: 'الموسيقى' },
  festival: { zh: '节日', py: 'jiérì', ar: 'الأعياد' },
  sport: { zh: '体育', py: 'tǐyù', ar: 'الرياضة' },
};

// ---------------------------------------------------------------- palette
/** Shared UI palette (same as the decks / menggu-steppe). */
export const UI_COLORS = { navy: '#0E2140', blue: '#1F4E8C', cream: '#F6F0E4', gold: '#D9A441', red: '#B8332B' };

/** Per-culture palette. `accent` = chip/banner/glow/light-shaft colour; others are art-direction anchors from research. */
export const PALETTE = {
  weiwuer: { accent: '#B3122E', second: '#1F8A8A', sand: '#E3C08D', adobe: '#C8A27A', poplar: '#6E8B3D', redrock: '#B5532F', gold: '#D9A441' },
  menggu: { accent: '#1F4E8C', second: '#D9A441', navy: '#0E2140', red: '#B8332B', cream: '#efe6d3', grass: '#6c7c30' },
  han: { accent: '#E34234', second: '#3B3E44', lantern: '#C8272D', wall: '#F1EFE9', tile: '#3B3E44', wood: '#5A3825', water: '#5F8571' },
  hui: { accent: '#1F7A4D', second: '#D9A441', white: '#F5F3EE', brick: '#8C8C88', tile: '#5E7D6E', timber: '#7A3B2E', sand: '#D8C08E' },
  zang: { accent: '#7A1F2B', second: '#E8A33D', gold: '#C9A227', whitewash: '#F3EFE6', turquoise: '#2FA4B5', ochre: '#B08D57', sky: '#1E5AA8' },
  man: { accent: '#1E2F66', second: '#D9A441', snow: '#F4F6F8', shadow: '#B9C6D6', pine: '#24402F', thatch: '#C9A15A', lattice: '#9E2B25' },
  market: { accent: '#D9A441', second: '#B8332B', paving: '#b9a88a', canvas: '#efe6d3' },
};

// ---------------------------------------------------------------- world layout
/**
 * Terrain feature (region-local x/z; evaluated by core's heightAt, may lie outside R).
 * @typedef {(
 *  {type:'flat', x:number, z:number, r:number, edge?:number, dy?:number} |                 // circular pad, flattened to region level + dy
 *  {type:'flatRect', x:number, z:number, w:number, d:number, rot?:number, edge?:number, dy?:number} |
 *  {type:'hill', x:number, z:number, h:number, sigma:number} |                              // gaussian mound
 *  {type:'lake', x:number, z:number, r:number, depth?:number} |                             // wobbly basin + water plane (level auto from rim, like menggu)
 *  {type:'canal', pts:number[][], w:number, depth:number} |                                 // straight-walled channel, water 0.6 m below bank
 *  {type:'river', pts:number[][], w:number, depth:number, frozen?:number} |                 // soft banks; frozen 0..1 = ice coverage
 *  {type:'paddy', x:number, z:number, w:number, d:number, rot?:number, steps:number, stepH:number} | // flooded terraces (core: flats + shallow water)
 *  {type:'dunes', x:number, z:number, r:number, amp:number, wavelength:number} |
 *  {type:'ridge', pts:number[][], h:number, w:number, tag:'redrock'|'helan'|'rock'} |
 *  {type:'peaks', x:number, z:number, r:number, h:number, snowline:number}
 * )} Feature
 */

/**
 * @typedef {Object} RegionLayout
 * @property {string} zh @property {string} py @property {string} ar   region name (menu, banners, cards)
 * @property {number[]} center      world [x, z]
 * @property {number} R             region radius (content lives inside)
 * @property {number} blend         biome blend width outside R
 * @property {number} level         base ground height (world y) inside the region
 * @property {string} biome         core terrain/atmosphere profile
 * @property {number} ring          ceremony ring-arc centre bearing (deg, clockwise from north) = plaza entry lane
 * @property {number[]} gate        local [x,z] where the road from the market enters (on the border)
 * @property {number[][]} roadIn    local polyline gate → region plaza (core paints it; keep it clear of props)
 * @property {number[]} home        local [x, dy, z] centre of the home landmark (compare + traveller)
 * @property {number[]} stand       local [x, z] traveller greeting spot (home is behind it as seen from `standCam`)
 * @property {number[]} standCam    local [x, dy, z] camera spot for the greeting shot
 * @property {{pos:number[], tgt:number[], posP?:number[]}} homeView  local [x, dy, z]; posP = portrait override
 * @property {{pos:number[], tgt:number[], posP?:number[]}} [introPass]  intro fly-by pose at this culture (local [x, dy, z], gaze ≈ −12…−18°)
 * @property {Object<string, number[]>} compare  theme → local [x, dy, z] anchor (light shaft + fallback focus)
 * @property {Feature[]} features
 */

/** @type {Object<string, RegionLayout>} */
export const REGIONS = {
  weiwuer: {
    zh: '维吾尔族', py: 'Wéiwú’ěrzú', ar: 'الأويغور',
    center: [-225, -95], R: 75, blend: 40, level: 0, biome: 'oasis', ring: 266,
    gate: [65.4, 27.6], roadIn: [[65.4, 27.6], [36, 14], [8, 4]],
    home: [40, 0, -4], stand: [40, 12], standCam: [41, 1.7, 23],
    homeView: { pos: [46, 14, 40], tgt: [0, 4, -8], posP: [52, 22, 52] },
    introPass: { pos: [28, 19, 8], tgt: [-16, 6, -22], posP: [34, 22, 14] },   // E of the bazaar, gaze W into the mosque gate
    compare: { home: [40, 4, -4], food: [6, 1.2, 6], clothing: [14, 1.6, 10], music: [16, 1.4, -8], festival: [-4, 1.6, -6], sport: [-30, 7, 28] },
    features: [
      { type: 'flat', x: 0, z: -4, r: 38, edge: 14 },                // oasis town core
      { type: 'flatRect', x: -24, z: -26, w: 36, d: 30, edge: 6 },   // mosque compound (gate building faces EAST)
      { type: 'flatRect', x: 40, z: -4, w: 20, d: 20, edge: 6 },     // 阿以旺 home (courtyard + grape trellis), next to the road in
      { type: 'lake', x: -8, z: 22, r: 6, depth: 1.2 },              // karez-fed pool
      { type: 'dunes', x: -30, z: -40, r: 90, amp: 5, wavelength: 26 }, // dunes beyond the poplar ring (core masks dunes inside r<55 of center)
      { type: 'ridge', pts: [[-150, -10], [-125, -70], [-80, -120]], h: 26, w: 30, tag: 'redrock' }, // 火焰山-style red ridge (backdrop)
    ],
  },
  menggu: {
    zh: '蒙古族', py: 'Měnggǔzú', ar: 'المغول',
    center: [45, -265], R: 85, blend: 40, level: 2, biome: 'steppe', ring: 26,
    gate: [-13.6, 79.9], roadIn: [[-13.6, 79.9], [-6, 40], [-2, 14]],
    home: [0, 2.5, 0], stand: [1, 15], standCam: [1, 1.7, 26],
    homeView: { pos: [12.5, 3.8, 16.5], tgt: [0, 1.7, 0], posP: [14, 8.5, 22.5] }, // = menggu-steppe home views
    introPass: { pos: [10, 9, 27], tgt: [-2, 2.8, -6], posP: [12, 10.5, 33] },  // low from the S: hero ger, ovoo hill behind
    compare: { home: [0, 4.5, 0], food: [-4, 1.2, 10], clothing: [7, 1.8, -1], music: [2.1, 1.6, 5.4], festival: [44, 2.5, 0], sport: [-16, 1.6, 18] },
    features: [
      { type: 'hill', x: -10, z: -64, h: 8.5, sigma: 13 },           // ovoo hill (same as menggu-steppe)
      { type: 'lake', x: -66, z: -36, r: 11, depth: 1.7 },           // the 海子, moved inside R from (-80,-61)
    ],
  },
  han: {
    zh: '汉族', py: 'Hànzú', ar: 'الهان',
    center: [205, 95], R: 75, blend: 40, level: -1, biome: 'watertown', ring: 146,
    gate: [-64.4, -29.9], roadIn: [[-64.4, -29.9], [-40, -18], [-11, -5], [6, 6]],
    home: [-38, 0, -50], stand: [-38, -30], standCam: [-37, 1.7, -19],
    homeView: { pos: [-58, 16, 26], tgt: [0, 3, -6], posP: [-64, 24, 38] },
    introPass: { pos: [-38, 20, 14], tgt: [14, 5, -22], posP: [-46, 23, 20] },  // SW of the bridge, gaze NE: canal → bridge → pagoda
    compare: { home: [-38, 4, -50], food: [-4, 1.2, 8], clothing: [-11, 3.2, -5], music: [10, 1.6, 12], festival: [16, 2, 16], sport: [32, 1.4, 22] },
    features: [
      { type: 'flat', x: 0, z: 0, r: 46, edge: 16 },
      { type: 'canal', pts: [[-70, -6], [-32, -8], [0, -4], [40, 6], [72, 9]], w: 8, depth: 1.8 },   // main E–W canal; arch bridge where roadIn crosses (≈ -11,-5)
      { type: 'canal', pts: [[4, -70], [2, -34], [0, -4]], w: 7, depth: 1.8 },                         // branch from the north
      { type: 'flatRect', x: -38, z: -50, w: 26, d: 30, edge: 6 },                                     // 四合院 (N–S axis, faces south)
      { type: 'hill', x: 46, z: -42, h: 6, sigma: 11 },                                                // pagoda hill
      { type: 'paddy', x: 34, z: 46, w: 52, d: 40, rot: 0.2, steps: 4, stepH: 0.15 },                 // rice paddies SE of town
    ],
  },
  hui: {
    zh: '回族', py: 'Huízú', ar: 'الهوي',
    center: [-20, -110], R: 45, blend: 30, level: 3, biome: 'loess', ring: 326,
    gate: [7.3, 40.3], roadIn: [[7.3, 40.3], [10, 20], [10, -16]],               // the N–S lane of the quarter (x ≈ 10)
    home: [24, 0, 18], stand: [12, 18], standCam: [1, 1.7, 18],
    homeView: { pos: [32, 14, 46], tgt: [-6, 5, -6], posP: [36, 22, 58] },
    introPass: { pos: [30, 17, 28], tgt: [-8, 6, -8], posP: [36, 20, 34] },    // SE, gaze NW: mosque gate + 邦克楼 on the skyline
    compare: { home: [24, 3.5, 18], food: [17, 1.4, 6], clothing: [10, 1.6, 26], music: [-24, 1.5, 20], festival: [8, 3, -8], sport: [-22, 1.4, 32] },
    features: [
      { type: 'flat', x: 0, z: 0, r: 32, edge: 12 },
      { type: 'flatRect', x: -10, z: -8, w: 38, d: 26, edge: 6 },  // mosque compound, E–W axis: 牌楼 gate at EAST end (x≈8), prayer hall at WEST end
      { type: 'flat', x: -22, z: 32, r: 7.5, edge: 5 },            // 掼牛 ring pad (no slope poking through the sand)
      { type: 'lake', x: 32, z: -6, r: 7, depth: 1.0 },            // 塞上湖城 wetland pond
      { type: 'ridge', pts: [[-95, -70], [-105, -5]], h: 30, w: 40, tag: 'helan' }, // 贺兰山-style ridge to the west (backdrop)
    ],
  },
  zang: {
    zh: '藏族', py: 'Zàngzú', ar: 'التبتيون',
    center: [-190, 150], R: 80, blend: 45, level: 14, biome: 'plateau', ring: 206,
    gate: [59.6, -47.1], roadIn: [[59.6, -47.1], [40, -32], [12, -8]],
    home: [40, 0, -54], stand: [40, -38], standCam: [41, 1.7, -27],
    homeView: { pos: [70, 16, -64], tgt: [-10, 10, 14], posP: [78, 24, -76] },
    introPass: { pos: [38, 30, -36], tgt: [-18, 9, 16], posP: [48, 34, -46] },  // NE, gaze SW up the monastery's sunlit face
    compare: { home: [40, 4, -54], food: [50, 1.4, 24], clothing: [8, 1.6, 2], music: [0, 1.6, 12], festival: [52, 4, -40], sport: [28, 1.2, 10] },
    features: [
      { type: 'flat', x: 10, z: -10, r: 30, edge: 14 },
      { type: 'flat', x: 40, z: -50, r: 13, edge: 7 },             // 碉房 village pad by the gate (home)
      { type: 'hill', x: -28, z: 30, h: 22, sigma: 20 },           // monastery hill (white monastery climbs its NE slope)
      { type: 'lake', x: 36, z: 36, r: 16, depth: 2.2 },           // turquoise lake
      { type: 'peaks', x: -230, z: 200, r: 170, h: 150, snowline: 70 }, // high snow peaks beyond the region (SW); field edge ≥ 50 m outside R
    ],
  },
  man: {
    zh: '满族', py: 'Mǎnzú', ar: 'المانشو',
    center: [215, -135], R: 70, blend: 40, level: 4, biome: 'snowforest', ring: 86,
    gate: [-55.9, 35.1], roadIn: [[-55.9, 35.1], [-36, 26], [-6, 8]],
    home: [-30, 0, 12], stand: [-30, 27], standCam: [-29, 1.7, 38],
    homeView: { pos: [-62, 14, 56], tgt: [0, 4, -8], posP: [-70, 22, 66] },
    introPass: { pos: [-40, 18, 30], tgt: [6, 4, -24], posP: [-46, 21, 36] },   // SW, gaze NE: village → frozen river → palace roof
    compare: { home: [-30, 4, 12], food: [-18, 1.2, 20], clothing: [-8, 1.7, 6], music: [6, 1.6, 14], festival: [-22, 4, 26], sport: [20, 1.2, 18] },
    features: [
      { type: 'flat', x: -4, z: 6, r: 34, edge: 14 },              // village clearing (forest grows outside ~r 40)
      { type: 'river', pts: [[-80, -20], [-40, -34], [0, -40], [40, -30], [82, -50]], w: 10, depth: 1.4, frozen: 0.8 }, // half-frozen river N of the village
      { type: 'flat', x: 34, z: -58, r: 16, edge: 8, dy: 1 },      // palace-roof landmark (盛京-style silhouette), across the river
    ],
  },
};

/** Central market square (always loaded). Ceremony stage = this square. */
export const MARKET = {
  zh: '集市', py: 'jíshì', ar: 'السوق المركزية',
  center: [0, 0], R: 30, blend: 22, level: 0, biome: 'market',
  plazaR: 24,           // paved disc
  stageR: 14,           // keep EMPTY (no props, no crowd) — ceremony floor
  ringR: 11,            // finale ring radius (troupe members stand on it)
  spectators: [16, 21], // market crowd ring during the ceremony (radius band)
  laneW: 4.5,           // stall-ring openings at each region's `ring` bearing (entry lanes for processions + roads)
  stallBand: [17, 24],  // stalls live in this radius band, outside the lanes
  homeView: { pos: [0, 13, 46], tgt: [0, 3, -10], posP: [0, 20, 58] },
  ceremonyView: { pos: [0, 15, 36], tgt: [0, 3.5, -2], posP: [0, 24, 48] },
  traveller: [6, 0, 8], // where the traveller waits when idle (tap → traveller card)
};

/** World-level constants for core. */
export const WORLD = {
  extent: 1000,                 // terrain covers [-extent, extent]²
  outer: { r0: 400, r1: 900 },  // outer mountain ring rises between r0 and r1 (bearing-dependent: see PLAN §3.3)
  sunDir: [0.68, 0.54, 0.49],   // warm sun from the ESE, ~33° up: front 3/4 light on every region's facades / gates (normalised by core)
  moonDir: [-0.37, 0.30, -0.88],
  fog: { day: 0.0019, night: 0.0028, overview: 0.0006 },
  cameraFar: 2600,
  skyRadius: 1400,
  intro: { from: [60, 150, 430], dur: 8.5, durMobile: 6 },
};

/**
 * Roads from the plaza lane (r = MARKET.plazaR + 2 on the region's `ring` bearing) to the region gate. World [x,z].
 * Core flattens + paints them (width 5 m) and keeps them in the splat; wild cover avoids them.
 */
export const ROADS = {
  weiwuer: [[-25.9, 1.8], [-90, -30], [-159.6, -67.4]],
  menggu: [[11.4, -23.4], [40, -100], [31.4, -185.1]],
  han: [[14.5, 21.6], [80, 45], [140.6, 65.1]],
  hui: [[-14.5, -21.6], [-14, -45], [-12.7, -69.7]],
  zang: [[-11.4, 23.4], [-70, 70], [-130.4, 102.9]],
  man: [[25.9, -1.8], [95, -50], [159.1, -99.9]],
};

// ---------------------------------------------------------------- LOD + budgets
/** Camera ground distance to region centre minus R (metres). Hysteresis: show < hide. */
export const LOD = {
  preload: { desk: 240, phone: 170 },   // start create() (also on flight start towards the region)
  show: { desk: 170, phone: 110 },      // full region visible (else far proxy)
  hide: { desk: 210, phone: 150 },
  near: 30,                             // view.lod = 0 within R + near, 1 beyond (region hides its `detail` subgroup)
  disposeAfter: 45,                     // s hidden before dispose is allowed
  maxFull: { desk: 4, phone: 1 },       // full regions alive+visible at once (nearest win; market not counted)
  overviewAltitude: 250,                // camera y above this → all full regions hidden (far proxies only)
};

/** Per-frame budgets (renderer.info with autoReset=false over ALL passes incl. shadow). phone = tier 0/1, desk = tier 2. */
export const BUDGET = {
  total: { phone: { calls: 90, hardCalls: 120, tris: 250e3 }, desk: { calls: 400, tris: 2.0e6 } },
  core: { phone: { calls: 10, tris: 80e3 }, desk: { calls: 30, tris: 520e3 } },        // terrain + sky + water + wild cover (desk incl. bloom post passes)
  regionFull: { phone: { calls: 25, tris: 70e3 }, desk: { calls: 90, tris: 500e3 } },  // view.lod = 0
  regionMid: { phone: { calls: 10, tris: 25e3 }, desk: { calls: 45, tris: 250e3 } },    // view.lod = 1 (detail hidden)
  far: { phone: { calls: 2, tris: 3e3 }, desk: { calls: 3, tris: 10e3 } },             // createFar proxy
  market: { phone: { calls: 14, tris: 65e3 }, desk: { calls: 45, tris: 300e3 } },
  troupe: { phone: { calls: 4, tris: 15e3 }, desk: { calls: 14, tris: 80e3 } },         // each of six
  fireworks: { phone: { calls: 3 }, desk: { calls: 4 } },
  traveller: { phone: { calls: 4, tris: 10e3 }, desk: { calls: 8, tris: 30e3 } },
  traffic: { phone: { calls: 6, tris: 15e3 }, desk: { calls: 12, tris: 40e3 } },          // features/traffic.js (roads layer, all passes)
  compareFx: { phone: { calls: 2 }, desk: { calls: 2 } },
  shadowCasters: { phone: 12, desk: 80 },   // draw calls in the shadow pass
  texturesMB: { region: 8, market: 4 },     // canvas textures per module (≤1024² desk, ≤512² phone)
  materials: { region: 12 },                // distinct materials per region module
};

/** Detail tiers set by core (perf.js): 2 = desktop high, 1 = phone / desktop low, 0 = struggling phone. */
export const TIERS = { HIGH: 2, MID: 1, LOW: 0, phoneStart: 0, deskStart: 2 };   // PLAN §3.1: phones start LOW and climb

/** DPR policy. */
export const DPR = { phoneStart: 1.0, phoneMin: 0.6, phoneMax: 1.25, deskMax: 1.5, deskMin: 0.75, probeSec: 2.5, downBelowFps: 40, upAboveFps: 55, upHoldSec: 5, tierDownBelowFps: 30, idleFps: 30, idleAfterSec: 2 };
/** Phone caps (PLAN §3.1). */
export const PHONE_CAPS = { marketCrowd: [30, 45], troupePerformers: 6, fireworkParticles: 1200, audioVoices: 12, heroRigsPerRegion: 3, gpuTexturesMB: 48, bootPayloadKB: 400 };

// ---------------------------------------------------------------- picking (HANDOFF §3)
export const PICK = {
  tapMovePx: { touch: 12, mouse: 8 },
  tapMs: 600,
  rings: { phone: [0, 16, 32, 48, 64], desk: [0, 12, 24, 36, 48] },
  samplesPerRing: 10,
  strayRadius: 9,           // m: ray hit an object without a card → nearest hotspot within this
  rayFar: 420,
  shimmer: { max: 8, maxDist: 120, ms: 1400 },
};

// ---------------------------------------------------------------- ceremony (盛典 · المهرجان الكبير)
export const CEREMONY = {
  TOTAL: 90,
  BPM: 120, BEAT: 0.5, BAR: 2.0,           // global beat grid starts at MUSIC_T0
  MUSIC_T0: 10,
  COUNTDOWN: [0, 10],                       // digits 10..1 at t = 0..9 (one per second)
  OPENING: [10, 12],                        // "开幕" hit, night completes, title banner
  SLOT_LEN: 10,                             // 5 bars per procession
  SLOTS: [                                  // slot k: S = 12 + 10k, canonical order
    { id: 'weiwuer', S: 12 }, { id: 'menggu', S: 22 }, { id: 'han', S: 32 },
    { id: 'hui', S: 42 }, { id: 'zang', S: 52 }, { id: 'man', S: 62 },
  ],
  // phases relative to S (seconds)
  ENTER: [-2, 2],        // walk in from r = 17 on the `ring` bearing to the centre spot (r ≈ 2.5)
  PERFORM: [2, 8],       // signature performance at the centre
  TO_RING: [8, 10],      // move to its ring arc (MARKET.ringR, ring bearing ± 28°)
  BANNER: [0.5, 8.5],    // DOM name banner (region zh/py/ar + performance title)
  FIREWORK: { launch: 4, burst: 5, hold: 2.5, fade: 1.5 }, // emblem firework relative to S
  FINALE: [72, 84],      // ring dance; music layers enter at 72 + k (canonical order), all six from 77
  FINALE_LAYER_STEP: 1,
  FINALE_FIREWORKS: [78, 82], // 78: all six emblems together; 82: gold ring finale
  CLOSE: [84, 90],       // final chord at 84, thank-you banner, world returns to explore at 90 (stays night)
  RING_SPIN: 0.05,       // rad/s ring rotation during FINALE
  ARC_HALF: 28,          // deg half-width of each troupe's ring arc
  EMBLEMS: {
    weiwuer: { key: 'pomegranate', zh: '石榴', py: 'shíliu', ar: 'الرمّان', colors: ['#B3122E', '#D9A441', '#1F8A8A'] },
    menggu: { key: 'eagle', zh: '雄鹰', py: 'xióngyīng', ar: 'النسر', colors: ['#D9A441', '#F6F0E4', '#1F4E8C'] },
    han: { key: 'dragon', zh: '龙戏珠', py: 'lóng xì zhū', ar: 'التنين واللؤلؤة', colors: ['#E34234', '#D9A441', '#2E8B57'] },
    hui: { key: 'flower', zh: '花', py: 'huā', ar: 'الزهرة', colors: ['#1F7A4D', '#D9A441', '#F5F3EE'] },
    zang: { key: 'yak', zh: '牦牛', py: 'máoniú', ar: 'الياك', colors: ['#F3EFE6', '#C9A227', '#E8A33D'] },
    man: { key: 'gyrfalcon', zh: '海东青', py: 'hǎidōngqīng', ar: 'صقر الجير', colors: ['#F4F6F8', '#1E2F66', '#D9A441'] },
  },
  GLOW: { attack: 0.04, decay: 0.32, maxProcession: 0.12, maxFinale: 0.35 }, // full-screen beat glow (s / opacity)
};

/**
 * Troupe state passed every frame by the director. Animation MUST be a pure function of these times
 * (no dt integration) so late joiners can seek to any t.
 * @typedef {Object} TroupeState
 * @property {'enter'|'perform'|'toRing'|'ring'|'finale'|'close'} phase
 * @property {number} t        seconds since this phase began
 * @property {number} T        seconds since the troupe's slot start S (negative during the first 2 s of 'enter')
 * @property {number} tc       seconds since ceremony start
 * @property {{n:number, f:number, bar:number}} beat  beat index since MUSIC_T0, fraction 0..1, bar index
 * @property {number} intensity  0..1 (ring = 0.35, finale = 1)
 * @property {{r:number, a0:number, a1:number, spin:number}} arc  ring arc (radians, world bearing convention), valid in toRing/ring/finale/close
 * @property {(x:number, z:number) => number} ground  world height
 * @property {number} dt       for particle FX only (smoke, sparks); never for pose
 */
/**
 * @typedef {Object} Troupe
 * @property {THREE.Object3D} group   origin = formation centre on the ground; local +z = walking direction. The director moves/rotates it
 *                                    during enter/perform; from toRing on it sits at the market centre (rotation 0) and members go to `arc`.
 * @property {{w:number, d:number}} footprint  metres, ≤ 9 × 8 (≤ 5 wide while entering)
 * @property {number} members
 * @property {(s: TroupeState) => void} update
 * @property {() => void} dispose
 */

// ---------------------------------------------------------------- sync over ntfy.sh
/**
 * Host: page opened with ?host=<secret>; publishes. Everyone else subscribes. Message body = JSON string of CeremonyMsg.
 * @typedef {Object} CeremonyMsg
 * @property {1} v
 * @property {'start'|'stop'} type
 * @property {string} id      8 chars base36, new per start
 * @property {number} at      ceremony t=0 in SERVER epoch ms (whole second)
 * @property {number} sent    host's server-epoch ms when publishing
 * @property {string} k       the host secret (clients accept iff sha256hex(k) === SYNC.HOST_HASH)
 * @property {number} seed    shared random seed (fireworks, crowd jitter)
 */
export const SYNC = {
  SERVER: 'https://ntfy.sh',          // overridable with ?ntfy=<base> (tests use tools/world/ntfy-mock.mjs)
  TOPIC: 'mz-10xmptrm7te1ftn1bqfu9qkj',   // lead replaces with 'mz-' + 24 random [a-z0-9] before deploy (?room=<topic> overrides)
  HOST_HASH: '4d5c389d8e8013de4aeae615de2ca3eeb157a83a7be90a1f0d01a2ac398059c3',           // sha256 hex of the host secret (lead sets; never commit the secret)
  LEAD_MS: 8000,                      // at = ceil((serverNow + LEAD_MS) / 1000) * 1000
  SINCE: '3m',                        // SSE ?since= so late joiners still get the start message
  ACCEPT_LATE_MS: 90000,              // join late up to CEREMONY.TOTAL; older starts are ignored
  DEBOUNCE_MS: 120000,                // ignore another 'start' with a different id within 2 min of an accepted one ('stop' always honoured)
  TIME_URL: 'time.txt',               // same-origin file; its Date header is sampled for the clock offset
  TIME_SAMPLES: 8, TIME_GAP_MS: 170,  // samples straddle a second boundary → offset interval ≈ ±RTT/2
  RETRY_MS: [1000, 3000, 8000, 15000],
};

// ---------------------------------------------------------------- plug-in contracts (JSDoc only)
/**
 * Card (content/<id>.js → export const CARDS = { key: Card }). Card id seen by UI = `${regionId}.${key}`.
 * @typedef {Object} Card
 * @property {string} zh   title (characters)        @property {string} py   title pinyin (tone marks)
 * @property {string} ar   title (MSA)
 * @property {string} szh  one Chinese sentence (≤ ~30 chars)  @property {string} spy  its pinyin  @property {string} sar  its Arabic
 * @property {string} [theme]   compare theme this card answers (one card per theme per region)
 * @property {{zh:string, ar:string, act:string}[]} [actions]  optional buttons; `act` is handled by the region (onAction)
 * @property {string} [src]     fact source URL (never shown)
 */
/**
 * Mini-card for compare mode (content/<id>.js → export const COMPARE = { home: CompareEntry, ... all six themes }).
 * @typedef {{zh:string, py:string, ar:string, card:string}} CompareEntry   card = local CARDS key opened when the mini-card is tapped
 */
/**
 * Greeting for the traveller (content/<id>.js → export const GREETING). Only Chinese / pinyin / Arabic(-script) are shown — see PLAN §15.2 (Uyghur ياخشىمۇسىز and Hui السلام عليكم allowed).
 * `ar` = how the greeting sounds, in Arabic letters (or the Arabic phrase itself for 色俩目); `arMeaning` = its meaning in MSA.
 * @typedef {{zh:string, py:string, ar:string, arMeaning:string, gesture:'heart'|'bow'|'gongshou'|'khata'|'wave'|'hand-chest-bow'}} Greeting
 */
/**
 * Traveller props (content/<id>.js → export const TRAVELLER = { food: {key,zh,py,ar} }) — key = kit/props.js food key
 * (naan | milktea | tanghulu | youxiang | tsampa | saqima); geometry comes from the kit.
 * Troupe banner (content/<id>.js → export const TROUPE = { zh, py, ar }).
 */
/**
 * Context given to region / market modules.
 * @typedef {Object} RegionCtx
 * @property {typeof import('three')} THREE
 * @property {string} id
 * @property {THREE.Vector3} center          world (y = 0); the region group is placed here by the loader
 * @property {RegionLayout} layout           = REGIONS[id] (or MARKET)
 * @property {(x:number,z:number)=>number} heightAt   WORLD coords
 * @property {(lx:number,lz:number)=>number} hl       LOCAL coords → world y (use for placing children of the region group)
 * @property {Object} U                      shared uniforms { time, night, wind, zenith, horizon, sunCol, sunDir, moonDir }
 * @property {boolean} MOBILE  @property {boolean} HIGH  @property {number} tier   (0|1|2 at create time)
 * @property {(cb:(tier:number)=>void)=>void} onTier  tier changed at runtime → shrink InstancedMesh.count etc.
 * @property {Object} kit                    { geo, rig, costumes, human, crowd, horse, cover, mat, tex, fx, props } (src/kit/*)
 * @property {Object} audio                  AudioHub (engine/audio.js): { ctx (may be null until unlocked), bus(name), onUnlock(cb) }
 * @property {() => Promise<void>} idle      await between heavy build steps (spreads create() over frames)
 * @property {THREE.Camera} camera  @property {THREE.WebGLRenderer} renderer
 */
/**
 * @typedef {Object} Hotspot
 * @property {string} key            local CARDS key (or a full 'region.key' id)
 * @property {THREE.Object3D} target  followed (moving things work); its subtree is pickable
 * @property {THREE.Vector3} [offset] target-local point used for stray-hit distance + framing centre
 * @property {number} [radius]       framing radius (m)
 * @property {number[]} [view]       preferred LOCAL approach direction [x, y, z] for the camera (away from occluders)
 */
/**
 * @typedef {Object} RegionInstance
 * @property {THREE.Object3D} group        children in region-local coords; put small/animated things under group.userData.detail (hidden at lod 1)
 * @property {(time:number, dt:number, night:number, view:{lod:0|1, camDist:number, camLocal:THREE.Vector3}) => void} update
 * @property {Hotspot[]} hotspots
 * @property {Object<string, {target:THREE.Object3D, offset?:THREE.Vector3, radius?:number}>} compareTargets   all six THEMES
 * @property {(act:string, cardId:string) => void} [onAction]
 * @property {() => void} [dispose]
 * Pickables = group subtree. Any Object3D may set userData.hotspot = 'key' (whole subtree) and an InstancedMesh may set
 * userData.hotspotFor = (instanceId) => 'key' | 'region.key'. Points / Sprites / Lines are never picked.
 */
/**
 * Module shape of src/regions/<id>.js (and market.js):
 *   export async function create(ctx: RegionCtx): Promise<RegionInstance>
 *   export function createFar(ctx: RegionCtx): { group: THREE.Object3D, update?(time, dt, night) }   // ≤ BUDGET.far, static silhouettes
 *   export function createTroupe(ctx: RegionCtx, opts: {seed:number, members?:number}): Troupe     // regions only, not market
 * market.js additionally returns from create(): { setCeremony(on:boolean, t?:number) }  (crowd → spectator ring, stalls dim)
 */
/**
 * Core API handed to features (ceremony / traveller / compare) and kept on window.__dbg.app under ?debug.
 * Built by src/main.js from engine/*.js. Feature modules: export function createX(app) → see PLAN §6.4.
 * @typedef {Object} App
 * @property {typeof import('three')} THREE  @property {THREE.Scene} scene  @property {THREE.PerspectiveCamera} camera
 * @property {THREE.WebGLRenderer} renderer  @property {Object} controls (OrbitControls)  @property {URLSearchParams} params
 * @property {boolean} MOBILE  @property {boolean} HIGH  @property {() => number} tier
 * @property {Object} U  @property {(x:number,z:number)=>number} heightAt
 * @property {(x:number,z:number)=>{id:string, w:Object<string,number>}} biomeAt
 * @property {Object} regions  { ids, layout(id), center(id)→Vector3, toWorld(id,lx,ly,lz)→Vector3, module(id), content(id),
 *                               instance(id)→RegionInstance|null, ensure(id)→Promise<RegionInstance|null>, pin(id,on),
 *                               setOverview(on), ctx(id)→RegionCtx, market()→market instance|null }
 * @property {Object} cam      { flyTo(pos,tgt,{dur,raw,arc})→Promise, flyToRegion(id,{view:'home'|'stand'})→Promise,
 *                               focus(object3D,{radius,view})→Promise, lock(on), setFollow(fn|null) /* fn(dt)→{pos,tgt} *\/, home() }
 * @property {Object} ui       { openCard(cardId), closeCard(), onCardClose(cb), setMode(name), mode(), onMode(cb),
 *                               banner(spec|null) /* {lines:[{zh,py,ar}], color, ms?} *\/, countdown(n|null), glow(color,k),
 *                               overlay(name, on) /* 'tapToJoin' etc. *\/, setDock(on) }
 * @property {Object} world    { setNight(n01, durSec), night(), flash(color, k), setFogMul(k) }
 * @property {Object} audio    AudioHub { ctx, unlocked, unlock(), onUnlock(cb), bus(name)→GainNode, setMuted(on), muted,
 *                               registerAmbience(id, factory: (hub) → {output, update(level), stop, music}), music /* set by features/music.js *\/ }
 * @property {Object} loop     { add(fn(time, dt)), remove(fn) }
 * @property {Object} picking  { add(object3D, cardId), remove(object3D) }
 * @property {Object} features { ceremony, traveller, compare }   (filled by main after create)
 */
