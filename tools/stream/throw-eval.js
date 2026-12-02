// tools/stream/throw-eval.js - a streamed build that throws mustn't stop the frames: EVAL="$(cat tools/stream/throw-eval.js)" NOSIM=1 node tools/traffic/npc-probe.mjs public/drive.html 10 -> for each run's town (johor-bahru, kuantan) rendered > 0, one 'stream: build <it>' error, fade '0' (unguarded: rendered 0, fade stuck at 1)
(async () => {
  const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '') + 'js/drive/';
  const [B, T, M, S, R] = await Promise.all(['world/build.js', 'teleport.js', 'ui/map.js', 'world/stream.js', 'render.js'].map(p => import(base + p)));
  const errs = [];
  const ce = console.error; console.error = (...a) => { errs.push(String(a.slice(0, 3).join(' '))); ce(...a); };
  const out = {};
  for (const id of ['johor-bahru', 'kuantan']) {
    const tp = M.TELEPORTS.find(t => t[5] === id);
    if (!tp) { out[id] = 'no teleport'; continue; }
    errs.length = 0;
    B.BUILDS[id] = [() => { throw new Error('boom test'); }];
    const f0 = R.renderer.info.render.frame;
    T.teleport(tp[2]);
    await new Promise(r => setTimeout(r, 4000));
    out[id] = { rendered: R.renderer.info.render.frame - f0, errs: [...errs], built: S.SP[id]?.on, fade: S.fadeEl.style.opacity, loader: S.loader.last };
  }
  return JSON.stringify(out);
})()
