// Shaders compiled ahead of the frame that needs them (render/Renderer.js warm): three.js's compile, with a part's lights
// counted as the frames count them.
//
// three.js compiles a material's shader for the count of lights it is drawn under. Asked to compile a part of a scene
// (renderer.compile(part, camera, scene)), it gathers the scene's lights and then the part's own on top: a part that is
// already in the scene and carries lights (the player's truck: its headlamps) has them counted twice, and its shaders
// are made for lamps that aren't there, the real ones still to compile when a frame comes to them. And the count is
// left behind for the next frame's shadow pass, which then makes its own shaders over again for it. So such a part is
// out of its parent's list while it is compiled: the scene's lights without it, then its own, each once.

/** Whether something carries a light that is on (as three.js gathers them: the visible ones). */
function lit(o) {
  let has = false;
  o.traverseVisible((c) => { if (c.isLight) has = true; });
  return has;
}

function within(o, scene) {
  for (let p = o.parent; p; p = p.parent) if (p === scene) return true;
  return false;
}

/** gl.compile(part, camera, scene): the shaders `part` is drawn with in `scene` (part: the scene itself, something in it, or something about to join it). */
export function compilePart(gl, part, camera, scene) {
  const from = part !== scene && within(part, scene) && lit(part) ? part.parent.children : null;
  const at = from ? from.indexOf(part) : -1;
  if (at >= 0) from.splice(at, 1);
  try { gl.compile(part, camera, scene); } finally { if (at >= 0) from.splice(at, 0, part); }
}

/**
 * Waits for shaders handed to the graphics card (three.js's programs) to be built, the page going on meanwhile. The card says
 * when each is ready, where the browser can ask without waiting (KHR_parallel_shader_compile); where it can't, they are waited
 * for one at a time with a breath between, and never all in one go: a page (and the graphics process with it) that stands still
 * for a quarter of a minute is taken for hung, and the card is taken away. onReady(n, of): how many are; most: ms it waits.
 */
export function built(renderer, programs, { onReady = null, most = 30000, now = () => performance.now(), later = setTimeout } = {}) {
  const gl = renderer.getContext(), asks = renderer.extensions.has('KHR_parallel_shader_compile'), t0 = now(); let left = programs.slice();
  return new Promise((resolve) => {
    const check = () => {
      left = left.filter((p) => p.program !== undefined);           // (let go meanwhile)
      if (asks) left = left.filter((p) => !p.isReady());
      else if (left.length) gl.getProgramParameter(left.shift().program, gl.LINK_STATUS);
      onReady?.(programs.length - left.length, programs.length);
      if (!left.length || now() - t0 > most) resolve(); else later(check, asks ? 16 : 0);
    };
    check();
  });
}

/** Waits for the graphics card to be done with what it has been sent, the page going on meanwhile. Resolves with the ms it took. */
export function settled(gl, { most = 20000, now = () => performance.now(), later = setTimeout } = {}) {
  const t0 = now(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((resolve) => {
    const check = () => {
      const s = sync && !gl.isContextLost() ? gl.clientWaitSync(sync, 0, 0) : gl.CONDITION_SATISFIED;
      if (s === gl.TIMEOUT_EXPIRED && now() - t0 < most) { later(check, 4); return; }
      if (sync) gl.deleteSync(sync);
      resolve(now() - t0);
    };
    check();
  });
}

const drawable = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;

/**
 * One of each kind of thing a scene draws: its materials, and the ways of drawing one that make another shader of it
 * (instanced, skinned, casting a shadow). `mask`: the camera's layers. Something with nothing in it yet is no example.
 */
export function kindsIn(scene, mask = 1) {
  const kinds = new Map();
  scene.traverseVisible((o) => {
    if (!drawable(o) || !(o.layers.mask & mask) || !o.material || !o.geometry) return;
    const list = Array.isArray(o.material) ? o.material : [o.material], range = o.geometry.drawRange?.count;
    if ((o.isInstancedMesh && !o.count) || range === 0 || !list.some((m) => m.visible)) return;
    const key = `${list.map((m) => m.uuid).join()}|${o.isInstancedMesh ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${o.isBatchedMesh ? 1 : 0}${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!kinds.has(key)) kinds.set(key, o);
  });
  return [...kinds.values()];
}

/**
 * Each kind of thing in the scene drawn once, a few at a time, the card left to finish each lot before the next. A shader
 * that is built is still made ready for the card the first time it draws, and the pictures and shapes it draws with are
 * handed over then: all of them in the first picture, that was one job of many seconds for a slow card, the game just
 * opened and standing still, and Windows took the card away from it.
 *
 * draw(): draws the scene; done(): resolves with the ms the card took over it (settled). The lots grow while the card is
 * quick about them and shrink when it is not. onStep(n, of): how many are done.
 */
export async function drawKinds(scene, mask, draw, done, { onStep = null, most = 90000, now = () => performance.now() } = {}) {
  const kinds = kindsIn(scene, mask), all = [], t0 = now();
  scene.traverse((o) => { if (drawable(o)) { all.push([o, o.layers.mask]); o.layers.mask = 0; } });
  const masks = new Map(all);
  let n = 0, lot = 2;
  try {
    while (n < kinds.length && now() - t0 < most) {
      const some = kinds.slice(n, n + lot), culled = some.map((o) => o.frustumCulled);
      for (const o of some) { o.layers.mask = masks.get(o); o.frustumCulled = false; }     // (behind the camera too: it will turn)
      let ms = 0;
      try { draw(); ms = await done(); } finally { some.forEach((o, i) => { o.layers.mask = 0; o.frustumCulled = culled[i]; }); }
      n += some.length;
      onStep?.(n, kinds.length);
      lot = ms < 40 ? Math.min(16, lot * 2) : ms > 250 ? Math.max(1, lot >> 1) : lot;
    }
  } finally { for (const [o, m] of all) o.layers.mask = m; }
  return n;
}
