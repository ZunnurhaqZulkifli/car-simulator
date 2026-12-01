// overlay renders (tools/lamps/harness.mjs): the cluster SVG alone, its viewBox cropped to each photo region so it renders
// at a known scale. OUT = out dir; FACE = photo1 (running, idle in P, Sport, road view - DSC5107's state) | photo2 (the AMG
// view - DSC5095's) | bulbs. SQ=1 puts each dial's measured squash back (the ellipse fit's matrix) so the dials lie on the
// photo; REGIONS = name:x,y,w,h;... in photo px (default: the whole display at 1:1). Writes <name>.png + regions.json for
// tools/x3/blend.sh
import { writeFileSync } from 'node:fs';
export default async ({ run, key, wait, shot, log }) => {
  const face = process.env.FACE || 'photo1';
  const regions = (process.env.REGIONS || 'full:252,405,1490,565').split(';').map(r => { const [n, v] = r.split(':'); const [x, y, w, h] = v.split(',').map(Number); return { n, x, y, w, h }; });
  await run(`(() => { const s = document.createElement('style'); s.textContent = 'body{background:#000!important} .side-panel,.deck,.keys,.mute-fab,.dyno-toggle-btn,.dyno-panel{display:none!important} #cl-svg{position:fixed!important;left:0;top:0;border-radius:0!important;z-index:99}'; document.head.appendChild(s); })()`);
  if (process.env.SQ) await run(`(() => { document.getElementById('speedo').setAttribute('transform', 'translate(538.74,687.56) matrix(0.99336 0.01478 0.01478 0.96712 0 0)');
    document.getElementById('tach').setAttribute('transform', 'translate(1443.95,695.90) matrix(0.99339 -0.01385 -0.01385 0.97096 0 0)'); })()`);
  await run('window.__warm = true'); // the photos' engine is warm: idle on 720
  if (face === 'bulbs') await run('window.__bulbs = true');
  await key('i'); await wait(60); await key('i', false); await wait(300);
  if (face !== 'bulbs') { await key('i'); await wait(60); await key('i', false); }
  // Sport and up show the AMG view, so photo 1's road view renders in Comfort (its box reads C, the photo's S)
  if (face !== 'photo1') await run(`document.querySelector('#mode-seg [data-val="sport"]').click()`);
  await wait(face === 'bulbs' ? 1500 : 9000); // past the start flare and the message: idle in P
  const out = [];
  for (const r of regions) {
    const W = Math.round(+(process.env.SCALE || 1) * r.w), H = Math.round(W * r.h / r.w);
    await run(`(() => { const s = document.getElementById('cl-svg'); s.setAttribute('viewBox', '${r.x} ${r.y} ${r.w} ${r.h}'); s.style.width = '${W}px'; s.style.height = '${H}px'; })()`);
    await wait(250); await shot(r.n); out.push({ ...r, W, H });
  }
  writeFileSync(process.env.OUT + '/regions.json', JSON.stringify(out));
  log(face, JSON.stringify(out.map(o => [o.n, o.W, o.H])), await run(`JSON.stringify({ rpm: Math.round(window.__tap.tick.rpm), gear: window.__tap.tick.gearLabel })`));
};
