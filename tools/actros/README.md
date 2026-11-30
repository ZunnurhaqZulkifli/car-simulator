# Mercedes-Benz Actros 1848 LS (MP1) + Shell tank semi-trailer

Car page `mercedes-actros-1848` (storage/app/public/cars, copied to resources/cars), drivable as CARS `actros` in
`public/drive.html`, model `public/models/mercedes-actros-1848.glb`. Every part stock: the page has no Tuning, Dyno,
Performance or Handling tab (`<html data-tabs-off="dyno perf tune handling">`, read by car-service.js), and drive.html
drops those buttons from its pit, home and mechanic menus (`CAR.stock`). Servicing stays. The Handling tab is hidden
rather than kept because it changes setup and parts (tyres, springs, alignment, aero, diff). CarTune still runs
(engine `OM502`, stock preset only): the warm-up (its thermostat at 83 °C), the cooling model, wear and fault codes.

History: first built (2026-11-21) as an "1843 LS" with the V8 at 428 PS, as first asked; the MP1 1843 had the OM 501 LA V6,
so on 2026-11-22 it was rebadged the factory-correct 1848 LS (OM 502 LA + G 240-16), re-rated to the 1848's figures, its
slug, page, model file and DB row (id 54, one row updated) renamed with it.

## The truck, and where the figures come from

KFZ-Anzeiger 1/2002 ("Kompaktpower im Trend", pp. 10-13: an MP1 1848 LS 4x2 against an 1843 LS, Euro 3, their data
sheet) is the main source for the 1848 as built here.

