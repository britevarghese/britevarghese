// Talking with people, in the browser: the story's people face to face and on the phone, somebody in the street, a talk
// the story hangs on, a decision; Malayalam with English, Malayalam alone, English; with a stand-in for the language
// model (mindmock.mjs) and with none. Starts its own server.
//   node tools/dev/talk.mjs [--mind 0|1] [--port N] [--out DIR/name: pictures] [--phone 1: a phone's screen, touched]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { launch } from './pw.mjs';
import { mock } from './mindmock.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const mind = args.mind !== '0', port = +(args.port || 4640), out = args.out || '', phone = !!+(args.phone || 0), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let fails = 0; const t = (name, ok, more) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 400)}`); };
const M = mind ? await mock(port + 1) : null, env = { ...process.env, PORT: port, HOME: '/nonexistent' }; for (const k of ['ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_API_KEY', 'HTTPS_PROXY', 'HTTP_PROXY', 'NODE_USE_ENV_PROXY']) delete env[k];
if (mind) Object.assign(env, { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: `http://localhost:${port + 1}` });
const conf = path.join(os.tmpdir(), `talk-${port}.json`); fs.writeFileSync(conf, JSON.stringify({ mind: { perMinute: 500 } }));   // (the test talks faster than anybody)
const srv = spawn('node', ['server.js', '--no-https', '--config', conf], { cwd: ROOT, env, stdio: 'ignore' }); process.on('exit', () => srv.kill());
const b = await launch(), cx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } }), p = await cx.newPage(), errs = [];
p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/50[23]|429/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await p.addInitScript(`if (!localStorage.getItem('t')) { localStorage.clear(); localStorage.setItem('t', '1'); localStorage.setItem('nightshift.settings', JSON.stringify({version:2,graphics:{quality:'${out ? 'medium' : 'low'}',detectedQuality:'${out ? 'medium' : 'low'}',backend:'webgl2',timeOfDay:'day',weather:'clear'},gameplay:{phoneTold:true,fullscreen:false}})); }`);
// (stand-ins for the browser's voices and its ear: a headless one has neither)
await p.addInitScript(`(() => { const S = window.__said = [], V = [{ name: 'Test ml', lang: 'ml-IN' }, { name: 'Test en', lang: 'en-US' }]; class U { constructor(t) { this.text = t; } }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => V, speak: (u) => S.push({ text: u.text, lang: u.lang, pitch: u.pitch, rate: u.rate }), cancel() {}, addEventListener() {} } }); window.SpeechSynthesisUtterance = U;
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__ear = this; } abort() { this.onend?.(); } hear(t) { this.onresult({ results: [[{ transcript: t }]] }); this.onend(); } refuse() { this.onerror({ error: 'not-allowed' }); this.onend(); } }; })()`);
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu' && window.NIGHTSHIFT.humans?.ready, null, { timeout: 300000 });
await p.evaluate(() => { const G = window.NIGHTSHIFT, d = G.save.data.story; d.prologueOffered = true; for (const k of ['kl_prologue', 'kl_white_dzire', 'kl_pachalam_pickup', 'kl_spice_route', 'kl_tiger', 'kl_scorpio', 'kl_last_ferry', 'kl_showroom', 'kl_infopark', 'kl_sand_run', 'kl_lorry_war', 'kl_kakkanad_night', 'kl_biju']) d.done[k] = true; G.play(); });
await p.waitForFunction(() => window.NIGHTSHIFT.state.mode === 'drive', null, { timeout: 180000 });
await p.evaluate(() => {
  const G = window.G = window.NIGHTSHIFT, W = G.world; G.rm.renderer.setAnimationLoop(null); G.police.enabled = false; window.real = G.rm.render.bind(G.rm); G.rm.render = () => {}; window.sleep = (ms) => new Promise((r) => setTimeout(r, ms)); window.errs = [];
  window.step = (n = 1) => { for (let i = 0; i < n; i++) { try { G._update(1 / 30); } catch (e) { errs.push(e.stack.split('\n').slice(0, 3).join(' ')); } G.input.endFrame(); } }; window.draw = () => real(G.scene, G.camera, 1 / 30);
  G.input.update = () => Object.assign(G.input.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 1, lookX: 0, lookY: 0 });
  window.lines = () => [...document.querySelectorAll('.talkp-line:not(.wait)')].map((e) => ({ who: e.querySelector('b').textContent, main: e.querySelector('span').textContent, small: e.querySelector('small')?.textContent || '', you: e.classList.contains('you') }));
  window.chips = () => [...document.querySelectorAll('.talkp-chips .talkp-chip')]; window.ml = (s) => /[\u0d00-\u0d7f]/.test(s);
  window.answered = async () => { for (let i = 0; i < 400 && G.talk.busy; i++) { await sleep(20); step(1); } step(2); return lines().at(-1); };
  window.type = async (s) => { const i = document.querySelector('.talkp input'); i.value = s; document.querySelector('.talkp-row').requestSubmit(); await sleep(30); return answered(); };
  // to one of the story's people, on foot in front of them
  window.near = async (id) => { const s = G.story, sp = s._giver(id); if (G.onFoot.active) { G.onFoot.enter({ kind: 'own', ref: G.player }, true); step(5); } G.player.place(sp.x + 30, sp.z, 0); W.prioritize?.([{ x: sp.x, z: sp.z }]); for (let i = 0; i < 5000; i++) { step(2); if (i % 3 === 0) await sleep(8); if (i % 400 === 399) G.player.place(sp.x + 30, sp.z, 0); if (i > 40 && !s._giver(id).provisional && W.groundKnown(sp.x, sp.z, 20)) break; } const g = s._giver(id); if (!G.onFoot.active) { G.onFoot.exit(); step(50); } const o = G.onFoot.state, d = Math.hypot(g.lane.x - g.x, g.lane.z - g.z) || 1; o.x = g.x + (g.lane.x - g.x) / d * 2.4; o.z = g.z + (g.lane.z - g.z) / d * 2.4; step(30); return g; };
});
const run = (f, a) => p.evaluate(f, a), pic = async (n) => { if (!out) return; await run(async () => { for (let i = 0; i < 3; i++) { step(1); draw(); await sleep(30); } }); await p.screenshot({ path: `${out}-${n}.png` }); };
await sleepy(1200);
t(mind ? 'the server has a mind' : 'the server has none, and says why', (await run(() => [G.minds.on, G.minds.why]))[0] === mind, await run(() => G.minds.why));

