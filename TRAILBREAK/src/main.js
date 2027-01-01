// Start screen -> join a room (or drive alone) -> build the map's world -> drive.
import { generateWorld } from './world/WorldGen.js';
import { mapById } from './world/maps/index.js';
import { World } from './world/World.js';
import { WORLD_DEFS } from './world/maps/world.js';
import { RegionsPage, LOOK, worldPicture, mapPicture, crossfade, wear } from './ui/Regions.js';
import { showUpdates } from './ui/Updates.js';
import { windowBar } from './ui/WindowBar.js';
import { previewLevel } from './ui/GaragePreview.js';
import { OpenWorld } from './world/OpenWorld.js';
import { WorldLoader } from './world/WorldLoader.js';
import { homeOf } from './world/homes.js';
import { WorldView } from './render/WorldView.js';
import { TRUCKS } from './physics/trucks.js';
import { buildSummary, decodeBuild } from './physics/Upgrades.js';
import { Garage } from './ui/Garage.js';
import { TruckView } from './ui/TruckView.js';
import { showroomFor } from './ui/Showroom.js';
import { Career, TRUCK_PRICES, money } from './game/Career.js';
import { Renderer } from './render/Renderer.js';
import { TerrainRenderer, RELIEF } from './render/Terrain.js';
import { loadGround } from './render/Ground.js';
import { Vegetation } from './render/Vegetation.js';
import { Grass } from './render/Grass.js';
import { Tea } from './render/Tea.js';
import { Rocks } from './render/Rocks.js';
import { Water } from './render/Water.js';
import { RoadMarkings } from './render/RoadMarkings.js';
import { RoadWear } from './render/RoadWear.js';
import { Landmarks } from './render/Landmarks.js';
import { photosReady } from './render/Photos.js';
import { loadYard } from './render/Yard.js';
import { Effects, Rope } from './render/Effects.js';
import { MUD_TINT } from './render/TruckModel.js';
import { kinds } from './render/Kinds.js';
import { loadTruckAsset } from './render/TruckAssets.js';
import { loadDriverAssets } from './render/DriverAssets.js';
import { DRIVERS, DRIVER_IDS, FIRST_DRIVER, driverId } from './game/Drivers.js';
import { Input } from './core/Input.js';
import { Game, soloBeaconsKey } from './core/Game.js';
import { decodeLayout } from './game/Props.js';
import { Audio } from './audio/Audio.js';
import { NetClient } from './net/NetClient.js';
import { Voice } from './net/Voice.js';
import { VoicePanel } from './ui/VoicePanel.js';
import { HUD } from './ui/HUD.js';
import { TouchControls, isTouchDevice } from './ui/Touch.js';
import { PageKeys } from './ui/PageKeys.js';
import { LoadBar } from './ui/LoadBar.js';
import { keepSaves } from './core/Saves.js';
import { idle, setPlaying } from './core/Idle.js';
import { PAINTS, PAINT_NAMES, cleanLook } from './game/Stickers.js';
import { STATIONS } from './game/Radio.js';
import { startLevel, ownLevel, rememberLevel, cardAdvice, afterReset, levelName } from './game/Quality.js';

const $ = (id) => document.getElementById(id);
// the worlds to drive (world/maps/world.js), each its maps joined into one: the Wilds first, all off-road, and the road
// world from the coast to the snow
const MAPS = WORLD_DEFS, MAP_IDS = Object.keys(MAPS), DEFAULT_MAP = MAP_IDS[0];
const STORE = 'trailbreak.settings';
// (the Windows app: the saves are in a file as well, and the newer of the two is what the game starts with. Before anything reads them)
let keepNow = null;
try { keepNow = keepSaves(window.trailbreakDesktop, localStorage); } catch { /* storage blocked */ }
addEventListener('pagehide', () => keepNow?.());

const settings = Object.assign({ name: '', map: DEFAULT_MAP, truck: 'thar', driver: FIRST_DRIVER, paint: PAINTS[0], hour: 16.5, weather: 'clear', shadows: true, sound: true, assist: true, rumble: true, fullscreen: true, quality: 'high', autoQuality: true, damage: 'cosmetic', builds: {} }, (() => {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; }
})());
if (!settings.builds || typeof settings.builds !== 'object') settings.builds = {};
if (!settings.looks || typeof settings.looks !== 'object') settings.looks = {};      // (what each car wears: game/Stickers.js)
settings.driver = driverId(settings.driver);
/** Who rides beside you (Settings: Passenger): as picked, or until then the first of them who isn't at the wheel; null: nobody. */
const beside = () => (settings.passenger === 'nobody' ? null : DRIVERS[settings.passenger] && settings.passenger !== settings.driver ? settings.passenger : ['freya', 'arjun'].find((d) => d !== settings.driver));
// the Mahindra Thar is the truck to start in: everyone who had another picked gets it once (and can pick theirs again)
if (!settings.tharDefault) { settings.truck = 'thar'; settings.tharDefault = 1; }
// the game is the Wilds now, off-road from the first metre: everyone starts there once (the road world is one click away)
if (!settings.wildsDefault) { settings.map = DEFAULT_MAP; settings.wildsDefault = 1; }
// crashes only dent and break glass now: everyone gets that once (the menu still has forgiving and realistic)
if (!settings.lookDamage) { settings.damage = 'cosmetic'; settings.lookDamage = 1; }
// the graphics stepped down for a slow spell used to be kept: everyone who never picked them gets high back once (the
// game steps down for the session only now, Game.perf)
if (!settings.qualityKept) { if (settings.autoQuality !== false) settings.quality = 'high'; settings.qualityKept = 1; }
// it could settle low, and stay there for sessions, because the maps were being built on this computer meanwhile: judged
// anew once, now that they come built and only the graphics card itself counts against the graphics (game/Quality.js verdict)
if (settings.qualityKept < 2) { delete settings.autoStart; settings.autoHold = 0; settings.finer = 0; settings.qualityKept = 2; }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* storage blocked */ } };
// the Windows app's window: over the whole screen from the start, or with a bar in the game's colours (ui/WindowBar.js).
// Left or taken up with F11, it is kept for the next time, as the settings' box is
windowBar(window.trailbreakDesktop, {
  full: settings.fullscreen !== false,
  keep: (on) => { if ((settings.fullscreen !== false) !== on) { settings.fullscreen = on; save(); } $('opt-full').checked = on; },
});
// the trucks on the pages drawn as finely as the game last was on this computer
previewLevel((settings.autoQuality !== false && settings.autoStart) || settings.quality || 'high');
// nothing on a page is picked up and carried off by a drag (style.css has the marking of text)
addEventListener('dragstart', (e) => e.preventDefault());
/**
 * Another game's server to play on (?server=ws://192.168.1.5:47610, or wss://trailbreak-xxxx.onrender.com): the Windows
 * app joins a friend's game this way, so this page, and with it your own career, trucks and settings, stays your own.
 */
