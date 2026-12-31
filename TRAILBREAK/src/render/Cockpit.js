// The cabin of a car whose model came without a finished one (TruckModel builds it into the body), laid out as the real
// car's is (render/CabinLooks.js: its dash's shape, its dials and screens, vents, switches, levers, seats, door panels,
// what each is covered in): a moulded dashboard under the windscreen with live instruments (render/Dials.js), the centre
// stack and console, upholstered seats with their seams, belts and headrests, door cards, carpet, a lined roof. All in
// the design frame (+x left, +y up, +z forward), fitted to what tools/cockpits measured of the car (layout.interior: the
// windscreen's foot and top, the side windows' sill, how far in the doors are) and to where the driver sits (spec.eye)
// and the wheel is. Drawn as one mesh (render/Trim.js), the dials' face and the screen beside it.
import * as THREE from 'three';
import { TrimList, look, CHROME, skin, rbox, pad, through, smooth, trimMaterial } from './Trim.js';
import { Gauges, screenPicture } from './Dials.js';
import { lookOf } from './CabinLooks.js';
import { HIP_AHEAD } from '../physics/trucks.js';

export { Gauges };
const BLACK = look('#17181a'), DARK = look('#0c0d0e', 'gloss', 0.35), RUBBER = look('#1c1d1f', 'plastic', 0.85), clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const cyl = (r0, r1, h, n = 24) => new THREE.CylinderGeometry(r0, r1, h, n), ring = (R, r, n = 32) => new THREE.TorusGeometry(R, r, 8, n);
/** A closed side profile [[z, y], ...] drawn across the car from x0 to x1. */
function profile(points, x0, x1, bevel = 0.01) {
  const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y))), g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, x1 - x0 - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 8 });
  g.rotateY(Math.PI / 2); g.translate(x0 + bevel, 0, 0);
  return g;
}

/**
 * The steering wheel (its own frame: x across, y up the rim, z down the column), as W says (CabinLooks wheel): spokes
 * ('three', 'four', 'two', 'low': three with the bottom one split, 'square': the rim flattened top and bottom), flat (its
 * bottom), rim, spoke, hub (looks), mark (a stripe at the top), stitch, buttons, paddles.
 */
export function cabinWheel(r, W) {
  const T = new TrimList(() => 0.95), n = 72, at = (a) => { let k = 1; const s = Math.sin(a), c = Math.cos(a); if (W.flat && s < -0.8) k = Math.min(1, 0.8 / -s * 1.02); if (W.spokes === 'square') k = Math.min(1, 0.86 / Math.max(0.01, Math.abs(s)), 0.97 / Math.max(0.01, Math.abs(c))) * 1.02; return [Math.cos(a) * r * k, Math.sin(a) * r * k]; };
  const tube = W.thick || 0.0165;
  class Rim extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const [x, y] = at(t * Math.PI * 2); return o.set(x, y, 0); } }
  const rim = new THREE.TubeGeometry(new Rim(), n, tube, 12, true); T.push(W.rim, rim);
  // (perforated where the hands go, a seam between, stitched round the inside of the rim)
  if (W.grip) for (const a0 of [-0.55, Math.PI - 0.55]) { class Arc extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const [x, y] = at(a0 + 1.1 * t); return o.set(x, y, 0); } } T.push(W.grip, new THREE.TubeGeometry(new Arc(), 18, tube * 1.05, 12, false)); }
  if (W.stitch) { const pts = []; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, [x, y] = at(a), l = 1 - tube / r; pts.push({ p: [x * l, y * l, -0.001], n: [-Math.cos(a), -Math.sin(a), 0] }); } T.stitch(look(W.stitch, 'cloth'), pts, 0.0105, [0.006, 0.0022]); }
  if (W.mark) { const [, y] = at(Math.PI / 2); T.add(look(W.mark, 'leather'), rbox(0.02, tube * 2.15, tube * 2.15, 0.004), [0, y, 0]); }
  const hr = W.hubR || 0.062, spoke = (a, w0, w1, l = 1) => {
    // (a flat arm, waisted, dished in from the rim to the boss)
    const [ex, ey] = at(a), R = Math.hypot(ex, ey) * l - tube * 0.5, ca = Math.cos(a), sa = Math.sin(a);
    const f = (u, v) => { const s = hr * 0.7 + (R - hr * 0.7) * v, w = (w0 + (w1 - w0) * v) * (1 - 0.18 * Math.sin(v * Math.PI)) / 2, th = u * Math.PI * 2, x = Math.cos(th) * w, z = 0.02 * (1 - v) + Math.sin(th) * 0.006; return [ca * s - sa * x, sa * s + ca * x, z]; };
    T.push(W.spoke, skin(f, 14, 10));
  };
  const arms = { three: [0, Math.PI, -Math.PI / 2], four: [0.18, Math.PI - 0.18, -0.95, Math.PI + 0.95], two: [-0.12, Math.PI + 0.12], low: [0, Math.PI, -1.35, Math.PI + 1.35], square: [-0.05, Math.PI + 0.05, -1.25, Math.PI + 1.25] }[W.spokes] || [0, Math.PI, -Math.PI / 2];
  arms.forEach((a) => { const across = Math.abs(Math.sin(a)) < 0.4; spoke(a, across ? 0.075 : 0.05, across ? 0.05 : 0.03); });
  // the boss: a padded cushion, its badge
  const hub = skin((u, v) => { const a = u * Math.PI * 2, k = Math.sin(v * Math.PI / 2) ** 0.6, c = Math.cos(a), s = Math.sin(a), e = 0.62; return [Math.sign(c) * Math.abs(c) ** e * hr * 1.12 * k, Math.sign(s) * Math.abs(s) ** e * hr * 0.92 * k - 0.004, 0.022 - 0.038 * Math.sqrt(Math.max(0, 1 - k * k)) - 0.004]; }, 32, 10);
  T.push(W.hub, hub); T.add(W.hub, cyl(hr * 0.9, hr * 0.7, 0.05).rotateX(Math.PI / 2), [0, -0.004, 0.045]);
  T.add(W.badge || CHROME, cyl(0.017, 0.017, 0.004).rotateX(Math.PI / 2), [0, 0, -0.022]); T.add(CHROME, ring(0.0175, 0.0016, 24), [0, 0, -0.023]);
  if (W.buttons) for (const s of [1, -1]) { T.add(DARK, rbox(0.046, 0.034, 0.01, 0.008), [s * (hr + 0.03), 0.004, 0.008]); for (let i = 0; i < 4; i++) T.add(look('#3a3d41', 'gloss', 0.4), rbox(0.015, 0.009, 0.004, 0.002), [s * (hr + 0.03) + (i % 2 ? 0.0095 : -0.0095), 0.004 + (i > 1 ? 0.0075 : -0.0075), 0.002]); }
  if (W.paddles) for (const s of [1, -1]) T.add(look(W.paddles === true ? '#a9adb2' : W.paddles, 'brushed'), rbox(0.055, 0.115, 0.005, 0.002), [s * r * 0.66, 0.012, 0.045], [0, s * 0.25, 0]);
  const g = new THREE.Group(); g.add(T.mesh());
  return g;
}
/** The steering column's shroud and its stalks, in the wheel's frame (it doesn't turn). */
export function cabinColumn(L) {
  const T = new TrimList(() => 0.6), c = skin((u, v) => { const a = u * Math.PI * 2, w = 0.043 + 0.012 * v; return [Math.cos(a) * w * 1.1, Math.sin(a) * w * 0.95 - 0.012, 0.06 + 0.3 * v]; }, 20, 4);
  T.push(L.low, c); T.push(L.low, skin((u, v) => { const a = u * Math.PI * 2, w = 0.043 * v; return [Math.cos(a) * w * 1.1, Math.sin(a) * w * 0.95 - 0.012, 0.06]; }, 20, 3));
  for (const s of [1, -1]) { T.tube(BLACK, [s * 0.035, 0.0, 0.085], [s * 0.15, 0.022, 0.075], 0.0055, 8); T.add(BLACK, rbox(0.045, 0.017, 0.013, 0.005), [s * 0.162, 0.024, 0.074]); }
  return T.mesh();
}

