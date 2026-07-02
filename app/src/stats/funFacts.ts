import type { TripSummary } from '../storage/trips';

/**
 * Fun, relatable lifetime facts (feature 8). Pure + testable.
 */
const EVEREST_M = 8849;
const EQUATOR_KM = 40075;
const MOON_KM = 384400;

export function funFacts(trips: TripSummary[]): string[] {
  const totalKm = trips.reduce((s, t) => s + t.distanceM, 0) / 1000;
  const totalClimb = trips.reduce((s, t) => s + t.elevationGainM, 0);
  const facts: string[] = [];
  if (totalClimb >= EVEREST_M) {
    facts.push(`You've climbed Everest ${(totalClimb / EVEREST_M).toFixed(1)}× (${Math.round(totalClimb).toLocaleString()} m).`);
  } else if (totalClimb > 0) {
    facts.push(`${Math.round((totalClimb / EVEREST_M) * 100)}% of the way up Everest in total climbing.`);
  }
  if (totalKm > 0) {
    facts.push(`That's ${(totalKm / EQUATOR_KM * 100).toFixed(2)}% of the way around the Earth.`);
  }
  if (totalKm >= MOON_KM / 100) {
    facts.push(`${(totalKm / MOON_KM * 100).toFixed(1)}% of the distance to the Moon.`);
  }
  const fastest = Math.max(0, ...trips.map((t) => t.maxSpeedMps)) * 3.6;
  if (fastest > 0) facts.push(`Your top speed ever: ${fastest.toFixed(0)} km/h.`);
  return facts;
}
