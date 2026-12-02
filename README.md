<div align="center">

# 🏎️ Instrument Cluster Simulator

**Real cars in your browser** — drive them through an open world and round the real Nürburgring, tune them on a
dyno, service them at the mechanic, and hear an engine that is synthesised live, not sampled.

Each car is a single hand-built HTML page: its gauges, powertrain and sound. Shared scripts give every car tuning,
servicing, diagnostics, a dyno and a history; a three.js world gives it roads to drive on. Laravel gives it a garage
and a memory.

![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8.3+-777BB4?logo=php&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-r182-000000?logo=threedotjs&logoColor=white)
![Web Audio](https://img.shields.io/badge/Web%20Audio-synthesised-e8402a)
![Tailwind](https://img.shields.io/badge/Tailwind-4-38BDF8?logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-default-003B57?logo=sqlite&logoColor=white)

</div>

---

## 🔎 What is this?

Pick a car in the **garage** and press **Drive**. It starts outside your home garage in Malaysia, a 3D world with an autobahn,
mountain roads, a village, three towns, an airfield, a multi-storey car park, a racetrack, a drift
park, a drag strip, a mall, Westhaven - a second city with a second home 50 km down the west road - and the run to the
Genting Highlands and Kuantan: the real KL–Karak Expressway from Gombak's toll plaza through the Genting Sempah tunnel, the
real Genting Highlands road up to the resort (a safe house at the top), and the East Coast Expressway to Kuantan by the
sea (a third home there) - and south, the North-South Expressway to Melaka, Batu Pahat and Johor Bahru - with traffic on every road, by day or night, in any season and any weather. Fly from its airport (or home) to Germany
for the Nordschleife. The in-car view shows the car's own live instrument cluster in the dash.
Press **Tab** and the whole car page opens over the road: every control, live data, the tuning maps, the dyno and the
diagnostics, while the car keeps rolling. Your phone can be the steering wheel, and even the Mac's trackpad.

There is no engine audio sample anywhere. Firing pulses, exhaust drone, turbo whistle, blow-off, intake and gear
whine are all generated with the Web Audio API from the current rpm, boost and load, in each engine's real firing
order.

Everything you do sticks: odometer, fuel, engine wear, worn parts, fault codes, tunes, layouts and your sound mix
are saved per car, and every drive, refuel, service and tune is logged so you can put the car back to any point.

---

## 🆕 What's new (30 Nov - 2 Dec 2026)

| | |
|---|---|
| 🌏 **Countries** | The world is now countries, one loaded per page (`&country=my` / `&country=de`): **Malaysia**, and **Germany** with the Nordschleife moved there, its traffic keeping right. Fly between them from the airport's new **departures desk** (stop in its yellow box, engine off: DR 101 Kuala Lumpur, DR 202 Nürburg, DR 303 Tokyo coming soon) or from the country row in home's basement menu. A teleport to another country's place flies you there |
| 🌦️ **Live per country** | Live clock, season and weather follow the country you're in: Kuala Lumpur's in Malaysia (no winter, snow falls as rain), the Nürburgring's in Germany |
| 🇲🇾 **The run to Johor Bahru** | The North-South Expressway from Sungai Besi's toll plaza with its rest areas, off to **Melaka** (Stadthuys, Christ Church, Jonker Street, St Paul's Hill), **Batu Pahat**, and on into **Johor Bahru** to the Causeway, all from OpenStreetMap |
| 🚛 **Fuel runs** | Every fuel station, home and the depot keep their own stock of each fuel (per country). The Actros tanker loads at the depot and unloads into a station's or the house's tanks at their tanker bays |
| 📡 **Streaming** | The world is split into pieces. The Johor run, and now Genting, Kuantan and the KL–Karak / LPT too, are built only within 6 km of you and dropped past 10 km, in slices of about 2 ms a frame, without new stutters. Streaming Genting and Kuantan alone made the page load lighter: about a quarter fewer GPU geometries and less than half the textures. A teleport into an unbuilt place fades in while it builds, traffic waits where nothing is built, and one failing build can't freeze the game. `&stream=0` builds everything at load as before |
| ⚡ **Smoother traffic and lights** | Cars out of sight move every 8th frame, traffic lists are kept between frames, the nearest street lamps come from a 32 m grid, and the basement skips drawing the outdoors when the ramp's mouth can't be seen |
| 🧭 **Menus** | One look for every drive menu; teleports grouped by region in tabs with a search box, and the phone pad's list under the same headings |
| 🧱 **Modular code** | `drive.html` is now a thin page over ES modules: a file per car and per road, the world, physics, traffic and UI each their own (`docs/DRIVE-MODULES.md`). Car pages share one engine-sound kit (`car-sound.js`) and one automatic-gearbox model (`car-gearbox.js`), and car tuning is split into data and logic |
| 🧪 **Proof tools** | `tools/stream` (views compared pixel by pixel against master, the pieces check, a 300 km/h drive out and back, a throwing-build check), `tools/countries/probe.mjs` (Germany boots on its own and laps clean), `tools/traffic/npc-probe.mjs` seeds, and `tools/menus/probe.mjs` |

---

## 🚗 The cars

| Car | Engine | Gearbox | 3D drive | What's special |
|---|---|---|:--:|---|
| BMW X1 xDrive20d (E84) | N47 2.0 diesel I4 | ZF 6HP | ✅ | xDrive, DSC, DS gearbox |
| BMW 320d (F30) | B47 2.0 diesel I4 | ZF 8HP | ✅ | rear-drive diesel, maps up to Stage 3 |
| BMW M140i xDrive | B58 3.0 turbo I6 | ZF 8HP | ✅ | xDrive switchable to 2WD, paddles |
| BMW 530e xDrive | B48 2.0 turbo I4 + motor | ZF 8HP eDrive | ✅ | plug-in hybrid: eDrive modes, plug in to charge (drives on the M550d's body) |
| BMW M550d xDrive (550d Mk2) | B57 3.0 quad-turbo diesel I6 | ZF 8HP | ✅ | bootmod3 maps, big-turbo builds |
| BMW M3 Competition Touring | S58 3.0 twin-turbo I6 | ZF 8HP | ✅ | engine / chassis / steering / brake set-up, M xDrive, M Mode, MTC, M1/M2; corners and leans like the GT-R (its grip, springs and bars, M Chassis Sport from the start) |
| BMW M5 CS | S63 4.4 twin-turbo V8 | ZF 8HP | ✅ | as the M3 (GT-R grip and agility too), plus M Sound and storable M1/M2 |
| BMW M5 E60 | S85 5.0 V10 | SMG III | ✅ | Drivelogic, BMW's launch-control procedure, POWER / EDC / MDrive, 9,500 rpm cut, Map 1 / 2 (`B`) on the full tune: parts, ECU maps, a supercharger kit |
| Porsche 911 GT3 RS | 4.0 flat-six (no turbo) | PDK | ✅ | 9,000 rpm, PSM, twin-turbo kits up to ~960 hp; drives lime with a black bonnet and white wheels, the grippiest car in the garage |
| BMW 335i (E90) | N55 3.0 turbo I6 | ZF 6HP | ✅ | rear-drive N55 on the 320d's physics loop; drives Titanium Silver on black 18" double-spokes with the M Sport front |
| Honda NSX-R (NA1) | C30A 3.0 VTEC V6 (no turbo) | 5-speed manual | ✅ | VTEC from 5,800 rpm you can hear and feel (it needs load, a warm engine and road speed, so not in neutral), 8,000 rpm red line, mph cluster from a US NA1, supercharger kit; drives the stock right-hand-drive 1992 car in metallic Formula Red on its own white wheels, red Recaros inside |
| Nissan GT-R NISMO (R35, 2018) | VR38DETT 3.8 twin-turbo V6 | GR6 dual-clutch | ✅ | mph cluster from a US NISMO with the night bulb-check lamps, the centre screen's meter page for live data; drives the N-Attack Package car in Nismo white on its black wheels (right-hand drive, the SUSP switch firms its roll); ATTESA E-TS all-wheel drive with a live front-torque split, R / Normal / Save TRANS, SUSP and VDC switches, R-mode launch, two-step start (ignition, then brake + START) with a needle sweep; twin-turbo whistle and bypass whoosh, the GR6's idle rattle, dual-clutch shift bark and rev-matched blips |
| Audi RS 6 Avant performance (C7, 2017) | 4.0 TFSI twin-turbo V8 | 8-speed tiptronic | ✅ | the C7's cluster from a photo: progressive dials (0 at READY, OFF below it), LED-bar coolant and fuel gauges, the FIS with its RS 6 splash and Speed page; Audi drive select (comfort / auto / dynamic: shifts, exhaust flaps, overboost to 750 Nm), D / S / tiptronic, launch control, quattro 40:60 split, cylinder on demand (a four-cylinder thrum and "4-cylinder mode" at a light cruise), start-stop; a cross-plane V8 that burbles by bank, cold-start flare, upshift brap and overrun crackle in dynamic, the steering lock, pump prime and Audi's warning gong at key-on; drives a 2020 RS 6 Avant in Nardo Grey on its 22s and red calipers, the cluster filling the hood over its screen |
| BMW M3 (F80, 2015) | S55 3.0 twin-turbo I6 | 7-speed M DCT | ✅ | the F8x cluster from a photo with every warning lamp where BMW's KOMBI diagram puts it (`?bulbs` lights them all), shift-light fields that start low on a cold engine and a rev limit that rises with the oil temperature, the EfficientDynamics gauge; Drivelogic, D / S, M1 / M2, engine / EDC / steering / DSC modes, launch control; the S55's sound fitted to a real recording (its two triples' uneven pulse, a crack on lift-off); drives in bright metallic blue with the carbon roof and gold calipers, left-hand drive, its whole cabin modelled |
| BMW X3 M40i (G01 LCI, 2024) | B58 3.0 turbo I6 (OPF) | ZF 8HP Steptronic Sport | ✅ | the 12.3" OS7 digital cluster traced from a photo: Comfort (orange needles with their glow), Sport (the brackets fill red, white needles, torque and power bars), ECO PRO; every lamp where BMW's OS7 training figure puts it (`?bulbs` lights them all); xDrive, launch control; a quieter, OPF-muffled B58 whose flaps open in Sport (louder, rougher, burble on lift-off); drives in Alpine White under the black panoramic roof on its 21s and blue M calipers, left-hand drive, the live OS7 display in the model's own binnacle, DRLs lit, reversing lamps in R |
| Mercedes-AMG A 45 S 4MATIC+ (W177) | M139 2.0 turbo I4 | AMG SPEEDSHIFT DCT 8G | ✅ | the MBUX AMG "Sport" display traced from a photo (red needles with their light trails, the road view in Comfort, the AMG engine-data view in Sport, Sport+ and RACE), the W177's warning lamps (`?bulbs` lights them all); DYNAMIC SELECT, RACE START, 4MATIC+; the M139's four-cylinder note with Sport+ crackle on lift-off; drives in grey with its AMG side decals on 19s and red calipers, left-hand drive, the live display on the MBUX widescreen's driver half, the eyebrow DRLs lit, reversing lamps in R |
| Mercedes-Benz S 400 d 4MATIC (W222 facelift, 2020) | OM656 2.9 twin-turbo diesel I6 | 9G-TRONIC | ✅ | the 12.3" widescreen in its "Classic" style traced from a photo (rectified by the homography both dials fit: two equal dials, 0-260 km/h and 0-6 x1000/min with the red band from 5,250, fuel and coolant in their lower arcs, the trip box, mph), the W222's warning lamps (`?bulbs` lights them all); DYNAMIC SELECT (Eco / Comfort / Sport), AIRMATIC, 4MATIC 45:55, ECO start/stop, a soft torque-converter box that is in 9th by ~90 km/h; a smooth six-cylinder diesel hum behind the S-Class's insulation (no pops); drives in Obsidian Black metallic on bright silver 19s (the model is the pre-facelift W222), left-hand drive, the live cluster on the widescreen's driver half, reversing lamps in R |
| Mercedes-Benz Actros 1848 LS (MP1) + Shell tank semi-trailer | OM 502 LA 15.9 V8 (476 PS / 2,300 Nm) | G 240-16 Telligent, 16 speeds, automated | ✅ | the MP1 cluster traced from a photo (the 0-140 speedo, the 5-25 tach with its green / white / red bands, coolant and fuel, the two air-pressure gauges, both displays: gear, odometer, outside temperature, axle load), its warning lamps (`?bulbs` lights them all); every part stock - no tuning, dyno or performance; air brakes on two circuits the compressor fills and every application draws on (the spring brake holds it short of air, the dryer purges at cut-out), the Telligent engine brake (`B`, and blended in by the brake pedal), an automated clutch and a starting gear picked for the load and grade, no speed limiter (~135 km/h); an eight-cylinder truck note with twin turbos, the gearbox's air on every shift and the brakes' hiss; C puts you in an MP1 cab built for it (the model has none; left-hand drive, as the model shows no side): a grey wraparound dash with the live cluster in its hooded binnacle, the big four-spoke wheel with the star that turns, seats and lining, the windows clear from inside; its tank trailer on a fifth wheel of its own - it follows the tractor's path inside it, folds the other way when reversing and stops at 100° - starting at the fuel depot (it can't go down into home's basement: a bar closes the way for it) |
| BMW 550D | twin-turbo diesel I6 | ZF 8HP | — | the original cluster |
| Proton Iriz | petrol I4 | CVT | — | hatchback cluster |

Clusters are matched to reference photos of the real cars, down to the numeral fonts.

---

## ✨ Features

### 🌍 The drive world (`public/drive.html`)

A thin page over ES modules in `public/js/drive/`: a file per car (`cars/`) and per road (`roads/`), the world, the
physics, the traffic, the UI and the frame loop each in their own. The module map, adding a car or a road, and
debugging it (`__dbg`, the boot-error overlay, `tools/modular`) are in [docs/DRIVE-MODULES.md](docs/DRIVE-MODULES.md). A country's
world is its pack (`countries/<code>/index.js`: Malaysia's roads and world, Germany's Nordschleife), loaded alone - one
country a page load, nothing of another's fetched - and read by the engine through `world/country.js`. The world is
declared in pieces - core, Germany's ring, each run's towns and 11.5 km squares - each recording what it builds and
owning its own meshes (the land, trees, street lamps, reflectors and traffic lights split a mesh a piece, nothing built
for several at once), and both runs - Genting and Kuantan's, Johor Bahru's - stream: their towns and squares built
within 6 km of you and dropped past 10 km, a slice of under 2 ms a frame, a teleport there faded while what's in sight
is built, their traffic held where it isn't (`?stream=0` builds it all as the page loads) ([docs/DRIVE-MODULES.md](docs/DRIVE-MODULES.md#streaming),
`tools/stream/pieces-check.mjs`, `tools/stream/edge-probe.mjs`; `tools/stream/views.mjs` holds a change to them to
"looks and runs the same").

| | |
|---|---|
| 🛣️ **Autobahn** | A ~17 km top-speed oval, 3 lanes each way, U-turn flyovers, an on-ramp and fuel stations. Every junction keeps left: where the valley road and the west road would meet it head-on, a crossover flyover lifts them over the near carriageway into the far one's left lane (the old wrong-way lanes are barriered off), and the west link joins by a left-turn slip. The west road meets it at a full multi-level interchange: a slip out of the southbound carriageway, a slip into it, a crossover onto the northbound one, and a flyover from the northbound carriageway over both onto the west road |
| ⛰️ **Mountain loop** | ~15 km of switchbacks up to a ~320 m summit lay-by with benches and a coin telescope |
| 🏘️ **Village** | Stone houses, a church and its bell tower, a square with a fountain, cobbled lanes |
| 🏙️ **City** | Streets that bend round uneven blocks, cross streets staggered into offset T-junctions, inside a ring road; a roundabout, towers with a skybridge, a 200 m observation tower |
| 🏘️ **Midtown & Southgate** | Two more towns on the oval's infield, laid out the same organic way (as is Westhaven): curving streets, blocks of all sizes, the odd street left out for a footpath, each on its own rounded ring road |
| 🏁 **Drift park, drag strip, mall** | North of Midtown: a walled, floodlit skid pad with a figure of eight; a drag strip with start and finish gantries and a 402 m timer (time, speed at the line, best per car); the North Mall and its car park |
| 🛣️ **West road & Westhaven** | Off the autobahn's west straight: a 2+2 highway with a double white line, 31 km of three-lane autobahn with a service area (fuel and a workshop both ways), then highway again, roadside fuel and a workshop, to Westhaven, a 2 x 1.5 km city 50 km west with a second home (its garage swaps cars too) |
| 🇲🇾 **Genting Highlands & Kuantan** | Off the city's ring road, north: the Gombak link to **Gombak's toll plaza** and the **KL–Karak Expressway** - the real road from OpenStreetMap at real size with its real climbs and drops (three lanes each way to past Genting Sempah, two on to Karak), its viaducts and the **Genting Sempah tunnel**. At **Genting Sempah**, the slips up to the roundabout over the tunnel (and back down over the expressway to KL; east of the tunnel, the rest area's roundabout and its slips, the one onto the Karak-bound side bridging it), barriers both sides, and the real **Genting Highlands road**: its toll, **Gohtong Jaya** (fuel, its big roundabout, the apartment towers), the hairpins up past 1,600 m where the way up and the way down part, one way round the **resort** (OSM's buildings, First World in its colours) and a **safe house** off the loop at the top (its garage swaps cars). Up there too: **Chin Swee Caves Temple** off the way up (its gate, a nine-storey pagoda, Qing Shui's statue), the **Awana SkyWay** - gondolas on towers from its station on the way up, through Chin Swee's station to SkyAvenue at the top - and a **lookout** off the way down with the gondolas going by. Rest-and-service areas with fuel and a workshop both ways at **Genting Sempah** and **Bentong**, fuel at Gohtong Jaya and at the top, workshops on the way up from the Sempah exit and at the top. Past **Karak's toll plaza** the **East Coast Expressway** (the LPT, shrunk to 0.3 of its 159 km, its bends and land with it) through oil palm estates, with rest areas at **Temerloh** and **Gambang**, to **Kuantan's toll plaza** and **Kuantan** - its real town centre from OpenStreetMap at real size: Jalan Mahkota, Jalan Besar along **Sungai Kuantan**, Jalan Haji Abdul Aziz, Gambut, Tun Ismail, Bukit Sekilau, Al-Sultan Abdullah, Beserah over the river's bridge to Tanjung Lumpur, Jalan Teluk Sisik out to the beach at **Teluk Cempedak**, mostly two- to four-storey shophouses and houses on OSM's footprints with a handful of real towers (Menara Teruntum, Zenith, Wisma TNB) and **Menara Kuantan 188**, the blue-domed state mosque by its padang, the river and the South China Sea where they really are, and a **third home** off Jalan Tanjung Api. Rainforest on real terrain, red laterite cuttings, retaining walls where a slip runs beside the expressway at another level, green expressway signs; light traffic. The land and roads are drawn only near the car, in tiles |
| 🇲🇾 **Melaka, Batu Pahat & Johor Bahru** | Off the city's ring road, south: the Sungai Besi link on a viaduct over the valley road and the track road, round the racetrack's far end to **Sungai Besi's toll plaza** and the **North-South Expressway** (E2) - the real road from OpenStreetMap shrunk to 0.3 of its size, its climbs too (93 km for 310), two lanes each way either side of a grass median and its guardrail - past rest-and-service areas at **Seremban**, **Ayer Keroh**, **Pagoh** and **Machap** (fuel both ways, a workshop, a food court) and **Skudai's toll plaza** into **Johor Bahru**. Off it at **Ayer Keroh** (a roundabout either side, a bridge over between them, the exit's toll plaza) to **Melaka**, and at **Ayer Hitam** along FT50 to **Batu Pahat**, signs naming the exits. The towns at real size from OpenStreetMap, their real streets and buildings: Melaka's old town by the Melaka River - the Stadthuys and Christ Church in their Dutch red, Jonker Street, St Paul's Hill with its church's ruins and the Porta de Santiago at its foot, Menara Taming Sari, the seafront; Batu Pahat's centre by Sungai Batu Pahat and Dataran Penggaram; Johor Bahru's centre - Jalan Wong Ah Fook, JB Sentral, Bangunan Sultan Ibrahim's tower, the Straits of Johor's waterfront and the **Causeway** as far as the border halfway over. Fuel stations (with tanks the tanker fills) and a workshop in each town; light traffic |
| 🔀 **Ring bypass** | Off the valley road east of home, straight over the direct road and up the hills to the Ring road |
| 🚗 **Traffic** | About 3,000 cars on every road (lighter on the Genting road, the KL–Karak and the LPT), keeping to their country's side of the road (left in Malaysia, right in Germany; a road can be set to the other), each at its own pace within its road's range (45-70 km/h in town, a few at 300-320 km/h on the autobahn and the west road): slowing for bends and for the car ahead (or yours), passing on the multi-lane roads, turning on and off side roads (only their own way down one-way ramps, and from their own side of the road; at a split before a closed lane they always take the ramp, and at a road's end they move over to a lane with a way on rather than turning round), round the city's roundabout, easing through turns, lamps lit at night. Flash your high beam from close behind at speed on a multi-lane road and the car ahead moves over. Hit one and it's shoved aside and turned while you carry on (never under 40% of your speed); it eases back into its lane. Six models (Audi RS4 B7, RS4 Avant, RS3 Sportback, VW Polo 170 TSI, Polo sedan, a Mercedes V8), the nearest drawn as themselves |
| 🚦 **Traffic lights** | At 65 of the towns' bigger junctions (15 in the City, 15 in Midtown, 6 in Southgate, 23 in Westhaven, 6 in Kuantan): every crossing of two through streets; where a bigger road or one between towns comes in (the west road at Westhaven, the west link, the Gombak link, the avenue's ends on the valley and direct roads, the bridge, the boulevard, the airfield road; in Kuantan where Mahkota, Al-Sultan Abdullah, Wong Ah Jang, Beserah and Teluk Sisik meet); and where a long street meets its town's ring road. A pole at each stop line with a head facing the traffic coming in, and one across the junction; red, amber and green lit, glowing at night; white stop lines. Each junction runs two phases, opposite ways together, out of step with its neighbours: a green lasts 6 s at least and ends early once nobody's at its lines while someone waits on the other phase, else at 12 s (16 where a road between towns comes in, 20 where a bigger road does), then amber 3 s and 2 s all red. The traffic stops at the line on red, and on amber unless too close to stop, clears the junction once it's over the line, and on green still gives way to you and to oncoming traffic when it turns. For you they're only lights: no fines |
| ✈️ **Airfield** | A runway to open it up on, and the terminal's departures desk: stop in the yellow box on its forecourt, off the airfield road, and switch the engine off for the departures board - DR 101 to Kuala Lumpur (you are here), DR 202 to Nürburg (boarding) and DR 303 to Tokyo (coming soon), each with the side of the road its country drives on. A flight shows its screen a moment, then the drive starts again in that country, in the same car, at its own start |
| 🅿️ **Car park** | A multi-storey with ramps and bays; stop in a bay to swap cars |
| 🏠 **Basement** | Under home, through the garage's open back wall: a covered ramp down to a level of six bays for every six drivable cars, filled from the top, plus a spare level at the bottom, dark floors, lit by tube lights. Every drivable car stands in its own bay, nose out, and a drive starts there; park in any bay and switch the engine off for the home menu: servicing, tuning, handling, the dyno, refuelling from the house's tank, another car, which starts in its own bay, and the country (Malaysia; Germany, the Nordschleife; Japan coming soon), a flight like the airport desk's |
| 🏁 **Racetrack** | ~9 km with kerbs, gravel, chicanes, a grandstand, start lights, a pit lane and 12 garages |
| 🟢 **Nordschleife** | In Germany (`&country=de`, or a flight): the real 20.7 km lap from OpenStreetMap with real heights, Armco, the Eifel's forest, and its pits on Döttinger Höhe - a drive there starts outside the team garage, its traffic keeping right. The pit lane takes its heights and cross-fall from the track it leaves (`onGrade`), so it meets the track flush at both ends on the climbs. In Malaysia the Ring road still climbs from the mountain to where its pits were, and ends at a barrier past its U-turn: a kerbed median, a turning bulb either side sized for the S 400 d at full lock (the Actros rig makes it too, on the U-turn's own line, its trailer folding ~88°), and U-turn arrows and a sign. The traffic turns back there |
| ⛽ **Fuel depot** | Off the valley road between the autobahn and home: a drive-through loop (14 m wide on 22 m bends, sized for a 16.5 m articulated tanker), two loading bays under a gantry, three storage tanks in a bund. The Actros and its tank semi-trailer start here. Stop under the gantry and its **fuel menu** opens: pick RON 95, 98, 102, E85 or diesel, switch the engine off and it loads (150 L/s) up to the trailer's 44,000 L. One fuel a load: top it up, or unload all of it before you change - at a tanker bay, or back into the depot with **Unload all** in its menu |
| 🏠 **Places that do things** | Home garage (servicing, tuning, handling, dyno, and refuelling from the house's own tanks), the basement under it (the same in every bay, plus swap cars), the mechanic (servicing and repairs happen only there), fuel pumps (engine off to refuel, from the station's own stock), pit garages (swap, tune, refuel) |
| 🚛 **Fuel runs** | The tanker unloads where it can stand: a **house road** off the valley road east of the drive (a loop as the depot's, 14 m on 22 m bends) down the side of the house to a bay by the house's five tanks, and a **tanker bay** at every fuel station (a lay-by along its side of the road, before the canopy on a forecourt, past the apron at a roadside station, with five big tanks behind it). Stop the rig in a bay with the engine off and it unloads its fuel (50 L/s) into that place's tank of the same fuel until that's full or the trailer's empty. Every bay is checked against the rig's swept path (`rigSwept`) as the page loads |
| 💥 **Physical world** | Collisions with walls, rails, buildings and trees; crash sounds scaled to the hit |
| 🌦️ **Time & weather** | `\` (or the HUD clock): Dawn / Day / Dusk / Night with a running clock (a day in 24 minutes), the four German seasons, Clear / Cloudy / Rain / Fog / Snow, or **Live**: the country's clock, season and weather now (Open-Meteo) - Kuala Lumpur's in Malaysia (no winter: it stays spring, and snow falls as rain), the Nürburgring's in Germany. Rain and snow cut the cars' grip, traction and braking |
| 💡 **Lights** | Low and high beam from each model's own lamps (`L` / `H`), a Beam brightness slider in the car menu, glowing brake lights. At night every road has street lamps (tall masts on the autobahn, twin-arm masts down the median the whole length of the KL–Karak and the LPT, small dim ones on the mountain roads and the Nordschleife), floodlights at home, the fuel stations, workshops, pits, airfield apron and departures drop-off, every car park deck and the toll plazas, the Genting Sempah tunnel lit inside (the daylight dims as you drive in), the nearest lamps lighting your car as you pass, runway edge lights, and reflector posts that glint in your headlights |
| 🛞 **Tyre physics & drift mode** | `;` switches drift mode (off by default). Off: the grip model, every car turns as hard as its tyres allow. On: tyres that slip - weight transfer, a friction circle, the drive split of each car's xDrive mode, DSC / DTC / MDM / PSM that catch or allow a slide, a handbrake that locks the rears, and a countersteer assist that holds a drift on the throttle. The 320d, the drift car, gets the road's real friction in rain and snow |
| 🚗 **Body roll** | The body squats, dives and leans on its springs, firmer with each car's chassis / EDC / PASM setting and the Handling tab's springs, bars and dampers; lowered cars sit lower |
| 🛠️ **Tuned handling** | Every car's Handling tab feeds the tyre model each frame: cornering grip per axle (understeer / oversteer), downforce that grows with speed² (and drag that costs top speed), how fast the car answers the wheel, the tail stepping out near the limit on an oversteer setup, the CG height, brake bias, diff locking and the tyres' wet grip (slicks in the rain are treacherous) |
| 💨 **Sense of speed** | The view widens with speed (on top of the Camera settings' FOV: 65° chase, 70° in the car by default), the chase camera hangs back as the car pulls away and drops lower at speed, short Malaysian-style lane dashes (4.5 m line, 7.5 m gap) flicking past, and wind noise rising with speed² - a roar, low buffeting and an A-pillar whistle, plainly heard over every car's engine from ~100 km/h. Window glass is clear from outside and gone entirely from the driver's seat |
| ⚙️ **Settings** | `]` (or the gear button). **Graphics:** FPS cap 30 / 60 / 120 / unlimited, resolution 50-100 %, texture quality, view distance, antialiasing (on reload), an FPS meter. **Camera:** in-car and chase FOV, chase distance and height, head position, reset. **Audio:** the drive page's own sounds' volumes, 0-200 % - wind, crashes, the indicator tick - and a reset (the engine is the car page's mix). **Pad:** the phone pad's live connection (relay, phone, round trip in ms) and a log of every drop - from the drive page, the relay and the phone - with Copy and Clear |
| 💥 **Engine failure & smoke** | A blown engine goes up with a fireball and a cloud from its bay (front, mid or rear), sparks and debris, a black cough from the exhaust and a shake, then smokes as it rolls to a stop with the key still on. Worn rings, turbo seals, PCV valve or head gasket blow blue oil smoke; petrol engines running rich at high load puff black |
| 📊 **Telemetry** | A g-g circle, the pedals, the temperatures that matter on a track day, and the worn parts |
| 🗺️ **Overview map** | `'` opens the whole world north up: autobahn, highway, racetracks, ramps and flyovers, links and mountain roads, streets and the runway in their own colours with a legend, the places named, fuel, homes, mechanics and pits marked, your car on it, a scale bar; scroll or pinch zooms round the pointer, drag moves it, + / − / All / Me |
| 📍 **Teleport** | `` ` `` or a click on the mini map, grouped by region in tabs (it opens on the one you're in) with a search box that finds a place in any of them (Esc clears it), the phone pad's list under the same region headings: the racetrack, the Nordschleife (both pits), the mountain, the autobahn, the airfield, home, the towns, the car park, the village, the mechanic, the fuel depot, the Ring bypass, the drift park, the drag strip, the mall, the west road, its service area, Westhaven and its home, Gombak toll, Genting Sempah, the Genting Highlands road and its two workshops, Gohtong Jaya, the Awana SkyWay, Chin Swee Temple, the Genting Highlands resort, lookout and safe house, Bentong, Karak toll, Temerloh, Kuantan, Teluk Cempedak and the Kuantan home, Sungai Besi toll, Melaka, Batu Pahat, Johor Bahru and the airport's departures desk. Another country's places are under its own tab, "Fly to ...": picking one (or the pad's) flies there and lands on it |
| ⏱️ **Lap timer** | `/` times Nordschleife laps (in Germany): current, last and best, with a leaderboard of every car's best lap (kept in this browser) |
| 🔥 **Backfire** | Flame from the tips on every overrun pop, burble and upshift crack the car's sound plays, timed to it: a flicker for a crackle, a bigger lick for a bang |
| 🛞 **Tyres and smoke** | Rubber marks on wheelspin, traction control and hard launches; tyre smoke; black diesel smoke that follows the tune |
| 🎥 **Views** | Chase view, and an in-car view with the live cluster in the car's own dash, from the side its maker built it (left-hand drive, but for the JDM NSX-R and GT-R and the M140i); two-finger swipe to look around |
| 🗺️ **Mini map** | Turns with the car, zooms to the place you're in, with a legend for its spots: fuel, home and the car park, mechanics and pits, the viewpoint, start lines, the village |
| 🧪 **Dyno rollers** | In Dyno mode the wheels turn but the car stays put, so a pull can't drive you off |

### 🎛️ Every car page

| | |
|---|---|
| 🔊 **Synthesised engine** | Per-cylinder firing pulses in the real firing order, plus rasp, intake, exhaust, valvetrain, turbo whistle and gear whine layers |
| 🌀 **Turbo model** | Boost builds against real lag; quad-turbo staging on the M550d; a blow-off *pssht* on lift-off |
| 🚦 **Gearboxes** | Automatic with a torque-based tip-in / kickdown map and coast-downs, manual and paddles, Drivelogic, SMG launch control |
| 🥶 **Cold start** | The starter cranks, catches and flares; the engine is down on power until it's warm |
| ⛽ **Fuel** | Burned from real BSFC figures. Five fuels: RON 95, 98, 102, E85 (the petrol grades `car-tune.js`'s fuel slot offers) and diesel. A car takes the one its engine runs (a petrol car the grade its fuel slot has in) from the place it's stopped at, and every place has its own stock of each: the house 1,500 L of each (its garage and the basement's bays), every fuel station and pit lane 44,000 L of each, each starting full. An empty tank turns the car away. The stock is in the database (`fuel_tanks`, a row per place and fuel; `GET` / `POST /tanks/<place>` with `{ fuel, change }`, or `{ fuel, change, from: 'tanker' }` to unload the tanker; clamped on the server), shared by every car in every tab. Places are `home`, `station:<x>,<z>` (where its canopy stands), `pit:<pits\|ring>` and `tanker` (another country's stations and pit lanes with its code first, `de:station:<x>,<z>`, `de:pit:ring`: their own stock; home and the tanker shared by every country); the capacities are constants in `FuelTankController`. (`/home-tank`, the old house tank's endpoint, still answers for a drive tab opened before the update: the house's RON 95.) A gauge in the HUD at the pump (and anywhere in home's garage and basement) shows the fuel being drawn and every fuel's litres |
| 🔥 **Engine wear** | Hammering the limiter wears the engine, and it stays worn until repaired |
| 🎚️ **Drive modes** | Each car's own: xDrive / 2WD, DSC / PSM, M Mode, M1 / M2, EDC, POWER, eDrive, cruise control, lights |

### 🧰 Shared systems (`public/js/`, injected into every car)

| Script | What it adds |
|---|---|
| `car-tune.js` | **Tuning.** An engine model (air, fuel, ignition / injection) with per-cylinder knock. Maps for boost, timing, AFR or fuel quantity, injection timing and rail pressure; rev, shift and launch rpm, the speed limiter, a torque limit, shift speed, burbles, smoke, EGR / DPF; gear ratios, shift points and torque limits per gear. Presets per engine (Stage 1–3, bootmod3, big turbos, twin-turbo kits). A parts catalogue with real dependencies (35-45 parts per engine, in tiers up to race): turbo, intercooler, downpipe, charge pipes, diverter, injectors, fuel pumps, port injection, RON 95 / 98 / 102 / E85 and a flex-fuel sensor, water-methanol, boost control, throttle and manifold, a tubular turbo manifold, a ported head, forged, built or race internals, piston rings, PCV valve and catch can, crank pulley, flywheel, head gasket, gearbox, radiator, oil cooler and brakes. It warns you (lean, over the rods' torque, knock-limited) and punishes you: parts wear, fault codes, limp mode. Two map slots, a library of 20 saved setups, a datalog and a guide |
| `car-handling.js` | **Handling**, on every car. Chassis parts - tyres (road, UHP, cup, slick, winter, drift), lowering springs, a sport kit, coilovers, race 2-way dampers, adjustable and race anti-roll bars, a camber kit, a lip, ducktail or splitter + GT wing, a clutch-pack LSD or a welded diff, strut braces or a cage, a quick rack, a brake bias valve - and their setup: tyre pressures, camber, toe, springs, bars, bump / rebound, ride height, splitter and wing, brake bias, diff power / coast lock, steering ratio. Each part unlocks its settings. Presets (Fast road, Track day, Time attack, Drift, Rain), live hints on what each value does, a chassis diagram (top and side), entry / mid / exit balance meters, a character radar, grip-against-speed and body-roll charts, a grip envelope, a table of every figure, and a tuning guide |
| `car-service.js` | **Servicing.** Oil life and level, coolant, brake pads, tyres and pressure, battery. Discs heat up and fade; worn pads and tyres stop longer; old oil wears the engine faster. Worn parts raise dashboard messages with a chime, and minor faults turn up with wear and mileage |
| `car-diagnostics.js` | **Diagnostics.** A scan tool: health ring, ECM / TCM / ABS / TPMS / BMS / BCM modules, fault memory you can clear, live data, and service functions like a compression test and DPF regeneration |
| `car-dyno.js` | **Dyno.** Logs power and torque as you drive, per gear, with AFR, knock, intake and exhaust temperature channels; runs save to the car's history and print as a PDF dyno sheet |
| `car-perf.js` | **Performance meter**, Dragy / VBOX style: 60 ft, 0–100, 0–200, 100–200, 200–300 km/h, ¼ / ½ / 1 mile, 100–0 m, peak g, top speed; pick a saved run and the next one races it as a ghost |
| `car-history.js` | **History.** Every drive, refuel, service, tune, part change, fault and run, with the state it left; **Restore** puts the car back to any of them |
| `car-layout.js` | **Layout.** Classic, Drive, Pitwall and Free presets; drag and resize areas with snapping; 3 saved layouts per car |
| `car-mixer.js` | **Sound mixer.** A slider per sound layer with solo buttons, saved per car |
| `car-api.js` | **Saving.** Every 10 s and on leaving the page. Only the latest-opened page may save, so an old tab can't overwrite newer progress |
| `car-gearbox.js` | **Shift schedule.** The automatic's D / S schedule 13 cars share (tip-in, upshift line, lift-off, coast and brake downshifts); each car passes its own program and rules |
| `car-sound.js` | **Sound building blocks.** The noise, distortion, filter and oscillator helpers and the noise burst the engine-sound synths are made of; each car's voice stays its own |

Which car uses which shared engine code, where to fix a shift, a pop or a rev limiter, how to add a car page and how to
prove a change didn't alter any car's drive or sound: [docs/CAR-PAGES.md](docs/CAR-PAGES.md).

### 📱 Your phone as the wheel (`public/pad.html`)

Tilt to steer, slide the pedals, tap the shift paddles. The phone looks like a BMW cockpit at night: a cluster with
gear, speed, M shift lights and telltales (drive mode, lights, high beam, DSC off, drift, muted), an LED on every switch
that has a state, and an accent that follows the drive mode (Comfort blue, Sport red, Eco Pro teal). A small
relay (`scripts/pad-relay.mjs`) passes messages between the phone and the drive page. The phone reaches it straight
over home Wi-Fi, with a certificate from a small local CA installed on the iPhone once (`npm run pad:cert`), or over
Tailscale, which also works away from home and is the fallback. Either way it's https, which iOS needs before it
allows tilt. The phone's link is put on the clipboard each time the drive page opens. Beside the status dot the pad shows its round trip to the drive page in ms; it reconnects by itself when
the link goes silent, and every drop (with why, from the phone, the relay and the drive page) lands in the drive page's
Settings › Pad log.

| Tab | |
|---|---|
| **Drive** | Signals either side of the R N D M selector - D pressed again takes the car's sport program (S, DS, the E60's SMG S) - then the car's driving setup: Comfort / Sport / Eco Pro, its maps named by the tune on them, M1 / M2, engine / chassis / Drivelogic (M cars), MDrive / POWER / EDC (E60), drive mode (GT3). In drift mode, a full-width handbrake |
| **Assist** | Cruise −5 / on-off / +5, DSC (steps through the car's own TC / DSC / DTC / MDM / PSM setting), Drift mode |
| **Setup** (**M Setup**) | The car's other keys (steering, xDrive, M Mode, M Sound, bootmod3…); hidden on a car with none |
| **Lights** | Lights, high beam, headlight brightness |
| **View** | A touchpad to look around, chase / in-car, Reset view |
| **Settings** (gear, header) | The drive page's `]` Settings menu; lit while it's open |
| **Extras** | Tab and Esc, and: **Map** (the whole world with your car on it, a legend, and every teleport spot - tap to go; drag to move it, pinch to zoom, twist to turn it, double-tap for the whole of it north up), **Weather** (the time & weather menu), **Sound** (Mute and every sound layer's slider), **Mouse** (below) |

**Mouse** turns the phone into the Mac's trackpad and keyboard: one finger moves and taps to click, two scroll and
tap to right-click, three drag and tap to look up, four swipe between Spaces / up for Mission Control / down for App
Exposé, pinch for Apps and spread for the desktop; a keyboard with one-shot ⇧ ⌃ ⌥ ⌘. The relay does it through
`scripts/pad-mouse.swift` (built on first use), only for the phone, only after you click **Allow** on the Mac, and
once macOS has given the relay Accessibility access. [docs/SETUP.md](docs/SETUP.md) walks through it.

### 🗂️ The garage (Laravel)

| | |
|---|---|
| 🅿️ **Garage** | Photo cards; **Drive** opens the 3D world, **Tuning** the car's own page. A stats card shows hp / Nm against stock, odometer, fuel, wear, faults, upgraded parts, last drive and wear bars |
| 🛠️ **Manage** | Rename, nickname, subtitle, reorder, upload a photo, delete |
| ⬆️ **Upload** | Add a car by uploading its `.html` (≤ 5 MB) |

---

## ⌨️ Driving keys

| Key | Does |
|---|---|
| `I` | ignition on; again (or hold, or with the brake) to start; again to stop. In gear off the brake it creeps |
| `W` / `S` | throttle / brake |
| `A` / `D` | steer |
| `Space` | handbrake (runs a pull in Dyno mode) |
| `L` / `H` | lights / high beam |
| `R` / `N` | reverse / neutral |
| `←` / `→` | turn signal (flashes 3 times) |
| `C` | in-car / chase view |
| `F`, `,` / `.` | cruise control, set speed −5 / +5 km/h |
| `↑` / `↓`, `O` / `P` | throttle limit, brake limit |
| `Tab` | the car menu: the whole car page over the road |
| `Esc` | close what's open: the car menu, the teleport or weather menu, the garage / mechanic / pit menu (in the teleport search: clear it first) |
| `` ` `` | teleport (or click the mini map) |
| `'` | overview map: every road and track by kind with a legend; scroll or pinch to zoom, drag to move |
| `/` | Nordschleife lap timer on / off |
| `\` | time & weather |
| `;` | drift mode on / off |
| `]` | settings: graphics, camera, audio (wind / crash / indicator volume), the phone pad's connection log |

Each car adds its own (gearbox mode, paddles, maps, xDrive, DSC, M modes…), listed on its page.

---

## 🧭 How a car loads

```mermaid
flowchart LR
    G["Garage /"] -->|Drive| D["drive.html?car={slug}<br/>three.js world"]
    G -->|Tuning| S["GET /car/{slug}<br/>&lt;iframe&gt;"]
    D --> R["GET /car/{slug}/raw"]
    S --> R
    R --> I["car HTML + window.__CAR_STATE__<br/>+ the shared scripts"]
    I -->|"CarAPI.save() every 10s"| P["POST /car/{slug}/state"]
    I -->|"mixer slider"| M["POST /car/{slug}/engine-mix"]
    P --> DB[("cars + car_activities")]
    M --> DB
```

The drive page loads the car page in a same-origin iframe: the car page runs the engine, gearbox and brakes and hands
its speed to the world each frame; the world steers it, moves it and draws it.

---

## 🛣️ Routes

| Method | URI | Does |
|--------|-----|------|
| `GET` | `/` | Garage |
| `GET` / `POST` | `/upload` | Upload form / store a new car |
| `GET` | `/manage` | Manage cars |
| `PATCH` / `DELETE` | `/car/{slug}` | Update name, nickname, subtitle / delete |
| `POST` | `/car/{slug}/move-up`, `/move-down` | Reorder |
| `POST` | `/car/{slug}/photo` | Garage photo |
| `GET` | `/car/{slug}` | Car page in an iframe shell |
| `GET` | `/car/{slug}/raw` | Car HTML with state and scripts injected (`?test_drive=1`: never saves) |
| `POST` | `/car/{slug}/state` | Save the car's state, with any activities |
| `POST` | `/car/{slug}/name` | Save the nickname |
| `POST` | `/car/{slug}/engine-mix` | Save the sound mix |
| `GET` | `/car/{slug}/activities` | History, newest first |
| `POST` | `/car/{slug}/activities/{id}/restore` | Put the car back to that point |

`public/drive.html?car={slug}` is a static page that starts in the car's own bay under home: `&at=home1` starts on home's drive instead, `&at=pits` starts in the racetrack's pit garage, `&at=tp<n>` at
teleport n (a flight to one lands there), `&at=bay<n>` in a car park bay, `&at=basement` in the car's own bay under home, `&at=home2` at the Westhaven home, `&at=home3` at the Kuantan home, `&at=home4` at the Genting safe house, `&hour=0-3&season=spring|summer|autumn|winter&sky=clear|cloudy|rain|fog|snow`
sets the time and weather, `&test_drive=1` drives without saving. `&country=my` picks the country, one per page load: Malaysia (the default, and what an
unknown or not-yet-built code falls back to), or `&country=de`, Germany - the Nordschleife, starting outside its team garage (`&at=ring`). Flying to another (the airport's departures desk, home's menu in a basement bay, or a teleport in it) reloads the page with its code and `&at=` dropped - or set to the teleport's, `&at=tp<n>` - so the drive starts at that country's own start or the teleport's spot, every other parameter kept.

---

## 🗃️ Data model

**`cars`**

| Column | Notes |
|--------|-------|
| `name`, `nickname`, `slug`, `subtitle`, `position` | `slug` is the route key; `nickname` shows over the model name |
| `file_path` | the car's HTML on the `public` disk |
| `odometer`, `fuel_level`, `engine_wear_pct`, `engine_map` | km, 0–1, 0–100, 1–9 |
| `oil_wear_pct`, `oil_level_loss_pct`, `coolant_loss_pct`, `brake_wear_pct`, `tyre_wear_pct`, `tyre_pressure_loss_pct`, `battery_drain_pct` | 0–100 % worn or lost |
| `service_wear`, `fault_codes`, `layout`, `tune`, `handling`, `engine_mix` | json (`handling`: the chassis parts and setup, car-handling.js) |

Every state column is nullable: `null` means the car's own default.

**`fuel_tanks`**: `place`, `fuel`, `litres` - a row per place and fuel (unique), made full the first time it's touched (the tanker's empty). The migration that made it took `home_tank`'s litres as the house's RON 95.

**`car_activities`**: `car_id`, `type` (drive, refuel, repair, service, tune, parts, fault, clear, damage, regen,
dyno, perf, rename, restore), `summary`, and a `snapshot` of the car's state, which is what a restore puts back.

---

## 🚀 Quick start

**[docs/SETUP.md](docs/SETUP.md)** has the full step-by-step: prerequisites, the database, every car, Herd, the phone
pad over home Wi-Fi or Tailscale, the Mac mouse, and a tour of the features. In short:

```sh
git clone <this-repo> && cd sim-app
composer setup                 # install, .env, key, migrate, npm install + build
php artisan storage:link       # serve the car files
php artisan db:seed            # BMW 550D, Proton Iriz, BMW 320D, M140i xDrive, 530e xDrive
```

then register the other eight cars (one command, in the setup guide), and serve it at **http://sim-app.test**
(Laravel Herd): the phone pad's relay only accepts the drive page from there.

**Phone pad** (optional): for home Wi-Fi, run `npm run pad:cert` and install its CA on the iPhone once (setup guide,
step 7). For Tailscale, the fallback, sign in to it on the Mac and the phone. Then run `npm run pad:install` to keep
the relay running in the background (or `npm run pad` in a terminal). Open the drive page and the phone's link is on
your clipboard.

> [!TIP]
> Engine audio needs a user gesture: click or press a key before you expect sound. The drive page loads three.js
> from a CDN, so it needs a connection.

---

## 🔧 Add your own car

A car is one HTML file. To hook into the shared systems, its script:

1. Reads saved values from `window.__CAR_STATE__` (`odometer`, `fuelLevel`, `wearPct`, `engineMap`, `engineMix`, …).
2. Saves with `window.CarAPI.save({ odometer, fuel_level, engine_wear_pct, engine_map })`.
3. Registers its audio layers with `window.EngineMixer.register({ title, layers: [{ id, label, value, set }] })`.
4. Optionally calls `CarDyno.init` / `CarDyno.tick`, `CarService.tick` and `CarTune.init` for the dyno, servicing
   and tuning, and `CarSound.kit` / `CarGearbox.auto` for the synth's building blocks and the automatic's shift
   schedule ([docs/CAR-PAGES.md](docs/CAR-PAGES.md#adding-a-car-page)). Each script's header comment documents its contract.

Upload it at `/upload`. To drive it in 3D as well, add a `.glb` to `public/models/`, its file to `public/js/drive/cars/`
(`<slug>.js`, its `CARS` entry) and one line to `public/js/drive/cars/index.js` ([docs/DRIVE-MODULES.md](docs/DRIVE-MODULES.md#adding-a-car));
the main menu's Start button finds it by its file. Its garage-menu card uses `public/img/car-thumbs/<slug>.jpg` (made
from its photo by the `sips` line in `docs/SETUP.md`; `thumb: false` in its entry when it has none).

**Preparing the model (prototype).** `public/glb-editor.html` opens a built-in car's model or your own `.glb` and
tags its parts with the upload template's names: `paint_`, `glass_`, `cabin_`, `cabin_steering_`, `wheel_rim_`,
`wheel_tyre_`, `head_lights_`, `tail_lights_` and `lamps_`. It checks the model the way drive.html's loader reads one:
- its size at its real length, and which way it faces;
- a tyre at every corner, with nothing but wheel spinning;
- the steering rim and the driver's eye;
- both lamps on each side.

It can also turn the model, hide, delete and split parts into loose pieces, and export the renamed `.glb`. Every edit
undoes with ⌘Z (Ctrl+Z) and redoes with ⇧⌘Z (Ctrl+Shift+Z or Ctrl+Y), and the editor's **User guide** button walks
through all of it. A built-in car can be checked by its own `CARS` patterns or renamed to the template in one click.
Cutting a part apart face by face still needs Blender. drive.html doesn't read template names by itself yet, so a
template model still needs a car file (`public/js/drive/cars/`) using the template's patterns. `node tools/glb-editor-probe.mjs` runs every
built-in car through the editor.

---

## 🧱 Stack

- **Laravel 13** · PHP 8.3+ · `CarSimController` (the garage and car pages), `FuelTankController`, `DriveController` (drive.html's module versions)
- **SQLite** by default
- **three.js r182** for the drive world (from the jsDelivr CDN), **Web Audio** for every sound
- **Vite + Tailwind 4** for the garage; no frontend framework
- **Node + ws** for the phone pad relay, a small **Swift** helper (macOS) for its mouse and keyboard

## ✅ Tests

```sh
composer test
```

Feature tests cover the garage menu, layouts, names, the tune / history / restore flow, the handling save and the
largest tune any car can save against the server's rules (`tests/Feature/`). Headless probes for the tuning, lamps,
pops, drive settings, the pad relay, traffic and the towns' layout live in `tools/` (each folder has a README);
`tools/modular` checks drive.html's modules and fingerprints the page ([docs/DRIVE-MODULES.md](docs/DRIVE-MODULES.md#debugging));
`tools/carpages` records a car page's drive and sound deterministically and proves a change left them as they were
([docs/CAR-PAGES.md](docs/CAR-PAGES.md#proving-a-change)). The
drive page and the shared scripts run their own self-checks on load (steering, the tyre physics and drift mode,
collisions, road heights, the phone pad's tilt) and report failures in the browser console.

## 🙏 Credits

- 3D models from Sketchfab, credited on the drive page: M3 CS Touring, M5 Competition, M140i, 911 GT3 RS, NSX-R, GT-R NISMO, RS 6 Avant, X3 M40i and A 45 S by
  [Ddiaz Design](https://sketchfab.com/ddiaz-design), as are the X1's M Y-spoke wheels (from their 2020 X1); X1 (E84), F30 (and the
  M140i's steering wheel) and E90 by DEMON_SCARY1235; G30 by
  Mona x Supercars; E60 and M3 (F80) by GT Cars: Hyperspeed; S-Class (W222) by Nieve5677; the Actros and its Shell tank semi-trailer ("Fuel Truck") by
  [simonthedigger](https://sketchfab.com/abdullahjavedyo90). Licences are CC BY-NC-SA 4.0 or CC BY 4.0, as shown per car.
- Traffic, cut down for it (`public/models/npc`): 2008 Audi RS4, 2013 Audi RS4 Avant, 2018 Audi RS3 Sportback and 2024
  Volkswagen Polo 170 TSI by Ddiaz Design (CC BY-NC-SA 4.0); Cliff's Mercedes V8 Biturbo by Libau Media (CC BY 4.0);
  2017 Volkswagen Polo Sedan by KOElkastasbers (Sketchfab Standard).
- Nordschleife line: © [OpenStreetMap](https://www.openstreetmap.org/relation/38566) contributors (ODbL); heights
  from the Copernicus DEM via [Open-Meteo](https://open-meteo.com/).
- The Genting Highlands and Kuantan run (`public/js/karak.js`, `karak-terrain.bin`, made by `tools/karak`): the KL–Karak
  and East Coast expressways, the Genting Highlands road and the resort's buildings, and Kuantan's streets, river, coast,
  parks and buildings © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors (ODbL); the land from the [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM, via Mapzen).
- The run to Johor Bahru (`public/js/johor.js`, `johor-terrain.bin`, made by `tools/johor`): the North-South Expressway's
  southern route and the roads into Melaka and Batu Pahat, and Melaka's, Batu Pahat's and Johor Bahru's streets, rivers,
  coast, parks and buildings © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL); the land
  from the [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM, via Mapzen).
