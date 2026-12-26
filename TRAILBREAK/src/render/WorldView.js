// The open world drawn (world/OpenWorld.js): each of its maps by its own renderers, as it is drawn alone, in a group
// standing at the map's centre; their terrains each clipped to their own square, and one terrain for the far land all
// round them. The game drives them through the same calls it makes of one map's renderers (terrain.update(camPos),
// vegetation.update(camera, dt), ...): each map's are given the camera, the trucks and the ruts in its own frame.
import * as THREE from 'three';
import { TerrainRenderer } from './Terrain.js';
import { loadGround } from './Ground.js';
import { Vegetation } from './Vegetation.js';
import { Grass } from './Grass.js';
import { Stones } from './Stones.js';
import { Tea } from './Tea.js';
import { Rocks } from './Rocks.js';
import { Roots } from './Roots.js';
import { Ledges } from './Ledges.js';
import { Alcoves } from './Alcoves.js';
import { Pillars } from './Pillars.js';
import { Water } from './Water.js';
import { RoadMarkings } from './RoadMarkings.js';
import { RoadWear } from './RoadWear.js';
import { LavaView } from './LavaView.js';
import { Plumes } from './Plumes.js';
import { Landmarks } from './Landmarks.js';
import { photosReady, smallPhotos, setGround } from './Photos.js';
import { loadYard } from './Yard.js';
import { BreakView } from './BreakView.js';
import { BEACON_STRIDE } from '../world/OpenWorld.js';
import { REGIONS, seamPairs } from '../world/maps/world.js';
import { gridOf } from '../world/maps/index.js';
import { DeformGrid } from '../world/Deform.js';
import { SURFACE } from '../physics/Surfaces.js';
import { HaulerView } from './HaulerView.js';
import { LineMarks } from './LineMarks.js';
import { idle } from '../core/Idle.js';
import { Shades } from './LandShade.js';

// how near (m) the camera must come to a map's square for each of its things to be kept up to date
const NEAR = { grass: 160, tea: 400, rocks: 700, veg: 2600, breaks: 300 };
// how near (m) for a map's small things to be drawn at all: its breakables (saplings, posts, signs), its road paint and
// wear (past it they are under a pixel, but each was drawn whole every frame: a million triangles and more from the maps
// round the one we are in)
const DRAWN = { breaks: 500, roadMarks: 1500 };

/** The ground textures of each set, loaded once. */
const grounds = new Map();
const groundOf = (name, quality) => {
  if (!grounds.has(name)) grounds.set(name, loadGround(name, quality).catch((e) => { console.warn('ground textures', name, e); return null; }));
  return grounds.get(name);
};

/**
 * A mesh that never changes after it is built: its arrays are let go once they are on the graphics card (the bounds
 * the culling needs worked out first, while they are here).
 */
function onCardOnly(mesh) {
  const g = mesh?.geometry;
  if (!g) return;
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  for (const a of [...Object.values(g.attributes), g.index]) a?.onUpload(function release() { this.array = null; });
}

/**
 * A map's textures onto the graphics card before it is shown, a few ms of them at a time between frames, and a ground's
 * texture arrays some 8 MB of layers at a time (tick: a promise of the next turn). Uploaded by the first frame that drew the map, a
 * set of ground textures it was the first to use (ten layers, some 45 MB with their normals) held that frame up. The
 * textures are those its materials' shaders take (after compileAsync: their uniforms, onBeforeCompile's too).
 */
export async function warmTextures(gl, group, tick) {
  const P = gl.properties, all = new Set();
  const take = (v) => { if (v?.isTexture) all.add(v); else if (Array.isArray(v)) for (const x of v) if (x?.isTexture) all.add(x); };
  group.traverse((o) => {
    for (const m of [].concat(o.material || [])) { const u = P.get(m).uniforms; if (u) for (const k in u) take(u[k]?.value); }
  });
  let t0 = performance.now();
  const breathe = async () => { if (performance.now() - t0 > 4) { await tick(); t0 = performance.now(); } };
  for (const t of all) {
    // (on the card already, or not ready to go: a picture still loading)
    if (t.isRenderTargetTexture || !t.image || t.version === 0 || t.image.complete === false || P.get(t).__version === t.version) continue;
    if (t.isDataArrayTexture && t.image.data && t.image.depth > 1) {
      // some 8 MB of its layers an upload (the first makes room for them all; each has the card make the mipmaps of the
      // whole array again: a layer at a time, that was ten times over); what it does once on the card, once they all are
      const done = t.onUpdate, per = Math.max(1, Math.floor(8e6 / (t.image.data.byteLength / t.image.depth)));
      t.onUpdate = null;
      for (let i = 0; i < t.image.depth; i += per) {
        for (let k = i; k < Math.min(t.image.depth, i + per); k++) t.addLayerUpdate(k);
        if (i) t.needsUpdate = true;
        gl.initTexture(t);
        await tick(); t0 = performance.now();
      }
      t.onUpdate = done;
      done?.(t);
    } else {
      gl.initTexture(t);
      await breathe();
    }
  }
}

