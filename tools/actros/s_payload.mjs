// the page's own save body (node tools/lamps/harness.mjs <page> <out> tools/actros/s_payload.mjs): started, driven a little,
// saved - the last /state POST written to $OUT/mercedes-actros-1848-state.json, for
// TUNE_PROBE_DIR=$OUT php artisan test --filter CarTunePayloadTest (the real saveState rules, on the test database)
import { writeFileSync } from 'node:fs';
export default async ({ run, key, wait, until, log }) => {
  await key('i'); await wait(60); await key('i', false); await wait(300);
  await key('i'); await wait(60); await key('i', false);
  await until('window.__tap.tick && window.__tap.tick.rpm > 400', 8000); await wait(3000);
  await key('w'); await wait(5000); await key('w', false); await key('s'); await wait(3000); await key('s', false);
  await run('window.__posts = []; window.saveCarState(); 0');
  await wait(500);
  const body = await run('(window.__posts.filter(p => /state/.test(p.u)).pop() || {}).body || null');
  if (!body) throw new Error('no /state body');
  writeFileSync(`${process.env.OUT}/mercedes-actros-1848-state.json`, body);
  log('state body', body.length, 'bytes, keys', Object.keys(JSON.parse(body)).join(' '));
};
