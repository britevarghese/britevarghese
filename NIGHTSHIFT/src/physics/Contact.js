// Where a car meets the street's edges and low things: kerbs, footpaths, medians, steps, planters. The tyre is a round thing with some
// width: it touches an edge before its axle is over it and never goes into it. What it can climb it climbs, and that costs speed as a
// real one's weight has to be thrown upwards in the time it takes; what's too high, or met side on, is a wall to it. The bumpers and
// the floor have a height of their own (measured from the model): they scrape over what's a little too high, and hit what's higher.
// How hard it was decides what breaks: a scuffed rim, a bent one, a burst tyre, the wheel's own arm.
import { clamp } from '../core/util.js';

export const SQUASH = 0.025;             // how far a tyre gives at an edge
const HALF = 0.085;                      // half its width
const AT = [0.25, 0.5, 0.7, 0.85, 0.97]; // places ahead and behind, as parts of its radius
const GIVE = 0.07, CRAWL = 0.2;          // how much too low a bumper can be and still ride up over it, scraping: at speed, and at a crawl
// (a low car between two footpaths was shut in for good: slowly, it heaves itself over what it would crash into)
const _on = { paved: false };

// how high it is at a place, for wheels and bodywork: the road or the ground, the paving on it, low solid things
export function floorAt(V, X, Z) {
  const L = V.world.layout, y = V.s.y; let h = L.tyreY ? L.tyreY(X, Z, y, _on) : L.groundHeight(X, Z, y); V.onThing = L.tyreY ? _on.paved : false;
  for (const c of V.low) { if (c.h <= h) continue; const dx = X - c.cx, dz = Z - c.cz; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx && Math.abs(dx * c.sin + dz * c.cos) < c.hz) { h = c.h; V.onThing = true; } }
  return h;
}

// The height a tyre stands at, its middle over (x, z), rolling along (sn, cs). E: the edge it touches first: d (how far ahead),
// H (its height), g (what's right under the middle), side (+1: what's higher is on its left)
export function tread(V, x, z, sn, cs, r, E) {
  const at = (a, b) => floorAt(V, x + sn * a + cs * b, z + cs * a - sn * b), g = at(0, 0), a = at(0, HALF), b = at(0, -HALF), f1 = at(r * 0.97, 0), b1 = at(-r * 0.97, 0), f2 = at(r * 0.5, 0), b2 = at(-r * 0.5, 0);
  let h = Math.max(g, a, b); E.g = g; E.H = h; E.d = 0; E.side = a > b ? 1 : -1;
  if (Math.max(h, f1, b1, f2, b2) - Math.min(g, a, b, f1, b1, f2, b2) < 0.02) return h;
  for (const w of [1, -1]) {
    let was = g, from = 0;
    for (const k of AT) {
      const f = at(w * k * r, 0); let d = k;
      if (f > was + 0.04) { let lo = from, hi = k; const half = (f + was) / 2; for (let q = 0; q < 4; q++) { const m = (lo + hi) / 2; if (at(w * m * r, 0) > half) hi = m; else lo = m; } d = hi; }
      const e = f - r * (1 - Math.sqrt(1 - d * d)); if (e > h + 0.002) { h = e; E.H = f; E.d = w * d * r; }
      was = f; from = k;
    }
  }
  return h;
}

// which way an edge faces, from it to the tyre (world): where it is ahead of the tyre's left and right shoulder
function facing(V, x, z, sn, cs, E) {
  let nf = 0, nl = -E.side;
  if (E.d !== 0) {
    const w = Math.sign(E.d), lift = (E.H + E.g) / 2, far = 1.2, find = (b) => { let lo = 0; for (let a = 0.06; a <= far; a += 0.12) { if (floorAt(V, x + sn * a * w + cs * b, z + cs * a * w - sn * b) > lift) { let hi = a; for (let q = 0; q < 4; q++) { const m = (lo + hi) / 2; if (floorAt(V, x + sn * m * w + cs * b, z + cs * m * w - sn * b) > lift) hi = m; else lo = m; } return hi; } lo = a; } return far; };
    const l = find(HALF) * w, q = find(-HALF) * w, len = Math.hypot(2 * HALF, l - q); nf = -w * 2 * HALF / len; nl = w * (l - q) / len;
  }
  return [sn * nf + cs * nl, cs * nf - sn * nl, Math.abs(nf)];
}

