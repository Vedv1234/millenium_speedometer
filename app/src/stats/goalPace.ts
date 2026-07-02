/**
 * Goal-pace calculator (features 1, 2). Pure + testable.
 */
export interface RequiredPace {
  secPerKm: number;
  speedMps: number;
}

/** Pace and speed required to cover a distance in a target time. */
export function requiredPace(distanceKm: number, targetSec: number): RequiredPace {
  if (distanceKm <= 0 || targetSec <= 0) return { secPerKm: 0, speedMps: 0 };
  return {
    secPerKm: Math.round(targetSec / distanceKm),
    speedMps: +((distanceKm * 1000) / targetSec).toFixed(2),
  };
}

export interface SplitTarget {
  km: number; // cumulative distance
  cumSec: number; // cumulative target time at even pace
}

/** Even-pace cumulative split targets every `splitKm` up to the goal distance. */
export function goalSplitTimes(distanceKm: number, targetSec: number, splitKm = 1): SplitTarget[] {
  if (distanceKm <= 0 || targetSec <= 0 || splitKm <= 0) return [];
  const perKm = targetSec / distanceKm;
  const out: SplitTarget[] = [];
  for (let km = splitKm; km <= distanceKm + 1e-9; km += splitKm) {
    out.push({ km: +km.toFixed(2), cumSec: Math.round(perKm * km) });
  }
  // include the final partial split if the distance isn't a whole multiple
  const last = out.length ? out[out.length - 1].km : 0;
  if (last < distanceKm - 1e-9) out.push({ km: +distanceKm.toFixed(2), cumSec: Math.round(targetSec) });
  return out;
}
