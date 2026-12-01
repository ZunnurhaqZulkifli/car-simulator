// world/terrain.js - Malaysia's land: terrain heights (terrainAt, surfaceAt: world/land's), the runs' land grids, its mesh and the trees; the car rests on the roads (self-checks). Uses: world/land, roads, render, world/road-meshes, world/build, three.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import KARAK from '../../karak.js?v=6';
import JOHOR from '../../johor.js?v=1';
import { LANDS, setLand } from './land.js';
import { scene, renderer } from '../render.js';
import { ROADS, STREETS, T, TR, W, X4, GB, SB, KARAK_ROADS, JOHOR_ROADS, KU, D3, Y3, D4, Y4, HOME, D, XK, XW, KS, WS, NW, UTURNS, CP_ROADS, eachNear, onRoad, BR, CITY, inCity, AV, VIL, CR, SL, VL, UG_RAMPS, UG, UG_ROADS, NA, NU, M, K1, K2, A, K3, BP1, BP2, V, S, TD, TDA, HT, FUEL_SITES, RW, SIDE, JSIDE, SIGHTS, ON, nearStation } from '../roads/index.js';
import { solid, setPiece, piece, PIECE, addSpan, extra } from './build.js';
import { ground } from './road-meshes.js';
// The land round the mountains and north up the Ring road: a terrain mesh over the box below, flat at its edges where
// it meets the plain (y 0).
// Near a road it follows the road (a ditch alongside, so the coarse grid never pokes through the asphalt); away from
// it, the roads' general height plus peaks and valleys that grow with distance; valley floors stop at the plain
export const LAND = { x0: 2100, x1: 9705, z0: -2000, z1: 3895 }; // (north to 615 m past the Ring road's end - the Nordschleife's hills, Germany's now, were to z 7405 - a whole number of the mesh's 15 m rows: every corner south of it where it was)
// a run's land (js/karak-terrain.bin, js/johor-terrain.bin): 20 m grid points in 960 m tiles, each height and flag (1
// under a road, 2 over the tunnel, 3 the hills' own land); bilinear between them. at and height undefined off its tiles
export function landGrid(T, data) {
  const N = T.tile + 1, index = new Map(T.tiles.map(([i, j], t) => [i + ',' + j, t]));
  const at = (gi, gj) => { // the grid point's [height, flag], or undefined (on a tile's edge, either tile's)
    const ti = Math.floor(gi / T.tile), tj = Math.floor(gj / T.tile);
    for (const [a, b] of [[ti, tj], [ti - 1, tj], [ti, tj - 1], [ti - 1, tj - 1]]) {
      const t = index.get(a + ',' + b), u = gi - T.tile * a, v = gj - T.tile * b;
      if (t === undefined || u < 0 || v < 0 || u > T.tile || v > T.tile) continue;
      const h = data[t * N * N + v * N + u];
      return [(h >> 2) / 5 - 100, h & 3];
    }
  };
  const height = (x, z) => {
    const fi = (x - T.x0) / T.cell, fj = (z - T.z0) / T.cell, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    if (!a || !b || !c || !d) return;
    return a[0] * (1 - u) * (1 - v) + b[0] * u * (1 - v) + c[0] * (1 - u) * v + d[0] * u * v;
  };
  return { T, N, W: T.cell * T.tile, index, data, at, height };
}
export const KARAK_GRID = landGrid(KARAK.terrain, LANDS.karak), JOHOR_GRID = landGrid(JOHOR.terrain, LANDS.johor);
export const KT = KARAK_GRID.T, KT_N = KARAK_GRID.N, KT_W = KARAK_GRID.W, ktIndex = KARAK_GRID.index, KARAK_LAND = KARAK_GRID.data, ktAt = KARAK_GRID.at, karakLand = KARAK_GRID.height;
export const johorLand = (x, z) => { const h = JOHOR_GRID.height(x, z); return h === undefined ? h : Math.max(-0.1, h); }; // (the plain's -0.1 is stored as -0.2: the plain where it's faded down to it, by the city)
// the Nordschleife's samples the hills' general height was made with (it's Germany's now: countries/de) - every 150 m
// of it, its pit lane and garages, [x, y, z] as they were, in their place before the Ring road's: Malaysia's land keeps
// its shape
export const RING_COARSE = [
  [6779.5, 286.4, 1841.7], [6899.661128036325, 290.8783031172487, 1923.9956131895449], [7003.857120641915, 289.8651468322767, 2013.373891664913], [7082.044992830271, 282.3615050760988, 1886.6469507378415], [7205.806049621676, 269.12194414770954, 1806.0625648136381],
  [7346.409808173503, 259.2295712332336, 1831.1072362977038], [7487.107662872154, 254.50894358967304, 1878.5828970614077], [7633.1640129531415, 251.0919532691048, 1866.2244747954385], [7739.706164809782, 248.3006090564977, 1954.279435712434], [7831.988650943795, 247.7066192328354, 2065.4757796274275],
  [7968.759771833871, 245.07987684975728, 2109.434555799397], [8047.235477436318, 236.7666520167894, 2215.1347926143617], [8164.775888008656, 228.89177682452586, 2306.247335282925], [8288.648258072582, 228.25106491306994, 2390.787074757752], [8398.486979693384, 235.73672647095756, 2491.4332318291995],
  [8492.873180106073, 247.64411169702316, 2607.4015867624234], [8575.422297265717, 257.92444878874625, 2729.944594234521], [8565.279576867993, 261.0213979606889, 2876.618638596667], [8518.135714398935, 259.04860006145014, 3018.2029315063833], [8499.99593046404, 254.4257486645483, 3166.8217657545315],
  [8512.851012864228, 241.7159064586916, 3315.661091034788], [8549.141484780359, 228.96970897563577, 3460.3189530040936], [8610.327143732256, 223.05980969652575, 3597.0948607470227], [8667.878103008223, 218.94434048020702, 3735.513099917011], [8732.21884177455, 214.17041951482472, 3870.3247393511942],
  [8847.578450288027, 207.78341920379194, 3963.4919092276396], [8980.886379310516, 200.40895508545134, 4030.2890160464735], [8923.661478079684, 192.2604971919061, 4138.986309273153], [8785.238404145442, 183.90929330149103, 4195.937253270254], [8663.912500120467, 173.33280831159107, 4281.448704077613],
  [8547.934435309437, 160.6503613839135, 4374.52775574764], [8440.982857953642, 150.98513566557514, 4478.942296488027], [8334.894382468803, 147.1600556898113, 4584.046523892184], [8272.884408435571, 146.86757486636444, 4720.288887616416], [8259.249396468555, 148.49258067772772, 4867.197584182732],
  [8172.627172064492, 147.03582729334784, 4982.321533270594], [8167.467525463357, 140.69984227956817, 5110.772330676033], [8049.687079388137, 136.0753331750626, 5203.33411215366], [7947.234418152398, 135.1967515051396, 5312.548561883574], [7838.6212157112595, 133.20652209053785, 5415.971071853554],
  [7749.949702595843, 129.3930166503065, 5536.4119676529945], [7756.987669869999, 128.39707119044158, 5682.256028309962], [7846.384434606927, 123.2545358856541, 5774.750504047593], [7978.725264048478, 106.93923284254778, 5834.725599010393], [7989.000145918958, 90.72192925989039, 5943.875285018834],
  [7860.612686004993, 80.79406875078399, 6019.7777011726475], [7795.984306904559, 67.45939401777892, 6146.846824296238], [7706.736966029373, 56.739745427685385, 6264.642844995531], [7564.589656655247, 54.71719108042194, 6256.037777685586], [7440.395128404565, 53.006685147434446, 6172.023336744508],
  [7340.00911555365, 42.08371532002931, 6099.329114147241], [7212.914980951561, 26.620164777590023, 6156.656524081759], [7063.603484710954, 14.584335182379888, 6164.210473954059], [6917.226598116684, 6.437289345024821, 6134.019045530296], [6837.1507233880975, 3.1350418744634583, 6247.014414064956],
  [6775.310549853699, 5.656781891581839, 6361.95453114259], [6634.600938474148, 10.796986563232533, 6413.568604329867], [6489.025297900224, 14.599480082648011, 6449.055522800909], [6342.652109738483, 20.3675103170575, 6481.162276564901], [6219.585202486942, 27.501650070806956, 6565.708957651998],
  [6086.888468295374, 36.87521004562694, 6604.137533817037], [6061.233618925718, 45.73921605492346, 6461.416805670308], [6064.435769942414, 52.56623791706801, 6311.922843365308], [6041.234417164369, 63.173399669747944, 6164.894441449025], [5958.620838911223, 70.67467626045033, 6042.070438299826],
  [5830.798983572387, 73.80340106116812, 5965.2212428905], [5692.007026687571, 80.17432546020754, 5908.754058869061], [5543.677771193472, 95.45665103876006, 5904.894399994428], [5395.614501221982, 115.7113284973832, 5895.5419233620605], [5247.169914994263, 127.33211874253813, 5877.932822775877],
  [5102.493347124433, 132.3479637001295, 5838.86481989053], [4975.083943456123, 143.07497737854172, 5763.456016229142], [4846.986836778982, 157.7891486517332, 5687.940170121458], [4704.78434033525, 178.08377908756196, 5665.874192535248], [4572.852775172503, 198.07580104381412, 5733.44570095519],
  [4455.1038683322495, 211.14833630278343, 5825.268125874762], [4322.757624965018, 220.1850957801623, 5885.940480924917], [4174.901525542444, 219.19365479208057, 5910.3635817287395], [4078.3440434554873, 210.90020581114814, 5857.387553759625], [4186.083484206171, 209.84105252538924, 5756.761513232555],
  [4304.271573260099, 216.69927950030322, 5665.3926191711935], [4279.674616778569, 219.50507792260657, 5609.806764313908], [4179.743331159616, 217.46682681061378, 5715.655059113874], [4037.173012421907, 221.06193566857598, 5761.998319650802], [3892.7667059085356, 234.79225271670808, 5794.688624799967],
  [3783.541494028004, 256.78049494000373, 5894.041346690082], [3755.639310713212, 276.197718537914, 6031.641983421659], [3683.3451781042972, 287.99994227721857, 6159.263667453724], [3545.840889708812, 289.75687066352606, 6137.385586009833], [3401.1816237786043, 284.3452286032483, 6098.6145609215355],
  [3295.5002518270194, 278.0119834247269, 5996.730747887949], [3157.715767213816, 267.0985541503995, 5948.2093672640785], [3062.422909245328, 251.764175586438, 5833.818447845391], [3092.7122448744008, 243.15530543484763, 5693.262217591598], [3086.6695680742114, 235.58183003420004, 5556.866238245869],
  [2951.8677148895, 223.47369188624918, 5499.804228491401], [2923.250205272366, 213.0911340775171, 5355.919077161518], [3006.1681421907942, 211.95067552931087, 5265.825411793447], [3155.6312810466166, 215.81780829717107, 5277.4316888251815], [3246.267608304061, 220.3350696941645, 5177.909198553981],
  [3329.4301547914956, 219.87089333652713, 5054.019718289705], [3342.4918504875604, 213.2923228286224, 4908.170583358305], [3340.868818869097, 210.33321435250423, 4758.412124270725], [3423.01028247877, 212.8354197604259, 4644.2619257977685], [3557.67098045283, 214.2230102433754, 4586.074242639499],
  [3656.6452822027973, 210.8264095120888, 4473.98502787913], [3723.4369290932873, 203.11467085984464, 4340.012696782563], [3840.978683004362, 196.15210727525061, 4250.913222014103], [3970.5784326271396, 195.766579356818, 4180.388407147746], [4114.3818615905275, 197.9665065966508, 4138.955442936749],
  [4257.729045696984, 202.94499068637285, 4096.758024981284], [4390.860822996295, 207.85204337992374, 4147.873174905778], [4523.814657833201, 208.80850841817366, 4163.214586414016], [4645.133490437538, 211.39725357801134, 4075.724991361885], [4575.331367989336, 216.04180027215867, 3959.534623264743],
  [4435.981476356826, 218.86024089177954, 3904.6743876362916], [4318.43306866441, 226.42131776053137, 3823.3915718151547], [4287.909360405085, 232.73550921286528, 3679.052219027316], [4377.245806943375, 232.84987784528633, 3565.892060588817], [4508.965342958297, 228.3621193863241, 3494.29768183422],
  [4637.359987268365, 218.0104354963271, 3417.4577804040077], [4765.704056543397, 209.44301098532137, 3340.412924980152], [4894.393034850375, 209.2, 3263.352326625806], [5023.054759011791, 209.2, 3186.2479315780065], [5151.7078455756155, 209.3445580885702, 3109.1300928907185],
  [5279.704387916111, 213.42604181275718, 3031.0503507880585], [5407.353742711541, 220.32778976226555, 2952.590170682575], [5534.115443210076, 230.60904199024827, 2873.06195609551], [5661.025264586048, 238.56414559514434, 2793.511245655936], [5787.993701114649, 244.9398474011715, 2713.905223816132],
  [5914.87311093696, 252.38350196464893, 2634.2457248869114], [6041.810404310051, 257.69518788053404, 2554.519137077135], [6168.642214283858, 258.8378706423631, 2474.4664698567162], [6273.451196152531, 256.4272877074755, 2368.18809086444], [6368.842120932692, 254.53187379099708, 2252.4530643040275],
  [6457.523248970957, 258.81539709809385, 2132.070839096895], [6543.645353532427, 267.8283965377353, 2011.6838307961636], [6630.52570014378, 277.4559254491521, 1892.5338466525438], [6766.651646695505, 285.7451276351237, 1849.3520233506636], [4663.957239688393, 214.94945472105013, 3397.9277377462154],
  [4781.101140865338, 209.22211393351407, 3304.8272043563115], [4910.038050990092, 209.2, 3228.324297600197], [5038.67220980235, 209.2, 3151.298370167962], [5166.62265764728, 209.72055868297778, 3073.158113670015], [5302.0807975248035, 214.7256006720329, 3009.822162855451],
  [4885.605436226097, 209.2, 3225.4603340161666], [5014.327031220598, 209.19857672845615, 3148.3532588684575],
].map(([x, y, z]) => ({ x, y, z }));
export const coarse = ROADS.filter(r => r !== T && r !== W && (!r.name || r === GB) && !r.plaza && r.run !== 'johor' && ![KU, D3, Y3, D4, Y4].includes(r) && ![XK, XW, KS, WS, NW].includes(r) && !UTURNS.includes(r) && !STREETS.includes(r) && !CP_ROADS.includes(r) && !r.under)
  .flatMap(r => [...(r === NA ? RING_COARSE : []), ...r.P.filter((_, i) => i % 50 === 0)]), noise = new ImprovedNoise(); // (the flat city and track, and the flyover, don't shape the hills, nor the far-off run to Johor; every 150 m keeps the bigger land quick to build)
