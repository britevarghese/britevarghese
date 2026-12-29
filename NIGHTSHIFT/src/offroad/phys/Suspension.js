// From TRAILBREAK (this repository, branch claude/sweet-volta-hxo6tl, e2217a5): its off-road physics, as it is there. What joins it to this game: ../Rig.js.
// What holds each car's wheels on, as its maker built it: which kind of suspension each axle has, where its arms, links
// and springs are pinned, and from that how a wheel moves as it rises and falls. The physics (Vehicle.js) and the parts
// drawn under the car (render/Undercarriage.js) both work from here, so what is seen moving is what is driven on.
//
// The kinds:
//   'wishbone'   an upper and a lower arm each side (short and long, SLA), a coil, an air spring or a hydraulic strut
//   'strut'      MacPherson: one lower arm, the strut itself holds the wheel upright from its mount in the body
//   'multilink'  separate links in the place of the arms (its `links`: where the arms' ends would be is what counts)
//   'trailing'   a semi-trailing arm swinging on a slanted axis across the car (the E30's, the 911's)
//   'live'       a beam axle: on leaf springs, or on coils with links along it and a rod or a Watt's linkage across it
//
// Points are [x, y, z] in metres in the axle's own frame, for the left wheel: x out from the middle of the car, y up from
// the wheel's centre at ride height, z forward from the axle. A wheel's outer joints are given from the inner face of its
// tyre (`w` below): they sit in the rim, or, on a tall knuckle, reach up beside the tyre.
//
// What comes of it, for the physics:
//   camber     the wheel leaning as it rises: arms of two lengths keep it square to the road as the body leans
//   scrub      its footprint moving out and in as it rises. By the same leverage the road's sideways push goes into the
//              body partly up the arms instead of through the springs: the roll centre, and jacking
//   toe        a semi-trailing arm, and a beam axle whose links swing by different amounts, steer the back a little
//   the spring a coil's straight line, an air spring's that stiffens as it is squeezed, a leaf pack's rubbing leaves
import { TRUCKS } from './trucks.js';
import { tyreFor } from './Upgrades.js';

// ---------------------------------------------------------------- each car's
// (sources: the makers' press packs, workshop manuals, brochures and parts lists, and road tests; the README says which.
// The kinds, and what locates and springs each axle, are the real cars'. The exact points are placed to fit the car's own
// track, tyre and frame, with the roll centre and the camber gain such a suspension has)
//
// arms: lo and up [length, outer x from the tyre's inner face, outer y]; loZ and upZ: its two inner bushings ahead of and
// behind the axle. How high the inner ends sit follows from what the suspension is set up to do: rc, its roll centre's
// height over the road (m), and gain, how much a wheel leans in as it rises (degrees per 10 cm). steer: the tie rods' side of the axle (1 ahead, -1 behind); drive: what turns the wheels
// ('diff', 'motor': an electric drive unit, null: nothing); spring: kind, the point on the lower arm (share of its
// length) it stands on, z, its top [x, y]; metal: 'alu' or 'steel'; look: 'forged', 'stamped' or 'tube'; bar: whether it
// has an anti-roll bar
const tall = (o = {}) => ({ kind: 'wishbone', tall: true, lo: [0.36, 0.03, -0.088], up: [0.28, -0.045, 0.3], rc: 0.08, gain: 1.8, loZ: [0.17, -0.2], upZ: [0.1, -0.12], steer: 1, drive: 'diff', metal: 'steel', look: 'stamped', bar: true, ...o,
  spring: { kind: 'coilover', at: 0.62, z: 0.0, top: [0.56, 0.48], ...(o.spring || {}) } });
const short = (o = {}) => ({ kind: 'wishbone', lo: [0.36, 0.035, -0.135], up: [0.25, 0.0, 0.14], rc: 0.05, gain: 2.4, loZ: [0.17, -0.2], upZ: [0.11, -0.13], steer: 1, drive: null, metal: 'alu', look: 'forged', bar: true, ...o,
  spring: { kind: 'coilover', at: 0.66, z: 0.0, top: [0.5, 0.36], ...(o.spring || {}) } });
