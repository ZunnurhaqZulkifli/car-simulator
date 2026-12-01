// tools/modular/stage.mjs - for the probes that load drive.html headless: the page is drive.html plus its modules
// (js/drive/**), so a probe serving a staged copy serves those too, and a probe's text patch finds its anchor in whichever
// file has it (the loop's in js/drive/loop.js). window.__dbg is built in (js/drive/debug.js): no probe injects one.
//   const stage = staging({ page: process.env.PAGE, patches: [[anchor, replacement], ...] });
//   if (stage.owns(url)) body = await stage.body(url, liveBody?)   // drive.html or a module: staged or live, patched
//                                                                    (staged: /drive/modules.js too, its import map)
//   stage.missing()                                                 // the anchors no served file had (after load)
import fs from 'node:fs';
import path from 'node:path';

// what /drive/modules.js (DriveController) answers, for a staged copy: the import map giving every module its ?v=<mtime>
export function modulesJs(publicDir) {
  const imports = {}, dir = path.join(publicDir, 'js/drive');
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.js')) { const u = '/js/drive/' + path.relative(dir, p).split(path.sep).join('/'); imports[u] = u + '?v=' + Math.floor(fs.statSync(p).mtimeMs / 1000); } } };
  if (fs.existsSync(dir)) walk(dir);
  const map = JSON.stringify({ imports: Object.fromEntries(Object.entries(imports).sort()) });
  return `(() => { const s = document.createElement('script'); s.type = 'importmap'; s.textContent = ${JSON.stringify(map)}; document.currentScript.after(s); })();\n`;
}

export const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export function staging({ page, patches = [] } = {}) {
  const root = page ? path.dirname(path.resolve(page)) : null, used = new Set();
  const owns = url => { const p = new URL(url).pathname; return p === '/drive.html' || p.startsWith('/js/drive/') || (!!root && (p === '/drive/modules.js' || /^\/js\/johor(\.js|-terrain\.bin)$/.test(p))); }; // (staged: the Johor run's data too - not on the live server till it's switched over)
  return {
    owns,
    type: url => TYPES[path.extname(new URL(url).pathname)] ?? 'application/octet-stream', // (.js for /drive/modules.js too)
    // the file's text: staged (PAGE's folder: its drive.html and js/drive/), else what the live server sent (liveBody, or fetched)
    async body(url, liveBody) {
      const p = new URL(url).pathname;
      if (p === '/drive/modules.js') return modulesJs(root); // (staged: the map for the staged files)
      if (root && p.endsWith('.bin')) return fs.readFileSync(path.join(root, p)); // (binary: as it is)
      let body = root ? fs.readFileSync(path.join(root, p === '/drive.html' ? path.basename(page) : p)).toString() : liveBody ?? await (await fetch(url)).text();
      for (const [a, b] of patches) if (body.includes(a)) { body = body.replace(a, () => b); used.add(a); }
      return body;
    },
    missing: () => patches.filter(([a]) => !used.has(a)).map(([a]) => a.slice(0, 60)),
  };
}
