// 盛典 sync over ntfy.sh (PLAN §10.3 + §15.4). Ceremony agent, W2.
// createSync(app, {onStart(msg), onStop(msg)}) → { isHost, makeStart() → msg (sync, accepted locally), send(msg), publishStart() → Promise<msg>, publishStop(), status(), serverNow(), resample(), accepted() → {id, at, seed} }
//  • Clock: Date header of time.txt sampled TIME_SAMPLES × every TIME_GAP_MS; offset interval [D − t_recv, D + 1000 − t_send]
//    (send/recv taken from Resource Timing when available, so a busy main thread does not widen the interval); intersect;
//    contains 0 → 0, else midpoint; empty → median of midpoints. Re-sampled every 60 s while idle and right after a start.
//  • Subscribe: EventSource SERVER/TOPIC/sse?since=3m; on failure jittered backoff 2→4→8→15 s; after 2 failures also a one-shot
//    GET TOPIC/json?poll=1&since=2m every 10 ± 3 s until SSE is back. Never any error UI on audience phones.
//  • Host (?host=<secret>): publishStart() POSTs a plain-text JSON body (no custom headers → no CORS preflight).
//  • Accept: sha256hex(k) === HOST_HASH, v === 1, serverNow − at ≤ ACCEPT_LATE_MS, debounce other ids for DEBOUNCE_MS.
import { SYNC, CEREMONY } from '../contracts.js';

const LEAD_MS = 8000;                    // PLAN §15.4 (contracts SYNC.LEAD_MS still says 6000 — requested)
const BACKOFF = [2000, 4000, 8000, 15000];
const POLL_MS = 10000, POLL_JIT = 3000;

