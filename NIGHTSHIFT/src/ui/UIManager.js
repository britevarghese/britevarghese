// UIManager: main menu, pause, settings, world map, event briefing, results, toasts and the
// F3 developer overlay. Keyboard, mouse and gamepad navigation for every menu.
import { hasUpdates, updatesRow, updateState, onUpdate, lookForUpdate } from './Updates.js';
import { before, open as openSave, pack, put, sum } from '../core/SaveFile.js';
import { MAP_SCALE } from './MapRenderer.js';
import { friendColor } from '../networking/NetworkClient.js';
import * as VP from '../core/Viewport.js';
import { bus } from '../core/EventBus.js';
import { WheelSetup } from './WheelSetup.js';
import { profileFor, gamepads } from '../core/Wheel.js';
import { controllersBlocked, secureUrl, openSecure } from '../core/SecureMove.js';
import { QUALITY_LEVELS, QUALITY_LABELS } from '../core/QualityManager.js';
import { formatMoney, formatTime } from '../core/util.js';
import { RACE_TYPE_NAMES } from '../races/RaceEvents.js';
import { SAFEHOUSES, SHOPS } from '../world/CityLayout.js';
import { CHAPTERS, MISSIONS } from '../progression/Missions.js';
import { CARS } from '../vehicles/VehicleCatalog.js';
import { FILTERS } from '../camera/PhotoMode.js';
import { REPLAY_CAMS } from '../replay/Replay.js';
import { STORY, STORY_CHAPTERS, CAST } from '../story/StoryData.js';
import { PROPERTIES, JOBS, INCOME_PERIOD } from '../world/Empire.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

export class UIManager {
  constructor(game) {
    this.game = game;
    // the browser says the game can be installed (or it just was): refresh the menu's INSTALL APP item
    addEventListener('nightshift:installable', () => { if (this.current === 'menu') this.showMainMenu(); });
    this.screens = document.getElementById('screens');
    this.toasts = document.getElementById('toasts');
    this.dev = document.getElementById('dev');
    this.current = null;
    this.focusList = []; this.focusIdx = 0;
    bus.on('toast', (t) => this.toast(t.text, t.type, t.time));
    // a steering wheel plugged in with its pedals not learnt yet
    this.wheelSetup = new WheelSetup(game.settings);
    bus.on('wheel:setup', (e) => this.wheelSetup.start(e.id));
  }