// a push J (its momentum) on the car along (nx, nz), at a place on it
function push(V, x, z, nx, nz, J, most = 2.5) {
  const s = V.s, p = V.p, arm = (z - s.z) * nx - (x - s.x) * nz;
  s.vx += nx * J / p.mass; s.vz += nz * J / p.mass; s.yawRate += clamp(J * arm / p.inertia, -most, most);
}
// how much of the car a push there has to move
const massAt = (V, x, z, nx, nz) => { const s = V.s, p = V.p, arm = (z - s.z) * nx - (x - s.x) * nz; return 1 / (1 / p.mass + arm * arm / p.inertia); };
const closing = (V, x, z, nx, nz) => { const s = V.s; return -((s.vx + s.yawRate * (z - s.z)) * nx + (s.vz - s.yawRate * (x - s.x)) * nz); };

// Wheel i at (x, z): the height its tyre stands at now. An edge met is dealt with here
export function meetEdge(V, i, x, z, sn, cs, dt) {
  const s = V.s, r = V.p.wheelRadius || 0.31, E = V.edges[i] ||= { d: 0, H: 0, g: 0, side: 1, on: 0 }, h = tread(V, x, z, sn, cs, r, E), was = V.tyreH?.[i];
  if (was === undefined) return h;
  const flat = s.hurt?.w[i]?.flat ? FLAT : 0, stand = was + flat, step = E.H - Math.max(stand, E.g);
  if (E.H - E.g > 0.05) V.edgeAt = V.clock;
  if (E.H - E.g < 0.04 || h - stand < 0.004) { if (E.on && E.H - stand < 0.03) E.on = 0; if (!E.on) return h - flat; }
  if (E.on === 1) return h - flat;                         // (on its way up)
  if (step < 0.05) { E.on = 0; return h - flat; }
  const [nx, nz, roll] = facing(V, x, z, sn, cs, E), vn = closing(V, x, z, nx, nz), up = Math.max(0, step - SQUASH), c = (r - up) / r, wall = !V.freeing && (c < (vn < 2 ? 0.02 : vn < 4 ? 0.02 + (vn - 2) * 0.09 : 0.2) || (roll < 0.17 && step > 0.07));
  if (wall) {
    // (as a wall is: it goes no further that way, and stays down)
    if (vn > 0) { push(V, x, z, nx, nz, vn * 1.04 * massAt(V, x, z, nx, nz)); const back = Math.min(0.2, vn * dt + 0.003); s.x += nx * back; s.z += nz * back; }
    if (vn > 1) struck(V, i, x, z, nx, nz, vn, E.H - E.g, true); V.heldAt = V.clock;
    E.on = 0; return E.g - flat;
  }
  if (vn > 0.15 && !V.freeing) {
    const t2 = (1 - c * c) / (c * c), part = Math.min(0.5, 0.13 / V.hubs.length * t2);   // (its wheel, brake and arm: a thirtieth of the car, thrown up at tan(a) of its speed)
    push(V, x, z, nx, nz, vn * part * V.p.mass, 1.2); struck(V, i, x, z, nx, nz, vn * Math.sqrt(1 - c * c), E.H - E.g, false);
  }
  E.on = 1; return h - flat;
}