const strut = (o = {}) => ({ kind: 'strut', lo: [0.34, 0.04, -0.14], rc: 0.065, loZ: [0.02, -0.28], top: [-0.13, 0.42], steer: 1, drive: null, metal: 'steel', look: 'stamped', bar: true, spring: { kind: 'strut' }, ...o });
const beam = (o = {}) => ({ kind: 'live', spring: { kind: 'coil' }, bar: true, ...o });
// a beam axle's links on one side, [on the frame], [on the axle], and across it (track bar: from the frame on one side to
// the axle on the other; ahead of a front axle, behind a back one)
const arms4 = (e, L = 0.62, up = 0.13) => [
  { a: [0.42, -0.095, e * L], b: [0.44, -0.075, e * 0.05], r: 0.026 },                         // lower control arm
  { a: [0.34, up + 0.05, e * L * 0.78], b: [0.36, up, e * 0.03], r: 0.021 },                    // upper
];
const radius = (L = 0.95, x = 0.42) => [{ a: [x, 0.0, -L], b: [x, -0.01, 0.0], r: 0.034, radius: true }];
const panhard = (z, y = 0.09, x = 0.46) => ({ kind: 'rod', a: [x, y + 0.03, z], b: [-x, y - 0.03, z] });
const leaf = (o) => ({ kind: 'leaf', n: 7, front: 0.6, back: 0.6, arch: 0.09, ...o });

