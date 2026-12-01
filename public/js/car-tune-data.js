// Tuning data, injected just before car-tune.js (CarSimController@raw) as window.CarTuneData: what there is to tune.
// car-tune.js is what's done with it (the engine model, the Tuning tab, the CarTune API).
// Owns:
//   ENGINES     - per engine: the stock maps on its rpm axis, turbos, hardware limits, its own presets, parts, wording
//   catalogue() - the part catalogue for one car (built by CarTune.init): every part, its options in tiers, the fuels
//   PRESETS     - the maps per fuel (an engine's own E.presets replace them); TIERED - the parts whose options climb
//   WEAR        - the wearable parts per fuel (CarService rows, saved in tune.wear)
//   FAULTS      - the fault codes the model raises; misCode(n) names cylinder n's misfire; opt() builds a part option
// Depends on: nothing - plain data and builders, no DOM and no state; nothing in it runs until car-tune.js calls it.
(function () {
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // ================= engines: stock calibration, turbos, hardware limits =================
  const ENGINES = {
    B58: {
      fuel: 'petrol', name: 'B58B30 3.0 turbo I6', cyl: 6, maxRpm: 7400, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.25, 0.75, 1.0, 1.05, 1.05, 1.05, 1.05, 1.0, 0.98, 0.95, 0.9, 0.85, 0.8],
      afr: [13.0, 12.8, 12.6, 12.5, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.8, 11.7],
      // knock margin over the stock timing on RON 95 at stock boost / 45 °C intake: lugging low down is the worst
      margin: [1.6, 1.0, 1.0, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0, 3.2, 3.4, 3.5],
      cylMargin: [0, 0.2, 0, -0.3, -0.2, -0.6], // cylinder 6 runs hottest (coolant flows front to back)
      turbos: {
        stock: [0.35, 0.95, 1.3, 1.45, 1.5, 1.5, 1.5, 1.45, 1.4, 1.3, 1.2, 1.1, 1.0],
        hybrid: [0.25, 0.75, 1.2, 1.65, 1.85, 1.95, 1.95, 1.9, 1.85, 1.8, 1.7, 1.6, 1.5],
        big: [0.1, 0.35, 0.8, 1.3, 1.75, 2.15, 2.4, 2.45, 2.45, 2.4, 2.35, 2.25, 2.15],
        race: [0.05, 0.2, 0.5, 0.9, 1.4, 1.95, 2.45, 2.75, 2.9, 2.9, 2.85, 2.75, 2.6],
      },
      krpm: { stock: 220, hybrid: 200, big: 165, race: 145 }, // each turbo's rated shaft speed (x1000 rpm): bigger wheels spin slower
      tq: 500, rod: 720, trans: { name: 'ZF 8HP45', cap: 660, uprated: 850, built: 1000 }, // rod: what the stock con-rods take (Nm)
    },
    B47: {
      fuel: 'diesel', name: 'B47D20 2.0 diesel I4', cyl: 4, maxRpm: 6400, pcpLimit: 210, tstat: 88,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
      boost: [0.25, 0.85, 1.45, 1.55, 1.55, 1.5, 1.4, 1.25, 1.05],
      rail: [700, 1200, 1700, 1900, 2000, 2000, 2000, 1950, 1900],
      lambda: [1.45, 1.3, 1.22, 1.2, 1.2, 1.22, 1.25, 1.28, 1.32], // stock full-load lambda
      turbos: {
        stock: [0.35, 1.05, 1.75, 1.9, 1.95, 1.9, 1.8, 1.65, 1.45],
        hybrid: [0.3, 0.9, 1.7, 2.2, 2.45, 2.45, 2.35, 2.2, 2.0],
        big: [0.15, 0.5, 1.15, 1.9, 2.5, 2.8, 2.85, 2.75, 2.6],
      },
      krpm: { stock: 230, hybrid: 210, big: 180 },
      tq: 400, rod: 560, trans: { name: 'ZF 8HP50', cap: 560, uprated: 800, built: 950 },
    },
    // M3 Competition Touring: twin mono-scroll turbos. The stock map holds ~1.7 bar flat (the car spools it); its
    // bootmod3 Stage 1 + TCU flash is the preset
    S58: {
      fuel: 'petrol', name: 'S58B30 3.0 twin-turbo I6', cyl: 6, maxRpm: 7600, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7],
      afr: [12.8, 12.6, 12.5, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.7, 11.7, 11.6],
      margin: [1.8, 1.3, 1.3, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0, 3.2, 3.4, 3.6, 3.7], // forged internals, good cooling: safe on RON 95 stock
      cylMargin: [0, 0.2, 0, -0.3, -0.2, -0.6],
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock twins', 'Two mono-scroll turbos, one per three cylinders: ~2.2 bar before they run out of breath.'],
        ['hybrid', 'Hybrid twins', 'Bigger compressor wheels in the stock housings: ~2.6 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big twins', 'Big-turbo upgrade: ~3 bar and a huge top end, softer below 3,000 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race twins', 'Ball-bearing race twins on tubular manifolds: ~3.5 bar and a savage top end, little below 3,500 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [1.85, 2.0, 2.15, 2.25, 2.3, 2.3, 2.3, 2.25, 2.2, 2.15, 2.1, 2.0, 1.9],
        hybrid: [1.5, 1.9, 2.2, 2.45, 2.6, 2.65, 2.65, 2.6, 2.55, 2.5, 2.45, 2.35, 2.25],
        big: [0.8, 1.2, 1.7, 2.2, 2.6, 2.9, 3.0, 3.0, 2.95, 2.9, 2.85, 2.75, 2.6],
        race: [0.5, 0.8, 1.2, 1.7, 2.3, 2.85, 3.25, 3.45, 3.5, 3.5, 3.45, 3.35, 3.2],
      },
      krpm: { stock: 200, hybrid: 185, big: 160, race: 140 },
      tq: 650, rod: 950, trans: { name: 'ZF 8HP76', cap: 850, uprated: 1050, built: 1250 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory Competition calibration: 530 hp / 650 Nm, 280 km/h limiter.', needs: {}, make: (e, s) => s },
        { id: 'bm3', name: 'BM3 Stage 1', desc: 'bootmod3 Stage 1 + TCU flash: ~1.95 bar, more timing, quicker and later shifts. ~590 hp / 730 Nm on RON 98.',
          needs: { fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: [1.95, 1.95, 1.95, 1.95, 1.95, 1.95, 1.95, 1.95, 1.95, 1.9, 1.85, 1.8, 1.75],
            timing: e.axis.map((r) => (r < 3000 ? 0.5 : 1.5)), afr: add(s.afr, -0.2), tq: 730, shiftSpeed: 1 }) },
      ],
    },
    // M3 F80 (2015): the S55, two mono-scroll MHI turbos (front three / rear three cylinders) on ~1.2 bar that tapers
    // up top: 550 Nm from 1,850 to 5,500, 431 PS held to 7,300, 7,600 cut. Forged crank, but its pressed-on hub is
    // the weak link once a tune passes ~750 Nm. The GS7D36BG M DCT's clutch packs hold ~700 Nm stock
    S55: {
      fuel: 'petrol', name: 'S55B30 3.0 twin-turbo I6', cyl: 6, maxRpm: 7600, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.45, 1.0, 1.2, 1.2, 1.2, 1.2, 1.2, 1.18, 1.15, 1.1, 1.05, 1.0, 0.95],
      afr: [12.8, 12.6, 12.5, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.7, 11.7, 11.6],
      margin: [1.5, 1.0, 1.0, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 2.9, 3.1, 3.3, 3.4],
      cylMargin: [0, 0.2, 0, -0.3, -0.2, -0.6], // cylinder 6 runs hottest
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock twins', 'Two mono-scroll MHI turbos, one per three cylinders: ~1.7 bar before they run out of breath.'],
        ['hybrid', 'Hybrid twins', 'Bigger billet compressor wheels in the stock housings: ~2.1 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big twins', 'Big-turbo kit: ~2.5 bar and a huge top end, softer below 3,500 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race single', 'Single-turbo conversion: one ball-bearing race turbo on a tubular manifold, ~2.95 bar and a savage top end, almost nothing below 3,500 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [0.6, 1.25, 1.55, 1.65, 1.7, 1.7, 1.7, 1.65, 1.6, 1.55, 1.45, 1.35, 1.25],
        hybrid: [0.4, 1.0, 1.45, 1.8, 2.0, 2.1, 2.1, 2.05, 2.0, 1.95, 1.85, 1.75, 1.65],
        big: [0.15, 0.45, 0.85, 1.3, 1.75, 2.15, 2.4, 2.5, 2.5, 2.45, 2.4, 2.3, 2.15],
        race: [0.05, 0.2, 0.5, 0.9, 1.4, 1.95, 2.45, 2.8, 2.95, 2.95, 2.9, 2.8, 2.65],
      },
      krpm: { stock: 215, hybrid: 195, big: 165, race: 140 },
      tq: 550, rod: 780, trans: { name: 'M DCT (GS7D36BG)', cap: 700, uprated: 900, built: 1100, fly: true }, // fly: a clutch and flywheel, not a converter
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory calibration: 431 PS / 550 Nm on ~1.2 bar, 250 km/h limiter.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'bootmod3 Stage 1 + DCT flash on RON 98: ~1.5 bar, more timing, quicker shifts. ~510 PS / 650 Nm on stock turbos.',
          needs: { fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.3, e.turbos.stock[i] * 0.9).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : 1.5)),
            afr: add(s.afr, -0.2), tq: 650, vmax: 0, shiftSpeed: 1 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Downpipes, intakes, alloy charge pipe, ~1.65 bar on RON 102: ~560 PS / 720 Nm.',
          needs: { downpipe: ['sport', 'catless'], intake: ['open'], chargepipe: ['alu'], fuel: ['102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.45, e.turbos.stock[i] * 0.95).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : r < 5000 ? 1.5 : 2.5)),
            afr: add(s.afr, -0.3), tq: 720, vmax: 0, shiftSpeed: 2 }) },
      ],
    },
    // M5 CS: a twin-scroll pair in the vee. Stock holds ~1.7 bar flat (the car spools it); its bootmod3 maps are the presets
    S63: {
      fuel: 'petrol', name: 'S63B44T4 4.4 twin-turbo V8', cyl: 8, maxRpm: 7600, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7],
      afr: [12.8, 12.6, 12.5, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.7, 11.7, 11.6],
      margin: [2.6, 2.4, 2.6, 2.9, 3.3, 3.7, 4.0, 4.3, 4.5, 4.7, 4.9, 5.0, 5.0], // forged, closed-deck, hot-vee cooling: a lot of margin
      cylMargin: [0, 0.1, -0.2, -0.4, 0, 0.2, -0.3, -0.5],
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock twins', 'Twin-scroll pair in the hot vee: good for ~2.5 bar on a Stage 2 map.'],
        ['hybrid', 'Hybrid twins', 'Bigger compressor wheels in the stock housings: ~2.9 bar, a little more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big twins', 'Big-turbo kit: ~3.3 bar and an enormous top end, soft below 3,000 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race twins', 'Ball-bearing race twins in the vee: ~3.95 bar, a monstrous top end, little below 3,500 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [1.9, 2.15, 2.45, 2.65, 2.8, 2.85, 2.85, 2.85, 2.8, 2.75, 2.65, 2.55, 2.45],
        hybrid: [1.5, 1.9, 2.35, 2.75, 3.0, 3.15, 3.2, 3.2, 3.15, 3.1, 3.05, 2.95, 2.85],
        big: [0.8, 1.2, 1.8, 2.4, 2.9, 3.25, 3.45, 3.5, 3.5, 3.45, 3.4, 3.3, 3.15],
        race: [0.5, 0.8, 1.25, 1.85, 2.5, 3.1, 3.55, 3.85, 3.95, 3.95, 3.9, 3.8, 3.6],
      },
      krpm: { stock: 185, hybrid: 170, big: 150, race: 135 },
      tq: 750, rod: 1150, trans: { name: 'ZF 8HP75', cap: 950, uprated: 1150, built: 1350 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory CS calibration: 635 hp / 750 Nm.', needs: {}, make: (e, s) => s },
        { id: 'bm3s1', name: 'BM3 Stage 1', desc: 'bootmod3 Stage 1 + TCU flash: a touch more boost and timing, quicker and later shifts. ~686 hp / 810 Nm.', needs: {},
          make: (e, s) => ({ ...s, boost: e.axis.map((r) => (r < 6000 ? 1.85 : 1.8)), timing: e.axis.map((r) => (r < 2500 ? 0.5 : 1)),
            afr: add(s.afr, -0.1), tq: 810, shiftSpeed: 1 }) },
        { id: 'bm3s2', name: 'BM3 Stage 2', desc: 'Downpipes, intake and ~2.5 bar on the stock turbos: ~830 hp / 1,000 Nm. Needs RON 98, a bigger radiator and uprated gearbox packs.',
          needs: { downpipe: ['sport', 'catless'], intake: ['open'], chargepipe: ['alu'], diverter: ['piston'], radiator: ['alu', 'race'], fuel: ['98', '102', 'e85'], trans: ['uprated', 'built'] },
          make: (e, s) => ({ ...s, boost: [1.9, 2.1, 2.25, 2.4, 2.55, 2.55, 2.55, 2.55, 2.5, 2.45, 2.35, 2.25, 2.15],
            timing: e.axis.map((r) => (r < 2500 ? 0 : r < 4500 ? 0.5 : 1.5)), afr: add(s.afr, -0.2), tq: 1050, shiftSpeed: 1 }) },
      ],
    },
    // 550d Mk2 (M550d): two high-pressure + two low-pressure turbos. Its old maps are the presets: stock, the bootmod3
    // flash, and the big-turbo build with and without it - those need the turbos, internals and gearbox to take it
    B57S: {
      fuel: 'diesel', name: 'B57D30S0 3.0 quad-turbo diesel I6', cyl: 6, maxRpm: 6800, pcpLimit: 260, tstat: 88,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000],
      boost: [0.5, 1.3, 1.9, 2.0, 2.0, 2.0, 1.95, 1.85, 1.75, 1.6, 1.45],
      rail: [900, 1500, 2000, 2300, 2500, 2500, 2500, 2500, 2450, 2400, 2350],
      lambda: [1.5, 1.4, 1.35, 1.35, 1.35, 1.35, 1.37, 1.4, 1.42, 1.45, 1.48],
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock quad-turbo', 'Two small high-pressure and two large low-pressure turbos: boost from just off idle, ~2.4 bar.'],
        ['big', 'Big turbos', 'Much larger turbos: ~4 bar and a huge top end - but they wake up late and build slowly.']],
      turbos: {
        stock: [0.7, 1.6, 2.2, 2.35, 2.4, 2.4, 2.35, 2.3, 2.2, 2.05, 1.9],
        big: [0.3, 0.8, 1.7, 2.7, 3.5, 3.95, 4.2, 4.2, 4.1, 3.9, 3.7],
      },
      krpm: { stock: 240, big: 175 },
      tq: 760, rod: 1000, trans: { name: 'ZF 8HP76', cap: 950, uprated: 1250, built: 1600 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory M550d calibration: 400 hp / 760 Nm.', needs: {}, make: (e, s) => s },
        { id: 'bm3', name: 'BM3 Stage 1', desc: 'bootmod3 flash on the stock turbos: more fuel, boost and advance. ~460 hp / 875 Nm.', needs: {},
          make: (e, s) => ({ ...s, iq: [108, 117, 117, 117, 117, 115, 112, 110, 108, 106, 104], boost: e.boost.map((b) => +(b * 1.15).toFixed(2)),
            soi: e.axis.map((r) => (r < 1500 ? 0.5 : 1.5)), rail: s.rail.map((r) => Math.min(2600, r + 100)), smoke: 1.1, tq: 875 }) },
        { id: 'big', name: 'Big turbos', desc: 'The big-turbo build: ~3.3 bar, forged internals, a built gearbox. ~580 hp / 1,300 Nm.',
          needs: { turbo: ['big'], internals: ['forged', 'built'], gasket: ['mls', 'oring'], trans: ['built'], intercooler: ['big'], chargepipe: ['alu'], radiator: ['race'], injectors: ['race'], pump: ['race'], lpfp: ['uprated'] },
          make: (e, s) => ({ ...s, iq: [140, 150, 165, 180, 182, 152, 134, 131, 131, 131, 131], boost: [0.3, 0.8, 1.7, 2.6, 3.3, 3.3, 3.3, 3.25, 3.15, 3.0, 2.85],
            soi: e.axis.map((r) => (r < 2000 ? 1 : 2)), rail: s.rail.map((r) => Math.min(2700, r + 200)), smoke: 1.04, tq: 1300, egr: false }) },
        { id: 'bigbm3', name: 'Big turbos + BM3', desc: 'The big-turbo build flashed with bootmod3: ~3.7 bar, fully built engine. ~660 hp / 1,400 Nm - cylinder pressure is the limit.',
          needs: { turbo: ['big'], internals: ['built'], gasket: ['oring'], trans: ['built'], intercooler: ['big'], chargepipe: ['alu'], radiator: ['race'], injectors: ['race'], pump: ['race'], lpfp: ['uprated'] },
          make: (e, s) => ({ ...s, iq: [150, 165, 185, 205, 210, 178, 155, 151, 151, 151, 151], boost: [0.3, 0.8, 1.7, 2.7, 3.4, 3.6, 3.7, 3.7, 3.6, 3.45, 3.25],
            soi: e.axis.map((r) => (r < 2000 ? 1 : 1.5)), rail: s.rail.map((r) => Math.min(2700, r + 200)), smoke: 1.02, tq: 1500, egr: false }) },
      ],
    },
    // 530e: the B48 in its gentle 184 PS tune, paired with the eDrive motor. The tune is the engine's; the hybrid
    // system's caps (252 PS / 420 Nm stock) follow what the engine makes. Its old maps are the presets
    B48: {
      fuel: 'petrol', name: 'B48B20 2.0 turbo I4', cyl: 4, maxRpm: 7400, tstat: 92,
      fuelHead: 1.35, // the 530i's injectors and pump, run at 184 PS
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.3, 0.95, 1.25, 1.3, 1.3, 1.3, 1.3, 1.25, 1.15, 1.05, 0.95, 0.85, 0.8],
      afr: [13.0, 12.8, 12.6, 12.5, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.8, 11.7],
      margin: [2.0, 1.4, 1.4, 1.6, 1.9, 2.2, 2.5, 2.8, 3.1, 3.4, 3.6, 3.8, 3.9],
      cylMargin: [0, 0.2, -0.2, -0.4],
      turboOpts: [['stock', 'Stock', 'Twin-scroll single turbo - the 530e runs it gently, it has ~2 bar in it.'],
        ['hybrid', 'Hybrid', 'Bigger compressor wheel: ~2.4 bar up top, a little more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big single', 'Big-turbo kit: ~2.65 bar and a strong top end, soft below 3,000 rpm - the motor fills the gap.', { sound: { turbo: 1.45 } }]],
      turbos: {
        stock: [0.45, 1.25, 1.75, 1.95, 2.05, 2.05, 2.05, 2.05, 2.0, 1.95, 1.9, 1.85, 1.8],
        hybrid: [0.3, 1.0, 1.6, 2.1, 2.35, 2.45, 2.5, 2.5, 2.45, 2.4, 2.35, 2.3, 2.2],
        big: [0.15, 0.45, 0.95, 1.5, 1.95, 2.3, 2.55, 2.65, 2.65, 2.6, 2.55, 2.45, 2.35],
      },
      krpm: { stock: 230, hybrid: 210, big: 175 },
      tq: 290, rod: 520, trans: { name: 'ZF 8HP eDrive', cap: 520, uprated: 700, built: 850 },
      // the eDrive side: the car reads these off T.hw. The motor makes min(its torque, the inverter's kW, what the
      // battery can deliver through the inverter); upgrades past stock add to the system's 252 PS / 420 Nm caps
      parts: [
        { k: 'motor', group: 'Hybrid', label: 'Electric motor', opts: [
          ['stock', '250 Nm', 'Factory permanent-magnet motor in the gearbox: 250 Nm from standstill, 140 km/h on electric.', { motorTq: 250, evMax: 140 }],
          ['rewound', 'Rewound', 'Rewound stator with more copper and stronger magnets: 300 Nm off the line.', { motorTq: 300, evMax: 140 }],
          ['hairpin', 'Hairpin', 'Hairpin-wound stator and a new rotor: 350 Nm and it spins to 160 km/h on electric. All of it goes through the gearbox clutch packs.', { motorTq: 350, evMax: 160 }]] },
        { k: 'inverter', group: 'Hybrid', label: 'Power electronics', opts: [
          ['stock', '83 kW', 'Factory IGBT inverter: 83 kW to the motor, ~92% efficient.', { motorKw: 83, invEff: 0.92 }],
          ['uprated', '110 kW', 'Uprated IGBT modules and busbars: 110 kW to the motor - the XtraBoost overboost, held flat out.', { motorKw: 110, invEff: 0.92 }],
          ['sic', '140 kW SiC', 'Silicon-carbide inverter: 140 kW and ~97% efficient - more range per kWh. The stock pack can\'t feed all of it.', { motorKw: 140, invEff: 0.97 }]] },
        { k: 'battery', group: 'Hybrid', label: 'HV battery', opts: [
          ['stock', '12 kWh', 'Factory pack under the rear seat: 12 kWh usable, ~125 kW out, 60 kW of regen in.', { battKwh: 12, battKw: 125, regenKw: 60, mass: 0 }],
          ['hd', 'High-discharge', 'Power cells in the same case: still 12 kWh, but ~180 kW out and 90 kW of regen in.', { battKwh: 12, battKw: 180, regenKw: 90, mass: 0 }],
          ['ext', '18 kWh', 'Denser cells: 18 kWh (~50% more electric range), ~150 kW out, 75 kW regen - and 35 kg heavier.', { battKwh: 18, battKw: 150, regenKw: 75, mass: 35 }]] },
        { k: 'charger', group: 'Hybrid', label: 'On-board charger', opts: [
          ['stock', '3.7 kW', 'Factory single-phase charger.', { chargeKw: 3.7 }],
          ['7kw', '7.4 kW', 'Bigger single-phase charger: twice as fast on the plug.', { chargeKw: 7.4 }],
          ['11kw', '11 kW', 'Three-phase charger: three times as fast on the plug.', { chargeKw: 11 }]] },
      ],
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory 530e calibration: 184 PS / 290 Nm from the engine - 252 PS / 420 Nm with the motor.', needs: {}, make: (e, s) => s },
        { id: 'xtraboost', name: 'XtraBoost', desc: 'The LCI calibration: boost held higher up, revs to 7,300. 292 PS with the motor, the same 420 Nm.', needs: {},
          make: (e, s) => ({ ...s, boost: [0.3, 0.95, 1.25, 1.3, 1.3, 1.3, 1.3, 1.35, 1.4, 1.4, 1.35, 1.3, 1.25], timing: e.axis.map((r) => (r < 4000 ? 0 : 0.5)),
            rev: 7300, shift: 7000 }) },
        { id: 'stage1', name: 'Stage 1', desc: '~1.85 bar held to the redline and more timing, on RON 98 with a bigger radiator: ~245 PS / 370 Nm from the engine, ~335 PS / 535 Nm with the motor.',
          needs: { fuel: ['98', '102', 'e85'], radiator: ['alu', 'race'] },
          make: (e, s) => ({ ...s, boost: [0.3, 1.1, 1.55, 1.75, 1.85, 1.85, 1.85, 1.85, 1.8, 1.75, 1.7, 1.65, 1.6], timing: e.axis.map((r) => (r < 3500 ? 0.5 : 1.5)),
            afr: add(s.afr, -0.2), tq: 400, rev: 7300, shift: 7000 }) },
      ],
    },
    // X1 xDrive20d (E84): the X1's own maps are the presets - Stage 1 is the remap it was dyno'd on (190 hp / 400 Nm)
    N47: {
      fuel: 'diesel', name: 'N47D20 2.0 diesel I4', cyl: 4, maxRpm: 5200, pcpLimit: 205, tstat: 88,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
      boost: [0.2, 0.75, 1.3, 1.45, 1.5, 1.5, 1.4, 1.25, 1.1],
      rail: [600, 1100, 1500, 1700, 1800, 1800, 1800, 1750, 1700],
      lambda: [1.5, 1.38, 1.32, 1.3, 1.3, 1.3, 1.32, 1.35, 1.38], // the stock N47 runs lean at full load - why a remap finds so much
      turboOpts: [['stock', 'Stock VGT', 'Small variable-geometry turbo: strong low down, chokes past ~2.2 bar.'],
        ['hybrid', 'Hybrid VGT', 'Bigger compressor and turbine in the stock housing: ~2.5 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big VGT', 'A 3.0-diesel-sized VGT on an adapter: ~2.95 bar and a big top end, lazy below 2,000 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race single', 'Ball-bearing race turbo on a tubular manifold: ~3.6 bar and a savage top end, almost nothing below 2,500 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [0.3, 1.0, 1.75, 2.15, 2.2, 2.2, 2.1, 1.95, 1.75],
        hybrid: [0.25, 0.8, 1.6, 2.2, 2.45, 2.5, 2.4, 2.25, 2.05],
        big: [0.15, 0.45, 1.1, 1.85, 2.5, 2.85, 2.95, 2.9, 2.8],
        race: [0.1, 0.3, 0.7, 1.3, 2.1, 2.9, 3.4, 3.6, 3.6],
      },
      krpm: { stock: 225, hybrid: 205, big: 180, race: 150 },
      bigIc: { ic: 0.89, soak: 2 }, // the X1's big core is a size up on the other diesels' (0.86 / 3)
      // steps past twin pumps; each brings its own lift pump (lp), replacing whatever the Lift pump part feeds
      pumpOpts: [['railkit', 'Race rail kit', 'Twin pumps, a bigger-bore rail and lines, and its own high-flow lift pump: holds rail pressure at ~2.7x the stock fuelling.', { pump: 2.7, lp: 2.9 }],
        ['billet', 'Billet 3,000 bar', 'Billet race pump and rail rated to 3,000 bar, with its own lift pump: holds rail pressure at ~3.2x the stock fuelling.', { pump: 3.2, lp: 3.4 }]],
      curveMax: { iq: 260, rail: 3000 }, // the editor reaches what the billet pump can feed
      tq: 311, rod: 480, trans: { name: 'ZF 6HP21', cap: 480, uprated: 650, built: 800 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory calibration: 152 hp / 311 Nm on the dyno, fuel cut at 4,200 rpm.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'The remap it was dyno\'d on: 190 hp / 400 Nm on factory hardware.', needs: {},
          make: (e, s) => ({ ...s, iq: [100, 112, 125, 132, 132, 129, 124, 120, 116], boost: [0.2, 0.85, 1.55, 1.75, 1.75, 1.75, 1.65, 1.5, 1.35],
            soi: [0, 0.5, 1, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], rail: s.rail.map((r) => Math.min(1900, r + 100)), smoke: 1.08, tq: 400, rev: 4850, shift: 4450 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Downpipe, open intake, bigger intercooler and radiator, EGR + DPF delete, uprated injectors and pump, ~2 bar: ~220 hp / 460 Nm.',
          needs: { downpipe: ['delete'], intake: ['open'], intercooler: ['big'], chargepipe: ['alu'], radiator: ['alu', 'race'], egr: ['blank'], injectors: ['uprated'], pump: ['uprated'] },
          make: (e, s) => ({ ...s, iq: [100, 122, 142, 152, 154, 154, 152, 148, 142], boost: [0.2, 0.95, 1.8, 2.0, 2.0, 2.0, 1.9, 1.75, 1.55],
            soi: [0, 1, 1.5, 2, 2, 2, 2, 2, 2], rail: s.rail.map((r) => Math.min(2000, r + 200)), smoke: 1.04, tq: 462, rev: 4900, shift: 4500, egr: false, dpf: false }) },
        // also stretches the fuel editor past 180%, which the big turbo's air needs
        { id: 'stage3', name: 'Stage 3', desc: 'Big VGT, race injectors and twin pumps, a built engine and gearbox: ~2.7 bar and ~200% fuel. ~305 hp / 535 Nm.',
          needs: { turbo: ['big'], internals: ['built'], gasket: ['mls', 'oring'], trans: ['built'], intercooler: ['big'], chargepipe: ['alu'], radiator: ['race'],
            downpipe: ['delete'], intake: ['open'], egr: ['blank'], injectors: ['race'], pump: ['race', 'railkit', 'billet'], lpfp: ['uprated'] },
          make: (e, s) => ({ ...s, iq: [100, 115, 135, 170, 200, 195, 195, 195, 205], boost: [0.2, 0.5, 1.1, 1.8, 2.3, 2.6, 2.7, 2.65, 2.55],
            soi: [0, 1, 1.5, 2, 2, 2, 2, 2, 2], rail: s.rail.map((r) => Math.min(2050, r + 250)), smoke: 1.08, tq: 560, rev: 5200, shift: 4800, egr: false, dpf: false }) },
      ],
    },
    // 911 GT3 RS (992): the 4.0 naturally aspirated flat-six, 13.3:1 and 9,000 rpm. Its "stock" turbo is none - no
    // boost, so the boost map does nothing - and a twin-turbo kit goes on like any turbo upgrade; it only lives with
    // low-compression internals, intercoolers and a lot more fuel. na: knock comes with load, not boost
    GT3: {
      fuel: 'petrol', name: '4.0 NA flat-six', cyl: 6, maxRpm: 9400, tstat: 92, na: true,
      axis: [1000, 2000, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000],
      boost: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      afr: [13.0, 12.9, 12.8, 12.8, 12.7, 12.7, 12.7, 12.6, 12.6, 12.6, 12.6, 12.5, 12.5, 12.5, 12.5],
      // written for RON 98 (Porsche's spec): on 95 it's knock-limited around peak torque - a little less power
      margin: [0.6, 0.4, 0, -0.2, -0.3, -0.3, -0.2, 0, 0.3, 0.6, 0.9, 1.1, 1.3, 1.4, 1.5],
      cylMargin: [0, 0.2, -0.2, 0, -0.3, -0.4],
      turboOpts: [['stock', 'None (NA)', 'Naturally aspirated through six throttle bodies: no turbo, so the boost map does nothing.', { sound: { turbo: 0 } }],
        ['twin', 'Twin-turbo kit', 'A turbo per bank on new headers: ~1.2 bar from 5,000 rpm. Needs low-compression internals, intercoolers and far more fuel.'],
        ['big', 'Big twin kit', 'Larger twins: ~1.65 bar and an enormous top end, but little below 4,500 rpm.', { sound: { turbo: 1.3 } }]],
      turbos: {
        stock: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        twin: [0.05, 0.25, 0.6, 0.85, 1.05, 1.15, 1.2, 1.2, 1.2, 1.15, 1.1, 1.05, 1.0, 0.95, 0.9],
        big: [0, 0.1, 0.3, 0.5, 0.75, 1.0, 1.25, 1.45, 1.6, 1.65, 1.65, 1.6, 1.55, 1.5, 1.45],
      },
      krpm: { stock: 0, twin: 190, big: 160 },
      tq: 465, rod: 700, trans: { name: 'PDK 7-speed', cap: 700, uprated: 900, built: 1100, fly: true },
      no: ['exhmani'], // a turbo kit brings its own headers
      // the parts that read wrong on an NA engine: a turbo build's plumbing isn't there until a kit is, and the tank
      // holds Super Plus as delivered
      swap: {
        intercooler: { opts: [['stock', 'None', 'Nothing to cool on the NA engine. With a turbo kit the charge goes in straight off the compressors - hot.', { ic: 0, soak: 0 }],
          ['kit', 'Kit cores', 'Air-to-air cores behind the rear intakes, as on a 911 Turbo: what a turbo build needs.', { ic: 0.8, soak: 6 }],
          ['big', 'Big cores', 'Larger cores: cooler, steadier intake temps over repeated pulls.', { ic: 0.88, soak: 3 }],
          ['race', 'Race cores', 'Competition cores with water spray: the coolest, steadiest charge a turbo build can have.', { ic: 0.93, soak: 2 }],
          ['pro', 'Water-to-air cores', 'Air-to-water cores with a front heat exchanger and twin pumps, as on the GT2 RS Weissach: no heat-soak.', { ic: 0.95, soak: 1.5 }]] },
        chargepipe: { opts: [['stock', 'Kit pipes', 'The turbo kit\'s own silicone and plastic pipes (nothing on the NA engine): hard pulls on high boost fatigue them until one splits.'],
          ['alu', 'Aluminium', 'Aluminium pipes and silicone couplers: hold any boost and barely age.', { cpWear: 0.08 }]] },
        diverter: { opts: [['stock', 'Kit diaphragm', 'The turbo kit\'s diaphragm valves (nothing on the NA engine): high boost tears them and they bleed boost.'],
          ['piston', 'Uprated piston', 'Billet piston valves: hold any boost, a crisper whoosh, practically never wear.', { dvWear: 0.1, sound: { turbo: 1.05 } }]] },
        intake: { opts: [['stock', 'Stock', 'Carbon airbox feeding the six throttle bodies.'],
          ['open', 'Race intake', 'Freer filter and a bigger plenum: +1.5% flow up top and a louder induction howl.', { flow: 0.015, iat: 1, sound: { intake: 1.3, turbo: 1.15 } }]] },
        downpipe: { label: 'Headers & cats', opts: [['stock', 'Stock', 'Factory stainless headers with their catalysts.'],
          ['sport', 'Sport cats', '200-cell cats: +2.5% flow and cooler exhaust - a turbo kit spools sooner.', { flow: 0.025, egt: -15, spool: -100, sound: { ex: 1.15, turbo: 1.1 } }],
          ['catless', 'Race headers', 'Equal-length race headers, no cats: +4% flow, the loudest. Off-road only - the cat monitor flags P0420.', { flow: 0.04, egt: -25, spool: -150, sound: { ex: 1.3, turbo: 1.2 }, catless: true }]] },
        fuel: { opts: [['98', 'RON 98', 'Super Plus: what Porsche specifies for the GT3, and what the stock map is written for.', { octane: 2, k: 1 }],
          ['95', 'RON 95', 'Regular premium: allowed, but the stock map is knock-limited on it around peak torque - a little less power.', { octane: 0, k: 1 }],
          ['102', 'RON 102', 'Race fuel: ~5° more margin than RON 95 - what a turbo build on the stock fuel system runs.', { octane: 5, k: 1 }],
          ['e85', 'E85', 'Ethanol: knocks like ~RON 105 and its ~3x latent heat cools the charge ~10 °C, but it needs ~30% more fuel flow (~25% less range) than a turbo build\'s pumps give. With a flex sensor the ECU adds timing.', { octane: 7, k: 1.3, iat: -10, adv: 5 }]] },
      },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory GT3 RS calibration: 525 hp / 465 Nm, 9,000 rpm, no speed limiter.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU flash with sport cats on RON 98: more timing up top and 9,200 rpm. ~545 hp / 480 Nm.', needs: { downpipe: ['sport', 'catless'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, timing: e.axis.map((r) => (r < 4000 ? 0.5 : 1.5)), rev: 9200, shift: 9050, tq: 490 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Race headers and intake, fast-road cams on uprated springs and an alloy radiator, 9,400 rpm: ~585 hp / 515 Nm.',
          needs: { downpipe: ['catless'], intake: ['open'], cams: ['fast', 'race'], springs: ['uprated', 'titanium'], radiator: ['alu', 'race'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, timing: e.axis.map((r) => (r < 4000 ? 0.5 : 1.5)), afr: add(s.afr, -0.1), rev: 9400, shift: 9250, tq: 540, dpf: false }) }, // cat monitor off for the race headers
        { id: 'twin', name: 'Twin-turbo', desc: 'The twin-turbo kit at ~0.7 bar on RON 102: built low-compression engine, intercoolers, port injection, uprated pumps, gearbox packs and a race radiator. ~850 hp / 750 Nm.',
          needs: { turbo: ['twin', 'big'], internals: ['built'], gasket: ['mls', 'oring'], intercooler: ['kit', 'big'], chargepipe: ['alu'], diverter: ['piston'],
            injection: ['port'], hpfp: ['uprated'], lpfp: ['uprated'], fuel: ['102'], trans: ['uprated', 'built'], radiator: ['race'] },
          make: (e, s) => ({ ...s, boost: e.turbos.twin.map((c) => +Math.min(0.7, c * 0.95).toFixed(2)), afr: e.axis.map((r) => (r < 3000 ? 12.6 : 11.7)),
            tq: 850, rev: 8600, shift: 8400, shiftSpeed: 1 }) },
        { id: 'bigtwin', name: 'Big twins', desc: 'The big twin kit at ~0.9 bar on RON 102 with everything built: ~960 hp / 850 Nm. Runs hot flat out even on the race radiator.',
          needs: { turbo: ['big'], internals: ['built'], gasket: ['oring'], intercooler: ['big'], chargepipe: ['alu'], diverter: ['piston'],
            injection: ['port'], hpfp: ['uprated'], lpfp: ['uprated'], fuel: ['102'], trans: ['built'], radiator: ['race'] },
          make: (e, s) => ({ ...s, boost: e.turbos.big.map((c) => +Math.min(0.9, c * 0.95).toFixed(2)), afr: e.axis.map((r) => (r < 3000 ? 12.6 : 11.8)),
            tq: 1050, rev: 8600, shift: 8400, shiftSpeed: 1 }) },
      ],
    },
    // 335i (E90 LCI): the N55 3.0 straight-six on one twin-scroll turbo, Valvetronic and direct injection - the stock
    // map runs ~0.85 bar and tapers up top; the petrol presets (stage 1-3) build on it
    N55: {
      fuel: 'petrol', name: 'N55B30 3.0 turbo I6', cyl: 6, maxRpm: 7200, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.35, 0.8, 0.85, 0.85, 0.85, 0.85, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55],
      afr: [13.0, 12.8, 12.6, 12.5, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.8, 11.7],
      margin: [1.4, 0.8, 0.8, 1.0, 1.3, 1.6, 1.9, 2.2, 2.5, 2.8, 3.0, 3.2, 3.3],
      cylMargin: [0, 0.2, 0, -0.3, -0.2, -0.6], // cylinder 6 runs hottest
      turbos: {
        stock: [0.45, 1.0, 1.15, 1.2, 1.2, 1.2, 1.15, 1.1, 1.05, 1.0, 0.95, 0.9, 0.85],
        hybrid: [0.3, 0.8, 1.2, 1.5, 1.65, 1.7, 1.7, 1.65, 1.6, 1.55, 1.45, 1.35, 1.25],
        big: [0.1, 0.35, 0.75, 1.2, 1.6, 1.95, 2.15, 2.2, 2.2, 2.15, 2.1, 2.0, 1.9],
        race: [0.05, 0.2, 0.45, 0.85, 1.3, 1.8, 2.25, 2.55, 2.65, 2.65, 2.6, 2.5, 2.35],
      },
      krpm: { stock: 220, hybrid: 200, big: 165, race: 145 },
      tq: 400, rod: 600, trans: { name: 'ZF 6HP21', cap: 500, uprated: 650, built: 800 },
      swap: { // the E9x has an air-to-air front-mount, not the B58's water-to-air
        intercooler: { opts: [['stock', 'Stock', 'Front-mounted air-to-air: heat-soaks over repeated pulls.', { ic: 0.8, soak: 10 }],
          ['big', 'Big front-mount', 'Larger stepped core: cooler, steadier intake temps.', { ic: 0.9, soak: 4 }],
          ['race', 'Race front-mount', 'Competition bar-and-plate core, as deep as the bumper takes: the coolest charge, barely heat-soaks.', { ic: 0.94, soak: 2.5 }],
          ['pro', 'Water-to-air kit', 'Air-to-water chargecooler with its own pump and front heat exchanger: the coolest charge, no heat-soak.', { ic: 0.96, soak: 1.8 }]] },
      },
    },
    // NSX-R (NA1): the C30A 3.0 V6, balanced and blueprinted - DOHC VTEC on both cams (the high-lift lobes from
    // 5,800 rpm, which the car page runs), titanium rods, sequential port injection, 10.2:1 and an 8,000 redline.
    // NA like the GT3: the boost map does nothing until the supercharger kit goes on
    C30A: {
      fuel: 'petrol', name: 'C30A 3.0 VTEC V6', cyl: 6, maxRpm: 8600, tstat: 92, na: true,
      axis: [1000, 2000, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000],
      boost: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      afr: [13.2, 13.0, 12.9, 12.8, 12.8, 12.7, 12.7, 12.6, 12.6, 12.6, 12.5, 12.5, 12.5, 12.5, 12.5],
      // written for Japanese high-octane (RON 98-100): on 95 it gives up a little around peak torque
      margin: [0.8, 0.6, 0.2, 0, -0.1, -0.1, 0, 0.2, 0.5, 0.8, 1.0, 1.2, 1.4, 1.5, 1.5],
      cylMargin: [0, 0.2, -0.2, 0, -0.3, -0.4],
      turboLabel: 'Forced induction',
      turboOpts: [['stock', 'None (NA)', 'Naturally aspirated through the six-runner VVIS plenum: no boost, so the boost map does nothing.', { sound: { turbo: 0 } }],
        ['sc', 'Supercharger kit', 'Centrifugal supercharger off the crank: boost climbs with the revs to ~0.6 bar at 8,000. Needs bigger injectors, a pump, an intercooler and a stronger clutch.', { sound: { turbo: 0.7 } }],
        ['sc2', 'High-boost SC', 'A bigger head unit on a smaller pulley: ~0.9 bar by 8,000 - the boost (and the heat) of a turbo, still linear with the revs.', { sound: { turbo: 0.85 } }]],
      turbos: {
        stock: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        sc: [0.02, 0.06, 0.12, 0.16, 0.2, 0.25, 0.3, 0.35, 0.41, 0.47, 0.53, 0.58, 0.63, 0.66, 0.68],
        sc2: [0.03, 0.08, 0.17, 0.22, 0.28, 0.35, 0.42, 0.49, 0.57, 0.66, 0.74, 0.81, 0.88, 0.92, 0.95],
      },
      krpm: { stock: 0, sc: 52, sc2: 58 },
      tq: 300, rod: 460, trans: { name: 'Honda 5-speed manual', cap: 380, uprated: 480, built: 600, fly: true },
      no: ['exhmani', 'diinj', 'wastegate'], // headers, port injection only, and a supercharger's boost comes off its pulley
      // the parts that read wrong on this engine: a kit's plumbing isn't there until the kit is, it's port-injected,
      // and the gearbox is a manual
      swap: {
        intercooler: { opts: [['stock', 'None', 'Nothing to cool on the NA engine. With the supercharger the charge goes in hot.', { ic: 0, soak: 0 }],
          ['kit', 'Kit core', 'Air-to-air core in the side intake: what the supercharger needs.', { ic: 0.75, soak: 8 }],
          ['big', 'Big core', 'Larger core with its own fan: cooler, steadier intake temps.', { ic: 0.85, soak: 4 }],
          ['race', 'Race core', 'Air-to-water race core with its own pump and front radiator: the coolest charge, barely heat-soaks.', { ic: 0.9, soak: 2.5 }],
          ['pro', 'Twin race cores', 'Two air-to-water cores, a bigger front radiator and a spray bar: the coolest charge, no heat-soak.', { ic: 0.93, soak: 2 }]] },
        chargepipe: { opts: [['stock', 'Kit pipes', 'The supercharger kit\'s own silicone pipes (nothing on the NA engine): hard pulls on high boost fatigue them until one splits.'],
          ['alu', 'Aluminium', 'Aluminium pipes and silicone couplers: hold any boost and barely age.', { cpWear: 0.08 }]] },
        diverter: { label: 'Bypass valve', opts: [['stock', 'Kit diaphragm', 'The supercharger kit\'s bypass valve (nothing on the NA engine): high boost tears it and it bleeds boost.'],
          ['piston', 'Uprated piston', 'Billet piston valve: holds any boost, practically never wears.', { dvWear: 0.1, sound: { turbo: 1.05 } }]] },
        intake: { opts: [['stock', 'Stock', 'Airbox into the VVIS plenum: a second chamber opens at 4,800 rpm.'],
          ['open', 'Race intake', 'Freer filter and a bigger throttle body: +1.5% flow up top and a much louder VTEC howl.', { flow: 0.015, iat: 1, sound: { intake: 1.35, turbo: 1.1 } }]] },
        downpipe: { label: 'Headers & cats', opts: [['stock', 'Stock', 'Factory stainless headers into the cats and the NSX-R\'s light muffler.'],
          ['sport', 'Sport cats', 'High-flow cats: +2.5% flow and cooler exhaust.', { flow: 0.025, egt: -15, spool: -100, sound: { ex: 1.15, turbo: 1.1 } }],
          ['catless', 'Race headers', 'Equal-length race headers, no cats: +4% flow, the loudest. Off-road only - the cat monitor flags P0420.', { flow: 0.04, egt: -25, spool: -150, sound: { ex: 1.3, turbo: 1.2 }, catless: true }]] },
        injection: { label: 'Injectors', opts: [['stock', 'Stock', 'Sequential port injection: ~40% headroom over the stock fuelling.', { fuelCap: 1.4 }],
          ['port', 'Big injectors', 'Higher-flow injectors: ~70% more fuel - what the supercharger and E85 need.', { fuelCap: 1.4, port: 0.7 }],
          ['xl', 'Race injectors', '1,300 cc race injectors: ~120% more fuel - the high-boost supercharger on E85. Unscaled on the stock map they flood it.', { fuelCap: 1.4, port: 1.2 }],
          ['xxl', 'Twin-injector rails', 'A second injector per cylinder on its own rail: ~180% more fuel - big boost on E85. Needs a big feed pump.', { fuelCap: 1.4, port: 1.8 }]] },
        hpfp: { label: 'Fuel pump', opts: [['stock', 'Stock', 'In-tank pump at 3 bar: ~25% headroom over the stock fuelling.', { pump: 1.25 }],
          ['uprated', 'Uprated', 'High-flow in-tank pump: holds pressure at ~60% more flow.', { pump: 1.6 }],
          ['race', 'Twin race pumps', 'Two high-flow pumps on a surge tank: hold pressure at ~2.1x the stock flow.', { pump: 2.1 }]] },
        trans: { label: 'Clutch & gearbox', opts: [['stock', 'Stock', 'Twin-plate clutch on the close-ratio 5-speed: slips once the torque passes its rating.'],
          ['uprated', 'Uprated clutch', 'Heavier clamp and sintered plates: holds far more torque and shifts ~15% quicker.', { trans: 'uprated', shift: 0.85 }],
          ['built', 'Built', 'Racing twin-plate clutch and dog-ring gears: holds the most and shifts ~30% quicker, but it grabs and wears ~50% faster on the road.', { trans: 'built', transWear: 1.5, shift: 0.7 }],
          ['race', 'Race', 'Triple-plate sintered clutch and a dog-engagement box: ~25% more than Built and shifts ~45% quicker, but it chatters and wears twice as fast on the road.', { trans: 'race', transWear: 2, shift: 0.55 }],
          ['pro', 'Sequential', 'Sequential straight-cut dog box with a carbon triple-plate clutch: ~60% over Built and shifts ~50% quicker, but it whines, chatters and wears ~2.5x as fast on the road.', { trans: 'pro', transWear: 2.5, shift: 0.5 }]] },
        fuel: { opts: [['98', 'RON 98', 'Japanese high-octane premium: what the NSX-R\'s map is written for.', { octane: 2, k: 1 }],
          ['95', 'RON 95', 'Regular premium: allowed, but knock-limited around peak torque - a little less power.', { octane: 0, k: 1 }],
          ['102', 'RON 102', 'Race fuel: ~5° more margin than RON 95 - what a supercharged build on stock internals runs.', { octane: 5, k: 1 }],
          ['e85', 'E85', 'Ethanol: knocks like ~RON 105 and its ~3x latent heat cools the charge ~10 °C, but it needs ~30% more fuel flow (~25% less range) than the stock injectors give. Only a few % on an NA engine; rough cold starts in winter.', { octane: 7, k: 1.3, iat: -10, adv: 5 }]] },
      },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory NSX-R calibration: 280 PS / 294 Nm, VTEC at 5,800, fuel cut at 8,300.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU reflash with sport cats on RON 98: more timing up top and an 8,500 rpm cut. ~290 PS / 300 Nm.', needs: { downpipe: ['sport', 'catless'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, timing: e.axis.map((r) => (r < 4000 ? 0.5 : 1.5)), rev: 8500, shift: 8200, tq: 310 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Race headers and intake, fast-road cams on uprated springs and an alloy radiator, 8,800 rpm: ~310 PS / 305 Nm.',
          needs: { downpipe: ['catless'], intake: ['open'], cams: ['fast', 'race'], springs: ['uprated', 'titanium'], radiator: ['alu', 'race'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, timing: e.axis.map((r) => (r < 4000 ? 0.5 : 1.5)), afr: add(s.afr, -0.1), rev: 8800, shift: 8500, tq: 320, dpf: false }) }, // cat monitor off for the race headers
        { id: 'sc', name: 'Supercharged', desc: 'The supercharger kit at ~0.5 bar on RON 98: big injectors, uprated pumps, an intercooler, alloy pipes and an uprated clutch. ~400 PS / 360 Nm.',
          needs: { turbo: ['sc'], injection: ['port'], hpfp: ['uprated'], lpfp: ['uprated'], intercooler: ['kit', 'big'], chargepipe: ['alu'], diverter: ['piston'], trans: ['uprated', 'built'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.turbos.sc.map((c) => +Math.min(0.5, c * 0.95).toFixed(2)), afr: e.axis.map((r) => (r < 3000 ? 12.6 : 11.8)), tq: 380, rev: 8300, shift: 8000 }) },
      ],
    },
    // M5 (E60): the S85B50 5.0 V10 - ten individual throttle bodies, 12:1, double-VANOS, a dry-sump-style oil system,
    // 507 PS at 7,750 and an 8,250 governor (the car page raises the fuel cut to 9,500). NA like the NSX-R: the boost map
    // does nothing until the supercharger kit (an ESS-style centrifugal VT2) goes on. What holds a big tune back is the
    // SMG III's single-plate clutch and the V10's rod bearings
    S85: {
      fuel: 'petrol', name: 'S85B50 5.0 V10', cyl: 10, maxRpm: 9700, tstat: 92, na: true,
      axis: [1000, 2000, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000, 9500],
      boost: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      afr: [13.2, 13.0, 12.9, 12.8, 12.8, 12.7, 12.7, 12.6, 12.6, 12.6, 12.5, 12.5, 12.5, 12.5, 12.4, 12.4],
      // written for RON 98: 12:1 on 95 is knock-limited from 3,000 to peak torque
      margin: [0.8, 0.5, 0.1, -0.1, -0.2, -0.2, -0.1, 0.1, 0.3, 0.6, 0.9, 1.1, 1.3, 1.4, 1.5, 1.5],
      cylMargin: [0, 0.2, -0.1, 0, -0.3, 0.1, 0, -0.2, 0.1, -0.4], // the back cylinders of each bank run hottest
      turboLabel: 'Forced induction',
      turboOpts: [['stock', 'None (NA)', 'Naturally aspirated through ten individual throttle bodies: no boost, so the boost map does nothing.', { sound: { turbo: 0 } }],
        ['sc', 'Supercharger kit', 'Centrifugal supercharger off the crank: boost climbs with the revs to ~0.6 bar at 8,500. Needs bigger injectors, a pump, an intercooler and a stronger clutch.', { sound: { turbo: 0.7 } }],
        ['sc2', 'High-boost SC', 'The bigger head unit on a smaller pulley: ~0.85 bar by 8,500 - near 800 PS on a built V10, and a lot more heat.', { sound: { turbo: 0.85 } }]],
      turbos: {
        stock: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        sc: [0.02, 0.05, 0.1, 0.13, 0.16, 0.2, 0.24, 0.28, 0.33, 0.38, 0.43, 0.48, 0.53, 0.57, 0.6, 0.62],
        sc2: [0.03, 0.07, 0.14, 0.18, 0.22, 0.28, 0.34, 0.39, 0.46, 0.53, 0.6, 0.67, 0.74, 0.8, 0.84, 0.87],
      },
      krpm: { stock: 0, sc: 55, sc2: 60 },
      tq: 520, rod: 700, trans: { name: 'Getrag SMG III 7-speed', cap: 600, uprated: 760, built: 900, fly: true },
      no: ['exhmani', 'diinj', 'wastegate'],
      swap: {
        intercooler: { opts: [['stock', 'None', 'Nothing to cool on the NA engine. With the supercharger the charge goes in hot.', { ic: 0, soak: 0 }],
          ['kit', 'Kit core', 'Air-to-water core in the V: what the supercharger needs.', { ic: 0.75, soak: 8 }],
          ['big', 'Big core', 'Larger core with its own pump: cooler, steadier intake temps.', { ic: 0.85, soak: 4 }],
          ['race', 'Race core', 'Twin-pass race core, a bigger pump and a front heat exchanger: the coolest charge, barely heat-soaks.', { ic: 0.9, soak: 2.5 }],
          ['pro', 'Twin race cores', 'One race core per bank, twin pumps and a stacked front heat exchanger: the coolest charge, no heat-soak.', { ic: 0.93, soak: 2 }]] },
        chargepipe: { opts: [['stock', 'Kit pipes', 'The supercharger kit\'s own silicone pipes (nothing on the NA engine): hard pulls on high boost fatigue them until one splits.'],
          ['alu', 'Aluminium', 'Aluminium pipes and silicone couplers: hold any boost and barely age.', { cpWear: 0.08 }]] },
        diverter: { label: 'Bypass valve', opts: [['stock', 'Kit diaphragm', 'The supercharger kit\'s bypass valve (nothing on the NA engine): high boost tears it and it bleeds boost.'],
          ['piston', 'Uprated piston', 'Billet piston valve: holds any boost, practically never wears.', { dvWear: 0.1, sound: { turbo: 1.05 } }]] },
        intake: { opts: [['stock', 'Stock', 'Carbon airbox feeding ten individual throttle bodies.'],
          ['open', 'Race intake', 'Freer filters and a carbon plenum: +1.5% flow up top and a louder V10 howl.', { flow: 0.015, iat: 1, sound: { intake: 1.35, turbo: 1.1 } }]] },
        downpipe: { label: 'Headers & cats', opts: [['stock', 'Stock', 'Factory 5-into-1 headers into the four cats.'],
          ['sport', 'Sport cats', '200-cell cats: +2.5% flow and cooler exhaust.', { flow: 0.025, egt: -15, spool: -100, sound: { ex: 1.15, turbo: 1.1 } }],
          ['catless', 'Race headers', 'Equal-length race headers, no cats: +4% flow and a Formula 1 shriek. Off-road only - the cat monitor flags P0420.', { flow: 0.04, egt: -25, spool: -150, sound: { ex: 1.3, turbo: 1.2 }, catless: true }]] },
        injection: { label: 'Injectors', opts: [['stock', 'Stock', 'Sequential port injection: ~40% headroom over the stock fuelling.', { fuelCap: 1.4 }],
          ['port', 'Big injectors', 'Higher-flow injectors: ~70% more fuel - what the supercharger and E85 need.', { fuelCap: 1.4, port: 0.7 }],
          ['xl', 'Race injectors', '1,300 cc race injectors: ~120% more fuel - the high-boost supercharger on E85. Unscaled on the stock map they flood it.', { fuelCap: 1.4, port: 1.2 }],
          ['xxl', 'Twin-injector rails', 'A second injector per cylinder on its own rail: ~180% more fuel - big boost on E85. Needs a big feed pump.', { fuelCap: 1.4, port: 1.8 }]] },
        hpfp: { label: 'Fuel pump', opts: [['stock', 'Stock', 'In-tank pumps at 5 bar: ~25% headroom over the stock fuelling.', { pump: 1.25 }],
          ['uprated', 'Uprated', 'High-flow in-tank pumps: hold pressure at ~60% more flow.', { pump: 1.6 }],
          ['race', 'Race pumps', 'Twin race pumps on a surge tank: hold pressure at ~2.1x the stock flow.', { pump: 2.1 }]] },
        trans: { label: 'Clutch & gearbox', opts: [['stock', 'Stock', 'The SMG III\'s single-plate clutch: slips once the torque passes its rating.'],
          ['uprated', 'Uprated clutch', 'A twin-disc clutch and an SMG pump flash: holds far more torque and shifts ~15% quicker.', { trans: 'uprated', shift: 0.85 }],
          ['built', 'Built', 'Race twin-disc, uprated synchros and a race SMG map: holds the most and shifts ~30% quicker, but grabs and wears ~50% faster on the road.', { trans: 'built', transWear: 1.5, shift: 0.7 }],
          ['race', 'Race', 'Triple-disc race clutch, a straight-cut dog box behind it and a race SMG pump: ~25% more than Built and shifts ~45% quicker, harsh and wears twice as fast on the road.', { trans: 'race', transWear: 2, shift: 0.55 }],
          ['pro', 'Sequential', 'Sequential dog box on the SMG hydraulics with a carbon quad-plate clutch: ~60% over Built and shifts ~50% quicker, brutal and wears ~2.5x as fast on the road.', { trans: 'pro', transWear: 2.5, shift: 0.5 }]] },
        fuel: { opts: [['98', 'RON 98', 'Super Plus: what BMW M specifies for the S85, and what the stock map is written for.', { octane: 2, k: 1 }],
          ['95', 'RON 95', 'Regular premium: allowed, but 12:1 on it is knock-limited around peak torque - a little less power.', { octane: 0, k: 1 }],
          ['102', 'RON 102', 'Race fuel: ~5° more margin than RON 95 - what a supercharged build on stock internals runs.', { octane: 5, k: 1 }],
          ['e85', 'E85', 'Ethanol: knocks like ~RON 105 and its ~3x latent heat cools the charge ~10 °C, but it needs ~30% more fuel flow (~25% less range) than the stock injectors give. Only a few % on an NA engine; rough cold starts in winter.', { octane: 7, k: 1.3, iat: -10, adv: 5 }]] },
      },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory M5 calibration: 507 PS / 520 Nm, fuel cut at 9,500 (raised from the 8,250 governor).', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU reflash with sport cats on RON 98: more timing up top. ~525 PS / 535 Nm.', needs: { downpipe: ['sport', 'catless'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, timing: e.axis.map((r) => (r < 4000 ? 0.5 : 1.5)), tq: 540 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Race headers and intake, fast-road cams on uprated valve springs and an alloy radiator, 9,700 rpm: ~555 PS / 550 Nm.',
          needs: { downpipe: ['catless'], intake: ['open'], cams: ['fast', 'race'], springs: ['uprated', 'titanium'], radiator: ['alu', 'race'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, timing: e.axis.map((r) => (r < 4000 ? 0.5 : 1.5)), afr: add(s.afr, -0.1), rev: 9700, shift: 8400, tq: 560, dpf: false }) }, // cat monitor off for the race headers
        { id: 'sc', name: 'Supercharged', desc: 'The supercharger kit at ~0.5 bar on RON 98: big injectors, uprated pumps, an intercooler, alloy pipes and a twin-disc clutch. ~660 PS / 640 Nm.',
          needs: { turbo: ['sc'], injection: ['port'], hpfp: ['uprated'], lpfp: ['uprated'], intercooler: ['kit', 'big'], chargepipe: ['alu'], diverter: ['piston'], trans: ['uprated', 'built'], fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.turbos.sc.map((c) => +Math.min(0.5, c * 0.95).toFixed(2)), afr: e.axis.map((r) => (r < 3000 ? 12.6 : 11.8)), tq: 660, rev: 9000, shift: 8000 }) },
      ],
    },
    // GT-R NISMO (R35, MY17+): the VR38DETT 3.8 twin-turbo V6, each one built by hand by a single takumi. The NISMO runs
    // the GT3 race car's IHI turbos (bigger compressor wheels) at ~1.05 bar for 600 PS / 652 Nm; port injection, plasma-
    // sprayed bores. What holds a tune back is the GR6 dual-clutch transaxle's clutch packs
    VR38: {
      fuel: 'petrol', name: 'VR38DETT 3.8 twin-turbo V6', cyl: 6, maxRpm: 7600, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.2, 0.5, 0.8, 1.0, 1.05, 1.05, 1.05, 1.05, 1.05, 1.0, 0.98, 0.95, 0.9],
      afr: [13.0, 12.7, 12.4, 12.1, 11.9, 11.8, 11.7, 11.6, 11.5, 11.4, 11.3, 11.3, 11.2],
      margin: [1.6, 1.1, 0.9, 1.0, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 2.9, 3.1, 3.2],
      cylMargin: [0, -0.2, 0.1, -0.3, 0.2, -0.4], // the rear pair runs hottest
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'NISMO GT3 twins', 'IHI twins with the GT3 race car\'s bigger compressor wheels: good for ~1.6 bar before they run out of breath.'],
        ['hybrid', 'Hybrid twins', 'Bigger billet compressor wheels in the stock housings: ~2 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big twins', 'Big-turbo kit: ~2.4 bar and an enormous top end, soft below 3,500 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race twins', 'Drag-spec ball-bearing twins on tubular manifolds: ~2.8 bar and a 1,500 PS top end, nothing below 4,000 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [0.3, 0.75, 1.15, 1.45, 1.6, 1.65, 1.65, 1.65, 1.6, 1.55, 1.5, 1.45, 1.35],
        hybrid: [0.2, 0.55, 0.95, 1.4, 1.75, 1.95, 2.0, 2.0, 1.95, 1.9, 1.85, 1.75, 1.65],
        big: [0.1, 0.25, 0.55, 0.95, 1.4, 1.8, 2.15, 2.35, 2.4, 2.4, 2.35, 2.3, 2.2],
        race: [0.05, 0.15, 0.35, 0.65, 1.05, 1.5, 1.95, 2.35, 2.65, 2.8, 2.8, 2.75, 2.6],
      },
      krpm: { stock: 185, hybrid: 170, big: 150, race: 135 },
      tq: 652, rod: 950, trans: { name: 'GR6 dual-clutch', cap: 780, uprated: 1000, built: 1300, fly: true },
      no: ['diinj'], // port-injected: its injectors are the Injectors part
      // its own wording: air-to-air front-mounts, two intakes and downpipes, port injection, in-tank pumps, recirculating valves, the GR6
      swap: {
        intercooler: { opts: [['stock', 'Stock', 'Front-mounted air-to-air cores: heat-soak a little over repeated pulls.', { ic: 0.8, soak: 10 }],
          ['big', 'Big front-mount', 'Larger race cores: cooler, steadier intake temps.', { ic: 0.9, soak: 4 }],
          ['race', 'Race front-mount', 'One huge bar-and-plate core across the nose: the coolest charge, barely heat-soaks.', { ic: 0.94, soak: 2.5 }],
          ['pro', 'Water-to-air kit', 'Air-to-water chargecoolers, twin pumps and a front heat exchanger, as on the drag cars: the coolest charge, no heat-soak.', { ic: 0.96, soak: 1.8 }]] },
        intake: { opts: [['stock', 'Stock', 'Twin airboxes with paper filters behind the bumper.'],
          ['open', 'Open intakes', 'Cone filters and big-bore inlet pipes: +1.5% flow and a lot more turbo whoosh.', { flow: 0.015, iat: 3, sound: { intake: 1.3, turbo: 1.2 } }]] },
        downpipe: { label: 'Downpipes', opts: [['stock', 'Stock', 'Factory downpipes with the close-coupled cats.'],
          ['sport', 'Sport cats', '100-cell cats: +2.5% flow, faster spool, cooler exhaust and a harder titanium rasp.', { flow: 0.025, egt: -15, spool: -100, sound: { ex: 1.15, turbo: 1.1 } }],
          ['catless', 'Catless', 'Straight downpipes: +4% flow, the coolest exhaust, the loudest. Off-road only - the cat monitor flags P0420.', { flow: 0.04, egt: -25, spool: -150, sound: { ex: 1.3, turbo: 1.2 }, catless: true }]] },
        injection: { label: 'Injectors', opts: [['stock', 'Stock', 'Sequential port injection: ~40% headroom over the stock fuelling.', { fuelCap: 1.4 }],
          ['port', 'Big injectors', '1,000 cc injectors: ~70% more fuel - what E85 and the big turbos need.', { fuelCap: 1.4, port: 0.7 }],
          ['xl', 'Race injectors', '1,650 cc injectors: ~120% more fuel - the race twins on E85. Unscaled on the stock map they flood it.', { fuelCap: 1.4, port: 1.2 }],
          ['xxl', 'Twin-injector rails', 'A second injector per cylinder on its own rail: ~180% more fuel - big boost on E85. Needs a big feed pump.', { fuelCap: 1.4, port: 1.8 }]] },
        hpfp: { label: 'Fuel pumps', opts: [['stock', 'Stock', 'Twin in-tank pumps: ~25% headroom over the stock fuelling.', { pump: 1.25 }],
          ['uprated', 'Uprated', 'High-flow in-tank pumps: hold pressure at ~60% more flow.', { pump: 1.6 }],
          ['race', 'Triple pumps', 'Three race pumps in a bucket with a return-style rail: hold pressure at ~2.1x the stock flow.', { pump: 2.1 }]] },
        diverter: { label: 'Bypass valves', opts: [['stock', 'Stock diaphragm', 'Recirculating valves: the boost goes back into the intakes on a lift. Well above stock boost the diaphragms tear and bleed it.'],
          ['piston', 'Uprated piston', 'Billet piston valves: hold any boost, a crisper whoosh, practically never wear.', { dvWear: 0.1, sound: { turbo: 1.05 } }]] },
        trans: { opts: [['stock', 'Stock', 'The GR6\'s factory clutch packs: they slip once the torque passes their rating.'],
          ['uprated', 'Uprated packs', 'Extra clutch plates, stiffer springs and a TCU flash with more line pressure: holds far more torque and shifts ~15% quicker.', { trans: 'uprated', shift: 0.85 }],
          ['built', 'Built', 'Fully built GR6: billet baskets, more and thicker plates, a race TCU flash. Holds the most and shifts ~30% quicker, but the stiff packs wear ~50% faster on the road.', { trans: 'built', transWear: 1.5, shift: 0.7 }],
          ['race', 'Race GR6', 'Drag-spec GR6: billet input shaft and gears, the most plates the case takes: ~25% more than Built and shifts ~45% quicker, harsh and wears twice as fast on the road.', { trans: 'race', transWear: 2, shift: 0.55 }],
          ['pro', 'Pro GR6', '2,000 hp-class GR6: billet gearset and shafts, 10-plate clutch packs, a billet basket and an uprated pump: ~60% over Built and shifts ~50% quicker, harsh and wears ~2.5x as fast on the road.', { trans: 'pro', transWear: 2.5, shift: 0.5 }]] },
      },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory NISMO calibration: 600 PS / 652 Nm on ~1.05 bar, the R-mode shift speeds.', needs: {}, make: (e, s) => ({ ...s, shiftSpeed: 1 }) },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU + TCU flash on RON 98: ~1.3 bar, more timing, quicker shifts. ~690 PS / 780 Nm on the stock turbos and packs.', needs: { fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.25, e.turbos.stock[i] * 0.85).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : 1.5)),
            afr: add(s.afr, -0.1), tq: 780, shiftSpeed: 2 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Downpipes, intakes, uprated packs and ~1.5 bar on RON 102: ~780 PS / 880 Nm.',
          needs: { downpipe: ['sport', 'catless'], intake: ['open'], chargepipe: ['alu'], diverter: ['piston'], trans: ['uprated', 'built'], fuel: ['102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.45, e.turbos.stock[i] * 0.92).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : r < 5000 ? 1.5 : 2.5)),
            afr: add(s.afr, -0.2), tq: 880, rev: 7300, shift: 7200, shiftSpeed: 2 }) },
      ],
    },
    // RS 6 Avant performance (C7, 2016-18): the 4.0 TFSI (CWUC), two twin-scroll turbos inside the V on ~1.25 bar for
    // 605 PS / 700 Nm (750 on dynamic's overboost). Direct injection, 10.1:1, hot-V cooling: a fair knock margin on RON 98.
    // The ZF 8HP90's clutch packs are what hold a big tune back
    TFSI40: {
      fuel: 'petrol', name: '4.0 TFSI twin-turbo V8', cyl: 8, maxRpm: 7400, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.35, 0.95, 1.2, 1.25, 1.25, 1.25, 1.25, 1.25, 1.2, 1.15, 1.1, 1.05, 1.0],
      afr: [12.9, 12.6, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.7, 11.6, 11.6, 11.5],
      margin: [2.0, 1.7, 1.8, 2.1, 2.5, 2.9, 3.2, 3.5, 3.8, 4.0, 4.2, 4.3, 4.3],
      cylMargin: [0, 0.1, -0.2, -0.4, 0, 0.2, -0.3, -0.5],
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock twins', 'Two twin-scroll turbos inside the V, one per bank: good for ~1.8 bar before they run out of breath.'],
        ['hybrid', 'Hybrid twins', 'Bigger billet compressor wheels in the stock housings: ~2.15 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big twins', 'Big-turbo kit in the V: ~2.55 bar and an enormous top end, soft below 3,000 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race twins', 'Ball-bearing race twins in the V: ~3 bar and a savage top end, little below 3,500 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [0.45, 1.1, 1.45, 1.65, 1.75, 1.8, 1.8, 1.8, 1.75, 1.7, 1.6, 1.5, 1.4],
        hybrid: [0.35, 0.85, 1.3, 1.7, 1.95, 2.1, 2.15, 2.15, 2.1, 2.05, 1.95, 1.85, 1.75],
        big: [0.15, 0.4, 0.85, 1.35, 1.8, 2.2, 2.45, 2.55, 2.55, 2.5, 2.45, 2.35, 2.2],
        race: [0.1, 0.25, 0.55, 0.95, 1.45, 1.95, 2.4, 2.75, 2.95, 3.0, 2.95, 2.85, 2.7],
      },
      krpm: { stock: 190, hybrid: 175, big: 155, race: 140 },
      tq: 700, rod: 1000, trans: { name: 'ZF 8HP90', cap: 900, uprated: 1100, built: 1300 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory performance calibration: 605 PS / 700 Nm (750 on overboost) on ~1.25 bar.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU + TCU flash on RON 98: ~1.55 bar, more timing, quicker shifts. ~710 PS / 820 Nm on the stock turbos and packs.', needs: { fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.3, e.turbos.stock[i] * 0.88).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : 1.5)),
            afr: add(s.afr, -0.1), tq: 880, shiftSpeed: 1 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Downpipes, intakes, alloy charge pipes and uprated packs, ~1.7 bar on RON 102: ~780 PS / 980 Nm.',
          needs: { downpipe: ['sport', 'catless'], intake: ['open'], chargepipe: ['alu'], diverter: ['piston'], trans: ['uprated', 'built'], fuel: ['102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.5, e.turbos.stock[i] * 0.95).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : r < 5000 ? 1.5 : 2.5)),
            afr: add(s.afr, -0.2), tq: 980, shiftSpeed: 2 }) },
      ],
    },
    // 550d (the F10 page): its own quad-turbo build of the 3.0 diesel, two high- and two low-pressure turbos on ~3.2 bar for
    // 550 hp / 1,300 Nm - the page's Map 4. Its old Maps 1-6 are the presets: 1-3 the softer calibrations, 5 and 6 the
    // big-turbo builds those maps stood for (850 hp / 1,800 Nm, 1,300 hp / 2,400 Nm), which need the hardware to take it
    B57Q: {
      fuel: 'diesel', name: 'B57 3.0 quad-turbo diesel I6 (built)', cyl: 6, maxRpm: 7000, pcpLimit: 270, tstat: 88,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500],
      boost: [0.6, 1.6, 2.6, 3.1, 3.2, 3.2, 3.15, 3.05, 2.9, 2.75, 2.6, 2.45],
      rail: [1000, 1600, 2100, 2400, 2500, 2500, 2500, 2500, 2450, 2400, 2350, 2300],
      lambda: [1.6, 1.55, 1.55, 1.6, 1.65, 1.7, 1.7, 1.72, 1.75, 1.75, 1.78, 1.8], // lean at full load: room for the big maps' fuel
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock quad-turbo', 'Two high-pressure and two low-pressure turbos: boost from just off idle, ~3.6 bar.'],
        ['big', 'Big turbos', 'A much larger low-pressure pair: ~4.4 bar and a huge top end, later to wake up.', { sound: { turbo: 1.3 } }],
        ['race', 'Race compounds', 'Race compound pair on a tubular manifold: ~5 bar, enormous from 3,500 rpm, little before it.', { sound: { turbo: 1.55 } }]],
      turbos: {
        stock: [0.8, 1.9, 2.9, 3.4, 3.6, 3.6, 3.55, 3.45, 3.3, 3.15, 3.0, 2.85],
        big: [0.4, 1.0, 2.0, 3.0, 3.8, 4.2, 4.4, 4.4, 4.3, 4.1, 3.9, 3.7],
        race: [0.2, 0.6, 1.4, 2.4, 3.5, 4.3, 4.8, 5.0, 5.0, 4.8, 4.6, 4.3],
      },
      krpm: { stock: 240, big: 185, race: 160 },
      curveMax: { iq: 280, rail: 3000 },
      swap: { // the race build's triple-pass core comes with auxiliary radiators: Map 6 flat out at vmax holds ~100 °C, as the page's old map did
        radiator: { opts: [['stock', 'Stock', 'Sized for the stock engine with a little margin.'],
          ['alu', 'Aluminium', 'Thicker all-alloy core: ~25% more cooling.', { radUA: 1.25 }],
          ['race', 'Race', 'Big twin-pass race radiator: ~50% more cooling.', { radUA: 1.5 }],
          ['triple', 'Triple-pass', 'Triple-pass race core and two auxiliary radiators in the wheel arches: twice the cooling.', { radUA: 2 }],
          ['aux', 'Endurance', 'Triple-pass core, four auxiliary radiators and a second electric pump: ~2.4x the cooling.', { radUA: 2.4 }]] },
      },
      tq: 1300, rod: 1650, trans: { name: 'ZF 8HP90', cap: 1450, uprated: 1900, built: 2500 },
      presets: [
        { id: 'stock', name: 'Map 4', desc: 'The build as delivered: 550 hp / 1,300 Nm on ~3.2 bar.', needs: {}, make: (e, s) => s },
        ...[[1, 0.4, 0.35, 520, '220 hp / 520 Nm, the gentlest'], [2, 0.65, 0.55, 845, '358 hp / 845 Nm'], [3, 0.85, 0.75, 1105, '468 hp / 1,105 Nm']].map(([n, iq, b, tq, what]) => (
          { id: 'map' + n, name: 'Map ' + n, desc: `The softer calibration: ${what} on less boost and fuel.`, needs: {},
            make: (e, s) => ({ ...s, iq: e.axis.map(() => iq * 100), boost: e.boost.map((v) => +(v * b).toFixed(2)), tq }) })),
        { id: 'map5', name: 'Map 5', desc: 'The big-turbo build: ~3.9 bar, forged internals, race injectors and pumps, uprated packs. ~850 hp / 1,800 Nm.',
          needs: { turbo: ['big'], internals: ['forged'], gasket: ['mls'], trans: ['uprated'], intercooler: ['big'], chargepipe: ['alu'], radiator: ['race'], injectors: ['race'], pump: ['race'], lpfp: ['uprated'] },
          make: (e, s) => ({ ...s, iq: e.axis.map((r) => (r < 2000 ? 130 : 156)), boost: e.turbos.big.map((c) => +(c * 0.9).toFixed(2)),
            soi: e.axis.map((r) => (r < 2000 ? 1 : 2)), rail: s.rail.map((r) => Math.min(2800, r + 200)), smoke: 1.06, tq: 1800, egr: false }) },
        { id: 'map6', name: 'Map 6', desc: 'The race build: race compounds at ~4.5 bar, a race block, 150% injectors, billet pump, a built box. ~1,300 hp / 2,400 Nm.',
          needs: { turbo: ['race'], internals: ['race'], gasket: ['oring'], trans: ['built'], intercooler: ['race'], chargepipe: ['alu'], radiator: ['triple'], injectors: ['xl'], pump: ['billet'],
            lpfp: ['bucket'], downpipe: ['delete'], egr: ['blank'] },
          make: (e, s) => ({ ...s, iq: e.axis.map((r) => (r < 2000 ? 160 : 238)), boost: e.turbos.race.map((c) => +(c * 0.9).toFixed(2)),
            soi: e.axis.map((r) => (r < 2000 ? 1 : 2)), rail: s.rail.map((r) => Math.min(2950, r + 400)), smoke: 1.04, tq: 2400, egr: false, dpf: false }) },
      ],
    },
    // Mercedes-AMG A 45 S (W177): the M139, the most powerful series 2.0 four - one twin-scroll turbo with roller-bearing
    // compressor and turbine (up to 169,000 rpm) on 2.1 bar, 9.0:1, 421 PS at 6,750 / 500 Nm at 5,000-5,250, the torque
    // shaped to climb with the revs like an NA engine, a 7,200 cut. 2.1 bar on 9.0:1 leaves little knock margin on RON 98.
    // The AMG SPEEDSHIFT DCT 8G's wet clutches are what hold a big tune back
    M139: {
      fuel: 'petrol', name: 'M139 2.0 turbo I4', cyl: 4, maxRpm: 7600, tstat: 92,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000],
      boost: [0.35, 0.85, 1.25, 1.55, 1.75, 1.85, 1.95, 2.05, 2.1, 2.1, 2.05, 1.95, 1.85],
      afr: [12.8, 12.6, 12.4, 12.3, 12.2, 12.1, 12.0, 11.9, 11.8, 11.7, 11.6, 11.6, 11.5],
      margin: [1.4, 0.9, 0.9, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4, 2.5, 2.6],
      cylMargin: [0, -0.2, -0.3, 0.1], // the middle two run hottest
      turboLabel: 'Turbocharger',
      turboOpts: [['stock', 'Stock twin-scroll', 'One twin-scroll turbo on roller bearings, 2.1 bar from the factory: ~2.65 bar before it runs out of breath.'],
        ['hybrid', 'Hybrid', 'Billet compressor wheel and a reworked turbine in the stock housing: ~2.95 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big single', 'Big-turbo upgrade: ~3.2 bar and a huge top end, softer below 3,500 rpm.', { sound: { turbo: 1.45 } }],
        ['race', 'Race single', 'Ball-bearing race turbo on a tubular manifold: ~3.5 bar and a savage top end, little below 4,000 rpm.', { sound: { turbo: 1.7 } }]],
      turbos: {
        stock: [0.55, 1.25, 1.75, 2.1, 2.35, 2.5, 2.6, 2.65, 2.65, 2.6, 2.5, 2.4, 2.3],
        hybrid: [0.35, 0.95, 1.5, 1.95, 2.35, 2.6, 2.8, 2.9, 2.95, 2.9, 2.85, 2.75, 2.65],
        big: [0.15, 0.45, 0.9, 1.4, 1.95, 2.45, 2.85, 3.1, 3.2, 3.2, 3.15, 3.05, 2.9],
        race: [0.05, 0.2, 0.5, 0.95, 1.45, 2.05, 2.6, 3.0, 3.35, 3.5, 3.5, 3.4, 3.25],
      },
      krpm: { stock: 169, hybrid: 158, big: 145, race: 130 },
      tq: 500, rod: 700, trans: { name: 'AMG SPEEDSHIFT DCT 8G', cap: 620, uprated: 760, built: 900, fly: true }, // fly: clutches, not a converter
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory A 45 S calibration: 421 PS / 500 Nm on 2.1 bar, 270 km/h limiter.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU + TCU flash on RON 98: ~2.35 bar, more timing, quicker shifts. ~465 PS / 550 Nm on the stock turbo and clutches.',
          needs: { fuel: ['98', '102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.25, e.turbos.stock[i] * 0.92).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : 1)),
            afr: add(s.afr, -0.15), tq: 580, shiftSpeed: 1 }) },
        { id: 'stage2', name: 'Stage 2', desc: 'Downpipe, intake, alloy charge pipes and uprated clutches, ~2.45 bar on RON 102: ~500 PS / 590 Nm.',
          needs: { downpipe: ['sport', 'catless'], intake: ['open'], chargepipe: ['alu'], diverter: ['piston'], trans: ['uprated', 'built'], fuel: ['102', 'e85'] },
          make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => +Math.min(b + 0.35, e.turbos.stock[i] * 0.98).toFixed(2)), timing: e.axis.map((r) => (r < 3000 ? 0.5 : r < 5000 ? 1.5 : 2)),
            afr: add(s.afr, -0.25), tq: 640, vmax: 0, shiftSpeed: 2 }) },
      ],
    },
    // Mercedes-Benz S 400 d (W222 facelift): the OM656 D29 R, a 2,925 cc diesel I6 - two-stage turbocharging (a small VTG
    // turbo for the low end, a bigger one over it), piezo injectors on 2,500 bar, steel pistons, 340 PS at 3,600-4,400 /
    // 700 Nm at 1,200-3,200, the cut at 5,200. The 9G-TRONIC (725.0) is rated 1,000 Nm
    OM656: {
      fuel: 'diesel', name: 'OM656 2.9 twin-turbo diesel I6', cyl: 6, maxRpm: 5600, pcpLimit: 250, tstat: 88,
      axis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
      boost: [0.9, 1.9, 2.2, 2.25, 2.25, 2.2, 2.1, 1.95, 1.75],
      rail: [900, 1600, 2100, 2400, 2500, 2500, 2500, 2450, 2400],
      lambda: [1.45, 1.32, 1.28, 1.28, 1.3, 1.32, 1.35, 1.38, 1.42],
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock two-stage', 'A small VTG turbo for the low end and a bigger one over it: boost from just off idle, ~2.6 bar.'],
        ['hybrid', 'Hybrid pair', 'Bigger compressor wheels in the stock housings: ~3 bar, a touch more lag.', { sound: { turbo: 1.25 } }],
        ['big', 'Big pair', 'A larger low-pressure turbo: ~3.5 bar and a big top end, lazier below 2,000 rpm.', { sound: { turbo: 1.45 } }]],
      turbos: {
        stock: [1.1, 2.1, 2.5, 2.6, 2.6, 2.55, 2.45, 2.3, 2.1],
        hybrid: [0.9, 1.8, 2.5, 2.9, 3.0, 3.0, 2.9, 2.75, 2.55],
        big: [0.5, 1.2, 2.0, 2.7, 3.2, 3.5, 3.5, 3.4, 3.2],
      },
      krpm: { stock: 230, hybrid: 210, big: 180 },
      tq: 700, rod: 950, trans: { name: '9G-TRONIC (725.0)', cap: 1000, uprated: 1250, built: 1500 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory S 400 d calibration: 340 PS / 700 Nm, 250 km/h limiter.', needs: {}, make: (e, s) => s },
        { id: 'stage1', name: 'Stage 1', desc: 'ECU + TCU flash on the stock turbos: more fuel, boost and advance. ~400 PS / 820 Nm.', needs: {},
          make: (e, s) => ({ ...s, iq: [104, 112, 116, 117, 117, 116, 114, 112, 110], boost: e.boost.map((b, i) => +Math.min(b * 1.1, e.turbos.stock[i] * 0.9).toFixed(2)),
            soi: e.axis.map((r) => (r < 1500 ? 0.5 : 1.5)), rail: s.rail.map((r) => Math.min(2600, r + 100)), smoke: 1.1, tq: 820, shiftSpeed: 1 }) },
      ],
    },
    // Actros 1848 LS (the truck): Mercedes-Benz's OM 502 LA 15.9 V8 (130 x 150 mm, 90°, 1-5-7-2-6-3-4-8, a turbocharger each
    // bank, PLD unit pumps) as the MP1 1848 has it: 350 kW (476 PS) at 1,800, 2,300 Nm at 1,080 (KFZ-Anzeiger 1/2002), the
    // governor run-out to ~2,100. Its thermostat opens at 83 °C (MB OM 501/502 workshop manual). The G 240-16 behind it
    // takes 2,400 Nm. Stock only: the truck's page shows no tuning (its other tunable parts stay as delivered)
    OM502: {
      fuel: 'diesel', name: 'OM 502 LA 15.9 V8 diesel', cyl: 8, maxRpm: 2300, pcpLimit: 190, tstat: 83,
      axis: [500, 700, 900, 1100, 1300, 1500, 1700, 1900, 2100],
      boost: [0.25, 0.7, 1.3, 1.75, 1.95, 2.0, 2.0, 1.95, 1.85],
      rail: [700, 1000, 1300, 1550, 1650, 1750, 1800, 1800, 1800],
      lambda: [1.6, 1.45, 1.35, 1.3, 1.32, 1.36, 1.4, 1.45, 1.5],
      turboLabel: 'Turbochargers',
      turboOpts: [['stock', 'Stock pair', 'A turbocharger on each bank, ~2 bar.']],
      turbos: { stock: [0.4, 0.95, 1.6, 2.05, 2.2, 2.25, 2.25, 2.2, 2.1] },
      krpm: { stock: 105 },
      tq: 2300, rod: 3400, trans: { name: 'G 240-16', cap: 2400, uprated: 2700, built: 3200 },
      presets: [
        { id: 'stock', name: 'Stock', desc: 'Factory 1848 calibration: 476 PS / 2,300 Nm, no speed limiter.', needs: {}, make: (e, s) => s },
      ],
    },
    // Proton Iriz 1.6: Proton's 1.6 VVT four (a Campro descendant) - port injection, 10.5:1, 110 hp / 150 Nm and a 6,800
    // cut through a 5-speed manual. NA: the boost map does nothing until a turbo conversion goes on (the factory 1.6 CFE's
    // turbo, then a bigger one). The page's old Stage 2 (215 hp / 250 Nm, a 9,400 cut) is the big-turbo, race-block build
    VVT16: {
      fuel: 'petrol', name: '1.6 VVT NA I4', cyl: 4, maxRpm: 7800, tstat: 92, na: true,
      axis: [1000, 2000, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000],
      boost: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      afr: [13.2, 13.0, 12.9, 12.8, 12.8, 12.7, 12.7, 12.6, 12.6, 12.6, 12.5, 12.5, 12.5, 12.5, 12.5],
      margin: [1.5, 1.2, 1.0, 0.9, 0.9, 1.0, 1.2, 1.5, 1.8, 2.0, 2.2, 2.4, 2.5, 2.6, 2.6], // written for RON 95, Malaysia's regular
      cylMargin: [0, -0.2, -0.3, 0.1],
      turboLabel: 'Forced induction',
      turboOpts: [['stock', 'None (NA)', 'Naturally aspirated: no turbo, so the boost map does nothing.', { sound: { turbo: 0 } }],
        ['cfe', 'CFE turbo', 'The factory 1.6 CFE\'s turbo on a new manifold: ~0.9 bar from 3,500 rpm. Needs an intercooler, bigger injectors, a pump and a stronger clutch.'],
        ['big', 'Big turbo', 'A bigger ball-bearing turbo: ~1.4 bar from 5,500 rpm, little below 3,500.', { sound: { turbo: 1.35 } }]],
      turbos: {
        stock: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        cfe: [0.1, 0.35, 0.7, 0.85, 0.9, 0.9, 0.9, 0.88, 0.85, 0.82, 0.78, 0.74, 0.7, 0.66, 0.62],
        big: [0.02, 0.15, 0.4, 0.6, 0.85, 1.1, 1.3, 1.4, 1.42, 1.4, 1.35, 1.3, 1.22, 1.15, 1.08],
      },
      krpm: { stock: 0, cfe: 210, big: 175 },
      tq: 150, rod: 260, trans: { name: '5-speed manual', cap: 200, uprated: 270, built: 340, fly: true },
      no: ['exhmani', 'diinj'], // a turbo kit brings its manifold; port injection only
      swap: {
        intercooler: { opts: [['stock', 'None', 'Nothing to cool on the NA engine. With a turbo the charge goes in hot.', { ic: 0, soak: 0 }],
          ['kit', 'Kit core', 'Front-mount air-to-air core: what a turbo build needs.', { ic: 0.78, soak: 8 }],
          ['big', 'Big core', 'Larger front-mount: cooler, steadier intake temps.', { ic: 0.86, soak: 4 }],
          ['race', 'Race core', 'Bar-and-plate race core as big as the bumper takes: the coolest charge.', { ic: 0.91, soak: 2.5 }],
          ['pro', 'Water-to-air core', 'Air-to-water core with its own pump and front heat exchanger: the coolest charge, no heat-soak.', { ic: 0.94, soak: 2 }]] },
        chargepipe: { opts: [['stock', 'Kit pipes', 'The turbo kit\'s silicone pipes (nothing on the NA engine): hard pulls on high boost fatigue them until one splits.'],
          ['alu', 'Aluminium', 'Aluminium pipes and silicone couplers: hold any boost and barely age.', { cpWear: 0.08 }]] },
        diverter: { label: 'Blow-off valve', opts: [['stock', 'Kit diaphragm', 'The turbo kit\'s blow-off valve (nothing on the NA engine): high boost tears it and it bleeds boost.'],
          ['piston', 'Uprated piston', 'Billet piston valve: holds any boost, a louder whoosh, practically never wears.', { dvWear: 0.1, sound: { turbo: 1.05 } }]] },
        injection: { label: 'Injectors', opts: [['stock', 'Stock', 'Sequential port injection: ~40% headroom over the stock fuelling.', { fuelCap: 1.4 }],
          ['port', 'Big injectors', 'Higher-flow injectors: ~70% more fuel - what a turbo needs.', { fuelCap: 1.4, port: 0.7 }],
          ['xl', 'Race injectors', '750 cc race injectors: ~120% more fuel - the big turbo on E85. Unscaled on the stock map they flood it.', { fuelCap: 1.4, port: 1.2 }],
          ['xxl', 'Twin-injector rails', 'A second injector per cylinder on its own rail: ~180% more fuel - big boost on E85. Needs a big feed pump.', { fuelCap: 1.4, port: 1.8 }]] },
        hpfp: { label: 'Fuel pump', opts: [['stock', 'Stock', 'In-tank pump at 3.5 bar: ~25% headroom over the stock fuelling.', { pump: 1.25 }],
          ['uprated', 'Uprated', 'High-flow in-tank pump: holds pressure at ~60% more flow.', { pump: 1.6 }],
          ['race', 'Race pump', 'Race pump on a surge tank: holds pressure at ~2.1x the stock flow.', { pump: 2.1 }]] },
        trans: { label: 'Clutch & gearbox', opts: [['stock', 'Stock', 'Single-plate clutch on the 5-speed: slips once the torque passes its rating.'],
          ['uprated', 'Uprated clutch', 'Heavier pressure plate and an organic-sintered disc: holds far more torque and shifts ~15% quicker.', { trans: 'uprated', shift: 0.85 }],
          ['built', 'Built', 'Paddle clutch and shot-peened gears: holds the most and shifts ~30% quicker, but it grabs and wears ~50% faster on the road.', { trans: 'built', transWear: 1.5, shift: 0.7 }],
          ['race', 'Race', 'Twin-plate race clutch and a dog box: ~25% more than Built and shifts ~45% quicker, but it chatters and wears twice as fast on the road.', { trans: 'race', transWear: 2, shift: 0.55 }],
          ['pro', 'Sequential', 'Sequential straight-cut dog box with a cerametallic twin-plate clutch: ~60% over Built and shifts ~50% quicker, but it whines, chatters and wears ~2.5x as fast on the road.', { trans: 'pro', transWear: 2.5, shift: 0.5 }]] },
      },
      presets: [
        { id: 'stock', name: 'Stage 1', desc: 'Factory calibration: 110 hp / 150 Nm, fuel cut at 6,800.', needs: {}, make: (e, s) => s },
        { id: 'stage2', name: 'Stage 2', desc: 'The big-turbo build revved to 9,400: ~0.95 bar, a race block on titanium springs, race cams and a ported head on RON 102, a 5,500 rpm 2-step. ~215 hp / 250 Nm.',
          needs: { turbo: ['big'], internals: ['race'], springs: ['titanium'], cams: ['race'], head: ['ported', 'big'], gasket: ['mls', 'oring'], intercooler: ['kit'], chargepipe: ['alu'],
            diverter: ['piston'], injection: ['port'], hpfp: ['uprated'], lpfp: ['uprated'], trans: ['uprated'], radiator: ['triple'], fuel: ['102', 'e85'] },
          // 250 Nm to 5,500, then less boost through the mid-range and more again up top (short of the turbo's overspeed):
          // the page's old curve to 7,500 (215 hp), ~200 hp held from there to the cut
          make: (e, s) => ({ ...s, boost: [0.02, 0.12, 0.32, 0.48, 0.68, 0.88, 0.95, 0.83, 0.74, 0.79, 0.86, 0.95, 0.97, 1.07, 0.96], timing: e.axis.map((r) => (r < 5000 ? 0 : -1)),
            afr: e.axis.map((r) => (r < 3000 ? 12.8 : 11.9)), tq: 250, rev: 9400, shift: 9200, launch: 5500 }) },
      ],
    },
  };

  // ================= part catalogue: what fits, and what each option changes =================
  const opt = (id, label, desc, fx = {}) => ({ id, label, desc, fx });
  // the catalogue for one car, built by CarTune.init: E its engine (an ENGINES entry), cfg the car's init config;
  // part(k), overBoost(saved) and P() (the finished catalogue) are car-tune.js's, for the carry rules it runs later
  const catalogue = (E, cfg, { part, overBoost, P }) => {
    // the bottom end, valvetrain and lubrication, the cooling system and the brakes - on both engines
    const VALVETRAIN = (fuel) => [
      { k: 'cams', group: 'Engine', label: 'Camshafts', opts: fuel === 'petrol' ? [
        opt('stock', 'Stock', 'Factory cams: strong low down, smooth idle.'),
        opt('fast', 'Fast road', 'More lift and duration: ~5% more up top, ~3% less below 3,000 rpm.', { cam: [3000, 0.97, 5000, 1.05], springLoad: 1.2 }),
        opt('race', 'Race', 'Aggressive profile: ~10% more past 5,500 rpm, soft below 3,500, lumpy idle. Needs uprated springs or the valves float early.',
          { cam: [3500, 0.92, 5500, 1.1], springLoad: 1.6, float: 400 })] : [
        opt('stock', 'Stock', 'Factory cams tuned for low-down torque.'),
        opt('perf', 'Performance', 'A touch more lift: ~4% more past 3,000 rpm, ~2% less at the bottom.', { cam: [2000, 0.98, 3200, 1.04], springLoad: 1.15 })] },
      { k: 'springs', group: 'Engine', label: 'Valve springs', opts: [
        opt('stock', 'Stock', 'Factory springs. They fatigue with high-rev use and let the valves float earlier.'),
        opt('uprated', 'Uprated', 'Stiffer springs: +300 rpm before float, fatigue more slowly.', { rev: 300, springWear: 0.6, float: -400 }),
        opt('titanium', 'Ti retainers', 'Dual springs with titanium retainers: +500 rpm, barely fatigue.', { rev: 500, springWear: 0.35, float: -400 })] },
      { k: 'chain', group: 'Engine', label: 'Timing chain', opts: [
        opt('stock', 'Stock', 'Factory chain and guides. It stretches with miles, revs and old oil.'),
        opt('uprated', 'Uprated kit', 'Heavy-duty chain, tensioner and guides: stretches at a third of the rate.', { chainWear: 0.35 })] },
      { k: 'oilpump', group: 'Engine', label: 'Oil pump', opts: [
        opt('stock', 'Stock', 'Variable-flow pump: enough for a stock engine.'),
        opt('hv', 'High volume', '~15% more oil pressure: the bearings stay fed when the oil is hot and thin.', { oilPump: 1.15 })] },
    ];
    const COOLING = (fuel) => [
      { k: 'radiator', group: 'Cooling', label: 'Radiator', opts: [
        opt('stock', 'Stock', 'Sized for the stock engine with a little margin.'),
        opt('alu', 'Aluminium', 'Thicker all-alloy core: ~25% more cooling.', { radUA: 1.25 }),
        opt('race', 'Race', 'Big twin-pass race radiator: ~50% more cooling.', { radUA: 1.5 }),
        opt('triple', 'Triple-pass', 'Triple-pass race core, as thick as the nose takes: ~75% more cooling.', { radUA: 1.75 }),
        opt('aux', 'Triple + aux', 'Triple-pass core plus two auxiliary radiators in the bumper corners and a bigger header tank: ~2.1x the cooling.', { radUA: 2.1 })] },
      { k: 'waterpump', group: 'Cooling', label: 'Water pump', opts: [
        opt('stock', 'Stock', 'Electric coolant pump.'),
        opt('hf', 'High flow', '~30% more flow through the engine and radiator.', { wpFlow: 1.3 })] },
      { k: 'thermostat', group: 'Cooling', label: 'Thermostat', opts: [
        opt('stock', fuel === 'petrol' ? '92 °C' : '88 °C', 'Factory map thermostat.'),
        opt('low', fuel === 'petrol' ? '82 °C' : '80 °C', 'Opens ~10 °C earlier: cooler running, a little more knock margin, slower warm-up.', { tstat: fuel === 'petrol' ? -10 : -8 })] },
      { k: 'oilcooler', group: 'Cooling', label: 'Oil cooler', opts: [
        opt('stock', 'Stock', 'Oil-to-coolant heat exchanger.'),
        opt('big', 'Big oil cooler', 'Extra air-cooled oil cooler: much cooler oil on long hard runs.', { oilCool: 1.9 }),
        opt('race', 'Race cooler', 'Thermostatic race cooler in the airstream plus a bigger heat exchanger: the oil barely climbs on track.', { oilCool: 2.6 }),
        opt('dual', 'Dual race coolers', 'Two thermostatic race coolers, one in each front corner, plus the bigger heat exchanger: holds the oil on an endurance stint.', { oilCool: 3.4 })] },
    ];
    // the rest of the engine's bolt-ons: each one wears in the Servicing tab, and the upgrade lasts longer and takes more
    const ENGINE_MORE = (fuel) => [
      { k: 'gasket', group: 'Engine', label: 'Head gasket', carry: () => (part('internals') === 'built' ? 'oring' : part('internals') === 'forged' ? 'mls' : null), opts: [
        opt('stock', 'Stock', 'Factory multi-layer steel gasket. Cylinder pressure past what the engine was built for, and overheating, wear it out - then it leaks coolant.'),
        opt('mls', 'Uprated MLS', 'Thicker multi-layer gasket with stiffer fire rings: takes 15 bar more cylinder pressure, wears at half the rate.', { pcp: 15, gasketWear: 0.5 }),
        opt('oring', 'O-ringed head', 'Copper gasket on an o-ringed block: 30 bar more and it barely notices boost - for big-turbo builds.', { pcp: 30, gasketWear: 0.2 })] },
      { k: 'chargepipe', group: 'Turbo & intake', label: 'Charge pipes', carry: (sv) => (part('turbo') !== 'stock' || overBoost(sv) > 0.4 ? 'alu' : null), opts: [
        opt('stock', 'Stock plastic', 'Factory plastic charge pipe: fine at stock boost, but every hard pull well above it fatigues it until it splits.'),
        opt('alu', 'Aluminium', 'Cast aluminium charge pipe and silicone couplers: holds any boost and barely ages.', { cpWear: 0.08 })] },
      { k: 'lpfp', group: 'Fuel', label: fuel === 'petrol' ? 'Low-pressure fuel pump' : 'Lift pump',
        carry: () => (['hpfp', 'pump', 'injection', 'injectors'].some((k) => P().some((x) => x.k === k) && part(k) !== 'stock') || part('fuel') === 'e85' ? 'uprated' : null), opts: [
        opt('stock', 'Stock', fuel === 'petrol' ? 'In-tank pump feeding the HP pump: ~40% headroom. E85 and big power outrun it - the engine leans out.'
          : 'Electric lift pump feeding the HP pump: ~60% headroom. A big fuelling map outruns it.', { lp: fuel === 'petrol' ? 1.4 : 1.6 }),
        opt('uprated', 'Uprated', 'Higher-flow pump and heavier wiring: feeds the HP side at well over twice the stock flow, and wears slower.', { lp: 2.4, lpWear: 0.7 }),
        opt('bucket', 'Brushless bucket', 'Twin brushless pumps in a baffled bucket on their own controller: ~3.4x the stock flow, never starves in a corner, wears slowest.', { lp: 3.4, lpWear: 0.5 }),
        opt('triple', 'Triple + surge tank', 'Three brushless pumps in the tank feeding an external surge tank and a -8 feed: ~4.6x the stock flow - big turbos on E85.', { lp: 4.6, lpWear: 0.45 })] },
      // blow-by: worn rings let combustion gas into the crankcase and oil up past them - blue smoke, oil used
      { k: 'rings', group: 'Engine', label: 'Piston rings', opts: [
        opt('stock', 'Stock', 'Factory ring pack. Miles, heat, detonation and over-revving wear it: past ~70% the engine burns oil - blue smoke on the overrun, cold and under load.'),
        opt('hd', 'Gapless rings', 'Gapless steel top rings and a low-tension oil ring: seal far better as they wear (~45% the wear rate), less blow-by, fewer pre-ignition events.', { ringWear: 0.45, lspi: 0.85 })] },
      { k: 'pcv', group: 'Engine', label: fuel === 'petrol' ? 'PCV valve' : 'Crankcase vent valve', opts: [
        opt('stock', 'Stock', fuel === 'petrol' ? 'Diaphragm valve in the cam cover. Miles, boost and blow-by tear it: a failed one pulls oil into the intake on the overrun and blows it in under boost - blue smoke.'
          : 'Crankcase vent valve and oil separator. Miles, boost and blow-by wear it: a failed one feeds oil mist into the intake - blue smoke and an oily intercooler.'),
        opt('uprated', 'Uprated', 'Stiffer diaphragm and a one-way check under boost: lasts about three times as long.', { pcvWear: 0.35 })] },
      { k: 'pulley', group: 'Engine', label: 'Crank pulley', opts: [
        opt('stock', 'Stock', 'Factory pulley with a rubber torsional damper.'),
        opt('fluid', 'Fluid damper', 'Viscous race damper: kills crank harmonics up top - +150 rpm before the bearings suffer.', { rev: 150 }),
        opt('light', 'Lightweight', 'Underdrive alloy pulley with no damper: ~1% more at the wheels, but crank harmonics wear the bearings near the limiter.', { tqAdd: 0.01, harm: 1 })] },
      { k: 'hoses', group: 'Cooling', label: 'Coolant hoses', opts: [
        opt('stock', 'Stock rubber', 'Factory rubber hoses: heat cycles perish them until they weep coolant - and one can burst.'),
        opt('silicone', 'Silicone', 'Reinforced silicone hoses: shrug off heat, last about four times as long.', { hoseWear: 0.25 })] },
      { k: 'fan', group: 'Cooling', label: 'Cooling fan', opts: [
        opt('stock', 'Stock', 'Electric fan for standing still and slow traffic. Its motor wears with use - a weak fan overheats it in traffic.'),
        opt('hf', 'High-flow', 'Bigger, faster fan: ~60% more air through the radiator when the car isn\'t moving - traffic and the dyno.', { fanFlow: 1.6, fanWear: 0.8 })] },
    ];
    const PETROL_MORE = [
      { k: 'coils', group: 'Ignition', label: 'Ignition coils', opts: [
        opt('stock', 'Stock', 'Factory pencil coils. They weaken with miles (faster on worn plugs) and misfire under boost.'),
        opt('ho', 'High-output', 'Stronger spark: half the boost misfires of a tired set, and they last twice as long.', { coilWear: 0.5, coilSpark: 0.5 }),
        opt('race', 'Race coils', 'Race coil packs with far more energy: a quarter of the misfires on high boost, and they barely wear.', { coilWear: 0.35, coilSpark: 0.25 })] },
      { k: 'diverter', group: 'Turbo & intake', label: 'Diverter valve', carry: (sv) => (part('turbo') !== 'stock' || overBoost(sv) > 0.4 ? 'piston' : null), opts: [
        opt('stock', 'Stock diaphragm', 'Factory diaphragm valve: vents the boost on a lift. Well above stock boost the diaphragm tears and it bleeds boost.'),
        opt('piston', 'Uprated piston', 'Billet piston valve: holds any boost, a crisper whoosh, practically never wears.', { dvWear: 0.1, sound: { turbo: 1.05 } })] },
      // trap: how much of the crankcase's oil mist still reaches the intake (a failed PCV's blue smoke, the oily intercooler)
      { k: 'catchcan', group: 'Engine', label: 'Oil catch can', opts: [
        opt('none', 'None', 'Crankcase vapour goes straight back into the intake: oil mist bakes onto the direct-injected intake valves.'),
        opt('can', 'Catch can', 'Traps the oil mist first: the intake valves carbon up at a third of the rate, fewer pre-ignition events, and a failed PCV smokes less.', { carbon: 0.35, lspi: 0.6, trap: 0.55 }),
        opt('dual', 'Dual cans', 'Baffled cans on both the PCV and the boost-side vent: carbon at a fifth of the rate, half the pre-ignition events, little oil mist left to burn.', { carbon: 0.2, lspi: 0.45, trap: 0.3 })] },
      // water-methanol: progressive with boost, so it does nothing off boost (or on an NA engine without a kit)
      { k: 'meth', group: 'Fuel', label: 'Water-methanol', opts: [
        opt('none', 'None', 'No injection: the charge is as cool as the intercooler gets it.'),
        opt('kit', 'Meth kit', '50/50 water-meth sprayed after the intercooler, rising with boost: ~2° more knock margin, ~15 °C cooler charge and cooler exhaust on full boost.', { meth: 1 }),
        opt('dual', 'Dual nozzle', 'Two nozzles and a bigger pump: ~3° and ~22 °C on full boost - what a race-fuel map leans on.', { meth: 1.5 })] },
      // E85 without a sensor: the ECU fuels on its trims, which can't find the ~30% more it needs at full load - and it can't time for it
      { k: 'flex', group: 'Fuel', label: 'Flex-fuel sensor', carry: () => (part('fuel') === 'e85' ? 'kit' : null), opts: [
        opt('none', 'None', 'No ethanol sensor: on E85 the ECU only gets there on its fuel trims - ~6% lean at full load.'),
        opt('kit', 'Flex-fuel kit', 'Ethanol-content sensor in the feed line: the ECU fuels and times for whatever blend is in the tank - on E85 up to ~5° more timing, inside the knock margin.', { flex: true })] },
      { k: 'wastegate', group: 'Turbo & intake', label: 'Boost control', opts: [
        opt('stock', 'Stock', 'Factory wastegate on the ECU\'s own control: its spring lets the boost taper a little past peak torque.'),
        opt('ebc', 'Boost controller', 'Electronic boost controller: the gate stays shut until the target - boost ~150 rpm sooner.', { spool: -150 }),
        opt('gate', 'EBC + wastegate', 'Controller plus an uprated wastegate actuator: no creep and no taper - the turbo holds ~6% more up top if the map asks.', { spool: -150, taper: 0.06, sound: { turbo: 1.05 } })] },
      { k: 'throttle', group: 'Turbo & intake', label: 'Throttle & manifold', opts: [
        opt('stock', 'Stock', 'Factory throttle and intake manifold.'),
        opt('big', 'Big throttle', 'Bigger-bore throttle: +1% flow up top and a sharper pedal.', { flow: 0.01 }),
        opt('ported', 'Ported manifold', 'Ported intake manifold and a big throttle: +2.5% flow up top and a deeper induction note.', { flow: 0.025, sound: { intake: 1.12 } })] },
      { k: 'exhmani', group: 'Exhaust', label: 'Turbo manifold', opts: [
        opt('stock', 'Stock', 'Factory cast manifold: compact, quick to spool.'),
        opt('tubular', 'Tubular', 'Equal-length tubular manifold: +2% flow up top and cooler exhaust, but its volume spools ~100 rpm later.', { flow: 0.02, egt: -15, spool: 100, sound: { turbo: 1.1, ex: 1.05 } })] },
      { k: 'head', group: 'Engine', label: 'Cylinder head', opts: [
        opt('stock', 'Stock', 'Factory cast ports.'),
        opt('ported', 'Ported', 'CNC-ported and a multi-angle valve job: +2.5% flow up top.', { flow: 0.025 }),
        opt('big', 'Big valves', 'Ported with oversize valves: +4.5% flow up top - the heavier valves float ~200 rpm sooner unless the springs are uprated.', { flow: 0.045, float: 200, sound: { intake: 1.05, ex: 1.05 } })] },
      // injector scaling lives in the fuel map: on a still-stock map bigger injectors over-fuel (car-tune's injScale)
      { k: 'diinj', group: 'Fuel', label: 'DI injectors', opts: [
        opt('stock', 'Stock', 'Factory direct injectors.'),
        opt('ext', 'High-flow', 'Higher-flow direct injectors: ~30% more fuel through the DI side. Unscaled on the stock map they run it rich.', { diMul: 1.3 }),
        opt('race', 'Race DI', 'Race direct injectors: ~60% more fuel through the DI side - past ~2.1x the stock flow they need twin HP pumps. Unscaled on the stock map they run it rich.', { diMul: 1.6 })] },
    ];
    const DIESEL_MORE = [
      { k: 'glow', group: 'Ignition', label: 'Glow plugs', opts: [
        opt('stock', 'Stock', 'Factory metal glow plugs: they wear with every cold start - worn ones make cold starts rough and smoky.'),
        opt('ceramic', 'Ceramic', 'Ceramic glow plugs: hotter, faster, and they last about two and a half times as long.', { glowWear: 0.4 })] },
      { k: 'vgt', group: 'Turbo & intake', label: 'VGT actuator', opts: [
        opt('stock', 'Stock', 'Vane actuator of the variable-geometry turbo. Soot builds on the vanes until they stick - boost lags low down.'),
        opt('uprated', 'Uprated electronic', 'Stronger electronic actuator: sharper vane control (boost ~100 rpm sooner), shrugs off soot far longer.', { vgtWear: 0.4, spool: -100 })] },
      { k: 'swirl', group: 'Engine', label: 'Swirl flaps', opts: [
        opt('stock', 'Stock', 'Intake swirl flaps for a clean burn low down. Their spindles wear loose with miles and soot - a flap breaking off goes through a cylinder.'),
        opt('blank', 'Blanked', 'Flaps out, ports blanked: nothing to break off, a touch less torque below 2,000 rpm.', { swirlBlank: true })] },
      { k: 'catchcan', group: 'Engine', label: 'Oil catch can', opts: [
        opt('none', 'None', 'Crankcase vapour goes back into the intake: oil mist coats the intercooler and gums up with the EGR soot.'),
        opt('can', 'Catch can', 'Traps the oil mist first: the intercooler fouls at half the rate and a failed vent valve smokes less.', { trap: 0.5 })] },
      { k: 'meth', group: 'Fuel', label: 'Water-methanol', opts: [
        opt('none', 'None', 'No injection.'),
        opt('kit', 'Meth kit', 'Water-meth into the intake, rising with boost: ~12 °C cooler charge and ~50 °C cooler exhaust on full boost - EGT headroom for more fuel.', { meth: 1 }),
        opt('dual', 'Dual nozzle', 'Two nozzles and a bigger pump: ~18 °C and ~75 °C on full boost.', { meth: 1.5 })] },
    ];
    const BRAKES = [
      { k: 'pads', group: 'Brakes', label: 'Brake pads', opts: [
        opt('stock', 'Stock', 'Quiet road pads: fade from ~450 °C.'),
        opt('sport', 'Sport', 'More bite and fade-resistant to ~600 °C. Wear faster, more dust.', { brake: { bite: 1.06, fadeSet: 600, padWear: 1.3 } }),
        opt('race', 'Race', 'Huge bite and good to ~780 °C - but grabby when cold, and they eat discs.', { brake: { bite: 1.12, fadeSet: 780, padWear: 2.2, discWear: 1.4, coldBite: 0.8 } })] },
      { k: 'discs', group: 'Brakes', label: 'Brake discs', opts: [
        opt('stock', 'Stock', 'Vented iron discs.'),
        opt('slotted', 'Slotted', 'Slots clear gas and pad dust: a little cooler, a little more fade margin.', { brake: { cool: 1.15, fadeAdd: 30, padWear: 1.1 } }),
        opt('float', '2-piece floating', 'Bigger floating discs on alloy bells: heat up slower, shed it faster.', { brake: { cool: 1.3, mass: 1.1, fadeAdd: 60, discWear: 0.8 } })] },
      { k: 'calipers', group: 'Brakes', label: 'Calipers', opts: [
        opt('stock', 'Stock', 'Factory calipers.'),
        opt('bbk', 'Big brake kit', '6-piston calipers on bigger discs: ~12% more stopping power, more heat capacity.', { brake: { bite: 1.12, mass: 1.25, cool: 1.2, fadeAdd: 40 } })] },
      { k: 'fluid', group: 'Brakes', label: 'Brake fluid', opts: [
        opt('dot4', 'DOT 4', 'Road fluid: boils at ~230 °C fresh, far lower once it\'s soaked up moisture.'),
        opt('race', 'Racing', 'High-temp racing fluid: boils at ~310 °C.', { brake: { boil: 310 } })] },
    ];
    const COMMON = () => [
      { k: 'trans', group: 'Drivetrain', label: 'Transmission', opts: [
        opt('stock', 'Stock', 'Factory clutch packs. Slips once the torque passes their rating.'),
        opt('uprated', 'Uprated packs', 'Extra clutch plates and a TCU flash with more line pressure: holds far more torque and shifts ~15% quicker.', { trans: 'uprated', shift: 0.85 }),
        opt('built', 'Built', 'Fully built box: more and thicker plates, billet drums, a race TCU flash. Holds the most torque and shifts ~30% quicker, but the stiff packs wear ~50% faster on the road.', { trans: 'built', transWear: 1.5, shift: 0.7 }),
        opt('race', 'Race-built', 'Competition build: billet shafts and drums, the most plates the case takes: ~25% more than Built and shifts ~45% quicker, harsh and wears twice as fast on the road.', { trans: 'race', transWear: 2, shift: 0.55 }),
        opt('pro', 'Pro-built', E.trans.fly
          ? 'Drag-spec dual-clutch: billet clutch baskets packed with sintered plates, billet input shafts and a high-volume pump: ~60% over Built - the 1,000+ hp box - and shifts ~50% quicker, but it launches violently and wears ~2.5x as fast on the road.'
          : E.fuel === 'diesel'
            ? 'Pro build for diesel torque: billet input shaft, steel planetaries, the widest clutch packs and a billet low-stall lock-up converter: ~60% over Built and shifts ~50% quicker, firm, wears ~2.5x as fast on the road.'
            : 'Pro build: billet input shaft and drums, a steel sun gear, the widest clutch packs and a billet converter: ~60% over Built - the 1,000+ hp box - and shifts ~50% quicker, firm, wears ~2.5x as fast on the road.', { trans: 'pro', transWear: 2.5, shift: 0.5 })] },
      // cooler oil in the box: the built and race boxes' extra wear, offset (a clutch box cools its gear oil, a converter its ATF)
      ((f) => ({ k: 'transcooler', group: 'Drivetrain', label: 'Gearbox cooler', opts: [
        opt('stock', 'Stock', `Factory ${f} cooling: fine on the road, hot after hard laps.`),
        opt('cooler', 'Cooler', `An add-on ${f} cooler with a thermostat: the box wears ~25% slower.`, { transWear: 0.75 }),
        opt('race', 'Race', `A big stacked-plate ${f} cooler with its own fan: the box wears ~40% slower.`, { transWear: 0.6 }),
        opt('dual', 'Dual race', `Two stacked-plate ${f} coolers with fans and a thermostatic bypass: the box wears ~50% slower.`, { transWear: 0.5 })] }))(E.trans.fly ? 'gearbox oil' : 'ATF'),
      // a clutch's flywheel (not a converter's flexplate): less to spin up, so more of the torque reaches the road in the low gears
      ...(E.trans.fly ? [{ k: 'flywheel', group: 'Drivetrain', label: 'Flywheel', opts: [
        opt('stock', 'Stock', 'Factory dual-mass flywheel: smooth and heavy.'),
        opt('light', 'Lightweight', 'Single-mass chromoly flywheel: ~3.5% harder acceleration in 1st, fading through the gears - and quicker revs. Chatters at idle, the clutch wears ~10% faster.', { fly: 0.035, transWear: 1.1 })] }] : []),
      { k: 'diff', group: 'Drivetrain', label: 'Final drive', opts: [[1, 'Stock ratio: relaxed cruising, highest top speed per rpm.'],
        [3.077 / 2.813, 'Shorter: ~9% more pull in every gear, top speed per gear drops.'], [3.385 / 2.813, 'Much shorter: strongest acceleration, busy at motorway speed.']]
        .map(([k, d]) => { const fd = +(cfg.finalDrive * k).toFixed(3); return opt(String(fd), fd.toFixed(2), d, { fd }); }) },
    ]; // (the tyres, suspension and the rest of the chassis: car-handling.js's Handling tab)
    // building the engine: forged / fully built internals take far less damage, rev higher and hold more torque
    const INTERNALS = (fuel) => ({ k: 'internals', group: 'Engine', label: 'Engine internals', opts: [
      opt('stock', 'Stock', fuel === 'petrol' ? `Cast pistons and factory rods: good to ~${fmt(E.rod)} Nm, fragile once it detonates.`
        : `Factory pistons and rods: good to ~${fmt(E.rod)} Nm and ${E.pcpLimit} bar of cylinder pressure.`),
      opt('forged', 'Forged', 'Forged pistons and rods, head studs: a third of the damage from knock and pressure, rods good for 50% more torque, +400 rpm.',
        { dmg: 0.3, rod: 1.5, rev: 400, pcp: 25, margin: 0.4 }),
      opt('built', 'Fully built', 'Forged plus a billet crank, race bearings and lower compression: barely notices abuse, twice the rod rating, +800 rpm.',
        { dmg: 0.12, rod: 2, rev: 800, pcp: 45, margin: 1 }),
      opt('race', 'Race block', 'Sleeved closed-deck block, billet crank and rods, race bearings and pistons: shrugs off nearly anything - 2.6x the rod rating, +1,100 rpm.',
        { dmg: 0.06, rod: 2.6, rev: 1100, pcp: 70, margin: 1.4 })] });
    // an engine can describe its own turbos (twin / quad): [id, label, desc, fx] per E.turbos key
    const turboOpts = (dflt) => (E.turboOpts ? E.turboOpts.map((o) => opt(...o)) : dflt);
    const PARTS = {
      petrol: () => [
        INTERNALS('petrol'), ...VALVETRAIN('petrol'), ...ENGINE_MORE('petrol'), ...PETROL_MORE, ...COOLING('petrol'), ...BRAKES,
        { k: 'turbo', group: 'Turbo & intake', label: E.turboLabel || 'Turbocharger', opts: turboOpts([
          opt('stock', 'Stock', 'Twin-scroll single turbo. Early spool, runs out of breath past 6,000 rpm.'),
          opt('hybrid', 'Hybrid', 'Bigger compressor wheel in the stock housing: ~1.9 bar up top, a little more lag.', { sound: { turbo: 1.25 } }),
          opt('big', 'Big single', 'Big-turbo kit: 2.4 bar and a huge top end, very little below 3,000 rpm.', { sound: { turbo: 1.45 } }),
          opt('race', 'Race single', 'Ball-bearing race turbo on a top-mount manifold: ~2.9 bar and a savage top end, almost nothing below 3,500 rpm.', { sound: { turbo: 1.7 } })]) },
        { k: 'intercooler', group: 'Turbo & intake', label: 'Intercooler', opts: [
          opt('stock', 'Stock', 'Water-to-air, efficient but heat-soaks over repeated pulls.', { ic: 0.85, soak: 15 }),
          opt('big', 'Big core', 'Larger core and heat exchanger: cooler, steadier intake temps.', { ic: 0.92, soak: 6 }),
          opt('race', 'Race core', 'Competition core, a bigger heat exchanger and pump: the coolest, steadiest charge of all.', { ic: 0.95, soak: 3 }),
          opt('pro', 'Twin-core race', 'Two race cores, a stacked front heat exchanger and twin pumps: barely over ambient, even pull after pull.', { ic: 0.965, soak: 2 })] },
        { k: 'intake', group: 'Turbo & intake', label: 'Intake', opts: [
          opt('stock', 'Stock', 'Airbox with a paper filter.'),
          opt('open', 'Open cone', 'Free-flowing cone filter: +1.5% flow up top, louder turbo, a few °C warmer air.', { flow: 0.015, iat: 3, sound: { intake: 1.3, turbo: 1.15 } })] },
        { k: 'downpipe', group: 'Exhaust', label: 'Downpipe', opts: [
          opt('stock', 'Stock', 'Factory downpipe with the close-coupled catalyst.'),
          opt('sport', 'Sport cat', '200-cell cat: +2.5% flow, faster spool, cooler exhaust.', { flow: 0.025, egt: -15, spool: -100, sound: { ex: 1.15, turbo: 1.1 } }),
          opt('catless', 'Catless', 'No catalyst: +4% flow, coolest exhaust, loudest. Off-road only - the cat monitor flags P0420.', { flow: 0.04, egt: -25, spool: -150, sound: { ex: 1.3, turbo: 1.2 }, catless: true })] },
        { k: 'injection', group: 'Fuel', label: 'Fuel injection', opts: [
          opt('stock', 'Direct', 'Factory direct injection.', { fuelCap: 1.4 }),
          opt('port', 'Port kit', 'Adds port injectors on top of DI: ~70% more fuel - what E85 needs.', { fuelCap: 1.4, port: 0.7 }),
          opt('portxl', 'Big port kit', 'Port kit with big injectors and its own rail: ~120% more fuel on top of DI - big turbos on E85.', { fuelCap: 1.4, port: 1.2 }),
          opt('portmax', 'Twin-rail port kit', 'Two port injectors a cylinder on twin rails: ~180% more fuel on top of DI - race turbos on E85. Needs a big feed pump.', { fuelCap: 1.4, port: 1.8 })] },
        { k: 'hpfp', group: 'Fuel', label: 'HP fuel pump', opts: [
          opt('stock', 'Stock', '350 bar pump: ~25% headroom over stock fuelling.', { pump: 1.25 }),
          opt('uprated', 'Uprated', 'Bigger stroke pump: holds rail pressure at ~60% more flow.', { pump: 1.6 }),
          opt('race', 'Race', 'Stage 3 pump with a race cam lobe: holds rail pressure at ~2.1x the stock flow.', { pump: 2.1 }),
          opt('twin', 'Twin pumps', 'A second HP pump off the exhaust cam with a dual-feed rail: ~2.6x the stock flow - what race DI injectors need.', { pump: 2.6 })] },
        { k: 'plugs', group: 'Ignition', label: 'Spark plugs', opts: [
          opt('stock', 'Stock heat range', 'Factory plugs.'),
          opt('colder', 'One step colder', 'Sheds heat faster: ~0.8° more knock margin under boost.', { margin: 0.8 }),
          opt('colder2', 'Two steps colder', 'Race heat range: ~1.4° more knock margin, but they foul in town - they wear ~40% faster.', { margin: 1.4, plugWear: 1.4 })] },
        ...COMMON(),
        { k: 'fuel', group: 'Fuel', label: 'Fuel in the tank', opts: [
          opt('95', 'RON 95', 'Regular premium. The stock tune is knock-limited on it in hot weather.', { octane: 0, k: 1 }),
          opt('98', 'RON 98', 'Super plus: ~2° more knock margin. What most stage 1 maps are written for.', { octane: 2, k: 1 }),
          opt('102', 'RON 102', 'Race fuel: ~5° more margin.', { octane: 5, k: 1 }),
          opt('e85', 'E85', 'Ethanol: knocks like ~RON 105 and its ~3x latent heat cools the charge ~10 °C - on a turbo a matched map makes ~10-20% more than on 98. Needs ~30% more fuel flow (~25% less range), a flex-fuel sensor, and starts rough in winter.', { octane: 7, k: 1.3, iat: -10, adv: 5 })] },
      ],
      diesel: () => [
        INTERNALS('diesel'), ...VALVETRAIN('diesel'), ...ENGINE_MORE('diesel'), ...DIESEL_MORE, ...COOLING('diesel'), ...BRAKES,
        { k: 'turbo', group: 'Turbo & intake', label: E.turboLabel || 'Turbocharger', opts: turboOpts([
          opt('stock', 'Stock VGT', 'Variable-geometry turbo: strong low down, chokes past ~1.9 bar.'),
          opt('hybrid', 'Hybrid VGT', 'Bigger compressor and turbine: ~2.4 bar, a touch more lag.', { sound: { turbo: 1.25 } }),
          opt('big', 'Big VGT', 'A 3.0-diesel-sized VGT on an adapter: ~2.85 bar and a big top end, lazy below 2,000 rpm.', { sound: { turbo: 1.45 } })]) },
        { k: 'intercooler', group: 'Turbo & intake', label: 'Intercooler', opts: [
          opt('stock', 'Stock', 'Front-mounted air-to-air.', { ic: 0.75, soak: 8 }),
          opt('big', 'Big core', 'Larger front-mount: cooler, denser air - more fuel can burn cleanly.', { ic: 0.86, soak: 3, ...E.bigIc }),
          opt('race', 'Race core', 'Competition bar-and-plate core as deep as the bumper takes: the densest charge, barely heat-soaks.', { ic: 0.92, soak: 1.5 }),
          opt('pro', 'Water-to-air race', 'Air-to-water core with its own pump, front heat exchanger and a spray bar: the densest charge, no heat-soak.', { ic: 0.95, soak: 1.2 })] },
        { k: 'intake', group: 'Turbo & intake', label: 'Intake', opts: [
          opt('stock', 'Stock', 'Airbox with a paper filter.'),
          opt('open', 'Open cone', '+1.5% flow up top and more turbo whistle.', { flow: 0.015, iat: 2, sound: { intake: 1.3, turbo: 1.15 } })] },
        { k: 'downpipe', group: 'Exhaust', label: 'DPF / downpipe', opts: [
          opt('stock', 'Stock DPF', 'Diesel particulate filter: traps soot, regenerates by burning it off.', { dpf: 1 }),
          opt('sport', 'High-flow DPF', 'Lower-restriction filter: +2% flow, -15 °C exhaust, still a DPF.', { dpf: 0.7, flow: 0.02, egt: -15 }),
          opt('delete', 'DPF delete', 'Straight pipe: +4% flow, -30 °C exhaust, no soot load. Off-road only - turn the DPF function off in the ECU or it flags P2002.', { dpf: 0, flow: 0.04, egt: -30, spool: -100, sound: { ex: 1.25, turbo: 1.15 } })] },
        { k: 'egr', group: 'Exhaust', label: 'EGR valve', opts: [
          opt('stock', 'Active', 'Recirculates exhaust at part load to cut NOx. Clogs with soot over time.'),
          opt('blank', 'Blanked', 'Blanking plate: no soot build-up, cleaner intake. Turn EGR off in the ECU or it flags P0401.', { egrBlank: true })] },
        { k: 'injectors', group: 'Fuel', label: 'Injectors', opts: [
          opt('stock', 'Stock', 'Piezo injectors: ~30% headroom over stock fuelling.', { inj: 1.3 }),
          opt('uprated', 'Uprated', 'Bigger nozzles: ~60% more fuel per stroke than stock.', { inj: 1.6 }),
          opt('race', 'Race', 'Big-nozzle race injectors: twice the stock fuel per stroke - for big-turbo builds.', { inj: 2 }),
          opt('xl', '150% over', 'Hand-flowed race injectors with 150%-over nozzles: 2.5x the stock fuel per stroke - for the biggest builds.', { inj: 2.5 })] },
        { k: 'pump', group: 'Fuel', label: 'HP pump', opts: [
          opt('stock', 'Stock', 'Common-rail pump: holds rail pressure with ~35% flow headroom.', { pump: 1.35 }),
          opt('uprated', 'Uprated', 'Higher-flow pump: holds rail pressure at ~75% more fuelling.', { pump: 1.75 }),
          opt('race', 'Twin pumps', 'A second high-pressure pump: holds rail pressure at ~2.2x the stock fuelling.', { pump: 2.2 }),
          ...(E.pumpOpts || [['billet', 'Billet 3,000 bar', 'Billet race pump and rail rated to 3,000 bar, with its own lift pump: holds rail pressure at ~3x the stock fuelling.', { pump: 3.0, lp: 3.2 }]]).map((o) => opt(...o))] },
        ...COMMON(),
      ],
    };
    return PARTS[E.fuel]();
  };

  // ================= wearable parts: CarService rows, saved in tune.wear =================
  // group: the Servicing section it shows in. The shared ones (both engines) come first
  const W = (key, code, label, group, title, msg, more = {}) => ({ key, code, label, group, title, msg, ...more });
  const WEAR_COMMON = [
    W('pistons', 'P1C00', 'Pistons', 'Engine', 'Engine internals damaged', 'Low compression from piston damage. The engine needs rebuilding.'),
    W('chain', 'P0016', 'Timing chain', 'Engine', 'Timing chain stretched', 'Cam timing out of position - the chain has stretched. Replace it before it jumps.'),
    W('springs', 'P1C20', 'Valve springs', 'Engine', 'Valve springs fatigued', 'Weak valve springs: the valves float at high revs. Replace the springs.'),
    W('oilpump', 'P0521', 'Oil pump', 'Lubrication', 'Oil pressure low', 'Oil pump worn - pressure low. Replace the pump to save the bearings.'),
    W('waterpump', 'P261A', 'Water pump', 'Cooling', 'Coolant pump failure', 'Electric coolant pump failed. Engine overheating - stop safely.'),
    W('radiator', 'P2181', 'Radiator', 'Cooling', 'Cooling system performance', 'Radiator clogged - it can\'t shed the heat. Have it cleaned or replaced.'),
    W('thermostat', 'P0128', 'Thermostat', 'Cooling', 'Thermostat stuck', 'Thermostat sticking closed - risk of overheating. Replace it.'),
    W('airfilter', 'P0101', 'Air filter', 'Fuel & air', 'Air filter clogged', 'Air filter blocked - less air, less power. Replace the filter.'),
    W('fuelfilter', 'P1F00', 'Fuel filter', 'Fuel & air', 'Fuel filter clogged', 'Fuel filter restricted - fuel delivery drops at full load. Replace it.'),
    W('turbo', 'P0299', 'Turbo', 'Turbo & exhaust', 'Turbocharger failed', 'Turbo not building boost. Reduced power - have the turbo replaced.'),
    W('trans', 'P0730', 'Clutch packs', 'Drivetrain', 'Transmission slipping', 'Transmission clutch packs worn. Drive moderately - have it rebuilt.', { module: 'TCM' }),
    W('gasket', 'P1C30', 'Head gasket', 'Engine', 'Head gasket leaking', 'Combustion gas is getting into the coolant - it loses coolant and overheats. Replace the head gasket.'),
    W('chargepipe', 'P1C40', 'Charge pipe', 'Turbo & exhaust', 'Boost leak', 'The charge pipe has split - the boost is escaping. Reduced power: replace the pipe.'),
    W('intercooler', 'P026A', 'Intercooler', 'Turbo & exhaust', 'Charge air cooler efficiency low', 'Intercooler fouled with oil and road dirt - hot intake air. Clean or replace it.'),
    W('lpfp', 'P0627', 'Feed pump', 'Fuel & air', 'Fuel feed pump weak', 'The low-pressure fuel pump is worn - it starves the HP pump at full load. Replace it.'),
    W('hoses', 'P1C50', 'Coolant hoses', 'Cooling', 'Coolant hose leaking', 'A perished hose is weeping coolant. Replace the hoses before one bursts.'),
    W('fan', 'P0480', 'Cooling fan', 'Cooling', 'Cooling fan fault', 'The electric fan motor is failing - it overheats in traffic. Replace the fan.'),
    W('rings', 'P1C70', 'Piston rings', 'Engine', 'Oil consumption high', 'Worn piston rings are letting oil into the cylinders - blue smoke and low oil. Have the rings replaced.'),
    W('pcv', 'P052E', 'PCV valve', 'Engine', 'Crankcase ventilation fault', 'The crankcase vent valve has failed - oil is getting into the intake and burning (blue smoke). Replace the valve.'),
  ];
  const WEAR = {
    petrol: [...WEAR_COMMON,
      W('plugs', 'P0350', 'Spark plugs', 'Ignition', 'Spark plugs worn', 'Ignition misfires under boost. Replace the spark plugs.'),
      W('coils', 'P0351', 'Ign. coils', 'Ignition', 'Ignition coil weak', 'Coil output low - misfires under load. Replace the coils.'),
      W('hpfp', 'P0087', 'Fuel pump', 'Fuel & air', 'Fuel pump worn', 'Rail pressure drops under load. Replace the high-pressure fuel pump.'),
      W('injectors', 'P0172', 'Injectors', 'Fuel & air', 'System too rich', 'Leaking injectors are dribbling fuel - it runs rich, smokes black under load and fouls the plugs. Replace the injectors.'),
      W('cat', 'P0420', 'Catalyst', 'Turbo & exhaust', 'Catalyst efficiency low', 'Catalytic converter worn out. Have it replaced.', { removable: true }),
      W('diverter', 'P0033', 'Diverter valve', 'Turbo & exhaust', 'Diverter valve leaking', 'Torn diaphragm - the valve bleeds boost under load. Replace it.'),
      W('valves', 'P1C60', 'Intake valves', 'Fuel & air', 'Intake valves carboned up', 'Carbon on the intake valves is choking the airflow and causing misfires. Have them walnut-blasted.')],
    diesel: [...WEAR_COMMON,
      W('injectors', 'P0263', 'Injectors', 'Fuel & air', 'Injector balance out of limit', 'Uneven injection - rough running and smoke. Replace the injectors.'),
      W('pump', 'P0087', 'HP pump', 'Fuel & air', 'High-pressure pump worn', 'Rail pressure drops under load. Replace the HP pump.'),
      W('glow', 'P0380', 'Glow plugs', 'Ignition', 'Glow plugs worn', 'Cold starts rough and smoky. Replace the glow plugs.'),
      W('dpf', 'P2463', 'DPF soot', 'Turbo & exhaust', 'Particulate filter full', 'Diesel particulate filter blocked. Reduced power - run a regeneration.', { removable: true, soot: true }),
      W('egr', 'P0401', 'EGR valve', 'Turbo & exhaust', 'EGR valve clogged', 'EGR valve sooted up. Have it cleaned.', { removable: true }),
      W('vgt', 'P0045', 'VGT vanes', 'Turbo & exhaust', 'Turbo vanes sticking', 'Sooted vanes are sticking - boost lags low down. Clean the vanes and actuator.'),
      W('swirl', 'P2015', 'Swirl flaps', 'Fuel & air', 'Swirl flap spindles worn', 'The swirl flaps are worn loose - one could break off into the engine. Replace or blank them.', { removable: true })],
  };


  // live faults (not tied to a worn part)
  const FAULTS = {
    P0234: { title: 'Turbo overspeed', msg: 'Boost beyond the turbo\'s safe range. Reduce the boost map.' },
    P0299: { title: 'Underboost', msg: 'Turbo not reaching target boost.' },
    P0324: { fuel: 'petrol', title: 'Engine knocking', msg: 'Detonation beyond what knock control can pull out. Use higher octane fuel, or take boost and timing out.' },
    P1345: { fuel: 'petrol', title: 'Pre-ignition detected', msg: 'Severe pre-ignition. Engine damage likely - reduce load at low rpm.', color: '#ff5f3d' },
    P0171: { fuel: 'petrol', title: 'System too lean', msg: 'Fuel system can\'t keep up at full load - running lean.' },
    P0087: { title: 'Fuel rail pressure too low', msg: 'Rail pressure collapsing under load. Fuel system at its limit.' },
    P2428: { title: 'Exhaust temperature too high', msg: 'Exhaust gas temperature critical. Reduce load.', color: '#ff5f3d' },
    P0219: { title: 'Engine overspeed', msg: 'Engine speed above its safe limit.' },
    P0730: { title: 'Transmission slipping', msg: 'Torque above the clutch packs\' rating. Drive moderately.', module: 'TCM' },
    P0700: { title: 'Transmission malfunction', msg: 'Transmission in emergency mode. Drive moderately.', module: 'TCM', color: '#ff5f3d' },
    P0420: { title: 'Catalyst efficiency low', msg: 'Emissions fault. Have the vehicle checked.' },
    P2002: { fuel: 'diesel', title: 'Particulate filter missing', msg: 'DPF efficiency below threshold. Reduced power.', color: '#ff5f3d' },
    P0401: { fuel: 'diesel', title: 'EGR flow insufficient', msg: 'EGR not flowing. Emissions fault.' },
    P2463: { fuel: 'diesel', title: 'Particulate filter full', msg: 'Diesel particulate filter: drive at a steady speed to regenerate.' },
    P1C10: { fuel: 'diesel', title: 'Cylinder pressure too high', msg: 'Peak cylinder pressure over the design limit. Reduce fuel, boost or injection timing.', color: '#ff5f3d' },
    P1C02: { title: 'Engine noise', msg: 'Knocking from the bottom end. Have the engine checked before it gets worse.', color: '#ff5f3d' },
    P1C03: { title: 'Engine failure', msg: 'Catastrophic engine failure. The engine has seized - it needs a rebuild.', color: '#ff5f3d' },
    P0217: { title: 'Engine overheating', msg: 'Coolant temperature too high. Reduce speed - power is being limited.', color: '#ff5f3d' },
    P0524: { title: 'Engine oil pressure low', msg: 'Oil pressure too low. Stop the engine and top up the oil.', color: '#ff5f3d' },
    LIMP: { title: 'Drivetrain malfunction', msg: 'Reduced power. Drive moderately - have the vehicle checked.', color: '#ff5f3d' },
  };
  // misfires: P0301-P0310 (the V10's 9 and 10 too - an unknown code would throw in the frame loop)
  const misCode = (n) => 'P03' + String(n + 1).padStart(2, '0');
  for (let c = 0; c < 10; c++) FAULTS[misCode(c)] = { title: `Misfire cylinder ${c + 1}`, msg: 'Engine misfiring. Reduced power - have the vehicle checked.' };

  // ================= presets (per fuel; built from the engine's stock maps) - an engine can bring its own (E.presets) =================
  const add = (base, d) => base.map((v, i) => +(v + (Array.isArray(d) ? d[i] : d)).toFixed(3));
  const PRESETS = {
    petrol: [
      { id: 'stock', name: 'Stock', desc: 'Factory calibration. Safe on RON 95.', needs: {}, make: (e, s) => s },
      { id: 'stage1', name: 'Stage 1', desc: 'More boost and timing on stock hardware. Written for RON 98.', needs: { fuel: ['98', '102', 'e85'] },
        make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => Math.min(b + 0.3, e.turbos.stock[i] * 0.9)), timing: e.axis.map((r) => (r < 2500 ? 0.5 : 1.5)),
          afr: add(s.afr, -0.1), tq: 600, shift: s.shift + 100 }) },
      { id: 'stage2', name: 'Stage 2', desc: 'Needs a downpipe, a bigger intercooler and RON 98+.', needs: { downpipe: ['sport', 'catless'], intercooler: ['big'], chargepipe: ['alu'], fuel: ['98', '102', 'e85'] },
        make: (e, s) => ({ ...s, boost: e.boost.map((b, i) => Math.min(b + 0.5, e.turbos.stock[i] * 0.9)), timing: e.axis.map((r) => (r < 2500 ? 0.5 : r < 4500 ? 1.5 : 2.5)),
          afr: add(s.afr, -0.3), tq: 660, shift: s.shift + 200, vmax: 0 }) },
      { id: 'stage3', name: 'Stage 3 E85', desc: 'Hybrid turbo on E85: port kit, uprated pump and gearbox.', needs: { turbo: ['hybrid', 'big'], injection: ['port'], hpfp: ['uprated'], lpfp: ['uprated'], chargepipe: ['alu'], diverter: ['piston'], fuel: ['e85'], flex: ['kit'], trans: ['uprated'], intercooler: ['big'] },
        make: (e, s) => ({ ...s, boost: e.turbos.hybrid.map((c, i) => Math.max(e.boost[i], c * 0.9)), timing: e.axis.map((r) => (r < 2500 ? 2 : 5)),
          afr: s.afr.map((a) => Math.min(a, 11.9)), tq: 800, shift: s.shift + 300, vmax: 0, shiftSpeed: 1 }) },
      { id: 'stage4', name: 'Stage 4 Race', desc: 'Race single on E85 with water-meth: a built engine, the big port kit, race pumps and a race-built gearbox.',
        needs: { turbo: ['race'], internals: ['built'], gasket: ['oring'], injection: ['portxl'], diinj: ['ext'], hpfp: ['race'], lpfp: ['bucket'], chargepipe: ['alu'], diverter: ['piston'], fuel: ['e85'],
          flex: ['kit'], meth: ['kit', 'dual'], trans: ['race'], intercooler: ['race'], radiator: ['triple'], plugs: ['colder', 'colder2'], coils: ['ho', 'race'] },
        make: (e, s) => ({ ...s, boost: e.turbos.race.map((c, i) => +Math.max(e.boost[i], c * (e.axis[i] > 6000 ? 0.85 : 0.9)).toFixed(2)), // eased up top, where the fuel runs out first
          timing: e.axis.map((r) => (r < 2500 ? 2 : 4)),
          afr: s.afr.map((a) => Math.min(a, 11.7)), tq: e.tq * 2, shift: s.shift + 300, vmax: 0, shiftSpeed: 2 }) },
    ],
    diesel: [
      { id: 'stock', name: 'Stock', desc: 'Factory calibration.', needs: {}, make: (e, s) => s },
      { id: 'stage1', name: 'Stage 1', desc: 'More fuel, a little more boost and advance, on stock hardware.', needs: {},
        make: (e, s) => ({ ...s, iq: [100, 108, 116, 118, 118, 118, 117, 115, 112], boost: e.boost.map((b, i) => Math.min(b + 0.2, e.turbos.stock[i] * 0.9)),
          soi: [0, 0.5, 1, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], rail: s.rail.map((r) => Math.min(2000, r + 100)), smoke: 1.1, tq: 480 }) },
      { id: 'stage2', name: 'Stage 2', desc: 'Needs a bigger intercooler and a freer DPF. EGR off.', needs: { intercooler: ['big'], downpipe: ['sport', 'delete'] },
        make: (e, s) => ({ ...s, iq: [100, 112, 124, 128, 128, 128, 127, 124, 120], boost: e.boost.map((b, i) => Math.min(b + 0.3, e.turbos.stock[i] * 0.92)),
          soi: [0, 1, 1.5, 2, 2, 2, 2, 2, 2], rail: s.rail.map((r) => Math.min(2100, r + 150)), smoke: 1.06, tq: 520, egr: false, shift: s.shift + 100 }) },
      { id: 'stage3', name: 'Stage 3', desc: 'Hybrid turbo, injectors and pump - and a gearbox that can take it.', needs: { turbo: ['hybrid'], injectors: ['uprated'], pump: ['uprated'], intercooler: ['big'], chargepipe: ['alu'], trans: ['uprated'] },
        make: (e, s) => ({ ...s, iq: [100, 118, 140, 148, 150, 150, 148, 144, 138], boost: e.turbos.hybrid.map((c, i) => Math.max(e.boost[i], c * 0.9)),
          soi: [0, 1, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], rail: s.rail.map((r) => Math.min(2400, r + 400)), smoke: 1.04, tq: 620, egr: false, shift: s.shift + 200, vmax: 0 }) },
      { id: 'stage4', name: 'Stage 4', desc: 'Big VGT, 150% injectors and a billet pump at 2,600 bar, water-meth, a built engine and race-built gearbox.',
        needs: { turbo: ['big'], injectors: ['xl'], pump: ['billet'], lpfp: ['uprated'], internals: ['built'], gasket: ['oring'], intercooler: ['race'], chargepipe: ['alu'], radiator: ['triple'],
          downpipe: ['delete'], egr: ['blank'], meth: ['kit', 'dual'], trans: ['race'] },
        make: (e, s) => ({ ...s, iq: [100, 125, 160, 190, 200, 200, 196, 190, 182], boost: e.turbos.big.map((c, i) => +Math.max(e.boost[i], c * 0.9).toFixed(2)),
          soi: [0, 1, 1.5, 2, 2, 2, 2, 2, 2], rail: s.rail.map((r) => Math.min(2600, r + 600)), smoke: 1.04, tq: e.tq * 2, egr: false, dpf: false, shift: s.shift + 200, vmax: 0 }) },
    ],
  };
  // the parts whose options climb in tiers: a preset that needs one of them takes anything above it too (car-tune.js: fits)
  const TIERED = ['internals', 'gasket', 'springs', 'trans', 'transcooler', 'radiator', 'oilcooler', 'intercooler', 'injectors', 'injection', 'diinj', 'hpfp', 'pump', 'lpfp', 'coils', 'meth'];

  window.CarTuneData = { ENGINES, catalogue, PRESETS, TIERED, WEAR, FAULTS, opt, misCode };
})();
