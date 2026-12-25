// What each race, delivery and King of the Hill of the off-road worlds asks of a truck, and what yours is short of. Measured, not
// guessed: a stock Thar was driven round every one on fresh ground by a test driver who goes about it as a player does (slows for a
// ledge, backs off and has another go), first as it comes, then on tyres let down, then in the ready-made builds one after another,
// until one got round at two speeds of three without its winch or a roll; where none did, with the winch. A race's has to win it a
// medal too: a Thar gets up the Korongo's sand on road pressures, in twice the bronze time (README, "What a race needs"). The
// Modes & races cards say how your truck stands, and can fit what is missing for the race or the job.
import { truckBase } from '../physics/trucks.js';
import { DIFF_RANK, TREADS, TYRE_SIZES, decodeBuild, encodeBuild, normalizeBuild, presetBuild } from '../physics/Upgrades.js';

/**
 * need: 'any' (a stock 4x4), 'soft' (the same, on its tyres let down), 'overland' (a size up, a lift, a rear locker), 'crawler'
 * (35s, both lockers, a low box), 'dune' (the same on sand tyres, and a run at it) or 'mudder' (37" mud tyres, both lockers, power); psi: what its tyres are let down to;
 * winch: even so, places to winch through; warn: anything else to be told.
 */
const N = (need, ...ids) => ids.map((id) => [id, need]);
export const NEEDS = new Map([
  // the races: what wins at least a bronze
  ...N({ need: 'any' }, 'iceroad', 'icering', 'glacierrun', 'laketosummit', 'whitehornpass', 'wadirun', 'archtrail', 'theloops', 'frozenlake', 'highpass', 'spiral', 'steamvalley',
    'rift', 'clinkers', 'haulroad', 'theshift', 'simba', 'cotton', 'saltrun', 'green', 'blue', 'red', 'black', 'alllines', 'mudwaterrun', 'drownedroad', 'creekbed', 'summitpush', 'themile', 'pandrag'),
  ...N({ need: 'soft', psi: 14 }, 'unbroken', 'korongo', 'beatthetide', 'boatmans', 'spitroad', 'tigertrack', 'lowwater', 'powderbowl', 'crestline', 'bowls', 'saltandsand', 'oldramp', 'rimrun',
    'tiphead', 'bigfive', 'wallow', 'swallowloop', 'timberhaul', 'peathags', 'shelfroad', 'finride', 'narrows', 'floodedcut', 'fourcamps', 'easthills', 'escarpment', 'balcony', 'nala', 'skidderhill', 'ringoffire'),
  ...N({ need: 'overland', psi: 14 }, 'thincrust', 'dunerun'),
  ...N({ need: 'crawler', psi: 10 }, 'timberdrag', 'highwall', 'hungrymile'),
  ...N({ need: 'crawler', psi: 10, warn: 'Even so, take it at a walking pace: it rolls trucks' }, 'inchworm'),
  ...N({ need: 'dune', psi: 8 }, 'anvil', 'kingofhill-sandsea'),
  ...N({ need: 'mudder', psi: 9 }, 'drownroad', 'sevengullies', 'kingofhill-tailings'),
  ...N({ need: 'mudder', psi: 9, winch: true }, 'theslurry', 'greasepole', 'monsooncrossing', 'thethroat'),
  // the deliveries, with their loads on
  ...N({ need: 'any' }, 'hut-stoves', 'frostbite-beams', 'kettle-water', 'kettle-mast', 'well-cement', 'gompa-gas', 'chorten-cement', 'herders-tea', 'northhut-gas', 'shovel-diesel', 'crusher-cement', 'manyatta-tea', 'eastpump-beams',
    'climbers-gas', 'dome-diesel', 'hut-gas', 'knoll-diesel', 'baldy-beams', 'shelf-diesel', 'summit-diesel'),
  ...N({ need: 'soft', psi: 14 }, 'frostbite-diesel', 'rim-diesel', 'village-gas', 'spitlight-diesel', 'tigerwatch-beams', 'tiphead-diesel', 'escarpment-diesel', 'tower-diesel', 'rock-beams', 'camp-beams', 'ledges-cement'),
  ...N({ need: 'mudder', psi: 9, winch: true }, 'maw-gas', 'pit-diesel', 'breaker-beams', 'drag-diesel'),
  // the hills
  ...N({ need: 'any' }, ...['glasslake', 'whitehorn', 'kettle', 'norbu', 'goliath', 'slackwater', 'kaadu', 'inchworm', 'maw', 'mudwater', 'timberfall', 'highfell', 'redledges'].map((m) => `kingofhill-${m}`)),
  ...N({ need: 'soft', psi: 14 }, 'kingofhill-ngurumo', 'kingofhill-cinder', 'kingofhill-redback'),
]);
/** Those a truck on road or softer tyres did not get along (or not in time) in high range, and did in low; the big builds are for ground that is always so. low: true in NEEDS. */
const LOW = new Set([
  'alllines', 'baldy-beams', 'black', 'blue', 'bowls', 'chorten-cement', 'creekbed', 'dome-diesel', 'eastpump-beams', 'escarpment', 'escarpment-diesel', 'floodedcut',
  'frostbite-beams', 'glacierrun', 'gompa-gas', 'highpass', 'hut-gas', 'hut-stoves', 'icering', 'iceroad', 'kingofhill-glasslake', 'kingofhill-kettle', 'kingofhill-ngurumo', 'kingofhill-norbu',
  'laketosummit', 'ledges-cement', 'nala', 'northhut-gas', 'powderbowl', 'red', 'rim-diesel', 'shelf-diesel', 'shelfroad', 'spitlight-diesel', 'theloops', 'tower-diesel',
]);
for (const [id, n] of NEEDS) NEEDS.set(id, { ...n, low: LOW.has(id) || ['crawler', 'dune', 'mudder'].includes(n.need) });