export const SUSPENSION = {
  // UAZ Hunter: the front axle on coils with two leading arms and a rod across, the back one still on (few-leaved) springs
  ranger: { front: beam({ links: radius(0.86, 0.43), across: panhard(0.16, 0.1), spring: { kind: 'coil' } }), rear: beam({ spring: leaf({ n: 3, front: 0.62, back: 0.66, thick: 0.013 }), bar: false }) },
  // K20: leaves at both corners, over the frame's rails; a Dana 60 and a 14-bolt
  hauler: { front: beam({ spring: leaf({ n: 5, front: 0.55, back: 0.6 }) }), rear: beam({ spring: leaf({ n: 7, front: 0.72, back: 0.78, arch: 0.11 }), bar: false }) },
  mule: { front: beam({ spring: leaf({ n: 8, front: 0.45, back: 0.47, arch: 0.05, wide: 0.045, under: true }), bar: false }), rear: beam({ spring: leaf({ n: 9, front: 0.52, back: 0.54, arch: 0.05, wide: 0.045, under: true }), bar: false }) },
  // Niva: a car's wishbones with the coil on the lower one; four links and a rod across behind
  gecko: {
    front: short({ lo: [0.36, 0.02, -0.075], up: [0.26, -0.02, 0.135], rc: 0.06, gain: 1.4, drive: 'diff', metal: 'steel', look: 'stamped', steer: -1, spring: { kind: 'coil', at: 0.52, top: [0.47, 0.3] } }),
    rear: beam({ links: arms4(1, 0.56, 0.1), across: panhard(-0.13, 0.06, 0.45), bar: false }),
  },
  // Ranger Raptor: long forged arms and Fox coil-overs; trailing arms, coil-overs and a Watt's linkage behind
  trekker: {
    front: tall({ metal: 'alu', look: 'forged', spring: { kind: 'coilover', bypass: true } }),
    rear: beam({ links: arms4(1, 0.66), across: { kind: 'watts', y: 0.02 }, spring: { kind: 'coilover', bypass: true } }),
  },
  // Defender (L663): aluminium wishbones in front, an integral link behind, air springs
  shepherd: {
    front: tall({ metal: 'alu', look: 'forged', spring: { kind: 'air' } }),
    rear: { ...tall({ metal: 'alu', look: 'forged', steer: -1, loZ: [0.24, -0.16], spring: { kind: 'air', at: 0.62, top: [0.55, 0.36] } }), kind: 'multilink', tall: false, up: [0.27, -0.01, 0.16], rc: 0.12, gain: 2.0, upZ: [0.02, 0.02], links: 'integral' },
  },
  // Pajero (third generation): coils on wishbones in front, trailing arms and links on coils behind, no beam anywhere
  drover: {
    front: tall({ up: [0.27, -0.045, 0.275] }),
    rear: { ...tall({ steer: -1, up: [0.27, -0.01, 0.15], rc: 0.12, gain: 2.0, upZ: [-0.02, -0.02], spring: { kind: 'coil', at: 0.55, z: -0.06, top: [0.55, 0.3] } }), kind: 'multilink', tall: false, links: 'five' },
  },
  // Land Cruiser 200 and Prado: wishbones on tall knuckles, coil-overs; four links, coils and a rod across behind
  cruiser: { front: tall({ look: 'stamped' }), rear: beam({ links: arms4(1, 0.68), across: panhard(-0.16, 0.12) }), linked: true },
  prado: { front: tall({ look: 'stamped' }), rear: beam({ links: arms4(1, 0.66), across: panhard(-0.16, 0.11) }), linked: true },
  // Power Wagon: long radius arms with a joint more in them (Articulink) and a track bar; five links on coils behind
  bruiser: { front: beam({ links: radius(0.98, 0.42), across: panhard(0.17, 0.13, 0.5) }), rear: beam({ links: arms4(1, 0.74, 0.15), across: panhard(-0.18, 0.14, 0.5) }) },
  // Unimog: each axle on a torque tube that pivots in a ball at the gearbox, a rod across it, coils; portal hubs
  rhino: { front: beam({ tube: 1.15, across: panhard(0.24, 0.3, 0.5), portal: true, bar: false }), rear: beam({ tube: 1.25, across: panhard(-0.24, 0.3, 0.5), portal: true, bar: false }) },
  // Thar: wishbones and coil-overs, five links on coils behind; the Roxx: a Watt's linkage in place of the track bar
  thar: { front: tall({ lo: [0.33, 0.03, -0.09], up: [0.26, -0.045, 0.272], spring: { top: [0.52, 0.44] } }), rear: beam({ links: arms4(1, 0.6), across: panhard(-0.15, 0.1) }) },
  roxx: { front: tall({ lo: [0.33, 0.03, -0.09], up: [0.26, -0.045, 0.272], spring: { top: [0.52, 0.44] } }), rear: beam({ links: arms4(1, 0.66), across: { kind: 'watts', y: 0.02 } }) },
  // Wrangler: four arms and a track bar on each of two beam axles
  wrangler: { front: beam({ links: arms4(-1, 0.6), across: panhard(0.16, 0.12) }), rear: beam({ links: arms4(1, 0.6), across: panhard(-0.16, 0.11) }) },
  // Bronco: forged arms and long coil-overs; five links and coil-overs behind
  bronco: { front: tall({ metal: 'alu', look: 'forged', spring: { kind: 'coilover', bypass: true } }), rear: beam({ links: arms4(1, 0.66), across: panhard(-0.17, 0.1), spring: { kind: 'coilover', bypass: true } }) },
  // Hummer H1: the same at both ends: A-arms, the damper inside the coil, geared hubs, the brakes inboard on the diffs
  hummer: (() => {
    const e = (steer) => ({ kind: 'wishbone', geared: 0.12, lo: [0.4, -0.03, -0.045], up: [0.33, -0.05, 0.225], rc: 0.11, gain: 1.2, loZ: [0.23, -0.23], upZ: [0.15, -0.15], steer, drive: 'diff', inboard: true, metal: 'steel', look: 'stamped', bar: steer > 0, spring: { kind: 'coil', at: 0.6, z: 0, top: [0.56, 0.42] } });
    return { front: e(1), rear: e(-1) };
  })(),
  // the electric trucks: short upper arms on tall knuckles, air springs, a motor between the wheels of each axle
  hummerev: {
    front: tall({ metal: 'alu', look: 'forged', drive: 'motor', lo: [0.4, 0.03, -0.07], up: [0.35, -0.045, 0.32], rc: 0.09, gain: 1.4, spring: { kind: 'air' } }),
    rear: tall({ metal: 'alu', look: 'forged', drive: 'motor', steer: -1, lo: [0.4, 0.03, -0.07], up: [0.35, -0.04, 0.225], rc: 0.12, gain: 1.6, tall: false, spring: { kind: 'air', top: [0.56, 0.42] } }),
  },
  cybertruck: {
    front: tall({ metal: 'alu', look: 'forged', drive: 'motor', lo: [0.4, 0.03, -0.07], up: [0.35, -0.045, 0.32], rc: 0.09, gain: 1.4, spring: { kind: 'air' } }),
    rear: tall({ metal: 'steel', look: 'clamshell', drive: 'motor', steer: -1, lo: [0.4, 0.03, -0.07], up: [0.36, -0.02, 0.195], rc: 0.12, gain: 1.6, tall: false, spring: { kind: 'air', top: [0.55, 0.42] } }),
  },
  // Yangwang U8: wishbones all round on a frame, DiSus-P hydraulic struts tied together, a motor to each wheel
  u8: {
    front: tall({ metal: 'alu', look: 'forged', drive: 'motor', lo: [0.37, 0.03, -0.07], up: [0.3, -0.045, 0.31], rc: 0.09, gain: 1.5, spring: { kind: 'hydraulic' }, bar: false }),
    rear: tall({ metal: 'alu', look: 'forged', drive: 'motor', steer: -1, lo: [0.37, 0.03, -0.07], up: [0.3, -0.04, 0.225], rc: 0.12, gain: 1.7, tall: false, spring: { kind: 'hydraulic', top: [0.56, 0.42] }, bar: false }),
    linked: true,
  },
  // G 63 (W463, the last with the beam in front): long arms, a rod across and coils at both ends
  gclass: { front: beam({ links: radius(0.92, 0.42), across: panhard(0.16, 0.12) }), rear: beam({ links: radius(0.92, 0.42).map((l) => ({ ...l, a: [0.42, 0.0, 0.92] })), across: panhard(-0.16, 0.11) }) },

  // M4 CSL: struts on two lower links each (their lines cross in the wheel), five links behind
  m4csl: { front: strut({ links: 'double', metal: 'alu', look: 'forged', camber: -1.8 }), rear: { ...short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, spring: { kind: 'coil', at: 0.55, z: -0.1, top: [0.52, 0.24] }, camber: -1.6 }), kind: 'multilink', links: 'five' } },
  amggt: { front: short({ camber: -1.1 }), rear: short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.4 }) },
  c8: { front: short({ camber: -1.0 }), rear: short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.0 }) },
  huracan: { front: short({ drive: 'diff', camber: -1.1 }), rear: short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.4 }) },
  r8: { front: short({ drive: 'diff', camber: -1.0 }), rear: short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.3 }) },
  // M3 (E30): struts and forged crescent arms, semi-trailing arms with the coil on the arm and the damper behind it
  m3e30: { front: strut({ metal: 'alu', look: 'crescent', lo: [0.33, 0.05, -0.125], rc: 0.06, camber: -0.7 }), rear: { kind: 'trailing', in: [0.17, -0.02, 0.25], out: [0.53, -0.02, 0.347], drive: 'diff', metal: 'steel', look: 'stamped', bar: true, spring: { kind: 'coil', at: 0.5, z: 0.12, top: [0.42, 0.2] }, camber: -1.5 } },
  nsx: { front: short({ lo: [0.35, 0.03, -0.115], up: [0.25, 0.0, 0.135], rc: 0.045, camber: -0.5 }), rear: short({ steer: -1, drive: 'diff', lo: [0.36, 0.03, -0.115], up: [0.27, 0.0, 0.135], rc: 0.08, gain: 2.8, camber: -1.2 }) },
  // 911 Turbo (930): struts on torsion bars lying along the car; cast semi-trailing arms on torsion bars across it
  p930: { front: strut({ lo: [0.35, 0.05, -0.125], rc: 0.06, loZ: [0.02, -0.4], spring: { kind: 'torsion' }, camber: 0 }), rear: { kind: 'trailing', in: [0.2, -0.01, 0.3], out: [0.58, -0.01, 0.42], drive: 'diff', metal: 'alu', look: 'cast', bar: true, spring: { kind: 'torsion' }, camber: -1.0 } },
  // Skyline GT-R (R34): links all round: in front a lower link and a tension rod under a high third link
  r34: { front: { ...short({ drive: 'diff', up: [0.2, -0.04, 0.265], tall: true, metal: 'steel', camber: -1.2 }), kind: 'multilink', links: 'tension' }, rear: { ...short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, metal: 'steel', camber: -1.2 }), kind: 'multilink', links: 'five' } },
  r35: { front: short({ drive: 'diff', up: [0.22, -0.04, 0.265], tall: true, camber: -1.0 }), rear: { ...short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.4 }), kind: 'multilink', links: 'five' } },
  rx7: { front: short({ camber: -0.6 }), rear: { ...short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.0 }), kind: 'multilink', links: 'trailing' } },
  // Senna: wishbones, and RaceActive Chassis Control: dampers linked across and along the car do the anti-roll bars' work
  senna: { front: short({ bar: false, rc: 0.035, spring: { kind: 'hydraulic' }, camber: -1.6 }), rear: short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, bar: false, spring: { kind: 'hydraulic' }, camber: -1.6 }), linked: true },
  // Impreza (GC8): struts at all four corners; behind, two links across and one along
  sti: { front: strut({ drive: 'diff', metal: 'alu', look: 'forged', lo: [0.34, 0.05, -0.115], rc: 0.065, camber: -0.6 }), rear: strut({ steer: -1, drive: 'diff', links: 'dual', lo: [0.38, 0.05, -0.115], rc: 0.09, camber: -1.0 }) },
  supra: { front: short({ lo: [0.36, 0.035, -0.135], up: [0.22, -0.04, 0.255], tall: true, camber: -0.5 }), rear: { ...short({ steer: -1, drive: 'diff', rc: 0.085, gain: 2.8, camber: -1.2 }), kind: 'multilink', links: 'trailing' } },
};

