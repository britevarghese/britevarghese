// Who stands behind a house can't be seen, and needn't be drawn or moved: the walls near the camera (the boxes one walks into) are kept as a short list, and somebody is behind one if the lines from the camera to
// their left, their middle and their right, a hand's breadth wider than they are, all go right through a box and below its top. Said rather too seldom than once too often: whoever's inside a house, or stands
// against its wall in sight, is never "behind" it, and what's just coming out from behind a corner is let in early.
const R = 95, MAX = 90, SLIM = 0.45;
export class Behind {
  constructor() { this.c = null; this.L = []; this.t = 0; this.x = 1e9; this.z = 1e9; this.q = []; this.on = true; this.cx = this.cy = this.cz = 0; }
  // once a picture, before anybody asks
  at(cam, dt, collision, on = true) {
    this.on = on; if (collision !== this.c) { this.c = collision; this.x = 1e9; this.L.length = 0; }
    const e = cam.matrixWorld.elements; this.cx = e[12]; this.cy = e[13]; this.cz = e[14]; if (!this.c?.query || !this.on) return; this.t -= dt; const far = Math.hypot(this.cx - this.x, this.cz - this.z); if (this.t > 0 && far < 8) return;
    this.t = 0.7; this.x = this.cx; this.z = this.cz; const L = this.L; L.length = 0; for (const c of this.c.query(this.cx - R, this.cz - R, this.cx + R, this.cz + R, this.q)) {
      if (c.kind !== 'building' || c.off || !(c.h < 98) || c.hx < 1.4 || c.hz < 1.4 || c.h < this.cy - 6) continue; const d = Math.hypot(c.cx - this.cx, c.cz - this.cz); c._see = Math.max(c.hx, c.hz) / Math.max(4, d); L.push(c);
    }
    L.sort((a, b) => b._see - a._see); if (L.length > MAX) L.length = MAX; this.q.length = 0;
  }
  // somebody w metres wide to each side, h high, standing at x, y, z
  is(x, y, z, w = 0.8, h = 2.1) {
    if (!this.on || !this.L.length) return false; const dx = x - this.cx, dz = z - this.cz, d = Math.hypot(dx, dz); if (d < 10) return false; const sx = -dz / d * w, sz = dx / d * w; for (const s of [0, 1, -1]) if (!this._through(x + sx * s, y + h, z + sz * s, w)) return false; return true;
  }
  _through(x, y, z, w) {
    const X = this.cx, Y = this.cy, Z = this.cz; for (const c of this.L) {
      const ax = X - c.cx, az = Z - c.cz, bx = x - c.cx, bz = z - c.cz, u0 = ax * c.cos - az * c.sin, v0 = ax * c.sin + az * c.cos, u1 = bx * c.cos - bz * c.sin, v1 = bx * c.sin + bz * c.cos, hx = c.hx - SLIM, hz = c.hz - SLIM;
      // (the one inside it, or right at its wall, isn't behind it)
      if ((Math.abs(u1) < c.hx + w && Math.abs(v1) < c.hz + w) || (Math.abs(u0) < c.hx + 0.6 && Math.abs(v0) < c.hz + 0.6)) continue;
      let a = 0, b = 1; const du = u1 - u0, dv = v1 - v0; if (Math.abs(du) < 1e-6) { if (Math.abs(u0) > hx) continue; } else { let p = (-hx - u0) / du, q = (hx - u0) / du; if (p > q) { const k = p; p = q; q = k; } if (p > a) a = p; if (q < b) b = q; if (a >= b) continue; }
      if (Math.abs(dv) < 1e-6) { if (Math.abs(v0) > hz) continue; } else { let p = (-hz - v0) / dv, q = (hz - v0) / dv; if (p > q) { const k = p; p = q; q = k; } if (p > a) a = p; if (q < b) b = q; if (a >= b) continue; }
      if (Math.max(Y + (y - Y) * a, Y + (y - Y) * b) < c.h - 0.6) return true;
    }
    return false;
  }
}
export const BEHIND = new Behind();
