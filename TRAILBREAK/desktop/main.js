// TRAILBREAK for Windows: the game in its own window, served on this PC by the game's own server (../server.js, run in
// a utility process of the app) with all its maps beside it (187 MB), so it plays offline, with its saves kept from one launch to the next.
//
// The server listens on a fixed port on 127.0.0.1: the game keeps its settings and career in the page's storage, which
// is kept per address, so the same address every launch keeps them. Hosting a game for friends on the same network
// (the game's Esc menu, or the Multiplayer menu) has it listen on every network instead, on the same port, without
// reloading the game (a room on it reconnects by itself), and the game hands its friends the network address in its
// invite link (preload.js). Joining a friend's game, or an online server's, keeps this PC's own game in the window, with
// its own saves, and plays it on their server (the page's ?server=): nothing of theirs is loaded.
//
// It keeps itself up to date (updates.js): a newer release on GitHub (package.json build.publish) downloads while you play,
// the game shows how far it is, and it installs when the game is closed, or at once if the player says so. Closed while
// one downloads, the game stays as an icon by the clock until it is done.
//
// No menu shortcuts on letter keys: W drives and Ctrl changes down a gear, so Ctrl+W must not close the window.
'use strict';
const { app, BrowserWindow, Menu, Notification, Tray, dialog, nativeImage, shell, ipcMain, utilityProcess, screen, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const https = require('https');
const { Updates } = require('./updates.js');
const lan = require('./lan.js');

/** Where the game's files are: next to the app once installed (resources/game), the repository's when run from it. */
const GAME = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, '..');
const ICON = path.join(__dirname, 'build', 'icon.png');
/** The port the game is served on (the next free one up from it if something else has it). */
const PORT = 47610;

let win = null, server = null, port = PORT, hosting = false, joined = null, quitting = false;

// a laptop with two graphics chips runs the game on the faster one (Chromium otherwise takes the one that saves power)
app.commandLine.appendSwitch('force_high_performance_gpu');
// and the graphics card draws even where Chromium's list of troubled drivers would leave it out: an older driver on it
// put the whole game on the processor, a few frames a second (the installer sets Windows' own preference: installer.nsh)
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
// Chromium ends its graphics process when it has not answered for some seconds, as hung. Building a new version's shaders for
// the first time on a slower PC is just such a wait: the card was taken from the game while it was starting, and the game
// started over. (A card really hung is Windows' own to reset, which it does within seconds)
app.commandLine.appendSwitch('disable-gpu-watchdog');
// the same id as the installer's shortcuts (package.json build.appId), so a pinned TRAILBREAK is the window's own icon
if (process.platform === 'win32') app.setAppUserModelId('app.trailbreak.game');

// ---------------------------------------------------------------- the app's own settings (where it last played)
const settingsFile = () => path.join(app.getPath('userData'), 'desktop-settings.json');
function readSettings() { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } }
function writeSettings(s) { try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); } catch { /* not kept */ } }

// ---------------------------------------------------------------- the game's server
/** Whether a port is free to listen on at this host. */
function portFree(p, host) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(p, host, () => s.close(() => resolve(true)));
  });
}

/** Wait for the server to answer on its health address. */
function whenUp(p, ms = 20000) {
  const t0 = Date.now();
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const req = http.get({ host: '127.0.0.1', port: p, path: '/api/health', timeout: 1500 }, (res) => { res.resume(); resolve(); });
      req.on('error', () => (Date.now() - t0 > ms ? reject(new Error('the game server did not start')) : setTimeout(tryOnce, 150)));
      req.on('timeout', () => req.destroy());
    };
    tryOnce();
  });
}

let stopping = Promise.resolve();
function stopServer() {
  if (!server) return stopping;   // (one still on its way out holds the port a little longer)
  const s = server; server = null;
  return stopping = new Promise((resolve) => { s.once('exit', () => resolve()); s.kill(); setTimeout(resolve, 2000); });
}

