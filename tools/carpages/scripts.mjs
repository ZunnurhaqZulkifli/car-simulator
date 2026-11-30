// The shared scripts CarSimController@raw injects into every car page, in its order, read from the controller itself - so
// a headless harness that builds a file:// car page (tools/carpages, lamps, pops, rs6, tune) never falls behind it.
//   import { scriptList } from '../carpages/scripts.mjs'; const scripts = scriptList(); // ['car-api.js', ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function scriptList(controller = path.join(REPO, 'app/Http/Controllers/CarSimController.php')) {
  const php = fs.readFileSync(controller, 'utf8'), raw = php.slice(php.indexOf('function raw('));
  const list = [...raw.slice(0, raw.indexOf('return response(')).matchAll(/\$js\('([^']+)'\)/g)].map((m) => m[1]);
  if (!list.length) throw new Error(`no $js('...') scripts found in ${controller}`);
  return list;
}
