// debug.js - window.__dbg and window.__ev, for DevTools and the probes in tools/ (docs/DRIVE-MODULES.md). Uses: three.
//   __dbg.state, __dbg.level('tanker', '95') ...  any top-level name of any module, read live (main.js hands every
//                                                  module's namespace to expose(); modules export all they declare)
//   __dbg.wet = 0.5                                a let, through its module's setter (setWet) - imports are read-only
//   __dbg.where('state')                           which module declares a name: 'state'
//   __dbg.modules                                  every module's namespace, by path
//   __ev("setGfx('fps', 30)")                      code run as if in the old single script's scope (a with over __dbg)
// Nothing here runs per frame: the proxy is made once and only does work when something reads through it.
import * as THREE from 'three';

export function expose(modules, scopeEval) {
  const owner = new Map(); // name -> module path (the first that exports it: re-exports through roads/index.js are the same binding)
  for (const [path, ns] of Object.entries(modules)) for (const k of Reflect.ownKeys(ns)) if (typeof k === 'string' && !owner.has(k)) owner.set(k, path);
  const extra = { THREE, modules, where: name => owner.get(name) ?? null };
  const read = k => {
    if (typeof k !== 'string') return undefined;
    if (k in extra) return extra[k];
    if (owner.has(k)) return modules[owner.get(k)][k];
    if (scopeEval) try { return scopeEval(k); } catch { /* not in the inline rest either */ }
    return undefined;
  };
  const dbg = new Proxy(Object.create(null), {
    get: (_, k) => read(k),
    set: (_, k, v) => {
      const s = 'set' + k[0].toUpperCase() + k.slice(1), p = owner.get(s);
      if (p && typeof modules[p][s] === 'function') { modules[p][s](v); return true; }
      throw new TypeError(owner.has(k) ? `__dbg.${k} is read-only: ${owner.get(k)} has no ${s}() for it` : `__dbg.${k}: no module declares it`);
    },
    has: (_, k) => typeof k === 'string' && (owner.has(k) || k in extra),
    ownKeys: () => [...owner.keys(), ...Object.keys(extra)],
    getOwnPropertyDescriptor: (_, k) => (owner.has(k) || k in extra) ? { enumerable: true, configurable: true, value: read(k) } : undefined,
  });
  window.__dbg = dbg;
  // (sloppy-mode Function, so `with` works: names resolve through __dbg first, then globals)
  window.__ev = js => new Function('__dbg', '__js', 'with (__dbg) return eval(__js)')(dbg, js);
  return dbg;
}
