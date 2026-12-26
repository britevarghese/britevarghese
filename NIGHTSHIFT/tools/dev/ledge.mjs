// Can every vehicle get off a ledge by itself? Put down across the edge of a block 16 to 45 cm high (a median, a high pavement, a drain's wall), in every way a car can come
// to sit there - nose over it, tail over it, one side up, slantwise, its belly on a wall between the axles - and then driven as somebody would who's stuck: forward, back, the
// wheel this way and that. No browser.   node tools/dev/ledge.mjs [--only id,id] [--all]   Exit code 1 if more than one in a thousand stays there.
import { VehiclePhysics } from '../../src/physics/VehiclePhysics.js'; import { TRAFFIC_VEHICLES, CARS, tunedParams } from '../../src/vehicles/VehicleCatalog.js';
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null, show = process.argv.includes('--all'), DT = 1 / 60, C = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false }, bad = [];
const all = [...Object.keys(CARS).map((id) => [id, tunedParams(id)]), ...Object.entries(TRAFFIC_VEHICLES).map(([id, d]) => [id, d.params])].filter(([id, p]) => !p.bike && (!only || only.includes(id)));
const SHAPES = { edge: (x, z) => z > 0, wall: (x, z) => Math.abs(z) < 0.2, strip: (x, z) => Math.abs(z) < 0.9 }; let n = 0, slow = 0, far = 0; const why = {};
for (const [id, p] of all) for (const h of [0.16, 0.25, 0.35, 0.45]) for (const [sh, on] of Object.entries(SHAPES)) for (const yaw of [0, 0.5, 1.1, 1.571, 2.3, 3.1416]) for (const at of [-0.35, -0.12, 0.12, 0.35]) {
  const f = (x, z) => (on(x, z) ? h : 0), v = new VehiclePhysics({ ...p }, { layout: { groundHeight: () => 0, tyreY: (x, z, y, out) => { if (out) out.paved = on(x, z); return f(x, z); } }, collision: { query: () => [] } }), s = v.s; v.fine = true;
  // (at: how far along its own length, or across it when it stands along the edge, the edge lies)
  const along = Math.abs(Math.cos(yaw)) > 0.5, d = at * (along ? p.length : v.p.hx * 2); v.place(0, along ? -d * Math.cos(yaw) : d, yaw); let t = 0, got = 0; const x0 = s.x, z0 = s.z; for (let i = 0; i < 40; i++) v.step(DT, C);
  const plan = [[1, 0, 2.5], [-1, 0, 2.5], [1, 1, 2.2], [-1, -1, 2.2], [1, -1, 2.2], [-1, 1, 2.2]];
  for (const [g, st, secs] of plan) { let mv = 1; for (let i = 0; i < secs / DT || (mv > 0.5 && i < 9 / DT); i++) { mv += (Math.hypot(s.vx, s.vz) - mv) * 0.03;   // (as long as it's moving, on that way)
      v.step(DT, { ...C, throttle: g > 0 ? 1 : 0, brake: g < 0 ? 1 : 0, steer: st }); v.events.length = 0; t += DT; got = Math.max(got, Math.hypot(s.x - x0, s.z - z0)); if (got > 6) break; } if (got > 6) break; }
  n++; if (got > 6) slow = Math.max(slow, t); else { bad.push(`${id} ${(h * 100).toFixed(0)} cm ${sh} at ${yaw.toFixed(1)} rad, ${at}: ${got.toFixed(1)} m`); why[id] = (why[id] || 0) + 1; }
}
console.log(`${all.length} vehicles, ${n} ways of sitting on a ledge: ${n - bad.length} away, the slowest after ${slow.toFixed(1)} s`); if (bad.length) console.log('by vehicle', JSON.stringify(why)); if (show) console.log(bad.join('\n')); const wrong = bad.length > n / 1000; console.log(wrong ? `WRONG (${bad.length}): ` + bad.slice(0, 12).join('; ') : `all right${bad.length ? ` (but for ${bad.join('; ')})` : ''}`); process.exit(wrong ? 1 : 0);