export function terrainAt(x, z) {
  const edge = Math.min(x - LAND.x0, LAND.x1 - x, z - LAND.z0, LAND.z1 - z);
  if (edge <= 0) return karakLand(x, z) ?? johorLand(x, z) ?? -0.1; // the plain, or a run's land
  let near = Infinity, sw = 0, sy = 0; // the road's height near here, weighted 1/d^4 (so: the road's own height on it)
  eachNear(x, z, 2, (r, i) => {
    if (r === BR || r === XK || r.under || (r === GB && GB.bridge(i))) return; // (on piers, or under the land)
    const d2 = (r.P[i].x - x) ** 2 + (r.P[i].z - z) ** 2, w = 1 / (d2 * d2 + 1e-6);
    near = Math.min(near, d2); sw += w; sy += w * (r === SB && SB.bridge(i) ? 0 : r.P[i].y - r.dip); // (the city link's viaduct: the flat under it, level with the roads it crosses)
  });
  let fw = 0, fy = 0, fd = Infinity, n = 0; // the general height (1/d^2 over coarse samples) and the noise on it
  for (const p of coarse) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; fd = Math.min(fd, q); fw += 1 / (q + 1); fy += p.y / (q + 1); }
  for (let o = 0, a = 1, f = 1 / 700; o < 4; o++, a /= 2, f *= 2) n += a * noise.noise(x * f, z * f, 7.3);
  const far = fy / fw + n * (40 + 220 * THREE.MathUtils.smoothstep(Math.sqrt(fd), 60, 900));
  const h = sw ? THREE.MathUtils.lerp(sy / sw, far, THREE.MathUtils.smoothstep(Math.sqrt(near), 10, 70)) : far;
  const town = THREE.MathUtils.smoothstep(Math.min(x - CITY.x0, CITY.x1 - x, z - CITY.z0, CITY.z1 - z), -120, 0); // the city's flat
  const vil = THREE.MathUtils.smoothstep(VIL.r + 90 - Math.hypot(x - VIL.x, z - VIL.z), 0, 90); // and the village's
  return THREE.MathUtils.lerp(-0.1, Math.max(-0.1, THREE.MathUtils.lerp(THREE.MathUtils.lerp(h, VIL.y - 0.05, vil), -0.05, town)), THREE.MathUtils.smoothstep(edge, 0, 300)); // floors meet the plain
}
// what the car rests on: the road itself on a road, the land off it (near: the car's height, see onRoad)
export const surfaceAt = (x, z, near) => { const r = onRoad(x, z, near); return r.on ? r.y : terrainAt(x, z); };
setLand(terrainAt, surfaceAt);

