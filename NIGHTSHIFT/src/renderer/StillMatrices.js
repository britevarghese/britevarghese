// Every picture three.js works out afresh where each of some eleven thousand things is, though nearly all of them (a car's bolts, a hidden body, the furniture of a street) are
// where they were: a third of the time it took to draw a street. Here a thing's own matrix is made again only if its place, turn or size isn't what it was; what's in it follows as before.
import { Object3D } from 'three';

let on = false;
export function stillMatrices() {
  if (on) return; on = true; const P = Object3D.prototype; P._was = null;
  // (and what's hidden - a car's far model, a room nobody is in - isn't gone through at all on the way to a picture: it is caught up with when it's shown again. Whoever asks for one thing's place gets it, hidden or not)
  P.updateMatrixWorld = function (force) {
    if (this.isScene) { walk++; try { all.call(this, force); } finally { walk--; } } else all.call(this, force);
  };
  let walk = 0; P._late = false;
  const all = function (force) {
    if (this._late) { this._late = false; force = true; }
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion, s = this.scale, w = this._was;
      if (w === null || w[0] !== p.x || w[1] !== p.y || w[2] !== p.z || w[3] !== q._x || w[4] !== q._y || w[5] !== q._z || w[6] !== q._w || w[7] !== s.x || w[8] !== s.y || w[9] !== s.z || w[10] !== this.parent) {   // (or it hangs on something else now)
        this.updateMatrix(); if (w === null) this._was = [p.x, p.y, p.z, q._x, q._y, q._z, q._w, s.x, s.y, s.z, this.parent]; else { w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q._x; w[4] = q._y; w[5] = q._z; w[6] = q._w; w[7] = s.x; w[8] = s.y; w[9] = s.z; w[10] = this.parent; } }
    }
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); }
      this.matrixWorldNeedsUpdate = false; force = true;
    }
    const C = this.children; for (let i = 0, l = C.length; i < l; i++) { const c = C[i]; if (walk && !c.visible) { if (force) c._late = true; } else c.updateMatrixWorld(force); }
  };
}
