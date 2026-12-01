// node tools/carpages/prove.mjs <old git ref> [slug ...] - proves a change to the car pages or their shared scripts changed
// nothing a driver can see or hear, in one go (record.mjs does the recording; see its header for what is recorded):
//   1. the old pages, scripts and controller out of git (<ref>) into <out>/old
//   2. baseline: the old pages with the old scripts                         -> <out>/base
//   3. now:      this tree's pages with this tree's scripts                 -> <out>/new     must match the baseline
//   4. go-live:  the OLD pages with this tree's scripts (the sync's moment) -> <out>/mixed   must match the baseline
//   5. a page whose shared scripts all load must not throw; one that misses one must name the file (car-sound.js,
//      car-gearbox.js, ... taken out one at a time, on the pages that use it)
// OUT=<dir> (default storage/framework/testing/carpages, gitignored) holds the recordings; they're kept to dig into with
// `record.mjs compare` when a check fails (or with KEEP=1), removed when all is the same.
// No server, no database: file:// pages only. Exit 1 on any difference.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [ref, ...only] = process.argv.slice(2);
if (!ref) { console.error('usage: node tools/carpages/prove.mjs <old git ref> [slug ...]'); process.exit(2); }
const OUT = path.resolve(process.env.OUT || path.join(REPO, 'storage/framework/testing/carpages'));
const old = path.join(OUT, 'old');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(old, { recursive: true });
execFileSync('sh', ['-c', `git archive ${JSON.stringify(ref)} resources/cars public/js app/Http/Controllers/CarSimController.php | tar -x -C ${JSON.stringify(old)}`], { cwd: REPO, stdio: 'inherit' });

const rec = (dir, env, slugs = only) => {
  const r = spawnSync('node', [path.join(REPO, 'tools/carpages/record.mjs'), path.join(OUT, dir), ...slugs], { env: { ...process.env, ...env }, encoding: 'utf8' });
  if (r.status) { console.log(r.stdout + r.stderr); throw new Error(`recording ${dir} failed`); }
  return r.stdout;
};
const cmp = (a, b) => { const r = spawnSync('node', [path.join(REPO, 'tools/carpages/record.mjs'), 'compare', path.join(OUT, a), path.join(OUT, b), ...only], { encoding: 'utf8' }); console.log(r.stdout.trim()); return r.status; };
const OLD = { PAGES: path.join(old, 'resources/cars'), JS: path.join(old, 'public/js'), CONTROLLER: path.join(old, 'app/Http/Controllers/CarSimController.php') };

let bad = 0;
console.log(`baseline (${ref})...`); rec('base', OLD);
console.log('now...'); const now = rec('new', {});
console.log('\n== this tree vs the baseline'); bad += cmp('base', 'new') ? 1 : 0;
console.log('\n== old pages + this tree\'s scripts vs the baseline'); rec('mixed', { PAGES: OLD.PAGES }); bad += cmp('base', 'mixed') ? 1 : 0;
if (/ [1-9]\d* errors/.test(now)) { console.log('\nerrors in this tree\'s pages:\n' + now.split('\n').filter((l) => / [1-9]\d* errors/.test(l)).join('\n')); bad++; }

// each shared script the pages guard on, taken out: every page that names it must stop with that name
console.log('\n== a missing shared script is named');
const pages = path.join(REPO, 'resources/cars');
for (const [glob, file] of [['CarSound', 'car-sound.js'], ['CarGearbox', 'car-gearbox.js']]) {
  const users = fs.readdirSync(pages).filter((f) => new RegExp(`\\['${glob}', '${file.replace('.', '\\.')}'\\]`).test(fs.readFileSync(path.join(pages, f), 'utf8'))).map((f) => f.replace('.html', ''))
    .filter((s) => !only.length || only.includes(s));
  if (!users.length) continue;
  const js = path.join(OUT, 'js-without-' + file);
  fs.cpSync(path.join(REPO, 'public/js'), js, { recursive: true }); fs.rmSync(path.join(js, file));
  const out = rec('without-' + file, { JS: js }, users.slice(0, 1));
  const ok = out.includes(`${file} didn't load`);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${users[0]} without ${file}: ${out.trim().split('\n').pop().slice(0, 200)}`);
  if (!ok) bad++;
}
console.log(bad ? `\n${bad} check(s) failed - the recordings are in ${OUT}` : '\nall the same: nothing a driver sees or hears changed');
if (!bad && !process.env.KEEP) fs.rmSync(OUT, { recursive: true, force: true }); // ~15 MB a page; kept on a failure (or KEEP=1)
process.exit(bad ? 1 : 0);
