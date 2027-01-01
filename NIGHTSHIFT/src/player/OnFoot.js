// On foot (GTA-style): leave the car with F, walk/sprint around the city, get back in, or take any car
// on the street, including the ones other players left parked (multiplayer). Carjacking a traffic car
// throws the driver out and turns the car into a drivable vehicle; your previous car stays parked
// where you left it (and returns to your garage if you wander far away). The police can chase and arrest you on foot.
import { Pistol } from './Pistol.js';
import { plateFor } from '../vehicles/Plates.js';
import * as THREE from 'three';
import { clamp, damp } from '../core/util.js';
import { Vehicle, FIXED_DT } from '../vehicles/Vehicle.js';
import { CARS, TRAFFIC_VEHICLES, POLICE_CAR, tunedParams } from '../vehicles/VehicleCatalog.js';
import { bus } from '../core/EventBus.js';
import { REPAINT, repaint } from '../vehicles/Repaint.js';
import { nameMesh } from '../vehicles/Names.js';
import { VehicleInteraction, interactionProfile } from '../vehicles/Interaction.js';
import { Footing, STEP } from './Footing.js';
import { overGround } from '../camera/CameraController.js';
import { Ousted } from '../traffic/Ousted.js';

// turn an angle toward a target by at most k (radians, shortest way)
const turn = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -k, k); };
const vehicleWord = (id) => (CARS[id]?.bike || TRAFFIC_VEHICLES[id]?.bike ? 'bike' : 'car');
const WALK = 1.7, RUN = 6.2, RADIUS = 0.34, ENTER_DIST = 3.4;
const _v = new THREE.Vector3();

export function buildCharacter(look = {}) {
  const g = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: look.jacket ?? 0x1d2330, roughness: 0.75 });
  const jeans = new THREE.MeshStandardMaterial({ color: look.jeans ?? 0x2b3547, roughness: 0.85 });
  const skin = new THREE.MeshStandardMaterial({ color: look.skin ?? 0xb58868, roughness: 0.7 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ color: look.hair ?? 0x1a1410, roughness: 0.9 });
  const box = (w, h, d, m, y = 0) => { const geo = new THREE.BoxGeometry(w, h, d); geo.translate(0, y, 0); const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; return mesh; };
  const limb = (w, len, d, m, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(box(w, len, d, m, -len / 2)); g.add(p); return p; };
  const torso = box(0.44, 0.6, 0.24, jacket, 1.2); g.add(torso);
  const neck = box(0.1, 0.08, 0.1, skin, 1.54); g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), skin); head.scale.set(1, 1.18, 1.08); head.position.y = 1.7; head.castShadow = true; g.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair); cap.position.y = 1.73; g.add(cap);
  const hips = box(0.4, 0.14, 0.22, jeans, 0.86); g.add(hips);
  const legL = limb(0.15, 0.84, 0.17, jeans, 0.11, 0.86), legR = limb(0.15, 0.84, 0.17, jeans, -0.11, 0.86);
  for (const l of [legL, legR]) { const s = box(0.15, 0.08, 0.27, shoe, -0.84); s.position.z = 0.05; l.add(s); }
  const armL = limb(0.11, 0.56, 0.12, jacket, 0.29, 1.47), armR = limb(0.11, 0.56, 0.12, jacket, -0.29, 1.47);
  for (const a of [armL, armR]) a.add(box(0.09, 0.1, 0.09, skin, -0.61));
  return { group: g, legL, legR, armL, armR, torso, head };
}

