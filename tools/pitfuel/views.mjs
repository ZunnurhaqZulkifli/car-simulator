// node ../ugpark/probe.mjs <out> views.mjs - screenshots from fixed cameras (fog off; the car parked where the view
// is so its streaming world is there): VIEWS='[[name, cx, cy, cz, lx, ly, lz, fov, (car x, z, heading)], ...]'; HIDEUI=1 hides
// everything but the 3D view (needs renderer in DBG)
export default async ({ ev, shot, sleep }) => {
  if (process.env.HIDEUI) await ev(`(document.querySelectorAll('body > *').forEach(e => { if (e !== __dbg.renderer.domElement) e.style.visibility = 'hidden'; }), 0)`);
  for (const [name, cx, cy, cz, lx, ly, lz, fov = 50, at] of JSON.parse(process.env.VIEWS)) {
    await ev(`(() => { const g = __dbg; window.__fogless = 1; ${at ? `Object.assign(g.state, { x: ${at[0]}, z: ${at[1]}, heading: ${at[2] ?? 0}, speed: 0 }); g.state.y = g.surfaceAt(${at[0]}, ${at[1]});` : ''}
      window.__cam = c => { if (__dbg.scene.fog) { __dbg.scene.fog.near = 1e5; __dbg.scene.fog.far = 1e6; } c.position.set(${cx}, ${cy}, ${cz}); c.up.set(0, 1, 0); if (${cy} - ${ly} > 300) c.up.set(0, 0, 1); c.fov = ${fov}; c.far = 20000; c.updateProjectionMatrix(); c.lookAt(${lx}, ${ly}, ${lz}); }; return 1; })()`);
    await sleep(2500);
    await shot(name);
  }
};
