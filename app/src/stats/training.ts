import { Trip, TransportMode } from '../types';

/**
 * Training-load, race prediction, and calorie-rate helpers (features 1–3). Pure + testable.
 */

/** MET estimate by mode + speed (shared with calorie rate). */
function met(mode: TransportMode, speedMps: number): number {
  const kmh = speedMps * 3.6;
  switch (mode) {
    case 'walk':
      return kmh < 5 ? 3 : kmh < 6.5 ? 4.3 : 5;
    case 'run':
      return Math.min(16, 6 + (kmh - 8) * 0.9);
    case 'bike':
      return kmh < 16 ? 6 : kmh < 22 ? 8 : 10;
    default:
      return 1.5;
  }
}

/** Live calorie burn rate (kcal/min) from mode, speed and body weight. */
export function kcalPerMin(mode: TransportMode, speedMps: number, weightKg = 70): number {
  return (met(mode, speedMps) * 3.5 * weightKg) / 200;
}

/**
 * A simple training-load number = minutes × intensity (MET at the trip's average speed).
 * Higher for longer/harder efforts; a unitless relative measure.
 */
export function trainingLoad(trip: Trip): number {
  const minutes = trip.durationMs / 60000;
  return Math.round(minutes * met(trip.mode, trip.avgSpeedMps));
}

/**
 * Riegel race-time prediction: t2 = t1 × (d2/d1)^1.06. Predicts the time for `targetDistM`
 * from a known distance/time effort. Returns seconds.
 */
export function predictRaceTime(knownDistM: number, knownSec: number, targetDistM: number): number {
  if (knownDistM <= 0 || knownSec <= 0) return 0;
  return knownSec * Math.pow(targetDistM / knownDistM, 1.06);
}