// ---- one of the story's people, met in the street with no job on
let r = await run(async () => { await near('leena'); for (const id of ['kl_photo']) G.save.data.story.done[id] = true; step(5); const pr = document.querySelector('#hud .prompt')?.textContent || G.hud.prompt.textContent; G.input.pressed.add('event'); step(2); return { pr, mode: G.state.mode, open: !!G.talk.open_, l: lines(), staged: !!G.story.cs?.staged, chips: chips().length, note: document.querySelector('.talkp-note').textContent }; });
t('Leena is there, and to be talked to', /talk/i.test(r.pr) && r.open && r.mode === 'cutscene' && r.staged, r); t('she speaks first, in both languages', r.l.length === 1 && /[\u0d00-\u0d7f]/.test(r.l[0].main) && /[a-z]/i.test(r.l[0].small) && r.l[0].who === 'ലീന', r.l); t('three things to say', r.chips === 3, r.chips);
t('told that an AI answers, only when one does', mind ? /AI model/.test(r.note) : r.note === '', r.note); await pic('leena');
r = await run(async () => { const a = await type('സുഖമാണോ ലീനേ?'); return { a, by: G.talk.open_.last.by, busy: G.talk.busy, n: lines().length }; });
t('typed Malayalam is answered', r.n === 3 && /[\u0d00-\u0d7f]/.test(r.a.main) && r.by === (mind ? 'mind' : 'written'), r); await pic('leena2');
r = await run(async () => { const x = G.onFoot.state.x, a = await type('enthokke undu visesham'); return { a, moved: Math.abs(G.onFoot.state.x - x) }; }); t('so is Manglish; typing walks nobody', /[\u0d00-\u0d7f]/.test(r.a.main) && r.moved < 0.01, r);
r = await run(async () => { const a = await type('I want to die'); return a; }); t('somebody who means it is told where to turn', /14416/.test(r.main), r);
r = await run(async () => { const tr = G.minds.who('leena').trust; chips()[0]?.click(); await sleep(30); const a = await answered(); document.querySelector('.talkp').dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); step(3); return { a, tr, mode: G.state.mode, open: !!G.talk.open_, hud: document.getElementById('hud').classList.contains('hidden'), saved: !!G.save.data.minds?.who?.leena }; });
t('Esc ends it, and the game goes on', r.mode === 'drive' && !r.open && !r.hud && r.saved, r);

// ---- a talk the story hangs on, by its answers, by typing, and by silence
r = await run(async () => { let T = null; G.story.converse('leena', { scene: null, done: (q) => { T = q; } }); G.talk.close(); step(2); const o = []; for (const [id, sc] of [['firoz', 'photo_firoz'], ['babu', 'photo_babu']]) { await near(id); let told = null; const ok = G.story.converse(id, { scene: sc, done: (q) => { told = q.told; } }); if (!ok) { o.push([id, 'would not talk']); continue; } let n = 0; while (G.talk.open_ && !G.talk.open_.told && n++ < 9) { if (id === 'firoz') chips()[n % chips().length]?.click(); else { await type(['ഈ ഫോട്ടോ?', 'hm', 'ok', 'x', 'y', 'z', 'q', 'w', 'e'][n - 1]); continue; } await sleep(30); await answered(); } G.talk.close(); step(3); o.push([id, told, n]); } return { o, first: !!T }; });
t('both story talks come to the point', r.o.every((x) => x[1] === true && x[2] <= 8), r);

