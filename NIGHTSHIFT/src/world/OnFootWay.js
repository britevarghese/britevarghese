// A way on foot of a few dozen metres, for those who have something to do on the road: medics with a stretcher, a policeman, whoever runs over to help. Round the vehicles standing about and the walls, never through
// them: from corner to corner of what's in the way. And before each step a look whether something's coming that couldn't stop.
const hyp = (a, b) => Math.sqrt(a * a + b * b);

/** what's solid near the line from a to b, grown by r: [{ x, z, s, c, hx, hz }] */
export function solids(game, ax, az, bx, bz, r, skip = null) {
  const L = [], T = game.traffic, x0 = Math.min(ax, bx) - 12, x1 = Math.max(ax, bx) + 12, z0 = Math.min(az, bz) - 12, z1 = Math.max(az, bz) + 12, mx = (ax + bx) / 2, mz = (az + bz) / 2, put = (x, z, yaw, w, l) => { if (x > x0 && x < x1 && z > z0 && z < z1) L.push({ x, z, s: Math.sin(yaw), c: Math.cos(yaw), hx: w / 2 + r, hz: l / 2 + r, d: hyp(x - mx, z - mz) }); };
  for (const c of T?.cars || []) if (c !== skip && !(c.state === 'drive' && c.v > 2)) put(c.x, c.z, c.yaw, c.spec?.w || 1.8, c.spec?.l || 4.4);
  for (const v of T?.dyn || []) { const s = v.physics?.s, P = v.physics?.p; if (s && v !== skip && hyp(s.vx, s.vz) < 2) put(s.x, s.z, s.yaw, P?.width || 1.9, P?.length || 4.5); }
  for (const c of game.world.planner?.parked || []) if (!c.gone && c.x > x0 && c.x < x1 && c.z > z0 && c.z < z1) put(c.x, c.z, c.rot, 1.8, 4.3);
  const y = game.world.layout.groundHeight(mx, mz); for (const k of game.world.collision?.query(x0, z0, x1, z1, []) || []) { if (k.off || k.kind === 'none' || k.broken || (k.h ?? 9) < y + 0.35) continue; L.push({ x: k.cx, z: k.cz, s: k.sin, c: k.cos, hx: k.hx + r, hz: k.hz + r, d: hyp(k.cx - mx, k.cz - mz) - Math.max(k.hx, k.hz) }); }
  return L.length > 40 ? L.sort((a, b) => a.d - b.d).slice(0, 40) : L;
}
const inside = (B, x, z, k = 0.03) => { const dx = x - B.x, dz = z - B.z; return Math.abs(dx * B.c - dz * B.s) < B.hx - k && Math.abs(dx * B.s + dz * B.c) < B.hz - k; };
// does the line cross it
function cuts(B, ax, az, bx, bz) {
  const X = ax - B.x, Z = az - B.z, U = bx - B.x, V = bz - B.z, x0 = X * B.c - Z * B.s, z0 = X * B.s + Z * B.c, dx = U * B.c - V * B.s - x0, dz = U * B.s + V * B.c - z0, hx = B.hx - 0.03, hz = B.hz - 0.03; let a = 0, b = 1;
  for (const [o, d, h] of [[x0, dx, hx], [z0, dz, hz]]) { if (Math.abs(d) < 1e-7) { if (Math.abs(o) >= h) return false; continue; } let p = (-h - o) / d, q = (h - o) / d; if (p > q) { const t = p; p = q; q = t; } if (p > a) a = p; if (q < b) b = q; if (a >= b) return false; } return true;
}
/** [[x, z], ...] from a to b (b the last of them), or null where there's no way */
export function wayOnFoot(game, ax, az, bx, bz, r = 0.35, skip = null) {
  // (whoever stands against something already, or is going right up to it: that one counts for just as big as it is, not a step wider. Left out altogether, they went straight through it: through the fire engine beside their own.
  // Only what they're truly inside of doesn't count)
  const S = []; for (const B of solids(game, ax, az, bx, bz, r, skip)) { if (!inside(B, ax, az) && !inside(B, bx, bz)) { S.push(B); continue; } B.hx = Math.max(0.05, B.hx - r + 0.04); B.hz = Math.max(0.05, B.hz - r + 0.04); if (!inside(B, ax, az) && !inside(B, bx, bz)) S.push(B); } const free = (x, z, u, v) => !S.some((B) => cuts(B, x, z, u, v)); if (free(ax, az, bx, bz)) return [[bx, bz]];
  const N = [[ax, az], [bx, bz]]; for (const B of S) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i * (B.hx + 0.05), v = j * (B.hz + 0.05), x = B.x + u * B.c + v * B.s, z = B.z - u * B.s + v * B.c; if (!S.some((Q) => inside(Q, x, z))) N.push([x, z]); }
  const D = N.map(() => Infinity), P = N.map(() => -1), done = N.map(() => false); D[0] = 0;
  for (;;) { let k = -1, best = Infinity; for (let i = 0; i < N.length; i++) if (!done[i] && D[i] < Infinity) { const e = D[i] + hyp(N[i][0] - bx, N[i][1] - bz); if (e < best) { best = e; k = i; } } if (k < 0) return null; if (k === 1) break; done[k] = true; for (let i = 1; i < N.length; i++) { if (done[i]) continue; const d = D[k] + hyp(N[i][0] - N[k][0], N[i][1] - N[k][1]); if (d < D[i] && d < 90 && free(...N[k], ...N[i])) { D[i] = d; P[i] = k; } } }
  const W = []; for (let k = 1; k > 0; k = P[k]) W.unshift(N[k]); return W;
}
/** will a vehicle be at (x, z) before it could stop? (r: how wide whoever stands there is) */
export function coming(game, x, z, r = 0.35) {
  const at = (X, Z, yaw, v, w, l) => { const dx = x - X, dz = z - Z; if (dx > 16 || dx < -16 || dz > 16 || dz < -16) return false; const s = Math.sin(yaw), c = Math.cos(yaw), a = dx * s + dz * c; return v > 0.6 && Math.abs(dx * c - dz * s) < w / 2 + r + 0.1 && a > 0 && a < l / 2 + 0.5 + v * 1.1; };
  for (const c of game.traffic?.cars || []) if ((c.state === 'drive' || c.state === 'knocked') && at(c.x, c.z, c.yaw, c.v || 0, c.spec?.w || 1.8, c.spec?.l || 4.4)) return true;
  for (const o of game.traffic?.dyn || []) { const s = o.physics?.s, P = o.physics?.p; if (s && at(s.x, s.z, s.yaw, s.vx * Math.sin(s.yaw) + s.vz * Math.cos(s.yaw), P?.width || 1.9, P?.length || 4.5)) return true; } return false;
}

