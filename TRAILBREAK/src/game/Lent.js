// The tyres a world lends a car that comes without. On Frostline's snow and ice a road tyre has a third of what a winter one
// has, and an all-terrain half: a sports car stood in the yard and spun, a Thar slid off the first bend of the ice into snow
// to its doors. So the camp there puts studded winter tyres on any car that arrives without winter ones, for as long as it is
// in that world: the car's own build is left as it was, and whatever its driver fits in the garage there stays on.
import { WORLD_DEFS } from '../world/maps/world.js';
import { truckBase } from '../physics/trucks.js';
import { TREADS, decodeBuild, encodeBuild } from '../physics/Upgrades.js';

const WINTER = new Set(['winter', 'studs', 'chains']);

/** The build a car drives with in a world: its own (a code, or '' for stock), or with the tyres it is lent there (`lends`: a tread's short name). */
/** What of a build is a car's own, driven in a world that lends it tyres: with its own tread back where it still has the lent one on. */
export function ownBuild(worldId, truckId, code, own = '') {
  const lent = lentBuild(worldId, truckId, own); if (lent === (own || '')) return code;
  const base = truckBase(truckId), b = decodeBuild(base, code), was = decodeBuild(base, own || '');
  return b.tread === decodeBuild(base, lent).tread ? encodeBuild({ ...b, tread: was.tread }) : code;
}

export function lentBuild(worldId, truckId, code = '') {
  const tread = TREADS.findIndex((t) => t.short === WORLD_DEFS[worldId]?.lends);
  if (tread < 0) return code;
  const base = truckBase(truckId), b = decodeBuild(base, code || '');
  return WINTER.has(TREADS[b.tread].short) ? code : encodeBuild({ ...b, tread });
}
