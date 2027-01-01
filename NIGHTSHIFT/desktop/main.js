// VETTA for Windows: the game in its own window, whole on this PC. The page and everything it asks for come from the
// folder it's installed in (files.js) under an address of its own, vetta://game/: no server, no port, nothing for a
// firewall to ask about, and always the same address, so the saves and settings, which the page keeps by address, are there
// each time. Anything that would go out to the internet is refused: it plays the same with none.
//
// The window is the whole screen unless told otherwise (F11, Esc > Toggle fullscreen, Settings > Gameplay): the window's own
// kind, not the browser's, which Esc leaves, and Esc is the game's menu. No menu shortcuts: Ctrl+W must not close it.
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const files = require('./files');
const { spawn } = require('child_process');
const { Updates } = require('./update');

/** Where the game's files are: next to the app once installed (resources/game), the repository's when run from it. */
const GAME = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, '..');
const HOME = 'vetta://game/';
let win = null;

// a laptop with two graphics chips runs the game on the faster one, and an old driver on Chromium's list of troubled ones
// is used all the same (the alternative is drawing on the processor: a few frames a second)
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (process.platform === 'win32') app.setAppUserModelId('app.vetta.game');
protocol.registerSchemesAsPrivileged([{ scheme: 'vetta', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);

// how the window was left
const kept = () => path.join(app.getPath('userData'), 'window.json');
const look = () => { try { return JSON.parse(fs.readFileSync(kept(), 'utf8')); } catch { return { full: true }; } };
const keep = (w) => { try { fs.mkdirSync(path.dirname(kept()), { recursive: true }); fs.writeFileSync(kept(), JSON.stringify(w)); } catch { /* the next start is as the first */ } };

function open() {
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 800, minHeight: 450, show: false, backgroundColor: '#07090d', title: 'VETTA', icon: path.join(__dirname, 'build', 'icon.png'), fullscreen: look().full !== false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required', spellcheck: false },
  });
  if (look().full === false) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('page-title-updated', (e) => e.preventDefault());
  for (const [e, on] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(e, () => keep({ full: on }));
  // (the game's own pages stay here - the controller test in a window of its own; an author's page opens in the browser)
  const ours = (url) => url.startsWith(HOME);
  win.webContents.setWindowOpenHandler(({ url }) => { if (ours(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 1000, height: 760, fullscreen: false, autoHideMenuBar: true, title: 'VETTA', webPreferences: { preload: undefined } } }; if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!ours(url)) e.preventDefault(); });
  win.webContents.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit') return;
    const again = dialog.showMessageBoxSync(win, { type: 'error', title: 'VETTA', message: 'The game stopped', detail: `${d.reason === 'oom' ? 'It ran out of memory. A lower quality (Settings > Graphics) needs less.' : `Windows or the graphics driver ended it (${d.reason}).`}\n\nYour progress is saved as you play.`, buttons: ['Start again', 'Close'] }) === 0;
    if (again) win.loadURL(HOME); else app.quit();
  });
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}

// what the page may ask (preload.js), and only the game's own page
const from = (e) => { const w = BrowserWindow.fromWebContents(e.sender); return w && w === win && (e.senderFrame?.url || '').startsWith(HOME) ? w : null; };
ipcMain.on('quit', (e) => { if (from(e)) app.quit(); });
ipcMain.on('full-screen', (e, on) => { const w = from(e); if (w && w.isFullScreen() !== !!on) w.setFullScreen(!!on); });
ipcMain.on('is-full-screen', (e) => { e.returnValue = !!from(e)?.isFullScreen(); });
ipcMain.on('version', (e) => { e.returnValue = app.getVersion(); });
// the game's log: a file for each time it's played, in Documents/VETTA/logs, where the player finds it (and can give it to whoever puts the faults right). The newest fifteen are kept; 60 MB at the most each
let logFile = null, logSize = 0, logDead = false;
const logDir = () => path.join(process.env.VETTA_LOGS || path.join(app.getPath('documents'), 'VETTA', 'logs'));
function logTo() {
  if (logFile || logDead) return logFile; const d = logDir(); fs.mkdirSync(d, { recursive: true });
  for (const f of fs.readdirSync(d).filter((n) => /^vetta-\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.jsonl$/.test(n)).sort().slice(0, -14)) fs.rmSync(path.join(d, f), { force: true });
  return (logFile = path.join(d, `vetta-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jsonl`));
}
ipcMain.on('log-write', (e, s) => { if (!from(e) || typeof s !== 'string' || s.length > 8e6 || logSize > 60e6 || logDead) return; try { const f = logTo(); logSize += s.length; fs.appendFile(f, s, (err) => { if (err) logDead = true; }); } catch { logDead = true; } });
ipcMain.on('log-open', (e) => { if (!from(e)) return; try { const f = logTo(); if (f && fs.existsSync(f)) shell.showItemInFolder(f); else shell.openPath(logDir()); } catch { /* no such folder, and none to be made */ } });
// a newer version (update.js). It has a session of its own to ask by, and what it can be told to do is only this
let updates = null;
const updater = () => (updates ||= new Updates({
  have: app.getVersion(), dir: path.join(app.getPath('temp'), 'VETTA-update'), tell: (s) => { if (win && !win.isDestroyed()) win.webContents.send('update', s); },
  fetch: (url, o) => session.fromPartition('vetta-update', { cache: false }).fetch(url, o),
  // (quietly, into the folder it's in, and the game started again when it's done; it waits for this one to close)
  run: (file) => { if (!app.isPackaged || process.platform !== 'win32') throw new Error('not installed'); spawn(file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref(); setTimeout(() => app.quit(), 700); },
}));
for (const k of ['check', 'get', 'cancel', 'install']) ipcMain.handle(`update-${k}`, async (e) => { if (!from(e)) return null; const u = updater(); await u[k](); return u.state; });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  // (started twice: the one that's running comes to the front)
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    if (!fs.existsSync(path.join(GAME, 'public', 'index.html'))) { dialog.showErrorBox('VETTA', `The game's files are missing from\n${GAME}\n\nInstall it again.`); app.quit(); return; }
    const S = session.defaultSession;
    protocol.handle('vetta', files(GAME, { serverName: 'VETTA', version: app.getVersion(), https: false, multiplayer: { enabled: false } }));
    S.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_d, done) => done({ cancel: true }));
    const MAY = new Set(['pointerLock', 'fullscreen', 'keyboardLock', 'screen-wake-lock']);
    S.setPermissionRequestHandler((_w, what, done) => done(MAY.has(what))); S.setPermissionCheckHandler((_w, what) => MAY.has(what));
    open(); if (app.isPackaged) updater().tidy();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => session.defaultSession?.flushStorageData());
}
