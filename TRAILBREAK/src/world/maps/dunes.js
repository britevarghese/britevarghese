// Sunhammer: the desert, two maps joined. The Sand Sea in the south; Kettle Flats, a dry salt lake and the broken rock
// round it, in the north.
//
//        Kettle Flats
//        ------------
//        The Sand Sea
import { SANDSEA, SANDSEA_AT } from './sandsea.js';
import { KETTLE, KETTLE_AT } from './kettle.js';

export const DUNES_REGIONS = [
  { id: 'sandsea', map: SANDSEA, at: SANDSEA_AT },
  { id: 'kettle', map: KETTLE, at: KETTLE_AT, seams: { south: 'sandsea' } },
];

/** Sunhammer, as the lobby and the rooms know it. */
export const DUNES = {
  id: 'dunes', name: 'Sunhammer', short: 'Sunhammer', level: 'Hard', storm: 'sand', arid: true,
  blurb: 'Open desert. The Sand Sea: dunes to the skyline and one ninety metres high; and Kettle Flats: a salt lake to go flat out on, a crust with no bottom under it, a walled wadi and a plateau of sharp black stone.',
  note: 'The wind packs a dune hard on its long side and leaves it loose over the crest. Let the tyres down to 12 psi (P), fit sand tyres in the Garage, keep your speed, and take every crest straight.',
  tagline: 'Let the tyres down, keep the speed up, and never stop at the bottom.',
  start: 'sandsea', dealer: SANDSEA.dealer, atmosphere: SANDSEA.atmosphere,
  races: [
    { id: 'saltandsand', kind: 'rally', name: 'Salt and Sand', desc: 'From the Last Well up the corridor, round the salt lake by its west shore, and over The Mile.',
      via: [[-634, 504], [-630, -80], [-600, -620], [-520, -1024], [-324, -1404], [-690, -1808], [-240, -1798], [330, -1718]], cps: 14, r: 13, par: { gold: 330, silver: 410, bronze: 540 }, prize: 4.4 },
  ],
};
