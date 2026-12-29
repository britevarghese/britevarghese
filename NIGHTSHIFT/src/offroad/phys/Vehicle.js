// From TRAILBREAK (this repository, branch claude/sweet-volta-hxo6tl, e2217a5): its off-road physics, as it is there. What joins it to this game: ../Rig.js.
// Vehicle: a rigid-body chassis on two axles (beams or independent wheels, each car's as its maker built it:
// Suspension.js), simulated at a fixed substep (PHYS_DT).
//
// Chassis: a 6-DOF rigid body (position, orientation quaternion, linear and angular velocity, inertia tensor in
// the body frame). Gravity, springs, tyres, hull contacts, trees, other trucks, the winch rope, water and air
// push on it; it is integrated with semi-implicit Euler.
//
// Axles: each axle is an unsprung body with two degrees of freedom relative to the chassis, the travel of its left
// and right wheel along the chassis' up axis (zL, zR; 0 = full droop, + = compression). A beam axle couples them
// through its mass matrix (heave mass + roll inertia), so when one wheel climbs a rock the other is pushed down:
// that is articulation. Leaf/coil springs sit inboard of the wheels (spring track < wheel track), dampers are
// stiffer in rebound than in bump, limit straps stop the droop and progressive bump stops the compression.
// The axle is integrated in the chassis frame, so the chassis' own acceleration enters as a pseudo-force.
// Its links (radius arms, four-link, leaves; wishbones) are angled so that part of a braking or driving tyre's pull
// reaches the body through them rather than the springs: the nose dives less under the brakes (anti-dive) and the
// tail squats less on the power (anti-squat), as a real truck's do. Anti-roll bars at both ends (a 4x4's front one can
// be disconnected for articulation). Where the arms and rods that hold the wheels are pinned (Suspension.js) says how a
// wheel leans, steers and moves out as it rises, and where the road's sideways push goes into the body (the roll centre).
//
// Tyres: the wheel is a disc. Rays from the hub at several angles around the bottom of the tyre find where the
// ground (terrain, ruts and boulders) cuts into the tread, so a tyre meets a ledge on its front face and rolls up
// it. And it has its width: on ground that doesn't give, the inner and outer edges of its tread feel it too, and carry
// the truck where a rock or a bank stands higher under one of them than under its middle; and a stone or a ledge beside
// it is stopped by its sidewall and shoves it over, until it is far enough under the tread to be climbed. The tyre is a
// radial spring-damper; its friction comes from Tire.js (bristle relaxation + combined slip),
// and the wheel's spin from Drivetrain.js. Lateral tyre force goes to the chassis at the hub height of a beam axle
// (its roll centre); the rest of its moment acts on the axle and shifts load between the tyres.
//
// Soft ground: a tyre presses mud, sand and snow down to the depth its contact pressure can hold up
// (pressure-sinkage), and a spinning tyre digs itself deeper. The ground keeps the ruts. Airing the tyres down
// lengthens and widens the footprint, so it sinks less and floats over sand, and the soft carcass wraps over rock.
//
// Under the truck: the diff housings and the spring plates hang below the axles (the lowest points of a beam axle
// truck, raised only by bigger tyres), the belly (frame, transfer case) and the bumpers ride on the body, raised by
// a lift too. The air intake has to stay out of the water or the engine stops.

import { V3, Quat, clamp, smoothstep, lerp } from './math.js';
import { Damage } from './Damage.js';
import { tyreForce, corneringStiffness, slipStiffness, gripOn, slipFor } from './Tire.js';
import { Drivetrain } from './Drivetrain.js';
import { surfaceById, SURFACES, SURFACE } from './Surfaces.js';
import { airAt, breathShare } from './Air.js';
import { suspensionOf, beamPath, springOf } from './Suspension.js';
const PLOUGH_OUT = 0.6, SUSTAIN = 0.86;   // (a buried anchor: how far it ploughs before it's out, and what it still holds as it goes)

export const PHYS_DT = 1 / 480;
export const GRAVITY = 9.81;
const _beam = { dx: 0, dz: 0, yaw: 0, s: 0 };
const CAMBER_K = 0.6;      // the sideways pull of a leaning tyre: this share of its load for each radian it leans
const _run = { x: 0, z: 0 };         // which way loose ash is running under a tyre (m/s)
const HOT_UP = 2.6, HOT_DOWN = 14;   // s standing in lava until a truck is past saving; s it takes to cool
const RHO_AIR = 1.2;       // (at the shore: thinner on a map that stands high, physics/Air.js)
const RHO_WATER = 1000;
const RAY_ANGLES = [-1.4, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.4];   // rad around the bottom of the tyre (+ = forward)
const RAY_STEP = 0.35;
// the edges of the tread: how far out they are felt (EDGE_AT of half its width; EDGE_CROWN m less in radius: its
// shoulders are round), at which angles, and every how many substeps (the rest go by the last: a hand's breadth at most).
// What stands EDGE_STEP higher there than under the tyre's middle is a step beside it: it presses the sidewall in, which
// pushes back (SIDE_K, N/m, and SIDE_C, N s/m), and goes under the tread as it reaches in past a third of its width,
// lifting it no more than EDGE_LIFT of tyre squash
const EDGE_AT = 0.86, EDGE_CROWN = 0.012, EDGE_ANGLES = [-1.1, -0.7, -0.35, 0, 0.35, 0.7, 1.1], EDGE_EVERY = 4, EDGE_STEP = 0.07, EDGE_LIFT = 0.09;
const SIDE_K = 1.6e5, SIDE_C = 4000, SIDE_MOST = 0.55;       // (at most this share of the truck's weight)
// how long the soil takes to give way under a tyre's load (s): it sinks under the load the tyre carries, not under each
// jolt of it
const SOIL_TAU = 0.1;
// and how long it takes to give way all the way (s, surf.rate: mud squeezes out from under a tread rolled over it
// quickly, and the tyre rides higher), and how a standing tyre settles on (surf.creep: by the log of the time over
// CREEP_T0, as saturated mud drains and a bog's peat creeps)
const SOIL_GIVE = 0.12, CREEP_T0 = 3;
// a rut's walls: the play a tyre has in a rut before it rides up a wall (RUT_PLAY off the rut's middle: ruts are wider
// than the tread, and the ruts' grid is a quarter of a metre), how far off it is over the top (RUT_TOP), and how much of
// its load pushes it back halfway up (RUT_WALL, for a rut RUT_DEEP deep or more); where it reads the rut it is rolling
// into (RUT_AHEAD of the contact, RUT_N samples RUT_STEP apart either side)
const RUT_WALL = 0.6, RUT_DEEP = 0.12, RUT_PLAY = 0.12, RUT_TOP = 0.3;
const RUT_AHEAD = 0.45, RUT_STEP = 0.125, RUT_N = 4;
const RUT_ROLL = 1.5;    // m/s: a tyre rolling slower is drawn into the rut ahead less (spinning on the spot, not at all)
const SEEP = 0.12;                  // m/s: how fast soupy mud runs in under a tyre hanging in its hole
const SLOP_G = 15000, SLOP_SU = 3000;   // N/m3 the weight, Pa the strength (undrained) of mud with no bottom (plough)
const CHAIN_V = 14;       // m/s: the speed snow chains are made for
const BELLY_AREA = 0.16;  // m2 of the floor or skid plate about each of the hull's points that does
const UNDER_AREA = 0.03;  // m2 of a diff housing's or spring plate's underside that bears on soft ground
// a tread in sticky mud (clog): its voids pack as it rolls through (CLOG_IN per metre of tread through it), and the
// tyre goes over to a slick that grips the less (the tread's clogLoss, physics/Upgrades.js TREADS); turned faster than
// its cleanSpeed it flings the mud out of them (CLOG_OUT a second per m/s past it), and it scrubs out rolling on
// firm ground (CLOG_SCRUB per metre)
const CLOG_IN = 0.1, CLOG_OUT = 0.6, CLOG_SCRUB = 0.05;
const NO_CONTROLS = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const STEER_DAMP = 0.08;              // keys / sticks: wheel angle (rad) taken off per rad/s the yaw rate runs ahead
const TC_KP = 1, TC_KI = 10;          // electric traction control: power taken off per unit of excess spin, and how fast it settles (1/s)
// Wet brakes: a brake the water has reached (over WET_AT of the tyre's radius up: with what the tyre throws up inside
// the wheel, the bottom of its disc) gives WET_GRIP of its dry torque. The US standard's water-recovery test (FMVSS
// 105, S5.1.5: 2 minutes at 5 mph through a 6 in trough, then five stops from 30 mph at 10 ft/s2) lets the first four
// stops take up to 150 lb on the pedal against a dry 10 to 60 lb, and wants the fifth back within 45 lb of dry: wet, a
// brake may give a fifth to two fifths of its torque, and the heat of a few stops dries it. Here: two fifths, dried by
// the heat the brake makes (e to the minus its energy over WET_DRY: four such stops leave a front brake a few per cent
// wet), and slowly as the wheel turns, flinging it off and airing it (to a third wet every WET_FLING metres driven).
const WET_AT = 0.4, WET_GRIP = 0.4, WET_DRY = 60000, WET_FLING = 1500;
// Hot brakes: all a brake takes from the truck goes into its disc (or drum) as heat, and leaves it to the air, faster
// the faster the wheel turns, and by glowing. BRAKE_KG: a front and a rear disc's mass per kg of truck (a 2 t Wrangler's
// fronts 10 kg each, a 3.3 t Ram's 17), BRAKE_C its iron's heat (J/kg K, hot), BRAKE_AREA what the air reaches of it on
// a 2 t truck (m^2, the vanes too). Past `from` degrees the pads fade, down to `floor` of their grip by `to`: a 4x4's
// pads fade in the 400s and are half gone at 600 (discs reach 540 to 650 C on long mountain descents); drums, which
// hold their heat in and grow away from their shoes, sooner; a sports car's pads later; a track car's later still
const BRAKE_KG = [0.005, 0.0033], BRAKE_C = 560, BRAKE_AREA = [0.24, 0.17], AIR_C = 25;
const PADS = {
  disc: { from: 380, to: 680, floor: 0.4 }, drum: { from: 270, to: 500, floor: 0.35 },
  road: { from: 500, to: 800, floor: 0.55 }, track: { from: 650, to: 950, floor: 0.65 },
};
// A film of water on a hard road (rain): a tyre has to press it out from under its tread, with less time to the faster it
// rolls. Up to about 50 km/h it grips as it does wet at a walk; from there on the film lifts more and more of it, as it
// nears the speed it would plane at (Horne's: 10.35 mph times the root of its pressure in psi, 94 km/h at 32 psi, a
// smooth tyre's; its grooves carry the water off to well past that). The share lost at most is its tread's (film)
const PLANE = 10.35 * 0.44704, FILM_FROM = 0.5, FILM_TO = 1.6, FILM = 0.35;
const BLD_A = 1.5, BLD_K = 1500;      // brake locking: spin (rad/s) between an axle's wheels before it brakes, Nm per rad/s past that
const ESC_K = 1, ESC_OFF = 8, ESC_ON = 2;  // stability control: power off per unit of slide, how fast it comes off and back (1/s)
const ESC_OUT = 0.12;                 // ... how far the tail may stand out (rad) before it is brought back whatever the wheel asks
const ESC_YAW = 6000;                 // ... and the brake (N m) on the outer front wheel per rad/s it swings round faster than asked
// keys / sticks: the share of the front tyres' grip the steering asks for at speed, the slip angle (in their best one)
// it allows them on top, the share of the pull that would lift a truck's inside wheels it asks no more than, and how far
// over to one side its weight may go (1: all of it) before the wheels turn no further in
// (fast, see holdLine) from which speed (m/s) a key asks for a turn, and wholly; how fast the front wheels may turn then
// (rad/s); how long the ask takes to come on (s, at 100 km/h and at 230; a key's own easing is Input.js's) and to go; how soon the car's turning is to be
// the turn asked for (s); the most asked for, against AS_MU's; how much turn is let off (rad/s) as the rear tyres pass the slip angle that grips best
const HOLD_FROM = 15, HOLD_TO = 27, HOLD_RATE = 2, ASK_IN = [0.12, 0.25], ASK_OUT = 0.1, TURN_T = 0.1, TAIL_K = 0.5, HOLD_MU = 1.08, LEAD = 1;
const AS_MU = 0.9, AS_SLIP = 0.35, AS_TIP = 0.7, LTR_HOLD = 0.8;

/** Ground normal by central differences. */
export function groundNormal(ground, x, z, out, e = 0.3) {
  const hx = ground.height(x - e, z) - ground.height(x + e, z);
  const hz = ground.height(x, z - e) - ground.height(x, z + e);
  out.set(hx, 2 * e, hz).normalize();
  return out;
}

// scratch vectors
const _v = new V3(), _w = new V3(), _r = new V3(), _f = new V3(), _s = new V3(), _n = new V3(), _p = new V3();
const _q = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _tmpTyre = { fx: 0, fy: 0, s: 0, mu: 0 };

// How much a surface's texture buzzes through the tyres at speed (by surface id: grass, dirt, gravel, rock, mud, sand,
// snow, road, river bed, ice).
const TEXTURE = [0.25, 0.3, 0.65, 0.9, 0.2, 0.2, 0.12, 0.08, 0.55, 0.05];
const _hn = new V3(), _hl = new V3(), _at = new V3();
const _rut = new Float64Array(2 * RUT_N + 1);

// a damper's force past DAMP_KNEE m/s, a body's own movement, rises at only this share of what it does below it: the
// digressive valving every modern damper has, so that a sharp bump is let through to the spring and not to the body
const DAMP_KNEE = 0.25, FAST_BUMP = 0.45, FAST_REBOUND = 0.6;

/**
 * What a truck strikes and rubs against, as the ear needs it (audio/Contacts.js): each new contact with how fast it came
 * together (hits), and what goes on touching with how hard and how fast it slides, by what it is (rubs: N s and N m, over
 * the time since they were last taken). kind: the ground's name, 'wood' (a trunk), 'stone' (a wall), 'post' (what gives
 * way), 'car', 'stop' (the springs out of travel); low: 0 the body, 1 its underside, 2 an axle.
 */
class Touch {
  constructor() { this.hits = []; this.rubs = new Map(); this.last = new Map(); }
  at(key, kind, low, close, F, slide, p, time) {
    const was = this.last.get(key); this.last.set(key, time);
    if ((was === undefined || time - was > 0.12 || time < was) && close > 0.35 && this.hits.length < 24) this.hits.push({ kind, low, v: close, x: p.x, y: p.y ?? 0, z: p.z ?? 0 });
    const id = low === 2 ? `${kind}_` : low ? `${kind}-` : kind; let r = this.rubs.get(id); if (!r) this.rubs.set(id, r = { kind, low, J: 0, W: 0, x: 0 });
    r.J += F * PHYS_DT; r.W += F * slide * PHYS_DT; r.x = p.x;
    if (this.last.size > 160) this.last.clear();
  }
  /** Heard: start again. */
  clear() { this.hits.length = 0; for (const r of this.rubs.values()) r.J = r.W = 0; }
}

/** Where a body meets a wall: its corners and the middles of its sides, in its half-size. */
const WALL_POINTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [1, 0.55], [-1, 0.55]];