// ---------------------------------------------------------------- where it all is
const cache = new Map();

/**
 * A car's two axles as they are built: { front, rear, linked }, each axle with its joints as points in its own frame, how
 * the wheel moves (`kin`, independent), where its roll centre is and what its links do. up: how much higher the frame
 * stands over the wheels than the maker had it (a lift, m): the pivots go up with it, as far as a lift kit lets them
 * (past 5 cm it drops them again, cradle and all, on brackets: the arms would hang at a slant the joints can't take).
 */
export function suspensionOf(id, up = 0) {
  const key = `${id}|${Math.round(up * 1000)}`;
  if (cache.has(key)) return cache.get(key);
  const base = TRUCKS[id], S = SUSPENSION[id];
  if (!base || !S) return null;
  const T = tyreFor(base, base.stock.tyre), raise = up <= 0.055 ? up : 0.015;
  const out = { id, linked: !!S.linked, axles: [S.front, S.rear].map((s, i) => axleOf(s, base, base.axles[i], i, T, raise)) };
  cache.set(key, out);
  return out;
}

function axleOf(s, base, a, i, T, raise) {
  const h = a.track / 2, W = T.width, w = h - W / 2, front = i === 0;
  const ax = { ...s, i, front, h, w, W, R: T.radius, raise, sag: a.sag, travel: a.travel, armDrop: a.armDrop, diffDrop: a.diffDrop ?? 0.16, diffX: a.diffX || 0, springTrack: a.springTrack, heavy: base.mass > 4000 };
  if (s.kind === 'live') {
    if (s.across?.kind === 'watts') ax.across = { ...s.across, z: -(ax.diffDrop * 0.86 + 0.06) };
    ax.links = (s.links || []).map((l) => ({ ...l, a: [l.a[0], l.a[1] + raise, l.a[2]], b: l.b.slice() }));
    if (s.across?.kind === 'rod') ax.across = { ...s.across, a: [s.across.a[0], s.across.a[1] + raise, s.across.a[2]], b: s.across.b.slice() };
    // where the road's push across the car goes into it: halfway along the rod, at the middle of the Watt's linkage, or
    // (leaves) at the springs' eyes, about as high as the packs lie
    ax.rc = s.across?.kind === 'rod' ? (ax.across.a[1] + ax.across.b[1]) / 2 : s.across?.kind === 'watts' ? s.across.y : 0.1 + raise * 0.5;
    ax.lead = leadOf(ax);
    ax.anti = s.links ? (s.links[0].radius ? 0.45 : front ? 0.35 : 0.6) : s.tube ? 0.5 : front ? 0.3 : 0.5;
    return ax;
  }
  const lift = (p) => [p[0], p[1] + raise, ...p.slice(2)];
  if (s.kind === 'trailing') {
    ax.in = lift(s.in); ax.out = lift(s.out);
  } else {
    ax.lb = [w + s.lo[1], s.lo[2]];
    // (the point the wheel swings about: at the height the roll centre calls for, over on the line from its footprint; a
    // strut's lies square to it at its mount, the arms' as far off as the camber gain says)
    let c;
    if (s.kind === 'strut') {
      const t = [w + s.top[0], s.top[1]], m = -(t[0] - ax.lb[0]) / (t[1] - ax.lb[1]), x = (-T.radius + s.rc - t[1] + m * t[0]) / (m + s.rc / h);
      c = [x, -T.radius + s.rc * (h - x) / h]; ax.top = [t[0], t[1] + raise];
    } else {
      const X = 0.1 / (s.gain * Math.PI / 180);
      c = [h - X, -T.radius + s.rc * X / h];
      ax.ub = [w + s.up[1], s.up[2]]; ax.ui = lift(pin(ax.ub, c, s.up[0]));
    }
    ax.li = lift(pin(ax.lb, c, s.lo[0]));
  }
  ax.anti = front ? (s.kind === 'strut' ? 0.2 : 0.25) : s.kind === 'trailing' ? 0.55 : 0.5;
  ax.kin = new WheelPath(ax, T.radius);
  return ax;
}

