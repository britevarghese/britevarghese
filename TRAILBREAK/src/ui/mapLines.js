// Long lines on a small picture (ui/WorldMap.js, HUD.js's little map): only what of them is in it, and no finer than it shows. A route
// across the biggest world is 5,000 points and 20 km of line; drawn whole, twelve times a second round a picture 200 m across, it was more than a
// laptop's own graphics got through, from the moment a destination was set.

/** Lines of screen points into the path being drawn. */
export function trace(g, runs) { for (const r of runs) { g.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) g.lineTo(r[i], r[i + 1]); } }

/** The stretches of a line of points [[x, z], ...] that cross a w by h screen (to: a point's place on it, [x, y]), no two points closer than a pixel and a half: [[x, y, x, y, ...], ...]. */
export function inView(points, to, w, h, pad = 24) {
  const out = []; let run = null, px = 0, py = 0;
  for (let k = 0; k < points.length; k++) {
    const [x, y] = to(points[k][0], points[k][1]);
    if (k) {
      // (a stretch wholly off one side of the screen is not in it)
      const off = (px < -pad && x < -pad) || (px > w + pad && x > w + pad) || (py < -pad && y < -pad) || (py > h + pad && y > h + pad);
      if (off) { if (run) { run.push(px, py); run = null; } } else {
        if (!run) out.push((run = [px, py]));
        const n = run.length; if (k === points.length - 1 || Math.abs(x - run[n - 2]) + Math.abs(y - run[n - 1]) > 1.5) run.push(x, y);
      }
    }
    px = x; py = y;
  }
  return out;
}
