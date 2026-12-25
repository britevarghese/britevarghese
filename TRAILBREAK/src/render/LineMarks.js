// The painted lines (a map's `lines`: { track: colour }): a dash of paint on the ground every few metres down the middle of
// the track, worn at its edges, laid over whatever is there, so there is always one to look for past the next rock.
import * as THREE from 'three';

function splodge() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), g = x.createImageData(128, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) { const u = Math.abs(i / 127 * 2 - 1), v = Math.abs(j / 63 * 2 - 1), e = Math.max(u ** 4, v ** 3) + 0.22 * Math.sin(i * 0.31 + 3 * Math.sin(j * 0.2)) * Math.max(u, v) ** 3, n = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, r = n - Math.floor(n), k = (j * 128 + i) * 4; g.data[k] = g.data[k + 1] = g.data[k + 2] = 225 + 30 * r; g.data[k + 3] = e < 0.72 ? (r < 0.1 + 0.25 * e ? 90 : 235) : 0; }
  x.putImageData(g, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class LineMarks {
  constructor(world, parent) {
    const lines = world.map.lines, P = [], N = [], U = [], C = [], I = [], col = new THREE.Color(), p = {}, NX = 6, NZ = 3, LONG = 0.95, WIDE = 0.34;
    for (const L of world.worn?.lines || []) {
      if (!(L.name in lines)) continue; col.setHex(lines[L.name]); let k = 0;
      for (let s = 4; s < L.len - 4; s += 6.5, k++) {
        if (!world.worn.pointAt(L, s, p)) continue; const { x, z, dx, dz } = p, b = P.length / 3; if (world.water(x, z) > world.terrain(x, z)) continue;
        for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const a = (i / NX - 0.5) * LONG, o = (j / NZ - 0.5) * WIDE, X = x + dx * a - dz * o, Z = z + dz * a + dx * o; P.push(X, world.terrain(X, Z) + 0.035, Z); N.push(0, 1, 0); U.push(i / NX, j / NZ); C.push(col.r, col.g, col.b); }
        for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = b + j * (NX + 1) + i; I.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: splodge(), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 })); this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; this.mesh.name = 'painted lines'; parent.add(this.mesh);
  }
}
