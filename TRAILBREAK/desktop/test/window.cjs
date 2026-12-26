// The Windows app's window, looked at from outside: it opens over the whole screen, stands in a window with a bar in the
// game's colours when asked, remembers which, and a drag on its pages marks nothing. Pictures of the screen itself, as
// Windows' own buttons and menus are in none that the page can take.
//
//   node test/window.cjs <folder for the pictures> [<path to an installed TRAILBREAK.exe>]
//
// (without the .exe, the app as it is in this folder: npm ci first. On Linux: under xvfb-run, with ImageMagick's import.)
'use strict';
const { _electron } = require('playwright-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const [shots = 'window', exe] = process.argv.slice(2);
const t0 = Date.now(), wait = (s) => new Promise((r) => { setTimeout(r, s * 1000); });
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, ...a);
const check = (ok, what) => { if (!ok) throw new Error(what); log('ok:', what); };

/** A picture of the whole screen. */
function snap(name) {
  const file = path.resolve(shots, `${name}.png`);
  try {
    if (process.platform !== 'win32') execFileSync('import', ['-window', 'root', file]);
    else {
      execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $b = [Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [Drawing.Point]::Empty, $b.Size); $i.Save('${file}')`]);
    }
    log('picture', name);
  } catch (e) { log(`no picture ${name}: ${String(e.message).split('\n')[0]}`); }
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'trailbreak-window-'));
  const start = async () => {
    const app = await _electron.launch({
      executablePath: exe || require('electron'), timeout: 180000,
      // (on Windows the window put together without the graphics card, which a runner has none of: a copy of the screen
      // held nothing of it otherwise)
      args: [...(process.platform === 'linux' ? ['--no-sandbox'] : ['--disable-gpu-compositing']), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${data}`, ...(exe ? [] : [path.join(__dirname, '..')])],
    });
    const win = await app.firstWindow({ timeout: 180000 });
    win.setDefaultTimeout(120000);
    await win.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\//);
    await win.waitForSelector('#go', { state: 'visible' });
    const state = () => app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; return { full: b.isFullScreen(), max: b.isMaximized(), seen: b.isVisible() }; });
    const page = () => win.evaluate(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, right: r.right }; }, o = navigator.windowControlsOverlay, a = o?.getTitlebarAreaRect();
      return { full: document.documentElement.classList.contains('win-full'), bar: getComputedStyle(document.getElementById('win-bar')).display !== 'none', corner: getComputedStyle(document.querySelector('.win-ctl')).display !== 'none', lobby: box(document.getElementById('lobby')), h: innerHeight, w: innerWidth, buttons: !!o?.visible, free: a ? a.x + a.width : 0, fullButton: box(document.querySelector('#win-bar .wb-full')).right };
    });
    /** Until it stands as asked (a slow computer's window takes a moment). */
    const until = async (f) => { for (let i = 0; i < 60; i++) { if (await f()) return true; await wait(0.5); } return false; };
    return { app, win, state, page, until };
  };

  // the first time: over the whole screen
  let { app, win, state, page, until } = await start();
  check(await until(async () => (await state()).seen && (await page()).full), 'opens over the whole screen');
  let s = await state(), p = await page();
  check(s.full && !p.bar && p.corner && p.lobby.top === 0 && p.lobby.bottom === p.h, `the page fills it, its own buttons in the corner (${JSON.stringify(s)})`);
  await wait(6); snap('1-full-screen');

  // dragged across: nothing marked, nothing picked up
  const drag = async (x0, y0, x1, y1) => {
    await win.mouse.move(x0 * p.w, y0 * p.h); await win.mouse.down();
    for (let i = 1; i <= 8; i++) await win.mouse.move((x0 + (x1 - x0) * i / 8) * p.w, (y0 + (y1 - y0) * i / 8) * p.h);
    const n = await win.evaluate(() => getSelection().toString().length);
    await win.mouse.up(); return n;
  };
  const marked = [await drag(0.04, 0.2, 0.75, 0.8), await drag(0.3, 0.75, 0.6, 0.12), await drag(0.5, 0.97, 0.05, 0.3)];
  await win.keyboard.press('Control+a'); marked.push(await win.evaluate(() => getSelection().toString().length));
  check(marked.every((n) => n === 0), `a drag marks nothing, nor does Ctrl+A (${marked})`);
  await win.fill('#name', 'Test driver'); await win.focus('#name'); await win.keyboard.press('Control+a');
  check(await win.evaluate(() => { const i = document.getElementById('name'); return i.selectionEnd - i.selectionStart === 11; }), 'what is typed can still be marked');

  // in a window: its bar, and Windows' buttons on it
  await win.click('.win-ctl .wb-window');
  check(await until(async () => { const q = await page(); return q.bar && !q.full && (await state()).max; }), 'in a window, as large as the screen has room for');
  p = await page();
  check(p.lobby.top === 34 && Math.abs(p.lobby.bottom - p.h) < 1, `the page below the bar (${JSON.stringify(p.lobby)} of ${p.h})`);
  check(p.buttons && p.free > 0 && p.fullButton <= p.free + 1, `the window's own buttons on it, clear of the page's (${p.fullButton} of ${p.free}, ${p.w} wide)`);
  await wait(1); snap('2-window');
  await win.evaluate(() => { document.documentElement.dataset.world = 'frost'; }); await wait(1.5); snap('3-window-in-the-snow');
  // (a menu holds the app while it is open: closed from inside after a while, or, on Windows, when the window is next pressed)
  await app.evaluate(({ Menu }) => { setTimeout(() => Menu.getApplicationMenu().closePopup(), 9000); });
  win.click('#win-bar .wb-menu').catch(() => {}); await wait(5); snap('4-menu'); await wait(6);
  await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.unmaximize(); b.setSize(1000, 600); b.center(); }); await wait(2); snap('5-small-window');
  await app.close();

  // the next time: as it was left
  ({ app, win, state, page, until } = await start());
  check(await until(async () => (await state()).seen && (await page()).bar) && !(await state()).full, 'left in a window, it opens in one');
  await win.click('#win-bar .wb-full');
  check(await until(async () => (await state()).full && (await page()).full), 'and over the whole screen again from the bar');
  s = await win.evaluate(() => JSON.parse(localStorage.getItem('trailbreak.settings')).fullscreen);
  check(s === true && JSON.parse(fs.readFileSync(path.join(data, 'desktop-settings.json'), 'utf8')).fullscreen === true, 'which it remembers');
  await wait(1); snap('6-full-screen-again');
  // closed with its own button
  const gone = new Promise((r) => { app.on('close', r); });
  win.click('.win-ctl .wb-close').catch(() => {});
  check(await Promise.race([gone.then(() => true), wait(30).then(() => false)]), 'its own close button closes it');
  log('passed');
}
main().then(() => process.exit(0), (e) => { snap('failed'); console.error(`FAILED after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${e.message}`); process.exit(1); });
