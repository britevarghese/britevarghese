// The land's own shade (render/LandShade.js): the height below which each spot is shaded, against a ray walked over the hills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const three = new URL('../public/vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s === 'three') return { url: ${JSON.stringify(three)}, format: 'module', shortCircuit: true };
  const r = await next(s, c); return r.url.includes('/vendor/three/') ? { ...r, format: 'module' } : r; }
  export async function load(u, c, next) { return next(u, u.includes('/vendor/three/') ? { ...c, format: 'module' } : c); }`), import.meta.url);
const { shadeRows, LandShade, shadeOf } = await import('../src/render/LandShade.js');
const THREE = await import(three);

const n = 181, cs = 4, h = new Float32Array(n * n);
// (a plateau, a ridge across it, a pit and some rolling ground)
for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const x = i * cs, z = k * cs; h[k * n + i] = 6 * Math.sin(x / 47) * Math.cos(z / 61) + 45 * Math.exp(-(((x + 0.4 * z - 420) / 30) ** 2)) - 30 * Math.exp(-(((x - 200) ** 2 + (z - 480) ** 2) / 2600)); }
const H = (x, z) => { const a = x / cs, b = z / cs, i = Math.floor(a), k = Math.floor(b); if (i < 0 || k < 0 || i >= n - 1 || k >= n - 1) return -4000; const u = a - i, v = b - k, p = k * n + i; return (h[p] * (1 - u) + h[p + 1] * u) * (1 - v) + (h[p + n] * (1 - u) + h[p + n + 1] * u) * v; };

test('a spot is in shade where a ray to the sun meets the land, whichever way the sun is', () => {
  for (const [az, rise] of [[0, 0.3], [0.5, 0.2], [1.2, 0.45], [2.4, 0.18], [3.14, 0.3], [4.4, 0.6], [5.5, 0.25]]) {
    const dx = Math.cos(az), dz = Math.sin(az), s = new Float32Array(n * n); for (const _ of shadeRows(h, s, n, cs, dx, dz, rise)); let same = 0, all = 0, dark = 0;
    for (let k = 3; k < n - 3; k += 3) for (let i = 3; i < n - 3; i += 3) { const x = i * cs, z = k * cs, y = h[k * n + i]; let top = -4000; for (let t = 2; t < 500; t += 2) top = Math.max(top, H(x + dx * t, z + dz * t) - t * rise); const a = top - y > 1.7, b = s[k * n + i] - y > 1.7; all++; if (a) dark++; if (a === b) same++; }
    assert.ok(dark > all * 0.03, `sun at ${az}: ${dark} of ${all} in shade`); assert.ok(same / all > 0.97, `sun at ${az}: ${same} of ${all} as the ray has them`);
  }
});

test('a map keeps one, worked out when the sun has moved, and lights all of it under a high sun', () => {
  const N = n, w = { N, res: cs, origin: -(n - 1) * cs / 2, H: h }, S = shadeOf(w); assert.equal(shadeOf(w), S); assert.ok(S instanceof LandShade); assert.ok(Math.abs(S.height(0, 0) - H((n - 1) * cs / 2, (n - 1) * cs / 2)) < 0.01); assert.equal(S.height(9999, 0), -4000);
  const low = new THREE.Vector3(0.95, 0.2, 0.2).normalize(), high = new THREE.Vector3(0.1, 1, 0.1).normalize(), shaded = () => { let c = 0; for (let q = 0; q < h.length; q++) if (S.s[q] > h[q] + 1.7) c++; return c; };
  S.update(low); assert.ok(shaded() > 1500, `${shaded()}`); const was = S.uniforms.uSunH.value.version; S.update(low); assert.equal(S.uniforms.uSunH.value.version, was, 'not again for nothing');
  for (let k = 0; k < 500 && (S.job || !k); k++) S.update(high); assert.ok(S.uniforms.uSunH.value.version > was); assert.ok(shaded() < 300, `${shaded()} under a high sun`);
});
