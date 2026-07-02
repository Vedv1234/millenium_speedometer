/**
 * Nautical speed conversion (feature 12). Pure + testable.
 * 1 knot = 1 nautical mile/hour = 1.852 km/h.
 */
export function mpsToKnots(mps: number): number {
  return +(mps * 1.943844).toFixed(1);
}
