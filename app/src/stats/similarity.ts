import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Route similarity (feature 9): a 0..1 score from how close two routes' start points, end
 * points, and overall extents are. Used to flag "you've done a similar route before". Pure.
 */
export function routeSimilarity(a: Trip, b: Trip): number {
  if (a.route.length < 2 || b.route.length < 2) return 0;
  const aS = a.route[0];
  const aE = a.route[a.route.length - 1];
  const bS = b.route[0];
  const bE = b.route[b.route.length - 1];
  const startD = haversineM(aS.lat, aS.lon, bS.lat, bS.lon);
  const endD = haversineM(aE.lat, aE.lon, bE.lat, bE.lon);
  const distRatio = Math.abs(a.distanceM - b.distanceM) / Math.max(1, Math.max(a.distanceM, b.distanceM));

  const endpointScore = Math.max(0, 1 - (startD + endD) / 1000); // within ~1km of both ends
  const lengthScore = Math.max(0, 1 - distRatio);
  return +(0.7 * endpointScore + 0.3 * lengthScore).toFixed(3);
}

/** Best match for `target` among `others`, or null if none clear the threshold. */
export function mostSimilar(target: Trip, others: Trip[], threshold = 0.6): { trip: Trip; score: number } | null {
  let best: { trip: Trip; score: number } | null = null;
  for (const o of others) {
    if (o.id === target.id) continue;
    const score = routeSimilarity(target, o);
    if (score >= threshold && (!best || score > best.score)) best = { trip: o, score };
  }
  return best;
}
