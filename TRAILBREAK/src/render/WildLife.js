// The animals of a map in the game: their lives (game/wild/Wild.js), thought out by their own small language model in a
// thread of its own, drawn in the poses of what they are doing (WildView.js), their thoughts over their heads when one is
// near, their voices, and their bodies in the truck's way.
import * as THREE from 'three';
import { Wild, KIND, CATS, likeOf } from '../game/wild/Wild.js';
import { WILD_FILE, thoughtLine } from '../game/wild/WildMind.js';
import { REST } from '../game/wild/Body.js';
import { WildView } from './WildView.js';
import { bubbleCanvas } from '../ui/Chat.js';
import { wildVoice } from '../audio/WildSounds.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), SEE = { low: 150, medium: 230, high: 330, ultra: 450, max: 620 }, KEEP = 'trailbreak.wild.';
const COAT = { elephant: [0.86, 0.3], gaur: [0.9, 0.3], boar: [0.85, 0.4], buffalo: [0.9, 0.45] };
const _v = new THREE.Vector3();
/** What each deed asks of the body (Body.js REST), t s into it: a is the animal, o the pose to come to. */
const LOOKS = {
  graze: (o, t, a) => { if (a.kind === 'elephant') feed(o, t, 'ground'); else { o.graze = Math.sin(t * 0.5 + a.seed * 9) > 0.86 ? 0.1 : 1; o.chew = 1; } },
  forage: (o, t, a) => { o.graze = a.K.high < 0.6 ? (Math.sin(t * 2.4 + a.seed * 9) > -0.2 ? 0.95 : 0.15) : 0.95; o.nod = 0.1 * Math.sin(t * 5); o.chew = 1; },
  browse: (o, t, a) => { if (a.kind === 'elephant') feed(o, t, 'reach'); else if (a.kind === 'langur') { o.sit = 1; o.chew = 1; o.tip = 0.2 * Math.sin(t); } else { o.tip = -0.35; o.chew = 1; o.look = 0.4 * Math.sin(t * 0.4 + a.seed * 5); } },
  drink: (o, t, a) => { if (a.kind === 'elephant') feed(o, t, 'ground'); else o.graze = Math.sin(t * 0.55 + a.seed * 9) > 0.8 ? 0.2 : 1; if (a.K.high < 1.2 && a.kind.length > 5) o.crouch = 0.4; },
  bathe: (o, t, a) => { if (a.kind === 'elephant') { const k = t % 7; if (k < 2) o.trunk.ground = 1; else if (k < 4) { o.trunk.up = 1; o.ears = 0.6; } o.roll = 0.06 * Math.sin(t * 1.3); } else if (a.kind === 'croc') o.lie = 1; else { o.lie = 0.9; o.roll = a.kind === 'boar' ? 0.35 * Math.sin(t * 1.1) : 0; } },
  dust: (o, t) => { const k = t % 5.2; if (k < 2.4) o.trunk.ground = 1; else if (k < 3.6) { o.trunk.up = 1; o.ears = 0.7; } }, lick: (o, t, a) => { if (a.kind === 'elephant') feed(o, t, 'ground'); else { o.graze = 0.92; o.nod = 0.12 * Math.sin(t * 4); } },
  rest: (o, t, a) => { if (a.kind === 'elephant' && a.role !== 'young') { o.shift = Math.sin(t * 0.35); o.tip = 0.1; } else if (a.kind === 'langur' || a.kind === 'fowl' || a.kind === 'peafowl') o.sit = 1; else if (a.kind === 'croc') { o.lie = 1; o.jaw = a.seed > 0.4 ? 0.75 : 0; } else if (a.kind === 'giraffe' || a.kind === 'zebra') { o.shift = Math.sin(t * 0.3 + a.seed * 5); o.tip = 0.12; o.look = 0.3 * Math.sin(t * 0.2 + a.seed * 7); } else { o.lie = 1; o.chew = CATS.has(a.kind) ? 0 : 0.7; o.look = 0.5 * Math.sin(t * 0.21 + a.seed * 7); } },
  sleep: (o, t, a) => { LOOKS.rest(o, t, a); o.chew = 0; o.look = 0; o.tip = a.kind === 'elephant' ? 0.2 : 0.55; }, stand: (o, t, a) => { o.shift = Math.sin(t * 0.5 + a.seed * 6); o.look = 0.35 * Math.sin(t * 0.33 + a.seed * 8); },
  watch: (o, t, a) => { alertTo(o, a); if (a.kind === 'langur') o.sit = 1; }, listen: (o, t, a) => { o.alert = 0.9; o.ears = 0.8; o.look = 0.7 * Math.sin(t * 0.5 + a.seed * 4); }, freeze: (o, t, a) => { alertTo(o, a); if (a.K.high < 1.6 && a.kind !== 'boar') o.paw = Math.sin(t * 0.9 + a.seed * 6) > 0.3 ? 0.8 : 0; }, wait: (o, t, a) => alertTo(o, a), guard: (o, t, a) => { alertTo(o, a); o.ears = 1; if (likeOf(a.kind) === 'gaur') o.tip = 0.35; },
  warn: (o, t, a) => { alertTo(o, a); o.ears = 1; if (a.kind === 'elephant') { o.cock = 0.12 * Math.sin(t * 5); if (t < 1.6) o.trunk.up = 1; o.jaw = t < 1.6 ? 0.8 : 0; } else if (CATS.has(a.kind)) { o.crouch = 0.45; o.jaw = 1; o.alert = 0; } else { o.tip = 0.45; o.paw = Math.sin(t * 6) > 0 ? 0.6 : 0; } },
  charge: (o, t, a) => { o.ears = 1; o.effort = 1; if (a.kind === 'elephant') { o.trunk.mouth = 0.8; o.jaw = 0.5; } else if (likeOf(a.kind) === 'gaur' || a.kind === 'boar') o.tip = 0.5; else o.jaw = 0.8; },
  flee: (o, t, a) => { o.effort = 1; o.alert = 0.4; o.tail = likeOf(a.kind) === 'chital' || a.kind === 'boar' ? 1 : 0.2; }, hide: (o) => { o.crouch = 0.7; }, stalk: (o) => { o.crouch = 1; o.tip = 0.12; }, chase: (o) => { o.effort = 1; o.jaw = 0.4; },
  eat: (o, t) => { o.graze = Math.sin(t * 0.7) > 0.85 ? 0.35 : 0.95; o.crouch = 0.75; o.chew = 1; o.jaw = 0.4; }, nurse: (o, t, a) => { o.shift = 0.3 * Math.sin(t * 0.4); o.look = 0.7 * Math.sign(a.seed - 0.5); if (CATS.has(a.kind)) o.lie = 1; },
  play: (o, t, a) => { o.rear = Math.max(0, Math.sin(t * 2.7 + a.seed * 8)) ** 6 * 0.6; o.cock = 0.3 * Math.sin(t * 3.1); o.tail = 0.7; o.ears = 0.6; if (a.kind === 'elephant') { o.trunk.up = 0.5 + 0.5 * Math.sin(t * 2.2); } }, groom: (o, t, a) => { if (a.kind === 'elephant') { o.trunk.reach = 0.8; } else { o.tip = 0.25 + 0.1 * Math.sin(t * 4); if (a.kind === 'langur') o.sit = 1; } },
  rub: (o, t) => { o.shift = 2.2 * Math.sin(t * 2.6); o.roll = 0.05 * Math.sin(t * 2.6); }, call: (o, t, a) => { o.alert = 1; o.jaw = t < 1.5 ? 0.9 : 0; if (a.kind === 'elephant') o.trunk.up = t < 1.8 ? 0.5 : 0; }, alarm: (o, t, a) => { alertTo(o, a); o.jaw = Math.sin(t * 6) > 0 ? 0.7 : 0; o.tail = 1; }, search: (o, t, a) => { o.alert = 0.7; o.look = 0.8 * Math.sin(t * 1.1); if (a.kind === 'elephant') o.ears = 0.7; },
  spar: (o, t, a) => { o.tip = 0.55; o.lunge = 0.05 * Math.sin(t * 2.1 + a.seed * 6); o.cock = 0.18 * Math.sin(t * 1.6); if (a.kind === 'elephant') { o.tip = 0.1; o.ears = 0.8; o.trunk.reach = 0.7; } }, display: (o, t) => { o.tail = -1.35; o.alert = 0.6; o.roll = 0.03 * Math.sin(t * 26); }, climb: (o, t, a) => { if (a.up > 0.2 && a.up >= (a.top || 1) - 0.1) { if (a.kind === 'leopard') o.lie = 1; else o.sit = 1; } },
  dead: (o) => { o.lie = 1; o.roll = 1.35; o.tip = 0.5; },
};
function feed(o, t, how) { const k = t % 4.6; if (k < 2.3) o.trunk[how] = 1; else if (k < 4) o.trunk.mouth = 1; if (k > 2.6) o.chew = 1; }
function alertTo(o, a) { o.alert = 1; o.ears = 0.8; if (a.seen) { let d = Math.atan2(a.seen.x - a.x, a.seen.z - a.z) - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); o.look = clamp(d, -1.2, 1.2); } }

