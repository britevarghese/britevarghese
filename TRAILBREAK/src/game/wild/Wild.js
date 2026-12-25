// The animals of a map, alive (its `wild`: where the water is, the glades, the salt, the bamboo and the shade, and who
// lives there). Each of them is hungry, thirsty and tired by degrees, notices what is about it (a truck, still or moving
// or sounding its horn; a cat; its prey; an alarm; its calf gone from sight), and then asks its mind what to do
// (WildMind.js, a language model of their own): whatever comes back, it does. Nothing here decides for them: this is their
// bodies, their senses, and what each decision looks like carried out. A herd crosses the road because its leader thought
// of the water on the other side; it waits because she thought about the truck.
//
// They have families: calves keep to their mothers, are nursed, get lost and are searched for, grow up; new ones are born.
// The cats hunt, and sometimes catch something. Only what cannot wait for a thought is a reflex: leaping out from under a
// truck's wheels, bolting from a charging tiger.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), hyp = Math.hypot, TAU = Math.PI * 2;
const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/** Each kind: shoulder height (m), how fast it walks and runs (m/s), how fast it turns (rad/s), half its body's width, kg, how its size goes with who it is. */
export const KIND = {
  elephant: { high: 2.35, walk: 1.25, run: 6.2, turn: 0.9, wide: 1.0, long: 1.6, kg: 3200, size: { male: 1.17, leader: 1.05, mother: 1, female: 0.95, young: 0.42 }, grow: 0.62, slow: 2.4 },
  tiger: { high: 0.98, walk: 1.2, run: 13.5, turn: 2.4, wide: 0.35, long: 0.95, kg: 170, size: { male: 1.1, mother: 1, female: 1, young: 0.46 }, grow: 0.8, slow: 1.4 },
  leopard: { high: 0.66, walk: 1.1, run: 13, turn: 2.8, wide: 0.25, long: 0.65, kg: 55, size: { male: 1.1, mother: 1, female: 1, young: 0.48 }, grow: 0.8, slow: 1.4 },
  chital: { high: 0.86, walk: 1.0, run: 13, turn: 3, wide: 0.25, long: 0.6, kg: 60, size: { male: 1.06, leader: 0.98, mother: 0.96, female: 0.94, young: 0.5 }, grow: 0.8, slow: 1 },
  sambar: { high: 1.38, walk: 1.1, run: 12, turn: 2.4, wide: 0.35, long: 0.8, kg: 220, size: { male: 1, leader: 0.9, mother: 0.88, female: 0.88, young: 0.46 }, grow: 0.75, slow: 1.2 },
  gaur: { high: 1.72, walk: 1.1, run: 9.5, turn: 1.6, wide: 0.55, long: 1.3, kg: 850, size: { male: 1.08, leader: 0.94, mother: 0.92, female: 0.9, young: 0.46 }, grow: 0.7, slow: 1.4 },
  boar: { high: 0.84, walk: 1.1, run: 10, turn: 3, wide: 0.28, long: 0.6, kg: 90, size: { male: 1.08, leader: 0.94, mother: 0.94, female: 0.9, young: 0.34 }, grow: 0.7, slow: 0.8 },
  langur: { high: 0.52, walk: 1.1, run: 7.5, turn: 4.5, wide: 0.13, long: 0.35, kg: 14, size: { male: 1.12, leader: 1.08, mother: 0.96, female: 0.94, young: 0.5 }, grow: 0.8, slow: 1 },
  peafowl: { high: 0.52, walk: 0.7, run: 4.5, turn: 4, wide: 0.13, long: 0.3, kg: 5, size: { male: 1, mother: 0.8, female: 0.78, young: 0.4 }, grow: 0.7, slow: 0.8 },
  // (the high pasture's, the plains', the tide's: world/maps/norbu.js, ngurumo.js, slackwater.js)
  yak: { high: 1.5, walk: 1.0, run: 8.5, turn: 1.7, wide: 0.5, long: 1.15, kg: 480, size: { male: 1.17, leader: 0.98, mother: 0.95, female: 0.93, young: 0.46 }, grow: 0.7, slow: 1.4 },
  buffalo: { high: 1.5, walk: 1.1, run: 12, turn: 1.8, wide: 0.52, long: 1.25, kg: 640, size: { male: 1.08, leader: 1.0, mother: 0.94, female: 0.93, young: 0.48 }, grow: 0.7, slow: 1.4 },
  zebra: { high: 1.33, walk: 1.3, run: 15, turn: 2.4, wide: 0.33, long: 1.0, kg: 320, size: { male: 1.03, leader: 1.0, mother: 0.98, female: 0.97, young: 0.58 }, grow: 0.8, slow: 1.2 },
  gnu: { high: 1.4, walk: 1.2, run: 15, turn: 2.5, wide: 0.33, long: 1.0, kg: 220, size: { male: 1.05, leader: 1.0, mother: 0.96, female: 0.95, young: 0.52 }, grow: 0.8, slow: 1.1 },
  giraffe: { high: 3.0, walk: 1.55, run: 12, turn: 1.3, wide: 0.5, long: 1.15, kg: 1100, size: { male: 1.1, leader: 1.0, mother: 0.95, female: 0.93, young: 0.5 }, grow: 0.72, slow: 1.8 },
  gazelle: { high: 0.66, walk: 0.95, run: 17, turn: 3.6, wide: 0.17, long: 0.45, kg: 22, size: { male: 1.08, leader: 1.0, mother: 0.96, female: 0.94, young: 0.52 }, grow: 0.8, slow: 0.9 },
  lion: { high: 1.0, walk: 1.2, run: 14.5, turn: 2.3, wide: 0.36, long: 0.95, kg: 165, size: { male: 1.14, mother: 0.98, female: 0.97, young: 0.42 }, grow: 0.8, slow: 1.4 },
  croc: { high: 0.46, walk: 0.6, run: 5.2, turn: 1.5, wide: 0.36, long: 1.35, kg: 380, size: { male: 1.15, mother: 0.92, female: 0.88, young: 0.3 }, grow: 0.6, slow: 2 },
  fowl: { high: 0.27, walk: 0.55, run: 4, turn: 5, wide: 0.09, long: 0.16, kg: 1.5, size: { male: 1.1, mother: 0.88, female: 0.86, young: 0.34 }, grow: 0.7, slow: 0.7 },
};
/** Whose ways a kind has where it has none of its own; the hunters; those too big for one of them to take grown. */
const LIKE = { yak: 'gaur', buffalo: 'gaur', zebra: 'chital', gnu: 'chital', gazelle: 'chital', giraffe: 'sambar', lion: 'tiger' };
export const likeOf = (k) => LIKE[k] || k;
export const CATS = new Set(['tiger', 'leopard', 'lion', 'croc']);
const BIG = new Set(['gaur', 'yak', 'buffalo', 'giraffe']), BIRDS = new Set(['peafowl', 'fowl']);
/** How long each thing is done for (s: from, to), before it thinks again. */
const FOR = { graze: [14, 32], browse: [12, 26], forage: [9, 20], drink: [9, 16], bathe: [14, 32], dust: [8, 14], lick: [12, 24], rest: [30, 75], sleep: [60, 140], stand: [5, 12], go: [18, 60], lead: [24, 80], follow: [12, 24], nurse: [12, 20], play: [8, 16], groom: [8, 15], rub: [8, 13], watch: [5, 10], listen: [4, 9], freeze: [3, 7], call: [3, 5], alarm: [2.5, 4], warn: [3.5, 6], charge: [4, 6], flee: [6, 10], hide: [9, 20], stalk: [3.5, 6], chase: [5, 7], eat: [30, 60], guard: [6, 11], wait: [4, 8], cross: [14, 26], climb: [25, 70], search: [6, 10], spar: [9, 16], display: [12, 24] };
/** What each kind's body cannot do. */
const NOT = { elephant: ['climb', 'stalk', 'chase', 'eat', 'hide', 'alarm', 'display', 'forage'], gaur: ['climb', 'stalk', 'chase', 'eat', 'display', 'dust', 'forage'], boar: ['climb', 'stalk', 'chase', 'display', 'dust'], langur: ['stalk', 'chase', 'display', 'dust', 'bathe', 'charge', 'forage'], peafowl: ['stalk', 'chase', 'dust', 'bathe', 'charge', 'nurse'], fowl: ['stalk', 'chase', 'display', 'dust', 'bathe', 'charge', 'nurse'], tiger: ['climb', 'graze', 'browse', 'forage', 'alarm', 'dust', 'lick', 'display'], leopard: ['graze', 'browse', 'forage', 'alarm', 'dust', 'lick', 'display', 'bathe'], chital: ['climb', 'stalk', 'chase', 'eat', 'display', 'dust', 'bathe', 'forage', 'charge'], sambar: ['climb', 'stalk', 'chase', 'eat', 'display', 'dust', 'forage', 'charge'], croc: ['climb', 'graze', 'browse', 'forage', 'alarm', 'dust', 'lick', 'display', 'rub', 'play', 'groom'],
  buffalo: ['climb', 'stalk', 'chase', 'eat', 'display', 'dust', 'forage'], giraffe: ['climb', 'stalk', 'chase', 'eat', 'display', 'dust', 'forage', 'graze', 'bathe'] };
