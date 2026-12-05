// Music (PLAN §11). Ceremony agent W2 (procedural ceremony score) + AUDIO-ENGINE W4 (world soundtrack, culture clips).
// createMusic(hub, app) → { scheduleCeremony(audioT0, fromT), stop(), voices, playCulture(cardId) → Promise, stopCulture(),
//   cultureActive, onCultureEnd(cb), bindStrip(el), update(dt), ambient (no-op) }; sets hub.music and is app.features.music.
// W4 soundtrack: one original piece (assets/audio/soundtrack.m4a, rendered by tools/world/w4-audio-soundtrack.mjs) streams
//   through two <audio> elements → MediaElementSource → own gain → `music` bus (never decoded whole: phone RAM). It loads
//   only once sound is turned on, loops by crossfading the two elements over the file's overlap (identical content, so no
//   gap or click on iOS / Chrome), plays everywhere without region changes, ducks to 20 % in 0.6 s while a culture clip
//   plays, comes back in 1.5 s, and fades out for the ceremony (whose own synced score below is unchanged).
// W4 culture clips: a card with theme 'music' plays assets/audio/culture/<file> from index.json (small, decoded into an
//   AudioBuffer: robust on iOS without per-element gesture rules), else a 24 s procedural rendition of that culture's voice.
// Six culture voices from research/<id>/world.json `music` notes, shared tonic D, 120 BPM grid from CEREMONY.MUSIC_T0:
//   weiwuer  plucked dutar (Karplus-Strong, buzzy, D–A drone strum) + dap frame drum (dum / tak / jingles), maqam-like mode
//   menggu   bowed 马头琴 (menggu-steppe body resonances, portamento, blooming vibrato) + low drone, pentatonic long-song
//   han      锣鼓 (big drum, gong, cymbals) + 唢呐 (nasal double reed: saw → band-pass 1–3 kHz, vibrato), 宫商角徵羽 pentatonic
//   hui      花儿 voice (formants 700 / 1200 Hz, wide vibrato, phrase-end slide) on a sol-mode row + 口弦 jaw-harp twang + low thump
//   zang     扎木聂 bright dry pluck + paired 长号 dungchen drone (D2, slow swell) + foot stamps on 1 & 3, yu-mode pentatonic
//   man      单鼓 dry thump + 腰铃 waist-bell crash on 2 & 4 + 八角鼓 jingles off-beat + voice-like lead, gong/zhi pentatonic
// Ceremony score (time = ceremony seconds): heartbeat 0–10 → opening hit 10 → each slot S−2…S+10 (cross-fade) →
// finale layers at 72 + k → full song 77–84 → final chord 84. Lookahead scheduler (25 ms tick, 200 ms window); ≤ 12 voices on phones.
import { CEREMONY, REGION_ORDER } from '../contracts.js';
import { SOUNDTRACK, CULTURE_DIR, CULTURE_OF, FALLBACK, PLAY_STR } from '../content/music.js';

const MOBILE = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
const CAP = MOBILE ? 12 : 24;
const B = CEREMONY.BEAT, T0 = CEREMONY.MUSIC_T0, STEP = B / 4;   // 16th = 0.125 s
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- tunes: [midi | 0 rest, beats]; 16 beats each
const TUNE = {
  weiwuer: [[62, .5], [63, .5], [66, 1], [67, .5], [66, .5], [63, 1], [62, .5], [66, .5], [69, 1], [70, .5], [69, .5], [67, 1],
    [66, .5], [67, .5], [69, .5], [67, .5], [66, 1], [63, 1], [62, 2], [0, 2]],
  menggu: [[69, 3], [71, 1], [69, 2], [66, 2], [64, 3], [62, 1], [64, 2], [62, 2]],
  han: [[74, .5], [76, .5], [74, .5], [71, .5], [69, 1], [71, 1], [74, .5], [71, .5], [69, .5], [66, .5], [69, 2],
    [66, .5], [69, .5], [71, .5], [74, .5], [76, 1], [74, 1], [71, .5], [69, .5], [66, .5], [64, .5], [62, 2]],
  hui: [[69, 1], [74, 2], [76, 1], [74, 2], [71, .5], [69, .5], [67, 1], [69, 1.5], [74, .5], [69, 1], [67, 1], [62, 3], [0, 1]],
  zang: [[74, .5], [72, .5], [69, 1], [67, .5], [69, .5], [72, 1], [74, .5], [72, .5], [69, .5], [67, .5], [65, 1], [62, 1],
    [62, .5], [65, .5], [67, .5], [69, .5], [72, 1], [69, 1], [67, .5], [65, .5], [62, 1], [62, 2]],
  man: [[66, 1], [69, 1], [71, .5], [69, .5], [66, 1], [64, 1], [66, .5], [64, .5], [62, 2], [69, 1], [71, 1], [74, 1], [71, 1],
    [69, .5], [66, .5], [64, 1], [62, 2]],
  // the finale's one song (D major pentatonic) — every culture plays its own part of it
  song: [[69, 1], [71, .5], [69, .5], [66, 1], [64, 1], [62, 1], [64, .5], [66, .5], [69, 2], [71, 1], [74, 1], [71, .5], [69, .5], [66, 1],
    [64, 1], [66, 1], [62, 2]],
};
// melody → Map(stepInLoop → [midi, durSteps, prevMidi, last])
function index(t) {
  const m = new Map(); let s = 0, prev = t[t.length - 1][0] || t[0][0];
  t.forEach(([n, d], i) => { const st = Math.round(d * 4); if (n) m.set(s, [n, st, prev, i === t.length - 1 || !t[i + 1][0]]); if (n) prev = n; s += st; });
  return { map: m, len: s };
}
const IDX = Object.fromEntries(Object.entries(TUNE).map(([k, t]) => [k, index(t)]));
const LEAD = { weiwuer: 'dutar', menggu: 'morin', han: 'suona', hui: 'huaer', zang: 'dranyen', man: 'lead' };
// finale parts: which instrument plays the shared song (others play rhythm / drone parts)
const FIN_MELODY = { han: 'suona', menggu: 'morin', hui: 'huaer' };

