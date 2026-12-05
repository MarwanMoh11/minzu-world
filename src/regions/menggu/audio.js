// Procedural steppe soundscape (Web Audio only, no files):
// wind · occasional 马头琴-style bowed pentatonic phrase · 呼麦 drone at night ·
// distant gallop when the race is on screen · campfire crackle at night.
// Starts only from a user gesture (sound button); iOS-safe resume.

// soft music only (user request): wind, gallop and campfire are silenced and not scheduled
const MUSIC_ONLY = true;
const F3 = 174.61;
const PENTA = [0, 2, 4, 7, 9]; // F G A C D
const noteHz = (i) => F3 * Math.pow(2, (PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
// [scale index, seconds] — long-song style: rise, ornament, long held note, glide home
const MOTIFS = [
  [[3, 1.2], [4, 0.5], [5, 2.6], [4, 0.4], [3, 0.6], [2, 0.6], [3, 2.8]],
  [[5, 0.9], [6, 0.4], [7, 2.4], [6, 0.45], [5, 0.45], [4, 0.7], [3, 1.0], [2, 0.6], [0, 3.0]],
  [[0, 1.0], [2, 0.8], [3, 0.8], [5, 2.2], [4, 0.35], [5, 0.35], [4, 0.6], [3, 2.6]],
  [[7, 1.6], [8, 0.5], [7, 0.5], [5, 1.4], [4, 0.6], [3, 0.6], [4, 0.8], [3, 3.0]],
  [[2, 0.8], [3, 0.8], [5, 0.8], [6, 2.4], [5, 0.5], [3, 0.6], [2, 0.6], [0, 3.2]],
];

export class Ambience {
  constructor() {
    this.ctx = null; this.on = false; this.timers = [];
    this.st = { night: 0, race: 0, fire: 0, fireRaw: 0 }; this.applied = { night: -1, race: -1, fire: -1 };
    this.motif = Math.floor(Math.random() * MOTIFS.length);
    this.nextPhrase = 0; this.nextHoof = 0; this.nextPop = 0;
  }

  // ---------- buffers ----------
  _noise(sec, brown = false) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.2; continue; }
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    return buf;
  }
  _impulse(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return buf;
  }
  _shot(sec, fn) { // one-shot buffer from a sample function fn(t, i)
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = fn(i / ctx.sampleRate, i);
    return buf;
  }

  // ---------- graph ----------
  _build(extCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = extCtx || new AC({ latencyHint: 'playback' });
    const master = this.master = ctx.createGain(); master.gain.value = 0;
    if (extCtx) this.output = master; // minzu-world: the hub owns compressor + destination
    else { const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; master.connect(comp).connect(ctx.destination); }
    const rev = this.rev = ctx.createConvolver(); rev.buffer = this._impulse(3.2, 2.6);
    const wet = ctx.createGain(); wet.gain.value = 0.45; rev.connect(wet).connect(master);

    // wind: two independently gusting channels
    const nb = this.pink = this._noise(4);
    this.windG = ctx.createGain(); this.windG.gain.value = 0; this.windG.connect(master);
    [[-0.75, 420, 0.055], [0.75, 620, 0.083]].forEach(([pan, f, rate]) => {
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; src.playbackRate.value = pan < 0 ? 1 : 0.93;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.9;
      const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
      const lg = ctx.createGain(); lg.gain.value = f * 0.55; lfo.connect(lg).connect(bp.frequency);
      const g = ctx.createGain(); g.gain.value = 0.26;
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = rate * 1.7;
      const lg2 = ctx.createGain(); lg2.gain.value = 0.15; lfo2.connect(lg2).connect(g.gain);
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      src.connect(bp).connect(g).connect(p).connect(this.windG);
      src.start(); lfo.start(); lfo2.start();
    });

    // morin khuur body: shared resonant "wooden box" for all bowed phrases
    const bodyIn = this.bodyIn = ctx.createGain(); bodyIn.gain.value = 1;
    let node = bodyIn;
    for (const [f, q, g] of [[290, 1.4, 6], [560, 1.6, 4], [1350, 2, 3], [3200, 1, -8]]) {
      const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = f; pk.Q.value = q; pk.gain.value = g;
      node.connect(pk); node = pk;
    }
    const bodyOut = ctx.createGain(); bodyOut.gain.value = 0.5;
    node.connect(bodyOut); bodyOut.connect(master); bodyOut.connect(rev);

    // 呼麦 throat-singing drone (night)
    const f0 = this.f0 = 98;
    const voice = this.voice = ctx.createGain(); voice.gain.value = 0;
    const vsrc = ctx.createGain(); vsrc.gain.value = 0.5;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f0;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f0; o2.detune.value = 5;
    const vib = ctx.createOscillator(); vib.frequency.value = 4.6;
    const vg = ctx.createGain(); vg.gain.value = 0.5; vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    o1.connect(vsrc); o2.connect(vsrc);
    const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 520; body.Q.value = 2;
    const bodyG = ctx.createGain(); bodyG.gain.value = 0.32; vsrc.connect(body).connect(bodyG).connect(voice);
    const ot1 = this.ot1 = ctx.createBiquadFilter(); ot1.type = 'bandpass'; ot1.Q.value = 32; ot1.frequency.value = f0 * 8;
    const ot2 = this.ot2 = ctx.createBiquadFilter(); ot2.type = 'bandpass'; ot2.Q.value = 32; ot2.frequency.value = f0 * 8;
    const otG = ctx.createGain(); otG.gain.value = 5; vsrc.connect(ot1).connect(ot2).connect(otG).connect(voice);
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = f0 / 2;
    const subG = ctx.createGain(); subG.gain.value = 0.16; sub.connect(subG).connect(voice);
    voice.connect(master); voice.connect(rev);
    [o1, o2, vib, sub].forEach((o) => o.start());
    this.khoomei = [8, 9, 10, 9, 8, 6, 8, 10, 12, 10, 9, 8, 6, 8]; this.kStep = 0;

    // distant gallop bus
    this.thud = this._shot(0.16, (t) => {
      const env = Math.exp(-t * 38);
      return (Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-t * 30)) * t) * 0.8 + (Math.random() * 2 - 1) * 0.5 * Math.exp(-t * 70)) * env;
    });
    this.hoofG = ctx.createGain(); this.hoofG.gain.value = 0;
    const hlp = ctx.createBiquadFilter(); hlp.type = 'lowpass'; hlp.frequency.value = 700;
    this.hoofPan = ctx.createStereoPanner();
    this.hoofG.connect(hlp).connect(this.hoofPan); this.hoofPan.connect(master);
    const hs = ctx.createGain(); hs.gain.value = 0.5; this.hoofPan.connect(hs).connect(rev);

    // campfire: low rumble + crackle pops
    this.fireG = ctx.createGain(); this.fireG.gain.value = 0; this.fireG.connect(master);
    const rum = ctx.createBufferSource(); rum.buffer = this._noise(3, true); rum.loop = true;
    const rlp = ctx.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 320;
    const rg = ctx.createGain(); rg.gain.value = 0.5; rum.connect(rlp).connect(rg).connect(this.fireG); rum.start();
    let last = 0;
    this.pop = this._shot(0.03, (t) => { const w = Math.random() * 2 - 1, hp = w - last; last = w; return hp * Math.exp(-t * (180 + 80 * Math.random())); });
  }

  // ---------- 马头琴 phrase ----------
  _bowPhrase(t) {
    const ctx = this.ctx;
    const notes = MOTIFS[this.motif]; this.motif = (this.motif + 1 + Math.floor(Math.random() * 2)) % MOTIFS.length;
    const total = notes.reduce((s, n) => s + n[1], 0) + 1.2;
    const amp = ctx.createGain(); amp.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.value = 900;
    lp.connect(amp).connect(this.bodyIn);
    const oscs = [0, 7, -6].map((det, k) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
      const g = ctx.createGain(); g.gain.value = k === 0 ? 0.5 : 0.28; o.connect(g).connect(lp); return o;
    });
    // open lower string ringing softly underneath (tonic drone)
    const dr = ctx.createOscillator(); dr.type = 'sawtooth'; dr.frequency.value = F3 / 2;
    const drg = ctx.createGain(); drg.gain.value = 0.12; dr.connect(drg).connect(lp);
    // vibrato that blooms on held notes
    const vib = ctx.createOscillator(); vib.frequency.value = 5.3;
    const vd = ctx.createGain(); vd.gain.value = 0; vib.connect(vd); oscs.forEach((o) => vd.connect(o.detune));
    // bow hiss
    const hiss = ctx.createBufferSource(); hiss.buffer = this.pink; hiss.loop = true;
    const hbp = ctx.createBiquadFilter(); hbp.type = 'bandpass'; hbp.frequency.value = 2600; hbp.Q.value = 0.8;
    const hg = ctx.createGain(); hg.gain.value = 0; hiss.connect(hbp).connect(hg).connect(this.bodyIn);

    let x = t + 0.1;
    const f0 = noteHz(notes[0][0]);
    oscs.forEach((o) => o.frequency.setValueAtTime(f0, t));
    amp.gain.setValueAtTime(0, t);
    for (let i = 0; i < notes.length; i++) {
      const [n, d] = notes[i], f = noteHz(n), long = d > 1.3;
      if (i > 0) oscs.forEach((o) => o.frequency.setTargetAtTime(f, x - 0.02, d < 0.5 ? 0.025 : 0.06)); // portamento slide
      // bow stroke: swell in, slight dip at the bow change
      amp.gain.setTargetAtTime(0.12, x, 0.04);
      amp.gain.setTargetAtTime(long ? 0.2 : 0.16, x + 0.08, long ? d * 0.35 : 0.12);
      lp.frequency.setTargetAtTime(long ? 2400 : 1800, x, 0.25);
      hg.gain.setTargetAtTime(0.05, x, 0.03); hg.gain.setTargetAtTime(0.018, x + 0.12, 0.2);
      vd.gain.setTargetAtTime(0, x, 0.05);
      if (long) vd.gain.setTargetAtTime(16, x + 0.45, 0.4);
      x += d;
      if (i < notes.length - 1) amp.gain.setTargetAtTime(0.1, x - 0.1, 0.04);
    }
    amp.gain.setTargetAtTime(0, x - 0.2, 0.45);
    lp.frequency.setTargetAtTime(700, x - 0.4, 0.5);
    hg.gain.setTargetAtTime(0, x - 0.3, 0.2);
    const end = x + 2.5;
    [...oscs, dr, vib, hiss].forEach((o) => { o.start(t); o.stop(end); });
    return total;
  }

  _khoomeiPhrase(t) {
    const v = this.voice.gain;
    v.cancelScheduledValues(t); v.setValueAtTime(0, t);
    v.linearRampToValueAtTime(0.32, t + 1.6); v.setValueAtTime(0.32, t + 8.2); v.linearRampToValueAtTime(0, t + 9.6);
    for (let i = 0; i < 6; i++) {
      const n = this.khoomei[this.kStep++ % this.khoomei.length], ft = t + 0.4 + i * 1.45;
      this.ot1.frequency.setTargetAtTime(this.f0 * n, ft, 0.09);
      this.ot2.frequency.setTargetAtTime(this.f0 * n, ft, 0.09);
    }
    return 10;
  }

  // ---------- lookahead scheduler (runs every 100 ms while on) ----------
  _tick() {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running' || this.quiet) return;
    const now = ctx.currentTime, ahead = now + 0.3;
    if (now >= this.nextPhrase) {
      const throat = this.st.night > 0.6 && Math.random() < 0.4;
      const len = throat ? this._khoomeiPhrase(now + 0.1) : this._bowPhrase(now + 0.1);
      this.nextPhrase = now + len + (MUSIC_ONLY ? 5 + Math.random() * 5 : 14 + Math.random() * 16);
    }
    if (!MUSIC_ONLY && this.st.race > 0.02) {
      if (this.nextHoof < now) this.nextHoof = now + 0.05;
      while (this.nextHoof < ahead) { // gallop: three-beat stride, two horses slightly out of phase
        for (const [off, horse] of [[0, 0], [0.085, 0], [0.19, 0], [0.13, 1], [0.215, 1], [0.32, 1]]) {
          const s = ctx.createBufferSource(); s.buffer = this.thud; s.playbackRate.value = (horse ? 0.85 : 1) * (0.9 + Math.random() * 0.2);
          const g = ctx.createGain(); g.gain.value = 0.35 + Math.random() * 0.35;
          s.connect(g).connect(this.hoofG); s.start(this.nextHoof + off + Math.random() * 0.01);
        }
        this.nextHoof += 0.42 + Math.random() * 0.03;
      }
    }
    if (!MUSIC_ONLY && this.st.fire > 0.02) {
      if (this.nextPop < now) this.nextPop = now;
      while (this.nextPop < ahead) {
        const s = ctx.createBufferSource(); s.buffer = this.pop; s.playbackRate.value = 0.6 + Math.random() * 1.2;
        const g = ctx.createGain(); g.gain.value = Math.pow(Math.random(), 2) * 0.9;
        const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 0.8 - 0.4;
        s.connect(g).connect(p).connect(this.fireG); s.start(this.nextPop);
        this.nextPop += -Math.log(1 - Math.random()) / 7; // ~7 pops per second, Poisson
      }
    }
  }

  // night 0..1, race 0..1 (race visible + proximity), fire 0..1 (proximity to the campfire)
  setState(night, race, fire) {
    this.st.night = night; this.st.race = race; this.st.fireRaw = fire; this.st.fire = fire * night;
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime, a = this.applied;
    if (Math.abs(a.race - race) > 0.03) { a.race = race; this.hoofG.gain.setTargetAtTime(MUSIC_ONLY ? 0 : race * 0.55, t, 0.4); }
    if (Math.abs(a.fire - this.st.fire) > 0.03) { a.fire = this.st.fire; this.fireG.gain.setTargetAtTime(MUSIC_ONLY ? 0 : this.st.fire * 0.5, t, 0.6); }
    if (Math.abs(a.night - night) > 0.05) { a.night = night; this.windG.gain.setTargetAtTime(MUSIC_ONLY ? 0 : 1 - night * 0.35, t, 1); }
  }
  setPan(p) { if (this.hoofPan) this.hoofPan.pan.value = Math.max(-0.8, Math.min(0.8, p)); }

  _resume() {
    const ctx = this.ctx; if (!ctx || !this.on) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  toggle() {
    const first = !this.ctx;
    if (first) {
      this._build();
      // iOS unlock: play a silent buffer inside the gesture
      const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start(0);
      const kick = () => this._resume();
      addEventListener('pointerdown', kick, { passive: true });
      addEventListener('touchend', kick, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {}); else this._resume();
      });
    }
    this.on = !this.on;
    const ctx = this.ctx, g = this.master.gain;
    if (this.on) {
      ctx.resume().catch(() => {});
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(0.8, ctx.currentTime, 0.8);
      this.applied = { night: -1, race: -1, fire: -1 };
      this.nextPhrase = ctx.currentTime + (first ? 2.5 : 1.5);
      clearInterval(this.timer); this.timer = setInterval(() => this._tick(), 100);
      this.setState(this.st.night, this.st.race, this.st.fireRaw);
    } else {
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(0, ctx.currentTime, 0.3);
      clearInterval(this.timer);
      setTimeout(() => { if (!this.on) ctx.suspend().catch(() => {}); }, 1500);
    }
    return this.on;
  }

  // minzu-world region ambience: build on the hub's AudioContext; the hub crossfades `output` by distance
  attach(ctx) {
    this._build(ctx);
    this.on = true;
    this.master.gain.value = 0.8;
    this.applied = { night: -1, race: -1, fire: -1 };
    this.nextPhrase = ctx.currentTime + 2.5;
    this.timer = setInterval(() => this._tick(), 100);
    this.setState(this.st.night, this.st.race, this.st.fireRaw);
    return this.output;
  }
  detach() { this.on = false; clearInterval(this.timer); try { this.master.disconnect(); } catch (e) { /* ignore */ } }
}
