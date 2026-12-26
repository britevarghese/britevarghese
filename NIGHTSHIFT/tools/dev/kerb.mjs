// Every car with two wheels up on something: driven with its left side onto a block 12, 20 and 28 cm high, square-ended, at 10, 30 and 50 km/h,
// along it and off its end - no browser needed. For each: how far a wheel gets from its place in its arch (up and down its spring; sideways it
// can't), the biggest jump of the body in one picture (1/60 s), how far it leans, whether it stands level again after. Exit code 1 if anything's wrong.
//   node tools/dev/kerb.mjs [--only id,id]
import * as THREE from 'three';
import { VehiclePhysics } from '../../src/physics/VehiclePhysics.js'; import { seatWheel } from '../../src/vehicles/WheelSeat.js'; import { TRAFFIC_VEHICLES, CARS, tunedParams } from '../../src/vehicles/VehicleCatalog.js';
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null, DT = 1 / 120, bad = [];
const all = [...Object.keys(CARS).map((id) => [id, tunedParams(id)]), ...Object.entries(TRAFFIC_VEHICLES).map(([id, d]) => [id, d.params])].filter(([id, p]) => !p.bike && (!only || only.includes(id)));
const q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), rest = new THREE.Vector3(), up = new THREE.Vector3();
let worst = {}; for (const [id, p] of all) {
  const say = []; for (const h of [0.12, 0.2, 0.28]) for (const kmh of [10, 30, 50]) {
    const f = (x, z) => (x > 0.2 && z > 10 && z < 34 ? h : 0), v = new VehiclePhysics({ ...p }, { layout: { groundHeight: f }, collision: { query: () => [] } }); v.fine = true; v.place(0, 0, 0); v.step(DT, { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false }); const s = v.s;
    let travel = 0, jump = 0, lean = 0, last = null, n = 0, sunk = 0; for (let t = 0; t < 40 / (kmh / 3.6) + 1.5 && s.z < 60; t += DT, n++) {
      s.vx = 0; s.vz = kmh / 3.6; s.yaw = 0; s.x = 0; v.step(DT, { throttle: 0.1, brake: 0, steer: 0, handbrake: 0, nitro: false }); if (n % 2) continue;
      q.setFromEuler(e.set(-s.pitch, 0, s.roll, 'YXZ')); up.set(0, 1, 0).applyQuaternion(q); const r = p.wheelRadius || 0.31;
      v.hubs.forEach((H, i) => { rest.set(H.l, r, H.f).applyQuaternion(q); seatWheel(v3, q, H.l, r, H.f, s.wheelOff[i]); const off = v3.clone().sub(rest), along = off.dot(up); travel = Math.max(travel, Math.abs(along)); if (off.addScaledVector(up, -along).length() > 0.002) bad.push(`${id}: a wheel out of its arch sideways`); sunk = Math.max(sunk, f(s.x + H.l, s.z + H.f) - (s.y + v3.y - r)); });
      if (last !== null) jump = Math.max(jump, Math.abs(s.y - last)); last = s.y; lean = Math.max(lean, Math.abs(s.roll) * 57.3);
    }
    if (travel > 0.175) bad.push(`${id} ${h * 100} cm at ${kmh}: a wheel ${(travel * 100).toFixed(0)} cm from its place`); if (jump > 0.11) bad.push(`${id} ${h * 100} cm at ${kmh}: the body jumps ${(jump * 100).toFixed(0)} cm in a picture`); if (Math.abs(s.roll) > 0.02 || Math.abs(s.y) > 0.05) bad.push(`${id} ${h * 100} cm at ${kmh}: not level after (${s.y.toFixed(2)} m, ${(s.roll * 57.3).toFixed(0)} deg)`); if (sunk > h * 0.8 && kmh < 40) bad.push(`${id} ${h * 100} cm at ${kmh}: a tyre ${(sunk * 100).toFixed(0)} cm in the block`);
    if (h === 0.2 && kmh === 30) say.push(`travel ${(travel * 100).toFixed(0)} cm, jump ${(jump * 100).toFixed(1)}, lean ${lean.toFixed(0)}°, sunk ${(sunk * 100).toFixed(0)}`); worst.travel = Math.max(worst.travel || 0, travel); worst.jump = Math.max(worst.jump || 0, jump);
  }
  if (only || ['m3_e30', 'dzire', 'thar', 'scorpio', 'ksrtc', 'auto', 'lorry'].includes(id)) console.log(id.padEnd(12), '20 cm at 30 km/h:', say.join());
}
console.log(`${all.length} vehicles, 9 ways each: a wheel at most ${(worst.travel * 100).toFixed(0)} cm up or down from its place, the body at most ${(worst.jump * 100).toFixed(0)} cm in a picture`);
console.log(bad.length ? `WRONG (${bad.length}): ` + [...new Set(bad)].slice(0, 14).join('; ') : 'all right'); process.exit(bad.length ? 1 : 0);
