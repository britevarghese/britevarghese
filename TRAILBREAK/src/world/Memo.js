// The ground remembered, for the trucks of the people of the world (game/Rides.js): the same world, but that its terrain
// (the land with the relief of its rock and the wear of its tracks: most of what a step of a truck's physics costs, asked
// some forty times a step, 480 steps a second, at nearly the same places) is worked out once at points 10 cm apart and
// kept, and read between them. Ruts, logs, rocks, props and water are the world's own as they are now, and what a truck
// does to the ground it does to the world's. Your own truck feels the ground itself.
const STEP = 0.1, SIDE = 32, KEEP = 900;                   // m between points; points along a tile's side; tiles kept (4 MB)

/** A map (World.js) with its terrain remembered. */
export function memoWorld(world) {
  const tiles = new Map(); let was = NaN, tile = null;
  const at = (i, k) => {
    const a = Math.floor(i / SIDE), b = Math.floor(k / SIDE), key = (a + 32768) * 65536 + b + 32768;
    if (key !== was) {
      tile = tiles.get(key); was = key;
      if (!tile) { if (tiles.size >= KEEP) tiles.delete(tiles.keys().next().value); tiles.set(key, tile = new Float32Array(SIDE * SIDE).fill(NaN)); }
    }
    const o = (k - b * SIDE) * SIDE + i - a * SIDE, h = tile[o];
    return h === h ? h : (tile[o] = world.terrain(i * STEP, k * STEP));
  };
  const own = {
    terrain(x, z) {
      const fx = x / STEP, fz = z / STEP, i = Math.floor(fx), k = Math.floor(fz), u = fx - i, v = fz - k;
      return (at(i, k) * (1 - u) + at(i + 1, k) * u) * (1 - v) + (at(i, k + 1) * (1 - u) + at(i + 1, k + 1) * u) * v;
    },
  };
  return through(world, own);
}

/** The open world (OpenWorld.js) of such maps; or a single map, as it is. */
export function memoGround(world) {
  if (!world.regions) return memoWorld(world);
  const maps = new Map(), of = (r) => { let m = maps.get(r); if (!m) maps.set(r, m = { ...r, world: memoWorld(r.world) }); return m; };
  return through(world, { regionAt(x, z) { const r = world.regionAt(x, z); return r ? of(r) : r; } });
}

/** The world with some of its own answers in place of its (own); whatever changes it changes the world itself. */
function through(world, own) {
  const W = Object.create(world);
  for (const k of ['deform', 'fill', 'shove', 'strike', 'settle', 'breakKey', 'setBoards', 'setProps', 'setWet']) if (typeof world[k] === 'function') own[k] = (...a) => world[k](...a);
  return Object.assign(W, own);
}
