// Where the names on the map go (ui/WorldMap.js): each by its badge, none over another's name or badge. The names that
// matter most are set first; each tries under its badge, over it, right and left of it, then a little further out (a
// camp's badges stand in a knot), and one with no room is left off (it comes back as the map is zoomed in, and tapping
// the badge tells it).

const GAP = 2, OUT = [0, 13, 26];      // (px)
const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/**
 * names: [{ x, y, r, w, h, rank }] (a badge at x, y of radius r, its name w by h pixels, the lowest rank first);
 * badges: [{ x, y, r }], every badge on the map; taken: boxes { x0, y0, x1, y1 } nothing may be set over.
 * Returns the names there is room for, each with left and top (its text's corner).
 */
export function placeNames(names, badges = [], taken = []) {
  const boxes = taken.slice(), out = [];
  const icons = badges.map((b) => ({ x0: b.x - b.r, y0: b.y - b.r, x1: b.x + b.r, y1: b.y + b.r, b }));
  const order = names.map((n, i) => [n, i]).sort((a, b) => a[0].rank - b[0].rank || a[1] - b[1]);
  for (const [n] of order) {
    const { x, y, r, w, h } = n;
    const at = [];
    for (const d of OUT) at.push([x - w / 2, y + r + 3 + d], [x - w / 2, y - r - 3 - h - d], [x + r + 5 + d, y - h / 2], [x - r - 5 - w - d, y - h / 2]);
    for (const [left, top] of at) {
      const box = { x0: left - GAP, y0: top - GAP, x1: left + w + GAP, y1: top + h + GAP };
      if (boxes.some((o) => hit(box, o)) || icons.some((o) => !(o.b.x === x && o.b.y === y) && hit(box, o))) continue;
      boxes.push(box); out.push({ ...n, left, top });
      break;
    }
  }
  return out;
}
