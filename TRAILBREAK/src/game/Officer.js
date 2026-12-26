// An officer in a patrol car (pure: game/Pursuit.js drives the car with what they decide). A person, not a machine that always knows and never
// tires: they know what they have seen, a moment late, and what the others tell them over the radio; between times they go by where you were
// heading. About once a second they make up their mind: to follow, to close up, to box you in with another, to bump you, to hang back because this
// has got dangerous, to look for you, to let it go. How that comes out is theirs: how well they drive, their nerve, their temper, how long they
// stay with a thing. Speed they aren't used to, a near miss, a knock frighten them, and they ease off until it passes; now and then they misjudge a
// bend. What they say over the radio is what they are doing and why.
import { someone, MODELS, modelOf } from './Looks.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** What they say, by what they do; {way}: north and so on, {road}: the road's name, {kmh}, {car}, {me}. */
export const LINES = {
  start: ['{me}, I have a {car} at {kmh} on {road}. Going after it.', '{me}. {kmh} on {road}, {way}bound. Lights on.', 'Did you see that? {me}, in pursuit, {road}.', '{me} to all: {car}, {kmh}, {road}.'],
  join: ['{me}, on my way.', '{me}, I can be there in a minute.', '{me}, coming up behind you.', '{me}. I heard. Moving.'],
  ahead: ['{me}, I am ahead of it. Waiting.', '{me}, it is coming my way.', '{me}, I will pull out in front.'],
  follow: ['{me}, still with it. {way}bound on {road}.', '{me}. I have it in sight.', 'It is doing {kmh}. Staying on it.', '{me}, I will keep my distance.'],
  close: ['{me}, going alongside.', 'Closing up now.', '{me}, I am right behind it.', 'Let me try to wave the driver down.'],
  box: ['{me}, take the other side.', 'Box it in. Easy.', '{me}, I am in front. Slowing us all down.'],
  bump: ['{me}, I am going to give it a nudge.', 'Enough of this. Going in.', '{me}, contact. Hold on.'],
  ease: ['{me}, this is too fast for me. Easing off.', 'There are people on this road. Backing off.', '{me}, I nearly lost it there. Give me a second.', 'I am not dying for a speeding ticket.'],
  search: ['Lost it. Anybody?', '{me}, no sign of it.', 'It was {way}bound. Checking.', '{me}, where did it go?'],
  seen: ['There! {road}, {way}bound.', '{me}, I see it again.', 'Got it. {way}, on {road}.'],
  quit: ['{me}, I am letting it go. We have the plate.', '{me}. My car is done with this. Turning back.', 'It is gone. {me}, back on patrol.'],
  hit: ['{me}, I am hit. I am all right.', 'That car ran into me! {me}, still going.', '{me}, that hurt.'],
  out: ['{me}, I am out of it. Not hurt.', '{me}, the car is finished. I am all right.', '{me}, off the road. Go on without me.'],
  block: ['{me}, the road is shut ahead of it.', 'We are set. Leave the gap open.'],
};
const WAYS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
/** The way (vx, vz) goes, in words (north: -z). */
export const heading = (vx, vz) => WAYS[((Math.round(Math.atan2(vx, vz) / (Math.PI / 4)) % 8) + 8) % 8];

