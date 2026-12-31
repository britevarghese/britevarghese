// Boats you drive: on foot at the edge of Kerala's water (a backwater, a river, the harbour), press E to take a country
// boat with an outboard and steer it round. W / S throttle and reverse, A / D steer, shift for full throttle; it
// slows on its own, turns better with way on, and stops (with a knock) at the bank. Near land, E or F goes ashore
// and the boat stays moored there until you leave it behind.
// While aboard you are on foot as far as the game is concerned (the camera, the map, the police follow you): the
// on-foot update hands the frame to ride() (OnFoot.boat), which moves the boat and seats you in it.
import { AssetManager } from '../assets/AssetManager.js';
import * as THREE from 'three';
import { clamp, formatMoney } from '../core/util.js';
import { markerBeam } from '../world/MarkerBeam.js';
import { Planing } from '../water/Planing.js';
import { SPEED } from '../water/SpeedBoat.js';

const HIRE = 50, FAST = 500, ACCEL = 3.2, BOOST = 5, REV = 2.2, MAX = 12, MAX_BOOST = 16, TURN = 0.75, BOW = 3.4, STERN = 2.6;

const _v = new THREE.Vector3(), _h = new THREE.Vector3();
export class BoatRide {
  constructor(game) { this.game = game; this.boat = null; this.moored = null; this.lookT = 0; this.spot = null; }
  get active() { return !!this.boat; }

  _surface(x, z) { return this.game.boats?._surface(x, z) ?? null; }
  _open(x, z, r) { return this.game.boats?._open(x, z, r) ?? false; }
  _model() { const M = this.game.boats?.models || {}; return M.canopy || M.vallam || null; }

