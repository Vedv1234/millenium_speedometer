import { Trip } from '../types';

/**
 * Auto-detect interval/rep structure in a trip (feature 3). Pure + testable.
 *
 * Work = sustained periods above 70% of the trip's max speed; rest = the gaps between
 * them. Useful for spotting intervals/fartlek without manual lap presses.
 */
export interface IntervalSummary {
  reps: number;
  avgWorkSec: number;
  avgRestSec: number;
  avgWorkSpeedMps: number;
}

export function detectIntervals(trip: Trip, minRepSec = 10): IntervalSummary {
  const r = trip.route;
  if (r.length < 2) return { reps: 0, avgWorkSec: 0, avgRestSec: 0, avgWorkSpeedMps: 0 };
  const vmax = Math.max(...r.map((p) => p.speedMps));
  const thr = 0.7 * vmax;
  const works: { sec: number; speedSum: number; n: number }[] = [];
  const rests: number[] = [];
  let inWork = false;
  let segSec = 0;
  let speedSum = 0;
  let n = 0;
  let restSec = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v >= thr) {
      if (!inWork) { if (restSec > 0) rests.push(restSec); restSec = 0; inWork = true; segSec = 0; speedSum = 0; n = 0; }
      segSec += dt; speedSum += v * dt; n += 1;
    } else {
      if (inWork) { if (segSec >= minRepSec) works.push({ sec: segSec, speedSum, n }); inWork = false; restSec = 0; }
      restSec += dt;
    }
  }
  if (inWork && segSec >= minRepSec) works.push({ sec: segSec, speedSum, n });

  // No rest gaps means one continuous effort, not interval structure.
  if (works.length === 0 || rests.length === 0) return { reps: 0, avgWorkSec: 0, avgRestSec: 0, avgWorkSpeedMps: 0 };
  const totalWork = works.reduce((a, b) => a + b.sec, 0);
  const totalWorkDist = works.reduce((a, b) => a + b.speedSum, 0);
  const avgRest = rests.length ? rests.reduce((a, b) => a + b, 0) / rests.length : 0;
  return {
    reps: works.length,
    avgWorkSec: +(totalWork / works.length).toFixed(1),
    avgRestSec: +avgRest.toFixed(1),
    avgWorkSpeedMps: +(totalWorkDist / totalWork).toFixed(2),
  };
}
