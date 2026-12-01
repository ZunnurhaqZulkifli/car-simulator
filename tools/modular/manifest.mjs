// tools/modular/manifest.mjs - how split.mjs cut drive.html into modules (docs/DRIVE-MODULES.md). MODULES in evaluation
// order, each { file (under public/js/drive), about (its header line), take: the original's top-level statements by
// start line ('a-b': all starting in those lines) or by the name they declare }. Line numbers are the original's
// (SOURCE); PATCHES change single lines first, so they hold.
export const SOURCE = { commit: '0fd0508', file: 'public/drive.html' };

// [line, from, to]: edits made before the split - each one line, matched exactly once
export const PATCHES = [
  // statements split so their parts can live apart
  [1098, 'const RING_R = 80, ROUND0 =', 'const RING_R = 80; const ROUND0 ='], // (the ring's radius is every town's; the roundabout the city's)
  [1459, "const CELL = 40, CAR_R = (CAR.width ?? 1.9) / 2, solids = new Map(); // (CAR_R: half the car's width)", "const CAR_R = (CAR.width ?? 1.9) / 2, solids = new Map(); const CELL = 40; // (CAR_R: half the car's width; CELL: the cells' size - the roads' too, roads/cells.js)"], // (CELL for both)
  [4730, 'let padWs, padHints = {}, padModes = [], padTicks = 0;', 'let padWs, padHints = {}, padModes = []; let padTicks = 0;'],
  [7307, 'let kDim = 0, ugLit = 0;', 'let kDim = 0; let ugLit = 0; const setUgLit = v => (ugLit = v);'],
  // setters: a let is only assigned by its own module; the others call its setter (setX(v) returns v)
  [640, 'let wet = 1;', 'let wet = 1; const setWet = v => (wet = v);'],
  [641, 'let roadMu = 1;', 'let roadMu = 1; const setRoadMu = v => (roadMu = v);'],
  [647, 'let HD = HD0;', 'let HD = HD0; const setHD = v => (HD = v);'],
  [1460, 'let solidBend = null;', 'let solidBend = null; const setSolidBend = v => (solidBend = v);'],
  [1514, 'let batch;', 'let batch; const setBatch = v => (batch = v);'],
  [4009, 'let steeringWheel = new THREE.Group();', 'let steeringWheel = new THREE.Group(); const setSteeringWheel = v => (steeringWheel = v);'],
  [4054, 'let usingModel = false;', 'let usingModel = false; const setUsingModel = v => (usingModel = v);'],
  [4057, 'let popK = 0;', 'let popK = 0; const setPopK = v => (popK = v);'],
  [4730, 'let padWs, padHints = {}, padModes = [];', 'let padWs, padHints = {}, padModes = []; const setPadWs = v => (padWs = v), setPadHints = v => (padHints = v), setPadModes = v => (padModes = v);'],
  [4753, 'let padLog = [], padCleared = 0;', 'let padLog = [], padCleared = 0; const setPadCleared = v => (padCleared = v);'],
  [4994, "loadShown = '';", "loadShown = ''; const setDepotClosed = v => (depotClosed = v);"],
  [5047, 'let fuelShown;', 'let fuelShown; const setFuelShown = v => (fuelShown = v);'],
  [5074, 'let garageClosed = !!startBay;', 'let garageClosed = !!startBay; const setGarageClosed = v => (garageClosed = v);'],
  [5096, 'let shopClosed = false, wasInShop = false;', 'let shopClosed = false, wasInShop = false; const setShopClosed = v => (shopClosed = v), setWasInShop = v => (wasInShop = v);'],
  [5108, 'let homeClosed = !!startUg;', 'let homeClosed = !!startUg; const setHomeClosed = v => (homeClosed = v);'],
  [5119, 'let pitClosed = false;', 'let pitClosed = false; const setPitClosed = v => (pitClosed = v);'],
  [5139, 'let panelOpen = false, panelFit = 1, clusterH = 510;', 'let panelOpen = false, panelFit = 1, clusterH = 510; const setClusterH = v => (clusterH = v);'],
  [5952, 'shake = 0;', 'shake = 0; const setShake = v => (shake = v);'],
  [6025, 'let pull = 0, lastRoll = 0, handedBack = Infinity;', 'let pull = 0, lastRoll = 0, handedBack = Infinity; const setPull = v => (pull = v), setLastRoll = v => (lastRoll = v), setHandedBack = v => (handedBack = v);'],
  [6075, 'let camYaw = state.heading, camPitch = PITCH, wheelSpin = 0, steerIn = 0;', 'let camYaw = state.heading, camPitch = PITCH, wheelSpin = 0, steerIn = 0; const setCamYaw = v => (camYaw = v), setCamPitch = v => (camPitch = v), setWheelSpin = v => (wheelSpin = v), setSteerIn = v => (steerIn = v);'],
  [6515, 'let trafficOn = new Map(), youOn = new Map(), trafficN = 0;', 'let trafficOn = new Map(), youOn = new Map(), trafficN = 0; const setTrafficOn = v => (trafficOn = v), setYouOn = v => (youOn = v), setTrafficN = v => (trafficN = v);'],
  [4530, 'let orbitYaw = 0, orbitPitch = PITCH;', 'let orbitYaw = 0, orbitPitch = PITCH; const setOrbitYaw = v => (orbitYaw = v), setOrbitPitch = v => (orbitPitch = v);'], // (the probes look round: __dbg / __ev)
  [4568, 'let lit = 0, arrows = {}, actx;', 'let lit = 0, arrows = {}, actx; const setActx = v => (actx = v);'], // (tools/drive-settings: actx ??= new AudioContext())
  [4602, 'let crashAt = -1, crashHit = 0;', 'let crashAt = -1, crashHit = 0; const setCrashAt = v => (crashAt = v);'], // (tools/drive-settings: crashAt = -1)
  // ... and the writes in other modules, through them
  [1644, 'batch = new Map();', 'setBatch(new Map());'], [2041, 'batch = new Map();', 'setBatch(new Map());'], [2098, 'batch = new Map();', 'setBatch(new Map());'],
  [2680, 'batch = new Map();', 'setBatch(new Map());'], [2748, 'batch = new Map();', 'setBatch(new Map());'], [2840, 'batch = new Map();', 'setBatch(new Map());'],
  [2894, 'batch = new Map([[0x3a3a3c, []]]);', 'setBatch(new Map([[0x3a3a3c, []]]));'], [3322, 'batch = new Map();', 'setBatch(new Map());'],
  [3428, 'batch = new Map([[ASPH, []]]);', 'setBatch(new Map([[ASPH, []]]));'],
  [1829, 'solidBend = bend;', 'setSolidBend(bend);'], [1856, 'solidBend = null;', 'setSolidBend(null);'],
  [4246, 'steeringWheel = new THREE.Group();', 'setSteeringWheel(new THREE.Group());'], [4340, 'usingModel = true;', 'setUsingModel(true);'],
  [4855, "padWs = new WebSocket('ws://localhost:8765');", "setPadWs(new WebSocket('ws://localhost:8765'));"],
  [5174, 'garageClosed = true;', 'setGarageClosed(true);'], [5175, 'shopClosed = true;', 'setShopClosed(true);'], [5176, 'homeClosed = true;', 'setHomeClosed(true);'],
  [5177, 'pitClosed = true;', 'setPitClosed(true);'], [5178, 'depotClosed = true;', 'setDepotClosed(true);'],
  [5234, 'clusterH = Math.ceil(', 'setClusterH(Math.ceil('], [5234, "getBoundingClientRect().height);", "getBoundingClientRect().height));"],
  [5256, 'padHints = {};', 'setPadHints({});'], [5263, 'padModes = [', 'setPadModes(['], [5263, "b.textContent.trim()]);", "b.textContent.trim()]));"],
  [5572, 'sprung.speed = sprung.accel = lastRoll = 0;', 'sprung.speed = sprung.accel = setLastRoll(0);'], [5573, 'camYaw = state.heading + orbitYaw;', 'setCamYaw(state.heading + orbitYaw);'],
  [6163, 'popK = Math.min(1, Math.max(0, popK + (on ? dt : -dt) / 0.8));', 'setPopK(Math.min(1, Math.max(0, popK + (on ? dt : -dt) / 0.8)));'],
  [6808, 'const on = trafficOn = new Map();', 'const on = setTrafficOn(new Map());'], [6811, 'trafficN++;', 'setTrafficN(trafficN + 1);'], [6813, 'youOn = new Map();', 'setYouOn(new Map());'],
  [7128, 'wet = sk.grip;', 'setWet(sk.grip);'], [7129, 'roadMu = sk.mu;', 'setRoadMu(sk.mu);'],
  [7266, 'padCleared = Date.now();', 'setPadCleared(Date.now());'],
  [7331, 'HD = w.CarHandling?.hd || HD0;', 'setHD(w.CarHandling?.hd || HD0);'],
  [7332, "steerIn = steerInput(steerIn, (keys.has('KeyA') - keys.has('KeyD')) || pad.s, dt);", "setSteerIn(steerInput(steerIn, (keys.has('KeyA') - keys.has('KeyD')) || pad.s, dt));"],
  [7333, 'pull += ((dt > 0 ? (Math.abs(roll) - Math.min(Math.abs(lastRoll), handedBack)) / dt : 0) - pull) * (1 - Math.exp(-dt * 8));', 'setPull(pull + ((dt > 0 ? (Math.abs(roll) - Math.min(Math.abs(lastRoll), handedBack)) / dt : 0) - pull) * (1 - Math.exp(-dt * 8)));'],
  [7334, 'lastRoll = roll;', 'setLastRoll(roll);'], [7345, 'handedBack = state.speed !== v ? Math.abs(state.speed) : Infinity;', 'setHandedBack(state.speed !== v ? Math.abs(state.speed) : Infinity);'],
  [7367, 'wheelSpin += roll * dt / (CAR.tyreR ?? WHEEL_R);', 'setWheelSpin(wheelSpin + roll * dt / (CAR.tyreR ?? WHEEL_R));'],
  [7389, 'fuelShown = l; } else fuelShown = undefined;', 'setFuelShown(l); } else setFuelShown(undefined);'],
  [7400, 'garageClosed = false;', 'setGarageClosed(false);'], [7402, 'shopClosed = false;', 'setShopClosed(false);'], [7404, 'pitClosed = false;', 'setPitClosed(false);'],
  [7406, 'homeClosed = false;', 'setHomeClosed(false);'], [7413, 'wasInShop = atShop;', 'setWasInShop(atShop);'],
  [7426, 'camYaw += Math.atan2(Math.sin(yawTarget - camYaw), Math.cos(yawTarget - camYaw)) * k;', 'setCamYaw(camYaw + Math.atan2(Math.sin(yawTarget - camYaw), Math.cos(yawTarget - camYaw)) * k);'],
  [7427, 'camPitch += (orbitPitch - camPitch) * k;', 'setCamPitch(camPitch + (orbitPitch - camPitch) * k);'],
  [7447, 'shake *= Math.exp(-dt * 5);', 'setShake(shake * Math.exp(-dt * 5));'],
  [7468, 'ugLit += ((under ? 1 : 0) - ugLit) * (1 - Math.exp(-dt * 2.5));', 'setUgLit(ugLit + ((under ? 1 : 0) - ugLit) * (1 - Math.exp(-dt * 2.5)));'],
];

