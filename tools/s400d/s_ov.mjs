// overlay render (tools/lamps/harness.mjs, run with W=2100): the cluster (SVG + the lamp layer) at the rectified photo's
// scale - its own viewBox -545 -300 1992 600 drawn 1992 x 600 px, 1 unit = 1 px, so it lies on the rectified photo cropped
// 1992x600+35+40 (measure/rectify.mjs -580 -340 1480 340) - in the photo's state: idle in P, cold (the coolant under the
// gauge's 50), lights on, Comfort; the fuel reads full (the photo's 1/8 isn't settable). BULBS=1 holds every lamp on.
// Writes <OUT>/ov.png (2x)
export default async ({ run, key, wait, shot, log }) => {
  await run(`(() => { const s = document.createElement('style'); s.textContent = 'body{background:#000!important} .side-panel,.deck,.keys,.mute-fab,.dyno-toggle-btn,.dyno-panel{display:none!important} .cluster{position:fixed!important;left:0;top:0;padding:0!important;border:0!important;border-radius:0!important;z-index:99} #cl-svg{border-radius:0!important}'; document.head.appendChild(s); })()`);
  await key('i'); await wait(60); await key('i', false); await wait(300);
  await key('i'); await wait(60); await key('i', false);
  await key('l'); await wait(60); await key('l', false);
  await wait(9000); // past the start flare and the bulb check
  await run(`(() => { const s = document.getElementById('cl-svg'); s.parentElement.parentElement.style.width = '1992px'; s.style.width = '1992px'; s.style.height = '600px'; })()`);
  if (process.env.BULBS) await run('window.__bulbs = true');
  await wait(400); await shot('ov', '.cluster');
  log(await run(`JSON.stringify({ rpm: Math.round(window.__tap.tick.rpm), gear: window.__tap.tick.gearLabel, coolant: +window.__tap.tick.coolant.toFixed(1) })`));
};