export let terrain; export const lands = []; // (the mesh: its userData.kind for the seasons - weather/sky.js)
setPiece('core'); // (world/build: the land's piece)
{ // the terrain mesh, ~15 m grid, coloured grass, then rock where steep or high, then snow (high only round the
  // mountain loop: the hills north of it, as high, stay green)
  const w = LAND.x1 - LAND.x0, h = LAND.z1 - LAND.z0;
  const tg = new THREE.PlaneGeometry(w, h, Math.round(w / 15), Math.round(h / 15)).rotateX(-Math.PI / 2)
    .translate((LAND.x0 + LAND.x1) / 2, 0, (LAND.z0 + LAND.z1) / 2);
  const tp = tg.attributes.position, col = [], c = new THREE.Color(), kind = new Uint8Array(tp.count); // 0 grass, 1 rock, 2 snow
  for (let i = 0; i < tp.count; i++) { // the grid's corners near a road kept just under its asphalt: a corner out past a flat street's edge, a hair
    // above it, tilted its triangle up through the asphalt (the avenue south of the city, down to one lane between grass)
    const x = tp.getX(i), z = tp.getZ(i);
    let y = terrainAt(x, z);
    eachNear(x, z, 1, (r, j) => { const q = r.P[j]; if (!r.under && y > q.y - 0.05 && y < q.y + 0.5 && Math.hypot(q.x - x, q.z - z) < r.half + 21) y = q.y - 0.05; }); // (21: a 15 m cell's diagonal)
    tp.setY(i, y);
  }
  tg.computeVertexNormals();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), up = tg.attributes.normal.getY(i);
    const y = tp.getY(i) - 1000 * THREE.MathUtils.smoothstep(Math.hypot(Math.max(3700 - x, 0, x - 6200), Math.max(-1100 - z, 0, z - 1800)), 0, 400);
    kind[i] = y > 240 ? 2 : up < 0.72 || y > 200 ? 1 : 0;
    c.setHex([0x5a7a4a, 0x7d776e, 0xf2f4f6][kind[i]]);
    col.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(terrain = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true })));
  terrain.userData.kind = kind; // (the season and snow recolour it)
  // the basement ramp's cover: no land (or the plain under it) inside it, from the garage's back wall to where the land's
  // own 15 m triangles have closed over its roof for good (UG.cover)
  const gx = Math.round(w / 15), gz = Math.round(h / 15), meshY = (x, z) => { // the mesh's height at (x, z), on its triangles
    const fx = (x - LAND.x0) * gx / w, fz = (z - LAND.z0) * gz / h, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, at = (a, b) => tp.getY((j + b) * (gx + 1) + i + a);
    return u + v <= 1 ? at(0, 0) + u * (at(1, 0) - at(0, 0)) + v * (at(0, 1) - at(0, 0)) : at(1, 1) + (1 - u) * (at(0, 1) - at(1, 1)) + (1 - v) * (at(1, 0) - at(1, 1));
  };
  const R0 = UG_RAMPS[0], open = R0.P.findLastIndex(p => p.z < UG.z1 - 6 && [UG.x0, HOME.x, UG.x1].some(x => meshY(x, p.z) < p.y + UG.h - 0.05)); // (the roof's top: h - 0.1 over the ramp)
  UG.cover = (R0.P[open + 1] ?? R0.P[R0.N]).z;
  const cut = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), UG.x0 - 0.005), new THREE.Plane(new THREE.Vector3(1, 0, 0), -UG.x1 - 0.005),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), UG.cover), new THREE.Plane(new THREE.Vector3(0, 0, 1), 6 - UG.z1)];
  for (const m of [terrain.material, ground.material]) Object.assign(m, { clippingPlanes: cut, clipIntersection: true }); // (cut where inside all four)
  renderer.localClippingEnabled = true;
  lands.push(terrain);
}