const SERVER = (() => { const v = new URLSearchParams(location.search).get('server'); return v && /^wss?:\/\/[a-z0-9.\-[\]:]+$/i.test(v) ? v.toLowerCase() : null; })();
/** The Windows app playing on this PC's own server (not a friend's, nor an online one). */
const OWN_PC = !!window.trailbreakDesktop && !SERVER;
const garage = new Garage();
// the career: money, the trucks and parts owned (players from before careers keep their truck and its parts)
const career = new Career({ truck: settings.truck, builds: settings.builds });
if (!career.ownsTruck(settings.truck)) settings.truck = career.trucks[0];

// ---------------------------------------------------------------- lobby
/** again: come back to after a room that couldn't be joined, { room: the code asked for }. */
function lobby(again = null) {
  const params = new URLSearchParams(location.search), off = new AbortController(), heard = { signal: off.signal };   // (its listeners go when it does)
  $('name').value = settings.name || '';
  $('room').value = (again?.room ?? params.get('room') ?? '').toUpperCase();
  // the maps (an invite link, or the address after a game in a room, names its room and that room's map)
  const linkRoom = (params.get('room') || '').toUpperCase(), linkMap = MAP_IDS.includes(params.get('map')) ? params.get('map') : null;
  if (linkMap) settings.map = linkMap;
  if (!MAP_IDS.includes(settings.map)) settings.map = DEFAULT_MAP;
  const mapsEl = $('maps'), pick = (id) => {
    settings.map = id; save();
    // another map than the link's room drives: that room code goes, and a new room opens on the map picked
    if (linkRoom && linkMap && id !== linkMap && $('room').value.trim().toUpperCase() === linkRoom) {
      $('room').value = '';
      const url = new URL(location.href);
      url.searchParams.delete('room'); url.searchParams.delete('map');
      history.replaceState(null, '', url);
    }
    showMaps();
  };
  // the page is the place picked: its photograph, its colours, what it is like; the others small beneath
  const showMaps = () => {
    const id = settings.map, M = MAPS[id], L = LOOK[id] || {};
    wear(id); crossfade($('home-photo'), worldPicture(id));
    $('home-kind').textContent = [M.level, L.kind].filter(Boolean).join(' · '); $('home-name').textContent = M.name; $('home-tag').textContent = M.tagline || M.blurb;
    $('home-chips').innerHTML = (L.chips || []).map((c) => `<span>${c}</span>`).join('');
    if (!mapsEl.children.length) for (const m of MAP_IDS) {
      const b = document.createElement('button'); b.className = 'map-opt'; b.dataset.id = m; b.title = MAPS[m].name; b.setAttribute('role', 'radio');
      b.innerHTML = `<img src="${worldPicture(m)}" alt="" draggable="false"><b>${LOOK[m]?.short || MAPS[m].short || MAPS[m].name}</b>`; b.onclick = () => pick(m); mapsEl.appendChild(b);
    }
    for (const b of mapsEl.children) { const on = b.dataset.id === id; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); }
    const code = $('room').value.trim().toUpperCase();
    $('map-note').textContent = !code ? M.note || ''
      : code === linkRoom && linkMap && id === linkMap ? `Room ${code} drives ${MAPS[linkMap].name}. Pick another region to open a new room there.`
        : 'Joining a room: you drive the region it was opened on.';
    $('go-sub').textContent = code ? `Join room ${code}` : OWN_PC ? 'On your own, or let friends on your Wi-Fi in (Esc)' : 'Friends can join you';
  };
  const regions = new RegionsPage($('regions'), { onPick: pick, onClose: () => $('open-regions').focus() });
  $('open-regions').onclick = () => regions.show(settings.map);
  $('room').addEventListener('input', showMaps, heard);
  showMaps();
  // the picked truck in 3D, with its build and paint
  const view = new TruckView($('truck-view'), { bare: true });
  const showView = () => {
    view.show(settings.truck, settings.builds[settings.truck], settings.paint, settings.driver, cleanLook(settings.looks[settings.truck]));
    $('truck-view-name').textContent = (TRUCKS[settings.truck] || TRUCKS.ranger).name;
  };
  const showBuild = () => {
    const base = TRUCKS[settings.truck] || TRUCKS.ranger;
    $('build-name').textContent = `${buildSummary(base, decodeBuild(base, settings.builds[base.id] || ''))}`;
    $('lobby-money').innerHTML = `<b>${money(career.money)}</b>`;
    showView();
  };
  // the car: chosen in the showroom (ui/Showroom.js), yours to drive or the dealer's price
  const showroom = showroomFor($('showroom'));
  const showTrucks = () => {
    const t = TRUCKS[settings.truck] || TRUCKS.ranger;
    $('choose-car-sub').textContent = `${t.name} · ${t.road ? 'sports car' : 'off-road'}`;
  };
  $('choose-car').onclick = () => {
    view.stop();
    showroom.open({
      title: 'Choose your truck', about: 'Drag to turn it round, scroll to come closer.',
      current: settings.truck, paint: settings.paint, builds: settings.builds, looks: settings.looks,
      owns: (id) => career.ownsTruck(id),
      action: (id) => {
        const t = TRUCKS[id], price = TRUCK_PRICES[id] ?? 0;
        if (id === settings.truck) return { label: 'Selected', enabled: false };
        const pick = () => { settings.truck = id; save(); showroom.close(); };
        if (career.ownsTruck(id)) return { label: 'Select this one', enabled: true, run: pick };
        if (!career.canAfford(price)) return { label: `Need ${money(price)}`, enabled: false, note: `The ${t.name} costs ${money(price)} and you have ${money(career.money)}: win events, survey beacons and tow friends out to earn it.` };
        return { label: `Buy for ${money(price)}`, enabled: true, run: () => { if (career.buyTruck(id)) pick(); } };
      },
      onClose: () => { showTrucks(); showBuild(); },
    });
  };
  showTrucks();
  showBuild();
  $('open-garage').onclick = async () => {
    const code = await garage.open({ truckId: settings.truck, code: settings.builds[settings.truck], paint: settings.paint, fitLabel: 'Use this build', career, world: settings.map, who: settings.name,
      look: cleanLook(settings.looks[settings.truck]), onLook: (c) => { settings.looks[settings.truck] = c; save(); }, onPaint: (c) => { settings.paint = c; save(); markPaint(); } });
    if (code) { settings.builds[settings.truck] = code; save(); }
    showBuild();
  };
  const paintsEl = $('paints'), markPaint = () => { for (const c of paintsEl.children) c.classList.toggle('sel', c.dataset.c === settings.paint); };
  paintsEl.innerHTML = '';
  for (const [i, p] of PAINTS.entries()) {
    const b = document.createElement('button');
    b.className = 'paint'; b.dataset.c = p;
    b.style.background = p;
    b.title = PAINT_NAMES[i]; b.setAttribute('aria-label', PAINT_NAMES[i]);
    b.onclick = () => { settings.paint = p; save(); markPaint(); showView(); };
    paintsEl.appendChild(b);
  }
  markPaint();
  // who is at the wheel
  const driversEl = $('drivers');
  driversEl.innerHTML = '';                           // (laid out again after a room that couldn't be joined)
  for (const id of DRIVER_IDS) {
    const b = document.createElement('button'), on = settings.driver === id;
    b.className = 'driver' + (on ? ' sel' : '');
    b.title = `${DRIVERS[id].name}: ${DRIVERS[id].wears.toLowerCase()}`;
    b.innerHTML = `<img src="/assets/thumbs/drivers/${id}.webp" alt="" draggable="false"><b>${DRIVERS[id].name}</b>`;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on);
    b.onclick = () => { settings.driver = id; save(); for (const c of driversEl.children) { c.classList.toggle('sel', c === b); c.setAttribute('aria-checked', c === b); } showView(); };
    driversEl.appendChild(b);
  }
  return new Promise((resolve) => {
    const go = (online, quick = false) => {
      fullscreen();                                   // (inside the click: the only time a browser allows it)
      settings.name = ($('name').value.trim() || 'Driver').slice(0, 20);
      save();
      off.abort();
      view.dispose(); regions.hide(); regions.dispose();  // the game wants the GPU
      resolve({ online, quick, room: quick ? '' : $('room').value.trim().toUpperCase(), map: settings.map });
    };
    $('go').onclick = () => go(true);
    $('quick').onclick = () => go(true, true);
    // (the app's server is this PC's own: nobody else looks for a game on it)
    $('quick').classList.toggle('hidden', OWN_PC);
    $('solo').onclick = () => go(false);
    for (const id of ['room', 'name']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') go(true); }, heard);
  });
}