/**
 * Build the cabin: its mesh, the dials' face and the screen into `extra`. I: layout.interior; S: layout.steering; eye:
 * spec.eye; roofAt(x, z): the roof's height there, or null. Returns { gauges, mirror: { position, normal, w, h }, lever:
 * the gear lever's knob, wheel: cabinWheel's looks, look, seat: the driver's (as render/Seats.js has a model's own) }
 * for the game to drive.
 */
export function buildCockpit(I, S, eye, roofAt, extra, spec) {
  // (laid out once for each car, a tenth of a second's work, and kept with it: a change of paint or parts, or a friend in
  // the same car, takes it as it is, its dials its own)
  const key = `${eye}|${S.x},${S.y},${S.z}`;
  if (I.kept?.key !== key) I.kept = { key, ...layOut(I, S, eye, roofAt, spec) };
  const { parts, mirror, lever, look, seat } = I.kept;
  let gauges = null;
  for (const p of parts) {
    const m = p.clone();
    if (p.userData.dials) { gauges = new Gauges(look.dials, spec?.engine?.redline); m.material = new THREE.MeshBasicMaterial({ map: gauges.texture, toneMapped: false, color: 0xd0d0d0 }); }
    extra.push(m);
  }
  return { gauges, mirror: { ...mirror, position: mirror.position.clone(), normal: mirror.normal.clone() }, lever, look, seat };
}

/**
 * How far forward (m) the seats are set on their rails: `reach`, from the backrest at his shoulders to the wheel's hub, as
 * the eyes alone would have it, brought to what arms hold a wheel at with the elbows bent (longer sat upright in a truck);
 * no further than leaves the headrest behind the cab view.
 */
const forward = (reach, low) => clamp(reach - (low ? 0.66 : 0.7), 0, 0.12);

