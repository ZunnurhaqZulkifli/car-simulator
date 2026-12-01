// tools/carpages/simkit.js - inlined by record.mjs as the FIRST script of a car page copy. Makes the page deterministic
// and observable, so two runs of the same code record the same thing to the bit:
//   - Math.random seeded (mulberry32); performance.now / Date / new Date() on a fake clock (ms) that only __sim.step moves
//   - setTimeout / setInterval / requestAnimationFrame queued and fired by __sim.step (timers in due order, then rAF)
//   - ResizeObserver: checked on each step against the elements' boxes (layout is synchronous when asked)
//   - fetch: nothing leaves the page (POSTs land in __sim.posts, GETs answer an empty body at once), no beacon, no
//     WebSocket to the pad relays (:8765 / :8766) or anywhere else
//   - AudioContext: a mock that renders nothing and logs every node made, every connect, every property set, every
//     AudioParam value / automation call and every start / stop, stamped with the frame (__sim.audio). Buffers are
//     logged as a hash of their samples, wave-shaper curves as a hash of the curve. Non-finite values throw like the real
//     API. onended fires when the fake clock passes a source's end.
// __sim.step(ms) advances one frame; __sim.run(actions, frames, every) drives a whole scripted drive (record.mjs).
(() => {
  'use strict';
  const RealMC = MessageChannel;
  // ---- seeded random ----
  let seed = 0x5eed1234 | 0;
  Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---- clock ----
  let now = 1000; // ms on performance.now()
  const EPOCH = Date.UTC(2026, 5, 15, 9, 30, 0) - 1000; // the wall clock reads 09:30 at the start (TZ=UTC from record.mjs)
  performance.now = () => now;
  const RD = Date;
  class FakeDate extends RD { constructor(...a) { if (a.length) super(...a); else super(EPOCH + now); } static now() { return EPOCH + now; } }
  window.Date = FakeDate;

  const sim = window.__sim = { posts: [], errors: [], audio: [], frame: -1, rec: null };
  const err = (e) => { const m = String(e && e.stack ? e.stack.split('\n')[0] : e && e.message || e).slice(0, 300); sim.errors.push([sim.frame, m]); };
  addEventListener('error', (e) => err(e.error || e.message));
  addEventListener('unhandledrejection', (e) => err(e.reason));
  { const ce = console.error.bind(console); console.error = (...a) => { sim.errors.push([sim.frame, a.map(String).join(' ').slice(0, 300)]); ce(...a); }; }

  // ---- timers + frames ----
  let tid = 1, rid = 1;
  const timers = new Map(), rafs = new Map();
  window.setTimeout = (fn, ms, ...args) => { const id = tid++; timers.set(id, { fn, due: now + Math.max(0, +ms || 0), every: 0, args }); return id; };
  window.setInterval = (fn, ms, ...args) => { const id = tid++, every = Math.max(1, +ms || 0); timers.set(id, { fn, due: now + every, every, args }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => { const id = rid++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  window.requestIdleCallback = (fn) => window.setTimeout(() => fn({ didTimeout: false, timeRemaining: () => 10 }), 1);
  window.cancelIdleCallback = window.clearTimeout;

  // ---- ResizeObserver, checked every step ----
  const ros = [];
  window.ResizeObserver = class { constructor(cb) { this.cb = cb; this.els = new Map(); ros.push(this); }
    observe(el) { this.els.set(el, null); } unobserve(el) { this.els.delete(el); } disconnect() { this.els.clear(); } };
  const checkRO = () => { for (const ro of ros) { const hit = [];
    for (const [el, last] of ro.els) { const r = el.getBoundingClientRect(), k = r.width + 'x' + r.height; if (k !== last) { ro.els.set(el, k); hit.push({ target: el, contentRect: r }); } }
    if (hit.length) try { ro.cb(hit, ro); } catch (e) { err(e); } } };

  // ---- nothing leaves the page ----
  const resp = (body) => ({ ok: true, status: 200, headers: new Headers({ 'Content-Type': 'application/json' }), clone() { return resp(body); },
    json: async () => JSON.parse(body), text: async () => body, arrayBuffer: async () => new ArrayBuffer(8) });
  window.fetch = (u, o = {}) => { const m = (o.method || 'GET').toUpperCase();
    if (m !== 'GET') { sim.posts.push([sim.frame, String(u), m, typeof o.body === 'string' ? o.body : String(o.body)]); return Promise.resolve(resp('{}')); }
    return Promise.resolve(resp('[]')); };
  navigator.sendBeacon = (u, body) => { sim.posts.push([sim.frame, String(u), 'BEACON', String(body)]); return true; };
  window.WebSocket = function () { return { readyState: 3, send() {}, close() {}, addEventListener() {}, removeEventListener() {} }; };
  window.EventSource = function () { return { close() {}, addEventListener() {} }; };
  try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}

  // ---- AudioContext mock ----
  let nid = 0, bid = 0;
  const fnv = (u32, h = 2166136261) => { for (let i = 0; i < u32.length; i++) { h ^= u32[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
  const hashF32 = (a) => fnv(new Uint32Array(a.buffer, a.byteOffset, a.length)).toString(16);
  class FBuffer {
    constructor(ch, len, sr) { this.__buf = ++bid; this.numberOfChannels = ch; this.length = len | 0; this.sampleRate = sr; this.duration = (len | 0) / sr; this._d = Array.from({ length: ch }, () => new Float32Array(len | 0)); }
    getChannelData(c) { return this._d[c]; }
    copyToChannel(src, c, o = 0) { this._d[c].set(src, o); }
    copyFromChannel(dst, c, o = 0) { dst.set(this._d[c].subarray(o, o + dst.length)); }
    hash() { let h = 2166136261; for (const d of this._d) h = fnv(new Uint32Array(d.buffer), h); return (h >>> 0).toString(16); }
  }
  class FParam {
    constructor(n, name, v) { this._n = n; this._name = name; this._v = v; this.defaultValue = v; this.minValue = -3.4028234663852886e38; this.maxValue = 3.4028234663852886e38; this.automationRate = 'a-rate'; }
    get value() { return this._v; }
    set value(x) { x = +x; if (!Number.isFinite(x)) throw new TypeError(`Failed to set the 'value' property on 'AudioParam': The provided float value is non-finite.`); this._v = x; L('pv', this._n.__id, this._name, x); }
    _a(op, args, n) { for (let i = 0; i < n; i++) if (!Number.isFinite(+args[i])) throw new TypeError(`Failed to execute '${op}' on 'AudioParam': The provided float value is non-finite.`);
      L('p', this._n.__id, this._name, op, ...args); return this; }
    setValueAtTime(v, t) { this._v = +v; return this._a('setValueAtTime', [v, t], 2); }
    setTargetAtTime(v, t, c) { return this._a('setTargetAtTime', [v, t, c], 3); }
    linearRampToValueAtTime(v, t) { return this._a('linearRampToValueAtTime', [v, t], 2); }
    exponentialRampToValueAtTime(v, t) { if (+v === 0) throw new RangeError(`Failed to execute 'exponentialRampToValueAtTime' on 'AudioParam': The float target value provided (0) should not be in the range (-1.40130e-45, 1.40130e-45).`); return this._a('exponentialRampToValueAtTime', [v, t], 2); }
    cancelScheduledValues(t) { return this._a('cancelScheduledValues', [t], 1); }
    cancelAndHoldAtTime(t) { return this._a('cancelAndHoldAtTime', [t], 1); }
    setValueCurveAtTime(c, t, d) { L('p', this._n.__id, this._name, 'setValueCurveAtTime', c, t, d); return this; }
  }
  const ser = (v) => v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)
    : v instanceof FParam ? `#${v._n.__id}.${v._name}` : v instanceof FBuffer ? `buf${v.__buf}:${v.hash()}` : v.__id != null ? `#${v.__id}`
      : ArrayBuffer.isView(v) ? `f32:${v.length}:${hashF32(v)}` : typeof v === 'function' ? 'fn' : JSON.stringify(v);
  const L = (...a) => { sim.audio.push(JSON.stringify([sim.frame, ...a.map(ser)])); };
  const PARAMS = { gain: { gain: 1 }, biquad: { frequency: 350, Q: 1, gain: 0, detune: 0 }, osc: { frequency: 440, detune: 0 }, src: { playbackRate: 1, detune: 0 },
    comp: { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }, delay: { delayTime: 0 }, pan: { pan: 0 }, const: { offset: 1 } };
  const ends = []; // [time s, node] - onended due
  class FNode {
    constructor(ctx, kind, extra = []) {
      this.context = ctx; this.__id = ++nid; this.__kind = kind; this.channelCount = 2; this.numberOfInputs = 1; this.numberOfOutputs = 1;
      for (const [k, v] of Object.entries(PARAMS[kind] || {})) this[k] = new FParam(this, k, v);
      if (kind === 'biquad') this.type = 'lowpass'; if (kind === 'osc') this.type = 'sine'; if (kind === 'src') { this.buffer = null; this.loop = false; this.loopStart = 0; this.loopEnd = 0; }
      if (kind === 'shaper') { this.curve = null; this.oversample = 'none'; }
      if (kind === 'comp') this.reduction = 0;
      L('new', this.__id, kind, ...extra);
      return new Proxy(this, { set: (o, k, v) => { o[k] = v; if (typeof k === 'string' && k[0] !== '_') L('set', o.__id, k, v); return true; } });
    }
    connect(d, o = 0, i = 0) { L('connect', this.__id, d, o, i); return d instanceof FParam ? undefined : d; }
    disconnect(...a) { L('disconnect', this.__id, ...a); }
    start(when = 0, off, dur) { L('start', this.__id, when, off, dur, this.__kind === 'src' && this.buffer ? this.buffer : null);
      if (this.__kind === 'src' && this.buffer && !this.loop) ends.push([Math.max(when, this.context.currentTime) + (dur ?? (this.buffer.duration - (off || 0))) / (this.playbackRate._v || 1), this]); }
    stop(when = 0) { L('stop', this.__id, when); ends.push([Math.max(when, this.context.currentTime), this]); }
    addEventListener(t, fn) { if (t === 'ended') (this.__on || (this.__on = [])).push(fn); }
    removeEventListener(t, fn) { if (this.__on) this.__on = this.__on.filter((f) => f !== fn); }
    getFloatTimeDomainData(a) { a.fill(0); } getByteTimeDomainData(a) { a.fill(128); } getFloatFrequencyData(a) { a.fill(-100); } getByteFrequencyData(a) { a.fill(0); }
  }
  const fireEnds = (t) => { ends.sort((a, b) => a[0] - b[0] || a[1].__id - b[1].__id);
    while (ends.length && ends[0][0] <= t) { const [, n] = ends.shift(); if (n.__ended) continue; n.__ended = true;
      const ev = { type: 'ended', target: n }; try { if (n.onended) n.onended(ev); (n.__on || []).forEach((f) => f(ev)); } catch (e) { err(e); } } };
  const ctxs = [];
  class FCtx {
    constructor() { this.__id = ++nid; this.__t0 = now; this.sampleRate = 48000; this.state = 'running'; this.baseLatency = 0.005; this.outputLatency = 0; this.listener = {}; this.onstatechange = null;
      L('ctx', this.__id); ctxs.push(this); this.destination = new FNode(this, 'dest'); this.destination.maxChannelCount = 2; }
    get currentTime() { return (now - this.__t0) / 1000; }
    createGain() { return new FNode(this, 'gain'); } createBiquadFilter() { return new FNode(this, 'biquad'); } createOscillator() { return new FNode(this, 'osc'); }
    createBufferSource() { return new FNode(this, 'src'); } createWaveShaper() { return new FNode(this, 'shaper'); } createDynamicsCompressor() { return new FNode(this, 'comp'); }
    createDelay(max = 1) { return new FNode(this, 'delay', [max]); } createStereoPanner() { return new FNode(this, 'pan'); } createConstantSource() { return new FNode(this, 'const'); }
    createChannelSplitter(n = 6) { return new FNode(this, 'splitter', [n]); } createChannelMerger(n = 6) { return new FNode(this, 'merger', [n]); }
    createConvolver() { return new FNode(this, 'convolver'); } createAnalyser() { const a = new FNode(this, 'analyser'); a.fftSize = 2048; a.frequencyBinCount = 1024; return a; }
    createScriptProcessor(b = 4096, i = 2, o = 2) { return new FNode(this, 'script', [b, i, o]); } createIIRFilter(ff, fb) { return new FNode(this, 'iir', [JSON.stringify(ff), JSON.stringify(fb)]); }
    createPeriodicWave(re, im) { L('wave', hashF32(new Float32Array(re)), hashF32(new Float32Array(im))); return { __wave: 1 }; }
    createBuffer(ch, len, sr) { return new FBuffer(ch, len, sr); }
    decodeAudioData(ab, ok, bad) { const b = new FBuffer(2, 48000, 48000); L('decode', b.__buf); if (ok) ok(b); return Promise.resolve(b); }
    resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
    addEventListener() {} removeEventListener() {} getOutputTimestamp() { return { contextTime: this.currentTime, performanceTime: now }; }
  }
  window.AudioContext = window.webkitAudioContext = FCtx;

  // ---- one frame ----
  sim.step = (ms) => {
    sim.frame++;
    now += ms;
    for (;;) { // timers due by now, earliest first
      let best = null;
      for (const [id, t] of timers) if (t.due <= now && (!best || t.due < best[1].due || (t.due === best[1].due && id < best[0]))) best = [id, t];
      if (!best) break;
      const [id, t] = best;
      if (t.every) t.due += t.every; else timers.delete(id);
      try { if (typeof t.fn === 'function') t.fn(...t.args); } catch (e) { err(e); }
    }
    for (const c of ctxs) fireEnds(c.currentTime);
    checkRO();
    const cbs = [...rafs.values()]; rafs.clear();
    for (const fn of cbs) try { fn(now); } catch (e) { err(e); }
  };
  // a real macrotask between frames: promise chains (fetch().then().then()) and observers settle, as between real frames
  const tick = () => new Promise((r) => { const c = new RealMC(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const J = (v) => JSON.stringify(v, (k, x) => typeof x === 'number' ? (Number.isFinite(x) ? (Object.is(x, -0) ? '-0' : x) : String(x)) : x);
  const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
  // probes on the shared services the car page calls each frame (installed after they load, before the first step)
  sim.hook = () => {
    const rec = sim.rec = { d: [], s: [], t: [] };
    const wrap = (o, name, key, ret) => { if (!o || typeof o[name] !== 'function') return; const f = o[name];
      o[name] = function (a) { const r = f.apply(this, arguments); rec[key].push(J(ret ? [a, r] : a)); return r; }; };
    wrap(window.CarDyno, 'tick', 'd'); wrap(window.CarService, 'tick', 's'); wrap(window.CarTune, 'tick', 't', true);
  };
  // actions: [[frame, kind, arg]], kind key-down | key-up | slider | click | eval
  sim.run = async (actions, frames, every, dt) => {
    const out = [];
    const body = () => document.body;
    let ai = 0;
    for (let f = 0; f < frames; f++) {
      while (ai < actions.length && actions[ai][0] <= f) {
        const [, kind, arg] = actions[ai++];
        try {
          if (kind === 'down' || kind === 'up') body().dispatchEvent(new KeyboardEvent(kind === 'down' ? 'keydown' : 'keyup', { key: arg, code: arg === ' ' ? 'Space' : '', bubbles: true, cancelable: true }));
          else if (kind === 'slider') { const s = document.getElementById('throttle'); s.value = arg; s.dispatchEvent(new Event('input')); }
          else if (kind === 'click') document.querySelector(arg)?.click();
          else if (kind === 'eval') (0, eval)(arg);
        } catch (e) { err(e); }
        await tick();
      }
      sim.rec.d.length = sim.rec.s.length = sim.rec.t.length = 0;
      sim.step(dt);
      const r = { f, d: sim.rec.d.join('|'), s: sim.rec.s.join('|'), t: sim.rec.t.join('|'), a: sim.audio.length, e: sim.errors.length, p: sim.posts.length };
      if (f % every === 0) {
        r.h = hashStr(document.body.outerHTML.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')); // the page, not its code
        r.l = [...document.querySelectorAll('.wl, [class*="lamp"]')].map((e) => (e.id || e.title || '') + ':' + e.getAttribute('class')).join(',');
        r.x = ['fuel-pct', 'gear-letter', 'gear-num', 'odo-txt', 'trip-txt'].map((id) => document.getElementById(id)?.textContent ?? '').join('|');
      }
      out.push(r);
      await tick();
    }
    sim.frames = out;
    return out.length;
  };
})();
