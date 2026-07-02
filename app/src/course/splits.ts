import { RoutePoint } from '../types';
import { haversineM } from '../trip/geo';
import { courseElapsedAtDistance } from './ghost';

/**
 * Course PR split times + the live next-split target (features 6, 8). Pure + testable.
 */
export interface CourseSplit {
  markM: number;
  elapsedSec: number;
  splitSec: number; // time for this segment
}

/** Recorded elapsed time at each `stepM` mark of the course (the PR splits). */
export function courseSplitTimes(route: RoutePoint[], stepM = 1000): CourseSplit[] {
  if (route.length < 2 || stepM <= 0) return [];
  const out: CourseSplit[] = [];
  let cum = 0;
  let nextMark = stepM;
  let prevElapsed = 0;
  const t0 = route[0].t;
  for (let i = 1; i < route.length; i++) {
    const segLen = haversineM(route[i - 1].lat, route[i - 1].lon, route[i].lat, route[i].lon);
    const prevCum = cum;
    cum += segLen;
    while (cum >= nextMark) {
      const frac = segLen > 0 ? (nextMark - prevCum) / segLen : 0;
      const t = route[i - 1].t + frac * (route[i].t - route[i - 1].t);
      const elapsedSec = Math.round((t - t0) / 1000);
      out.push({ markM: nextMark, elapsedSec, splitSec: elapsedSec - prevElapsed });
      prevElapsed = elapsedSec;
      nextMark += stepM;
    }
  }
  return out;
}

/** The recorded time (s) to reach the next whole `stepM` mark ahead of your progress. */
export function nextSplitTargetSec(route: RoutePoint[], progressM: number, stepM = 1000): { markM: number; targetSec: number } | null {
  if (route.length < 2) return null;
  const nextMark = (Math.floor(progressM / stepM) + 1) * stepM;
  const targetSec = courseElapsedAtDistance(route, nextMark);
  return { markM: nextMark, targetSec };
}
