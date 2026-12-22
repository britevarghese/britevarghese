// The Wilds: the game's off-road world, four maps joined into one four kilometres a side, with not a metre of tarmac
// in it. Laid out by what the off-road games, on phones and off them, and real trail systems have in common (README,
// "The Wilds"): a different ground on each map, so each asks for a different way of driving; a choice of ways to get
// anywhere, the short wet one or the long dry one; an obstacle every few dozen metres; high places to see the next
// piece of country from; fords whose depth can be read before the truck is in them; and loops, so nobody drives back
// the way they came.
//
//        High Fell | Red Ledges
//        ----------+-----------
//        Mudwater  | Timberfall
//
// Mudwater is built first; the others are laid onto its edges and each other's (world/maps/seams.js), their tracks
// running on over them. Each map's file has its ground, its tracks and its places.
import { MUDWATER, MUDWATER_AT } from './mudwater.js';
import { TIMBERFALL, TIMBERFALL_AT } from './timberfall.js';
import { HIGHFELL, HIGHFELL_AT } from './highfell.js';
import { REDLEDGES, REDLEDGES_AT } from './redledges.js';

export const WILD_REGIONS = [
  { id: 'mudwater', map: MUDWATER, at: MUDWATER_AT },
  { id: 'timberfall', map: TIMBERFALL, at: TIMBERFALL_AT, seams: { west: 'mudwater' } },
  { id: 'highfell', map: HIGHFELL, at: HIGHFELL_AT, seams: { south: 'mudwater' } },
  { id: 'redledges', map: REDLEDGES, at: REDLEDGES_AT, seams: { west: 'highfell', south: 'timberfall' } },
];

/** The Wilds, as the lobby and the rooms know it. */
export const WILDS = {
  id: 'wilds', name: 'The Wilds', short: 'Wilds',
  blurb: 'All off-road, no tarmac anywhere: the bogs and drowned forest of Mudwater, Timberfall\'s logging hills, the slickrock and dunes of Red Ledges, and High Fell in the snow.',
  tagline: 'Old trucks, real physics, good friends. Pick a line and hope it holds.',
  start: 'mudwater', dealer: MUDWATER.dealer, atmosphere: MUDWATER.atmosphere,
  races: [
    { id: 'fourcamps', kind: 'rally', name: 'Four Camps', desc: 'The great circle: Mudwater Camp to Timberfall, over the red rock and across High Fell, and back down through the bogs to where you began.',
      via: [[295, 550], [1024, 150], [1618, 154], [2298, -1024], [2228, -1372], [1024, -2148], [-90, -1544], [-150, -1024], [130, 470]], cps: 16, r: 12, par: { gold: 1500, silver: 1850, bronze: 2350 }, prize: 5 },
  ],
};