/** The inner end of an arm `len` long whose outer end is b and whose line runs through c. */
const pin = (b, c, len) => { const d = Math.hypot(c[0] - b[0], c[1] - b[1]), k = (c[0] < b[0] ? 1 : -1) * len / d; return [b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k]; };

/** How far ahead of the axle its links' pivots are, how long they are and how much higher at the frame: what steers it. */
function leadOf(ax) {
  if (ax.spring.kind === 'leaf') { return { L: ax.spring.front, dy: ax.raise - 0.01 }; }
  if (ax.tube) return null;                                          // (a torque tube holds its axle square to it)
  const l = ax.links[0];
  return { L: l.a[2] - l.b[2], dy: l.a[1] - l.b[1] };
}

/**
 * How far a beam axle has gone from where it rides, as its left and right wheels have risen by dl and dr (m): out =
 * { dx: across the car (+ left), s: how fast (m per m of rise), dz: along it, yaw: turned (+ to the left) }. A rod across it swings it sideways as it
 * rises; a Watt's linkage and leaf springs don't. Its links, pinned ahead of it or behind, draw each end forward or back
 * by as much as they swing: the end that rises one way and the one that falls the other, and the axle steers.
 */
export function beamPath(ax, dl, dr, out) {
  const rod = ax.across?.kind === 'rod' ? ax.across : null, T = 2 * ax.h, y = (dl + dr) / 2, tilt = (dl - dr) / T;
  out.dx = 0; out.s = 0;
  if (rod) {
    const X = rod.a[0] - rod.b[0], Y = rod.a[1] - rod.b[1], y1 = Y - y - rod.b[0] * tilt, sq = Math.sign(X) * Math.sqrt(Math.max(1e-6, X * X + Y * Y - y1 * y1));
    out.dx = X - sq; out.s = -y1 / sq;
  }
  out.dz = 0; out.yaw = 0;
  const l = ax.lead;
  if (l) {
    const s = ax.links?.[0]?.b[0] ?? ax.springTrack / 2, L2 = l.L * l.L + l.dy * l.dy;
    const end = (d) => l.L - Math.sign(l.L) * Math.sqrt(Math.max(1e-6, L2 - (l.dy - d) * (l.dy - d)));
    const a = end(y + s * tilt), b = end(y - s * tilt);
    out.dz = (a + b) / 2; out.yaw = Math.atan((b - a) / (2 * s));      // (its left end ahead: turned to the right)
  }
  return out;
}

