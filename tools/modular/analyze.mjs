// tools/modular/analyze.mjs - the scope analysis split.mjs and check.mjs share: parses a module's source (rolldown's
// oxc parser, already in node_modules through vite - no new dependency) and lists its top-level statements, each with
// the names it declares, the top-level names it reads or writes (shadowed locals left out) and whether each reference
// runs while the module evaluates (eager: top-level code, an IIFE, a callback forEach / map / ... calls on the spot) or
// only later (lazy: a function body, an event handler, a .then)
import { parseAst } from 'rolldown/parseAst';

export const parse = src => parseAst(src, { sourceType: 'module' });

// callbacks that run inside the call (their references are eager when the call is)
const EAGER_CALLS = new Set(['forEach', 'map', 'filter', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex', 'reduce', 'reduceRight',
  'flatMap', 'sort', 'toSorted', 'from', 'traverse', 'traverseVisible', 'replace', 'replaceAll', 'fromEntries', 'assign', 'call', 'apply', 'keys']);
const isFn = n => n && (n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression');

// the names a binding pattern declares
export function patternNames(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') for (const q of p.properties) patternNames(q.type === 'RestElement' ? q.argument : q.value, out);
  else if (p.type === 'ArrayPattern') for (const e of p.elements) patternNames(e, out);
  else if (p.type === 'RestElement') patternNames(p.argument, out);
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out);
  return out;
}

// what a top-level statement declares: [{ name, kind }] (kind: const / let / var / function / class / import)
export function declared(s) {
  const d = s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s;
  if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') return [{ name: d.id.name, kind: d.type === 'FunctionDeclaration' ? 'function' : 'class' }];
  if (d.type === 'VariableDeclaration') return d.declarations.flatMap(x => patternNames(x.id).map(name => ({ name, kind: d.kind })));
  if (d.type === 'ImportDeclaration') return d.specifiers.map(x => ({ name: x.local.name, kind: 'import' }));
  return [];
}

// declarations directly in a block / program body (let, const, class, function - block scoped in a module)
function blockDecls(body, into) {
  for (const s of body) {
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') for (const x of s.declarations) patternNames(x.id, into);
    else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) into.push(s.id.name);
  }
}
// var declarations anywhere in a function body (not in nested functions)
function varDecls(node, into) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const n of node) varDecls(n, into); return; }
  if (node.type === 'VariableDeclaration' && node.kind === 'var') for (const x of node.declarations) patternNames(x.id, into);
  if (isFn(node) || node.type === 'FunctionDeclaration') return;
  for (const k in node) if (k !== 'type' && node[k] && typeof node[k] === 'object') varDecls(node[k], into);
}

