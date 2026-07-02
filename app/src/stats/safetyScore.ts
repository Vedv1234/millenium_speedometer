import { Trip } from '../types';
import { speedStdDevMps } from './quality2';
import { speedLimitCompliancePct } from './compliance';

/**
 * Trip safety score (features 4, 5). Pure + testable.
 * Starts at 100 and deducts for harsh events per km, time spent over the limit, and
 * erratic speed (high standard deviation).
 */
export function tripSafetyScore(trip: Trip, limitMps = 0): number {
  let score = 100;
  const km = Math.max(0.1, trip.distanceM / 1000);

  // Harsh events: each costs more when they're frequent per km.
  const harshPerKm = trip.harshEvents.length / km;
  score -= Math.min(40, harshPerKm * 12);

  // Over-limit time (only if a limit is provided).
  if (limitMps > 0) {
    const compliance = speedLimitCompliancePct(trip, limitMps); // 0..100
    score -= (100 - compliance) * 0.3; // up to -30 if always over
  }

  // Speed variability relative to average — erratic driving.
  const sd = speedStdDevMps(trip);
  if (trip.avgSpeedMps > 1) {
    const cv = sd / trip.avgSpeedMps;
    score -= Math.min(20, cv * 25);
  }

  return Math.round(Math.max(0, Math.min(100, score)));
}

export function safetyGrade(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}