// ---------------------------------------------------------------- an independent wheel
const N = 49;

/**
 * The way of one (left) wheel on its arms, from hanging to its stop, worked out once: at a rise d from where it rides,
 * at(d) gives dx (its centre out from the car), dz (forward), camber (its top out, rad), toe (turned out, rad), turn (its
 * knuckle in the plane across the car, or a trailing arm about its own axis, rad), and s: how
 * fast its footprint moves out as it rises (m/m), the leverage the road's sideways push has on its rise.
 */
export class WheelPath {
  constructor(ax, r) {
    this.d0 = -ax.sag - 0.09; this.d1 = ax.travel - ax.sag + 0.16; this.k = (N - 1) / (this.d1 - this.d0);
    this.tab = new Float32Array(N * 6); this.r = r;
    this.dx = this.dz = this.camber = this.toe = this.s = this.turn = 0;
    const solve = ax.kind === 'trailing' ? trailing(ax) : ax.kind === 'strut' ? strutPath(ax) : fourBar(ax);
    const p = [];
    for (let i = 0; i < N; i++) p.push(solve(this.d0 + i / this.k));
    const foot = (q) => ax.h + q.dx - r * Math.sin(q.camber);       // (where the tyre meets the road)
    for (let i = 0; i < N; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(N - 1, i + 1)], q = p[i];
      this.tab.set([q.dx, q.dz, q.camber, q.toe, (foot(b) - foot(a)) * this.k / (Math.min(N - 1, i + 1) - Math.max(0, i - 1)), q.turn], i * 6);
    }
    this.at(0);
    /** The roll centre's height over the road (m), as it rides: where the lines from the footprints up the arms cross. */
    this.rollCentre = this.s * ax.h; this.gain = (solve(0.05).camber - solve(-0.05).camber) / 0.1;
  }
  at(d) {
    const f = Math.min(N - 1.001, Math.max(0, (d - this.d0) * this.k)), i = f | 0, t = f - i, T = this.tab, a = i * 6;
    this.dx = T[a] + (T[a + 6] - T[a]) * t; this.dz = T[a + 1] + (T[a + 7] - T[a + 1]) * t; this.camber = T[a + 2] + (T[a + 8] - T[a + 2]) * t;
    this.toe = T[a + 3] + (T[a + 9] - T[a + 3]) * t; this.s = T[a + 4] + (T[a + 10] - T[a + 4]) * t; this.turn = T[a + 5] + (T[a + 11] - T[a + 5]) * t;
    return this;
  }
}

