/**
 * Stride / step length estimate (feature 10): speed = cadence × stride length, so for a
 * given running/walking speed and cadence (steps/min) we can estimate stride. Pure + testable.
 */
export function strideLengthM(speedMps: number, cadenceSpm: number): number {
  if (cadenceSpm <= 0) return 0;
  const stepsPerSec = cadenceSpm / 60;
  return speedMps / stepsPerSec;
}
