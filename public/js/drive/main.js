// main.js - drive.html's entry: every module, in the order they run (each after what it imports) - the country's world (world/country.js: its pack, countries/<code>/index.js) before what reads it - then window.__dbg
// and the boot-error overlay switched off. A new module: import it here in its place and name it in expose()
// (docs/DRIVE-MODULES.md)
import { expose } from './debug.js';
import * as cars from './cars/index.js';
import * as countries from './countries/index.js';
import * as countries_teleports from './countries/teleports.js';
import * as config from './config.js';
import * as physics_tyres from './physics/tyres.js';
import * as settings from './settings.js';
import * as render from './render.js';
import * as physics_collide from './physics/collide.js'; // (the car's, no world in it: before the country's - and world/build, roads/pieces and roads/cells, the registries the country fills)
import * as world_country from './world/country.js'; // the country's world, built (its pack: countries/<code>/index.js)
import * as roads_core from './roads/core.js';
import * as roads_cells from './roads/cells.js';
import * as roads_pieces from './roads/pieces.js';
import * as world_build from './world/build.js';
import * as state from './state.js';
import * as car_body from './car/body.js';
import * as car_model from './car/model.js';
import * as car_rig from './car/rig.js';
import * as car_parked from './car/parked.js';
import * as input_look from './input/look.js';
import * as audio from './audio.js';
import * as carpage_frame from './carpage/frame.js';
import * as ui_notice from './ui/notice.js';
import * as input_pad_link from './input/pad-link.js';
import * as render_css3d from './render/css3d.js';
import * as ui_fuel from './ui/fuel.js';
import * as ui_menus from './ui/menus.js';
import * as ui_panel from './ui/panel.js';
import * as camera from './camera.js';
import * as ui_map from './ui/map.js';
import * as ui_timers from './ui/timers.js';
import * as ui_telemetry from './ui/telemetry.js';
import * as fx_smoke from './fx/smoke.js';
import * as fx_skids from './fx/skids.js';
import * as car_suspension from './car/suspension.js';
import * as teleport from './teleport.js';
import * as weather_state from './weather/state.js';
import * as car_lights from './car/lights.js';
import * as carpage_switches from './carpage/switches.js';
import * as car_load from './car/load.js';
import * as world_reflectors from './world/reflectors.js';
import * as world_streetlights from './world/streetlights.js';
import * as traffic_lanes from './traffic/lanes.js';
import * as traffic_npcs from './traffic/npcs.js';
import * as traffic_signals from './traffic/signals.js';
import * as traffic_drive from './traffic/drive.js';
import * as traffic_models from './traffic/models.js';
import * as traffic_tick from './traffic/tick.js';
import * as weather_sky from './weather/sky.js';
import * as ui_settings from './ui/settings.js';
import * as input_pad from './input/pad.js';
import * as input_keyboard from './input/keyboard.js';
import * as carpage_bridge from './carpage/bridge.js';
import * as world_stream from './world/stream.js';
import * as loop from './loop.js';

expose({ 'cars': cars, 'countries': countries, 'countries/teleports': countries_teleports, 'config': config, 'physics/tyres': physics_tyres, 'settings': settings, 'render': render, ...world_country.MODULES, 'world/country': world_country, 'roads/core': roads_core, 'roads/cells': roads_cells, 'roads/pieces': roads_pieces, 'world/build': world_build, 'state': state, 'physics/collide': physics_collide, 'car/body': car_body, 'car/model': car_model, 'car/rig': car_rig, 'car/parked': car_parked, 'input/look': input_look, 'audio': audio, 'carpage/frame': carpage_frame, 'ui/notice': ui_notice, 'input/pad-link': input_pad_link, 'render/css3d': render_css3d, 'ui/fuel': ui_fuel, 'ui/menus': ui_menus, 'ui/panel': ui_panel, 'camera': camera, 'ui/map': ui_map, 'ui/timers': ui_timers, 'ui/telemetry': ui_telemetry, 'fx/smoke': fx_smoke, 'fx/skids': fx_skids, 'car/suspension': car_suspension, 'teleport': teleport, 'weather/state': weather_state, 'car/lights': car_lights, 'carpage/switches': carpage_switches, 'car/load': car_load, 'world/reflectors': world_reflectors, 'world/streetlights': world_streetlights, 'traffic/lanes': traffic_lanes, 'traffic/npcs': traffic_npcs, 'traffic/signals': traffic_signals, 'traffic/drive': traffic_drive, 'traffic/models': traffic_models, 'traffic/tick': traffic_tick, 'weather/sky': weather_sky, 'ui/settings': ui_settings, 'input/pad': input_pad, 'input/keyboard': input_keyboard, 'carpage/bridge': carpage_bridge, 'world/stream': world_stream, 'loop': loop });
requestAnimationFrame(() => requestAnimationFrame(() => window.__bootDone?.())); // (the overlay: on until two frames are drawn)