/** The rise d met by turning the lower arm: f(angle) -> { y, ... }, y growing with the angle. */
function meet(f, d, lo = -1.2, hi = 1.2) {
  for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2, q = f(m); if (!q || q.y < d) lo = m; else hi = m; }
  return f((lo + hi) / 2);
}

/** Two arms and the knuckle between them (x, y in the plane across the car). */
function fourBar(ax) {
  const { li, lb, ui, ub, h } = ax, Ll = Math.hypot(lb[0] - li[0], lb[1] - li[1]), Lu = Math.hypot(ub[0] - ui[0], ub[1] - ui[1]), K = Math.hypot(ub[0] - lb[0], ub[1] - lb[1]);
  const a0 = Math.atan2(lb[1] - li[1], lb[0] - li[0]), k0 = Math.atan2(ub[1] - lb[1], ub[0] - lb[0]), st = (ax.camber || 0) * Math.PI / 180;
  const f = (t) => {
    const bx = li[0] + Ll * Math.cos(a0 + t), by = li[1] + Ll * Math.sin(a0 + t);
    // (the upper ball: K from the lower one and Lu from its own pivot, on the outer side)
    const dx = ui[0] - bx, dy = ui[1] - by, D = Math.hypot(dx, dy), q = (K * K - Lu * Lu + D * D) / (2 * D), hh = K * K - q * q;
    if (hh < 0) return t < 0 ? { y: -9 } : { y: 9, stuck: true };
    const s = Math.sqrt(hh), px = bx + (q * dx + s * dy) / D, py = by + (q * dy - s * dx) / D, tn = Math.atan2(py - by, px - bx) - k0;
    const c = Math.cos(tn), n = Math.sin(tn), ox = h - lb[0], oy = -lb[1];
    return { y: by + ox * n + oy * c, x: bx + ox * c - oy * n, turn: tn, bx, by, px, py };
  };
  return (d) => { const q = meet(f, d); return { dx: (q.x ?? h) - h, dz: 0, camber: st - (q.turn || 0), toe: 0, turn: q.turn || 0 }; };
}