for (const k in LIKE) NOT[k] ||= NOT[LIKE[k]].concat(k === 'yak' ? [] : 'bathe');
/** How pressing what they notice is: something more pressing than what they had in mind makes them think again at once. */
const RANK = { quiet: 0, truckfar: 1, preyfar: 1, thunder: 1, truckstopped: 2, rival: 2, kill: 2, preynear: 3, alarm: 3, hunterfar: 3, trucknear: 4, hunternear: 5, horn: 6 };
const LEAVE = 330;                            // m: past this from everyone they live on by halves (no drawing, few thoughts)

export class Wild {
  /**
   * world: the map's own (its frame's middle at 0, 0): terrain(x, z), water(x, z), trees, trails; spec: the map's `wild`;
   * think(moment, options): their mind, a promise of { act, about, words }; rand.
   */
  constructor({ world, spec, think, rand = Math.random, saved = null }) {
    this.world = world; this.spec = spec; this.think = think; this.rand = rand; this.t = 0; this.all = []; this.herds = []; this.kills = []; this.asking = 0; this.queue = new Set(); this.thoughts = 0; this.took = []; this.next = 1; this.half = world.half ?? 1024;
    this.count = { crossed: 0, hunts: 0, caught: 0, born: 0, charged: 0, grown: 0 };
    this.onSound = null; this.onHit = null; this.hour = 9; this.sky = 'clear'; this.trucks = []; this.eyes = [];
    this.landscape();
    spec.herds.forEach((h, i) => {
      const herd = { i, kind: h.kind, name: h.name || null, home: h.at, x: h.at[0], z: h.at[1], goal: null, of: h.of, all: [], birth: 200 + 500 * rand() }; this.herds.push(herd);
      const had = saved?.[i]?.k === h.kind ? saved[i] : null;
      if (had) for (const [role, x, z, age, hu, th, ti] of had.a) this.add(herd, role, x, z, age, [hu, th, ti]);
      else for (const [role, n] of Object.entries(h.of)) for (let k = 0; k < n; k++) { const a = rand() * TAU, d = 2 + (4 + KIND[h.kind].wide * 6) * Math.sqrt(rand()) * Math.sqrt(Object.values(h.of).reduce((p, q) => p + q, 0)) * 0.7; this.add(herd, role, h.at[0] + Math.cos(a) * d, h.at[1] + Math.sin(a) * d, role === 'young' ? rand() * 900 : 5000); }
      this.family(herd);
    });
  }

  add(herd, role, x, z, age = 5000, need = null) {
    const R = this.rand, K = KIND[herd.kind], a = {
      id: this.next++, kind: herd.kind, K, role, herd, x, z, y: this.ground(x, z), yaw: R() * TAU, v: 0, turning: 0, seed: R(), age, need: need || [R() * 0.7, R() * 0.6, R() * 0.5],
      act: 'stand', about: 'herd', words: [], line: '', lineAt: -99, last: 'stand', until: this.t + 1 + R() * 14, since: this.t, goal: null, pace: 0, sense: 'quiet', seen: null, checked: R() * 0.6, thinking: false, up: 0, tree: null, dead: 0, mother: null, scare: null, sat: 0, cycle: R(),
    };
    a.size = this.sizeOf(a); herd.all.push(a); this.all.push(a); return a;
  }

  sizeOf(a) { const s = a.K.size, base = (s[a.role] ?? s.female ?? 1) * (0.94 + 0.12 * a.seed); if (a.role !== 'young') return base; const k = clamp(a.age / (1500 * a.K.slow), 0, 1); return (s.young + ((s.female ?? 1) * a.K.grow - s.young) * k) * (0.96 + 0.08 * a.seed); }

  /** Whose calf is whose. */
  family(h) { const ma = h.all.filter((a) => !a.dead && (a.role === 'mother' || (a.role === 'leader' && a.kind === 'elephant'))), all = ma.length ? ma : h.all.filter((a) => !a.dead && a.role !== 'young'); h.all.forEach((a, i) => { if (a.role === 'young' && (!a.mother || a.mother.dead)) a.mother = all.length ? all[i % all.length] : null; }); }