/**
 * The game full screen (a browser allows it only from a click or a key press: the lobby's buttons), and a phone held
 * landscape where it lets a page ask. Unless the settings turn it off.
 *
 * Esc is the pause menu's key. In the Windows app the window itself goes full screen, and Esc is the game's as ever. In a
 * browser Esc leaves full screen, and the page isn't told of the key: Chrome and Edge give it to a page that asks (then
 * Esc held down leaves); in the others, full screen left with it opens the menu all the same, and Resume goes back to it.
 */
function fullscreen() {
  if (settings.fullscreen === false) return;
  const own = window.trailbreakDesktop?.fullScreen;
  if (own) { own(true); return; }
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  Promise.resolve(req.call(el, { navigationUI: 'hide' })).then(() => { navigator.keyboard?.lock?.(['Escape'])?.catch(() => {}); return screen.orientation?.lock?.('landscape'); }).catch(() => {});
}

/** Out of full screen again. */
let leaving = false;
function windowed() {
  const own = window.trailbreakDesktop?.fullScreen;
  if (own) { own(false); return; }
  if (!document.fullscreenElement) return;
  leaving = true; document.exitFullscreen().catch(() => { leaving = false; });
}

/** What is worth knowing on the way there. */
const TIPS = [
  'Stuck? Stop spinning the wheels: they only dig. Low range (L), lock the diffs (X), and back out the way you came.',
  'Let the tyres down with P before soft ground and they stand on it instead of cutting into it. Pump them up again for the road.',
  'F hooks the winch to a tree, a rock or a friend. Pull straight, and give it a little throttle.',
  'M opens the map. Press T there to travel to any camp you have seen.',
  'Winter tyres, studs, snow chains and sand tyres are in the garage, under Suspension and tyres.',
  'O sounds the horn. In the rainforest, somebody may answer.',
  'The car has a radio: the . key goes through its five stations, and past the last it is off. Friends hear the same song at the same moment.',
  'Not sure what lies ahead? Stop, and send the scout drone up with 5. F marks the place it looks at, and the way there is laid.',
  'Stripes, a number and your own words for the car are in the garage, under Paint and stickers.',
];
// (the loading screen's number and bar: ui/LoadBar.js)
let loadBar = null;
function showLoad(n) { $('load-pct').textContent = `${n}%`; $('load-bar').style.width = `${n}%`; $('load-gauge').setAttribute('aria-valuenow', n); }
/** What is being done now, and how far it is (0..1) where it can say. */
function setLoad(stage, label, f) {
  loadBar.stage(stage, f);
  if (label) $('load-label').textContent = label;
}
const VIEW_STAGES = { lay: 'Laying the rocks and the rivers', build: 'Putting up the camps', paint: 'Painting the ground', trees: 'Growing the trees', plant: 'Sowing the grass', shaders: 'Preparing the graphics' };

