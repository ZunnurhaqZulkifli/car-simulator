// audio.js - this page's own sounds on one AudioContext: the turn signals and their tick (showSignal, relayTick), crashes. Uses: car/body, car/model, settings.
import './world/terrain.js'; // (after its top-level await, as when drive.html was one script)
import { vol } from './settings.js';
import { indMats, AMBER_ON, AMBER_OFF } from './car/body.js';
import { modelLamps } from './car/model.js';
// turn signals: ← / → flash that side 3 times, then cancel themselves (BMW's one-touch signal). The bulbs, the
// cluster's green arrows and a relay tick all follow what's lit
export const FLASH = 0.66; // s per on + off
export const signal = { side: 0, t: 0 }; // side: 1 = left, -1 = right
export let lit = 0, arrows = {}, actx; export const setActx = v => (actx = v);
// the wind's (and the relay's tick's) sound: made at load - playing at once if the page may (opened by a click on the
// main menu) - and resumed by any key or click, or by the phone pad once this page has had one (it can't unlock it)
export function audioOn() {
  actx ??= new AudioContext();
  if (actx.state === 'suspended' && navigator.userActivation?.hasBeenActive !== false) actx.resume();
}
audioOn();
addEventListener('pointerdown', audioOn);
export function showSignal(side) {
  if (side === lit) return;
  lit = side;
  for (const s of [1, -1]) {
    indMats[s].color.setHex(side === s ? AMBER_ON : AMBER_OFF);
    arrows[s]?.classList.toggle('on-green', side === s);
    for (const l of modelLamps[s]) l.visible = side === s;
  }
  relayTick(side !== 0);
}
export function relayTick(on) { // a short blip: a higher tick as it lights, a lower tock as it goes out
  actx ??= new AudioContext();
  if (actx.state === 'suspended') actx.resume();
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = 'square';
  o.frequency.value = on ? 2400 : 1600;
  g.gain.setValueAtTime(0.06 * vol.tick, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  o.connect(g).connect(actx.destination);
  o.start(t);
  o.stop(t + 0.04);
}
// a crash (hit: m/s into it): a thud through the body, the crunch of panels folding - noise in uneven grains - and,
// in a hard one, bits of glass and trim pinging off; louder and longer the harder the hit. Hits within 0.2 s of a
// harder one are part of it
export let crashAt = -1, crashHit = 0; export const setCrashAt = v => (crashAt = v);
export function crash(hit) {
  actx ??= new AudioContext();
  if (actx.state === 'suspended') actx.resume();
  const t = actx.currentTime, k = Math.min(1, hit / 15), rate = actx.sampleRate;
  if (t - crashAt < 0.2 && hit <= crashHit) return;
  crashAt = t; crashHit = hit;
  const out = actx.createGain();
  out.gain.value = (0.1 + 0.8 * k) * vol.crash;
  out.connect(actx.destination);
  const thud = actx.createOscillator(), tg = actx.createGain();
  thud.frequency.setValueAtTime(110, t);
  thud.frequency.exponentialRampToValueAtTime(38, t + 0.3);
  tg.gain.setValueAtTime(0.7, t);
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  thud.connect(tg).connect(out);
  thud.start(t);
  thud.stop(t + 0.4);
  const play = (len, fill, filter, freq, at = t) => { // a buffer of len s, filled by fill(sample index, its count)
    const buf = actx.createBuffer(1, Math.ceil(rate * len), rate), d = buf.getChannelData(0), src = actx.createBufferSource(), f = actx.createBiquadFilter();
    for (let i = 0; i < d.length; i++) d[i] = fill(i, d.length);
    src.buffer = buf;
    f.type = filter;
    f.frequency.value = freq;
    src.connect(f).connect(out);
    src.start(at);
  };
  let grain = 1;
  play(0.2 + 0.7 * k, (i, n) => { if (i % 256 === 0) grain = Math.random() ** 2; return (Math.random() * 2 - 1) * grain * Math.exp(-5 * i / n); }, 'bandpass', 1800);
  if (k < 0.4) return;
  const pings = Array.from({ length: Math.round(12 * k) }, () => [Math.random() * 0.6 * rate, 2 * Math.PI * (3000 + Math.random() * 4000) / rate]);
  play(0.75, i => pings.reduce((s, [at, w]) => i < at ? s : s + 0.15 * Math.sin(w * (i - at)) * Math.exp(-(i - at) / (0.02 * rate)), 0), 'highpass', 2500, t + 0.05);
}
