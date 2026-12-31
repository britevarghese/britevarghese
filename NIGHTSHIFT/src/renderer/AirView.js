// What the camera passes (AirPass, ShutterPass) need to know of the game each picture: the sun, the haze and the mist, whose headlamps are lit near by, which boxes of the picture are vehicles and how they
// move. Kept in lists made once.
const hyp = Math.sqrt;
export class AirView {
  constructor() { this.lamps = new Float32Array(42); this.boxes = { n: 0, a: new Float32Array(108) }; this.air = { sun: null, sunK: 0, dir: null, air: 0, mist: [0, 9, 0], beam: 0, lamps: this.lamps, n: 0, mirror: 0, sky: null, rain: 0 }; this.near = []; this.yaw = new Map(); this.floor = []; this.fi = 0; this.t = 0; }
  _lamp(x, y, z, sn, cs, k) { const v = this.air, q = v.n * 7, L = this.lamps; if (v.n >= 6) return; L[q] = x; L[q + 1] = y; L[q + 2] = z; L[q + 3] = sn * 0.9985; L[q + 4] = -0.055; L[q + 5] = cs * 0.9985; L[q + 6] = k; v.n++; }
  _box(o, x, y, z, yaw, w, l, h, vx, vy, vz, dt) { const B = this.boxes, a = B.a, q = B.n * 12; if (B.n >= 9) return; const was = this.yaw.get(o); let turn = 0; if (was !== undefined && dt > 0) { turn = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)) / dt; if (Math.abs(turn) > 4) turn = 0; } this.seen.set(o, yaw); a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = h; a[q + 4] = Math.sin(yaw); a[q + 5] = Math.cos(yaw); a[q + 6] = w / 2 + 0.16; a[q + 7] = l / 2 + 0.16; a[q + 8] = vx; a[q + 9] = vy; a[q + 10] = vz; a[q + 11] = turn; B.n++; }
  update(g, dt, own) {
    const E = g.env, S = E.state, v = this.air, cam = g.camera.position, L = g.world.layout; this.seen ||= new Map(); this.seen.clear(); this.t += dt;
    // the lowest ground round about: where the mist lies (one place looked at a picture)
    if (L?.groundHeight) { const i = this.fi = (this.fi + 1) % 16, a = i * 2.399, r = 40 + 14 * i, h = g.world.groundKnown?.(cam.x + Math.cos(a) * r, cam.z + Math.sin(a) * r, 4) === false ? NaN : L.groundHeight(cam.x + Math.cos(a) * r, cam.z + Math.sin(a) * r); this.floor[i] = h; let lo = Infinity; for (const q of this.floor) if (q > -50 && q < lo) lo = q; if (lo < 1e9) E.mistFloor = E.mistFloor == null || Math.abs(E.mistFloor - lo) > 60 ? lo : E.mistFloor + (lo - E.mistFloor) * Math.min(1, dt * 0.4); }
    v.sun = E.sun; v.sunK = S.sunK || 0; v.dir = E.sunDirNow; v.sky = S.mirror; v.rain = S.rain || 0; v.air = (S.airK || 0) * (1 - 0.5 * v.rain); v.mist = E.mist || v.mist; const night = S.night || 0, dark = night > 0.35, thick = Math.min(1, v.mist[2] / 0.004);
    v.beam = !E.indoors && (dark || v.rain > 0.5) ? (0.01 + 0.075 * v.rain + 0.05 * thick) * Math.min(1, Math.max(0, (night - 0.25) * 2.5) + 0.12) : 0; v.mirror = E.indoors ? 0 : 1; v.n = 0; this.boxes.n = 0; if (E.indoors) { v.sunK = 0; v.air = 0; }
    const P = g.player, s = P?.state, R = P?.renderer; if (s && R?.group.visible !== false) {
      const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), p = P.p, mk = R.markers || {}, lit = R.lampMode === 'high' || (R.lampMode !== 'off' && (dark || v.rain > 0.5)); this._box(P, s.x, s.y, s.z, s.yaw, p.width || 1.8, p.length || 4.4, (p.height || 1.9) + 0.5, s.vx || 0, 0, s.vz || 0, dt);
      if (own && lit && v.beam) for (const [k, i] of [['light_head_L', 0], ['light_head_R', 1]]) { const m = mk[k]?.position; if (m && !R.lightsBroken?.[i]) this._lamp(s.x + sn * m.z + cs * m.x, s.y + m.y, s.z + cs * m.z - sn * m.x, sn, cs, R.lampMode === 'high' ? 1.3 : 0.8); }
    }
    // the nearest of the others
    const N = this.near; N.length = 0; for (const c of g.replay?.active ? [] : g.traffic?.renderList || []) { const dx = c.x - cam.x, dz = c.z - cam.z, d = dx * dx + dz * dz; if (d < 8100) { c._d2 = d; N.push(c); } } for (const u of g.police?.units || []) { const q = u.vehicle?.state; if (q) { const dx = q.x - cam.x, dz = q.z - cam.z; if (dx * dx + dz * dz < 8100) this._box(u, q.x, q.y, q.z, q.yaw, 1.9, 4.6, 2.3, q.vx || 0, 0, q.vz || 0, dt); } }
    N.sort((a, b) => a._d2 - b._d2); for (let i = 0; i < N.length && i < 8; i++) { const c = N[i], sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), T = g.trafficRenderer?.types?.[c.type], l = T?.length || 4.4, bike = !!c.spec?.bike, sp = c.v || 0; this._box(c, c.x, c.y, c.z, c.yaw, bike ? 0.9 : l > 7 ? 2.7 : 1.9, l, bike ? 1.95 : l > 7 ? 3.6 : 2.1, sn * sp, 0, cs * sp, dt); if (dark && v.beam && !c.parked && T?.head) { const y = T.head.y, w = T.head.x; for (const x of w > 0.15 && v.n < 5 ? [w, -w] : [bike ? w : 0]) this._lamp(c.x + sn * T.head.z + cs * x, c.y + y, c.z + cs * T.head.z - sn * x, sn, cs, bike ? 0.6 : 0.7); } }
    const t = this.yaw; this.yaw = this.seen; this.seen = t; return this;
  }
}
