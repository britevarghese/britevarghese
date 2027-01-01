// Persistent user settings (graphics / gameplay / audio).
import { Storage } from './Storage.js';
import { bus } from './EventBus.js';

export const DEFAULT_SETTINGS = {
  version: 2,
  graphics: {
    quality: 'auto',          // auto | veryLow | low | medium | high | ultra
    detectedQuality: null,    // result of auto-detection
    detectedGpu: null,        // GPU the detection ran on (a different GPU re-detects)
    backend: 'auto',          // auto | webgl2 | webgpu
    resolutionScale: 1,
    textures: 'auto',         // auto | 256 | 512 | 1024 | 2048
    shadows: 'auto',          // auto | off | low | high
    reflections: 'auto',      // auto | off | on
    postProcessing: 'auto',   // auto | off | low | high
    ambientOcclusion: 'auto', // auto | off | low | high | ultra (needs post processing)
    carReflections: 'auto',   // auto | off | low | high (ReflectionProbe)
    antialias: 'auto',        // auto | off | fxaa | msaa
    viewDistance: 'auto',     // auto | low | medium | high | ultra
    trafficDensity: 'auto',   // auto | low | medium | high
    particles: 'auto',        // auto | low | medium | high
    weather: 'auto',          // auto | clear | cloudy | rain  (auto = dynamic)
    timeOfDay: 'cycle',       // cycle (48-min game day) | real (local clock) | morning | day | evening | night
    motionBlur: true,
    showFps: false,
    smooth: true,             // less sharp, then a level lower, when the pictures come slowly (Pace.js)
    mirrors: true,
  },
  gameplay: {
    updates: true,   // (the installed game: looks for a newer version when it starts)
    phoneTold: false,   // the one-off 'T is your phone' hint has been shown (the player's, not a save's)
    cameraSensitivity: 1,
    mouseCapture: true,       // a click captures the mouse for looking around (Esc frees it)
    steeringSensitivity: 1,
    vibration: true,
    controller: 'auto',       // auto | wheel | gamepad: what the controller is (auto: a steering wheel by its name)
    wheelProfiles: [],        // a steering wheel's pedals, learnt once: [{ id, throttle: { a, rest, full }, brake }]
    units: 'kmh',             // kmh | mph
    defaultCamera: 1,
    fullscreen: true,         // go full screen on the first click / key press
    playerName: '',           // multiplayer name (empty = random DriverNNN)
    language: 'ml+en',        // what Kerala's people speak, on the screen: ml+en (English beneath) | ml | en
    voices: true,             // ... and aloud (audio/Voice.js)
    subtitles: true,          // the line being said, small, at the bottom
    learning: true,           // the people and drivers go on learning on this computer while you play (life/Learning.js)
    log: true,                // what's done, what's slow and what looks wrong is written down, on this computer only (core/GameLog.js)
    thoughts: true,           // what somebody in the street is thinking, over their head, when you look at them (life/Will.js)
  },
  audio: { master: 0.8, engine: 0.85, traffic: 0.6, police: 0.75, music: 0.45, environment: 0.7, voice: 1 },
};

function merge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(over || {})) {
    if (base && typeof base[k] === 'object' && base[k] !== null && !Array.isArray(base[k])) out[k] = merge(base[k], over[k]);
    else if (k in (base || {})) out[k] = over[k];
  }
  return out;
}

export class Settings {
  constructor() {
    this.data = merge(DEFAULT_SETTINGS, Storage.load('settings', {}));
    // v2: 'night' was the old default for everyone; move players to real-time day/night once
    if ((this.data.version || 1) < 2) { if (this.data.graphics.timeOfDay === 'night') this.data.graphics.timeOfDay = 'cycle'; this.data.version = 2; }
    // v3: the player's own clock was the default, and whoever plays in the evening never saw the day: the game's own now
    if (this.data.version < 3) { if (this.data.graphics.timeOfDay === 'real') this.data.graphics.timeOfDay = 'cycle'; this.data.version = 3; }
  }
  get graphics() { return this.data.graphics; }
  get gameplay() { return this.data.gameplay; }
  get audio() { return this.data.audio; }
  set(section, key, value) {
    this.data[section][key] = value;
    this.save();
    bus.emit('settings:changed', { section, key, value });
  }
  save() { Storage.save('settings', this.data); }
  reset() { this.data = merge(DEFAULT_SETTINGS, {}); this.save(); bus.emit('settings:changed', { section: '*', key: '*' }); }
}
