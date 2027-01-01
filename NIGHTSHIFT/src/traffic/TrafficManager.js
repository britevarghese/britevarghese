// TrafficManager: lightweight civilian traffic AI on the lane graph. Intelligent-driver-model
// car following, traffic lights, turns, lane changes, reaction to the player (brake, honk,
// get knocked), distance-based spawning/despawning and simplified far-traffic updates.
import { Brain, pace, gapWanted, nerveOf, KIND } from '../ai/Brain.js';
import { foot, edge, WIN, NEAR, CELL, ALAT, VTOP } from '../ai/Driver.js';
import * as THREE from 'three';
import { LaneGraph } from './LaneGraph.js';
import { clamp, lerp, rng } from '../core/util.js';
import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { obbOverlap } from '../physics/Collision.js';
import { bus } from '../core/EventBus.js';
import { Overtake } from './Overtake.js';
import { TRAFFIC_VEHICLES } from '../vehicles/VehicleCatalog.js';
import { axlesOf } from '../vehicles/Axles.js';
import { plateFor, plateRange } from '../vehicles/Plates.js';
import { nameFor, nameRange } from '../vehicles/Names.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b);   // (Math.hypot returned a fresh boxed number each call: garbage every frame)

export const TYPE_SPECS = {
  sedan: { w: 1.84, l: 4.88, mass: 1500, weight: 30 },
  hatch: { w: 1.75, l: 4.05, mass: 1150, weight: 20, needs: 'hatch' },
  suv: { w: 1.93, l: 4.82, mass: 2400, weight: 22 },
  van: { w: 1.99, l: 5.9, mass: 2500, weight: 13 },
  truck: { w: 2.1, l: 7.0, mass: 7500, weight: 10, bigRoads: true },
  bus: { w: 2.55, l: 11.5, mass: 11000, weight: 7, bigRoads: true },
  // Kerala (kl): autorickshaws everywhere, Marutis, SUVs, Tata Aces, lorries, KSRTC and private buses
  // (an auto is yellow, some newer than others; the electric ones green, blue or white)
  auto: { w: 1.3, l: 2.64, mass: 450, weight: 30, kl: true, colors: [0xdca012, 0xe4aa14, 0xd29408, 0xe8b83a, 0xc98d10, 0xdda828, 0xd89a0a, 0xeab020, 0xcf9a30, 0x2f8f4c, 0x2f72b8, 0xe4e6e0] },
  // (colours as they are on the road there: getting on for half white, then silver and greys, the odd red or blue)
  m800: { w: 1.44, l: 3.34, mass: 700, weight: 9, kl: true, colors: [0xe6e6e2, 0xe6e6e2, 0xa9adb0, 0x8f1410, 0x1b3f86, 0x5f6a72, 0x7a6a4a, 0x21402c] },
  dzire: { w: 1.735, l: 3.995, mass: 1000, weight: 16, kl: true, colors: [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xeeeeea, 0xb2b6ba, 0xb2b6ba, 0x5a5e63, 0x8e1512, 0x0d2f63, 0x3c2a20] },
  brezza: { w: 1.79, l: 3.995, mass: 1250, weight: 10, kl: true, colors: [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xb2b6ba, 0x55595e, 0x9a1614, 0x123a78, 0x4a3022] },
  ertiga: { w: 1.735, l: 4.395, mass: 1200, weight: 8, kl: true, colors: [0xeeeeea, 0xeeeeea, 0xeeeeea, 0xb2b6ba, 0x54585e, 0x5a1420, 0x12305e, 0x1a1b1d] },
  scorpio: { w: 1.92, l: 4.66, mass: 1900, weight: 7, kl: true, colors: [0xeeeeea, 0xeeeeea, 0x141517, 0x141517, 0x8d9195, 0x6a1518, 0x1f3a26] },
  thar: { w: 1.82, l: 3.985, mass: 1700, weight: 4, kl: true, colors: [0x8a1212, 0x121315, 0xe6e6e2, 0x7f8488, 0x25566a, 0x8a7858, 0x26382a] },
  minitruck: { w: 1.5, l: 3.8, mass: 1100, weight: 7, kl: true, colors: [0xe8e8e4, 0xe8e8e4, 0xe8e8e4, 0x1c4f9a, 0xc9a21a] },
  bolero: { w: 1.745, l: 3.995, mass: 1615, weight: 7, kl: true, colors: [0xffffff, 0xffffff, 0xd8dade, 0xc8c0ae] },
  // two-wheelers: ride by the kerb, filter past slow traffic, lean into the bends
  scooty: { w: 0.71, l: 1.86, mass: 185, weight: 34, kl: true, bike: true, colors: [0xeceae4, 0xeceae4, 0x6d7276, 0x16181a, 0x1f4f8f, 0x8e1420, 0x5a1a2c, 0xb9c3c8, 0x2d6a78, 0xc8a02c, 0x3c4046] },
  scooter: { w: 0.75, l: 1.85, mass: 190, weight: 8, kl: true, bike: true, colors: [0x9c1218, 0xe8e8e4, 0x16181a, 0x7d8388, 0x1d3f7a, 0x5a1424, 0x2b6f78, 0xc9a227, 0x4a4f55, 0xb8c4c0, 0x6b2f1c, 0x2f5a3a] },
  commuter: { w: 0.78, l: 2.04, mass: 210, weight: 26, kl: true, bike: true, colors: [0x1a1a1a, 0xb01818, 0x1a3a8a, 0x6a6a6a, 0xe8e8e8] },
  bullet: { w: 0.8, l: 2.15, mass: 195, weight: 10, kl: true, bike: true, colors: [0x101113, 0x101113, 0x6e0d12, 0x2c3a28, 0x1c2f55, 0x8f9290, 0x6a5a40, 0xa01a12] },
  streetbike: { w: 0.78, l: 2.0, mass: 210, weight: 14, kl: true, bike: true, colors: [0x15161a, 0x1c3c86, 0xa81414, 0x2f6a34, 0xd8dad8, 0x4a4d52] },
  lorry: { w: 2.5, l: 8.6, mass: 9000, weight: 5, kl: true, bigRoads: true, colors: [0xb4481a, 0x8c2014, 0x20508c, 0x2a6a3c, 0xc48a18, 0x6e3c1c, 0x1f6a72, 0xa86a2a] },
  ksrtc: { bus: true, w: 2.5, l: 10.8, mass: 11000, weight: 5, kl: true, bigRoads: true, livery: true },
  // (the state's rule for private buses: blue on the country routes, green in the towns, maroon for the limited-stop ones)
  pvtbus: { bus: true, w: 2.4, l: 9.5, mass: 10000, weight: 7, kl: true, bigRoads: true, colors: [0x3f86c4, 0x3f86c4, 0x3a7ab8, 0x4a92cc, 0x3f9a50, 0x4aa65a, 0x74161e, 0x6a1a22] },
  pvtbus2: { bus: true, w: 2.5, l: 10.6, mass: 10500, weight: 0, kl: true, bigRoads: true, colors: [0x1f6fd0, 0xc81e1e, 0x1a9a4a, 0xf0f0f0, 0xe07a10, 0x7a2ab0, 0xe8c020] },   // (its model's front end is broken: kept out of the traffic)
};
export const TRAFFIC_COLORS = [0x9aa0a8, 0x2a2d33, 0xe8e8e6, 0x5a1a1a, 0x1c2e4a, 0x3a3f36, 0xb8b0a0, 0x6a6e74, 0x0e0f11, 0x8a2a1a, 0x2a4a6a, 0xd8d0c0];
const _hd = new Float64Array(24), _kp = new Float64Array(24), _dir = new THREE.Vector3(), _pa = { x: 0, z: 0 }, _pb = { x: 0, z: 0 }, _ghost = { x: 0, z: 0, yaw: 0, spec: null }, _ghost2 = { x: 0, z: 0, yaw: 0, spec: { w: 1.8, l: 4.4 } };
const KL_WEIGHT = Object.values(TYPE_SPECS).reduce((a, s) => a + (s.kl ? s.weight : 0), 0);
// what each kind goes at at most of its own accord, m/s, from the slowest of them to the briskest: an auto is flat out at 40, a loaded lorry grinds along, a car would do 60. (All drove at the road's own speed, one like the other, and there was nothing to overtake)
const PACE = { auto: [8.4, 11], lorry: [8.2, 11.2], truck: [8.5, 11.5], minitruck: [9.5, 13], scooter: [9, 12.5], scooty: [9.5, 14], ksrtc: [11.5, 15.5], pvtbus: [12.5, 17], pvtbus2: [12.5, 17], m800: [11, 17], commuter: [11, 17] };
const BUS_COLORS = [0xd8b020, 0x2a6ab0, 0xe0e0e0], DUST = new THREE.Color(0x9c8a6e);

const tmp = {}, _ax = {}, EMPTY = [], byS = (a, b) => a.s - b.s;

export class TrafficCar {
  constructor(id, type, color) {
    this.id = id; this.type = type;
    const sp = TYPE_SPECS[type];
    this.spec = sp;
    this.color = new THREE.Color(color);
    this.path = null; this.s = 0; this.v = 0; this.brake = 0; this.spin = 0;
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.lat = 0;          // lateral offset (lane change blend)
    this.state = 'drive';  // drive | knocked | wreck
    this.next = null;
    // who's at the wheel: how old, how bold; how fast they like to go, how close, when they'll turn (ai/Brain.js)
    const u = Math.random(), hired = /auto|lorry|truck|bus|ksrtc/.test(type), a = hired ? 25 + u * 34 : sp.bike ? 19 + u ** 1.6 * 46 : 23 + u ** 1.3 * 55;
    this.drv = { age: Math.round(a), sex: !hired && Math.random() < (type === 'scooty' ? 0.7 : type === 'scooter' ? 0.15 : sp.bike ? 0 : 0.16) ? 'f' : 'm', seed: Math.floor(Math.random() * 1e9) };
    // (somebody behind them: a wife, a sister, a friend)
    this.drv.with = sp.bike && Math.random() < 0.3 ? (type === 'streetbike' ? 'm' : type === 'commuter' ? (Math.random() < 0.6 ? 'f' : 'm') : 'f') : null; this.kind = sp.bike ? KIND.bike : /auto/.test(type) ? KIND.auto : /bus|ksrtc/.test(type) ? KIND.bus : /lorry|truck/.test(type) ? KIND.lorry : KIND.car;
    this.speedFactor = (sp.bike ? 1.1 : 0.955) * pace(this.drv);
    this.thinkT = Math.random() * 0.2; this.netA = this.aS = 0; this.vE = 30; this.g1 = this.g2 = 60; this.dv1 = this.dv2 = 0; this.turnM = 0.8; this.turnT = 0;
    this.honk = 0; this.laneChangeCD = 3 + Math.random() * 5; this.meetO = 0; this.mindT = 0; this.itch = 0; this.ot = null; this.otT = 0; this.otWait = 0; this.otP = 0; this.hurry = /pvtbus/.test(type) ? 0.7 + Math.random() * 0.3 : Math.random(); { const P = PACE[type]; this.vTop = P ? P[0] + (P[1] - P[0]) * (Math.random() * 0.7 + this.hurry * 0.3) : 40; }
    this.knockT = 0; this.nearMissDone = false;
    // (everything the driving gives a car, given here: added as they came - each a new shape, and a fraction stored in
    // one that had held nothing yet boxed a new number every time - the cars' driving made the most garbage of any part
    // of a frame's work)
    this.latT = 0; this.passT = 0; this.passLat = 0; this.dodgeT = 0; this.dodgeLat = 0; this.passSlow = 0; this.dwell = 0; this.pullAt = 0; this.stuckT = 0;
    this.blockT = 0; this.heldT = 0; this.wedgeT = 0; this.backT = 0; this.closeT = 0; this.meetT = 0; this.giveT = 0; this.yieldT = 0; this.squeezeT = 0; this.filterT = 0; this.gapNow = 0; this.acc = 0; this.dist = 0;
    this.lod = 0; this.wheelR = 0; this.drawn = 0; this.fall = 0; this.slope = 0; this.kinT = 0; this.offT = 0; this.steer = 0;
    this.pulled = false; this.parked = false; this.riderOff = false; this.footDown = false; this.arriving = false;
    this.ckWait = false; this.ckHold = false; this.jamGo = false; this.jamHold = false; this.jamWait = 0; this.ringN = 0; this.wayT = 0; this.placed = false;
    this.phys = null; this.wy = null; this.dest = null; this.incident = null; this.lastStop = null; this.pullPath = null; this.why = null; this.whyCar = null;
    // proxy for impulse resolution with VehiclePhysics.resolvePair
    this.s2 = { x: 0, z: 0, vx: 0, vz: 0, yawRate: 0, damage: 0, yaw: 0 };
    this.p = { mass: sp.mass, inertia: sp.mass * (sp.l * sp.l + sp.w * sp.w) / 12, hx: sp.w / 2, hz: sp.l / 2 };
  }
  get s_() { return this.s2; }
  obb() {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), d = this.downK(); if (!d) return { cx: this.x, cz: this.z, hx: this.p.hx * 0.95, hz: this.p.hz * 0.97, cos: c, sin: s };
    return { cx: this.x - c * d, cz: this.z + s * d, hx: 0.58, hz: this.p.hz * 0.97, cos: c, sin: s };
  }
  // a two-wheeler lying on its side takes up the road beside its wheels, a metre of it, not where it stood: how far over to the right its middle is
  downK() { return this.riderOff && !this.upright && this.spec?.bike ? Math.sin(this.roll || 0) * 0.5 : 0; }
}

// how far a vehicle on this lane can move over toward the kerb and still have its wheels on the road (Kerala lanes:
// lane 0 is the kerb lane; its centre is (lanes - 0.5) lane widths from the road's centre line, one-way roads centred)
function kerbRoom(path) {
  const e = path.edge, per = path.lanes || e?.type?.lanes || 1;
  if (!e?.hw) return 0.6;
  const off = e.one ? Math.abs((path.laneIndex || 0) - (per - 1) / 2) * 3.2 : (per - (path.laneIndex || 0) - 0.5) * 3.2;
  return Math.min(path.tight ? 0.4 : 9, Math.max(0, e.hw - off - 1.0));
}

// how far a vehicle on this lane can move over to the right (out round something stopped in the lane) and keep its
// wheels on the road
function passRoom(path, c) {
  const e = path.edge, per = path.lanes || e?.type?.lanes || 1;
  if (!e?.hw) return 2.6;
  const left = e.one ? ((per - 1) / 2 - (path.laneIndex || 0)) * 3.2 : (per - (path.laneIndex || 0) - 0.5) * 3.2;   // (the lane's line, left of the road's middle)
  return Math.max(0, left + e.hw - c.spec.w / 2 - 0.2);
}

// how busy a road is, by its class (0: the highway ... 3: a town's main road, 5 and more: lanes between houses)
const BUSY = [5, 5, 4.4, 3.6, 2, 1, 0.6, 0.4];

// (and most of all on the way you're going: evenly round you, a dozen cars left the road in front of you empty)
const ahead = (k) => (k > 0.8 ? 5 : k > 0.4 ? 1.8 : k > -0.3 ? 0.9 : 0.5);

// at something that lies in the road: who's coming by it (which way, since when, when last), who on the other side waits, who has asked to be let by
const newTurn = () => ({ t: -9, since: 0, want: -9, dx: 0, dz: 0, car: null, ask: 1e9, askT: -9, ax: 0, az: 0 }), turnOf = (o) => { const q = o.incident || o; return q.turnBy ||= newTurn(); };

// one behind another round a bend, by the road's length between them: their corners need more than that, long ones above all (two buses in Taliparamba stood half a metre in each other)
const bend = (c, o) => { const t = Math.abs(Math.sin(c.yaw - o.yaw)); return t < 0.2 || Math.cos(c.yaw - o.yaw) < 0 ? 0 : t * (c.spec.w + o.spec.w) / 2 * (c.spec.l > 7 || o.spec.l > 7 ? 0.95 : 0.4); };
export class TrafficManager {
  constructor(world, preset, renderer) {
    this.world = world;
    this.graph = world.kerala ? world.lanes : new LaneGraph(world.layout); // Kerala: lanes stream with the map tiles
    this.cars = [];
    this.preset = preset;
    this.renderer = renderer; // TrafficRenderer (optional)
    this.R = rng(777);
    this.nextId = 1;
    this.frame = 0;
    this.enabled = true;
    this.density = 1; this.quiet = 1;   // (quiet: how much of it there is while something's up in town: story/Heist.js)
    this.renderList = [];
    // multiplayer: other players whose traffic we simulate too ({x, z}), and, when another player's game
    // runs the shared traffic, a source of their cars (then we only render them)
    this.foci = [];
    this.remote = null;
  }

  get over() { return (this._over ||= new Overtake(this)); }
  setRenderer(r) { this.renderer = r; }
  // (at least enough of them that a road is never empty for long)
  get maxCars() { return this.density <= 0 ? 0 : Math.max(this.world.kerala ? Math.min(this.quiet < 1 ? 4 : 9, this.preset.traffic) : 0, Math.round(this.preset.traffic * this.density * this.quiet * Math.min(1.8, 1 + 0.45 * this.foci.length))); }

  pickType(lane) {
    const R = this.R;
    let total = 0;
    const kl = !!this.world.kerala;
    const big = lane.edge.cls !== undefined ? lane.edge.cls <= 4 : lane.edge.type.lanes > 1;
    const types = Object.entries(TYPE_SPECS).filter(([t, s]) => !!s.kl === kl && !(s.bus && this.buses) && (!s.bigRoads || big) && (!(s.needs || s.kl) || this.renderer?.types?.[t]));
    for (const [, s] of types) total += s.weight;
    // (while the models are still coming in: not the whole street full of the one or two that are here, the rest later)
    const all = kl ? KL_WEIGHT : total;
    if (total < all * 0.6) { const [t] = types[Math.floor(R() * types.length)] || []; return t && this.cars.filter((c) => c.type === t).length < 2 ? t : null; }   /* (two of each: four of each and the street was full of cars before the first two-wheeler was there, for as long as one stayed) */
    let r = R() * total;
    for (const [t, s] of types) { r -= s.weight; if (r <= 0) return t; }
    return this.world.kerala ? 'auto' : 'sedan';
  }

  spawnNear(px, pz, rMin, rMax, forward, dynamic = EMPTY) {
    const R = this.R;
    const lanes = this.graph.lanesNear(px, pz, rMin, rMax).filter((l) => !l.quiet);
    if (!lanes.length) return null;
    // (where the traffic is: on the big roads, by how much road there is, and sooner near than far. Any lane was as likely
    // as any other - a dozen cars were spread over every back lane for 240 m round, and the main road lay empty)
    let sum = 0; const Wt = this._lw || (this._lw = []); Wt.length = 0;
    for (const l of lanes) { const m = l.pts[l.pts.length >> 1], d = hyp(m[0] - px, m[1] - pz), c = l.edge?.cls; sum += (c === undefined ? 1 : BUSY[Math.min(BUSY.length - 1, c)]) * Math.min(l.length, 160) * (d < 130 ? 1.7 : 1) * (forward ? ahead(((m[0] - px) * forward.x + (m[1] - pz) * forward.z) / (d || 1)) : 1); Wt.push(sum); }
    for (let attempt = 0; attempt < 6; attempt++) {
      const x = R() * sum; let li = 0; while (li < Wt.length - 1 && Wt[li] < x) li++;
      const lane = lanes[li];
      const s = R() * lane.length;
      lane.sample(s, tmp);
      const d = hyp(tmp.x - px, tmp.z - pz);
      if (d < rMin || d > rMax) continue;
      // avoid spawning right in front of the camera view if close
      if (forward && d < rMin + 40) { const dot = ((tmp.x - px) * forward.x + (tmp.z - pz) * forward.z) / d; if (dot > 0.5) continue; }
      if (lane.cars.some((c) => Math.abs(c.s - s) < 14)) continue;
      // (nor near a patrol car, a racer, another player's car, further off the faster it's going: made right in front of
      // one, a car was run into at 40-60 km/h before the driver behind could even brake. Nor onto a car on another lane)
      if (dynamic.some((v) => { const q = v.physics.s; return hyp(q.x - tmp.x, q.z - tmp.z) < 14 + 2.5 * hyp(q.vx, q.vz); })) continue;
      if (this.cars.some((c) => Math.abs(c.x - tmp.x) < 2.5 && Math.abs(c.z - tmp.z) < 2.5)) continue;
      const type = this.pickType(lane); if (!type) return null;
      const car = this._own(new TrafficCar(this.nextId++, type, 0xffffff), tmp.x, tmp.z);
      car.path = lane; car.s = s; car.v = lane.speed * 0.7;
      lane.cars.push(car);
      this._place(car); this._suits(car);
      this.cars.push(car);
      return car;
    }
    return null;
  }

