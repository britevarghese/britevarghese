// Ultra Pro: Black Monsoon. The game's hardest world: three maps of hill forest in the rains, joined, for trucks built
// for it. Modelled on what the hardest events in the world are held on (jungle, mid-monsoon, clay, ten kilometres of it
// at the pace of a winch) and on what players of the mud games go looking for and seldom find on a phone: a mire that
// a good truck and a good driver only just get across (README, "Ultra Pro").
//
//        Tailings |
//        ---------+---------
//        The Maw  | Redback
//
// The Maw is built first; the others are laid onto its edges (world/maps/seams.js), their tracks running on over them.
import { MAW, MAW_AT } from './maw.js';
import { REDBACK, REDBACK_AT } from './redback.js';
import { TAILINGS, TAILINGS_AT } from './tailings.js';

export const ULTRA_REGIONS = [
  { id: 'maw', map: MAW, at: MAW_AT },
  { id: 'redback', map: REDBACK, at: REDBACK_AT, seams: { west: 'maw' } },
  { id: 'tailings', map: TAILINGS, at: TAILINGS_AT, seams: { south: 'maw' } },
];

/** Ultra Pro, as the lobby and the rooms know it. */
export const ULTRA = {
  id: 'ultra', name: 'Black Monsoon', short: 'Black Monsoon', level: 'Ultra Pro',
  blurb: 'The hardest driving there is here: hill forest in the rains. The Maw, a basin of mud with no bottom; Redback\'s clay gullies and Rope Hill; and the Tailings, a drowned mine.',
  note: 'A stock truck will not get far. In the Garage, start from the Mud bogger, let the tyres down, lock the diffs, and keep the winch ready.',
  tagline: 'Mud with no bottom, clay with no grip, and rain. Bring friends with ropes.',
  // (how wet its ground stays when it is not raining, and how full its ruts: core/Game.js)
  soaked: { wet: 0.7, pond: 0.85 },
  start: 'maw', dealer: MAW.dealer, atmosphere: MAW.atmosphere,
  races: [
    { id: 'monsooncrossing', kind: 'rally', name: 'The Crossing', desc: 'From the pithead down into the Maw, round it by the Drown Road, over the river and through the red hills to the mill at the end of the drag.',
      via: [[-300, -1288], [-380, -1024], [-560, -110], [-110, 285], [545, -40], [1024, 180], [1488, 94], [2698, -500]], cps: 14, r: 12, par: { gold: 1250, silver: 1650, bronze: 2300 }, prize: 8 },
  ],
};