export class WildLife {
  /** region: one of an open world's (world/OpenWorld.js) whose map has a `wild`. */
  constructor(region, renderer, { audio = null, talk = true } = {}) {
    this.region = region; this.plains = !!region.map.wild.plains; this.renderer = renderer; this.audio = audio; this.talk = talk; this.view = new WildView(renderer.scene, renderer.quality); this.ready = false; this.M = new Float32Array(384); this.bubbles = new Map(); this.key = KEEP + region.map.id; this.saved = 0; this.waiting = new Map(); this.asked = 0; this.lifted = [];
    let kept = null; try { kept = JSON.parse(localStorage.getItem(this.key)); } catch { /* (a new forest) */ }
    this.wild = new Wild({ world: region.world, spec: region.map.wild, saved: Array.isArray(kept) ? kept : null, think: (moment, options) => this.ask(moment, options) });
    this.wild.onSound = (a, what) => { const c = renderer.camera, x = a.x + region.cx - c.position.x, z = a.z + region.cz - c.position.z, d = Math.hypot(x, z), e = c.matrixWorld.elements; wildVoice(this.audio, a.kind, what, d, d > 1 ? (x * e[0] + z * e[2]) / d : 0, a.size); };
    this.wild.onHit = (a, t) => this.onRam?.(a, t); this.wake();
    this.view.load([...new Set(region.map.wild.herds.map((h) => h.kind))]).then(() => { this.ready = true; const E = this.view.rig('elephant'); if (E) Object.assign(E.hold, this.plains ? { ears: 1.06, tusk: 1 } : { ears: 0.7, tusk: 0.72 }); }, (e) => console.warn('animals', e));
  }

