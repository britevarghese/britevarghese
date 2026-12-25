// What each race asks of a truck, and what yours is short of. Measured, not guessed: a stock Thar was driven round every race by
// the test driver, first as it comes, then on tyres let down, then in the ready-made builds one after another, until one got
// round (README, "What a race needs"). Five of Ultra Pro's none did (`winch`): the driver does not winch, and they take it. The Modes & races cards say how your truck stands, and can fit what is missing for the race.
import { truckBase } from '../physics/trucks.js';
import { DIFF_RANK, TREADS, TYRE_SIZES, decodeBuild, encodeBuild, normalizeBuild, presetBuild } from '../physics/Upgrades.js';

/**
 * need: 'any' (a stock 4x4), 'soft' (the same, on its tyres let down), 'overland' (a size up, a lift, a rear locker), 'crawler'
 * (35s, both lockers, a low box), 'dune' (the same on sand tyres, and a run at it) or 'mudder' (37" mud tyres, both lockers, power); psi: what its tyres are let down to;
 * winch: even so, places to winch through.
 */
const N = (need, ...ids) => ids.map((id) => [id, need]);
export const NEEDS = new Map([
  ...N({ need: 'any' }, 'iceroad', 'icering', 'crestline', 'wadirun', 'archtrail', 'saltandsand', 'theloops', 'balcony', 'nala', 'frozenlake', 'spiral', 'clinkers', 'rift', 'steamvalley', 'beatthetide', 'boatmans', 'spitroad', 'tigertrack',
    'haulroad', 'oldramp', 'tiphead', 'rimrun', 'korongo', 'simba', 'cotton', 'saltrun', 'easthills', 'green', 'red', 'mudwaterrun', 'swallowloop', 'creekbed', 'finride', 'drownedroad', 'timberhaul', 'skidderhill', 'narrows'),
  ...N({ need: 'soft', psi: 14 }, 'unbroken', 'whitehornpass', 'glacierrun', 'powderbowl', 'thincrust', 'peathags', 'summitpush', 'shelfroad', 'lowwater', 'wallow', 'ringoffire', 'theshift', 'bigfive', 'alllines', 'fourcamps', 'laketosummit', 'highpass', 'highwall', 'floodedcut'),
  ...N({ need: 'overland', psi: 14 }, 'bowls', 'dunerun'),
  ...N({ need: 'crawler', psi: 10 }, 'blue', 'black', 'inchworm', 'escarpment', 'drownroad', 'sevengullies'),
  ...N({ need: 'dune', psi: 8 }, 'anvil'),
  ...N({ need: 'mudder', psi: 9 }, 'timberdrag'),
  ...N({ need: 'mudder', psi: 9, winch: true }, 'thethroat', 'hungrymile', 'greasepole', 'theslurry', 'monsooncrossing'),
]);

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
 */
export function raceReady(e, truckId, code = '', job = false) {
  const n = NEEDS.get(e.id); if (!n) return null;
  const base = truckBase(truckId), own = decodeBuild(base, code || ''), winch = n.winch ? 'Even so, expect to winch (F, then hold E). ' : '';
  if (base.road) return { state: 'road', say: 'Made for trucks: a road car is too low for it. Take a 4x4', psi: null, code: null };
  const kit = fitted(base, own, n.need), min = kit.wheels === 2 ? 6 : 14, psi = n.psi ? Math.max(min, n.psi) : null;
  if (encodeBuild(kit) !== encodeBuild(own)) return { state: 'fit', say: `Wants ${added(own, kit) || 'more truck'}. ${winch}`.trim(), psi, code: encodeBuild(kit) };
  if (winch) return { state: 'ready', say: `Ready. ${winch}`.trim(), psi, code: null };
  return psi ? { state: 'air', say: `Ready, on tyres at ${psi} psi: they are let down for you ${job ? 'as you load' : 'at the line'}`, psi, code: null } : { state: 'ready', say: 'Ready as it is', psi, code: null };
}