// trees: along the autobahn, round the racetrack outside its walls, on gentle grass slopes round the mountains and the
// village's roads (not in town or the village), and along the west road - clear of every road (3 m past its edge) and
// the forecourts; one that runs out of tries by a road isn't planted. 13000, in two meshes on one cone and material:
// trees 0-9999 (the autobahn's, the hills', the track's), 10000 on (the west road's) - the first made as ever, the
// other aside (world/build: extra); userData.k0 each one's colour's first (weather/sky.js: the west road's from 16000,
// as when the Nordschleife's forest, Germany's now, came between)
export const TREES = 13000, trees = [new THREE.InstancedMesh(new THREE.ConeGeometry(2, 8, 6).translate(0, 4, 0), new THREE.MeshLambertMaterial({ color: 0x2f5a2a }), 10000)];
trees.push(extra(() => new THREE.InstancedMesh(trees[0].geometry, trees[0].material, 3000)));
trees.forEach((t, n) => (t.userData.k0 = [0, 16000][n]));
export const m = new THREE.Matrix4();
setPiece('core');
for (let k = 0; k < TREES; k++) {
  const hills = k >= 6000 && k < 9200, track = k >= 9200 && k < 10000, west = k >= 10000, mesh = trees[west ? 1 : 0], n = west ? k - 10000 : k;
  const r = west ? W : track ? T : hills ? [M, M, K1, K2, CR, SL][k % 6] : A;
  addSpan(PIECE.core.trees, k);
  let x, z, y, i, o, g, tries = 0;
  do {
    i = Math.floor(Math.random() * r.N);
    o = (west ? 30 + Math.random() * 170 : track ? 85 + Math.random() * 200 : hills ? 14 + Math.random() * 300 : 25 + Math.random() * 120) * (Math.random() < 0.5 ? -1 : 1);
    x = r.P[i].x + r.L[i].x * o; z = r.P[i].z + r.L[i].z * o; y = terrainAt(x, z); g = onRoad(x, z);
  } while (tries++ < 20 && (g.d < (track ? 55 : 14) || g.out < 3 || (r === A && nearStation(i, 30, Math.sign(o))) || inCity(x, z, 20) || Math.hypot(x - VIL.x, z - VIL.z) < VIL.r + 30 || (west && (x < X4.at(-1) + 80 || Math.abs(i - W.iS - 18) < 70)) ||
    (hills && (y > 200 || Math.abs(terrainAt(x + 4, z) - y) > 3 || Math.abs(terrainAt(x, z + 4) - y) > 3))));
  if (g.d < (track ? 55 : 14) || g.out < 3) { mesh.setMatrixAt(n, m.makeScale(0, 0, 0)); continue; }
  mesh.setMatrixAt(n, m.makeTranslation(x, y, z));
  solid(x, z, x, z, 1.8); // the cone, at bumper height
}
scene.add(trees[0], trees[1]);
setPiece(null);

