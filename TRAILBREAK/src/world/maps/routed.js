// The regions whose roads tools/routeroads.mjs routes: each { id, half, ground (its heights, in its own frame),
// routes (name -> { via, grade, kind }), load (what the ground needs fetched first), avoid (extra cost a metre: water,
// cliffs, the map's open edges), step (m between the grid's points) }.
import { COAST } from './coast.js';
import { KORLAI, KORLAI_ROUTES, korlaiGround, BORLI, BORLI_ROUTES, borliGround, TABLELAND, TABLE_ROUTES, tableGround, WINDFARM, WIND_ROUTES, windGround } from './north.js';
import { GLEN, GLEN_ROUTES, glenGround, FOREST, FOREST_ROUTES, forestGround, QUARRY, QUARRY_RAMP } from './east.js';
import { DECCAN, DECCAN_ROUTES, deccanGround } from './deccan.js';
import { TAIGA, TAIGA_ROUTES, taigaGround, TAIGA_RIVER_PTS, TAIGA_FORDS } from './taiga.js';
import { CANYON_HALF, CANYON_ROUTES, canyonGround, CANYON_RIVER_PTS, CANYON_FORDS, CANYON_SHALLOWS, POOLS } from './canyon.js';
import { GHAT_SPURS, PASS_SPURS, ghatGround, passGround, ASHWOOD_ROUTES, KERALA_ROUTES, ashwoodGround, keralaGround } from './world.js';
import { lineD } from './country.js';
import { MUDWATER_ROUTES, mudwaterGround, MUDWATER_RIVER, MUDWATER_FORDS, LAKE } from './mudwater.js';
import { TIMBERFALL_ROUTES, timberfallGround, CREEK, CREEK_FORDS } from './timberfall.js';
import { HIGHFELL_ROUTES, highfellGround } from './highfell.js';
import { REDLEDGES_ROUTES, redledgesGround } from './redledges.js';
import { MAW_ROUTES, mawGround, MAW_RIVER, MAW_FORDS } from './maw.js';
import { REDBACK_ROUTES, redbackGround, REDBACK_RIVER, REDBACK_FORDS } from './redback.js';
import { TAILINGS_ROUTES, tailingsGround } from './tailings.js';
import { GLASS_ROUTES, glassGround } from './glasslake.js';
import { WHITEHORN_ROUTES, whitehornGround } from './whitehorn.js';
import { SANDSEA_ROUTES, sandseaGround } from './sandsea.js';
import { KETTLE_ROUTES, kettleGround } from './kettle.js';
import { NORBU_ROUTES, NORBU_RIVER, NORBU_FORDS, norbuGround } from './norbu.js';
import { CINDER_ROUTES, cinderGround, LAVA, ROOF } from './cinder.js';
import { SLACK_ROUTES, slackGround } from './slackwater.js';
import { INCHWORM_ROUTES, inchwormGround } from './inchworm.js';
import { NGURUMO_ROUTES, ngurumoGround } from './ngurumo.js';
import { GOLIATH_ROUTES, goliathGround } from './goliath.js';
import { KAADU_ROUTES, KAADU_RIVER, KAADU_FORDS, kaaduGround } from './kaadu.js';

