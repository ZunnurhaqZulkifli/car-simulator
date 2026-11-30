// node fpscap-sim.mjs - the FPS cap gate in drive.html's animation loop, old vs new, on simulated displays.
// rAF timestamps are vsync-aligned (tiny jitter); performance.now() at callback start jitters by up to ±3 ms
// (the car-page iframe runs its rAF work first). Asserts the new gate gives steady intervals at a 60 cap.
import assert from 'node:assert/strict';
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
const old = () => { let due = 0; return (ts, now, fps) => { if (now < due - 2) return false; due = (now - due > 1000 / fps ? now : due) + 1000 / fps; return true; }; };
// the new gate (keep in step with drive.html): rAF timestamp, half a measured refresh as tolerance, never runs ahead
const neu = () => { let due = 0, last = 0, vs = 16.7; return (ts, now, fps) => {
  if (ts - last < 50) vs += (ts - last - vs) * 0.1; last = ts;
  const iv = 1000 / fps, tol = vs / 2;
  if (ts < due - tol) return false;
  due = ts + iv - Math.min(ts - due, tol) * 0.9; return true; }; };
const run = (gate, hz, fps, n = 6000) => {
  const g = gate(), out = []; let prev;
  for (let i = 0; i < n; i++) { const ts = i * 1000 / hz + (rnd() - 0.5) * 0.2, now = ts + (rnd() * 2 - 1) * 3;
    if (g(ts, now, fps)) { if (prev !== undefined && i > 120) out.push(ts - prev); prev = ts; } }
  const m = out.reduce((a, b) => a + b, 0) / out.length, off = out.filter(d => Math.abs(d - 1000 / fps) > 3).length;
  return { fps: +(1000 / m).toFixed(2), min: +Math.min(...out).toFixed(1), max: +Math.max(...out).toFixed(1), uneven: off, frames: out.length };
};
const cases = [[120, 60], [60.05, 60], [59.94, 60], [60, 60], [120, 120], [144, 60], [120, 30], [60, 30]];
for (const [hz, fps] of cases) console.log(`${hz} Hz, cap ${fps}`.padEnd(18), 'old', JSON.stringify(run(old, hz, fps)), '\n'.padEnd(19), 'new', JSON.stringify(run(neu, hz, fps)));
for (const [hz, fps] of [[120, 60], [60.05, 60], [59.94, 60], [60, 60], [120, 120], [120, 30], [144, 60]]) {
  const r = run(neu, hz, fps); if (hz % fps < 1 || fps % hz < 1 || Math.abs(hz - fps) < 1) assert.equal(r.uneven, 0, `${hz}/${fps} uneven`); assert.ok(Math.abs(r.fps - Math.min(hz, fps)) < 0.2, `${hz}/${fps} rate ${r.fps}`);
}
const o = run(old, 120, 60); assert.ok(o.uneven > 100, 'old gate should stutter at 120/60');
console.log('ok');