export class Officer {
  /** n: which of them (their own number); rand: the pursuit's. */
  constructor(n, rand = Math.random) {
    const r = (n * 0.61803 + 0.137) % 1, who = someone('meridian', 'police', n % 3 === 2, r); this.n = n; this.called = who.called; this.look = who.look; this.woman = !!MODELS[modelOf(who.look)].woman; this.me = `Unit ${2 + n % 8}`; this.rand = rand;
    // (0 to 1 each: what they can do with a car, how much they dare, how soon they lose patience with you, how long they stay with it)
    const q = (k) => { const x = Math.sin((n + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; this.skill = 0.35 + 0.6 * q(1); this.nerve = q(2); this.temper = q(3); this.patience = q(4);
    this.react = 0.34 + 0.38 * (1 - this.skill) + 0.12 * q(5);                      // s from a thing happening to their doing something about it
    this.want = 'follow'; this.next = 0; this.fear = 0; this.stun = 0; this.past = []; this.known = null; this.sees = false; this.wob = q(6) * 60; this.judge = 1; this.judgeIn = 0; this.side = 0; this.t = 0;
  }

  /** How fast they will go (m/s): on this road, as hard as it is going (L), as they feel. */
  dare(four, L, dull = 0) { return (40 + 15 * this.skill + 11 * this.nerve + 1.6 * L) * (four ? 1 : 0.7) * (1 - 0.34 * this.fear) * (1 - 0.16 * dull); }
  /** How much of the tyres' grip they use in a bend: a good one most of it; and what they make of the next one, now and then too much. */
  get pace() { return (0.56 + 0.26 * this.skill) * this.judge * (1 - 0.18 * this.fear); }

  /** dt s on: E as it is (seen: whether they can see you now); radio: what the others last told of you ({ t, x, z, vx, vz }), or null. */
  watch(dt, seen, E, radio) {
    this.t += dt; this.sees = seen; const P = this.past;
    if (seen) { P.push({ t: this.t, x: E.x, z: E.z, vx: E.vx, vz: E.vz, yaw: E.yaw }); } while (P.length > 1 && P[1].t <= this.t - this.react) P.shift();
    if (P.length && P[0].t <= this.t - this.react) { this.known = P[0]; if (!seen && P.length === 1) P.length = 0; }
    if (!seen && radio && (!this.known || radio.at > (this.heard || -1))) { this.heard = radio.at; this.known = { t: this.t - 0.4, x: radio.x, z: radio.z, vx: radio.vx, vz: radio.vz, yaw: Math.atan2(radio.vx, radio.vz), told: true }; }
  }
  /** Where they take you to be now: where they saw you, and on as you were going, for a moment. */
  guess(out = {}) { const K = this.known; if (!K) return null; const a = Math.min(this.t - K.t, 1.4) * (0.86 + 0.12 * this.skill); out.x = K.x + K.vx * a; out.z = K.z + K.vz * a; out.vx = K.vx; out.vz = K.vz; out.yaw = K.yaw; out.old = this.t - K.t; return out; }

  /**
   * What frightens them: how fast they go against what they are used to, something close at speed, a knock (hit, as Vehicle.impact has it). It
   * passes in some seconds, the sooner the more nerve they have.
   */
  feel(dt, sp, close, hit, used) {
    const f = clamp((sp / used - 0.86) * 1.5, 0, 0.5) + (close && sp > 22 ? 0.35 : 0); this.fear += (f > this.fear ? (f - this.fear) * dt * 0.9 : (f - this.fear) * dt * (0.1 + 0.18 * this.nerve));
    if (hit > 1.6) { this.fear = Math.min(1, this.fear + 0.1 * hit); this.stun = Math.max(this.stun, clamp(0.25 * hit * (1.3 - this.nerve), 0.2, 2.4)); } this.fear = clamp(this.fear, 0, 1); this.stun = Math.max(0, this.stun - dt);
    // (the next bend judged a little wrong, one way or the other: seldom much, and the worse the driver the more often)
    if ((this.judgeIn -= dt) <= 0) { this.judgeIn = 2.5 + 3 * this.rand(); const e = (this.rand() + this.rand() - 1) * (0.2 - 0.12 * this.skill); this.judge = 1 + e; }
  }

  /**
   * Their mind made up, about once a second. s: { L (heat), sp (yours, m/s), d (m to you), four, mates (others by you), traffic (cars near), hurt (0 to 1),
   * seen (by anybody), t (s it has gone on), stop, slow (s you have been getting away from them) }. Returns what is new ('close'...), or null.
   */
  decide(dt, s) {
    if ((this.next -= dt) > 0) return null; this.next = 0.8 + 0.9 * this.rand() + 0.4 * (1 - this.skill);
    const f = this.fear, n = () => (this.rand() + this.rand() - 1) * 0.35, fast = clamp((s.sp - 36) / 26, 0, 1), W = {};
    if (!s.seen) { W.search = 3; W.quit = s.t > 40 && s.L <= 2 ? 0.8 * (1 - this.patience) : -1; } else {
      W.follow = 1 + 0.5 * f + (s.L < 2 ? 0.35 : 0) + n(); W.close = 0.45 + 0.22 * s.L + 0.35 * this.temper - 1.1 * f - 0.5 * fast + (s.d < 60 ? 0.2 : 0) + n();
      W.box = s.mates > 0 && s.L >= 2 ? 0.5 + 0.2 * s.L + 0.3 * this.skill - 1.2 * f - 0.6 * fast + n() : -1; W.bump = s.L >= 3 && s.d < 40 && !s.stop ? 0.12 * s.L + 0.8 * this.temper - 1.5 * f - 0.8 * fast - 0.15 * s.traffic + (this.want === 'bump' ? -0.5 : 0) + n() : -1;
      W.ease = 1.9 * f + 0.12 * s.traffic * fast + 0.2 * (1 - this.nerve) - 0.1 * s.L + n(); W.quit = Math.max(1.6 * s.hurt - 0.2, s.L <= 2 && s.slow > 14 ? 0.8 + 0.8 * (1 - this.patience) : -1) + n() * 0.5;
    }
    let best = 'follow', b = -Infinity; for (const [k, v] of Object.entries(W)) { const q = v + (k === this.want ? 0.18 : 0); if (q > b) { b = q; best = k; } }
    if (best === this.want) return null; this.want = best; if (best === 'box' || best === 'close') this.side = this.rand() < 0.5 ? -1 : 1; return best;
  }

  /** How far to the side of their line they are just now (m): nobody holds a car dead straight. */
  wander(sp) { const t = this.t + this.wob; return (Math.sin(t * 0.53) * 0.6 + Math.sin(t * 1.31 + 2) * 0.4) * (0.55 - 0.35 * this.skill) * clamp(sp / 25, 0, 1) * (1 + this.fear); }

  /** Something said over the radio about it. */
  say(what, s) { const L = LINES[what]; if (!L) return null; return L[Math.floor(this.rand() * L.length)].replace(/\{(\w+)\}/g, (_, k) => (k === 'me' ? this.me : s[k] ?? '')); }
}

/** What the one who walks up to your window says: how it is said is theirs. m: { kmh (the fastest they had you at), limit, fine (as text, or null), level }. */
export function atWindow(o, m) {
  const calm = o.temper < 0.45, hello = calm ? ['Good day. Engine off, please.', 'Hello. Hands where I can see them.', 'All right. Take a breath.'] : ['What were you thinking?', 'Engine off. Now.', 'You done?'];
  const why = m.kmh > m.limit ? `${m.kmh} in a ${m.limit}.` : 'You ran from us.', then = m.level >= 3 ? (calm ? 'You could have killed someone.' : 'Half my shift is in a ditch because of you.') : calm ? 'This road has families on it.' : 'Not on my road.';
  const bye = calm ? 'Drive safely.' : 'Get out of here before I change my mind.', pick = (l) => l[Math.floor(o.rand() * l.length)];
  return [pick(hello), `${why} ${then}`, m.fine ? `That's ${m.fine}. ${bye}` : bye];
}
