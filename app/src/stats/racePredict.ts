import type { TripSummary } from '../storage/trips';
import { typicalSpeedByMode } from './planning';
import { predictRaceTime } from './training';

/**
 * Predicted finish times for common race distances from the user's typical running
 * pace (feature 11). Pure + testable. Uses a 5 km base from typical pace, then the
 * Riegel endurance model for longer distances.
 */
export interface RacePrediction {
  label: string;
  distanceM: number;
  sec: number;
}

const RACES: { label: string; m: number }[] = [
  { label: '5K', m: 5000 },
  { label: '10K', m: 10000 },
  { label: 'Half', m: 21097 },
  { label: 'Marathon', m: 42195 },
];

export function racePredictions(trips: TripSummary[]): RacePrediction[] {
  const runSpeed = typicalSpeedByMode(trips)['run'];
  if (!runSpeed || runSpeed <= 0) return [];
  const baseM = 5000;
  const baseSec = baseM / runSpeed;
  return RACES.map((r) => ({
    label: r.label,
    distanceM: r.m,
    sec: r.m === baseM ? Math.round(baseSec) : Math.round(predictRaceTime(baseM, baseSec, r.m)),
  }));
}
