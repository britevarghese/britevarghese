// The installed TRAILBREAK for Windows, started as a player starts it: its window loads the game from its own server
// (127.0.0.1), the menu and the page's bridge are there, the updater reads this repository's latest release, and the
// lobby and, with the internet then cut off, a drive in a room work as joining a friend's game does (the page naming the server to play on). The build workflow (.github/workflows/trailbreak-windows.yml) runs it
// on a Windows runner against the freshly installed game, and publishes the release only if it passes.
//
//   node test/smoke.cjs <path to the installed TRAILBREAK.exe> <folder for the screenshots>
//
// (SMOKE_NO_UPDATES=1 leaves out the updater's check, for a build on another system: it updates only on Windows.)
//
// (playwright-core, installed by the workflow for this alone, drives the app; the runner has no graphics card, so the
// game draws in software: SwiftShader, which Chromium only uses for WebGL when asked to.)
'use strict';
const { _electron } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [exe, shots = 'smoke'] = process.argv.slice(2);
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, ...a);
const check = (ok, what) => { if (!ok) throw new Error(what); log('ok:', what); };
// (a picture for whoever looks at the run, not a check: drawn in software a frame can take a while)
const shoot = (win, name) => win.screenshot({ path: path.join(shots, name), timeout: 300000 }).then(() => log('screenshot', name), (e) => log(`no screenshot ${name}: ${e.message.split('\n')[0]}`));

const RULE = 'TRAILBREAK smoke test: no internet';
const firewall = (...a) => { try { execFileSync('netsh', ['advfirewall', ...a], { stdio: 'pipe' }); return true; } catch (e) { log('firewall:', String(e.stdout || e.message).trim().split('\n')[0]); return false; } };

