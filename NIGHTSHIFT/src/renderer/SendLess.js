// Many of one thing are drawn at once from a list of places (an InstancedMesh), and the whole list went to the graphics card each time any of it changed: room for 208 cars, for the four there were,
// 1.6 MB for every picture. Only as much of it as is drawn (mesh.count) goes now; and the rest the moment more are drawn than were sent.
import { InstancedMesh, InstancedBufferAttribute } from 'three';

const IB = InstancedBufferAttribute.prototype, IM = InstancedMesh.prototype, NONE = [];
if (!IB._less) {
  IB._less = true;
  Object.defineProperty(IB, 'updateRanges', {
    configurable: true, set(v) { this._ur = v; },
    // (asked for by the renderer as it sends the list: nobody else but the two below)
    get() { const L = this._ur || NONE, o = this._of; if (L.length || !o || !(o._n >= 0)) return L; const n = Math.max(1, o._n); this._to = n; return n * this.itemSize >= this.array.length ? L : [{ start: 0, count: n * this.itemSize }]; },
  });
  IB.addUpdateRange = function (start, count) { (this._ur ||= []).push({ start, count }); };
  IB.clearUpdateRanges = function () { if (this._ur) this._ur.length = 0; };
  for (const [k, p] of [['instanceMatrix', '_iM'], ['instanceColor', '_iC']]) Object.defineProperty(IM, k, { configurable: true, get() { return this[p] ?? null; }, set(v) { this[p] = v; if (v) v._of = this; } });
  Object.defineProperty(IM, 'count', { configurable: true, get() { return this._n; }, set(v) { this._n = v; for (const a of [this._iM, this._iC]) if (a && a._to !== undefined && v > a._to) { a._to = v; a.version++; } } });
}