// every reference to a name in `tops` inside node: [{ name, start, end, eager, write, read, node }]
export function references(node, tops) {
  const out = [];
  const scopes = []; // arrays of names (each a Set)
  const shadowed = name => scopes.some(s => s.has(name));
  const ref = (id, eager, write, read = true) => { if (tops.has(id.name) && !shadowed(id.name)) out.push({ name: id.name, start: id.start, end: id.end, eager, write, read }); };
  const withScope = (names, f) => { scopes.push(new Set(names)); try { f(); } finally { scopes.pop(); } };

  // a pattern being bound (declaration): only its defaults / computed keys are expressions
  const bindPattern = (p, eager) => {
    if (!p) return;
    if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.type === 'RestElement') bindPattern(q.argument, eager); else { if (q.computed) visit(q.key, eager); bindPattern(q.value, eager); } }
    else if (p.type === 'ArrayPattern') for (const e of p.elements) bindPattern(e, eager);
    else if (p.type === 'RestElement') bindPattern(p.argument, eager);
    else if (p.type === 'AssignmentPattern') { bindPattern(p.left, eager); visit(p.right, eager); }
  };
  // a pattern being assigned to (no declaration): its identifiers are writes
  const assignPattern = (p, eager, alsoRead) => {
    if (!p) return;
    if (p.type === 'Identifier') ref(p, eager, true, alsoRead);
    else if (p.type === 'MemberExpression') visit(p, eager);
    else if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.type === 'RestElement') assignPattern(q.argument, eager); else { if (q.computed) visit(q.key, eager); assignPattern(q.value, eager); } }
    else if (p.type === 'ArrayPattern') for (const e of p.elements) assignPattern(e, eager);
    else if (p.type === 'RestElement') assignPattern(p.argument, eager);
    else if (p.type === 'AssignmentPattern') { assignPattern(p.left, eager); visit(p.right, eager); }
  };
  const fnScope = (fn, eager) => {
    const names = [];
    if (fn.type !== 'ArrowFunctionExpression' && fn.id && fn.type === 'FunctionExpression') names.push(fn.id.name);
    for (const p of fn.params) patternNames(p, names);
    if (fn.body.type === 'BlockStatement') { varDecls(fn.body.body, names); blockDecls(fn.body.body, names); }
    withScope(names, () => {
      for (const p of fn.params) bindPattern(p, eager);
      if (fn.body.type === 'BlockStatement') for (const s of fn.body.body) visit(s, eager); else visit(fn.body, eager);
    });
  };

  function visit(n, eager) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { for (const x of n) visit(x, eager); return; }
    switch (n.type) {
      case 'Identifier': ref(n, eager, false); return;
      case 'FunctionDeclaration': fnScope(n, false); return;
      case 'FunctionExpression': case 'ArrowFunctionExpression': fnScope(n, false); return;
      case 'ClassDeclaration': case 'ClassExpression': withScope(n.id ? [n.id.name] : [], () => { visit(n.superClass, eager); for (const m of n.body.body) { if (m.computed) visit(m.key, eager); if (m.value) isFn(m.value) ? fnScope(m.value, false) : visit(m.value, false); } }); return;
      case 'CallExpression': case 'NewExpression': {
        const c = n.callee;
        if (isFn(c)) { fnScope(c, eager); visit(n.arguments, eager); return; } // an IIFE runs now
        visit(c, eager);
        const name = c.type === 'MemberExpression' && !c.computed ? c.property.name : c.type === 'Identifier' ? c.name : null;
        for (const a of n.arguments) isFn(a) ? fnScope(a, eager && EAGER_CALLS.has(name)) : visit(a, eager);
        return;
      }
      case 'MemberExpression': visit(n.object, eager); if (n.computed) visit(n.property, eager); return;
      case 'Property': if (n.computed) visit(n.key, eager); visit(n.value, eager); return;
      case 'PropertyDefinition': case 'MethodDefinition': if (n.computed) visit(n.key, eager); visit(n.value, false); return;
      case 'LabeledStatement': visit(n.body, eager); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'MetaProperty': return;
      case 'VariableDeclaration': for (const d of n.declarations) { bindPattern(d.id, eager); visit(d.init, eager); } return;
      case 'AssignmentExpression': assignPattern(n.left, eager, n.operator !== '='); visit(n.right, eager); return;
      case 'UpdateExpression': if (n.argument.type === 'Identifier') ref(n.argument, eager, true); else visit(n.argument, eager); return;
      case 'BlockStatement': case 'StaticBlock': { const names = []; blockDecls(n.body, names); withScope(names, () => visit(n.body, eager)); return; }
      case 'ForStatement': { const names = []; if (n.init?.type === 'VariableDeclaration' && n.init.kind !== 'var') for (const d of n.init.declarations) patternNames(d.id, names);
        withScope(names, () => { visit(n.init, eager); visit(n.test, eager); visit(n.update, eager); visit(n.body, eager); }); return; }
      case 'ForInStatement': case 'ForOfStatement': { const names = []; if (n.left.type === 'VariableDeclaration') for (const d of n.left.declarations) patternNames(d.id, names);
        visit(n.right, eager);
        withScope(names, () => { if (n.left.type === 'VariableDeclaration') bindPattern(n.left.declarations[0].id, eager); else assignPattern(n.left, eager); visit(n.body, eager); }); return; }
      case 'CatchClause': { const names = patternNames(n.param); withScope(names, () => { bindPattern(n.param, eager); visit(n.body, eager); }); return; }
      case 'SwitchStatement': { visit(n.discriminant, eager); const names = []; for (const c of n.cases) blockDecls(c.consequent, names); withScope(names, () => visit(n.cases, eager)); return; }
      case 'ImportDeclaration': case 'ExportAllDeclaration': return;
      case 'ExportNamedDeclaration': if (n.declaration) visit(n.declaration, eager); else if (!n.source) for (const s of n.specifiers) ref(s.local, eager, false); return;
      case 'ExportDefaultDeclaration': visit(n.declaration, eager); return;
      case 'TemplateElement': case 'Literal': return;
    }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end' && n[k] && typeof n[k] === 'object') visit(n[k], eager);
  }
  visit(node, true);
  return out;
}

