// cars/registry.js - CARS, every drivable car by its key (?car=), and addCar(key, entry), which each car's file registers itself with.
// The drivable cars (?car=, picked in the garage at home). Each runs on its own car page - engine, gearbox, gauges -
// with a model of the same car as its body (?v= on its URL once the file is edited, past browsers' cached copy). A model's parts are found by matching "material|mesh|parent" names:
// paint (repainted Black Sapphire, or paintColor), glass (its windows made clear), wheels and tyre (hung on
// pivots that spin and steer), steering (searched for its rim, from `near` if it hides inside a bigger mesh; with
// no `re`, the built wheel goes at `near`; `look`: how high over its centre the eye looks for the cluster; `inset`: how far short of what it sees there the cluster
// goes, for dials deep in tubes; `size`: how wide it looks, 0.36 m at 1 m, smaller where the wheel hides more; `eye`: the driver's eye off the wheel's centre, [0, 0.3, -0.55] m; `depth`: how far behind the rim what turns reaches, 0.05 m; `tilt`: the rim's lean back in degrees, fitted in prep with `near` as its centre - no search, for a rim whose ring the search can't pick out; `from`: the car whose model it came from, credited too), tail (its rear half glows when braking), head/tail/mirror lamps (where the
// amber signals go; reverse: the reversing lamps, lit in R), engine (where it sits, 'mid' or 'rear' - front if not given -
// for the smoke and fire when it blows), wind (dB more wind noise: its page mixes its engine loud), credit (title, page, licence if not by-nc-sa, author if not Ddiaz Design and their page), stiff (its
// springs and anti-roll bars: 1 = an everyday saloon, 3.2° of body roll per g; 2 = half that, a third less pitch, quicker).
// Every model keeps the side its maker built it with: the left-hand-drive cars are driven from the left, the JDM ones
// from the right - nothing is mirrored
export const CARS = {};
export const addCar = (key, car) => (CARS[key] = car);
