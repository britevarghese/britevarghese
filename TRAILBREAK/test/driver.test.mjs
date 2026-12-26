// The driver as a person: his lids and eyes (render/Face.js, render/Posture.js) and the seats he sits in (render/Seats.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { register } from 'node:module';
import { Posture } from '../src/render/Posture.js';
import { OWN_SEATS } from '../src/render/Seats.js';
import { TRUCK_IDS, truckSpec } from '../src/physics/trucks.js';
import { DRIVERS, DRIVER_IDS, FIRST_DRIVER, driverId } from '../src/game/Drivers.js';

// ('three' is the game's own copy, as index.html's import map has it)
const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: new URL('addons/' + s.slice(13), ${JSON.stringify(three)}).href, format: 'module', shortCircuit: true };
  const r = await next(s, c); return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r; }
  export async function load(u, c, next) { return next(u, u.includes('/vendor/three/') ? { ...c, format: 'module' } : c); }`), import.meta.url);
const { lidTurn } = await import('../src/render/Face.js');

const DT = 1 / 60, DEG = Math.PI / 180;
const run = (p, seconds, m, each) => { let o; for (let k = 0; k < seconds * 60; k++) { o = p.update(DT, typeof m === 'function' ? m(k * DT) : m); each?.(o, k * DT); } return o; };

test('the lids meet, the upper one coming down most of the way; the brow, the cheek and the corners stay put', () => {
  for (const az of [-20, 0, 20]) {
    const up = 20 - lidTurn(20, az) / DEG, low = -30 - lidTurn(-30, az) / DEG;
    assert.ok(Math.abs(up - low) < 6, `${az}: the upper at ${up.toFixed(0)} deg, the lower at ${low.toFixed(0)}`);
    assert.ok(lidTurn(20, az) > 2 * Math.abs(lidTurn(-30, az)), 'the upper lid does the work');
  }
  for (const [el, az] of [[70, 0], [-70, 0], [20, 72], [-30, -72]]) assert.ok(Math.abs(lidTurn(el, az)) < 0.01, `${el}, ${az}`);
  // (and nothing between tears: how far it turns changes gently up and down the face)
  for (let el = -70; el < 70; el++) assert.ok(Math.abs(lidTurn(el + 1, 0) - lidTurn(el, 0)) < 0.09, `${el}`);
});

test('he blinks every few seconds, quickly, and between blinks his eyes are open and at rest', () => {
  const p = new Posture(); let blinks = 0, shut = 0, was = 0, n = 0, open = 0;
  run(p, 120, { speed: 12 }, (o) => { n++; assert.ok(o.lid >= 0 && o.lid <= 1); if (o.lid > 0.75 && was <= 0.75) blinks++; if (o.lid > 0.75) shut++; if (o.lid < 0.45) open++; was = o.lid; });
  assert.ok(blinks > 14 && blinks < 70, `${blinks} blinks in two minutes`);
  assert.ok(shut / blinks * DT < 0.25, 'each a fraction of a second');
  assert.ok(open / n > 0.85, `open ${(open / n * 100).toFixed(0)}% of the time`);
});

test('his eyes go to a bend before his head does, stay in their sockets, and are never fixed for long', () => {
  const p = new Posture(); run(p, 2, { speed: 10 });
  let eyes = null, head = null;
  run(p, 1.2, { speed: 10, yaw: 0.7 }, (o, t) => { if (eyes === null && o.eyeX > 0.2) eyes = t; if (head === null && o.turn > 0.2) head = t; });
  assert.ok(eyes !== null && head !== null && eyes < head, `the eyes after ${eyes}, the head after ${head} s`);
  let most = 0, moves = 0, last = 0;
  run(new Posture(), 60, (t) => ({ speed: 8, yaw: Math.sin(t) * 0.8 }), (o) => { most = Math.max(most, Math.abs(o.eyeX), Math.abs(o.eyeY)); });
  assert.ok(most < 0.7, `${most.toFixed(2)} rad`);
  run(new Posture(), 20, { speed: 0 }, (o) => { if (Math.abs(o.eyeX - last) > 0.02) { moves++; last = o.eyeX; } });
  assert.ok(moves > 10, `${moves} moves in 20 s`);
});

test('every car with its model\'s own seats has the driver\'s measured, and there is room for him in it', () => {
  for (const id of TRUCK_IDS) {
    const f = new URL(`../public/assets/trucks/${id}.json`, import.meta.url);
    if (!fs.existsSync(f) || JSON.parse(fs.readFileSync(f, 'utf8')).interior?.replace) continue;
    const s = OWN_SEATS[id], eye = truckSpec(id).eye;
    assert.ok(s, `${id}: no seat`);
    assert.ok(eye[1] - s.y > 0.5 && eye[1] - s.y < 0.95, `${id}: his eyes ${(eye[1] - s.y).toFixed(2)} m over the cushion`);
    assert.ok(s.y - s.floor > 0.05 && s.y - s.floor < 0.5 && s.lean >= 0 && s.lean < 0.6 && Math.abs(s.z - eye[2]) < 0.45, id);
  }
});

// a .glb's JSON
const glb = (buf) => JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));

test('every driver to choose from has a model that can sit at a wheel, blink and be belted, a portrait and a credit', () => {
  const credits = fs.readFileSync(new URL('../public/assets/driver/CREDITS.md', import.meta.url), 'utf8');
  assert.ok(DRIVER_IDS.length >= 10 && new Set(Object.values(DRIVERS).map((d) => d.name)).size === DRIVER_IDS.length);
  for (const id of DRIVER_IDS) {
    const [file, v] = DRIVERS[id].file.split('?v='), buf = fs.readFileSync(new URL(`../public/assets/driver/${file}`, import.meta.url));
    // (the browser keeps the file for good under its version: a changed model must have a new one)
    assert.equal(createHash('sha1').update(buf).digest('hex').slice(0, 10), v, `${id}: its version`);
    const j = glb(buf), names = new Set(j.nodes.map((n) => (n.name || '').replace(/_\d+$/, '')));
    for (const S of ['Left', 'Right']) {
      for (const k of ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase', 'Eye', ...['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3].map((n) => `Hand${f}${n}`))]) assert.ok(names.has(S + k), `${id}: no ${S}${k}`);
    }
    for (const k of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) assert.ok(names.has(k), `${id}: no ${k}`);
    assert.ok(j.materials.some((m) => /look/.test(m.name)) && j.materials.some((m) => m.name === 'Head'), `${id}: clothes and a face`);
    if (id !== FIRST_DRIVER) assert.ok(j.meshes.some((m) => m.primitives.some((p) => p.targets?.length === 9) && m.extras?.targetNames?.[0] === 'blink'), `${id}: a blink, and a mouth to speak with`);
    assert.ok(buf.length < 2e6, `${id}: ${(buf.length / 1e6).toFixed(1)} MB`);
    assert.ok(fs.statSync(new URL(`../public/assets/thumbs/drivers/${id}.webp`, import.meta.url)).size > 1000, `${id}: a portrait`);
    assert.ok(credits.includes(`\`${file}\``), `${id}: a credit`);
  }
});