/** The cabin laid out: { parts (its meshes, their geometry shared by every such car), mirror, lever, look }. */
function layOut(I, S, eye, roofAt, spec) {
  const extra = [];
  const L = lookOf(I.look || spec?.style || spec?.id), side = Math.sign(S.x) || 1, dx = S.x, [yC, zC] = I.cowl, [yT, zT] = I.top, [yB, xBelt] = I.belt;
  const xIn = Math.min(xBelt + 0.02, I.doorX - 0.05), floor = I.floorY, D = L.dash, low = !!spec?.road, hip = spec?.hip ?? eye[2] + HIP_AHEAD;
  const zR = I.dashZ ?? Math.min(zC - 0.1, S.z + 0.17), yTop = Math.min(yC + 0.012, S.y + (I.rise ?? D.rise ?? 0.08)), yFace = Math.max(floor + 0.33, yTop - (I.deep ?? D.deep ?? 0.27)), zFire = Math.max(zR + 0.42, Math.min(zC + 0.3, zR + 0.62));
  const T = new TrimList((x, y, z) => (0.3 + 0.7 * smooth(floor + 0.02, yB + 0.04, y)) * (z > zR + 0.015 && y < yTop - 0.05 ? 0.45 : 1) * (z < hip - 0.7 ? 0.8 : 1));

  // (how high the car's own bonnet, wings and scuttle are over a place, render/TruckAssets.js: nothing of the cabin stands out through them. The dash's front corners did,
  // as wide as the cabin where the windscreen's foot is narrower: two black slabs on a sports car's bonnet)
  const lid = I.lid || (() => Infinity), under = (x, y, z) => Math.min(y, Math.max(floor + 0.05, lid(x, z) - 0.018));

  // ---- the dash: moulded across the car; over the instruments it rises in a brow, at the middle it stands out to the
  // stack (turned to the driver in a car that wraps round him), at its ends it runs back into the doors
  const brow = (x) => Math.exp(-(((x - dx) / 0.185) ** 4)) * (D.brow ?? 0.03), wrap = (x) => { const k = x * side; return D.wrap ? -D.wrap * smooth(0.17, -0.12, k) * smooth(-0.32, -0.13, k) : 0; };
  const cols = new Map(), col = (x) => {
    const key = Math.round(x * 2000); if (cols.has(key)) return cols.get(key);
    const k = Math.abs(x) / xIn, b = brow(x), mid = 1 - smooth(0.115, 0.165, Math.abs(x)), out = -(D.stand ?? 0.02) * mid + wrap(x) - (D.curve ?? 0.04) * k ** 4, zc = zC + 0.05 - (I.curve ?? 0.05) * k * k, slab = D.slab ?? 0;
    const f = through([[zc, yC - 0.02], [(zc + zR) / 2, (yC + yTop) / 2 + 0.008], [zR + 0.055, yTop + b * 0.8], [zR + out * 0.6 - b * 0.9, yTop - 0.012 + b * 0.7], [zR + 0.004 + out - b * 0.5 * (1 - slab), yTop - 0.045],
      [zR + 0.012 + out, yTop - 0.1], [zR + 0.016 + out, yTop - 0.15], [zR + 0.03 + out, yFace], [zR + 0.1 + out * 0.5, yFace - 0.06], [zR + 0.28, yFace - 0.075]]);
    cols.set(key, f); return f;
  };
  const dash = (u, v) => { const x = -xIn + 2 * xIn * u, [z, y] = col(x)(v); return [x, z > zR - 0.05 ? under(x, y, z) : y, z]; }, faceZ = (x, y) => { const f = col(x); let lo = 0.36, hi = 0.8; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (f(m)[1] > y) lo = m; else hi = m; } return f((lo + hi) / 2)[0]; };
  const b0 = D.band ? 0.445 : 0.5, b1 = D.band ? (D.bandTo ?? 0.585) : 0.5;
  T.push(D.top, skin(dash, 84, 18, [0, 1], [0, b0])); if (D.band) T.push(D.band, skin(dash, 84, 6, [0, 1], [b0, b1])); T.push(D.low, skin(dash, 84, 16, [0, 1], [b1, 1]));
  if (D.stitch) { const pts = []; for (let i = 0; i <= 90; i++) pts.push({ p: dash(0.03 + 0.94 * i / 90, b0 - 0.055), n: [0, 0.7, -0.7] }); T.stitch(look(D.stitch, 'cloth'), pts); }
  if (D.line) for (const v of [b0, b1]) for (let i = 0; i < 40; i++) T.tube(D.line, dash(i / 40, v), dash((i + 1) / 40, v), 0.0022, 5);
  const onDash = (x, y, off = 0) => [x, y, faceZ(x, y) - off];
  // the glove box's lid, its catch; the airbag's seam over it; a grab rail in front of the passenger in a 4x4
  const px = -side * (xIn * 0.55), gy = (yTop - 0.15 + yFace) / 2 - 0.01;
  T.add(D.low, rbox(Math.min(0.4, xIn * 0.62), Math.max(0.08, yTop - 0.16 - yFace), 0.014, 0.012), onDash(px, gy, -0.001), [-0.1, 0, 0]); T.add(BLACK, rbox(0.07, 0.018, 0.012, 0.005), onDash(px, gy + 0.045, 0.006), [-0.1, 0, 0]);
  if (L.grab) { const gy2 = yTop - 0.075, w = 0.17; const g = [[-w, 0], [-w + 0.025, 0.045], [w - 0.025, 0.045], [w, 0]].map(([a, o]) => [px + a, gy2, faceZ(px + a, gy2) - o]); for (let i = 0; i < 3; i++) T.tube(L.grab, g[i], g[i + 1], 0.0125, 12); for (const p of g) T.add(L.grab, new THREE.SphereGeometry(0.0128, 10, 8), p); }

  // ---- the vents: at the ends of the dash, and in the stack
  const vent = (kind, x, y, s = 1) => {
    const [, , z] = onDash(x, y), P = [x, y, z - 0.003], met = D.ring || L.metal;
    if (kind === 'round' || kind === 'turbine') {
      const R = 0.039 * s; T.add(met, ring(R, 0.0052 * s), [P[0], P[1], P[2] - 0.004]); T.add(DARK, cyl(R, R, 0.004).rotateX(Math.PI / 2), P);
      if (kind === 'turbine') { for (let i = 0; i < 7; i++) T.add(met, rbox(R * 0.86, 0.004, 0.006, 0.001).translate(R * 0.5, 0, 0).rotateZ(i * 0.898), [P[0], P[1], P[2] - 0.005]); T.add(met, new THREE.SphereGeometry(R * 0.24, 14, 10), [P[0], P[1], P[2] - 0.006]); } else { for (const o of [-0.5, 0, 0.5]) T.add(BLACK, rbox(2 * R * Math.sqrt(1 - o * o) * 0.97, 0.0045, 0.012, 0.001), [P[0], P[1] + o * R, P[2] - 0.004], [0.35, 0, 0]); T.add(met, cyl(0.006, 0.006, 0.01, 12).rotateX(Math.PI / 2), [P[0], P[1], P[2] - 0.009]); }
    } else {
      const w = (kind === 'tall' ? 0.055 : 0.105) * s, h = (kind === 'tall' ? 0.095 : 0.05) * s; T.add(met, rbox(w + 0.008, h + 0.008, 0.012, 0.005), [P[0], P[1], P[2] + 0.002], [-0.06, 0, 0]); T.add(DARK, rbox(w, h, 0.012, 0.004), [P[0], P[1], P[2] - 0.001], [-0.06, 0, 0]);
      const n = Math.round(h / 0.0115); for (let i = 0; i < n; i++) T.add(BLACK, rbox(w * 0.97, 0.0032, 0.011, 0.001), [P[0], P[1] + (i + 0.5 - n / 2) * h / n * 0.92, P[2] - 0.005], [0.4, 0, 0]); T.add(met, rbox(0.012, 0.012, 0.008, 0.002), [P[0], P[1], P[2] - 0.011]);
    }
  };
  const ends = L.vents.ends ?? 'slat', ve = L.vents.y ?? 0.085; if (ends) for (const s of [1, -1]) vent(ends, s * (xIn - 0.085), yTop - ve, L.vents.size || 1);

  // ---- the instruments, where the driver sees them through the top of the wheel: in the dash under its brow, or in a pod on it
  const t = (zR - eye[2]) / ((S.z - eye[2]) || 1), sight = eye[1] + (S.y + 0.08 - eye[1]) * t, cw = L.dials.w || 0.31, ch = cw * 0.375, pod = sight + ch / 2 > yTop + 0.012;
  const cy = pod ? Math.min(Math.max(sight, yTop + ch / 2 - 0.02), yC + ch * 0.62) : clamp(sight, yFace + ch / 2 + 0.01, yTop - ch / 2 + 0.004), cz = (pod ? zR + 0.012 : faceZ(dx, cy)) - 0.02, tip = Math.atan2(eye[1] - cy, cz - eye[2]) * 0.85;
  // (none in a car that shows its speed on the screen in the middle)
  if (L.dials.kind !== 'none') {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch)); face.userData.dials = true;
  face.position.set(dx, cy, cz); face.rotation.set(tip, Math.PI, 0); extra.push(face);
  T.add(DARK, rbox(cw + 0.012, ch + 0.012, 0.012, 0.006), [dx, cy, cz + 0.009], [-tip, 0, 0]);
  // (the binnacle: a hood over the dials, deep, closed at its sides, running back into the dash)
  const hood = (u, v) => { const a = Math.PI * (-0.12 + 1.24 * u), w = cw / 2 + 0.016 + 0.012 * v, h = ch / 2 + 0.014 + 0.006 * v, c = Math.cos(a), s = Math.sin(a), e = 0.5; return [dx + Math.sign(c) * Math.abs(c) ** e * w, cy + Math.sign(s) * Math.abs(s) ** e * h, cz - 0.055 + 0.028 * (1 - Math.max(0, s)) + (pod ? 0.17 : 0.1) * v]; };
  T.push(D.top, skin(hood, 40, 6)); T.push(BLACK, skin((u, v) => { const p = hood(u, v), k = 0.955; return [dx + (p[0] - dx) * k, cy + (p[1] - cy) * k, p[2] + 0.002]; }, 40, 3, [0, 1], [0, 0.4]));
  T.push(D.top, skin((u, v) => { const p = hood(u, 0), k = 0.955 + 0.045 * v; return [dx + (p[0] - dx) * k, cy + (p[1] - cy) * k, p[2] + 0.002 * (1 - v) - 0.003 * Math.sin(v * Math.PI)]; }, 40, 3));
  }

  // ---- the centre stack: what the real one has, from the top down (L.stack)
  const chinTop = yFace + 0.03, cTop = floor + (low ? 0.25 : I.tunnel ?? 0.28), sw = L.stackW || 0.235; let y = yTop - 0.028;
  const flat = (o) => { const z = faceZ(0, y) - o; return z; }, row = (h) => { y -= h / 2; const at = y; y -= h / 2 + 0.008; return at; };
  if (L.panel) { const h = Math.max(0.12, y - (yFace - 0.015)); T.add(L.panel, rbox(sw, h, 0.02, 0.012), [0, y - h / 2, faceZ(0, y - h / 2) + 0.003], [-0.07, 0, 0]); }
  const screen = (w, h, at, z, tilt, kind, turn = 0, stand = false) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenPicture(kind, L.accent, Math.round(w / h * 20) / 20)), G = new THREE.Group(); m.rotation.y = Math.PI; m.position.z = -0.0075; G.add(m); G.position.set(0, at, z); G.rotation.set(tilt, turn, 0, 'YXZ'); extra.push(G);
    T.add(DARK, rbox(w + 0.014, h + 0.014, 0.014, 0.006), [0, at, z], [tilt, turn, 0]); if (stand) T.add(BLACK, rbox(w * 0.3, h * 0.6, 0.05, 0.01), [0, at - h * 0.3, z + 0.03], [tilt, turn, 0]);
  };
  const turn = D.wrap ? side * 0.16 : 0;
  for (const it of L.stack) {
    const [k, a, b] = Array.isArray(it) ? it : [it];
    if (k === 'float') { const [w, h] = a; screen(w, h, yTop + h / 2 - 0.02 + (b ?? 0), faceZ(0, yTop - 0.05) - 0.016, -0.12, L.shows || 'map', turn, true); y = Math.min(y, yTop - 0.03); }
    else if (k === 'screen') { const [w, h] = a, at = row(h + 0.01); screen(w, h, at, flat(0.004), -0.07, b || L.shows || 'tiles', turn * 0.4); }
    else if (k === 'vents') { const s = (b || 1) * 0.92, at = row(a === 'slat' ? 0.052 * s : 0.086 * s); for (const v of [1, -1]) vent(a, v * (a === 'slat' ? 0.057 * s : 0.05 * s), at, s); }
    else if (k === 'vents4') { const at = row(0.06); for (const v of [-1.5, -0.5, 0.5, 1.5]) vent(a, v * 0.066, at, 0.72); }
    else if (k === 'knobs') { const n = a || 3, R = b || 0.021, at = row(R * 2.3); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * Math.min(0.074, sw / n), z = flat(0.012); T.add(L.metal, cyl(R, R * 1.06, 0.022).rotateX(-Math.PI / 2), [x, at, z]); T.add(L.knob || BLACK, cyl(R * 0.84, R * 0.88, 0.028).rotateX(-Math.PI / 2), [x, at, z]); T.add(look('#e8eaec', 'gloss', 0.5), rbox(0.0022, R * 0.55, 0.002, 0.0005), [x, at + R * 0.42, z - 0.0145]); } }
    else if (k === 'buttons') { const n = a || 6, rows = b || 1; for (let j = 0; j < rows; j++) { const at = row(0.017); for (let i = 0; i < n; i++) T.add(L.knob || BLACK, rbox(sw * 0.86 / n - 0.003, 0.015, 0.009, 0.0025), [(i - (n - 1) / 2) * sw * 0.86 / n, at, flat(0.008)], [-0.07, 0, 0]); } }
    else if (k === 'radio') { const at = row(0.052); T.add(BLACK, rbox(0.18, 0.05, 0.012, 0.004), [0, at, flat(0.004)], [-0.07, 0, 0]); T.add(DARK, rbox(0.105, 0.005, 0.004, 0.001), [0, at + 0.013, flat(0.011)]); screen(0.075, 0.019, at - 0.008, flat(0.006), -0.07, 'radio'); for (const s of [1, -1]) T.add(L.metal, cyl(0.0085, 0.009, 0.014, 18).rotateX(Math.PI / 2), [s * 0.074, at - 0.004, flat(0.016)]); }
    else if (k === 'dials') { const n = a || 3, at = row(0.056); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.064, z = flat(0.004); T.add(DARK, cyl(0.026, 0.026, 0.008).rotateX(Math.PI / 2), [x, at, z]); T.add(L.metal, ring(0.0265, 0.0024), [x, at, z - 0.005]); T.add(look('#ff5a28', 'gloss', 0.5), rbox(0.0022, 0.02, 0.002, 0.0005).translate(0, 0.008, 0).rotateZ(0.9 - i * 0.7), [x, at, z - 0.0055]); for (let j = 0; j < 7; j++) T.add(look('#e8eaec', 'gloss', 0.5), rbox(0.0014, 0.004, 0.001, 0.0003).translate(0, 0.021, 0).rotateZ(-2.1 + j * 0.7), [x, at, z - 0.005]); } }
    else if (k === 'rockers') { const n = a || 5, at = row(0.03); for (let i = 0; i < n; i++) T.add(L.knob || BLACK, rbox(0.02, 0.028, 0.012, 0.003), [(i - (n - 1) / 2) * 0.03, at, flat(0.008)], [i % 2 ? -0.2 : 0.06, 0, 0]); }
    else if (k === 'locks') { const at = row(0.024); for (let i = 0; i < 3; i++) { T.add(CHROME, rbox(0.05, 0.022, 0.012, 0.003), [(i - 1) * 0.056, at, flat(0.007)]); T.add(look('#c22a1e', 'gloss', 0.4), rbox(0.006, 0.006, 0.002, 0.0008), [(i - 1) * 0.056, at, flat(0.014)]); } }
    else if (k === 'gap') y -= a;
  }

  // ---- the console: from under the stack back between the seats to the armrest
  const seatW = L.seat.w || 0.5, cW = clamp(2 * Math.abs(dx) - seatW - 0.03, 0.17, 0.95) * (L.consoleK ?? 1), zArm = eye[2] - 0.02 + (low ? 0.02 : 0), lz = zR - (L.leverAt ?? 0.23);
  const con = [[zR + 0.05, chinTop], [zR - 0.002, chinTop - 0.03], [zR - 0.05, Math.max(cTop + 0.05, yFace - 0.1)], [zR - 0.13, cTop + 0.012], [zR - 0.2, cTop], [zArm, cTop + 0.004], [zArm - 0.02, floor + 0.02], [zFire - 0.05, floor + 0.02], [zFire - 0.05, chinTop - 0.05]];
  T.push(L.console || D.low, profile(con, -cW / 2, cW / 2, 0.016));
  const plateL = zR - 0.17 - zArm, plate = L.plate || look('#111214', 'gloss', 0.2); T.add(plate, rbox(Math.min(cW - 0.03, 0.2), 0.008, plateL, 0.004), [0, cTop + 0.006, zArm + plateL / 2]);
  if (L.rails) for (const s of [1, -1]) T.add(L.metal, rbox(0.009, 0.014, plateL + 0.05, 0.004), [s * Math.min(cW / 2 - 0.012, 0.108), cTop + 0.008, zArm + plateL / 2]);
  T.add(L.seat.B, rbox(cW * 0.92, 0.055, 0.29, 0.022), [0, cTop + (low ? 0.012 : 0.055), zArm - 0.13]); if (!low) T.add(D.low, rbox(cW * 0.86, 0.06, 0.27, 0.01), [0, cTop + 0.012, zArm - 0.13]);
  if (L.seat.stitch) for (const s of [1, -1]) T.stitch(look(L.seat.stitch, 'cloth'), [{ p: [s * cW * 0.39, cTop + (low ? 0.0405 : 0.0835), zArm + 0.0], n: [0, 1, 0] }, { p: [s * cW * 0.39, cTop + (low ? 0.0405 : 0.0835), zArm - 0.26], n: [0, 1, 0] }]);
  const lx = L.leverX ? side * L.leverX : 0; let lever = [lx, cTop + 0.17, lz];
  const boot = (x, z, h, R0, R1, B) => T.push(B, skin((u, v) => { const a = u * Math.PI * 2, r = (R0 + (R1 - R0) * v ** 0.6) * (1 + 0.1 * Math.sin(v * 15) * (1 - v)); return [x + Math.cos(a) * r, cTop + 0.008 + h * v, z + Math.sin(a) * r * 1.15]; }, 20, 14));
  const bootL = look(L.boot || '#1a1a1b', 'leather');
  if (L.lever === 'manual') {
    boot(lx, lz, 0.075, 0.05, 0.012, bootL); T.add(L.metal, ring(0.056, 0.004), [lx, cTop + 0.011, lz], [Math.PI / 2, 0, 0]); T.tube(CHROME, [lx, cTop + 0.07, lz], [lx, cTop + 0.135, lz], 0.0065);
    T.add(L.knobGear || bootL, new THREE.SphereGeometry(0.0265, 22, 16).scale(1, 1.12, 1), [lx, cTop + 0.158, lz]); T.add(L.metal, cyl(0.0125, 0.0125, 0.003).rotateX(0.12), [lx, cTop + 0.1875, lz - 0.001]);
  } else if (L.lever === 'gate' || L.lever === 'auto') {
    T.add(L.metal, rbox(0.088, 0.007, 0.15, 0.003), [lx, cTop + 0.011, lz - 0.01]); T.add(DARK, rbox(0.072, 0.007, 0.13, 0.003), [lx, cTop + 0.0125, lz - 0.01]);
    if (L.lever === 'auto') boot(lx, lz, 0.06, 0.034, 0.014, bootL); else T.tube(CHROME, [lx, cTop + 0.01, lz], [lx, cTop + 0.1, lz], 0.007);
    T.tube(CHROME, [lx, cTop + 0.05, lz], [lx, cTop + 0.1, lz], 0.0075); T.push(L.knobGear || bootL, skin((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, r = Math.sin(b) ** 0.6; return [lx + Math.cos(a) * r * 0.023, cTop + 0.135 - Math.cos(b) * 0.043, lz + Math.sin(a) * r * 0.03 - 0.008 * Math.sin(b)]; }, 22, 14)); T.add(L.metal, rbox(0.012, 0.02, 0.004, 0.002), [lx - side * 0.019, cTop + 0.15, lz]); lever = [lx, cTop + 0.155, lz];
  } else if (L.lever === 'stub') {
    // (a small selector: the latest cars')
    T.add(DARK, rbox(0.085, 0.008, 0.13, 0.004), [lx, cTop + 0.012, lz - 0.01]); T.push(L.knobGear || bootL, skin((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, r = Math.sin(b) ** 0.5; return [lx + Math.cos(a) * r * 0.024, cTop + 0.05 - Math.cos(b) * 0.038, lz + Math.sin(a) * r * 0.034]; }, 20, 12)); T.add(L.metal, rbox(0.03, 0.004, 0.045, 0.002), [lx, cTop + 0.0885, lz]); lever = [lx, cTop + 0.085, lz];
  }
  if (L.transfer) { const x = lx - side * -0.062 * (cW > 0.2 ? 1 : 0.8), z = lz - 0.035; boot(x, z, 0.05, 0.028, 0.009, bootL); T.tube(CHROME, [x, cTop + 0.04, z], [x + side * 0.008, cTop + 0.105, z - 0.008], 0.0055); T.add(bootL, new THREE.SphereGeometry(0.019, 18, 12).scale(0.9, 1.1, 1), [x + side * 0.008, cTop + 0.118, z - 0.009]); }
  if (L.cups !== false) for (let i = 0; i < 2; i++) { const p = [cW > 0.3 ? (i ? 0.055 : -0.055) - side * 0.1 : -side * 0.0, cTop + 0.0105, lz - 0.125 - (cW > 0.3 ? 0 : i * 0.082)]; if (p[2] < zArm + 0.05) break; T.add(L.metal, ring(0.036, 0.0032), p, [Math.PI / 2, 0, 0]); T.add(look('#050506', 'plastic', 0.9), cyl(0.0345, 0.0345, 0.003), p); }
  if (L.handbrake) { const x = lx + side * (cW / 2 - 0.035), z0 = lz - 0.12, z1 = z0 - 0.17; T.tube(BLACK, [x, cTop + 0.012, z1 + 0.0], [x, cTop + 0.055, z0], 0.0115); T.tube(bootL, [x, cTop + 0.036, z0 - 0.075], [x, cTop + 0.06, z0 + 0.012], 0.0155); T.add(CHROME, cyl(0.0065, 0.0065, 0.012, 12).rotateX(Math.PI / 2 - 0.25), [x, cTop + 0.063, z0 + 0.024]); }

  // ---- the footwells: carpet, the toe boards, the bulkhead, the kick panels, the pedals
  // (narrower toward the bulkhead, and no higher there than the dash's foot: the body draws in to the bonnet ahead of the
  // windscreen's pillars, a bulkhead as wide as the cabin stood out through its wings)
  const xF = I.fireX ?? xIn - (I.hollow ? 0.2 : 0.13), wideAt = (z) => xIn + (xF - xIn) * clamp((z - zR) / (zFire - zR), 0, 1);
  const zBack = I.rear != null ? I.rear - 0.42 : I.sideZ[0] - 0.08, carpet = L.carpet;
  // (under a sports car's back seat the floor steps up over the back axle, which swings where it was)
  const zPan = low && I.rear != null ? I.rear + 0.27 : -9, pan = Math.max(eye[1] - 0.8, floor + 0.12) - 0.045, belly = (dy) => skin((u, v) => { const z = zFire - 0.17 + (zBack - zFire + 0.17) * v; return [wideAt(z) * (2 * u - 1), (z < zPan ? pan : floor + 0.01) - dy, z]; }, 20, 24);
  T.push(carpet, belly(0)); T.push(BLACK, belly(0.012));                                  // (and from under the car, its painted steel)
  T.push(carpet, skin((u, v) => { const z = zFire - 0.17 + 0.17 * v ** 0.7; return [wideAt(z) * (2 * u - 1), floor + 0.01 + 0.27 * v, z]; }, 20, 6));
  T.push(RUBBER, skin((u, v) => [xF * (2 * u - 1), floor + 0.27 + (yFace - floor - 0.24) * v, zFire - 0.002], 4, 4));
  for (const s of [1, -1]) T.push(L.low, skin((u, v) => { const z = zFire + (zR + 0.01 - zFire) * u, up = yFace + 0.03 + (yTop - 0.06 - yFace) * smooth(0.45, 1, u); return [s * (wideAt(z) - 0.004), floor + (under(wideAt(z), up, z) - floor) * v, z]; }, 10, 6));
  for (const s of [dx, -dx]) T.add(L.mat || RUBBER, rbox(0.38, 0.006, 0.42, 0.003), [s, floor + 0.016, zFire - 0.42]);
  const pz = zFire - 0.115, pedal = (x, w, h, y0) => { T.add(L.metal.k === 'brushed' || L.metal.m ? L.metal : RUBBER, rbox(w, h, 0.008, 0.003), [x, y0, pz], [0.75, 0, 0]); for (let i = -1; i <= 1; i++) T.add(RUBBER, rbox(w * 0.86, 0.006, 0.006, 0.002), [x, y0 + i * h * 0.24, pz - 0.005 + i * h * 0.17], [0.75, 0, 0]); T.tube(BLACK, [x, y0 + 0.02, pz + 0.02], [x, y0 + 0.17, pz + 0.06], 0.006, 8); };
  pedal(dx - 0.105, 0.052, 0.115, floor + 0.12); pedal(dx - 0.005, 0.075, 0.058, floor + 0.145); if (L.lever === 'manual') pedal(dx + 0.09, 0.06, 0.058, floor + 0.145); T.add(RUBBER, rbox(0.07, 0.17, 0.012, 0.004), [Math.min(dx + 0.175, xF - 0.02), floor + 0.11, zFire - 0.1], [0.75, 0, 0]);

  // ---- the doors: a panel moulded in three (the sill, the padded middle, the pocket below), armrest, pull, handle, speaker
  const DR = L.door, xD = Math.min(xIn, (I.skinX ?? Infinity) - 0.05) + 0.012;
  const door = (z0, z1, front) => {
    const dz = z1 - z0; if (dz < 0.25) return; const zc = (z0 + z1) / 2, y0 = floor + 0.035, h = yB - 0.004 - y0;
    const f = (u, v) => { const bulge = 0.02 * smooth(0, 0.12, v) + 0.022 * (1 - smooth(0.3, 0.42, v)) * smooth(0.02, 0.1, v) - 0.012 * smooth(0.44, 0.5, v) * (1 - smooth(0.7, 0.76, v)), end = smooth(0, 0.04, u) * smooth(1, 0.96, u); return [xD - bulge * end + 0.03 * smooth(0.965, 1, v), y0 + h * v, z1 - dz * u]; };
    const both = (Q, g) => { T.push(Q, g.clone()); T.add(Q, g, [0, 0, 0], null, false); const m = T.list.pop(); T.list.push(mirrorX(m)); };
    both(DR.low, skin(f, 24, 14, [0, 1], [0, 0.47])); both(DR.mid, skin(f, 24, 8, [0, 1], [0.47, 0.73])); both(DR.top, skin(f, 24, 8, [0, 1], [0.73, 1]));
    if (DR.line) { const pts = (v) => Array.from({ length: 25 }, (_, i) => f(i / 24, v)); const a = pts(0.73); for (let i = 0; i < 24; i++) for (const s of [1, -1]) T.tube(DR.line, [a[i][0] * s - s * 0.002, a[i][1], a[i][2]], [a[i + 1][0] * s - s * 0.002, a[i + 1][1], a[i + 1][2]], 0.0036, 6); }
    if (DR.stitch) for (const s of [1, -1]) T.stitch(look(DR.stitch, 'cloth'), Array.from({ length: 21 }, (_, i) => { const p = f(0.05 + 0.9 * i / 20, 0.755); return { p: [p[0] * s - s * 0.0015, p[1], p[2]], n: [-s, 0, 0] }; }));
    const ay = y0 + h * 0.5, al = Math.min(0.36, dz * 0.5), az = zc - dz * 0.06;
    T.add(DR.arm || L.seat.B, rbox(0.075, 0.05, al, 0.022), [xD - 0.05, ay, az], null, true); T.add(DR.low, rbox(0.055, 0.035, al * 1.12, 0.012), [xD - 0.032, ay - 0.026, az + 0.01], null, true);
    T.add(BLACK, rbox(0.045, 0.008, 0.1, 0.003), [xD - 0.052, ay + 0.0255, az + al * 0.3], null, true); for (let i = 0; i < (front ? 3 : 1); i++) T.add(L.metal, rbox(0.013, 0.006, 0.02, 0.002), [xD - 0.052, ay + 0.031, az + al * 0.3 + (i - 1) * 0.027], null, true);
    // (the pull, closing the door; the handle that opens it, in its cup)
    const hy = y0 + h * 0.8, hz = z1 - dz * 0.2; T.add(BLACK, rbox(0.012, 0.05, 0.12, 0.005), [xD - 0.018, hy, hz], null, true); T.add(L.handle || CHROME, rbox(0.012, 0.017, 0.085, 0.005), [xD - 0.031, hy, hz], null, true);
    if (DR.pull) for (const s of [1, -1]) { const p = [[0, 0], [0.035, 0.02], [0.035, 0.12], [0, 0.14]].map(([o, l]) => [s * (xD - 0.02 - o), ay + 0.09, az - 0.02 + l]); for (let i = 0; i < 3; i++) T.tube(DR.pull, p[i], p[i + 1], 0.009, 10); }
    const sz = z1 - 0.15, sy = y0 + 0.105, R = Math.min(0.082, h * 0.2); T.add(look('#1b1c1e', 'perf', 0.6), cyl(R, R, 0.008, 36).rotateZ(Math.PI / 2), [xD - 0.044, sy, sz], null, true); T.add(L.speaker || L.metal, ring(R, 0.0035, 40).rotateY(Math.PI / 2), [xD - 0.047, sy, sz], null, true);
    T.add(DR.low, rbox(0.03, 0.1, dz * 0.42, 0.012), [xD - 0.05, y0 + 0.075, zc - dz * 0.18], null, true);
  };
  const zD1 = Math.min(zR + 0.07, Math.max(I.sideZ[1] + 0.04, zR - 0.03)), zD0 = I.sideZ[0] + 0.03; door(zD0, zD1, true); if (I.rearDoor) door(I.rearDoor[0], I.rearDoor[1], false);
  else if (I.rear != null && zD0 - zBack > 0.3) for (const s of [1, -1]) { T.push(DR.low, skin((u, v) => [s * (xD - 0.012), floor + (yB - floor) * v, zD0 - 0.03 + ((I.panelTo ?? zBack) - zD0 + 0.03) * u], 10, 8)); T.add(DR.arm || L.seat.B, rbox(0.05, 0.04, 0.3, 0.016), [s * (xD - 0.035), floor + (yB - floor) * 0.62, I.rear + 0.05]); }
  // (its front corners from outside, where a wheel arch is open to them: painted steel. The door's panel and the one beside the pedals are each a single sheet, and a light
  // cabin's stood in the arch as a beige square)
  // (u: from behind the bulkhead, a hand in from the side, round its corner and back along the car)
  for (const s of [1, -1]) T.push(look('#08080a', 'plastic', 0.95), skin((u, v) => { const w = Math.max(0, (u - 0.12) / 0.88), z = zFire + 0.03 + (zR - 0.31 - zFire) * w, x = Math.min(Math.max(wideAt(z), z < zD1 + 0.02 ? xD : 0) + 0.04, (I.doorX ?? 9) - 0.012, (I.skinX ?? 9) - 0.012) - Math.max(0, 1 - u / 0.12) * 0.12, top = z > zR - 0.1 ? under(x, z > zR ? Math.max(yB, yTop - 0.06) : yB - 0.01, z) : yB - 0.01; return [s * x, floor + (top - floor) * v, z]; }, 50, 4));

  // ---- the seats: a cushion and a back, their bolsters, seams, headrests; the belts beside them
  // (a man's eyes are 75 cm over the cushion he sits on: lower than that under the roof, he sat in it to his waist)
  const Q = L.seat, cush = Math.max(eye[1] - 0.8, floor + 0.12), lean = Math.atan2(hip - eye[2] + 0.07, 0.6), at = hip + forward(S.z - (hip - 0.087 - 0.84 * Math.tan(lean)), low), roofOver = (x, z) => (roofAt?.(x, z) ?? yT + 0.04) - 0.055;
  const basis = (o, ya, za) => new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(ya, za), ya, za).setPosition(...o);
  const seat = (sx, z0, w, one) => {
    const t1 = 0.16, fy = new THREE.Vector3(0, Math.sin(t1), Math.cos(t1)), fz = new THREE.Vector3(0, Math.cos(t1), -Math.sin(t1)), by = new THREE.Vector3(0, Math.cos(lean), -Math.sin(lean)), bz = new THREE.Vector3(0, Math.sin(lean), Math.cos(lean));
    const opt = { A: Q.A, B: Q.B, S: Q.stitch ? look(Q.stitch, 'cloth') : null, bolster: Q.bolster ?? 0.05, flutes: Q.flutes || 0, pleats: Q.pleats || 0 };
    pad(T, basis([sx, cush - 0.055, z0 - 0.15], fy, fz), { ...opt, w, len: 0.52, d: 0.12, flutes: Math.round((Q.flutes || 0) * 0.7), wide: (v) => 0.94 + 0.06 * Math.sin(v * Math.PI), hug: (v) => 0.55 + 0.45 * Math.sin(v * Math.PI) });
    // (as tall as the roof lets it be with its headrest)
    const o = [sx, cush - 0.045, z0 - 0.155]; let len = one ? 0.8 : 0.6; for (let i = 0; i < 12; i++) { const top = len + (one ? 0.02 : 0.24), y1 = o[1] + by.y * top, z1 = o[2] + by.z * top; if (y1 < roofOver(sx, z1) && y1 < roofOver(sx * 1.25, z1)) break; len -= 0.02; }
    const wide = one ? (v) => (v < 0.7 ? 0.95 + 0.07 * Math.sin(v * 3.2) : 1.0 - 0.46 * smooth(0.7, 0.9, v)) : (v) => 0.93 + 0.08 * Math.sin(v * 2.6 + 0.3) - 0.14 * smooth(0.72, 1, v);
    pad(T, basis(o, by, bz), { ...opt, w: w * 1.02, len, d: 0.115, wide, hug: (v) => (one ? 0.7 + 0.6 * smooth(0.45, 0.68, v) * (1 - smooth(0.76, 0.9, v)) : 1) * (0.45 + 0.75 * Math.sin(Math.min(1, v * 1.25) * Math.PI) ** 0.7) });
    const up = (d, f = 0) => [sx, o[1] + by.y * d + bz.y * f, o[2] + by.z * d + bz.z * f];
    if (!one) { const hr = 0.175; pad(T, basis(up(len + 0.035, 0.015), by, bz), { A: Q.head || Q.B, B: Q.head || Q.B, w: 0.265, len: hr, d: 0.095, bolster: 0.012, crown: 0.02 }); for (const s of [0.055, -0.055]) { const a = up(len - 0.03), b = up(len + 0.07); a[0] += s; b[0] += s; T.tube(CHROME, a, b, 0.0062, 10); } }
    if (Q.stripe) for (const s of Q.stripes || [0]) { const a = [], g = skin((u, v) => { const p = up(0.12 + (len * (one ? 0.6 : 0.78) - 0.12) * v, 0.0745 - 0.004 * Math.abs(s)); return [sx + s * 0.05 + (u - 0.5) * 0.034, p[1], p[2]]; }, 2, 12); T.push(Array.isArray(Q.stripe) ? Q.stripe[(Q.stripes || [0]).indexOf(s)] : Q.stripe, g); void a; }
    // (its frame and runners, the shell of its back)
    T.add(BLACK, rbox(w * 0.86, Math.max(0.03, cush - 0.1 - floor), 0.4, 0.012), [sx, (cush - 0.1 + floor) / 2, z0 + 0.1]); for (const s of [0.17, -0.17]) T.add(CHROME, rbox(0.022, 0.018, 0.5, 0.004), [sx + s, floor + 0.022, z0 + 0.1]);
    if (Q.shell) T.push(Q.shell, skin((u, v) => { const p = up(0.03 + (len - 0.05) * v, -0.062 - 0.022 * Math.sin(u * Math.PI) ** 0.5); return [sx + (u - 0.5) * w * 0.98 * wide(v), p[1], p[2]]; }, 14, 14));
    // the belt: from its reel's slot by the door pillar over the shoulder of the empty seat's back; the buckle inboard
    const sg = Math.sign(sx), by1 = Math.min(eye[1] - 0.1, roofOver(xIn * 0.92, zD0) - 0.2), bx = sg * (xIn - 0.045 - Math.max(0, by1 - yB) * 0.22); T.push(look('#202123', 'cloth'), skin((u, v) => [bx + sg * 0.03 * (1 - v), floor + 0.1 + (by1 - floor - 0.1) * v, zD0 - 0.055 - (u - 0.5) * 0.047], 2, 14)); T.add(BLACK, rbox(0.022, 0.05, 0.075, 0.008), [bx, by1 + 0.01, zD0 - 0.055]);
    const kx = sx - sg * (w / 2 + 0.012); T.tube(BLACK, [kx, cush - 0.12, z0 - 0.02], [kx, cush + 0.015, z0 + 0.005], 0.008, 8); T.add(BLACK, rbox(0.026, 0.06, 0.036, 0.007), [kx, cush + 0.03, z0 + 0.008]); T.add(look('#c4231a', 'gloss', 0.45), rbox(0.015, 0.006, 0.022, 0.002), [kx, cush + 0.061, z0 + 0.008]);
  };
  const w = Math.min(seatW, 2 * Math.min(Math.abs(dx) - 0.09, xIn - Math.abs(dx) - 0.015)); seat(dx, at, w, Q.one); seat(-dx, at, w, Q.one);
  if (I.rear != null) {
    const rw = Math.min(2 * xIn - (I.rearIn ?? 0.14), 1.36), t1 = 0.14, l2 = 0.36, fy = new THREE.Vector3(0, Math.sin(t1), Math.cos(t1)), fz = new THREE.Vector3(0, Math.cos(t1), -Math.sin(t1)), by = new THREE.Vector3(0, Math.cos(l2), -Math.sin(l2)), bz = new THREE.Vector3(0, Math.sin(l2), Math.cos(l2)), rc = low ? cush + 0.09 : cush + 0.03, z0 = I.rear - 0.12, back = low ? 0.42 : 0.52;
    const n = low ? 2 : 3, each = rw / n; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * each, o2 = { A: Q.A, B: Q.B, flutes: Math.round((Q.flutes || 0) * 0.7), pleats: Q.pleats || 0, bolster: 0.02, w: each * 1.01, split: 0.7 }; pad(T, basis([x, rc - 0.055, z0], fy, fz), { ...o2, len: 0.46, d: 0.13 }); let bl = back; for (let k = 0; k < 14 && rc + by.y * bl > roofOver(x * 1.1, z0 + by.z * bl) - 0.02; k++) bl -= 0.02; pad(T, basis([x, rc - 0.04, z0 - 0.005], by, bz), { ...o2, len: bl, d: 0.12 });
      if (!low && (n < 3 || i !== 1) && rc + by.y * (bl + 0.16) < roofOver(x * 1.1, z0 + by.z * (bl + 0.16))) pad(T, basis([x, rc - 0.04 + by.y * (bl + 0.02), z0 + by.z * (bl + 0.02)], by, bz), { A: Q.head || Q.B, B: Q.head || Q.B, w: 0.24, len: 0.13, d: 0.08, bolster: 0.01 }); }
    T.add(BLACK, rbox(rw * 0.96, Math.max(0.03, rc - 0.11 - floor), low ? 0.04 : 0.36, 0.01), [0, (rc - 0.11 + floor) / 2, z0 + (low ? 0.38 : 0.22)]);
  }

  // ---- the roof lined, 3.5 cm under the panel where the layout's map has it, between where it falls to the side windows'
  // tops either side (found between the map's points); a rail of trim along each edge, a header down to the windscreen's top
  const LN = L.lining;
  if (roofAt) {
    const x1 = xIn - 0.09 - (I.liningIn ?? 0), x0 = -x1, z0 = zBack + 0.05, z1 = zT - 0.09, nx = 12, nz = Math.max(4, Math.round((z1 - z0) / 0.1)), lineY = (x, z) => { const yy = roofAt(x, z); return yy == null ? null : yy - 0.035; };
    const reach = (z, lo, to) => { let bx = 0, by = lineY(0, z); for (let i = 1; i <= 48; i++) { const x = to * i / 48, yy = lineY(x, z); if (yy == null || yy < lo) return yy == null ? bx : bx + (x - bx) * (by - lo) / Math.max(1e-6, by - yy); bx = x; by = yy; } return to; };
    const rows = [];
    for (let k = 0; k <= nz; k++) { const z = z0 + (z1 - z0) * k / nz, mid = lineY(0, z), lo = Math.max(eye[1] + 0.06, (mid ?? yT) - (low ? 0.035 : 0.075)); if (mid == null || mid < lo) { rows.push(null); continue; } const a = reach(z, lo, x0), b = reach(z, lo, x1); rows.push(Array.from({ length: nx + 1 }, (_, i) => { const x = a + (b - a) * i / nx, zz = z - (I.curve ?? 0.05) * 1.5 * (x / xIn) ** 2 * k / nz; return [x, Math.max(lo, lineY(x, zz) ?? lo), zz]; })); }
    const lined = rows.filter(Boolean);
    if (lined.length > 1) {
      T.push(LN, skin((u, v) => lined[Math.round(v * (lined.length - 1))][Math.round(u * nx)], nx, lined.length - 1));
      for (const [end, out] of [[nx, 1], [0, -1]]) T.push(LN, skin((u, v) => { const k = Math.round(v * (lined.length - 1)), [x, yy, z] = lined[k][end], hang = Math.min(1, (lined.length - 1 - k) / 3); return [x + out * 0.012 * u * hang, yy - 0.02 * u * hang, z]; }, 2, lined.length - 1));   // (run out to nothing by the windscreen: ended there at its full depth it stood out as a spike)
      const front = lined[lined.length - 1]; T.push(LN, skin((u, v) => { const p = front[Math.round(u * nx)]; return [p[0], p[1] + (Math.min(p[1], yT - 0.005) - p[1]) * v, p[2] + 0.06 * v]; }, nx, 3));
      const yv = Math.min(...front.slice(2, -2).map((p) => p[1])) - 0.014; for (const s of [1, -1]) T.add(LN, rbox(0.33, 0.014, 0.15, 0.006), [s * Math.min(0.32, Math.abs(dx)), yv, z1 - 0.1], [0.03, 0, 0]);
      // (a lamp in the middle, and a grab handle over each door in a 4x4)
      const lamp = lined[Math.max(0, lined.length - 4)][nx / 2]; T.add(look('#b9b9b2', 'gloss', 0.5), rbox(0.09, 0.01, 0.06, 0.004), [0, lamp[1] - 0.004, lamp[2]]);
      if (!low) for (const s of [1, -1]) { const q = lined[Math.max(0, lined.length - 4)][s > 0 ? nx : 0]; const g = [[0, 0], [-0.03, 0.03], [-0.03, 0.17], [0, 0.2]].map(([d, l]) => [q[0] - s * 0.012, q[1] - 0.03 + d, q[2] - l]); for (let i = 0; i < 3; i++) T.tube(BLACK, g[i], g[i + 1], 0.0085, 10); }
    }
  }
  const my = Math.min(yT - 0.075, (roofAt?.(0, zT - 0.08) ?? yT) - 0.1), mirror = { position: new THREE.Vector3(0, my, zT - 0.09), normal: new THREE.Vector3(0, 0, -1), w: 0.23, h: 0.06 };
  T.tube(BLACK, [0, my + 0.03, zT - 0.075], [0, yT - 0.012, zT - 0.03], 0.007, 8);
  extra.push(T.mesh());
  for (const p of extra) p.traverse((o) => { if (o.isMesh) o.geometry.userData.cached = true; });
  return { parts: extra, mirror, lever, look: L, seat: { y: cush + 0.045, z: at - 0.155 - 0.29 * Math.tan(lean) + 0.068, lean, floor, slot: [side * (xIn - 0.045 - Math.max(0, Math.min(eye[1] - 0.1, roofOver(xIn * 0.92, zD0) - 0.2) - yB) * 0.22), Math.min(eye[1] - 0.1, roofOver(xIn * 0.92, zD0) - 0.2) + 0.01, zD0 - 0.055] } };
}

function mirrorX(g) {
  const P = g.attributes.position, N = g.attributes.normal, X = g.index.array;
  for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)); }
  for (let i = 0; i < X.length; i += 3) { const t = X[i]; X[i] = X[i + 2]; X[i + 2] = t; }
  return g;
}
export { trimMaterial };
