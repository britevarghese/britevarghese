// Rescue calls in the game (game/Rescue.js: what has happened to whom, and where): the call on the radio, the way there, their truck and who sits in it,
// your rope on it, what they say and what they give you.
import * as THREE from 'three';
import { SOS, KINDS, FIRST, EVERY, WAIT, NEAR, CARS, PAINTS, pick, findSpot, Bogged, isOut, someone, countryOf } from '../game/Rescue.js';
import { truckSpec } from '../physics/trucks.js';
import { truckAsset, loadTruckAsset, MODEL_BODIES } from '../render/TruckAssets.js';

const hyp = Math.hypot, fmt = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`), WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

export class Rescues {
  /** make(spec, id, paint, opts): a truck's model (Game's modelFor). */
  constructor(game, make) { this.g = game; this.make = make; this.due = FIRST; this.call = null; this.n = 0; }

  /** Their truck as a friend's is known (Game.towees): or null. */
  get towee() { const C = this.call; return C?.rv?.ready ? C.rv : null; }
  get free() { const g = this.g; return g.settings.rescues !== false && !g.events?.racing && !g.events?.race && !g.delivery?.active && !g.building && !g.pursuing && !g.highways?.pursuit.active && g.eyes().length <= 1 && !!g.world.regions?.length; }

  /** Somebody calls: from the map you are on. now: you asked for one, and are on your way. */
  ring(now = false) {
    const g = this.g, p = g.vehicle.pos, R = g.world.regionAt(p.x, p.z), r = Math.random; if (this.call || !R?.world || !g.world.view?.viewOf(R.id)) return false;
    const trails = g.world.data.trails.filter((t) => t.region === R.id && t.name !== R.map.haul?.on), at = { x: p.x, z: p.z, half: R.half, cx: R.cx, cz: R.cz }, c = countryOf(R.id), id = pick(CARS[c] || CARS.i, r);
    const kind = r() < 0.68 && !R.map.highway ? 'bog' : pick(['fuel', 'battery', 'tyre'], r), spot = (kind === 'bog' && findSpot(g.world, trails, at, r)) || findSpot(g.world, trails, { ...at, soft: false }, r) || findSpot(g.world, trails, { ...at, soft: false, least: 120, most: 4000 }, r); if (!spot) return false;
    const bog = kind === 'bog' && g.world.surfaceAt(spot.x, spot.z).sink > 0, who = someone(R.id, 'visitor', null, r()), k = bog ? 'bog' : kind === 'bog' ? 'fuel' : kind;
    this.call = { kind: k, K: KINDS[k], who, truck: id, paint: pick(PAINTS, r), spot, region: R.id, trails, at, state: 'try', taken: now, t: 0, tries: 0, told: false, hold: 0, B: new Bogged(g.world, spot, id) };
    // (one that has only run dry just stands there; one in the soft has first to get itself stuck)
    if (!bog) this.ready(); return true;
  }

  /** From the list (Modes & races): somebody to help, now; or leave them to it (drop). */
  ask(drop = false) {
    const g = this.g; if (drop) { if (this.call) { this.end('You have left them to somebody else'); } return; } if (this.call?.state === 'over') this.remove(); if (this.call) { this.call.taken = true; if (this.call.state === 'wait') this.take(); return; }
    if (g.eyes().length > 1) { g.hud.hint('Rescue calls come while you drive alone', 4); return; } g.hud.hint(this.ring(true) ? 'Listening on the radio...' : 'Nobody on the radio here: try from one of the tracks', 4);
  }

  /** The card for that list (game/EventPlay.js listHtml's helpers). */
  card({ card, ic, feat }) {
    const C = this.call, on = C && C.taken && C.state !== 'over'; return card({ sec: 'job', edge: 'teal', icon: 'winch', title: on && C.from ? `Help ${C.who.called}` : 'Rescue call', tag: on ? 'On your way' : 'Rescue', image: `<div class="mc-route"><b>On the radio</b>${ic('chev')}<b>${on && C.from ? C.spot.on : 'Somewhere near'}</b></div>`,
      desc: 'Somebody is off the track and in to the axles, or stands beside it with no fuel, a flat battery or a tyre down. Go there, and winch, tow or lend a hand. They call by themselves now and then, too.', feats: [feat('winch', 'A winch or a rope'), feat('cash', 'Pays $260 to $900'), feat('pin', 'On the map you are on')],
      acts: on ? `<button class="mc-btn b-teal" data-sos="drop">${ic('close')}Leave it</button>` : `<button class="mc-btn b-teal" data-sos="go">${ic('play')}Answer one now</button>` });
  }

  /** It is there, and it will not come out: they call. */
  ready() {
    const C = this.call, g = this.g, p = g.vehicle.pos; C.state = 'wait'; C.t = 0; C.from = { x: C.B.v.pos.x, z: C.B.v.pos.z }; const d = hyp(C.from.x - p.x, C.from.z - p.z), a = Math.atan2(C.from.x - p.x, -(C.from.z - p.z)), way = WAYS[(Math.round(a / (Math.PI / 4)) + 8) % 8];
    C.pay = Math.round((C.kind === 'bog' ? 480 : 260) + Math.min(420, d * 0.22)); const say = pick(C.K.call, Math.random); C.pay = Math.round(C.pay / 10) * 10;
    g.hud.toast(`On the radio, ${C.who.called}: "${say}" ${C.spot.on}, ${fmt(d)} ${way}`, true, 9); g.audio.chirp?.(); if (C.taken) this.take(); else g.hud.hint(g.input.device === 'touch' ? 'EVENT: go and help' : g.input.device === 'gamepad' ? 'Press the right stick to go and help' : 'J: go and help', 6);
  }

  /** J, when somebody is waiting for an answer: true if it was for this. */
  press() { if (this.call?.state !== 'wait' || this.call.taken) return false; this.take(); return true; }
  take() { const C = this.call, g = this.g; C.taken = true; g.setRoute({ kind: 'rescue', name: `${C.who.called}, ${C.spot.on}`, x: C.from.x, z: C.from.z }, true); g.hud.toast(`On your way to ${C.who.called}. ${C.kind === 'bog' ? 'Winch or tow them to firm ground' : 'Stop right beside them'}: $${C.pay}`, false, 6); }

  /** Over: their truck stays until you are gone. */
  end(say = null) { const C = this.call, g = this.g; if (!C) return; if (g.route?.target.kind === 'rescue') g.clearRoute(); if (say) g.hud.toast(say, false, 4); C.state = 'over'; C.t = 0; this.due = EVERY[0] + Math.random() * (EVERY[1] - EVERY[0]); if (!C.rv) this.remove(); }
  remove() { const C = this.call, g = this.g; if (!C) return; if (g.vehicle.winch.target === SOS) { g.vehicle.detachWinch(); g.hud.hint('Winch line dropped'); } if (C.rv) { g.dropBubble(C.rv); g.scene.remove(C.rv.model.root); g.seatRider(C.rv, 'nobody'); C.rv.model.dispose(); } this.call = null; }

  /** Before your own step: their truck moved on (your rope on it), and what touches it. */
  update(dt) {
    const g = this.g, v = g.vehicle, C = this.call; if (!C) { if (this.free && (this.due -= dt) <= 0) { this.due = 40; this.ring(); } return; }
    C.t += dt; if (g.eyes().length > 1) { this.end(); this.remove(); return; }
    if (C.state === 'try') {
      const s = C.B.step(dt); if (s === 'stuck') this.ready(); else if (s === 'free') { const spot = ++C.tries < 7 && findSpot(g.world, C.trails, C.at, Math.random); if (spot) { C.spot = spot; C.B = new Bogged(g.world, spot, C.truck); } else { C.kind = 'fuel'; C.K = KINDS.fuel; C.spot = findSpot(g.world, C.trails, { ...C.at, soft: false }, Math.random) || C.spot; C.B = new Bogged(g.world, C.spot, C.truck); this.ready(); } } return;
    }
    const b = C.B.v, d = hyp(b.pos.x - v.pos.x, b.pos.z - v.pos.z); if (C.state === 'wait' && !C.taken && C.t > WAIT) { this.end(`${C.who.called} has found somebody else to help`); return; } if (C.state === 'over' && (d > 170 || C.t > 400)) { this.remove(); return; } if (d > 520) return; const rv = this.view(); if (!rv) return;
    if (d < NEAR) {
      const W = v.winch, mine = W.attached && W.target === SOS, me = (this.me ||= {}); Object.assign(me, { pos: v.pos, quat: v.quat, vel: v.vel, spheres: v.hullSpheres }); b.pulls = mine ? [{ local: W.anchorLocal, target: g.fairleadWorld(this._f ||= new THREE.Vector3()), targetVel: v.vel, len: W.len, rope: v.spec.winch, tension: W.tension }] : [];
      C.B.rest(dt, d < 14 ? [me] : []); if (d < 14) v.others.push({ pos: b.pos, quat: b.quat, vel: b.vel, spheres: rv.spheres });
    }
    const root = rv.model.root; root.position.set(b.pos.x, b.pos.y, b.pos.z); root.quaternion.set(b.quat.x, b.quat.y, b.quat.z, b.quat.w); rv.state.vel[0] = b.vel.x; rv.state.vel[1] = b.vel.y; rv.state.vel[2] = b.vel.z; rv.model.updateWheels([0, 1, 2, 3].map((i) => b.wheelState(i)), dt); const far = root.position.distanceTo(g.renderer.camera.position); rv.model.detailAt(far); if (rv.model.driver) rv.model.driver.group.visible = far < 90 && !rv.model.driver.waiting; rv.model.setLights(C.state !== 'over' && C.kind !== 'battery' && C.t % 1 < 0.5);
    if (rv.bubble) { const k = Math.max(0.2, far / 20), B = rv.bubble.userData; rv.bubbleT -= dt; rv.bubble.scale.set(B.w * k, B.h * k, 1); rv.bubble.position.set(0, rv.spec.roofY + rv.spec.raise - rv.spec.cgHeight + 0.35 + B.h * 0.5 * k, 0); rv.bubble.material.opacity = Math.min(1, Math.max(0, rv.bubbleT / 0.5)); if (rv.bubbleT <= 0) g.dropBubble(rv); }
    if (C.state !== 'wait') return;
    if (d < 32 && !C.told) { C.told = true; if (C.kind === 'bog') C.B.dig(); C.taken = true; g.showBubble(rv, pick(C.K.here, Math.random)); if (g.route?.target.kind === 'rescue') g.clearRoute(); if (C.kind === 'bog') g.hud.hint('From firm ground, as far off as the rope goes: point your bumper at them, F to hook on, hold E to pull', 7); }
    if (C.kind === 'bog') { if (C.told && isOut(b, g.world, C.from, C.spot)) { C.hold += dt; if (C.hold > 0.6) this.done(); } else C.hold = 0; return; }
    if (d < 7.5 && v.vel.length() < 0.6) { if (!C.hold) g.hud.hint(C.K.work, 4); C.hold += dt; if (C.hold > 4.5) this.done(); } else C.hold = 0;
  }

  done() { const C = this.call, g = this.g; g.showBubble(C.rv, pick(C.K.done, Math.random)); g.career?.add(C.pay, `Helped ${C.who.called}`); g.hud.toast(`${C.who.called} is on the road again: $${C.pay}`, true, 5); g.audio.chirp?.(); g.feats?.did('rescue'); this.end(); }

  /** Their truck's model, made as you come near. */
  view() {
    const C = this.call, g = this.g; if (C.rv) return C.rv.ready ? C.rv : null; const spec = truckSpec(C.truck); if (MODEL_BODIES.has(spec.style) && !truckAsset(spec.style)) { loadTruckAsset(spec.style); return null; }
    const rv = (C.rv = { id: SOS, name: C.who.called, truckId: C.truck, spec, model: this.make(spec, C.truck, C.paint, { driver: 'nobody', plate: g.plateFor(C.who.called, C.truck) }), driver: 'nobody', ready: false, color: '#ff7a4a', help: true, spheres: C.B.v.hullSpheres, state: { vel: [0, 0, 0] } }); rv.model.root.visible = false; g.scene.add(rv.model.root); rv.model.setDirt(C.kind === 'bog' ? 0.75 : 0.25);
    g.readyTruck(rv.model.root).then(() => rv.model.lighten()).then(() => { if (this.call !== C) return; rv.ready = true; rv.model.root.visible = true; g.seatRider(rv, C.who.look); }).catch((e) => console.warn('rescue', e)); return null;
  }

  /** Where they are, for the compass and the maps: like a friend who asked for a tow. */
  get mark() { const C = this.call; if (!C || C.state !== 'wait') return null; return { id: SOS, x: C.B.v.pos.x, z: C.B.v.pos.z, name: C.who.called, color: '#ff7a4a', help: true }; }
}
