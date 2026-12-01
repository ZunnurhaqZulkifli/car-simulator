// node tools/modular/split.mjs [--upto <n|module>] [--out <public dir>] [--dry] [--force] - splits drive.html into ES modules from
// tools/modular/manifest.mjs, reproducibly: the original page (the manifest's SOURCE: a commit and a path, read with
// git show), the manifest's single-line PATCHES applied (setters, and the few lines that change), then every top-level
// statement - with its comments - moved verbatim into the module the manifest gives it, in the original order. Each
// module gets a header (its `about`, the modules it needs), the imports its code uses (worked out from its real
// references) and `export` on every declaration (so window.__dbg sees every name). The CARS object becomes a file per
// car. Statements the manifest doesn't place (--upto: only its first n modules) stay inline in drive.html, importing
// what they use - the slices of the split.
// Refuses (exit 1), before writing anything, when a module would:
//   - assign a binding another module declares (imports are read-only: the declaring module needs a setter)
//   - need a name still inline (an extracted module can't import from the page)
//   - import in a cycle
//   - run statements with side effects in a different order than the one script did (the order check: unless the
//     manifest lists the statement in REORDER with why that's harmless)
// then runs check.mjs's checks on what it wrote.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse, declared, references, pureStatement, lineIndex } from './analyze.mjs';
import { check } from './check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const OUT = path.resolve(opt('--out') ?? path.join(REPO, 'public')), DRY = args.includes('--dry');
const M = await import(pathToFileURL(path.resolve(opt('--manifest') ?? path.join(HERE, 'manifest.mjs'))).href);
const upto = opt('--upto'), MODS = !upto ? M.MODULES : M.MODULES.slice(0, /^\d+$/.test(upto) ? +upto : M.MODULES.findIndex(m => m.file === upto) + 1 || (() => { throw new Error(`--upto ${upto}: no such module`); })());
const DIR = M.DIR ?? 'js/drive'; // the modules' folder, under public/

// the original page, patched
let html = execSync(`git show ${M.SOURCE.commit}:${M.SOURCE.file}`, { cwd: REPO, maxBuffer: 64 << 20 }).toString();
{
  const lines = html.split('\n');
  for (const [line, from, to] of M.PATCHES ?? []) {
    const l = lines[line - 1], n = l.split(from).length - 1;
    if (n !== 1) throw new Error(`patch at line ${line}: '${from}' found ${n} times there`);
    if (to.includes('\n')) throw new Error(`patch at line ${line}: one line only (the manifest's line numbers must hold)`);
    lines[line - 1] = l.replace(from, () => to);
  }
  html = lines.join('\n');
}
const OPEN = '<script type="module">', open = html.indexOf(OPEN) + OPEN.length, close = html.lastIndexOf('</script>');
const head = html.slice(0, open - OPEN.length), src = html.slice(open, close), tail = html.slice(close + '</script>'.length);
const base = head.split('\n').length - 1; // the script's first line is the page's line base + 1
const L = lineIndex(src), lineAt = at => L(at) + base;
const ast = parse(src);

// statements, each with its chunk: its leading comments (and blank lines) and a trailing comment on its last line
const S = ast.body.map((node, i) => ({ i, node, line: lineAt(node.start), endLine: lineAt(node.end), decl: declared(node), pure: pureStatement(node, new Set(M.PURE ?? [])) }));
for (let k = 0, from = 0; k < S.length; k++) {
  const s = S[k], next = S[k + 1];
  let end = s.node.end;
  const rest = src.slice(end, src.indexOf('\n', end) === -1 ? src.length : src.indexOf('\n', end) + 1);
  if (!next || lineAt(next.node.start) > s.endLine) end += rest.length; // (its line's tail - a comment - is its)
  s.from = from; s.to = end; from = end;
}
const tops = new Set(S.flatMap(s => s.decl.map(d => d.name)));
for (const s of S) s.refs = s.node.type === 'ImportDeclaration' ? [] : references(s.node, tops);
const owner = new Map(); // name -> statement
for (const s of S) for (const d of s.decl) owner.set(d.name, s);
const imports = S.filter(s => s.node.type === 'ImportDeclaration');
const byLine = new Map(); for (const s of S) if (!byLine.has(s.line)) byLine.set(s.line, []), 0; for (const s of S) byLine.get(s.line).push(s);

