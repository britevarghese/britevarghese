// Vehicle: gameplay entity = VehiclePhysics (state) + optional VehicleRenderer (view).
// Rendering is decoupled: the physics state (VehicleState) can be replicated over the network.
import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { VehicleRenderer } from './VehicleRenderer.js';
import { plateFor } from './Plates.js';

let NEXT_ID = 1;
export const FIXED_DT = 1 / 120;
// the ones that are 4x4s: off the road they go by the off-road simulation (offroad/Rig.js)
const OFF_ROAD = ['thar', 'bolero', 'scorpio', 'suv'];

export class Vehicle {
  constructor({ carId, params, world, lib, render = true, renderOpts = {}, role = 'player', carType = 'sports' }) {
    this.id = NEXT_ID++;
    this.carId = carId;
    this.role = role;
    this.carType = carType;
    this.physics = new VehiclePhysics({ ...params }, world);
    this.controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false };
    // (your own car keeps its number; every other one has its own)
    if (role !== 'player') renderOpts = { plate: plateFor(carId, this.id * 13), ...renderOpts };
    this.renderer = render ? new VehicleRenderer(lib, carId, renderOpts) : null;
    if (this.renderer && world?.layout) this.renderer.ground = (x, z, y) => world.layout.groundHeight(x, z, y);
    // (its springs stand where this model's wheels are)
    if (this.renderer?.wheels?.length >= 2) { this.physics.setHubs(this.renderer.hubs()); this.renderer.rollR = this.physics.p.wheelRadius; if (role === 'player') this.physics.setUnder(this.renderer.under()); }
    this.acc = 0; this.physics.fine = role === 'player'; if (role === 'player' && OFF_ROAD.includes(carId)) this.physics.rigId = carId;
    this.fixedDt = role === 'player' ? FIXED_DT : 1 / 60;
    this.alive = true;
  }
  get state() { return this.physics.s; }
  get p() { return this.physics.p; }
  get position() { return this.physics.s; }
  get speedKmh() { return Math.abs(this.physics.s.speed) * 3.6; }

  /** to a stop, and stay there. The brake pedal is reverse gear once a car stands or rolls back: whoever held it to keep one standing had it drive off backwards (an ambulance through a queue, a police car out of action, racers
   *  past the finish). Rolling on: the brake; standing or rolling back: the handbrake */
  hold() { const s = this.state, c = this.controls, on = s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw) > 1; c.throttle = 0; c.steer = 0; c.nitro = false; c.brake = on ? 1 : 0; c.handbrake = on ? 0 : 1; }
  place(x, z, yaw, y) { this.physics.place(x, z, yaw, y); }

  // the simulation in steps no longer than fixedDt, as many as fill this picture exactly; returns events emitted by physics.
  // (In fixed steps with the rest left over, a picture held now two of them, now three: at 45 a second it juddered)
  update(dt) {
    const t = Math.min(dt, 0.1), n = t > 0 ? Math.max(1, Math.ceil(t / this.fixedDt - 1e-4)) : 0;
    for (let i = 0; i < n; i++) this.physics.step(t / n, this.controls);
    const ev = this.physics.events;
    this.physics.events = [];
    return ev;
  }

  sync(dt, camPos, env) { this.renderer?.sync(this.physics.s, dt, camPos, env); }
  dispose() { this.renderer?.dispose(); this.alive = false; }
}
