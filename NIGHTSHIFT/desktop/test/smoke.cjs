// The installed VETTA for Windows, played as a player plays it, with the internet out of reach: it starts, everything it
// needs is on this PC, it's driven, a town far off is there, people speak, Esc is the game's menu in full screen, it closes
// from its own menu, and what was saved is there the next time. The workflow (.github/workflows/vetta-windows.yml) runs it on
// a Windows machine on the freshly installed game, and publishes the release only if it passes.
//   node test/smoke.cjs <path to VETTA.exe> <folder for the pictures> [the app's folder: run from the repository]
// (No graphics card there: it's drawn by the processor, slowly.)
'use strict';
const { _electron } = require('playwright-core'), fs = require('fs'), path = require('path');
const [exe, shots = 'smoke', dir] = process.argv.slice(2), t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, ...a), check = (ok, what) => { if (!ok) throw new Error(`not so: ${what}`); log('ok:', what); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, secs) => { for (const end = Date.now() + secs * 1000; Date.now() < end;) { if (await f()) return true; await wait(400); } return false; };
const linux = process.platform === 'linux', logs = path.join(path.resolve(shots), 'logs'), launch = () => _electron.launch({ executablePath: exe, env: { ...process.env, VETTA_LOGS: logs }, args: [...(dir ? [dir] : []), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(linux ? ['--no-sandbox'] : [])], timeout: 180000 });
const outside = new Set(), errors = []; let app, win;
const ready = async () => {check(await until(async () => { if (errors.length) throw new Error(`the page broke: ${errors[0]}`); return win.evaluate(() => window.NIGHTSHIFT?.state.mode === 'menu' && !!window.NIGHTSHIFT.humans?.ready).catch(() => false); }, 12 * 60), 'the menu is up'); };
async function start() {
  app = await launch(); win = await app.firstWindow({ timeout: 180000 }); win.on('pageerror', (e) => errors.push(e.message)); win.on('console', (m) => { if (m.type() === 'error') { log('console error:', m.text().slice(0, 300)); errors.push(m.text().slice(0, 200)); } });
  win.on('request', (r) => { const u = new URL(r.url()); if (!['vetta:', 'data:', 'blob:', 'devtools:'].includes(u.protocol)) outside.add(u.origin); });
  await ready();
}
const shoot = (name) => win.screenshot({ path: path.join(shots, name), timeout: 240000 }).then(() => log('picture', name), (e) => log(`no picture ${name}: ${e.message.split('\n')[0]}`));
const isFull = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()), key = (k) => app.evaluate(({ BrowserWindow }, keyCode) => { const b = BrowserWindow.getAllWindows()[0], w = b.webContents; b.focus(); w.focus(); for (const type of ['keyDown', 'keyUp']) w.sendInputEvent({ type, keyCode }); }, k), mode = () => win.evaluate(() => window.NIGHTSHIFT.state.mode);

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const closed = async (how) => { const p = app.process(); const gone = await until(() => p.exitCode !== null || p.signalCode !== null, 60); if (!gone) await app.close().catch(() => {}); check(gone, how); };
  try {
    await start(); const info = await app.evaluate(({ app }) => ({ name: app.getName(), version: app.getVersion(), packaged: app.isPackaged, saves: app.getPath('userData') })); log(JSON.stringify(info), win.url());
    check(info.name === 'VETTA' && (dir || info.packaged) && win.url().startsWith('vetta://game/'), 'VETTA, with its files from this PC'); check(await win.evaluate(() => isSecureContext && !!window.vettaDesktop && document.querySelector('img.logo')?.naturalWidth > 0), 'the logo is on its menu; wheels and gamepads may be used');
    check(await isFull(), 'the whole screen, to begin with'); await shoot('menu.png');
    // (from here on small and plain: the processor draws it)
    await win.evaluate(() => { const k = 'nightshift.settings', q = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ ...q, version: 2, graphics: { ...q.graphics, quality: 'low', detectedQuality: 'low', resolutionScale: 0.5 } })); location.reload(); }); await wait(1500); await ready();
    // (small and low: the processor draws it)
    await win.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.story.prologueOffered = true; G.play(); }); check(await until(async () => (await mode()) === 'drive', 240), 'PLAY');
    await key('Escape'); check(await until(async () => (await mode()) === 'paused', 60), 'Esc is the pause menu'); check(await isFull(), 'and it stays full screen'); await key('Escape'); check(await until(async () => (await mode()) === 'drive', 60), 'Esc again, and on');
    // driven, by the game's own steps rather than the clock
    const drove = await win.evaluate(async () => { const G = window.NIGHTSHIFT, W = G.world, s0 = { x: G.player.state.x, z: G.player.state.z }; window.__draw = G.rm.render.bind(G.rm); G.rm.render = () => {}; G.rm.renderer.setAnimationLoop(null); const step = async (n) => { for (let i = 0; i < n; i++) { G._update(1 / 30); G.input.endFrame(); if (i % 5 === 0) await new Promise((r) => setTimeout(r, 1)); } }; window.__step = step; await step(120); G.input.update = () => Object.assign(G.input.controls, { throttle: 0.7, brake: 0, steer: 0, handbrake: 0, lookX: 0, lookY: 0 }); await step(180); const s = G.player.state, out = { m: Math.hypot(s.x - s0.x, s.z - s0.z), ground: W.groundKnown(s.x, s.z, 40), cars: G.traffic.cars.length, people: G.peds?.peds?.length }; G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 1, lookX: 0, lookY: 0 }); return out; });
    check(drove.m > 5 && drove.ground, `it drives (${drove.m.toFixed(0)} m; ${drove.cars} cars and ${drove.people} people about)`);
    for (const [town, x, z] of [['Thalassery', 85760, 195628], ['Payyanur', 116603, 234899]]) { const there = await win.evaluate(async ([x, z]) => { const G = window.NIGHTSHIFT; G.player.place(x, z, 0); G.world.prioritize?.([{ x, z }]); for (let i = 0; i < 4000; i++) { await window.__step(1); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 4)); if (i > 60 && G.world.groundKnown(x, z, 60)) { for (let k = 0; k < 90 && !G.world.groundShown(x, z); k++) { await window.__step(1); await new Promise((r) => setTimeout(r, 4)); } return G.world.groundShown(x, z); } } return false; }, [x, z]); check(there, `${town} is on this PC too`); }
    // people speak: a line's sound, read off the disk and made out (whether or not this machine has a loudspeaker)
    const said = await win.evaluate(async () => { const G = window.NIGHTSHIFT, I = await G.voice.load(), v = I.leena, l = Object.values(v.lines)[3], r = await fetch(`/assets/voice/${v.file}`, { headers: { Range: `bytes=${l[0]}-${l[0] + l[1] - 1}` } }), b = await r.arrayBuffer(), a = await new OfflineAudioContext(1, 44100, 44100).decodeAudioData(b.slice(0)), d = a.getChannelData(0); let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); return { voices: Object.keys(I).length, status: r.status, secs: a.duration, top, mic: G.voice.hears }; });
    check(said.status === 206 && said.secs > 0.4 && said.top > 0.05 && said.voices === 28 && !said.mic, `they speak (${said.voices} voices; a line of ${said.secs.toFixed(1)} s)`);
    const talk = await win.evaluate(async () => { const G = window.NIGHTSHIFT; G.talk.open('leena', { call: true }); await window.__step(3); await G.talk.say('സുഖമാണോ?'); await window.__step(5); const L = [...document.querySelectorAll('.talkp-line')].map((e) => e.textContent); G.talk.close(); return L; }); check(talk.length >= 3 && /[\u0d00-\u0d7f]/.test(talk.at(-1)), `and answer: ${talk.at(-1).slice(0, 80)}`);
    await win.evaluate(() => { window.NIGHTSHIFT.rm.render = window.__draw; }); await win.evaluate(() => { const G = window.NIGHTSHIFT; G.voice.hush(); G.rm.render(G.scene, G.camera, 1 / 30); }); await shoot('kerala.png');
    // the game's log is on the disk, a line for each thing, and what one marks with F8 in it
    await win.evaluate(() => { const G = window.NIGHTSHIFT; G.log.mark(); G.log.flush(); }); const written = () => { try { return fs.readdirSync(logs).filter((n) => /^vetta-.*\.jsonl$/.test(n)).map((n) => fs.readFileSync(path.join(logs, n), 'utf8')).join(''); } catch { return ''; } }; check(await until(async () => written().split('\n').length > 3, 30), 'its log is written'); { const L = written().trim().split('\n'); let bad = 0; for (const l of L) try { JSON.parse(l); } catch { bad++; } check(!bad, `and every one of its ${L.length} lines can be read`); }
    // nothing gets out, even asked to; its own files and no others
    const out = await win.evaluate(async () => { const no = (u) => fetch(u, { mode: 'no-cors' }).then(() => 'reached', () => 'refused'); return { net: await no('https://example.com/'), up: (await fetch('/..%2f..%2fpackage.json')).status, src: (await fetch('/src/main.js')).status }; }); outside.delete('https://example.com'); check(out.net === 'refused' && out.up !== 200 && out.src === 200, `it can't reach the internet, nor files that aren't the game's (${out.up})`); check(outside.size === 0, `and never tried${outside.size ? `: ${[...outside]}` : ''}`);
    // (a newer version: asked for, it says it can't be reached, or that this is the newest; never an error, and the page itself still can't get out)
    const up = await win.evaluate(() => window.vettaDesktop.update.check()); check(['failed', 'newest', 'found'].includes(up.at), `looking for updates: ${up.at}${up.why ? ', ' + up.why : ''}`);
    await win.evaluate(() => { const G = window.NIGHTSHIFT; G.save.data.cash = 123456; G.save.save(); G.toggleFullscreen(); }); check(await until(async () => !(await isFull()), 30), 'F11: a window');
    check(errors.filter((e) => !/example\.com|ERR_BLOCKED|403|Failed to load resource/.test(e)).length === 0, `no errors${errors.length ? ` but the ones asked for: ${errors.slice(0, 3).join(' | ')}` : ''}`);
    await win.evaluate(() => { const G = window.NIGHTSHIFT; G.toMainMenu(); G.ui.showExit(); [...document.querySelectorAll('.menu-item')].find((b) => /Quit/i.test(b.textContent)).click(); }).catch(() => {}); await closed('QUIT TO WINDOWS closes it');
    errors.length = 0; await start(); const back = await win.evaluate(() => window.NIGHTSHIFT.save.data.cash); check(back === 123456, `started again: the money's still there (${back})`); check(!(await isFull()), 'and in a window, as it was left'); await win.evaluate(() => window.vettaDesktop.quit()).catch(() => {}); await closed('closed');
  } finally { await app?.close().catch(() => {}); }
  log('passed'); process.exit(0);
})().catch((e) => { console.error(`FAILED after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${e.message}`); if (errors.length) console.error('errors:', errors.slice(0, 5)); process.exit(1); });