// placing statements
const place = new Map(); // statement -> module
const select = (sel, mod) => {
  let hit = [];
  if (typeof sel === 'number') hit = byLine.get(sel) ?? [];
  else if (/^\d+-\d+$/.test(sel)) { const [a, b] = sel.split('-').map(Number); hit = S.filter(s => s.line >= a && s.line <= b); }
  else hit = owner.has(sel) ? [owner.get(sel)] : [];
  if (!hit.length) throw new Error(`${mod.file}: '${sel}' selects no statement`);
  for (const s of hit) {
    if (s.node.type === 'ImportDeclaration') continue;
    if (place.has(s)) throw new Error(`${mod.file}: line ${s.line} (${s.decl.map(d => d.name).join(',') || src.slice(s.node.start, s.node.start + 40)}) is already in ${place.get(s).file}`);
    place.set(s, mod);
  }
};
const mods = MODS.map((m, k) => ({ ...m, k, stmts: [] }));
for (const m of mods) for (const sel of m.take ?? []) select(sel, m);
const inline = { file: 'drive.html', k: mods.length, stmts: [], inline: true };
for (const s of S) if (s.node.type !== 'ImportDeclaration') (place.get(s) ?? inline).stmts.push(s), place.set(s, place.get(s) ?? inline);
for (const m of [...mods, inline]) m.stmts.sort((a, b) => a.i - b.i);
const all = inline.stmts.length ? [...mods, inline] : mods;
const modOf = name => place.get(owner.get(name));

// the CARS object: a file per car (the cars module's `cars` option)
const carFiles = [];
for (const m of mods.filter(m => m.cars)) {
  const { statement, extra = [] } = m.cars, st = byLine.get(statement)[0], obj = st.node.declarations[0].init;
  const intro = src.slice(st.from, st.node.start).replace(/^\n+/, ''); // (the comment over CARS: what a car's entry says)
  let prev = obj.start + 1;
  for (const p of obj.properties) {
    const key = p.key.name, page = p.value.properties.find(q => q.key.name === 'page').value.value;
    const lead = src.slice(prev, p.start).replace(/^[^\n]*\n/, '').replace(/^\n+/, ''); // its comments (the line after the last entry's comma on)
    const body = src.slice(p.value.start, p.value.end).replace(/\n  /g, '\n'); // (one level less indented)
    carFiles.push({ key, page, text: `${lead.replace(/^  /gm, '')}export default addCar('${key}', ${body});\n` });
    prev = p.end + 1;
  }
  for (const line of extra) { // CARS.e530 = { ...CARS.m550, ... }; // comment  ->  its own file, built on the M550d's
    const x = byLine.get(line)[0], e = x.node.expression, key = e.left.property.name, page = e.right.properties.find(q => q.key?.name === 'page').value.value;
    const base = e.right.properties.find(q => q.type === 'SpreadElement').argument.property.name, baseFile = carFiles.find(c => c.key === base).page;
    const text = src.slice(x.node.start, x.to).replace(`CARS.${key} = `, `export default addCar('${key}', `).replace(`...CARS.${base}`, `...${base}`).replace(/};(\s*\/\/[^\n]*)?\n?$/, (all, c) => `});${c ?? ''}\n`);
    carFiles.push({ key, page, text, needs: [base, baseFile] });
    place.set(x, m); // (handled here)
  }
  m.carIntro = intro;
  m.stmts = m.stmts.filter(s => s !== st && !extra.includes(s.line));
  m.carsDecl = st;
}

