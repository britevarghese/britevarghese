// Single-player progression, persisted in localStorage.
// If multiplayer is added later, this becomes a cache of server-authoritative data.
import { Storage } from './Storage.js';
import { bus } from './EventBus.js';
import { CARS } from '../vehicles/VehicleCatalog.js';

export const DEFAULT_CUSTOM = {
  paint: '#b3121f', paint2: '#111111', finish: 'metallic', wheel: 0, wheelColor: '#c0c4ca',
  spoiler: 0, hood: 0, bumper: 0, vinyl: 0, tint: 0.5, caliper: '#c01818',
};
export const DEFAULT_UPGRADES = { engine: 0, transmission: 0, tires: 0, brakes: 0, suspension: 0, nitrous: 0 };

// the car a new driver starts in: a real, licensed model (the original placeholder Kestrel is still in the garage)
export const STARTER_CAR = 'bmw_m3_e30';

const DEFAULT_SAVE = {
  version: 1,
  cash: 12000,
  reputation: 0,
  currentCar: STARTER_CAR,
  cars: {},
  raceWins: 0,
  racesCompleted: {},   // eventId -> best time
  bestHeat: 0,
  busts: 0,
  escapes: 0,
  distanceDriven: 0,
  lastPosition: null,
  // progression (see src/progression/Progression.js)
  xp: 0,
  stats: {},
  missions: {},
};

// The story now begins in Peravoor, with two jobs there before it comes down to Kannur: whoever's further on already has them behind them
export function newer(d) {
  const S = (d.story ||= {}); S.done ||= {}; if (S.v2) return d; S.v2 = 1; if (S.done.kl_white_dzire) S.done.kl_hill_cameras = S.done.kl_hill_down = true; return d;
}
export const inHills = (d) => { const D = d?.story?.done || {}; return !D.kl_hill_down && !D.kl_pachalam_pickup; };

export class SaveSystem {
  constructor() {
    const s = Storage.load('save', null);
    this.data = { ...structuredClone(DEFAULT_SAVE), ...(s || {}) };
    // saves from before driver levels: turn earned reputation into XP once
    if (s && s.xp === undefined) this.data.xp = Math.round((s.reputation || 0) * 4);
    // saves from before the real starter car: still sitting in the placeholder Kestrel -> into the real starter, once
    if (s && (s.version || 1) < 3 && s.currentCar === 'kestrel' && CARS[STARTER_CAR]) this.data.currentCar = STARTER_CAR;
    if (!CARS[this.data.currentCar]) this.data.currentCar = CARS[STARTER_CAR] ? STARTER_CAR : 'kestrel';
    this.data.version = 3; newer(this.data);
    // open world: every car and bike is in everyone's garage from the start
    for (const [id, car] of Object.entries(CARS)) {
      if (!this.data.cars[id]) this.data.cars[id] = { custom: { ...DEFAULT_CUSTOM, ...(car.real ? { paint: 'factory', ...car.look } : {}) }, upgrades: { ...DEFAULT_UPGRADES } };
    }
    for (const id of Object.keys(this.data.cars)) {
      const c = this.data.cars[id];
      c.custom = { ...DEFAULT_CUSTOM, ...(c.custom || {}) };
      c.upgrades = { ...DEFAULT_UPGRADES, ...(c.upgrades || {}) };
    }
    this._dirty = false;
    this._timer = 0;
  }
  get car() { return this.data.cars[this.data.currentCar]; }
  owns(id) { return !!this.data.cars[id]; }
  addCash(n, reason = '') {
    this.data.cash = Math.max(0, Math.round(this.data.cash + n));
    bus.emit('progress:cash', { cash: this.data.cash, delta: n, reason });
    this.save();
  }
  addRep(n) { this.data.reputation = Math.max(0, Math.round(this.data.reputation + n)); bus.emit('progress:rep', this.data.reputation); this.save(); }
  // real cars arrive in their factory colours
  grantCar(id, real = false) {
    if (this.owns(id)) return false;
    this.data.cars[id] = { custom: { ...DEFAULT_CUSTOM, ...(real ? { paint: 'factory', ...CARS[id]?.look } : {}) }, upgrades: { ...DEFAULT_UPGRADES } };
    this.save();
    return true;
  }
  buyCar(id, price, real = false) {
    if (this.owns(id) || this.data.cash < price) return false;
    this.data.cash -= price;
    return this.grantCar(id, real);
  }
  markDirty() { this._dirty = true; }
  update(dt) { this._timer += dt; if (this._dirty && this._timer > 5) { this.save(); } }
  save() { this._dirty = false; this._timer = 0; Storage.save('save', this.data); }
  reset() { this.data = structuredClone(DEFAULT_SAVE); this.save(); }
  // a saved slot's progress in place of this one's (the same object, for whoever holds it). What the slot doesn't have
  // goes back to its default or is dropped: merged over the game in hand, masks found, businesses bought and job
  // records made since that save all carried over into it
  restore(data) {
    const d = this.data;
    for (const k of Object.keys(d)) if (!(k in data)) { if (k in DEFAULT_SAVE) d[k] = structuredClone(DEFAULT_SAVE[k]); else delete d[k]; }
    Object.assign(d, structuredClone(data)); newer(d);
    this.save();
  }
}