(async () => {
  if (!exe || !fs.existsSync(exe)) throw new Error(`no TRAILBREAK.exe at ${exe}`);
  fs.mkdirSync(shots, { recursive: true });
  const app = await _electron.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])], timeout: 180000 });
  const errors = [];
  try {
    const win = await app.firstWindow({ timeout: 180000 });
    win.on('pageerror', (e) => errors.push(e.message));
    // (whatever the page asks for from anywhere but this PC)
    const outside = new Set();
    win.on('request', (r) => { try { const u = new URL(r.url()); if (/^(https?|wss?):$/.test(u.protocol) && u.hostname !== '127.0.0.1') outside.add(u.origin); } catch { /* not an address */ } });
    win.on('console', (m) => { if (m.type() === 'error') log('console error:', m.text().slice(0, 300)); });

    // the game, from the app's own server
    await win.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\//, { timeout: 180000 });
    log('loaded', win.url());
    const info = await app.evaluate(({ app, Menu }) => ({
      version: app.getVersion(), packaged: app.isPackaged, gpuSwitch: app.commandLine.hasSwitch('force_high_performance_gpu'), watchdog: !app.commandLine.hasSwitch('disable-gpu-watchdog'),
      menu: Menu.getApplicationMenu().items.map((m) => [m.label, m.submenu.items.filter((i) => i.type !== 'separator').map((i) => [i.label, i.enabled])]),
    }));
    log('app', JSON.stringify(info));
    check(info.packaged, 'runs as the installed app');
    check(info.gpuSwitch, 'asks for the faster graphics chip');
    check(!info.watchdog, 'building shaders for the first time is not taken for a hung graphics card');
    const help = info.menu.find(([label]) => label === 'Help');
    check(help && help[1].some(([label, on]) => label === 'Check for updates' && on), 'the updater is loaded (Help > Check for updates)');
    const bridge = await win.evaluate(() => window.trailbreakDesktop && Object.keys(window.trailbreakDesktop));
    check(bridge && ['inviteBase', 'onUpdates', 'answerJoin', 'network', 'setHosting', 'join', 'graphicsCards', 'graphicsSettings', 'displayHz', 'fullScreen', 'onFullScreen', 'barColour', 'windowMenu', 'minimize', 'quit'].every((k) => bridge.includes(k)), `the page's desktop bridge (${bridge})`);
    const lan = await win.evaluate(() => window.trailbreakDesktop.network());
    check(lan && lan.hosting === false && lan.joined === null, `on this PC alone to start with (${JSON.stringify(lan)})`);

    // it opens over the whole screen (desktop/test/window.cjs looks at its window closer)
    const wide = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    check(await wide(), 'it opens over the whole screen');

    // the updater reads the latest release (latest.yml) as the installed game does
    if (!process.env.SMOKE_NO_UPDATES) {
      const upd = await app.evaluate(async () => {
        const { autoUpdater } = process.mainModule.require('electron-updater');
        autoUpdater.autoDownload = false;
        const r = await autoUpdater.checkForUpdates();
        return { current: String(autoUpdater.currentVersion), latest: r?.updateInfo?.version, available: r?.isUpdateAvailable };
      });
      log('updates', JSON.stringify(upd));
      check(/^\d+\.\d+\.\d+$/.test(upd.latest || ''), `reads the latest release (${upd.latest})`);
    }

    // and from here on it has no internet: Windows' own firewall lets nothing of the game's out (this PC's own address is
    // no network, and stays), or, where the firewall is off, its requests go to a proxy that is not there
    const reached = () => app.evaluate(async ({ net }) => { try { await net.fetch('https://github.com/', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(15000) }); return true; } catch { return false; } });
    let cut = 'the firewall';
    if (process.platform === 'win32') { firewall('set', 'allprofiles', 'state', 'on'); firewall('firewall', 'add', 'rule', `name=${RULE}`, 'dir=out', 'action=block', `program=${path.resolve(exe)}`, 'enable=yes'); }
    if (await reached()) { cut = 'a dead proxy'; await app.evaluate(({ session }) => session.defaultSession.setProxy({ proxyRules: 'http://127.0.0.1:9', proxyBypassRules: '127.0.0.1' })); await app.evaluate(({ session }) => session.defaultSession.closeAllConnections()); }
    check(!(await reached()), `the internet is cut off for the rest of the test (${cut})`);

    // the lobby (low graphics: it draws in software here), then a drive in a room, played as a friend's game is: the page
    // names the server to play on (?server=, here the app's own), as Join a friend's game does
    await win.evaluate(() => localStorage.setItem('trailbreak.settings', JSON.stringify({ name: 'Smoke test', map: 'wilds', truck: 'thar', hour: 15, weather: 'clear', fullscreen: false, quality: 'low', autoQuality: false, sound: false })));
    const own = new URL(win.url());
    await win.goto(`${own.origin}/?room=SMKTST&map=wilds&server=${encodeURIComponent(`ws://127.0.0.1:${own.port}`)}`);
    await win.waitForSelector('#joining', { state: 'visible', timeout: 180000 });
    log('lobby up');
    const joining = await win.evaluate(() => document.getElementById('joining').textContent.replace(/\s+/g, ' ').trim());
    check(joining.includes(`127.0.0.1:${own.port}`), `the lobby says whose game it joins (${joining})`);
    check((await win.evaluate(() => document.getElementById('room').value)) === 'SMKTST', 'the room from the link');
    await win.waitForFunction(() => document.documentElement.classList.contains('win-bar'), null, { timeout: 60000 });
    check(!(await wide()), 'and in a window, with the game\'s own bar on it, for a player who left it so');
    await shoot(win, 'lobby.png');
    // (drawn in software a frame can take seconds at full size, and the game moves on a frame at a time: the window's
    // smallest size draws a few times quicker)
    await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.unmaximize(); w.setSize(960, 540); });
    await win.evaluate(() => document.getElementById('go').click());
    await win.waitForFunction(() => window.__ready === true && window.game?.net?.connected, null, { timeout: 25 * 60000, polling: 1000 });
    const room = await win.evaluate(() => ({ room: window.game.net.room, url: window.game.net.ws.url }));
    log('driving: the world is built and drawn', JSON.stringify(room));
    check(room.room === 'SMKTST' && room.url === `ws://127.0.0.1:${own.port}/ws`, 'in the room, on the server the page names');
    const at = () => win.evaluate(() => ({ x: window.game.vehicle.pos.x, z: window.game.vehicle.pos.z, kmh: window.game.vehicle.speed * 3.6, frame: window.game.renderer.renderer.info.render.frame }));
    const from = await at();
    await win.evaluate(() => { window.game.input.touch.throttle = 0.6; });
    // (it takes some 110 frames to be under way, and a frame drawn in software took 3 s on one runner and 5 s on another:
    // time enough for the slow ones)
    const moving = await win.waitForFunction(() => window.game.vehicle.speed * 3.6 > 3, null, { timeout: 20 * 60000, polling: 1000 }).then(() => true, () => false);
    await win.evaluate(() => { window.game.input.touch.throttle = 0; });
    const to = await at();
    log(`drew ${to.frame - from.frame} frames while driving`);
    check(moving, `the truck drives (${Math.hypot(to.x - from.x, to.z - from.z).toFixed(1)} m, ${to.kmh.toFixed(0)} km/h)`);
    // full screen, Esc is the pause menu's key and leaves full screen alone (in the browser's kind it left it, and the game
    // never heard of the key); pressed as the window's own input, and undrawn meanwhile: only the menu is asked about
    const full = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    const until = async (f, secs) => { for (let i = 0; i < secs * 2; i++) { if (await f()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };
    const press = (key) => app.evaluate(({ BrowserWindow }, keyCode) => { const w = BrowserWindow.getAllWindows()[0].webContents; for (const type of ['keyDown', 'keyUp']) w.sendInputEvent({ type, keyCode }); }, key);
    const menu = () => win.evaluate(() => !document.getElementById('menu').classList.contains('hidden'));
    await win.evaluate(() => { window.game.noRender = true; window.trailbreakDesktop.fullScreen(true); });
    check(await until(full, 30), 'full screen, as the page asks for it');
    await press('Escape');
    check(await until(menu, 120), 'Esc opens the pause menu');
    check(await full(), 'and it is still full screen');
    await press('Escape');
    check(await until(async () => !(await menu()), 120) && await full(), 'Esc again closes the menu, full screen all the while');
    await win.evaluate(() => { window.trailbreakDesktop.fullScreen(false); window.game.noRender = false; });
    check(await until(async () => !(await full()), 30), 'and out of it again when asked');
    // all of the game is on this PC: its maps read from the disk, none built here, and nothing fetched from elsewhere
    const maps = await win.evaluate(() => ({ from: window.game.maps.from, files: Object.keys(window.game.maps.files).length }));
    check(maps.files === 32, `the maps came with the installer (${maps.files})`);
    check(Object.keys(maps.from).length > 0 && Object.values(maps.from).every((f) => f === 'installed'), `read from the disk, none built here (${JSON.stringify(maps.from)})`);
    check(outside.size === 0, `played with no internet, and nothing asked of it${outside.size ? `: ${[...outside].join(', ')}` : ''}`);
    check(errors.length === 0, `no errors in the page${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
    // (a draw the graphics card refuses raises no error in the page: the truck drives on, over a picture with no land
    // in it. WebGL keeps the first refusal since it was last asked)
    const glError = await win.evaluate(() => window.game.renderer.renderer.getContext().getError());
    check(glError === 0, `the graphics card took every draw (WebGL error ${glError})`);
    await shoot(win, 'driving.png');
  } finally {
    if (process.platform === 'win32') firewall('firewall', 'delete', 'rule', `name=${RULE}`);
    await app.close().catch(() => {});
  }
  log('passed');
})().catch((e) => { console.error(`FAILED after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${e.message}`); process.exit(1); });
