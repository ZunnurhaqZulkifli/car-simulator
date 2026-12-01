# tools/s400d/drive - the S 400 d in drive.html (CARS key `s400d`, `public/models/mercedes-s400d.glb`)

Model: Nieve5677's "Mercedes-Benz S-class (Mk6)(W222) HQ Interior" (Sketchfab, CC BY 4.0,
https://sketchfab.com/3d-models/mercedes-benz-s-class-mk6w222-hq-interior-c2fe0916576241b385ef4845bb916b61; its plates
read HUMSTER3D). One Sketchfab export: 176 meshes (Object_2..177, one material each), 21 plain materials and no textures,
3.28M triangles, 100 MB, with the whole cabin (macchiato leather, brown wood, the widescreen as two grey quads). It is
the pre-facelift W222 (the 2020 car's facelift front and lamps are not modelled), short wheelbase, left-hand drive
(kept), white on 19" 15-spoke turbine wheels. The Sketchfab root leaves it on its back (length along y, z up).

Rebuild (needs Chrome: the visibility pass renders in `../../x3/drive/vis.html`, three.js from jsdelivr; ~60 s, the same
bytes every run). Keep the download in its own directory:

    node tools/s400d/drive/prep-s400d.mjs <copy of mercedes-_benz_s-class_mk6w222_hq_interior.glb> public/models/mercedes-s400d.glb <scratch dir>

What prep changes, and why, is at the top of `prep-s400d.mjs`: stood up nose-first; role names; wheels and steering wheel
cut out by tyre cylinder / rim circle fit; the steering wheel shrunk x0.88 to a real W222 wheel and lowered 7 cm with its
column shroud; lamps keyed; Obsidian Black metallic paint and bright silver painted rims (also set by the CARS entry's
paint / paintMat); the widescreen's driver quad black; unseen triangles cut, then simplified per role (`SIMP`). Edit the
GLB again -> bump `?v=N` on its CARS URL (now `?v=1`).

## Files

- `prep-s400d.mjs` - the build (`STOP=a` writes `<scratch>/stage-a.glb`, roles before the cut, and stops)
- `entry.js` - the CARS entry; `swaps.mjs <entry.js | -> <out.json> [probe] [cam]` - drive.html find/replace pairs: the
  entry after the A 45 S's (or swapped for the one in the file), `probe` adds `window.__dbg`, `cam` lets `&dist=` /
  `&pitch=` move the chase camera; `../../x3/drive/apply.mjs <drive.html> <swaps.json> <out>` writes a copy (the real
  edit was made that way)
- probes run on `../../f80/drive/probe.mjs s400d <out prefix> <steps.mjs> <swaps.json> [query]` (saves, sendBeacon and the
  pad relay stubbed), `OVR="mercedes-s400d.glb=<staged glb>"` for a staged model:
  - `steps-fit.mjs` + `score-s400d.js` - seat height (hood = the widescreen's cowl), where the blacked driver screen sits
    from the eye (`lookAtScreen`, angles), and for `FIT='look,inset,size;...'` where the live cluster lands (angles next
    to the screen's) and how much of a 9 x 5 grid over it the dash, and the dash and wheel, hide
  - `steps-wheels.mjs` (`&dist=3.6&pitch=0.06`) - pivots' hubs and axles, what spins, tyres on the ground, calipers on the
    body, wheelbase
  - the F80's `steps-shots.mjs` (`&dist=6.5&pitch=0.12`, `&hour=22` for night) and `steps-look.mjs` (chase round, in-car,
    held A)
- frame cost: `../../x3/drive/perf.mjs s400d` (run cars interleaved, more than once); `../../x3/drive/steps-load.mjs`
  load-tests any car

## Measured (2026-11-18)

- Model: 3,275,681 -> 2,160,268 triangles after the cut (the engine bay, underbody, door and seat insides) -> 1,007,656
  simplified; 100.3 -> 24.9 MB; 42 nodes. The rest is the cabin (a third of it), paint 97k, the grilles' black and the
  chrome, tread-block tyres 58k - the simplifier keeps each vertex's normal within its limit, which holds the subdivided
  seats up
- As drive.html scales it (5.125 long): tyres R 0.3263, axles exactly x, on the ground; wheelbase 3.0716 between the pivots
  (the car's 3.035: the model is 37 mm long in the wheelbase, or a little short overall - the SWB's width fits, 1.906)
- Steering wheel: rim circle fit centre (0.3912, 0.8167, 0.6019), lean 13.9 deg, r 0.200 at the grip (0.44 m across
  outside), shrunk x0.88 and moved 7 cm down -> `near: [0.391, 0.747, 0.602], tilt: 13.9`. As modelled the widescreen's
  cowl stood 0.225 over the wheel's centre and its rim's top crossed the middle of the screen from any eye under the roof
- Seat (`eye: [0, 0.455, -0.55]`): hood - wheel 0.295, eye - hood 0.16, eye to headliner 0.174
- Driver screen: 0.303 x 0.111 m, 0.80 m from the eye, 22.9 x 8.2 deg. Cluster `look 0.245, inset 0.02, size 0.37`:
  with the page's 1100 x 345 cluster (SVG 3.32:1) it spans 22.4 x 6.5 deg, as wide as the screen and centred on it; the
  dash and the rim hide none of it (0 of 45 grid points). A taller cluster (the A 45 S page's 1100 x 429) would lose
  0-3 points at its bottom edge to the rim
- Lamps (emissive): tail 0.25 idle / 1.5 lights / 6 braking; head 1 (LED eyebrows) -> 2.25 lit; reverse 0 -> 2.5 in R
- Frame cost (perf.mjs, Metal 2x uncapped, interleaved): chase 4.43 / 4.96 ms, in-car 5.95 / 6.14 vs the A 45 S 5.41 /
  6.01 (earlier runs, 1.05M-triangle build: S 400 d 4.80 / 4.62, 6.20 / 6.18; A 45 S 5.54 / 4.85, 6.24 / 6.21; X3 5.21 /
  6.24, 5.37 / 6.53); no console warnings or errors
