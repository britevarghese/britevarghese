// The scout drone in the game (game/Drone.js flies it): up from the car's roof while the car stands on its brakes, its picture instead of ours, the pedals and the wheel its sticks. F marks the place it
// looks at and lays the way there. The world goes on meanwhile. 5 sends it up, and calls it home. (On 'low' in the Wilds its picture is 1.4 million triangles from 25 m up, the car's 0.8.)
import * as THREE from 'three';
import { Drone, meets, BATTERY, REACH } from '../game/Drone.js';

const icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;

export class Scout {
  constructor(game) {
    this.g = game; const w = game.world; this.tmp = []; this.drone = new Drone({ ground: (x, z) => { const h = w.height(x, z), q = w.water ? w.water(x, z) : -Infinity; return q > h ? q : h; }, trunks: (x, z, r) => { this.tmp.length = 0; if (w.treesNear) w.treesNear(x, z, r, this.tmp); for (const t of this.tmp) t.h = t.tree ? t.top : 0; return this.tmp; } });
    this._q = new THREE.Quaternion(); this._t = new THREE.Quaternion(); this._v = new THREE.Vector3(); this.sway = 0; this.t = 0;
  }
  get on() { return this.drone.flying; }

  /** Why it can't go up now, or ''. */
  get stops() {
    const g = this.g, v = g.vehicle, e = g.events; if (e?.racing || e?.inRace || (e?.run && e.run.phase !== 'finished')) return 'Not in a race: the drone stays in the car'; if (g.highways?.on && ['chase', 'evade', 'bust'].includes(g.highways.pursuit?.state)) return 'Not now: the police are after you';
    if (Math.abs(v.speed) > 0.8 || Math.hypot(v.vel.x, v.vel.y, v.vel.z) > 1.2) return 'Stop first: the drone goes up from a car that stands still'; if (v.up.y < 0.55) return 'The car has to be on its wheels'; if (this.drone.charge < BATTERY * 0.2) return `The drone is charging: ${Math.round(this.drone.charge / BATTERY * 100)}%`; return '';
  }
  /** On the car's roof. */
  get roof() { const g = this.g, s = g.spec, v = g.vehicle, up = (s.roofY || 1.8) + (s.raise || 0) - s.cgHeight + 0.12; return { x: v.pos.x + v.up.x * up, y: v.pos.y + v.up.y * up, z: v.pos.z + v.up.z * up }; }

