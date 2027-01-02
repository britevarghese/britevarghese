// Pedestrians: sidewalk life walking loops around blocks, waiting at corners and dodging cars.
// Everyone is somebody of their own (player/People.js: p.who), from the moment they're about until they're gone. The
// ones nearest the camera (preset.people: 4-16) are realistic rigged characters (player/Human.js, dressed as that person
// and undressed when they walk away); the rest are low-poly figures in the same colours, rendered
// with a handful of InstancedMeshes (torso/head, legs, arms). Distance LOD: limbs only near the camera.
import { Prayer } from '../places/Prayer.js';
import { Play } from '../places/Play.js';
import { River } from '../places/River.js';
import { Leisure } from '../places/Leisure.js';
import { Near } from '../core/Near.js';
import { VIEW } from '../renderer/ViewCull.js';
import { BEHIND } from '../renderer/Behind.js';
import { Ragdoll } from './Ragdoll.js';
import { Umbrellas, holdUmbrella } from './Umbrella.js';
import { wayOnFoot } from './OnFootWay.js';
import { Manners } from './Manners.js';
import { Brain } from '../ai/Brain.js';
import { Walk, walkSpeed, runSpeed, crossSpeed } from '../ai/Walk.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp } from '../core/util.js';
import { CURB_H } from './CityLayout.js';
import { bus } from '../core/EventBus.js';
import { person } from '../player/People.js';
import { mixHex } from '../player/PeoplePaint.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b);   // (Math.hypot returned a fresh boxed number each call: garbage every frame)
// turned towards `a`, at a person's pace (at once if they had no way of facing before)
const turn = (p, a, dt) => { if (p.yawT === undefined || !(dt > 0)) return (p.yawT = a); let d = a - p.yawT; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const m = 5.5 * dt; p.off = Math.abs(d); return (p.yawT += Math.abs(d) < m ? d : Math.sign(d) * m); };
const put3 = (o, x, z, y) => { o[0] = x; o[1] = z; o[2] = y; return o; };

const _u0 = new THREE.Vector3(), _u1 = new THREE.Vector3(), _u2 = new THREE.Vector3(), _u3 = new THREE.Vector3();
const G = 9.81;
const _qa = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _ax = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _off = new THREE.Vector3();

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler(), _c = new THREE.Color();
const DRY = new Set(['vendor', 'tea', 'indoor', 'help', 'bath', 'wash', 'fish', 'work', 'guard', 'officer', 'medic', 'keeper']);   // (under a roof, or with both hands full)
const UMBS = [0x1a3a8a, 0xb01818, 0x2a6a3a, 0x7a2a6a, 0xd8b020];
const POOL = 10;   // idle characters kept for the next ones to come near

function clean(g) { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; }

