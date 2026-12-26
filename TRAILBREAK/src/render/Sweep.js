// Shapes carried along a line (render/HighwayView.js): a barrier, a bridge's belly, a tunnel's inside. No three.js here, so that the tests can
// ask of each whether its faces look the way they are seen from: one wound the other way is not drawn at all (the first tunnel
// had no walls and no roof but its lamps, for that).
/**
 * A sweep's points and faces. profile: [[o, y], ...]: o m to the left of the line, y over it; each length of it is a flat face that
 * looks to the left of the line where the profile goes up, down where it goes to the left, to the right where it goes down, up where it
 * goes to the right hand. pts: [[x, y, z, tx, tz], ...]; back: seen from both sides.
 */
export class Sweep {
  constructor() { this.P = []; this.N = []; this.U = []; this.I = []; }
  add(profile, pts, { back = false } = {}) {
    const { P, N, U, I } = this; let v = 0;
    for (let q = 1; q < profile.length; q++) {
      const [o0, y0] = profile[q - 1], [o1, y1] = profile[q], l = Math.hypot(o1 - o0, y1 - y0) || 1, no = (y1 - y0) / l, ny = -(o1 - o0) / l, b = P.length / 3; let s = 0;
      pts.forEach((p, i) => {
        if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]);
        const lx = p[4], lz = -p[3];
        P.push(p[0] + lx * o0, p[1] + y0, p[2] + lz * o0, p[0] + lx * o1, p[1] + y1, p[2] + lz * o1); N.push(lx * no, ny, lz * no, lx * no, ny, lz * no); U.push(v, s, v + l, s);
        if (i) { const a = b + (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); if (back) I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      });
      v += l;
    }
    return this;
  }
  get empty() { return !this.I.length; }
}

/** A tunnel's vault, seen from inside: up its right wall, over, and down its left (h: from the middle to its wall, m). */
export const vault = (h, n = 14) => { const P = [[h, -0.4]]; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; P.push([Math.cos(a) * h, 2.6 + 4.1 * Math.sin(a) ** 0.8]); } P.push([-h, -0.4]); return P.reverse(); };
/** The same on both walls (side: 1 the left): a face toward the road, `o` m out from the middle, from y0 up to y1. */
export const facing = (side, o, y0, y1) => (side > 0 ? [[o, y1], [o, y0]] : [[-o, y0], [-o, y1]]);
/** A kerb along a wall: its face to the road, its top. */
export const kerb = (side, o0, o1, y) => (side > 0 ? [[o1, y], [o0, y], [o0, -0.3]] : [[-o0, -0.3], [-o0, y], [-o1, y]]);
/** A gallery's back wall and ceiling, seen from inside. open: the side it is open on. */
export const lean = (h, H, open) => { const P = [[-h, -0.5], [-h, H], [h + 1.2, H - 0.5]]; return open > 0 ? P : P.map(([o, y]) => [-o, y]).reverse(); };
/** A bridge's box girder under its deck, seen from outside. */
export const girder = (h) => [[-h, 0], [-h, -0.55], [-h * 0.5, -1.0], [-h * 0.42, -2.9], [h * 0.42, -2.9], [h * 0.5, -1.0], [h, -0.55], [h, 0]];
/** A barrier's shape (o: toward the road) as it stands on a side of it (1: the left). */
export const beside = (shape, side) => (side > 0 ? shape.map(([o, y]) => [-o, y]).reverse() : shape);
