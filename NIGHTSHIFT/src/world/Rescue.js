// Somebody badly hurt on the road. They don't get up again by themselves: whoever saw it goes to them, one kneels beside them, another rings 108; the ambulance comes, its crew of two bring a stretcher out of the back,
// see to them, lift them on to it, take them to the ambulance and drive them to the nearest hospital there really is (the map's own: tools/kerala/build_hospitals.mjs). Until then the road is theirs.
import * as THREE from 'three';
import { bus } from '../core/EventBus.js';
import { fitAmbulance, makeStretcher, AMB_BACK } from '../vehicles/WorkTrucks.js';
import { Walker } from './OnFootWay.js';
import { SCENE } from '../story/Voices.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, turn = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const MEDIC = { top: 0x1f4f9a, bottom: 0x1c2f5a, role: 'fire' }, UP = 1.32;   // (their blue suits with the light bands; how far behind the stretcher's middle whoever pushes it walks)
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();

// how a body is just now, and from there to lying flat on its back: its feet at `pos`, its head towards `yaw`
const grab = (h) => ({ p: h.group.position.clone(), q: h.group.quaternion.clone(), b: Object.values(h.B).map((b) => [b, b.quaternion.clone()]), hp: h.B.Hips.position.clone() });
function lay(h, F, k, x, y, z, yaw, dt) {
  const g = h.group; _q.setFromEuler(_e.set(-Math.PI / 2, yaw + Math.PI, 0, 'YXZ')); g.position.set(x, y, z); g.quaternion.copy(_q); g.updateMatrixWorld(true); h.animate(0, dt); if (k >= 1 || !F) return;
  // (up, over, and down: not straight through the rail)
  g.position.lerpVectors(F.p, _v.set(x, y, z), k); g.position.y += Math.sin(k * Math.PI) * 0.28; g.quaternion.slerpQuaternions(F.q, _q, k); for (const [b, q] of F.b) { _q2.copy(b.quaternion); b.quaternion.slerpQuaternions(q, _q2, k); } h.B.Hips.position.lerpVectors(F.hp, _v.copy(h.B.Hips.position), k); g.updateMatrixWorld(true);
}
/** something said by somebody who isn't one of the street's people (a medic, an officer), heard from `far` m */
export function says(game, h, key, { age = 32, seed = 3, name = '', far = 26, how = 1 } = {}) {
  const S = SCENE[key], f = game.focusState, p = h?.group?.position; if (!S || !p || !game.voice || hyp(f.x - p.x, f.z - p.z) > far || game.interiors?.active) return 0; const L = S.L[Math.floor(Math.random() * S.L.length)], parts = [[L[0], L[0], L[1]]], o = { id: h, seed, name, sex: 'm', age, how, at: () => ({ x: p.x, y: p.y + 1.6, z: p.z }), mouth: () => h };
  game.voice.say(parts, o); return game.voice.secs?.(parts, o) || 2.5;
}
/** and by one of the street's people */
export function pedSays(game, p, key, how = 1) { const S = SCENE[key], M = game.peds?.manners; if (!S || !M || !p) return 0; const L = S.L[Math.floor(Math.random() * S.L.length)]; M._say(p, { text: L[0], small: L[1] }, how); return 1.2 + L[0].length * 0.06; }

export class Rescue {
  constructor(incidents) {
    this.I = incidents; this.runs = []; this.stats = { hurt: 0, called: 0, saved: 0 }; this.list = null;
    bus.on('ped:hit', (e) => { const g = this.g; if (!e.ped) return; const sp = e.speed || 0; this._maybe(e.ped, sp, e.vehicle === g.player); });
    bus.on('ped:thrown', (e) => this._maybe(e.ped, e.speed, (e.bike?.hitBy || null) === this.g.player, e.bike));
  }
  get g() { return this.I.game; }