export async function sha256hex(s) {
  if (!(crypto && crypto.subtle)) return '';
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const rid = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');

export function createSync(app, { onStart, onStop } = {}) {
  const P = app.params, DEBUG = P.has('debug');
  const server = (P.get('ntfy') || SYNC.SERVER).replace(/\/+$/, '');
  const topic = P.get('room') || SYNC.TOPIC;
  const hostKey = P.get('host');
  const hostHash = (DEBUG && P.get('hosthash')) || SYNC.HOST_HASH;
  const skew = DEBUG ? Number(P.get('clockskew')) || 0 : 0;   // simulated device-clock error (tests)
  const localNow = () => Date.now() + skew;

  let offset = 0, errMs = 1000, clockOk = false, sampledAt = 0;
  let estWait = null;   // a start that arrives while the clock is unknown / loose waits (bounded) for a tight estimate
  const gotEst = (final) => { if (estWait && (final || errMs <= WIDE_MS)) { estWait(); estWait = null; } };
  const WIDE_MS = 150;             // an estimate looser than ±150 ms (e.g. sampled while the page was booting) is retried soon
  let es = null, connected = false, failures = 0, retryT = 0, pollT = 0, resampleT = 0, dead = false;
  const seen = new Set();          // ntfy message ids already handled (SSE replays on reconnect)
  let accepted = null;             // { id, at, wall } last accepted start
  let wake = null;
  let keyOk = null;                // host only: does sha256(secret) match HOST_HASH?

  const serverNow = () => localNow() + offset;

  // ---------------------------------------------------------------- clock
  async function sampleOnce() {
    const url = `${SYNC.TIME_URL}?_=${Math.random().toString(36).slice(2)}`;
    const p0 = performance.now(), s0 = localNow();
    const r = await fetch(url, { cache: 'no-store' });
    const p1 = performance.now(), s1 = localNow();
    const D = Date.parse(r.headers.get('date') || '');
    try { await r.text(); } catch (e) { /* body unused */ }
    if (!Number.isFinite(D)) return null;
    // tighter local stamps from Resource Timing (network-stack times, immune to main-thread stalls)
    let tSend = s0, tRecv = s1;
    try {
      const abs = new URL(url, location.href).href;
      const e = performance.getEntriesByName(abs).pop();
      if (e && e.responseStart > 0) {
        const toLocal = (pt) => s1 - (p1 - pt);
        tSend = Math.max(s0, toLocal(e.requestStart || e.fetchStart || p0));
        tRecv = Math.min(s1, toLocal(e.responseStart));
      }
    } catch (e) { /* keep main-thread stamps */ }
    return [D - tRecv, D + 1000 - tSend];
  }
  let sampling = null;
  function resample() { return sampling || (sampling = doResample().finally(() => { sampling = null; })); }
  function estimate(iv) {
    let lo = -Infinity, hi = Infinity;
    for (const [a, b] of iv) { lo = Math.max(lo, a); hi = Math.min(hi, b); }
    if (lo <= hi) return [lo <= 0 && hi >= 0 ? 0 : (lo + hi) / 2, (hi - lo) / 2];
    const m = iv.map(([a, b]) => (a + b) / 2).sort((x, y) => x - y);
    return [m[m.length >> 1], 500];
  }
  let wideTries = 0;
  async function doResample() {
    const iv = [], prevErr = errMs;
    try { performance.clearResourceTimings(); } catch (e) { /* a full buffer would hide our entries */ }
    for (let i = 0; i < SYNC.TIME_SAMPLES && !dead; i++) {
      try { const v = await sampleOnce(); if (v) iv.push(v); } catch (e) { /* offline: keep previous offset */ }
      // clock still unknown / loose (late joiner during boot): use the running estimate right away, it tightens per sample
      if (iv.length && (!clockOk || errMs > WIDE_MS)) { const [o, e] = estimate(iv); if (!clockOk || e < errMs) { offset = Math.round(o); errMs = e; } gotEst(); }
      await new Promise((r) => setTimeout(r, SYNC.TIME_GAP_MS));
    }
    try { performance.clearResourceTimings(); } catch (e) { /* ignore */ }
    if (!iv.length) return;
    const [off, err] = estimate(iv);
    // keep a tighter earlier estimate unless the new one is comparable (the ceremony re-derives its clock from serverNow)
    if (!clockOk || !sampledAt || err <= prevErr + 50 || performance.now() - sampledAt > 120000) { offset = Math.round(off); errMs = err; sampledAt = performance.now(); }
    else errMs = prevErr;
    clockOk = true;
    gotEst(true);
    chip();
    if (errMs > WIDE_MS && wideTries < 6 && !dead) { wideTries++; setTimeout(() => resample().catch(() => {}), 1500 + wideTries * 500); }
    else if (errMs <= WIDE_MS) wideTries = 0;
  }
  function scheduleResample(ms) { clearTimeout(resampleT); resampleT = setTimeout(async () => { if (!busy()) await resample(); scheduleResample(60000); }, ms); }
  const busy = () => { const c = app.features && app.features.ceremony; return !!(c && c.active); };

  // ---------------------------------------------------------------- messages
  async function handle(raw, ntfyId) {
    if (ntfyId) { if (seen.has(ntfyId)) return; seen.add(ntfyId); }
    let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; }
    if (!m || m.v !== 1 || (m.type !== 'start' && m.type !== 'stop') || typeof m.k !== 'string') return;
    if ((await sha256hex(m.k)) !== hostHash) return;
    if (m.type === 'stop') {
      if (accepted && m.id === accepted.id) { accepted = null; try { onStop && onStop(m); } catch (e) { console.warn('[sync] onStop failed', e); } }
      return;
    }
    if (!Number.isFinite(m.at)) return;
    // late joiner: the SSE replay can beat the boot clock sampling → wait (≤ 2.5 s) for a tight estimate so the show starts on the right frame
    if (!clockOk || errMs > WIDE_MS) {
      const w = new Promise((r) => { const prev = estWait; estWait = () => { prev && prev(); r(); }; });
      resample().catch(() => {});
      await Promise.race([w, new Promise((r) => setTimeout(r, 2500))]);
    }
    const now = serverNow();
    if (now - m.at > SYNC.ACCEPT_LATE_MS) return;
    if (accepted) {
      if (accepted.id === m.id) return;                                     // our own echo / replay
      // double press within 2 min while the accepted show is still running → ignore (a show that has ended never blocks)
      if (performance.now() - accepted.wall < SYNC.DEBOUNCE_MS && now < accepted.at + CEREMONY.TOTAL * 1000) return;
    }
    accepted = { id: m.id, at: m.at, seed: m.seed | 0, wall: performance.now() };
    try { onStart && onStart(m); } catch (e) { console.warn('[sync] onStart failed', e); }
    // re-check the clock right after a start arrives (only if there is time before t = 0)
    // (or at once for a late joiner whose clock is still unknown / loose — perfT0 follows the corrected offset)
    if (m.at - now > 3000 || !clockOk || errMs > WIDE_MS) resample().catch(() => {});
  }

  // ---------------------------------------------------------------- subscribe (SSE + poll fallback)
  function subscribe() {
    if (dead || typeof EventSource === 'undefined') { startPoll(); return; }
    clearTimeout(retryT);
    try { es && es.close(); } catch (e) { /* ignore */ }
    let opened = false;
    es = new EventSource(`${server}/${encodeURIComponent(topic)}/sse?since=${SYNC.SINCE}`);
    es.addEventListener('open', () => { opened = true; connected = true; failures = 0; stopPoll(); chip(); });
    es.onmessage = (ev) => {
      let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d && (d.event === 'message' || d.message != null) && d.message != null) handle(d.message, d.id);
    };
    es.onerror = () => {
      connected = false; chip();
      try { es.close(); } catch (e) { /* ignore */ }
      es = null;
      failures++;
      if (failures >= 2) startPoll();
      const base = BACKOFF[Math.min(failures - 1, BACKOFF.length - 1)];
      retryT = setTimeout(subscribe, base * (0.75 + Math.random() * 0.5));
      void opened;
    };
  }
  async function pollOnce() {
    try {
      const r = await fetch(`${server}/${encodeURIComponent(topic)}/json?poll=1&since=2m`, { cache: 'no-store' });
      const txt = await r.text();
      for (const line of txt.split('\n')) {
        if (!line.trim()) continue;
        let d; try { d = JSON.parse(line); } catch (e) { continue; }
        if (d && d.message != null) await handle(d.message, d.id);
      }
    } catch (e) { /* offline: silent */ }
  }
  function startPoll() {
    if (pollT || dead) return;
    const tick = async () => { await pollOnce(); if (pollT) pollT = setTimeout(tick, POLL_MS + (Math.random() * 2 - 1) * POLL_JIT); };
    pollT = setTimeout(tick, 200);
  }
  function stopPoll() { clearTimeout(pollT); pollT = 0; }

  // ---------------------------------------------------------------- wake lock (while subscribed and visible)
  async function lockScreen() {
    if (wake || document.hidden || !navigator.wakeLock) return;
    try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch (e) { wake = null; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lockScreen(); });
  addEventListener('pointerdown', lockScreen, { passive: true });

  // ---------------------------------------------------------------- host
  async function publish(m) {
    const r = await fetch(`${server}/${encodeURIComponent(topic)}`, { method: 'POST', body: JSON.stringify(m) });
    if (!r.ok) throw new Error(`ntfy ${r.status}`);
    return m;
  }
  /** host: builds the start message and accepts it locally (synchronous, so the host can run it before the POST returns). */
  function makeStart() {
    const now = serverNow();
    const m = { v: 1, type: 'start', id: rid(), at: Math.ceil((now + LEAD_MS) / 1000) * 1000, sent: Math.round(now), k: hostKey, seed: (Math.random() * 1e9) | 0 };
    accepted = { id: m.id, at: m.at, seed: m.seed, wall: performance.now() };   // host runs it locally from the same `at`
    return m;
  }
  async function send(m) {
    try { await publish(m); } catch (e) { console.info('[sync] publish failed (host runs locally)', e && e.message); }
    return m;
  }
  let pending = null;
  async function publishStart() {
    if (pending) return pending;                                  // a press while the POST is in flight → the same message
    const m = makeStart();
    pending = send(m).finally(() => { pending = null; });
    return pending;
  }
  async function publishStop() {
    if (!accepted) return null;
    const m = { v: 1, type: 'stop', id: accepted.id, at: accepted.at, sent: Math.round(serverNow()), k: hostKey, seed: 0 };
    accepted = null;
    try { await publish(m); } catch (e) { console.info('[sync] stop publish failed', e && e.message); }
    return m;
  }

  // ---------------------------------------------------------------- host status chip (host only — strings in content/ceremony.js)
  let chipEl = null, STR = null;
  import('../content/ceremony.js').then((c) => { STR = c.STR; chip(); }).catch(() => {});
  function chip() {
    if (!hostKey || !STR) return;
    if (!chipEl) { chipEl = document.createElement('div'); chipEl.id = 'cer-chip'; document.body.appendChild(chipEl); }
    const on = connected;
    const ms = clockOk ? `±${Math.max(1, Math.round(errMs))} ${STR.chipMs.zh}` : '';
    const bad = keyOk === false ? ` · ${STR.chipKey.zh}` : '';
    chipEl.className = on ? 'on' : 'off';
    chipEl.innerHTML = `<b>${on ? '✓' : '✕'}</b><span>${on ? STR.chipOn.zh : STR.chipOff.zh}${ms ? ' · ' + ms : ''}${bad}</span>`
      + `<span dir="rtl" lang="ar">${on ? STR.chipOn.ar : STR.chipOff.ar}${keyOk === false ? ' · ' + STR.chipKey.ar : ''}</span>`;
  }
  if (hostKey) sha256hex(hostKey).then((h) => { keyOk = h === hostHash; chip(); });

  // ---------------------------------------------------------------- boot
  resample().catch(() => {}).finally(() => scheduleResample(60000));
  subscribe();
  lockScreen();

  return {
    isHost: !!hostKey,
    publishStart, makeStart, send, publishStop, serverNow, resample,
    get offsetMs() { return offset; },
    status: () => ({ connected, offsetMs: offset, errMs, server, topic, polling: !!pollT, failures, clockOk }),
    accepted: () => accepted,
    clearAccepted() { accepted = null; },
    dispose() { dead = true; try { es && es.close(); } catch (e) { /* ignore */ } stopPoll(); clearTimeout(retryT); clearTimeout(resampleT); },
    LEAD_MS, TOTAL: CEREMONY.TOTAL,
  };
}