// is evaluating this statement free of side effects (so it can move without changing what runs, or in what order)?
// Declarations of functions and of values built from literals, names, functions and calls known not to touch anything
// outside what they return are; anything that constructs a three.js object with an id (its draw order), calls something
// unknown, assigns outside itself or loops isn't. pure: extra function names known to be side-effect free (the manifest's)
const PURE_NEW = new Set(['Vector2', 'Vector3', 'Vector4', 'Matrix3', 'Matrix4', 'Quaternion', 'Euler', 'Color', 'Box3', 'Sphere', 'Plane', 'Map', 'Set', 'WeakMap', 'RegExp',
  'CatmullRomCurve3', 'ImprovedNoise', 'Float32Array', 'Uint16Array', 'Uint8Array', 'Int32Array', 'Path2D', 'URLSearchParams']);
const PURE_FN = new Set(['Math', 'Number', 'Object.freeze', 'Object.keys', 'Object.values', 'Object.entries', 'Object.fromEntries', 'Object.assign', 'Array.from', 'Array.isArray', 'JSON.stringify', 'JSON.parse', 'String', 'Number', 'Boolean', 'parseInt', 'parseFloat', 'isFinite']);
const PURE_METHODS = new Set(['map', 'flatMap', 'filter', 'some', 'every', 'find', 'findIndex', 'findLast', 'at', 'slice', 'concat', 'join', 'includes', 'indexOf', 'reduce', 'toReversed', 'toSorted',
  'toArray', 'clone', 'getTangentAt', 'getSpacedPoints', 'getPointAt', 'getLength', 'split', 'replace', 'startsWith', 'endsWith', 'trim', 'toFixed', 'padStart', 'keys', 'values', 'entries', 'get', 'has',
  'distanceTo', 'length', 'exec', 'test']);
