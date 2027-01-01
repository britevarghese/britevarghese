// Game: orchestrates every system. Gameplay state (GameState / VehicleState / WorldState) is
// kept separate from rendering so a server-authoritative multiplayer mode can be added later.
import { fullName } from '../world/StreetTalk.js';
import { markers } from '../world/MarkerBeam.js';
import { Storage } from './Storage.js';
import * as VP from './Viewport.js';
import { KeralaHighways } from '../kerala/KeralaHighways.js';
import { TrafficDrivers } from '../traffic/TrafficDrivers.js';
import { person } from '../player/People.js';
import { Mirrors } from '../vehicles/Mirrors.js';
import * as THREE from 'three';
import { bus } from './EventBus.js';
import { InputManager } from './Input.js';
import { clamp, lerp, damp, formatMoney } from './util.js';
import { driveMargin, terrain } from '../world/Terrain.js';
import { Materials } from '../renderer/Materials.js';
import { Environment } from '../renderer/Environment.js';
import { ReflectionProbe } from '../renderer/ReflectionProbe.js';
import { WaterMirror } from '../renderer/WaterMirror.js';
import { carEnv } from '../vehicles/CarMaterials.js';
import { AirView } from '../renderer/AirView.js';
import { Effects } from '../renderer/Effects.js';
import { WorldManager } from '../world/WorldManager.js';
import { inHills } from './SaveSystem.js';
import { KeralaWorld, START, KANNUR } from '../kerala/KeralaWorld.js';
import { Collectibles } from '../world/Collectibles.js';
import { KeralaPolice } from '../kerala/KeralaPolice.js';
import { SkinnedRider } from '../vehicles/Rider.js';
import { Crushed, dentVehicle } from '../traffic/Crushed.js';
import { Aside } from '../world/Aside.js';
import { BeamCones } from '../renderer/BeamCones.js';
import { Pace } from './Pace.js';
import { ControlRoom } from '../traffic/ControlRoom.js';
import { GameLog } from './GameLog.js';
import { Human } from '../player/Human.js';
import { StillShadows } from '../renderer/StillShadows.js';
import { VIEW } from '../renderer/ViewCull.js';
import { BEHIND } from '../renderer/Behind.js';
import { FallsAlive } from '../places/Falls.js';
import { Incidents } from '../world/Incidents.js';
import { KeralaMap, KeralaOverview } from '../kerala/KeralaMap.js';
import { Wild } from '../offroad/Wild.js';
// the world is the real Kerala (streamed OpenStreetMap tiles); the old Port Halvern map is still there as ?world=halvern
export const KERALA = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('world') === 'halvern');
import { SAFEHOUSES, SHOPS, lineHalfWidth } from '../world/CityLayout.js';
import { Pedestrians } from '../world/Pedestrians.js';
import { Debris } from '../world/Debris.js';
import { Progression } from '../progression/Progression.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { TRAFFIC_VEHICLES, CARS, GRIPS, tunedParams } from '../vehicles/VehicleCatalog.js';
import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { CameraController, CAMERA_MODES } from '../camera/CameraController.js';
import { PhotoMode } from '../camera/PhotoMode.js';
import { Replay } from '../replay/Replay.js';
import { TrafficManager, TRAFFIC_COLORS, TYPE_SPECS } from '../traffic/TrafficManager.js';
import { TrafficRenderer } from '../traffic/TrafficRenderer.js';
import { PoliceManager } from '../police/PoliceManager.js';
import { RaceManager } from '../races/RaceManager.js';
import { StreetRivals } from '../races/StreetRivals.js';
import { OnFoot } from '../player/OnFoot.js';
import { stillMatrices } from '../renderer/StillMatrices.js';
import { Counter } from '../world/Counter.js';
import { Loot } from '../world/Loot.js';
import { Wakes } from '../renderer/Wake.js';
import { Jetties } from '../water/Jetties.js';
import { Ferries } from '../water/Ferries.js';
import { Sit } from '../player/Sit.js';
import { Buses } from '../traffic/Buses.js';
import { Trains } from '../rail/Trains.js';
import { Flights } from '../air/Flights.js';
import { boardFor } from '../vehicles/Names.js';
import { Interiors } from '../world/Interiors.js';
import { KeralaGarages } from '../kerala/KeralaGarages.js';
import { Workshops } from '../places/Workshop.js';
import { Learning } from '../life/Learning.js';
import { Newcomers } from './Newcomers.js';
import { KeralaBoats } from '../kerala/KeralaBoats.js';
import { useKeralaStory } from '../story/StoryData.js';
import { Story } from '../story/Story.js';
import { Empire } from '../world/Empire.js';
import { AudioManager } from '../audio/AudioManager.js';
import { Cheats } from './Cheats.js';
import { MapRenderer } from '../ui/MapRenderer.js';
import { HUD } from '../ui/HUD.js';
import { AIDriver } from '../vehicles/AIDriver.js';
import { Hours } from '../life/Hours.js';
import { Will, Thoughts } from '../life/Will.js';
import { Rto } from '../places/Rto.js';
import { Life } from '../life/Life.js';
import { Minds } from '../ai/Minds.js';
import { Voice } from '../audio/Voice.js';
import { TalkPanel } from '../ui/TalkPanel.js';
import { Subtitle } from '../ui/Subtitle.js';
import { RadioHost } from '../audio/RadioHost.js';
import { ROAD } from '../story/Voices.js';
import { UIManager } from '../ui/UIManager.js';
import { Garage } from '../ui/Garage.js';
import { NetworkClient } from '../networking/NetworkClient.js';
import { HumanLibrary } from '../player/Human.js';
import { QUALITY_LABELS, QUALITY_LEVELS, IS_MOBILE } from './QualityManager.js';
import { SKIN_ORIGIN } from '../renderer/SkinPrecision.js';
import { Phone } from '../ui/Phone.js';
import { KeralaJobs } from '../world/KeralaJobs.js';
import { BoatRide } from '../kerala/BoatRide.js';
import { KeralaBusiness } from '../kerala/KeralaBusiness.js';
import { KeralaEvents } from '../kerala/KeralaEvents.js';
const _eyeW = new THREE.Vector3();
const _camDir = new THREE.Vector3();

// share of the full traffic / crowd by hour of the day (0..23), Kerala-like: an early start, rush hours at 8-10
// and 17-19, a lull after lunch, near-empty roads and streets after midnight
// (a town on the coast road: the evening goes on till ten, and lorries and night buses run right through)
const TRAFFIC_BY_HOUR = [0.48, 0.4, 0.36, 0.36, 0.42, 0.52, 0.7, 0.88, 1, 1, 0.94, 0.88, 0.86, 0.84, 0.84, 0.88, 0.95, 1, 1, 1, 0.95, 0.84, 0.7, 0.58];
const PEOPLE_BY_HOUR = [0.08, 0.05, 0.04, 0.04, 0.08, 0.3, 0.6, 0.85, 1, 1, 0.9, 0.85, 0.7, 0.65, 0.65, 0.75, 0.9, 1, 1, 0.95, 0.82, 0.62, 0.42, 0.26];
const byHour = (T, h) => { const a = Math.floor(((h % 24) + 24) % 24), f = h - Math.floor(h); return T[a] + (T[(a + 1) % 24] - T[a]) * f; };

// a way with the kinks taken out where two stretches of it meet: there and back again within a few metres
function tidy(R) {
  for (let pass = 0; pass < 4; pass++) {
    let cut = 0;
    for (let k = 1; k < R.length - 1; k++) {
      const ax = R[k][0] - R[k - 1][0], az = R[k][1] - R[k - 1][1], bx = R[k + 1][0] - R[k][0], bz = R[k + 1][1] - R[k][1], a = Math.hypot(ax, az), b = Math.hypot(bx, bz);
      if (a < 0.5 || b < 0.5 || ((ax * bx + az * bz) / (a * b) < -0.35 && Math.min(a, b) < 45 && Math.min(a, b) * Math.abs(ax * bz - az * bx) / (a * b) < 7)) {   /* (there and back on one road. Not a sharp turn into another: that junction left out, the way ran through two houses) */ R.splice(k, 1); k--; cut++; }
    }
    if (!cut) break;
  }
  return R;
}

export class GameState {
  constructor() { this.mode = 'loading'; this.time = 0; this.distance = 0; }
}

const KIND_SOUND = { building: 'wall', wall: 'wall', barrier: 'barrier', rail: 'barrier', container: 'heavy', pillar: 'wall', pole: 'light', tree: 'light' };

export class Game {
  constructor({ settings, save, quality, rm, assets, lib, preset }) {
    stillMatrices();
    Object.assign(this, { settings, save, quality, rm, assets, lib, preset });
    this.state = new GameState();
    this.safehouses = SAFEHOUSES;
    this.gps = null;
    this.fps = 0; this.frameMs = 16; this.frames = 0; this.fpsT = 0;
    this.showDev = false;
    this.fx2 = { speed: 0, nitro: 0, damageFlash: 0, busted: 0, bloomScale: 1 };
    this.weatherT = 120 + Math.random() * 200;
    this.signalMemo = new Set();
  }