  /** 5, or the menu's button: up, or home. */
  press() {
    const g = this.g, D = this.drone; if (this.on) { if (D.state !== 'home') { D.recall(); g.hud.hint('The drone is on its way home', 2.5); } return; } const why = this.stops; if (why) { g.hud.hint(why, 3); return; }
    const r = this.roof, q = g.vehicle.quat, yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); if (!D.launch(r.x, r.y, r.z, yaw)) return; if (g.vista?.on) g.vista.leave(); this.view = g.cam.mode; g.cam.mode = 'chase'; g.cam.lookFrom({ p: [r.x, r.y, r.z], yaw, sweep: 0, down: 0 }); g.cam.vista.fly = (c, dt) => this.film(c, dt); g.renderer.camera.userData.cut = true;
    this.build(); this.el.classList.remove('hidden'); document.body.classList.add('scouting'); this.told = 0;
  }
  land() { const g = this.g; g.cam.lookFrom(null); g.cam.mode = this.view; g.renderer.camera.userData.cut = true; this.el.classList.add('hidden'); document.body.classList.remove('scouting'); g.audio.fly?.(0, 0); if (this.high) g.treeRange(this.high = false); g.hud.hint('The drone is back in the car, and charging', 2.5); }
  /** Down at once, wherever it is: the car has been taken somewhere else, or a page of the game's own comes over it. */
  drop() { if (!this.on) return; this.drone.state = 'off'; this.land(); }

  /** dt s on; ctrl: the pedals and the wheel, the mouse. True while they are the drone's. */
  update(dt, ctrl, held) {
    const D = this.drone, g = this.g, I = g.input; if (!this.on) { D.step(dt, {}); return false; } this.t += dt; const r = this.roof; if (Math.hypot(r.x - D.home.x, r.z - D.home.z) > 40) { this.drop(); return false; }
    const c = held ? {} : { ahead: ctrl.throttle - ctrl.brake, turn: ctrl.steer, rise: ctrl.winch, fast: I.any('ShiftLeft', 'ShiftRight') || I.any('Space'), lookX: ctrl.lookX, lookY: ctrl.lookY }; if (!held && I.consume('hook')) this.mark(); for (const k of ['camera', 'shiftUp', 'shiftDown', 'recover', 'event']) I.consume(k);
    const was = D.state; D.step(dt, c, r); if (was !== 'home' && D.state === 'home' && D.why) g.hud.hint('Battery low: the drone is on its way home', 4); if (!this.on) { this.land(); return true; } this.show(dt); g.audio.fly?.(0.5 + 0.5 * Math.min(1, Math.hypot(D.v.x, D.v.z) / 19 + Math.max(0, D.v.y) / 6), D.away); return true;
  }

  /** Its camera, held level by its gimbal: it feels a little of the wind, more the faster it goes. */
  film(cam, dt) {
    const D = this.drone, v = Math.hypot(D.v.x, D.v.z), k = 0.0022 + 0.0002 * v, t = this.t; this.sway += ((-D.turn * v) * 0.0035 - this.sway) * Math.min(1, dt * 4); const e = this._e ||= new THREE.Euler(0, 0, 0, 'YXZ');
    cam.position.set(D.p.x, D.p.y - 0.06, D.p.z); e.set(D.look + k * Math.sin(t * 5.1), D.yaw + Math.PI + k * Math.sin(t * 3.7 + 1), this.sway + k * Math.sin(t * 2.9 + 2)); cam.quaternion.setFromEuler(e); if (cam.fov !== 72 || cam.near !== 0.12) { cam.fov = 72; cam.near = 0.12; cam.updateProjectionMatrix(); } const c = Math.cos(D.look) * 7; this.g.cam.look.set(D.p.x + Math.sin(D.yaw) * c, D.p.y + Math.sin(D.look) * 7, D.p.z + Math.cos(D.yaw) * c);   // (leaves close before it are let through: vegetation's seeThrough)
  }

  /** The place it looks at, marked, and the way there from the car. */
  mark() {
    const g = this.g, D = this.drone, c = Math.cos(D.look), m = meets((x, z) => g.world.height(x, z), D.p.x, D.p.y, D.p.z, Math.sin(D.yaw) * c, Math.sin(D.look), Math.cos(D.yaw) * c); if (!m) { g.hud.hint('Nothing to mark there: look at the ground', 2.5); return; }
    g.setRoute({ kind: 'point', name: 'The place the drone marked', x: m.x, z: m.z }); this.flash = 0.6;
  }

  build() {
    if (this.el) return; const el = this.el = document.createElement('div'); el.id = 'scout'; el.className = 'hidden';
    el.innerHTML = `<canvas width="160" height="90"></canvas><i class="sc-tl"></i><i class="sc-tr"></i><i class="sc-bl"></i><i class="sc-br"></i><i class="sc-x"></i>
      <div class="sc-bar"><b>${icon('camera')}Scout drone</b><span class="sc-bat"><i><u></u></i><em></em></span><span class="sc-sig">${icon('beacon')}<em></em></span></div>
      <div class="sc-num"><span><em data-n="h"></em><small>height</small></span><span><em data-n="v"></em><small>speed</small></span><span><em data-n="d"></em><small>from the car</small></span></div>
      <div class="sc-keys"><span><kbd>W</kbd><kbd>S</kbd> ahead, back</span><span><kbd>A</kbd><kbd>D</kbd> turn</span><span><kbd>E</kbd><kbd>Q</kbd> up, down</span><span>mouse: look</span><span><kbd>Shift</kbd> faster</span><span><kbd>F</kbd> mark the place</span><span><kbd>5</kbd> home</span></div>`;
    document.getElementById('hud').appendChild(el); this.n = Object.fromEntries([...el.querySelectorAll('[data-n]')].map((e) => [e.dataset.n, e])); this.noise = el.querySelector('canvas'); this.nx = this.noise.getContext('2d'); this.dots = this.nx.createImageData(160, 90);
  }

  show(dt) {
    const D = this.drone, el = this.el, S = D.signal; if ((this.wait = (this.wait || 0) - dt) > 0) return; this.wait = 0.09; const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, over = D.p.y - D.land.ground(D.p.x, D.p.z), high = over > (this.high ? 9 : 14); if (high !== !!this.high) this.g.treeRange(this.high = high);
    put(this.n.h, `${over.toFixed(over < 10 ? 1 : 0)} m`); put(this.n.v, `${Math.round(Math.hypot(D.v.x, D.v.z) * 3.6)} km/h`); put(this.n.d, `${Math.round(D.away)} m`); const b = D.charge / BATTERY, B = el.querySelector('.sc-bat'); put(B.querySelector('em'), `${Math.round(b * 100)}%`); B.querySelector('u').style.width = `${(b * 100).toFixed(0)}%`; B.classList.toggle('low', D.charge < D.needs + 20); const G = el.querySelector('.sc-sig'); put(G.querySelector('em'), D.state === 'home' ? 'Coming home' : S > 0.75 ? 'Signal good' : S > 0.4 ? 'Signal weak' : 'At the end of its reach'); G.classList.toggle('low', S < 0.75);
    // (a weak picture: snow in it)
    const a = Math.max(0, 0.75 - S); this.noise.style.opacity = a > 0.01 ? Math.min(0.62, a * 0.95).toFixed(2) : '0'; if (a > 0.01) { const p = this.dots.data; for (let i = 0; i < p.length; i += 4) { const q = Math.random() * 255; p[i] = p[i + 1] = p[i + 2] = q; p[i + 3] = Math.random() < 0.25 + a ? 230 : 40; } this.nx.putImageData(this.dots, 0, 0); }
    if (this.flash) { this.flash = Math.max(0, this.flash - 0.09); el.classList.toggle('marked', this.flash > 0); }
  }
}
export { REACH };
