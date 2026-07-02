import { RoutePoint } from '../types';

/**
 * Reverse a course route so it can be followed the other way (feature 5). Pure + testable.
 * Points are reversed and timestamps re-based by mirroring the original segment durations,
 * so the recorded-pace ghost still makes sense in the new direction.
 */
export function reverseCourseRoute(route: RoutePoint[]): RoutePoint[] {
  if (route.length < 2) return [...route];
  const deltas: number[] = [];
  for (let i = 1; i < route.length; i++) deltas.push(route[i].t - route[i - 1].t);
  const rev = [...route].reverse();
  const revDeltas = [...deltas].reverse();
  const out: RoutePoint[] = [{ ...rev[0], t: route[0].t }];
  for (let i = 1; i < rev.length; i++) {
    out.push({ ...rev[i], t: out[i - 1].t + Math.max(0, revDeltas[i - 1]) });
  }
  return out;
}
