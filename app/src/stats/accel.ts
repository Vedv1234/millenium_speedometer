import { Trip } from '../types';

/**
 * Longitudinal acceleration distribution from the speed series (feature 7). Buckets each
 * segment's acceleration (m/s²) into signed bins, so you can see how much hard
 * accel/braking a trip contained. Pure + testable.
 */
export interface AccelBin {
  label: string;
  count: number;
}

export function accelDistribution(trip: Trip): AccelBin[] {
  // bins (m/s^2): <-3, -3..-1, -1..1, 1..3, >3
  const edges = [-3, -1, 1, 3];
  const labels = ['<-3', '-3..-1', '-1..1', '1..3', '>3'];
  const counts = new Array(labels.length).fill(0);
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const a = (trip.route[i].speedMps - trip.route[i - 1].speedMps) / dt;
    let bin = edges.length; // default to last bin (>3)
    for (let e = 0; e < edges.length; e++) {
      if (a < edges[e]) {
        bin = e;
        break;
      }
    }
    counts[bin]++;
  }
  return labels.map((label, i) => ({ label, count: counts[i] }));
}
