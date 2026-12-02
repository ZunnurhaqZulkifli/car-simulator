# Setup guide

Everything you need to get the simulator running on a Mac. That covers the garage and car pages, the 3D drive page, the
phone as a steering wheel, and the phone as the Mac's trackpad and keyboard. Each part builds on the one before. Stop
after step 6 if you only want to drive with the keyboard.

---

## 1. What you need

| | Needed for | Check |
|---|---|---|
| **macOS** | everything (Herd, the relay's login agent and the mouse helper are Mac-only) | |
| **PHP 8.3+** and **Composer** | the Laravel app | `php -v`, `composer -V` |
| **Node 20+** and **npm** | the front-end build and the phone pad's relay | `node -v`, `npm -v` |
| **[Laravel Herd](https://herd.laravel.com)** | serving the app at `http://sim-app.test` | `herd --version` |
| A desktop browser with **WebGL** (Chrome or Safari) | the drive page | |
| An internet connection | three.js and fonts load from CDNs, and Live weather comes from Open-Meteo | |
| **MySQL** *(optional)* | only if you'd rather not use the default SQLite | |
| **[Tailscale](https://tailscale.com)** on the Mac and the phone *(optional)* | the phone pad away from home Wi-Fi, and its fallback (step 7) | `tailscale status` |
| A phone with motion sensors *(optional)* | tilt steering. Built and tested on iPhone Safari | |
| **Xcode Command Line Tools** *(optional)* | the phone pad's mouse and keyboard (step 8) | `swiftc --version` |

Without PHP or Composer, the quickest route is `/bin/bash -c "$(curl -fsSL https://php.new/install/mac/8.5)"`, then
restart the terminal. Herd also ships PHP and Composer.

---

## 2. Get the code and install

```sh
git clone <this-repo> sim-app && cd sim-app
composer setup
```

`composer setup` does the following:
1. installs the PHP packages
2. copies `.env.example` to `.env` (if there isn't one)
3. generates the app key
4. runs the migrations
5. installs the npm packages (including `ws`, which the relay needs)
6. builds the garage's assets

---

## 3. Choose the database

**SQLite (the default):** nothing to do. `.env.example` points at `database/database.sqlite`, and the migrations in
step 2 created it.

**MySQL:** create a database, then set it in `.env` and migrate again:

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=sim-app
DB_USERNAME=root
DB_PASSWORD=
```

```sh
php artisan migrate
```

Set `APP_URL=http://sim-app.test` in `.env` as well.

---

## 4. Add the cars

The car pages live in `resources/cars/`. The app serves its own copies from `storage/app/public/cars/`, and each car
needs a row in the `cars` table.

```sh
php artisan storage:link   # public/storage -> storage/app/public, so the car files are served
php artisan db:seed        # BMW 550D, Proton Iriz, BMW 320D, M140i xDrive, 530e xDrive
```

Then register the other fifteen, all of them drivable in 3D. This copies each page into storage only if it isn't
there yet, and adds the car only if it's missing, so it's safe to run again:

```sh
php artisan tinker --execute '
$cars = ["bmw-x1-xdrive20d" => "BMW X1 xDrive20d", "bmw-m3-touring" => "BMW M3 Touring", "bmw-m5-cs" => "BMW M5 CS", "bmw-550d-mk2" => "BMW M550d xDrive", "bmw-m5-e60" => "BMW M5 E60", "porsche-911-gt3-rs" => "Porsche 911 GT3 RS", "bmw-335i-e90" => "BMW 335i", "honda-nsx-r" => "Honda NSX-R", "nissan-gt-r-nismo" => "Nissan GT-R NISMO", "audi-rs6-avant" => "Audi RS 6 Avant performance", "bmw-m3-f80" => "BMW M3 F80", "bmw-x3-m40i" => "BMW X3 M40i", "mercedes-amg-a45s" => "Mercedes-AMG A 45 S", "mercedes-s400d" => "Mercedes-Benz S 400 d", "mercedes-actros-1848" => "Mercedes-Benz Actros 1848 LS"];
foreach ($cars as $slug => $name) {
    $path = "cars/$slug.html";
    Storage::disk("public")->exists($path) || Storage::disk("public")->put($path, file_get_contents(resource_path($path)));
    App\Models\Car::firstOrCreate(["slug" => $slug], ["name" => $name, "file_path" => $path, "position" => (App\Models\Car::max("position") ?? -1) + 1]);
}'
```

> [!WARNING]
> Run `db:seed` only on a fresh install. It copies the five seeded cars' pages over whatever is in storage.

Rename, nickname, reorder or add a photo to any car at `/manage`. drive.html's garage menus show small copies of the photos; after adding or changing one, remake them
with `for f in storage/app/public/car-photos/*.jpg; do sips -Z 320 -s formatOptions 75 "$f" --out public/img/car-thumbs/; done`. To add your own car, upload its `.html` at
`/upload`; the README's *Add your own car* section has the details. The car pages share their sound building blocks and
the automatic's shift schedule (`public/js/car-sound.js`, `car-gearbox.js`): [CAR-PAGES.md](CAR-PAGES.md) says which car
uses what, where to fix what, and how to prove a change.

---

## 5. Serve it at sim-app.test

In the project folder:

```sh
herd link sim-app   # serves this folder at http://sim-app.test
```

Or park the folder that contains it (`herd park`). The address matters: the phone pad's relay only accepts the drive
page from `http://sim-app.test`.

While you work on the garage's styles, `composer dev` runs Vite and the other dev processes alongside.

---

## 6. First drive

1. Open **http://sim-app.test**. That's the garage.
2. Press **Drive** on a car. The drive page opens outside your home garage.
3. Press any key or click once. Browsers only start audio after a gesture, and the engine sound is synthesised live.
4. Press `I` twice to start the engine (once is ignition on; hold it, or hold `S` and press it, to start in one go), `W` to go, `S` to brake, `A` / `D` to steer. In gear the car creeps forward until you brake.

### Keys on the drive page

| Key | Does |
|---|---|
| `I` | ignition on; again (or hold, or with the brake) to start; again to stop |
| `W` / `S` | throttle / brake |
| `A` / `D` | steer |
| `Space` | handbrake |
| `R` / `N` | reverse / neutral (each car adds its own gearbox keys: D, S / DS, manual, paddles `Q` / `E`) |
| `←` / `→` | turn signal (flashes 3 times) |
| `L` / `H` | lights / high beam (flash it close behind a slower car on a multi-lane road and it moves over) |
| `C` | in-car / chase view (two-finger swipe on the trackpad to look around; `W` swings it back) |
| `F`, `,` / `.` | cruise control, set speed −5 / +5 km/h |
| `↑` / `↓`, `O` / `P` | throttle limit, brake limit |
| `Tab` | the car menu: the whole car page over the road (tuning, dyno, live data, diagnostics) |
| `Esc` | close what's open |
| `` ` `` | teleport (or click the mini map) |
| `'` | overview map: every road and track by kind with a legend; scroll or pinch to zoom, drag to move |
| `/` | Nordschleife lap timer and leaderboard |
| `\` | time & weather (or click the clock in the HUD) |
| `;` | drift mode |
| `]` | settings: graphics (FPS cap, resolution, textures, view distance), camera (FOV, chase distance / height, head position), audio (wind, crash and indicator tick volume, 0-200 %), the phone pad's connection log |

Each car's own keys (xDrive, DSC, M modes, maps, Drivelogic…) are listed on its page and in the car menu.

### What to try

- **Places:**
  - **The mechanic:** stop in the workshop by home. Servicing and engine repairs happen only there.
  - **Fuel:** stop at a pump with the engine off to refuel. The car takes the fuel its engine runs (diesel, or the petrol
    grade in its tuning page's fuel slot: RON 95, 98, 102 or E85) from that place's own stock: the house holds 1,500 L
    of each fuel (its garage and the basement's bays), every fuel station and pit lane 44,000 L of each. An empty tank
    turns the car away. The stock is in the database (`fuel_tanks`) and shared by every car; the HUD at the pump shows
    the fuel being drawn and every fuel's litres. Run `php artisan migrate` after updating: it moves the old `home_tank`
    litres into the house's RON 95 and starts the house's other fuels full.
  - **Fuel runs:** drive the Actros (it starts at the fuel depot) under the depot's gantry and stop: its fuel menu opens.
    Pick a fuel and switch the engine off to load it, up to 44,000 L (one fuel a load: unload all of it before you
    change - at a tanker bay, or back at the depot with *Unload all* in its menu, engine off). Then stop in a tanker bay with the engine off to unload into that place's tank of the same fuel: the house's
    bay is down the new road off the valley road just east of the drive (teleport: *House tanker bay*), and every fuel
    station has a lay-by with five big tanks behind it.
  - **The home garage:** stop in it for servicing, tuning, handling and the dyno. A basement bay with the engine off
    has the same menu, plus the car list.
  - **Swapping cars:** drive through the home garage and down the ramp to the basement, stop in a bay and switch the
    engine off; or stop in a car park bay, the Westhaven home's garage or a pit garage.
- **Teleport** (`` ` ``): the racetrack and the Nordschleife (each with its pits), the mountain viewpoint, the
  autobahn, the airfield, home, the city, Midtown, Southgate, the car park roof, the village, the mechanic, the fuel
  depot, the house's tanker bay. A place in another country (the Nordschleife is Germany's) is under its tab: picking
  it flies there.
- **Countries:** Malaysia, and Germany - the Nordschleife, its traffic keeping right. Fly from the airport's
  departures desk (stop in its yellow box, engine off), home's menu in a basement bay, or a teleport.
- **Time & weather** (`\`):
  - Dawn, Day, Dusk or Night, with a clock that runs a day in 24 minutes.
  - The four seasons.
  - Clear, Cloudy, Rain, Fog or Snow. Rain and snow cut grip, traction and braking.
  - **Live**: the country's real clock, season and weather (Kuala Lumpur's, the Nürburgring's).
- **Lights:** `L` / `H` at night. The car menu's **Beam** slider sets their brightness.
- **Drift mode** (`;`): off by default, and every car drives on the grip model. On, the tyres slip.
  - Switch the car's DSC off (or to DTC / MDM / PSM Sport).
  - Pull the handbrake into a corner and stay on the throttle.
  - Let go of the steering and the countersteer assist holds the drift. Steer into the turn for more angle, against
    it for less. Lift off to straighten up.
  - The 320d is the drift car: in rain and snow it gets the road's real, slippery friction.
- **Handling** (car menu, `Tab` → Handling, or the mechanic / pit garage): fit chassis parts and set the car up -
  pressures, camber, toe, springs, bars, dampers, ride height, aero, brake bias, the diff, the steering rack. Try the
  Track day preset with **Fit parts + apply** and feel the car corner harder and answer quicker; the Drift preset
  hangs the tail out even with drift mode off. The Analysis view charts grip against speed and the body's roll.
- **Speed:** the view widens, the camera drops, the short lane dashes flick past and the wind builds - try the
  autobahn flat out.
- **Track day:** the lap timer (`/`) on the Nordschleife (in Germany). The telemetry panel shows g-forces, pedals, temperatures
  and worn parts. The car menu's Dyno and Performance tabs run pulls and timed runs on rollers.

URL options for `public/drive.html`:
- `?car={slug}` (starts in the car's own bay under home; `&at=home1` on home's drive)
- `&at=pits`, `&at=bay<n>`, `&at=basement`, `&at=home2`, `&at=home3`, `&at=home4` or `&at=tp<n>` to start in the racetrack's pit garage, in a car park bay, in the car's own bay under home, at the Westhaven home, the Kuantan home, the Genting safe house or teleport n
- `&country=de` for Germany (starts outside the Nordschleife's team garage; `&at=ring` too)
- `&hour=0-3&season=…&sky=…` to set the time and weather
- `&stream=0` to build the whole world as the page loads (otherwise the Genting / Kuantan run and the run to Johor Bahru
  are built near the car only)
- `&test_drive=1` to drive without saving

The page's code is ES modules in `public/js/drive/` ([DRIVE-MODULES.md](DRIVE-MODULES.md): the module map, adding a car or
a road, debugging).

---

## 7. The phone as the wheel *(optional)*

The phone talks to the drive page through a small relay on the Mac (`scripts/pad-relay.mjs`). iOS only allows tilt
steering on an https page, so the phone reaches the relay in one of two ways. Set up either, or both:
- **Straight over home Wi-Fi** (port 8766). This has the least lag. The relay brings its own https, with a
  certificate from a small local CA that you install on the iPhone once.
- **Over Tailscale** (port 8765, through `tailscale serve`). This also works away from home, and it's the fallback
  when the Wi-Fi way won't connect.

1. **Home Wi-Fi:**
   - Make the certificate:
     ```sh
     npm run pad:cert
     ```
     It writes a local CA, a certificate for the Mac's `.local` name, and the secret token in the phone's link to
     `storage/app/private/pad/` (git-ignored). Running it again keeps the CA and the token and renews the certificate.
     Run it again after renaming the Mac, then restart the relay (step 3).
   - Install the CA on the iPhone, once:
     - AirDrop `storage/app/private/pad/ca.pem` to the iPhone (in Finder: right-click › Share › AirDrop) and tap
       **Close**.
     - Settings › General › VPN & Device Management: tap **sim-app pad CA** and **Install**.
     - Settings › General › About › Certificate Trust Settings: turn on full trust for **sim-app pad CA**.

     The CA can only vouch for `.local` names. To remove it, go to VPN & Device Management.
   - Anything on the Wi-Fi can reach port 8766, so the relay only answers at the link's secret path. Keep the link to
     yourself.
2. **Tailscale:**
   - Install it on the Mac and the phone and sign both in to the same tailnet.
   - In the Tailscale admin console's **DNS** page, turn on **MagicDNS** and **HTTPS Certificates**.
   - On the Mac, run `tailscale serve --bg 8765` once. If Serve isn't enabled for the tailnet yet, it prints a link
     to enable it. After that the relay runs it on its own.
3. **Start the relay.** Either as a login agent that starts at login and restarts if it stops:
   ```sh
   npm run pad:install
   ```
   or in a terminal, for as long as it's open:
   ```sh
   npm run pad
   ```
   The login agent keeps the `node` it was installed with. Run `npm run pad:install` again after switching Node
   versions or moving the project. The relay reads the certificate when it starts, so restart it after
   `npm run pad:cert` (see the commands below).
4. **Open the drive page on the Mac.** The relay copies the phone's link to the clipboard, and Universal Clipboard
   hands it to the iPhone. The drive page shows the link too. Once there's a certificate, it's the Wi-Fi link
   (`https://<your-mac>.local:8766/<token>`); without one, it's the Tailscale link
   (`https://<your-mac>.<tailnet>.ts.net/`). While Tailscale is up, the relay keeps serving the Tailscale link as well,
   so keep both on the Home Screen and use the Tailscale one away from home. `tailscale status` shows the Mac's name.
5. **On the phone,** paste the link into Safari, hold the phone sideways like a wheel, tap **Start driving**, and allow
   **Motion & Orientation** access. Add it to the Home Screen to get rid of Safari's bars.

The relay log is `storage/logs/pad-relay.log` (timestamped: connects, drops with close code and idle time, heartbeat
timeouts, and the phone's own events). The drive page's **Settings › Pad** (`]`) shows the same story merged from the
phone, the relay and the drive page. Useful commands:
- Restart the login agent: `launchctl kickstart -k gui/$(id -u)/test.sim-app.pad`
- Remove it: `launchctl bootout gui/$(id -u)/test.sim-app.pad`

### On the pad

- **Steering, pedals, paddles:**
  - Tilt to steer. The brake is on the left, the throttle on the right, the shift paddles above them.
  - **Start / stop** starts the engine.
  - The cluster shows gear, speed, revs and shift lights, and telltales for the drive mode, lights, high beam, DSC
    off, drift and mute. The pad's accent follows the drive mode.
- **Drive tab:**
  - The signals either side of R N D M. Pressing D again takes the sport program (S / DS).
  - The car's driving setup: drive modes, maps named by their tune, M1 / M2 and the M cars' engine / chassis /
    Drivelogic.
  - In drift mode, a full-width **Handbrake**.
- **Assist tab:** cruise −5 / on-off / +5; DSC, which steps through the car's own traction settings; **Drift mode**.
- **Setup tab** (**M Setup** on M cars): the car's other keys. Hidden on a car that has none.
- **Lights tab:** lights, high beam, headlight brightness.
- **View tab:** drag to look around, chase / in-car, Reset view.
- **Settings** (the gear in the header): opens the drive page's `]` Settings; lit while it's open.
- **Extras:**
  - Tab and Esc.
  - **Map:** the whole world, your car, a legend, and tap-to-teleport. Drag to move it, pinch to zoom, twist with two fingers to turn it; double-tap for the whole of it, north up.
  - **Weather:** the time & weather menu.
  - **Sound:** Mute and every sound layer's slider. They appear once the engine has been started.
  - **Mouse** (step 8).

---

## 8. The phone as the Mac's trackpad and keyboard *(optional)*

The relay can move and click the Mac's pointer and type for you, through a small Swift helper
(`scripts/pad-mouse.swift`). The relay builds it on first use with `swiftc`, into `storage/app/pad-mouse`.

1. **Install the Xcode Command Line Tools** if `swiftc --version` doesn't answer: `xcode-select --install`.
2. **Give the relay Accessibility access:** System Settings › Privacy & Security › **Accessibility**. Press **+**,
   then add whatever runs the relay:
   - **The login agent:** its `node`. Run `which node` in the shell you installed it from, for example
     `~/.nvm/versions/node/v24.18.0/bin/node`. In the file picker, ⌘⇧G lets you type that path.
   - **`npm run pad` in a terminal:** Terminal (or iTerm).
3. **On the pad:** Extras › **Mouse** › **Turn on**. The Mac asks *"Let the phone pad move and click this Mac's
   pointer…?"*. Click **Allow**.
   - **Mouse on:** you're set.
   - **Needs Accessibility:** finish step 2, then Turn on again. It won't ask the Allow question twice.
   - **Restarting the relay:** this appears once, when access was granted while the relay was running. Turn on again
     a moment later.

Permission lasts for that phone connection only. If the phone reconnects (after its screen locks, for example), the
Mac asks again, and **Turn off** ends it at any time. The relay only takes mouse and keyboard input from the phone.

| On the touchpad | Does |
|---|---|
| 1 finger: drag / tap | move the pointer (further the faster you swipe) / click |
| 2 fingers: drag / tap | scroll / right-click |
| 3 fingers: drag / tap | drag (Three Finger Drag) / Look up |
| 4 fingers: swipe ← → | the next / previous Space |
| 4 fingers: swipe ↑ / ↓ | Mission Control / App Exposé |
| 4 fingers: pinch / spread | Apps / Show Desktop |

Buttons beside the touchpad: **Click**, **Right-click**, **Hold to drag**, and **Keyboard**. The keyboard types
characters whatever the Mac's keyboard layout is. ⇧ ⌃ ⌥ ⌘ apply to the next key (⌘ then C copies), and ⌫ and the
arrows repeat while held.

The 3- and 4-finger gestures press the Mac's own shortcuts: ⌃← / ⌃→, ⌃↑, ⌃↓, F11 and ⌃⌘D, plus opening Apps. If you've
changed those in System Settings › Keyboard › Keyboard Shortcuts › Mission Control, the matching gestures won't work.

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| No engine sound | Click or press a key on the page first; browsers block audio until then |
| Drive page stays black | It loads three.js from jsDelivr: check the connection, and that WebGL is on |
| A car opens its gauges but **Drive** isn't offered | It isn't registered as drivable: step 4's command, or it has no file in `public/js/drive/cars/` (`<slug>.js`, [DRIVE-MODULES.md](DRIVE-MODULES.md#adding-a-car)) |
| Progress "doesn't save" | Only the latest-opened page of a car may save, so an old tab can't overwrite newer progress. Close the others and reload |
| Pad: *Can't reach the Mac* | The relay isn't running (`npm run pad:install`). On the Wi-Fi link: the phone isn't on the Mac's Wi-Fi, or the network keeps devices apart (guest Wi-Fi, client isolation). On the Tailscale link: Tailscale is off on one side |
| Wi-Fi link: Safari says *This Connection Is Not Private*, or the page opens but never connects | The CA isn't installed, or full trust isn't on for it (step 7.1). Safari lets you tap past the warning for the page, but not for its connection. Renamed the Mac? Run `npm run pad:cert`, restart the relay and use the new link |
| Wi-Fi link: *Not Found*, or no Wi-Fi link on the clipboard | The link is old or mistyped: open the drive page for a fresh one. Without a certificate the relay offers the Tailscale link only. `storage/logs/pad-relay.log` says `wi-fi link on :8766` when the Wi-Fi way is up, or `no wi-fi link: <why>` when it couldn't start |
| Pad: *Open the drive page on the Mac* | The relay is up, but no drive page is open at `http://sim-app.test` |
| Pad drops mid-drive | `]` › **Pad** on the drive page: the log shows whether the phone went to the background (`hidden`), lost the network (`offline`, `ws-close` 1006), went silent (`stale`, `client-timeout`) or the drive page did. The ms readout beside the pad's status dot shows the link's lag live |
| Pad: *Tilt steering is off* | Open the https link (not http), and allow Motion & Orientation for Safari in Settings |
| Mouse: *Needs Accessibility* or nothing moves | Step 8.2 for the right process, then Turn on again; the relay's log shows each step (`pad mouse: …`) |
| *Couldn't save this car* after updating | Run `php artisan migrate` (new columns, such as `handling`) and reload the car |
| Self-check failures | The drive page and the shared scripts check themselves on load; failures show in the browser's console |
| A car page doesn't come alive (no dial markings, no sound) and the console says *car-sound.js didn't load* (or *car-gearbox.js*) | The page is newer than the shared scripts the server has: update `public/js` (and `CarSimController.php`, which injects them) before the pages ([CAR-PAGES.md](CAR-PAGES.md#going-live)) |
| The drive page shows a red *The drive failed to start* box | A module failed to load, parse or run: the box names the file and line ([DRIVE-MODULES.md](DRIVE-MODULES.md#debugging)). `node tools/modular/check.mjs` checks the modules' imports without a browser |
| Console: *a street should end on another, not in an L* or *nothing built on a street* | A town's plan or bend in `public/js/drive/roads/` (`townOf`: its `jog` / `drop` tables, pins) was changed so a street ends at a corner, or the bend squeezed a landmark onto a street. `node tools/towns/design.mjs public/drive.html` shows each town's strain and bends; `tools/towns/README.md` has the rules |
| Traffic queuing at a junction, or running a light | `node tools/traffic/behave-probe.mjs public/drive.html 600` (headless, ~10 min; run one probe at a time) lists the queues still over 30 s and what the first car of each waits for. `SCEN=signals` (on its own, ~5 min) counts NPCs crossing a stop line on amber or red that could have stopped, each junction's greens and green crossings, and any NPC touching your car parked in a signalled junction. `SCEN=shots OUT=<dir>` (add `HOUR=23` for night) saves chase, in-car and top-down views of signalled junctions. The lights are built from the road data (`SIGNALS` in `public/drive.html`) |
| The Genting / Kuantan run is bare (no hills or roads past Gombak) | Its land and roads come from `public/js/karak.js` and `karak-terrain.bin`: hard-reload. Rebuilding them from OpenStreetMap is optional (`tools/karak/README.md`: Node, curl and ImageMagick) |
| The run to Johor Bahru is bare (no land or roads past the city's south side) | Its land and roads come from `public/js/johor.js` and `johor-terrain.bin`: hard-reload. Rebuilding them from OpenStreetMap is optional (`tools/johor/README.md`: Node and curl, and `tools/karak`'s cache) |

Run the test suite with `composer test`.
