// sound clips (node tools/lamps/harness.mjs <page> <out> tools/actros/s_sound.mjs): a warm idle, a full-throttle pull
// from rest in A (its Telligent shifts' air in it), the overrun on the engine brake (stage 2) from there, a stop on the
// air brakes (they vent as it lets go). One WAV + rpm log ("t rpm km/h gear throttle boost", for tools/f80/sound's
// orders / bands / spec) per clip, named actros-<clip>; OUT = the harness's out dir
import { writeFileSync } from 'node:fs';
export default async ({ run, key, hold, wait, rec, until, log }) => {
  const OUT = process.env.OUT, TAG = process.env.TAG || 'actros';
  const start = async () => { await rec.start(); await run(`(() => { window.__rl = []; const t0 = performance.now(); window.__rlOn = true;
    (function f(){ const t = window.__tap.tick; if(t) window.__rl.push([(performance.now() - t0)/1000 + 0.1, t.rpm, t.speed, t.gearLabel, t.throttle, t.boost]); if(window.__rlOn) requestAnimationFrame(f); })(); })()`); };
  const stop = async name => { await run('window.__rlOn = false'); await rec.stop(`${TAG}-${name}`);
    const rl = await run('window.__rl.map(r => r.map(v => typeof v === "number" ? +v.toFixed(3) : v).join(" ")).join("\\n")');
    writeFileSync(`${OUT}/${TAG}-${name}.rpm.txt`, rl + '\n'); };
  await run('window.__warm = true');
  await key('i'); await wait(60); await key('i', false); await wait(300);
  await key('i'); await wait(60); await key('i', false);
  await until('window.__tap.tick && window.__tap.tick.rpm > 400', 8000); await wait(6000);
  await start(); await wait(5000); await stop('idle');
  await start(); await key('w'); await wait(14000); await stop('pull');
  log('pull end', await run('JSON.stringify([Math.round(window.__tap.tick.rpm), Math.round(window.__tap.tick.speed), window.__tap.tick.gearLabel])'));
  await key('b'); await key('b', false); await key('b'); await key('b', false); // engine brake: stage 2
  await start(); await wait(300); await key('w', false); await wait(5000); await stop('ebrake');
  await key('b'); await key('b', false); // (back to off)
  await start(); await key('s'); await until('window.__tap.tick.speed < 0.5', 30000); await wait(300); await key('s', false); await wait(2500); await stop('stop');
};
