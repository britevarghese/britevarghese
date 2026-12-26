// Garage: 3D studio showroom with turntable + customization UI. Changes are visible on the car
// immediately (paint, finish, vinyl, wheels, spoiler, hood, bumper, tint, calipers) and
// performance upgrades change the physics parameters.
import { sentence } from './Frame.js';
import * as THREE from 'three';
import * as VP from '../core/Viewport.js';
import { VehicleRenderer } from '../vehicles/VehicleRenderer.js';
import {
  CARS, PLAYER_CAR_ORDER, UPGRADE_KEYS, UPGRADE_NAMES, UPGRADE_LEVELS, UPGRADE_COST, PAINTS, RIM_NAMES, FINISHES,
  SPOILER_NAMES, HOOD_NAMES, BUMPER_NAMES, tunedParams, ratings, PAINT_COST, PART_COST, WHEEL_COST, VINYL_COST, TIERS, TIER_NAMES,
} from '../vehicles/VehicleCatalog.js';
import { bus } from '../core/EventBus.js';
import { VINYLS } from '../renderer/Textures.js';
import { formatMoney, damp } from '../core/util.js';
import { DEFAULT_CUSTOM, DEFAULT_UPGRADES } from '../core/SaveSystem.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

export class Garage {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, VP.width() / VP.height(), 0.1, 200);
    this.orbit = { yaw: 0.7, pitch: 0.18, dist: 8.2, auto: true };
    this.viewId = game.save.data.currentCar;
    this._buildStudio();
    this.car = null;
    this.open = false;
    this._drag = null;
    addEventListener('pointerdown', (e) => { if (this.open && e.target.tagName === 'CANVAS') { const [x, y] = VP.toApp(e.clientX, e.clientY); this._drag = { x, y }; } });
    addEventListener('pointerup', () => { this._drag = null; });
    addEventListener('pointermove', (e) => {
      if (!this._drag) return;
      const [ex, ey] = VP.toApp(e.clientX, e.clientY);
      this.orbit.yaw -= (ex - this._drag.x) * 0.006; this.orbit.pitch = Math.min(0.8, Math.max(0.02, this.orbit.pitch + (ey - this._drag.y) * 0.004));
      this._drag = { x: ex, y: ey }; this.orbit.auto = false;
    });
    addEventListener('wheel', (e) => { if (this.open) this.orbit.dist = Math.min(13, Math.max(5, this.orbit.dist + e.deltaY * 0.004)); });
  }

  _buildStudio() {
    const s = this.scene;
    s.background = new THREE.Color(0x07080b);
    s.fog = new THREE.Fog(0x07080b, 18, 45);
    // (what the paint mirrors - the lamps over the car - is lit up in _studioLights, once there is a renderer to do it)
    s.add(new THREE.HemisphereLight(0x9aa4b8, 0x14151a, 0.5));
    const key = new THREE.SpotLight(0xfff4e6, 70, 40, 0.6, 0.8, 1.5); key.position.set(4, 9, 5); s.add(key, key.target);
    const rim = new THREE.SpotLight(0xbfe0ff, 45, 40, 0.7, 0.8, 1.5); rim.position.set(-6, 6, -6); s.add(rim, rim.target);
    const fill = new THREE.PointLight(0xffd8c8, 9, 20); fill.position.set(-5, 1.5, 4); s.add(fill);
    // floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.25, metalness: 0.6 }));
    s.add(floor);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.9, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.35, metalness: 0.7 }));
    plat.position.y = 0.06; s.add(plat);
    this.platform = plat;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.035, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2a71b, toneMapped: false }));
    ring.position.y = 0.12; s.add(ring);
    // light strips on the back wall
    for (let i = -3; i <= 3; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 6, 0.08), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf2a71b : 0xfff4e2, toneMapped: false }));
      strip.position.set(i * 3.2, 3, -12); s.add(strip);
    }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.9 }));
    wall.position.set(0, 7, -12.2); s.add(wall);
    this.turn = new THREE.Group(); this.turn.position.y = 0.12; s.add(this.turn);
  }

  // The studio's lamps as a car sees them: rows of long soft panels overhead, a tall one either side, a cool and a red
  // strip low down behind - a room of its own, never shown, drawn once into the cube the paint, the glass and the floor
  // mirror. (It was a picture with white bars in it, no brighter than paper, and every car in here looked like clay.)
  _studioLights() {
    const R = this.game.rm?.renderer; if (this.env || !R) return;
    const room = new THREE.Scene(), box = (w, h, d, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); room.add(m); };
    box(30, 9, 30, 0, 4.4, 0, 0x2a2e36, 0.3);
    box(29, 0.02, 29, 0, 0.02, 0, 0x1c1e22, 0.5);
    for (let i = -2; i <= 2; i++) box(0.55, 0.05, 9, i * 1.9, 5.2, 0, 0xfff6ea, 9);
    box(0.05, 2.6, 7, 9, 2.4, 1, 0xffffff, 5); box(0.05, 2.6, 7, -9, 2.4, -1, 0xe6f0ff, 4);
    box(8, 1.6, 0.05, 0, 3, 11, 0xfff2e0, 4);
    box(16, 0.12, 0.05, 0, 0.9, -11, 0xf2a71b, 2.4); box(16, 0.1, 0.05, 0, 0.5, 10.5, 0xd92b20, 2);
    const W = this.game.rm.WGPU, o = { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const rt = W?.CubeRenderTarget ? new W.CubeRenderTarget(256, o) : new THREE.WebGLCubeRenderTarget(256, o), cam = new THREE.CubeCamera(0.1, 60, rt);
    cam.position.set(0, 1, 0); cam.update(R, room);
    room.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    rt.texture.userData.shared = true;
    this.scene.environment = this.env = rt.texture;
  }

  get save() { return this.game.save; }
  get owned() { return this.save.owns(this.viewId); }
  get custom() { return this.save.data.cars[this.viewId]?.custom || { ...DEFAULT_CUSTOM, ...(CARS[this.viewId]?.real ? { paint: 'factory', ...CARS[this.viewId].look } : {}) }; }
  get upgrades() { return this.save.data.cars[this.viewId]?.upgrades || { ...DEFAULT_UPGRADES }; }

  async show() {
    this.open = true;
    this._studioLights();
    this.viewId = this.save.data.currentCar;
    await this._loadCar();
    this.render();
  }
  hide() { this.open = false; if (this.car) { this.car.dispose(); this.car = null; } }

  async _loadCar() {
    const lib = this.game.lib;
    await lib.load([this.viewId], 1);
    if (this.car) { this.car.dispose(); this.car = null; }
    this.car = new VehicleRenderer(lib, this.viewId, { headlights: 0, shadow: false });
    this.car.applyCustom(this.custom);
    if (this.car.bike) { this.car.setRider(false); this.car.stand = 1; } // on the side stand in the showroom
    this.orbit.dist = CARS[this.viewId]?.bike ? 5.2 : Math.max(this.orbit.dist, 7);
    this.turn.add(this.car.group);
    const st = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, wheelOff: [0, 0, 0, 0], wheelComp: [0, 0, 0, 0], wheelSpin: 0, wheelSteer: 0.25, brake: 0, speed: 0, nitroActive: false, onGround: true, groundY: 0 };
    this.car.sync(st, 0.016, null, { night: 0.2 });
    this.car.group.position.set(0, 0, 0);
    this.car.group.rotation.set(0, 0, 0);
    this.car.beam.visible = false;
    for (const f of [...this.car.headFlares, ...this.car.tailFlares]) f.visible = false;
  }

  _charge(cost, label) {
    if (!this.owned) { this.game.ui.toast(`Buy this ${CARS[this.viewId]?.bike ? 'bike' : 'car'} first`, 'err'); return false; }
    if (this.save.data.cash < cost) { this.game.ui.toast(`Not enough cash for ${label}`, 'err'); this.game.audio?.playEvent('uiBack'); return false; }
    if (cost > 0) { this.save.addCash(-cost, label); this.game.audio?.playEvent('purchase'); }
    return true;
  }

  setCustom(key, value, cost) {
    if (this.custom[key] === value) return;
    if (!this._charge(cost, key)) return;
    this.save.data.cars[this.viewId].custom[key] = value;
    this.save.save();
    this.car.applyCustom(this.save.data.cars[this.viewId].custom);
    this.render();
  }

  render() {
    const g = this.game;
    const root = document.getElementById('screens');
    root.innerHTML = '';
    const s = h('div', 'screen garage');
    const left = h('div', 'garage-left');
    const right = h('div', 'garage-right');
    const P = g.progress;
    left.innerHTML = `<h1>Garage</h1><div class="sub">${formatMoney(this.save.data.cash)}, level ${P ? P.level : 1}</div>`;
    const car = CARS[this.viewId];
    const real = !!car.real;
    const imported = real && g.lib.isImported(this.viewId);
    this.tab ||= 'cars';
    const tabs = h('div', 'gtabs');
    for (const [id, label] of [['cars', 'Cars and bikes'], ['custom', 'Make it yours']]) {
      const b = h('button', this.tab === id ? 'on' : '', label);
      b.onclick = () => { this.tab = id; this.render(); g.audio?.playEvent('uiClick'); };
      tabs.appendChild(b);
    }
    left.appendChild(tabs);
    if (this.tab === 'cars') {
      // every car, grouped by class: owned / price / what unlocks it
      for (const tier of TIERS) {
        const ids = PLAYER_CAR_ORDER.filter((id) => CARS[id].tier === tier);
        if (!ids.length) continue;
        left.appendChild(h('div', 'gtier', sentence(TIER_NAMES[tier])));
        for (const id of ids) {
          const c = CARS[id];
          const own = this.save.owns(id), open = !P || P.isUnlocked(id);
          const status = own ? (id === this.save.data.currentCar ? '<span class="st drive">You drive this</span>' : '<span class="st own">Yours</span>')
            : open ? `<span class="st price">${c.price ? formatMoney(c.price) : 'Free'}</span>` : `<span class="st lock">${sentence(P.unlockText(id))}</span>`;
          const row = h('button', 'carrow' + (id === this.viewId ? ' on' : '') + (!own && !open ? ' locked' : ''), `<span class="brand">${c.brand}</span><span class="mdl">${c.model}${c.year ? ` <em>${c.year}</em>` : ''}</span>${status}`);
          row.onclick = async () => { this.viewId = id; await this._loadCar(); this.render(); g.audio?.playEvent('uiClick'); };
          left.appendChild(row);
        }
      }
    } else if (this.owned) {
      const c = this.custom;
      const cat = (title) => { const d = h('div', 'gcat', `<h3>${sentence(title)}</h3>`); left.appendChild(d); return d; };
      const swatches = (parent, colors, cur, fn) => {
        const w = h('div', 'swatches');
        for (const col of colors) {
          const sw = h('div', 'swatch' + (col === cur ? ' on' : '') + (col === 'factory' ? ' factory' : ''));
          if (col === 'factory') { sw.title = 'Factory paint'; sw.style.background = car.factoryColor ? `linear-gradient(135deg, ${car.factoryColor} 55%, #fff 56%)` : '#888'; } else sw.style.background = col;
          sw.onclick = () => fn(col); w.appendChild(sw);
        }
        parent.appendChild(w);
      };
      const choices = (parent, names, cur, fn) => {
        const o = h('div', 'opt');
        names.forEach((n, i) => { const b = h('button', i === cur || n === cur ? 'on' : '', typeof n === 'string' ? sentence(n.toUpperCase()) : n); b.onclick = () => fn(typeof cur === 'string' ? n : i); o.appendChild(b); });
        parent.appendChild(o);
      };
      swatches(cat(`Paint, ${formatMoney(PAINT_COST)}`), real ? ['factory', ...PAINTS] : PAINTS, c.paint, (v) => this.setCustom('paint', v, PAINT_COST));
      choices(cat('FINISH'), FINISHES, c.finish, (v) => this.setCustom('finish', v, PAINT_COST));
      if (!imported) {
        swatches(cat('SECONDARY COLOR'), PAINTS, c.paint2, (v) => this.setCustom('paint2', v, PAINT_COST));
        choices(cat(`Vinyl, ${formatMoney(VINYL_COST)}`), VINYLS, c.vinyl, (v) => this.setCustom('vinyl', v, VINYL_COST));
        choices(cat(`Wheels, ${formatMoney(WHEEL_COST)}`), RIM_NAMES, c.wheel, (v) => this.setCustom('wheel', v, WHEEL_COST));
        swatches(cat('WHEEL COLOR'), ['#c0c4ca', '#2a2c30', '#b08d57', '#e8e8ea', '#b3121f', '#1f4fd6', '#f2c200', '#101012'], c.wheelColor, (v) => this.setCustom('wheelColor', v, 300));
        choices(cat(`Spoiler, ${formatMoney(PART_COST)}`), SPOILER_NAMES, c.spoiler, (v) => this.setCustom('spoiler', v, PART_COST));
        choices(cat(`Hood, ${formatMoney(PART_COST)}`), HOOD_NAMES, c.hood, (v) => this.setCustom('hood', v, PART_COST));
        choices(cat(`Bumpers, ${formatMoney(PART_COST)}`), BUMPER_NAMES, c.bumper, (v) => this.setCustom('bumper', v, PART_COST));
      }
      if (!car.bike) choices(cat('WINDOW TINT'), ['Light', 'Medium', 'Dark', 'Limo'], Math.round(c.tint * 3), (v) => this.setCustom('tint', v / 3, 200));
      if (!imported || this.car?.caliperMat) swatches(cat('BRAKE CALIPERS'), ['#c01818', '#f2c200', '#1f4fd6', '#101012', '#1f9d55', '#ff6a00'], c.caliper, (v) => this.setCustom('caliper', v, 250));
    } else {
      left.appendChild(h('p', '', `<span style="color:var(--dim)">Buy this ${car.bike ? 'bike' : 'car'} to customize it.</span>`));
    }
    // right: identity, real specs, ratings, upgrades, credits
    const params = tunedParams(this.viewId, this.upgrades);
    const base = ratings(car.params), now = ratings(params);
    right.innerHTML = `<div class="car-brand">${car.brand}${car.year ? `, ${car.year}` : ''}</div><div class="car-title">${car.model}</div><div class="car-class">${sentence(TIER_NAMES[car.tier] || car.class)}</div><div class="car-blurb">${car.blurb}</div>`;
    if (car.spec) {
      const sp = car.spec;
      right.appendChild(h('div', 'specs', [[`${Math.round(sp.kw * 1.341)} hp`, 'Power'], [`${sp.kg} kg`, 'Weight'], car.bike ? [`${Math.round(sp.seat * 1000)} mm`, 'Seat'] : [sp.drive, 'Drive'], [`${sp.t100.toFixed(1)} s`, '0 to 100'], [`${sp.vmax} km/h`, 'Top speed']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')));
    }
    for (const [k, l] of [['speed', 'Top speed'], ['accel', 'Acceleration'], ['handling', 'Handling'], ['braking', 'Braking']]) {
      right.appendChild(h('div', 'meter', `<div class="t"><span>${l}</span><span>${now[k].toFixed(1)}</span></div><div class="b" style="position:relative"><div class="f" style="width:${Math.max(4, base[k] * 10)}%"></div><div class="f2" style="position:absolute;top:0;height:100%;left:${base[k] * 10}%;width:${Math.max(0, (now[k] - base[k]) * 10)}%"></div></div>`));
    }
    if (!car.spec) right.appendChild(h('div', 'meter', `<div class="t"><span>About</span><span>${Math.round(params.maxSpeed * 3.6)} km/h, ${Math.round(params.enginePower * 1.341)} hp, ${params.drive}</span></div>`));
    if (this.owned) {
      right.appendChild(h('h3', '', 'Tuning'));
      for (const k of UPGRADE_KEYS) {
        const lv = this.upgrades[k] || 0;
        const row = h('div', 'upg', `<div>${UPGRADE_NAMES[k]} <span class="now">${sentence(UPGRADE_LEVELS[lv])}</span><div class="lv">${[1, 2, 3].map((i) => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</div></div>`);
        const b = h('button', 'btn', lv >= 3 ? 'All there is' : formatMoney(UPGRADE_COST[lv + 1]));
        b.disabled = lv >= 3;
        b.onclick = () => {
          if (!this._charge(UPGRADE_COST[lv + 1], UPGRADE_NAMES[k])) return;
          this.save.data.cars[this.viewId].upgrades[k] = lv + 1;
          this.save.save();
          bus.emit('progress:upgrade', { car: this.viewId, key: k, level: lv + 1 });
          this.render();
        };
        row.appendChild(b);
        right.appendChild(row);
      }
    }
    if (car.source) {
      right.appendChild(h('div', 'credit', imported
        ? `3D model: <a href="${car.source.url}" target="_blank" rel="noopener">"${car.source.title}"</a> by ${car.source.author} · CC BY 4.0 (modified)`
        : `Preview model — the real ${car.brand} model ("${car.source.title}" by ${car.source.author}, CC BY 4.0) is installed with <code>node tools/import-cars.mjs</code>`));
    }
    // bottom
    const bottom = h('div', 'garage-bottom');
    const open = !P || P.isUnlocked(this.viewId);
    if (!this.owned) {
      if (open) {
        const buy = h('button', 'btn primary', `${car.price ? `Buy for ${formatMoney(car.price)}` : 'Take it, it is free'}`);
        buy.onclick = () => {
          if (this.save.buyCar(this.viewId, car.price, real)) { g.audio?.playEvent('purchase'); g.ui.toast(`${car.name} purchased`, 'cash'); bus.emit('progress:carBought', { id: this.viewId }); this.render(); }
          else g.ui.toast('Not enough cash', 'err');
        };
        bottom.appendChild(buy);
      } else {
        const lock = h('button', 'btn locked', `Not yet: ${sentence(P.unlockText(this.viewId))}`);
        lock.disabled = true;
        bottom.appendChild(lock);
      }
    } else if (this.viewId !== this.save.data.currentCar) {
      const use = h('button', 'btn primary', 'Drive this one');
      use.onclick = () => { this.save.data.currentCar = this.viewId; this.save.save(); this.render(); g.ui.toast(`${car.name} selected`); };
      bottom.appendChild(use);
    }
    const repair = h('button', 'btn', 'Repair, free');
    repair.onclick = () => { g.player?.physics && (g.player.state.damage = 0); g.player?.renderer.repair(); g.ui.toast('Car repaired'); };
    const done = h('button', 'btn', document.documentElement.classList.contains('touch') ? 'Back' : '<kbd>Esc</kbd>Back');
    done.onclick = () => g.closeGarage();
    bottom.append(repair, done);
    s.append(left, right, bottom);
    root.appendChild(s);
    g.ui.current = 'garage';
    g.ui.focusList = []; g.ui.onBack = () => g.closeGarage();
  }

  update(dt) {
    if (!this.open) return;
    if (this.orbit.auto) this.orbit.yaw += dt * 0.18;
    const o = this.orbit;
    this.camera.position.set(Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, 0.9 + Math.sin(o.pitch) * o.dist, Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist);
    this.camera.lookAt(0, 0.65, 0);
    this.camera.aspect = VP.width() / VP.height(); this.camera.updateProjectionMatrix();
    this.turn.rotation.y = damp(this.turn.rotation.y, 0, 1, dt);
  }
}
