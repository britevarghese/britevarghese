// The Windows app updating itself, every way a player may go about it, on a small build of it and a pretend release server
// (.github/workflows/trailbreak-updater.yml): node test/selfupdate.cjs <old setup.exe> <new setup.exe> <folder for pictures>
//
//   restart   "Restart and update": the installer shows its progress, asks for nothing, and the game opens again
//   close     closed with an update ready: the same, and the game stays closed
//   midway    closed while it downloads: no window, still there, it finishes, installs and is gone
//
// (playwright-core, installed by the workflow for this alone, drives the app.)
'use strict';
const { _electron } = require('playwright-core');
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto'), fs = require('fs'), http = require('http'), path = require('path');

const [oldSetup, newSetup, pics] = process.argv.slice(2);
const dir = path.join(process.env.LOCALAPPDATA, 'Programs', 'TRAILBREAK'), exe = path.join(dir, 'TRAILBREAK.exe');
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, ...a), wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const check = (ok, what) => { if (!ok) throw new Error(what); log('ok:', what); };
const ps = (script) => { const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8' }); return (r.stdout || '').trim(); };
const version = () => ps(`(Get-Item '${exe}' -ErrorAction SilentlyContinue).VersionInfo.ProductVersion`);
const running = () => Number(ps(`@(Get-Process TRAILBREAK -ErrorAction SilentlyContinue).Count`));
const setups = () => ps(`Get-Process | Where-Object { $_.Path -like '*trailbreak-desktop-updater*' } | ForEach-Object { "$($_.Id) '$($_.MainWindowTitle)'" }`);
const picture = (name) => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[Windows.Forms.SystemInformation]::VirtualScreen; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size); $i.Save('${path.join(pics, `${name}.png`)}')`);
const v = (f) => /(\d+\.\d+\.\d+)\.exe$/.exec(f)[1], OLD = v(oldSetup), NEW = v(newSetup);

/** The release server: the new setup, at so many MB a second. */
let rate = 1000;
const body = fs.readFileSync(newSetup), sha = crypto.createHash('sha512').update(body).digest('base64');
const feed = http.createServer((q, r) => {
  if (q.url.startsWith('/latest.yml')) { r.end(`version: ${NEW}\nfiles:\n  - url: ${path.basename(newSetup)}\n    sha512: ${sha}\n    size: ${body.length}\npath: ${path.basename(newSetup)}\nsha512: ${sha}\nreleaseDate: '2026-01-01T00:00:00.000Z'\n`); return; }
  if (!q.url.endsWith('.exe')) { r.statusCode = 404; r.end(); return; }
  r.setHeader('content-length', body.length); let at = 0;
  const t = setInterval(() => { if (r.destroyed) { clearInterval(t); return; } const n = Math.round(rate * 1048576 / 10); r.write(body.subarray(at, at + n)); at += n; if (at >= body.length) { clearInterval(t); r.end(); } }, 100);
});

/** The old game, freshly installed and open, with its update coming from here. */
async function open() {
  execFileSync(oldSetup, ['/S']);
  for (let i = 0; i < 60 && version() !== OLD; i++) await wait(1000);
  fs.rmSync(path.join(process.env.LOCALAPPDATA, 'trailbreak-desktop-updater', 'pending'), { recursive: true, force: true });
  fs.writeFileSync(path.join(dir, 'resources', 'app-update.yml'), 'provider: generic\nurl: http://127.0.0.1:47999/\nupdaterCacheDirName: trailbreak-desktop-updater\n');
  const app = await _electron.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], timeout: 120000 });
  for (const s of [app.process().stdout, app.process().stderr]) s?.on('data', (d) => { for (const l of String(d).split(/\r?\n/)) if (/update|install/i.test(l)) log('  app:', l.slice(0, 200)); });
  const win = await app.firstWindow({ timeout: 120000 }); await win.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\//, { timeout: 120000 });
  const says = (re) => win.waitForFunction((t) => new RegExp(t).test(document.getElementById('update')?.innerText || ''), re, { timeout: 120000, polling: 200 });
  return { app, win, says, card: () => win.evaluate(() => document.getElementById('update').innerText.replace(/\s+/g, ' ')) };
}
const close = (app) => app.evaluate(({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows()[0].close(), 50); });
/** Wait for the new version in place and its setup gone; a picture of the screen each second on the way. */
async function installed(name) {
  let seen = '';
  for (let i = 0; i < 90; i++) {
    const s = setups(); if (s && !seen.includes(s)) { seen += ` ${s}`; log('  setup:', s); }
    if (s && i < 12) picture(`${name}-${i}`);
    if (!s && version() === NEW) return seen;
    await wait(500);
  }
  picture(`${name}-stuck`); throw new Error(`${name}: still ${version()}, setup running: ${setups() || 'no'}`);
}

(async () => {
  fs.mkdirSync(pics, { recursive: true }); await new Promise((r) => { feed.listen(47999, '127.0.0.1', r); });
  {
    log(`restart: ${OLD} to ${NEW}`); rate = 1000;
    const { win, says, card } = await open(); await says('has downloaded'); log('  it says:', await card()); picture('restart-ready');
    win.evaluate(() => document.querySelector('#update button').click()).catch(() => {});
    const seen = await installed('restart'); check(/Setup/.test(seen), 'the installer showed itself');
    for (let i = 0; i < 40 && !running(); i++) await wait(500);
    check(running() > 0, `the game is ${NEW}, and open again`); await wait(4000); picture('restart-again');
    ps('Stop-Process -Name TRAILBREAK -Force'); await wait(2000);
  }
  {
    log('close, with one ready');
    const { app, says } = await open(); await says('has downloaded'); await close(app);
    await installed('close'); await wait(3000); check(!running(), `the game is ${NEW}, and stays closed`);
  }
  {
    log('close, midway'); rate = Math.max(2, body.length / 1048576 / 12);
    const { app, says, card } = await open(); await says('\\d+%'); log('  it says:', await card()); await close(app); await wait(1500);
    check(running() > 0 && version() === OLD, 'the game stays to finish its download'); picture('midway');
    for (let i = 0; i < 90 && version() !== NEW; i++) await wait(500);
    for (let i = 0; i < 60 && setups(); i++) await wait(500);
    check(version() === NEW, `it finished, and the game is ${NEW}`); await wait(2000); check(!running(), 'and it is gone');
  }
  log('passed'); process.exit(0);
})().catch((e) => { try { picture('failed'); } catch { /* none */ } console.error(`FAILED after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${e.message}`); process.exit(1); });