  toast(text, type = '', time = 3) {
    for (const o of [...this.toasts.children]) if (o._text === text) o.remove();   // (the same again: once is enough)
    const e = h('div', 'toast ' + type, text); e._text = text;
    this.toasts.appendChild(e);
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 450); }, time * 1000);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  clear() { this.screens.innerHTML = ''; this.current = null; this.focusList = []; }

  _menuNav(items, onBack) {
    this.focusList = items; this.focusIdx = 0; this.onBack = onBack;
    items.forEach((b, i) => {
      b.addEventListener('mouseenter', () => { this.focusIdx = i; this._focus(); this.game.audio?.playEvent('uiHover'); });
      b.addEventListener('click', () => this.game.audio?.playEvent('uiClick'));
    });
    this._focus();
  }
  _focus() { this.focusList.forEach((b, i) => b.classList.toggle('sel', i === this.focusIdx)); }

  // called each frame with the input manager while a menu is open
  navigate(input) {
    if (!this.focusList.length) { if (input.consume('back') && this.onBack) this.onBack(); return; }
    if (input.consume('up')) { this.focusIdx = (this.focusIdx + this.focusList.length - 1) % this.focusList.length; this._focus(); this.game.audio?.playEvent('uiHover'); }
    if (input.consume('down')) { this.focusIdx = (this.focusIdx + 1) % this.focusList.length; this._focus(); this.game.audio?.playEvent('uiHover'); }
    if (input.consume('confirm')) this.focusList[this.focusIdx]?.click();
    if (input.consume('back') && this.onBack) { this.game.audio?.playEvent('uiBack'); this.onBack(); }
  }

  // ------------------------------------------------------------------ main menu
  showMainMenu() {
    this.clear();
    const g = this.game;
    const s = h('div', 'screen menu-main');
    s.innerHTML = `<img class="logo" src="/icons/logo.svg" alt="VETTA: Kannur Nights"><div class="tag">${this.game.world?.kerala ? 'KERALA · GOD\'S OWN COUNTRY' : 'PORT HALVERN · AFTER DARK'}</div>`;
    const list = h('div', 'menu-list');
    const items = [
      ['PLAY', 'Free roam the city — races, pursuits, cash', () => g.play()],
      ['LOAD GAME', 'Carry on from a saved game', () => this.showSlots('load', () => this.showMainMenu())],
      ['CAREER', 'Driver level, missions and car unlocks', () => this.showCareer(() => this.showMainMenu())],
      ['GARAGE', 'Cars, paint, parts & performance', () => g.openGarage()],
      ['MAP', 'City map, events and safehouses', () => this.showMap(true)],
      ['SETTINGS', 'Graphics, gameplay, audio', () => this.showSettings(() => this.showMainMenu())],
      ...(window.nightshiftInstall ? [['INSTALL APP', 'Install VETTA: opens full screen, loads faster', async () => { const p = window.nightshiftInstall; window.nightshiftInstall = null; await p.prompt(); this.showMainMenu(); }]] : []),
      ...(['found', 'ready'].includes(updateState().at) ? [['UPDATE', `Version ${updateState().version} is out: this one is ${window.vettaDesktop.version}`, () => this.showSettings(() => this.showMainMenu(), 1)]] : []),
      ['EXIT', 'Leave VETTA', () => this.showExit()],
    ];
    const btns = items.map(([t, sub, fn]) => { const b = h('button', 'menu-item', `${t}<small>${sub}</small>`); b.onclick = fn; list.appendChild(b); return b; });
    s.appendChild(list);
    const d = g.save.data;
    const L = g.progress?.info || { level: 1, into: 0, need: 1 };
    s.appendChild(h('div', 'menu-stats', `<div class="v">${formatMoney(d.cash)}</div><div class="l">CASH</div><div class="v" style="margin-top:.8rem">${L.level}</div><div class="l">DRIVER LEVEL</div><div class="xpline"><i style="width:${L.need ? Math.round(L.into / L.need * 100) : 100}%"></i></div><div class="v" style="margin-top:.8rem">${d.raceWins}</div><div class="l">RACE WINS</div>`));
    const adv = g.quality.advice(g.rm.backend);
    if (adv && adv.level !== 'info') {
      const n = h('div', 'gpu-notice ' + adv.level, `<b>${adv.title}</b><span>${adv.text}</span>`);
      s.appendChild(n);
    }
    s.appendChild(h('div', 'menu-foot', `${g.quality.gpu.name} · ${g.rm.backend.toUpperCase()} · ${QUALITY_LABELS[g.quality.level]} ${document.documentElement.classList.contains('touch') ? '· touch controls: stick to steer / walk, pedals on the right, drag to look' : '· W/S throttle-brake · A/D steer · SPACE handbrake · SHIFT nitrous · V camera · F get in/out · M map · I replay · F2 photo · ESC pause'}`));
    this.screens.appendChild(s);
    this.current = 'menu';
    this._menuNav(btns, null);
    // (the installed game: is there a newer one? The menu says so as soon as it's known)
    if (hasUpdates()) { this._offUpd?.(); this._offUpd = onUpdate((u) => { if (u.at === 'found' && this.current === 'menu') this.showMainMenu(); }); setTimeout(() => lookForUpdate(g.settings.gameplay.updates !== false), 4000); }
  }

  showExit() {
    this.clear();
    const s = h('div', 'screen center dim-bg');
    const box = h('div', 'panel pause-box', `<h1>EXIT</h1><p style="color:var(--dim);line-height:1.5">Progress and settings are saved automatically.${window.vettaDesktop ? '' : '<br>You can close this browser tab now.'}</p>`);
    const back = h('button', 'menu-item', 'BACK');
    back.onclick = () => this.showMainMenu();
    // (the installed game closes itself; a browser's tab is the player's to close)
    const D = window.vettaDesktop, full = h('button', 'menu-item', D ? 'QUIT TO WINDOWS' : 'EXIT FULLSCREEN');
    full.onclick = () => { if (D) { this.game.save.save(); D.quit(); return; } document.exitFullscreen?.().catch(() => {}); this.showMainMenu(); };
    box.append(back, full);
    s.appendChild(box);
    this.screens.appendChild(s);
    this.game.save.save();
    this.current = 'exit';
    this._menuNav([back, full], () => this.showMainMenu());
  }

  // ------------------------------------------------------------------ save / load
  showSlots(kind, onBack) {
    this.clear();
    const g = this.game, slots = g.saveSlots();
    const s = h('div', 'screen center dim-bg');
    const box = h('div', 'panel pause-box', `<h1>${kind === 'save' ? 'SAVE GAME' : 'LOAD GAME'}</h1>`);
    const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const btns = slots.map((sl, i) => {
      const label = sl ? `SLOT ${i + 1}<small>${sl.place || 'Kerala'} · ${formatMoney(sl.cash || 0)} · level ${sl.level || 1} · ${when(sl.t)}</small>` : `SLOT ${i + 1}<small>empty</small>`;
      const b = h('button', 'menu-item', label);
      if (kind === 'load' && !sl) b.disabled = true;
      b.onclick = () => {
        if (kind === 'save') { const ok = g.saveSlot(i); this.toast(ok ? `Saved to slot ${i + 1}` : 'Could not save (browser storage is full or blocked)', '', 2.5); this.showSlots('save', onBack); }
        else g.loadSlot(i);
      };
      box.appendChild(b);
      return b;
    });
    // (to another computer, or from the browser into the installed game)
    const file = h('button', 'menu-item', kind === 'save' ? 'SAVE TO A FILE<small>to take it to another computer, or into the Windows app</small>' : 'OPEN A FILE<small>progress saved on another computer, or in the browser</small>'); file.onclick = () => (kind === 'save' ? this.saveFile() : this.openFile(onBack)); box.appendChild(file); btns.push(file);
    const kept = kind === 'load' && before(); if (kept) { const b = h('button', 'menu-item', `GO BACK<small>to what was here before the file you opened: ${this._sum(kept)}</small>`); b.onclick = () => this.askFile(kept, onBack); box.appendChild(b); btns.push(b); }
    const back = h('button', 'menu-item', 'BACK');
    back.onclick = onBack;
    box.appendChild(back);
    box.appendChild(h('div', 'hint', kind === 'save' ? 'Saves your progress, car, position, time of day and weather. (Progress is also saved automatically.)' : 'Loading puts you back where that game was saved.'));
    s.appendChild(box);
    this.screens.appendChild(s);
    this.current = 'slots';
    this._menuNav([...btns.filter((b) => !b.disabled), back], onBack);
  }

  _sum(d) { const q = sum(d); return `${formatMoney(q.cash)} · ${q.missions} mission${q.missions === 1 ? '' : 's'} done${q.slots ? ` · ${q.slots} saved game${q.slots === 1 ? '' : 's'}` : ''}`; }
  saveFile() {
    this.game.save.save(); const d = new Date(), a = document.createElement('a'), url = URL.createObjectURL(new Blob([pack()], { type: 'application/json' })), p = (n) => String(n).padStart(2, '0');
    a.href = url; a.download = `vetta-progress-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); this.toast('Saved to a file. In the other VETTA: Load game > Open a file', '', 5);
  }
  openFile(onBack) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => { const f = i.files?.[0]; if (!f) return; if (f.size > 8e6) { this.toast('That file is too big to be a VETTA save.', 'err', 5); return; } const q = openSave(await f.text()); if (q.why) this.toast(q.why, 'err', 5); else this.askFile(q.d, onBack); }; i.click();
  }
  // (nothing's replaced without being asked, and it can be gone back on)
  askFile(d, onBack) {
    this.clear(); this.game.save.save(); const s = h('div', 'screen center dim-bg'), box = h('div', 'panel pause-box', `<h1>USE THIS PROGRESS?</h1><p style="color:var(--dim);line-height:1.6">In the file: <b style="color:var(--text)">${this._sum(d)}</b><br>Here now: <b style="color:var(--text)">${this._sum(JSON.parse(pack()))}</b><br><br>The file takes the place of what's here. What's here is kept: Load game &gt; Go back.</p>`);
    const yes = h('button', 'menu-item', 'USE IT'), no = h('button', 'menu-item', 'LEAVE IT AS IT IS'); no.onclick = () => this.showSlots('load', onBack);
    yes.onclick = () => { if (!put(d)) { this.toast('There is no room for it in this browser\'s storage. Nothing was changed.', 'err', 5); return; } this.game.save.save = () => {}; this.game.saveSlot = () => false; location.reload(); };
    box.append(yes, no); s.appendChild(box); this.screens.appendChild(s); this.current = 'slots'; this._menuNav([no, yes], () => this.showSlots('load', onBack));
  }

  // ------------------------------------------------------------------ pause
  showPause() {
    this.clear();
    const g = this.game;
    const s = h('div', 'screen center dim-bg');
    const box = h('div', 'panel pause-box', '<h1>PAUSED</h1>');
    const items = [
      ['RESUME', () => g.resume()],
      ['SAVE GAME', () => this.showSlots('save', () => this.showPause())],
      ['LOAD GAME', () => this.showSlots('load', () => this.showPause())],
      ['MAP', () => this.showMap(false)],
      ...(g.phone?.available ? [['PHONE', () => { g.resume(); g.phone.open(); }]] : []),
      ['PHOTO MODE', () => g.photo.enter()],
      ['INSTANT REPLAY', () => { if (!g.replay.enter()) this.showPause(); }],
      ['CAREER', () => this.showCareer(() => this.showPause())],
      ['SETTINGS', () => this.showSettings(() => this.showPause())],
      ['RESET CAR', () => { g.resetPlayer(); g.resume(); }],
      ['CHEAT CODES', () => g.cheats.page(this, () => this.showPause())],
    ];
    // the garage from here too, when G would open it (the only way in on a touch screen or a pad, short of driving to one)
    { const s0 = g.player?.state; if (s0 && !g.onFoot?.active && !g.police.inPursuit && !g.races.active && !g.story?.active && Math.hypot(s0.vx || 0, s0.vz || 0) < 3) items.splice(4, 0, ['GARAGE', () => { g.resume(); g.openGarage(); }]); }
    if (g.races.active) items.push(['QUIT EVENT', () => { g.races.abort(); g.resume(); }]);
    // the story's prologue: skip it while it plays, or play it (again) from here
    if (g.story?.active?.m?.prologue) items.push(['SKIP PROLOGUE', () => { g.resume(); g.story.skipPrologue(); }]);
    else if (g.world.kerala && g.story?.prologue && !g.story.active && !g.races.active && !g.police.inPursuit) items.push([g.story.done[g.story.prologue.id] ? 'REPLAY PROLOGUE' : 'PLAY PROLOGUE', () => { g.resume(); g.story.startPrologue(); }]);
    items.push(['TOGGLE FULLSCREEN', () => g.toggleFullscreen()]);
    items.push(['MAIN MENU', () => g.toMainMenu()]);
    const btns = items.map(([t, fn]) => { const b = h('button', 'menu-item', t); b.onclick = fn; box.appendChild(b); return b; });
    box.appendChild(h('div', 'hint', (document.documentElement.classList.contains('touch') ? '' : 'ESC resume · ') + 'physics, traffic and police are frozen while paused'));
    s.appendChild(box);
    this.screens.appendChild(s);
    this.current = 'pause';
    this._menuNav(btns, () => g.resume());
  }

  // ------------------------------------------------------------------ story
  showStoryFail(m, reason) {
    this.clear();
    const g = this.game;
    g.state.mode = 'results'; g.audio.setPaused(true);
    const s = h('div', 'screen center dim-bg');
    const box = h('div', 'panel brief', `<div class="type">STORY · ${m.title.toUpperCase()}</div><h1 style="color:#ff3d5a">MISSION FAILED</h1><p>${reason}</p>`);
    const row = h('div', 'row2');
    const retry = h('button', 'btn primary', 'RETRY'); retry.onclick = () => { this.clear(); g.state.mode = 'drive'; g.audio.setPaused(false); document.getElementById('hud').classList.remove('hidden'); g.story.retry(m); };
    const quit = h('button', 'btn', 'CONTINUE'); quit.onclick = () => g.resume();
    row.append(retry, quit); box.appendChild(row);
    s.appendChild(box); this.screens.appendChild(s);
    this.current = 'results';
    this._menuNav([retry, quit], () => g.resume());
  }

  // ------------------------------------------------------------------ photo mode
  showPhoto(pm) {
    this.clear();
    const o = pm.opts;
    const s = h('div', 'photo-ui');
    const panel = h('div', 'panel photo-panel', '<h2>PHOTO MODE</h2>');
    const row = (label, key, min, max, step, fmt, onInput) => {
      const r = h('div', 'photo-row');
      const val = h('span', 'photo-val', fmt(o[key]));
      const inp = h('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = o[key];
      inp.oninput = () => { o[key] = +inp.value; val.textContent = fmt(o[key]); onInput?.(o[key]); };
      r.append(h('label', '', label), val, inp);
      panel.appendChild(r);
    };
    row('LENS', 'fov', 15, 100, 1, (v) => `${Math.round(18 / Math.tan((v * Math.PI) / 360))} mm`);
    row('EXPOSURE', 'ev', -2, 2, 0.1, (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} EV`);
    row('ROLL', 'roll', -30, 30, 1, (v) => `${v}°`);
    row('MOTION BLUR', 'blur', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`);
    row('VIGNETTE', 'vignette', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`);
    row('TIME', 'hour', 0, 23.9, 0.1, (v) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`, (v) => pm.setHour(v));
    const fl = h('div', 'photo-filters');
    for (const [id, f] of Object.entries(FILTERS)) {
      const b = h('button', 'photo-filter' + (o.filter === id ? ' on' : ''), f.label);
      b.onclick = () => { o.filter = id; fl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); b.blur(); };
      fl.appendChild(b);
    }
    panel.appendChild(fl);
    const shot = h('button', 'menu-item photo-shot', 'SAVE PHOTO');
    shot.onclick = () => { pm.capture(); shot.blur(); };
    const back = h('button', 'menu-item', 'EXIT');
    back.onclick = () => pm.exit();
    panel.append(shot, back);
    panel.appendChild(h('div', 'hint', 'DRAG orbit · RIGHT-DRAG pan · WHEEL zoom · WASD/QE move · ENTER save · H hide · ESC exit'));
    s.appendChild(panel);
    s.appendChild(h('div', 'photo-flash'));
    this.screens.appendChild(s);
    this.current = 'photo';
  }
  // ------------------------------------------------------------------ instant replay
  showReplay(r) {
    this.clear();
    const s = h('div', 'replay-ui');
    s.innerHTML = `<div class="replay-badge"><i></i>REPLAY</div>
      <div class="replay-bar panel"><div class="replay-row"><button class="replay-btn" data-a="play"></button><div class="replay-track"><i></i></div><span class="replay-time"></span></div>
      <div class="replay-row small"><button class="replay-btn" data-a="cam"></button><button class="replay-btn" data-a="speed"></button><button class="replay-btn" data-a="photo">PHOTO</button><button class="replay-btn" data-a="exit">EXIT</button></div>
      <div class="hint">ENTER/H play-pause · ←/→ scrub · ↑/↓ speed · V camera · F2 photo · ESC back to driving</div></div>`;
    const act = { play: () => { r.playing = !r.playing; }, cam: () => { r.cam = (r.cam + 1) % REPLAY_CAMS.length; r.track = null; }, speed: () => { r.speedIdx = (r.speedIdx + 3) % 4; }, photo: () => r.toPhoto(), exit: () => r.exit(true) };
    s.querySelectorAll('.replay-btn').forEach((b) => { b.onclick = () => { act[b.dataset.a](); b.blur(); this.updateReplay(r); }; });
    const track = s.querySelector('.replay-track');
    track.onpointerdown = (e) => { const f = (e.clientX - track.getBoundingClientRect().left) / track.clientWidth; r.t = r.t0 + Math.max(0, Math.min(0.999, f)) * (r.t1 - r.t0); r.track = null; };
    this.screens.appendChild(s);
    this.current = 'replay';
    this.updateReplay(r);
  }
  updateReplay(r) {
    const s = this.screens.querySelector('.replay-ui');
    if (!s) return;
    const f = (r.t - r.t0) / Math.max(0.01, r.t1 - r.t0);
    s.querySelector('.replay-track i').style.width = `${(f * 100).toFixed(1)}%`;
    s.querySelector('.replay-time').textContent = `${(r.t - r.t0).toFixed(1)} / ${(r.t1 - r.t0).toFixed(1)} s`;
    const cam = REPLAY_CAMS[r.cam];
    s.querySelector('[data-a=cam]').textContent = cam === 'AUTO' ? `CAM: AUTO (${r.shot || ''})` : `CAM: ${cam}`;
    s.querySelector('[data-a=speed]').textContent = `SPEED ${r.speedLabel}`;
    s.querySelector('[data-a=play]').textContent = r.playing ? '❚❚' : '▶';
  }

  togglePhotoPanel() { this.screens.querySelector('.photo-panel')?.classList.toggle('hidden'); }
  photoFlash() {
    const f = this.screens.querySelector('.photo-flash');
    if (!f) return;
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }

  // ------------------------------------------------------------------ career
  // Kerala: how much of the game is done (story, races, masks, jobs), and the races and jobs themselves
  completion() {
    const g = this.game, sd = g.save.data.story?.done || {}, rc = g.save.data.racesCompleted || {}, J = g.save.data.jobs || {};
    const story = STORY.length ? STORY.filter((m) => sd[m.id]).length / STORY.length : 0;
    const evs = g.races?.events || [], races = evs.length ? evs.filter((e) => rc[e.def.id] != null).length / evs.length : 0;
    const masks = Object.keys(g.save.data.masks || {}).length / 50;
    const jobs = (Math.min(10, J.fares || 0) + Math.min(10, J.parcels || 0)) / 20;
    const B = g.biz, biz = B?.list.length ? B.owned().length / B.list.length : Object.keys(g.save.data.biz?.owned || {}).length / 10;
    return { pct: Math.floor((story * 0.45 + races * 0.2 + masks * 0.15 + jobs * 0.1 + biz * 0.1) * 100), story, races, masks, jobs, biz };
  }
  _keralaCareer(box, list) {
    const g = this.game, C = this.completion(), rc = g.save.data.racesCompleted || {}, J = g.save.data.jobs || {};
    box.insertBefore(h('div', 'career-next', `COMPLETION · <b>${C.pct}%</b> · story ${Math.round(C.story * 100)}% · races ${Math.round(C.races * 100)}% · masks ${Math.round(C.masks * 100)}% · jobs ${Math.round(C.jobs * 100)}% · businesses ${Math.round(C.biz * 100)}%`), box.querySelector('.career-next') || null);
    const evs = g.races?.events || [];
    list.appendChild(h('div', 'chapter', `<span>RACES · ${evs.filter((e) => rc[e.def.id] != null).length}/${evs.length}</span><span>the yellow markers on the map · E to enter</span>`));
    for (const e of evs) {
      const t = rc[e.def.id], f = g.focusState, km = Math.hypot(e.start.x - f.x, e.start.z - f.z) / 1000;
      list.appendChild(h('div', 'mission' + (t != null ? ' done' : ''), `<div class="mt"><b>${t != null ? '✓ ' : ''}${e.def.name}</b><span>${t != null ? `BEST ${formatTime(t)}` : `${(RACE_TYPE_NAMES[e.def.type] || e.def.type).toUpperCase()} · ${km < 10 ? km.toFixed(1) : Math.round(km)} km`}</span></div><div class="md">${e.def.desc}</div>`));
    }
    const B = g.biz;
    if (B) {
      list.appendChild(h('div', 'chapter', `<span>BUSINESSES · ${B.owned().length}/${B.list.length}</span><span>${formatMoney(B.income())} every 5 min · earned ${formatMoney(B.data.earned || 0)}</span>`));
      for (const b of B.list) { const own = B.owns(b.id); list.appendChild(h('div', 'mission' + (own ? ' done' : ''), `<div class="mt"><b>${own ? '✓ ' : ''}${b.name}</b><span>${own ? 'OWNED' : formatMoney(b.price)} · ${formatMoney(b.income)} / 5 min</span></div><div class="md">${b.blurb}</div>`)); }
    }
    list.appendChild(h('div', 'chapter', `<span>JOBS · ${(J.fares || 0) + (J.parcels || 0)} DONE</span><span>phone (T) · Jobs</span>`));
    list.appendChild(h('div', 'mission' + ((J.fares || 0) >= 10 && (J.parcels || 0) >= 10 ? ' done' : ''), `<div class="mt"><b>Taxi fares ${J.fares || 0} · parcels ${J.parcels || 0}</b><span>earned ${formatMoney(J.earned || 0)} · best streak ${J.best || 0}</span></div><div class="md">Ten of each count toward completion.</div>`));
    { const BT = g.save.data.boat; list.appendChild(h('div', 'mission', `<div class="mt"><b>Buoy runs</b><span>${BT?.runs || 0} finished${BT?.best?.pace ? ` · fastest ${(BT.best.pace * 3.6).toFixed(0)} km/h over ${BT.best.n} buoys` : ''}</span></div><div class="md">Take a boat at the water's edge (E) and press E again out on open water.</div>`)); }
    list.appendChild(h('div', 'mission', `<div class="mt"><b>Street events</b><span>${g.save.data.events || 0} thieves stopped</span></div><div class="md">Chain snatchers and stolen autos turn up while you drive about: E to give chase.</div>`));
  }

  showCareer(onBack) {
    this.clear();
    const g = this.game, P = g.progress;
    const L = P.info;
    const s = h('div', 'screen center dim-bg');
    const box = h('div', 'panel career');
    box.appendChild(h('h1', '', 'CAREER'));
    box.appendChild(h('div', 'career-head', `<div class="lvbig">LEVEL ${L.level}</div><div class="xpline big"><i style="width:${L.need ? Math.round(L.into / L.need * 100) : 100}%"></i></div><div class="xptext">${L.need ? `${L.into.toLocaleString()} / ${L.need.toLocaleString()} XP to level ${L.level + 1}` : 'MAX LEVEL'} · race payouts x${P.rewardMult.toFixed(2)}</div>`));
    if (g.masks?.enabled) { const n = g.masks.count, hn = g.masks.hint(); box.appendChild(h('div', 'career-next', `THEYYAM MASKS · <b>${n}/50</b> found${hn ? ` · one is hidden somewhere in <b>${hn.name}</b> (${hn.km.toFixed(1)} km)` : ' · all found!'}`)); }
    // next car unlocks by level

    const list = h('div', 'career-list');
    if (g.world.kerala) this._keralaCareer(box, list);
    else {
      // empire: properties and odd jobs
      const E = g.empire, owned = PROPERTIES.filter((p) => E.owns(p.id));
      const perCycle = owned.reduce((a, p) => a + (p.income || 0), 0);
      list.appendChild(h('div', 'chapter', `<span>EMPIRE · ${owned.length}/${PROPERTIES.length} PROPERTIES</span><span>${formatMoney(perCycle)} / ${INCOME_PERIOD / 60} min · earned ${formatMoney(E.data.earned || 0)}</span>`));
      for (const p of PROPERTIES) {
        const own = E.owns(p.id);
        list.appendChild(h('div', 'mission' + (own ? ' done' : ''), `<div class="mt"><b>${own ? '✓ ' : ''}${p.name}</b><span>${own ? 'OWNED' : formatMoney(p.price)}</span></div><div class="md">${p.kind === 'safehouse' ? 'Safehouse · respawn, rest & save' : `Business · ${formatMoney(p.income)} every ${INCOME_PERIOD / 60} min`} · ${p.blurb}</div>`));
      }
      const jd = E.data.jobs || {};
      list.appendChild(h('div', 'mission', `<div class="mt"><b>Odd jobs</b><span>${JOBS.map((j) => `${j.label} ${jd[j.id] || 0}`).join(' · ')}</span></div><div class="md">Taxi fares, courier runs and car exports: the yellow, green and orange stands on the map.</div>`));
    }
    // story campaign
    const sd = g.save.data.story?.done || {};
    const avail = g.story?.available() || {};
    for (const ch of STORY_CHAPTERS) {
      const ms = STORY.filter((m) => (m.chapter || 1) === ch.id);
      const n = ms.filter((m) => sd[m.id]).length;
      list.appendChild(h('div', 'chapter', `<span>STORY ${ch.id} · ${ch.name.toUpperCase()}</span><span>${n}/${ms.length}</span>`));
      for (const m of ms) {
        const complete = !!sd[m.id], next = Object.values(avail).includes(m), c = CAST[m.giver];
        list.appendChild(h('div', 'mission' + (complete ? ' done' : '') + (m.finale || m.chapterEnd ? ' finale' : ''), `<div class="mt"><b>${complete ? '✓ ' : ''}${complete || next ? m.title : '???'}</b><span>${complete ? 'COMPLETE' : next ? `<span style="color:${c.color}">AVAILABLE · ${c.name}</span>` : 'LOCKED'}</span></div><div class="mr">${complete || next ? `${formatMoney(m.reward.cash)} · ${m.reward.xp.toLocaleString()} XP` : ''}</div>`));
      }
    }
    const done = g.save.data.missions;
    for (const ch of CHAPTERS) {
      const open = P.chapterOpen(ch.id);
      const ms = MISSIONS.filter((m) => m.chapter === ch.id);
      const n = ms.filter((m) => done[m.id]?.done).length;
      list.appendChild(h('div', 'chapter' + (open ? '' : ' locked'), `<span>CHAPTER ${ch.id} · ${ch.name.toUpperCase()}</span><span>${open ? `${n}/${ms.length}` : `🔒 LEVEL ${ch.level} OR FINISH CHAPTER ${ch.id - 1}`}</span>`));
      if (!open) continue;
      for (const m of ms) {
        const complete = !!done[m.id]?.done;
        const prog = P.progressOf(m);
        const pct = Math.round((prog / m.target) * 100);
        const val = m.unit ? `${Math.floor(prog)}/${m.target} ${m.unit}` : `${Math.floor(prog)}/${m.target}`;
        list.appendChild(h('div', 'mission' + (complete ? ' done' : '') + (m.finale ? ' finale' : ''), `<div class="mt"><b>${complete ? '✓ ' : ''}${m.name}</b><span>${complete ? 'COMPLETE' : val}</span></div><div class="md">${m.desc}</div><div class="mbar"><i style="width:${complete ? 100 : pct}%"></i></div><div class="mr">${P.rewardText(m.reward)}</div>`));
      }
    }
    box.appendChild(list);
    const back = h('button', 'menu-item', 'BACK');
    back.onclick = () => onBack();
    box.appendChild(back);
    s.appendChild(box);
    this.screens.appendChild(s);
    this.current = 'career';
    this._menuNav([back], onBack);
  }

  // ------------------------------------------------------------------ settings
  showSettings(onBack, at) {
    this.clear(); if (at !== undefined) this._settingsTab = at;
    const g = this.game;
    const S = g.settings;
    const s = h('div', 'screen center dim-bg');
    const box = h('div', 'panel settings');
    box.appendChild(h('h1', '', 'SETTINGS'));
    const tabs = h('div', 'tabs');
    const body = h('div', 'set-body');
    const tabNames = ['GRAPHICS', 'GAMEPLAY', 'AUDIO', 'MULTIPLAYER', 'CONTROLS'];
    let tab = this._settingsTab || 0;
    const opt = (label, desc, section, key, values, labels, after) => {
      const row = h('div', 'row');
      row.appendChild(h('div', '', `<label>${label}</label>${desc ? `<div class="desc">${desc}</div>` : ''}`));
      const o = h('div', 'opt');
      values.forEach((v, i) => {
        const b = h('button', S.data[section][key] === v ? 'on' : '', labels ? labels[i] : String(v).toUpperCase());
        b.onclick = () => { S.set(section, key, v); after?.(v); render(); };
        o.appendChild(b);
      });
      row.appendChild(o);
      body.appendChild(row);
    };
    const slider = (label, section, key, min, max, step, after) => {
      const row = h('div', 'row');
      row.appendChild(h('label', '', label));
      const inp = h('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = S.data[section][key];
      inp.oninput = () => { S.set(section, key, +inp.value); after?.(+inp.value); };
      row.appendChild(inp);
      body.appendChild(row);
    };
    const render = () => {
      tabs.innerHTML = ''; body.innerHTML = '';
      tabNames.forEach((n, i) => { const b = h('button', 'tab' + (i === tab ? ' on' : ''), n); b.onclick = () => { tab = i; this._settingsTab = i; render(); }; tabs.appendChild(b); });
      const apply = () => g.applyGraphicsSettings();
      if (tab === 0) {
        const det = S.graphics.detectedQuality ? ` (detected: ${QUALITY_LABELS[S.graphics.detectedQuality]})` : '';
        // the detected graphics card, and what AUTO chose for it
        const Q = g.quality, gpuRow = h('div', 'row');
        gpuRow.appendChild(h('div', '', `<label>Graphics card</label><div class="desc"><b>${Q.gpu.name || 'Unknown'}</b> · ${g.rm.backend.toUpperCase()} · AUTO runs it at <b>${QUALITY_LABELS[S.graphics.detectedQuality || Q.guessLevel()]}</b></div>`));
        const redo = h('button', 'btn', 'DETECT AGAIN');
        redo.onclick = () => { S.graphics.quality = 'auto'; S.graphics.detectedQuality = null; S.graphics.detectedGpu = null; S.save(); location.reload(); };
        gpuRow.appendChild(redo);
        body.appendChild(gpuRow);
        const adv = Q.advice(g.rm.backend);
        const advRow = h('div', 'row gpu-advice ' + (adv ? adv.level : 'ok'));
        advRow.appendChild(h('div', '', adv
          ? `<label>${adv.title}</label><div class="desc">${adv.text}</div>`
          : `<label>Using your graphics card</label><div class="desc">The game renders on ${Q.gpu.name}${Q.gpu.tier >= 3 ? ' and never drops below ' + QUALITY_LABELS[QUALITY_LEVELS[Q.floorIndex]] + ' on its own' : ''}.</div>`));
        advRow.appendChild(h('div', 'desc gpu-raw', String(Q.gpu.renderer || '').replace(/[<>&]/g, '')));
        body.appendChild(advRow);
        // what the picture costs on this card: measured here, on demand (see Game.measureEffects)
        const costRow = h('div', 'row'), costTxt = h('div', '', '<label>What it costs on this card</label><div class="desc">Times a frame of the picture as it is set now, and how much of it the ambient occlusion, the car reflections, the grass and the clouds are.</div>');
        const measure = h('button', 'btn', 'MEASURE');
        measure.onclick = async () => {
          measure.disabled = true; measure.textContent = 'MEASURING...';
          try {
            const m = await g.measureEffects(), ms = (v) => `${v.toFixed(v < 10 ? 1 : 0)} ms`;
            const parts = [['ao', 'ambient occlusion'], ['reflections', 'car reflections'], ['grass', 'grass'], ['clouds', 'clouds']].filter(([k]) => m[k] != null).map(([k, n]) => `${n} ${ms(m[k])}`);
            costTxt.querySelector('.desc').innerHTML = `<b>${ms(m.frame)}</b> a frame of drawing (room for ${Math.round(1000 / Math.max(0.5, m.frame))} fps)${parts.length ? ' · of which ' + parts.join(', ') : ''}. 60 fps needs under 16 ms with the rest of the game in it.`;
          } catch (e) { costTxt.querySelector('.desc').textContent = 'Could not be measured here.'; }
          measure.disabled = false; measure.textContent = 'MEASURE';
        };
        costRow.appendChild(costTxt); costRow.appendChild(measure);
        body.appendChild(costRow);
        opt('Quality preset', 'Auto picks a level from a hardware benchmark' + det, 'graphics', 'quality', ['auto', ...QUALITY_LEVELS], ['AUTO', ...QUALITY_LEVELS.map((l) => QUALITY_LABELS[l])], apply);
        slider('Resolution scale', 'graphics', 'resolutionScale', 0.5, 1, 0.05, apply);
        opt('Textures', 'Texture resolution (applies after reload)', 'graphics', 'textures', ['auto', '256', '512', '1024', '2048'], ['AUTO', '256', '512', '1024', '2048']);
        opt('Shadows', '', 'graphics', 'shadows', ['auto', 'off', 'low', 'high'], null, apply);
        opt('Reflections', 'Wet-road and paint reflections', 'graphics', 'reflections', ['auto', 'off', 'on'], null, apply);
        opt('Post processing', 'Bloom, speed blur, vignette', 'graphics', 'postProcessing', ['auto', 'off', 'low', 'high'], null, apply);
        opt('Ambient occlusion', 'Soft contact shading where things meet', 'graphics', 'ambientOcclusion', ['auto', 'off', 'low', 'high', 'ultra'], null, apply);
        opt('Car reflections', 'The street round you, live, in the paint and glass of every car', 'graphics', 'carReflections', ['auto', 'off', 'low', 'high'], null, apply);
        opt('Anti aliasing', 'MSAA applies after reload', 'graphics', 'antialias', ['auto', 'off', 'fxaa', 'msaa'], null, apply);
        opt('View distance', '', 'graphics', 'viewDistance', ['auto', 'low', 'medium', 'high', 'ultra'], null, apply);
        opt('Traffic density', '', 'graphics', 'trafficDensity', ['auto', 'low', 'medium', 'high'], null, apply);
        opt('Particles', '', 'graphics', 'particles', ['auto', 'low', 'medium', 'high'], null, apply);
        opt('Weather', 'Auto = dynamic weather', 'graphics', 'weather', ['auto', 'clear', 'cloudy', 'rain'], null, () => g.applyWeather());
        opt('Time of day', 'Real time follows your local clock; game clock runs a 48-minute day', 'graphics', 'timeOfDay', ['real', 'cycle', 'morning', 'day', 'evening', 'night'], ['REAL TIME', 'GAME CLOCK', 'MORNING', 'DAY', 'EVENING', 'NIGHT'], () => g.applyTime());
        opt('Motion blur', '', 'graphics', 'motionBlur', [true, false], ['ON', 'OFF'], apply);
        opt('Renderer', `Current: ${g.rm.backend.toUpperCase()} (applies after reload)`, 'graphics', 'backend', ['auto', 'webgl2', 'webgpu'], ['AUTO', 'WEBGL2', 'WEBGPU']);
        opt('Working mirrors', 'Rear-view and door mirrors in the first-person car view (costs some frame rate)', 'graphics', 'mirrors', [true, false], ['ON', 'OFF']);
        opt('FPS counter', 'F3 shows full developer stats', 'graphics', 'showFps', [true, false], ['ON', 'OFF']);
      } else if (tab === 1) {
        if (hasUpdates()) { body.appendChild(updatesRow(() => g.save.save())); opt('Look for updates', 'When the game starts, if there is internet. Nothing about you is sent', 'gameplay', 'updates', [true, false], ['ON', 'OFF']); }
        slider('Camera sensitivity', 'gameplay', 'cameraSensitivity', 0.2, 2, 0.05);
        opt('Mouse look', 'Click the game to capture the mouse and look around freely (Esc frees it); off: hold the right button to look', 'gameplay', 'mouseCapture', [true, false], ['CAPTURE', 'RIGHT-DRAG']);
        slider('Steering sensitivity', 'gameplay', 'steeringSensitivity', 0.4, 1.8, 0.05);
        opt('Controller vibration', '', 'gameplay', 'vibration', [true, false], ['ON', 'OFF']);
        if (this.game.world?.kerala) {
          opt('Language', 'What people say, in the story and in the street', 'gameplay', 'language', ['ml+en', 'ml', 'en'], ['മലയാളം + ENGLISH', 'മലയാളം', 'ENGLISH']);
          opt('Voices', 'People speak aloud', 'gameplay', 'voices', [true, false], ['ON', 'OFF']);
          opt('Subtitles', 'The words being said, small, at the bottom of the screen', 'gameplay', 'subtitles', [true, false], ['ON', 'OFF']);
        }
        opt('Units', '', 'gameplay', 'units', ['kmh', 'mph'], ['KM/H', 'MPH']);
        opt('Default camera', '', 'gameplay', 'defaultCamera', [0, 1, 2, 3, 4, 5], ['CLOSE', 'CHASE', 'FAR', 'BUMPER', 'HOOD', 'COCKPIT']);
        opt('Full screen', window.vettaDesktop ? 'The whole screen, or a window (F11)' : 'Switch to full screen on the first click or key (F11 toggles)', 'gameplay', 'fullscreen', [true, false], ['ON', 'OFF'], (v) => { window.vettaDesktop?.fullScreen(v); if (!v && document.fullscreenElement) document.exitFullscreen?.(); });
      } else if (tab === 2) {
        for (const [k, l] of [['master', 'Master'], ['engine', 'Engine'], ['traffic', 'Traffic'], ['police', 'Police'], ['music', 'Music'], ['environment', 'Environment'], ['voice', 'People speaking']]) slider(l, 'audio', k, 0, 1, 0.01, () => g.audio?.applySettings(S.audio));
      } else if (tab === 3) {
        // multiplayer: everyone who opens this server's address shares the city
        const net = g.net;
        const row = h('div', 'row');
        row.appendChild(h('div', '', '<label>Player name</label><div class="desc">Shown above your car to other players</div>'));
        const inp = h('input'); inp.type = 'text'; inp.maxLength = 20; inp.placeholder = net?.name || 'Driver'; inp.value = S.gameplay.playerName || '';
        inp.style.cssText = 'background:#0d0f14;color:#fff;border:1px solid #2a3040;border-radius:6px;padding:.45rem .6rem;font:inherit;width:12rem';
        inp.onkeydown = inp.onkeyup = (e) => e.stopPropagation(); // typing must not drive the car
        inp.onchange = () => { S.set('gameplay', 'playerName', inp.value.replace(/[<>]/g, '').trim().slice(0, 20)); net?.rename(); };
        row.appendChild(inp);
        body.appendChild(row);
        // status and player list stay live while this tab is open
        const stEl = h('div'), plEl = h('div');
        const stRow = h('div', 'row'); stRow.append(h('label', '', 'Status'), stEl);
        const plRow = h('div', 'row'); plRow.append(h('label', '', 'Players'), plEl);
        body.append(stRow, plRow);
        const refresh = () => {
          const st = { connected: `<span style="color:var(--ok)">CONNECTED</span> as <b>${net.name}</b> · ${net.online} in the city`, connecting: 'CONNECTING...', off: window.vettaDesktop ? 'You are playing on your own: the installed game is offline' : 'OFF on this server (start it with --multiplayer or set multiplayer.enabled in config.json)', disconnected: 'DISCONNECTED · retrying', error: 'CANNOT CONNECT' }[net?.status] || 'OFF';
          stEl.innerHTML = st;
          plRow.style.display = net?.connected ? '' : 'none';
          if (net?.connected) plEl.textContent = [`${net.name} (you)`, ...[...net.remotes.values()].map((r) => r.name), ...[...net.names.entries()].filter(([id]) => id !== net.id && !net.remotes.has(id)).map(([, n]) => n)].filter((v, i, a) => a.indexOf(v) === i).join(' · ');
        };
        refresh();
        clearInterval(this._netTimer);
        this._netTimer = setInterval(() => { if (!stEl.isConnected) { clearInterval(this._netTimer); return; } refresh(); }, 500);
        body.appendChild(h('div', 'row', `<label>How to play together</label><div class="desc" style="max-width:26rem">Everyone opens the same server address (the host's LAN / Radmin / online URL). Other players show up with their name tag and on the map. Get out with F and take any car: traffic, stopped police cruisers, street rivals, or a car another player left parked. Traffic and police are your own.</div>`));
      } else {
        // a steering wheel: what the browser sees, kept up to date (a controller shows only once it is used, and on a
        // page that isn't secure none ever does), its wheel and pedals (learnt once: SET UP WHEEL), and its buttons. A
        // budget wheel may show up as any controller (D-Input) or as an Xbox pad (X-Input): any one can be set up
        opt('Controller', 'Auto knows most steering wheels by name (Logitech, Thrustmaster, Fanatec, Moza, Nitho...) or by not being a gamepad. Pick STEERING WHEEL if yours is taken for a gamepad', 'gameplay', 'controller', ['auto', 'wheel', 'gamepad'], ['AUTO', 'STEERING WHEEL', 'GAMEPAD']);
        const wr = h('div', 'row'), wd = h('div', '', '<label>Steering wheel</label><div class="desc"></div>'), desc = wd.querySelector('.desc');
        const su = h('button', 'btn', 'SET UP WHEEL');
        wr.append(wd, su);
        body.appendChild(wr);
        const esc = (t) => String(t).replace(/[<>&]/g, '');
        const TEST = '<a href="/controllers.html" target="_blank" style="color:var(--accent2)">controller test</a>';
        const TAIL = 'Turn its range to 900° or less in the wheel\'s own software (or its mode button); force feedback isn\'t available in the browser';
        let target = null, shown = '', seen = false;
        const refresh = () => {
          // (the row is built before the panel is on the page: stop only once it has been shown and then taken away)
          if (!wr.isConnected) { if (seen) clearInterval(this._wheelTimer); return; }
          seen = true;
          let html, label = 'SET UP WHEEL';
          if (controllersBlocked()) {
            target = 'https'; label = 'OPEN HTTPS';
            html = `<b style="color:var(--gold)">This page can't see a wheel or gamepad.</b> Browsers give controllers only to secure pages: open <b>${esc(secureUrl())}</b> (the same address with https; the first time, the browser warns about the certificate: Advanced &gt; Proceed), or http://localhost on the PC running the server. OPEN HTTPS takes your progress and settings along`;
          } else {
            const pads = gamepads().filter(Boolean), W = g.input.wheel, isW = (p) => !!W && p.index === W.index;
            const pad = pads.find(isW) || pads[0];
            target = pad?.id || null;
            html = pads.length
              ? pads.map((p) => `<b>${esc(p.id.replace(/\s*\(.*$/, '')) || 'Controller'}</b> · ${isW(p) ? 'used as a wheel' : 'used as a gamepad'} · ${profileFor(S, p) ? 'wheel and pedals set' : 'wheel and pedals not set up yet'}`).join('<br>')
                + `. Pedals not working? SET UP WHEEL, then turn the wheel and press each pedal when asked (the ${TEST} shows what each one moves). ${TAIL}`
              : `<b>None seen yet.</b> A browser shows a controller only once it is used: press a button or a pedal on the wheel with this window in front. Still nothing? Open the ${TEST}: it shows what the browser sees and what to check. ${TAIL}`;
          }
          if (html !== shown) { desc.innerHTML = html; shown = html; }
          su.textContent = label; su.disabled = !target;
        };
        su.onclick = () => {
          if (target === 'https') { openSecure(); return; }
          if (S.gameplay.controller === 'gamepad') S.set('gameplay', 'controller', 'auto');
          this.wheelSetup.start(target);
        };
        clearInterval(this._wheelTimer);
        this._wheelTimer = setInterval(refresh, 500);
        setTimeout(refresh, 0);
        body.insertAdjacentHTML('beforeend', `<div class="row"><label>On a steering wheel</label><div>Pedals · cross / A handbrake · triangle / Y get in / out · right paddle nitrous · left paddle horn · Options / Menu pause · Share / View map · R3 / RSB camera</div></div>`);
        body.insertAdjacentHTML('beforeend', `<div class="row"><label>Throttle / Brake-Reverse</label><div>W / S · RT / LT</div></div>
          <div class="row"><label>Steer</label><div>A / D · Left stick</div></div>
          <div class="row"><label>Handbrake (drift)</label><div>SPACE · A</div></div>
          <div class="row"><label>Nitrous</label><div>SHIFT · RB</div></div>
          <div class="row"><label>Camera</label><div>V · Y</div></div>
          <div class="row"><label>Look around / look back</label><div>Right mouse drag · C · Right stick / X</div></div>
          <div class="row"><label>Map</label><div>M · View</div></div>
          <div class="row"><label>Start event / enter garage</label><div>E · A (when stopped in a marker)</div></div>
          <div class="row"><label>Reset car</label><div>R · LB</div></div>
          <div class="row"><label>Horn</label><div>H · R3</div></div>
          <div class="row"><label>Pause</label><div>ESC · Start</div></div>
          <div class="row"><label>Developer stats</label><div>F3</div></div>
          <div class="row"><label>Fullscreen</label><div>F11</div></div>`);
      }
    };
    render();
    box.append(tabs, body);
    const foot = h('div', 'set-foot');
    const reset = h('button', 'btn', 'RESET DEFAULTS'); reset.onclick = () => { S.reset(); g.applyGraphicsSettings(); render(); };
    const back = h('button', 'btn primary', 'BACK'); back.onclick = () => onBack();
    foot.append(reset, back);
    box.appendChild(foot);
    s.appendChild(box);
    this.screens.appendChild(s);
    this.current = 'settings';
    this.focusList = []; this.onBack = onBack;
  }

  // ------------------------------------------------------------------ world map
  showMap(fromMenu) {
    this.clear();
    const g = this.game;
    const s = h('div', 'screen map-screen');
    const canvas = h('canvas'); canvas.id = 'worldmap';
    const KL0 = !!g.world.kerala;
    const legend = h('div', 'map-legend panel', KL0 ? `<h2>KERALA</h2><div style="color:var(--dim)">${g.world.districtAt(g.focusState.x, g.focusState.z).name}</div>` : '<h2>PORT HALVERN</h2>');
    legend.style.padding = '1.4rem';
    if (!KL0) legend.innerHTML += `<div><span class="dot" style="background:#fff"></span>You</div><div><span class="dot" style="background:#ffc53d"></span>Race events</div><div><span class="dot" style="background:#3d7bff"></span>Police escape</div><div><span class="dot" style="background:#3dff9a"></span>Safehouses</div><div><span class="dot" style="background:#ff9a3d"></span>Shops</div><div><span class="dot" style="background:#ff3040"></span>Police</div><div><span class="dot" style="background:#b98cff"></span>Story missions</div><div><span class="dot" style="background:#3dff9a"></span>Property for sale</div><div><span class="dot" style="background:#37e2ff"></span>Your property</div><div><span class="dot" style="background:#ffd23d"></span>Odd jobs</div>`;
    const list = h('div', 'map-events');
    if (KL0) s.appendChild(h('div', 'map-credit', 'Map data © OpenStreetMap contributors (ODbL) · heights: NASA SRTM'));
    // friends in the session: click to track them on the GPS (click again to stop)
    const net = g.net;
    if (net?.connected && net.remotes.size) {
      list.appendChild(h('div', '', `<b style="color:var(--text)">PLAYERS HERE (${net.remotes.size})</b>`));
      for (const r of net.remotes.values()) {
        const ps = g.focusState, col = friendColor(r.id), d = h('div', 'friend-row', `<b style="color:${col}">● ${r.name}</b> <span style="color:var(--dim)">${(Math.hypot(r.x - ps.x, r.z - ps.z) / 1000).toFixed(1)} km${r.foot ? ' · on foot' : ''}</span>`);
        const bt = h('button', 'friend-btn', g.gps?.friend === r.id ? 'STOP' : 'TRACK'), fd = h('button', 'friend-btn', 'FIND');
        bt.onclick = (e) => { e.stopPropagation(); g.trackFriend(r.id); bt.textContent = g.gps?.friend === r.id ? 'STOP' : 'TRACK'; };
        fd.onclick = (e) => { e.stopPropagation(); this._mapFocus?.(r.x, r.z); };   // (centre the map on them)
        d.onclick = () => this._mapFocus?.(r.x, r.z);
        const bb = h('span', 'friend-btns'); bb.append(bt, fd); d.append(bb);
        list.appendChild(d);
      }
    }
    // Kerala: what there is to do first (story, races within 40 km, businesses), then the cities and towns, nearest first;
    // click one for GPS
    if (KL0) {
      const ps = g.focusState, km = (x, z) => Math.hypot(x - ps.x, z - ps.z) / 1000, row = (html, x, z, name) => { const d = h('div', '', html); d.onclick = () => { g.setGPS(x, z); this.toast(`GPS set: ${name}`); }; list.appendChild(d); };
      legend.innerHTML += '<div class="map-key"><span class="dot" style="background:#ffc53d"></span>Races <span class="dot" style="background:#3dff9a"></span>For sale <span class="dot" style="background:#37e2ff"></span>Yours <span class="dot" style="background:#b98cff"></span>Story</div>';
      if (!g.story?.active) for (const [gid, m] of Object.entries(g.story?.available() || {})) { const gv = g.story._giver(gid), c = CAST[gid]; row(`<b style="color:${c.color}">STORY · ${m.title}</b> <span style="color:var(--dim)">${c.name} · ${km(gv.x, gv.z).toFixed(1)} km</span>`, gv.x, gv.z, c.name); }
      for (const ev of g.races.events.filter((e) => km(e.start.x, e.start.z) < 40).sort((a, b) => km(a.start.x, a.start.z) - km(b.start.x, b.start.z))) row(`<b style="color:#ffc53d">${g.save.data.racesCompleted[ev.def.id] != null ? '✓ ' : ''}${ev.def.name}</b> <span style="color:var(--dim)">${RACE_TYPE_NAMES[ev.def.type]} · ${km(ev.start.x, ev.start.z).toFixed(1)} km</span> <span style="color:var(--ok)">${formatMoney(ev.def.reward)}</span>`, ev.start.x, ev.start.z, ev.def.name);
      for (const b of g.biz?.list || []) { const own = g.biz.owns(b.id), sp = g.biz.spot(b); row(`<b style="color:${own ? '#37e2ff' : '#3dff9a'}">${b.name}</b> <span style="color:var(--dim)">${own ? 'yours' : 'for sale'} · ${km(sp.x, sp.z).toFixed(1)} km</span> <span style="color:var(--ok)">${own ? formatMoney(b.income) + ' / 5 min' : formatMoney(b.price)}</span>`, sp.x, sp.z, b.name); }
      list.appendChild(h('div', 'map-sep', 'TOWNS'));
      const places = g.keralaOverview.index.places.filter((p) => p[0] === 'city' || p[0] === 'town').map((p) => ({ kind: p[0], name: p[1], x: -p[3], z: p[4] }));
      places.sort((a, b) => Math.hypot(a.x - ps.x, a.z - ps.z) - Math.hypot(b.x - ps.x, b.z - ps.z));
      for (const p of places.slice(0, 40)) {
        const d = h('div', '', `<b style="color:${p.kind === 'city' ? '#ffcf4a' : '#d8e0d8'}">${p.name}</b> <span style="color:var(--dim)">${p.kind} · ${(Math.hypot(p.x - ps.x, p.z - ps.z) / 1000).toFixed(1)} km</span>`);
        d.onclick = () => { g.setGPS(p.x, p.z); this.toast(`GPS set: ${p.name}`); };
        list.appendChild(d);
      }
    }
    if (!KL0) for (const [gid, m] of Object.entries(g.story?.available() || {})) {
      const gv = g.story._giver(gid), c = CAST[gid];
      const d = h('div', '', `<b style="color:${c.color}">STORY · ${m.title}</b> <span style="color:var(--dim)">${c.name}</span>`);
      d.onclick = () => { g.setGPS(gv.x, gv.z); this.toast(`GPS set: ${c.name}`); };
      list.appendChild(d);
    }
    if (!KL0) for (const j of JOBS) {
      const d = h('div', '', `<b style="color:${j.color}">JOB · ${j.label}</b> <span style="color:var(--dim)">${j.name}</span>`);
      d.onclick = () => { g.setGPS(j.x, j.z); this.toast(`GPS set: ${j.name}`); };
      list.appendChild(d);
    }
    if (!KL0) for (const p of PROPERTIES) {
      const own = g.empire.owns(p.id);
      const d = h('div', '', `<b style="color:${own ? '#37e2ff' : '#3dff9a'}">${own ? 'OWNED' : 'FOR SALE'} · ${p.name}</b> <span style="color:var(--dim)">${p.kind === 'safehouse' ? 'safehouse' : `+${formatMoney(p.income)}/${INCOME_PERIOD / 60} min`}</span>${own ? '' : ` <span style="color:var(--ok)">${formatMoney(p.price)}</span>`}`);
      d.onclick = () => { g.setGPS(p.x, p.z); this.toast(`GPS set: ${p.name}`); };
      list.appendChild(d);
    }
    if (!KL0) for (const ev of g.races.events) {
      const d = h('div', '', `<b>${ev.def.name}</b> <span style="color:var(--dim)">${RACE_TYPE_NAMES[ev.def.type]}</span> <span style="color:var(--ok)">${formatMoney(ev.def.reward)}</span>`);
      d.onclick = () => { g.setGPS(ev.start.x, ev.start.z); this.toast(`GPS set: ${ev.def.name}`); };
      list.appendChild(d);
    }
    // (Kerala's businesses are listed above, with the story and the races)
    for (const b of []) {
      const own = g.biz.owns(b.id), sp = g.biz.spot(b);
      const d = h('div', '', `<b style="color:${own ? '#37e2ff' : '#3dff9a'}">${b.name}</b> <span style="color:var(--dim)">${own ? 'YOURS' : 'FOR SALE'}</span> <span style="color:var(--ok)">${own ? formatMoney(b.income) + ' / 5 min' : formatMoney(b.price)}</span>`);
      d.onclick = () => { g.setGPS(sp.x, sp.z); this.toast(`GPS set: ${b.name}`); };
      list.appendChild(d);
    }
    legend.appendChild(list);
    legend.appendChild(h('div', 'hint', document.documentElement.classList.contains('touch') ? 'Pinch to zoom · drag to move · tap the map or a place to set GPS' : 'Scroll to zoom · drag to move · click the map or a place to set GPS · M / ESC to close'));
    s.append(canvas, legend);
    this.screens.appendChild(s);
    this.current = 'map';
    // view: zoom about the cursor (wheel), pan by dragging; Kerala opens zoomed in on you
    const V = { z: 1, x: 0, y: 0, init: false };
    const KLv = !!g.world.kerala, MAXZ = KLv ? 60 : 6;
    const clampView = () => {
      V.z = Math.max(1, Math.min(MAXZ, V.z));
      const w = canvas.width, hh = canvas.height, S = Math.max(w, hh) * V.z;
      V.x = Math.min(w * 0.5, Math.max(w * 0.5 - S, V.x)); V.y = Math.min(hh * 0.5, Math.max(hh * 0.5 - S, V.y));
    };
    this._mapFocus = (x, z) => {
      const KL = !!g.world.kerala, M = KL ? g.keralaOverview : g.mapRenderer, k = Math.max(canvas.width, canvas.height) / M.size;
      V.z = Math.max(V.z, KL ? 45 : 4); V.x = canvas.width / 2 - M.px(x) * k * V.z; V.y = canvas.height / 2 - M.pz(z) * k * V.z; clampView();
    };
    const zoomAt = (sx, sy, f) => { const z0 = V.z; V.z = Math.max(1, Math.min(MAXZ, V.z * f)); V.x = sx - (sx - V.x) * V.z / z0; V.y = sy - (sy - V.y) * V.z / z0; clampView(); };
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = VP.appRect(canvas), dpr = canvas.width / r.width;
      const [cx, cy] = VP.toApp(e.clientX, e.clientY); zoomAt((cx - r.left) * dpr, (cy - r.top) * dpr, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    let drag = null;
    canvas.addEventListener('mousedown', (e) => { const [x, y] = VP.toApp(e.clientX, e.clientY); drag = { x, y, vx: V.x, vy: V.y, moved: 0 }; });
    addEventListener('mousemove', (e) => {
      if (!drag || drag.touch || this.current !== 'map') return;
      const r = VP.appRect(canvas), dpr = canvas.width / r.width, [ex, ey] = VP.toApp(e.clientX, e.clientY);
      drag.moved = Math.max(drag.moved, Math.hypot(ex - drag.x, ey - drag.y));
      V.x = drag.vx + (ex - drag.x) * dpr; V.y = drag.vy + (ey - drag.y) * dpr; clampView();
    });
    addEventListener('mouseup', () => { setTimeout(() => { drag = null; }, 0); });
    // touch: one finger moves the map, two pinch to zoom (a tap still sets the GPS, as a click does)
    let pinch = null;
    const tpos = (t) => { const r = VP.appRect(canvas), dpr = canvas.width / r.width, [x, y] = VP.toApp(t.clientX, t.clientY); return [(x - r.left) * dpr, (y - r.top) * dpr]; };
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length >= 2) { const a = tpos(e.touches[0]), b = tpos(e.touches[1]); pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; drag = null; }
      else { const [x, y] = VP.toApp(e.touches[0].clientX, e.touches[0].clientY); drag = { x, y, vx: V.x, vy: V.y, moved: 0, touch: true }; }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (pinch && e.touches.length >= 2) {
        const a = tpos(e.touches[0]), b = tpos(e.touches[1]), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / (pinch.d || d)); pinch.d = d;
      } else if (drag) {
        const r = VP.appRect(canvas), dpr = canvas.width / r.width, [tx, ty] = VP.toApp(e.touches[0].clientX, e.touches[0].clientY);
        drag.moved = Math.max(drag.moved, Math.hypot(tx - drag.x, ty - drag.y));
        V.x = drag.vx + (tx - drag.x) * dpr; V.y = drag.vy + (ty - drag.y) * dpr; clampView();
      }
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) pinch = null;
      if (!e.touches.length && drag?.touch) {
        // a tap (no drag): the same as a click on the map
        if (drag.moved < 8) { const t = e.changedTouches[0]; canvas.dispatchEvent(new MouseEvent('click', { clientX: t.clientX, clientY: t.clientY, bubbles: true })); }
        setTimeout(() => { drag = null; }, 0);
      }
    });
    const draw = () => {
      if (this.current !== 'map') return;
      const r = VP.appRect(canvas);
      const dpr = Math.min(2, devicePixelRatio);
      if (canvas.width !== Math.round(r.width * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
      const c = canvas.getContext('2d');
      const KL = !!g.world.kerala, M = KL ? g.keralaOverview : g.mapRenderer;
      const k = Math.max(canvas.width, canvas.height) / M.size; // one scale both ways (the map is square)
      if (!V.init) {
        V.init = true;
        V.x = (canvas.width - M.size * k) / 2; V.y = (canvas.height - M.size * k) / 2;
        if (KL) { const f = g.focusState; V.z = 14; V.x = canvas.width / 2 - M.px(f.x) * k * V.z; V.y = canvas.height / 2 - M.pz(f.z) * k * V.z; clampView(); }
      }
      c.fillStyle = '#0b1a26'; c.fillRect(0, 0, canvas.width, canvas.height);
      const P = (x, z) => [M.px(x) * k * V.z + V.x, M.pz(z) * k * V.z + V.y];
      if (KL && M.drawView) {
        // Kerala: drawn from the map data at this zoom (an image of the whole state blurred when zoomed in)
        const W0 = M.wx((0 - V.x) / (k * V.z)), W1 = M.wx((canvas.width - V.x) / (k * V.z)), Z0 = M.wz((0 - V.y) / (k * V.z)), Z1 = M.wz((canvas.height - V.y) / (k * V.z));
        M.drawView(c, P, M.s * k * V.z, [Math.min(W0, W1), Math.min(Z0, Z1), Math.max(W0, W1), Math.max(Z0, Z1)], dpr);
      } else {
        c.imageSmoothingEnabled = true;
        c.drawImage(M.canvas, V.x, V.y, M.size * k * V.z, M.size * k * V.z);
      }
      // zoomed in on Kerala: the detailed streets round you (the minimap's 5 km window) over the overview
      if (KL && g.mapRenderer?.canvas && M.s * k * V.z > 0.03) {
        const L = g.mapRenderer, f = L.size * (M.s / MAP_SCALE) * k * V.z;
        const [ox, oy] = P(L.cx + (L.size / 2) / MAP_SCALE, L.cz + (L.size / 2) / MAP_SCALE);
        c.globalAlpha = Math.min(1, (M.s * k * V.z - 0.03) / 0.03);
        c.drawImage(L.canvas, ox, oy, f, f);
        c.globalAlpha = 1;
      }
      // (the names put down after all the dots, each where it doesn't cover another: a town's races, garages and jobs
      // all named at once were a pile of letters over Kannur. The more important first; one with no room is left
      // unnamed - zoomed in, they come apart)
      const labels = [];
      const dot = (x, z, r, col, label, pri = 0) => {
        const [a, b] = P(x, z); c.fillStyle = col; c.beginPath(); c.arc(a, b, r * dpr, 0, 7); c.fill();
        if (label) labels.push({ a, b, r: r * dpr, label, pri });
      };
      const putLabels = () => {
        c.font = `${11 * dpr}px Segoe UI, Arial`; c.fillStyle = 'rgba(255,255,255,0.85)';
        const taken = KL && M.labelBoxes ? [...M.labelBoxes] : [], H = 13 * dpr, hit = (q) => taken.some((t) => q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1]);
        for (const L of labels.sort((p, q) => q.pri - p.pri)) {
          const w = c.measureText(L.label).width;
          for (const side of [1, -1]) {
            const x0 = side > 0 ? L.a + 8 * dpr : L.a - 8 * dpr - w, box = [x0 - 2 * dpr, L.b - H / 2 - 2 * dpr, x0 + w + 2 * dpr, L.b + H / 2 + 2 * dpr];
            if (hit(box)) continue;
            taken.push(box); c.fillText(L.label, x0, L.b + 4 * dpr); break;
          }
        }
      };
      if (g.gps?.route) { c.strokeStyle = 'rgba(55,226,255,0.9)'; c.lineWidth = 3 * dpr; c.beginPath(); g.gps.route.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.stroke(); }
      for (const ev of g.races.events) dot(ev.start.x, ev.start.z, 6, ev.def.type === 'escape' ? '#3d7bff' : '#ffc53d', ev.def.name);
      for (const sh of KL ? g.safehouses || [] : SAFEHOUSES) dot(sh.x, sh.z, 6, '#3dff9a', sh.name, 1);
      if (!KL) for (const sh of SHOPS) dot(sh.x, sh.z, 5, '#ff9a3d', sh.name, 1);
      for (const u of g.police.units) dot(u.vehicle.state.x, u.vehicle.state.z, 4, '#ff3040');
      if (!g.story?.active) for (const [gid, m] of Object.entries(g.story?.available() || {})) { const gv = g.story._giver(gid); dot(gv.x, gv.z, 8, CAST[gid].color, `${CAST[gid].name}: ${m.title}`, 3); }
      for (const b of g.empire?.blips() || []) dot(b.x, b.z, 5, b.color, b.label, 2);
      for (const b of g.biz?.list || []) { const sp = g.biz.spot(b); dot(sp.x, sp.z, 5, g.biz.owns(b.id) ? '#37e2ff' : '#3dff9a', b.name, 1); }
      for (const b of g.story?.active ? g.story.blips() : []) dot(b.x, b.z, 6, b.color);
      putLabels();
      // friends: a big marker in their colour pointing where they head, their name and distance on a tag; the one
      // you are tracking ringed and pulsing
      for (const fr of g.net?.remotes?.values() || []) {
        const [a, b] = P(fr.x, fr.z), [a2, b2] = P(fr.x + Math.sin(fr.yaw ?? 0) * 50, fr.z + Math.cos(fr.yaw ?? 0) * 50);
        const col = friendColor(fr.id), tracked = g.gps?.friend === fr.id, R = (tracked ? 11 : 9) * dpr, ang = Math.atan2(b2 - b, a2 - a);
        if (tracked) { const pr = R * (1.6 + 0.5 * Math.sin(performance.now() / 180)); c.strokeStyle = col; c.lineWidth = 3 * dpr; c.beginPath(); c.arc(a, b, pr, 0, 7); c.stroke(); }
        c.save(); c.translate(a, b); c.rotate(ang + Math.PI / 2); c.shadowColor = col; c.shadowBlur = 12 * dpr;
        c.fillStyle = col; c.strokeStyle = '#0a0e12'; c.lineWidth = 2.5 * dpr;
        c.beginPath(); c.moveTo(0, -R * 1.5); c.lineTo(R, R * 0.8); c.lineTo(0, R * 0.35); c.lineTo(-R, R * 0.8); c.closePath(); c.fill(); c.stroke(); c.restore();
        const fs = g.focusState, d = Math.hypot(fr.x - fs.x, fr.z - fs.z), t = `${fr.name}  ${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}${fr.foot ? ' · on foot' : ''}`;
        c.font = `700 ${13 * dpr}px Segoe UI, Arial`; const tw = c.measureText(t).width;
        c.fillStyle = 'rgba(10,14,18,0.85)'; c.fillRect(a + R * 1.4, b - 11 * dpr, tw + 12 * dpr, 22 * dpr);
        c.fillStyle = col; c.fillRect(a + R * 1.4, b - 11 * dpr, 3 * dpr, 22 * dpr); c.fillText(t, a + R * 1.4 + 8 * dpr, b + 4.5 * dpr);
      }
      const ps = g.focusState;
      const [px, pz] = P(ps.x, ps.z);
      c.save(); c.translate(px, pz); c.rotate(-ps.yaw); c.fillStyle = '#fff'; c.strokeStyle = '#0a0e12'; c.lineWidth = 2.5 * dpr; c.shadowColor = 'rgba(55,226,255,0.9)'; c.shadowBlur = 10 * dpr;
      c.beginPath(); c.moveTo(0, -14 * dpr); c.lineTo(10 * dpr, 11 * dpr); c.lineTo(0, 6 * dpr); c.lineTo(-10 * dpr, 11 * dpr); c.closePath(); c.stroke(); c.fill(); c.restore();
      // district labels
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.font = `600 ${13 * dpr}px Segoe UI, Arial`; c.textAlign = 'center';
      if (!KL) for (const [n, x, z] of [['DOWNTOWN', 0, 0], ['MARKET DISTRICT', -560, -320], ['IRONWORKS', 820, 400], ['DOCKSIDE', 820, -560], ['ELM HEIGHTS', -800, 700], ['RIVERSIDE', 560, 820], ['RING HIGHWAY', 0, 1250], ['HALVERN RANGE', 1100, 2500], ['OBSERVATORY', 1545, 3020], ['HALVERN COAST', 0, -2050], ['HARVEST VALLEY', -2350, 150], ['WIND FARM', -2100, 1330], ['PORT HALVERN SIGN', -150, 2230]]) { const [a, b] = P(x, z); c.fillText(n, a, b); }
      c.textAlign = 'start';
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    canvas.addEventListener('click', (e) => {
      if (drag && drag.moved > 5) return; // that was a drag, not a click
      const r = VP.appRect(canvas);
      const M = g.world.kerala ? g.keralaOverview : g.mapRenderer;
      const [cx, cy] = VP.toApp(e.clientX, e.clientY), dpr = canvas.width / r.width, sx = (cx - r.left) * dpr, sy = (cy - r.top) * dpr;
      const kk = Math.max(canvas.width, canvas.height) / M.size, mx = (sx - V.x) / V.z / kk, mz = (sy - V.y) / V.z / kk;
      const x = M.wx(mx), z = M.wz(mz);
      g.setGPS(x, z);
    });
    this.focusList = [];
    this.onBack = () => (fromMenu ? this.showMainMenu() : g.closeMap());
  }

  // ------------------------------------------------------------------ event briefing / results
  showBriefing(ev) {
    this.clear();
    const g = this.game;
    const d = ev.def;
    const s = h('div', 'screen center dim-bg');
    const best = g.save.data.racesCompleted[d.id];
    const box = h('div', 'panel brief', `<div class="type">${RACE_TYPE_NAMES[d.type]}</div><h1>${d.name}</h1><p>${d.desc}</p>
      <div>${d.opponents ? `Opponents: ${d.opponents}<br>` : ''}${d.laps ? `Laps: ${d.laps}<br>` : ''}${d.timeLimit ? `Time limit: ${d.timeLimit}s<br>` : ''}${d.target ? `Target: ${d.type === 'speedrun' ? d.target + ' km/h total' : d.target + ' s'}<br>` : ''}Reward: <span class="reward">${formatMoney(d.reward)}</span> · REP +${d.rep}${best ? `<br>Best: ${formatTime(best)}` : ''}</div>`);
    const row = h('div', 'row2');
    const go = h('button', 'btn primary', 'START EVENT'); go.onclick = () => g.startEvent(ev);
    const back = h('button', 'btn', 'CANCEL'); back.onclick = () => g.resume();
    row.append(go, back);
    box.appendChild(row);
    s.appendChild(box);
    this.screens.appendChild(s);
    this.current = 'brief';
    this._menuNav([go, back], () => g.resume());
  }

  showResults(r) {
    this.clear();
    const g = this.game;
    const s = h('div', 'screen center');
    const title = r.failed ? 'FAILED' : r.win ? (r.def.type === 'sprint' || r.def.type === 'circuit' ? '1ST PLACE' : 'COMPLETE') : r.position ? `${r.position}${['', 'ST', 'ND', 'RD'][r.position] || 'TH'} PLACE` : 'FINISHED';
    const box = h('div', 'panel brief', `<div class="type">${r.typeName}</div><h1>${title}</h1><p>${r.def.name}<br>${r.detail || ''}</p>
      <div>Time: ${formatTime(r.time)}<br>Cash: <span class="reward">+${formatMoney(r.reward)}</span>${g.progress && g.progress.rewardMult > 1.001 && r.reward ? ` <small style="color:var(--dim)">(level bonus x${g.progress.rewardMult.toFixed(2)})</small>` : ''}<br>XP: <span class="reward">+${(r.xp || 0).toLocaleString()}</span>${r.levelUp ? ` · <b style="color:var(--accent2)">LEVEL ${r.levelUp}!</b>` : ''}</div>`);
    if (g.progress) { const L = g.progress.info; box.appendChild(h('div', '', `<div class="xpline big"><i style="width:${L.need ? Math.round(L.into / L.need * 100) : 100}%"></i></div><small style="color:var(--dim);letter-spacing:.15em">LEVEL ${L.level} · ${L.need ? `${(L.need - L.into).toLocaleString()} XP TO NEXT` : 'MAX'}</small>`)); }
    const ok = h('button', 'btn primary', 'CONTINUE'); ok.onclick = () => g.resume();
    const row = h('div', 'row2'); row.appendChild(ok); box.appendChild(row);
    s.appendChild(box);
    this.screens.appendChild(s);
    this.current = 'results';
    this._menuNav([ok], () => g.resume());
  }

  // ------------------------------------------------------------------ dev overlay
  updateDev(stats, show) {
    this.dev.classList.toggle('hidden', !show);
    if (!show) return;
    this.dev.textContent = stats;
  }
}
