// node tools/carpages/cluster.mjs [dir (default resources/cars)] [--json out.json] [--show name]
// Measures how much engine / gearbox / sound code the car pages share: each page's main <script> is parsed (oxc, via
// rolldown - already in node_modules), its IIFE's top-level functions are pulled out by name and frame() is cut into
// its "// ---- section" blocks. Every block is normalised (comments and whitespace dropped) and compared, per block,
// against every other page's block of the same name: identical copies are grouped, the rest scored by a line-level
// LCS ratio (1 = identical). Prints, per block, the groups of pages with byte-identical copies and each page's
// similarity to the 320d; then a page x page similarity over all blocks they both have (the cluster map).
// --show name prints that block's normalised source per page (to read the differences).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'rolldown/parseAst';
export { parseAst }; // for one-off converters outside the repo

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const jsonOut = opt('--json'), show = opt('--show');
const dir = path.resolve(args[0] || path.join(REPO, 'resources/cars'));
const REF = 'bmw-320d';

// the page's main script: the longest <script> block
export function mainScript(html) {
  let best = null;
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) if (!best || m[1].length > best.src.length) best = { src: m[1], at: m.index + '<script>'.length };
  return best;
}

// strip comments (string- and regex-literal aware enough for these pages) and squeeze whitespace, one statement-ish per line
export function normalise(src) {
  let out = '', i = 0, q = null;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (q) { out += c; if (c === '\\') { out += d; i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; out += c; i++; continue; }
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i = src.indexOf('*/', i + 2) + 2; if (i < 2) break; continue; }
    out += c; i++;
  }
  return out.replace(/[ \t]+/g, ' ').replace(/ ?([{}();,=+\-*/<>?:&|!]) ?/g, '$1').split(/\n|(?<=[;{}])/).map(s => s.trim()).filter(Boolean);
}

// blocks of one page: { name: normalised lines }
export function blocks(html) {
  const { src } = mainScript(html);
  const ast = parseAst(src, { sourceType: 'script' });
  const iife = ast.body.find(s => s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' && /Function/.test(s.expression.callee.type));
  const body = iife ? iife.expression.callee.body.body : ast.body;
  const out = {}, raw = {};
  const put = (name, text) => { let n = name, k = 2; while (out[n]) n = `${name}#${k++}`; out[n] = normalise(text); raw[n] = text; };
  for (const s of body) {
    const text = src.slice(s.start, s.end);
    if (s.type === 'FunctionDeclaration' && s.id) {
      if (s.id.name === 'frame') {
        // frame(): its body cut at the "// ---- name" section comments
        const fb = src.slice(s.body.start + 1, s.body.end - 1);
        const parts = fb.split(/\n(?=[ \t]*\/\/ -{2,})/);
        parts.forEach((p, i) => {
          const m = p.match(/^\s*\/\/ -{2,}\s*([^:\n(]*?)(?:[:(]|-{2,}|\n|$)/);
          const key = i === 0 ? 'head' : (m ? m[1] : 'sec').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
          put(`frame:${key}`, p);
        });
      } else put(`fn:${s.id.name}`, text);
    } else if (s.type === 'VariableDeclaration' && s.declarations.length === 1 && s.declarations[0].init && /Function/.test(s.declarations[0].init.type) && s.declarations[0].id.name) {
      put(`fn:${s.declarations[0].id.name}`, text);
    }
  }
  return { out, raw };
}

// LCS ratio of two line lists
export function sim(a, b) {
  if (!a.length && !b.length) return 1;
  const n = a.length, m = b.length;
  let prev = new Uint16Array(m + 1), cur = new Uint16Array(m + 1);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    [prev, cur] = [cur, prev];
  }
  return 2 * prev[m] / (n + m);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pages = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort();
  const P = {};
  for (const f of pages) P[f.replace(/\.html$/, '')] = blocks(fs.readFileSync(path.join(dir, f), 'utf8'));
  const slugs = Object.keys(P);
  if (show) { for (const s of slugs) if (P[s].out[show]) console.log(`==== ${s}\n${P[s].raw[show]}\n`); process.exit(0); }
  const names = [...new Set(slugs.flatMap(s => Object.keys(P[s].out)))];
  const engine = /frame:|fn:(updateSound|updateTurbo|initAudio|render|play|burst|updateLaunch|applyTraction|computeGearRpm|pickGear|engineTorqueAt|needleTrack|setTransmission|throttleKey|brakeStep|startBrake|startThrottle|updateFan|setCruise|noiseBuffer|makeDistortion|biquad|shaper|osc|gainNode|tempCToFrac|setMap|showMapNames|updateWear)/;
  const report = {};
  console.log(`blocks present in >= 3 pages (groups = pages with byte-identical normalised copies; ~ = similarity to ${REF})\n`);
  for (const name of names.sort()) {
    const have = slugs.filter(s => P[s].out[name]);
    if (have.length < 3 || !engine.test(name)) continue;
    const groups = new Map();
    for (const s of have) { const k = P[s].out[name].join('\n'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
    const ref = P[REF]?.out[name];
    const scores = Object.fromEntries(have.map(s => [s, ref ? +sim(ref, P[s].out[name]).toFixed(2) : null]));
    report[name] = { lines: ref?.length, groups: [...groups.values()], scores };
    const g = [...groups.values()].sort((a, b) => b.length - a.length);
    console.log(`${name}  (${have.length} pages, ${g.length} variants)`);
    for (const x of g) if (x.length > 1) console.log(`   identical: ${x.join(' ')}`);
    if (ref) console.log('   ~320d: ' + have.filter(s => s !== REF).map(s => `${s.replace(/^(bmw|mercedes|audi|honda|nissan|porsche|proton)-/, '')} ${scores[s]}`).join(', '));
  }
  // page x page: mean similarity over the engine blocks both have, weighted by size
  console.log('\npage x page similarity over the engine blocks both pages have (size-weighted)');
  const M = {};
  for (const a of slugs) { M[a] = {}; for (const b of slugs) {
    let w = 0, s = 0;
    for (const n of names) if (engine.test(n) && P[a].out[n] && P[b].out[n]) { const l = P[a].out[n].length + P[b].out[n].length; w += l; s += l*(a === b ? 1 : sim(P[a].out[n], P[b].out[n])); }
    M[a][b] = w ? s/w : 0;
  } }
  const short = s => s.replace(/^(bmw|mercedes|audi|honda|nissan|porsche|proton)-/, '').slice(0, 6);
  console.log('        ' + slugs.map(s => short(s).padStart(6)).join(' '));
  for (const a of slugs) console.log(short(a).padEnd(7) + ' ' + slugs.map(b => (M[a][b]*100).toFixed(0).padStart(6)).join(' '));
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ report, matrix: M }, null, 1));
}