// methods that change what they're called on: fine on an object made right there (new X(), a.clone())
const FRESH_MUTATORS = new Set(['normalize', 'lerp', 'set', 'setScalar', 'multiplyScalar', 'add', 'sub', 'applyAxisAngle', 'fill', 'setHex', 'translate', 'rotateX', 'rotateY', 'rotateZ', 'scale']);
const fresh = e => e.type === 'NewExpression' || e.type === 'ArrayExpression' || (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && (e.callee.property.name === 'clone' || FRESH_MUTATORS.has(e.callee.property.name) && fresh(e.callee.object)));
export function pureExpr(e, pure = new Set(), locals = new Set()) {
  const P = x => pureExpr(x, pure, locals);
  if (!e) return true;
  switch (e.type) {
    case 'Literal': case 'Identifier': case 'FunctionExpression': case 'ArrowFunctionExpression': case 'ThisExpression': return true;
    case 'TemplateLiteral': return e.expressions.every(P);
    case 'ArrayExpression': return e.elements.every(x => !x || (x.type === 'SpreadElement' ? P(x.argument) : P(x)));
    case 'ObjectExpression': return e.properties.every(p => p.type === 'SpreadElement' ? P(p.argument) : (!p.computed || P(p.key)) && P(p.value));
    case 'UnaryExpression': return e.operator !== 'delete' && P(e.argument);
    case 'BinaryExpression': case 'LogicalExpression': return P(e.left) && P(e.right);
    case 'ConditionalExpression': return P(e.test) && P(e.consequent) && P(e.alternate);
    case 'MemberExpression': return P(e.object) && (!e.computed || P(e.property));
    case 'ChainExpression': case 'ParenthesizedExpression': return P(e.expression);
    case 'SequenceExpression': return e.expressions.every(P);
    case 'AssignmentExpression': return e.left.type === 'Identifier' && locals.has(e.left.name) && P(e.right); // (a callback's own variable)
    case 'UpdateExpression': return e.argument.type === 'Identifier' && locals.has(e.argument.name);
    case 'NewExpression': { const c = e.callee, n = c.type === 'MemberExpression' ? c.property.name : c.name; return PURE_NEW.has(n) && e.arguments.every(P); }
    case 'CallExpression': {
      const c = e.callee, args = e.arguments.every(a => a.type === 'SpreadElement' ? P(a.argument) : /Function/.test(a.type) ? pureFn(a, pure) : P(a));
      if (/Function/.test(c.type)) return pureFn(c, pure) && args; // an IIFE
      if (c.type === 'Identifier') return (pure.has(c.name) || PURE_FN.has(c.name)) && args;
      if (c.type === 'MemberExpression' && !c.computed) {
        const obj = c.object.type === 'Identifier' ? c.object.name : null;
        if (obj && (PURE_FN.has(obj) || PURE_FN.has(obj + '.' + c.property.name) || pure.has(obj + '.' + c.property.name))) return args;
        if (c.object.type === 'MemberExpression' && c.object.object.name === 'THREE' && c.object.property.name === 'MathUtils') return args; // (THREE.MathUtils.clamp ...)
        return (PURE_METHODS.has(c.property.name) || (FRESH_MUTATORS.has(c.property.name) && fresh(c.object))) && P(c.object) && args;
      }
      return false;
    }
  }
  return false;
}
// a callback or IIFE run on the spot: pure if its body only declares, computes and returns (its own variables aside)
export function pureFn(fn, pure = new Set()) {
  const locals = new Set();
  for (const p of fn.params) for (const n of patternNames(p)) locals.add(n);
  if (fn.body.type !== 'BlockStatement') return pureExpr(fn.body, pure, locals);
  const ok = s => {
    if (!s) return true;
    switch (s.type) {
      case 'VariableDeclaration': for (const d of s.declarations) patternNames(d.id).forEach(n => locals.add(n)); return s.declarations.every(d => pureExpr(d.init, pure, locals));
      case 'ReturnStatement': return pureExpr(s.argument, pure, locals);
      case 'ExpressionStatement': return pureExpr(s.expression, pure, locals);
      case 'IfStatement': return pureExpr(s.test, pure, locals) && ok(s.consequent) && ok(s.alternate);
      case 'BlockStatement': return s.body.every(ok);
      case 'ForStatement': return ok(s.init?.type === 'VariableDeclaration' ? s.init : null) && (s.init?.type === 'VariableDeclaration' || pureExpr(s.init, pure, locals)) && pureExpr(s.test, pure, locals) && pureExpr(s.update, pure, locals) && ok(s.body);
      case 'ForOfStatement': case 'ForInStatement': if (s.left.type === 'VariableDeclaration') for (const d of s.left.declarations) patternNames(d.id).forEach(n => locals.add(n)); return pureExpr(s.right, pure, locals) && ok(s.body);
      case 'EmptyStatement': case 'BreakStatement': case 'ContinueStatement': return true;
    }
    return false;
  };
  return fn.body.body.every(ok);
}
export function pureStatement(s, pure = new Set()) {
  const d = s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s;
  if (d.type === 'FunctionDeclaration' || d.type === 'ImportDeclaration' || d.type === 'EmptyStatement') return true;
  if (d.type === 'VariableDeclaration') return d.declarations.every(x => pureExpr(x.init, pure));
  return false;
}

// the line of an offset
export const lineOf = (src, at) => { let n = 1; for (let i = src.indexOf('\n'); i !== -1 && i < at; i = src.indexOf('\n', i + 1)) n++; return n; };
export function lineIndex(src) { const starts = [0]; for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1); return at => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= at) lo = m; else hi = m - 1; } return lo + 1; }; }