// ---------------------------------------------------------------- start
async function start() {
  const audio = new Audio(); audio.setRadio(settings.radio, settings.radioVol);
  let net = null, welcome = null, mapId = settings.map, again = null;
  for (;;) {
    const choice = await lobby(again);
    mapId = choice.map;
    audio.start().catch(() => {});                  // inside the click: browsers allow sound to start here
    if (!choice.online) break;
    $('lobby-msg').textContent = 'Connecting...';
    net = new NetClient({ name: settings.name, room: choice.room, map: choice.map, quick: choice.quick, server: SERVER });
    try {
      welcome = await net.connect();
      break;
    } catch (e) {
      $('lobby-msg').textContent = `${e.message} You can still drive alone.`;
      net = null; again = { room: choice.room };      // (the code stays: without it the next Drive opened an empty room of its own)
    }
  }
  let otherMap = null;
  if (net) {
    // the room drives the map it was opened on
    if (net.map && MAP_IDS.includes(net.map)) { if (net.map !== mapId) otherMap = mapId; mapId = net.map; }
    const url = new URL(location.href);
    url.searchParams.set('room', net.room);
    url.searchParams.set('map', mapId);
    history.replaceState(null, '', url);
  }
  const open = !!MAPS[mapId], M = MAPS[mapId] || mapById(mapId);
  document.querySelector('#loading h2').textContent = M.name;
  wear(mapId); crossfade($('load-photo'), worldPicture(mapId)); $('load-kind').textContent = LOOK[mapId]?.kind || '';
  { const tips = [M.note, ...TIPS].filter(Boolean); let n = 0; const next = () => { if ($('loading').classList.contains('hidden')) { clearInterval(turn); return; } $('load-tip').textContent = tips[n++ % tips.length]; }, turn = setInterval(next, 7000); setTimeout(next, 0); }

  $('lobby').classList.add('hidden');
  $('loading').classList.remove('hidden');
  // (each map's and graphics level's times its own)
  const kind = () => `${mapId}/${autoQuality || settings.quality || 'high'}`;
  loadBar = new LoadBar(showLoad, { as: `${mapId}/${settings.autoStart || settings.quality || 'high'}` }).run();
  setLoad('read', 'Surveying the valley');
  let world, renderer, terrain, vegetation, rocks, grass, tea, water, landmarks, effects, breakView = null, game = null, loader = null, goLive;
  const live = new Promise((r) => { goLive = r; });
  // the graphics level this session starts at: where the last one settled on this machine, or by its graphics card the
  // first time (game/Quality.js). Told to the renderer as soon as there is one: the shaders compiled while the world
  // is put together are compiled for the level it will be drawn at (render/Renderer.js warm)
  let autoQuality = null, wasReset = false, card = cardAdvice();
  const startAt = () => {
    const gl = renderer.renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
    if (settings.autoQuality !== false) settings.quality = ownLevel(gpu, isTouchDevice());
    autoQuality = startLevel(settings, gpu, isTouchDevice());
    RELIEF.on = settings.quality === 'max'; RELIEF.mirror = ['high', 'ultra', 'max'].includes(settings.quality);               // (the ground's shader made with its depth from the start, where it may be drawn)
    let reset = 0; try { reset = +sessionStorage.getItem('trailbreak.glReset') || 0; } catch { /* no storage */ }
    const down = afterReset(autoQuality || settings.quality || 'high', reset);
    if (down) { autoQuality = down; wasReset = true; }
    card = cardAdvice(gpu);
    renderer.setShadows(settings.shadows !== false);
    renderer.extra = settings.finer || 0; renderer.coarse = settings.coarse || 0;
    previewLevel(autoQuality || settings.quality || 'high');
    renderer.setQuality(autoQuality || settings.quality || 'high');
    loadBar.kind(kind());
  };
  if (open) {
    // the open world: its maps built in workers (or taken from storage), the map of the truck's home first (after the
    // ones it is laid onto); the game starts on it and the others join as they come in, with no loading screen for them
    const home = homeOf(settings.truck, mapId), start = home.region;
    world = new OpenWorld(M, home);
    renderer = new Renderer($('app'));
    startAt();
    effects = new Effects(renderer.scene);
    const S = world.regionDef(M.start).map;
    renderer.setAtmosphere(S.atmosphere);
    effects.setPalette(S.dust);
    if (S.mudTint) MUD_TINT.setRGB(...S.mudTint);
    const view = await WorldView.create(world, renderer, { quality: autoQuality || settings.quality, audio, effects });
    // (the loading bar: the start map and those built before it, each its share)
    const early = WorldLoader.before(start), part = new Map();
    loader = new WorldLoader({ onProgress: (id, f, label) => {
      if (!early.has(id) || game) return;
      part.set(id, f);
      let sum = 0; for (const v of part.values()) sum += v;
      setLoad('read', label === 'Ready' ? null : id !== start ? `${world.regionDef(id).map.name}: ${label}` : label, sum / early.size);
    } });
    let started, failed;
    const first = new Promise((ok, fail) => { started = ok; failed = fail; });
    world.loading = loader.load(start, async (id, data) => {
      // (the others once the game is under way: the start map's loading screen is for it alone)
      if (id !== start) await live;
      const region = world.add(id, id === start ? data : await World.make(data, () => idle(6)));
      if (region.id !== start) await idle();
      const draw = () => view.add(region, region.id === start ? { onStage: (s, f) => setLoad(s, VIEW_STAGES[s], f), slice: Infinity } : {});
      // (a file that didn't come, a card short of room for a moment: once more. It was left ground to drive on with nothing drawn there)
      await draw().catch(async (e) => { console.warn(`drawing ${id}, again`, e); await new Promise((r) => { setTimeout(r, 2000); }); return draw(); });
      if (region.id === start) started(); else game?.regionIn(region);
    }, (id, e) => {
      console.error(`the open world: ${id}`, e);
      if (id === start) { failed(e); return; }
      if (!world.byId.has(id)) world.missing = (world.missing || 0) + 1;
      live.then(() => game?.hud.toast(`${world.regionDef(id).map.name} could not be loaded: it is left out this time`, true, 8));
    }).catch((e) => { console.error('the open world', e); failed(e); });
    await first;
    ({ terrain, vegetation, grass, tea, rocks, water, landmarks, breakView } = view);
    world.view = view;
  } else {
    const data = await generateWorld({ map: M, onProgress: (f, label) => setLoad('read', label, f) });
    world = new World(data);
    setLoad('paint', VIEW_STAGES.paint);
    await new Promise((r) => setTimeout(r, 0));
    renderer = new Renderer($('app'));
    startAt();
    renderer.setAtmosphere(M.atmosphere);
    const ground = await loadGround(M.ground, autoQuality || settings.quality).catch((e) => { console.warn('ground textures', e); return null; });
    terrain = new TerrainRenderer(world, renderer.scene, { ground, onProgress: (f) => setLoad('paint', null, f) });
    setLoad('trees', VIEW_STAGES.trees);
    await new Promise((r) => setTimeout(r, 0));
    vegetation = await Vegetation.create(world, renderer, (f) => setLoad('trees', null, f));
    setLoad('plant', VIEW_STAGES.plant);
    rocks = new Rocks(world, renderer.scene, ground);
    grass = new Grass(world, terrain, renderer.scene, ground, vegetation.uniforms);
    tea = M.tea ? new Tea(world, renderer.scene) : null;
    water = new Water(world, renderer.scene);
    new RoadMarkings(world, renderer.scene);                       // (the lines on a map's tarmac, if it has any)
    new RoadWear(world, renderer.scene);                           // (and its wear, cracks and mud)
    landmarks = new Landmarks(world, renderer.scene);
    await Promise.all([photosReady(), loadYard(renderer.quality)]);
    effects = new Effects(renderer.scene);
    effects.setPalette(M.dust);
  }
  if (!open && M.mudTint) MUD_TINT.setRGB(...M.mudTint);
  const rope = new Rope(renderer.scene);
  setLoad('engine', 'Warming up the engine');
  // (a model body, and the driver: loaded before the truck is built)
  await Promise.all([loadTruckAsset(settings.truck), loadDriverAssets(settings.driver)]);
  const hud = new HUD(world, terrain);
  const input = new Input();
  // voice chat with the others in the room (net/Voice.js)
  const voice = net ? new Voice(net) : null;
  if (net) net.onBinary = (b) => voice.onBinary(b);
  // (the level it starts at: startAt, above) no step up tried for a few sessions after one that didn't hold
  const autoStuck = settings.autoHold > 0;
  if (autoStuck) settings.autoHold--;
  if (settings.autoStart === undefined && settings.autoQuality !== false) rememberLevel(settings, autoQuality || settings.quality || 'high');
  save();
  game = new Game({
    autoQuality, autoStuck,
    world, renderer, terrain, vegetation, grass, tea, rocks, water, landmarks, breakView, effects, rope, audio, net, voice, hud, input, settings, garage, career,
    truckId: settings.truck, build: settings.builds[settings.truck] || '', paint: settings.paint, driver: settings.driver, name: settings.name, mapName: M.name, dealerName: M.dealer,
  });
  game.onLooks = save;
  audio.radioClock = () => (net?.connected ? net.time : Date.now()) / 1000; audio.onSong = (st, song) => hud.hint(`\u266a ${st.name}: ${song.title}`, 3);
  game.onBuild = (id, code) => { settings.truck = id; settings.builds[id] = code; save(); };
  game.onAutoQuality = (level, stuck) => { rememberLevel(settings, level, stuck); save(); game.onQualityShown?.(); };
  $('m-dmg').onclick = () => game.fitSpare();          // (a tap on phones)
  window.game = game;                              // (handy in the console)
  game.card = card;
  game.onExtra = (n) => { settings.finer = n; save(); };
  game.onCoarse = (n) => { settings.coarse = n; save(); };
  // (how many frames a second the screen shows: a laptop's may go down to 48 or 40 on its battery)
  const screenHz = window.trailbreakDesktop?.displayHz;
  if (screenHz) { const ask = () => screenHz().then((hz) => { if (hz >= 24) game.hz = hz; }).catch(() => {}); ask(); setInterval(ask, 15000); }
  const deskCards = window.trailbreakDesktop?.graphicsCards;
  if (deskCards) deskCards().then((cards) => { game.card = cardAdvice(game.card.gpu, cards); game.onCard?.(); }).catch(() => {});
  // (the open world's maps still to come: the one the truck is nearest and looking toward next)
  if (loader) { loader.score = (id) => game.regionScore(id); game.maps = loader; }
  await audio.setLocalEngine(game.spec).catch(() => {});
  // a map from a link (?layout=, the builder's SHARE), else the room's (whoever built in it), onto this map
  const linkLayout = new URLSearchParams(location.search).get('layout');
  if (net) {
    for (const id of welcome.beacons || []) game.found.add(id);
    for (const k of welcome.broken || []) world.breakKey(k, 0, 1, 0, true);   // (what friends have knocked down here)
    game.events.welcome(welcome.race);
    if (!linkLayout) game.joinLayout(welcome, !net.remotes.size);
    // (the room's weather; a room without one yet takes this player's)
    if (welcome.weather) game.setWeather(welcome.weather, false, true);
    else if (game.weather !== 'clear') net.send({ t: 'weather', w: game.weather });
    // (and then what has happened there while the map was loading, which is on top of what it was as we came in)
    net.onEvent = (m) => game.onNet(m);
  } else {
    try { for (const id of JSON.parse(localStorage.getItem(soloBeaconsKey(M)) || '[]')) { game.found.add(id); landmarks.setFound(id, true); } } catch { /* none */ }
  }
  for (const id of game.found) landmarks.setFound(id, true);
  if (linkLayout) {
    const L = decodeLayout(linkLayout);
    if (L && (!L.map || L.map === M.id)) {
      game.builder.borrow(L, 'before a link', !!net);
      hud.toast(`${L.name ? `"${L.name}"` : 'A map'} from a link: ${L.props.length} props${game.events.byId.has('custom') ? '. Modes & races (N): the race on it' : ''}. Esc > Map builder to build on it`, true, 8);
    }
    const url = new URL(location.href); url.searchParams.delete('layout'); history.replaceState(null, '', url);
  }
  // build the patches around the start before the first frame (not drawn), then compile the shaders they need, all at
  // once where the browser can (KHR_parallel_shader_compile: one by one, each waited on, they held the loading screen
  // for most of its time on a slow graphics chip)
  setLoad('ground', 'Putting your truck on the ground');
  await renderer.settled();                            // (what the maps painted so far, still on its way through the card)
  terrain.budget = 400;
  game.noRender = true;
  for (let i = 0; i < 6; i++) { game.frame(0.016); await new Promise((r) => setTimeout(r)); }   // (each pass builds the next finer ground)
  game.noRender = false;
  // (the cars of a highway map's traffic, and its police: core/Highways.js)
  if (game.highways) { setLoad('traffic', 'Putting the traffic on the roads'); await game.highways.ready().catch((e) => console.warn('traffic', e)); }
  // (and one of each kind of drawing that otherwise first turns up in the middle of play: render/Kinds.js)
  const specks = kinds(game.model.root.position); renderer.scene.add(specks);
  setLoad('warm', 'Preparing the graphics');
  // (each waited for here, the page going on meanwhile: the first start after an update builds them all, a minute or more
  // on a slow machine; after that they are kept on the disk)
  await renderer.warm(undefined, undefined, null, null, (n, of) => { setLoad('warm', of > 12 ? `Preparing the graphics: ${n} of ${of}${n < of ? ' (the first start takes the longest)' : ''}` : null, n / Math.max(1, of)); }).catch((e) => console.warn('shaders', e));
  setLoad('garage', 'Opening the garage');
  await game.prewarmGarage()?.catch((e) => console.warn('garage preview', e));   // (the garage's own view, while a wait costs nothing: ui/Garage.js)
  await game.prewarmDealer();                        // (and the dealer's)
  // the first pictures, behind the loading screen: one of each kind of thing at a time, then two whole ones, each waited for.
  // The game used to open on them, a slow card taking them all in one go and nothing moving till it had (and Windows
  // took the card away)
  await renderer.firstDraws((n, of) => setLoad('first', 'Drawing the first picture', n / of)).catch((e) => console.warn('first draws', e));
  setLoad('last', 'Drawing the first picture');
  game.frame(0.016); await renderer.settled();
  renderer.scene.remove(specks);
  tea?.prime(renderer.camera);
  game.frame(0.016); await renderer.settled();
  terrain.budget = 6;
  loadBar.done(); $('load-label').textContent = 'Ready';
  await new Promise((r) => { setTimeout(r, 200); });   // (100% seen, before it goes)
  $('loading').classList.add('hidden');
  hud.show(true);
  renderer.renderer.domElement.focus();
  const others = net ? net.remotes.size : 0;
  hud.toast(!net ? `Driving alone in ${M.name}. Press F1 for the controls`
    : net.public ? `Quick match in ${M.name}: ${others ? `${others} other driver${others > 1 ? 's' : ''} here` : 'you are the first here: others looking for a game will join you'}. Enter to chat`
    : `Room ${net.room} (${M.name}): press Esc for the invite link`, false, 7);
  if (otherMap) hud.toast(`Room ${net.room} was opened on ${M.name}, so you drive it here. For ${MAPS[otherMap].name}, leave the room code empty.`, false, 9);
  if (world.def.traffic) hud.toast(`Your ${(TRUCKS[settings.truck] || TRUCKS.ranger).name} is at ${world.map.spawn.name}. The highway is up the road; over 130 on it, a patrol that sees you comes after you`, false, 9);
  else if (open) hud.toast(`Your ${(TRUCKS[settings.truck] || TRUCKS.ranger).name} starts at ${world.map.spawn.name}. Fast travel to the other bases, the rocky hills and your friends: M, then T`, false, 9);
  hud.toast('Find the survey beacons: follow the orange light beams', false, 6);
  if (wasReset) hud.toast(`Windows reset the graphics card, so this start is a gentler one: ${autoQuality} graphics. If it happens again, install the card's newest driver`, true, 12);
  else if (autoQuality) hud.toast(`Graphics: ${autoQuality} to start with${autoStuck ? '' : `, and up to ${settings.quality} as this machine shows it has the room`} (Esc to change)`, false, 6);
  wireMenus(game, net);
  if (isTouchDevice()) {
    const touch = new TouchControls(input);
    game.touch = touch;
  }

  new PageKeys(input, () => game.back());
  let last = performance.now(), bad = 0, told = false;
  const loop = (now) => {
    requestAnimationFrame(loop);                      // (first: one frame that goes wrong isn't the end of the game)
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    try { game.frame(dt); bad = Math.max(0, bad - 0.2); } catch (e) {
      input.endFrame();
      if (bad < 20 || Math.round(bad) % 600 === 0) console.error('frame', e);
      if (++bad > 60 && !told) { told = true; try { hud.toast(`Something keeps going wrong (${e.message}). If the picture stands still: Esc > Home page, and drive again`, true, 15); } catch { /* the page is no better */ } }
    }
  };
  requestAnimationFrame(loop);
  window.__ready = true;
  loader?.playing();                                  // (the rest of the world built with cores to spare for the game)
  setPlaying(true);                                   // (and the maps that come in drawn in the idle time between frames)
  goLive();
}

