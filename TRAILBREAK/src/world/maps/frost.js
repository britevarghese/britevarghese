// Frostline: the frozen north, two maps joined. Glass Lake in the south, a lake frozen from shore to shore with the
// forest round it; Whitehorn over it, a mountain with a glacier down its side.
//
//        Whitehorn
//        ----------
//        Glass Lake
import { GLASSLAKE, GLASS_AT } from './glasslake.js';
import { WHITEHORN, WHITEHORN_AT } from './whitehorn.js';

export const FROST_REGIONS = [
  { id: 'glasslake', map: GLASSLAKE, at: GLASS_AT },
  { id: 'whitehorn', map: WHITEHORN, at: WHITEHORN_AT, seams: { south: 'glasslake' } },
];

/** Frostline, as the lobby and the rooms know it. */
export const FROST = {
  id: 'frost', name: 'Frostline', short: 'Frostline', level: 'Hard', storm: 'snow', cold: true, lends: 'studs',
  blurb: 'Ice and deep snow. Glass Lake, frozen from shore to shore, with an ice road and a ring to race on; and Whitehorn over it: a pass between walls of snow, a glacier, and slopes of powder nobody has touched.',
  note: 'Ice grips a tenth of what tarmac does: the camp lends road cars studded tyres, and the Garage fits winter ones, studs or chains to any. Keep to the tracks, or let the tyres right down (P) before you leave them: at road pressure a truck sinks in deep snow, let down it floats.',
  tagline: 'Forty centimetres of ice, a metre of snow, and no brakes to speak of.',
  start: 'glasslake', dealer: GLASSLAKE.dealer, atmosphere: GLASSLAKE.atmosphere,
  races: [
    { id: 'laketosummit', kind: 'rally', name: 'Lake to Summit', desc: 'Across the ice from the landing, up through the forest and over Frostbite, and between the walls of the pass to Whitehorn Hut.',
      via: [[-640, 70], [-130, -20], [600, -10], [600, -120], [470, -840], [260, -1024], [330, -1458], [186, -1864]], cps: 14, r: 12, par: { gold: 480, silver: 590, bronze: 760 }, prize: 5 },
  ],
};
