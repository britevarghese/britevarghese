// VehicleRenderer: instantiates a GLB vehicle, rigs four wheels (spin + steer + suspension travel),
// drives head/tail/brake lights, nitro flames, police light bars, customization and damage.
import { seatWheel } from './WheelSeat.js';
import * as THREE from 'three';
import { AssetManager, modelUrl } from '../assets/AssetManager.js';
import { beamRows, beamShare, lightRoad } from '../renderer/GroundBeam.js';
import { radialGlow, roadBeam, carPaintTexture, headlightTextures, taillightTextures, tireTread, dippedBeam } from '../renderer/Textures.js';
import { clamp, lerp } from '../core/util.js';
import { WHEEL_IDS, setWheels } from './Axles.js';
import { CARS, TRAFFIC_MODELS, TRAFFIC_VEHICLES, NO_STEERING_WHEEL, RIGHT_HAND } from './VehicleCatalog.js';
import { Rider, SkinnedRider } from './Rider.js';
import { FPDriver } from './Driver.js';
import { hasCabin, cabinSteps, clearInside, cabinWheel, paintedWindows } from './Cabin.js';
import { FITS } from './CabinFits.js';
import { SEATS } from './Seats.js';
import { fitSteeringWheel, detachSteeringWheel, STEER_TURN } from './SteeringWheel.js';
import { fitLamps, lampGlass } from './Lamps.js';
import { fitParts } from './Fittings.js';
import { prepareCar, dressCarMaterial, cloneCarMaterial, carEnv } from './CarMaterials.js';
import { newGrime, addGrime, placeOnCar, soil } from './Grime.js';
import { plateMesh, plateFor, plateLamp } from './Plates.js';

const glowRed = () => radialGlow('rgba(255,60,50,1)', 'rgba(255,20,20,0.3)');
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _pv = new THREE.Vector3(), _pp = new THREE.Vector3(), _ax = new THREE.Vector3(1, 0, 0), _az = new THREE.Vector3(0, 0, 1);
const _eu = new THREE.Euler();
const BEAM_ROWS = 8;   // (of the headlights' light on the road, 34 m of it from the lamps on: see GroundBeam)
// an autorickshaw's handlebar in body space, from its box (the Bajaj model has none; its dash shelf is ~0.95 m up,
// 0.35-0.65 m in from the front): the column raked back through the dash, the bar ~10 cm over the shelf, swept back
// to rubber grips ~0.6 m apart. pivot / axis: the column (up, towards the driver), about which the bar turns as the
// front wheel; grip / out: the left grip's middle and the bar's direction there, out to its end (mirrored for the right)
// (road: how high the road is in there. It was taken from the underside of the bodywork, which is 21 cm over it, and the bar
// stood level with the driver's chin, held at with straight arms)
function autoBars(box, road) {
  const pivot = new THREE.Vector3(0, road + 1.02, box.max.z - 0.63), axis = new THREE.Vector3(0, 0.9, -0.42).normalize();
  const c = pivot.clone().addScaledVector(axis, 0.03);                       // the bar's clamp
  const bend = new THREE.Vector3(0.18, 0, 0), end = new THREE.Vector3(0.36, -0.03, -0.085);
  const out = end.clone().sub(bend).normalize();
  return { bars: true, pivot, axis, c, bend, end, out, grip: c.clone().add(end).addScaledVector(out, -0.06) };
}
// ... drawn: chrome bar, black rubber grips, the column; `spin` turns about userData.axis
let _barGeo = null;
function handlebar(H) {
  if (!_barGeo) {
    _barGeo = {
      chrome: new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.28, metalness: 0.85 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.9 }),
    };
  }
  const holder = new THREE.Group(); holder.name = 'handlebar'; holder.position.copy(H.pivot);
  const spin = new THREE.Group(); holder.add(spin);
  const rel = (v) => v.clone().sub(H.pivot);
  const pts = [-1, 1].flatMap((sd) => [H.end, H.bend].map((p) => H.c.clone().add(p.clone().setX(sd * p.x))));
  const path = new THREE.CatmullRomCurve3([pts[0], pts[1], pts[3], pts[2]].map(rel), false, 'catmullrom', 0.1);
  spin.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.011, 8, false), _barGeo.chrome));
  for (const sd of [-1, 1]) {
    const o = H.out.clone().setX(sd * H.out.x), g = H.grip.clone().setX(sd * H.grip.x);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), _barGeo.rubber);
    m.position.copy(rel(g)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), o);
    spin.add(m);
  }
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.3, 10), _barGeo.chrome);
  col.position.copy(H.axis).multiplyScalar(-0.12); col.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), H.axis);
  spin.add(col);
  spin.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  holder.userData = { spin, axis: H.axis };
  return holder;
}
// a bus's, a lorry's, a mini-truck's driver's eye height over the ground on its high seat
const SEAT_EYE = { ksrtc: 2.4, pvtbus: 2.4, pvtbus2: 2.4, bus: 2.4, lorry: 2.55, truck: 2.55, minitruck: 1.36 };
// a cab right at the front (a bus's, a lorry's): how far behind the windscreen the driver's eyes are
const FRONT_CAB = { ksrtc: 1.05, pvtbus: 1.05, pvtbus2: 1.05, bus: 1.05, lorry: 0.9, truck: 0.9 };
const glowWhite = () => radialGlow('rgba(255,250,235,1)', 'rgba(220,230,255,0.35)');

export class ModelLibrary {
  // lite: plain paint, no lacquer (set before anything loads: the low presets, a phone)
  constructor(assets) { this.assets = assets; this.cars = {}; this.wheels = null; this.manifest = null; this.modelOf = {}; this.lite = false; }
  // Which model backs a car: its imported real model (tools/import-cars.mjs), else — for a real car not
  // imported yet — its stand-in original model scaled to the real dimensions, else the car's own GLB.
  resolve(id) {
    // traffic types (sedan, suv, ...) use their realistic import when there is one
    const tm = TRAFFIC_MODELS[id] && this.manifest?.cars?.[TRAFFIC_MODELS[id].id];
    if (tm?.imported) return { key: TRAFFIC_MODELS[id].id, file: tm.file, imported: true };
    const m = this.manifest?.cars?.[id];
    if (m?.imported) return { key: id, file: m.file, imported: true };
    const c = CARS[id];
    if (c?.standIn) return { key: c.standIn, file: `${c.standIn}.glb`, standIn: c.standIn };
    return { key: id, file: `${id}.glb` };
  }
  async load(ids, priority) {
    if (!this.manifest) { this.manifest = await this.assets.loadJSON('/assets/models/manifest.json', 1); setWheels(this.manifest, (id) => { const r = this.resolve(id); return r.imported ? r.key : ''; }); }
    const jobs = [];
    if (!this.wheels) jobs.push(this.assets.loadGLTF(modelUrl(this.manifest, 'wheels.glb'), priority).then((g) => { this.wheels = g.scene; }));
    // bikes need the rigged rider (tools/import-rider.mjs); without it they get the built-in figure
    if (!this.rider && !this._riderJob && this.manifest?.rider && ids.some((id) => CARS[id]?.bike || TRAFFIC_VEHICLES[id]?.bike)) {
      this._riderJob = this.assets.loadGLTF(modelUrl(this.manifest, this.manifest.rider.file), priority).then((g) => { this.rider = g.scene; }).catch(() => {});
    }
    if (this._riderJob && !this.rider) jobs.push(this._riderJob);
    for (const id of ids) if (CARS[id] && !CARS[id].bike) { this.loadRider(); break; } // first-person driver
    for (const id of ids) {
      if (this.cars[id]) continue;
      const r = this.resolve(id);
      this.modelOf[id] = r;
      jobs.push(this.assets.loadGLTF(modelUrl(this.manifest, r.file), priority).then((g) => { if (r.imported) { prepareCar(r.key, g.scene, this.lite); fitLamps(id, g.scene); fitParts(id, g.scene); } this.cars[id] = g.scene; }).catch(() => {}));
    }
    await Promise.all(jobs);
  }
  // the rigged character (first-person driver in cars) and the realistic arms that hold the wheel; load in the background
  loadRider() {
    if (!this.hands && !this._handsJob && this.manifest?.fpHands) this._handsJob = this.assets.loadGLTF(modelUrl(this.manifest, this.manifest.fpHands.file), 3).then((g) => { this.hands = g.scene; }).catch(() => {});
    if (this.rider || this._riderJob || !this.manifest?.rider) return this._riderJob;
    return (this._riderJob = this.assets.loadGLTF(modelUrl(this.manifest, this.manifest.rider.file), 3).then((g) => { this.rider = g.scene; }).catch(() => {}));
  }
  has(id) { return !!this.cars[id]; }
  isImported(id) { return !!this.manifest?.cars?.[id]?.imported; }
}