/**
 * The Windows app: let friends on the same Wi-Fi or LAN into this room (the app's server listens on the network as well,
 * and the invite link carries this PC's address there). The game carries on: the room reconnects in a moment.
 */
function wireLanHost(D, showLink, game) {
  const box = $('lan-host'), on = $('lan-on'), note = $('lan-note');
  const show = (n) => {
    box.classList.toggle('hidden', !!n.joined);
    on.checked = n.hosting;
    note.textContent = !n.hosting ? 'Nobody else can reach this PC yet. Tick it for a link that takes friends on your Wi-Fi or LAN straight to this room.'
      : n.inviteBase ? 'Send them the link: they open it in their TRAILBREAK (Join a friend\'s game, on its home page) or in a browser. If Windows asks, allow TRAILBREAK on private networks.' + (n.addresses?.length > 1 ? ` If it doesn't open for them, put ${n.addresses.slice(1, 3).join(' or ')} in place of ${n.addresses[0]}.` : '')
        : 'This PC is on no network: connect it to one, and the link will carry its address.';
    showLink();
  };
  show(D.network());
  D.onNetwork?.(show);
  on.onchange = async () => {
    const want = on.checked;
    on.disabled = true;
    note.textContent = want ? 'Opening this game to your network...' : 'Closing it to your network...';
    try { show(await D.setHosting(want)); game.hud.toast(want ? 'Friends on your network can join: Esc for the link' : 'Only this PC now', false, 5); } catch (e) { on.checked = !want; note.textContent = `Could not: ${e.message}`; }
    on.disabled = false;
  };
}

