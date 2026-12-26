// Deliveries: a load to haul from one place in a world to another, for pay (game/Delivery.js plays them).
//
// The loads are what these places really move, in the units they move in:
//   cement in 50 kg bags, the Indian standard bag (IS 11652:2017 is the standard for the woven sacks of 50 kg cement);
//   cooking gas in the 14.2 kg domestic cylinder, 29.7 kg full (Indian Oil: about 15.5 kg empty);
//   diesel in 200-litre drums, 189 kg full (a steel drum about 22 kg empty, diesel 0.82-0.845 kg/l: EN 590);
//   tea in paper sacks of about 35 kg (IS 15576 sizes tea sacks at about 50, 35 and 28 kg);
//   sawn timber in 150 x 150 mm beams 2.4 m long, 25 kg each (0.054 m3 of pine at about 460 kg/m3: lodgepole pine's
//   specific gravity is 0.41 at 12% moisture, USDA Agricultural Handbook 72, so 0.41 x 1000 x 1.12 kg/m3 air-dry).
// What hurts each: hard jolts in the bed (paper and woven sacks split, a bag bursts; steel cylinders and drums shrug
// most of it off), and water: cement and tea soaked in a ford deeper than the bed floor are ruined.
//
// A job's places are a map's station (map.station, always known) or one of a map's landmarks (map.landmarks: its
// lighthouse, fort, tea factory, fire tower, mine), in the world from the maps' own definitions, so a job is known
// before its maps are built. km: the way by road and trail (the satnav's, measured over the whole world).
// The pay: $150, $120 a km and $0.25 a kg-km, to the nearest $10.
import { regionById, worldOf } from '../world/maps/world.js';

export const CARGO = {
  cement: { name: 'cement', unit: 'bag', units: 'bags', each: 50, jolt: 1, wet: true, icon: 'box' },
  gas: { name: 'cooking gas', unit: 'cylinder', units: 'cylinders', each: 29.7, jolt: 0.3, wet: false, icon: 'fuel' },
  diesel: { name: 'diesel', unit: 'drum', units: 'drums', each: 189, jolt: 0.25, wet: false, icon: 'fuel' },
  tea: { name: 'tea', unit: 'sack', units: 'sacks', each: 35, jolt: 0.7, wet: true, icon: 'box' },
  timber: { name: 'sawn timber', unit: 'beam', units: 'beams', each: 25, jolt: 0.1, wet: false, icon: 'box' },
};

/** The places' names where a map's landmark has none of its own. */
const LANDMARK_NAME = { lighthouse: 'Korlai Lighthouse', fort: 'Korlai Fort', teafactory: 'Ponmala Tea Factory', firetower: 'Ashwood Fire Tower', mine: 'Ashwood Old Mine', sawmill: 'Bearwood Sawmill' };
/** How close to a place a truck must stop to load or unload (a fort's walls and a lighthouse's rocks keep it off the middle). */
const RADIUS = { station: 30, lighthouse: 45, fort: 70, teafactory: 40, firetower: 35, mine: 40, sawmill: 45, mast: 40, lookout: 35, gompa: 40, chorten: 35, jetty: 45, crusher: 50, shovel: 45, workshop: 45, windpump: 35, boma: 45, hide: 35, cabin: 30 };

