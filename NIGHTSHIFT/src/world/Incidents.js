// Incidents: things that just happen on Kerala's roads, nothing scripted. Now and then two vehicles in the
// traffic somewhere ahead collide; the wrecks block the lane and traffic backs up behind them; people nearby
// gather round to look; somebody calls it in, and an ambulance and a police jeep drive there through the same
// traffic (routed on the real roads), park up with their lights going; a traffic policeman waves the traffic past;
// a recovery truck comes, lifts the wrecks onto its hook and tows them away. Crashes the player causes too.
import * as THREE from 'three';
import { Vehicle } from '../vehicles/Vehicle.js';
import { AIDriver } from '../vehicles/AIDriver.js';
import { TRAFFIC_VEHICLES } from '../vehicles/VehicleCatalog.js';
import { bus } from '../core/EventBus.js';
import { wearHat } from '../story/HeistProps.js';
import { fitTender, fitRecovery, fireHelmet } from '../vehicles/WorkTrucks.js';

const RESPONDERS = [
  { kind: 'ambulance', carId: 'ertiga', paint: '#f4f4f2' },
  { kind: 'police', carId: 'bolero', paint: 'factory' },     // (a Kerala Police jeep: white, lettered, see VehicleRenderer)
  { kind: 'fire', carId: 'truck', paint: '#a80f16', speed: 17 },     // Kerala Fire & Rescue's water tender (WorkTrucks)
  { kind: 'crane', carId: 'truck', paint: '#d99a08', speed: 13 },   // the recovery truck, on the same chassis
];
const FIREMAN = { look: { folk: 'medic' } }, FIREMEN = { top: 0x23305a, bottom: 0x1c2440, role: 'fire' };   // (their dark blue turnout dress)
const KHAKI = { top: 0xa08a5a, bottom: 0x8c7a52, role: 'police' };

