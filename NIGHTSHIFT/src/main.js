// NIGHTSHIFT bootstrap: detect hardware → create renderer (WebGPU/WebGL2) → load critical
// assets first (player car, nearby roads/buildings) → show the game while the rest streams in.
import { installHaze, installSoftSun } from './renderer/Haze.js';
import { loadSky } from './renderer/Environment.js';
import * as THREE from 'three';
import './renderer/SkinPrecision.js'; // (before anything renders: skinned characters far from the origin)
import { Settings } from './core/Settings.js';
import { SaveSystem } from './core/SaveSystem.js';
import { QualityManager, QUALITY_LABELS } from './core/QualityManager.js';
import { RendererManager } from './renderer/RendererManager.js';
import { setTextureQuality } from './renderer/Textures.js';
import { AssetManager, PRIORITY } from './assets/AssetManager.js';
import { ModelLibrary } from './vehicles/VehicleRenderer.js';
import { bus } from './core/EventBus.js';
import { Game, KERALA } from './core/Game.js';
import { TYPE_SPECS } from './traffic/TrafficManager.js';
import { receiveCarry, controllersBlocked, secureUrl } from './core/SecureMove.js';
import { Storage } from './core/Storage.js';

const $ = (id) => document.getElementById(id);
const TIPS = [
  'Tip: tap SPACE mid-corner to kick the rear out, then steer into the slide.',
  'Tip: SHIFT fires nitrous. Drifting and near-misses refill it.',
  'Tip: break line of sight with the police to start the cooldown.',
  'Tip: press V to cycle cameras, M for the city map, F3 for performance stats.',
  'Tip: upgrade tires first — grip wins more races than horsepower.',
  'Tip: roadblocks sit at intersections ahead of you. Take a side street.',
];

function setProgress(p, text) {
  $('load-fill').style.width = `${Math.round(p * 100)}%`;
  if (text) $('load-status').textContent = text;
}
export function fatal(title, msg) {
  $('fatal').classList.remove('hidden');
  $('fatal-title').textContent = title;
  $('fatal-msg').textContent = msg;
}