| Figure | Value | Source |
|---|---|---|
| Rating | 350 kW (476 PS) at 1,800, 2,300 Nm at 1,080 | KFZ-Anzeiger 1/2002 (its data box prints 474 PS, its text 476) |
| Engine | OM 502 LA 15.9 (16.0) L, 130 x 150 mm, 90° V8, firing order 1-5-7-2-6-3-4-8, a turbo each bank, PLD unit pumps | MB OM 501/502 workshop manual (1996); KFZ-Anzeiger 1/2002 |
| Thermostat | opens 83 °C (fully 95) | workshop manual |
| Oil pressure | ≥ 0.5 bar idle, ~2.5 at max | workshop manual |
| Full-load curve between the points, idle 560, governor run-out to 2,100 | | **assumed** |
| Engine brake | flap + constant throttle valves (Konstantdrossel) | sourced (KFZ-Anzeiger 1/2002); its ~400 kW at 2,500 (stage 1 ~half) **assumed**, scaled from the OM 501 LA's 330 kW (KFZ-Anzeiger 19/2003); the EBS bringing it in with the pedal is sourced (19/2003) |
| Gearbox | G 240-16 overdrive: 11.72, 9.747, 7.918, 6.583, 5.291, 4.400, 3.636, 3.023, 2.654, 2.215, 1.799, 1.496, 1.203, 1.000, 0.826, 0.687; R 10.656 / 8.861 | ratios: MB South Africa Actros spec brochure (2015); "11.7:1 to 0.69:1" with Telligent-Schaltautomatik and an automated single dry-plate clutch: KFZ-Anzeiger 1/2002 |
| Telligent automatic: the driver picks the starting gear, shifts in ~300 rpm steps with the drive cut | | KFZ-Anzeiger 1/2002 and 19/2003, eurotransport Telligent vs PowerShift |
| Shift time ~0.9 s (~1.2 s through the range change), single steps floored, skips on a part pedal | | **assumed** |
| Rear axle | HL 8/050 DCS-11.5 at 4.14 (overall 2.85: 1,160 rpm at 80 km/h in 16th - the model's 1,159) | KFZ-Anzeiger 1/2002 |
| Tyres | 315/80 R22.5, 3,271 mm round (r 0.521 m); trailer 385/65 R22.5 (the model's) | KFZ-Anzeiger 1/2002, Nokian certificate |
| Tractor | wheelbase 3,600 mm (the model's 3.570), 5,815 x 2,490 mm, turning circle 14.9 m, axles 7.5 + 11.5 t, GVW 18 t, GCW 40 t | KFZ-Anzeiger 1/2002 |
| Mass | 13.9 t: the V8 tractor ~7.6 t fuelled with its driver, empty tank semi ~6.3 t | **assumed** (the 1843's 7.13-7.32 t is sourced: Swiss Army, MB SA); one plain value, `MASS` in the page |
| Brakes | EBS, air discs all round, two circuits, ABS + ASR; spring brakes on the rear wheels | KFZ-Anzeiger 1/2002; 6.5 m/s² full braking empty **assumed** |
| Air | cut-in 8.8 / cut-out 10.0 bar, 0.042 bar/s per 1,000 rpm, a full application draws 0.45 bar, warning / spring brake under 5.5 | **assumed** (no sourced MP1 values) |
| Drag, rolling | CdA 6.0 m², Crr 0.006 | **assumed** |
| Tank | 600 L | **assumed** |
| Speed limiter | none (as asked): top speed from gearing, power and the governor | |

## Rebuilding

- Model: `node tools/actros/drive/prep-actros.mjs <copy of fuel_truck.glb> public/models/mercedes-actros-1848.glb <work dir>`
  (byte-identical each run, ~1 s). simonthedigger's Sketchfab "Fuel Truck" (CC BY 4.0). It prints the measurements the
  CARS entry takes (tractor length 5.542, wheelbase 3.570, kingpin, trailer span and axles). The cab's inside comes
  from `drive/cab.mjs` (below); the model's own two seat blocks are dropped for it.
- Cluster: `node tools/actros/cluster/gen.mjs` (README there: the photo measured, the font, the lamp map), then
  `node tools/actros/splice-cluster.mjs <car page>` puts it between the page's `<!-- cluster -->` markers.
- drive.html: `node tools/actros/drive/patch-drive.mjs <drive.html> <out>` applied the rig and its cab's in-car setup
  to the drive.html of 2026-11-21 (every anchor must match once; it refuses otherwise).

## drive.html

- `trailer` in the CARS entry: the GLB's `trailer` node is taken off before the tractor is built and hung on its own
  kingpin (`buildTrailer`). It follows as a tractrix (`rigStep`: each frame its axles move to 6.94 m behind the pin, on
  the line to where they were), so it cuts in on a turn and folds off the other way in reverse; the fold stops at
  `jackknife` 100° (ISO 1726 asks a semi coupling to clear 90°; this model's tank meets the cab's back only past ~135°,
  `fold3` below - so the limit stands for the lines and corners, assumed). Reversing into it, or driving its circles
  further into a wall over 0.55 m (its tyres climb a kerb, its frame clears it), stops the rig. Pitched on the pin and
  its tyres (`rigPose`), its wheels spin, its tail lamps glow and its signals flash. The traffic keeps clear of the whole
  rig (`rigSpan`).
- The cab (`drive/cab.mjs`, built into the GLB by prep): the model has only its shell's black inside, so a lining sits
  just inside it (ray-cast from the eye: sides x ±1.08, back wall z 1.31, roof 2.74 m sloping to the windscreen's top),
  the doors one panel each round the door glass's measured outline; a grey wraparound dash, the hooded binnacle whose
  face (0.52 x 0.235 m, square to the eye) is the live cluster's 2.27:1; seats on air-sprung bases, the engine tunnel,
  sun visors; the 500 mm four-spoke wheel with the star, its column 55° down (a truck's flat wheel; the rim's top
  passes just under the cluster from the eye). Left-hand drive by default: nothing on the model says which side
  (mirrors, steps and its seat blocks symmetric; the roof's pipe and aerial say nothing).
- In-cab: `steering` { near (the wheel's centre: tilt makes it the pivot), tilt 55, r 0.3 (the turning disc: a car's
  0.22 is hard-coded otherwise), eye [0, 0.52, -0.48] (2.40 m up, 0.75 m over the cushion), look 0.327 / size 0.59 (the
  cluster on the binnacle's face, centred on the hub's x) }; `glass` + `glassPlain` so the windows clear from the seat,
  and the window test takes the car's half width (the door glass is 1.08 m out; every other car keeps 0.86). No
  rear-view mirror (the tank fills it). C goes chase <-> cab like any car; `cam` [2.2, 2.2] still frames the chase
  view, 15 m from 18.5 m back.
- Starts at the fuel depot, its left bay's lane 40 m short of the loading gantry, wherever it was picked. The basement
  parks only `PARKED` (no rigs); its checks use each car's own width.
- Self-checks: the rig round the Ring road's U-turn on the U-turn road's own line and through the depot loop - every
  outline point on the paving, no wall in the way, the fold within the jackknife (`rigSwept`); the trailer as CARS has it.

## Probes (all stub saves, the pad relay and the DB; Chrome killed on every exit)

- `drive/probe.mjs <out> <steps>` - drive.html (PAGE staged, GLB, CARPAGE served as `/raw` would) or, with CARONLY=1, the
  car page alone. Steps: `drive/steps-load.mjs` (start, C, menus), `drive/steps-swept.mjs` / `steps-uturn-scan.mjs` (swept
  path worked out), `drive/steps-drive.mjs` (an autopilot round the U-turn and the depot loop: hits, fold, trailer off the
  paving), `steps-perf.mjs` (CARONLY: idle, 0-60/80/100, top speed, 100-0 / 80-0, engine brake, half-pedal pull, cruise).
  `drive/steps-incab.mjs`: C into the cab, where the hub and the cluster land on screen, shots ahead / down at the
  wheel straight and at lock / left / right / back (HOUR=22: night; UNCAPPED=1: frame time chase vs cab);
  `drive/steps-incar.mjs` (CAR=<key>): any car in and out of its seat. DBG names are getters (live bindings).
- `drive/cab-cover.mjs <glb>`: rays from the eye over the whole sphere; the share that meets the shell's black inside
  rather than the built cab or a window (0.1%: slivers at the glass edges).
- `s_sound.mjs` on `tools/lamps/harness.mjs` (idle, pull, engine brake, stop), `levels.mjs` for dB(A) / dB / centroid.

## Measured (2026-11-22, the installed 1848 page; `steps-perf.mjs`, `s_sound.mjs`, `steps-drive.mjs`)

- Flat, empty (13.9 t), floored from rest (A, starting in 5th): 0-60 16.7 s, 0-80 23.7 s, 0-100 33.7 s; one gear at a
  time at ~1,830 rpm (5th to 16th); top speed 135.1 km/h at 1,958 rpm in 16th (the governor's droop: no limiter).
- Half a pedal: up at ~1,500 rpm with one skip (8th to 10th), no hunting. Cruise control at 80: 16th at 1,171 rpm (the
  test's 1,160), no shift in 20 s.
- Brakes (EBS lag and the pedal ramp in it, the engine brake blended in): 100-0 69.4 m (4.7 s), 80-0 44.9 m (3.8 s);
  each stop draws ~0.44 bar. Air: idle refill ~1.7 bar/min at a cold 677 rpm idle.
- Engine brake from 80, foot off, settled (the last 2 s in one gear): off 0.28 m/s² (drag, rolling, the engine's own
  friction), stage 1 0.77, stage 2 1.22 (13th, ~1,650-1,880 rpm: ~260 kW of engine braking); with a stage set the
  Telligent drops a gear to hold 1,650-2,250 rpm.
- Sound vs the S 400 d, both through tools/lamps/harness.mjs (dB(A) re full scale): idle -38.4 vs -47.8; full pull
  -19.9 vs -24.5; overrun -22.5 on the engine brake (stage 2) vs the S 400 d's lift -32.5; a stop with the brakes venting
  -30.8. Peaks -4.3 dBFS at most. Crank orders at idle: 4 (the firing order) dominant, 0.5 ~10 dB under it (the banks'
  lope), 8 ~9 dB under. Idle centroid ~1.2 kHz (63-125 Hz rumble and the unit pumps' 1.5-2 kHz clatter equal).
- drive.html (the live file, the real page in test-drive), autopilot (pure pursuit): the U-turn on its own line - done,
  0 hits, 1.8 m off the line at most, the trailer folding 62°, never off the paving; the depot loop - done, 0 hits, 18° of
  fold. Again on the cab's drive.html: the same with the traffic emptied (`npcs.length = 0`); with it as placed (at
  random) the autopilot, which doesn't brake for cars, ran into one where the loop rejoins the valley road in 2 of 3 runs
  (it cuts that merge by ~6 m either way). Worked out exactly on the line (self-check): U-turn 88° fold, depot 24°. At home a rig stops at the bar across
  the basement's way down (`steps-barrier.mjs`); a car's `?at=basement` start lands in its own bay (`steps-bay.mjs`).
- In-cab (the live file, `steps-incab.mjs`): the hub and the cluster's middle at the same screen x (756 of 1512); the
  whole cluster above the rim's top; the wheel turns 688° at full lock (every car's 15 x steer); the eye 2.40 m up.
  Frame time standing at the depot, uncapped: 3.85 ms in the cab, 4.26 ms on the chase camera (the cab hides the
  world behind it). `cab-cover.mjs`: 0.1% of the eye's rays meet the shell's black inside. The M140i, A45, X3 and
  NSX-R still go in and out of their seats as before (`steps-incar.mjs`).
- Every CARS key loads with no failed self-check or page error (`steps-none.mjs`); `patch-drive.mjs` reproduces the live
  drive.html byte for byte.
