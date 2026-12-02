// world/stream.js - the streaming: both runs' towns and squares (world/build: STREAMED - the Karak run's, Genting and Kuantan too, and the run to Johor Bahru's) built within 6 km of the camera and dropped past 10 km, with the runs' tiles a slice of at most 2 ms a frame; a jump into one not built faded till it is; its outline where it isn't. Uses: config, render, roads, state, world, traffic/signals, weather/sky, three.
import * as THREE from 'three';
import { STREAM } from '../config.js';
import { scene, camera, texQuality } from '../render.js';
import { PIECE_OF, RUNS, pieceAt } from '../roads/pieces.js';
import { ROADS, KARAK_TILES, kMat, JOHOR_TILES, ASPH, WARM_PIECES, boxSolid, GLOWS, POLES, POOLS, nightLit } from './country.js';
import { state } from '../state.js';
import { PIECE, STREAMED, UNBUILT, BUILDS, solids, piece, setPiece, claim, ownerOf, extra, setDue, tired, setCollect } from './build.js';
import { lampsOf, nightLamps, poolMeshes } from './streetlights.js';
import { glints } from './reflectors.js';
import { sigLit, sigGlow, setSigDirty } from '../traffic/signals.js';
import { greens, asphalt, groundMat } from '../weather/sky.js';
// A streamed piece, built: what the page built of it as it loaded (its own - parked while it's dropped: the streets'
// strips, the lamps, reflectors and lights the passes over every road made) back in the world, then what the world's
// modules build there (world/build: BUILDS - world/karak.js, resort.js, homes.js, the roadside's stations and workshops,
// world/johor.js) made, its lamps drawn (streetlights: lampsOf), its boxes made solid. Dropped: all of it out
// of the world - the scene, the solids (each piece keeps its own: vals), the lamps' glows (each its slot in GLOWS kept,
// blanked: nearLights' 32 m index stays good), nightLamps, poolMeshes, glints, sigLit / sigGlow, the weather's lists -
// and its GPU buffers and textures let go (never those the rest of the world draws with: KEEP); what its makers built
// thrown away, the parked kept for next time. One job at a time - a tile, a build, a drop - a slice a frame till
// tired (world/build: a generator yields once past due); its piece set and Math.random its own (extra) while it runs
export const BUILD = 6000, DROP = 10000, BUDGET = 2, LIFT = 25; // m, m, ms a frame, ms a frame while a jump is faded
export const SP = {}, KEEP = new Set(), loader = { ms: 0, max: 0, step: 0, built: 0, dropped: 0, tiles: 0, last: '' }; // (each piece's state; the probes' figures - last: the frame's last job)
export const boxD = (b, x, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3]));
export const texturesOf = m => m ? Object.values(m).filter(v => v?.isTexture) : [];
export const deadGlow = g => [g[0], -1e9, g[2], g[3], g[4], g[5]]; // (a glow nothing is under: its square kept)
export let loadJob = null, lifted = false, lastX = 0, lastZ = 0;
export const fadeEl = Object.assign(document.createElement('div'), { id: 'fade' });
Object.assign(fadeEl.style, { position: 'fixed', inset: '0', zIndex: 2, background: '#000', opacity: 0, pointerEvents: 'none' });
// a piece's own objects let go of the GPU: instances, geometries and textures - not the rest of the world's
export function releaseGpu(o) {
  o.traverse(c => {
    if (c.isInstancedMesh) c.dispose();
    if (c.geometry && !KEEP.has(c.geometry)) c.geometry.dispose();
    for (const m of [c.material].flat()) for (const t of texturesOf(m)) if (!KEEP.has(t)) t.dispose();
  });
}
const drop = (list, gone) => { let w = 0; for (const x of list) if (!gone(x)) list[w++] = x; list.length = w; }; // (in place: the lists are others' consts)
// a cell's capsules (7 numbers each) out of the solids, or back in - a piece's vals: cell -> its capsules there
export function* cutSolids(vals) {
  let n = 0;
  for (const [k, v] of vals) {
    const a = solids.get(k);
    if (a?.length === v.length) solids.delete(k); // (only these there)
    else if (a) for (let t = 0; t < v.length; t += 7) for (let q = 0; q < a.length; q += 7) if (a[q] === v[t] && a[q + 1] === v[t + 1] && a[q + 2] === v[t + 2] && a[q + 3] === v[t + 3] && a[q + 4] === v[t + 4] && a[q + 5] === v[t + 5] && a[q + 6] === v[t + 6]) { a.splice(q, 7); break; }
    if (++n % 256 === 0 && tired()) yield;
  }
}
export function* putSolids(vals) {
  let n = 0;
  for (const [k, v] of vals) {
    const a = solids.get(k);
    if (a) a.push(...v); else solids.set(k, v.slice());
    if (++n % 256 === 0 && tired()) yield;
  }
}
export function* buildPiece(id) {
  const S = SP[id], P = PIECE[id];
  if (!S.home) { // its own from the page's load, back
    for (const o of S.parked) { scene.add(o); claim(o, id); texQuality(o); }
    nightLamps.push(...S.lit); for (const o of S.lit) o.visible = nightLamps[0].visible;
    poolMeshes.push(...S.pools0);
    glints.push(...S.glints);
    for (const [s, lit, glow] of S.sig) sigLit[s] = lit, sigGlow[s] = glow;
    setSigDirty(true);
    S.glows0.forEach(([k, g]) => (GLOWS[k] = g));
    P.solids.push(...S.ranges);
    for (const o of S.parked) S.made.delete(o); // (not what this build makes)
    yield* putSolids(S.kept);
    S.home = true;
  }
  for (const make of BUILDS[id] ?? []) { const g = make(); if (g?.next) yield* g; if (tired()) yield; } // what the world's modules build there
  yield; // (a slice ends here: what the builds pushed onto POLES and POOLS kept aside by step - for lampsOf, its lamps)
  lampsOf(S.poles, S.pools);
  if (tired()) yield;
  const mats = S.mats = new Set();
  for (const o of S.made) {
    o.updateMatrixWorld(true);
    o.traverse(c => {
      if (c.geometry?.type === 'BoxGeometry') boxSolid(c); // (as world/solids.js does the page's)
      c.matrixAutoUpdate = false; // (static: as the page's far squares were)
      for (const m of [c.material].flat()) if (m && !KEEP.has(m)) mats.add(m); // (its own: not the lamps' shared ones)
    });
    texQuality(o);
    if (tired()) yield;
  }
  for (const m of mats) groundMat(m);
}
export function* dropPiece(id) {
  const S = SP[id], P = PIECE[id];
  UNBUILT.add(id);
  if (S.home) { // its own from the page's load: parked
    const own = new Set(S.parked);
    for (const o of S.parked) { scene.remove(o); claim(o, null); releaseGpu(o); }
    drop(nightLamps, o => own.has(o)); drop(poolMeshes, o => own.has(o)); drop(glints, g => own.has(g[1]));
    for (const [s] of S.sig) sigLit[s] = sigGlow[s] = null;
    for (const [k, g] of S.glows0) GLOWS[k] = deadGlow(g);
    S.home = false;
    if (tired()) yield;
    yield* cutSolids(S.kept);
  }
  const made = S.made ?? new Set(), mats = S.mats ?? new Set(); // what its makers built: thrown away
  for (const o of made) { scene.remove(o); claim(o, null); releaseGpu(o); }
  drop(nightLamps, o => made.has(o)); drop(poolMeshes, o => made.has(o));
  drop(greens, m => mats.has(m)); drop(asphalt, m => mats.has(m)); drop(nightLit, ([m]) => mats.has(m));
  S.made = S.mats = null;
  if (S.slots) for (let k = S.slots[0]; k < S.slots[1]; k++) GLOWS[k] = deadGlow(GLOWS[k]);
  if (tired()) yield;
  yield* cutSolids(P.vals);
  P.vals = new Map();
  P.solids.length = 0;
  for (const T of [KARAK_TILES, JOHOR_TILES]) for (const key of T.solids) if (T.square(key) === id) T.solids.delete(key); // (its tiles' trees: solid again when built again)
}
// a slice of a job: its piece set, Math.random its own; a build's lamps, glows and objects kept as they're made - the
// POLES and POOLS it pushed taken out (drawn by lampsOf), the GLOWS put in its slots (its first build's, kept)
export function loadStep(j) {
  const S = SP[j.id], was = piece, g0 = GLOWS.length, p0 = POLES.length, q0 = POOLS.length, t = performance.now();
  loader.last = j.kind + ' ' + j.id;
  setPiece(j.id);
  if (j.kind === 'build') setCollect(S.made);
  try { return extra(() => j.gen.next()); } finally {
    if (j.kind === 'build') {
      S.poles.push(...POLES.splice(p0)); S.pools.push(...POOLS.splice(q0));
      if (GLOWS.length > g0) {
        if (S.fresh) (S.slots ??= [g0, g0])[1] = GLOWS.length;
        else for (const g of GLOWS.splice(g0)) if (S.cur < S.slots[1]) GLOWS[S.cur++] = g; else console.warn('stream: more glows than', j.id, 'first had'), GLOWS.push(g);
      }
      setCollect(null);
    }
    setPiece(was);
    loader.step = Math.max(loader.step, performance.now() - t);
  }
}
export const jobOf = (kind, id) => { // (a build's state, fresh before its first slice)
  const j = { kind, id, gen: (kind === 'build' ? buildPiece : dropPiece)(id) }, S = SP[id];
  if (kind === 'build') Object.assign(S, { fresh: !S.slots, cur: S.slots?.[0], poles: [], pools: [], made: new Set() });
  return j;
};
export const finish = j => { while (!loadStep(j).done); done(j); }; // (a job run at once: as the page loads, or a probe)
const done = j => {
  if (j.kind === 'tile') return j.run.busy = undefined, loader.tiles++;
  const S = SP[j.id];
  if (j.kind === 'build') S.on = true, UNBUILT.delete(j.id), loader.built++;
  else S.on = false, loader.dropped++;
};
// the next job: the nearest tile or piece wanted (a tile's d its middle's, a piece's its box's), else a piece to drop
function pick(c, wants) {
  let best = null, d = Infinity;
  for (const w of wants) if (w[1].length && w[1][0][0] < d) d = w[1][0][0], best = w;
  for (const id in SP) { const e = boxD(SP[id].box, c.x, c.z); if (!SP[id].on && e < BUILD && e < d) d = e, best = id; }
  if (Array.isArray(best)) { const [run, want] = best, [, key] = want.shift(); run.busy = key; return { kind: 'tile', run, key, id: run.square(key), gen: run.make(key) }; }
  if (best) return jobOf('build', best);
  for (const id in SP) if (SP[id].on && boxD(SP[id].box, c.x, c.z) > DROP) return jobOf('drop', id);
  return null;
}
// every frame (loop.js, in the runs' tiles' place): a jump (a teleport) lifts the budget and fades the screen while
// what's in sight isn't built; then the jobs, till tired; the outline where its piece isn't built
export function streamTick() {
  const t0 = performance.now(), c = camera.position;
  if (Math.hypot(state.x - lastX, state.z - lastZ) > 500) {
    lifted = true;
    if (!inSight(c)) Object.assign(fadeEl.style, { transition: 'none', opacity: 1 });
  }
  lastX = state.x; lastZ = state.z;
  setDue(t0 + (lifted ? LIFT / 2 : BUDGET * 0.3)); // (a slice stops once past this: the bit of work it's in runs over, ~1 ms at most)
  const wants = [KARAK_TILES, JOHOR_TILES].filter(Boolean).map(run => [run, run.scan(c.x, c.z, run.busy)]); // (the far tiles let go too; a country without the runs: none)
  do {
    if (!loadJob) loadJob = pick(c, wants);
    if (!loadJob) break;
    let r;
    // shortcut: a job that throws is given up as if done (a piece counts as built, dropped and built again later), so one bad build can't stop every frame
    try { r = loadStep(loadJob); } catch (e) { console.error('stream:', loadJob.kind, loadJob.id, e); r = { done: true }; }
    if (r.done) done(loadJob), loadJob = null;
  } while (!tired());
  setDue(Infinity);
  if (lifted && (!loadJob || loadJob.kind === 'drop') && wants.every(([, w]) => !w.length) && inSight(c)) lifted = false, Object.assign(fadeEl.style, { transition: 'opacity .4s', opacity: 0 });
  for (const [id, m] of OUTLINE) m.visible = UNBUILT.has(id);
  loader.ms = performance.now() - t0;
  loader.max = Math.max(loader.max, loader.ms);
}
export const inSight = c => Object.values(SP).every(S => S.on || boxD(S.box, c.x, c.z) > scene.fog.far + 1000); // (nothing unbuilt in sight)
// the roads of the streamed pieces, a flat ribbon a piece every 12 m, under the asphalt - drawn while its piece isn't
// built, so a road past what's built (a jump, a slow page) isn't missing. Made aside (extra): the page's own draws kept
export const OUTLINE = new Map();
function outline() {
  if (!STREAMED.size) return; // (nothing streamed in this country)
  const tris = new Map(), mat = kMat(ASPH);
  for (const r of ROADS) { const run = RUNS[r.piece] ? r.piece : PIECE_OF[r.piece].run; if (run) for (let i = 0; i + 4 <= r.N; i += 4) { // (a run's road: its place there)
    const a = r.P[i], b = r.P[i + 4], id = pieceAt(run, (a.x + b.x) / 2, (a.z + b.z) / 2), h = Math.min(r.half, 11) * 0.8, La = r.L[i], Lb = r.L[i + 4];
    if (!STREAMED.has(id)) continue;
    const at = (p, L, s) => [p.x + L.x * s * h, p.y - 0.3, p.z + L.z * s * h], q = [at(a, La, 1), at(a, La, -1), at(b, Lb, 1), at(b, Lb, -1)];
    (tris.get(id) ?? tris.set(id, []).get(id)).push(...q[0], ...q[1], ...q[2], ...q[1], ...q[3], ...q[2]);
  } }
  for (const [id, v] of tris) extra(() => {
    const b = PIECE_OF[id].box, ox = (b[0] + b[2]) / 2, oz = (b[1] + b[3]) / 2;
    for (let k = 0; k < v.length; k += 3) v[k] -= ox, v[k + 2] -= oz;
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), m = new THREE.Mesh(g, mat);
    g.computeVertexNormals();
    m.position.set(ox, 0, oz);
    m.updateMatrix(); m.matrixAutoUpdate = false;
    scene.add(m);
    OUTLINE.set(id, m);
  });
}
// as the page loads (loop.js, before its warm-up draws everything once): each streamed piece's own as built so far
// taken as its parked, what the rest of the world draws with as KEEP; then what's near the car built - and the warm-up's
// (WARM_PIECES: dropped again once it's drawn them, streamWarmed) - the rest dropped
export function streamInit() {
  if (!STREAM) return;
  for (const id of STREAMED) {
    const P = PIECE[id], parked = [...P.scene], own = new Set(parked);
    SP[id] = { box: PIECE_OF[id].box, on: false, home: true, parked, kept: P.vals, ranges: P.solids.slice(),
      glows0: P.glows.flatMap(([a, b]) => Array.from({ length: b - a }, (_, n) => [a + n, GLOWS[a + n]])),
      lit: nightLamps.filter(o => own.has(o)), pools0: poolMeshes.filter(o => own.has(o)), glints: glints.filter(g => own.has(g[1])),
      sig: sigGlow.flatMap((g, s) => own.has(g) ? [[s, sigLit[s], g]] : []) };
    P.vals = new Map();
    UNBUILT.add(id);
  }
  scene.traverse(o => {
    for (let p = o; p; p = p.parent) if (STREAMED.has(ownerOf(p))) return;
    if (o.geometry) KEEP.add(o.geometry);
    for (const m of [o.material].flat()) if (m) { KEEP.add(m); for (const t of texturesOf(m)) KEEP.add(t); }
  });
  for (const id of STREAMED) finish(jobOf(boxD(SP[id].box, state.x, state.z) < BUILD || WARM_PIECES.includes(id) ? 'build' : 'drop', id));
  outline();
  for (const [id, m] of OUTLINE) m.visible = UNBUILT.has(id);
  lastX = state.x; lastZ = state.z;
  lifted = true; // (the first frames: the tiles round the start built at once, as before)
  document.body.appendChild(fadeEl);
}
export const streamWarmed = () => { for (const id of WARM_PIECES) if (SP[id]?.on && boxD(SP[id].box, state.x, state.z) >= BUILD) finish(jobOf('drop', id)); }; // (loop.js, once its warm-up has drawn them)
