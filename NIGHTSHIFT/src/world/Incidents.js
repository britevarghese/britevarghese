// Incidents: things that just happen on Kerala's roads, nothing scripted. Now and then two vehicles in the
// traffic somewhere ahead collide; the wrecks block the lane and traffic backs up behind them; people nearby
// gather round to look; somebody calls it in, and an ambulance and a police jeep drive there through the same
// traffic (routed on the real roads), park up with their lights going; a traffic policeman waves the traffic past;
// a recovery truck comes, lifts the wrecks onto its hook and tows them away. Crashes the player causes too, and people
// knocked down. Who's hurt is taken to hospital (Rescue.js), a policeman sorts out the traffic, another takes the report
// (Pointsman.js), and then the road is open again.
import * as THREE from 'three';
import { Vehicle } from '../vehicles/Vehicle.js';
import { AIDriver } from '../vehicles/AIDriver.js';
import { TRAFFIC_VEHICLES } from '../vehicles/VehicleCatalog.js';
import { bus } from '../core/EventBus.js';
import { wearHat } from '../story/HeistProps.js';
import { fitTender, fitRecovery, fireHelmet } from '../vehicles/WorkTrucks.js';
import { Rescue, MEDIC, pedSays } from './Rescue.js';
import { Pointsman, Reporter } from './Pointsman.js';
import { coming, Walker } from './OnFootWay.js';

const RESPONDERS = [
  { kind: 'ambulance', carId: 'van', paint: '#f4f4f2' },     // (the 108: WorkTrucks.fitAmbulance)
  { kind: 'police', carId: 'bolero', paint: 'factory' },     // (a Kerala Police jeep: white, lettered, see VehicleRenderer)
  { kind: 'fire', carId: 'truck', paint: '#a80f16', speed: 17 },     // Kerala Fire & Rescue's water tender (WorkTrucks)
  { kind: 'crane', carId: 'truck', paint: '#d99a08', speed: 13 },   // the recovery truck, on the same chassis
];
const FIREMAN = { look: { folk: 'medic' } }, FIREMEN = { top: 0x23305a, bottom: 0x1c2440, role: 'fire' };   // (their dark blue turnout dress)
const KHAKI = { top: 0xa08a5a, bottom: 0x8c7a52, role: 'police' };
const DRESS = { ambulance: MEDIC, police: KHAKI, fire: FIREMEN, crane: { top: 0x2f4a6a, bottom: 0x33353a } };   // (at the wheel)

