// The game loop: input -> physics (fixed 480 Hz substeps) -> models, camera, effects, sound -> network -> HUD -> frame.
import { Scout } from './Scout.js';
import { cleanLook } from '../game/Stickers.js';
import * as THREE from 'three';
import { Vehicle, simulate } from '../physics/Vehicle.js';
import { truckSpec, TRUCKS } from '../physics/trucks.js';
import { money, TRUCK_PRICES } from '../game/Career.js';
import { buildSummary } from '../physics/Upgrades.js';
import { SURFACES, SURFACE } from '../physics/Surfaces.js';
import { TruckModel, MUD_TINT, MUD_TINT_BASE, DUST_TINT, DUST_TINT_BASE } from '../render/TruckModel.js';
import { showroomFor } from '../ui/Showroom.js';
import { loadTruckAsset, truckAsset, truckAssetProgress, MODEL_BODIES } from '../render/TruckAssets.js';
import { loadDriverAssets, driverAssets, dropLook } from '../render/DriverAssets.js';
import { driverId } from '../game/Drivers.js';
import { People } from '../render/People.js';
import { MIND_FILE, placeOf } from '../game/Mind.js';
import { WildLife } from '../render/WildLife.js';
import { Rides } from '../game/Rides.js';
import { Shared } from '../game/Shared.js';
import { CameraRig } from './CameraRig.js';
import { BEACON_RADIUS, MAP_HALF } from '../world/maps/index.js';
import { park } from '../world/homes.js';
import { EventPlay } from '../game/EventPlay.js';
import { Delivery } from '../game/Delivery.js';
import { lentBuild, ownBuild } from '../game/Lent.js';
import { plateOf } from '../game/plateOf.js';
import { TrailLog, trailPay } from '../game/TrailLog.js';
import { cargoOf } from '../game/Jobs.js';
import { EventCourse } from '../render/EventCourse.js';
import { BoardsView } from '../render/BoardsView.js';
import { layBoards, digOut, stuckPair } from '../game/Boards.js';
import { AnchorView } from '../render/AnchorView.js';
import { pickHook } from '../game/Anchor.js';
import { BreakView } from '../render/BreakView.js';
import { KIND, ON_GLASS } from '../render/Effects.js';
import { Lens } from '../render/Lens.js';
import { RouteGraph, along } from '../game/Route.js';
import { guideOf } from '../game/Modes.js';
import { RouteLine } from '../render/RouteLine.js';
import { WorldMap, keyOf } from '../ui/WorldMap.js';
import { Vista } from '../ui/Vista.js';
import { PhotoMode } from '../ui/PhotoMode.js';
import { Replay } from '../ui/Replay.js';
import { Recorder } from '../game/Recorder.js';
import { Feats } from './Feats.js';
import { Rescues } from './Rescues.js';
import { logbookHtml } from '../ui/LogbookPage.js';
import { Chat, bubbleCanvas } from '../ui/Chat.js';
import { ModeView } from '../render/ModeView.js';
import { GhostView, shapeOf } from '../render/GhostView.js';
import { Lightning } from '../render/Lightning.js';
import { tideAt } from '../world/Tide.js';
import { windowGlow } from '../render/Builder.js';
import { Highways } from './Highways.js';
import { CampLights } from '../render/CampLights.js';
import { burn, yardQuality } from '../render/Yard.js';
import { seeThrough } from '../render/Vegetation.js';
import { retroLights } from '../render/RoadMarkings.js';
import { beginTerrainFrame } from '../render/Terrain.js';
import { setHurry, idle } from './Idle.js';
import { warmTextures } from '../render/Textures.js';
import { PerfMeter, FrameReport } from '../ui/PerfMeter.js';
import { eyeFor, shadeAhead } from '../render/Eye.js';
import { SkidMarks, blackOf } from '../render/SkidMarks.js';
import { Leaves } from '../render/Leaves.js';
import { BOX } from '../render/Smoke.js';
import { CAR } from '../render/CarMirror.js';
import { LevelSwitch, LEVELS, atLeast, verdict, coarseStep, levelName, roomForMax } from '../game/Quality.js';
import { TrackMap } from '../render/TrackMap.js';
import { MudMap } from '../render/MudMap.js';
import { Rain } from '../render/Rain.js';
import { WEATHER_UNIFORMS } from '../render/Weather.js';
import { Builder } from '../ui/Builder.js';
import { previewLevel } from '../ui/GaragePreview.js';
import { COARSE } from '../render/Renderer.js';
import { encodeLayout, decodeLayout } from '../game/Props.js';
import { bellyOf } from '../render/Belly.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
// (the white the rain's drops lighten toward, from the colour of the air)
const WHITE_C = new THREE.Color(1, 1, 1);
const DRY = { wet: 0, pond: 0 };   // a world whose ground dries (its map's `soaked`: how wet it stays without rain)
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const MATE_COLORS = ['#4fb3a9', '#e0b33b', '#c46bd6', '#6aa8e8', '#e0563b', '#7cc36a', '#e88fb0', '#c9c06a'];

/** A truck's model; if its parts can't be drawn (a fault in a model's layout), the stock truck rather than none. */
function modelFor(spec, truckId, paint, opts = {}) {
  try { return new TruckModel(spec, paint, opts); } catch (e) {
    console.error(`truck model ${truckId} ${spec.buildCode}:`, e);
    return new TruckModel(truckSpec(truckId), paint, opts);
  }
}

function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const w = Math.min(250, x.measureText(text).width + 30);
  x.fillStyle = 'rgba(20,25,22,0.75)';
  x.beginPath(); x.roundRect(128 - w / 2, 8, w, 48, 22); x.fill();
  x.fillStyle = color; x.fillRect(128 - w / 2 + 14, 28, 8, 8);
  x.fillStyle = '#f3ead7'; x.fillText(text, 136, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 10;
  s.scale.set(3.2, 0.8, 1);
  return s;
}

const BOUNTY = 600, BOUNTY_SHARE = 150, RESCUE_FEE = 300, TOW_FEE = 250;

// the dust a tyre raises on the paint, by ground (grass, dirt, gravel, rock, mud, sand, snow, road, river bed, ice, tea)
const DUST_RAISE = [0.1, 1, 0.7, 0.15, 0, 0.9, 0, 0.04, 0, 0, 0.1];
// the ground a truck picks up mud on
const MUDDY = new Set(['mud', 'riverbed', 'snow']);

/**
 * The mud and dust on a truck (o: its dirt, dirtWet and dust, for render/TruckModel.js setDirt and setDust) over dt s:
 * mud picked up in mud and wet ground at a rate (mud), washed off in water; wet fresh, it dries in a couple of minutes
 * out of the mud and the water. The water (deep: how deep over the truck's underside, m) washes it the harder the deeper
 * and the faster it is driven through (washing), as high as it is thrown: a slow wade through a shallow ford leaves the
 * mud on the doors. Dust settles on it driving dry ground the faster it goes (raise: the ground's, the
 * mean of its tyres'; dustiness: the map's), thickening over a kilometre or so of dusty track; washed off in water,
 * caked over in mud. In the rain (rain, 0 to 1) the mud stays wet, and the rain rinses the dust off and, slowly, the
 * mud.
 */
function soil(o, dt, mud, raise, speed, water, dustiness, rain = 0) {
  const wash = washing(water, speed) * (mud > 0.02 ? 0.3 : 1), left = 0.5 * clamp(1 - (water + 0.07 * Math.abs(speed)) / 0.9, 0, 1);
  o.dirt = clamp(o.dirt + mud * dt * 0.25 - rain * dt * 0.002, 0, 1);
  if (wash > 0 && o.dirt > left) o.dirt = Math.max(left, o.dirt - wash * dt * 0.55);
  o.dirtWet = mud > 0.02 || water > 0.1 || rain > 0.3 ? Math.min(1, (o.dirtWet ?? 1) + dt * 0.5) : Math.max(0, (o.dirtWet ?? 1) - dt / 150);
  const raised = raise * Math.min(1, Math.max(0, Math.abs(speed) - 2) / 12) * dustiness * dt * 0.008;
  o.dust = clamp(o.dust + raised - wash * dt * 0.8 - mud * dt * 0.05 - rain * dt * 0.02, 0, 1);
}
/** How hard water `deep` m deep washes a truck driven through it at `speed` m/s (0: not at all, to 1.6). */
const washing = (deep, speed) => (deep > 0.08 ? Math.min(1.6, deep * (0.5 + 0.22 * Math.abs(speed))) : 0);
/** Where the beacons found driving alone on a map are kept (Ashwood keeps its original key). */
export const soloBeaconsKey = (M) => (M.id === 'ashwood' ? 'trailbreak.solo.beacons' : `trailbreak.solo.beacons.${M.id}`);

