// Looking at the view: stopped at a place made for it (a landmark's `vista` in its map: { x, z, up, yaw, sweep, near }), J takes the camera out over the
// rail and slowly across the country, what is out there named and how far off it is. J again, or anything that drives, and it is back behind the car.
const hyp = Math.hypot, MOST = 9;

/** The one of them you are at: near enough to where it is looked from, or null. */
export function vistaAt(list, x, z) { let best = null, least = Infinity; for (const v of list) { const d = hyp(v.x - x, v.z - z); if (d < (v.near ?? 34) && d < least) { least = d; best = v; } } return best; }

/**
 * Which names are shown, and where: of those before the camera, the nearest first (other viewpoints, `minor`, last), none over another. items: [{ name, px, py, d }] (px, py: pixels;
 * d: m; py null: behind); w: the screen's width.
 */
export function lay(items, w, most = MOST) {
  const out = []; for (const q of items.filter((i) => i.py !== null && i.px > 40 && i.px < w - 40).sort((a, b) => !!a.minor - !!b.minor || a.d - b.d)) { const half = 34 + q.name.length * 3.9; if (out.length < most && out.every((o) => Math.abs(o.px - q.px) > half + o.half)) out.push({ ...q, half }); } return out;
}

export class Vista {
  constructor(game) {
    this.g = game; this.at = null; this.on = null; this.t = 0; this.wait = 0; this.told = null; this.places = []; this.list = []; this.known = 0;
    this.el = document.createElement('div'); this.el.id = 'vista'; this.el.className = 'hidden'; document.getElementById('hud')?.appendChild(this.el); this.tags = [];
  }
  /** The views and the places of the maps that are in. */
  read() {
    const R = this.g.world.regions || []; if (this.known === R.length) return; this.known = R.length; this.list = []; this.places = [];
    for (const r of R) {
      for (const L of r.map.landmarks || []) if (L.vista) this.list.push({ ...L.vista, name: L.name, x: L.vista.x + r.cx, z: L.vista.z + r.cz });
      for (const b of r.map.beacons || []) this.places.push({ name: b.name, x: b.x + r.cx, z: b.z + r.cz, minor: / View$/.test(b.name) }); if (r.map.station) this.places.push({ name: r.map.vistaTown || r.map.station.name, x: r.map.station.x + r.cx, z: r.map.station.z + r.cz });
    }
  }

  /** dt s on, before the events' own J: true if J was for this. ctrl: the pedals and the wheel. */
  update(dt, ctrl) {
    const g = this.g, v = g.vehicle, I = g.input, still = Math.abs(v.speed) < 0.6; if ((this.wait -= dt) <= 0) { this.wait = 0.4; this.read(); this.at = this.list.length && still ? vistaAt(this.list, v.pos.x, v.pos.z) : null; }
    if (this.on) {
      this.t += dt; const go = ctrl.throttle > 0.05 || ctrl.brake > 0.05 || Math.abs(ctrl.steer) > 0.3 || !still; if ((go && this.t > 0.4) || I.consume('event') || I.consume('camera')) this.leave(); return true;
    }
    if (!this.at) { if (!still) this.told = null; return false; }
    if (g.events?.canPress) return false; if (this.told !== this.at.name) { this.told = this.at.name; g.hud.hint(`${this.at.name[0].toUpperCase()}${this.at.name.slice(1)}: ${I.device === 'touch' ? 'EVENT' : I.device === 'gamepad' ? 'press the right stick' : 'J'} to look at the view`, 6); }
    if (!I.consume('event')) return false; this.enter(this.at); return true;
  }
  enter(V) { const g = this.g, y = g.world.height(V.x, V.z) + V.up; this.on = V; this.t = 0; g.cam.lookFrom({ p: [V.x, y, V.z], yaw: V.yaw, sweep: V.sweep, down: V.down ?? 0.13 }); this.el.classList.remove('hidden'); document.body.classList.add('vista'); }
  leave() { const g = this.g; this.on = null; g.cam.lookFrom(null); this.el.classList.add('hidden'); document.body.classList.remove('vista'); }

  /** The names over what they name, after the camera has been put where it is. */
  draw(camera, w, h) {
    if (!this.on) return; const [cx, , cz] = this.g.cam.vista.p, k = Math.min(1, Math.max(0, (this.t - 1.8) / 1)), v = (this._v ||= camera.position.clone());
    const items = this.places.map((p) => { const d = hyp(p.x - cx, p.z - cz); if (d < 90) return { py: null }; p.y ??= this.g.world.height(p.x, p.z); v.set(p.x, p.y + 12, p.z).project(camera); return { name: p.name, d, minor: p.minor, px: (v.x + 1) / 2 * w, py: v.z < 1 && Math.abs(v.x) < 1.05 ? (1 - v.y) / 2 * h : null }; });
    const L = lay(items, w); while (this.tags.length < L.length) { const e = document.createElement('div'); e.append(document.createElement('b'), document.createElement('span'), document.createElement('i')); this.el.append(e); this.tags.push(e); }
    this.tags.forEach((e, i) => { const q = L[i]; e.style.opacity = q ? k : 0; if (!q) return; const top = Math.max(64, Math.min(h * 0.62, q.py - 74)); e.style.transform = `translate(${q.px.toFixed(1)}px, ${top.toFixed(1)}px) translateX(-50%)`; if (e.firstChild.textContent !== q.name) e.firstChild.textContent = q.name; const far = q.d < 950 ? `${Math.round(q.d / 50) * 50} m` : `${(q.d / 1000).toFixed(1)} km`; if (e.children[1].textContent !== far) e.children[1].textContent = far; e.lastChild.style.height = `${Math.max(8, Math.min(h * 0.5, q.py - top - 34)).toFixed(0)}px`; });
  }
}
