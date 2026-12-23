// The trucks of the people of the world (pure: core/Game.js draws them, the tests drive them): one at most camps, garages,
// mills and cabins, parked, its owner about the place. When their mind says to go for a drive (game/Folk.js Company), they
// walk to it, get in and drive it themselves to where they said (game/Pilot.js, on the game's own physics), look at the
// view a while, and drive home; at the wheel their mind goes on: how to take what is ahead, and what to say about it.
//
// Near you a truck is all physics (about as much work as yours: a millisecond and a half a frame); far off it goes along its way as a
// picture of itself; parked, it sleeps till something touches it.
import { Vehicle, GRAVITY, simulate } from '../physics/Vehicle.js';
import { truckSpec, truckBase } from '../physics/trucks.js';
import { presetBuild } from '../physics/Upgrades.js';
import { Pilot, TAKES, paced } from './Pilot.js';
import { clearWay, hourName } from './Folk.js';
import { DRIVES } from './drives.js';

/** The trucks they have, set up as they would be there, by the kind of country. */
export const FLEET = {
  mud: [['shepherd', 'mudder'], ['hauler', 'mudder']], wood: [['shepherd', 'mudder'], ['hauler', 'mudder']], rock: [['wrangler', 'crawler'], ['bronco', 'crawler']],
  cold: [['drover', 'overland'], ['gecko', 'trail']], coast: [['thar', 'trail'], ['gecko', 'trail']], tea: [['thar', 'trail'], ['mule', 'trail']], town: [['roxx', 'trail'], ['thar', 'trail']],
};
const PAINTS = ['#5d6b52', '#8c2f2f', '#c9a227', '#3d6b8c', '#e6e1d3', '#4a4a4a', '#7a5b3c', '#2f4f3a'];
const plain = (s) => s.toLowerCase().replace(/^the /, '');
const NEAR = 150, FAR = 200, KEEP = 700, MAKE = 330;      // m: all physics within, a picture of itself beyond; kept within, made within
const REST = 70;                                          // s between two drives
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), roll = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/** The buildings where somebody has a truck. */
export const KEEPERS = new Set(['station', 'garage', 'sawmill', 'cabin', 'teafactory']);

/** Whether a truck can stand at (x, z) facing yaw: level, dry, clear of posts, trunks, rocks and buildings. */
export function bay(world, x, z, yaw, landmarks = []) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), t = [], H = [];
  if (world.inBounds && !world.inBounds(x, z, 8)) return false;
  for (const [f, r] of [[2.4, 1.1], [2.4, -1.1], [-2.4, 1.1], [-2.4, -1.1], [0, 0]]) { const px = x + fx * f + fz * r, pz = z + fz * f - fx * r, h = world.height(px, pz); H.push(h); if (world.water(px, pz) > h - 0.05 || world.boulderTop(px, pz) > h + 0.05) return false; }
  if (Math.max(...H) - Math.min(...H) > 0.55 || world.surfaceAt(x, z).name === 'road') return false;
  if (world.treesNear(x, z, 3.4, t).length) return false;
  return !landmarks.some((L) => Math.hypot(L.x - x, L.z - z) < (L.type === 'station' ? 9.5 : L.type === 'sawmill' ? 11 : 7));
}

/** One truck, and whoever's it is. */
export class Ride {
  constructor(id, owner, truck, build, paint, home, dests) {
    this.id = id; this.owner = owner; this.truckId = truck; this.paint = paint; this.home = home; this.dests = dests;
    this.spec = truckSpec(truck, presetBuild(truckBase(truck), build)); this.cfg = this.spec.buildCode;
    this.v = null; this.mode = 'asleep'; this.state = 'home'; this.rider = null; this.pilot = null; this.line = null; this.quiet = 0; this.t = 0; this.carry = 0; this.along = 0; this.speed = 0; this.settle = 0; this.toot = 0; this.drives = 0;
  }

  get x() { return this.v ? this.v.pos.x : this.home.x; }
  get z() { return this.v ? this.v.pos.z : this.home.z; }

  /** By the driver's door, a step off it: [x, z]. */
  door() { const v = this.v, e = this.spec.eye || [0.4, 1.4, 0], sd = Math.sign(e[0]) || 1, a = sd * (this.spec.hull[0].h[0] + 0.6), b = e[2] + 0.1; return [v.pos.x + v.right.x * -a + v.fwd.x * b, v.pos.z + v.right.z * -a + v.fwd.z * b]; }

