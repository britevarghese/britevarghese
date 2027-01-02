// The live picture of the ruts near the truck (render/MudMap.js): what the tyres press is in it, where the shader looks for it, and only what changed is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { MudSkin, SKIN_CELL as C } from '../src/world/MudSkin.js';

const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  const r = await next(s, c); return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r; }
  export async function load(u, c, next) { return next(u, u.includes('/vendor/three/') ? { ...c, format: 'module' } : c); }`), import.meta.url);
const THREE = await import('three'), { MudMap, MUD_UNIFORMS } = await import('../src/render/MudMap.js');

// (a graphics card that keeps what it is sent, and the shader's look-up of it at a point of the world: its nearest pixel)
const card = () => { const P = new Map(); return { P, copyTextureToTexture(src, dst, box, at) { const W = src.image.width; for (let y = box.min.y; y < box.max.y; y++) for (let x = box.min.x; x < box.max.x; x++) P.set((at.y + y - box.min.y) * W + at.x + x - box.min.x, src.image.data[y * W + x]); this.sent = (this.sent || 0) + (box.max.x - box.min.x) * (box.max.y - box.min.y); } }; };
const look = (gl, x, z) => { const px = (q) => ((Math.floor(q / C) % 512) + 512) % 512; return THREE.DataUtils.fromHalfFloat(gl.P.get(px(z) * 512 + px(x)) ?? 0); };
const press = (g, x, z, d = 0.3) => g.stamp(x, z, 0, 1, 0.14, 0.2, d, 0, () => 1, 0.6);

test('a rut is in the picture in the frame it is pressed, in any map, where the world has it; and only it is sent', () => {
  const a = { cx: 0, cz: 0, world: { skin: new MudSkin() } }, b = { cx: -2370, cz: -4910, world: { skin: new MudSkin() } }, M = new MudMap(), gl = card();
  M.update(gl, [a, b], 10, 10); assert.equal(gl.sent, 512 * 512); gl.sent = 0; M.update(gl, [a, b], 11, 12); assert.equal(gl.sent, 0, 'nothing new, nothing sent');
  press(a.world.skin, 5, 7); M.update(gl, [a, b], 11, 12); assert.ok(gl.sent > 0 && gl.sent < 600, `${gl.sent} cells sent`); assert.ok(Math.abs(look(gl, 5, 7) - 0.3) < 0.01); assert.ok(look(gl, 5.3, 7) < -0.02, 'and its bank'); assert.equal(look(gl, 9, 9), 0);
  // (driven to the other map, off the origin and off the 16 m squares of the world: its own ruts, where they are; the first map's not wrapped round into view)
  press(b.world.skin, 3, -6); M.update(gl, [a, b], -2370, -4910); assert.ok(Math.abs(look(gl, -2367, -4916) - 0.3) < 0.01);
  const w = MUD_UNIFORMS.uMudWin.value; let n = 0; for (let x = w.x + C / 2; x < w.z; x += C) for (let z = w.y + C / 2; z < w.w; z += C) if (look(gl, x, z) > 0.1) { n++; assert.ok(Math.hypot(x + 2367, z + 4916) < 0.6, `a rut at ${x}, ${z}`); } assert.ok(n > 4);
  // (and back: still there)
  M.update(gl, [a, b], 10, 10); assert.ok(Math.abs(look(gl, 5, 7) - 0.3) < 0.01);
});

test('another world has none of the last one\'s ruts; the truck has at least 24 m of it every way round', () => {
  const a = { cx: 0, cz: 0, world: { skin: new MudSkin() } }, M = new MudMap(), gl = card(); press(a.world.skin, 5, 7); M.update(gl, [a], 10, 10); assert.ok(look(gl, 5, 7) > 0.2);
  M.update(gl, [{ cx: 0, cz: 0, world: { skin: new MudSkin() } }], 10, 10); assert.equal(look(gl, 5, 7), 0);
  for (const [x, z] of [[0, 0], [7.9, 8.1], [-103.2, 55.5]]) { M.update(gl, [a], x, z); const w = MUD_UNIFORMS.uMudWin.value; assert.ok(Math.min(x - w.x, z - w.y, w.z - x, w.w - z) >= 24); assert.equal(MudMap.holds(x - 4, z - 4, 8), true); } assert.equal(MudMap.holds(900, 900, 8), false);
});