export class OnFoot {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.state = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, rpm: 0, onGround: true, pitch: 0, roll: 0 };
    // body.group is a container: the realistic character once the people models have loaded
    // (useHuman), the simple built-in figure until then
    this.box = buildCharacter();
    this.body = { group: new THREE.Group() };
    this.body.group.add(this.box.group);
    this.body.group.visible = false;
    game.scene.add(this.body.group);
    this.camYaw = 0; this.camPitch = 0.18; this.camDist = 4.2;
    this.phase = 0; this.vy = 0;
    this.outs = []; this.taking = null;   // (drivers on their way out of the cars you take; the one being taken)
    this.footing = new Footing(this); this.air = false; this.airT = 0; this.peak = 0; this.jumped = false;   // (off the ground: how long, from how high)
    this.off = 0; this.lastD = 0;   // (how far the body's still behind the step its feet have taken)
    this.camPos = new THREE.Vector3();
    this.parked = [];        // cars left behind (still physical, drawn, collidable)
    this.hp = 100;           // health on foot; heals back to 60 when left alone
    this.hurtT = 99;         // seconds since last hurt
    this.attack = null;      // the punch being thrown
    this.combo = 0;
    this.dead = false;
    this.inter = new VehicleInteraction(game, this); // getting in and out of vehicles, sitting in them
    this.pistol = new Pistol(game, this);
  }

  // ------------------------------------------------------------------ fighting
  // GTA-style melee: tap to jab, keep tapping for jab-cross combos; locks on to the person in front
  _melee(dt, input) {
    const s = this.state, g = this.game, A = this.attack;
    if (A) {
      A.t += dt;
      // lunge into the punch, facing the target
      if (A.target && !A.target.down) { const tx = A.target.x - s.x, tz = A.target.z - s.z; s.yaw = turn(s.yaw, Math.atan2(tx, tz), dt * 14); }
      // step in to reach a target that has staggered back
      const td = A.target && !A.target.down ? Math.hypot(A.target.x - s.x, A.target.z - s.z) : 0;
      const lunge = A.t < A.at ? (td > 1.1 ? Math.min(4, (td - 0.9) / A.at) : 1.4) : 0;
      s.x += Math.sin(s.yaw) * lunge * dt; s.z += Math.cos(s.yaw) * lunge * dt;
      if (!A.done && A.t >= A.at) {
        A.done = true;
        const tgt = A.target && !A.target.down && Math.hypot(A.target.x - s.x, A.target.z - s.z) < 1.9 ? A.target : g.peds?.target(s.x, s.z, s.yaw, 1.5, 0.35);
        if (tgt) {
          const ko = g.peds.damage(tgt, A.dmg * (0.85 + Math.random() * 0.3), s.x, s.z, A.kind);
          g.audio?.playEvent('punch', { intensity: A.kind === 'cross' ? 0.9 : 0.65, position: { x: tgt.x, y: 1.5, z: tgt.z } });
          g.camCtl.addShake(A.kind === 'cross' ? 0.18 : 0.1);
          g.input.rumble?.(0.4, 0.2, 60);
          this.hitStop = 0.05;
          bus.emit('player:punch', { x: tgt.x, z: tgt.z, ko, ped: tgt });
        } else g.audio?.playEvent?.('whoosh', { position: { x: s.x, y: 1.4, z: s.z } });
      }
      if (input.consume('attack') && A.t > A.at * 0.6) A.queued = true;
      if (A.t >= A.len) {
        this.attack = null;
        if (A.queued) this._punch(); else this.combo = 0;
      }
      return true;
    }
    if (input.consume('attack') && !this.knockT && s.onGround !== false) { this._punch(); return true; }
    return false;
  }

  _punch() {
    const s = this.state, g = this.game;
    const kind = this.combo % 2 ? 'cross' : 'jab';
    this.combo++;
    // lock on: the person in front of the character, else in front of the camera
    const target = g.peds?.target(s.x, s.z, s.yaw, 2.4, 0.3) || g.peds?.target(s.x, s.z, this.camYaw, 2.4, 0.5);
    if (target) s.yaw = Math.atan2(target.x - s.x, target.z - s.z);
    this.attack = { kind, t: 0, at: kind === 'jab' ? 0.16 : 0.24, len: kind === 'jab' ? 0.42 : 0.55, dmg: kind === 'jab' ? 16 : 28, target, done: false, queued: false };
    this.human?.play(kind, { rate: 1.45, fade: 0.05 });
  }

  // a blow (or anything else) hurting the player on foot
  damage(amount, fromX, fromZ, kind = 'jab') {
    if (!this.active || this.dead || this.game.cheats?.on.VEERAN) return;
    const s = this.state, g = this.game;
    this.hp = Math.max(0, this.hp - amount); this.hurtT = 0;
    g.fx2.damageFlash = Math.max(g.fx2.damageFlash, 0.35 + amount / 40);
    g.camCtl.addShake(0.15 + amount / 60);
    g.input.rumble?.(0.6, 0.4, 90);
    g.audio?.playEvent('punch', { intensity: 0.5 + amount / 30, position: { x: s.x, y: 1.5, z: s.z } });
    if (this.hp <= 0) { this._die(fromX, fromZ); return; }
    const dx = s.x - fromX, dz = s.z - fromZ, l = Math.hypot(dx, dz) || 1;
    s.vx += dx / l * 1.8; s.vz += dz / l * 1.8;
    this.attack = null; this.combo = 0;
    this.human?.play(kind === 'cross' ? 'hitHead' : 'hit', { rate: 1.3, fade: 0.05 });
    this.stagger = 0.3;
  }

  _die(fromX, fromZ) {
    this.dead = true; this.attack = null;
    this.human?.clearAction(0.05);
    this.human?.play('death', { hold: true, rate: 1.1, fade: 0.08 });
    bus.emit('player:wasted', { x: this.state.x, z: this.state.z, fromX, fromZ });
  }

  heal() { this.hp = 100; this.dead = false; this.hurtT = 99; this.attack = null; this.stagger = 0; this.human?.clearAction(0.1); }

  // swap the built-in figure for the realistic character (people models loaded)
  useHuman() {
    const h = this.game.humans?.create('hero', { shadow: this.game.preset.shadows !== 'off' && this.game.preset.shadows !== 'still' });
    if (!h || this.human) return;
    this.human = h;
    this.box.group.visible = false;
    this.body.group.add(h.group);
    // already at the wheel: sit in the seat
    const v = this.game.player;
    if (!this.active && v && !v.gone && !v.p.bike) this.inter.seatInstant(v);
  }

  // ------------------------------------------------------------------ get out / get in
  exit() {
    const g = this.game, v = g.player, s = v.state;
    if (Math.hypot(s.vx, s.vz) > 8) { g.ui.toast('Slow down to get out', '', 1.5); return false; }
    // getting out like a person (doors, legs, standing up beside the car)
    if (this.human && this.inter.seated === v) {
      const r = this.inter.startExit(v);
      if (r === 'blocked') { g.ui.toast('No room to get out', '', 1.5); return false; }
      if (r) {
        this.active = true; this.car = v;
        this.state.yaw = s.yaw; this.camYaw = s.yaw; this.vy = 0; this.air = false; this.off = 0; this.footing.on = null; this.climb = null; this.state.vx = this.state.vz = 0;
        this.state.y = this._ground(s.x, s.z);
        this.camPos.copy(g.camera.position);
        g.audio?.setEngineOn?.(false);
        document.getElementById('hud')?.classList.add('onfoot');
        bus.emit('player:onfoot', { on: true });
        return true;
      }
    }
    const L = (v.p.width || 1.9) / 2 + 0.55;
    const side = [1, -1].find((k) => this._free(s.x + Math.cos(s.yaw) * L * k, s.z - Math.sin(s.yaw) * L * k)) ?? 1;
    this.state.x = s.x + Math.cos(s.yaw) * L * side; this.state.z = s.z - Math.sin(s.yaw) * L * side;
    this.state.y = this._ground(this.state.x, this.state.z);
    this.state.yaw = s.yaw; this.state.vx = this.state.vz = 0;
    this.camYaw = s.yaw; this.vy = 0; this.air = false; this.off = 0; this.footing.on = null; this.climb = null;
    this.active = true;
    this.body.group.visible = true;
    this.car = v;                     // the car we just left: parked
    v.renderer?.setRider?.(false);    // a bike keeps no rider on it
    v.controls.throttle = 0; v.controls.brake = 0; v.controls.handbrake = 1; v.controls.steer = 0; v.controls.nitro = false;
    this.camPos.copy(g.camera.position);
    g.audio?.setEngineOn?.(false);
    document.getElementById('hud')?.classList.add('onfoot');
    bus.emit('player:onfoot', { on: true });
    // getting out of a car: seated behind the wheel, open the door, swing the legs out, stand up,
    // step clear and push the door shut
    if (this.human && !v.p.bike) {
      const G = this._doorGeo(v, side);
      this.seq = { kind: 'exit', v, side, G, i: -1, t: 0, steps: [
        { dur: 0.4, face: 'fwd', clip: ['sitIdle', { hold: true, fade: 0 }], at: 0.08, door: true },
        { dur: 0.35, face: 'out', to: [G.hx - 0.22, G.seatZ] },
        { dur: 0.95, face: 'out', to: G.entry, clip: ['sitExit', { rate: 1.15, fade: 0.1 }], ease: true },
        { dur: 0.6, face: 'move', to: G.handle, walk: true, skip: true },
        { dur: 0.75, face: 'in', clip: ['interact', { rate: 1.9 }], at: 0.3, door: false, skip: true },
      ] };
      this._place(G.seat[0], G.seat[1]);
      this.state.yaw = s.yaw;
      this._nextStep();
    }
    return true;
  }

  // thrown off a crashed bike: pick yourself up where you landed; the bike lies where it stopped
  bail(x, z, yaw) {
    const g = this.game, v = g.player;
    this.inter.release(); this.inter._detach(); this.body.group.quaternion.identity();
    this.state.x = x; this.state.z = z; this.state.y = this._ground(x, z);
    this.state.yaw = yaw; this.state.vx = this.state.vz = 0; this.state.speed = 0;
    this.camYaw = yaw; this.vy = 0; this.air = false; this.off = 0; this.footing.on = null; this.climb = null;
    this.active = true;
    this.body.group.visible = true;
    this.car = v;
    v.renderer?.setRider?.(false);
    v.controls.throttle = 0; v.controls.brake = 0; v.controls.handbrake = 1; v.controls.steer = 0; v.controls.nitro = false;
    this.camPos.copy(g.camera.position);
    g.audio?.setEngineOn?.(false);
    document.getElementById('hud')?.classList.add('onfoot');
    bus.emit('player:onfoot', { on: true });
    this.human?.play('jumpLand', { rate: 0.55, fade: 0.05 }); // getting up off the tarmac
  }

  // nearest enterable vehicle: our car, a parked car, or a traffic car
  nearestVehicle() {
    const g = this.game, s = this.state;
    let best = null, bd = ENTER_DIST;
    const consider = (kind, ref, x, z, extra = 0) => { const d = Math.hypot(x - s.x, z - s.z) - extra; if (d < bd) { bd = d; best = { kind, ref }; } };
    if (g.player && !g.player.gone) consider('own', g.player, g.player.state.x, g.player.state.z, 0.9);
    for (const v of this.parked) consider('parked', v, v.state.x, v.state.z, 0.9);
    for (const px of g.net?.proxies() || []) if (px.k) consider('remote', px, px.s.x, px.s.z, 0.9);
    // stopped police cruisers and street-rival cars can be taken too
    for (const u of g.police?.units || []) { const vs = u.vehicle.state; if (Math.hypot(vs.vx, vs.vz) < 2) consider('police', u, vs.x, vs.z, 0.9); }
    if (!g.story?.active) for (const r of g.rivals?.rivals || []) { const vs = r.v.state; if (Math.hypot(vs.vx, vs.vz) < 2) consider('rival', r, vs.x, vs.z, 0.9); }
    // (running for one's own car out of the bank, with the police coming: that one, not whichever has stopped beside it)
    const H = g.story?.active?.script, mine = H?.phase === 'escape' && H.car && !H.car.gone && Math.hypot(H.car.state.x - s.x, H.car.state.z - s.z) < 30;
    if (!mine) for (const c of g.traffic?.cars || []) if (TRAFFIC_VEHICLES[c.type]) consider('traffic', c, c.x, c.z, c.spec?.w ? c.spec.w * 0.5 : 0.9);
    if (!mine) for (const c of g._pk || []) if (c.home && !c.home.gone && c.dist < 30 && TRAFFIC_VEHICLES[c.type]) consider('home', c, c.x, c.z, 0.9);   // (standing in its car porch)
    return best;
  }

  enter(target, instant = false) {
    const g = this.game;
    if (this.boat) this.boat.clear();
    this.pistol.holster();
    if (target.kind === 'remote') { g.net.requestTake(target.ref); return false; } // the server hands it over (enterTaken)
    let v;
    if (target.kind === 'own') v = g.player;
    else if (target.kind === 'home') { v = this._fromPorch(target.ref); if (!v) return false; this._park(g.player); }
    else if (target.kind === 'parked') {
      v = target.ref;
      this.parked.splice(this.parked.indexOf(v), 1);
      if (g.player !== v) this._park(g.player);
    } else if (target.kind === 'police' || target.kind === 'rival') {
      v = target.kind === 'police' ? g.police.release(target.ref) : g.rivals.release(target.ref);
      if (!v) return false;
      v.role = 'player'; v.fixedDt = FIXED_DT; v.stolen = true;
      v.controls.throttle = v.controls.brake = v.controls.steer = 0; v.controls.nitro = false;
      if (target.kind === 'police') { g.police?.reportInfraction('carjack', 3); g.ui.toast('Stole a police cruiser', '', 2); }
      else g.ui.toast(`Took ${target.ref.crew?.name || 'the rival'}'s ${CARS[v.carId]?.name || 'car'}`, '', 2);
      this._park(g.player);
    } else {
      v = this._jack(target.ref);
      if (!v) return false;
      this._park(g.player);
    }
    if (this.taking && !this.taking.shown && (instant || !this.human || !this.inter.canUse(v))) this._swap(this.taking);
    if (instant && this.human && this.inter.canUse(v)) {
      // straight into the seat (respawn / release from custody): no walk-up
      this.inter._cancel?.(); this.seq = null;
      this._handover(v); this.inter.seatInstant(v); g.camCtl.snap(v); g.camBlend = null;
      return true;
    }
    if (this.human && this.inter.canUse(v)) {
      if (v !== this.game.player && !this.parked.includes(v) && this.taking?.v !== v) this.parked.push(v); // keep it simulated and drawn meanwhile (somebody's own in the street: once it stands there, _swap)
      v.keep = true;
      this.inter.startEnter(v);
      return true;
    }
    if (this.human) { this._startEnter(v); return true; }
    this._board(v);
    return true;
  }

  // the moment the door shuts behind you: the car is yours (the character stays in the seat, visible;
  // the camera blends over to the driving camera)
  _handover(v) {
    const g = this.game;
    if (v.physics?.down) v.physics.place(v.state.x, v.state.z, v.state.yaw); // a dropped bike picked back up
    const i = this.parked.indexOf(v); if (i >= 0 && v !== g.player) this.parked.splice(i, 1);
    if (v !== g.player && g.player && !this.parked.includes(g.player) && !g.player.gone) this._park(g.player);
    v.keep = false;
    g.player = v;
    v.controls.handbrake = 0;
    this.active = false;
    g.startCameraBlend?.(v);
    g.audio?.setEngineOn?.(true);
    document.getElementById('hud')?.classList.remove('onfoot');
    bus.emit('player:onfoot', { on: false, vehicle: v });
  }

  // walk up to the driver's door (on the side we're standing), open it, step into the opening and sit in
  _startEnter(v) {
    const s = this.state, vs = v.state;
    const lx = Math.cos(vs.yaw), lz = -Math.sin(vs.yaw);
    const side = Math.sign((s.x - vs.x) * lx + (s.z - vs.z) * lz) || 1;
    if (v !== this.game.player && !this.parked.includes(v)) this.parked.push(v); // keep it simulated and drawn meanwhile
    v.keep = true;
    const G = this._doorGeo(v, side);
    this.seq = { kind: 'enter', v, side, G, i: -1, t: 0, steps: v.p.bike ? [] : [
      { dur: 0.9, face: 'in', clip: ['interact', { rate: 1.8 }], at: 0.32, door: true },
      { dur: 0.5, face: 'out', to: G.entry, walk: true },
      { dur: 0.95, face: 'out', to: [G.hx - 0.05, G.seatZ], clip: ['sitEnter', { rate: 1.35, hold: true }], ease: true },
      { dur: 0.45, face: 'fwd', to: G.seat, ease: true },
    ] };
    this.seq.walkTo = v.p.bike ? [0.6, -0.1] : G.handle;
    this.game.hud.setPrompt(null);
  }

  // where the door, the seat and the door handle are, in the car's frame: [out from the centre line
  // towards this side, forward]. Imported cars carry their real hinge; others get a typical layout.
  _doorGeo(v, side) {
    const d = v.renderer?.doors?.[side], half = (v.p.width || 1.9) / 2;
    const hx = d ? Math.abs(d.hinge.x) : half, hz = d ? d.hinge.z : (v.p.length || 4.5) * 0.06 + 0.6, len = d?.len || 1.1;
    const seatZ = hz - len * 0.62;
    return { hx, hz, len, seatZ, door: !!d, seat: [hx - 0.45, seatZ], entry: [hx + 0.3, seatZ], handle: [hx + 0.5, hz - len - 0.14] };
  }

  // car-frame point -> world
  _local(v, side, out, fwd) {
    const vs = v.state, c = Math.cos(vs.yaw), sn = Math.sin(vs.yaw);
    return [vs.x + c * side * out + sn * fwd, vs.z - sn * side * out + c * fwd];
  }
  _place(out, fwd) { const q = this.seq, [x, z] = this._local(q.v, q.side, out, fwd); this.state.x = x; this.state.z = z; }

  _nextStep() {
    const q = this.seq;
    q.i++; q.t = 0; q.fired = false;
    const st = q.steps[q.i];
    if (!st) return false;
    q.from = [this.state.x, this.state.z];
    if (st.clip) this.human.play(st.clip[0], st.clip[1]);
    return true;
  }

  _door(q, open) {
    const v = q.v, g = this.game;
    if (!v.renderer?.setDoor?.(q.side, open)) return;
    const [x, z] = this._local(v, q.side, q.G.hx, q.G.hz - q.G.len / 2);
    const position = { x, y: 0.9, z };
    if (open) g.audio?.playEvent('doorOpen', { position });
    else v.renderer.onDoorShut = () => { v.renderer.onDoorShut = null; g.audio?.playEvent('doorShut', { position }); };
  }

  // take the wheel: the car becomes the player's vehicle
  _board(v) {
    const g = this.game;
    if (v.physics?.down) v.physics.place(v.state.x, v.state.z, v.state.yaw); // pick the crashed bike back up
    const i = this.parked.indexOf(v); if (i >= 0 && v !== g.player) this.parked.splice(i, 1);
    if (v !== g.player && g.player && !this.parked.includes(g.player) && !g.player.gone) this._park(g.player);
    v.keep = false;
    g.player = v;
    v.controls.handbrake = 0;
    v.renderer?.setRider?.(true);
    this.active = false;
    this.body.group.visible = false;
    this.human?.clearAction(0);
    g.camCtl.snap(v);
    g.audio?.setEngineOn?.(true);
    document.getElementById('hud')?.classList.remove('onfoot');
    bus.emit('player:onfoot', { on: false, vehicle: v });
  }

  // scripted get-in / get-out moves (the player has no control meanwhile, except to skip the last,
  // walking-away part of getting out)
  _updateSeq(dt, input) {
    const q = this.seq, s = this.state, v = q.v, vs = v.state;
    let speed = 0;
    const face = (dir, k = 9) => {
      const c = Math.cos(vs.yaw), sn = Math.sin(vs.yaw);
      const out = [c * q.side, -sn * q.side], fwd = [sn, c];
      const d = dir === 'out' ? out : dir === 'in' ? [-out[0], -out[1]] : fwd;
      s.yaw = turn(s.yaw, Math.atan2(d[0], d[1]), dt * k);
    };
    if (q.walkTo) {
      // walk up to the door handle
      const [tx, tz] = this._local(v, q.side, q.walkTo[0], q.walkTo[1]);
      const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
      q.t += dt;
      if (d > 0.12 && q.t < 6) {
        speed = Math.min(d > 3 ? 3.2 : 1.6, d / dt);
        s.x += dx / d * speed * dt; s.z += dz / d * speed * dt;
        s.yaw = turn(s.yaw, Math.atan2(dx, dz), dt * 10);
      } else { q.walkTo = null; if (!this._nextStep()) { this.seq = null; this._board(v); return; } }
    } else {
      const st = q.steps[q.i];
      q.t += dt;
      const ic = input?.controls;
      if (st.skip && ic && Math.hypot((ic.throttle || 0) - (ic.brake || 0), ic.steer || 0) > 0.3) {
        // the player wants to go: let go of the door (it swings shut on its own)
        if (q.G.door) this._door(q, false);
        this.human.clearAction(0.15); this.seq = null; return;
      }
      if (st.at !== undefined && !q.fired && q.t >= st.at) { q.fired = true; this._door(q, st.door); }
      if (st.to) {
        const k = Math.min(1, q.t / st.dur), e = st.ease ? k * k * (3 - 2 * k) : k;
        const [tx, tz] = this._local(v, q.side, st.to[0], st.to[1]);
        const nx = q.from[0] + (tx - q.from[0]) * e, nz = q.from[1] + (tz - q.from[1]) * e;
        if (st.walk) speed = Math.hypot(tx - q.from[0], tz - q.from[1]) / st.dur;
        if (st.face === 'move' && Math.hypot(nx - s.x, nz - s.z) > 1e-4) s.yaw = turn(s.yaw, Math.atan2(nx - s.x, nz - s.z), dt * 10);
        s.x = nx; s.z = nz;
      }
      if (st.face !== 'move') face(st.face);
      if (q.t >= st.dur && !this._nextStep()) {
        const done = this.seq; this.seq = null;
        if (done.kind === 'enter') { this._board(v); setTimeout(() => this._door(done, false), 200); }
        return;
      }
    }
    // low cars sit you lower: sink as the hips pass the sill
    const o = (s.x - vs.x) * Math.cos(vs.yaw) * q.side - (s.z - vs.z) * Math.sin(vs.yaw) * q.side;
    const drop = clamp((1.42 - (CARS[v.carId]?.spec?.hgt || 1.42)) * 0.7, 0, 0.2);
    s.y = this._ground(s.x, s.z) - drop * clamp((q.G.hx + 0.1 - o) / 0.45, 0, 1);
    s.vx = s.vz = 0; s.speed = speed;
    this._pose(dt);
  }

  // another player's parked car, handed over by the server: it appears here, we get in
  enterTaken(c, ownerName) {
    const g = this.game;
    if (!this.active) return false;
    const car = CARS[c.car], tv = TRAFFIC_VEHICLES[c.car];
    const def = car || tv || (c.car === 'interceptor' ? POLICE_CAR : TRAFFIC_VEHICLES.sedan);
    const id = car || tv || c.car === 'interceptor' ? c.car : 'sedan';
    if (!g.lib.has(id)) { g.lib.load([id], 1).then(() => this.enterTaken({ ...c, car: id }, ownerName)); return false; }
    const params = car ? tunedParams(id, {}) : { ...def.params };
    const v = new Vehicle({ carId: id, params, world: g.world, lib: g.lib, role: 'player', carType: def.carType, renderOpts: { headlights: g.preset.headlightSpots, shadow: g.preset.shadows !== 'off' && g.preset.shadows !== 'still', lodDistance: 1e9 } });
    v.renderer.applyCustom({ paint: c.paint || '#888888', finish: 'metallic', tint: 0.4, ...(car?.real ? car.look : {}) });
    v.renderer.enableDents?.();
    g.scene.add(v.renderer.group);
    v.place(c.p[0], c.p[2], c.yaw);
    v.stolen = true;
    this._park(g.player);
    g.player = v;
    this.active = false;
    this.body.group.visible = false;
    g.camCtl.snap(v);
    g.audio?.setEngineOn?.(true);
    document.getElementById('hud')?.classList.remove('onfoot');
    g.ui.toast(`Took ${ownerName ? ownerName + "'s" : 'a'} ${def.name || car?.name || 'car'}`, '', 2.5);
    bus.emit('player:onfoot', { on: false, vehicle: v });
    return true;
  }

  _park(v) {
    if (!v || v.gone || this.parked.includes(v)) return;
    v.controls.throttle = 0; v.controls.brake = 0; v.controls.handbrake = 1; v.controls.steer = 0; v.controls.nitro = false;
    this.parked.push(v);
  }

  // turn a traffic car into a drivable vehicle at the same spot; the driver bails out and runs
  // The car in the street one stands beside, made ready as one's own - its close-up model, its paint, its shaders - while
  // one is still walking up to it: made at the press of F it was a stall just when the hand should go to the door
  _prepare(c, dt) {
    const P = this.prep; if (P?.c === c) { if (!P.v && c && (P.t += (this.state.speed || 0) < 3.4 ? dt : 0) > 0.3 && !this.inter.busy)   /* (slowing down by it, not running past: it's a moment's work) */ P.v = this._make(c); else if (P.v && !this.inter.busy) this._ready(P); return; }
    if (P?.v) P.v.dispose(); this.prep = c ? { c, t: 0, v: null } : null;
  }
  // where one sits in it, its cabin, its shaders: a piece a picture, done before the hand is on the door. (All of it at the press of F and as one sat down, the picture stood still for a third of a second and more)
  _ready(J) {
    if (J.ready || J.warm) return; const R = J.v.renderer; if (!J.seat) { J.seat = true; interactionProfile(J.v); return; } if (!J.room) { J.room = R.cabinStep?.() ?? true; return; }
    J.warm = true; const on = () => { J.ready = true; }; Promise.resolve(this.game.warm?.(R.group)).then(on, on);
  }
  // somebody's car being taken: theirs stands there, its driver in it, till yours can be drawn in its place
  _taking(dt) {
    for (let i = this.outs.length - 1; i >= 0; i--) if (!this.outs[i].update(dt)) this.outs.splice(i, 1);
    const J = this.taking; if (!J) return; J.t += dt; const st = this.inter.st; this._ready(J);
    if (!J.shown) { const s = J.v.state, c = J.c; if (Math.hypot(s.x - c.x, s.z - c.z) > 0.02 || Math.abs(s.yaw - c.yaw) > 0.01) this._stand(J.v, c); }   /* (yours is where theirs is, to the centimetre, till it takes its place) */
    if (!J.shown) { if (!(st?.mode === 'enter' && st.v === J.v)) { this.taking = null; J.c.taken = null; const i = this.parked.indexOf(J.v); if (i >= 0) this.parked.splice(i, 1); J.v.dispose(); return; }   /* (walked off again: it's theirs still) */ if (J.ready || J.t > 1.8) this._swap(J); }
    else if (J.ready) this.taking = null;
  }
  // (its drawn body too, at once: the way round it is worked out from that, and it was still where it had been made. One walked straight through the car)
  _stand(v, c) { const g = this.game; v.place(c.x, c.z, c.yaw); v.sync?.(0, g.camera.position, g.env.state); v.renderer.group.updateMatrixWorld(true); }
  _swap(J) {
    const g = this.game, { c, v } = J, def = TRAFFIC_VEHICLES[c.type]; J.shown = true; c.taken = null; if (!this.parked.includes(v) && g.player !== v) this.parked.push(v); g.scene.add(v.renderer.group); v.sync?.(0, g.camera.position, g.env.state);
    const o = Ousted.from(g, c, v); if (o) this.outs.push(o); g.traffic.remove(c);
    // (whoever was at the wheel, and nobody else; who isn't seen getting out is beside it)
    if (!o) { let two = []; g.peds?.spawnFleeing?.(c.x + Math.cos(c.yaw) * 1.6, c.z - Math.sin(c.yaw) * 1.6, this.state.x, this.state.z, g.humans ? c.spec?.bike ? (two = g.trafficRenderer?.riderOf(c, true) || [])[0] : g.trafficDrivers?.leave(c) : null); if (two[1]) g.peds?.spawnFleeing?.(c.x - Math.cos(c.yaw) * 1.5, c.z + Math.sin(c.yaw) * 1.5, this.state.x, this.state.z, two[1]); }
    g.audio?.playEvent('collision', { intensity: 0.15, type: 'light', position: { x: c.x, y: 0.5, z: c.z } });
    g.police?.reportInfraction('carjack', 1, 35); // only if a cop is watching
    g.ui.toast(`Stole a ${def.name}`, '', 2);
    bus.emit('player:carjack', { type: c.type });
  }
  _make(c, opts = {}) {
    const g = this.game, def = TRAFFIC_VEHICLES[c.type];
    if (!def || !g.lib.has(c.type)) return null;
    const v = new Vehicle({ carId: c.type, params: { ...def.params }, world: g.world, lib: g.lib, role: 'player', carType: def.carType, renderOpts: { headlights: g.preset.headlightSpots, shadow: g.preset.shadows !== 'off' && g.preset.shadows !== 'still', lodDistance: 1e9, plate: c.plate ?? plateFor(c.type, c.id), ...opts } });
    // (a vehicle in its own painted livery, an auto, a bus, keeps it: its traffic 'colour' is only an untinted white)
    const col = c.spec?.livery || def.livery ? 'factory' : '#' + new THREE.Color(c.color ?? 0x888888).getHexString();
    // (nor does one whose paint is part of its picture: that is given the colour this one had)
    const own = REPAINT[c.type] && !!c.color;
    v.renderer.applyCustom({ paint: own ? 'factory' : col, finish: 'gloss', wheel: 0, tint: 0.2 });
    if (own) repaint(c.type, Object.values(v.renderer.mats), c.color);
    { const m = nameMesh(c.type, c.name); if (m) v.renderer.body.add(m); }
    { const D = c.dirt, w = g.env?.state.wetness || 0; if (D && v.renderer.grime) v.renderer.grime.uDirt.value.set(D[0] * (1 - w * 0.75), D[1] + w * D[2], w, D[3]); }   // (as dirty as it was)
    v.renderer.enableDents?.();
    return v;
  }
  // somebody's car out of its car porch: no driver to throw out, but whoever sees it will tell
  _fromPorch(c) {
    const g = this.game, def = TRAFFIC_VEHICLES[c.type], v = this._make(c); if (!v) return null; g.scene.add(v.renderer.group); v.place(c.x, c.z, c.yaw); v.stolen = true; if (g.world.takeCar) g.world.takeCar(c.home); else c.home.gone = true; g._pkT = 0; g._pk = g._pk?.filter((q) => q !== c);
    g.audio?.playEvent('collision', { intensity: 0.1, type: 'light', position: { x: c.x, y: 0.5, z: c.z } }); g.police?.reportInfraction('carjack', 1, 35); g.ui.toast(`Stole a ${def.name}`, '', 2); bus.emit('player:carjack', { type: c.type }); return v;
  }
  _jack(c) {
    const g = this.game, def = TRAFFIC_VEHICLES[c.type], crushed = g.trafficRenderer?.crushed?.take(c), v = crushed || (this.prep?.c === c && this.prep.v) || this._make(c); if (!v) return null; const dmg = crushed?.state.damage || 0;
    const P = this.prep; if (P) { if (P.v && P.v !== v) P.v.dispose(); this.prep = null; }
    this._stand(v, c); if (dmg) v.state.damage = dmg;
    v.stolen = true; const J = (this.taking = { ...(P?.v === v ? P : {}), c, v, t: 0, shown: false }); c.taken = v; if (crushed) { J.ready = true; this._swap(J); }
    return v;
  }

  // ------------------------------------------------------------------ movement
  _ground(x, z) { const A = this.game.interiors?.active; if (A) return A.floor; const W = this.game.world, y = this.state.y; return W.footY ? W.footY(x, z, y) : W.layout.groundHeight(x, z, y); }

  // static colliders round a point: the world's, without the building we're inside, plus its walls and furniture
  _statics(x0, z0, x1, z1, tmp) {
    this.game.world.collision.query(x0, z0, x1, z1, tmp);
    const I = this.game.interiors;
    const A = I?.active || I?.ready; if (A?.D) { for (let i = tmp.length - 1; i >= 0; i--) if (A.skip.includes(tmp[i])) tmp.splice(i, 1); for (const c of A.shell) tmp.push(c); for (const c of A.colliders) tmp.push(c); }
    else if (I?.active) { for (let i = tmp.length - 1; i >= 0; i--) if (tmp[i].off) tmp.splice(i, 1); for (const c of I.colliders) tmp.push(c); }
    return tmp;
  }

  // a camera spot clear of walls, poles and trunks, at the camera's own height (a low wall or a counter below it
  // doesn't count)
  _camFree(x, z, y) {
    if (this._carAt(x, z, y)) return false;
    const tmp = this._ctmp || (this._ctmp = []);
    this._statics(x - 0.5, z - 0.5, x + 0.5, z + 0.5, tmp);
    for (const c of tmp) {
      if (c.h < y - 0.25) continue;
      const lx = (x - c.cx) * c.cos - (z - c.cz) * c.sin, lz = (x - c.cx) * c.sin + (z - c.cz) * c.cos;
      if (Math.abs(lx) < c.hx + 0.22 && Math.abs(lz) < c.hz + 0.22) return false;
    }
    return true;
  }

  // a car beside you, below its roof: the camera isn't to go inside it (it pulled in behind you into the car you'd just
  // got out of, the seats seen through its roof)
  _carAt(x, z, y) {
    const g = this.game;
    for (const v of [g.player, ...this.parked]) {
      if (!v || v.gone) continue;
      const vs = v.state;
      if (Math.abs(vs.x - x) > 8 || Math.abs(vs.z - z) > 8) continue;
      const L = v.p.length || 4.5, W = v.p.width || 1.9;
      if (y > (vs.y || 0) + (L > 6 ? 3.2 : 2.0)) continue;   // (an SUV's roof is near two metres up)
      const c = Math.cos(vs.yaw), sn = Math.sin(vs.yaw), lx = (x - vs.x) * c - (z - vs.z) * sn, lz = (x - vs.x) * sn + (z - vs.z) * c;
      if (Math.abs(lx) < W / 2 + 0.15 && Math.abs(lz) < L / 2 + 0.15) return true;
    }
    // (and the traffic and police: a bus pulling in at the stop behind you had the camera inside it)
    for (const v of g.camCtl?.vehicles?.() || []) {
      if (Math.abs(v.x - x) > 8 || Math.abs(v.z - z) > 8 || y > v.y + v.h + 0.1) continue;
      const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), lx = (x - v.x) * c - (z - v.z) * sn, lz = (x - v.x) * sn + (z - v.z) * c;
      if (Math.abs(lx) < v.w / 2 + 0.15 && Math.abs(lz) < v.l / 2 + 0.15) return true;
    }
    return !!g.trains?.on?.size && g.trains.inCoach(x, z, y);
  }

  _free(x, z) {
    const tmp = this._tmp || (this._tmp = []);
    this._statics(x - 0.6, z - 0.6, x + 0.6, z + 0.6, tmp);
    for (const c of tmp) {
      if (c.h < this.state.y + 0.5) continue;
      const lx = (x - c.cx) * c.cos - (z - c.cz) * c.sin, lz = (x - c.cx) * c.sin + (z - c.cz) * c.cos;
      if (Math.abs(lx) < c.hx + RADIUS && Math.abs(lz) < c.hz + RADIUS) return false;
    }
    return true;
  }

  // over a wall (jump at it): a garden wall, a railing, a crash barrier facing you within reach, its top 0.4 to 2 m up
  // and no thicker than a wall, the far side clear (nothing solid, no car, not the river) and not a long drop down
  _climbSpot() {
    const s = this.state, g = this.game;
    if (g.interiors?.active || this.pistol.aim > 0.3) return null;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), tmp = this._tmp || (this._tmp = []);
    this._statics(s.x - 1.5, s.z - 1.5, s.x + 1.5, s.z + 1.5, tmp);
    let best = null;
    for (const c of tmp) {
      const up = c.h - s.y;
      if (c.off || up < 0.4 || up > 2 || (Math.min(c.hx, c.hz) > 0.4 && up > 1.7)) continue;
      // across the wall and along it, in its own frame (local x is (cos, -sin) in the world, local z (sin, cos))
      const thin = c.hx <= c.hz, ht = thin ? c.hx : c.hz, hl = thin ? c.hz : c.hx;
      const lx = (s.x - c.cx) * c.cos - (s.z - c.cz) * c.sin, lz = (s.x - c.cx) * c.sin + (s.z - c.cz) * c.cos;
      const a = thin ? lx : lz, b = thin ? lz : lx, d = Math.abs(a) - ht;
      if (Math.abs(b) > hl - (hl > 0.5 ? 0.15 : 0) || d > 0.75 || d < -0.05 || (best && d >= best.d)) continue;
      const k = -Math.sign(a) || 1, nx = (thin ? c.cos : c.sin) * k, nz = (thin ? -c.sin : c.cos) * k;
      if (fx * nx + fz * nz < 0.6) continue;
      best = { c, d, nx, nz, a: Math.abs(a), ht, hl };
    }
    // a car, stood still or nearly: onto its bonnet, its boot, or from there its roof
    for (const q of this.footing.cars) {
      if (q.bike || q.h >= 2.05 || q.v > 1.5) continue; const dx = s.x - q.x, dz = s.z - q.z, lx = dx * q.cos - dz * q.sin, lz = dx * q.sin + dz * q.cos, side = Math.abs(lx) - q.w / 2 > Math.abs(lz) - q.l / 2, on = this.footing.on?.ref === q.ref;
      const d = on ? 0 : side ? Math.abs(lx) - q.w / 2 : Math.abs(lz) - q.l / 2; if (d > 0.75 || (best && d >= best.d)) continue;
      let x, z, top = null; for (const e of on ? [0.6, 0.8, 1, 1.25] : [d + 0.5]) { x = s.x + fx * e; z = s.z + fz * e; top = this.footing.over(q, x, z); if (top !== null && top - s.y >= 0.3) break; } if (top === null || top - s.y < 0.3 || top - s.y > 1.75) continue;
      return { x0: s.x, z0: s.z, y0: s.y, over: [x, z], top, land: [x, z], ly: top, nx: fx, nz: fz, ht: 0.45, mount: true };
    }
    if (!best) return null;
    const { c, nx, nz, a, ht, hl } = best, top = c.h + 0.03, thin = c.hx <= c.hz;
    // something solid at (x, z) above y + 0.4, other than the wall itself
    const solid = (x, z, y) => {
      this._statics(x - 1, z - 1, x + 1, z + 1, tmp);
      for (const o of tmp) {
        if (o === c || o.h < y + 0.4) continue;
        const lx = (x - o.cx) * o.cos - (z - o.cz) * o.sin, lz = (x - o.cx) * o.sin + (z - o.cz) * o.cos;
        if (Math.abs(lx) < o.hx + RADIUS && Math.abs(lz) < o.hz + RADIUS) return true;
      }
      return false;
    };
    // something wide: up onto it
    if (ht > 0.4) { const on = [s.x + nx * (best.d + 0.42), s.z + nz * (best.d + 0.42)]; return solid(...on, top) ? null : { x0: s.x, z0: s.z, y0: s.y, over: on, top: c.h, land: on, ly: c.h, nx, nz, ht: 0.42, mount: true }; }
    // straight over, or along it a little where the far side's clear (where another garden's wall meets this one, the
    // spot straight across is on it), the step sideways clear on this side too
    for (const sh of [0, 0.5, -0.5, 1, -1]) {
      const x = s.x - nz * sh, z = s.z + nx * sh, over = [x + nx * a, z + nz * a];
      if (Math.abs(thin ? (over[0] - c.cx) * c.sin + (over[1] - c.cz) * c.cos : (over[0] - c.cx) * c.cos - (over[1] - c.cz) * c.sin) > hl - 0.15) continue;
      const land = [over[0] + nx * (ht + RADIUS + 0.25), over[1] + nz * (ht + RADIUS + 0.25)];
      const ly = g.world.footY ? g.world.footY(land[0], land[1], top - 0.3) : g.world.layout.groundHeight(land[0], land[1], top);
      if (ly > top + 0.2 || s.y - ly > 3 || g.world.inWater?.(...land) || this._carAt(land[0], land[1], ly + 0.5)) continue;
      if ((g.traffic?.cars || []).some((t) => Math.abs(t.x - land[0]) < 3 && Math.abs(t.z - land[1]) < 3)) continue;
      // nothing standing on the top or the landing (a house's corner on the wall, the next wall a step behind it)
      if ((sh && (solid(x, z, s.y) || solid(s.x - nz * sh / 2, s.z + nx * sh / 2, s.y))) || solid(...over, top) || solid(...land, ly)) continue;
      return { x0: s.x, z0: s.z, y0: s.y, over, top, land, ly, nx, nz, ht };
    }
    return null;
  }

  // hands on the top, hauled up, a leg over and down the far side; a waist-high one vaulted, quicker
  _climb(q) {
    const s = this.state, up = q.top - q.y0;
    // (run at, a low one is vaulted without stopping)
    const fast = up < 1.15 && !q.mount ? Math.min(1, s.speed / 5) : 0;
    this.climb = { ...q, t: 0, T: (up < 1 ? 0.55 + up * 0.25 : 0.5 + up * 0.42) * (1 - 0.3 * fast), rise: q.mount ? 1 : up < 1 ? 0.45 : 0.6, fast };
    s.vx = 0; s.vz = 0; s.speed = 0; this.vy = 0; this.air = false; this.off = 0; this.footing.on = null;
    s.yaw = Math.atan2(q.nx, q.nz);
    this.human?.play('jumpLoop', { hold: true, fade: 0.12 });
  }

  _updateClimb(dt) {
    const s = this.state, q = this.climb, sm = (x) => x * x * (3 - 2 * x);
    q.t += dt;
    const u = Math.min(1, q.t / q.T);
    if (u < q.rise || q.mount) {
      // up beside the wall, then the feet across onto its top
      const w = u / q.rise, h = sm(Math.max(0, (w - 0.42) / 0.58));
      s.x = q.x0 + (q.over[0] - q.x0) * h; s.z = q.z0 + (q.over[1] - q.z0) * h;
      s.y = q.y0 + (q.top - q.y0) * (w < 0.12 ? 0 : sm((w - 0.12) / 0.88));   // (a moment to take hold)
      s.speed = 0;
    } else {
      // over and down: a little lift off the top, then falling to the landing
      const w = (u - q.rise) / (1 - q.rise);
      s.x = q.over[0] + (q.land[0] - q.over[0]) * w; s.z = q.over[1] + (q.land[1] - q.over[1]) * w;
      s.y = q.top + (q.ly - q.top) * w * w + 0.25 * w * (1 - w);
      s.speed = 1.5;
    }
    s.onGround = false;
    if (u >= 1) {
      this.climb = null; this.human?.clearAction(0.18);
      const go = q.mount ? 0.2 : 0.6 * WALK + q.fast * 3.4;
      s.y = q.ly; s.onGround = true; s.vx = q.nx * go; s.vz = q.nz * go;
      this._rx = s.x; this._rz = s.z;   // (over the wall now: this is the side it's on)
      this.footing.look(); this._resolve();
      if (q.top - q.ly > 0.7) { this.jumped = true; this._land(q.top - q.ly); this.jumped = false; }
    }
    this._pose(dt);
    this.game.hud.setPrompt(null);
  }

  // hands on the edge as the body goes up past them, then the knees up and the feet over
  _climbPose() {
    const h = this.human, q = this.climb, u = Math.min(1, q.t / q.T), w = Math.min(1, u / q.rise), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; if (!h.reach) return;
    const ex = q.over[0] - q.nx * (q.ht + 0.02), ez = q.over[1] - q.nz * (q.ht + 0.02), k = sm(0, 0.22, w) * (1 - sm(0.86, 1, w)) * (u <= q.rise ? 1 : 0);
    // (left is +90 degrees of where they face)
    for (const [side, e] of [['Left', 1], ['Right', -1]]) h.reach(side, ex + q.nz * 0.2 * e + q.nx * 0.05, q.top + 0.03, ez - q.nx * 0.2 * e + q.nz * 0.05, k);
    const over = q.mount ? 0 : (u - q.rise) / (1 - q.rise || 1), tuck = sm(0.3, 0.75, w) * (q.mount ? 1 - sm(0.8, 1, w) : 1 - sm(0.25, 0.8, over));
    h.tuck('Left', 0.3 * tuck, 0.3 * tuck); h.tuck('Right', 0.2 * tuck, 0.04 * tuck);
  }

  // Indoors, three seconds of trying to walk and still within a step of the same spot: is there a way out of here at all? If what's round one is closed (a door come round in front, a cupboard and a wall), one's put at
  // the nearest place that has a way to the door.
  _shutIn(dt) {
    const s = this.state, P = (this._pent ||= { t: 0, x: s.x, z: s.z }); if (Math.hypot(s.x - P.x, s.z - P.z) > 0.75) { P.t = 0; P.x = s.x; P.z = s.z; return; } if ((P.t += dt) < 3) return; P.t = 0;
    const A = this.game.interiors.active, C = this._statics(s.x - 9, s.z - 9, s.x + 9, s.z + 9, []).filter((c) => c.h > s.y + 0.4), G = 0.06, N = 280, H = N >> 1, R = RADIUS - 0.015, at = (k) => [s.x + (k % N - H) * G, s.z + ((k / N | 0) - H) * G], seen = new Int8Array(N * N);
    const free = (k) => { const [x, z] = at(k); for (const c of C) if (Math.abs((x - c.cx) * c.cos - (z - c.cz) * c.sin) < c.hx + R && Math.abs((x - c.cx) * c.sin + (z - c.cz) * c.cos) < c.hz + R) return false; return true; };
    const flood = (k0, m, most) => { const Q = [k0], L = []; seen[k0] = m; while (Q.length && L.length < most) { const k = Q.pop(); L.push(k); for (const d of [1, -1, N, -N]) { const q = k + d, i = q % N; if (q < 0 || q >= N * N || seen[q] || (d === 1 && i === 0) || (d === -1 && i === N - 1)) continue; if (!free(q)) { seen[q] = -1; continue; } seen[q] = m; Q.push(q); } } return L; };
    const here = flood(H * N + H, 1, 800); if (here.length >= 800) return false;   // (3 sq. m and more: room to walk, one's only pushing against something. Six centimetres a step: at twelve the way through a narrow doorway was missed, and whoever pushed against a bathroom's wall was put out through it)
    const c = A.c, w = A.spawn && c ? [c.cx + A.spawn[0] * c.cos + A.spawn[1] * c.sin, c.cz - A.spawn[0] * c.sin + A.spawn[1] * c.cos] : null; if (!w) return false; const k1 = Math.round((w[1] - s.z) / G + H) * N + Math.round((w[0] - s.x) / G + H); if (!(k1 >= 0 && k1 < N * N) || !free(k1) || seen[k1] === 1) return false;
    let best = null, bd = 9; for (const k of flood(k1, 2, N * N)) { const [x, z] = at(k), d = Math.hypot(x - s.x, z - s.z); if (d < bd) { bd = d; best = [x, z]; } } if (!best) return false; s.x = best[0]; s.z = best[1]; s.vx = s.vz = 0; this._rx = undefined; this._pent = null; return true;
  }

  // push the character out of static colliders and vehicles (oriented boxes)
  _resolve() {
    const s = this.state, g = this.game;
    const tmp = this._tmp || (this._tmp = []);
    this._statics(s.x - 1, s.z - 1, s.x + 1, s.z + 1, tmp);
    // (where it was when last pushed clear, if it's come only a step since: a solid thing pushes it back out on that
    // side, not whichever is nearer - shoved by a passing car into a compound wall 0.3 m thick, past its middle, it
    // came out on the far side of it)
    const mem = this._rx !== undefined && Math.hypot(s.x - this._rx, s.z - this._rz) < 1.5, px = this._rx, pz = this._rz;
    const push = (cx, cz, cos, sin, hx, hz, side = false) => {
      const lx = (s.x - cx) * cos - (s.z - cz) * sin, lz = (s.x - cx) * sin + (s.z - cz) * cos;
      const ox = hx + RADIUS - Math.abs(lx), oz = hz + RADIUS - Math.abs(lz);
      if (!(ox > 0 && oz > 0)) return;
      let nx = 0, nz = 0, sx = Math.sign(lx) || 1, sz = Math.sign(lz) || 1;
      if (side && mem) {
        const lx0 = (px - cx) * cos - (pz - cz) * sin, lz0 = (px - cx) * sin + (pz - cz) * cos;
        if (Math.abs(lx0) >= hx) sx = Math.sign(lx0) || sx;
        if (Math.abs(lz0) >= hz) sz = Math.sign(lz0) || sz;
      }
      if (ox < oz) nx = sx * (hx + RADIUS) - lx; else nz = sz * (hz + RADIUS) - lz;
      // back to world space (inverse rotation)
      s.x += nx * cos + nz * sin; s.z += -nx * sin + nz * cos;
    };
    const statics = () => { for (const c of tmp) if (c.h > s.y + 0.4) push(c.cx, c.cz, c.cos, c.sin, c.hx, c.hz, true); };
    statics();
    const F = this.footing, car = (x, z, yaw, w, l, ref) => { const q = F.cars.find((c) => c.ref === ref); if (q && !F.blocks(q, s.x, s.z, s.y)) return; push(x, z, Math.cos(yaw), Math.sin(yaw), w / 2, l / 2); };
    // (not indoors: what goes by in the street knocked one down through the wall of the house)
    const inside = !!g.interiors?.active;
    let hit = false; if (inside) for (const q of g.interiors.active.bodies?.() || []) { const dx = s.x - q.x, dz = s.z - q.z, d = Math.hypot(dx, dz), r = (q.r + RADIUS * 0.8) * (this._shove > 0.9 ? 0.45 : 1); if (d < r && d > 1e-4) { const by = r - d; q.give?.(-dx / d, -dz / d, Math.min(by, 0.03)); s.x += dx / d * by; s.z += dz / d * by; hit = true; } }
// people are as solid as oneself: shoulder to shoulder, not one in the other (a shopkeeper, or anybody standing, could be walked straight through)
    for (const q of g.peds?.peds || []) { const dx = s.x - q.x, dz = s.z - q.z; if (dx > 0.5 || dx < -0.5 || dz > 0.5 || dz < -0.5 || q.down || q.dead || q.gone || Math.abs((q.y ?? s.y) - s.y) > 1.2) continue; const d = Math.hypot(dx, dz), r = this._shove > 0.9 ? 0.2 : 0.42; if (d >= r) continue; hit = true; const a = d > 1e-3 ? dx / d : Math.sin(s.yaw + 2), b = d > 1e-3 ? dz / d : Math.cos(s.yaw + 2); s.x += a * (r - d); s.z += b * (r - d); }
    this._shove = hit ? Math.min(1.6, (this._shove || 0) + 1 / 40) : Math.max(0, (this._shove || 0) - 1 / 90);   // (kept at it: they lean out of the way, and one gets by. Nobody can shut a way for good)
    for (const v of inside ? [] : [g.player, ...this.parked, ...(g.police?.vehicles() || []), ...(g.races?.vehicles() || []), ...(g.rivals?.vehicles() || []), ...(g.net?.proxies() || [])]) {
      if (!v || v.gone) continue; const vs = v.state; if (!(Math.abs(vs.x - s.x) < 8 && Math.abs(vs.z - s.z) < 8)) continue;
      car(vs.x, vs.z, vs.yaw, v.p.width || 1.9, v.p.length || 4.5, v);
    }
    for (const c of (!inside && g.traffic?.cars) || []) {
      if (!(Math.abs(c.x - s.x) < 10 && Math.abs(c.z - s.z) < 10)) continue;
      const w = c.spec?.w || 1.9, l = c.spec?.l || 4.6;
      // moving traffic knocks you aside
      const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw);
      const lx = (s.x - c.x) * cos - (s.z - c.z) * sin, lz = (s.x - c.x) * sin + (s.z - c.z) * cos;
      if (Math.abs(lx) < w / 2 + RADIUS && Math.abs(lz) < l / 2 + RADIUS && (c.v || 0) > 4 && !this.knockT && F.on?.ref !== c && s.y < (c.y || 0) + 0.9) {
        this.knockT = 1.2; this.vy = 3.5;
        const dir = Math.sign(lx) || 1; s.vx = Math.cos(c.yaw) * dir * 6; s.vz = -Math.sin(c.yaw) * dir * 6;
        g.audio?.playEvent('collision', { intensity: 0.35, type: 'light', position: { x: s.x, y: 0.8, z: s.z } });
        g.camCtl.addShake(0.6);
      }
      car(c.x, c.z, c.yaw, w, l, c);
    }
    // (the walls have the last word: a car's push doesn't leave you inside one)
    statics();
    // (no room: where two garden walls meet at a narrow angle each pushed you into the other, deeper at every step, till
    // you came out through one. A step that leaves you further into something than you were isn't taken)
    if (mem) {
      const deep = (x, z) => {
        let d = 0;
        for (const c of tmp) {
          if (c.h <= s.y + 0.4) continue;
          const lx = (x - c.cx) * c.cos - (z - c.cz) * c.sin, lz = (x - c.cx) * c.sin + (z - c.cz) * c.cos;
          d = Math.max(d, Math.min(c.hx + RADIUS - Math.abs(lx), c.hz + RADIUS - Math.abs(lz)));
        }
        return d;
      };
      const d = deep(s.x, s.z);
      if (d > 0.03 && d > deep(px, pz) + 0.001) { s.x = px; s.z = pz; }
    }
    this._rx = s.x; this._rz = s.z;
  }

  // up and down: what's under the feet is stepped onto and off, a kerb, a stair, a low wall; only more than a step down is a fall
  _fall(dt) {
    const s = this.state, F = this.footing, y0 = s.y, gy = F.at(s.x, s.z, s.y), on = F.hit;
    if (this.vy > 0 && !this.air) { this.air = true; this.airT = 0; this.peak = s.y; }
    if (!this.air && gy < s.y - STEP - 0.06) { this.air = true; this.airT = 0; this.peak = s.y; this.vy = 0; this.jumped = false; }
    if (this.air) {
      this.airT += dt; this.vy -= (this.game.cheats?.on.CHANDRAN ? 2 : 9.81) * dt; s.y += this.vy * dt; this.peak = Math.max(this.peak, s.y);
      if (s.y <= gy && (this.vy <= 0 || (gy > s.y + 0.02 && this.airT > 0.12))) { this._land(this.peak - gy); this.off += s.y - gy; s.y = gy; this.vy = 0; this.air = false; this.jumped = false; }
      this.lastD = 0;
    } else {
      s.y = gy; this.vy = 0; const d = gy - y0;
      if (Math.abs(d - this.lastD) > 0.03) this.off = clamp(this.off - (d - this.lastD), -0.5, 0.5); else this.lastD = d;   // (a step, not a slope: the body comes after)
    }
    F.hold(this.air ? null : on); s.onGround = !this.air;
  }
  // down again: a hop's nothing, a jump's a bend of the knees, a drop of two metres takes a moment to get up from
  _land(drop) {
    if (!this.human || (!this.jumped && drop < 0.55)) return; const s = this.state, k = clamp((drop - 0.2) / 1.6, 0.22, 1);
    this.human.play('jumpLand', { rate: drop > 1.6 ? 1.7 : 2.6, fade: 0.06, most: s.speed > 2.5 ? k * 0.6 : k, from: 0.12 });
    if (drop > 2.2 && !this.game.cheats?.on.CHAATTAM && !this.game.cheats?.on.CHANDRAN) { s.vx *= 0.25; s.vz *= 0.25; this.stagger = Math.max(this.stagger || 0, 0.45); }
    this.game.audio?.playFootstep?.(true, { x: s.x, y: s.y, z: s.z });
  }

  update(dt, input) {
    if (this.boat) { this.boat.ride(dt, input); return; } // aboard a boat (kerala/BoatRide.js)
    if (this.onBus) return;                               // on a bus (traffic/Buses.js)
    if (this.inter.busy) { this.inter.update(dt, input); return; }
    if (this.seq) { this._updateSeq(dt, input); return; }
    if (this.climb) { this._updateClimb(dt); return; }
    const s = this.state, g = this.game, ic = input.controls;
    this.hurtT += dt;
    if (this.hurtT > 6 && this.hp < 60 && !this.dead) this.hp = Math.min(60, this.hp + dt * 4);
    if (this.dead && this.pistol.armed) this.pistol.holster();
    if (this.dead) { s.vx = damp(s.vx, 0, 4, dt); s.vz = damp(s.vz, 0, 4, dt); s.speed = 0; this._pose(dt); g.hud.setPrompt(null); return; }
    if (this.stagger > 0) this.stagger -= dt;
    const armed = this.pistol.update(dt, input);       // gun in hand: shooting instead of punching
    const fighting = this.stagger > 0 || (!armed && this._melee(dt, input));
    if (fighting) {
      s.vx = damp(s.vx, 0, 8, dt); s.vz = damp(s.vz, 0, 8, dt);
      s.x += s.vx * dt; s.z += s.vz * dt;
      this.footing.look(); this._resolve(); this._fall(dt);
      s.speed = Math.hypot(s.vx, s.vz);
      this._pose(dt);
      g.hud.setPrompt(null);
      return;
    }
    // camera-relative movement
    const fwdIn = (ic.throttle || 0) - (ic.brake || 0), sideIn = -(ic.steer || 0);
    const mag = Math.min(1, Math.hypot(fwdIn, sideIn));
    const run = ic.nitro;
    let tx = 0, tz = 0;
    if (mag > 0.05 && !this.knockT) {
      const cy = this.camYaw;
      const dx = Math.sin(cy) * fwdIn + Math.cos(cy) * sideIn, dz = Math.cos(cy) * fwdIn - Math.sin(cy) * sideIn;
      const l = Math.hypot(dx, dz) || 1, sp = (run ? RUN : WALK) * mag * (g.cheats?.on.OTTAM ? 2 : 1);
      tx = dx / l * sp; tz = dz / l * sp;
      let d = Math.atan2(dx, dz) - s.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      s.yaw += d * Math.min(1, dt * 12);
    }
    // aiming: face where the crosshair is and walk (strafe) slower
    if (this.pistol.aim > 0.3) {
      tx *= 0.55; tz *= 0.55;
      let d = this.camYaw - s.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      s.yaw += d * Math.min(1, dt * 18);
    }
    // on a car that moves: along with it; too fast, off it
    this.footing.look();
    if (this.footing.carry() > 8 && !this.knockT) { this.footing.hold(null); this.knockT = 0.9; this.vy = 2.2; const a = s.yaw; s.vx = -Math.sin(a) * 2; s.vz = -Math.cos(a) * 2; }
    // (in the air there's nothing to push against: you go where you were going)
    const acc = this.knockT ? 1.5 : this.air ? 2 : 10;
    s.vx = damp(s.vx, tx, acc, dt); s.vz = damp(s.vz, tz, acc, dt);
    s.x += s.vx * dt; s.z += s.vz * dt;
    if (input.consume('jump') && !this.air) {
      const cl = !this.knockT && this._climbSpot();
      if (cl) { this._climb(cl); this._pose(dt); return; }
      this.vy = g.cheats?.on.CHAATTAM ? 11 : 3.6; this.jumped = true;
    }
    // (out of the walls first, and then up or down to what's under the feet: taken where one had tried to go, inside the wall, the height was the garden's
    // behind it, and whoever ran along it had their feet up to 25 cm in the pavement for as long as they did)
    this._resolve(); if (mag > 0.4 && g.interiors?.active) this._shutIn(dt); else this._pent = null;
    this._fall(dt);
    // a shut garden gate swings open for you
    if (!g.interiors?.active && g.world.pushGate?.(s.x, s.z, dt)) g.audio?.playEvent('doorOpen', { intensity: 0.8, position: { x: s.x, y: s.y + 1, z: s.z } });
    if (this.knockT) { this.knockT = Math.max(0, this.knockT - dt); if (!this.knockT) this.knockT = 0; }
    s.speed = Math.hypot(s.vx, s.vz);
    if (this.human) {
      if (this.knockT > 1.1 && !this.human.busy) this.human.play('hit', { rate: 0.8 });
    }
    this._pose(dt);
    // footsteps
    const v = s.speed;
    const step = this.human?.acts?.jog ? Math.floor((this.human.gait || 0) * 2) : Math.floor(this.phase / Math.PI);   // (as each foot comes down)
    if (step !== this.lastStep && v > 0.6 && s.onGround) { this.lastStep = step; g.audio?.playFootstep?.(v > 3, { x: s.x, y: s.y, z: s.z }); }
    // inside a building: the way out
    const I = g.interiors;
    if (I?.active?.D) { g.hud.setPrompt(null); return; }   // (out as one came in: by walking)
    if (I?.active) {
      const out = I.nearExit(s.x, s.z);
      g.hud.setPrompt(out ? 'press <span class="key">F</span> / <span class="key">Y</span> to go outside' : null);
      if (out && input.consume('enter')) I.blink(() => I.leave());
      // (through a door that stands open: just walked out of)
      else if (I.active.open && !I.active.barred && !I.pending && I.beyond(s.x, s.z) > -0.28) I.blink(() => I.leave());
      return;
    }
    // enter a vehicle
    // (a door the story sends one to comes before any car that happens to stand by it: with an Ertiga held up before the bank, F took the Ertiga, and there was no getting in)
    const sent = I?.custom?.size ? I.doorAt(s.x, s.z, s.yaw) : null, to = sent && I.custom.get(sent.c), near = to && (!to.walk || to.walk()) || g.story?.active?.script?.noCar ? null : this.nearestVehicle(); this._prepare(near?.kind === 'traffic' ? near.ref : null, dt);
    const what = { traffic: `steal this ${vehicleWord(near?.ref.type)}`, home: `steal this ${vehicleWord(near?.ref.type)}`, police: 'steal the police car', rival: 'take their car', remote: `take ${g.net?.names.get(near?.ref.owner) || 'their'}'s ${vehicleWord(near?.ref.carId)}` }[near?.kind] || 'get in';
    // or a building: walk up to a wall
    let door = !near && I ? I.doorAt(s.x, s.z, s.yaw) : null; if (door && !I.custom?.get(door.c)) door = null;   // (all others are walked in by: Interiors._come)
    if (door && (this.pistol.armed && !I.custom?.get(door.c) || I.custom?.get(door.c)?.walk?.() === false)) door = null;   // (nobody's asked back into the bank they've just robbed)
    const dWord = door ? (I.custom?.get(door.c)?.word || (door.c.bld.shop ? 'go into the shop' : door.c.bld.kind === 4 ? 'go inside' : door.c.bld.kind === 2 ? 'go into the shed' : 'go into the house')) : '';
    g.hud.setPrompt(near ? `press <span class="key">F</span> / <span class="key">Y</span> to ${g.net?.pendingTake && near.kind === 'remote' ? 'wait...' : what}` : door ? `press <span class="key">F</span> / <span class="key">Y</span> to ${dWord}` : null);
    if (near && input.consume('enter')) this.enter(near);
    else if (door && input.consume('enter')) I.blink(() => I.enter(door));
  }

  // place and animate the body for this frame
  _pose(dt) {
    const s = this.state, b = this.box, v = s.speed;
    this.phase += dt * (v > 3 ? 1.6 + v * 0.95 : 2.2 + v * 2.6);
    const body = this.body.group;
    if (this.human) {
      this.off = Math.abs(this.off) < 0.002 ? 0 : this.off * Math.exp(-dt * 9);
      body.position.set(s.x, s.y + this.off, s.z);
      // (hauling themselves up a wall they lean over it, from the feet)
      let lean = 0; if (this.climb) { const q = this.climb, w = Math.min(1, q.t / q.T / q.rise), o = q.mount ? 0 : Math.max(0, (q.t / q.T - q.rise) / (1 - q.rise)), f = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, up = clamp((q.top - q.y0) / 1.3, 0.35, 1); lean = 0.62 * up * f(0.12, 0.62, w) * (q.mount ? 1 - f(0.72, 1, w) : 1 - f(0.15, 0.95, o)); }
      body.rotation.order = 'YXZ'; body.rotation.set(lean, s.yaw, 0);
      body.updateMatrixWorld(true);
      this.human.animate(v, dt, s.onGround === false && !this.climb);
      if (this.climb) this._climbPose(); else if (s.onGround && !this.inter.busy && !this.seq && !this.game.interiors?.active) { const h = this.human; h.edge = null; h.feet((x, z) => this.footing.at(x, z, s.y, 0.04), s.y, dt);
        // (standing with a foot over an edge higher than that: a little away from it, till both are on the same ground)
        if (h.edge && s.speed < 0.25) { const ex = h.edge.x - s.x, ez = h.edge.z - s.z, l = Math.hypot(ex, ez), m = Math.min(0.02, dt * 0.35); if (l > 0.02 && this._free(s.x - ex / l * 0.12, s.z - ez / l * 0.12)) { s.x -= ex / l * m; s.z -= ez / l * m; } } }
      this.pistol.pose();
    } else {
      const sw = Math.min(1, v / 2) * (v > 3 ? 0.95 : 0.55);
      b.legL.rotation.x = Math.sin(this.phase) * sw; b.legR.rotation.x = -Math.sin(this.phase) * sw;
      b.armL.rotation.x = -Math.sin(this.phase) * sw * 0.8; b.armR.rotation.x = Math.sin(this.phase) * sw * 0.8;
      body.position.set(s.x, s.y + Math.abs(Math.sin(this.phase)) * 0.04 * Math.min(1, v / 2), s.z);
      body.rotation.set(v > 3 ? 0.12 : 0, s.yaw, this.knockT ? Math.sin(this.knockT * 6) * 0.4 : 0);
    }
  }

  // third-person camera: mouse / right stick orbit, eases in behind while walking
  ride(on) { this.onBus = on; this.body.group.visible = !on; if (!on) { this.camPos.set(this.state.x - Math.sin(this.camYaw) * 3, this.state.y + 2, this.state.z - Math.cos(this.camYaw) * 3); } }
  updateCamera(dt, input, cam) {
    if (this.onBus && (this.game.flights?.carry(dt, input, cam) || this.game.trains?.carry(dt, input, cam) || this.game.ferries?.carry(dt, input, cam) || this.game.buses?.carry(dt, input, cam))) return;
    const s = this.state, ic = input.controls;
    if (ic.mouseLook || Math.abs(ic.lookX) > 0.01 || Math.abs(ic.lookY) > 0.01) {
      this.camYaw -= ic.lookX * (ic.mouseLook ? 1 : dt * 3);
      this.camPitch = clamp(this.camPitch + ic.lookY * (ic.mouseLook ? 1 : dt * 2), -0.35, 1.1);
      this.lookIdle = 0;
    } else {
      this.lookIdle = (this.lookIdle || 0) + dt;
      if (this.lookIdle > 1.2 && s.speed > 0.8) { let d = s.yaw - this.camYaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; this.camYaw += d * Math.min(1, dt * 1.6); }
    }
    // aiming: in close over the right shoulder
    const A = this.pistol.aim;
    const inside = this.game.interiors?.active;
    // (looking at oneself with something on, world/Loot.js: [how high, how far]; over once one walks off)
    if (this.look && (s.speed > 0.7 || A > 0.1)) { this.look = null; this.camYaw = s.yaw; } const look = this.look, eye = look ? look[0] : 1.4;
    const dist = look ? look[1] : (inside ? 2.3 : this.camDist * (s.speed > 3 ? 1.15 : 1)) * (1 - 0.55 * A);
    const cp = Math.cos(this.camPitch), fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw), Rx = -fz, Rz = fx;   // the heading, its right
    const tx = s.x - fx * dist * cp, tz = s.z - fz * dist * cp, ty = Math.max(s.y + (look ? 0.25 : 0.4), s.y + (look ? eye : 1.55) + Math.sin(this.camPitch) * dist);
    // not inside a building, nor behind a pole or a tree's trunk: pulled in toward the character at once (the line to
    // it looked along every quarter metre), easing back out once it's clear
    let k = 1;
    const N = Math.max(6, Math.ceil(dist / 0.25));
    for (let i = 1; i <= N; i++) {
      const f = i / N;
      if (!this._camFree(s.x + (tx - s.x) * f, s.z + (tz - s.z) * f, s.y + eye + (ty - s.y - eye) * f)) { k = Math.max(0.2, (i - 1) / N); break; }
    }
    this.camK = k < (this.camK ?? 1) ? k : Math.min(k, (this.camK ?? 1) + dt * 0.9);
    k = this.camK;
    // in close (a room, against a wall) it goes over the right shoulder and looks on past it, so the character
    // doesn't fill the view (aiming: further over, down the sights)
    // (in a room always a little: it is the room one has come to see, not one's own back)
    const near = look ? 0 : Math.max(clamp((2.1 - dist * cp * k) / 1.4, 0, 1), inside ? 0.55 : 0);
    const bx = s.x + (tx - s.x) * k, bz = s.z + (tz - s.z) * k, by = s.y + eye + (ty - s.y - eye) * k + 0.08 * near;
    let sh = Math.max(0.55 * A, (inside ? 0.68 : 0.4) * near);
    // (not into a wall at the side: over the other shoulder, in a room, if there's space there; else closer in. The side kept
    // while it serves)
    if (inside && A < 0.1) { const free = (q) => this._camFree(bx + Rx * q, bz + Rz * q, by), was = this.camSide || 1; if (!free(sh * was) && free(-sh * was)) this.camSide = -was; else this.camSide = was; this.camSh = damp(this.camSh ?? sh, sh * this.camSide, 6, dt); sh = this.camSh; } else { this.camSide = 1; this.camSh = undefined; }
    while (Math.abs(sh) > 0.05 && !this._camFree(bx + Rx * sh, bz + Rz * sh, by)) sh *= 0.5;
    _v.set(bx + Rx * sh, by, bz + Rz * sh);
    if (inside) _v.y = Math.min(_v.y, inside.ceil - 0.18); else if (!this.onBus) _v.y += overGround(this.game.world, _v, s.x, s.y + 1.1, s.z, 0.35);   // (over the ground behind you too, where it rises)
    this.camPos.lerp(_v, 1 - Math.exp(-dt * (10 + 14 * A)));
    cam.position.copy(this.camPos);
    // the view looks past the character along the camera's own heading (the crosshair is the screen centre)
    const ahead = 30 * A + 1.8 * near * (1 - A);
    cam.lookAt(s.x + Rx * sh + fx * ahead, s.y + (look ? eye : 1.45) - Math.sin(this.camPitch) * ahead, s.z + Rz * sh + fz * ahead);
    cam.fov = damp(cam.fov, look ? 40 : A > 0.5 ? 46 : inside ? 66 : s.speed > 3 ? 62 : 58, A > 0.5 ? 8 : 3, dt); cam.near = 0.1;
    cam.updateProjectionMatrix();
  }

  // parked cars: physics (handbrake), visuals; ones far away go back to the garage
  updateParked(dt, camPos, env) {
    this._taking(dt);
    const g = this.game, f = g.focusState;
    for (let i = this.parked.length - 1; i >= 0; i--) {
      const v = this.parked[i];
      if (!v.keep && Math.hypot(v.state.x - f.x, v.state.z - f.z) > 450) { v.dispose(); this.parked.splice(i, 1); continue; }
      v.update(dt); this._pushedAside(v, dt, f);
      v.sync(dt, camPos, env);
    }
  }

  // a car left standing in the road, its driver gone off in another: people push it to the side, as soon as nobody sees it. (Left where one had
  // got out for the pickup at Nedumpoil it shut one lane of the junction, and the town stood for five minutes, oneself in the middle of it)
  _pushedAside(v, dt, f) {
    const g = this.game, W = g.world, s = v.state; if (!W.kerala || this.active || v === g.player || (v.asideT = (v.asideT || 0) + dt) < 8) return; v.asideT = 6.5; if (Math.hypot(s.vx, s.vz) > 0.3 || !W.onCarriageway?.(s.x, s.z, 0.2)) return;
    const C = g.camera.position, d = Math.hypot(s.x - C.x, s.z - C.z), q = g.police?._postSpot?.({ x: s.x, z: s.z }, 0), F = g.traffic; if (!q || Math.hypot(q.x - s.x, q.z - s.z) > 70 || Math.hypot(q.x - f.x, q.z - f.z) < 14) return;
    const seen = (x, z) => F?._inView?.({ x, z, y: s.y }); if (d < 30 || (d < 160 && (seen(s.x, s.z) || seen(q.x, q.z)))) return; v.place(q.x, q.z, q.yaw);
  }

  clearParked() { for (const v of this.parked) v.dispose(); this.parked.length = 0; }
}
