// The driver's logbook, kept with the career: how far they have driven and in what, the best of everything (game/Skills.js), badges, and three things
// to do each day, the same three all day long and new ones the next. Pure: the game tells it what happened, it says what is new.
//
//   d  (career.d.book)  { km: { truck: m }, on: { surface: m }, worlds: { id: m }, night: m, secs, count: { what: n }, best: { kind: { v, truck, map, at } }, badges: { id: at }, day: {...} }
import { chance } from './Director.js';
import { SKILLS, skillText } from './Skills.js';

const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), n = (B, k) => B.count[k] || 0, best = (B, k) => B.best[k]?.v || 0, many = (o, least) => Object.values(o || {}).filter((m) => m >= least).length;

/** The badges: how far along each is ([have, of]) and what it says. */
export const BADGES = [
  { id: 'km100', icon: 'wheel', name: 'Run in', text: 'Drive 100 km', of: (B) => [sum(B.km) / 1000, 100, 'km'] }, { id: 'km500', icon: 'wheel', name: 'Long way round', text: 'Drive 500 km', of: (B) => [sum(B.km) / 1000, 500, 'km'] },
  { id: 'cars10', icon: 'car', name: 'Full garage', text: 'Drive ten different cars a kilometre each', of: (B) => [many(B.km, 1000), 10] }, { id: 'worlds5', icon: 'map', name: 'Passport', text: 'Drive five kilometres in five of the worlds', of: (B) => [many(B.worlds, 5000), 5] }, { id: 'worldsall', icon: 'peaks', name: 'Everywhere there is', text: 'Drive five kilometres in every one of the thirteen worlds', of: (B) => [many(B.worlds, 5000), 13] },
  { id: 'ground', icon: 'tread', name: 'All kinds of ground', text: 'Drive a kilometre each on mud, sand, snow, ice, rock and gravel', of: (B) => [['mud', 'sand', 'snow', 'ice', 'rock', 'gravel'].filter((s) => (B.on[s] || 0) >= 1000).length, 6] },
  { id: 'night', icon: 'moon', name: 'Night shift', text: 'Drive 25 km after dark', of: (B) => [B.night / 1000, 25, 'km'] },
  { id: 'jump10', icon: 'bolt', name: 'Wheels up', text: 'Jump 10 m', of: (B) => [best(B, 'jump'), 10, 'm'] }, { id: 'jump25', icon: 'bolt', name: 'Cleared for take-off', text: 'Jump 25 m', of: (B) => [best(B, 'jump'), 25, 'm'] },
  { id: 'drift80', icon: 'loop', name: 'Sideways', text: 'Hold a drift for 80 m', of: (B) => [best(B, 'drift'), 80, 'm'] }, { id: 'tilt20', icon: 'angle', name: 'Half a car', text: 'Drive 20 m on two wheels', of: (B) => [best(B, 'tilt'), 20, 'm'] },
  { id: 'climb33', icon: 'mountain', name: 'Straight up', text: 'Climb a slope of 33 degrees', of: (B) => [best(B, 'climb'), 33, '°'] }, { id: 'ford90', icon: 'water', name: 'Up to the doors', text: 'Ford water 90 cm deep', of: (B) => [best(B, 'ford'), 90, 'cm'] },
  { id: 'v200', icon: 'timer', name: 'Two hundred', text: 'Reach 200 km/h', of: (B) => [best(B, 'speed'), 200, 'km/h'] }, { id: 'v300', icon: 'timer', name: 'Three hundred', text: 'Reach 300 km/h', of: (B) => [best(B, 'speed'), 300, 'km/h'] },
  { id: 'gold1', icon: 'trophy', name: 'First gold', text: 'Take a gold medal', of: (B) => [n(B, 'gold'), 1] }, { id: 'gold12', icon: 'trophy', name: 'Cabinet', text: 'Take gold in twelve races', of: (B) => [n(B, 'gold'), 12] },
  { id: 'jobs10', icon: 'weight', name: 'Dependable', text: 'Bring in ten loads', of: (B) => [n(B, 'job'), 10] }, { id: 'beacons20', icon: 'beacon', name: 'Surveyor', text: 'Find twenty survey beacons', of: (B) => [n(B, 'beacon'), 20] }, { id: 'trails8', icon: 'flag', name: 'Trail hand', text: 'Drive eight graded trails end to end', of: (B) => [n(B, 'trail'), 8] },
  { id: 'rescue5', icon: 'winch', name: 'Good neighbour', text: 'Pull five people out', of: (B) => [n(B, 'rescue'), 5] }, { id: 'escape3', icon: 'shield', name: 'Not today', text: 'Get away from the police three times', of: (B) => [n(B, 'escape'), 3] },
  { id: 'photo10', icon: 'camera', name: 'Good eye', text: 'Take ten photographs', of: (B) => [n(B, 'photo'), 10] }, { id: 'traps', icon: 'target', name: 'Smile for it', text: 'Three stars at ten speed cameras', of: (B) => [n(B, 'trap3'), 10] },
  { id: 'days7', icon: 'sun', name: 'Regular', text: 'All three of the day\'s challenges, seven days', of: (B) => [n(B, 'day'), 7] },
];

