// Each car's own suspension (physics/Suspension.js): the kind its maker built, moving as such a one does, in the physics and
// in the parts drawn under the car (render/Undercarriage.js), which stay joined however the wheels move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const three = new URL('../public/vendor/three/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
  const three = ${JSON.stringify(three)};
  export async function resolve(s, c, next) {
    if (s === 'three') return { url: three + 'three.module.js', shortCircuit: true, format: 'module' };
    if (s.startsWith('three/addons/')) return { url: three + 'addons/' + s.slice(13), shortCircuit: true, format: 'module' };
    const r = await next(s, c);
    return r.url.startsWith(three) ? { ...r, format: 'module' } : r;
  }
  export async function load(u, c, next) { return next(u, u.startsWith(three) ? { ...c, format: 'module' } : c); }`), import.meta.url);

const { SUSPENSION, suspensionOf, beamPath } = await import('../src/physics/Suspension.js');
const { TRUCKS, truckSpec } = await import('../src/physics/trucks.js');
const { Vehicle, PHYS_DT, GRAVITY } = await import('../src/physics/Vehicle.js');
const { surfaceById, SURFACE } = await import('../src/physics/Surfaces.js');

const IDS = Object.keys(TRUCKS), DEG = 180 / Math.PI, IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: 0, winch: 0 };
const road = surfaceById(SURFACE.ROAD), ROAD = { height: () => 0, surfaceAt: () => road };

test('every car has its own, of the kind the real one has', () => {
  assert.deepEqual(Object.keys(SUSPENSION).sort(), [...IDS].sort());
  const kind = (id) => suspensionOf(id).axles.map((a) => (a.kind === 'live' ? a.across?.kind === 'watts' ? 'watts' : a.tube ? 'tube' : a.spring.kind === 'leaf' ? 'leaves' : 'links' : a.kind)).join(' ');
  const real = {
    ranger: 'links leaves', hauler: 'leaves leaves', mule: 'leaves leaves', gecko: 'wishbone links', trekker: 'wishbone watts', shepherd: 'wishbone multilink', drover: 'wishbone multilink', cruiser: 'wishbone links', prado: 'wishbone links',
    bruiser: 'links links', rhino: 'tube tube', thar: 'wishbone links', roxx: 'wishbone watts', wrangler: 'links links', bronco: 'wishbone links', hummer: 'wishbone wishbone', hummerev: 'wishbone wishbone', cybertruck: 'wishbone wishbone', u8: 'wishbone wishbone', gclass: 'links links',
    m4csl: 'strut multilink', amggt: 'wishbone wishbone', c8: 'wishbone wishbone', huracan: 'wishbone wishbone', r8: 'wishbone wishbone', m3e30: 'strut trailing', nsx: 'wishbone wishbone', p930: 'strut trailing', r34: 'multilink multilink', r35: 'wishbone multilink', rx7: 'wishbone multilink', senna: 'wishbone wishbone', sti: 'strut strut', supra: 'wishbone multilink',
  };
  for (const id of IDS) {
    assert.equal(kind(id), real[id], id);
    // (the physics' beam axles are the ones that are, and an anti-roll bar is felt only where there is one, or oil that does its work)
    suspensionOf(id).axles.forEach((a, i) => { const p = TRUCKS[id].axles[i]; assert.equal(!!p.ifs, a.kind !== 'live', `${id} ${i}`); if (!a.bar && !suspensionOf(id).linked && a.spring.kind !== 'leaf') assert.equal(p.swayBar || 0, 0, `${id} ${i}: no bar`); });
  }
  const s = (id, i) => suspensionOf(id).axles[i];
  assert.ok(s('hummer', 0).inboard && s('hummer', 1).geared > 0 && s('rhino', 0).portal && s('cybertruck', 0).spring.kind === 'air' && s('p930', 0).spring.kind === 'torsion');
});

test('a wheel on its arms moves as a real one: leaning in as it rises, its roll centre near the road, never stuck, at any lift', () => {
  for (const id of IDS) for (const lift of TRUCKS[id].road ? [0, 1] : [0, 1, 2, 3]) for (const [i, a] of suspensionOf(id, liftOf(id, lift)).axles.entries()) {
    if (!a.kin) continue;
    let was = null; const up = lift, T = truckSpec(id, { lift }).axles[i];
    for (let d = -T.sag; d <= T.travel - T.sag; d += 0.005) {
      const k = a.kin.at(d), now = [k.dx, k.camber, k.toe, k.s, k.dz];
      assert.ok(now.every(Number.isFinite) && Math.abs(k.dx) < 0.1 && Math.abs(k.camber) * DEG < 14 && Math.abs(k.toe) * DEG < 2, `${id} at ${d.toFixed(3)}, lifted ${up}: ${now.map((x) => x.toFixed(3))}`);
      if (was) assert.ok(Math.abs(k.dx - was[0]) < 0.01 && Math.abs(k.camber - was[1]) * DEG < 1, `${id}: smooth at ${d.toFixed(3)}, lifted ${up}: ${was.map((x) => x.toFixed(3))} > ${now.map((x) => x.toFixed(3))}`);
      was = now;
    }
    if (up) continue;
    const g = -a.kin.gain * DEG / 10, rc = a.kin.rollCentre * 100;
    assert.ok(g > 1 && g < 4.2, `${id}: leans in ${g.toFixed(1)} degrees for 10 cm`); assert.ok(rc > 3 && rc < 17, `${id}: roll centre ${rc.toFixed(0)} cm up`);
  }
});

test('a beam axle: swung a little sideways by its rod, not at all by a Watt\'s linkage or leaves, and steered a little as it twists', () => {
  const o = {};
  for (const id of IDS) for (const a of suspensionOf(id).axles) {
    if (a.kind !== 'live') continue;
    const z = Math.min(a.sag, a.travel - a.sag); beamPath(a, z, z, o); assert.ok(Math.abs(o.dx) < 0.02, id); if (a.across?.kind !== 'rod') assert.equal(o.dx, 0, id);
    beamPath(a, z, -z, o); assert.ok(Math.abs(o.yaw) * DEG < 1, `${id}: ${(o.yaw * DEG).toFixed(2)}`);
    assert.ok(a.rc + a.R > 0.35, `${id}: its roll centre high, by the axle`);
  }
});

/** How much higher a build's lift has the frame over its wheels (m). */
function liftOf(id, lift) { const s = truckSpec(id, { lift }); return Math.max(0, s.raise - s.dR); }

/** Round a steady turn at 0.4 g: how each wheel stands on the road (its lean, rad, + in toward the turn), and the body's. */
function turn(id) {
  const v = new Vehicle(truckSpec(id)); v.place(ROAD, 0, 0, 0); let st = 0.2;
  for (let i = 0; i < 12 / PHYS_DT; i++) v.step(v.speed < 45 / 3.6 ? { ...IDLE, throttle: 0.7 } : IDLE, ROAD);
  for (let i = 0; i < 5 / PHYS_DT; i++) { st = Math.min(1, Math.max(0, st + (0.4 * GRAVITY > Math.abs(v.speed * v.angVel.y) ? 1 : -1) * 0.0003)); v.step({ ...IDLE, throttle: v.speed < 45 / 3.6 ? 0.5 : 0.15, steer: st }, ROAD); }
  return { v, body: Math.asin(v.left.y) * DEG, wheel: v.wheels.map((w) => Math.asin(w.upX * v.left.x + w.upZ * v.left.z) * DEG) };
}

test('round a bend: a beam axle keeps its tyres square on the road, wishbones lean the outer one back upright, a lift lowers nothing', () => {
  // (turning right: the body leans to the left, out of the turn, + here)
  const g = turn('gclass'); assert.ok(Math.abs(g.body) > 2, `leans ${g.body}`); for (const w of g.wheel) assert.ok(Math.abs(w) < Math.abs(g.body) * 0.45, `G 63: a wheel ${w.toFixed(1)} off square`);
  const c = turn('cybertruck'), out = Math.abs(c.wheel[0]), lean = Math.abs(c.body); assert.ok(out < lean * 0.95 && out > lean * 0.4, `Cybertruck: the body leans ${lean.toFixed(1)}, its outer wheel ${out.toFixed(1)}`);
  // (and a sports car's outer wheel, set leaning in, is about upright)
  const m = turn('m4csl'); assert.ok(Math.abs(m.wheel[0]) < 1.6 && Math.abs(m.wheel[0]) < Math.abs(m.wheel[1]), `M4: ${m.wheel.map((x) => x.toFixed(1))}`);
});

test('springs of their own kind: air stiffens as it is squeezed, leaves rub, coils do neither', () => {
  const ax = (id) => new Vehicle(truckSpec(id)).axles;
  assert.ok(ax('cybertruck').every((a) => a.grow > 5e4 && !a.rub)); assert.ok(ax('hauler').every((a) => a.rub > 0.02 && !a.grow)); assert.ok(ax('wrangler').every((a) => !a.rub && !a.grow));
  assert.ok(ax('ranger')[0].rub === 0 && ax('ranger')[1].rub > 0, 'a UAZ Hunter: coils in front, leaves behind');
});

test('KDSS: a Land Cruiser leans no more in a turn for it, and lets its axles twist further over a rock', () => {
  const g = { height: (x, z) => (x > 0 === z > 0 ? 0 : 0.3), surfaceAt: () => road };
  const twist = (linked) => { const v = new Vehicle(truckSpec('cruiser')); v.linked = linked; v.place(g, 0, 0, 0); for (let i = 0; i < 4 / PHYS_DT; i++) v.step({ ...IDLE, handbrake: 1, brake: 1 }, g); return Math.abs(v.axles[0].zL - v.axles[0].zR - v.axles[1].zL + v.axles[1].zR); };
  const a = twist(true), b = twist(false); assert.ok(a > b * 1.1, `twisted ${(a * 100).toFixed(1)} cm with it, ${(b * 100).toFixed(1)} without`);
});

test('what is drawn stays joined: arms to knuckles, tie rods to steering arms, dampers to themselves, twisted, steered and lifted', async () => {
  const { Undercarriage } = await import('../src/render/Undercarriage.js');
  for (const id of IDS) for (const lift of TRUCKS[id].road ? [0, 1] : [0, 3]) {
    const spec = truckSpec(id, { lift }), at = spec.axles.map((a) => ({ y: 0.4 - spec.cgHeight, z: a.z - (spec.cgZ || 0) })), u = new Undercarriage(spec, at, { frame: { x: 0.45, y: 0.5, z0: -2, z1: 2 } }, { uMud: { value: 0 }, uMudTint: { value: null } });
    const G = u.mesh.geometry, n = G.index.count / 3; assert.ok(n > 8000 && n < 40000, `${id}: ${n} triangles`);
    assert.ok(G.attributes.position.array.every(Number.isFinite), id); assert.ok(G.attributes.skinIndex.array.every((i) => i < u.n), id);
    const M = u.skel.boneMatrices, go = (i, p) => { const o = i * 16; return [0, 1, 2].map((k) => M[o + k] * p[0] + M[o + 4 + k] * p[1] + M[o + 8 + k] * p[2] + M[o + 12 + k]); }, off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const lo = spec.axles.map((a) => -a.sag), hi = spec.axles.map((a) => a.travel - a.sag);
    for (const [q, steer] of [[[0, 0, 0, 0], 0], [[hi[0], lo[0], lo[1], hi[1]], 0.5], [[lo[0], hi[0], hi[1], lo[1]], -0.5], [[lo[0], lo[0], lo[1], lo[1]], 0.3], [[hi[0], hi[0], hi[1], hi[1]], 0]]) {
      u.pose(q, steer, steer); assert.ok(u.skel.boneMatrices.subarray(0, u.n * 16).every(Number.isFinite), id);
      for (const b of u.ax) for (const k of [0, 1]) {
        const g = b.g, s = b.side[k], sd = k ? -1 : 1, name = `${id} ${g.front ? 'front' : 'back'} ${k} lift ${lift} at ${q.map((x) => x.toFixed(2))}`;
        if (g.lb) { const p = u.pt(b, sd, g.lb); assert.ok(off(go(s.lo, p), go(s.hub, p)) < 1e-4, `${name}: lower joint`); }
        if (g.ub) { const p = u.pt(b, sd, g.ub); assert.ok(off(go(s.up, p), go(s.hub, p)) < 1e-4, `${name}: upper joint`); }
        // (its arms no longer or shorter: from their pivots on the frame to the joints as they are now)
        if (g.lb) assert.ok(Math.abs(off(go(s.lo, u.pt(b, sd, g.lb)), u.pt(b, sd, g.li)) - Math.hypot(g.lb[0] - g.li[0], g.lb[1] - g.li[1])) < 0.004, `${name}: the lower arm keeps its length`);
        if (g.ub) assert.ok(Math.abs(off(go(s.up, u.pt(b, sd, g.ub)), u.pt(b, sd, g.ui)) - Math.hypot(g.ub[0] - g.ui[0], g.ub[1] - g.ui[1])) < 0.004, `${name}: the upper arm keeps its length`);
        if (b.tie) assert.ok(off(go(s.end, b.tie[k]), go(s.steer, b.tie[k])) < 1e-4, `${name}: tie rod`);
        // the damper: its rod still in its body, and room left in it
        const D = b.damper[k], L = off(D.lo, D.hi), now = off(go(s.low, D.lo), D.hi); if (D.rod) assert.ok(D.rod - now < 0.02 && now < D.rod + D.body + 0.03, `${name}: a damper ${(L * 100).toFixed(0)} cm long at ${(now * 100).toFixed(0)}: rod ${(D.rod * 100).toFixed(0)}, body ${(D.body * 100).toFixed(0)}`);
      }
    }
    u.dispose();
  }
});
