// Photo mode (F2, or the pause menu): the game stands still where it was and the camera is yours. Fly it round the truck (W S A D, E and Q,
// drag to turn, the wheel zooms), set the blur, the light, the hour and the look, and take the picture: it is saved without anything of the
// game's own on it. The picture gets better while the camera is still: the blur of a real lens is the mean of many (core/FreeCam.js,
// render/Darkroom.js). In the Windows app it goes into Pictures > TRAILBREAK; in a browser it is downloaded.
import * as THREE from 'three';
import { FreeCam, lensPoint, opening, shots } from '../core/FreeCam.js';
import { Darkroom, LOOKS } from '../render/Darkroom.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;
/** The picture's shapes: width over height, or null for all of the screen. */
export const SHAPES = { full: ['Screen', null], wide: ['Cinema', 2.39], square: ['Square', 1], portrait: ['Portrait', 0.8], phone: ['Phone', 9 / 16] };

/** The part of a W x H picture a shape keeps: its middle, as large as it goes: [x, y, w, h]. */
export function crop(W, H, shape) {
  const a = SHAPES[shape]?.[1]; if (!a) return [0, 0, W, H];
  const w = Math.min(W, Math.round(H * a)), h = Math.min(H, Math.round(W / a)); return [Math.round((W - w) / 2), Math.round((H - h) / 2), w, h];
}

/** What the picture is called: the truck, the place and the time it was taken. */
export function photoName(truck, place, at = new Date()) {
  const p = (n) => String(n).padStart(2, '0'), clean = (s) => String(s || '').normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `${[clean(truck), clean(place)].filter(Boolean).join('_') || 'photo'}_${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}_${p(at.getHours())}-${p(at.getMinutes())}-${p(at.getSeconds())}.jpg`;
}

const SLIDERS = [
  ['zoom', 'Zoom', 'zoomin', 0, 1, 0.005], ['blur', 'Background blur', 'target', 0, 1, 0.02], ['focus', 'Sharp at', 'pin', 0, 1, 0.005], ['tilt', 'Tilt', 'angle', -45, 45, 1],
  ['hour', 'Time of day', 'sun', 5, 21, 0.1], ['light', 'Light', 'bolt', -1.5, 1.5, 0.05], ['contrast', 'Contrast', 'shift', -0.5, 0.5, 0.02], ['colour', 'Colour', 'water', -1, 1, 0.02],
];
const WIDE = 90, LONG = 12, NEAREST = 0.4, FARTHEST = 400;
const fovOf = (z) => WIDE * (LONG / WIDE) ** z, zoomOf = (f) => Math.log(f / WIDE) / Math.log(LONG / WIDE);
const distOf = (s) => NEAREST * (FARTHEST / NEAREST) ** s, stepOf = (d) => clamp(Math.log(d / NEAREST) / Math.log(FARTHEST / NEAREST), 0, 1);

export class PhotoMode {
  constructor(game) {
    this.g = game; this.on = false; this.cam = new FreeCam(game.world); this.set = { look: 'natural', shape: 'full', blur: 0.25, light: 0, contrast: 0, colour: 0 };
    this.mark = null; this.auto = true; this.still = 0; this.taking = false; this.stale = false;
  }

