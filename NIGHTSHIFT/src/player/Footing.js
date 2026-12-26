// What someone on foot can stand on besides the ground: the top of a low wall, a step, a bench, a platform, the bonnet and the roof
// of a car (which takes them along when it moves). Anything up to a step high is stepped onto; higher is climbed or jumped onto.
export const STEP = 0.42;
const INDOORS = 0.2;   // (a house's step, a mat: not up onto the bed, the sofa and the low table, as one walked)

// how high each kind of vehicle is (the rest: a car's 1.48 m), and which can't be stood on
const HIGH = { bus: 3.2, ksrtc: 3.2, pvtbus: 3.2, pvtbus2: 3.2, lorry: 3.2, truck: 3.2, traffic_truck: 2.9, van: 2.2, minitruck: 2.0, suv: 1.85, scorpio: 1.92, bolero: 1.88, thar: 1.84, ertiga: 1.69, brezza: 1.64, m800: 1.41, auto: 1.75 };
const TALL = 2.05;

// a vehicle's top above its wheels' ground at a place on it (lx across, lz along, front +): bonnet, windscreen, roof, boot
export function topOf(q, lx, lz) {
  if (q.h >= TALL || q.bike) return q.h;
  const f = lz / q.l, hood = q.h * 0.63, up = (a, b) => Math.min(1, Math.max(0, (f - a) / (b - a)));
  if (f > 0.06) return hood + (q.h - hood) * (1 - up(0.06, 0.24));
  if (q.long) return q.h;                                   // (an SUV, a hatchback: roof to the back)
  return hood + (q.h - hood) * up(-0.4, -0.27);
}

export class Footing {
  constructor(of) { this.of = of; this.cars = []; this.solid = []; this.on = null; this._pool = []; }

  get step() { return this.of.game.interiors?.active ? INDOORS : STEP; }
  // the solid things and the vehicles about, once a frame
  look() {
    const of = this.of, g = of.game, s = of.state, V = this.cars; V.length = 0; this.solid.length = 0;
    of._statics(s.x - 1.3, s.z - 1.3, s.x + 1.3, s.z + 1.3, this.solid);
    if (g.interiors?.active) return;
    const add = (ref, x, z, y, yaw, w, l, h, v, bike, long) => { if (!(Math.abs(x - s.x) < 9 && Math.abs(z - s.z) < 9 && y > -1e4)) return; const q = this._pool[V.length] ||= {}; q.ref = ref; q.x = x; q.z = z; q.y = y || 0; q.yaw = yaw; q.cos = Math.cos(yaw); q.sin = Math.sin(yaw); q.w = w; q.l = l; q.h = h; q.v = v; q.bike = bike; q.long = long; V.push(q); };
    for (const v of [g.player, ...of.parked, ...(g.police?.vehicles() || []), ...(g.races?.vehicles() || []), ...(g.rivals?.vehicles() || []), ...(g.net?.proxies() || [])]) {
      if (!v || v.gone) continue; const q = v.state, w = v.p.width || 1.9, l = v.p.length || 4.5, id = v.carId || v.type, h = v.p.height || v.spec?.hgt || HIGH[id] || (l > 6 ? 3 : 1.42);
      add(v, q.x, q.z, q.y, q.yaw, w, l, h, Math.hypot(q.vx || 0, q.vz || 0), w < 1.05, h > 1.6);
    }
    for (const c of g.traffic?.cars || []) if (c.state !== 'gone') { const w = c.spec?.w || 1.9, l = c.spec?.l || 4.6, h = HIGH[c.type] || 1.48; add(c, c.x, c.z, c.y, c.yaw, w, l, h, Math.abs(c.v || 0), w < 1.05 || c.type === 'auto', h > 1.6 || l < 3.7); }
  }

  // the highest thing one can be standing on at (x, z) without climbing, from height y; `on`: the vehicle, if it's one
  at(x, z, y, pad = 0.1, ground = this.of._ground(x, z)) {
    let best = ground, on = null; const most = y + this.step;
    for (const c of this.solid) {
      if (c.off || c.h <= best || c.h > most) continue; const dx = x - c.cx, dz = z - c.cz;
      if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + pad && Math.abs(dx * c.sin + dz * c.cos) < c.hz + pad) { best = c.h; on = null; }
    }
    for (const q of this.cars) {
      const t = this.over(q, x, z, pad); if (t === null || t <= best || t > most) continue; best = t; on = q;
    }
    this.hit = on; return best;
  }
  // a vehicle's top at (x, z), or null beside it
  over(q, x, z, pad = 0) {
    const dx = x - q.x, dz = z - q.z, lx = dx * q.cos - dz * q.sin, lz = dx * q.sin + dz * q.cos, hw = q.w / 2, hl = q.l / 2;
    if (Math.abs(lx) > hw + pad || Math.abs(lz) > hl + pad) return null; return q.y + topOf(q, lx, Math.max(-hl, Math.min(hl, lz)));
  }
  // does it stand in the way of someone at (x, z) with their feet at y (rather than under them)?
  blocks(q, x, z, y) {
    const dx = x - q.x, dz = z - q.z, hw = q.w / 2, hl = q.l / 2, lx = Math.max(-hw, Math.min(hw, dx * q.cos - dz * q.sin)), lz = Math.max(-hl, Math.min(hl, dx * q.sin + dz * q.cos));
    return q.y + topOf(q, lx, lz) > y + this.step;
  }

  // standing on a vehicle: where on it
  hold(q) { if (!q) { this.on = null; return; } const s = this.of.state, dx = s.x - q.x, dz = s.z - q.z; this.on = { ref: q.ref, lx: dx * q.cos - dz * q.sin, lz: dx * q.sin + dz * q.cos, yaw: q.yaw }; }
  // it has moved: they with it. Its speed, or 0
  carry() {
    const o = this.on; if (!o) return 0; const q = this.cars.find((c) => c.ref === o.ref); if (!q) { this.on = null; return 0; }
    const s = this.of.state, x = q.x + o.lx * q.cos + o.lz * q.sin, z = q.z - o.lx * q.sin + o.lz * q.cos; let d = q.yaw - o.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    if (!(Math.hypot(x - s.x, z - s.z) < 4)) { this.on = null; return 0; }
    s.x = x; s.z = z; s.yaw += d; return q.v;
  }
}