// hand-written files in js/drive that split.mjs leaves alone
export const KEEP = ['debug.js'];

// the modules' versions: an import map giving each js/drive file its ?v=<mtime> (DriveController), so a browser never runs
// an edited module with stale cached ones (docs/DRIVE-MODULES.md, caching)
export const HEAD = `
<script src="/drive/modules.js"></script>
`;

// the boot-error overlay: a classic script in <head>, so it's listening before any module loads. Until main.js has run
// and two frames are drawn (window.__bootDone), an error - a module that won't load, parse or link, a throw while one
// evaluates, a rejected promise nobody caught - shows on the page with its file:line, not only in the console
export const BOOT = `
<script>
(() => { // boot errors on screen (docs/DRIVE-MODULES.md, debugging): off once main.js has run and two frames are drawn
  const seen = new Set(), at = (f, l, c) => f ? \`\${f.replace(location.origin + '/', '')}:\${l}:\${c} \` : '';
  const show = text => {
    if (seen.has(text) || seen.size > 8) return;
    seen.add(text);
    let box = document.getElementById('boot-error');
    if (!box) {
      box = Object.assign(document.createElement('pre'), { id: 'boot-error', textContent: 'The drive failed to start (docs/DRIVE-MODULES.md: debugging)' });
      box.style.cssText = 'position:fixed;z-index:99;left:16px;right:16px;top:16px;margin:0;padding:14px 16px;max-height:60vh;overflow:auto;white-space:pre-wrap;background:#2a0d0f;color:#ffd7d7;border:1px solid #ff5a5a;border-radius:8px;font:13px/1.45 ui-monospace,monospace';
      (document.body || document.documentElement).append(box);
    }
    box.textContent += '\\n\\n' + text;
  };
  const onError = e => {
    if (e instanceof ErrorEvent) show(at(e.filename, e.lineno, e.colno) + e.message + (e.error?.stack ? '\\n' + e.error.stack.split('\\n').slice(1, 5).join('\\n') : ''));
    else if (e.target?.tagName === 'SCRIPT' && e.target.type === 'module') show('could not load ' + (e.target.src || 'the page\\'s module script') + ' or a module it imports (the Network tab says which)');
  };
  const onReject = e => show('unhandled rejection: ' + (e.reason?.stack ?? e.reason));
  addEventListener('error', onError, true); // (capturing: a script that fails to load fires on itself, not up to window)
  addEventListener('unhandledrejection', onReject);
  window.__bootDone = () => { removeEventListener('error', onError, true); removeEventListener('unhandledrejection', onReject); };
})();
</script>
`;