/** A camera seen from a map's own frame (its position less the map's centre). */
class LocalCamera {
  constructor(cx, cz) { this.cx = cx; this.cz = cz; this.camera = new THREE.PerspectiveCamera(); this.last = new Float64Array(32).fill(NaN); }
  of(camera) {
    const c = this.camera, L = this.last, P = camera.position, Q = camera.quaternion, p = camera.projectionMatrix.elements;
    // (worked out once a frame, however many of the map's renderers ask, and only what they read: a whole copy of the
    // camera, its userData through JSON, for every map's every renderer every frame, cost a few ms a frame)
    let same = L[0] === P.x && L[1] === P.y && L[2] === P.z && L[3] === Q.x && L[4] === Q.y && L[5] === Q.z && L[6] === Q.w;
    for (let i = 0; i < 16; i++) if (L[16 + i] !== p[i]) { same = false; L[16 + i] = p[i]; }
    if (same) return c;
    L[0] = P.x; L[1] = P.y; L[2] = P.z; L[3] = Q.x; L[4] = Q.y; L[5] = Q.z; L[6] = Q.w;
    c.position.copy(camera.position); c.quaternion.copy(camera.quaternion); c.scale.copy(camera.scale);
    c.fov = camera.fov; c.aspect = camera.aspect; c.near = camera.near; c.far = camera.far; c.zoom = camera.zoom;
    c.layers.mask = camera.layers.mask;
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    c.position.x -= this.cx; c.position.z -= this.cz;
    c.updateMatrixWorld(true);
    return c;
  }
}

