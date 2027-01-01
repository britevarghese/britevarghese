// TrafficRenderer: draws all civilian vehicles with InstancedMeshes — per vehicle type and LOD,
// one draw call per material (paint uses per-instance color), plus instanced wheels and
// instanced light glows / headlight ground beams. Never hundreds of individual car objects.
import { seatWheel } from '../vehicles/WheelSeat.js';
import { VIEW } from '../renderer/ViewCull.js';
import { BEHIND } from '../renderer/Behind.js';
import * as THREE from 'three';
import { TrafficPlates } from '../vehicles/Plates.js';
import { TrafficNames } from '../vehicles/Names.js';
import { WHEEL_IDS } from '../vehicles/Axles.js';
import { TRAFFIC_MODELS } from '../vehicles/VehicleCatalog.js';
import { Near } from '../core/Near.js';
import { beamRows, beamShare, beamsTurn, lightRoad } from '../renderer/GroundBeam.js';
import { lampsOf, lampMaterial, LAMP_POINTS, LAMP_INDEX, LAMP_UV } from '../vehicles/Lamps.js';
import { radialGlow, roadBeam, carPaintTexture, headlightTextures, taillightTextures } from '../renderer/Textures.js';
import { clamp } from '../core/util.js';
import { person } from '../player/People.js';
import { riderMaterial, riderSkin } from '../player/Folk.js';
import { REF, lin } from '../player/PeoplePaint.js';
import { dressCarMaterial, cloneCarMaterial, carEnv } from '../vehicles/CarMaterials.js';
import { addGrime, usual } from '../vehicles/Grime.js';
import { takesPaint, splitPaint, plainPaint, asPaint } from '../vehicles/Repaint.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pack } from './Pack.js';

const LAMPS_LIT = 200;   // (lamps with their glass alight at once, the nearest vehicles')
const BEAMS = 96, BEAM_ROWS = 5, BEAM_DZ = 5;   // the headlights' light on the road: 20 m of it from the lamps on, 7 m wide
const _m = new THREE.Matrix4(), _u = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const _w = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _wsp = new THREE.Quaternion(), _wq2 = new THREE.Quaternion(), _X1 = new THREE.Vector3(1, 0, 0);
// who rides what: [sex, which of the off-road game's people (false: made from parts), age]. A scooty is what most women in Kerala ride; the geared bikes are the men's
// What hangs from somebody sitting still on a bike - a churidar's long skirt, a plait - on the bones player/Sway.js moves on the living: each goes with the thigh it lies on, the hips, the back
function hangSeated(sk, names) {
  if (!names || !sk.bones.some((b, i) => !b || HANGS.test(names[i]))) return; const at = (n) => sk.bones.findIndex((b, i) => b && names[i].replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, '') === n), M = {}; for (const n of ['Hips', 'LeftUpLeg', 'RightUpLeg', 'Spine2', 'Neck', 'Head']) { const i = at(n); if (i >= 0) M[n] = new THREE.Matrix4().multiplyMatrices(sk.bones[i].matrixWorld, sk.boneInverses[i]); }
  if (!M.Hips) return; const mix = (L) => { const o = new THREE.Matrix4(), e = o.elements; e.fill(0); let t = 0; for (const [n, w] of L) if (M[n] && w > 0) { t += w; for (let k = 0; k < 16; k++) e[k] += M[n].elements[k] * w; } for (let k = 0; k < 16; k++) e[k] /= t || 1; return o; };
  names.forEach((n, i) => { const q = HANGS.exec(n); if (!q) return; const b = (sk.bones[i] ||= new THREE.Bone()); b.name = n; let L; const k = +n.slice(-1);
    if (q[1] === 'Sk') { const a = parseInt(n[2], 16) / 12 * Math.PI * 2, x = Math.sin(a), f = Math.cos(a), leg = [0.45, 0.85, 1, 1][k] * (f < -0.5 ? 0.35 : 1), l = Math.min(1, Math.max(0, 0.5 + x * 0.9)); L = [['Hips', 1 - leg], ['LeftUpLeg', leg * l], ['RightUpLeg', leg * (1 - l)]]; }
    else L = q[1] === 'Pl' ? (k < 2 ? [['Head', 0.4], ['Neck', 0.6]] : k < 3 ? [['Neck', 0.4], ['Spine2', 0.6]] : [['Spine2', 1]]) : q[1] === 'Hr' ? [['Head', k ? 0.35 : 0.7], ['Neck', k ? 0.65 : 0.3]] : [['Spine2', 1]];
    b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.matrixWorld.copy(mix(L)).multiply(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()); });
}
const HANGS = /^(Sk|Pl|Hr|Pa)[0-9a-b]+$/;
const RIDERS = {
  scooty: [['f', false, 26], ['m', 'clerk', 30], ['f', 'hijab', 29], ['f', false, 41], ['m', 'uncle', 50]],
  scooter: [['m', 'uncle', 47], ['f', false, 34], ['m', 'clerk', 28], ['m', 'uncle', 58]],
  other: [['m', 'clerk', 24], ['m', 'uncle', 31], ['m', 'clerk', 38], ['m', 'uncle', 45]],
};
const PILLIONS = { scooty: [['f', false, 24], ['f', 'hijab', 36]], scooter: [['f', false, 38]], commuter: [['f', false, 29], ['m', 'clerk', 24]], streetbike: [['m', 'clerk', 21]], bullet: [['f', false, 27]] };
const SX_BIKE = [0], SX_CAR = [1, -1], POSES = ['stop', 'ride'];

function splitGroups(geo) {
  if (!geo.groups.length) return [{ materialIndex: 0, geo }];
  return geo.groups.map((g) => {
    const n = new THREE.BufferGeometry();
    for (const [k, v] of Object.entries(geo.attributes)) n.setAttribute(k, v);
    n.setIndex(new THREE.BufferAttribute(geo.index.array.slice(g.start, g.start + g.count), 1));
    return { materialIndex: g.materialIndex, geo: n };
  });
}

