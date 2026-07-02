import { RoutePoint } from '../types';
import { cumulativeM, courseLengthM } from './follow';

/**
 * Race the recorded pace of a saved course — a virtual "ghost" (features 1–6).
 * Pure + testable. The course's RoutePoints carry timestamps, so we can ask where the
 * ghost was at any elapsed time, and how far ahead/behind you currently are.
 */

/** Total recorded time of the course in seconds. */
export function courseRecordedSec(route: RoutePoint[]): number {
  if (route.length < 2) return 0;
  return Math.round((route[route.length - 1].t - route[0].t) / 1000);
}

/** Elapsed time (s, from course start) at which the ghost reached a given distance. */
export function courseElapsedAtDistance(route: RoutePoint[], distanceM: number): number {
  if (route.length < 2) return 0;
  const cum = cumulativeM(route);
  const total = cum[cum.length - 1];
  const d = Math.max(0, Math.min(total, distanceM));
  for (let i = 1; i < route.length; i++) {
    if (cum[i] >= d) {
      const seg = cum[i] - cum[i - 1];
      const frac = seg > 0 ? (d - cum[i - 1]) / seg : 0;
      const t = route[i - 1].t + frac * (route[i].t - route[i - 1].t);
      return Math.round((t - route[0].t) / 1000);
    }
  }
  return courseRecordedSec(route);
}

/** Distance (m) the ghost had covered at a given elapsed time (s). */
export function courseDistanceAtElapsed(route: RoutePoint[], elapsedSec: number): number {
  if (route.length < 2) return 0;
  const cum = cumulativeM(route);
  const targetT = route[0].t + elapsedSec * 1000;
  if (targetT <= route[0].t) return 0;
  if (targetT >= route[route.length - 1].t) return Math.round(cum[cum.length - 1]);
  for (let i = 1; i < route.length; i++) {
    if (route[i].t >= targetT) {
      const segT = route[i].t - route[i - 1].t;
      const frac = segT > 0 ? (targetT - route[i - 1].t) / segT : 0;
      return Math.round(cum[i - 1] + frac * (cum[i] - cum[i - 1]));
    }
  }
  return Math.round(cum[cum.length - 1]);
}

export interface GhostGap {
  ghostDistanceM: number;
  gapM: number; // + = you're ahead of the ghost
  gapSec: number; // + = ahead on time
  ahead: boolean;
}

export function courseGhostGap(route: RoutePoint[], yourDistanceM: number, yourElapsedSec: number): GhostGap {
  if (route.length < 2 || yourElapsedSec <= 0) return { ghostDistanceM: 0, gapM: 0, gapSec: 0, ahead: true };
  const ghostDistanceM = courseDistanceAtElapsed(route, yourElapsedSec);
  const gapM = Math.round(yourDistanceM - ghostDistanceM);
  // Time the ghost took to reach where you are now, minus your time → + means you're faster.
  const gapSec = Math.round(courseElapsedAtDistance(route, yourDistanceM) - yourElapsedSec);
  return { ghostDistanceM, gapM, gapSec, ahead: gapSec >= 0 };
}

/** Projected finish time (s) extrapolating your current average speed to the course end. */
export function projectedCourseFinishSec(route: RoutePoint[], yourDistanceM: number, yourElapsedSec: number): number {
  if (yourElapsedSec <= 0 || yourDistanceM <= 0) return 0;
  const avgMps = yourDistanceM / yourElapsedSec;
  if (avgMps <= 0) return 0;
  return Math.round(courseLengthM(route) / avgMps);
}

export function formatGap(gapSec: number): string {
  const s = Math.abs(gapSec);
  const m = Math.floor(s / 60);
  return `${gapSec >= 0 ? '+' : '-'}${m}:${String(s % 60).padStart(2, '0')}`;
}
