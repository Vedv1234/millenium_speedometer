/**
 * Live finish-time projection for an in-progress trip toward a target distance
 * (feature 9). Pure + testable.
 */
export interface FinishProjection {
  remainingM: number;
  etaSec: number | null; // null until there's enough progress to project
  projectedTotalSec: number | null;
}

export function projectArrival(distanceSoFarM: number, elapsedMs: number, targetDistanceM: number): FinishProjection {
  const remainingM = Math.max(0, targetDistanceM - distanceSoFarM);
  if (distanceSoFarM < 50 || elapsedMs <= 0) {
    return { remainingM, etaSec: null, projectedTotalSec: null };
  }
  const avgMps = distanceSoFarM / (elapsedMs / 1000);
  if (avgMps <= 0.1) return { remainingM, etaSec: null, projectedTotalSec: null };
  const etaSec = Math.round(remainingM / avgMps);
  const projectedTotalSec = Math.round(targetDistanceM / avgMps);
  return { remainingM, etaSec, projectedTotalSec };
}