export class Incidents {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.t = 50 + Math.random() * 70;  // first one a minute or so in
    this.runs = []; this.rescue = new Rescue(this); this.html = null;   // (runs: those on their way off again)
  }

  get active() { return this.list.length > 0; }

  update(dt) {
    const g = this.game;
    if (!g.world.kerala || !g.traffic?.renderer) return;
    this.t -= dt;
    if (this.t <= 0 && this.list.length < 2) { this.t = 100 + Math.random() * 140; this.accident(); }
    for (const inc of [...this.list]) this._update(inc, dt); for (const r of [...this.runs]) this._run(r, dt);
  }

  // two moving vehicles, one close behind the other, 70-240 m from the player: a rear-end shunt
  accident() {
    const g = this.game, T = g.traffic, f = g.focusState;
    const cands = T.cars.filter((c) => c.state === 'drive' && c.v > 5 && !c.spec.bus && c.dist > 70 && c.dist < 240 && c.path?.kind === 'lane');
    for (const a of cands.sort(() => Math.random() - 0.5)) {
      const b = a.path.cars.find((o) => o !== a && o.state === 'drive' && o.s < a.s && a.s - o.s < 28 && o.v > 4);
      if (!b) continue;
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), side = Math.random() < 0.5 ? 1 : -1;
      // the one in front is shoved on and spun; the one behind stops dead in the lane
      T.knock(a, fx * (a.v + 4) + fz * side * 1.5, fz * (a.v + 4) - fx * side * 1.5, side * (0.8 + Math.random()));
      T.knock(b, fx * b.v * 0.25, fz * b.v * 0.25, -side * 0.3);
      // close the gap (they did hit)
      b.x = a.x - fx * (a.spec.l + b.spec.l) / 2 * 1.02; b.z = a.z - fz * (a.spec.l + b.spec.l) / 2 * 1.02;
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      const inc = { x, z, cars: [a, b], t: 0, callAt: 6 + Math.random() * 10, called: false, responders: [], stay: 20, cleared: false, yaw: a.yaw, hurtCar: Math.random() < 0.5 ? (b.spec.bus ? null : b) : null };
      a.incident = b.incident = inc;
      this.list.push(inc);
      g.audio?.playEvent('collision', { intensity: 0.9, type: 'heavy', position: { x, y: 0.6, z } });
      g.fx?.impact(x, 0.7, z, fx, fz, 0.8, fx * 3, fz * 3);
      this._gather(inc);
      bus.emit('incident:accident', { x, z });
      return inc;
    }
    return null;
  }

  // a crash the player caused (a real smash): the wreck becomes an incident like any other
  fromCrash(c) {
    const g = this.game;
    if (!g.world.kerala || !c || c.incident || c.spec?.bike || this.list.length >= 3) return null;
    if (c.state === 'drive') g.traffic.knock(c, 0, 0, 0);   // (the driver stops where it happened)
    const inc = { x: c.x, z: c.z, cars: [c], t: 0, callAt: 4 + Math.random() * 6, called: false, responders: [], stay: 20, cleared: false, player: true, yaw: c.yaw, hurtCar: !c.spec?.bus && Math.random() < 0.6 ? c : null };
    c.incident = inc;
    this.list.push(inc);
    this._gather(inc);
    return inc;
  }

  // is nothing there, and nothing on its way there that couldn't stop any more?
  _clearOf(x, z) {
    const T = this.game.traffic, at = (X, Z, yaw, v, l) => { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - X, dz = z - Z, a = dx * s + dz * c; return Math.abs(dx * c - dz * s) < 1.9 && a > -l / 2 - 0.8 && a < l / 2 + 0.8 + Math.max(0, v) * 1.9; };
    for (const c of T?.cars || []) if (at(c.x, c.z, c.yaw, c.state === 'drive' ? c.v : 0, c.spec?.l || 4.5)) return false; for (const o of T?.dyn || []) { const s = o.physics?.s; if (s && at(s.x, s.z, s.yaw, s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw), o.physics.p?.length || 4.5)) return false; }
    return true;
  }

  // onlookers: people nearby walk over and stand round looking; a few more turn up
  _gather(inc, most = 6, least = 4) {
    const P = this.game.peds;
    if (!P) return;
    const near = P.peds.filter((p) => !p.down && !p.fight && p.fy === undefined && !p.stand?.sit && !p.stand?.play && !p.stand?.pray && !p.keeps && !p.shop && !p.who?.child && !p.shove && !p.hurtIn && p.stand?.kind !== 'help' && p.walkTo?.then?.kind !== 'help' && Math.hypot(p.x - inc.x, p.z - inc.z) < 60).slice(0, most);   // (not those sitting up in a stadium, at prayer, minding a stall: called out of their seats they came through the air, as high as they'd sat)
    // and people come out of the shops and houses to see
    for (let k = near.length; k < least; k++) {
      P._spawnLook();
      const p = P.peds[P.peds.length - 1], a = Math.random() * Math.PI * 2;
      p.x = inc.x + Math.cos(a) * 16; p.z = inc.z + Math.sin(a) * 16;
      near.push(p);
    }
    // (round it off the carriageway, at the road's side: put round it anywhere, those along the road's line stood in
    // the lane the traffic was being waved past in)
    // (and where the ground's built: on a tile not built yet, no road is known)
    const W = this.game.world, gr = this.game.traffic?.graph, onRd = W.offCarriageway ? (x, z, m) => !W.offCarriageway(x, z, m) || !!gr?.turnNear?.(x, z, 1.5 + m * 0.5) : W.onCarriageway?.bind(W);
    near.forEach((p, i) => {
      let a = (i / Math.max(1, near.length)) * Math.PI * 2 + Math.random() * 0.6, r = 6 + Math.random() * 3;
      for (let k = 0; k < 12 && onRd?.(inc.x + Math.cos(a) * r, inc.z + Math.sin(a) * r, 0.4); k++) { a += 0.55; r = 5 + (k % 3) * 2; }
      const x = inc.x + Math.cos(a) * r, z = inc.z + Math.sin(a) * r;
      p.seg = null; p.crossing = null; p.flee = null;
      p.walkTo = { x, z, then: { x, z, yaw: Math.atan2(inc.x - x, inc.z - z), talk: Math.random() < 0.4, kind: 'watch' } };
      p.stand = null;
    });
    inc.watchers = [...new Set([...(inc.watchers || []), ...near])];
  }

  // a place to stand at the road's side, r0 to r1 from there, on the side `p` comes from
  _side(x, z, r0, r1, p = null) {
    const W = this.game.world, gr = this.game.traffic?.graph, a0 = p ? Math.atan2(p.x - x, p.z - z) : Math.random() * 6.28, M = this.game.peds?.manners; for (let r = r0; r <= r1; r += 0.9) for (let k = 0; k < 12; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (W.offCarriageway && !W.offCarriageway(q.x, q.z, 0.35)) continue; if (gr?.turnNear?.(q.x, q.z, 1.5) || (M?._room && !M._room(q.x, q.z))) continue; return q; }
    return { x: x + Math.sin(a0) * r0, z: z + Math.cos(a0) * r0 };
  }

  _out(inc, c) {
    const g = this.game, P = g.peds, D = g.trafficDrivers; if (!D || !P?.spawnOut || !this.game.humans?.ready) return; if (!D.who.get(c)) D.driverOf(c);   /* (nobody had seen them yet: somebody all the same) */ if (!this.game.humans.asked(D.who.get(c)) && (c.askN = (c.askN || 0) + 1) < 5) return; const who = D.leave(c, true), W = g.world, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), s = W.kerala ? -1 : 1, w = (c.spec?.w || 1.8) / 2 + 0.45, x = c.x + cs * s * w, z = c.z - sn * s * w;
    let to = null; for (let k = 0; k < 16 && !to; k++) { const a = c.yaw + s * Math.PI / 2 + (k % 2 ? -1 : 1) * k * 0.2, r = 3 + (k >> 2), q = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }; if (P.manners?._room?.(q.x, q.z) && !g.traffic.graph?.turnNear?.(q.x, q.z, 1.6)) to = q; } const p = P.spawnOut(x, z, who, to || { x, z }, c); if (p) { p.drove = c; (inc.watchers ||= []).push(p); if (c === inc.hurtCar && !p.who?.child) { /* (hurt: no further than the roadside, and down on a knee) */ inc.hurtCar = null; p.hurtIn = inc; (inc.hurt ||= []).push(p); this.rescue._list(); Object.assign(p.walkTo.then, { kneel: true, kind: 'hurt', talk: false }); } } else D.back(c, who);   /* (no room for one more on foot just now: at the wheel till there is) */
  }

  _update(inc, dt) {
    const g = this.game;
    inc.t += dt;
    const f = g.focusState, d = Math.hypot(inc.x - f.x, inc.z - f.z);
    // smoke from the front car's bonnet for a while
    if (inc.cars.length && inc.t < 90 && (inc.wet || 0) < 9 && Math.random() < dt * 6) { const c = inc.cars[0]; g.fx?.smoke?.emit(c.x + Math.sin(c.yaw) * c.spec.l * 0.35, c.y + 1, c.z + Math.cos(c.yaw) * c.spec.l * 0.35, 0.3, 1.2, 0.2, 1.2, 2.5, 3, 0.7); }
    // one of those looking on rings up
    if (!inc.called && !inc.rung && inc.callAt !== Infinity && !inc.onlyHurt && inc.t > inc.callAt - 4) { inc.rung = true; const p = (inc.watchers || []).find((q) => g.peds.peds.includes(q) && !q.down && !q.walkTo && !q.hurtIn && q.stand?.kind === 'watch'); if (p) { g.peds.manners?._gest(p, 'call', 9); pedSays(g, p, inc.hurt?.length || inc.hurtCar ? 'call108' : 'callpolice'); } }
    if (!inc.called && inc.t > inc.callAt) { inc.called = true; this._dispatch(inc); bus.emit('incident:reported', { x: inc.x, z: inc.z }); }
    if (inc.todo?.length) this._send(inc);
    // its driver sits there a while, then gets out and stands at the side of the road
    if (!inc.askedD && inc.t > 2 && g.trafficDrivers && g.humans?.ready) { inc.askedD = true; g.humans.want('officer', { sex: 'm', outfit: KHAKI }); g.humans.want('officer2', { sex: 'm', outfit: KHAKI }); if (inc.hurt?.length || inc.hurtCar) for (const i of [0, 1]) g.humans.want(`medic${i}`, { sex: 'm', outfit: MEDIC }); if (inc.cars.length) for (const i of [0, 1]) g.humans.want(`fireman${i}`, { sex: 'm', outfit: FIREMEN }); for (const c of inc.cars) if (c.manned && c.state === 'wreck' && !c.spec?.bus) { if (!g.trafficDrivers.who.get(c)) g.trafficDrivers.driverOf(c); g.humans.asked(g.trafficDrivers.who.get(c)); } }
    if (inc.t > (inc.outT || 6)) { inc.outT = inc.t + 1.5; for (const c of inc.cars) if (c.manned && c.state === 'wreck' && !c.spec?.bus) this._out(inc, c); }
    for (const r of [...inc.responders]) this._drive(r, inc, dt);
    this.rescue.update(inc, dt); if (!this.list.includes(inc)) return;
    // the police on scene: one out in the road, sorting out the traffic; the other takes the report
    // (held up in the queue not far off, they get out and walk the rest; the jeep comes after)
    const pol = inc.responders.find((r) => r.kind === 'police' && (r.arrived || r.onFoot));
    if (pol && !inc.packing && g.humans?.ready) for (const [n, key, sd] of [[0, 'officer', 1], [1, 'officer2', -1]]) {
      if (n ? inc.rep || inc.reported : inc.point) continue; const h = (inc.cops ||= [])[n] ||= g.humans.manAhead(key, { shadow: false, outfit: KHAKI }); if (!h) continue;
      // (out of the jeep's own doors, where nothing's coming: he was put down in the lane there and then, and a bus that couldn't stop any more went over him)
      const s = pol.v.state, P = pol.v.physics.p, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), w = ((P.width || 1.8) / 2 + 0.5), at = [[sd * w, 0.5], [-sd * w, 0.5], [w, -0.8], [0, -(P.length || 4) / 2 - 0.7]].map(([x, z]) => [s.x + sn * z + cs * x, s.z + cs * z - sn * x]).find(([x, z]) => !coming(g, x, z, 0.4)); if (!at) continue;
      h.group.position.set(at[0], g.world.layout.groundHeight(at[0], at[1], s.y + 1), at[1]); h.group.rotation.set(0, s.yaw + (sd * Math.PI) / 2, 0); g.scene.add(h.group);
      if (n) inc.rep = new Reporter(g, inc, h); else { inc.officer = h; const on = (q) => !g.world.offCarriageway?.(q.x, q.z, 0.2); inc.point = new Pointsman(g, g.klPolice, h, inc.x, inc.z, { r: 42, age: 47, seed: 23, need: () => inc.cars.some((c) => !c.aside && c.state !== 'hoisted' && on(c)) || (inc.hurt || []).some(on) || inc.responders.some((r) => r.job && r.job.phase !== 'gone' && r.job.x !== undefined && on(r.job)) }); g.klPolice?.standDown?.(inc.x, inc.z); }
    }
    if (inc.point && !inc.packing) { inc.point.update(dt); if (!inc.crowdT && inc.point.T > 7 && (inc.watchers?.length || 0) > 3) { inc.crowdT = true; inc.point.say('crowd'); } }
    if (inc.rep && !inc.packing && !inc.reported) { if (inc.rep.update(dt)) { inc.reported = true; if (d < 90 && !g.interiors?.active && !g.story?.active?.script) g.hud.message('Police report taken', inc.saved ? 'the injured are on their way to hospital' : '', 2.4, true); bus.emit('incident:report', { x: inc.x, z: inc.z, player: inc.player }); } } else if (inc.rep && !inc.packing) { inc.cops[1].animate(0, dt); }
    // the fire crew: two of them in their helmets by the smoking car, one with the branch, until it's out
    const eng = inc.responders.find((r) => r.kind === 'fire' && r.arrived);
    if (eng && !inc.crew && !inc.packing && g.humans?.ready && g.humans.prepared(FIREMAN) && [0, 1].every((i) => ((inc.firemen ||= [])[i] ||= g.humans.manAhead(`fireman${i}`, { shadow: false, outfit: FIREMEN })))) {
      inc.crew = []; const c = inc.cars[0], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), nx = c.x + fx * c.spec.l * 0.35, nz = c.z + fz * c.spec.l * 0.35, s = eng.v.state, a0 = Math.atan2(s.x - nx, s.z - nz);
      for (const [i, a, r] of [[0, a0 + 0.35, 4.4], [1, a0 - 0.5, 5.4]]) {
        const h = inc.firemen[i]; if (!h) continue;
        const [x, z] = [[a, r], [a, r - 0.8], [a + 0.5, r], [a - 0.5, r], [a + 1, r], [a - 1, r]].map(([b, q]) => [nx + Math.sin(b) * q, nz + Math.cos(b) * q]).find(([x, z]) => this._clearOf(x, z)) || [nx + Math.sin(a) * r, nz + Math.cos(a) * r]; h.group.position.set(x, g.world.layout.groundHeight(x, z, s.y + 1), z); h.group.rotation.y = Math.atan2(nx - x, nz - z);
        g.scene.add(h.group); wearHat(h, fireHelmet(i === 1)); h.play(i ? 'talk' : 'aim', { hold: true, fade: 0 }); h.job = i; h.at = { nx, nz, y: c.y + 0.9 }; inc.crew.push(h);
      }
    }
    if (!inc.packing) for (const h of inc.crew || []) {
      h.animate(0, dt); if (!h.busy) h.play(h.job || inc.wet > 14 ? 'talk' : 'aim', { hold: true, fade: 0.3 });
      if (h.job || (inc.wet || 0) > 14) continue; inc.wet = (inc.wet || 0) + dt;
      // the jet: water thrown in an arc from the branch to the bonnet, steam where it lands
      if (g.fx?.steam && d < 160) { const p = h.group.position, x0 = p.x + Math.sin(h.group.rotation.y) * 0.7, z0 = p.z + Math.cos(h.group.rotation.y) * 0.7, T = 0.42, dx = (h.at.nx - x0) / T, dz = (h.at.nz - z0) / T, dy = (h.at.y - p.y - 1.25) / T + 4.9 * T * 0.6; for (let k = 0; k < 3; k++) g.fx.steam.emit(x0 + dx * dt * k / 3, p.y + 1.25, z0 + dz * dt * k / 3, dx, dy, dz, 0.1, T, 2.2, 1.15); if (Math.random() < dt * 14) g.fx.steam.emit(h.at.nx, h.at.y, h.at.nz, 0.4, 1.6, 0.3, 0.8, 1.4, 3, 1.1); }
    }
    // the recovery truck: alongside, the wrecks lifted on its hook one after the other, then towed away
    const crane = inc.responders.find((r) => r.kind === 'crane');
    // (all there; or the recovery truck is and the rest of them are stuck in the queue it could end)
    const onScene = inc.responders.length && (inc.responders.every((r) => r.arrived || r.leaving || r.onFoot) || (crane?.arrived && (crane.waitT = (crane.waitT || 0) + dt) > 12)); if ((crane?.waitT || 0) > 12) for (const r of [...inc.responders]) if (r.kind === 'fire' && !r.arrived) this.away(r, inc);
    if (onScene) inc.sceneT = (inc.sceneT || 0) + dt;
    // (nothing's taken away before whoever's hurt is, and the report is written: not for ever, though)
    // (and the officer stays at it till the ambulance is out of the crowd)
    const open = (inc.sceneT || 0) > 150 || (!this.runs.some((r) => r.inc === inc && r.siren && r.goT < 75 && Math.hypot(r.v.state.x - inc.x, r.v.state.z - inc.z) < 48) && !inc.hurt?.length && !inc.responders.some((r) => r.kind === 'ambulance' && !r.leaving) && (inc.reported || !inc.cops?.length)), lift = open || ((inc.rep?.i || 0) >= 2 && !inc.hurt?.length && !inc.responders.some((r) => r.kind === 'ambulance' && !r.leaving));   // (the wreck looked at, it can be lifted while he asks his questions)
    if (crane?.arrived && !crane.leaving && (inc.sceneT || 0) > 10 && lift) this._tow(inc, crane, dt);
    if (crane?.leaving) {
      this._hook(inc, crane);
      crane.goneT = (crane.goneT || 0) + dt;
      const cd = Math.hypot(crane.v.state.x - f.x, crane.v.state.z - f.z);
      if (crane.goneT > 45 || (crane.goneT > 8 && cd > 160)) this._clear(inc);
      else if (inc.t > 500) this._clear(inc);
      return;
    }
    if (d > 600 || inc.t > 420) this._clear(inc); else if (!crane && inc.called && !inc.todo?.length && ((inc.sceneT || 0) > inc.stay || !inc.responders.length) && open && this._aboard(inc, dt)) this._clear(inc); else if (inc.onlyHurt && !inc.called && !inc.hurt?.length) this._clear(inc);
  }

  // lift each wreck in turn (1.4 m over 3 s), then the truck drives off with them in tow
  _tow(inc, crane, dt) {
    const g = this.game, T = inc.tow ||= { t: 0 };
    T.t += dt;
    const s = crane.v.state, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    inc.cars.forEach((c, i) => {
      const k = Math.max(0, Math.min(1, (T.t - i * 3) / 3));
      if (k <= 0) return;
      if (c.state !== 'hoisted') { c.state = 'hoisted'; c.baseY = c.y; c.liftFrom = { x: c.x, z: c.z, yaw: c.yaw }; }
      // swung round behind the truck as it rises
      const tx = s.x - fx * (crane.v.physics.p.length / 2 + c.spec.l / 2 + 0.6 + i * (c.spec.l + 0.8)), tz = s.z - fz * (crane.v.physics.p.length / 2 + c.spec.l / 2 + 0.6 + i * (c.spec.l + 0.8));
      c.x = c.liftFrom.x + (tx - c.liftFrom.x) * k; c.z = c.liftFrom.z + (tz - c.liftFrom.z) * k;
      let dy = s.yaw - c.liftFrom.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      c.yaw = c.liftFrom.yaw + dy * k; c.y = c.baseY + Math.sin(k * Math.PI) * 1.4 + k * 0.5; c.pitch = -0.12 * k; c.roll = 0;
    });
    if (T.t > inc.cars.length * 3 + 1) {
      if (!inc.packing && inc.cops?.length && !inc.reported && (inc.sceneT || 0) < 150) return;
      if (!this._aboard(inc, dt)) return;
      // off it goes: anywhere a few hundred metres away
      const L = g.world.layout, from = L.nearestNode(s.x, s.z);
      const far = L.nodes.slice(0, g.world.router?.nj ?? L.nodes.length).filter((n) => { const dd = Math.hypot(n.x - s.x, n.z - s.z); return dd > 300 && dd < 600; });
      const to = far[Math.floor(Math.random() * far.length)], ids = from && to ? L.route(from, to) : [];
      if (ids.length > 2) crane.ai.setRoute(ids.map((id) => [L.nodes[id].x, L.nodes[id].z]).slice(1), false, 0);
      crane.ai.mode = 'route'; crane.leaving = true; crane.arrived = false;
      for (const r of [...inc.responders]) if (r !== crane) this.away(r, inc);   // (the rest drive off too)
    }
  }

  // The road's clear: the firemen to their engine, the officer to the jeep, and in; nobody drives off before. (They stood there to the last, and the recovery truck drove off through them.) -> true: all in
  _aboard(inc, dt) {
    const g = this.game; if (!inc.packing) { inc.packing = true; inc.point?.say('clear'); inc.point?.release(); for (const h of inc.cops || []) { h?.lookAt(null); h?.gesture(null); } } inc.packT = (inc.packT || 0) + dt; const put = (h) => (h.dispose ? h.dispose() : h.group.removeFromParent());
    // (each round whatever stands there to a door of theirs, letting by whoever's driving: OnFootWay.js)
    const go = (h, r, i) => {
      const p = h.group.position, s = r?.v.state; if (!s || inc.packT > 26) return true; const P = r.v.physics.p, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), w = (P.width || 2) / 2 + 0.45, l = P.length || 6; if (!h.packs) { h.packs = new Walker(g, p.x, p.z, h.group.rotation.y, 0.3); h.clearAction?.(0.25); }
      const sd = (h.doorSide ||= (p.x - s.x) * fz - (p.z - s.z) * fx > 0 ? 1 : -1), at = l * 0.18 - i * 0.9, W = h.packs, x = s.x + fx * at + fz * w * sd, z = s.z + fz * at - fx * w * sd, there = W.to(x, z).step(dt, 1.8, 0.4); p.set(W.x, g.world.layout.groundHeight(W.x, W.z, p.y + 0.6), W.z); h.group.rotation.y = W.yaw; h.animate(W.v, dt); return there;
    };
    const fire = inc.responders.find((r) => r.kind === 'fire'), pol = inc.responders.find((r) => r.kind === 'police'); if (inc.crew) inc.crew = inc.crew.filter((h, i) => { if (!go(h, fire, i)) return true; put(h); return false; }); if (inc.cops) inc.cops = inc.cops.filter((h, i) => { if (!h) return false; if (!h.group.parent) { put(h); return false; } if (h.doorSide === undefined && i) h.doorSide = 1; if (!go(h, pol, 0)) return true; put(h); return false; }); inc.officer = inc.cops?.[0] || null; return !inc.crew?.length && !inc.cops?.length;
  }

  // the wrecks follow the truck on its hook
  _hook(inc, crane) {
    const s = crane.v.state, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), gh = this.game.world.layout.groundHeight;
    inc.cars.forEach((c, i) => {
      const back = crane.v.physics.p.length / 2 + c.spec.l / 2 + 0.6 + i * (c.spec.l + 0.8);
      c.x = s.x - fx * back; c.z = s.z - fz * back; c.yaw = s.yaw;
      c.y = gh(c.x, c.z, s.y + 1) + 0.5; c.pitch = -0.12;
    });
  }

  // an ambulance and a police jeep set off from a few hundred metres away, routed on the roads
  _dispatch(inc, only = null) {
    const g = this.game, L = g.world.layout, R = g.world.router;
    if (!R) return;
    const goal = L.nearestNode(inc.x, inc.z);
    if (!goal) return;
    // (start nodes 250-450 m away)
    // (somebody badly hurt: the ambulance from nearer by, it's been sent from where it stands waiting)
    const all = L.nodes.slice(0, R.nj), from = (a, b) => all.filter((n) => { const dd = Math.hypot(n.x - inc.x, n.z - inc.z); return dd > a && dd < b; }), ring = from(250, 450), nearer = from(170, 300);
    if (!g.lib.has('truck') && inc.cars.length) g.lib.load(['truck'], 3); if (!g.lib.has('van')) g.lib.load(['van'], 3);   // (nobody's in the Kerala traffic: fetched the first time it's needed)
    // (who's needed: the police and the recovery truck always; an ambulance if somebody came off a two-wheeler, or it was a hard one; the fire engine where it smokes. All four came to every bump, and filled the street)
    const hurt = !!inc.hurt?.length || !!inc.hurtCar, smoke = inc.cars.length > 0 && (inc.player ? Math.random() < 0.6 : Math.random() < 0.18); if (!only) inc.smokes = smoke;
    const todo = RESPONDERS.filter((def) => (only ? def.kind === only : def.kind !== 'crane' || inc.cars.length > 0) && (def.kind !== 'ambulance' || hurt) && (def.kind !== 'fire' || smoke) && TRAFFIC_VEHICLES[def.carId] && (def.carId === 'truck' || def.carId === 'van' || g.lib.has(def.carId))).filter((def) => def.kind !== 'police' || !g.police?.stations || (inc.jeep ||= g.police.stations.call(inc.x, inc.z, 9000))).map((def) => ({ def, ring: def.kind === 'ambulance' && nearer.length > 3 ? nearer : ring, goal, tries: 0, route: null })); inc.todo = only ? [...(inc.todo || []), ...todo] : todo;
  }

  // the next of them, a piece a frame - one try at a way in, or the vehicle made: all three at once, a frame of 65 ms
  _send(inc) {
    const g = this.game, L = g.world.layout, job = inc.todo[0], { def, ring, goal } = job, TV = TRAFFIC_VEHICLES[def.carId];
    if (!job.route) {
      // (a map tile came in or went since: the junctions have new numbers)
      if (L.nodes[goal.id] !== goal) { const left = inc.todo.map((j) => j.def); inc.todo = []; this._dispatch(inc); inc.todo = inc.todo.filter((j) => left.includes(j.def)); return; }
      if (!ring.length || job.tries++ >= 12) { inc.todo.shift(); return; }
      const ids = L.route(ring[Math.floor(Math.random() * ring.length)], goal);
      if (ids.length > 3) job.route = ids.map((id) => [L.nodes[id].x, L.nodes[id].z]);
      return;
    }
    if (!g.lib.has(def.carId)) { if ((job.wait = (job.wait || 0) + 1) > 1800) inc.todo.shift(); return; }
    inc.todo.shift();
    const route = job.route;
    const v = new Vehicle({ carId: def.carId, params: { ...TV.params, enginePower: TV.params.enginePower * 1.3 }, world: g.world, lib: g.lib, role: 'police', carType: TV.carType, renderOpts: { police: def.kind === 'ambulance' || def.kind === 'fire' ? def.kind : def.kind !== 'crane', headlights: 0, shadow: false, lodDistance: g.preset.carLod1Distance, sharedPaint: false } });
    v.renderer.applyCustom({ paint: def.paint, finish: 'gloss', wheel: 0, tint: 0.3 });
    if (def.kind === 'crane') fitRecovery(v); else if (def.kind === 'fire') fitTender(v); else if (def.kind === 'ambulance') this.rescue.fit(v);
    const [x0, z0] = route[0], [x1, z1] = route[Math.min(2, route.length - 1)];
    v.place(x0, z0, Math.atan2(x1 - x0, z1 - z0));
    g.scene.add(v.renderer.group);
    const ai = new AIDriver(v, { skill: 0.85, maxSpeed: def.speed || 17 }); ai.sees = true;
    // stop short of the wrecks, at the road's edge, one behind the other (they stood in the middle of the lane, and held up what the wrecks no longer did)
    { const B = this._bay(inc, route, def.kind, v.p?.width || 2, v.p?.length || 5); route.push(...B); }
    ai.setRoute(route.slice(1), false, 0); // (it starts on the first point)
    v.renderer.sirenOn = def.kind !== 'crane';
    inc.responders.push({ v, ai, kind: def.kind, arrived: false, id: 'resp' + Math.random().toString(36).slice(2, 8) });
  }

  // the last of the way in: along the lane they come by, over to its edge, to a place of one's own behind the wrecks
  // (each its own, never on another's, and never in a junction: 32 m back whatever was there, the fire engine stood in the middle of the crossroads behind the queue the officer was holding, those he waved on stood before
  // it, and nobody moved again. No room on that road: on the one it comes by, short of the crossroads)
  _bay(inc, route, kind, w, l = 5) {
    const T = this.game.traffic, W = this.game.world, end = [inc.x, inc.z], a = route.at(-1), along = (dx, dz) => (q) => { if (q.kind !== 'lane') return false; const A = q.pts[0], B = q.pts.at(-1); return (B[0] - A[0]) * dx + (B[1] - A[1]) * dz > 0; }, n = T.graph?.nearest?.(inc.x, inc.z, along(inc.x - a[0], inc.z - a[1])); if (!n || n.dist > 8 || !W.onCarriageway) return [end];
    const q = {}, LEN = { crane: 7.4, ambulance: 5.9, fire: 7.4, police: 4.2 }, BACK = inc.cars.length ? { crane: 10, ambulance: 19, fire: 32, police: 41 } : { ambulance: 9, police: 18 }, back = BACK[kind] || 14, min = (inc.cars.length ? 6 : 4) + l / 2, at = (L, s, k) => { L.sample(Math.max(0.5, s), q); if (!k) return [q.x, q.z]; let e = 0; for (let u = 0.5; u < 6; u += 0.25) if (!W.onCarriageway(q.x + q.dz * u, q.z - q.dx * u)) { e = u; break; } const o = Math.max(0, e - w / 2 - 0.15); return [q.x + q.dz * o, q.z - q.dx * o]; };
    // (the recovery truck's place next to the wrecks and the ambulance's behind it are kept for them)
    const S = (inc.slots ||= []).filter((o) => o.kind !== kind); for (const k of ['crane', 'ambulance']) if (k !== kind && !S.some((o) => o.kind === k) && (k === 'crane' ? inc.cars.length : inc.hurt?.length || inc.hurtCar)) S.push({ kind: k, lane: n.lane, s: n.s - BACK[k], l: LEN[k] });
    const free = (L, s) => s - l / 2 > 6.5 && s < L.length - 2 && !S.some((o) => o.lane === L && Math.abs(o.s - s) < (o.l + l) / 2 + 1.6), take = (L, s) => { inc.slots = [...inc.slots.filter((o) => o.kind !== kind), { kind, lane: L, s, l }]; const P = []; if (s > 18) P.push(at(L, s - 14, 0)); if (s > 7) P.push(at(L, s - 5, 1)); P.push(at(L, s, 1)); (inc.bays ||= {})[kind] = P.at(-1); return P; };
    for (let d = 0; d <= 26; d += 1.5) for (const k of d ? [back - d, back + d] : [back]) if (k >= min && free(n.lane, n.s - k)) return take(n.lane, n.s - k);
    const b = route.at(-2); if (b) { const ux = a[0] - b[0], uz = a[1] - b[1], u = Math.hypot(ux, uz) || 1, m = T.graph.nearest(a[0] - ux / u * 20, a[1] - uz / u * 20, (o) => o !== n.lane && o.length > 20 && along(ux, uz)(o)); if (m && m.dist < 7) for (let k = 6 + l / 2; k < 46; k += 1.5) if (free(m.lane, m.lane.length - k)) { route.pop(); return take(m.lane, m.lane.length - k); } }
    if (inc.bays) delete inc.bays[kind]; return [end];
  }

  _drive(r, inc, dt) {
    const g = this.game, v = r.v, s = v.state;
    const d = Math.hypot(inc.x - s.x, inc.z - s.z), bay = inc.bays?.[r.kind];
    if (r.leaving && r.kind !== 'crane') { r.v.renderer.sirenOn = false; }
    // (or as near to it as the queue lets it: there it stays, and its crew walk. Not in the middle of a crossroads)
    const sp = Math.hypot(s.vx, s.vz), bd = bay ? Math.hypot(bay[0] - s.x, bay[1] - s.z) : 99; if (sp > 1.5) r.slowT = 0; else if (sp < 0.4 && !r.arrived && !r.leaving && (bay ? bd < 13 || ((r.kind === 'ambulance' || r.kind === 'crane') && d < 34 && (r.tries || 0) > 2) : d < 34) && !g.traffic.graph?.turnNear?.(s.x, s.z, 2)) r.slowT = (r.slowT || 0) + dt;   /* (the police jeep, stuck in the queue, stayed where it was, in the lane by the crossroads, and the recovery truck behind it got no further either) */
    v.wants = !r.arrived && !r.leaving && sp < 0.6;   /* (waiting to get on: whoever's across its way makes room, TrafficManager._makeWay) */
    if (!r.arrived && !r.leaving && bay ? (bd < 1.6 && sp < 3) || r.slowT > 4 : !r.arrived && !r.leaving && d < (r.kind === 'ambulance' ? 13 : r.kind === 'crane' ? 11 : r.kind === 'fire' ? 15 : 18)) { r.arrived = true; r.ai.mode = 'park'; }
    if (r.kind === 'police' && !r.arrived && !r.leaving && d < 95 && Math.hypot(s.vx, s.vz) < 1.2 && (r.queueT = (r.queueT || 0) + dt) > 4) r.onFoot = true;
    // stuck (a jam, a wrong turn, a wall): re-route from here; still stuck, hop along the route out of sight
    if (!r.arrived && !r.leaving) {
      if (d < (r.best ?? Infinity) - 3) { r.best = d; r.stuckT = 0; } else r.stuckT = (r.stuckT || 0) + dt;
      if (r.stuckT > 10) {
        r.stuckT = 0; r.tries = (r.tries || 0) + 1;
        const L = g.world.layout, from = L.nearestNode(s.x, s.z), to = L.nearestNode(inc.x, inc.z);
        const ids = from && to ? L.route(from, to) : [];
        const pts = ids.map((id) => [L.nodes[id].x, L.nodes[id].z]);
        const f = g.focusState;
        if (r.tries >= 2 && pts.length > 4) {
          // out of the player's sight: jump ahead along the way in
          const k = pts.findIndex((q, i) => i > 2 && Math.hypot(q[0] - f.x, q[1] - f.z) > 90 && Math.hypot(q[0] - inc.x, q[1] - inc.z) < d - 60);
          if (k > 0 && Math.hypot(s.x - f.x, s.z - f.z) > 90 && !g.traffic?.others(v).some((o) => Math.hypot(o.x - pts[k][0], o.z - pts[k][1]) < 9)) { /* (nor on top of another that's coming) */ const q = pts[k], q2 = pts[Math.min(k + 2, pts.length - 1)]; v.place(q[0], q[1], Math.atan2(q2[0] - q[0], q2[1] - q[1])); pts.splice(0, k); }
        }
        if (pts.length > 1) { { const B = this._bay(inc, pts, r.kind, v.p?.width || 2, v.p?.length || 5); pts.push(...B); } r.ai.setRoute(pts.slice(1), false, 0); }
      }
    }
    // parked up: brake to a stop, then the handbrake (holding the brake at a standstill would reverse)
    // (and rolling backwards, shoved from in front: the handbrake at once. The pedal is reverse gear then, and an ambulance that stood parked drove backwards through the queue at 22 km/h)
    if (r.arrived) v.hold();
    // (everybody on the road, not the traffic alone: a police jeep and a fire engine on their way to the same accident went through each other at the crossroads)
    else r.ai.update(dt, g.traffic.others(v));
    if (r.ai.needsReset) { r.ai.needsReset = false; g.recoverAI?.(v, r.ai); }
    v.update(dt);
    v.sync(dt, g.camera.position, g.env.state);
  }

  // off again, in sight: the ambulance with its siren to the hospital (to), the others home
  away(r, inc, to = null, siren = false) {
    const g = this.game, L = g.world.layout, s = r.v.state, i = inc.responders.indexOf(r); if (i >= 0) inc.responders.splice(i, 1); r.away = true; r.inc = inc; r.leaving = true; r.arrived = false; r.goT = 0; r.tries = 0; r.st = 0; r.to = to; if (r.kind === 'police' && inc.jeep) { r.jeep = inc.jeep; inc.jeep = null; }
    r.v.renderer.sirenOn = siren; r.siren = siren; this.runs.push(r);
    // (as one of the traffic where there's a lane to get into: driven on its own wheels it shoved its way through a crowded street, and stuck fast in it)
    const T = g.traffic, type = r.kind === 'ambulance' ? 'van' : r.kind === 'police' ? 'bolero' : 'truck'; r.c = T.addFor?.(r.v, type) || null; if (r.c) { if (to) r.c.dest = { x: to.x, z: to.z, name: to.name }; r.ease = { x: s.x, z: s.z, yaw: s.yaw, t: 0 }; } else this._route(r);
  }
  _route(r) {
    const g = this.game, L = g.world.layout, s = r.v.state, R = g.world.router, nj = R?.nj ?? L.nodes.length, from = L.nearestNode(s.x, s.z), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), N = L.nodes.slice(0, nj), G = g.traffic.graph, tmp = {}; let ids = [];
    // on along the lane it's in and by the lanes from there (to the nearest junction first, it turned round in the road among everybody standing there)
    const a = G?.nearest?.(s.x, s.z, (l) => { if (l.kind !== 'lane') return false; const A = l.pts[0], B = l.pts.at(-1); return (B[0] - A[0]) * fx + (B[1] - A[1]) * fz > 0; }); if (a && a.dist < 9 && R?.pathBetween && !(r.tries > 1)) {
      const to = r.to && !(r.tries > 0) ? N.reduce((b, n) => { const d = Math.hypot(n.x - r.to.x, n.z - r.to.z); return d < b[1] ? [n, d] : b; }, [null, Infinity])[0] : null, far = N.filter((n) => { const d = Math.hypot(n.x - s.x, n.z - s.z); return d > 260 && d < 600; });
      for (let k = 0; k < 6; k++) { const q = k === 0 && to ? to : far[Math.floor(Math.random() * far.length)], b = q && G.nearest(q.x, q.z, (l) => l.kind === 'lane' && l !== a.lane && l.length > 12), P = b && R.pathBetween({ lane: a.lane, s: Math.min(a.lane.length, a.s + 7) }, { lane: b.lane, s: Math.max(1, b.lane.length - 4) }); if (P?.length > 3) { r.ai.setRoute(P, false, 0); r.ai.mode = 'route'; return P.length; } }
    }
    // (the hospital, or as near to it as the roads are known from here; for the others anywhere a few hundred metres on, ahead rather than behind)
    if (r.to) { const q = N.reduce((a, n) => { const d = Math.hypot(n.x - r.to.x, n.z - r.to.z); return d < a[1] ? [n, d] : a; }, [null, Infinity])[0]; if (q && from && q !== from) ids = L.route(from, q); }
    if (ids.length < 3) { const far = N.filter((n) => { const d = Math.hypot(n.x - s.x, n.z - s.z); return d > 280 && d < 650; }).sort((a, b) => ((b.x - s.x) * fx + (b.z - s.z) * fz) - ((a.x - s.x) * fx + (a.z - s.z) * fz)); for (let k = 0; k < 4 && ids.length < 3 && far.length; k++) ids = from ? L.route(from, far[Math.floor(Math.random() * Math.min(far.length, 6 + k * 8))]) : []; }
    const pts = ids.map((id) => [L.nodes[id].x, L.nodes[id].z]); if (pts.length > 2 && (pts[0][0] - s.x) * fx + (pts[0][1] - s.z) * fz < 2) pts.shift(); if (pts.length > 1) { r.ai.setRoute(pts, false, 0); r.ai.mode = 'route'; } return pts.length;
  }
  _run(r, dt) {
    const g = this.game, v = r.v, s = v.state, f = g.focusState, d = Math.hypot(f.x - s.x, f.z - s.z); r.goT += dt; const C = g.camera, E = C.matrixWorld.elements, seen = (s.x - C.position.x) * -E[8] + (s.z - C.position.z) * -E[10] > -4;
    if (r.c && !this._inTraffic(r, dt, d, seen)) return;
    if (r.to && !r.there && Math.hypot(r.to.x - s.x, r.to.z - s.z) < 40) { r.there = r.goT; r.ai.mode = 'park'; v.renderer.sirenOn = r.siren = false; }
    if (!r.there) { if (Math.hypot(s.x - (r.mx ?? 1e9), s.z - (r.mz ?? 1e9)) > 3) { r.mx = s.x; r.mz = s.z; r.st = 0; } else if ((r.st = (r.st || 0) + dt) > 11) { r.st = 0; r.tries = (r.tries || 0) + 1; this._route(r); } }
    if (d > 190 || (r.there && r.goT > r.there + 12 && (!seen || d > 90)) || (!seen && (d > 60 ? r.goT > 60 || r.tries > 1 : d > 22 && r.tries > 2)) || r.goT > 400) { this.runs.splice(this.runs.indexOf(r), 1); if (r.jeep) g.police.stations.done(r.jeep, s.x, s.z); v.dispose(); return; }
    if (!r.there && this._backs(r, dt)) { v.update(dt); v.sync(dt, g.camera.position, g.env.state); return; }
    r.ai.update(dt, g.traffic.others(v)); if (r.ai.needsReset) { r.ai.needsReset = false; if (!seen || d > 80) g.recoverAI?.(v, r.ai); } v.update(dt); v.sync(dt, g.camera.position, g.env.state);
  }
  // driven by the traffic (TrafficManager.addFor): its body follows. -> false: all seen to here
  _inTraffic(r, dt, d, seen) {
    const g = this.game, v = r.v, s = v.physics.s, c = r.c, E = r.ease, T = g.traffic; if (!T.cars.includes(c) || d > 200 || (d > 70 && !seen && r.goT > 20)) { T.remove(c); this.runs.splice(this.runs.indexOf(r), 1); if (r.jeep) g.police.stations.done(r.jeep, s.x, s.z); v.dispose(); return false; }
    // (let out first, and no errand of its own but this)
    if (r.siren) { c.jamHold = false; c.pullAt = 0; c.arriving = false; if (r.to) c.dest ||= { x: r.to.x, z: r.to.z, name: r.to.name }; } else if (c.v < 0.3 && r.goT < 25) c.jamHold = false;
    E.t += dt; const k = Math.min(1, E.t / 2.2), e = k * k * (3 - 2 * k); let dy = c.yaw - E.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; const x0 = s.x, z0 = s.z; s.x = k < 1 ? E.x + (c.x - E.x) * e : c.x; s.z = k < 1 ? E.z + (c.z - E.z) * e : c.z; s.yaw = k < 1 ? E.yaw + dy * e : c.yaw; s.y = c.y; s.pitch = c.pitch || 0; s.roll = c.roll || 0;
    s.vx = Math.sin(c.yaw) * c.v; s.vz = Math.cos(c.yaw) * c.v; s.speed = c.v; s.wheelSpin = (s.wheelSpin || 0) + c.v * dt / 0.34; if (s.wheelSpinF !== undefined) s.wheelSpinF = s.wheelSpin; s.wheelSteer = Math.max(-0.5, Math.min(0.5, (c.steer || 0))); v.controls.brake = c.brake ? 1 : 0; void x0; void z0; v.sync(dt, g.camera.position, g.env.state); return false;
  }
  // it stands close up behind something, too close to swing out round it: back a few metres first, where nobody is behind it
  _backs(r, dt) {
    const g = this.game, v = r.v, s = v.state, P = v.physics.p, hl = (P.length || 5) / 2, hw = (P.width || 2) / 2, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), sp = s.vx * fx + s.vz * fz; if (!r.back && ((r.st || 0) < 2.2 || (r.backN || 0) > 5)) return false;
    let front = 99, rear = 99; const see = (x, z, w, l, yaw) => { const dx = x - s.x, dz = z - s.z, a = dx * fx + dz * fz, b = dx * fz - dz * fx, k = Math.abs(Math.cos(yaw - s.yaw)), q = Math.sqrt(1 - k * k), ha = (l * k + w * q) / 2, hb = (w * k + l * q) / 2; if (Math.abs(b) > hw + hb + 0.25) return; if (a > 0) front = Math.min(front, a - ha - hl); else rear = Math.min(rear, -a - ha - hl); };
    for (const o of g.traffic.others(v)) see(o.x, o.z, o.spec?.w || o.of?.physics?.p?.width || 1.9, o.spec?.l || o.of?.physics?.p?.length || 4.5, o.yaw ?? s.yaw); { const q = g.player?.state; if (q) see(q.x, q.z, 1.9, 4.5, q.yaw); } for (const o of g._allFolk || []) see(o.x, o.z, 0.7, 0.9, s.yaw);
    const W = g.world, bx = s.x - fx * (hl + 1.2), bz = s.z - fz * (hl + 1.2), wall = W.offCarriageway?.(bx, bz, 1.2) || W.collision?.query(bx - 1, bz - 1, bx + 1, bz + 1, []).some((k) => !k.off && k.kind !== 'none' && !k.broken && (k.h ?? 9) > s.y + 0.4);
    if (!r.back) { if (front > 6 || rear < 2.2 || wall) return false; r.back = 0.01; r.backN = (r.backN || 0) + 1; }
    r.back += dt; if (front > 7.5 || rear < 1.1 || wall || r.back > 6) { const c = v.controls; c.throttle = 0; c.brake = sp < -0.25 ? 0 : 0; c.handbrake = 1; c.steer = 0; if (Math.abs(sp) < 0.3) { r.back = 0; r.st = 0; r.ai.blockT = 0; } return !!r.back; }
    const c = v.controls; c.throttle = 0; c.handbrake = 0; c.steer = 0; c.nitro = false; c.brake = sp > -1.6 ? 0.45 : 0; return true;
  }

  // whoever's out on the road there, for the drivers (Game._roadFolk)
  people(put) { for (const inc of this.list) { for (const h of [...(inc.cops || []), ...(inc.crew || [])]) if (h?.group?.parent) put(h, h.group.position.x, h.group.position.z, 0, 0.6, 0.6, null, false, true); this.rescue.people(inc, put); } }
  // somebody lies there and nobody has rung yet: you can
  ask(input, on) {
    this.html = null; if (!on) return; const f = this.game.focusState; for (const inc of this.list) { if (inc.called || inc.callAt !== Infinity || !inc.hurt?.length) continue; const p = inc.hurt.find((q) => q.down && Math.hypot(q.x - f.x, q.z - f.z) < (this.game.onFoot.active ? 4.5 : 9)); if (!p || inc.t < 1.5) continue; this.html = '<span class="key">E</span> / <span class="key">X</span> call an ambulance (108)'; if (input.consume('event')) { const h = this.game.onFoot.active && this.game.onFoot.human; h?.gesture?.('call', 5); this.rescue.reported(inc); inc.youCalled = true; bus.emit('incident:youCalled', { x: inc.x, z: inc.z }); } return; }
  }
  late() { if (this.html) this.game.hud.setPrompt(this.html); }

  _clear(inc, all = false) {
    const g = this.game;
    // (the officer's skeleton and the crew's freed too: left on the GPU for every incident)
    for (const m of inc.crew || []) m.dispose ? m.dispose() : m.group.removeFromParent(); inc.crew = null;
    inc.point?.release(); this.rescue.clear(inc); const f = g.focusState, near = !all && Math.hypot(inc.x - f.x, inc.z - f.z) < 260;
    for (const r of [...inc.responders]) if (near && r.kind !== 'crane') this.away(r, inc); else r.v.dispose();   /* (they drove off a little way, and were gone; the police jeep where it stood) */
    if (inc.jeep) { g.police.stations.done(inc.jeep); inc.jeep = null; }
    inc.responders = [];
    for (const h of inc.cops || []) h && (h.dispose ? h.dispose() : h.group.removeFromParent()); inc.cops = null; inc.officer = null;
    for (const c of inc.cars) { c.incident = null; g.traffic.remove(c); }   // towed away
    for (const p of inc.watchers || []) if (p.stand?.kind === 'watch' || p.walkTo) { p.stand = null; p.walkTo = null; p.flee = { x: p.x, z: p.z, vx: Math.sin(p.yaw + Math.PI) * 1.3, vz: Math.cos(p.yaw + Math.PI) * 1.3, t: 12 }; p.speed = 1.3; }
    this.list.splice(this.list.indexOf(inc), 1);
    bus.emit('incident:cleared', { x: inc.x, z: inc.z });
  }

  // who drives them, for TrafficDrivers: at the wheel like in any other car. (The jeep's two are out on the road while they're at work)
  cabs() {
    const P = this.game.camera.position, out = [], put = (r, inc) => {
      const b = r.v.renderer?.body, s = r.v.state; if (!b || r.v.gone || (r.kind === 'police' && inc?.cops?.some((h) => h?.group?.parent))) return;
      const c = (r.cab ||= { type: r.v.carId, state: 'drive', drv: { sex: 'm' }, outfit: DRESS[r.kind] }); c.mat = b.matrixWorld; c.x = s.x; c.y = s.y; c.z = s.z; c.steer = s.wheelSteer || 0; c.dist = Math.hypot(s.x - P.x, s.z - P.z); out.push(c);
    }; for (const inc of this.list) for (const r of inc.responders) put(r, inc); for (const r of this.runs) put(r, null); return out;
  }

  // responders: other vehicles (traffic and pedestrians react to them), sirens for the audio
  vehicles() { const out = []; for (const inc of this.list) for (const r of inc.responders) out.push(r.v); for (const r of this.runs) if (!r.c) out.push(r.v); return out; }
  sirenList() {
    const out = [];
    for (const inc of this.list) for (const r of inc.responders) if (!r.arrived) out.push({ id: r.id, position: { x: r.v.state.x, y: 1, z: r.v.state.z }, velocity: { x: r.v.state.vx, y: 0, z: r.v.state.vz }, intensity: 0.5 });
    for (const r of this.runs) if (r.siren) { const s = r.v.state; out.push({ id: r.id, position: { x: s.x, y: 1, z: s.z }, velocity: { x: s.vx, y: 0, z: s.vz }, intensity: 0.5 }); }
    return out;
  }
  clearAll() { for (const inc of [...this.list]) this._clear(inc, true); for (const r of this.runs) { if (r.c) this.game.traffic.remove(r.c); if (r.jeep) this.game.police.stations.done(r.jeep); r.v.dispose(); } this.runs = []; this.html = null; }
}