  wake(world) { if (!this.v) { this.v = new Vehicle(this.spec); this.v.damage.setLevel('cosmetic'); this.v.id = this.id; this.v.place(world, this.home.x, this.home.z, this.home.yaw); this.settle = 0.6; } return this.v; }
}

export class Rides {
  /**
   * world: the game's; graph: route(x0, z0, x1, z1, map) along that map's own tracks (as its drives were proven on); folk(): the people drawn just now (Bystanders); ask, tell, placeOf:
   * as Company has them (null till there is a mind: they drive by what a driver does without thinking). most: how many
   * trucks at once.
   */
  constructor({ world, graph, folk, ask = null, tell = null, placeOf = null, most = 2 }) {
    Object.assign(this, { world, graph, folk, ask, tell, placeOf, most }); this.all = []; this.n = 0; this.next = 0; this.talk = true; this.hold = false; this.used = null; this.trucks = []; this.gone = [];
  }

  /** dt s on. eye: who sees; trucks: yours and your friends' ({ x, z, vx, vz, l, w, pos, quat, vel, spheres, kind }); now: { hour, rain }. */
  update(dt, eye, trucks, now) {
    this.trucks = trucks;
    if ((this.next -= dt) <= 0) { this.next = 0.7; this.muster(eye); }
    const all = [...trucks, ...this.all.filter((r) => r.v).map((r) => this.body(r))];
    for (const r of this.all) this.run(r, dt, eye, all.filter((T) => T.ride !== r), now);
  }

  /** A truck as the others see it. idle: nobody in it, and still; waits: whom for, to get out of its way (Pilot.js whom). */
  body(r) { const v = r.v, B = (r._b ||= { ride: r, l: r.spec.hull[0].h[2], w: r.spec.hull[0].h[0], spheres: v.hullSpheres, id: r.id, kind: r.spec.mass > 3100 ? 'big' : r.truckId === 'mule' ? 'jeep' : 'truck' }); B.x = v.pos.x; B.z = v.pos.z; B.pos = v.pos; B.quat = v.quat; B.vel = v.vel; B.vx = v.vel.x; B.vz = v.vel.z; B.yaw = Math.atan2(v.fwd.x, v.fwd.z); B.idle = !r.rider; B.waits = r.pilot && r.pilot.waited > 1 ? r.pilot.whom : null; return B; }

  /** The trucks of those about: one to a place, made as you come near and let go of behind you. */
  muster(eye) {
    for (const r of [...this.all]) {
      const d = Math.min(Math.hypot(r.x - eye.x, r.z - eye.z), Math.hypot(r.home.x - eye.x, r.home.z - eye.z));
      if (d > KEEP || (this.used && r.truckId === this.used && r.state === 'home' && !r.rider && d > 60)) this.drop(r);
    }
    if (this.all.length >= this.most) return;
    let best = null, least = MAKE;
    for (const p of this.folk()) {
      if (p.stay || p.job === 'waiting' || p.job === 'seller' || p.riding || p.noRide || !KEEPERS.has(p.by.split(' ')[0]) || !DRIVES[p.region]?.[p.by] || this.all.some((r) => r.owner === p || Math.hypot(r.home.x - p.home.x, r.home.z - p.home.z) < 45)) continue;
      const d = Math.hypot(p.home.x - eye.x, p.home.z - eye.z); if (d < least) { least = d; best = p; }
    }
    if (best) this.give(best);
  }

  /** A truck for someone: parked by them, where one would be. */
  give(p) {
    const P = this.placeOf(p), L = (p.marks || []).filter((l) => Math.hypot(l.x - p.home.x, l.z - p.home.z) < 40), fleet = FLEET[P.land].filter(([t]) => t !== this.used), k = roll(p.home.x, p.home.z, 5);
    const [truck, build] = fleet[Math.floor(k * fleet.length)], where = this.bayFor(p, L);
    if (!where) { p.noRide = !this.trucks.some((T) => Math.hypot(T.x - p.home.x, T.z - p.home.z) < 25); return null; }       // (yours in the way: later)
    const dests = (p.beacons || []).filter((b) => DRIVES[p.region][p.by].includes(b.name));
    if (!dests.length) { p.noRide = true; return null; }
    const r = new Ride(5000 + this.n++, p, truck, build, PAINTS[Math.floor(roll(p.home.x, p.home.z, 9) * PAINTS.length)], where, dests);
    r.wake(this.world); p.ride = r; this.all.push(r); return r;
  }