test('a driver asked for by a name this game does not know is the first one', () => {
  for (const id of DRIVER_IDS) assert.equal(driverId(id), id);
  for (const id of [undefined, null, '', 'nobody', 'constructor', '__proto__', 7, {}]) assert.equal(driverId(id), FIRST_DRIVER);
});

test('hands at ease on the wheel: whichever way the wheel leans and the arms come up to it, the wrists all but straight, the palm round the rim', async () => {
  const THREE = await import('three'), { rimHold, ik } = await import('../src/render/Person.js'), V = (x, y, z) => new THREE.Vector3(x, y, z);
  let worst = 0; const bends = [];
  for (const lean of [0.15, 0.4, 0.65]) for (const low of [0.1, 0.25, 0.4]) for (const far of [0.36, 0.46]) for (const at of [-0.7, -0.3, 0.17, 0.6, 1.1]) for (const sd of [1, -1]) {
    // (a wheel leaning back by `lean`, its hub `low` under the shoulders and `far` ahead of them; the left hand's shoulder at +x)
    const W = { hub: V(0, 0, 0), axis: V(0, Math.sin(lean), -Math.cos(lean)), up0: V(0, Math.cos(lean), Math.sin(lean)), right0: V(-1, 0, 0), R: 0.19, tube: 0.016 };
    const a = V(sd * 0.19, low, -far), hint = V(sd * 0.5, -1, -0.22), round = sd > 0 ? at : Math.PI - at, elbow = V(0, 0, 0), f = V(0, 0, 0); let h = rimHold(W, round, sd, 0);
    for (let k = 0; k < 6; k++) { ik(a, h.wrist, 0.28, 0.25, hint, elbow); f.subVectors(h.wrist, elbow).normalize(); h = rimHold(W, round, sd, 0, 1, f); }
    const bend = f.angleTo(h.knuck.clone().sub(h.wrist)) / DEG; bends.push(bend); worst = Math.max(worst, bend);
    const off = h.knuck.clone().sub(h.grip); off.addScaledVector(h.tang, -off.dot(h.tang));
    assert.ok(off.length() < W.tube + 0.03 && off.length() > W.tube + 0.005, `the knuckles ${(off.length() * 1000).toFixed(0)} mm off the rim's middle`);
    assert.ok(h.across.dot(h.tang) > 0.7 && Math.abs(h.across.dot(h.knuck.clone().sub(h.wrist).normalize())) < 0.25, 'the forefinger up the rim, the thumb along it');
  }
  bends.sort((p, q) => p - q);
  assert.ok(worst < 46, `a wrist bent ${worst.toFixed(0)} degrees`); assert.ok(bends[bends.length >> 1] < 16, `${bends[bends.length >> 1].toFixed(0)} degrees, most of the time`);
});
