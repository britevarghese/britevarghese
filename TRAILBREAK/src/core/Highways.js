// A highway map in the game (world/maps/meridian.js): its traffic (game/Traffic.js) and its police (game/Pursuit.js) run and drawn, their
// sirens, what the player is told and paid. While you drive alone: with friends in the room the roads are theirs and yours
// (each game would have its own traffic, and a friend would drive through yours).
import { Traffic, network } from '../game/Traffic.js';
import { Pursuit, trapsOn, CARS } from '../game/Pursuit.js';
import { Officer } from '../game/Officer.js';
import { WindowStop } from '../game/WindowStop.js';
import { OfficerView } from '../render/OfficerView.js';
import { TrafficView, loadTraffic } from '../render/TrafficView.js';
import { dress, spikeStrip } from '../render/Livery.js';
import { loadTruckAsset } from '../render/TruckAssets.js';

const N = { low: [9, 2], medium: [14, 3], high: [20, 4], ultra: [26, 5], max: [30, 6] }, money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const STARS = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

export class Highways {
  /** Null on any other map. */
  static of(game, modelFor) { const R = game.world.regions?.find((r) => r.map.highway?.routes); return R && game.world.def.traffic ? new Highways(game, R, modelFor) : null; }

  constructor(game, region, modelFor) {
    this.game = game; this.modelFor = modelFor; this.region = region; this.on = false; this.views = new Map(); this.pool = { patrol: [], fast: [] }; this.t = 0; this.el = document.getElementById('pursuit'); this.told = '';
    this.roads = network(game.world.data.trails, region.map.highway.routes); this.ground = game.world;                                  // (not the remembered ground of the people's trucks: at these speeds every place is a new one)
    const [cars, police] = this.many();
    this.pursuit = new Pursuit({ world: this.ground, roads: this.roads, spots: trapsOn(game.world, this.roads), most: police, on: (w, m) => this.news(w, m) }); this.most = cars;
  }
  /** How many cars, and how many police, for the graphics chosen. */
  many() { return N[this.game.renderer.quality || this.game.quality()] || N.high; }

  /** The cars fetched and made, their shaders too: behind the loading screen (main.js). */
  async ready() {
    const g = this.game, T = await loadTraffic(); this.view = new TrafficView(g.scene, T); this.traffic = new Traffic({ world: this.ground, roads: this.roads, cars: T.cars, most: this.most }); this.pursuit.traffic = this.traffic.cars; this.view.show(g.vehicle.pos); this.strips = [spikeStrip(), spikeStrip()]; for (const s of this.strips) g.scene.add(s);
    await Promise.all(Object.values(CARS).map(([id]) => loadTruckAsset(id))); const [, police] = this.many();
    // (a car of theirs is a second's work to make: as many as there ever are at once made now, and used again and again)
    for (let i = 0; i < Math.min(police + 2, 7); i++) this.pool[i % 2 ? 'fast' : 'patrol'].push(this.make(i % 2 ? 'fast' : 'patrol'));
    // (and who sits in them: two or three people, in one car or another)
    this.cops = new OfficerView(g.scene, this.ground); const looks = [0, 2, 1].slice(0, (g.renderer.quality || g.quality()) === 'low' ? 2 : 3).map((n) => { const o = new Officer(n, () => 0.5); return { look: o.look, woman: o.woman }; }), able = []; for (const q of looks) if (await this.cops.add(q.look, (root) => g.readyTruck(root))) able.push(q);
    if (able.length) Object.values(this.pool).flat().forEach((m, i) => { m.cop = able[i % able.length]; m.setDriver(m.cop.look); });
    for (const L of Object.values(this.pool)) for (const m of L) { await g.readyTruck(m.root); await m.lighten?.(); } for (const o of [this.view.group, this.strips[0]]) await g.renderer.warm(o).catch(() => {}); this.on = true;
  }
  make(kind) { const [id] = CARS[kind], spec = this.pursuit.specOf(kind), m = this.modelFor(spec, id, '#ffffff', { driver: 'nobody', plate: this.game.plateFor(`patrol ${(this.made = (this.made || 0) + 1)}`, id) }); dress(m, spec); m.root.visible = false; m.beacon.set(false, 0, 0); this.game.scene.add(m.root); return m; }

