// node tools/modular/doc-table.mjs - rewrites docs/DRIVE-MODULES.md's module table from the modules themselves: each one
// in evaluation order (check.mjs's: Malaysia's, then another country's own after it), its lines and its header's "what it
// owns" (the car files as one row)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, countriesOf } from './check.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const page = path.join(REPO, 'public/drive.html'), runs = countriesOf(page).map(c => check(page, { country: c })), r = runs[0], rows = [];
const seen = new Set(), mods = runs.flatMap(x => x.order).filter(m => m.rel.startsWith('js/drive/') && !seen.has(m.rel) && seen.add(m.rel));
const cars = mods.filter(m => /^js\/drive\/cars\/(?!index|registry)/.test(m.rel));
for (const m of mods) {
  if (cars.includes(m)) { if (m === cars[0]) rows.push([`cars/<slug>.js (${cars.length})`, cars.reduce((a, c) => a + c.lines, 0), 'a file per drivable car, named by its car page: its CARS entry (`addCar(key, {...})`)']); continue; }
  const head = m.src.split('\n')[0].replace(/^\/\/ \S+ - /, '').replace(/ Uses: .*$/, '');
  rows.push([m.rel.replace('js/drive/', ''), m.lines, head]);
}
const total = mods.reduce((a, m) => a + m.lines, 0);
const table = ['| module | lines | owns |', '|---|---:|---|', ...rows.map(([f, n, h]) => `| \`${f}\` | ${n} | ${h.replace(/\|/g, '\\|')} |`), `| | ${total} | (${mods.length} files) |`].join('\n');
const doc = path.join(REPO, 'docs/DRIVE-MODULES.md'), text = fs.readFileSync(doc, 'utf8');
fs.writeFileSync(doc, text.replace(/(<!-- modules:start[^>]*-->)[\s\S]*?(<!-- modules:end -->)/, `$1\n${table}\n$2`));
const problems = runs.reduce((a, x) => a + x.problems.length, 0);
console.log(`${rows.length} rows, ${mods.length} files, ${total} lines${problems ? `; check.mjs: ${problems} problem(s)` : ''}`);