  bayFor(p, L) {
    for (let i = 0; i < 60; i++) {
      const a = p.home.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42, d = 6 + Math.floor(i / 12) * 3.2, x = p.home.x + Math.sin(a) * d, z = p.home.z + Math.cos(a) * d;
      for (const yaw of [p.home.yaw + 1.2, p.home.yaw - 1.2, p.home.yaw]) if (bay(this.world, x, z, yaw, L) && clearWay(this.world, [p.home.x, p.home.z], [x + Math.sin(a) * -2.6, z + Math.cos(a) * -2.6]) && !this.all.some((r) => Math.hypot(r.x - x, r.z - z) < 6) && !this.trucks.some((T) => Math.hypot(T.x - x, T.z - z) < 8)) return { x, z, yaw };
    }
    return null;
  }

  drop(r) { this.out(r, true); r.owner.ride = null; this.all.splice(this.all.indexOf(r), 1); this.gone.push(r); }

  /** Whether someone could go for a drive just now (nobody sets off while you are in a race: hold; and once home they stay a while). */
  ready(p) { const r = p.ride; return !!r && !this.hold && (!r.drives || r.t > REST) && r.state === 'home' && !r.rider && r.mode === 'asleep' && Math.hypot(r.x - p.x, r.z - p.z) < 26 && clearWay(this.world, [p.x, p.z], r.door()); }

  /** What they call a place they drive to: as they do when they talk of it (Mind.js placeOf), or its own name. */
  called(p, b) { const has = ['SPOT', 'HILL', 'FORD'].flatMap((k) => this.placeOf(p)[k] || []).find((n) => plain(b.name).includes(plain(n))); return has || b.name.replace(/^The /, 'the '); }

  /** Where they might go now: not where they have just been, if there is anywhere else. */
  choices(r) { return r.dests.length > 1 ? r.dests.filter((b) => b !== r.to) : r.dests; }

  /** The place names for someone who says they are off for a drive: only ones they would drive to, so that what they say is what they do. */
  reach(p, place) {
    const all = this.choices(p.ride).map((b) => this.called(p, b)), out = { ...place };
    for (const k of ['HILL', 'SPOT', 'FORD']) { const has = [place[k] || []].flat().filter((n) => all.includes(n)); out[k] = has.length ? has : all; }
    return out;
  }

  /** What they said they would do: off to `name` (one of their places; any, if it is none of them). True if they go. */
  go(p, name = '') {
    const r = p.ride; if (!this.ready(p)) return false;
    const all = this.choices(r), to = all.find((b) => name && plain(name).includes(plain(this.called(p, b)))) || all[Math.floor(p.rand() * all.length)];
    const [x, z] = r.door(); r.to = to; r.state = 'boarding'; r.t = 0;
    p.begin('drive', { secs: 60, goal: { x, z, yaw: Math.atan2(r.x - x, r.z - z) } });
    return true;
  }

  /** Into the truck and away. */
  aboard(r) {
    const p = r.owner; r.rider = p; p.riding = r; p.mate = null; p.line = null; p.heard = null; r.state = 'out'; r.drives++; this.way(r, r.to);
  }

  /** Out of it, by the door. */
  out(r, away = false) {
    const p = r.rider; if (!p) return;
    r.rider = null; p.riding = null; r.pilot = null; r.line = null;
    if (away) { p.x = p.home.x; p.z = p.home.z; } else { const [x, z] = r.door(); p.x = x; p.z = z; }
    p.speed = 0; p.fleeing = 0; p.post = { ...p.home }; p.act = 'drive'; p.begin('drive', { secs: 0.4 }); p.greeted = true;
  }

  /** The way to a place, and someone to drive it. */
  way(r, to) {
    const v = r.v, R = this.graph.route(v.pos.x, v.pos.z, to.x, to.z, r.owner.region), pts = R.points;
    // (it ends on the track by the place, not across country to it)
    if (pts.length > 4 && r.state === 'out') pts.pop();
    r.pilot = new Pilot(v, this.world, pts, { road: (i) => { const w = r.pilot.way[i]; return this.world.surfaceAt(w[0], w[1]).name === 'road'; } });
    r.mode = 'awake'; r.settle = 0; r.asked = false; r.along = 0; v.dt.start?.();
  }

