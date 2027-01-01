// UIManager: main menu, pause, settings, world map, event briefing, results, toasts and the
// F3 developer overlay. Keyboard, mouse and gamepad navigation for every menu.
import { h, sheet, card, bar, sentence } from './Frame.js';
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
    const e = h('div', 'toast ' + type, String(text).replace(/(\d) %/g, '$1\u00a0%')); e._text = text;
    this.toasts.appendChild(e);
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 450); }, time * 1000);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  clear() { this.screens.innerHTML = ''; this.current = null; this.focusList = []; this.tabs = null; }
  /** Is there a game going on behind the menu? (else it's the title) */
  get inGame() { const m = this.game.state.mode; return m === 'paused' || m === 'map' || m === 'drive' || m === 'results' || m === 'brief'; }
  // (a page of the menus opened from the map, or the map from a page: the game is paused either way)
  _paused() { if (this.game.state.mode === 'map') this.game.state.mode = 'paused'; }

  _menuNav(items, onBack) {
    this.focusList = items; this.focusIdx = 0; this.onBack = onBack; this.focusCols = 1;
    items.forEach((b, i) => {
      b.addEventListener('mouseenter', () => { this.focusIdx = i; this._focus(); this.game.audio?.playEvent('uiHover'); });
      b.addEventListener('click', () => this.game.audio?.playEvent('uiClick'));
    });
    this._focus();
  }
  _focus() { this.focusList.forEach((b, i) => { b.classList.toggle('sel', i === this.focusIdx); if (i === this.focusIdx && this.focusIdx) b.scrollIntoView?.({ block: 'nearest' }); }); }

  // called each frame with the input manager while a menu is open
  navigate(input) {
    if (this.tabs && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { const d = input.consume('tabNext') ? 1 : input.consume('tabPrev') ? -1 : 0; if (d) { this.game.audio?.playEvent('uiClick'); this.tabs.go(d); return; } }
    if (!this.focusList.length) { if (input.consume('back') && this.onBack) this.onBack(); return; }
    // (in a grid, up and down by a row, left and right by one)
    const C = this.focusCols || 1, N = this.focusList.length, go = (d) => { this.focusIdx = Math.abs(d) === 1 ? (this.focusIdx + N + d) % N : this.focusIdx + d >= 0 && this.focusIdx + d < N ? this.focusIdx + d : this.focusIdx; this._focus(); this.game.audio?.playEvent('uiHover'); }; if (C > 1) { for (const [k, d] of [['up', -C], ['down', C], ['leftNav', -1], ['rightNav', 1]]) if (input.consume(k)) go(d); }
    if (input.consume('up')) { this.focusIdx = (this.focusIdx + this.focusList.length - 1) % this.focusList.length; this._focus(); this.game.audio?.playEvent('uiHover'); }
    if (input.consume('down')) { this.focusIdx = (this.focusIdx + 1) % this.focusList.length; this._focus(); this.game.audio?.playEvent('uiHover'); }
    if (input.consume('confirm')) this.focusList[this.focusIdx]?.click();
    if (input.consume('back') && this.onBack) { this.game.audio?.playEvent('uiBack'); this.onBack(); }
  }

  // ------------------------------------------------------------------ main menu
  showMainMenu() {
    this.clear();
    const g = this.game, d = g.save.data, KL = !!g.world?.kerala, L = g.progress?.info || { level: 1, into: 0, need: 1 }, f = g.focusState, begun = d.story?.prologueOffered || d.cash !== undefined && Object.keys(d.story?.done || {}).length > 0;
    const at = KL && f ? g.world.districtAt?.(f.x, f.z)?.name : null, s = h('div', 'screen title-screen'), left = h('div', 'title-left'), list = h('div', 'menu-list');
    left.append(h('div', '', `<img class="logo" src="/icons/logo.svg" alt="VETTA: Kannur Nights">`), list);
    const items = [
      [begun ? 'Continue' : 'Play', begun ? `${at || (KL ? 'Kannur' : 'Port Halvern')}, ${formatMoney(d.cash)}` : KL ? 'Peravoor, Kannur' : 'Port Halvern, after dark', () => g.play()],
      ...(begun && KL ? [['New story', 'From the beginning, in Peravoor', () => this.showNewStory(() => this.showMainMenu())]] : []),
      ['Load game', 'Another saved game, or a file', () => this.showSlots('load', () => this.showMainMenu())],
      ['Garage', 'Cars and bikes, paint, parts', () => g.openGarage()],
      ['Map', '', () => this.showMap(true)],
      ['Progress', '', () => this.showCareer(() => this.showMainMenu())],
      ['Settings', '', () => this.showSettings(() => this.showMainMenu())],
      ...(window.nightshiftInstall ? [['Install', 'As an app of its own', async () => { const p = window.nightshiftInstall; window.nightshiftInstall = null; await p.prompt(); this.showMainMenu(); }]] : []),
      ...(['found', 'ready'].includes(updateState().at) ? [['Update', `Version ${updateState().version} is out`, () => this.showSettings(() => this.showMainMenu(), 1)]] : []),
      ['Exit', '', () => this.showExit()],
    ];
    const btns = items.map(([t, sub, fn], i) => { const b = h('button', `menu-item${i ? '' : ' first'}`, `<span>${t}</span>${sub ? `<small>${sub}</small>` : ''}`); b.type = 'button'; b.onclick = fn; list.append(b); return b; });
    s.append(left);
    // what's next, and how far you are
    const right = h('div', 'title-right'), next = Object.entries(g.story?.available?.() || {})[0], C = KL ? this.completion() : null;
    // (somebody new: what Play begins with, as Game has it)
    const SD = d.story || {}, bank = KL && g.story?.prologue && !SD.prologueOffered && !Object.keys(SD.done || {}).length ? g.story.prologue : null;
    if (bank) right.append(h('div', 'title-card', `<div class="eyebrow">The story begins</div><h2>${bank.title}</h2><p>A bank in Peravoor. Leena has the plan, you drive.</p>`));
    else if (next) { const [gid, m] = next, c = CAST[gid]; right.append(h('div', 'title-card', `<div class="eyebrow">Next in the story</div><h2>${m.title}</h2><p>${c ? `${c.name} is waiting for you.` : ''}</p>`)); }
    right.append(h('div', 'title-me', `<div><b>${formatMoney(d.cash)}</b><span>Cash</span></div><div><b>${L.level}</b><span>Level</span>${bar(L.need ? L.into / L.need : 1)}</div>${C ? `<div><b>${C.pct}%</b><span>Done</span>${bar(C.pct / 100)}</div>` : ''}`));
    const adv = g.quality.advice(g.rm.backend); if (adv && adv.level !== 'info') right.append(h('div', 'gpu-notice ' + adv.level, `<b>${adv.title}</b><span>${adv.text}</span>`));
    s.append(right);
    const touch = document.documentElement.classList.contains('touch'), V = window.vettaDesktop?.version;
    s.append(h('div', 'title-foot', `${touch ? '<span>Left thumb steers or walks, the pedals are on the right, drag to look</span>' : [['W A S D', 'drive, walk'], ['F', 'get in, get out'], ['E', 'talk, take a job'], ['M', 'map'], ['T', 'phone'], ['Esc', 'pause']].map(([k, w]) => `<span><kbd>${k}</kbd>${w}</span>`).join('')}<span class="ver">${V ? `Version ${V}` : ''}</span>`));
    this.screens.append(s); this.current = 'menu'; this._menuNav(btns, null);
    // (the installed game: is there a newer one? The menu says so as soon as it's known)
    if (hasUpdates()) { this._offUpd?.(); this._offUpd = onUpdate((u) => { if (u.at === 'found' && this.current === 'menu') this.showMainMenu(); }); setTimeout(() => lookForUpdate(g.settings.gameplay.updates !== false), 4000); }
  }

  showExit() {
    this.clear(); const D = window.vettaDesktop, g = this.game, { box } = sheet(this, 'exit', { title: D ? 'Leave VETTA?' : 'That is all for now', sub: `Your progress and settings are saved.${D ? '' : ' You can close this browser tab.'}`, cls: 'ask', bare: true });
    const back = h('button', 'menu-item', '<span>Stay</span>'), full = h('button', 'menu-item', `<span>${D ? 'Quit to Windows' : 'Leave full screen'}</span>`); back.onclick = () => this.showMainMenu();
    // (the installed game closes itself; a browser's tab is the player's to close)
    full.onclick = () => { if (D) { g.save.save(); D.quit(); return; } document.exitFullscreen?.().catch(() => {}); this.showMainMenu(); };
    box.append(back, full); g.save.save(); this._menuNav([back, full], () => this.showMainMenu());
  }

  // ------------------------------------------------------------------ save / load
  showSlots(kind, onBack) {
    this.clear(); this._paused();
    const g = this.game, slots = g.saveSlots(), inGame = this.inGame, { box } = sheet(this, 'slots', { title: kind === 'save' ? 'Save' : 'Load', sub: kind === 'save' ? 'Your progress, car, place, time and weather. The game also saves by itself.' : 'You carry on where that game was saved.', cls: 'slots', back: onBack });
    const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), all = [];
    if (inGame) { const sw = h('div', 'opt two'); for (const [k, t] of [['save', 'Save'], ['load', 'Load']]) { const b = h('button', k === kind ? 'on' : '', t); b.type = 'button'; b.onclick = () => this.showSlots(k, onBack); sw.append(b); } box.append(sw); }
    const grid = h('div', 'slot-grid'); box.append(grid);
    slots.forEach((sl, i) => {
      const b = h('button', `slot menu-item${sl ? '' : ' empty'}`, sl ? `<em>${i + 1}</em><span>${sl.place || 'Kerala'}</span><small>${formatMoney(sl.cash || 0)}, level ${sl.level || 1}<br>${when(sl.t)}</small>` : `<em>${i + 1}</em><span>Empty</span><small>${kind === 'save' ? 'Save here' : 'Nothing saved here'}</small>`); b.type = 'button';
      if (kind === 'load' && !sl) b.disabled = true;
      b.onclick = () => { if (kind === 'save') { const ok = g.saveSlot(i); this.toast(ok ? `Saved in place ${i + 1}` : 'Could not save: this browser\'s storage is full or blocked', ok ? '' : 'err', 2.5); this.showSlots('save', onBack); } else g.loadSlot(i); };
      grid.append(b); all.push(b);
    });
    // (to another computer, or from the browser into the installed game)
    const line = (t, sub, fn) => { const b = h('button', 'menu-item line', `<span>${t}</span><small>${sub}</small>`); b.type = 'button'; b.onclick = fn; box.append(b); all.push(b); };
    if (kind === 'save') line('Save to a file', 'To take it to another computer, or into the Windows app', () => this.saveFile()); else line('Open a file', 'Progress saved on another computer, or in the browser', () => this.openFile(onBack));
    const kept = kind === 'load' && before(); if (kept) line('Go back', `To what was here before the file you opened: ${this._sum(kept)}`, () => this.askFile(kept, onBack));
    this._menuNav(all.filter((b) => !b.disabled), onBack);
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
    this.clear(); this.game.save.save(); const no0 = () => this.showSlots('load', onBack), { box } = sheet(this, 'slots', { title: 'Use this progress?', cls: 'ask', bare: true }); box.append(h('p', '', `In the file: <b>${this._sum(d)}</b><br>Here now: <b>${this._sum(JSON.parse(pack()))}</b><br>What's here now is kept: Load game, Go back.`));
    const yes = h('button', 'menu-item', '<span>Use it</span>'), no = h('button', 'menu-item', '<span>Leave it as it is</span>'); no.onclick = no0;
    yes.onclick = () => { if (!put(d)) { this.toast('There is no room for it in this browser\'s storage. Nothing was changed.', 'err', 5); return; } this.game.save.save = () => {}; this.game.saveSlot = () => false; location.reload(); };
    box.append(no, yes); this._menuNav([no, yes], no0);
  }

  // ------------------------------------------------------------------ pause
  showPause() {
    this.clear(); this._paused();
    const g = this.game, d = g.save.data, KL = !!g.world.kerala, f = g.focusState, { box } = sheet(this, 'pause', { cls: 'pause-box', back: () => g.resume(), keys: [['F2', 'photo'], ['M', 'map']] }), list = h('div', 'menu-list'), side = h('div', 'pause-side');
    box.append(list, side);
    const items = [['Resume', () => g.resume()], ...(g.phone?.available ? [['Phone', () => { g.resume(); g.phone.open(); }]] : [])];
    // the garage from here too, when G would open it (the only way in on a touch screen or a pad, short of driving to one)
    { const s0 = g.player?.state; if (s0 && !g.onFoot?.active && !g.police.inPursuit && !g.races.active && !g.story?.active && Math.hypot(s0.vx || 0, s0.vz || 0) < 3) items.push(['Garage', () => { g.resume(); g.openGarage(); }]); }
    items.push(['Photo mode', () => g.photo.enter()], ['Instant replay', () => { if (!g.replay.enter()) this.showPause(); }], ['Put the car back on the road', () => { g.resetPlayer(true); g.resume(); }]);
    if (g.races.active) items.push(['Quit the race', () => { g.races.abort(); g.resume(); }]);
    // the story's prologue: skip it while it plays, or play it (again) from here
    if (g.story?.active?.m?.prologue) items.push(['Skip the prologue', () => { g.resume(); g.story.skipPrologue(); }]);
    else if (KL && g.story?.prologue && !g.story.active && !g.races.active && !g.police.inPursuit) items.push([g.story.done[g.story.prologue.id] ? 'Play the prologue again' : 'Play the prologue', () => { g.resume(); g.story.startPrologue(); }]);
    items.push(['Full screen on or off', () => g.toggleFullscreen()], ['Main menu', () => g.toMainMenu()]);
    const btns = items.map(([t, fn], i) => { const b = h('button', `menu-item${i ? '' : ' first'}`, `<span>${t}</span>`); b.type = 'button'; b.onclick = fn; list.append(b); return b; });
    // what's going on: the job in hand or the next one, and how you stand
    const A = g.story?.active, next = !A && Object.entries(g.story?.available?.() || {})[0], obj = document.querySelector('.story-obj')?.textContent?.trim();
    if (A) side.append(h('div', 'title-card', `<div class="eyebrow">What you're doing</div><h2>${A.m.title}</h2>${obj ? `<p>${obj}</p>` : ''}`));
    else if (g.races.active) side.append(h('div', 'title-card', `<div class="eyebrow">In a race</div><h2>${g.races.active.def?.name || ''}</h2>`));
    else if (next) { const [gid, m] = next, c = CAST[gid]; side.append(h('div', 'title-card', `<div class="eyebrow">Next in the story</div><h2>${m.title}</h2><p>${c ? `Look for ${c.name}: the mark on the map.` : ''}</p>`)); }
    const L = g.progress?.info || { level: 1, into: 0, need: 1 }, C = KL ? this.completion() : null, at = f && g.world.districtAt?.(f.x, f.z)?.name, hr = g.env?.hour ?? 0;
    side.append(h('div', 'title-me', `<div><b>${formatMoney(d.cash)}</b><span>Cash</span></div><div><b>${L.level}</b><span>Level</span>${bar(L.need ? L.into / L.need : 1)}</div>${C ? `<div><b>${C.pct}%</b><span>Done</span>${bar(C.pct / 100)}</div>` : ''}`));
    side.append(h('p', 'pause-where', `${at ? `${at}, ` : ''}${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor((hr % 1) * 60)).padStart(2, '0')}. Everything stands still while you are here.`));
    this._menuNav(btns, () => g.resume());
  }

  // ------------------------------------------------------------------ story
  showStoryFail(m, reason) {
    this.clear(); const g = this.game; g.state.mode = 'results'; g.audio.setPaused(true); const { box } = card(this, 'results', { eyebrow: m.title, title: 'Mission failed', cls: 'brief bad' }); box.append(h('p', '', reason));
    const row = h('div', 'row2'), retry = h('button', 'btn primary', 'Try again'), quit = h('button', 'btn', 'Leave it for now'); quit.onclick = () => g.resume();
    retry.onclick = () => { this.clear(); g.state.mode = 'drive'; g.audio.setPaused(false); document.getElementById('hud').classList.remove('hidden'); g.story.retry(m); };
    row.append(retry, quit); box.append(row); this._menuNav([retry, quit], () => g.resume());
  }

  // ------------------------------------------------------------------ photo mode
  showPhoto(pm) {
    this.clear();
    const o = pm.opts;
    const s = h('div', 'photo-ui');
    const panel = h('div', 'panel photo-panel', '<h2>Photo mode</h2>');
    const row = (label, key, min, max, step, fmt, onInput) => {
      const r = h('div', 'photo-row');
      const val = h('span', 'photo-val', fmt(o[key]));
      const inp = h('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = o[key];
      inp.oninput = () => { o[key] = +inp.value; val.textContent = fmt(o[key]); onInput?.(o[key]); };
      r.append(h('label', '', label), val, inp);
      panel.appendChild(r);
    };
    row('Lens', 'fov', 15, 100, 1, (v) => `${Math.round(18 / Math.tan((v * Math.PI) / 360))} mm`);
    row('Exposure', 'ev', -2, 2, 0.1, (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} EV`);
    row('Tilt', 'roll', -30, 30, 1, (v) => `${v}°`);
    row('Motion blur', 'blur', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`);
    row('Dark corners', 'vignette', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`);
    row('Time of day', 'hour', 0, 23.9, 0.1, (v) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`, (v) => pm.setHour(v));
    const fl = h('div', 'photo-filters');
    for (const [id, f] of Object.entries(FILTERS)) {
      const b = h('button', 'photo-filter' + (o.filter === id ? ' on' : ''), sentence(f.label));
      b.onclick = () => { o.filter = id; fl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); b.blur(); };
      fl.appendChild(b);
    }
    panel.appendChild(fl);
    const shot = h('button', 'btn primary photo-shot', 'Save photo');
    shot.onclick = () => { pm.capture(); shot.blur(); };
    const back = h('button', 'btn', 'Leave');
    back.onclick = () => pm.exit();
    panel.append(shot, back);
    panel.appendChild(h('div', 'hint', 'Drag to turn, right-drag to move, wheel to zoom. W A S D, Q E also move. Enter saves, H hides this, Esc leaves.'));
    s.appendChild(panel);
    s.appendChild(h('div', 'photo-flash'));
    this.screens.appendChild(s);
    this.current = 'photo';
  }
  // ------------------------------------------------------------------ instant replay
  showReplay(r) {
    this.clear();
    const s = h('div', 'replay-ui');
    s.innerHTML = `<div class="replay-badge"><i></i>Replay</div>
      <div class="replay-bar panel"><div class="replay-row"><button class="replay-btn" data-a="play"></button><div class="replay-track"><i></i></div><span class="replay-time"></span></div>
      <div class="replay-row small"><button class="replay-btn" data-a="cam"></button><button class="replay-btn" data-a="speed"></button><button class="replay-btn" data-a="photo">Photo</button><button class="replay-btn" data-a="exit">Leave</button></div>
      <div class="hint">Enter plays and stops, ← → move along, ↑ ↓ change the speed, V the camera, F2 takes a photo, Esc goes back</div></div>`;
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
    s.querySelector('[data-a=cam]').textContent = cam === 'AUTO' ? `Camera: by itself${r.shot ? ` (${sentence(r.shot)})` : ''}` : `Camera: ${sentence(cam)}`;
    s.querySelector('[data-a=speed]').textContent = `Speed ${r.speedLabel}`;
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
  // a section of the progress page: its name, how far, a word about it; and one thing in it
  _sec(list, name, far = '', note = '', off = false) { list.append(h('div', `chapter${off ? ' locked' : ''}`, `<h2>${name}</h2>${far ? `<b>${far}</b>` : ''}${note ? `<span>${note}</span>` : ''}`)); }
  _thing(list, { name, right = '', text = '', foot = '', done = false, open = false, last = false, part = null }) { list.append(h('div', `mission${done ? ' done' : ''}${open ? ' open' : ''}${last ? ' finale' : ''}`, `<div class="mt"><b>${name}</b><span>${done && !right ? 'Done' : right}</span></div>${text ? `<div class="md">${text}</div>` : ''}${part !== null && !done ? bar(part) : ''}${foot ? `<div class="mr">${foot}</div>` : ''}`)); }
  _keralaCareer(list) {
    const g = this.game, rc = g.save.data.racesCompleted || {}, J = g.save.data.jobs || {}, evs = g.races?.events || [], f = g.focusState, B = g.biz, BT = g.save.data.boat;
    this._sec(list, 'Races', `${evs.filter((e) => rc[e.def.id] != null).length} of ${evs.length}`, 'The yellow marks on the map. E takes you in.');
    for (const e of evs) { const t = rc[e.def.id], km = Math.hypot(e.start.x - f.x, e.start.z - f.z) / 1000; this._thing(list, { name: e.def.name, done: t != null, right: t != null ? `Best ${formatTime(t)}` : `${sentence(RACE_TYPE_NAMES[e.def.type] || e.def.type)}, ${km < 10 ? km.toFixed(1) : Math.round(km)} km away`, text: e.def.desc }); }
    if (B) { this._sec(list, 'Businesses', `${B.owned().length} of ${B.list.length}`, `${formatMoney(B.income())} every 5 minutes, ${formatMoney(B.data.earned || 0)} earned so far`); for (const b of B.list) { const own = B.owns(b.id); this._thing(list, { name: b.name, done: own, right: own ? `Yours, ${formatMoney(b.income)} every 5 minutes` : `${formatMoney(b.price)}, brings ${formatMoney(b.income)} every 5 minutes`, text: b.blurb }); } }
    this._sec(list, 'Jobs', `${(J.fares || 0) + (J.parcels || 0)} done`, 'On your phone (T), under Jobs');
    this._thing(list, { name: 'Taxi fares and parcels', done: (J.fares || 0) >= 10 && (J.parcels || 0) >= 10, right: `${formatMoney(J.earned || 0)} earned, best run ${J.best || 0}`, text: `${J.fares || 0} fares, ${J.parcels || 0} parcels. Ten of each count towards finishing the game.` });
    this._thing(list, { name: 'Buoy runs', right: `${BT?.runs || 0} finished${BT?.best?.pace ? `, fastest ${(BT.best.pace * 3.6).toFixed(0)} km/h over ${BT.best.n} buoys` : ''}`, text: 'Take a boat at the water\'s edge (E), and press E again out on open water.' });
    this._thing(list, { name: 'Thieves', right: `${g.save.data.events || 0} stopped`, text: 'Chain snatchers and stolen autos turn up while you drive about. E gives chase.' });
  }

  showCareer(onBack) {
    this.clear(); this._paused();
    const g = this.game, P = g.progress, L = P.info, KL = !!g.world.kerala, { box } = sheet(this, 'career', { cls: 'career', back: onBack }), side = h('div', 'career-side'), list = h('div', 'career-list'); box.append(side, list);
    side.append(h('div', 'career-head', `<div class="lvbig"><b>${L.level}</b><span>Level</span></div>${bar(L.need ? L.into / L.need : 1, 'big')}<p>${L.need ? `${(L.need - L.into).toLocaleString()} more to level ${L.level + 1}` : 'As high as it goes'}. Races pay ${P.rewardMult.toFixed(2)} times.</p>`));
    if (KL) { const C = this.completion(); side.append(h('div', 'career-far', `<div class="lvbig"><b>${C.pct}%</b><span>Done</span></div>${[['Story', C.story], ['Races', C.races], ['Masks', C.masks], ['Jobs', C.jobs], ['Businesses', C.biz]].map(([n, v]) => `<div class="far"><span>${n}</span>${bar(v)}<em>${Math.round(v * 100)}%</em></div>`).join('')}`)); }
    if (g.masks?.enabled) { const n = g.masks.count, hn = g.masks.hint(); side.append(h('p', 'career-next', `<b>${n} of 50</b> Theyyam masks found.${hn ? ` One is hidden somewhere in ${hn.name}, ${hn.km.toFixed(1)} km from here.` : ' All of them!'}`)); }
    // story campaign
    const sd = g.save.data.story?.done || {}, avail = g.story?.available() || {};
    const story = () => { for (const ch of STORY_CHAPTERS) {
      const ms = STORY.filter((m) => (m.chapter ?? 1) === ch.id), n = ms.filter((m) => sd[m.id]).length; if (!ms.length) continue; let dark = 0; this._sec(list, `${ch.id}. ${sentence(ch.name)}`, `${n} of ${ms.length}`, 'Story');
      for (const m of ms) { const done = !!sd[m.id], next = Object.values(avail).includes(m), c = CAST[m.giver]; if (!done && !next) { dark++; continue; } this._thing(list, { name: m.title, done, open: next, last: !!(m.finale || m.chapterEnd), right: done ? 'Done' : c ? `Ready: see ${c.name}` : 'Ready', foot: m.reward ? `${formatMoney(m.reward.cash || 0)}, ${(m.reward.xp || 0).toLocaleString()} points` : '' }); }
      if (dark) this._thing(list, { name: n || dark < ms.length ? `${dark} more to come` : `${dark} to come`, right: '' });
    } };
    if (KL) { story(); this._keralaCareer(list); }
    else {
      // empire: properties and odd jobs
      const E = g.empire, owned = PROPERTIES.filter((p) => E.owns(p.id)), per = owned.reduce((a, p) => a + (p.income || 0), 0), jd = E.data.jobs || {};
      this._sec(list, 'Properties', `${owned.length} of ${PROPERTIES.length}`, `${formatMoney(per)} every ${INCOME_PERIOD / 60} minutes, ${formatMoney(E.data.earned || 0)} earned so far`);
      for (const p of PROPERTIES) { const own = E.owns(p.id); this._thing(list, { name: p.name, done: own, right: own ? 'Yours' : formatMoney(p.price), text: `${p.kind === 'safehouse' ? 'A place to rest and save' : `${formatMoney(p.income)} every ${INCOME_PERIOD / 60} minutes`}. ${p.blurb}` }); }
      this._thing(list, { name: 'Odd jobs', right: JOBS.map((j) => `${j.label} ${jd[j.id] || 0}`).join(', '), text: 'Taxi fares, courier runs and car exports: the yellow, green and orange stands on the map.' }); story();
    }
    const done = g.save.data.missions;
    for (const ch of CHAPTERS) {
      const open = P.chapterOpen(ch.id), ms = MISSIONS.filter((m) => m.chapter === ch.id), n = ms.filter((m) => done[m.id]?.done).length;
      this._sec(list, `Driver, part ${ch.id}: ${sentence(ch.name)}`, open ? `${n} of ${ms.length}` : '', open ? '' : `Opens at level ${ch.level}, or when part ${ch.id - 1} is finished`, !open); if (!open) continue;
      for (const m of ms) { const c = !!done[m.id]?.done, prog = P.progressOf(m); this._thing(list, { name: m.name, done: c, last: !!m.finale, right: c ? 'Done' : `${Math.floor(prog)} of ${m.target}${m.unit ? ` ${m.unit}` : ''}`, text: m.desc, part: prog / m.target, foot: P.rewardText(m.reward) }); }
    }
    list.tabIndex = 0; this.focusList = []; this.onBack = onBack; list.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ settings
  showSettings(onBack, at) {
    this.clear(); this._paused(); if (at !== undefined) this._settingsTab = at;
    const g = this.game;
    const S = g.settings, { box } = sheet(this, 'settings', { cls: 'settings', back: onBack });
    const tabs = h('div', 'tabs');
    const body = h('div', 'set-body');
    const tabNames = ['Graphics', 'Gameplay', 'Sound', 'Playing together', 'Controls'];
    let tab = this._settingsTab || 0;
    const WORD = { WEBGL2: 'WebGL 2', webgl2: 'WebGL 2', WEBGPU: 'WebGPU', webgpu: 'WebGPU', fxaa: 'FXAA', msaa: 'MSAA', 'KM/H': 'km/h', MPH: 'mph', 'മലയാളം + ENGLISH': 'മലയാളം + English' }, plain = (t) => WORD[t] || sentence(String(t).toUpperCase() === String(t).toLowerCase() ? t : String(t).toUpperCase());
    const opt = (label, desc, section, key, values, labels, after) => {
      const row = h('div', 'row');
      row.appendChild(h('div', '', `<label>${label}</label>${desc ? `<div class="desc">${desc}</div>` : ''}`));
      const o = h('div', 'opt');
      // (on or off: a switch. Anything else: all there is to choose from, side by side)
      if (values.length === 2 && values[0] === true && values[1] === false && (!labels || labels[0] === 'ON')) { const on = S.data[section][key] === true, b = h('button', `switch${on ? ' on' : ''}`, '<i></i>'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', on); b.setAttribute('aria-label', label); b.onclick = () => { S.set(section, key, !on); after?.(!on); render(); }; row.append(b); body.append(row); return; }
      values.forEach((v, i) => {
        const b = h('button', S.data[section][key] === v ? 'on' : '', plain(labels ? labels[i] : String(v)));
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
      { const reset = h('button', 'tab reset', 'Reset everything'); reset.type = 'button'; reset.onclick = () => { if (reset.dataset.sure) { S.reset(); g.applyGraphicsSettings(); render(); } else { reset.dataset.sure = '1'; reset.textContent = 'Sure? Press again'; } }; queueMicrotask(() => tabs.append(reset)); }
      tabNames.forEach((n, i) => { const b = h('button', 'tab' + (i === tab ? ' on' : ''), n); b.onclick = () => { tab = i; this._settingsTab = i; render(); }; tabs.appendChild(b); });
      const apply = () => g.applyGraphicsSettings();
      if (tab === 0) {
        const det = S.graphics.detectedQuality ? ` (detected: ${QUALITY_LABELS[S.graphics.detectedQuality]})` : '';
        // one button that sets it all for this computer (Game.optimize); and what holds a laptop back
        { const row = h('div', 'row'), txt = h('div', '', '<label>Optimize for this PC</label><div class="desc">Tries the quality levels on your graphics card and keeps the best one that stays smooth. Takes a minute or two.</div>'), b = h('button', 'btn primary', 'Optimize'), say = (t) => (txt.querySelector('.desc').innerHTML = t);
          b.onclick = async () => { b.disabled = true; b.textContent = 'Testing…'; let r = null; try { r = await g.optimize((l, n) => say(`Trying <b>${QUALITY_LABELS[l]}</b>${n ? ` (${n} done)` : ''}…`)); } catch (e) { console.warn('[Quality] optimize', e); } if (r) { this._optimized = `Set to <b>${QUALITY_LABELS[r.level]}</b>: a picture takes your card ${r.ms.toFixed(r.ms < 10 ? 1 : 0)} ms, 60 a second need less than 16. Tried: ${r.tried.map(([l, ms]) => `${QUALITY_LABELS[l]} ${ms.toFixed(0)} ms`).join(', ')}.`; render(); } else { say('Could not be measured here.'); b.disabled = false; b.textContent = 'Optimize'; } };
          if (this._optimized) say(this._optimized); row.append(txt, b); body.appendChild(row);
          navigator.getBattery?.().then((B) => { if (B.charging || !row.isConnected) return; const w = h('div', 'row gpu-advice warn'); w.appendChild(h('div', '', '<label>Running on battery</label><div class="desc">Unplugged, Windows and the graphics driver hold the card back (NVIDIA calls it BatteryBoost), often to 30 pictures a second. Plug the laptop in to play, and before you press Optimize.</div>')); row.after(w); }).catch(() => {}); }
        // the detected graphics card, and what AUTO chose for it
        const Q = g.quality, gpuRow = h('div', 'row');
        gpuRow.appendChild(h('div', '', `<label>Graphics card</label><div class="desc"><b>${Q.gpu.name || 'Unknown'}</b>, ${plain(g.rm.backend)}. Auto runs it at <b>${QUALITY_LABELS[S.graphics.detectedQuality || Q.guessLevel()]}</b></div>`));
        const redo = h('button', 'btn', 'Detect again');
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
        const measure = h('button', 'btn', 'Measure');
        measure.onclick = async () => {
          measure.disabled = true; measure.textContent = 'Measuring…';
          try {
            const m = await g.measureEffects(), ms = (v) => `${v.toFixed(v < 10 ? 1 : 0)} ms`;
            const parts = [['ao', 'ambient occlusion'], ['reflections', 'car reflections'], ['grass', 'grass'], ['clouds', 'clouds']].filter(([k]) => m[k] != null).map(([k, n]) => `${n} ${ms(m[k])}`);
            costTxt.querySelector('.desc').innerHTML = `<b>${ms(m.frame)}</b> a frame of drawing (room for ${Math.round(1000 / Math.max(0.5, m.frame))} fps)${parts.length ? ' · of which ' + parts.join(', ') : ''}. 60 fps needs under 16 ms with the rest of the game in it.`;
          } catch (e) { costTxt.querySelector('.desc').textContent = 'Could not be measured here.'; }
          measure.disabled = false; measure.textContent = 'Measure';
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
        opt('Keep it smooth', 'Less sharp for a while, then a level lower, when the picture stutters', 'graphics', 'smooth', [true, false], ['ON', 'OFF'], apply);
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
          opt('Thoughts', 'What somebody in the street is thinking, over their head, when you stand and look at them', 'gameplay', 'thoughts', [true, false], ['ON', 'OFF']);
          opt('They go on learning', 'People and drivers learn from what happens in your game, a second or two of work every few minutes, on this computer only. A new way of thinking is taken over only if it does better', 'gameplay', 'learning', [true, false], ['ON', 'OFF']);
          if (g.learn?.on) { const row = h('div', 'row'), b = h('button', 'btn', 'FORGET IT ALL'); row.append(h('div', '', `<label>What they've learnt so far</label><div class="desc">${g.learn.told().join('.<br>')}.</div>`), b); b.onclick = () => { if (b.dataset.sure) { g.learn.reset(); render(); } else { b.dataset.sure = 1; b.textContent = 'SURE?'; } }; body.appendChild(row); }
        }
        opt('Keep a log for putting faults right', 'What you do, which pictures come late and why, and what looks wrong to the game itself. It stays on this computer; nothing you type or say is in it. F8 while you play: "something is wrong here", with a picture', 'gameplay', 'log', [true, false], ['ON', 'OFF']);
        if (S.gameplay.log !== false && g.log) { const D = window.vettaDesktop?.log, row = h('div', 'row'), b = h('button', 'btn', D ? 'OPEN THE FOLDER' : 'SAVE THE LOG'); row.append(h('div', '', `<label>The log</label><div class="desc">${D ? 'Documents, VETTA, logs: one file for each time you play' : 'All of this time, as one file'}</div>`), b); b.onclick = () => { g.log.flush(); if (D) D.open(); else g.log.save(); }; body.appendChild(row); }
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
        inp.className = 'field';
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
          const st = { connected: `<span style="color:var(--ok)">Connected</span> as <b>${net.name}</b>, ${net.online} in the city`, connecting: 'Connecting…', off: window.vettaDesktop ? 'You are playing on your own: the installed game is offline' : 'Off on this server (start it with --multiplayer or set multiplayer.enabled in config.json)', disconnected: 'Lost the connection, trying again', error: 'Cannot connect' }[net?.status] || 'Off';
          stEl.innerHTML = st;
          plRow.style.display = net?.connected ? '' : 'none';
          if (net?.connected) plEl.textContent = [`${net.name} (you)`, ...[...net.remotes.values()].map((r) => r.name), ...[...net.names.entries()].filter(([id]) => id !== net.id && !net.remotes.has(id)).map(([, n]) => n)].filter((v, i, a) => a.indexOf(v) === i).join(' · ');
        };
        refresh();
        clearInterval(this._netTimer);
        this._netTimer = setInterval(() => { if (!stEl.isConnected) { clearInterval(this._netTimer); return; } refresh(); }, 500);
        body.appendChild(h('div', 'row', `<label>How to play together</label><div class="desc">Everyone opens the same server address (the host's LAN / Radmin / online URL). Other players show up with their name tag and on the map. Get out with F and take any car: traffic, stopped police cruisers, street rivals, or a car another player left parked. Traffic and police are your own.</div>`));
      } else {
        // a steering wheel: what the browser sees, kept up to date (a controller shows only once it is used, and on a
        // page that isn't secure none ever does), its wheel and pedals (learnt once: SET UP WHEEL), and its buttons. A
        // budget wheel may show up as any controller (D-Input) or as an Xbox pad (X-Input): any one can be set up
        opt('Controller', 'Auto knows most steering wheels by name (Logitech, Thrustmaster, Fanatec, Moza, Nitho...) or by not being a gamepad. Pick Steering wheel if yours is taken for a gamepad', 'gameplay', 'controller', ['auto', 'wheel', 'gamepad'], ['AUTO', 'STEERING WHEEL', 'GAMEPAD']);
        const wr = h('div', 'row'), wd = h('div', '', '<label>Steering wheel</label><div class="desc"></div>'), desc = wd.querySelector('.desc');
        const su = h('button', 'btn', 'Set up');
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
          let html, label = 'Set up';
          if (controllersBlocked()) {
            target = 'https'; label = 'Open https';
            html = `<b style="color:var(--gold)">This page can't see a wheel or gamepad.</b> Browsers give controllers only to secure pages: open <b>${esc(secureUrl())}</b> (the same address with https; the first time, the browser warns about the certificate: Advanced &gt; Proceed), or http://localhost on the PC running the server. Open https takes your progress and settings along`;
          } else {
            const pads = gamepads().filter(Boolean), W = g.input.wheel, isW = (p) => !!W && p.index === W.index;
            const pad = pads.find(isW) || pads[0];
            target = pad?.id || null;
            html = pads.length
              ? pads.map((p) => `<b>${esc(p.id.replace(/\s*\(.*$/, '')) || 'Controller'}</b> · ${isW(p) ? 'used as a wheel' : 'used as a gamepad'} · ${profileFor(S, p) ? 'wheel and pedals set' : 'wheel and pedals not set up yet'}`).join('<br>')
                + `. Pedals not working? Set it up, then turn the wheel and press each pedal when asked (the ${TEST} shows what each one moves). ${TAIL}`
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
        const K = (...L) => L.map((k) => `<kbd>${k}</kbd>`).join(' '), lines = [['Throttle, brake and reverse', K('W', 'S'), 'RT, LT', 'Pedals'], ['Steer', K('A', 'D'), 'Left stick', 'The wheel'], ['Handbrake', K('Space'), 'A', 'A or cross'], ['Nitrous', K('Shift'), 'RB', 'Right paddle'], ['Get in, get out', K('F'), 'Y', 'Y or triangle'], ['Talk, take a job, go in', K('E'), 'X', ''], ['Camera', K('V'), 'Right stick, pressed', 'R3 or RSB'], ['Look around', 'Mouse', 'Right stick', ''], ['Look back', K('C'), 'X, driving', ''],
          ['Something is wrong here (kept in the log, with a picture)', K('F8'), '', ''], ['Map', K('M'), 'View', 'Share or View'], ['Phone', K('T'), 'Up', ''], ['Garage', K('G'), '', ''], ['Put the car back', K('R'), 'LB', ''], ['4x4 off the road: low range, diff lock, tyre air, winch', K('4', '5', '6', '7'), '', ''], ['Horn', K('H'), 'Left stick, pressed', 'Left paddle'], ['Lights: by themselves, main beam, off', K('L'), '', ''], ['Indicate left, right', `${K('Z')} ${K('X')}`, '', ''], ['In a shop: buy it, or ask for something', K('B'), '', ''], ['Try it on, give it back', K('Y'), '', ''], ['Take it without paying', K('G'), '', ''], ['Photo', K('F2'), '', ''], ['Replay', K('I'), '', ''], ['Pause', K('Esc'), 'Start', 'Options or Menu'], ['Full screen', K('F11'), '', ''], ['Next page of the menus', K('Q', 'E'), 'LB, RB', '']];
        body.insertAdjacentHTML('beforeend', `<table class="keys"><thead><tr><th></th><th>Keyboard</th><th>Controller</th><th>Steering wheel</th></tr></thead><tbody>${lines.map(([w, a, b, c]) => `<tr><th>${w}</th><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table>`);
      }
    };
    render();
    box.append(tabs, body);
    this.focusList = []; this.onBack = onBack;
  }

  // ------------------------------------------------------------------ world map
  showMap(fromMenu) {
    this.clear();
    const g = this.game, away = () => (fromMenu ? this.showMainMenu() : g.closeMap());
    const { root: s, box: mapBox } = sheet(this, 'map', { cls: 'map-screen', back: away, keys: [['Click', 'show the way there'], ['Wheel', 'closer, further']] });
    const canvas = h('canvas'); canvas.id = 'worldmap';
    const KL0 = !!g.world.kerala;
    const legend = h('div', 'map-legend panel', KL0 ? `<h2>${g.world.districtAt(g.focusState.x, g.focusState.z).name}</h2>` : '<h2>Port Halvern</h2>');
    if (!KL0) legend.innerHTML += `<div><span class="dot" style="background:#fff"></span>You</div><div><span class="dot" style="background:#ffc53d"></span>Race events</div><div><span class="dot" style="background:#3d7bff"></span>Police escape</div><div><span class="dot" style="background:#3dff9a"></span>Safehouses</div><div><span class="dot" style="background:#ff9a3d"></span>Shops</div><div><span class="dot" style="background:#ff3040"></span>Police</div><div><span class="dot" style="background:#b98cff"></span>Story missions</div><div><span class="dot" style="background:#3dff9a"></span>Property for sale</div><div><span class="dot" style="background:#37e2ff"></span>Your property</div><div><span class="dot" style="background:#ffd23d"></span>Odd jobs</div>`;
    const list = h('div', 'map-events');
    if (KL0) mapBox.appendChild(h('div', 'map-credit', 'Map data © OpenStreetMap contributors (ODbL) · ground: NASA SRTM · building heights: Google Open Buildings 2.5D (CC BY 4.0)'));
    // friends in the session: click to track them on the GPS (click again to stop)
    const net = g.net;
    if (net?.connected && net.remotes.size) {
      list.appendChild(h('div', '', `<b style="color:var(--text)">Players here: ${net.remotes.size}</b>`));
      for (const r of net.remotes.values()) {
        const ps = g.focusState, col = friendColor(r.id), d = h('div', 'friend-row', `<b style="color:${col}">● ${r.name}</b> <span style="color:var(--dim)">${(Math.hypot(r.x - ps.x, r.z - ps.z) / 1000).toFixed(1)} km${r.foot ? ' · on foot' : ''}</span>`);
        const bt = h('button', 'friend-btn', g.gps?.friend === r.id ? 'Stop' : 'Follow'), fd = h('button', 'friend-btn', 'Find');
        bt.onclick = (e) => { e.stopPropagation(); g.trackFriend(r.id); bt.textContent = g.gps?.friend === r.id ? 'Stop' : 'Follow'; };
        fd.onclick = (e) => { e.stopPropagation(); this._mapFocus?.(r.x, r.z); };   // (centre the map on them)
        d.onclick = () => this._mapFocus?.(r.x, r.z);
        const bb = h('span', 'friend-btns'); bb.append(bt, fd); d.append(bb);
        list.appendChild(d);
      }
    }
    // Kerala: what there is to do first (story, races within 40 km, businesses), then the cities and towns, nearest first;
    // click one for GPS
    if (KL0) {
      const ps = g.focusState, km = (x, z) => Math.hypot(x - ps.x, z - ps.z) / 1000, row = (html, x, z, name) => { const d = h('div', '', html); d.onclick = () => { g.setGPS(x, z); this.toast(`The way to ${name}`); }; list.appendChild(d); };
      legend.innerHTML += '<div class="map-key"><span class="dot" style="background:#ffc53d"></span>Races <span class="dot" style="background:#3dff9a"></span>For sale <span class="dot" style="background:#37e2ff"></span>Yours <span class="dot" style="background:#b98cff"></span>Story</div>';
      if (!g.story?.active) for (const [gid, m] of Object.entries(g.story?.available() || {})) { const gv = g.story._giver(gid), c = CAST[gid]; row(`<b style="color:${c.color}">${m.title}</b> <span style="color:var(--dim)">${c.name} · ${km(gv.x, gv.z).toFixed(1)} km</span>`, gv.x, gv.z, c.name); }
      for (const ev of g.races.events.filter((e) => km(e.start.x, e.start.z) < 40).sort((a, b) => km(a.start.x, a.start.z) - km(b.start.x, b.start.z))) row(`<b style="color:#ffc53d">${g.save.data.racesCompleted[ev.def.id] != null ? '✓ ' : ''}${ev.def.name}</b> <span style="color:var(--dim)">${RACE_TYPE_NAMES[ev.def.type]} · ${km(ev.start.x, ev.start.z).toFixed(1)} km</span> <span style="color:var(--ok)">${formatMoney(ev.def.reward)}</span>`, ev.start.x, ev.start.z, ev.def.name);
      for (const b of g.biz?.list || []) { const own = g.biz.owns(b.id), sp = g.biz.spot(b); row(`<b style="color:${own ? '#37e2ff' : '#3dff9a'}">${b.name}</b> <span style="color:var(--dim)">${own ? 'yours' : 'for sale'} · ${km(sp.x, sp.z).toFixed(1)} km</span> <span style="color:var(--ok)">${own ? formatMoney(b.income) + ' / 5 min' : formatMoney(b.price)}</span>`, sp.x, sp.z, b.name); }
      list.appendChild(h('div', 'map-sep', 'Towns'));
      const places = g.keralaOverview.index.places.filter((p) => p[0] === 'city' || p[0] === 'town').map((p) => ({ kind: p[0], name: p[1], x: -p[3], z: p[4] }));
      places.sort((a, b) => Math.hypot(a.x - ps.x, a.z - ps.z) - Math.hypot(b.x - ps.x, b.z - ps.z));
      for (const p of places.slice(0, 40)) {
        const d = h('div', '', `<b style="color:${p.kind === 'city' ? '#ffcf4a' : '#d8e0d8'}">${p.name}</b> <span style="color:var(--dim)">${p.kind} · ${(Math.hypot(p.x - ps.x, p.z - ps.z) / 1000).toFixed(1)} km</span>`);
        d.onclick = () => { g.setGPS(p.x, p.z); this.toast(`The way to ${p.name}`); };
        list.appendChild(d);
      }
    }
    if (!KL0) for (const [gid, m] of Object.entries(g.story?.available() || {})) {
      const gv = g.story._giver(gid), c = CAST[gid];
      const d = h('div', '', `<b style="color:${c.color}">${m.title}</b> <span style="color:var(--dim)">${c.name}</span>`);
      d.onclick = () => { g.setGPS(gv.x, gv.z); this.toast(`The way to ${c.name}`); };
      list.appendChild(d);
    }
    if (!KL0) for (const j of JOBS) {
      const d = h('div', '', `<b style="color:${j.color}">JOB · ${j.label}</b> <span style="color:var(--dim)">${j.name}</span>`);
      d.onclick = () => { g.setGPS(j.x, j.z); this.toast(`The way to ${j.name}`); };
      list.appendChild(d);
    }
    if (!KL0) for (const p of PROPERTIES) {
      const own = g.empire.owns(p.id);
      const d = h('div', '', `<b style="color:${own ? '#37e2ff' : '#3dff9a'}">${p.name}</b> <span style="color:var(--dim)">${p.kind === 'safehouse' ? 'safehouse' : `+${formatMoney(p.income)}/${INCOME_PERIOD / 60} min`}</span>${own ? '' : ` <span style="color:var(--ok)">${formatMoney(p.price)}</span>`}`);
      d.onclick = () => { g.setGPS(p.x, p.z); this.toast(`The way to ${p.name}`); };
      list.appendChild(d);
    }
    if (!KL0) for (const ev of g.races.events) {
      const d = h('div', '', `<b>${ev.def.name}</b> <span style="color:var(--dim)">${RACE_TYPE_NAMES[ev.def.type]}</span> <span style="color:var(--ok)">${formatMoney(ev.def.reward)}</span>`);
      d.onclick = () => { g.setGPS(ev.start.x, ev.start.z); this.toast(`The way to ${ev.def.name}`); };
      list.appendChild(d);
    }
    legend.appendChild(list);
    if (document.documentElement.classList.contains('touch')) legend.append(h('div', 'hint', 'Pinch to zoom, drag to move, tap a place for the way there'));
    mapBox.append(canvas, legend); void s;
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
      for (const b of g.control?.blips() || []) dot(b.x, b.z, 6, b.color, b.label, 2);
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
    this.onBack = away;
  }

  // ------------------------------------------------------------------ event briefing / results
  showBriefing(ev) {
    this.clear();
    const g = this.game, d = ev.def, best = g.save.data.racesCompleted[d.id], { box } = card(this, 'brief', { eyebrow: sentence(RACE_TYPE_NAMES[d.type]), title: d.name, cls: 'brief' }); box.append(h('p', '', d.desc));
    const F = [d.opponents && ['Against', d.opponents], d.laps && ['Laps', d.laps], d.timeLimit && ['Time', `${d.timeLimit} s`], d.target && ['To beat', d.type === 'speedrun' ? `${d.target} km/h in all` : `${d.target} s`], ['Prize', formatMoney(d.reward)], best != null && ['Your best', formatTime(best)]].filter(Boolean); box.append(h('dl', 'facts', F.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')));
    const row = h('div', 'row2'), go = h('button', 'btn primary', 'Start'), back = h('button', 'btn', 'Not now'); go.onclick = () => g.startEvent(ev); back.onclick = () => g.resume(); row.append(go, back); box.append(row); this._menuNav([go, back], () => g.resume());
  }

  // (a story begun before it began in Peravoor, or not begun at all: they're waiting up there)
  // what they have at a counter (world/Counter.js): [{ label, sub, off, fn }]
  showCounter(title, sub, items, back) {
    this.clear(); const { box } = card(this, 'counter', { eyebrow: title, title: sub, cls: `brief counter${items.length > 6 ? ' many' : ''}` }), all = items.map((o) => { const b = h('button', 'menu-item', `<span>${o.label}</span><small>${o.sub}</small>`); b.type = 'button'; b.disabled = o.off; if (o.off) b.classList.add('off'); b.onclick = () => o.fn(); box.append(b); return b; });
    const no = h('button', 'btn', items.length ? 'Nothing, thank you' : 'Go on'), row = h('div', 'row2'); no.type = 'button'; no.onclick = back; row.append(no); box.append(row); this._menuNav([...all.filter((b) => !b.disabled), no], back);
  }

  showHills(go) { this._ask('The story', 'It starts in Peravoor', 'Babu and Leena are waiting up in the hills of Kannur, forty kilometres from here. Your cars and your money come along.', [['Take me there', go], ['Stay here for now', () => this.game.resume()]]); this.game.state.mode = 'brief'; }
  showNewStory(back) { this._ask('New story', 'From the beginning?', 'The story starts again in Peravoor, with the bank. Your cars, your money and everything you have found stay as they are.', [['Start again', () => this.game.newStory()], ['No, go back', back]]); }
  _ask(eyebrow, title, text, L) {
    this.clear(); const { box } = card(this, 'brief', { eyebrow, title, cls: 'brief' }), row = h('div', 'row2'); box.append(h('p', '', text));
    const B = L.map(([t, fn], i) => { const b = h('button', `btn${i ? '' : ' primary'}`, t); b.type = 'button'; b.onclick = () => { this.clear(); fn(); }; row.append(b); return b; }); box.append(row); this._menuNav(B, L[1][1]);
  }

  showResults(r) {
    this.clear();
    const g = this.game, title = r.failed ? 'Not this time' : r.win ? (r.def.type === 'sprint' || r.def.type === 'circuit' ? 'First place' : 'Done') : r.position ? `${['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][r.position] || `Number ${r.position}`} place` : 'Finished';
    const { box } = card(this, 'results', { eyebrow: r.def.name, title, cls: `brief ${r.failed ? 'bad' : r.win ? 'good' : ''}` }); if (r.detail) box.append(h('p', '', r.detail));
    const F = [['Time', formatTime(r.time)], ['Cash', `+${formatMoney(r.reward)}${g.progress && g.progress.rewardMult > 1.001 && r.reward ? ` <small>level ${g.progress.level}: ${g.progress.rewardMult.toFixed(2)} times</small>` : ''}`], ['Points', `+${(r.xp || 0).toLocaleString()}`]]; box.append(h('dl', 'facts', F.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')));
    if (g.progress) { const L = g.progress.info; box.append(h('div', 'lvl-line', `${bar(L.need ? L.into / L.need : 1, 'big')}<small>Level ${L.level}${L.need ? `, ${(L.need - L.into).toLocaleString()} points to the next` : ''}</small>`)); }
    const ok = h('button', 'btn primary', 'Go on'), row = h('div', 'row2'); ok.onclick = () => g.resume(); row.append(ok); box.append(row); this._menuNav([ok], () => g.resume());
  }

  // ------------------------------------------------------------------ dev overlay
  updateDev(stats, show) {
    this.dev.classList.toggle('hidden', !show);
    if (!show) return;
    this.dev.textContent = stats;
  }
}
