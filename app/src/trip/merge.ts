import { Trip } from '../types';
import { tripFromRoute } from './rebuild';

/**
 * Merge two trips into one (feature 1): concatenates routes in time order and recomputes
 * aggregates. Useful when a trip was accidentally split (e.g. an app restart). Pure + testable.
 */
export function mergeTrips(a: Trip, b: Trip): Trip {
  const [first, second] = a.route[0].t <= b.route[0].t ? [a, b] : [b, a];
  const route = [...first.route, ...second.route].sort((p, q) => p.t - q.t);
  const merged = tripFromRoute(route, { id: first.id, mode: first.mode, harshEvents: [...a.harshEvents, ...b.harshEvents] }, 'merged');
  merged.name = `${first.name ?? 'Trip'} + ${second.name ?? 'Trip'}`;
  merged.splits = [...(a.splits ?? []), ...(b.splits ?? [])];
  merged.overspeedEvents = [...(a.overspeedEvents ?? []), ...(b.overspeedEvents ?? [])];
  return merged;
}