/** A strut: the wheel's upright always points at its mount in the body. */
function strutPath(ax) {
  const { li, lb, top, h } = ax, Ll = Math.hypot(lb[0] - li[0], lb[1] - li[1]), a0 = Math.atan2(lb[1] - li[1], lb[0] - li[0]), k0 = Math.atan2(top[1] - lb[1], top[0] - lb[0]), st = (ax.camber || 0) * Math.PI / 180;
  const f = (t) => {
    const bx = li[0] + Ll * Math.cos(a0 + t), by = li[1] + Ll * Math.sin(a0 + t), tn = Math.atan2(top[1] - by, top[0] - bx) - k0, c = Math.cos(tn), n = Math.sin(tn), ox = h - lb[0], oy = -lb[1];
    return { y: by + ox * n + oy * c, x: bx + ox * c - oy * n, turn: tn };
  };
  return (d) => { const q = meet(f, d); return { dx: q.x - h, dz: 0, camber: st - q.turn, toe: 0, turn: q.turn }; };
}

/** A semi-trailing arm: the wheel swings about the slanted axis through its two pivots, leaning and steering as it goes. */
function trailing(ax) {
  const A = ax.in, B = ax.out, st = (ax.camber || 0) * Math.PI / 180, L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), k = [(B[0] - A[0]) / L, (B[1] - A[1]) / L, (B[2] - A[2]) / L];
  const turn = (v, t) => { const c = Math.cos(t), s = Math.sin(t), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c); return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d]; };
  const f = (t) => { const p = turn([ax.h - A[0], -A[1], -A[2]], t), n = turn([1, 0, 0], t); return { y: A[1] + p[1], x: A[0] + p[0], z: A[2] + p[2], n, t }; };
  ax.axis = k;
  // (n: the wheel's axle, pointing out: its lean and its toe, out being the left)
  return (d) => { const q = meet(f, d); return { dx: q.x - ax.h, dz: q.z, camber: st - Math.asin(q.n[1]), toe: Math.atan2(-q.n[2], q.n[0]), turn: q.t }; };
}

// ---------------------------------------------------------------- springs
/**
 * What each kind of spring does besides its rate: grow, how much stiffer it gets as it is squeezed (N/m^2: an air
 * spring's, the air in it at a third of its volume pressing far more than three times harder were it not for the bag's
 * shape), and rub: the share of its load a leaf pack holds back by its leaves rubbing on each other.
 */
export function springOf(ax, rate, load) {
  const k = ax?.spring?.kind;
  return { grow: k === 'air' || k === 'hydraulic' ? 0.3 * rate * rate / Math.max(load, 1) : 0, rub: k === 'leaf' ? 0.008 * Math.min(7, ax.spring.n) : 0 };
}
