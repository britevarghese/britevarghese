// The maps of the open worlds, built once and written as files the game reads (world/MapFile.js), so that nobody's
// computer has to build them: the Windows installer is made with all of them in it (.github/workflows/trailbreak-windows.yml).
// They are not in the repository (some 180 MB).
//
//   node tools/maps.mjs [folder] [ids...]      into public/assets/world unless told otherwise; every map unless some are named
//   node tools/maps.mjs check [folder]         whether those there are all there, whole, and what this game would build
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateRegionWith, seamsFor, needs } from '../src/world/BigWorldGen.js';
import { World } from '../src/world/World.js';
import { landform } from '../src/world/WorldGen.js';
import { REGIONS, WORLDS, regionById, useWorld, worldOf } from '../src/world/maps/world.js';
import { packMap, unpackMap, fingerprint } from '../src/world/MapFile.js';

const HERE = fileURLToPath(new URL('..', import.meta.url));
/** What the maps are built by just now (as world/WorldLoader.js reckons it in the game). */
export const versionNow = () => fingerprint(['BigWorldGen', 'Breakables'].map((f) => new URL(`../src/world/${f}.js`, import.meta.url).href), async (u) => fs.readFileSync(fileURLToPath(u), 'utf8'), async (n) => fs.readFileSync(path.join(HERE, 'public/assets/maps/coast', `${n}.bin`)));

/** One map built as the game's own worker builds it (world/worldWorker.js), its neighbours read from the folder. */
export async function buildMap(id, dir) {
  useWorld(worldOf(id));
  const read = (n) => { const b = fs.readFileSync(path.join(dir, `${n}.world`)); return unpackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const d = await generateRegionWith(id, seamsFor(id, new Map(await Promise.all(needs(id).map(async (n) => [n, await read(n)])))), { yieldEvery: 1e9 }), R = regionById(id);
  await R.map.load?.();
  const W = new World({ ...d, map: R.map, farHeight: landform(R.map).farHeight });
  d.roadside = W.roadside; if (W.highway) d.highway = W.highway;
  delete d.map; delete d.farHeight;
  const parts = await packMap(d), file = path.join(dir, `${id}.world`), f = fs.openSync(`${file}.part`, 'w'); let size = 0;
  for (const p of parts) { fs.writeSync(f, p); size += p.length; }
  fs.closeSync(f); fs.renameSync(`${file}.part`, file);
  return size;
}

if (!isMainThread) buildMap(workerData.id, workerData.dir).then((size) => parentPort.postMessage({ size }));
else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === 'check') {
  const dir = path.resolve(process.argv[3] || path.join(HERE, 'public/assets/world')), I = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), now = await versionNow(), wrong = [];
  if (I.version !== now) wrong.push(`built by ${I.version}, and this game would build ${now}`);
  for (const w of Object.keys(WORLDS)) { useWorld(w); for (const R of REGIONS) { const f = path.join(dir, `${R.id}.world`); if (!I.maps[R.id]) wrong.push(`no ${R.id}`); else if (!fs.existsSync(f) || fs.statSync(f).size !== I.maps[R.id]) wrong.push(`${R.id} is not whole`); } }
  if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); }
  console.log(`${Object.keys(I.maps).length} maps, as this game would build them (${now})`);
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder = path.join(HERE, 'public/assets/world'), ...some] = process.argv.slice(2), dir = path.resolve(folder), t0 = Date.now(); fs.mkdirSync(dir, { recursive: true });
  // (which waits on which: a stretch is laid onto the maps either side)
  const wait = new Map(); for (const w of Object.keys(WORLDS)) { useWorld(w); for (const R of REGIONS) wait.set(R.id, needs(R.id)); }
  const want = new Set(), add = (id) => { if (!wait.has(id)) throw new Error(`no map called ${id}`); if (!want.has(id)) { want.add(id); wait.get(id).forEach(add); } }; (some.length ? some : [...wait.keys()]).forEach(add);
  const version = await versionNow(), sizes = {}, going = new Set(), threads = Math.max(1, Math.min(4, os.availableParallelism()));
  await new Promise((done, fail) => {
    const next = () => {
      const left = [...want].filter((id) => !sizes[id] && !going.has(id)); if (!left.length && !going.size) { done(); return; }
      for (const id of left) {
        if (going.size >= threads) break;
        if (!wait.get(id).every((n) => sizes[n])) continue;
        going.add(id); const t = Date.now(), w = new Worker(fileURLToPath(import.meta.url), { workerData: { id, dir }, resourceLimits: { maxOldGenerationSizeMb: 3000 } });
        w.once('message', ({ size }) => { going.delete(id); sizes[id] = size; console.log(`${id.padEnd(11)} ${(size / 1e6).toFixed(1).padStart(6)} MB in ${((Date.now() - t) / 1000).toFixed(0)} s`); next(); }); w.once('error', fail);
      }
    };
    next();
  });
  // (written last: a folder without it is not whole)
  fs.writeFileSync(path.join(dir, 'index.json'), `${JSON.stringify({ version, maps: sizes })}\n`);
  console.log(`${Object.keys(sizes).length} maps, ${(Object.values(sizes).reduce((a, b) => a + b, 0) / 1e6).toFixed(0)} MB, version ${version}, in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