// the lettering on the doors, made once each: 'KERALA POLICE' in blue on a white plate (over the jeep's own stripes it
// couldn't be read), 'AMBULANCE' in red
const _words = {};
function wordTexture(word, color, plate = null) {
  if (_words[word] || typeof document === 'undefined') return _words[word];
  const c = document.createElement('canvas'); c.width = 512; c.height = 80;
  const g = c.getContext('2d'); if (plate) { g.fillStyle = plate; g.fillRect(0, 0, 512, 80); }
  g.fillStyle = color; g.font = 'bold 56px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(word, 256, 42);
  const t = _words[word] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// (a garage car's own number, from its name)
const plateSeed = (id) => { let h = 7; for (const ch of String(id)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; return h; };

// the models that carry an added light bar: the roof's height under its feet, and how far out the doors are at the
// height of the lettering, in metres (measured with rays; done as each one was made, it took 40 ms, a stutter whenever
// an ambulance set out)
const LIGHTBAR_FITS = { traffic_truck: { roof: 2.62, z: 2.45, bare: true }, kl_bolero: { roof: 1.68, door: 0.783 }, kl_ertiga: { roof: 1.62, door: 0.826 } };

const _dv = new THREE.Vector3(), _dw = new THREE.Vector3(), _du = new THREE.Vector3(), _dq = new THREE.Quaternion(); const _bodyQ = new THREE.Quaternion(), _axleQ = new THREE.Quaternion(), _steerQ = new THREE.Quaternion(), _seatE = new THREE.Euler(), _upY = new THREE.Vector3(0, 1, 0);
const UNDER = new Map();
export class VehicleRenderer {
  // opts: {lod: 'full'|'auto', headlights: 0..2 spotlights, police: bool, shadow: bool}
  constructor(lib, carId, opts = {}) {
    this.lib = lib; this.carId = carId; this.opts = opts;
    this.group = new THREE.Group();
    this.group.name = 'vehicle_' + carId;
    this.body = new THREE.Group(); // sprung mass (pitch/roll/heave)
    this.group.add(this.body);
    const src = lib.cars[carId];
    if (!src) throw new Error(`ASSET LOAD ERROR: ${carId}.glb`);
    const res = lib.modelOf[carId] || lib.resolve(carId);
    this.modelId = res.key; this.imported = !!res.imported; this.standIn = res.standIn || null;
    this.bike = !!(CARS[carId]?.bike || TRAFFIC_VEHICLES[carId]?.bike);   // (a scooter taken off the street too)
    const lod0 = AssetManager.clone(src.getObjectByName('lod0'));
    const lod1 = src.getObjectByName('lod1') ? AssetManager.clone(src.getObjectByName('lod1')) : null;
    this.lod0 = lod0; this.lod1 = lod1;
    // stand-in: stretch the original model to the real car's length/width/height
    this.scaleV = new THREE.Vector3(1, 1, 1);
    const spec = CARS[carId]?.spec;
    if (this.standIn && spec) {
      // measure the body only: wing / scoop variants must not skew the scale
      const size = new THREE.Box3().setFromObject(lod0.getObjectByName('body') || lod0).getSize(new THREE.Vector3());
      this.scaleV.set(spec.wid / size.x, spec.hgt / size.y, spec.len / size.z);
      lod0.scale.copy(this.scaleV); lod1?.scale.copy(this.scaleV);
    }
    // per-vehicle materials (so paint/lights can differ)
    this.mats = {};
    const cloneMat = (m) => {
      if (!this.mats[m.name]) this.mats[m.name] = res.imported ? cloneCarMaterial(m) : carEnv.use(m.clone());
      return this.mats[m.name];
    };
    for (const root of [lod0, lod1]) {
      if (!root) continue;
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
        /* (a badge, a bolt, a pane: no shadow of their own) */ if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.castShadow = !!opts.shadow && o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.22 && !/glass|lens/.test([].concat(o.material)[0]?.userData.kind || ''); o.receiveShadow = false;
      });
    }
    this._tuneMaterials();
    this.body.add(lod0);
    if (lod1) { lod1.visible = false; this.body.add(lod1); }
    placeOnCar(this.body);   // (where each corner of it is on the car: what the dirt on it goes by)
    this.markers = {};
    // marker positions in body space (stand-ins are scaled, so store scaled copies)
    lod0.traverse((o) => { if (!o.isMesh && o.name && !this.markers[o.name]) this.markers[o.name] = this.standIn ? { name: o.name, position: o.position.clone().multiply(this.scaleV) } : o; });
    this._lod0 = lod0;
    { const m = plateMesh(this.modelId, opts.plate ?? plateFor(carId, plateSeed(carId))); if (m) { if (this.standIn) m.scale.copy(this.scaleV); this.plates = m; this.body.add(m); } }
    // hinged front doors (imported cars): door_L / door_R pivot on their front edge
    this.doors = {};
    for (const [side, k] of [[1, 'L'], [-1, 'R']]) {
      const n = lod0.getObjectByName('door_' + k);
      if (n) this.doors[side] = { node: n, len: n.userData.len || 1.1, style: n.userData.style || 'conventional', hinge: n.position.clone().multiply(this.scaleV), a: 0, open: false };
    }
    if (this.imported) this._rigImportedWheels(); else this._rigWheels();
    if (this.bike) this._rider();
    this._lights();
    this._shadowBlob();
    if (opts.police) this._policeLights(opts.police === 'ambulance' || opts.police === 'fire');
    this._soilable();
    this.variants = {};
    lod0.traverse((o) => { const m = /^(spoiler|hood|bumper)_(\d)/.exec(o.name); if (m) (this.variants[m[1]] ||= []).push({ o, v: +m[2] }); });
    this.applyCustom({ spoiler: 0, hood: 0, bumper: 0 });
    this.brake = 0; this.night = 1; this.nitro = 0; this.lightsBroken = [false, false];
    this.damageApplied = 0;
    this.dentable = false;
  }

  // what's only a few dots of the picture from where one stands isn't drawn (a parked Subaru was a hundred and fifty draws: badges, bolts, dials)
  _small(eye, s) {
    if (this.group.userData.waits) return;   // (core/Newcomers.js has its layers just now)
    const L = this._bits ||= (() => { const A = [], v = new THREE.Vector3(); this.group.updateMatrixWorld(true); for (const root of [this.lod0, this.lod1, ...(this.wheels || []).map((w) => w.pivot)]) root?.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * v.setFromMatrixScale(o.matrixWorld).x; if (r < 0.3) A.push({ o, r: /^cabin(Needle|Hub|Dials|Radio)/.test(o.material?.name || '') ? r * 0.12 : r, mask: o.layers.mask, off: false }); });   /* (the needles and the radio's display: for whoever sits in it) */ return A.sort((a, b) => a.r - b.r); })();
    const d = Math.max(0, Math.hypot(eye.x - s.x, eye.y - s.y - 0.8, eye.z - s.z) - 2.5), least = d * (VehicleRenderer.dots || 0.0025); for (const b of L) { const off = b.r < least; if (off === b.off) continue; b.off = off; if (off) { b.mask = b.o.layers.mask; b.o.layers.mask = 0; } else b.o.layers.mask = b.mask; }
  }

  // dust and mud on it (Grime.js): one layer over everything it's made of, its own
  _soilable() {
    const G = this.grime = newGrime(), W = this.wheels, z = (f) => { const L = W.filter((w) => w.front === f); return L.length ? L.reduce((a, w) => a + w.pivot.position.z, 0) / L.length : f ? 1.3 : -1.3; }; if (W?.length) G.uAxle.value.set(z(true), z(false), W[0].restY ?? 0.32, this.bike ? 0.05 : Math.max(...W.map((w) => Math.abs(w.pivot.position.x))));
    for (const root of [this.body, ...W.map((w) => w.pivot)]) root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes.aCar) for (const m of [].concat(o.material)) addGrime(m, G); });
  }

  // is there some of this lamp material at the other end of the car? (The 911's clear covers are one material front and back, and its tail lamps shone white; the Senna's red strips are in its headlamps too: those have
  // their lit glass from Lamps.js alone)
  _otherEnd(mat, s) {
    const M = (this.lib.cars[this.carId].userData.lampEnds ||= new Map()), key = mat.name + '|' + s; if (M.has(key)) return M.get(key); let n = 0, all = 0; const p = new THREE.Vector3();
    this.lod0?.updateWorldMatrix(true, true); const W = this.lod0 ? new THREE.Matrix4().copy(this.lod0.matrixWorld).invert() : null; if (W) this.lod0.traverse((o) => { if (!o.isMesh || ![].concat(o.material).includes(mat)) return; const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 400)); for (let i = 0; i < P.count; i += st) { p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).applyMatrix4(W); all++; if (p.z * s < -0.6) n++; } });
    const bad = all > 0 && n / all > 0.06; M.set(key, bad); return bad;
  }

  _tuneImported() {
    const m = this.mats;
    // (each part's look is the model's own by now: see CarMaterials. Remembered here for 'factory' paint)
    if (m.paint) this.factory = { color: m.paint.color.clone(), map: m.paint.map, metalness: m.paint.metalness, roughness: m.paint.roughness, clearcoat: m.paint.clearcoat || 0, flake: m.paint.userData.flake || 0 };
    if (m.glass) this.factoryGlass = m.glass.opacity;
    // the lamps: what is bright in them (the reflector, the bulbs, an LED strip's picture) lights up, their black
    // housings don't
    const lum = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    for (const [k, all] of [['headlight', this.headMats], ['taillight', this.tailMats]]) {
      const list = Object.values(m).filter((q) => q.userData.kind === k && !this._otherEnd(q, k === 'headlight' ? 1 : -1)), lit = list.filter((q) => q.map || q.emissiveMap || lum(q.color) > 0.2 || (q.emissive && q.emissive.getHex()));
      for (const q of lit.length ? lit : k === 'taillight' ? list : []) {
        q.emissive.setHex(k === 'headlight' ? 0xfff2dc : 0xff1a0a);
        if (!q.emissiveMap && q.map) { q.emissiveMap = q.map; q.needsUpdate = true; }
        all.push(q);
      }
    }
    this.lampDay = 0.06;
    // any other glowing material in a source model (reverse lamps, side markers baked "on") stays dark:
    // the game drives the lights itself
    for (const mm of Object.values(m)) {
      if (!mm.emissive || this.headMats.includes(mm) || this.tailMats.includes(mm)) continue;
      if (mm.emissiveMap || mm.emissive.getHex() !== 0) { mm.emissive.setHex(0x000000); mm.emissiveMap = null; }
    }
  }

  _tuneMaterials() {
    this.headMats = []; this.tailMats = []; this.lampDay = 0.4;
    if (this.imported) { this._tuneImported(); return; }
    const m = this.mats;
    if (m.headlight) this.headMats.push(m.headlight);
    if (m.taillight) this.tailMats.push(m.taillight);
    if (m.paint) { m.paint.envMapIntensity = 1.25; m.paint.clearcoat = 1; m.paint.clearcoatRoughness = 0.04; }
    // (smoother glass than this and the sun's highlight blooms into a white blob on the screen)
    if (m.glass) { m.glass.envMapIntensity = 1.3; m.glass.roughness = 0.12; m.glass.metalness = 0.45; m.glass.depthWrite = false; }
    if (m.chrome) m.chrome.envMapIntensity = 1.5;
    if (m.headlight) {
      const t = headlightTextures();
      m.headlight.map = t.map; m.headlight.emissiveMap = t.emissiveMap; m.headlight.color.set(0xffffff);
      m.headlight.emissiveIntensity = 2.5; m.headlight.roughness = 0.08; m.headlight.metalness = 0.5; m.headlight.envMapIntensity = 1.6;
    }
    if (m.taillight) {
      const t = taillightTextures();
      m.taillight.map = t.map; m.taillight.emissiveMap = t.emissiveMap; m.taillight.color.set(0xffffff);
      m.taillight.emissiveIntensity = 1.2; m.taillight.roughness = 0.1; m.taillight.envMapIntensity = 1.4;
    }
    if (m.paint) { m.paint.userData.kind = 'paint'; dressCarMaterial(m.paint); }
    if (m.lightbar_red) m.lightbar_red.emissiveIntensity = 0.2;
    if (m.lightbar_blue) m.lightbar_blue.emissiveIntensity = 0.2;
  }

  _rigWheels() {
    const W = this.lib.wheels;
    this.wheels = [];
    const rubber = W.getObjectByName('tire').material.clone();
    rubber.normalMap = tireTread(); rubber.normalScale = new THREE.Vector2(0.6, 0.6);
    this.rimMat = W.getObjectByName('rim_0').material.clone();
    this.rimMat.envMapIntensity = 1.4;
    this.caliperMat = W.getObjectByName('caliper').material.clone();
    const discMat = W.getObjectByName('brake_disc').material;
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const mk = this.markers['wheel_' + id];
      if (!mk) continue;
      const man = { ...(this.lib.manifest?.cars?.[this.modelId]?.wheels?.find((w) => w.id === id) || { r: 0.34, w: 0.25 }) };
      if (this.standIn && CARS[this.carId]?.spec) { man.r = CARS[this.carId].spec.wr; man.w *= this.scaleV.x; }
      const side = mk.position.x >= 0 ? 1 : -1;
      const pivot = new THREE.Group(); // steering + suspension
      pivot.position.copy(mk.position);
      if (this.standIn) pivot.position.y = man.r; // sit the (resized) tyre on the ground
      const spin = new THREE.Group();
      const sx = (man.w / 0.25) * side, sr = man.r / 0.34;
      spin.scale.set(sx, sr, sr);
      const tire = new THREE.Mesh(W.getObjectByName('tire').geometry, rubber);
      const rim = new THREE.Mesh(W.getObjectByName('rim_0').geometry, this.rimMat);
      tire.castShadow = !!this.opts.shadow;
      spin.add(tire, rim);
      const fixed = new THREE.Group();
      fixed.scale.copy(spin.scale);
      if (this.opts.detailWheels !== false) {
        fixed.add(new THREE.Mesh(W.getObjectByName('brake_disc').geometry, discMat));
        fixed.add(new THREE.Mesh(W.getObjectByName('caliper').geometry, this.caliperMat));
      }
      pivot.add(spin, fixed);
      this.body.parent.add(pivot); // wheels live in the unsprung group (not pitched with body)
      this.wheels.push({ id, pivot, spin, rim, restY: pivot.position.y, front: id[0] === 'F', r: man.r });
    }
  }

  // imported models carry their own wheels: wheel_XX groups (hub-centred) with 'spin' and 'fixed'
  // (calipers) parts, in both LODs. Both LODs hang off one pivot; sync() toggles them.
  _rigImportedWheels() {
    this.wheels = [];
    this.rimMat = null;
    this.caliperMat = this.mats.caliper || null;
    const man = this.lib.manifest?.cars?.[this.carId];
    const move = (src, dst) => { if (src) for (const c of [...src.children]) dst.add(c); };
    for (const id of WHEEL_IDS) {
      const n0 = this.lod0.getObjectByName('wheel_' + id);
      if (!n0) continue;
      const n1 = this.lod1?.children.find((c) => c.name === 'wheel_' + id || c.name.startsWith(`wheel_${id}_`));
      const pivot = new THREE.Group();
      pivot.position.copy(n0.position);
      const spin = new THREE.Group(), fixed = new THREE.Group();
      const s0 = new THREE.Group(), s1 = new THREE.Group(), f0 = new THREE.Group(), f1 = new THREE.Group();
      // GLTFLoader de-duplicates node names (spin, spin_1, ...): match the wheel's own children by prefix
      const part = (n, kind) => n.children.find((c) => c.name === kind || c.name.startsWith(kind + '_'));
      move(part(n0, 'spin'), s0); move(part(n0, 'fixed'), f0);
      if (n1) { move(part(n1, 'spin'), s1); move(part(n1, 'fixed'), f1); n1.removeFromParent(); }
      s1.visible = f1.visible = false;
      spin.add(s0, s1); fixed.add(f0, f1);
      n0.removeFromParent();
      pivot.add(spin, fixed);
      for (const g of [s0, f0]) g.traverse((o) => { if (o.isMesh) o.castShadow = !!this.opts.shadow; });
      (this.bike ? this.body : this.body.parent).add(pivot); // bike wheels lean and wheelie with the bike
      const r = man?.wheels?.find((w) => w.id === id)?.r || n0.position.y;
      this.wheels.push({ id, pivot, spin, rim: null, restY: n0.position.y, front: id[0] === 'F', r, lods: [[s0, f0], [s1, f1]] });
    }
  }

  // where the wheels are, for the physics: metres ahead of the middle and to the left
  hubs() { return this.wheels.map((w) => ({ f: w.pivot.position.z, l: this.bike ? 0 : w.pivot.position.x })); }

  // how high its bodywork is over the road, standing: the front bumper's lower edge, the back one's, the floor between the axles
  // (measured on the model once: the lowest of it in seven strips across, the middle one of those seven - not a pipe or a tow hook)
  under() {
    if (this.bike || !this._lod0 && !this.lod0) return null; if (UNDER.has(this.carId)) return UNDER.get(this.carId);
    const root = this._lod0 || this.lod0, m = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = _dv, H = this.wheels.map((w) => [w.pivot.position.z, w.r || 0.31]), zf = Math.max(...H.map((h) => h[0])), zr = Math.min(...H.map((h) => h[0])), r = Math.max(...H.map((h) => h[1]));
    this.body.updateWorldMatrix(true, true); inv.copy(this.body.matrixWorld).invert(); let x0 = 9, x1 = -9, z0 = 9, z1 = -9; const P = [];
    root.traverse((o) => { if (!o.isMesh || o.visible === false) return; for (let q = o; q && q !== root; q = q.parent) if (/wheel|tyre|tire|rim|caliper|shadow/i.test(q.name)) return; const p = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); if (v.y > 1.1) continue; P.push(v.x, v.y, v.z); if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.z < z0) z0 = v.z; if (v.z > z1) z1 = v.z; } });
    const low = (a, b, n = 3) => { const B = new Array(7).fill(9); for (let i = 0; i < P.length; i += 3) if (P[i + 2] > a && P[i + 2] < b) { const k = Math.floor((P[i] - x0) / (x1 - x0) * 7); if (k >= 0 && k < 7) B[k] = Math.min(B[k], P[i + 1]); } return B.sort((p, q) => p - q)[n]; };
    const f = low(Math.max(zf + r * 1.1, z1 - 0.45), z1 + 1), b = low(z0 - 1, Math.min(zr - r * 1.1, z0 + 0.45)), mid = Math.min(0.5, low(zr + r * 1.2, zf - r * 1.2, 1)),   // (the sills, where a model has no floor of its own)
       ok = (h, d) => (h < 1 ? clamp(h, 0.09, 0.9) : d);
    const U = P.length < 90 ? null : { front: { z: z1 - 0.06, h: ok(f, 0.2) }, rear: { z: z0 + 0.06, h: ok(b, 0.22) }, mid: ok(mid, 0.18) }; UNDER.set(this.carId, U); return U;
  }

  // the wheels as the physics has them: each on the ground under it (or hanging from its spring in the air), the front
  // ones steered - the inner more than the outer, all of them about one point on the back axle's line - and every one
  // turning as fast as its own size rolls
  _syncWheels(s) {
    const W = this.wheels, st = s.wheelSteer || 0;
    let zf = 0, nf = 0, zr = 0, nr = 0;
    for (const w of W) if (w.front) { zf += w.pivot.position.z; nf++; } else { zr += w.pivot.position.z; nr++; }
    zf /= nf || 1; zr /= nr || 1;
    const t = Math.tan(st), Rc = Math.abs(t) > 1e-3 ? (zf - zr) / t : 0, hurt = s.hurt || null;
    if (hurt !== this._hurt || (hurt && hurt.n !== this._hurtN)) { this._hurt = hurt; this._hurtN = hurt?.n; W.forEach((w, i) => this._burst(w, !!hurt?.w[i]?.flat)); }
    const bodyQ = _bodyQ.setFromEuler(_seatE.set(-(s.pitch || 0), 0, s.roll || 0, 'YXZ')), axleQ = _axleQ.setFromEuler(_seatE.set(-(s.pitch || 0), 0, (s.roll || 0) - (s.sway || 0) * 0.75, 'YXZ'));
    // (off the road, on the simulation's own axles: each wheel as far up the body's own upright as its arm or its beam has it, a beam's two leaning together)
    if (s.rig && W.length === 4) {
      for (let i = 0; i < 4; i++) { const w = W[i]; w.x0 ??= w.pivot.position.x; w.z0 ??= w.pivot.position.z; w.pivot.position.set(w.x0, w.restY + s.travel[i], w.z0).applyQuaternion(bodyQ); const turn = !w.front ? 0 : Rc ? Math.atan2((w.z0 - zr) * Math.sign(Rc), (Rc - w.x0) * Math.sign(Rc)) : st; w.pivot.quaternion.copy(bodyQ).multiply(_steerQ.setFromEuler(_seatE.set(0, turn, s.lean?.[w.front ? 0 : 1] || 0, 'YXZ'))); w.spin.rotation.x = (w.front ? s.wheelSpinF : s.wheelSpin) * (this.rollR ? this.rollR / w.r : 1); }
      return;
    }
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; let tuck = 0;
      if (this.bike) w.pivot.position.y = w.restY + clamp(((s.wheelOff?.[i] || 0) - w.pivot.position.z * Math.sin((s.pitch || 0) - (s.wheelie || 0))) || 0, -0.06, 0.09);
      else { w.x0 ??= w.pivot.position.x; w.z0 ??= w.pivot.position.z; seatWheel(w.pivot.position, bodyQ, w.x0, w.restY, w.z0, s.wheelOff ? s.wheelOff[i] ?? 0 : null); tuck = Math.max(0, seatWheel.up - 0.03); if (tuck) w.pivot.position.addScaledVector(_du.set(-Math.sign(w.x0), 0, 0).applyQuaternion(bodyQ), tuck * 0.45); }
      const turn = !w.front ? 0 : this.bike ? st * 0.6 : Rc ? Math.atan2((w.pivot.position.z - zr) * Math.sign(Rc), (Rc - w.pivot.position.x) * Math.sign(Rc)) : st;
      // (the axle leans as the road under it does; in a corner the body leans on its springs and the wheels hardly at all)
      if (this.bike) w.pivot.rotation.y = turn; else w.pivot.quaternion.copy(axleQ).multiply(_steerQ.setFromAxisAngle(_upY, turn));
      // (pushed up into its arch it leans in under the wing, as its arms make it: it came out through the metal)
      if (tuck) w.pivot.quaternion.multiply(_steerQ.setFromEuler(_seatE.set(0, 0, Math.sign(w.x0) * tuck * 1.1, 'YXZ')));
      // (a bent rim wobbles as it turns; a wheel off its arm leans in at the top and points outwards)
      const u = hurt?.w[i]; if (u && !this.bike) { const sd = Math.sign(w.x0) || 1, a = w.spin.rotation.x, b = u.bend * 0.05; w.pivot.quaternion.multiply(_steerQ.setFromEuler(_seatE.set(0, Math.cos(a) * b + (u.broken ? sd * 0.1 : 0), Math.sin(a) * b + (u.broken ? sd * 0.2 : 0), 'YXZ'))); }
      w.spin.rotation.x = ((w.front ? s.wheelSpinF : s.wheelSpin) ?? s.wheelSpin) * (this.rollR ? this.rollR / w.r : 1);
    }
  }

  // motorcycles carry a rider, posed onto this bike's seat / bars / pegs
  // the rider becomes this character (the player's own model), posed the same way
  setRiderTemplate(root) {
    if (!this.bike || !root || this._riderTemplate === root) return;
    this._riderTemplate = root;
    const vis = this.rider ? this.rider.group.visible : true;
    if (this.rider) { this.rider.group.removeFromParent(); this.rider = null; }
    this._rider(root);
    this.rider.group.visible = vis;
  }
  // a bike's catalog entry: a garage bike, else a two-wheeler taken off the street (its seat, pose and wheelbase from
  // the traffic vehicle's - not in CARS, it had none, and getting on one threw)
  _bikeCat() {
    const car = CARS[this.carId];
    if (car) return car;
    const t = TRAFFIC_VEHICLES[this.carId], p = t?.params || {};
    return { spec: { wb: p.wheelBase ?? 1.3, seat: t?.seat, wr: p.wheelRadius }, style: t?.style || 'standard', rider: t?.rider };
  }

  // the bike's geometry for mounting: wheel axles (z), seat height, style and rider overrides
  bikeGeom() {
    const car = this._bikeCat();
    const zF = this.wheels.find((w) => w.id === 'F')?.pivot.position.z ?? car.spec.wb / 2;
    const zR = this.wheels.find((w) => w.id === 'R')?.pivot.position.z ?? -car.spec.wb / 2;
    return { zF, zR, seat: car.spec.seat ?? 0.82, style: car.style, rider: car.rider };
  }

  _rider(template = null) {
    const car = this._bikeCat();
    const zF = this.wheels.find((w) => w.id === 'F')?.pivot.position.z ?? car.spec.wb / 2;
    const zR = this.wheels.find((w) => w.id === 'R')?.pivot.position.z ?? -car.spec.wb / 2;
    const bike = { zF, zR, seat: car.spec.seat ?? 0.82, style: car.style, rider: car.rider, accent: car.factoryColor };
    const T = template || this._riderTemplate || this.lib.rider;
    this.rider = T ? new SkinnedRider(bike, !!this.opts.shadow, T) : new Rider(bike, !!this.opts.shadow);
    this.body.add(this.rider.group);
    // the onboard camera sits in the rider's helmet
    this.markers.eye_cockpit = { name: 'eye_cockpit', position: this.rider.eye.clone() };
    this.riderOn = true;
  }
  // side: +1 = the car's left (+X), -1 = right. Returns false when the model has no such door.
  setDoor(side, open) { const d = this.doors[side]; if (!d) return false; d.open = open; return true; }
  _swingDoors(dt) {
    for (const side in this.doors) {   // (not Object.entries: a new list of lists every frame, every car with doors)
      const d = this.doors[side], target = d.open ? 1.12 : 0;
      if (d.a === target) continue;
      // opens briskly and eases out at the check strap; shuts faster and snaps home
      const sp = d.open ? 2.4 : 3.2;
      d.a = d.open ? Math.min(target, d.a + dt * sp * (0.35 + (target - d.a))) : Math.max(0, d.a - dt * sp * (0.4 + d.a));
      if (d.style === 'scissor') d.node.rotation.set(d.a * 1.12, 0, 0);                  // straight up
      else if (d.style === 'butterfly') d.node.rotation.set(d.a * 0.95, -Math.sign(side) * d.a * 0.3, Math.sign(side) * d.a * 0.35, 'YXZ'); // up and out
      else d.node.rotation.y = -Math.sign(side) * d.a;
      if (!d.open && d.a === 0) this.onDoorShut?.(+side);
    }
  }

  setRider(on) { this.riderOn = on; if (this.rider) this.rider.group.visible = on; }

  // ---------------------------------------------------------------- crash: the rider is thrown off
  // The rider leaves the bike with its momentum (vx, vy, vz world m/s), tumbles, bounces once, slides and
  // ends up lying on their back. updateThrown() returns true once they have come to rest.
  throwRider(vx, vy, vz) {
    const R = this.rider, scene = this.group.parent;
    if (!R || this.thrown || !scene) return;
    const g = R.group;
    this.riderLocal = { p: g.position.clone(), q: g.quaternion.clone() };
    g.updateWorldMatrix(true, true);
    const hips = R.bones?.Hips ? new THREE.Vector3().setFromMatrixPosition(R.bones.Hips.matrixWorld) : g.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.95, 0));
    const pivot = new THREE.Group(); pivot.name = 'thrown_rider';
    pivot.position.copy(hips);
    g.getWorldQuaternion(pivot.quaternion);
    scene.add(pivot); pivot.updateMatrixWorld(true);
    pivot.attach(g);
    R.sprawl?.();
    const sp = Math.hypot(vx, vz), yaw = Math.atan2(vx, vz);
    // tumble: mostly head-over-heels about the side axis, plus some twist; faster when thrown harder
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const spin = side.multiplyScalar(-Math.min(9, 1.5 + sp * 0.35)).add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2));
    this.thrown = { pivot, vel: new THREE.Vector3(vx, vy, vz), spin, t: 0, bounces: 0, landed: false, rest: 0, yaw };
  }

  updateThrown(dt, groundAt, solidAt) {
    const T = this.thrown;
    if (!T) return true;
    T.t += dt;
    const P = T.pivot, v = T.vel;
    const gh = groundAt(P.position.x, P.position.z) + 0.16; // hips height when lying
    v.y -= 9.81 * dt;
    const nx = P.position.x + v.x * dt, nz = P.position.z + v.z * dt;
    // buildings / walls / barriers: stop dead against them (no flying through)
    if (solidAt?.(nx, nz, P.position.y)) { v.x *= -0.15; v.z *= -0.15; } else { P.position.x = nx; P.position.z = nz; }
    P.position.y += v.y * dt;
    if (P.position.y <= gh) {
      P.position.y = gh;
      if (v.y < -2.5 && T.bounces < 1) { v.y *= -0.3; T.bounces++; T.spin.multiplyScalar(0.5); this.onRiderLand?.(P.position, -v.y); }
      else { if (!T.landed) this.onRiderLand?.(P.position, Math.hypot(v.x, v.z)); v.y = 0; T.landed = true; }
      // sliding / rolling along the ground
      const sp = Math.hypot(v.x, v.z), dec = Math.min(sp, 7 * dt);
      if (sp > 1e-4) { v.x -= v.x / sp * dec; v.z -= v.z / sp * dec; }
    }
    if (!T.landed) {
      const w = T.spin.length();
      if (w > 1e-4) P.quaternion.premultiply(_qa.setFromAxisAngle(_pv.copy(T.spin).divideScalar(w), w * dt));
    } else {
      // settle flat on the back, facing the way they slid
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0.5) T.yaw = Math.atan2(v.x, v.z);
      _qb.setFromEuler(_eu.set(-Math.PI / 2, T.yaw + Math.PI, 0, 'YXZ'));
      P.quaternion.slerp(_qb, 1 - Math.exp(-dt * (sp > 2 ? 3 : 6)));
      T.rest = sp < 0.4 ? T.rest + dt : 0;
    }
    return T.landed && T.rest > 0.6;
  }

  // where the thrown rider is (for handing over to the on-foot character)
  thrownAt() { return this.thrown ? { x: this.thrown.pivot.position.x, z: this.thrown.pivot.position.z, yaw: this.thrown.yaw } : null; }

  // the rider goes back on the bike (hidden or shown by setRider)
  recoverRider() {
    const T = this.thrown, R = this.rider;
    if (!T || !R) return;
    this.body.add(R.group);
    R.group.position.copy(this.riderLocal.p); R.group.quaternion.copy(this.riderLocal.q);
    T.pivot.removeFromParent();
    this.thrown = null;
    R.pose?.(0, null, 0);
  }

  _lights() {
    const M = this.markers;
    this.flares = [];
    const addFlare = (mk, tex, scale, color) => {
      if (!mk) return null;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      s.position.copy(mk.position); s.scale.setScalar(scale);
      this.body.add(s);
      return s;
    };
    this.headFlares = [addFlare(M.light_head_L, glowWhite(), 1.2, 0xfff4e0), addFlare(M.light_head_R, glowWhite(), 1.2, 0xfff4e0)].filter(Boolean);
    // (and the glass of them, alight)
    this.lampHead = this.imported ? lampGlass(this.carId, 'head') : []; this.lampTail = this.imported ? lampGlass(this.carId, 'tail') : []; for (const q of [...this.lampHead, ...this.lampTail]) this.body.add(q.mesh);
    this.tailFlares = [addFlare(M.light_tail_L, glowRed(), 0.7, 0xff3020), addFlare(M.light_tail_R, glowRed(), 0.7, 0xff3020)].filter(Boolean);
    for (const f of this.tailFlares) f.position.z -= 0.05;
    for (const f of this.headFlares) f.position.z += 0.05;
    // fake headlight beam on the ground (cheap, works on every quality level)
    const beamMat = new THREE.MeshBasicMaterial({ map: roadBeam(), color: 0xfff0d8, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -6 });
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(12, 34, 1, BEAM_ROWS - 1).rotateX(-Math.PI / 2).translate(0, 0.06, 18.8), beamMat);
    this.beam.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(BEAM_ROWS * 6).fill(1), 3)); this.beam.renderOrder = 5;
    this.group.add(this.beam);
    // real spotlights (player only; count limited by quality)
    this.spots = [];
    const n = this.opts.headlights || 0;
    const hl = M.light_head_L?.position;
    if (n > 0 && hl) {
      const positions = n >= 2 ? [hl.clone(), hl.clone().setX(-hl.x)] : [hl.clone().setX(0)];
      for (const p of positions) {
        // The beam's shape is a picture it throws (dippedBeam): flat, bright just under the horizon, cut off sharp
        // above it. (A plain cone lit whatever stood close as hard as the road far off: a pale wall or a gate pillar at
        // 5 m was white fire.) It falls off with distance slower than light does, which stands for the eye's own
        // adjusting: what is near isn't blinding, and the road still shows at 40 m.
        // (wide enough for the picture to have faded away by its rim: at 35 degrees the cone itself was seen, a hard curve on the road and a straight edge down every wall)
        const A = 0.98, s = new THREE.SpotLight(0xfff0dc, n >= 2 ? 68 : 118, 95, A, 0.35, 0.55);
        s.map = dippedBeam(A); s.shadow.camera.near = 0.3;
        s.position.set(p.x * 0.85, p.y + 0.12, p.z + 0.05);
        s.target.position.set(p.x * 0.85, p.y + 0.12, p.z + 24);
        s.castShadow = false;
        this.body.add(s, s.target);
        this.spots.push(s);
      }
    }
    // nitro flames
    this.flames = [];
    const flameGeo = new THREE.ConeGeometry(0.09, 0.9, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.45);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, forceSinglePass: true, side: THREE.DoubleSide });
    for (const [name, mk] of Object.entries(M)) {
      if (!name.startsWith('exhaust_')) continue;
      if (mk.position.z > 0) continue;
      const f = new THREE.Mesh(flameGeo, flameMat);
      f.position.copy(mk.position); f.position.z -= 0.02;
      const core = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      core.scale.set(0.45, 0.45, 0.6);
      f.add(core);
      f.visible = false;
      this.body.add(f);
      this.flames.push(f);
    }
  }

  _shadowBlob() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.6, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    const real = CARS[this.carId]?.spec;
    const spec = real ? { length: real.len, width: real.wid } : this.lib.manifest?.cars?.[this.modelId] || { length: 4.5, width: 1.9 };
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(spec.width * 1.25, spec.length * 1.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, opacity: 0.8 }));
    this.blob.position.y = 0.03;
    this.blob.renderOrder = 1;
    this.group.add(this.blob);
    // contact shadows: a tight dark patch where each tyre meets the road (grounds the car visually)
    const cm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.95 });
    this.contacts = this.wheels.map((w) => {
      const tw = this.bike ? 0.16 : (this.lib.manifest?.cars?.[this.modelId]?.wheels?.find((m) => m.id === w.id)?.w || 0.25);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(tw * 1.6, (w.r || 0.33) * 1.3).rotateX(-Math.PI / 2), cm);
      m.position.set(w.pivot.position.x, 0.02, w.pivot.position.z);
      m.renderOrder = 2;
      this.group.add(m);
      return m;
    });
  }

  // the body paint police white: strongly coloured texels (the paint) become a warm white with their shading kept;
  // greys and blacks (glass, tyres, trim, grille) are left alone
  _policeWhite() {
    this.body.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.userData?.policeWhite || /^(glass|lens|taillens|headlight|taillight|plate)/.test(o.material.userData?.kind || '')) return;
      const m = carEnv.use(o.material.clone()); m.userData = { ...m.userData, policeWhite: true };
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, 1e-3);
            float k = smoothstep(0.35, 0.6, sat) * smoothstep(0.08, 0.2, mx);
            diffuseColor.rgb = mix(c, vec3(0.93, 0.93, 0.9) * clamp(0.45 + mx * 1.1, 0.0, 1.0), k); }`);
      };
      m.customProgramCacheKey = () => 'policeWhite';
      o.material = m;
    });
  }

  _policeLights(ambulance = false) {
    let lb = this.markers.lightbar;
    this.police = { t: Math.random() * 10, red: [], blue: [] };
    if (!lb) {
      // models without a lightbar (Kerala police jeeps, ambulances): a bar on the roof, from the body's bounds
      this.body.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(this.body), c = box.getCenter(new THREE.Vector3());
      const W = Math.min(1.3, (box.max.x - box.min.x) * 0.72), barZ = c.z + (box.max.z - box.min.z) * 0.05, y = box.min.y + (box.max.y - box.min.y) * 0.45;
      // (on the bounds' top, the ambulance's bar stood 30 cm over the roof, as high as its aerial)
      const fit = LIGHTBAR_FITS[this.modelId] || { roof: box.max.y, door: (box.max.x - box.min.x) / 2 * 0.9 };
      lb = { position: new THREE.Vector3(0, fit.roof + 0.06, fit.z ?? barZ) };
      if (!ambulance) this._policeWhite();   // (before the bar goes on: it turned the red and blue lenses white too)
      const bar = new THREE.Group();
      // an LED bar the way Kerala Police jeeps carry them: a long black housing on two feet across the roof, red lenses
      // one half, blue the other, a siren speaker in the middle (lenses unlit when the siren is off; flashing, and
      // dimmed close to the camera, when on: see update)
      const black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, metalness: 0.3 });
      const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); bar.add(m); return m; };
      part(new THREE.BoxGeometry(W, 0.05, 0.3), black, 0, 0.025, 0);                                     // base
      for (const x of [-W * 0.38, W * 0.38]) part(new THREE.BoxGeometry(0.06, 0.06, 0.24), black, x, -0.03, 0);   // feet
      const lens = (x, col) => { const m = part(new THREE.BoxGeometry(W / 2 - 0.1, 0.09, 0.26), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.05, roughness: 0.15, transparent: true, opacity: 0.88 }), x, 0.095, 0); return m.material; };
      this.police.bar = [lens(W / 4 + 0.05, 0x9a1820), lens(-(W / 4 + 0.05), 0x1a3290)];
      part(new THREE.BoxGeometry(0.1, 0.1, 0.27), black, 0, 0.095, 0);                                   // the middle
      part(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 10), black, 0, 0.09, 0.2).rotation.x = Math.PI / 2;   // siren horn
      bar.position.copy(lb.position).add(new THREE.Vector3(0, -0.02, 0));
      this.body.add(bar);
      // a Kerala Police jeep: its body paint (whatever colour the model came in) turned police white, the
      // windows, tyres and trim kept; 'KERALA POLICE' on the doors, flat against the side there
      // (an ambulance: painted by whoever sends it, not turned white here - it went black, 'KERALA POLICE' on its doors)
      const word = new THREE.MeshStandardMaterial({ map: ambulance ? wordTexture('AMBULANCE', '#b3121a') : wordTexture('KERALA POLICE', '#14306e', '#ecece6'), roughness: 0.5, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      if (!fit.bare) for (const sd of [1, -1]) {
        const t = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.19), word); t.rotation.y = sd * Math.PI / 2; t.position.set(sd * (fit.door + 0.012), y, c.z - 0.1); this.body.add(t);
      }
    }
    for (const [side, arr, color, tex] of [[1, this.police.red, 0xff2030, glowRed()], [-1, this.police.blue, 0x3060ff, radialGlow('rgba(80,120,255,1)', 'rgba(40,80,255,0.35)')]]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      s.position.copy(lb.position).add(new THREE.Vector3(side * 0.34, 0.1, 0));
      s.scale.setScalar(2.2);
      this.body.add(s);
      arr.push(s);
    }
    this.sirenOn = false;
  }

  // ------------------------------------------------------------------ customization
  applyCustom(c) {
    const m = this.mats;
    if (c.paint && m.paint) {
      const finish = c.finish || 'metallic';
      m.paint.metalness = { metallic: 0.72, gloss: 0, matte: 0.2, pearl: 0.4 }[finish];
      m.paint.roughness = { metallic: 0.42, gloss: 0.5, matte: 0.62, pearl: 0.42 }[finish];
      if (m.paint.isMeshPhysicalMaterial) m.paint.clearcoat = finish === 'matte' ? 0 : 1;
      let flake = { metallic: 0.55, gloss: 0, matte: 0, pearl: 0.3 }[finish] || 0;
      m.paint.sheen = finish === 'pearl' ? 1 : 0;
      if (finish === 'pearl') m.paint.sheenColor = new THREE.Color(c.paint2 || '#ffffff');
      // paint map = vinyl livery + panel shut lines/handles/window trim; grooves in the normal map
      const panels = this.lib.manifest?.cars?.[this.modelId]?.panels;
      const key = `${c.vinyl || 0}|${c.paint}|${c.paint2}`;
      if (this.imported) {
        // real models keep their own detail maps; 'factory' restores the original colour/finish
        const f = this.factory;
        if (c.paint === 'factory' && f) { m.paint.color.copy(f.color); m.paint.map = f.map; m.paint.metalness = f.metalness; m.paint.roughness = f.roughness; if (m.paint.isMeshPhysicalMaterial) m.paint.clearcoat = finish === 'matte' ? 0 : f.clearcoat; flake = f.flake; }
        else { m.paint.map = null; m.paint.color.set(c.paint); }
        m.paint.needsUpdate = true;
      } else if (key !== this._paintKey) {
        this._paintKey = key;
        if (!m.paint.map?.userData.shared) m.paint.map?.dispose();
        if (!m.paint.normalMap?.userData.shared) m.paint.normalMap?.dispose();
        const t = carPaintTexture(c.vinyl || 0, this._paintColor(c.paint), c.paint2 || '#111', panels, this.opts.sharedPaint ? `${this.modelId}|${key}` : null);
        m.paint.map = t.map; m.paint.normalMap = t.normalMap;
        m.paint.normalScale = new THREE.Vector2(0.35, 0.35);
      }
      if (m.paint.userData.flakeU) m.paint.userData.flakeU.value = flake;
      if (!this.imported) { m.paint.color.set(c.vinyl ? 0xffffff : this._paintColor(c.paint)); m.paint.needsUpdate = true; }
    }
    if (c.tint !== undefined && m.glass) {
      if (this.imported) this.setGlass(0.22 + c.tint * 0.42); // see-through glass shows the real interior
      else { m.glass.opacity = 0.9 + c.tint * 0.09; m.glass.color.setScalar(0.035 * (1 - c.tint * 0.7)); }
    }
    if (c.wheel !== undefined && this.wheels && !this.imported) {
      const W = this.lib.wheels;
      const geo = W.getObjectByName('rim_' + c.wheel)?.geometry;
      if (geo) for (const w of this.wheels) if (w.rim) w.rim.geometry = geo;
    }
    if (c.wheelColor && this.rimMat) this.rimMat.color.set(c.wheelColor);
    if (c.caliper && this.caliperMat) this.caliperMat.color.set(c.caliper);
    for (const [kind, list] of Object.entries(this.variants || {})) {
      const sel = c[kind] ?? 0;
      for (const { o, v } of list) o.visible = v === sel;
      // hood intake belongs to hood_1
      if (kind === 'hood') this.lod0.traverse((o) => { if (o.name === 'hood_1_intake') o.visible = sel === 1; });
    }
    this.custom = { ...(this.custom || {}), ...c };
  }

  // how dark the windows are, all of them (a model may have several materials for its glass)
  setGlass(op) { if (this._seen && op > 0.1) { this._glassOut = op; return; } for (const m of Object.values(this.mats)) if (m.userData.kind === 'glass') m.opacity = op; }

  _paintColor(p) { return p === 'factory' ? CARS[this.carId]?.factoryColor || '#b3121f' : p; }

  setTrafficLook(colorHex) { if (this.mats.paint) this.mats.paint.color.set(colorHex); }

  // ------------------------------------------------------------------ damage
  enableDents() { this.dentable = true; }
  // its own copy of the shapes, made at the first hit (an imported model has no part called 'body': none of those was ever dented).
  // Everything but the wheels and the people in it
  _dentParts() {
    this.bodyParts = []; const root = this.lod0?.getObjectByName('body') || this._lod0 || this.lod0; if (!root) return;
    const each = (f) => { root.traverse(f); this.plates?.traverse(f); };   // (its number plates too)
    each((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return; for (let q = o; q && q !== root; q = q.parent) if (/wheel|tyre|tire|caliper|shadow|driver|rider/i.test(q.name)) return;
      const g = new THREE.BufferGeometry(), G = o.geometry, P = G.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { a[i * 3] = P.getX(i); a[i * 3 + 1] = P.getY(i); a[i * 3 + 2] = P.getZ(i); }
      for (const [k, v] of Object.entries(G.attributes)) if (k !== 'position') g.setAttribute(k, v); if (G.index) g.setIndex(G.index); for (const r of G.groups) g.addGroup(r.start, r.count, r.materialIndex);
      g.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (G.drawRange.count < Infinity) g.setDrawRange(G.drawRange.start, G.drawRange.count); g.userData = G.userData; g.boundingSphere = G.boundingSphere?.clone() ?? null; g.boundingBox = G.boundingBox?.clone() ?? null;
      this.bodyParts.push({ mesh: o, orig: a.slice(), whole: G, own: g });
    });
  }
  // The bodywork crushed where it was hit, about 3 mm for each km/h (a real one's half as much again: that left nothing of a car after an evening's driving): pressed in the way the hit came, most at the skin and less behind it, creased, a
  // bonnet's or a wing's edge pushed up. (It was a bowl of the same size at every hit, always towards the middle of the car.)
  // (localX, localZ): where, in the car's own frame. H: nx, nz: which way it's pushed (the same frame); speed: how fast it was hit,
  // m/s; half: how wide what it hit is (a pole 0.2, a wall 9); low: the top of something low, over the road
  dent(localX, localZ, strength, H = null) {
    const R0 = Math.hypot(localX, localZ) || 1; let nx = H?.nx ?? -localX / R0, nz = H?.nz ?? -localZ / R0; const l0 = Math.hypot(nx, nz) || 1; nx /= l0; nz /= l0; if (nx * localX + nz * localZ > 0) { nx = -nx; nz = -nz; }
    const side = Math.abs(nx) > 0.7, C = clamp(((H?.speed ?? strength * 25) - 3.5) * (side ? 0.007 : 0.011), 0, side ? 0.12 : 0.24), half = H?.half ?? 0.7; if (C < 0.012) return;
    /* (a motorbike has a third of a car's front to give: its screen and dials came back into the rider's view. And however many hits, a bonnet's edge stands up a hand's breadth at most) */
    const zone = Math.max(0.3, C * 2.8), most = this.bike ? 0.09 : side ? 0.16 : 0.32, high = this.bike ? 0.02 : 0.1, tx = -nz, tz = nx, t0 = localX * tx + localZ * tz, top = H?.low ?? 9, v = _dv;
    const M = (this._partM ||= new Map()); let near = Infinity; const wide = (t) => { const o = Math.abs(t - t0) - half; return o <= 0 ? 1 : o >= 0.4 ? 0 : 0.5 + 0.5 * Math.cos(o / 0.4 * Math.PI); };
    if (!this.dentable) return; if (!this.bodyParts) this._dentParts();
    this.body.updateWorldMatrix(true, true);
    for (const part of this.bodyParts || []) { let m = M.get(part.mesh); if (!m) { m = new THREE.Matrix4().copy(this.body.matrixWorld).invert().multiply(part.mesh.matrixWorld); m.back = m.clone().invert(); M.set(part.mesh, m); } const p = part.own.attributes.position.array, e = m.elements; for (let i = 0; i < p.length; i += 9) { const X = p[i], Y = p[i + 1], Z = p[i + 2], x = e[0] * X + e[4] * Y + e[8] * Z + e[12], z = e[2] * X + e[6] * Y + e[10] * Z + e[14], d = x * nx + z * nz; if (d >= near || e[1] * X + e[5] * Y + e[9] * Z + e[13] > top + 0.1 || wide(x * tx + z * tz) < 0.5) continue; near = d; } }
    if (!Number.isFinite(near)) return;
    for (const part of this.bodyParts || []) {
      // (straight from the list: read corner by corner through three.js, a crash stopped the picture for 10 to 40 ms)
      const m = M.get(part.mesh), g = part.own, pos = g.attributes.position, Q = pos.array, e = m.elements; let moved = false;
      for (let i = 0; i < pos.count; i++) {
        const X = Q[i * 3], Y = Q[i * 3 + 1], Z = Q[i * 3 + 2]; v.x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; v.z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; const p = v.x * nx + v.z * nz - near; if (p > zone) continue; v.y = e[1] * X + e[5] * Y + e[9] * Z + e[13];
        let k = wide(v.x * tx + v.z * tz); if (k <= 0) continue; if (v.y > top) k *= Math.max(0, 1 - (v.y - top) / 0.25); if (k <= 0) continue;
        const q = Math.max(0, p / zone), by = C * k * Math.pow(1 - q, 1.25), a = v.y * 11 + (v.x * tx + v.z * tz) * 12, crease = Math.sin(a) * 0.55 + Math.sin(a * 2.1 + v.x * 5) * 0.2; if (by < 0.002) continue;
        const d = by * (1 + 0.24 * crease), x = v.x + nx * d + tx * by * 0.12 * crease, z = v.z + nz * d + tz * by * 0.12 * crease, y = v.y + (v.y > 0.55 && !side ? C * 0.3 * k * Math.sin(Math.PI * q) * (0.6 + 0.4 * crease) : -by * 0.12);
        _dw.fromArray(part.orig, i * 3).applyMatrix4(m); if (Math.hypot(x - _dw.x, z - _dw.z) > most) continue;
        v.set(x, Math.min(y, _dw.y + high), z).applyMatrix4(m.back); pos.setXYZ(i, v.x, v.y, v.z); moved = true;
      }
      if (moved) { pos.needsUpdate = true; if (g.attributes.normal === part.whole.attributes.normal) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3)); this._creased(part, g); part.mesh.geometry = g; }
    }
    if (C > 0.13 && localZ > 1.2 && top > 0.6) { if (half > 2) this.lightsBroken = [true, true]; else this.lightsBroken[localX > 0 ? 0 : 1] = true; }
  }
  // a burst tyre: what's outside its rim sunk onto it, all round, and spread a little (and as it was, mended)
  _burst(w, on) {
    if (!!w.burst === on) return; w.burst = on; const g = this.group; g.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(w.spin.matrixWorld).invert(), m = new THREE.Matrix4(), v = _dv;
    for (const root of w.lods ? w.lods.map((l) => l[0]) : [w.spin]) root?.traverse((o) => {
      if (!o.isMesh) return; if (!on) { if (o.userData.whole) { o.geometry.dispose(); o.geometry = o.userData.whole; delete o.userData.whole; } return; }
      m.multiplyMatrices(inv, o.matrixWorld); const back = m.clone().invert(), G = o.geometry.clone(), p = G.attributes.position = o.geometry.attributes.position.clone(), rim = w.r * 0.74, k = 1 - 0.04 / (w.r - rim); let any = false;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); const r = Math.hypot(v.y, v.z); if (r <= rim) continue; const q = (rim + (r - rim) * k) / r; v.y *= q; v.z *= q; v.x *= 1.12; v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z); any = true; }
      if (any) { o.userData.whole = o.geometry; o.geometry = G; } else G.dispose();
    });
  }
  // the normals of what's been moved: turned as the metal round each point turned, so what's smooth stays smooth and an edge an edge
  // (worked out afresh, every point split at a seam of the picture showed as a facet)
  _creased(part, g) {
    const P = g.attributes.position, N0 = part.whole.attributes.normal, N = g.attributes.normal, n = P.count; if (!N0) { g.computeVertexNormals(); return; }
    const I = g.index?.array, A = part._fa ||= new Float32Array(n * 3), B = (part._fb ||= new Float32Array(n * 3)), O = part.orig, Q = P.array, face = (S, D) => {
      D.fill(0); const m = I ? I.length : n; for (let k = 0; k + 2 < m; k += 3) {
        const a = (I ? I[k] : k) * 3, b = (I ? I[k + 1] : k + 1) * 3, c = (I ? I[k + 2] : k + 2) * 3, ux = S[b] - S[a], uy = S[b + 1] - S[a + 1], uz = S[b + 2] - S[a + 2], vx = S[c] - S[a], vy = S[c + 1] - S[a + 1], vz = S[c + 2] - S[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        D[a] += x; D[a + 1] += y; D[a + 2] += z; D[b] += x; D[b + 1] += y; D[b + 2] += z; D[c] += x; D[c + 1] += y; D[c + 2] += z;
      }
    };
    if (!part._fd) { face(O, A); part._fd = true; const W = part._n0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { W[i * 3] = N0.getX(i); W[i * 3 + 1] = N0.getY(i); W[i * 3 + 2] = N0.getZ(i); } } face(Q, B); const q = _dq, a = _dv, b = _dw, v = _du, W = part._n0, T = N.array;
    // (where nothing has moved round a point, its normal is the one it was made with)
    for (let i = 0; i < n * 3; i += 3) {
      if (A[i] === B[i] && A[i + 1] === B[i + 1] && A[i + 2] === B[i + 2]) { T[i] = W[i]; T[i + 1] = W[i + 1]; T[i + 2] = W[i + 2]; continue; }
      a.fromArray(A, i); b.fromArray(B, i); v.fromArray(W, i); if (a.lengthSq() > 1e-16 && b.lengthSq() > 1e-16) { q.setFromUnitVectors(a.normalize(), b.normalize()); v.applyQuaternion(q); } T[i] = v.x; T[i + 1] = v.y; T[i + 2] = v.z;
    }
    N.needsUpdate = true;
  }
  repair() {
    for (const part of this.bodyParts || []) { part.mesh.geometry = part.whole; part.own.dispose(); } this.bodyParts = null;
    this.lightsBroken = [false, false];
    this.setDamageLook(0);
  }
  setDamageLook(d) {
    const m = this.mats;
    if (m.paint) { m.paint.clearcoat = lerp(this.custom?.finish === 'matte' ? 0 : 1, 0.2, d); m.paint.roughness = Math.max(m.paint.roughness, lerp(0.25, 0.6, d * 0.8)); }
    if (m.glass) m.glass.color.setRGB(lerp(0.04, 0.35, clamp(d - 0.5, 0, 1) * 2), lerp(0.05, 0.36, clamp(d - 0.5, 0, 1) * 2), lerp(0.06, 0.38, clamp(d - 0.5, 0, 1) * 2));
    this.damageApplied = d;
  }

  // ------------------------------------------------------------------ per-frame sync
  /**
   * Driver's eye point (body space) for the first-person view, measured once from the model itself: the
   * roof above the driver's seat and the top edge of the windscreen are found by casting rays at the
   * mesh, and the eyes go just under the roof, about half a metre behind the windscreen top. Import
   * markers were guesses on models without a named steering wheel (eyes inside the dash or behind the
   * seats); this works for any closed car. Bikes and open cars keep their marker.
   */
  // indicators (signal: 1 left, -1 right, 2 both): an amber lamp at the corners on that side, 1.4 times a second; off by itself when the turn's made
  _signals(dt, s, facing, dist) {
    if (!this.ind) { const map = radialGlow('rgba(255,190,60,1)', 'rgba(255,130,0,0.35)'); this.ind = []; for (const [L, e] of [[this.headFlares, 1], [this.tailFlares, -1]]) for (const f of L) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xffa020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), x = f.position.x; m.position.copy(f.position); m.position.x = Math.abs(x) < 0.12 ? 0 : x * 1.1; m.userData = { side: Math.sign(x) || 1, end: e }; m.visible = false; this.body.add(m); this.ind.push(m); if (Math.abs(x) < 0.12) { m.position.x = 0.17; const n = m.clone(); n.material = m.material.clone(); n.position.x = -0.17; n.userData = { side: -1, end: e }; this.body.add(n); this.ind.push(n); } } }
    this.signalT = (this.signalT || 0) + dt; let d = s.yaw - (this.signalYaw ?? s.yaw); while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    if (this.signal !== 2 && ((Math.abs(d) > 0.9 && Math.abs(s.wheelSteer || 0) < 0.06) || this.signalT > 40)) this.signal = 0;
    this.signalOn = !!this.signal && this.signalT % 0.72 < 0.38; const z = clamp(0.22 + dist * 0.016, 0.22, 1.3);
    for (const m of this.ind) { const k = clamp((m.userData.end * facing + 0.35) / 0.6, 0, 1); m.visible = this.signalOn && (this.signal === 2 || m.userData.side === this.signal) && k > 0.02; if (m.visible) { m.material.opacity = k; m.scale.setScalar(z); } }
  }
  // the road under its wheels, in the body's own frame
  _road() {
    let y = this._box.min.y; const inv = new THREE.Matrix4().copy(this.body.matrixWorld).invert(), p = new THREE.Vector3();
    for (const w of this.wheels || []) if (w.pivot?.parent && w.r) y = Math.min(y, p.setFromMatrixPosition(w.pivot.matrixWorld).applyMatrix4(inv).y - w.r);
    return y;
  }
  cockpitEye() {
    if (this._eye !== undefined) return this._eye;
    // (as measured once for each vehicle by tools/dev/seats.mjs: shooting the rays took up to a second when one got in for the first time, and the picture stood still)
    const M = this._lod0 && !this.rider && !VehicleRenderer.measure ? SEATS[this.carId] : null;
    if (M) { this._box = new THREE.Box3(new THREE.Vector3(...M.box[0]), new THREE.Vector3(...M.box[1])); if (M.cabin) this._cabin = { roof: M.cabin[0], zFront: M.cabin[1], zBack: M.cabin[2] }; let cast = null; this._probe = (...a) => { const k = a.map((q) => Math.round(q * 200)).join(' '); return k in M.rays ? M.rays[k] : (cast ||= this._caster())(...a); }; return (this._eye = new THREE.Vector3(...M.eye)); }
    this._cockpitEye();
    // (a cabin of our own, on the right, as measured for it)
    if (hasCabin(this.carId)) return (this._eye = new THREE.Vector3(...FITS[this.carId].eye));
    // Kerala's vehicles are right-hand drive, whichever side the model's own (estimated) eye marker is on
    const tm = TRAFFIC_MODELS[this.carId];
    if (this._eye && tm && /^kl_/.test(tm.id)) this._eye.x = -Math.abs(this._eye.x);
    // with real front doors: the driver's eyes are over the back half of the door opening (an eye found further
    // back is the rear seat of a tall cabin)
    const d = this._eye && tm && /^kl_/.test(tm.id) && this.carId !== 'auto' && this.doors?.[this._eye.x < 0 ? -1 : 1]; // (an auto has no doors: its driver sits in the open front)
    if (d?.len > 0.5 && this._eye.z < d.hinge.z - d.len * 1.05) this._eye.z = d.hinge.z - d.len * 0.75;
    // a bus's or a lorry's driver sits on a high seat by the windscreen (the roof probe left the eyes just under a
    // tall cab's roof, looking at the top of the dashboard) ...
    const seatEye = SEAT_EYE[this.carId];
    // ... right at the front on the right, the eyes ~1 m behind the windscreen (a bus's) and ~1.3 m over the cab
    // floor. (The car probe's roof profile stops short of a long vehicle's front: it put a bus driver's eyes among
    // the passengers, a lorry driver's in the chassis under the load.) Its own wheel, found later, has the last word
    const cab = FRONT_CAB[this.carId];
    if (this._eye && cab && this._probe && this._box) {
      const B = this._box, x = tm && !/^kl_/.test(tm.id) ? 0.65 : -0.62, y = B.min.y + seatEye, probe = this._probe;   // (Port Halvern's drive on the other side)
      const d = probe(x, y, B.max.z + 1, 0, 0, -1);
      this._eye.set(x, y, d !== null ? B.max.z + 1 - d - cab : Math.max(this._eye.z, B.max.z - 1.6));
      const y0 = B.min.y + 1.9, f = probe(x, y0, this._eye.z, 0, -1, 0), c = probe(x, y0, this._eye.z, 0, 1, 0);
      if (f !== null) this._eye.y = THREE.MathUtils.clamp(y0 - f + 1.3, y - 0.6, y + 0.1);
      if (c !== null) this._eye.y = Math.min(this._eye.y, y0 + c - 0.3);        // (clear of the ceiling)
      if (this.carId === 'truck') this._eye.set(0.65, 2.16, 2.16);   // (where its own wheel is before one)
    } else if (this._eye && this.carId === 'van') this._eye.set(0.42, 1.73, 1.08);   // (its roof goes on over the load: the eyes were put right under it)
    else if (this._eye && seatEye && this._box) {
      this._eye.y = Math.min(this._eye.y, this._box.min.y + seatEye, this._cabin ? this._cabin.roof - 0.5 : Infinity);
    }
    return this._eye;
  }

  // first person looks down a little more from a bus's or a lorry's high seat, and over an auto's handlebars close in
  // front: the wheel or the bars and the hands low in view
  cockpitPitch() { return FRONT_CAB[this.carId] ? 0.1 : this.carId === 'auto' ? 0.17 : 0; }

  // -> how far it is from a point of the body, in a direction, to its bodywork (null: nothing there)
  _caster() {
    const body = this.body, meshes = [], rc = new THREE.Raycaster(), O = new THREE.Vector3(), D = new THREE.Vector3(); body.updateWorldMatrix(true, true); this._lod0.traverse((o) => { if (o.isMesh && o.visible !== false) meshes.push(o); });
    return (ox, oy, oz, dx, dy, dz) => { O.set(ox, oy, oz).applyMatrix4(body.matrixWorld); D.set(dx, dy, dz).transformDirection(body.matrixWorld); rc.set(O, D); rc.far = 10; const h = rc.intersectObjects(meshes, false)[0]; return h ? h.distance : null; };
  }

  _cockpitEye() {
    const mk = this.markers.eye_cockpit;
    this._eye = mk ? mk.position.clone() : null; if (mk && RIGHT_HAND.has(this.carId)) this._eye.x = -Math.abs(this._eye.x);   // (+x is the left)
    if (this.rider || !this._lod0) return this._eye;
    try {
      const body = this.body, meshes = [];
      body.updateWorldMatrix(true, true);
      this._lod0.traverse((o) => { if (o.isMesh && o.visible !== false) meshes.push(o); });
      const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
      const box = new THREE.Box3(), tb = new THREE.Box3();
      // (mesh -> body in one matrix: a box taken out to the world and back grew with the heading, and an auto's eye,
      // measured from its front, ended up outside it)
      const M = new THREE.Matrix4();
      for (const o of meshes) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); tb.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); box.union(tb); }
      this._box = box;
      // an autorickshaw: the driver sits in the middle at the front on a bench, the handlebars before him
      if (this.carId === 'auto') { this._eye = new THREE.Vector3(0, this._road() + 1.45, box.max.z - 1.13); return this._eye; }   // (from the road, too: from the bodywork's underside the eyes were over the windscreen's top edge)
      const cast = this._probe = this._caster();
      const side = mk && mk.position.x < -0.05 ? -1 : 1;
      const x = (RIGHT_HAND.has(this.carId) ? -1 : side) * THREE.MathUtils.clamp(Math.abs(mk?.position.x ?? 0.36), 0.28, 0.42);
      const top = box.max.y + 0.5;
      // roof profile over the cabin (wings and spoilers sit behind this range)
      const prof = [];
      for (let z = box.max.z * 0.55; z >= box.min.z * 0.4; z -= 0.04) {
        const d = cast(x, top, z, 0, -1, 0);
        if (d !== null) prof.push([z, top - d]);
      }
      if (prof.length < 5) return this._eye;
      const roof = Math.max(...prof.map((p) => p[1]));
      const onRoof = prof.filter((p) => p[1] > roof - 0.1);
      const zFront = Math.max(...onRoof.map((p) => p[0]));      // windscreen header
      const zBack = Math.min(...onRoof.map((p) => p[0]));
      this._cabin = { zFront, zBack, roof };
      if (roof < 0.9 || zFront - zBack < 0.35) return this._eye;  // open car / no roof found
      const roofAt = (zz) => prof.reduce((b, p) => (Math.abs(p[0] - zz) < Math.abs(b[0] - zz) ? p : b), prof[0])[1];
      let z = Math.max(zBack + 0.1, zFront - 0.36);
      // the driver's headrest: the first tall thing below the roof going back from the windscreen; the
      // eyes sit ~14 cm in front of it (sloping roofs make the windscreen edge alone unreliable)
      for (let zz = zFront - 0.3; zz > zBack - 0.6 && zz > box.min.z * 0.5; zz -= 0.03) {
        const r = roofAt(zz), y0 = r - 0.1, d = cast(x, y0, zz, 0, -1, 0);
        if (d !== null && y0 - d > r - 0.42) { z = zz + 0.14; break; }
      }
      const under = roofAt(z);
      let y = Math.max(box.min.y + 0.75, under - 0.18);
      // not inside the headrest / against the dash
      const back = cast(x, y, z, 0, 0, -1), fwd = cast(x, y, z, 0, 0, 1);
      if (back !== null && back < 0.12) z += 0.12 - back;
      if (fwd !== null && fwd < 0.3) z -= 0.3 - fwd;
      // always under the roof, behind the windscreen header (models without a full interior)
      z = Math.min(z, zFront - 0.25);
      // a marker placed from a real steering wheel (import: wheel - 0.45 m; estimates sit at z = 0) is
      // reliable fore-aft: never sit ahead of it
      if (mk && Math.abs(mk.position.z) > 0.02) z = Math.min(z, mk.position.z + 0.05);
      y = Math.max(box.min.y + 0.75, roofAt(z) - 0.18);
      // the wheel and dash a seated driver has in reach: at hand height, ~0.75 m ahead. A headrest found further
      // back (the rear seats of a tall cabin) left the eye a metre and more behind them, the roof filling the view
      const dash = cast(x, y - 0.38, z, 0, 0, 1);
      if (dash !== null && dash > 0.9 && dash < 2.6) z = Math.min(z + (dash - 0.75), zFront - 0.25);
      y = Math.max(box.min.y + 0.75, roofAt(z) - 0.22);
      if (this.carId === 'ertiga') y = Math.min(y, 1.31);   // (its windscreen's upper edge is low: from right under the lining one looked at that, not at the road)
      this._eye = new THREE.Vector3(x, y, z);
    } catch (e) { console.warn('[Vehicle] cockpit eye probe failed', e); }
    return this._eye;
  }

  /**
   * First-person driver arms: sleeves from the shoulders to gloved hands on the wheel rim at ten to two,
   * turning round the wheel with the steering. The model's own wheel is found by casting rays forward and
   * down from the eye (import meshes are merged, so it can't be picked by name).
   */
  // the steering wheel in body space: { eye, hub, axis (towards the driver), up0, right0, R, rim } — measured
  // from the model (rays from the eye) once; rim: the model has its own wheel. Shared by the first-person
  // arms and the seated driver (vehicle interaction sockets).
  steeringGeom() {
    if (this._steer !== undefined) return this._steer;
    const eye = this.cockpitEye();
    // an autorickshaw: handlebars (the model has none: ours, over the dash)
    if (this.carId === 'auto' && eye && this._box) return (this._steer = { eye, bars: autoBars(this._box, this._road()), rim: false, fit: false });
    if (hasCabin(this.carId) && !this.bike) { const Wq = FITS[this.carId].wheel, axis = new THREE.Vector3(0, Wq ? 0.9 : 0.42, Wq ? -0.75 : -1).normalize(), up0 = new THREE.Vector3(0, 1, 0).projectOnPlane(axis).normalize(); return (this._steer = { eye, hub: Wq ? new THREE.Vector3(Wq[0], Wq[1], Wq[2]) : new THREE.Vector3(eye.x, eye.y - 0.31, Math.min(eye.z + 0.5, FITS[this.carId].cowl[3][2] - 0.33)), axis, up0, right0: new THREE.Vector3().crossVectors(up0, axis).normalize(), R: Wq ? Wq[3] : 0.182, rim: false, fit: false, own: true }); }
    if (!eye || this.bike || !this._probe) return (this._steer = null);
    let hub = null;
    for (let a = 0.45; a <= 0.95 && !hub; a += 0.05) {                       // pitch down, radians
      const dy = -Math.sin(a), dz = Math.cos(a);
      const d = this._probe(eye.x, eye.y, eye.z, 0, dy, dz);
      if (d !== null && d > 0.32 && d < 0.85) hub = new THREE.Vector3(eye.x, eye.y + dy * d, eye.z + dz * d);
    }
    if (!hub) hub = new THREE.Vector3(eye.x, eye.y - 0.3, eye.z + 0.45);
    hub.z -= 0.03; hub.y += 0.02;                                            // grip the rim, not the hub face
    // (a bus's or a lorry's wheel is bigger and lies flatter)
    const big = !!SEAT_EYE[this.carId], flat = !!FRONT_CAB[this.carId];
    let axis = big ? new THREE.Vector3(0, 0.75, -0.66).normalize() : new THREE.Vector3(0, 0.42, -1).normalize(); // wheel faces the driver, tilted
    let R = big ? (this.carId === 'minitruck' ? 0.19 : 0.23) : 0.175;
    // the model's own wheel, found in its geometry: the hands go on its real rim. A model where none is found gets
    // ours (below), clear of the dashboard: hands on a guessed rim held air or sank into the dash
    // (a bus's or a lorry's looked for from the seat's full height: the eye may have come down to a low cab floor)
    const look = flat && this._box ? eye.clone().setY(this._box.min.y + SEAT_EYE[this.carId]) : eye;
    const T = VehicleRenderer.measure ? null : SEATS[this.carId], fit = NO_STEERING_WHEEL.has(this.carId) || !this._lod0 ? null : T && 'fit' in T ? T.fit && { hub: new THREE.Vector3(...T.fit[0]), axis: new THREE.Vector3(...T.fit[1]), R: T.fit[2] } : fitSteeringWheel(this._lod0, this.body, look, { big, flat }); this._fitRaw = fit && [fit.hub.toArray(), fit.axis.toArray(), fit.R];   /* (found once, by tools/dev/seats.mjs, like the rays) */
    const hasRim = !!fit;
    if (fit) {
      hub = fit.hub; axis = fit.axis; R = fit.R;
      if (Math.abs(eye.x - hub.x) < (big ? 0.5 : 0.12)) eye.x = hub.x;
      // a bus's or a lorry's driver sits up behind the wheel: the eyes ~half a metre over it and back from it
      if (flat) { eye.y = hub.y + 0.52; eye.z = hub.z - 0.52; }
      else if (big) { eye.y = Math.min(eye.y, hub.y + 0.62); eye.z = hub.z - eye.z > 0.75 ? hub.z - 0.5 : Math.min(eye.z, hub.z - 0.45); }
    } // (sat square behind it)
    const up0 = new THREE.Vector3(0, 1, 0).projectOnPlane(axis).normalize(), right0 = new THREE.Vector3().crossVectors(up0, axis).normalize();
    // ... and lifted out of the car to turn with the steering (and the hands on it)
    if (fit) {
      const d = detachSteeringWheel(this._lod0, this.body, { hub, axis, up0, right0, R });
      if (d) { d.holder.userData.spin = d.spin; this.body.add(d.holder); this._ownWheel = d.holder; }
    }
    if (!hasRim) {
      // no wheel in the model: put ours a comfortable reach ahead, clear of the dashboard
      const clear = (q) => { const dir = q.clone().sub(eye), L = dir.length(); dir.normalize(); const d = this._probe(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z); return d === null || d > L - 0.01; };
      hub.set(eye.x, eye.y - (big ? 0.45 : 0.3), eye.z + (big ? 0.42 : 0.5));
      for (let i = 0; i < 10 && !clear(hub.clone().addScaledVector(up0, R + 0.02)); i++) hub.addScaledVector(axis, 0.03); // towards the driver
    }
    return (this._steer = { eye, hub, axis, up0, right0, R, rim: hasRim, fit: !!fit });
  }

  _buildArms() {
    const G = this.steeringGeom();
    if (!G) return null;
    const { eye, hub, axis, up0, right0, R } = G, hasRim = G.rim;
    const wheel = null; this.ensureSteeringWheel(); // (models without one get ours, on the body)
    // the rigged character and the realistic arms when they're loaded (they may still be on their way: tube arms until then)
    if (this.lib.rider) {
      const driver = new FPDriver(this.lib.rider, eye, G.bars || { hub, axis, up0, right0, R }, this.lib.hands || null);
      if (wheel) driver.group.add(wheel);
      this.body.add(driver.group);
      return { g: driver.group, driver, wheel };
    }
    this.lib.loadRider?.();
    if (G.bars) return null; // (no tube arms on handlebars: the realistic ones are on their way)
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.85 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb98365, roughness: 0.7 });
    const g = new THREE.Group(); g.name = 'fp_arms'; g.visible = false;
    const cyl = (r0, r1, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 10, 1, false), mat); m.frustumCulled = false; g.add(m); return m; };
    const arms = [-1, 1].map((sd) => ({
      sd,
      shoulder: new THREE.Vector3(eye.x + sd * 0.2, eye.y - 0.27, eye.z - 0.1),
      upper: cyl(0.055, 0.047, sleeve), fore: cyl(0.047, 0.036, sleeve),
      cuff: cyl(0.034, 0.03, skin),
      hand: (() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), glove); m.scale.set(0.045, 0.034, 0.06); m.frustumCulled = false; g.add(m); return m; })(),
    }));
    if (wheel) g.add(wheel);
    this.body.add(g);
    return { g, arms, hub, axis, up0, right0, R, tube: true, wheel };
  }

  // the cabin's steering wheel exists in every view (seated driver, first person): add ours if the model has none
  ensureSteeringWheel() {
    const G = this.steeringGeom();
    if (!G || G.rim || this._ownWheel) return this._ownWheel || null;
    this._ownWheel = G.bars ? handlebar(G.bars) : this._steeringWheel(G.hub, G.axis, G.up0, G.right0, G.R);
    this.body.add(this._ownWheel);
    return this._ownWheel;
  }

  /** The cabin of a car whose model has none worth the name (Cabin.js): built once somebody plays in it, what the model had inside left out */
  ensureCabin() {
    if (this._room !== undefined && !this._cabJob || !hasCabin(this.carId)) return this._room || null; while (!this.cabinStep()); return this._room;
  }
  /** ... a piece a call, before one gets in: true when it's all there */
  cabinStep() {
    if (!hasCabin(this.carId) || this._room !== undefined && !this._cabJob) return true;
    const J = (this._cabJob ||= { it: null, room: null }); if (!J.it) { this._room = null; const G = this.steeringGeom(); if (!G || G.bars) { this._cabJob = null; return true; } this.ensureSteeringWheel(); J.it = cabinSteps(this, G, { redline: this.opts.redline || CARS[this.carId]?.params?.redline || 6800 }); return false; }
    if (!J.room) { try { const r = J.it.next(); if (r.done) J.room = r.value; return false; } catch (e) { console.warn('[Vehicle] cabin', e); this._cabJob = null; return true; } }
    this._cabJob = null; try { this._room = J.room; this.body.add(this._room.group); this._oldInside = clearInside(this); this.lod0.traverse((o) => { if (o.name === 'fitInside') o.visible = false; });
      // (windows painted black, as there was nothing behind them: glass now)
      for (const m of Object.values(this.mats)) if (m.userData.kind === 'glassdark') { m.userData.kind = 'glass'; m.transparent = true; m.depthWrite = false; m.opacity = this._seen ? 0.09 : 0.45; m.needsUpdate = true; } } catch (e) { console.warn('[Vehicle] cabin', e); }
    return true;
  }

  // a steering wheel for models whose interior has none: leather rim, three spokes, a hub boss
  _steeringWheel(hub, axis, up0, right0, R) {
    const w = cabinWheel(this.carId, R), dark = w.children[0].material;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.3, 10).rotateX(Math.PI / 2).translate(0, 0, 0.18), dark);
    // local frame: x = -right0, y = up0, z = -axis (away from the driver)
    const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right0.clone().negate(), up0, axis.clone().negate()));
    const holder = new THREE.Group(); holder.position.copy(hub); holder.quaternion.copy(base);
    holder.add(w, column);
    w.traverse((o) => { o.frustumCulled = false; });
    holder.userData.spin = w;
    return holder;
  }

  /** Show / hide the first-person arms (the camera calls this every frame). */
  setCockpitArms(on) {
    this.cockpitOn = on; if (on) this.ensureCabin(); if (on || this._see) { if (this._see === undefined) this._see = paintedWindows(this); this._see?.(!!on); }
    if (this.ownBody) { if (this._arms) this._arms.g.visible = false; if (this.imported && !!on !== !!this._seen) { this._seen = !!on; if (on) { this._glassOut = this.mats.glass?.opacity; this.setGlass(0.09); } else if (this._glassOut != null) this.setGlass(this._glassOut); } return; }   // (one's own arms are on the wheel)
    // (the driver model arrived; or the realistic arms did)
    if (on && this._arms && this.lib.rider && (this._arms.tube || (this.lib.hands && !this._arms.driver?.arms))) { this._arms.g.removeFromParent(); this._arms = undefined; }
    if (on && this._arms === undefined) this._arms = this._buildArms();
    if (this._arms) this._arms.g.visible = on;
    // (from the driver's seat the glass is looked through close to, not at: nearly clear, whatever tint it wears outside)
    if (this.imported && !!on !== !!this._seen) { this._seen = !!on; if (on) { this._glassOut = this.mats.glass?.opacity; this.setGlass(0.09); } else if (this._glassOut != null) this.setGlass(this._glassOut); }
  }

  _poseArms(steer) {
    if (this._arms.driver) return this._arms.driver.pose(steer);
    const A = this._arms, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const place = (m, a, b) => { _d.subVectors(b, a); const L = _d.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, _d.divideScalar(L || 1)); m.scale.set(1, L, 1); };
    const turn = -steer * STEER_TURN;                                              // road-wheel angle -> steering-wheel turn
    for (const arm of A.arms) {
      const ang = arm.sd * 1.05 + turn;                                      // ten to two, rotated with the wheel
      const grip = new THREE.Vector3().copy(A.hub).addScaledVector(A.up0, Math.cos(ang) * A.R).addScaledVector(A.right0, -Math.sin(ang) * A.R);
      // elbow: bent down and out, between shoulder and hand
      const elbow = _a.lerpVectors(arm.shoulder, grip, 0.5); elbow.y -= 0.1; elbow.x += arm.sd * 0.07;
      place(arm.upper, arm.shoulder, elbow);
      const wrist = _b.lerpVectors(elbow, grip, 0.85);
      place(arm.fore, elbow, wrist);
      place(arm.cuff, wrist, _a.lerpVectors(wrist, grip, 0.5).clone());
      arm.hand.position.copy(grip);
      arm.hand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _d.subVectors(grip, wrist).normalize());
    }
  }

  sync(s, dt, camPos, env) {
    this._dt = dt;
    // turns with the hands: a wheel ~2.6 times the road wheels' angle, handlebars as the front wheel
    const ow = this._ownWheel;
    if (ow) { if (ow.userData.axis) ow.userData.spin.quaternion.setFromAxisAngle(ow.userData.axis, s.wheelSteer || 0); else ow.userData.spin.rotation.z = -(s.wheelSteer || 0) * STEER_TURN; }
    if (this._arms?.g.visible) this._poseArms(s.wheelSteer || 0);
    const g = this.group;
    g.position.set(s.x, s.y, s.z);
    g.rotation.set(0, s.yaw, 0);
    if (dt > 0) this._swingDoors(dt);
    if (this.bike) this._bikeBody(s);
    else {
      this.body.rotation.set(-s.pitch, 0, s.roll, 'YXZ');
      this.body.position.y = 0;
    }
    this._syncWheels(s);
    if (dt > 0 && this.grime) soil(this.grime.uDirt.value, dt, Math.sqrt(s.vx * s.vx + s.vz * s.vz) || 0, s.soft || 0, env?.wetness || 0, env?.rain || 0);
    if (camPos && ((this._sn = (this._sn | 0) + 1) & 15) === 1) this._small(camPos, s);
    if (this.dentable && !this.bodyParts && this._sn > 120) this._dentParts();   // (its own copy of the bodywork made beforehand: at the first hit it held up the very picture of the crash)
    // distance LOD
    if (this.lod1 && camPos) {
      const d = Math.hypot(camPos.x - s.x, camPos.z - s.z);
      const far = d > (this.opts.lodDistance || 60);
      if (far !== this.isFar) {
        this.isFar = far; this.lod0.visible = !far; this.lod1.visible = far;
        for (const w of this.wheels) {
          if (w.lods) { for (const g of w.lods[0]) g.visible = !far; for (const g of w.lods[1]) g.visible = far; }
        }
      }
      // wheels vanish only when the car is truly far away (checked every frame, not just when the LOD flips)
      const wOn = d < 250;
      if (wOn !== this._wheelsOn) { this._wheelsOn = wOn; for (const w of this.wheels) w.pivot.visible = wOn; }
    }
    // lights
    const night = env?.night ?? 1;
    this.night = night;
    if (this.plates) plateLamp(night > 0.35 ? 1 : 0);
    // (the driver's own choice, if they've made one: lampMode 'high' or 'off')
    const high = this.lampMode === 'high', hOn = high || (this.lampMode !== 'off' && (night > 0.35 || (env?.rain > 0.5)));
    const braking = s.brake > 0.1 && Math.abs(s.speed) > 0.5;
    this.brake = lerp(this.brake, braking ? 1 : 0, 0.4);
    const m = this.mats;
    // other drivers' lamp lenses glow less than the player's own (oncoming glare)
    for (let i = 0; i < this.headMats.length; i++) this.headMats[i].emissiveIntensity = hOn ? (this.opts.headlights ? 3.2 : 1.8) * (high ? 1.7 : 1) : this.lampDay;
    for (let i = 0; i < this.tailMats.length; i++) this.tailMats[i].emissiveIntensity = (hOn ? 1.4 : 0.04) + this.brake * (hOn ? 4 : 1.6);
    if (this.lampHead.length) { const k = (this.opts.headlights ? 2.4 : 1.7) * (high ? 1.5 : 1); for (const q of this.lampHead) { q.mesh.visible = hOn && !this.lightsBroken[q.right ? 1 : 0]; q.mesh.material.color.setRGB(k, k * 0.95, k * 0.84); } }
    if (this.lampTail.length) { const k = (hOn ? 0.75 : 0) + this.brake * 2.1; for (const q of this.lampTail) { q.mesh.visible = k > 0.03; q.mesh.material.color.setRGB(k, k * 0.07, k * 0.045); } }
    // lamp flares: only when the lamp faces the viewer, sized by distance (no giant blobs up close)
    let facing = 1, dist = 20;
    if (camPos) {
      const dx = camPos.x - s.x, dz = camPos.z - s.z;
      dist = Math.hypot(dx, dz) || 1;
      facing = (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / dist; // +1 = camera in front of the car
    }
    const headK = clamp((facing - 0.05) / 0.6, 0, 1), tailK = clamp((-facing - 0.05) / 0.6, 0, 1);
    const fsize = clamp(0.25 + dist * 0.018, 0.25, 1.6);
    for (let i = 0; i < this.headFlares.length; i++) {
      const f = this.headFlares[i];
      f.visible = hOn && !this.lightsBroken[i] && headK > 0.01;
      f.material.opacity = headK * 0.6;
      f.scale.setScalar(Math.min(fsize, 1.2));
    }
    for (const f of this.tailFlares) {
      const on = hOn || this.brake > 0.1;
      f.visible = on && tailK > 0.01;
      // in daylight a brake lamp reads as a lit lens, not a glowing halo
      f.material.opacity = tailK * (0.45 + this.brake * 0.55) * (hOn ? 1 : 0.3);
      f.scale.setScalar(fsize * (0.55 + this.brake * 0.4) * (hOn ? 1 : 0.6));
    }
    this.beam.visible = hOn && !(this.lightsBroken[0] && this.lightsBroken[1]); if (this.beam.visible) lightRoad(this.beam.material);
    this.beam.material.opacity = (this.spots.length ? 0.42 : 0.65) * Math.min(1, night * 1.2) * (this.lightsBroken[0] || this.lightsBroken[1] ? 0.5 : 1);
    // (with no real lamps it's all their light there is: laid on the road ahead, not flat through a rise in it)
    if (this.beam.visible && this.ground) {
      const P = this.beam.geometry.attributes.position, h = beamRows(this._beamH ||= {}, BEAM_ROWS, 1.8, 34 / (BEAM_ROWS - 1), s.x, s.y, s.z, Math.sin(s.yaw), Math.cos(s.yaw), this.ground);
      const Q = this.beam.geometry.attributes.color, K = beamShare(this._beamH, BEAM_ROWS, 1.8, 34 / (BEAM_ROWS - 1), s.x, s.z, Math.sin(s.yaw), Math.cos(s.yaw), 6, this.beam.material);
      for (let k = 0; k < BEAM_ROWS; k++) { P.array[k * 6 + 1] = P.array[k * 6 + 4] = h[k] + 0.06; for (let i = 0; i < 6; i++) Q.array[k * 6 + i] = K[k]; }
      P.needsUpdate = Q.needsUpdate = true;
    }
    // seen from in front, the beams' specular glare off the asphalt blows the image out (real low beams
    // are cut off to protect oncoming drivers): dim the spotlights as the camera moves ahead of the car
    // (and at dusk, with the sky still bright and the eye not yet used to the dark, they show far less than at night)
    const glare = (1 - 0.7 * clamp((facing - 0.2) / 0.6, 0, 1)) * (0.4 + 0.6 * clamp((night - 0.4) / 0.45, 0, 1));
    for (let i = 0; i < this.spots.length; i++) {
      const sp = this.spots[i];
      // on/off by intensity, never by visibility (a changing light count recompiles every shader)
      const on = hOn && !this.lightsBroken[this.spots.length === 1 ? 0 : i];
      sp.userData.base ??= sp.intensity;
      sp.intensity = on ? sp.userData.base * glare * (high ? 1.6 : 1) : 0;
      if (high !== !!sp.userData.high) { const u = sp.userData; u.dist ??= sp.distance; u.ty ??= sp.target.position.y; u.high = high; sp.distance = u.dist * (high ? 1.8 : 1); sp.target.position.y = u.ty + (high ? 1.1 : 0); }   // (main beam: further, and up)
    }
    if (this.signal || this.signalOn) this._signals(dt, s, facing, dist);
    // nitro flames
    this.nitro = lerp(this.nitro, s.nitroActive ? 1 : 0, 0.3);
    for (const f of this.flames) {
      f.visible = this.nitro > 0.05;
      const flick = 0.7 + Math.random() * 0.6;
      f.scale.set(this.nitro * flick, this.nitro * flick, this.nitro * (0.8 + Math.random() * 0.8));
    }
    // blob shadow follows ground
    this.blob.position.y = 0.03 - (s.y - (s.groundY ?? s.y));
    this.blob.material.opacity = s.onGround ? 0.8 : clamp(0.8 - (s.y - (s.groundY ?? s.y)) * 0.3, 0.1, 0.8);
    for (let i = 0; i < this.contacts.length; i++) {
      const c = this.contacts[i], w = this.wheels[i];
      c.visible = s.onGround !== false && !(this.bike && i === 0 && (s.wheelie || 0) > 0.05);
      c.position.y = 0.02 + (this.bike ? -(s.y - (s.groundY ?? s.y)) : (s.wheelOff?.[i] || 0));
    }
    // police light bar
    if (this.police) {
      const p = this.police;
      p.t += dt;
      const on = this.sirenOn;
      const phase = Math.floor(p.t * 7) % 4;
      const redOn = on && (phase === 0 || phase === 2), blueOn = on && (phase === 1 || phase === 3);
      // right next to the camera the lamps themselves would bloom over the whole screen: dim them up close
      const near = clamp((dist - 3) / 14, 0.08, 1);
      if (m.lightbar_red) m.lightbar_red.emissiveIntensity = redOn ? 4 * near : 0.2;
      if (m.lightbar_blue) m.lightbar_blue.emissiveIntensity = blueOn ? 4 * near : 0.2;
      if (p.bar) { p.bar[0].emissiveIntensity = redOn ? 3 * near : 0.05; p.bar[1].emissiveIntensity = blueOn ? 3 * near : 0.05; }
      // the flash halo grows with distance (readable far off) but stays small right behind you,
      // where a metres-wide additive sprite would white out the road
      const pk = clamp(0.3 + dist * 0.035, 0.3, 2.2) * (0.9 + Math.random() * 0.2);
      const po = clamp(dist / 30, 0.25, 0.85);
      for (const sp of p.red) { sp.visible = redOn; sp.scale.setScalar(pk); sp.material.opacity = po; }
      for (const sp of p.blue) { sp.visible = blueOn; sp.scale.setScalar(pk); sp.material.opacity = po; }
      p.redOn = redOn; p.blueOn = blueOn;
    }
  }

  // bike attitude: lean about the tyre contact line, wheelie about the rear contact patch (stoppie about
  // the front); a riderless bike at rest leans over onto its side stand
  _bikeBody(s) {
    const parked = !this.riderOn && !s.down && Math.abs(s.speed || 0) < 0.4;
    this.stand = lerp(this.stand || 0, parked ? 1 : 0, 0.15);
    // stopped with a rider: the bike rests leaning a little onto the rider's planted left foot (-roll = left, like the side stand)
    const footDown = this.riderOn && Math.abs(s.speed || 0) < 1.1 ? 1 : 0;
    this.footLean = lerp(this.footLean || 0, footDown, 0.08);
    const roll = lerp(s.roll - this.footLean * 0.09, -0.2, this.stand);
    // the bike lies along the road (the two wheels' ground, about its middle), with the dive or squat of its springs; a
    // wheelie turns it about the back tyre's foot, a stoppie about the front one's. (It was all one angle about a wheel's
    // foot at the middle's height: on a slope the whole bike hung as much as 15 cm above the road)
    const wh = s.wheelie || 0, base = s.pitch - wh;
    const pz = this.wheels.find((w) => w.id === (wh >= 0 ? 'R' : 'F'))?.pivot.position.z ?? (wh >= 0 ? -0.7 : 0.7);
    _qa.setFromAxisAngle(_az, roll);
    _qb.setFromAxisAngle(_ax, -wh);
    _pv.set(0, 0, pz).applyQuaternion(_qb).multiplyScalar(-1).add(_pp.set(0, 0, pz));
    _qb.premultiply(_qc.setFromAxisAngle(_ax, -base)); _pv.applyQuaternion(_qc).applyQuaternion(_qa);
    this.body.position.copy(_pv);
    // lying on its side: rest on the bars, pegs and bodywork, not sunk through the ground
    if (Math.abs(roll) > 0.9) this.body.position.y += Math.min(1, (Math.abs(roll) - 0.9) / 0.52) * 0.22;
    this.body.quaternion.copy(_qa).multiply(_qb);
    this.rider?.update((s.speed || 0) * 3.6, this._dt || 0.016, s.roll || 0);
  }

  dispose() {
    this._oldInside?.(); this._room?.dispose(); this._room = null;
    this.rider?.dispose();
    this.group.removeFromParent();
    for (const part of this.bodyParts || []) part.own.dispose();
    // and the rest of its own: the headlight beam, exhaust flames, shadow blob (its canvas too), tyre shadows, light
    // bar, the rims' and tyres' paints - left on the GPU for every police car, responder, rival or story car gone.
    // Not what's shared: the library model's shapes, paints and pictures, and the module's own
    const keep = new Set([...Object.values(_words), ...Object.values(_barGeo || {})]);
    this.lib?.cars?.[this.carId]?.traverse((o) => { if (o.geometry) keep.add(o.geometry); for (const m of [].concat(o.material || [])) { keep.add(m); for (const v of Object.values(m)) if (v?.isTexture) keep.add(v); } });
    if (carEnv.tex) keep.add(carEnv.tex);   // (the surroundings every car reflects)
    const geos = new Set(), mats = new Set(Object.values(this.mats)), texs = new Set();
    for (const m of mats) { if (keep.has(m)) continue; for (const v of Object.values(m)) if (v?.isTexture && !keep.has(v) && !v.userData?.shared) texs.add(v); }
    for (const root of [this.group, this.lod0, this.lod1]) root?.traverse((o) => {
      if (o.geometry && !keep.has(o.geometry) && !o.geometry.userData?.shared) geos.add(o.geometry);
      for (const m of [].concat(o.material || [])) {
        if (!m || keep.has(m) || m.userData?.shared) continue;
        mats.add(m);
        for (const v of Object.values(m)) if (v?.isTexture && !keep.has(v) && !v.userData?.shared) texs.add(v);
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) { carEnv.release(m); m.dispose(); }
    for (const t of texs) t.dispose();
  }
}