  // how hard was it? (A child, or anybody knocked over at a walking pace, gets up again as before)
  _maybe(p, sp, you, bike = null) {
    const g = this.g, T = g.traffic; if (!g.world.kerala || !T?.renderer || T.remote || !p.down || p.fy !== undefined || p.who?.child || (p.who?.age ?? 30) < 18 || p.hurtIn) return; if (!(sp > 9.5 || (sp > 6.5 && Math.random() < 0.45))) return; this.hurt(p, you, bike);
  }
  hurt(p, you = false, bike = null) {
    const I = this.I, near = I.list.find((i) => hyp(i.x - p.x, i.z - p.z) < 30 && !i.packing && !i.tow && !i.cleared); if (!near && I.list.length >= 3) return null;
    p.down && (p.down.stay = true); p.helped = true; this.stats.hurt++; this._list(); let inc = near;
    if (!inc) { inc = { x: p.x, z: p.z, yaw: p.down?.yaw || 0, cars: [], t: 0, callAt: Infinity, called: false, responders: [], stay: 12, cleared: false, player: you, onlyHurt: true }; I.list.push(inc); bus.emit('incident:hurt', { x: p.x, z: p.z }); }
    p.hurtIn = inc; (inc.hurt ||= []).push(p); inc.player ||= you; if (bike) inc.bike = bike; if (inc.called && !inc.todo?.some((j) => j.def.kind === 'ambulance') && !inc.responders.some((r) => r.kind === 'ambulance' && !r.leaving)) I._dispatch(inc, 'ambulance');
    return inc;
  }
  _list() { if (!this.list) { this.list = []; fetch('assets/world/kerala/hospitals.json').then((r) => (r.ok ? r.json() : [])).then((L) => { this.list = L; }).catch(() => {}); } }
  // the nearest one that takes somebody in like that: not the eye clinic round the corner
  hospital(x, z) { let b = null, bd = Infinity; for (const [hx, hz, name] of this.list || []) { if (Math.abs(hx - x) > 30000 || Math.abs(hz - z) > 30000) continue; const d = hyp(hx - x, hz - z) + (!name ? 1500 : /eye|ayur|hom(o|eo)|dental|veterin|animal|skin|clinic|sub ?cent|primary|unani|siddha|palliative|dispensary|nursing home/i.test(name) ? 6000 : /medical college|district|general|taluk|govt|government/i.test(name) ? -900 : 0); if (d < bd) { bd = d; b = { x: hx, z: hz, name: name || 'the hospital' }; } } return b; }

  update(inc, dt) {
    const g = this.g, L = (inc.hurt ||= []); for (const p of L) if (!p.taken && !g.peds.peds.includes(p)) p.gone = true;
    if (!inc.called) { const p = L.find((q) => !q.gone); if (p) { inc.x = p.x; inc.z = p.z; } this._witness(inc, p, dt); }
    for (let i = L.length - 1; i >= 0; i--) if (L[i].gone) L.splice(i, 1);
    for (const r of [...inc.responders]) if (r.kind === 'ambulance' && r.arrived && !r.away && (r.job || L.length)) this.work(r, inc, dt);
  }