const _sit = new THREE.Vector3();
export class Pedestrians {
  constructor(scene, layout, max) {
    this.layout = layout;
    this.scene = scene;
    this.max = max;
    this.people = 8;       // realistic characters near the camera (set from the quality preset)
    this.pool = new Map(); // skeleton -> idle Human instances, undressed
    this.humans = null;
    this.peds = [];
    this.R = rng(31337);
    // geometry: pivots at hips (legs) and shoulders (arms)
    const torso = mergeGeometries([
      clean(new THREE.CylinderGeometry(0.19, 0.16, 0.62, 8).translate(0, 1.22, 0)),
      clean(new THREE.CylinderGeometry(0.17, 0.19, 0.2, 8).translate(0, 0.93, 0)),
      // rounded shoulders so arms don't hang off a tube
      clean(new THREE.CapsuleGeometry(0.075, 0.34, 3, 8).rotateZ(Math.PI / 2).translate(0, 1.49, 0)),
    ]);
    // hair cap (upper back of the head); scaled to zero for bald pedestrians
    const hair = clean(new THREE.SphereGeometry(0.124, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(1, 1.12, 1.08).rotateX(-0.25).translate(0, 1.69, -0.008));
    const head = clean(new THREE.SphereGeometry(0.115, 10, 8).scale(1, 1.15, 1.05).translate(0, 1.68, 0));
    const neck = clean(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 6).translate(0, 1.56, 0));
    const leg = clean(new THREE.CylinderGeometry(0.075, 0.06, 0.86, 6).translate(0, -0.43, 0));
    const arm = clean(new THREE.CylinderGeometry(0.05, 0.045, 0.62, 6).translate(0, -0.31, 0));
    // hands and shoes follow the limb transforms (same pivots), in skin / shoe colours
    const hand = clean(new THREE.SphereGeometry(0.052, 7, 5).scale(0.8, 1.15, 0.7).translate(0, -0.66, 0));
    // a mundu, a saree, the skirt of a kurta: from the waist down
    const wrap = clean(new THREE.CylinderGeometry(0.17, 0.215, 1, 10, 1, true).translate(0, -0.5, 0));
    const shoe = clean(new THREE.BoxGeometry(0.1, 0.07, 0.24).translate(0, -0.85, 0.04));
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    this.near = new Near();   // (each placed anew every frame, from an origin near the camera)
    const mk = (geo) => { const m = this.near.add(new THREE.InstancedMesh(geo, mat, max)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.count = 0; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
    this.meshTorso = mk(torso); this.meshHead = mk(mergeGeometries([head, neck]));
    this.meshLegL = mk(leg); this.meshLegR = mk(leg); this.meshArmL = mk(arm); this.meshArmR = mk(arm);
    this.meshHair = mk(hair); this.meshWrap = mk(wrap); this.meshWrap.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
    this.meshHandL = mk(hand); this.meshHandR = mk(hand); this.meshShoeL = mk(shoe); this.meshShoeR = mk(shoe);
    this.limbMeshes = [this.meshLegL, this.meshLegR, this.meshArmL, this.meshArmR, this.meshHandL, this.meshHandR, this.meshShoeL, this.meshShoeR];
    this.umbs = new Umbrellas(this.near, scene, max);   // (for the monsoon; most are black in Kerala)
    this.rain = 0;
    this.manners = new Manners(this); this.walk = new Walk(this); Brain.load();
  }

  // somebody new (or `who`, somebody there already: a driver, a rider), as someone on foot
  _somebody(who = null, opts = {}) {
    const R = this.R, H = this.humans; const T = !this.life?.on ? null : !who ? this.life.stranger(opts) : !who.mine && !who.cast ? this.life.adopt(who) : who.mine ? this.life.errand(who.mine) : null; if (T && !who) who = this.life.look(T.p);   // (nobody without a home to go to)
    who = who ? (H?.census.add(who), who) : H ? H.someone(opts) : person(Math.floor(R() * 1e9), opts);
    const hex = (t) => (t[0] << 16) | (t[1] << 8) | t[2], k = who.low.kind;
    return {
      ...(T ? { trip: T } : {}), who, shirt: who.top.c, pants: who.low.c, skin: hex(who.tone), hair: who.hair === 'bald' ? -1 : mixHex(who.hairCol, 0xbdbbb8, who.grey * 0.92), shoes: who.shoes,
      // (how far down the cloth round the legs comes)
      wrap: k === 'saree' ? 0.86 : k === 'mundu' || k === 'lungi' ? (who.low.fold ? 0.44 : 0.84) : /^girl/.test(who.rig) && !who.bare ? 0.46 : 0, wrapC: k === 'leggings' ? who.top.c : who.low.c,
      build: 1 + who.girth * 0.12 + who.belly * 0.08, scale: who.height / 1.78, brave: who.brave,
      umb: R() < 0.7 ? (R() < 0.7 ? 0x141414 : UMBS[Math.floor(R() * 5)]) : 0, wait: 0, dodge: 0, dx: 0, dz: 0, x: 0, z: 0, yaw: 0, phase: R() * 6,
    };
  }
  _spawn(focus, who = null) {
    const R = this.R;
    // streamed worlds (Kerala) hand out stretches of road edge instead of city blocks
    if (this.layout.pedSegment) {
      const g = this.layout.pedSegment(focus, R);
      if (!g) return;
      const L = hyp(g.bx - g.ax, g.bz - g.az);
      if (L < 6 || (L < 14 && !g.here && this.layout.pedOnward && !this.layout.pedOnward(g, true) && !this.layout.pedOnward(g, false))) return;   // (a scrap of a walk with no way on: they paced up and down it)
      const t = R() * L * 2;
      // (nobody appears out of nothing on an empty pavement ahead of you: behind you, or well up the road)
      if (!who && !(this._freshT > 0) && this._fx !== undefined) {
        const u = t < L ? t / L : 2 - t / L, dx = g.ax + (g.bx - g.ax) * u - focus.x, dz = g.az + (g.bz - g.az) * u - focus.z, d = hyp(dx, dz);
        if (d < 95 && dx * this._fx + dz * this._fz > d * 0.55) return;
      }
      // (in Kerala everybody lives somewhere: whoever's way it is, just now. Nobody's, and nobody comes: life/Life.js)
      const alive = !who && this.life?.on, u0 = t < L ? t / L : 2 - t / L, came = alive ? this.life.walker(g.ax + (g.bx - g.ax) * u0, g.az + (g.bz - g.az) * u0, R, g.lane) : null; if (alive && !came) return;
      const q = this._somebody(came ? came.who : who), a = q.who.age, lane = this._lane(g, L);
      // (most of them on their way towards where you are: they come by, and the streets round you aren't left to those who stand about)
      const mx = (g.ax + g.bx) / 2 - focus.x, mz = (g.az + g.bz) / 2 - focus.z, to = (g.bx - g.ax) * mx + (g.bz - g.az) * mz < 0 ? 1 : -1, dir = (R() < 0.78 ? to : -to) * (t < L ? 1 : -1);
      const p = { seg: g, segL: L, per: L * 2, t, dir, speed: walkSpeed(q.who), lane, ...q }; this.peds.push(p);
      if (who) return;
      if (came) { p.dir = ((g.bx - g.ax) * (came.trip.to.x - (g.ax + g.bx) / 2) + (g.bz - g.az) * (came.trip.to.z - (g.az + g.bz) / 2) >= 0 ? 1 : -1) * (t < L ? 1 : -1); this.life.arrived(p, came.trip); this._with(p, came); return; }
      // (late for something: at a trot, some of the younger ones. Two who are out together, side by side)
      if (R() < (a < 45 ? 0.07 : a < 63 ? 0.03 : 0)) p.hurryK = 0.35 + R() * 0.6;
      else if (R() < 0.24 && this.peds.length < this.max) {
        const m = this._somebody(null, { age: Math.round(clamp(R() < 0.7 ? a + (R() - 0.5) * 12 : a < 45 ? a + 26 + R() * 8 : a - 26 - R() * 8, 18, 84)) });
        const q2 = { seg: g, segL: L, per: L * 2, t, dir, speed: 0, lane: lane + 0.68, ...m }; q2.mate = p; p.mate = q2; p.speed = q2.speed = Math.min(p.speed, walkSpeed(q2.who)); this.peds.push(q2);
      }
      return;
    }
    // pick a random dense-ish block near the focus and a point on its sidewalk ring
    const blocks = this.layout.blocks.filter((b) => b.special !== 'river' && b.special !== 'hill' && hyp(b.cx - focus.x, b.cz - focus.z) < 220 && hyp(b.cx - focus.x, b.cz - focus.z) > 40);
    if (!blocks.length) return;
    const b = blocks[Math.floor(R() * blocks.length)];
    const inset = 2.2;
    const x0 = b.x0 + inset, x1 = b.x1 - inset, z0 = b.z0 + inset, z1 = b.z1 - inset;
    const per = 2 * (x1 - x0) + 2 * (z1 - z0);
    const weight = { downtown: 1, commercial: 1, suburban: 0.4, industrial: 0.25, warehouse: 0.15 }[b.district] ?? 0.3;
    if (R() > weight) return;
    const q = this._somebody(who);
    this.peds.push({ b, x0, x1, z0, z1, per, t: R() * per, dir: R() < 0.5 ? 1 : -1, speed: walkSpeed(q.who), ...q });
  }

  // whoever's with them, by their side: a child by the hand on the way to school
  _with(p, came) {
    if (!came.mate) return; const m = this._somebody(came.mate), q = { seg: p.seg, segL: p.segL, per: p.per, t: p.t, dir: p.dir, speed: 0, lane: (p.lane || 0) + (came.mate.child ? 0.5 : 0.68), ...m }; q.x = p.x; q.z = p.z; q.mate = p; p.mate = q; p.speed = q.speed = came.mate.child ? Math.min(p.speed, 0.95 + came.mate.child * 0.03) : Math.min(p.speed, walkSpeed(q.who)); if (came.mate.child) p.umb = q.umb = 0; this.peds.push(q); this.life.arrived(q, came.mateTrip);
  }
  // A child by the hand of whoever it's with: at their side away from the road, step for step. Its own speed, or null: it isn't
  // (each walking by itself, a boy of six was thirty metres behind his mother by the corner)
  _led(p, dt) {
    // (lost whoever had them, and not running: they wait there, and are home by the time nobody's looking)
    const m = p.mate; if (p.handS !== undefined && !m && !p.flee && !p.stand) { p.board = p.walkTo = p.crossing = p.kerb = null; p.stand = { x: p.x, z: p.z, yaw: p.yaw, talk: false, kind: 'waits' }; p.ox = p.oz = 0; }
    if (p.stand?.kind === 'waits' && p.who.child && p.d > 14) p.goT = true;
    if (!p.who.child || !m || m.who.child || m.down || m.flee || m.fight || p.down || p.flee || m.x === 0 || p.stand) return null;
    // which side: away from the road; over it, the side the traffic doesn't come from first, or as they were
    const X = m.seg?.cross, sx = Math.cos(m.yaw), sz = -Math.sin(m.yaw); let s = p.handS ?? 1; if (X && !m.crossing && !m.board) s = sx * X.nx + sz * X.nz > 0 ? -1 : 1; p.handS = s; p.handK = (p.handK ?? s) + (s - (p.handK ?? s)) * Math.min(1, dt * 2.5);
    const x = m.x + sx * 0.5 * p.handK - Math.sin(m.yaw) * 0.06, z = m.z + sz * 0.5 * p.handK - Math.cos(m.yaw) * 0.06, dx = x - p.x, dz = z - p.z, l = hyp(dx, dz), v = p.x === 0 ? 1e9 : Math.min(l / Math.max(dt, 1e-3), 1.2 + l * 3.5), k = l > 1e-4 ? Math.min(1, v * dt / l) : 0;
    p.x += dx * k; p.z += dz * k; p.kerb = p.crossing = p.board = p.walkTo = null; p.dodge = 0; p.wait = 0; p.hold = m.hold; if (m.seg) { p.seg = m.seg; p.segL = m.segL; p.per = m.per; p.t = m.t; p.dir = m.dir; const P = this._pos(p); p.ox = p.x - P[0]; p.oz = p.z - P[1]; }
    const sp = dt > 0 ? Math.min(3, l * k / dt) : 0; p.ledV = (p.ledV ?? sp) + (sp - (p.ledV ?? sp)) * Math.min(1, dt * 6); p.yaw = turn(p, l > 0.7 ? Math.atan2(dx, dz) : m.yaw, dt); return p.ledV;
  }
  // out of a door (door: { x, z, yaw }) and on to the road it's by. false: no way there
  fromDoor(came, door, life) {
    let best = null, W = null; for (const q of this.layout.pedNear?.(door.x, door.z, 45, 3) || []) { W = life.path(door, q.x, q.z); if (W) { best = q; break; } }
    if (!W) { const w = life.ways.of(door); if (w) { W = w.path.map((o) => ({ ...o })); best = { g: w.seg }; } }   // (round the houses)
    if (!W) return false; const p = { t: 0, per: 1, dir: 1, speed: 0, ...this._somebody(came.who) }; p.speed = walkSpeed(p.who); p.x = door.x; p.z = door.z; p.yaw = door.yaw; p.board = { path: W, seg: best.g }; this.peds.push(p); life.arrived(p, came.trip);
    if (came.mate) { this._with(p, came); const q = p.mate; q.seg = null; q.x = door.x + Math.cos(door.yaw) * 0.5; q.z = door.z - Math.sin(door.yaw) * 0.5; q.yaw = door.yaw; q.board = { path: W.map((o) => ({ x: o.x + 0.4, z: o.z + 0.1 })), seg: best.g }; } return true;
  }
  // back to the walk they came by: on foot, if it's more than a step away
  _home(p, g) {
    const dx = g.bx - g.ax, dz = g.bz - g.az, L = hyp(dx, dz) || 1, u = Math.max(0.02, Math.min(L - 0.02, ((p.x - g.ax) * dx + (p.z - g.az) * dz) / L)), x = g.ax + dx * u / L, z = g.az + dz * u / L; p.ox = p.oz = 0;
    if (hyp(x - p.x, z - p.z) < 0.8) this._join(p, g); else { p.seg = null; p.board = { path: [{ x, z }], seg: g }; }
  }
  // on to a walk along the road, the way their own way goes
  _join(p, g) {
    const dx = g.bx - g.ax, dz = g.bz - g.az, L = hyp(dx, dz) || 1, u = Math.max(0.02, Math.min(L - 0.02, ((p.x - g.ax) * dx + (p.z - g.az) * dz) / L)), to = p.trip?.to, f = !to || dx * (to.x - p.x) + dz * (to.z - p.z) >= 0; p.seg = g; p.segL = L; p.per = 2 * L; p.lane ??= p.mate?.lane !== undefined ? 0 : 0; p.dir = 1; p.t = f ? u : 2 * L - u; p.was = undefined; const P = this._pos(p); p.ox = p.x - P[0]; p.oz = p.z - P[1];
  }

  // onto another stretch where they are, and on the way they were going
  _onto(p, o) {
    const g = p.seg, L = p.segL, t = ((p.t % p.per) + p.per) % p.per, k = (t < L) === (p.dir > 0) ? 1 : -1, dx = o.bx - o.ax, dz = o.bz - o.az, n = hyp(dx, dz) || 1;
    const f = ((g.bx - g.ax) * dx + (g.bz - g.az) * dz) * k >= 0, u = Math.max(0.02, Math.min(n - 0.02, ((p.x - o.ax) * dx + (p.z - o.az) * dz) / n));
    p.seg = o; p.segL = n; p.per = 2 * n; p.dir = 1; p.t = f ? u : 2 * n - u; p.endT = false; p.was = undefined;
    const P = this._pos(p); p.ox = p.x - P[0]; p.oz = p.z - P[1];
  }
  // the way over: from where they are to their own line on the far side (from the line along the edge it's X.len; one who
  // walks a step or two back from the road stopped that much short of the far edge, twice over: in the road)
  _way(p, X) {
    const g = p.seg; if (!g) return null;   // (only just out of their gate: no line along the road yet)
    const out = -((p.x - g.ax) * X.nx + (p.z - g.az) * X.nz);
    return { x: p.x, z: p.z, nx: X.nx, nz: X.nz, len: X.len + Math.max(-0.5, Math.min(3, out)) + Math.min(p.lane || 0, g.wide ?? 9), t: 0 };
  }
  // over the road from here: to the edge of it, with their friend (false: nowhere to walk on the far side)
  _overRoad(p, now) {
    const g = p.seg, X = g?.cross; if (!X || (p.overT || 0) > this.manners.t) return false;
    if (this.learn && this.R() < this.learn.danger(p.x, p.z) * 0.8) { p.overT = this.manners.t + 14; return false; }   // (not here, where somebody was hit: further on)
    // (only to a walk on the far side: the near side's walk moved across the road, a road joining over there or a one-way
    // street's other edge had people walking along the carriageway)
    const ox = X.nx * X.len, oz = X.nz * X.len;
    if (this.layout.pedWalkClear && !this.layout.pedWalkClear({ ax: g.ax + ox, az: g.az + oz, bx: g.bx + ox, bz: g.bz + oz })) return false;
    p.overT = this.manners.t + 45; if (p.mate) p.mate.overT = p.overT;   // (not over and back again)
    if (now) { p.crossing = this._way(p, X); return true; }
    this.walk.toKerb(p, X); const q = p.mate; if (q?.seg && !q.kerb && !q.crossing && !q.fight && !q.board && hyp(q.x - p.x, q.z - p.z) < 3) { if (q.seg !== p.seg && q.seg) this._onto(q, p.seg); this.walk.toKerb(q, X); q.kerb.ask = 1e9; }   // (they go when their friend goes)
    return true;
  }
  // at the end of their piece of the road: on along the next (else, as they always did, back the way they came)
  _onward(p, corner) {
    const L = p.segL; let t = ((p.t % p.per) + p.per) % p.per; const out = t < L, fwd = out === (p.dir > 0), u = out ? t : 2 * L - t, rem = fwd ? L - u : u;
    if (corner) { if (rem > 9 || p.seg.join || !this.layout.pedOnward) return false; } else if (rem > 0.35) { if (rem > 1) p.endT = false; return false; }
    if (!corner) { if (p.endT) return false; p.endT = true; }
    const g = corner ? this.layout.pedOnward(p.seg, fwd, p.x, p.z) : this.layout.pedOnward(p.seg, fwd);
    // (no way on along this side: over the road, most of them, else back. One in a hurry has thought better of it)
    if (!g) { if (!corner && p.net) { if (this.R() < 0.75 && this._overRoad(p)) return true; if (p.hurryK) { p.hurryK = 0; if (p.mate) p.mate.hurryK = 0; } } return false; }
    const n = hyp(g.bx - g.ax, g.bz - g.az); if (n < 0.3) return false;
    p.seg = g; p.segL = n; p.per = 2 * n; p.dir = 1; p.t = fwd ? 0.01 : n + 0.01; p.endT = false;
    const P = this._pos(p); p.ox = p.x - P[0]; p.oz = p.z - P[1]; if (corner) p.was = undefined;
    return true;
  }
  // how far off the road's edge someone walks along g: up to half a metre, where nothing's in the way of it
  _lane(g, L) {
    const c = g.cross; if (!c) return 0;
    for (let k = this.R() * 0.5, i = 0; i < 2; i++, k /= 2) {
      let ok = true;
      for (let u = 0; ok && u <= 1; u += Math.min(0.25, 3 / L)) ok = this.manners._room(g.ax + (g.bx - g.ax) * u - c.nx * k, g.az + (g.bz - g.az) * u - c.nz * k, 0.25);
      if (ok) return k;
    }
    return 0;
  }
  // the queue at each bus stop near by: as many as its buses draw at this hour. Somebody coming by whose way it is stops and waits; the bus takes them (traffic/Buses.js), and others come
  _queue(focus) {
    for (const sp of this.layout.standSpots?.(focus.x, focus.z, 130) || []) {
      if (sp.kind !== 'bus' || !this.groups?.has(sp.key)) continue; let have = 0; for (const p of this.peds) if (p.stand?.spot === sp.key || p.board?.then?.spot === sp.key) have++; if (have >= this.buses.crowd(sp)) continue;
      let best = null, bd = 34; for (const p of this.peds) { if (!p.seg || p.stand || p.board || p.mate || p.crossing || p.kerb || p.fight || p.flee || p.down || p.hold || p.chat || p.who?.child || p.wasOff > this.manners.t) continue; const d = hyp(p.x - sp.x, p.z - sp.z) - (p.trip?.s?.bus && !p.trip.back ? 25 : 0); if (d < bd) { bd = d; best = p; } } if (!best) continue;
      const fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw), onRd = this.layout.onCarriageway; let u = (this.R() - 0.5) * 3.4, w = 0.75 + this.R() * 0.5; let x = sp.x + fz * u + fx * w, z = sp.z - fx * u + fz * w; if (onRd) for (let k = 0; k < 14 && onRd(x, z, 0.2); k++) { x -= fx * 0.3; z -= fz * 0.3; }
      for (let k = 1; k < 9 && this.peds.some((o) => o !== best && hyp((o.stand?.x ?? o.x) - x, (o.stand?.z ?? o.z) - z) < 0.62); k++) { const s = (k % 2 ? 1 : -1) * k * 0.35; x += fz * s; z -= fx * s; }
      best.ride = undefined; best.board = { x, z, then: { x, z, yaw: sp.yaw, talk: this.R() < 0.25, spot: sp.key, kind: 'bus' } };
    }
  }
  // people standing about: chatting at tea stalls, waiting at bus stops (Kerala's roadside life)
  // (true: there were more to form, left for the next frame)
  _spawnGroups(focus) {
    const spots = this.layout.standSpots?.(focus.x, focus.z, 140);
    if (!spots?.length) return false;
    this.groups ||= new Map();
    spots.sort((a, b) => hyp(a.x - focus.x, a.z - focus.z) - hyp(b.x - focus.x, b.z - focus.z));
    const t0 = performance.now();
    for (const sp of spots) {
      if (this.groups.has(sp.key) || this.peds.length >= this.max + (sp.kind === 'train' ? 26 : sp.stand ? 3 : 12)) continue;
      // (not till the ground in front of it is built: the road there isn't known)
      if (this.layout.groundKnown && !this.layout.groundKnown(sp.x, sp.z, 20)) continue;
      if (performance.now() - t0 > 3) return true;
      const R = this.R, live = this.life?.on ? this.life.at(sp.kind, sp, sp.kind === 'tea' ? 4 : sp.kind === 'train' ? this.trains.crowd(sp) : this.buses?.ready ? this.buses.crowd(sp) : 3) : null, n = live ? live.length : sp.kind === 'tea' ? 2 + Math.floor(R() * 3) : 1 + Math.floor(R() * 3);
      const members = [];
      // the road side of the stall / the shelter; tea drinkers stand round in a loose ring. Between it and the road,
      // never in it: a tea stall's ring was put 3.6 m out in front of it whatever the room, its drinkers standing
      // in the road 1.6 m from the lane's middle
      const fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw), onRd = sp.kind === 'train' ? null : this.layout.onCarriageway;   // (a platform of the metro is over the road: kept off it, people were put out through its wall, into the air)
      let edge = 9;
      if (onRd) for (let d = 0.5; d < 9; d += 0.25) if (onRd(sp.x + fx * d, sp.z + fz * d, 0.3)) { edge = d; break; }
      const front = sp.kind === 'train' ? 0 : sp.kind === 'tea' ? Math.min(3.6, Math.max(1.3, edge - 1.6)) : Math.min(1.1, Math.max(0.6, edge - 0.5));
      const cx = sp.x + fx * front, cz = sp.z + fz * front;
      for (let i = 0; i < n; i++) {
        this._spawnLook(live ? this.life.look(live[i].p) : null);
        const p = this.peds[this.peds.length - 1];
        if (!p || members.includes(p)) continue; if (live) this.life.arrived(p, live[i]);
        const a = (i / n) * Math.PI * 2 + R(), r = sp.kind === 'tea' ? 0.9 + R() * 0.4 : 0.5 + R() * 1.6;
        // (a bus queue along the road, not across it: spread on the world's axes, people stood in a north-south road)
        const u = (R() - 0.5) * (sp.room ?? (sp.kind === 'train' ? 5 : 3)), w = (R() - 0.5) * (sp.room !== undefined ? Math.min(0.7, sp.room) : sp.kind === 'train' ? 0.7 : 1.2);
        let x = sp.kind === 'tea' ? cx + Math.cos(a) * r : cx + fz * u + fx * w, z = sp.kind === 'tea' ? cz + Math.sin(a) * r : cz - fx * u + fz * w;
        if (onRd) for (let k = 0; k < 14 && onRd(x, z, 0.2); k++) { x -= fx * 0.3; z -= fz * 0.3; }
        // (an arm's length from the others there: two at a bus stop could stand in each other)
        for (let k = 1; k < 9 && members.some((o) => hyp(o.x - x, o.z - z) < 0.62); k++) { const s = (k % 2 ? 1 : -1) * k * 0.35; x += fz * s; z -= fx * s; }
        // (at a tea stall outside it: a ring round a point 1.3 m in front had half its people in the counter. One leaning at
        // the counter, one at each end of the bench and one beyond it where there's room before the road)
        if (sp.kind === 'tea') {
          const [l, f] = [[R() < 0.5 ? -0.75 : 0.75, 1.52], [-1.5, 1.95], [1.5, 1.95], [0.3, 2.75]][i + (n < 3 && i ? Math.floor(R() * 2) : 0)], j = (R() - 0.5) * 0.2, ff = Math.min(f, Math.max(1.5, edge - 0.45));
          const s = f > 2.5 && ff < 2.65 ? -1.7 : l; x = sp.x + fz * (s + j) + fx * ff; z = sp.z - fx * (s + j) + fz * ff;
        }
        p.seg = null; p.cross = null;
        p.stand = { x, z, yaw: sp.kind === 'tea' ? Math.atan2(cx - x, cz - z) : sp.yaw, talk: sp.kind === 'tea' || R() < 0.3, spot: sp.key, kind: sp.kind, way: sp.way };
        p.x = x; p.z = z; p.yaw = p.stand.yaw; if (sp.y !== undefined) p.gy = sp.y;   // (up on a platform)
        members.push(p);
      }
      // the one whose stall it is, behind the counter: talks with the customers, and stays when others run
      if (sp.kind === 'tea') {
        const own = this.life?.on ? this.life.keeper(sp.key) : null; if (own && (this.life.is(own) || !this.life.open())) { this.groups.set(sp.key, { members, x: sp.x, z: sp.z }); continue; }
        this._spawnLook(own ? this.life.look(own) : null, { age: 27 + Math.round(R() * 38) });
        const p = this.peds[this.peds.length - 1]; if (own) this.life.arrived(p, { p: own, do: 'work', s: { do: 'work' }, from: sp, to: sp });
        if (p && !members.includes(p)) {
          p.umb = 0; p.seg = p.cross = null; p.keeps = p.stand = { x: sp.x + fz * 0.15 + fx * 0.35, z: sp.z - fx * 0.15 + fz * 0.35, yaw: sp.yaw, talk: true, spot: sp.key, kind: 'vendor' };
          p.x = p.stand.x; p.z = p.stand.z; p.yaw = sp.yaw; members.push(p);
        }
      }
      this.groups.set(sp.key, { members, x: sp.x, z: sp.z });
    }
    return false;
  }
  // a pedestrian look without a walking route (for standing groups)
  _spawnLook(who = null, opts) {
    const q = this._somebody(who, opts);
    this.peds.push({ t: 0, per: 1, dir: 1, speed: walkSpeed(q.who), ...q }); if (q.trip) this.life.arrived(this.peds[this.peds.length - 1], q.trip);
  }