// what each module uses from the others, and what it writes
const problems = [];
for (const m of all) {
  m.uses = new Map(); // module -> Set(names)
  m.ext = new Set();
  for (const s of m.stmts) for (const r of s.refs) {
    const o = owner.get(r.name);
    if (o.node.type === 'ImportDeclaration') { m.ext.add(r.name); continue; }
    const t = place.get(o);
    if (t === m || (m.cars && o === m.carsDecl)) continue;
    if (r.write) problems.push(`${m.file}:${lineAt(r.start)} assigns '${r.name}', declared in ${t.file} (give ${t.file} a setter: PATCHES)`);
    if (t.inline && !m.inline) problems.push(`${m.file}:${lineAt(r.start)} needs '${r.name}' (line ${o.line}), still inline`);
    if (!m.uses.has(t)) m.uses.set(t, new Set());
    m.uses.get(t).add(r.name);
  }
  if (m.cars) m.uses.delete(m); // (its own CARS)
}
// a barrel (roads/index.js): modules outside its folder import its members' names through it
const barrelOf = file => mods.find(b => b.barrel && file !== b.file && path.dirname(file) === path.dirname(b.file) && path.dirname(b.file) !== '.');
// cycles, in the module graph as it'll be imported
const edges = m => { const out = new Set(); for (const t of m.uses.keys()) { const b = barrelOf(t.file); out.add(b && path.dirname(m.file) !== path.dirname(t.file) ? b : t); } if (m.barrel) for (const x of mods) if (barrelOf(x.file) === m) out.add(x); return out; };
{
  const st = new Map(), stack = [];
  const why = (a, b) => { const n = [...a.uses].filter(([t]) => t === b || barrelOf(t.file) === b).flatMap(([, s]) => [...s]); return n.length ? ` [${n.slice(0, 5).join(',')}${n.length > 5 ? ',..' : ''}]` : ''; };
  const dfs = m => { st.set(m, 1); stack.push(m); for (const t of edges(m)) { if (st.get(t) === 1) { const c = [...stack.slice(stack.indexOf(t)), t]; problems.push(`import cycle: ${c.map((x, k) => x.file + (c[k + 1] ? why(x, c[k + 1]) : '')).join(' -> ')}`); } else if (!st.has(t)) dfs(t); } stack.pop(); st.set(m, 2); };
  for (const m of all) if (!st.has(m)) dfs(m);
}
// the order check: the evaluation order (each module after what it imports, the entry importing all in manifest order)
const evalOrder = [];
{
  const seen = new Set(), visit = m => { if (seen.has(m)) return; seen.add(m); for (const t of [...edges(m)].sort((a, b) => a.k - b.k)) visit(t); evalOrder.push(m); };
  for (const m of all) visit(m);
}
// a module with a top-level await (the land's, in world/terrain.js): the one script stopped there, so everything after it
// ran after it resumed. A module evaluated later that doesn't import it (directly or not) would run while it waits - so
// each of those gets a plain import of it (waitsFor), in the order they ran before
const hasAwait = n => { let f = false; const w = x => { if (f || !x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(w); if (/Function/.test(x.type)) return; if (x.type === 'AwaitExpression') { f = true; return; } for (const k in x) if (k !== 'type') w(x[k]); }; w(n); return f; };
{
  const reach = m => { const out = new Set(), todo = [m]; while (todo.length) for (const t of edges(todo.pop())) if (!out.has(t)) out.add(t), todo.push(t); return out; };
  for (const a of evalOrder.filter(m => m.stmts.some(st => hasAwait(st.node)))) for (const m of evalOrder.slice(evalOrder.indexOf(a) + 1)) if (!m.inline && !reach(m).has(a)) (m.waitsFor ??= []).push(a);
}
const seq = evalOrder.flatMap(m => m.stmts), REORDER = new Map((M.REORDER ?? []).map(([line, why]) => [line, why]));
// the statements with side effects that no longer run in their old order: the fewest that moved (those off the longest
// run still in the old order), each needing a REORDER entry saying why that's harmless
const impure = seq.filter(s => !s.pure);
const moved = (() => {
  const idx = impure.map(s => s.i), tails = [], prev = new Array(idx.length), at = [];
  idx.forEach((v, k) => { let lo = 0, hi = tails.length; while (lo < hi) { const m = (lo + hi) >> 1; if (idx[tails[m]] < v) lo = m + 1; else hi = m; } prev[k] = lo ? tails[lo - 1] : -1; tails[lo] = k; });
  const keep = new Set(); for (let k = tails.at(-1); k !== undefined && k >= 0; k = prev[k]) keep.add(k);
  return impure.filter((_, k) => !keep.has(k));
})();
for (const s of moved) if (!REORDER.has(s.line)) {
  const k = impure.indexOf(s), before = impure[k - 1], after = impure[k + 1];
  problems.push(`order: line ${s.line} (${place.get(s).file}: ${s.decl.map(d => d.name).join(',') || src.slice(s.node.start, s.node.start + 50).replace(/\s+/g, ' ')}) now runs between lines ${before?.line ?? 'start'} and ${after?.line ?? 'end'} - add it to REORDER with why that's harmless, or move it`);
}
for (const [line] of REORDER) if (!S.some(s => s.line === line)) problems.push(`REORDER lists line ${line}: no statement starts there`);
const unused = [...REORDER.keys()].filter(line => !moved.some(s => s.line === line));

if (args.includes('--deps')) for (const m of all) console.log(`${m.file} <- ${[...m.uses].map(([t, n]) => `${t.file}[${[...n].slice(0, 6).join(',')}]`).join(' ')}`);
if (problems.length) { console.log(`${problems.length} problem(s), nothing written:\n` + [...new Set(problems)].map(p => '  ' + p).join('\n')); process.exit(1); }

// writing
const rel = (from, to) => { let r = path.relative(path.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
const extImport = (file, names) => imports.map(s => {
  const sp = s.node.specifiers.filter(x => names.has(x.local.name));
  if (!sp.length) return null;
  let from = s.node.source.value;
  if (from.startsWith('./')) from = rel(file, from.slice(2)); // (relative to the page: js/karak.js)
  const def = sp.find(x => x.type === 'ImportDefaultSpecifier'), ns = sp.find(x => x.type === 'ImportNamespaceSpecifier'), named = sp.filter(x => x.type === 'ImportSpecifier');
  return `import ${[def && def.local.name, ns && `* as ${ns.local.name}`, named.length && `{ ${named.map(x => x.local.name).join(', ')} }`].filter(Boolean).join(', ')} from '${from}';`;
}).filter(Boolean);
const exportAll = (s, text, at) => { // `export ` before each declaration in the chunk
  if (!s.decl.length) return text;
  const k = s.node.start - at;
  return text.slice(0, k) + 'export ' + text.slice(k);
};
const short = f => f.replace(/\.js$/, '').replace(/\/index$/, '');
// a statement that shared its line with one now in another module: its own line (a newline after it, no indent before it)
const chunk = (m, s, k) => {
  let text = exportAll(s, src.slice(s.from, s.to), s.from);
  if (S[s.i - 1] && lineAt(S[s.i - 1].node.end) === s.line && m.stmts[k - 1] !== S[s.i - 1]) text = text.replace(/^[ \t]+/, '');
  if (!text.endsWith('\n') && m.stmts[k + 1] !== S[s.i + 1]) text += '\n';
  return text;
};
const body = m => m.stmts.map((s, k) => chunk(m, s, k)).join('').replace(/^\n+/, '');
const files = new Map(); // path under public -> text
const modulePath = m => path.join(DIR, m.file);
for (const m of mods) {
  const file = path.join(DIR, m.file), lines = [];
  const needs = [...m.uses.keys()].map(t => barrelOf(t.file) && path.dirname(m.file) !== path.dirname(t.file) ? barrelOf(t.file) : t);
  // (the header names the layers it uses - a folder, or a top-level module; the imports below say exactly what. Within
  // its own folder, the files)
  const layer = t => path.dirname(t.file) === path.dirname(m.file) && path.dirname(m.file) !== '.' ? short(t.file) : short(t.file).split('/')[0];
  let deps = [...new Set([...needs.map(layer), ...[...m.ext].map(n => ({ THREE: 'three' }[n] ?? null)).filter(Boolean)])];
  const own = deps.filter(d => d.includes('/'));
  if (own.length > 5) deps = [`${own.length} files of ${path.dirname(m.file)}/`, ...deps.filter(d => !d.includes('/'))];
  lines.push(`// ${m.file} - ${m.about}${deps.length ? ` Uses: ${deps.join(', ')}.` : ''}`);
  if (m.note) lines.push(...m.note.split('\n').map(l => '// ' + l));
  for (const a of m.waitsFor ?? []) lines.push(`import '${rel(file, modulePath(a))}'; // (after its top-level await, as when drive.html was one script)`);
  lines.push(...extImport(file, m.ext));
  const grouped = new Map();
  for (const [t, names] of m.uses) { const b = barrelOf(t.file) && path.dirname(m.file) !== path.dirname(t.file) ? barrelOf(t.file) : t; if (!grouped.has(b)) grouped.set(b, new Set()); for (const n of names) grouped.get(b).add(n); }
  for (const [t, names] of [...grouped].sort((a, b) => a[0].k - b[0].k)) lines.push(`import { ${[...names].join(', ')} } from '${rel(file, path.join(DIR, t.file))}';`);
  if (m.barrel) for (const x of mods.filter(x => barrelOf(x.file) === m)) lines.push(`export * from '${rel(file, path.join(DIR, x.file))}';`);
  if (m.cars) {
    lines.push(`import { CARS } from './registry.js';`, ...carFiles.map(c => `import './${c.page}.js';`), `export { CARS };`);
    files.set(path.join(DIR, path.dirname(m.file), 'registry.js'), `// cars/registry.js - CARS, every drivable car by its key (?car=), and addCar(key, entry), which each car's file registers itself with.\n${m.carIntro}export const CARS = {};\nexport const addCar = (key, car) => (CARS[key] = car);\n`);
    for (const c of carFiles) files.set(path.join(DIR, path.dirname(m.file), c.page + '.js'), `// cars/${c.page}.js - the ${c.key} (?car=${c.key} or ?car=${c.page}): its model, how its parts are found, its chassis.\nimport { addCar } from './registry.js';\n${c.needs ? `import ${c.needs[0]} from './${c.needs[1]}.js';\n` : ''}${c.text}`);
  }
  lines.push('');
  files.set(file, lines.join('\n') + body(m));
}
// the page: the inline rest (importing what it uses), or main.js - either way every module imported as a namespace, in
// the manifest's order (the order they run), and handed to debug.js's expose() for window.__dbg
let page = head;
if (M.CSS) {
  const a = page.indexOf('<style>'), b = page.indexOf('</style>') + 8;
  files.set(M.CSS, `/* css/drive.css - drive.html's styles: the HUD, the menus, the maps, the telemetry */\n${page.slice(a + 7, b - 8).replace(/^\n/, '').replace(/^  /gm, '')}`);
  page = page.slice(0, a) + `<link rel="stylesheet" href="${M.CSS}">` + page.slice(b);
}
const top = mods.filter(m => !barrelOf(m.file)), nsName = m => (inline.stmts.length ? '__ns_' : '') + short(m.file).replace(/[^\w]+/g, '_'); // (inline: clear of the rest's own names)
const namespaces = from => [`import { expose } from '${rel(from, path.join(DIR, 'debug.js'))}';`, ...top.map(m => `import * as ${nsName(m)} from '${rel(from, modulePath(m))}';`)];
const exposeCall = scope => `expose({ ${top.map(m => `'${short(m.file)}': ${nsName(m)}`).join(', ')} }${scope ? ', k => eval(k)' : ''});`;
if (M.HEAD && !inline.stmts.length) page = page.replace('</head>', () => M.HEAD.replace(/^\n/, '') + '</head>'); // (the modules' import map, ?v=<mtime>)
if (M.BOOT) page = page.replace('</head>', () => M.BOOT.replace(/^\n/, '') + '</head>'); // (the boot-error overlay, before anything can fail)
const BOOT = '';
if (inline.stmts.length) {
  const used = new Map();
  for (const [t, names] of inline.uses) { const b = barrelOf(t.file) ?? t; if (!used.has(b)) used.set(b, new Set()); for (const n of names) used.get(b).add(n); }
  const imp = [...extImport('drive.html', inline.ext), ...(mods.length ? namespaces('drive.html') : []), ...[...used].map(([m, names]) => `import { ${[...names].join(', ')} } from './${modulePath(m)}';`)];
  const end = mods.length ? exposeCall(true) + ' // (window.__dbg once all has run: the modules\' names, and this inline rest\'s through eval)\nrequestAnimationFrame(() => requestAnimationFrame(() => window.__bootDone?.()));\n' : '';
  page += `${BOOT}<script type="module">\n${imp.join('\n')}\n${inline.stmts.map(s => src.slice(s.from, s.to)).join('').replace(/^\n+/, '')}${end}</script>${tail}`;
} else {
  const main = path.join(DIR, 'main.js');
  files.set(main, [`// main.js - drive.html's entry: every module, in the order they run (each after what it imports), then window.__dbg`,
    `// and the boot-error overlay switched off. A new module: import it here in its place and name it in expose()`,
    `// (docs/DRIVE-MODULES.md)`, ...namespaces(main), '', exposeCall(false),
    `requestAnimationFrame(() => requestAnimationFrame(() => window.__bootDone?.())); // (the overlay: on until two frames are drawn)`, ''].join('\n'));
  page += `${BOOT}<script type="module">import './${DIR}/main.js';</script>${tail}`; // (an import, not src=: the modules' import map versions it too)
}
files.set('drive.html', page);

console.log(`${mods.length} module(s) + ${carFiles.length} car files${inline.stmts.length ? `, ${inline.stmts.length} statements still inline` : ''}`);
for (const m of evalOrder) console.log(`  ${(m.inline ? 'drive.html (inline)' : m.file).padEnd(30)} ${String(m.stmts.length).padStart(4)} statements, lines ${m.stmts.length ? m.stmts[0].line + '..' + m.stmts.at(-1).endLine : '-'}`);
if (unused.length) console.log(`REORDER entries no longer needed: ${unused.join(', ')}`);
if (DRY) process.exit(0);
// the modules have been the source since the split (docs/DRIVE-MODULES.md): writing over the repo's would lose every edit
// made to them since. --out <scratch public dir> to see how the old page was cut; --force only to redo the split itself
if (OUT === path.join(REPO, 'public') && fs.existsSync(path.join(OUT, DIR, 'main.js')) && !args.includes('--force')) {
  console.log('public/js/drive/ is the source now - not written (--out <dir> to split elsewhere, --force to overwrite it)');
  process.exit(1);
}
// out with the old modules (a module dropped from the manifest mustn't linger) - not the hand-written ones (KEEP) - in
// with the new
const keep = new Set((M.KEEP ?? []).map(f => path.join(OUT, DIR, f)));
const sweep = d => { if (!fs.existsSync(d)) return; for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { sweep(p); if (!fs.readdirSync(p).length) fs.rmdirSync(p); } else if (!keep.has(p)) fs.rmSync(p); } };
sweep(path.join(OUT, DIR));
if (M.CSS && !files.has(M.CSS)) fs.rmSync(path.join(OUT, M.CSS), { force: true });
for (const [f, text] of files) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), text); }
const r = check(path.join(OUT, 'drive.html'));
console.log(r.problems.length ? `check.mjs: ${r.problems.length} problem(s)\n` + r.problems.map(p => '  ' + p).join('\n') : 'check.mjs: no problems');
process.exit(r.problems.length ? 1 : 0);
