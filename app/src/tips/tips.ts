import type { TripSummary } from '../storage/trips';

/**
 * Tips & contextual guidance (features 4, 5). Pure + testable.
 */
const TIPS = [
  'High GPS accuracy gives the best speed — head to open sky for a clean fix.',
  'The transport-mode badge is a real on-device ML model, not a guess.',
  'Tap any Stats card header to collapse it and tidy the screen.',
  'Set a Home location to see live ETA and trim private route ends on export.',
  'Negative splits (faster second half) are a hallmark of good pacing.',
  'Easy days should feel easy — aim for an ~80/20 easy/hard balance.',
  'Add saved Places to unlock commute detection and destination ETA.',
  'Export trips to your calendar (.ics) or share a GPX with Strava/Garmin.',
];

/** Deterministic tip-of-the-day from a day index/seed. */
export function dailyTip(seed = Math.floor(Date.now() / 86400000)): string {
  return TIPS[((seed % TIPS.length) + TIPS.length) % TIPS.length];
}

/** Tips tailored to the user's current data/behaviour. */
export function contextualTips(trips: TripSummary[], now = Date.now()): string[] {
  const out: string[] = [];
  if (trips.length === 0) {
    out.push('Record your first trip — just open the speedometer and start moving.');
    return out;
  }
  const taggedCount = trips.filter((t) => (t.tags ?? []).length > 0).length;
  if (taggedCount / trips.length < 0.2) out.push('Tag your trips (commute, long, intervals…) to unlock tag analytics.');
  const rated = trips.filter((t) => t.rating).length;
  if (rated === 0) out.push('Star-rate trips to track which rides you enjoy most.');
  const recent = trips.some((t) => now - new Date(t.startedUtc).getTime() < 3 * 86400000);
  if (!recent) out.push("It's been a few days — a short easy session keeps the streak alive.");
  return out;
}