  build() {
    const el = this.el = document.createElement('section'); el.id = 'photo'; el.className = 'hidden'; el.setAttribute('aria-label', 'Photo mode');
    el.innerHTML = `<div class="ph-crop"></div><div class="ph-focus hidden"></div>
      <aside class="ph-panel"><header><h2>${icon('camera')}Photo <em>mode</em></h2><button class="round-btn" data-do="close" aria-label="Back to the game (Esc)" title="Back to the game (Esc)">${icon('close')}</button></header>
        <div class="ph-looks">${Object.entries(LOOKS).map(([id, L]) => `<button data-look="${id}">${L.name}</button>`).join('')}</div>
        <div class="ph-sliders">${SLIDERS.map(([id, name, ic, a, b, st]) => `<label data-s="${id}">${icon(ic)}<span>${name}</span><b></b><input type="range" min="${a}" max="${b}" step="${st}" aria-label="${name}"></label>`).join('')}</div>
        <div class="ph-shapes">${Object.entries(SHAPES).map(([id, [name, a]]) => `<button data-shape="${id}" title="${name}"><i style="aspect-ratio:${a || 16 / 9}"></i>${name}</button>`).join('')}</div>
        <div class="ph-do"><button class="primary" data-do="take">${icon('camera')}<span>Take the picture</span></button><button data-do="lamps" title="Headlights on or off">${icon('lightbar')}</button><button data-do="reset" title="Everything as it was at first">${icon('loop')}</button></div>
        <div class="ph-dev"><i></i></div></aside>
      <div class="ph-foot"><span><kbd>W A S D</kbd> move</span><span><kbd>E</kbd> <kbd>Q</kbd> up, down</span><span><kbd>Shift</kbd> faster</span><span>drag: look</span><span>mouse wheel: zoom</span><span>click: sharp there</span><span><kbd>Enter</kbd> take</span><span><kbd>H</kbd> hide this</span></div>
      <div class="ph-flash"></div><div class="ph-said hidden"></div>`;
    document.body.append(el);
    for (const b of el.querySelectorAll('button')) b.addEventListener('click', () => {
      const d = b.dataset; if (d.look) this.change('look', d.look); else if (d.shape) this.change('shape', d.shape); else if (d.do === 'take') this.take(); else if (d.do === 'reset') this.reset(); else if (d.do === 'lamps') { this.g.lightsOn = !this.g.lightsOn; this.moved(); this.apply(); } else if (d.do === 'close') this.leave();
      b.blur();
    });
    this.inputs = {};
    for (const l of el.querySelectorAll('[data-s]')) {
      const id = l.dataset.s, i = l.querySelector('input'); this.inputs[id] = [i, l.querySelector('b')]; i.addEventListener('input', () => this.change(id, Number(i.value)));
      i.addEventListener('pointerup', () => i.blur());                       // (or W A S D would type at the slider)
    }
    // (a click, not a drag: sharp there)
    const cv = this.g.renderer.renderer.domElement; let down = null;
    cv.addEventListener('pointerdown', (e) => { down = this.on && e.button === 0 ? [e.clientX, e.clientY] : null; });
    cv.addEventListener('pointerup', (e) => { if (this.on && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.focusAt(e); down = null; });
    cv.addEventListener('wheel', (e) => { if (!this.on) return; e.preventDefault(); this.change('zoom', clamp(zoomOf(this.cam.fov) - Math.sign(e.deltaY) * 0.03, 0, 1)); }, { passive: false });
  }

  /** Whether it can be opened now. */
  get can() { const g = this.g; return !this.on && !g.covered && !g.pageOpen && !g.chatOpen && !g.building && !g.vista?.on; }

  /** replaying: over the replay, which stands still for it and goes on after. */
  enter(replaying = false) {
    const g = this.g; if (!replaying && !this.can) return false; if (g.paused) g.togglePause(false);
    if (!this.el) this.build(); this.on = true;
    const R = g.renderer, at = this.at = g.model.root.position;
    this.room = new Darkroom(R.renderer); this.hour = g.settings.hour;
    // (as sharp as the screen is, whatever the level draws: nothing moves, so there is the time)
    this.ratio = R.renderer.getPixelRatio(); const want = Math.min(2, Math.max(this.ratio, window.devicePixelRatio || 1)); if (want > this.ratio) { R.renderer.setPixelRatio(want); R.resize(); }
    g.model.setSeatView(false); g.model.detail(0); R.frozen = true; g.audio.setMuted('photo', true);
    this.cam.start(R.camera, at, g.cam.orbit || (g.replay.on && g.replay.view === 'tv') ? null : new THREE.Vector3(0, 0, 1).applyQuaternion(g.model.root.quaternion)); this.mark = null; this.auto = true; this.cam.fov = clamp(this.cam.fov, LONG, WIDE);
    document.body.classList.add('photo'); this.el.classList.remove('hidden', 'bare'); this.apply(); this.moved(); return true;
  }

  leave() {
    if (!this.on) return; const g = this.g, R = g.renderer; this.on = false; this.taking = false; this.room.dispose(); this.room = null; R.camera.clearViewOffset(); R.camera.userData.cut = true;
    if (R.renderer.getPixelRatio() !== this.ratio) { R.renderer.setPixelRatio(this.ratio); R.resize(); }
    if (this.set.hour !== undefined && this.set.hour !== this.hour) R.setTime(this.hour); this.set.hour = undefined;
    R.frozen = false; g.audio.setMuted('photo', false); g.cam.pos.set(1e9, 0, 0); document.body.classList.remove('photo'); this.el.classList.add('hidden'); g.pageShut(); R.renderer.domElement.focus();
  }

  reset() { Object.assign(this.set, { look: 'natural', shape: 'full', blur: 0.25, light: 0, contrast: 0, colour: 0, hour: this.hour }); this.g.renderer.setTime(this.hour); this.cam.roll = 0; this.cam.fov = 50; this.mark = null; this.auto = true; this.cam.lookAt(this.at); this.apply(); this.moved(); }

  change(id, v) {
    const S = this.set, C = this.cam;
    if (id === 'zoom') C.fov = fovOf(v); else if (id === 'tilt') C.roll = v * Math.PI / 180; else if (id === 'focus') { this.mark = null; this.auto = false; this.dist = distOf(v); } else S[id] = v;
    if (id === 'hour') { this.g.renderer.setTime(v); this.lit = 0.45; }
    // (the look is only the print's: what has been added up stays)
    if (id === 'look' || id === 'light' || id === 'contrast' || id === 'colour' || id === 'shape') this.stale = true; else this.moved();
    this.apply();
  }

  /** Everything on the panel as it is. */
  apply() {
    const S = this.set, C = this.cam; this.room?.look(S.look, S);
    for (const b of this.el.querySelectorAll('[data-look]')) b.classList.toggle('sel', b.dataset.look === S.look); for (const b of this.el.querySelectorAll('[data-shape]')) b.classList.toggle('sel', b.dataset.shape === S.shape);
    this.el.querySelector('[data-do=lamps]').classList.toggle('sel', !!this.g.lightsOn);
    const hour = S.hour ?? this.hour, d = this.distance(), signed = (x) => (Math.abs(x) < 0.005 ? '0' : `${x > 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}`);
    const show = { zoom: [zoomOf(C.fov), `${Math.round(12 / Math.tan(C.fov * Math.PI / 360))} mm`], blur: [S.blur, S.blur ? `${Math.round(S.blur * 100)}%` : 'Off'], focus: [stepOf(d), this.auto ? 'Your car' : `${d < 10 ? d.toFixed(1) : Math.round(d)} m`],
      tilt: [C.roll * 180 / Math.PI, `${Math.round(C.roll * 180 / Math.PI)}°`], hour: [hour, `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`],
      light: [S.light, signed(S.light)], contrast: [S.contrast, signed(S.contrast * 2)], colour: [S.colour, signed(S.colour)] };
    for (const [id, [v, text]] of Object.entries(show)) { const [i, b] = this.inputs[id]; if (document.activeElement !== i) i.value = v; if (b.textContent !== text) b.textContent = text; }
    const [x, y, w, h] = crop(innerWidth, this.g.renderer.renderer.domElement.clientHeight || innerHeight, S.shape), c = this.el.querySelector('.ph-crop').style; c.left = `${x}px`; c.top = `${y}px`; c.width = `${w}px`; c.height = `${h}px`;
  }

  /** How far off the picture is sharp: at the place clicked, else at the car while it is ahead of the camera, else as set. */
  distance() {
    if (this.mark) return Math.max(NEAREST, this.cam.depth(this.mark)); if (!this.auto) return this.dist;
    const d = this.cam.depth(this.at); return d > 1 ? d : 8;
  }

  /** Sharp where the picture was clicked: on a truck there, else the ground or a trunk. */
  focusAt(e) {
    const g = this.g, cv = g.renderer.renderer.domElement, r = cv.getBoundingClientRect(), cam = g.renderer.camera, ray = (this.ray ||= new THREE.Raycaster());
    this.cam.place(cam, r.width, r.height); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const o = ray.ray.origin, dir = ray.ray.direction; let best = this.cam.ground(dir), least = best ? best.distanceTo(o) : 1e9;
    const near = (p) => { const d = p.distanceTo(o); if (d < least) { least = d; best = p.clone(); } };
    for (const m of [g.model, ...[...g.remotes.values()].filter((q) => q.state).map((q) => q.model)]) { const S = new THREE.Sphere(m.root.position, 3.2); if (ray.ray.intersectsSphere(S)) { const hit = ray.intersectObject(m.root, true).find((h) => h.object.visible && h.object.isMesh); if (hit) near(hit.point); } }
    for (const t of g.world.treesNear?.(this.cam.pos.x, this.cam.pos.z, 60, []) || []) { const a = (t.x - o.x) * dir.x + (t.z - o.z) * dir.z, k = Math.hypot(dir.x, dir.z) || 1, off = Math.abs((t.x - o.x) * dir.z - (t.z - o.z) * dir.x) / k; if (a > 0 && off < t.r + 0.05) { const p = o.clone().addScaledVector(dir, a / (k * k)); if (p.y > t.y - 0.5 && p.y < t.y + 14) near(p); } }
    if (!best) { this.mark = null; this.auto = false; this.dist = FARTHEST; } else { this.mark = best; this.auto = false; }
    const f = this.el.querySelector('.ph-focus'); f.style.left = `${e.clientX - r.left}px`; f.style.top = `${e.clientY - r.top}px`; f.classList.remove('hidden'); f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; clearTimeout(this.fT); this.fT = setTimeout(() => f.classList.add('hidden'), 900);
    this.moved(); this.apply();
  }

  moved() { this.still = 0; this.room?.clear(); this.stale = true; }

  /** A frame of it: the keys, the camera, and the next of the pictures its own is made of. */
  frame(dt, ctrl) {
    const g = this.g, I = g.input, R = g.renderer, cv = R.renderer.domElement, pad = I.device === 'gamepad';
    g.aside(dt, false);
    if (I.consume('pause') || I.consume('photo') || I.consume('recover')) { this.leave(); return; }
    if (I.consume('chat') || I.consume('hook')) this.take();
    if (I.consume('camera') || (!pad && I.consume('lights'))) this.el.classList.toggle('bare');
    if (pad) { if (I.consume('range')) this.change('zoom', clamp(zoomOf(this.cam.fov) + 0.05, 0, 1)); if (I.consume('locks')) this.change('zoom', clamp(zoomOf(this.cam.fov) - 0.05, 0, 1)); if (I.consume('lights')) this.nextLook(1); if (I.consume('4wd')) this.nextLook(-1); }
    const busy = this.taking && this.room.n > 0;                              // (hold still: it is being taken)
    const move = busy ? { x: 0, y: 0, z: 0 } : { x: ctrl.steer, y: ctrl.winch, z: ctrl.throttle - ctrl.brake }, look = busy ? { x: 0, y: 0 } : { x: ctrl.lookX * (pad ? dt * 1.8 : 1), y: ctrl.lookY * (pad ? dt * 1.8 : 1) };
    if (this.cam.update(dt, move, look, I.any('ShiftLeft', 'ShiftRight'))) { this.moved(); if (!this.auto || this.set.blur) this.apply(); }
    this.still += dt; if (R.sized !== this.sized) { this.sized = R.sized; this.moved(); this.apply(); }
    // (a new hour: the sky's light comes round a few times a second, and the hills' shade after it)
    const settling = this.lit > 0; if (settling) { this.lit -= dt; this.room.clear(); }
    const total = shots(this.set.blur), room = this.room;
    if (room.n < total || settling) {
      const W = cv.width, H = cv.height, focus = this.distance(), r = opening(this.set.blur, focus), k = room.n, first = k === 0 && this.still < 0.12 && !this.taking;
      // (while it is flown, one picture as it is: the middle of the lens, so what is sharp doesn't shake)
      const [dx, dy] = first || !r ? [0, 0] : lensPoint(k, total, r), a = k * 0.7548776662 % 1 - 0.5, b = k * 0.5698402910 % 1 - 0.5;
      this.cam.place(R.camera, W, H, dx, dy, focus, first ? 0 : a, first ? 0 : b);
      if (k === 0) { g.lampsOn(); g.drawLand(0, 12); g.effects.update(0, g.world, R.camera); }
      R.camera.userData.cut = true; R.updateSun(this.at); if (!g.noRender) { g.reflect(); R.render(); room.expose(); room.show(); if (first) room.clear(); this.stale = false; }
    } else if (this.stale) { this.stale = false; if (!g.noRender) room.show(); }
    const dev = this.el.querySelector('.ph-dev i'), share = Math.min(1, room.n / total); if (dev.dataset.at !== share.toFixed(2)) { dev.dataset.at = share.toFixed(2); dev.style.width = `${share * 100}%`; }
    if (this.taking && room.n >= total && !settling) { this.taking = false; if (!g.noRender) room.show(); this.save(); }
  }

  nextLook(by) { const K = Object.keys(LOOKS); this.change('look', K[(K.indexOf(this.set.look) + by + K.length) % K.length]); }

  take() { if (this.taking) return; this.taking = true; this.el.classList.add('taking'); this.say('Taking it: hold still', 0); }

  /** The picture on the canvas into a file (at once: it is only there until the frame is over). */
  save() {
    const cv = this.g.renderer.renderer.domElement, [x, y, w, h] = crop(cv.width, cv.height, this.set.shape), out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h);
    this.el.classList.remove('taking'); const f = this.el.querySelector('.ph-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    const g = this.g, p = g.vehicle.pos, place = g.world.regionDefAt?.(p.x, p.z)?.map.name || g.world.map.name, name = photoName(g.spec.name, place);
    this.last = new Promise((done) => out.toBlob(async (blob) => {
      try { done(await keepFile(blob, name)); } catch (e) { console.warn('photo', e); done(null); }
    }, 'image/jpeg', 0.95)).then((where) => { this.say(where ? `Saved: ${where}` : 'The picture could not be saved', 5); this.taken = (this.taken || 0) + 1; if (where) g.feats?.did('photo'); return where && { where, name, w, h }; });
    return this.last;
  }

  say(text, secs) { const s = this.el.querySelector('.ph-said'); s.textContent = text; s.classList.remove('hidden'); clearTimeout(this.sT); if (secs) this.sT = setTimeout(() => s.classList.add('hidden'), secs * 1000); }
}

/** A picture or a video kept: by the Windows app in Pictures (or Videos) > TRAILBREAK, else as a download. Says where it went. */
export async function keepFile(blob, name) {
  const app = window.trailbreakDesktop; if (app?.saveMedia) { const where = await app.saveMedia(name, new Uint8Array(await blob.arrayBuffer())); if (where) return where; }
  const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return `${name}, in your downloads`;
}
