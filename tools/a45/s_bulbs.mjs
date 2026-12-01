// lamp layout (tools/lamps/harness.mjs): ?bulbs-style hold of every tell-tale (window.__bulbs), the cluster at 2x; then
// the states the photos show - running in P with the parking brake set (DSC5095), and released (DSC5107) - lit lamp ids
export default async ({ run, key, wait, shot, log }) => {
  const lit = () => run(`[...document.querySelectorAll('.wl[class*=on-]')].map(n => n.id || n.title).join(' ')`);
  await run('window.__bulbs = true'); await wait(500); await shot('bulbs', '.cluster'); log('bulbs   ', await lit());
  await run('window.__bulbs = false'); await wait(200);
  await key('i'); await wait(60); await key('i', false); await wait(300); await key('i'); await wait(60); await key('i', false); await wait(7000);
  log('running in P', await lit());
  await key('k'); await key('k', false); await key('w'); await wait(250); await key('w', false); await key('s'); await wait(1500); await key('p'); await key('p', false); await key('s', false); await wait(500);
  log('drove off, back in P', await lit());
  await run(`document.querySelector('#dsc-seg [data-val="off"]').click()`); await wait(300); log('ESP OFF ', await lit());
};
