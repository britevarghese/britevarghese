// Street rivals: named racers cruising the city in free roam, marked by a coloured underglow and a
// name tag. Pull up next to one and press E to call them out: a one-on-one sprint through a checkpoint
// to a finish about a kilometre away. The prize grows with the rival's car class; every rival you beat
// is remembered (and levels up the next time you meet them).
import { ROAD } from '../story/Voices.js';
import * as THREE from 'three';
import { Vehicle } from '../vehicles/Vehicle.js';
import { AIDriver } from '../vehicles/AIDriver.js';
import { CARS, tunedParams, TIERS } from '../vehicles/VehicleCatalog.js';
import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { radialGlow, panelNormals } from '../renderer/Textures.js';
import { bus } from '../core/EventBus.js';

const CREW = [
  { name: 'Kaze', color: '#ff3df0' }, { name: 'Vandal', color: '#3dffb0' }, { name: 'Mirage', color: '#8a5bff' },
  { name: 'Rook', color: '#ffb03d' }, { name: 'Hex', color: '#3dc8ff' }, { name: 'Lotus', color: '#ff5b7a' },
  { name: 'Specter', color: '#d8f0ff' }, { name: 'Talon', color: '#ff7a1a' }, { name: 'Zero', color: '#5bff4d' },
];
// Kerala's street racers go by their nicknames
const KL_CREW = [
  { name: 'Tiger Saji', color: '#ffb03d' }, { name: 'Rocky Benny', color: '#ff3df0' }, { name: 'Appu', color: '#3dffb0' },
  { name: 'Manikuttan', color: '#8a5bff' }, { name: 'Jimmy', color: '#3dc8ff' }, { name: 'Sunny Bhai', color: '#ff5b7a' },
  { name: 'Kuttan', color: '#d8f0ff' }, { name: 'Speed Shaji', color: '#ff7a1a' }, { name: 'Tony', color: '#5bff4d' },
];
const PRIZE = { D: 2500, C: 4200, B: 6800, A: 10500, S: 16000 };
const MAX_RIVALS = 2;
const _dir = new THREE.Vector3();
const CHALLENGE_DIST = 24;
const CHALLENGE_GRACE = 2.5; // seconds a rival stays challengeable after you were close