// (a road keeps a few tens of metres in from an open edge of the world)
const edge = (half, sides) => (x, z) => {
  let c = 0;
  if (sides.includes('north')) c += Math.max(0, 40 - (z + half)) * 2;
  if (sides.includes('south')) c += Math.max(0, 40 - (half - z)) * 2;
  if (sides.includes('west')) c += Math.max(0, 40 - (x + half)) * 2;
  if (sides.includes('east')) c += Math.max(0, 40 - (half - x)) * 2;
  return c;
};
const northEdge = edge(910, ['north']);
/** In a lake (its shape as the generator makes it, world/WorldGen.js), with a margin round it: an extra cost. */
const lakeCost = (L, margin = 1.2) => {
  const c = Math.cos(L.rot || 0), s = Math.sin(L.rot || 0), k = L.stretch || 1;
  return (x, z) => { const dx = x - L.x, dz = z - L.z, u = (dx * c + dz * s) / k, v = -dx * s + dz * c; return Math.hypot(u, v) < L.r * margin ? 60 : 0; };
};
const borliLake = lakeCost(BORLI.lake), glenLake = lakeCost(GLEN.lake, 1.08), shivsagar = lakeCost(DECCAN.lake, 1.15);
const deccanRiver = DECCAN.riverWith(0).points;
// (the Bearwood crossed only at its fords)
const taigaRiver = (x, z) => (lineD(TAIGA_RIVER_PTS, x, z) < 22 && !TAIGA_FORDS.some(([fx, fz]) => Math.hypot(x - fx, z - fz) < 30) ? 40 : 0);
// (the canyon's river crossed only at its ford and in the shallows at the bend; its pools kept to their shores)
const canyonWater = (x, z) => ((lineD(CANYON_RIVER_PTS, x, z) < 24 && !CANYON_FORDS.some(([fx, fz]) => Math.hypot(x - fx, z - fz) < 30)
  && Math.hypot(x - CANYON_SHALLOWS.x, z - CANYON_SHALLOWS.z) > CANYON_SHALLOWS.r * 0.8) || POOLS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r * 0.85) ? 40 : 0);
// (into the quarry only down its ramp)
const quarry = (x, z) => (Math.hypot(x - QUARRY.x, z - QUARRY.z) < QUARRY.r + 30 && lineD(QUARRY_RAMP, x, z) > 5 ? 40 : 0);
// (the Deccan's own routes but its town's streets, which are laid straight)
const deccanRoutes = Object.fromEntries(Object.entries(DECCAN_ROUTES).filter(([, r]) => !r.points));

// (the Wilds' rivers crossed only at their fords, but by a track that is laid up one, its waypoints along it)
const ford = (pts, fords, w, runs = []) => (x, z) => (lineD(pts, x, z) < w && !fords.some(([fx, fz]) => Math.hypot(x - fx, z - fz) < 26) && !runs.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r) ? 25 : 0);
const wildLake = lakeCost(LAKE, 1.35), mudRiver = ford(MUDWATER_RIVER, MUDWATER_FORDS, 20, [[190, -315, 150], [0, -190, 90]]), creek = ford(CREEK, CREEK_FORDS, 13, [[-110, 310, 170], [-110, 470, 140]]);
const kaaduRiver = ford(KAADU_RIVER, KAADU_FORDS, 18), mawRiver = ford(MAW_RIVER, MAW_FORDS, 20), redRiver = ford(REDBACK_RIVER, REDBACK_FORDS, 16);
const norbuRiver = (x, z) => (lineD(NORBU_RIVER, x, z) < 14 && !NORBU_FORDS.some(([fx, fz]) => Math.hypot(x - fx, z - fz) < 12) ? 40 : 0);
const lavaCost = (x, z) => (lineD(LAVA.channels[0].points, x, z) < 26 && Math.hypot(x - ROOF[0], z - ROOF[1]) > 24 ? 60 : 0);
const laid = (routes) => Object.fromEntries(Object.entries(routes).filter(([, r]) => !r.points));