  // a bus on its line (Buses.js), put on its lane; null: no room there
  addBus(type, lane, s, kind) {
    if (!this.renderer?.types?.[type]) return null; lane.sample(s, tmp); const x = tmp.x, z = tmp.z; if (this.cars.some((c) => Math.abs(c.x - x) < 11 && Math.abs(c.z - z) < 11) || (this.dyn || EMPTY).some((v) => hyp(v.physics.s.x - x, v.physics.s.z - z) < 25)) return null;
    const c = this._own(new TrafficCar(this.nextId++, type, 0xffffff), x, z), P = TYPE_SPECS.pvtbus.colors; if (type !== 'ksrtc') c.color.setHex(kind === 'town' ? P[4 + (c.id & 1)] : kind === 'limited' ? P[6 + (c.id & 1)] : P[c.id & 3]);
    c.path = lane; c.s = s; c.v = lane.speed * 0.6; lane.cars.push(c); this._place(c); this._suits(c); this.cars.push(c); return c;
  }
  // a vehicle with a body of its own - an ambulance with somebody in it, a police jeep on its way home - as one of the traffic from here on: it gets through a crowded street as the others do (Incidents._run), only drawn by itself
  addFor(v, type) {
    const s = v.physics.s, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), n = this.graph.nearest(s.x, s.z, (l) => l.kind === 'lane'); let b = n && n.dx * fx + n.dz * fz > 0.5 ? n : this.graph.nearest(s.x, s.z, (l) => { if (l.kind !== 'lane' || l === n?.lane) return false; const A = l.pts[0], B = l.pts[l.pts.length - 1]; return (B[0] - A[0]) * fx + (B[1] - A[1]) * fz > 0; });
    if (!b || b.dist > 6.5 || b.dx * fx + b.dz * fz < 0.4 || b.lane.length - b.s < 2) return null; const c = new TrafficCar(this.nextId++, type, 0xffffff); c.for = v; c.path = b.lane; c.s = b.s; c.v = 0; c.lat = (s.x - b.x) * -b.dz + (s.z - b.z) * b.dx; c.latT = 0; c.x = s.x; c.z = s.z; c.yaw = s.yaw; c.y = s.y; b.lane.cars.push(c); this.cars.push(c); this.forN = (this.forN || 0) + 1; return c;
  }
  // what makes it this one and no other: a colour that no other of its kind near by has (as far as there are any left), a
  // little more or less faded and dusty than the next, and a number nobody else has
  _own(car, x, z) {
    const R = this.R, sp = car.spec, L = sp.colors || (car.type === 'bus' ? BUS_COLORS : TRAFFIC_COLORS);
    if (!sp.livery) {
      const near = this.cars.filter((c) => c.type === car.type && hyp(c.x - x, c.z - z) < 260);
      let best = L[0], few = 1e9;
      for (let i = 0; i < 7 && few > 0; i++) { const q = L[Math.floor(R() * L.length)], n = near.filter((c) => c.paint === q).length; if (n < few) { few = n; best = q; } }
      car.paint = best; car.color.setHex(best).lerp(DUST, R() * 0.09).multiplyScalar(0.88 + R() * 0.16);
    }
    const used = new Set(this.cars.map((c) => c.plate)), R0 = plateRange(car.type, car.id); car.plate = plateFor(car.type, car.id);
    for (let i = 0; i < R0[1] && used.has(car.plate); i++) car.plate = R0[0] + ((car.plate - R0[0] + 1) % R0[1]);
    // (and one that goes by a name: one nobody else has; one auto in six has none)
    const N = nameRange(car.type); car.name = N && !(car.type === 'auto' && R() < 0.16) ? nameFor(car.type, car.id) : -1;
    if (N && car.name >= 0 && car.type !== 'ksrtc') { const taken = new Set(this.cars.map((c) => c.name)); for (let i = 0; i < N[1] && taken.has(car.name); i++) car.name = N[0] + ((car.name - N[0] + 1) % N[1]); }
    return car;
  }

  // those that stand at a bus stand between two runs, and at the pumps (the places themselves say where: places/BusStand.js)
  _spawnStanding(focus, dynamic = []) {
    const B = [...(this.world.layout.standBays?.(focus.x, focus.z, 210) || []), ...(this.yards?.bays(focus.x, focus.z, 210) || [])]; if (!B.length) { this._stSeen?.clear(); return; }
    const was = this._stSeen, seen = (this._stSeen = new Map()); for (const b of B) seen.set(b.key, was?.get(b.key) ?? this.frame);   // (since when each has been there: you've only just got here, or the town has only just gone up - they've been standing there all along)
    const hour = this.hour ?? 12, day = hour > 5.5 && hour < 21.5;
    for (const b of B) {
      if (this.cars.some((c) => c.bay === b.key || hyp(c.x - b.x, c.z - b.z) < (b.tight || (b.auto ? 2.7 : 7))) || dynamic.some((v) => hyp(v.physics.s.x - b.x, v.physics.s.z - b.z) < 10) || (this._bayGone?.get(b.key) || 0) > this.frame) continue;
      if (b.r > (day ? 0.8 : b.bus ? 0.5 : b.auto ? 0.35 : 0.1)) continue;   // (not every place is taken; by night a few buses, nobody at the pumps)
      const d = hyp(b.x - focus.x, b.z - focus.z), T = this.renderer?.types || {};
      const pool = (b.types ? b.types : b.auto ? ['auto'] : b.bus ? (b.r < 0.3 ? ['ksrtc'] : ['pvtbus', 'pvtbus2', 'pvtbus']) : ['m800', 'dzire', 'auto', 'brezza', 'bolero', 'scooty', 'scooter', 'minitruck', 'ertiga']).filter((t) => T[t]); if (!pool.length) { seen.set(b.key, this.frame); continue; }   // (its model is still on its way)
      if (this.frame > seen.get(b.key) + 120 && (d < 45 || d < 130 && this._inView({ x: b.x, z: b.z }))) continue;   // (they don't come into being before one's eyes)
      const lane = this.graph.lanesNear(b.x, b.z, 0, 90)[0]; if (!lane) continue; const type = pool[Math.floor(b.r * 53) % pool.length], c = this._own(new TrafficCar(this.nextId++, type, 0xffffff), b.x, b.z);
      if (b.bus && type !== 'ksrtc') c.color.setHex(TYPE_SPECS.pvtbus.colors[c.id & 3]);
      c.path = lane; c.s = 0; c.lat = 0; c.v = 0; c.state = 'parked'; c.parked = true; c.brake = 0; c.bay = b.key; c.x = b.x; c.z = b.z; c.yaw = b.yaw; c.y = this.world.layout.groundHeight(b.x, b.z);
      const w = this._wheelGround(c); if (Math.max(...w) - Math.min(...w) > 0.9 || this._footprintBlocked(c)) { (this._bayGone ||= new Map()).set(b.key, this.frame + 1800); continue; }
      this._settle(c); this.cars.push(c); return;   // (one a time)
    }
  }

  _spawnParked(focus, dynamic = []) {
    const R = this.R;
    // (on the district roads: a village street is too narrow, one parked car there blocks the way)
    // (and 15 m clear of either end: one parked 6 m into a side road, just round the corner, had the traffic turning in
    // wait to get round it, the queue coming out wait for them, and the junction locked solid - the van you tail in it)
    const lanes = this.graph.lanesNear(focus.x, focus.z, 60, 220).filter((l) => l.kind === 'lane' && !l.quiet && l.laneIndex === 0 && (l.edge.cls ?? 0) >= 4 && (l.edge.cls ?? 0) <= 5 && l.length > 36);
    if (!lanes.length) return;
    const lane = lanes[Math.floor(R() * lanes.length)], s = 15 + R() * (lane.length - 30);
    if (lane.cars.some((o) => Math.abs(o.s - s) < 10)) return;
    // (nor where the player's car or a police car is standing: a scooter parked into the player's car stopped by the
    // kerb was knocked flat on the spot)
    lane.sample(s, tmp);
    if (dynamic.some((v) => hyp(v.physics.s.x - tmp.x, v.physics.s.z - tmp.z) < 8)) return;
    // (nor across the road from another parked one: two, one each side 3 m apart, left a gap for one way at a time,
    // and the van you tail waited a minute and a half for the stream coming the other way to let it through)
    if (this.cars.some((o) => o.state === 'parked' && hyp(o.x - tmp.x, o.z - tmp.z) < 14)) return;
    const pool = ['m800', 'dzire', 'brezza', 'ertiga', 'scorpio', 'thar', 'bolero', 'minitruck', 'auto', 'scooty', 'scooty', 'scooter', 'commuter'].filter((t) => this.renderer?.types?.[t]);
    if (!pool.length) return;
    const type = pool[Math.floor(R() * pool.length)], sp = TYPE_SPECS[type], car = this._own(new TrafficCar(this.nextId++, type, 0xffffff), tmp.x, tmp.z);
    car.path = lane; car.s = s; car.v = 0; car.state = 'parked'; car.parked = true; car.brake = 0;
    // half up on the verge, where the four wheels stand level: off a raised road's edge, a drain or an embankment
    // the car comes further onto the road, and where there's no level spot it isn't parked here at all
    // (but never with its outer side over the lane's middle: let come in to 0.4 m off it, a Thar in Taliparamba filled
    // the lane, and the van you tail, half way out round it, met an auto coming the other way - neither could go on)
    const want = -(1.15 + R() * 0.5) - (sp.bike ? 0.4 : 0), twist = (R() - 0.5) * 0.12, inMost = -(sp.w || 1.7) / 2 - 0.1;
    let ok = false;
    for (const lat of [want, want + 0.4, want + 0.8, -0.4]) {
      if (lat > inMost) break;
      car.lat = lat; car.placed = false; this._place(car); car.yaw += twist;
      const w = this._wheelGround(car), b = this._wheelGround(car, 1.25);   // (and no corner of the body over a drop)
      if (Math.max(...w) - Math.min(...w) < 0.3 && Math.max(...b) - Math.min(...b) < 0.4 && !this._footprintBlocked(car)) { ok = true; this._settle(car); break; }
    }
    if (!ok) return;
    lane.cars.push(car);
    this.cars.push(car);
  }

  // on its line again, from where it really stands and the way it faces: along it and beside it, not back on to it at once (snapped there, up to three metres to a
  // side, it stood in whoever was there already)
  _fromHere(c) {
    const P = c.phys?.s; if (!P || !c.path) return; for (let k = 0; k < 2; k++) { c.path.sample(c.s, tmp); c.s = clamp(c.s + clamp((P.x - tmp.x) * tmp.dx + (P.z - tmp.z) * tmp.dz, -5, 5), 0, c.path.length); }
    c.path.sample(c.s, tmp); const dx = P.x - tmp.x, dz = P.z - tmp.z, lat = dz * tmp.dx - dx * tmp.dz; if (Math.abs(lat) > 6 || Math.abs(dx * tmp.dx + dz * tmp.dz) > 3) return;
    c.lat = lat; let a = P.yaw - Math.atan2(tmp.dx, tmp.dz); while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; c.skew = Math.abs(a) < 1.2 ? a : 0;
  }
  _place(car) {
    car.path.sample(car.s, tmp);
    let px = tmp.x, pz = tmp.z, dx = tmp.dx, dz = tmp.dz;
    // a bus or a lorry: along the line between its axles, each on its way (a point either side of its middle - on
    // into its next turn ahead, the straight it came by behind), not its middle on the lane facing the lane's way
    // there. Set out that way, a KSRTC bus 12 m long on a bend swung its front corner 1.4 m across into the other
    // lane, through an auto coming the other way, and turning at a junction swung its tail over the lane beside it
    if (car.spec.l > 7 && car.state === 'drive') {
      const h = car.spec.l * 0.32;
      this._axle(car, h); const fx = _ax.x, fz = _ax.z;
      this._axle(car, -h);
      const ux = fx - _ax.x, uz = fz - _ax.z, L = Math.sqrt(ux * ux + uz * uz);
      if (L > h) { px = (fx + _ax.x) / 2; pz = (fz + _ax.z) / 2; dx = ux / L; dz = uz / L; }
    }
    car.x = px - dz * car.lat; car.z = pz + dx * car.lat;
    car.yaw = Math.atan2(dx, dz) + (car.skew || 0);
    if (this.world.kerala) {
      // the streamed terrain has hills: ride on it, nose up / down with the slope (a lane on a road with no bridge
      // never climbs onto a flyover above it, even a car just spawned under one)
      const y0 = car.path.deck === false ? -Infinity : car.placed ? car.y : undefined;
      this._stand(car, y0);
      car.placed = true;
    } else car.y = 0; // Port Halvern: traffic stays on the flat road surface
  }

  // stood on its wheels - where this model's are: height, nose up or down, lean to the side, of the plane through the
  // ground under its front and its rear axle (an autorickshaw's front one is a single wheel, a two-wheeler's both)
  _stand(c, y0 = c.y) {
    const A = axlesOf(c.type), zf = A?.zf ?? c.spec.l * 0.32, zr = A?.zr ?? -c.spec.l * 0.32, H = c.spec.bike ? 0 : A?.h ?? (c.spec.w || 1.7) * 0.42;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), y = this.world.layout, X = c.x, Z = c.z;
    const at = (f, l) => y.groundHeight(X + fx * f + fz * l, Z + fz * f - fx * l, y0);
    let hf, hr, dr = 0;
    if (!H) { hf = at(zf, 0); hr = at(zr, 0); }
    else {
      const r0 = at(zr, H), r1 = at(zr, -H); hr = (r0 + r1) / 2; dr = r0 - r1;
      if (c.type === 'auto') hf = at(zf, 0); else { const f0 = at(zf, H), f1 = at(zf, -H); hf = (f0 + f1) / 2; dr = (dr + f0 - f1) / 2; }
    }
    const k = (hf - hr) / (zf - zr);
    c.y = hr - zr * k; c.slope = Math.atan(k);
    if (!c.spec.bike) c.roll = Math.atan2(dr, 2 * H);
  }

  // the ground under a car's four wheels: front left, front right, rear left, rear right
  _wheelGround(c, k = 1) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = c.spec.l * 0.4 * k, H = (c.spec.w || 1.7) * 0.42 * k, out = [];
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) out.push(this.world.layout.groundHeight(c.x + fx * L * a + fz * H * b, c.z + fz * L * a - fx * H * b, c.y));
    return out;
  }

  // something solid (a pole, a wall, a stall, a tree) inside a standing car's footprint, with a little room round it
  _footprintBlocked(c) {
    const col = this.world.collision; if (!col) return false;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = c.spec.l / 2 + 0.3, H = (c.spec.w || 1.7) / 2 + 0.25, r = L + H;
    const list = col.query(c.x - r, c.z - r, c.x + r, c.z + r, this._fpq || (this._fpq = []));
    for (const o of list) {
      if (o.kind !== 'pole' && o.kind !== 'building' && o.kind !== 'tree' && o.kind !== 'barrier' && o.kind !== 'tea') continue;
      // the obstacle's centre and corners in the car's frame (a pole is a point; a wall's corners or middle may be inside)
      const pts = [[o.cx, o.cz]];
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) pts.push([o.cx + o.hx * a * o.cos + o.hz * b * o.sin, o.cz - o.hx * a * o.sin + o.hz * b * o.cos]);
      for (const [x, z] of pts) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx * fx + dz * fz) < L && Math.abs(dx * fz - dz * fx) < H) return true; }
    }
    return false;
  }

  // a standing car settled on its wheels, each of them down on the ground under it
  _settle(c) {
    this._stand(c); c.pitch = c.slope;
    const A = c.spec.bike ? null : axlesOf(c.type), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    c.wy = A ? A.hubs.map((h) => clamp(this.world.layout.groundHeight(c.x + fx * h.f + fz * h.l, c.z + fz * h.f - fx * h.l, c.y) - c.y, h.f * Math.sin(c.pitch) + h.l * Math.sin(c.roll) - 0.12, h.f * Math.sin(c.pitch) + h.l * Math.sin(c.roll) + 0.1)) : null;
  }

  _inView(c) {
    const cam = this.camera;
    if (!cam) return false;
    const dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = hyp(dx, dz) || 1;
    cam.getWorldDirection(_dir);
    return d < 60 || (dx * _dir.x + dz * _dir.z) / d > 0.55;
  }

  // well out of the camera's sight: more than 12 m from it, and behind it or off to its side
  _behindCam(c) {
    const cam = this.camera;
    if (!cam) return false;
    const dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = hyp(dx, dz);
    if (d < 12) return false;
    cam.getWorldDirection(_dir);
    return (dx * _dir.x + dz * _dir.z) / d < 0.2;
  }

  // the road emptied of those nobody's looking at (they've turned back, hearing what's up): from `near` m off, what's behind the camera or `far` m away
  clearOut(p, C, near = 30, far = 110) {
    const d = C && C.getWorldDirection(this._cd ||= C.position.clone()); for (const c of [...this.cars]) { if (c.state !== 'drive') continue; const x = c.x - p.x, z = c.z - p.z, r = hyp(x, z); if (r < near) continue; if (r > far || (C && (c.x - C.position.x) * d.x + (c.z - C.position.z) * d.z < 0)) this.remove(c); }
  }
  remove(car) {
    const i = this.cars.indexOf(car);
    if (i >= 0) { this.cars.splice(i, 1); if (car.for) this.forN--; }
    if (car.path) { const j = car.path.cars.indexOf(car); if (j >= 0) car.path.cars.splice(j, 1); }
  }

  clear() { for (const c of [...this.cars]) this.remove(c); }

  // dynamic: [{physics, id}] vehicles (player, police, racers) that traffic reacts/collides with
  update(dt, focus, forward, dynamic, playerVehicle) {
    this.frame++;
    if (!this.enabled) { this.renderList.length = 0; this.renderer?.update([], this.camera, 0); return; }
    if (this.remote) { this._follow(focus); return; }
    this.clock = (this.clock || 0) + dt; this.yours = playerVehicle; this.dyn = dynamic;
    const R = this.R;
    // spawn / despawn (around us and around the other players whose traffic we run)
    // (those parked at the roadside aren't the traffic: counted in, on a low setting at night they were all there was)
    let onRoad = 0; for (let i = 0; i < this.cars.length; i++) if (this.cars[i].state !== 'parked') onRoad++;
    const max = this.maxCars, foci = this.foci;
    // (nobody more comes into a jam: the queues grew as fast as they went, and nobody in them could back off)
    let stood = 0; for (let i = 0; i < this.cars.length; i++) if (this.cars[i].sT > 15 && this.cars[i].state === 'drive') stood++;
    for (let k = 0; k < 3 && onRoad < max && stood < 5; k++) { const was = this.cars.length;
      const f = foci.length && (this.frame + k) % (foci.length + 1) ? foci[(this.frame + k) % (foci.length + 1) - 1] : focus;
      this.spawnNear(f.x, f.z, onRoad < max * 0.5 ? 45 : 80, 240, f === focus ? forward : null, dynamic); onRoad += this.cars.length - was;
    }
    this.rings ||= { n: 0, freed: 0 }; this._unlock(dt); this._knot(); this._unjam(); this._makeWay();
    // how long each of the player's, the police's, the racers' vehicles has stood still (traffic goes round one
    // stopped a while)
    const dstop = this._dynStop ||= new Map();
    for (let _u1 = 0; _u1 < dynamic.length; _u1++) { const v = dynamic[_u1]; const s = v.physics.s; dstop.set(v, hyp(s.vx, s.vz) < 0.5 ? (dstop.get(v) || 0) + dt : 0); }
    if (dstop.size > dynamic.length + 8) for (const k of dstop.keys()) if (!dynamic.includes(k)) dstop.delete(k);
    if (this.world.kerala && !this.noPark && this.frame % 15 === 7) this._spawnStanding(focus, dynamic);
    // cars parked half on the road along town and village streets (Kerala has few car parks)
    if (this.world.kerala && !this.noPark && this.frame % 20 === 0 && this.cars.filter((c) => c.state === 'parked' && !c.bay).length < (this.preset.traffic > 20 ? 10 : 5)) this._spawnParked(focus, dynamic);
    // (from the end, so a car taken out doesn't skip the next: no copy of the list each frame)
    for (let ci = this.cars.length - 1; ci >= 0; ci--) {
      const c = this.cars[ci];
      const d = hyp(c.x - focus.x, c.z - focus.z);
      c.dist = d;
      let dm = d;
      for (let _u2 = 0; _u2 < foci.length; _u2++) { const f = foci[_u2]; dm = Math.min(dm, hyp(c.x - f.x, c.z - f.z)); }
      // cars left well behind are recycled so the budget stays around (and ahead of) the player
      const behind = forward && dm === d && d > 150 && ((c.x - focus.x) * forward.x + (c.z - focus.z) * forward.z) / d < -0.4 && onRoad >= max * 0.8;
      if (c.keep) { c.stuckT = 0; continue; }   // (you're on it)
      if (c.incident) continue; // an accident scene stays until it is cleared
      // gridlock relief: a car stuck for a long while out of the player's sight quietly goes (another spawns)
      // (and one stuck longer still, behind the camera or well off to its side even if near: queued for minutes
      // behind the player's car stopped in a narrow street, the queue backed into the junction and locked it)
      if (c.state === 'drive') { c.stuckT = c.v < 0.3 && !c.dwell ? (c.stuckT || 0) + dt : 0;
        // (and how long it's got nowhere: shuffling to and fro in a knot, or waved on and held by turns, it never counted as stuck)
        if (c.dwell || c.ckWait || c.ckHold || c.why === 'signal' || c.why === 'gate' || !(hyp(c.x - c.ax, c.z - c.az) < 4)) { c.ax = c.x; c.az = c.z; c.sT = 0; } else c.sT += dt;
        // (a parked one that has held somebody up for a while: its driver comes out and moves it)
        if (c.stuckT > 16 && c.whyCar?.state === 'parked' && !c.whyCar.bay) { const o = c.whyCar; o.state = 'drive'; o.parked = false; o.v = 0; o.stuckT = 0; o.latT = 0; c.stuckT = 0; }
        // (you've wanted to go for a while and can't: the queue's far end thins out where you aren't looking, so that those before you have somewhere to back off to)
        if (this.youStuck > 12 && c.sT > 7 && !c.line && dm > 26 && dm < 130 && this._behindCam(c)) { this.remove(c); continue; } if (this.youStuck > 20 && c.sT > 10 && !c.line && dm > 60 && !this._inView(c)) { this.remove(c); continue; }
        if (c.outT) { this.remove(c); continue; }
        if (((c.stuckT > 25 || c.sT > 32) && dm > 45 && !this._inView(c)) || ((c.stuckT > 40 || c.sT > 55) && this._behindCam(c)) || (c.jamOff && !this._inView(c))) { if (!c.line || c.jamOff || c.stuckT > 60 || c.sT > 75) { this.remove(c); continue; } } }
      if (c.line && c.state === 'drive' && !c.path?.dead) { if (dm > 350) this.remove(c); continue; }   // (a bus is where its timetable has it, whoever else there's room for)
      if (c.path?.dead || dm > 310 || behind || (c.state === 'wreck' && dm > 120) || (onRoad > max + 4 && dm > 200) || (onRoad > max + 2 && dm > 110 && c.state === 'drive' && !this._inView(c))) this.remove(c);  // (the roads empty out as night falls)
    }
    // sort occupancy
    for (let _u3 = 0; _u3 < this.cars.length; _u3++) { const c = this.cars[_u3]; if (c.path) c.path._sorted = false; }
    for (let _u4 = 0; _u4 < this.cars.length; _u4++) { const c = this.cars[_u4]; if (c.path && !c.path._sorted) { c.path.cars.sort(byS); c.path._sorted = true; } }

    for (let _u5 = 0; _u5 < this.cars.length; _u5++) { const c = this.cars[_u5];
      if (c.state === 'parked' || c.state === 'hoisted') continue;   // (hoisted: on a recovery truck's hook)
      if (c.state !== 'drive') { this._knocked(c, dt); continue; }
      // far cars update at lower rate
      const far = c.dist > 150;
      if (far && (this.frame + c.id) % 3 !== 0) { this._advance(c, c.v * dt); continue; }
      const step = far ? dt * 3 : dt;
      this._drive(c, step, dynamic);
    }
    // physics-driven traffic doesn't pass through itself either
    const PH = this._ph || (this._ph = []);
    PH.length = 0;
    for (let _u6 = 0; _u6 < this.cars.length; _u6++) { const c = this.cars[_u6]; if (c.phys && c.state === 'drive') PH.push(c); }
    // (twice: in a row of them each push goes on to the next)
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < PH.length; i++) for (let j = i + 1; j < PH.length; j++) {
      const a = PH[i], b = PH[j];
      const r = (a.spec.l + b.spec.l) / 2 + 1;   // (a bus and a car can touch with their centres 8 m and more apart)
      if (Math.abs(a.x - b.x) > r || Math.abs(a.z - b.z) > r) continue;
      const A = a.phys.s, B = b.phys.s, ax = A.x, az = A.z, bx = B.x, bz = B.z, bump = VehiclePhysics.resolvePair(a.phys, b.phys);
      // (out of each other at a walking pace: all at once, a car's nose in its side moved a whole bus 60 cm in one picture)
      if (bump) for (const [q, x, z] of [[A, ax, az], [B, bx, bz]]) { const d = hyp(q.x - x, q.z - z), most = 1.6 * dt + 0.01; if (d > most) { q.x = x + (q.x - x) * most / d; q.z = z + (q.z - z) * most / d; } }
      if (bump?.impact > 7) bus.emit('traffic:bump', { cars: [a, b], ...bump });
      if (bump) for (const c of [a, b]) { c.x = c.phys.s.x; c.z = c.phys.s.z; c.yaw = c.phys.s.yaw; }
    }
    this._separate(dt, dynamic);
    // ...nor through a car stopped in its way (parked, knocked aside, a wreck): pushed back out, its speed into it gone
    for (let _u7 = 0; _u7 < PH.length; _u7++) for (let _u7b = 0; _u7b < this.cars.length; _u7b++) {
      const a = PH[_u7], o = this.cars[_u7b];
      if (o === a || o.phys || o.state === 'hoisted' || Math.abs(a.x - o.x) > 9 || Math.abs(a.z - o.z) > 9) continue;
      // (nor through one that's on its way itself, but rides its line without a body of its own, as the two-wheelers do: the car gives way, and it a little too)
      const q = this._pushOut(a, o); if (q && o.state === 'drive' && o.path) { o.path.sample(o.s, tmp); o.lat = (o.lat || 0) + clamp((q.nx * tmp.dz - q.nz * tmp.dx) * q.best * 0.6, -0.1, 0.1); }
    }
    // (a two-wheeler that's down slides clear of those standing about it: thrown under a car waiting in a queue, it stayed there)
    for (let i = 0; i < this.cars.length; i++) { const o = this.cars[i]; if (!o.spec?.bike || (o.state !== 'wreck' && o.state !== 'knocked') || o.incident || o.dist > 130) continue; for (let j = 0; j < this.cars.length; j++) { const a = this.cars[j]; if (a === o || a.state === 'hoisted' || (a.spec?.bike && a.state !== 'drive' && a.id < o.id) || Math.abs(a.x - o.x) > 8 || Math.abs(a.z - o.z) > 8 || Math.abs((a.y || 0) - (o.y || 0)) > 1.5) continue; const q = this._gapVec(o, a); if (!q) continue; const m = Math.min(q.best, 2.5 * dt), S = o.s2 || o; o.x += q.nx * m; o.z += q.nz * m; if (S !== o) { S.x = o.x; S.z = o.z; } } }
    // collisions with dynamic vehicles
    for (let _u8 = 0; _u8 < dynamic.length; _u8++) { const v = dynamic[_u8];
      const vs = v.physics.s;
      for (let _u9 = 0; _u9 < this.cars.length; _u9++) { const c = this.cars[_u9];
        if (Math.abs(c.x - vs.x) > 9 || Math.abs(c.z - vs.z) > 9) continue;
        const hit = this._collide(v, c);
        if (hit && v === playerVehicle) bus.emit('traffic:hit', { car: c, ...hit });
        // near miss (player only)
        if (!hit && v === playerVehicle && !c.nearMissDone && c.state === 'drive') {
          const dx = c.x - vs.x, dz = c.z - vs.z, d = hyp(dx, dz);
          const sp = hyp(vs.vx, vs.vz);
          if (d < 3.4 + c.spec.w * 0.5 && sp > 22) { c.nearMissDone = true; bus.emit('traffic:nearMiss', { car: c, speed: sp }); }
        }
      }
    }
    this._ease(dt);
    // build render list
    const list = this.renderList;
    list.length = 0;
    for (let _u10 = 0; _u10 < this.cars.length; _u10++) { const c = this.cars[_u10];
      // (rolling at its own wheel size: an auto's little wheels turn fast, a bus's big ones slowly)
      c.spin += (c.state === 'drive' ? c.v : hyp(c.s2.vx, c.s2.vz)) * dt / (c.wheelR ||= axlesOf(c.type)?.hubs[0].r || TRAFFIC_VEHICLES[c.type]?.params?.wheelRadius || (c.spec.bike ? 0.3 : 0.34));
      c.lod = c.dist < this.preset.carLod1Distance ? 0 : 1;
      list.push(c);
    }
    this._lodBudget(list);
  }

  // only the nearest few cars get the full-detail model (the rest would cost tens of thousands of triangles each),
  // and within a budget of triangles between them: a real model is up to 400k on its own (the Scorpio's), a few of
  // those together millions, drawn again for the shadows. (The nearest always has its own)
  _lodBudget(list) {
    const cap = this.preset.carLod0Max ?? 6, budget = this.preset.carLod0Tris ?? cap * 150000;
    let n = 0, tris = 0;
    for (const c of [...list].sort((a, b) => a.dist - b.dist)) {
      if (c.lod !== 0) continue;
      const t = this.renderer?.lod0Tris?.(c.type) || 0;
      if (n < cap && (n === 0 || tris + t <= budget)) { n++; tris += t; } else c.lod = 1;
    }
  }

  _advance(c, ds, place = true) {
    c.s += ds;
    while (c.s > c.path.length) {
      c.s -= c.path.length;
      if (c.next?.dead) c.next = null;
      const nxt = c.next || this._chooseNext(c.path, c);
      c.next = null;
      if (!nxt) { c.s = c.path.length; c.v = 0; break; }
      const i = c.path.cars.indexOf(c); if (i >= 0) c.path.cars.splice(i, 1);
      if (c.spec.l > 7) c.trail = [c.path, ...(c.trail || [])].slice(0, 4);   // (where its back axle still is: _axle)
      c.path = nxt; nxt.cars.push(c);
      c.nearMissDone = false;
    }
    if (place) this._place(c);
  }

  // A point `ahead` metres further along the car's way (into the next path when this one ends), with its lane offset
  // One on its rails that's set somewhere else from one picture to the next (back on its lane after a crash, off the physics, pushed
  // out of another) goes there over half a second, not in one picture: what's left of the way is carried along and let go of
  _ease(dt) {
    for (const c of this.cars) {
      if (c.state !== 'drive' || c.dist > 170 || c.bk || !(dt > 0)) { c.ez = null; continue; } const E = c.ez, x = c.x, z = c.z, yaw = c.yaw; if (!E) { c.ez = { x, z, yaw, ox: 0, oz: 0, oy: 0 }; continue; }
      if (c.phys) { E.ox = E.oz = E.oy = 0; } else {
        const sp = c.v * dt, dx = x - E.x, dz = z - E.z, d = hyp(dx, dz); let dy = yaw - E.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        if (d < 8 && d > sp + 0.06 + c.v * dt * 0.5) { E.ox -= dx - Math.sin(yaw) * sp; E.oz -= dz - Math.cos(yaw) * sp; } if (Math.abs(dy) > 0.05 + c.v * dt * 0.25 && Math.abs(dy) < 1.6) E.oy -= dy;
        const k = Math.exp(-dt * 3.2); E.ox *= k; E.oz *= k; E.oy *= k; if (Math.abs(E.ox) + Math.abs(E.oz) + Math.abs(E.oy) < 0.004) E.ox = E.oz = E.oy = 0; else { c.x += E.ox; c.z += E.oz; c.yaw += E.oy; }
      }
      E.x = x; E.z = z; E.yaw = yaw;
    }
  }

  // the point on a car's way d metres from its place along it (before it, d < 0: back along the start of its path,
  // straight on behind it), into _ax
  _axle(c, d) {
    let path = c.path, s = c.s + d;
    // (on through as many pieces as it takes: a turn can be 1.3 m long, and a lorry's front axle waited at the end of it until its middle was there, then swung 25 degrees in one picture)
    for (let k = 0; k < 6 && s > path.length; k++) { const n = (path === c.path && c.next) || path.next?.[0]; if (!n || n.dead) { s = path.length; break; } s -= path.length; path = n; }
    s = Math.min(s, path.length);
    // (and back along the way it came)
    if (s < 0 && c.trail) for (const q of c.trail) { if (q.dead) break; s += q.length; path = q; if (s >= 0) break; }
    if (s < 0) { path.sample(0, _ax); _ax.x += _ax.dx * s; _ax.z += _ax.dz * s; return _ax; }
    return path.sample(s, _ax);
  }

  // (put on the road at a speed that suits what's ahead there, as if it had been driving all along)
  _suits(c) { this._read(c); for (let i = 0; i < 6; i++) c.v = Math.min(c.v, Math.sqrt(c.vc[i] ** 2 + 3.4 * NEAR[i])); }
  // the road over the next 80 m as its driver reads it: c.vc, how fast one goes comfortably round the sharpest bend in each stretch of it; c.vE, how fast at the very most now
  _read(c) {
    const V = (c.vc ||= new Float32Array(6)), n = WIN[5][1] + 2; let px = 0, pz = 0; for (let i = 0; i <= n; i++) { const P = this._pointAhead(c, i * CELL, _pb); if (i) { const dx = P.x - px, dz = P.z - pz; _hd[i - 1] = dx * dx + dz * dz > 0.7 ? Math.atan2(dx, dz) : i > 1 ? _hd[i - 2] : c.yaw; } px = P.x; pz = P.z; }
    // (over two or three of its pieces: a small kink in the map's line is driven as a gentle bend, a corner as a corner)
    for (let i = 0; i < n - 1; i++) { let d = _hd[Math.min(n - 1, i + 1)] - (i ? _hd[i - 1] : _hd[0]); while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; d = Math.abs(d); _kp[i] = d / (i ? (3 - Math.min(1, Math.max(0, (d - 0.4) / 0.5))) * CELL : CELL); }
    for (let w = 0; w < 6; w++) { let k = ALAT / (VTOP * VTOP); for (let i = WIN[w][0]; i < WIN[w][1]; i++) k = Math.max(k, _kp[i]); V[w] = Math.sqrt(ALAT / k); } c.vE = edge(V);
  }
  _pointAhead(c, ahead, out) {
    let path = c.path, s = c.s + ahead;
    if (s > path.length) {
      if (!c.next) c.next = this._chooseNext(path, c);
      if (c.next) { s -= path.length; path = c.next; if (s > path.length && path.next?.[0]) { s -= path.length; path = path.next[0]; } }
      s = Math.min(s, path.length);
    }
    path.sample(s, tmp);
    out.x = tmp.x - tmp.dz * c.lat; out.z = tmp.z + tmp.dx * c.lat;
    return out;
  }

  // Near the player, a car drives on the same vehicle physics as the player's (suspension, weight transfer, body
  // roll, tyre grip, the ground and walls), steered by a driver aiming at a point ahead on its lane; the traffic
  // logic still decides how fast it should go and still tracks its progress along the lane.
  // Kinematic traffic (beyond the physics range) merging at a junction can nose into another car: the one behind
  // holds until the other has gone (if each has the other ahead of it, side by side, the lower id goes first)
  // nothing coming the other way within d metres ahead, near our line (a car about to pull out round a parked one)
  // out round something standing in the lane (the player's car or a police car stopped a while, a wreck), as round a
  // parked car: if there's room on the road to the right of it and nothing's coming the other way, and not at a
  // junction. (x, z), yaw, w, l: its middle, heading and size, ahead/g: how far on it is and the gap
  _goRound(c, path, x, z, yaw, w, l, ahead, g) {
    const end = path.length - c.s - ahead; if (g >= 25 || path.kind !== 'lane' || end <= -1) return false;
    // (how far over it stands from the lane's line, there: from where this car is, a car on the vehicle physics
    // lagging behind the line it's steering for, it read wider than it was and the pass was called off halfway)
    path.sample(Math.min(path.length, c.s + ahead), tmp);
    // (and how far across the lane it reaches, along the lane there: along this car's nose, one just turning into a
    // street saw the player's car in it side on, 3.3 m needed and 3.1 there, and waited behind it for good: Mattannur)
    const cl = Math.abs(Math.sin(yaw) * tmp.dx + Math.cos(yaw) * tmp.dz), half = (w * cl + l * Math.sqrt(Math.max(0, 1 - cl * cl))) / 2;
    const off = (x - tmp.x) * -tmp.dz + (z - tmp.z) * tmp.dx, need = off + half + c.spec.w / 2 + 0.6, room = passRoom(path, c);
    // (over on the other side of the road, and in the way only because this one's out round something else: back in, to its left. It went for the far side of that one too, 4 m out, and stood there)
    const lim = off - half - c.spec.w / 2 - 0.2; if (lim > -0.05) { if ((c.passLat || 0) > lim) c.passLat = Math.max(0, lim); return (c.lat || 0) <= lim + 0.2 ? 'by' : 'out'; }
    // (by a junction only on one's own side of the road: those turning in come on the other)
    const E = path.edge, per = path.lanes || E?.type?.lanes || 1, mid = E?.hw && !E.one ? (per - (path.laneIndex || 0) - 0.5) * 3.2 : 0; if (end <= 12 && need + c.spec.w / 2 > mid + 0.35) return false;
    // (a tight one is taken at a walking pace: a bus had 5 cm less than that in Taliparamba, and waited)
    if (need - 0.25 >= room) return false;
    if (need >= room) c.squeezeT = 0.5;
    // (the way the other side looked to, until it's half way out: started out round a car and a fallen scooter with the
    // road clear, a car met the traffic coming the other way stopped there - and neither could move again. Not half
    // out yet, it pulls back in behind instead)
    // (out at its front, which is what has to get by first: a bus's middle only gets out as it goes, and crept up
    // to the car in the way, one waited for its middle for good)
    const hl = c.spec.l / 2, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    path.sample(Math.min(path.length, c.s + hl), tmp);
    const out = (c.x + fx * hl - tmp.x) * -tmp.dz + (c.z + fz * hl - tmp.z) * tmp.dx;
    // (staying on its own side of the middle the other side's no matter: each waited for a gap in it to get by a scooter stood at the kerb)
    if (need + c.spec.w / 2 > mid + 0.12 && !(c.passT > 0 && out > need * 0.5) && !this._oncomingClear(c, g + 2 * half + 30, g + 2 * half + 10)) return false;
    // (and slowed to 25 km/h going by: at 36 km/h a car went past with a third of a metre to spare. Aimed a little
    // further out than it needs: on the vehicle physics a car settles a few inches short of the line it's given)
    c.passT = 2; c.passLat = Math.max(c.passLat || 0, Math.min(passRoom(path, c), need + 0.2)); c.passSlow = 1.2;
    // going by only once its front is out far enough to clear it; till then it's still in the way, braked for - but
    // crept up to, a car only moving out as it goes. (Told to go round at 7 m/s, a scooter rode on into the back of
    // the player's car before it had leant out of line)
    return out >= need - 0.55 ? 'by' : 'out';
  }

  // the same at a junction, for one that's stood in the middle of it 8 s, or been left in its mouth with nobody in it (one
  // with a driver there may be waiting for the light, or to turn: 45 s): on whichever side there's carriageway enough and
  // nothing else standing, at a walking pace. (The player's car left at a junction, everything that had to come by it
  // waited for good, and the streets behind filled up)
  // (v: the player's, a police car, a wreck; s: its place; left: nobody's in it)
  _roundJunction(c, path, v, s, w, l, ahead, g, stopT, dynamic, left) {
    const inside = path.kind !== 'lane' || c.s + ahead > path.length;
    if (g > 14 || stopT < (inside || left ? 8 : 45) || path.kind === 'lane' && path.length - c.s - ahead > 12) return false;
    // where its way comes nearest to it, and how far across the way it stands there
    let near = 1e9, D = 0, X = 0, Z = 0, dx = 0, dz = 1;
    for (let d = 0; d <= ahead + 4; d += 0.8) { this._pointAhead(c, d, _pa); const q = hyp(s.x - tmp.x, s.z - tmp.z); if (q < near) { near = q; D = d; X = tmp.x; Z = tmp.z; dx = tmp.dx; dz = tmp.dz; } }
    const cl = Math.abs(Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz), half = (w * cl + l * Math.sqrt(Math.max(0, 1 - cl * cl))) / 2;
    const off = (s.x - X) * -dz + (s.z - Z) * dx, need = half + c.spec.w / 2 + 0.55, verge = stopT > 16 ? 1.1 : 0.4;   // (after a while with two wheels on the verge, if nothing's there)
    const on = c.dodgeT > 0 ? c.dodgeLat : 0;
    let lat = null;
    // (round another one already on a line that clears this one too: that line, or it swung from one's to the other's)
    const Q = [off + need, off - need].sort((a, b) => Math.abs(a - on) - Math.abs(b - on)); if (c.dodgeT > 0 && Math.abs(on - off) > need - 0.1) Q.unshift(on);
    for (const q of Q) {
      if (Math.abs(q) > 4.2 || !this._clearWay(c, q, Math.max(0, D - l / 2 - 1), D + l / 2 + c.spec.l / 2 + 1, v, dynamic, verge)) continue;
      if (q > 0.8 && !(c.dodgeT > 0) && !this._oncomingClear(c, D + 14, D + 5)) continue;
      lat = q; break;
    }
    if (lat === null) { if (c.dodgeT > 0) c.dodgeT = 2; else if (path.kind === 'lane') this._otherWay(c, path, s, w, l); return c.dodgeT > 0 ? 'out' : false; }
    c.dodgeT = 2; c.dodgeLat = lat; c.squeezeT = 0.5;
    // on as long as the next metre and a half of it, steering out, doesn't come within a foot of the one standing there
    const A = this._pointAhead(c, 3.2, _pa), G = _ghost, O = _ghost2; let turn = Math.atan2(A.x - c.x, A.z - c.z) - c.yaw; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2;
    // (it swings about its back axle, a long one slower: a bus's nose went into the car it was steering out round)
    const cl4 = Math.max(4, c.spec.l), most = 1.25 / cl4, back = c.spec.l * 0.3, rx = c.x - Math.sin(c.yaw) * back, rz = c.z - Math.cos(c.yaw) * back; turn = clamp(turn, -most, most); O.x = s.x; O.z = s.z; O.yaw = s.yaw; O.spec.w = w + 0.5; O.spec.l = l + 0.5; G.spec = c.spec;
    // (that close already, alongside it: on as long as it doesn't touch. Held to the foot there too, one stood beside the
    // player's car for good)
    G.x = c.x; G.z = c.z; G.yaw = c.yaw; if (this._overlap(G, O)) {
      O.spec.w = w; O.spec.l = l; if (this._overlap(G, O)) { if (!(c.backT > 0) && this._clearBehind(c, 2, dynamic)) c.backT = 1.2; return 'out'; }   // (touching: back, not on, shoving it along)
      O.spec.w = w + 0.1; O.spec.l = l + 0.1;
    }
    for (const k of [0.8, 1.6]) { G.yaw = c.yaw + turn * k / 1.6; const m = (c.yaw + G.yaw) / 2; G.x = rx + Math.sin(m) * k + Math.sin(G.yaw) * back; G.z = rz + Math.cos(m) * k + Math.cos(G.yaw) * back; if (this._overlap(G, O)) return 'out'; }
    return 'by';
  }

  // somebody going (fx, fz) would like to be let by. Whoever asked first is let by first; if that came to nothing in twenty seconds, the other side
  _asks(T, fx, fz) { const t = this.clock, same = T.ax * fx + T.az * fz > 0; if (t - T.askT > 1.5 || (!same && t - T.ask > 20 && t - T.t > 4)) { T.ask = t - (same || t - T.askT > 1.5 ? 0 : 7); T.ax = fx; T.az = fz; T.askT = t; } else if (same) T.askT = t; }

  // no way round it for this one (a bus, a narrow junction): another way out of the junction, if there's one that keeps
  // clear of it. Tried every few seconds, still in its lane
  _otherWay(c, path, s, w, l) {
    if (this.clock < c.wayT || path.length - c.s > 30) return;
    c.wayT = this.clock + 4;
    const r = (w + c.spec.w) / 2 + 0.4 + (l - w) / 4 + (c.spec.l > 6 ? 0.6 : 0);
    const free = (o) => { for (let d = 0; d <= o.length + 5; d += 1) { if (d <= o.length) o.sample(d, _ax); else if (o.next?.[0]) o.next[0].sample(d - o.length, _ax); if (hyp(s.x - _ax.x, s.z - _ax.z) < r) return false; } return true; };
    const L = path.next.filter((o) => o !== c.next && o.turn !== 'uturn' && !o.dead && free(o)); if (!L.length) return;
    c.next = L.find((o) => o.turn === 'straight') || L[Math.floor(this.R() * L.length)]; c.dest = null;
  }

  // is c's way, `lat` metres over, on the carriageway and clear of what's standing about from a to b metres on (v aside)?
  _clearWay(c, lat, a, b, v, dynamic, verge) {
    const G = _ghost, O = _ghost2, w = c.spec.w / 2, H = this._hits ||= []; G.spec = c.spec;
    for (let d = a; d <= b; d += 1.5) {
      this._pointAhead(c, d, _pa); const rx = -tmp.dz, rz = tmp.dx, x = tmp.x + rx * lat, z = tmp.z + rz * lat, yaw = Math.atan2(tmp.dx, tmp.dz);
      if (this.world.onCarriageway && !(this.world.onCarriageway(x + rx * w * 0.8, z + rz * w * 0.8, verge) && this.world.onCarriageway(x - rx * w * 0.8, z - rz * w * 0.8, verge))) return false;
      this.world.collision?.query(x - w, z - w, x + w, z + w, H);
      for (const k of H) if (!k.off && (k.h ?? 9) > 0.25) { const ex = x - k.cx, ez = z - k.cz; if (Math.abs(ex * k.cos - ez * k.sin) < k.hx + w && Math.abs(ex * k.sin + ez * k.cos) < k.hz + w) return false; }
      G.x = x; G.z = z; G.yaw = yaw;
      for (const o of this.cars) if (o !== c && o !== v && (o.state !== 'drive' || o.pulled) && Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9 && this._overlap(G, o)) return false;
      for (const o of dynamic) { const q = o.physics.s, P = o.physics.p || {}; if (o === v || Math.abs(q.x - x) > 9 || Math.abs(q.z - z) > 9 || hyp(q.vx, q.vz) > 0.5) continue; O.x = q.x; O.z = q.z; O.yaw = q.yaw; O.spec.w = P.width || 1.8; O.spec.l = P.length || 4.4; if (this._overlap(G, O)) return false; }
    }
    return true;
  }

  // what one coming the other way (s, `ahead` on along c's lane) is out round, at its own kerb - parked, pulled in, a
  // wreck: how far past its middle that reaches (-Infinity: nothing there), till it's 6 m clear of it, the room it
  // takes to come back in. Placed by how far off c's own lane the two stand: the parked one further off it, same side
  _outRound(c, path, s, ahead, len) {
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    const off = (x, z, d) => { path.sample(Math.max(0, Math.min(path.length, c.s + d)), tmp); return (x - tmp.x) * -tmp.dz + (z - tmp.z) * tmp.dx; };
    let far = -Infinity, offV;
    for (const o of this.cars) {
      if (o === c || (o.state === 'drive' && !o.pulled)) continue;
      const dx = o.x - s.x, dz = o.z - s.z, a = dx * fx + dz * fz;
      if (a < -(len + o.spec.l) / 2 - 6 || a > 15 || Math.abs(-dx * fz + dz * fx) > 4) continue;
      offV ??= off(s.x, s.z, ahead);
      const offO = off(o.x, o.z, ahead - a);
      if (Math.abs(offO) < Math.abs(offV) + 0.4 || offO * offV < 0 && Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < 0.3) continue;
      far = Math.max(far, a + o.spec.l / 2);
    }
    return far;
  }

  // room to back off d metres: nobody behind it that close, on foot or on wheels
  _clearBehind(c, d, dynamic) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const near = (x, z, half) => { const dx = x - c.x, dz = z - c.z, al = dx * fx + dz * fz; return al < 0 && al > -(c.spec.l / 2 + half + d) && Math.abs(-dx * fz + dz * fx) < c.spec.w / 2 + 1; };
    if (this.cars.some((o) => o !== c && o.path && near(o.x, o.z, (o.spec.l || 4) / 2))) return false;
    return !dynamic.some((v) => near(v.physics.s.x, v.physics.s.z, 2.2)) && !(this.crossing || EMPTY).some((q) => near(q.x, q.z, 0.3)) && !this._bodyBehind(c, d);
  }
  // somebody on foot right behind it: the officer, whoever stands by, whoever walks at the road's edge (a car backed into the policeman who was sorting out the road for it)
  _bodyBehind(c, d) { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.spec.l / 2, hw = c.spec.w / 2 + 0.3; for (const L of [this.folk, this.verge]) if (L) for (let i = 0; i < L.length; i++) { const q = L[i], dx = q.x - c.x, dz = q.z - c.z, al = dx * fx + dz * fz; if (al < 0 && al > -(hl + d + 0.3) && q.rideOf !== c && Math.abs(-dx * fz + dz * fx) < hw) return true; } return false; }

  // the traffic and everything else on the road but itself (me), as a patrol car or a street racer sees it: the player's
  // car, those they've left about, other patrol cars and racers. (Told of the traffic alone, they drove into the
  // player's car where it stood, at 30-40 km/h, and into one another)
  // (and those who lie or stand on the road, for the police, the fire engine, the racers to go round)
  others(me) {
    if (this._oF !== this.frame || !this._others) {
      this._oF = this.frame; const M = this._oM ||= new WeakMap(), L = this._others = [];
      for (const v of this.dyn || EMPTY) {
        const s = v.physics?.s; if (!s || v.gone) continue;
        const P = v.physics.p || {}; let o = M.get(v); if (!o) M.set(v, (o = { of: v, spec: { w: P.width || 1.8, l: P.length || 4.4 }, state: 'drive', parked: false }));
        // (left standing, till it's driven off: nudged, it was one on its way again, and was pushed along)
        const sp = hyp(s.vx, s.vz); o.parked = (this._dynStop?.get(v) || 0) > 3 || (o.parked && sp < 4 && !(v.controls?.throttle > 0.1));
        o.x = s.x; o.z = s.z; o.yaw = s.yaw; o.v = o.parked ? 0 : sp; L.push(o);
      }
    }
    const L = this.cars.slice(); for (const o of this._others) if (o.of !== me) L.push(o); for (const q of this.folk || EMPTY) if (q.t > 1.5) { const o = q.as ||= { spec: { w: 0.9, l: 1 }, state: 'drive', parked: true, v: 0, folk: true }; o.x = q.x; o.z = q.z; o.yaw = q.yaw; o.spec.w = q.w + 0.5; o.spec.l = q.l + 0.4; L.push(o); }
    return L;
  }

  // the same for one in a race: the traffic, and only what's standing in the road beside it (the player stopped, a patrol
  // car). Those it races it races, it doesn't queue behind them
  standing(me) { return this.others(me).filter((o) => !o.of || o.v < 3); }

  // cars that each wait for the next, round in a ring back to the first (three at a small junction in Kannur, each across
  // the next one's way, stood till an officer came): after 8 s the drivers sort it out among themselves, one goes and
  // the others hold for it, as when an officer waves; if that didn't free it, another of them has a go
  _unlock(dt) {
    const K = this._ring;
    if (K) {
      const g = K.go, off = hyp(g.x - K.x, g.z - K.z) > 9; K.t -= dt;
      if (off || K.t <= 0 || g.state !== 'drive' || !this.cars.includes(g)) { for (const c of K.cars) c.jamGo = c.jamHold = false; this._ring = null; if (off) this.rings.freed++; }
      return;
    }
    if (this.frame % 20) return;
    for (const c of this.cars) {
      if (c.state !== 'drive' || c.v > 0.3 || !(c.stuckT > 8) || !c.whyCar) continue;
      // (out on the other side of the road and nose to nose with somebody there: back in behind what it was going round, whoever's behind it first)
      if ((c.lat || 0) > 1.3 && !(c.backT > 0) && c.whyCar.state === 'drive' && c.whyCar.v < 0.4 && Math.sin(c.whyCar.yaw) * Math.sin(c.yaw) + Math.cos(c.whyCar.yaw) * Math.cos(c.yaw) < -0.4) { if (this._clearBehind(c, 3.2, this.dyn || EMPTY)) { c.backT = 3; c.passT = 0; c.stuckT = 4; } else this._waveBack(c, this.dyn || EMPTY, 4); continue; }
      const L = []; let o = c;
      while (o && L.length < 7 && !L.includes(o) && o.state === 'drive' && o.v < 0.3 && !o.jamGo && !o.jamHold) { L.push(o); o = o.whyCar; }
      if (o !== c || L.length < 2) continue;
      const go = L.sort((a, b) => a.ringN - b.ringN || this._inBox(b) - this._inBox(a) || b.gapNow - a.gapNow)[0]; go.ringN++;
      for (const q of L) { q.jamGo = q === go; q.jamHold = q !== go; }
      this._ring = { t: 9, go, cars: L, x: go.x, z: go.z }; this.rings.n++;
      return;
    }
  }

  // the last way out of a knot nobody can undo (three streets of Mattannur stood three minutes, each full to the next junction): of those who've stood for more than half a minute where one can't see them - far off, or
  // behind houses - the one most others wait for is gone. One at a time. (All that lay the way one looked counted as seen, two hundred metres off behind a row of shops)
  _unjam() {
    if (this.frame % 45 !== 5 || !this.camera) return; const C = this.camera.position, W = this.world.collision; let best = null, bv = 0;
    for (const c of this.cars) {
      if (c.state !== 'drive' || !(c.sT > 35) || c.keep || c.incident || c.ckWait || c.ckHold) continue; const d = hyp(c.x - C.x, c.z - C.z); if (d < 28 || !(d > 110 || (c.sT > 80 && d > 42) || this._behindCam(c) || W?.blocked?.(C.x, C.z, c.x, c.z, C.y + 0.3))) continue;   /* (stood for more than eighty seconds, all of them: then it's one fewer forty metres off in sight of everybody, rather than a street that stands for good) */
      let v = c.sT * 0.2 - (c.line ? 12 : 0); for (const q of this.cars) if (q.whyCar === c || (q !== c && q.sT > 15 && Math.abs(q.x - c.x) < 9 && Math.abs(q.z - c.z) < 9)) v += 4; if (c.path?.kind === 'connector') v += 12; if (v > bv) { bv = v; best = c; }
    }
    if (best) { this.remove(best); this.rings.gone = (this.rings.gone || 0) + 1; }
  }

  // o is before c on c's own way: in its lane, over the junction, or in the lane after that; or simply ahead and facing the same way
  _leads(o, c) {
    const P = o.path, n = c.next, m = n?.next?.[0]; if (P && (P === c.path ? o.s > c.s : P === n || P === m || (n?.length < 8 && m?.length < 20 && m?.next?.includes(P)))) return true;
    return Math.cos(o.yaw - c.yaw) > 0.6 && (o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw) > 0;
  }

  // a knot: several have stood for a while, whatever each of them says it waits for (the one that says so waits for one who
  // is held by a third: only a perfect ring was undone, see _unlock). Who's bodily in whose way in the next eight metres? The
  // one with the fewest before it goes, the others hold, and those in its way back off (_inWay)
  _knot() {
    if (this._ring || this.frame % 20 !== 10) return; const S = this._stood ||= [], G = _ghost; S.length = 0;
    for (const c of this.cars) if (c.state === 'drive' && c.path && !c.parked) { if (!(c.sT > 1)) c.ringN = 0; else if (c.sT > 9 && c.v < 0.4 && !(c.backT > 0) && c.why !== 'person' && !c.ckWait && !c.ckHold) S.push(c); }
    if (S.length < 2) return; this.others(null); let best = null, few = 1e9, bb = null;
    for (const c of S) {
      const B = []; let px = c.x, pz = c.z, no = false; G.spec = c.spec;
      for (let k = 1; k <= 5 && !no; k++) {
        const P = this._pointAhead(c, k * 1.6, _pb), dx = P.x - px, dz = P.z - pz; G.yaw = hyp(dx, dz) > 0.4 ? Math.atan2(dx, dz) : c.yaw; G.x = px = P.x; G.z = pz = P.z;
        for (const o of this.cars) if (o !== c && Math.abs(o.x - G.x) < 13 && Math.abs(o.z - G.z) < 13 && !B.includes(o) && this._overlap(G, o)) {
          // (one before it that's going the same way, or can't go at all: not its turn)
          if (o.state !== 'drive' || this._leads(o, c)) { no = true; break; } B.push(o);
        }
        if (!no) for (const o of this._others) if (Math.abs(o.x - G.x) < 13 && Math.abs(o.z - G.z) < 13 && this._overlap(G, o)) { no = true; break; }
      }
      if (no) continue; let v = B.length + (c.ringN || 0) * 1.3 - Math.min(c.sT, 60) / 50 - (this._inBox(c) ? 2.4 : 0); for (const o of B) if (!this._clearBehind(o, 3.2, this.dyn || EMPTY)) v += 0.6;
      if (v < few) { few = v; best = c; bb = B; }
    }
    if (!best) return; const L = [best]; for (const q of this.cars) if (q !== best && q.state === 'drive' && (bb.includes(q) || (q.v < 1.5 && hyp(q.x - best.x, q.z - best.z) < 16 && !this._leads(q, best)))) L.push(q);   // (not those before it on its own way: they go too)
    for (const q of L) { q.jamGo = q === best; q.jamHold = q !== best; } best.ringN = (best.ringN || 0) + 1; this._ring = { t: 8 + 3 * bb.length, go: best, cars: L, x: best.x, z: best.z }; this.rings.n++;
  }

  // you in the knot, or somebody racing, or a patrol car, and wanting to go: whoever stands across their way backs off, those behind them first
  _makeWay() {
    if (this.frame % 10) return; this.others(null); const M = this._still ||= new WeakMap(), G = _ghost;
    for (const o of this._others) {
      const v = o.of, k = v.controls || EMPTY, you = v === this.yours; let q = M.get(v); if (!q || hyp(o.x - q.x, o.z - q.z) > 2.5) { if (you) this.youStuck = 0; M.set(v, { x: o.x, z: o.z, t: this.clock, w: -99, r: 1 }); continue; }
      if (you) this.youStuck = this.clock - q.w < 5 ? this.clock - q.t : 0;
      if (you ? k.throttle > 0.1 || k.brake > 0.1 : (v.role === 'racer' && !v.cruising) || v.wants || (v.role === 'police' && k.throttle > 0.1)) { q.w = this.clock; q.r = you && !(k.throttle > 0.1) ? -1 : 1; }
      if (this.clock - q.t < (you ? 4 : 8) || this.clock - q.w > 4) continue; const fx = Math.sin(o.yaw) * q.r, fz = Math.cos(o.yaw) * q.r;
      for (const c of this.cars) {
        if (c.state !== 'drive' || c.backT > 0 || Math.abs(c.x - o.x) > 11 || Math.abs(c.z - o.z) > 11 || c.v > 1) continue; if (Math.sin(c.yaw) * fx + Math.cos(c.yaw) * fz > 0.45) continue;   // (one that's going the same way goes on)
        G.spec = o.spec; G.yaw = o.yaw; let hit = false; for (let n = 1; n <= 3 && !hit; n++) { G.x = o.x + fx * n * 1.4; G.z = o.z + fz * n * 1.4; hit = this._overlap(G, c); } if (!hit) continue;
        if (this._clearBehind(c, 3.6, this.dyn || EMPTY)) c.backT = 2.8; else this._waveBack(c, this.dyn || EMPTY, 6);
      }
    }
  }

  // stopped too close up to something to steer out round it: back a couple of metres, whoever's behind first if need be
  _tooClose(c, g0, dt, dynamic) {
    c.closeT = g0 < (c.dodgeT > 0 ? 3 : 0.7) && c.v < 0.4 ? (c.closeT || 0) + dt : 0;
    if (c.closeT > 3 && !(c.backT > 0)) { if (this._clearBehind(c, 3.2, dynamic)) { c.backT = 2.4; c.closeT = 0; } else if (c.closeT > 5) { this._waveBack(c, dynamic, 3); c.closeT = 3; } }
  }

  // would c, going on along its way for d metres, touch o where it stands?
  _sweeps(c, o, d) {
    const G = _ghost2, w = G.spec; G.spec = c.spec; let px = c.x, pz = c.z, hit = false; for (let k = 1; k <= d && !hit; k += 1.1) { const P = this._pointAhead(c, k, _pb), dx = P.x - px, dz = P.z - pz; G.yaw = hyp(dx, dz) > 0.35 ? Math.atan2(dx, dz) : c.yaw; G.x = px = P.x; G.z = pz = P.z; hit = this._overlap(G, o); } G.spec = w; return hit;
  }
  // does anybody else's way go through there? (two pieces of the same road joined are no crossroads)
  _isCross(con, from) { return (con._xs ??= (this.graph.ins?.get(con.node) || []).some((l) => l !== from && !l.dead && l.edge !== from.edge && l.edge !== con.to?.edge) ? 1 : 2) === 1; }
  // the road c comes out into: is somebody standing where c would have to?
  _full(c) {
    const L = c.next.next?.[0]; if (!L) return null; const need = c.spec.l + 1.2; for (const o of L.cars) if (o !== c && o.state === 'drive' && !o.pulled && !o.parked && o.v < 1.2 && o.s - o.spec.l / 2 < need) return o;
    this.others(null); for (const o of this._others) { if (o.v > 0.6 || Math.abs(o.x - c.x) > 45 || Math.abs(o.z - c.z) > 45) continue; for (const k of [1, need * 0.5, need]) { L.sample(Math.min(L.length, k), _pa); const dx = _pa.x - o.x, dz = _pa.z - o.z, s = Math.sin(o.yaw), q = Math.cos(o.yaw); if (Math.abs(dx * q - dz * s) < o.spec.w / 2 + c.spec.w / 2 - 0.1 && Math.abs(dx * s + dz * q) < o.spec.l / 2 + 0.6) return true; } } return null;
  }

  // whoever's close behind c backs off a couple of metres, or the one behind that if it can't yet
  _waveBack(c, dynamic, n) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let o = null, near = c.spec.l / 2 + 7;
    for (const q of this.cars) {
      if (q === c || q.state !== 'drive') continue;
      const dx = q.x - c.x, dz = q.z - c.z, al = -(dx * fx + dz * fz);
      if (al > 0 && al < near && Math.abs(-dx * fz + dz * fx) < 2.5 && Math.sin(q.yaw) * fx + Math.cos(q.yaw) * fz > 0.3) { near = al; o = q; }
    }
    if (!o || o.backT > 0) return;
    if (this._back(o, dynamic, true)) return; if (n > 1) this._waveBack(o, dynamic, n - 1);
  }

  // (one standing still further on than dStill only if it's alongside: a car stopped in its own lane beyond the
  // stretch needed to get by is no danger - waiting for one that was itself waiting at the junction behind, held up
  // by the queue there, the street locked solid)
  _oncomingClear(c, d, dStill = d) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    for (const o of this.cars) {
      if (o === c || o.state !== 'drive' || o.spec.bike || (c.jamGo && o.jamHold)) continue;   // (held by an officer clearing a jam: this one goes)
      const dx = o.x - c.x, dz = o.z - c.z, ah = dx * fx + dz * fz;
      if (ah < 0 || ah > d || (o.v < 0.5 && ah > dStill)) continue;
      if (Math.abs(-dx * fz + dz * fx) > 5) continue;
      if (Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < -0.5) return false;
    }
    return true;
  }

  _separate(dt, dynamic) {
    // (the physics-driven ones by the player too: pushed apart only to touching, two nose to nose in a junction each
    // waited on the other for good - a private bus and an Ertiga at Valiyannur, half a minute; one is held now)
    const K = this.cars.filter((c) => c.state === 'drive' && c.dist < 160), now = this._sepT = (this._sepT || 0) + dt;
    for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
      const a = K[i], b = K[j], r = ((a.spec.l || 4.5) + (b.spec.l || 4.5)) / 2;
      if (Math.abs(a.x - b.x) > r || Math.abs(a.z - b.z) > r) continue;
      if (!this._overlap(a, b)) continue;
      const aA = (b.x - a.x) * Math.sin(a.yaw) + (b.z - a.z) * Math.cos(a.yaw), bA = (a.x - b.x) * Math.sin(b.yaw) + (a.z - b.z) * Math.cos(b.yaw);
      const aSeesB = aA > 0, bSeesA = bA > 0;
      // (each with the other ahead: the one further from it waits, as each decides for itself in _drive - here the
      // later one waited regardless, and in Thalassery a car on its turn and one held at the junction's mouth, each
      // waiting on the other, stood one in the other for minutes)
      const both = Math.abs(aA - bA) < 1 ? (a.id > b.id ? a : b) : aA > bA ? a : b;
      let hold = a.jamHold && b.jamGo ? a : b.jamHold && a.jamGo ? b : aSeesB && !bSeesA ? a : bSeesA && !aSeesB ? b : both;
      // (the same one till they're apart: chosen afresh each time, first one gave way and then the other, and neither came out; after six seconds without getting anywhere, the other)
      const P = a.sep?.o === b ? a.sep : (a.sep = { o: b, who: hold, t: 0, last: 0, all: 0 }); if (now - P.last > 1) { P.who = hold; P.t = P.all = 0; } P.last = now; if ((P.t += dt) > 6) { P.t = 0; P.who = P.who === a ? b : a; } hold = P.who; if (a.path === b.path && !a.phys && !b.phys && Math.abs(a.s - b.s) > 0.6) hold = P.who = a.s < b.s ? a : b;   // (one behind the other in a line of them: always the one behind)
      // (five seconds of that and still in each other - neither has room to get out: one of them is gone, if nobody sees it. A Brezza and a Dzire stood in one another in Thalassery for half a minute)
      if ((P.all += dt) > 5 && this.camera && !hold.keep && !hold.incident) { const C = this.camera.position, d = hyp(hold.x - C.x, hold.z - C.z); if (d > 110 || (d > 24 && (this._behindCam(hold) || this.world.collision?.blocked?.(C.x, C.z, hold.x, hold.z, C.y + 0.3)))) { hold.jamOff = true; hold.sT = 99; hold.outT = 1; } }
      hold.blockT = 0.5; hold.v = Math.min(hold.v, 0.5);
      // (and one that only follows its line comes back out along it, as slowly as it went in: held where it was, it stood in the other)
      if (!hold.phys && hold.path && hold.s > 0.5) { hold.v = 0; const d = Math.min(hold.s, 1.8 * dt), B = hold.bk; hold.s -= d; if (B) { B.x -= Math.sin(B.yaw) * d; B.z -= Math.cos(B.yaw) * d; hold.x = B.x; hold.z = B.z; } else this._place(hold); }   // (a two-wheeler's place is its own body's: that has to come back too)
      // (still in it after a moment: the held one backs off a couple of metres, or if it's got no room behind it the
      // other does. A bus on a tight left into a narrow street in Thalassery and the car waiting at its mouth, each in
      // the other's way, stood one in the other half a minute)
      if (!(a.backT > 0 || b.backT > 0) && (hold.heldT = (hold.heldT || 0) + dt) > 1.2) {
        if (this._backOff(aSeesB ? a : null, bSeesA ? b : null, hold, dynamic)) hold.heldT = 0;
      }
    }
    // (and two standing face to face at a junction, each waiting for the other, near but not touching: one on its turn
    // and one at the mouth of the street it was turning into, in Mattannur, stood so for over a minute)
    for (const a of K) {
      const b = a.whyCar;
      if (!b || b.whyCar !== a || a.id > b.id || a.v > 0.3 || b.v > 0.3 || a.backT > 0 || b.backT > 0 || b.state !== 'drive') { if (a.wedgeT) a.wedgeT = 0; continue; }
      a.wedgeT = (a.wedgeT || 0) + dt;
      if (a.wedgeT > 2.5 && this._backOff(a, b, a, dynamic)) a.wedgeT = 0;
    }
  }

  // somebody right before its nose, neither of the two going anywhere: a word from the driver, and they take a step to the side (a motorbike and four people waited for each other at the road's edge for three minutes)
  _aside(c, q, r) {
    const p = q.who ? q : q.p; if (!p?.who || p.down || p.dodge > 0 || p.crossing || p.kerb || p.fight || p.flee || p.shove) return;
    const s = r >= 0 ? 1.2 : -1.2; p.dodge = 0.7; p.dx = -Math.cos(c.yaw) * s; p.dz = Math.sin(c.yaw) * s; if (c.honk <= 0) { c.honk = 6; bus.emit('traffic:honk', { x: c.x, z: c.z, type: c.type }); }
  }
  // does it stand in the middle of a junction, if only with its tail? Then it goes first, out of everybody's way (a bus that had just turned was told to wait, and those let go instead couldn't get past the end of it)
  _inBox(c) { return c.path?.kind === 'connector' || (c.path?.kind === 'lane' && c.s < c.spec.l / 2 + 0.8) ? 1 : 0; }
  // a hand's breadth at a time over to its own side of the road, where there's nobody and nothing. -> true while it still moves
  _edge(c, dt) {
    if (c.path?.kind !== 'lane' || c.v > 0.5) return false; const to = -Math.min(0.55, kerbRoom(c.path)); if (!(c.lat > to + 0.03)) return false;
    const d = Math.min(0.22 * dt, c.lat - to); c.path.sample(c.s, tmp); const mx = tmp.dz * d, mz = -tmp.dx * d, hl = c.spec.l / 2 + 0.2, hw = c.spec.w / 2, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    for (const L of [this.folk, this.verge, this.crossing]) if (L) for (const q of L) { const dx = q.x - c.x, dz = q.z - c.z, r = dz * fx - dx * fz; if (q.rideOf !== c && r < 0 && r > -(hw + 0.45) && Math.abs(dx * fx + dz * fz) < hl) return false; }
    const G = this._eg ||= { spec: null, x: 0, z: 0, yaw: 0 }; G.spec = c.spec; G.yaw = c.yaw; G.x = c.x + tmp.dz * 0.15; G.z = c.z - tmp.dx * 0.15; for (const q of this.cars) if (q !== c && Math.abs(q.x - c.x) < 12 && Math.abs(q.z - c.z) < 12 && this._overlap(G, q) && !this._overlap(c, q)) return false; for (const q of this._others || EMPTY) if (Math.abs(q.x - c.x) < 12 && Math.abs(q.z - c.z) < 12 && this._overlap(G, q) && !this._overlap(c, q)) return false;
    c.x += mx; c.z += mz; if (this._footprintBlocked(c)) { c.x -= mx; c.z -= mz; return false; } c.lat -= d; if (c.latT > c.lat) c.latT = c.lat; if (c.phys) { c.phys.s.x += mx; c.phys.s.z += mz; } if (c.bk) { c.bk.x += mx; c.bk.z += mz; } return true;
  }
  // asked to make room: it backs off a couple of metres, if there's room behind it. -> true if it does
  _back(c, dynamic, now = false) { if ((!now && !this._backs(c)) || !this._clearBehind(c, c.spec.bike ? 2.2 : 3.2, dynamic)) return false; c.backT = 2.4; return true; }
  // can it back off when it's asked to? (a two-wheeler is walked back by its rider, once it has stood a while: nobody ever asked one, and a motorbike and a scooter nose to nose in the middle of a junction held up a whole town)
  _backs(c) { return !c.spec.bike || c.sT > 12; }
  // one of two in each other's way backs off a couple of metres: the one still in its lane rather than the one on its
  // turn, else `first`, if it's got room behind it. (null: that one's no help backing off)
  _backOff(a, b, first, dynamic) {
    const turning = (c) => c?.path?.kind === 'connector', L = turning(a) && !turning(b) ? [b, a] : turning(b) && !turning(a) ? [a, b] : first === b ? [b, a] : [a, b];
    for (const c of L) if (c && this._back(c, dynamic)) return true;
    return false;
  }

  // an officer clearing a jam waves c on past o, which he's holding: is o's body in c's next few metres? Then it backs
  // off, if it's got room, and c waits for that. No room: those behind it back off first, or c gives way itself; after 24 s
  // one of the two goes that nobody is looking at, and only after 45 s does c go by regardless, so that a jam always clears.
  // (It did that after 5 s, and in Peravoor two cars stood 1.4 m inside each other)
  // (Waved on, a car took no notice of the held ones at all, and drove through them on Mattannur's narrow street)
  _inWay(c, o, dt, dynamic) {
    if (this._leads(o, c)) return true;   // (it goes on by itself, it doesn't back off: round a bend, backing off, it backed into the one behind it)
    const reach = (c.spec.l + o.spec.l) / 2 + 3.5;
    if (Math.abs(c.x - o.x) > reach || Math.abs(c.z - o.z) > reach || (c.jamThru && !this._inView(c) && Math.cos(c.yaw - o.yaw) < 0.5)) return false;   // (through somebody only where nobody sees it, and never through the one it follows)
    const P = this._pointAhead(c, 3.2, _pb), dx = P.x - c.x, dz = P.z - c.z, G = _ghost;
    G.spec = c.spec; G.yaw = hyp(dx, dz) > 0.5 ? Math.atan2(dx, dz) : c.yaw;
    let hit = false;
    for (let k = 1; k <= 3 && !hit; k++) { G.x = c.x + dx * k / 3; G.z = c.z + dz * k / 3; hit = this._overlap(G, o); }
    // (o behind its middle already: it's past)
    if (!hit || (o.x - c.x) * Math.sin(c.yaw) + (o.z - c.z) * Math.cos(c.yaw) < 0) return false;
    if (c.v < 0.5) { c.jamWait = (c.jamWait || 0) + dt; c.jamAll = (c.jamAll || 0) + dt; }
    // (nose to nose on a narrow street, each half a metre too far over to the middle: both edge over to their own side, as one does there. They stood like that for five minutes, two queues and a police jeep behind them)
    if (c.jamWait > 3 && Math.cos(c.yaw - o.yaw) < -0.6) { const a = this._edge(c, dt), b = this._edge(o, dt); if (a || b) return true; }
    if (!(o.backT > 0) && this._back(o, dynamic)) { /* (it makes room) */ }
    else if (c.jamWait > 5 && !(o.backT > 0) && !(c.backT > 0)) { c.jamWait = 1.5; this._waveBack(o, dynamic, 4); if (!(o.backT > 0)) this._back(c, dynamic); }
    if (c.jamAll > 24) { const g = !this._inView(o) ? o : !this._inView(c) ? c : null; if (g) { g.jamOff = true; c.jamAll = 12; } else if (c.jamAll > 45) c.jamThru = true; }
    return true;
  }

  _overlap(a, b) {
    const box = (c) => ({ w: (c.spec.w || 1.8) / 2, l: (c.spec.l || 4.5) / 2, cs: Math.cos(c.yaw), sn: Math.sin(c.yaw) });
    const A = box(a), B = box(b), dx = b.x - a.x, dz = b.z - a.z;
    for (const [ux, uz] of [[A.sn, A.cs], [A.cs, -A.sn], [B.sn, B.cs], [B.cs, -B.sn]]) {
      const ra = A.l * Math.abs(A.sn * ux + A.cs * uz) + A.w * Math.abs(A.cs * ux - A.sn * uz), rb = B.l * Math.abs(B.sn * ux + B.cs * uz) + B.w * Math.abs(B.cs * ux - B.sn * uz);
      if (ra + rb - Math.abs(dx * ux + dz * uz) <= 0.05) return false;
    }
    return true;
  }

  // two oriented boxes (x/z): if a overlaps the stopped o, move a out along the shallowest axis and take away its
  // velocity into o
  _pushOut(a, o) {
    const q = this._gapVec(a, o); if (!q) return null; const { nx, nz, best } = q;
    const S = a.phys.s;
    S.x += nx * best; S.z += nz * best; a.x = S.x; a.z = S.z;
    const vn = S.vx * nx + S.vz * nz;
    if (vn < 0) { S.vx -= vn * nx; S.vz -= vn * nz; }
    return q;
  }
  // the shortest way for a out of o: { nx, nz, best (how far) }, or null
  _gapVec(a, o) {
    const box = (c) => { const d = c.downK?.() || 0, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); return { x: c.x - cs * d, z: c.z + sn * d, w: d ? 0.58 : (c.spec.w || 1.8) / 2, l: (c.spec.l || 4.5) / 2, cs, sn }; };
    const A = box(a), B = box(o), dx = A.x - B.x, dz = A.z - B.z;
    let best = Infinity, nx = 0, nz = 0;
    for (const [ux, uz] of [[A.sn, A.cs], [A.cs, -A.sn], [B.sn, B.cs], [B.cs, -B.sn]]) {
      const ra = A.l * Math.abs(A.sn * ux + A.cs * uz) + A.w * Math.abs(A.cs * ux - A.sn * uz), rb = B.l * Math.abs(B.sn * ux + B.cs * uz) + B.w * Math.abs(B.cs * ux - B.sn * uz);
      const d = dx * ux + dz * uz, pen = ra + rb - Math.abs(d);
      if (!(pen > 0)) return null;
      if (pen < best) { best = pen; nx = ux * Math.sign(d || 1); nz = uz * Math.sign(d || 1); }
    }
    return { nx, nz, best };
  }

  _physDrive(c, dt, vDes) {
    const TV = TRAFFIC_VEHICLES[c.type];
    if (!c.phys) {
      const P = new VehiclePhysics({ ...TV.params }, this.world);
      const A = axlesOf(c.type); if (A) P.setHubs(A.hubs);
      P.place(c.x, c.z, c.yaw, c.y);
      P.s.vx = Math.sin(c.yaw) * c.v; P.s.vz = Math.cos(c.yaw) * c.v;
      c.phys = P; c.ctl = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false };
    }
    const P = c.phys, s = P.s, k = c.ctl;
    // progress along the lane: the forward part of the real velocity
    c.path.sample(c.s, tmp);
    const along = s.vx * tmp.dx + s.vz * tmp.dz;
    if (c.backT > 0) c.s = Math.max(0, c.s + Math.min(0, along) * dt); else this._advance(c, Math.max(0, along) * dt, false);
    // steer at a point ahead (further at speed), like a driver looking down the road
    const sp = hyp(s.vx, s.vz), T = this._pointAhead(c, 3.2 + sp * 0.55, _pa);
    let diff = Math.atan2(T.x - s.x, T.z - s.z) - s.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    k.steer = clamp(-diff * 2.4, -1, 1);
    // speed: the acceleration the traffic logic asks for (computed from the real speed), by throttle and brake
    const acc = c.acc || 0;
    k.throttle = acc > 0.05 ? clamp(0.2 + acc / 2.2 * 0.8, 0, 1) : 0;
    k.brake = acc < -0.3 ? clamp(-acc / 7, 0.12, 1) : 0;
    if (c.gapNow < 0.6) { k.throttle = 0; k.brake = 1; }
    k.handbrake = 0;
    if (vDes < 0.3 && sp < 0.8 && acc <= 0.05) { k.throttle = 0; k.brake = 0; k.handbrake = 1; }  // held at a stop (braking there would reverse)
    // (rolling backwards: the brake pedal is the way back from a standstill, so whoever braked hard for somebody behind them, backing off, went at them all the faster - 12 km/h, at the officer directing the traffic. At a walk, and
    // only as long as there's nobody and nothing behind. Not stopped dead: held cars easing back is what opens a full junction, without it eleven stood at its mouths for good)
    { const back = -(s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw)); if (!(c.backT > 0) && back > 0.12) { if (!this._clearBehind(c, 1.2, this.dyn || EMPTY)) { k.brake = 0; if (!(k.throttle > 0)) k.handbrake = 1; } else if (back > 1.2) k.brake = 0; } }
    if (c.backT > 0) { c.backT -= dt; k.throttle = 0; k.handbrake = 0; k.steer = 0; k.brake = along > -1.1 ? 0.45 : 0; }   // (backing off, see _drive)
    { const t = Math.min(dt, 0.1), n = Math.max(1, Math.ceil(t * 60 - 1e-3)); for (let i = 0; i < n; i++) P.step(t / n, k); }   // (as many steps as fill this picture exactly: see Vehicle.update)
    P.events.length = 0;
    c.x = s.x; c.z = s.z; c.y = s.y; c.yaw = s.yaw; c.pitch = s.pitch; c.roll = s.roll; c.wy = s.wheelOff;   // (its wheels where its springs have them)
    c.steer = s.wheelSteer ?? k.steer * 0.5;
    c.brake = k.brake > 0.1 || k.handbrake ? 1 : 0;
    c.v = sp;
    // leash: a car pushed off its lane (by a crash, or running wide round a corner) goes back to the traffic model
    // there: 3 m off its line, or 1.5 s off the carriageway altogether (never driving on across a lawn or a yard)
    c.path.sample(c.s, tmp);
    c.offT = this.world.onCarriageway && !this.world.onCarriageway(s.x, s.z, c.dodgeT > 0 ? 1.4 : 0.6) ? (c.offT || 0) + dt : 0;
    // (put back on its lane there and then, and kept to the traffic model a moment: within the physics' range the next
    // frame made it a new body where it stood, so a car run wide into a wall stayed against it for good, its place
    // on its lane running on ahead at 8 m/s)
    if (hyp(tmp.x - tmp.dz * c.lat - s.x, tmp.z + tmp.dx * c.lat - s.z) > 3 || c.offT > 1.5) { this._fromHere(c); c.phys = c.wy = null; c.offT = 0; c.kinT = 2; this._place(c); }
  }

  // A two-wheeler near the player rides like one: it steers (pure pursuit) at a point ahead on its line, its turn
  // rate limited by how far it can lean, so it takes corners in smooth arcs and leans with the real turn
  // (tan(lean) = v * yawRate / g), sways upright as it slows, and puts a foot down (tipped onto it) when stopped.
  _bikeDrive(c, dt) {
    if (!c.bk) { this._place(c); c.bk = { x: c.x, z: c.z, yaw: c.yaw, yr: 0 }; }
    const B = c.bk, v = c.v;
    if (c.backT > 0) {   // (walked back a couple of metres, see _drive)
      c.backT -= dt; c.v = 0; const d = 0.8 * dt; B.x -= Math.sin(B.yaw) * d; B.z -= Math.cos(B.yaw) * d; c.s = Math.max(0, c.s - d);
    }
    const Ld = 2.2 + v * 0.45, T = this._pointAhead(c, Ld, _pa);
    let diff = Math.atan2(T.x - B.x, T.z - B.z) - B.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    const dist = hyp(T.x - B.x, T.z - B.z) || Ld;
    const maxYr = Math.min(1.8, 9.81 * Math.tan(0.7) / Math.max(v, 0.5));
    const want = clamp(2 * v * Math.sin(diff) / dist, -maxYr, maxYr) + (v < 0.5 ? diff * 0.6 : 0);
    B.yr += (want - B.yr) * (1 - Math.exp(-dt * 7));       // the lean (and so the turn) takes a moment to build
    B.yaw += B.yr * dt;
    B.x += Math.sin(B.yaw) * v * dt; B.z += Math.cos(B.yaw) * v * dt;
    // its place on the lane follows the bike: up to where the rider now is along it (a lane position integrated
    // from the speed drifted ahead of or behind the bike, which then snapped), and always a little forward when
    // moving (so a rider sideways to a very short lane piece can't circle its own aiming point)
    c.path.sample(c.s, tmp);
    const ahead = (B.x - (tmp.x - tmp.dz * c.lat)) * tmp.dx + (B.z - (tmp.z + tmp.dx * c.lat)) * tmp.dz;
    this._advance(c, clamp(ahead, v > 1 ? 0.2 * v * dt : 0, v * dt * 2 + 0.3), false);
    // pushed far off its line (a shunt, a lane change into a gap): rejoin it
    this._place(c);
    if (hyp(c.x - B.x, c.z - B.z) > 4.5) { B.x = c.x; B.z = c.z; B.yaw = c.yaw; B.yr = 0; }
    c.x = B.x; c.z = B.z; c.yaw = B.yaw;
    if (this.world.kerala) this._stand(c);
    c.pitch = lerp(c.pitch, c.slope || 0, 1 - Math.exp(-dt * 14));
    const lean = v < 0.6 ? -0.12 : -Math.atan(clamp(v * B.yr / 9.81, -0.9, 0.9));   // stopped: leaning onto the left foot
    c.roll = lerp(c.roll || 0, lean, 1 - Math.exp(-dt * (v < 0.6 ? 3 : 6)));
    c.footDown = v < 0.6;
  }

  // A trip for a vehicle: a real place a sensible way off. Autos hop between nearby places (fares), cars go further
  // (homes, shops, offices), lorries and pickups to the markets and commercial streets, buses run between towns
  _trip(c) {
    const all = this.world.index?.places;
    if (!all?.length || !this.world.kerala) return;
    // (the places within ~4.5 km, kept while the traffic stays round here)
    if (!this._pl || hyp(this._pl.x - c.x, this._pl.z - c.z) > 1500) this._pl = { x: c.x, z: c.z, list: all.filter((q) => hyp(-q[3] - c.x, q[4] - c.z) < 4500) };
    const P = this._pl.list;
    if (!P.length) return;
    const lo = c.type === 'auto' ? 200 : c.spec.bike ? 300 : 400, hi = c.type === 'auto' ? 900 : c.spec.bus ? 4000 : c.type === 'lorry' || c.type === 'minitruck' ? 2500 : 2000;
    const want = c.spec.bus ? /^(town|city|suburb)$/ : c.type === 'lorry' || c.type === 'minitruck' ? /^(town|city|suburb|quarter|village)$/ : /./;
    for (let k = 0; k < 14; k++) {
      const q = P[Math.floor(this.R() * P.length)], x = -q[3], z = q[4], d = hyp(x - c.x, z - c.z);
      if (d >= lo && d <= hi && want.test(q[0])) { c.dest = { x, z, name: q[1] }; return; }
    }
    // (none drawn: somewhere ahead along the way, so it still heads off purposefully)
    const a = c.yaw + (this.R() - 0.5) * 1.2, r = lo + this.R() * (hi - lo);
    c.dest = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, name: '' };
  }

  // Every vehicle is going somewhere (a trip, see _trip): at a junction it takes the way that brings it nearer, mostly
  // (some wander: shortcuts, errands on the way), and without a trip carries on straight more often than it turns
  _chooseNext(path, c = null) {
    const opts = path.next;
    if (!opts.length) return null;
    if (opts.length === 1) return opts[0];
    if (c?.line && this.buses) return this.buses.choose(c, path, opts);
    const R = this.R, D = c?.dest;
    const endOf = (o) => { const q = (o.to || o).pts; return q[q.length - 1]; };
    const d0 = D ? hyp(path.pts[path.pts.length - 1][0] - D.x, path.pts[path.pts.length - 1][1] - D.z) : 0;
    let total = 0;
    // (a bus or a lorry keeps to the roads it fits: not into a village street when there's another way)
    const fits = (o) => { const L = o.to || o; return !c?.spec?.bigRoads || ((L.edge?.cls ?? 0) <= 4 && !L.edge?.light); };   /* (nor over an old steel bridge that's closed to them) */
    const anyFits = opts.some(fits);
    const w = opts.map((o) => {
      let x = o.turn === 'straight' ? 3 : o.turn === 'uturn' ? 0.05 : 1;
      if (anyFits && !fits(o)) x *= 0.001;
      if ((o.to || o).quiet) x *= 0.02;   // (drawn along a bigger road's own carriageway, see KeralaLanes)
      if (!c?.line) { const n = this._queue(o.to || o); if (n > 1) x *= n > 3 ? 0.02 : 0.12; }   /* (they can see it: a queue standing in there. Another way, then) */
      if (this.avoid?.length && !c?.line && this._into(o, path)) x *= 0.08;   // (told of a jam that way: ControlRoom)
      if (D && o.turn !== 'uturn') { const [ex, ez] = endOf(o), gain = d0 - hyp(ex - D.x, ez - D.z); x *= Math.exp(Math.max(-3, Math.min(3, gain / 25))); }
      total += x; return x;
    });
    let r = R() * total;
    for (let i = 0; i < opts.length; i++) { r -= w[i]; if (r <= 0) return opts[i]; }
    return opts[0];
  }

  // how many stand in that road, and have stood for a while? (looked up again after a second)
  _queue(L) { if (L._qt > this.clock - 1 && L._qt <= this.clock) return L._qn; let n = 0; for (const o of L.cars) if (o.state === 'drive' && !o.pulled && !o.parked && o.v < 0.6 && (o.sT || 0) > 5) n++; L._qt = this.clock; L._qn = n; return n; }
  // does this way lead into somewhere that's to be gone round? (Whoever's in it already, or can only go there, isn't asked)
  _into(o, from) { const L = (o.to || o).pts; for (const A of this.avoid) { const e = from.pts[from.pts.length - 1]; if (hyp(e[0] - A.x, e[1] - A.z) < A.r * 0.6) continue; for (const q of L) if (hyp(q[0] - A.x, q[1] - A.z) < A.r) return true; } return false; }

  // two turns through a junction that come within `clear` of each other anywhere (cross, or meet in the street they
  // both go into): worked out once a pair and kept
  _conflicts(a, b, clear) {
    const C = this._conf || (this._conf = new WeakMap());
    let m = C.get(a); if (!m) C.set(a, (m = new WeakMap()));
    let r = m.get(b);
    if (r === undefined) {
      let best = Infinity;
      const near = (P, Q) => {
        for (const [x, z] of P) for (let i = 1; i < Q.length; i++) {
          const ax = Q[i - 1][0], az = Q[i - 1][1], dx = Q[i][0] - ax, dz = Q[i][1] - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = ax + dx * t - x, ez = az + dz * t - z;
          best = Math.min(best, ex * ex + ez * ez);
        }
      };
      near(a.pts, b.pts); near(b.pts, a.pts);
      // (and two pieces that cross between their points: two straight lanes of two points each crossing in the
      // middle are nowhere near each other's points)
      const A = a.pts, B = b.pts, side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      for (let i = 1; i < A.length && best > 0; i++) for (let j = 1; j < B.length; j++) {
        if (side(A[i - 1], A[i], B[j - 1]) * side(A[i - 1], A[i], B[j]) < 0 && side(B[j - 1], B[j], A[i - 1]) * side(B[j - 1], B[j], A[i]) < 0) { best = 0; break; }
      }
      r = Math.sqrt(best);
      m.set(b, r);
    }
    return r < clear;
  }

  // the way a car you, a patrol or a racer drives will go through junction `node`, straight on along the street it's on:
  // [the piece of the lanes in the junction, how far off its start is], or null (looked up again every 3 m it goes)
  _wayTo(v, node) {
    const q = v.physics.s, F = (v._way ||= { x: Infinity, z: 0, lane: null, s: 0 });
    if (Math.abs(q.x - F.x) + Math.abs(q.z - F.z) > 3) {
      const sp = hyp(q.vx, q.vz) || 1, ux = q.vx / sp, uz = q.vz / sp; let bd = 4;
      F.x = q.x; F.z = q.z; F.lane = null;
      for (const l of this.graph.lanesNear(q.x, q.z, 0, 60)) for (let i = 1; i < l.pts.length; i++) {
        const a = l.pts[i - 1], b = l.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = hyp(dx, dz) || 1; if ((dx * ux + dz * uz) / L < 0.7) continue;
        const t = clamp(((q.x - a[0]) * dx + (q.z - a[1]) * dz) / (L * L), 0, 1), d = hyp(a[0] + dx * t - q.x, a[1] + dz * t - q.z);
        if (d < bd) { bd = d; F.lane = l; F.s = l.cum[i - 1] + L * t; }
      }
    }
    let l = F.lane, base = -F.s - hyp(q.x - F.x, q.z - F.z);
    for (let k = 0; l && k < 6 && base < 90; k++) {
      if (l.kind === 'connector' && l.node === node) return [l, base];
      base += l.length;
      l = l.kind === 'connector' ? l.next?.[0] : l.next?.find((n) => n.kind === 'connector' && n.turn === 'straight') || l.next?.[0];
    }
    return null;
  }
  // would this car, going into its turn from `toEnd` m short of it, be in the way of that one (going straight on as it is)?
  // `most`: only of one going less than this much the same way (cosine)
  _turnsAcross(c, turn, toEnd, fx, fz, v, most) {
    const q = v.physics.s, sp = hyp(q.vx, q.vz);
    if (sp < 3 || Math.abs(q.x - c.x) > 90 || Math.abs(q.z - c.z) > 90) return false;
    const ux = q.vx / sp, uz = q.vz / sp, dot = ux * fx + uz * fz;
    if (dot > most || (dot < -0.5 && turn.turn === 'straight')) return false;
    const P = v.physics.p || {}, half = ((P.width || 1.8) + c.spec.w) / 2 + 0.4, l = P.length || 4.4;
    let e1 = -1, e2 = -1, a1 = 0, a2 = 0;   // (how far into the turn it gets in the other's way and out of it, and where)
    for (let e = 0; e <= turn.length; e += 0.75) {
      turn.sample(e, tmp);
      const dx = tmp.x - q.x, dz = tmp.z - q.z, al = dx * ux + dz * uz;
      if (al > 0 && Math.abs(-dx * uz + dz * ux) < half) { if (e1 < 0) { e1 = e; a1 = a2 = al; } e2 = e; a1 = Math.min(a1, al); a2 = Math.max(a2, al); } else if (e1 >= 0) break;
    }
    // (its street bends on the way: straight ahead of its bonnet it missed the turn, and an auto turned right across the
    // player's bow at Kannur's middle. Along the street it's on, then, and on through the junction)
    if (e1 < 0) {
      const way = this._wayTo(v, turn.node); if (!way) return false;
      const [g, base] = way, pt = (this._wp ||= {});
      for (let e = 0; e <= turn.length; e += 0.75) {
        turn.sample(e, tmp); let bd = half, al = -1;
        for (let u = 0; u <= g.length; u += 0.75) { g.sample(u, pt); const d = hyp(pt.x - tmp.x, pt.z - tmp.z); if (d < bd) { bd = d; al = base + u; } }
        if (al > 0) { if (e1 < 0) { e1 = e; a1 = a2 = al; } e2 = e; a1 = Math.min(a1, al); a2 = Math.max(a2, al); } else if (e1 >= 0) break;
      }
      if (e1 < 0) return false;
    }
    // (there at the soonest pulling away at 2 m/s2; out of it at the latest slowed to the 4.5 m/s it takes the turn at.
    // Taken as pulling away for both, one was across 1.5 s longer than it counted on)
    const d1 = Math.max(0, toEnd + e1 - c.spec.l / 2), d2 = toEnd + e2 + c.spec.l / 2, v1 = Math.min(c.v, 4.5), pull = Math.min(1.5, c.kind[0] * 0.85), up = (4.5 * 4.5 - v1 * v1) / (2 * pull);
    const tIn = (Math.sqrt(c.v * c.v + 4 * d1) - c.v) / 2, tOut = d2 < up ? (Math.sqrt(v1 * v1 + 2 * pull * d2) - v1) / pull : (4.5 - v1) / pull + (d2 - up) / 4.5;
    // (and how much longer than that they'd want is their own affair: the older, and the more careful, the longer)
    if (Brain.ready && this.clock > c.turnT) { c.turnT = this.clock + 0.5; c.turnM = clamp(gapWanted(c.drv, c.giveT, clamp(tOut, 3.4, 6.2), this.rain || 0) - clamp(tOut, 3.4, 6.2), 0.8, 2.6); }
    return (a1 - l / 2) / sp < Math.min(8, tOut + c.turnM) && (a2 + l / 2) / sp > tIn - 0.5;
  }

  _drive(c, dt, dynamic) {
    const path = c.path;
    // stopped at the kerb (a bus at its stop, an auto dropping someone off): wait, then pull out
    // (held at a police check until the officer waves it on: KeralaPolice releases it)
    if (c.ckHold || c.taken) c.dwell = Math.max(c.dwell, 0.5);   // (or somebody's on their way to its door: OnFoot._taking)
    if (c.dwell > 0) {
      c.dwell -= dt;
      // (one with a body of its own stands on its brakes: moved along its lane as if it had none, it sprang back to where its body was as it set off, 0.4 to 1 m)
      if (c.phys && c.dist < 80) { c.acc = c.v > 0.12 ? -3.6 : 0; c.gapNow = c.v > 0.4 ? 9 : 0.5; this._physDrive(c, dt, 0); c.prevYaw = c.yaw; }
      else { c.phys = c.wy = null; c.v = Math.max(0, c.v - 6 * dt); c.brake = 1; c.lat = lerp(c.lat, c.latT || 0, 1 - Math.exp(-dt * 1.5)); this._advance(c, c.v * dt); }
      // (a look in the mirror before pulling out: not into whoever's just coming by. One bus pulled out into another alongside it, and the two were one bus till they were thrown apart)
      if (c.dwell <= 0 && c.pulled && (c.mirror = (c.mirror || 0) + dt) < 25) { for (const L of [path, ...(path.siblings || [])]) if ((L === path || (L.laneIndex || 0) < 2) && L.cars.some((o) => o !== c && o.v > 0.8 && o.s > c.s - c.spec.l / 2 - 7 - o.v * 2.2 && o.s < c.s + (c.spec.l + o.spec.l) / 2 + 2)) { if (L === path || c.lat > -0.6) { c.dwell = 0.3; break; } } }
      if (c.dwell <= 0) { c.pulled = false; c.latT = 0; c.dwell = 0; c.mirror = 0; }
      return;
    }
    if (!c.next && path.kind === 'lane' && path.length - c.s < 40) c.next = this._chooseNext(path, c);
    // indicating: from 35 m before the turn until it's made (1 left, -1 right, 0 straight on; a U-turn is to the right)
    { const t = path.kind === 'connector' ? path.turn : path.length - c.s < 35 && c.next?.kind === 'connector' ? c.next.turn : null; c.ind = t === 'left' ? 1 : t === 'right' || t === 'uturn' ? -1 : 0; }
    // --- leader search ---
    let gap = 1e9, leadV = 0;
    c.why = null; c.whyCar = null;   // (what holds it up, for the tests: a word, and the car if it's one)
    const cars = path.cars;
    // two-wheelers keep to the kerb (left) and filter out past slower traffic, the way Kerala rides
    const bike = c.spec.bike;
    if (bike) {
      const lw = (path.edge?.type?.lanes ?? 1) > 0 ? 1 : 1;
      if (c.filterT > 0) c.filterT -= dt;
      c.latT = c.filterT > 0 ? 1.45 * lw : -0.85;
    }
    for (let _i1 = 0; _i1 < cars.length; _i1++) { const o = cars[_i1];
      if (o === c || o.s <= c.s || o.s - c.s >= gap) continue;
      if (c.jamGo && o.jamHold && !this._inWay(c, o, dt, dynamic)) continue;   // (an officer clearing a jam: this one goes, that one waits for it)
      if (!o.pulled && o.state === 'drive' && o.v > c.v - 0.5 && (o.lat || 0) - (c.lat || 0) > (o.spec.w + c.spec.w) / 2 + 0.15) continue;   // (one going by out there: its nose level with one's own, it was taken for somebody standing right in front, and the one overtaken stopped dead)
      if (c.ot && c.ot.car !== o && this.over.clear(c, o.lat || 0, o.spec.w)) continue;   // (out past them all: those further on in the lane aren't in the way either)
      if (c.ot && c.ot.car === o) { const g0 = o.s - c.s - (o.spec.l + c.spec.l) / 2; if (!this.over.clear(c, o.lat || 0, o.spec.w)) { gap = Math.max(0.4, g0 + Math.min(1.5, c.ot.t)); leadV = g0 > 4 + c.v * 0.5 ? Math.max(o.v + 1.6, c.v) : o.v + 1.6; c.why = 'passing'; c.whyCar = null; } continue; }   /* (being overtaken: come up to while pulling out, then gone by) */
      // a bike filtering out (or riding by the kerb) slips past cars that leave it room
      if (bike && !o.spec.bike && o.state === 'drive') {
        const g0 = o.s - c.s - (o.spec.l + c.spec.l) / 2;
        // (past it where it is now, not where a car usually is: one that had itself moved over had riders in its side. No room there, or somebody coming: behind it)
        const side = (o.lat ?? 0) + (o.spec.w + c.spec.w) / 2 + 0.25, fits = side < Math.min(2, passRoom(path, c) + 0.2);
        if (c.filterT > 0 && g0 > -o.spec.l) { if (fits && (c.lat > side - 0.2 || g0 > 1.5 + c.v * 0.7)) { c.latT = Math.max(c.latT, side); continue; } if (!fits) c.filterT = 0; }
        else if (g0 < 18 && o.v < c.v + 0.5 && path.speed > 6 && fits && this._oncomingClear(c, Math.max(6, g0) + o.spec.l + 10)) { c.filterT = 3 + this.R() * 2; continue; }
      }
      // pulled over at the kerb (a bus at its stop, an auto, a parked car): swing out round it - or, pulling in itself,
      // in behind it (out round it, its own pulling in held it to the kerb line: autos arriving in a narrow Kannur
      // street, no room at its kerb, stopped on top of one another)
      if ((o.pulled || o.state === 'parked') && !c.pulled && c.pullAt) c.pullAt = Math.min(c.pullAt, o.s - (o.spec.l + c.spec.l) / 2 - 1);
      else if ((o.pulled || o.state === 'parked') && !c.pulled) {
        const g0 = o.s - c.s - (o.spec.l + c.spec.l) / 2;
        const need = o.spec.w / 2 + c.spec.w / 2 + 0.3 + (o.lat ?? 0);
        // (out round it only when nothing is coming the other way: else wait behind it, as drivers do)
        if (need < 2.4 && g0 < (bike ? 32 : 25) && (bike || c.passT > 0 || this._oncomingClear(c, g0 + o.spec.l + 30))) {
          // (aimed a little further out than it needs where there's room, as in _goRound: a car settles a few inches
          // short of its line, and one crept along the side of an auto at the kerb in Payyanur, the two in each other)
          c.passT = 2; c.passLat = Math.max(c.passLat || 0, need, Math.min(need + 0.3, passRoom(path, c))); continue;
        }
      }
      // cars ease out round a bike riding by the kerb instead of queueing behind it
      if (!bike && o.spec.bike && (o.lat ?? 0) < -0.5 && o.state === 'drive') {
        const g0 = o.s - c.s - (o.spec.l + c.spec.l) / 2;
        if (g0 < 20) { c.passT = 1.5; continue; }
      }
      gap = o.s - c.s - (o.spec.l + c.spec.l) / 2 - bend(c, o); leadV = o.state === 'drive' ? o.v : 0; c.why = 'leader'; c.whyCar = o;
    }
    if (c.passT > 0) c.passT -= dt; else c.passLat = 0;
    if (!bike && !c.pullAt && !(c.spec.bus && c.latT < 0 && path.stops)) c.latT = c.passT > 0 ? Math.max(0.6, c.passLat || 0) : 0;
    if (bike && c.passT > 0) c.latT = Math.max(c.latT, (c.passLat || 0) + 0.1);   // (a rider gives a parked car a proper berth)
    if (c.dodgeT > 0) { c.dodgeT -= dt * Math.min(1, c.v / 2.5); c.latT = c.dodgeLat; }   // (round one left at a junction, see _roundJunction: for 5 m, not a time - held up beside it, one steered back into it)
    if (gap > 1e8 && c.next) {
      // (one standing at the kerb further on, with room to wait behind it there: on over the junction, and round it from its
      // own stretch of road. Held for it here, a whole street stood at an auto parked past the corner)
      const past = (o) => (o.state === 'parked' || o.pulled) && !c.spec.bus && o.s - o.spec.l / 2 > c.spec.l + 2.5;
      for (let _i2 = 0; _i2 < c.next.cars.length; _i2++) { const o = c.next.cars[_i2]; if ((c.next.kind !== 'connector' && past(o)) || (c.jamGo && o.jamHold && !this._inWay(c, o, dt, dynamic))) continue;
        const g = path.length - c.s + o.s - (o.spec.l + c.spec.l) / 2 - bend(c, o);
        if (g < gap) { gap = g; leadV = o.state === 'drive' ? o.v : 0; c.why = 'next'; c.whyCar = o; }
      }
      // look one more step (connector -> lane)
      if (c.next.kind === 'connector' && c.next.next[0]) for (let _i3 = 0; _i3 < c.next.next[0].cars.length; _i3++) { const o = c.next.next[0].cars[_i3]; if (past(o) || (c.jamGo && o.jamHold && !this._inWay(c, o, dt, dynamic))) continue;
        const g = path.length - c.s + c.next.length + o.s - (o.spec.l + c.spec.l) / 2 - bend(c, o);
        if (g < gap) { gap = g; leadV = o.state === 'drive' ? o.v : 0; c.why = 'next2'; c.whyCar = o; }
      }
    }
    // dynamic obstacles (player/police/racers) in front
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let meet = false;
    for (let _i4 = 0; _i4 < dynamic.length; _i4++) { const v = dynamic[_i4];
      const s = v.physics.s;
      const dx = s.x - c.x, dz = s.z - c.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < 0 || ahead > 35) continue;
      const latS = -dx * fz + dz * fx, lat = Math.abs(latS);   // (+: to the right)
      // (one in its lane further round a bend, the same way as it's going, standing or slower: off to the side of its
      // nose till the last moment. Traffic in Thalassery ran into the back of cars waiting there at 30-40 km/h)
      if (ahead > 4 && c.v > 1.5) {
        const A0 = this._pointAhead(c, ahead - 0.75, _pa), ax = A0.x, az = A0.z, A1 = this._pointAhead(c, ahead + 0.75, _pb);
        const L = hyp(A1.x - ax, A1.z - az);
        if (L > 0.5) {
          const ux = (A1.x - ax) / L, uz = (A1.z - az) / L, same = Math.sin(s.yaw) * ux + Math.cos(s.yaw) * uz, P2 = v.physics.p || {};
          const h2 = ((P2.width || 1.8) * Math.abs(same) + (P2.length || 4.4) * Math.sqrt(Math.max(0, 1 - same * same))) / 2;
          const g2 = ahead - (c.spec.l / 2 + 2.4), v2 = Math.max(0, s.vx * ux + s.vz * uz);
          if (same > 0.6 && v2 < c.v && Math.abs(-(s.x - ax) * uz + (s.z - az) * ux) - h2 - c.spec.w / 2 < 0 && lat - h2 - c.spec.w / 2 > 0.45 && g2 < gap) { gap = g2; leadV = v2; c.why = 'vehicle'; c.whyCar = null; continue; }
        }
      }
      if (lat > 5) continue;
      // (in the way only if its body reaches within half a metre of this one's: within 2.6 m of its line, a car coming the
      // other way on a narrow street stopped for the player's car parked in the other lane, 2 m across, for good)
      const P = v.physics.p || {}, cosA = Math.abs(Math.sin(s.yaw) * fx + Math.cos(s.yaw) * fz);
      const half = ((P.width || 1.8) * cosA + (P.length || 4.4) * Math.sqrt(Math.max(0, 1 - cosA * cosA))) / 2;
      if (lat - half - c.spec.w / 2 > 0.45) continue;
      if (c.ot && c.ot.dyn === v) { const g0 = ahead - (c.spec.l + (P.length || 4.4)) / 2; if (lat - half - c.spec.w / 2 < 0.12 && g0 > -1 && g0 + 1.2 < gap) { gap = Math.max(0.4, g0 + 1.2); leadV = Math.max(0, s.vx * fx + s.vz * fz) + 1.6; if (g0 > 4 + c.v * 0.5) leadV = Math.max(leadV, c.v); c.why = 'passing'; c.whyCar = null; } continue; }
      // (and not if it's clear of the lane itself where it stands: on a bend, seen along this one's own nose, a car
      // parked in the other lane swings across this one and looks broadside. Cars coming the other way stopped for the
      // player's car at Mattannur, and the ones behind it, waiting for them to pass, never got out round it)
      if (path && c.s + ahead < path.length) {
        path.sample(c.s + ahead, tmp);
        const cosL = Math.abs(Math.sin(s.yaw) * tmp.dx + Math.cos(s.yaw) * tmp.dz), hL = ((P.width || 1.8) * cosL + (P.length || 4.4) * Math.sqrt(Math.max(0, 1 - cosL * cosL))) / 2;
        const off = (s.x - tmp.x) * -tmp.dz + (s.z - tmp.z) * tmp.dx;
        if (Math.min(Math.abs(off), Math.abs(off - (c.lat || 0))) - hL - c.spec.w / 2 > 0.45) continue;
      }
      // (one coming the other way, standing or slow, in its own lane: squeezed past at a walking pace with a quarter of
      // a metre to spare, not waited for. Each waiting for the other, a bus and a mission's car stood nose to nose on a
      // narrow street in Chala for good)
      if (lat - half - c.spec.w / 2 > 0.2 && hyp(s.vx, s.vz) < 3 && Math.sin(s.yaw) * fx + Math.cos(s.yaw) * fz < -0.5) { c.squeezeT = 0.5; continue; }
      // stopped a while (the player pulled up or out of the car, a police car stopped): round it as round a parked
      // car, when nothing's coming the other way and not at a junction - and waiting behind it, a car's length back,
      // with room to pull out round it. (Traffic queued nose to tail behind a player's car stopped in the road, for
      // good: the one behind decided to go round, but 2 m back it couldn't steer out, and shuffled on the spot)
      const stopT = this._dynStop?.get(v) || 0, vsp = hyp(s.vx, s.vz), g0 = ahead - (c.spec.l / 2 + 2.4);
      let g = g0 - (stopT > 1 ? 2.5 : 0);
      const round = stopT > 3 && (this._goRound(c, path, s.x, s.z, s.yaw, P.width || 1.8, P.length || 4.4, ahead, g) || this._roundJunction(c, path, v, s, P.width || 1.8, P.length || 4.4, ahead, g, stopT, dynamic, this.parkedCars?.includes(v) || (this.afoot && v === this.yours)));
      if (round === 'by') continue;
      // (you're backing toward it, or stand across the road turning round: it gives you room, whoever's behind it first. A lorry
      // stood a hand's breadth off the back bumper on a lane between two walls, and there was no turning round there at all)
      if (v === this.yours && g0 < 4 && c.v < 0.5 && !(c.backT > 0)) {
        const lv = s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw), al = Math.sin(s.yaw) * fx + Math.cos(s.yaw) * fz, toward = lv * al < -0.25 || Math.abs(al) < 0.9 || ((v.state?.gear ?? 0) < 0 && Math.abs(lv) < 0.3 && stopT > 0.5);
        c.roomT = toward ? (c.roomT || 0) + dt : Math.max(0, (c.roomT || 0) - dt * 0.3);
        if (c.roomT > 0.7) { if (this._clearBehind(c, 4, dynamic)) { c.backT = 2.8; c.roomT = 0; } else if (c.roomT > 1.5) { this._waveBack(c, dynamic, 3); c.roomT = 0.7; } }
      }
      if (round === 'out') {
        g = g0 + 1.7;   // (up to half a metre off its back, steering out as it comes)
        // (already right up against it and not out: nothing left to steer in. It backs off a couple of metres and tries
        // again, as a driver does - a scooter's rider walks it back. One had stopped 0.7 m off the player's bumper at
        // Mattannur, and the whole street behind it, and the officer sent to clear them, waited on it for good)
        // (at a junction it may have to stop further off; and with somebody close behind, that one's waved back first)
        this._tooClose(c, g0, dt, dynamic);
      }
      // (one coming the other way, out in this one's lane round a car at its own kerb: stopped for short of that car, with
      // room for it to come back in. Stopped for at its nose, beside the parked car, a bus stood there and the van you
      // tail, half way out, stood facing it: neither had anywhere to go, 85 s at Chala and for good but for the reset.
      // Too far on already when it came out: back a couple of metres at a time till it's got that room. Not for one that's
      // stood there 15 s: it's stopped for good, the player's car left there, and got round if it can be)
      const past = round !== 'out' && stopT < 15 && Math.sin(s.yaw) * fx + Math.cos(s.yaw) * fz < -0.5 ? this._outRound(c, path, s, ahead, P.length || 4.4) : -Infinity;
      if (past > -Infinity) {
        g -= Math.max(3, past + 1.5); meet = true;
        c.meetT = g < 1 && c.v < 0.4 && vsp < 0.5 ? (c.meetT || 0) + dt : 0;
        if (c.meetT > 1.5 && !(c.backT > 0) && this._clearBehind(c, 3.2, dynamic)) { c.backT = 2.4; c.meetT = 0; }
      }
      if (g < gap) { gap = g; leadV = Math.max(0, s.vx * fx + s.vz * fz); c.why = 'vehicle'; c.whyCar = null; }
      if (g < 8 && c.honk <= 0 && vsp < 3) { c.honk = 6; bus.emit('traffic:honk', { x: c.x, z: c.z, type: c.type }); }
    }
    if (!meet) c.meetT = 0;
    // a police car (an ambulance) with its siren going, coming up behind on this road or at this one head on in its
    // lane: over to the kerb and down to a crawl till it's by, as Kerala's traffic does
    for (let _i5 = 0; _i5 < dynamic.length; _i5++) { const v = dynamic[_i5];
      if (!v.renderer?.sirenOn) continue;
      const s = v.physics.s, dx = s.x - c.x, dz = s.z - c.z;
      if (Math.abs(dx) > 50 || Math.abs(dz) > 50) continue;
      const vs = hyp(s.vx, s.vz), al = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx);
      if (vs < 4 || lat > 6) continue;
      const way = (s.vx * fx + s.vz * fz) / vs;
      if ((al < 0 && al > -45 && way > 0.6 && vs > c.v + 1) || (al > 0 && al < 40 && way < -0.6 && lat < 3)) c.yieldT = 1.5;
    }
    if (this.forN > 0) for (const o of this.cars) { if (!o.for?.renderer?.sirenOn || o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, al = dx * fx + dz * fz, way = Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz; if (dx * dx + dz * dz < 1600 && Math.abs(-dx * fz + dz * fx) < 6 && o.v > 1.5 && (al < 0 ? way > 0.6 && o.v > c.v + 0.5 : way < -0.6)) c.yieldT = 1.5; }
    if (c.yieldT > 0) {
      c.yieldT -= dt;
      if (!c.pulled) c.latT = bike ? -0.85 : -Math.min(1.3, kerbRoom(path));
    }
    // any other traffic in front, whatever path it is on: cars crossing the junction from another road, merging,
    // turning across. Of two cars that see each other (nose to nose across a junction) only one gives way.
    const reach = 4 + c.v * 1.4 + c.spec.l / 2;
    for (let _i6 = 0; _i6 < this.cars.length; _i6++) { const o = this.cars[_i6];
      if (o === c || o.state !== 'drive' || o.path === path || o.path === c.next) continue;
      if (c.jamGo && o.jamHold && !this._inWay(c, o, dt, dynamic)) continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      if (Math.abs(dx) > reach + 6 || Math.abs(dz) > reach + 6) continue;
      const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw), cosA = Math.abs(ofx * fx + ofz * fz);
      // (a bus or a lorry in three pieces: its middle once by, its tail still alongside was taken for gone, and cars drove
      // into the last few metres of a bus turning at a junction in Thalassery)
      const n3 = o.spec.l >= 7.5 ? 3 : 1, sl = o.spec.l / n3;
      // how far across our line its body reaches (its own width and length, turned however it faces)
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA)), half = (o.spec.w * cosA + sl * sinA) / 2, halfL = (sl * cosA + o.spec.w * sinA) / 2;
      let ahead = Infinity, side = 9;
      for (let q = 0; q < n3; q++) {
        const off = (q - (n3 - 1) / 2) * sl, px = dx + ofx * off, pz = dz + ofz * off, al = px * fx + pz * fz;
        if (al < 0 || al > reach + sl / 2 || al >= ahead || Math.abs(-px * fz + pz * fx) > half + c.spec.w / 2 + 0.35) continue;
        ahead = al; side = Math.abs(-px * fz + pz * fx) - half - c.spec.w / 2;
      }
      if (ahead === Infinity) continue;
      // oncoming traffic in its own lane (not one turning at a junction, or this one turning: held at a junction's mouth
      // on its turn, nosed into the other road, a car was driven through by an auto coming the other way)
      // (not one on another road's lane that runs across this one's: two roads leaving a junction in Iritty 54 degrees
      // apart, the inner lanes of the two crossed 5 m out, and a car on each took the other for oncoming and drove into it)
      // (nor one swung out of its lane, round something in its way: a lorry 3 m out going round a wreck, in this one's
      // lane, was ignored as in its own, and a Dzire drove into it. That one goes by, this one gives way)
      if (ofx * fx + ofz * fz < -0.5 && o.path?.kind === 'lane' && path.kind === 'lane' && (o.lat ?? 0) < 0.5 && (o.path.edge === path.edge || !this._conflicts(path, o.path, 1))) continue;
      // does it see us in front of it too? then the one further from the conflict (or the later id) waits
      const bAhead = -dx * ofx - dz * ofz;
      if (bAhead > 0 && bAhead < 4 + o.v * 1.4 + o.spec.l / 2 && Math.abs(dx * ofz - dz * ofx) < c.spec.w / 2 + o.spec.w / 2 + 1.5 && (bAhead > ahead || (Math.abs(bAhead - ahead) < 1 && c.id < o.id)) &&
        // (but not into one that stands there, bodily across our way: a bus on its turn through the middle of Taliparamba was driven two metres deep into)
        !(o.v < 0.4 && side < -0.12 && ahead - (c.spec.l / 2 + Math.max(half, halfL)) < 1)) continue;
      const g = ahead - (c.spec.l / 2 + Math.max(half, halfL));   // (its length too, if it's facing along our way)
      // (it stands there: is it in the way this one's really going, round the bend, or only straight before its nose? A fire engine in the mouth of a street stood for a mini truck waiting in its own lane beside the bend, which waited
      // for it, and both roads behind them)
      if (o.v < 0.4 && g < 6 && (c.path.kind === 'connector' || path.length - c.s < 12 || c.s < 12) && !this._sweeps(c, o, Math.max(4, ahead + 2))) continue;
      if (g < gap) { gap = Math.max(0.1, g); leadV = o.v * Math.max(0, ofx * fx + ofz * fz); c.why = 'cross'; c.whyCar = o; }
    }
    for (let _i7 = 0; _i7 < this.cars.length; _i7++) { const o = this.cars[_i7];
      // cars knocked into our lane / wrecks
      if (o === c || o.state === 'drive' || o.state === 'parked') continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < 0 || ahead > 30) continue;
      // (in the way only if its body reaches within half a metre of this one's; and gone round once it's lain still
      // a while: a scooter down at a street's mouth held up everything behind it, and a junction, for good)
      const cosA = Math.abs(Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz), half = (o.spec.w * cosA + o.spec.l * Math.sqrt(Math.max(0, 1 - cosA * cosA))) / 2;
      // (whose turn it is to come by: K.t when somebody last was at it, which way they go, since when that way has had it, when the other way last asked)
      const K = o.incident?.turnBy || o.turnBy, across = Math.abs(-dx * fz + dz * fx), asked = K && this.clock - K.askT < 1.5 && this.clock - K.ask > 7 && K.ax * fx + K.az * fz < -0.3 && !(this.clock - K.t < 1.2 && K.dx * fx + K.dz * fz > 0);   // (one order for a crash, not one for each wreck: each side held back for the other's asking, politely, for good)
      if (across - half - c.spec.w / 2 > 0.45) {
        // not in this one's way, but somebody's out round it on this side of the road just now: held back till they're by
        if (K && (this.clock - K.t < 1.2 && K.dx * fx + K.dz * fz < -0.3 || asked) && across < 7 && !c.spec.bike && ahead < 30) { K.want = this.clock; const g = ahead - c.spec.l / 2 - o.spec.l / 2 - 5; if (g > -2 && g < gap) { gap = Math.max(0.1, g); leadV = 0; c.why = 'turn'; c.whyCar = K.car === c ? null : K.car; } }
        continue;
      }
      let g = ahead - (c.spec.l + o.spec.l) / 2;
      // just happened: one stops well short and waits, while it's pushed aside (world/Aside.js). Closed up to the bumper, there was no room to roll it away; and out round it at once, one met the other side's traffic nose to nose
      if (this.minding && !o.aside && !(o.noAside > 2) && o.knockT < 45 && (!o.spec.bike || o.riderOff) && !(c.passT > 0 && (c.lat || 0) > 0.8)) { const q = g - 4.5; if (q < gap) { gap = Math.max(g < 1 ? 0.1 : 0.4, q); leadV = 0; c.why = 'wreck'; c.whyCar = o; } continue; }
      const theirs = K && this.clock - K.t < 1.2 && K.dx * fx + K.dz * fz < 0, long = K && !theirs && this.clock - K.want < 2 && this.clock - K.since > 13; if ((theirs || long || asked) && !((c.lat || 0) > 0.8)) { if (theirs || asked) this._asks(K, fx, fz); if (theirs) K.want = this.clock; const q = g - (theirs || asked ? 3 : 0); if (q < gap) { gap = Math.max(0.1, q); leadV = 0; c.why = 'turn'; c.whyCar = o; } continue; }
      let round = o.knockT > 4 && !o.pushed && hyp(o.s2.vx, o.s2.vz) < 0.3 && (this._goRound(c, path, o.x, o.z, o.yaw, o.spec.w, o.spec.l, ahead, g) || this._roundJunction(c, path, o, o, o.spec.w, o.spec.l, ahead, g, o.knockT, dynamic, true));
      // (beside it already with a hand's breadth between: on. Waiting there till it was further out, it never got further out: it only moves out as it goes. And a two-wheeler leans out in a metre, at a walking pace)
      if (round === 'out' && (g < 0.4 && across - half - c.spec.w / 2 > 0.1 || c.spec.bike)) { round = 'by'; c.squeezeT = 0.5; }
      if (round && (c.passLat || 0) > 0.7 && !c.spec.bike) { const T = turnOf(o); if (this.clock - T.t > 1.2 || T.dx * fx + T.dz * fz < 0) T.since = this.clock; T.t = this.clock; T.dx = fx; T.dz = fz; T.car = c; }
      if (round === 'by') continue;
      if (round === 'out') { this._tooClose(c, g, dt, dynamic); g += 1.7; }
      // (nobody lets one by: after seven seconds somebody does)
      if (!round && c.v < 0.5 && g < 9 && !c.spec.bike) { this._asks(turnOf(o), fx, fz); }
      if (g < gap) { gap = g; leadV = 0; c.why = 'wreck'; c.whyCar = o; }
    }
    // --- whoever is on the road, lying there after a fall, standing by a crash, putting a fire out (Game._roadFolk): stopped well short of, then round them where there's room, slowly. (They knew of nobody but
    // those crossing on their feet, and drove over the man they'd seen fall, and through the firemen)
    for (let _f = 0, F = this.folk || EMPTY; _f < F.length; _f++) { const q = F[_f], dx = q.x - c.x, dz = q.z - c.z, ahead = dx * fx + dz * fz; if (dx > 34 || dx < -34 || dz > 34 || dz < -34 || q.rideOf === c) continue; const k = Math.abs(Math.sin(q.yaw) * fx + Math.cos(q.yaw) * fz), half = (q.w * k + q.l * Math.sqrt(Math.max(0, 1 - k * k))) / 2, R = this._reach(c, q.x, q.z); if (!R || R.lat - half - c.spec.w / 2 > 0.4) continue;
      let g = R.at - c.spec.l / 2 - (q.l * k + q.w * Math.sqrt(Math.max(0, 1 - k * k))) / 2 - 1.7; const round = q.t > 2.2 && this._goRound(c, path, q.x, q.z, q.yaw, q.w, q.l, ahead, Math.max(0.2, g)); if (!round && g < 0.7) c.mindT = 0.25; if (round === 'by') { c.squeezeT = Math.max(c.squeezeT || 0, 0.4); continue; } if (round === 'out') { g += 1.1; c.squeezeT = Math.max(c.squeezeT || 0, 0.4); }
      g = Math.max(0.1, g); if (g < gap) { gap = g; leadV = 0; c.why = 'person'; c.whyCar = null; } }
    c.honk -= dt;
    // --- buses call at the stops on their lane; autos pull over now and then in town ---
    // --- a level crossing with its gates down ---
    if (this.trains?.gates.length) { const d = this.trains.gateAhead(c.x, c.z, fx, fz) - c.spec.l / 2; if (d < gap && d < 55) { gap = Math.max(0.1, d); leadV = 0; c.why = 'gate'; c.whyCar = null; c.stuckT = 0; } }
    const call = c.line ? this.buses?.stopOn(c, path) : null;
    if (call) {
      for (let _i8 = 0; _i8 < 1; _i8++) { const st = call.at;
        const d = st - c.s;
        if (d < -3 || d > 80) continue;
        // (not one that something's already standing at: a KSRTC bus pulled in at a stop onto the private bus there,
        // out round it as round a parked car and back in to the kerb into it, and stood in it. By it, and on)
        // (nor a car parked there: a private bus pulled in onto a Scorpio. And its pull to the kerb let go, or it
        // can't swing out round what's there)
        if (path.cars.some((o) => o !== c && (o.pulled || o.state === 'parked') && Math.abs(o.s - st) < (o.spec.l + c.spec.l) / 2 + 1)) { if (c.latT < 0) c.latT = 0; continue; }
        if (d + 2 < gap) { gap = Math.max(0.1, d + 2); leadV = 0; c.why = 'busstop'; c.whyCar = null; c.latT = -Math.min(1.1, kerbRoom(path)); }
        if (d < 3.2 && c.v < 2.8) { c.pulled = true; c.lastStop = path; c.dwell = this.buses.arrived(c, call.j); bus.emit('traffic:busStop', { car: c, x: c.x, z: c.z, stop: call.id }); }
      }
    }
    // arrived (within 70 m of where it was going, on a street it can stop in): pull in to the kerb, and once the
    // errand's done (a fare paid, a parcel dropped, someone fetched from a shop) it sets off on its next trip
    if (c.dest && !c.pullAt && !c.spec.bus && path.kind === 'lane' && (path.edge?.cls ?? 9) >= 2 && path.length - c.s > 30 && hyp(c.x - c.dest.x, c.z - c.dest.z) < 70) {
      c.pullAt = c.s + 12 + this.R() * 10; c.arriving = true;
    }
    if (!c.dest && c.state === 'drive' && !c.spec.bus) this._trip(c);
    if (c.pullAt) {
      if (c.path !== c.pullPath && c.pullPath) c.pullAt = 0;
      c.pullPath = path;
      const d = c.pullAt - c.s;
      c.latT = -Math.min(1.4, kerbRoom(path));   // (to the kerb, never off the road's edge onto the verge)
      if (d + 2 < gap) { gap = Math.max(0.1, d + 2); leadV = 0; c.why = 'pullin'; c.whyCar = null; }
      if (d < 3.2 && c.v < 1.2) {
        c.dwell = c.arriving ? (c.type === 'auto' ? 8 + this.R() * 12 : c.type === 'lorry' || c.type === 'minitruck' ? 25 + this.R() * 35 : 12 + this.R() * 30) : 5 + this.R() * 14;
        c.pulled = true; c.pullAt = 0; c.pullPath = null;
        if (c.ckWait) { c.ckWait = false; c.ckHold = true; }   // (waved down at a police check: waits for the officer)
        if (c.arriving) { c.arriving = false; c.dest = null; }   // (a new trip when it pulls out)
      }
    }
    if (c.backT > 0 && this._bodyBehind(c, 1.1)) c.backT = 0;
    // --- whoever walks or stands at the road's edge, when it's going over there: for a siren, to the kerb, back in from it (over at the edge, out of the lane, nobody had looked who was walking there) ---
    { const sh = (c.latT || 0) - (c.lat || 0), wide = (sh > 0.45 || sh < -0.45 || c.lat > 0.6 || c.lat < -0.6) && !(c.sT > 9); if (wide || c.v < 4) for (let k = 0, E = this.verge || EMPTY; k < E.length; k++) { const q = E[k], dx = q.x - c.x, dz = q.z - c.z; if (dx > 22 || dx < -22 || dz > 22 || dz < -22 || q.rideOf === c) continue; const a = dx * fx + dz * fz, r = dz * fx - dx * fz, hl = c.spec.l / 2, hw = c.spec.w / 2 + 0.3; /* (right before its nose: always, however long it has stood - an auto that had waited ten seconds pulled away into whoever was walking a step in front of it) */ const nose = c.v < 4 && a > hl - 0.2 && a < hl + 1.3 + c.v * 0.9 && r < hw - 0.15 && r > 0.15 - hw; if (!nose && (!wide || a < -hl || a > hl + 2.5 + c.v * 1.8 || r < Math.min(0, sh) - hw || r > Math.max(0, sh) + hw)) continue;
      if (a < hl - 0.2) { c.latT = c.lat; continue; }   /* (beside it: no further over) */ const g = Math.max(0.1, a - hl - (nose && c.sT > 9 ? 0.45 : 1)); if (g < gap) { gap = g; leadV = 0; c.why = 'person'; c.whyCar = null; if (nose && c.sT > 4) this._aside(c, q, r); } } }
    // --- people crossing in front ---
    for (let _i9 = 0, _a9 = this.crossing || EMPTY; _i9 < _a9.length; _i9++) { const q = _a9[_i9];
      const dx = q.x - c.x, dz = q.z - c.z;
      const ahead = dx * fx + dz * fz;
      if (dx > 32 || dx < -32 || dz > 32 || dz < -32) continue;
      // (on the way it's going, round the corner too, not only straight before its nose: turning at a junction nobody saw whoever was crossing the street they turned into)
      const R = this._reach(c, q.x, q.z); if (!R || R.lat > c.spec.w / 2 + 1.5) continue;
      const g2 = R.at - c.spec.l / 2 - 2.2;
      if (g2 < 0.5 && R.lat < c.spec.w / 2 + 0.7) c.mindT = 0.25; if (g2 < gap) { gap = g2; leadV = 0; c.why = 'person'; c.whyCar = null; }
      if (g2 < 10 && c.honk <= 0 && this.R() < 0.3) { c.honk = 8; bus.emit('traffic:honk', { x: c.x, z: c.z, type: c.type }); }
    }
    // --- a junction with no signal: in only when no one's on a turn that crosses ours (or comes into the same street).
    // Of two that saw each other the further from it went on - but on a village junction 5 m across the one that gave
    // way was already standing in the other's turn, and the other drove into it (Kannur, three narrow lanes meeting) ---
    // (only a small one - its turns under 10 m: through a bigger one there's room for the two to work it out as above,
    // and holding everyone at its mouth kept the towns' traffic standing a fifth more of the time)
    if (path.kind === 'lane' && !path.signal && c.next?.kind === 'connector' && c.next.length < 10) {
      // (a bus or a lorry by its nose: from its middle, a bus 12 m long stood with its front 3 m into the junction. A
      // car where it was, and an auto or a bike no further on - by its nose, an auto came 0.8 m nearer, into the
      // turns across its way, and the car on one waited for it as it waited for that car: Thalassery locked solid)
      const toEnd = path.length - c.s - Math.max(c.spec.l / 2, 2.2) + 1.2;
      if (toEnd > -0.5 && toEnd < 3 + c.v * c.v / 6) {
        for (let _i10 = 0; _i10 < this.cars.length; _i10++) { const o = this.cars[_i10];
          const op = o.path;
          if (o === c || o.state !== 'drive' || op?.kind !== 'connector' || op === c.next || op.node !== c.next.node || op.from === path) continue;
          // (nor for one on its turn that's waiting for this one, in front of it: each held for the other, a bike at
          // the end of its lane and an Ertiga on its turn stood three minutes in Thalassery, the town's traffic behind)
          if ((o.why === 'cross' && o.whyCar === c) || (c.jamGo && o.jamHold)) continue;
          if (!this._conflicts(c.next, op, (c.spec.w + o.spec.w) / 2 + 0.3)) continue;
          if (toEnd < gap) { gap = Math.max(0.1, toEnd); leadV = 0; c.why = 'junction'; c.whyCar = o; }
          break;
        }
      }
    }
    // --- the road it meant to take has a queue standing in it: another one, while it can still choose (they drove in behind the last, one after another, till the next crossroads was full as well, and the one after that) ---
    if (path.kind === 'lane' && !c.line && c.next?.kind === 'connector' && path.next.length > 1 && path.length - c.s < 32 && (c.reT = (c.reT ?? this.R()) - dt) <= 0) { c.reT = 1.2 + this.R(); if (c.s + c.spec.l / 2 < path.length - 0.5 && (c.boxT > 4 || this._queue(c.next.to || c.next) > 2)) { const n = this._chooseNext(path, c); if (n && n !== c.next && this._queue(n.to || n) < 2) { c.next = n; c.trail = null; c.boxT = 0; } } }
    // --- and into a crossroads only when there's room to get out of it again on the other side: nobody kept the middle free, so a queue at a wreck 60 m on filled the junction, each there stood in the next one's way, and the
    // whole town with it. (Not the one the others wait for: see _unlock. Nor for ever, should what stands there never go) ---
    if (path.kind === 'lane' && c.next?.kind === 'connector' && this._ring?.go !== c) {
      const toEnd = path.length - c.s - Math.max(c.spec.l / 2, 2.2) + 1.2; if (toEnd > -0.5 && toEnd < 3 + c.v * c.v / 6) { const o = this._isCross(c.next, path) && this._full(c); if (o && (c.boxT = (c.boxT || 0) + (c.v < 0.5 ? dt : 0)) < 75) { if (toEnd < gap) { gap = Math.max(0.1, toEnd); leadV = 0; c.why = 'full'; c.whyCar = o === true ? null : o; } } else if (!o) c.boxT = 0; }
    }
    // --- and into any junction only when it won't be turning across, or out in front of, a car you, a patrol or a racer
    // drives (one coming the other way at a signal, from any side without one). Not for more than 8 s ---
    // (traffic gave way to traffic, never to them: a scooter turned right across a racer's bow at 33 km/h, and across
    // the player's as readily)
    let give = false;
    if (path.kind === 'lane' && c.next?.kind === 'connector' && dynamic.length && c.giveT < 8) {
      const toEnd = path.length - c.s - Math.max(c.spec.l / 2, 2.2) + 1.2;
      if (toEnd > -0.5 && toEnd < 4 + c.v * c.v / 6 && c.v * c.v / 10 < toEnd + 1.5) for (let _i12 = 0; _i12 < dynamic.length && !give; _i12++) {
        give = this._turnsAcross(c, c.next, toEnd, fx, fz, dynamic[_i12], path.signal ? -0.5 : 0.5);
      }
      if (give && toEnd < gap) { gap = Math.max(0.1, toEnd); leadV = 0; c.why = 'giveway'; c.whyCar = null; }
    }
    c.giveT = give ? c.giveT + (c.v < 0.5 ? dt : 0) : Math.max(0, c.giveT - dt);
    // (and short of a corner a bus or a lorry is swinging round, as everyone does: it needs the mouth of the street)
    if (path.kind === 'lane' && !path.signal && !bike && c.spec.l < 7 && c.next?.kind === 'connector') {
      const toMouth = path.length - c.s - c.spec.l / 2 - 5;
      if (toMouth > -1 && toMouth < 6 + c.v * c.v / 5 && toMouth < gap) for (let _i11 = 0; _i11 < this.cars.length; _i11++) { const o = this.cars[_i11];
        if (o === c || o.state !== 'drive' || o.spec.l < 7.5 || o.v < 0.4 || o.path === path || !o.path) continue;
        const turn = o.path.kind === 'connector' ? o.path : o.next?.kind === 'connector' && o.path.length - o.s < 9 ? o.next : null;
        if (!turn || turn.node !== c.next.node || turn.turn === 'straight') continue;
        gap = Math.max(0.1, toMouth); leadV = 0; c.why = 'swing'; c.whyCar = o;
        break;
      }
    }
    // --- traffic signal ---
    // (or the signal at the end of a lane too short to stop on, a few metres on - its stop is on this one; on that one
    // itself, it's past the line: see KeralaWorld._stopLines)
    let sigL = path.kind === 'lane' && path.signal && !path.stopUp ? path : null, sigX = 0;
    if (!sigL && path.kind === 'lane' && c.next?.kind === 'connector' && c.next.next?.[0]?.stopUp) { sigL = c.next.next[0]; sigX = c.next.length + sigL.length; }
    if (sigL) {
      const st = this.world.signalState(sigL.to, sigL.axis);
      // (at the stop line, by the signal pole: a bus or a lorry by its nose - from its middle, a bus waiting at red in
      // Kannur stood with its front 3 m into the junction. A car, an auto or a bike where it did)
      const distToStop = path.length - c.s - Math.max(c.spec.l / 2, 2.2) + 2.2 - Math.max(sigX ? 0.5 : -Infinity, (sigL.stopBack ?? 1) - sigX);
      const canStop = c.v * c.v / (2 * 3.2) + c.v * 0.3 < distToStop + 1;
      if ((st === 'red' || (st === 'yellow' && canStop)) && distToStop > -1) {
        if (distToStop < gap) { gap = distToStop; leadV = 0; c.why = 'signal'; c.whyCar = null; }
      }
    }
    // (told to wait by an officer clearing a jam)
    if (!c.jamGo) { c.jamWait = 0; if (!(c.sT > 3)) c.jamAll = 0; c.jamThru = false; }   // (how long it's been let go and couldn't, over all its turns: counted anew each time, nobody ever got to where one drives off)
    if (c.jamHold) { gap = Math.min(gap, 0.4 + c.v * c.v / 5); leadV = 0; c.why = 'officer'; c.whyCar = null; }
    // --- IDM ---
    let v0 = Math.min(path.speed * c.speedFactor, c.vTop);
    // (where somebody was hit not long ago they take it slower: life/Learning.js)
    if (this.learn && (c.waryT = (c.waryT ?? this.R()) - dt) <= 0) { c.waryT = 1.1; c.wary = this.learn.danger(c.x + Math.sin(c.yaw) * 12, c.z + Math.cos(c.yaw) * 12); } if (c.wary > 0.05 && v0 > 6) v0 = Math.max(6, v0 * (1 - 0.3 * c.wary));   /* (whoever's already creeping past the wreck needn't creep slower still) */
    if (c.blockT <= 0) c.heldT = 0;
    if (c.blockT > 0) { c.blockT -= dt; v0 = 0; c.v = Math.min(c.v, 0.5); }   // (held: nosed into another car, see _separate)
    if (c.passSlow > 0) { c.passSlow -= dt; v0 = Math.min(v0, 7); }
    if (c.yieldT > 0) v0 = Math.min(v0, 2.5);   // (making way for a siren)
    if (c.meetO > 0) { c.meetO -= dt; v0 *= 0.72; }
    if (c.squeezeT > 0) { c.squeezeT -= dt; v0 = Math.min(v0, 2.5); }   // (by one coming the other way, close)
    if (Brain.ready && c.drv) v0 = this.over.step(c, path, gap, v0, passRoom(path, c), dt, dynamic); else c.ot = null;   // (past something slower, if they'd rather: Overtake.js)
    // (the bends and turns: whoever drives reads them off the road ahead, see _read; the rules below are only for the moment the networks aren't loaded yet)
    const reads = Brain.ready && !!c.drv;
    if (!reads && path.kind === 'connector' && path.turn !== 'straight') v0 = Math.min(v0, 7.5);
    if (!reads && c.next && c.next.kind === 'connector' && c.next.turn !== 'straight') {
      const d = path.length - c.s;
      v0 = Math.min(v0, Math.sqrt(7.5 * 7.5 + 2 * 3 * Math.max(0, d)));
    }
    // two-wheelers ease off for the bends and junction turns ahead (Kerala's lanes meet at the junction with a
    // kink, no connector): the path's heading every 4 m over the next ~45 m gives each bend's radius; a rider
    // leans into it at a comfortable ~2.8 m/s² and brakes for it in time. So does a car driven on the real vehicle
    // physics round the player: taken at the 7.5 m/s every turn gets, a 90-degree right turn 5 m long, a car ran
    // 7 m wide through the verge to a wall
    const physNear = this.world.kerala && !bike && c.dist < 90 && TRAFFIC_VEHICLES[c.type]?.params;
    if (!reads && ((bike && c.dist < 160) || physNear)) {
      let px = 0, pz = 0, ph = null;
      for (let i = 0, d = 0; d <= 44; i++, d += 4) {
        const P = this._pointAhead(c, d, _pb);
        if (i) {
          const sx = P.x - px, sz = P.z - pz, seg = hyp(sx, sz);
          if (seg > 0.8) {
            const h = Math.atan2(sx, sz);
            if (ph !== null) {
              let dh = h - ph; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
              if (Math.abs(dh) > 0.06) {
                const vc = Math.max(bike ? 3.6 : 2.6, Math.sqrt(2.8 * seg / Math.abs(dh)));
                v0 = Math.min(v0, Math.sqrt(vc * vc + 2 * 2.6 * Math.max(0, d - 6)));
              }
            }
            ph = h;
          }
        }
        px = P.x; pz = P.z;
      }
    }
    // heavy rain: everyone slows down and leaves more room
    const rain = this.rain || 0;
    v0 *= 1 - 0.3 * rain;
    // speed breakers: everyone crawls over them (bikes a little quicker)
    if (this.world.bumpAhead) {
      const bd = this.world.bumpAhead(c.x, c.z, Math.sin(c.yaw), Math.cos(c.yaw), 35);
      if (bd >= 0) v0 = Math.min(v0, Math.sqrt((c.spec.bike ? 4.5 : 3.2) ** 2 + 2 * 2.2 * bd));
    }
    const a = 2.2, b = 3.5, s0 = 2.2 + rain, T = 1.3 + rain * 0.7;
    const dv = c.v - leadV;
    const sStar = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(a * b)));
    const g = Math.max(0.1, gap);
    let acc;
    if (reads) {
      // the foot on the pedals is the trained driver's (ai/Driver.js), five times a second, by the road ahead and what they saw a moment before; it's never let faster than it could still stop short of what's
      // ahead now, braking hard, nor round a bend the tyres don't hold
      const K = c.kind[0]; if ((c.thinkT -= dt) <= 0) {
        c.thinkT = Math.max(0, c.thinkT + 0.2); this._read(c); const w = c.whyCar, la = w && w.state === 'drive' && leadV > 0 && Number.isFinite(w.acc) ? w.acc : 0; if (c.gW !== w || c.g1 === undefined || Math.abs(c.g1 - gap) > 12) { c.g1 = gap; c.dv1 = dv; c.la1 = la; c.gW = w; }
        const close = (c.itch || 0) * Math.min(8, c.v);   /* (wanting past: up close behind it, not two and a half seconds back) */ c.netA = foot(c.v, v0, c.vc, Math.min(c.g1, gap) + close, c.dv1, c.la1, c.netA || 0, c.drv.age, nerveOf(c.drv), K, rain); c.g1 = gap; c.dv1 = dv; c.la1 = la;
      }
      c.aS = (c.aS || 0) + (c.netA - (c.aS || 0)) * (1 - Math.exp(-dt * 4.6)); const sS = 1.5 + rain * 0.5 + Math.max(0, c.v * (0.6 + rain * 0.4) + c.v * dv / (2 * Math.sqrt(K * 6)));
      acc = clamp(Math.min(c.aS, K * (1.25 - Math.pow(c.v / Math.max(c.vE, 0.1), 4) - (sS / g) ** 2)), -9, K); if (acc < c.aS) c.aS = Math.max(acc, -5);
    } else acc = clamp(a * (1 - Math.pow(c.v / Math.max(v0, 0.1), 4) - (sStar / g) ** 2), -9, a);
    c.acc = acc; c.gapNow = gap; const v1 = c.v;
    c.v = Math.max(0, c.v + acc * dt);
    if (gap < 0.3) c.v = Math.min(c.v, 0.5);
    // (nor ever faster than it can still stop behind what's ahead: one put on the road at speed a few lengths behind a queue, or with somebody thrown down before it, went into the last car up to its doors)
    if (gap < 40) c.v = Math.min(c.v, Math.max(0, leadV) + Math.sqrt(14 * Math.max(0, gap - 0.3)) + (gap < 0.3 ? 0.5 : 0));
    if (c.mindT > 0) { c.mindT -= dt; c.v = Math.max(0, Math.min(c.v, v1) - 7 * dt); }   // (somebody on foot right before it: it stands, it doesn't creep)
    c.brake = acc < -0.8 || c.v < 0.3 ? 1 : 0;
    // --- lane changes on multi-lane edges ---
    c.laneChangeCD -= dt;
    const wantL = c.line && this.buses && path.kind === 'lane' && path.siblings?.length && c.laneChangeCD < 0 && path.length - c.s > 14 && c.s > 4 ? this.buses.lane(c, path) : null;   // (a bus: where its line goes on, or for its stop)
    if (wantL || (!c.line && path.kind === 'lane' && path.siblings?.length && c.laneChangeCD < 0 && gap < 25 && leadV < c.v * 0.9 + 1 && path.length - c.s > 40 && c.s > 10)) {
      const target = wantL || path.siblings[Math.floor(this.R() * path.siblings.length)];
      // (the place on it right beside: by its share of the length, on a bend it came out up to 1.8 m ahead or behind)
      path.sample(c.s, tmp); let ns = c.s * target.length / path.length; { const x = tmp.x - tmp.dz * c.lat, z = tmp.z + tmp.dx * c.lat; for (let k = 0; k < 3; k++) { target.sample(ns, tmp); ns = clamp(ns + clamp((x - tmp.x) * tmp.dx + (z - tmp.z) * tmp.dz, -6, 6), 0, target.length); } }
      const free = !target.cars.some((o) => Math.abs(o.s - ns) < 16);
      if (free) {
        path.sample(c.s, tmp); const ox = tmp.x, oz = tmp.z;
        target.sample(ns, tmp);
        const rx = -tmp.dz, rz = tmp.dx;
        c.lat = (ox - tmp.x) * rx + (oz - tmp.z) * rz + c.lat;
        const i = path.cars.indexOf(c); if (i >= 0) path.cars.splice(i, 1);
        c.path = target; c.s = ns; target.cars.push(c); c.next = null; c.trail = null;
        c.laneChangeCD = wantL ? 2 : 6 + this.R() * 8;
      } else c.laneChangeCD = wantL ? 0.6 : 1.5;
    }
    // (across the lane only as it rolls: standing in a queue, cars slid sideways into one another)
    { let to = lerp(c.lat, c.latT || 0, 1 - Math.exp(-dt * (c.spec.bike ? 3 : 1.3)));
      // (keeps left for whoever comes the other way close by, as far as the road lets it)
      let lim = Infinity; if (c.lat > (c.meetO > 0 ? -1.4 : -0.5)) for (let k = 0; k < this.cars.length; k++) { const o = this.cars[k]; if (o === c || o.path === path || o.state !== 'drive') continue; const dx = o.x - c.x, dz = o.z - c.z, far = o.ot ? 65 : 22; if (dx > far || dx < -far || dz > far || dz < -far) continue; const ah = dx * fx + dz * fz, sd = -dx * fz + dz * fx; if (ah < -(o.spec.l + c.spec.l) / 2 || ah > 5 + (c.v + o.v) * (o.ot ? 2.6 : 1.1) || sd < 0.3 || sd > 5) continue; if (Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz > -0.9 || Math.abs((o.y || 0) - (c.y || 0)) > 2) continue; const at = c.lat + sd - (o.spec.w + c.spec.w) / 2 - (o.ot ? 0.55 : 0.2); lim = Math.min(lim, at); if (o.ot && at < c.lat + 0.25) c.meetO = 0.6; }   /* (somebody out overtaking comes at one: over to the kerb early, and off the pedal) */
      if (lim < c.lat || lim < to) to = Math.min(to, lerp(c.lat, Math.max(lim, bike ? -0.9 : c.meetO > 0 && path.edge?.hw ? -Math.max(kerbRoom(path), Math.min(1.4, path.edge.hw - 1.6 - c.spec.w / 2 - 0.2)) : -kerbRoom(path)), 1 - Math.exp(-dt * 3.5)));
      // (a look over the shoulder first: not into whoever's alongside)
      if (Math.abs(to - c.lat) > 1e-4) for (let k = 0; k < path.cars.length; k++) { const o = path.cars[k]; if (o === c || Math.abs(o.s - c.s) > (o.spec.l + c.spec.l) / 2 + 0.4) continue; const ol = o.lat ?? 0, need = (o.spec.w + c.spec.w) / 2 + 0.15; if (ol > c.lat) to = Math.min(to, Math.max(c.lat, ol - need)); else to = Math.max(to, Math.min(c.lat, ol + need)); }
      const most = c.v * dt * (c.spec.bike ? 0.8 : 0.36); c.lat += clamp(to - c.lat, -most, most); if (c.skew) c.skew = Math.abs(c.skew) < 0.01 ? 0 : c.skew * Math.exp(-dt * c.v * 0.3); }
    if (c.kinT > 0) c.kinT -= dt;
    if (this.world.kerala && !c.spec.bike && c.dist < 70 && !(c.kinT > 0) && TRAFFIC_VEHICLES[c.type]?.params) { this._physDrive(c, dt, c.v); c.prevYaw = c.yaw; return; }
    if (c.phys) { this._fromHere(c); c.phys = c.wy = null; }            // left the player's surroundings: back on the lane
    if (c.spec.bike && c.dist < 160) { this._bikeDrive(c, dt); c.prevYaw = c.yaw; return; }
    c.bk = null;
    if (c.backT > 0) { c.backT -= dt; c.v = 0; c.s = Math.max(0, c.s - 0.9 * dt); }   // (backing off, see _separate)
    this._advance(c, c.v * dt);
    // gentle body pitch on braking
    c.pitch = lerp(c.pitch, (c.brake && c.v > 2 ? -0.02 : 0) + (c.slope || 0), 0.15);
    if (c.spec.bike) {
      // lean into the bend: tan(lean) = v * yawRate / g (yaw grows turning left; leaning left is -roll)
      let dy = c.yaw - (c.prevYaw ?? c.yaw); while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      const lean = -Math.atan(clamp(c.v * (dy / Math.max(dt, 1e-3)) / 9.81, -0.9, 0.9));
      c.roll = lerp(c.roll || 0, lean, 1 - Math.exp(-dt * 6));
    }
    c.prevYaw = c.yaw;
  }

  _collide(v, c) {
    if (c.state === 'hoisted') return null;   // (on a recovery truck's hook)
    const A = v.physics;
    if (c.phys && c.state === 'drive') {
      const res = VehiclePhysics.resolvePair(A, c.phys);
      if (!res || !res.impact) return null;
      const s = c.phys.s; c.x = s.x; c.z = s.z; c.yaw = s.yaw;
      if (this._blow(v, c, res.impact, 3)) { c.s2.vx = s.vx; c.s2.vz = s.vz; c.s2.yawRate = s.yawRate; this.knock(c, s.vx, s.vz, s.yawRate); c.phys = c.wy = null; }
      return res;
    }
    // sync proxy state from traffic car
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    if (c.state === 'drive') { c.s2.vx = fx * c.v; c.s2.vz = fz * c.v; c.s2.yawRate = 0; }
    c.s2.x = c.x; c.s2.z = c.z;
    const proxy = { s: c.s2, p: c.p, obb: () => c.obb() };
    const res = VehiclePhysics.resolvePair(A, proxy);
    // (out of each other, also where neither moves any more: only a blow moved them, and a motorbike knocked down stayed lying in the side of the car that had stopped on it)
    if (res && (c.state === 'knocked' || c.state === 'wreck')) { c.x = c.s2.x; c.z = c.s2.z; }
    if (!res || !res.impact) return null;
    c.x = c.s2.x; c.z = c.s2.z;
    // (a parked car only by a real knock, as a moving one: brushed going by at a walking pace, one turned into a wreck
    // in the street, waited behind by the next car along)
    if (this._blow(v, c, res.impact, 1.5) || (c.state !== 'drive' && c.state !== 'parked')) {
      if (c.state === 'drive' || c.state === 'parked') { this._manned(c, c.s2.vx - fx * (c.v || 0), c.s2.vz - fz * (c.v || 0)); const i = c.path.cars.indexOf(c); if (i >= 0) c.path.cars.splice(i, 1); }
      c.ot = null; c.state = 'knocked'; c.knockT = 0; c.brake = 1; c.aside = c.upright = false; c.asideAt = c.noAside = 0; c.turnBy = null;
      this._unseat(c, c.s2.vx, c.s2.vz);
    }
    return res;
  }

  // Is that a crash, or a bump they both drive on from? Yours: by how hard you ran into it. Among the others: by how much it was thrown. (A racer's motorbike rolled into the back of a standing lorry at 8 km/h and the lorry
  // was a wreck, left across the road; a fire engine on its way home the same: the street stood for good)
  _blow(v, c, impact, yours) { const A = v.physics.p?.mass || 1300, B = c.p?.mass || 1200, dv = 1.3 * impact * A / (A + B); c.light = v !== this.yours && dv < 6.5; return v === this.yours ? impact > (c.spec.l >= 6.5 ? Math.max(3, yours) : yours) : impact > yours && dv > (c.spec.bike ? 1.3 : 2.6); }
  // whoever's at the wheel is still there after the blow (they were gone from their seat the moment it was hit), thrown about by it: jolt, how the car was knocked, in its own frame
  _manned(c, dvx, dvz) { c.manned = c.state === 'drive'; const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); c.jolt = { t: 0, z: dvx * sn + dvz * cs, x: dvx * cs - dvz * sn }; }
  // something (an incident) shunts this car: off its lane, sliding with this velocity and spin
  knock(c, vx, vz, yawRate = 0) {
    if (c.state === 'drive' || c.state === 'parked') { this._manned(c, vx - Math.sin(c.yaw) * (c.v || 0), vz - Math.cos(c.yaw) * (c.v || 0)); const i = c.path?.cars.indexOf(c) ?? -1; if (i >= 0) c.path.cars.splice(i, 1); }
    c.ot = null; c.state = 'knocked'; c.knockT = 0; c.brake = 1; c.aside = c.upright = false; c.asideAt = c.noAside = 0; c.turnBy = null;
    c.s2.x = c.x; c.s2.z = c.z; c.s2.vx = vx; c.s2.vz = vz; c.s2.yawRate = yawRate;
    this._unseat(c, vx, vz);
    c.v = 0;
  }

  // a two-wheeler struck: the rider is thrown off (a tumbling body, as a struck pedestrian) and the bike goes down
  // on its side, falling away from the blow
  _unseat(c, vx, vz) {
    if (!c.spec.bike || c.riderOff) return;
    c.riderOff = true;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), own = c.v || 0;
    const lat = (vx - fx * own) * fz - (vz - fz * own) * fx;      // the blow across the bike (+: toward its right)
    c.fall = lat >= 0 ? 1 : -1;
    if (!c.parked) bus.emit('traffic:riderThrown', { car: c, x: c.x, y: c.y, z: c.z, vx: fx * own * 0.8 + vx * 0.6, vz: fz * own * 0.8 + vz * 0.6, yaw: c.yaw });
  }

  _knocked(c, dt) {
    const s = c.s2;
    c.knockT += dt;
    s.x = c.x; s.z = c.z;
    c.x += s.vx * dt; c.z += s.vz * dt;
    c.yaw += s.yawRate * dt;
    // a bike down on its side scrapes to a stop sooner
    const f = Math.exp(-dt * (c.riderOff ? 2.6 : 1.6));
    s.vx *= f; s.vz *= f; s.yawRate *= Math.exp(-dt * 2);
    // a shunted car settles back onto the road (the impact could leave it mid-bounce) and levels out
    if (!c.spec.bike && this.world.kerala) {
      const y = c.y, roll = c.roll || 0; c.wy = null;
      this._stand(c);
      if (y > c.y) c.y = Math.max(c.y, y - 9.81 * dt * Math.min(3, c.knockT + 0.3));
      c.pitch = lerp(c.pitch || 0, c.slope || 0, 1 - Math.exp(-dt * 8)); c.roll = lerp(roll, c.roll, 1 - Math.exp(-dt * 8));
    }
    if (c.riderOff && !c.upright) {
      c.roll = lerp(c.roll || 0, c.fall * 1.38, 1 - Math.exp(-dt * 5));
      c.pitch = lerp(c.pitch || 0, 0, 0.1);
      if (this.world.kerala) c.y = this.world.layout.groundHeight(c.x, c.z, c.y) + 0.16 * Math.abs(Math.sin(c.roll));
    }
    // static collisions for knocked cars (buildings, poles)
    const col = this.world.collision.query(c.x - 6, c.z - 6, c.x + 6, c.z + 6, []);
    const box = c.obb();
    for (const k of col) {
      const h = obbOverlap(box, k);
      if (!h) continue;
      c.x += h.nx * h.depth; c.z += h.nz * h.depth;
      const vn = s.vx * h.nx + s.vz * h.nz;
      if (vn < 0) { s.vx -= 1.3 * vn * h.nx; s.vz -= 1.3 * vn * h.nz; }
      box.cx = c.x; box.cz = c.z;
    }
    if (c.knockT > 2.5 && hyp(s.vx, s.vz) < 0.5) c.state = 'wreck';
    // (bumped by one of the others, no more than that: a look at each other, and on, from where it stands, in the queue or not. It waited for ten metres free before and behind it, which in a queue never came, and stood there as a wreck)
    if (c.state === 'wreck' && c.light && c.knockT > 7 && !c.incident && !c.riderOff && !c.spec.bike && !c.pushed && (c.onT = (c.onT || 0) - dt) <= 0) {
      c.onT = 0.7; const q = this.graph.nearest(c.x, c.z, (l) => l.kind === 'lane'), lat = q && (c.x - q.x) * -q.dz + (c.z - q.z) * q.dx; if (q && q.dist < 4.5 && Math.sin(c.yaw) * q.dx + Math.cos(c.yaw) * q.dz > 0.5 && !q.lane.cars.some((o) => Math.abs(o.s - q.s) < (o.spec.l + c.spec.l) / 2 + 0.5 && Math.abs((o.lat || 0) - lat) < (o.spec.w + c.spec.w) / 2)) { c.path = q.lane; c.s = q.s; c.v = 0; c.state = 'drive'; c.lat = lat; c.latT = 0; c.aside = c.manned = c.light = false; c.next = null; c.trail = null; c.phys = c.wy = null; c.kinT = 0; c.stuckT = c.sT = 0; q.lane.cars.push(c); return; }
    }
    if (c.state === 'wreck' && c.knockT > 14 && !c.incident && !c.riderOff) {
      // try to rejoin traffic if the car is still near a lane and roughly aligned
      const near = this.graph.nearest(c.x, c.z);
      // (from where it stands, turning in: it was set down in the middle of the lane in one picture, up to 2 m over)
      if (near && !c.pushed && near.dist < 2.6 && Math.sin(c.yaw) * near.dx + Math.cos(c.yaw) * near.dz > 0.8 && !near.lane.cars.some((o) => near.s - o.s < 10 + o.v * 2.5 && o.s - near.s < 10)) {
        c.path = near.lane; c.s = near.s; c.v = 0; c.state = 'drive'; c.lat = (c.x - near.x) * -near.dz + (c.z - near.z) * near.dx; c.aside = c.manned = false; near.lane.cars.push(c);
      }
    }
  }

  // how far along its way this one comes nearest to (x, z), and how near: { at, lat }; null: not ahead
  _reach(c, x, z) {
    const d0 = hyp(x - c.x, z - c.z); if (d0 > 34) return null; const R = this._rch ||= { at: 0, lat: 0 }; R.lat = Infinity; for (let d = 0; d <= Math.min(34, d0 * 1.35 + 2); d += 1.4) { this._pointAhead(c, d, _pa); const q = hyp(x - _pa.x, z - _pa.z); if (q < R.lat) { R.lat = q; R.at = d; } } if (R.at === 0 && (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw) < c.spec.l * 0.3) return null; return R;
  }
  /** Whoever was thrown off is back on it, at the side of the road: on it goes, from where it stands. -> false: not from here */
  remount(c) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), n = this.graph.nearest(c.x, c.z, (l) => l.kind === 'lane'); let best = n && n.dx * fx + n.dz * fz > 0.7 ? n : this.graph.nearest(c.x, c.z, (l) => l.kind === 'lane' && l !== n?.lane && l.edge === n?.lane.edge); if (!best || best.dist > 6 || best.lane.length - best.s < 6) return false; if (best.dx * fx + best.dz * fz < 0.7) { c.yaw = Math.atan2(best.dx, best.dz); }   // (turned round where it stands, to go the way that side goes)
    if (best.lane.cars.some((o) => Math.abs(o.s - best.s) < 5 + (o.s < best.s ? o.v * 2 : 0))) return false; c.path = best.lane; c.s = best.s; c.v = 0; c.lat = (c.x - best.x) * -best.dz + (c.z - best.z) * best.dx; c.latT = 0; c.state = 'drive'; c.riderOff = c.upright = c.aside = c.manned = c.pushed = false; c.asideAt = c.noAside = 0; c.roll = 0; c.bk = c.phys = c.wy = null; c.kinT = 0; c.stuckT = c.sT = 0; c.next = null; c.trail = null; c.incident = null; best.lane.cars.push(c); return true;
  }

  // another player's game runs the traffic here: drop ours and draw theirs
  _follow(focus) {
    if (this.cars.length) this.clear();
    const list = this.renderList;
    list.length = 0;
    for (const c of this.remote()) {
      c.dist = hyp(c.x - focus.x, c.z - focus.z);
      c.lod = c.dist < this.preset.carLod1Distance ? 0 : 1;
      list.push(c);
    }
    this._lodBudget(list);
  }

  count() { return this.remote ? this.renderList.length : this.cars.length; }
}
