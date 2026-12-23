// Which way a camera looks over the ground, for what is put out round it by the patch (render/Grass.js, Undergrowth.js):
// the patches behind it needn't be.
const SECTOR = Math.PI / 8;

/**
 * lookOver(camera, d): d is the way the camera looks. { sector, hides(dx, dz) }: sector, the sixteenth of a turn it looks
 * in (99: it looks so far down or up that nothing is hidden), to gather the patches again when it changes;
 * hides, whether something (dx, dz) m from it is out of its sight whichever way in that sixteenth it looks.
 */
export function lookOver(camera, d) {
  const hl = d ? Math.hypot(d.x, d.z) : 0, tv = Math.tan((camera.fov || 62) * Math.PI / 360), th = tv * (camera.aspect || 1.78);
  // (tilted down, the bottom of the view takes in ground further round to the sides, and in the end behind it)
  const low = d ? hl - tv * Math.abs(d.y) : 0;
  if (low < 0.1) return { sector: 99, hides: () => false };
  const turn = Math.round(Math.atan2(d.x, d.z) / SECTOR), a = turn * SECTOR, fx = Math.sin(a), fz = Math.cos(a);
  const half = Math.atan2(th, low);
  const cos = Math.cos(Math.min(Math.PI, half + SECTOR / 2 + 0.06));
  // (and how wide it sees, in tenths: another window, a zoom)
  return { sector: turn * 100 + Math.round(half * 10), hides: (dx, dz) => (dx * fx + dz * fz) < cos * Math.hypot(dx, dz) };
}