function letGo() { this.array = null; }
// the dark under a vehicle: a soft patch, darkest in the middle, square-ish as a car is
function underCar() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), I = g.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x - 31.5) / 32, v = Math.abs(y - 31.5) / 32, f = (q) => { const k = Math.min(1, Math.max(0, (1 - q) / 0.42)); return k * k * (3 - 2 * k); }; I.data[(y * 64 + x) * 4 + 3] = 235 * f(u) * f(v); } g.putImageData(I, 0, 0); return new THREE.CanvasTexture(c);
}
import { Riders } from './Riders.js';
export class TrafficRenderer {
  constructor(scene, lib, types, maxPerType = 40, warm = null) {
    this.scene = scene; this.warm = warm;
    this.types = {};
    this._typesN = 0; this._typesV = -1;   // (bumped as a type or its riders come in: the lists in _lists made again)
    this.max = maxPerType; this.oneAt = 46;   // (m: from here on a vehicle is one draw, _oneDraw)
    const W = lib.wheels;
    const tireGeo = W.getObjectByName('tire_lod1')?.geometry || W.getObjectByName('tire').geometry;
    const rimGeo = W.getObjectByName('rim_4').geometry;
    const tireMat = W.getObjectByName('tire').material;
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9ea4, metalness: 0.9, roughness: 0.35 });
    this.shared = {
      paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1, vertexColors: true }),
      glass: new THREE.MeshStandardMaterial({ color: 0x0a0e12, metalness: 0.5, roughness: 0.14, envMapIntensity: 1.1 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.7 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 1, roughness: 0.15 }),
      head: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, map: headlightTextures().emissiveMap }),
      tail: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, map: taillightTextures().emissiveMap }),
    };
    for (const m of [rimMat, this.shared.paint, this.shared.glass, this.shared.dark, this.shared.chrome]) carEnv.use(m);
    this.lib = lib; this.maxPerType = maxPerType;
    // (the types' models are made ready a few milliseconds at a time, between frames: all seventeen at once froze the
    // game for seconds when the models finished loading mid-drive, and one big model alone for up to a second.
    // Traffic uses a type once it is ready)
    this._queue = []; this._job = null;
    for (const type of types) this.queueType(type);
    const cap = maxPerType * types.length * 4;
    this.near = new Near();   // (every copy drawn here is placed anew each frame, from an origin near the camera)
    this.tires = this.near.add(new THREE.InstancedMesh(tireGeo, tireMat, cap));
    this.rims = this.near.add(new THREE.InstancedMesh(rimGeo, rimMat, cap));
    for (const m of [this.tires, this.rims]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
    const gcap = maxPerType * types.length * 2;
    const quad = new THREE.PlaneGeometry(1, 1);
    this.headGlow = this.near.add(new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ map: radialGlow('rgba(255,250,235,1)', 'rgba(220,230,255,0.3)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), gcap));
    this.tailGlow = this.near.add(new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ map: radialGlow('rgba(255,60,50,1)', 'rgba(255,20,20,0.3)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), gcap));
    // indicators: an amber lamp at each corner of the side a car is turning to, flashing
    // indicators: an amber lamp at each corner of the side a car is turning to, flashing
    this.indGlow = this.near.add(new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ map: radialGlow('rgba(255,190,70,1)', 'rgba(255,120,0,0.4)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 128));
    this.tailGlow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(gcap * 3), 3);
    this.headGlow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(gcap * 3), 3);
    // the light on the road ahead of each (see GroundBeam): all of them one mesh, laid on the road afresh every frame,
    // by the camera (this far from the map's corner a 32-bit position is good to a centimetre and a half)
    const bg = new THREE.BufferGeometry(), nv = BEAM_ROWS * 2, uv = new Float32Array(BEAMS * nv * 2), ix = [];
    for (let b = 0; b < BEAMS; b++) for (let k = 0; k < BEAM_ROWS; k++) {
      const v = b * nv + k * 2;
      uv.set([0, 1 - k / (BEAM_ROWS - 1), 1, 1 - k / (BEAM_ROWS - 1)], v * 2);
      if (k) ix.push(v - 2, v, v - 1, v - 1, v, v + 1);
    }
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BEAMS * nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(BEAMS * nv * 3), 3).setUsage(THREE.DynamicDrawUsage));   // (each row's share: beamShare)
    bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); bg.setIndex(ix); bg.setDrawRange(0, 0);
    this.ground = null;   // (x, z, y) -> the road's height there: the game's to give
    this.beams = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: roadBeam(), color: 0xfff0d8, vertexColors: true, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6 }));
    this.beams.frustumCulled = false; this.beams.renderOrder = 5; this.beams.visible = false; scene.add(this.beams);
    // the glass of everybody's lamps, alight: a patch on the bodywork over each (vehicles/Lamps.js), all of them one mesh
    { const lg = new THREE.BufferGeometry(), U = new Float32Array(LAMPS_LIT * LAMP_POINTS * 2), I = []; for (let q = 0; q < LAMPS_LIT; q++) { U.set(LAMP_UV, q * LAMP_POINTS * 2); for (const i of LAMP_INDEX) I.push(i + q * LAMP_POINTS); }
      for (const k of ['position', 'color']) lg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(LAMPS_LIT * LAMP_POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); lg.setIndex(I); lg.setDrawRange(0, 0);
      this.lit = new THREE.Mesh(lg, lampMaterial(true)); this.lit.name = 'trafficLamps'; this.lit.frustumCulled = false; this.lit.renderOrder = 4; this.lit.visible = false; scene.add(this.lit); }
    // under each vehicle its patch of shade (on Low the sun's shadows stand still, and no car in the traffic had any: they seemed to float), all of them in one draw
    this.under = this.near.add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshBasicMaterial({ map: underCar(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, opacity: 0.62 }), 160)); this.under.count = 0; this.under.frustumCulled = false; this.under.renderOrder = 1; scene.add(this.under);
    this.plates = new TrafficPlates(scene, 96, this.near);
    this.names = types.some((t) => TRAFFIC_MODELS[t]?.id.startsWith('kl_')) ? new TrafficNames(scene, 96, this.near) : null;
    for (const m of [this.headGlow, this.tailGlow, this.indGlow]) { m.count = 0; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
  }

  queueType(type) {
    if (this.types[type] || this._queue.includes(type) || this._job?.type === type || this._wt?.has(type)) return;
    this._queue.push(type); this._schedule();
  }

  // (when the page is idle too: in the menu, or time to spare between frames)
  _schedule() {
    if (this._idle || (!this._queue.length && !this._job)) return;
    const go = (ms) => { this._idle = null; this._pump(ms); this._schedule(); };
    this._idle = typeof requestIdleCallback === 'function'
      ? requestIdleCallback((d) => go(Math.min(8, Math.max(3, d.timeRemaining()))), { timeout: 250 })
      : setTimeout(() => go(4), 16);
  }

  _pump(ms) {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (!this._job) {
        const type = this._queue.shift(); if (!type) return;
        if (!this.types[type]) this._job = { type, it: this._typeSteps(type) };
        continue;
      }
      const r = this._job.it.next();
      if (r.done) { const t = this._job.type; this._job = null; if (r.value) this._ready(t, r.value); }
    }
  }

  // a type is used once its shaders are compiled too (in the background: see Game.warm); until then its meshes
  // stay hidden and empty
  _ready(type, entry) {
    const meshes = []; for (const L of entry.lods) for (const v of Object.values(L)) { const m = v?.mesh || v; if (m?.isMesh) meshes.push(m); }
    const done = () => { this._wt.delete(type); entry.key = this.lib.modelOf?.[type]?.key || type; this.types[type] = entry; this._typesN++; this._attachRider(type); };
    (this._wt ||= new Set()).add(type);
    this._warmAll(meshes).then(() => this.send?.(meshes)).then(done, done);
  }

  _warmAll(meshes) {
    if (!this.warm || !meshes.length) return Promise.resolve();
    return Promise.resolve(this.warm({ traverse: (cb) => { for (const m of meshes) m.traverse(cb); }, traverseVisible() {} })).catch(() => {});
  }

  // a vehicle type whose model has loaded, made ready at once (types can arrive after the renderer was created)
  addType(type) {
    if (this.types[type]) return;
    const it = this._typeSteps(type);
    let r; while (!(r = it.next()).done);
    if (r.value) { r.value.key = this.lib.modelOf?.[type]?.key || type; this.types[type] = r.value; this._typesN++; this._attachRider(type); }
  }

  *_typeSteps(type) {
    const lib = this.lib, maxPerType = this.maxPerType, scene = this.scene;
    const src = lib.cars[type];
    if (!src) return null;
    if (lib.modelOf?.[type]?.imported) return yield* this._importSteps(scene, src, lib.manifest?.cars?.[lib.modelOf[type].key], maxPerType, type);
    const entry = { lods: [], wheels: [] };
    for (const lodName of ['lod0', 'lod1']) {
      const root = src.getObjectByName(lodName);
      if (!root) continue;
      const parts = { paint: [], glass: [], dark: [], chrome: [], head: [], tail: [] };
      root.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const { materialIndex, geo } of splitGroups(o.geometry)) {
          const name = mats[materialIndex]?.name || mats[0].name;
          const key = { paint: 'paint', glass: 'glass', trim: 'dark', under: 'dark', chrome: 'chrome', headlight: 'head', taillight: 'tail', interior: 'dark', carbon: 'dark' }[name] || 'dark';
          parts[key].push(geo);
        }
      });
      const meshes = {};
      if (!entry.paintMat) {
        entry.paintMat = carEnv.use(this.shared.paint.clone());
        const t = carPaintTexture(0, '#ffffff', '#111111', lib.manifest?.cars?.[type]?.panels);
        entry.paintMat.map = t.map; entry.paintMat.normalMap = t.normalMap; entry.paintMat.normalScale = new THREE.Vector2(0.35, 0.35);
      }
      for (const [k, list] of Object.entries(parts)) {
        if (!list.length) continue;
        const geo = list.length === 1 ? list[0] : mergeIndexed(list);
        const mesh = this.near.add(new THREE.InstancedMesh(geo, k === 'paint' ? entry.paintMat : this.shared[k], maxPerType));
        mesh.count = 0; mesh.frustumCulled = false;
        mesh.castShadow = k === 'paint' && lodName === 'lod0'; mesh.receiveShadow = false;
        if (k === 'paint' || k === 'head' || k === 'tail') mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxPerType * 3), 3);
        scene.add(mesh);
        meshes[k] = mesh;
      }
      entry.lods.push(meshes);
    }
    // wheel positions from markers
    const lod0 = src.getObjectByName('lod0');
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const mk = lod0.getObjectByName('wheel_' + id);
      if (mk) entry.wheels.push({ id, pos: mk.position.clone(), side: mk.position.x >= 0 ? 1 : -1 });
    }
    const man = lib.manifest?.cars?.[type];
    entry.wheelR = man?.wheels?.[0]?.r || 0.34; entry.wheelW = man?.wheels?.[0]?.w || 0.25;
    const hl = lod0.getObjectByName('light_head_L')?.position, tl = lod0.getObjectByName('light_tail_L')?.position;
    entry.head = hl ? hl.clone() : new THREE.Vector3(0.7, 0.7, 2.2);
    entry.tail = tl ? tl.clone() : new THREE.Vector3(0.7, 0.8, -2.2);
    entry.length = man?.length || 4.6;
    return entry;
  }

  // Riders for the two-wheelers: casual characters posed onto each bike's seat, bars and footrests (the player's
  // rider IK), wearing a helmet, baked once into static geometry and drawn instanced with the bikes.
  // (a bike type made ready after the people loaded gets its riders then: see _pump)
  attachRiders(humans, SkinnedRider, bikes) {
    if (this._riderSrc || !humans?.ready) return;
    this._riderSrc = { humans, SkinnedRider, bikes };
    this.riders ||= {};
    for (const type of Object.keys(bikes)) this._attachRider(type);
  }

  _attachRider(type) {
    const S = this._riderSrc;
    if (!S || type in this.riders || this._rw?.has(type)) return;
    const { humans, SkinnedRider, bikes } = S;
    const HELMETS = [0x1a1a1a, 0x24262a, 0xe8e8e8, 0xb01818, 0x1a3a8a, 0xd8b020, 0x2a6a3a, 0x6a6e74, 0x7a1f2b, 0x3a88b0, 0xd87030];   // (each rider's helmet is shaped to its own head: _helmet)
    {
      const cfg = bikes[type], T = this.types[type];
      if (!cfg || !T || !T.hubs) return;
      const zF = T.hubs.find((h) => h.id === 'F')?.pos.z ?? 0.65, zR = T.hubs.find((h) => h.id === 'R')?.pos.z ?? -0.65;
      const variants = [], pillions = [];
      // Four or five bodies a type (faces, builds and cuts of clothes; on a scooty most of them women), all in white: the skin, the shirt, the trousers and the helmet of whoever rides each bike are coloured as it's
      // drawn (see riderOf). And who sits behind: a hand's breadth off the rider's back, feet on their own pegs, hands at the rider's sides
      const FRONT = RIDERS[type] || RIDERS.other, BEHIND = PILLIONS[type] || []; (this._rw ||= new Set()).add(type);
      const people = Array.from({ length: FRONT.length + BEHIND.length }, (_, v) => {
        const behind = v >= FRONT.length, [sex, folk, age] = behind ? BEHIND[v - FRONT.length] : FRONT[v], lady = sex === 'f';
        // (the off-road game's people where they're about: Folk.js; on a scooter one of the women in a churidar, one in a headscarf)
        const P = person(type.length * 1000 + v * 77 + 5, { ...humans.place, sex, age, rigs: { woman: 'girl' }, folk });
        if (P.folk) { P.glasses = false; P.wears = { head: null, scarf: null, glasses: null }; P.top.kind = 'shirt'; P.top.pat = 'plain'; P.uniform = true; P.beard = v ? 'thick' : 'none'; P.low = P.low.kind === 'robe' ? P.low : { kind: 'trousers', c: 0xffffff, pat: 'plain' }; } else {
        P.top.c = 0xffffff; P.top.pat = 'plain'; P.low = { kind: P.sex === 'm' ? 'trousers' : 'leggings', c: 0xffffff, pat: 'plain' }; P.untucked = false; P.bare = !lady; P.glasses = false; P.mark = null; if (lady) { P.top.kind = 'kurta'; P.top.len = 0.35 + (v % 3) * 0.2; P.uniform = false; P.do = v % 2 ? 'plait' : 'loose'; if (folk === false) P.do = 'plait'; } }
        return P;
      });
      // (painted on the side first, and then a body at a time, a few pictures apart: five to seven of them in one go were a second)
      const one = (v) => {
        const behind = v >= FRONT.length, P = people[v], h = humans.create(P, { shadow: false });
        if (!h) return false;
        h.sex = P.sex; const base = h.worn?.folk ? humans.folk.base.get(P.folk) : null;
        // the character's bones under the rider IK (same Mixamo-style names as the rider model)
        const wb = zF - zR, hz = zR + cfg.pose.hipZ * wb, back = 0.35, seat = cfg.seat + (cfg.up ?? 0.05), pose = behind ? { ...cfg.pose, hipZ: cfg.pose.hipZ - back / wb, torso: 1.5, tuck: 1.45, pegBack: -0.02, pegY: Math.min(0.32, cfg.pose.pegY + 0.08), pegW: 0.21, grips: [1, -1].map((s) => [[0.2 * s, seat + 0.2, hz - 0.07], [s, -0.3, -0.25]]) } : cfg.pose;
        const r = new SkinnedRider({ zF, zR, seat: behind ? seat : cfg.seat, style: 'sport', rider: pose }, false, h.root);
        r.sex = P.sex; h.root.traverse((o) => { if (o.isSkinnedMesh) r.names ||= o.skeleton.bones.map((b) => b.name); });
        // two poses: riding (feet on the pegs) and stopped (the left foot down on the road)
        const both = {};
        for (const pose of ['ride', 'stop']) {
          if (pose === 'stop') { if (behind) { both.stop = both.ride; break; } r.pose(0, { down: 1, paddle: null }); }
          r.model.updateMatrixWorld(true);
          both[pose] = this._bakeRider(r, base);
        }
        const parts = both; parts.sex = h.sex; parts.base = base;
        (behind ? pillions : variants).push(parts);
        h.dispose?.(); return true;
      };
      // (drawn once their shaders are compiled: see _ready)
      // (the table holds only riders ready to draw: update() walks every entry)
      const end = () => { if (!variants.length) this._rw.delete(type); else this._warmAll([...variants, ...pillions].flatMap((v) => [v.ride, v.stop].flat()).filter((m) => m?.isMesh)).then(() => { this._rw.delete(type); this.riders[type] = { variants, HELMETS, behind: pillions.length ? { variants: pillions, HELMETS } : null }; this._typesN++; }); }, next = (v) => { let on = false; try { on = one(v); } catch (e) { console.warn('[Traffic] a rider', type, e); } if (on && v + 1 < people.length) setTimeout(next, 60, v + 1); else end(); };
      Promise.all(people.map((P) => Promise.resolve(humans.wardrobe.ready(P)).catch(() => {}))).then(() => next(0));
    }
  }

  // who rides this bike: somebody of their own, the same one as long as it's about ({ who, the colours, the body }). By
  // the bike's number, not the car itself: a replay's are new ones every frame
  _rider(c, RD) {
    const M = (this._who ||= new Map());
    // (played together, another's game runs the traffic by turns, and its scooter 12 isn't our motorbike 12: somebody new. Whoever sat on the one had a body the other has none of, and the whole street stopped)
    let r = M.get(c.id); if (r && r.on !== c.type) { this._riderSrc.humans.census.gone(r.who); if (r.with) this._riderSrc.humans.census.gone(r.with.who); r = null; } if (!r) { M.set(c.id, r = this._somebody(RD, c.drv?.sex ?? 'm', c.drv?.age)); r.on = c.type; }
    r.seen = this.tick;
    // (dressed beforehand, near you: knocked off or pulled off it, they're a person at once)
    if (c.dist < 45 && !r.who.made && !r.who.making) { const W = this._riderSrc.humans.wardrobe; if (W && (W._jobs?.size || 0) < 2) W.ready(r.who); }
    return r;
  }
  _somebody(RD, sex, age) {
    { let r;
      const H = this._riderSrc.humans, who = H.someone({ sex, age }), t = who.tone, L = (i) => lin(t[i]);
      const V0 = RD.variants.map((v, i) => i).filter((i) => RD.variants[i].sex === sex), V1 = V0.filter((i) => (sex === 'f' ? (RD.variants[i].base?.k === 'hijab') === (who.scarf !== undefined) : RD.variants[i].base?.k === who.folk)), V = V1.length ? V1 : V0, col = (h) => new THREE.Color(h);
      r = { who, body: V.length ? V[who.skinR % V.length] : 0, face: new THREE.Color(L(0) / lin(REF[0]), L(1) / lin(REF[1]), L(2) / lin(REF[2])), skin: new THREE.Color(L(0) * 0.92, L(1) * 0.9, L(2) * 0.88), top: col(who.top.c), low: col(who.low.kind === 'mundu' || who.low.kind === 'saree' ? 0x2a2e38 : who.low.c), helmet: col(RD.HELMETS[(who.skinR >> 4) % RD.HELMETS.length]) };
      return r;
    }
  }
  // (whoever sits behind them, if anybody does: grown-ups only, a bike can be knocked over)
  _behind(c, RD, r) { if (!c.drv?.with) return null; return (r.with ||= this._somebody(RD, c.drv.with, Math.max(20, (c.drv.age || 30) + (c.id % 9) - 5))); }
  // (the rider's thrown off, or pulled off by a thief: on foot from now on, whoever they are)
  riderOf(c, both = false) { const r = this._who?.get(c?.id); if (!r) return null; this._who.delete(c.id); return both ? [r.who, r.with?.who].filter(Boolean) : r.who; }

  // An open-face helmet shaped to the rider's head: the shell over the top and down the back (the face open), a peak
  // over the brow and a smoked visor strip, turned with the head (the Head -> HeadTop bone gives its size and tilt)
  _helmet(r) {
    let topB = null; r.model.traverse((o) => { if (!topB && /HeadTop_End$/i.test(o.name)) topB = o; });
    const head = new THREE.Vector3(), top = new THREE.Vector3();
    r.bones.Head.getWorldPosition(head);
    if (topB) topB.getWorldPosition(top); else top.copy(head).add(new THREE.Vector3(0, 0.2, 0));
    const up = top.clone().sub(head), L = up.length(); up.normalize();
    const fwd = new THREE.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize(), right = new THREE.Vector3().crossVectors(up, fwd).normalize();
    const R = Math.min(0.15, Math.max(0.11, L * 0.62)), centre = head.clone().addScaledVector(up, L * 0.52).addScaledVector(fwd, -0.01);
    const M = new THREE.Matrix4().makeBasis(right, up, fwd).setPosition(centre);
    const tilt = new THREE.Matrix4().makeRotationX(-0.38);   // the back comes lower than the front
    const shell = new THREE.SphereGeometry(R, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.6).scale(1, 0.98, 1.1).applyMatrix4(tilt).applyMatrix4(M);
    // the peak: a short brim over the brow; the visor: a smoked band across the forehead
    const peak = new THREE.SphereGeometry(R * 1.06, 18, 2, Math.PI / 2 - 0.85, 1.7, Math.PI * 0.55, Math.PI * 0.05).applyMatrix4(tilt).applyMatrix4(M);
    // (a clear visor from the brow to the chin. It was a dark band right over the eyes, like a blindfold)
    const visor = new THREE.SphereGeometry(R * 1.12, 20, 8, Math.PI / 2 - 1.12, 2.24, Math.PI * 0.55, Math.PI * 0.27).scale(1, 1, 1.02).applyMatrix4(tilt).applyMatrix4(M);
    return { shell: mergeGeometries([shell, peak]), visor };
  }

  // (points of one place that the picture's seams made two of: one light on both, or the seams showed as lines)
  _oneSeam(g) { const P = g.attributes.position, N = g.attributes.normal, at = new Map(); for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`, L = at.get(k); if (L) L.push(i); else at.set(k, [i]); } for (const L of at.values()) { if (L.length < 2) continue; let x = 0, y = 0, z = 0; for (const i of L) { x += N.getX(i); y += N.getY(i); z += N.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of L) N.setXYZ(i, x / l, y / l, z / l); } }
  _bakeRider(r, base = null) {
    const byMat = new Map(), v3 = new THREE.Vector3();
    r.model.traverse((o) => {
      if (!o.isMesh) return;
      const hair = /hair/i.test(o.name) || /hair/i.test(o.material?.name || ''); if (hair && r.sex !== 'f') return;   // (under the helmet; a plait hangs out of it)
      if (o.isSkinnedMesh) { hangSeated(o.skeleton, r.names); o.skeleton.update(); }
      const src = o.geometry, n = src.attributes.position.count;
      const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        if (o.isSkinnedMesh) o.getVertexPosition(i, v3); else v3.fromBufferAttribute(src.attributes.position, i);
        v3.applyMatrix4(o.matrixWorld);
        pos.set([v3.x, v3.y, v3.z], i * 3);
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv);
      if (src.index) g.setIndex(src.index);
      if (hair) { const top = r.bones.Head.getWorldPosition(new THREE.Vector3()).y + 0.02, I = src.index, L = [], m3 = I ? I.count : n; for (let i = 0; i < m3; i += 3) { const q = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k)); if (q.every((k) => pos[k * 3 + 1] < top)) L.push(...q); } if (L.length < 30) return; g.setIndex(L); }
      g.computeVertexNormals(); if (base) { this._oneSeam(g); if (o.name === 'Folk' || o.name === 'Head') { const kind = o.name === 'Folk' ? 'look' : 'Head', m = riderMaterial(base.parts[kind].mat, kind, { ...base.about, k: base.k }); m.userData.folk = kind; byMat.set(m, [g]); return; } }
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m).push(g);
    });
    const parts = [];
    // what each piece is coloured by, for the rider on it
    const TINT = { Skin: 'face', Body: 'skin', Legs: 'skin', Top: 'top', Skirt: 'top', Bottom: 'low' }, tint = new Map();
    r.model.traverse((o) => { if (o.isMesh && TINT[o.name]) tint.set(o.material, TINT[o.name]); });
    for (const [m0, geos] of byMat) {
      // (a copy of the material: the character's own goes with it)
      const how = tint.get(m0), m = m0.clone(); if (how) m.color.setHex(0xffffff);
      const g = geos.length === 1 ? geos[0] : mergeGeometries(geos.map((x) => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); return x; }), false);
      if (!g) continue;
      const mesh = this.near.add(new THREE.InstancedMesh(g, m, this.maxPerType));
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false;
      if (m0.userData.folk) { mesh.material = m0; m.dispose(); mesh.userData.folk = {}; for (const a of ['iUp', 'iDown', 'iSkin']) g.setAttribute(a, mesh.userData.folk[a] = new THREE.InstancedBufferAttribute(new Float32Array(this.maxPerType * 3), 3)); }
      if (how) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxPerType * 3), 3); mesh.userData.tint = how; }
      this.scene.add(mesh); parts.push(mesh);
    }
    const H = this._helmet(r);
    const hm = this.near.add(new THREE.InstancedMesh(H.shell, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 }), this.maxPerType));
    hm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxPerType * 3), 3);
    hm.count = 0; hm.frustumCulled = false; this.scene.add(hm); parts.push(hm); hm.userData.tint = 'helmet';
    const vm = this.near.add(new THREE.InstancedMesh(H.visor, new THREE.MeshStandardMaterial({ color: 0x8b979c, roughness: 0.06, metalness: 0.1, transparent: true, forceSinglePass: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), this.maxPerType));
    vm.count = 0; vm.frustumCulled = false; this.scene.add(vm); parts.push(vm);
    return parts;
  }

  // the triangles one car of this type costs in full detail (LOD 0; its wheels drawn four times)
  lod0Tris(type) {
    const T = this.types[type];
    if (!T) return 0;
    if (T.tris0 != null) return T.tris0;
    let n = 0;
    for (const pt of Object.values(T.lods[0] || {})) {
      const g = (pt.mesh || pt).geometry;
      if (g) n += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (pt.wheel ? 4 : 1);
    }
    return (T.tris0 = Math.round(n));
  }

  // cars: [{type, x, y, z, yaw, pitch, roll, color(THREE.Color), brake, spin, lod}]
  update(cars, camera, night, refl = null) {
    if (this._queue.length || this._job) this._pump(3);
    this.near.at(camera.position.x, camera.position.z);
    // (the counts kept on the types themselves, the lists of them made once as they come in: a new object of string
    // keys, Object.entries and a forEach for each type every frame - and three new objects a wheel - made the traffic's
    // drawing a good part of a frame's garbage)
    if (this._typesV !== this._typesN) this._lists();
    const TA = this._typeArr, RA = this._riderArr;
    for (let i = 0; i < TA.length; i++) { const C = TA[i]._cnt; C[0] = 0; C[1] = 0; C[2] = 0; }
    for (let i = 0; i < RA.length; i++) { const R = RA[i]._rc; for (let j = 0; j < R.length; j++) { R[j][0] = 0; R[j][1] = 0; } }
    let wi = 0, gi = 0, ti = 0, bi = 0, ii = 0, ui = 0, li = 0;
    const tNow = performance.now() / 1000;
    this.plates.begin(); this.names?.begin(); this.seated?.begin();
    this.tick = (this.tick || 0) + 1;     // (each car drawn is marked with it: the seated drivers go only in those)
    const lightsOnAll = night > 0.35; lightRoad(this.beams.material); beamsTurn();
    const cq = camera.quaternion, bo = this.beams.position, BP = this.beams.geometry.attributes.position.array, BC = this.beams.geometry.attributes.color.array;
    const bx = bo.x = Math.round(camera.position.x), by = bo.y = Math.round(camera.position.y), bz = bo.z = Math.round(camera.position.z);
    this.lit.position.copy(bo); const LP = this.lit.geometry.attributes.position.array, LC = this.lit.geometry.attributes.color.array;
    for (const c of cars) {
      const T = this.types[c.type];
      if (!T || c.for || (c.spec?.bike && !c.parked && !c.riderOff && this._rw?.has(c.type))) continue;   // (nor a scooter riding by itself: with its rider, a second later)
      if (c.crush && this.crushed?.place(c, this.tick, camera)) { c.drawn = this.tick; continue; }   // (one that's been in a crash: Crushed.js)
      { const dx = c.x - camera.position.x, dz = c.z - camera.position.z; if (dx * dx + dz * dz > 260 && !VIEW.sees(c.x, c.y + 1, c.z, 6 + (T.length || 4.6) * 0.6)) continue; }   // (behind one's back, its shadow too)
      // (nor one behind a house. By day: at night its headlights are round the corner before it is)
      if (!lightsOnAll && c.dist > 16 && (c.hid || ((this.tick + (c.id | 0)) & 7) === 0)) c.hid = BEHIND.is(c.x, c.y, c.z, (c.spec?.l || T.length || 4.6) / 2 + 0.6, (c.spec?.l || 4) > 6 ? 3.6 : 2.1); else if (c.hid && (lightsOnAll || c.dist <= 16)) c.hid = false; if (c.hid) continue;
      const lod = c.lod === 0 || T.lods.length < 2 ? 0 : T.lods.length > 2 && c.dist > this.oneAt ? 2 : 1;
      const n = T._cnt[lod];
      if (n >= this.max) continue;
      T._cnt[lod] = n + 1;
      c.drawn = this.tick;
      _e.set(-(c.pitch || 0), c.yaw, c.roll || 0, 'YXZ');
      _q.setFromEuler(_e);
      _m.compose(_p.set(c.x, c.y, c.z), _q, _s.set(1, 1, 1));
      const lightsOn = lightsOnAll && !c.parked; // parked cars sit dark
      if (ui < 160 && c.dist < 170) this.under.setMatrixAt(ui++, _u.compose(_p, _q, _s.set((c.spec?.w || 1.7) * 1.28, 1, (c.spec?.l || T.length || 4.2) * 1.1)));
      if (T.imported) { this._placeImported(T, lod, n, _m, c, lightsOn); }
      if (c.dist < 90) {
        const along = (camera.position.x - c.x) * Math.sin(c.yaw) + (camera.position.z - c.z) * Math.cos(c.yaw);
        if (c.dist < 60) this.plates.add(c, T.key, _m, along);
        this.names?.add(c, _m, along); if (c.line) (this.seated ||= new Riders(this.scene, this.near)).add(c, _m, Math.sqrt((c.x - camera.position.x) ** 2 + (c.z - camera.position.z) ** 2));
      }
      const RD = this.riders?.[c.type];
      if (RD && !c.parked && !c.riderOff && c.dist < 220) {
        const first = this._rider(c, RD);
        for (let q = 0; q < 2; q++) { const D = q ? RD.behind : RD, who = q ? D && c.dist < 120 && this._behind(c, D, first) : first; if (!who) break; const vi = who.body, pi = q || !c.footDown ? 1 : 0, parts = D.variants[vi][POSES[pi]], k = D._rc[vi][pi]++;
        if (parts) for (let mi = 0; mi < parts.length; mi++) { const mesh = parts[mi];
          if (k >= mesh.instanceMatrix.count) continue;
          mesh.setMatrixAt(k, _m);
          const how = mesh.userData.tint; if (how) mesh.setColorAt(k, who[how]); const F = mesh.userData.folk; if (F) { who.top.toArray(F.iUp.array, k * 3); who.low.toArray(F.iDown.array, k * 3); const s = (who.sk ||= riderSkin(D.variants[vi].base, who.who)); F.iSkin.array.set(s, k * 3); }
        } }
      }
      const E = T.imported ? null : T._lodE[lod];
      if (E) for (let ei = 0; ei < E.length; ei++) {
        const k = E[ei][0], mesh = E[ei][1];
        mesh.setMatrixAt(n, _m);
        if (k === 'paint') mesh.setColorAt(n, c.color);
        else if (k === 'head') mesh.setColorAt(n, _c.setScalar(lightsOn ? 2.2 : 0.6));
        else if (k === 'tail') mesh.setColorAt(n, _c.setRGB(lightsOn ? 1.2 + c.brake * 3 : 0.35 + c.brake * 3, 0.05, 0.04));
      }
      // wheels
      if (!T.imported && c.dist < 160) {
        _e.set(0, c.yaw, 0); _wq.setFromEuler(_e);
        for (let wk = 0; wk < T.wheels.length; wk++) {
          const w = T.wheels[wk];
          _p.copy(w.pos).applyQuaternion(_q).add(_s.set(c.x, c.y, c.z));
          const q = _wq2.copy(_wq).multiply(_wsp.setFromAxisAngle(_X1, c.spin));
          const sc = T.wheelR / 0.34;
          _w.compose(_p, q, _s.set((T.wheelW / 0.25) * w.side, sc, sc));
          if (wi < this.tires.instanceMatrix.count) { this.tires.setMatrixAt(wi, _w); this.rims.setMatrixAt(wi, _w); wi++; }
        }
      }
      if (c.ind && !c.parked && c.dist < 180 && (tNow + c.id * 0.37) % 0.72 < 0.38) {
        const k = (T.bike ? 0.16 : 0.24) + c.dist * 0.0035;
        for (let e = 0; e < 2 && ii < 128; e++) {
          const L = e ? T.tail : T.head;
          _p.set((T.bike ? 0.2 : L.x * 1.12) * c.ind, L.y - 0.03, L.z + (e ? -0.05 : 0.05)).applyQuaternion(_q).add(_s.set(c.x, c.y, c.z));
          this.indGlow.setMatrixAt(ii++, _w.compose(_p, cq, _s.set(k, k, k)));
        }
      }
      // the glass of its lamps, whichever end one sees
      if (c.dist < 75 && (lightsOn || c.brake > 0.1)) {
        const La = T.lamps === undefined ? (T.lamps = T.imported ? lampsOf(c.type) : null) : T.lamps;
        if (La) { const front = (camera.position.x - c.x) * Math.sin(c.yaw) + (camera.position.z - c.z) * Math.cos(c.yaw) > 0, S = front ? (lightsOn ? La.head : null) : La.tail, M = _m.elements, k = front ? 1.7 : (lightsOn ? 0.7 : 0) + c.brake * 2, r = k, g = k * (front ? 0.95 : 0.07), b = k * (front ? 0.84 : 0.045);
          if (S) for (let q = 0; q < S.length && li < LAMPS_LIT; q++, li++) { const P = S[q]; for (let i = 0, o = li * LAMP_POINTS * 3; i < P.length; i += 3, o += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; LP[o] = M[0] * x + M[4] * y + M[8] * z + M[12] - bx; LP[o + 1] = M[1] * x + M[5] * y + M[9] * z + M[13] - by; LP[o + 2] = M[2] * x + M[6] * y + M[10] * z + M[14] - bz; LC[o] = r; LC[o + 1] = g; LC[o + 2] = b; } } }
      }
      // light glows (billboards) and headlight beam on the ground
      if ((lightsOn || c.brake > 0.1) && c.dist < 350) {
        // which end faces the camera (for wet-road reflections)
        const facing = (camera.position.x - c.x) * Math.sin(c.yaw) + (camera.position.z - c.z) * Math.cos(c.yaw);
        const reflect = refl && c.dist < 140;
        const SX = T.bike ? SX_BIKE : SX_CAR;
        for (let si = 0; si < SX.length; si++) {
          const sx = SX[si];
          // headlight halo only toward the camera, and fading as the car turns away (no glare from the side)
          const headK = clamp((facing / Math.max(c.dist, 1) - 0.05) / 0.6, 0, 1);
          if (lightsOn && headK > 0.01) {
            _p.set(T.head.x * sx, T.head.y, T.head.z + 0.05).applyQuaternion(_q).add(_s.set(c.x, c.y, c.z));
            const hs = 0.55 + c.dist * 0.003;
            if (reflect && facing > 0) refl.addReflection(_p.x, _p.y, _p.z, 0.8, 0.74, 0.6, 0.55);
            _p.lerp(camera.position, Math.min(0.3, 0.22 / Math.max(c.dist, 1)));
            this.headGlow.setMatrixAt(gi, _w.compose(_p, cq, _s.set(hs, hs, hs)));
            this.headGlow.setColorAt(gi++, _c.setScalar(0.65 * headK));
          }
          _p.set(T.tail.x * sx, T.tail.y, T.tail.z - 0.05).applyQuaternion(_q).add(_s.set(c.x, c.y, c.z));
          if (reflect && facing < 0) refl.addReflection(_p.x, _p.y, _p.z, 0.7 * (0.45 + c.brake), 0.04, 0.025, 0.45);
          // (from behind only, and small up close: right behind a car a metre-wide red halo hid half the screen)
          const tailK = clamp((-facing / Math.max(c.dist, 1) - 0.05) / 0.5, 0, 1);
          const ts = Math.min(0.3 + c.brake * 0.2 + c.dist * 0.004, 1.1);
          _p.lerp(camera.position, Math.min(0.3, 0.15 / Math.max(c.dist, 1)));
          this.tailGlow.setMatrixAt(ti, _w.compose(_p, cq, _s.set(ts, ts, ts)));
          this.tailGlow.setColorAt(ti++, _c.setScalar((lightsOn ? 0.55 + c.brake * 0.4 : c.brake * 0.6) * tailK));
        }
        if (lightsOn && c.dist < 140 && bi < BEAMS) {
          const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), z0 = T.head.z, h = beamRows(c._beam ||= {}, BEAM_ROWS, z0, BEAM_DZ, c.x, c.y, c.z, sn, cs, this.ground), K = beamShare(c._beam, BEAM_ROWS, z0, BEAM_DZ, c.x, c.z, sn, cs, 3.5, this.beams.material);
          for (let k = 0, q = bi++ * BEAM_ROWS * 6; k < BEAM_ROWS; k++) {
            for (let i = 0; i < 6; i++) BC[q + i] = K[k];
            const d = z0 + k * BEAM_DZ, x = c.x + sn * d - bx, y = c.y + h[k] + 0.07 - by, z = c.z + cs * d - bz;
            BP[q++] = x - cs * 3.5; BP[q++] = y; BP[q++] = z + sn * 3.5; BP[q++] = x + cs * 3.5; BP[q++] = y; BP[q++] = z - sn * 3.5;
          }
        }
      }
    }
    for (let ti2 = 0; ti2 < TA.length; ti2++) {
      const T = TA[ti2];
      for (let lod = 0; lod < T.lods.length; lod++) {
        const n = T._cnt[lod] || 0;
        if (T.imported) {
          const parts = T.lods[lod];
          for (let pi = 0; pi < parts.length; pi++) { const pt = parts[pi]; pt.mesh.count = n * (pt.wheel ? T.kinds[pt.kd || 0].hubs.length : 1); pt.mesh.visible = n > 0; pt.mesh.instanceMatrix.needsUpdate = true; if (pt.mesh.instanceColor) pt.mesh.instanceColor.needsUpdate = true; }
          continue;
        }
        const V = T._lodV[lod];
        for (let mi = 0; mi < V.length; mi++) { const mesh = V[mi]; mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
      }
    }
    for (let ri = 0; ri < RA.length; ri++) {
      const RD = RA[ri];
      for (let vi = 0; vi < RD.variants.length; vi++) for (let pi = 0; pi < 2; pi++) {
        const parts = RD.variants[vi][POSES[pi]], n = RD._rc[vi][pi];
        if (parts) for (let mi = 0; mi < parts.length; mi++) { const mesh = parts[mi]; mesh.count = Math.min(n, mesh.instanceMatrix.count); mesh.visible = n > 0; if (!n) continue; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; const F = mesh.userData.folk; if (F) for (const a in F) F[a].needsUpdate = true; }
      }
    }
    // (riders of bikes long gone)
    if (this._who && this.tick % 300 === 0) for (const [id, r] of this._who) if (this.tick - r.seen > 1200) { this._who.delete(id); this._riderSrc.humans.census.gone(r.who); }
    this.plates.end(night); this.names?.end(night); this.seated?.end(); this.crushed?.after(this.tick, 0.016);
    this.tires.count = wi; this.rims.count = wi;
    this.tires.instanceMatrix.needsUpdate = true; this.rims.instanceMatrix.needsUpdate = true;
    this.headGlow.count = gi; this.tailGlow.count = ti; this.under.count = ui; this.under.visible = ui > 0; this.under.material.opacity = 0.62 - 0.22 * Math.min(1, night); if (ui) this.under.instanceMatrix.needsUpdate = true;
    if ((this.lit.visible = li > 0)) { const G = this.lit.geometry; G.setDrawRange(0, li * LAMP_INDEX.length); for (const k of ['position', 'color']) { const A = G.attributes[k]; A.clearUpdateRanges(); A.addUpdateRange(0, li * LAMP_POINTS * 3); A.needsUpdate = true; } }
    if ((this.beams.visible = bi > 0)) { this.beams.geometry.setDrawRange(0, bi * (BEAM_ROWS - 1) * 6); this.beams.geometry.attributes.position.needsUpdate = this.beams.geometry.attributes.color.needsUpdate = true; }
    this.indGlow.count = ii; this.indGlow.visible = ii > 0; if (ii) this.indGlow.instanceMatrix.needsUpdate = true;
    this.headGlow.instanceMatrix.needsUpdate = true; this.tailGlow.instanceMatrix.needsUpdate = true;
    if (this.tailGlow.instanceColor) this.tailGlow.instanceColor.needsUpdate = true;
    if (this.headGlow.instanceColor) this.headGlow.instanceColor.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ realistic (imported) traffic models
// An imported model has dozens of meshes; instancing each would cost hundreds of draw calls. Per LOD the
// body is regrouped into: paint (per-car colour), glass, lamps, one vertex-coloured mesh for every
// untextured material, and the few textured materials as they are. Each wheel's spinning part is
// instanced 4x per car (hub position, steer, spin).
TrafficRenderer.prototype._importSteps = function* (scene, src, man, max, type) {
  const entry = { imported: true, lods: [], hubs: [], grime: { uAxle: { value: new THREE.Vector4(1.3, -1.3, 0.32, 0.72) } } };
  const root0 = src.getObjectByName('lod0');
  root0.updateMatrixWorld(true);
  const inv = new THREE.Matrix4();
  let nHubs = 0; root0.traverse((o) => { if (/^wheel_[FR]\d?[LR]?$/.test(o.name)) nHubs++; });
  // the vertices a draw uses, each corner its own, as plain floats so parts can be merged: a model's attributes are
  // often packed (interleaved, quantized to normalized integers). Read through three's accessors a value at a time
  // (and made non-indexed first, the same again), this took seconds for the vehicle types
  const scale = (A) => (A instanceof Int8Array ? 1 / 127 : A instanceof Uint8Array ? 1 / 255 : A instanceof Int16Array ? 1 / 32767 : A instanceof Uint16Array ? 1 / 65535 : A instanceof Int32Array ? 1 / 2147483647 : A instanceof Uint32Array ? 1 / 4294967295 : 1);
  const gather = (a, idx, n, start) => {
    const sz = a.itemSize, il = a.isInterleavedBufferAttribute, A = il ? a.data.array : a.array, st = il ? a.data.stride : sz, off = il ? a.offset : 0;
    const k = a.normalized ? scale(A) : 1, f = new Float32Array(n * sz);
    for (let i = 0; i < n; i++) { const b = (idx ? idx[i] : start + i) * st + off; for (let j = 0; j < sz; j++) { const v = A[b + j] * k; f[i * sz + j] = v < -1 && k !== 1 ? -1 : v; } }
    return f;
  };
  // (placed by the matrix as it is read: positions by it, normals by its normal matrix. three's applyMatrix4 goes
  // through a vector per vertex)
  const _nm = new THREE.Matrix3();
  const norm = (g0, m) => {
    const idx = g0.index ? g0.index.array : null, pos = g0.attributes.position;
    // (a draw group of a non-indexed geometry is its draw range)
    const start = idx ? 0 : g0.drawRange.start, n = idx ? idx.length : Math.min(pos.count - start, g0.drawRange.count);
    const P = gather(pos, idx, n, start), e = m.elements;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (g0.attributes.normal) {
      const N = gather(g0.attributes.normal, idx, n, start), q = _nm.getNormalMatrix(m).elements;
      for (let i = 0; i < N.length; i += 3) {
        const x = N[i], y = N[i + 1], z = N[i + 2], nx = q[0] * x + q[3] * y + q[6] * z, ny = q[1] * x + q[4] * y + q[7] * z, nz = q[2] * x + q[5] * y + q[8] * z, l = Math.hypot(nx, ny, nz) || 1;
        N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    } else g.computeVertexNormals();
    g.setAttribute('uv', new THREE.BufferAttribute(g0.attributes.uv ? gather(g0.attributes.uv, idx, n, start) : new Float32Array(n * 2), 2));
    return g;
  };
  // (all of one draw's parts in one geometry: they are all plain floats with the same attributes, copied end to end)
  const merge = (geos) => {
    if (geos.length === 1) return geos[0];
    const out = new THREE.BufferGeometry();
    for (const k of Object.keys(geos[0].attributes)) {
      if (!geos.every((g) => g.attributes[k])) continue;
      let len = 0; for (const g of geos) len += g.attributes[k].array.length;
      const A = new Float32Array(len); let o = 0;
      for (const g of geos) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
      out.setAttribute(k, new THREE.BufferAttribute(A, geos[0].attributes[k].itemSize));
    }
    return out;
  };
  // (CarMaterials has said what each material is)
  const KIND = { paint: 'paint', skin: 'paint', glass: 'glass', lens: 'lens', taillens: 'taillens', headlight: 'head', taillight: 'tail' };
  const kindOf = (mat, far) => {
    const k = KIND[mat.userData?.kind];
    if (far && k === 'lens') return null;             // (a clear lamp cover: nothing at that distance)
    if (far && k === 'taillens') return 'plain';
    if (k) return k;
    return mat.map ? 'tex' : mat.transparent && mat.opacity < 0.9 ? 'glass' : 'plain';
  };
  // one draw for every plain material: each part's colour, and how metal and how rough it is, on its corners
  const plainOn = (g, mat, k = 1) => {
    const n = g.attributes.position.count, ca = new Float32Array(n * 3), mr = new Float32Array(n * 2), c = mat.color || _c.setRGB(0.5, 0.5, 0.5), me = mat.metalness ?? 0.2, ro = mat.roughness ?? 0.6;
    for (let i = 0; i < n; i++) { ca[i * 3] = c.r * k; ca[i * 3 + 1] = c.g * k; ca[i * 3 + 2] = c.b * k; mr[i * 2] = me; mr[i * 2 + 1] = ro; }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.setAttribute('aMR', new THREE.BufferAttribute(mr, 2));
  };
  for (const lodName of ['lod0', 'lod1']) {
    const root = src.getObjectByName(lodName) || root0;
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    const groups = new Map(); // key -> {kind, mat, geos}
    const wheelGroups = new Map();
    // the wheel drawn at a hub: the left front one, or the first there is; where the back ones are another size, or
    // twins, the left rear one for those
    const hubName = (id) => { let f = null; root.traverse((o) => { if (!f && new RegExp(`^wheel_${id}(_\\d+)?$`).test(o.name)) f = o; }); return f; };
    const first = (ids) => ids.find((id) => hubName(id)), wOf = (id) => man?.wheels?.find((w) => w.id === id);
    const srcF = first(['FL', 'F', 'RL', 'FR', 'RR', 'R']) || 'FL', srcR = first(['RL', 'R', 'RR']), wf = wOf(srcF), wr = wOf(srcR);
    const two = srcR && srcR !== srcF && (srcF === 'F' && srcR === 'R' || (wf && wr && (Math.abs(wr.r / wf.r - 1) > 0.04 || Math.abs(wr.w / wf.w - 1) > 0.2)));
    const srcs = two ? [srcF, srcR] : [srcF];
    entry.kinds = srcs.map((id) => ({ side: /R$/.test(id) && id.length > 1 ? -1 : 1, hubs: [] }));
    const meshes = []; root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) {
      // which wheel (if any) this mesh spins with
      let w = o, hub = null, spin = false;
      // (the loader renames repeated node names, so the far LOD's are 'spin_1', 'wheel_RL_1', ...)
      while (w && w !== root) { if (/^spin(_\d+)?$/.test(w.name)) spin = true; if (/^wheel_[FR]\d?[LR]?(_\d+)?$/.test(w.name)) { hub = w; break; } w = w.parent; }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const geo0 = o.geometry;
      const parts = geo0.groups?.length && mats.length > 1 ? geo0.groups.map((gr) => ({ mat: mats[gr.materialIndex], geo: sub(geo0, gr) })) : [{ mat: mats[0], geo: geo0 }];
      for (const { mat, geo } of parts) {
        yield;
        if (mat.visible === false) continue;
        if (hub && spin) {
          // one geometry per material and kind of wheel
          const kd = srcs.indexOf(hub.name.replace(/^wheel_/, '').replace(/_\d+$/, ''));
          if (kd < 0) continue;
          // relative to the hub (the instance matrix puts it on each wheel)
          const g = norm(geo, new THREE.Matrix4().copy(hub.matrixWorld).invert().multiply(o.matrixWorld));
          const wk = kd + mat.uuid;
          if (!wheelGroups.has(wk)) wheelGroups.set(wk, { mat, kd, geos: [] });
          wheelGroups.get(wk).geos.push(g);
          continue;
        }
        let g = norm(geo, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const kind = kindOf(mat, lodName === 'lod1');
        if (!kind) continue;
        // (paint that is part of the model's picture: a part of its own, that takes each one's colour)
        if (kind !== 'glass' && takesPaint(type, mat)) {
          const white = yield* plainPaint(type, mat), [on, rest] = splitPaint(type, mat, g), pk = 'own|' + (mat.map ? mat.uuid : '');
          if (on) { if (!groups.has(pk)) groups.set(pk, { kind: 'paint', own: true, map: white, mat, geos: [] }); groups.get(pk).geos.push(on); }
          if (!rest) continue; g = rest;
        }
        const key = kind === 'tex' ? 'tex|' + mat.uuid : kind === 'paint' ? 'paint|' + mat.uuid : kind;
        if (!groups.has(key)) groups.set(key, { kind, mat, geos: [] });
        if (kind === 'plain') {
          plainOn(g, mat);
          const G = groups.get(key); G.metal = (G.metal || 0) + (mat.metalness ?? 0.2); G.rough = (G.rough || 0) + (mat.roughness ?? 0.6); G.n = (G.n || 0) + 1;
          if (mat.side === THREE.DoubleSide) G.double = true;
        }
        groups.get(key).geos.push(g);
      }
      yield;
    }
    // keep the biggest textured materials (four; up to sixteen on a vehicle in its own painted livery, a bus or a
    // hand-painted lorry, which is mostly texture); the rest join the vertex-coloured group
    const texd = [...groups.entries()].filter(([, G]) => G.kind === 'tex').sort((a, b) => tri(b[1]) - tri(a[1]));
    for (const [key, G] of texd.slice([...groups.values()].some((q) => q.kind === 'paint' && !q.own) ? 4 : 16)) {
      groups.delete(key);
      if (!groups.has('plain')) groups.set('plain', { kind: 'plain', mat: G.mat, geos: [], metal: 0, rough: 0, n: 0 });
      const P = groups.get('plain');
      for (const g of G.geos) { plainOn(g, G.mat, 0.6); P.geos.push(g); }
      P.metal = (P.metal || 0) + (G.mat.metalness ?? 0.2); P.rough = (P.rough || 0) + (G.mat.roughness ?? 0.6); P.n = (P.n || 0) + 1;
      if (G.mat.side === THREE.DoubleSide) P.double = true;
    }
    const parts = [];
    const add = (geo, mat, opts = {}) => {
      // (a pane drawn back and front apart had its shader looked up anew for each, every picture. On your own car it still is)
      if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
      const cap = max * (opts.wheel ? Math.max(4, nHubs) : 1);
      const mesh = this.near.add(new THREE.InstancedMesh(geo, mat, cap));
      // (on the graphics card there's a copy: this one's let go once it's there, 200 MB for the lot)
      if (!geo.boundingSphere) geo.computeBoundingSphere(); for (const q of [...Object.values(geo.attributes), geo.index]) if (q && !q.isInterleavedBufferAttribute) q.onUpload(letGo);
      mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
      mesh.castShadow = lodName === 'lod0' && !opts.wheel && !/glass|lens/.test(opts.kind); mesh.receiveShadow = false;
      if (opts.color) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      if (mat.isMeshStandardMaterial) { addGrime(mat, entry.grime); mesh.geometry.setAttribute('aDirt', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); opts.dirt = mesh.geometry.attributes.aDirt; }
      scene.add(mesh);
      parts.push({ mesh, ...opts });
    };
    for (const G of groups.values()) {
      const geo = carEnv.look ? merge(G.geos) : yield* pack(merge(G.geos));
      let mat;
      if (G.kind === 'paint') { mat = cloneCarMaterial(G.mat); mat.color = new THREE.Color(1, 1, 1); if (G.own) asPaint(type, mat, G.map); }
      // (double-sided where the model's own materials were: some models' panels are single faces wound either way)
      else if (G.kind === 'plain') mat = plainMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: G.metal / G.n, roughness: G.rough / G.n, side: G.double ? THREE.DoubleSide : THREE.FrontSide }));
      else mat = dressCarMaterial(G.mat);
      add(geo, mat, { kind: G.kind, color: G.kind === 'paint' || G.kind === 'head' || G.kind === 'tail' });
      yield;
    }
    for (const W of wheelGroups.values()) {
      add(carEnv.look ? merge(W.geos) : yield* pack(merge(W.geos)), dressCarMaterial(W.mat), { kind: 'wheel', wheel: true, kd: W.kd });
      yield;
    }
    entry.lods.push(parts); if (lodName === 'lod1') entry.far = { groups: [...groups.values()], wheels: [...wheelGroups.values()] };
  }
  for (const id of WHEEL_IDS) {  // (in the order the traffic's springs have them)
    const h = root0.getObjectByName('wheel_' + id);
    if (!h) continue;
    const kd = entry.kinds.length > 1 && id[0] === 'R' ? 1 : 0;
    entry.kinds[kd].hubs.push(entry.hubs.length);
    entry.hubs.push({ id, pos: h.position.clone(), front: id[0] === 'F', side: id.length > 1 && id.endsWith('R') ? -1 : 1 });
  }
  { const m = (c) => { const L = entry.hubs.filter((h) => h.front === c); return L.reduce((a, h) => a + h.pos.z, 0) / (L.length || 1); }; entry.zr = m(false); entry.wb = m(true) - entry.zr; entry.grime.uAxle.value.set(m(true), m(false), entry.hubs[0]?.pos.y ?? 0.32, Math.max(0.05, ...entry.hubs.map((h) => Math.abs(h.pos.x)))); }
  const hl = root0.getObjectByName('light_head_L')?.position, tl = root0.getObjectByName('light_tail_L')?.position;
  entry.bike = entry.hubs.length === 2 && entry.hubs.some((h) => h.id === 'R');
  entry.head = hl ? hl.clone() : new THREE.Vector3(0.7, 0.7, (man?.length || 4.6) / 2 - 0.1);
  entry.tail = tl ? tl.clone() : new THREE.Vector3(0.7, 0.8, -(man?.length || 4.6) / 2 + 0.1);
  if (entry.bike && !lampsOf(type)) { entry.head.set(0, 0.95, (man?.length || 2) / 2 - 0.1); entry.tail.set(0, 0.8, -(man?.length || 2) / 2 + 0.08); }
  entry.length = man?.length || 4.6;
  if (entry.far && !carEnv.look) { yield; entry.lods.push(yield* this._oneDraw(scene, entry, max)); } entry.far = null;
  return entry;
};

// From some way off a vehicle is one draw: its paint, glass, lamps, trim and wheels in one piece, each corner with its own colour, how metal and how rough it is, and whether it takes the car's colour; only a painted
// livery (a bus, a lorry) keeps its picture. (Every kind of vehicle about, however far, was eight to twelve draws: a street's traffic a third of all there was to hand over)
TrafficRenderer.prototype._oneDraw = function* (scene, entry, max) {
  const L = [], parts = [], P = new THREE.Vector3(), put = (g, c, me, ro, own, M = null) => L.push({ g, c, me, ro, own, M });
  const own = (geo, mat, opts) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) if (k !== 'aDirt') g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere; return this._farMesh(scene, g, mat, max, entry, opts); };
  const of1 = entry.lods[1]; let at = 0;
  for (const G of entry.far.groups) {
    const m = G.mat, made = of1[at++]; if (G.kind === 'tex' || (G.kind === 'paint' && (m.map || G.own))) {
      // (its picture by the triangle, where those are small or there's little of it)
      const pic = G.own ? G.map : m.map, big = bigOf(G.geos); if (big > 0 && pic) { parts.push(own(made.mesh.geometry, made.mesh.material, { kind: G.kind, color: made.color })); continue; }
      for (const g of G.geos) { if (pic) { const C = yield* byTriangle(g, pic, m); if (!C) continue; L.push({ g, C, c: null, me: Math.min(m.metalness ?? 0.2, 0.6), ro: m.roughness ?? 0.5, own: G.kind === 'paint' ? 1 : 0, M: null }); } else put(g, [1, 1, 1], 0.2, 0.34, 1); } continue;
    }
    if (G.kind === 'paint') for (const g of G.geos) put(g, [1, 1, 1], Math.min(m.metalness ?? 0.2, 0.35), Math.min(m.roughness ?? 0.3, 0.34), 1);
    else if (G.kind === 'glass' || G.kind === 'lens') for (const g of G.geos) put(g, [0.04, 0.049, 0.056], 0, 0.07, 0);
    else if (G.kind === 'head') for (const g of G.geos) put(g, [0.62, 0.64, 0.66], 0.1, 0.16, 0);
    else if (G.kind === 'tail' || G.kind === 'taillens') for (const g of G.geos) put(g, [0.36, 0.02, 0.018], 0, 0.22, 0);
    else for (const g of G.geos) put(g, null, 0, 0, 0);
  }
  for (const W of entry.far.wheels) { const c = meanOf(W.mat), K = entry.kinds[W.kd]; for (const j of K.hubs) { const h = entry.hubs[j], M = new THREE.Matrix4(); if (h.side !== K.side) M.makeRotationY(Math.PI); M.setPosition(h.pos); for (const g of W.geos) put(g, c, W.mat.metalness ?? 0.1, W.mat.roughness ?? 0.7, 0, M); } }
  let n = 0; for (const q of L) n += q.g.attributes.position.count; if (!n) return parts; const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mr = new Uint8Array(n * 4), b8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255))); let o = 0;
  for (const { g, c, C: C0, me, ro, own: mine, M } of L) {
    const A = g.attributes.position.array, N = g.attributes.normal.array, C = C0 || g.attributes.color?.array, R = C0 ? null : g.attributes.aMR?.array, k = A.length / 3, e = M?.elements;
    for (let i = 0; i < k; i++, o++) {
      let x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2], u = N[i * 3], v = N[i * 3 + 1], w = N[i * 3 + 2]; if (e) { const X = e[0] * x + e[8] * z + e[12], Z = e[2] * x + e[10] * z + e[14], U = e[0] * u + e[8] * w; w = e[2] * u + e[10] * w; u = U; x = X; y += e[13]; z = Z; }
      pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z; nor[o * 4] = u * 127; nor[o * 4 + 1] = v * 127; nor[o * 4 + 2] = w * 127; const s = c || (C ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : [0.05, 0.05, 0.05]); col[o * 4] = b8(s[0]); col[o * 4 + 1] = b8(s[1]); col[o * 4 + 2] = b8(s[2]); col[o * 4 + 3] = 255; mr[o * 4] = b8(c || !R ? me : R[i * 2]); mr[o * 4 + 1] = b8(c || !R ? ro : R[i * 2 + 1]); mr[o * 4 + 2] = mine ? 255 : 0;
    } yield;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aMRP', new THREE.BufferAttribute(mr, 4, true));
  parts.unshift(this._farMesh(scene, yield* pack(g), farMaterial(), max, entry, { kind: 'paint', color: true })); return parts;
};
TrafficRenderer.prototype._farMesh = function (scene, geo, mat, max, entry, opts) {
  const mesh = this.near.add(new THREE.InstancedMesh(geo, mat, max)); if (!geo.boundingSphere) geo.computeBoundingSphere(); for (const q of [...Object.values(geo.attributes), geo.index]) if (q && !q.isInterleavedBufferAttribute) q.onUpload(letGo);
  mesh.name = 'trafficFar'; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; if (opts.color) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); if (!mat.userData.farGrime && mat.name === 'carFar') { mat.userData.farGrime = true; addGrime(mat, entry.grime); } geo.setAttribute('aDirt', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)); scene.add(mesh); return { mesh, ...opts, dirt: geo.attributes.aDirt };
};
// how large the triangles of a part are, as one sees them: less than nothing: no bigger than a few pixels from 46 m on, or not much of it at all
function bigOf(geos) { let a = 0, e = 0; for (const g of geos) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i += 9) { const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, A = Math.sqrt(x * x + y * y + z * z) / 2; a += A; e += A * Math.sqrt(A * 2); } } return a < 2.2 ? -1 : e / a - 0.3; }
// each triangle's colour out of its picture, on its three corners (linear); null: no picture to be had
const PICS = new WeakMap(), picOf = (t) => { let p = PICS.get(t); if (p !== undefined) return p; p = null; try { const I = t.image, w = Math.min(256, I.width), h = Math.min(256, I.height), v = document.createElement('canvas'); v.width = w; v.height = h; const x = v.getContext('2d', { willReadFrequently: true }); x.drawImage(I, 0, 0, w, h); p = { w, h, d: x.getImageData(0, 0, w, h).data }; } catch { p = null; } PICS.set(t, p); return p; };
function* byTriangle(g, t, mat) {
  const p = picOf(t), U = g.attributes.uv?.array; yield; if (!p || !U) return null; const n = U.length / 2, C = new Float32Array(n * 3), k = mat.color || { r: 1, g: 1, b: 1 }, { w, h, d } = p, rx = t.repeat?.x ?? 1, ry = t.repeat?.y ?? 1, ox = t.offset?.x ?? 0, oy = t.offset?.y ?? 0;
  for (let i = 0; i < n; i += 3) { let r = 0, G = 0, b = 0; const cu = (U[i * 2] + U[i * 2 + 2] + U[i * 2 + 4]) / 3, cv = (U[i * 2 + 1] + U[i * 2 + 3] + U[i * 2 + 5]) / 3; for (let q = 0; q < 4; q++) { let u = q ? (cu + U[(i + q - 1) * 2]) / 2 : cu, v = q ? (cv + U[(i + q - 1) * 2 + 1]) / 2 : cv; u = u * rx + ox; v = v * ry + oy; u -= Math.floor(u); v -= Math.floor(v); if (t.flipY) v = 1 - v; const o = (Math.min(h - 1, (v * h) | 0) * w + Math.min(w - 1, (u * w) | 0)) * 4; r += lin(d[o]); G += lin(d[o + 1]); b += lin(d[o + 2]); } r *= k.r / 4; G *= k.g / 4; b *= k.b / 4; for (let q = 0; q < 3; q++) { const o = (i + q) * 3; C[o] = r; C[o + 1] = G; C[o + 2] = b; } if (i % 9000 === 0) yield; }
  return C;
}
// a picture's mean colour (a wheel's, a tyre's), once for each
const MEANS = new WeakMap(), meanOf = (mat) => { let c = MEANS.get(mat); if (c) return c; c = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [0.1, 0.1, 0.1]; const I = mat.map?.image; if (I) { try { const v = document.createElement('canvas'); v.width = v.height = 8; const x = v.getContext('2d', { willReadFrequently: true }); x.drawImage(I, 0, 0, 8, 8); const D = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 40) continue; r += lin(D[i]); g += lin(D[i + 1]); b += lin(D[i + 2]); n++; } if (n) c = [c[0] * r / n, c[1] * g / n, c[2] * b / n]; } catch { c = [0.06, 0.06, 0.06]; } } MEANS.set(mat, c); return c; };
function farMaterial() {
  const m = new THREE.MeshStandardMaterial({ name: 'carFar', vertexColors: true, metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec4 aMRP;\nvarying vec2 vMR;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n  vColor.rgb = color.rgb * mix( vec3( 1.0 ), instanceColor.rgb, aMRP.z );\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMR = aMRP.xy;');
    sh.fragmentShader = 'varying vec2 vMR;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;');
  }; m.customProgramCacheKey = () => 'carFar'; return carEnv.use(m);
}

const _seatQ = new THREE.Quaternion(), _seatE = new THREE.Euler();
const _hq = new THREE.Quaternion(), _hs = new THREE.Quaternion(), _hm = new THREE.Matrix4(), _hl = new THREE.Matrix4(), _hp = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _hc = new THREE.Color();
// the lists of types, their parts and their riders the drawing goes through each frame: made again as types come in
TrafficRenderer.prototype._lists = function () {
  this._typesV = this._typesN;
  this._typeArr = Object.values(this.types);
  for (const T of this._typeArr) {
    T._cnt ||= [0, 0, 0];
    if (!T.imported) { T._lodE = T.lods.map((m) => Object.entries(m)); T._lodV = T.lods.map((m) => Object.values(m)); }
  }
  this._riderArr = Object.values(this.riders || {});
  this._riderArr = this._riderArr.flatMap((RD) => (RD.behind ? [RD, RD.behind] : [RD])); for (const RD of this._riderArr) RD._rc ||= RD.variants.map(() => [0, 0]);
};

TrafficRenderer.prototype._placeImported = function (T, lod, n, carM, c, lightsOn) {
  const parts = T.lods[lod], D = c.dirt ||= usual(c.type, c.id ?? n), wet = this.wet || 0, dx = D[0] * (1 - wet * 0.75), dy = D[1] + wet * D[2];
  for (let pi = 0; pi < parts.length; pi++) {
    const pt = parts[pi];
    if (pt.dirt) {   // (its dust and mud: written only where another car, or another weather, has come into this place)
      const A = pt.dirt.array, k = pt.wheel ? T.kinds[pt.kd || 0].hubs.length : 1, w = pt.wheel ? -0.01 - D[3] : D[3], q = n * k * 4; if (A[q + 3] !== Math.fround(w) || Math.abs(A[q] - dx) > 0.01 || Math.abs(A[q + 1] - dy) > 0.01 || Math.abs(A[q + 2] - wet) > 0.03) { for (let j = 0; j < k; j++) { A[q + j * 4] = dx; A[q + j * 4 + 1] = dy; A[q + j * 4 + 2] = wet; A[q + j * 4 + 3] = w; } pt.dirt.needsUpdate = true; }
    }
    if (pt.wheel) {
      // (a plain loop: a closure for each wheel part of each car, every frame, before)
      // on the ground under it where the car has springs (c.wy: each wheel's height, the car standing level), or as part
      // of a car further off; the front ones steered, the inner more than the outer; each rolling at its own size
      const K = T.kinds[pt.kd || 0], wy = c.wy?.length === T.hubs.length ? c.wy : null, t = Math.tan(c.steer || 0), Rc = Math.abs(t) > 1e-3 ? T.wb / t : 0;
      if (wy) { _hl.makeRotationY(c.yaw).setPosition(c.x, c.y, c.z); _seatQ.setFromEuler(_seatE.set(-(c.pitch || 0), 0, c.roll || 0, 'YXZ')); }   // (in their arches as the body leans: WheelSeat.js)
      for (let j = 0; j < K.hubs.length; j++) {
        const k = K.hubs[j], h = T.hubs[k];
        _hq.setFromAxisAngle(_Y, !h.front ? 0 : Rc && !T.bike ? Math.atan2((h.pos.z - T.zr) * Math.sign(Rc), (Rc - h.pos.x) * Math.sign(Rc)) : c.steer || 0).multiply(_hs.setFromAxisAngle(_X, (c.spin || 0) * (T.hubs[0].pos.y / h.pos.y)));
        if (h.side !== K.side) _hq.multiply(_hs.setFromAxisAngle(_Y, Math.PI)); // the other side's wheels are that one turned round
        if (wy) _hm.compose(T.bike ? _hp.set(h.pos.x, h.pos.y + wy[k], h.pos.z) : seatWheel(_hp, _seatQ, h.pos.x, h.pos.y, h.pos.z, wy[k]), T.bike ? _hq : _hq.premultiply(_seatQ), _one).premultiply(_hl);
        else _hm.compose(h.pos, _hq, _one).premultiply(carM);
        pt.mesh.setMatrixAt(n * K.hubs.length + j, _hm);
      }
      continue;
    }
    pt.mesh.setMatrixAt(n, carM);
    if (pt.kind === 'paint') pt.mesh.setColorAt(n, c.color);
    else if (pt.kind === 'head') pt.mesh.setColorAt(n, _hc.setScalar(lightsOn ? 1.6 : 0.8));
    else if (pt.kind === 'tail') pt.mesh.setColorAt(n, _hc.setRGB(lightsOn || c.brake ? 1 + c.brake * 2 : 0.6, lightsOn || c.brake ? 0.35 : 0.6, lightsOn || c.brake ? 0.3 : 0.6));
  }
};

// the vertex-coloured parts' material: metalness and roughness from the corners too (aMR), so tyres, trim, chrome and
// alloys drawn together are each themselves (an average of them all made every one of them the same dull grey metal).
// (On WebGPU: NodeLook.plainLook)
function plainMaterial(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec2 aMR;\nvarying vec2 vMR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMR = aMR;');
    sh.fragmentShader = 'varying vec2 vMR;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.x;');
  };
  m.customProgramCacheKey = () => 'carPlain';
  carEnv.look?.plainLook(m);
  return carEnv.use(m);
}

const tri = (G) => G.geos.reduce((a, g) => a + g.attributes.position.count / 3, 0);

// a draw group of an indexed/non-indexed geometry as its own geometry
function sub(geo, gr) {
  const g = new THREE.BufferGeometry();
  for (const [k, v] of Object.entries(geo.attributes)) g.setAttribute(k, v);
  if (geo.index) g.setIndex(new THREE.BufferAttribute(geo.index.array.slice(gr.start, gr.start + gr.count), 1));
  else { g.setDrawRange(gr.start, gr.count); }
  return g;
}

function mergeIndexed(list) {
  // all geometries share the same attribute buffers (split from one mesh) or not; merge generically
  let total = 0, vtotal = 0;
  const shared = list.every((g) => g.attributes.position === list[0].attributes.position);
  if (shared) {
    for (const g of list) total += g.index.count;
    const idx = new Uint32Array(total);
    let o = 0;
    for (const g of list) { idx.set(g.index.array, o); o += g.index.count; }
    const n = new THREE.BufferGeometry();
    for (const [k, v] of Object.entries(list[0].attributes)) n.setAttribute(k, v);
    n.setIndex(new THREE.BufferAttribute(idx, 1));
    return n;
  }
  for (const g of list) { vtotal += g.attributes.position.count; total += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(vtotal * 3), nor = new Float32Array(vtotal * 3), uv = new Float32Array(vtotal * 2), col = new Float32Array(vtotal * 3).fill(1), idx = new Uint32Array(total);
  let vo = 0, io = 0;
  for (const g of list) {
    const p = g.attributes.position, nn = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos[(vo + i) * 3] = p.getX(i); pos[(vo + i) * 3 + 1] = p.getY(i); pos[(vo + i) * 3 + 2] = p.getZ(i);
      if (nn) { nor[(vo + i) * 3] = nn.getX(i); nor[(vo + i) * 3 + 1] = nn.getY(i); nor[(vo + i) * 3 + 2] = nn.getZ(i); }
      if (t) { uv[(vo + i) * 2] = t.getX(i); uv[(vo + i) * 2 + 1] = t.getY(i); }
      const cc = g.attributes.color;
      if (cc) { col[(vo + i) * 3] = cc.getX(i); col[(vo + i) * 3 + 1] = cc.getY(i); col[(vo + i) * 3 + 2] = cc.getZ(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo;
    else for (let i = 0; i < p.count; i++) idx[io++] = i + vo;
    vo += p.count;
  }
  const n = new THREE.BufferGeometry();
  n.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  n.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  n.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  n.setIndex(new THREE.BufferAttribute(idx, 1));
  return n;
}