/** One who walks such ways: to(x, z) says where, step() takes them on (x, z, yaw are theirs), true once they're there */
export class Walker {
  constructor(game, x, z, yaw = 0, r = 0.35) { Object.assign(this, { game, x, z, yaw, r, v: 0, way: null, tx: 1e9, tz: 1e9, t: 0, still: 0, skip: null }); }
  // out from the side of whatever rolls by or stands there: an officer walked along into a mini truck that was going round the wreck
  _off(dt) {
    const T = this.game.traffic, out = (x, z, yaw, w, l) => { const dx = this.x - x, dz = this.z - z; if (dx > 7 || dx < -7 || dz > 7 || dz < -7) return; const s = Math.sin(yaw), c = Math.cos(yaw), a = dx * c - dz * s, b = dx * s + dz * c, u = w / 2 + 0.22 - Math.abs(a), v = l / 2 + 0.22 - Math.abs(b); if (!(u > 0 && v > 0)) return; const m = Math.min(u < v ? u : v, 3.5 * dt); if (u < v) { const k = (Math.sign(a) || 1) * m; this.x += k * c; this.z -= k * s; } else { const k = (Math.sign(b) || 1) * m; this.x += k * s; this.z += k * c; } };
    for (const c of T?.cars || []) if (c !== this.skip) out(c.x, c.z, c.yaw, c.spec?.w || 1.8, c.spec?.l || 4.4); for (const v of T?.dyn || []) { const s = v.physics?.s, P = v.physics?.p; if (s && v !== this.skip) out(s.x, s.z, s.yaw, P?.width || 1.9, P?.length || 4.5); }
  }
  to(x, z) { if (hyp(x - this.tx, z - this.tz) > 0.25) { this.tx = x; this.tz = z; this.way = null; this.t = 0; } return this; }
  step(dt, speed = 1.5, near = 0.14) {
    const d = hyp(this.tx - this.x, this.tz - this.z); if (d < near) { this.v = 0; this.still = 0; return true; }
    // (looked at anew every second and a half: things move. No way at all: straight on after a few seconds, rather than never)
    if ((this.t -= dt) <= 0 || !this.way?.length) { const W = wayOnFoot(this.game, this.x, this.z, this.tx, this.tz, this.r, this.skip); if (W) this.way = W; else if (this.still > 5) this.way = [[this.tx, this.tz]]; else { this.way = null; this.still += dt; this.v = 0; this.t = 0.4; return false; } this.t = 1.5; }
    const q = this.way[0], dx = q[0] - this.x, dz = q[1] - this.z, l = hyp(dx, dz); if (l < 0.12 && this.way.length > 1) { this.way.shift(); return false; }
    const ux = dx / (l || 1), uz = dz / (l || 1); if (coming(this.game, this.x + ux * 0.9, this.z + uz * 0.9, this.r) && !coming(this.game, this.x, this.z, this.r)) { this.v = 0; return false; }
    const k = Math.min(l, speed * Math.min(1, d / 0.5 + 0.35) * dt); this.x += ux * k; this.z += uz * k; this.v = k / (dt || 1); this.still = 0; if (d > 0.9) this._off(dt);
    let e = Math.atan2(ux, uz) - this.yaw; while (e > Math.PI) e -= Math.PI * 2; while (e < -Math.PI) e += Math.PI * 2; this.yaw += e * Math.min(1, dt * 7); return false;
  }
}
