/**
 * Auto gauge maximum (feature 16): pick a sensible gauge ceiling from the recent top speed,
 * leaving ~20% headroom and snapping to a round value. Pure + testable.
 */
const STEPS_KMH = [40, 60, 80, 120, 160, 200, 260, 320];

export function suggestGaugeMaxKmh(recentMaxKmh: number): number {
  const target = recentMaxKmh * 1.2;
  for (const s of STEPS_KMH) if (s >= target) return s;
  return STEPS_KMH[STEPS_KMH.length - 1];
}
