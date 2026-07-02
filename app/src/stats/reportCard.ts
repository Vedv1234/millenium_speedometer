import { Trip } from '../types';
import { steadinessIndex } from './quality';
import { flowScore } from './effort3';
import { accelerationScore, brakingScore } from './driving';
import { dataCompletenessScore } from './quality2';

/**
 * Overall trip "report card" (feature 11): blends sub-scores into a single grade.
 * Pure + testable.
 */
export interface ReportCard {
  overall: number; // 0..100
  grade: string; // A+ … F
  parts: { label: string; score: number }[];
}

function letter(score: number): string {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

export function tripReportCard(trip: Trip): ReportCard {
  const parts = [
    { label: 'Steadiness', score: steadinessIndex(trip) },
    { label: 'Flow', score: flowScore(trip) },
    { label: 'Acceleration', score: accelerationScore(trip) },
    { label: 'Braking', score: brakingScore(trip) },
    { label: 'Smoothness', score: trip.smoothnessScore },
    { label: 'Data quality', score: dataCompletenessScore(trip) },
  ];
  const overall = Math.round(parts.reduce((a, b) => a + b.score, 0) / parts.length);
  return { overall, grade: letter(overall), parts };
}