function wireMenus(game, net) {
  const s = game.settings;
  if (game.voice) game.voicePanel = new VoicePanel(game.voice, s, save, (text, t) => game.hud.hint(text, t));
  if (net) {
    $('invite').classList.remove('hidden');
    $('room-code').textContent = net.room;
    // (in the Windows app hosting a game for its network, the address friends reach this PC at: desktop/preload.js)
    const D = window.trailbreakDesktop;
    const showLink = () => {
      // (on a friend's game, its own address: https on the same port as its server)
      const link = new URL((SERVER && SERVER.replace(/^wss?:/, 'https:')) || (D?.network ? D.network().inviteBase : D?.inviteBase) || location.href);
      link.search = `?room=${net.room}&map=${game.world.map.id}`;
      // (this PC's own address opens nothing on a friend's: no link until they are let in)
      const shut = OWN_PC && !!D?.network && !D.network().inviteBase;
      $('invite-link').value = shut ? '' : link.toString(); $('invite-link').placeholder = shut ? 'Tick the box below for a link' : '';
      $('copy-link').disabled = shut;
    };
    showLink();
    if (D?.network && D.setHosting && !SERVER) wireLanHost(D, showLink, game);
    const copyText = $('copy-link').querySelector('span');
    $('copy-link').onclick = async () => {
      try { await navigator.clipboard.writeText($('invite-link').value); copyText.textContent = 'Copied'; } catch { $('invite-link').select(); document.execCommand?.('copy'); }
      setTimeout(() => { copyText.textContent = 'Copy'; }, 1500);
    };
    $('pause-sub').textContent = 'Your truck waits with the handbrake on: the room drives on';
  }
  // (the way back to the front page: another region, another truck, on your own or with others)
  const home = $('to-lobby'), homeText = home.querySelector('span'); let sure = 0;
  home.onclick = () => {
    if (performance.now() - sure < 4000) { location.href = location.pathname; return; }
    sure = performance.now(); homeText.textContent = 'Leave this drive?'; setTimeout(() => { homeText.textContent = 'Home page'; }, 4000);
  };
  // the time of day, and its name: 17:30 · Evening
  const todName = () => {
    const h = s.hour, name = h < 6.5 ? 'Dawn' : h < 11 ? 'Morning' : h < 14 ? 'Midday' : h < 17 ? 'Afternoon' : h < 19.5 ? 'Evening' : 'Dusk';
    $('tod-name').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')} · ${name}`;
  };
  $('tod').value = s.hour;
  todName();
  $('tod').oninput = () => { s.hour = Number($('tod').value); game.renderer.setTime(s.hour); save(); todName(); };
  // the weather: the player's own, or in a room the room's (Game.setWeather shares it; a friend's change shows here)
  $('opt-weather').value = game.weather;
  game.onWeather = (w) => { $('opt-weather').value = w; };
  $('opt-weather').onchange = () => { s.weather = $('opt-weather').value; game.setWeather(s.weather); save(); };
  $('opt-shadows').checked = s.shadows;
  $('opt-focus').checked = s.focus !== false; $('opt-focus').onchange = () => { s.focus = $('opt-focus').checked; save(); };
  $('opt-shadows').onchange = () => { s.shadows = $('opt-shadows').checked; game.applySettings(); save(); };
  $('opt-sound').checked = s.sound;
  $('opt-sound').onchange = () => { s.sound = $('opt-sound').checked; game.audio.setEnabled(s.sound); save(); };
  // (Automatic: all this machine can draw, held to what it holds; what that is just now beside it)
  const autoOption = $('opt-quality').querySelector('option[value=auto]'), drawn = () => { autoOption.textContent = `Automatic${s.autoQuality !== false ? ` (now ${levelName(game.quality())})` : ''}`; };
  $('opt-quality').value = s.autoQuality === false ? s.quality || 'high' : 'auto';
  $('opt-quality').onfocus = drawn; drawn();
  $('opt-quality').onchange = () => {
    const pick = $('opt-quality').value, auto = pick === 'auto';
    if (auto) { delete s.autoQuality; delete s.autoStart; s.autoHold = 0; s.quality = ownLevel(game.card?.gpu, isTouchDevice()); if (game.perfState) game.perfState.stuck = false; } else { s.quality = pick; s.autoQuality = false; }
    const at = auto ? startLevel(s, game.card?.gpu, isTouchDevice()) : null;
    game.changeQuality(at || s.quality, () => { game.autoQuality = at; }).then(drawn); save();
  };
  game.onQualityShown = drawn;
  // the graphics card that draws the game, and what to do when it isn't the PC's best (game/Quality.js cardAdvice; the
  // Windows app knows of the PC's other cards, and opens Windows' settings for them)
  const desk = window.trailbreakDesktop;
  const showCard = () => {
    $('gpu-name').textContent = game.card.name || 'Unknown';
    $('gpu-advice').textContent = game.card.advice;
    $('gpu-advice').classList.toggle('hidden', !game.card.advice);
    $('gpu-fix').classList.toggle('hidden', !game.card.advice || !desk?.graphicsSettings);
  };
  $('gpu-fix').onclick = () => desk.graphicsSettings();
  // (the installed game: all of it here, and what the internet is for)
  const kept = Object.keys(game.maps?.files || {}).length;
  $('on-pc').textContent = `Installed on this PC, ${kept} maps and all: it plays without the internet, which is only for updates and for playing with friends.`;
  $('on-pc').classList.toggle('hidden', !(desk && kept));
  showCard();
  game.onCard = showCard;
  $('opt-assist').checked = s.assist;
  $('opt-assist').onchange = () => { s.assist = $('opt-assist').checked; save(); };
  $('opt-damage').value = ['realistic', 'forgiving'].includes(s.damage) ? s.damage : 'cosmetic';
  $('opt-damage').onchange = () => { s.damage = $('opt-damage').value; game.vehicle.damage.setLevel(s.damage); save(); };
  $('opt-driver').innerHTML = DRIVER_IDS.map((id) => `<option value="${id}">${DRIVERS[id].name}</option>`).join('');
  $('opt-driver').value = s.driver;
  $('opt-driver').onchange = () => { s.driver = $('opt-driver').value; game.changeDriver(s.driver); save(); whoElse(); game.changePassenger(beside()); };
  // (beside them: anybody but who drives)
  const whoElse = () => { $('opt-passenger').innerHTML = '<option value="nobody">Nobody</option>' + DRIVER_IDS.filter((id) => id !== s.driver).map((id) => `<option value="${id}">${DRIVERS[id].name}</option>`).join(''); $('opt-passenger').value = beside() || 'nobody'; };
  whoElse(); $('opt-passenger').onchange = () => { s.passenger = $('opt-passenger').value; game.changePassenger(beside()); save(); };
  game.changePassenger(beside());
  $('opt-perf').checked = !!s.perf;
  $('opt-perf').onchange = () => game.showPerf($('opt-perf').checked);
  game.onPerf = (on) => { s.perf = on; $('opt-perf').checked = on; save(); };
  if (s.perf) game.showPerf(true);
  $('perf-copy').onclick = async () => {
    const text = game.perfReport(), b = $('perf-copy'), was = 'Copy performance report';
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied: paste it where you like'; } catch { window.prompt('The report (Ctrl+C to copy it)', text); }
    setTimeout(() => { b.textContent = was; }, 4000);
  };
  $('opt-folk').checked = s.folkTalk !== false;
  $('opt-wild').checked = s.wildTalk !== false;
  $('opt-traffic').checked = s.traffic !== false; $('opt-police').checked = s.police !== false; $('highway-row').classList.toggle('hidden', !game.highways);
  $('opt-traffic').onchange = () => { s.traffic = $('opt-traffic').checked; save(); }; $('opt-police').onchange = () => { s.police = $('opt-police').checked; if (!s.police) game.highways?.pursuit.clear(); save(); };
  $('opt-wild').onchange = () => { s.wildTalk = $('opt-wild').checked; if (game.wildlife) game.wildlife.talk = s.wildTalk; save(); };
  $('opt-folk').onchange = () => { s.folkTalk = $('opt-folk').checked; if (game.people) game.people.talk = s.folkTalk; save(); };
  $('opt-rescues').checked = s.rescues !== false;
  $('opt-rescues').onchange = () => { s.rescues = $('opt-rescues').checked; save(); };
  $('opt-ghost').checked = s.ghost !== false;
  $('opt-ghost').onchange = () => { s.ghost = $('opt-ghost').checked; save(); };
  $('opt-lens').checked = s.lensMud !== false;
  $('opt-lens').onchange = () => { s.lensMud = $('opt-lens').checked; save(); };
  // the radio: its stations, how loud
  { const R = $('opt-radio'), V = $('opt-radio-vol'), N = $('opt-radio-n'); R.innerHTML = `<option value="">Off</option>${STATIONS.map((q) => `<option value="${q.id}">${q.name} ${q.at}</option>`).join('')}`; const show = () => { R.value = s.radio || ''; V.value = s.radioVol ?? 0.6; N.textContent = `${Math.round(V.value * 100)}%`; }; show(); game.onRadio = show;
    R.onchange = () => { s.radio = R.value; game.audio.setRadio(s.radio); save(); }; V.oninput = () => { s.radioVol = Number(V.value); game.audio.setRadio(undefined, s.radioVol); show(); save(); }; }
  $('opt-grain').checked = s.grain !== false; const grain = () => { const G = game.renderer.post?.grade.material.uniforms.uGrain; if (G) G.value = s.grain === false ? 0 : 0.036; };
  grain(); $('opt-grain').onchange = () => { s.grain = $('opt-grain').checked; grain(); save(); };
  $('opt-rumble').checked = s.rumble;
  $('opt-rumble').onchange = () => { s.rumble = $('opt-rumble').checked; save(); };
  // a steering wheel's gear paddles (the browser shows a wheel once a button on it is pressed): click, pull the paddle
  const I = game.input;
  I.shifters = s.shifters ||= {};
  I.wheelCal = s.wheelCal ||= {};
  I.pedals = s.wheelPedals ||= {};
  I.wheelRot = s.wheelRot ||= {};
  const wheelUI = () => {
    // (any controller can be calibrated: many wheels pass themselves off as an Xbox pad, and steer like a thumbstick
    // until they are)
    const any = I.pad(), pad = I.wheelPad(), S = pad && I.shiftersFor(pad);
    const name = (p) => p.id.replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').replace(/\s*\(.*\)\s*$/, '');
    $('wheel-name').textContent = pad ? name(pad) || 'Steering wheel' : any ? `${name(any) || 'Controller'} (as a gamepad)` : 'No steering wheel (press a button on it)';
    $('wheel-cal').disabled = !any;
    $('wheel-cal').textContent = I.calib ? 'Cancel' : any && I.wheelCal[any.id] ? 'Recalibrate steering' : 'Calibrate steering';
    $('wheel-cal-box').classList.toggle('hidden', !I.calib);
    $('wheel-rot').disabled = !any;
    if (any) $('wheel-rot').value = String(I.rotationOf(any));
    for (const k of ['up', 'down']) {
      const b = $('wheel-' + k), learning = I.learning?.which === k;
      b.disabled = !pad;
      b.classList.toggle('learn', learning);
      b.textContent = learning ? 'Pull the paddle…' : `Gear ${k}: ${S ? 'button ' + (S[k] + 1) : '–'}`;
    }
    for (const k of ['gas', 'brake']) {
      const b = $('wheel-' + k), on = I.pedalling?.which === k; b.disabled = !pad; b.classList.toggle('learn', on);
      b.textContent = on ? 'Press it, let it go…' : `${k === 'gas' ? 'Throttle' : 'Brake'}: ${pad && I.pedals[pad.id]?.[k] ? 'set' : 'set pedal'}`;
    }
  };
  for (const k of ['gas', 'brake']) $('wheel-' + k).onclick = () => { if (I.pedalling) I.pedalling = null; else I.learnPedal(k, () => { save(); wheelUI(); }); wheelUI(); };
  for (const k of ['up', 'down']) $('wheel-' + k).onclick = () => { I.learn(k, () => { save(); wheelUI(); }); wheelUI(); };
  $('wheel-rot').onchange = () => { const any = I.pad(); if (any) { I.wheelRot[any.id] = Number($('wheel-rot').value); save(); } };
  $('wheel-cal').onclick = (e) => {
    e.currentTarget.blur();
    if (I.calib) { I.cancelCalibrate(); wheelUI(); return; }
    $('wheel-cal-text').textContent = 'Turn the wheel all the way left, then all the way right, then let it back to the centre';
    I.calibrate((st) => {
      if (st.none) return;
      $('wheel-cal-pos').style.left = `${50 + 46 * Math.max(-1, Math.min(1, st.pos))}%`;
      document.querySelector('#wheel-cal-box .wc-l').classList.toggle('on', st.left);
      document.querySelector('#wheel-cal-box .wc-r').classList.toggle('on', st.right);
      if (st.left && st.right) $('wheel-cal-text').textContent = 'Now let the wheel back to the centre';
    }, () => { save(); wheelUI(); game.hud.hint('Steering calibrated: the whole turn of your wheel is the whole lock', 3); });
    wheelUI();
  };
  addEventListener('gamepadconnected', wheelUI);
  addEventListener('gamepaddisconnected', wheelUI);
  game.onPause = (on) => { if (on) wheelUI(); else { I.pedalling = null; if (I.calib) I.cancelCalibrate(); } };
  wheelUI();
  $('opt-full').checked = s.fullscreen !== false;
  $('opt-full').onchange = () => {
    s.fullscreen = $('opt-full').checked; save();
    if (s.fullscreen) fullscreen(); else windowed();
  };
  // (a browser's full screen left by its own key: the menu, which is what that key is for)
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) return;
    const asked = leaving; leaving = false;
    if (!asked && !game.paused && !game.mapOpen && !game.chatOpen && !game.garageOpen && !game.building) game.togglePause(true);
  });
  $('resume').onclick = () => { game.togglePause(false); fullscreen(); };
  $('hud-menu').onclick = (e) => { e.currentTarget.blur(); if (!game.mapOpen) game.togglePause(true); };
  $('respawn').onclick = () => { game.togglePause(false); game.towHome(); };
  $('menu-garage').onclick = () => game.openGarage();
  $('menu-dealer').onclick = () => game.openDealer();
  $('menu-events').onclick = () => game.openEvents();
  $('menu-log').onclick = () => game.openLogbook();
  $('menu-replay').onclick = () => { game.togglePause(false); if (!game.replay.enter()) game.hud.hint('Nothing to replay yet: drive a little first', 2.5); };
  $('menu-photo').onclick = () => { game.togglePause(false); game.photo.enter(); };
  $('menu-drone').onclick = () => { game.togglePause(false); game.scout.press(); };
  $('menu-build').onclick = () => { game.togglePause(false); game.builder.open(); };
  const help = (on) => { $('help').classList.toggle('hidden', !on); if (on) $('close-help').focus({ preventScroll: true }); else { game.pageShut(); if (game.paused) $('show-help').focus({ preventScroll: true }); else game.renderer.renderer.domElement.focus(); } };
  $('show-help').onclick = () => help(true);
  $('close-help').onclick = () => help(false);
  game.onHelp = () => help($('help').classList.contains('hidden'));
}