  async init(progress) {
    const preset = this.preset;
    const r = this.rm.renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, VP.width() / VP.height(), 0.2, 17000);
    this.rm.camera = this.camera;
    progress(0.02, 'Generating materials...');
    await tick();
    this.materials = new Materials(preset);
    progress(0.2, 'Building environment...');
    await tick();
    carEnv.look = this.rm.look || null;
    this.env = new Environment(this.scene, r, preset, this.rm.look || null);
    this.rm.sun = this.env.sun; if (this.rm.backend === 'webgl2') { this.rm.kept = new StillShadows(this.rm.renderer, this.env.sun); this._keptOn(preset); }
    this.rm.probe = new ReflectionProbe(this.rm, this.scene); this.rm.probe.setPreset(preset); if (!this.rm.look) { this.waterMirror = new WaterMirror(this.rm, this.scene); this.waterMirror.setPreset(preset); }
    this.env.onThunder = (delay) => setTimeout(() => this.audio?.playEvent('thunder', { volume: 0.9 }), delay * 1000);
    if (KERALA) this.env.haze = 2.2; // humid tropical air
    if (KERALA) this.env.setSunPath(-1, -0.38);   // (the world's x runs west there: up over the hills, down into the sea)
    this.env.onChange((st) => this.materials.applyEnvironment(st));
    this.applyTime(); this.applyWeather(true);
    this.materials.applyEnvironment(this.env.state);
    progress(0.26, 'Planning city...');
    await tick();
    if (KERALA) {
      this.world = new KeralaWorld();
      await this.world.loadIndex();
    } else this.world = new WorldManager();
    this.world.initVisuals(this.scene, this.materials, preset, { webgpu: this.rm.backend === 'webgpu', look: this.rm.look || null });
    if (this.world.kerala) this.wild = new Wild(this, this.world);
    this.newcomers = new Newcomers(this); this.world.warm = (o) => this.warm(o); if (this.rm.backend !== 'webgpu') this.world.send = (t) => this.rm.renderer.initTexture(t);
    this.mapRenderer = this.world.kerala ? new KeralaMap(this.world) : new MapRenderer(this.world.layout, this.world.planner, this.world.landscape);
    if (this.world.kerala) this.keralaOverview = new KeralaOverview(this.world.index);
    progress(0.32, 'Building lane graph...');
    await tick();
    this.traffic = new TrafficManager(this.world, preset, null);
    // player
    progress(0.36, 'Spawning car...');
    this.input = new InputManager(this.settings);
    this.camCtl = new CameraController(this.camera, this.settings);
    this.camCtl.world = this.world;
    this._keptOn(this.preset || preset);
    // (the vehicles the chase camera keeps out of: traffic and police, as boxes with a rough height by kind)
    {
      const H = { bus: 3.2, ksrtc: 3.2, pvtbus: 3.2, pvtbus2: 3.2, lorry: 3.2, truck: 3.2, van: 2.2, minitruck: 2.0, suv: 1.95, scorpio: 1.95, bolero: 1.95, thar: 1.9, ertiga: 1.7, brezza: 1.65, auto: 1.75, scooter: 1.6, scooty: 1.6, commuter: 1.6, bullet: 1.6, streetbike: 1.6 };
      const out = [], pool = [];
      let at = -1;
      this.camCtl.vehicles = () => {
        if (at === this._tick) return out;   // (asked a score of times a frame by the camera on foot)
        at = this._tick; out.length = 0;
        // (the boxes reused frame to frame: a fresh one per car per frame was garbage)
        const box = (x, z, y, yaw, w, l, h) => { const b = pool[out.length] || (pool[out.length] = {}); b.x = x; b.z = z; b.y = y; b.yaw = yaw; b.w = w; b.l = l; b.h = h; out.push(b); };
        for (const c of this.traffic?.cars || []) if (c.state !== 'gone') box(c.x, c.z, c.y, c.yaw, c.spec?.w || 1.8, c.spec?.l || 4.5, H[c.type] || 1.55);
        for (const u of this.police?.units || []) { const s = u.vehicle?.state, P = u.vehicle?.params; if (s) box(s.x, s.z, s.y, s.yaw, P?.width || 1.9, P?.length || 4.8, 1.6); }
        return out;
      };
    }
    if (KERALA) { const S0 = this.startSpot; await this.world.preload(new THREE.Vector3(S0.x, 0, S0.z), (k) => progress(0.36 + k * 0.04, `Loading ${S0.name}...`)); }
    this.spawnPlayer();
    // nearby roads & buildings first, then the rest streams in during play
    progress(0.4, 'Loading nearby streets...');
    const p = this.player.state;
    await this.world.chunks.preload(new THREE.Vector3(p.x, 0, p.z), Math.min(preset.viewDistance, 520), (k) => progress(0.4 + k * 0.5, 'Loading city...'));
    this.world.props.rebuild(this.world.chunks.nearKeys, preset.props);
    this.world.lights.rebuild(this.world.chunks.nearKeys, this.world.chunks.nearPos);
    progress(0.92, 'Starting systems...');
    this.fx = new Effects(this.scene, preset, !this.rm.look); this.wakes = this.rm.look ? null : new Wakes(this.scene, this.fx, 4);
    this.fx.setGround((x, z, y) => this.world.layout.groundHeight(x, z, y));
    // ~1 in 7 manholes vents steam (deterministic by position)
    this.fx.setSteamSources(this.world.planner.props.filter((q) => q.type === 'manhole' && ((Math.floor(q.x * 7.31 + q.z * 3.17) % 7) + 7) % 7 === 0));
    this.debris = new Debris(this.scene, this.world.props.defs, (x, z) => this.world.layout.groundHeight(x, z), 40);
    this.police = new PoliceManager(this);
    try { this.police.prewarm(); } catch (e) { console.warn('[Game] police prewarm failed', e); }
    this.races = new RaceManager(this);
    this.rivals = new StreetRivals(this);
    this.onFoot = new OnFoot(this);
    this.interiors = new Interiors(this);   // walk into buildings
    this.buses = new Buses(this); this.buses.board = boardFor; this.trains = new Trains(this); this.ferries = this.trains.also = new Ferries(this); this.flights = new Flights(this); this.loot = new Loot(this); this.sit = new Sit(this); this.counter = new Counter(this);       // and what one can have there
    const placeAt = this.world.kerala ? useKeralaStory(this.world.index?.places, KANNUR) : null;   // Kerala's story at real places
    this.story = new Story(this);
    this.story.placeAt = placeAt;
    this.empire = new Empire(this);
    this.peds = new Pedestrians(this.scene, this.world.layout, preset.pedestrians);
    this.peds.collision = this.world.collision;   // a thrown body stops at walls and poles
    this.incidents = new Incidents(this); this.aside = new Aside(this); this.falls = new FallsAlive(this); this.peds.aside = this.aside; this.traffic.minding = !!this.world.kerala;
    // realistic people (rigged characters): streamed in after the city, then used for the player on
    // foot, other players, mission contacts and the pedestrians nearest the camera
    this.mirrors = new Mirrors(this.rm);
    this.trafficDrivers = new TrafficDrivers(this);
    this.humans = new HumanLibrary(this.assets, this.lib.manifest, { kerala: !!this.world.kerala, folk: this.rm.backend !== 'webgpu' });
    this.peds.humans = this.humans; this.peds.people = preset.people ?? 8;
    if (this.humans.folk && this.rm.renderer?.initTexture) { const R = this.rm.renderer; this.humans.folk.upload = async (T) => { for (const t of T) { try { R.initTexture(t); } catch { return; } await new Promise((r) => setTimeout(r, 40)); } }; }   // (their pictures to the graphics card one at a time, before anybody's seen: a handful at once stood the picture still)
    this.humans.load(3).then(() => { this.onFoot.useHuman(); this._warmPeople(); }); // small (~4 MB): ahead of the rival cars
    this.audio = new AudioManager(this.settings.audio);
    this.progress = new Progression(this);
    this.hud = new HUD(document.getElementById('hud'), this.mapRenderer, this.settings);
    this.ui = new UIManager(this);
    this.voice = new Voice(this.settings, this); this.voice.sub = new Subtitle(this.settings); this.host = new RadioHost(this);   // (people talking on the air)
    this.life = new Life(this); this.peds.life = this.life; this.hours = new Hours(this); this.will = new Will(this); this.thoughts = new Thoughts(this); this.rto = new Rto(this); this.workshops = new Workshops(this); this.traffic.yards = this.workshops; this.learn = this.traffic.learn = this.peds.learn = new Learning(this);   // (everybody's homes, days and memories)
    this.minds = new Minds(this); this.talk = new TalkPanel(this, this.minds, this.voice);   // (talking with people)
    this.photo = new PhotoMode(this);
    this.replay = new Replay(this);
    this.phone = new Phone(this);
    this.garage = new Garage(this);
    this.net = new NetworkClient(this);
    this.cheats = new Cheats(this);
    this.control = /[?&]control=1/.test(location.search) ? new ControlRoom(this) : null;   // (watches the roads and tells the traffic police: not for everybody yet, its voices are to be spoken and it hasn't been tried out)
    this.log = new GameLog(this);   // (what's done, what's slow, what looks wrong)
    this.net.connect().catch(() => {});
    this._wireEvents();
    this._wireAudioUnlock();
    if (this.world.kerala) { this.world.trees?.loadModels(this.assets, this.rm.renderer, this.rm.look); this.boats = new KeralaBoats(this.world, this.scene, this.assets); this.boatRide = new BoatRide(this); this.jetties = new Jetties(this); this.world.jetties = this.jetties; document.documentElement.classList.add('has-phone'); this.klGarages = new KeralaGarages(this.world, this.scene); this.klPolice = new KeralaPolice(this); this.safehouses = this.klGarages.list; this.empire.blips = () => []; }
    await this.rm.setupPost(this.scene, this.camera);
    this.camCtl.snap(this.player);
    progress(1, 'Ready');
  }

  onModelsReady(promise) {
    const attach = () => {
      if (this.traffic.renderer) return;
      const types = Object.keys(TYPE_SPECS).filter((t) => !!TYPE_SPECS[t].kl === !!this.world.kerala && this.lib.has(t));
      if (!types.length) return;
      this.trafficRenderer = new TrafficRenderer(this.scene, this.lib, types, Math.max(12, Math.ceil(this.preset.traffic * 0.8)) + 24, (o) => this.warm(o)); this.trafficRenderer.send = (M) => this.newcomers.send(M);
      this.trafficRenderer.crushed = new Crushed(this);
      this.trafficRenderer.ground = (x, z, y) => this.world.layout.groundHeight(x, z, y);
      this.traffic.setRenderer(this.trafficRenderer);
      this.traffic.enabled = true;
    };
    if ((this.world.kerala ? ['auto', 'dzire', 'ksrtc'] : ['sedan', 'suv', 'van', 'truck', 'bus']).every((t) => this.lib.has(t))) attach();
    // types whose models arrive later join the renderer then; two-wheelers get their riders once people load
    promise.then(() => {
      attach();
      this.warm(this.scene);   // (in the menu, in the background: see warm)
      this.world.setPropModels?.(this.lib);
      const R = this.trafficRenderer;
      if (!R) return;
      for (const t of Object.keys(TYPE_SPECS)) if (!!TYPE_SPECS[t].kl === !!this.world.kerala && this.lib.has(t)) R.queueType(t);
      const bikes = {
        scooter: { seat: 0.74, pose: { hipZ: 0.3, barsBack: 0.34, barsY: 0.32, barsW: 0.33, pegBack: -0.34, pegY: 0.2, pegW: 0.14, torso: 1.42, tuck: 1.35, neck: 0.16, grips: GRIPS.scooter } },
        scooty: { seat: 0.73, pose: { hipZ: 0.34, barsBack: 0.34, barsY: 0.32, barsW: 0.33, pegBack: -0.34, pegY: 0.2, pegW: 0.12, torso: 1.46, tuck: 1.4, neck: 0.16, grips: GRIPS.scooty } },
        commuter: { seat: 0.79, pose: { hipZ: 0.36, barsBack: 0.42, barsY: 0.26, barsW: 0.36, pegBack: 0.05, pegY: 0.3, pegW: 0.18, torso: 1.25, tuck: 1.15, neck: 0.15, grips: GRIPS.commuter } },
        bullet: { seat: 0.8, pose: { hipZ: 0.32, barsBack: 0.46, barsY: 0.3, barsW: 0.4, pegBack: 0.04, pegY: 0.3, pegW: 0.19, torso: 1.42, tuck: 1.3, neck: 0.16, grips: GRIPS.bullet } },   // sat bolt upright
        streetbike: { seat: 0.8, pose: { hipZ: 0.35, barsBack: 0.43, barsY: 0.22, barsW: 0.36, pegBack: 0.1, pegY: 0.32, pegW: 0.18, torso: 1.1, tuck: 0.95, neck: 0.14, grips: GRIPS.streetbike } },
      };
      this.humans.load(3).then(() => R.attachRiders(this.humans, SkinnedRider, bikes));
    });
  }

  // console: NIGHTSHIFT.showVehicleSockets() — seat, entry / exit points, door hinge and handle, pedals, wheel grips
  showVehicleSockets(on = true) { this.onFoot.inter.setDebug(on); return on; }

  startCameraBlend(v) {
    this.camCtl.snap(v);
    this.camBlend = { t: 0, dur: 1.1, pos: this.camera.position.clone(), quat: this.camera.quaternion.clone() };
  }

  // whoever the world revolves around: the character on foot, or the car being driven
  get focusState() { return this.onFoot?.active ? this.onFoot.state : this.player.state; }

  // where one is put down: Peravoor while the story is up there, then Kannur
  get startSpot() { return inHills(this.save.data) ? START : KANNUR; }

  // ------------------------------------------------------------------ player
  spawnPlayer(at) {
    this.boatRide?.clear(); this.ferries?.clear(); this.jetties?.clear(); this.sit?.clear();
    if (this.onFoot) { this.onFoot.clearParked(); this.onFoot.active = false; this.onFoot.body.group.visible = false; document.getElementById('hud')?.classList.remove('onfoot'); }
    const id = this.save.data.currentCar;
    const car = CARS[id];
    const data = this.save.data.cars[id];
    const params = tunedParams(id, data.upgrades);
    if (this.onFoot?.inter) { this.onFoot.inter._detach(); this.onFoot.inter.release(); } // out of the old car first
    if (this.player) this.player.dispose();
    this.player = new Vehicle({ carId: id, params, world: this.world, lib: this.lib, role: 'player', carType: car.carType, renderOpts: { headlights: this.preset.headlightSpots, shadow: this.preset.shadows !== 'off' && this.preset.shadows !== 'still', lodDistance: 1e9 } });
    this.player.renderer.applyCustom(data.custom);
    this.player.renderer.enableDents();
    this.scene.add(this.player.renderer.group);
    const spot = at || (this.world.kerala ? ((S0) => this.world.roadSpot(S0.x, S0.z, 4) || { x: S0.x, z: S0.z, yaw: 0 })(this.startSpot) : this._laneSpot(SAFEHOUSES[0].x, SAFEHOUSES[0].z));
    this.player.place(spot.x, spot.z, spot.yaw);
    this.player.state.nitro = 1;
    if (this.onFoot?.human && !car.bike) this.onFoot.inter.seatInstant(this.player); // at the wheel
  }

  // Into the water: a car under the surface (or someone in over their head) slows to a stop as it fills, and after
  // a few seconds is fished out onto the nearest road
  _drown(dt) {
    const W = this.world, of = this.onFoot;
    if (!W.inWater) return;
    const s = of.active ? of.state : this.player?.state;
    const t = s && W.tileAt(s.x, s.z);
    if (!t?.ready || !W.inWater(s.x, s.z)) { this.sinkT = 0; return; }
    const wy = t.waterTop(-s.x - t.E0, s.z - t.N0), depth = wy - s.y, gnd = W.groundHeight(s.x, s.z, s.y), road = W.onCarriageway?.(s.x, s.z, 0);
    // shallow water (a beach, a flooded field): the car wades, held back by it the deeper it is
    const deep = of.active ? 1.0 : s.rig ? 0.8 : 0.45;   // (a 4x4 off the road fords what drowns a car; what the water does to it is its own simulation's: offroad/Rig.js)
    if (!of.active && !road && !s.rig && wy - gnd > 0.12) {
      const k = Math.exp(-dt * Math.min(3, (wy - gnd) * 4));
      s.vx *= k; s.vz *= k; // (s is the car's physics state)
    }
    if (depth < deep) { this.sinkT = 0; return; }
    // (the ground here stands out of the water: a road or a bridge over a mapped pond or creek, a bank: not sinking)
    if (gnd > wy - deep || road) { this.sinkT = 0; return; }
    this.sinkT = (this.sinkT || 0) + dt;
    const k = Math.exp(-dt * 2.5);
    s.vx *= k; s.vz *= k;
    if (!of.active) { const ps = this.player.physics.s; ps.vx *= k; ps.vz *= k; }
    if (this.sinkT > 2.5) {
      this.sinkT = 0;
      this.hud.message('Sunk', of.active ? 'out of the water' : 'your car went into the water', 2.5);
      const spot = this._laneSpot(s.x, s.z);
      if (of.active) { s.x = spot.x + Math.cos(spot.yaw) * 4; s.z = spot.z - Math.sin(spot.yaw) * 4; s.y = W.groundHeight(s.x, s.z); s.vx = s.vz = 0; }
      else this.resetPlayer(true);
    }
  }

  _laneSpot(x, z) {
    const n = this.traffic.graph.nearest(x, z, (l) => !l.ring);
    if (!n) return { x, z, yaw: 0 };
    return { x: n.x, z: n.z, yaw: Math.atan2(n.dx, n.dz) };
  }

  // put an AI vehicle back on the nearest lane (only when the camera can't see the jump)
  // Edge of the drivable countryside: no invisible wall across the mountains. Engine power fades over the
  // last 150 m with a warning; if you carry on outside for a few seconds you're set back inside.
  _softLimit(dt, c) {
    if (this.world.kerala) return;
    const st = this.player.state, m = driveMargin(st.x, st.z);
    if (m > 150) { this._outT = 0; return; }
    const k = clamp(m / 150, 0, 1);
    c.throttle *= k;
    if (k < 0.5 && this.player.state.speed > 6) c.brake = Math.max(c.brake, (1 - k) * 0.25);
    this._warnT = (this._warnT || 0) - dt;
    if (this._warnT <= 0) { this.ui.toast(m < 0 ? 'OUT OF BOUNDS: turn back' : 'Edge of the map ahead: turn back', 'err', 2.5); this._warnT = 4; }
    if (m < 0) {
      this._outT = (this._outT || 0) + dt;
      if (this._outT > 7) {   // put the car back inside, facing the city
        this._outT = 0;
        let x = st.x, z = st.z;
        for (let i = 0; i < 60 && (driveMargin(x, z) < 300 || terrain().height(x, z) < 2); i++) { const l = Math.hypot(x, z) || 1; x -= (x / l) * 30; z -= (z / l) * 30; }
        this.player.place(x, z, Math.atan2(-x, -z));
      }
    } else this._outT = 0;
  }

  recoverAI(vehicle, ai) {
    ai.needsReset = false;
    const s = vehicle.state, C = this.camera.position, dx = s.x - C.x, dz = s.z - C.z, d = Math.hypot(dx, dz);
    // (right by the camera only after a minute more - twelve checks - and then on past whatever holds it: the van you
    // tail 33 m back stood in a locked junction seven minutes, never moved while you were that near)
    if (d < 45 && (ai.heldT = (ai.heldT || 0) + 1) < 12) return false;
    // (nor where the camera looks, inside 200 m, till it's been stuck a while - three checks, 15 s: the van you tail
    // 50 m on jumped 12 m along the road in front of you, again and again)
    const f = this.camera.getWorldDirection(_camDir), fl = Math.hypot(f.x, f.z) || 1;
    if (d >= 45 && d < 200 && (dx * f.x + dz * f.z) / (d * fl) > 0.5 && (ai.heldT = (ai.heldT || 0) + 1) < 3) return false;
    const on = ai.heldT >= 12 ? 40 : 12;
    ai.heldT = 0;
    // on its own route a little ahead, facing along it (the nearest lane can run the other way: stuck again, facing
    // back the way it came)
    const R = ai.route;
    if (!ai.loop && ai.mode !== 'pursue' && R?.length > 2 && ai.idx < R.length - 2) {
      let i = ai.idx, d = 0;
      for (; i < R.length - 2 && d < on; i++) d += Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]);
      // (not onto a car standing there: waiting in a queue, it'd be put down on the one in front. On along the route
      // to the first place clear, 150 m at most: given up there, the van you tail stood in a pile-up of wrecks, asking
      // to be put on its way every few seconds, for three and a half minutes)
      const taken = (x, z) => this.traffic?.cars.some((c) => Math.abs(c.x - x) < 5 && Math.abs(c.z - z) < 5);
      for (; i < R.length - 2 && d < on + 150 && taken(R[i][0], R[i][1]); i++) d += Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]);
      if (taken(R[i][0], R[i][1])) return false;
      vehicle.place(R[i][0], R[i][1], Math.atan2(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]));
      ai.idx = i;
      return true;
    }
    const spot = this._laneSpot(s.x, s.z);
    vehicle.place(spot.x, spot.z, spot.yaw);
    return true;
  }

  resetPlayer(toRoad = false) {
    const s = this.player.state; if (s.rig && s.over && !toRoad) { this.player.physics.rig.upright(); return; }   // (a 4x4 on its side out in the country: back on its wheels where it lies)
    const spot = this._laneSpot(s.x, s.z);
    // (on the level one was on: under a railway or a flyover, 'the ground' there was the bridge, and one was put on the rails with no way down. And back down, for one who's up there already)
    const W = this.world.layout, tile = this.world.kerala && this.world.tileAt?.(spot.x, spot.z)?.ready, l = tile && this.traffic.graph?.nearest?.(spot.x, spot.z, (q) => q.kind === 'lane')?.lane; let y;
    if (l) { const e = [l.pts[0], l.pts[l.pts.length - 1]].map((q) => W.groundHeight(q[0], q[1], s.y + 1.5)), road = Math.min(...e); y = W.groundHeight(spot.x, spot.z, (s.y > road + 3.4 && Math.abs(e[0] - e[1]) < 2.5 ? road : s.y) + 1.5); }
    this.player.place(spot.x, spot.z, spot.yaw, y);
    this.camCtl.snap(this.player);
  }

  // ------------------------------------------------------------------ settings
  applyTime() {
    const t = this.settings.graphics.timeOfDay;
    this.env.setTimeMode(t);
  }
  applyWeather(force = false) {
    const w = this.settings.graphics.weather;
    if (w === 'auto') this.env.setWeather(this.env.targetWeather || 'clear');
    else this.env.setWeather(w);
    if (force) this.env.update(0, new THREE.Vector3(), true);
  }
  applyGraphicsSettings() {
    this.quality.load = null; const level = this.quality.resolveLevel();
    const p = this.quality.apply(level);
    this.changeOver(p, false, () => this.ui?.toast(`Graphics: ${QUALITY_LABELS[level]}`));
  }
  // Another level's shaders are others - with shadows or without, for so many lamps -, and all of them are made anew: a hundred at once stood the picture still for up to fifteen seconds, in the
  // middle of the road, on the very computers that were slow already. Made ready in the background first, while everything goes on as it is; then changed over
  changeOver(p, byPace, after) {
    const R = this.rm, was = this.preset, key = (q) => `${q.shadows !== 'off'}|${q.streetLights}`, turn = this._turn = (this._turn || 0) + 1;
    // (what the cars mirror stays, only seldomer looked at: without it their paint is another shader)
    if (byPace && was?.reflect && !p.reflect) p.reflect = { ...was.reflect, faces: 0.15 };
    const go = () => { if (turn !== this._turn) return; this._byPace = !!byPace; try { this.applyPreset(p); } finally { this._byPace = false; } after?.(); };
    if (R.backend !== 'webgl2' || !this._drawn || !was || key(p) === key(was)) { go(); return; }
    const set = (q) => { R.renderer.shadowMap.enabled = this.env.sun.castShadow = q.shadows !== 'off'; this.world.lights?.setDynamicCount?.(q.streetLights || 0); };
    // (a few at a time, between the pictures: to ask for them all at once took a third of a second by itself)
    const had = new Set(R.renderer.info.programs), seen = new Set(), L = []; this.scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) { const k = `${m.uuid}${o.isInstancedMesh ? 'i' : ''}${o.isSkinnedMesh ? 's' : ''}${o.instanceColor ? 'c' : ''}${o.receiveShadow ? 'r' : ''}`; if (!seen.has(k)) { seen.add(k); L.push(o); } } });
    const some = () => {
      if (turn !== this._turn) return; const part = L.splice(0, 9), t = performance.now();
      if (part.length) { set(p); try { do this.warm({ traverse: (cb) => part.forEach(cb), traverseVisible() {} }); while (performance.now() - t < 5 && (part.splice(0, 99, ...L.splice(0, 6)), part.length)); } finally { set(was); } setTimeout(some, 30); return; }
      this._made((R.renderer.info.programs || []).filter((q) => !had.has(q)), 90000).then(go, go);
    }; some();
  }
  // till these shaders are really there (three's own word for it goes by what each material has on just now: the old ones, by then). told: how much of them, 0 to 1
  _made(L = this.rm.renderer.info.programs || [], most = 60000, told = null) {
    const t0 = performance.now(), n = L.length || 1; let left = L.slice();
    return new Promise((done) => { const look = () => { left = left.filter((q) => { try { return q.program && !q.isReady(); } catch { return false; } }); told?.(1 - left.length / n); if (!left.length || performance.now() - t0 > most) done(); else setTimeout(look, 60); }; look(); });
  }
  applyPreset(p, silent = false) {
    this.preset = p;
    this.rm.applyPreset(p);
    this.rm.probe?.setPreset(p); this.waterMirror?.setPreset(p); this._keptOn(p); if (!this._byPace) { this.rm.dynScale = 1; this.pace?.reset(); }
    this.env.applyPreset(p);
    this.world.setPreset(p); this.wild?.setPreset(p);
    this.traffic.preset = p;
    this.materials.preset = p;
    this.materials.applyEnvironment(this.env.state);
    if (this.peds) { this.peds.max = Math.min(p.pedestrians, this.peds.meshTorso.instanceMatrix.count); this.peds.people = p.people ?? 8; }
    void silent;
  }

  _apart(L, player) {
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (!a?.physics?.s || a === player || a.gone) continue; const A = a.physics.s; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b?.physics?.s || b === player || b === a || b.gone) continue; const B = b.physics.s, r = ((a.p?.length || 4.4) + (b.p?.length || 4.4)) / 2 + 1; if (Math.abs(A.x - B.x) > r || Math.abs(A.z - B.z) > r) continue; const hit = VehiclePhysics.resolvePair(a.physics, b.physics, true); if (hit && hit.impact > 3) this.audio?.playEvent('collision', { intensity: clamp(hit.impact / 20, 0, 1), type: 'heavy', position: { x: hit.x, y: 0.5, z: hit.z } }); } }
  }

  // the people about: what they need to know of you, and talking to one of them (Manners.js)
  _people(dt, driving, input) {
    const M = this.peds?.manners; if (!M) return;
    const of = this.onFoot, on = of.active && !of.dead, s = on ? of.state : this.player.state, Y = (M.you ||= {});
    Y.x = s.x; Y.y = s.y; Y.z = s.z; Y.yaw = s.yaw; Y.onFoot = on; Y.vx = s.vx || 0; Y.vz = s.vz || 0; Y.v = Math.hypot(s.vx || 0, s.vz || 0);
    Y.armed = on && of.pistol.armed; Y.aim = Y.armed ? of.pistol.aim : 0;
    Y.heat = this.police.state !== 'idle'; Y.hour = this.env.hour ?? 12; Y.night = this.env.state.night || 0;
    if ((this._plT = (this._plT || 0) - dt) <= 0) { this._plT = 2; Y.place = (this.world.districtAt?.(s.x, s.z)?.name || '').split(',')[0]; }
    const I = this.interiors?.active; Y.indoor = I ? (I.type === 'house' || I.type === 'home' ? 'home' : I.type || 'shop') : null;
    M.onSay ||= (p, L, how) => this.voice.say([[L.text, L.small ? L.text : null, L.small || L.text]], { id: p, seed: p.who.seed, name: fullName(p.who), sex: p.who.sex, age: p.who.age, how, at: () => ({ x: p.x, y: M._headY(p), z: p.z }), mouth: () => p.human });
    M.takes ||= (p, L) => this.voice.secs([[L.text, L.small ? L.text : null, L.small || L.text]], { sex: p.who.sex, age: p.who.age });
    M.talk.lang ||= () => this.minds?.lang; M.talk.aloud ||= () => this.voice.on;
    // (not where something else is already asking for the same key)
    this.incidents?.ask(input, driving && on && !of.seq && !this.story.cs && !this.talk?.open_ && !this.interiors?.active);
    const p = driving && on && !of.seq && !this.incidents?.html && !this.buses?.door && !this.buses?.riding && !this.trains?.door && !this.trains?.riding && !this.ferries?.door && !this.ferries?.riding && !this.flights?.door && !this.flights?.riding && !this.story.cs && !this.talk?.open_ && !/class="key">E</.test(this.hud.prompt.classList.contains('hidden') ? '' : this.hud.prompt.innerHTML) ? M.someone() : null;
    this.hud.setTalk(p && !this.loot?.trial && !(this.loot?.alarm && this.interiors?.active) ? `${M.asks(p)}${p.said > 1 || p.who.met ? ` · <b>${fullName(p.who)}</b>` : ''}` : null);
    if (p && this.world.kerala && this.minds && input.consume('event')) M.meet(p, this.talk);
    else if (p && input.consume('event')) { M.speak(p); if (of.human && !of.human.busy && s.speed < 0.3) of.human.gesture(p.said > 1 ? null : 'wave', 1.2); of.human?.lookAt(p.x, M._headY(p), p.z); this._lookT = 4; this._lookP = p; }
    if (this._lookT > 0 && of.human) { this._lookT -= dt; const q = this._lookP; if (this._lookT <= 0 || !on || Math.hypot(q.x - s.x, q.z - s.z) > 5) { this._lookT = 0; of.human.lookAt(null); } else of.human.lookAt(q.x, M._headY(q), q.z); }
  }

  // Who's on the road just now without being on their way across it, for the drivers (TrafficManager._drive): those lying there, helpers, onlookers and drivers who've got out, an officer, the fire crew, you
  _roadFolk(dt) {
    const T = this.traffic, W = this.world, L = (T.folk ||= []), M = (this._rf ||= new Map()), E = (this._rfE ||= []); L.length = E.length = 0; T.verge = E;   /* (E: beside the road: nothing to the traffic in its lanes, but those with a body of their own - a recovery truck, a police jeep - pull up there too, and went over whoever lay or walked by the road) */ this.peds.T = T; AIDriver.folk ||= () => this._allFolk || []; if (!W.kerala || !W.onCarriageway || T.remote) { this._allFolk = this.peds.peds; return; } this._rfN = (this._rfN || 0) + 1;
    /* (near: somebody at work just beside the road, or lying half on the verge: whoever goes round an accident goes over there too) */
    const put = (k, x, z, yaw, w, l, of = null, corner = false, near = false) => { let o = M.get(k); if (!o) M.set(k, (o = { t: 0, ax: x, az: z, ck: 0, on: false })); if ((o.ck = (o.ck || 0) - 1) <= 0) { o.ck = 6; o.on = W.onCarriageway(x, z, 0.35) || (near && !!W.offCarriageway && !W.offCarriageway(x, z, 1.1)) || (corner && !!T.graph?.turnNear?.(x, z, 1.3)); } o.n = this._rfN; if (Math.hypot(x - o.ax, z - o.az) > 0.7) { o.ax = x; o.az = z; o.t = 0; } else o.t += dt; o.x = x; o.z = z; o.yaw = yaw; o.w = w; o.l = l; o.rideOf = of; o.p = k; (o.on ? L : E).push(o); };
    for (const p of this.peds.peds) { if (p.d > 150 || p.fy !== undefined || p.ledBy) continue; const D = p.down; if (D) { const h = D.rag?.p, a = h ? Math.atan2(h[2].x - h[0].x, h[2].z - h[0].z) : D.yaw; put(p, h ? (h[0].x * 2 + h[2].x) / 3 : p.x, h ? (h[0].z * 2 + h[2].z) / 3 : p.z, a, 0.6, 1.75, null, false, !!p.hurtIn); } else if (!p.crossing && !p.kerb && (p.stand || p.board || p.flee || p.shove) && !p.board?.door) put(p, p.x, p.z, p.yaw || 0, 0.55, 0.5, p.shove?.c || null, p.stand?.kind === 'watch', p.stand?.kind === 'help' || p.stand?.kind === 'hurt'); else if (!p.crossing && p.d < 90) E.push(p); }
    this.incidents?.people(put); { const h = this.klPolice?.jam?.cop; if (h?.group?.parent) put(h, h.group.position.x, h.group.position.z, 0, 0.6, 0.6); }
    const F = this.onFoot; if (F?.active && !F.seq && !this.interiors?.active) put(F, F.state.x, F.state.z, F.state.yaw, 0.55, 0.5); { const A = (this._allFolk = this._folkL ||= []); A.length = 0;   /* (a list of its own, never the list of the people itself: that was handed out as it is where there's no Kerala about, and emptied here the next time round) */ for (const o of L) A.push(o); for (const p of T.crossing) A.push(p); for (const o of E) A.push(o); }   // (everybody, for those with a body of their own: vehicles/AIDriver.js)
    if (this._rfN % 120 === 0) for (const [k, o] of M) if (o.n < this._rfN - 60) M.delete(k);
  }

  // ------------------------------------------------------------------ events
  _wireEvents() {
    bus.on('traffic:hit', (e) => {
      const s = this.player.state;
      if (e.impact > 2) {
        this.fx.impact(e.x, 0.7, e.z, e.nx, e.nz, clamp(e.impact / 20, 0, 1), s.vx, s.vz);
        this.audio.playEvent('collision', { intensity: clamp(e.impact / 20, 0, 1), type: 'traffic', position: { x: e.x, y: 0.5, z: e.z } });
        this.camCtl.addShake(clamp(e.impact / 25, 0, 0.8));
        this.input.rumble(0.8, 0.5, 200);
        this._dentPlayer(e.x, e.z, clamp(e.impact / 25, 0, 1), { nx: e.nx, nz: e.nz, speed: e.impact * 0.7, half: 0.8 }); this.trafficRenderer?.crushed?.hit(e.car, e.x, e.z, e.nx, e.nz, e.impact * 0.7);
        if (e.impact > 6) this.progress.chain.crash();
        // a real smash, not a scrape, and the player's doing (not a car that ran into them)
        if (e.impact > 13 && this._atFault(s, e.car.x, e.car.z, e.car.v * Math.sin(e.car.yaw), e.car.v * Math.cos(e.car.yaw))) this.police.reportInfraction('hitCivilian', 1, 45);
        e.car.hitBy = this.player; if (e.impact > 13) this.incidents?.fromCrash(e.car);   // (a wreck: the ambulance, police and recovery truck come)
      }
    });
    // pedestrians struck by a vehicle (Pedestrians._hit): body thud, a jolt, and the police care
    bus.on('traffic:bump', (e) => { for (const c of e.cars) this.trafficRenderer?.crushed?.hit(c, e.x, e.z, e.nx, e.nz, e.impact * 0.6); });
    bus.on('traffic:riderThrown', (e) => { const two = this.trafficRenderer?.riderOf(e.car, true) || []; this.peds?.throwRider({ ...e, who: two[0], bike: e.car }); if (two[1]) this.peds?.throwRider({ ...e, x: (e.x ?? e.car.x) - Math.sin(e.car.yaw) * 0.6 + Math.cos(e.car.yaw) * 0.5, z: (e.z ?? e.car.z) - Math.cos(e.car.yaw) * 0.6 - Math.sin(e.car.yaw) * 0.5, who: two[1] }); });
    bus.on('ped:hit', (e) => {
      const k = clamp(e.speed / 22, 0.15, 1);
      this.audio.playEvent('collision', { intensity: k * 0.7, type: 'light', position: { x: e.x, y: 0.8, z: e.z } });
      if (e.vehicle === this.player) {
        this.camCtl.addShake(0.12 + k * 0.3);
        this.input.rumble(0.5 * k, 0.4, 120);
        this.police.reportInfraction('hitCivilian', e.speed > 11 ? 2 : 1, 60);
      }
    });
    // fights on foot: the police care about assault; witnesses call it in when someone is knocked out
    bus.on('ped:struck', () => this.police.reportInfraction('assault', 1, 45));
    bus.on('ped:ko', (e) => {
      this.police.reportInfraction('assault', 2, 70);
      const witnesses = this.peds.peds.filter((q) => !q.down && q !== e.ped && Math.hypot(q.x - e.x, q.z - e.z) < 30).length;
      if (this.police.state === 'idle' && witnesses && Math.random() < Math.min(0.85, 0.3 + witnesses * 0.12)) this.police.startPursuit(1, 'assault');
    });
    bus.on('player:wasted', () => this._wasted());
    bus.on('traffic:busStop', (e) => this.peds.busArrived(e.x, e.z, e.car));
    bus.on('ped:land', (e) => this.audio.playEvent('collision', { intensity: clamp(e.speed / 30, 0.1, 0.4), type: 'light', position: { x: e.x, y: 0.2, z: e.z } }));
    // knocked-over street furniture (any physics vehicle can do it)
    bus.on('prop:break', (e) => {
      const p = e.p;
      if (!p) return;
      this.debris.spawn(p, e.vx, e.vz, e.speed);
      const lamp = p.type === 'lamp';
      const k = clamp(e.speed / 30, 0.2, 1), sp = e.speed || 1;
      this.fx.impact(p.x, lamp ? 0.9 : 0.4, p.z, -e.vx / sp, -e.vz / sp, lamp ? k : k * 0.25, e.vx, e.vz);
      this.audio.playEvent('collision', { intensity: k, type: lamp ? 'pole' : 'barrier', position: { x: p.x, y: 0.5, z: p.z } });
      const s = this.player.state;
      if (Math.hypot(p.x - s.x, p.z - s.z) < 7) {
        this.camCtl.addShake(lamp ? 0.3 * k : 0.04);
        this.input.rumble(lamp ? 0.6 : 0.2, 0.3, lamp ? 160 : 60);
      }
    });
    bus.on('prop:restore', (cs) => this.debris.restore(cs.map((c) => c.prop).filter(Boolean)));
    bus.on('traffic:nearMiss', () => { this.player.state.nitro = Math.min(1, this.player.state.nitro + 0.1); });
    // (each kind its own: a bus or a lorry's long low air horn, a scooter's or an auto's beep)
    bus.on('traffic:honk', (e) => {
      const big = /bus|ksrtc|lorry|truck/.test(e.type || ''), small = /auto|scooter|commuter|bike|bullet/.test(e.type || ''), r = Math.random();
      this.audio.playEvent('horn', { position: { x: e.x, y: 0.5, z: e.z }, pitch: (big ? 0.68 : small ? 1.32 : 1) * (0.95 + r * 0.1), duration: big ? 0.5 + r * 0.7 : small ? 0.12 + r * 0.15 : 0.2 + r * 0.3 });
    });
    bus.on('police:pursuit', (e) => { this.hud.message('Pursuit', `${e.reason || ''} · heat ${e.heat}`, 2.2, true); this.audio.playEvent('heatUp'); });
    bus.on('police:heat', (e) => { this.hud.message(`Heat ${e.heat}`, '', 2, true); this.audio.playEvent('heatUp'); });
    bus.on('police:roadblock', () => this.ui.toast('ROADBLOCK REPORTED AHEAD', 'err', 3));
    bus.on('police:intercept', () => this.ui.toast('Units moving to intercept', '', 2));
    bus.on('police:cooldown', () => this.ui.toast('Out of sight — COOLDOWN', '', 2));
    bus.on('police:spotted', () => this.ui.toast('SPOTTED!', 'err', 1.5));
    bus.on('police:disabled', () => { this.ui.toast(`POLICE UNIT DISABLED +${formatMoney(500)}`, 'cash', 2); });
    bus.on('police:escaped', (e) => {
      this.hud.message('Escaped', `Bounty ${formatMoney(e.reward)}`, 3.5);
      this.audio.playEvent('escaped');
      this.save.addCash(e.reward, 'escape');
      this.save.addRep(Math.round(e.heat * 60));
      this.save.data.escapes++;
      this.save.data.bestHeat = Math.max(this.save.data.bestHeat, e.heat);
      this.save.save();
    });
    bus.on('police:busted', (e) => this._busted(e));
    bus.on('race:countdown', () => {});
    bus.on('race:count', (e) => { this.hud.message(String(e.n), '', 0.9); this.audio.playEvent('countdown', { final: false }); });
    bus.on('race:go', () => { this.hud.message('GO!', '', 1); this.audio.playEvent('countdown', { final: true }); });
    bus.on('race:checkpoint', (e) => {
      this.audio.playEvent('checkpoint');
      if (e.speed) this.hud.message(`${Math.round(e.speed)} km/h`, 'Speed trap', 1.2, true);
      else if (e.bonus) this.hud.message(`+${e.bonus}s`, `Checkpoint ${e.gate}/${e.total}`, 1.2, true);
    });
    bus.on('race:lap', (e) => this.hud.message(`Lap ${e.lap}/${e.laps}`, '', 1.5, true));
    bus.on('race:finished', (r) => {
      this.audio.playEvent('raceFinish');
      if (r.reward) { r.reward = Math.round(r.reward * this.progress.rewardMult); this.save.addCash(r.reward, 'race'); }
      if (r.rep) this.save.addRep(r.rep);
      if (r.win) this.save.data.raceWins++;
      const best = this.save.data.racesCompleted[r.def.id];
      if (!r.failed && !r.def.street && (!best || r.time < best)) this.save.data.racesCompleted[r.def.id] = r.time;
      this.save.save();
      this.hud.message(r.failed ? 'Failed' : r.win ? 'Winner' : 'Finished', r.detail || '', 2.2);
      setTimeout(() => { if (this.state.mode === 'drive') { this.state.mode = 'results'; this.ui.showResults(r); this.audio.setPaused(true); } }, 1800);
    });
    bus.on('race:aborted', () => this.ui.toast('Event abandoned'));
    bus.on('radio:tune', (e) => { if (this.state.mode === 'drive' && (!this.onFoot.active || this.boatRide?.active)) this.hud.radioBanner(e.station, e.song); });
    // progression announcements
    bus.on('progress:level', (e) => {
      const cars = e.unlocked.map((id) => CARS[id]?.name).filter(Boolean);
      this.hud.message(`Level ${e.level}`, cars.length ? `New car unlocked · ${cars.join(' · ')}` : 'Driver level up', 3.2);
      for (const n of cars) this.ui.toast(`UNLOCKED: ${n} — buy it in the GARAGE`, 'cash', 5);
      this.audio?.playEvent('raceFinish');
    });
    bus.on('mission:complete', ({ mission, reward }) => {
      this.hud.message('Mission complete', mission.name, 3);
      this.ui.toast(`${mission.name}: ${this.progress.rewardText(reward)}`, 'cash', 5);
      if (reward.car) this.ui.toast(reward.gift ? `${CARS[reward.car]?.name} is waiting in your garage` : `UNLOCKED: ${CARS[reward.car]?.name} — buy it in the GARAGE`, 'cash', 6);
      this.audio?.playEvent('checkpoint');
    });
    bus.on('progress:speed', (e) => this.ui.toast(`${e.kmh} KM/H CLUB +${e.xp} XP`, '', 2.5));
    bus.on('style:bank', (e) => { if (e.xp >= 5) this.ui.toast(`STYLE ${e.score.toLocaleString()} (x${e.mult}) · +${e.xp} XP${e.cash ? ` · +${formatMoney(e.cash)}` : ''}`, 'cash', 2.4); });
    bus.on('style:lost', () => this.ui.toast('CHAIN LOST', 'err', 1.4));
    bus.on('progress:cash', (e) => { if (e.delta > 0 && e.reason) this.ui?.toast(`+${formatMoney(e.delta)}`, 'cash', 2); });
    bus.on('renderer:fallback', (e) => setTimeout(() => this.ui?.toast(`WebGPU unavailable — using WebGL2 (${e.reason.slice(0, 60)})`, '', 5), 500));
    bus.on('settings:changed', (e) => { if (e.section === 'audio') this.audio?.applySettings(this.settings.audio); });
    addEventListener('keydown', (e) => { if (e.code === 'F11') { e.preventDefault(); this.toggleFullscreen(); } });
    addEventListener('beforeunload', () => { this._persistPosition(); this.save.save(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state.mode === 'drive') this.pause(); });
  }

  _wireAudioUnlock() {
    const unlock = async () => {
      if (this.audioReady) return;
      this.audioReady = true;
      try { await this.audio.init(); this.audio.applySettings(this.settings.audio); this.audio.setRadioStation(this.settings.audio.radio ?? 0, false); this.audio.setMusic(true); } catch (e) { console.warn('[Audio] init failed', e); }
    };
    addEventListener('pointerdown', unlock, { once: false });
    addEventListener('keydown', unlock, { once: false });
  }

  // you and another car with a model of its own have run into each other: a mark on both
  bumped(v, h) { if (!(h?.impact > 7)) return; dentVehicle(v, h); this._dentPlayer(h.x, h.z, clamp(h.impact / 25, 0, 1), { nx: h.nx, nz: h.nz, speed: h.impact * 0.6, half: 0.8 }); }
  // (H: nx, nz: which way it was pushed, in the world; speed: how fast, m/s; half: how wide what it hit is; low: its top)
  _dentPlayer(wx, wz, strength, H = null) {
    const s = this.player.state; if (this.cheats?.on.IRUMBU) return;
    const dx = wx - s.x, dz = wz - s.z;
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c; // world -> car local (x left, z fwd)
    if (H && (H.nx || H.nz)) { const nx = H.nx * c - H.nz * sn, nz = H.nx * sn + H.nz * c; H = { ...H, nx, nz }; } else if (H) { H = { ...H }; delete H.nx; delete H.nz; }
    this.player.renderer.dent(lx, lz, strength, H);
    this.player.renderer.setDamageLook(s.damage);
    this.fx2.damageFlash = Math.max(this.fx2.damageFlash, strength * 0.6);
  }

  _wasted() {
    if (this.cheats?.on.VEERAN) { this.onFoot.heal(); return; }
    this.state.mode = 'busted';
    this.bustT = 0; this.wasted = true; this.hud.setPrompt(null);
    const bill = Math.min(this.save.data.cash ?? 0, 500);
    this.hud.message('Wasted', `Hospital bill ${formatMoney(bill)}`, 4.5);
    this.audio.playEvent('busted');
    this.camCtl.cinematic = { t: 0, r: 6, h: 3 };
    this.save.addCash(-bill);
    if (this.races.active) this.races.abort();
    this.save.save();
  }

  _busted(e) {
    this.state.mode = 'busted'; this.hud.setPrompt(null);
    this.bustT = 0;
    this.hud.message('Busted', `Police arrest · Fine ${formatMoney(e.fine)}`, 4.5);
    this.audio.playEvent('busted');
    this.camCtl.cinematic = { t: 0, r: 9, h: 3.5 };
    this.save.addCash(-e.fine);
    this.save.data.busts++;
    if (this.races.active) this.races.abort();
    this.save.save();
  }

  // ------------------------------------------------------------------ modes
  start() {
    this.state.mode = 'menu';
    this.ui.showMainMenu();
    this.camCtl.cinematic = { t: 0, r: 8, h: 2.2 };
    this.last = performance.now();
    this.rm.renderer.setAnimationLoop(() => this._frame());
  }
  // The shaders of what is about to be drawn, compiled in the background (KHR_parallel_shader_compile) instead of at
  // the first frame it is drawn: on a PC each new shader is a stall of a tenth of a second or more, and the first
  // frame of a drive compiled 28 of them at once (the trees, the people, the traffic, the car's close-up parts); a new
  // tile up to a dozen, each vehicle type a few
  // (compiled for where the scene is drawn: post-processing draws it into a buffer of its own, and a shader drawing
  // to a buffer is not the one drawing to the screen: no tone mapping, linear colour)
  warm(o) {
    const R = this.rm?.renderer;
    if (!o || typeof R?.compileAsync !== 'function') return Promise.resolve();
    const prev = R.getRenderTarget?.() ?? null;
    try {
      R.setRenderTarget?.(this.rm.post?.composer?.renderTarget1 ?? null);
      return R.compileAsync(o, this.camera, this.scene).catch(() => {});
    } catch { return Promise.resolve(); } finally { R.setRenderTarget?.(prev); }
  }

  // one of each person, made and their shaders compiled in the background, a few at a time, then let go (the first
  // pedestrians drawn compiled theirs mid-drive)
  _warmPeople() {
    const H = this.humans;
    if (!H?.ready || this._warmedPeople) return;
    this._warmedPeople = true;
    // (somebody of each kind - a mundu, trousers, glasses, a churidar, a saree - and the story's own characters)
    const list = [...[['m', 1], ['m', 8], ['f', 3], ['f', 14], ['f', 41]].map(([sex, n]) => person(n, { ...H.place, sex, age: n === 41 ? 52 : undefined, ...(sex === 'f' ? { folk: false } : {}) })), ...(H.folk ? H.folk.kinds(H.place) : []), ...H.models.map((m) => m.id)], made = [];
    let i = 0;
    const step = async () => {
      if (i < list.length) {   // (one at a time: a person is a copy of a skinned model)
        const q = list[i++]; if (typeof q === 'object') await H.wardrobe.ready(q);
        const h = H.create(q, { shadow: true }); if (h) made.push(h);
        return void setTimeout(step, 50);
      }
      // (those of the off-road game: hair that moves with the face, and hair that doesn't)
      const more = []; for (const h of made) if (h.person?.folk) h.group.traverse((o) => { if (o.name === 'Locks' && o.morphTargetInfluences?.length) { const g = o.geometry.clone(); g.morphAttributes = {}; const m = new THREE.SkinnedMesh(g, o.material); m.bind(h.skeleton, new THREE.Matrix4()); more.push(m); } });
      this.warm({ traverse: (cb) => { for (const h of made) h.group.traverse(cb); for (const m of more) cb(m); }, traverseVisible() {} }).finally(() => {
        // (the people made from parts and theirs are kept, without their pictures: a shader nobody uses any more is thrown away, and was made again when the first of them came round the corner)
        for (const h of made) if (!h.person) h.dispose?.(); this._kinds = { people: made.filter((h) => h.person), more, left: 2 };
      });
    };
    setTimeout(step, 0);
  }

  // each kind of person drawn for the first two pictures of a drive, two millimetres tall before the camera: a shader that's been made is only finished when it's first drawn with, and that was as they came round a corner
  _firstSight() {
    const K = this._kinds, c = this.camera; if (!K.group) { K.group = new THREE.Group(); K.group.name = 'first sight'; for (const h of K.people) { h.group.visible = h.root.visible = true; K.group.add(h.group); h.group.traverse((o) => { if (o.isMesh) o.visible = true; }); } for (const m of K.more) K.group.add(m); K.group.scale.setScalar(0.0012); this.scene.add(K.group); }
    c.updateMatrixWorld(); c.getWorldDirection(K.group.position).multiplyScalar(2.5).add(c.position); K.group.updateMatrixWorld(true); for (const h of K.people) h.skeleton?.update();
    if (--K.left === 0) setTimeout(() => { K.group.removeFromParent(); for (const h of K.people) for (const o of h.worn?.own || []) if (o.isTexture) { o.source?.data?.close?.(); o.dispose(); } }, 0);
  }

  async play() {
    if (this._starting) return;
    this._starting = true;
    // What the drive draws is made ready before it starts, all of it. (Four seconds were given it, and whatever wasn't done by then stood the picture still one by one while one drove off: on Windows,
    // the first time, that's a minute's work. Kept by the computer: the next time it's there at once)
    { let veil = null; const t0 = performance.now(), told = (k) => { if (performance.now() - t0 < 700 || k >= 1) return; if (!veil) { veil = document.createElement('div'); veil.className = 'ready-veil'; veil.innerHTML = '<div><b>Getting the picture ready</b><i><u></u></i><small>This takes a while only the first time</small></div>'; document.body.appendChild(veil); } veil.querySelector('u').style.width = `${Math.round(k * 100)}%`; };
      try { if (this.rm.backend === 'webgl2') { this.warm(this.scene); await this._made(undefined, 75000, told); } else await Promise.race([this.warm(this.scene), new Promise((r) => setTimeout(r, 4000))]); } finally { this._starting = false; veil?.remove(); } }
    this.ui.clear();
    this.state.mode = 'drive';
    this.camCtl.cinematic = null;
    this.camCtl.mode = this.settings.gameplay.defaultCamera ?? 1;
    this.camCtl.snap(this.player);
    document.getElementById('hud').classList.remove('hidden');
    this.audio.setPaused(false);
    const SD = this.save.data.story;
    if (this.world.kerala && this.story.prologue && !SD.done[this.story.prologue.id] && !SD.prologueOffered && !Object.keys(SD.done).length && !this.story.active) this.story.startPrologue();
    else if (this.world.kerala && inHills(this.save.data) && !SD.toldHills && Math.hypot(this.player.state.x - START.x, this.player.state.z - START.z) > 6000) { SD.toldHills = 1; this.ui.showHills(() => this.toHills()); }
    else if (this.world.kerala) (SD.told = (SD.told || 0) + 1) < 3 && this.ui.toast(document.documentElement.classList.contains('touch')
      ? 'Kerala is yours to explore: every car is in your garage (pause menu). 🚗 gets you in and out of cars (or onto a bike), 👊 to fight on foot, 🗺 for the map.'
      : 'Kerala is yours to explore: every car is in your garage (G). F gets you in and out of cars (or onto a bike), Q to fight on foot, M for the map.', '', 9);
    // (the phone is how the rest is found: once per save, a little after the first toast)
    if (this.world.kerala && !this.settings.gameplay.phoneTold) { this.settings.gameplay.phoneTold = true; this.settings.save?.(); setTimeout(() => { if (this.state.mode === 'drive' && !this.story.active) this.ui.toast(document.documentElement.classList.contains('touch') ? '📱 is your phone: rides and trains, taxi and parcel jobs, businesses to buy, the mechanic. At the water\'s edge, ! takes a boat.' : 'T is your phone: rides and trains, taxi and parcel jobs, businesses to buy, the mechanic. At the water\'s edge, E takes a boat.', '', 10); else { this.settings.gameplay.phoneTold = false; this.settings.save?.(); } }, 11000); }
    else if (!this.world.kerala) this.ui.toast(Object.keys(this.save.data.story?.done || {}).length ? 'Story missions: follow the coloured markers on the minimap. Buy property at the green markers, earn cash at the odd-job stands. F gets you in and out of cars.' : 'Port Halvern is yours to explore: every car is in your garage (G). Tully has work for you (orange marker); green markers are property for sale, and the stands on the map pay for taxi fares, courier runs and car exports. F gets you in and out of cars.', '', 9);
  }
  // up to Peravoor, where the story begins (then: what to do once there)
  toHills(then = null) { this.state.mode = 'drive'; this.phone.ride({ name: START.name, x: START.x, z: START.z, d: 0, story: 'Kannur district, up in the hills', done: (ok) => ok && then?.() }, 0); }
  // the story from its beginning: cars, money and what one's found stay
  newStory() { this.story.abort(); this.save.data.story = { done: {}, v2: 1, toldHills: 1 }; this.story.fresh(); this.save.save(); this.play(); }
  pause() {
    if (this.state.mode !== 'drive') return;
    this.state.mode = 'paused';
    this.audio.setPaused(true);
    this.ui.showPause();
  }
  resume() {
    this.ui.clear();
    // (on a journey still: its screen stays, and it goes on. Set to 'drive', it was never there, and the screen black for good)
    if (this.phone?.trip) { this.state.mode = 'travel'; return; }
    this.state.mode = 'drive';
    this.audio.setPaused(false);
    document.getElementById('hud').classList.remove('hidden');
  }
  toMainMenu() {
    this.jobs?.stop(null);
    this.boatRide?.clear(); this.ferries?.clear(); this.jetties?.clear(); this.sit?.clear();
    this.races.abort();
    this.story.abort();
    this.rivals.clear();
    this.police.clearAll();
    this.state.mode = 'menu';
    document.getElementById('hud').classList.add('hidden');
    this.camCtl.cinematic = { t: 0, r: 8, h: 2.2 };
    this.audio.setPaused(false);
    this.ui.showMainMenu();
  }
  openMap() { if (this.state.mode !== 'drive') return; this.state.mode = 'map'; this.audio.setPaused(true); this.ui.showMap(false); }
  closeMap() { this.resume(); }
  async openGarage() {
    this.prevMode = this.state.mode;
    this.state.mode = 'garage';
    document.getElementById('hud').classList.add('hidden');
    this.audio.setPaused(true);
    this.garage._studioLights();
    if (carEnv.tex) carEnv.set(this.garage.env);   // (the studio's lights in the paint, not the street's)
    await this.garage.show();
  }
  closeGarage() {
    this.garage.hide();
    if (carEnv.tex) carEnv.set(this.rm.probe?.rounds ? this.rm.probe.target.texture : null);
    const prevCar = this.player.carId;
    // apply car / customization / upgrades to the driven car
    if (prevCar !== this.save.data.currentCar) {
      const s = this.player.state;
      this.spawnPlayer({ x: s.x, z: s.z, yaw: s.yaw });
      this.camCtl.snap(this.player);
    } else {
      const d = this.save.data.cars[prevCar];
      this.player.physics.setParams(tunedParams(prevCar, d.upgrades));
      this.player.renderer.applyCustom(d.custom);
      this.player.renderer.setDamageLook(this.player.state.damage);
    }
    this.ui.clear();
    if (this.prevMode === 'menu') { this.state.mode = 'menu'; this.ui.showMainMenu(); this.audio.setPaused(false); }
    else this.resume();
  }
  startEvent(ev) {
    this.ui.clear();
    this.state.mode = 'drive';
    this.audio.setPaused(false);
    this.police.clearAll();
    this.gps = null;
    this.player.state.nitro = 1;
    this.races.start(ev);
  }
  // cars the city planner parked along streets, in lots and on driveways: the nearest ones are drawn
  // through the traffic renderer (they already have colliders)
  _parkedNear(dt) {
    this._pkT = (this._pkT || 0) - dt;
    const cp = this.camera.position;
    if (this._pkT <= 0 || !this._pk) {
      this._pkT = 0.5;
      const all = this.world.planner.parked, near = [];
      const q = this.preset.shadows, most = q === "off" || q === "still" || !q ? (this.preset.textureSize > 256 ? 7 : 4) : q === "high" ? 30 : 16, reach = most < 8 ? 70 : most < 20 ? 110 : 170; for (const c of all) { const d = Math.hypot(c.x - cp.x, c.z - cp.z); if (d < reach && !c.gone && this.lib.has(c.type)) near.push([d, c]); }
      near.sort((a, b) => a[0] - b[0]);
      this._pk = near.slice(0, most).map(([d, c]) => (c._r ||= { home: c, type: c.type, x: c.x, y: this.world.layout.groundHeight(c.x, c.z), z: c.z, yaw: c.rot, pitch: 0, roll: 0, color: new THREE.Color((TYPE_SPECS[c.type]?.colors || TRAFFIC_COLORS)[c.color % (TYPE_SPECS[c.type]?.colors || TRAFFIC_COLORS).length]), brake: 0, spin: 0, lod: 0, dist: d, parked: true }));
    }
    for (const r of this._pk) { r.dist = Math.hypot(r.x - cp.x, r.z - cp.z); r.lod = r.dist < this.preset.carLod1Distance ? 0 : 1; }
    return this._pk;
  }

  // follow a friend in the session on the GPS (call again, or set another destination, to stop)
  trackFriend(id) {
    const r = this.net.remotes?.get(id);
    if (!r) return;
    if (this.gps?.friend === id) { this.gps = null; this.ui.toast(`Stopped tracking ${r.name}`); return; }
    this.setGPS(r.x, r.z);
    this.gps.friend = id; this.gps.name = r.name;
    this.ui.toast(`Tracking ${r.name}`);
  }
  // The way along the roads from where the player is to a place: off along the lane they're in, the way they're facing, and
  // up to the place's own bit of road. (It went from the nearest junction, wherever that lay: worked out again every five
  // seconds, the line led back behind the car as often as not, and straight across the houses to get there)
  // (toward: which way it goes on from there - on that side of the road, then)
  _wayTo(x, z, toward = null) {
    const G = this.traffic?.graph, R = this.world.router, f = this.focusState, onFoot = this.onFoot?.active; if (!G || !R?.way) return null;
    // the lanes about a point: those as near as the nearest, or nearly - both sides of the road, the arms of a roundabout
    const about = (px, pz, far, slack, max, pen) => {
      const L = []; let near = Infinity;
      for (const l of G.lanes) {
        if (l.kind !== 'lane') continue; const P = l.pts; let bd = far, bs = 0, bi = 0, cum = 0;
        for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], az = P[i - 1][1], dx = P[i][0] - ax, dz = P[i][1] - az, e = Math.hypot(dx, dz) || 1; if (Math.abs(px - ax) < e + far && Math.abs(pz - az) < e + far) { const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (e * e))), d = Math.hypot(ax + dx * t - px, az + dz * t - pz); if (d < bd) { bd = d; bs = cum + e * t; bi = i; } } cum += e; }
        if (!bi) continue; const e = Math.hypot(P[bi][0] - P[bi - 1][0], P[bi][1] - P[bi - 1][1]) || 1; near = Math.min(near, bd); L.push({ lane: l, s: Math.min(bs, l.length), dist: bd, dx: (P[bi][0] - P[bi - 1][0]) / e, dz: (P[bi][1] - P[bi - 1][1]) / e });
      }
      for (const q of L) q.pen = pen(q); return L.filter((q) => q.dist <= near + slack).sort((p, q) => p.pen - q.pen).slice(0, max);
    };
    const hx = Math.sin(f.yaw), hz = Math.cos(f.yaw), mine = onFoot ? null : G.nearest(f.x, f.z, (l) => l.kind === 'lane')?.lane && G.nearest(f.x, f.z, (l) => { if (l.kind !== 'lane') return false; const a = l.pts[0], b = l.pts[l.pts.length - 1]; return (b[0] - a[0]) * hx + (b[1] - a[1]) * hz > 0; }),
      // (round in the road where one stands, if it's all one road. Not over the divider of a road that has one: on to where one can)
      starts = about(f.x, f.z, 90, 7, 6, (q) => q.dist * 2 + (onFoot ? 0 : q.dx * hx + q.dz * hz < -0.25 ? (mine && mine.dist < 9 && q.lane.edge !== mine.lane.edge && (q.lane.edge?.cls ?? 9) <= 4 ? 1500 : 130) : 0)); if (!starts.length) return null;
    const goals = about(x, z, 400, 12, 6, (q) => q.dist * 1.5 + (toward && q.dx * toward[0] + q.dz * toward[1] < 0 ? 400 : 0)); if (!goals.length) return null;
    // (a goal on a road that joins no other, or oneself on one: to the nearest place that can be got to. It fell back on the rough line for long journeys, straight over the fields, and wanted one back the other way every few metres)
    let W = R.way(starts, goals), short = false; if (!W) short = !!(W = R.way(starts, about(x, z, 400, 400, 70, (q) => q.dist * 3))); if (!W && !onFoot) W = R.way(about(f.x, f.z, 120, 120, 40, (q) => q.dist * 6), goals); if (!W) return null;
    const out = {}, run = (l, s0, s1) => { const Q = []; l.sample(s0, out); Q.push([out.x, out.z]); let c = 0; for (let i = 1; i < l.pts.length - 1; i++) { c += Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]); if (c > s0 + 1 && c < s1 - 1) Q.push([l.pts[i][0], l.pts[i][1]]); } l.sample(s1, out); Q.push([out.x, out.z]); return Q; };
    // (over a junction the way traffic turns there; or, where none does, to where the two roads meet. Straight from one's end to the other's start it cut the corner, through a house now and then)
    const over = (a, b) => {
      const c = a.next?.find((k) => k.kind === 'connector' && k.next?.includes(b)); if (c && c.length > 3) return [0.25, 0.5, 0.75].map((k) => { c.sample(c.length * k, out); return [out.x, out.z]; });
      a.sample(a.length, out); const ax = out.x, az = out.z, ux = out.dx, uz = out.dz; b.sample(0, out); const wx = out.x - ax, wz = out.z - az, k = ux * out.dz - uz * out.dx; if (Math.abs(k) < 0.25) return []; const t = (wx * out.dz - wz * out.dx) / k, q = (wx * uz - wz * ux) / k; return t > 1 && t < 45 && q < -1 && q > -45 ? [[ax + ux * t, az + uz * t]] : [];
    };
    const Q = [[f.x, f.z], ...(W.direct ? run(W.start.lane, W.start.s, Math.max(W.start.s + 0.5, W.goal.s)) : [...run(W.start.lane, W.start.s, W.start.lane.length), ...W.lanes.flatMap((l, i) => [...over(i ? W.lanes[i - 1] : W.start.lane, l), ...run(l, 0, l.length)]), ...over(W.lanes[W.lanes.length - 1] || W.start.lane, W.goal.lane), ...run(W.goal.lane, 0, W.goal.s)])];
    if (W.goal.dist < 60) Q.push([x, z]); const T = tidy(Q); T.short = short; return T;
  }
  // still on the way? What's behind is taken off it (worked out afresh every five seconds it was a stutter each time)
  _along(f) {
    const R = this.gps.route; if (!R || R.length < 2) return false; let bi = -1, bd = 26 * 26;
    for (let i = 1, d = 0; i < R.length && d < 260; i++) { const [ax, az] = R[i - 1], bx = R[i][0] - ax, bz = R[i][1] - az, l2 = bx * bx + bz * bz || 1, t = Math.max(0, Math.min(1, ((f.x - ax) * bx + (f.z - az) * bz) / l2)), q = (ax + bx * t - f.x) ** 2 + (az + bz * t - f.z) ** 2; if (q < bd - 1) { bd = q; bi = i; } d += Math.sqrt(l2); }
    if (bi < 0) return false; this.gps.lost = 0; R.splice(0, bi, [f.x, f.z]); return true;
  }
  // the next turn on that way: { turn: -1 left | 1 right | 2 right round, d: metres to it }, or null
  nextTurn() {
    const R = this.gps?.route; if (!R || R.length < 3) return null; const f = this.focusState; let i0 = 0, bd = Infinity;
    for (let i = 0; i < Math.min(R.length, 60); i++) { const d = Math.hypot(R[i][0] - f.x, R[i][1] - f.z); if (d < bd) { bd = d; i0 = i; } }
    const dir = (i, k) => { let j = i, d = 0; while (j + k >= 0 && j + k < R.length && d < 14) { d += Math.hypot(R[j + k][0] - R[j][0], R[j + k][1] - R[j][1]); j += k; } return j === i ? null : Math.atan2((R[j][0] - R[i][0]) * k, (R[j][1] - R[i][1]) * k); };
    let d = Math.max(0, bd < 40 ? 0 : bd);
    for (let i = i0 + 1; i < R.length - 1 && d < 900; i++) {
      d += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); const a = dir(i, -1), b = dir(i, 1); if (a === null || b === null) continue;
      let t = b - a; while (t > Math.PI) t -= Math.PI * 2; while (t < -Math.PI) t += Math.PI * 2; if (Math.abs(t) < 0.62) continue;
      // (the sharpest place of the bend. Left is +: x runs to the west)
      let m = i, mt = t, e = d; for (let j = i + 1, q = d; j < R.length - 1; j++) { q += Math.hypot(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]); if (q > d + 16) break; const g = dir(j, -1), h = dir(j, 1); if (g === null || h === null) break; let w = h - g; while (w > Math.PI) w -= Math.PI * 2; while (w < -Math.PI) w += Math.PI * 2; if (Math.abs(w) > Math.abs(mt)) { m = j; mt = w; e = q; } } void m;
      return { turn: Math.abs(mt) > 2.6 ? 2 : mt > 0 ? -1 : 1, d: e };
    }
    return { turn: 0, d: Math.min(900, d) };
  }
  // (the way being followed already leads there: kept. Missions asked for it afresh every two and a half seconds, a stutter each
  // time, and now and then it had changed its mind and wanted one back the way one had come)
  keepGPS(x, z) { const P = this.gps; if (P && !P.friend && P.route?.length > 1 && this.world.kerala && Math.hypot(P.x - x, P.z - z) < 8 && !(P.long && (P.kept = (P.kept || 0) + 1) > 6)) return; this.setGPS(x, z); }
  setGPS(x, z) {
    const L = this.world.layout;
    const s = this.player.state;
    if (this.world.kerala) {
      const f = this.focusState, pts = (ids) => ids.map((id) => [L.nodes[id].x, L.nodes[id].z]);
      { const way = this._wayTo(x, z); if (way && (way.short || Math.hypot(way[way.length - 1][0] - x, way[way.length - 1][1] - z) < 200)) { this.gps = { x, z, t: 0, route: way }; return; } }
      // nearby: the streets as loaded (every lane, both ways)
      const ids = L.route(L.nearestNode(f.x, f.z), L.nearestNode(x, z)), local = pts(ids), end = local[local.length - 1];
      if (end && Math.hypot(end[0] - x, end[1] - z) < 200) { this.gps = { x, z, t: 0, route: [[f.x, f.z], ...local, [x, z]] }; return; }
      // further: the state's highways and main roads, reached along the local streets
      const H = (this.highways ||= this.world.index?.majors ? new KeralaHighways(this.world.index.majors) : null);
      if (!H) { this.gps = { x, z, t: 0, route: [[f.x, f.z], ...local, [x, z]] }; return; }
      // The highway leg: the one already being followed, from wherever it's joined now, or one worked out afresh from the main
      // road nearest here - whichever is shorter with the streets there counted in, the new one only if it's clearly so.
      // (Till the main road was reached the plan was forgotten each time and another nearest road aimed at: on the way to
      // Chirakkal, 9 km, it led round and round the same village)
      const b = H.nearest(x, z), len = (Q) => { let d = 0; for (let i = 1; i < Q.length; i++) d += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); return d; }, plans = [];
      if (this._hwB === b && this._hw?.length > 1) { let bi = 0, bd = Infinity; for (let i = 0; i < this._hw.length; i++) { const d = (this._hw[i][0] - f.x) ** 2 + (this._hw[i][1] - f.z) ** 2; if (d < bd) { bd = d; bi = i; } } plans.push({ all: this._hw, hw: this._hw.slice(bi), k: 0.8 }); }
      { const all = H.route(H.nearest(f.x, f.z), b); if (all.length && !(plans[0] && plans[0].hw[0][0] === all[0][0] && plans[0].hw[0][1] === all[0][1])) plans.push({ all, hw: all, k: 1 }); }
      let best = null;
      for (const P of plans) {
        // (joined a little further on than its nearest point: that lay behind the car as often as not, and the way there was back)
        let hw = P.hw; { let k = 0, d = 0; const all = len(hw); while (k < hw.length - 2 && d < Math.min(240, all * 0.4)) { k++; d += Math.hypot(hw[k][0] - hw[k - 1][0], hw[k][1] - hw[k - 1][1]); } hw = hw.slice(k); }
        const q = hw[Math.min(2, hw.length - 1)], way = this._wayTo(hw[0][0], hw[0][1], [q[0] - hw[0][0], q[1] - hw[0][1]]), lead = way ? way.slice(1, -1) : pts(L.route(L.nearestNode(f.x, f.z), L.nearestNode(hw[0][0], hw[0][1])));
        const e = lead.length ? lead[lead.length - 1] : [f.x, f.z], cost = (len([[f.x, f.z], ...lead]) * 1.3 + Math.hypot(e[0] - hw[0][0], e[1] - hw[0][1]) * 3 + len(hw)) * P.k; if (!best || cost < best.cost) best = { cost, hw, lead, all: P.all };
      }
      const hw = best ? best.hw : [], lead = best ? best.lead : local; this._hwB = b; this._hw = best?.all || null;
      this.gps = { x, z, t: 0, route: tidy([[f.x, f.z], ...lead, ...hw, [x, z]]), long: true };
      return;
    }
    const ids = L.route(L.nearestNode(s.x, s.z), L.nearestNode(x, z));
    this.gps = { x, z, route: [[s.x, s.z], ...ids.map((id) => [L.nodes[id].x, L.nodes[id].z]), [x, z]] };
  }
  toggleFullscreen() {
    // (the installed game: its window's own, and it's as it was left the next time)
    if (window.vettaDesktop) { const on = !window.vettaDesktop.isFullScreen(); window.vettaDesktop.fullScreen(on); this.settings.gameplay.fullscreen = on; this.settings.save?.(); return; }
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => this.ui.toast('Fullscreen blocked — press F11', 'err'));
  }

  async benchmark(frames = 40) {
    // render real frames at the spawn and time the work itself: on WebGL a 1-pixel readback waits for
    // the GPU to finish, so the result is not capped by the display's refresh rate
    const times = [];
    const gl = this.rm.backend === 'webgl2' ? this.rm.renderer.getContext() : null;
    const px = new Uint8Array(4);
    // (drawing only: the world's own updates build the tiles still to come, a few milliseconds a frame, which is not
    // what the graphics card can do; timed with them, a fast card measured slow)
    for (let i = 0; i < frames; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const t0 = performance.now();
      this.camCtl.update(1 / 60, this.player, this.input.controls, {});
      this.rm.render(this.scene, this.camera, 1 / 60);
      if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      else await new Promise((r) => requestAnimationFrame(r));
      if (i > 8) times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    return times[Math.floor(times.length / 2)] || 16;
  }

  // Settings > Graphics > Optimize: the levels tried one after another on the scene as it is, each drawn for a moment and timed, from the one the card's name suggests: up while there's room for 60 pictures a second with the
  // game's own work beside it, else down. The best that is smooth is kept, everything else back to automatic. (What NVIDIA's own app does for the games on NVIDIA's list; it can't be got to do it for this one.)
  // say(level, how many so far): told before each. -> { level, ms, tried: [[level, ms]...] }, or null if it's at it already
  async optimize(say = () => {}, room = 12) {
    if (this._optimizing) return null; this._optimizing = true; const S = this.settings.graphics, Q = this.quality, tried = [], took = {}; let best = null;
    try {
      for (const k of ['quality', 'shadows', 'reflections', 'postProcessing', 'ambientOcclusion', 'carReflections', 'viewDistance', 'trafficDensity', 'particles']) S[k] = 'auto'; S.resolutionScale = 1; S.smooth = true; S.paceLevel = S.paceLoad = S.paceGpu = null; if (this.pace) this.pace.hold = 1e6; this.rm.dynScale = 1; this.rm.resize();
      const at = async (i) => { if (took[i] !== undefined) return took[i]; const l = QUALITY_LEVELS[i]; say(l, tried.length); await Promise.race([new Promise((r) => this.changeOver(Q.apply(l, null), true, r)), new Promise((r) => setTimeout(r, 45000))]); await new Promise((r) => setTimeout(r, 350)); took[i] = await this.benchmark(30); tried.push([l, took[i]]); return took[i]; };
      const guess = QUALITY_LEVELS.indexOf(Q.guessLevel()), top = IS_MOBILE ? 1 : Q.gpu.recognized && guess < 3 ? Math.min(4, guess + 2) : 4; let i = Math.min(top, guess);
      if (await at(i) <= room) { while (i < top && await at(i + 1) <= room) i++; } else while (i > 0 && await at(--i) > room); best = { level: QUALITY_LEVELS[i], ms: took[i], tried };
      S.detectedQuality = best.level; S.detectedGpu = Q.gpuKey; this.settings.save(); await new Promise((r) => { this.changeOver(Q.apply(best.level, null), true, r); setTimeout(r, 45000); });
    } finally { this._optimizing = false; this.pace?.reset(); }
    return best;
  }

  // What the picture costs on this card, in milliseconds of work a frame, and how much of that each of the newer
  // parts of it is: a few frames drawn with it and a few without, timed as the benchmark is (a readback waits for
  // the card to finish, so the display's refresh rate doesn't cap it). For Settings > Graphics: a card too slow for
  // a level shows it here, and which switch buys the most back.
  async measureEffects(frames = 16) {
    const R = this.rm.renderer, gl = this.rm.backend === 'webgl2' ? R.getContext() : null, px = new Uint8Array(4);
    // (the median of the frames after the first few; and no more than a second and a half of them at each setting:
    // with no graphics card at all - a software renderer - one frame can take seconds)
    const time = async () => {
      const t = [], start = performance.now();
      for (let i = 0; i < frames && (i < 2 || performance.now() - start < 1500); i++) {
        const t0 = performance.now();
        this.rm.render(this.scene, this.camera, 1 / 60);
        if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        else await (R.backend?.device?.queue?.onSubmittedWorkDone?.() ?? new Promise((r) => requestAnimationFrame(r)));
        t.push(performance.now() - t0);
      }
      const kept = t.slice(Math.min(4, t.length - 1)).sort((a, b) => a - b);
      return kept[kept.length >> 1];
    };
    const grass = this.world.grassField?.mesh, clouds = this.env.clouds, ao = this.rm.post?.ao;
    const out = { frame: await time() };
    const without = async (o, key) => { const was = o[key]; o[key] = false; let t; try { t = await time(); } finally { o[key] = was; } return Math.max(0, out.frame - t); };
    if (ao && 'enabled' in ao) out.ao = await without(ao, 'enabled');
    if (grass) out.grass = await without(grass, 'visible');
    if (clouds) out.clouds = await without(clouds, 'visible');
    if (this.rm.probe?.target) out.reflections = Math.max(0, out.frame - await (async () => { const P = this.rm.probe, was = P.rate; P.rate = 0; try { return await time(); } finally { P.rate = was; } })());
    this.rm.render(this.scene, this.camera, 1 / 60);
    return out;
  }

  _keptOn(p) { const K = this.rm.kept; if (!K) return; K.on = this.env.kept = !!this.world?.kerala && p.shadows !== 'off' && p.shadows !== 'still'; K.dispose(); }
  // the picture kept quick enough for whatever it runs on: core/Pace.js
  _governor(dt) {
    const S = this.settings.graphics; if (S.smooth === false || this._optimizing || this.state.mode !== 'drive' || document.hidden) return; const rm = this.rm;
    const P = this.pace ||= new Pace({ levels: QUALITY_LEVELS, level: () => this.quality.level, auto: () => S.quality === 'auto', scale: () => rm.dynScale || 1, setScale: (k) => { rm.dynScale = k; rm.resize(); },
      load: () => this.quality.load, setLoad: (i) => this.changeOver(this.quality.apply(this.quality.level, i), true),
      setLevel: (l, down) => { P.hold = 1e6; this.changeOver(this.quality.apply(l), true, () => { P.hold = 0; P.cool = 5; }); if (down) this.ui.toast(`Graphics set to ${QUALITY_LABELS[l]}, to keep it running smoothly`, '', 3); },
      remember: (l) => { if (S.paceLevel === l && S.paceLoad === this.quality.load && S.paceGpu === this.quality.gpuKey) return; S.paceLevel = l; S.paceLoad = this.quality.load; S.paceGpu = this.quality.gpuKey; this.settings.save(); } });
    P.frame(dt * 1000, this._workMs || 0);
  }

  // ------------------------------------------------------------------ save slots
  // three slots: progress, the car, where you are (on foot or at the wheel), the time of day and the weather
  saveSlots() { return [0, 1, 2].map((i) => Storage.load('slot' + i, null)); }
  saveSlot(i) {
    // (aboard a boat: where the car was left - a load puts the car down at the saved spot, and that one is water)
    const f = this.boatRide?.active ? this.player.state : this.focusState;
    this._persistPosition();
    const slot = {
      t: Date.now(), place: this.world.districtAt?.(f.x, f.z)?.name || '', cash: this.save.data.cash, level: this.progress?.info?.level || 1,
      car: this.save.data.currentCar, data: structuredClone(this.save.data),
      pos: { x: f.x, z: f.z, yaw: f.yaw || 0, onFoot: !!this.onFoot.active }, hour: this.env.hour, weather: this.env.targetWeather || this.env.weather,
    };
    const ok = Storage.save('slot' + i, slot);
    this.save.save();
    return ok;
  }
  async loadSlot(i) {
    const slot = Storage.load('slot' + i, null);
    if (!slot) return false;
    // (the roads where it was saved built before the car is put down there: placed first, on the bare hillside, it
    // dropped onto them from above as they came in)
    if (this.world.kerala) { this.ui.toast('Loading...', '', 2); await this.world.preload(new THREE.Vector3(slot.pos.x, 0, slot.pos.z)); }
    this.jobs?.stop(null); this.phone.tow = null; if (this.streetEvents) this.streetEvents.offer = null;   // (what was under way belongs to the game being left)
    this.races.abort(); this.story.abort(); this.rivals?.clear?.();   // (a mission, a race or a street rival of the old game ran on in the loaded one)
    this.save.restore(slot.data);
    if (typeof slot.hour === 'number' && this.env.mode !== 'real') this.env.hour = slot.hour;
    if (slot.weather) { this.env.setWeather(slot.weather); this.weatherT = 300; }
    this.police?.clearAll?.();
    this.spawnPlayer({ x: slot.pos.x, z: slot.pos.z, yaw: slot.pos.yaw });
    this.play();
    this.camCtl.snap(this.player);
    this.ui.toast(`Loaded: ${slot.place || 'saved game'}`, '', 3);
    return true;
  }

  // whose fault was a collision between the player (state s) and another vehicle at (ox, oz) moving at (ovx, ovz):
  // the player's when they were driving into it at least as fast as it was coming into them
  _atFault(s, ox, oz, ovx, ovz) {
    const dx = ox - s.x, dz = oz - s.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    const mine = (s.vx || 0) * ux + (s.vz || 0) * uz, theirs = -(ovx * ux + ovz * uz);
    return mine > 1 && mine >= theirs * 0.8;
  }

  // Nothing that is no number may stand: you, your car, the cars about, the camera. One such place, and the picture was black till the game was started
  // again. Back to where it last was in order; somebody else's car is taken off the road.
  _guard() {
    const F = Number.isFinite, ok = (s) => F(s.x) && F(s.y) && F(s.z) && F(s.yaw) && F(s.vx) && F(s.vz), of = this.onFoot, p = this.player; if (!p) return; let hit = null; const G0 = (this._good ||= {});
    const keep = (k, s) => { const g = (G0[k] ||= {}); g.x = s.x; g.y = s.y; g.z = s.z; g.yaw = s.yaw; };
    const X = p.physics; if (ok(p.state) && F(X.vUp + X.pitchA + X.rollA + X.axPrev + X.ayPrev + (X.delta || 0) + p.state.pitch + p.state.roll + p.state.yawRate + p.state.rpm + p.state.damage)) keep('car', p.state);
    else { hit = 'your vehicle'; const g = G0.car || this._laneSpot(this.startSpot.x, this.startSpot.z); X.mend(); const d = p.state.damage; X.place(g.x, g.z, g.yaw || 0); p.state.damage = d; const I = of?.inter?.st; if (I) for (const k of ['T', 't', 'pv', 'pl']) if (I[k] !== undefined && !F(I[k])) I[k] = k === 'pv' || k === 'pl' ? undefined : 0; }
    if (of?.active) { if (ok(of.state) && F(of.vy) && F(of.off)) keep('foot', of.state); else { hit = 'you'; const g = G0.foot || p.state; Object.assign(of.state, { x: g.x, y: g.y, z: g.z, yaw: g.yaw || 0, vx: 0, vz: 0, speed: 0 }); of.vy = of.off = 0; of.air = false; of.knockT = 0; if (!F(of.camYaw)) of.camYaw = g.yaw || 0; of._rx = undefined; of.footing.on = null; } } else if (of && ok(p.state)) keep('foot', p.state);
    // (the character sits in the car by what was added to where it sat a moment ago: once broken, it stayed so, unseen, until you got out)
    if (of && (hit || this._tick % 3 === 0)) { const g = of.body.group, h = of.human; if (!F(g.position.x + g.position.y + g.position.z + g.quaternion.x + g.quaternion.w)) { hit ||= 'your body'; g.position.set(0, 0, 0); g.quaternion.identity(); } if (h?.mend?.()) hit ||= 'your body'; const w = of.inter?.sway; if (w && !F(w.x + w.z + w.vx + w.vz)) w.x = w.z = w.vx = w.vz = 0; if (!of.active && !ok(of.state)) { const s = p.state; Object.assign(of.state, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, vx: 0, vz: 0, speed: 0 }); of.vy = of.off = 0; if (!F(of.camYaw)) of.camYaw = s.yaw; if (!F(of.camPos.x + of.camPos.y)) of.camPos.copy(this.camera.position); } }
    for (const c of this.traffic?.cars || []) if (!F(c.x) || !F(c.z) || !F(c.y) || !F(c.yaw)) { hit ||= `a ${c.type}`; c.x = c.z = c.y = c.yaw = c.v = 0; this.traffic.remove(c); break; }
    for (const v of [...(of?.parked || []), ...(this.police?.vehicles() || [])]) if (!ok(v.state)) { hit ||= 'a parked or a police car'; v.physics.mend(); const g = G0.car || p.state; v.physics.place(g.x + 60, g.z + 60, 0); }
    for (const q of this.peds?.peds || []) if (!F(q.x) || !F(q.z)) { hit ||= 'a person'; q.x = q.z = 0; q.down = q.flee = null; this.peds.remove(q); break; }
    const c = this.camera; if (!F(c.position.x) || !F(c.position.y) || !F(c.position.z) || !F(c.quaternion.x + c.quaternion.w) || !F(c.fov)) { hit ||= 'the camera'; const s = of?.active ? of.state : p.state; c.position.set(s.x - Math.sin(s.yaw) * 5, s.y + 2.2, s.z - Math.cos(s.yaw) * 5); c.quaternion.identity(); if (!F(c.fov)) { c.fov = 60; c.updateProjectionMatrix(); } c.lookAt(s.x, s.y + 1, s.z); of?.camPos?.copy(c.position); this.camCtl.mend?.(); this.camCtl.snap(p); }
    if (hit && !(this._guardT > this.state.time)) { this._guardT = this.state.time + 5; console.warn('[Game] put right: the place of', hit); }
  }
  _persistPosition() {
    const s = this.player?.state;
    if (s) this.save.data.lastPosition = { x: s.x, z: s.z, yaw: s.yaw };
  }

  // ------------------------------------------------------------------ main loop
  _frame() {
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.last = now;
    this._governor(dt); this.log?.begin(dt);
    this.frameMs = lerp(this.frameMs, dt * 1000, 0.1);
    this.frames++; this.fpsT += dt;
    // A step is a twentieth of a second at the most (longer, things jump through each other); under twenty frames a second
    // the world is moved on two or three times for each picture. It was moved on once, and on a slow laptop everything
    // went in slow motion: at twelve frames a second getting into a car took nine seconds. (Not if the moving-on itself is
    // what's slow: it would only get slower)
    const all = Math.min(dt, 0.15), n = this.state.mode !== 'drive' && this.state.mode !== 'cutscene' ? 1 : Math.min(3, Math.ceil(all / 0.05 - 0.01), 1 + Math.floor(0.4 * dt * 1000 / Math.max(1, this._simMs || 20)));
    dt = Math.min(all / Math.max(1, n), 0.05) * (this.state.mode === 'drive' ? this.cheats?.time || 1 : 1);
    if (this.fpsT >= 0.5) { this.fps = this.frames / this.fpsT; this.frames = 0; this.fpsT = 0; }
    // (an error in one part of the update skipped the rest of the frame, the drawing too: the picture froze for as
    // long as it kept happening. The frame is still drawn)
    this._drawn = false; const t0 = performance.now();
    if (n > 1) { this._noDraw = true; try { for (let k = 1; k < n; k++) { this._update(dt); this.input.endFrame(); } } catch (e) { console.error('[Game] update error', e); } this._noDraw = false; this._simMs = lerp(this._simMs ?? 20, (performance.now() - t0) / (n - 1), 0.1); }
    try { this._update(dt); } catch (e) { console.error('[Game] update error', e); if (!this._drawn && this.state.mode !== 'garage') try { this.rm.render(this.scene, this.camera, dt); } catch { /* drawing failed too */ } if (this.rm.backend === 'webgpu' && /GPU|WebGPU|createView/i.test(String(e?.message) + String(e?.stack))) this.rm.failWebGPU(e.message); this._errCount = (this._errCount || 0) + 1; if (this._errCount < 4) this.ui?.toast(`Error: ${e.message}`, 'err', 5); }
    this.input.endFrame(); this._workMs = performance.now() - now; this.log?.end();
  }

  // (out of the window of the car you've bumped, or that bumped you)
  _copSays(L, v) { this.voice.road(L, { sex: 'm', age: 50, seed: 7, name: this.minds?.lang === 'en' ? 'Police' : 'പോലീസ്' }, { id: v, at: () => ({ x: v.state.x, y: (v.state.y || 0) + 1.2, z: v.state.z }) }); }
  _update(dt) {
    this._frT = performance.now(); this._tick = (this._tick | 0) + 1;   // (a frame's number: what's worked out once a frame is kept by it)
    const mode = this.state.mode;
    if (this.world?.kerala) this.voice?.load();
    this.voice?.update(dt, mode !== 'drive' && mode !== 'cutscene' && mode !== 'busted');   // (nobody goes on talking behind the pause menu)
    const input = this.input;
    input.update(dt); if (input.pressed.size) this.log?.keys(input.pressed);
    // the mouse is captured only while driving or on foot (menus, map and pause get the pointer back)
    input.lockable = mode === 'drive' && !this.photo?.active && !this.cheats?.asking && !(this.talk?.open_ && !this.talk.open_.call);   // (nor while one types)
    if (!input.lockable && document.pointerLockElement) document.exitPointerLock?.();
    // touch screens: the on-screen controls for what's happening (driving, on foot, the map; none in menus)
    input.touch?.setContext(mode === 'drive' && !this.photo?.active ? (this.onFoot?.active ? 'foot' : 'car') : mode === 'map' ? 'map' : 'none');
    if (input.consume('dev')) this.showDev = !this.showDev;

    if (mode === 'garage') {
      this.ui.navigate(input);
      this.garage.update(dt);
      // (straight to the screen, no post chain: the film curve with its grade in it, at the studio's own exposure)
      { const R = this.rm.renderer, tm = R.toneMapping, ex = R.toneMappingExposure; if (this.rm.film) R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 0.95; this.rm.renderStudio(this.garage.scene, this.garage.camera); R.toneMapping = tm; R.toneMappingExposure = ex; }
      this.audio?.update(dt);
      return;
    }
    if (this.rm.studio) this.rm.endStudio();

    const driving = mode === 'drive';
    const simulate = driving || mode === 'menu' || mode === 'busted';
    if (driving || mode === 'cutscene') this.talk?.update(dt);
    if (driving) this.minds?.update(dt); if (driving) this.life?.update(dt);
    this.host?.update(dt, driving);
    if (this.humans) { this.humans.eye = this.camera.position; this.humans.now = (this.humans.now || 0) + dt; }   // (near enough to see them blink; and the clock their clothes swing by)
    // global actions
    const cine = driving && this.story?.cinema?.active ? this.story.cinema : null;
    if (this.police) { const ic = this.input.controls, q = this.player?.state; this.police.fighting = !!q && !this.onFoot?.active && Math.max(ic.throttle || 0, ic.brake || 0) > 0.4 && !(ic.handbrake > 0.5); }
    markers.night = this.env.state.night || 0; markers.off = !!cine || mode === 'cutscene' || !!this.story?.active?.script?.cinema?.active;
    if (cine) {
      if (input.consume('pause') || input.consume('back')) cine.skip();
      for (const a of ['map', 'enter', 'photo', 'replay', 'camera', 'reset', 'horn', 'weapon', 'attack', 'jump', 'event']) input.consume(a);
    } else if (driving) {
      const onFoot = this.onFoot.active;
      if (input.consume('pause')) this.pause();
      else if (input.consume('map')) this.openMap();
      else if (!onFoot && !this.races.active && input.consume('enter')) this.onFoot.exit();
      else if (input.consume('photo') && !this.races.active) this.photo.enter();
      else if (input.consume('replay')) this.replay.enter();
      else if (input.consume('phone') && this.phone.available && !this.photo?.active) this.phone.open();
      if (input.consume('camera') && !onFoot) {
        // like GTA's V: cycle close / chase / far / bumper / hood / first person, and remember the choice
        const name = this.camCtl.next();
        this.settings.gameplay.defaultCamera = this.camCtl.mode; this.settings.save();
        this.ui.toast(`View: ${name} · V to change`, '', 1.2);
      }
      if (input.consume('reset') && !onFoot) this.resetPlayer();
      if (!onFoot) { if (input.consume('lights')) this._lamps(); for (const [k, d] of [['sigLeft', 1], ['sigRight', -1]]) if (input.consume(k)) this._indicate(d); }
      if (input.consume('horn')) { const s = this.player.state; this.audio.playEvent('horn', { position: { x: s.x, y: 0.5, z: s.z } }); if (!onFoot) this.peds?.manners.horn(s.x, s.z, s.yaw); if (this.wild?.beasts) this.wild.beasts.horn = true; }
    } else if (mode === 'paused' || mode === 'map' || mode === 'brief' || mode === 'results' || mode === 'menu') {
      if (mode === 'map' && (input.consume('map') || input.consume('pause'))) this.closeMap();
      else if ((mode === 'paused' || mode === 'brief' || mode === 'results') && input.consume('pause')) { if (mode === 'paused' && this.ui.current !== 'pause' && this.ui.onBack) { this.audio?.playEvent('uiBack'); this.ui.onBack(); } else this.resume(); }   // (one step back; from the first page, back to the game)
      else if (mode === 'menu' && this.ui.current !== 'menu' && this.ui.onBack && input.consume('pause')) { this.audio?.playEvent('uiBack'); this.ui.onBack(); }
      else if (mode === 'paused' && input.consume('photo')) this.photo.enter();
      else this.ui.navigate(input);
    }

    const player = this.player;
    const c = player.controls;
    if (this.onFoot.active) { c.throttle = 0; c.brake = 0; c.steer = 0; c.handbrake = 1; c.nitro = false; }
    else if (driving && !(this.races.active?.state === 'finished')) {
      const ic = input.controls;
      c.throttle = ic.throttle; c.brake = ic.brake; c.steer = ic.steer; c.handbrake = ic.handbrake; c.nitro = ic.nitro;
    } else { c.throttle = 0; c.brake = mode === 'menu' ? 0 : 0.3; c.steer = 0; c.handbrake = mode === 'menu' ? 1 : 0; c.nitro = false; }

    if (cine) { c.throttle = 0; c.brake = 0; c.steer = 0; c.handbrake = 1; c.nitro = false; }
    if (driving && !this.onFoot.active) this._softLimit(dt, c);
    if (simulate) {
      this.state.time += dt;
      // races may override controls during countdown
      this.races.update(dt);
      this.workshops?.update(dt); this.learn?.update(this.state.mode === 'drive' ? dt : 0); this.klGarages?.update(this.camera.position, !!this.story?.active?.script);
      this.boats?.update(dt, this.camera.position, this.wakes); this.jetties?.update(dt, this.focusState);
      this.klPolice?.update(dt, this.player.state); this.klPolice?.sync(dt, this.camera.position);
      this.story.update(dt, input, driving);
      this.log?.lap('story, boats, police posts');
      if (!this.world.kerala) this.empire.update(dt, input, driving); // Port Halvern's properties (Kerala has its own businesses)
      // street rivals (Kerala too; not while a phone job is on, or its passenger sits through a race)
      this.rivals.update(dt, driving && !this.story.active && !this.jobs?.working, !!(this.story.active || this.jobs?.working));
      this._preVel = { vx: player.state.vx, vz: player.state.vz }; // before this frame's impacts (a thrown rider keeps it)
      const events = player.update(dt);
      this.log?.lap('your car');
      this._playerEvents(events, dt);
      // police + traffic
      this.police.update(dt, this.traffic);
      this.control?.update(dt);
      this.incidents.update(dt); this.aside.update(dt); this.falls.update(dt); if (this.world.trees) this.world.trees.blow = 1 + (this.env.rain || 0) * 1.3 + (this.env.storm || 0) * 1.6;   // (the wind in the trees)
      this.log?.lap('police, accidents');
      // debug: SHOW VEHICLE INTERACTION SOCKETS (F7)
      // debug: environment stats (F8), environment detail layers on/off for A/B perf (F9), cycle weather (F4)
      if (input.consume('envStats')) { this.showEnvStats = !this.showEnvStats; if (this.showEnvStats) this.showDev = true; }
      if (input.consume('envDetail')) { this.world.detailOff = !this.world.detailOff; this.world._mkT = 0; this.ui.toast(this.world.detailOff ? 'Environment detail: off' : 'Environment detail: on', '', 1.5); }
      if (input.consume('envWeather')) {
        const W = ['clear', 'cloudy', 'drizzle', 'rain', 'heavy', 'storm', 'fog'], next = W[(W.indexOf(this.env.targetWeather || this.env.weather) + 1) % W.length];
        this.env.setWeather(next); this.weatherT = 600; this.ui.toast(`Weather: ${next}`, '', 1.5);
      }
      if (input.consume('sockets')) { const on = !this.onFoot.inter.debug; this.onFoot.inter.setDebug(on); this.ui.toast(on ? 'Vehicle interaction sockets: on' : 'Vehicle interaction sockets: off', '', 1.5); }
      const pin = this.story?.cinema?.active ? (this._noInput ||= { controls: { throttle: 0, brake: 0, steer: 0, lookX: 0, lookY: 0, nitro: false, aim: false, use: false }, consume: () => false, wasPressed: () => false }) : input;
      if (this.onFoot.active && driving) { this.onFoot.update(dt, pin); this.boatRide?.update(dt, pin); }
      else if (this.onFoot.inter.st) this.onFoot.inter.update(dt, pin); // at the wheel (or finishing getting in)
      if (this.wakes) { this.wakes.setMost(this.preset.particles < 0.4 ? 1 : this.preset.particles < 0.7 ? 3 : 4); this.wakes.update(dt, this.camera.position); }
      this.onFoot.updateParked(dt, this.camera.position, this.env.state);
      this.log?.lap('you on foot');
      if (!this.onFoot.onBus || this.interiors.pending) this.interiors.update(dt, this.env.state);
      this.log?.lap('rooms');
      this.env.indoors = !!this.interiors.active;
      for (const v of this.onFoot.parked) if (Math.abs(v.state.x - player.state.x) < 8 && Math.abs(v.state.z - player.state.z) < 8) { const h = VehiclePhysics.resolvePair(player.physics, v.physics); this.bumped(v, h); }
      this._drown(dt);
      const dynamic = [player, ...this.onFoot.parked, ...this.police.vehicles(), ...this.races.vehicles(), ...this.rivals.vehicles(), ...this.story.vehicles(), ...this.net.trafficObstacles(), ...this.incidents.vehicles()];
      const fwd = { x: Math.sin(player.state.yaw), z: Math.cos(player.state.yaw) };
      // (a yard's shut gate swings open for the car one drives up to it, forward or back)
      if (!this.onFoot.active && this.world.kerala && player.state.speed < 9) { const s = player.state, k = s.vx * fwd.x + s.vz * fwd.z < -0.2 ? -1 : 1, l = (player.p.length || 4.2) / 2 + 1.1; if (this.world.pushGate?.(s.x + fwd.x * l * k, s.z + fwd.z * l * k, dt, [fwd.x, fwd.z])) this.audio?.playEvent('doorOpen', { intensity: 0.8, position: { x: s.x + fwd.x * l * k, y: s.y + 1, z: s.z + fwd.z * l * k } }); }
      this.traffic.camera = this.camera; this.traffic.afoot = this.onFoot.active; this.traffic.parkedCars = this.onFoot.parked;   // (cars with nobody in them)
      const fs = this.focusState;
      if (this.world.kerala) { this.traffic.buses = this.peds.buses = this.buses; this.buses.update(dt, fs); this.traffic.trains = this.peds.trains = this.world.trains = this.trains; this.trains.update(dt, fs, this.camera); this.world.ferries = this.ferries; this.ferries.update(dt, fs, this.camera, this.wakes); this.flights.update(dt, fs, this.camera); }
      this.traffic.update(dt, fs, this.onFoot.active ? { x: Math.sin(fs.yaw), z: Math.cos(fs.yaw) } : fwd, dynamic, player);
      this.log?.lap('traffic');
      // (all those with a body of their own that aren't you: police, fire engine, ambulance, racers, the story's cars. None goes through another)
      this._apart(dynamic, player);
      // player vs police
      for (const u of this.police.units) {
        const v = u.vehicle;
        if (Math.abs(v.state.x - player.state.x) > 8 || Math.abs(v.state.z - player.state.z) > 8) continue;
        const hit = VehiclePhysics.resolvePair(player.physics, v.physics);
        if (hit && hit.impact > 3) {
          this.fx.impact(hit.x, 0.7, hit.z, hit.nx, hit.nz, clamp(hit.impact / 20, 0, 1));
          this.audio.playEvent('collision', { intensity: clamp(hit.impact / 20, 0, 1), type: 'heavy', position: { x: hit.x, y: 0.5, z: hit.z } });
          this.camCtl.addShake(clamp(hit.impact / 25, 0, 0.7));
          this._dentPlayer(hit.x, hit.z, clamp(hit.impact / 25, 0, 1), { nx: hit.nx, nz: hit.nz, speed: hit.impact * 0.6, half: 0.8 }); dentVehicle(v, hit);
          // a light bump (in a queue, parking) gets a warning; a second within 20 s, or a real hit, a pursuit
          // (the police car drove into the player: its fault, an apology, nothing more)
          const vs2 = v.physics?.s || v.state;
          if (this.police.state === 'idle' && !this._atFault(player.state, vs2.x, vs2.z, vs2.vx || 0, vs2.vz || 0)) {
            if (this.state.time - (this._copBumpT ?? -99) > 6) { this._copBumpT = this.state.time; if (this.world.kerala) this._copSays(ROAD.sorry, v); else this.ui.toast('Police: "Sorry, sorry. Go on."', '', 2.5); }
          } else if (this.police.state === 'idle') {
            const since = this.state.time - (this._copBumpT ?? -99), light = hit.impact < 6.5;
            if (light && since < 1.5) { /* the same nudge, still touching */ } else if (light && since > 20) { this._copBumpT = this.state.time; if (this.world.kerala) this._copSays(ROAD.watch, v); else this.ui.toast('Police: "Watch where you\'re going!"', 'err', 2.5); bus.emit('traffic:honk', { x: v.state.x, z: v.state.z }); }
            else this.police.startPursuit(1, 'ramming a police car');
          } else this.police.reportInfraction('ramPolice');
          if (hit.impact > 6.5) this._bikeCrash();
        }
      }
      if (this.bikeCrash) this._updateBikeCrash(dt);
      this._violations(dt);
      // nitro refill: drifting, air time, slowly over time
      const s = player.state;
      const sp = Math.hypot(s.vx, s.vz);
      if (!s.nitroActive) s.nitro = Math.min(1, s.nitro + dt * (0.012 + (s.drifting && sp > 12 ? 0.11 : 0) + (!s.onGround ? 0.08 : 0)));
      this.state.distance += sp * dt;
      this.save.data.distanceDriven += sp * dt;
      if (driving && !this.onFoot.active) this.progress.update(dt, player);
      if (mode === 'busted') this._bustedUpdate(dt);
      // world interaction prompts (events, garages)
      if (driving && !this.onFoot.active) this._interactions();
      if (driving && this.world.kerala && this.world.index) (this.masks ||= new Collectibles(this)).update(dt);
      if (driving && this.world.kerala && this.world.index) (this.jobs ||= new KeralaJobs(this)).update(dt);
      if (driving && this.world.kerala && this.world.index) (this.biz ||= new KeralaBusiness(this)).update(dt, input, driving);
      if (driving && this.world.kerala && this.world.index) (this.streetEvents ||= new KeralaEvents(this)).update(dt, input);
      // tracking a friend: the GPS follows them (route refreshed every 3 s), and keeps going after you meet up
      if (this.gps?.friend) {
        const r = this.net.remotes?.get(this.gps.friend), fs = this.focusState;
        if (!r) { this.ui.toast('Your friend left the session'); this.gps = null; }
        else if ((this.gps.t = (this.gps.t || 0) + dt) > 3) { const id = this.gps.friend, name = this.gps.name; this.setGPS(r.x, r.z); this.gps.friend = id; this.gps.name = name; }
        else { this.gps.x = r.x; this.gps.z = r.z; if (this.gps.route?.length) this.gps.route[this.gps.route.length - 1] = [r.x, r.z]; }
        if (this.gps && Math.hypot(r.x - fs.x, r.z - fs.z) < 15 && !this.gps.met) { this.gps.met = true; this.ui.toast(`You've caught up with ${this.gps.name}`); }
        if (this.gps && Math.hypot(r.x - fs.x, r.z - fs.z) > 40) this.gps.met = false;
      } else if (this.gps && this.world.kerala) {
        const fs = this.focusState;
        if (Math.hypot(this.gps.x - fs.x, this.gps.z - fs.z) < 25) { this.gps = null; if (!this.jobs?.active && !this.story.active) this.ui.toast('Destination reached'); }   // (a mission says itself when one's there: 'Destination reached' stood there for minutes, and it still wanted something)
        else if ((this.gps.t += dt) > 1) { this.gps.t = 0; if (!this._along(fs) && (this.gps.lost = (this.gps.lost || 0) + 1) > 2) this.setGPS(this.gps.x, this.gps.z); }
      }
      if (driving) { if (!this.world.kerala) this.empire.late(); this.story.late(); this.biz?.late(); this.streetEvents?.late(); if (this.world.kerala) { this.flights.you(this.input); this.ferries.html = null; if (!this.flights.riding) { this.trains.you(this.input); if (!this.trains.riding) { this.ferries.you(this.input); if (!this.ferries.riding) this.buses.you(this.input); else this.buses.html = null; } } else this.trains.html = this.buses.html = null; } this.hours.update(dt); this.will.update(dt); this.rto.update(dt, this.input); this.loot.update(dt, this.input); if (!this.loot.html) this.counter.update(this.input); else this.counter.html = null; if (!this.loot.html && !this.counter.html) this.hours.late(dt); this.counter.late(); this.loot.late(); this.sit.update(dt, this.input); this.sit.late(); this.rto.late(); this.thoughts.update(dt); { const h = this.world.kerala && (this.flights.html || this.trains.html || this.ferries.html || this.buses.html); if (h) this.hud.setPrompt(h); } this.incidents.late(); }
      { const on = !!this.player.renderer.signalOn; if (on !== this._sigOn) { this._sigOn = on; if (driving && !this.onFoot?.active) this.audio.playEvent('uiHover', { intensity: 0.5 }); } }
      this._people(dt, driving, input);
      if (driving) this.replay.record(dt);
      this.net.update(dt);
      this.log?.lap('jobs, sounds of the street');
    }

    // environment & world streaming (always, so menus have a living background)
    if (this.settings.graphics.weather === 'auto') {
      this.weatherT -= dt;
      if (this.weatherT <= 0) {
        if (this.world.kerala) {
          // Kerala monsoon: showers build from cloud to drizzle to downpour and pass, the sun comes out on wet roads;
          // misty mornings
          const MONSOON = {
            clear: [['cloudy', 0.6], ['clear', 0.3], ['fog', 0.1]], fog: [['clear', 0.6], ['cloudy', 0.4]],
            cloudy: [['drizzle', 0.4], ['rain', 0.25], ['clear', 0.35]], drizzle: [['rain', 0.5], ['cloudy', 0.3], ['clear', 0.2]],
            rain: [['heavy', 0.35], ['drizzle', 0.3], ['cloudy', 0.35]], heavy: [['storm', 0.25], ['rain', 0.45], ['cloudy', 0.3]],
            storm: [['heavy', 0.6], ['rain', 0.4]],
          };
          const cur = this.env.targetWeather in MONSOON ? this.env.targetWeather : 'clear';
          let r = Math.random(), next = 'clear';
          for (const [w, k] of MONSOON[cur]) { r -= k; if (r <= 0) { next = w; break; } }
          const h = this.env.hour;
          if (next === 'fog' && !(h > 4.5 && h < 9)) next = 'clear';
          this.env.setWeather(next);
          this.weatherT = (next === 'storm' ? 60 : 90) + Math.random() * 150;
        } else { this.weatherT = 180 + Math.random() * 240; const r = Math.random(); this.env.setWeather(r < 0.55 ? 'clear' : r < 0.8 ? 'cloudy' : 'rain'); }
      }
    }
    this._guard();
    const fsv = this.onFoot.active ? (this._fsv ||= new THREE.Vector3()).set(this.onFoot.state.x, this.onFoot.state.y, this.onFoot.state.z) : player.renderer.group.position;
    this.env.viewVel = this.focusState; // rain streaks follow your speed
    if (this.preset.shadows !== 'off' && (this.preset.shadows === 'still' || this.env.kept)) { const e = this.camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; this.env.ahead = [-e[8] / l, -e[10] / l]; const n = (this.world.villas?.stats.made || 0) + (this.world.tiles?.size || 0) * 1e5; if (n !== this._stillN) { this._stillN = n; this.env.stale = true; } }
    this.env.update(simulate ? dt : 0, fsv, false, this.camera.position);
    if (this.env.redraw) { this.env.redraw = false; if (this.preset.shadows === 'still') this.rm.stillShadows(this.scene); else if (this.rm.kept) this.rm.kept.due = true; }
    this.world.wet = this.env.state.wetness || 0; this.world.rainNow = this.env.state.rain || 0; this.world.night = this.env.state.night || 0; this.world.hour = this.env.hour; this.traffic.rain = this.env.state.rain || 0; this.peds.rain = this.env.state.rain || 0;
    // the day's rhythm: busy at the morning and evening rush, quiet in the small hours (traffic and people)
    const hr = this.env.hour ?? 12;
    // (half of it while the story has somebody to follow, to keep with or to race: held up in it, a tail took twice as long)
    this.traffic.hour = hr; this.traffic.density = byHour(TRAFFIC_BY_HOUR, hr) * (this.story?.follows ? 0.5 : 1); this.traffic.noPark = !!this.story?.follows;
    if (driving) this.cheats?.update(dt);
    this.peds.timeK = byHour(PEOPLE_BY_HOUR, hr);
    if (mode === 'photo') this.photo.applyExposure();
    // (the world streams round the player, and makes the trees there solid: it kept the start's position, so the
    // menu's first frame, its camera still at the origin, unloaded the start's tiles, and trees were solid only there)
    if (this.world.focus && this.player) { const f = this.focusState; this.world.focus.x = f.x; this.world.focus.z = f.z; }
    this.log?.lap('sky, weather');
    this.world.update(dt, this.camera, this.env.state); this.wild?.update(dt);
    this.log?.lap('the world built');
    if (this.mapRenderer.update) { const f = this.focusState; this.mapRenderer.update(f.x, f.z); }
    // camera
    const nitroFx = player.state.nitroActive ? 1 : 0;
    this.fx2.nitro = damp(this.fx2.nitro, nitroFx, 5, dt);
    const speed = Math.hypot(player.state.vx, player.state.vz);
    this.fx2.speed = damp(this.fx2.speed, Math.pow(clamp((speed - 28) / 50, 0, 1), 1.5) * 0.55 + this.fx2.nitro * 0.35, 4, dt);
    this.fx2.damageFlash = damp(this.fx2.damageFlash, 0, 3, dt);
    this.fx2.busted = damp(this.fx2.busted, mode === 'busted' ? 1 : 0, 2, dt);
    // lens rain: builds up while it rains (not under cover), airflow sweeps it at speed
    const covered = this.interiors.active || this.world.layout.inTunnel?.(this.camera.position.x, this.camera.position.z);
    this.fx2.lensRain = damp(this.fx2.lensRain || 0, this.env.state.rain > 0.2 && !covered ? Math.min(1, this.env.state.rain) : 0, 0.6, dt);
    this.fx2.lensWind = clamp((speed - 15) / 45, 0, 1);
    this.fx2.daylight = 1 - (this.env.state.night ?? 1);   // (what blooms by day: see PostFX)
    // the car's body is posed before the camera: attached views (first person, hood, bumper) read its
    // matrix, and last frame's pose left the eye ~v*dt behind the seat at speed
    const syncedEarly = !!simulate;
    if (syncedEarly) player.sync(dt, this.camera.position, this.env.state);
    if (driving && this.story?.cinema?.active) { this.story.cinema.camera(dt, this.camera); this.camBlend = null; }
    else if (simulate || mode === 'paused' || mode === 'map' || mode === 'brief' || mode === 'results') {
      if (simulate && this.onFoot.active) this.onFoot.updateCamera(dt, input, this.camera);
      else if (simulate) this.camCtl.update(dt, player, driving ? input.controls : { lookX: 0, lookY: 0 }, this.fx2);
      // after getting in: ease from where the walking camera was to the driving camera (no cut)
      if (simulate && this.camBlend) {
        const B = this.camBlend; B.t += dt;
        const k = Math.min(1, B.t / B.dur), e = k * k * (3 - 2 * k);
        this.camera.position.lerpVectors(B.pos, this.camera.position, e);
        this.camera.quaternion.slerpQuaternions(B.quat, this.camera.quaternion.clone(), e);
        if (k >= 1) this.camBlend = null;
      }
    }
    if (mode === 'photo') this.photo.update(dt, input);
    if (mode === 'replay') this.replay.update(dt, input);
    if (mode === 'cutscene') this.story.updateCutscene(dt, input);
    // (whatever camera it is - a scene's, a replay's beside the road, photo mode's - never in the ground)
    if ((mode === 'drive' || mode === 'photo' || mode === 'replay' || mode === 'cutscene') && !this.interiors?.active && !this.env.indoors && this.world.layout?.groundHeight) { const c = this.camera.position, g = this.world.layout.groundHeight(c.x, c.z, c.y + 0.5) + 0.3; if (c.y < g && g - c.y < 12) c.y = g; }
    this.phone.update(dt);
    this.log?.lap('camera, map, phone');
    // sync visuals
    const camPos = this.camera.position;
    if (!syncedEarly) player.sync(dt, camPos, this.env.state);
    for (const u of this.police.units) u.vehicle.sync(dt, camPos, this.env.state);
    this.fx.vehicle(player, dt, this.env.state);
    for (const v of this.races.vehicles()) this.fx.vehicle(v, dt, this.env.state);
    for (const v of this.rivals.vehicles()) this.fx.vehicle(v, dt, this.env.state);
    for (const u of this.police.units) if (u.vehicle.state.drifting) this.fx.vehicle(u.vehicle, dt, this.env.state);
    if (simulate) this.fx.rainSplashes(dt, camPos, this.env.state.rain);
    if (simulate) this.fx.ambient(dt, camPos, this.env.state);
    this.fx.setLight(this.env.state.night); this.fx.setAir(this.env); if (simulate) this.fx.traffic(this.traffic.renderList || [], camPos, dt, this.env.state);
    this.fx.update(simulate ? dt : 0, this.camera);
    this.debris.update(simulate ? dt : 0);
    this.log?.lap('dust, rain');
    VIEW.set(this.camera, !!this.mirrors?.on || mode === 'photo' || !!this._wide); BEHIND.at(this.camera, dt, this.world.collision, VIEW.on);
    if (this.trafficRenderer) {
      const moving = this.replay.active ? this.replay.trafficList : this.traffic.renderList;
      this.trafficRenderer.wet = this.env.state.wetness || 0;
      this.trafficRenderer.update(moving.concat(this._parkedNear(dt)), this.camera, this.env.state.night, this.world.lights);
      // the drivers in the cars just drawn (none in a replay's: its cars are new objects every frame)
      this.trafficDrivers.update(dt, this.replay.active ? [] : moving, this.replay.active ? [] : this.incidents?.cabs() || []);
      this.log?.lap('traffic drawn up');
    }
    this._wetReflections([player, ...this.police.vehicles(), ...this.races.vehicles(), ...this.rivals.vehicles()]);
    // who pedestrians fight: the player on foot
    const fs = this.onFoot.state;
    this.peds.foe = { x: fs.x, z: fs.z, alive: this.onFoot.active && !this.onFoot.dead };
    this.peds.onHitFoe ||= (dmg, x, z, kind) => this.onFoot.damage(dmg, x, z, kind);
    // traffic and people see each other: walkers wait for a gap, drivers stop for people crossing
    this.peds.traffic = this.traffic.cars;
    this.traffic.crossing = this.peds.peds.filter((q) => q.crossing && !q.down); this._roadFolk(simulate ? dt : 0);
    this.peds.update(simulate ? dt : 0, this.camera, [player, ...this.police.vehicles(), ...this.incidents.vehicles()], this.preset.pedestrians > 0);
    this.log?.lap('people');
    // audio
    this._audio(dt, mode);
    // render
    { const E = Human.eye, p = this.camera.position; E.x = p.x; E.y = p.y; E.z = p.z; E.zoom = Math.max(1, 0.58 / Math.tan(this.camera.fov * Math.PI / 360)); E.near = mode === 'drive' && !this.story?.cs && !this.story?.active?.script?.cinema?.active && !this.talk?.open_; E.me = this.onFoot?.human; }
    SKIN_ORIGIN.copy(this.camera.position); // skinned characters are skinned about the camera (float precision)
    this.world.lights.flushReflections(this.camera);
    this.rm.fx = this.fx2;
    // first person at the wheel: the rear-view and door mirrors show what is behind
    const fpv = mode === 'drive' && !this.onFoot.active && CAMERA_MODES[this.camCtl.mode]?.marker === 'eye_cockpit' && !this.input.controls.lookBack && !this.camCtl.cinematic;
    this.mirrors.hideAlso = [this.onFoot.body?.group, this.player.renderer?._arms?.g].filter(Boolean);
    this.mirrors.sky = this.env._colors;
    this.mirrors.update(this.scene, this.player, fpv && this.settings.graphics.mirrors !== false);
    // a camera that has left the car (photo mode, a replay, the pause screen) sees the driver at the wheel, not the
    // first-person arms (the driving camera, which switches them, isn't running then)
    const pr = this.player?.renderer;
    if (pr?._room) { const near = this.camera.position.distanceToSquared(pr.group.position) < 196, R = this.audio?.radioInfo, h = Math.floor(this.env.hour), m = Math.floor(this.env.hour % 1 * 60); pr._room.group.visible = near; if (near) pr._room.update(this.player.state, { dt, night: this.env.state.night || 0, radio: this.audio?.radioOn === false ? '' : R?.station?.name || '', clock: `${h}:${String(m).padStart(2, '0')}`, signal: pr.signal || 0, high: pr.lampMode === 'high', brake: (this.player.controls.handbrake || 0) > 0.5, on: this.player.engineOn !== false }); }
    // (measured from the driver's eye: a bus's or a lorry's is 3-4 m from the vehicle's middle, and its hands went)
    const eyeW = pr?.cockpitOn && pr.cockpitEye?.() ? pr.body.localToWorld(_eyeW.copy(pr.cockpitEye())) : pr?.group.position;
    if (pr?.cockpitOn && this.camera.position.distanceTo(eyeW) > 1.5) {
      pr.setCockpitArms(false);
      if (this.onFoot?.inter?.seated === this.player && !this.player.p.bike) this.onFoot.body.group.visible = true;
    }
    // (one's own head is out of the way in every picture taken from one's own eyes, not from the next one on: letting go of the look back, one saw the inside of it, eyeballs and hair)
    { const me = this.onFoot?.human, seat = this.onFoot?.inter?.seated === this.player && !this.player.p.bike && !this.onFoot.inter.st?.P?.passenger; if (me?.firstPerson && me.B?.Head && this.onFoot.body?.group.visible) { const E = me.B.Head.matrixWorld.elements, p = this.camera.position, d = Math.hypot(E[12] - p.x, E[13] + 0.06 - p.y, E[14] - p.z), on = seat ? !!pr?.cockpitOn || d < 0.3 : !this.onFoot.active ? !!me._fp && d < 0.6 : d < 0.2; if (on !== !!me._fp) { me.firstPerson(on); (me.B.Neck || me.B.Head).updateWorldMatrix(true, true); } } }
    // what the cars reflect is drawn from the car you're in (it isn't in the picture, nor its driver), or from where you stand
    { const f = this.focusState, H = (this._probeHide ||= []); H.length = 0; H.push(pr?.group, this.onFoot?.body?.group, this.world.grassField?.mesh, this.env.rainGroup);
      if (this.onFoot?.active) H[0] = null;
      this.rm.probe.around ||= (on) => this.world.trees?.forProbe?.(on);
      this.rm.probe.off = !!this.env.indoors; if (this.waterMirror) { const Mi = this.waterMirror; Mi.off = !!this.env.indoors; Mi.around ||= (on) => this.world.trees?.forProbe?.(on); this.rm.mirror ||= (d) => { if (this.world.kerala && this.state.mode === 'drive' && this.rm.shadowsReady()) Mi.tick(this.world, this.boats, this.camera, this.world.M?.klWater?.userData?.u, d || 0.016); }; } this.rm.probe.place(f.x, f.y ?? 0, f.z, H); }
    if (this._noDraw) { this._hudDt = (this._hudDt || 0) + dt; return; }
    { const t = performance.now(); if (this._frT) this._simMs = lerp(this._simMs ?? 20, Math.min(200, t - this._frT), 0.05); }
    if (this.world.kerala) { this.world.trees?.sort?.(VIEW); this.world.nearProps?.sort?.(VIEW); }
    this.interiors.view(this.camera, dt);
    this.fx2.view = (this.airView ||= new AirView()).update(this, simulate ? dt : 0, mode === 'drive' || !this.onFoot.active); { const low = this.preset.post === 'off' && this.preset.textureSize > 256 && !this.rm.look; if (low || this.cones) (this.cones ||= new BeamCones(this.scene)).update(this.fx2.view.air, low); }
    this.fx2.driving = mode === 'drive' && !this.onFoot.active; this.fx2.still = !simulate; this.fx2.went = (this.fx2.went || 0) + 1;
    if (this._kinds?.left && this.state.mode === 'drive') this._firstSight();
    this.log?.lap('mirrors, light');
    this.newcomers?.update(dt); this.rm.render(this.scene, this.camera, dt); this._drawn = true; this.log?.lap('drawing'); this.log?.drawn(this.rm.renderer.domElement);
    if (mode === 'photo') this.photo.afterRender();
    // UI
    if (mode !== 'menu' && mode !== 'photo' && mode !== 'replay' && mode !== 'cutscene') this.hud.update(dt + (this._hudDt || 0), this);
    this.log?.lap('words on the screen');
    this.save.update(dt + (this._hudDt || 0)); this._hudDt = 0;
    this._dev();
  }

  // head/tail lamps and police bars of the simulated cars reflected in wet asphalt
  _wetReflections(vehicles) {
    const L = this.world.lights;
    if (!L.streaks?.visible) return;
    const cam = this.camera.position, lightsOn = this.env.state.night > 0.35;
    for (const v of vehicles) {
      const s = v.state, p = v.p, r = v.renderer;
      if (!r || Math.hypot(s.x - cam.x, s.z - cam.z) > 140) continue;
      const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
      const facing = (cam.x - s.x) * sn + (cam.z - s.z) * cs;
      const hl = p.length / 2 - 0.1, lat = p.width * 0.34;
      const at = (f, l) => [s.x + sn * f + cs * l, s.z + cs * f - sn * l];
      for (const side of [1, -1]) {
        if (facing > 0 && lightsOn && !r.lightsBroken?.[side > 0 ? 0 : 1]) { const [x, z] = at(hl, side * lat); L.addReflection(x, 0.7, z, 0.8, 0.74, 0.6, 0.55); }
        if (facing < 0 && (lightsOn || r.brake > 0.1)) { const [x, z] = at(-hl, side * lat); L.addReflection(x, 0.8, z, 0.7 * (0.45 + r.brake), 0.04, 0.025, 0.45); }
      }
      const pol = r.police;
      if (pol && (pol.redOn || pol.blueOn)) {
        const [x, z] = at(-0.2, pol.redOn ? 0.35 : -0.35);
        if (pol.redOn) L.addReflection(x, 1.6, z, 1.6, 0.1, 0.12, 1.1);
        else L.addReflection(x, 1.6, z, 0.25, 0.4, 1.8, 1.1);
      }
    }
  }

  _playerEvents(events, dt) {
    const s = this.player.state;
    for (const e of events) {
      if (e.type === 'gearUp' || e.type === 'gearDown') this.audio.playEvent(e.type);
      else if (e.type === 'landing') {
        this.audio.playEvent('landing', { intensity: e.intensity });
        this.fx.landing(s.x, s.y, s.z, e.intensity);
        this.camCtl.addShake(e.intensity * 0.6);
        this.input.rumble(e.intensity, e.intensity * 0.5, 180);
        if (e.intensity > 0.95) this._bikeCrash(); // cased a big jump
      } else if (e.type === 'collision') {
        this.onFoot.inter.collision(e.intensity, e.nx || 0, e.nz || 0); // the driver is thrown about
        const type = e.intensity > 0.45 ? 'heavy' : (KIND_SOUND[e.kind] || 'light');
        // light contacts while moving = grinding along the object: a continuous scrape, not a stream of thumps
        const sp = Math.hypot(s.vx, s.vz);
        const grinding = e.intensity < 0.18 && sp > 4 && e.kind !== 'pole' && e.kind !== 'tree';
        const already = this.scrapeT > 0;
        if (grinding) { this.scrapeT = 0.22; this.scrapeSpeed = sp; }
        if (!(grinding && already)) this.audio.playEvent('collision', { intensity: e.intensity, type, position: { x: e.x, y: 0.5, z: e.z } });
        this.fx.impact(e.x, 0.6, e.z, e.nx, e.nz, e.intensity, s.vx, s.vz);
        this.camCtl.addShake(e.intensity * 0.8);
        this.input.rumble(e.intensity, e.intensity, 150);
        if (e.speed > 4.2) this._dentPlayer(e.x, e.z, e.intensity, { nx: e.nx, nz: e.nz, speed: e.speed, half: e.kind === 'pole' || e.kind === 'tree' ? 0.18 : 9, low: e.low });
        if (e.intensity > 0.3) this.progress.chain.crash();
        if (e.speed > 9.5) this._bikeCrash(); // ~34 km/h into something solid
      } else if (e.type === 'kerb') {
        // a wheel into a kerb's edge: a knock through the car, sparks off the rim, a bang when the tyre goes
        if (e.speed < 1.2) continue; const k = e.intensity;
        this.audio.playEvent(e.did === 'flat' ? 'collision' : 'landing', { intensity: clamp(0.15 + k, 0, 1), type: e.did ? 'heavy' : 'light', position: { x: e.x, y: 0.3, z: e.z } });
        this.camCtl.addShake(k * 0.7); this.input.rumble(k, k * 0.6, 120); if (e.speed > 4.5) this.fx.impact(e.x, 0.12, e.z, e.nx, e.nz, k * 0.6, s.vx, s.vz);
        if (e.did === 'flat') this.ui.toast('TYRE BURST', 'err', 2.2);
        if (e.speed > 12) this._bikeCrash();
      } else if (e.type === 'scrape') {
        if (!(this.scrapeT > 0)) this.audio.playEvent('collision', { intensity: 0.12, type: 'light', position: { x: e.x, y: 0.2, z: e.z } });
        this.scrapeT = 0.22; this.scrapeSpeed = e.speed; this.fx.impact(e.x, 0.05, e.z, 0, 0, 0.12, s.vx, s.vz);
      }
    }
    void dt;
  }

  // ------------------------------------------------------------------ motorcycle crashes
  // A hard hit on a bike: the bike goes down and slides, the rider is thrown off with the bike's momentum and
  // tumbles to a stop; then you are on foot beside it (get back on to pick it up), like GTA.
  _bikeCrash() {
    const v = this.player;
    if (!v?.p?.bike || v.physics.down || this.onFoot.active || this.bikeCrash) return;
    const s = v.state, pv = this._preVel || s;
    v.physics.crashBike(Math.sign(s.roll) || (Math.random() < 0.5 ? -1 : 1));
    const sp = Math.hypot(pv.vx, pv.vz);
    v.renderer?.throwRider(pv.vx * 0.85, 1.6 + Math.min(4, sp * 0.12), pv.vz * 0.85);
    if (v.renderer) v.renderer.onRiderLand = (p, speed) => this.audio.playEvent('collision', { intensity: clamp(speed / 20, 0.15, 0.6), type: 'light', position: { x: p.x, y: 0.3, z: p.z } });
    this.bikeCrash = { t: 0 };
    this.camCtl.addShake(0.6);
    this.input.rumble(1, 0.8, 300);
    this.ui.toast('WIPEOUT', 'err', 1.8);
    this.progress.chain.crash();
  }

  _updateBikeCrash(dt) {
    const C = this.bikeCrash, v = this.player, R = v.renderer;
    C.t += dt;
    const L = this.world.layout, col = this.world.collision;
    const solid = (x, z, y) => col.query(x - 0.6, z - 0.6, x + 0.6, z + 0.6, []).some((c) => {
      if (c.kind === 'none' || c.broken || c.h < y) return false;
      const dx = x - c.cx, dz = z - c.cz, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      return Math.abs(lx) < c.hx + 0.25 && Math.abs(lz) < c.hz + 0.25;
    });
    const rest = R ? R.updateThrown(dt, (x, z) => L.groundHeight(x, z), solid) : true;
    if ((rest && C.t > 1.6) || C.t > 6) {
      const at = R?.thrownAt() || { x: v.state.x, z: v.state.z, yaw: v.state.yaw };
      R?.recoverRider();
      this.bikeCrash = null;
      this.onFoot.bail(at.x, at.z, at.yaw);
    }
  }

  // red-light running near police
  _violations() {
    if (this.onFoot?.active) return;
    const s = this.player.state;
    const sp = Math.hypot(s.vx, s.vz);
    if (sp < 14) return; // blowing a red at speed, not creeping through
    const L = this.world.layout;
    const k = Math.round(s.x / 160), l = Math.round(s.z / 160);
    const n = L.nodeMap.get(`${k * 160},${l * 160}`);
    if (!n || !n.signal) return;
    const inside = Math.abs(s.x - n.x) < lineHalfWidth(n.k) && Math.abs(s.z - n.z) < lineHalfWidth(n.l);
    const key = n.id;
    if (!inside) { this.signalMemo.delete(key); return; }
    if (this.signalMemo.has(key)) return;
    this.signalMemo.add(key);
    const axis = Math.abs(s.vx) > Math.abs(s.vz) ? 'x' : 'z';
    if (this.world.signalState(n.id, axis) === 'red') this.police.reportInfraction('redLight', 1, 40);
  }

  // your lights: by themselves (at night, in rain), main beam, off
  _lamps() { const r = this.player.renderer, L = ['auto', 'high', 'off'], k = L[(L.indexOf(r.lampMode || 'auto') + 1) % 3]; r.lampMode = k; this.audio.playEvent('uiHover'); this.ui.toast({ auto: 'Lights: by themselves, at night and in rain', high: 'Lights: main beam', off: 'Lights: off' }[k], '', 1.6); }
  // indicators: that way, or off again; both ways at once are the hazard lights. They go off by themselves once the turn's made
  _indicate(d) { const v = this.player, r = v.renderer, now = r.signal || 0; r.signal = now === d || now === 2 ? 0 : now === -d ? 2 : d; r.signalYaw = v.state.yaw; r.signalT = 0; r.signalMade = false; }

  _interactions() {
    const s = this.player.state;
    const sp = Math.hypot(s.vx, s.vz);
    let prompt = null;
    const ev = this.races.nearbyEvent(s.x, s.z);
    if (ev && !this.police.inPursuit && !this.story.active) {
      prompt = `<b>${ev.def.name}</b> · ${ev.def.type.toUpperCase()} · press <span class="key">E</span> / <span class="key">X</span>`;
      if (sp < 6 && ev.lazy && !ev.route.length && this.input.wasPressed('event') && !this.races._plan(ev)) { this.input.consume('event'); this.ui.toast('The roads for this race are still loading: try again in a moment', '', 2.5); }
      if (sp < 6 && this.input.consume('event')) { this.state.mode = 'brief'; this.audio.setPaused(true); this.lib.load(this.races.rivalPool(), 4); this.ui.showBriefing(ev); }
    }
    // (not in the middle of a job, nor over what somebody's standing there to offer: a racer hanging about by the contact took
    // the E that was for them, and his name stayed on the screen all through the mission)
    const busy = this.story.active || this.story.promptHtml || this.jobs?.job;
    const rival = !prompt && !busy && !this.police.inPursuit && !this.races.active ? this.rivals.nearest() : null;
    if (rival) {
      prompt = `<b style="color:${rival.crew.color}">${rival.crew.name.toUpperCase()}</b> · ${CARS[rival.carId].name} · press <span class="key">E</span> / <span class="key">X</span> to call them out`;
      if (this.input.consume('event')) this.rivals.challenge(rival);
    }
    // (nor the garage's where somebody with a job for you stands beside it: at Chala, E for Anitha opened the garage)
    const waiting = !this.story.active && this.story.blips().some((b) => b.r === 6 && Math.hypot(b.x - s.x, b.z - s.z) < 17);
    if (!prompt && !waiting && !this.story.promptHtml && !this.police.inPursuit && !this.races.active) {
      for (const g of this.world.kerala ? this.safehouses : [...SAFEHOUSES, ...SHOPS]) {
        if (Math.hypot(g.x - s.x, g.z - s.z) < 18) {
          prompt = `<b>${g.name}</b> · press <span class="key">E</span> to enter the garage`;
          if (sp < 6 && this.input.consume('event')) this.openGarage();
          break;
        }
      }
    }
    if (this.input.consume('garage') && !this.police.inPursuit && !this.races.active && !this.story.active && sp < 3) this.openGarage();
    // GPS arrival
    if (this.gps && !this.gps.friend && !this.world.kerala && Math.hypot(this.gps.x - s.x, this.gps.z - s.z) < 25) { this.gps = null; this.ui.toast('Destination reached'); }
    this.hud.setPrompt(prompt);
  }

  _bustedUpdate(dt) {
    this.bustT += dt;
    if (this.bustT > 4.5) {
      if (this.onFoot.active || this.onFoot.inter.busy) { const own = this.player; this.onFoot.enter({ kind: this.onFoot.parked.includes(own) ? 'parked' : 'own', ref: own }, true); }
      this.camCtl.cinematic = null;
      this.player.state.damage = 0;
      this.player.renderer.repair();
      // wake up at the nearest safehouse you own (Kerala: the nearest garage, or back on the nearest road)
      let spot;
      const gar = this.world.kerala ? this.klGarages?.nearest(this.focusState.x, this.focusState.z) : null;
      if (gar && gar.d < 3500 && gar.g.snapped) spot = { x: gar.g.x, z: gar.g.z, yaw: gar.g.heading, name: gar.g.name };
      else if (this.world.kerala) spot = this.world.roadSpot(this.focusState.x, this.focusState.z, 5) || this.world.roadSpot(this.player.state.x, this.player.state.z, 6) || { x: this.player.state.x, z: this.player.state.z, yaw: 0 };
      else { const home = this.empire.respawnSpot(this.player.state.x, this.player.state.z) || SAFEHOUSES[0]; spot = this._laneSpot(home.x, home.z); }
      this.onFoot.heal();
      this.player.place(spot.x, spot.z, spot.yaw);
      this.police.clearAll();
      this.camCtl.snap(this.player);
      this.state.mode = 'drive';
      // (where you are now: 'at the hospital' was said as you woke in a garage)
      this.ui.toast(this.wasted ? (spot.name ? `Patched up. Back at ${spot.name}.` : 'Patched up. Back on the road.') : 'Released from custody. Back to the streets.', '', 3);
      this.wasted = false;
    }
  }

  _audio(dt, mode) {
    const a = this.audio;
    if (!a || !this.audioReady) return;
    const cam = this.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    a.setListener({ position: cam.position, forward: fwd, up });
    const s = this.player.state, p = this.player.p;
    this.scrapeT = (this.scrapeT || 0) - dt;
    a.setScrape?.(this.scrapeT > 0 && mode === 'drive' ? clamp(0.35 + (this.scrapeSpeed || 0) / 40, 0.35, 1) : 0, this.scrapeSpeed || 0);
    if (mode !== 'garage' && !this.onFoot.active) {
      a.setPlayerEngine({
        rpm: s.rpm, idleRpm: p.idle, redline: p.redline, throttle: s.throttle, load: s.throttle, speed: Math.abs(s.speed), gear: s.gear,
        nitro: s.nitroActive, skid: s.drifting ? clamp(s.slip * 1.6, 0.3, 1) : this.player.physics.lastWheelspin > 0.3 ? 0.6 : (s.brake > 0.8 && Math.abs(s.speed) > 20 ? 0.5 : 0),
        onGround: s.onGround, damage: s.damage, car: this.player.carId, carType: this.player.carType,
      });
    }
    if (this.nitroWas !== s.nitroActive) { a.playEvent(s.nitroActive ? 'nitroStart' : 'nitroEnd'); this.nitroWas = s.nitroActive; }
    a.setSirens([...this.police.sirenList(), ...this.incidents.sirenList()]);
    // everybody else's engine: whoever is driving within earshot, each with the engine its kind has (a parked one is silent), and the police
    const near = []; for (const t of this.traffic.cars) if (t.dist < 80 && t.state === 'drive' && !t.parked) near.push({ id: t.id, d: t.dist, car: t.type, type: TRAFFIC_VEHICLES[t.type]?.carType, p: TRAFFIC_VEHICLES[t.type]?.params, position: { x: t.x, y: 0.5, z: t.z }, speed: t.v });
    for (const u of this.police.units) { const q = u.vehicle, z = q.state, d = Math.hypot(z.x - cam.position.x, z.z - cam.position.z); if (d < 90 && !u.disabled) near.push({ id: 'p' + u.id, d, car: q.carId, type: q.carType, p: q.p, rpm: z.rpm, load: z.throttle, position: { x: z.x, y: 0.5, z: z.z }, speed: Math.abs(z.speed) }); }
    near.sort((x, y) => x.d - y.d); near.length = Math.min(near.length, 6);
    a.setTraffic(near);
    a.setEnvironment({ rain: this.env.state.rain, speed: Math.abs(s.speed), night: this.env.state.night > 0.5, district: this.world.districtAt(s.x, s.z).id });
    a.setMusicIntensity(this.police.inPursuit ? 1 : this.races.active ? 0.7 : 0.3);
    // the radio: in a vehicle or a boat (and behind the menus); off on foot
    const aboard = !this.onFoot.active || !!this.boatRide?.active;
    a.setMusic(aboard || !(mode === 'drive' || mode === 'cutscene'));
    if (mode === 'drive' && aboard) {
      const dir = this.input.consume('radioNext') ? 1 : this.input.consume('radioPrev') ? -1 : 0;
      if (dir) { this.settings.audio.radio = a.radioStep(dir); this.settings.save?.(); }
    }
    a.update(dt);
  }

  _dev() {
    const show = this.showDev || this.settings.graphics.showFps;
    if (!show) { this.ui.updateDev('', false); return; }
    this.devT = (this.devT || 0) + 1;
    if (this.devT % 10) return;
    if (!this.showDev) { this.ui.updateDev(`${this.fps.toFixed(0)} FPS`, true); return; }
    const i = this.rm.info();
    const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB JS heap` : 'n/a';
    const ch = this.world.chunks?.stats || {};
    const s = this.player.state;
    this.ui.updateDev([
      `VETTA dev · ${this.rm.backend.toUpperCase()} · ${QUALITY_LABELS[this.quality.level]} · ${this.quality.gpu.renderer}`,
      `FPS ${this.fps.toFixed(0)}  frame ${this.frameMs.toFixed(1)} ms`,
      `engine audio: ${this.audio?.engine?.useWorklet ? 'PHYSICAL MODEL' : 'oscillator (fallback)'}`,
      `draw calls ${i.calls}  triangles ${(i.triangles / 1000).toFixed(0)}k  textures ${i.textures}  geometries ${i.geometries}`,
      `memory ${mem}  est. GPU tex ${(i.textures * this.preset.textureSize * this.preset.textureSize * 4 / 1048576 * 0.3).toFixed(0)} MB`,
      this.world.kerala ? `kerala tiles ${this.world.tiles.size}  building ${this.world.buildMs?.toFixed(0) ?? 0} ms/tile` : `chunks loaded ${ch.loaded} detailed ${ch.detailed} pending ${ch.pending ?? 0}  props ${this.world.props?.count?.() ?? 0}`,
      `traffic ${this.traffic.count()}  police ${this.police.count()} (heat ${this.police.heat}, ${this.police.state})  peds ${this.peds.count()}  particles ${this.fx.particleCount}`,
      `pos ${s.x.toFixed(0)}, ${s.z.toFixed(0)}  speed ${(Math.abs(s.speed) * 3.6).toFixed(0)} km/h  gear ${s.gear}  rpm ${s.rpm.toFixed(0)}  slip ${s.slip.toFixed(2)}  dmg ${(s.damage * 100).toFixed(0)}%`,
      `camera ${CAMERA_MODES[this.camCtl.mode].name}  time ${this.env.hour.toFixed(1)}h  weather ${this.env.weather}`,
      ...(this.showEnvStats && this.world.envStats ? this.world.envStats(this.env.state) : []),
    ].join('\n'), true);
  }
}

function tick() { return new Promise((r) => setTimeout(r, 0)); }