async function boot() {
  $('load-tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  // (opened from the http address to reach a wheel or gamepad: bring its progress and settings across first)
  await receiveCarry();
  const settings = new Settings();
  const save = new SaveSystem();
  const quality = new QualityManager(settings);
  quality.detectHardware();
  await quality.probeWebGPU();
  let level = quality.resolveLevel();
  let preset = quality.apply(level);
  $('load-foot').textContent = `${quality.gpu.name} · ${QUALITY_LABELS[level]}`;
  setProgress(0.03, 'Starting renderer...');

  installHaze(); installSoftSun(); const sky = loadSky();   // (before any material is made; read while the renderer starts)
  const rm = new RendererManager($('app'), settings);
  rm.preferWebGPU = quality.kind === 'integrated' && !!quality.gpu.adapterDedicated;
  if (rm.preferWebGPU) console.info(`[Quality] WebGL is on ${quality.gpu.name}; WebGPU reaches ${quality.gpu.adapter}: using WebGPU`);
  try { await rm.init(preset); } catch (e) { fatal('RENDERER ERROR', String(e.message || e)); throw e; }
  // the card the game really renders on (laptops: the dedicated GPU)
  quality.fromRenderer(rm);
  const lvl2 = quality.resolveLevel();
  if (lvl2 !== level) { level = lvl2; preset = quality.apply(level); }
  $('load-foot').textContent = `GPU: ${quality.gpu.name} · ${rm.backend.toUpperCase()} · ${QUALITY_LABELS[level]}`;
  setTextureQuality(preset.textureSize, preset.anisotropy);
  await sky;

  const assets = new AssetManager();
  if (rm.backend === 'webgl2') assets.initKTX2(rm.renderer);
  bus.on('asset:error', (e) => bus.emit('toast', { text: `ASSET LOAD ERROR: ${e.file}`, type: 'err', time: 6 }));
  const lib = new ModelLibrary(assets);
  lib.lite = level === 'veryLow' || level === 'low'; assets.lite = lib.lite;
  assets.cap = { veryLow: 256, low: 512, medium: 1024 }[level] || 0;

  // 1) player vehicle first
  setProgress(0.08, 'Loading vehicle...');
  const carId = save.data.currentCar;
  await lib.load([carId], PRIORITY.VEHICLE);
  if (!lib.has(carId)) { fatal('ASSET LOAD ERROR', `${carId}.glb`); return; }
  // traffic/police/other cars stream in the background (priority 4)
  const trafficTypes = Object.keys(TYPE_SPECS).filter((t) => !!TYPE_SPECS[t].kl === KERALA);
  const rest = lib.load(['kestrel', 'hikari', 'brawler', 'stratos', 'interceptor', ...trafficTypes], PRIORITY.TRAFFIC);

  const game = new Game({ settings, save, quality, rm, assets, lib, preset });
  window.NIGHTSHIFT = game; // handy for debugging from the console
  await game.init((p, t) => setProgress(0.12 + p * 0.78, t));
  setProgress(0.92, 'Loading traffic...');
  await Promise.race([rest, new Promise((r) => setTimeout(r, 4000))]);
  game.onModelsReady(rest);

  // the shaders of everything loaded so far, compiled in the background behind the loading screen (the menu's first
  // frame compiled some fifty at once: the game froze for seconds as it started)
  const warm = (ms) => Promise.race([game.warm(game.scene), new Promise((r) => setTimeout(r, ms))]);
  setProgress(0.94, 'Preparing graphics...');
  await warm(10000);
  // short benchmark on first launch / new GPU (auto quality only)
  if (settings.graphics.quality === 'auto' && !settings.graphics.detectedQuality) {
    setProgress(0.96, 'Measuring performance...');
    let ms = 16;
    try { ms = await game.benchmark(40); } catch (e) { if (rm.backend === 'webgpu') { rm.failWebGPU(e.message); return; } throw e; }
    const refined = quality.refineWithBenchmark(level, ms);
    console.info(`[Quality] ${quality.gpu.name}: benchmark ${ms.toFixed(1)} ms/frame: ${level} -> ${refined}`);
    settings.graphics.detectedQuality = refined; settings.graphics.detectedGpu = quality.gpuKey; settings.save();
    if (refined !== level) { level = refined; preset = quality.apply(level); game.applyPreset(preset, true); await warm(8000); }
  }
  setProgress(1, 'Ready');
  game.start();
  $('loading').classList.add('fade');
  setTimeout(() => $('loading').remove(), 900);
  // (opened at http on another PC: say once where a wheel or gamepad works, when the server answers https too)
  if (controllersBlocked() && !Storage.load('httpsHint', false)) {
    fetch('/api/config').then((r) => r.json()).then((c) => {
      if (!c.https) return;
      Storage.save('httpsHint', true);
      bus.emit('toast', { text: `Steering wheel or gamepad? Browsers give them only to secure pages: open ${secureUrl()} (Settings > Controls)`, time: 9 });
    }).catch(() => {});
  }
}

// ---- installable app + full screen
// The service worker makes the game installable (Chrome / Edge: "Install NIGHTSHIFT"); the installed app
// opens full screen (manifest display: fullscreen). In a normal tab, browsers only allow full screen
// from a click or key press, so the first one switches to it (Settings > Gameplay > Full screen).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('[App] service worker', e)));
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.nightshiftInstall = e; window.dispatchEvent(new Event('nightshift:installable')); });
addEventListener('appinstalled', () => { window.nightshiftInstall = null; window.dispatchEvent(new Event('nightshift:installable')); });
const goFullscreen = () => {
  if (window.vettaDesktop) return;   // (the installed game's window sees to it: desktop/main.js)
  const s = window.NIGHTSHIFT?.settings?.gameplay;
  if (s && s.fullscreen === false) return;
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { navigator.keyboard?.lock?.(['Escape']).catch(() => {}); screen.orientation?.lock?.('landscape').catch(() => {}); }).catch(() => {});   // (phones: held sideways)
  }
};
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, (e) => { if (e.code === 'F11') return; goFullscreen(); }, { capture: true });

boot().catch((e) => {
  console.error(e);
  if ($('fatal').classList.contains('hidden')) fatal('STARTUP ERROR', String(e?.stack || e));
});
void THREE;