export const JOBS = [
  // the Wilds'
  { id: 'hut-gas', title: 'Gas for Fell Hut', from: { station: 'mudwater' }, to: { station: 'highfell' }, cargo: 'gas', count: 8, km: 2.5,
    desc: 'Eight cylinders for the hut\'s stoves: through the ford, up the timber road past the bogs and onto the fell.' },
  { id: 'camp-beams', title: 'Beams for Timberfall Camp', from: { region: 'mudwater', type: 'sawmill' }, to: { station: 'timberfall' }, cargo: 'timber', count: 12, km: 2.0,
    desc: 'Twelve beams from the Old Mill through the drowned wood and up into the hills. They hang out past the tailgate: mind the tail in the water.' },
  { id: 'knoll-diesel', title: 'Diesel for Tower Knoll', from: { region: 'mudwater', type: 'sawmill' }, to: { region: 'mudwater', type: 'firetower' }, cargo: 'diesel', count: 1, km: 1.1,
    desc: 'One drum from the Old Mill over the ford and up the knoll to the lookout\'s generator: straight up its face, or round by its back.' },
  { id: 'baldy-beams', title: 'Beams for Baldy Lookout', from: { region: 'timberfall', type: 'sawmill' }, to: { region: 'timberfall', type: 'lookout' }, cargo: 'timber', count: 8, km: 1.3,
    desc: 'Eight beams to mend the lookout on Baldy. Over the creek and up Skidder Hill, tail heavy.' },
  { id: 'ledges-cement', title: 'Cement for Red Ledges', from: { station: 'timberfall' }, to: { station: 'redledges' }, cargo: 'cement', count: 8, km: 2.1,
    desc: 'Eight bags over the high landing to the camp in the red rock. Paper bags, a creek and a lot of ledges: go gently.' },
  { id: 'shelf-diesel', title: 'Diesel for the High Shelf', from: { station: 'redledges' }, to: { region: 'redledges', type: 'mast' }, cargo: 'diesel', count: 2, km: 2.0,
    desc: 'Two drums for the radio mast on the high shelf: through the Narrows, or the long way by the west.' },
  { id: 'summit-diesel', title: 'Diesel for the summit mast', from: { station: 'highfell' }, to: { region: 'highfell', type: 'mast' }, cargo: 'diesel', count: 1, km: 2.4,
    desc: 'One drum to the mast on the top of High Fell: the shelf road and the snow, or over the ice.' },
  // Ultra Pro's
  { id: 'maw-gas', title: 'Gas for Redback Camp', from: { station: 'maw' }, to: { station: 'redback' }, cargo: 'gas', count: 6, km: 2.7,
    desc: 'Six cylinders round the Maw by the Drown Road, over the river and into the red hills. The last two loads are still in there somewhere.' },
  { id: 'pit-diesel', title: 'Diesel for the Overlook', from: { station: 'tailings' }, to: { region: 'tailings', type: 'lookout' }, cargo: 'diesel', count: 1, km: 1.8,
    desc: 'One drum for the lamp on the Overlook: round the pit by the Haul Loop, then straight up the clay.' },
  { id: 'breaker-beams', title: 'Beams for Breaker Hill', from: { station: 'maw' }, to: { region: 'maw', type: 'lookout' }, cargo: 'timber', count: 6, km: 1.3,
    desc: 'Six beams over the river and up Breaker Hill, tail heavy, on wet clay.' },
  { id: 'drag-diesel', title: 'Diesel for Drag End Mill', from: { station: 'redback' }, to: { region: 'redback', type: 'sawmill' }, cargo: 'diesel', count: 2, km: 2.4,
    desc: 'Two drums to the mill at the end of the Timber Drag, more than two kilometres of it in holes.' },
  // Frostline's
  { id: 'hut-stoves', title: 'Gas for Whitehorn Hut', from: { station: 'glasslake' }, to: { station: 'whitehorn' }, cargo: 'gas', count: 8, km: 4.9,
    desc: 'Eight cylinders over the ice, through the forest and up the pass between its walls of snow. They have been burning the furniture.' },
  { id: 'frostbite-diesel', title: 'Diesel for Frostbite Top', from: { station: 'whitehorn' }, to: { region: 'glasslake', type: 'lookout' }, cargo: 'diesel', count: 1, km: 3.9,
    desc: 'One drum down off the mountain by the pass and up the back of Frostbite. Down is the hard part.' },
  { id: 'frostbite-beams', title: 'Beams for Frostbite Top', from: { station: 'glasslake' }, to: { region: 'glasslake', type: 'lookout' }, cargo: 'timber', count: 6, km: 3.3,
    desc: 'Six beams round the north shore and up the back of Frostbite. Nobody carries timber up the front of it.' },
  // Sunhammer's
  { id: 'kettle-water', title: 'Diesel for Kettle Station', from: { station: 'sandsea' }, to: { station: 'kettle' }, cargo: 'diesel', count: 2, km: 2.4,
    desc: 'Two drums for the pump at Kettle, up the corridor with the dunes either side. The sand moves: the track may not be where it was.' },
  { id: 'kettle-mast', title: 'Diesel for the Kettle mast', from: { station: 'kettle' }, to: { region: 'kettle', type: 'mast' }, cargo: 'diesel', count: 1, km: 1.7,
    desc: 'One drum round the salt and up on to the black stones. Mind the tyres.' },
  { id: 'well-cement', title: 'Cement for the Last Well', from: { station: 'kettle' }, to: { station: 'sandsea' }, cargo: 'cement', count: 8, km: 2.4,
    desc: 'Eight bags to line the well before the sand is in it.' },
  // the rainforest's
  { id: 'tower-diesel', title: 'Diesel for the Watchtower', from: { station: 'kaadu' }, to: { region: 'kaadu', type: 'firetower' }, cargo: 'diesel', count: 1, km: 0.8,
    desc: 'One drum to the watchtower by Elephant Pool. If the herd is on the track, turn the engine off and wait: they have the time.' },
  { id: 'rock-beams', title: 'Beams for Tiger Rock', from: { station: 'kaadu' }, to: { region: 'kaadu', type: 'lookout' }, cargo: 'timber', count: 6, km: 1.1,
    desc: 'Six beams up the ridge to mend the lookout. The tigress has cubs this year: stay in the truck.' },
  // the road world's
  { id: 'fort-cement', title: 'Cement for Korlai Fort', from: { station: 'coast' }, to: { region: 'korlai', type: 'fort' }, cargo: 'cement', count: 8, km: 6.0,
    desc: 'The fort\'s walls are being repointed. Eight bags from the Kashid yard up the coast to the fort: keep them dry in the fords.' },
  { id: 'lighthouse-diesel', title: 'Diesel for the lighthouse', from: { station: 'korlai' }, to: { region: 'korlai', type: 'lighthouse' }, cargo: 'diesel', count: 2, km: 1.7,
    desc: 'The lighthouse\'s standby generator needs filling. Two drums out along the headland from the bazaar.' },
  { id: 'dhaba-gas', title: 'Gas for Ghat Dhaba', from: { station: 'coast' }, to: { station: 'ghat' }, cargo: 'gas', count: 12, km: 11.5,
    desc: 'The dhaba up the ghat has run out of cooking gas. Twelve cylinders from the coast, up the hairpins.' },
  { id: 'tea-coast', title: 'Ponmala tea to the coast', from: { region: 'kerala', type: 'teafactory' }, to: { station: 'coast' }, cargo: 'tea', count: 12, km: 15.6,
    desc: 'The estate\'s first flush, down off the hills, over the ghat and along the coast road to Kashid. Paper sacks: go gently, and stay out of deep water.' },
  { id: 'tea-dhaba', title: 'Tea for Ghat Dhaba', from: { region: 'kerala', type: 'teafactory' }, to: { station: 'ghat' }, cargo: 'tea', count: 6, km: 4.1,
    desc: 'Six sacks from the estate\'s factory to the dhaba at the top of the ghat.' },
  { id: 'firetower-diesel', title: 'Diesel for the fire tower', from: { station: 'ashwood' }, to: { region: 'ashwood', type: 'firetower' }, cargo: 'diesel', count: 1, km: 1.1,
    desc: 'One drum up the ridge trail to the fire tower\'s generator. Short, and steep.' },
  { id: 'mine-diesel', title: 'Diesel for the old mine', from: { station: 'ashwood' }, to: { region: 'ashwood', type: 'mine' }, cargo: 'diesel', count: 2, km: 1.4,
    desc: 'The pumps at the old mine keep the workings dry. Two drums along the ridge road.' },
  { id: 'forest-cement', title: 'Cement for the forest station', from: { station: 'ghat' }, to: { station: 'kerala' }, cargo: 'cement', count: 10, km: 2.4,
    desc: 'Ten bags from the dhaba at the top of the ghat, for the new garage at Ponmala Forest Station: half a tonne on the springs.' },
  { id: 'canyon-gas', title: 'Gas for Lalghati Base', from: { station: 'taiga' }, to: { station: 'canyon' }, cargo: 'gas', count: 8, km: 1.5,
    desc: 'Eight cylinders from the timber camp across to the canyon base.' },
  { id: 'pass-diesel', title: 'Diesel for the Pass Hut', from: { station: 'glen' }, to: { station: 'pass' }, cargo: 'diesel', count: 2, km: 5.3,
    desc: 'Two drums from the dam up to the hut on the pass, into the snow.' },
  { id: 'ashwood-timber', title: 'Beams for Ashwood', from: { region: 'taiga', type: 'sawmill' }, to: { station: 'ashwood' }, cargo: 'timber', count: 12, km: 6.1,
    desc: 'Fresh-sawn beams from the Bearwood mill to the ranger station, for its new bunkhouse. They hang out past the tailgate: mind the tail on the hairpins.' },
  { id: 'dam-timber', title: 'Timber for Koyna Dam', from: { region: 'taiga', type: 'sawmill' }, to: { station: 'glen' }, cargo: 'timber', count: 16, km: 2.4,
    desc: 'Sixteen beams for the dam\'s new walkway, down out of the taiga.' },
  { id: 'pass-timber', title: 'Timber for the Pass Hut', from: { region: 'taiga', type: 'sawmill' }, to: { station: 'pass' }, cargo: 'timber', count: 10, km: 7.7,
    desc: 'Beams to shore up the hut on the pass before the snow gets deeper. A long climb.' },
  // the high pass's
  { id: 'gompa-gas', title: 'Gas for the gompa', from: { station: 'norbu' }, to: { region: 'norbu', type: 'gompa' }, cargo: 'gas', count: 8, km: 2.4,
    desc: 'Eight cylinders for the monastery\'s kitchen. It is on its rock because nobody could get up to it.' },
  { id: 'chorten-cement', title: 'Cement for Norbu La', from: { station: 'norbu' }, to: { region: 'norbu', type: 'chorten', name: 'Norbu La' }, cargo: 'cement', count: 8, km: 3.6,
    desc: 'Eight bags up the Loops to mend the chorten at the top of the pass. Half the air, and four hundred kilos on the back.' },
  { id: 'herders-tea', title: 'Tea for the herders', from: { station: 'norbu' }, to: { region: 'norbu', type: 'tent' }, cargo: 'tea', count: 5, km: 3,
    desc: 'Five sacks up to the high pasture. They will not let you leave without drinking some of it.' },
  // the volcano's
  { id: 'rim-diesel', title: 'Diesel for the Rim', from: { station: 'cinder' }, to: { region: 'cinder', type: 'mast' }, cargo: 'diesel', count: 1, km: 2.3,
    desc: 'One drum up the Spiral for the instruments on the west rim. Do not stop on the ash.' },
  { id: 'northhut-gas', title: 'Gas for the North Hut', from: { station: 'cinder' }, to: { region: 'cinder', type: 'cabin', name: 'the North Hut' }, cargo: 'gas', count: 6, km: 2.9,
    desc: 'Six cylinders round the mountain by the black sands. Keep them away from the lava.' },
  // the tide's
  { id: 'village-gas', title: 'Gas for the village', from: { station: 'slackwater' }, to: { region: 'slackwater', type: 'jetty' }, cargo: 'gas', count: 10, km: 2,
    desc: 'Ten cylinders over the plank bridges to the houses on legs. Look at the tide board first.' },
  { id: 'spitlight-diesel', title: 'Diesel for the Spit Light', from: { station: 'slackwater' }, to: { region: 'slackwater', type: 'lighthouse' }, cargo: 'diesel', count: 2, km: 3.2,
    desc: 'Two drums round the bund and out along the spit. The far end of it is an island twice a day.' },
  { id: 'tigerwatch-beams', title: 'Beams for the Tiger Watch', from: { region: 'slackwater', type: 'jetty' }, to: { region: 'slackwater', type: 'firetower' }, cargo: 'timber', count: 8, km: 1.3,
    desc: 'Eight beams off a boat at the village, for the watchtower\'s ladder. Something has been at the old one.' },
  // the pit's: the heavy ones
  { id: 'shovel-diesel', title: 'Diesel for the big shovel', from: { station: 'goliath' }, to: { region: 'goliath', type: 'shovel' }, cargo: 'diesel', count: 3, km: 4.1,
    desc: 'Three drums, getting on for six hundred kilos, down the haul road to the bottom of the pit. Keep left, keep moving, and give way to everything.' },
  { id: 'crusher-cement', title: 'Cement for the crusher', from: { station: 'goliath' }, to: { region: 'goliath', type: 'crusher' }, cargo: 'cement', count: 12, km: 1.4,
    desc: 'Six hundred kilos in bags for the crusher\'s new footing. It has been shaking the old one to bits.' },
  { id: 'tiphead-diesel', title: 'Diesel for Tip Head', from: { region: 'goliath', type: 'workshop' }, to: { region: 'goliath', type: 'mast' }, cargo: 'diesel', count: 2, km: 3.4,
    desc: 'Two drums from the truck shop up on to the tips. The edge is not where it was yesterday.' },
  // the plains'
  { id: 'manyatta-tea', title: 'Tea for the manyatta', from: { region: 'ngurumo', type: 'cabin', name: "the rangers' post" }, to: { region: 'ngurumo', type: 'boma' }, cargo: 'tea', count: 6, km: 2.1,
    desc: 'Six sacks from the rangers\' post right across the plain to the houses in the thorn ring. Shut the gate after you: the lions know what a gate is.' },
  { id: 'eastpump-beams', title: 'Beams for East Pump', from: { station: 'ngurumo' }, to: { region: 'ngurumo', type: 'windpump', name: 'East Pump' }, cargo: 'timber', count: 8, km: 1.6,
    desc: 'Eight beams across the plain and the river to mend the trough. Elephants, again.' },
  { id: 'escarpment-diesel', title: 'Diesel for the Escarpment', from: { station: 'ngurumo' }, to: { region: 'ngurumo', type: 'mast' }, cargo: 'diesel', count: 1, km: 2.7,
    desc: 'One drum by the baobabs and up the wall to the mast.' },
  // the granite valley's
  { id: 'climbers-gas', title: 'Gas for the climbers\' hut', from: { station: 'inchworm' }, to: { region: 'inchworm', type: 'cabin', name: "the climbers' hut" }, cargo: 'gas', count: 6, km: 1.5,
    desc: 'Six cylinders up the valley road. The easiest money in Inchworm.' },
  { id: 'dome-diesel', title: 'Diesel for the Dome mast', from: { station: 'inchworm' }, to: { region: 'inchworm', type: 'mast' }, cargo: 'diesel', count: 1, km: 2.2,
    desc: 'One drum up the valley, then over bare slickrock and up the back of the Dome. It grips better than it looks; the drum does not.' },
  // the highways'
  { id: 'light-diesel', title: 'Diesel for Meridian Light', from: { station: 'meridian' }, to: { region: 'meridian', type: 'lighthouse' }, cargo: 'diesel', count: 2, km: 2.4,
    desc: 'Two drums out along the Cape Road to the lighthouse. It turns by itself these days, but it still drinks.' },
  { id: 'observatory-gas', title: 'Gas for the Observatory', from: { station: 'meridian' }, to: { region: 'meridian', type: 'observatory' }, cargo: 'gas', count: 6, km: 8,
    desc: 'Six cylinders over the bridge and up Summit Pass to the people who sleep all day. Mind the hairpins.' },
  { id: 'diner-tea', title: 'Tea for the Long Straight', from: { station: 'meridian' }, to: { region: 'meridian', type: 'diner', name: 'the Long Straight Diner' }, cargo: 'tea', count: 8, km: 6,
    desc: 'Eight sacks across the whole of the valley to the diner on the Flats. They are down to coffee.' },
];