// ---- the phone, somebody ringing, languages
r = await run(async () => { G.phone.open(); const it = [...document.querySelectorAll('.phone-item')].find((x) => /Contacts/.test(x.textContent)); it.click(); const L = [...document.querySelectorAll('.phone-item')].map((x) => x.textContent); return { L, mode: G.state.mode }; }); t('people to ring on the phone', r.L.length >= 7 && r.L.some((x) => /സജൻ/.test(x)), r); await pic('contacts');
r = await run(async () => { [...document.querySelectorAll('.phone-item')].find((x) => /സജൻ/.test(x.textContent)).click(); step(3); const a = lines()[0]; chips()[0]?.click(); await sleep(30); const c = await answered(); const m = G.state.mode; return { a, c, m, call: document.querySelector('.talkp').classList.contains('call') }; }); t('Sajan answers, and the game goes on meanwhile', /സജൻ/.test(r.a.who) && r.m === 'drive' && r.call && r.c.main, r); await pic('call');
r = await run(async () => { G.talk.close(); step(2); const x = await G.minds.ring('babu'); step(3); const s = document.querySelector('.story-sub').textContent; return { x, s }; }); t('Babu rings by himself', /ബാബു/.test(r.s) && r.x?.length === 2, r);
r = await run(async () => { const o = {}; for (const l of ['en', 'ml']) { G.settings.gameplay.language = l; G.talk.open('anitha', { call: true }); o[l] = lines()[0]; o[l + 'c'] = chips()[0]?.textContent; G.talk.close(); } G.story._subtitle('leena', 'Masks.'); o.sub = document.querySelector('.story-sub').textContent; G.story._subtitle(null); G.settings.gameplay.language = 'ml+en'; return { o, bad: ml(o.en.main) || ml(o.enc) || !!o.ml.small || !ml(o.ml.main) || ml(o.sub.replace(/[a-z.: ]/gi, '')) !== true }; }); t('English alone, Malayalam alone', !r.bad, r);

// ---- aloud, and spoken to
r = await run(async () => { __said.length = 0; const o = {}; for (const id of ['rajan', 'sajan']) { G.talk.open(id, { call: true }); o[id] = __said.at(-1); G.talk.close(); } G.settings.gameplay.voices = false; const n = __said.length; G.talk.open('babu', { call: true }); G.talk.close(); G.settings.gameplay.voices = true; G.settings.gameplay.language = 'en'; G.talk.open('babu', { call: true }); G.talk.close(); G.settings.gameplay.language = 'ml+en'; return { o, quiet: __said.length === n }; });
t('they speak, in Malayalam, each in a voice of their own', r.o.rajan?.lang === 'ml-IN' && r.o.rajan.pitch < r.o.sajan.pitch && r.o.rajan.rate < r.o.sajan.rate && ml2(r.o.rajan.text), r); t('and not when they\'re told not to', r.quiet, r);
r = await run(async () => { G.talk.open('sajan', { call: true }); const m = document.querySelector('.talkp-b'), hid = m.classList.contains('hidden'); m.click(); const on = m.classList.contains('on'); __ear.hear('സുഖമാണോ മച്ചാനേ'); await sleep(30); const a = await answered(), L = lines(); m.click(); __ear.refuse(); const off = !m.classList.contains('on'), toast = document.getElementById('toasts').textContent; G.talk.close(); return { hid, on, you: L.at(-2)?.main, a: a.main, off, toast }; });
t('what\'s said into the microphone is said to them', !r.hid && r.on && r.you === 'സുഖമാണോ മച്ചാനേ' && ml2(r.a), r); t('a microphone refused is told', r.off && /microphone/.test(r.toast), r);

// ---- a decision
r = await run(async () => { let got = null; G.talk.choose({ en: 'What will you do about Babu?', ml: 'ബാബുവേട്ടന്റെ കാര്യത്തിൽ നീ എന്ത് ചെയ്യും?' }, [{ id: 'a', en: 'Keep his secret. He is a father.', ml: 'ആരോടും പറയില്ല. അയാളൊരു അച്ഛനാണ്.' }, { id: 'b', en: 'Leena has to know the truth.', ml: 'ലീന സത്യം അറിയണം.' }], (x) => { got = x; }); window.__got = () => got; return document.querySelectorAll('.talkp-choice .talkp-chip').length; }); await pic('choice');
r = await run(() => { const n = document.querySelectorAll('.talkp-choice .talkp-chip').length; document.querySelectorAll('.talkp-choice .talkp-chip')[1].click(); return [n, __got(), !!document.querySelector('.talkp-choice')]; }); t('a decision is made', r[0] === 2 && r[1] === 'b' && !r[2], r);