  get alone() { return this.game.eyes().length <= 1; }
  /** Out with all of it (friends came, or the map was left). */
  clear() { this.stop = null; if (this.traffic) { this.traffic.cars.length = 0; this.traffic.first = true; } this.pursuit.clear(); this.letGo(); if (this.view) this.draw(0); this.show(); this.game.audio.sirens?.([]); this.game.audio.passing?.([]); }
  letGo() { for (const u of this.pursuit.gone.splice(0)) { const V = this.views.get(u.id); if (V) { V.model.root.visible = false; V.model.beacon.set(false, 0, 0); this.pool[V.kind].push(V.model); this.views.delete(u.id); } if (this.stop?.unit === u) this.stop = null; } }

  /** Before the player's own step: the road's cars moved on, and those near put where the player's can touch them. */
  update(dt) {
    if (!this.on || !this.traffic) return; const g = this.game, v = g.vehicle, P = this.pursuit, T = this.traffic; this.t += dt; if (!this.alone) { if (T.cars.length || P.units.length) { this.clear(); g.hud.toast('A friend is here: the roads are yours, no traffic and no police', false, 5); } return; }
    // (towed, or travelled: the roads there have cars on them at once)
    const V = (this.was ||= { x: v.pos.x, z: v.pos.z }); if (Math.hypot(v.pos.x - V.x, v.pos.z - V.z) > 250) T.first = true; V.x = v.pos.x; V.z = v.pos.z;
    const h = v.spec.hull[0].h, B = (this.me ||= { id: 0 }); Object.assign(B, { l: h[2], w: h[0], mass: v.spec.mass, spheres: v.hullSpheres, pos: v.pos, quat: v.quat, vel: v.vel, x: v.pos.x, y: v.pos.y - v.spec.cgHeight, z: v.pos.z, vx: v.vel.x, vz: v.vel.z, yaw: Math.atan2(v.fwd.x, v.fwd.z), siren: false });
    // (in an event the police keep out of it, unless it is theirs)
    const run = g.events.run || g.events.race, R = g.events.run, hot = R && R.phase !== 'finished' && R.event.heat || 0; P.enabled = hot ? R.phase === 'running' : !run && g.settings.police !== false; if (run && P.units.length && !this.staged) P.clear();
    // (a race with the police in it: after you from the first bend, and back again a while after you lose them)
    if (hot && R.phase === 'running') { if (!this.staged) { this.staged = true; this.again = 5; } if (!P.active && (this.again -= dt) <= 0) { P.rest = 0; P.start(hot, 'race'); this.again = 14; } } else if (!hot && this.staged) { this.staged = false; if (P.active) P.off(); }
    if (R?.phase === 'countdown') for (let i = T.cars.length - 1; i >= 0; i--) if (Math.hypot(T.cars[i].x - B.x, T.cars[i].z - B.z) < 150) T.cars.splice(i, 1);
    const [cars, police] = this.many(); T.most = g.settings.traffic === false ? 0 : run ? Math.round(cars * 0.6) : cars; P.most = Math.min(police, this.made - 2); if (T.cars.length > T.most) for (const c of T.cars) if (T.cars.length > T.most && Math.hypot(c.x - B.x, c.z - B.z) > 260) { T.cars.splice(T.cars.indexOf(c), 1); break; }
    const units = P.units.map((u) => P.body(u)), near = T.cars.filter((c) => Math.hypot(c.x - B.x, c.z - B.z) < 420).map((c) => T.body(c)); (this.E ||= {}); Object.assign(this.E, B, { y: v.pos.y, v, body: B, car: (this.name ||= {})[v.spec.id] ||= v.spec.name.replace(/\s*\(.*?\)/g, '').split(' ').slice(1).join(' ') || v.spec.name, dark: g.renderer.dark || 0, lit: g.lightsOn, rain: g.rainK || 0 });
    P.update(dt, this.E, near, (g.perfState?.fps ?? 60) < 45 ? 1.6 : 4); this.letGo(); T.update(dt, [{ x: B.x, z: B.z, vx: B.vx, vz: B.vz }], [B, ...units]);
    for (const b of units) if (Math.hypot(b.x - B.x, b.z - B.z) < 14) v.others.push(b); for (const c of T.cars) if (Math.hypot(c.x - B.x, c.z - B.z) < 14) v.others.push(T.body(c));
    for (const H of T.hits.splice(0)) if (H.by === B && H.speed > 5 && P.state === 'calm' && P.enabled && P.units.some((u) => u.role === 'patrol' && Math.hypot(u.x - B.x, u.z - B.z) < 220)) P.start(1, 'crash');
    if (P.state === 'calm' && P.enabled && !P.rest) for (const u of P.units) if (u.role === 'patrol' && (v.touch.last.get(`o${u.id}`) ?? -1) > v.time - 0.1) P.start(2, 'rammed');
    this.halted(dt, B); this.draw(dt); this.show(); this.noise();
  }

