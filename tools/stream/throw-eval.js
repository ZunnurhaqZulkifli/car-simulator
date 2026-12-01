// tools/stream/throw-eval.js - a streamed build that throws mustn't stop the frames: EVAL="$(cat tools/stream/throw-eval.js)" NOSIM=1 node tools/traffic/npc-probe.mjs public/drive.html 10 -> rendered > 0, one 'stream: build johor-bahru' error, fade '0' (unguarded: rendered 0, fade stuck at 1)
(async () => {
  const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '') + 'js/drive/';
  const [J, T, M, S, R] = await Promise.all(['world/johor.js', 'teleport.js', 'ui/map.js', 'world/stream.js', 'render.js'].map(p => import(base + p)));
  const tp = M.TELEPORTS.find(t => t[5] === 'johor-bahru');
  if (!tp) return 'no johor-bahru teleport';
  const errs = [];
  const ce = console.error; console.error = (...a) => { errs.push(String(a.slice(0, 3).join(' '))); ce(...a); };
  J.JOHOR_BUILDS['johor-bahru'] = [() => { throw new Error('boom test'); }];
  const f0 = R.renderer.info.render.frame;
  T.teleport(tp[2]);
  await new Promise(r => setTimeout(r, 4000));
  return JSON.stringify({ rendered: R.renderer.info.render.frame - f0, errs, built: S.SP['johor-bahru']?.on, fade: S.fadeEl.style.opacity, loader: S.loader.last });
})()