/** One map of the world, drawn. */
export class RegionView {
  /** slice: how long (ms) its ground's colours may hold up a frame (the start map's, on the loading screen: all of it). */
  static async create(region, renderer, { quality = 'high', audio = null, effects = null, onProgress, slice = 6, beyond = null, views = [] } = {}) {
    const M = region.map, ground = await groundOf(M.ground, quality);
    // (a stretch next to a map with ground textures of another set: its own give way to those towards their seam; and
    // the colour of its land comes round to each neighbour's, its average just past the edge)
    let blend = null;
    const match = [];
    for (const [side, nid] of seamPairs(REGIONS[region.index])) {
      const N = REGIONS.find((R) => R.id === nid).map;
      if (N.ground !== M.ground) blend = { side, ground: await groundOf(N.ground, quality), band: 160 };
      const nv = views.find((o) => o.region.id === nid);
      if (nv) {
        const dx = region.cx - nv.region.cx, dz = region.cz - nv.region.cz;
        match.push({ side, toneAt: (x, z, out) => nv.terrain.toneAt(x + dx, z + dz, out) });
      }
    }
    // (a step at a time, the game running between them)
    // (a turn in the idle time between frames, once the game is drawing them: core/Idle.js)
    const tick = () => idle(8);
    const v = new RegionView(region, renderer, ground, { audio, effects, blend, beyond, match });
    const W = region.world;
    // (each part a task of its own, the game drawing frames between them: built back to back, a map's rocks, roots,
    // ledges and overhangs held a frame up for a quarter of a second)
    await tick();
    v.rocks = new Rocks(W, v.group, ground);
    await tick();
    // (a rough track's roots across it: render/Roots.js)
    v.roots = W.worn?.lines.some((l) => l.rough || l.obs?.some((o) => o.k === 'log' || o.k === 'corduroy')) ? new Roots(W, v.group) : null;
    await tick();
    v.ledges = M.ledges ? new Ledges(W, v.group, ground) : null;
    await tick();
    v.alcoves = M.alcoves ? (slice === Infinity ? new Alcoves(W, v.group, ground) : await Alcoves.create(W, v.group, ground, tick)) : null;
    await tick();
    v.pillars = W.boulders.some((b) => b.pillar !== undefined) ? new Pillars(W, v.group, ground) : null;
    await tick();
    v.tea = region.map.tea ? new Tea(W, v.group) : null;
    await tick();
    // (the sea past its edges left to another map on the sea that draws its own: [x0, z0, x1, z1] in this one's frame)
    const holes = REGIONS.filter((R) => R.id !== region.id && R.map.sea).map((R) => {
      const h = gridOf(R.map).half;
      return [R.at[0] - h - region.cx, R.at[1] - h - region.cz, R.at[0] + h - region.cx, R.at[1] + h - region.cz];
    });
    v.water = slice === Infinity ? new Water(W, v.group, { holes }) : await Water.create(W, v.group, { holes }, tick);
    await tick();
    const now = slice === Infinity;
    const marks = v.marks = now ? new RoadMarkings(W, v.group) : await RoadMarkings.create(W, v.group, tick);
    await tick();
    const wear = v.wear = now ? new RoadWear(W, v.group) : await RoadWear.create(W, v.group, tick);
    // (these never change: their arrays let go once the graphics card has them)
    for (const m of [...v.water.tiles, v.water.sea, marks.mesh, wear.mesh]) onCardOnly(m);
    await tick();
    // (the start map's at once, on the loading screen: a little at a time is for the maps that come in while you drive)
    setGround({ snowed: (W.map.snowLine ?? 1e6) < -100 });
    smallPhotos(renderer.quality === 'low');
    v.landmarks = slice === Infinity ? new Landmarks(W, v.group) : await Landmarks.create(W, v.group, tick);
    // (what burns there, and what rises: render/LavaView.js, Plumes.js)
    v.lava = M.lava ? new LavaView(W, v.group, v.landmarks.glows) : null;
    v.plumes = M.plumes?.length ? new Plumes(M.plumes, W, v.group, M.windDir) : null;
    if (M.lines) v.lines = new LineMarks(W, v.group);
    v.haulers = W.haulers ? new HaulerView(W.haulers, v.group, M.windDir) : null;
    await photosReady();                                              // (what they are made of: render/Photos.js)
    await tick();
    await v.terrain.ready(onProgress, slice);
    // (its coarsest ground, made ahead a step at a time: the first frame that draws it doesn't wait on it)
    await v.terrain.prebuild(tick);
    v.vegetation = await Vegetation.create(region.world, v.host);
    await tick();
    v.grass = new Grass(region.world, v.terrain, v.group, ground, v.vegetation.uniforms, { centre: [region.cx, region.cz] });
    v.stones = new Stones(region.world, v.terrain, v.group);
    await tick();
    v.vegetation.setOrigin(region.cx, region.cz);
    await loadYard(renderer.quality);
    v.breakView = new BreakView(v.group, region.world, v.vegetation, v.localEffects, audio);
    // its shaders compiled before it is shown, in the background where the browser can (no stall as it comes in);
    // its ground has no patches yet: one stands in for them
    const stand = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), v.terrain.material);
    v.group.add(stand);
    // (for the graphics level drawn, or the one being stepped to: render/Renderer.js warm)
    const level = () => renderer.warming || renderer.quality;
    const q = level();
    await renderer.warm(v.group, q).catch((e) => console.warn('shaders', e));
    // and its pictures on the graphics card, a few at a time (render/WorldView.js warmTextures)
    if (slice !== Infinity) await warmTextures(renderer.renderer, v.group, tick);
    if (level() !== q) await renderer.warm(v.group).catch((e) => console.warn('shaders', e));   // (the level changed meanwhile)
    v.group.remove(stand);
    stand.geometry.dispose();
    renderer.scene.add(v.group);
    return v;
  }

  constructor(region, renderer, ground, { audio, effects, blend, beyond, match }) {
    this.region = region;
    const { cx, cz } = region, W = region.world;
    this.group = new THREE.Group();
    this.group.name = `map ${region.id}`;
    this.group.position.set(cx, 0, cz);
    this.group.updateMatrixWorld(true);
    // (what the forest needs of the renderer: the scene it goes in, the GL context, the sun)
    this.host = { scene: this.group, renderer: renderer.renderer, get sun() { return renderer.sun; } };
    this.local = new LocalCamera(cx, cz);
    this.terrain = new TerrainRenderer(W, this.group, { ground, centre: [cx, cz], clip: true, defer: true, blend, beyond, match });
    // (its rocks, tea, water, road markings and wear, and buildings: create, a step at a time)
    // the effects and sounds of what breaks here, in the world
    this.localEffects = effects && {
      spawn: (x, y, z, ...rest) => effects.spawn(x + cx, y, z + cz, ...rest),
    };
    this.audio = audio;
  }

  /** How far (m) a point (world) is from this map's square. */
  away(x, z) {
    const r = this.region;
    return Math.hypot(Math.max(0, Math.abs(x - r.cx) - r.half), Math.max(0, Math.abs(z - r.cz) - r.half));
  }
}

