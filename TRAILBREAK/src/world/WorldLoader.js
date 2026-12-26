// The open world's maps (world/maps/world.js). The installed game comes with them ready built (tools/maps.mjs, MapFile.js):
// each is read from its file. Where there are none (the game served from its sources), or a friend's computer has no file
// of its own, they are built, or fetched, in the browser: each map in a worker of its own, a few at once, a stretch
// as soon as the maps either side of it are in; each kept in the browser's storage once built, so the next visit takes
// it from there. The map the trucks start on comes first: the game starts on it, and the rest join the world as they
// come in (world/OpenWorld.js, render/WorldView.js), with no loading screen between them: the one the truck is
// nearest and looking toward first (score: lower first; a map another is waiting on as soon as that one), so what's
// ahead is in long before what's behind.
import { REGIONS, regionById } from './maps/world.js';
import { seamsFor, needs } from './BigWorldGen.js';
import { landform } from './WorldGen.js';
import { fingerprint } from './MapFile.js';

const DB = 'trailbreak-world', STORE = 'maps';

// ---------------------------------------------------------------- what the maps are built by
/** The fingerprint of everything a map is built from (MapFile.js), as the game has it. */
const buildVersion = () => fingerprint([new URL('./BigWorldGen.js', import.meta.url).href, new URL('./Breakables.js', import.meta.url).href], (u) => fetch(u).then((r) => r.text()), (n) => fetch(`/assets/maps/coast/${n}.bin`).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)));

/** Whether the game is played on the computer it is served from (the installed game): its files are on this disk. */
const here = () => ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);

/** The maps that came ready built with the game (tools/maps.mjs), if they are what this one would build: { id: bytes }. */
async function comeWith(version) {
  try { const r = await fetch('/assets/world/index.json', { cache: 'no-store' }), I = r.ok ? await r.json() : null; return I && I.version === version ? I.maps : {}; } catch { return {}; }
}

// ---------------------------------------------------------------- the browser's storage
const req = (r) => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });

/** What earlier versions of the generator built goes from storage (the worker keeps what this one builds). */
async function sweep(version) {
  if (typeof indexedDB === 'undefined') return;
  const o = indexedDB.open(DB, 1);
  o.onupgradeneeded = () => o.result.createObjectStore(STORE);
  const db = await req(o);
  const keys = await req(db.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys());
  const old = keys.filter((k) => !String(k).endsWith(`@${version}`));
  if (old.length) { const t = db.transaction(STORE, 'readwrite'); for (const k of old) t.objectStore(STORE).delete(k); await new Promise((ok) => { t.oncomplete = ok; t.onerror = ok; }); }
  db.close();
}

/** The storage let go of: the maps are in files beside it (some 400 MB, kept there by versions that built them here). */
function clearStorage() { if (typeof indexedDB !== 'undefined') try { indexedDB.deleteDatabase(DB); } catch { /* kept, then */ } }

/** Builds the open world's maps (or takes them from storage). */
export class WorldLoader {
  /** onProgress(id, fraction, label): a map's progress. */
  constructor({ onProgress = () => {} } = {}) {
    this.onProgress = onProgress;
    const cores = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || 8;
    // maps built at once (workers), and building now
    this.limit = mem <= 4 ? 1 : Math.max(1, Math.min(3, cores - 1));
    this.busy = 0;
    this.waiting = [];
    this.files = {};              // the maps on this computer's disk beside the game: id -> bytes
    this.from = {};               // id -> 'installed' (its file) | 'stored' | 'fetched' (a friend's file) | 'built'
    // which map next: score(id), lower first (the game's: how far off and how far round from the way it looks); by
    // default how far each is from the start map
    this.score = null;
  }

  /** A worker slot (at most `limit` maps at once; the start map's (and those it waits on) first, then the best scored waiting). */
  async slot(first, id) {
    if (this.busy < this.limit) { this.busy++; return; }
    await new Promise((r) => this.waiting.push({ r, id, first }));
  }
  free() { this.busy--; this.pump(); }
  /** Slots free: to the maps waiting, the start map's first, then the best scored. */
  pump() {
    while (this.waiting.length && this.busy < this.limit) {
      let bi = 0, bs = Infinity;
      this.waiting.forEach((w, i) => { const sc = w.first ? -Infinity : this.rank(w.id); if (sc < bs) { bs = sc; bi = i; } });
      this.busy++;
      this.waiting.splice(bi, 1)[0].r();
    }
  }

  /**
   * The game under way: fewer maps built at once, so the game keeps the cores it draws with (half of them, less one, for
   * the workers; on a four-core laptop every core but one building maps held the game up while the world came in).
   */
  playing() {
    const cores = navigator.hardwareConcurrency || 2;
    this.limit = Math.min(this.limit, Math.max(1, Math.floor(cores / 2) - 1));
  }

