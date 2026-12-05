// kit/costumes.js — costume specs per culture, from research/<id>/world.json → clothing.notes (menggu: menggu-steppe people.js/props.js colours).
// COSTUMES[id] = { m: Spec, f: Spec } for weiwuer, menggu, han, hui, zang, man + COSTUMES.neutral (traveller's plain cream robe).
// Spec = {
//   pieces: string[]   costume pieces built by human.js (see PIECES there): robe, wrap, round, openFront, sash, sleevesBroad, sleevesLong,
//                      cuffHoof, vest, magua, apron, braids, tibBraids, bun, beard, mustache, necklace, earrings, platform, boots, shoes,
//                      hats: doppa, coneHat, furHat, scarf, gaitou, whiteCap, tibHat, manHat, qitou, hanCap
//   len     robe length 0..1 (0 = no robe, 0.57 ≈ knee, 0.8 ≈ mid-calf, 1 = ankle), flare = hem radius (m, 0.16–0.3)
//   colors  { skin, hair, top, sleeve, robe, trim, sash, hat, hatTrim, legs, over, boots, accent, shirt }  (missing sleeve/robe = top)
//   pat     { top|robe|sleeve|over|hat: mat.PAT id }  fragment-shader patterns (ikat, pangden, pinstripe, floral, motif)
//   variants: colour overrides; buildPerson(id, {variant}) picks variants[variant % n] (variant 0 = base colours)
//   s, girth  body scale / girth
// }
import { PAT } from './mat.js';

const SKIN = ['#b07a52', '#c08a62', '#a06c48', '#b88760'];
export const ROLES = ['skin', 'hair', 'top', 'sleeve', 'robe', 'trim', 'sash', 'hat', 'hatTrim', 'legs', 'over', 'boots', 'accent', 'shirt'];