  wake() {
    if (typeof Worker === 'undefined') return;
    try { this.worker = new Worker(new URL('../game/mindWorker.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('animals', e); return; }
    this.worker.onerror = (e) => { console.warn('animals', e.message || 'no mind'); this.awake = false; };
    this.worker.onmessage = ({ data: m }) => { if ('ready' in m) { this.awake = m.ready; if (!m.ready) console.warn('animals', m.why); return; } this.waiting.get(m.id)?.(m.thought); this.waiting.delete(m.id); if (m.ms) { const L = this.wild.took; L.push(m.ms); if (L.length > 40) L.shift(); } };
    this.worker.postMessage({ load: WILD_FILE, wild: true });
  }
  ask(moment, options) { if (!this.awake) return Promise.resolve(null); return new Promise((ok) => { const id = ++this.asked; this.waiting.set(id, ok); this.worker.postMessage({ id, moment, options }); }); }

  /** trucks: [{ x, z, vx, vz, horn, own, loud }] and eyes [[x, z]] in the world's frame; hour; sky 'clear' or 'rain'. */
  update(dt, { trucks, eyes, hour, sky }) {
    const { cx, cz } = this.region, W = this.wild, T = (this._t ||= []);
    trucks.forEach((t, i) => { const q = (T[i] ||= { still: 0 }); q.x = t.x - cx; q.z = t.z - cz; q.vx = t.vx; q.vz = t.vz; q.speed = Math.hypot(t.vx, t.vz); q.still = q.speed < 0.6 ? q.still + dt : 0; q.horn = !!t.horn || (t.loud && q.speed < 9); q.own = !!t.own; q.of = t; }); T.length = trucks.length;
    if (this.awake) W.update(dt, { trucks: T, eyes: eyes.map(([x, z]) => [x - cx, z - cz]), hour, sky });
    if (this.ready) this.draw(dt);
    this.saved += dt; if (this.saved > 20) { this.saved = 0; try { localStorage.setItem(this.key, JSON.stringify(W.save())); } catch { /* (no room: a new forest next time) */ } }
  }

  /** The pose each one's deed asks for, come to over a moment, not jumped to. */
  dress(a, dt) {
    const s = (a.pose ||= { ...REST, trunk: { ...REST.trunk }, seed: a.seed, t: a.seed * 50 }), o = (this._o ||= { trunk: {} });
    for (const k of ['crouch', 'lie', 'sit', 'rear', 'lunge', 'paw', 'graze', 'alert', 'look', 'tip', 'nod', 'cock', 'jaw', 'chew', 'ears', 'tail', 'effort', 'shift', 'roll']) o[k] = 0; for (const k of ['mouth', 'reach', 'up', 'ground']) o.trunk[k] = 0;
    const moving = a.v > 0.12, onWay = moving && !['charge', 'flee', 'chase', 'stalk', 'hide', 'warn', 'guard', 'play', 'search', 'alarm'].includes(a.act), t = this.wild.t - a.since;
    if (a.dead) LOOKS.dead(o); else if (a.scare) LOOKS.flee(o, t, a); else if (onWay) { if (a.act === 'watch' || a.act === 'cross') o.alert = 0.5; if (a.kind === 'elephant' && a.role === 'young') o.ears = 0.4; } else { LOOKS[a.act]?.(o, t, a); if (moving) { o.lie = o.sit = 0; o.graze *= 0.2; } }
    if (a.up > 0.05 && a.up < (a.top || 1) - 0.1) { o.sit = 0; o.lie = 0; }
    const q = 1 - Math.exp(-dt * 3.2), quick = 1 - Math.exp(-dt * 9);
    for (const k of ['crouch', 'lie', 'sit', 'graze', 'alert', 'look', 'tip', 'chew', 'ears', 'tail', 'effort', 'roll']) s[k] += (o[k] - s[k]) * (a.scare ? quick : q); for (const k of ['rear', 'lunge', 'paw', 'nod', 'cock', 'jaw', 'shift']) s[k] += (o[k] - s[k]) * quick; for (const k of ['mouth', 'reach', 'up', 'ground']) s.trunk[k] += (o.trunk[k] - s.trunk[k]) * q;
    const rig = this.view.rig(a.kind), sp = a.v / Math.sqrt(a.size); s.t += dt; s.speed = sp; s.cycle = (s.cycle + (a.v / (a.size * rig.gait(sp).stride)) * dt) % 1; s.turn = clamp(a.turning * 0.5, -0.5, 0.5);
    s.big = a.role === 'young' ? 1.14 : 1; s.horn = a.kind === 'elephant' ? (this.plains ? (a.role === 'male' ? 1.45 : a.role === 'young' ? 0.12 : 1) : a.role === 'male' ? 1.15 : a.role === 'young' ? 0.001 : 0.25) : a.kind === 'chital' || a.kind === 'sambar' || a.kind === 'lion' ? (a.role === 'male' ? 1 : 0.001) : a.kind === 'gazelle' ? (a.role === 'male' ? 1 : a.role === 'young' ? 0.001 : 0.6) : 1;
    const climbing = a.up > 0.05 && a.up < (a.top || 1) - 0.1 ? 1 : 0; s.climb = (s.climb || 0) + (climbing - (s.climb || 0)) * quick;
    return s;
  }

  draw(dt) {
    const cam = this.renderer.camera, { cx, cz } = this.region, W = this.wild, V = this.view, far = SEE[this.renderer.quality] || 330, e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], G = this.region.world; V.begin(); this.shown = 0; const near = [];
    for (const a of W.all) {
      const x = a.x + cx, z = a.z + cz, dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz); if (d > far * clamp(a.K.high, 0.35, 1.4)) continue;
      // (behind the camera: only its shadow might show)
      if (d > 14 && dx * fx + dz * fz < -0.2 * d - 6) continue;
      const s = this.dress(a, dt), rig = V.rig(a.kind), k = a.size * a.K.high / rig.high, level = V.level(d, a.K.high * a.size), sy = Math.sin(a.yaw), cy = Math.cos(a.yaw), L = a.K.long * a.size;
      const y0 = a.up > 0.05 ? 0 : G.height(a.x + sy * L, a.z + cy * L) - G.height(a.x - sy * L, a.z - cy * L), afloat = a.y > W.ground(a.x, a.z) + 0.02; s.slope = afloat && !a.up ? 0 : -Math.atan2(y0, 2 * L) * 0.85 - 1.35 * (s.climb || 0);
      // (its feet on the ground as it lies, near by)
      if (d < 45 && level === 0 && !a.up && !afloat && rig.legs.length === 4) { const f = (a.feet ||= [0, 0, 0, 0]); rig.legs.forEach((leg, i) => { const px = leg.f[0] * k, pz = leg.f[2] * k; f[i] = clamp((G.height(a.x + cy * px + sy * pz, a.z - sy * px + cy * pz) - a.y) / k, -0.25 * rig.hip, 0.3 * rig.hip); }); s.feet = f; } else s.feet = null;
      rig.pose(s, this.M); const c = COAT[a.kind], shade = 0.92 + 0.16 * ((a.seed * 7.3) % 1), mud = c ? clamp(c[1] * (a.muddy || 0) + (a.act === 'bathe' ? 0.4 : 0), 0, 1) : 0; a.muddy = clamp((a.muddy || 0.3) + (a.act === 'bathe' && !a.goal ? dt / 12 : -dt / 900), 0, 1);
      V.add(a.kind, this.M, x, a.y, z, a.yaw, k, level, [shade * (a.role === 'young' ? 1.05 : 1), shade, shade * 0.98, mud]); this.shown++;
      if (d < 48 && !a.dead && a.line !== undefined) near.push([a, d - (dx * fx + dz * fz) / Math.max(1, d) * 10, x, z]);
    }
    V.end(); this.think(near, dt);
  }

  /** What the nearest few of them are thinking, over their heads. */
  think(near, dt) {
    near.sort((a, b) => a[1] - b[1]); const show = this.talk ? near.filter(([a]) => a.words.length && this.wild.t - a.lineAt < 11).slice(0, 3) : [], keep = new Set(show.map(([a]) => a));
    for (const [a, b] of this.bubbles) if (!keep.has(a) || b.userData.of !== a.words) { this.view.group.remove(b); b.material.map.dispose(); b.material.dispose(); this.bubbles.delete(a); }
    for (const [a, , x, z] of show) {
      let b = this.bubbles.get(a); if (!b) { const c = bubbleCanvas(thoughtLine(a.words), 3), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; b = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, opacity: 0 })); b.renderOrder = 6; b.userData = { w: c.width / 190, h: c.height / 190, of: a.words }; this.view.group.add(b); this.bubbles.set(a, b); }
      const age = this.wild.t - a.lineAt, d = _v.set(x, a.y + 1, z).distanceTo(this.renderer.camera.position), k = clamp(d / 6.2, 0.8, 4); b.material.opacity = clamp(Math.min(age * 2.5, (11 - age) * 1.2), 0, 0.96); b.scale.set(b.userData.w * k, b.userData.h * k, 1); b.position.set(x, a.y + a.K.high * a.size * 1.22 + 0.25 + b.userData.h * k * 0.55, z); void dt;
    }
  }

  /**
   * A truck and whoever stands in its way: push(nx, nz, deep, kg, a) for one too heavy to give (an elephant, a gaur), the
   * truck stopped by it; anything lighter gives, and bolts. x, z: the truck's middle; yaw; half its length and width.
   */
  meet(x, z, yaw, hl, hw, push) {
    const W = this.wild, s = Math.sin(yaw), c = Math.cos(yaw); x -= this.region.cx; z -= this.region.cz;
    for (const a of W.all) {
      if (a.dead || a.up > 0.5) continue; const dx = a.x - x, dz = a.z - z; if (dx * dx + dz * dz > 60) continue;
      // (its body two rounds, one at the shoulder and one at the hips)
      for (const q of [0.55, -0.55]) {
        const px = dx + Math.sin(a.yaw) * a.K.long * a.size * q, pz = dz + Math.cos(a.yaw) * a.K.long * a.size * q, u = px * s + pz * c, v = px * c - pz * s, r = a.K.wide * a.size * 0.9, qu = clamp(u, -hl, hl), qv = clamp(v, -hw, hw); let eu = u - qu, ev = v - qv, d = Math.hypot(eu, ev); if (d >= r) continue;
        if (d < 1e-3) { if (hl - Math.abs(u) < hw - Math.abs(v)) { eu = Math.sign(u) || 1; ev = 0; } else { eu = 0; ev = Math.sign(v) || 1; } d = 1; r > 0; }
        const nx = (eu * s + ev * c) / d, nz = (eu * c - ev * s) / d, deep = r - Math.min(d, r), kg = a.K.kg * a.size ** 3, give = kg > 500 ? 0.25 : 1; a.x += nx * deep * give; a.z += nz * deep * give; push(-nx, -nz, deep * (1 - give), kg, a);
        if (kg < 500 && !a.scare) { a.scare = W.t + 2; a.goal = [a.x + nx * 25, a.z + nz * 25]; a.pace = a.K.run; a.reach = 2; a.with = a.target = null; }
      }
    }
  }
  setQuality(q) { this.view.setQuality(q); }
  dispose() { this.worker?.terminate(); for (const b of this.bubbles.values()) { b.material.map.dispose(); b.material.dispose(); } this.view.dispose(); }
}
export { KIND };
