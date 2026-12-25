// How every vehicle rides, against real cars - no browser needed: over a road hump (the Indian standard one, 10 cm high and
// 3.7 m long) at 25 km/h, off a 10 cm kerb, how far it leans per g in a corner, how far it dives per g of braking, the
// body's own rate of bounce, and its times to 60 and 100 km/h, top speed and stopping distance.
//   node tools/dev/ride-metrics.mjs [--only id,id]
import { VehiclePhysics } from '../../src/physics/VehiclePhysics.js';
import { TRAFFIC_VEHICLES, CARS, tunedParams } from '../../src/vehicles/VehicleCatalog.js';
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const DT = 1 / 120, C = (o) => ({ throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false, ...o }), deg = 180 / Math.PI;
const world = (f) => ({ layout: { groundHeight: (x, z) => f(z) }, collision: { query: () => [] } });
const make = (p, f = () => 0, kmh = 0) => { const v = new VehiclePhysics({ ...p }, world(f)); v.place(0, 0, 0); v.step(DT, C({})); v.s.vz = kmh / 3.6; v.s.speed = kmh / 3.6; return v; };
const all = [...Object.keys(CARS).map((id) => [id, tunedParams(id), CARS[id].spec]), ...Object.entries(TRAFFIC_VEHICLES).map(([id, d]) => [id, d.params, d.real])];
for (const [id, p, real] of all) {
  if (only && !only.includes(id)) continue;
  // bounce: set down 5 cm high, count the time between the crossings
  let v = make(p); v.s.y = 0.05; const ys = []; for (let t = 0; t < 4; t += DT) { v.step(DT, C({})); ys.push(v.s.y); }
  const rest = ys[ys.length - 1], cr = []; for (let i = 1; i < ys.length; i++) if ((ys[i - 1] - rest) * (ys[i] - rest) < 0 && Math.abs(ys[i] - ys[i - 1]) > 1e-6) cr.push(i * DT);
  const hz = cr.length > 1 ? 0.5 / (cr[1] - cr[0]) : 0, over = -Math.min(...ys.map((y) => y - rest)) / 0.05;
  // the hump
  const L = 3.7, hump = (z) => (z > 12 && z < 12 + L ? 0.1 * Math.sin(Math.PI * (z - 12) / L) : 0);
  v = make(p, hump, 25); let up = 0, dn = 0, a = 0, pv = 0, pit = 0, still = 0; for (let t = 0; t < 6; t += DT) { v.step(DT, C({ throttle: 0.05 })); const vy = v.vUp; a = Math.max(a, Math.abs(vy - pv) / DT); pv = vy; up = Math.max(up, v.s.y); dn = Math.min(dn, v.s.y); pit = Math.max(pit, Math.abs(v.s.pitch)); if (v.s.z > 12 && (Math.abs(v.s.y) > 0.004 || Math.abs(v.s.pitch) > 0.004)) still = t; }
  const left = still - (12 + L + p.length / 2) / (25 / 3.6);
  // the lean and the dive, per g
  let roll = 0, lat = 0; if (!p.bike) { v = make(p, undefined, 60); for (let t = 0; t < 3; t += DT) { v.step(DT, C({ throttle: 0.35, steer: 0.35 })); if (t > 2) { roll += Math.abs(v.s.roll) * DT; lat += Math.abs(v.ayPrev) / 9.81 * DT; } } }
  v = make(p, undefined, 90); let dive = 0, g = 0; for (let t = 0; t < 1.2; t += DT) { v.step(DT, C({ brake: 1 })); if (t > 0.7) { dive += -v.s.pitch * DT; g += -v.axPrev / 9.81 * DT; } }
  // go and stop
  v = make(p); let t60 = null, t100 = null, t200 = null, top = 0, q = null; const lim = (p.maxSpeed || 40) * 3.6 > 200 ? 80 : 110; for (let t = 0; t < lim; t += DT) { v.step(DT, C({ throttle: 1 })); const k = v.s.speed * 3.6; if (t60 === null && k >= 60) t60 = t; if (t100 === null && k >= 100) t100 = t; if (t200 === null && k >= 200) t200 = t; if (q === null && v.s.z > 402) q = t; top = Math.max(top, k); }
  v = make(p, undefined, 60); const z0 = v.s.z; for (let t = 0; t < 12 && v.s.speed > 0.3; t += DT) v.step(DT, C({ brake: 1 }));
  const n = (x, d = 1) => (x == null ? '-' : x.toFixed(d));
  console.log(id.padEnd(23), `bounce ${n(hz, 2)} Hz, over by ${n(over * 100, 0).padStart(2)}% | hump: up ${n(up * 100, 0)} cm down ${n(-dn * 100, 0)}, ${n(a / 9.81)} g, nose ${n(pit * deg)}°, settled ${n(left)} s after | lean ${lat ? n(roll / lat * deg) : '-'}°/g dive ${n(dive / (g || 1) * deg)}°/g | 0-60 ${n(t60)}${real?.t60 ? ` (${real.t60})` : ''} 0-100 ${n(t100)}${real?.t100 ? ` (${real.t100})` : ''} 0-200 ${n(t200)} 400 m ${n(q)} top ${n(top, 0)}${real?.vmax ? ` (${real.vmax})` : ''} | 60-0 ${n(v.s.z - z0, 0)} m`);
}
