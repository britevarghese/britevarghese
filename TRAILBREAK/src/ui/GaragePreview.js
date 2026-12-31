// The garage's 3D view: one truck on a concrete floor under workshop lights (or, choosing a car, in a showroom:
// ShowroomStage), in its own small renderer. Drag to turn it around (or it turns slowly on its own), wheel or pinch
// to come closer. Renders only when something changed.
import { ROUND } from '../render/Round.js';
import { pictureLevel } from '../render/Pictures.js';
import { built, drawKinds, settled } from '../render/Warm.js';
import { texturesOf, warmTextures, freeTextures } from '../render/Textures.js';
import { idle } from '../core/Idle.js';
import * as THREE from 'three';
import { TruckModel } from '../render/TruckModel.js';
import { buildShowroom } from './ShowroomStage.js';

/** A soft studio environment for reflections: a grey room with a few bright panels, prefiltered. */
function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: 0x5b5d5a, side: THREE.BackSide }));
  room.position.y = 4;
  scene.add(room);
  const panel = (w, h, x, y, z, ry, rx, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.96) }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    scene.add(m);
  };
  panel(8, 2, 0, 8.9, 0, 0, Math.PI / 2, 6);
  panel(4, 3, -9.9, 4, 2, Math.PI / 2, 0, 3);
  panel(4, 3, 9.9, 4, -3, -Math.PI / 2, 0, 2.2);
  panel(10, 1.2, 0, 2, -9.9, 0, 0, 1.6);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(scene, 0.04).texture;
  pm.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

/** How finely the trucks on the pages are drawn, with the graphics level: pixels a side for one of the screen's, and the shadow's map. */
const SHARP = { low: [1, 1024], medium: [1.25, 2048] };
let level = 'high';
export const previewLevel = (q) => { level = q; ROUND.set(q); pictureLevel(q); };