export class Incidents {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.t = 50 + Math.random() * 70;  // first one a minute or so in
  }

  get active() { return this.list.length > 0; }

  update(dt) {
    const g = this.game;
    if (!g.world.kerala || !g.traffic?.renderer) return;
    this.t -= dt;
    if (this.t <= 0 && this.list.length < 2) { this.t = 100 + Math.random() * 140; this.accident(); }
    for (const inc of [...this.list]) this._update(inc, dt);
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
      const inc = { x, z, cars: [a, b], t: 0, callAt: 6 + Math.random() * 10, called: false, responders: [], stay: 70 + Math.random() * 40, cleared: false };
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
    const inc = { x: c.x, z: c.z, cars: [c], t: 0, callAt: 4 + Math.random() * 6, called: false, responders: [], stay: 40 + Math.random() * 20, cleared: false, player: true };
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
  _gather(inc) {
    const P = this.game.peds;
    if (!P) return;
    const near = P.peds.filter((p) => !p.down && !p.fight && p.fy === undefined && !p.stand?.sit && !p.stand?.play && !p.stand?.pray && !p.keeps && !p.shop && !p.who?.child && !p.shove && Math.hypot(p.x - inc.x, p.z - inc.z) < 60).slice(0, 6);   // (not those sitting up in a stadium, at prayer, minding a stall: called out of their seats they came through the air, as high as they'd sat)
    // and people come out of the shops and houses to see
    for (let k = near.length; k < 4; k++) {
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
    inc.watchers = near;
  }

  _out(inc, c) {
    const g = this.game, P = g.peds, D = g.trafficDrivers; if (!D || !P?.spawnOut || !this.game.humans?.ready) return; if (!D.who.get(c)) D.driverOf(c);   /* (nobody had seen them yet: somebody all the same) */ if (!this.game.humans.asked(D.who.get(c)) && (c.askN = (c.askN || 0) + 1) < 5) return; const who = D.leave(c, true), W = g.world, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), s = W.kerala ? -1 : 1, w = (c.spec?.w || 1.8) / 2 + 0.45, x = c.x + cs * s * w, z = c.z - sn * s * w;
    let to = null; for (let k = 0; k < 16 && !to; k++) { const a = c.yaw + s * Math.PI / 2 + (k % 2 ? -1 : 1) * k * 0.2, r = 3 + (k >> 2), q = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r }; if (P.manners?._room?.(q.x, q.z) && !g.traffic.graph?.turnNear?.(q.x, q.z, 1.6)) to = q; } const p = P.spawnOut(x, z, who, to || { x, z }, c); if (p) (inc.watchers ||= []).push(p); else D.back(c, who);   /* (no room for one more on foot just now: at the wheel till there is) */
  }

  _update(inc, dt) {
    const g = this.game;
    inc.t += dt;
    const f = g.focusState, d = Math.hypot(inc.x - f.x, inc.z - f.z);
    // smoke from the front car's bonnet for a while
    if (inc.t < 90 && (inc.wet || 0) < 9 && Math.random() < dt * 6) { const c = inc.cars[0]; g.fx?.smoke?.emit(c.x + Math.sin(c.yaw) * c.spec.l * 0.35, c.y + 1, c.z + Math.cos(c.yaw) * c.spec.l * 0.35, 0.3, 1.2, 0.2, 1.2, 2.5, 3, 0.7); }
    if (!inc.called && inc.t > inc.callAt) { inc.called = true; this._dispatch(inc); bus.emit('incident:reported', { x: inc.x, z: inc.z }); }
    if (inc.todo?.length) this._send(inc);
    // its driver sits there a while, then gets out and stands at the side of the road
    if (!inc.askedD && inc.t > 2 && g.trafficDrivers && g.humans?.ready) { inc.askedD = true; g.humans.want('officer', { sex: 'm', outfit: KHAKI }); for (const i of [0, 1]) g.humans.want(`fireman${i}`, { sex: 'm', outfit: FIREMEN }); for (const c of inc.cars) if (c.manned && c.state === 'wreck' && !c.spec?.bus) { if (!g.trafficDrivers.who.get(c)) g.trafficDrivers.driverOf(c); g.humans.asked(g.trafficDrivers.who.get(c)); } }
    if (inc.t > (inc.outT || 6)) { inc.outT = inc.t + 1.5; for (const c of inc.cars) if (c.manned && c.state === 'wreck' && !c.spec?.bus) this._out(inc, c); }
    for (const r of inc.responders) this._drive(r, inc, dt);
    // the police on scene: an officer out in the road waving the traffic past the wrecks
    const pol = inc.responders.find((r) => r.kind === 'police' && r.arrived);
    if (pol && !inc.officer && !inc.packing && g.humans?.ready) {
      const c = inc.cars[0], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      // (where nothing's coming: he was put down in the lane there and then, and a bus that couldn't stop any more went over him)
      const at = [12, 10.5, 14, 9].map((d) => [inc.x - fx * d, inc.z - fz * d]).find(([x, z]) => this._clearOf(x, z)), h = at && g.humans.manAhead('officer', { shadow: false, outfit: KHAKI });
      if (h) {
        const [x, z] = at;
        h.group.position.set(x, g.world.layout.groundHeight(x, z), z); h.group.rotation.y = c.yaw + Math.PI;
        g.scene.add(h.group); h.play('talk', { hold: true, fade: 0 });
        inc.officer = h;
      }
    }
    if (inc.officer && !inc.packing) { inc.officer.animate(0, dt); if (!inc.officer.busy) inc.officer.play('talk', { hold: true, fade: 0.2 }); }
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
    const onScene = inc.responders.length && inc.responders.every((r) => r.arrived || r.leaving);
    if (onScene) inc.sceneT = (inc.sceneT || 0) + dt;
    if (crane?.arrived && !crane.leaving && (inc.sceneT || 0) > 10) this._tow(inc, crane, dt);
    if (crane?.leaving) {
      this._hook(inc, crane);
      crane.goneT = (crane.goneT || 0) + dt;
      const cd = Math.hypot(crane.v.state.x - f.x, crane.v.state.z - f.z);
      if (crane.goneT > 45 || (crane.goneT > 8 && cd > 160)) this._clear(inc);
      else if (inc.t > 500) this._clear(inc);
      return;
    }
    if ((!crane && (inc.sceneT || 0) > inc.stay) || d > 600 || inc.t > 400) this._clear(inc);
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
      if (!this._aboard(inc, dt)) return;
      // off it goes: anywhere a few hundred metres away
      const L = g.world.layout, from = L.nearestNode(s.x, s.z);
      const far = L.nodes.slice(0, g.world.router?.nj ?? L.nodes.length).filter((n) => { const dd = Math.hypot(n.x - s.x, n.z - s.z); return dd > 300 && dd < 600; });
      const to = far[Math.floor(Math.random() * far.length)], ids = from && to ? L.route(from, to) : [];
      if (ids.length > 2) crane.ai.setRoute(ids.map((id) => [L.nodes[id].x, L.nodes[id].z]).slice(1), false, 0);
      crane.ai.mode = 'route'; crane.leaving = true; crane.arrived = false;
      for (const r of inc.responders) if (r !== crane) r.leaving = true;   // (the rest pack up too)
    }
  }

  // The road's clear: the firemen to their engine, the officer to the jeep, and in; nobody drives off before. (They stood there to the last, and the recovery truck drove off through them.) -> true: all in
  _aboard(inc, dt) {
    const g = this.game; inc.packing = true; inc.packT = (inc.packT || 0) + dt; const put = (h) => (h.dispose ? h.dispose() : h.group.removeFromParent()), go = (h, r, i) => {
      const p = h.group.position, s = r?.v.state; if (!s || inc.packT > 22) return true; const P = r.v.physics.p, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = -fz, rz = fx, w = (P.width || 2) / 2 + 0.45, l = P.length || 6; let dx = p.x - s.x, dz = p.z - s.z, a = dx * fx + dz * fz, b = dx * rx + dz * rz; const sd = (h.doorSide ||= inc.packT > 14 && b > 0 ? 1 : -1), at = l * 0.3 - i * 0.9; if (Math.abs(a - at) < 0.35 && Math.abs(b - sd * w) < 0.45) return true;
      // (round the end of it, not through: out to its side first, then along it)
      const tb = sd * (Math.abs(a - at) > 0.6 ? w + 0.35 : w), ta = b * sd < w - 0.1 ? a : at, ex = ta - a, ez = tb - b, L = Math.hypot(ex, ez) || 1, v = 1.7, k = Math.min(L, v * dt) / L, mx = (ex * fx + ez * rx) * k, mz = (ex * fz + ez * rz) * k;
      // (a look before each step: whoever's driving by there is let by first)
      if (g.traffic.cars.some((c) => { if (c.state !== 'drive' && c.state !== 'knocked') return false; const cx = p.x + mx * 8 - c.x, cz = p.z + mz * 8 - c.z; if (Math.abs(cx) > 9 || Math.abs(cz) > 9) return false; const u = Math.sin(c.yaw), n = Math.cos(c.yaw), A = cx * u + cz * n, C = Math.abs(cx * n - cz * u); return C < c.spec.w / 2 + 0.45 && A > -c.spec.l / 2 - 0.4 && A < c.spec.l / 2 + 0.6 + c.v * 0.9; })) { h.animate(0, dt); return false; }
      p.x += mx; p.z += mz; p.y = g.world.layout.groundHeight(p.x, p.z, p.y + 0.6); let q = Math.atan2(mx, mz) - h.group.rotation.y; while (q > Math.PI) q -= 2 * Math.PI; while (q < -Math.PI) q += 2 * Math.PI; h.group.rotation.y += q * Math.min(1, dt * 7); if (!h.packs) { h.packs = true; h.clearAction?.(0.25); } h.animate(v, dt); return false;
    };
    const fire = inc.responders.find((r) => r.kind === 'fire'), pol = inc.responders.find((r) => r.kind === 'police'); if (inc.crew) inc.crew = inc.crew.filter((h, i) => { if (!go(h, fire, i)) return true; put(h); return false; }); if (inc.officer && go(inc.officer, pol, 0)) { put(inc.officer); inc.officer = null; } return !inc.crew?.length && !inc.officer;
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
  _dispatch(inc) {
    const g = this.game, L = g.world.layout, R = g.world.router;
    if (!R) return;
    const goal = L.nearestNode(inc.x, inc.z);
    if (!goal) return;
    // (start nodes 250-450 m away)
    const ring = L.nodes.slice(0, R.nj).filter((n) => { const dd = Math.hypot(n.x - inc.x, n.z - inc.z); return dd > 250 && dd < 450; });
    if (!g.lib.has('truck')) g.lib.load(['truck'], 3);   // (nobody's in the Kerala traffic: fetched the first time it's needed)
    // (who's needed: the police and the recovery truck always; an ambulance if somebody came off a two-wheeler, or it was a hard one; the fire engine where it smokes. All four came to every bump, and filled the street)
    const hurt = inc.player || inc.cars.some((c) => c.spec?.bike) || Math.random() < 0.45, smoke = inc.player ? Math.random() < 0.6 : Math.random() < 0.18; inc.smokes = smoke;
    inc.todo = RESPONDERS.filter((def) => (def.kind !== 'ambulance' || hurt) && (def.kind !== 'fire' || smoke) && TRAFFIC_VEHICLES[def.carId] && (def.carId === 'truck' || g.lib.has(def.carId))).filter((def) => def.kind !== 'police' || !g.police?.stations || (inc.jeep ||= g.police.stations.call(inc.x, inc.z, 9000))).map((def) => ({ def, ring, goal, tries: 0, route: null }));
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
    if (def.kind === 'crane') fitRecovery(v); else if (def.kind === 'fire') fitTender(v);
    const [x0, z0] = route[0], [x1, z1] = route[Math.min(2, route.length - 1)];
    v.place(x0, z0, Math.atan2(x1 - x0, z1 - z0));
    g.scene.add(v.renderer.group);
    const ai = new AIDriver(v, { skill: 0.85, maxSpeed: def.speed || 17 });
    // stop short of the wrecks, at the road's edge, one behind the other (they stood in the middle of the lane, and held up what the wrecks no longer did)
    route.push(...this._bay(inc, route, def.kind, v.p?.width || 2));
    ai.setRoute(route.slice(1), false, 0); // (it starts on the first point)
    v.renderer.sirenOn = def.kind !== 'crane';
    inc.responders.push({ v, ai, kind: def.kind, arrived: false, id: 'resp' + Math.random().toString(36).slice(2, 8) });
  }

  // the last of the way in: along the lane they come by, over to its edge, to a place of one's own behind the wrecks
  _bay(inc, route, kind, w) {
    const T = this.game.traffic, W = this.game.world, end = [inc.x, inc.z], a = route.at(-1), dx = inc.x - a[0], dz = inc.z - a[1], l = Math.hypot(dx, dz) || 1, n = T.graph?.nearest?.(inc.x, inc.z, (q) => { if (q.kind !== 'lane') return false; const A = q.pts[0], B = q.pts.at(-1); return (B[0] - A[0]) * dx + (B[1] - A[1]) * dz > 0; }); if (!n || n.dist > 8 || !W.onCarriageway) return [end];
    const L = n.lane, q = {}, back = { crane: 10, ambulance: 19, fire: 29, police: 38 }[kind] || 14, at = (s, k) => { L.sample(Math.max(0.5, s), q); if (!k) return [q.x, q.z]; let e = 0; for (let u = 0.5; u < 6; u += 0.25) if (!W.onCarriageway(q.x + q.dz * u, q.z - q.dx * u)) { e = u; break; } const o = Math.max(0, e - w / 2 - 0.15); return [q.x + q.dz * o, q.z - q.dx * o]; };
    if (n.s < back + 4) return [end]; const P = []; if (n.s - back > 16) P.push(at(n.s - back - 14, 0)); P.push(at(n.s - back - 5, 1), at(n.s - back, 1)); inc.bays ||= {}; inc.bays[kind] = P.at(-1); return P;
  }

  _drive(r, inc, dt) {
    const g = this.game, v = r.v, s = v.state;
    const d = Math.hypot(inc.x - s.x, inc.z - s.z), bay = inc.bays?.[r.kind];
    if (r.leaving && r.kind !== 'crane') { r.v.renderer.sirenOn = false; }
    if (!r.arrived && !r.leaving && bay ? Math.hypot(bay[0] - s.x, bay[1] - s.z) < 1.6 || (d < 34 && Math.hypot(s.vx, s.vz) < 0.4 && (r.slowT = (r.slowT || 0) + dt) > 4) : !r.arrived && !r.leaving && d < (r.kind === 'ambulance' ? 13 : r.kind === 'crane' ? 11 : r.kind === 'fire' ? 15 : 18)) { r.arrived = true; r.ai.mode = 'park'; }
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
        if (pts.length > 1) { pts.push(...this._bay(inc, pts, r.kind, v.p?.width || 2)); r.ai.setRoute(pts.slice(1), false, 0); }
      }
    }
    // parked up: brake to a stop, then the handbrake (holding the brake at a standstill would reverse)
    if (r.arrived) { const sp = Math.hypot(s.vx, s.vz); v.controls.throttle = 0; v.controls.steer = 0; v.controls.brake = sp > 1 ? 1 : 0; v.controls.handbrake = sp > 1 ? 0 : 1; }
    // (everybody on the road, not the traffic alone: a police jeep and a fire engine on their way to the same accident went through each other at the crossroads)
    else r.ai.update(dt, g.traffic.others(v));
    if (r.ai.needsReset) { r.ai.needsReset = false; g.recoverAI?.(v, r.ai); }
    v.update(dt);
    v.sync(dt, g.camera.position, g.env.state);
  }

  _clear(inc) {
    const g = this.game;
    // (the officer's skeleton and the crew's freed too: left on the GPU for every incident)
    for (const m of inc.crew || []) m.dispose ? m.dispose() : m.group.removeFromParent(); inc.crew = null;
    for (const r of inc.responders) {
      r.v.dispose();
    }
    if (inc.jeep) { g.police.stations.done(inc.jeep); inc.jeep = null; }
    inc.responders = [];
    if (inc.officer) { inc.officer.dispose ? inc.officer.dispose() : inc.officer.group.removeFromParent(); inc.officer = null; }
    for (const c of inc.cars) { c.incident = null; g.traffic.remove(c); }   // towed away
    for (const p of inc.watchers || []) if (p.stand?.kind === 'watch' || p.walkTo) { p.stand = null; p.walkTo = null; p.flee = { x: p.x, z: p.z, vx: Math.sin(p.yaw + Math.PI) * 1.3, vz: Math.cos(p.yaw + Math.PI) * 1.3, t: 12 }; p.speed = 1.3; }
    this.list.splice(this.list.indexOf(inc), 1);
    bus.emit('incident:cleared', { x: inc.x, z: inc.z });
  }

  // responders: other vehicles (traffic and pedestrians react to them), sirens for the audio
  vehicles() { const out = []; for (const inc of this.list) for (const r of inc.responders) out.push(r.v); return out; }
  sirenList() {
    const out = [];
    for (const inc of this.list) for (const r of inc.responders) if (!r.arrived) out.push({ id: r.id, position: { x: r.v.state.x, y: 1, z: r.v.state.z }, velocity: { x: r.v.state.vx, y: 0, z: r.v.state.vz }, intensity: 0.5 });
    return out;
  }
  clearAll() { for (const inc of [...this.list]) this._clear(inc); }
}