const _day = new THREE.Color();
const smooth01 = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export class Game {
  constructor(o) {
    Object.assign(this, o);          // world, renderer, terrain, vegetation, grass, tea, rocks, water, landmarks, effects, rope, audio, net, hud, input, settings, garage, career, build
    this.scene = this.renderer.scene;
    const own = this.build || '', lent = lentBuild(this.world.map.id, this.truckId, own);
    this.lent = lent !== own;                    // (on tyres the camp has lent it: told once it is driving)
    this.spec = truckSpec(this.truckId, lent);
    this.build = this.spec.buildCode;
    this.vehicle = new Vehicle(this.spec);
    this.vehicle.damage.setLevel(this.settings.damage);
    this.model = modelFor(this.spec, this.truckId, this.paint, { mirrors: true, driver: this.driver, plate: this.plateFor(this.name, this.truckId) }); this.dress();
    this.scene.add(this.model.root);
    this.renderer.subject = this.model;
    this.model.lighten();                                   // (its shadow; and it, seen from a way off)
    // the people at the camps, the garages and the villages (none where a map's truck starts)
    if (this.world.regions) this.people = new People(this.world, this.renderer, (r) => (r.map.spawn ? [[r.map.spawn.x, r.map.spawn.z, 4]] : []));
    this.hz = 60;                                           // (what the screen shows a second: the Windows app says, main.js)
    this.report = new FrameReport(this.renderer.renderer.getContext());
    if (this.people) { this.people.talk = this.settings.folkTalk !== false;
      // (and the trucks they drive)
      this.people.rides = this.rides = new Rides({ world: this.world, graph: { route: (...a) => this.mapRoute(...a) }, folk: () => this.people.here, placeOf: (p) => (p.place ||= placeOf(p.region)), sample: (far) => this.net?.sample(far) });
      // (and in a room, the same people and trucks for everyone in it)
      this.people.shared = this.shared = new Shared({ rides: this.rides, net: () => this.net });
      this.rideViews = new Map(); this.people.wake(MIND_FILE);
    }
    // the animals of a map that has them (game/wild/Wild.js)
    { const R = this.world.regions?.find((r) => r.map.wild); if (R) { this.wildlife = new WildLife(R, this.renderer, { audio: this.audio, talk: this.settings.wildTalk !== false }); this.wildlife.onRam = (a, t) => this.rammed(a, t); } }
    // the reflections' picture of the world round the truck (Renderer's probe, a face of a 128-pixel cube a frame, blurred
    // for the paint): the trees as their cards, and no grass, road markings, road wear, people or roadside things in it. Their models, every near tree whichever way the face
    // looks, cost it over three million triangles a frame on high graphics
    this.renderer.probeAround = (on) => {
      this.vegetation.cardsOnly?.(on);
      if (on) {
        // (and each map's road markings, the wear and dirt on its roads, and the things standing by them that break)
        const maps = (this.world.view?.views || []).flatMap((v) => [v.marks?.mesh, v.wear?.mesh, v.breakView?.group]);
        this.probeHid = [...(this.grass.meshes || [this.grass.mesh]), this.tea?.mesh, this.people?.group, this.wildlife?.view.group, ...maps].filter((o) => o?.visible);
        for (const o of this.probeHid) o.visible = false;
      } else if (this.probeHid) { for (const o of this.probeHid) o.visible = true; this.probeHid = null; }
    };
    this.cam = new CameraRig(this.renderer.camera, this.world);
    this.vista = new Vista(this); this.scout = new Scout(this);
    this.photo = new PhotoMode(this);
    // (the last two minutes, kept for the replay: ui/Replay.js; and a highway's traffic)
    this.film = new Recorder(); this.replay = new Replay(this);
    // (a highway map's traffic and police: core/Highways.js)
    this.highways = Highways.of(this, modelFor); this.roadFilm = this.highways ? new Recorder({ slots: 16, own: false }) : null;
    if (this.career) {
      this.career.onChange = (amount, why) => this.hud.money(this.career.money, amount, why);
      this.hud.money(this.career.money);
    }
    this.remotes = new Map();
    this.sphereCache = new Map();
    this.carry = 0;
    this.found = this.hud.found;
    this.dirt = 0; this.dust = 0;
    this.lightsOn = false;
    this.safe = null; this.safeT = 0;
    this.paused = false;
    this.mapOpen = false;
    this.chatOpen = false;
    this.hudT = 0; this.miniT = 0;
    this.color = this.paint;
    this.tmpTrees = [];
    this.stamps = new Map();
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._v2 = new THREE.Vector3();
    this.attachLights();
    this.barDrawn = !!this.barLight;                    // (whether the scene is drawn with a light bar's lamp: fitBarLight)
    this.rope.mat.color.set(this.spec.winch.synthetic ? 0xd0571e : 0x2b2b28);
    // getting unstuck: the last places the truck drove on firm, dry ground; the stuck panel; calling friends
    this.drySpots = [];
    this.met = new Set();         // (the friends seen so far)
    this.dryT = 0; this.stuckT = 0; this.boggedT = 0; this.helpOn = false; this.helpMoveT = 0; this.towHintT = 0;
    this.stuckEl = document.getElementById('stuck');
    if (this.stuckEl) {
      const btn = (id, fn) => { document.getElementById(id).onclick = (e) => { e.currentTarget.blur(); fn(); this.renderer.renderer.domElement.focus(); }; };
      btn('st-flip', () => this.recover('flip'));
      btn('st-air', () => this.digOutSoft());
      btn('st-dry', () => this.recover('dry'));
      btn('st-call', () => this.callHelp());
      btn('st-station', () => this.towHome());
    }
    // the weather (setWeather): the rain, coming on and easing off over some seconds (rainK), and its drops; the
    // ground wet with it (wetK) and the water standing in the ruts (pondK), lingering after it (frame). Started in the
    // rain, it has been raining a while
    this.weather = this.settings.weather === 'rain' ? 'rain' : 'clear';
    // (bad weather is the world's own, its `storm`: rain, or snow, or sand; stormK how much of it there is, rainK how much
    // of that is rain)
    this.storm = this.world.map?.storm || 'rain';
    this.stormK = this.weather === 'rain' ? 1 : 0;
    this.rainK = this.storm === 'rain' ? this.stormK : 0;
    this.soaked = this.world.map?.soaked || DRY;
    this.wetK = Math.max(this.rainK, this.soaked.wet); this.pondK = Math.max(this.rainK, this.soaked.pond);
    this.wetSet = this.pondSet = -1;
    this.rainFx = new Rain(this.scene, this.storm);
    this.spawn(true);
    this.applySettings(true);
    // events: the start lines, runs and races (game/EventPlay.js), their banners and gates on the ground
    this.events = new EventPlay(this);
    this.cargo = null;                                 // the load on the truck, and the job it's for (game/Delivery.js)
    this.delivery = new Delivery(this);
    if (this.lent) setTimeout(() => this.sayLent(), 5000);
    this.course = new EventCourse(this.scene, this.world, this.events.events);
    // (skills, speed cameras and the logbook)
    this.feats = new Feats(this);
    this.rescues = new Rescues(this, modelFor);
    this.modeView = new ModeView(this.scene, this.world); this.ghostView = new GhostView(this.scene);
    // (the recovery boards, when they are down: K)
    this.boardsView = new BoardsView(this.scene); this.boards = null;
    this.anchorView = new AnchorView(this.scene); this.anchor = null;
    // what breaks: the roadside things standing, and the trees and things knocked down (render/BreakView.js)
    // (the open world's: each map's own, render/WorldView.js)
    // the camps' lanterns and fires, after dark (render/CampLights.js)
    this.lamps = new CampLights(this.scene);
    this.breakView ||= new BreakView(this.scene, this.world, this.vegetation, this.effects, this.audio);
    // the map builder (ui/Builder.js): this map's own layout of props, on the ground at once
    this.building = false;
    this.builder = new Builder(this);
    // the satnav and the full map (ui/WorldMap.js): a route by road and trail, and its line on the ground ahead
    // (the trails that run into a town's yard are joined across it)
    const st = this.world.map.station;
    this.satnav = new RouteGraph(this.world.data.trails, { sheer: this.world.map.sheer, hubs: this.world.hubs || (st ? [{ x: st.x, z: st.z, r: 90 }] : []) });
    this.routeLine = new RouteLine(this.scene);
    this.route = null;
    this.worldMap = new WorldMap(this.world, this.hud.mapImage, {
      state: () => this.mapState(),
      route: (item) => this.setRoute(item),
      clear: () => this.clearRoute(),
      travel: (item) => this.fastTravel(item),
      close: () => { if (this.mapOpen) this.toggleMap(); },
    });
    // room chat (ui/Chat.js)
    this.chat = new Chat(this.hud, {
      send: (text) => this.net?.send({ t: 'chat', text }),
      onOpen: (open) => {
        this.chatOpen = open;
        this.input.enabled = !this.paused && !open && !this.mapOpen;
        if (!open) this.renderer.renderer.domElement.focus();
      },
    });
    this.chat.setAvailable(!!this.net?.connected);
    const mini = document.getElementById('minimap');
    if (mini) mini.onclick = () => { if (!this.mapOpen && !this.paused) this.toggleMap(); };
    // (the open world's maps in it already: those that come in later, regionIn)
    this.knownRegions = new Set((this.world.regions || []).map((r) => r.id));
    // the trails driven end to end (game/TrailLog.js), kept with the career
    this.trailLog = this.world.regions ? new TrailLog(this.career ? this.career.d.trails ||= [] : []) : null;
    for (const r of this.world.regions || []) this.trailLog.add(r.id, r.world.worn, r.half);
    for (const r of this.world.regions || []) this.hud.drawRegion(r);
    // (and the maps still to come, sketched until they do)
    Promise.resolve(this.hud.sketchMaps?.(this.world.map.spawn)).catch((e) => console.warn('map sketch', e));
  }

  /**
   * The open world (world/OpenWorld.js): a map has come in and is drawn (render/WorldView.js). Its events, its roads
   * for the satnav, its part of the maps.
   */
  regionIn(region) {
    if (!this.knownRegions.has(region.id)) {
      this.knownRegions.add(region.id);
      this.trailLog?.add(region.id, region.world.worn, region.half);
      this.feats?.map(region);
      const ev = this.world.eventsOf(region);
      this.events.add(ev);
      this.course.addStarts(ev.filter((e) => this.events.byId.get(e.id) === e));
      // (and the world's own races once every map is in: their courses are found over the whole world's roads, a
      // moment's work the frame this map came in on needn't wait for)
      if (this.world.complete && !this.worldRaces) {
        this.worldRaces = true;
        idle(8).then(() => {
          const races = this.world.worldEvents();
          this.events.add(races);
          this.course.addStarts(races.filter((e) => this.events.byId.get(e.id) === e));
        });
      }
      // (its roads joined to the satnav's the next time it plots a route: built at once for every map that came in, the
      // whole world's roads each time, it held a frame up as each map came in)
      this.satnavStale = true;
      // (in the idle time once they are all in, so that the first place picked on the map doesn't wait for it)
      if (this.world.complete) idle(8).then(() => this.satnav);
      if (this.route) this.route.stale = true;
      // (its part of the maps drawn a slice at a time, then the full map made again with it)
      Promise.resolve(this.hud.drawRegion?.(region)).then(() => this.worldMap.refresh());
      // (the first rocky hills in: how to get to them, from the coast's roads)
      if (region.world.data.tors?.length && !this.torHint) {
        this.torHint = true;
        this.hud.toast('Rocky hills are in: M for the map, then T to fast travel to a tor', false, 7);
      }
    }
    // (a fast travel waiting for it: there now, to a friend where they are now; a map whose ground was in when the game
    // began, but not yet drawn, waited on too)
    const P = this.pendingTravel;
    if (P?.region === region.id) {
      this.pendingTravel = null;
      const rv = P.item.kind === 'friend' && this.remotes.get(P.item.id), item = rv ? { ...P.item, x: rv.model.root.position.x, z: rv.model.root.position.z } : P.item;
      const no = this.fastTravel(item);
      if (no) this.hud.toast(no, false, 4);
    }
  }

  // ---------------------------------------------------------------- the map and the satnav
  /** The party mode in play, for the maps: the zone (and where it is going) or the hill. */
  modeMarks() {
    const run = this.events.run;
    if (!run || run.phase === 'finished') return this.highways?.on ? this.highways.marks() : null;
    if (run.event.kind === 'zone') return { zone: run.zone };
    if (run.event.kind === 'hill') return { hill: run.event.hill };
    return null;
  }

  /** What the full map shows. */
  mapState() {
    const v = this.vehicle;
    return {
      me: { x: v.pos.x, z: v.pos.z, heading: Math.atan2(v.fwd.x, -v.fwd.z) },
      mates: [...this.remotes.values()].filter((r) => r.state).map((r) => ({ kind: 'friend', id: r.id, name: r.name, color: r.color, help: !!r.help, x: r.model.root.position.x, z: r.model.root.position.z })),
      events: this.events.events.map((e) => ({ kind: 'event', event: e, name: e.name, x: e.start.x, z: e.start.z, best: this.career?.best(e.id)?.time })),
      ...(this.rescues.mark ? { sos: { kind: 'sos', ...this.rescues.mark } } : {}),
      cameras: this.feats.cams.list.map((c) => ({ kind: 'camera', id: c.key, name: `Speed camera, ${c.on}`, x: c.wx, z: c.wz, stars: this.feats.kept[c.key]?.stars || 0, best: this.feats.kept[c.key]?.v, asks: c.stars })),
      beacons: this.world.beacons.map((b) => ({ kind: 'beacon', id: b.id, name: b.name, x: b.x, z: b.z, found: this.found.has(b.id) })),
      trails: this.trailHeads(),
      route: this.route,
      racing: this.events.racing,
      mode: this.modeMarks(),
    };
  }

  /** The graded trails (game/TrailLog.js) on the map, each at its start: how hard, how long, how much of it is driven. */
  trailHeads() {
    const L = this.trailLog;
    return L ? [...L.trails.values()].filter((t) => t.first).map((t) => {
      const r = this.world.byId.get(t.region);
      return { kind: 'trail', key: t.key, name: t.name, x: t.first.x + r.cx, z: t.first.z + r.cz, hard: t.hard, len: t.len, done: L.isDone(t.key), progress: L.progress(t), pay: trailPay(t.len, t.hard) };
    }) : [];
  }

  /** The trail under the truck, while there is some of it to drive yet (for the objective's line). */
  trailOn() {
    const L = this.trailLog, t = L?.on;
    return t && L.onT > 0.8 && !L.isDone(t.key) ? { name: t.name, hard: t.hard, progress: L.progress(t) } : null;
  }

  /** Where the truck is on the graded trails: onto one, its name and grade; driven to its end, the log's (and its pay). */
  checkTrail(dt) {
    const L = this.trailLog, p = this.vehicle.pos, r = L && this.world.regionAt(p.x, p.z);
    if (!r) return;
    const w = r.world.worn, ev = L.step(dt, r.id, w, w?.nearest(p.x - r.cx, p.z - r.cz));
    if (ev?.enter && !this.events.racing) this.hud.trail({ ...ev.enter, driven: L.isDone(ev.enter.key) });
    if (ev?.finish) {
      this.hud.trail({ ...ev.finish, done: true, pay: ev.pay });
      this.audio.chirp?.();
      this.career?.add(ev.pay, `Trail driven: ${ev.finish.name}`);
      this.feats.did('trail');
      this.career?.save();
      const n = L.tally;
      if (n.n === n.total && this.world.complete) this.hud.toast(`All ${n.total} trails driven, end to end. Nothing left to prove!`, true, 8);
    }
  }

  /** Set the satnav's waypoint to a thing on the map (a friend: their truck, wherever it goes). */
  /** The satnav (game/Route.js): the roads of the maps that are in, joined up again when more have come in. */
  get satnav() {
    if (this.satnavStale || !this._satnav) {
      this._satnav = new RouteGraph(this.world.data.trails, { hubs: this.world.hubs, sheer: Math.max(0, ...this.world.maps().map((m) => m.map.sheer || 0)) });
      this.satnavStale = false;
    }
    return this._satnav;
  }
  set satnav(g) { this._satnav = g; this.satnavStale = false; }

  setRoute(item, quiet = false) {
    this.route = { target: { kind: item.kind, key: keyOf(item), name: item.name, x: item.x, z: item.z, friend: item.kind === 'friend' ? item.id : null }, points: null, left: 0, hint: 0, t: 0 };
    this.replan();
    if (!quiet) this.hud.toast(`Route set: ${item.name}, ${fmtDist(this.route.left)}`, false, 3);
  }

  replan() {
    const R = this.route, p = this.vehicle.pos;
    const r = this.satnav.route(p.x, p.z, R.target.x, R.target.z);
    R.points = r.points; R.left = r.length; R.hint = 0; R.t = 0; R.stale = false;
  }

  clearRoute() { this.route = null; }

  /** Follow the route: how far is left, arriving, and plotting it again when we leave it. */
  updateRoute(dt) {
    const R = this.route;
    if (!R) return;
    const p = this.vehicle.pos;
    if (R.target.friend != null) {
      const rv = this.remotes.get(R.target.friend);
      if (!rv?.state) { this.hud.toast(`${R.target.name} has left: route cleared`); this.route = null; return; }
      const q = rv.model.root.position;
      if (Math.hypot(q.x - R.target.x, q.z - R.target.z) > 25) { R.target.x = q.x; R.target.z = q.z; R.stale = true; }
    }
    const a = along(R.points, p.x, p.z, R.hint);
    R.hint = a.seg; R.left = a.left + a.off;
    R.t += dt;
    if (Math.hypot(R.target.x - p.x, R.target.z - p.z) < (R.target.friend != null ? 12 : 18)) {
      this.hud.toast(`Arrived: ${R.target.name}`, false, 3);
      this.route = null;
      return;
    }
    // off the route (or the friend moved on): plot it again, not too often
    if ((a.off > 28 || R.stale) && R.t > 2) this.replan();
  }

  /**
   * The way to where the run in progress wants us (game/Modes.js guideOf: an elimination's next circle, the hill, a
   * slalom's next gate): plotted by the satnav, and again as the place moves or we leave it. this.guide { x, z, r, name,
   * dist, there, urgent, points (null close by it) }, or null out of a run.
   */
  followGuide(dt) {
    const p = this.vehicle.pos, g = guideOf(this.events.run, p), G = this.guide;
    if (!g) { this.guide = null; return; }
    const same = G && Math.hypot(G.x - g.x, G.z - g.z) < 3;
    g.t = same ? G.t + dt : 0; g.points = same ? G.points : null; g.hint = same ? G.hint : 0;
    if (this.events.run.event.line || g.dist < Math.min(18, g.r * 0.6)) { g.points = null; g.t = 9; }
    else {
      let off = Infinity;
      if (g.points) { const a = along(g.points, p.x, p.z, g.hint); g.hint = a.seg; off = a.off; }
      if (!g.points || (off > 14 && g.t > 1) || (off > 40 && g.t > 0.2)) {
        // (King of the Hill's trucks stand in a queue on the track: everyone's way is the front one's, not back past those behind)
        const run = this.events.run, q = run.event.hill && run.phase === 'countdown' ? this.events.gridOf(run.event)[0] : null;
        g.points = q ? [[p.x, p.z], ...this.satnav.route(q.x, q.z, g.x, g.z).points] : this.satnav.route(p.x, p.z, g.x, g.z).points; g.hint = 0; g.t = 0;
      }
    }
    this.guide = g;
  }

  /** Fast travel to a thing on the map; null when done, else why not. */
  fastTravel(item) {
    if (this.events.racing) return 'No fast travel in the middle of a run';
    if (this.delivery.carrying) return 'No fast travel with a load on: drive it there';
    const v = this.vehicle, closeMap = () => { if (this.mapOpen) this.toggleMap(); };
    // (somewhere whose map isn't in yet, a friend who started far off: that map is built next, and the truck is taken
    // there as soon as it is in: regionIn. In means drawn too: a big map's ground is in the world some while before
    // its view is built, and a truck set down on it then stands on ground that isn't drawn, under the far land's)
    const R = this.world.regionDefAt?.(item.x, item.z);
    if (R && !(this.world.byId.has(R.id) && (!this.world.view || this.world.view.viewOf(R.id)))) {
      this.pendingTravel = { item, region: R.id };
      this.hud.toast(`Loading ${R.map.name}: you'll be taken to ${item.name} as soon as it's in`, false, 6);
      return `Loading ${R.map.name}: you'll be taken there as soon as it's in`;
    }
    this.pendingTravel = null;
    if (item.kind === 'event') { closeMap(); this.events.goTo(item.event.id); this.arrivedAt(item); return null; }
    if (item.kind === 'place' && item.type === 'station') {
      const at = item.home ? this.world.map.spawn : item.region ? this.world.spawnOf(item.region) : null;
      if (v.winch.attached) v.detachWinch();
      closeMap(); this.spawn(false, at); this.arrivedAt(item); return null;
    }
    let spot;
    if (item.kind === 'place' && item.type === 'garage') {
      closeMap(); this.placeAtGarage();
    } else {
      // (a place to go off-road: set down where it says, facing into it: a bog's edge, the bank above a ford)
      const f = item.from;
      spot = f ? this.spotNear(f[0], f[1], f[2], item.x, item.z) : this.spotNear(item.x, item.z, item.kind === 'friend' ? 7 : 9);
      if (!spot) return 'Nowhere clear to stop there';
      closeMap();
      if (item.kind === 'friend') { const rv = this.remotes.get(item.id); if (rv) { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(rv.model.root.quaternion); spot.yaw = Math.atan2(f.x, f.z); } }
      v.place(this.world, spot.x, spot.z, spot.yaw);
    }
    if (v.winch.attached) v.detachWinch();
    if (this.helpOn) this.setHelp(false);
    this.carry = 0; this.stuckT = 0; this.boggedT = 0;
    if (this.net) this.net.warp++;
    this.cam.heading = null;
    this.hud.toast(`Fast travel: ${item.name}`, false, 3);
    this.arrivedAt(item);
    return null;
  }

  /** (the route to where we just fast-travelled to is done with) */
  arrivedAt(item) {
    if (this.route && this.route.target.key === keyOf(item)) this.route = null;
    // (R's dry ground is here from now on, not where it last drove, kilometres back)
    const v = this.vehicle; this.drySpots = [{ x: v.pos.x, z: v.pos.z, yaw: Math.atan2(v.fwd.x, v.fwd.z) }];
  }

  /** A clear, dry, level spot to put the truck down near (x, z), facing it (or (fx, fz)); or null. */
  spotNear(x, z, r0 = 8, fx = x, fz = z) {
    const W = this.world;
    for (let r = r0; r < 90; r += 4) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + r * 0.37, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (!W.inBounds(px, pz, 20)) continue;
        if (W.water(px, pz) > W.height(px, pz) - 0.1) continue;
        const sl = Math.max(Math.abs(W.height(px + 2, pz) - W.height(px - 2, pz)), Math.abs(W.height(px, pz + 2) - W.height(px, pz - 2))) / 4;
        if (sl > 0.22) continue;
        // (clear of rocks under the whole truck, not just its middle: the blocks round a tor lie close)
        if ([[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].some(([dx, dz]) => W.boulderTop(px + dx, pz + dz) > W.terrain(px + dx, pz + dz) - 0.02)) continue;
        if (W.treesNear(px, pz, 3.2, this.tmpTrees).length) continue;
        return { x: px, z: pz, yaw: Math.atan2(fx - px, fz - pz) };
      }
    }
    return null;
  }

  /** Modes & races (N, or the pause menu): a card for each mode, race and event, with a way to its start line. */
  openEvents() {
    const el = document.getElementById('events'), list = document.getElementById('ev-list');
    if (this.eventsOpen || !this.alone()) return;
    if (this.paused) this.togglePause(false);
    this.eventsOpen = true;
    this.input.enabled = false;
    this.audio.setMuted('menu', true);
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const close = () => {
      this.eventsOpen = false; this.pageShut(); this.closePage = null;
      el.classList.add('hidden'); window.removeEventListener('keydown', onKey, true);
      this.audio.setMuted('menu', false); this.input.enabled = !this.paused && !this.chatOpen; this.renderer.renderer.domElement.focus();
    };
    list.innerHTML = this.events.listHtml(true);
    // (the builder's picture into its card when it is made: at once after the first time)
    this.builderPicture().then((pic) => {
      const cv = list.querySelector('[data-builder-pic]');
      if (!cv) return;
      if (pic) cv.getContext('2d').drawImage(pic, 0, 0); else cv.remove();
    });
    list.onclick = (e) => {
      const go = e.target.closest('[data-go]'), start = e.target.closest('[data-start]'), free = e.target.closest('[data-free]'), build = e.target.closest('[data-build]');
      const job = e.target.closest('[data-job]'), jobDrop = e.target.closest('[data-jobdrop]'), sos = e.target.closest('[data-sos]');
      if (!go && !start && !free && !build && !job && !jobDrop && !sos) return;
      close();
      if (go) this.events.goTo(go.dataset.go);
      else if (start) this.events.startNow(start.dataset.start, !!start.dataset.fit);
      else if (build) this.builder.open();
      else if (job) this.delivery.take(job.dataset.job, !!job.dataset.fit);
      else if (jobDrop) this.delivery.drop();
      else if (sos) this.rescues.ask(sos.dataset.sos === 'drop');
    };
    // the side: a section of the list, or the garage, or the settings (the pause menu)
    for (const b of el.querySelectorAll('.nav-i')) {
      b.onclick = () => {
        if (b.dataset.nav === 'garage') { close(); this.openGarage(); return; }
        if (b.dataset.nav === 'settings') { close(); this.togglePause(true); return; }
        for (const o of el.querySelectorAll('.nav-i')) o.classList.toggle('sel', o === b);
        list.dataset.sec = b.dataset.sec;
        list.scrollTop = 0;
      };
      b.classList.toggle('sel', b.dataset.sec === 'all');
    }
    list.dataset.sec = 'all';
    document.getElementById('ev-close').onclick = close;
    window.addEventListener('keydown', onKey, true);
    this.closePage = close;
    el.classList.remove('hidden');
    list.scrollTop = 0;
  }

  /** The logbook's page (ui/LogbookPage.js). */
  openLogbook() {
    const el = document.getElementById('logbook'); if (this.logOpen || !el || !this.alone()) return; if (this.paused) this.togglePause(false);
    this.logOpen = true; this.input.enabled = false; this.audio.setMuted('menu', true);
    const onKey = (e) => { if (e.key === 'Escape' || e.code === 'KeyI') { e.preventDefault(); e.stopPropagation(); close(); } };
    const close = () => { this.logOpen = false; this.pageShut(); this.closePage = null; el.classList.add('hidden'); window.removeEventListener('keydown', onKey, true); this.audio.setMuted('menu', false); this.input.enabled = !this.paused && !this.chatOpen; this.renderer.renderer.domElement.focus(); };
    const list = document.getElementById('lb-list'); list.innerHTML = logbookHtml(this.feats, this.career); list.scrollTop = 0; document.getElementById('lb-close').onclick = close; window.addEventListener('keydown', onKey, true); this.closePage = close; el.classList.remove('hidden');
  }

  /**
   * The map builder's card: this map, from above, round the station (made once): a promise of the picture (null where
   * the browser can't make one). Cut from the open world's map and scaled down by the browser off the page's thread
   * (createImageBitmap): it was drawn into a canvas and made a JPEG of (toDataURL), the map read back from the graphics
   * card and the JPEG encoded as the page waited, and the first opening of Modes & races stood the game still for
   * 4.8 s (in software).
   */
  builderPicture() {
    if (this.builderPic !== undefined) return this.builderPic;
    const img = this.hud.mapImage, W = 480, H = 200;
    if (!img || typeof createImageBitmap !== 'function') return (this.builderPic = Promise.resolve(null));
    const B = this.world.mapBox, k = img.width / B.size, S = this.stationSpot || { x: 0, z: 0 }, span = 900 * k;
    const sx = (S.x - B.x0) * k - span / 2, sy = (S.z - B.z0) * k - span * H / W / 2;
    // (in the open world, once the station's map is painted on its picture: it is painted a little at a time after
    // the game starts, and cut before that, the card's picture was empty for the session)
    const R = this.world.regions && this.world.regionAt?.(S.x, S.z);
    const painted = R && this.hud.whenPainted ? this.hud.whenPainted(R.id) : Promise.resolve();
    this.builderPic = painted.then(() => createImageBitmap(img, Math.round(sx), Math.round(sy), Math.max(1, Math.round(span)), Math.max(1, Math.round(span * H / W)),
      { resizeWidth: W, resizeHeight: H, resizeQuality: 'medium' })).catch(() => null);
    return this.builderPic;
  }

  /** Headlights (and the light bar's driving lamps) on the local truck's model. */
  attachLights() {
    const spec = this.spec, head = this.model.layout.heads[0], raise = spec.raise || 0;
    const y = head[1] + raise - spec.cgHeight, z = head[2] - (spec.cgZ || 0);
    // (each lamp's spread: wide and low, over the ground from the bumper on and out to the verges and the trees beside
    // the track, brightest in its middle and with no edge to it)
    this.heads = [1, -1].map((s) => {
      const l = new THREE.SpotLight(0xfff1d0, 0, 90, 0.85, 1, 1);
      l.position.set(s * head[0], y, z);
      l.target.position.set(s * 3.5, y - 3.2, z + 20);
      this.model.root.add(l, l.target);
      return l;
    });
    // the beams' throw down the road: a dipped headlamp sends most of its light just under the horizon, so the road
    // is lit far ahead (the wide cones above, round enough to light the verges, light the road a few metres out and no
    // further: out there their light meets it edge on). One light between the lamps, its cone narrower and soft, falling
    // off slowly with distance (as fast as the lamps', a bank a few metres in front glared white)
    this.farBeam = new THREE.SpotLight(0xfff1d0, 0, 170, 0.36, 1, 0.6);
    this.farBeam.position.set(0, y, z);
    this.farBeam.target.position.set(0, y - 1.6, z + 50);
    this.model.root.add(this.farBeam, this.farBeam.target);
    this.barLight = null;
    if (spec.lightBar) {
      const l = new THREE.SpotLight(0xfff6e0, 0, 160, 0.62, 0.5, 1.2);
      const ry = this.model.layout.roofY + 0.2 + raise - spec.cgHeight, rz = this.model.layout.roofZ[1] - (spec.cgZ || 0);
      l.position.set(0, ry, rz);
      l.target.position.set(0, ry - 2.5, rz + 30);
      this.model.root.add(l, l.target);
      this.barLight = l;
    }
  }

  /** The cars near by that go somewhere, for the blur of their own motion (render/Post.js movers): friends, people of the place, the highways' and the police. */
  movingCars() {
    const L = (this._moving ||= []), c = this.renderer.camera.position; L.length = 0;
    const add = (x, y, z, fx, fz, w, h, l, v) => { if (Math.hypot(x - c.x, z - c.z) < 120 && Math.hypot(v.x, v.z) > 1.5) L.push({ x, y, z, fx, fz, w, h, l, vx: v.x, vy: v.y || 0, vz: v.z }); };
    const of = (p, q, spec, v) => { const H = spec?.hull?.[0]?.h, tall = (spec?.roofY || 1.8) / 2; if (H) add(p.x, p.y - (spec.cgHeight || 0.7) + (spec.raise || 0) + tall + 0.12, p.z, 2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y), H[0] + 0.12, tall, H[2] + 0.1, v); };
    for (const r of this.remotes.values()) if (r.state && r.model.root.visible) { const V = r.state.vel; of(r.model.root.position, r.model.root.quaternion, r.spec || r.model.spec, { x: V[0], y: V[1], z: V[2] }); }
    for (const r of this.rides?.all || []) if (r.mode !== 'asleep' && this.rideViews.get(r.id)?.model.root.visible) of(r.v.pos, r.v.quat, r.spec, r.v.vel);
    for (const u of this.highways?.pursuit?.units || []) if (!u.asleep) of(u.v.pos, u.v.quat, u.spec, u.v.vel);
    for (const k of this.highways?.traffic?.cars || []) { const s = Math.hypot(k.vx, k.vz); if (s > 1.5) add(k.x, k.y + 0.8, k.z, k.vx / s, k.vz / s, k.w + 0.1, 0.85, k.l + 0.1, { x: k.vx, z: k.vz }); }
    return L;
  }

  /**
   * What lights the air this frame (render/Beams.js): our lamps, and those of the cars near by with theirs on; how much there is in the air to light
   * up (the cold's ice crystals, rain, falling snow, a sandstorm; least on a clear warm night); and the sun, low through the trees.
   */
  lightAir(on) {
    const R = this.renderer, P = R.post; if (!P || !R.postOn) return;
    const A = P.air ||= { lamps: [], haze: 0.4, noise: null, sun: { dir: null, color: null, k: 0 } }, list = A.lamps; list.length = 0;
    // (in daylight a lamp's beam can't be told from the air round it)
    const shown = 0.1 + 0.9 * (R.dark || 0);
    const lampsOf = (model, spec, works, power, bar) => {
      const h = model.layout?.heads?.[0]; if (!h || !spec) return; const raise = spec.raise || 0, root = model.root, e = root.matrixWorld.elements; root.updateMatrixWorld();
      const at = (x, y, z, wide, reach, p, down) => {
        const n = Math.hypot(1, down), dy = -down / n, dz = 1 / n; list.push({ x: e[0] * x + e[4] * y + e[8] * z + e[12], y: e[1] * x + e[5] * y + e[9] * z + e[13], z: e[2] * x + e[6] * y + e[10] * z + e[14], dx: e[4] * dy + e[8] * dz, dy: e[5] * dy + e[9] * dz, dz: e[6] * dy + e[10] * dz, wide, reach, power: p });
      };
      for (const s of [0, 1]) if (works?.[s] !== false && works?.[s] !== 0) at((s ? -1 : 1) * h[0], h[1] + raise - spec.cgHeight, h[2] - (spec.cgZ || 0) + 0.05, 0.9, 85, power * 9 * shown, 0.02);
      if (bar && model.layout.roofY) at(0, model.layout.roofY + 0.2 + raise - spec.cgHeight, model.layout.roofZ[1] - (spec.cgZ || 0), 0.95, 105, power * 10 * shown, 0.05);
    };
    if (on) lampsOf(this.model, this.spec, this.vehicle.damage.lights, 1, !!this.barLight);
    const c = R.camera.position;
    for (const rv of this.remotes.values()) { const m = rv.model; if (m?.lightsOn && m.root.visible && m.root.position.distanceToSquared(c) < 130 * 130) lampsOf(m, rv.spec || m.spec, null, 1, false); }
    this.highways?.lampsNear?.(c, 130, (x, y, z, dx, dz) => list.push({ x, y, z, dx, dy: -0.02, dz, wide: 0.9, reach: 60, power: 5 * shown }));
    const M = this.world.regionDefAt?.(c.x, c.z)?.map || this.world.map, cold = (M.snowLine ?? 1e6) < -100 ? 0.32 : 0;
    A.haze = 0.07 + cold + Math.min(0.4, (R.fog?.density || 0) * 900) + this.stormK * (this.storm === 'rain' ? 0.5 : 1.1); A.noise = R.sky.uniforms.uNoise.value;
    const d = R.sky.sunDir; A.sun.dir = d; A.sun.color = R.sun.color; A.sun.k = R.moon ? 0 : clamp(R.sun.intensity / 3.2, 0, 1) * clamp((0.62 - d.y) / 0.5, 0, 1) * clamp((d.y + 0.03) / 0.06, 0, 1) * (0.55 + cold + 0.5 * this.stormK);
    // (the damp air of a rainforest, a map's `damp`: thicker in the morning and after rain; by moonlight too)
    const wet = (M.damp || 0) * (0.75 + 0.5 * (this.wetK || 0) + 0.6 * clamp(1 - Math.abs((this.hour ?? 12) - 7) / 2.2, 0, 1)), light = clamp(R.sun.intensity / 3.2, 0, 1.2), D = A.damp ||= { light: null, k: 0, low: 1.6, far: 75, ground: 0, sun: 0, sky: [0, 0, 0] };
    D.k = wet > 0 ? 0.0052 * wet * (1 + 0.6 * this.stormK) : 0; if (D.k > 0) { D.light = R.sun; D.ground = this.world.height(this.vehicle.pos.x, this.vehicle.pos.z); D.sun = (R.moon ? 0.7 : 0.8) * light; const s = (0.01 + 0.058 * (1 - (R.dark || 0))) * (0.6 + 0.4 * light); D.sky[0] = s * 0.9; D.sky[1] = s; D.sky[2] = s * 0.96; }
  }

  /**
   * A light bar fitted or taken off is a lamp more or fewer in the scene, and every lit material's shader is another one
   * for it. So the scene keeps the lamps it had (the new one out, or a dark one in the old one's place) until those for
   * its new count are compiled, a part of the scene at a time in the background: at most the bar lights up a moment late.
   */
  fitBarLight() {
    const has = !!this.barLight;
    if (this.barDrawn === has) return;
    const m = this.model, lamp = this.barLight || new THREE.SpotLight(0, 0);
    if (!has) m.root.add(lamp);
    lamp.visible = !has;
    this.renderer.warm(this.scene, undefined, () => idle(6), () => { lamp.visible = has; return () => { lamp.visible = !has; }; }).catch(() => {}).then(() => {
      if (this.model !== m) return;                   // (another truck or build since: it sees to its own)
      lamp.visible = has;
      if (!has) m.root.remove(lamp);
      this.barDrawn = has;
    });
  }

  /**
   * Fit a build (a 14-character code): a new truck in the same place, or at the station garage; with the load it
   * carries (this.cargo: game/Delivery.js). keep: the same truck rebuilt where it stands for a load going on or coming
   * off, its damage and its tyres' air as they were. mend: a truck fresh from the workshop; else what is broken stays broken, whatever
   * is fitted (parts for a race, or picked away from the station, were a free repair).
   */
  applyBuild(code, toGarage = false, keep = false, mend = false) {
    const old = this.vehicle;
    const pose = { x: old.pos.x, z: old.pos.z, yaw: Math.atan2(old.fwd.x, old.fwd.z) };
    this.spec = truckSpec(this.truckId, code, this.cargo);
    this.build = this.spec.buildCode;
    const v = this.vehicle = new Vehicle(this.spec);
    v.damage.setLevel(this.settings.damage);
    const D = old.damage, same = old.spec.id === this.spec.id;
    if (same && !mend) { v.damage = D; D.spec = this.spec; }
    if (keep) { v.psi = old.psi; v.psiTarget = old.psiTarget; }
    // (the box as its driver has it, and the lockers in as they were, where the build has them still)
    if (same && !v.dt.direct && !old.dt.auto) { v.dt.auto = false; if (old.dt.gear > 0) v.dt.selectGear?.(1, 0); }
    if (keep) { if (old.dt.lockRear) v.dt.setLocker('rear', true, 0); if (old.dt.lockFront) v.dt.setLocker('front', true, 0); if (old.dt.lockCentre) v.dt.setCentreLock(true, 0); }
    // (the range and the front axle as they were, when both trucks shift them: a road car drives as it's built)
    if (v.dt.t.low > 1 && old.dt.t.low > 1) v.dt.low = old.dt.low;
    if (v.dt.drive === '4wd' && old.dt.drive === '4wd') v.dt.fourWD = old.dt.fourWD;
    const was = this.model;
    this.scene.remove(was.root);
    this.model = modelFor(this.spec, this.truckId, this.paint, { mirrors: true, driver: this.driver, plate: this.plateFor(this.name, this.truckId) }); this.dress();
    this.model.setDirt(this.dirt); this.model.setDust(this.dust);
    this.scene.add(this.model.root);
    this.renderer.subject = this.model;
    this.model.lighten(); if (this.passenger) this.changePassenger(this.passenger);
    this.attachLights();
    // (and it looks it: its dents, its glass, its lamps and its flat tyres on the new model too)
    if (v.damage.dents.length) this.model.applyDents(v.damage.dents); v.damage.newDents.length = 0; this.dmgSeen = undefined; this.heard = null; this.glassGone = v.damage.glass >= 2;
    // (the new model takes up its shaders before the old one lets go of its own: let go first, the ones both draw with
    // (all of them, for the same truck with a load on) were thrown away and compiled again, the next frame waiting)
    this.fitBarLight();
    this.renderer.warm(this.model.root).catch(() => {});
    was.dispose();
    this.rope.mat.color.set(this.spec.winch.synthetic ? 0xd0571e : 0x2b2b28);
    if (toGarage) this.placeAtGarage(); else v.place(this.world, pose.x, pose.z, pose.yaw);
    this.carry = 0;
    if (this.net) this.net.warp++;
    if (keep) return;
    this.audio.setLocalEngine(this.spec).catch(() => {});
    // (kept without the tyres a world has lent it: repaired or fitted on Frostline, they came home with it for good)
    this.onBuild?.(this.truckId, ownBuild(this.world.map.id, this.truckId, this.build, this.settings.builds?.[this.truckId] || ''));
    this.hud.toast(`${this.spec.name}: ${buildSummary(this.spec, this.spec.build)}`, false, 5);
  }

  /** A load on the truck (game/Delivery.js: { m kg, kind, count }), or off it (null). */
  setCargo(c) {
    this.cargo = c && c.m > 0 ? { m: c.m, kind: c.kind, count: c.count || 1 } : null;
    this.applyBuild(this.build, false, true);
  }

  placeAtGarage() {
    const L = this.garageSpot;
    if (!L) { this.spawn(); return; }
    const c = Math.cos(L.yaw), s = Math.sin(L.yaw), lz = 14 + (this.net?.id ? ((this.net.id - 1) % 3) * 6 : 0);
    this.vehicle.place(this.world, L.x + lz * s, L.z + lz * c, L.yaw);
    this.cam.heading = null;
  }

  /** Close enough to the station's garage to have parts fitted there. */
  nearGarage(r = 24) {
    const L = this.garageSpot, p = this.vehicle.pos;
    return !!L && Math.hypot(p.x - L.x, p.z - L.z) < r;
  }

  /** The garage's 3D view made ahead, with this truck in it (ui/Garage.js prewarm: on the loading screen). */
  /** (On low graphics neither is: a graphics card short of room has a car's pictures once, and the page waits a moment the first time it opens.) */
  prewarmGarage() { if (this.quality() === 'low') return undefined; return this.garage?.prewarm?.({ truckId: this.truckId, code: this.build, paint: this.myColor, look: this.look }); }

  /** The dealer's likewise (ui/Showroom.js prewarm). */
  prewarmDealer() {
    if (!this.career || this.quality() === 'low') return Promise.resolve();
    return showroomFor(document.getElementById('showroom')).prewarm(this.truckId, this.settings.builds?.[this.truckId] || '', this.myColor, this.look)
      .catch((e) => console.warn('dealer view', e));
  }

  async openGarage() {
    this.events?.unfit(9, true);                       // (a race's or a delivery's parts off first: what it shows is your own build)
    if (!this.garage || this.garage.isOpen || !this.alone()) return;
    if (this.paused) this.togglePause(false);
    if (this.mapOpen) this.toggleMap();
    const here = this.nearGarage();
    if (here && this.repairAtGarage()) return;
    // broken down at the station: the workshop's mechanics come out and bring it in
    const S = this.stationSpot, p = this.vehicle.pos;
    if (!here && this.brokenDown && S && Math.hypot(p.x - S.x, p.z - S.z) < 200) { this.towToWorkshop(); return; }
    this.garageOpen = true;
    this.input.enabled = false;
    this.audio.setMuted('menu', true);
    this.closePage = () => this.garage.shut?.();
    const code = await this.garage.open({
      truckId: this.truckId, code: this.build, paint: this.myColor, career: this.career, nav: true, world: this.world.map.id, who: this.name, look: this.look, onLook: (c) => this.wear(c), onPaint: (c) => this.repaint(c),
      players: this.net?.connected ? { n: this.remotes.size + 1, max: this.net.maxPlayers || this.remotes.size + 1 } : null,
      fitLabel: here ? 'Fit these parts' : 'Fit at station',
      note: here ? '' : 'Fitting parts will take the truck back to the station garage.',
    });
    this.garageOpen = false; this.pageShut(); this.closePage = null;
    this.audio.setMuted('menu', false);
    this.input.enabled = !this.paused && !this.chatOpen;
    this.renderer.renderer.domElement.focus();
    // (away from the station: the tow truck takes it in, and what is broken is mended with the parts, for the bill)
    if (code && code !== this.build) { const bill = here ? null : this.takenIn(); this.applyBuild(code, !here, false, true); if (bill) this.hud.toast(bill, false, 6); }
    // the side bar: another screen
    const go = this.garage.navTo;
    if (go === 'races') this.openEvents();
    else if (go === 'map') { if (!this.mapOpen) this.toggleMap(); }
    else if (go === 'dealer') this.openDealer();
    else if (go === 'settings') this.togglePause(true);
  }

  /** What the station charges for a truck brought in to it from where it stands: the tow truck, when it is far, and the repairs. Said, or ''. */
  takenIn() {
    const G = this.garageSpot, p = this.vehicle.pos, D = this.vehicle.damage, C = this.career, far = G && Math.hypot(p.x - G.x, p.z - G.z) > 250;
    if (!C) return '';
    const tow = far ? C.charge(TOW_FEE, 'Tow truck to the station') : 0, mend = D.any ? C.charge(D.cost, 'Workshop repairs') : 0;
    return [tow && `Tow truck to the station: ${money(tow)}`, mend && `Repairs: ${money(mend)}`].filter(Boolean).join('. ');
  }

  /** A car's number plate here (null in a world without its own): the same to everyone who sees it. */
  plateFor(who, truckId) { return plateOf(`${who || 'Driver'} ${truckId}`, this.world.map.id); }

  /** The radio a station on (1) or back (-1), said, and kept (onLooks: main.js save). */
  turnRadio(by) { const R = this.audio.radio; if (!R || !this.settings.sound) { this.hud.hint('The radio needs the sound on (Esc, World and gameplay)', 2.5); return; } const s = R.step(by); this.audio.radioId = this.settings.radio = R.id; this.onLooks?.(); this.hud.hint(s ? `Radio: ${s.name} ${s.at}. ${s.about}` : 'Radio off', 2.5); this.onRadio?.(); }

  /** How far out trees are drawn in full, by the level; on 'low' and 'medium' less far from the drone high over them (up), which sees them all round and below with nothing in between. */
  treeRange(up = this.treesUp) { this.treesUp = up; const q = this.quality(); this.vegetation.setDetailRange(q === 'max' ? 720 : q === 'ultra' ? 440 : q === 'high' ? 340 : q === 'medium' ? (up ? 150 : 240) : up ? 100 : 150); }

  /** What our car wears over its paint (game/Stickers.js: kept for each car). */
  get look() { return cleanLook(this.settings.looks?.[this.truckId]); }
  /** It on (its sheet finer on the levels that have the room for it). */
  dress() { this.model.setLook(this.look, this.quality() === 'low' ? 1024 : 2048); }
  /** Another look, or another paint, picked in the garage: on at once, kept, and seen by friends. */
  wear(code) { (this.settings.looks ||= {})[this.truckId] = code; this.dress(); this.onLooks?.(); }
  repaint(hex) { this.paint = this.color = this.settings.paint = hex; this.model.setPaint(hex); this.onLooks?.(); }

  get myColor() { return '#' + new THREE.Color(this.paint).getHexString(); }

  /** The dealer: the showroom (ui/Showroom.js); buy a car, or swap to one you own (delivered to the station garage). */
  openDealer() {
    if (!this.career || this.dealerOpen || !this.alone()) return;
    const C = this.career;
    if (this.paused) this.togglePause(false);
    this.dealerOpen = true;
    this.input.enabled = false;
    this.audio.setMuted('menu', true);
    const S = showroomFor(document.getElementById('showroom'));
    this.closePage = () => S.close();
    S.open({
      title: this.dealerName || `${(this.mapName || 'Offroad').split(' ')[0]} Motors`, about: 'Drag to turn it round, scroll to come closer.',
      current: this.truckId, paint: this.myColor, builds: this.settings.builds || {}, looks: this.settings.looks || {},
      owns: (id) => C.ownsTruck(id),
      action: (id) => {
        const price = TRUCK_PRICES[id] ?? 0, name = TRUCKS[id].name;
        if (id === this.truckId) return { label: 'Driving it', enabled: false, note: `You have ${money(C.money)}.` };
        if (C.ownsTruck(id)) return { label: 'Drive this one', enabled: true, run: () => { S.close(); this.switchTruck(id); }, note: 'Yours: it waits at the station garage.' };
        if (!C.canAfford(price)) return { label: `Need ${money(price)}`, enabled: false, note: `You have ${money(C.money)}: survey beacons, win events and tow friends out to earn it.` };
        return { label: `Buy for ${money(price)}`, enabled: true, run: () => { if (C.buyTruck(id)) { this.hud.toast(`You bought the ${name}: it waits at the station garage`, false, 5); S.look(id); } }, note: `You have ${money(C.money)}.` };
      },
      onClose: () => { this.dealerOpen = false; this.pageShut(); this.closePage = null; this.audio.setMuted('menu', false); this.input.enabled = !this.paused && !this.chatOpen; this.renderer.renderer.domElement.focus(); },
    });
  }

  /** Drive another of your trucks: it is waiting at the station garage, with its last build. */
  async switchTruck(id) {
    if (!this.career?.ownsTruck(id) || id === this.truckId) return;
    this.switchingTo = id;
    if (!truckAsset(id) && MODEL_BODIES.has(id)) {
      // its model body first: megabytes, some seconds on a slow line, so say how far it has got
      const name = TRUCKS[id]?.name || 'truck';
      const say = () => { const p = truckAssetProgress(id); this.hud.hint(`Bringing the ${name} round${p != null ? `: ${Math.round(p * 100)}%` : '…'}`, 1); };
      say();
      const timer = setInterval(say, 300);
      await loadTruckAsset(id).finally(() => clearInterval(timer));
    }
    // (its pictures on the card before it stands there)
    const A = truckAsset(id);
    if (A) { const pics = new Set(); for (const p of [...A.parts, ...A.rim]) if (p.material) for (const k in p.material) if (p.material[k]?.isTexture) pics.add(p.material[k]); await warmTextures(this.renderer.renderer, pics, () => idle(6)).catch(() => {}); }
    if (this.switchingTo !== id) return;               // (another was picked meanwhile)
    this.switchingTo = null;
    if (this.delivery.carrying) this.delivery.drop();  // (the load stays with the truck it was on)
    // (the one left behind is brought in, and mended, for the bill: a swap and back was a free repair and a free tow)
    const bill = this.takenIn(); if (bill) this.hud.toast(`The ${TRUCKS[this.truckId]?.name || 'truck'} you leave: ${bill}`, false, 6);
    this.truckId = id;
    const own = this.settings.builds?.[id] || '', lent = lentBuild(this.world.map.id, id, own);
    this.applyBuild(lent, true, false, true);
    if (lent !== own) { this.onBuild?.(id, own || truckSpec(id).buildCode); this.sayLent(); }   // (its own build kept, not the lent tyres)
  }

  sayLent() { this.hud.toast(`The camp has lent your ${TRUCKS[this.truckId]?.name || 'car'} studded winter tyres for the ice`, false, 8); }

  /** The nearest building of a kind (in the open world, the station and its garage are each map's own). */
  nearest(type) {
    const p = this.vehicle?.pos || { x: 0, z: 0 };
    let best = null, bd = Infinity;
    for (const L of this.world.landmarks) {
      if (L.type !== type) continue;
      const d = Math.hypot(L.x - p.x, L.z - p.z);
      if (d < bd) { bd = d; best = L; }
    }
    return best;
  }
  get garageSpot() { return this.nearest('garage'); }
  get stationSpot() { return this.nearest('station'); }

  /**
   * How soon a map of the open world still to come should be built (world/WorldLoader.js, lower sooner): how far off
   * its square is, and more the further round it is from the way the camera looks.
   */
  regionScore(id) {
    const R = this.world.regionDef?.(id);
    if (!R) return Infinity;
    if (this.pendingTravel?.region === id) return -1e9;          // (a fast travel waits for it)
    const p = this.vehicle.pos, h = R.map.half ?? (R.map.size || 2048) / 2;
    const d = Math.max(0, Math.abs(R.at[0] - p.x) - h, Math.abs(R.at[1] - p.z) - h);
    const dir = this.renderer.camera.getWorldDirection(this._scoreDir || (this._scoreDir = new THREE.Vector3()));
    const tx = R.at[0] - p.x, tz = R.at[1] - p.z, cos = (tx * dir.x + tz * dir.z) / ((Math.hypot(tx, tz) || 1) * (Math.hypot(dir.x, dir.z) || 1));
    return d + (d > 0 ? (1 - cos) * 900 : 0);
  }

  /**
   * Where the truck starts, or is towed back to: its home (world/homes.js), or the nearest station's yard after the
   * first; or the yard `at` ({ x, z, yaw, name }: fast travel).
   */
  spawnPoint(first = false, at = null) {
    // (a bay of its own: one no other driver's truck is in, picked by the room's order of drivers)
    const SP = at || (!first && this.world.spawnNear?.(this.vehicle.pos)) || this.world.map.spawn, taken = [];
    for (const r of this.net?.remotes.values() || []) { const p = r.snaps.at(-1)?.s.p; if (p) taken.push([p[0], p[2]]); }
    for (const r of this.rides?.all || []) taken.push([r.x, r.z]);
    const bay = park(this.world, SP, this.net?.id ? this.net.id - 1 : 0, taken);
    return { x: bay.x, z: bay.z, yaw: SP.yaw, name: SP.name || this.world.map.station.name };
  }

  spawn(first = false, at = null) {
    const p = this.spawnPoint(first, at); this.inGear();
    if (this.boards) this.setBoards(null);
    this.vehicle.place(this.world, p.x, p.z, p.yaw);
    this.drySpots = [{ x: p.x, z: p.z, yaw: p.yaw }];
    this.stuckT = 0; this.boggedT = 0;
    if (this.helpOn) this.setHelp(false);
    this.vehicle.psiTarget = this.spec.tyre.psiStock || 30;      // the station's air line
    this.vehicle.setPressure(this.vehicle.psiTarget);
    this.carry = 0;
    if (this.net) this.net.warp++;
    if (!first) this.hud.toast(at ? `Fast travel: ${p.name}` : `Back at ${p.name}`, false, 3);
    this.cam.heading = null;
  }

  /** Out of neutral, where Ctrl once too often had left it (not where a shifter's own stick stands in neutral). */
  inGear() { const d = this.vehicle.dt; if (!d.auto && !d.direct && d.gear === 0 && !this.input.hShifter) d.selectGear(1, 0); }

  /** In neutral with the throttle down, and going nowhere: said what it is, and how to get out of it. */
  outOfGear(dt, ctrl) {
    const d = this.vehicle.dt, on = !d.auto && !d.direct && d.gear === 0 && ctrl.throttle > 0.4 && !this.paused && !this.pageOpen && !this.mapOpen && !this.scout?.on && Math.abs(this.vehicle.speed) < 1.5;
    this.idleT = on ? (this.idleT || 0) + dt : Math.min(0, this.idleT || 0); if (this.idleT < 0.6) return; this.idleT = -5;
    this.hud.hint(this.input.hShifter ? 'In neutral: put it in first' : this.input.device === 'wheel' ? 'In neutral: the right paddle for first gear' : 'In neutral: Shift for first gear, G for automatic', 4);
  }

  /**
   * R: back on the wheels where it lies ('flip'), or back to the last firm, dry ground it drove on ('dry'). With no
   * mode: flip when it is over on dry land, dry ground when it is in deep water or stuck.
   */
  recover(mode) {
    const v = this.vehicle; this.inGear();
    const over = v.up.y < 0.5, wet = v.flooded || v.waterDepth > 0.6;
    if (!mode) mode = over && !wet ? 'flip' : wet || this.isStuck ? 'dry' : 'flip';
    if (mode === 'flip') {
      if (v.vel.length() > 4 && v.up.y > 0.3) { this.hud.hint('Slow down to recover'); return; }
      v.rightSideUp(this.world);
      this.hud.hint('Back on your wheels');
    } else {
      const spot = this.lastDry();
      if (!spot) { this.spawn(); return; }
      v.place(this.world, spot.x, spot.z, spot.yaw);
      this.cam.heading = null;
      this.hud.hint('Back on dry ground', 2.5);
    }
    if (this.net) this.net.warp++;
    this.carry = 0;
    this.stuckT = 0; this.boggedT = 0;
    if (this.helpOn) this.setHelp(false);
  }

  /**
   * The tide (a map's `tide`, world/Tide.js): its clock the room's own (the server's), so the sea stands the same for
   * everyone in it; alone, this game's, which stops when the game does. A race can ask for a time of the tide to start on
   * (tideFor): the clock is put forward to it, and eases back to the room's once nobody is racing.
   */
  /** The clock of all that keeps its own time (the haul trucks, the shovel, the tide): the room's, or this game's own. */
  clockStep(dt) {
    this.ownT = (this.ownT ?? Date.now() / 1000) + dt; const E = this.events;
    this.world.setClock(this.clock = this.net && E?.serverNow ? E.serverNow() / 1000 : this.ownT);
  }

  /**
   * The mine's trucks (world/Haulers.js): solid, and they stop for nobody. One that runs into the truck shoves it along;
   * two blasts of the horn when it is in front of one, the rumble of the nearest, and a word the first time.
   */
  updateHaulers(dt) {
    const v = this.vehicle, A = this.world.haulersAt?.(v.pos.x, v.pos.z); this.audio.rumble?.(0); if (!A) return;
    const { H, cx, cz } = A, h = this.spec.hull[0].h, f = v.fwd, x = v.pos.x - cx, z = v.pos.z - cz;
    H.hit(this.clock, x, z, Math.atan2(f.x, f.z), h[2] + 0.1, h[0] + 0.05, v.pos.y, (nx, nz, deep, o, vx, vz) => {
      const push = Math.min(deep, 0.25); v.pos.x += nx * push; v.pos.z += nz * push; const into = (v.vel.x - vx) * nx + (v.vel.z - vz) * nz; if (into >= 0) return;
      v.vel.x -= 1.1 * into * nx; v.vel.z -= 1.1 * into * nz;
      if (into < -1.5 && this.clock - (this.struckT ?? -9) > 0.6) { this.struckT = this.clock; v.vel.y += 0.3; this.audio.strike('car', -into * 1.3); v.damage.hit({ x: clamp(-(nx * f.z - nz * f.x) * h[0], -h[0], h[0]), y: 0, z: clamp(-(nx * f.x + nz * f.z) * h[2], -h[2], h[2]) }, { x: 0, y: 0, z: 0 }, -into * 0.8, 'truck', v.time, 'haul truck'); }
    });
    const N = H.near(this.clock, x, z), cam = this.renderer.camera.position, far = Math.hypot(N.h.x + cx - cam.x, N.h.z + cz - cam.z); this.audio.rumble?.(Math.min(1, 14 / (far + 6)) * (0.55 + 0.45 * N.h.loaded), N.h.v);
    if (N.ahead && Math.abs(N.h.y - v.pos.y) < 8 && this.clock - (this.hootT ?? -9) > 7) { this.hootT = this.clock; this.audio.hooter(Math.min(1, 24 / (far + 8))); if (!this.toldHaul) { this.toldHaul = true; this.hud.hint('Haul truck: it will not stop. Get out of its way', 5); } }
  }

  tideStep(dt) {
    const T = this.world.tideOf ??= this.world.maps().map((m) => m.map.tide).find(Boolean) || false; if (!T) return;
    const E = this.events, shared = this.tideT = this.clock;
    if (!E?.racing && !E?.race && this.tideOff) this.tideOff -= Math.sign(this.tideOff) * Math.min(Math.abs(this.tideOff), 0.4 * dt);
    const t = shared + (this.tideOff || 0), now = this.tide = this.hud.tide = tideAt(T, t); this.world.setTide(now.level, t);
    // (told as it turns, and when it is coming in with the truck out on ground it covers)
    const v = this.vehicle, low = now.rising && this.world.water(v.pos.x, v.pos.z) > -1e8 && v.pos.y - v.spec.cgHeight < now.level + 0.35 && now.level < 1;
    if (this.tideWas !== undefined && this.tideWas !== now.rising) this.hud.hint(now.rising ? 'The tide has turned: it is coming in' : 'High water. It is going out again', 4);
    this.tideWas = now.rising; if (low && !this.toldTide) { this.toldTide = true; this.hud.hint(`The tide is coming in under you: high water in ${Math.ceil(now.next / 60)} min`, 4); } else if (!low) this.toldTide = false;
  }
  /** The clock put forward so the tide is at `phase` (0 low water, 0.5 high) when its clock reads `at` s. */
  tideFor(phase, at) { const P = this.world.tideOf?.period; if (!P) return; let o = ((phase - at / P) % 1 + 1) % 1; if (o > 0.5) o -= 1; this.tideOff = o * P; }

  /** The newest firm, dry place the truck drove that is clear of where it is now (and dry still: the tide may be over it). */
  lastDry() {
    const p = this.vehicle.pos;
    if (this.tide || this.floodK > 0) this.drySpots = this.drySpots.filter((s) => !(this.world.water(s.x, s.z) > this.world.height(s.x, s.z) + 0.25));
    for (let i = this.drySpots.length - 1; i >= 0; i--) {
      const sp = this.drySpots[i];
      const d = Math.hypot(sp.x - p.x, sp.z - p.z);
      if (d > 12 && d < 400) return sp;
    }
    // (none near by: somewhere clear and dry round about, rather than one from before it was carried here)
    return this.spotNear(p.x, p.z, 12) || this.drySpots[0] || null;
  }

  /** Remember where the truck drives on firm, dry ground (for 'back to dry ground'). */
  trackDry(dt) {
    const v = this.vehicle;
    this.dryT += dt;
    // (lava under the wheels: told at once; burnt out, brought back to the track: physics/Vehicle.js heatStep)
    if (v.heat > 0.06 && v.lavaNear < 6 && !this.toldHot) { this.toldHot = true; this.hud.hint('LAVA! Off it, now', 2.5); } else if (!(v.heat > 0.02)) this.toldHot = false;
    if (v.heat >= 1) { v.heat = 0; this.recover('dry'); v.damage.flat.fill(false); v.damage.version++; this.hud.hint('Burnt out. Back on the track, on new tyres', 4); return; }
    if (this.dryT < 1 || v.lavaNear < 5 || !v.settled || v.up.y < 0.92 || Math.abs(v.speed) < 1.2 || v.waterDepth > 0.02 || v.flooded) return;
    for (const w of v.wheels) if (w.water > 0.05 || (w.surf.sink > 0 && w.sink > 0.12)) return;
    this.dryT = 0;
    const last = this.drySpots[this.drySpots.length - 1];
    if (last && Math.hypot(last.x - v.pos.x, last.z - v.pos.z) < 6) return;
    this.drySpots.push({ x: v.pos.x, z: v.pos.z, yaw: Math.atan2(v.fwd.x, v.fwd.z) });
    if (this.drySpots.length > 40) this.drySpots.shift();
  }

  /** In trouble? Upside down, drowned, or wheels turning and going nowhere: show what helps. */
  checkStuck(dt, ctrl) {
    const v = this.vehicle;
    const over = v.up.y < 0.5, wet = v.flooded || v.waterDepth > 0.9;
    const D = v.damage, d = v.dt, sh = D.shafts;
    const drives = (l, r, locked) => (!sh[l] && !sh[r]) || (locked && !(sh[l] && sh[r]));
    const dead = D.seized || (!drives(2, 3, d.lockRear || d.autoLock) && !(d.fourWD && drives(0, 1, d.lockFront)));
    const pushing = (ctrl.throttle > 0.3 || ctrl.brake > 0.3) && Math.abs(v.speed) < 0.5;
    this.boggedT = pushing ? this.boggedT + dt : Math.max(0, this.boggedT - dt * 2);
    this.stuckT = over || wet || dead ? this.stuckT + dt : 0;
    // (sunk in deep snow, sand or mud it only digs itself in: told sooner)
    const bogged = this.boggedT > (this.inSoft() ? 3 : 7);
    this.isStuck = this.stuckT > 1.5 || bogged;
    this.stuckWhy = over ? 'over' : v.flooded ? 'flooded' : wet ? 'water' : dead ? 'broken' : bogged ? 'bogged' : '';
    if (this.helpOn) {
      this.helpMoveT = Math.abs(v.speed) > 3 ? this.helpMoveT + dt : 0;
      if (this.helpMoveT > 3) this.setHelp(false, 'Rolling again: tow call over');
    }
  }

  /** T: ask the friends in the room for a tow (they see where you are), or stop asking. */
  callHelp() {
    if (this.helpOn) { this.setHelp(false, 'Tow call cancelled'); return; }
    const friends = [...this.remotes.values()].some((r) => r.state);
    if (!this.net?.connected || !friends) {
      this.hud.hint(this.net?.connected
        ? 'Nobody else in this room yet: send your friends the invite link (Esc). Meanwhile R gets you to dry ground, F winches to a tree (or the spare, buried)'
        : 'Driving alone: R gets you back to dry ground, F winches to a tree (or the spare, buried), Backspace goes back to the station', 6);
      return;
    }
    this.setHelp(true);
  }

  setHelp(on, msg) {
    if (this.helpOn === on) return;
    this.helpOn = on; this.helpMoveT = 0;
    if (on) this.hud.toast('Tow called: your friends see where you are. They hook you with F and winch you out with E', false, 7);
    else if (msg) this.hud.hint(msg, 2.5);
  }

  /**
   * What the truck has that isn't in yet, for a climb or a bog it's stuck on: 4WD, low range, its lockers (a UAZ, say,
   * with open diffs and high range, goes nowhere on a steep muddy pitch it walks up in low).
   */
  unstickTip(d) {
    const has = [d.drive === '4wd' && !d.fourWD && '4WD (4)', d.t.low > 1 && !d.low && 'low range (L)',
      ((d.diffs.rear === 'locker' && !d.lockRear) || (d.diffs.front === 'locker' && !d.lockFront)) && 'the lockers (X)'].filter(Boolean);
    return has.length ? `Try ${has.length > 1 ? has.slice(0, -1).join(', ') + ' and ' + has.at(-1) : has[0]}, and rock it back and forth. ` : '';
  }

  /** The stuck panel: shown while in trouble or waiting for a tow. */
  updateStuckPanel() {
    const el = this.stuckEl;
    if (!el) return;
    // (not in a run: there R puts you back at the last checkpoint, and the run's panel says so)
    const show = (this.isStuck || this.helpOn) && !this.paused && !this.garageOpen && !this.mapOpen && !this.events?.racing;
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const v = this.vehicle, W = v.winch, $ = (id) => document.getElementById(id);
    const titles = { over: 'Upside down', flooded: 'Engine flooded', water: 'In deep water', broken: 'Broken down', bogged: 'Stuck?' };
    const title = this.helpOn ? 'Waiting for a tow' : titles[this.stuckWhy] || 'Stuck?';
    if ($('st-title').textContent !== title) $('st-title').textContent = title;
    $('st-flip').classList.toggle('hidden', !(v.up.y < 0.5));
    $('st-air').classList.toggle('hidden', !(this.stuckWhy === 'bogged' && this.inSoft()));
    $('st-dry').classList.toggle('hidden', this.stuckWhy === 'broken');             // (moving it won't mend it)
    // R does whichever suits: flip where it lies on dry land, otherwise back to dry ground
    const rFlips = v.up.y < 0.5 && !(v.flooded || v.waterDepth > 0.6);
    const flipHtml = `${rFlips ? '<b>R</b> ' : ''}Flip upright here`, dryHtml = `${rFlips ? '' : '<b>R</b> '}Back to dry ground`;
    if ($('st-flip').innerHTML !== flipHtml) $('st-flip').innerHTML = flipHtml;
    if ($('st-dry').innerHTML !== dryHtml) $('st-dry').innerHTML = dryHtml;
    const friends = [...this.remotes.values()].some((r) => r.state);
    $('st-call').classList.toggle('hidden', !(this.net?.connected && friends));
    const call = this.helpOn ? '<b>T</b> Cancel the tow call' : '<b>T</b> Call friends for a tow';
    if ($('st-call').innerHTML !== call) $('st-call').innerHTML = call;
    const D = v.damage;
    const puller = v.pulls.find((p) => !p.anchorMe);
    const tip = W.attached ? 'Hold E to winch in (and give it a little throttle)'
      : puller ? `${puller.by} is winching you out: stay off the pedals and steer, or give it a little throttle to help`
      : v.flooded ? 'Once the intake is out of the water the engine starts again'
      : this.stuckWhy === 'water' && Math.hypot(v.current.x, v.current.z) > 0.8 ? 'The river is carrying the truck off: hook a tree on the bank with the winch (F, then hold E), or R back to dry ground'
      : this.stuckWhy === 'broken' ? (D.seized ? 'The engine is seized: it won\'t turn over. Backspace calls the tow truck, which takes it into the station workshop to be mended (you pay the bill). Or friends can tow you there (F to hook)' : 'A broken axle shaft: try 4WD (4) or the lockers (X). Backspace: the tow truck takes it to the station workshop to be mended')
        : (this.inSoft() ? 'Dig it out and let the tyres down: wide and soft, they float where hard ones dig. ' : '') + this.unstickTip(v.dt) + (!this.boards && this.stuckWhy !== 'water' && v.wheels.some((w) => w.surf.sink > 0) ? 'Dig out and lay the recovery boards (K), then ease out onto them. ' : '')
          + 'Or winch out: point the bumper at a tree or a friend, F to hook, hold E (with neither in reach, F buries the spare wheel as an anchor: firm ground holds it, soft mud doesn\'t)';
    if ($('st-tip').textContent !== tip) $('st-tip').textContent = tip;
    const home = `<b>&#9003;</b> ${this.stuckWhy === 'broken' ? 'Tow to the workshop' : 'Back to the station'}`;
    if ($('st-station').innerHTML !== home) $('st-station').innerHTML = home;
  }

  applySettings(now = false) {
    const s = this.settings;
    this.renderer.setTime(s.hour);
    const cast = () => {
      this.terrain.shadows = s.shadows;
      this.vegetation.setShadows(s.shadows);
      this.tea?.setShadows(s.shadows);
      this.rocks.setShadows(s.shadows);
    };
    // (at once as the game is made; later once their shaders are ready: Renderer.switchShadows)
    if (now) { this.renderer.setShadows(s.shadows); cast(); }
    else this.renderer.switchShadows(s.shadows, () => idle(6)).then((done) => { if (done) cast(); }).catch(() => {});
    this.audio.setEnabled(s.sound);
    this.applyQuality();
  }

  /**
   * The weather, 'clear' or 'rain': the rain comes on over some ten seconds and eases off as slowly, the ground wets
   * and dries after it (frame); in a room it is everyone's (share: to the room; a friend's change comes back through
   * onNet). now: as it has been for a while (a room's weather on joining it). onWeather: the pause menu's.
   */
  setWeather(w, share = true, now = false) {
    this.weather = w === 'rain' ? 'rain' : 'clear';
    if (now) { this.stormK = this.weather === 'rain' ? 1 : 0; this.rainK = this.storm === 'rain' ? this.stormK : 0; this.wetK = Math.max(this.rainK, this.soaked.wet); this.pondK = Math.max(this.rainK, this.soaked.pond); }
    if (share) this.net?.send({ t: 'weather', w: this.weather });
    this.onWeather?.(this.weather);
  }

  /** The air in the rain: a low grey sky, the sun all but hidden, the haze thicker, the colours duller. */
  rainAir(a) {
    const k = this.stormK;
    if (k <= 0) return a;
    const o = Object.assign(this._air ||= {}, a);
    if (this.storm !== 'rain') {
      // (snow driving: two hundred metres to see, the light coming from everywhere; sand: less, and the colour of it)
      const S = this.storm === 'snow' ? { fog: 0.0105, cover: 0.02, sun: 0.22, sat: 0.9 } : this.storm === 'ash' ? { fog: 0.0115, cover: 0.12, sun: 0.22, sat: 0.62 } : { fog: 0.0135, cover: 0.3, sun: 0.4, sat: 0.95 };
      for (const q of ['fog', 'cover', 'sun', 'sat']) o[q] = a[q] + (S[q] * (q === 'sun' || q === 'sat' ? a[q] : 1) - a[q]) * k;
      o.haze = this.storm === 'sand' ? k : a.haze || 0;
      return o;
    }
    o.fog = a.fog + (Math.max(a.fog * 2, 0.0018) - a.fog) * k;
    o.cover = a.cover + (Math.min(a.cover, 0.04) - a.cover) * k;
    o.sun = a.sun * (1 - 0.72 * k);
    o.sat = a.sat * (1 - 0.2 * k);
    return o;
  }

  // ---------------------------------------------------------------- actions
  actions() {
    const I = this.input, v = this.vehicle, d = v.dt, sp = v.speed;
    // (the builder has its keys to itself: ui/Builder.js)
    if (this.building) { I.pressed.clear(); return; }
    // the horn, for as long as it is held
    { const on = !this.chatOpen && !this.paused && !this.pageOpen && I.any('KeyO'); if (on !== !!this.hooting) { this.hooting = on; this.audio.horn(on); } }
    // voice chat: V joins it, then mutes and unmutes (push-to-talk: talk while it's held), paused or not
    if (this.voicePanel) {
      const V = this.voice;
      if (V.joined && V.mode === 'ptt') { V.setPtt(!this.chatOpen && I.any('KeyV') || this.voicePanel.btnHeld); I.consume('voice'); }
      else if (I.consume('voice') && !this.chatOpen) this.voicePanel.key();
    }
    if (I.consume('perf')) this.showPerf(!this.meter?.on);
    // (the Esc that shut a page is that page's: it doesn't open the pause menu as well)
    if (performance.now() - (this.shutAt ?? -1e9) < 250) I.consume('pause');
    // a page has the keys to itself: M opened the map under the garage, Backspace there had the truck towed
    if (this.helpOpen) { if (I.consume('pause') || I.consume('help')) this.onHelp?.(); I.pressed.clear(); return; }
    if (this.garageOpen || this.dealerOpen || this.eventsOpen || this.logOpen) { if (I.consume('pause')) this.closePage?.(); I.pressed.clear(); return; }
    if (I.consume('pause')) { if (this.chatOpen) this.closeChat(); else if (this.mapOpen) this.toggleMap(); else this.togglePause(); }
    if (this.paused) return;
    // a controller steering as a gamepad might be a wheel the browser took for an Xbox pad: say how to make it one
    if (I.device === 'gamepad' && !this.padHinted) { this.padHinted = true; this.hud.hint('Using a steering wheel? Calibrate it in the pause menu (Esc): its whole turn becomes the whole lock', 6); }
    if (this.mapOpen) { if (I.consume('map')) this.toggleMap(); return; }
    // (the line lost its place to a click on what was said: Enter goes back to it, and nothing typed drives)
    if (this.chatOpen) { if (I.consume('chat')) this.chat.input.focus(); I.pressed.clear(); return; }
    if (I.consume('chat') && this.net?.connected) this.openChat();
    if (I.consume('map')) this.toggleMap();
    if (I.consume('modes')) this.openEvents();
    if (I.consume('logbook')) { this.openLogbook(); return; }
    if (I.consume('help')) this.onHelp?.();
    if (I.consume('photo') && this.photo.enter()) { I.pressed.clear(); return; }
    if (I.consume('replay')) { if (this.replay.enter()) { I.pressed.clear(); return; } if (this.film.length <= 4) this.hud.hint('Nothing to replay yet: drive a little first', 2.5); }
    if (I.consume('camera')) this.hud.hint(`Camera: ${this.cam.next()}`, 1.2);
    if (I.consume('radio')) this.turnRadio(1); if (I.consume('radioBack')) this.turnRadio(-1);
    if (I.consume('lights')) { this.lightsOn = !this.lightsOn; this.hud.hint(this.lightsOn ? 'Headlights on' : 'Headlights off', 1.2); }
    if (I.consume('range')) {
      if (!(d.t.low > 1)) this.hud.hint(d.electric ? 'No low range: the motors crawl as slowly as you like' : 'No low range on this transfer case');
      else if (d.setRange(!d.low, sp)) this.hud.hint(d.low ? 'Transfer case: LOW range' : 'Transfer case: HIGH range');
      else this.hud.hint('Stop (or nearly) to change range');
    }
    if (I.consume('4wd')) {
      if (d.drive === 'rwd') this.hud.hint('Rear-wheel drive: no front axle to engage');
      else if (d.drive === 'awd') {
        // an all-wheel drive: always on; a lockable centre diff locks and frees instead
        if (!d.t.centreLock) this.hud.hint('All-wheel drive: always on, the centre diff shares the drive by itself');
        else if (d.setCentreLock(!d.lockCentre, sp)) this.hud.hint(d.lockCentre ? 'Centre diff locked' : 'Centre diff free');
        else this.hud.hint('Too fast to lock the centre diff');
      } else if (d.setFourWD(!d.fourWD, sp)) this.hud.hint(d.fourWD ? '4WD engaged' : '2WD (rear)');
      else this.hud.hint('Too fast to engage 4WD');
    }
    if (I.consume('locks')) {
      // cycle through what is fitted: open -> rear -> front + rear -> open
      const F = d.diffs.front === 'locker', Rr = d.diffs.rear === 'locker';
      if (!F && !Rr) this.hud.hint(d.diffs.rear === 'auto' ? 'Mechanical locking rear diff: it locks by itself when a wheel spins' : d.diffs.rear === 'lsd' ? 'Limited-slip rear diff: it works by itself. Lockers: see the garage (U)' : 'No lockers fitted: open diffs. See the garage (U)', 3);
      else {
        const next = !d.lockRear ? [false, true] : !d.lockFront && F ? [true, true] : [false, false];
        if (next[1] && Math.abs(sp) > 8) this.hud.hint('Too fast to lock the diffs');
        else {
          d.setLocker('front', next[0], sp); d.setLocker('rear', next[1], sp);
          this.hud.hint(next[0] ? 'Front and rear lockers in' : next[1] ? 'Rear locker in' : 'Lockers out: diffs open');
        }
      }
    }
    if (I.consume('air')) this.cyclePressure();
    if (I.consume('garage')) this.openGarage();
    if (I.consume('sway')) { v.swayDisconnected = !v.swayDisconnected; this.hud.hint(v.swayDisconnected ? 'Front anti-roll bar disconnected: more articulation, more lean' : 'Anti-roll bar connected'); }
    if (I.consume('gearMode')) {
      if (d.direct) this.hud.hint('One gear: nothing to shift');
      else { d.auto = !d.auto; if (!d.auto && d.gear <= 0) d.selectGear(1, sp); this.hud.hint(d.auto ? 'Automatic' : 'Manual: Shift up, Ctrl down (or the wheel\'s paddles)'); }
    }
    // a steering wheel's paddles shift (an automatic box goes to manual for them, as a paddle-shift automatic does), and
    // its H-pattern shifter puts the box in the gear its stick is in
    const paddle = I.consume('paddleUp') ? 1 : I.consume('paddleDown') ? -1 : 0, gate = I.consume('gate');
    if ((paddle || gate) && d.direct) this.hud.hint('One gear: nothing to shift');
    else if ((paddle || gate) && d.auto) { d.auto = false; this.hud.hint(gate ? 'Manual: the shifter picks the gear (G for automatic)' : 'Manual: the paddles shift (G for automatic)', 2.5); }
    if (!d.auto) {
      if (I.consume('shiftUp') || paddle > 0) d.selectGear(d.gear + 1 > d.t.gears.length ? d.gear : d.gear + 1, sp);
      if (I.consume('shiftDown') || paddle < 0) { if (!d.selectGear(d.gear - 1, sp)) this.hud.hint('Stop to select reverse'); }
      if (gate) {
        const want = I.gate < 0 ? -1 : Math.min(I.gate, d.t.gears.length);
        if (!d.selectGear(want, sp)) this.hud.hint(want < 0 ? 'Stop to select reverse' : 'Stop before you take it out of reverse');
      }
    }
    if (I.consume('spare')) this.fitSpare();
    if (I.consume('boards')) this.toggleBoards();
    if (I.consume('event') && !this.rescues.press()) this.events.press();
    if (I.consume('hook')) this.toggleHook();
    // (in a run: R back to the last checkpoint, Backspace restarts it)
    if (I.consume('recover')) { if (!this.events.resetToCheckpoint()) this.recover(); }
    if (I.consume('tow')) this.callHelp();
    if (I.consume('respawn')) { if (!(this.events.racing && this.events.restart())) this.towHome(); }
  }

  /** Whether it stands sunk in soft ground: there a shovel and softer tyres are what help. */
  inSoft() {
    const W = this.world;
    // (by the holes in the ground, not the tyres' own weight in it: hung up on its belly its wheels turn free in theirs)
    return this.vehicle.wheels.filter(({ hub: { x, z }, sink }) => W.surfaceAt(x, z).sink > 0 && (sink > 0.07 || W.terrain(x, z) - W.height(x, z) > 0.07)).length >= 2;
  }

  /**
   * The stuck panel's button: dig it out and let its tyres down as far as the wheels allow. The holes its wheels have spun
   * are filled in again under them and it stands on top (soft tyres alone did not get one out of its own holes; dug out, on
   * the least air, every truck drove away from snow six times as loose as it packs).
   */
  digOutSoft() {
    const v = this.vehicle, W = this.world, min = Math.min(v.psiTarget, this.spec.tyre.minPsi || 14), yaw = Math.atan2(v.fwd.x, v.fwd.z);
    if (Math.abs(v.speed) > 1.5) { this.hud.hint('Let it come to a stop first'); return; }
    for (const w of v.wheels) W.fill(w.hub.x, w.hub.z, 1.1, 1);
    W.fill(v.pos.x, v.pos.z, 1.6, 1);
    v.place(W, v.pos.x, v.pos.z, yaw);
    v.psiTarget = min; v.setPressure(min);
    if (this.net) this.net.warp++;
    this.carry = 0; this.boggedT = 0; this.stuckT = 0;
    this.hud.hint(`Dug out, tyres at ${min} psi: ease away and keep rolling`, 4);
  }

  /** P: next tyre pressure. Down any time (stopped); up only with onboard air or at the station. */
  cyclePressure() {
    if (this.isStuck && this.stuckWhy === 'bogged' && this.inSoft() && !this.events?.racing) { this.digOutSoft(); return; }
    const v = this.vehicle, t = this.spec.tyre, top = t.psiStock || 30, min = t.minPsi || 14;
    // road pressure, two thirds (trail), two fifths (rock and sand), as low as the wheels allow
    const steps = [...new Set([top, Math.round(top * 2 / 3), Math.max(min, Math.round(top * 0.4)), min])];
    const cur = v.psiTarget;
    let next = steps.find((p) => p < cur - 0.5);
    if (next === undefined) next = top;
    if (next > v.psi && !t.compressor && !v.airSupply) {
      this.hud.hint(`No compressor: air back up at the station (Backspace), or fit onboard air in the garage. ${Math.round(v.psi)} psi`, 4);
      return;
    }
    if (next < v.psi && Math.abs(v.speed) > 2.5) { this.hud.hint('Stop to air down'); return; }
    v.psiTarget = next;
    this.hud.hint(next < v.psi ? `Airing down to ${next} psi` : `Airing up to ${next} psi`, 2.5);
  }

  /** A page over the game that isn't the pause menu: the truck waits on its brake behind it. */
  get pageOpen() { return !!(this.garageOpen || this.dealerOpen || this.eventsOpen || this.logOpen || this.helpOpen); }
  /** One page at a time: what is open closes for the next one (two at once, N and U pressed together, and the one below could not be closed any more). False: it stays (the garage asks about parts not fitted). */
  alone() { if (this.helpOpen) this.onHelp?.(); if (this.pageOpen) this.closePage?.(); return !this.pageOpen; }
  get helpOpen() { return !document.getElementById('help')?.classList.contains('hidden'); }
  /** Out of whatever page is on top (a gamepad's B). */
  back() { if (this.helpOpen) this.onHelp?.(); else if (this.closePage) this.closePage(); else if (this.mapOpen) this.toggleMap(); else if (this.paused) this.togglePause(false); }
  /** A page has just been shut (by Esc, it may be: that key is spent). */
  pageShut() { this.shutAt = performance.now(); }

  togglePause(force) {
    this.paused = force ?? !this.paused;
    document.getElementById('menu').classList.toggle('hidden', !this.paused);
    this.input.enabled = !this.paused && !this.chatOpen;
    if (this.paused) document.getElementById('resume').focus({ preventScroll: true }); else this.renderer.renderer.domElement.focus();
    this.audio.setMuted('pause', this.paused);           // paused, all quiet
    this.onPause?.(this.paused);
  }

  toggleMap() {
    this.mapOpen = !this.mapOpen;
    if (this.mapOpen) this.worldMap.open(); else this.worldMap.close();
    this.input.enabled = !this.paused && !this.chatOpen && !this.mapOpen;
    this.touch?.show(!this.mapOpen);
    if (!this.mapOpen) this.renderer.renderer.domElement.focus();
  }

  openChat() { this.chat.open(); }

  closeChat() { this.chat.close(); }

  /** The layout changed here: the room gets it (a moment after the last change: building is many small steps). */
  shareLayout(L) {
    if (!this.net?.connected) return;
    clearTimeout(this.layoutT);
    // (with the rev it was made from, where the server keeps count: made on an older map than the room's, it comes back to be put onto it)
    this.layoutT = setTimeout(() => { const n = this.net; n?.send({ t: 'layout', code: encodeLayout({ ...this.builder.layout, map: this.world.map.id }), ...(n.layoutRev === null ? {} : { base: n.layoutRev }) }); }, 700);
  }

  /**
   * The connection to the server lost: back into the room by itself, tried again and again further apart (a server
   * restart drops everyone; the room is made again by its code), the truck going on where it is meanwhile.
   */
  async reconnect() {
    if (this.reconnecting || !this.net) return;
    this.reconnecting = true;
    this.hud.toast('Lost the connection to the server: reconnecting...', true, 6);
    for (let k = 0; ; k++) {
      await new Promise((r) => setTimeout(r, Math.min(30000, 1000 * 2 ** k)));
      try {
        const w = await this.net.reconnect();
        for (const id of w.beacons || []) if (!this.found.has(id)) { this.found.add(id); this.landmarks.setFound(id, true); }
        for (const k2 of w.broken || []) this.world.breakKey(k2, 0, 1, 0, true);
        // (a server started again knows nothing of the room: what was found and knocked down, told it)
        if (!w.beacons?.length && !w.broken?.length) this.net.send({ t: 'had', beacons: [...this.found], broken: (this.world.brokenKeys?.() || []).slice(0, 6000) });
        // (with our seat kept, a race we were in is still ours; else it is gone with the old connection: a run under way goes on as our own)
        if (!(w.race && this.events.race?.id === w.race.id && w.race.racers.some((r) => r.id === this.net.id))) { this.events.race = null; this.events.welcome(w.race); }
        if (this.net.layoutRev !== null) { const L = w.layout ? decodeLayout(w.layout) : null; if (!w.layout) this.builder.agreed = []; this.builder.meet(L?.props || []); }
        else if (w.layout) this.takeLayout({ code: w.layout });
        else if (this.builder?.layout?.props?.length) this.shareLayout(this.builder.layout);
        if (w.weather) this.setWeather(w.weather, false, true); else if (this.weather !== 'clear') this.net.send({ t: 'weather', w: this.weather });
        this.dmgSentObj = null;                          // (our dents told again)
        this.voice?.rejoined();
        this.hud.toast(`Back in room ${this.net.room}`, false, 4);
        this.chat.system(`Reconnected to room ${this.net.room}`);
        break;
      } catch {
        if (k === 4) this.hud.toast('Still no connection to the server: trying again (or reload the page to rejoin)', true, 8);
      }
    }
    this.reconnecting = false;
  }

  /** A friend's layout (or the room's, joining): the same props here. */
  takeLayout(m, by) {
    const L = m.code ? decodeLayout(m.code) : { name: '', props: [] };
    if (!L || (L.map && L.map !== this.world.map.id)) return;
    // (a server that keeps count: what we are changing meanwhile goes onto it, game/Together.js; an older one: theirs in place of ours)
    if (Number.isInteger(m.rev)) this.builder.meet(L.props, m.stale || m.id === this.net?.id ? undefined : L.name, !m.stale && m.id === this.net?.id); else if (m.id !== this.net?.id) this.builder.load(L, false);
    if (by && m.id !== this.net?.id) this.hud.hint(`${by} is building: the map changed`, 2.5);
  }

  /** The room's map on joining it: ours is put by, and theirs drawn (none there yet and nobody here: ours is the room's). */
  joinLayout(w, alone) {
    const L = w.layout && decodeLayout(w.layout), B = this.builder, fits = L && (!L.map || L.map === this.world.map.id);
    B.agreed = fits ? L.props : [];
    if (fits) B.borrow(L, 'before a room', false); else if (alone && B.layout.props.length && !this.net.public) this.shareLayout(B.layout);
  }

  /** What a friend said, in a bubble over their truck for a few seconds. */
  showBubble(rv, text) {
    this.dropBubble(rv);
    const c = bubbleCanvas(text);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    b.renderOrder = 6;
    b.userData.w = c.width / 50; b.userData.h = c.height / 50;         // (m, at the name tag's scale)
    rv.model.root.add(b);
    rv.bubble = b; rv.bubbleT = Math.min(10, 4 + text.length * 0.08);
  }

  dropBubble(rv) {
    if (!rv.bubble) return;
    rv.model.root.remove(rv.bubble); rv.bubble.material.map.dispose(); rv.bubble.material.dispose();
    rv.bubble = null;
  }

  // ---------------------------------------------------------------- winch
  fairleadWorld(out) {
    const f = this.vehicle.winch.fairlead, v = this.vehicle;
    return out.set(f.x, f.y, f.z).applyQuaternion(this._q.set(v.quat.x, v.quat.y, v.quat.z, v.quat.w)).add(this._v2.set(v.pos.x, v.pos.y, v.pos.z));
  }

  /** The trucks the winch can be hooked to: friends', and that of somebody who called for help (core/Rescues.js). */
  towees() { const R = this.rescues?.towee; return R ? [...this.remotes.values(), R] : [...this.remotes.values()]; }
  towee(id) { return this.remotes.get(id) || (this.rescues?.towee?.id === id ? this.rescues.towee : null); }

  toggleHook() {
    const v = this.vehicle, W = v.winch;
    if (W.attached) {
      const dug = W.kind === 'ground';
      v.detachWinch(); this.setAnchor(null);
      this.hud.hint(dug ? 'Dug the spare wheel back up and put it back on the truck' : 'Winch unhooked');
      return;
    }
    const F = this.fairleadWorld(this._v.clone()), f = v.fwd;
    let best = null, bd = Infinity;
    // a friend's truck, whichever the bumper points at (within ~85 degrees) and is near; or a tree, or the spare dug in (game/Anchor.js)
    const consider = (x, y, z, cand) => {
      const dx = x - F.x, dz = z - F.z, d = Math.hypot(dx, dz);
      if (d < 1 || d > W.maxLen - 1) return;
      const cos = (dx * f.x + dz * f.z) / (d * Math.hypot(f.x, f.z));
      if (cos < 0.1) return;
      const score = d * (1 + 2.5 * (1 - cos));
      if (score < bd) { bd = score; best = cand; }
    };
    for (const r of this.towees()) {
      if (!r.state) continue;
      // their nearer recovery point, front or rear
      let hook = null, p = null, pd = Infinity;
      for (const h of this.hookPoints(r.spec)) {
        const q = h.clone().applyQuaternion(r.model.root.quaternion).add(r.model.root.position), d = q.distanceTo(F);
        if (d < pd) { pd = d; hook = h; p = q; }
      }
      consider(p.x, p.y, p.z, { kind: 'truck', id: r.id, local: hook, x: p.x, y: p.y, z: p.z, name: `${r.name}'s ${r.spec.name}` });
    }
    const H = best ? null : pickHook(this.world, F.x, F.z, f.x, f.z, W.maxLen, v.spec.tyre, this.world.wet || 0, v.mass);
    if (H?.tree) best = { kind: 'tree', x: H.tree.x, y: H.tree.y + 0.9, z: H.tree.z, name: 'a tree' };
    if (!best) {
      // (no tree or friend to pull it straight: the spare wheel buried as an anchor, on the firmest ground ahead in reach)
      const a = H?.dig;
      if (!a) { this.hud.hint(`Nothing to hook within ${W.maxLen} m ahead, and only rock, tarmac or water to dig an anchor in: point the bumper at a tree or a friend`); return; }
      if (v.attachWinch('ground', new THREE.Vector3(a.x, a.y + 0.05, a.z), null, null, a.hold)) {
        this.setAnchor(a); this.hookName = 'the buried spare';
        const t = a.hold / 9810, weak = a.hold < 0.6 * v.mass * 9.81;
        this.hud.hint(`No good tree ahead: the spare wheel buried ${Math.round(a.dist)} m ahead in the ${a.name} as an anchor. It holds about ${t.toFixed(1)} t${weak ? ': soft ground, it may plough out' : ''}. Hold E to winch in, F to dig it up`, 6);
      }
      return;
    }
    const ok = best.kind === 'tree'
      ? v.attachWinch('tree', new THREE.Vector3(best.x, best.y, best.z))
      : v.attachWinch('truck', new THREE.Vector3(best.x, best.y, best.z), best.id, best.local);
    if (ok) { this.hookName = best.name; this.hud.hint(`Hooked to ${best.name}. Hold E to winch in, Q to pay out, F to unhook`, 4); }
  }

  /**
   * How loud the rivers near the truck are (the audio's riverK and roarK, 0 to 1), a few times a second: the running
   * water about it, out to 40 m, as fast as the world's current has it (world/World.js flow), each spot the louder the
   * faster it runs (as the square of its speed: 2 m/s is as loud as it gets) and the quieter the farther off; fast
   * shallow riffles and rapids roar.
   */
  hearRiver(dt) {
    if ((this.riverT = (this.riverT || 0) - dt) > 0 || !this.world.flow) return;
    this.riverT = 0.25;
    const p = this.vehicle.pos, o = this._riverO ??= { x: 0, z: 0 };
    let k = 0, roar = 0;
    for (const r of [0, 8, 20, 40]) for (let a = 0; a < (r ? 8 : 1); a++) {
      const sp = this.world.flow(p.x + r * Math.cos(a * Math.PI / 4), p.z + r * Math.sin(a * Math.PI / 4), o);
      if (!(sp > 0)) continue;
      const near = 1 / (1 + r / 8);
      k = Math.max(k, Math.min(1, (sp / 2) ** 2) * near);
      roar = Math.max(roar, clamp((sp - 2) / 1.2, 0, 1) * near);
    }
    // (and a waterfall: render/Falls.js)
    const R = this.world.regionAt?.(p.x, p.z), F = R && this.world.view?.viewOf?.(R.id)?.falls; if (F) { const f = F.loud(p.x - R.cx, p.z - R.cz); k = Math.max(k, Math.sqrt(f)); roar = Math.max(roar, f * 1.2); }
    this.audio.riverK = k; this.audio.roarK = Math.min(1.2, roar);
  }

  /** The spare buried as a winch anchor (game/Anchor.js pickAnchor's), shown dug in; or none. */
  setAnchor(a) {
    this.anchor = a;
    this.anchorView.set(a, this.vehicle.pos.x, this.vehicle.pos.z);
  }

  /** A truck's recovery points, front and rear, in its CG frame. */
  hookPoints(spec) {
    const b = spec.hull[0], y = b.c[1] - b.h[1] + 0.12 - spec.cgHeight, z0 = spec.cgZ || 0;
    return [new THREE.Vector3(0, y, b.c[2] + b.h[2] + 0.05 - z0), new THREE.Vector3(0, y, b.c[2] - b.h[2] - 0.05 - z0)];
  }

  // ---------------------------------------------------------------- remote players
  /** A friend seen for the first time: where they are, when that's far off (they may have started at another home). */
  meet(id, rv, s) {
    this.met.add(id);
    const p = this.vehicle.pos, far = Math.hypot(s.pos[0] - p.x, s.pos[2] - p.z);
    if (far < 300) return;
    const R = this.world.regionDefAt?.(s.pos[0], s.pos[2]);
    this.hud.toast(`${rv.name} is ${(far / 1000).toFixed(1)} km away${R ? ` in ${R.map.name}` : ''}: M, then T, to fast travel to them`, false, 8);
  }

  remoteView(r) {
    let rv = this.remotes.get(r.id);
    const s = r.view;
    // (a truck with a model body: the built-in one stands in while it loads, then the truck is built again)
    const style = truckSpec(s.truck).style, modelReady = !!truckAsset(style);
    if (MODEL_BODIES.has(style) && !modelReady) loadTruckAsset(style);
    const load = s.load || '';
    if (!rv || rv.truckId !== s.truck || rv.cfg !== s.cfg || rv.load !== load || rv.model.modelBody !== modelReady) {
      const was = rv?.model;
      // (a friend's load: in their bed, and their truck balanced as theirs is: game/Jobs.js)
      const spec = truckSpec(s.truck, s.cfg || undefined, cargoOf(load));
      const color = MATE_COLORS[r.id % MATE_COLORS.length];
      const who = driverId(s.driver);
      rv = { id: r.id, name: r.name, truckId: s.truck, cfg: s.cfg, load, spec, model: modelFor(spec, s.truck, s.paint, { driver: who, plate: this.plateFor(r.name, s.truck) }), color, paint: s.paint, look: s.look || '', driver: who }; rv.model.setLook(rv.look);
      rv.tag = nameTag(r.name, color);
      rv.model.root.add(rv.tag);
      rv.tag.position.set(0, spec.roofY + spec.raise - spec.cgHeight + 0.5, 0);
      // (its shaders compiled in the background before it is shown: drawn at once, a friend's truck coming into the room
      // held the game up while the graphics card compiled the ones its model has that ours hasn't. The truck it
      // replaces (the same friend's, fitted or loaded differently) stands until then, and lets go of its own shaders
      // only after: most are the new one's too)
      const root = rv.model.root;
      root.visible = false;
      this.scene.add(root);
      const seated = driverAssets(who) ? Promise.resolve() : this.seatMate(rv, who);
      seated.then(() => this.readyTruck(root)).then(() => rv.model.lighten()).finally(() => {
        root.visible = true;
        if (was) { this.scene.remove(was.root); was.dispose(); }
      });
      const key = `${spec.id}:${spec.buildCode}:${load}`;
      if (!this.sphereCache.has(key)) this.sphereCache.set(key, new Vehicle(spec).hullSpheres);
      rv.spheres = this.sphereCache.get(key);
      this.remotes.set(r.id, rv);
    }
    if (rv.look !== (s.look || '')) { rv.look = s.look || ''; rv.model.setLook(rv.look); }
    if (rv.paint !== s.paint) { rv.model.setPaint(s.paint); rv.paint = s.paint; }
    if (rv.driver !== driverId(s.driver)) this.seatMate(rv, driverId(s.driver));
    rv.name = r.name;
    return rv;
  }

  /** A truck on its way in: its shaders, then its pictures a few at a time (all at once, by the first frame it showed in, was 50 MB and more). Settles when it can be shown. */
  async readyTruck(root) {
    await this.renderer.warm(root).catch(() => {});
    await warmTextures(this.renderer.renderer, root, () => idle(6)).catch((e) => console.warn('truck pictures', e));
  }

  /**
   * Somebody new at a wheel (their model loaded): in the seat unseen, their shaders and pictures made ready in the background, and then
   * there. Put there and drawn at once, the next picture waited for the graphics card to build what they are drawn with (skin, hair, cloth: half a
   * dozen shaders, a second or so each on a laptop with Windows): the game stood still as a driver of the place got into their truck, or
   * came along the track.
   */
  async takeSeat(model, who) {
    model.setDriver(who);
    const d = model.driver; if (!d) return;
    d.waiting = true; d.group.visible = false;
    await this.readyTruck(d.group);
    d.waiting = false; d.group.visible = true;
  }

  /** Somebody of the place at the wheel of their truck (their look: game/Looks.js), once they are made, or 'nobody'; whoever sat there is let go of. */
  seatRider(rv, who) {
    const turn = (rv.turn = (rv.turn || 0) + 1), was = rv.sat; rv.driver = who; rv.sat = null;
    if (who === 'nobody') rv.model.setDriver(who);
    else loadDriverAssets(who).then((A) => { if (rv.turn !== turn) { if (A) dropLook(who); return; } rv.sat = A ? who : null; this.takeSeat(rv.model, who); });
    if (was) { if (who !== 'nobody') rv.model.setDriver('nobody'); dropLook(was); }
  }

  /** A friend's driver at the wheel of their truck, once the model has come. */
  async seatMate(rv, who) {
    rv.driver = who;
    await loadDriverAssets(who);
    if (rv.driver === who) await this.takeSeat(rv.model, who);
  }

  /** Another driver at our wheel (game/Drivers.js): in the seat once the model has come. */
  async changeDriver(id) {
    this.driver = driverId(id);
    await loadDriverAssets(this.driver);
    if (this.driver !== driverId(id)) return;                          // (another was picked meanwhile)
    await this.takeSeat(this.model, this.driver); if (this.passenger === this.driver) this.changePassenger(null);
  }

  /** Who sits beside you (game/Drivers.js), or nobody (null): there once their model has come and is ready to be drawn; again in each new car. */
  async changePassenger(id) {
    const who = (this.passenger = id && id !== this.driver ? id : null), m = this.model; if (!who) { m.setPassenger(null); return; }
    if (!(await loadDriverAssets(who)) || this.passenger !== who || this.model !== m) return;
    m.setPassenger(who); const p = m.passenger; if (!p) return; p.waiting = true; p.group.visible = false; await this.readyTruck(p.group); p.waiting = false; p.group.visible = true;
  }

  /**
   * The ground in your hands: the gamepad rumbles (the heavy motor with the shake of the ground, mud judder and hits,
   * the light one with the buzz of the surface and the steering's kick), an Android phone buzzes over rough ground and
   * on hits, and the camera trembles (most from the seat). Browsers can't drive a wheel's force feedback motor, so a
   * steering wheel only shows the kick in the cab.
   */
  feelGround(dt) {
    const f = this.vehicle.feel, on = this.settings.rumble !== false;
    const hit = Math.max(f.bump, Math.min(1, this.vehicle.impact / 4));
    const seat = !this.cam.orbit;                                                  // (a camera on the body)
    this.cam.jitter = on ? (f.texture * 0.0035 + Math.min(1, f.rough) * 0.012 + f.judder * 0.006) * (seat ? 1 : 0.4) : 0;
    if (!on) return;
    this.rumbleIn = (this.rumbleIn || 0) - dt;
    const strong = clamp(Math.min(1, f.rough) * 0.55 + f.judder * 0.5 + hit, 0, 1);
    const weak = clamp(f.texture * 0.55 + Math.abs(f.kick) / 12, 0, 1);
    if (this.rumbleIn <= 0 && (strong > 0.05 || weak > 0.06)) {
      this.input.rumble(strong, weak, 110);
      this.rumbleIn = 0.08;
    }
    // phones (Android: on/off only): short buzzes, closer together the rougher it gets, and a long one on a hit
    if (this.input.device === 'touch' && navigator.vibrate) {
      this.buzzIn = (this.buzzIn || 0) - dt;
      const amt = Math.min(1, f.rough) * 0.7 + f.judder * 0.5 + f.texture * 0.25;
      if (hit > 0.35 && this.buzzIn < 0.1) { navigator.vibrate(Math.round(30 + hit * 50)); this.buzzIn = 0.25; }
      else if (amt > 0.25 && this.buzzIn <= 0) { navigator.vibrate(Math.round(8 + amt * 14)); this.buzzIn = 0.45 - amt * 0.3; }
    }
  }

  // ---------------------------------------------------------------- damage (physics/Damage.js)
  /** What broke this frame: messages, dents, glass, lamps, flat tyres; steam from the radiator, smoke from the engine. */
  damageFrame(dt) {
    const v = this.vehicle, D = v.damage, m = this.model;
    for (const msg of D.messages) this.hud.toast(msg.text, msg.kind === 'bad', msg.kind === 'bad' ? 7 : 4);
    D.messages.length = 0;
    if (D.newDents.length) { m.applyDents(D.newDents); D.newDents.length = 0; }
    if (D.version !== this.dmgSeen) {
      if (D.glass >= 2 && !this.glassGone) this.shatter(m.root, this.spec);
      const lit = D.lights[0] + D.lights[1], G = this.heard || (this.heard = { glass: D.glass, lit });
      if (D.glass >= 2 && G.glass < 2) this.audio.glass(2); else if (D.glass >= 0.35 && G.glass < 0.35) this.audio.glass(1);
      if (lit < G.lit) this.audio.glass(0.5);
      G.glass = D.glass; G.lit = lit;
      this.glassGone = D.glass >= 2;
      m.setDamage(D.glass, D.lights, D.flat, D.toe);
      this.dmgSeen = D.version;
    }
    const steam = D.radiator > 0 && D.coolant > 0.02 ? (D.temp > 112 ? 2 : 1) : D.temp > 112 ? 2 : 0;
    this.damageFx(dt, m.root, this.spec, steam, 1 - D.engine, 'me');
    // tell the room (rarely: when something changes, and now and then for anyone who joined since)
    if (this.net?.connected) {
      this.dmgSendT = (this.dmgSendT || 0) - dt;
      if (D !== this.dmgSentObj || D.version !== this.dmgSentV) {
        this.net.send({ t: 'damage', d: D.summary() });
        this.dmgSentObj = D; this.dmgSentV = D.version;
      }
    }
  }

  /** Steam (1 leaking, 2 boiling) from the grille, smoke (engine wear 0..1) from under the bonnet. */
  damageFx(dt, root, spec, steam, smoke, key) {
    const fx = this.fxT || (this.fxT = {});
    fx[key] = (fx[key] || 0) - dt;
    if (fx[key] > 0 || (!steam && smoke < 0.3)) return;
    const raise = spec.raise || 0, p = this._fxP || (this._fxP = new THREE.Vector3());
    p.set((Math.random() - 0.5) * 0.5, raise - spec.cgHeight + 1.12, spec.noseZ - (spec.cgZ || 0) - 0.3).applyQuaternion(root.quaternion).add(root.position);
    const r = () => (Math.random() - 0.5) * 0.4;
    if (steam) this.effects.spawn(p.x, p.y, p.z, r(), 0.9 + Math.random() * 0.6, r(), steam > 1 ? 0.5 : 0.32, 1.8, [0.9, 0.92, 0.94], steam > 1 ? 0.5 : 0.28, 1.4, 0.9, -0.5);
    if (smoke >= 0.3) this.effects.spawn(p.x, p.y + 0.1, p.z - 0.3, r(), 0.7 + Math.random() * 0.4, r(), 0.4, 2.4, [0.16, 0.16, 0.16], 0.3 + smoke * 0.3, 1.2, 0.9, -0.3);
    fx[key] = steam > 1 ? 0.035 : steam ? 0.09 : 0.12;
  }

  /**
   * The brakes hot (physics/Vehicle.js brakeHeat): the discs glow, pads cooked past where they fade smoke at the wheels,
   * and the driver is told once a descent, when they have lost a tenth of their grip, what a driver does about it.
   */
  hotBrakes(dt, m) {
    const v = this.vehicle;
    let fade = 1;
    this.brakeSmokeT = (this.brakeSmokeT || 0) - dt;
    const puff = this.brakeSmokeT <= 0;
    if (puff) this.brakeSmokeT = 0.07;
    for (let i = 0; i < 4; i++) {
      const w = v.wheels[i], b = v.brakes[i >> 1], over = w.brakeT - b.pads.from;
      if (!b.drum) m.setBrakeHeat(i, w.brakeT);
      if (over <= 0) continue;
      fade = Math.min(fade, v.brakeFade(i));
      // (the hotter, the more of it: a wisp as they start to go, a stream off pads half gone)
      if (puff && over > 40 && Math.random() < over / 250) {
        const r = () => (Math.random() - 0.5) * 0.3;
        this.effects.spawn(w.hub.x + r(), w.hub.y + 0.1, w.hub.z + r(), v.vel.x * 0.4 + r(), 0.5 + Math.random() * 0.4, v.vel.z * 0.4 + r(), 0.2, 1.6, [0.62, 0.63, 0.66], Math.min(0.3, 0.08 + over / 1200), 1.5, 1.2, -0.35);
      }
    }
    if (fade < 0.9 && !this.hotBrakesHinted) {
      this.hotBrakesHinted = true;
      this.hud.hint(v.dt.electric ? 'Hot brakes: they are fading. Ease off early and let the motors slow you, and give them air to cool'
        : 'Hot brakes: they are fading. Change down a gear or two and let the engine hold you back, and give them air to cool', 6);
    } else if (fade > 0.99) this.hotBrakesHinted = false;
  }

  /** The side and back windows go: a shower of little cubes of toughened glass. */
  shatter(root, spec) {
    const p = new THREE.Vector3(0, (spec.raise || 0) - spec.cgHeight + spec.roofY - 0.35, spec.cabZ - (spec.cgZ || 0) - 0.4).applyQuaternion(root.quaternion).add(root.position);
    for (let k = 0; k < 80; k++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.5;
      this.effects.spawn(p.x + (Math.random() - 0.5) * 1.4, p.y + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 1.6,
        Math.cos(a) * sp, 0.5 + Math.random() * 1.5, Math.sin(a) * sp, 0.012 + Math.random() * 0.012, 1.6 + Math.random() * 1.2, [0.7, 0.82, 0.84], 0.9, 0, 0.3, 9.81, KIND.SHARD);
    }
  }

  /** Backspace: the tow truck takes us back to the station (a fee when it has a long way to come). */
  /** Broken down: a seized engine, or no wheel left that drives. It won't go anywhere under its own power. */
  get brokenDown() { return this.vehicle.damage.seized || this.stuckWhy === 'broken'; }

  /** The tow truck takes a broken-down truck into the station workshop, and the mechanics mend it (for the bill). */
  towToWorkshop() {
    const G = this.garageSpot, p = this.vehicle.pos, v = this.vehicle;
    const far = G && Math.hypot(p.x - G.x, p.z - G.z) > 150;
    if (v.winch.attached) v.detachWinch();
    if (this.helpOn) this.setHelp(false);
    this.placeAtGarage();
    if (this.net) this.net.warp++;
    this.carry = 0; this.stuckT = 0; this.boggedT = 0;
    const fee = far && this.career ? this.career.charge(TOW_FEE, 'Tow truck to the station workshop') : 0;
    this.hud.toast(`Towed into the station workshop${fee ? `: ${money(fee)}` : ''}`, false, 4);
    this.repairAtGarage();
  }

  towHome() {
    // (the tow truck takes the truck, not its load: sent for half way, it took both on to the yard the load was bound for)
    if (this.delivery?.carrying && !this.events?.racing) {
      if (!(performance.now() - (this.towAsked ?? -1e9) < 5000)) { this.towAsked = performance.now(); this.hud.hint('The tow truck won\'t take the load: press again to leave it here and be towed', 5); return; }
      this.towAsked = undefined; this.delivery.drop();
    }
    if (this.events?.racing) this.events.giveUp('Towed off the course: the run is over');
    if (this.brokenDown) { this.towToWorkshop(); return; }
    const S = this.stationSpot, p = this.vehicle.pos;
    const far = S && Math.hypot(p.x - S.x, p.z - S.z) > 250;
    this.spawn();
    if (far && this.career) this.hud.toast(`Tow truck to the station: ${money(this.career.charge(TOW_FEE, 'Tow truck to the station'))}`, false, 4);
  }

  /** Y: fit the spare in place of a flat tyre (stopped). */
  fitSpare() {
    const v = this.vehicle, D = v.damage, i = D.flat.findIndex(Boolean);
    if (i < 0) { this.hud.hint(D.spare ? 'No flat tyre: the spare stays on its carrier' : 'No flat tyre (and the spare is used)'); return; }
    if (!D.spare) { this.hud.hint('No spare left: drive gently to the station garage, or call a tow (T)', 4); return; }
    if (Math.abs(v.speed) > 0.5) { this.hud.hint('Stop to change the tyre'); return; }
    D.fitSpare(i);
  }

  /**
   * K: stuck, dig out under the truck and lay the recovery boards under the wheels that are in deepest (game/Boards.js),
   * ahead of them (behind them in reverse), to drive out on; with them down and the truck by them, pick them up.
   */
  toggleBoards() {
    const v = this.vehicle;
    if (this.boards) {
      const d = Math.hypot(this.boards.x - v.pos.x, this.boards.z - v.pos.z);
      if (d > 25) { this.hud.hint(`The boards are ${Math.round(d)} m back: stop by them to pick them up`, 3); return; }
      if (Math.abs(v.speed) > 2) { this.hud.hint('Stop to pick up the boards'); return; }
      this.setBoards(null);
      this.hud.hint('Boards back on the truck', 2);
      return;
    }
    if (Math.abs(v.speed) > 1) { this.hud.hint('Stop to dig out and lay the boards'); return; }
    if (v.up.y < 0.7 || !v.wheels.some((w) => w.contact)) { this.hud.hint('Get the truck back on its wheels first (R)'); return; }
    if (v.waterDepth > 0.5) { this.hud.hint('Too deep in the water to lay the boards'); return; }
    const pair = stuckPair(v), back = v.dt.gear < 0, dug = digOut(v, this.world, back);
    this.setBoards(layBoards(v, this.world, back, pair));
    const low = v.dt.t.low > 1 && !v.dt.low ? ' in low range (L)' : '';
    this.hud.hint(`${dug > 0.1 ? 'Dug out round the tyres and under the truck, and the' : 'The'} boards ${back ? 'behind' : 'in front of'} the ${pair} wheels: drive ${back ? 'back onto' : 'onto'} them steadily${low}, without spinning the wheels. K picks them up after`, 6);
  }

  /** Put the boards down (a list from game/Boards.js), or take them up (null). */
  setBoards(list) {
    this.boards = list ? { list, x: list.reduce((s, b) => s + b.x, 0) / list.length, z: list.reduce((s, b) => s + b.z, 0) / list.length } : null;
    this.world.setBoards?.(list || []);
    this.boardsView.set(list);
    document.getElementById('m-boards')?.classList.toggle('hidden', !list);
  }

  /** At the station garage: everything mended (dents, glass, radiator, engine, springs, shafts, tyres, the spare). */
  repairAtGarage() {
    const D = this.vehicle.damage;
    if (!D.any) return false;
    const bill = D.cost;
    const paid = this.career ? this.career.charge(bill, 'Workshop repairs') : 0;
    this.applyBuild(this.build, false, false, true);
    this.hud.toast(this.career
      ? `Repaired at the station workshop: ${money(paid)}${this.career.money < 0 ? ' (on credit: you owe the workshop)' : ''}`
      : `Repaired at the station workshop (parts and labour about ${money(bill)})`, false, 6);
    return true;
  }

  /** What presses the grass flat: our wheels on the ground and our friends' trucks. */
  grassPush() {
    const out = this._push || (this._push = []);
    out.length = 0;
    const v = this.vehicle, r = v.spec.tyre.radius; out.body = bellyOf(v, this._belly || (this._belly = {}));
    for (const w of v.wheels) if (w.contact) out.push({ x: w.hub.x, z: w.hub.z, r: r * 1.4, cx: w.cx, cz: w.cz, hx: w.headX, hz: w.headZ, R: r, half: v.tyre.footW * 0.5 });
    for (const rv of this.remotes.values()) {
      if (out.length >= 6) break;
      if (rv.state) out.push({ x: rv.model.root.position.x, z: rv.model.root.position.z, r: 2.2 });
    }
    return out;
  }

  /** A friend's dents, glass, lamps, flat tyres, steam and smoke (their summary, physics/Damage.js). */
  remoteDamage(rv, dm, dt) {
    if (!dm) return;
    if (dm.v !== rv.dmgV || dm.n !== rv.dentN) {
      if (rv.dentN !== undefined && dm.n < rv.dentN) { rv.cfg = null; rv.dmgV = undefined; rv.dentN = undefined; return; }  // repaired: a fresh truck
      const fresh = Math.min(dm.d.length, dm.n - (rv.dentN || 0));
      if (fresh > 0) rv.model.applyDents(dm.d.slice(-fresh).map((a) => ({ p: a.slice(0, 3), d: a.slice(3, 6), depth: a[6], r: a[7] })));
      if (dm.g >= 2 && !rv.glassGone) this.shatter(rv.model.root, rv.spec);
      rv.glassGone = dm.g >= 2;
      rv.model.setDamage(dm.g, [dm.l & 1, (dm.l >> 1) & 1], [0, 1, 2, 3].map((i) => (dm.f >> i) & 1), dm.t);
      rv.dmgV = dm.v; rv.dentN = dm.n;
    }
    this.damageFx(dt, rv.model.root, rv.spec, dm.s, dm.k, `r${rv.id}`);
  }

  updateRemotes(dt) {
    const others = [], pulls = [], W0 = this.vehicle.winch;
    const live = new Set();
    if (this.net) {
      for (const r of this.net.remotes.values()) {
        const s = this.net.sample(r);
        if (!s) continue;
        live.add(r.id);
        // (one friend's truck that can't be made or drawn is left out, not the whole picture: tried again now and then)
        if (r.badT > 0) { r.badT -= dt; continue; }
        let rv; try { rv = this.remoteView(r); } catch (e) { console.error(`${r.name}'s truck`, e); r.badT = 10; continue; }
        rv.state = s;
        if (!this.met.has(r.id)) this.meet(r.id, rv, s);
        const root = rv.model.root;
        // (drawn going on as it was going, eased onto where its states put it: a late state's correction, or an early
        // one's, taken out and let die away over a few frames instead of seen as a jump; a respawn or a big jump snaps)
        if (!rv.disp || rv.warp !== s.warp || s.stale) { rv.disp = [...s.pos]; rv.err = [0, 0, 0]; rv.warp = s.warp; }
        else {
          const e = rv.err, d = rv.disp, f = Math.exp(-dt / 0.15);
          for (let i = 0; i < 3; i++) e[i] = (d[i] + s.vel[i] * dt - s.pos[i]) * f;
          if (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] > 16) e.fill(0);
          for (let i = 0; i < 3; i++) d[i] = s.pos[i] + e[i];
        }
        root.position.set(rv.disp[0], rv.disp[1], rv.disp[2]);
        root.quaternion.set(s.quat[0], s.quat[1], s.quat[2], s.quat[3]);
        rv.model.updateWheels(s.wh, dt);
        rv.model.setLights(!!s.lights);
        rv.model.setBrake(!!s.brk);
        rv.model.setReverse(s.vel[0] * (2 * (s.quat[0] * s.quat[2] + s.quat[3] * s.quat[1])) + s.vel[2] * (1 - 2 * (s.quat[0] * s.quat[0] + s.quat[1] * s.quat[1])) < -0.3);
        const dist = root.position.distanceTo(this.renderer.camera.position);
        rv.tag.visible = dist < 450;
        rv.model.detailAt(dist);
        if (rv.model.driver) rv.model.driver.group.visible = dist < 90 && !rv.model.driver.waiting;      // (too small to see further off: not posed)
        rv.tag.scale.set(3.2 * Math.max(1, dist / 30), 0.8 * Math.max(1, dist / 30), 1);
        if (rv.bubble) {
          const k = Math.max(1, dist / 24), B = rv.bubble.userData;
          rv.bubbleT -= dt;
          rv.bubble.scale.set(B.w * k, B.h * k, 1);
          rv.bubble.position.set(0, rv.tag.position.y + (0.45 + B.h * 0.5) * k, 0);
          rv.bubble.material.opacity = clamp(rv.bubbleT / 0.6, 0, 1);
          rv.bubble.visible = rv.tag.visible;
          if (rv.bubbleT <= 0) this.dropBubble(rv);
        }
        // (their line has gone: the truck stands where it was last seen, with nobody to move it, and is driven through)
        if (rv.away !== !!r.away) { rv.away = !!r.away; rv.tag.material.opacity = rv.away ? 0.45 : 1; }
        if (!rv.away) others.push({ pos: root.position, quat: root.quaternion, vel: this._v.set(s.vel[0], s.vel[1], s.vel[2]).clone(), spheres: rv.spheres });
        // their winch on us: pulled toward their fairlead (if they called for a tow, we are their anchor). We see their
        // truck and their rope a moment late (net.lead): both brought on to now, as they go, the rope's pull is worked
        // out here from where our truck is (physics/Vehicle.js)
        const w = s.winch;
        if (w && w.to === this.net.id && !rv.away) {
          const lead = this.net.leadOf(r), vel = new THREE.Vector3(...s.vel);
          const target = new THREE.Vector3(...w.f).applyQuaternion(root.quaternion).add(root.position).addScaledVector(vel, lead);
          const len = Math.max(0.6, (s.winchLen || w.len) + (s.winchRate || 0) * lead);
          // (a rope pulls no further than it is long: one still hooked to where we were, before a respawn or a fast travel, yanked us after it across the map)
          if (target.distanceTo(this.vehicle.pos) < len + 12) pulls.push({ local: new THREE.Vector3(...w.a), target, targetVel: vel, len, rope: rv.spec.winch, tension: w.ten, anchorMe: !!s.help, by: rv.name });
        }
        // a friend calling for a tow
        if (s.help && !rv.help) {
          const d = root.position.distanceTo(this.vehicle.pos), dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
          const a = Math.atan2(root.position.x - this.vehicle.pos.x, -(root.position.z - this.vehicle.pos.z));
          const dir = dirs[(Math.round(a / (Math.PI / 4)) + 8) % 8];
          this.hud.toast(`${r.name} needs a tow! ${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'} ${dir} (red ! on the compass)`, true, 8);
          this.audio.chirp?.();
        }
        // (towed is moved: hooked up and pulled some way, not hooked and let go again)
        if (rv.help && W0.attached && W0.kind === 'truck' && W0.target === rv.id) { rv.towFrom ||= root.position.clone(); if (rv.towFrom.distanceTo(root.position) > 3) rv.towedAt = performance.now(); } else if (!rv.help) rv.towFrom = null;
        if (rv.help && !s.help && rv.towedAt && performance.now() - rv.towedAt < 20000 && this.career
          && performance.now() - (rv.rewardAt || -1e9) > 180000) {
          rv.rewardAt = performance.now();
          this.career.add(RESCUE_FEE, `Towed ${rv.name} out`);
          this.feats.did('rescue');
          this.hud.toast(`You towed ${rv.name} out: ${money(RESCUE_FEE)} recovery fee`, false, 5);
        }
        rv.help = !!s.help;
        this.remoteDamage(rv, r.dmg, dt);
        this.remoteRuts(rv);
        this.remoteEffects(rv, s, dt);
        this.remoteSoil(rv, s, dt);
      }
    }
    for (const [id, rv] of this.remotes) {
      if (live.has(id)) continue;
      this.dropBubble(rv); this.scene.remove(rv.model.root); rv.model.dispose(); this.remotes.delete(id);
      if (this.vehicle.winch.target === id) { this.vehicle.detachWinch(); this.hud.hint('Winch line dropped'); }
    }
    this.vehicle.others = others;
    this.vehicle.pulls = pulls;
  }

  /** The animals: what they notice of the trucks, how they live, and those in a truck's way. */
  updateWild(dt) {
    const L = this.wildlife; if (!L) return;
    const about = this.trucksAbout(), d = this.vehicle.dt; about.forEach((t, i) => { t.own = i === 0; t.horn = i === 0 && this.hooting; t.loud = i === 0 && !!d.running && d.rpm > 0.72 * (this.spec.engine?.redline || 6000); });
    this.timed('the animals', () => L.update(dt, { trucks: [...about, ...(this.rides?.all.map((r) => this.rides.body(r)) || [])], eyes: this.eyes().map((e) => (Array.isArray(e) ? e : [e.x, e.z])), hour: this.settings.hour, sky: this.weather === 'rain' ? 'rain' : 'clear' }));
    const v = this.vehicle, h = this.spec.hull[0].h, m = this.spec.mass, f = v.fwd;
    L.meet(v.pos.x, v.pos.z, Math.atan2(f.x, f.z), h[2] + 0.1, h[0] + 0.05, (nx, nz, deep, kg, a) => {
      // (a body as heavy as the truck: it gives way as much as the truck does, and neither bounces)
      v.pos.x += nx * deep; v.pos.z += nz * deep; const into = v.vel.x * nx + v.vel.z * nz + Math.sin(a.yaw) * a.v * -nx + Math.cos(a.yaw) * a.v * -nz; if (into >= 0 || kg < 60) return;
      const j = -1.05 * into * kg / (kg + m); v.vel.x += nx * j; v.vel.z += nz * j; if (into < -1.5) this.audio.strike('beast', -into); if (into < -3 && kg > 500) { this.wildlife.wild.ask(a, 3, { lean: { '#warn': 4, '#charge': 5, '#guard': 2 } }); }
    });
  }
  /** Where on the truck (its own frame, m from its middle) animal a's head comes against it. */
  ramAt(v, a) { const h = this.spec.hull[0].h, dx = a.x + (this.wildlife.region.cx) - v.pos.x, dz = a.z + this.wildlife.region.cz - v.pos.z, f = v.fwd, u = dx * f.x + dz * f.z, w = dx * f.z - dz * f.x; return { x: clamp(w, -h[0], h[0]), y: 0.5, z: clamp(u, -h[2], h[2]) }; }
  /** An elephant that meant it: a shove that slides a truck, and rocks it. */
  rammed(a, t) {
    if (!t.own) return; const v = this.vehicle, m = this.spec.mass, kg = a.K.kg * a.size ** 3, k = Math.min(3.4, 5.2 * kg / (kg + m)), s = Math.sin(a.yaw), c = Math.cos(a.yaw), side = s * v.fwd.z - c * v.fwd.x;
    v.vel.x += s * k; v.vel.z += c * k; v.vel.y += 0.5; v.angVel.x += v.fwd.x * side * -0.9; v.angVel.z += v.fwd.z * side * -0.9; this.audio.strike('beast', 7); v.damage.hit({ x: 0, y: 0, z: 0, ...this.ramAt(v, a) }, { x: 0, y: 0, z: 0 }, k * 2.2, 'ram', v.time, 'animal'); this.hud?.toast?.('You were asked to move.');
  }

  /** The people of the world: about what they are at (render/People.js), and of the trucks about them. */
  updatePeople(dt) {
    if (!this.people) return;
    const about = [...this.trucksAbout(), ...this.rides.all.map((r) => this.rides.body(r))], now = Object.assign((this._now ||= {}), { hour: this.settings.hour, rain: this.weather === 'rain' });
    this.timed('the people', () => this.people.update(dt, this.eyes(), about, now));
  }

  /**
   * The trucks of the people of the world (game/Rides.js: whose they are, who drives them and where to), driven on and
   * drawn: as a friend's truck is, but that its driving is done here.
   */
  updateRides(dt) {
    const R = this.rides, v = this.vehicle, cam = this.renderer.camera.position, me = (this._meB ||= { spheres: v.hullSpheres });
    Object.assign(me, this.trucksAbout()[0], { pos: v.pos, quat: v.quat, vel: v.vel, spheres: v.hullSpheres });
    const friends = v.others.map((o) => ({ ...o, x: o.pos.x, z: o.pos.z, vx: o.vel.x, vz: o.vel.z, l: 2.3, w: 1 }));
    R.used = this.truckId; R.talk = this.people.talk || this.eyes().length > 1; R.hold = !!(this.events.run || this.events.race);
    // (whose game each camp lives in)
    this.shared.update(dt, v.pos, this.eyes().slice(1));
    // (a computer that can't keep up drives fewer of them at a time on the full physics: the nearest)
    R.budget = (this.perfState?.fps ?? 60) < Math.min(60, this.hz) * 0.87 ? 1 : 3;
    R.update(dt, this.eyes(), [me, ...friends], { hour: this.settings.hour, rain: this.weather === 'rain' });
    for (const r of R.gone.splice(0)) this.dropRide(r);
    for (const r of R.all) {
      const d = Math.hypot(r.x - cam.x, r.z - cam.z), rv = d < 480 ? this.rideView(r) : this.rideViews.get(r.id);
      if (d < 14) v.others.push(R.body(r));
      if (!rv) continue;
      const root = rv.model.root, b = r.v, c = r.ctrl || {};
      rv.model.body.visible = d < 480; root.visible = rv.ready && d < 480;
      if (!root.visible) continue;
      root.position.set(b.pos.x, b.pos.y, b.pos.z); root.quaternion.set(b.quat.x, b.quat.y, b.quat.z, b.quat.w);
      if (r.mode !== 'asleep' || !rv.set) { rv.set = r.mode === 'asleep' && r.settle <= 0; rv.model.updateWheels(r.wh || [0, 1, 2, 3].map((i) => b.wheelState(i)), dt); }
      const who = r.rider?.look || 'nobody';
      if (rv.driver !== who) this.seatRider(rv, who);
      if (rv.model.driver && rv.model.driver.says) rv.model.driver.says(r.line?.text || null);
      if (rv.model.driver) rv.model.driver.group.visible = d < 90 && !rv.model.driver.waiting;
      rv.model.detailAt(d);
      rv.model.setLights(!!r.rider && (this.lightsOn || this.renderer.night || this.rainK > 0.3 || r.toot > 0)); rv.model.setBrake(!!r.rider && (c.brake > 0.1 || c.hold > 0.3)); rv.model.setReverse(!!r.rider && b.vel.x * b.fwd.x + b.vel.z * b.fwd.z < -0.3);
      if (b.damage.newDents.length) rv.model.applyDents(b.damage.newDents.splice(0));
      if (r.rider) {
        const s = { vel: [b.vel.x, b.vel.y, b.vel.z], thr: c.throttle || 0 };
        this.remoteEffects(rv, s, dt); this.remoteSoil(rv, s, dt);
        if (r.mode === 'picture') this.remoteRuts(rv);
      }
      // (one from a friend's game stands in ruts it pressed there: pressed here too, parked or not, or it stood too deep)
      if (r.far) this.remoteRuts(rv);
      // what they say at the wheel
      if (r.line && rv.saying !== r.line && d < 45 && this.people.talk) { rv.saying = r.line; this.showBubble(rv, r.line.text); }
      if (rv.bubble) {
        // (as big to read near as far: nearer than 4 m no bigger)
        const k = Math.max(0.2, d / 20), B = rv.bubble.userData, left = r.line ? r.line.left : 0;
        rv.bubble.scale.set(B.w * k, B.h * k, 1); rv.bubble.position.set(0, r.spec.roofY + r.spec.raise - r.spec.cgHeight + 0.35 + B.h * 0.5 * k, 0); rv.bubble.material.opacity = clamp(left / 0.4, 0, 1);
        if (left <= 0) this.dropBubble(rv);
      }
    }
  }

  /** Where the players are: our camera, and our friends' trucks. */
  eyes() {
    const L = (this._eyes ||= []); L.length = 1; L[0] = this.renderer.camera.position;
    for (const r of this.remotes.values()) if (r.state && !r.state.stale) L.push(r.model.root.position);
    return L;
  }

  /** Their truck's model, made in the background, shown once it is ready; null until its body is here. */
  rideView(r) {
    let rv = this.rideViews.get(r.id);
    if (rv) return rv;
    const style = r.spec.style;
    if (MODEL_BODIES.has(style) && !truckAsset(style)) { loadTruckAsset(style); return null; }
    rv = { id: r.id, spec: r.spec, model: modelFor(r.spec, r.truckId, r.paint, { driver: 'nobody', plate: this.plateFor(`ride ${r.id}`, r.truckId) }), driver: 'nobody', ready: false };
    rv.model.root.visible = false; this.scene.add(rv.model.root); this.rideViews.set(r.id, rv);
    this.readyTruck(rv.model.root).then(() => rv.model.lighten()).finally(() => { rv.ready = true; });      // (its light shapes first: drawn without them it was a million triangles, its shadow half of those)
    return rv;
  }

  /** The way along one map's own tracks, as the drives of its people were proven on them (tools/drives.mjs): the satnav's go over into the next map's. */
  mapRoute(x0, z0, x1, z1, id) {
    const R = this.world.regions.find((r) => r.id === id), graphs = (this._mapWays ||= new Map());
    if (!graphs.has(id)) graphs.set(id, new RouteGraph(R.world.data.trails.filter((t) => t.name !== R.map.haul?.on).map((t) => ({ ...t, points: t.points.map((q) => [q.x ?? q[0], q.z ?? q[1]]) })), { sheer: R.map.sheer }));
    const w = graphs.get(id).route(x0 - R.cx, z0 - R.cz, x1 - R.cx, z1 - R.cz);
    return { ...w, points: w.points.map((q) => [q[0] + R.cx, q[1] + R.cz]) };
  }

  dropRide(r) {
    const rv = this.rideViews.get(r.id);
    if (!rv) return;
    this.dropBubble(rv); this.scene.remove(rv.model.root); this.seatRider(rv, 'nobody'); rv.model.dispose(); this.rideViews.delete(r.id);
  }

  /**
   * Press the tyre tracks of trucks driven elsewhere (friends', and the people's of a camp that lives in a friend's game)
   * into soft ground here too, so ruts are shared: as deep as their tyres are drawn standing in it, to the tyre's shape
   * under it (a patch pressed by its weight alone was shallower and shorter than where it stood: parked in a bog, it was
   * in it to the hubs here).
   */
  remoteRuts(rv) {
    const root = rv.model.root, spec = rv.spec, R = spec.tyre.radius, W = this.world;
    if (root.position.distanceToSquared(this.renderer.camera.position) > 200 * 200) return;
    const fwd = this._v.set(0, 0, 1).applyQuaternion(root.quaternion), l = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / l, fz = fwd.z / l;
    for (let i = 0; i < 4; i++) {
      const p = rv.model.axles[i >> 1].wheels[i & 1].knuckle.getWorldPosition(this._v2), key = rv.id * 4 + i, last = this.stamps.get(key);
      // (where it has pressed already, unless it has sunk deeper since)
      if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.15 && p.y > last.y - 0.02) continue;
      this.stamps.set(key, { x: p.x, y: p.y, z: p.z });
      const surf = W.surfaceAt(p.x, p.z);
      if (!surf.sink) continue;
      for (const d of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const a = d * R / 0.5, x = p.x + fx * a, z = p.z + fz * a, deep = W.terrain(x, z) - (p.y - Math.sqrt(R * R - a * a)) - 0.02;
        if (deep > 0.015) W.deform(x, z, fx, fz, spec.tyre.width * 0.5, 0.12, Math.min(surf.maxSink, deep), 0);
      }
    }
  }

  /**
   * Friends' trucks get muddy and dusty as ours does (soil), from the ground under them: it isn't sent, so it is
   * reckoned here (their wheels spinning as remoteEffects guesses: floored, hardly moving, on soft ground).
   */
  remoteSoil(rv, s, dt) {
    const p = rv.model.root.position, surf = this.world.surfaceAt(p.x, p.z), speed = Math.hypot(s.vel[0], s.vel[2]);
    const wl = this.world.water(p.x, p.z), water = wl > -1e8 ? Math.max(0, wl - (p.y - rv.spec.cgHeight)) : 0;
    const mud = MUDDY.has(surf.name) && !(water > 0.12 && surf.name !== 'mud') ? 4 * (speed * 0.02 + (s.thr > 0.6 && speed < 3 ? 0.12 : 0)) : 0;
    rv.dirt ??= 0; rv.dust ??= 0;
    soil(rv, dt, mud, DUST_RAISE[surf.id] || 0, speed, water, this.world.regionDefAt?.(p.x, p.z)?.map.dustiness ?? 1);
    rv.model.setDirt(rv.dirt, rv.dirtWet); rv.model.setDust(rv.dust);
  }

  remoteEffects(rv, s, dt) {
    const root = rv.model.root;
    if (root.position.distanceToSquared(this.renderer.camera.position) > 150 * 150) return;
    const fwd = this._v.set(0, 0, 1).applyQuaternion(root.quaternion);
    const speed = s.vel[0] * fwd.x + s.vel[2] * fwd.z, R = rv.spec.tyre.radius;
    for (let i = 0; i < 4; i++) {
      const ax = rv.spec.axles[i < 2 ? 0 : 1], side = i % 2 === 0 ? 1 : -1;
      const hub = new THREE.Vector3(side * ax.track / 2, R - rv.spec.cgHeight, ax.z - (rv.spec.cgZ || 0)).applyQuaternion(root.quaternion).add(root.position);
      const surf = this.world.surfaceAt(hub.x, hub.z), wl = Math.max(this.world.water(hub.x, hub.z), this.world.holeWater?.(hub.x, hub.z) ?? -Infinity, this.world.rainWater?.(hub.x, hub.z) ?? -Infinity);
      // (we don't hear how fast their wheels turn: spinning when they floor it and hardly move on soft ground)
      // (but how far its nose is off the way it goes we see: on tarmac its tyres are dragged sideways by so much; and in a replay how they turn, s.spin, rad/s)
      let slip = s.thr > 0.6 && Math.abs(speed) < 3 && surf.sink ? 4 : 0, omega = (speed + slip * (speed < -0.3 ? -1 : 1)) / R;
      if (surf.id === SURFACE.ROAD) { const across = Math.abs(s.vel[0] * fwd.z - s.vel[2] * fwd.x); if (s.spin) omega = s.spin[i]; slip = Math.hypot(across > 1.2 ? across : 0, omega * R - speed); }
      const w = { contact: true, surf, slipSpeed: slip, omega, water: Math.max(0, wl - (hub.y - R)) };
      this.effects.wheel(`r${rv.id}-${i}`, w, dt, speed, hub.x, hub.y, hub.z, fwd.x, fwd.z, R);
      ((rv.feet ||= [])[i] ||= {}).hub = hub; rv.feet[i].omega = omega;
      this.skid(`r${rv.id}-${i}`, w, hub, fwd.x, fwd.z, R, rv.spec.tyre.width);
      this.tracks?.wheel(`r${rv.id}-${i}`, hub.x, hub.z, fwd.x, fwd.z, rv.spec.tyre.width, surf, slip);
    }
    const p = root.position, b = rv.spec.hull[0], cgZ = rv.spec.cgZ || 0;
    const wl = this.world.water(p.x, p.z), bottom = p.y + b.c[1] - b.h[1] - rv.spec.cgHeight;
    const cur = this._flow ??= { x: 0, z: 0 };
    if (!(wl > -1e8 && this.world.flow?.(p.x, p.z, cur))) { cur.x = 0; cur.z = 0; }
    this.effects.hull(`r${rv.id}`, dt, p.x, p.y, p.z, s.vel[0], s.vel[2], fwd.x, fwd.z, b.h[0], b.c[2] + b.h[2] - cgZ, wl > -1e8 ? Math.max(0, wl - bottom) : 0, wl, cur.x, cur.z);
  }

  // ---------------------------------------------------------------- beacons
  markFound(id, by) {
    if (this.found.has(id)) return;
    this.found.add(id);
    this.landmarks.setFound(id, true);
    const b = this.world.beacons.find((x) => x.id === id);
    const n = this.found.size, total = this.world.beacons.length;
    if (b) this.hud.toast(by ? `${by} surveyed ${b.name} (${n}/${total})` : `Surveyed ${b.name} (${n}/${total})`, true, 5);
    if (b && this.career) {
      const paid = this.career.d.bounties || (this.career.d.bounties = []), key = `${this.world.map.id}:${id}`;
      if (!paid.includes(key)) {
        paid.push(key);
        this.career.add(by ? BOUNTY_SHARE : BOUNTY, by ? `Share of ${by}'s survey bounty (${b.name})` : `Survey bounty: ${b.name}`);
        if (!by) this.feats?.did('beacon');
      }
    }
    if (n === total) this.hud.toast(`Every beacon in ${this.world.map.name} is surveyed. Great work!`, true, 8);
    if (!this.net?.connected) {
      try { localStorage.setItem(soloBeaconsKey(this.world.map), JSON.stringify([...this.found])); } catch { /* storage blocked */ }
    }
  }

  checkBeacons() {
    const p = this.vehicle.pos;
    for (const b of this.world.beacons) {
      if (this.found.has(b.id)) continue;
      if (Math.hypot(b.x - p.x, b.z - p.z) < BEACON_RADIUS && Math.abs(b.y - p.y) < 8) {
        if (this.net?.connected) this.net.send({ t: 'beacon', id: b.id });
        this.markFound(b.id, null);
        this.audio.chirp?.();
      }
    }
  }

  onNet(m) {
    if (m.t === 'beacon') this.markFound(m.id, m.by === this.name ? null : m.by);
    else if (m.t === 'join') { this.hud.toast(`${m.name} joined`); this.chat.system(`${m.name} joined the room`); }
    else if (m.t === 'leave') { this.hud.toast(`${m.name} left`); this.chat.system(`${m.name} left`); this.events.onLeave(m.id); }
    else if (m.t === 'away') { this.chat.system(m.on ? `${m.name} lost the connection: their seat is kept a minute` : `${m.name} is back`); if (!m.on) this.dmgSentObj = null; }
    else if (m.t === 'layout') this.takeLayout(m, m.name);
    else if (m.t === 'weather' && m.w !== this.weather) {
      this.setWeather(m.w, false);
      if (m.id !== this.net?.id) this.hud.toast(m.w === 'rain' ? `${m.name || 'A friend'} brought the rain: the ground goes slick, the mud soft` : `${m.name || 'A friend'} cleared the sky`, false, 4);
    }
    else if (m.t === 'chat') {
      const mine = m.id === this.net?.id, rv = this.remotes.get(m.id);
      this.chat.add(m.name, m.text, mine ? this.myColor : rv?.color, mine);
      if (rv && !mine) this.showBubble(rv, m.text);
    }
    else if (m.t === 'disconnected') this.reconnect();
    else if (m.t === 'correction') this.net.warp++;
    else if (m.t === 'ev') this.events.onNet(m);
    else if (m.t === 'folk') this.shared?.onNet(m);
    else if (m.t === 'brk') this.world.breakKey(m.k, m.d?.[0] ?? 0, m.d?.[1] ?? 1, m.v ?? 0);
    if (this.voice && (m.t === 'voice' || m.t === 'rtc' || m.t === 'join' || m.t === 'leave')) this.voice.onNet(m);
    if (m.t === 'join' && this.voice && !this.voice.joined && !this.voiceHinted) { this.voiceHinted = true; this.hud.hint(`${m.name} is here: press V to join the voice chat`, 5); }
  }

  // ---------------------------------------------------------------- frame
  frame(dt) {
    const I = this.input, v = this.vehicle, W = v.winch;
    this.report.frame();
    if (this.meter?.on) this.meter.frame({ level: this.renderer.quality || this.quality(), chosen: this.settings.quality || 'high', card: this.card?.name, maps: this.world.total && !this.world.complete ? [this.world.view?.views.length ?? this.world.regions.length, this.world.total] : null });
    // (a fast travel waiting on a map, or the truck within a kilometre of one not in yet: the maps' building not left
    // to the idle time between frames, core/Idle.js)
    if ((this.hurryT = (this.hurryT || 0) - dt) <= 0) {
      this.hurryT = 0.5;
      setHurry(!!this.pendingTravel || (this.world.unbuiltWithin?.(v.pos.x, v.pos.z) ?? Infinity) < 1000);
    }
    const ctrl = I.update(dt);
    // (the picture being taken: the game stands still, the camera is the player's: ui/PhotoMode.js)
    if (this.photo.on) { this.photo.frame(dt, ctrl); I.endFrame(); return; }
    if (this.replay.on) { this.replay.frame(dt, ctrl); I.endFrame(); return; }
    // (at a viewpoint J is for the view: before anything else hears of it)
    if (!this.paused && !this.pageOpen && !this.mapOpen && !this.building && !this.chatOpen) this.vista.update(dt, ctrl); else if (this.vista.on) this.vista.leave();
    // (the drone's sticks are the pedals and the wheel while it is up: core/Scout.js)
    const away = !this.paused && !this.building && !this.covered, held = this.pageOpen || this.mapOpen || this.chatOpen; if (away && !held && I.consume('drone')) this.scout.press(); const scouting = !this.paused && this.scout.update(dt, ctrl, held || !away); if (scouting) this.vista.told = null;
    this.actions(); this.outOfGear(dt, ctrl);
    // paused: the whole game stops where it is (our truck, its sound, the camera, the clocks); only friends' trucks
    // in an online room go on (their games aren't paused), and they see ours standing still
    if (this.paused) { this.pausedFrame(dt); I.endFrame(); return; }
    const c = { ...ctrl };
    if (this.chatOpen) { c.throttle = 0; c.brake = 0; c.handbrake = 1; c.steer = 0; c.winch = 0; }
    // a steering wheel with the assist on gets it as the keys and sticks do (its whole travel is the whole lock at walking
    // pace, at speed as far as the tyres grip, with stability control: raw, a nudge at speed turned the front wheels hard
    // over and spun the car), answering as quickly as the hands turn it; with the assist off, everything is raw
    c.wheelAssist = this.settings.assist && c.analogSteer;
    if (c.wheelAssist) c.analogSteer = false;
    if (!this.settings.assist) c.analogSteer = true;
    if (this.pageOpen || this.mapOpen || this.building || scouting) { c.throttle = 0; c.brake = 0; c.handbrake = 1; c.steer = 0; c.winch = 0; }
    W.motor = W.attached ? c.winch : 0;

    this.updateRemotes(dt);
    if (this.rides) this.timed("the people's trucks", () => this.updateRides(dt));
    if (this.highways) this.timed('the traffic and the police', () => this.highways.update(dt));
    this.timed('a rescue call', () => this.rescues.update(dt));
    this.voice?.update();
    // winching a friend out: hold our own truck on the brakes (as you'd put it in park); winching to a tree, or
    // winching ourselves out of trouble on a friend's truck, roll free. A friend in trouble winching on us: hold still.
    const inTrouble = this.helpOn || v.flooded || v.waterDepth > 0.6 || v.up.y < 0.5;
    c.hold = W.attached && W.kind === 'truck' && W.motor !== 0 && c.throttle < 0.05 && !inTrouble ? 0.8 : 0;
    if (!c.hold && v.pulls.some((p) => p.anchorMe) && c.throttle < 0.05 && c.brake < 0.05) c.hold = 1;
    // a friend winching us out, and we're off the pedals: the drive out (an automatic in neutral, as a manual's clutch
    // already is at idle), so the truck rolls to the rope. In gear an automatic crept off against it at idle, and as each
    // of us moves only our own truck, the creep dragged the friend's truck along on its brakes instead
    if (!c.hold && v.pulls.length && c.throttle < 0.05 && c.brake < 0.05) c.neutral = 1;
    // auto hold: off the pedals and all but stopped, the brakes take it (an automatic in gear doesn't creep off at
    // idle, nor anything roll away on a slope; from walking pace, gently, to a stop) until the throttle or the brake
    // (reverse) asks it to go. Not while a rope pulls it, a friend's or its own winch.
    if (!c.hold && !c.neutral && !W.attached && !v.pulls.length && c.throttle < 0.05 && c.brake < 0.05) {
      const speed = Math.hypot(v.vel.x, v.vel.z);
      if (speed < 2) c.hold = speed < 0.5 ? 0.6 : 0.2;
    }
    // a truck we're winching toward moves: follow its tow point (brought on to now: we see it a moment late)
    if (W.attached && W.kind === 'truck') {
      const rv = this.towee(W.target);
      if (rv?.state) {
        W.anchorVel = new THREE.Vector3(...rv.state.vel);
        W.anchor.copy(new THREE.Vector3().copy(W.anchorLocal).applyQuaternion(rv.model.root.quaternion).add(rv.model.root.position).addScaledVector(W.anchorVel, this.remotes.has(W.target) ? this.net.leadOf(this.net.remotes.get(W.target)) : 0));
      }
    } else W.anchorVel = null;

    // the station's air line: air up for free there
    v.airSupply = this.nearGarage(26) || (this.stationSpot && Math.hypot(v.pos.x - this.stationSpot.x, v.pos.z - this.stationSpot.z) < 22);
    const wasFlooded = v.flooded, wasRunning = v.dt.running;
    if (!v.dt.running && !v.flooded && v.dt.crankT <= 0 && c.throttle > 0.5) {
      if (v.damage.seized) { if ((this.seizedHintT = (this.seizedHintT || 0) - dt) <= 0) { this.hud.hint('The engine is seized: it needs a tow to the station', 3); this.seizedHintT = 3; } } else { v.dt.start(); this.hud.hint(v.dt.electric ? 'Ready to drive' : 'Starting the engine', 1.2); }
    }
    this.events.control(c);
    this.timed('your truck', () => { this.carry = simulate(v, c, this.world, dt, this.carry); });
    if (v.winch.ranOut) { v.winch.ranOut = false; this.hud.hint(`The winch line ran out at ${Math.round(v.winch.maxLen)} m and let go`, 3); }
    if (v.winch.pulledOut) {
      v.winch.pulledOut = false;
      this.hud.hint('The spare ploughed out of the soft ground: bury it where the ground is firmer (F), or winch to a tree', 5);
    }
    if (this.anchor) {
      if (!(v.winch.attached && v.winch.kind === 'ground')) this.setAnchor(null);
      else if (v.winch.ploughed > 0) { this.anchor.x = v.winch.anchor.x; this.anchor.y = v.winch.anchor.y - 0.05; this.anchor.z = v.winch.anchor.z; this.anchorView.set(this.anchor, v.pos.x, v.pos.z); }
    }
    // what broke: drawn and heard here, and told to the room (its direction and speed: friends see it go the same way)
    for (const e of this.breakView.take(this.renderer.camera.position)) {
      this.net?.send({ t: 'brk', k: e.key, d: [Math.round(e.dx * 100) / 100, Math.round(e.dz * 100) / 100], v: Math.round(e.v * 10) / 10 });
    }
    this.events.update(dt);
    if (v.flooded && !wasFlooded) {
      this.hud.toast(this.spec.snorkel ? 'Water over the snorkel: the engine has stopped' : 'Water in the air intake: the engine has stopped. Get it out of the water (winch!)', true, 6);
      this.audio.stall?.();
    }
    if (v.dt.running && !wasRunning) this.hud.hint(v.dt.electric ? 'Drive on again' : 'Engine running again', 2);
    // out of the water with wet brakes (physics/Vehicle.js brakeWet), once a crossing: what to do about them
    const wetB = Math.max(...v.wheels.map((w) => w.brakeWet || 0)), inWater = v.wheels.some((w) => w.water > 0.05);
    if (wetB > 0.6 && !inWater && Math.abs(v.speed) > 1.5 && !this.wetBrakesHinted) {
      this.wetBrakesHinted = true;
      this.hud.hint('Wet brakes: they grip weakly until they dry. Brake gently a few times as you drive on to dry them', 5);
    } else if (wetB < 0.1) this.wetBrakesHinted = false;
    // in a river running fast, the hull in it: what the current is doing (once a minute and a half, or sooner where it
    // runs a good deal faster than it did)
    this.currentHintT = Math.max(0, (this.currentHintT || 0) - dt);
    const cs = Math.hypot(v.current.x, v.current.z);
    if (cs > 1.2 && v.waterDepth > 0.05 && (!this.currentHintT || cs > this.currentHinted + 0.6)) {
      this.currentHintT = 90; this.currentHinted = cs;
      this.hud.hint(`Fast water, ${cs.toFixed(1)} m/s: the current is pushing you downstream. Deep and fast, it lifts a truck off its wheels`, 5);
    }
    // an electric truck in deeper than it is sealed for: its battery management cuts the power back
    if (v.dt.electric && v.intakeWet && (this.evWetT = (this.evWetT || 0) - dt) <= 0) { this.hud.hint('Deeper than the battery is sealed for: power cut back', 3); this.evWetT = 6; }
    this.trackDry(dt);
    // (gone on without the boards, or taken somewhere else: they were fetched and put back on the truck)
    if (this.boards && Math.hypot(this.boards.x - this.vehicle.pos.x, this.boards.z - this.vehicle.pos.z) > 150) { this.setBoards(null); this.hud.hint('You went back for the recovery boards: they are on the truck', 3); }
    this.checkStuck(dt, c);
    // a friend who called for a tow, within reach of our winch
    this.towHintT -= dt;
    if (!W.attached && this.towHintT <= 0) {
      for (const r of this.remotes.values()) {
        if (!r.help || !r.state) continue;
        const d = r.model.root.position.distanceTo(v.pos);
        if (d < W.maxLen + 2) { this.hud.hint(`${r.name} needs a tow: point your bumper at the truck, F to hook, hold E to pull`, 5); this.towHintT = 9; break; }
      }
    }

    // keep inside the valley
    if (!this.world.inBounds(v.pos.x, v.pos.z, 14) || v.pos.y < -50 || !Number.isFinite(v.pos.x)) {
      if (this.safe) { v.place(this.world, this.safe.x, this.safe.z, this.safe.yaw); if (this.net) this.net.warp++; } else this.spawn();
      this.hud.toast('That is as far as the valley goes');
    }
    this.safeT += dt;
    if (this.safeT > 2 && v.settled && v.vel.length() < 15) {
      this.safeT = 0;
      this.safe = { x: v.pos.x, z: v.pos.z, yaw: Math.atan2(v.fwd.x, v.fwd.z) };
    }

    // ruts -> terrain (and soupy mud running back into them: not under a truck, ours or a friend's)
    const keep = this.settleKeep ||= [];
    keep.length = 0; keep.push(v.pos);
    for (const r of this.remotes.values()) if (r.state) keep.push(r.model.root.position);
    this.world.settle(dt, keep);
    const dirty = this.world.skin.takeDirty();
    if (dirty) { this.terrain.markDirty(dirty); this.grass.markDirty(dirty); this.tea?.markDirty(dirty); }

    // the truck
    const m = this.model;
    m.root.position.set(v.pos.x, v.pos.y, v.pos.z);
    m.root.quaternion.set(v.quat.x, v.quat.y, v.quat.z, v.quat.w);
    m.setSeatView(this.cam.mode === 'cab');
    if (this.seated !== (this.cam.mode === 'cab')) document.body.classList.toggle('seat', (this.seated = this.cam.mode === 'cab'));
    // (on low graphics, seen from outside, its shapes are the lighter ones it has for a way off: render/TruckModel.js detail)
    TruckModel.least = (this.renderer.quality || this.quality()) === 'low' ? 1 : 0;
    // (and with the drone away from it, as fine as it is seen from there)
    if (this.scout?.on) m.detailAt(m.root.position.distanceTo(this.renderer.camera.position)); else m.detail(this.cam.mode !== 'cab' ? TruckModel.least : 0);
    if (m.gauges && this.cam.mode === 'cab') m.updateGauges(v.dt.rpm, Math.abs(v.speed) * 3.6, v.dt.gear < 0 ? 'R' : v.dt.gear === 0 ? 'N' : String(v.dt.gear));
    m.handWheel = this.input.enabled ? ctrl.wheelTurn ?? null : null;
    // (what the man at the wheel does with his feet and the lever: an automatic's stays in D)
    { const g = v.dt.gear, back = g < 0; m.pedals = Object.assign(m.pedals || {}, { gas: back ? ctrl.brake || 0 : ctrl.throttle || 0, brake: back ? ctrl.throttle || 0 : ctrl.brake || 0, gear: v.dt.manual ? g : Math.sign(g) }); }
    m.updateWheels([0, 1, 2, 3].map((i) => v.wheelState(i)), dt);
    m.flexTyres(v.wheels, dt);
    const lights = this.lampsOn();
    m.setBrake(v.pedalBrake > 0.1);
    this.hotBrakes(dt, m);
    m.setReverse(v.dt.gear < 0);
    this.effects.setShade(this.renderer.renderer.shadowMap.enabled ? this.renderer.sun : null);
    this.lightAir(lights); if (this.renderer.post) this.renderer.post.moving = this.movingCars();
    // (the open world: the mud and dust the tyres throw up, and leave on the paint and the tyres, the colour of the
    // ground of the map the truck is in: the taiga's dark peat, the coast's red laterite)
    const RD = this.world.regionDefAt?.(v.pos.x, v.pos.z);
    if (RD && RD !== this.paletteOf) {
      this.paletteOf = RD;
      this.effects.setPalette(RD.map.dust); this.effects.earth = this.world.view?.earthAt || null;
      { const d = RD.map.windDir || [0.6, 0.35], l = Math.hypot(d[0], d[1]) || 1; this.effects.wind = { x: d[0] / l * 2.4, z: d[1] / l * 2.4 }; }
      this.dustBase = RD.map.dustiness ?? 1;
      MUD_TINT.setRGB(...(RD.map.mudTint || MUD_TINT_BASE));
      DUST_TINT.setRGB(...(RD.map.dust?.[SURFACE.DIRT] || DUST_TINT_BASE));
    }
    // (no dust off the tyres on wet ground, but spray off them at speed)
    this.effects.dustiness = (this.dustBase ?? 1) * (1 - this.wetK);
    this.effects.wet = this.wetK;
    // mud and dust on the paint and the glass (soil)
    let mud = 0, raise = 0;
    for (const w of v.wheels) {
      if (!w.contact) continue;
      // (a river's bed under its water is stones and silt the water carries off, not mud to pick up)
      if (MUDDY.has(w.surf.name) && !((w.water || 0) > 0.12 && w.surf.name !== 'mud')) mud += Math.abs(v.speed) * 0.02 + w.slipSpeed * 0.03;
      raise += (DUST_RAISE[w.surf.id] || 0) / 4;
      // (what sticks to the paint is of the ground it came from: its mud's hue, its dust's)
      if (w.index === 2 && RD && v.time - (this._hueT ?? -9) > 0.7) {
        this._hueT = v.time; const s = w.surf.id, m = RD.map, to = (C, p, k) => { const h = this.effects.hueOf(p, s, v.pos.x, v.pos.z); C.setRGB(C.r + (h[0] - C.r) * k, C.g + (h[1] - C.g) * k, C.b + (h[2] - C.b) * k); };
        if (s === SURFACE.MUD) to(MUD_TINT, m.mudTint || MUD_TINT_BASE, 0.3); else if (s === SURFACE.DIRT || s === SURFACE.SAND || s === SURFACE.GRAVEL) to(DUST_TINT, m.dust?.[s] || DUST_TINT_BASE, 0.12);
      }
    }
    soil(this, dt, mud, raise, v.speed, Math.max(v.waterDepth, (v.wheels[0].water || 0) * 0.6), this.effects.dustiness ?? 1, this.rainK);
    m.setDirt(this.dirt, this.dirtWet); m.setDust(this.dust);
    // mud on the windscreen: flung off the front tyres spinning in mud, and over the bonnet out of mud or water driven
    // into fast (render/TruckModel.js screenMud: the wipers keep two arcs of it clear)
    let fling = 0;
    for (let i = 0; i < 2; i++) {
      const w = v.wheels[i];
      if (w.contact && (w.surf.name === 'mud' || (w.surf.name === 'riverbed' && !((w.water || 0) > 0.12)))) fling += Math.max(0, Math.abs(w.spin) - 3) * 0.012 + (w.sink || 0) * Math.max(0, Math.abs(v.speed) - 4) * 0.08;
    }
    // (water driven into fast comes over the bonnet: muddy over a bog's bottom, clean in a river, washing the glass)
    const deep = Math.max(v.waterDepth, v.wheels.reduce((s, w) => s + (w.water || 0), 0) / 4 * 0.75), boggy = v.wheels.some((w) => w.contact && w.surf.name === 'mud');
    const over = deep > 0.1 ? Math.max(0, Math.abs(v.speed) - 2.5) * Math.min(1, deep * 2) * 0.13 : 0;
    if (boggy) fling += over * 0.7;
    m.screenMud(dt, fling, Math.max(v.waterDepth > 0.7 ? v.waterDepth : 0, boggy ? 0 : over * 2.4), this.rainK, boggy ? 0 : over);
    this.lensMud(dt, v, fling, boggy ? 0 : over);
    this.damageFrame(dt);

    // effects from our tyres
    const speed = v.speed;
    const R = v.spec.tyre.radius;
    this.effects.treadWidth = v.spec.tyre.width;
    for (const w of v.wheels) { this.effects.wheel(`me-${w.index}`, w, dt, speed, w.hub.x, w.hub.y, w.hub.z, w.headX, w.headZ, R); this.skid(`me-${w.index}`, w, w.hub, w.headX, w.headZ, R, v.spec.tyre.width); }
    this.effects.mud('me', dt, v, this.world);                       // (and the body ploughing through deep mud)
    // and the tracks they leave in the ground (render/TrackMap.js)
    if (!this.tracks) {
      this.tracks = new TrackMap(this.quality() === 'low' ? 256 : 512);
      this.tracks.warm(this.renderer.renderer);
      this.effects.onLand = (x, z, r) => this.tracks.splat(x, z, r);
    }
    const T = this.tracks;
    T.follow(v.pos.x, v.pos.z);
    for (const w of v.wheels) {
      const mud = m.axles?.[w.index >> 1]?.wheels[w.index & 1]?.flex?.uMud.value || 0;
      T.wheel(`me-${w.index}`, w.cx, w.cz, w.headX, w.headZ, v.tyre.footW, w.contact ? w.surf : null, w.slipSpeed, w.sink, mud);
    }
    // ... and from the hull pushing through water
    const hb = v.spec.hull[0];
    this.effects.hull('me', dt, v.pos.x, v.pos.y, v.pos.z, v.vel.x, v.vel.z, v.fwd.x, v.fwd.z, hb.h[0], hb.c[2] + hb.h[2] - (v.spec.cgZ || 0), v.waterDepth, this.world.water(v.pos.x, v.pos.z), v.current.x, v.current.z);
    if (v.hullContact > 0.8) this.cam.shake = Math.max(this.cam.shake, Math.min(0.12, v.hullContact * 0.04));
    if (v.impact > 0.5) this.cam.shake = Math.max(this.cam.shake, Math.min(0.2, v.impact * 0.05));
    this.feelGround(dt);
    this.updateRoute(dt);
    this.followGuide(dt);
    this.delivery.update(dt);
    this.feats.update(dt);
    // the line on the ground: a run's course while it is on, else the satnav's route
    const runLine = this.events.run && this.events.run.phase !== 'finished' ? this.events.run.event.line : null;
    this.routeLine.color(this.guide?.urgent ? 0xff5a3a : 0x3fb6ff);
    this.routeLine.update(runLine || (this.guide ? this.guide.points : this.route?.points), v.pos, this.world, dt);

    // camera and world
    if (this.building) this.builder.update(dt); else { this.cam.update(dt, m, ctrl); this.vista.draw(this.renderer.camera, innerWidth, innerHeight); }
    // (a custom race's own arches show while it is run: the builder's markers step aside)
    this.builder.view.setMarkersVisible(!(this.events.run?.event.custom && this.events.run.phase !== 'finished'));
    const camPos = this.renderer.camera.position;
    this.drawLand(dt);
    this.updatePeople(dt); this.updateWild(dt);
    this.course.update(dt);
    this.modeView.update(this.events.run, v.pos, dt);
    this.breakView.update(dt, [{ pos: v.pos, vel: v.vel }, ...[...this.remotes.values()].filter((r) => r.state?.vel).map((r) => ({ pos: r.model.root.position, vel: { x: r.state.vel[0], y: r.state.vel[1], z: r.state.vel[2] } }))]);
    const Rn = this.renderer;
    // (the particles have only the hemisphere light, not the sky's environment map, which gives the ground most of its
    // sky light: the hemisphere's full share, not what is left of it beside the map, or a clod flew off as black)
    this.effects.setLight(Rn.sky.sunDir, Rn.sun.color, Rn.sun.intensity, Rn.hemi.color, Rn.hemi.groundColor, Rn.hemi.intensity / (Rn.envOn ? 0.45 : 1));
    this.tyreSmoke(dt); this.tellRoad(); this.focusOn(); this.timed('the leaves', () => this.blowLeaves(dt));
    this.effects.update(dt, this.world, Rn.camera);
    if (W.attached) {
      const a = this.fairleadWorld(new THREE.Vector3());
      const b = new THREE.Vector3(W.anchor.x, W.anchor.y, W.anchor.z);
      // (on a friend's truck: to its hook as it is drawn, not where the winch reckons it is by now)
      const rv = W.kind === 'truck' ? this.towee(W.target) : null;
      if (rv) b.copy(W.anchorLocal).applyQuaternion(rv.model.root.quaternion).add(rv.model.root.position);
      this.rope.update(a, b, W.len - a.distanceTo(b));
    } else this.rope.update(null);
    // friends' winch lines
    this.updateRemoteRopes();
    this.renderer.updateSun(this.scout.on ? camPos : m.root.position);
    // the weather: the rain coming on or easing off (setWeather); the ground wet through in some twenty seconds of
    // rain (its grip and give, world/World.js setWet) and the ruts filled in a minute and a half; once it stops, the
    // ground dry again over some four minutes and the puddles gone over six, as a shower's do in the sun and the wind
    this.clockStep(dt); this.tideStep(dt); this.updateHaulers(dt);
    // (a world with storms of its own, its `storms`: { every, last } s, by the clock, so they come to a whole room at once)
    const St = this.world.def?.storms, own = !!St && (this.clock % St.every) > St.every - St.last;
    if (own !== this.ownStorm) { if (this.ownStorm !== undefined || own) this.hud.hint(own ? 'Storm coming over' : 'The storm is going off', 4); this.ownStorm = own; }
    this.stormK += clamp((this.weather === 'rain' || own ? 1 : 0) - this.stormK, -dt / 10, dt / 10);
    this.rainK = this.storm === 'rain' ? this.stormK : 0;
    const raining = this.rainK > 0.05;
    // (in the monsoon country, a world's `soaked`, it never dries past that)
    this.wetK = clamp(this.wetK + (raining ? dt * this.rainK / 20 : -dt / 240), this.soaked.wet, 1);
    this.pondK = clamp(this.pondK + (raining ? dt * this.rainK / 90 : -dt / 360), this.soaked.pond, 1);
    // (a dry river comes down once enough has fallen, and goes back into its sand as the ruts dry)
    if (this.spated ??= this.world.maps().some((m) => m.map.spate)) {
      const f = smooth01((this.pondK - 0.4) / 0.45); if (Math.abs(f - (this.floodK ?? -1)) > 0.004 || (f === 0) !== (this.floodK === 0)) { if (f > 0.02 && !(this.floodK > 0.02) && raining) this.hud.hint('The river is coming down: get out of the bed', 5); this.floodK = f; this.world.setFlood(f); }
      this.bolt ??= new Lightning(this.scene, this.renderer);
    }
    const U = WEATHER_UNIFORMS;
    // (the wind of it: a storm's on top of a shower's; and thunder, over the country that has it: a map's `thunder`)
    U.uGust.value += ((this.storm === 'rain' ? 0.75 : 0.9) * this.stormK - U.uGust.value) * Math.min(1, dt * 0.5);
    if (!this.bolt && this.storm === 'rain' && this.stormK > 0.3 && this.world.regionDefAt?.(this.vehicle.pos.x, this.vehicle.pos.z)?.map?.thunder) this.bolt = new Lightning(this.scene, this.renderer);
    U.uRain.value = this.rainK; U.uRainT.value += dt; U.uWet.value = this.wetK; U.uPond.value = this.pondK;
    // (the physics' ground in twentieths)
    const wq = Math.round(this.wetK * 20) / 20, pq = Math.round(this.pondK * 20) / 20;
    if (wq !== this.wetSet || pq !== this.pondSet) { this.wetSet = wq; this.pondSet = pq; this.world.setWet?.(wq, pq); }
    // (what falls takes the haze's colour: whiter for snow, near black for ash)
    const fall = (this._rainC ||= new THREE.Color()).copy(this.renderer.fog.color);
    if (this.storm === 'ash') fall.multiplyScalar(0.32); else fall.lerp(WHITE_C, this.storm === 'snow' ? 0.75 : 0.3);
    this.rainFx.update(dt, this.renderer.camera, fall, this.stormK);
    // (the open world's air where the camera is: the taiga's fog and grey sky come on as you drive in; and the rain's)
    if (this.world.airAt) { const A = this.rainAir(this.world.airAt(camPos.x, camPos.z)), damp = this.world.regionDefAt?.(camPos.x, camPos.z)?.map?.damp || 0; /* (below 'high' a rainforest's damp air is a plain mist: render/Beams.js draws the other) */ this.renderer.setAir(damp && !atLeast(this.quality(), 'high') ? Object.assign(this._damp ||= {}, A, { fog: A.fog + 0.0072 * damp }) : A); }
    // ('low' has no picture of its own to measure: how wide the eye opens is told by the shade it is in, render/Eye.js)
    if (!this.renderer.postOn) { const d = this._viewDir || { x: 0, z: 1 }, l = Math.hypot(d.x, d.z) || 1; this.renderer.adapt(eyeFor({ shade: shadeAhead((x, z) => this.crownsAt(x, z), camPos.x, camPos.z, d.x / l, d.z / l), cab: this.cam.mode === 'cab', sun: this.renderer.air?.sun ?? 1, el: this.renderer.el ?? 45 }), dt); }
    // (a stroke lights up the land over what the air gives it: before that was set, it never showed)
    if (this.bolt) this.bolt.update(dt, this.renderer.camera, this.stormK, (x, z) => this.world.terrain(x, z), (d) => this.audio.thunder(d));

    this.checkBeacons();
    this.checkTrail(dt);

    // sound
    const remotes = [...this.remotes.values()].filter((r) => r.state).map((r) => ({ id: r.id, spec: r.spec, pos: r.model.root.position, rpm: r.state.rpm, thr: r.state.thr }));
    for (const r of this.rides?.all || []) if (r.rider && r.state !== 'there' && Math.hypot(r.x - v.pos.x, r.z - v.pos.z) < 260) remotes.push({ id: r.id, spec: r.spec, pos: r.v.pos, rpm: r.rpm, thr: r.ctrl?.throttle || 0 });
    this.highways?.heard(remotes);
    this.audio.rainK = this.rainK; this.audio.cab = this.cam.mode === 'cab'; this.audio.wetK = this.wetK;
    this.hearRiver(dt);
    this.audio.update(dt, v, this.renderer.camera, remotes);
    v.impact = 0;
    // an exhaust pop (a hard upshift, or lifting off from high revs): a flash and a puff at the tailpipe, low on the
    // right at the back of the hull
    const pop = this.audio.takePop();
    if (pop > 0) {
      const hb = v.boxes[0], lx = -(hb.h.x - 0.28), ly = hb.c.y - hb.h.y + 0.12, lz = hb.c.z - hb.h.z - 0.05;   // (+x: left)
      const px = v.pos.x + v.left.x * lx + v.up.x * ly + v.fwd.x * lz, py = v.pos.y + v.left.y * lx + v.up.y * ly + v.fwd.y * lz;
      const pz = v.pos.z + v.left.z * lx + v.up.z * ly + v.fwd.z * lz;
      this.effects.exhaust(px, py, pz, -v.fwd.x, -v.fwd.z, v.vel.x, v.vel.z, pop);
    }

    // network
    if (this.net) this.net.sendState(dt, v, this.netExtra(lights));

    // HUD
    this.hud.update(dt);
    this.hudT += dt; this.miniT += dt;
    const D = this.scout.on ? this.scout.drone : null, heading = D ? Math.atan2(Math.sin(D.yaw), -Math.cos(D.yaw)) : Math.atan2(v.fwd.x, -v.fwd.z), here = D ? D.p : v.pos;     // (the drone's, while we look out of it: the car is marked)
    const mates = [...this.remotes.values()].filter((r) => r.state).map((r) => ({ id: r.id, x: r.model.root.position.x, z: r.model.root.position.z, color: r.color, name: r.name, help: !!r.help })), sos = this.rescues.mark, seen = [...mates, ...(sos ? [sos] : []), ...(D ? [{ id: 'car', x: v.pos.x, z: v.pos.z, color: this.color, name: 'Your car' }] : [])];
    if (this.hudT > 1 / 30) {
      this.hudT = 0;
      this.hud.drawGauges(v);
      this.hud.drawChips(v);
      this.garageHintT = (this.garageHintT || 0) + 1 / 30;
      if (this.nearGarage(14) && Math.abs(v.speed) < 1 && this.garageHintT > 8) { this.garageHintT = 0; this.hud.hint('Station garage: press U to fit parts', 4); }
      this.hud.drawWinch(v, this.hookName);
      this.updateStuckPanel();
      this.hud.drawCompass(heading, here, seen, this.route, this.guide);
    }
    if (this.miniT > 1 / 12) {
      this.miniT = 0;
      if (this.chat.available !== !!this.net?.connected) this.chat.setAvailable(!!this.net?.connected);
      const run = this.events.run, courseLine = run && run.phase !== 'finished' && run.event.line;
      this.hud.drawMinimap(here, heading, seen, courseLine ? { points: courseLine } : this.guide ? this.guide : this.route, this.modeMarks(), this.guide);
      this.hud.drawObjective(v.pos, this.route, this.delivery.objective(this.route), this.trailOn());
      const vp = this.voicePanel;
      const list = [{ name: this.name, color: this.myColor, me: true, help: this.helpOn, tag: this.events.tagFor(this.net?.id), voice: vp?.stateOf(null) },
        ...mates.map((r) => ({ name: r.name, color: r.color, help: r.help, tag: this.events.tagFor(r.id), voice: vp?.stateOf(this.voice.peers.get(r.id)) }))];
      vp?.tick();
      this.hud.drawPlayers(this.net ? list : []);          // (alone: no list of one)
      this.hud.drawTopRight({ name: this.name, level: this.career?.level, net: this.net, players: list.length });
    }
    if (this.mapOpen) this.worldMap.draw();

    this.touch?.update(this);
    // the mirrors, in whichever view, those big enough on the screen: one picture drawn a frame (every other on medium
    // graphics; on low from the seat alone, every other too, and not so far)
    const q = this.renderer.quality || this.quality();       // (the level drawn: a change waits on its shaders, changeQuality)
    if (m.mirrors && !this.noRender && !this.covered) {
      // (and the trees as their cards: their models, every near tree whichever way a mirror looks, cost a mirror's
      // picture over a million triangles a frame on high graphics)
      m.mirrors.update(this.renderer.renderer, this.scene, this.renderer.camera, atLeast(q, 'high') ? 1 : q === 'medium' || (this.cam.mode === 'cab' && !this.cam.back) ? 2 : 0, [...(this.grass.meshes || [this.grass.mesh]), this.tea?.mesh].filter(Boolean),
        (on) => { this.vegetation.cardsOnly?.(on); if (on) this.vegetation.mirrored?.(); }, { copied: !this.renderer.postOn, far: q === 'low' ? 450 : 800, car: (part) => m.inMirror(part) });
    }
    this.reflect(q);
    // (the tyres' tracks drawn into their picture before the frame that shows them)
    this.tracks?.draw(this.renderer.renderer);
    // (and the ground near by as they have pressed it: round the truck, or a camera gone off from it, the drone's)
    { const c = this.renderer.camera.position, p = this.vehicle.pos, by = Math.hypot(c.x - p.x, c.z - p.z) < 22 ? p : c; (this.mud ||= new MudMap()).update(this.renderer.renderer, this.world.regions || (this._alone ||= [{ cx: 0, cz: 0, world: this.world }]), by.x, by.z); }
    if (!this.noRender && !this.holds()) { this.report.gpuStart(); this.timed('drawing (processor)', () => this.renderer.render()); this.report.gpuEnd(); }
    this.perf(dt);
    this.keepFilm(dt);
    I.endFrame();
  }

  /** This moment on the replay's film (game/Recorder.js): our truck, those near it, and the traffic. */
  keepFilm(dt) {
    const F = this.film, v = this.vehicle, p = v.pos, near = (q) => Math.hypot(q.x - p.x, q.z - p.z) < 260, wheels = (b) => [0, 1, 2, 3].map((i) => b.wheelState(i));
    const kept = F.tick(dt, () => {
      const L = [{ id: 'me', model: this.model, spec: this.spec, pos: p, quat: v.quat, wh: wheels(v), thr: v.dt.throttle, rpm: v.dt.rpm, lit: this.lightsOn || this.renderer.night, brake: v.pedalBrake > 0.1, back: v.dt.gear < 0, speed: v.speed }];
      for (const r of this.remotes.values()) { const s = r.state, root = r.model.root; if (s && root.visible && near(root.position)) L.push({ id: `r${r.id}`, model: r.model, spec: r.spec, pos: root.position, quat: root.quaternion, wh: s.wh, thr: s.thr, rpm: s.rpm, lit: s.lights, brake: s.brk, speed: Math.hypot(s.vel[0], s.vel[2]) }); }
      for (const r of this.rides?.all || []) { const rv = this.rideViews.get(r.id); if (rv?.model.root.visible && near(rv.model.root.position)) L.push({ id: `p${r.id}`, model: rv.model, spec: r.spec, pos: r.v.pos, quat: r.v.quat, wh: r.wh || wheels(r.v), thr: r.rider ? r.ctrl?.throttle : 0, rpm: r.rider ? r.rpm : 0, lit: !!r.rider && (this.lightsOn || this.renderer.night), brake: r.ctrl?.brake > 0.1, speed: r.speed }); }
      for (const u of this.highways?.pursuit.units || []) { const V = this.highways.views.get(u.id); if (V?.model.root.visible && near(u)) L.push({ id: `u${u.id}`, model: V.model, spec: u.spec, pos: u.v.pos, quat: u.v.quat, wh: wheels(u.v), thr: u.ctrl.throttle, rpm: u.v.dt.rpm, lit: this.lightsOn || this.renderer.night, speed: u.v.speed }); }
      { const C = this.rescues.call, rv = this.rescues.towee, b = C?.B.v; if (rv && near(b.pos)) L.push({ id: 'sos', model: rv.model, spec: rv.spec, pos: b.pos, quat: b.quat, wh: wheels(b), speed: b.speed }); }
      return L;
    });
    if (!this.roadFilm) return;
    if (kept && F.count === 1) this.roadFilm.clear();
    this.roadFilm.tick(dt, () => (this.highways.traffic?.cars || []).filter(near).slice(0, 16).map((c) => ({ id: c.id ?? c, model: c, pos: c.pos, quat: c.quat, brake: c.brake > 0.1 })));
  }

  /** The leaves fallen on the roads round the camera, and what the cars do with them (render/Leaves.js). */
  blowLeaves(dt) {
    if (this.noRender || (this.leaves && !this.leaves.range)) return; const W = this.world;
    // (the trees of the map a place is in: what falls off them)
    const kinds = (x, z) => { if (!W.view) return this.vegetation?.set?.kinds; const v = W.view.views.find((q) => Math.abs(x - q.region.cx) < q.terrain.half && Math.abs(z - q.region.cz) < q.terrain.half); return v?.vegetation?.set?.kinds; };
    this.leaves ||= new Leaves(this.scene, { surface: (x, z) => W.surfaceAt(x, z)?.id, road: (x, z) => W.roadTop?.(x, z) ?? W.height(x, z), shade: (x, z) => this.crownsAt(x, z), kinds }, this.quality());
    const cars = [this.vehicle, ...(this.highways?.traffic?.cars || [])]; for (const r of this.remotes.values()) if (r.state?.vel) cars.push({ pos: r.model.root.position, vel: { x: r.state.vel[0], z: r.state.vel[2] } });
    this.leaves.update(dt, this.renderer.camera, cars, this.effects.wind);
  }

  /** The road's surface as it is drawn at (x, z), under a tyre whose foot is at y (pressed a little into it, as it bears the car); on a bridge's deck, that. */
  roadAt(x, y, z) { const h = this.world.roadTop?.(x, z) ?? this.world.height(x, z); return h > y - 0.3 && h < y + 0.3 ? Math.max(h, y) : y + 0.03; }

  /** The black a tyre leaves on tarmac (render/SkidMarks.js); hub: its middle, (hx, hz) the way it heads, r and width: its size. */
  skid(key, w, hub, hx, hz, r, width) {
    const on = w.contact && w.surf?.id === SURFACE.ROAD && !((w.water || 0) > 0.03); if (!on && !this.skids) return;
    (this.skids ||= new SkidMarks(this.scene, this.quality())).wheel(key, hub.x, on ? this.roadAt(hub.x, hub.y - r, hub.z) : hub.y - r, hub.z, hx, hz, width, on ? blackOf(w.slipSpeed || 0, this.wetK) : 0);
  }

  /** Where the camera is focused (m): on our car, seen from outside; 0: nowhere in particular (from the seat, the bonnet and the like, in photo mode, which has a lens of its own, or not wanted). */
  focusOn(m = this.cam.mode) {
    const P = this.renderer.post; if (!P) return; const own = m === 'cab' || m === 'hood' || m === 'mirror' || m === 'wheel' || m === 'bumper';
    P.focusOn = this.settings.focus === false || own || this.cam.vista || this.photo?.on ? 0 : Math.max(1.5, this.renderer.camera.position.distanceTo(this.model.root.position) - 0.5);
  }

  /** The road under our car, for what it mirrors (render/CarMirror.js). */
  tellRoad() {
    const v = this.vehicle, U = CAR.uRoad.value, R = v.spec.tyre.radius; let g = 0, n = 0; for (const w of v.wheels) if (w.contact) { g += w.hub.y - R; n++; } if (!n) { U.w = 0; return; }
    const y = Math.max(v.up.y, 0.5), a = -v.up.x / y, b = -v.up.z / y; U.set(a, b, g / n - a * v.pos.x - b * v.pos.z, v.up.y > 0.6 ? 1 : 0);
  }

  /** Our car's shape as two corners in its model's frame: from the road under it to its roof (its hull's sides and ends; what hangs off its model, ropes and lamps' aims, left out). */
  outline() {
    const s = this.spec, m = this.model, at = `${this.truckId} ${s.raise || 0} ${s.tyre.radius}`; if (this._outline?.at === at) return this._outline.box;
    const b = s.hull[0], cz = s.cgZ || 0, up = (s.raise || 0) - s.cgHeight, box = [new THREE.Vector3(b.c[0] - b.h[0], -s.cgHeight, b.c[2] - b.h[2] - cz), new THREE.Vector3(b.c[0] + b.h[0], (m.layout?.roofY ?? 1.5) + up, b.c[2] + b.h[2] - cz)]; this._outline = { at, box }; return box;
  }

  /** What the tyres smoked this step, into the air that flows round our car (render/Smoke.js, 'ultra' and up); the puffs keep out of its box. film: our car as a replay shows it ({ pos, vel, up, fwd, angVel, wheels }). */
  tyreSmoke(dt, film = null) {
    const E = this.effects, T = E.smoking.splice(0), S = this.renderer.post?.smoke, U = E.uniforms, own = this.vehicle, v = film || own; if (!S || (this.noRender && !this.smokeAlways)) { U.uBox.value.w = 0; return; }
    for (const t of T) if (Math.hypot(t.x - v.pos.x, t.z - v.pos.z) < 5.5) S.tyre(t.key, t, t.go, t.k, t.wide);
    if (S.on || S.tyres.length) {
      const root = this.model.root, C = (this._smokeCar ||= { wheels: [] }), R = own.spec.tyre.radius; root.updateMatrixWorld(true); let g = 0, n = 0; for (const w of v.wheels) if (film || w.contact) { g += w.hub.y - R; n++; }
      C.pos = v.pos; C.vel = v.vel; C.up = v.up; C.turn = v.angVel; C.matrix = root.matrixWorld; C.ground = n ? g / n : this.world.height(v.pos.x, v.pos.z); C.box = this.outline();
      C.wheels = v.wheels.slice(0, 4).map((w) => ({ x: w.hub.x, y: w.hub.y, z: w.hub.z, r: R, ax: w.headZ ?? v.fwd.z, ay: 0, az: -(w.headX ?? v.fwd.x), w: w.omega }));
      S.step(dt, C, E.wind, { dir: U.uSunDir.value, sun: U.uSunCol.value, sky: U.uSky.value, ground: U.uGround.value, noise: this.renderer.sky.uniforms.uNoise.value, shade: { map: U.uSunMap.value, on: U.uSunOn.value > 0.5, mat: U.uSunMat.value } });
    }
    if (S.on && S.at) U.uBox.value.set(S.at[0] + BOX[0] / 2, S.at[1] + BOX[2] / 2, BOX[0] / 2, 1); else U.uBox.value.w = 0;
  }

  /** How much of the sky the trees shut out over (x, z): 0 to 1. */
  crownsAt(x, z) {
    const V = this.world.view?.views; if (!V) return this.terrain.shadeAt?.(x, z) || 0;
    for (const v of V) { const T = v.terrain, a = x - v.region.cx, b = z - v.region.cz; if (T && Math.abs(a) < T.half && Math.abs(b) < T.half) return T.shadeAt(a, b); }
    return 0;
  }

  /** The truck's own lamps, and the villages' windows, by the hour and the switch (H): whether they are lit. */
  lampsOn() {
    const m = this.model, v = this.vehicle;
    const night = this.renderer.night;
    windowGlow(this.renderer.dark || 0);                             // (the villages' lit windows)
    const lights = this.lightsOn || night;
    m.setLights(lights);
    this.heads.forEach((h, i) => { h.intensity = lights && v.damage.lights[i] ? 150 : 0; });
    this.farBeam.intensity = lights ? 115 * ((v.damage.lights[0] ? 1 : 0) + (v.damage.lights[1] ? 1 : 0)) : 0;
    // (the road paint shining back in them)
    this.farBeam.getWorldPosition(this._retroP ||= new THREE.Vector3());
    retroLights(this._retroP, (this._retroD ||= new THREE.Vector3()).set(v.fwd.x, 0, v.fwd.z).normalize(), this.farBeam.intensity / 230 * 2.5);
    if (this.barLight) this.barLight.intensity = lights ? 160 : 0;
    // (what flies through their light catches it)
    { const n = lights ? (v.damage.lights[0] ? 1 : 0) + (v.damage.lights[1] ? 1 : 0) : 0; this.effects.setLamp(this._retroP, this._retroD, n * 1.1); }
    return lights;
  }

  /** The land and what stands on it, as the camera sees it from where it is now; dt s on (0: as it stands), ms: the time there is for building ground. */
  drawLand(dt, ms = 4) {
    const camPos = this.renderer.camera.position;
    beginTerrainFrame(this.terrain.budget > 100 ? 1e6 : ms);       // (the ground built a few ms a frame, render/Terrain.js; all there is round the start before the game shows, main.js)
    this.terrain.update(camPos, this.renderer.camera.getWorldDirection(this._viewDir || (this._viewDir = new THREE.Vector3())));
    seeThrough(camPos, this.cam.look, !this.building && !this.photo.on && (this.cam.vista ? this.scout.on : this.cam.orbit) ? 1 : 0);
    this.vegetation.update(this.renderer.camera, dt);
    this.rocks.update(this.renderer.camera);
    this.grass.update(this.renderer.camera, dt, this.grassPush());
    this.tea?.update(this.renderer.camera);
    this.water.update(this.renderer.camera, dt, this.renderer.sky.state.horizon);
    this.landmarks.update(this.renderer.camera, dt);
    if (!this.world.view) this.breakView.yard.update(this.renderer.camera.position);
    yardQuality(this.renderer.quality);
    { const dark = this.renderer.dark || 0; this.lampT = (this.lampT || 0) + dt; this.lamps.update(this.renderer.camera.position, (x, z, r, out) => this.landmarks.glowsNear(x, z, r, out), dark, burn(this.lampT, dark, this.rainK), this.lampT, dt); }
  }

  /** What mirrors the world: the ice of a lake (q: the graphics level drawn). */
  reflect(q = this.renderer.quality || this.quality()) {
    // (a frozen lake: its picture from under the ice on 'ultra', what the last picture shows on 'medium' and 'high', nothing on 'low')
    if (!this.noRender && !this.covered) this.world.view?.ice?.reflect(this.renderer.renderer, this.scene, this.renderer.camera, atLeast(q, 'ultra'), [...(this.grass.meshes || [this.grass.mesh]), this.tea?.mesh].filter(Boolean),
      (on) => { this.vegetation.cardsOnly?.(on); if (on) this.vegetation.mirrored?.(); }, this.renderer.postOn);
  }

  /** The ghost in the shape of the truck its run was driven in (G: { truck, cfg }): ours as it stands if it is the same, else that one made for it in the background. */
  dressGhost(G) {
    const V = this.ghostView, key = `${G.truck}:${G.cfg}`; if (V.key === key) return; V.strip(); V.key = key;
    const put = (m) => { const g = shapeOf(m); V.wear(key, g); this.renderer.warm(V.group).catch(() => {}); };
    if (G.truck === this.truckId && G.cfg === (this.build || '')) { put(this.model); return; }
    const spec = truckSpec(G.truck, G.cfg || undefined); (MODEL_BODIES.has(spec.style) && !truckAsset(spec.style) ? loadTruckAsset(spec.style) : Promise.resolve()).then(() => idle(12)).then(() => { if (V.key !== key) return; const m = modelFor(spec, G.truck, '#888888', { driver: 'nobody' }); put(m); m.dispose(); }).catch((e) => console.warn('ghost', e));
  }

  /** What the room hears about us beside the truck's motion: which truck, its build, paint, lights and winch line. */
  netExtra(lights) {
    const W = this.vehicle.winch;
    let winch = null;
    if (W.attached) {
      winch = W.kind === 'tree' || W.kind === 'ground'
        ? { to: W.kind, a: [W.anchor.x, W.anchor.y, W.anchor.z], f: [W.fairlead.x, W.fairlead.y, W.fairlead.z], len: W.len, ten: W.tension }
        : { to: W.target, a: [W.anchorLocal.x, W.anchorLocal.y, W.anchorLocal.z], f: [W.fairlead.x, W.fairlead.y, W.fairlead.z], len: W.len, ten: W.tension, rate: W.rate || 0 };
    }
    return { truck: this.truckId, cfg: this.build, help: this.helpOn, paint: this.myColor, look: this.look, driver: this.driver, lights, winch, load: this.cargo ? `${this.cargo.kind}:${this.cargo.count}` : '' };
  }

  /** Every truck there is, ours and friends', as the people about the place see them (game/Folk.js Bystander.update, Company.moment). */
  trucksAbout() {
    // (what they would call it)
    const kind = (S) => (this._kinds ||= new Map()).get(S.id) || this._kinds.set(S.id, S.road ? 'sport' : S.engine?.electric ? 'electric' : S.id === 'mule' ? 'jeep' : S.mass > 3100 ? 'big' : 'truck').get(S.id);
    const of = (T, spec, x, z, q, vx, vz) => { const h = spec.hull[0].h; T.x = x; T.z = z; T.vx = vx; T.vz = vz; T.yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); T.l = h[2]; T.w = h[0]; T.kind = kind(spec); return T; };
    const L = (this._about ||= []), v = this.vehicle; let n = 0;
    of((L[n++] ||= {}), this.spec, v.pos.x, v.pos.z, v.quat, v.vel.x, v.vel.z);
    L[0].dirty = this.dirt > 0.35; L[0].dented = v.damage.dents.length > 2;
    for (const r of this.remotes.values()) {
      if (!r.model.root.visible) continue;
      const T = of((L[n++] ||= {}), r.spec, r.model.root.position.x, r.model.root.position.z, r.model.root.quaternion, r.state?.vel?.[0] || 0, r.state?.vel?.[2] || 0);
      T.dirty = r.dirt > 0.35; T.dented = (r.dentN || 0) > 2;
    }
    L.length = n;
    return L;
  }

  /** A frame while paused: friends' trucks (and voice) go on, ours stands still for them, and the picture holds. */
  pausedFrame(dt) {
    this.aside(dt);
    // (a quarter of the frames: nothing moves in it but friends, and what the menu itself changes; and at once when the
    // window or the graphics' sharpness changed, which leaves the canvas blank until it is drawn again)
    const R = this.renderer, due = (this.pauseN = (this.pauseN || 0) + 1) % 4 === 1;
    // (the sun where the menu's slider puts it: its shadows go with it)
    if (due) R.updateSun(this.scout.on ? R.camera.position : this.model.root.position);
    if (!this.noRender && (due || this.pausedAt !== R.sized)) { this.pausedAt = R.sized; R.render(); }
  }

  /** What goes on while our own game stands still: friends' trucks (moved: whether they are seen to go on), the room, the voices. */
  aside(dt, moved = true) {
    this.report?.pause();
    if (moved) this.updateRemotes(dt);
    // (the people go on too while friends are about: those of a camp that lives here live for all of them)
    if (moved && this.rides && this.net?.connected && this.remotes.size) { this.updateRides(dt); this.updatePeople(dt); }
    this.voice?.update();
    this.updateRemoteRopes();
    // (a race with friends runs on by the room's clock, paused or not)
    if (this.events.inRace && this.events.racing) this.events.update(dt);
    if (this.net) {
      // our truck as it stands, told as still (it keeps its speed for when the game goes on)
      const v = this.vehicle;
      this._still = this._still || { vel: new THREE.Vector3(), angVel: new THREE.Vector3() };
      this.net.sendState(dt, Object.create(v, { vel: { value: this._still.vel }, angVel: { value: this._still.angVel } }), { ...this.netExtra(this.lightsOn || this.renderer.night), idle: 1 });
    }
  }

  /** Whether a page lies over the whole of the picture: the map, the garage, the dealer. */
  get covered() { return !!(this.mapOpen || this.garageOpen || this.dealerOpen); }

  /**
   * Whether the picture is left as it is: under a page it is drawn once more and then holds, until the page is gone or
   * its size changes. It was drawn every frame behind the garage, dimmed to a quarter, and behind the map, where none of
   * it is seen, all of the world beside the garage's own picture: the slowest screens of all on a slow card.
   */
  holds() {
    if (!this.covered) { this.heldAt = 0; return false; }
    if (this.heldAt === this.renderer.sized) return true;
    this.heldAt = this.renderer.sized || 1; return false;
  }

  /**
   * Watch the frame rate, holding it at 60: step the graphics down if it can't keep up (two 4 s spells running under
   * 52 fps, so one hitch, such as the open world building a map, doesn't), and back up toward the chosen setting once
   * it runs at a full 60 again (unless the last step up was soon stepped down again). The player's own choice is kept
   * as it is; where the game settled is where the next session starts (game/Quality.js), stepping up from there.
   */
  perf(dt) {
    // (autoStuck: a step up didn't hold in a session not long ago, game/Quality.js: none tried in this one)
    const p = this.perfState || (this.perfState = { t: 0, n: 0, sum: 0, fps: 60, grace: 6, slow: 0, fast: 0, upAt: -1e9, stuck: !!this.autoStuck, clock: 0 });
    // (nothing of the world drawn: nothing to judge its graphics by)
    if (this.heldAt) { p.t = p.n = p.sum = 0; p.slow = p.fast = 0; p.grace = Math.max(p.grace, 4); return; }
    p.t += dt; p.n++; p.sum += dt; p.clock += dt;
    if (p.t < 4) return;
    p.fps = p.n / p.sum;
    p.t = 0; p.n = 0; p.sum = 0;
    const gpu = this.report.since('graphics card'), draw = this.report.since('drawing (processor)') || 0;
    if (p.grace > 0) { p.grace -= 4; return; }
    if (this.noRender || p.stepping) return;
    const says = verdict({ fps: p.fps, hz: this.hz, gpu, draw, coming: !(this.world.complete ?? true) });
    if (this.finer(says, gpu, p) || this.coarser(says, gpu, draw, p) || this.settings.autoQuality === false) return;
    const now = LEVELS.indexOf(this.quality()), chosen = LEVELS.indexOf(this.settings.quality || 'high');
    p.slow = says === 'slow' ? p.slow + 1 : 0;
    p.fast = says === 'fast' ? p.fast + 1 : 0;
    let to = now;
    let failed = false;
    if (p.slow >= 2 && now > 0) {
      to = now - 1;
      // (it couldn't hold the level it went back up to: at once, or again and again, in the open and not in the woods. Up and down it went all day,
      // each time with its shaders and its message)
      if (p.upAt > 0) p.ups = (p.ups || 0) + 1;
      if (p.clock - p.upAt < 30 || p.ups >= 2) p.stuck = failed = true;
    } else if (p.fast >= 3 && now < chosen && !p.stuck && (this.world.complete ?? true) && (LEVELS[now + 1] !== 'max' || roomForMax(gpu, 1000 / Math.min(60, this.hz || 60), this.renderer.extra))) { to = now + 1; p.upAt = p.clock; }
    // (a step up only once the open world's maps are all in: tried while they came in, a slow spell that was theirs
    // counted against the level, and it was given up on for sessions to come)
    if (to === now) return;
    // (the step is made once the level's shaders are compiled: changeQuality. Nothing is judged meanwhile)
    const level = LEVELS[to];
    p.stepping = true;
    p.slow = 0; p.fast = 0;
    // ('max' starts at its plain size: the finer picture 'ultra' was given is that card's room, needed now)
    this.changeQuality(level, () => { this.autoQuality = level; if (level === 'max' && this.renderer.extra) { this.renderer.extra = 0; this.onExtra?.(0); } }).then((done) => {
      p.stepping = false;
      p.slow = 0; p.fast = 0; p.grace = 8; p.t = 0; p.n = 0; p.sum = 0;
      if (!done) return;
      if (!atLeast(level, 'ultra') && this.renderer.extra) { this.renderer.extra = 0; this.onExtra?.(0); }
      this.onAutoQuality?.(level, failed);                   // (kept for the next session's start: game/Quality.js)
      this.hud.toast(to < now ? `Graphics set to ${levelName(level)} to keep it smooth (Esc to change)` : `Graphics up to ${levelName(level)}: this ${this.card?.kind === 'card' ? 'graphics card' : 'machine'} has the room`, false, 5);
    });
  }

  /**
   * At the top ('max', or 'ultra' for a card that doesn't hold that) there is no level above: what room the card has left goes into a finer picture (Renderer.setExtra), a step at a
   * time while the next would still leave it some, and back a step when it has none (before any level is given up). Only
   * where the browser tells the card's time. True if the picture was changed.
   */
  finer(says, gpu, p) {
    const R = this.renderer, n = R.extra || 0, budget = 1000 / Math.min(60, this.hz || 60);
    if (!atLeast(R.quality, 'ultra') || gpu === null) { p.room = 0; return false; }
    if (n > 0 && (says === 'slow' || gpu > budget * 0.85)) { p.room = -8; if (R.setExtra(n - 1)) { p.grace = 4; p.slow = 0; this.onExtra?.(n - 1); return true; } return false; }
    // (the next step is some 1.44 times the pixels)
    p.room = says === 'fast' && gpu * 1.44 < budget * 0.6 && (this.world.complete ?? true) ? (p.room || 0) + 1 : Math.min(0, p.room || 0);
    // (where 'max' is to be tried, its room is kept for that)
    if (p.room < 3 || n >= 4 || (R.quality === 'ultra' && this.settings.quality === 'max' && !p.stuck)) return false;
    p.room = 0;
    if (!R.setExtra(n + 1)) return false;
    p.grace = 4; this.onExtra?.(n + 1); return true;
  }

  /**
   * On 'low' there is no level below: a card still too slow for it draws fewer of the screen's pixels (Renderer.setCoarse), a
   * step at a time, and more again once it has the room. Whoever picked the level: a coarser picture that moves. Only
   * where the card is what is slow. True if the picture was changed, or is still to come back before a level goes up.
   */
  coarser(says, gpu, draw, p) {
    const R = this.renderer, n = R.coarse || 0; if (R.quality !== 'low') { p.low = p.back = 0; return false; }
    const to = coarseStep(p, { n, most: COARSE.length - 1, says, gpu, draw, fps: p.fps, hz: this.hz, clock: p.clock });
    if (!R.setCoarse(to)) return n > 0;
    p.grace = 4; this.onCoarse?.(to);
    return true;
  }

  /**
   * A change of the graphics level (the player's in the menu, or the game's own step: perf), made from the frame its
   * shaders are ready: they are compiled first, in the background (render/Renderer.js warm), the game drawn at the
   * level it had meanwhile. Changed at once, the next frames compiled every material's shader over again for the new
   * level (between 'low' and the others the frame is drawn onto the screen or into a target: three.js keeps a program
   * for each) and the game stood still for it, a second or several on Windows: just when a machine was already short
   * of frames.
   * set(): the change itself (the level then comes from quality()). Resolves true once made; false if another change
   * was asked for meanwhile (the last one asked is the one made).
   */
  changeQuality(level, set) {
    const R = this.renderer;
    this.levels ||= new LevelSwitch(
      (q) => { R.warming = q; return R.warm(this.scene, q, () => idle(6)); },   // (and what joins the scene meanwhile is compiled for it)
      () => { R.warming = null; this.applyQuality(); });
    return this.levels.change(level, this.noRender ? level : R.quality, set);
  }

  /** A part of the frame done, and timed for the report. */
  timed(name, f) { const t = performance.now(); f(); this.report.part(name, performance.now() - t); }

  /** How the game runs on this machine, to copy (ui/PerfMeter.js FrameReport; the pause menu). */
  perfReport() {
    const R = this.renderer, gl = R.renderer.getContext(), S = this.settings, all = this.rides?.all || [], took = this.people?.took || [], info = R.renderer.info;
    return this.report.text([
      ['card', this.card?.name || ''], ['graphics', `${R.quality}${S.quality && S.quality !== R.quality ? ` (set: ${S.quality})` : ''}, drawn at ${gl.drawingBufferWidth} x ${gl.drawingBufferHeight} for a screen of ${Math.round(innerWidth * (window.devicePixelRatio || 1))} x ${Math.round(innerHeight * (window.devicePixelRatio || 1))}, ${this.hz} a second`],
      ['processor threads', navigator.hardwareConcurrency || ''], ['where', `${this.world.regionDefAt?.(this.vehicle.pos.x, this.vehicle.pos.z)?.map.name || this.world.map.name}, ${this.weather}, hour ${S.hour}`],
      ['maps', this.maps ? `${this.world.regions.length} of ${this.world.total} in: ${Object.entries(Object.values(this.maps.from).reduce((n, f) => ({ ...n, [f]: (n[f] || 0) + 1 }), {})).map(([f, n]) => `${n} ${f}`).join(', ')}` : ''],
      ['on the card', `${info.memory.geometries} shapes, ${info.memory.textures} pictures, ${info.programs?.length ?? '?'} shaders`],
      ["the people's trucks", `${all.length}, ${all.filter((r) => r.rider).length} driving, ${all.filter((r) => r.far).length} of them from a friend's game, time for ${this.rides?.budget ?? 0} ms`],
      ...(this.wildlife ? [['animals', `${this.wildlife.wild.all.length}, ${this.wildlife.shown ?? 0} in sight, ${this.wildlife.wild.thoughts} thoughts${this.wildlife.wild.took.length ? `, ${(this.wildlife.wild.took.reduce((a, b) => a + b, 0) / this.wildlife.wild.took.length).toFixed(0)} ms each (in the background)` : ''}`]] : []),
      ['people', `${this.people?.here.length ?? 0} about${took.length ? `, a thought ${(took.reduce((a, b) => a + b, 0) / took.length).toFixed(0)} ms (in the background)` : ''}`], ['friends', this.remotes.size],
    ]);
  }

  /** The frame rate's readout (ui/PerfMeter.js: F3, or the pause menu), shown or not. */
  showPerf(on) {
    const el = document.getElementById('perf');
    if (!el) return;
    this.meter ||= new PerfMeter(el, this.renderer.renderer);
    this.meter.show(on);
    this.onPerf?.(this.meter.on);
  }

  /** The graphics level drawn now: the player's choice, or lower for the while the frame rate needs it (perf). */
  /**
   * Mud on the camera's glass (render/Lens.js) in every view from outside the cab: what the tyres fling, the more the
   * nearer the camera is to them. (From the driver's seat it is on the windscreen.) A cut to another camera: a clean one.
   */
  lensMud(dt, v, fling, over = 0) {
    const on = this.settings.lensMud !== false && this.cam.mode !== 'cab' && !this.building, Rn = this.renderer;
    Rn.lensOn = on;
    this.effects.onGlass = on ? (this._onGlass ||= (x, y, s, c, what) => { const L = this.renderer.lens; if (what === ON_GLASS.WATER) L.wet(x, y, Math.min(0.026, s)); else if (what === ON_GLASS.DRY) L.dust(s, c); else if (Math.random() < 0.6) L.hit(x, y, s, c); }) : null;
    if (!on) { Rn.lens?.clean(); return; }
    Rn.lens ||= new Lens();
    if (this.lensFor !== this.cam.mode) { this.lensFor = this.cam.mode; Rn.lens.clean(); }
    // (the back tyres throw it up behind them, at a camera following)
    let k = fling, col = null;
    for (let i = 0; i < 4; i++) {
      const w = v.wheels[i];
      if (!w.contact || w.surf.name !== 'mud') continue;
      col ||= this.effects.colors[w.surf.id];
      if (i > 1) k += Math.max(0, Math.abs(w.spin) - 2) * 0.03 + (w.sink || 0) * Math.max(0, Math.abs(v.speed) - 2) * 0.12;
    }
    const near = { chase: 1, far: 0.45, side: 0.8, front: 0.8 }[this.cam.mode] ?? 1.35, c = col || [0.15, 0.11, 0.075], L = this.effects.uniforms;
    (Rn.dayOn ||= new THREE.Color()).copy(L.uSky.value).multiplyScalar(0.62).add(_day.copy(L.uSunCol.value).multiplyScalar(0.3));
    Rn.lens.update(dt, col ? Math.min(1, k * near) : 0, [c[0] * 0.85, c[1] * 0.83, c[2] * 0.8], Math.min(1, this.rainK * 0.5 + (v.waterDepth > 0.9 && Math.abs(v.speed) > 3 ? 0.6 : 0)),
      // (the water thrown up, and the odd drop of the rain)
      Math.min(1, over * near + this.rainK * 0.13));
  }

  quality() { return this.autoQuality || this.settings.quality || 'high'; }

  applyQuality() {
    const q = this.quality();
    this.renderer.setQuality(q); previewLevel(q);
    this.effects.rich = { max: 1.4, ultra: 1.15, high: 1, medium: 0.7, low: 0.42 }[q] ?? 1;
    this.treeRange();
    this.terrain.split = q === 'max' ? 3.4 : q === 'ultra' ? 2.5 : q === 'high' ? 2.1 : q === 'medium' ? 1.8 : 1.5;
    this.terrain.setQuality(q);
    this.grass.setQuality(q); this.wildlife?.setQuality(q);
    this.tea?.setQuality(q); this.skids?.setQuality(q); this.leaves?.setQuality(q);
  }

  updateRemoteRopes() {
    this.remoteRopes = this.remoteRopes || new Map();
    const used = new Set();
    for (const rv of this.remotes.values()) {
      const w = rv.state?.winch;
      if (!w) continue;
      used.add(rv.id);
      let rope = this.remoteRopes.get(rv.id);
      if (!rope) { rope = new this.rope.constructor(this.scene); this.remoteRopes.set(rv.id, rope); }
      const root = rv.model.root;
      const a = new THREE.Vector3(...w.f).applyQuaternion(root.quaternion).add(root.position);
      let b;
      if (w.to === 'tree' || w.to === 'ground') b = new THREE.Vector3(...w.a);
      else if (w.to === this.net.id) b = new THREE.Vector3(...w.a).applyQuaternion(this.model.root.quaternion).add(this.model.root.position);
      else { const t = this.remotes.get(w.to); if (!t) { rope.update(null); continue; } b = new THREE.Vector3(...w.a).applyQuaternion(t.model.root.quaternion).add(t.model.root.position); }
      rope.update(a, b, w.len - a.distanceTo(b));
    }
    // (and theirs, who winch themselves out to a tree: game/Pilot.js hook)
    for (const r of this.rides?.all || []) {
      const w = r.rope, root = this.rideViews.get(r.id)?.model.root;
      if (!w || !root?.visible) continue;
      used.add(r.id);
      if (!this.remoteRopes.has(r.id)) this.remoteRopes.set(r.id, new this.rope.constructor(this.scene));
      const f = r.v.winch.fairlead, a = new THREE.Vector3(f.x, f.y, f.z).applyQuaternion(root.quaternion).add(root.position), b = new THREE.Vector3(...w.a);
      this.remoteRopes.get(r.id).update(a, b, w.len - a.distanceTo(b));
    }
    for (const [id, rope] of this.remoteRopes) if (!used.has(id)) rope.update(null);
  }
}

export { MAP_HALF, SURFACES };
