import { Trip } from '../types';
import { negativeSplit } from './negativeSplit';
import { steadinessIndex } from './quality';
import { stopsPerKm } from './stops';
import { classifyClimb } from './climb';
import { maxDescentSpeed } from './terrain';
import { sprintCount, surgeCount, flowScore } from './effort3';

/**
 * Auto-generated, human-readable trip insights (feature 2). Pure + testable —
 * returns a prioritized list of short observations about the ride.
 */
export function tripInsights(trip: Trip): string[] {
  const out: string[] = [];
  const km = trip.distanceM / 1000;
  const steady = steadinessIndex(trip);
  const flow = flowScore(trip);
  const neg = negativeSplit(trip);
  const spk = stopsPerKm(trip);
  const climb = classifyClimb(trip.elevationGainM, trip.distanceM);
  const descMps = maxDescentSpeed(trip);
  const sprints = sprintCount(trip);
  const surges = surgeCount(trip);

  if (km >= 50) out.push(`Epic distance — ${km.toFixed(0)} km covered.`);
  if (climb !== 'none') out.push(`Serious climbing: ${trip.elevationGainM.toFixed(0)} m of ascent.`);
  if (neg.negative) out.push('Negative split — you finished faster than you started. 💪');
  else if (neg.firstAvgMps > 0 && neg.secondAvgMps > 0) out.push('Positive split — you faded a little in the second half.');
  if (steady >= 85) out.push('Very steady pacing throughout.');
  else if (steady < 50) out.push('Erratic pacing — lots of speed variation.');
  if (flow >= 80) out.push('Smooth, flowing ride with little stop-start.');
  if (spk >= 2) out.push(`Stop-heavy — ${spk.toFixed(1)} stops per km (city traffic?).`);
  if (descMps * 3.6 >= 50) out.push(`Fast descent — peaked at ${(descMps * 3.6).toFixed(0)} km/h downhill.`);
  if (sprints >= 3) out.push(`${sprints} sprint efforts detected.`);
  else if (surges >= 8) out.push('Punchy ride with frequent accelerations.');

  if (out.length === 0) out.push('A solid, unremarkable outing — nothing unusual to flag.');
  return out;
}