  /** The headlamps of the traffic within far m of (c), for the light in the air (render/Beams.js): put(x, y, z, the way they shine). */
  lampsNear(c, far, put) {
    for (const v of this.traffic?.cars || []) {
      const dx = v.x - c.x, dz = v.z - c.z; if (dx * dx + dz * dz > far * far) continue; const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), l = v.l || 2;
      put(v.x + fx * l, (v.pos?.y ?? 0) + 0.15, v.z + fz * l, fx, fz);
    }
  }

  draw(dt) {
    const g = this.game, cam = g.renderer.camera, dark = g.renderer.dark || 0, lit = g.lightsOn || g.renderer.night || g.rainK > 0.3; this.view.update(this.traffic.cars, cam, Math.max(dark, g.rainK > 0.3 ? 0.4 : 0), this.t);
    this.strips.forEach((s, i) => {
      const b = this.pursuit.blocks[i], S = b?.spikes; s.visible = !!S; if (!S || s.userData.of === b) return; s.userData.of = b; const [ax, az] = S.a, [bx, bz] = S.b, W = g.world, ya = W.height(ax, az), yb = W.height(bx, bz), l = Math.hypot(bx - ax, bz - az);
      s.userData.lay(l); s.position.set((ax + bx) / 2, (ya + yb) / 2 + 0.02, (az + bz) / 2); s.rotation.set(0, Math.atan2(-(bz - az), bx - ax), Math.atan2(yb - ya, l), 'YXZ');
    });
    this.cops?.show(this.stop, cam, dt);
    for (const u of this.pursuit.units) {
      let V = this.views.get(u.id); const d = Math.hypot(u.x - cam.position.x, u.z - cam.position.z);
      if (!V) { if (d > 620) continue; const other = u.kind === 'fast' ? 'patrol' : 'fast', kind = this.pool[u.kind].length ? u.kind : other, L = this.pool[kind], j = L.findIndex((q) => q.cop?.woman === u.who.woman), m = L.splice(j < 0 ? L.length - 1 : j, 1)[0]; if (!m) continue; V = { model: m, kind }; this.views.set(u.id, V); m.setDirt(0); }
      const m = V.model, v = u.v; m.root.visible = d < 620; if (!m.root.visible) continue; m.root.position.set(v.pos.x, v.pos.y, v.pos.z); m.root.quaternion.set(v.quat.x, v.quat.y, v.quat.z, v.quat.w); m.updateWheels([0, 1, 2, 3].map((i) => v.wheelState(i)), dt); m.detailAt(d); if (m.driver) m.driver.group.visible = d < 60 && !(this.stop?.unit === u && this.stop.phase !== 'gone'); m.setLights(lit || u.lights); m.setBrake(u.ctrl.brake > 0.1 || u.ctrl.hold > 0.3); if (v.damage.newDents.length) m.applyDents(v.damage.newDents.splice(0)); m.beacon.set(u.lights && !u.down, this.t + u.id * 0.17, dark);
      if (d < 200 && !u.asleep) g.remoteEffects(Object.assign(V, { spec: u.spec, id: u.id }), { vel: [v.vel.x, v.vel.y, v.vel.z], thr: u.ctrl.throttle || 0 }, dt);
    }
  }

  /** The engines of theirs near, among the friends' (audio/Audio.js update). */
  heard(remotes) { if (this.on && this.alone) for (const u of this.pursuit.units) if (!u.asleep && !u.down && u.d < 130 && remotes.length < 4) remotes.push({ id: u.id, spec: u.spec, pos: u.v.pos, rpm: u.v.dt.rpm, thr: u.ctrl.throttle || 0 }); }

  /** The sirens near, for the ears: how far, how fast they come. */
  noise() { const cam = this.game.renderer.camera.position, L = this.pursuit.units.filter((u) => u.lights && !u.down && u.role === 'chase').map((u) => { const dx = u.x - cam.x, dz = u.z - cam.z, d = Math.hypot(dx, dz) || 1, me = this.game.vehicle.vel; return { id: u.id, d, dx: dx / d, dz: dz / d, v: -((u.v.vel.x - me.x) * dx + (u.v.vel.z - me.z) * dz) / d }; }).sort((a, b) => a.d - b.d).slice(0, 3); this.game.audio.sirens?.(L, this.game.renderer.camera);
    // (and the traffic going by: the rush of the three nearest)
    const me = this.game.vehicle.vel, C = this.traffic.cars.filter((c) => Math.abs(c.x - cam.x) < 70 && Math.abs(c.z - cam.z) < 70).map((c) => { const dx = c.x - cam.x, dz = c.z - cam.z, d = Math.hypot(dx, dz) || 1; return { d, dx: dx / d, dz: dz / d, v: -((c.vx - me.x) * dx + (c.vz - me.z) * dz) / d, s: Math.hypot(c.vx, c.vz), big: c.k.slow ? 1 : 0 }; }).sort((a, b) => a.d - b.d).slice(0, 3); this.game.audio.passing?.(C, this.game.renderer.camera); }

  /** What has happened, told, sounded and paid. */
  news(what, m = {}) {
    const g = this.game, H = g.hud, C = g.career;
    if (what === 'radio') { this.word = { who: `${m.who}, ${m.me.toLowerCase()}`, text: m.text, till: this.t + 2.4 + m.text.length * 0.05 }; return; }
    if (what === 'clocked') { H.toast(`Clocked at ${m.kmh} km/h in a ${m.limit}`, true, 2.6); g.audio.beep?.(1320, 0.1, 0.08); }
    else if (what === 'chase') { if (m.why === 'rammed') H.toast('You hit a patrol car: they are after you', true, 3); else if (m.why === 'crash') H.toast('A patrol saw that: they are after you', true, 3); H.hint?.('Lose them: get out of their sight and stay there. Stop, and you are caught', 6); }
    else if (what === 'more') H.toast(`${STARS(m.level)}  They have called for more cars`, false, 3);
    else if (what === 'block') H.toast(m.spikes ? `Roadblock ahead, ${Math.round(m.m / 50) * 50} m: spikes in the gap` : `Roadblock ahead, ${Math.round(m.m / 50) * 50} m: look for the gap`, true, 4);
    else if (what === 'passed') H.toast('Through the roadblock', false, 2); else if (what === 'spikes') g.audio.breakSound?.('plastic', 1); else if (what === 'wreck') H.toast(`Patrol car out: ${m.n}`, false, 2.4); else if (what === 'evade') H.toast('They have lost sight of you', false, 2.4); else if (what === 'seen') H.toast('They have seen you', false, 2.2);
    else if (what === 'gone') H.toast('They have given up on you', false, 3);
    else if (what === 'away') { C?.add(m.pay, 'Got away from the police'); g.feats?.did('escape'); H.toast(`Got away: ${STARS(m.level)} in ${Math.floor(m.secs / 60)}:${String(Math.floor(m.secs % 60)).padStart(2, '0')}${m.wrecks ? `, ${m.wrecks} of them wrecked` : ''}${C ? `. ${money(m.pay)}` : ''}`, true, 6); this.finish = { how: 'away', till: this.t + 5 }; g.audio.beep?.(880, 0.12, 0.1); }
    else if (what === 'caught') { const paid = C ? C.charge(m.fine, 'Fine: caught by the police') : 0; if (this.staged) g.events.giveUp?.('Caught: the run is over'); H.toast(`Caught.${C ? ` The fine is ${money(paid)}.` : ''}`, true, 4); this.finish = { how: 'caught', till: this.t + 5 }; this.pull(m, C ? money(paid) : null); }
  }

  /** The one who caught you comes to your window (game/WindowStop.js). */
  pull(m, fine) {
    const u = m.by; if (!u || !this.cops?.figs.size) { this.pursuit.go(); return; } const V = this.views.get(u.id), o = u.who, of = (v, spec) => ({ x: v.pos.x, z: v.pos.z, yaw: Math.atan2(v.fwd.x, v.fwd.z), w: spec.hull[0].h[0], l: spec.hull[0].h[2], door: spec.eye[2] - (spec.cgZ || 0) + 0.15, side: Math.sign(spec.eye[0]) || 1 });
    o.look = V?.model.cop?.look || this.cops.figs.keys().next().value; const S = (this.stop = new WindowStop(o, of(u.v, u.spec), of(this.game.vehicle, this.game.vehicle.spec), { ...m, fine })); S.look = o.look; S.unit = u; this.game.hud.hint?.(`${o.called} is coming to your window. Drive off before they are done, and they come after you again`, 6);
  }
  halted(dt, B) {
    const S = this.stop; if (!S) return; const was = S.line, ev = S.update(dt, B); if (S.line && S.line !== was && S.line.text) this.word = { who: S.o.called, text: S.line.text, till: this.t + S.line.left };
    if (ev === 'ran') { this.pursuit.rest = 0; this.pursuit.go(); this.pursuit.start(1, 'ran'); for (const u of this.pursuit.units) if (u.role === 'leave' && !u.down && u !== S.unit) this.pursuit.wake(u); } else if (ev === 'done') this.game.hud.hint?.('You can go', 2.5); else if (ev === 'in') { const u = S.unit; this.stop = null; if (this.pursuit.active && !u.down) this.pursuit.wake(u); else this.pursuit.go(); }
  }

  /** The bar at the top of the screen: how hard they are after you, how near you are to being caught or away. */
  show() {
    const e = this.el, P = this.pursuit; if (!e) return; const say = this.word && this.t < this.word.till ? this.word : null, q = e.querySelector('.pu-say'); if (q && (say?.text || '') !== this.saying) { this.saying = say?.text || ''; q.replaceChildren(...(say ? [Object.assign(document.createElement('b'), { textContent: say.who }), document.createTextNode(` ${say.text}`)] : [])); }
    const fin = this.finish && this.t < this.finish.till ? this.finish : null, on = P.active || fin || (this.stop && this.stop.line), key = !on ? '' : !P.active ? (fin?.how || 'caught') : `${P.state} ${P.level} ${Math.round(P.hidden * 40)} ${Math.round(P.bust * 20)} ${P.units.filter((u) => u.role === 'chase' && !u.down).length}`; if (key === this.told) return; this.told = key; e.classList.toggle('hidden', !on); document.getElementById('hud').classList.toggle('pursued', !!on); if (!on) return;
    const how = !P.active ? (fin?.how || 'caught') : P.bust > 0.05 ? 'bust' : P.state; e.dataset.state = how; const n = P.units.filter((u) => u.role === 'chase' && !u.down).length;
    e.querySelector('.pu-what').textContent = { chase: 'PURSUIT', evade: 'STAY HIDDEN', bust: 'GET MOVING', away: 'GOT AWAY', caught: 'CAUGHT' }[how]; e.querySelector('.pu-stars').textContent = P.active ? STARS(P.level) : ''; e.querySelector('.pu-n').textContent = P.active ? `${n} ${n === 1 ? 'car' : 'cars'} after you` : ''; e.querySelector('.pu-bar i').style.width = `${Math.round(100 * (how === 'evade' ? P.hidden : how === 'bust' ? P.bust : how === 'chase' ? 0 : 1))}%`;
  }
  /** Where they are, for the small map and the big one. */
  marks() { const P = this.pursuit; return { police: P.units.filter((u) => !u.down && (u.lights || u.role === 'patrol')).map((u) => ({ x: u.x, z: u.z, on: u.lights })), spikes: P.blocks.filter((b) => !b.passed).map((b) => ({ x: b.x, z: b.z })) }; }
}