export class Vehicle {
  constructor(spec) {
    this.spec = spec;
    this.pos = new V3();
    this.quat = new Quat();
    this.vel = new V3();
    this.angVel = new V3();
    this.right = new V3(); this.left = new V3(); this.up = new V3(); this.fwd = new V3();
    this.force = new V3(); this.torque = new V3();
    this.acc = new V3(); this.angAcc = new V3();
    this.time = 0;

    const tyre = spec.tyre;
    this.mass = spec.mass;
    this.unsprung = spec.axles.reduce((s, a) => s + a.mass, 0);
    this.sprung = this.mass - this.unsprung;
    const m = this.mass;
    // body-frame inertia (x = left: pitch, y = up: yaw, z = forward: roll): from the build (Upgrades.js), or a box
    if (spec.inertia) this.I = new V3(spec.inertia[0], spec.inertia[1], spec.inertia[2]);
    else {
      const [W, H, L] = spec.inertiaBox;
      this.I = new V3(m / 12 * (H * H + L * L), m / 12 * (L * L + W * W) * 1.05, m / 12 * (W * W + H * H) * 0.95);
    }
    this.invI = new V3(1 / this.I.x, 1 / this.I.y, 1 / this.I.z);
    this.cg = new V3(0, spec.cgHeight, spec.cgZ || 0);            // design frame -> CG frame offset
    // the sideways pull (in g) that would lift its inside wheels on level ground: half its track over its CG height
    this.tipG = Math.min(...spec.axles.map((a) => a.track)) / 2 / spec.cgHeight;

    // axles (positions in the CG frame)
    const rStatic = tyre.radius - (m * GRAVITY / 4) / tyre.stiffness;
    // (what holds its wheels: this car's own arms, links and springs, the frame lifted over them by the build's)
    const held = suspensionOf(spec.id, Math.max(0, (spec.raise || 0) - (spec.dR || 0)));
    this.linked = !!held?.linked;
    const zMid = spec.axles.reduce((s, a) => s + a.z, 0) / spec.axles.length;
    this.axles = spec.axles.map((a, i) => {
      const zc = a.z - this.cg.z;
      const half = a.track / 2;
      const yStatic = rStatic - this.cg.y;                         // hub height at static ride, CG frame
      const yDroop = yStatic - a.sag;                              // hub at full droop
      const T = a.track, s = a.springTrack, ifs = !!a.ifs;
      const ax = {
        spec: a, zc, half, T, yDroop, ifs,
        // spring deflection = ka * zNear + kb * zFar (a beam: the far wheel's travel tilts it; independent: its own)
        ka: ifs ? 1 : 0.5 + s / (2 * T), kb: ifs ? 0 : 0.5 - s / (2 * T),
        zL: a.sag, zR: a.sag, vL: 0, vR: 0,
        geo: held?.axles[i] || null, kin: held?.axles[i].kin || null, bx: 0, bs: 0, yaw: 0, grow: 0, rub: 0,
        // (the rubber it comes up against at the top: its last 5 cm, less of a short travel)
        stop: Math.min(0.05, 0.45 * (a.travel - a.sag)),
        pre: 0, mountY: yDroop + a.travel + 0.12,
        // mass matrix of the beam (heave + roll), and its inverse
        M11: 0, M12: 0, iM11: 0, iM12: 0, iM22: 0,
      };
      const ma = a.mass, Ia = a.mass * half * half * 0.8;          // roll inertia of the beam, wheels at the ends
      // (independent: each wheel, its knuckle and half the arms move alone)
      const m11 = ifs ? ma / 2 : ma / 4 + Ia / (T * T), m12 = ifs ? 0 : ma / 4 - Ia / (T * T);
      ax.M11 = m11; ax.M12 = m12;
      const det = m11 * m11 - m12 * m12;
      ax.iM11 = m11 / det; ax.iM12 = -m12 / det;
      // what hangs below the beam: the diff housing (its bottom, and its rounded front and back) and the spring
      // plates under the leaf springs; x across (+ left), drop below the axle centre, dz along, w half its width
      // (portal axles carry the tube and the diff above the hubs: little hangs below the wheel centres)
      const dd = a.diffDrop ?? 0.16, dxd = a.diffX || 0, sp = s / 2, pd = a.plateDrop ?? 0.085;
      // (independent: the diff sits up on the frame, and the lower arms' outer ends hang just inboard of each wheel)
      ax.under = ifs ? [{ x: half - 0.24, drop: a.armDrop ?? 0.11, dz: 0, w: 0.08 }, { x: -(half - 0.24), drop: a.armDrop ?? 0.11, dz: 0, w: 0.08 }] : [
        { x: dxd, drop: dd, dz: 0, w: 0.15 }, { x: dxd, drop: dd - 0.035, dz: 0.09, w: 0.15 }, { x: dxd, drop: dd - 0.035, dz: -0.09, w: 0.15 },
        { x: sp, drop: pd, dz: 0, w: 0.08 }, { x: -sp, drop: pd, dz: 0, w: 0.08 },
      ];
      return ax;
    });
    // spring preload so the truck sits at its design ride height: sprung weight shared by axle position
    const [fa, ra] = this.axles;
    const span = fa.zc - ra.zc;
    // anti-dive (front) and anti-squat (rear): the share of the pitching a tyre's pull would put through the springs
    // that the links carry instead (a.anti; else typical: beam axles on radius arms or links 35% at the front, 60% at
    // the back; wishbones 25% and 50%), as the vertical force the links put on the body per newton of pull
    // (cg height over wheelbase); and each end's anti-roll bar (a.swayBar; a 4x4 without one at the back has one 60% as
    // stiff as the front's, as most do)
    this.axles.forEach((ax, i) => {
      const a = ax.spec, anti = a.anti ?? ax.geo?.anti ?? (i === 0 ? (ax.ifs ? 0.25 : 0.35) : (ax.ifs ? 0.5 : 0.6));
      ax.anti = (i === 0 ? -1 : 1) * anti * spec.cgHeight / span;
      ax.bar = a.swayBar ?? (i === 1 && !spec.road && spec.axles[0].swayBar ? 0.6 * spec.axles[0].swayBar : 0);
    });
    // (a truck carrying a load: its springs set for it empty, the load squatting it: spec.unladen, Upgrades.js)
    const U = spec.unladen;
    const shareF = U ? (U.cgZ - ra.spec.z) / (fa.spec.z - ra.spec.z) : (0 - ra.zc) / span;
    const sprungSet = U ? U.mass - this.unsprung : this.sprung;
    for (const ax of this.axles) {
      const share = ax === fa ? shareF : 1 - shareF;
      const perSpring = sprungSet * GRAVITY * share / 2;
      ax.pre = perSpring / ax.spec.rate - ax.spec.sag;
      if (ax.geo) Object.assign(ax, springOf(ax.geo, ax.spec.rate, perSpring));
    }
    void zMid;

    // wheels: 0 FL, 1 FR, 2 RL, 3 RR
    this.wheels = [];
    for (let i = 0; i < 4; i++) {
      const ax = this.axles[i < 2 ? 0 : 1];
      this.wheels.push({
        index: i, axle: ax, side: i % 2 === 0 ? 1 : -1,            // +1 left, -1 right
        omega: 0, angle: 0, steer: 0, dx: 0, dy: 0,
        inertia: tyre.inertia, torque: 0, damp: 0,
        contact: false, N: 0, pen: 0, edgeMore: 0, edgeAt: 0, edgeTh: 0, shoved: 0, slip: 0, slipSpeed: 0, spin: 0, surf: surfaceById(0), sink: 0, water: 0, nSoil: 0, penSoil: 0, dwell: 0,
        cx: 0, cy: 0, cz: 0, nx: 0, ny: 1, nz: 0, wall: 0, rutDir: 1,   // contact point and normal (world); rut walls push
        clog: 0,                                                    // how full of mud its tread is (0 clean .. 1 a slick)
        brakeT: AIR_C,                                             // its brake's temperature (C)
        brakeWet: 0,                                                // how wet its brake is (0 dry .. 1 just out of the water)
        dug: 0,                                                     // dug into firm earth, not yet in the ground (m)
        hub: new V3(), vHub: new V3(), fx: 0, fy: 0, kappa: 0, tanA: 0, vx: 0, vy: 0,
        cxDamp: 0, cyDamp: 0, Fshape: 0, FyShape: 0, rr: 0,
        out: 0, lean: 0, scrub: 0,                                  // on its arms: out from where it rides (m), its top leaning out (rad), its footprint moving out as it rises (m/m)
      });
    }
    // each axle's brakes as they take heat (brakeHeat): a disc's or a drum's J per degree, its face to the air, its pads
    this.brakes = this.axles.map((_, i) => {
      const drum = spec.drums === 'both' || (spec.drums === 'rear' && i > 0), size = Math.pow(this.mass / 2000, 2 / 3);
      return {
        heat: BRAKE_KG[Math.min(1, i)] * this.mass * BRAKE_C * (drum ? 1.4 : 1), area: BRAKE_AREA[Math.min(1, i)] * size * (drum ? 0.6 : 1),
        drum, pads: drum ? PADS.drum : spec.pads === 'track' ? PADS.track : spec.road ? PADS.road : PADS.disc,
      };
    });
    this.dt = new Drivetrain(spec.engine, spec.trans, spec.diffs);
    this.altitude = 0; this.air = 1; this.breath = 1;            // m above the sea; the air there against the shore's; the engine's share of its torque in it
    this.drivetrain = this.dt;

    // hull: collision boxes (CG frame) and contact points on them
    this.boxes = spec.hull.map((b) => ({ c: new V3(b.c[0], b.c[1] - this.cg.y, b.c[2] - this.cg.z), h: new V3(...b.h), pts: b.pts, thin: !!b.thin }));
    this.hullPoints = [];
    this.boxes.forEach((b) => {
      const { c, h } = b;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) this.hullPoints.push(new V3(c.x + sx * h.x, c.y + sy * h.y, c.z + sz * h.z));
      // bottom of the body and belly: edge midpoints and centre (bumpers, sills, skid plates, the belly that gets
      // high-centred); top of the cab: the roof, for when it goes over
      const ys = b.pts === 'bottom' ? -1 : b.pts === 'top' ? 1 : 0;
      if (ys) for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0], [0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) this.hullPoints.push(new V3(c.x + sx * h.x, c.y + ys * h.y, c.z + sz * h.z));
    });
    this.bellyY = Math.min(...this.hullPoints.map((p) => p.y)) + 0.15;      // (points under this: its underside)
    this.hullFriction = spec.hullFriction ?? 1;
    // spheres approximating the hull, for other trucks to collide with
    this.hullSpheres = [];
    for (const b of this.boxes) {
      if (b.thin) continue;
      const r = Math.min(b.h.x, b.h.y) * 1.02;
      const nx = Math.max(1, Math.round(b.h.x / r)), nz = Math.max(1, Math.round(b.h.z / r));
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const x = b.c.x - b.h.x + b.h.x * (2 * i + 1) / nx, z = b.c.z - b.h.z + b.h.z * (2 * k + 1) / nz;
        this.hullSpheres.push({ c: new V3(x, b.c.y, z), r });
      }
    }

    this.winch = { attached: false, kind: null, target: null, anchor: new V3(), anchorLocal: new V3(), len: 0, tension: 0, motor: 0, maxLen: spec.winch.maxLen, fairlead: new V3(spec.winch.fairlead[0], spec.winch.fairlead[1] - this.cg.y, spec.winch.fairlead[2] - this.cg.z) };
    // air intake (CG frame); flooded: water got in and stopped the engine
    const ip = spec.intake || [0, 1, (spec.axles[0].z || 1) + 0.1];
    this.intake = new V3(ip[0], ip[1] - this.cg.y, ip[2] - this.cg.z);
    this.flooded = false;
    this.floodClear = 0;
    this.intakeWet = false;
    // tyre pressure (psi): the tyres the physics uses are the spec's at this pressure
    this.psi = -1;
    this.psiTarget = tyre.psiStock || 30;
    this.airSupply = false;        // at the station's air line (the game sets it)
    this.setPressure(this.psiTarget);
    this.hullContact = 0;          // strongest hull impact this frame (for sounds)
    this.belly = 0;                // how much of it rests on its belly in soft ground (0 to 1: 1.5 t and more)
    this.hullPeak = 0;             // the hardest since the game last read it (and zeroed it)
    this.knock = 0;                // how fast the body or an axle struck the ground this step (closing speed, m/s)
    this.knockPeak = 0;            // the hardest since the game last read it (and zeroed it)
    this.impact = 0;
    this.touch = new Touch();      // what it strikes and rubs against, for the ear (audio/Contacts.js)
    // what the driver feels (see feelStep): the steering wheel's kick (N m at the rim, + = pulls left), the shake of
    // the ground through the tyres (0..1+), the buzz of a rough surface, the judder of tyres spinning in mud, hard hits
    this.feel = { kick: 0, rough: 0, texture: 0, judder: 0, bump: 0 };
    // what breaks (physics/Damage.js); a flat tyre runs on the rim, a little over its radius
    this.damage = new Damage(spec);
    const rimR = ((spec.tyre.rim || (spec.tyre.size >= 37 ? 17 : 15)) * 0.0254) / 2 + 0.03;
    this.flatDrop = Math.max(0.05, spec.tyre.radius - rimR - 0.05);
    // axle shaft strength (Nm): the truck's own (Upgrades.js: chromoly shafts come with a locker)
    this.shaftStrength = spec.shafts || [6000, 7500];
    this.kickAngle = 0;            // the front wheels giving a little against the driver's grip (rad)
    this._kT = 0; this._kHP = 0; this._nLP = [0, 0, 0, 0];
    this.waterDepth = 0;
    this.current = new V3();       // the river's current where the truck is (m/s): what its water drag is against
    this.reverseTimer = 0;
    this.trees = [];
    this.others = [];              // other trucks: [{ pos, quat, spheres:[{c,r}], vel }]
    this.winchForce = new V3();
    this.pulls = [];               // [{ local: V3 (CG frame), target: V3 (world), tension }] from other players' winches
    this.lastSafe = null;
    this.updateBasis();
  }

  updateBasis() {
    this.left.set(1, 0, 0).applyQuat(this.quat);
    this.right.copy(this.left).scale(-1);
    this.up.set(0, 1, 0).applyQuat(this.quat);
    this.fwd.set(0, 0, 1).applyQuat(this.quat);
  }

  /** World position of a CG-frame point. */
  toWorld(local, out) { return out.copy(local).applyQuat(this.quat).add(this.pos); }

  /** Velocity of the chassis at world point p. */
  pointVel(p, out) {
    _r.subVectors(p, this.pos);
    out.crossVectors(this.angVel, _r).add(this.vel);
    return out;
  }

  get speed() { return this.vel.dot(this.fwd); }

  /** Place the truck at rest on the ground at (x, z) facing yaw, tilted to the lie of the ground. */
  place(ground, x, z, yaw = 0) {
    // the ground's slope over the truck's footprint
    groundNormal(ground, x, z, _n, 1.2);
    _f.set(Math.sin(yaw), 0, Math.cos(yaw)).projectOnPlane(_n).normalize();
    _s.crossVectors(_n, _f);                                            // left
    this.quat.setFromBasis(_s, _n, _f);
    this.updateBasis();
    // lowest point of the wheels at static ride, over the highest ground under the truck
    let h = -Infinity;
    for (const ax of this.axles) for (const sx of [-1, 1]) {
      _p.set(sx * ax.half, ax.yDroop + ax.spec.sag - this.spec.tyre.radius, ax.zc).applyQuat(this.quat);
      h = Math.max(h, ground.height(x + _p.x, z + _p.z) - _p.y);
    }
    this.pos.set(x, h + 0.03, z);
    this.vel.set(0, 0, 0); this.angVel.set(0, 0, 0);
    this.acc.set(0, 0, 0); this.angAcc.set(0, 0, 0);
    for (const ax of this.axles) { ax.zL = ax.zR = ax.spec.sag; ax.vL = ax.vR = 0; }
    for (const w of this.wheels) { w.omega = 0; w.dx = 0; w.dy = 0; w.brakeT = AIR_C; }
    this.dt.wOut = 0;
    if (!this.dt.running && !this.damage?.seized) { this.dt.running = true; this.dt.crankT = 0; this.dt.wEngine = this.dt.electric ? 0 : this.dt.e.idleRpm * Math.PI / 30; }
    this.flooded = false; this.intakeWet = false;
    this.detachWinch();
    this.updateBasis();
  }

  /** Put the truck back on its wheels where it is (after a roll-over). */
  rightSideUp(ground) {
    const yaw = Math.atan2(this.fwd.x, this.fwd.z);
    this.place(ground, this.pos.x, this.pos.z, yaw);
  }

  hubLocal(w, out) {
    const ax = w.axle;
    const z = w.side > 0 ? ax.zL : ax.zR;
    return out.set(w.side * (ax.half + w.out) + ax.bx, ax.yDroop + z, ax.zc);
  }

  /** Tyre contact by rays around the bottom of the wheel (see the header). */
  contact(w, ground, heading, u) {
    const tyre = this.spec.tyre, r = tyre.radius - (this.damage.flat[w.index] ? this.flatDrop : 0);
    const C = w.hub;
    let best = -1, bestPen = -Infinity;
    const pens = this._pens || (this._pens = new Float64Array(RAY_ANGLES.length));
    // quick reject: hub well above the ground everywhere under the tyre
    const g0 = ground.height(C.x, C.z);
    if (C.y - r * 1.05 > g0 + 0.35 && C.y - r > ground.height(C.x + heading.x * r, C.z + heading.z * r) + 0.35
      && C.y - r > ground.height(C.x - heading.x * r, C.z - heading.z * r) + 0.35) { w.contact = false; return false; }
    // f(t) = height of the ray point above the ground, along the ray (dx, dy, dz) (one function for all the rays, not
    // one a ray: nine rays, four wheels, 480 substeps a second, all of it garbage to be collected)
    let dx = 0, dy = 0, dz = 0;
    const f = (t) => (C.y + dy * t) - ground.height(C.x + dx * t, C.z + dz * t);
    for (let k = 0; k < RAY_ANGLES.length; k++) {
      const th = RAY_ANGLES[k], sn = Math.sin(th), cs = Math.cos(th);
      // outward radial direction: forward * sin - up * cos
      dx = heading.x * sn - u.x * cs; dy = heading.y * sn - u.y * cs; dz = heading.z * sn - u.z * cs;
      const fr = f(r);
      let pen;
      if (fr >= 0) pen = -fr * Math.max(0.2, -dy);                // tread clear of the ground (rough distance)
      else {
        const f0 = f(0);
        if (f0 <= 0) pen = r;                                      // hub below ground (deep in a step): cap
        else {
          // where the ray meets the ground: regula falsi (Illinois), exact for a locally flat ground
          let lo = 0, hi = r, flo = f0, fhi = fr, side = 0, t = r;
          for (let it = 0; it < 8; it++) {
            t = (lo * fhi - hi * flo) / (fhi - flo);
            const ft = f(t);
            if (Math.abs(ft) < 1e-5) break;
            if (ft > 0) { lo = t; flo = ft; if (side === 1) fhi *= 0.5; side = 1; } else { hi = t; fhi = ft; if (side === -1) flo *= 0.5; side = -1; }
          }
          pen = r - t;
        }
      }
      pens[k] = pen;
      if (pen > bestPen) { bestPen = pen; best = k; }
    }
    if ((this.edgeTick + w.index) % EDGE_EVERY === 0) this.edges(w, ground, heading, u, r, bestPen);
    if (bestPen <= 0 && w.edgeMore <= 0) { w.contact = false; return false; }
    // refine the angle with a parabola through the best ray and its neighbours
    let th = RAY_ANGLES[best], pen = bestPen;
    if (best > 0 && best < RAY_ANGLES.length - 1) {
      const p0 = pens[best - 1], p1 = pens[best], p2 = pens[best + 1];
      const den = p0 - 2 * p1 + p2;
      if (den < -1e-9) {
        const off = clamp(0.5 * (p0 - p2) / den, -0.5, 0.5);
        th += off * RAY_STEP;
        pen = p1 - 0.25 * (p0 - p2) * off;
      }
    }
    // (and what the tread's edges stand on, over that: the contact out where it is)
    let out = 0;
    if (w.edgeMore > 0) {
      const k = Math.min(1, w.edgeMore / 0.03);
      pen = Math.max(0, pen) + w.edgeMore; th += (w.edgeTh - th) * k; out = w.edgeAt * k;
    }
    pen = Math.min(pen, r * 0.6);
    const sn = Math.sin(th), cs = Math.cos(th);
    _d.set(heading.x * sn - u.x * cs, heading.y * sn - u.y * cs, heading.z * sn - u.z * cs);   // radial out
    w.nx = -_d.x; w.ny = -_d.y; w.nz = -_d.z;
    const t = r - pen;
    // (left of the tyre: its up across its heading)
    const lx = u.y * heading.z - u.z * heading.y, ly = u.z * heading.x - u.x * heading.z, lz = u.x * heading.y - u.y * heading.x;
    w.cx = C.x + _d.x * t + lx * out; w.cy = C.y + _d.y * t + ly * out; w.cz = C.z + _d.z * t + lz * out;
    w.pen = pen;
    w.contact = true;
    w.surf = ground.surfaceAt(w.cx, w.cz);
    return true;
  }

  /**
   * What the edges of a tyre's tread touch (mid: how far its middle is in the ground, less than 0 clear of it), into w:
   * edgeMore, how much further the ground reaches in at one of them (m; 0: nowhere), edgeAt, how far left of its middle
   * that is, and edgeTh, at what angle round it; shoved, how far a step beside it presses its sidewall in (m, + from the
   * left). Only ground that doesn't give: soft ground
   * closes round its shoulders.
   */
  edges(w, ground, heading, u, r, mid) {
    const C = w.hub, half = this.spec.tyre.width * 0.5, at = half * EDGE_AT, R = r - EDGE_CROWN, base = Math.max(0, mid);
    const lx = u.y * heading.z - u.z * heading.y, ly = u.z * heading.x - u.x * heading.z, lz = u.x * heading.y - u.y * heading.x;
    w.edgeMore = 0; w.edgeAt = 0; w.shoved = 0;
    for (let j = 1; j >= -1; j -= 2) {
      let most = -Infinity, th = 0, px = 0, pz = 0, ax = 0, ay = 0, az = 0, cut = 1;
      for (let k = 0; k < EDGE_ANGLES.length; k++) {
        const a = EDGE_ANGLES[k], sn = Math.sin(a), cs = Math.cos(a);
        const dx = heading.x * sn - u.x * cs, dy = heading.y * sn - u.y * cs, dz = heading.z * sn - u.z * cs;
        const x = C.x + dx * R + lx * j * at, z = C.z + dz * R + lz * j * at, c = Math.max(0.25, -dy);
        const e = (ground.height(x, z) - (C.y + dy * R + ly * j * at)) * c;
        // (soft ground there gives way, and closes round the tyre's shoulders; pressed as far as it goes, it is firm)
        if (e > most && e - base > 0.004 && ground.surfaceAt(x, z).sink > 0 && (ground.give ? ground.give(x, z) > 0.01 : true)) continue;
        if (e > most) { most = e; th = a; px = x; pz = z; ax = C.x + dx * R; ay = C.y + dy * R; az = C.z + dz * R; cut = c; }
      }
      let more = most - base;
      if (!(more > 0.004)) continue;
      if (more > EDGE_STEP) {
        // a step: where across the tread its face is
        let lo = 0, hi = at;
        for (let it = 0; it < 4; it++) {
          const l = (lo + hi) * 0.5;
          if ((ground.height(ax + lx * j * l, az + lz * j * l) - (ay + ly * j * l)) * cut - base > EDGE_STEP) hi = l; else lo = l;
        }
        const over = half - hi, under = smoothstep(0.35, 0.85, over / half);
        w.shoved += j * over * (1 - under);
        more = Math.min(more, EDGE_LIFT) * under;
      }
      if (more > w.edgeMore) { w.edgeMore = more; w.edgeAt = j * at; w.edgeTh = th; }
    }
  }

  /**
   * Advance one substep.
   *   ctrl:   { throttle, brake, steer (-1 left .. 1 right), handbrake }
   *   ground: see the header of world/Ground.js
   */
  step(ctrl = NO_CONTROLS, ground) {
    const dt = PHYS_DT, spec = this.spec, tyre = this.tyre, r = tyre.radius;
    this.time += dt;
    this.edgeTick = ((this.edgeTick || 0) + 1) % EDGE_EVERY;
    if (this.psi !== this.psiTarget) this.airStep(dt);
    this.updateBasis();
    const F = this.force.set(0, -this.sprung * GRAVITY, 0), T = this.torque.set(0, 0, 0);
    const u = this.up, left = this.left, fwd = this.fwd;
    // unsprung weight across the up axis is carried by the chassis (the axles only move along u)
    const gu = -GRAVITY * u.y;                                          // gravity . u
    F.x += this.unsprung * (0 - gu * u.x); F.y += this.unsprung * (-GRAVITY - gu * u.y); F.z += this.unsprung * (0 - gu * u.z);
    const speed = this.vel.dot(fwd);
    this.hullContact = 0;
    this.knock = 0;

    // ---------------------------------------------------------------- driver -> pedals, gear, steering
    const dtr = this.dt;
    let throttle = ctrl.throttle, brake = ctrl.brake;
    if (dtr.auto) {
      // one pedal per direction, as in most driving games: hold brake at a stop to back up
      if (dtr.gear > 0 && speed < 0.6 && ctrl.brake > 0.1 && ctrl.throttle < 0.05) {
        this.reverseTimer += dt;
        if (this.reverseTimer > 0.3) { dtr.selectGear(-1, speed); this.reverseTimer = 0; }
      } else if (dtr.gear < 0 && speed > -0.6 && ctrl.throttle > 0.1 && ctrl.brake < 0.05) {
        this.reverseTimer += dt;
        if (this.reverseTimer > 0.3) { dtr.selectGear(1, speed); this.reverseTimer = 0; }
      } else this.reverseTimer = 0;
      if (dtr.gear < 0) { throttle = ctrl.brake; brake = ctrl.throttle; }
      if (dtr.gear === 0) dtr.selectGear(1, speed);
    }
    if (ctrl.hold) brake = Math.max(brake, ctrl.hold);                 // brakes on without asking for reverse
    // the handbrake (Space): rolling, it is the parking brake on the rear wheels alone, as a driver's pulled lever is:
    // they lock and the tail steps out while the fronts roll on and steer (a handbrake turn, the start of a drift);
    // slower than a walk it is every brake, holding the truck where it is. Either way the drive is taken off: the
    // clutch held down (an automatic in neutral), so the throttle revs the engine freely, as you would before a launch
    // or to come out of the slide, and letting go puts the drive back in (an electric truck's motors are its drive:
    // its throttle goes)
    const hand = ctrl.handbrake || 0, rolling = smoothstep(1.5, 4, Math.abs(speed));
    let declutch = !!ctrl.neutral && !dtr.direct;                          // (out of gear: being winched out, Game.js)
    if (hand > 0) { brake = Math.max(brake, hand * (1 - rolling)); if (dtr.direct || hand < 0.5) throttle *= 1 - hand; else declutch = true; }
    // Pulled at speed it asks for the slide: the front axle's drive lets go of the rear's while it is held (as a rally
    // car's hydraulic handbrake opens its centre coupling; a part-time truck's transfer case can't, but locked to the
    // rear it would lock the fronts too and the truck would only slide on straight), and the stability and traction
    // control stand back while it is held and for a moment after, to carry the slide on the throttle
    const drifting = hand > 0.5 && rolling > 0.5;
    this.driftT = drifting ? 1.5 : Math.max(0, (this.driftT || 0) - dt);
    // (the fronts stay let go after it while the truck is still sliding: coupled again at once, the rolling fronts were
    // dragged down to the locked rears' speed, then held to the rears' through the slide, lost their grip and the
    // truck spun)
    const slide = Math.atan2(this.vel.dot(left), Math.max(1, Math.abs(speed)));
    this.frontFree = drifting || (!!this.frontFree && this.driftT > 0 && Math.abs(slide) > 0.17);
    // the maker's governor (spec.vmax, km/h): the engine cut back over the last few km/h before it, as its engine
    // computer does. The Power Wagon, the Defender, the G 63, the Bronco and the H1 are held to their makers' top
    // speeds by one, not by their drag: free of it they ran on to 200 km/h and more
    if (spec.vmax && dtr.gear > 0) throttle *= clamp((spec.vmax - speed * 3.6) / 4, 0, 1);
    this.pedalThrottle = throttle; this.pedalBrake = brake;
    // how far each axle's tyres are into their grip sideways (1: at the slip angle that grips best on this ground), for
    // the traction and stability control
    const side = this._side || (this._side = [0, 0]);
    for (let k = 0; k < 2; k++) {
      const ap = this.tyres[k].alphaPeak;
      let sa = 0, n = 0;
      for (let j = 2 * k; j < 2 * k + 2; j++) {
        const w = this.wheels[j];
        if (w.contact && w.surf) { sa += Math.abs(Math.atan2(w.vy, Math.abs(w.vx) + 0.5)) / (ap * w.surf.slip); n++; }
      }
      side[k] = n ? sa / n : 0;
    }
    // how far its weight has gone over to the wheels on one side (1: the other side's wheels are off the ground)
    let ltr = 0;
    for (let k = 0; k < 4; k += 2) {
      const nl = this.wheels[k].contact ? this.wheels[k].N : 0, nr = this.wheels[k + 1].contact ? this.wheels[k + 1].N : 0;
      if (nl + nr > 1) ltr = Math.max(ltr, Math.abs(nl - nr) / (nl + nr));
    }
    this.ltr = ltr;
    // traction control (a modern truck's): when every driven wheel spins well past the ground, the engine is throttled
    // back until they bite again (generous off the road: some wheel speed clears mud and snow from the tread). An
    // electric truck's motors answer in milliseconds and have far more torque than the ground takes: theirs cuts
    // deeper and faster. (Wheelspin only: a truck sliding round a bend is the stability control's, below)
    if (this.spec.tc && throttle > 0) {
      let slip = Infinity, give = 1;
      // (a road car's counts wheelspin alone, the way the wheels are driven: not a wheel slowed by the clutch biting)
      const way = dtr.gear < 0 ? -1 : 1;
      for (const w of this.wheels) {
        if (!w.contact || !(w.index >= 2 || dtr.fourWD)) continue;
        slip = Math.min(slip, this.spec.road ? Math.max(0, way * (w.spin ?? 0)) : Math.abs(w.spin ?? 0));
        give = Math.max(give, w.surf?.slip ?? 1);
      }
      // it holds the wheels near the slip that grips best (a tyre spun well past it has little left for steering), more
      // of it on loose ground, where the peak comes at far more slip, less while the tyres are also holding the truck
      // round a bend (spinning at its best grip forward, a tyre has none left to turn with); an electric truck's
      // motors, answering in milliseconds, hold it tighter. (Airborne, no driven wheel on the ground: an electric
      // truck holds its motors back, or they would be at the limiter when it lands)
      // A road car's launch control works the same way, close to its stiff tyres' peak: about a tenth of slip.
      const lat = Math.min(1, Math.max(side[1], dtr.fourWD ? side[0] : 0)), turning = Math.sqrt(Math.max(0.1, 1 - lat * lat));
      const ev = dtr.electric || this.spec.road;
      const allow = (dtr.electric ? 0.45 + 0.1 * Math.abs(speed) : this.spec.road ? 0.3 + 0.11 * Math.abs(speed) : 0.9 + 0.15 * Math.abs(speed)) * give * turning;
      if (ev) {
        // (the motors' controller holds the spin there: it takes power off at once as the wheels spin up past it, and
        // settles on what the ground takes, giving it back as they find grip, instead of pulsing)
        const e = slip === Infinity ? 1 : clamp((slip - allow) / allow, -1, 2);
        this.tcI = clamp((this.tcI ?? 1) - TC_KI * dt * Math.min(1, e), 0.06, 1);
        this.tcCut = clamp(this.tcI - TC_KP * Math.max(0, e), 0.06, 1);
      } else {
        const over = slip === Infinity ? -1 : slip - allow;
        this.tcCut = clamp((this.tcCut ?? 1) + (over > 0 ? -2.5 * dt * Math.min(1, over) : 1.2 * dt), 0.35, 1);
      }
      throttle *= this.tcCut;
    } else { this.tcCut = 1; this.tcI = 1; }

    const fa = this.axles[0];
    const maxLock = fa.spec.steer;
    // keys and thumbsticks get a steering assist that keeps full lock for slow work but limits the wheel angle at speed
    // to what the front tyres grip on this ground (and the slip angle they turn the truck with), and to well short of
    // the pull that would lift a tall truck's inside wheels; a real steering wheel gets the whole range
    const wb = fa.zc - this.axles[1].zc;
    let muF = 0, nF = 0;
    for (let k = 0; k < 2; k++) { const w = this.wheels[k]; if (w.contact && w.surf) { muF += gripOn(w.surf, this.tyres[0]); nF++; } }
    // (and as much more as its wings press it down at this speed, by the end they do least for: tyres pushed twice as hard onto the road don't quite
    // hold twice as much)
    const wings = this.wings(speed), ay = Math.min(AS_MU * (nF ? muF / nF : 0.7) * Math.pow(wings, 0.85), AS_TIP * this.tipG * wings) * GRAVITY;
    const turnIn = AS_SLIP * this.tyres[0].alphaPeak * (this.wheels[0].surf?.slip ?? 1);
    const lock = ctrl.analogSteer ? maxLock : Math.min(maxLock, Math.atan(ay * wb / Math.max(1, speed * speed)) + turnIn);
    let target = -ctrl.steer * lock;                                    // + = left
    // (the turn the driver asks for: the yaw rate these wheels would turn the truck at, for the stability control)
    this.yawAsk = speed * Math.tan(target) / (fa.zc - this.axles[1].zc);
    let rate = 2.6 * dt;
    // keys and thumbsticks: the turn eases in more gently the faster the truck goes (the whole lock in 0.2 s crawling,
    // half a second at speed: more and it answered the keys late at speed), and a yaw damper takes a little steering
    // off while the truck swings round faster than it has been (into a turn, or rocking on its springs), so it settles
    // into the turn instead of lurching and wobbling
    const yaw = this.angVel.dot(u);                                     // + = turning left
    this.yawLP = (this.yawLP ?? yaw) + (yaw - (this.yawLP ?? yaw)) * Math.min(1, dt / 0.45);
    if (!ctrl.analogSteer) {
      const fast = smoothstep(6, 16, Math.abs(speed)), faster = smoothstep(12, 26, Math.abs(speed));
      rate = Math.max(0.08, lock / (0.2 + 0.15 * fast + 0.15 * faster)) * dt;
      // (a steering wheel's position comes from the driver's hands, already smooth: it follows them three times as fast)
      if (ctrl.wheelAssist) rate *= 3;
      // (only a swing growing: never against the truck straightening up when the steering is let go)
      const ahead = yaw - this.yawLP;
      // (not with the handbrake pulled: the swing is what it asks for)
      if (ahead * yaw > 0 && !drifting) target -= fast * clamp(STEER_DAMP * (1 + 2 * faster) * ahead, -0.45 * lock, 0.45 * lock);
      // at speed, the wheels turn no further into a bend than the front tyres grip: past the slip angle that grips
      // best they only scrub and the nose ploughs on wide, so they are held there, and let back a little if the
      // front has gone well past it
      const at = this.steerAngle || 0;
      if (fast > 0 && side[0] > 0.95 && target * at > 0 && Math.abs(target) > Math.abs(at) && !drifting) {
        const hold = Math.max(0, Math.abs(at) - Math.max(0, side[0] - 1.1) * 0.05);
        target = Math.sign(at) * (Math.abs(target) + (hold - Math.abs(target)) * fast);
      }
      // and less far in once the truck's weight has gone well over onto its outside wheels (as a modern truck's roll
      // stability control would), the more so the nearer the inside ones are to lifting: the lean smoothed and the
      // lock given back slowly, so the truck settles into a fast bend instead of pulsing in and out of it
      this.ltrF = (this.ltrF ?? ltr) + (ltr - (this.ltrF ?? ltr)) * Math.min(1, dt / 0.15);
      const roll = this.ltrF > LTR_HOLD && Math.abs(speed * yaw) > 0.25 * GRAVITY ? clamp(1 - (this.ltrF - LTR_HOLD) * 3, 0.45, 1) : 1;
      this.rollGov = (this.rollGov ?? 1) + clamp(roll - (this.rollGov ?? 1), -5 * dt, 0.7 * dt);
      if (target * at >= 0) target *= 1 - fast * (1 - this.rollGov);
      // the tail sliding out (the rear tyres past the slip angle that grips best, the truck pointing well inside the
      // way it is going, and further each moment): the front wheels steer towards where the front axle is going, as a
      // driver catches a slide; let go again as it comes back, so it doesn't swing over the other way
      const fv = Math.max(2, Math.abs(this.vel.dot(fwd))), out = Math.sign(yaw) * -Math.atan2(this.vel.dot(left), fv);
      this.outRate = (this.outRate ?? 0) + ((out - (this.outLast ?? out)) / dt - (this.outRate ?? 0)) * Math.min(1, dt / 0.1);
      this.outLast = out;
      const k = drifting ? 0 : fast * smoothstep(0.9, 1.3, side[1]) * smoothstep(0.04, 0.12, out) * smoothstep(-0.15, 0.1, this.outRate);
      if (k > 0) {
        const cs = clamp(Math.atan2(this.vel.dot(left) + yaw * fa.zc, fv), -maxLock, maxLock);
        if (cs * yaw < 0) { target += (cs - target) * k; rate = Math.max(rate, 0.8 * dt); }
      }
      // fast (from 60 km/h on, wholly from 100) a key asks for a turn and not for an angle of the wheels: see holdLine
      const held = drifting || this.driftT > 0 || dtr.gear < 0 ? 0 : smoothstep(HOLD_FROM, HOLD_TO, speed);
      if (held > 0) {
        const line = this.holdLine(ctrl.steer, speed, yaw, ay, wb, dt);
        target += (clamp(line, -maxLock, maxLock) - target) * held;
        rate += (HOLD_RATE * dt - rate) * held;
        this.yawAsk += (this.turnAsk - this.yawAsk) * held;
      } else { this.askLP = ctrl.steer; this.rearLP = 0; this.betaWas = this.pathLP = undefined; }
    }
    this.steerAngle = (this.steerAngle || 0) + clamp(target - (this.steerAngle || 0), -rate, rate);
    // Ackermann: the inner wheel turns tighter
    const L = fa.zc - this.axles[1].zc;
    let dl = this.steerAngle, dr = this.steerAngle;
    if (Math.abs(this.steerAngle) > 1e-4) {
      const R = L / Math.tan(this.steerAngle);                         // + = turning left, centre to the left
      dl = Math.atan(L / (R - fa.half));
      dr = Math.atan(L / (R + fa.half));
    }
    const toe = this.damage.toe;
    this.wheels[0].steer = dl + this.kickAngle + toe; this.wheels[1].steer = dr + this.kickAngle + toe; this.wheels[2].steer = 0; this.wheels[3].steer = 0;
    // where each wheel's arms, or each beam axle's rods and links, have it as far up as it is (Suspension.js)
    for (let i = 0; i < 2; i++) {
      const ax = this.axles[i], L = this.wheels[i * 2], R = this.wheels[i * 2 + 1];
      if (ax.kin) {
        for (const w of [L, R]) { const k = ax.kin.at((w.side > 0 ? ax.zL : ax.zR) - ax.spec.sag); w.out = k.dx; w.lean = k.camber; w.scrub = k.s; w.steer += w.side * k.toe; }
      } else if (ax.geo) {
        beamPath(ax.geo, ax.zL - ax.spec.sag, ax.zR - ax.spec.sag, _beam);
        ax.bx = _beam.dx; ax.bs = _beam.s; ax.yaw = _beam.yaw;
        if (i > 0) { L.steer += _beam.yaw; R.steer += _beam.yaw; }   // (a front one's drag link swings with it)
      }
    }
    // stability (a modern truck's ESC, and the driving assists): under power, the power comes off as soon as either end
    // slides past what its tyres hold (the nose ploughing on wide, or the tail stepping out and swinging round), and
    // is given back as they grip again: floored round a bend, the truck holds the line its tyres can hold instead of
    // ploughing wide or spinning
    if ((this.spec.tc || !ctrl.analogSteer) && throttle > 0 && speed > 3) {
      // (the tail sooner: the rear tyres nearing the slip angle that grips best, the nose past it)
      let over = Math.max((side[0] - 1.15) / 0.4, (side[1] - 0.9) / 0.3, 0);
      // (the tail swinging round: turning much faster than the wheels point)
      if (Math.abs(this.steerAngle) > 0.02 || Math.abs(yaw) > 0.3) {
        const want = Math.abs(speed * Math.tan(this.steerAngle)) / L;
        if (Math.abs(yaw) > want * 1.35 + 0.15) over = Math.max(over, 1);
        // (or the brakes of the stability control at work, below)
        if (speed > 8) over = Math.max(over, (this.escOver || 0) * 6);
      }
      // (as much off as it is past: a little slide takes a little power off, smoothly, instead of all of it in pulses)
      const aim = clamp(1 - ESC_K * over, 0.15, 1), cut = this.escCut ?? 1;
      this.escCut = cut + (aim - cut) * Math.min(1, (aim < cut ? ESC_OFF : ESC_ON) * dt);
    } else this.escCut = Math.min(1, (this.escCut ?? 1) + 1.5 * dt);
    throttle *= this.escCut;

    // ---------------------------------------------------------------- tyres: contact, load, slip
    const qx = this.quat;
    for (const w of this.wheels) {
      const tyre = this.tyres[w.index >> 1];
      this.hubLocal(w, _p);
      this.toWorld(_p, w.hub);
      this.pointVel(w.hub, w.vHub);
      const zDot = w.side > 0 ? w.axle.vL : w.axle.vR;
      w.vHub.addScaled(u, zDot);
      // the wheel stands square to its beam axle, which tilts against the chassis as it articulates; or leans as its arms
      // have it
      const ax = w.axle, tilt = ax.ifs ? -w.side * Math.sin(w.lean) * ax.T : ax.zL - ax.zR, il = 1 / Math.sqrt(ax.T * ax.T + tilt * tilt);
      _w.set(u.x * ax.T - left.x * tilt, u.y * ax.T - left.y * tilt, u.z * ax.T - left.z * tilt).scale(il);
      w.upX = _w.x; w.upY = _w.y; w.upZ = _w.z;
      // heading of the wheel (steered), in the wheel's plane
      const sn = Math.sin(w.steer), cs = Math.cos(w.steer);
      _f.set(sn, 0, cs).applyQuat(qx).projectOnPlane(_w).normalize();
      w.headX = _f.x; w.headY = _f.y; w.headZ = _f.z;
      // (the water over the tyre's bottom: a lake's or a river's, or the rain in a hole in the track or along its ruts)
      const wl = Math.max(ground.water ? ground.water(w.hub.x, w.hub.z) : -Infinity, ground.holeWater ? ground.holeWater(w.hub.x, w.hub.z) : -Infinity,
        ground.rainWater ? ground.rainWater(w.hub.x, w.hub.z) : -Infinity);
      w.water = Math.max(0, wl - (w.hub.y - r));
      if (w.water > WET_AT * r) {
        w.brakeWet = Math.min(1, w.brakeWet + dt / 1.5);
        if (w.brakeT > AIR_C) w.brakeT -= (w.brakeT - AIR_C) * dt / 2;                        // (quenched, hissing)
      }
      else if (w.brakeWet > 0) {
        const heat = (this._bt ? this._bt[w.index] : 0) * Math.abs(w.omega) * dt;
        w.brakeWet *= Math.exp(-heat / WET_DRY - Math.abs(w.omega) * r * dt / WET_FLING);
        if (w.brakeWet < 1e-3) w.brakeWet = 0;
      }
      if (!this.contact(w, ground, _f, _w)) {
        w.N = 0; w.fx = 0; w.fy = 0; w.slip = 0; w.slipSpeed = 0; w.spin = 0; w.sink = 0; w.wall = 0;
        // (spun in the air, a tread flings its mud out as it would in the mud)
        w.clog = Math.max(0, w.clog - Math.max(0, Math.abs(w.omega) * r - (tyre.cleanSpeed ?? 4)) * CLOG_OUT * w.clog * dt);
        w.nSoil *= 1 - Math.min(1, dt / SOIL_TAU); w.penSoil *= 1 - Math.min(1, dt / SOIL_TAU); w.dwell = 0;
        // free tyre: the bristles relax as the tread leaves the ground
        w.dx *= 0.9; w.dy *= 0.9;
        w.torque = -0.6 * Math.tanh(w.omega);                          // bearing drag
        w.damp = 0;
        continue;
      }
      _n.set(w.nx, w.ny, w.nz);
      // contact frame: forward along the heading in the contact plane, lateral = n x f (left)
      _f.projectOnPlane(_n).normalize();
      _s.crossVectors(_n, _f);
      w.fX = _f.x; w.fY = _f.y; w.fZ = _f.z; w.sX = _s.x; w.sY = _s.y; w.sZ = _s.z;
      // velocity of the contact point (chassis + axle travel)
      _p.set(w.cx, w.cy, w.cz);
      this.pointVel(_p, _v).addScaled(u, zDot);
      // (and out and in with the arms, or across with the rod, as it rises)
      _v.addScaled(left, ax.ifs ? w.side * w.scrub * zDot : ax.bs * (ax.vL + ax.vR) / 2);
      // (loose ash on a steep slope runs downhill as it is stirred, and takes the tyre with it: world/World.js runAt)
      if (w.surf.sink > 0 && ground.runAt && ground.runAt(w.cx, w.cz, _run) > 0) { const k = 0.2 + 0.8 * Math.min(1, w.slipSpeed / 2.5 + Math.abs(w.vx) * 0.12); _v.x -= _run.x * k; _v.z -= _run.z * k; }
      const vx = _v.dot(_f), vy = _v.dot(_s);
      const vn = -_v.dot(_n);                                          // compression rate
      w.vx = vx; w.vy = vy;
      const flat = this.damage.flat[w.index], rw = flat ? r - this.flatDrop : r;
      let N = tyre.stiffness * (flat ? 0.35 : 1) * w.pen + tyre.damping * vn;
      // a front tyre slammed into a rock face (the contact normal tipped back against the heading) bends the tie rod;
      // soft ground gives way instead (a tyre ploughing into mud or sand meets its own rut's front wall)
      if (w.index < 2 && vn > 4.5 && !w.surf.sink && w.nx * w.headX + w.ny * w.headY + w.nz * w.headZ < -0.6) this.damage.steeringHit(w.side, vn);
      if (N < 0) N = 0;
      w.N = N;
      // rut walls (the contact rays see only the tyre's middle): a tyre rolling into a rut off its middle, by more than
      // its play, rides up the rut's wall and the wall pushes it back in, until it is over the top. So a truck in ruts
      // follows them, the rear wheels drop into the front's, and only a firm turn of the wheel climbs out: ruts pressed
      // since and a worn track's baked hard alike (world/World.js rutsAcross). The rut alone (how deep the ground is pressed or worn, not
      // the lie of the land: a tyre in its own hole on a bank is not pushed down the bank), read where the tyre is
      // rolling into it (its own, pressed as it goes on a grid as coarse as a tread is wide, tugged it this way and
      // that), and the more the faster it rolls (spinning on the spot it goes nowhere)
      w.wall = 0;
      if (ground.rutsAcross && N > 0) {
        if (Math.abs(vx) > 0.2) w.rutDir = vx > 0 ? 1 : -1;
        const ah = RUT_AHEAD * w.rutDir;
        ground.rutsAcross(w.cx + _f.x * ah, w.cz + _f.z * ah, _s.x, _s.z, RUT_N, RUT_STEP, _rut);
        let lo = Infinity, hi = -Infinity, sum = 0, mom = 0;
        for (let k = 0; k <= 2 * RUT_N; k++) { const d = _rut[k]; if (d < lo) lo = d; if (d > hi) hi = d; }
        // (the middle of its floor: the deepest third of it, so a rut half out of the window still reads where it is)
        const fl = hi - (hi - lo) * 0.3;
        for (let k = -RUT_N; k <= RUT_N; k++) { const e = _rut[k + RUT_N] - fl; if (e > 0) { sum += e; mom += e * k * RUT_STEP; } }
        if (hi - lo > 0.02) {
          const c = mom / sum, t = (Math.abs(c) - RUT_PLAY) / (RUT_TOP - RUT_PLAY);   // (c > 0: the rut's middle is to its left)
          if (t > 0 && t < 1) w.wall = Math.sign(c) * N * RUT_WALL * Math.min(1, (hi - lo) / RUT_DEEP) * Math.sin(Math.PI * t) * Math.min(1, Math.abs(vx) / RUT_ROLL);
        }
      }
      // a stone or a ledge beside the tyre, its sidewall pressed in: shoved away from it (edges)
      if (w.shoved !== 0) {
        const j = Math.sign(w.shoved);
        w.wall -= j * Math.min(this.mass * GRAVITY * SIDE_MOST, SIDE_K * Math.abs(w.shoved) + SIDE_C * Math.max(0, j * vy));
      }
      // bristle deflections (implicit relaxation, stable at any speed)
      const avx = Math.abs(vx);
      w.dx = (w.dx + (w.omega * rw - vx) * dt) / (1 + avx * dt / tyre.relaxX);
      w.dy = (w.dy + vy * dt) / (1 + avx * dt / tyre.relaxY);
      // keep the deflection within a few times the peak slip (the force is saturated there anyway); coming to rest no
      // more than the peak's own (a tyre slid to a stop doesn't spring the truck back a hand's width)
      const surf = w.surf, still = Math.max(avx, Math.abs(w.omega * rw)), room = still < 1 ? 1 + 5 * still : 6;
      const dxMax = tyre.kappaPeak * surf.slip * tyre.relaxX * room, dyMax = tyre.alphaPeak * surf.slip * tyre.relaxY * room;
      w.dx = clamp(w.dx, -dxMax, dxMax); w.dy = clamp(w.dy, -dyMax, dyMax);
      const kappa = w.dx / tyre.relaxX, tanA = w.dy / tyre.relaxY;
      w.kappa = kappa; w.tanA = tanA;
      tyreForce(_tmpTyre, N, kappa, tanA, surf, tyre);
      w.Fshape = _tmpTyre.fx; w.FyShape = _tmpTyre.fy; w.slip = _tmpTyre.s; w.mu = _tmpTyre.mu;
      // (a tyre leaning on the road is pulled the way it leans, once it rolls, and holds less leaning out of the turn: a wide
      // low one most, its tread lifting off along one edge)
      const lean = w.upX * w.sX + w.upY * w.sY + w.upZ * w.sZ;
      if (surf.sink === 0) {
        w.FyShape *= 1 - Math.min(0.3, Math.max(0, -Math.sign(w.FyShape) * lean) * (this.spec.road ? 0.9 : 0.4));
        w.FyShape += CAMBER_K * lean * N * Math.min(1, w.mu) * Math.min(1, avx / 3) * (1 - Math.min(1, w.slip));
      }
      if (flat) { w.Fshape *= 0.55; w.FyShape *= 0.55; w.mu *= 0.55; }
      // the film of water on a hard wet road lifting the tyre at speed (the wetter the road, the thicker)
      const film = surf.id === SURFACE.ROAD && avx > 8 ? ground.wet || 0 : 0;
      if (film > 0) {
        const g = 1 - film * (tyre.film ?? FILM) * smoothstep(FILM_FROM, FILM_TO, avx / (PLANE * Math.sqrt(this.psi)));
        w.Fshape *= g; w.FyShape *= g; w.mu *= g;
      }
      // the tread packing with sticky mud (clog): the more it is, the less it grips; spun fast it flings it out, and
      // on firm ground it scrubs out as it rolls
      const tread = Math.abs(w.omega * rw);
      if (surf.id === SURFACE.MUD) {
        w.clog += (tread * CLOG_IN * (1 - w.clog) - Math.max(0, tread - (tyre.cleanSpeed ?? 4)) * CLOG_OUT * w.clog) * dt;
        w.clog = clamp(w.clog, 0, 1);
        const g = 1 - (tyre.clogLoss ?? 0.16) * w.clog;
        w.Fshape *= g; w.FyShape *= g; w.mu *= g;
      } else if (w.clog > 0) w.clog = Math.max(0, w.clog - tread * CLOG_SCRUB * w.clog * dt);
      // low-speed damping of the bristle springs (stops a parked truck from rocking on its tyres)
      const adh = clamp(1 - _tmpTyre.s, 0, 1);
      const low = 1 - smoothstep(1.5, 5, avx);
      const mq = this.mass / 4;
      w.cxDamp = 2 * 0.55 * Math.sqrt(slipStiffness(N, surf, tyre) / tyre.relaxX * mq) * adh * low;
      w.cyDamp = 2 * 0.6 * Math.sqrt(corneringStiffness(N, surf, tyre) / tyre.relaxY * mq) * adh * low;
      // (it is the tread's own grip, and no more than the ground gives: past that, over soft ground whose grip comes on
      // slowly, it held a tyre that should have been spinning to twice what mud can)
      const sx = w.omega * rw - vx, most = w.mu * N, rx = most - Math.sign(sx) * w.Fshape, ry = most + Math.sign(vy) * w.FyShape;
      if (w.cxDamp * Math.abs(sx) > rx) w.cxDamp = Math.max(0, rx) / Math.abs(sx);
      if (w.cyDamp * Math.abs(vy) > ry) w.cyDamp = Math.max(0, ry) / Math.abs(vy);
      // rolling resistance (more in soft ground and in water; mud tyres and soft tyres roll harder on firm ground)
      const crr = surf.rr * (surf.sink > 0 ? tyre.rrMul || 1 : tyre.rrFirm || 1) + surf.drag * w.sink * (surf.id === SURFACE.MUD ? (1 + w.sink / 0.3) / tyre.footL : 1) + (surf.visc || 0) * avx + (w.water > 0.15 ? 0.04 : 0) + (flat ? 0.09 : 0)
        // (snow chains past the 50 km/h they are made for: slung out, hammering the ground)
        + (tyre.chains && avx > CHAIN_V ? 0.012 * (avx - CHAIN_V) : 0);
      w.rr = crr * N;
      w.torque = -rw * w.Fshape + rw * w.cxDamp * vx - crr * N * rw * Math.tanh(w.omega * 2) - 0.6 * Math.tanh(w.omega);
      w.damp = w.cxDamp * rw * rw;
    }

    // ---------------------------------------------------------------- drivetrain (wheel spin)
    const bt = this._bt || (this._bt = [0, 0, 0, 0]), abs = this._abs || (this._abs = [1, 1, 1, 1]);
    // ABS: a wheel braked past its tyre's peak slip has its pressure let off until it rolls again, so the tyre stays
    // near its best grip and keeps steering (a locked tyre slides straight on, wherever the wheels point). Loose
    // ground has no peak to hold (and a locked tyre ploughs a wedge that helps it stop): there it lets the wheel slip
    // further. Both wheels of an axle get the pressure the one nearer locking can take, so a hard stop runs straight.
    // Not the handbrake, which locks the rear wheels to turn on the spot
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      abs[i] = 1;
      if (brake > 0 && w.contact && Math.abs(w.vx) > 1) {
        const peak = w.surf.C > 1.0001 ? 1 : 1.8;
        let lock = -Math.sign(w.vx) * w.kappa / (tyre.kappaPeak * w.surf.slip);
        // (in a bend the rear tyres have the tail to hold as well: they are braked with what that leaves of their grip, as a
        // modern car's cornering brake control does. Braked as hard as on the straight they let the tail go)
        if (i >= 2 && this.spec.tc && speed > 8 && lock > 0) lock = Math.hypot(lock, side[1]);
        abs[i] = 1 - 0.9 * smoothstep(peak * 0.8, peak * 1.3, lock);
      }
    }
    for (let i = 0; i < 4; i++) {
      const ax = this.axles[i < 2 ? 0 : 1].spec, w = this.wheels[i];
      let b = brake * ax.brake * Math.min(abs[i & 2], abs[(i & 2) + 1]);
      // load-sensing proportioning valve: the rear brakes get no more pressure than the (lightly loaded) rear tyres
      // can use, so a hard stop doesn't lock the rear and spin the truck
      if (i >= 2) b = Math.min(b, Math.max(250, 1.15 * (w.mu || 0.8) * (w.N || 0) * r));
      bt[i] = b + hand * (ax.handbrake || 0);
    }
    // brake locking (the Thar's front diff; a modern truck's traction control on both axles): under power, a wheel
    // spinning away from the other on its axle is braked, so the open diff sends the torque to the wheel with grip.
    // What a turn asks of the two is left alone (the outer wheel rolls further: turning left, the right one), and the
    // brake rises with the spin, up to about what the tyre on the ground can push with
    this.bldOn = false;
    if (throttle > 0.15) {
      for (const [k, on] of [[0, this.spec.bld?.front && dtr.fourWD], [2, this.spec.bld?.rear]]) {
        if (!on) continue;
        // (+: the left wheel spinning away from the right, in the way the truck is driving)
        const wl = this.wheels[k], wr = this.wheels[k + 1];
        const dw = (dtr.gear < 0 ? -1 : 1) * (wl.omega - wr.omega + yaw * this.axles[k >> 1].T / r), a = Math.abs(dw);
        if (a > BLD_A) {
          const cap = Math.max(1400, 0.8 * Math.max((wl.mu || 0.8) * (wl.N || 0), (wr.mu || 0.8) * (wr.N || 0)) * r);
          bt[dw > 0 ? k : k + 1] += Math.min(cap, (a - BLD_A) * BLD_K); this.bldOn = true;
        }
      }
      // (and with an open centre diff, one axle spinning away from the other: both its wheels held, and the centre diff sends
      // the torque to the axle with grip. A G-class on snow spun its back wheels and never turned its front ones)
      if (dtr.drive === 'awd' && this.spec.tc && dtr.t.centreLock && !dtr.lockCentre) {
        const W = this.wheels, da = (dtr.gear < 0 ? -1 : 1) * (W[0].omega + W[1].omega - W[2].omega - W[3].omega) / 2, a = Math.abs(da), k = da > 0 ? 0 : 2;
        if (a > BLD_A) for (const w of [W[k], W[k + 1]]) { bt[w.index] += Math.min(Math.max(1400, 0.8 * (w.mu || 0.8) * (w.N || 0) * r), (a - BLD_A) * BLD_K); this.bldOn = true; }
      }
    }
    // the stability control's brakes: the truck swinging round faster than the driver asks (the tail stepping out),
    // the outer front wheel is braked, which turns it back; the further past, the harder, up to what that tyre grips
    // (not with the handbrake pulled: that turn is asked for)
    // (after a handbrake slide, for a moment, it lets the tail out and catches only a spin: the body over 40 degrees
    // to the way it is going and still swinging further round)
    const slideAngle = Math.atan2(this.vel.dot(left), Math.max(1, Math.abs(speed))), spin = Math.abs(slideAngle) > 0.45 && slideAngle * yaw < 0;
    if ((this.spec.tc || !ctrl.analogSteer) && speed > 8 && hand < 0.1) {
      // (no more is asked for than the tyres hold: on a steering wheel turned too far at speed, or as it comes back. And
      // the tail well out and still going counts as swinging round too fast, however far the wheel is turned)
      const ask = this.yawAsk || 0, most = Math.max(1.1 * ay / Math.abs(speed), ctrl.analogSteer ? 0 : Math.abs(this.yawAsk || 0)), out = this.driftT > 0 ? 0 : slideAngle * yaw < 0 ? Math.max(0, Math.abs(slideAngle) - ESC_OUT) * 2.5 : 0;
      const over = Math.max(out, Math.abs(yaw) - (yaw * ask >= 0 ? Math.min(Math.abs(ask) * 1.1, most) + 0.06 : 0.06));
      this.escOver = Math.max(0, over);
      if (over > 0) {
        const o = yaw > 0 ? 1 : 0, w = this.wheels[o];                  // (turning left: the right front)
        // (braking hard already, that wheel has no more to give: the inner front and the rears are let off, which turns it
        // back as well and gives the rear tyres their grip sideways again)
        const off = clamp(over * 5, 0, 0.85) * (this.driftT > 0 ? 0 : smoothstep(8, 15, speed));
        bt[1 - o] *= 1 - off; bt[2] *= 1 - off; bt[3] *= 1 - off;
        if (w.contact) bt[w.index] += Math.min(0.85 * (w.mu || 0.8) * (w.N || 0) * r, over * ESC_YAW * (1 + 0.04 * speed));
      }
    }
    // (wet and hot brakes, all their uses: the driver's foot, the handbrake, brake locking and the stability control)
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      if (w.brakeWet > 0) bt[i] *= 1 - (1 - WET_GRIP) * w.brakeWet;
      if (w.brakeT > this.brakes[i >> 1].pads.from) bt[i] *= this.brakeFade(i);
    }
    this._dtIn = this._dtIn || { throttle: 0, brakeTorque: bt };
    this._dtIn.throttle = throttle;
    this._dtIn.pedal = this.pedalThrottle;                             // (the shift schedule follows the driver's foot)
    this._dtIn.declutch = declutch;
    this._dtIn.freeFront = this.frontFree;
    // afloat (a truck built to float, spec.float: the Yangwang U8's emergency float mode): deep in the water and the
    // wheels carrying under a twelfth of its weight (a seventh to stay afloat). The drive is then the float mode's: each
    // wheel's motor turns it as a paddle (floatStep), not the drivetrain. Once the wheels bear on the bottom again the
    // drivetrain has them back, to climb out (paddling, a wheel pressed on the bottom is held to the ground's speed)
    if (spec.float) {
      let load = 0;
      for (const w of this.wheels) if (w.contact) load += w.N;
      this.afloat = this.waterDepth > spec.float.depth && load < (this.afloat ? 0.15 : 0.08) * this.mass * GRAVITY;
      if (this.afloat) { this._dtIn.throttle = 0; this._dtIn.declutch = true; bt.fill(0); }
    } else this.afloat = false;
    this._dtIn.holdGear = drifting;                                    // (not shifting down for the locked rear wheels)
    this._dtIn.ground = Math.abs(this.vel.dot(this.fwd)) / tyre.radius;
    const D = this.damage;
    // (cosmetic damage: water in the intake doesn't stop the engine, it chokes it: it coughs and makes a third; an
    // electric truck in over its sealing: its battery management cuts the power)
    // (high up, the engine has less to breathe: physics/Air.js; looked up again every few metres climbed)
    const high = ground.altitudeAt ? ground.altitudeAt(this.pos.x, this.pos.z, this.pos.y) : 0;
    if (Math.abs(high - this.altitude) > 4) { this.altitude = high; this.air = airAt(high).of; this.breath = breathShare(high, dtr.electric ? 'none' : dtr.e.turbo ? 'turbo' : 'own'); }
    dtr.powerMul = D.power * this.breath * (1 - 0.6 * (this.heat || 0)) * (this.intakeWet && (D.k.runs || dtr.electric) ? 0.35 : 1);
    dtr.seized = D.seized;
    dtr.broken = D.shafts;
    let h0 = 0, h1 = 0;
    for (const w of this.wheels) h0 += w.omega;
    dtr.step(dt, this._dtIn, this.wheels);
    for (const w of this.wheels) h1 += w.omega;
    this.brakeHeat(bt, dt);
    // the turning wheels' own spin: what the drive or the brakes take it up or down by, the body takes the other way.
    // On the ground the tyres' push outweighs it; in the air it is all there is, and a jump is levelled by it: the
    // throttle spins the wheels up and lifts the nose, the brakes stop them and drop it. And, as any spinning wheel
    // does, they lean the body as it swings round (their spin is about the axles, across the body)
    const Iw = tyre.inertia, dh = Iw * (h1 - h0) / dt, hs = Iw * h1;
    _a.crossVectors(this.angVel, left);
    T.x -= left.x * dh + _a.x * hs; T.y -= left.y * dh + _a.y * hs; T.z -= left.z * dh + _a.z * hs;
    if (this.afloat) this.paddles(ctrl, dt);
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      w.spinAgo = w.slipSpeed > 2 ? 0 : (w.spinAgo ?? 9) + dt;
      D.shaftTorque(i, dtr.wheelT[i], this.shaftStrength[i < 2 ? 0 : 1], w.spinAgo, dt);
    }

    // ---------------------------------------------------------------- tyre forces on chassis and axles
    for (const ax of this.axles) { ax.QL = 0; ax.QR = 0; ax.rollM = 0; }
    // torque twist: a propshaft's torque rolls its axle housing against the chassis, lifting the right-hand wheel
    // under power (the classic one-wheel peel with an open diff), and the engine's reaction rolls the body the other
    // way (left side up). Engine rotation clockwise seen from the front. (An electric truck has neither: its motors sit
    // across the truck, turning the half-shafts. Nor has an independent axle: its diff is bolted to the body, which takes
    // the propshaft's twist there and the engine's reaction together, and the two cancel)
    if (!dtr.electric) {
      const [axF, axR] = this.axles, tr = axR.ifs ? 0 : dtr.propRear, tf = axF.ifs ? 0 : dtr.propFront;
      axR.QL -= tr / axR.T; axR.QR += tr / axR.T;
      axF.QL -= tf / axF.T; axF.QR += tf / axF.T;
      T.x += fwd.x * (tr + tf); T.y += fwd.y * (tr + tf); T.z += fwd.z * (tr + tf);
    }
    for (const w of this.wheels) {
      w.angle += w.omega * dt;
      if (w.angle > 1e4 || w.angle < -1e4) w.angle %= Math.PI * 2;
      w.Flong = 0; w.Flat = 0;
      if (!w.contact || w.N <= 0) continue;
      const surf = w.surf;
      const rw = this.damage.flat[w.index] ? r - this.flatDrop : r;
      let fx = w.Fshape + w.cxDamp * (w.omega * rw - w.vx);
      let fy = w.FyShape - w.cyDamp * w.vy;
      // the total can't exceed what the friction circle allows
      const lim = w.mu * w.N * 1.02, mag = Math.hypot(fx, fy);
      if (mag > lim) { fx *= lim / mag; fy *= lim / mag; }
      w.fx = fx; w.fy = fy;
      const slipV = Math.hypot(w.omega * rw - w.vx, w.vy);
      w.slipSpeed = slipV;
      w.spin = w.omega * rw - w.vx;                                      // wheelspin alone (+ = turning faster than it rolls)
      // world force: normal + friction
      const fs = fy + w.wall;
      _a.set(w.nx * w.N + w.fX * fx + w.sX * fs, w.ny * w.N + w.fY * fx + w.sY * fs, w.nz * w.N + w.fZ * fx + w.sZ * fs);
      // along the wheel's heading (a ledge pushes back through the tilted normal) and across it (left), for the steering
      w.Flong = _a.x * w.headX + _a.y * w.headY + _a.z * w.headZ;
      w.Flat = _a.x * (w.upY * w.headZ - w.upZ * w.headY) + _a.y * (w.upZ * w.headX - w.upX * w.headZ) + _a.z * (w.upX * w.headY - w.upY * w.headX);
      this.damage.tyreLoad(w.index, w.N, w.Flat, w.vx, surf, tyre, this.psi, surf.id === 3, this.time);
      const along = _a.dot(u);
      const ax = w.axle;
      if (w.side > 0) ax.QL += along; else ax.QR += along;
      // across the up axis: lateral part at the hub (roll centre of a beam axle), the rest at the contact patch
      _b.copy(_a).addScaled(u, -along);
      const lat = _b.dot(left);
      _c.copy(left).scale(lat);                                       // lateral (chassis frame)
      _b.sub(_c);                                                     // longitudinal
      _p.set(w.cx, w.cy, w.cz);
      // the links: their share of the pull's pitching, up on the body at the hub and down on the axle
      const Fv = ax.anti * _b.dot(fwd);
      if (Fv !== 0) {
        if (w.side > 0) ax.QL -= Fv; else ax.QR -= Fv;
        _q.copy(u).scale(Fv);
        this.applyForce(_q, w.hub);
      }
      if (ax.ifs) {
        // independent: the lateral force reaches the body along the arms. As the wheel rises its footprint moves out
        // (w.scrub), so the push works on its rise too, by that leverage, and as much the other way on the body: it holds
        // the body up on the outer side and lets it down on the inner one as if it were taken at the roll centre, and,
        // the outer tyre pushing harder, lifts it a little (jacking)
        const J = -lat * w.side * w.scrub;
        if (w.side > 0) ax.QL -= J; else ax.QR -= J;
        this.applyForce(_c, _p);
        _q.copy(u).scale(J); this.applyForce(_q, w.hub);
      } else {
        // a beam: at the height of what holds it across the car (a rod's middle, a Watt's linkage, the leaves' eyes); the
        // rest of its moment rolls the axle (load moves to the outer tyre)
        const g = ax.geo, up = g ? (g.across?.kind === 'rod' ? g.rc - (ax.zL + ax.zR) / 4 + ax.spec.sag / 2 : g.rc) : 0;
        _q.copy(w.hub).addScaled(u, up); this.applyForce(_c, _q);
        _q.sub(_p);
        ax.rollM += lat * _q.dot(u);
        if (ax.bs !== 0) {
          // (the rod at a slant: part of the push goes up it)
          const J = -lat * ax.bs;
          ax.QL -= J / 2; ax.QR -= J / 2;
          _p.set(0, ax.yDroop + (ax.zL + ax.zR) / 2, ax.zc); this.toWorld(_p, _q);
          _p.copy(u).scale(J); this.applyForce(_p, _q);
          _p.set(w.cx, w.cy, w.cz);
        }
      }
      this.applyForce(_b, _p);

      // soft ground: press it down, dig while spinning. The footprint: the chord the tyre's deflection cuts, made
      // longer and wider by a soft carcass (aired down). The soil takes its set under the load and deflection averaged
      // over SOIL_TAU: a jolt doesn't punch a hole that the tyre then drops into and hits again. Firm earth (sink 0)
      // isn't pressed, but a tyre spinning on it digs (the loose layer on top: surf.loose); only while spinning, so
      // the ground is left alone the rest of the time
      const ks = Math.min(1, dt / SOIL_TAU);
      w.nSoil += (w.N - w.nSoil) * ks; w.penSoil += (w.pen - w.penSoil) * ks;
      const dig = surf.dig * (tyre.digMul ?? 1) * Math.max(0, slipV - 0.6) * dt;
      if (surf.sink > 0 && ground.deform) {
        const contactLen = Math.max(0.22, 2 * Math.sqrt(Math.max(0, 2 * r * Math.min(w.penSoil, r * 0.5)))) * tyre.footL;
        const pKPa = w.nSoil / (tyre.footW * contactLen) / 1000;
        // (a map's deep mud: softer than its kind, and the deeper it goes: world/World.js softness)
        const soft = ground.softness ? ground.softness(w.cx, w.cz) : 1;
        // (and the soil takes time to give: the longer the footprint presses a patch the deeper it goes. dwell: how long
        // it has pressed where it is, growing while it stands and renewed as it moves on a footprint's length, so at
        // speed the time the tread takes to roll over a point. Rolled over quickly, wet mud has no time to squeeze out
        // from under it and the tyre rides higher; stood on, it goes on settling, a bog's most: a truck stopped in one
        // sinks in. Surfaces.js rate, creep)
        w.dwell = (w.dwell + dt) * Math.exp(-Math.hypot(w.vHub.x, w.vHub.z) * dt / contactLen);
        const give = 1 - (surf.rate || 0) * Math.exp(-w.dwell / SOIL_GIVE)
          + (surf.creep || 0) * Math.min(1, Math.max(0, (soft - 0.5) / 1.7)) * Math.log1p(w.dwell / CREEP_T0);
        const zEq = Math.min(surf.maxSink * Math.sqrt(soft), Math.pow(pKPa * soft / surf.sink, 1 / surf.n) * give);
        // (and worked by the tyre rolling through, it goes softer: Surfaces.js knead; a spinning one digs the faster the
        // softer it is)
        const roll = Math.min(1, Math.abs(w.vHub.x * w.fX + w.vHub.z * w.fZ) * dt / contactLen);
        w.sink = ground.deform(w.cx, w.cz, w.fX, w.fZ, tyre.footW * 0.5, contactLen * 0.5, zEq, dig * Math.sqrt(soft) + (surf.knead || 0) * zEq * roll);
        // (soft mud gives way ahead of the tyre, which ploughs through it: only firm mud leaves it a wall to climb)
        const soup = surf.id === SURFACE.MUD ? Math.min(1, 0.92 + 0.3 * (soft - 1)) : 0;
        if (soup > 0 && w.sink > 0.05 && ground.shove) {
          const l = Math.hypot(w.headX, w.headZ) || 1, a = (w.cx - w.hub.x) * w.headX / l + (w.cz - w.hub.z) * w.headZ / l;
          ground.shove(w.hub.x, w.hub.z, w.headX / l, w.headZ / l, tyre.footW * 0.5, r, Math.min(r, w.sink + r - Math.sqrt(Math.max(0, r * r - a * a))), soup);
        }
      } else if (dig > 0 && ground.deform) {
        // (dug a tenth of a millimetre at a time: a step's own is too little for the ground to keep)
        w.dug += dig;
        if (w.dug > 1e-4) {
          const contactLen = Math.max(0.22, 2 * Math.sqrt(Math.max(0, 2 * r * Math.min(w.penSoil, r * 0.5)))) * tyre.footL;
          w.sink = ground.deform(w.cx, w.cz, w.fX, w.fZ, tyre.footW * 0.5, contactLen * 0.5, 0, w.dug);
          w.dug = 0;
        }
      } else { w.sink = 0; w.dug = 0; w.dwell = 0; }
    }
    this.axleContacts(ground, dt);
    this.feelStep(dt, speed);
    this.damage.update(dt, dtr, dtr.running ? dtr.throttle * Math.min(1, dtr.rpm / dtr.e.redline) : 0, u.y, this.waterDepth);

    // ---------------------------------------------------------------- springs, dampers, limits
    for (let ai = 0; ai < 2; ai++) {
      const ax = this.axles[ai], a = ax.spec;
      for (let side = 0; side < 2; side++) {
        const near = side === 0 ? ax.zL : ax.zR, far = side === 0 ? ax.zR : ax.zL;
        const vNear = side === 0 ? ax.vL : ax.vR, vFar = side === 0 ? ax.vR : ax.vL;
        const x = ax.ka * near + ax.kb * far, xv = ax.ka * vNear + ax.kb * vFar;
        // a broken main leaf carries about half, a blown damper damps a quarter
        const corner = ai * 2 + side, leaf = 1 - 0.5 * this.damage.springs[corner], damp = 1 - 0.75 * this.damage.shocks[corner];
        // (air squeezed small stiffens; a leaf pack's leaves rub on each other, whichever way it moves)
        const more = ax.grow ? ax.grow * (x - a.sag) * (x - a.sag) : 0;
        let Fs = Math.max(0, a.rate * leaf * (x + ax.pre) + more);
        if (ax.rub) Fs += Fs * ax.rub * Math.tanh(xv / 0.04);
        // (its damper stiff as the body heaves and leans, its valves blowing open as a wheel is thrown up a rock or a log)
        const vv = Math.abs(xv), eased = vv < DAMP_KNEE ? xv : Math.sign(xv) * (DAMP_KNEE + (vv - DAMP_KNEE) * (xv > 0 ? FAST_BUMP : FAST_REBOUND));
        Fs += (xv > 0 ? a.bump : a.rebound) * eased * damp;
        // generalized forces on the wheel travels, reaction on the chassis at the spring seat
        if (side === 0) { ax.QL -= ax.ka * Fs; ax.QR -= ax.kb * Fs; } else { ax.QR -= ax.ka * Fs; ax.QL -= ax.kb * Fs; }
        const sx = (side === 0 ? 1 : -1) * a.springTrack / 2;
        _p.set(sx, ax.mountY, ax.zc);
        this.toWorld(_p, _q);
        _a.copy(u).scale(Fs);
        this.applyForce(_a, _q);
        // limit strap (droop) and bump stop (compression), at the wheel
        const z = near, zv = vNear;
        let Fl = 0;
        if (z < 0) Fl = 3e5 * -z - 6000 * Math.min(0, zv);
        const bsStart = (a.bumpTravel ?? a.travel) - ax.stop;
        if (z > bsStart) { const e = z - bsStart; Fl = -(4e5 * e + 2.5e7 * e * e * e) - 9000 * Math.max(0, zv); }
        this.damage.suspension(corner, Fs + Math.max(0, -Fl));
        if (Fl !== 0) {
          if (side === 0) ax.QL += Fl; else ax.QR += Fl;
          _p.set(sx * 2 * ax.half / a.springTrack, ax.mountY, ax.zc);
          this.toWorld(_p, _q);
          _a.copy(u).scale(-Fl);
          this.applyForce(_a, _q);
          this.hullContact = Math.max(this.hullContact, Fl < 0 ? -Fl / 4e4 : 0);
          if (Fl < 0) this.touch.at(`s${corner}`, 'stop', 1, zv, -Fl, 0, _p, this.time);
        }
      }
      // geometric roll moment of the beam
      ax.QL += ax.rollM / ax.T; ax.QR -= ax.rollM / ax.T;
      // anti-roll bar (the front one unless disconnected for articulation): resists the axle rolling against the chassis
      if (ax.bar && !(ai === 0 && this.swayDisconnected)) {
        // (bars joined by oil lines from end to end, the Land Cruisers' KDSS, the Senna's and the U8's dampers in their
        // place: they hold the body level in a turn, and let go when one axle twists against the other)
        const twist = (ax.zL - ax.zR) / ax.T, o = this.axles[1 - ai];
        const Fb = ax.bar * (this.linked ? (twist + (o.zL - o.zR) / o.T) / 2 : twist) / ax.T;
        ax.QL -= Fb; ax.QR += Fb;
        _p.set(ax.half, ax.mountY, ax.zc); this.toWorld(_p, _q); _a.copy(u).scale(Fb); this.applyForce(_a, _q);
        _p.set(-ax.half, ax.mountY, ax.zc); this.toWorld(_p, _q); _a.copy(u).scale(-Fb); this.applyForce(_a, _q);
      }
    }

    // ---------------------------------------------------------------- hull, trees, others, winch, water, air
    this.belly = 0;
    this.hullContacts(ground, dt);
    this.plough(ground);
    // down on its belly in soup, a tyre hanging in the hole it dug: the soup runs in under it until it stirs it again
    if (this.belly > 0.02 && ground.fill) {
      for (const w of this.wheels) {
        if (w.contact || Math.abs(w.omega) < 3) continue;
        const surf = ground.surfaceAt(w.hub.x, w.hub.z);
        if (surf.id === SURFACE.MUD && (ground.softness ? ground.softness(w.hub.x, w.hub.z) : 1) > 1.3) ground.fill(w.hub.x, w.hub.z, 0.3, SEEP * dt);
      }
    }
    if (ground.treesNear) this.treeContacts(ground);
    if (ground.wallsNear) this.wallContacts(ground);
    if (this.others.length) this.otherContacts();
    if (this.hullContact > this.hullPeak) this.hullPeak = this.hullContact;   // (the frame's hardest, for the game)
    if (this.knock > this.knockPeak) this.knockPeak = this.knock;
    this.winchStep(dt, ground);
    // other players' winch lines hooked to this truck: pulled toward their fairlead. The rope's pull is worked out here,
    // from where this truck is now and the rope's length their winch reports (the tension their side works out comes
    // from where they saw this truck a moment ago: taking it would yank the truck on and let it run on past the slack)
    for (const pl of this.pulls) {
      this.toWorld(pl.local, _p);
      _d.subVectors(pl.target, _p);
      const dist = _d.length();
      pl.felt = 0;
      if (dist < 0.3) continue;
      _d.scale(1 / dist);
      let ten;
      if (pl.rope && pl.len > 0) {
        const r = pl.rope, stretch = dist - pl.len;
        this.pointVel(_p, _v);
        const stretchRate = -(_v.dot(_d) - (pl.targetVel ? pl.targetVel.x * _d.x + pl.targetVel.y * _d.y + pl.targetVel.z * _d.z : 0));
        ten = stretch > 0 ? clamp(r.stiffness * stretch + r.damping * stretchRate, 0, r.breakLoad) : 0;
      } else ten = Math.min(pl.tension || 0, 120000);
      pl.felt = ten;
      if (!(ten > 0)) continue;
      _a.copy(_d).scale(ten);
      this.applyForce(_a, _p);
    }
    this.waterStep(ground);
    this.heatStep(ground, dt);
    if (this.afloat) this.floatStep();
    this.intakeStep(ground, dt);
    const v2 = this.vel.lengthSq();
    if (v2 > 0.01) {
      const k = -0.5 * RHO_AIR * this.air * spec.drag.cd * spec.drag.area * Math.sqrt(v2);
      F.addScaled(this.vel, k);
      // downforce (a road car's wings, splitter and diffuser: spec.aero, the lift coefficient times the area at each
      // axle, m^2): the air along the body pressing each end onto the road with the square of the speed
      const va = spec.aero ? this.vel.dot(fwd) : 0;
      if (va > 1) {
        const q = 0.5 * RHO_AIR * this.air * va * va;
        for (let k2 = 0; k2 < 2; k2++) {
          _p.set(0, 0, this.axles[k2].zc); this.toWorld(_p, _q);
          _a.copy(u).scale(-q * spec.aero[k2]); this.applyForce(_a, _q);
        }
      }
    }

    // ---------------------------------------------------------------- integrate the chassis
    // translational mass: whole truck across the up axis, sprung mass along it
    const Fu = F.dot(u);
    const beta = this.unsprung / (this.mass * this.sprung);
    this.acc.copy(F).scale(1 / this.mass).addScaled(u, Fu * beta);
    // angular: body frame
    _w.copy(this.angVel).applyQuatInv(qx);
    _a.copy(T).applyQuatInv(qx);
    const I = this.I;
    // tau - w x (I w)
    const Iwx = I.x * _w.x, Iwy = I.y * _w.y, Iwz = I.z * _w.z;
    _a.x -= _w.y * Iwz - _w.z * Iwy; _a.y -= _w.z * Iwx - _w.x * Iwz; _a.z -= _w.x * Iwy - _w.y * Iwx;
    _a.x *= this.invI.x; _a.y *= this.invI.y; _a.z *= this.invI.z;
    this.angAcc.copy(_a).applyQuat(qx);
    this.vel.addScaled(this.acc, dt);
    this.angVel.addScaled(this.angAcc, dt);
    // a little angular damping (air, bushings)
    this.angVel.scale(1 - 0.02 * dt);
    const wl = this.angVel.length();
    if (wl > 25) this.angVel.scale(25 / wl);

    // ---------------------------------------------------------------- integrate the axles
    for (const ax of this.axles) {
      // mount accelerations along u at the two wheels (chassis acceleration, as a pseudo-force)
      let aL = 0, aR = 0;
      for (let side = 0; side < 2; side++) {
        _p.set((side === 0 ? 1 : -1) * ax.half, ax.yDroop + (side === 0 ? ax.zL : ax.zR), ax.zc).applyQuat(qx);
        // a + alpha x r + w x (w x r)
        _c.crossVectors(this.angAcc, _p);
        _d.crossVectors(this.angVel, _p); _q.crossVectors(this.angVel, _d);
        const am = (this.acc.x + _c.x + _q.x) * u.x + (this.acc.y + _c.y + _q.y) * u.y + (this.acc.z + _c.z + _q.z) * u.z;
        if (side === 0) aL = am; else aR = am;
      }
      const m = ax.spec.mass, M11 = ax.M11, M12 = ax.M12;
      // generalized gravity and pseudo-forces
      const gL = (m / 2) * gu - (M11 * aL + M12 * aR);
      const gR = (m / 2) * gu - (M12 * aL + M11 * aR);
      const QL = ax.QL + gL, QR = ax.QR + gR;
      const accL = ax.iM11 * QL + ax.iM12 * QR, accR = ax.iM12 * QL + ax.iM11 * QR;
      ax.vL += accL * dt; ax.vR += accR * dt;
      ax.zL += ax.vL * dt; ax.zR += ax.vR * dt;
      // hard safety limits
      const lo = -0.06, hi = (ax.spec.bumpTravel ?? ax.spec.travel) + 0.04;
      if (ax.zL < lo) { ax.zL = lo; if (ax.vL < 0) ax.vL = 0; } else if (ax.zL > hi) { ax.zL = hi; if (ax.vL > 0) ax.vL = 0; }
      if (ax.zR < lo) { ax.zR = lo; if (ax.vR < 0) ax.vR = 0; } else if (ax.zR > hi) { ax.zR = hi; if (ax.vR > 0) ax.vR = 0; }
    }

    this.pos.addScaled(this.vel, dt);
    this.quat.integrate(this.angVel, dt);
  }

  /** Apply a world force f at world point p (accumulates force and torque about the CG). */
  applyForce(f, p) {
    this.force.add(f);
    const rx = p.x - this.pos.x, ry = p.y - this.pos.y, rz = p.z - this.pos.z;
    this.torque.x += ry * f.z - rz * f.y;
    this.torque.y += rz * f.x - rx * f.z;
    this.torque.z += rx * f.y - ry * f.x;
  }

  /**
   * Lava under the wheels (world/Lava.js): heat, 0 to 1. Each wheel in it bakes; the tyres go first, one after another
   * (damage.goFlat, where damage counts), the engine loses its air to the heat, and at 1 the truck is burnt out: the
   * game brings it back to the track (core/Game.js). Out of it, it cools.
   */
  heatStep(ground, dt) {
    let n = 0; const near = ground.lavaAt ? ground.lavaAt(this.pos.x, this.pos.z) : 1e9; this.lavaNear = near;
    if (near < 6) for (const w of this.wheels) if (w.contact && ground.lavaAt(w.cx, w.cz) < 0.1) { n++; if (this.heat > 0.3 + 0.16 * w.index && this.damage.k?.runs === undefined) this.damage.goFlat(w.index, 'burnt off the rim'); }
    this.heat = clamp((this.heat || 0) + (n ? dt / HOT_UP * (0.4 + 0.15 * n) : -dt / HOT_DOWN), 0, 1);
  }

  /** Penalty contact at world point p with normal n (pointing out of the obstacle) and depth pen. */
  penalty(p, n, pen, k, c, mu, level = false, at = p) {
    this.pointVel(p, _v);
    const vn = _v.dot(n);
    this.lastClose = -vn;                                              // closing speed (for damage)
    this.lastSlide = 0;                                                // and how fast it slides along it (for the ear)
    let Fn = k * pen - c * vn;
    if (Fn <= 0) return 0;
    Fn = Math.min(Fn, k * 0.5);                                         // cap a deep overlap
    _a.copy(n).scale(Fn);
    // friction (regularised Coulomb); against an upright trunk only along the ground (it rubs past, it can't be climbed)
    _b.copy(_v).addScaled(n, -vn);
    if (level) _b.y = 0;
    const vt = this.lastSlide = _b.length();
    if (vt > 1e-4) {
      const Ft = Math.min(mu * Fn, 4000 * vt);
      _a.addScaled(_b, -Ft / vt);
    }
    this.applyForce(_a, at);
    return Fn;
  }

  /**
   * The body against the ground. Soft ground (mud, sand, snow) gives under it as under a tyre, by its pressure-sinkage
   * law on the floor's far bigger footprint: a truck sunk to its belly settles into the mud and rests on it, its weight
   * off the wheels, and one ploughing through pushes a trough with its nose, rather than standing on it as on a rock.
   */
  hullContacts(ground, dt) {
    const kh = 4.5e5, ch = 2.4e4, ks = Math.min(1, dt / SOIL_TAU);
    for (let k = 0; k < this.hullPoints.length; k++) {
      const hp = this.hullPoints[k];
      this.toWorld(hp, _p);
      const h = ground.height(_p.x, _p.z);
      if (_p.y >= h) { if (hp.nSoil) hp.nSoil *= 1 - ks; continue; }
      groundNormal(ground, _p.x, _p.z, _n);
      const pen = (h - _p.y) * _n.y;
      const surf = ground.surfaceAt(_p.x, _p.z);
      const give = surf.sink > 0 && ground.deform;
      const Fn = this.penalty(_p, _n, pen, give ? kh * 0.4 : kh, ch, surf.hull * this.hullFriction);
      if (give) {
        hp.nSoil = (hp.nSoil || 0) + (Fn - (hp.nSoil || 0)) * ks;
        const soft = ground.softness ? ground.softness(_p.x, _p.z) : 1;
        const zEq = Math.min(surf.maxSink * Math.sqrt(soft), Math.pow(hp.nSoil / BELLY_AREA / 1000 * soft / surf.sink, 1 / surf.n));
        ground.deform(_p.x, _p.z, this.fwd.x, this.fwd.z, 0.22, 0.3, zEq, 0);
        this.belly = Math.min(1, this.belly + Fn / 1.5e4);
      }
      this.hullContact = Math.max(this.hullContact, Fn / 2e4);
      if (Fn > 0) this.touch.at(k, surf.name, hp.y < this.bellyY ? 1 : 0, this.lastClose, Fn, this.lastSlide, hp, this.time);
      if (Fn > 0 && this.lastClose > this.knock) this.knock = this.lastClose;
      // soft ground (mud, sand, snow) gives under the body: it takes a far harder landing to dent or break anything
      const close = surf.maxSink > 0.15 ? this.lastClose * 0.4 : this.lastClose;
      if (close > 2) this.hitAt(hp, _n, close, k);
    }
  }

  /**
   * Ploughing: in mud so soft that a truck goes down past its belly (softness over 4, a map's bottomless bogs; the
   * firmer kind gives under the hull and carries it, hullContacts) its nose has to shove what stands ahead of it out of
   * the way, as a bulldozer's blade does: a wall of mud as wide as the truck and as high as it is buried, held back by
   * its weight and its strength (passive pressure on a wall in undrained clay: g d^2 / 2 + 2 su d a metre of width).
   * The front does most of it; the back follows in the trough.
   */
  plough(ground) {
    if (!ground.softness || !ground.deform) return;
    const v = Math.hypot(this.vel.x, this.vel.z);
    if (v < 1e-3) return;
    const b = this.boxes[0];
    for (let ai = 0; ai < 2; ai++) {
      const ax = this.axles[ai];
      let top = 0, k = 0, n = 0;
      for (let j = ai * 2; j < ai * 2 + 2; j++) {
        const w = this.wheels[j];
        if (w.surf?.id !== SURFACE.MUD || w.sink < 0.25) break;
        n++; k += clamp((ground.softness(w.hub.x, w.hub.z) - 4) / 2, 0, 1) / 2; top += (ground.height(w.cx, w.cz) + w.sink) / 2;
      }
      if (n < 2 || k <= 0) continue;      // (both its wheels in it: top is the mud's own level there)
      _p.set(0, b.c.y - b.h.y, ax.zc); this.toWorld(_p, _q);
      const deep = Math.min(top - _q.y, 2 * b.h.y);
      if (deep <= 0.02) continue;
      const R = k * (ai ? 0.25 : 0.75) * 2 * b.h.x * (0.5 * SLOP_G * deep * deep + 2 * SLOP_SU * deep);
      _a.set(-this.vel.x / v, 0, -this.vel.z / v).scale(R * v / (v + 0.05));
      _q.y += deep * 0.4;
      this.applyForce(_a, _q);
    }
  }

  /** Report a hit at hull point local (CG frame) pushed along world normal n to the damage model. */
  hitAt(local, n, close, key) {
    _hn.copy(n).applyQuatInv(this.quat);
    this.damage.hit(local, _hn, close, key, this.time);
  }

  /**
   * The diffs and spring plates against the ground. The force along the chassis' up axis goes into the beam's two
   * degrees of freedom (shared by where along the beam it acts) and reaches the chassis through the springs and bump
   * stops; the rest (the scrape, the shove of a ledge) goes to the chassis there.
   */
  axleContacts(ground, dt) {
    const u = this.up, k = 3e5, c = 6000, ks = Math.min(1, dt / SOIL_TAU);
    for (const ax of this.axles) {
      for (const pt of ax.under) {
        const fl = 0.5 + pt.x / ax.T, fr = 0.5 - pt.x / ax.T;
        const yA = ax.yDroop + ax.zL * fl + ax.zR * fr;
        _p.set(pt.x, yA - pt.drop, ax.zc + pt.dz);
        this.toWorld(_p, _q);
        const h = ground.height(_q.x, _q.z);
        if (_q.y >= h) { pt.nSoil = (pt.nSoil || 0) * (1 - ks); continue; }
        groundNormal(ground, _q.x, _q.z, _n);
        const pen = Math.min((h - _q.y) * _n.y, 0.15);
        this.pointVel(_q, _v).addScaled(u, ax.vL * fl + ax.vR * fr);
        const vn = _v.dot(_n);
        let Fn = k * pen - c * vn;
        if (Fn <= 0) { pt.nSoil = (pt.nSoil || 0) * (1 - ks); continue; }
        if (-vn > this.knock) this.knock = -vn;
        const surf = ground.surfaceAt(_q.x, _q.z);
        // soft ground gives way under them by its pressure-sinkage law, as under a tyre: on its small housing a diff
        // bears hard on the mud, and ploughs a groove through the hump between the ruts rather than riding up on it as
        // on a rock (the load it carries averaged over SOIL_TAU, as a tyre's)
        if (surf.sink > 0 && ground.deform) {
          pt.nSoil = (pt.nSoil || 0) + (Fn - (pt.nSoil || 0)) * ks;
          const soft = ground.softness ? ground.softness(_q.x, _q.z) : 1;
          const zEq = Math.min(surf.maxSink * Math.sqrt(soft), Math.pow(pt.nSoil / UNDER_AREA / 1000 * soft / surf.sink, 1 / surf.n));
          ground.deform(_q.x, _q.z, this.fwd.x, this.fwd.z, pt.w, 0.1, zEq, 0);
        }
        _a.copy(_n).scale(Fn);
        _b.copy(_v).addScaled(_n, -vn);
        const vt = _b.length();
        if (vt > 1e-4) {
          const mu = surf.hull * 1.1;
          _a.addScaled(_b, -Math.min(mu * Fn, 3000 * vt) / vt);
        }
        const along = _a.dot(u);
        ax.QL += along * fl; ax.QR += along * fr;
        _a.addScaled(u, -along);
        this.applyForce(_a, _q);
        this.hullContact = Math.max(this.hullContact, Fn / 2e4);
        this.touch.at(pt, surf.name, 2, -vn, Fn, vt, pt, this.time);
      }
    }
  }

  // ---------------------------------------------------------------- brake heat
  /** The share of its grip wheel i's brake has left as hot as it is (1: none lost). */
  brakeFade(i) {
    const p = this.brakes[i >> 1].pads;
    return 1 - (1 - p.floor) * smoothstep(p.from, p.to, this.wheels[i].brakeT);
  }

  /** How many times its own weight presses it onto the road at a speed, with its wings: at the end where they add least. */
  wings(speed) {
    const A = this.spec.aero; if (!A || speed < 10) return 1;
    const q = 0.5 * 1.2 * speed * speed, a = this.axles[0].zc, b = -this.axles[1].zc, W = this.mass * GRAVITY / (a + b);
    return 1 + Math.max(0, Math.min(q * A[0] / (W * b), q * A[1] / (W * a)));
  }

  /**
   * The front wheels' angle (+ = left) that gives the turn a key or a stick asks for, at speed. The key asks for a share of
   * the turn the tyres hold (ay, m/s^2), coming on over a moment, the longer the faster, and going as soon as it is let go.
   * The front tyres have then to push with what carries their end round and brings the car's turning to that turn (its
   * inertia against what the rear tyres push with now), and stand at the slip angle that gives it, off the way the front
   * axle is going, not off the way the car points: so a tail that steps out is caught by the same rule, a car turns in and
   * straightens without swinging past, and the fronts are never turned further than they grip. Set by its angle alone a car
   * at 200 km/h answered a key late and swung on for a second or two after it was let go, and each correction came late.
   */
  holdLine(steer, speed, yaw, ay, wb, dt) {
    const f = this.wheels[0], g = this.wheels[1], b1 = this.wheels[2], b2 = this.wheels[3], a = this.axles[0].zc, b = -this.axles[1].zc;
    // the ask, eased in and out (and as much less as the truck's lean allows it)
    const fast = smoothstep(HOLD_TO, 65, speed), was = this.askLP ?? 0, off = Math.abs(steer) < Math.abs(was) || steer * was < 0;
    this.askLP = was + clamp(steer - was, -dt / (off ? ASK_OUT : ASK_IN[0] + (ASK_IN[1] - ASK_IN[0]) * fast), dt / (off ? ASK_OUT : ASK_IN[0] + (ASK_IN[1] - ASK_IN[0]) * fast));
    let want = -this.askLP * (this.rollGov ?? 1) * ay * HOLD_MU / speed;
    const late = this.vel.dot(this.left);
    // the way it is going comes round later than its nose does: the tyres push sideways only once the car stands at an angle to it. So the nose leads by
    // as much as the bend still lacks, and as the key is let go it comes back by as much as there is too much of it (at 250 km/h a key was answered
    // in a second and a half without it, and the car went on turning for two after)
    const beta = Math.atan2(late, Math.max(5, speed)), path = yaw + clamp((beta - (this.betaWas ?? beta)) / dt, -2, 2); this.betaWas = beta;
    this.pathLP = (this.pathLP ?? path) + (path - (this.pathLP ?? path)) * Math.min(1, dt / 0.05);
    want += LEAD * smoothstep(1, 1.5, this.tipG) * (want - this.pathLP);
    // the rear tyres near what they hold: the turn is let off, the more the further past
    const tR = this.tyres[1], slipR = Math.atan2(late - yaw * b, speed) / (tR.alphaPeak * (b1.surf?.slip ?? 1));
    want -= Math.sign(-slipR) * Math.max(0, Math.abs(slipR) - 0.8) * TAIL_K;
    this.turnAsk = want;
    // what the rears push sideways with (as felt over the last 40 ms), and the fronts have to
    const push = (b1.contact ? b1.FyShape || 0 : 0) + (b2.contact ? b2.FyShape || 0 : 0);
    this.rearLP = (this.rearLP ?? push) + (push - (this.rearLP ?? push)) * Math.min(1, dt / 0.04);
    const need = (this.I.y * clamp((want - yaw) / TURN_T, -6, 6) + b * this.rearLP) / a;
    // the slip angle that gives it, on this ground at the load they carry
    const N = (f.contact ? f.N : 0) + (g.contact ? g.N : 0), surf = (f.contact ? f.surf : g.surf) || f.surf;
    const going = Math.atan2(late + yaw * a, Math.max(5, speed));
    if (N < 500 || !surf) return going;
    return going + slipFor(need / N, surf, this.tyres[0]);
  }

  /** The brakes' heat over dt: in, what they take from the turning wheels (bt, N m each); out, to the air and by glow. */
  brakeHeat(bt, dt) {
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i], b = this.brakes[i >> 1], T = w.brakeT;
      if (bt[i] <= 0 && T < AIR_C + 0.5) continue;
      const K = T + 273, A = AIR_C + 273, v = Math.abs(w.omega) * this.spec.tyre.radius;
      const out = b.area * ((10 + 2.6 * v) * (T - AIR_C) + 3.4e-8 * (K * K * K * K - A * A * A * A));
      w.brakeT = Math.max(AIR_C, T + (bt[i] * Math.abs(w.omega) - out) * dt / b.heat);
    }
  }

  // ---------------------------------------------------------------- tyre pressure
  /** Tyres at a pressure (psi): the spec's tyre (at its stock pressure) made softer or firmer. */
  setPressure(psi) {
    const s = this.spec.tyre;
    psi = clamp(psi, s.minPsi || 14, (s.psiStock || 30) + 5);
    this.psiAir = psi;
    if (psi === this.psi) return;
    this.psi = psi;
    const f = clamp(psi / (s.psiStock || 30), 0.2, 1.2), d = 1 - f;
    const t = this.tyre = { ...s };
    t.stiffness = s.stiffness * (0.32 + 0.68 * f);             // the air carries most of the load
    t.alphaPeak = s.alphaPeak * (1 + 0.45 * d);                // a soft sidewall: vague steering, slow to respond
    t.relaxY = s.relaxY * (1 + 0.5 * d);
    t.kappaPeak = s.kappaPeak * (1 + 0.25 * d);
    t.footW = s.width * (1 + 0.25 * d) * (s.flot || 1);                        // footprint: wider and longer
    t.footL = 1 + 0.6 * d;
    t.digMul = 1 / ((1 + 0.25 * d) * (1 + 0.6 * d)) ** 1.5;    // and so digs in the slower: less weight on each cm2 of soil sheared
    t.rrFirm = (s.rrMul || 1) * (1 + 0.9 * d);                 // flexing carcass: drags on firm ground
    const grip = s.grip || SURFACES.map(() => 1);
    t.grip = grip.map((g, id) => g * (id === SURFACE.ROCK ? 1 + 0.16 * d : SURFACES[id].C <= 1.0001 ? 1 + 0.1 * d : 1));
    // the front pair and the rear (a sports car's rears are wider: trucks.js tyreEnds; a truck's four are the same)
    this.tyres = s.ends ? s.ends.map((e) => ({ ...t, loadNominal: t.loadNominal * e.load, alphaPeak: t.alphaPeak * e.slip, mu: t.mu * e.grip })) : [t, t];
  }

  /** Let air out (any time, nearly stopped) or pump it in (onboard compressor, or the station's air line). */
  airStep(dt) {
    const s = this.spec.tyre;
    this.psiTarget = clamp(this.psiTarget, s.minPsi || 14, (s.psiStock || 30) + 5);
    const slow = Math.abs(this.vel.dot(this.fwd)) < 2.5;
    let p = this.psiAir;
    if (this.psiTarget < p) { if (slow) p = Math.max(this.psiTarget, p - 1.6 * dt); } else if (s.compressor || this.airSupply) p = Math.min(this.psiTarget, p + (this.airSupply ? 4 : 1) * dt);
    else this.psiTarget = p;                                   // no air to put back in
    this.psiAir = p;
    if (Math.abs(p - this.psi) >= 0.05 || p === this.psiTarget) this.setPressure(p);
  }

  // ---------------------------------------------------------------- air intake
  /**
   * The engine breathes through the intake (the air cleaner under the bonnet, or a snorkel up the pillar). Water
   * there stops it; a bow wave raises the water at the front when driving in too fast. It starts again once the
   * intake has been out of the water for a few seconds. (With cosmetic damage it only chokes: see the power above.)
   */
  intakeStep(ground, dt) {
    let wet = false;
    if (ground.water && this.waterDepth > 0.05) {
      this.toWorld(this.intake, _p);
      const level = ground.water(_p.x, _p.z);
      if (level > -1e8) {
        // the bow wave: water piles up against the front, the higher the deeper and faster the water is entered (a
        // walking-pace wave is low and steady; a puddle at speed is spray, not enough water to drown an engine)
        const sp = Math.max(0, this.vel.dot(this.fwd) - this.current.dot(this.fwd)), depth = Math.max(0, level - ground.height(_p.x, _p.z));
        wet = level + Math.min(0.45, depth * Math.min(2, 0.06 * sp * sp)) > _p.y;
      }
    }
    this.intakeWet = wet;
    const dtr = this.dt;
    if (wet && dtr.running && !this.damage.k.runs && !dtr.electric) { this.damage.hydrolock(dtr.rpm); dtr.stall(); this.flooded = true; this.floodClear = 0; }
    if (this.flooded) {
      if (wet) this.floodClear = 0;
      else if ((this.floodClear += dt) > 2.5) { this.flooded = false; dtr.start(); }
    }
  }

  /** Closest point on a box (CG frame) to a world point: returns penetration depth for a sphere of radius rad. */
  sphereVsBoxes(center, rad, outP, outN, upright = false) {
    // into the chassis frame
    _q.subVectors(center, this.pos).applyQuatInv(this.quat);
    let best = 0;
    for (const b of this.boxes) {
      const lx = _q.x - b.c.x, ly = _q.y - b.c.y, lz = _q.z - b.c.z;
      const cx = clamp(lx, -b.h.x, b.h.x), cy = clamp(ly, -b.h.y, b.h.y), cz = clamp(lz, -b.h.z, b.h.z);
      let dx = lx - cx, dy = ly - cy, dz = lz - cz;
      let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let pen, deep = false;
      if (d > 1e-6) { pen = rad - d; dx /= d; dy /= d; dz /= d; } else {
        deep = true;
        // centre inside the box: push out along the shallowest face
        // (a trunk, upright: out through a side or an end, never the top or the bottom)
        const ex = b.h.x - Math.abs(lx), ey = upright ? Infinity : b.h.y - Math.abs(ly), ez = b.h.z - Math.abs(lz);
        if (ex <= ey && ex <= ez) { dx = Math.sign(lx) || 1; dy = 0; dz = 0; pen = rad + ex; } else if (ey <= ez) { dx = 0; dy = Math.sign(ly) || 1; dz = 0; pen = rad + ey; } else { dx = 0; dy = 0; dz = Math.sign(lz) || 1; pen = rad + ez; }
      }
      if (pen > best) {
        best = pen;
        // contact point on the box surface and normal (from the box toward the sphere: the push on the sphere)
        outP.set(b.c.x + cx, b.c.y + cy, b.c.z + cz).applyQuat(this.quat).add(this.pos);
        outN.set(dx, dy, dz).applyQuat(this.quat);
        this.sphereDeep = deep;
      }
    }
    return best;
  }

  treeContacts(ground) {
    const trees = ground.treesNear(this.pos.x, this.pos.z, 6, this.trees);
    if (!this.treeNormals || this.treeNormals.size > 64) this.treeNormals = new Map();      // (each trunk's last push)
    if (!trees.length) return;
    const tyreR = this.spec.tyre.radius;
    // a trunk is stiff against the whole truck (as its crumple zones are): a heavy truck stops in about as short a
    // crush as a light one, rather than sinking a metre into the tree at speed (and being shoved out of it any which way)
    const kt = this.mass * 900, ct = this.mass * 24;
    for (const t of trees) {
      // the bending at its foot: each push times its height up the trunk (world/Breakables.js: does it give way)
      const top = t.top ?? Infinity, cap = t.cap ?? Infinity;
      let moment = 0;
      for (const hgt of [0.35, 0.9, 1.5, 2.1]) {
        if (hgt > top + 0.1 && hgt > 0.35) continue;                  // (a barrel, a crate: only as high as it stands)
        _c.set(t.x, t.y + Math.min(hgt, top), t.z);
        const pen = this.sphereVsBoxes(_c, t.r, _p, _n, true);
        if (pen > 0) {
          // normal points from the box to the trunk; the chassis is pushed the other way, level (the trunk stands
          // upright). Where the box meets it nearly flat-on (its top or bottom on the trunk), straight away from the
          // trunk instead: a near-vertical normal levelled would push hard in a direction that means nothing
          _n.scale(-1);
          _n.y = 0;
          if (Math.hypot(_n.x, _n.z) < 0.35) _n.set(_p.x - t.x, 0, _p.z - t.z);
          if (_n.lengthSq() < 1e-8) continue;
          _n.normalize();
          // a trunk right inside the body: out the way it came in (the nearest face flips as it goes deeper)
          const key = t.x * 7919 + t.z;
          if (this.sphereDeep && this.treeNormals.has(key)) _n.copy(this.treeNormals.get(key));
          else this.treeNormals.set(key, _n.clone());
          // (the damping comes in over the first few cm, so the first touch is not a jolt). It bears on the truck low,
          // toward the height of its middle: a trunk meets a truck at its bumpers, frame and sills (a cab narrows to
          // its roof), so a hit spins it round or stops it, and doesn't lever it over
          _at.copy(_p); _at.y = this.pos.y + (_p.y - this.pos.y) * 0.35;
          const Fn = this.penalty(_p, _n, pen, kt, ct * Math.min(1, pen / 0.03), 0.25, true, _at);
          moment += Fn * Math.min(hgt, top);
          this.impact = Math.max(this.impact, Fn / 3e4);
          _hl.copy(_p).sub(this.pos).applyQuatInv(this.quat);
          if (Fn > 0) this.touch.at(`t${t.i ?? key}`, t.tree === false && cap === Infinity ? 'stone' : t.tree === false ? 'post' : 'wood', 0, this.lastClose, Fn, this.lastSlide, _hl, this.time);
          if (this.lastClose > 2 && cap > 2e4) {
            this.hitAt(_hl, _n, this.lastClose, `t${Math.round(t.x * 10)},${Math.round(t.z * 10)},${hgt}`);
          }
        }
      }
      // tyres against the trunk
      for (const w of this.wheels) {
        const dx = w.hub.x - t.x, dz = w.hub.z - t.z, d = Math.hypot(dx, dz);
        const pen = t.r + tyreR * 0.9 - d;
        if (pen > 0 && w.hub.y > t.y - 0.5 && w.hub.y < t.y + Math.max(Math.min(top, 3), 0.3) + tyreR) {
          _n.set(dx / d, 0, dz / d);
          _p.copy(w.hub).addScaled(_n, -tyreR * 0.9);
          const Fn = this.penalty(_p, _n, pen, kt * 0.6, ct * 0.6 * Math.min(1, pen / 0.03), 0.3, true);
          moment += Fn * Math.max(0.1, Math.min(w.hub.y - t.y, top));
          if (w.index < 2 && cap > 2e4) this.damage.steeringHit(w.side, this.lastClose);
        }
      }
      // too much for it: it goes (and stops pushing back from the next step)
      if (moment > 0 && cap < Infinity && ground.strike) ground.strike(t.i, moment, this.vel.x, this.vel.z);
    }
  }

  /**
   * Crash barriers and walls (world/Highway.js): long flat things a car slides along. Each corner of the body at bumper height (and the middle of each
   * side) against the face it is on: pushed out square to it, stiffly, rubbed along it a little. (Rows of posts, as the
   * buildings' walls are, catch a car at every post.)
   */
  wallContacts(ground) {
    const p = this.pos, b = this.boxes[0], reach = b.h.z + b.h.x + 1.2, W = (this._walls ||= []); let n = 0;
    // (looked up a hundred times a second: at 300 km/h that is under a metre)
    if (!this._wallT || this.time - this._wallT > 0.01 || this.time < this._wallT) {
      this._wallT = this.time || 1e-9; ground.wallsNear(p.x, p.z, reach, (...a) => { W[n++] = a; }); W.length = n;
    }
    if (!W.length) return;
    const k = this.mass * 620, c = this.mass * 20;
    for (const [x0, z0, x1, z1, y0, y1, h, kind] of W) {
      const l = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / l, uz = (z1 - z0) / l, side = (p.x - x0) * uz - (p.z - z0) * ux > 0 ? 1 : -1, nx = uz * side, nz = -ux * side;
      for (const q of WALL_POINTS) {
        _hl.set(b.c.x + b.h.x * q[0], b.c.y - b.h.y * 0.35, b.c.z + b.h.z * q[1]); this.toWorld(_hl, _p);
        const s = (_p.x - x0) * ux + (_p.z - z0) * uz; if (s < 0 || s > l) continue;
        const pen = 0.12 - ((_p.x - x0) * nx + (_p.z - z0) * nz), foot = y0 + (y1 - y0) * s / l; if (pen <= 0 || pen > 1.6 || _p.y > foot + h + 0.25 || _p.y < foot - 1.2) continue;
        _n.set(nx, 0, nz); _at.copy(_p); _at.y = p.y + (_p.y - p.y) * 0.3;
        const Fn = this.penalty(_p, _n, pen, k, c * Math.min(1, pen / 0.03), 0.16, true, _at); if (!Fn) continue;
        this.impact = Math.max(this.impact, Fn / 3e4);
        this.touch.at(`w${Math.round(x0)}`, kind ? 'stone' : 'car', 0, this.lastClose, Fn, this.lastSlide, _hl, this.time);
        if (this.lastClose > 2) this.hitAt(_hl, _n, this.lastClose, `w${q[0]}${q[1]}`);
      }
    }
  }

  otherContacts() {
    for (const o of this.others) {
      if (!o.spheres) continue;
      const dx = o.pos.x - this.pos.x, dy = o.pos.y - this.pos.y, dz = o.pos.z - this.pos.z;
      if (dx * dx + dy * dy + dz * dz > 100) continue;
      for (const s of o.spheres) {
        _c.copy(s.c).applyQuat(o.quat).add(o.pos);
        const pen = this.sphereVsBoxes(_c, s.r, _p, _n);
        if (pen > 0) {
          _n.scale(-1);
          // relative velocity: the other truck moves too
          _v.copy(o.vel || _q.set(0, 0, 0));
          this.pointVel(_p, _w);
          const vn = _w.sub(_v).dot(_n);
          let Fn = 3e5 * pen - 1.5e4 * vn;
          if (Fn > 0) {
            Fn = Math.min(Fn, 1.5e5);
            _a.copy(_n).scale(Fn);
            this.applyForce(_a, _p);
            this.impact = Math.max(this.impact, Fn / 3e4);
            _hl.copy(_p).sub(this.pos).applyQuatInv(this.quat);
            this.touch.at(`o${o.id ?? ''}`, 'car', 0, -vn, Fn, Math.sqrt(Math.max(0, _w.lengthSq() - vn * vn)), _hl, this.time);
            if (-vn > 2) {
              this.hitAt(_hl, _n, -vn, `o${o.id ?? ''}${o.spheres.indexOf(s)}`);
            }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- winch
  /**
   * Hook the winch rope to a world anchor (a tree; or 'ground', the spare buried as one, holding hold N: game/Anchor.js)
   * or to another truck (target = { id, local point }).
   */
  attachWinch(kind, anchorWorld, target = null, anchorLocal = null, hold = Infinity) {
    const W = this.winch;
    this.toWorld(W.fairlead, _p);
    const d = _p.clone().sub(anchorWorld).length();
    if (d > W.maxLen) return false;
    W.attached = true; W.kind = kind; W.target = target;
    W.anchor.copy(anchorWorld);
    if (anchorLocal) W.anchorLocal.copy(anchorLocal);
    W.len = Math.max(1, d + 0.3);
    W.tension = 0; W.motor = 0;
    W.hold = hold; W.ploughed = 0; W.pulledOut = false;
    return true;
  }

  detachWinch() { const W = this.winch; W.attached = false; W.kind = null; W.target = null; W.tension = 0; W.motor = 0; W.rate = 0; }

  /** W.motor: +1 reel in, -1 pay out, 0 hold. W.anchor must be current (the caller moves it for a truck). */
  winchStep(dt, ground) {
    const W = this.winch, spec = this.spec.winch;
    this.winchForce.set(0, 0, 0);
    if (!W.attached) return;
    this.toWorld(W.fairlead, _p);
    _d.subVectors(W.anchor, _p);
    const dist = _d.length();
    if (dist > W.maxLen + 4) { this.detachWinch(); this.winch.ranOut = true; return; }
    _d.scale(1 / Math.max(dist, 1e-6));
    this.pointVel(_p, _v);
    const anchorVel = W.anchorVel || _w.set(0, 0, 0);
    const stretchRate = -(_v.dot(_d) - anchorVel.dot(_d));               // d(dist)/dt
    const stretch = dist - W.len;
    let ten = 0;
    if (stretch > 0) ten = Math.max(0, spec.stiffness * stretch + spec.damping * stretchRate);
    ten = Math.min(ten, spec.breakLoad);
    // a ground anchor pulled harder than its soil holds ploughs toward the truck, the disturbed soil holding it back at
    // SUSTAIN of what it held (game/Anchor.js): the line gives as it comes; out of its trench, it's out of the ground
    if (W.kind === 'ground' && ten > (W.ploughed > 0 ? SUSTAIN : 1) * W.hold) {
      const R = SUSTAIN * W.hold, give = Math.min(dist - 0.6, Math.max(0, (ten - R) / spec.stiffness));
      W.anchor.x -= _d.x * give; W.anchor.z -= _d.z * give;
      if (ground?.height) W.anchor.y = ground.height(W.anchor.x, W.anchor.z) + 0.05;
      W.ploughed += give;
      ten = R;
      if (W.ploughed > PLOUGH_OUT) { W.tension = 0; this.detachWinch(); this.winch.pulledOut = true; return; }
    }
    W.tension = ten;
    // the motor: line speed falls with load and stalls at its rated pull
    const len0 = W.len;
    if (W.motor > 0) {
      const speed = spec.lineSpeed * Math.max(0, 1 - ten / spec.stallPull);
      W.len = Math.max(0.6, W.len - speed * dt);
    } else if (W.motor < 0) {
      W.len = Math.min(W.maxLen, W.len + spec.lineSpeed * 1.6 * dt);
    }
    W.rate = (W.len - len0) / dt;
    // a slack line hangs: pull it in to the distance when nobody holds the motor, so it doesn't stay loose forever
    if (ten > 0) {
      _a.copy(_d).scale(ten);
      this.applyForce(_a, _p);
      this.winchForce.copy(_a);
    }
  }

  // ---------------------------------------------------------------- water
  waterStep(ground) {
    this.waterDepth = 0;
    const cur = this.current.set(0, 0, 0);
    if (!ground.water) return;
    const b = this.boxes[0];
    const wl = ground.water(this.pos.x, this.pos.z);
    if (!(wl > -1e8)) return;
    // (a river runs: the drag is the water going past, the truck's way through it less the current)
    if (ground.flow) ground.flow(this.pos.x, this.pos.z, cur);
    let any = false;
    const area = (b.h.x * 2 / 3) * (b.h.z * 2 / 3), up = this.up;
    // 3 x 3 columns over the main hull box (and the cab above it)
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      _p.set(b.c.x + i * b.h.x * 0.67, b.c.y - b.h.y, b.c.z + k * b.h.z * 0.67);
      this.toWorld(_p, _q);
      const level = ground.water(_q.x, _q.z);
      const depth = clamp(level - _q.y, 0, b.h.y * 2 + 0.6);
      if (depth <= 0) continue;
      any = true;
      const vol = area * depth * this.spec.buoyancy;
      _a.set(0, RHO_WATER * GRAVITY * vol, 0);
      // the lift acts in the middle of the column's part under water, up the truck's own column: so it turns with
      // the truck, and heeled over the low side's columns, deeper in, lift it back (the lift a column's foot alone
      // would give, with the foot swinging up to the high side, rolled a floating truck over)
      _q.addScaled(up, depth / 2);
      this.applyForce(_a, _q);
      // drag through the water, on the area the flow meets: across the front going ahead, along the side going
      // sideways, under the floor bobbing (each column a ninth of the hull's). Its coefficient: 0.9 for the nose
      // pushing through, 1.4 for the water running against the side of a body flooded to over its floor (WRL's flood
      // tests, TR2017/07, measured 1.2 to 2.0)
      this.pointVel(_q, _v).sub(cur);
      const sp = _v.length();
      if (sp > 1e-3) {
        const fa = Math.abs(_v.dot(this.fwd)) / sp, sa = Math.abs(_v.dot(this.right)) / sp, va = Math.abs(_v.dot(up)) / sp;
        const Af = depth * fa * b.h.x * 2 / 9, As = depth * sa * b.h.z * 2 / 9;
        _a.copy(_v).scale(-0.5 * RHO_WATER * (0.9 * (Af + va * area) + 1.4 * As) * sp);
        this.applyForce(_a, _q);
      }
      this.waterDepth = Math.max(this.waterDepth, depth);
    }
    if (any) this.angVel.scale(1 - 0.3 * PHYS_DT);
    if (cur.x || cur.z) this.wheelsInCurrent(cur);
  }

  /**
   * A river's current on the wheels in it: before the hull is in, all it has to push on. Each tyre's side, a disc as
   * deep as it stands in the water, meets the current running across it; its tread, as wide as the tyre, the current
   * running along it. The push, half rho Cd A v squared on a wheel standing in the current, falls away as the wheel
   * goes with the water (to nothing at the water's own speed, and holding it back past that): so a truck carried off
   * goes with the river, never faster. (A wheel's drag through still water is its rolling resistance in it, above.)
   */
  wheelsInCurrent(cur) {
    const r = this.spec.tyre.radius, tw = this.spec.tyre.width || 0.3, K = 0.5 * RHO_WATER * 1.0;
    for (const w of this.wheels) {
      const h = Math.min(w.water, 2 * r);
      if (!(h > 0.02)) continue;
      const hl = Math.hypot(w.headX, w.headZ) || 1, hx = w.headX / hl, hz = w.headZ / hl;
      // (the current along the wheel and across it, its right; and the wheel's own way each)
      const ca = cur.x * hx + cur.z * hz, cl = cur.x * hz - cur.z * hx;
      const va = w.vHub.x * hx + w.vHub.z * hz, vl = w.vHub.x * hz - w.vHub.z * hx;
      const disc = r * r * Math.acos(1 - h / r) - (r - h) * Math.sqrt(Math.max(0, 2 * r * h - h * h));
      const Fa = K * tw * h * (ca - va) * Math.abs(ca), Fl = K * disc * (cl - vl) * Math.abs(cl);
      _a.set(hx * Fa + hz * Fl, 0, hz * Fa - hx * Fl);
      _p.set(w.hub.x, w.hub.y - r + h / 2, w.hub.z);
      this.applyForce(_a, _p);
    }
  }

  /**
   * The float mode's drive: each wheel's own motor (the U8 has one at each) turns it at the speed asked of it, a
   * paddle in the water. Ahead and astern on the pedals (W / S); steering turns one side's wheels faster than the
   * other's, both sides against each other at a standstill (a tank turn). The motors are held to a tread speed of
   * spec.float.tread (m/s), as the real float mode holds them, and spin up at about a turn a second each second.
   */
  paddles(ctrl, dt) {
    const F = this.spec.float, ahead = (ctrl.throttle || 0) - (ctrl.brake || 0), turn = ctrl.steer || 0;
    for (const w of this.wheels) {
      // (+ steer: right: the left wheels, 0 and 2, forward faster)
      const u = F.tread * clamp(ahead + (w.side > 0 ? turn : -turn), -1, 1), r = this.spec.tyre.radius;
      w.omega += clamp(u / r - w.omega, -F.spin * dt, F.spin * dt);
    }
  }

  /** The paddles' push: each wheel's tread, turning in the water faster than it goes through it, drives the truck. */
  floatStep() {
    const F = this.spec.float, r = this.spec.tyre.radius, fwd = this.fwd;
    for (const w of this.wheels) {
      if (!(w.water > 0.1)) continue;
      // the water the tread meets: up to the whole wheel under; the push square with the tread's speed past it
      const under = Math.min(1, w.water / (2 * r)), u = w.omega * r - w.vHub.dot(fwd) + this.current.dot(fwd);
      _a.set(fwd.x, 0, fwd.z).scale(F.push * under * u * Math.abs(u));
      this.applyForce(_a, w.hub);
    }
  }

  // ---------------------------------------------------------------- state for the network / renderer
  /** Wheel travel (from full droop), spin angle and steer for each wheel. */
  /**
   * What reaches the driver. A beam front axle steers through a box: a tyre shoved back at its contact patch (by a
   * rock, a ledge, a rut, its brake) turns its wheel about the kingpin by the scrub radius, and the tie rod passes it
   * to the other; side forces act behind the kingpin (caster and pneumatic trail) and centre the wheel. The steady
   * part is the self-centring the driver holds; the sudden part kicks the steering wheel and, against the driver's
   * grip, turns the road wheels a little (bump steer). The ground's shake is how far each tyre's load jumps from its
   * running average; a surface's texture (gravel and rock buzz, a road hums) grows with speed and is soaked up by soft
   * tyres; tyres spinning in mud and snow judder; a hit several times the tyre's share of the weight is a bump.
   */
  feelStep(dt, speed) {
    const [wl, wr] = this.wheels, f = this.feel;
    const SCRUB = 0.07, TRAIL = 0.05;
    const Tk = SCRUB * (wr.Flong - wl.Flong) - TRAIL * (wl.Flat + wr.Flat);
    const a = 0.08 / (0.08 + dt);
    this._kHP = a * (this._kHP + Tk - this._kT);
    this._kT = Tk;
    this.kickAngle += (clamp(this._kHP / 6000, -0.012, 0.012) - this.kickAngle) * Math.min(1, dt / 0.02);
    const rim = (this._kHP / 17.5) * 0.25;
    f.kick += (rim - f.kick) * Math.min(1, dt / 0.015);
    // the ground through the tyres
    const share = (this.mass * GRAVITY) / 4, decay = Math.exp(-dt / 0.12);
    let rough = 0, tex = 0, judder = 0, bump = 0, n = 0;
    const soft = 0.55 + 0.45 * Math.min(1, this.psi / 30), pace = Math.pow(Math.min(1, Math.abs(speed) / 9), 0.8);
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      const N = w.contact ? w.N : 0;
      this._nLP[i] += (N - this._nLP[i]) * Math.min(1, dt / 0.25);
      rough = Math.max(rough, Math.abs(N - this._nLP[i]) / share);
      if (N > 2.8 * share) bump = Math.max(bump, (N / share - 2.8) / 4);
      if (!w.contact) continue;
      n++;
      tex += (TEXTURE[w.surf.id] ?? 0.2) * pace * soft;
      if (w.surf.sink > 0 && w.slipSpeed > 1) judder = Math.max(judder, Math.min(1, (w.slipSpeed - 1) / 4));
    }
    f.rough = Math.max(f.rough * decay, Math.min(1.5, rough));
    f.texture += ((n ? tex / n : 0) - f.texture) * Math.min(1, dt / 0.1);
    f.judder = Math.max(f.judder * decay, judder);
    f.bump = Math.max(f.bump * Math.exp(-dt / 0.2), Math.min(1, bump));
  }

  wheelState(i) {
    const w = this.wheels[i];
    const z = w.side > 0 ? w.axle.zL : w.axle.zR;
    return [z, w.angle, w.steer];
  }

  /** Is the truck resting upright on its wheels (for the recovery point)? */
  get settled() {
    let n = 0;
    for (const w of this.wheels) if (w.contact) n++;
    return n >= 3 && this.up.y > 0.8 && this.vel.length() < 25;
  }
}

/**
 * Advance a vehicle by frameDt with fixed substeps; returns the leftover time to carry into the next frame. (A frame is at most a tenth
 * of a second, main.js: 48 steps. With fewer, a slow computer's race clock ran on while its truck stood still.)
 */
export function simulate(vehicle, ctrl, ground, frameDt, carry = 0, maxSteps = 50) {
  let t = carry + frameDt, n = 0;
  while (t >= PHYS_DT && n < maxSteps) { vehicle.step(ctrl, ground); t -= PHYS_DT; n++; }
  if (n >= maxSteps) t = 0;
  return t;
}

export { lerp };