  // ---------------------------------------------------------------- whoever saw it
  _calm(p) { return !p.down && !p.fight && p.fy === undefined && !p.stand?.sit && !p.stand?.play && !p.stand?.pray && !p.keeps && !p.shop && !p.who?.child && (p.who?.age ?? 30) > 17 && !p.shove && !p.hurtIn && !p.flee; }
  _witness(inc, v, dt) {
    const g = this.g, P = g.peds, M = P.manners; if (!v) { if (!inc.cars.length) inc.stay = 0; return; } const W = (inc.wit ||= { t: 0 }); W.t += dt; if (W.t < 1.2 || !v.down) return; if (!(v.down.landed || v.down.rag?.landed) && W.t < 5) return;
    if (!W.who) {
      let near = P.peds.filter((p) => this._calm(p) && hyp(p.x - v.x, p.z - v.z) < 42).sort((a, b) => hyp(a.x - v.x, a.z - v.z) - hyp(b.x - v.x, b.z - v.z)).slice(0, 2);
      // (nobody about: a driver who has stopped for it gets out. Nobody at all, late at night: somebody hears it and comes out of a house)
      if (near.length < 2) { const D = g.trafficDrivers, c = g.traffic.cars.filter((o) => o.state === 'drive' && o.v < 0.4 && !o.spec.bus && hyp(o.x - v.x, o.z - v.z) < 26 && o.why === 'person')[0]; void D; void c; if (!near.length) { P._spawnLook(null, { age: 30 + Math.floor(Math.random() * 25) }); const p = P.peds[P.peds.length - 1]; if (p && !p.who?.child) { const s = this.I._side(v.x, v.z, 13, 20); p.x = s.x; p.z = s.z; p.seg = null; near = [p]; } } }
      W.who = near; if (!near.length) { if (W.t > 9) inc.callAt = inc.t; return; }
      near.forEach((p, k) => {
        M.free?.(p); p.hurry = true; p.seg0 = p.seg; p.seg = p.crossing = p.stand = null; if (Math.random() < 0.7) M._gest(p, 'shock', 1.5); const call = k === 0; let x, z;
        // (the one who rings stands at the side of the road, or a few steps off; the other goes right up to them)
        if (call) { const s = this.I._side(v.x, v.z, 2.6, 7, p); x = s.x; z = s.z; } else { const h = v.down.rag?.p, a = Math.atan2(p.x - v.x, p.z - v.z); x = (h ? h[2].x : v.x) + Math.sin(a) * 0.85; z = (h ? h[2].z : v.z) + Math.cos(a) * 0.85; }
        p.walkTo = { x, z, then: { x, z, yaw: Math.atan2(v.x - x, v.z - z), talk: false, kind: 'help', kneel: !call } };
      }); (inc.watchers ||= []).push(...near); return;
    }
    const c = W.who[0], k = W.who[1]; if (c && !c.down && P.peds.includes(c) && c.stand?.kind === 'help') { M.look?.(c, v.x, v.down.y ?? 0, v.z, 0.5, 4); if (!W.ring) { W.ring = inc.t; M._gest(c, 'call', 11); pedSays(g, c, 'call108'); } }
    if (k && !W.said && k.stand?.kind === 'help' && !k.down) { W.said = true; W.sayAt = inc.t + 4; } if (W.sayAt && inc.t > W.sayAt && !k.down) { W.sayAt = 0; pedSays(g, k, 'stay', 0.8); }
    if (inc.callAt === Infinity && ((W.ring && inc.t > W.ring + 6) || W.t > 32)) { this.reported(inc, W.ring ? c : null); }
    if (!W.crowd && W.t > 6) { W.crowd = true; if (!inc.watchers || inc.watchers.length < 4) this.I._gather(inc, 3, 2); }
  }
  // you can ring as well: E beside them (Incidents.ask)
  reported(inc) { if (inc.callAt !== Infinity) return; inc.callAt = inc.t; this.stats.called++; const g = this.g, f = g.focusState; if (hyp(f.x - inc.x, f.z - inc.z) < 90 && !g.interiors?.active && !g.story?.active?.script) g.hud.message('108 called', 'an ambulance and the police are on their way', 2.6, true); }