// self-checks: the car rests exactly on the mountain and link roads, the drive and the lay-by, the village's roads, the
// Ring road and its U-turn, the aprons, the runway, the flyovers and the bridge and the autobahn and on-ramp under
// them, the car park's and the basement's decks and ramps, and no climb is steeper than 12%
for (const r of [M, K1, K2, K3, BP1, BP2, D, V, S, ...STREETS.filter(r => r !== BR), T, TR, CR, SL, VL, NA, NU, TD, TDA, HT, ...FUEL_SITES.map(f => f.lane), RW, ...SIDE.map(p => p.apron), ...Object.values(SIGHTS).map(p => p.apron), ...JSIDE.map(p => p.apron)]) for (let i = 0; i < r.N; i += 37) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z) - r.P[i].y) < 0.05, 'the car should rest on the road', i);
for (const r of [...UTURNS, A, BR, ON, ...CP_ROADS, ...UG_ROADS, XK, XW, KS, WS, NW]) for (let i = 0; i < r.N; i++) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z, r.P[i].y) - r.P[i].y) < 0.05, 'the car should rest on the road, not the one over or under it', i);
export let steepest = 0;
for (const r of [M, K2, AV, BR, CR, SL, NA, BP1, BP2]) for (let i = 0; i < r.N; i++) steepest = Math.max(steepest, Math.abs(r.P[i + 1].y - r.P[i].y) / Math.hypot(r.P[i + 1].x - r.P[i].x, r.P[i + 1].z - r.P[i].z));
console.assert(steepest < 0.12, 'mountain grades should stay under 12%', steepest);
for (const r of [...KARAK_ROADS, KU, D3, D4, ...JOHOR_ROADS]) for (let i = 0; i < r.N; i += 37) console.assert(Math.abs(surfaceAt(r.P[i].x, r.P[i].z, r.P[i].y) - r.P[i].y) < 0.05, 'the car should rest on the run', r.name, i);
