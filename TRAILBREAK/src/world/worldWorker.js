// One map of the open world off the main thread (world/WorldLoader.js): { id, seams, key, file } in; its data out (its
// arrays handed over, not copied): read from its file where the game came with one ({ url, here: on this computer }), or
// from the browser's storage if it was built or fetched before (under `key`), else built and kept there, with its
// progress on the way.
import { generateRegionWith } from './BigWorldGen.js';
import { World } from './World.js';
import { regionById, useWorld, worldOf } from './maps/world.js';
import { landform } from './WorldGen.js';
import { unpackMap } from './MapFile.js';

const DB = 'trailbreak-world', STORE = 'maps';
const req = (r) => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  return req(r).catch(() => null);
}

/** The arrays in a map's data, to hand over. */
function buffers(d) {
  const out = new Set();
  for (const v of [d.heights, d.surface, d.water, ...Object.values(d.trees)]) if (ArrayBuffer.isView(v)) out.add(v.buffer);
  return [...out];
}

/** The map in its file, or null if that can't be read (it is built then). */
async function fromFile(file) {
  try { const r = await fetch(file.url); return r.ok ? await unpackMap(await r.arrayBuffer()) : null; } catch (e) { console.warn('map file', file.url, e); return null; }
}

self.onmessage = async ({ data: { id, seams, key, file } }) => {
  try {
    useWorld(worldOf(id));
    let from = 'installed';
    const whole = file?.here ? await fromFile(file) : null;
    if (whole) { self.postMessage({ id, data: whole, from }, buffers(whole)); return; }
    const db = key ? await openDb() : null;
    let d = db ? await req(db.transaction(STORE, 'readonly').objectStore(STORE).get(key)).catch(() => null) : null;
    from = 'stored';
    let keep = false;
    if (!d && file) { d = await fromFile(file); if (d) { from = 'fetched'; keep = true; } }
    if (!d) from = 'built';
    if (!d) d = await generateRegionWith(id, seams, { yieldEvery: 128, onProgress: (f, label) => self.postMessage({ id, progress: f, label }) });
    if (!d.roadside) {
      // its young trees and roadside things placed here too, so the game has only to find them a place in its lists
      // when the map comes in (World does this once, on the data)
      const R = regionById(id);
      await R.map.load?.();
      const W = new World({ ...d, map: R.map, farHeight: landform(R.map).farHeight });
      d.roadside = W.roadside; if (W.highway) d.highway = W.highway;
      delete d.map; delete d.farHeight;
      keep = true;
    }
    if (keep) {
      if (db) {
        self.postMessage({ id, progress: 1, label: 'Keeping it for next time' });
        const t = db.transaction(STORE, 'readwrite');
        t.objectStore(STORE).put(d, key);
        await new Promise((ok) => { t.oncomplete = ok; t.onerror = ok; t.onabort = ok; });
      }
    }
    db?.close();
    self.postMessage({ id, data: d, from }, buffers(d));
  } catch (e) {
    self.postMessage({ id, error: e?.message || String(e) });
  }
};