  // ---------------------------------------------------------------- the crew
  // a place measured on the ambulance: z along it, x to its left
  _at(s, x, z) { const sn = Math.sin(s.yaw), c = Math.cos(s.yaw); return [s.x + sn * z + c * x, s.z + c * z - sn * x]; }
  _gy(x, z, y) { const W = this.g.world; return W.footY ? W.footY(x, z, y) : W.layout.groundHeight(x, z); }
  work(r, inc, dt) {
    const g = this.g, H = g.humans, s = r.v.state, f = g.focusState, far = hyp(s.x - f.x, s.z - f.z) > 230; let J = r.job;
    if (!J) {
      if (!H?.ready || hyp(s.vx, s.vz) > 0.25) return;   /* (once it has stopped: they were out beside it at 17 km/h) */ const L = (r.medics ||= []); for (const i of [0, 1]) L[i] ||= H.manAhead(`medic${i}`, { shadow: false, outfit: MEDIC }); if (!L[0] || !L[1]) return;
      J = r.job = { phase: 'out', t: 0, h: L, st: makeStretcher(), W: null, side: null, in: 0 }; g.scene.add(J.st.group); J.st.lie(0);
      L.forEach((h, i) => { const [x, z] = this._at(s, i ? 1.35 : -0.95, i ? 1.3 : AMB_BACK.z - 0.5), w = new Walker(g, x, z, s.yaw + (i ? Math.PI : 0), 0.3); h.group.position.set(x, this._gy(x, z, s.y + 0.5), z); h.group.rotation.set(0, w.yaw, 0); g.scene.add(h.group); h.w = w; w.skip = null; });
    }
    J.t += dt; const [m0, m1] = J.h, D = r.v.doors, S = J.st, G = S.group, go = (ph) => { J.phase = ph; J.t = 0; }, zOut = AMB_BACK.z - 1.35, next = () => (inc.hurt || []).find((p) => !p.taken && !p.gone); const Q = J.Q;
    if (far && J.phase !== 'gone') { for (const p of [...(inc.hurt || [])]) if (!p.taken) { g.peds.remove(p); p.gone = true; } this._drop(J); this._end(r, inc, J); return; }
    const place = (x, z, yaw, y = null) => { J.x = x; J.z = z; J.yaw = yaw; G.position.set(x, y ?? this._gy(x, z, G.position.y + 0.4), z); G.rotation.set(0, yaw, 0); }, body = (h, x, z, yaw, v, y = null) => { const p = h.group.position; p.set(x, y ?? this._gy(x, z, p.y + 0.3), z); h.group.rotation.set(0, yaw, 0); h.w.x = x; h.w.z = z; h.w.yaw = yaw; h.animate(v, dt); };
    const walk = (h, x, z, v) => { const there = h.w.to(x, z).step(dt, v); h.group.position.set(h.w.x, this._gy(h.w.x, h.w.z, h.group.position.y + 0.3), h.w.z); h.group.rotation.set(0, h.w.yaw, 0); h.animate(h.w.v, dt); return there; }, look = (h, x, z) => { h.w.yaw += turn(Math.atan2(x - h.w.x, z - h.w.z) - h.w.yaw) * Math.min(1, dt * 6); h.group.rotation.y = h.w.yaw; };
    // the two hands of whoever pushes it, on its rail
    const hold = (h) => { const u = Math.sin(J.yaw), c = Math.cos(J.yaw), y = G.position.y + S.top + 0.03; h.group.updateMatrixWorld(true); for (const [sd, k] of [['Left', 1], ['Right', -1]]) h.reach(sd, J.x - u * 1.0 + c * 0.17 * k, y, J.z - c * 1.0 - u * 0.17 * k, 1); }, push = (h, v) => { body(h, J.x - Math.sin(J.yaw) * UP, J.z - Math.cos(J.yaw) * UP, J.yaw, v); hold(h); };
    const slide = (k) => { const e = smooth(k), z = -0.95 + (zOut + 0.95) * e, [x, w] = this._at(s, -0.18 * (1 - e), z), floor = s.y + AMB_BACK.y0 + 0.02, gy = this._gy(x, w, s.y + 0.4), low = smooth((k - 0.62) / 0.3); place(x, w, s.yaw, floor + (gy - floor) * low); S.lie(low); if (Q?.h) this._lie(J, 1, dt); };
    if (m1.sayT > 0) m1.sayT -= dt;
    switch (J.phase) {
      case 'out': { D?.open(smooth(J.t / 0.9)); slide(clamp((J.t - 0.7) / 1.7, 0, 1)); body(m0, ...this._at(s, -0.62, zOut + 0.35 * Math.max(0, 1 - J.t)), s.yaw + Math.PI / 2, 0); if (J.t > 0.3) { const p = next(); if (p) walk(m1, ...this._beside(p, s, 1), 2.5); }
        if (J.t > 2.5) { const p = next(); if (!p) return go('home'); J.p = p; J.W = new Walker(g, J.x, J.z, J.yaw + Math.PI, 0.5); J.turnT = 0; go('go'); } break; }
      case 'go': { const p = J.p; if (p.gone || !g.peds.peds.includes(p)) { J.p = next(); if (!J.p) go('back'); return; }
        const [x, z] = this._beside(p, s, 0), W = J.W; J.turnT += dt; if (J.turnT < 0.9) { W.yaw = Math.atan2(x - W.x, z - W.z); J.yaw += turn(W.yaw - J.yaw) * Math.min(1, dt * 5); place(W.x, W.z, J.yaw); push(m0, 0.3); } else { const there = W.to(x, z).step(dt, 1.75); J.yaw += turn(W.yaw - J.yaw) * Math.min(1, dt * 6); place(W.x, W.z, J.yaw); push(m0, W.v); if (there || J.t > 60) go('tend'); }
        this._kneel(m1, p, walk, look, s, dt); break; }
      case 'tend': { const p = J.p, a = this._axis(p); if (p.gone) { J.p = null; go('back'); return; } J.yaw += turn(a - J.yaw) * Math.min(1, dt * 2.2); place(J.x, J.z, J.yaw); S.lie(1 - smooth(J.t / 1.2)); this._kneel(m1, p, walk, look, s, dt); if (J.t < 1.3) push(m0, 0.2); else { const u = Math.sin(J.yaw), c = Math.cos(J.yaw); if (walk(m0, J.x - u * 0.55 + c * 0.75 * (J.sd = J.sd ?? this._sd(p)), J.z - c * 0.55 - u * 0.75 * J.sd, 1.4)) { look(m0, p.x, p.z); if (!m0.busy) m0.play('crouchIdle', { hold: true, fade: 0.4 }); } }
        if (J.t > 6.5 && (m1.knelt || J.t > 14)) { const h = this._take(p); J.Q = { h, p, F: h ? grab(h) : null }; p.taken = true; if (h) h.play('idle', { hold: true, fade: 0 }); says(g, m1, 'medlift', { seed: 21, name: this._name() }); go('lift'); } break; }
      case 'lift': { const k = smooth((J.t - 0.5) / 1.5); place(J.x, J.z, J.yaw); if (Q.h) this._lie(J, k, dt); m0.animate(0, dt); m1.animate(0, dt); if (k > 0.97) S.cover.visible = true; if (J.t > 2.2) { for (const h of J.h) h.clearAction(0.5); m1.room = false; J.sd = undefined; m1.knelt = false; go('up'); } break; }
      case 'up': { S.lie(smooth(J.t / 1.1)); place(J.x, J.z, J.yaw); if (Q.h) this._lie(J, 1, dt); const u = Math.sin(J.yaw), c = Math.cos(J.yaw); const a = walk(m0, J.x - u * UP, J.z - c * UP, 1.5); if (a) look(m0, J.x, J.z); m1.animate(0, dt); if ((a && J.t > 1.3) || J.t > 5) { says(g, m1, 'medgo', { seed: 21, name: this._name() }); J.W.x = J.x; J.W.z = J.z; J.W.yaw = J.yaw; J.turnT = 0; go('back'); } break; }
      case 'back': { const [x, z] = this._at(s, 0, zOut - 0.25), W = J.W; J.turnT += dt; const there = J.turnT > 0.6 && W.to(x, z).step(dt, 1.55); if (!there && hyp(W.x - x, W.z - z) > 0.8) J.yaw += turn((W.way?.length ? Math.atan2(W.way[0][0] - W.x, W.way[0][1] - W.z) : W.yaw) - J.yaw) * Math.min(1, dt * 3); else J.yaw += turn(s.yaw - J.yaw) * Math.min(1, dt * 2.6); place(W.x, W.z, J.yaw); if (J.Q?.h) this._lie(J, 1, dt); push(m0, Math.max(W.v, 0.15)); const u = Math.sin(J.yaw), c = Math.cos(J.yaw); walk(m1, J.x + u * 0.5 + c * 0.72, J.z + c * 0.5 - u * 0.72, 2.1);
        if ((there && Math.abs(turn(s.yaw - J.yaw)) < 0.06) || J.t > 70) { J.x0 = J.x; J.z0 = J.z; go('load'); } break; }
      case 'load': { const a = clamp(J.t / 0.6, 0, 1); if (a < 1) { const [x, z] = this._at(s, 0, zOut); place(J.x0 + (x - J.x0) * a, J.z0 + (z - J.z0) * a, s.yaw); if (Q?.h) this._lie(J, 1, dt); push(m0, 0.5); } else { slide(1 - (J.t - 0.6) / 1.9); const [x, z] = this._at(s, -0.1, Math.max(zOut - UP + 1.9 * smooth((J.t - 0.6) / 1.9), zOut - UP)); body(m0, x, z > -1e9 ? z : z, s.yaw, J.t < 2.3 ? 0.8 : 0); if (J.t < 2.2) hold(m0); } walk(m1, ...this._at(s, 1.15, AMB_BACK.z - 0.75), 1.5);
        if (J.t > 2.6) { if (Q) { inc.hurt.splice(inc.hurt.indexOf(Q.p), 1); this.stats.saved++; J.in++; J.last = Q.p; } if (next()) { if (Q?.h) g.peds._release(Object.assign(Q.p, { human: Q.h })); S.cover.visible = false; J.Q = null; J.t = 0.7; J.phase = 'out'; } else go('shut'); } break; }
      // (nobody to fetch after all)
      case 'home': { slide(1 - J.t / 1.8); m0.animate(0, dt); walk(m1, ...this._at(s, 1.15, AMB_BACK.z - 0.75), 2.2); if (J.t > 1.9 && (hyp(m1.w.x - s.x, m1.w.z - s.z) < 4.5 || J.t > 20)) go('shut'); break; }
      // one gets in beside them, the doors shut, the other goes round to the wheel
      case 'shut': { if (J.Q?.h) this._lie(J, 1, dt); const k = clamp(J.t / 1.1, 0, 1), [x, z] = this._at(s, 0.3, AMB_BACK.z - 0.45 + 1.25 * smooth(k)); body(m1, x, z, s.yaw, k < 1 ? 0.9 : 0, s.y + AMB_BACK.y0 * smooth(k * 1.6) + (this._gy(x, z, s.y + 0.4) - s.y) * (1 - smooth(k * 1.6))); if (J.t > 1) m1.group.visible = false; D?.open(1 - smooth((J.t - 1) / 0.9)); const there = J.t > 1.7 && walk(m0, ...this._at(s, -1.3, 1.35), 1.9); if (J.t <= 1.7) m0.animate(0, dt); if (there || J.t > 14) { this._drop(J); this._end(r, inc, J); } break; }
    }
  }
  _name() { return this.g.minds?.lang === 'en' ? 'Ambulance crew' : 'ആംബുലൻസ്'; }
  // which way they lie: towards the head
  _axis(p) { const h = p.down?.rag?.p; return h ? Math.atan2(h[2].x - h[0].x, h[2].z - h[0].z) : p.down?.yaw ?? p.yaw ?? 0; }
  _mid(p) { const h = p.down?.rag?.p; return h ? [(h[0].x + h[2].x) / 2, (h[0].z + h[2].z) / 2] : [p.x, p.z]; }
  // beside them: the stretcher on the side nearer to the ambulance (0), whoever kneels by them on the other (1)
  _beside(p, s, who) { const a = this._axis(p), [x, z] = this._mid(p), u = Math.cos(a), w = -Math.sin(a), sd = (p.sdA ??= (s.x - x) * u + (s.z - z) * w > 0 ? 1 : -1); p.sdB = sd; return who ? [x - u * sd * 0.72 + Math.sin(a) * 0.15, z - w * sd * 0.72 + Math.cos(a) * 0.15] : [x + u * sd * 0.95, z + w * sd * 0.95]; }
  _sd(p) { return p.sdB || 1; }
  _kneel(h, p, walk, look, s, dt) { const [x, z] = this._beside(p, s, 1); if (!h.room && hyp(h.w.x - x, h.w.z - z) < 5) { h.room = true; this._thanks(p.hurtIn, p); } if (!h.knelt) { if (walk(h, x, z, 2.4)) { h.knelt = true; h.play('crouchIdle', { hold: true, fade: 0.4 }); says(this.g, h, 'medsee', { seed: 21, name: this._name() }); } } else { look(h, ...this._mid(p)); h.lookAt(p.x, h.group.position.y + 0.2, p.z); h.animate(0, dt); if (!h.busy) h.play('crouchIdle', { hold: true, fade: 0.2 }); } }
  // lying on it, k of the way there
  _lie(J, k, dt) { const u = Math.sin(J.yaw), c = Math.cos(J.yaw), G = J.st.group.position, h = J.Q.h, tall = (h.person?.height || 1.7) / 1.72; lay(h, J.Q.F, k, J.x - u * 0.86 * tall, G.y + J.st.top + 0.19, J.z - c * 0.86 * tall, J.yaw, dt); h.group.visible = true; h.shut = true; }
  // out of the street's people, their body kept
  _take(p) { const P = this.g.peds, i = P.peds.indexOf(p), h = p.human; if (i < 0) return null; if (!h?.B?.Hips) { P.remove(p); return null; } P.life?.left(p); if (p.mate) P._apart(p); if (p.ring) P.manners.free(p); P.humans?.census.gone(p.who); P.peds.splice(i, 1); if (p.rideOf?.rider === p) p.rideOf.rider = null; h.clearAction(0); h.lookAt(null); h.gesture(null); return h; }
  // those who helped: back on their feet, they stay and look on
  _thanks(inc, of = null) { for (const p of inc?.watchers || []) if (p.stand?.kind === 'help' || (of && p !== of && p.stand?.kind === 'watch' && hyp(p.x - of.x, p.z - of.z) < 2.3)) { /* (and whoever stands in their way makes room) */ const q = of && hyp(p.x - of.x, p.z - of.z) < 2.6 ? this.I._side(of.x, of.z, 2.8, 6, p) : null; p.human?.clearAction(0.4); p.hurry = false; if (q) { p.stand = null; p.walkTo = { ...q, then: { ...q, yaw: Math.atan2(of.x - q.x, of.z - q.z), talk: false, kind: 'watch' } }; } else { p.stand.kneel = false; p.stand.kind = 'watch'; } } }
  _drop(J) { J.Q?.h && this.g.peds._release(Object.assign(J.Q.p, { human: J.Q.h })); if (J.Q?.h) J.Q.h.shut = false; J.Q = null; for (const h of J.h) h.dispose ? h.dispose() : h.group.removeFromParent(); J.h = []; J.st.group.removeFromParent(); J.phase = 'gone'; }
  _end(r, inc, J) {
    const g = this.g, f = g.focusState, s = r.v.state, H = J.in ? this.hospital(s.x, s.z) : null; r.v.doors?.open(0); this._thanks(inc); this.I.away(r, inc, H, J.in > 0);
    if (J.in) { inc.saved = (inc.saved || 0) + J.in; bus.emit('incident:saved', { x: inc.x, z: inc.z, n: J.in, who: J.last?.who, hospital: H?.name }); if (hyp(f.x - s.x, f.z - s.z) < 120 && !g.interiors?.active && !g.story?.active?.script) g.hud.message('Ambulance', `${J.in > 1 ? 'the injured are' : 'the injured person is'} on the way to ${H?.name || 'the hospital'}`, 3.2, true); }
  }
  // everything of it out of the world (the accident's over, or a new game)
  clear(inc) { for (const r of inc.responders) { if (r.job && r.job.phase !== 'gone') this._drop(r.job); else for (const h of r.medics || []) h?.dispose?.(); r.medics = null; } for (const p of inc.hurt || []) { p.hurtIn = null; if (p.down) p.down.stay = false; } inc.hurt = null; }
  people(inc, put) { for (const r of inc.responders) { const J = r.job; if (!J || J.phase === 'gone') continue; for (const h of J.h) if (h.group.visible) put(h, h.group.position.x, h.group.position.z, h.group.rotation.y, 0.6, 0.6, null, false, true); if (!/out|load|shut|home/.test(J.phase)) put(J.st, J.x, J.z, J.yaw, 0.65, 2.0, null, false, true); } }
  fit(v) { fitAmbulance(v); }
}