  run(r, dt, eye, others, now) {
    const v = r.v, w = this.world, d = Math.hypot(v.pos.x - eye.x, v.pos.z - eye.z), p = r.owner; r.t += dt; r.quiet -= dt; r.toot = Math.max(0, r.toot - dt);
    if (r.line && (r.line.left -= dt) <= 0) r.line = null;
    if (r.state === 'boarding') {
      if (p.act !== 'drive') { r.state = 'home'; return; }                        // (something else came up)
      if (p.fleeing > 0) { p.left = Math.max(p.left, 30); return; }                // (made to jump aside: then on to it)
      if (Math.hypot(p.x - p.post.x, p.z - p.post.z) < 0.3 && p.speed < 0.2) { if (r.mode !== 'asleep') return; this.aboard(r); } else if (r.t > 45) { r.state = 'home'; p.begin('look'); }
      return;
    }
    if (!r.rider) {
      // (parked: asleep, unless something is about to touch it)
      const touched = others.some((T) => Math.hypot(T.x - v.pos.x, T.z - v.pos.z) < 7 && Math.hypot(T.vx, T.vz) > 0.4);
      if (touched) r.settle = 1.5;
      if (r.settle > 0) { r.settle -= dt; r.mode = 'awake'; this.physics(r, dt, others, { throttle: 0, brake: 0, steer: 0, handbrake: 1, hold: 0.9 }); } else r.mode = 'asleep';
      return;
    }
    // where they are is where their truck is
    p.x = v.pos.x; p.z = v.pos.z; p.speed = 0;
    if (r.state === 'there') {
      this.physics(r, dt, others, { throttle: 0, brake: 0, steer: 0, handbrake: 1, hold: 0.9 }, d > FAR);
      if (r.t > r.stay) { r.state = 'back'; this.way(r, r.home); }
      return;
    }
    if (d > FAR && r.mode !== 'picture') { r.mode = 'picture'; r.along = r.pilot.way[r.pilot.at][2]; r.speed = Math.max(0, v.vel.dot(v.fwd)); } else if (d < NEAR && r.mode === 'picture') this.real(r);
    if (r.mode === 'picture') { this.glide(r, dt); } else {
      const P = r.pilot, c = P.drive(dt, this.folk().filter((q) => q !== p && !q.riding), others);
      this.physics(r, dt, others, c);
      if (P.horn > 0.45) r.toot = 0.5;
      if (P.news) { P.news = false; this.think(r, d, others, now); }
      // (lost: on its roof, or fast for good. Out of your sight it is put right a little further on; in it, after a good while)
      if (P.lost > (d > 70 ? 6 : 40)) { P.at = Math.min(P.way.length - 2, P.at + 6); this.real(r, true); }
      // (the track is shut by somebody who will not move: home again, or parked here if home is just there)
      if (P.waited > 20 && r.state === 'out') { r.state = 'back'; this.way(r, r.home); } else if (P.going === 'there' || (P.waited > 20 && r.state === 'back' && P.left < 25)) this.arrive(r);
    }
    if (r.mode === 'picture' && r.along >= r.pilot.way.at(-1)[2] - 2) this.arrive(r);
  }

  arrive(r) {
    if (r.state === 'out') { r.state = 'there'; r.t = 0; r.stay = 22 + 30 * r.owner.rand(); return; }
    // home: parked where they stop, and out they get
    r.state = 'home'; r.t = 0; r.home = { x: r.v.pos.x, z: r.v.pos.z, yaw: Math.atan2(r.v.fwd.x, r.v.fwd.z) }; r.settle = 1.5; r.v.dt.setRange?.(false, 0); this.out(r);
  }

  physics(r, dt, others, c, still = false) {
    const v = r.v; if (still) { v.vel.set(0, 0, 0); return; }
    v.others = others.filter((T) => T.spheres && Math.hypot(T.x - v.pos.x, T.z - v.pos.z) < 12); r.carry = simulate(v, c, this.world, Math.min(dt, 0.05), r.carry, 24); r.ctrl = c;
  }

