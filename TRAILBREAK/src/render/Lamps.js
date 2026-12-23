// The glass of the lamps: a lens moulded in ribs that catch the light, and, lit, a light behind it with a shape: a head
// lamp burns where its bulb is and falls off across the bowl, a tail lamp glows in the cells of its reflector.
import * as THREE from 'three';

/**
 * Tell a head lamp's glass where each of its lenses is (its attribute `bulb`: the middle across and up, half the width,
 * half the height): the pieces that lie over each other make one lens, a pair of round lamps two. A lens with one of
 * the bulbs (geometries, that glow themselves) behind it, smaller than itself, only takes a haze of its light (width -1).
 */
export function findBulbs(g, bulbs = []) {
  const lenses = pieces(g);
  for (const b of bulbs) for (const q of pieces(b)) {
    const x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2, w = q[2] - q[0], h = q[3] - q[1];
    const l = lenses.find((k) => x > k[0] && x < k[2] && y > k[1] && y < k[3] && w < 0.6 * (k[2] - k[0]) && h < 0.8 * (k[3] - k[1]));
    if (l) l.bulb = true;
  }
  const pos = g.attributes.position, n = pos.count, out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), l = lenses.find((q) => x >= q[0] - 1e-4 && x <= q[2] + 1e-4 && y >= q[1] - 1e-4 && y <= q[3] + 1e-4) || [x - 1, y - 1, x + 1, y + 1];
    const w = Math.max(0.01, (l[2] - l[0]) / 2), h = Math.max(0.01, (l[3] - l[1]) / 2);
    out.set([(l[0] + l[2]) / 2, (l[1] + l[3]) / 2, l.bulb ? -1 : w, h], i * 4);
  }
  g.setAttribute('bulb', new THREE.BufferAttribute(out, 4));
  return lenses;
}

/** A geometry's pieces that lie clear of each other, seen from the front: [x0, y0, x1, y1] each. */
function pieces(g) {
  const pos = g.attributes.position, idx = g.index, n = pos.count, up = new Int32Array(n).map((_, i) => i), seen = new Map();
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
    if (seen.has(k)) up[root(i)] = root(seen.get(k)); else seen.set(k, i);
  }
  for (let t = 0; t < (idx ? idx.count : n); t += 3) {
    const a = root(idx ? idx.getX(t) : t);
    for (const s of [1, 2]) up[root(idx ? idx.getX(t + s) : t + s)] = a;
  }
  const boxes = new Map();
  for (let i = 0; i < n; i++) {
    const r = root(i), x = pos.getX(i), y = pos.getY(i), b = boxes.get(r);
    if (!b) boxes.set(r, [x, y, x, y]); else { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  }
  const lenses = [];
  for (let b of [...boxes.values()].sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]))) {
    const over = lenses.find((l) => b[0] < l[2] && b[2] > l[0] && b[1] < l[3] && b[3] > l[1]);
    if (over) { over[0] = Math.min(over[0], b[0]); over[1] = Math.min(over[1], b[1]); over[2] = Math.max(over[2], b[2]); over[3] = Math.max(over[3], b[3]); } else lenses.push([...b]);
  }
  return lenses;
}

/**
 * Make a material (this truck's own copy) a lamp's lens. The lens's geometry is in the design frame (metres).
 * bulb: a head lamp's glass, lit from the middle of each lens (findBulbs has been over its geometry); without: a tail
 * lamp's, in cells. cell: the ribs' and cells' pitch, metres. rib: how deep the ribs are cut. bowl: a lens drawn solid,
 * a plain white disc: its reflector's bowl shaded into it, darker toward the rim.
 */
export function lampLens(m, { bulb = false, cell = 0.022, rib = 0.22, bowl = false } = {}) {
  const u = { uLensCell: { value: new THREE.Vector2(6.2831853 / cell, rib) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLens;\nvarying vec3 vLensN;' + (bulb ? '\nattribute vec4 bulb;\nvarying vec4 vBulb;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLens = position; vLensN = normal;' + (bulb ? ' vBulb = bulb;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLens;\nvarying vec3 vLensN;\nuniform vec2 uLensCell;' + (bulb ? '\nvarying vec4 vBulb;' : ''))
      // (the ribs: across a lens that faces back by its width, one round the corner by its length; gone before they shimmer)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 lensQ = vec2(abs(vLensN.z) > abs(vLensN.x) ? vLens.x : vLens.z, vLens.y) * uLensCell.x;
        float lensNear = 1.0 - smoothstep(0.7, 2.6, length(fwidth(lensQ)));
        normal = normalize(normal + uLensCell.y * lensNear * vec3(sin(lensQ.x), 0.6 * sin(lensQ.y), 0.0));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (bulb ? `
        vec2 bulbD = (vLens.xy - vBulb.xy) / (0.5 * vBulb.zw);
        float bulbHot = vBulb.z < 0.0 ? 0.0 : exp(-dot(bulbD, bulbD));
        totalEmissiveRadiance *= (vBulb.z < 0.0 ? 0.2 : 0.4) + 1.6 * bulbHot;
        diffuseColor.a = mix(diffuseColor.a, 1.0, 0.92 * bulbHot * min(1.0, emissive.r));` + (bowl ? `
        diffuseColor.rgb *= 0.16 + 0.6 * bulbHot;` : '') : `
        vec2 cellC = 0.5 + 0.5 * cos(lensQ); cellC *= cellC;
        totalEmissiveRadiance *= mix(0.85, 0.78 + 0.9 * cellC.x * cellC.y, lensNear);`));
  };
  m.customProgramCacheKey = () => (bulb ? bowl ? 'lens-bowl' : 'lens-bulb' : 'lens-cells');
  return m;
}