/** Start the game's server: on this PC alone, or (lan) on every network for friends to join. */
async function startServer(lan) {
  await stopServer();
  const host = lan ? '0.0.0.0' : '127.0.0.1';
  // (the port it had, so the game in the window stays where it is; else the first free one from PORT. A game closed a moment
  // ago may still hold it: waited for, as the saves are the address's, and on the next port along they would seem gone)
  for (let i = 0; i < 15 && !(await portFree(port, host)); i++) await new Promise((r) => { setTimeout(r, 200); });
  if (!(await portFree(port, host))) { port = PORT; while (!(await portFree(port, host)) && port < PORT + 20) port++; }
  const log = [];
  server = utilityProcess.fork(path.join(GAME, 'server.js'), ['--port', String(port), '--host', host, '--multiplayer'], {
    cwd: GAME, stdio: 'pipe', serviceName: 'TRAILBREAK game server',
  });
  for (const s of [server.stdout, server.stderr]) s?.on('data', (d) => { log.push(String(d)); if (log.length > 40) log.shift(); });
  const proc = server;
  proc.once('exit', (code) => {
    if (proc !== server || quitting) return;
    server = null;
    dialog.showErrorBox('TRAILBREAK', `The game's server stopped (code ${code}).\n\n${log.join('').slice(-1500)}`);
  });
  await whenUp(port);
  hosting = lan;
}

/** The addresses friends on this PC's networks can reach it at. */
function lanAddresses() { return lan.lanAddresses(os.networkInterfaces()); }

// ---------------------------------------------------------------- the window
const localUrl = () => `http://127.0.0.1:${port}/`;

// the window has no title bar of Windows' own: the page draws one in the game's colours (src/ui/WindowBar.js), and Windows
// puts its minimise, maximise and close buttons on it, in the colour of the world picked. (A pixel lower than the page's
// bar, whose last line is its edge)
const BAR = { color: '#0b0f14', symbolColor: '#ffa04d', height: 33 };
const barred = () => ({ titleBarStyle: 'hidden', titleBarOverlay: { ...BAR } });

