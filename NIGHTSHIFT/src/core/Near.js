// Copies placed near to an origin of their own. An InstancedMesh's matrices, and the corners of a mesh, are 32-bit
// numbers on the graphics card: two hundred kilometres from the map's corner, where Kannur is, those come in steps of
// 16 mm. Placed by the map's own coordinates every corner of a car, a tree, a number plate was moved to the nearest such
// step: panels dented, gaps ragged round the doors, all of it trembling as it moved. So a set of meshes is given an
// origin a little way off, the copies are placed from there (setMatrixAt still takes the map's coordinates), and the
// renderer's own sums, which are 64-bit, take care of the rest.
const STEP = 256;   // (the origin follows the viewer in such steps)

function setMatrixAt(i, m) {
  const a = this.instanceMatrix.array, e = m.elements, o = i * 16, p = this.position;
  for (let k = 0; k < 16; k++) a[o + k] = e[k];
  a[o + 12] = e[12] - p.x; a[o + 13] = e[13] - p.y; a[o + 14] = e[14] - p.z;
}

// one mesh whose copies are set once: its origin by the first of them, say
export function nearTo(mesh, x, z) { mesh.setMatrixAt = setMatrixAt; mesh.position.set(Math.round(x), 0, Math.round(z)); mesh.updateMatrix(); return mesh; }

// meshes whose copies are all placed anew each time: at(x, z) first, then every copy
export class Near {
  constructor() { this.x = 0; this.z = 0; this.meshes = new Set(); }
  add(mesh) { mesh.setMatrixAt = setMatrixAt; mesh.position.set(this.x, 0, this.z); this.meshes.add(mesh); return mesh; }
  drop(mesh) { this.meshes.delete(mesh); }
  at(x, z) {
    x = Math.round(x / STEP) * STEP; z = Math.round(z / STEP) * STEP;
    if (x === this.x && z === this.z) return;
    this.x = x; this.z = z;
    for (const m of this.meshes) m.position.set(x, 0, z);
  }
}
