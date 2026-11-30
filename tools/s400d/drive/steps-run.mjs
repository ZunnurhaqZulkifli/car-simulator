// probe.mjs steps: started and driving - the chase HUD's cluster and the in-car one lit and live (ignition, start, D,
// 4 s of gas), then the page's tick read back. Run on the live drive.html: node ../../f80/drive/probe.mjs s400d <out> steps-run.mjs
export default async ({ shot, sleep, tap, key, ev }) => {
  await tap('KeyI'); await sleep(400); await tap('KeyI'); await sleep(4500);
  await tap('KeyK'); await sleep(600);
  await key('KeyW', 'keyDown'); await sleep(4000); await key('KeyW', 'keyUp'); await sleep(300);
  await shot('run-chase');
  await tap('KeyC'); await sleep(2000); await shot('run-incar');
  return 'ok';
};
