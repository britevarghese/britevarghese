// Every car meets an edge: a square-ended block 8 (a drain's slab), 16 (a kerb), 22 (a median) and 35 cm high, straight on with both front wheels, with
// its left wheels only, and slantwise, at 8, 25 and 50 km/h, rolling on its own weight - no browser needed. For each: how far a tyre or the
// bumper goes into the block (never more than a tyre gives), how far a wheel gets from its place in its arch, the biggest jump of the body
// in one picture (1/60 s), what speed it keeps, and what it breaks. Exit code 1 if anything's wrong.
//   node tools/dev/kerb.mjs [--only id,id] [--all]
import * as THREE from 'three';
import { VehiclePhysics } from '../../src/physics/VehiclePhysics.js'; import { seatWheel } from '../../src/vehicles/WheelSeat.js'; import { TRAFFIC_VEHICLES, CARS, tunedParams } from '../../src/vehicles/VehicleCatalog.js';
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null, DT = 1 / 120, bad = [], C = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false };
const all = [...Object.keys(CARS).map((id) => [id, tunedParams(id)]), ...Object.entries(TRAFFIC_VEHICLES).map(([id, d]) => [id, d.params])].filter(([id, p]) => !p.bike && (!only || only.includes(id)));
const q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), up = new THREE.Vector3(); const W = { in: 0, body: 0, travel: 0, jump: 0 }, keep = {};
for (const [id, p] of all) for (const h of [0.08, 0.16, 0.22, 0.35]) for (const how of ['both', 'left', 'slant']) for (const kmh of [8, 25, 50]) {
  const Z0 = 6 + p.length / 2, yaw = how === 'slant' ? 0.5 : 0, inB = (x, z) => z > Z0 && z < Z0 + 14 && (how !== 'left' || x > 0.15), f = (x, z) => (inB(x, z) ? h : 0);
  const v = new VehiclePhysics({ ...p }, { layout: { groundHeight: () => 0, tyreY: (x, z, y, out) => { if (out) out.paved = inB(x, z); return f(x, z); } }, collision: { query: () => [] } }), s = v.s, r = p.wheelRadius || 0.31; v.fine = true; v.place(0, 0, yaw); v.step(DT, C);
  s.vx = Math.sin(yaw) * kmh / 3.6; s.vz = Math.cos(yaw) * kmh / 3.6; let into = 0, body = 0, travel = 0, jump = 0, last = null, v1 = 0, hit = false, did = new Set(); const name = `${id} ${(h * 100).toFixed(0)} cm ${how} at ${kmh}`;
  for (let n = 0; n < 120 * 5; n++) {
    v.step(DT, { ...C, throttle: hit ? 0 : 0.12 }); for (const ev of v.events.splice(0)) { if (ev.type === 'kerb' || ev.type === 'collision') hit = true; if (ev.did) did.add(ev.did); if (ev.type === 'collision') did.add('bumper'); } if (n % 2) continue;
    q.setFromEuler(e.set(-s.pitch, 0, s.roll, 'YXZ')); up.set(0, 1, 0).applyQuaternion(q); const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    v.hubs.forEach((H, i) => {
      seatWheel(v3, q, H.l, r, H.f, s.wheelOff[i]); const flat = s.hurt?.w[i]?.flat ? 0.04 : 0, R = r - flat, hx = s.x + v3.x * cs + v3.z * sn, hz = s.z - v3.x * sn + v3.z * cs, hy = s.y + v3.y; travel = Math.max(travel, Math.abs(v3.clone().sub(new THREE.Vector3(H.l, r, H.f).applyQuaternion(q)).dot(up)));
      // the tyre's round, every 5 degrees of its lower half, against the block
      for (let a = -90; a <= 90; a += 5) { const d = Math.sin(a / 57.3) * R, y = hy - Math.cos(a / 57.3) * R, X = hx + sn * d, Z = hz + cs * d; const g = f(X, Z); if (g > y + 0.001) into = Math.max(into, Math.min(g - y, Math.max(0, Z - Z0) / Math.max(0.3, Math.cos(yaw)), how === 'left' ? Math.max(0, X - 0.15) : 9)); }
    });
    for (const l of [-0.7, 0, 0.7]) { const z = v.under.front.z, X = s.x + sn * z + cs * l * p.hx, Z = s.z + cs * z - sn * l * p.hx, y = s.y + z * Math.sin(s.pitch) + l * p.hx * Math.sin(s.roll) + v.under.front.h; if (f(X, Z) > y) body = Math.max(body, Math.min(f(X, Z) - y, Z - Z0)); }
    if (last !== null) jump = Math.max(jump, Math.abs(s.y - last)); last = s.y; if (hit && !v1 && n % 60 === 0) v1 = Math.hypot(s.vx, s.vz) * 3.6;
  }
  const lv = s.damage; if (into > 0.045) bad.push(`${name}: a tyre ${(into * 100).toFixed(0)} cm in the block`); if (body > 0.05) bad.push(`${name}: the bumper ${(body * 100).toFixed(0)} cm in the block`); if (travel > 0.175) bad.push(`${name}: a wheel ${(travel * 100).toFixed(0)} cm from its place`); if (jump > 0.12) bad.push(`${name}: the body jumps ${(jump * 100).toFixed(0)} cm in a picture`); if (!Number.isFinite(s.x + s.y + s.z)) bad.push(`${name}: lost`);
  if (kmh === 8 && lv > 0.03) bad.push(`${name}: ${(lv * 100).toFixed(0)} % damage at a crawl`); if (h === 0.08 && kmh <= 25 && did.size) bad.push(`${name}: breaks something on a low slab`); if (h === 0.35 && how === 'both' && s.z > Z0 + 1) bad.push(`${name}: climbs 35 cm`);
  W.in = Math.max(W.in, into); W.body = Math.max(W.body, body); W.travel = Math.max(W.travel, travel); W.jump = Math.max(W.jump, jump);
  if (process.argv.includes('--all') || (['bmw_m3_e30', 'dzire', 'thar', 'ksrtc'].includes(id) && how === 'both') || (id === 'dzire' && how !== 'both')) console.log(name.padEnd(38), `keeps ${(hit ? v1 : Math.hypot(s.vx, s.vz) * 3.6).toFixed(0).padStart(2)} km/h, damage ${(lv * 100).toFixed(1).padStart(4)} %, ${[...did].join(' ') || '-'}; in: tyre ${(into * 100).toFixed(1)}, bumper ${(body * 100).toFixed(1)} cm; jump ${(jump * 100).toFixed(1)}; ends ${s.z > Z0 + 1 ? 'on or over it' : 'before it'}`);
}
console.log(`${all.length} vehicles, 36 ways each: a tyre at most ${(W.in * 100).toFixed(1)} cm into the edge, the bumper ${(W.body * 100).toFixed(1)}; a wheel at most ${(W.travel * 100).toFixed(0)} cm from its place, the body at most ${(W.jump * 100).toFixed(0)} cm in a picture`);
console.log(bad.length ? `WRONG (${bad.length}): ` + [...new Set(bad)].slice(0, 16).join('; ') : 'all right'); process.exit(bad.length ? 1 : 0);
