import type { TripSummary } from '../storage/trips';
import { fitnessSummary } from './loadTrend';

/**
 * Rest / recovery recommendation from training form (feature 9). Pure + testable.
 *
 * Uses the CTL/ATL/TSB model: a deeply negative form (TSB) means accumulated fatigue
 * outweighs fitness, so rest is advised; strongly positive form means you're fresh.
 */
export interface RestAdvice {
  recommend: boolean;
  status: 'rest' | 'easy' | 'go';
  message: string;
  form: number;
}

export function restRecommendation(trips: TripSummary[], now = Date.now()): RestAdvice {
  const fit = fitnessSummary(trips, now);
  if (fit.form <= -15) {
    return { recommend: true, status: 'rest', message: 'High fatigue — take a rest day.', form: fit.form };
  }
  if (fit.form < -5) {
    return { recommend: false, status: 'easy', message: 'Carrying fatigue — keep it easy today.', form: fit.form };
  }
  return { recommend: false, status: 'go', message: "You're fresh — good day to push.", form: fit.form };
}