  /** A map's place in the queue: its own score, or a better one of a map waiting on it (whatever that waits on). */
  rank(id, seen = new Set()) {
    if (seen.has(id)) return Infinity;
    seen.add(id);
    let sc = (this.score || this.startScore)(id);
    for (const R of REGIONS) if (needs(R.id).includes(id)) sc = Math.min(sc, this.rank(R.id, seen));
    return sc;
  }
  /** (Before the game is going: how far a map's square is from the start map's middle.) */
  startScore(id) {
    const R = regionById(id), S = regionById(this.start || REGIONS[0].id), h = (R.map.half ?? (R.map.size || 2048) / 2);
    return Math.max(0, Math.abs(R.at[0] - S.at[0]) - h, Math.abs(R.at[1] - S.at[1]) - h);
  }

  /** One map in a worker: from its file (file: { url, here }), or from storage under `key`, else built there (and kept). */
  async inWorker(id, seams, key, first = false, file = null) {
    await this.slot(first, id);
    try {
      return await new Promise((resolve, reject) => {
        const w = new Worker(new URL('./worldWorker.js', import.meta.url), { type: 'module' });
        w.onmessage = ({ data: m }) => {
          if (m.progress !== undefined) { this.onProgress(id, m.progress, m.label); return; }
          w.terminate();
          if (m.error) reject(new Error(`${id}: ${m.error}`)); else { this.from[id] = m.from; resolve(m.data); }
        };
        w.onerror = (e) => { w.terminate(); reject(new Error(`${id}: ${e.message || 'the worker failed'}`)); };
        w.postMessage({ id, seams, key, file });
      });
    } finally { this.free(); }
  }

  /** The maps to build before a map can be: those it is laid onto, and theirs (and it). */
  static before(id, out = new Set()) {
    if (!out.has(id)) { out.add(id); for (const n of needs(id)) WorldLoader.before(n, out); }
    return out;
  }

  /**
   * Build (or fetch) every map, the start one first (after the ones it is laid onto, built but kept back): onRegion(id,
   * data) for each as it is ready, one at a time, the start map's first, then of those ready the best scored. Resolves
   * when they are all in; one that can't be had is tried once more, then left out: onLost(id, error) (the start map's: there is
   * nothing to start on).
   */
  async load(start, onRegion, onLost = (id, e) => { throw e; }) {
    this.start = start;
    this.startScore = this.startScore.bind(this);
    const version = await buildVersion().catch((e) => { console.warn('world version', e); return null; });
    // (ready built, beside the game: read from the disk, and nothing kept a second time)
    const files = version ? await comeWith(version) : {}, local = here();
    this.files = local ? files : {};
    if (local && REGIONS.every((R) => files[R.id])) clearStorage(); else if (version) await sweep(version).catch(() => {});
    const done = new Map(), builds = new Map(), early = WorldLoader.before(start);
    let first = null;
    const build = (id) => {
      if (!builds.has(id)) builds.set(id, (async () => {
        for (const n of needs(id)) await build(n);
        const make = () => this.inWorker(id, seamsFor(id, done), version && `${id}@${version}`, early.has(id), files[id] ? { url: `/assets/world/${id}.world?v=${version}`, here: local } : null);
        const data = await make().catch(async (e) => { console.warn(`map ${id}, again`, e); await new Promise((r) => { setTimeout(r, 1500); }); return make(); });
        const R = regionById(id);
        await R.map.load?.();
        data.map = R.map; data.farHeight = landform(R.map).farHeight;
        done.set(id, data);
        this.onProgress(id, 1, 'Ready');
        return data;
      })());
      return builds.get(id);
    };
    // the maps join one at a time, the start map's turn first; then of those ready, the best scored
    const ready = [];
    let joining = null;
    const next = async () => {
      while (ready.length) {
        const sc = (r) => (this.score || this.startScore)(r.id);
        const r = ready.splice(ready.indexOf(ready.reduce((a, b) => (sc(b) < sc(a) ? b : a))), 1)[0];
        try { await onRegion(r.id, r.data); r.done(); } catch (e) { r.fail(e); }
      }
      joining = null;
    };
    const join = async (id) => {
      const data = await build(id);
      if (id === start) return onRegion(id, data);
      await first;
      await new Promise((done, fail) => { ready.push({ id, data, done, fail }); joining ||= next(); });
    };
    // the start map first; the rest as there are workers free (each stretch after the maps either side)
    first = join(start);
    const own = (id, p) => p.catch((e) => onLost(id, e));
    await Promise.all([own(start, first), ...REGIONS.filter((R) => R.id !== start).map((R) => own(R.id, join(R.id)))]);
  }
}
