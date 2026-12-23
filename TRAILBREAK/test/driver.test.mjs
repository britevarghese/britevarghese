// The driver as a person: his lids and eyes (render/Face.js, render/Posture.js) and the seats he sits in (render/Seats.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { Posture } from '../src/render/Posture.js';
import { OWN_SEATS } from '../src/render/Seats.js';
import { TRUCK_IDS, truckSpec } from '../src/physics/trucks.js';

// ('three' is the game's own copy, as index.html's import map has it)
const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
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
