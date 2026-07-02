import { Trip } from '../types';

/**
 * Pure single-trip JSON serializer (feature 3). A versioned, self-describing payload
 * for backup/interop; no native deps so it's unit-testable.
 */
export function tripToJson(trip: Trip): string {
  return JSON.stringify({ format: 'millenium-speedometer/trip', version: 1, trip }, null, 2);
}
