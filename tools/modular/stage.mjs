// tools/modular/stage.mjs - for the probes that load drive.html headless: the page is drive.html plus its modules
// (js/drive/**), so a probe serving a staged copy serves those too, and a probe's text patch finds its anchor in whichever
// file has it (the loop's in js/drive/loop.js). window.__dbg is built in (js/drive/debug.js): no probe injects one.
//   const stage = staging({ page: process.env.PAGE, patches: [[anchor, replacement], ...] });
//   if (stage.owns(url)) body = await stage.body(url, liveBody?)   // drive.html or a module: staged or live, patched
//   stage.missing()                                                 // the anchors no served file had (after load)
import fs from 'node:fs';
import path from 'node:path';

export const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

export function staging({ page, patches = [] } = {}) {
  const root = page ? path.dirname(path.resolve(page)) : null, used = new Set();
  const owns = url => { const p = new URL(url).pathname; return p === '/drive.html' || p.startsWith('/js/drive/'); };
  return {
    owns,
    type: url => TYPES[path.extname(new URL(url).pathname)] ?? 'application/octet-stream',
    // the file's text: staged (PAGE's folder: its drive.html and js/drive/), else what the live server sent (liveBody, or fetched)
    async body(url, liveBody) {
      const p = new URL(url).pathname;
      let body = root ? fs.readFileSync(path.join(root, p === '/drive.html' ? path.basename(page) : p)).toString() : liveBody ?? await (await fetch(url)).text();
      for (const [a, b] of patches) if (body.includes(a)) { body = body.replace(a, () => b); used.add(a); }
      return body;
    },
    missing: () => patches.filter(([a]) => !used.has(a)).map(([a]) => a.slice(0, 60)),
  };
}
