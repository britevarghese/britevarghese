// Kerala's police as there really is of it: each of its 498 stations (OpenStreetMap, tools/kerala/build_police.py) has two jeeps, and there are no others. One is out on its beat while the other stands
// at the station, turn about; neither leaves the station's own area, half way to the stations round it. Whoever comes - to a chase, an accident, a checking point - comes from there, the nearest first,
// and is missing there meanwhile; a wrecked one for a good while. (Two were kept within three hundred metres of the player wherever they went, and all others came out of nowhere)
import { clamp } from '../core/util.js';

const BASE = 'assets/world/kerala/', BEAT = 8, POST = [300, 540], OUT = [420, 780], LOST = 1200, WAKE = 5000;
const hash = (a, b = 0) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export class Stations {
  constructor(game) {
    this.game = game; this.list = []; this.T = 0; this.wait = 0;
    this.ready = fetch(`${BASE}police.json`).then((r) => (r.ok ? r.json() : [])).then((L) => { this.set(L); }).catch(() => {});
  }
  set(L) {
    this.list = L.map(([x, z, name], i) => ({ i, x, z, name: name || 'Police Station', r: 6000, cars: [] }));
    for (const s of this.list) { let d = 9000; for (const o of this.list) if (o !== s) d = Math.min(d, Math.hypot(o.x - s.x, o.z - s.z)); s.r = clamp(d * 0.55, 900, 4200); s.cars = [0, 1].map((n) => ({ st: s, n, at: 'post', x: s.x, z: s.z, until: 0, leg: 0, back: 0 })); }
  }
  /** the station whose area this is */
  of(x, z) { let b = null, bd = 1e12; for (const s of this.list) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; b = s; } } return b; }
  near(x, z, r) { return this.list.filter((s) => Math.abs(s.x - x) < r && Math.abs(s.z - z) < r); }

  // where each is that nobody sees: at the station, or going round its area
  update(dt, f) {
    this.T += dt; if ((this.wait -= dt) > 0) return; this.wait = 0.5; const T = this.T;
    for (const s of this.near(f.x, f.z, WAKE)) for (const c of s.cars) {
      if (c.at === 'away') { if (T > c.back) this._post(c, T); continue; } if (c.at === 'called' || c.at === 'real') continue;
      // (first seen: one of the two out already, somewhere on its round)
      if (!c.until) { const out = (s.i + c.n) % 2 === 0; c.at = out ? 'beat' : 'post'; c.until = T + (out ? OUT : POST)[0] * (0.2 + 0.8 * hash(s.i, c.n)); if (out) { const q = this._place(c); c.x = q[0]; c.z = q[1]; c.leg++; } }
      if (c.at === 'post') { if (T > c.until && s.cars[1 - c.n].at === 'post') { /* (never both out: it leaves once the other's back) */ c.at = 'beat'; c.until = T + OUT[0] + (OUT[1] - OUT[0]) * Math.random(); } continue; }
      const q = T > c.until ? [s.x, s.z] : this._place(c), dx = q[0] - c.x, dz = q[1] - c.z, d = Math.hypot(dx, dz) || 1, go = BEAT * 0.5; if (d < go + 5) { if (T > c.until) this._post(c, T); else c.leg++; } else { c.x += dx / d * go; c.z += dz / d * go; }
    }
  }
  _post(c, T) { c.at = 'post'; c.x = c.st.x; c.z = c.st.z; c.until = T + POST[0] + (POST[1] - POST[0]) * Math.random(); }
  _place(c) { const a = hash(c.st.i * 7 + c.n, c.leg) * Math.PI * 2, r = c.st.r * (0.25 + 0.7 * hash(c.leg, c.st.i * 3 + c.n)); return [c.st.x + Math.sin(a) * r, c.st.z + Math.cos(a) * r]; }

  /** the nearest jeep there is, sent for (and nobody else's then): { st, n, x, z ... }, or null */
  call(x, z, far = 15000) { let b = null, bd = far; for (const s of this.near(x, z, far)) for (const c of s.cars) { if (c.at !== 'post' && c.at !== 'beat') continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; b = c; } } if (b) { b.at = 'called'; b.far = bd; } return b; }
  /** how soon it's there (it was on its way when the call came: not the minutes it would take) */
  eta(c, first = false) { return first ? clamp(c.far / 180, 3, 13) : clamp(c.far / 90, 7, 32); }
  /** out of what it was called for: home, or a wreck, and the station one short for twenty minutes */
  done(c, x, z, wrecked = false) { if (!c) return; if (wrecked) { c.at = 'away'; c.back = this.T + LOST; return; } if (x !== undefined) { c.x = x; c.z = z; } c.at = 'beat'; c.until = this.T; }
}