  // water worth a boat: open 40 m out on at least half its sides (a backwater, a river, the sea - not a temple pond)
  _wide(x, z) {
    const w = this.game.world;
    let n = 0;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; if (w.inWater(x + Math.sin(a) * 40, z + Math.cos(a) * 40)) n++; }
    return n >= 6;
  }

  // open water for a boat within reach of (x, z): a spot 4-11 m off, clear 4 m round, on wide water
  _launch(x, z) {
    const w = this.game.world;
    for (const r of [4.5, 6, 8, 11]) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (!w.inWater(px, pz) || !this._open(px, pz, 4) || !this._wide(px, pz)) continue;
      const y = this._surface(px, pz);
      if (y === null) continue;
      return { x: px, z: pz, y, yaw: a }; // pointing away from the bank
    }
    return null;
  }

  // on foot, each frame: offer a boat at the water's edge (or the moored one)
  update(dt, input) {
    const g = this.game, F = g.onFoot;
    if (this.boat || !F?.active || F.onBus || !g.world.kerala || g.interiors?.active || F.dead || F.seq || F.climb || F.inter?.busy) return;
    const s = F.state;
    if (this.moored && Math.hypot(this.moored.x - s.x, this.moored.z - s.z) > 300) this._drop(this.moored), (this.moored = null);
    if ((this.lookT -= dt) <= 0) {
      this.lookT = 0.4;
      const m = this.moored;
      const J = g.jetties?.boat(s.x, s.z); this.spot = m && Math.hypot(m.x - s.x, m.z - s.z) < 9 ? { moored: m } : J ? { hire: J } : g.jetties?.under(s.x, s.z) || g.ferries?.floorAt(s.x, s.z) > -1e8 ? null : this._model() ? this._launch(s.x, s.z) : null;
    }
    if (!this.spot) return;
    const own = !!this.spot.moored, fast = this.spot.hire, price = fast ? FAST : HIRE;
    if (g.story?.active || g.races?.active) return;
    g.hud.setPrompt(own ? 'press <span class="key">E</span> / <span class="key">X</span> to take your boat' : `press <span class="key">E</span> / <span class="key">X</span> to take ${fast ? 'the speed boat' : 'a country boat'} · ${'$' + price}`);
    if (input.consume('event')) {
      if (!own && g.save.data.cash < price) { g.ui.toast(`${fast ? 'The speed boat' : 'A boat'} costs $${price}`, 'err', 2); return; }
      if (!own) g.save.addCash(-price, 'boat'); if (fast) fast.here = false;
      this.board(own ? this.spot.moored : fast || this.spot);
    }
  }

  board(at) {
    const g = this.game, F = g.onFoot;
    let b = at.obj ? at : null;
    if (!b) {
      const obj = AssetManager.clone(this._model());
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.scene.add(obj);
      b = { obj, x: at.x, z: at.z, y: at.y, yaw: at.yaw, v: 0, steer: 0, t: 0 };
    }
    if (this.moored === b) this.moored = null; if (b.kind === 'speed' && !b.P) b.P = new Planing(SPEED, b);
    this.boat = b;
    F.boat = this;
    F.pistol?.holster?.();
    this.camDist = F.camDist; F.camDist = b.P ? SPEED.cam : 8.5;
    F.camYaw = b.yaw;
    F.human?.play?.('sitIdle', { hold: true, fade: 0.25 });
    g.hud.setPrompt(null);
    g.audio?.playEvent?.('doorShut');
    this._motor(true);
    if (!this.told || (b.P && !this.told2)) { this.told = true; if (b.P) this.told2 = true; g.ui.toast(b.P ? 'Speed boat: W throttle, S astern, A / D steer. It lifts and runs on top of the water once it\'s fast. E or F near the bank or a jetty to go ashore.' : 'Boat: W / S throttle, A / D steer, shift for full speed. E or F near the bank to go ashore.', '', 7); }
  }

  // the frame while aboard (from OnFoot.update)
  ride(dt, input) {
    const g = this.game, F = g.onFoot, b = this.boat, w = g.world, ic = input.controls, s = F.state;
    if (F.dead) { this.end(); this.moored = b; return; } // (shot aboard: the on-foot update takes it from here)
    b.t += dt; if (b.P) { this._fast(dt, input); return; }
    const thr = ic.throttle || 0, rev = ic.brake || 0, boost = !!ic.nitro, top = boost ? MAX_BOOST : MAX;
    b.v += (thr * (boost ? BOOST : ACCEL) - rev * REV) * dt;
    b.v -= (b.v * Math.abs(b.v) * 0.03 + b.v * 0.18) * dt;       // water drag
    b.v = clamp(b.v, -3, top);
    b.steer += ((ic.steer || 0) - b.steer) * Math.min(1, dt * 4);
    b.yaw -= b.steer * TURN * clamp(Math.abs(b.v) / 3, 0.2, 1) * Math.sign(b.v || 1) * dt;
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    const nx = b.x + fx * b.v * dt, nz = b.z + fz * b.v * dt;
    // (the end leading the way and the middle: a boat nosed into the bank can always back off it)
    const lead = b.v >= 0 ? BOW : -STERN;
    if (w.floats(nx + fx * lead, nz + fz * lead) && w.floats(nx, nz)) { b.x = nx; b.z = nz; }
    else {
      if (Math.abs(b.v) > 3) g.audio?.playEvent?.('collision', { intensity: Math.min(1, Math.abs(b.v) / 12) * 0.5, position: { x: b.x, y: b.y, z: b.z } });
      b.v *= -0.25;
    }
    const y = this._surface(b.x, b.z); if (y !== null) b.y = y;
    this._motorUpdate(Math.max(thr, rev), Math.abs(b.v));
    const sp = Math.abs(b.v), bob = 0.05 + 0.02 * Math.min(1, sp / 8);
    b.obj.position.set(b.x, b.y + Math.sin(b.t * 1.4) * bob, b.z);
    b.obj.rotation.set(-Math.min(0.08, sp * 0.006) + Math.sin(b.t * 1.1) * bob * 0.3, b.yaw, Math.sin(b.t * 0.9) * bob * 0.5 + b.steer * sp * 0.006, 'YXZ');
    { const H = b.obj.userData.hull ||= this._model()?.userData.hull || { wide: 0.7, bow: BOW, stern: STERN }; g.wakes?.boat('you', b.x, b.y, b.z, b.yaw, b.v, H.wide, H.bow, H.stern, Math.max(thr, rev) * (boost ? 1 : 0.75), dt); }
    // you: sat in the boat (the camera and the map follow the on-foot state)
    s.x = b.x - fx * 0.8; s.z = b.z - fz * 0.8; s.y = b.y - 0.05; s.yaw = b.yaw;
    s.vx = fx * b.v; s.vz = fz * b.v; s.speed = sp; s.onGround = true;
    const body = F.body.group;
    body.position.set(s.x, s.y, s.z); body.rotation.set(0, s.yaw, 0); body.updateMatrixWorld(true);
    if (F.human) { if (!F.human.shot) F.human.play('sitIdle', { hold: true, fade: 0.2 }); F.human.animate(0, dt, false); } // sat on the thwart
    // ashore near land
    const land = sp < 4 ? this._shore() : null;
    if (this.run) this._runUpdate(dt);
    const canRun = !this.run && !land && !g.story?.active && !g.jobs?.working;
    g.hud.setPrompt(land && !this.run ? 'press <span class="key">E</span> / <span class="key">X</span> (or <span class="key">F</span> / <span class="key">Y</span>) to go ashore' : canRun && sp < 6 ? 'press <span class="key">E</span> / <span class="key">X</span> for a buoy run' : null);
    if (land && !this.run && (input.consume('event') || input.consume('enter'))) this.ashore(land);
    else if (canRun && sp < 6 && input.consume('event')) this._runStart();
    else if (this.run && land && input.consume('enter')) { this._runEnd(false, 'Run abandoned'); this.ashore(land); }
  }

  // ------------------------------------------------------------------ the speed boat (water/Planing.js moves it)
  _fast(dt, input) {
    const g = this.game, F = g.onFoot, b = this.boat, P = b.P, w = g.world, ic = input.controls, s = F.state, S = SPEED, base = this._surface(P.x, P.z) ?? b.y, sea = base < 0.1 ? 1.9 : 1, water = (x, z) => base + (w.waveAt?.(x, z) || 0) * sea + (g.wakes?.heightAt(x, z, 'you') || 0), ctl = { throttle: ic.throttle || 0, brake: ic.brake || 0, steer: ic.steer || 0 }; b.y = base; P.people = 1;
    for (let n = Math.max(1, Math.ceil(dt / 0.017)), i = 0; i < n; i++) {
      const x0 = P.x, z0 = P.z, a0 = P.yaw; P.step(dt / n, ctl, water); const H = this._against(P); if (H) { P.x = x0; P.z = z0; P.yaw = a0; const hard = P.hit(H.x, H.z); P.x += H.x * 0.04; P.z += H.z * 0.04; P.w *= 0.4; if (hard > 1.5) { g.audio?.playEvent?.('collision', { intensity: Math.min(1, hard / 12), position: { x: P.x, y: P.y, z: P.z } }); if (hard > 7) { F.hp = Math.max(1, F.hp - (hard - 6) * 2.2); F.hurtT = 0; } } }
      if (P.slam > 0) { const k = P.slam; P.slam = 0; g.wakes?.burst(P.x + Math.sin(P.yaw) * 0.8, base, P.z + Math.cos(P.yaw) * 0.8, P.yaw, P.v, k); if (k > 0.25) g.audio?.playEvent?.('splash', { intensity: k, position: { x: P.x, y: P.y, z: P.z } }); }
    }
    b.x = P.x; b.z = P.z; b.yaw = P.yaw; b.v = P.v; b.steer = P.helm; const sp = Math.abs(P.v), fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); b.obj.visible = true; b.obj.position.set(P.x, P.y, P.z); b.obj.rotation.set(-P.pitch, P.yaw, P.roll, 'YXZ'); b.motor.rotation.y = P.helm * 0.5; b.wheel.rotation.z = -P.helm * 2.2; b.obj.updateMatrixWorld(true);
    g.wakes?.boat('you', P.x, base, P.z, P.yaw, P.v, S.wide, S.bow * (1 - 0.35 * P.plane), S.stern, P.air > 0.1 ? 0 : Math.max(P.thr, 0.3), dt); this._motorUpdate(P.load, sp, P);
    // you, at the wheel
    const q = S.seats[0], v = _v.set(q[0], q[1], q[2]).applyMatrix4(b.obj.matrixWorld); s.x = v.x; s.y = v.y - 0.42; s.z = v.z; s.yaw = P.yaw; s.vx = P.vx; s.vz = P.vz; s.speed = sp; s.onGround = true; F.hurtT += dt; const body = F.body.group, h = F.human; body.position.set(s.x, s.y, s.z); body.quaternion.copy(b.obj.quaternion); body.updateMatrixWorld(true);
    if (h) { if (!h.shot) h.play('sitIdle', { hold: true, fade: 0.2 }); h.animate(0, dt, false); if (h.B?.Hips) { const p = h.B.Hips.getWorldPosition(_h); body.position.x += v.x - p.x; body.position.y += v.y + 0.1 - p.y; body.position.z += v.z - p.z; body.updateMatrixWorld(true); } if (h.reach) { const at = (x, y, z) => _h.set(x, y, z).applyMatrix4(b.wheel.matrixWorld), L = at(0.155, 0.06, -0.02); h.reach('Left', L.x, L.y, L.z, 1); h.grip?.('Left'); const R = P.thr > 0.05 || P.rev > 0.05 ? _h.set(-0.76, 0.8, 0.05).applyMatrix4(b.obj.matrixWorld) : at(-0.155, 0.06, -0.02); h.reach('Right', R.x, R.y, R.z, 1); h.grip?.('Right'); } }
    const land = sp < 2.5 ? this._shore() : null; if (this.run) this._runUpdate(dt); const canRun = !this.run && !land && !g.story?.active && !g.jobs?.working; this._speedo(sp);
    g.hud.setPrompt(land && !this.run ? 'press <span class="key">E</span> / <span class="key">X</span> (or <span class="key">F</span> / <span class="key">Y</span>) to go ashore' : canRun && sp < 4 ? 'press <span class="key">E</span> / <span class="key">X</span> for a buoy run' : null);
    if (land && !this.run && (input.consume('event') || input.consume('enter'))) this.ashore(land); else if (canRun && sp < 4 && input.consume('event')) this._runStart(); else if (this.run && land && input.consume('enter')) { this._runEnd(false, 'Run abandoned'); this.ashore(land); }
  }
  // what its hull is against - the bank, a pier, a jetty, another boat -: the way back off it
  _against(P) {
    const g = this.game, w = g.world, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), S = SPEED; for (const [u, v] of [[0, S.bow + 0.3], [0.7, 1.6], [-0.7, 1.6], [S.wide, -0.6], [-S.wide, -0.6], [0.8, -S.stern], [-0.8, -S.stern]]) {
      const x = P.x + cs * u + sn * v, z = P.z - sn * u + cs * v; let nx = 0, nz = 0, hit = false; if (!w.floats(x, z)) { hit = true; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, dx = Math.sin(a), dz = Math.cos(a); if (w.floats(x + dx * 2.2, z + dz * 2.2)) { nx += dx; nz += dz; } } }
      else if (g.jetties?.under(x, z)) { hit = true; const J = g.jetties.under(x, z), dx = x - J.b.x, dz = z - J.b.z, a = dx * J.b.dz - dz * J.b.dx, e = dx * J.b.dx + dz * J.b.dz; if (e > J.L1 - 0.25) { nx = J.b.dx; nz = J.b.dz; } else { const q = Math.sign(a) || 1; nx = J.b.dz * q; nz = -J.b.dx * q; } }
      else { const L = this._tmp || (this._tmp = []); L.length = 0; w.collision?.query(x - 0.4, z - 0.4, x + 0.4, z + 0.4, L); for (const c of L) { if (c.h !== undefined && c.h < P.y + 0.2) continue; if (c.kind === 'barrier' && c.h > P.y + 2.7) continue;   /* (a bridge's parapet, overhead) */ if (c.y0 !== undefined && c.y0 > P.y + 1.6) continue; const dx = x - c.cx, dz = z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos; if (Math.abs(lx) > c.hx + 0.12 || Math.abs(lz) > c.hz + 0.12) continue; hit = true; const ox = c.hx - Math.abs(lx), oz = c.hz - Math.abs(lz), ax = ox < oz ? Math.sign(lx) : 0, az = ox < oz ? 0 : Math.sign(lz); nx = ax * c.cos + az * c.sin; nz = -ax * c.sin + az * c.cos; break; } }
      if (!hit && g.ferries?.on.size) { if (g.ferries.floorAt(x, z) > -1e8) { hit = true; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, dx = Math.sin(a), dz = Math.cos(a); if (g.ferries.floorAt(x + dx * 2.4, z + dz * 2.4) < -1e8 && w.inWater(x + dx * 2.4, z + dz * 2.4)) { nx += dx; nz += dz; } } } else for (const o of g.ferries.on.values()) { const dx = x - o.x, dz = z - o.z, F = o.F; if (dx * dx + dz * dz > 400) continue; const so = Math.sin(o.yaw), co = Math.cos(o.yaw), a = dx * co - dz * so, e = dx * so + dz * co; if (Math.abs(a) < F.wide + 0.2 && e < F.bow && e > -F.stern) { hit = true; const q = Math.sign(a) || 1; nx = co * q; nz = -so * q; break; } } }
      if (!hit) for (const o of g.boats?.boats || []) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > 900) continue; const H = g.boats.models[o.kind]?.userData.hull || { wide: 1, bow: 3, stern: 3 }, so = Math.sin(o.yaw), co = Math.cos(o.yaw), a = dx * co - dz * so, e = dx * so + dz * co; if (Math.abs(a) < H.wide + 0.1 && e < H.bow && e > -H.stern) { hit = true; const q = Math.sign(a) || 1; nx = co * q; nz = -so * q; break; } }
      if (hit) { const l = Math.hypot(nx, nz); if (l < 0.01) { nx = -sn * Math.sign(v || 1); nz = -cs * Math.sign(v || 1); return { x: nx, z: nz }; } return { x: nx / l, z: nz / l }; }
    } return null;
  }
  _speedo(sp) { let e = this.meterV; if (!e) { e = this.meterV = document.createElement('div'); e.className = 'boat-speed'; e.innerHTML = '<b></b><i>km/h</i>'; (document.getElementById('hud') || document.body).appendChild(e); } const t = String(Math.round(sp * 3.6)); if (e.firstChild.textContent !== t) e.firstChild.textContent = t; e.classList.remove('hidden'); }

  // a dry spot a person can stand on within 7 m of the boat
  _shore() {
    const g = this.game, w = g.world, b = this.boat;
    if ((b.shoreT = (b.shoreT || 0) - 1 / 30) > 0) return b.shore;
    b.shoreT = 0.25; b.shore = null; { const D = g.jetties?.deck(b.x, b.z) || g.ferries?.deck(b.x, b.z); if (D) return (b.shore = { x: D.x, z: D.z }); }
    for (const r of [2.5, 3.5, 4.5, 6, 7]) for (let k = 0; k < 12; k++) {
      const a = b.yaw + (k / 12) * Math.PI * 2, px = b.x + Math.sin(a) * r, pz = b.z + Math.cos(a) * r;
      // (ground that's built: where it isn't yet, nothing reads as water)
      if (!w.groundKnown(px, pz, 2) || w.inWater(px, pz) || !g.onFoot._free(px, pz)) continue;
      return (b.shore = { x: px, z: pz });
    }
    return null;
  }

  // ------------------------------------------------------------------ the buoy run
  // A course of buoys across the open water ahead, against the clock: each leg 90-180 m, clear water all the way.
  // Under par doubles the prize; your best time for a course of that many buoys is kept.
  _course() {
    const b = this.boat, pts = [];
    let x = b.x, z = b.z, yaw = b.yaw, len = 0;
    const clear = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 8); for (let i = 1; i <= n; i++) if (!this._open(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 6)) return false; return true; };
    for (let k = 0; k < 7; k++) {
      let got = null;
      for (let t = 0; t < 40 && !got; t++) {
        const a = yaw + (Math.random() - 0.5) * (t < 20 ? 1.6 : 5), d = 90 + Math.random() * 90, nx = x + Math.sin(a) * d, nz = z + Math.cos(a) * d;
        if (pts.some((q) => Math.hypot(q.x - nx, q.z - nz) < 60) || !clear(x, z, nx, nz)) continue;
        const y = this._surface(nx, nz); if (y === null) continue;
        got = { x: nx, z: nz, y, a, d };
      }
      if (!got) break;
      pts.push(got); len += got.d; x = got.x; z = got.z; yaw = got.a;
    }
    return pts.length >= 4 ? { pts, len } : null;
  }

  _runStart() {
    const g = this.game, C = this._course();
    if (!C) { g.ui.toast('Not enough open water here for a buoy run: head further out', '', 3); return; }
    const group = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.45, 0.6, 1.6, 12).translate(0, 0.6, 0), beamGeo = new THREE.CylinderGeometry(0.7, 0.7, 40, 12, 1, true).translate(0, 20, 0);
    C.pts.forEach((q, i) => {
      const last = i === C.pts.length - 1, col = last ? 0x3dff9a : 0xff5a2a;
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.6 }));
      const beam = markerBeam(beamGeo, new THREE.Color(col), 0.16, { near: 10, far: 40 });
      const o = new THREE.Group(); o.add(m, beam); o.position.set(q.x, q.y, q.z); o.visible = i < 2;
      q.obj = o; group.add(o);
    });
    g.scene.add(group);
    const par = Math.round(C.len / 10 + 5);
    this.run = { pts: C.pts, i: 0, t: 0, par, group, len: C.len };
    g.hud.message('Buoy run', `${C.pts.length} buoys · par ${par} s`, 2.5);
    g.audio?.playEvent?.('countdown', { final: true });
    if (!this.meter) {
      this.meter = document.createElement('div'); this.meter.className = 'story-meter job-meter';
      this.meter.innerHTML = '<span></span><div class="bar"><i></i></div>';
      (document.querySelector('.job-hud') || document.getElementById('hud') || document.body).appendChild(this.meter);
    }
    this.meter.classList.remove('hidden');
  }

  _runUpdate(dt) {
    const g = this.game, R = this.run, b = this.boat, q = R.pts[R.i];
    R.t += dt;
    const d = Math.hypot(q.x - b.x, q.z - b.z);
    q.obj.position.y = q.y + Math.sin(R.t * 2 + R.i) * 0.08;
    this.meter.firstChild.textContent = `BUOY ${R.i + 1}/${R.pts.length} · ${R.t.toFixed(1)} s · par ${R.par} · ${Math.round(d)} m`;
    const bar = this.meter.querySelector('i'); bar.style.width = `${clamp(1 - R.t / (R.par * 1.6), 0, 1) * 100}%`; bar.className = R.t > R.par ? 'danger' : '';
    if (d < 9) {
      q.obj.visible = false; R.i++;
      g.audio?.playEvent?.('checkpoint');
      if (R.i >= R.pts.length) { this._runEnd(true); return; }
      R.pts[R.i].obj.visible = true; if (R.pts[R.i + 1]) R.pts[R.i + 1].obj.visible = true;
      g.hud.message(`${R.i}/${R.pts.length}`, '', 0.8, true);
    } else if (R.t > R.par * 2.5 || d > 600) this._runEnd(false, R.t > R.par * 2.5 ? 'Too slow: the buoys were taken in' : 'You left the course');
  }

  // the minimap: the buoy to make for, and the one after
  blips() { const R = this.run; return R ? R.pts.slice(R.i, R.i + 2).map((q, k) => ({ x: q.x, z: q.z, color: k ? '#a04a2a' : '#ff5a2a', r: k ? 4 : 6 })) : []; }

  _runEnd(done, why) {
    const g = this.game, R = this.run;
    if (!R) return;
    this.run = null;
    R.group.removeFromParent();
    R.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    this.meter?.classList.add('hidden');
    if (!done) { if (why) g.hud.message('Buoy run over', why, 2.5); return; }
    const D = (g.save.data.boat ??= { runs: 0, best: {} }), n = R.pts.length, pace = R.len / R.t;
    const under = R.t <= R.par, pay = (150 + 40 * n) * (under ? 2 : 1), bestPace = D.best.pace || 0;
    D.runs++;
    if (pace > bestPace) D.best = { pace, t: R.t, n };
    g.save.addCash(pay, 'boat');
    g.progress?.addXp?.(under ? 120 : 60, 'boat');
    g.audio?.playEvent?.('raceFinish');
    g.hud.message(under ? 'Under par!' : 'Run complete', `${R.t.toFixed(1)} s (par ${R.par}) · ${formatMoney(pay)}${pace > bestPace && bestPace ? ' · your fastest yet' : ''}`, 4);
    g.save.save?.();
  }

  ashore(at) {
    const g = this.game, F = g.onFoot, b = this.boat, s = F.state;
    this.end();
    s.x = at.x; s.z = at.z; s.y = F._ground(at.x, at.z); s.vx = s.vz = 0; s.speed = 0;
    s.yaw = Math.atan2(at.x - b.x, at.z - b.z); F.camYaw = s.yaw;
    b.v = 0; b.steer = 0; if (b.P) { Object.assign(b.P, { vx: 0, vz: 0, vy: 0, w: 0, thr: 0, rev: 0, helm: 0, pitch: 0, roll: 0, wp: 0, wr: 0, y: b.y }); b.obj.position.y = b.y; b.obj.rotation.set(0, b.yaw, 0, 'YXZ'); }
    this.moored = b;
    g.audio?.playEvent?.('doorOpen');
  }

  // off the boat (ashore, or back in a car / respawned): the on-foot update takes over again
  end() {
    const g = this.game, F = g.onFoot;
    if (!this.boat) return;
    this._runEnd(false);
    this.boat = null;
    this._motor(false); this.meterV?.classList.add('hidden');
    if (F.boat === this) F.boat = null;
    if (this.camDist) F.camDist = this.camDist;
    F.human?.clearAction?.(0.25);
    g.hud.setPrompt(null);
  }

  // the outboard: a two-stroke buzz (saw + square an octave up, through a lowpass), pitch by speed, louder on the throttle
  _motor(on) {
    const A = this.game.audio, ctx = A?.ctx;
    if (!ctx || !A.buses?.engine) return;
    if (on && !this.motor) {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), am = ctx.createOscillator(), amG = ctx.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 34; o2.frequency.value = 68;
      const m2 = ctx.createGain(); m2.gain.value = 0.35;
      lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 2;
      g.gain.value = 0;
      am.frequency.value = 17; amG.gain.value = 0.03; am.connect(amG).connect(g.gain); // the putter
      o1.connect(lp); o2.connect(m2).connect(lp); lp.connect(g).connect(A.buses.engine);
      for (const o of [o1, o2, am]) o.start();
      this.motor = { o1, o2, am, lp, g };
    } else if (!on && this.motor) {
      const M = this.motor, t = ctx.currentTime; this.motor = null;
      M.g.gain.setTargetAtTime(0, t, 0.15);
      for (const o of [M.o1, M.o2, M.am]) o.stop(t + 0.8);
    }
  }
  _motorUpdate(thr, sp, P = null) {
    const M = this.motor, ctx = this.game.audio?.ctx;
    if (!M || !ctx) return;
    const t = ctx.currentTime, f = P ? 22 + P.rpm * 118 : 30 + sp * 4.2 + thr * 10, paused = this.game.audio.paused;
    M.o1.frequency.setTargetAtTime(f, t, 0.12); M.o2.frequency.setTargetAtTime(f * 2, t, 0.12); M.am.frequency.setTargetAtTime(f / 2, t, 0.12);
    M.lp.frequency.setTargetAtTime(320 + thr * 1300 + sp * 40, t, 0.1);
    M.g.gain.setTargetAtTime(paused ? 0 : 0.07 + thr * 0.12, t, 0.1);
  }

  _drop(b) { b?.obj?.removeFromParent(); }
  clear() { if (this.boat) { const b = this.boat; this.end(); this._drop(b); } this._drop(this.moored); this.moored = null; this.spot = null; }
}