// ---------------------------------------------------------------- level of each culture at ceremony time tc (0..1)
function level(id, tc) {
  const k = REGION_ORDER.indexOf(id), S = CEREMONY.SLOTS[k].S;
  let v = 0;
  if (tc >= S - 2 && tc < S + 10) v = tc < S ? (tc - S + 2) / 2 : tc < S + 8 ? 1 : 1 - (tc - S - 8) / 2;
  const [f0, f1] = CEREMONY.FINALE;
  if (tc >= f0 + k * CEREMONY.FINALE_LAYER_STEP && tc < f1) v = Math.max(v, 0.8);
  return v;
}

export function createMusic(hub, app = null) {
  const api = { voices: {}, ambient() {}, scheduleCeremony, stop, active: false, cultureActive: false };
  if (hub) hub.music = api;
  let ctx = null, out = null, amb = null, rev = null, body = null, buf = null;
  let timer = 0, a0 = 0, cursor = 0, ends = [], drones = [];
  Object.defineProperty(api, 'a0', { get: () => a0 });   // AudioContext time of ceremony t = 0 (ceremony checks drift against it)
  const lastPitch = {};

  // ---------------------------------------------------------------- setup (lazy, after unlock)
  function setup() {
    if (ctx || !hub || !hub.ctx) return !!ctx;
    ctx = hub.ctx;
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(hub.bus('ceremony'));
    amb = ctx.createGain(); amb.gain.value = 0.55;   // W4: exploring phrases removed, so this send goes nowhere
    // small room reverb (shared send)
    rev = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * 0.5; }
    rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.32; rev.connect(rg); rg.connect(out); rg.connect(amb);
    // 马头琴 body resonances (menggu-steppe)
    body = ctx.createGain(); let node = body;
    for (const [f, q, g] of [[290, 1.4, 6], [560, 1.6, 4], [1350, 2, 3], [3200, 1, -8]]) {
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = f; pk.Q.value = q; pk.gain.value = g; node.connect(pk); node = pk;
    }
    body.out = ctx.createGain(); body.out.gain.value = 0.5; node.connect(body.out);
    const bw = ctx.createGain(); bw.gain.value = 0.25; body.out.connect(bw); bw.connect(rev);
    buf = makeBuffers(ctx);
    return true;
  }
  // route: dest = out (ceremony) or amb (exploring)
  let dest = null;
  const send = (node, wet = 0.25) => { node.connect(dest); if (wet > 0) { const g = ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(rev); } };

  // ---------------------------------------------------------------- voice budget
  function take(t, dur) {
    let live = 0; for (let i = ends.length - 1; i >= 0; i--) { if (ends[i] < ctx.currentTime) ends.splice(i, 1); else if (ends[i] > t) live++; }
    if (live >= CAP) return false;
    ends.push(t + dur); return true;
  }

  // ---------------------------------------------------------------- instruments
  function shot(b, t, gain, rate = 1, wet = 0.2, pan = 0) {
    if (!take(t, b.duration / rate)) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = gain;
    let n = s.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
    send(n, wet); s.start(t);
  }
  function pluck(kind, t, m, gain) {
    const key = kind + m;
    if (!buf.ks[key]) buf.ks[key] = ksBuffer(ctx, hz(m), kind);
    shot(buf.ks[key], t, gain, 1, 0.3, kind === 'dutar' ? -0.2 : 0.2);
  }
  // sustained melodic voices: morin (bowed), suona (reed), huaer (voice), lead (manchu voice-like)
  function sustain(kind, t, m, durS, prev, last, gain) {
    if (!take(t, durS + 0.4)) return;
    const f = hz(m), fp = hz(prev || m);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    const amp = ctx.createGain(); amp.gain.value = 0;
    const vib = ctx.createOscillator(), vd = ctx.createGain(); vib.connect(vd); vd.connect(o1.detune); vd.connect(o2.detune);
    let tail = amp;
    if (kind === 'morin') {
      o1.type = o2.type = 'sawtooth'; o2.detune.value = 7;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.setTargetAtTime(2200, t, 0.3);
      o1.connect(lp); o2.connect(lp); lp.connect(amp); amp.connect(body); body.out.connect(dest); vib.frequency.value = 5.3;
      vd.gain.setValueAtTime(0, t); vd.gain.setTargetAtTime(16, t + 0.4, 0.35);
      amp.gain.setTargetAtTime(0.16 * gain, t, 0.06); tail = null;
    } else if (kind === 'suona') {
      o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -4;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.9;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
      const g2 = ctx.createGain(); g2.gain.value = 0.35;
      o1.connect(bp); o2.connect(g2); g2.connect(bp); bp.connect(hp); hp.connect(amp); vib.frequency.value = 5.6; vd.gain.value = 14;
      amp.gain.setTargetAtTime(0.2 * gain, t, 0.02);
    } else if (kind === 'huaer') {
      o1.type = 'sawtooth'; o2.type = 'triangle'; o2.detune.value = 1200;
      const mix = ctx.createGain(); mix.gain.value = 1; o1.connect(mix); const g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(mix);
      for (const [ff, q, gg] of [[700, 5, 1], [1200, 6, 0.6], [2600, 6, 0.18]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; const g = ctx.createGain(); g.gain.value = gg; mix.connect(bp); bp.connect(g); g.connect(amp); }
      vib.frequency.value = 5.8; vd.gain.setValueAtTime(8, t); vd.gain.setTargetAtTime(34, t + 0.25, 0.3);
      amp.gain.setTargetAtTime(0.34 * gain, t, 0.07);
    } else {
      o1.type = 'triangle'; o2.type = 'square'; o2.detune.value = 3;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      const g2 = ctx.createGain(); g2.gain.value = 0.18; o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(amp);
      vib.frequency.value = 5; vd.gain.value = 10; amp.gain.setTargetAtTime(0.22 * gain, t, 0.03);
    }
    for (const o of [o1, o2]) { o.frequency.setValueAtTime(fp, t); o.frequency.exponentialRampToValueAtTime(f, t + (kind === 'suona' || kind === 'lead' ? 0.03 : 0.09)); }
    const end = t + durS;
    if (last && (kind === 'huaer' || kind === 'morin')) for (const o of [o1, o2]) o.frequency.setTargetAtTime(f * 0.944, end - Math.min(0.5, durS * 0.4), 0.12); // phrase-end slide down
    amp.gain.setTargetAtTime(0, end - 0.06, kind === 'morin' ? 0.12 : 0.05);
    if (tail) send(tail, kind === 'suona' ? 0.18 : 0.3);
    for (const o of [o1, o2, vib]) { o.start(t); o.stop(end + 0.5); }
  }
  // long drones: dungchen pair (zang) / low bowed drone (menggu) / final chord pad
  function drone(kind, t, dur, gain, m = 38) {
    if (!take(t, dur)) return;
    const amp = ctx.createGain(); amp.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'dungchen' ? 380 : 520; lp.Q.value = kind === 'dungchen' ? 3 : 1;
    const os = (kind === 'chord' ? [m, m + 7, m + 12, m + 16, m + 19] : [m, m]).map((n, i) => {
      const o = ctx.createOscillator(); o.type = kind === 'chord' ? (i ? 'triangle' : 'sawtooth') : 'sawtooth';
      o.frequency.value = hz(n) * (kind === 'dungchen' && i ? 1.006 : 1); o.connect(lp); return o;
    });
    const vib = ctx.createOscillator(), vd = ctx.createGain(); vib.frequency.value = kind === 'dungchen' ? 0.6 : 4.5; vd.gain.value = kind === 'dungchen' ? 9 : 4;
    vib.connect(vd); os.forEach((o) => vd.connect(o.detune));
    lp.connect(amp); send(amp, 0.4);
    const atk = kind === 'chord' ? 0.05 : Math.min(2, dur * 0.25);
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(gain, t + atk);
    if (kind === 'dungchen') { lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(520, t + dur * 0.6); }
    amp.gain.setTargetAtTime(0, t + dur - (kind === 'chord' ? dur * 0.85 : 1.2), kind === 'chord' ? 1.4 : 0.4);
    for (const o of [...os, vib]) { o.start(t); o.stop(t + dur + 1.5); }
    drones.push(amp);
  }

  // ---------------------------------------------------------------- per-step score (n = 16th index since MUSIC_T0)
  function rhythm(id, n, t, g, fin) {
    const s16 = ((n % 16) + 16) % 16, s8 = s16 >> 1, on8 = (s16 & 1) === 0, beat = s16 % 4 === 0, bar = s16 === 0;
    const bi = s16 >> 2; // beat in bar 0..3
    switch (id) {
      case 'weiwuer': { // dap: dum . tak dum | tak . dum tak (8ths) + jingles off-beat 16ths + dutar drone strum on beats 1 & 3
        const pat = 'D.TDT.DT';
        if (on8) { const c = pat[s8]; if (c === 'D') shot(buf.dum, t, 0.55 * g); else if (c === 'T') shot(buf.tak, t, 0.35 * g); }
        if (s16 % 4 === 2 || s16 % 4 === 3) shot(buf.jingle, t, 0.12 * g, 1 + (s16 & 1) * 0.08, 0.1, 0.3);
        if (!fin && (bi === 0 || bi === 2) && beat) { pluck('dutar', t, 50, 0.22 * g); pluck('dutar', t + 0.012, 57, 0.18 * g); }
        if (fin && on8) pluck('dutar', t, [62, 69, 74, 69][s8 % 4], 0.22 * g);
        break;
      }
      case 'menggu': // low drone renewed every 2 bars + soft gallop figure (x . x x)
        if (s16 === 0 && (n >> 4) % 2 === 0) drone('bowdrone', t, 4.2, 0.09 * g, 38);
        if (s16 % 4 === 0 || s16 % 4 === 2 || s16 % 4 === 3) shot(buf.thump, t, (s16 % 4 === 0 ? 0.2 : 0.12) * g, 1.2, 0.1);
        break;
      case 'han': // big drum every beat, roll before phrase ends, gong on bars 1 & 3, cymbals off-beats
        if (beat) shot(buf.bigdrum, t, 0.6 * g);
        if ((n >> 4) % 2 === 1 && s16 >= 12) shot(buf.bigdrum, t, 0.28 * g, 1.1);
        if (bar && (n >> 4) % 2 === 0) shot(buf.gong, t, 0.32 * g, 1, 0.4);
        if (s16 % 4 === 2) shot(buf.cymbal, t, 0.22 * g, 1, 0.2, 0.25);
        break;
      case 'hui': // 口弦 twang on beats + some 8ths; frame-drum thump on 1 & 3
        if (beat || s16 === 6 || s16 === 14) shot(buf.jaw, t, 0.3 * g, 1, 0.25, -0.3);
        if (bi % 2 === 0 && beat) shot(buf.thump, t, 0.4 * g);
        break;
      case 'zang': // dungchen pair renewed every 4 bars; foot stamps on 1 & 3
        if (s16 === 0 && (((n >> 4) % 4) + 4) % 4 === 0) drone('dungchen', t, 8.2, 0.16 * g, 38);
        if (beat && bi % 2 === 0) shot(buf.stamp, t, 0.5 * g);
        break;
      case 'man': // 单鼓 thump on 1 & 3 (+ the "and" of 4), 腰铃 on 2 & 4, 八角鼓 jingles off-beat 8ths
        if ((beat && bi % 2 === 0) || s16 === 14) shot(buf.thump, t, 0.5 * g, 0.9);
        if (beat && bi % 2 === 1) shot(buf.bells, t, 0.3 * g, 1, 0.25, 0.2);
        if (s16 % 4 === 2) shot(buf.jingle, t, 0.14 * g, 1.15, 0.1, -0.25);
        break;
      default:
    }
  }
  function melody(id, n, n0, t, g, fin) {
    const tune = fin ? (FIN_MELODY[id] ? IDX.song : null) : IDX[id];
    if (!tune) { if (fin && id === 'zang' && n % 8 === 0) pluck('dranyen', t, [62, 69, 74, 66][(n >> 3) % 4], 0.2 * g); return; }
    const s = (((n - n0) % tune.len) + tune.len) % tune.len, e = tune.map.get(s);
    if (!e) return;
    const [m0, st, prev, last] = e, kind = fin ? FIN_MELODY[id] : LEAD[id];
    const m = fin && id === 'menggu' ? m0 - 12 : fin && id === 'hui' ? m0 + 12 : m0;
    const pv = fin && id === 'menggu' ? prev - 12 : fin && id === 'hui' ? prev + 12 : prev;
    if (fin && id === 'hui' && st < 4) return;               // the voice only holds the long notes of the song (ornament layer)
    if (kind === 'dutar' || kind === 'dranyen') pluck(kind, t, m, (kind === 'dutar' ? 0.42 : 0.36) * g);
    else sustain(kind, t, m, st * STEP, lastPitch[id] || pv, last, g);
    lastPitch[id] = m;
  }
  function step(n, tc) {
    const t = a0 + tc;
    if (tc < T0) return;
    if (Math.abs(tc - T0) < 1e-6) { // opening hit
      shot(buf.bigdrum, t, 0.9); shot(buf.gong, t, 0.55, 0.9, 0.5); shot(buf.cymbal, t, 0.4, 0.9, 0.3); drone('chord', t, 3.5, 0.08, 50);
    }
    const [f0, f1] = CEREMONY.FINALE;
    if (Math.abs(tc - f1) < 1e-6) { // final chord at 84
      shot(buf.bigdrum, t, 0.9); shot(buf.gong, t, 0.6, 0.85, 0.6); shot(buf.bells, t, 0.35); shot(buf.cymbal, t, 0.35, 0.8, 0.4);
      drone('chord', t, 6.5, 0.12, 50); drone('dungchen', t, 6, 0.12, 38); pluck('dutar', t + 0.02, 62, 0.4); pluck('dranyen', t + 0.05, 69, 0.35);
      return;
    }
    if (tc >= f1) return;
    const fin = tc >= f0;
    for (const id of REGION_ORDER) {
      const g = level(id, tc);
      if (g < 0.02) continue;
      const k = REGION_ORDER.indexOf(id);
      const n0 = fin ? Math.round((f0 - T0) / STEP) : Math.round((CEREMONY.SLOTS[k].S - 2 - T0) / STEP);
      rhythm(id, n, t, g, fin);
      melody(id, n, n0, t, g, fin);
    }
  }
  function heartbeat(tc) { // countdown 0..9: lub-dub, growing
    const t = a0 + tc, k = tc / 10;
    shot(buf.thump, t, 0.35 + 0.4 * k, 0.75, 0.15); shot(buf.thump, t + 0.2, 0.22 + 0.25 * k, 0.8, 0.15);
  }

  // ---------------------------------------------------------------- scheduler
  function tick() {
    if (!ctx) return;
    const now = ctx.currentTime - a0, horizon = now + 0.2;
    while (cursor < horizon) {
      const tc = cursor;
      if (tc >= now + 0.005) {
        if (tc < T0) { if (Math.abs(tc - Math.round(tc)) < 1e-6 && tc >= 0) heartbeat(tc); }
        else step(Math.round((tc - T0) / STEP), tc);
      }
      cursor = Math.round((cursor + STEP) * 1000) / 1000;
      if (cursor > CEREMONY.TOTAL) { clearInterval(timer); timer = 0; break; }
    }
  }
  /** audioT0 = AudioContext time of ceremony t = 0; fromT = ceremony time to start at (late join → from the current bar). */
  function scheduleCeremony(audioT0, fromT = 0) {
    stop(true);
    if (!setup()) return false;
    dest = out; a0 = audioT0; api.active = true; stLevel();
    out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setValueAtTime(0.9, ctx.currentTime);
    const now = ctx.currentTime - a0;
    const from = Math.max(fromT, now, 0);
    // late joiners: start on the next 16th; long drones that should be sounding are started now
    cursor = Math.ceil(from / STEP - 1e-6) * STEP;
    if (from > T0 + 0.5) {
      const z = level('zang', from), mg = level('menggu', from);
      if (z > 0.05 && from < CEREMONY.FINALE[1]) drone('dungchen', ctx.currentTime + 0.05, 4, 0.14 * z, 38);
      if (mg > 0.05 && from < CEREMONY.FINALE[1]) drone('bowdrone', ctx.currentTime + 0.05, 3, 0.08 * mg, 38);
    }
    timer = setInterval(tick, 25); tick();
    return true;
  }
  function stop(quick) {
    if (timer) clearInterval(timer); timer = 0; api.active = false;
    if (!ctx) return;
    stLevel();
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + (quick ? 0.05 : 0.6));
    // a fresh output node so stragglers scheduled ahead stay silent
    const old = out; setTimeout(() => { try { old.disconnect(); } catch (e) { /* ignore */ } }, quick ? 80 : 700);
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(hub.bus('ceremony'));
    rev.disconnect(); const rg = ctx.createGain(); rg.gain.value = 0.32; rev.connect(rg); rg.connect(out); rg.connect(amb);
    drones = []; ends = [];
  }

  // ---------------------------------------------------------------- W4: world soundtrack (two-element crossfade loop)
  const ST_GAIN = 0.8, DUCK = 0.2;
  const st = { els: [], g: [], gain: null, cur: 0, playing: false, xf: false, timer: 0, pauseT: 0, level: -1 };
  function stEnsure() {
    if (st.gain || !hub || !hub.ctx) return !!st.gain;
    const c = hub.ctx;
    st.gain = c.createGain(); st.gain.gain.value = 0; st.gain.connect(hub.bus('music'));
    for (let k = 0; k < 2; k++) {
      const el = new Audio(); el.preload = k ? 'none' : 'auto'; el.src = SOUNDTRACK.file;
      const g = c.createGain(); g.gain.value = k ? 0 : 1;
      c.createMediaElementSource(el).connect(g); g.connect(st.gain);
      el.addEventListener('ended', () => { if (st.playing && el === st.els[st.cur]) wrap(true); });
      el.addEventListener('error', () => { if (k === 0) console.warn('[music] soundtrack failed to load'); });
      st.els.push(el); st.g.push(g);
    }
    return true;
  }
  const quiet = (p) => { if (p && p.catch) p.catch(() => {}); };
  /** start / resume (inside the sound-on gesture the first time: also unlocks the second element for iOS). */
  function stPlay() {
    if (!stEnsure() || st.playing) return;
    st.playing = true; clearTimeout(st.pauseT);
    const a = st.els[st.cur], b = st.els[1 - st.cur];
    quiet(a.play());
    if (!b.__unlocked) { b.__unlocked = true; b.muted = true; b.preload = 'auto'; const p = b.play(); const done = () => { b.pause(); b.muted = false; }; if (p && p.then) p.then(done, done); else done(); }
    if (!st.timer) st.timer = setInterval(stTick, 250);
  }
  function stPause() {
    if (!st.playing) return;
    st.playing = false; clearInterval(st.timer); st.timer = 0;
    for (const el of st.els) el.pause();
    st.xf = false; st.g[st.cur].gain.value = 1; st.g[1 - st.cur].gain.value = 0;
  }
  // past the loop point the current element plays the overlap (= the loop's first seconds): start the other one in step and crossfade
  function stTick() {
    if (!st.playing || st.xf) return;
    const a = st.els[st.cur];
    if (a.currentTime >= SOUNDTRACK.loop + 0.25) wrap(false);
  }
  function wrap(ended) {
    const c = hub.ctx, a = st.els[st.cur], b = st.els[1 - st.cur], ga = st.g[st.cur].gain, gb = st.g[1 - st.cur].gain;
    st.xf = true;
    const off = ended ? SOUNDTRACK.overlap : Math.max(0, a.currentTime - SOUNDTRACK.loop + 0.03);
    try { b.currentTime = off; } catch (e) { /* not seekable yet: starts at 0 */ }
    quiet(b.play());
    const t = c.currentTime, X = ended ? 0.05 : Math.min(2.5, SOUNDTRACK.overlap - off - 0.5);
    gb.cancelScheduledValues(t); gb.setValueAtTime(0, t); gb.linearRampToValueAtTime(1, t + X);   // identical content: linear keeps the level
    ga.cancelScheduledValues(t); ga.setValueAtTime(ga.value, t); ga.linearRampToValueAtTime(0, t + X);
    st.cur = 1 - st.cur;
    setTimeout(() => { a.pause(); try { a.currentTime = 0; } catch (e) { /* ignore */ } st.xf = false; }, X * 1000 + 300);
  }
  /** soundtrack level: 0 during the ceremony, 20 % under a culture clip, else full. */
  function stLevel() {
    if (!st.gain) return;
    const cer = api.active || !!(app && app.ui && app.ui.mode && app.ui.mode() === 'ceremony');
    const lv = cer ? 0 : api.cultureActive ? DUCK : 1;
    if (lv === st.level) return;
    const c = hub.ctx, t = c.currentTime, g = st.gain.gain, up = lv > st.level;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.setTargetAtTime(lv * ST_GAIN, t, up ? (st.level === 0 && !api.cultureActive ? 0.8 : 0.5) : (lv === 0 ? 0.5 : 0.2)); // duck ≈ 0.6 s, back ≈ 1.5 s
    st.level = lv;
    clearTimeout(st.pauseT);
    if (lv === 0) st.pauseT = setTimeout(() => { if (st.level === 0) stPause(); }, 4000);   // ceremony: stop streaming
    else if (!hub.muted) stPlay();
  }
  function onMute(m) {
    if (m) { stopCulture(); clearTimeout(st.pauseT); st.pauseT = setTimeout(() => { if (hub.muted) stPause(); }, 1200); return; }
    if (!stEnsure()) return;
    st.level = -1; stPlay(); stLevel();
  }
  api.update = () => { if (st.gain && !hub.muted) stLevel(); };   // ~2 Hz from main: follows the ceremony mode in and out
  Object.defineProperty(api, 'soundtrack', { get: () => ({ playing: st.playing, cur: st.cur, level: st.level, t: st.els.length ? st.els[st.cur].currentTime : 0, els: st.els, gain: st.gain }) });

  // ---------------------------------------------------------------- W4: culture music on tap
  const cult = { seq: 0, id: null, src: null, out: null, t0: 0, dur: 0, timer: 0, endT: 0, info: null, ui: null, cbs: new Set() };
  let indexP = null;
  const loadIndex = () => (indexP || (indexP = fetch(CULTURE_DIR + 'index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)));
  const decode = (ab) => new Promise((res, rej) => { const p = hub.ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
  /** Play the culture music of a card (real recording, or the procedural fallback). Only one at a time. */
  async function playCulture(cardId) {
    stopCulture(true);
    if (!hub || !hub.ctx || !setup()) return false;
    const seq = ++cult.seq, cid = CULTURE_OF[cardId] || REGION_ORDER.find((r) => cardId.startsWith(r + '.')) || null;
    cult.id = cardId; api.cultureActive = true; stLevel();
    cult.out = ctx.createGain(); cult.out.gain.value = 0; cult.out.connect(hub.bus('music'));
    stripState('load', null);
    const idx = await loadIndex(), e = idx && (idx[cardId] || idx[cardId.slice(cardId.indexOf('.') + 1)]);   // 'weiwuer.dutar' or 'dutar'
    let buf = null;
    if (e && e.file) {
      try { const r = await fetch(/^(assets\/|\/|https?:)/.test(e.file) ? e.file : CULTURE_DIR + e.file); if (r.ok) buf = await decode(await r.arrayBuffer()); } catch (err) { buf = null; }
    }
    if (seq !== cult.seq) return false;                                  // superseded by another tap / stop
    const t = ctx.currentTime + 0.05;
    cult.out.gain.setValueAtTime(0, t); cult.out.gain.linearRampToValueAtTime(1, t + 0.25);
    if (buf) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.connect(cult.out); s.start(t);
      s.onended = () => { if (seq === cult.seq && cult.src === s) finish('end'); };
      cult.src = s; cult.t0 = t; cult.dur = buf.duration;
      cult.info = { title: e.title || {}, src: e.sourceUrl || '', real: true };
    } else {
      if (!cid) { finish('none'); return false; }
      cult.t0 = t; cult.dur = rendition(cid, 24, cult.out, t) - t;
      cult.endT = setTimeout(() => { if (seq === cult.seq) finish('end'); }, (cult.dur + 1.2) * 1000);
      cult.info = { title: FALLBACK[cid] || {}, src: '', real: false };
    }
    stripState('play', cult.info);
    return true;
  }
  // procedural rendition of a culture's own voice: its ceremony rhythm + melody parts, 8-step fade in / 16-step fade out
  function rendition(id, sec, outNode, t0) {
    const N = Math.round(sec / STEP); let n = 0;
    const pump = () => {
      const pd = dest; dest = outNode;
      const horizon = ctx.currentTime + 0.25;
      while (n < N && t0 + n * STEP < horizon) {
        const t = t0 + n * STEP, g = n < 8 ? 0.5 + n / 16 : n > N - 16 ? Math.max(0.05, (N - n) / 16) : 1;
        if (t >= ctx.currentTime) { rhythm(id, n, t, g, false); melody(id, n, 0, t, g, false); }
        n++;
      }
      dest = pd;
      if (n >= N) { clearInterval(cult.timer); cult.timer = 0; }
    };
    cult.timer = setInterval(pump, 50); pump();
    return t0 + N * STEP;
  }
  function finish(reason) {
    const id = cult.id;
    cult.seq++; clearInterval(cult.timer); cult.timer = 0; clearTimeout(cult.endT);
    if (cult.src) { try { cult.src.onended = null; cult.src.stop(ctx.currentTime + 0.35); } catch (e) { /* already stopped */ } }
    if (cult.out) {
      const o = cult.out, t = ctx.currentTime;
      o.gain.cancelScheduledValues(t); o.gain.setValueAtTime(o.gain.value, t); o.gain.linearRampToValueAtTime(0, t + 0.3);
      setTimeout(() => { try { o.disconnect(); } catch (e) { /* ignore */ } }, 500);
    }
    cult.src = null; cult.out = null; cult.id = null;
    api.cultureActive = false; stLevel();
    stripState('stop', cult.info);
    if (id) for (const cb of cult.cbs) { try { cb(id, reason); } catch (e) { console.warn('[music] onCultureEnd', e); } }
  }
  /** Stop the culture clip (card closed / stop button / sound off): the soundtrack comes back over 1.5 s. */
  function stopCulture(silent) { if (cult.id) finish(silent ? 'switch' : 'stop'); }
  api.playCulture = playCulture;
  api.stopCulture = () => stopCulture(false);
  api.onCultureEnd = (cb) => { cult.cbs.add(cb); return () => cult.cbs.delete(cb); };
  Object.defineProperty(api, 'culture', { get: () => ({ id: cult.id, real: !!(cult.info && cult.info.real), t: cult.id && ctx ? ctx.currentTime - cult.t0 : 0, dur: cult.dur }) });

  // ---------------------------------------------------------------- "now playing" strip inside the card (DOM given by engine/ui.js)
  const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON = { stop: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>', play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>' };
  /** el = empty container in the card; the card owner (ui.js) shows / hides it. onReplay() re-plays the open card's clip. */
  api.bindStrip = (el, onReplay) => {
    if (cult.ui && cult.ui.el === el) { cult.ui.onReplay = onReplay; return; }
    el.innerHTML = `<div class="play-row"><button class="play-btn" type="button"></button>`
      + `<div class="play-meta"><div class="play-now"><span>${esc(PLAY_STR.nowPlaying.zh)}</span> <span dir="rtl" lang="ar">${esc(PLAY_STR.nowPlaying.ar)}</span></div>`
      + `<div class="play-zh"></div><div class="play-py"></div><div class="play-ar" dir="rtl" lang="ar"></div></div>`
      + `<a class="play-src" target="_blank" rel="noopener"><span>${esc(PLAY_STR.source.zh)}</span><span dir="rtl" lang="ar">${esc(PLAY_STR.source.ar)}</span></a></div>`
      + `<div class="play-bar"><i></i></div>`;
    cult.ui = { el, onReplay, btn: el.querySelector('.play-btn'), bar: el.querySelector('.play-bar i'), srcA: el.querySelector('.play-src'),
      zh: el.querySelector('.play-zh'), py: el.querySelector('.play-py'), ar: el.querySelector('.play-ar') };
    cult.ui.btn.addEventListener('click', () => {
      if (cult.id) api.stopCulture(); else if (cult.ui.onReplay) cult.ui.onReplay();
    });
    stripState('stop', null);
  };
  function stripState(state, info) {
    const u = cult.ui; if (!u) return;
    const on = state !== 'stop';
    u.el.classList.toggle('playing', on); u.el.classList.toggle('loading', state === 'load');
    u.btn.innerHTML = on ? ICON.stop : ICON.play;
    const lab = on ? PLAY_STR.stop : PLAY_STR.play;
    u.btn.setAttribute('aria-label', `${lab.zh} · ${lab.ar}`);
    if (info) {
      u.zh.textContent = info.title.zh || ''; u.py.textContent = info.title.py || ''; u.ar.textContent = info.title.ar || '';
      u.srcA.hidden = !info.src; if (info.src) u.srcA.href = info.src;
    } else if (state === 'stop') { u.zh.textContent = u.py.textContent = u.ar.textContent = ''; u.srcA.hidden = true; }
    // progress: one CSS transition to the clip's end (no per-frame JS)
    const bar = u.bar; bar.style.transition = 'none';
    if (state === 'play') {
      const k = Math.min(1, Math.max(0, (ctx.currentTime - cult.t0) / (cult.dur || 1)));
      bar.style.transform = `scaleX(${k.toFixed(4)})`; void bar.offsetWidth;
      bar.style.transition = `transform ${Math.max(0.1, (1 - k) * cult.dur).toFixed(2)}s linear`; bar.style.transform = 'scaleX(1)';
    } else bar.style.transform = 'scaleX(0)';
  }
  for (const id of REGION_ORDER) api.voices[id] = { lead: LEAD[id] };
  if (hub && hub.onMute) hub.onMute(onMute);
  if (app && app.ui && app.ui.onMode) app.ui.onMode(() => { if (st.gain && !hub.muted) stLevel(); });   // ceremony in / out
  return api;
}

// ---------------------------------------------------------------- buffers (JS-synthesised once, 22.05 kHz)
function makeBuffers(ctx) {
  const SR = 22050;
  const mk = (sec, fn) => { const n = Math.floor(SR * sec), b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0); fn(d, n); return b; };
  const noise = () => Math.random() * 2 - 1;
  const lp1 = (a) => { let y = 0; return (x) => (y += a * (x - y)); };
  const hp1 = (a) => { let y = 0, px = 0; return (x) => { y = a * (y + x - px); px = x; return y; }; };
  // resonant state-variable band-pass (for the jaw harp sweep)
  const svf = () => { let l = 0, b = 0; return (x, f, q) => { const F = 2 * Math.sin(Math.PI * f / SR); const h = x - l - q * b; b += F * h; l += F * b; return b; }; };
  return {
    ks: {},
    dum: mk(0.5, (d, n) => { let ph = 0; const f = lp1(0.2); for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (58 + 50 * Math.exp(-t * 30)) / SR; d[i] = (Math.sin(ph) * 0.9 + f(noise()) * 0.6 * Math.exp(-t * 60)) * Math.exp(-t * 7); } }),
    tak: mk(0.18, (d, n) => { const h = hp1(0.7); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * 340 / SR; d[i] = (h(noise()) * 0.7 + Math.sin(ph) * 0.4) * Math.exp(-t * 32); } }),
    jingle: mk(0.22, (d, n) => { const h = hp1(0.95); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = h(noise()) * (Math.exp(-t * 26) + 0.4 * Math.exp(-Math.abs(t - 0.03) * 90)) * (0.7 + 0.3 * Math.sin(t * 2 * Math.PI * 41)); } }),
    bigdrum: mk(0.9, (d, n) => { let ph = 0; const f = lp1(0.08); for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (66 + 60 * Math.exp(-t * 22)) / SR; d[i] = (Math.sin(ph) + f(noise()) * 1.2 * Math.exp(-t * 40)) * Math.exp(-t * 4.2); } }),
    gong: mk(2.6, (d, n) => { const P = [1, 1.48, 2.1, 2.9, 3.6], f0 = 150; for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; P.forEach((p, k) => { s += Math.sin(2 * Math.PI * f0 * p * t * (1 + 0.01 * Math.exp(-t * 3))) * Math.exp(-t * (1.1 + k * 0.5)) / (k + 1); }); d[i] = s * 0.8 * Math.min(1, t * 200); } }),
    cymbal: mk(0.9, (d, n) => { const h = hp1(0.92); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = h(noise()) * Math.exp(-t * 5.5) * 0.8; } }),
    thump: mk(0.35, (d, n) => { let ph = 0; const f = lp1(0.12); for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (78 + 40 * Math.exp(-t * 40)) / SR; d[i] = (Math.sin(ph) + f(noise()) * 0.8 * Math.exp(-t * 80)) * Math.exp(-t * 14); } }),
    stamp: mk(0.25, (d, n) => { const f = lp1(0.05); for (let i = 0; i < n; i++) { const t = i / SR; d[i] = (f(noise()) * 3 + Math.sin(2 * Math.PI * 60 * t) * 0.6) * Math.exp(-t * 22); } }),
    bells: mk(0.4, (d, n) => { const h = hp1(0.96); const P = [3150, 4420, 5980, 7340]; for (let i = 0; i < n; i++) { const t = i / SR; let s = h(noise()) * 0.6; P.forEach((p, k) => { s += Math.sin(2 * Math.PI * p * t + k) * 0.12; }); d[i] = s * Math.exp(-t * 9) * (1 + 0.5 * Math.sin(t * 2 * Math.PI * 23)); } }),
    jaw: mk(0.55, (d, n) => { const f0 = 146.83, bp = svf(); for (let i = 0; i < n; i++) { const t = i / SR; const ph = (t * f0) % 1; const src = (ph < 0.12 ? 1 : -0.14); const fc = 420 + 1600 * (0.5 - 0.5 * Math.cos(Math.min(1, t / 0.45) * Math.PI)); d[i] = bp(src, fc, 0.12) * 0.7 * Math.exp(-t * 4.5) * Math.min(1, t * 400); } }),
  };
}
// Karplus-Strong pluck: dutar = soft, warm, slightly buzzy, ~1.3 s; dranyen = bright, dry, twangy, ~0.5 s
function ksBuffer(ctx, f, kind) {
  const SR = 22050, sec = kind === 'dutar' ? 1.3 : 0.6, n = Math.floor(SR * sec);
  const b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0);
  const N = Math.max(2, Math.round(SR / f)), ring = new Float32Array(N);
  let y = 0; for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; y = kind === 'dutar' ? y * 0.5 + w * 0.5 : w; ring[i] = y; }
  const decay = kind === 'dutar' ? 0.9965 : 0.991, bright = kind === 'dutar' ? 0.5 : 0.78;
  let p = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[p], c = ring[(p + 1) % N];
    let v = decay * (bright * a + (1 - bright) * c);
    if (kind === 'dutar') v = Math.tanh(v * 1.6) / 1.45;           // gentle buzz
    ring[p] = v; d[i] = a * Math.min(1, i / 30); p = (p + 1) % N;
  }
  return b;
}
