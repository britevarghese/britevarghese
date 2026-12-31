// The replay (F4, the pause menu, or after a race): the last two minutes again, seen from beside the way as on television (game/Director.js
// sets the cameras out, game/Recorder.js has kept where everyone was), or from the car's own cameras; paused, slowed down, wound back and on.
// Any moment of it can be photographed (F2: ui/PhotoMode.js), and a stretch of it saved as a video.
import * as THREE from 'three';
import { plan, aim } from '../game/Director.js';
import { keepFile, photoName } from './PhotoMode.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const RATES = [[0.25, '¼'], [0.5, '½'], [1, '1×']];
/** The cameras: television's, and the car's own (core/CameraRig.js). */
const CAMS = [['tv', 'TV'], ['chase', 'Chase'], ['front', 'Front'], ['side', 'Side'], ['wheel', 'Wheel'], ['cab', 'Driver']];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The video this browser can make, the one most things play first. */
export function videoKind(can = (t) => globalThis.MediaRecorder?.isTypeSupported?.(t)) { for (const [type, ext] of [['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'], ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'mp4'], ['video/webm;codecs=vp9,opus', 'webm'], ['video/webm;codecs=vp8,opus', 'webm'], ['video/webm', 'webm']]) if (can(type)) return { type, ext }; return null; }

export class Replay {
  constructor(game) { this.g = game; this.on = false; this.rate = 1; this.view = 'tv'; this.S = []; this.smooth = new THREE.Vector3(); this._at = new THREE.Vector3(); this.hid = []; }

  get can() { const g = this.g; return !this.on && g.film.length > 4 && !g.covered && !g.pageOpen && !g.chatOpen && !g.building && !g.photo.on && !g.vista?.on && !(g.events?.inRace && g.events.racing); }

  build() {
    const el = this.el = document.createElement('section'); el.id = 'replay'; el.className = 'hidden'; el.setAttribute('aria-label', 'Replay');
    el.innerHTML = `<div class="rp-mark"><i></i>REPLAY</div><div class="rp-said hidden"></div>
      <div class="rp-bar"><div class="rp-time"><b class="rp-now"></b><input type="range" min="0" max="1" step="0.001" aria-label="Where in the replay"><span class="rp-all"></span></div>
        <div class="rp-row"><button class="rp-play" data-do="play" aria-label="Play or pause (Space)" title="Play or pause (Space)"></button>
          <span class="rp-set">${RATES.map(([r, t]) => `<button data-rate="${r}" title="Speed">${t}</button>`).join('')}</span>
          <span class="rp-set rp-cams">${CAMS.map(([id, t]) => `<button data-cam="${id}">${t}</button>`).join('')}</span><span class="rp-gap"></span>
          <button data-do="photo" title="Photograph this moment (F2)">${icon('camera')}<span>Photo</span></button><button data-do="video" title="Play from here and save it as a video: press again to stop">${icon('film')}<span>Save video</span></button>
          <button data-do="close" title="Back to the game (Esc)">${icon('close')}<span>Done</span></button></div></div>`;
    document.body.append(el); this.slider = el.querySelector('input'); this.slider.addEventListener('input', () => { this.seek(this.from + Number(this.slider.value) * (this.to - this.from)); }); this.slider.addEventListener('pointerup', () => this.slider.blur());
    for (const b of el.querySelectorAll('button')) b.addEventListener('click', () => { const d = b.dataset; if (d.rate) this.rate = Number(d.rate); else if (d.cam) this.look(d.cam); else this.do(d.do); b.blur(); this.show(); });
    addEventListener('keydown', (e) => {
      if (!this.on || this.g.photo.on) return; const by = { ArrowLeft: -5, ArrowRight: 5, KeyA: -5, KeyD: 5, Comma: -1 / 15, Period: 1 / 15 }[e.code];
      if (by) { if (Math.abs(by) < 1) this.playing = false; this.seek(this.t + by); } else if (e.code === 'Space') { if (!e.repeat) this.do('play'); } else if (/^(Digit|Numpad)[123]$/.test(e.code)) this.rate = RATES[Number(e.code.at(-1)) - 1][0]; else return;
      e.preventDefault(); this.show();
    });
    // (the bar steps aside while it plays and nobody touches anything)
    this.touched = 0; for (const ev of ['pointermove', 'pointerdown', 'keydown']) addEventListener(ev, () => { this.touched = 0; }, { passive: true });
    this.kind = videoKind(); if (!this.kind || !HTMLCanvasElement.prototype.captureStream) el.querySelector('[data-do=video]').remove();
  }