const LOOSE = new Set(['A/T', 'M/T', 'MUD', 'winter', 'studs', 'chains', 'sand']), MUDDY = new Set(['M/T', 'MUD', 'chains']);
const WINTRY = new Set(['winter', 'studs', 'chains']), T = (short) => TREADS.findIndex((t) => t.short === short);

/** A build with what a need asks put on it where it has less: nothing it has is taken off. */
export function fitted(base, build, need) {
  const b = normalizeBuild(base, build), tread = TREADS[b.tread].short, out = { ...b };
  if (!LOOSE.has(tread)) out.tread = T('A/T');
  if (need === 'any' || need === 'soft') return normalizeBuild(base, out);
  const p = presetBuild(base, need === 'dune' ? 'crawler' : need), up = (k) => { out[k] = Math.max(out[k], p[k]); };
  up('lift'); if (TYRE_SIZES.indexOf(p.tyre) > TYRE_SIZES.indexOf(out.tyre)) out.tyre = p.tyre;
  if (DIFF_RANK[p.diffs] > DIFF_RANK[out.diffs]) out.diffs = p.diffs;
  if (need === 'overland') { up('gears'); up('intake'); } else {
    up('gears'); up('engine'); up('intake'); if (need === 'crawler') up('tcase');
    if (need === 'dune') out.tread = T('sand'); else if (!MUDDY.has(tread) && !WINTRY.has(tread)) out.tread = T(need === 'mudder' ? 'MUD' : 'M/T');
    out.wheels = Math.max(out.wheels === 3 ? 0 : out.wheels, 2);   // (beadlocks: tyres this soft roll off a plain rim)
    up('winch');
  }
  return normalizeBuild(base, out);
}

/** What a fitted build has that the one before it hadn't, in a few words: '35" tyres, mud-terrains, lockers front and rear'. */
function added(a, b) {
  const out = [];
  if (b.tyre !== a.tyre || b.tread !== a.tread) out.push(`${b.tyre}" ${{ 'A/T': 'all-terrains', 'M/T': 'mud-terrains', MUD: 'mud tyres', sand: 'sand tyres' }[TREADS[b.tread].short] || 'tyres'}`);
  if (b.diffs !== a.diffs) out.push(b.diffs === 3 ? 'lockers front and rear' : 'a rear locker');
  if (b.lift !== a.lift) out.push('a lift');
  if (b.tcase !== a.tcase || b.gears !== a.gears) out.push('lower gears');
  if (b.intake !== a.intake) out.push('a snorkel');
  return out.slice(0, 4).join(', ');
}

/**
 * How a truck stands for a race, or for a delivery (job: its tyres go down as the load goes on): null (nobody has measured it), or { state, say, psi, code }.
 *   ready   as it is (say may ask for the winch)
 *   air     it wants its tyres let down to psi: done at the line
 *   fit     it is short of something: code is its build with that on
 *   road    a road car on a race for trucks
 * and low, lock: whether it was measured in low range, and with its lockers in (put in for you: EventPlay.js gearFor).
 */
export function raceReady(e, truckId, code = '', job = false) {
  const n = NEEDS.get(e.id); if (!n) return null;
  const base = truckBase(truckId), own = decodeBuild(base, code || ''), more = n.winch ? 'Even so, expect to winch (F, then hold E). ' : n.warn ? `${n.warn}. ` : '';
  if (base.road) return { state: 'road', say: 'Made for trucks: a road car is too low for it. Take a 4x4', psi: null, code: null };
  const kit = fitted(base, own, n.need), min = kit.wheels === 2 ? 6 : 14, psi = n.psi ? Math.max(min, n.psi) : null;
  const set = { low: !!n.low, lock: n.need !== 'any' && n.need !== 'soft' };
  if (encodeBuild(kit) !== encodeBuild(own)) return { ...set, state: 'fit', say: `Wants ${added(own, kit) || 'more truck'}. ${more}`.trim(), psi, code: encodeBuild(kit) };
  if (more) return { ...set, state: 'ready', say: `Ready. ${more}`.trim(), psi, code: null };
  return psi ? { ...set, state: 'air', say: `Ready, on tyres at ${psi} psi: they are let down for you ${job ? 'as you load' : 'at the line'}`, psi, code: null } : { ...set, state: 'ready', say: 'Ready as it is', psi, code: null };
}