// (the Windows app: open a friend's game from their invite link or address, from the lobby: desktop/)
if (window.trailbreakDesktop?.join) { $('lan-join-row').classList.remove('hidden'); $('lan-join').onclick = () => window.trailbreakDesktop.join(); }
// (on a friend's game: whose, and the way back to your own)
if (SERVER) {
  $('joining-host').textContent = SERVER.replace(/^wss?:\/\//, '');
  $('joining').classList.remove('hidden');
  $('joining-back').onclick = () => { location.href = location.pathname; };
}

// (the Windows app keeps itself up to date: how that stands, on the home page and in the Esc menu)
showUpdates(window.trailbreakDesktop, {
  cards: [$('update'), $('p-update')], lines: [$('app-version')],
  ready: (version) => window.game?.hud?.toast(`TRAILBREAK ${version} has downloaded: press Esc to restart and update, or it installs when you close the game`, false, 12),
});

start().catch((e) => {
  console.error(e);
  $('lobby').classList.add('hidden');
  $('loading').classList.remove('hidden');
  loadBar?.stop(); $('loading').classList.add('failed');
  $('load-label').textContent = `The game could not start: ${e.message}`;
  $('load-tip').textContent = 'Try again; if it keeps happening, restart the PC or phone, and see that the graphics card has its newest driver.';
  $('load-back').classList.remove('hidden');
  $('load-back').onclick = () => { location.reload(); };
  $('load-back').focus();
});