// ---- what it does to the wheel
export const FLAT = 0.04;   // (how much lower a car stands on a burst tyre)
const wheelOf = (s, n, i) => { const h = s.hurt ||= { w: Array.from({ length: n }, () => ({ bend: 0, flat: false, broken: false })), n: 0 }; h.n++; return h.w[i]; };
const flats = (s) => s.hurt.w.reduce((n, w) => n + (w.flat ? 1 : 0), 0);
function struck(V, i, x, z, nx, nz, hard, high, wall) {
  const s = V.s, now = V.clock; if (now - (V.struckAt[i] ?? -9) < 0.12) return; V.struckAt[i] = now; let did = '';
  // (it takes a hard one, and never more than two tyres: a car you can't drive away is no fun, whatever a real one would do)
  if (!V.p.bike && hard > 7) {
    const w = wheelOf(s, V.hubs.length, i); w.bend = Math.min(0.6, w.bend + (hard - 6) * 0.035); did = 'bent';
    if (hard > 14 && !w.flat && flats(s) < 2) { w.flat = true; did = 'flat'; }
    s.damage = clamp(s.damage + 0.002 + 0.0006 * (hard - 6) ** 2, 0, 1); V.hurtOf();
  }
  V.events.push({ type: 'kerb', i, x, z, nx, nz, speed: hard, high, wall, did, intensity: clamp(hard / 16, 0, 1) });
}
// a crash hard enough reaches the wheel nearest to it
export function knock(V, x, z, hard) {
  if (V.p.bike || hard < 19) return; const s = V.s; let b = -1, d = 1.3; V.corners.forEach((c, i) => { const e = Math.hypot(c[0] - x, c[1] - z); if (e < d) { d = e; b = i; } }); if (b < 0) return;
  const w = wheelOf(s, V.hubs.length, b); w.bend = Math.min(0.6, w.bend + (hard - 17) * 0.03); if (hard > 30 && !w.flat && flats(s) < 2) w.flat = true; hurtOf(V);
}
// what hurt wheels do to how it drives: drag (m/s2), a pull to that side (radians of steering), less hold
export function hurtOf(V) {
  const h = V.s.hurt, o = V.hurt = { drag: 0, pull: 0, front: 1, rear: 1 }; if (!h) return o;
  h.w.forEach((w, i) => { const H = V.hubs[i]; if (!H) return; const k = 4 / V.hubs.length, sd = H.l > 0.05 ? 1 : H.l < -0.05 ? -1 : 0, bad = (w.flat ? 0.1 : 0) + w.bend * 0.03; o.drag += bad * k; o.pull += sd * ((w.flat ? 0.003 : 0) + w.bend * 0.0012) * k; const e = H.f > V.fMean ? 'front' : 'rear'; o[e] *= 1 - (w.flat ? 0.05 : 0) * k; });
  o.drag = Math.min(o.drag, 0.25) * clamp((V.p.powerW || 5e4) / V.p.mass / 60, 0.03, 1);   // (a loaded lorry has nothing to spare)
  o.pull = clamp(o.pull, -0.005, 0.005);   // (felt, but any engine pulls through it and two fingers hold it)
  return o;
}
// what a hit at so many m/s does to the car as a whole: nothing at a walking pace, a twelfth of it at 50 km/h, a third at 90
export const crashDamage = (v) => 0.0007 * Math.max(0, v - 3) ** 2;

// ---- stuck
// A low car can come to sit where its wheels can neither climb out nor back: across a drain's wall, nose over a high pavement. Whoever's at the wheel tries: forward, back.
// Held both ways, at one place (or its floor on the thing, wheels off the ground), it heaves itself off at a walking pace the way it's driven, over whatever it's caught on.
// (Only low things: a wall, a house, a car is one still.)
export function unstick(V, dt, go) {
  const s = V.s, K = V.stuck ||= { x: s.x, z: s.z, f: 0, r: 0, up: 0, left: 0 }, held = V.clock - (V.heldAt ?? -9) < 0.25, sp = Math.hypot(s.vx, s.vz);
  if (Math.hypot(s.x - K.x, s.z - K.z) > 1.6 && !V.freeing) { K.x = s.x; K.z = s.z; K.f = K.r = K.up = 0; }
  if (go && sp < 1.2 && (held || !s.onGround)) { if (go > 0) K.f += dt; else K.r += dt; if (!s.onGround || V.hubs.some((h, i) => s.wheelComp[i] < -V.p.droop)) K.up += dt; }
  if (!V.freeing) { if ((K.f > 0.7 && K.r > 0.7) || K.up > 1.6) { V.freeing = true; K.left = 1; } else return; }
  // (free again: on the ground, held by nothing for half a second, or nobody's trying)
  K.left -= held || !s.onGround ? 0 : dt * 2; if (held) K.left = 1; if (!go) K.left -= dt; if (K.left <= 0) { V.freeing = false; K.x = s.x; K.z = s.z; K.f = K.r = K.up = 0; return; }
  if (!go) return; const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), v = s.vx * sn + s.vz * cs, a = clamp(go * 1.5 - v, -3 * dt, 3 * dt); if (a * go > 0) { s.vx += sn * a; s.vz += cs * a; }
}