/**
 * The open world's views, as the game drives one map's: { terrain, vegetation, grass, tea, rocks, water, landmarks,
 * breakView } each answering the calls the game makes of that renderer. Maps join as they come in (add).
 */
/** The light a puff of steam or smoke hangs in: the haze's, the sun's and which side of the picture it is, how dark it is. */
const _air = { light: new THREE.Color(), sun: new THREE.Color(), sunSide: 0, dark: 0 }, _sv = new THREE.Vector3();
function airOf(r, camera) {
  _air.dark = r.dark || 0; _air.light.copy(r.fog.color); const S = r.sun, k = Math.min(1, (S?.intensity || 0) / 4) * 0.42; if (S) _air.sun.copy(S.color).multiplyScalar(k * (1 - _air.dark));
  if (S) { _sv.copy(S.position).sub(S.target.position).normalize().transformDirection(camera.matrixWorldInverse); _air.sunSide = _sv.x * 0.8; } return _air;
}

export class WorldView {
  /** The world's views, with the far land's ground (the start map's textures) loaded. */
  static async create(world, renderer, opts = {}) {
    const S = REGIONS.find((R) => R.id === world.def.start).map;
    return new WorldView(world, renderer, await groundOf(S.ground, opts.quality || 'high'), opts);
  }

  constructor(world, renderer, ground, { quality = 'high', audio = null, effects = null } = {}) {
    this.world = world; this.renderer = renderer; this.quality = quality; this.audio = audio; this.effects = effects;
    this.views = [];
    this.settings = { quality, shadows: true, detail: null };
    this.shades = new Shades(renderer, this.views);
    // the far land all round the maps (each map's square left to it once it is in)
    this.far = new TerrainRenderer(farGround(world), renderer.scene, { far: true, ground, holes: REGIONS.map(() => [0, 0, 0, 0]) });
    const V = this.views, each = (fn) => { for (const v of V) fn(v); };
    const self = this;
    this.terrain = {
      get budget() { return self.far.budget; },
      set budget(b) { self.far.budget = b; each((v) => { v.terrain.budget = b; }); },
      get split() { return self.far.split; },
      set split(s) { self.far.split = s; each((v) => { v.terrain.split = s; }); },
      get shadows() { return self.far.shadows; },
      set shadows(on) { each((v) => { v.terrain.shadows = on; }); },
      setQuality: (q) => { self.settings.quality = q; self.far.setQuality(q); each((v) => v.terrain.setQuality(q)); },
      update: (camPos, dir) => {
        // (the maps nearest first: the time each frame gives to building ground, render/Terrain.js beginTerrainFrame,
        // goes to the ground nearest us)
        const order = [...V].sort((a, b) => a.away(camPos.x, camPos.z) - b.away(camPos.x, camPos.z));
        for (const v of order) v.terrain.update(_p.set(camPos.x - v.region.cx, camPos.y, camPos.z - v.region.cz), dir);
        self.far.update(camPos, dir);
        // (each map's small things drawn only from near enough to see them: DRAWN)
        for (const v of V) {
          const d = v.away(camPos.x, camPos.z);
          v.breakView.group.visible = d < DRAWN.breaks;
          for (const m of [v.marks?.mesh, v.wear?.mesh]) if (m) m.visible = d < DRAWN.roadMarks;
        }
      },
      markDirty: (perMap) => { for (const [id, keys] of perMap) self.viewOf(id)?.terrain.markDirty(keys); },
      // (the colour of the land, for the maps: whichever map holds the point, else the far land's)
      // (and the far land's own colours: for a map not in yet, ui/MapPaint.js sketchMap)
      tones: () => { const f = self.far; return { grass: f.farGrass, forest: f.farForest, rock: f.farRock, snow: f.farSnow, snowLine: f.snowLine }; },
      colorAt: (x, z, spacing, h, slope, out) => { const v = self.viewAt(x, z); return v ? v.terrain.colorAt(x - v.region.cx, z - v.region.cz, spacing, h, slope, out) : self.far.colorAt(x, z, spacing, h, slope, out); },
    };
    const cam = (v, camera) => v.local.of(camera);
    const near = (v, camera, d) => v.away(camera.position.x, camera.position.z) < d;
    this.vegetation = {
      update: (camera, dt) => each((v) => { if (near(v, camera, NEAR.veg)) v.vegetation.update(cam(v, camera), dt); else v.vegetation.rest(); }),
      setDetailRange: (m) => { self.settings.detail = m; each((v) => v.vegetation.setDetailRange(m)); },
      setShadows: (on) => { self.settings.shadows = on; each((v) => v.vegetation.setShadows(on)); },
      cardsOnly: (on) => each((v) => v.vegetation.cardsOnly(on)),
      mirrored: () => each((v) => v.vegetation.mirrored()),
    };
    this.grass = {
      update: (camera, dt, push = []) => each((v) => {
        if (!near(v, camera, NEAR.grass)) { v.grass.mesh.visible = false; v.stones.mesh.visible = false; return; }
        v.grass.mesh.visible = true;
        // (and the loose stones about the tracks: render/Stones.js)
        v.stones.mesh.visible = v.stones.range > 0;
        const c = cam(v, camera);
        v.stones.update(c);
        v.stones.tread(push.filter((w) => w.R).map((w) => ({ ...w, x: w.cx - v.region.cx, z: w.cz - v.region.cz })));
        v.grass.update(c, dt, push.map((w) => ({ ...w, x: w.x - v.region.cx, z: w.z - v.region.cz })));
      }),
      markDirty: (perMap) => { for (const [id, keys] of perMap) self.viewOf(id)?.grass.markDirty(keys); },
      setQuality: (q) => each((v) => { v.grass.setQuality(q); v.stones.setQuality(q); v.roots?.setQuality(q); }),
      get meshes() { return V.map((v) => v.grass.mesh); },
      get mesh() { return null; },
    };
    this.tea = {
      update: (camera) => each((v) => { if (v.tea && near(v, camera, NEAR.tea)) v.tea.update(cam(v, camera)); }),
      markDirty: (perMap) => { for (const [id, keys] of perMap) self.viewOf(id)?.tea?.markDirty(keys); },
      setQuality: (q) => each((v) => v.tea?.setQuality(q)),
      setShadows: (on) => each((v) => v.tea?.setShadows(on)),
      prime: (camera) => each((v) => { if (v.tea && near(v, camera, NEAR.tea)) v.tea.prime(cam(v, camera)); }),
      get mesh() { return null; },
    };
    this.rocks = {
      update: (camera) => {
        // (one map's boulders sorted a frame: those due wait their turn; a map's ledges let go once it is out of reach)
        let sorted = false;
        each((v) => {
          if (!near(v, camera, NEAR.rocks)) { v.ledges?.release(); v.roots?.rest(); return; }
          const c = cam(v, camera);
          if (!sorted) sorted = v.rocks.update(c);
          v.ledges?.update(c);
          v.roots?.update(c);
        });
      },
      setShadows: (on) => each((v) => { v.rocks.setShadows(on); v.roots?.setShadows(on); v.ledges?.setShadows(on); v.alcoves?.setShadows(on); v.pillars?.setShadows(on); }),
    };
    this.water = { update: (camera, dt, horizon) => each((v) => v.water.update(cam(v, camera), dt, horizon)) };
    this.landmarks = {
      update: (camera, dt) => each((v) => { const c = cam(v, camera); v.landmarks.update(c, dt); v.lava?.update(dt, renderer.dark || 0); v.plumes?.update(dt, airOf(renderer, camera)); v.haulers?.update(v.region.world.clock ?? 0, c, renderer.dark || 0, airOf(renderer, camera)?.light); if (v.breakView.group.visible) v.breakView.yard.update(c.position); }),
      glowsNear: (x, z, r, out) => { for (const v of V) if (v.landmarks && v.away(x, z) < r) v.landmarks.glowsNear(x, z, r, out, v.region.cx, v.region.cz); return out; },
      setFound: (id, on) => {
        const R = REGIONS[Math.floor(id / BEACON_STRIDE)];
        self.found.set(id, on);
        if (R) self.viewOf(R.id)?.landmarks.setFound(id % BEACON_STRIDE, on);
      },
    };
    this.found = new Map();
    this.breakView = {
      // what broke on each map: drawn there, and the local ones, in the world, for the room
      take: (camPos) => {
        const out = [];
        for (const v of V) {
          const r = v.region;
          for (const e of v.breakView.take(_p.set(camPos.x - r.cx, camPos.y, camPos.z - r.cz))) out.push({ ...e, key: `${r.id}:${e.key}`, x: e.x + r.cx, z: e.z + r.cz });
        }
        return out;
      },
      update: (dt, trucks = []) => each((v) => {
        const r = v.region, here = trucks.filter((t) => v.away(t.pos.x, t.pos.z) < NEAR.breaks);
        v.breakView.update(dt, here.map((t) => ({ pos: { x: t.pos.x - r.cx, y: t.pos.y, z: t.pos.z - r.cz }, vel: t.vel })));
      }),
    };
  }