// calls without side effects (they only build and return): statements made of them can move
export const PURE = ['makeRoad', 'nearestSample', 'onGrade', 'uturn', 'k1At', 'atM', 'onCR', 'townOf', 'bender', 'densify', 'townPlan', 'ringRoad', 'street', 'bentStreet', 'grid',
  'kRoad', 'kRing', 'kSpans', 'homeAt', 'beside', 'bez', 'unit', 'ramp', 'run', 'circuit', 'deep', 'nAt', 'naAt', 'nplAt', 'edgeOf', 'apron', 'k1Loop', 'bayAt', 'stationKey', 'nodesOf', 'ugSpot', 'pitSpot',
  'document.getElementById', 'document.querySelector', 'document.querySelectorAll', 'URLSearchParams', 'MID.bend', 'SOUTH.bend', 'CITY_T.bend', 'WEST.bend', 'kq', 'query.get'];

// statements that run in a different place than they did, each with why that changes nothing
export const REORDER = [
  [1238, "W.iC set with the rest of the west road (westhaven.js), before the Genting roads and the bridge: nothing reads W.iC till CLOSED (1239)"],
  [2365, "the road cells filled with the roads (roads/cells.js), before the world is built: ROADS is complete at 1451 and nothing read cells before 2364 (it was declared there)"],
  [5300, "state is made with the roads (state.js), before the world: these three fill it in right after it's made, as before; nothing read state before 5299"],
  [5301, "(as 5300)"],
  [5302, "(as 5300)"],
  [2505, "the resort's buildings now after the surface self-checks (kept in terrain.js): the buildings add meshes and solids, the checks read only the roads and the land"],
  [5132, "the car menu panel (an Object3D, a camera, a listener on #panel-close) now before the fuel and menus code that reads panelOpen: no materials or geometry, so no draw order changes; its own button's only listener"],
  [5136, "(as 5132)"],
  [5137, "(as 5132)"],
  [5166, "(as 5132)"],
  [5420, "the teleport menu's click listener, registered with teleport() (teleport.js) a little later in the same evaluation: the only listener on #teleport"],
  [4089, "the car's model starts loading after the headlights are made (car/load.js needs them): same synchronous evaluation, its .then runs afterwards either way; still before the traffic's models"],
  [4842, "the pad's 15 Hz telemetry timer starts with the pad (input/pad.js, after Settings): no tick runs before evaluation ends either way"],
  [4854, "the pad relay's socket opens with the pad (input/pad.js, after Settings, whose pad tab it redraws): no message can arrive before evaluation ends"],
  [5186, "the keyboard listeners (input/keyboard.js, after every menu onKey opens): the only keydown / keyup / blur listeners on window; no key event runs mid-evaluation"],
  [5193, "(as 5186)"],
  [5196, "the car page wired in last (carpage/bridge.js): its load listener still goes in before frame.src is set (5274), as before; the page can't load mid-evaluation"],
  [5274, "(as 5196)"],
  [5278, "the credit line written with the car page bridge: nothing reads #credit"],
  [5285, "the resize listener with the car page bridge: the only resize listener on window"],
];

