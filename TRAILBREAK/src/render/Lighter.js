// Lighter copies of a truck's shapes, for when it is seen from a way off (render/TruckModel.js detail): the models are made
// to stand beside, some half a million triangles each, and at thirty metres most of those are smaller than a pixel. Points
// that fall in the same little cube are made one, and the triangles that come to nothing by it left out (render/Gather.js).
// As big a cube as a pixel is, where it is used, and there is nothing to see of it.
//
// Worked out in a worker: a third of a second of work, done a few ms at a time between frames, took a slow computer many
// seconds, and all that time a truck just come along was drawn whole, a million triangles with its shadow.
import * as THREE from 'three';
import { gather } from './Gather.js';

/** Triangles of a shape. */
export const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** A shape as render/Gather.js takes it. */
function plain(g) {
  const seen = new Map(), own = (a) => { let b = seen.get(a); if (!b) seen.set(a, (b = a.byteLength < a.buffer.byteLength * 0.9 ? a.slice() : a)); return b; };      // (a piece of a bigger buffer: that piece alone is copied over)
  const points = (A) => (A.isInterleavedBufferAttribute ? { array: own(A.data.array), size: A.itemSize, count: A.count, normal: A.normalized, step: A.data.stride, from: A.offset } : { array: own(A.array), size: A.itemSize, count: A.count, normal: A.normalized });
  const { position, normal, ...rest } = g.attributes; return { at: points(position), faces: normal ? points(normal) : null, rest: Object.entries(rest).map(([k, A]) => [k, points(A)]), index: g.index ? own(g.index.array) : null };
}

/** What was gathered as a shape of three.js's. */
function build(s) {
  if (!s) return null; const L = new THREE.BufferGeometry(); L.setAttribute('position', new THREE.BufferAttribute(s.at, 3)); if (s.faces) L.setAttribute('normal', new THREE.BufferAttribute(s.faces, 3));
  for (const [k, size, a] of s.rest) L.setAttribute(k, new THREE.BufferAttribute(a, size)); L.setIndex(new THREE.BufferAttribute(s.index, 1)); L.computeBoundingSphere(); return L;
}

/** A shape (BufferGeometry) with its points gathered in cubes `cell` m wide; null if that would hardly make it lighter. */
export function lighter(g, cell) { const work = gather(plain(g), cell); let s; do s = work.next(); while (!s.done); return build(s.value); }

/** The same a little at a time: turn() is awaited between (core/Idle.js idle). */
export async function lighterSlowly(g, cell, turn) { const work = gather(plain(g), cell); for (;;) { const s = work.next(); if (s.done) return build(s.value); await turn(); } }

// the worker, its work given out and not come back yet, and its end when it has had none for a while (its memory goes with it)
let worker = null, broken = false, next = 1, rest = 0; const waits = new Map();
const over = (e) => { broken = true; worker?.terminate(); worker = null; console.warn('lighter shapes', e?.message || e); for (const w of waits.values()) w(null); waits.clear(); };
function ask(shape, cells) {
  if (broken || typeof Worker === 'undefined') return Promise.resolve(null);
  try {
    worker ||= Object.assign(new Worker(new URL('./lighterWorker.js', import.meta.url), { type: 'module' }), { onerror: over, onmessage: ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); w?.(data.error ? null : data.made); } });
    clearTimeout(rest); const id = next++; return new Promise((done) => { waits.set(id, done); worker.postMessage({ id, shape, cells }); }).finally(() => { if (waits.size) return; clearTimeout(rest); rest = setTimeout(() => { if (!waits.size) { worker?.terminate(); worker = null; } }, 15000); });
  } catch (e) { over(e); return Promise.resolve(null); }
}

/** A shape for several sizes of cube, each made of the last that came to something (null: that one didn't): in the worker, or here a little at a time where there is none. */
export async function lighterAway(g, cells, turn) {
  const made = await ask(plain(g), cells); if (made) return made.map(build);
  const out = []; let from = g; for (const c of cells) { const l = await lighterSlowly(from, c, turn); out.push(l); from = l || from; } return out;
}