function nameTag(text, sub, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.font = '700 58px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 10;
  g.fillStyle = color; g.fillText(text.toUpperCase(), 256, 46);
  g.font = '600 30px Segoe UI, Arial'; g.fillStyle = '#e8e8f0'; g.fillText(sub, 256, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class StreetRivals {
  constructor(game) {
    this.game = game;
    this.rivals = [];
    this.spawnT = 8;
    this.challenged = null;
    const d = game.save.data;
    d.rivalsBeaten ??= {};
    bus.on('race:countdown', () => this.clear());
    bus.on('race:finished', (r) => {
      if (!r.def.street) return;
      const name = r.def.rival;
      if (r.win) {
        d.rivalsBeaten[name] = (d.rivalsBeaten[name] || 0) + 1;
        const st = game.save.data.stats; st.streetWins = (st.streetWins || 0) + 1;
        game.ui.toast(`${name.toUpperCase()} beaten (${d.rivalsBeaten[name]}x)`, 'cash', 4);
      } else if (!r.failed) game.ui.toast(`${name} takes it. Find them again for a rematch.`, '', 4);
      this.spawnT = 20;
    });
  }

  vehicles() { return this.rivals.map((r) => r.v); }

  // the player takes a rival's car: the rival leaves the scene, the car stays
  release(r) {
    const i = this.rivals.indexOf(r);
    if (i < 0) return null;
    this.rivals.splice(i, 1);
    r.tag.removeFromParent?.(); r.glow.removeFromParent?.();
    r.tag.material.map.dispose(); r.tag.material.dispose();
    r.glow.geometry.dispose(); r.glow.material.dispose();
    return r.v;
  }

  _drop(r) {
    r.v.dispose();
    // (one still being made may not have these yet)
    if (r.tag) { r.tag.material.map.dispose(); r.tag.material.dispose(); }
    if (r.glow) { r.glow.geometry.dispose(); r.glow.material.dispose(); }
  }
  clear() {
    for (const r of this.rivals) this._drop(r);
    this.rivals.length = 0;
    // (and the one being made)
    if (this.half) { this._drop(this.half); this.half = null; }
    this.making = null;
  }

  // ------------------------------------------------------------------ spawning
  _pool() {
    const g = this.game;
    const pool = g.races.rivalPool();
    g.lib.load(pool, 4); // background stream; rivals appear once a model is ready
    return pool.filter((id) => g.lib.has(id) && id !== g.save.data.currentCar);
  }

  // A rival made over a few frames, not in one: where it goes (and the road graph brought up to date with the map
  // tiles that have come in since, a slice a frame), the car, its paint, then its tag and route. All at once it was a
  // frame of 60 ms and more the first time (a new model's paint), 25-45 ms after that, on every drive.
  _spawn() { this.making = this._spawnSteps(); this._make(); }
  _make() {
    let step;
    try { step = this.making.next(); } catch (e) { this.making = null; if (this.half) { this._drop(this.half); this.half = null; } throw e; }
    if (step.done) this.making = null;
  }

  *_spawnSteps() {
    const g = this.game, s = g.player.state;
    const pool = this._pool();
    if (!pool.length) return;
    const free = (g.world.kerala ? KL_CREW : CREW).filter((c) => !this.rivals.some((r) => r.crew.name === c.name));
    const crew = free[Math.floor(Math.random() * free.length)];
    // a lane spot 170-280 m away, out of the camera's sight
    let spot = null;
    for (let i = 0; i < 8 && !spot; i++) {
      const a = Math.random() * Math.PI * 2, r = 170 + Math.random() * 110;
      const ln = g.traffic?.graph?.nearest(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, (l) => !l.ring);
      if (!ln || ln.dist > 40) continue; // (no lane there yet: Kerala's roads still coming in after a long jump)
      const c = { x: ln.x, z: ln.z, yaw: Math.atan2(ln.dx, ln.dz) };
      const dc = Math.hypot(c.x - g.camera.position.x, c.z - g.camera.position.z);
      if (dc > 130 && !this._trouble(c.x, c.z, 220) && !this.rivals.some((q) => Math.hypot(q.v.state.x - c.x, q.v.state.z - c.z) < 60)) spot = c;
    }
    if (!spot) return;
    for (let k = 0; k < 30 && g.world.layout.refresh?.(); k++) yield;   // (a slice a frame; tiles still streaming in after 30: it is built whole below)
    const beaten = g.save.data.rivalsBeaten[crew.name] || 0;
    const carId = pool[Math.floor(Math.random() * pool.length)];
    const car = CARS[carId];
    const params = tunedParams(carId, { engine: Math.min(3, 1 + beaten), tires: Math.min(3, 1 + (beaten >> 1)), transmission: 1 });
    const v = new Vehicle({ carId, params, world: g.world, lib: g.lib, role: 'racer', carType: car.carType, renderOpts: { headlights: 0, shadow: false, lodDistance: g.preset.carLod1Distance, sharedPaint: true } });
    // (its next leg not asked for in the frame it arrives: cruiseT. Not among the rivals yet)
    const r = this.half = { v, crew, carId, beaten, cruiseT: 2 };
    yield;
    // (its panels' grooves, drawn the first time a model comes: with the paint in the same frame, 27 ms)
    if (!car.real) { panelNormals(g.lib.manifest?.cars?.[v.renderer.modelId]?.panels); yield; }
    if (car.real) v.renderer.applyCustom({ paint: 'factory', finish: 'metallic', tint: 0.6, ...car.look });
    else v.renderer.applyCustom({ paint: crew.color, paint2: '#111', vinyl: 1 + (crew.name.length % 5), finish: 'metallic', wheel: crew.name.length % 4, spoiler: 2, tint: 0.7, wheelColor: '#1a1a1c' });
    v.place(spot.x, spot.z, spot.yaw);
    yield;
    // underglow + name tag
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      map: radialGlow(), color: crew.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85,
    }));
    glow.position.y = 0.06; glow.renderOrder = 2;
    v.renderer.group.add(glow);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTag(crew.name, `${car.name}${beaten ? ` · BEATEN ${beaten}x` : ''}`, crew.color), depthTest: false, transparent: true, toneMapped: false }));
    tag.scale.set(4, 1, 1); tag.position.y = 2.6; tag.renderOrder = 10;
    v.renderer.group.add(tag);
    r.ai = new AIDriver(v, { skill: 0.8, maxSpeed: 17 + Math.random() * 4 });
    r.glow = glow; r.tag = tag;
    this.half = null;
    // (the making was held up meanwhile - the game paused, the player taken somewhere else: not this one)
    if (Math.hypot(spot.x - s.x, spot.z - s.z) > 400 || Math.hypot(spot.x - g.camera.position.x, spot.z - g.camera.position.z) < 100) { this._drop(r); return; }
    if (!this._newCruise(r)) { this._drop(r); return; } // (nowhere to cruise to yet: not this time)
    g.scene.add(v.renderer.group);
    this.rivals.push(r);
  }

  // the next leg of a rival's cruise: on from the end of the one it's on (`on`), the way it came in, before it gets
  // there (a new route handed over at the end turned the car at speed, into whatever stood beside the junction)
  // (an accident near there: nobody goes cruising into the queue at one. They did, and stood nose to nose with a police jeep on its way home, the street behind each of them full)
  _trouble(x, z, r) { for (const q of this.game.incidents?.list || []) if (Math.hypot(q.x - x, q.z - z) < r) return true; return false; }
  // stuck in a queue: back the way it came
  _turnBack(r) {
    const L = this.game.world.layout, s = r.v.state, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), back = L.nodes.filter((n) => { const d = Math.hypot(n.x - s.x, n.z - s.z); return d > 8 && d < 260 && ((n.x - s.x) * fx + (n.z - s.z) * fz) / d < -0.6; }).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; if (!back) return;
    const far = L.nodes.filter((n) => { const d = Math.hypot(n.x - back.x, n.z - back.z); return d > 400 && d < 900 && Math.hypot(n.x - s.x, n.z - s.z) > d && !L.deadEnd?.(n.id); }), to = far[Math.floor(Math.random() * far.length)], ids = to ? L.route(back, to) : []; if (ids.length < 3) return; r.lastLane = L.lastLane; r.ai.setRoute([[s.x, s.z], ...ids.map((id) => [L.nodes[id].x, L.nodes[id].z])]);
  }
  _newCruise(r, on = false) {
    const L = this.game.world.layout, s = r.v.state, end = on ? r.ai.route[r.ai.route.length - 1] : [s.x, s.z];
    // (the road graph out of date - new map tiles since: brought up to date now, the route next time round)
    if (on && L.refresh?.()) { r.cruiseT = 0; return true; }
    const cands = L.nodes.filter((n) => { const d = Math.hypot(n.x - end[0], n.z - end[1]); return d > 500 && d < 1100 && n.type !== 'ring' && n.type !== 'wp' && !L.deadEnd?.(n.id); });
    let dest = cands[Math.floor(Math.random() * cands.length)] || L.nearestNode(end[0] + 600, end[1]);
    if (!dest) return false;   // (no road graph here yet)
    if (on) {
      const way = () => L.route(L.nearestNode(end[0], end[1]), dest, r.lastLane).map((id) => [L.nodes[id].x, L.nodes[id].z]); let pts = way(); if (pts.some((q) => this._trouble(q[0], q[1], 45)) && cands.length) { dest = cands[Math.floor(Math.random() * cands.length)]; pts = way(); }
      if (pts.length > 1) { r.lastLane = L.lastLane; r.ai.extendRoute(pts); }
      return true;
    }
    const ev = this.game.races.prepare({ type: 'sprint', waypoints: [{ x: s.x, z: s.z }, { x: dest.x, z: dest.z }] });
    if (!ev?.route?.length) return false;
    r.lastLane = L.lastLane;
    r.ai.setRoute([[s.x, s.z], ...ev.route]);
    return true;
  }

  // ------------------------------------------------------------------ challenge
  _challengeDef(r) {
    const g = this.game, L = g.world.layout, s = g.player.state;
    const away = (p, lo, hi, from) => {
      const c = L.nodes.filter((n) => {
        if (n.type === 'ring') return false;
        const d = Math.hypot(n.x - p.x, n.z - p.z);
        return d > lo && d < hi && (!from || Math.hypot(n.x - from.x, n.z - from.z) > d * 0.8);
      });
      return c[Math.floor(Math.random() * c.length)] || L.nearestNode(p.x + lo, p.z);
    };
    const start = L.nearestNode(s.x, s.z);
    const mid = start && away(start, 380, 620);
    const fin = mid && away(mid, 380, 650, start);
    if (!fin) return null; // (the roads round here aren't in yet)
    const car = CARS[r.carId];
    const tier = car.tier || 'D';
    const reward = Math.round(PRIZE[tier] * (1 + 0.25 * Math.min(4, r.beaten)));
    return {
      id: 'street_' + r.crew.name.toLowerCase(), name: `${r.crew.name}'s Callout`, type: 'sprint', opponents: 1, street: true, rival: r.crew.name,
      reward, rep: 80 + TIERS.indexOf(tier) * 40,
      desc: `${r.crew.name} runs a ${car.name} (class ${tier})${r.beaten ? `, tuned up since you last beat them` : ''}. Through the checkpoint, first to the finish. Winner takes the cash.`,
      waypoints: [{ x: start.x, z: start.z }, { x: mid.x, z: mid.z }, { x: fin.x, z: fin.z }],
      rivalCars: [r.carId], rivalNames: [r.crew.name], rivalColor: r.crew.color, rivalTune: r.beaten,
    };
  }

  nearest() {
    let best = null;
    for (const r of this.rivals) if (r.nearT > 0 && (!best || r.dist < best.dist)) best = r;
    return best;
  }

  challenge(r) {
    const g = this.game;
    const def = this._challengeDef(r), ev = def && g.races.prepare(def);
    if (!ev?.route?.length || ev.broken) { if (g.world.kerala) g.voice?.road(ROAD.rival, { sex: 'm', age: 30, seed: r.crew.name.length * 7, name: r.crew.name }); else g.ui.toast(`${r.crew.name}: "Not here. Find me on a proper road."`, '', 3); return; }
    g.state.mode = 'brief'; g.audio.setPaused(true);
    g.ui.showBriefing(ev);
  }

  // ------------------------------------------------------------------ update
  // (away: a mission or a job is on. They don't come, and those about go their way and are gone once nobody sees them. They
  // drove only while you did: with a mission taken, or you on foot, they froze where they were, one in the middle of
  // Kakkayangad's junction with the whole town's traffic round it, for twelve minutes)
  update(dt, active, away = false) {
    const g = this.game;
    if (g.races.active) return;
    const s = g.focusState || g.player.state;
    if (g.police.inPursuit) { if (this.rivals.length || this.making) this.clear(); return; }
    this.spawnT -= dt;
    if (this.making) this._make();
    else if (active && this.spawnT <= 0 && this.rivals.length < MAX_RIVALS) { this.spawnT = 12 + Math.random() * 10; this._spawn(); }
    const t = performance.now() / 1000;
    for (let i = this.rivals.length - 1; i >= 0; i--) {
      const r = this.rivals[i], v = r.v;
      const d = Math.hypot(v.state.x - s.x, v.state.z - s.z);
      r.dist = d;
      r.nearT = !active ? 0 : d < CHALLENGE_DIST ? CHALLENGE_GRACE : (r.nearT || 0) - dt;
      if (!(Math.hypot(v.state.x - r.ax, v.state.z - r.az) < 5)) { r.ax = v.state.x; r.az = v.state.z; r.still = 0; } else r.still += dt;
      const C = g.camera.position, F = g.camera.getWorldDirection(_dir), cx = v.state.x - C.x, cz = v.state.z - C.z, cd = Math.hypot(cx, cz), seen = cd < 160 && (cx * F.x + cz * F.z) / (cd * (Math.hypot(F.x, F.z) || 1) || 1) > 0.3;
      v.cruising = true; if (r.still > 10 && !((r.backAt || 0) > t)) { r.backAt = t + 25; this._turnBack(r); }
      if (d > 480 || ((!seen || (r.still > 14 && cd > 40 && g.world.collision?.blocked?.(C.x, C.z, v.state.x, v.state.z, C.y + 0.3))) && (away ? cd > 40 : r.still > 14))) { this._drop(r); this.rivals.splice(i, 1); continue; }
      r.ai.update(dt, g.traffic ? g.traffic.others(v) : []);
      if (r.ai.needsReset) g.recoverAI(v, r.ai);
      if (r.ai.idx >= r.ai.route.length - 2) { if ((r.retryT = (r.retryT || 0) - dt) <= 0 && !this._newCruise(r)) r.retryT = 1; }
      else if ((r.cruiseT = (r.cruiseT || 0) - dt) <= 0 && r.ai.remaining(90) < 90) { r.cruiseT = 2; this._newCruise(r, true); }
      v.update(dt);
      g.bumped(v, VehiclePhysics.resolvePair(g.player.physics, v.physics));
      v.sync(dt, g.camera.position, g.env.state);
      r.glow.material.opacity = (0.55 + 0.3 * Math.sin(t * 2.4 + i)) * (0.45 + 0.55 * g.env.state.night);
      r.tag.visible = d < 140 && !away;
    }
  }
}