  do(what) {
    if (what === 'play') { if (!this.playing && this.t >= this.to - 0.05) this.seek(this.from); this.playing = !this.playing; } else if (what === 'photo') this.photo(); else if (what === 'video') { if (this.reel) this.endVideo(); else this.startVideo(); } else if (what === 'close') this.leave();
  }

  /** secs: how far back to begin (all of it: Infinity). */
  enter(secs = 45) {
    const g = this.g; if (!this.can) return false; if (g.paused) g.togglePause(false); if (!this.el) this.build();
    const F = g.film; this.from = F.start; this.to = F.end; this.t = Math.max(this.from, this.to - secs); this.on = true; this.playing = true; this.rate = 1; this.view = 'tv'; this.s = {};
    // (the road the cameras are set out by; asked for a little before and after the film's ends)
    const s = {}; this.path = (t) => { F.sample(0, clamp(t, this.from, this.to), s); const [x, y, z] = s.pos, q = s.quat; return { x, y, z, yaw: Math.atan2(2 * (q[0] * q[2] + q[3] * q[1]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])), speed: s.speed }; };
    this.shots = plan(this.path, g.world, { from: this.from, to: this.to, cuts: F.cutsBetween(this.from, this.to), seed: Math.round(this.to * 10) }); this.shot = null;
    this.rig = { mode: g.cam.mode, yaw: g.cam.yaw }; this.hid = [...g.remotes.values()].map((r) => [r.model.root, r.model.root.visible]); g.rope.update(null); g.ghostView?.show(null); g.audio.ownQuiet?.();
    document.body.classList.add('replay'); this.el.classList.remove('hidden'); this.show(); return true;
  }

  leave() {
    if (!this.on) return; const g = this.g; if (this.reel) this.endVideo(); this.on = false; for (const [root, was] of this.hid) root.visible = was;
    g.cam.mode = this.rig.mode; g.cam.yaw = 0; g.cam.heading = null; g.cam.back = false; g.cam.pos.set(1e9, 0, 0); g.renderer.camera.userData.cut = true; document.body.classList.remove('replay'); this.el.classList.add('hidden'); g.pageShut(); g.renderer.renderer.domElement.focus();
  }

  seek(t) { this.t = clamp(t, this.from, this.to); this.shot = null; this.jumped = true; this.show(); }
  look(id) { this.view = id; this.shot = null; const C = this.g.cam; C.yaw = 0; C.heading = null; C.pos.set(1e9, 0, 0); this.g.renderer.camera.userData.cut = true; }
  photo() { this.playing = false; if (this.g.photo.enter(true)) this.el.classList.add('hidden'); }

  show() {
    const e = this.el; for (const b of e.querySelectorAll('[data-rate]')) b.classList.toggle('sel', Number(b.dataset.rate) === this.rate); for (const b of e.querySelectorAll('[data-cam]')) b.classList.toggle('sel', b.dataset.cam === this.view);
    const p = e.querySelector('.rp-play'), want = this.playing ? 'pause' : 'play'; if (p.dataset.is !== want) { p.dataset.is = want; p.innerHTML = icon(want); } this.bar();
  }
  bar() { const e = this.el, now = fmt(this.t - this.from), all = fmt(this.to - this.from); if (document.activeElement !== this.slider) this.slider.value = (this.t - this.from) / Math.max(0.01, this.to - this.from); const a = e.querySelector('.rp-now'), b = e.querySelector('.rp-all'); if (a.textContent !== now) a.textContent = now; if (b.textContent !== all) b.textContent = all; }

  frame(dt, ctrl) {
    const g = this.g, I = g.input, R = g.renderer, cam = R.camera; this.el.classList.remove('hidden'); g.aside(dt, false);
    if (I.consume('pause') || I.consume('replay') || I.consume('recover')) { this.leave(); return; }
    if (I.consume('photo')) { this.photo(); return; } if (I.consume('camera')) { this.look(CAMS[(CAMS.findIndex((c) => c[0] === this.view) + 1) % CAMS.length][0]); this.show(); }
    if (I.consume('lights')) this.el.classList.toggle('bare');
    this.touched += dt; this.el.classList.toggle('idle', this.playing && this.touched > 2.5);
    const step = this.playing ? dt * this.rate : 0; this.t = Math.min(this.to, this.t + step); if (this.playing && this.t >= this.to) { this.playing = false; if (this.reel) this.endVideo(); this.show(); }
    const heard = this.pose(step), m = g.model, c = this.path(this.t); g.lampsOn();
    // the camera
    if (this.view === 'tv') {
      let S = this.shot; if (!S || this.t >= S.t1 || this.t < S.t0) { S = this.shot = this.shots.find((q) => this.t >= q.t0 && this.t < q.t1) || this.shots.at(-1); this.jumped = true; }
      if (S.kind === 'wheel') this.onCar('wheel', dt, ctrl);
      else {
        const a = aim(S, this.t, this.path, g.world); cam.position.set(...a.p); this._at.set(...a.at);
        // (the hand that turns it is a moment behind)
        if (this.jumped) this.smooth.copy(this._at); else this.smooth.lerp(this._at, 1 - Math.exp(-step * 9)); if (this.playing || this.jumped) { cam.lookAt(this.smooth); }
        cam.fov = a.fov; cam.near = 0.12; cam.updateProjectionMatrix(); g.cam.look.copy(this._at);
      }
    } else this.onCar(this.view, dt, ctrl);
    m.setSeatView(this.view === 'cab'); m.detail((R.quality || g.quality()) === 'low' && this.view !== 'cab' ? 1 : 0); if (m.gauges && this.view === 'cab') m.updateGauges(this.s.rpm, Math.abs(this.s.speed) * 3.6, this.s.back ? 'R' : 'D');
    if (this.jumped) { cam.userData.cut = true; this.jumped = false; }
    g.drawLand(step); if (step > 0 && this.film?.wheels.length === 4) g.tyreSmoke(step, this.film); g.effects.update(step, g.world, cam); R.updateSun(m.root.position); g.reflect(); g.audio.cab = this.view === 'cab'; g.audio.update(dt, null, cam, this.playing ? heard : []);
    g.focusOn(this.view === 'tv' && this.shot?.kind === 'wheel' ? 'wheel' : this.view); g.tellRoad(); g.blowLeaves?.(0);
    if (!g.noRender) R.render(); this.bar(); if (this.reel) this.reel.track?.requestFrame?.();
  }

  onCar(mode, dt, ctrl) { const C = this.g.cam; if (C.mode !== mode || this.jumped) { C.mode = mode; C.heading = null; C.pos.set(1e9, 0, 0); } C.shake = 0; C.jitter = 0; C.update(this.playing ? dt * Math.max(0.5, this.rate) : dt, this.g.model, ctrl); }

  /** Everyone put where they were at this moment, dust and all; gives back whose engines are heard. */
  pose(step) {
    const g = this.g, F = g.film, seen = new Set(), heard = [];
    for (let i = 0; i < F.slots; i++) {
      const A = F.actors[i]; if (!A) continue; const s = F.sample(i, this.t, i ? (this.s2 ||= {}) : this.s), root = A.model.root; if (!root.parent) continue; if (!s.on) continue; seen.add(root); root.visible = true;
      root.position.set(...s.pos); root.quaternion.set(...s.quat); A.model.updateWheels(s.wh, step); A.model.setBrake(s.brake); A.model.setReverse(s.back); if (i) { A.model.setLights(s.lit); A.model.detailAt(root.position.distanceTo(g.renderer.camera.position)); }
      if (step > 0) {
        // (how fast each wheel turns: from how it stood at the last picture)
        const W = (A.was ||= []), spin = s.wh.map((w, k) => { const d = w[1] - (W[k] ?? w[1]); return Math.atan2(Math.sin(d), Math.cos(d)) / step; }); s.wh.forEach((w, k) => { W[k] = w[1]; });
        g.remoteEffects((A.rv ||= { id: `rp${i}`, spec: A.spec, model: A.model }), { vel: s.vel, thr: s.thr, spin: this.jumped ? null : spin }, step);
        if (!i) { const V = (this.film ||= { vel: new THREE.Vector3(), up: new THREE.Vector3(), fwd: new THREE.Vector3(), angVel: { x: 0, y: 0, z: 0 } }); V.pos = root.position; V.vel.set(...s.vel); V.up.set(0, 1, 0).applyQuaternion(root.quaternion); V.fwd.set(0, 0, 1).applyQuaternion(root.quaternion); V.wheels = A.rv.feet || []; }
      } if (i < 5) heard.push({ id: `rp${A.id}`, spec: A.spec, pos: root.position, rpm: s.rpm, thr: s.thr });
    }
    // (who came after, or was somewhere else then, isn't in it)
    for (const rv of [...g.remotes.values(), ...(g.rideViews?.values() || []), ...(g.highways?.views.values() || [])]) if (!seen.has(rv.model.root)) rv.model.root.visible = false;
    const H = g.highways, T = g.roadFilm; if (H?.view && T) { const L = []; for (let i = 0; i < T.slots; i++) { const A = T.actors[i]; if (!A) continue; const s = T.sample(i, this.t, (A.s ||= {})); if (!s.on) continue; const c = (A.c ||= Object.create(A.model)), q = s.quat; c.pos = { x: s.pos[0], y: s.pos[1], z: s.pos[2] }; c.quat = { x: q[0], y: q[1], z: q[2], w: q[3] }; c.x = s.pos[0]; c.z = s.pos[2]; c.yaw = Math.atan2(2 * (q[0] * q[2] + q[3] * q[1]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])); c.brake = s.brake ? 1 : 0; L.push(c); } H.view.update(L, g.renderer.camera, g.renderer.dark || 0, this.t); }
    return heard;
  }

  // ---------------------------------------------------------------- a video of it
  startVideo() {
    const g = this.g, cv = g.renderer.renderer.domElement, stream = cv.captureStream(30), A = g.audio; let tap = null;
    if (A.ctx && A.master) { tap = A.ctx.createMediaStreamDestination(); A.master.connect(tap); for (const t of tap.stream.getAudioTracks()) stream.addTrack(t); }
    const rec = new MediaRecorder(stream, { mimeType: this.kind.type, videoBitsPerSecond: Math.min(24e6, Math.max(6e6, cv.width * cv.height * 30 * 0.16)), audioBitsPerSecond: 160000 }), parts = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const reel = (this.reel = { rec, parts, at: performance.now(), track: stream.getVideoTracks()[0] });
    rec.onstop = async () => {
      if (tap) A.master.disconnect(tap); for (const t of stream.getTracks()) t.stop(); const secs = (performance.now() - reel.at) / 1000, blob = new Blob(parts, { type: this.kind.type.split(';')[0] });
      const p = g.vehicle.pos, name = photoName(g.spec.name, g.world.regionDefAt?.(p.x, p.z)?.map.name || g.world.map.name).replace(/jpg$/, this.kind.ext); let where = null; if (secs > 0.4 && blob.size > 1000) try { where = await keepFile(blob, name); } catch (e) { console.warn('video', e); }
      this.say(where ? `Saved: ${where}` : 'The video could not be saved', 6); this.lastVideo = { name, size: blob.size, where };
    };
    rec.start(1000); if (this.t >= this.to - 0.5) this.seek(this.from); this.playing = true; this.el.classList.add('filming'); this.el.querySelector('[data-do=video] span').textContent = 'Stop and save'; this.show();
  }
  endVideo() { const r = this.reel; if (!r) return; this.reel = null; if (r.rec.state !== 'inactive') r.rec.stop(); this.el.classList.remove('filming'); this.el.querySelector('[data-do=video] span').textContent = 'Save video'; this.say('Saving the video...', 0); }
  say(text, secs) { const s = this.el.querySelector('.rp-said'); s.textContent = text; s.classList.remove('hidden'); clearTimeout(this.sT); if (secs) this.sT = setTimeout(() => s.classList.add('hidden'), secs * 1000); }
}
