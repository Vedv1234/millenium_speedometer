import { Trip } from '../types';
import { tripFromRoute } from './rebuild';

/**
 * Split a trip into two at a route index (feature 2) — e.g. to separate two legs that were
 * recorded as one. Both halves keep ≥2 points or null is returned. Pure + testable.
 */
export function splitTrip(trip: Trip, index: number): [Trip, Trip] | null {
  if (index < 1 || index >= trip.route.length - 1) return null;
  const first = tripFromRoute(trip.route.slice(0, index + 1), { id: trip.id, mode: trip.mode, harshEvents: trip.harshEvents }, 'a');
  const second = tripFromRoute(trip.route.slice(index), { id: trip.id, mode: trip.mode, harshEvents: trip.harshEvents }, 'b');
  first.name = `${trip.name ?? 'Trip'} (1)`;
  second.name = `${trip.name ?? 'Trip'} (2)`;
  return [first, second];
}