export const COSTUMES = {
  weiwuer: {
    // chapan: long open-front dark robe to mid-calf, thin stripes, sash; white shirt; dark trousers; black boots; doppa
    m: {
      pieces: ['robe', 'openFront', 'sash', 'boots', 'doppa', 'mustache'], len: 0.78, flare: 0.22,
      colors: { skin: '#b8835a', hair: '#1a1210', top: '#1d2333', trim: '#2b3145', sash: '#6b4a2a', hat: '#14261c', hatTrim: '#14261c', legs: '#222226', boots: '#151110', shirt: '#efebe2' },
      pat: { top: PAT.PINSTRIPE, robe: PAT.PINSTRIPE, sleeve: PAT.PINSTRIPE, hat: PAT.MOTIF },
      variants: [{}, { top: '#3a2a20', trim: '#4a3628', sash: '#B3122E', hat: '#141414' }, { top: '#1a2a4a', trim: '#24365a', sash: '#1F8A8A', hat: '#1b3a28' }],
    },
    // etles ikat dress knee-to-calf, trousers, short dark velvet vest, doppa or scarf, long braids
    f: {
      pieces: ['robe', 'round', 'vest', 'shoes', 'braids', 'doppa', 'earrings'], len: 0.72, flare: 0.26, girth: 0.9, s: 0.95,
      colors: { skin: '#c08a62', hair: '#1a1210', top: '#C8102E', trim: '#E8B90C', sash: '#1F1F1F', hat: '#1b3a28', hatTrim: '#1b3a28', legs: '#2a1d2a', over: '#1c1a24', boots: '#1a1210', accent: '#D9A441' },
      pat: { top: PAT.IKAT, robe: PAT.IKAT, sleeve: PAT.IKAT, hat: PAT.MOTIF },
      variants: [{}, { top: '#1B7F5B', trim: '#E8B90C', hat: '#141414', __pat: PAT.IKAT2 }, { top: '#E8B90C', over: '#3a1420', hat: '#B3122E', __scarf: true }],
    },
  },
  menggu: {
    // deel (right-closing robe, long), sash, boots with red trim, cone hat (menggu-steppe colours)
    m: {
      pieces: ['robe', 'wrap', 'sash', 'boots', 'coneHat', 'mustache'], len: 0.8, flare: 0.24,
      colors: { skin: '#a8714a', hair: '#16100d', top: '#1F4E8C', trim: '#D9A441', sash: '#D9A441', hat: '#B8332B', hatTrim: '#2a2320', legs: '#2b2b33', boots: '#2c1b12', accent: '#B8332B' },
      variants: [{}, { top: '#c08a2e', trim: '#1F4E8C', sash: '#B8332B', hat: '#1F4E8C' }, { top: '#7a2a2a', trim: '#D9A441', sash: '#1F4E8C', hat: '#16284a' }],
    },
    f: {
      pieces: ['robe', 'wrap', 'sash', 'boots', 'furHat', 'braids', 'earrings'], len: 0.86, flare: 0.24, girth: 0.9, s: 0.95,
      colors: { skin: '#b07a52', hair: '#16100d', top: '#2f7a4a', trim: '#D9A441', sash: '#B8332B', hat: '#B8332B', hatTrim: '#3a2a1e', legs: '#2b2b33', boots: '#2c1b12', accent: '#D9A441' },
      variants: [{}, { top: '#6b3a8c', sash: '#D9A441', hat: '#1F4E8C' }, { top: '#1F4E8C', sash: '#D9A441', hat: '#B8332B' }],
    },
  },
  han: {
    // 交领右衽 broad-sleeved one-piece robe to the ankle; deep blue / grey-green daily, red+gold ceremonial; black cap or top-knot crown
    m: {
      pieces: ['robe', 'wrap', 'sash', 'sleevesBroad', 'shoes', 'hanCap'], len: 1, flare: 0.25,
      colors: { skin: '#c49068', hair: '#141010', top: '#2b3f66', trim: '#1a1c22', sash: '#1a1c22', hat: '#151515', hatTrim: '#151515', legs: '#2a2a2e', boots: '#151515', accent: '#D9A441' },
      variants: [{}, { top: '#5a7266', trim: '#2a332e', sash: '#2a332e' }, { top: '#a8231d', trim: '#D9A441', sash: '#D9A441' }],
    },
    // short jacket 襦 (white/pink, contrasting collar band) + long high-waisted skirt (red/green/pink) tied with a ribbon; bun + hairpin
    f: {
      pieces: ['robe', 'wrap', 'sash', 'sleevesBroad', 'shoes', 'bun'], len: 1, flare: 0.27, girth: 0.88, s: 0.94,
      colors: { skin: '#c9966e', hair: '#141010', top: '#f3ece4', robe: '#b3262a', trim: '#b3262a', sash: '#e8c56a', hat: '#141010', legs: '#b3262a', boots: '#7a2a2a', accent: '#D9A441' },
      variants: [{}, { top: '#f0d2d6', robe: '#2f6b4f', trim: '#2f6b4f', sash: '#f3ece4' }, { top: '#e9eef2', robe: '#d98aa0', trim: '#7a3b5a', sash: '#7a3b5a' }],
    },
  },
  hui: {
    // white brimless round cap, white front-buttoned shirt, black sleeveless vest, dark trousers, black cloth shoes; older men a short beard
    m: {
      pieces: ['vest', 'round', 'shoes', 'whiteCap'], len: 0,
      colors: { skin: '#c08a62', hair: '#1a1410', top: '#f4f2ec', trim: '#f4f2ec', sash: '#1a1a1a', hat: '#f6f5f0', hatTrim: '#f6f5f0', legs: '#1e1e22', over: '#18181c', boots: '#141414' },
      variants: [{}, { __beard: true, hair: '#8a8580' }, { hat: '#f6f5f0', over: '#23242a', legs: '#2a2a30' }],
    },
    // 盖头 headscarf covering hair, ears, neck and chest (face visible; green girls / black married / white elderly), side-fastened top, long skirt
    f: {
      pieces: ['robe', 'wrap', 'shoes', 'gaitou'], len: 1, flare: 0.22, girth: 0.9, s: 0.94,
      colors: { skin: '#c9966e', hair: '#1a1410', top: '#2f5d6a', robe: '#1e2a30', trim: '#D9A441', sash: '#1e2a30', hat: '#1F7A4D', hatTrim: '#1F7A4D', legs: '#1e2a30', boots: '#141414' },
      variants: [{}, { hat: '#151515', hatTrim: '#151515', top: '#5a3a5e' }, { hat: '#f3f1ea', hatTrim: '#f3f1ea', top: '#3a4a6a' }],
    },
  },
  zang: {
    // chuba: dark right-closing robe hitched to the knee, wide contrasting hem/cuff trim, sash, long sleeves; white/ochre shirt; high boots; fur-brimmed hat with brocade crown
    m: {
      pieces: ['robe', 'wrap', 'sash', 'sleevesLong', 'boots', 'tibHat'], len: 0.6, flare: 0.27, girth: 1.08,
      colors: { skin: '#9c6644', hair: '#16100d', top: '#3a1a1e', trim: '#2FA4B5', sash: '#E8A33D', hat: '#C9A227', hatTrim: '#5a3a22', legs: '#2a2420', boots: '#7A1F2B', accent: '#E0583A', shirt: '#efe8d8' },
      variants: [{}, { top: '#2a2420', trim: '#7A1F2B', sash: '#2FA4B5' }, { top: '#5a2a1e', trim: '#E8A33D', sash: '#7A1F2B', hat: '#7A1F2B' }],
    },
    // ankle-length dark chuba, white/red blouse sleeves, striped pangden apron, broad sash, many braids with coral/turquoise/amber
    f: {
      pieces: ['robe', 'wrap', 'sash', 'apron', 'shoes', 'tibBraids', 'necklace', 'earrings'], len: 1, flare: 0.25, girth: 0.92, s: 0.94,
      colors: { skin: '#a66e4a', hair: '#16100d', top: '#2a1c1c', sleeve: '#efe6d6', trim: '#E8A33D', sash: '#2FA4B5', hat: '#2a1c1c', legs: '#2a1c1c', over: '#7A1F2B', boots: '#7A1F2B', accent: '#E0583A' },
      pat: { over: PAT.PANGDEN },
      variants: [{}, { sleeve: '#b8332b', sash: '#d98aa0' }, { top: '#3a2418', sleeve: '#efe6d6', sash: '#2E7D4F' }],
    },
  },
  man: {
    // one-piece robe, round collar, narrow sleeves ending in 马蹄袖, side fastening; 马褂 to the navel; hat with red tassel; boots
    m: {
      pieces: ['robe', 'wrap', 'magua', 'cuffHoof', 'boots', 'manHat'], len: 1, flare: 0.2,
      colors: { skin: '#c08a62', hair: '#141010', top: '#7A1F2B', trim: '#1a1a1a', sash: '#141414', hat: '#2a2020', hatTrim: '#141414', legs: '#1a1a1a', over: '#1F2F5C', boots: '#141414', accent: '#c8272d' },
      variants: [{}, { top: '#3a5a7a', over: '#141414' }, { top: '#5a4a2a', over: '#1E2F66' }],
    },
    // robe like the men's, more decorated (embroidered borders); 旗头/大拉翅 flat black headdress with flowers; 花盆底 platform shoes; earrings
    f: {
      pieces: ['robe', 'wrap', 'cuffHoof', 'platform', 'qitou', 'earrings'], len: 1, flare: 0.21, girth: 0.88, s: 0.93,
      colors: { skin: '#c9966e', hair: '#141010', top: '#1E2F66', trim: '#EDE3C8', sash: '#1E2F66', hat: '#121212', hatTrim: '#121212', legs: '#1E2F66', boots: '#f0ece4', accent: '#d9506e' },
      pat: { top: PAT.FLORAL, robe: PAT.FLORAL, sleeve: PAT.FLORAL },
      variants: [{}, { top: '#7a2a4a', trim: '#e8d9b0' }, { top: '#2e6b5a', trim: '#EDE3C8', accent: '#c8272d' }],
    },
  },
  // the traveller's starting outfit: a plain cream travelling robe with a sash
  neutral: {
    m: {
      pieces: ['robe', 'round', 'sash', 'boots'], len: 0.66, flare: 0.21,
      colors: { skin: '#b9845a', hair: '#16100d', top: '#e9dfcb', trim: '#cbbd9e', sash: '#8a6a44', hat: '#e9dfcb', hatTrim: '#cbbd9e', legs: '#6a5a48', boots: '#4a3424', shirt: '#f3ede0' },
      variants: [{}],
    },
    f: {
      pieces: ['robe', 'round', 'sash', 'shoes', 'bun'], len: 0.9, flare: 0.22, girth: 0.9, s: 0.94,
      colors: { skin: '#c08a62', hair: '#16100d', top: '#e9dfcb', trim: '#cbbd9e', sash: '#8a6a44', hat: '#16100d', legs: '#6a5a48', boots: '#4a3424', accent: '#cbbd9e' },
      variants: [{}],
    },
  },
};

