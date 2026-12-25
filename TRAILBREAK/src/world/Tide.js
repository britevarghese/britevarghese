// The tide (a map's `tide`: { range: m from low water to high, period: s from one high to the next }): how high the sea stands
// against its mean, by a clock every player reads the same. A real one takes twelve and a half hours; this one a quarter
// of an hour, so it is something to race and not something to wait for.
/** At clock t (s): { level (m about the mean), rising, next: s until it turns, high: whether that is high water }. */
export function tideAt(T, t) {
  const P = T.period, a = (((t / P) % 1) + 1) % 1, level = T.range / 2 * -Math.cos(a * 2 * Math.PI);
  return { level, rising: a < 0.5, next: (a < 0.5 ? 0.5 - a : 1 - a) * P, high: a < 0.5, phase: a };
}