export const ROUTED = [
  { id: 'mudwater', half: 1024, ground: mudwaterGround, routes: laid(MUDWATER_ROUTES), avoid: (x, z) => mudRiver(x, z) + wildLake(x, z) },
  { id: 'timberfall', half: 1024, ground: timberfallGround, routes: laid(TIMBERFALL_ROUTES), avoid: creek },
  { id: 'highfell', half: 1024, ground: highfellGround, routes: laid(HIGHFELL_ROUTES) },
  { id: 'redledges', half: 1024, ground: redledgesGround, routes: laid(REDLEDGES_ROUTES) },
  { id: 'maw', half: 1024, ground: mawGround, routes: laid(MAW_ROUTES), avoid: mawRiver },
  { id: 'redback', half: 1024, ground: redbackGround, routes: laid(REDBACK_ROUTES), avoid: redRiver },
  { id: 'tailings', half: 1024, ground: tailingsGround, routes: laid(TAILINGS_ROUTES) },
  { id: 'glasslake', half: 1024, ground: glassGround, routes: laid(GLASS_ROUTES) },
  { id: 'whitehorn', half: 1024, ground: whitehornGround, routes: laid(WHITEHORN_ROUTES) },
  { id: 'sandsea', half: 1024, ground: sandseaGround, routes: laid(SANDSEA_ROUTES) },
  { id: 'kettle', half: 1024, ground: kettleGround, routes: laid(KETTLE_ROUTES) },
  { id: 'kaadu', half: 1024, ground: kaaduGround, routes: laid(KAADU_ROUTES), avoid: kaaduRiver },
  { id: 'norbu', half: 1024, step: 6, ground: norbuGround, routes: laid(NORBU_ROUTES), avoid: norbuRiver },
  { id: 'cinder', half: 1024, ground: cinderGround, routes: laid(CINDER_ROUTES), avoid: lavaCost },
  { id: 'slackwater', half: 1024, ground: slackGround, routes: laid(SLACK_ROUTES) },
  { id: 'inchworm', half: 1024, ground: inchwormGround, routes: laid(INCHWORM_ROUTES) },
  { id: 'ngurumo', half: 1024, ground: ngurumoGround, routes: laid(NGURUMO_ROUTES) },
  { id: 'goliath', half: 1024, ground: goliathGround, routes: laid(GOLIATH_ROUTES) },
  { id: 'korlai', half: KORLAI.half, ground: korlaiGround, routes: KORLAI_ROUTES, load: () => COAST.load(), avoid: (x, z, h) => (h < 0.8 ? 40 : 0) + northEdge(x, z) },
  { id: 'borli', half: BORLI.half, ground: borliGround, routes: BORLI_ROUTES, load: () => COAST.load(), avoid: (x, z) => borliLake(x, z) + northEdge(x, z) },
  { id: 'tableland', half: TABLELAND.half, ground: tableGround, routes: TABLE_ROUTES, load: () => COAST.load(), avoid: northEdge },
  { id: 'windfarm', half: WINDFARM.half, ground: windGround, routes: WIND_ROUTES, load: () => COAST.load(), avoid: northEdge },
  { id: 'forest', half: FOREST.half, ground: forestGround, routes: FOREST_ROUTES, load: () => COAST.load(), avoid: quarry },
  // (the glen's north edge open but where the head track goes over into the taiga)
  { id: 'glen', half: GLEN.half, ground: glenGround, routes: GLEN_ROUTES, load: () => COAST.load(), avoid: (x, z) => glenLake(x, z) + (Math.abs(x - 170) > 60 ? edge(1024, ['north'])(x, z) : 0) },
  // (the taiga's west edge open but where the track goes on into the canyon)
  { id: 'taiga', half: TAIGA.half, ground: taigaGround, routes: TAIGA_ROUTES, load: () => COAST.load(),
    avoid: (x, z) => taigaRiver(x, z) + edge(1024, ['north', 'east'])(x, z) + (Math.abs(z - 336) > 60 ? edge(1024, ['west'])(x, z) : 0) },
  { id: 'canyon', half: CANYON_HALF, ground: canyonGround, routes: CANYON_ROUTES, load: () => COAST.load(), avoid: (x, z) => canyonWater(x, z) + edge(1024, ['north', 'west'])(x, z) },
  { id: 'deccan', half: DECCAN.half, step: 8, ground: deccanGround, routes: deccanRoutes, load: () => COAST.load(),
    avoid: (x, z) => shivsagar(x, z) + (lineD(deccanRiver, x, z) < 40 ? 25 : 0) + edge(2048, ['east', 'south'])(x, z) },
  { id: 'ghat', half: 1024, ground: ghatGround, routes: GHAT_SPURS, load: () => COAST.load() },
  // (Ashwood's and Kerala's own trails are laid by hand; these through the country between them)
  { id: 'ashwood', half: 1024, ground: ashwoodGround, routes: ASHWOOD_ROUTES },
  { id: 'kerala', half: 1024, ground: keralaGround, routes: KERALA_ROUTES },
  { id: 'pass', half: 1024, ground: passGround, routes: PASS_SPURS },
];