  // ---------------------------------------------------------------- the land, as they use it
  landscape() {
    const W = this.world, S = this.spec, C = this.cell = 32, n = this.n = Math.ceil(2 * this.half / C); this.trunks = Array.from({ length: n * n }, () => null); this.ways = Array.from({ length: n * n }, () => null);
    const at = (x, z) => { const i = Math.floor((x + this.half) / C), k = Math.floor((z + this.half) / C); return i < 0 || k < 0 || i >= n || k >= n ? -1 : k * n + i; };
    this.cellAt = at; const T = W.trees;
    if (T) for (let i = 0; i < T.count; i++) if (T.r[i] > 0.09) { const c = at(T.x[i], T.z[i]); if (c >= 0) (this.trunks[c] ||= []).push(i); }
    for (const tr of W.trails || []) { const P = tr.points; for (let i = 0; i < P.length; i++) { const [x, z] = P[i], q = P[Math.min(P.length - 1, i + 1)], p = P[Math.max(0, i - 1)], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, c = at(x, z); if (c >= 0) (this.ways[c] ||= []).push([x, z, (q[0] - p[0]) / l, (q[1] - p[1]) / l]); } }
    const st = W.map?.station; this.camp = st ? [st.x, st.z, 62] : null; this.spots = { water: S.water || [], glade: S.glade || [], salt: S.lick || [], bamboo: S.bamboo || [], shade: S.shade || [] };
  }
  ground(x, z) { return this.world.terrain ? this.world.terrain(x, z) : this.world.height(x, z); }
  deep(x, z) { const w = this.world.water ? this.world.water(x, z) : -1e9; return w > -1e8 ? w - this.ground(x, z) : -1; }
  near(grid, x, z, r, fn) { const C = this.cell, n = this.n, i0 = clamp(Math.floor((x - r + this.half) / C), 0, n - 1), i1 = clamp(Math.floor((x + r + this.half) / C), 0, n - 1), k0 = clamp(Math.floor((z - r + this.half) / C), 0, n - 1), k1 = clamp(Math.floor((z + r + this.half) / C), 0, n - 1); for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const L = grid[k * n + i]; if (L) for (const q of L) fn(q); } }
  /** The nearest place on a track within r m: { x, z, d, tx, tz }, or null. */
  way(x, z, r = 40) { let b = null, m = r; this.near(this.ways, x, z, r, (q) => { const d = hyp(q[0] - x, q[1] - z); if (d < m) { m = d; b = q; } }); return b && { x: b[0], z: b[1], d: m, tx: b[2], tz: b[3] }; }
  /** The nearest tree within r m to climb, rub on or stand under: stout (radius from `stout`). */
  treeBy(x, z, r, stout) { const T = this.world.trees; let b = -1, m = r; if (T) this.near(this.trunks, x, z, r, (i) => { if (T.r[i] < stout || T.type[i] === 5 || T.type[i] === 4) return; const d = hyp(T.x[i] - x, T.z[i] - z); if (d < m) { m = d; b = i; } }); return b; }
  /** One of the places of a sort to go to, the nearer the likelier. */
  spot(sort, x, z, not = 0) { const L = this.spots[sort]; let best = null, top = -1; for (const p of L) { const d = hyp(p[0] - x, p[1] - z); if (d < not) continue; const w = (0.25 + this.rand()) / (60 + d); if (w > top) { top = w; best = p; } } return best; }
  placeOf(a) {
    const { x, z } = a, by = (L, r) => L.some((p) => hyp(p[0] - x, p[1] - z) < (p[2] || 0) + r);
    if (by(this.spots.water, 9)) return 'water'; const w = this.way(x, z, 7); if (w) return 'track';
    if (by(this.spots.salt, 24)) return 'lick'; if (by(this.spots.glade, 95)) return 'glade'; if (by(this.spots.bamboo, 130)) return 'bamboo'; return 'forest';
  }

  // ---------------------------------------------------------------- what they notice
  notice(a) {
    const { x, z, kind, herd } = a, cat = CATS.has(kind); let s = 'quiet', seen = null; const put = (k, q) => { if (RANK[k] > RANK[s]) { s = k; seen = q; } };
    for (const t of this.trucks) {
      const d = hyp(t.x - x, t.z - z); if (d > 130) continue;
      if (t.horn && d < 75) put('horn', t); else if (d < (kind === 'elephant' ? 46 : 38) && t.speed > 1.4) put('trucknear', t); else if (d < 46 && t.still > 2.5) put('truckstopped', t); else if (t.speed > 1 && d < 120) put('truckfar', t);
    }
    if (cat) {
      if (this.kills.some((k) => k.left > 0 && hyp(k.x - x, k.z - z) < 60 && (k.by === herd))) { const k = this.kills.find((q) => q.left > 0 && q.by === herd); put('kill', k); }
      // (what it could take: the young and the small; no leopard goes for a gaur, nothing goes for an elephant)
      let b = null, m = kind === 'croc' ? 45 : 85; if (a.role !== 'young') for (const p of this.all) { if (p.dead || p.up > 1 || CATS.has(p.kind) || (p.kind === 'elephant') || (BIG.has(p.kind) && (kind === 'leopard' || p.role !== 'young')) || (kind === 'leopard' && p.K.kg > 150 && p.role !== 'young') || (kind === 'croc' && !(this.deep(p.x, p.z) > -0.7 && this.deep(p.x, p.z) < 2))) continue; const d = hyp(p.x - x, p.z - z) * (p.role === 'young' ? 0.8 : 1) * (p === a.prey ? 0.6 : 1); if (d < m) { m = d; b = p; } }
      if (b) { a.prey = b; put(hyp(b.x - x, b.z - z) < 26 ? 'preynear' : 'preyfar', b); }
    } else {
      for (const c of this.all) {
        if (!CATS.has(c.kind) || c.dead || c.role === 'young') continue; const d = hyp(c.x - x, c.z - z); if (d > 70) continue;
        // (a stalking cat is seldom seen; one that runs, always; a watching leader or a langur up a tree sees more)
        const sharp = (a.act === 'watch' || a.act === 'listen' || a.act === 'freeze' ? 2.2 : 1) * (kind === 'langur' ? 2 : 1) * (a.role === 'leader' ? 1.4 : 1) * (a.act === 'sleep' ? 0.2 : 1), odds = c.act === 'chase' || c.act === 'charge' ? 1 : c.kind === 'croc' ? 0.002 * sharp : c.act === 'stalk' || c.act === 'hide' ? (d < 8 ? 0.1 : 0.0016 * sharp) : c.act === 'rest' || c.act === 'sleep' ? 0.004 : (d < 35 ? 0.12 : 0.03) * sharp;
        if (a.seen === c || this.rand() < odds) put(d < (kind === 'elephant' ? 26 : 20) || (c.act === 'chase' && d < 34) ? 'hunternear' : 'hunterfar', c);
      }
      if (this.alarmed && this.t - this.alarmed.t < 7 && hyp(this.alarmed.x - x, this.alarmed.z - z) < 75) put('alarm', this.alarmed.of);
    }
    if (a.role === 'male' && kind !== 'langur') for (const o of this.all) if (o !== a && o.kind === kind && o.role === 'male' && !o.dead && hyp(o.x - x, o.z - z) < (cat ? 60 : 16) && (cat || o.herd === herd)) put('rival', o);
    if (this.thunder && this.t - this.thunder < 12) put('thunder', null);
    return [s, seen];
  }

  /** The moment as it is for one of them (tools/mind/wild.py moment). */
  moment(a) {
    const h = a.herd, alive = h.all.filter((o) => !o.dead), deg = (x) => (x > 0.72 ? 2 : x > 0.34 ? 1 : 0), H = this.hour;
    let kin = 'noyoung'; const lost = 26 + 14 * a.K.wide;
    if (a.role === 'young') { if (a.mother && hyp(a.mother.x - a.x, a.mother.z - a.z) > lost) kin = 'younglost'; } else { const mine = alive.filter((o) => o.mother === a); if (mine.length) kin = mine.some((o) => hyp(o.x - a.x, o.z - a.z) > lost * 1.15) ? 'younglost' : 'youngnear'; else if (a.role === 'leader' && alive.some((o) => o.role === 'young')) kin = 'youngnear'; }
    return {
      me: a.kind, role: a.role, hunger: deg(a.need[0]), thirst: deg(a.need[1]), tired: deg(a.need[2]), time: H < 5 || H >= 20 ? 'night' : H < 7 ? 'dawn' : H < 11 ? 'morning' : H < 15 ? 'noon' : H < 18 ? 'afternoon' : 'dusk', sky: this.sky, place: a.brink ? 'track' : this.placeOf(a),
      herd: alive.length < 2 ? 'alone' : hyp(a.x - h.x, a.z - h.z) > 16 + 7 * Math.sqrt(alive.length) * (0.5 + a.K.wide) ? 'scattered' : 'together', kin, sense: a.sense, last: a.act,
    };
  }

  // ---------------------------------------------------------------- thinking
  ask(a, press = 0, opts = null) { if (a.thinking || a.dead) return; a.press = Math.max(a.press || 0, press); a.opts = opts || a.opts || null; a.asked = a.asked ?? this.t; this.queue.add(a); }
  /** The most pressing of those with something to decide, one or two at a time: an alarm before an appetite, the near before the far. */
  ponder() {
    while (this.asking < 2 && this.queue.size) {
      let b = null, top = -Infinity; for (const a of this.queue) { const w = (a.press || 0) * 40 + (this.t - a.asked) * 1.5 - Math.min(200, a.away ?? 200) * 0.25; if (w > top) { top = w; b = a; } }
      this.queue.delete(b); if (b.dead) continue;
      const o = b.opts || {}; b.thinking = true; b.press = 0; b.opts = null; b.asked = undefined; this.asking++;
      const c = this.moment(b), no = NOT[b.kind] || [], can = o.can || ALL.filter((q) => !no.includes(q) && (b.role === 'young' ? !['lead', 'nurse', 'charge', 'display', 'guard'].includes(q) : true) && (q !== 'eat' || c.sense === 'kill') && (q !== 'nurse' || c.kin === 'youngnear'));
      Promise.resolve(this.think(c, { can, lean: o.lean || null })).then((r) => { this.asking--; b.thinking = false; if (r && !b.dead) { this.thoughts++; this.carry(b, r, c); } else b.until = this.t + 6; }, () => { this.asking--; b.thinking = false; b.until = this.t + 8; });
    }
  }

  /**
   * A track across its way: it stops short of it, and whether to go over now is something to decide (a truck coming, one
   * standing there, a calf behind). Its herd waits on whoever leads it, and goes over when she does.
   */
  brink(a) {
    const h = a.herd, g = a.goal; if (a.scare || !g || a.role === 'young' || a.K.kg < 40 || !['go', 'lead', 'follow', 'drink', 'lick', 'graze', 'search'].includes(a.act) || (h.over || 0) > this.t) return;
    const w = this.way(a.x, a.z, 9 + 2.5 * a.K.long); if (!w) return; const s = (x, z) => (x - w.x) * -w.tz + (z - w.z) * w.tx, here = s(a.x, a.z), there = s(g[0], g[1]);
    if (here * there > 0 || Math.abs(there) < 3 || Math.abs(here) < 2.2) return;
    a.brink = { goal: g, act: a.act, about: a.about, t: this.t }; a.goal = null; a.pace = 0; this.ask(a, 1.4, BRINK);
  }

  /** What it decided, begun. */
  carry(a, { act, about, words }, c) {
    const was = a.brink; if (was && act !== 'cross' && !['wait', 'watch', 'listen', 'guard', 'warn', 'stand', 'freeze', 'dust', 'call'].includes(act)) a.brink = null;
    const R = this.rand, h = a.herd, [f, g] = FOR[act] || [6, 12]; a.last = a.act; a.act = act; a.about = about; a.words = words; a.since = this.t; a.until = this.t + f + (g - f) * R(); a.goal = null; a.pace = 0; a.reach = 1.2 + a.K.long; a.with = null; a.lineAt = this.t; a.fresh = true;
    const W = a.K.walk * (a.role === 'young' ? 0.9 : 1), to = (x, z, pace = W, reach = a.reach) => { a.goal = [clamp(x, -this.half + 26, this.half - 26), clamp(z, -this.half + 26, this.half - 26)]; a.pace = pace; a.reach = reach; }, spread = (p, r) => { const q = R() * TAU, d = r * Math.sqrt(R()); return [p[0] + Math.cos(q) * d, p[1] + Math.sin(q) * d]; };
    const seen = a.seen, leads = a.role === 'leader' || h.all.length < 2 || (a.role === 'male' && !h.all.some((o) => o.role === 'leader' && !o.dead)) || (a.role === 'mother' && !h.all.some((o) => o.role === 'leader' && !o.dead)), ma = a.mother;
    const away = (p, d) => { const dx = a.x - p.x, dz = a.z - p.z, l = hyp(dx, dz) || 1, q = Math.atan2(dz, dx) + (R() - 0.5) * 0.9; to(a.x + Math.cos(q) * d, a.z + Math.sin(q) * d, a.K.run * (0.8 + 0.2 * R()), 3); void l; };
    const place = () => { const S = { water: 'water', glade: 'glade', grass: 'glade', salt: 'salt', bamboo: 'bamboo', shade: 'shade', forest: 'shade', tree: 'shade', fruit: 'shade', leaves: 'shade', prey: 'glade', self: 'shade', rain: 'shade' }[about]; if (about === 'herd' && h.all.length < 2) { const o = this.herds.filter((q) => q.kind === a.kind && q !== h && q.all.length > 1).sort(() => R() - 0.5)[0]; if (o) return [o.x, o.z, 14]; } return S ? this.spot(S, a.x, a.z, about === 'forest' || about === 'prey' ? 60 : 0) : null; };
    switch (act) {
      case 'go': case 'lead': {
        if (about === 'herd' && h.all.length > 1) { to(...spread([h.x, h.z], 5)); break; }
        if (about === 'prey' && a.prey && !a.prey.dead) { to(a.prey.x, a.prey.z, W, 24); break; }
        const p = place() || spread([a.x, a.z], 70), r = p[2] || 9, s = about === 'water' ? this.shore(a, p) : spread(p, r); to(s[0], s[1], W * (a.need[1] > 0.7 ? 1.2 : 1));
        // (the one the others go by says where: they think again, and most of them come)
        if (leads && h.all.length > 1) { h.goal = { at: p, about, until: this.t + 80, by: a }; for (const o of h.all) if (o !== a && !o.dead && RANK[o.sense] < 3) this.ask(o, 0.4, { lean: { '#follow': 7, '#go': 2, '#rest': 0.2, '#sleep': 0.1, '#stand': 0.2 } }); }
        a.until = this.t + clamp(hyp(a.goal[0] - a.x, a.goal[1] - a.z) / a.pace + 4, 8, 150); break;
      }
      case 'follow': { const t = about === 'mother' && ma ? ma : (h.goal && h.goal.until > this.t && h.goal.by !== a ? null : ma || h.all.find((o) => o.role === 'leader' && !o.dead && o !== a)); if (t) a.with = t; else if (h.goal) { const p = h.goal.about === 'water' ? this.shore(a, h.goal.at) : spread(h.goal.at, (h.goal.at[2] || 12) + 4); to(p[0], p[1]); a.until = this.t + clamp(hyp(p[0] - a.x, p[1] - a.z) / a.pace + 3, 8, 130); } else to(...spread([h.x, h.z], 6)); break; }
      case 'cross': { const w = this.way(a.x, a.z, 90); h.over = this.t + 40; a.brink = null; if (was) a.resume = was; if (!w) { a.until = this.t + 3; break; } const s = Math.sign((a.x - w.x) * -w.tz + (a.z - w.z) * w.tx) || 1, far = 16 + 8 * R(); to(w.x + w.tz * s * far + w.tx * (R() - 0.5) * 6, w.z - w.tx * s * far + w.tz * (R() - 0.5) * 6, W * (BIRDS.has(a.kind) || a.K.high < 1 ? 1.8 : 1)); a.crossing = [w.x, w.z, -w.tz * s, w.tx * s]; a.until = this.t + clamp((w.d + far) / a.pace + 4, 8, 90);
        if (leads && h.all.length > 1) { h.goal = { at: [a.goal[0], a.goal[1], 8], about: 'cross', until: this.t + 60, by: a }; for (const o of h.all) if (o !== a && !o.dead) this.ask(o, 1, { lean: { '#follow': 6, '#cross': 8, '#rest': 0.1, '#sleep': 0.05 } }); } break; }
      case 'drink': case 'bathe': { const p = this.spot('water', a.x, a.z); if (p) { const s = this.shore(a, p, act === 'bathe' ? 0.55 : 0.12); to(s[0], s[1], W, 0.7); a.until += hyp(s[0] - a.x, s[1] - a.z) / W; } break; }
      case 'lick': { const p = this.spot('salt', a.x, a.z); if (p && hyp(p[0] - a.x, p[1] - a.z) < 220) { const s = spread(p, 9); to(s[0], s[1], W, 1); a.until += hyp(s[0] - a.x, s[1] - a.z) / W; } break; }
      case 'graze': case 'forage': a.wander = this.t; if (about === 'glade') { const p = this.spot('glade', a.x, a.z); if (p && hyp(p[0] - a.x, p[1] - a.z) < 160) { const s = spread(p, 30); to(s[0], s[1]); a.until += hyp(s[0] - a.x, s[1] - a.z) / W; } } break;
      case 'browse': case 'rub': { const i = this.treeBy(a.x, a.z, 26, act === 'rub' ? 0.2 : 0.1); if (i >= 0) { const T = this.world.trees, q = Math.atan2(a.z - T.z[i], a.x - T.x[i]), d = T.r[i] + a.K.long * a.size * (act === 'rub' ? 0.75 : 1.5); to(T.x[i] + Math.cos(q) * d, T.z[i] + Math.sin(q) * d, W, 0.6); a.face = [T.x[i], T.z[i]]; } break; }
      case 'rest': case 'sleep': { const p = this.spot('shade', a.x, a.z); if (this.hour > 10 && this.hour < 16 && p && hyp(p[0] - a.x, p[1] - a.z) < 90 && R() < 0.5) { const s = spread(p, 12); to(s[0], s[1]); } break; }
      case 'climb': { const i = this.treeBy(a.x, a.z, 45, 0.24); if (i >= 0) { a.tree = i; const T = this.world.trees; a.top = clamp(T.h[i] * (0.3 + 0.22 * R()), 2.5, a.kind === 'leopard' ? 5 : 9); if (a.up < 0.5) to(T.x[i], T.z[i], seen && RANK[a.sense] > 2 ? a.K.run * 0.8 : W, T.r[i] + 0.35 * a.K.long + 0.2); } else away({ x: a.x + 1, z: a.z }, 14); break; }
      case 'nurse': case 'groom': { const o = h.all.filter((q) => q !== a && !q.dead && (act === 'groom' || q.mother === a)).sort((p, q) => hyp(p.x - a.x, p.z - a.z) - hyp(q.x - a.x, q.z - a.z))[0]; a.mate = o || null; if (o && hyp(o.x - a.x, o.z - a.z) > 3 * a.K.long) to(o.x, o.z, W, 2.2 * a.K.long); break; }
      case 'search': if (a.role === 'young') a.with = ma; else { const o = h.all.find((q) => q.mother === a && !q.dead); if (o) to(o.x, o.z, W * 1.7, 2.5 * a.K.long); } this.sound(a, 'call'); break;
      case 'call': this.sound(a, 'call'); { const lost = a.role === 'young' ? ma : null; if (lost) this.ask(lost, 1.5, { lean: { '#search': 6 } }); if (about === 'herd') for (const o of h.all) if (o !== a) this.ask(o, 0.5, { lean: { '#go': 3, '#follow': 3 } }); } break;
      case 'alarm': this.sound(a, 'alarm'); this.alarmed = { t: this.t, x: a.x, z: a.z, of: seen, by: a }; break;
      case 'warn': this.sound(a, 'warn'); break;
      case 'charge': if (seen) { a.target = seen; a.pace = a.K.run; this.sound(a, 'charge'); if (seen.kind && !seen.scare) { const q = Math.atan2(seen.z - a.z, seen.x - a.x); seen.scare = this.t + 5; seen.goal = [seen.x + Math.cos(q) * 70, seen.z + Math.sin(q) * 70]; seen.pace = seen.K.run * 0.8; seen.reach = 3; seen.target = seen.with = null; seen.act = 'flee'; } this.count.charged++; a.mock = R() < 0.72 || a.role === 'mother' && R() < 0.5; } break;
      case 'flee': case 'hide': if (seen) away(seen, act === 'hide' ? 34 : 55); else if (this.alarmed) away(this.alarmed, 40); if (act === 'hide') a.pace *= 0.55; break;
      case 'stalk': if (a.prey && !a.prey.dead) { a.target = a.prey; a.pace = 0.75; } break;
      case 'chase': if (a.prey && !a.prey.dead) { a.target = a.prey; a.pace = a.K.run; this.count.hunts++; } break;
      case 'eat': { const k = this.kills.find((q) => q.left > 0 && q.by === h); if (k) { to(k.x, k.z, W, 0.9 * a.K.long); a.meal = k; } break; }
      case 'guard': { const o = h.all.find((q) => q.mother === a && !q.dead) || (h.all.length > 1 ? h : null); if (o && seen) { const dx = seen.x - o.x, dz = seen.z - o.z, l = hyp(dx, dz) || 1; to(o.x + dx / l * 3 * a.K.long, o.z + dz / l * 3 * a.K.long, W * 1.6, 1); } break; }
      case 'play': { const o = h.all.filter((q) => q.role === 'young' && q !== a && !q.dead)[0]; a.mate = o || null; a.wander = this.t; break; }
      case 'spar': { a.mate = seen && seen.kind === a.kind ? seen : h.all.filter((q) => q !== a && q.role === 'male' && !q.dead)[0] || null; if (a.mate) { to(a.mate.x, a.mate.z, W, 1.55 * a.K.long); if (RANK[a.mate.sense] < 3 && a.mate.act !== 'spar') this.ask(a.mate, 1, { lean: { '#spar': 14 } }); } break; }
      case 'display': case 'dust': case 'stand': case 'watch': case 'listen': case 'freeze': case 'wait': default: break;
    }
    if (act === 'display') this.sound(a, 'display');
    void c;
  }
  /** Where to stand to drink at a pool: from where it is towards the middle, until the water is `deep` m. */
  shore(a, p, deep = 0.12) { const q = Math.atan2(a.z - p[1], a.x - p[0]) + (this.rand() - 0.5) * 1.1, R = (p[2] || 10) + 14; for (let d = R; d > 0; d -= 0.8) { const x = p[0] + Math.cos(q) * d, z = p[1] + Math.sin(q) * d; if (this.deep(x, z) > deep * Math.max(1, a.K.high)) return [x + Math.cos(q) * a.K.long * a.size * (deep > 0.3 ? 0 : 0.75), z + Math.sin(q) * a.K.long * a.size * (deep > 0.3 ? 0 : 0.75)]; } return [p[0] + Math.cos(q) * (p[2] || 8) * 0.8, p[1] + Math.sin(q) * (p[2] || 8) * 0.8]; }
  sound(a, what) { if ((a.away ?? 1e9) < 260) this.onSound?.(a, what); }

  // ---------------------------------------------------------------- living
  /** trucks: [{ x, z, vx, vz, speed, still (s it has stood), horn, own }]; eyes: [[x, z], ...] of whoever is playing; hour, sky ('clear', 'rain'). */
  update(dt, { trucks = [], eyes = [], hour = 9, sky = 'clear' } = {}) {
    dt = Math.min(dt, 0.1); this.t += dt; this.trucks = trucks; this.eyes = eyes; this.hour = hour; if (sky === 'rain' && this.sky !== 'rain') this.thunder = this.t; this.sky = sky;
    for (const h of this.herds) {
      let x = 0, z = 0, n = 0; for (const a of h.all) if (!a.dead) { x += a.x; z += a.z; n++; } if (n) { h.x = x / n; h.z = z / n; }
      h.away = eyes.reduce((m, e) => Math.min(m, hyp(e[0] - h.x, e[1] - h.z)), 1e9); this.breed(h, dt, n);
    }
    for (const a of this.all) this.live(a, dt);
    for (const k of this.kills) k.t += dt;
    if (this.all.some((a) => a.gone)) { this.all = this.all.filter((a) => !a.gone); for (const h of this.herds) h.all = h.all.filter((a) => !a.gone); }
    this.kills = this.kills.filter((k) => !k.of.gone);
    this.ponder();
  }

  /** Young ones are born, where nobody is by, to a mother with none; and grow up. */
  breed(h, dt, n) {
    h.birth -= dt; if (h.birth > 0 || h.away < 90 || !n) return; h.birth = 260 + 420 * this.rand() * KIND[h.kind].slow;
    const want = Object.values(h.of).reduce((p, q) => p + q, 0), ma = h.all.find((a) => !a.dead && (a.role === 'mother' || a.role === 'female') && !h.all.some((o) => o.mother === a && !o.dead));
    if (n < want && (ma || h.all.length)) { const m = ma || h.all[0]; if (m.role === 'female') m.role = 'mother'; const c = this.add(h, 'young', m.x + 1, m.z + 1, 0, [0.4, 0.4, 0.6]); c.mother = m; this.count.born++; }
  }

  live(a, dt) {
    const R = this.rand, K = a.K; a.away = this.eyes.reduce((m, e) => Math.min(m, hyp(e[0] - a.x, e[1] - a.z)), 1e9);
    if (a.dead) { a.dead += dt; if ((a.dead > 200 || (a.kill && a.kill.left <= 0)) && a.away > 70) a.gone = true; if (a.dead > 900) a.gone = true; a.v = 0; return; }
    a.age += dt; const busy = a.v > K.walk * 1.5 ? 3 : 1, slow = K.slow; a.need[0] = Math.min(1, a.need[0] + dt / (520 * (CATS.has(a.kind) ? 1.3 : 1))); a.need[1] = Math.min(1, a.need[1] + dt * (this.hour > 10 && this.hour < 16 ? 1.3 : 1) / 480); a.need[2] = Math.min(1, a.need[2] + dt * busy / 760);
    if (a.role === 'young') { a.size = this.sizeOf(a); if (a.age > 1700 * slow) { a.role = R() < 0.35 ? 'male' : 'female'; a.mother = null; a.size = this.sizeOf(a); this.count.grown++; } }
    // ---- noticing
    a.checked -= dt; if (a.checked < 0) {
      a.checked = a.away < 160 ? 0.35 : 0.9; const [s, seen] = this.notice(a), was = RANK[a.sense], now = RANK[s], same = s === a.sense; a.sense = s; a.seen = seen || a.seen; if (!seen && now === 0) a.seen = null;
      if (!same && (now > was && now >= 2 || (was >= 4 && now < 3 && ['wait', 'warn', 'flee', 'freeze', 'guard', 'hide'].includes(a.act)))) this.ask(a, now >= 5 ? 3 : now >= 3 ? 1.6 : 0.8);
      // (still there, and still too near: it does not settle)
      else if (same && now >= 4 && this.t - a.since > 5 && !a.thinking) this.ask(a, 1.2);
    }
    this.reflex(a);
    if (this.t > a.until && !a.scare) {
      // (over the track: on to where it was going; still at the edge of it: across now, or not yet?)
      if (a.resume && a.act === 'cross') { const r = a.resume; a.resume = null; if (this.t - r.t < 120) { a.act = r.act; a.about = r.about; a.goal = r.goal; a.pace = a.K.walk; a.until = this.t + clamp(hyp(r.goal[0] - a.x, r.goal[1] - a.z) / a.pace + 4, 8, 150); return this.go(a, dt); } }
      if (a.brink && this.t - a.brink.t > 90) a.brink = null;
      this.ask(a, a.brink ? 1 : 0, a.brink ? BRINK : null);
    }
    this.go(a, dt);
  }
  go(a, dt) { a.look = (a.look || 0) - dt; if (a.look < 0 && a.goal) { a.look = 0.5; this.brink(a); } this.move(a, dt); this.doing(a, dt); }

  /** What cannot wait for a thought. */
  reflex(a) {
    if (a.scare && this.t > a.scare) { a.scare = null; this.ask(a, 2); a.until = this.t + 2; }
    const light = a.K.kg < 400;
    for (const t of this.trucks) {
      const dx = a.x - t.x, dz = a.z - t.z, d = hyp(dx, dz); if (d > 15 || t.speed < 2.2) continue;
      const soon = (dx * t.vx + dz * t.vz) / (t.speed * t.speed), off = Math.abs(dx * t.vz - dz * t.vx) / t.speed;                    // (s until it is here; how far to one side)
      if (soon > 0 && soon < (light ? 1.5 : 1.1) && off < 2.6 + a.K.long * a.size && !a.up) { const s = Math.sign(dx * -t.vz + dz * t.vx) || 1; a.scare = this.t + (light ? 1.6 : 1.1); a.goal = [a.x - t.vz / t.speed * s * 12, a.z + t.vx / t.speed * s * 12]; a.pace = a.K.run * (light ? 1 : 0.8); a.reach = 1; a.with = a.target = null; }
    }
    if (a.sense === 'hunternear' && !a.scare && a.seen?.act === 'chase' && a.act !== 'flee' && a.kind !== 'elephant' && a.K.kg < 1200) { const c = a.seen, q = Math.atan2(a.z - c.z, a.x - c.x) + (this.rand() - 0.5) * 0.8; a.scare = this.t + 1.2; a.goal = [a.x + Math.cos(q) * 40, a.z + Math.sin(q) * 40]; a.pace = a.K.run; a.reach = 2; a.with = null; }
  }

  move(a, dt) {
    const K = a.K, T = this.world.trees, still = a.up > 0.05; let gx = null, gz = null, pace = a.pace, reach = a.reach || 1.5;
    if (a.target && !a.scare) { const t = a.target; if (t.dead || t.gone) a.target = null; else { gx = t.x; gz = t.z; reach = (t.kind ? 0.7 : 2.4) + K.long * a.size * 0.8; if (a.act === 'chase') { gx += Math.sin(t.yaw || 0) * (t.v || 0) * 0.35; gz += Math.cos(t.yaw || 0) * (t.v || 0) * 0.35; } } }
    else if (a.goal) { gx = a.goal[0]; gz = a.goal[1]; }
    else if (a.with && !a.with.dead) { const m = a.with, side = (a.seed - 0.5) * 2, back = K.long * (1.0 + a.seed) * (m.size + a.size) * 0.8, s = Math.sin(m.yaw), c = Math.cos(m.yaw); gx = m.x - s * back + c * side * K.long * 1.7; gz = m.z - c * back - s * side * K.long * 1.7; const d = hyp(gx - a.x, gz - a.z); reach = 0.8 + K.long * 0.5; pace = clamp(m.v + (d - reach) * 0.5, K.walk * 0.7, K.run * 0.8); }
    let vx = 0, vz = 0, want = 0;
    if (gx !== null && !still) {
      const dx = gx - a.x, dz = gz - a.z, d = hyp(dx, dz);
      if (d > reach) { vx = dx / d; vz = dz / d; want = Math.min(pace, a.act === 'chase' || a.act === 'flee' || a.scare ? pace : Math.max(0.35 * K.walk, (d - reach * 0.6) * 0.9)); }
      else { if (a.goal && !a.scare) { a.goal = null; if (['go', 'lead', 'cross', 'flee', 'hide', 'search'].includes(a.act)) a.until = Math.min(a.until, this.t + 1 + 2 * this.rand()); } if (a.target) this.arrive(a, a.target); }
      if (want) {
        // round the trees, and clear of each other and of the camp
        const r = K.wide * a.size + 0.25, look = r + 1.4 + a.v * 0.35; let ax = 0, az = 0;
        this.near(this.trunks, a.x, a.z, look + 1, (i) => { const ox = a.x - T.x[i], oz = a.z - T.z[i], q = hyp(ox, oz) || 0.01, m = T.r[i] + r; if (q > m + 1.6 + a.v * 0.3 || (a.act === 'climb' && i === a.tree)) return; const w = clamp((m + 1.6 + a.v * 0.3 - q) / 1.6, 0, 2.2), s = Math.sign(vx * oz - vz * ox) || 1; if (vx * -ox + vz * -oz > -0.2 * q) { ax += w * (ox / q * 0.55 - vz * -s * -0.75); az += w * (oz / q * 0.55 + vx * -s * -0.75); } });
        for (const o of a.herd.all) if (o !== a && !o.dead) { const ox = a.x - o.x, oz = a.z - o.z, q = hyp(ox, oz) || 0.01, m = (K.wide + 0.35 * K.long) * (a.size + o.size) * 1.1; if (q < m) { ax += ox / q * (1 - q / m) * 1.6; az += oz / q * (1 - q / m) * 1.6; } }
        if (this.camp && a.kind !== 'fowl') { const ox = a.x - this.camp[0], oz = a.z - this.camp[1], q = hyp(ox, oz) || 1; if (q < this.camp[2]) { const w = 2.2 * (1 - q / this.camp[2]) + 0.2; ax += ox / q * w; az += oz / q * w; } }
        vx += ax; vz += az; const l = hyp(vx, vz) || 1; vx /= l; vz /= l;
      }
    }
    const small = a.role === 'young' ? 1.25 : 1; let head = a.yaw;
    if (want) head = Math.atan2(vx, vz); else if (a.turnTo !== undefined && a.turnTo !== null) head = a.turnTo;
    const dy = turnTo(a.yaw, head), rate = K.turn * small * (a.v > K.walk * 2 ? 1.5 : 1), turn = clamp(dy * 3, -rate, rate); a.turning += (turn - a.turning) * Math.min(1, dt * 6); a.yaw += a.turning * dt;
    // (it slows to turn; hurries no faster than its legs come up to it; wades slower)
    const wet = this.deepAt = a.away < LEAVE ? this.deep(a.x, a.z) : -1, swim = 0.62 * K.high * a.size, goal = want * clamp(1.15 - Math.abs(dy) * 0.75, 0.12, 1) * (wet > 0.2 ? (a.kind === 'croc' ? 1.9 : clamp(1 - wet / (K.high * a.size) * 0.7, 0.3, 1)) : 1);
    a.v += clamp(goal - a.v, -K.run * 1.6 * dt, K.run * 0.9 * dt); if (a.v < 0.02) a.v = 0;
    a.x += Math.sin(a.yaw) * a.v * dt; a.z += Math.cos(a.yaw) * a.v * dt;
    // (never inside a trunk)
    if (a.v && a.away < LEAVE) this.near(this.trunks, a.x, a.z, 1.8, (i) => { const ox = a.x - T.x[i], oz = a.z - T.z[i], q = hyp(ox, oz) || 0.01, m = T.r[i] + K.wide * a.size * 0.8; if (q < m && !(a.act === 'climb' && i === a.tree)) { a.x += ox / q * (m - q); a.z += oz / q * (m - q); } });
    const g = this.ground(a.x, a.z); a.y = wet > swim ? g + wet - swim : g; a.wet = wet;
    if (a.crossing && a.v) { const [x, z, nx, nz] = a.crossing; if ((a.x - x) * nx + (a.z - z) * nz < -2) { a.crossing = null; this.count.crossed++; } }
    // up a tree, and down again when it has something else to do
    if (a.tree !== null) { const at = hyp(T.x[a.tree] - a.x, T.z[a.tree] - a.z) < T.r[a.tree] + K.long + 0.6, up = a.act === 'climb' || (a.up > 1 && ['rest', 'sleep', 'watch', 'groom', 'browse', 'alarm', 'listen', 'freeze', 'play', 'nurse'].includes(a.act)); if (up && at && !a.goal) a.up = Math.min(a.top, a.up + dt * (a.kind === 'langur' ? 2.4 : 1.6)); else if (!up) a.up = Math.max(0, a.up - dt * 2.4); if (!up && a.up <= 0) a.tree = null; }
    if (a.up > 0.05) a.y = g + a.up;
  }

  /** Come up to what it was after. */
  arrive(a, t) {
    if (a.act === 'charge') { const own = !t.kind; if (own && !a.mock) { this.onHit?.(a, t); } a.target = null; a.v *= 0.3; a.pace = 0; a.until = this.t + 2.5; this.sound(a, 'warn'); return; }
    if (a.act === 'chase') {
      const odds = (t.role === 'young' ? 0.62 : t.K.kg > 150 ? 0.22 : 0.4) * (a.kind === 'tiger' ? 1.1 : a.kind === 'lion' ? 1.25 : a.kind === 'croc' ? 1.5 : 0.9); a.target = null; a.pace = 0;
      if (this.rand() < odds) { t.dead = 0.01; t.up = 0; t.act = 'dead'; const k = { x: t.x, z: t.z, of: t, by: a.herd, left: clamp(t.K.kg * t.size * 0.9, 8, 120), t: 0 }; t.kill = k; this.kills.push(k); this.count.caught++; a.sense = 'kill'; a.seen = k; this.sound(a, 'warn'); this.family(t.herd); this.ask(a, 2, { can: ['eat', 'rest', 'guard'], lean: { '#eat': 20 } }); for (const o of a.herd.all) if (o !== a) this.ask(o, 1, { lean: { '#eat': 8, '#follow': 3 } }); } else { a.until = this.t + 0.5; a.need[2] = Math.min(1, a.need[2] + 0.12); }
    }
  }

  /** What it is at, going on: what it does to its needs, small moves of its own, where it looks. */
  doing(a, dt) {
    // (a calf that looks up and finds its mother walking off goes after her, whatever it was at; the herd's others, the herd)
    if (!a.scare && !a.target && !a.up) {
      const m = a.role === 'young' && a.mother && !a.mother.dead ? a.mother : null, far = m ? 5 + 7 * a.K.wide + (a.act === 'play' ? 6 : 0) : 0;
      if (m && !a.with && hyp(m.x - a.x, m.z - a.z) > far && !['flee', 'hide', 'climb'].includes(a.act)) { a.with = m; a.goal = null; a.pace = a.K.walk; }
      else if (!m && a.role !== 'leader' && !a.goal && !a.with && a.herd.goal && a.herd.goal.until > this.t && ['graze', 'browse', 'forage', 'stand', 'watch', 'dust', 'groom'].includes(a.act) && hyp(a.herd.goal.by.x - a.x, a.herd.goal.by.z - a.z) > 22 + 14 * a.K.wide) { a.with = a.herd.goal.by; }
    }
    const N = a.need, R = this.rand, here = !a.goal, t = this.t - a.since; a.turnTo = null; const at = (p) => Math.atan2(p.x - a.x, p.z - a.z), tick = (i, s) => { if (here) N[i] = Math.max(0, N[i] - dt / s); };
    switch (a.act) {
      case 'graze': case 'forage': case 'browse': tick(0, 70); if (here && a.act !== 'browse' && this.t - a.wander > 3.5 + 4 * a.seed) { a.wander = this.t; const q = a.yaw + (R() - 0.5) * 1.8, d = (1 + 1.6 * R()) * a.K.long; a.goal = [a.x + Math.sin(q) * d, a.z + Math.cos(q) * d]; a.pace = a.K.walk * 0.55; a.reach = 0.4; } if (a.act === 'browse' && here && a.face) a.turnTo = Math.atan2(a.face[0] - a.x, a.face[1] - a.z); if (here && N[0] <= 0) a.until = Math.min(a.until, this.t); break;
      case 'eat': if (here && a.meal) { N[0] = Math.max(0, N[0] - dt / 45); a.meal.left -= dt * 0.7; a.turnTo = at(a.meal); if (a.meal.left <= 0) a.until = this.t; } break;
      case 'drink': tick(1, 9); if (here) { const p = this.spot('water', a.x, a.z); if (p) a.turnTo = Math.atan2(p[0] - a.x, p[1] - a.z); if (N[1] <= 0) a.until = Math.min(a.until, this.t); } break;
      case 'bathe': tick(1, 30); tick(2, 200); break;
      case 'lick': tick(0, 260); break;
      case 'rest': tick(2, 95); break; case 'sleep': tick(2, 60); break;
      case 'nurse': if (a.mate) { const o = a.mate; o.need[0] = Math.max(0, o.need[0] - dt / 18); o.need[1] = Math.max(0, o.need[1] - dt / 18); if (!o.dead && here && hyp(o.x - a.x, o.z - a.z) > a.K.long * 1.2 && RANK[o.sense] < 3) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); o.goal = [a.x + c * a.K.wide * 1.5 + s * a.K.long * 0.25, a.z - s * a.K.wide * 1.5 + c * a.K.long * 0.25]; o.pace = o.K.walk * 1.3; o.reach = 0.35; o.with = null; } } break;
      case 'play': if (here && this.t - a.wander > 1 + a.seed) { a.wander = this.t; const o = a.mate && R() < 0.6 ? a.mate : a.mother || a, q = R() * TAU, d = 2 + 4 * R() * a.K.long; a.goal = [o.x + Math.cos(q) * d, o.z + Math.sin(q) * d]; a.pace = a.K.walk * 2.6; a.reach = 0.6; } break;
      case 'watch': case 'freeze': case 'wait': case 'guard': case 'warn': case 'alarm': case 'listen': if (a.seen && here && (a.act !== 'listen')) { const q = at(a.seen); if (Math.abs(turnTo(a.yaw, q)) > (a.act === 'warn' || a.act === 'guard' ? 0.15 : 0.9)) a.turnTo = q; } break;
      case 'spar': if (a.mate && here) { a.turnTo = at(a.mate); if (hyp(a.mate.x - a.x, a.mate.z - a.z) > 2.6 * a.K.long) { a.goal = [a.mate.x, a.mate.z]; a.pace = a.K.walk; a.reach = 1.55 * a.K.long; } } break;
      case 'groom': if (a.mate && here) a.turnTo = at(a.mate); break;
      case 'charge': case 'chase': case 'stalk': if (!a.target && t > 0.6) a.until = Math.min(a.until, this.t); break;
      case 'climb': if (a.up >= (a.top || 1) - 0.05) tick(2, 160); break;
      default: break;
    }
  }

  /** Everyone, to be there again next time: a herd a line, [role, x, z, age, its three needs]. */
  save() { return this.herds.map((h) => ({ k: h.kind, a: h.all.filter((a) => !a.dead).map((a) => [a.role, Math.round(a.x), Math.round(a.z), Math.round(a.age), ...a.need.map((q) => Math.round(q * 100) / 100)]) })); }
}
const ALL = Object.keys(FOR), BRINK = { can: ['cross', 'wait', 'watch', 'listen', 'guard', 'warn', 'call'], lean: { '#cross': 2.5, '#call': 0.3 } };