/** Resolve a spec + variant into { pieces, colors (all ROLES filled), pat, len, flare, s, girth }. */
export function resolveCostume(id, sex = 'm', variant = 0) {
  const base = (COSTUMES[id] || COSTUMES.neutral)[sex === 'f' ? 'f' : 'm'];
  const v = base.variants[(variant | 0) % base.variants.length] || {};
  const colors = { ...base.colors };
  for (const k of Object.keys(v)) if (!k.startsWith('__')) colors[k] = v[k];
  colors.skin = colors.skin || SKIN[variant % SKIN.length];
  colors.sleeve = colors.sleeve || colors.top; colors.robe = colors.robe || colors.top;
  colors.over = colors.over || colors.top; colors.shirt = colors.shirt || '#efebe2';
  colors.accent = colors.accent || colors.trim; colors.hatTrim = colors.hatTrim || colors.hat;
  colors.boots = colors.boots || '#1a1410';
  const pat = { ...(base.pat || {}) };
  if (v.__pat) for (const k of Object.keys(pat)) if (pat[k] === PAT.IKAT) pat[k] = v.__pat;
  let pieces = [...base.pieces];
  if (v.__scarf) pieces = pieces.map((p) => (p === 'doppa' ? 'scarf' : p));
  if (v.__beard) pieces.push('beard');
  return { pieces, colors, pat, len: base.len, flare: base.flare ?? 0.22, s: base.s ?? 1, girth: base.girth ?? 1 };
}