  viewOf(id) { return this.views.find((v) => v.region.id === id); }
  viewAt(x, z) { const r = this.world.regionAt(x, z); return r ? this.viewOf(r.id) : null; }

  /** A map come in: its renderers, set as the others are. */
  async add(region, opts = {}) {
    // (past its edge, the ground as the world has it: a neighbour's where one is in, else the far land's)
    const beyond = (x, z) => this.world.terrain(x + region.cx, z + region.cz);
    const v = await RegionView.create(region, this.renderer, { quality: this.quality, audio: this.audio, effects: this.effects, beyond, views: this.views, ...opts });
    const s = this.settings;
    v.terrain.setQuality(s.quality); v.grass.setQuality(s.quality); v.stones.setQuality(s.quality); v.roots?.setQuality(s.quality); v.tea?.setQuality(s.quality);
    v.terrain.split = this.far.split; v.terrain.shadows = this.far.shadows ?? true;
    if (s.detail != null) v.vegetation.setDetailRange(s.detail);
    v.vegetation.setShadows(s.shadows); v.rocks.setShadows(s.shadows); v.roots?.setShadows(s.shadows); v.tea?.setShadows(s.shadows);
    for (const [id, on] of this.found) if (Math.floor(id / BEACON_STRIDE) === region.index) v.landmarks.setFound(id % BEACON_STRIDE, on);
    // (the maps it meets: their edges made again on its ground)
    for (const o of this.views) if (Math.abs(o.region.cx - region.cx) <= o.region.half + region.half + 1 && Math.abs(o.region.cz - region.cz) <= o.region.half + region.half + 1) o.terrain.remakeEdge();
    this.views.push(v);
    this.far.setHole(region.index, [region.cx - region.half, region.cz - region.half, region.cx + region.half, region.cz + region.half]);
    return v;
  }
}
const _p = new THREE.Vector3();

/** The far land as the terrain renderer takes a world: no grid of its own, the open world's far land everywhere. */
function farGround(world) {
  const S = REGIONS.find((R) => R.id === world.def.start).map;
  const empty = { count: 0, x: [], y: [], z: [], h: [], r: [], type: [] };
  return {
    map: { ...S, id: 'far' }, half: 0, res: 1, N: 2, origin: 0,
    H: new Float32Array(4), S: new Uint8Array(4).fill(SURFACE.GRASS), trees: empty,
    deformGrid: new DeformGrid(),
    terrain: (x, z) => world.farHeight(x, z), farHeight: (x, z) => world.farHeight(x, z), woods: (x, z) => world.farWoods(x, z), farLand: (x, z, out, h) => world.farLand?.(x, z, out, h),
    water: () => -Infinity, surfaceId: () => SURFACE.GRASS,
  };
}
