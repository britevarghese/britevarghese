// From TRAILBREAK (this repository, branch claude/sweet-volta-hxo6tl, e2217a5): its off-road physics, as it is there. What joins it to this game: ../Rig.js.
// Thin air: what height does to an engine (a map whose ground stands high: map.altitude, the metres above the sea of its
// y = 0; the high pass, world/maps/norbu.js, and the volcano). The air is thinner by the standard atmosphere, and an engine
// makes what the air it can breathe lets it: one that breathes for itself loses the whole of it (SAE J1349's correction, the
// other way about: at 4,500 m it has 57% of its sea-level torque left); a turbocharged one blows most of it back, up to the
// height its turbo runs out of breath at; an electric motor doesn't breathe.
const P0 = 1013.25, T0 = 288.15;
/** The standard atmosphere m metres up: { p: its pressure (hPa), T (K), rho (kg/m^3), of: its density against the shore's }. */
export function airAt(m) {
  const k = 1 - 2.25577e-5 * Math.max(-400, Math.min(9000, m)), p = P0 * Math.pow(k, 5.2559), T = T0 * k;
  return { p, T, rho: 100 * p / (287.05 * T), of: p / P0 * T0 / T };
}
/** How high a turbo still fills the cylinders as at the shore (m): above it, it loses as the others do. */
export const TURBO_HIGH = 2700;
const share = (p, T) => 1 / (1.18 * (990 / p) * Math.sqrt(T / 298) - 0.18);
const SEA = share(P0, T0);
/** The share of its torque an engine has left at m metres: breath 'own' (it draws its own), 'turbo', or 'none' (electric). */
export function breathShare(m, breath = 'own') {
  if (breath === 'none' || !(m > 0)) return 1;
  const a = airAt(m), s = share(a.p, a.T) / SEA;
  if (breath !== 'turbo') return Math.min(1, s);
  const c = airAt(TURBO_HIGH);
  return m <= TURBO_HIGH ? 1 : Math.min(1, s / (share(c.p, c.T) / SEA));
}