/** What a day can ask: [id, how many (one is picked), text, what counts toward it, $]. */
const ASKS = [
  ['km', [8000, 12000, 15000], (a) => `Drive ${a / 1000} km`, 'km', 500], ['night', [3000, 5000], (a) => `Drive ${a / 1000} km after dark`, 'night', 700], ['loose', [2000, 3000], (a) => `Drive ${a / 1000} km on mud, sand or snow`, 'loose', 700], ['rock', [600, 1000], (a) => `Drive ${a} m over rock`, 'rock', 800],
  ['jumps', [3, 5], (a) => `Make ${a} jumps of 5 m or more`, 'jump5', 700], ['jump', [10, 14], (a) => `Jump ${a} m in one go`, 'jumpbest', 900], ['drift', [150, 250], (a) => `Drift ${a} m in all`, 'driftm', 700], ['climb', [27, 30], (a) => `Climb a slope of ${a} degrees`, 'climbbest', 800], ['ford', [55, 70], (a) => `Ford water ${a} cm deep`, 'fordbest', 700],
  ['race', [1, 2], (a) => (a > 1 ? `Finish ${a} races` : 'Finish a race'), 'race', 700], ['medal', [1], () => 'Take a medal, of any colour', 'medal', 900], ['job', [1, 2], (a) => (a > 1 ? `Bring in ${a} loads` : 'Bring in a load'), 'job', 800], ['beacon', [2, 3], (a) => `Find ${a} survey beacons`, 'beacon', 700], ['trail', [1], () => 'Drive a graded trail end to end', 'trail', 1000],
  ['photo', [1], () => 'Take a photograph (F2)', 'photo', 400], ['car', [2, 3], (a) => `Drive ${a} different cars, a kilometre each`, 'cars', 600], ['points', [1500, 2500], (a) => `Bank ${a.toLocaleString('en-US')} skill points in one run`, 'bankbest', 900], ['rescue', [1], () => 'Pull somebody out who is stuck', 'rescue', 900], ['trap', [2, 3], (a) => `Two stars or more at ${a} speed cameras`, 'trap2', 800],
];
export const ALL_THREE = 1500;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The day's three: [{ id, goal, text, count, pay }], by the date alone, no two asking for the same thing. */
export function dayAsks(key) { let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0; const r = chance(h >>> 0), L = [...ASKS], out = []; for (let i = 0; i < 3; i++) { const [id, goals, text, count, pay] = L.splice(Math.floor(r() * L.length), 1)[0], g = Math.floor(r() * goals.length); out.push({ id, goal: goals[g], text: text(goals[g]), count, pay: pay + g * 200 }); } return out; }

const BESTS = ['jumpbest', 'climbbest', 'fordbest', 'bankbest'];
export class Logbook {
  /** d: where it is kept (filled in here); today(): the date. */
  constructor(d = {}, today = () => new Date()) { this.d = d; this.today = today; for (const k of ['km', 'on', 'worlds', 'count', 'best', 'badges']) if (!d[k] || typeof d[k] !== 'object') d[k] = {}; for (const k of ['night', 'secs']) if (!Number.isFinite(d[k])) d[k] = 0; this.day(); }

