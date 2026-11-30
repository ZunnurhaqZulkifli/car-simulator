// node tools/modular/check.mjs [public/drive.html] [--graph] [--dbg] - the module checker for drive.html's ES modules
// (docs/DRIVE-MODULES.md). From the page's <script type="module"> (src or inline) it follows every relative import and
// reports, exiting 1 on any problem:
//   - an import of a name its module doesn't export (the page would fail to load: "does not provide an export named")
//   - a write to an imported binding (imports are read-only: it would throw "Assignment to constant variable" when run)
//   - a name bound twice at a module's top (an import and a declaration: "Identifier has already been declared")
//   - an import cycle
//   - a TDZ hazard: code run while a module evaluates (top level, or a function it calls then) reading a binding of a
//     module that hasn't evaluated yet ("Cannot access 'x' before initialization")
//   - a top-level await whose later modules don't wait for it (they'd run before it resumes, out of the old order)
// Then the evaluation order with each module's lines, imports and importers. --graph prints the import graph as DOT;
// --dbg checks every __dbg.<name> the probes in tools/ use against the modules' exports (what window.__dbg can show).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, declared, references, lineIndex } from './analyze.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function loadGraph(page) {
  const html = fs.readFileSync(page, 'utf8'), pub = path.dirname(page);
  const mods = new Map(); // abs path -> module
  const entries = [];
  const resolve = (from, spec) => {
    if (!/^(\.{1,2}\/|\/)/.test(spec)) return null; // a bare specifier ('three'): the importmap's, outside the check
    const clean = spec.replace(/[?#].*$/, '');
    return clean.startsWith('/') ? path.join(pub, clean) : path.resolve(path.dirname(from), clean);
  };
  const load = (file, src) => {
    if (mods.has(file)) return mods.get(file);
    src ??= fs.readFileSync(file, 'utf8');
    const m = { file, rel: path.relative(pub, file), src, lines: src.split('\n').length, imports: [], exports: new Map(), star: [], decl: new Map(), tla: false };
    mods.set(file, m);
    const big = src.length > 400000 && /^\s*(\/\/[^\n]*\n)*\s*export default/.test(src); // a data module (karak.js): its default export only
    if (big) { m.exports.set('default', 'default'); m.data = true; return m; }
    m.ast = parse(src);
    for (const s of m.ast.body) {
      if (s.type === 'ImportDeclaration') {
        const to = resolve(file, s.source.value);
        m.imports.push({ to, spec: s.source.value, at: s.start, names: s.specifiers.map(x => ({ local: x.local.name, imported: x.type === 'ImportDefaultSpecifier' ? 'default' : x.type === 'ImportNamespaceSpecifier' ? '*' : x.imported.name ?? x.imported.value })) });
        continue;
      }
      if (s.type === 'ExportAllDeclaration') { const to = resolve(file, s.source.value); m.imports.push({ to, spec: s.source.value, at: s.start, names: [] }); m.star.push(to); continue; }
      if (s.type === 'ExportNamedDeclaration') {
        if (s.source) { const to = resolve(file, s.source.value); m.imports.push({ to, spec: s.source.value, at: s.start, names: [], reexport: s.specifiers.map(x => [x.local.name ?? x.local.value, x.exported.name ?? x.exported.value]) }); for (const x of s.specifiers) m.exports.set(x.exported.name ?? x.exported.value, { from: to, name: x.local.name ?? x.local.value }); continue; }
        if (s.declaration) for (const d of declared(s.declaration)) m.exports.set(d.name, d.name);
        for (const x of s.specifiers) m.exports.set(x.exported.name ?? x.exported.value, x.local.name);
      }
      if (s.type === 'ExportDefaultDeclaration') m.exports.set('default', 'default');
      for (const d of declared(s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s)) m.decl.set(d.name, { kind: d.kind, stmt: s });
    }
    m.tla = hasTopAwait(m.ast);
    for (const i of m.imports) if (i.to) load(i.to);
    return m;
  };
  for (const tag of html.matchAll(/<script type="module"( src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
    if (tag[2]) entries.push(load(tag[2].startsWith('/') ? path.join(pub, tag[2]) : path.resolve(pub, tag[2].replace(/[?#].*$/, ''))));
    else entries.push(load(page + '#inline', tag[3]));
  }
  return { mods, entries, page };
}

function hasTopAwait(ast) {
  let found = false;
  const walk = n => {
    if (found || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (/Function/.test(n.type) || n.type === 'ClassBody') return;
    if (n.type === 'AwaitExpression' || (n.type === 'ForOfStatement' && n.await)) { found = true; return; }
    for (const k in n) if (k !== 'type' && n[k] && typeof n[k] === 'object') walk(n[k]);
  };
  walk(ast.body);
  return found;
}

// does module m export `name` (directly, re-exported, or through export *)?
function exportsName(mods, m, name, seen = new Set()) {
  if (!m || seen.has(m)) return false;
  seen.add(m);
  if (m.exports.has(name)) return true;
  return name !== 'default' && m.star.some(f => exportsName(mods, mods.get(f), name, seen));
}

export function check(page, opts = {}) {
  const g = loadGraph(page), { mods } = g, problems = [];
  // evaluation order: depth first from the entries, each module after the ones it imports (in their source order)
  const order = [], state = new Map(), stack = [], cycles = [];
  const visit = m => {
    if (state.get(m) === 2) return;
    if (state.get(m) === 1) { cycles.push([...stack.slice(stack.indexOf(m)), m].map(x => x.rel)); return; }
    state.set(m, 1); stack.push(m);
    for (const i of [...m.imports].sort((a, b) => a.at - b.at)) if (i.to && mods.has(i.to)) visit(mods.get(i.to));
    stack.pop(); state.set(m, 2); order.push(m);
  };
  for (const e of g.entries) visit(e);
  for (const c of cycles) problems.push(`import cycle: ${c.join(' -> ')}`);
  const pos = new Map(order.map((m, k) => [m, k]));

  for (const m of order) {
    if (m.data) continue;
    // imports: the name exists there; the file exists
    const imported = new Map(); // local name -> { from module, name }
    for (const i of m.imports) {
      if (!i.to) continue;
      const t = mods.get(i.to);
      if (!fs.existsSync(i.to.replace(/#inline$/, ''))) { problems.push(`${m.rel}: imports ${i.spec}, which doesn't exist`); continue; }
      for (const n of i.names) {
        if (n.imported !== '*' && !exportsName(mods, t, n.imported)) problems.push(`${m.rel}: imports { ${n.imported} } from ${i.spec}, which doesn't export it`);
        imported.set(n.local, { from: t, name: n.imported });
      }
      for (const [local] of i.reexport ?? []) if (!exportsName(mods, t, local)) problems.push(`${m.rel}: re-exports { ${local} } from ${i.spec}, which doesn't export it`);
    }
    m.imported = imported;
    // a name bound twice at the top (an import and a declaration, or two imports): a SyntaxError before anything runs
    const seen = new Set();
    for (const n of [...m.imports.flatMap(i => i.names.map(x => x.local)), ...m.decl.keys()]) { if (seen.has(n)) problems.push(`${m.rel}: '${n}' is declared twice at the top (SyntaxError: Identifier '${n}' has already been declared)`); seen.add(n); }
    // writes to imported bindings, and eager reads of bindings from modules that evaluate after this one
    const names = new Set(imported.keys()), local = new Set(m.decl.keys());
    const fnRefs = new Map(); // a local function's references to imports and to other local functions (for eager calls)
    for (const [name, d] of m.decl) if (d.kind === 'function' || (d.kind === 'const' && /^(Arrow)?FunctionExpression$/.test(d.stmt.declarations?.find(x => x.id.name === name)?.init?.type))) {
      fnRefs.set(name, references(d.stmt, new Set([...names, ...local])).map(r => r.name));
    }
    const L = lineIndex(m.src);
    for (const s of m.ast.body) {
      if (s.type === 'ImportDeclaration') continue;
      for (const r of references(s, new Set([...names, ...local]))) {
        if (r.write && names.has(r.name)) problems.push(`${m.rel}:${L(r.start)}: assigns imported '${r.name}' (imports are read-only: the module that declares it must set it)`);
        if (!r.eager) continue;
        // what runs now: this name, and if it's a local function, everything it reaches
        const seen = new Set(), todo = [r.name];
        while (todo.length) {
          const n = todo.pop();
          if (seen.has(n)) continue;
          seen.add(n);
          const imp = imported.get(n);
          if (imp && imp.from && !imp.from.data && pos.get(imp.from) >= pos.get(m)) problems.push(`${m.rel}:${L(r.start)}: TDZ hazard - runs '${n}' from ${imp.from.rel}, which evaluates after this module`);
          for (const k of fnRefs.get(n) ?? []) todo.push(k);
        }
      }
    }
  }
  // a top-level await: every module evaluated after it must wait for it (import it, directly or not), as the one
  // script used to stop there
  const deps = m => { const out = new Set(), todo = [m]; while (todo.length) { const x = todo.pop(); for (const i of x.imports) { const t = mods.get(i.to); if (t && !out.has(t)) { out.add(t); todo.push(t); } } } return out; };
  for (const a of order.filter(m => m.tla)) for (const m of order.slice(pos.get(a) + 1)) if (!m.data && !deps(m).has(a) && !g.entries.includes(m)) problems.push(`${m.rel}: evaluates after ${a.rel}'s top-level await without importing it - it would run before that await resumes`);
  return { ...g, order, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), page = path.resolve(args.find(a => !a.startsWith('--')) ?? path.join(ROOT, 'public/drive.html'));
  const r = check(page);
  const users = new Map(r.order.map(m => [m, []]));
  for (const m of r.order) for (const i of m.imports) if (users.has(r.mods.get(i.to))) users.get(r.mods.get(i.to)).push(m);
  if (args.includes('--graph')) {
    console.log('digraph drive {\n  rankdir=LR; node [shape=box, fontname="Helvetica"];');
    for (const m of r.order) for (const i of m.imports) if (r.mods.get(i.to)) console.log(`  "${m.rel}" -> "${r.mods.get(i.to).rel}";`);
    console.log('}');
    process.exit(r.problems.length ? 1 : 0);
  }
  console.log('evaluation order (lines, imports from / imported by):');
  r.order.forEach((m, k) => console.log(`${String(k + 1).padStart(3)}. ${m.rel.padEnd(34)} ${String(m.lines).padStart(5)}  ${m.imports.filter(i => r.mods.get(i.to)).length} / ${users.get(m).length}${m.tla ? '  (top-level await)' : ''}`));
  if (args.includes('--dbg')) { // the names the probes read off window.__dbg
    const names = new Set();
    const scan = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) scan(p); else if (/\.(mjs|js)$/.test(f.name)) for (const x of fs.readFileSync(p, 'utf8').matchAll(/__dbg\.([A-Za-z_$][\w$]*)/g)) names.add(x[1]); } };
    scan(path.join(ROOT, 'tools'));
    const all = new Set(['THREE', 'eval', 'modules', 'where']); for (const m of r.order) for (const k of m.exports.keys()) all.add(k);
    const missing = [...names].filter(n => !all.has(n)).sort();
    console.log(`__dbg names used in tools/: ${names.size}, not exported by any module: ${missing.length ? missing.join(' ') : 'none'}`);
  }
  console.log(r.problems.length ? `\n${r.problems.length} PROBLEM(S):\n` + r.problems.map(p => '  ' + p).join('\n') : '\nno problems: no cycles, no TDZ hazards, every import resolves, no imported binding assigned');
  process.exit(r.problems.length ? 1 : 0);
}