export const MODULES = [
  { file: 'cars/index.js', cars: { statement: 321, extra: [620] }, take: [321, 620, 622],
    about: 'the drivable cars: one import per car file (cars/<page slug>.js), in the order the garage lists them and the basement parks them; PARKED.' },
  { file: 'config.js', take: ['625-628'], about: "what the page was opened with (?car=, ?test_drive=1, ?at=) and the car it drives (CAR); starts the Genting land's download." },
  { file: 'physics/tyres.js', take: ['632-823', 'setDriftMode', 'driftOnEl'], about: "the car's tyres and steering: grip by weather and tune, the bicycle model (step) and drift mode's slide; steering self-checks." },
  { file: 'settings.js', take: ['830-845', 'keep'], about: "Settings kept by this browser: graphics (gfx), camera (camSet), this page's own sound volumes (vol)." },
  { file: 'render.js', take: ['850-898', 'TEX_Q', 'texQuality'], about: 'the WebGL renderer, its tone mapping, the scene, camera, sky reflections and the two lights; texture quality.' },

  // roads: the shapes (sampled curves). Each file one road or a group that belongs together; roads/index.js the registry
  { file: 'roads/core.js', take: ['CELL', 'makeRoad', 'nearestSample', 'onGrade', 'ease', 'bez', 'beside', 'unit', 'ramp', 'run', 'edgeOf', 'apron', 'bayAt'],
    about: 'making a road: a curve through points sampled every ~3 m (P, L), laid onto another (onGrade), ramps, offsets, aprons.' },
  { file: 'roads/autobahn.js', take: ['916-924', 'A_STATIONS'], about: 'the autobahn oval (A): 3 lanes each way, its fuel stations.' },
  { file: 'roads/mountain.js', take: ['M', 'atM'], about: 'the mountain loop (M).' },
  { file: 'roads/links.js', take: ['K1', 'K2', 'EXIT1', 'k1At', 'atK2', 'k1Loop'], about: 'the valley road (K1) and the direct road (K2) between the autobahn and the mountain; loops off the valley road.' },
  { file: 'roads/uturns.js', take: ['UP', 'uturn', 'UTURNS'], about: "the autobahn's U-turn flyovers." },
  { file: 'roads/onramp.js', take: ['ON'], about: 'the on-ramp from the valley road onto the autobahn (ON).' },
  { file: 'roads/village.js', take: ['VIL', 'CR', 'onCR', 'SL', 'VL'], about: "the village in the mountain loop and its roads (CR, SL, VL)." },
  { file: 'roads/viewpoint.js', take: ['IV', 'V'], about: "the summit's viewpoint lay-by (V)." },
  { file: 'roads/mechanic.js', take: ['SHOP', 'S'], about: "the mechanic's apron off the valley road (S)." },
  { file: 'roads/towns.js', take: ['townNoise', 'bender', 'densify', 'townPlan', 'townOf', 'RING_R', 'ringRoad', 'street', 'bentStreet', 'grid', 'nodesOf'],
    about: "how a town is laid out: its plan's streets, the bend, its ring road." },
  { file: 'roads/city.js', take: ['STREET_X', 'ROUND0', 'CITY_T', 'ROUND', 'AV', 'RING', 'CITY', 'inCity', 'RB'], about: 'the city: its plan, avenue (AV), ring road, roundabout (RB).' },
  { file: 'roads/westhaven.js', take: ['X4', 'WEST', 'W', '1140-1142', 1238], about: 'Westhaven and the west road to it (W: highway, then autobahn, then highway).' },
  { file: 'roads/midtown.js', take: ['X2', 'MID', 'SOUTH', 'BR', 'BV'], about: 'Midtown and Southgate, the bridge over the autobahn (BR) and the boulevard between them.' },
  { file: 'roads/karak.js', take: ['1153-1170'], about: 'the run to the Genting Highlands and Kuantan (js/karak.js): its roads, roundabouts, places (KP).' },
  { file: 'roads/kuantan.js', take: ['KQ', 'KU', 'KUANTAN_STREETS'], about: "Kuantan's streets (KQ) and the road into it (KU)." },
  { file: 'roads/homes.js', take: ['HOME', 'D', 'Y', 'HOME2', 'D2', 'Y2', 'HOME3', 'HOME4', 'homeAt', 'D4', 'D3', 1181], about: 'the homes (HOMES): each a garage, its drive and yard.' },
  { file: 'roads/runway.js', take: ['RW'], about: "the airfield's runway (RW)." },
  { file: 'roads/westlink.js', take: ['K3', 'EXIT3'], about: 'the west link from the autobahn to Midtown (K3).' },
  { file: 'roads/crossovers.js', take: ['xk', 'XK', 'XW', 'KS', 'ws', 'WS', 'nwDown', 'NW', 'CLOSED'], about: 'the crossovers and the west interchange (XK, XW, KS, WS, NW), the closed lanes.' },
  { file: 'roads/parks.js', take: ['DRAG', 'DP', 'DS', 'MP'], about: 'north of Midtown: the drift park (DP), the drag strip (DS), the mall (MP).' },
  { file: 'roads/carpark.js', take: ['1257-1269'], about: 'the multi-storey car park (CP): decks, ramps, bays.' },
  { file: 'roads/basement.js', take: ['1279-1292'], about: "the basement under home (UG): decks, ramps, a bay for every car." },
  { file: 'roads/circuit.js', take: ['1309-1338'], about: 'the racetrack (T), its road (TR) and pit lane (PL), the team garage (PIT).' },
  { file: 'roads/nordschleife.js', take: ['1344-1368'], about: 'the Nordschleife (NR), its pits (NPL), the Ring road up to them (NA) and its U-turn (NU).' },
  { file: 'roads/bypass.js', take: ['BP1', 'BP2'], about: 'the Ring bypass (BP1, BP2).' },
  { file: 'roads/roadside.js', take: ['SIDE', 'SIGHTS', 'KQ_PARKS'], about: "the roadside aprons: fuel stations, workshops, the Genting sights, Kuantan's car parks." },
  { file: 'roads/depot.js', take: ['TD', 'TDA', 'TANKER_DEPOT'], about: "the fuel depot's loop (TD) and tank farm, where the tanker loads." },
  { file: 'roads/fuel.js', take: ['RNR', 'stationKey', 'HT', 'HOME_BAY', 'FUEL_SITES'], about: "fuel: every station's lay-by and tanker bay (FUEL_SITES), the house's tanker loop (HT)." },
  { file: 'roads/lists.js', take: ['STREETS', 'JUNCTIONS', 'ROADS'], about: 'STREETS, JUNCTIONS and ROADS - every road the car can drive on.' },
  { file: 'roads/cells.js', take: ['2364-2395'], about: 'the roads in 40 m cells: eachNear, onRoad (the road under a point, its height).' },
  { file: 'roads/index.js', barrel: true, take: [], about: 'the road registry: every road file, in the order they are built (export *).' },

  { file: 'state.js', take: ['startBay', 'startUg', '5296-5302', 'inSite', 'inPit', 'inBay', 'atHome', 'inUgBay', 'inGarage', 'homeGarage'],
    about: "the car's live state (state: where it is, its speed and steering), where a drive starts, and where the car is (atHome, inPit, inUgBay ...)." },

  // the world drawn
  { file: 'world/build.js', take: ['CAR_R', '1460-1526'], about: 'what the world is built with: solids (what the car hits, in 40 m cells), strips along roads, merged batches.' },
  { file: 'world/road-meshes.js', take: ['1528-1694'], about: 'the roads drawn: ground, autobahn, U-turns, links, village roads, city streets and kerbs.' },
  { file: 'world/lamps.js', take: ['1698-1740'], about: 'street lamps and floodlights (POLES, POOLS, GLOWS), windows lit at night.' },
  { file: 'world/towns.js', take: ['1744-2036'], about: "the towns' buildings, landmarks and street lamps; the airfield's." },
  { file: 'world/bridge.js', take: ['2039-2057'], about: 'the bridge over the autobahn.' },
  { file: 'world/runway.js', take: ['2060-2078'], about: 'the runway: asphalt, markings, numbers.' },
  { file: 'world/carpark.js', take: ['2081-2151'], about: 'the multi-storey car park built: slabs, walls, ramps, bays.' },
  { file: 'world/ferris.js', take: ['2154-2183'], about: "Midtown's big wheel." },
  { file: 'world/sites.js', take: [2186, '2204-2248'], about: 'sites things stand on in their own axes; start lines and pit garages.' },
  { file: 'world/tracks.js', take: ['2253-2362'], about: 'the racetrack, the Nordschleife, the drift park, the drag strip and the mall built.' },
  { file: 'world/terrain.js', take: ['2401-2501', '2543-2548'], about: "the land: terrain heights (terrainAt, surfaceAt), its mesh, the trees; the car rests on the roads (self-checks)." },
  { file: 'world/merge.js', take: ['mergeSite', 'boxSolid'], about: "a site's meshes merged by kind, its boxes made solid on the land." },
  { file: 'world/resort.js', take: ['2505-2538'], about: 'the Genting Highlands resort and Gohtong Jaya buildings.' },
  { file: 'world/stations.js', take: ['2552-2575'], about: 'fuel stations built (STATIONS).' },
  { file: 'world/ring-uturn.js', take: ['2579-2612'], about: "the Ring road's U-turn built." },
  { file: 'world/depot.js', take: ['2617-2704'], about: "the fuel depot built, the tanker bays' tanks." },
  { file: 'world/homes.js', take: ['2707-2737'], about: 'the homes built: garage and house.' },
  { file: 'world/basement.js', take: ['2744-2787'], about: 'the basement built (ugShell).' },
  { file: 'world/workshops.js', take: ['2791-2821'], about: 'workshops built (SHOPS).' },
  { file: 'world/crossovers.js', take: ['2826-2877'], about: 'the crossovers built.' },
  { file: 'world/west-road.js', take: ['2882-2923'], about: 'the west road built.' },
  { file: 'world/karak.js', take: ['2928-3438'], about: "the Genting / Kuantan run's roads as stripe specs, its plazas, signs, sights, the SkyWay and Kuantan." },
  { file: 'world/karak-tiles.js', take: ['3445-3597'], about: "the run's land and roads drawn tile by tile near the car (kBuild, karakTick)." },
  { file: 'world/village.js', take: ['3603-3682'], about: "the village's buildings." },
  { file: 'world/solids.js', take: ['3685-3686'], about: "every box in the world that stands at bumper height made solid." },

  { file: 'physics/collide.js', take: ['3697-3749'], about: "collisions: the car's three circles against the solids and the traffic (collide), a knock with an NPC, a frame's move in short steps." },
  { file: 'physics/checks.js', take: ['3753-3880'], about: "collision self-checks: walls stop the car, every lane clear of solids, every car's U-turn at the Ring road, a rig's swept path round the depot and house loops, the basement's bays." },

  { file: 'car/body.js', take: ['3885-4048'], about: "the car: its groups (car, body), materials, the stand-in X1 built from primitives until the model loads, the cabin, wheels, the dash anchor." },
  { file: 'car/model.js', take: [4054, '4056-4088'], about: "the car's model's parts by name (modelParts), its lamp groups and pop-up pods, usingModel." },
  { file: 'car/rig.js', take: ['4351-4466'], about: "the semi-trailer, for a car with `trailer` (the Actros): built from its model, dragged after the kingpin (rigStep), posed, its span (rigSpan)." },
  { file: 'car/parked.js', take: ['4475-4518'], about: "the basement's parked cars: every other drivable car's model in its bay, loaded and warmed as you near (ugTick)." },
  { file: 'input/look.js', take: ['4520-4540', 'setCam'], about: "keys held (keys), the chase camera's pitch and distance, looking round (two-finger swipe, the pad's touchpad), setCam." },
  { file: 'audio.js', take: ['4566-4634'], about: "this page's own sounds on one AudioContext: the turn signals and their tick (showSignal, relayTick), crashes." },
  { file: 'carpage/frame.js', take: ['4702-4718'], about: "the car page's iframe (frame) and what it reports (carPage); the throttle and brake limiters." },
  { file: 'ui/notice.js', take: ['4794-4801'], about: "notice(): a line of text over the view for a few seconds." },
  { file: 'input/pad-link.js', take: [4729, 'padWs', 'setPadWs', 'padLink', '4753-4756'], about: "the phone pad's state: its input (pad), its socket, link health and log (kept by this browser)." },
  { file: 'render/css3d.js', take: ['4894-4911'], about: "the CSS3D layer under the WebGL canvas that draws the car page as the cluster, and the HUD anchor." },
  { file: 'ui/fuel.js', take: ['atPump', '4929-5054'], about: "fuel: which pump the car is at, the fuel tanks (/tanks, a test drive's own copy), the HUD's gauges, the tanker's loading and unloading." },
  { file: 'ui/menus.js', take: ['5059-5067', '5074-5079', '5095-5103', 'inShop', '5107-5128'], about: "the garage, mechanic, home and pit menus: their car lists, swapCar, when each opens." },
  { file: 'ui/panel.js', take: ['5132-5166'], about: "the car menu (Tab): the car page over the view at 1:1 (setPanel, panelOpen)." },
  { file: 'camera.js', take: ['inCar', 'tintGlass', '4635-4698', 6025], about: "the view: in-car or chase (setView), the windows tinted from inside, the sense of speed (FOV, lag), the wind's sound." },
  { file: 'ui/map.js', take: ['5309-5419', '5429-5447', '5452-5567', 'drawMap'], about: "the mini map (drawMap, MAP_ROADS, markers), the teleport menu (TELEPORTS), the overview map (')." },
  { file: 'ui/timers.js', take: ['5584-5607', '5614-5684'], about: "the Nordschleife lap timer and its leaderboard, the drift mode switch on the HUD, the drag strip timer." },
  { file: 'ui/telemetry.js', take: ['5744-5855'], about: "the telemetry panel: g-meter, pedals, temperatures, worn parts (drawTele, drawWear)." },
  { file: 'fx/smoke.js', take: ['5857-5998'], about: "exhaust smoke, backfire flames, an engine blowing (fumes, oil, steam, the flash)." },
  { file: 'fx/skids.js', take: ['6003-6022', '6026-6072'], about: "skid marks (one dynamic mesh) and tyre smoke (tyres)." },
  { file: 'car/suspension.js', take: ['6074-6105'], about: "the body on its springs: pitch, roll and bounce (suspension), the steering wheel's and wheels' turn; the camera's yaw and pitch state." },
  { file: 'teleport.js', take: ['teleport', '5420-5426'], about: "teleport(): the car set down somewhere, stopped, facing along the road (the teleport menu's buttons, the pad, probes)." },
  { file: 'weather/state.js', take: ['6110-6142'], about: "time and weather: SEASONS, SKIES, the weather picked (hour, season, sky; kept by this browser and ?hour= / ?season= / ?sky=), sunAt." },
  { file: 'car/lights.js', take: ['6146-6180'], about: "the headlights (SpotLights at the lamps, dipped or high beam), their level per car, high-beam flashing, pop-up lamps (headlightsTick)." },
  { file: 'carpage/switches.js', take: ['4804-4841'], about: "the car page's switches the pad and the loop reach: traction control, the drive's rear share, the sound mixer's rows, tune maps, the beam level." },
  { file: 'car/load.js', take: [4089], about: "the car's model loaded (CAR.model): its parts found by name, painted, glass cleared, wheels hung, the steering wheel and cluster placed, lamps keyed; the trailer built." },
  { file: 'world/reflectors.js', take: ['6188-6274'], about: "reflector posts, plates and their glints in the headlights." },
  { file: 'world/streetlights.js', take: ['6276-6333'], about: "street lamps and floodlights drawn (instanced heads and pools), the runway lights, nearLights (the PointLights that follow the car)." },
  { file: 'traffic/lanes.js', take: ['6342-6491'], about: "TRAFFIC: which roads carry traffic, their lanes, speeds and density; top speeds through bends (vmaxOf), where roads meet (ends, branch, exits, turns, head-on checks)." },
  { file: 'traffic/npcs.js', take: ['6492-6552'], about: "the traffic spawned on every road in TRAFFIC (npcs), and what each car knows of the others (carsNear, roomAt, youAt)." },
  { file: 'traffic/signals.js', take: ['6562-6709'], about: "traffic lights (SIGNALS): where they stand, their phases (sigStep, signalsTick), poles and lamps." },
  { file: 'traffic/drive.js', take: ['6715-6782'], about: "how an NPC picks its way: moveTo, plan, who waited longer, clear to go, the road's end." },
  { file: 'traffic/models.js', take: ['6784-6806'], about: "the NPCs' models (instanced, nearest 10 of each), their boxes and lamps." },
  { file: 'traffic/tick.js', take: ['6807-7010'], about: "trafficTick: every NPC moved each frame (IDM car-following, lanes, junctions, U-turns), drawn as models near you and boxes further out; npcNear for collisions." },
  { file: 'weather/sky.js', take: ['7014-7175', 'ugLit', 'setUgLit'], about: "the weather drawn: rain and snow, the seasons' ground cover, live weather (Open-Meteo), skyTick (sun, sky, fog, lamps, the road's grip); the time & weather menu (\\)." },
  { file: 'ui/settings.js', take: ['7178-7179', '7199-7206', '7214-7290'], about: "the Settings menu (]): graphics (setGfx), camera, audio and pad tabs, the pad's log and link status, the FPS meter." },
  { file: 'input/pad.js', take: ['4731-4751', '4757-4793', '4842-4886', 'overview', 'padTicks'], about: 'the phone pad: its input, link, log, what it is sent.' },
  { file: 'input/keyboard.js', take: ['onKey', 'topOpen', '5183-5195'], about: "the keyboard: onKey (every key the drive answers), topOpen (what Esc closes), the window's key listeners - and which keys go to the car page." },
  { file: 'carpage/bridge.js', take: ['5196-5291'], about: "the car page wired in: once it loads, its keys, hooks (backfire, engine blow), lamps and pad hints; its src set (test drives too), the credit line, resize." },
  { file: 'loop.js', take: ['7294-7306', 'kDim', '7308-7489'], about: "the warm-up (the run's tiles built and every object drawn once at load) and the frame loop: the car page's pull, steering, collisions, the camera, every tick, the render." },
];