  // a bus has stopped at (x, z): the people waiting there get on - at its door, on the kerb side by the front (walking
  // to its middle, half a bus's width out in the road, they stepped out into the carriageway to it)
  busArrived(x, z, car = null) {
    if (car?.line) return;   // (on a line: those it takes where they're going, traffic/Buses.js)
    let bx = x, bz = z;
    if (car) { const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), w = car.spec?.w ?? 2.5, l = car.spec?.l ?? 10; bx += fz * (w / 2 + 0.3) + fx * (l / 2 - 1.8); bz += -fx * (w / 2 + 0.3) + fz * (l / 2 - 1.8); }
    for (const p of this.peds) if (p.stand?.kind === 'bus' && hyp(p.x - x, p.z - z) < 14) { p.board = { x: bx, z: bz, door: true }; p.stand = null; }
  }

  // one of them walks to the bus's door and gets on; somebody gets off there, and goes their way along the road
  // more come on to the platform as others leave by train: along it, from out of sight or from its far end
  _platform(focus) {
    for (const sp of this.layout.standSpots?.(focus.x, focus.z, 110) || []) {
      if (sp.kind !== 'train' || !this.groups?.has(sp.key)) continue; let have = 0; for (const p of this.peds) if (p.stand?.spot === sp.key || p.board?.then?.spot === sp.key) have++; if (have >= this.trains.crowd(sp) || this.peds.length >= this.max + 24) continue;
      if (sp.boat) { if (this._byRoad(sp, focus)) return; continue; }
      const S = sp.st.sides().find((e) => e.on.Y === sp.way)?.strip; if (!S) continue; const far = S.filter((p) => hyp((p.lo[0] + p.hi[0]) / 2 - focus.x, (p.lo[1] + p.hi[1]) / 2 - focus.z) > 48).sort((a, b) => Math.abs(a.s) - Math.abs(b.s))[0]; if (!far) continue; const T = this.life?.on ? this.life.stranger({}) : null, p = { t: 0, per: 1, dir: 1, speed: 0, ...this._somebody(T ? this.life.look(T.p) : null) }; p.speed = walkSpeed(p.who); p.x = (far.lo[0] + far.hi[0]) / 2; p.z = (far.lo[1] + far.hi[1]) / 2; p.gy = far.y; p.yaw = 0;
      const u = (this.R() - 0.5) * 5, x = sp.x + Math.cos(sp.yaw) * u, z = sp.z - Math.sin(sp.yaw) * u; p.board = { x, z, then: { x, z, yaw: sp.yaw, talk: this.R() < 0.3, spot: sp.key, kind: 'train', way: sp.way } }; this.peds.push(p); if (T) this.life.arrived(p, T); return;
    }
  }
  // to a boat's landing: from the road, over its gangway, to where one waits
  _byRoad(sp, focus) {
    const from = (this.layout.pedNear?.(sp.st.x, sp.st.z, 110, 4) || []).filter((q) => hyp(q.x - focus.x, q.z - focus.z) > 22).sort((a, b) => hyp(a.x - sp.st.x, a.z - sp.st.z) - hyp(b.x - sp.st.x, b.z - sp.st.z))[0], way = this.trains.also.way(sp.st); if (!from) return false; const T = this.life?.on ? this.life.stranger({}) : null, p = { t: 0, per: 1, dir: 1, speed: 0, ...this._somebody(T ? this.life.look(T.p) : null) }; p.speed = walkSpeed(p.who); p.x = from.x; p.z = from.z; p.yaw = Math.atan2(way[0].x - from.x, way[0].z - from.z);
    const u = (this.R() - 0.5) * Math.min(3, sp.room ?? 1.2), x = sp.x + Math.cos(sp.yaw) * u, z = sp.z - Math.sin(sp.yaw) * u; p.board = { path: [...way, { x, z }], then: { x, z, yaw: sp.yaw, talk: this.R() < 0.3, spot: sp.key, kind: 'train', way: sp.way } }; this.peds.push(p); if (T) this.life.arrived(p, T); return true;
  }
  walkSpeedOf(w) { return walkSpeed(w); }
  // across an apron, between the terminal and a plane: there, and in
  walkOver(from, path) { if (this.peds.length >= this.max + 24) return false; const T = this.life?.on ? this.life.stranger({}) : null, p = { t: 0, per: 1, dir: 1, speed: 0, ...this._somebody(T ? this.life.look(T.p) : null) }; p.speed = walkSpeed(p.who); p.x = from.x; p.z = from.z; p.yaw = Math.atan2(path[0].x - from.x, path[0].z - from.z); p.board = { path: path.map((q) => ({ ...q })) }; this.peds.push(p); if (T) this.life.arrived(p, T); return true; }
  // off a train: out on to the platform and away, if there's a way off it on foot; else to wait there for the next one
  offTrain(d, came) {
    if (this.peds.length >= this.max + 30) return false; const p = { t: 0, per: 1, dir: 1, speed: 0, ...this._somebody(came.who || null) }; p.speed = walkSpeed(p.who); p.x = d.x; p.z = d.z; p.gy = d.c.y + 0.8; p.yaw = d.yaw; const out = { x: d.x + Math.sin(d.yaw) * 1.6, z: d.z + Math.cos(d.yaw) * 1.6 }; let W = null, g = null; for (const q of this.life?.path && this.layout.pedNear?.(d.x, d.z, 90, 3) || []) { W = this.life.path(out, q.x, q.z); if (W) { g = q.g; break; } }
    if (W) p.board = { path: [out, ...W.map((o) => ({ ...o }))], seg: g }; else { let a = (this.R() < 0.5 ? -1 : 1) * (2 + this.R() * 5); const on = (q) => this.trains.floorAt(out.x + Math.cos(d.yaw) * q, out.z - Math.sin(d.yaw) * q, d.c.y + 1.2) > d.c.y + 0.4; if (!on(a + Math.sign(a)) && !on((a = -a) + Math.sign(a))) a = 0;   // (not past the platform's end)
      const x = out.x + Math.cos(d.yaw) * a, z = out.z - Math.sin(d.yaw) * a; p.board = { path: [out, { x, z }], then: { x, z, yaw: d.yaw + Math.PI, talk: this.R() < 0.4, spot: 'off', kind: 'train', way: null } }; } this.peds.push(p); if (came.trip && this.life?.on) this.life.arrived(p, came.trip); return true;
  }
  boards(p, door) { p._was = p.stand; p.board = { x: door.x, z: door.z, door: true }; p.stand = null; }
  alight(door, came, wait = 0) {
    if (this.peds.length >= this.max + 14) return false; const q = this.layout.pedNear?.(door.x, door.z, 26, 4)?.[0]; if (!q) return false; const p = { t: 0, per: 1, dir: 1, speed: 0, ...this._somebody(came.who || null) }; p.speed = walkSpeed(p.who); const k = 0.5 + wait * 0.35; p.x = door.x + Math.sin(door.yaw) * k; p.z = door.z + Math.cos(door.yaw) * k; p.yaw = door.yaw;
    p.wasOff = this.manners.t + 90; if (came.trip) p.trip = came.trip; p.board = { path: [{ x: door.x + Math.sin(door.yaw) * (1.2 + wait * 0.5), z: door.z + Math.cos(door.yaw) * (1.2 + wait * 0.5) }, { x: q.x, z: q.z }], seg: q.g }; this.peds.push(p); if (came.trip && this.life?.on) this.life.arrived(p, came.trip); return true;
  }

  // a rider knocked off a two-wheeler: a person thrown from the seat with the bike's speed, tumbling to the road
  // (who: the rider)
  // no stretch of roadside free: one just here, so nobody ever simply vanishes
  _here(x, z, yaw, who, n0) {
    if (this.peds.length !== n0 || !this.layout.pedSegment) return; const ps = this.layout.pedSegment, own = Object.hasOwn(this.layout, 'pedSegment'), fx = Math.sin(yaw || 0), fz = Math.cos(yaw || 0);
    this.layout.pedSegment = () => ({ ax: x - fx * 4, az: z - fz * 4, bx: x + fx * 4, bz: z + fz * 4, kerala: true, here: true });
    try { this._spawn({ x, z }, who); } finally { if (own) this.layout.pedSegment = ps; else delete this.layout.pedSegment; }
  }
  throwRider({ x, y, z, vx, vz, yaw, who = null, bike = null }) {
    const n0 = this.peds.length; who = this._spare(who) || this.humans?.someone?.({}) || null;   // (nobody seen on it yet, too far off: somebody all the same)
    for (let k = 0; k < 12 && this.peds.length === n0; k++) this._spawn({ x: x + 60, z }, who);
    this._here(x, z, yaw, who, n0);
    if (this.peds.length === n0) return;
    const p = this.peds[this.peds.length - 1], sp = hyp(vx, vz);
    p.x = x; p.z = z; p.umb = 0; p.d = 0; if (bike) { p.rideOf = bike; bike.rider = p; }
    p.down = {
      x, y: y + 0.75, z, vx, vy: 1.2 + Math.min(3, sp * 0.18), vz, t: 0, landed: false, rest: 0, yaw: Math.atan2(vx, vz) || yaw,
      axis: new THREE.Vector3(vz, 0, -vx).normalize(), ang: 0, spin: sp > 4 ? Math.min(12, sp * 0.6) : 2, heavy: sp > 9, pending: 'death',
    };
    if (!sp) p.down.axis.set(1, 0, 0);
    this._bodyNow(p); if (p.human) { p.human.group.position.y = p.down.y - 0.75; p.human.group.updateMatrixWorld(true); }
    bus.emit('ped:thrown', { ped: p, speed: sp, bike });
  }

  // a driver who has got out by themselves, after a crash: stands by their car, then goes to the side of the road (to: { x, z }) and looks at it
  spawnOut(x, z, who, to, at) {
    const n0 = this.peds.length; for (let k = 0; k < 12 && this.peds.length === n0; k++) this._spawn({ x: x + 60, z }, who); this._here(x, z, 0, who, n0); if (this.peds.length === n0) return null;
    const p = this.peds[this.peds.length - 1]; p.x = x; p.z = z; p.yaw = Math.atan2(at.x - x, at.z - z); p.seg = null; p.crossing = null; p.flee = null; this._bodyNow(p); p.stand = null; p.walkTo = { x: to.x, z: to.z, then: { x: to.x, z: to.z, yaw: Math.atan2(at.x - to.x, at.z - to.z), talk: true, kind: 'watch' } }; return p;
  }
  // a driver thrown out of their car: sprints away from the player for a few seconds, then leaves
  spawnFleeing(x, z, fromX, fromZ, who = null) {
    const n0 = this.peds.length; who = this._spare(who) || this.humans?.someone?.({}) || null;
    for (let k = 0; k < 12 && this.peds.length === n0; k++) this._spawn({ x: x + 60, z }, who);
    this._here(x, z, 0, who, n0);
    if (this.peds.length === n0) return;
    const p = this.peds[this.peds.length - 1];
    const dx = x - fromX, dz = z - fromZ, l = hyp(dx, dz) || 1;
    p.x = x; p.z = z; this._bodyNow(p);
    p.speed = this._dash(p, 5.2); p.flee = { x, z, vx: dx / l * p.speed, vz: dz / l * p.speed, t: 7 };
  }

  // the ground under a pedestrian: Port Halvern's kerb, or the streamed terrain
  _gy(x, z, y) { return this.layout.footY ? this.layout.footY(x, z, y) : this.layout.pedSegment ? this.layout.groundHeight?.(x, z) ?? 0 : CURB_H; }
  // ... or the floor of the room they're in
  // (up a kerb and down it over a step's time, not in one frame)
  _py(p) {
    if (p.shop) { const S = p.shop; if ((p.x - S.x) * S.nx + (p.z - S.z) * S.nz < 0.04) return (p.gy = S.floor); }   // (in a shop: its floor, not the ground under it. world/ShopFolk.js)
    if (p.fy !== undefined && !p.stand && !p.home && (p.board || p.walkTo || p.flee || p.seg || p.crossing || p.fight)) { p.fy = undefined; p.gy = undefined; }   // (up from a seat in the stands, whatever for: on the ground again, not in the air where they sat)
    if (p.fy !== undefined) return p.fy;
    // (from the height of the road beside them: a pavement well above the land it's built on was walked under)
    const X = this.layout.footY && !p.stand && p.seg?.cross; if (!X) p.ry = undefined; else if (!(p.ryT > this.manners.t)) { p.ryT = this.manners.t + 0.25; p.ry = this.layout.groundHeight(p.x + X.nx * 1.7, p.z + X.nz * 1.7); }
    const g = this._gy(p.x, p.z, p.ry ?? p.gy), y = p.gy; if (y === undefined || Math.abs(g - y) > 0.7 || p.gt === undefined) { p.gt = this.manners.t; return (p.gy = g); }
    const dt = Math.min(0.1, this.manners.t - p.gt); p.gt = this.manners.t; return (p.gy = y + (g - y) * (1 - Math.exp(-dt * 14)));
  }

  // Out of whatever they've walked into: a wall's end, a pole, an open gate, a car that has stopped there. Their line along the road goes by the map, and what stands
  // on it was only looked at when the line was chosen
  _outOf(p, dt, only = false) {
    const T = (this._oq ||= []), y = this._py(p), r = 0.21; let mx = 0, mz = 0, sx = 0, sz = 0; const push = (cx, cz, cos, sin, hx, hz) => { const dx = p.x + mx - cx, dz = p.z + mz - cz, lx = dx * cos - dz * sin, lz = dx * sin + dz * cos, a = hx + r - Math.abs(lx), b = hz + r - Math.abs(lz); if (!(a > 0 && b > 0)) return; const u = a < b ? (Math.sign(lx) || 1) * a : 0, v = a < b ? 0 : (Math.sign(lz) || 1) * b; if (a < b) { sx = (Math.sign(lz) || 1) * sin; sz = (Math.sign(lz) || 1) * cos; } mx += u * cos + v * sin; mz += -u * sin + v * cos; };
    let fast = 0; if (this.collision && !only) for (const c of this.collision.query(p.x - 0.5, p.z - 0.5, p.x + 0.5, p.z + 0.5, T)) if (c.kind !== 'none' && !c.off && !c.broken && c.h > y + 0.5 && !((c.y0 ?? -1e9) > y + 1.7) && !(c.gate && p.board)) push(c.cx, c.cz, c.cos, c.sin, c.hx, c.hz);
    // (on a platform of the metro: the cars standing in the street eight metres below aren't in anybody's way. One whose height nobody knew counted as on a level, and a jam down there pushed them off the edge)
    const up = p.stand?.kind === 'train' || p.board?.then?.kind === 'train';
    for (const c of this.traffic || []) if (Math.abs(c.x - p.x) < 7 && Math.abs(c.z - p.z) < 7 && ((c.v || 0) < 1.5 || !p.down || c.state !== 'drive') && c !== p.rideOf && c !== p.shove?.c && Math.abs((c.y ?? c.phys?.s?.y ?? (up ? -1e9 : y)) - y) < 1.5) { const s = c.spec, a = mx, b = mz; push(c.x, c.z, Math.cos(c.yaw), Math.sin(c.yaw), (s?.w || 1.7) / 2, (s?.l || 4.2) / 2); if ((mx !== a || mz !== b) && c.v > 1.5) fast = 1; }
    for (const v of this.T?.dyn || []) { const s = v.physics?.s, P = v.physics?.p; if (!s || !P || v.role === 'player' || Math.abs(s.x - p.x) > 7 || Math.abs(s.z - p.z) > 7 || Math.abs((s.y ?? y) - y) > 1.5) continue; const a = mx, b = mz; push(s.x, s.z, Math.cos(s.yaw), Math.sin(s.yaw), (P.width || 1.8) / 2, (P.length || 4.4) / 2); if (mx !== a || mz !== b) fast = 1; }   // (the police, a fire engine, somebody racing)
    const l = hyp(mx, mz); if (l < 0.02) return; const k = Math.min(1, (fast ? 4.5 : 2.4) * dt / l);   /* (from the side of one that's rolling by they step back smartly) */ mx *= k; mz *= k; p.x += mx; p.z += mz;
    if (p.down) { const D = p.down; if (D.rag) D.rag.shift(mx, mz); D.x += mx; D.z += mz; return; }   // (lying where a bus has come to stand: out from under it)
    if (p.flee) { p.flee.x = p.x; p.flee.z = p.z; } else if (p.fight) { p.fight.x = p.x; p.fight.z = p.z; } else if (p.stand) {
      // (their place without the step aside they're just making: with it, that was added again every frame, and one crept off along the platform and over its edge)
      const S = p.stand; S.x0 ??= S.x; S.z0 ??= S.z; S.x = p.x - (p.ox || 0); S.z = p.z - (p.oz || 0); if (up && hyp(S.x - S.x0, S.z - S.z0) > 0.7) { S.x = S.x0; S.z = S.z0; }
    } else if (p.crossing) { const C = p.crossing, s = 1.5 * dt; C.x += mx + sx * s; C.z += mz + sz * s; p.x = C.x + C.nx * C.t; p.z = C.z + C.nz * C.t; }   // (on their way over: the line they walk moves with them, and along the side of what stands there to its nearer end. It was held to, and they went straight through a van that had stopped for them)
    else { p.ox = (p.ox || 0) + mx; p.oz = (p.oz || 0) + mz; }
  }
  // On an errand: round the vehicles there, never through them, and never on into the side of one that's going by. (Those with somewhere to go went straight there, through a parked car, and a moving one's doors.)
  // No nearer for five seconds: as near as they'll get, that will do
  _roundThose(p, B, l, dt) {
    const x = p.x, z = p.z; this._outOf(p, dt, true); const G = this.life?.game; if (hyp(p.x - x, p.z - z) > 0.001 && !(p.rndT > this.manners.t) && G) { p.rndT = this.manners.t + 1.2; const W = wayOnFoot(G, p.x, p.z, B.x, B.z, 0.3, p.rideOf || p.shove?.c || null); if (W && W.length > 1) { const e = W.pop(); B.path = [...W.map(([a, b]) => ({ x: a, z: b })), { x: e[0], z: e[1] }, ...(B.path || [])]; const q = B.path.shift(); B.x = q.x; B.z = q.z; B.near = undefined; return; } }
    if (B.nx !== B.x || B.nz !== B.z) { B.nx = B.x; B.nz = B.z; B.near = l; B.nearT = 0; } else if (!(l > (B.near ?? 1e9) - 0.25)) { B.near = l; B.nearT = 0; } else if ((B.nearT = (B.nearT || 0) + dt) > 5) { B.near = undefined; B.nearT = 0; if (B.path?.length) { const q = B.path.shift(); B.x = q.x; B.z = q.z; } else { B.x = p.x; B.z = p.z; if (B.then) { B.then.x = p.x; B.then.z = p.z; } } }
  }
  // what a falling body meets: walls and poles, and the cars and bikes about, one lying down too (not the one just fallen off, for a moment)
  _solidsFor(p, D) {
    const L = (this._sq ||= []); return (x, z) => { L.length = 0; if (this.collision) this.collision.query(x - 2, z - 2, x + 2, z + 2, L); const add = (cx, cz, yaw, w, l, h) => { if (Math.abs(cx - x) < l / 2 + 2 && Math.abs(cz - z) < l / 2 + 2) L.push({ cx, cz, hx: w / 2, hz: l / 2, cos: Math.cos(yaw), sin: Math.sin(yaw), h }); };
      if (D.t > 0.3) { for (const c of this.traffic || []) if (c.spec) { const b = c.spec.bike, g = c.y || 0; if (b && !c.riderOff && c.state === 'drive') continue; add(c.x, c.z, c.yaw, b ? 0.75 : c.spec.w || 1.7, c.spec.l || 4.2, g + (b ? 0.62 : 1.4)); } for (const v of this.vehicles || []) { const s = v.physics?.s; if (s) add(s.x, s.z, s.yaw, v.physics.p.width || 1.7, v.physics.p.length || 4.2, (s.y || 0) + (v.physics.p.bike ? 0.7 : 1.4)); } } return L; };
  }

  // someone inside a building (a shopkeeper behind the counter): stands there on the room's floor (fy), doesn't
  // run off through the walls when frightened
  // (as: who works there: { sex, age, outfit, job })
  spawnIndoor(x, y, z, yaw, lives = null, as = null) {
    const own = as && !lives ? as.who || this.humans?.someone?.(as) : null; this._spawnLook(lives?.who || own || null);
    const p = this.peds[this.peds.length - 1]; if (own && p && as.job) { p.who.job = as.job; if (p.who.mine) p.who.mine.job = as.job; } if (lives) this.life.arrived(p, lives.trip);
    p.x = x; p.z = z; p.yaw = yaw; p.fy = y; p.umb = 0; p.seg = null;
    p.home = p.stand = { x, z, yaw, talk: false, kind: 'indoor' }; p.d = 3;
    return p;
  }

  // two who were out together no longer are
  _apart(p) { const q = p.mate; p.mate = null; if (q) q.mate = null; }
  remove(p) { const i = this.peds.indexOf(p); if (i >= 0) this._gone(p, i); }
  // out of the world: their character handed back, and nobody has to look unlike them any more
  _gone(p, i) { const c = p.mate?.who.child && !p.who.child ? p.mate : null; if (c) c.goT = true;   // (in at a door, off up the road: and the child with them, never left behind)
    this.life?.left(p); if (p.mate) this._apart(p); if (p.ring) this.manners.free(p); this._release(p); this.humans?.census.gone(p.who); this.peds.splice(i, 1); }

  // (into one array kept for it: a fresh one per person per frame was garbage)
  _pos(p) {
    const o = this._po || (this._po = [0, 0, 0]);
    let t = ((p.t % p.per) + p.per) % p.per;
    if (p.seg) { // there and back along a stretch of road edge
      const g = p.seg, L = p.segL, out = t < L, fwd = out === (p.dir > 0); let u = out ? t : 2 * L - t;
      // (no room for two side by side, a bank falling away: the one on the outside a step behind)
      if (p.mate && g.wide < p.lane - 0.3 && p.lane > p.mate.lane) u = Math.max(0, Math.min(L, u + (fwd ? -0.85 : 0.85)));
      const c = p.lane && g.cross, k = c ? Math.min(p.lane, g.wide ?? 9) : 0;   // (each keeps a line of their own, a little further from the road)
      return put3(o, g.ax + (g.bx - g.ax) * u / L - (c ? c.nx * k : 0), g.az + (g.bz - g.az) * u / L - (c ? c.nz * k : 0), Math.atan2(g.bx - g.ax, g.bz - g.az) + (fwd ? 0 : Math.PI));
    }
    const w = p.x1 - p.x0, d = p.z1 - p.z0;
    if (t < w) return put3(o, p.x0 + t, p.z0, p.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    t -= w; if (t < d) return put3(o, p.x1, p.z0 + t, p.dir > 0 ? 0 : Math.PI);
    t -= d; if (t < w) return put3(o, p.x1 - t, p.z1, p.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    t -= w; return put3(o, p.x0, p.z1 - t, p.dir > 0 ? Math.PI : 0);
  }

  // one limb of a simple figure (and its hand or shoe) into the instance lists at slot nl
  _limb(m0, m1, ox, oy, rot, c0, c1, p, y, yaw, nl) {
    _e.set(rot, yaw, 0, 'YXZ'); _q.setFromEuler(_e);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    _p.set(p.x + (ox * c) * p.scale, y + oy * p.scale, p.z + (-ox * sn) * p.scale);
    _m.compose(_p, _q, _s);
    m0.setMatrixAt(nl, _m); m0.setColorAt(nl, _c.setHex(c0));
    m1.setMatrixAt(nl, _m); m1.setColorAt(nl, _c.setHex(c1));
  }

  update(dt, camera, vehicles, enabled = true) {
    this.vehicles = vehicles;
    const focus = camera.position;
    this._fr = (this._fr || 0) + 1;
    if (!enabled || this.max === 0) { for (const p of this.peds) this._release(p); for (const m of [this.meshTorso, this.meshHead, this.meshHair, this.meshWrap, ...this.limbMeshes]) m.count = 0; this.umbs.show(0); return; }
    // (which way the camera looks; just arrived somewhere - the start, a lift, a mission - the street fills at once)
    const E = camera.matrixWorld.elements, fl = hyp(E[8], E[10]) || 1; this._fx = -E[8] / fl; this._fz = -E[10] / fl; this._cx = E[12]; this._cz = E[14];
    if (this._lx === undefined || hyp(focus.x - this._lx, focus.z - this._lz) > 60) this._freshT = 6; else if (this._freshT > 0) this._freshT -= dt;
    this._lx = focus.x; this._lz = focus.z; this.near.at(focus.x, focus.z);
    if (this._fr % 40 === 0) this._reserve();
    const want = this.max * (1 - this.rain * 0.5) * (this.timeK ?? 1);
    // (people going by, however many stand about at the stalls)
    let nWalk = 0; for (const p of this.peds) if (p.seg) nWalk++;
    if ((this.peds.length < want || (nWalk < want * 0.6 && this.peds.length < this.max + 8)) && this.R() < 0.6 * (1 - this.rain * 0.6)) this._spawn(focus);
    if (this.layout.prayPlaces) { (this.prayers ||= new Prayer(this)).update(dt, focus); (this.play ||= new Play(this, this.scene)).update(dt, focus); (this.river ||= new River(this, this.scene)).update(dt, focus); this.river.sweep(); (this.leisure ||= new Leisure(this)).update(dt, focus); }
    if (this.layout.standSpots && (this._grpT = (this._grpT || 0) - dt) <= 0) {
      // groups far away break up; new ones form at the spots near the camera (a few milliseconds' worth at a time,
      // the nearest first, back for the rest next frame: a town's dozen tea stalls and bus stops all at once, as it
      // came into range, was up to 90 ms)
      if (this.groups) for (const [k, g] of this.groups) if (hyp(g.x - focus.x, g.z - focus.z) > 200) this.groups.delete(k);
      this._grpT = this._spawnGroups(focus) ? 0 : 1.5; if (this.buses?.ready) this._queue(focus); if (this.trains?.any) this._platform(focus);
    }
    this.manners.update(dt);
    let nu = 0;
    let n = 0, nl = 0, nw = 0;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i];
      const d = hyp(p.x - focus.x, p.z - focus.z);
      // (gone on up the road, behind you: somebody else comes along nearer by)
      if (d > (this.layout.pedSegment ? (p.seg && (p.x - focus.x) * this._fx + (p.z - focus.z) * this._fz < 0 ? 95 : 150) : 260) && p.x !== 0 || p.goT) { this._gone(p, i); continue; }
      if (p.down) { if (p.hid) this._show(p); if (this._fallen(p, dt, d, i) || !p.down) continue; n = this._drawDown(p, n, dt); continue; }
      // vehicles: struck (thrown, tumbling, down on the road) or, with a moment's warning, a quick
      // step / run out of the way at human speed
      let struck = false;
      for (const v of vehicles) {
        const s = v.physics.s, P = v.physics.p;
        const dx = p.x - s.x, dz = p.z - s.z, dd = hyp(dx, dz);
        const sp = hyp(s.vx, s.vz);
        // (a child is never where a car is: well out of its way before it comes. Nothing in this game can hurt one)
        if (p.who.child) { if (dd < 5 + sp * 0.5 && sp > 2 && !p.dodge) { const k = 1 / (dd || 1); p.dodge = 0.7; p.dx = dx * k * 4; p.dz = dz * k * 4; } continue; }
        if (dd < 8 && sp > 1.5) {
          const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
          const lx = dx * c - dz * sn, lz = dx * sn + dz * c; // car frame: x left, z forward
          if (Math.abs(lx) < (P.hx || 0.95) + 0.28 && Math.abs(lz) < (P.hz || 2.3) + 0.28) { this._hit(p, v, sp, lx); struck = true; break; }
        }
        if (dd < 3 + sp * 0.35 && sp > 3 && s.y > 0.08 && !p.dodge) { // car mounted the sidewalk
          const k = 1 / (dd || 1);
          p.dodge = 0.9; p.dx = dx * k * 3.6; p.dz = dz * k * 3.6;
          if (v === vehicles[0] && dd < 5 && sp > 7) this.manners.close(p);
        }
      }
      if (struck) { n = this._drawDown(p, n, dt); continue; }
      let moving = true, going = -1; p.turnA = 0;   // (going: their speed, where the model has it)
      const led = this._led(p, dt); if (led !== null) { going = led; moving = led > 0.12; p.d = d; }
      if (p.netOff > 0) p.netOff -= dt;
      if (d < 85 && dt > 0 && !p.down && p.fy === undefined && led === null) this._lookout(p, dt); else p.heed = p.rush = 0;
      if (p.kerb && (p.down || p.flee || p.fight || p.stand || p.board || p.walkTo || p.dodge > 0)) { p.kerb = null; p.face = undefined; }   // (called away from the kerb, to lend a hand, they were still down as waiting there, and who waits there has no eyes for the road: out in front of a bus at 34 km/h)
      if (led !== null) { /* (by the hand) */ } else if (p.dodge > 0) { p.dodge -= dt; if (p.stand && (p.stand.kind === 'watch' || p.stand.kind === 'waits')) { p.stand.x += p.dx * dt; p.stand.z += p.dz * dt; } else { p.ox = (p.ox || 0) + p.dx * dt; p.oz = (p.oz || 0) + p.dz * dt; } }   /* (one who's only looking on stays where they stepped to: they went back to their place, before the van that had waited for them to go) */
      else {
        // (back to their way, or the step aside from it they've been given: Manners.js)
        const net = !p.hold && !p.kerb && !(p.wait > 0) && !p.flee && !p.fight && !p.crossing && !p.board && !p.walkTo && dt > 0 && this.walk.does(p);
        p.net = net; if (!net) p.vf = undefined;
        if (p.seg && p.x !== 0 && this.layout.pedOnward && !p.stand && !p.crossing && !p.flee && !p.kerb) this._onward(p);
        if (net) { going = this.walk.move(p, dt); p.slide = 0; if (!p.mate && this.R() < dt * 0.02) p.wait = 2 + this.R() * 4; } else {
        const wx = p.wx || 0, wz = p.wz || 0, o0 = p.ox || 0, o1 = p.oz || 0, far = hyp(wx - o0, wz - o1), k = p.kerb ? 0 : Math.min(1, dt * (wx || wz || p.arr ? 2.6 : 1), far > 0 ? 1.4 * dt / far : 1);   /* (at a walk, however far it is: a share of the way each step was ten metres a second for one a good way off) */ if (p.arr && (far < 0.12 || !p.stand)) p.arr = false;
        p.ox = o0 + (wx - o0) * k; p.oz = o1 + (wz - o1) * k; p.slide = (p.hold || p.stand) && dt > 0 ? hyp(p.ox - o0, p.oz - o1) / dt : 0;
        if (p.hold || p.kerb) moving = false; else if (p.off > 1.1 && !p.stand && p.wait <= 0) { moving = false; } else if (p.wait > 0) { p.wait -= dt; moving = false; } else {
          p.t += p.dir * p.speed * (p.slow || 1) * dt;
          if (!p.mate && this.R() < dt * 0.02) p.wait = 2 + this.R() * 4;
        } }
      }
      // standing about (chatting, waiting for the bus) or walking over to board a bus
      if (p.stand && !p.fight && !p.flee && !p.down) {
        if (p.stand.pray) this.prayers.mind(p, dt);
        const sit = p.stand.sit; if (sit) p.ox = p.oz = 0;   // (seated: nobody pushes them off it, and only the head turns to you)
        p.x = p.stand.x + (p.ox || 0); p.z = p.stand.z + (p.oz || 0); p.yaw = sit ? p.stand.yaw : turn(p, p.arr && hyp(p.ox, p.oz) > 0.2 ? Math.atan2(-p.ox, -p.oz) : p.face ?? p.stand.yaw, dt); p.d = d;
        if (p.human && !p.stand.pray && !p.stand.play && !p.stand.river && !p.stand.sand && !p.stand.push && !p.stand.pot && this._unwatched(p, d, dt)) continue;
        if (p.human && sit) {
          const h = p.human, hg = h.group; if (!h.shot) h.play('sitIdle', { hold: true, fade: 0 });
          hg.position.set(p.x, this._py(p), p.z); hg.rotation.set(0, p.yaw, 0); hg.updateMatrixWorld(true); h.animate(0, dt);
          // (the hips on the seat: the clip has them at its own height)
          if (h.B.Hips) { const hp = h.B.Hips.getWorldPosition(_sit); hg.position.y += this._py(p) + sit + 0.07 * (p.who.height || 1.65) / 1.65 - hp.y; hg.updateMatrixWorld(true); }
          continue;
        }
        if (p.human) {
          this._speaks(p, p.talking ?? p.stand.talk);
          if (p.stand.kneel && !p.human.shot) p.human.play('crouchIdle', { hold: true, fade: 0.5 });
          const hg = p.human.group; hg.position.set(p.x, this._py(p) + (p.stand.up || 0), p.z); hg.rotation.set(0, p.yaw, 0); hg.updateMatrixWorld(true); p.human.animate(p.stand.v || (p.slide > 0.25 && !p.stand.push ? p.slide : 0), dt);
          // (at the stove: one hand on the pot, the other stirring, now and then a taste)
          const K = p.stand.pot; if (K && !p.talking && !p.chat) { const t = (p.potT = (p.potT || 0) + dt), w = t % 14 < 11.5 ? 1 : 0, s = Math.sin(p.yaw), c = Math.cos(p.yaw); p.potK = (p.potK ?? w) + (w - (p.potK ?? w)) * Math.min(1, dt * 4); p.human.reach('Right', K.x - c * 0.03 + Math.cos(t * 4.2) * 0.055, K.y + 0.07, K.z + s * 0.03 + Math.sin(t * 4.2) * 0.055, p.potK); p.human.reach('Left', K.x + c * 0.17, K.y - 0.03, K.z - s * 0.17, 0.9 * p.potK); }
          if (p.stand.push) this.aside?.pose(p); else if (p.stand.sand) this.leisure.pose(p); else if (p.stand.pray) this.prayers.pose(p, dt); else if (p.stand.river) this.river.pose(p, dt); else if (p.stand.play) this.play.pose(p);
          continue;
        }
      }
      if (p.walkTo && !p.board) p.board = { x: p.walkTo.x, z: p.walkTo.z, then: p.walkTo.then, path: p.walkTo.path }, p.walkTo = null;
      if (p.board) {
        // (one place after another: the gate, the road. A shut gate opens for them)
        const B = p.board; if (B.path && (B.x === undefined || (B.path.length && hyp(B.x - p.x, B.z - p.z) < 0.45))) { const q = B.path.shift(); B.x = q.x; B.z = q.z; } if (B.path) this.life?.game.world.pushGate?.(p.x, p.z, dt);
        const dx = p.board.x - p.x, dz = p.board.z - p.z, l = hyp(dx, dz);
        // walking over to something: get on the bus (gone), or stand there (an onlooker)
        if (l < (p.board.door || p.board.path ? 0.5 : 1.2) && !p.board.path?.length) {
          if (p.board.seg) { const g = p.board.seg; p.board = null; this._join(p, g); continue; }
          if (p.board.then) { const T = p.stand = p.board.then; p.board = null; if (T.sit || p.fy !== undefined) p.ox = p.oz = 0; else { p.ox = p.x - T.x; p.oz = p.z - T.z; p.arr = true; } continue; }   // (the last step to their place is walked too: they were there in one frame, over a metre)
          this._gone(p, i); continue;
        }
        // (two together: at the slower one's pace, and whoever's ahead waits. A mother walked on, her boy metres behind her)
        const Q = p.mate?.board && !p.hurry ? p.mate : null; let go = p.hurry ? Math.min(3.4, runSpeed(p.who)) : walkSpeed(p.who) * 1.15; if (!(p.heed > 0)) p.heedT = Math.max(0, (p.heedT || 0) - dt * 2); if (p.heed > 0) { p.heedT = (p.heedT || 0) + dt; p.yaw = turn(p, Math.atan2(dx, dz), dt); p.d = d; p.x += (p.bx || 0) * dt; p.z += (p.bz || 0) * dt; if (p.human) { const hg = p.human.group; hg.position.set(p.x, this._py(p), p.z); hg.rotation.set(0, p.yaw, 0); hg.updateMatrixWorld(true); p.human.animate(p.bx || p.bz ? 0.8 : 0, dt); } continue; } if (p.rush > 0) go = Math.min(3.6, runSpeed(p.who) * 0.95);
        if (Q) { go = Math.min(p.speed || go, Q.speed || go); const lead = ((p.x - Q.x) * dx + (p.z - Q.z) * dz) / (l || 1); if (lead > 0.35) go *= Math.max(0.15, 1 - (lead - 0.35) * 1.6); else if (lead < -0.35) go *= 1.12; }
        p.x += dx / l * go * dt; p.z += dz / l * go * dt; p.yaw = turn(p, Math.atan2(dx, dz), dt); p.d = d; if (d < 110 && dt > 0 && !B.door && p.fy === undefined && led === null) this._roundThose(p, B, l, dt);
        if (p.human) { p.human.clearAction(0.2); const hg = p.human.group; hg.position.set(p.x, this._py(p), p.z); hg.rotation.set(0, p.yaw, 0); hg.updateMatrixWorld(true); p.human.animate(go, dt); continue; }
      }
      // crossing the road: wait for a gap, walk straight over, carry on along the far side
      if (p.kerb && !p.crossing) {
        const r = this.walk.kerb(p, dt, this.traffic, vehicles, this.rain);
        if (r) { const K = p.kerb; p.kerb = null; p.face = undefined; if (r === 'go') { p.crossing = this._way(p, K); const q = p.mate; if (q?.seg && hyp(q.x - p.x, q.z - p.z) < 4 && !q.stand && !q.flee && !q.down && !q.fight && !q.board) { q.kerb = null; q.face = undefined; q.crossing = this._way(q, K); } } }
      } else if (led === null && !p.fight && !p.flee && !p.crossing && !p.hold && p.seg?.cross && !p.stagger && !p.stand && !p.board && this.R() < dt * (Brain.ready && d < 60 ? 0.008 : 0.0025)) {
        const X = p.seg.cross, near = !(Brain.ready && d < 60) && (this.traffic || []).some((c) => c.state === 'drive' && c.v > 2 && hyp(c.x - p.x, c.z - p.z) < 14 + c.v * 1.5);
        if (!near) this._overRoad(p, !(Brain.ready && d < 60));
      }
      let yaw;
      if (led !== null) yaw = p.yaw;
      else if (p.crossing) {
        const C = p.crossing, sp = going = p.mate?.crossing ? Math.min(crossSpeed(p.who), crossSpeed(p.mate.who)) : crossSpeed(p.who); // (at their own age's pace)
        C.t += (p.heed > 0 ? (p.bx || p.bz ? -1.1 : 0) : p.rush > 0 ? Math.max(sp, Math.min(3.6, runSpeed(p.who) * 0.95)) : sp) * dt; if (C.t < 0) C.t = 0; if (p.heed > 0) going = 0; else if (p.rush > 0) going = Math.max(sp, 2.8);
        p.x = C.x + C.nx * C.t; p.z = C.z + C.nz * C.t; p.yaw = yaw = turn(p, Math.atan2(C.nx, C.nz), dt); moving = true;
        if (C.t >= C.len) {
          // the walk now runs along the far side, heading back the other way
          // (no road of their own any more - they'd stopped at something in between: on to the nearest one)
          if (!p.seg) { p.crossing = null; const q = this.layout.pedNear?.(p.x, p.z, 40, 1)?.[0]; if (q) this._join(p, q.g); else p.goT = true; continue; }
          const g = p.seg, ox = C.nx * C.len, oz = C.nz * C.len;
          const o = this.layout.pedAcross?.(g.lane ? g : g.to || g, p.x, p.z);
          if (o) {
            // (on the way they were going, along that side's own walk: it goes on past the next bend and round the corner)
            this._onto(p, o);
          } else p.seg = { ...g, lane: null, ax: g.ax + ox, az: g.az + oz, bx: g.bx + ox, bz: g.bz + oz, cross: { nx: -C.nx, nz: -C.nz, len: C.len } };
          p.crossing = null; p.ox = p.x - this._pos(p)[0]; p.oz = p.z - this._pos(p)[1];
        }
      } else if (p.fight) {
        // squaring up to the player: close in, circle a little, throw punches
        const r = this._fight(p, dt);
        if (r === 'gone') { this._gone(p, i); continue; }
        yaw = p.yawT = p.yaw; moving = r === 'move';
      } else if (p.flee) {
        const f = p.flee;
        // (out of breath: on at a walk till they're out of your sight. They vanished in front of you)
        if ((f.t -= dt) <= 0) {
          if (d > 90 || (d > 18 && (p.x - focus.x) * this._fx + (p.z - focus.z) * this._fz < 0) || f.n > 12) { this._gone(p, i); continue; }
          const v = hyp(f.vx, f.vz) || 1, w = Math.max(1.5, v * 0.75); f.vx *= w / v; f.vz *= w / v; p.speed = w; f.t = 3; f.n = (f.n || 0) + 1;
        }
        this._runRound(f, dt);
        f.x += f.vx * dt; f.z += f.vz * dt;
        p.x = f.x; p.z = f.z; p.yaw = yaw = turn(p, Math.atan2(f.vx, f.vz), dt); moving = true;
      } else if (p.stand || p.board) {
        yaw = p.yaw; moving = !!p.board;
      } else if (!p.seg && !p.b && p.x0 === undefined) {
        // (nowhere to walk along: they stand where they are, and go when nobody's looking. It stopped the whole street)
        p.stand = { x: p.x, z: p.z, yaw: p.yaw, talk: false, kind: 'waits' }; yaw = p.yaw; moving = false; if (d > 25) p.goT = true;
      } else {
        const P = this._pos(p);   // (read by index: unpacked, an iterator a person a frame)
        yaw = turn(p, p.face ?? P[2] + p.turnA, dt); p.x = P[0] + (p.ox || 0); p.z = P[1] + (p.oz || 0); p.yaw = yaw;
      }
      if (d < 110 && dt > 0 && led === null && p.fy === undefined && !p.shop && !p.keeps && !p.board?.door && !p.stand?.pray && !p.stand?.play && (p.stand ? ((this._fr + i) & 15) === 0 : true)) this._outOf(p, dt, !!p.board?.free);
      p.d = d;
      if (dt > 0) { p.mvx = (p.x - (p.lx0 ?? p.x)) / dt; p.mvz = (p.z - (p.lz0 ?? p.z)) / dt; if (hyp(p.mvx, p.mvz) > 7) p.mvx = p.mvz = 0; } p.lx0 = p.x; p.lz0 = p.z;
      // caught in a downpour without an umbrella: hurry off indoors
      if (this.rain > 0.5 && led === null && !p.umb && !p.stand && !p.fight && !p.flee && !p.crossing && this.R() < dt * 0.3) { p.flee = { x: p.x, z: p.z, vx: Math.sin(p.yaw) * this._dash(p, 3.4), vz: Math.cos(p.yaw) * this._dash(p, 3.4), t: 5 }; p.speed = this._dash(p, 3.4); }
      // (who stands about outside in the rain has brought one: two women stood talking on the grass in a downpour, bareheaded)
      if (this.rain > 0.25 && !p.umb && p.stand && !p.stand.sit && !p.stand.pray && !p.stand.play && !p.keeps && !p.shop && p.fy === undefined && !p.who?.child && !DRY.has(p.stand.kind)) { const q = this.R(); p.umb = q < 0.68 ? 0x141414 : UMBS[Math.floor(this.R() * UMBS.length)]; }
      // (an umbrella over a simple figure only where those figures are drawn; real characters hold theirs, below)
      if (p.umb && this.rain > 0.2 && !p.human && !(this.layout.pedSegment && d < 42 && this.humans?.ready) && d <= 150 && nu < this.umbs.max) {
        const gy = this._py(p), c = Math.cos(p.yaw), sn = Math.sin(p.yaw);
        _e.set(0.12, p.yaw, 0.08); _q.setFromEuler(_e);
        _m.compose(_p.set(p.x + c * 0.12, gy + 1.36 * p.scale, p.z - sn * 0.12), _q, _s.setScalar(p.scale));
        this.umbs.set(nu++, _m, _c.setHex(p.umb));
      }
      if (p.human) {
        if (this._unwatched(p, d, dt)) continue;
        const hg = p.human.group;
        hg.position.set(p.x, this._py(p), p.z); hg.rotation.set(0, yaw, 0);
        hg.updateMatrixWorld(true);
        // (the further off, the less often its limbs are posed - every 2nd frame past 30 m, every 4th past 60 m, with
        // the time since: its place still every frame. Each pose is every clip's every track, three.js boxing a number
        // or two a track: the most garbage of anything in a frame, 3 MB a second. Not with an umbrella up in the rain,
        // whose arm is posed over it each frame, nor in a fight)
        p.animDt = (p.animDt || 0) + dt;
        const every = d > 60 ? 4 : d > 30 ? 2 : 1;
        if (every === 1 || p.fight || (p.umb && this.rain > 0.2) || ((this._fr + (p.ph ??= (Math.random() * 4) | 0)) % every) === 0) {
          if (!p.fight && !p.flee && !p.board) this._speaks(p, !!p.talking && !(moving && going > 0.3));
          p.human.animate(p.fight ? (moving ? p.fight.sp : 0) : p.dodge > 0 ? Math.min(3.6, hyp(p.dx, p.dz)) : moving && going >= 0 ? going : moving ? p.speed * (p.crossing || p.flee ? 1 : p.slow || 1) : p.slide > 0.25 ? p.slide : 0, p.animDt);
          // (close by, each foot on what's under it: a kerb, a slope, a step)
          if (d < 9 && p.fy === undefined && p.gy !== undefined && !p.fight && !p.down && !p.board && !p.flee && !p.stand?.sit && this.layout.footY) p.human.feet((x, z) => this._gy(x, z, p.ry ?? p.gy), p.gy, p.animDt);
          p.animDt = 0;
        }
        // in the rain: the right arm comes up and the hand holds the umbrella's handle
        if (p.umb && this.rain > 0.2 && !p.fight && !p.down && nu < this.umbs.max) {
          if (holdUmbrella(p.human, yaw, p.scale, this._fr * 0.03 + (p.ph || 0) * 1.7, _m)) this.umbs.set(nu++, _m, _c.setHex(p.umb));
        }
        continue;
      }
      if (d > 150) continue;
      // everyone near enough to make out is a real character: the simple figures (dressed alike) only stand in further off
      // (all of those within 85 m left out, in Kerala, whoever was past the twentieth nearest wasn't there to be seen)
      if (this.layout.pedSegment && d < 42 && this.humans?.ready) continue;
      p.phase += dt * (moving ? (going >= 0 ? going : p.speed) * 5.2 : 0);
      const swing = moving ? Math.sin(p.phase) * 0.5 : 0;
      const bob = moving ? Math.abs(Math.cos(p.phase)) * 0.04 : 0;
      const y = this._py(p) + bob;
      _e.set(0, yaw, 0); _q.setFromEuler(_e);
      _s.set(p.scale * p.build, p.scale, p.scale * p.build);
      _m.compose(_p.set(p.x, y, p.z), _q, _s);
      this.meshTorso.setMatrixAt(n, _m); this.meshTorso.setColorAt(n, _c.setHex(p.shirt));
      _s.setScalar(p.scale);
      _m.compose(_p.set(p.x, y, p.z), _q, _s);
      this.meshHead.setMatrixAt(n, _m); this.meshHead.setColorAt(n, _c.setHex(p.skin));
      if (p.hair < 0) _m.makeScale(0, 0, 0);
      this.meshHair.setMatrixAt(n, _m); this.meshHair.setColorAt(n, _c.setHex(p.hair < 0 ? 0 : p.hair));
      if (p.wrap) {
        const w = p.scale * p.build * (1 + Math.abs(swing) * 0.35);
        _m.compose(_p.set(p.x, y + 0.95 * p.scale, p.z), _q, _s.set(p.scale * p.build, p.wrap * p.scale, w));
        this.meshWrap.setMatrixAt(nw, _m); this.meshWrap.setColorAt(nw++, _c.setHex(p.wrapC));
      }
      if (d < 110) {
        // (no closure or lists made per person per frame: garbage)
        const sh = 0.24 * p.build;
        this._limb(this.meshLegL, this.meshShoeL, 0.09, 0.88, swing, p.legs ??= p.wrap && p.who.low.kind !== 'leggings' ? p.skin : p.pants, p.shoes, p, y, yaw, nl);
        this._limb(this.meshLegR, this.meshShoeR, -0.09, 0.88, -swing, p.legs, p.shoes, p, y, yaw, nl);
        this._limb(this.meshArmL, this.meshHandL, sh, 1.5, -swing * 0.8, p.shirt, p.skin, p, y, yaw, nl);
        this._limb(this.meshArmR, this.meshHandR, -sh, 1.5, swing * 0.8, p.shirt, p.skin, p, y, yaw, nl);
        nl++;
      }
      n++;
    }
    this._assignPeople();
    this.umbs.show(nu);
    this.meshWrap.count = nw; this.meshWrap.instanceMatrix.needsUpdate = true; this.meshWrap.instanceColor.needsUpdate = true;
    for (const m of [this.meshTorso, this.meshHead, this.meshHair]) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    for (const m of this.limbMeshes) { m.count = nl; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    void clamp;
  }
  // talking with their hands while it's their turn, else listening
  _speaks(p, on) {
    const h = p.human, a = h.acts?.talk; if (!a) return;
    if (on && !h.shot) { h.play('talk', { hold: true, fade: 0.35, rate: 0.85 + (p.who.temper || 0) * 0.3 }); a.time = Math.random() * a.getClip().duration; } else if (!on && h.shot === a) h.clearAction(0.4);
  }
  // running away: round what stands in the way (they ran straight through walls and houses)
  _runRound(f, dt) {
    if (!this.collision || (f.look = (f.look || 0) - dt) > 0) return;
    f.look = 0.2;
    const v = hyp(f.vx, f.vz) || 1, a0 = Math.atan2(f.vx, f.vz);
    const clear = (a) => {
      for (const s of [0.7, 1.6, 2.6]) {
        const x = f.x + Math.sin(a) * s, z = f.z + Math.cos(a) * s;
        for (const c of this.collision.query(x - 0.3, z - 0.3, x + 0.3, z + 0.3, this._rq2 || (this._rq2 = []))) {
          if ((c.h ?? 99) < 0.4 || c.off) continue;
          const dx = x - c.cx, dz = z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + 0.28 && Math.abs(dx * c.sin + dz * c.cos) < c.hz + 0.28) return false;
        }
      }
      return true;
    };
    const s = f.side || (f.side = this.R() < 0.5 ? 1 : -1);
    for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const a = a0 + o * s; if (!clear(a)) continue; if (o) { f.vx = Math.sin(a) * v; f.vz = Math.cos(a) * v; if (o < 0) f.side = -s; } return; }
  }
  // the nearest pedestrians become realistic characters; ones that walk off hand theirs back
  _assignPeople() {
    const kl = !!this.layout.pedSegment, R = kl ? 90 : 45, H = this.humans, W = H?.wardrobe;
    const K = H?.ready ? (kl ? Math.max(this.people, 20) : this.people) : 0;
    if (!K) { for (const p of this.peds) this._release(p); return; }
    const near = this.peds.filter((p) => p.d !== undefined && p.d < R + 25).sort((a, b) => a.d - b.d).slice(0, K + 5);
    // (someone who has a character keeps it a little further down the list: two people about as far off as each other at
    // the end of it had it taken off and put back on, over and over)
    near.forEach((p, i) => { p.keepH = p.d < R + 5 && i < K + 3 ? this._fr : 0; });
    for (const p of this.peds) if (p.human && p.keepH !== this._fr) this._release(p);
    // Their face and clothes are painted beforehand (in the worker), the nearest first, a few at a time; then the
    // character is made, one a frame: usually an idle one's skeleton dressed as them
    let painting = 0;
    for (const p of near) if (p.who.making) painting++;
    const t0 = performance.now();
    for (let i = 0; i < near.length; i++) {
      const p = near[i];
      if (p.human) continue;
      if (!p.who.made) { if (!p.who.making && painting < 4) { painting++; W.ready(p.who); } continue; }
      if (i >= K || p.d >= R || performance.now() - t0 > 1.5) continue;
      let h = this.pool.get(p.who.rig)?.pop();
      if (h) h.wear(p.who); else h = H.create(p.who, { shadow: true });
      if (!h) continue;
      p.human = h; p.animDt = 0; p.hid = false;
      h.group.visible = true;
      if (!h.group.parent) this.scene.add(h.group);
    }
  }
  // A man and a woman always ready, painted beforehand, for whoever is needed this very moment: thrown off a bike, pulled out of a car. (Painted in the picture of the crash itself, it stood still for 75 to 195 ms.)
  // Whoever has been painted already, or has a life of their own in the town, is themselves
  _reserve() { const H = this.humans; if (!H?.ready || !H.asked) return; const S = (this._sp ||= { m: null, f: null }); for (const k of ['m', 'f']) { if (!S[k]) { S[k] = H.someone({ sex: k }); H.asked(S[k]); return; } } }
  _spare(who) { const S = this._sp; if (!S || who?.made || who?.mine || who?.cast) return who; const q = who ? S[who.sex] : S.m?.made ? S.m : S.f; if (!q?.made) return who; S[q.sex] = null; if (who) this.humans.census.gone(who); return q; }
  // somebody who is suddenly there, right before you - thrown off a bike, pulled out of a car - has their body at once. (Till their face
  // was painted, some seconds on a slow laptop, all there was of them was the simple figure's trunk and head, hanging in the air)
  _bodyNow(p) {
    const H = this.humans; if (p.human || !H?.ready || !p.who?.rig) return; const h = this.pool.get(p.who.rig)?.pop(); if (h) h.wear(p.who); const b = h || H.create(p.who, { shadow: true }); if (!b) return;
    p.human = b; p.animDt = 0; p.hid = false; p.keepH = this._fr; b.group.visible = true; if (!b.group.parent) this.scene.add(b.group); b.group.position.set(p.x, p.down?.y ?? this._py(p), p.z); b.group.rotation.set(0, p.down?.yaw ?? p.yaw ?? 0, 0); b.group.updateMatrixWorld(true);
  }
  // somebody nobody can see just now needn't have their seventy bones worked out: behind your back it's enough every fourth picture (their shadow may still fall into yours; close by, always), and behind a house
  // they aren't drawn either. They go on living all the same: only the body waits. -> true: leave it as it is this time
  _unwatched(p, d, dt) {
    if (d < 6 || p.fight || (p.umb && this.rain > 0.2) || !VIEW.on) { if (p.hid) this._show(p); return false; }
    const n = this._fr + (p.ph ??= (Math.random() * 4) | 0), y = this._py(p) + (p.stand?.up || 0);
    if (!VIEW.sees(p.x, y + 0.9, p.z, d < 22 ? 9 : 4)) { if (n & 3) { p.animDt = Math.min(0.3, (p.animDt || 0) + dt); return true; } return false; }
    if (p.hid || (n & 7) === 0) { const h = BEHIND.is(p.x, y, p.z); if (h && !p.hid) { p.hid = true; p.human.group.visible = false; } else if (!h && p.hid) this._show(p); }
    if (p.hid) p.animDt = Math.min(0.3, (p.animDt || 0) + dt); return !!p.hid;
  }
  _show(p) { p.hid = false; if (p.human) p.human.group.visible = true; }
  _release(p) {
    const h = p.human;
    if (!h) return;
    p.human = null;
    h.clearAction?.(0);
    h.group.visible = false; h.strip();
    // (a few kept for the next one; past that let go: each has its skeleton on the GPU)
    const k = p.who.rig; if (!this.pool.has(k)) this.pool.set(k, []);
    let n = 0; for (const l of this.pool.values()) n += l.length;
    if (n >= POOL || this.pool.get(k).length >= 5) { h.dispose?.(); return; }
    this.pool.get(k).push(h);
  }

  // Struck by a car: thrown with (most of) the car's speed plus a push away from it, lifted a little
  // more the faster the hit, tumbling end over end on a hard hit, then down on the road.
  _hit(p, v, sp, lx) {
    const s = v.physics.s, m = v.physics.p.mass || 1500;
    const ax = Math.sin(s.yaw), az = Math.cos(s.yaw);          // car forward
    const side = Math.sign(lx) || 1, lxv = Math.cos(s.yaw), lzv = -Math.sin(s.yaw); // car left
    // (a fast car carries a person up over its bonnet rather than firing them ahead at its own speed: past ~45 km/h
    // the throw gains less than half of the extra speed)
    const k = (0.85 + Math.random() * 0.2) * (sp > 12 ? (12 + (sp - 12) * 0.45) / sp : 1);
    const vx = s.vx * k + lxv * side * (0.8 + sp * 0.06), vz = s.vz * k + lzv * side * (0.8 + sp * 0.06);
    const vy = sp < 5 ? 0.4 : Math.min(4.5, 0.8 + sp * 0.14);
    p.down = {
      x: p.x, y: this._py(p), z: p.z, vx, vy, vz, t: 0, landed: false, rest: 0, yaw: Math.atan2(vx, vz),
      // tumble about the horizontal axis across the throw
      axis: new THREE.Vector3(vz, 0, -vx).normalize(), ang: 0, spin: sp > 9 ? Math.min(10, sp * 0.45) : 0, heavy: sp > 11,
    };
    p.dodge = 0; p.flee = null;
    // the car loses a little speed (a person is ~80 kg against its mass)
    const loss = 80 / (m + 80) * 0.9;
    s.vx *= 1 - loss; s.vz *= 1 - loss;
    if (p.human) { p.human.clearAction(0.05); p.human.play(sp > 5 ? 'death' : 'hit', { hold: true, rate: sp > 5 ? 1.5 : 1, fade: 0.08 }); if (sp <= 5) p.down.pending = 'death'; }
    bus.emit('ped:hit', { x: p.x, z: p.z, speed: sp, vehicle: v, ped: p });
    void ax; void az;
  }

  // flight, landing and sliding to rest; lying still afterwards (removed once far away). Returns true
  // when the pedestrian was removed.
  _fallen(p, dt, d, i) {
    const D = p.down;
    D.t += dt;
    // a rigged character falls as a ragdoll (limbs on their own), near the camera
    if (p.human && D.rag === undefined && d < 120) {
      const R = new Ragdoll(p.human, { x: D.vx, y: D.vy, z: D.vz }, D.spin, D.axis);
      D.rag = R.ok ? R : null;
      if (D.rag) { p.human.clearAction(0); D.pending = null; }
    }
    if (D.rag && D.rag.h !== p.human) D.rag = null;   // (their character went back to the pool)
    if (D.rag) {
      const R = D.rag, gh = p.fy !== undefined ? () => p.fy : (x, z) => this.layout.groundHeight?.(x, z) ?? 0;
      R.step(dt, gh, p.fy !== undefined ? () => this.indoorColliders || [] : (D.solids ||= this._solidsFor(p, D)));
      D.x = R.hips.x; D.z = R.hips.z; D.y = R.hips.y; D.landed = R.landed;
      if (!D.thud && R.landed) { D.thud = true; bus.emit('ped:land', { x: D.x, z: D.z, speed: hyp(D.vx, D.vz) }); }
      if (R.still) D.rest += dt; if (this._rises(p, D, dt, d)) return false;
      p.x = D.x; p.z = D.z; p.d = d; if (D.landed && D.t > 0.8 && d < 75 && p.fy === undefined) this._outOf(p, dt);
      if ((D.rest > 25 && d > 40 && !p.hurtIn) || d > 200) { this._gone(p, i); return true; }
      return false;
    }
    if (!D.landed) {
      D.vy -= G * dt;
      D.x += D.vx * dt; D.y += D.vy * dt; D.z += D.vz * dt;
      D.ang += D.spin * dt;
      this._bodyHit(D, D.y);
      const g = (p.fy ?? this.layout.groundHeight?.(D.x, D.z) ?? 0) + 0.02;
      if (D.y <= g && D.vy < 0) {
        D.y = g;
        if (-D.vy > 3 && !D.bounced) { D.vy = -D.vy * 0.22; D.bounced = true; D.spin *= 0.3; } // one small bounce
        else { D.landed = true; D.vy = 0; }
        if (!D.thud) { D.thud = true; bus.emit('ped:land', { x: D.x, z: D.z, speed: hyp(D.vx, D.vz) }); }
      }
    } else {
      // sliding / rolling to a stop on the tarmac
      const f = Math.exp(-dt * 4.5);
      D.vx *= f; D.vz *= f; D.spin *= Math.exp(-dt * 6);
      D.x += D.vx * dt; D.z += D.vz * dt; D.ang += D.spin * dt;
      this._bodyHit(D, D.y);
      D.y = (p.fy ?? this.layout.groundHeight?.(D.x, D.z) ?? 0) + 0.02;
      if (hyp(D.vx, D.vz) < 0.2) D.rest += dt;
    }
    if (this._rises(p, D, dt, d)) return false;
    if (D.pending && D.t > 0.3 && p.human) { p.human.play(D.pending, { hold: true, rate: 1.3, fade: 0.15 }); D.pending = null; }
    p.x = D.x; p.z = D.z; p.d = d;
    // injured / out cold: lie there; gone once the player has moved on
    if ((D.rest > 25 && d > 40 && !p.hurtIn) || d > 200) { this._gone(p, i); return true; }
    return false;
  }

  // Eyes for the road, for everybody on foot, whatever they're about: crossing, on their way to a shop's door or a friend, lending a hand at a crash, running from something. About to step out, or out there already,
  // they see what's coming - the traffic by the way it will go, round the corner too; the police, the fire engine, the racers and you by the bend they're on - and stop short, hurry over, or step back, whichever keeps
  // them out from under it. (They looked once, at the kerb, and never again; on any other errand not at all)
  _lookout(p, dt) {
    p.heed = Math.max(0, (p.heed || 0) - dt); p.rush = Math.max(0, (p.rush || 0) - dt); if (!(p.heed > 0)) p.bx = p.bz = 0; if ((p.lookT = (p.lookT ?? this.R() * 0.2) - dt) > 0) return; p.lookT = 0.16; const L = this.layout; if (!L.onCarriageway) return;
    let vx = 0, vz = 0; const C = p.crossing, B = p.board || p.walkTo, F = p.flee, w = walkSpeed(p.who); if (C) { const s = crossSpeed(p.who); vx = C.nx * s; vz = C.nz * s; } else if (F) { vx = F.vx; vz = F.vz; } else if (B && B.x !== undefined) { const dx = B.x - p.x, dz = B.z - p.z, l = hyp(dx, dz) || 1; vx = dx / l * w * 1.15; vz = dz / l * w * 1.15; } else if (!p.stand && !p.kerb && !p.hold && !(p.wait > 0) && p.seg) { vx = Math.sin(p.yaw) * w; vz = Math.cos(p.yaw) * w; }
    p.vx = vx; p.vz = vz; const v0 = hyp(vx, vz), on = L.onCarriageway(p.x, p.z, 0.05); if (!on && !(v0 > 0.1 && L.onCarriageway(p.x + vx / v0 * 1.1, p.z + vz / v0 * 1.1, 0.05))) return; if (p.stand?.push || p.kerb) return;
    // where each vehicle near will be, a third of a second at a time
    const T = this.T, V = (this._lv ||= []); V.length = 0; const put = (o) => V.push(o); for (const c of T?.cars || []) { if (c.state !== 'drive' && c.state !== 'knocked' || c === p.rideOf || c === p.shove?.c) continue; if (Math.abs(c.x - p.x) > 45 || Math.abs(c.z - p.z) > 45) continue; const v = Math.max(c.v, c.pulled ? 0 : 0.6); if (c.v < 0.35 && (!(c.acc > 0.2) || c.why === 'person' && c.sT > 1.5 || c.wantT > 3) || p.heedT > 25 && c.v < 1.2) continue; /* (nor one that stands there because of people: they waited for it and it for them, an auto and somebody on their way, three minutes and a half, and the whole junction behind them. Nor one that has wanted to go for three seconds and can't: a bus stuck fast, somebody waiting for it in the road, an auto waiting for them, seven minutes. (Whoever has merely stood a while does start: counted as standing, people stepped out before every queue.) And whoever has waited twenty-five seconds out there walks on past what only creeps: it stops for them) */ put({ c, v, w: c.spec.w / 2, l: c.spec.l / 2 }); }
    for (const o of T?.dyn || []) { const s = o.physics?.s; if (!s || Math.abs(s.x - p.x) > 70 || Math.abs(s.z - p.z) > 70) continue; const P = o.physics.p || {}, v = s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw); if (Math.abs(v) < 0.4) continue; put({ s, v, w: (P.width || 1.8) / 2 + (o === this.yours ? (this.fear || 0) * 0.9 : 0), l: (P.length || 4.4) / 2, far: o === this.yours ? 3 + (this.fear || 0) * 1.6 : 3 }); } if (!V.length) return;
    const q = (this._lq ||= { x: 0, z: 0, dx: 0, dz: 0 }), hit = (ux, uz, from = 0) => { for (const o of V) { let px = o.s ? o.s.x : o.c.x, pz = o.s ? o.s.z : o.c.z, yaw = o.s ? o.s.yaw : o.c.yaw; for (let t = 0.05; t < (o.far || 3); t += 0.3) { let fx, fz; if (o.s) { fx = Math.sin(yaw); fz = Math.cos(yaw); if (t > 0.1) { yaw += (o.s.yawRate || 0) * 0.3; px += fx * o.v * 0.3; pz += fz * o.v * 0.3; } } else { T._pointAhead(o.c, o.v * t, q); if (t > 0.1 && hyp(q.x - px, q.z - pz) > 0.05) yaw = Math.atan2(q.x - px, q.z - pz); px = q.x; pz = q.z; fx = Math.sin(yaw); fz = Math.cos(yaw); } if (t < from) continue; const X = p.x + ux * t - px, Z = p.z + uz * t - pz; if (Math.abs(X * fz - Z * fx) < o.w + 0.5 && Math.abs(X * fx + Z * fz) < o.l + 0.55 + Math.abs(o.v) * 0.12) { o.t = t; o.fx = fx; o.fz = fz; o.side = X * fz - Z * fx; return o; } } } return null; };
    const h = hit(vx, vz); if (!h) return; this.stats && (this.stats.saw = (this.stats.saw || 0) + 1); p.metT = Math.max(p.metT || 0, 3); this.manners?.look?.(p, h.s ? h.s.x : h.c.x, this._py(p) + 1.4, h.s ? h.s.z : h.c.z, 0.8, 4);
    if (!on) { p.heed = 0.55; p.bx = p.bz = 0; if (!C && !B) p.wait = Math.max(p.wait || 0, 0.5); return; }   // (not out yet: they wait till it's by)
    if (v0 > 0.1) { const k = Math.min(3.6, runSpeed(p.who) * 0.95) / v0; if (!hit(vx * k, vz * k)) { p.rush = 0.7; return; } if (!hit(0, 0)) { p.heed = 0.5; p.bx = p.bz = 0; if (!C && !B) p.wait = Math.max(p.wait || 0, 0.45); return; } }
    // standing there it would hit them, going on too: out of its way, to the side they're nearer to, or back
    const s = h.side >= 0 ? 1 : -1, sp = Math.min(3.4, runSpeed(p.who) * 0.9); for (const [ux, uz] of [[h.fz * s, -h.fx * s], [-h.fz * s, h.fx * s], [h.fx, h.fz]]) if (!hit(ux * sp, uz * sp, 0.2)) { if (C) { const a = ux * C.nx + uz * C.nz; if (a > 0.4) p.rush = 0.7; else { p.heed = 0.5; p.bx = -C.nx; p.bz = -C.nz; } } else if (B) { p.heed = 0.45; p.bx = ux * sp; p.bz = uz * sp; } else if (p.stand) { p.ox = (p.ox || 0) + ux * 0.45; p.oz = (p.oz || 0) + uz * 0.45; } else { p.dodge = 0.5; p.dx = ux * sp; p.dz = uz * sp; } return; }
  }
  // Whoever was knocked over and isn't badly hurt gets up again after a while: up on to their feet over a crouch, a hand to the ground. Whose scooter it was goes to it (Aside.js); the others to the side of the road
  _rises(p, D, dt, d) {
    if (p.shot || p.dead || D.stay || !D.landed) return false; D.up ??= (D.heavy ? 13 : 4) + this.R() * (D.heavy ? 11 : 4.5); if (D.rise === undefined) { if (D.rest < D.up || !(d < 200)) return false; if (this.traffic?.some((c) => c.state !== 'parked' && c.v > 1.5 && hyp(c.x - p.x, c.z - p.z) < 7)) return false;   /* (not under the wheels of one that's just going by) */
      const h = p.human; if (!h || d > 80) { this._risen(p); return true; } const g = h.group; D.rise = 0; D.from = { p: g.position.clone(), q: g.quaternion.clone(), b: Object.values(h.B).map((b) => [b, b.quaternion.clone()]), hp: h.B.Hips.position.clone() }; const k = D.rag?.p; D.face = k ? Math.atan2(k[2].x - k[0].x, k[2].z - k[0].z) : D.yaw; D.at = [k ? k[0].x : p.x, k ? k[0].z : p.z]; h.play('crouchIdle', { hold: true, fade: 0 }); }
    if (p.human && D.from && Object.values(p.human.B)[0] !== D.from.b[0]?.[0]) { this._risen(p); return true; } D.rise += dt; p.x = D.at[0]; p.z = D.at[1]; p.d = d; p.yaw = D.face; if (D.rise > 1.55 && !D.stood) { D.stood = true; p.human?.clearAction(0.75); } if (D.rise > 2.5 || !p.human) this._risen(p); return true;
  }
  _risen(p) {
    const D = p.down, c = p.rideOf; p.down = null; if (D?.at) { p.x = D.at[0]; p.z = D.at[1]; p.yaw = D.face; } p.fell = true; p.ox = p.oz = 0; p.flee = p.board = p.walkTo = p.crossing = p.kerb = null; p.seg = p.seg || null; p.turnA = 0;
    if (c && c.rider === p && (c.state === 'wreck' || c.state === 'knocked') && hyp(c.x - p.x, c.z - p.z) < 60) { p.stand = { x: p.x, z: p.z, yaw: Math.atan2(c.x - p.x, c.z - p.z), talk: false, kind: 'waits' }; return; }
    const q = this.layout.pedNear?.(p.x, p.z, 40, 1)?.[0]; p.stand = null; if (q) { p.seg = null; p.board = { path: [{ x: q.x, z: q.z }], seg: q.g, free: true }; } else p.stand = { x: p.x, z: p.z, yaw: p.yaw, talk: false, kind: 'waits' };
  }
  // a thrown or sliding body meets a wall, a pole, a tree or a building: it stops against it (a little rebound)
  // instead of passing through; `y` = its height (it can fly over a low wall; collider tops are heights too)
  _bodyHit(D, y) {
    if (!this.collision) return;
    const r = 0.3, list = this.collision.query(D.x - r - 1, D.z - r - 1, D.x + r + 1, D.z + r + 1, this._cq || (this._cq = []));
    for (const c of list) {
      if ((c.h ?? 99) < y + 0.2) continue;
      const dx = D.x - c.cx, dz = D.z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const px = c.hx + r - Math.abs(lx), pz = c.hz + r - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      // out along the shallower side; the velocity into the obstacle turns into a small rebound
      let nx, nz, d;
      if (px < pz) { const s = Math.sign(lx) || 1; nx = c.cos * s; nz = -c.sin * s; d = px; } else { const s = Math.sign(lz) || 1; nx = c.sin * s; nz = c.cos * s; d = pz; }
      D.x += nx * d; D.z += nz * d;
      const vn = D.vx * nx + D.vz * nz;
      if (vn < 0) { D.vx -= vn * 1.25 * nx; D.vz -= vn * 1.25 * nz; D.vx *= 0.5; D.vz *= 0.5; D.spin *= 0.4; }
    }
  }

  // the whole body follows the throw; the realistic character crumples with its fall clip, the tumble
  // turns end over end in the air and settles back to the clip's lying pose on the ground
  _drawDown(p, n, dt = 1 / 60) {
    const D = p.down;
    if (D.rise !== undefined && p.human && D.from) {   // (getting up: from how they lay to a crouch, then the crouch goes over into standing)
      const h = p.human, g = h.group, k = Math.min(1, D.rise / 1.25), e = k * k * (3 - 2 * k), y = this._gy(p.x, p.z, p.gyNow ?? D.y); g.position.set(p.x, y, p.z); g.quaternion.setFromAxisAngle(_Y, D.face); g.updateMatrixWorld(true); h.animate(0, dt);
      if (e < 1) { g.position.lerpVectors(D.from.p, _p.set(p.x, y, p.z), e); _q.setFromAxisAngle(_Y, D.face); g.quaternion.slerpQuaternions(D.from.q, _q, e); for (const [b, q] of D.from.b) { _qa.copy(b.quaternion); b.quaternion.slerpQuaternions(q, _qa, e); } h.B.Hips.position.lerpVectors(D.from.hp, _off.copy(h.B.Hips.position), e); g.updateMatrixWorld(true); } return n;
    }
    if (D.rag && p.human === D.rag.h) { D.rag.pose(D.yaw); return n; }
    const tumble = D.landed ? Math.round(D.ang / (Math.PI * 2)) * Math.PI * 2 : D.ang;
    if (D.landed) D.ang += (tumble - D.ang) * Math.min(1, dt * 12);
    _qy.setFromAxisAngle(_Y, D.yaw + Math.PI);                 // faces back toward the car: falls backwards
    _qa.setFromAxisAngle(_ax.copy(D.axis), D.ang);
    const q = _qa.multiply(_qy);
    // tumble about the hips (~0.9 m up)
    _off.set(0, 0.9, 0).applyQuaternion(_qa.clone().setFromAxisAngle(_ax, D.ang)).sub(new THREE.Vector3(0, 0.9, 0));
    if (p.human) {
      const hg = p.human.group;
      if (D.landed) {
        // on the ground: lie flat on the back (the fall clip has no root motion, so it can't take the
        // hips down itself), limbs relaxed
        if (D.lying === undefined) { D.lying = 0; p.human.clearAction(0.35); }
        D.lying = Math.min(1, D.lying + dt / 0.35);
        _e.set(-Math.PI / 2 * D.lying, D.yaw + Math.PI, 0, 'YXZ');
        hg.quaternion.setFromEuler(_e);
        hg.position.set(D.x, D.y + 0.14 * D.lying, D.z);
      } else {
        hg.position.set(D.x - _off.x, D.y - _off.y, D.z - _off.z);
        hg.quaternion.copy(q);
      }
      hg.updateMatrixWorld(true);
      p.human.animate(0, dt);
      return n;
    }
    // low-poly figure: lie down (pitch back) as it falls (only far off: it has neither arms nor legs)
    if (this.humans?.ready && (p.d || 0) < 70) return n;
    const lie = Math.min(1, D.t / 0.55) * (Math.PI / 2);
    _e.set(-lie, D.yaw + Math.PI, 0, 'YXZ'); _q.setFromEuler(_e);
    _q.premultiply(_qa.setFromAxisAngle(_ax.copy(D.axis), D.landed ? 0 : D.ang));
    _s.set(p.scale * p.build, p.scale, p.scale * p.build);
    _m.compose(_p.set(D.x, D.y + 0.12 * Math.sin(lie), D.z), _q, _s);
    this.meshTorso.setMatrixAt(n, _m); this.meshTorso.setColorAt(n, _c.setHex(p.shirt));
    _s.setScalar(p.scale); _m.compose(_p, _q, _s);
    this.meshHead.setMatrixAt(n, _m); this.meshHead.setColorAt(n, _c.setHex(p.skin));
    if (p.hair < 0) _m.makeScale(0, 0, 0);
    this.meshHair.setMatrixAt(n, _m); this.meshHair.setColorAt(n, _c.setHex(p.hair < 0 ? 0 : p.hair));
    return n + 1;
  }

  // ------------------------------------------------------------------------------------------ fighting
  // the pedestrian nearest to (x, z) inside a cone around yaw, standing (not down), within range
  target(x, z, yaw, range = 2.2, cone = 0.5) {
    let best = null, bs = Infinity;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const p of this.peds) {
      if (p.down || p.who.child) continue;
      const dx = p.x - x, dz = p.z - z, d = hyp(dx, dz);
      if (d > range || d < 0.05) continue;
      const dot = (dx * fx + dz * fz) / d;
      if (dot < cone) continue;
      const score = d - dot;
      if (score < bs) { bs = score; best = p; }
    }
    return best;
  }

  // a blow from the player (or anyone at fromX/fromZ): hurts, staggers, knocks down; the victim and the
  // people around react. kind: 'jab' | 'cross' | 'kick'
  damage(p, amount, fromX, fromZ, kind = 'jab') {
    if (!p || p.down || p.who.child) return false;
    p.hp = (p.hp ?? 100) - amount;
    p.stand = null; p.board = null;
    const dx = p.x - fromX, dz = p.z - fromZ, l = hyp(dx, dz) || 1;
    if (p.hp <= 0) {
      // knocked out: thrown back off their feet
      const sp = kind === 'cross' ? 3.2 : 2.4;
      p.down = { x: p.x, y: this._py(p), z: p.z, vx: dx / l * sp, vy: 1.2, vz: dz / l * sp, t: 0, landed: false, rest: 0, yaw: Math.atan2(-dx, -dz), axis: new THREE.Vector3(dz, 0, -dx).normalize(), ang: 0, spin: 0, heavy: false };
      p.fight = null; p.flee = null; p.dodge = 0;
      if (p.human) { p.human.clearAction(0.05); p.human.play('death', { hold: true, rate: 1.4, fade: 0.06 }); }
      bus.emit('ped:ko', { x: p.x, z: p.z, ped: p });
      this.panic(p.x, p.z, 22, p);
      return true;
    }
    // staggered: shoved back, head snaps
    p.stagger = 0.45; p.svx = dx / l * 2.2; p.svz = dz / l * 2.2;
    if (p.human) p.human.play(kind === 'cross' || this.R() < 0.5 ? 'hitHead' : 'hit', { rate: 1.3, fade: 0.05 });
    // first blow decides it: square up, or run
    if (!p.fight && !p.angry) {
      p.angry = true;
      if (this.R() < (p.brave ?? 0.45)) this.startFight(p);
      else this._flee(p, fromX, fromZ, 5.0, 8);
    } else if (p.fight && p.hp < 30 && this.R() < 0.8) {
      // beaten nearly senseless and still squaring up: most give it up and run (one on 3 hp punched a player
      // standing there to death)
      this._flee(p, fromX, fromZ, 4.4, 9);
    }
    this.panic(p.x, p.z, 14, p);
    bus.emit('ped:struck', { x: p.x, z: p.z, ped: p, amount });
    return false;
  }

  // shot (by the player): a head shot or a second body shot puts them down, falling away from the shot;
  // otherwise they stagger and run. Everyone within earshot scatters.
  shoot(p, dx, dz, head = false) {
    if (!p || p.down || p.who.child) return false;
    p.hp = (p.hp ?? 100) - (head ? 200 : 55 + this.R() * 15);
    p.stand = null; p.board = null; p.fight = null;
    if (p.hp <= 0) {
      const l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l;
      p.down = { x: p.x, y: this._py(p), z: p.z, vx: ux * 1.4, vy: 0.3, vz: uz * 1.4, t: 0, landed: false, rest: 0, yaw: Math.atan2(-ux, -uz), axis: new THREE.Vector3(uz, 0, -ux).normalize(), ang: 0, spin: 0, heavy: false };
      p.flee = null; p.dodge = 0;
      if (p.human) { p.human.clearAction(0.05); p.human.play('death', { hold: true, rate: 1.25, fade: 0.05 }); }
      bus.emit('ped:ko', { x: p.x, z: p.z, ped: p, shot: true });
    } else {
      p.stagger = 0.35; p.svx = dx * 1.5; p.svz = dz * 1.5;
      if (p.human) p.human.play('hit', { rate: 1.4, fade: 0.04 });
      p.angry = true;
      this._flee(p, p.x - dx * 10, p.z - dz * 10, 5.4, 10);
    }
    this.panic(p.x, p.z, 40, p);
    return p.hp <= 0;
  }

  // the nearest standing pedestrian a ray from (ox, oy, oz) along unit (dx, dy, dz) passes through, within maxT:
  // { p, t, head } (bodies as upright cylinders, 0.3 m round, head the top 0.3 m)
  rayHit(ox, oy, oz, dx, dy, dz, maxT) {
    let best = null;
    const h2 = dx * dx + dz * dz;
    if (h2 < 1e-6) return null;
    for (const p of this.peds) {
      if (p.down || p.x === 0 || p.who.child) continue;
      const px = p.x - ox, pz = p.z - oz, t = (px * dx + pz * dz) / h2;
      if (t < 0.3 || t > maxT || (best && t > best.t)) continue;
      const cx = ox + dx * t - p.x, cz = oz + dz * t - p.z;
      if (cx * cx + cz * cz > 0.33 * 0.33) continue;
      const gy = this._py(p), y = oy + dy * t - gy, H = 1.72 * (p.scale || 1);
      if (y < 0 || y > H) continue;
      best = { p, t, head: y > H - 0.3 };
    }
    return best;
  }

  startFight(p) {
    p.fight = { x: p.x, z: p.z, cd: 0.5 + this.R() * 0.6, sp: 0, strafe: this.R() < 0.5 ? 1 : -1, swing: null, t: 0 };
    p.flee = null; p.wait = 0;
  }

  // as fast as they can at their age, and no faster than the fright is worth
  _dash(p, v) { return Math.min(v, runSpeed(p.who) * 1.2); }
  _flee(p, fromX, fromZ, speed = 4.6, t = 7) {
    speed = this._dash(p, speed); if (p.mate) this._apart(p); p.kerb = null;
    if (p.fy !== undefined) { p.fight = null; p.stand = p.home; return; }   // indoors: nowhere to run, cowers
    if (p.keeps) { p.fight = null; p.stand = p.keeps; if (p.human) p.human.gesture('handsup', 3 + this.R() * 3); return; }   // behind their counter
    const dx = p.x - fromX, dz = p.z - fromZ, l = hyp(dx, dz) || 1;
    p.flee = { x: p.x, z: p.z, vx: dx / l * speed, vz: dz / l * speed, t };
    p.fight = null; p.speed = speed;
  }

  // everyone close by (not already fighting or down) runs from trouble
  panic(x, z, r, except) {
    for (const q of this.peds) {
      if (q === except || q.down || q.fight || q.flee || q.fy !== undefined) continue;
      if (hyp(q.x - x, q.z - z) < r && this.R() < 0.85) { q.stand = null; q.board = null; this._flee(q, x, z, 4.2 + this.R() * 1.2, 6 + this.R() * 4); }
    }
  }

  // one frame of a pedestrian fighting the player (this.foe: { x, z, alive }). Returns 'move' | 'still' | 'gone'
  _fight(p, dt) {
    const F = p.fight, foe = this.foe;
    F.t += dt;
    if (!foe || !foe.alive || hyp(foe.x - F.x, foe.z - F.z) > 30 || F.t > 60) { this._flee(p, foe?.x ?? F.x, foe?.z ?? F.z, 3.2, 6); p.x = F.x; p.z = F.z; return 'move'; }
    const dx = foe.x - F.x, dz = foe.z - F.z, d = hyp(dx, dz) || 1;
    p.yaw = Math.atan2(dx, dz);
    let mv = 'still';
    if (p.stagger > 0) { p.stagger -= dt; F.x += p.svx * dt; F.z += p.svz * dt; p.svx *= 1 - dt * 5; p.svz *= 1 - dt * 5; F.sp = 0; }
    else if (F.swing) {
      // a punch on its way: lands at its moment if the player is still in reach
      F.swing.t += dt;
      if (!F.swing.done && F.swing.t >= F.swing.at) {
        F.swing.done = true;
        if (d < 1.45) this.onHitFoe?.(F.swing.dmg, F.x, F.z, F.swing.kind);
      }
      if (F.swing.t >= F.swing.len) F.swing = null;
    } else if (d > 1.15) {
      // close in (jogging when far)
      F.sp = d > 4 ? 3.6 : 1.6;
      F.x += dx / d * F.sp * dt; F.z += dz / d * F.sp * dt; mv = 'move';
    } else {
      // in range: circle a step, then swing
      F.cd -= dt;
      F.sp = 0.6;
      F.x += (dz / d) * F.strafe * 0.6 * dt; F.z += (-dx / d) * F.strafe * 0.6 * dt; mv = 'move';
      if (F.cd <= 0) {
        const kind = this.R() < 0.6 ? 'jab' : 'cross';
        F.swing = { kind, t: 0, at: kind === 'jab' ? 0.2 : 0.3, len: kind === 'jab' ? 0.55 : 0.7, dmg: kind === 'jab' ? 6 : 10, done: false };
        F.cd = 0.9 + this.R() * 1.1;
        if (this.R() < 0.3) F.strafe *= -1;
        if (p.human) p.human.play(kind, { rate: 1.25, fade: 0.06 });
      }
    }
    if (d < 0.7) { F.x -= dx / d * (0.7 - d); F.z -= dz / d * (0.7 - d); } // don't stand inside the player
    p.x = F.x; p.z = F.z;
    return mv;
  }

  count() { return this.peds.length; }
}