/** The jobs there are in a world (its id). */
export const jobsIn = (worldId) => JOBS.filter((j) => worldOf(j.from.station || j.from.region) === worldId);

/** Stations that stand up a bank from their road, with no way up it for a truck: they load and unload down on the road, this far from them (m). */
const KERB = { pass: [-60, -2], glen: [61, 0] };

/** A job's place, in the world: { x, z, name, r (how close to stop), region }. */
export function placeOf(p) {
  const R = regionById(p.station || p.region);
  if (!R) return null;
  if (p.station) {
    const s = R.map.station, k = KERB[R.id] || [0, 0];
    return s ? { x: s.x + R.at[0] + k[0], z: s.z + R.at[1] + k[1], name: s.name, r: RADIUS.station, region: R.id } : null;
  }
  const L = (R.map.landmarks || []).find((q) => q.type === p.type && (!p.name || q.name === p.name));
  return L ? { x: L.x + R.at[0], z: L.z + R.at[1], name: L.name || LANDMARK_NAME[p.type] || `${R.map.name} ${p.type}`, r: RADIUS[p.type] || 35, region: R.id } : null;
}

/** A job's load: { m (kg), kind, count, cargo }. */
export function loadOf(job) {
  const c = CARGO[job.cargo];
  return { m: Math.round(c.each * job.count), kind: job.cargo, count: job.count, cargo: c };
}

/** What a job pays, done with its load whole. */
export function payOf(job) {
  const m = loadOf(job).m;
  return Math.round((150 + 120 * job.km + 0.25 * m * job.km) / 10) * 10;
}

/** A friend's load from their state ("cement:8", net/NetClient.js): { m, kind, count } for truckSpec, or null. */
export function cargoOf(load) {
  const [kind, n] = typeof load === 'string' ? load.split(':') : [], c = Object.hasOwn(CARGO, kind) ? CARGO[kind] : null, count = Number(n);
  return c && Number.isInteger(count) && count >= 1 && count <= 30 ? { m: Math.round(c.each * count), kind, count } : null;
}

/** "8 bags of cement (400 kg)". */
export function loadText(job) {
  const L = loadOf(job), c = L.cargo;
  return `${L.count} ${L.count === 1 ? c.unit : c.units} of ${c.name} (${L.m} kg)`;
}