  /** Today's challenges: { key, list: [{ ..., n, paid }] }. */
  day() {
    const key = dayKey(this.today()), D = this.d.day; if (D?.key === key && Array.isArray(D.n)) { if (!this.asks || this.asksOf !== key) { this.asks = dayAsks(key); this.asksOf = key; } } else { this.d.day = { key, n: [0, 0, 0], paid: [0, 0, 0], cars: {} }; this.asks = dayAsks(key); this.asksOf = key; }
    return this.asks.map((a, i) => ({ ...a, n: this.d.day.n[i], paid: !!this.d.day.paid[i] }));
  }

  /** what (a count or a measure of the day's) by so much: into the challenges, those done given back: [{ challenge, pay }], [{ all, pay }]. */
  toward(what, by) {
    const out = []; if (!(by > 0)) return out; this.day(); const D = this.d.day; this.asks.forEach((a, i) => { if (a.count !== what || D.paid[i]) return; D.n[i] = BESTS.includes(what) ? Math.max(D.n[i], by) : D.n[i] + by; if (D.n[i] < a.goal) return; D.paid[i] = 1; out.push({ challenge: a.text, pay: a.pay }); if (D.paid.every(Boolean)) { this.d.count.day = (this.d.count.day || 0) + 1; out.push({ all: true, pay: ALL_THREE }); } });
    return out;
  }

  /** So many metres driven: { truck, world, surf, night, secs }. */
  drive(m, { truck, world, surf, night = false, secs = 0 }) {
    const d = this.d, out = []; d.secs += secs; if (!(m > 0)) return out; const add = (o, k) => { if (k) o[k] = (o[k] || 0) + m; }; add(d.km, truck); add(d.worlds, world); add(d.on, surf); if (night) d.night += m;
    out.push(...this.toward('km', m)); if (night) out.push(...this.toward('night', m)); if (surf === 'mud' || surf === 'sand' || surf === 'snow') out.push(...this.toward('loose', m)); if (surf === 'rock') out.push(...this.toward('rock', m));
    const C = this.d.day.cars || (this.d.day.cars = {}), was = C[truck] || 0; C[truck] = was + m; if (was < 1000 && C[truck] >= 1000) out.push(...this.toward('cars', 1)); return this.badges(out);
  }

  /** A best of its kind (a skill's or 'speed'), if it is one: [{ record }]; and what the day asks of it. */
  mark(kind, v, { truck, map } = {}) {
    const out = [], B = this.d.best[kind], S = SKILLS[kind], better = !B || (S?.lower ? v < B.v : v > B.v + (kind === 'speed' ? 0.5 : 0)); if (better) { this.d.best[kind] = { v: Math.round(v * 10) / 10, truck, map, at: Date.now() }; if (B) out.push({ record: kind, v }); }
    if (kind === 'jump') { if (v >= 5) out.push(...this.toward('jump5', 1)); out.push(...this.toward('jumpbest', v)); } else if (kind === 'drift') out.push(...this.toward('driftm', v)); else if (kind === 'climb') out.push(...this.toward('climbbest', v)); else if (kind === 'ford') out.push(...this.toward('fordbest', v)); else if (kind === 'bank') out.push(...this.toward('bankbest', v));
    return this.badges(out);
  }

  /** Something done: 'race', 'medal', 'gold', 'job', 'beacon', 'trail', 'photo', 'rescue', 'escape', 'trap2', 'trap3'. */
  did(what, by = 1) { this.d.count[what] = (this.d.count[what] || 0) + by; return this.badges(this.toward(what, by)); }

  badges(out = []) { for (const b of BADGES) { if (this.d.badges[b.id]) continue; const [have, of] = b.of(this.d); if (have >= of) { this.d.badges[b.id] = Date.now(); out.push({ badge: b.id, name: b.name, text: b.text, icon: b.icon }); } } return out; }
  get total() { return sum(this.d.km); }
}
export const recordText = (kind, v) => (kind === 'speed' ? `${Math.round(v)} km/h` : skillText(kind, v));
