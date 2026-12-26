// Every picture three.js works out afresh where each of some eleven thousand things is, though nearly all of them (a car's bolts, a hidden body, the furniture of a street) are
// where they were: a third of the time it took to draw a street. Here a thing's own matrix is made again only if its place, turn or size isn't what it was; what's in it follows as before.
import { Object3D } from 'three';

let on = false;
export function stillMatrices() {
  if (on) return; on = true; const P = Object3D.prototype; P._was = null;
  P.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion, s = this.scale, w = this._was;
      if (w === null || w[0] !== p.x || w[1] !== p.y || w[2] !== p.z || w[3] !== q._x || w[4] !== q._y || w[5] !== q._z || w[6] !== q._w || w[7] !== s.x || w[8] !== s.y || w[9] !== s.z || w[10] !== this.parent) {   // (or it hangs on something else now)
        this.updateMatrix(); if (w === null) this._was = [p.x, p.y, p.z, q._x, q._y, q._z, q._w, s.x, s.y, s.z, this.parent]; else { w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q._x; w[4] = q._y; w[5] = q._z; w[6] = q._w; w[7] = s.x; w[8] = s.y; w[9] = s.z; w[10] = this.parent; } }
    }
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); }
      this.matrixWorldNeedsUpdate = false; force = true;
    }
    const C = this.children; for (let i = 0, l = C.length; i < l; i++) C[i].updateMatrixWorld(force);
  };
}
