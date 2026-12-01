// public/js/car-sound.js - window.CarSound: the building blocks the car pages' engine-sound synths are made of.
//
// Owns: the Web Audio helpers every page used to carry its own copy of - the distortion curve, a white-noise buffer,
//   gain / biquad / wave-shaper / oscillator makers, the |x| envelope shaper, a looping noise source, a seeded PRNG -
//   and the noise burst the one-shots (limiter hit, shutdown thud, pops, crackle) are built from, in its two forms:
//     burst      a fresh noise buffer per burst, peak capped at 0.6 (the 320d, X1, 335i, NSX-R)
//     burstLoop  the car's looping noise at a random offset, peak capped at 8 (the RS 6, A45, S 400 d, F80, GT-R)
//   Each is the pages' code as it was, so a page that swaps its copies for these sounds bit-for-bit the same.
// Reads: nothing at load. CarSound.kit(ctx, noise) hands back the helpers bound to that car: ctx() returns its
//   AudioContext, noise() its looping noise buffer (only loopNoise / burstLoop use it) - both looked up each time a
//   helper runs, since a page makes its context on the first key-on.
// Calls: Math.random (noiseBuffer's samples, burstLoop's offset), in the order the copies did.
// Not here: each car's voice - its initAudio graph, updateSound, its own one-shots. Those stay on the car page.
// Which pages use what: docs/CAR-PAGES.md. Prove a change here with tools/carpages/prove.mjs (every page's drive and
//   sound, recorded before and after).
(function () {
  'use strict';

  function makeDistortionCurve(amount){
    const n = 2048, curve = new Float32Array(n), norm = Math.tanh(amount) || 1;
    for(let i=0;i<n;i++){ const x = (i/(n-1))*2-1; curve[i] = Math.tanh(amount*x)/norm; }
    return curve;
  }
  // small seeded PRNG (mulberry32): a page's loops draw repeatable timing / level sequences from it
  function seeded(seed){ return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function kit(ctx, noise){
    function noiseBuffer(sec){
      const actx = ctx();
      const b = actx.createBuffer(1, Math.floor(actx.sampleRate*sec), actx.sampleRate), d = b.getChannelData(0);
      for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
      return b;
    }
    const gainNode = v => { const g = ctx().createGain(); g.gain.value = v; return g; };
    function biquad(type, f, q, gainDb){ const b = ctx().createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if(gainDb !== undefined) b.gain.value = gainDb; return b; }
    function shaper(amount){ const s = ctx().createWaveShaper(); s.curve = makeDistortionCurve(amount); s.oversample = '2x'; return s; }
    function osc(type, f){ const o = ctx().createOscillator(); o.type = type; o.frequency.value = f; return o; }
    // full-wave rectifier: |x|, for envelope followers
    function absShaper(){ const s = ctx().createWaveShaper(), c = new Float32Array(1025); for(let i=0;i<1025;i++) c[i] = Math.abs(i/512 - 1); s.curve = c; return s; }
    const loopNoise = offset => { const s = ctx().createBufferSource(); s.buffer = noise(); s.loop = true; s.start(0, offset); return s; };

    // distorted noise burst through a falling bandpass: dest, start time, length, bandpass from freq down to endFreq, Q,
    // drive (the shaper), peak level
    function burst(dest, pt, dur, freq, endFreq, q, drive, peak){
      const src = ctx().createBufferSource(); src.buffer = noiseBuffer(dur + 0.02);
      const filter = biquad('bandpass', freq, q);
      filter.frequency.setValueAtTime(freq, pt);
      filter.frequency.exponentialRampToValueAtTime(endFreq, pt + dur*0.9);
      const g = gainNode(0.0001);
      src.connect(shaper(drive)).connect(filter).connect(g).connect(dest);
      g.gain.setValueAtTime(0.0001, pt);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, Math.min(0.6, peak)), pt + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, pt + dur);
      src.start(pt); src.stop(pt + dur + 0.02);
    }
    // the same off the car's looping noise (no buffer per burst), started at a random point in it; louder peaks allowed
    function burstLoop(dest, pt, dur, freq, endFreq, q, drive, peak){
      const src = ctx().createBufferSource(); src.buffer = noise(); src.loop = true;
      const filter = biquad('bandpass', freq, q);
      filter.frequency.setValueAtTime(freq, pt);
      filter.frequency.exponentialRampToValueAtTime(endFreq, pt + dur*0.9);
      const g = gainNode(0.0001);
      src.connect(shaper(drive)).connect(filter).connect(g).connect(dest);
      g.gain.setValueAtTime(0.0001, pt);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, Math.min(8, peak)), pt + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, pt + dur);
      src.start(pt, Math.random()*1.5); src.stop(pt + dur + 0.02);
    }
    return { makeDistortionCurve, seeded, noiseBuffer, gainNode, biquad, shaper, osc, absShaper, loopNoise, burst, burstLoop };
  }

  window.CarSound = { kit, makeDistortionCurve, seeded };
})();