// ---- bumpers and floor
// a corner of the body lifted by so much: it rises, noses and leans as its weight is spread
function lift(V, f, l, by) { const k = by / (1 + f * f / 1.9 + l * l / 0.4); V.s.y += k; V.pitchA = clamp(V.pitchA + k * f / 1.9, -0.75, 0.75); V.rollA = clamp(V.rollA + k * l / 0.4, -0.6, 0.6); }
export { lift as liftCorner };

export function bodywork(V, dt, sn, cs) {
  const s = V.s, U = V.under, sP = Math.sin(s.pitch), sR = Math.sin(s.roll), w = V.p.hx * 0.72, v = s.vx * sn + s.vz * cs; let scrape = 0, sx = 0, sz = 0;
  for (const dir of [1, -1]) {
    if (v * dir < -0.3) continue;   // (the end that's going away from what's behind it touches nothing new)
    const z = dir > 0 ? U.front.z : U.rear.z, h = dir > 0 ? U.front.h : U.rear.h; let pen = 0, pl = 0, thing = false;
    for (const l of [-w, 0, w]) { const e = floorAt(V, s.x + sn * z + cs * l, s.z + cs * z - sn * l) - (s.y + z * sP + l * sR + h); if (e > pen) { pen = e; pl = l; thing = V.onThing; } }
    if (pen < 0.004 || pen > 1.2) continue;
    const X = s.x + sn * z + cs * pl, Z = s.z + cs * z - sn * pl, on = v * dir;
    if (!V.freeing && pen > (on < 2.6 ? CRAWL : on < 4 ? CRAWL - (CRAWL - GIVE) * (on - 2.6) / 1.4 : GIVE) && thing && on > 0.05 && floorAt(V, X, Z) - floorAt(V, X - sn * 0.25 * dir, Z - cs * 0.25 * dir) > Math.max(0.05, pen * 0.4)) {
      // too high for it: as into a wall, low down
      V.heldAt = V.clock; const nx = -sn * dir, nz = -cs * dir; push(V, X, Z, nx, nz, on * 1.06 * massAt(V, X, Z, nx, nz)); const back = Math.min(0.25, on * dt + 0.004); s.x += nx * back; s.z += nz * back;
      if (on > 1.2) { s.damage = clamp(s.damage + crashDamage(on) * 0.8, 0, 1); V.events.push({ type: 'collision', kind: 'kerb', low: h + pen + 0.1, intensity: clamp(on / 25, 0, 1), x: X, z: Z, nx, nz, speed: on }); }
      continue;
    }
    lift(V, z, pl, Math.min(pen, 0.025)); if (V.vUp < 0) V.vUp *= 0.5; if (pen > 0.012) { scrape = Math.max(scrape, pen); sx = X; sz = Z; }
  }
  // (between the axles only where a wheel has just been over an edge)
  if (V.clock - (V.edgeAt ?? -9) < 3) for (const l of [-w, w]) for (const f of [0.35, -0.35]) {
    const z = V.fMean + f, e = floorAt(V, s.x + sn * z + cs * l, s.z + cs * z - sn * l) - (s.y + z * sP + l * sR + U.mid); if (e < 0.004 || e > 0.8) continue;
    lift(V, z, l, Math.min(e, 0.02)); if (V.vUp < 0) V.vUp *= 0.5; if (e > 0.012) { scrape = Math.max(scrape, e); sx = s.x + cs * l; sz = s.z - sn * l; }
  }
  if (scrape > 0) {
    V.heldAt = V.clock; if (V.freeing) return;
    // (metal on stone: it drags, and leaves its mark)
    const sp = Math.hypot(s.vx, s.vz), k = sp > 0.2 ? Math.max(0, 1 - (sp < 3 ? 1.2 : Math.min(5, 1.2 + (sp - 3) * 1.3)) * dt / sp) : 1;   // (hard at speed; at a crawl it slides off: it held the car as if glued)
    s.vx *= k; s.vz *= k;
    if (sp > 2 && V.clock - (V.scrapedAt ?? -9) > 0.2) { V.scrapedAt = V.clock; s.damage = clamp(s.damage + 0.0004 * sp, 0, 1); V.events.push({ type: 'scrape', x: sx, z: sz, speed: sp }); }
  }
}
