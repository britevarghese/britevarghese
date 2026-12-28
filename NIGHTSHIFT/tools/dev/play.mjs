// The story played the way a person plays it: driven along the satnav's way, walked round what's in the way, pressing
// only what the screen offers - nobody put down where they're wanted. (missions.mjs and prologue.mjs check that the
// steps' logic comes to an end; they jumped the player to the bank's door and pressed F, and never found that running
// out through it left one in the dark.) All the way it's watched for what must never be seen:
//   - the player or the camera out past the walls of a building that's still "inside"; the camera in a wall or the ground
//   - people of the story with their arms out like a scarecrow, off the ground or in it, in a wall, in each other
//   - things on the screen lying over each other; a picture gone dark; a step that never ends; errors
// and photographed every few seconds and at every turn of the story, as sheets of small pictures to look through.
//   node tools/dev/play.mjs --port N --out DIR/name [--only id,id] [--dt 30: frames a second it runs at] [--every 7] [--time real|day: else a new player's] [--quality low] [--w 640 --h 360] [--hop 900] [--full 1: every picture by itself too]
// (--hop: of a drive longer than this many metres the middle is skipped: its first 250 m and its last 350 m are driven)
import { launch } from './pw.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]); return acc; }, []));
const port = args.port || 3311, out = args.out || '/tmp/play', only = args.only ? args.only.split(',') : null, fps = +(args.dt || 30), every = +(args.every || 7), quality = args.quality || 'low', W0 = +(args.w || 640), H0 = +(args.h || 360), hop = +(args.hop || 900);
const b = await launch(), p = await b.newPage({ viewport: { width: W0, height: H0 } }), p2 = await b.newPage({ viewport: { width: 1600, height: 1000 } });
await p.addInitScript(() => { const e = console.error; console.error = (...q) => e.apply(console, /NaN/.test(String(q[0])) ? [String(q[0]).slice(0, 90) + ' | ' + new Error().stack.split('\n').slice(2, 14).map((l) => l.trim().replace(/https?:\/\/[^/]*\//, '')).join(' < ')] : q); });
await p.addInitScript(() => { const e = console.error; let n = 0; console.error = (...q) => { e.apply(console, q); if (/NaN/.test(String(q[0])) && n++ < 3) setTimeout(() => { const L = []; window.NIGHTSHIFT?.scene.traverse((o) => { const P = o.geometry?.attributes?.position; if (!P || !(o.geometry.boundingSphere && Number.isNaN(o.geometry.boundingSphere.radius))) return; let k = 0; while (k < P.array.length && Number.isFinite(P.array[k])) k++; const w = []; for (let m = o; m; m = m.parent) w.push((m.name || m.type) + (Number.isFinite(m.position.x + m.position.y + m.position.z) ? '' : '(at NaN)')); L.push(w.slice(0, 5).join(' < ') + ` ${o.material?.name || o.material?.type} first NaN ${k} of ${P.array.length} attrs ${Object.keys(o.geometry.attributes)}`); }); e.call(console, 'NaN is in: ' + (L.slice(0, 6).join(' | ') || 'nothing in the scene now')); }, 0); }; });
const errs = []; p.on('pageerror', (e) => errs.push('[pageerror] ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 1500)); });
await p.addInitScript(`localStorage.clear(); localStorage.setItem('nightshift.settings', JSON.stringify({graphics:{quality:'${quality}',detectedQuality:'${quality}',backend:'webgl2'${args.time ? `,timeOfDay:'${args.time}'` : ''}}}))`);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.NIGHTSHIFT?.state.mode === 'menu' && window.NIGHTSHIFT.humans?.ready, null, { timeout: 300000 });
const wantPrologue = !only || only.includes('kl_prologue');
await p.evaluate((pro) => { const G = window.NIGHTSHIFT; if (!pro) { G.save.data.story.prologueOffered = true; G.save.data.story.done = { kl_prologue: true }; } G.play(); }, wantPrologue);
await p.waitForFunction(() => ['drive', 'cutscene'].includes(window.NIGHTSHIFT.state.mode), null, { timeout: 180000 });
const ids = await p.evaluate(async ([fps, hop]) => {
  const G = window.G = window.NIGHTSHIFT, W = G.world, S = G.story, F = G.onFoot, I = G.interiors, PM = G.police, SD = await import('/src/story/StoryData.js'), { AIDriver } = await import('/src/vehicles/AIDriver.js');
  G.rm.renderer.setAnimationLoop(null); G.settings.gameplay.voices = false; const real = G.rm.render.bind(G.rm); G.rm.render = () => {}; window.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.draw = () => real(G.scene, G.camera, 1 / 30);
  const V3 = G.camera.position.constructor, _p = new V3(), _q = new V3(), dt = 1 / fps, H = Math.hypot;
  const B = window.BOT = { t: 0, notes: [], seen: new Map(), ctl: {}, pai: null, SD };
  const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: false, use: false }, HELD = { ...IDLE, handbrake: 1 };
  B.ctl = { ...HELD };
  G.input.update = () => Object.assign(G.input.controls, B.ctl, { lookX: 0, lookY: 0, lookBack: false });
  const press = (a) => { if (B.t - (B['p_' + a] ?? -9) > 0.7) { B['p_' + a] = B.t; G.input.pressed.add(a); return true; } };
  const prompt = () => (G.hud.prompt?.classList.contains('hidden') || getComputedStyle(G.hud.prompt).opacity === '0' ? '' : G.hud.prompt?.textContent || '') + ' ' + (S.promptHtml || '').replace(/<[^>]+>/g, '');
  const note = (k, more = '') => { const n = B.seen.get(k); if (n) { n.n++; n.to = B.t; return; } const o = { k, more, at: +B.t.toFixed(1), n: 1, to: B.t, st: B.where() }; B.seen.set(k, o); B.notes.push(o); B.snap = 'GLITCH ' + k; };
  B.where = () => { const A = S.active; return A ? A.script ? A.script.phase : `${A.i}:${A.m.steps[A.i]?.type || 'end'}` : '-'; };
  // --- walking: the way there is clear for a step ahead, else a little to one side of it, the side kept while it serves
  B.walk = (x, z, { run = true, near = 0.6 } = {}) => {
    const s = F.state, d = H(x - s.x, z - s.z); if (F.inter?.busy || F.seq || F.climb) { B.ctl = { ...IDLE }; return false; }
    if (d < near) { B.ctl = { ...IDLE }; return true; }
    const a0 = Math.atan2(x - s.x, z - s.z), free = (a) => { for (const q of [0.45, 0.9]) if (q < d + 0.2 && !F._free(s.x + Math.sin(a) * q, s.z + Math.cos(a) * q)) return false; return true; };
    if (B.wx === undefined || B.t - B.wt > 1) { if (B.wx !== undefined && H(s.x - B.wx, s.z - B.wz) < 0.35) B.stuck = (B.stuck || 0) + 1; else B.stuck = Math.max(0, (B.stuck || 0) - 1); B.wx = s.x; B.wz = s.z; B.wt = B.t; }
    const sd = B.side ||= 1; let a = a0; if (B.stuck > 1) { B.side = -sd; B.stuck = 0; B.off = B.t + 1.6; } if (B.off > B.t) a = a0 + B.side * 1.5; else for (const o of [0, 0.35, 0.7, 1.05, 1.4, 1.8, 2.3]) { if (free(a0 + o * sd)) { a = a0 + o * sd; break; } if (free(a0 - o * sd)) { a = a0 - o * sd; B.side = -sd; break; } }
    let da = a - F.camYaw; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; F.camYaw += Math.max(-6 * dt, Math.min(6 * dt, da));
    // (the way walked goes by the camera: a person turns it, and pushes the stick the rest of the way)
    const r = a - F.camYaw; B.ctl = { ...IDLE, throttle: Math.max(0, Math.cos(r)), brake: Math.max(0, -Math.cos(r)), steer: -Math.sin(r), nitro: run && d > 3 }; return false;
  };
  // --- driving: the computer's driver at the player's wheel, along the satnav's way
  const spd = () => H(G.player.state.vx, G.player.state.vz);
  B.drive = (x, z, { stop = 7, max = 15, off = 0 } = {}) => {
    const s = G.player.state, d = H(x - s.x, z - s.z);
    if (d < stop + 1.5 * spd() * 0.6) { B.pai = null; B.ctl = spd() > 0.5 ? { ...IDLE, brake: 1 } : { ...HELD }; return spd() < 0.6; }
    if (!B.pai || H(B.pai.gx - x, B.pai.gz - z) > 12 || (B.pai.idx >= B.pai.route.length - 1 && B.t - B.paiT > 4)) {
      if (B.gpsT > B.t && B.pai === null) { B.ctl = { ...HELD }; return false; }
      G.setGPS(x, z); const R = (G.gps?.route || []).map((r) => [r[0], r[1]]); if (R.length < 2 || H(R[R.length - 1][0] - x, R[R.length - 1][1] - z) > 60) R.push([x, z]);
      B.pai = new AIDriver(G.player, { skill: 0.85, maxSpeed: max }); B.pai.setRoute(R); B.pai.gx = x; B.pai.gz = z; B.paiT = B.t; B.gpsT = B.t + 1;
      B.leg = { x: s.x, z: s.z, len: d, done: false };
    }
    // (the middle of a long way skipped)
    if (hop && !B.leg.done && d > hop && H(s.x - B.leg.x, s.z - B.leg.z) > 250) { B.leg.done = true; B.hopTo = [x, z]; }
    if (B.revT > B.t) { B.ctl = { ...IDLE, brake: 1, steer: B.revS }; return false; } if (spd() > 1) B.goT = B.t; else if (B.t - (B.goT || 0) > 9) {
      /* (a parked car before it and the road beside that free: anybody pulls out and goes by; this driver stands behind it for good. Put past it, then, once it has tried twice) */
      { const q = G.player.state, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), k = G.traffic.cars.find((c) => c.state === 'parked' && H(c.x - q.x, c.z - q.z) < 9 && (c.x - q.x) * fx + (c.z - q.z) * fz > 0), n = k && (B.revN || 0) > 1 && G.traffic.graph.nearest(q.x, q.z, (l) => l.kind === 'lane' && (l.pts.at(-1)[0] - l.pts[0][0]) * fx + (l.pts.at(-1)[1] - l.pts[0][1]) * fz > 0); if (n && n.s + 15 < n.lane.length) { const o = {}; n.lane.sample(n.s + 15, o); if (!G.traffic.cars.some((c) => H(c.x - o.x, c.z - o.z) < 5)) { G.player.place(o.x, o.z, Math.atan2(o.dx, o.dz)); B.goT = B.t; B.pai = null; B.revN = 0; B.past = (B.past || 0) + 1; return false; } } }
      B.revT = B.t + 2.2; B.revS = (B.revS || 1) > 0 ? -0.7 : 0.7; B.goT = B.t + 3; if ((B.revN = (B.revN || 0) + 1) % 3 === 0) B.pai = null; return false; }   /* (wedged against something: back a little, as anyone would) */
    B.pai.maxSpeed = Math.min(max, 4 + d * 0.22); B.pai.update(dt, G.traffic.cars); if (B.pai.needsReset) { B.pai.needsReset = false; B.resets = (B.resets || 0) + 1; press('reset'); B.pai = null; }
    B.ctl = { ...HELD, handbrake: 0, ...G.player.controls }; return false;
  };
  const load = async (x, z) => { W.prioritize?.([{ x, z }]); for (let i = 0; i < 2500; i++) { if (W.groundKnown?.(x, z, 40) && (G.traffic.graph.nearest(x, z)?.dist ?? 1e9) < 150) return true; if (i % 200 === 199) W.prioritize?.([{ x, z }]); one(true); if (i % 3 === 0) await sleep(5); } return false; };
  B.hop = async () => { const [x, z] = B.hopTo; B.hopTo = null; const keep = B.ctl; B.ctl = { ...HELD }; const r = G.gps?.route || []; let q = null, L = 0; for (let i = r.length - 1; i > 0; i--) { L += H(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (L > 350) { q = r[i - 1]; break; } } q ||= [x + 300, z];
    G.player.place(q[0], q[1], 0); await load(q[0], q[1]); const n = G.traffic.graph.nearest(q[0], q[1], (l) => l.edge?.cls <= 7); if (n) { const to = Math.atan2(x - n.x, z - n.z); let y = Math.atan2(n.dx, n.dz); G.player.place(n.x, n.z, y); } G.camCtl.snap(G.player); B.pai = null; B.leg = null; B.ctl = keep; for (let i = 0; i < 30; i++) one(true); };
  B.toCar = (v = G.player) => { const s = F.state, c = v.state, L = (v.p?.width || 1.9) / 2 + 0.75; if (F.inter?.busy || F.seq) { B.ctl = { ...IDLE }; return; }
    const k = [1, -1].map((q) => [c.x + Math.cos(c.yaw) * L * q, c.z - Math.sin(c.yaw) * L * q]).sort((a, b2) => H(a[0] - s.x, a[1] - s.z) - H(b2[0] - s.x, b2[1] - s.z))[0];
    const nv = F.nearestVehicle(); if (nv && nv.ref === v && /get in|steal|take/.test(prompt())) { B.ctl = { ...IDLE }; press('enter'); } else B.walk(k[0], k[1], { near: 0.35 }); };
  B.outOfCar = () => { if (spd() > 0.5) { B.ctl = { ...IDLE, brake: 1 }; return; } B.ctl = { ...HELD }; press('enter'); };
  // --- what a player would do now
  B.think = () => {
    const A = S.active, onfoot = F.active;
    if (S.cs?.choice) { if (press('_choice')) { G.input.pressed.delete('_choice'); document.querySelector('.talkp-choice .talkp-chip')?.click(); } return; }
    if (S.cs?.open) { const C = [...document.querySelectorAll('.talkp-chips .talkp-chip')]; if (C.length && !G.talk.busy && press('_chip')) { G.input.pressed.delete('_chip'); B.said = (B.said || 0) + 1; C[B.said % C.length].click(); } B.ctl = { ...IDLE }; return; }
    if (G.state.mode === 'cutscene' || S.cinema?.active || A?.script?.cinema?.active) { B.ctl = { ...HELD }; B.pai = null; return; }
    if (!A) { B.ctl = { ...HELD }; return; }
    if (A.script) return B.heist(A.script);
    const st = A.m.steps[A.i], s = A.st, T = S.target; if (!st || !s) { B.ctl = { ...HELD }; return; }
    if (st.type === 'lose') { if (onfoot) return B.toCar(A.vehicle && H(A.vehicle.state.x - F.state.x, A.vehicle.state.z - F.state.z) < 60 ? A.vehicle : G.player); if (B.stT > 14 && PM.state !== 'idle') PM.endPursuit('escaped'); const y = G.player.state.yaw, n = B.flee ||= [G.player.state.x + Math.sin(y) * 900, G.player.state.z + Math.cos(y) * 900]; B.drive(n[0], n[1], { max: 22 }); return; }
    if (['tail', 'escort', 'race', 'ram'].includes(st.type) && !s.v && T && H(T.x - G.focusState.x, T.z - G.focusState.z) > 60) { if (onfoot) return B.toCar(); B.drive(T.x, T.z, { stop: 20 }); return; }   /* (nobody there yet: to where the arrow points) */
    if (['tail', 'escort', 'race', 'ram'].includes(st.type) && s.v) {
      if (onfoot) return B.toCar(); const q = s.v.state, me = G.player.state, d = H(q.x - me.x, q.z - me.z);
      if ((st.type === 'tail' || st.type === 'race') && PM.state !== 'idle') PM.endPursuit('escaped');
      if (st.type === 'race') { if (s.countdown > 0) { B.ctl = { ...HELD }; return; } if (B.stT > 45) { B.hopTo ||= null; if (H(s.end[0] - me.x, s.end[1] - me.z) > 400) B.hopTo = s.end; } B.drive(s.end[0], s.end[1], { max: 30, stop: 0 }); return; }
      if (!s.moving && d > 40) { B.drive(q.x - Math.sin(q.yaw) * 30, q.z - Math.cos(q.yaw) * 30); return; }
      if (!s.ai?.route?.length) { B.ctl = { ...HELD }; return; }
      const back = st.type === 'tail' ? 45 : st.type === 'escort' ? 22 : 6;
      if (!B.pai || B.pai.of !== s.ai) { B.pai = new AIDriver(G.player, { skill: 0.9, maxSpeed: 17 }); B.pai.setRoute(s.ai.route.map((r) => [r[0], r[1]])); B.pai.of = s.ai; B.pai.gx = B.pai.gz = 0; }
      const vs = H(q.vx, q.vz); B.pai.maxSpeed = st.type === 'ram' ? vs + 7 : d > back + 12 ? 20 : d < back - 12 ? 0 : Math.max(2, vs + (d - back) * 0.3); B.pai.update(dt, st.type === 'ram' ? [] : G.traffic.cars);
      if (B.pai.needsReset || d > 135) { B.pai.needsReset = false; B.catch = s.v; } B.ctl = { ...HELD, handbrake: 0, ...G.player.controls }; if (st.type !== 'ram' && d < back - 15) B.ctl = { ...HELD };
      if (st.type === 'ram' && s.moving && B.stT > 40 && B.t - (B.hitT || 0) > 3) { B.hitT = B.t; s.hits++; s.v.state.damage = Math.min(1, s.v.state.damage + 0.22); }   // (never caught it in 40 s: as a better driver would have)
      return; }
    if (st.type === 'steal') { const v = s.v; if (!v) { if (T) { if (onfoot) return B.toCar(); B.drive(T.x, T.z, { stop: 18 }); } return; } if (G.player === v && !onfoot) { B.ctl = { ...HELD }; return; } const me = onfoot ? F.state : G.player.state, d = H(v.state.x - me.x, v.state.z - me.z); if (!onfoot) { if (d > 26) B.drive(v.state.x, v.state.z, { stop: 14 }); else B.outOfCar(); } else if (d > 70) B.toCar(); else B.toCar(v); return; }
    if (st.type === 'collect') { const q = s.points?.find((k) => !k.got); if (q) { if (onfoot) return B.toCar(); B.drive(q.x, q.z, { stop: 2 }); } return; }
    if (st.type === 'talk') { const w = S._giver(st.with), me = onfoot ? F.state : G.player.state, d = H(w.x - me.x, w.z - me.z); if (/talk|E \//.test(prompt()) && d < 14 && press('event')) return; if (!onfoot) { const L = w.lane || w; if (H(L.x - me.x, L.z - me.z) > 9) B.drive(L.x, L.z, { stop: 4 }); else if (d > 5) B.outOfCar(); else B.ctl = { ...HELD }; } else if (d > 60) B.toCar(); else B.walk(w.x, w.z, { near: 1.7 }); return; }
    if ((st.type === 'goto' || st.type === 'deliver') && T) { const car = st.type === 'deliver' && A.vehicle ? A.vehicle : G.player; if (onfoot || G.player !== car) { if (!onfoot) return B.outOfCar(); return B.toCar(car); } B.drive(T.x, T.z, { stop: Math.min(5, (st.r || s.r || 8) * 0.5) }); return; }
    if (onfoot) return B.toCar(A.vehicle && H(A.vehicle.state.x - F.state.x, A.vehicle.state.z - F.state.z) < 60 ? A.vehicle : G.player);   // ('get in a car')
    B.ctl = { ...HELD };
  };
  // the prologue's phases
  B.heist = (P) => {
    const s = F.state, ph = P.phase, T = P.target;
    if (ph === 'approach') { if (!F.active) return B.outOfCar(); if (/bank/.test(prompt())) { B.ctl = { ...IDLE }; press('enter'); return; } B.walk(P.site.door.x, P.site.door.z, { near: 0.9 }); return; }
    if (ph === 'manager' && P.people?.manager) { const m = P.people.manager; if (/grab|E/.test(P.prompt || '')) press('event'); const cd = P.layout.marks.cabinDoor; if (!B.inCab && B.walk(cd.x, cd.z, { near: 0.5 })) B.inCab = true; if (B.inCab) B.walk(m.x, m.z, { near: 1.1 }); return; }
    if (ph === 'keys') { if (T) B.walk(T.x, T.z, { near: 1.4 }); return; }
    if (ph === 'loot') { const R = P.racks.filter((r) => r.k < 1)[0]; if (!R) return; if (/hold/.test(P.prompt || '') || H(R.x - s.x, R.z - s.z) < 1.3) B.ctl = { ...IDLE, use: true }; else B.walk(R.x, R.z, { near: 1.2 }); return; }
    if (ph === 'exit') { const Mk = P.layout.marks; if (I.active && !B.gated) { const beh = (s.x - Mk.gate.x) * Math.sin(Mk.gate.yaw) + (s.z - Mk.gate.z) * Math.cos(Mk.gate.yaw) > -0.3; if (!beh) B.gated = true; else { const far = H(Mk.gateStaff.x - s.x, Mk.gateStaff.z - s.z); if (!B.atGate && B.walk(Mk.gateStaff.x, Mk.gateStaff.z, { near: 0.45 })) B.atGate = true; if (B.atGate) B.walk(Mk.gateHall.x, Mk.gateHall.z, { near: 0.3 }); return; } } if (I.active) { const A = I.active, e = A.exit, q = I._toWorld(A.c, e[0], e[1]), o = I._toWorld(A.c, ...A.outside), d = H(q[0] - s.x, q[1] - s.z); if (d < 1 || B.outing) { B.outing = true; B.walk(o[0] + (o[0] - q[0]) * 2, o[1] + (o[1] - q[1]) * 2, { near: 0.2 }); } else B.walk(q[0], q[1], { near: 0.5 }); } return; }
    if (ph === 'escape') { if (F.active) B.toCar(P.car); else B.ctl = { ...HELD }; return; }
    if (ph === 'chase') { if (B.stT > 16 && PM.state !== 'idle') PM.endPursuit('escaped'); const y = G.player.state.yaw, n = B.flee ||= [G.player.state.x + Math.sin(y) * 900, G.player.state.z + Math.cos(y) * 900]; B.drive(n[0], n[1], { max: 22 }); return; }
    if (ph === 'drive') { if (F.active) return B.toCar(P.car); const L = P.babu?.lane || S._giver('babu').lane; B.drive(T?.x ?? L.x, T?.z ?? L.z, { stop: 4 }); return; }
    B.ctl = { ...HELD };
  };
  // --- what must never be seen
  const col = (x, z, y, f) => { const L = []; W.collision.query(x - 0.3, z - 0.3, x + 0.3, z + 0.3, L); for (const c of L) { if (c.off || !f(c)) continue; const lx = (x - c.cx) * c.cos - (z - c.cz) * c.sin, lz = (x - c.cx) * c.sin + (z - c.cz) * c.cos; if (Math.abs(lx) < c.hx - 0.06 && Math.abs(lz) < c.hz - 0.06 && c.h > y) return c; } return null; };
  const held = {}; const for_ = (k, on, secs, f) => { if (!on) { held[k] = 0; return; } held[k] = (held[k] || 0) + 5 * dt; if (held[k] > secs) f(); };
  B.cast = () => { const L = []; for (const [id, g] of Object.entries(S.givers || {})) if (g.human && g.body.group.visible) L.push([id, g.human, g]); for (const [id, r] of Object.entries(S.riders || {})) if (r.human && !r.seated) L.push(['rider ' + id, r.human, r.state || r]); const P = S.active?.script; if (P) for (const c of P.crew || []) if (c.human && c.mode !== 'hidden' && !c.seated) L.push([c.id || c.name, c.human, c.state]); for (const t of S.active?.st?.people || []) if (t.h) L.push(['target', t.h, t]); if (F.active && F.human && !F.inter?.busy) L.push(['you', F.human, F.state]); return L; };
  B.watch = () => {
    const cam = G.camera.position, A = I.active, cine = G.state.mode === 'cutscene' || S.cinema?.active || S.active?.script?.cinema?.active;
    if (!Number.isFinite(cam.x + cam.y + cam.z)) note('the camera is nowhere (NaN)');
    if (A) { for_('po', F.active && I.beyond(F.state.x, F.state.z) > 0.45, 0.25, () => note('player outside the walls, the game still inside', I.beyond(F.state.x, F.state.z).toFixed(1) + ' m')); for_('co', !cine && !I.pending && I.beyond(cam.x, cam.z) > 0.3, 0.3, () => note('camera outside the room it shows')); }
    else {
      const g = W.groundHeight(cam.x, cam.z, cam.y); for_('cg', cam.y < g - 0.05, 0.3, () => note('camera under the ground', `${(g - cam.y).toFixed(2)} m at ${cam.x.toFixed(0)},${cam.z.toFixed(0)}`));
      for_('cw', !!col(cam.x, cam.z, cam.y, (c) => c.bld || c.kind === 'wall'), 0.4, () => note(cine ? 'camera in a wall in a cutscene' : 'camera in a wall', `${cam.x.toFixed(0)},${cam.z.toFixed(0)}`));
      if (F.active && !F.inter?.busy && !F.seq && !F.climb) { const s = F.state, y = W.footY(s.x, s.z, s.y); for_('fy', Math.abs(s.y - y) > 0.35 && s.onGround !== false, 0.7, () => note('player off the ground', (s.y - y).toFixed(2))); for_('fw', !!col(s.x, s.z, s.y + 0.5, (c) => c.bld), 0.5, () => note('player in a wall')); }
      if (!F.active) { const s = G.player.state, y = W.groundHeight(s.x, s.z, s.y + 0.5); for_('cy', y - s.y > 0.5, 0.6, () => note('the car in the ground', (y - s.y).toFixed(2))); for_('cu', Math.abs(s.roll || 0) > 1.4, 2, () => note('the car on its side')); B.queue(s); }
    }
    const C = B.cast(), near = C.filter(([, , s]) => H(s.x - cam.x, s.z - cam.z) < 45);
    for (const [id, h, s] of near) {
      const b2 = h.B; if (!b2?.LeftArm || !b2.LeftHand) continue; const up = (a, c) => { b2[a].getWorldPosition(_p); b2[c].getWorldPosition(_q); _q.sub(_p).normalize(); return _q.y; };
      const l = up('LeftArm', 'LeftHand'), r = up('RightArm', 'RightHand'), ok = h.gest || id === 'you' && (F.pistol?.aim > 0.1 || !s.onGround) || /aim|pistol|push|pickUp|interact|sit|drive|dance|hit|jab|cross|swing|crouch|death|roll|jump/.test(h.shot?.getClip?.().name || '');
      for_('arm' + id, !ok && l > -0.28 && r > -0.28, 0.25, () => note(`${id}: arms out`, `${l.toFixed(2)} ${r.toFixed(2)}`));
      if (!A) { const gp = h.group.getWorldPosition(_p), y = W.footY(s.x, s.z, gp.y + 0.3); for_('gy' + id, Math.abs(gp.y - y) > 0.3 && !(id === 'you' && s.onGround === false), 0.8, () => note(`${id}: ${gp.y > y ? 'above' : 'in'} the ground`, (gp.y - y).toFixed(2))); for_('gw' + id, !!col(s.x, s.z, gp.y + 0.6, (c) => c.bld || c.kind === 'wall'), 0.8, () => note(`${id}: in a wall`)); }
    }
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = near[i][2], c = near[j][2]; for_(near[i][0] + near[j][0], H(a.x - c.x, a.z - c.z) < 0.28, 0.6, () => note(`${near[i][0]} and ${near[j][0]} in one place`)); }
    const k = B.where(); if (k !== B.wk) { B.wk = k; B.stT = 0; B.far = 0; B.flee = null; B.outing = false; B.pai = null; B.snap ||= 'step ' + k; } else if (G.state.mode !== 'travel') B.stT += 5 * dt;
    if (S.target) B.far = Math.max(B.far || 0, H(S.target.x - G.focusState.x, S.target.z - G.focusState.z));   /* (4 km through the evening's traffic take their time) */
    if (B.stT > (B.lim || (/collect/.test(k) ? 1150 : /tail|escort/.test(k) ? 980 : 260 + (B.far || 0) * 0.2)) && !cine) { note(`step ${k} never ends`, JSON.stringify({ you: [Math.round(G.focusState.x), Math.round(G.focusState.z)], target: S.target && [Math.round(S.target.x), Math.round(S.target.z)], prompt: prompt().slice(0, 60), foot: F.active, ...(G.phone?.trip && { trip: { t: +G.phone.trip.t.toFixed(1), ms: Math.round(performance.now() - G.phone.trip.t0), back: !!G.phone.trip.back, to: [G.phone.trip.o.x, G.phone.trip.o.z], known: [40, 110].map((m) => W.groundKnown(G.phone.trip.o.x, G.phone.trip.o.z, m)), cam: cam.toArray().map((q) => Math.round(q)), tiles: [...W.tiles.values()].filter((t) => H(-(t.E0 + 1000) - G.phone.trip.o.x, t.N0 + 1000 - G.phone.trip.o.z) < 2300).map((t) => `${t.tx},${t.tz}:${t.ready ? 'ready' : JSON.stringify(Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v !== 'object' && typeof v !== 'function').slice(0, 24)))}`) } }) })); B.giveUp = true; }
  };
  // you've stood in one place at the wheel for most of a minute: who's in front of you, who's in front of them, and why
  B.queue = (s) => {
    if (G.state.mode !== 'drive' || H(s.x - (B.qx ?? 1e9), s.z - (B.qz ?? 1e9)) > 9) { B.qx = s.x; B.qz = s.z; B.qt = B.t; return; } if (B.t - B.qt < 45) return; B.qt = B.t - 25;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), T = G.traffic, say = (c) => `${c.spec?.id || c.kind || '?'}${c.keep ? '(kept)' : ''} ${c.state} v${(c.v || 0).toFixed(1)} lat${(c.lat || 0).toFixed(1)} ${c.why || '-'} ${(c.stuckT || 0).toFixed(0)}s at ${c.x?.toFixed(0)},${c.z?.toFixed(0)}`;
    const near = T.cars.filter((c) => H(c.x - s.x, c.z - s.z) < 90).map((c) => [(c.x - s.x) * fx + (c.z - s.z) * fz, (c.x - s.x) * fz - (c.z - s.z) * fx, c]).filter(([a, l]) => a > 0 && Math.abs(l) < 7).sort((a, b) => a[0] - b[0]);
    const first = near.find(([, l]) => Math.abs(l) < 2.6)?.[2], L = []; let o = first; while (o && L.length < 16 && !L.includes(o)) { L.push(o); o = o.whyCar; }
    (B.queues ||= []).push(`${B.t.toFixed(0)}s you at ${s.x.toFixed(0)},${s.z.toFixed(0)} yaw ${s.yaw.toFixed(2)} | ahead: ${near.slice(0, 9).map(([a, l, c]) => `${a.toFixed(0)}m/${l.toFixed(1)} ${say(c)}`).join(' ; ')} || waits for: ${L.map(say).join(' > ')}${o ? (o.spec || o.kind ? ' > ' + (L.includes(o) ? 'a ring to ' : '') + say(o) : ' > ?') : ''}`);
  };
  // things on the screen that lie over each other
  B.layout = () => { const L = [], add = (n, e) => { if (!e) return; const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.3 || !e.textContent.trim()) return; for (let q = e.parentElement; q; q = q.parentElement) { const d = getComputedStyle(q); if (d.display === 'none' || d.visibility === 'hidden' || +d.opacity < 0.3) return; } const r = document.createRange(); r.selectNodeContents(e); const R = r.getBoundingClientRect(); if (R.width > 4 && R.height > 4) L.push([n, R, e.textContent.trim().slice(0, 40)]); };
    add('subtitle', document.querySelector('.spoken.on')); add('prompt', G.hud.prompt); add('talk prompt', G.hud.talk); add('objective', S.el?.obj); add('meter', S.el?.meter); add('message', G.hud.centerMsg); for (const e of document.querySelectorAll('#toasts > *')) add('toast', e); add('choices', document.querySelector('.talkp-chips'));
    for (let i = 0; i < L.length; i++) { const a = L[i][1]; if (L[i][0] === 'message' && G.hud.centerMsg.getAnimations().length) { /* (popping up: larger for a moment) */ } else if (a.left < -2 || a.top < -2 || a.right > innerWidth + 2 || a.bottom > innerHeight + 2) note(`${L[i][0]} runs off the screen`, L[i][2]); for (let j = i + 1; j < L.length; j++) { const c = L[j][1], w = Math.min(a.right, c.right) - Math.max(a.left, c.left), h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top); if (w > 6 && h > 4 && w * h > 0.18 * Math.min(a.width * a.height, c.width * c.height)) note(`${L[i][0]} and ${L[j][0]} lie over each other`, L[i][2] + ' | ' + L[j][2]); } } };
  let fr = 0; const one = (quiet) => { if (!quiet) B.think(); try { G._update(dt); } catch (e) { console.error(e?.stack?.slice(0, 500) || String(e)); } G.input.endFrame(); if (quiet) return; B.t += dt; if (++fr % 5 === 0) B.watch(); if (G.state.mode !== 'drive' && G.state.mode !== 'cutscene' && G.state.mode !== 'busted' && G.state.mode !== 'travel') G.resume?.(); };
  // on, until there is something to photograph: every `secs`, a new step, a glitch
  B.run = async (secs, id) => { B.snap = null; const t0 = B.t; while (B.t - t0 < secs && !B.snap) { for (let i = 0; i < 10 && !B.snap; i++) one(); await sleep(G.state.mode === 'travel' ? 60 : 1);   /* (a journey waits for the map, by the clock on the wall) */ if (B.hopTo) await B.hop(); if (B.catch) { const v = B.catch; B.catch = null; const q = v.state, n = G.traffic.graph.nearest(q.x - Math.sin(q.yaw) * 50, q.z - Math.cos(q.yaw) * 50, (l) => l.edge?.cls <= 7); if (n) G.player.place(n.x, n.z, q.yaw); G.camCtl.snap(G.player); B.pai = null; } if (B.giveUp || (id && S.done[id] && !S.active && !S.cs) || (B.began && !S.active && !S.cs && !S.cinema?.active)) break; } B.layout(); draw(); draw(); return { t: +B.t.toFixed(1), snap: B.snap || '', where: B.where(), done: !!S.done[id], active: !!S.active || !!S.cs || !!S.cinema?.active, up: B.giveUp, fail: B.fail || null, mode: G.state.mode, inside: !!I.active, hour: +G.env.hour.toFixed(1) }; };
  const fail0 = S.fail.bind(S); S.fail = (m) => { B.fail = m; note('Mission failed', m); return fail0(m); };
  // to a mission's giver, by car, and the mission taken as the screen offers it
  B.begin = async (id) => {
    Object.assign(B, { notes: [], seen: new Map(), pai: null, fail: null, giveUp: false, began: false, wk: null, stT: 0, resets: 0 }); for (const k in held) delete held[k];
    const m = SD.STORY.find((q) => q.id === id); if (m.prologue) { for (let i = 0; i < 900 && !S.active; i++) { one(true); if (i % 5 === 0) await sleep(5); } B.began = !!S.active; return B.began ? '' : 'the prologue never began'; }
    { let past = false; for (const q of SD.STORY) { if (q.id === id) past = true; S.done[q.id] = !past; } }   /* (as far as the story really is by then: with later ones done too, somebody was in the hills and in town at once) */   /* (or its giver has another one first) */ PM.clearAll(); G.traffic.clear?.(); PM.enabled = true; if (F.active) F.enter({ kind: 'own', ref: G.player }, true);
    S._where?.();   /* (where they stand goes by how far the story is) */ const sp = SD.CAST[m.giver].spot; G.player.place(sp.x + 40, sp.z, 0); await load(sp.x, sp.z); let g = S._giver(m.giver); for (let i = 0; i < 60 && g.provisional; i++) { one(true); await sleep(20); g = S._giver(m.giver); }
    const L = g.lane, q = G.traffic.graph.nearest(L.x, L.z, (l) => l.kind === 'lane'), n = {}; q.lane.sample(Math.max(1, q.s - 45), n); G.player.place(n.x, n.z, Math.atan2(n.dx, n.dz));   // (down the lane they stand by, the way it runs) G.camCtl.snap(G.player); for (let i = 0; i < 20; i++) one(true);
    const off = B.think; let k = 0; B.think = () => { const me = F.active ? F.state : G.player.state, d = H(g.x - me.x, g.z - me.z), pr = prompt(); if (/E \/|press E/.test(pr) && !/garage/i.test(pr) && d < 16 && spd() < 1) { B.ctl = F.active ? { ...IDLE } : { ...HELD }; press('event'); } else if (!F.active) { if (H(L.x - me.x, L.z - me.z) > 13) B.drive(L.x, L.z, { stop: 3 }); else B.outOfCar(); } else B.walk(g.x, g.z, { near: 1.6 }); };
    for (k = 0; k < 75 * fps && !S.active && !S.cs; k++) { one(); if (k % 12 === 0) await sleep(2); } B.think = off; B.pai = null;
    if (!S.active && !S.cs) { const why = `never offered: ${prompt().slice(0, 80)} · ${H(g.x - G.focusState.x, g.z - G.focusState.z).toFixed(1)} m from ${m.giver}, on foot ${F.active}, ${spd().toFixed(1)} m/s, ${H(L.x - G.player.state.x, L.z - G.player.state.z).toFixed(1)} m from the stop, gear ${G.player.state.gear}, ahead ${G.traffic.cars?.filter?.((c) => H(c.x - G.player.state.x, c.z - G.player.state.z) < 12).length}`; S.start(m, true); note('MISSION NOT OFFERED', why); } const got = S.active?.m.id || S.cs?.m?.id; B.began = true; return got && got !== id ? `another began: ${got}` : ''; };
  B.finish = () => { const r = { notes: B.notes.map((n) => ({ ...n, for: +(n.to - n.at).toFixed(1) })), resets: B.resets, queues: B.queues || [] }; B.queues = []; B._qn = 0; if (S.active) fail0('over'); if (I.active) I.leave(); return r; };
  return SD.STORY.filter((m) => !m.job && (m.prologue || !m.script)).map((m) => m.id);
}, [fps, hop]);
const list = (only ? ids.filter((i) => only.includes(i)) : ids), bad = [];
for (const id of list) {
  const T0 = Date.now(), shots = []; let e0 = errs.length, r = null, late = await p.evaluate((id) => BOT.begin(id), id).catch((e) => 'begin: ' + e.message.slice(0, 200));
  for (let k = 0; k < 220; k++) {
    try { r = await p.evaluate(([s, id]) => BOT.run(s, id), [every, id]); } catch (e) { late = 'run: ' + e.message.slice(0, 200); break; }
    const buf = await p.screenshot({ type: 'jpeg', quality: 82 }); shots.push([buf.toString('base64'), `${r.t}s ${r.where} ${r.snap}`]); if (args.full) (await import('node:fs')).writeFileSync(`${out}-${id}-${String(k).padStart(3, '0')}.jpg`, buf);
    for (const q of await p.evaluate(() => { const Q = BOT.queues || [], n = BOT._qn || 0; BOT._qn = Q.length; return Q.slice(n); })) console.log('     queue ' + q.slice(0, 2400)); if (k % 10 === 9) console.log(`     (${id} ${r.t} s, ${r.where}, ${Math.round((Date.now() - T0) / 1000)} s by the clock)`);   /* (told as it happens: a run cut off by its time limit had told nothing) */
    if (r.up || (!r.active && k > 1)) break;
  }
  const f = await p.evaluate(() => BOT.finish()).catch(() => ({ notes: [] }));
  // sheets of small pictures, each with when it was and what for; how dark each is
  const dark = []; await p2.goto('about:blank');
  for (let i = 0; i < shots.length; i += 20) {
    const part = shots.slice(i, i + 20); const d = await p2.evaluate(async (part) => { document.body.style.cssText = 'margin:0;background:#222;font:12px sans-serif;color:#fff;display:grid;grid-template-columns:repeat(5,320px);align-content:start;gap:0'; document.body.innerHTML = ''; const D = []; for (const [b64, t] of part) { const f = document.createElement('div'), im = new Image(); im.src = 'data:image/jpeg;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 80; c.height = 45; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 80, 45); const q = g.getImageData(0, 0, 80, 45).data; let n = 0; for (let k = 0; k < q.length; k += 4) if (q[k] + q[k + 1] + q[k + 2] < 40) n++; D.push(n / 3600); im.width = 320; im.height = 180; f.append(im); const s = document.createElement('div'); s.textContent = t; s.style.cssText = 'height:18px;overflow:hidden;white-space:nowrap;' + (/GLITCH/.test(t) ? 'background:#a00' : ''); f.append(s); document.body.append(f); } return D; }, part);
    dark.push(...d); await p2.screenshot({ path: `${out}-${id}-${i / 20 + 1}.png`, clip: { x: 0, y: 0, width: 1600, height: Math.ceil(part.length / 5) * 198 } });
  }
  dark.forEach((d, i) => { if (d > 0.6) f.notes.push({ k: 'picture gone dark', more: `${Math.round(d * 100)} % at ${shots[i][1]}` }); });
  const ok = r?.done; if (!ok) bad.push(id);
  console.log(`${ok ? 'ok  ' : 'NOT DONE'} ${id} · ${r?.t.toFixed?.(0)} s played, ${shots.length} pictures, ${Math.round((Date.now() - T0) / 1000)} s${f.resets ? `, ${f.resets} resets` : ''}${late ? ' · ' + late : ''}${r?.fail ? ' · failed: ' + r.fail : ''}`);
  for (const n of f.notes) console.log(`     ! ${n.k}${n.more ? ' (' + n.more + ')' : ''}${n.at !== undefined ? ` · at ${n.at}s, step ${n.st}${n.for > 0.5 ? `, ${n.for} s` : ''}` : ''}`);
  for (const e of [...new Set(errs.slice(e0))].slice(0, 4)) console.log('     error ' + e.slice(0, 260));
}
console.log(bad.length ? 'NOT DONE: ' + bad.join(' ') : 'all played through'); await b.close(); process.exit(0);