function createWindow() {
  // (over the whole screen from the start, unless the player last left it in a window)
  const full = readSettings().fullscreen !== false;
  let fitted = !full, closing = false;
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#0b0f14', title: 'TRAILBREAK',
    icon: ICON, ...barred(), ...(full ? { fullscreen: true } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true,
      // (the audio may start at once; the game pauses itself when its window is hidden)
      autoplayPolicy: 'no-user-gesture-required', spellcheck: false,
    },
  });
  if (!full) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { closing = true; });
  // (links out of the game open in the browser; the game stays in its window)
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, input) => {
    // (Alt, pressed and let go by itself, is the app's menu, as it is where Windows draws it. Alt+Tab is not)
    if (input.key === 'Alt') { if (input.type === 'keyUp' && alt) popMenu(12, win.isFullScreen() ? 12 : BAR.height + 2); alt = input.type === 'keyDown'; return; }
    alt = false;
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.on('blur', () => { alt = false; });
  // (full screen is the window's own, asked for by the page, 'full-screen': in the browser's kind Esc leaves full screen, and
  // the game's menu, which is on Esc, never heard of it)
  for (const [e, on] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(e, () => {
    if (quitting || closing || !win || win.isDestroyed()) return;
    win.webContents.send('full-screen', on);
    writeSettings({ ...readSettings(), fullscreen: on });
    // (the first time out of it: as large as the screen has room for, with its bar)
    if (!on && !fitted) { fitted = true; setTimeout(() => { if (win && !win.isDestroyed() && !win.isFullScreen()) win.maximize(); }, 50); }
  });
  win.on('page-title-updated', (e) => e.preventDefault());
  // (the game's own way back from a friend's game: a page without ?server= is this PC's game again)
  win.webContents.on('did-navigate', (_e, address) => {
    let on = null;
    try { on = new URL(address).searchParams.get('server'); } catch { /* not ours */ }
    if (joined && !on) { joined = null; buildMenu(); }
  });
  // (the page itself gone, out of memory or crashed: it left an empty window. The game again, once; twice in a minute, why)
  win.webContents.on('render-process-gone', (_e, d) => {
    glog(`the game's page ended: ${d.reason} (${d.exitCode})`);
    if (quitting || d.reason === 'clean-exit' || !win) return;
    const again = Date.now() - lastGone > 60e3; lastGone = Date.now();
    if (again) load(localUrl());
    else dialog.showMessageBox(win, { type: 'warning', title: 'TRAILBREAK', message: 'The game keeps stopping', detail: `Windows ended it: ${d.reason}. Close other programs, install your graphics card's newest driver, and start TRAILBREAK again. What happened is in Help > Show the graphics log.` });
  });
  let stuck = 0;
  win.on('unresponsive', () => { stuck = Date.now(); glog('the game stopped answering'); });
  win.on('responsive', () => { glog(`the game answers again${stuck ? ` after ${((Date.now() - stuck) / 1000).toFixed(0)} s` : ''}`); stuck = 0; });
  win.on('closed', () => { win = null; });
}

// ---------------------------------------------------------------- what went wrong with the graphics, kept for whoever looks into it
let lastGone = 0;
const graphicsLog = () => path.join(app.getPath('userData'), 'graphics.log');
/** A line in graphics.log (Help > Show the graphics log): the last few hundred of them. */
function glog(text) {
  const file = graphicsLog();
  try { if (fs.statSync(file).size > 60e3) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').slice(-20e3)); } catch { /* none yet */ }
  try { fs.appendFileSync(file, `${new Date().toISOString()} ${app.getVersion()} ${text}\n`); } catch { /* not kept */ }
}
app.on('child-process-gone', (_e, d) => { if (!quitting || d.reason !== 'killed') glog(`${d.type} process ended: ${d.reason} (${d.exitCode})${d.type === 'GPU' ? ': the graphics card was taken from the game' : ''}`); });

function load(url) { win?.loadURL(url); }

/** The app's menu, opened at a place in the window. */
let alt = false;
function popMenu(x, y) { if (win) Menu.getApplicationMenu()?.popup({ window: win, x: Math.round(x), y: Math.round(y) }); }

// ---------------------------------------------------------------- multiplayer
/** What the game's page is told: hosting or not, the address its invite links carry, a friend's game it has joined. */
function networkState() {
  const ip = hosting && !joined ? lanAddresses()[0] : null;
  return { hosting, inviteBase: ip ? `https://${ip}:${port}/` : null, addresses: hosting ? lanAddresses() : [], joined: joined ? joined.toString() : null };
}

/** Whether a message comes from this PC's own game (not a friend's or an online server's page in the window). */
function fromOwnGame(e) {
  try { const u = new URL(e.senderFrame?.url || ''); return u.protocol === 'http:' && u.hostname === '127.0.0.1' && Number(u.port) === port; } catch { return false; }
}

/** Host a game for this PC's networks, or stop. From the game's own menu (quiet) it says nothing: the page shows it. */
async function hostOnNetwork(on, { quiet = false } = {}) {
  const wasJoined = !!joined, before = port;
  joined = null;
  try { await startServer(on); } catch (e) { dialog.showErrorBox('TRAILBREAK', String(e.message || e)); }
  writeSettings({ ...readSettings(), host: on });
  buildMenu();
  // the game in the window carries on (a room on this server reconnects by itself), unless it has to move
  if (wasJoined || port !== before || !(win?.webContents.getURL() || '').startsWith(localUrl())) load(localUrl());
  else win?.webContents.send('network-changed', networkState());
  if (on && !quiet) {
    const ips = lanAddresses();
    dialog.showMessageBox(win, {
      type: 'info', title: 'Hosting on this network', buttons: ['OK'],
      message: ips.length ? 'Friends on your network can join you' : 'No network found',
      detail: ips.length
        ? `Drive, then press Esc for the invite link and send it to them. They open it in TRAILBREAK (Multiplayer > Join a game) or in a browser:\n\n${ips.map((ip) => `https://${ip}:${port}`).join('\n')}\n\nIf Windows asks, allow TRAILBREAK on private networks. Their browser warns about the certificate the first time (it is this PC's own): they choose to go on.`
        : 'This PC is not on a network: connect to one and host again.',
    });
  }
}

/** A small window asking where to join: a friend's invite link or address, or an online server's. */
function askWhere() {
  return new Promise((resolve) => {
    const w = new BrowserWindow({
      parent: win, modal: true, width: 520, height: 262, resizable: false, minimizable: false, maximizable: false, title: 'Join a game',
      icon: ICON, ...barred(), backgroundColor: '#0b0f14',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
    });
    w.setMenu(null);
    let answered = false;
    const done = (v) => { if (answered) return; answered = true; ipcMain.removeListener('join-answer', onAnswer); resolve(v); if (!w.isDestroyed()) w.close(); };
    const onAnswer = (e, v) => { if (e.sender === w.webContents) done(v); };
    ipcMain.on('join-answer', onAnswer);
    w.on('closed', () => done(null));
    w.loadFile(path.join(__dirname, 'join.html'), { query: { last: readSettings().lastJoin || '', colour: BAR.symbolColor } });
  });
}

/**
 * The game server a friend's invite link or address names: their TRAILBREAK serves plain WebSockets beside https on the
 * one port, so an address with a port (or a bare IP, on TRAILBREAK's own port) is played on over ws://; a site's name
 * alone (an online server such as Render's, with a real certificate) over wss://.
 */
function serverFor(url) {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (url.port || net.isIP(host) || /^localhost$|\.local$/i.test(host)) return { ws: `ws://${url.hostname}:${url.port || PORT}`, health: `http://${url.hostname}:${url.port || PORT}/api/health` };
  return { ws: `wss://${url.host}`, health: `https://${url.host}/api/health` };
}

/** Whether a TRAILBREAK server answers at this health address. */
function answers(address, ms = 6000) {
  return new Promise((resolve) => {
    const req = (address.startsWith('https:') ? https : http).get(address, { timeout: ms }, (res) => { res.resume(); resolve(res.statusCode === 200); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

/**
 * Join a friend's game, or an online server's: this PC's own game, with your own career, trucks and settings, plays on
 * their server (the page's ?server=), in the room their link names.
 */
async function joinGame() {
  let where = (await askWhere() || '').trim();
  if (!where) return;
  if (!/^[a-z]+:\/\//i.test(where)) where = `https://${where}`;
  let url;
  try { url = new URL(where); } catch { dialog.showErrorBox('TRAILBREAK', `That isn't an address: ${where}`); return; }
  if (!/^https?:$/.test(url.protocol)) { dialog.showErrorBox('TRAILBREAK', `That isn't a game's address: ${where}`); return; }
  const srv = serverFor(url);
  if (!(await answers(srv.health))) {
    dialog.showMessageBox(win, {
      type: 'warning', title: 'TRAILBREAK', message: `No game answers at ${url.host}`,
      detail: 'Check that TRAILBREAK is running there and open to its network (Esc > Friends on this Wi-Fi can join), that you are on the same network, and the address in the link.',
    });
    return;
  }
  writeSettings({ ...readSettings(), lastJoin: url.toString() });
  const q = new URLSearchParams();
  const room = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), map = (url.searchParams.get('map') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 32);
  if (room) q.set('room', room);
  if (map) q.set('map', map);
  q.set('server', srv.ws);
  joined = new URL(srv.ws);
  buildMenu();
  load(`${localUrl()}?${q}`);
}

function playOwn() {
  joined = null;
  buildMenu();
  load(localUrl());
}

// the page asks how it stands on the network (preload.js): hosting, the address its invite links should carry
ipcMain.on('network', (e) => { e.returnValue = networkState(); });
// the game's saves in a file too (src/core/Saves.js): written whole beside the old one and then put in its place, so that a PC switched off
// half way leaves the last good one
const savesFile = () => path.join(app.getPath('userData'), 'saves.json');
ipcMain.on('saves', (e) => {
  e.returnValue = null;
  if (!fromOwnGame(e)) return;
  for (const f of [savesFile(), `${savesFile()}.old`]) try { const s = JSON.parse(fs.readFileSync(f, 'utf8')); if (s && Number.isFinite(s.at) && s.data) { e.returnValue = s; return; } } catch { /* none, or cut short */ }
});
ipcMain.on('keep-saves', (e, s) => {
  if (!fromOwnGame(e) || !s || !Number.isFinite(s.at) || typeof s.data !== 'object') return;
  const f = savesFile(), text = JSON.stringify(s);
  if (text.length > 20e6) return;
  try { fs.writeFileSync(`${f}.new`, text); if (fs.existsSync(f)) fs.renameSync(f, `${f}.old`); fs.renameSync(`${f}.new`, f); } catch (err) { console.warn('saves', err); }
});
// a picture from photo mode (F2) into Pictures > TRAILBREAK, a video of the replay (F4) into Videos > TRAILBREAK: known by its first bytes, under the name the
// game gives it and nothing of a path in that, and never over a file that is there
const MEDIA = [['jpg', 'pictures', 'Pictures', (d) => d[0] === 0xff && d[1] === 0xd8], ['mp4', 'videos', 'Videos', (d) => d.toString('latin1', 4, 8) === 'ftyp'], ['webm', 'videos', 'Videos', (d) => d.readUInt32BE(0) === 0x1a45dfa3]];
ipcMain.handle('save-media', async (e, name, bytes) => {
  if (!fromOwnGame(e) || !(bytes instanceof Uint8Array) || bytes.length < 12 || bytes.length > 1e9) return null;
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length), file = path.basename(String(name)).replace(/[^\w.-]+/g, '-').slice(-120), kind = MEDIA.find(([ext, , , is]) => new RegExp(`^\\w.*\\.${ext}$`, 'i').test(file) && is(data));
  if (!kind) return null;
  const dir = path.join(app.getPath(kind[1]), 'TRAILBREAK');
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), data, { flag: 'wx' }); return `${kind[2]} > TRAILBREAK > ${file}`; } catch (err) { console.warn('media', err); return null; }
});
ipcMain.on('invite-base', (e) => { e.returnValue = networkState().inviteBase; });
// the game's own Esc menu hosts for the network, or stops; its lobby opens the "Join a game" window (this PC's game only)
ipcMain.handle('set-hosting', async (e, on) => {
  if (!fromOwnGame(e)) throw new Error('only this PC\'s own game can do that');
  await hostOnNetwork(!!on, { quiet: true });
  return networkState();
});
ipcMain.on('join-game', (e) => { if (fromOwnGame(e)) joinGame(); });
// the graphics cards in this PC (their makers' ids, and which one is drawing), for the game to say when the faster one
// isn't (src/game/Quality.js cardAdvice); and Windows' page where a player changes that
async function graphicsCards() {
  try { return ((await app.getGPUInfo('basic')).gpuDevice || []).map((d) => ({ vendor: d.vendorId, device: d.deviceId, active: !!d.active })); } catch { return []; }
}
ipcMain.handle('graphics-cards', graphicsCards);
ipcMain.on('full-screen', (e, on) => { if (fromOwnGame(e) && win && win.isFullScreen() !== !!on) win.setFullScreen(!!on); });
ipcMain.on('is-full-screen', (e) => { e.returnValue = !!win?.isFullScreen(); });
// the bar the page draws (src/ui/WindowBar.js): the colour of Windows' buttons on it, the menu, and the window's own doings
ipcMain.on('bar-colour', (e, colour) => {
  if (!fromOwnGame(e) || !win || !/^#[0-9a-f]{6}$/i.test(colour) || colour === BAR.symbolColor) return;
  BAR.symbolColor = colour;
  try { win.setTitleBarOverlay({ ...BAR }); } catch { /* Windows' own colours, then */ }
});
ipcMain.on('window-menu', (e, x, y) => { if (fromOwnGame(e) && Number.isFinite(x) && Number.isFinite(y)) popMenu(x, y); });
ipcMain.on('window-minimize', (e) => { if (fromOwnGame(e)) win?.minimize(); });
ipcMain.on('window-close', (e) => { if (fromOwnGame(e)) win?.close(); });
ipcMain.handle('display-hz', () => { try { return (win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay()).displayFrequency || 60; } catch { return 60; } });
ipcMain.on('graphics-settings', (e) => { if (fromOwnGame(e) && process.platform === 'win32') shell.openExternal('ms-settings:display-advancedgraphics'); });

// ---------------------------------------------------------------- updates
let updates = null, restart = false, background = null;
/** What the page is told when there is nothing that updates (the game run from its folder). */
const NO_UPDATES = () => ({ version: app.getVersion(), status: 'off', next: null, percent: 0, done: 0, total: 0, speed: 0, why: '', admin: false });

/** Whether this copy is where only an administrator may write: an old installer's "for everyone on this PC". */
function forEveryone() {
  if (process.platform !== 'win32') return false;
  const dir = path.dirname(process.execPath).toLowerCase();
  return ['ProgramFiles', 'ProgramFiles(x86)', 'ProgramW6432'].some((k) => process.env[k] && dir.startsWith(`${process.env[k].toLowerCase()}\\`));
}

/** What the updater does, kept beside the saves (updates.log, Help > Show the update log), the last few hundred lines. */
function updateLog() {
  const file = path.join(app.getPath('userData'), 'updates.log');
  try { if (fs.statSync(file).size > 200e3) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').slice(-60e3)); } catch { /* none yet */ }
  const say = (kind) => (m) => {
    const line = String(m?.stack || m).slice(0, 2000);
    console[kind === 'error' ? 'warn' : 'log'](line);
    if (/^download range|duplicated in blockmap/.test(line)) return;   // (hundreds of them a time)
    try { fs.appendFileSync(file, `${new Date().toISOString()} ${kind} ${line}\n`); } catch { /* not kept */ }
  };
  return { info: say('info'), warn: say('warn'), error: say('error'), debug: () => {} };
}

/** Look for a newer release now and every hour, and download it (updates.js). */
function watchUpdates() {
  if (!app.isPackaged) return;
  let updater;
  try { ({ autoUpdater: updater } = require('electron-updater')); } catch { return; }
  updater.logger = updateLog();
  updater.logger.info(`TRAILBREAK ${app.getVersion()} started`);
  let was = '';
  updates = new Updates({
    updater, version: app.getVersion(), admin: forEveryone(),
    changed: (u) => {
      win?.webContents.send('updates', u);
      if (u.status !== was) { was = u.status; if (u.status === 'failed') updater.logger.warn(`the update failed: ${u.why}`); buildMenu(); }
      inBackground(u);
    },
  });
  updates.check();
}

/** Help > Check for updates: the answer in a window. */
async function checkForUpdatesNow() {
  if (!updates) return;
  const u = await updates.check(), show = (type, message, detail = '') => dialog.showMessageBox(win, { type, title: 'TRAILBREAK', message, detail });
  if (u.status === 'ready') show('info', `TRAILBREAK ${u.next} is ready`, 'It installs when you close the game, or now with Game > Restart and update.');
  else if (u.status === 'downloading') show('info', `TRAILBREAK ${u.next} is downloading`, 'The home page and the Esc menu show how far it is. You can close the game: it finishes by itself.');
  else if (u.status === 'failed') show('warning', 'Could not get the update', `The reason: ${u.why}. It tries again by itself in a few minutes.`);
  else if (u.status === 'newest') show('info', `This is the newest TRAILBREAK (${u.version})`);
  else show('info', 'Still looking for a newer TRAILBREAK', 'The home page and the Esc menu say what it finds.');
}

/** Close, install and open again. */
function restartToUpdate() {
  if (updates?.state.status !== 'ready') return;
  restart = true;
  app.quit();
}

// ---------------------------------------------------------------- closed while an update downloads
/** Stay, with no window, until the update that is downloading is done. @returns whether there is one to stay for */
function finishInBackground() {
  if (background) return true;
  if (!updates?.busy) return false;
  background = { failures: updates.failures, tray: null, limit: setTimeout(() => app.quit(), 3 * 3600e3) };
  stopServer();
  try {
    const tray = background.tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 }));
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open TRAILBREAK', click: () => openGame() }, { label: 'Stop the update and quit', click: () => app.quit() }]));
    tray.on('click', () => openGame());
  } catch { /* no place for an icon: it finishes all the same */ }
  if (updates.state.status === 'downloading') say(`TRAILBREAK ${updates.state.next} is still downloading`, 'It finishes by itself, then installs. You don\'t need to keep the game open.');
  inBackground(updates.state);
  return true;
}

function say(title, body) { try { if (Notification.isSupported()) new Notification({ title, body, icon: ICON, silent: true }).show(); } catch { /* not told */ } }

/** With no window open: how the update stands, and the end of it. */
function inBackground(u) {
  if (!background) return;
  background.tray?.setToolTip(u.status === 'downloading' ? `TRAILBREAK ${u.next}: ${Math.round(u.percent)}% downloaded` : 'TRAILBREAK: getting an update');
  // (it installs, or there is nothing newer, or the internet is gone for good: a few tries are enough)
  if (u.status === 'ready' || u.status === 'newest' || updates.failures - background.failures >= 3) setImmediate(() => { if (background) app.quit(); });
}

function leaveBackground() {
  if (!background) return;
  clearTimeout(background.limit); background.tray?.destroy(); background = null;
}

// ---------------------------------------------------------------- the menu (on the page's bar, and Alt: popMenu; no letter shortcuts)
function buildMenu() {
  const template = [
    {
      label: 'Game',
      submenu: [
        ...(updates?.state.status === 'ready' ? [{ label: `Restart and update to ${updates.state.next}`, click: () => restartToUpdate() }, { type: 'separator' }] : []),
        { label: 'Play on this PC', type: 'radio', checked: !joined, click: () => playOwn() },
        { label: 'Full screen', accelerator: 'F11', click: () => win?.setFullScreen(!win.isFullScreen()) },
        { label: 'Reload the game', click: () => win?.webContents.reloadIgnoringCache() },
        { type: 'separator' },
        // (as the window's own X: an update that is downloading is finished)
        { label: 'Quit TRAILBREAK', click: () => { if (win) win.close(); else app.quit(); } },
      ],
    },
    {
      label: 'Multiplayer',
      submenu: [
        { label: 'Host a game on this network', type: 'checkbox', checked: hosting, click: (item) => hostOnNetwork(item.checked) },
        { label: 'Join a game…', click: () => joinGame() },
        { label: 'Back to my own game', enabled: !!joined, click: () => playOwn() },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Controls and how it plays (README)', click: () => shell.openPath(path.join(GAME, 'README.md')) },
        { label: 'Credits and licences', click: () => shell.openPath(path.join(GAME, 'public', 'assets', 'trucks', 'CREDITS.md')) },
        { type: 'separator' },
        { label: 'Check for updates', enabled: !!updates, click: () => checkForUpdatesNow() },
        { label: 'Show the update log', enabled: !!updates, click: () => shell.openPath(path.join(app.getPath('userData'), 'updates.log')) },
        { label: 'Show the graphics log', click: () => { glog('looked at'); shell.openPath(graphicsLog()); } },
        { label: `TRAILBREAK ${app.getVersion()}`, enabled: false },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// the page shows the update and asks for it (this PC's own game only)
ipcMain.on('updates', (e) => { e.returnValue = updates?.state || NO_UPDATES(); });
ipcMain.on('check-updates', (e) => { if (fromOwnGame(e)) updates?.check(); });
ipcMain.on('install-update', (e) => { if (fromOwnGame(e)) restartToUpdate(); });

// ---------------------------------------------------------------- start and stop
/** The game's window, and the game in it (also when it is opened again while an update downloads behind a closed one). */
async function openGame() {
  leaveBackground();
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); return; }
  buildMenu();
  createWindow();
  win.loadURL(`data:text/html,${encodeURIComponent('<body style="-webkit-app-region:drag;user-select:none;margin:0;background:#0b0f14;color:#ff7a1a;font:600 22px system-ui;display:grid;place-items:center;height:100vh">TRAILBREAK</body>')}`);
  try {
    await startServer(!!readSettings().host);
  } catch (e) {
    dialog.showErrorBox('TRAILBREAK', `The game could not start: ${e.message || e}`);
    if (win) win.close(); else app.quit();   // (closed, not quit: an update on its way is what may mend it)
    return;
  }
  joined = null;
  load(localUrl());
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (app.isReady()) openGame(); });
  app.whenReady().then(async () => {
    nativeTheme.themeSource = 'dark';   // (the menu and the messages, as dark as the game)
    // (looked for beside the game's own start, not after it: a game that will not start can still be mended by an update)
    const open = openGame();
    graphicsCards().then((c) => glog(`started: ${c.map((g) => `${g.vendor.toString(16)}:${g.device.toString(16)}${g.active ? ' (active)' : ''}`).join(', ') || 'no graphics card named'}`)).catch(() => {});
    watchUpdates();
    buildMenu();
    await open;
  });
  app.on('before-quit', () => { quitting = true; stopServer(); });
  app.on('window-all-closed', () => { if (!finishInBackground()) app.quit(); });
  // the last thing it does: the update that is ready installs, in the open if the player has just closed the game
  app.on('quit', (_e, code) => { if (code === 0) updates?.install({ run: restart, silent: !!background }); });
}