// ---- somebody in the street
r = await run(async () => { if (G.onFoot.active) { G.onFoot.enter({ kind: 'own', ref: G.player }, true); step(5); } G.player.place(86005, 195633, 0); const W = G.world; W.prioritize?.([{ x: 86005, z: 195633 }]); if (!G.onFoot.active) { G.onFoot.exit(); step(50); } const o = G.onFoot.state; o.x = 86003; o.z = 195640; const P = G.peds; let q = null; for (let i = 0; i < 1600 && !q; i++) { step(2); if (i % 3 === 0) await sleep(8); if (i > 60) q = P.peds.find((x) => x.human && !x.stand && !x.down && !x.ring && x.who.temper > 0.3 && Math.hypot(x.x - o.x, x.z - o.z) < 60); } if (!q) return null; window.__q = q; o.x = q.x + Math.sin(q.yaw) * 1.6; o.z = q.z + Math.cos(q.yaw) * 1.6; o.yaw = q.yaw + Math.PI; step(2); P.manners.meet(q, G.talk); step(4); const a = lines()[0], c = chips().length; await type('എന്താ പേര്? എന്താ ജോലി?'); const l = lines(), by = G.talk.open_?.last.by, held = !!q.chat; return { a, c, l, by, held, who: [q.who.name, q.who.age, q.who.job], mode: G.state.mode }; });
t('somebody in the street stops and talks', r && r.a && /[\u0d00-\u0d7f]/.test(r.a.main) && r.l.length === 3 && r.held && r.mode === 'drive' && r.by === (mind ? 'mind' : 'written'), r); if (r) await run(() => { const o = G.onFoot.state, q = __q; G.onFoot.camYaw = o.yaw + 0.5; for (let i = 0; i < 20; i++) step(1); }); await pic('street');
r = await run(async () => { const o = G.onFoot.state; o.x += 9; for (let i = 0; i < 40 && G.talk.open_; i++) step(1); return [!!G.talk.open_, !!__q.chat]; }); t('walked away from: it\'s over', !r[0] && !r[1], r);
r = await run(async () => { const L = []; for (let i = 0; i < 30; i++) L.push(...G.peds.manners.talk.lines('meet', 0)); return [L.length, L.every((l) => ml(l.text) && l.small), G.peds.manners.talk.call('near').text]; }); t('and to each other they speak Malayalam', r[1] && /[\u0d00-\u0d7f]/.test(r[2]), r);

if (mind) {
  // ---- what the model says is remembered, kept, and it can fail without anybody noticing
  t('nothing sent that the API would refuse', M.bad.length === 0, M.bad);
  M.say = () => ({ remember: 'Likes strong tea.', trust: 3, told: ['calls'] });
  r = await run(async () => { G.talk.open('sajan', { call: true }); await type('എനിക്ക് കടുപ്പമുള്ള ചായ ഇഷ്ടമാ'); const w = G.minds.who('sajan'); G.talk.close(); return [w.notes, w.trust]; }); t('it\'s remembered', r[0].includes('Likes strong tea.') && r[1] > 26, r);
  await run(async () => { G.talk.open('sajan', { call: true }); await type('പിന്നെ?'); G.talk.close(); }); t('and told the next time', /Likes strong tea/.test(JSON.stringify(M.calls.at(-1).messages.at(-1))));
  M.say = null; M.status = 500; r = await run(async () => { G.talk.open('sajan', { call: true }); const a = await type('സുഖമാണോ?'); const by = G.talk.open_.last.by; G.talk.close(); return [a, by]; }); t('the model gone: he answers all the same', r[1] === 'written' && /[\u0d00-\u0d7f]/.test(r[0].main), r); M.status = 200;
  r = await run(async () => { G.minds.on = true; G.settings.gameplay.minds = false; G.talk.open('sajan', { call: true }); await type('സുഖമാണോ?'); const by = G.talk.open_.last.by; G.talk.close(); G.settings.gameplay.minds = true; return by; }); const n = M.calls.length; t('switched off in the settings: nothing is sent', r === 'written' && n === M.calls.length, r);
}
const e2 = await run(() => errs); t('no errors', errs.length + e2.length === 0, [...errs, ...e2].slice(0, 4));
console.log(fails ? `${fails} failed` : 'all well'); await b.close(); M?.close(); process.exit(fails ? 1 : 0);
function ml2(s) { return /[\u0d00-\u0d7f]/.test(s || ''); }
function sleepy(ms) { return new Promise((r2) => setTimeout(r2, ms)); }
