import { ImuSample, HarshEvent } from '../types';

/**
 * Detects harsh acceleration / braking / cornering from the IMU stream (feature 5).
 *
 * We work in the horizontal plane by removing gravity-dominated vertical motion: the
 * magnitude of (total accel - 1g) approximates linear horizontal acceleration, and the
 * yaw-rate (gz) flags hard cornering. Thresholds are deliberately conservative; the
 * resulting events feed a per-trip smoothness score. This is heuristic safety analytics,
 * not the trained model — and it's honest about that.
 */
const G = 9.80665;
const ACCEL_THRESHOLD = 3.0; // m/s^2 horizontal -> harsh accel/brake
const CORNER_THRESHOLD = 1.2; // rad/s yaw -> harsh corner
const IMPACT_THRESHOLD = 25.0; // m/s^2 (~2.5g over gravity) -> possible collision
const REFRACTORY_MS = 1500; // don't double-count one event

export class HarshEventDetector {
  private lastEventT = 0;
  private prevHorizontal = 0;

  /** Feed the latest IMU sample; returns a HarshEvent if one fired, else null. */
  push(s: ImuSample): HarshEvent | null {
    const horizontal = Math.abs(Math.sqrt(s.ax * s.ax + s.ay * s.ay + s.az * s.az) - G);
    const yaw = Math.abs(s.gz);
    const jerk = horizontal - this.prevHorizontal; // rising edge => accel, falling => brake
    this.prevHorizontal = horizontal;

    // Impact is reported even within the refractory window of lesser events: a sudden
    // very large acceleration spike is the safety-critical signal (feature 3).
    if (horizontal > IMPACT_THRESHOLD) {
      this.lastEventT = s.t;
      return { t: s.t, kind: 'impact', magnitude: horizontal };
    }

    if (s.t - this.lastEventT < REFRACTORY_MS) return null;

    if (yaw > CORNER_THRESHOLD) {
      this.lastEventT = s.t;
      return { t: s.t, kind: 'corner', magnitude: yaw };
    }
    if (horizontal > ACCEL_THRESHOLD) {
      this.lastEventT = s.t;
      return { t: s.t, kind: jerk >= 0 ? 'accel' : 'brake', magnitude: horizontal };
    }
    return null;
  }
}

/**
 * Map a set of harsh events over a trip to a 0..100 smoothness score, normalised by
 * trip duration so long smooth trips aren't penalised vs short ones.
 */
export function smoothnessScore(events: HarshEvent[], durationMs: number): number {
  const minutes = Math.max(1, durationMs / 60000);
  const weighted = events.reduce((sum, e) => sum + e.magnitude, 0);
  const perMin = weighted / minutes;
  // 0 events -> 100; heavy harsh activity asymptotes toward 0.
  return Math.round(100 * Math.exp(-perMin / 8));
}