export class GaragePreview {
  /** opts.showroom: the dealer's showroom instead of the workshop floor. */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !!opts.bare, preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setPixelRatio(this.sharp());
    // (a truck stands still here, and so does its light: its shadow is drawn when the truck is another, not for every
    // picture as the view turns)
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    const s = this.scene = new THREE.Scene();
    // (opts.bare: nothing but the truck and its shadow, to stand in front of a photograph: the lobby's)
    s.background = opts.bare ? null : new THREE.Color(0x161a1f);
    // (the workshop's light; the showroom makes its own: ShowroomStage. Made for it as well and thrown away, it was a
    // twentieth of a second more as the dealer opened)
    if (!opts.showroom) { s.environment = studioEnvironment(r); s.environmentIntensity = 0.35; }
    if (!opts.bare) s.fog = new THREE.Fog(0x161a1f, 13, 28);
    s.add(new THREE.HemisphereLight(0xdfe6ee, 0x3a3226, 0.9));
    const sun = this.sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
    sun.position.set(5, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(SHARP[level]?.[1] || 2048);
    Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 30 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;                   // (no speckles of its own shadow on the paint)
    s.add(sun);
    const rim = new THREE.DirectionalLight(0xbfd4ff, 0.9);
    rim.position.set(-6, 4, -7);
    s.add(rim);
    if (opts.showroom) this.stage = buildShowroom(s, r);
    else if (opts.bare) {
      r.setClearColor(0x000000, 0);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5 })); floor.receiveShadow = true; s.add(floor);
      // (the dark right under it, between the wheels, where no sun or sky gets to)
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,.72)'); q.addColorStop(0.55, 'rgba(0,0,0,.42)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
      const under = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 6.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); under.position.y = 0.004; s.add(under);
    } else {
      // floor: stained concrete with painted bay lines
      const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.92, metalness: 0 }));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      s.add(floor);
      for (const x of [-1.6, 1.6]) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 7), new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.8 }));
        l.rotation.x = -Math.PI / 2; l.position.set(x, 0.002, 0);
        s.add(l);
      }
    }
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
    this.yaw = 0.75; this.pitch = 0.16; this.dist = 8.5; this.spin = true;
    this.model = null;
    this.dirty = true;
    // drag to turn, wheel (or two fingers pinching) to zoom
    let drag = null;
    const touches = new Map();
    let pinch = 0;
    const zoom = (k) => { this.fitR = 0; this.dist = Math.max(3.2, Math.min(14, this.dist * k)); this.dirty = true; };
    canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; this.spin = false; canvas.setPointerCapture?.(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
    canvas.addEventListener('pointermove', (e) => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoom(pinch / d);
        pinch = d;
        return;
      }
      if (!drag) return;
      this.yaw -= (e.clientX - drag[0]) * 0.008;
      this.pitch = Math.max(-0.02, Math.min(0.9, this.pitch + (e.clientY - drag[1]) * 0.005));
      drag = [e.clientX, e.clientY];
      this.dirty = true;
    });
    const up = (e) => { drag = null; touches.delete(e.pointerId); pinch = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { zoom(e.deltaY > 0 ? 1.08 : 0.93); e.preventDefault(); }, { passive: false });
  }

  /** Show a truck (physics spec with a build) in a paint colour (plate: with its number plate, where its world has its own; look: what it wears over it, game/Stickers.js). */
  show(spec, paint, plate = null, look = '') {
    let m;
    try { m = new TruckModel(spec, paint, { driver: this.showDriver || false, plate }); m.setLook(look, this.sheet(), () => { this.dirty = true; }); } catch (e) { console.error('garage model:', e); return; }   // (keep the last one)
    // (another car: the last one's pictures come off this view's card once the new one's are on it)
    if (this.model) { this.stale = new Set([...(this.stale || []), ...texturesOf(this.renderer, this.model.root)]); this.scene.remove(this.model.root); this.model.dispose(); }
    this.model = m; this.resting = false;
    this.scene.add(m.root);
    m.root.position.set(0, spec.cgHeight, spec.cgZ || 0);
    m.updateWheels(spec.axles.flatMap((a, i) => [[a.sag, 0.3, i === 0 ? 0.28 : 0], [a.sag, 0.3, i === 0 ? 0.28 : 0]]));
    m.setLights(true);
    this.stage?.reflect(m);
    this.focusY = 0.25 + spec.cgHeight * 0.6;
    this.dist = Math.max(this.dist, 2.2 * (spec.hull[0].h[2] + 0.2) + 1.5);
    this.dirty = true;
    this.warm();
  }

  /** How long a sheet of stickers is here (pixels). */
  sheet() { return this.canvas.clientWidth * this.renderer.getPixelRatio() > 900 ? 2048 : 1024; }
  /** Something else worn over the paint of what is shown. */
  wear(look) { if (!this.model) return; const had = !!this.model.look; this.model.setLook(look, this.sheet(), () => { this.dirty = true; }); this.dirty = true; if (!had && look) this.warm(); }

  /** Another driver (game/Drivers.js, their model loaded) at the wheel of what is shown. */
  seat(driver) {
    this.showDriver = driver;
    this.model.setDriver(driver);
    this.dirty = true;
    this.warm();
  }

  /**
   * The shaders of what is shown, compiled before it is drawn: handed to the graphics card together, which compiles
   * them on its own threads where the browser lets it (KHR_parallel_shader_compile), the page going on meanwhile; the
   * view is drawn once they are ready (until then it shows what it last drew). Drawn at once, the first picture compiled
   * every one of them one after another, the page held up for it: the garage's first opening stood the game still for
   * 2.7 s (in software), the dealer's for a fifth of a second. A model like the last (other parts, another paint)
   * has every shader already: drawn the next frame.
   */
  warm() {
    // (the drawing buffer at its size first: resized at the first picture, it waited there for every shader handed over)
    this.resize();
    const id = this.warmId = (this.warmId || 0) + 1;
    this.warming = true;
    // (nothing drawn here yet: said, instead of an empty floor for as long as a slow card takes over the shaders)
    if (!this.drawn && !this.waitEl && this.canvas.parentElement) { const w = this.waitEl = document.createElement('div'); w.className = 'tv-wait'; w.textContent = 'Getting the truck ready…'; this.canvas.parentElement.appendChild(w); }
    const done = async () => {
      if (id !== this.warmId || !this.model) return;
      // (its pictures a few at a time, not all of them by the first drawing: 50 MB and more, the page standing still)
      try {
        const now = texturesOf(this.renderer, this.model.root); await warmTextures(this.renderer, now, () => idle(6));
        if (id !== this.warmId || !this.model) return;
        if (this.stale) { for (const t of now) this.stale.delete(t); freeTextures(this.renderer, this.stale); this.stale = null; }
      } catch (e) { console.warn('garage pictures', e); }
      this.warming = false; this.dirty = this.renderer.shadowMap.needsUpdate = true;
    };
    /** Settles once the shaders of what is shown are ready. */
    this.ready = Promise.resolve();
    try {
      const R = this.renderer, had = new Set(R.info.programs); R.compile(this.scene, this.camera);
      this.ready = built(R, R.info.programs.filter((p) => !had.has(p)), { most: 120000 }).then(done, done);
    } catch { done(); }
  }

  /**
   * One picture now, on the loading screen (Garage.prewarm), once its shaders are ready (drawn before that, the whole game
   * and its graphics process stood still until they were, for so long on a slow machine that the card was taken away): some graphics drivers (a software renderer's, all of it) do the rest of a shader's work at its first draw, and the
   * shadows' own shaders are made only then.
   */
  async prime() {
    if (!this.model) return;
    // (a few things at a time, each lot waited for, and the whole picture last: in one go it was ten seconds' work for a
    // slow card: render/Warm.js drawKinds)
    const gl = this.renderer.getContext();
    this.warming = true;                                 // (nothing else draws it meanwhile)
    this.aim();
    try { await drawKinds(this.scene, this.camera.layers.mask, () => { this.renderer.shadowMap.needsUpdate = true; this.renderer.render(this.scene, this.camera); }, () => settled(gl)); } finally { this.warming = false; }
    this.dirty = this.renderer.shadowMap.needsUpdate = true;
    this.frame(0);
    await settled(gl);
  }

  /** Out of sight for a while: its car's pictures off the card (the same car is on it for the game already). They go up again as it is drawn. */
  rest() {
    if (!this.model || this.warming || this.resting) return;
    this.resting = true; freeTextures(this.renderer, texturesOf(this.renderer, this.model.root));
  }
  /** In sight again (its pictures first, then it is drawn). */
  wake() { if (!this.resting) { this.dirty = true; return; } this.resting = false; this.warm(); }

  /** Frame the whole truck, whatever the shape of the view: its bounding sphere in the narrower field of view. */
  fit() {
    const box = new THREE.Box3().setFromObject(this.model.root);
    this.fitR = box.getSize(new THREE.Vector3()).length() / 2;
    this.focusY = box.getCenter(new THREE.Vector3()).y;
    this.dirty = true;
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.dirty = true;
    }
  }

  /** Call every animation frame while the garage is open. */
  frame(dt) {
    this.resize();
    if (this.spin) { this.yaw += dt * 0.25; this.dirty = true; }
    if (!this.dirty || !this.model || this.warming) return;
    this.dirty = false;
    if (this.renderer.getPixelRatio() !== this.sharp()) this.renderer.setPixelRatio(this.sharp());
    this.aim();
    this.renderer.render(this.scene, this.camera);
    this.drawn = true; this.waitEl?.remove(); this.waitEl = null;
  }

  sharp() { return Math.min(SHARP[level]?.[0] || 2, window.devicePixelRatio || 1); }

  /** The camera where the view has been turned to. */
  aim() {
    if (this.fitR) {
      const v = THREE.MathUtils.degToRad(this.camera.fov), h = 2 * Math.atan(Math.tan(v / 2) * this.camera.aspect);
      this.dist = this.fitR / Math.sin(Math.min(v, h) / 2) * 0.7;
    }
    const c = this.camera, y = this.focusY || 0.8;
    c.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, y + Math.sin(this.pitch) * this.dist, Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist);
    c.lookAt(0, y, 0);
  }

  dispose() {
    this.waitEl?.remove();
    if (this.model) { this.scene.remove(this.model.root); this.model.dispose(); this.model = null; }
    this.stage?.reflect(null);
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
