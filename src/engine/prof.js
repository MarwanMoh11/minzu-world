// core (PERF): ?prof frame-timing probe. Frame-interval histogram (p50/p95/p99/max), long frames (> 50 ms) with their
// culprit phase (upd = JS update, rnd = render submit, cmp = shader compile/link, upl = texture upload, bld = region build
// slices, oth = anything else: GC, events, the browser), shader programs created / texture uploads after boot, tier / DPR
// events and the worst hitch around each region switch. Segments follow the UI mode (intro / explore / tour / …).
// Read it on a phone in the ?debug HUD (ASCII only) or headless via window.__prof.report().
// The GL wrappers must be installed before the WebGL context exists: main.js calls installProf() before new WebGLRenderer.

// long frame = > 50 ms on a real device; under a software rasteriser (headless swiftshader, every frame ≫ 50 ms) the bar
// becomes 2.5 × the running typical interval, so 'long' still means a hitch against the steady cadence
const LONG = 50;

export function installProf(params) {
  if (!params.has('prof')) return null;
  const now = () => performance.now();
  // ------------------------------------------------------------ accumulators (reset each frame by the frame loop)
  const acc = { cmp: 0, cmpN: 0, upl: 0, uplN: 0, uplB: 0, bld: 0 };
  const tot = { cmpN: 0, cmpMs: 0, uplN: 0, uplMB: 0 };
  const wrap = (proto, name, fn) => {
    const orig = proto && proto[name];
    if (typeof orig !== 'function') return;
    proto[name] = function (...a) { const t = now(); try { return orig.apply(this, a); } finally { fn(now() - t, a); } };
  };
  for (const P of [window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, window.WebGLRenderingContext && WebGLRenderingContext.prototype]) {
    if (!P) continue;
    const cmp = (counted) => (ms) => { acc.cmp += ms; tot.cmpMs += ms; if (counted) { acc.cmpN++; tot.cmpN++; } };
    wrap(P, 'linkProgram', cmp(true));
    wrap(P, 'compileShader', cmp(false));
    // the first status query of a program is where a synchronous driver (WebKit) blocks on the compile
    wrap(P, 'getProgramParameter', cmp(false));
    wrap(P, 'getShaderParameter', cmp(false));
    // Chrome links in the GPU process: the first uniform / attribute lookup is where it blocks
    for (const m of ['getUniformLocation', 'getActiveUniform', 'getAttribLocation', 'getActiveAttrib']) wrap(P, m, cmp(false));
    const up = (ms, a) => {
      let b = 0; const last = a[a.length - 1];
      if (last && last.byteLength) b = last.byteLength; else if (last && last.width) b = last.width * last.height * 4;
      acc.upl += ms; // every upload's time counts; only real ones (≥ 32 KB: not per-frame bone / instance-colour updates) are counted
      if (b < 32768) return;
      acc.uplN++; acc.uplB += b; tot.uplN++; tot.uplMB += b / 1048576;
    };
    for (const m of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D']) wrap(P, m, up);
  }

  // ------------------------------------------------------------ segments
  const segs = [];
  let seg = null;
  const newSeg = (name) => {
    seg = { name, t0: now(), iv: [], long: 0, long100: 0, culprit: { upd: 0, rnd: 0, cmp: 0, upl: 0, bld: 0, oth: 0 }, cmpN: 0, cmpMs: 0, uplN: 0, uplMB: 0, bldMs: 0, worst: null };
    segs.push(seg);
  };
  newSeg('boot');
  const events = [];
  const ev = (type, data) => { events.push({ t: Math.round(now()), type, ...data }); if (events.length > 200) events.shift(); };
  let bootAt = 0, bootCmp = 0, bootUpl = 0, exploreAt = 0, exploreCmp = 0;
  const switches = []; // { id, t, max }

  // ------------------------------------------------------------ per frame
  let lastStart = 0, fStart = 0, tUpd = 0, inFrame = { cmp: 0, upl: 0 }, skip = false, segName = null;
  let typ = 16.7;
  const pending = { cmp: 0, upl: 0, bld: 0, cmpN: 0 }; // work done between frames (async builds)

  const P = {
    /** Called first thing in a rendered frame. idle = the loop is in its 30 fps idle mode (not measured). */
    begin(idle) {
      const t = now();
      // work since the last frame ended (async region builds, compiles they triggered) belongs to this interval
      pending.cmp += acc.cmp; pending.upl += acc.upl; pending.bld += acc.bld; pending.cmpN += acc.cmpN;
      seg.cmpN += acc.cmpN; seg.cmpMs += acc.cmp; seg.uplN += acc.uplN; seg.uplMB += acc.uplB / 1048576; seg.bldMs += acc.bld;
      acc.cmp = acc.upl = acc.bld = 0; acc.cmpN = acc.uplN = acc.uplB = 0;
      if (segName || P.force) { const n = P.force || segName(); if (n !== seg.name) newSeg(n); }
      skip = idle || !lastStart || t - lastStart > 1000; // first frame / tab resume / idle mode: not a pacing sample
      if (!skip) P._close(t - lastStart);
      lastStart = t; fStart = t;
      pending.cmp = pending.upl = pending.bld = pending.cmpN = 0;
    },
    _close(iv) {
      seg.iv.push(iv);
      const bar = Math.max(LONG, 2.5 * typ);
      typ += (Math.min(iv, 3 * typ) - typ) * 0.05;
      if (iv <= bar) return;
      seg.long++; if (iv > 100) seg.long100++;
      const parts = { upd: P._last.upd, rnd: P._last.rnd, cmp: P._last.cmp + pending.cmp, upl: P._last.upl + pending.upl, bld: pending.bld };
      const known = parts.upd + parts.rnd + parts.cmp + parts.upl + parts.bld;
      parts.oth = Math.max(0, iv - typ - known);
      let k = 'oth', m = -1; for (const c in parts) if (parts[c] > m) { m = parts[c]; k = c; }
      seg.culprit[k]++;
      if (!seg.worst || iv > seg.worst.ms) seg.worst = { ms: Math.round(iv), by: k, at: Math.round(now() - seg.t0), parts: Object.fromEntries(Object.entries(parts).map(([a, b]) => [a, Math.round(b)])) };
    },
    _last: { upd: 0, rnd: 0, cmp: 0, upl: 0 },
    /** after the update phase */
    mid() { tUpd = now(); inFrame.cmp = acc.cmp; inFrame.upl = acc.upl; },
    /** after render */
    lastEnd: 0,
    end() {
      const t = now(), cmp = acc.cmp, upl = acc.upl;
      P.lastEnd = t;
      P._last.cmp = cmp; P._last.upl = upl;
      P._last.upd = Math.max(0, tUpd - fStart - inFrame.cmp - inFrame.upl);
      P._last.rnd = Math.max(0, t - tUpd - (cmp - inFrame.cmp) - (upl - inFrame.upl));
      seg.cmpN += acc.cmpN; seg.cmpMs += cmp; seg.uplN += acc.uplN; seg.uplMB += acc.uplB / 1048576;
      acc.cmp = acc.upl = 0; acc.cmpN = acc.uplN = acc.uplB = 0;
      const sw = switches[switches.length - 1];
      if (sw && t - sw.t < 1500 && !skip) sw.max = Math.max(sw.max, Math.round(seg.iv[seg.iv.length - 1] || 0));
    },
    /** region build slice (regions.js idle()): ms of main-thread work since the slice began */
    build(ms) { acc.bld += ms; },
    setSegName(fn) { segName = fn; },
    /** tests: force a segment name (null → back to the UI mode) */
    force: null,
    mark(name) { P.force = name; },
    get typical() { return typ; },
    boot() { bootAt = now(); bootCmp = tot.cmpN; bootUpl = tot.uplN; ev('boot', { programs: tot.cmpN }); },
    explore() { if (!exploreAt) { exploreAt = now(); exploreCmp = tot.cmpN; ev('explore', {}); } },
    event: ev,
    regionShown(id) {
      // the hitch at a region switch = worst frame interval from 0.5 s before to 1.5 s after it appears
      const t = now(), pre = seg.iv.slice(-30).reduce((m, v) => Math.max(m, v), 0);
      switches.push({ id, t, max: Math.round(pre) }); if (switches.length > 40) switches.shift();
      ev('shown', { id });
    },
    stats(s) {
      const a = Float64Array.from(s.iv).sort(), q = (p) => (a.length ? +a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(1) : 0);
      return { seg: s.name, frames: a.length, sec: +((now() - s.t0) / 1000).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: a.length ? Math.round(a[a.length - 1]) : 0, long50: s.long, long100: s.long100, culprit: s.culprit, compiles: s.cmpN, compileMs: Math.round(s.cmpMs), uploads: s.uplN, uploadMB: +s.uplMB.toFixed(1), buildMs: Math.round(s.bldMs), worst: s.worst };
    },
    report() {
      const all = { name: 'all', t0: segs[0].t0, iv: segs.flatMap((s) => s.iv), long: 0, long100: 0, culprit: { upd: 0, rnd: 0, cmp: 0, upl: 0, bld: 0, oth: 0 }, cmpN: 0, cmpMs: 0, uplN: 0, uplMB: 0, bldMs: 0, worst: null };
      for (const s of segs) {
        all.long += s.long; all.long100 += s.long100; all.cmpN += s.cmpN; all.cmpMs += s.cmpMs; all.uplN += s.uplN; all.uplMB += s.uplMB; all.bldMs += s.bldMs;
        for (const k in s.culprit) all.culprit[k] += s.culprit[k];
        if (s.worst && (!all.worst || s.worst.ms > all.worst.ms)) all.worst = { ...s.worst, seg: s.name };
      }
      // merge consecutive segments with the same name for the summary
      const merged = [];
      for (const s of segs) { const m = merged.find((x) => x.name === s.name); if (m) m.list.push(s); else merged.push({ name: s.name, list: [s] }); }
      const segStats = merged.map(({ name, list }) => P.stats(list.length === 1 ? list[0] : { ...list[0], name, iv: list.flatMap((s) => s.iv), long: list.reduce((a, s) => a + s.long, 0), long100: list.reduce((a, s) => a + s.long100, 0), culprit: list.reduce((c, s) => { for (const k in s.culprit) c[k] = (c[k] || 0) + s.culprit[k]; return c; }, {}), cmpN: list.reduce((a, s) => a + s.cmpN, 0), cmpMs: list.reduce((a, s) => a + s.cmpMs, 0), uplN: list.reduce((a, s) => a + s.uplN, 0), uplMB: list.reduce((a, s) => a + s.uplMB, 0), bldMs: list.reduce((a, s) => a + s.bldMs, 0), worst: list.reduce((w, s) => (s.worst && (!w || s.worst.ms > w.ms) ? s.worst : w), null) }));
      return {
        all: P.stats(all), segs: segStats,
        programsTotal: tot.cmpN, compilesAfterBoot: bootAt ? tot.cmpN - bootCmp : null, compilesAfterExplore: exploreAt ? tot.cmpN - exploreCmp : null,
        uploadsAfterBoot: bootAt ? tot.uplN - bootUpl : null, compileMsTotal: Math.round(tot.cmpMs),
        switches: switches.map((s) => ({ id: s.id, maxMs: s.max })), events: events.filter((e) => e.type !== 'shown').slice(-30),
      };
    },
    /** HUD lines (ASCII only: the HUD exists only behind ?debug) */
    hud() {
      const r = P.stats(seg), c = r.culprit, sw = switches.slice(-3).map((s) => `${s.id.slice(0, 3)}${s.max}`).join(' ');
      const tierEv = events.filter((e) => e.type === 'tier' || e.type === 'pr' || e.type === 'cap').length;
      return `[${r.seg}] p50 ${r.p50} p95 ${r.p95} p99 ${r.p99} max ${r.max}\n>50ms ${r.long50} (>100 ${r.long100}) upd${c.upd} rnd${c.rnd} cmp${c.cmp} upl${c.upl} bld${c.bld} oth${c.oth}\n` +
        `prog ${tot.cmpN} +boot ${bootAt ? tot.cmpN - bootCmp : '-'} +expl ${exploreAt ? tot.cmpN - exploreCmp : '-'}  cmp ${Math.round(tot.cmpMs)}ms  upl ${tot.uplN}/${tot.uplMB.toFixed(0)}MB\n` +
        `gov ${tierEv}  sw ${sw || '-'}` + P._segLine();
    },
    _segLine() {
      return segs.length > 1 ? '\n' + [...new Set(segs.map((s) => s.name))].slice(-4).map((n) => { const l = segs.filter((s) => s.name === n); const iv = l.flatMap((s) => s.iv).sort((a, b) => a - b); return `${n.slice(0, 5)} ${iv.length ? iv[Math.floor(iv.length * 0.95)].toFixed(0) : '-'}/${l.reduce((a, s) => a + s.long, 0)}`; }).join('  ') : '';
    },
  };
  window.__prof = P;
  return P;
}