  /** Far off: along the way at the pace they would keep, set on the ground as it lies. */
  glide(r, dt) {
    const P = r.pilot, way = P.way, end = way.at(-1)[2];
    let i = Math.max(0, P.at); while (i < way.length - 2 && way[i + 1][2] < r.along) i++;
    P.at = i; const a = way[i], b = way[Math.min(way.length - 1, i + 1)], c = way[Math.min(way.length - 1, i + 3)], k = clamp((r.along - a[2]) / Math.max(0.1, b[2] - a[2]), 0, 1), x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
    const yaw = Math.atan2(c[0] - x, c[1] - z), on = this.world.surfaceAt(x, z).name, bend = Math.abs(Math.atan2(Math.sin(yaw - (r.yaw ?? yaw)), Math.cos(yaw - (r.yaw ?? yaw))));
    const want = Math.min(on === 'road' ? 13 : on === 'mud' ? 4.2 : 7.5, bend > 0.05 ? 5 : 99, Math.sqrt(4 * Math.max(0.2, end - r.along))); r.speed += clamp(want - r.speed, -3 * dt, 1.8 * dt); r.along += r.speed * dt; r.yaw = (r.yaw ?? yaw) + Math.atan2(Math.sin(yaw - (r.yaw ?? yaw)), Math.cos(yaw - (r.yaw ?? yaw))) * Math.min(1, dt * 4);
    const v = r.v; v.place(this.world, x, z, r.yaw); v.vel.copy(v.fwd).scale(r.speed); for (const w of v.wheels) { w.angle = (w.angle || 0) + r.speed / r.spec.tyre.radius * dt; w.omega = r.speed / r.spec.tyre.radius; } r.ctrl = { throttle: 0.3, brake: 0 };
  }

  /** From a picture of itself to the real thing, where it is and going as it was. */
  real(r, still = false) {
    const P = r.pilot, v = r.v, w = P.way[P.at], q = P.way[Math.min(P.way.length - 1, P.at + 2)], sp = still ? 0 : r.speed; r.mode = 'awake';
    v.place(this.world, w[0], w[1], Math.atan2(q[0] - w[0], q[1] - w[1])); v.vel.copy(v.fwd).scale(sp); for (const k of v.wheels) k.omega = sp / r.spec.tyre.radius;
    const D = v.dt; if (!D.electric) { let g = 1; const out = sp / r.spec.tyre.radius * D.axleGear; while (g < D.t.gears.length && out * D.t.gears[g - 1] * 9.55 > 0.6 * (D.e.redline || 5000)) g++; D.gear = g; D.wEngine = Math.max(out * D.t.gears[g - 1], D.e.idleRpm / 9.55 || 80); }
    P.lost = 0; P.tries = 0; P.slow = 0; P.turning = null; P.going = 'rolling'; P.bias = P.side = 0; P.news = true;
  }

  /** What is ahead put to their mind: how to take it, and whether to say something. */
  async think(r, d, others, now) {
    const P = r.pilot, p = r.owner; if (!this.ask || r.asked) return;
    const key = P.going === 'rolling' ? P.ahead : P.going, you = others.find((T) => !T.ride && Math.hypot(T.x - r.x, T.z - r.z) < 45), hush = !this.talk || d > 40 || (P.going === 'rolling' && r.quiet > 0), place = this.placeOf(p);
    const m = { me: p.name || p.id, job: p.job || 'traveller', land: place.land, time: hourName(now.hour), sky: now.rain ? 'rain' : 'clear', truck: !you ? 'none' : Math.hypot(you.vx, you.vz) > 2 ? 'passing' : 'stopped', rig: you ? you.kind || 'truck' : 'none', dirt: 'clean', dmg: 'fine', with: 'alone', last: P.was || 'cruise', turn: 0, heard: null, ahead: P.ahead === 'folk' || P.ahead === 'rival' || P.going === 'rolling' ? P.ahead : ['open', 'mire', 'climb', 'ledge', 'water'].includes(P.ahead) ? P.ahead : 'open', going: P.going };
    r.asked = true;
    try {
      const names = this.names(r, place), th = await this.ask(m, { can: TAKES[key], hush, without: ['FORD', 'HILL', 'BOG', 'SPOT', 'HOME', 'OTHER'].filter((k) => !names[k]) });
      if (!th || r.pilot !== P) return;
      if (P.decide(th.act)) { P.was = th.act; this.thoughts = (this.thoughts || 0) + 1; }
      if (th.words.length) { const text = this.tell(p, th.words, null, names); r.line = { text, left: clamp(1.8 + text.length * 0.06, 2.6, 6.5) }; r.quiet = 9 + 12 * p.rand(); }
    } finally { r.asked = false; }
  }

  /** The place names for what they say at the wheel: where they are bound. */
  names(r, place) { const to = r.state === 'back' ? place.HOME : this.called(r.owner, r.to); return { ...place, SPOT: [to], HILL: [to], FORD: [to] }; }
}
